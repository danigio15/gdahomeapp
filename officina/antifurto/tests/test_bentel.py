"""La marca Bentel da sola, contro la centrale finta: senza Home Assistant.

I vettori noti delle cornici e dei messaggi sono gli esempi delle guide Bentel
(«Interactive Protocol V2.00» e «ITv2 Usage Guide for Absoluta») come li riporta
il riferimento `bentelalarm_for_ha` (MIT), più il valore di controllo del
CRC-16/CCITT-FALSE, che è di tutti.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator
from unittest.mock import patch

import pytest

from custom_components.gdahome_antifurto.const import CONF_CODICE
from custom_components.gdahome_antifurto.marche import bentel as filo
from custom_components.gdahome_antifurto.marche.bentel import Bentel
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    StatoArea,
    ZoneAperte,
)

from . import centrale_bentel as finta_bentel
from .centrale_bentel import (
    APERTA,
    ESCLUSA,
    FIRMWARE,
    IN_ALLARME,
    IN_INGRESSO,
    MODELLO,
    NON_PRONTA,
    PIN,
    SABOTATA,
    CentraleBentelFinta,
    collega,
    dati_di_prova,
)

_MARCA = "custom_components.gdahome_antifurto.marche.bentel"

APRI, ACCESSO, VERSIONE, ENTRA, ESCI = 0x060A, 0x060E, 0x060D, 0x0400, 0x0401
RISPOSTA, RICHIESTA, STATO_ZONE, STATO_AREE, ZONE_UTENTE = 0x0502, 0x0800, 0x0811, 0x0812, 0x0770
INSERISCI, DISINSERISCI, ESCLUDI, ATTIVITA = 0x0900, 0x0901, 0x074A, 0x0912


@pytest.fixture
async def bentel(socket_enabled: None) -> AsyncGenerator[CentraleBentelFinta]:
    """Una centrale Bentel finta in ascolto su 127.0.0.1, su una porta qualsiasi."""
    finta = CentraleBentelFinta()
    await finta.avvia()
    yield finta
    await finta.ferma()


@pytest.fixture
async def marca(bentel: CentraleBentelFinta) -> AsyncGenerator[Bentel]:
    with collega(bentel):
        marca = Bentel(dati_di_prova(bentel))
        yield marca
        await marca.chiudi()


def _tempi(**tempi: float):
    """Le attese della marca, accorciate per una prova."""
    return patch.multiple(_MARCA, **tempi)


# --- Le cornici e i messaggi, contro i vettori noti ------------------------------


def test_il_crc_e_quello_di_tutti() -> None:
    # Il valore di controllo del CRC-16/CCITT-FALSE.
    assert filo.crc(b"123456789") == 0x29B1
    # E la centrale finta, che lo calcola per conto suo, è d'accordo.
    assert finta_bentel.crc(b"123456789") == 0x29B1
    assert all(filo.crc(bytes([n, n ^ 0x5A, 7])) == finta_bentel.crc(bytes([n, n ^ 0x5A, 7])) for n in range(256))


def test_le_fughe() -> None:
    # L'esempio della specifica (3.1.1): 01 7D 91 si scrive 01 7D 00 91.
    assert filo.imbottisci(bytes.fromhex("01 7d 91")) == bytes.fromhex("01 7d 00 91")
    assert filo.imbottisci(bytes.fromhex("7d 7e 7f")) == bytes.fromhex("7d00 7d01 7d02")
    assert filo.sbottisci(filo.imbottisci(bytes(range(256)))) == bytes(range(256))
    for rotta in ("7d", "01 7d 03", "7d 7d"):
        with pytest.raises(filo.CorniceRotta):
            filo.sbottisci(bytes.fromhex(rotta))


def test_la_conferma_e_un_pacchetto_vuoto_lungo_quattro() -> None:
    # Lunghezza 4: seq, rseq e i due byte del CRC. Qui il CRC è 7E80, e il suo
    # primo byte va scritto con la fuga anche lui.
    assert filo.crc(bytes.fromhex("04 05 09")) == 0x7E80
    cornice = filo.impacchetta(5, 9)
    assert cornice == bytes.fromhex("7e 04 05 09 7d01 80 7f")
    assert cornice == finta_bentel.cornice(5, 9)
    assert filo.spacchetta(filo.sbottisci(cornice[1:-1])) == (5, 9, b"")
    assert finta_bentel.scornicia(cornice) == (5, 9, b"")


def test_il_comando_della_guida_in_cornice() -> None:
    # La guida: inserire l'area 3 in totale è 09 00, domanda 04, poi 01 03 02.
    comando = bytes.fromhex("0900 04") + filo.variabile(3) + bytes([0x02])
    assert comando == bytes.fromhex("09 00 04 01 03 02")
    cornice = filo.impacchetta(7, 6, comando)
    # Lunghezza: seq, rseq, sei byte di comando, due di CRC.
    assert cornice[:4] == bytes.fromhex("7e 0a 07 06")
    assert cornice[-1] == 0x7F
    assert cornice == finta_bentel.cornice(7, 6, comando)
    assert filo.Cornici().dai(cornice) == [(7, 6, comando)]


def test_la_lunghezza_in_due_byte() -> None:
    comando = bytes(300)
    cornice = filo.impacchetta(1, 1, comando)
    # 2 + 300 + 2 = 304 = 0x130, col primo bit acceso.
    assert cornice[1:3] == bytes.fromhex("81 30")
    assert filo.Cornici().dai(cornice) == [(1, 1, comando)]
    with pytest.raises(filo.CorniceRotta):
        filo.impacchetta(1, 1, bytes(0x8000))


def test_le_cornici_dal_filo_come_arrivano() -> None:
    pieno = (0x7E, 0x7F, bytes.fromhex("0812 02 a500 03") + bytes(range(0x70, 0x80)))
    cornici = filo.Cornici()
    # Sporco davanti, una cornice cominciata e ricominciata, poi due buone.
    arrivo = b"\x00sporco\x7e\x01" + filo.impacchetta(*pieno) + filo.impacchetta(1, 2)
    assert cornici.dai(arrivo) == [pieno, (1, 2, b"")]
    # Un byte alla volta.
    letti = [pacchetto for byte in filo.impacchetta(*pieno) for pacchetto in cornici.dai(bytes([byte]))]
    assert letti == [pieno]
    # Un CRC che non torna si scarta, e si va avanti.
    rotta = bytearray(filo.impacchetta(3, 4, b"\x06\x00"))
    rotta[4] ^= 0x01
    assert cornici.dai(bytes(rotta) + filo.impacchetta(4, 4)) == [(4, 4, b"")]
    assert cornici.rotte == 1
    for corta in ("04 05 09", "09 05 09 7e 80", "04 05 09 7e 81"):
        with pytest.raises(filo.CorniceRotta):
            filo.spacchetta(bytes.fromhex(corta))


def test_il_pin_sul_filo() -> None:
    # Le cifre a mezzo byte, riempite di A davanti.
    assert filo.codice_sul_filo("12345") == bytes.fromhex("a1 23 45")
    assert filo.codice_sul_filo("1234") == bytes.fromhex("aa 12 34")
    assert filo.codice_sul_filo("0001") == bytes.fromhex("aa 00 01")
    assert filo.codice_sul_filo("246810") == bytes.fromhex("24 68 10")
    for sbagliato in ("12a4", "", "1234567", "١٢٣٤", "12 4"):
        with pytest.raises(ValueError):
            filo.codice_sul_filo(sbagliato)


def test_i_numeri_e_le_maschere() -> None:
    assert filo.variabile(None) == b"\x00"
    assert filo.variabile(0) == b"\x01\x00"
    assert filo.variabile(3) == b"\x01\x03"
    assert filo.variabile(300) == b"\x02\x01\x2c"
    assert filo.leggi_variabile(bytes.fromhex("ff 02 01 2c 00"), 1) == (300, 4)
    assert filo.leggi_variabile(bytes.fromhex("00 07"), 0) == (None, 1)
    for troncato in ("", "02 01"):
        with pytest.raises(ValueError):
            filo.leggi_variabile(bytes.fromhex(troncato), 0)
    # La guida: le aree 1, 3, 6 e 8 sono la maschera A5 00.
    assert filo.maschera([1, 3, 6, 8], 2) == bytes.fromhex("a5 00")
    assert filo.accesi(bytes.fromhex("a5 00")) == [1, 3, 6, 8]
    assert filo.accesi(filo.maschera([9, 16, 17], 16)) == [9, 16, 17]


def test_gli_esempi_della_guida() -> None:
    # Lo stato delle aree: quattro aree (1, 3, 6, 8) disinserite e pronte.
    aree = filo.stato_delle_aree(bytes.fromhex("02 a5 00 03") + bytes.fromhex("020000") * 4)
    assert aree == dict.fromkeys([1, 3, 6, 8], bytes.fromhex("020000"))
    # Lo stato delle zone: sedici dalla 1, la 1 esclusa e la 2 in allarme.
    zone = filo.stato_delle_zone(bytes.fromhex("01 01 01 10 01 80 20") + bytes(14))
    assert len(zone) == 16
    assert (zone[1], zone[2], zone[3]) == (0x80, 0x20, 0x00)
    # La versione: 35 00 00 1E è il firmware 3.50.30, e 00B2 un'Absoluta 104.
    assert filo.versione(bytes.fromhex("35 00 00 1e 02 03 00 b2 01 03 01")) == ("3.50.30", "Absoluta 104")
    assert filo.versione(bytes.fromhex("43 00 00 23 02 03 12 34 01 03 01")) == ("4.30.35", "Absoluta")
    # Un guasto, come l'ha mandato una centrale vera: comunicatore IP (F2),
    # guasto di comunicazione (22), in memoria (2). E uno con il numero.
    assert filo.guasti_annunciati(bytes.fromhex("01 f2 01 22 00 02")) == [((0xF2, 0x22, 0), 2)]
    assert filo.guasti_annunciati(bytes.fromhex("01 14 01 86 01 02 01 01 f2 01 22 00 00")) == [
        ((0x14, 0x86, 2), 1),
        ((0xF2, 0x22, 0), 0),
    ]
    # Le zone di un'area, e quelle di tutto l'utente.
    assert filo.zone_assegnate(bytes.fromhex("01 02") + filo.maschera([4, 5], 16)) == (2, [4, 5])
    assert filo.zone_assegnate(b"\x00" + filo.maschera([1, 20], 16)) == (None, [1, 20])


def test_i_nomi_con_la_lunghezza_di_tutto_il_blocco_o_di_uno() -> None:
    testo = b"Porta ingresso  " + b"Finestra cucina\xff"
    # Le centrali vere: la lunghezza è quella del blocco (due nomi, 0x20).
    assert filo.nomi(bytes.fromhex("01 01 01 01 01 02 01 20") + testo) == (1, 1, ["Porta ingresso", "Finestra cucina"])
    # Chi la intende di un nome solo.
    assert filo.nomi(bytes.fromhex("01 01 01 01 01 02 01 10") + testo) == (1, 1, ["Porta ingresso", "Finestra cucina"])
    # Le lettere accentate sono in Windows-1252.
    assert filo.nomi(bytes.fromhex("01 03 01 02 01 02 01 10") + "Città".encode("cp1252").ljust(16)) == (3, 2, ["Città"])


# --- Leggere ---------------------------------------------------------------------


async def test_si_apre_come_vuole_la_scheda(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.apri()
    # Chi siamo, il sì alla sua apertura, l'accesso, il sì al suo, la versione, il PIN.
    assert [quale for quale, _ in bentel.comandi[:6]] == [APRI, RISPOSTA, ACCESSO, RISPOSTA, VERSIONE, ENTRA]
    assert bentel.chiesti(APRI) == [bytes.fromhex("8f 0000 0100 0203 0032 0400 0001 00")]
    assert bentel.chiesti(ACCESSO) == [bytes.fromhex("04 00000000")]
    # I due sì portano il numero di domanda della centrale, e 00.
    assert [dati for quale, dati in bentel.comandi if quale == RISPOSTA] == [b"\x01\x00", b"\x02\x00"]
    # Nessuna area in particolare, livello utente, tre byte di codice.
    assert bentel.chiesti(ENTRA) == [bytes.fromhex("00 02 03 24 68 10")]
    assert bentel.errori == []
    # E ogni pacchetto della centrale, anche quelli che nessuno aspettava, è confermato.
    await asyncio.sleep(0.05)
    assert bentel.tutto_confermato


async def test_legge_aree_e_zone(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    bentel.apri(2)
    bentel.stato_zone[3] = APERTA | ESCLUSA
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == (MODELLO, FIRMWARE)
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA, ("fuori", "casa", "notte"), False)
    ]
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.aree) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", False, False, ("1",)),
        ("2", 2, "Finestra cucina", True, False, ("1",)),
        ("3", 3, "IR soggiorno", True, True, ("1",)),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    # Una domanda per le zone (tutte insieme) e una per le aree, con la maschera di due byte.
    assert bentel.richieste(STATO_ZONE) == [bytes.fromhex("01 01 01 03")]
    assert bentel.richieste(STATO_AREE) == [bytes.fromhex("02 01 00")]
    bentel.apri(2, False)
    quadro = await marca.leggi()
    assert quadro.aree[0].inseribile is True
    assert quadro.aperte() == ()
    assert bentel.errori == []


async def test_allarme_e_sabotaggio_di_una_zona(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    bentel.stato_zone[1] = APERTA | IN_ALLARME
    bentel.stato_zone[3] = SABOTATA
    quadro = await marca.leggi()
    assert [(z.allarme, z.sabotaggio) for z in quadro.zone] == [(True, False), (False, False), (False, True)]
    assert quadro.guasti["sabotaggio"] is True


async def test_il_filo_resta_aperto_tra_una_lettura_e_l_altra(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    for _ in range(3):
        await marca.leggi()
    assert (bentel.connessioni, bentel.accessi) == (1, 1)
    # I nomi e le zone di ogni area si chiedono una volta sola.
    assert len(bentel.richieste(0x0771)) == 2
    assert len(bentel.richieste(ZONE_UTENTE)) == 1
    assert len(bentel.richieste(STATO_ZONE)) == 3


async def test_gli_stati_di_un_area(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    stato = bentel.stato_aree[1]

    async def letto() -> StatoArea:
        return (await marca.leggi()).aree[0].stato

    stato[0] = 0x01 | 0x04
    assert await letto() is StatoArea.FUORI
    stato[0] = 0x01 | 0x02
    assert await letto() is StatoArea.CASA
    stato[0] = 0x01 | 0x02 | 0x10  # parziale senza ritardo d'ingresso
    assert await letto() is StatoArea.NOTTE
    stato[0] = 0x01 | 0x08
    assert await letto() is StatoArea.NOTTE
    stato[0] = 0x01  # un modo «su misura» dell'installatore
    assert await letto() is StatoArea.PARZIALE
    stato[0] = 0x01 | 0x04 | IN_INGRESSO
    assert await letto() is StatoArea.IN_INGRESSO
    stato[1] = 0x01
    assert await letto() is StatoArea.ALLARME
    stato[0], stato[1] = 0x02, 0x40  # disinserita, ma la sirena suona
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.ALLARME
    assert quadro.guasti["sirena"] is True
    stato[1] = 0x02  # c'è un guasto
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.DISINSERITA
    assert (quadro.guasti["guasto"], quadro.guasti["sirena"]) == (True, False)
    stato[0], stato[1] = 0x00, 0x00  # né pronta né non pronta: non lo dice
    assert (await marca.leggi()).aree[0].inseribile is None


async def test_i_guasti_che_la_centrale_annuncia(bentel: CentraleBentelFinta) -> None:
    # Entrando dice i guasti che ha: manca la rete all'alimentatore 1 (adesso),
    # e un guasto di comunicazione che è solo in memoria.
    bentel.guasti = [bytes.fromhex("01 14 01 84 01 01 01"), bytes.fromhex("01 f2 01 22 00 02")]
    marca = Bentel(dati_di_prova(bentel))
    try:
        await marca.apri()
        await asyncio.sleep(0.05)
        assert (await marca.leggi()).guasti == {
            "sabotaggio": False,
            "rete": True,
            "batteria": False,
            "guasto": True,
            "sirena": False,
        }
    finally:
        await marca.chiudi()


async def test_quello_che_la_centrale_dice_da_se_e_confermato(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    bentel.stato_aree[1][1] = 0x01
    bentel.annuncia_stato()
    await asyncio.sleep(0.05)
    # Nessuno ha chiesto niente, eppure l'annuncio è stato confermato subito.
    assert bentel.tutto_confermato
    assert len(bentel.richieste(STATO_AREE)) == 1
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME


async def test_due_aree_con_le_loro_zone(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    bentel.aggiungi_area(2, "Garage")
    bentel.aggiungi_zona(4, "Porta ingresso garage", area=2)
    quadro = await marca.leggi()
    assert [(a.id, a.nome) for a in quadro.aree] == [("1", "Casa"), ("2", "Garage")]
    assert [(z.id, z.aree) for z in quadro.zone] == [("1", ("1",)), ("2", ("1",)), ("3", ("1",)), ("4", ("2",))]
    assert bentel.richieste(STATO_AREE) == [bytes.fromhex("02 03 00")]
    # Una zona aperta in garage ferma il garage, non la casa.
    bentel.apri(4)
    await marca.inserisci("1", "fuori", PIN)
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("2", "fuori", PIN)
    assert no.value.zone == ["4"]
    quadro = await marca.leggi()
    assert [a.stato for a in quadro.aree] == [StatoArea.FUORI, StatoArea.DISINSERITA]
    assert [z.id for z in quadro.aperte(("2",))] == ["4"]
    assert quadro.aperte(("1",)) == ()


# --- Inserire e disinserire --------------------------------------------------------


@pytest.mark.parametrize(
    ("modo", "sul_filo", "stato"),
    [("fuori", 0x02, StatoArea.FUORI), ("casa", 0x01, StatoArea.CASA), ("notte", 0x07, StatoArea.NOTTE)],
)
async def test_inserisce_e_disinserisce(marca: Bentel, bentel: CentraleBentelFinta, modo, sul_filo, stato) -> None:
    await marca.leggi()
    await marca.inserisci("1", modo, PIN)
    # L'area (un byte: 1) e il modo. Nessun codice: comanda chi è entrato.
    assert bentel.chiesti(INSERISCI) == [bytes([0x01, 0x01, sul_filo])]
    assert (await marca.leggi()).aree[0].stato is stato
    await marca.disinserisci("1", PIN)
    assert bentel.chiesti(DISINSERISCI) == [bytes([0x01, 0x01])]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert bentel.errori == []


async def test_il_tempo_d_uscita(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    bentel.con_tempo_d_uscita = True
    await marca.inserisci("1", "fuori", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_USCITA
    bentel.fine_uscita()
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_tra_il_si_e_l_inserimento_l_area_sta_inserendo(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    # La centrale vera dice sì e parte col tempo d'uscita qualche secondo dopo.
    bentel.lenta_a_inserire = True
    await marca.inserisci("1", "fuori", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_USCITA
    bentel.fai_inserire()
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.disinserisci("1", PIN)
    # Se poi non inserisce affatto, passato il suo tempo l'area è quello che è.
    with _tempi(TEMPO_PER_INSERIRE=0):
        await marca.inserisci("1", "fuori", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_dopo_il_si_al_disinserimento_uno_stato_vecchio_non_conta(
    marca: Bentel, bentel: CentraleBentelFinta
) -> None:
    await marca.inserisci("1", "fuori", PIN)
    await marca.disinserisci("1", PIN)
    # La centrale non ha ancora finito, e si dice ancora inserita.
    bentel.stato_aree[1][0] = 0x01 | 0x04
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # Ma solo per poco: se resta inserita, è inserita.
    with _tempi(TEMPO_PER_DISINSERIRE=0):
        await marca.disinserisci("1", PIN)
    bentel.stato_aree[1][0] = 0x01 | 0x04
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_il_codice_sbagliato_non_arriva_alla_centrale(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    with pytest.raises(ErroreCodice):
        await marca.inserisci("1", "fuori", "000000")
    with pytest.raises(ErroreCodice):
        await marca.disinserisci("1", "000000")
    with pytest.raises(ErroreCodice):
        await marca.escludi("1", True, "")
    assert bentel.chiesti(INSERISCI) == bentel.chiesti(DISINSERISCI) == bentel.chiesti(ESCLUDI) == []
    # Senza codice comanda l'utente della configurazione.
    await marca.inserisci("1", "fuori", None)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_il_pin_sbagliato(bentel: CentraleBentelFinta) -> None:
    marca = Bentel({**dati_di_prova(bentel), CONF_CODICE: "111111"})
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    await marca.chiudi()
    assert (bentel.connessioni, bentel.accessi) == (1, 0)
    await asyncio.sleep(0.05)
    assert not bentel.collegata
    # Un PIN che non è fatto di cifre non parte nemmeno.
    marca = Bentel({**dati_di_prova(bentel), CONF_CODICE: "12ab"})
    with pytest.raises(ErroreAccesso):
        await marca.apri()
    assert bentel.connessioni == 1


async def test_con_una_zona_aperta_la_centrale_dice_no(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    quadro = await marca.leggi()
    # Si apre dopo l'ultima lettura: lo sa solo la centrale.
    bentel.apri(2)
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci(quadro.aree[0].id, "fuori", PIN)
    assert no.value.zone == ["2"]
    assert len(bentel.chiesti(INSERISCI)) == 1
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_non_pronta_senza_sapere_quale_zona(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    # Non pronta per una zona che da qui non si vede.
    bentel.stato_aree[1][0] = NON_PRONTA
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("1", "casa", PIN)
    assert no.value.zone is None


async def test_un_no_che_non_e_una_zona(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    bentel.blocco = True
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci("1", "fuori", PIN)
    assert not isinstance(no.value, ZoneAperte | ErroreCodice)
    # Un'area che non è dell'utente, un modo che non c'è: non partono nemmeno.
    bentel.blocco = False
    for area, modo in (("9", "fuori"), ("casa", "fuori"), ("1", "vacanza")):
        with pytest.raises(ErroreComando):
            await marca.inserisci(area, modo, PIN)
    with pytest.raises(ErroreComando):
        await marca.disinserisci("0", PIN)
    assert len(bentel.chiesti(INSERISCI)) == 1
    assert bentel.chiesti(DISINSERISCI) == []


# --- Escludere ---------------------------------------------------------------------


async def test_esclude_una_zona_uscendo_e_rientrando(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    bentel.apri(2)
    await marca.escludi("2", True, PIN)
    # Nessuna area, la zona 2, esclusa; poi l'uscita, che è quando la centrale lo fa.
    assert bentel.chiesti(ESCLUDI) == [bytes.fromhex("00 01 02 01")]
    assert bentel.chiesti(ESCI) == [b"\x00"]
    await asyncio.sleep(0.05)
    assert not bentel.collegata
    # Alla prossima richiesta si rientra da sé, senza richiedere i nomi.
    quadro = await marca.leggi()
    assert (bentel.connessioni, bentel.accessi) == (2, 2)
    assert len(bentel.richieste(0x0771)) == 2
    assert [(z.nome, z.aperta, z.esclusa) for z in quadro.zone][1] == ("Finestra cucina", True, True)
    assert quadro.aree[0].inseribile is True
    assert quadro.aperte() == ()
    # E con la zona esclusa la centrale inserisce.
    await marca.inserisci("1", "fuori", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.disinserisci("1", PIN)
    await marca.escludi("2", False, PIN)
    assert bentel.chiesti(ESCLUDI)[-1] == bytes.fromhex("00 01 02 00")
    assert (await marca.leggi()).zone[1].esclusa is False
    assert bentel.errori == []


async def test_una_zona_che_non_c_e_non_si_esclude(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    for zona in ("9", "cucina"):
        with pytest.raises(ErroreComando):
            await marca.escludi(zona, True, PIN)
    assert bentel.chiesti(ESCLUDI) == []
    assert bentel.connessioni == 1


# --- Quando non risponde, o è presa ------------------------------------------------


async def test_la_centrale_che_non_c_e(bentel: CentraleBentelFinta) -> None:
    dati = dati_di_prova(bentel)
    await bentel.ferma()
    marca = Bentel(dati)
    with pytest.raises(ErroreConnessione):
        await marca.apri()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    await marca.chiudi()


async def test_la_centrale_che_accetta_e_tace(bentel: CentraleBentelFinta) -> None:
    bentel.silenziosa = True
    marca = Bentel(dati_di_prova(bentel))
    with _tempi(TEMPO_CONFERMA=0.02), pytest.raises(ErroreConnessione):
        await marca.leggi()
    await marca.chiudi()
    await asyncio.sleep(0.05)
    assert not bentel.collegata
    # Ha riprovato a mandare lo stesso primo pacchetto, e poi ha lasciato.
    assert bentel.connessioni == 1


async def test_il_filo_cade_e_si_riapre_da_se(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    await bentel.stacca()
    await marca.inserisci("1", "fuori", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    assert (bentel.connessioni, bentel.accessi) == (2, 2)


async def test_presa_da_boss_non_si_bussa_di_continuo(bentel: CentraleBentelFinta) -> None:
    bentel.presa = True
    marca = Bentel(dati_di_prova(bentel))
    with pytest.raises(ErroreOccupata):
        await marca.apri()
    assert bentel.connessioni == 1
    await asyncio.sleep(0.05)
    assert not bentel.collegata
    # BOSS se ne va, ma per un po' non si riprova: la centrale non viene toccata.
    bentel.presa = False
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    assert bentel.connessioni == 1
    # Passata l'attesa si rientra.
    marca._presa_fino_a = 0.0
    assert (await marca.leggi()).aree[0].nome == "Casa"
    assert bentel.connessioni == 2
    await marca.chiudi()


async def test_boss_arriva_a_sessione_aperta(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    bentel.arriva_boss()
    await asyncio.sleep(0.05)
    # La centrale ha chiuso la sessione: per un minuto non la si riapre.
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    with pytest.raises(ErroreOccupata):
        await marca.inserisci("1", "fuori", PIN)
    assert bentel.connessioni == 1
    # Passato il minuto BOSS c'è ancora: la centrale rifiuta, e si aspetta di più.
    with _tempi(ATTESA_DOPO_LA_FINE=0):
        marca._presa_fino_a = 0.0
        with pytest.raises(ErroreOccupata):
            await marca.leggi()
    assert bentel.connessioni == 2
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    assert bentel.connessioni == 2
    # BOSS se ne va, e passata l'attesa tutto torna.
    bentel.presa = False
    marca._presa_fino_a = 0.0
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert bentel.errori == []


async def test_boss_arriva_mentre_si_chiede(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    bentel.muta = 1

    async def arriva() -> None:
        await asyncio.sleep(0.05)
        bentel.arriva_boss()

    compito = asyncio.create_task(arriva())
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    await compito


async def test_occupata_a_un_comando(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    bentel.occupata = 1
    with pytest.raises(ErroreOccupata):
        await marca.inserisci("1", "fuori", PIN)
    # Il filo resta quello.
    await marca.inserisci("1", "fuori", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    assert bentel.connessioni == 1


async def test_una_risposta_persa_si_richiede(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    bentel.muta = 1
    with _tempi(TEMPO_RISPOSTA=0.05):
        quadro = await marca.leggi()
    assert len(quadro.zone) == 3
    assert len(bentel.richieste(STATO_ZONE)) == 3
    assert bentel.connessioni == 1


async def test_tante_domande_senza_risposta_e_il_filo_si_riapre(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    bentel.muta = 100
    with _tempi(TEMPO_RISPOSTA=0.03):
        # Due domande perse per lettura (la domanda e la sua ripetizione).
        for _ in range(2):
            with pytest.raises(ErroreConnessione):
                await marca.leggi()
    bentel.muta = 0
    assert len((await marca.leggi()).zone) == 3
    assert (bentel.connessioni, bentel.accessi) == (2, 2)


async def test_la_centrale_che_vuole_le_zone_una_per_una(bentel: CentraleBentelFinta) -> None:
    bentel.piu_zone_insieme = False
    marca = Bentel(dati_di_prova(bentel))
    try:
        with _tempi(TEMPO_RISPOSTA=0.05):
            quadro = await marca.leggi()
        assert [z.nome for z in quadro.zone] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]
        # Ha provato tutte insieme due volte, poi una per una; e da lì in poi solo così.
        una_per_una = [bytes([1, zona, 1, 1]) for zona in (1, 2, 3)]
        assert bentel.richieste(STATO_ZONE) == [bytes.fromhex("01 01 01 03")] * 2 + una_per_una
        bentel.apri(3)
        assert [z.aperta for z in (await marca.leggi()).zone] == [False, False, True]
        assert bentel.richieste(STATO_ZONE)[5:] == una_per_una
        assert bentel.connessioni == 1
    finally:
        await marca.chiudi()


async def test_una_centrale_come_l_absoluta_16(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    """Visto su una vera: zone dalla 1 alla 18 e la 20, risposte troncate a
    sedici zone, una zona assegnata ma rifiutata, i nomi oltre la 16 rifiutati."""
    for numero in [*range(4, 19), 20]:
        bentel.aggiungi_zona(numero, f"Finestra {numero}")
    for numero in range(2, 9):
        bentel.aggiungi_area(numero, f"Garage {numero}")
    bentel.zone_per_risposta = 16
    bentel.zone_fantasma = {25}
    bentel.nomi_fino_alla_zona = 16
    bentel.apri(18)
    quadro = await marca.leggi()
    assert [z.numero for z in quadro.zone] == [*range(1, 19), 20]
    assert [z.numero for z in quadro.zone if z.aperta] == [18]
    assert quadro.zone[15].nome == "Finestra 16"
    # I nomi rifiutati restano vuoti, senza perdere gli altri.
    assert quadro.zone[16].nome == ""
    assert quadro.zone[2].nome == "IR soggiorno"
    # L'area 8 è la voce 9 dei nomi.
    assert [a.nome for a in quadro.aree] == ["Casa", *(f"Garage {n}" for n in range(2, 9))]
    # La zona rifiutata non si chiede più.
    prima = len(bentel.richieste(STATO_ZONE))
    bentel.apri(18, False)
    bentel.apri(20)
    assert [z.numero for z in (await marca.leggi()).zone if z.aperta] == [20]
    dopo = bentel.richieste(STATO_ZONE)[prima:]
    assert bytes([1, 25, 1, 1]) not in dopo
    assert bentel.errori == []


async def test_la_centrale_che_risponde_sempre_con_tutte_le_zone(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    # Vista su un'Absoluta Plus: a ogni domanda, tutte le zone dalla 1.
    bentel.aggiungi_zona(7, "Finestra 7")
    bentel.tutte_le_zone = True
    bentel.apri(7)
    quadro = await marca.leggi()
    assert [(z.numero, z.aperta) for z in quadro.zone] == [(1, False), (2, False), (3, False), (7, True)]
    # Il buco tra la 3 e la 7 non costa una seconda domanda.
    assert len(bentel.richieste(STATO_ZONE)) == 1


async def test_se_non_annuncia_aree_e_zone_le_si_chiede(bentel: CentraleBentelFinta) -> None:
    bentel.annuncia = False
    bentel.zone_per_area = False
    marca = Bentel(dati_di_prova(bentel))
    try:
        with _tempi(ATTESA_DELLE_NOTIFICHE=0.05, TEMPO_FACOLTATIVA=0.05):
            quadro = await marca.leggi()
        assert [a.nome for a in quadro.aree] == ["Casa"]
        assert [z.nome for z in quadro.zone] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]
        # Di che area sia una zona questa centrale non lo dice: sono di tutte.
        assert all(z.aree == () for z in quadro.zone)
        # Le aree: lo stato di tutte e sedici. Le zone: quelle dell'utente, poi (una
        # volta sola, senza insistere) quelle dell'area 1.
        assert bentel.richieste(STATO_AREE)[0] == bytes.fromhex("02 ff ff")
        assert bentel.richieste(ZONE_UTENTE) == [bytes.fromhex("01 00"), bytes.fromhex("01 01")]
        bentel.apri(1)
        with pytest.raises(ZoneAperte) as no:
            await marca.inserisci("1", "fuori", PIN)
        assert no.value.zone == ["1"]
    finally:
        await marca.chiudi()


# --- Il filo ------------------------------------------------------------------------


async def test_i_numeri_di_sequenza_fanno_il_giro(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    # Dopo il 255 viene l'1, per chi scrive e per chi risponde.
    for _ in range(150):
        await marca.leggi()
    assert len(bentel.comandi) > 300
    assert bentel.errori == []
    assert bentel.connessioni == 1
    await asyncio.sleep(0.05)
    assert bentel.tutto_confermato


async def test_un_pacchetto_non_confermato_si_rimanda(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    await marca.leggi()
    prima = len(bentel.comandi)
    bentel.sorda = 2
    with _tempi(TEMPO_CONFERMA=0.03):
        await marca.inserisci("1", "fuori", PIN)
    # Arrivato una volta sola, con lo stesso numero di sequenza: nessun errore.
    assert [quale for quale, _ in bentel.comandi[prima:]] == [INSERISCI]
    assert bentel.errori == []
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_nel_silenzio_dice_ci_sono(marca: Bentel, bentel: CentraleBentelFinta) -> None:
    with _tempi(SILENZIO_MASSIMO=0.1):
        await marca.leggi()
        await asyncio.sleep(0.45)
    assert bentel.chiesti(ATTIVITA)
    assert set(bentel.chiesti(ATTIVITA)) == {bytes.fromhex("00 04")}
    assert bentel.connessioni == 1
    assert bentel.errori == []


async def test_chiudendo_esce_e_lascia_libera_la_scheda(bentel: CentraleBentelFinta) -> None:
    marca = Bentel(dati_di_prova(bentel))
    await marca.leggi()
    await marca.chiudi()
    assert bentel.chiesti(ESCI) == [b"\x00"]
    await asyncio.sleep(0.05)
    assert not bentel.collegata
    # Chiudere due volte, o senza aver mai aperto, non fa niente.
    await marca.chiudi()
    await Bentel(dati_di_prova(bentel)).chiudi()
    # E dopo si può riaprire.
    assert len((await marca.leggi()).zone) == 3
    await bentel.stacca()
    await marca.chiudi()
