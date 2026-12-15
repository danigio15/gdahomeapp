"""La marca RISCO da sola, contro la centrale finta: senza Home Assistant.

I vettori delle trame (CRC, chiave, trame cifrate e con le fughe) vengono dal
riferimento: sono quello che dà `pyrisco` (MIT) per gli stessi ingressi.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator
import time
from unittest.mock import patch

import pytest

from custom_components.gdahome_antifurto.const import CONF_CODICE
from custom_components.gdahome_antifurto.marche import risco as modulo
from custom_components.gdahome_antifurto.marche.risco import (
    _CRC,
    Risco,
    _aree_della_zona,
    _leggi_trama,
    _taglia,
    chiave_di,
    componi,
    crc,
    scomponi,
)
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    NonSiPuo,
    StatoArea,
    ZoneAperte,
)

from .centrale_risco import (
    CODICE,
    FIRMWARE,
    IDENTIFICATIVO,
    MODELLO,
    CentraleRiscoFinta,
    ZonaFinta,
    collega,
    dati_di_prova,
)


@pytest.fixture
async def risco(socket_enabled: None) -> AsyncGenerator[CentraleRiscoFinta]:
    """Una centrale RISCO finta in ascolto su 127.0.0.1, su una porta qualsiasi."""
    finta = CentraleRiscoFinta()
    await finta.avvia()
    with collega(finta):
        yield finta
    await finta.ferma()


@pytest.fixture
async def marca(risco: CentraleRiscoFinta) -> AsyncGenerator[Risco]:
    marca = Risco(dati_di_prova(risco))
    yield marca
    await marca.chiudi()


# --- Le trame --------------------------------------------------------------------


def test_il_crc() -> None:
    # La tabella è quella del riferimento: gli estremi, quante voci, la somma.
    assert _CRC[:4] == (0, 49345, 49537, 320)
    assert _CRC[-2:] == (32897, 16448)
    assert (len(_CRC), sum(_CRC)) == (256, 8380544)
    # Il valore di controllo del CRC-16 «Modbus».
    assert crc(b"123456789") == "4B37"
    assert crc(b"01RID\x17") == "4FCA"


@pytest.mark.parametrize(
    ("identificativo", "inizio", "fine"),
    [
        (0, "00000000000000000000000000000000", "00000000"),
        (1, "02050b172f5ebd7af4e8d0a142850b16", "f7efdfbf"),
        (0x1234, "68d0a143870e1d3a74e8d1a2458a152a", "7bf6edda"),
        (0xFFFF, "fefcf9f2e5ca942953a74f9f3e7cf9f2", "ad5ab56a"),
        (5678, "5cb871e2c58a142850a143870f1f3e7d", "0e1c3973"),
    ],
)
def test_la_chiave_della_cifratura(identificativo: int, inizio: str, fine: str) -> None:
    chiave = chiave_di(identificativo)
    assert len(chiave) == 255
    assert (chiave[:16].hex(), chiave[-4:].hex()) == (inizio, fine)


@pytest.mark.parametrize(
    ("identificativo", "numero", "comando", "trama"),
    [
        (None, 1, "RID", "023031524944173446434103"),
        (None, 2, "LCL", "0230324c434c174135414603"),
        (0x1234, 3, "RMT=5678", "021158e3f30ed333280c43d0c69504bf2c03"),
        (0x1234, 7, "ZSTT*1?", "021158e7fb1010d35a370b4bff93e701ba03"),
        (0x1234, 12, "ARM=1", "021159e2e011ca332c2d32db979603"),
        (1, 49, "DISARM=1", "0211363c4f5e7c1fef37c9d9c7e300c34f03"),
        (0x2A31, 5, "ZLBL*3?", "021153f2d5527e34dad2fd923856696403"),
        (0xFFFF, 50, "ACK", "0211cbccb8b1aeddd56a179103"),
        # Con le fughe: nel corpo cifrato capitano un DLE e un STX, o un ETX.
        (317, 4, "PSTT1?", "02114ac0b883f516b43510026810109b6203"),
        (1225, 4, "PSTT1?", "0211a2101019c1701ca11e54c4482b100303"),
    ],
)
def test_le_trame_del_riferimento(identificativo: int | None, numero: int, comando: str, trama: str) -> None:
    chiave = None if identificativo is None else chiave_di(identificativo)
    assert componi(numero, comando, chiave).hex() == trama
    assert scomponi(bytes.fromhex(trama), chiave) == (numero, comando, chiave is not None)


def test_un_no_senza_numero_e_le_trame_che_non_si_leggono() -> None:
    chiave = chiave_di(0x1234)
    assert scomponi(b"\x02N04\x17" + crc(b"N04\x17").encode() + b"\x03") == (None, "N04", False)
    buona = componi(7, "ZSTT*1?", chiave)
    for rotta in (
        b"",
        b"\x02\x03",
        buona[:-1],  # senza ETX
        buona[1:],  # senza STX
        buona[:-3] + b"\x00\x00\x03",  # il CRC non torna
        componi(7, "ZSTT*1?")[:-6] + b"\x03",  # senza ETB né CRC
        b"\x02\x10\x03",  # un DLE da solo
        b"\x02AB\x17" + crc(b"AB\x17").encode() + b"\x03",  # senza numero
    ):
        with pytest.raises(ValueError):
            scomponi(rotta, chiave)
    # Cifrata, e la chiave non c'è ancora; o con la chiave di un'altra centrale.
    with pytest.raises(ValueError):
        scomponi(buona, None)
    with pytest.raises(ValueError):
        scomponi(buona, chiave_di(0x1235))
    # Un comando più lungo della chiave non si può cifrare.
    with pytest.raises(ValueError):
        componi(1, "X" * 260, chiave)


async def test_dove_finisce_una_trama() -> None:
    """Un ETX dopo un DLE è un dato, dopo due DLE chiude."""
    con_etx_dentro = bytes.fromhex("0211a2101019c1701ca11e54c4482b100303")
    in_chiaro = componi(1, "RID")
    lettore = asyncio.StreamReader()
    lettore.feed_data(con_etx_dentro + in_chiaro + b"\x02A\x10\x10\x03")
    lettore.feed_eof()
    assert await _leggi_trama(lettore) == con_etx_dentro
    assert await _leggi_trama(lettore) == in_chiaro
    assert await _leggi_trama(lettore) == b"\x02A\x10\x10\x03"
    with pytest.raises(asyncio.IncompleteReadError):
        await _leggi_trama(lettore)


def test_quanto_e_grande_ogni_centrale() -> None:
    assert _taglia("RP432", "2.70") == ("LightSYS", 32, 4)
    assert _taglia("RP432", "3.10") == ("LightSYS", 50, 4)
    assert _taglia("RP432", "") == ("LightSYS", 32, 4)
    assert _taglia("RP432MP", "1.0.1.2") == ("LightSYS Plus", 512, 32)
    assert _taglia("RP512", "1.2.0.6") == ("ProSYS Plus", 64, 32)
    assert _taglia("RP512", "1.2.0.7") == ("ProSYS Plus", 128, 32)
    assert _taglia("RP512", "1.3") == ("ProSYS Plus", 128, 32)
    assert _taglia("RW132:V2", "") == ("Agility", 36, 3)
    with pytest.raises(NonSiPuo):
        _taglia("XX999", "1.0")


def test_le_aree_di_una_zona() -> None:
    assert _aree_della_zona("1") == ("1",)
    assert _aree_della_zona("3") == ("1", "2")
    assert _aree_della_zona("F") == ("1", "2", "3", "4")
    assert _aree_della_zona("08") == ("8",)
    assert _aree_della_zona("10000001") == ("1", "29")
    assert _aree_della_zona("0") == ()


# --- Le letture ------------------------------------------------------------------


async def test_legge_aree_e_zone(marca: Risco, risco: CentraleRiscoFinta) -> None:
    risco.apri(2)
    risco.zone[3].esclusa = True
    risco.zone[3].aperta = True
    risco.zone[1].sabotaggio = True
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == (MODELLO, FIRMWARE)
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA, ("fuori", "casa"), False)
    ]
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.allarme, z.sabotaggio, z.aree) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", False, False, False, True, ("1",)),
        ("2", 2, "Finestra cucina", True, False, False, False, ("1",)),
        ("3", 3, "IR soggiorno", True, True, False, False, ("1",)),
    ]
    # Aperta ed esclusa non conta fra le aperte.
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    assert quadro.guasti == {"sabotaggio": False, "rete": False, "batteria": False, "guasto": False}
    # Chiuse tutte, la centrale dice che è pronta.
    risco.apri(2, False)
    assert (await marca.leggi()).aree[0].inseribile is True


async def test_il_filo_resta_aperto_e_la_centrale_si_scopre_una_volta(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.apri()
    await marca.leggi()
    await marca.leggi()
    assert risco.collegamenti == 1
    assert len(risco.domande("PNLCNF")) == 1
    # Tutti i posti di zona guardati una volta sola; poi solo gli stati di quelle che ci sono.
    assert len(risco.domande("ZTYPE*")) == 32
    assert len(risco.domande("ZLBL*")) == 3
    assert len(risco.domande("ZSTT*")) == 3 + 2 * 3
    assert len(risco.domande("SSTT?")) == 2


async def test_piu_aree_e_zone_che_non_ci_sono(marca: Risco, risco: CentraleRiscoFinta) -> None:
    risco.aggiungi_area(2, "Garage").inserita = "A"
    risco.zone[4] = ZonaFinta("Basculante", aree=(2,), aperta=True)
    risco.zone[5] = ZonaFinta("Corridoio", aree=(1, 2))
    risco.zone[6] = ZonaFinta("Riserva", tipo=0)
    risco.zone[7] = ZonaFinta("Radio spenta", tecnologia="N")
    risco.zone[8] = ZonaFinta("Sirena esterna", aree=())
    quadro = await marca.leggi()
    assert [(a.id, a.nome, a.stato, a.inseribile) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA, True),
        ("2", "Garage", StatoArea.FUORI, None),
    ]
    assert [(z.numero, z.nome, z.aree) for z in quadro.zone[3:]] == [
        (4, "Basculante", ("2",)),
        (5, "Corridoio", ("1", "2")),
        # Senza partizioni: è di tutte.
        (8, "Sirena esterna", ()),
    ]
    assert [z.nome for z in quadro.aperte(("2",))] == ["Basculante"]
    assert quadro.aperte(("1",)) == ()


@pytest.mark.parametrize(
    ("lettere", "allarme", "stato"),
    [
        ("A", False, StatoArea.FUORI),
        ("H", False, StatoArea.CASA),
        ("AH", False, StatoArea.CASA),
        ("2", False, StatoArea.PARZIALE),
        ("A", True, StatoArea.ALLARME),
        ("", True, StatoArea.ALLARME),
    ],
)
async def test_gli_stati_di_un_area(marca: Risco, risco: CentraleRiscoFinta, lettere, allarme, stato) -> None:
    risco.aree[1].inserita = lettere
    risco.aree[1].allarme = allarme
    assert (await marca.leggi()).aree[0].stato is stato


async def test_i_guasti_della_centrale(marca: Risco, risco: CentraleRiscoFinta) -> None:
    risco.sistema = "AB"
    assert (await marca.leggi()).guasti == {"sabotaggio": False, "rete": True, "batteria": True, "guasto": False}
    risco.sistema = "XP"
    assert (await marca.leggi()).guasti == {"sabotaggio": True, "rete": False, "batteria": False, "guasto": True}


async def test_una_centrale_della_famiglia_agility(marca: Risco, risco: CentraleRiscoFinta) -> None:
    risco.tipo = "RW132:V2"
    risco.quante_aree, risco.quante_zone = 3, 36
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == ("Agility", "")
    assert [z.nome for z in quadro.zone] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]
    assert len(risco.domande("ZTYPE*")) == 36
    # Queste non hanno né la versione né il tipo di collegamento delle zone.
    assert risco.domande("FSVER") == []
    assert risco.domande("ZLNKTYP") == []


async def test_il_firmware_dice_quante_zone(marca: Risco, risco: CentraleRiscoFinta) -> None:
    risco.firmware = "3.10"
    risco.quante_zone = 50
    risco.zone[50] = ZonaFinta("Cantina")
    quadro = await marca.leggi()
    assert quadro.firmware == "3.10"
    assert quadro.zone[-1].numero == 50
    assert len(risco.domande("ZTYPE*")) == 50


async def test_una_centrale_che_non_conosco(marca: Risco, risco: CentraleRiscoFinta) -> None:
    risco.tipo = "XX999"
    with pytest.raises(NonSiPuo):
        await marca.leggi()
    assert risco.domande("ZTYPE*") == []


async def test_una_zona_tolta_fa_riscoprire_la_centrale(marca: Risco, risco: CentraleRiscoFinta) -> None:
    assert len((await marca.leggi()).zone) == 3
    del risco.zone[2]
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert [z.nome for z in (await marca.leggi()).zone] == ["Porta ingresso", "IR soggiorno"]
    assert risco.collegamenti == 2


# --- I comandi -------------------------------------------------------------------


@pytest.mark.parametrize(
    ("modo", "comando", "stato"),
    [("fuori", "ARM=1", StatoArea.FUORI), ("casa", "STAY=1", StatoArea.CASA)],
)
async def test_inserisce_e_disinserisce(marca: Risco, risco: CentraleRiscoFinta, modo, comando, stato) -> None:
    quadro = await marca.leggi()
    area = quadro.aree[0].id
    await marca.inserisci(area, modo, CODICE)
    assert risco.comandi == [comando]
    quadro = await marca.leggi()
    assert (quadro.aree[0].stato, quadro.aree[0].inseribile) == (stato, None)
    await marca.disinserisci(area, CODICE)
    assert risco.comandi == [comando, "DISARM=1"]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_senza_codice_comanda_la_sessione(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.inserisci("1", "fuori", None)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_la_notte_non_c_e(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.leggi()
    with pytest.raises(ErroreComando):
        await marca.inserisci("1", "notte", CODICE)
    assert risco.comandi == []


async def test_il_codice_sbagliato_del_comando_non_parte(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.leggi()
    with pytest.raises(ErroreCodice):
        await marca.inserisci("1", "fuori", "000000")
    risco.aree[1].inserita = "A"
    with pytest.raises(ErroreCodice):
        await marca.disinserisci("1", "000000")
    with pytest.raises(ErroreCodice):
        await marca.escludi("1", True, "")
    assert risco.comandi == []
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_con_una_zona_aperta_la_centrale_dice_di_no(marca: Risco, risco: CentraleRiscoFinta) -> None:
    risco.apri(3)
    await marca.leggi()
    for modo in ("fuori", "casa"):
        with pytest.raises(ZoneAperte) as no:
            await marca.inserisci("1", modo, CODICE)
        # Dice solo «non pronta»: quali, si legge dal quadro.
        assert no.value.zone is None
    assert risco.comandi == ["ARM=1", "STAY=1"]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_esclude_una_zona_e_poi_inserisce(marca: Risco, risco: CentraleRiscoFinta) -> None:
    assert Risco.ESCLUDE_ZONE
    risco.apri(2)
    quadro = await marca.leggi()
    aperte = quadro.aperte(("1",))
    assert [z.id for z in aperte] == ["2"]
    await marca.escludi("2", True, CODICE)
    # Già esclusa: `ZBYPAS` scambierebbe, quindi non si manda.
    await marca.escludi("2", True, CODICE)
    assert risco.comandi == ["ZBYPAS=2"]
    await marca.inserisci("1", "fuori", CODICE)
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.FUORI
    assert [(z.numero, z.aperta, z.esclusa) for z in quadro.zone if z.esclusa] == [(2, True, True)]
    # Da inserita la centrale non lascia toccare le esclusioni.
    with pytest.raises(ErroreComando):
        await marca.escludi("2", False, CODICE)
    await marca.disinserisci("1", CODICE)
    await marca.escludi("2", False, CODICE)
    await marca.escludi("2", False, CODICE)
    assert risco.comandi == ["ZBYPAS=2", "ARM=1", "ZBYPAS=2", "DISARM=1", "ZBYPAS=2"]
    assert (await marca.leggi()).zone[1].esclusa is False


async def test_un_area_o_una_zona_che_non_esiste(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.leggi()
    with pytest.raises(ErroreComando):
        await marca.inserisci("3", "fuori", CODICE)
    with pytest.raises(ErroreComando):
        await marca.disinserisci("abc", CODICE)
    with pytest.raises(ErroreComando):
        await marca.escludi("40", True, CODICE)
    assert risco.comandi == ["ARM=3"]


# --- L'accesso e il filo -----------------------------------------------------------


async def test_il_codice_d_accesso_sbagliato(risco: CentraleRiscoFinta) -> None:
    for sbagliato in ("111111", "", "12\x1734"):
        marca = Risco({**dati_di_prova(risco), CONF_CODICE: sbagliato})
        with pytest.raises(ErroreAccesso):
            await marca.apri()
        with pytest.raises(ErroreAccesso):
            await marca.leggi()
        await marca.chiudi()
    # Quello che non può stare in una trama non è nemmeno partito.
    assert risco.domande("RMT=") == ["RMT=111111", "RMT=111111"]
    assert risco.domande("PNLCNF") == []


async def test_la_centrale_che_non_c_e(risco: CentraleRiscoFinta) -> None:
    dati = dati_di_prova(risco)
    await risco.ferma()
    marca = Risco(dati)
    with pytest.raises(ErroreConnessione):
        await marca.apri()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.inserisci("1", "fuori", CODICE)
    await marca.chiudi()
    with pytest.raises(ErroreConnessione):
        await Risco({**dati, "port": "non una porta"}).leggi()
    with pytest.raises(ErroreConnessione):
        await Risco({**dati, "host": "un..nome.che.non.va"}).leggi()


async def test_quando_cifra_la_centrale_si_cifra(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.leggi()
    await marca.inserisci("1", "fuori", CODICE)
    # Fino a `LCL` in chiaro; dalla prima risposta cifrata in poi, tutto cifrato.
    assert risco.ricevuti[:3] == [("RID", False), ("LCL", False), (f"RMT={CODICE}", True)]
    assert all(cifrato for _, cifrato in risco.ricevuti[2:])
    assert risco.ricevuti[-1] == ("ARM=1", True)


async def test_se_la_centrale_cifra_piu_tardi(marca: Risco, risco: CentraleRiscoFinta) -> None:
    risco.cifra_da_subito = False
    assert [z.nome for z in (await marca.leggi()).zone] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]
    assert risco.ricevuti[:4] == [("RID", False), ("LCL", False), (f"RMT={CODICE}", False), ("PNLCNF", True)]
    assert all(cifrato for _, cifrato in risco.ricevuti[3:])


@pytest.mark.parametrize("identificativo", [IDENTIFICATIVO, 0, 1, 0xFFFF, 317, 1225])
async def test_con_ogni_identificativo(marca: Risco, risco: CentraleRiscoFinta, identificativo: int) -> None:
    risco.identificativo = identificativo
    await marca.inserisci("1", "casa", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.CASA


async def test_se_la_centrale_non_cifra(marca: Risco, risco: CentraleRiscoFinta) -> None:
    risco.cifra = False
    await marca.inserisci("1", "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    assert not any(cifrato for _, cifrato in risco.ricevuti)


async def test_la_centrale_che_tace(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.leggi()
    risco.muta = True
    with patch.object(modulo, "TEMPO_MASSIMO", 0.2):
        with pytest.raises(ErroreConnessione):
            await marca.leggi()
        with pytest.raises(ErroreConnessione):
            await marca.inserisci("1", "fuori", CODICE)
    # Quando torna a rispondere si ricomincia da capo, da soli.
    risco.muta = False
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert risco.collegamenti == 3
    assert risco.comandi == []


async def test_la_centrale_occupata(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.leggi()
    risco.occupata = 1
    with pytest.raises(ErroreOccupata):
        await marca.inserisci("1", "fuori", CODICE)
    risco.occupata = 1
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    # Era solo occupata: il filo è rimasto quello.
    await marca.inserisci("1", "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    assert risco.collegamenti == 1


@pytest.mark.parametrize("guasto", ["rovina", "senza_numero"])
async def test_una_risposta_che_non_si_legge(marca: Risco, risco: CentraleRiscoFinta, guasto: str) -> None:
    await marca.leggi()
    setattr(risco, guasto, 1)
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert len((await marca.leggi()).zone) == 3
    assert risco.collegamenti == 2


async def test_la_centrale_che_si_riavvia(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.leggi()
    await risco.stacca()
    risco.apri(1)
    assert [z.nome for z in (await marca.leggi()).aperte()] == ["Porta ingresso"]
    assert risco.collegamenti == 2
    # Spenta del tutto, poi di nuovo accesa sulla stessa porta.
    await risco.ferma()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    await risco.avvia()
    assert len((await marca.leggi()).zone) == 3


async def test_a_quello_che_la_centrale_dice_da_se_si_risponde(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.leggi()
    primo = await risco.annuncia("ZSTT2=O----------")
    secondo = await risco.annuncia("PSTT1=-------A---E------")
    quadro = await marca.leggi()
    assert risco.conferme == [primo, secondo] == [50, 51]
    # Si è solo detto «arrivata»: lo stato è quello che la centrale risponde a chi chiede.
    assert quadro.aperte() == ()
    assert quadro.aree[0].stato is StatoArea.DISINSERITA
    # Un no senza numero mentre nessuno aspetta niente: il filo resta quello.
    await risco.borbotta("N04")
    await asyncio.sleep(0.05)
    assert len((await marca.leggi()).zone) == 3
    assert risco.collegamenti == 1


async def test_il_battito_tiene_vivo_il_filo(marca: Risco, risco: CentraleRiscoFinta) -> None:
    with patch.object(modulo, "BATTITO", 0.05):
        await marca.leggi()
        await asyncio.sleep(0.3)
        assert len(risco.domande("CLOCK")) >= 2
        # Se la centrale smette di rispondere al battito, il filo si chiude da sé.
        risco.muta = True
        with patch.object(modulo, "TEMPO_MASSIMO", 0.1):
            await asyncio.sleep(0.4)
        assert marca._filo is not None and not marca._filo.viva
        risco.muta = False
        await marca.leggi()
    assert risco.collegamenti == 2


async def test_un_filo_che_nessuno_usa_piu_si_lascia(marca: Risco, risco: CentraleRiscoFinta) -> None:
    """Chi ha aperto e poi è sparito senza chiudere non tiene occupata la centrale."""
    with patch.object(modulo, "BATTITO", 0.05), patch.object(modulo, "ABBANDONO", 0.6):
        await marca.leggi()
        await asyncio.sleep(0.1)
        assert risco.collegati == 1
        await asyncio.sleep(0.8)
        assert risco.collegati == 0
        assert len(risco.domande("CLOCK")) >= 1
        # Chi invece torna, ritrova la centrale.
        assert len((await marca.leggi()).zone) == 3
    assert risco.collegamenti == 2


async def test_chiude_salutando_e_poi_aspetta_prima_di_tornare(marca: Risco, risco: CentraleRiscoFinta) -> None:
    await marca.leggi()
    await marca.chiudi()
    assert risco.ricevuti[-1] == ("DCN", True)
    await asyncio.sleep(0.05)
    assert risco.collegati == 0
    # Chiudere due volte non fa niente.
    await marca.chiudi()
    with patch.object(modulo, "PAUSA_PRIMA_DI_RICOLLEGARSI", 0.3):
        prima = time.monotonic()
        await marca.leggi()
        assert time.monotonic() - prima >= 0.2
    assert risco.collegamenti == 2


async def test_ogni_errore_e_della_famiglia(marca: Risco, risco: CentraleRiscoFinta) -> None:
    """Qualunque cosa vada storta, esce solo un `ErroreCentrale`."""
    risco.tipo = "RP432"
    risco.firmware = "non.un.numero"
    assert (await marca.leggi()).firmware == "non.un.numero"
    await marca.chiudi()
    risco.identificativo = 0x12345  # `RID` con cinque cifre: se ne usano i 16 bit bassi
    assert len((await marca.leggi()).zone) == 3
    await marca.chiudi()
    risco.zone[1].tipo = "x"  # un tipo di zona che non è un numero
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    risco.zone[1].tipo = 5
    risco.identificativo = "ZZ"  # un identificativo che non è esadecimale
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
