"""La marca Satel da sola, contro la centrale finta: senza Home Assistant."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator
from unittest.mock import patch

import pytest

from custom_components.gdahome_antifurto.const import CONF_CODICE
from custom_components.gdahome_antifurto.marche import satel as marca_satel
from custom_components.gdahome_antifurto.marche.satel import (
    CONF_CHIAVE,
    Cifra,
    Satel,
    accesi,
    codice_sul_filo,
    crc,
    impacchetta,
    maschera,
    spacchetta,
)
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    StatoArea,
    ZoneAperte,
)

from .centrale_satel import CHIAVE, CODICE, FIRMWARE, MODELLO, CentraleSatelFinta, _Aes, collega, cornice, dati_di_prova

# Il codice della finta come viaggia: le cifre a mezzo byte, il resto F.
CODICE_SUL_FILO = bytes.fromhex("246810ffffffffff")


@pytest.fixture
async def satel(socket_enabled: None) -> AsyncGenerator[CentraleSatelFinta]:
    """Una centrale Satel finta in ascolto su 127.0.0.1, su una porta qualsiasi."""
    finta = CentraleSatelFinta()
    await finta.avvia()
    with collega(finta):
        yield finta
    await finta.ferma()


@pytest.fixture
async def cifrata(socket_enabled: None) -> AsyncGenerator[CentraleSatelFinta]:
    """La stessa, col filo cifrato dalla chiave di integrazione."""
    finta = CentraleSatelFinta(chiave=CHIAVE)
    await finta.avvia()
    with collega(finta):
        yield finta
    await finta.ferma()


@pytest.fixture
async def marca(satel: CentraleSatelFinta) -> AsyncGenerator[Satel]:
    marca = Satel(dati_di_prova(satel))
    yield marca
    await marca.chiudi()


def _in_fretta(risposta: float = 0.2, facoltativa: float = 0.05):
    """Quanto si aspetta una centrale che non risponde, nelle prove."""
    return patch.multiple(marca_satel, TEMPO_RISPOSTA=risposta, TEMPO_FACOLTATIVA=facoltativa)


# --- Le cornici, sui valori noti -------------------------------------------------


def test_il_crc() -> None:
    # L'esempio che gira in tutte le librerie: E0 12 34 FF FF, un byte alla volta.
    assert [crc(bytes.fromhex("e01234ffff")[:n]) for n in range(1, 6)] == [0xD8C2, 0x4EDA, 0x62E1, 0x3B76, 0x8A9B]


@pytest.mark.parametrize(
    ("comando", "dati", "sul_filo"),
    [
        (0x09, "", "fefe09d7ebfe0d"),
        # Un FE nei dati si scrive FE F0, e il CRC si conta sul FE solo.
        (0x09, "fe", "fefe09fef05176fe0d"),
        # Anche quando il FE capita nel CRC.
        (0x1C, "", "fefe1cd7fef0fe0d"),
        (0x7F, "ffffffffffff", "fefe7ffffffffffffffef08afe0d"),
    ],
)
def test_le_cornici(comando: int, dati: str, sul_filo: str) -> None:
    assert impacchetta(comando, bytes.fromhex(dati)) == bytes.fromhex(sul_filo)
    assert spacchetta(bytes.fromhex(sul_filo)) == (comando, bytes.fromhex(dati))
    # La finta le scrive con un codice suo, e vengono uguali.
    assert cornice(comando, bytes.fromhex(dati)) == bytes.fromhex(sul_filo)


def test_le_cornici_che_non_tornano() -> None:
    # In testa i FE possono essere più di due.
    assert spacchetta(bytes.fromhex("fefefefe09d7ebfe0d")) == (0x09, b"")
    for guasta in ("fefe09d7ecfe0d", "09d7ebfe0d", "fefe09d7eb", "fefe09fe0d", "fefefe0d"):
        with pytest.raises(ValueError):
            spacchetta(bytes.fromhex(guasta))


def test_le_maschere_e_il_codice() -> None:
    # Le aree 1, 2 e 29 in quattro byte; le zone 1, 3, 62 e 120 in sedici.
    assert maschera([1, 2, 29], 4) == bytes.fromhex("03000010")
    zone = bytes.fromhex("05000000000000200000000000008000")
    assert maschera([1, 3, 62, 120], 16) == zone
    assert accesi(zone) == {1, 3, 62, 120}
    assert accesi(bytes(4)) == frozenset()
    with pytest.raises(ValueError):
        maschera([33], 4)
    assert codice_sul_filo("0123456789") == bytes.fromhex("0123456789ffffff")
    assert codice_sul_filo(f" {CODICE} ") == CODICE_SUL_FILO
    for sbagliato in (None, "", "123", "12ab", "1" * 17, "١٢٣٤"):
        with pytest.raises(ErroreCodice):
            codice_sul_filo(sbagliato)


def test_la_cifratura() -> None:
    # Un pacchetto intero, con la chiave «some_key»: sei byte di testa e la cornice 7F.
    chiaro = bytes.fromhex("523d00030054fefe7ffffffffffffffef08afe0d")
    cifrato = bytes.fromhex("43d864307e6b8431cd7559ce2ef9d41f26615c2f")
    cifra = Cifra("some_key")
    assert cifra.cifra(chiaro) == cifrato
    assert cifra.decifra(cifrato) == chiaro
    # La finta, col suo codice, fa lo stesso.
    assert _Aes("some_key").cifra(chiaro) == cifrato
    assert _Aes("some_key").decifra(cifrato) == chiaro
    # Meno di un blocco si allunga con zeri.
    assert cifra.decifra(cifra.cifra(b"breve")) == b"breve".ljust(16, b"\x00")
    # La chiave è di dodici caratteri: più corta si allunga con spazi, più lunga si taglia.
    assert Cifra("short_key").cifra(chiaro) == Cifra("short_key   ").cifra(chiaro)
    assert Cifra("too_long_key1234").cifra(chiaro) == Cifra("too_long_key").cifra(chiaro)
    assert Cifra("un'altra").cifra(chiaro) != cifrato
    with pytest.raises(ErroreAccesso):
        Cifra("chiàve")


# --- Le letture --------------------------------------------------------------------


async def test_legge_aree_e_zone(marca: Satel, satel: CentraleSatelFinta) -> None:
    satel.apri(2)
    satel.zone[3]["esclusa"] = True
    satel.zone[1]["sabotaggio"] = True
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == (MODELLO, FIRMWARE)
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA, ("fuori", "casa", "notte"), None)
    ]
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.sabotaggio, z.allarme, z.aree) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", False, False, True, False, ("1",)),
        ("2", 2, "Finestra cucina", True, False, False, False, ("1",)),
        ("3", 3, "IR soggiorno", False, True, False, False, ("1",)),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    assert quadro.guasti == {"guasto": False, "rete": False, "batteria": False}
    # I nomi si leggono una volta sola: 32 aree e 64 zone, al primo giro.
    await marca.leggi()
    assert len(satel.comandi(0xEE)) == 32 + 64
    assert len(satel.comandi(0x7E)) == 1
    assert satel.collegamenti == 1


async def test_piu_aree_e_una_zona_per_ciascuna(marca: Satel, satel: CentraleSatelFinta) -> None:
    satel.aggiungi_area(2, "Garage")
    satel.zone[3]["area"] = 2
    quadro = await marca.leggi()
    assert [(a.id, a.nome) for a in quadro.aree] == [("1", "Casa"), ("2", "Garage")]
    assert [z.aree for z in quadro.zone] == [("1",), ("1",), ("2",)]
    await marca.inserisci("2", "fuori", CODICE)
    assert satel.comandi(0x80) == [CODICE_SUL_FILO + bytes.fromhex("02000000")]
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.FUORI]


async def test_gli_stati_di_un_area(marca: Satel, satel: CentraleSatelFinta) -> None:
    area = satel.aree[1]

    async def stato() -> StatoArea:
        return (await marca.leggi()).aree[0].stato

    # Il modo 3 si legge, anche se da qui non si comanda.
    area["modo"] = 3
    assert await stato() is StatoArea.PARZIALE
    area["ingresso"] = True
    assert await stato() is StatoArea.IN_INGRESSO
    area["allarme"] = True
    assert await stato() is StatoArea.ALLARME
    area.update(allarme=False, ingresso=False, modo=None, incendio=True)
    assert await stato() is StatoArea.ALLARME
    area["incendio"] = False
    satel.zone[2]["allarme"] = True
    assert [z.allarme for z in (await marca.leggi()).zone] == [False, True, False]
    assert await stato() is StatoArea.DISINSERITA


async def test_i_guasti(marca: Satel, satel: CentraleSatelFinta) -> None:
    satel.guasti = {7}
    assert (await marca.leggi()).guasti == {"guasto": True, "rete": True, "batteria": False}
    # La batteria scarica (6) e la batteria che manca (13) sono la stessa voce.
    for bit in (6, 13):
        satel.guasti = {bit}
        assert (await marca.leggi()).guasti == {"guasto": True, "rete": False, "batteria": True}
    # Un guasto che non è né l'una né l'altra.
    satel.guasti = {11}
    assert (await marca.leggi()).guasti == {"guasto": True, "rete": False, "batteria": False}


async def test_i_nomi_nell_alfabeto_della_centrale(marca: Satel, satel: CentraleSatelFinta) -> None:
    # Una centrale in polacco (lingua 0) scrive in cp1250.
    satel.lingua, satel.alfabeto = 0, "cp1250"
    satel.zone[1]["nome"] = "Wejście główne"
    # E un nome che comincia come il «Busy!» del modulo occupato resta un nome.
    satel.zone[2]["nome"] = "Busy"
    assert [z.nome for z in (await marca.leggi()).zone] == ["Wejście główne", "Busy", "IR soggiorno"]


async def test_una_centrale_che_non_e_nell_elenco(marca: Satel, satel: CentraleSatelFinta) -> None:
    satel.tipo = 200
    satel.aggiungi_zona(128, "IR soggiorno")
    quadro = await marca.leggi()
    assert quadro.modello == ""
    assert [z.numero for z in quadro.zone] == [1, 2, 3, 128]
    assert len(satel.comandi(0xEE)) == 32 + 128


async def test_la_256_plus_ha_le_maschere_lunghe(satel: CentraleSatelFinta) -> None:
    satel.tipo = 72
    satel.zone[200] = satel.zone.pop(3)
    satel.apri(200)
    marca = Satel(dati_di_prova(satel))
    quadro = await marca.leggi()
    assert quadro.modello == "INTEGRA 256 Plus"
    assert [(z.numero, z.nome, z.aperta) for z in quadro.zone][-1] == (200, "IR soggiorno", True)
    # Le zone si chiedono con un byte in più, e la risposta è di 32 byte.
    assert set(satel.comandi(0x00)) == {b"\x00"}
    await marca.escludi("200", True, CODICE)
    assert satel.comandi(0x86) == [CODICE_SUL_FILO + maschera([200], 32)]
    assert (await marca.leggi()).zone[-1].esclusa is True
    await marca.chiudi()

    # Dietro un modulo che non le sa dare, della 256 si vedono le prime 128.
    satel.modulo = b"20520180111\x00"
    satel.ricevuti.clear()
    marca = Satel(dati_di_prova(satel))
    assert [z.numero for z in (await marca.leggi()).zone] == [1, 2]
    assert set(satel.comandi(0x00)) == {b""}
    with pytest.raises(ErroreComando):
        await marca.escludi("200", True, CODICE)
    await marca.chiudi()


async def test_una_centrale_piu_vecchia(marca: Satel, satel: CentraleSatelFinta) -> None:
    # Non conosce il modo 1, lo stato, i guasti, la versione del modulo: tace.
    satel.sorde = {0x2A, 0x1A, 0x1B, 0x7C}
    with _in_fretta():
        for _ in range(3):
            quadro = await marca.leggi()
        assert quadro.guasti == {}
        assert quadro.aree[0].stato is StatoArea.DISINSERITA
        # Dopo due silenzi non glielo si chiede più, e il filo è rimasto quello.
        assert [len(satel.comandi(c)) for c in (0x2A, 0x1A, 0x1B)] == [2, 2, 2]
        assert satel.collegamenti == 1
        # Senza il modo 1, un'area inserita «casa» si vede inserita e basta.
        await marca.inserisci("1", "casa", CODICE)
        assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


# --- I comandi ---------------------------------------------------------------------


@pytest.mark.parametrize(
    ("modo", "comando", "stato"),
    [("fuori", 0x80, StatoArea.FUORI), ("casa", 0x81, StatoArea.CASA), ("notte", 0x82, StatoArea.NOTTE)],
)
async def test_inserisce_e_disinserisce(marca: Satel, satel: CentraleSatelFinta, modo, comando, stato) -> None:
    area = (await marca.leggi()).aree[0].id
    await marca.inserisci(area, modo, CODICE)
    # Sul filo: il codice in otto byte e l'area 1 nella maschera di quattro.
    assert satel.comandi(comando) == [CODICE_SUL_FILO + bytes.fromhex("01000000")]
    assert (await marca.leggi()).aree[0].stato is stato
    await marca.disinserisci(area, CODICE)
    assert satel.comandi(0x84) == [CODICE_SUL_FILO + bytes.fromhex("01000000")]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # Non suonava: l'allarme non c'è da toglierlo.
    assert satel.comandi(0x85) == []


async def test_il_tempo_d_uscita_e_l_esito_00(marca: Satel, satel: CentraleSatelFinta) -> None:
    satel.tempo_uscita = True
    satel.buon_esito = 0x00
    await marca.inserisci("1", "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_USCITA
    satel.fine_uscita()
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_disinserendo_un_area_che_suona_toglie_l_allarme(marca: Satel, satel: CentraleSatelFinta) -> None:
    satel.aree[1].update(modo=0, allarme=True)
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME
    await marca.disinserisci("1", CODICE)
    assert satel.comandi(0x85) == [CODICE_SUL_FILO + bytes.fromhex("01000000")]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_il_codice_sbagliato(marca: Satel, satel: CentraleSatelFinta) -> None:
    with pytest.raises(ErroreCodice):
        await marca.inserisci("1", "fuori", "000000")
    with pytest.raises(ErroreCodice):
        await marca.disinserisci("1", "000000")
    # Un codice che non è un codice non parte nemmeno.
    satel.ricevuti.clear()
    for sbagliato in (None, "12", "abcdef"):
        with pytest.raises(ErroreCodice):
            await marca.inserisci("1", "fuori", sbagliato)
    assert satel.ricevuti == []
    # Un codice che la centrale conosce ma che non può: è un no, non un codice sbagliato.
    satel.senza_accesso = {"135790"}
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci("1", "fuori", "135790")
    assert not isinstance(no.value, ErroreCodice)
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_quello_che_non_c_e(marca: Satel, satel: CentraleSatelFinta) -> None:
    await marca.leggi()
    satel.ricevuti.clear()
    with pytest.raises(ErroreComando):
        await marca.inserisci("1", "vacanza", CODICE)
    for area in ("0", "33", "cucina"):
        with pytest.raises(ErroreComando):
            await marca.inserisci(area, "fuori", CODICE)
    with pytest.raises(ErroreComando):
        await marca.escludi("999", True, CODICE)
    assert satel.ricevuti == []
    # Un'area che il protocollo ammette ma la centrale non ha: lo dice lei.
    with pytest.raises(ErroreComando):
        await marca.inserisci("7", "fuori", CODICE)


@pytest.mark.parametrize("rifiuto", [0x11, 0x12])
async def test_con_una_zona_aperta_dice_quali(marca: Satel, satel: CentraleSatelFinta, rifiuto: int) -> None:
    satel.rifiuto = rifiuto
    satel.aggiungi_area(2, "Garage")
    satel.zone[3]["area"] = 2
    await marca.leggi()
    # Aperte dopo l'ultima lettura: la centrale non dice quali, le si rilegge.
    satel.apri(2)
    satel.apri(3)
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("1", "fuori", CODICE)
    assert no.value.zone == ["2"]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


@pytest.mark.parametrize("rifiuto", [0x11, 0x12])
async def test_non_pronta_con_tutto_chiuso(marca: Satel, satel: CentraleSatelFinta, rifiuto: int) -> None:
    satel.rifiuto = rifiuto
    satel.non_pronta = True
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci("1", "fuori", CODICE)
    assert not isinstance(no.value, ZoneAperte)


async def test_esclude_e_riprende(marca: Satel, satel: CentraleSatelFinta) -> None:
    satel.apri(2)
    await marca.leggi()
    with pytest.raises(ErroreCodice):
        await marca.escludi("2", True, "000000")
    await marca.escludi("2", True, CODICE)
    # La zona 2 nella maschera di sedici byte.
    assert satel.comandi(0x86)[-1] == CODICE_SUL_FILO + bytes.fromhex("02" + "00" * 15)
    quadro = await marca.leggi()
    assert [z.esclusa for z in quadro.zone] == [False, True, False]
    assert quadro.aperte() == ()
    # Esclusa quella aperta, la centrale inserisce.
    await marca.inserisci("1", "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.disinserisci("1", CODICE)
    await marca.escludi("2", False, CODICE)
    assert satel.comandi(0x87) == [CODICE_SUL_FILO + bytes.fromhex("02" + "00" * 15)]
    assert [z.esclusa for z in (await marca.leggi()).zone] == [False, False, False]


# --- Il filo -----------------------------------------------------------------------


async def test_la_centrale_che_non_c_e(satel: CentraleSatelFinta) -> None:
    dati = dati_di_prova(satel)
    await satel.ferma()
    marca = Satel(dati)
    with pytest.raises(ErroreConnessione):
        await marca.apri()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.inserisci("1", "fuori", CODICE)
    await marca.chiudi()


async def test_un_cliente_solo(marca: Satel, satel: CentraleSatelFinta) -> None:
    await marca.leggi()
    seconda = Satel(dati_di_prova(satel))
    with pytest.raises(ErroreOccupata):
        await seconda.leggi()
    # Ha riprovato, poi l'ha detto.
    assert satel.rifiutati == 1 + marca_satel.RIPROVE_SE_OCCUPATA
    # Liberato il modulo, entra.
    await marca.chiudi()
    assert (await seconda.leggi()).aree[0].nome == "Casa"
    await seconda.chiudi()


async def test_occupata_da_un_altra_applicazione_che_poi_se_ne_va(marca: Satel, satel: CentraleSatelFinta) -> None:
    satel.occupata = True
    with pytest.raises(ErroreOccupata):
        await marca.apri()
    with pytest.raises(ErroreOccupata):
        await marca.inserisci("1", "fuori", CODICE)
    assert satel.ricevuti == []
    # Se ne va mentre si aspetta di riprovare.
    with patch.object(marca_satel, "ATTESA_SE_OCCUPATA", 0.1):
        asyncio.get_running_loop().call_later(0.05, setattr, satel, "occupata", False)
        await marca.inserisci("1", "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_la_centrale_che_tace(marca: Satel, satel: CentraleSatelFinta) -> None:
    await marca.leggi()
    satel.muta = True
    with _in_fretta():
        with pytest.raises(ErroreConnessione):
            await marca.leggi()
        with pytest.raises(ErroreConnessione):
            await marca.disinserisci("1", CODICE)
    # Tornata, si ricomincia da un filo nuovo.
    satel.muta = False
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert satel.collegamenti == 3


async def test_il_filo_caduto_si_riapre(marca: Satel, satel: CentraleSatelFinta) -> None:
    await marca.leggi()
    # Il modulo stacca chi tace: alla prossima lettura ci si ricollega.
    await satel.stacca()
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert satel.collegamenti == 2
    # E così per un comando.
    await satel.stacca()
    await marca.inserisci("1", "fuori", CODICE)
    assert satel.collegamenti == 3
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    # Chiusa, lascia libero il modulo; riaperta, riparte.
    await marca.chiudi()
    await marca.chiudi()
    await asyncio.sleep(0.05)
    assert satel._cliente is None
    await marca.apri()
    assert satel.collegamenti == 4


# --- Il filo cifrato ---------------------------------------------------------------


async def test_cifrata_legge_e_comanda(cifrata: CentraleSatelFinta) -> None:
    cifrata.apri(1)
    marca = Satel(dati_di_prova(cifrata))
    quadro = await marca.leggi()
    assert quadro.modello == MODELLO
    assert [z.nome for z in quadro.aperte()] == ["Porta ingresso"]
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("1", "notte", CODICE)
    assert no.value.zone == ["1"]
    await marca.escludi("1", True, CODICE)
    await marca.inserisci("1", "notte", CODICE)
    assert cifrata.comandi(0x82) == [CODICE_SUL_FILO + bytes.fromhex("01000000")] * 2
    assert (await marca.leggi()).aree[0].stato is StatoArea.NOTTE
    with pytest.raises(ErroreCodice):
        await marca.disinserisci("1", "000000")
    # Caduto il filo, si riapre con un numero di sessione nuovo.
    await cifrata.stacca()
    await marca.disinserisci("1", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert cifrata.collegamenti == 2
    # Anche cifrato il modulo tiene un cliente solo.
    with pytest.raises(ErroreOccupata):
        await Satel(dati_di_prova(cifrata)).leggi()
    await marca.chiudi()


async def test_la_chiave_di_integrazione_sbagliata(cifrata: CentraleSatelFinta) -> None:
    marca = Satel({**dati_di_prova(cifrata), CONF_CHIAVE: "un-altra-chiave"})
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    assert cifrata.ricevuti == []
    await marca.chiudi()
    # Con la chiave giusta un filo che cade non è la chiave: è la connessione.
    marca = Satel(dati_di_prova(cifrata))
    await marca.leggi()
    await cifrata.ferma()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    await marca.chiudi()
    # E una centrale che risponde cifrando con un'altra chiave non si capisce.
    altra = CentraleSatelFinta(chiave="un-altra-chiave")
    altra._aes.decifra = _Aes(CHIAVE).decifra  # legge la domanda, risponde a modo suo
    await altra.avvia()
    marca = Satel({**dati_di_prova(altra), CONF_CHIAVE: CHIAVE})
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    await marca.chiudi()
    await altra.ferma()


async def test_cifrata_da_una_parte_sola(satel: CentraleSatelFinta, cifrata: CentraleSatelFinta) -> None:
    # Senza chiave a una centrale che la vuole, o con la chiave a una che non
    # la usa: non ci si capisce, e non c'è modo di dire di chi è la colpa.
    with _in_fretta():
        for dati in (
            {**dati_di_prova(cifrata), CONF_CHIAVE: ""},
            {**dati_di_prova(satel), CONF_CHIAVE: CHIAVE},
        ):
            marca = Satel(dati)
            with pytest.raises(ErroreConnessione):
                await marca.leggi()
            await marca.chiudi()
    assert satel.ricevuti == cifrata.ricevuti == []


def test_i_campi_della_procedura() -> None:
    campi = {campo.chiave: campo for campo in Satel.CAMPI}
    assert list(campi) == ["host", "port", CONF_CODICE, CONF_CHIAVE]
    assert campi["port"].predefinito == 7094
    # La chiave di integrazione c'è solo dove l'installatore l'ha messa.
    assert campi[CONF_CHIAVE].obbligatorio is False
    assert Satel.ESCLUDE_ZONE is True
    assert Satel.identita({"host": "192.0.2.10", "port": 7094}) == "192.0.2.10:7094"
