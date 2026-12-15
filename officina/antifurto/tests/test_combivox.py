"""La marca Combivox da sola, contro la centrale finta: senza Home Assistant."""

from __future__ import annotations

import base64
from collections.abc import AsyncGenerator
from unittest.mock import patch

import aiohttp
import pytest

from custom_components.gdahome_antifurto.const import CONF_CODICE
from custom_components.gdahome_antifurto.marche import combivox as modulo
from custom_components.gdahome_antifurto.marche.combivox import (
    PERMUTA_DEL_COMANDO,
    PERMUTA_DELL_ACCESSO,
    Combivox,
    Stato,
    codice_pieno,
    credenziale,
    leggi_nomi,
    leggi_stato,
    modello,
    parola,
    stato_area,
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

from .centrale_combivox import (
    CODICE,
    MODELLO,
    CentraleCombivoxFinta,
    codice_del_basic,
    codice_della_parola,
    collega,
    dati_di_prova,
)

INSERISCI_CASA = ("/insAree.xml", "bIns0=1&idc=49&fIns=0")
DISINSERISCI_TUTTO = ("/insAree.xml", "bIns0=0&idc=49&fIns=0")


@pytest.fixture
async def combivox(socket_enabled: None) -> AsyncGenerator[CentraleCombivoxFinta]:
    """Una centrale Combivox finta in ascolto su 127.0.0.1, senza le attese del sito vero."""
    finta = CentraleCombivoxFinta()
    await finta.avvia()
    with collega(finta):
        yield finta
    await finta.ferma()


@pytest.fixture
async def marca(combivox: CentraleCombivoxFinta) -> AsyncGenerator[Combivox]:
    async with aiohttp.ClientSession() as sessione:
        marca = Combivox(dati_di_prova(combivox), sessione)
        yield marca
        await marca.chiudi()


# --- La parola d'accesso: contro i valori del riferimento --------------------------

# (codice, utente, permutazione a caso, due cifre in coda al codice, due cifre in
# testa) → parola e `Basic`: calcolati facendo girare `auth.py` di
# `ha-combivox-web` col caso fissato.
VETTORI = [
    ("246810", "admin", (3, 1, 4, 8, 5, 7, 2, 6), "37", "59", "590426873120374615", "YWRtaW46NTkwNDI2ODczMTIwMzc0NjE1"),
    (
        "246810",
        "combivox",
        (3, 1, 4, 8, 5, 7, 2, 6),
        "37",
        "59",
        "590341762820374615",
        "Y29tYml2b3g6NTkwMzQxNzYyODIwMzc0NjE1",
    ),
    ("123400", "admin", (1, 2, 3, 4, 5, 6, 7, 8), "05", "00", "002001405301234567", "YWRtaW46MDAyMDAxNDA1MzAxMjM0NTY3"),
    ("135790", "admin", (8, 7, 6, 5, 4, 3, 2, 1), "99", "01", "015997109376543210", "YWRtaW46MDE1OTk3MTA5Mzc2NTQzMjEw"),
    (
        "135790",
        "combivox",
        (5, 2, 8, 1, 7, 3, 6, 4),
        "40",
        "73",
        "730194507341706253",
        "Y29tYml2b3g6NzMwMTk0NTA3MzQxNzA2MjUz",
    ),
]


@pytest.mark.parametrize(("codice", "utente", "mossa", "coda", "testa", "attesa", "basic"), VETTORI)
def test_la_parola_d_accesso_e_quella_del_riferimento(codice, utente, mossa, coda, testa, attesa, basic) -> None:
    permuta = PERMUTA_DELL_ACCESSO if utente == "admin" else PERMUTA_DEL_COMANDO
    assert parola(codice, permuta, mossa, testa, coda) == attesa
    # Lo stesso con il caso tirato dove lo tira il riferimento: la permutazione,
    # le due cifre di coda, le due di testa.
    estratti = iter([int(coda), int(testa)])
    with (
        patch.object(modulo.random, "sample", return_value=list(mossa)),
        patch.object(modulo.random, "randint", side_effect=lambda *_: next(estratti)),
    ):
        assert credenziale(utente, codice, permuta) == basic
    # E la centrale finta, che la disfa, ritrova il codice.
    assert codice_della_parola(attesa, permuta) == codice


def test_ogni_parola_e_diversa_e_si_disfa() -> None:
    viste = set()
    for _ in range(50):
        for utente, permuta in (("admin", PERMUTA_DELL_ACCESSO), ("combivox", PERMUTA_DEL_COMANDO)):
            basic = credenziale(utente, CODICE, permuta)
            viste.add(basic)
            chi, _, scritta = base64.b64decode(basic).decode().partition(":")
            assert chi == utente
            assert len(scritta) == 18
            assert scritta.isdecimal()
            assert codice_del_basic(basic, utente, permuta) == CODICE
            # Con l'altra permutazione non è lo stesso codice.
            altra = PERMUTA_DEL_COMANDO if utente == "admin" else PERMUTA_DELL_ACCESSO
            assert codice_della_parola(scritta, altra) != CODICE
    assert len(viste) > 90
    assert codice_della_parola("12345", PERMUTA_DELL_ACCESSO) is None
    assert codice_della_parola("590426873120374611", PERMUTA_DELL_ACCESSO) is None


def test_il_codice_corto_si_allunga_con_gli_zeri() -> None:
    assert codice_pieno("1234") == "123400"
    assert codice_pieno(" 246810 ") == "246810"
    assert codice_pieno(246810) == "246810"
    assert codice_pieno(None) == "000000"


# --- La riga di stato: i posti del riferimento ---------------------------------------


def _riga(segnale: int = 96, lunga: int = 1506, scritte: tuple[tuple[int, str], ...] = ()) -> str:
    """Una riga di soli zeri col segnale e lo stato a riposo, come nelle prove del riferimento."""
    riga = list("0" * lunga)
    riga[segnale : segnale + 6] = "FFFFFF"
    riga[segnale - 32 : segnale - 30] = "08"
    for da, che in scritte:
        riga[da : da + len(che)] = che
    return "<root><si>" + "".join(riga) + "</si></root>"


def _aperte(stato: Stato, fra: range | tuple[int, ...] = range(1, 321)) -> list[int]:
    return [n for n in fra if stato.aperta(n)]


@pytest.mark.parametrize("segnale", [64, 96])
@pytest.mark.parametrize("zona", [1, 8, 9, 16, 17, 24, 64, 128, 320])
def test_le_zone_aperte_ai_bordi(segnale: int, zona: int) -> None:
    # Dal riferimento: la zona sta due caratteri ogni otto zone dopo segnale + 10, un bit per zona.
    da = segnale + 10 + 2 * ((zona - 1) // 8)
    stato = leggi_stato(_riga(segnale, scritte=((da, f"{1 << ((zona - 1) % 8):02X}"),)))
    assert _aperte(stato) == [zona]
    assert stato.condizione == "08"
    assert stato.inserite == 0


def test_i_posti_misurati_sul_riferimento() -> None:
    # Zone aperte: «02» a 110 è la 18, «04» a 108 la 11, «01» a 110 la 17.
    assert _aperte(leggi_stato(_riga(scritte=((110, "02"),)))) == [18]
    assert _aperte(leggi_stato(_riga(scritte=((108, "04"), (110, "01"))))) == [11, 17]
    # Aree inserite: «0001» a 84 è l'area 1.
    assert leggi_stato(_riga(scritte=((84, "0001"),))).inserite == 1
    assert leggi_stato(_riga(scritte=((84, "0000"),))).inserite == 0
    assert leggi_stato(_riga(scritte=((84, "000C"),))).inserite == 0b1100
    # Zone incluse a 190 e memoria d'allarme a 1422: «04» due caratteri dopo è la zona 11.
    stato = leggi_stato(_riga(scritte=((192, "04"), (1424, "04"))))
    assert [n for n in range(1, 321) if stato.esclusa(n) is False] == [11]
    assert [n for n in range(1, 321) if stato.in_memoria(n)] == [11]
    assert stato.esclusa(12) is True
    # Le anomalie 346 caratteri dopo il segnale, lo stato 32 prima.
    stato = leggi_stato(_riga(scritte=((442, "40"), (64, "8C"))))
    assert (stato.anomalie, stato.condizione, stato.in_allarme) == (0x40, "8C", True)
    stato = leggi_stato(_riga(64, 1442, scritte=((410, "01"), (32, "0c"))))
    assert (stato.anomalie, stato.condizione, stato.in_allarme) == (1, "0C", False)


def test_la_elisa_24_gsm_con_smartweb_ha_le_zone_due_byte_dopo() -> None:
    # Dal riferimento: le zone 10, 11, 13…16 a 112 e le 17 e 18 a 114.
    osservate = [(10, 112, "02"), (11, 112, "04"), (13, 112, "10"), (14, 112, "20"), (15, 112, "40")]
    osservate += [(16, 112, "80"), (17, 114, "01"), (18, 114, "02")]
    for zona, da, che in osservate:
        assert _aperte(leggi_stato(_riga(scritte=((da, che),)), sfasata=True)) == [zona]
    assert _aperte(leggi_stato(_riga(scritte=((112, "04"), (114, "02"))), sfasata=True)) == [11, 18]
    # Le altre centrali, e questa con un'altra riga, restano com'erano.
    assert _aperte(leggi_stato(_riga(scritte=((110, "01"), (114, "02"))))) == [17, 34]
    for segnale, lunga in ((64, 1506), (96, 1504), (96, 1508)):
        riga = _riga(segnale, lunga, ((segnale + 14, "01"), (segnale + 18, "02")))
        assert _aperte(leggi_stato(riga, sfasata=True), (17, 18)) == [17]
    # Le incluse e la memoria non si spostano.
    stato = leggi_stato(_riga(scritte=((192, "04"), (196, "80"), (1424, "04"), (1428, "80"))), sfasata=True)
    assert stato.esclusa(11) is False
    assert stato.in_memoria(11) is True


def test_una_riga_che_non_e_di_stato() -> None:
    for testo in (
        "<html><body>Login</body></html>",
        "<response><si></si></response>",
        "<response><si>00FF</si></response>",
        "<response><si>" + "0" * 1506 + "</si></response>",
        "<response><si>" + "0" * 64 + "FFFFFF0101" + "</si></response>",
    ):
        with pytest.raises(ValueError, match="riga di stato"):
            leggi_stato(testo)
    # Una riga corta ma col suo segnale si legge per quello che ha.
    corta = leggi_stato("<response><si>" + "0" * 64 + "FFFFFF0101" + "05" + "</si></response>")
    assert _aperte(corta) == [1, 3]
    assert (corta.esclusa(1), corta.in_memoria(1), corta.anomalie) == (None, None, None)


@pytest.mark.parametrize(
    ("condizione", "inserita", "altre", "attesa"),
    [
        ("0C", False, False, StatoArea.DISINSERITA),
        ("08", False, False, StatoArea.DISINSERITA),
        ("0C", True, False, StatoArea.FUORI),
        ("08", True, False, StatoArea.FUORI),
        ("0E", True, False, StatoArea.IN_USCITA),
        ("0D", True, False, StatoArea.IN_USCITA),
        ("0A", True, False, StatoArea.IN_USCITA),
        ("0E", False, True, StatoArea.DISINSERITA),
        ("0D", False, False, StatoArea.DISINSERITA),
        ("8D", True, False, StatoArea.IN_INGRESSO),
        ("8D", False, True, StatoArea.DISINSERITA),
        ("8C", True, False, StatoArea.ALLARME),
        ("88", True, False, StatoArea.ALLARME),
        # Suona, ma non dice per quale area: sono le inserite; tutte, se non ce n'è nessuna.
        ("8C", False, True, StatoArea.DISINSERITA),
        ("8C", False, False, StatoArea.ALLARME),
        # Un valore che il riferimento non conosce: decidono le aree.
        ("4C", True, False, StatoArea.FUORI),
        ("4C", False, False, StatoArea.DISINSERITA),
    ],
)
def test_lo_stato_della_centrale_dato_alle_aree(condizione, inserita, altre, attesa) -> None:
    inserite = (1 if inserita else 0) | (2 if altre else 0)
    assert stato_area(inserita, Stato(condizione=condizione, inserite=inserite, aperte=b"")) is attesa


def test_i_nomi_e_il_modello() -> None:
    testo = (
        "<response><a1>43617361</a1><a2></a2><a3>20202020</a3><a9>43617361</a9>"
        "<z1>506F72746120696E67726573736F</z1><z2>ZZ</z2><z3>C3A8</z3><z4>E8</z4><z5>4952200000</z5>"
        "<z321>41</z321><b1>41</b1><z6>123</z6></response>"
    )
    assert leggi_nomi(testo) == ({1: "Casa"}, {1: "Porta ingresso", 3: "è", 4: "è", 5: "IR"})
    assert leggi_nomi("<html></html>") == ({}, {})
    assert modello("AMICA 64 GSM", "Amicaweb") == "Amica 64 GSM (Amicaweb)"
    assert modello("elisa 24 lte", "") == "Elisa 24 LTE"
    assert modello("", "Smartweb") == ""


# --- Contro la centrale finta ------------------------------------------------------


async def test_legge_aree_e_zone(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.apri(2)
    combivox.escluse.add(3)
    combivox.memoria.add(1)
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == (MODELLO, "")
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA, ("fuori",), None)
    ]
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.allarme, z.aree) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", False, False, False, ()),
        ("2", 2, "Finestra cucina", True, False, False, ()),
        ("3", 3, "IR soggiorno", False, True, False, ()),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    assert quadro.guasti == {"guasto": False}
    combivox.anomalie = 0x40
    assert (await marca.leggi()).guasti == {"guasto": True}
    # I nomi li ha chiesti come il sito vuole, e una volta sola; è entrata una volta.
    assert combivox.provenienze["/reqProg.cgi?id=9"] == f"http://127.0.0.1:{combivox.porta}/index.htm?id=6"
    assert combivox.richieste.count("GET /labelProgStato.xml") == 1
    assert combivox.richieste.count("GET /jscript9.js") == 1
    assert combivox.accessi == 1


async def test_l_altra_riga_e_le_zone_sparse(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    # Amicaweb senza il nome dell'operatore: il segnale è a 64, e la riga è più corta.
    combivox.segnale, combivox.lunghezza = 64, 1442
    combivox.zone = {2: "Finestra cucina", 17: "Porta ingresso", 64: "IR soggiorno"}
    combivox.aree = {1: "Casa", 3: "Garage"}
    combivox.inserite = {3}
    combivox.aperte = {17, 64, 5}
    quadro = await marca.leggi()
    assert [(a.id, a.nome, a.stato) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA),
        ("3", "Garage", StatoArea.FUORI),
    ]
    assert [(z.numero, z.nome, z.aperta) for z in quadro.zone] == [
        (2, "Finestra cucina", False),
        (17, "Porta ingresso", True),
        (64, "IR soggiorno", True),
    ]


async def test_la_elisa_sfasata_si_riconosce_da_se(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.tipo, combivox.web, combivox.sfasamento = "ELISA 24 GSM", "Smartweb", 4
    combivox.zone[18] = "IR soggiorno"
    del combivox.zone[3]
    combivox.aperte = {2, 18}
    quadro = await marca.leggi()
    assert quadro.modello == "Elisa 24 GSM (Smartweb)"
    assert [(z.numero, z.aperta) for z in quadro.zone] == [(1, False), (2, True), (18, True)]


async def test_inserisce_e_disinserisce(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    quadro = await marca.leggi()
    area = quadro.aree[0].id
    await marca.inserisci(area, "fuori", CODICE)
    assert combivox.comandi == [INSERISCI_CASA]
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    # Già inserita: non si bussa di nuovo.
    await marca.inserisci(area, "fuori", None)
    assert combivox.comandi == [INSERISCI_CASA]
    await marca.disinserisci(area, CODICE)
    assert combivox.comandi == [INSERISCI_CASA, DISINSERISCI_TUTTO]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # Già disinserita: lo stesso.
    await marca.disinserisci(area, None)
    assert len(combivox.comandi) == 2


async def test_c_e_solo_fuori(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    quadro = await marca.leggi()
    assert quadro.aree[0].modi == ("fuori",)
    for modo in ("casa", "notte"):
        with pytest.raises(NonSiPuo):
            await marca.inserisci(quadro.aree[0].id, modo, CODICE)
    with pytest.raises(ErroreComando):
        await marca.inserisci("7", "fuori", CODICE)
    with pytest.raises(ErroreComando):
        await marca.disinserisci("garage", CODICE)
    assert combivox.comandi == []


async def test_con_due_aree_si_tocca_solo_la_sua(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.aree[2] = "Garage"
    quadro = await marca.leggi()
    assert [a.nome for a in quadro.aree] == ["Casa", "Garage"]
    await marca.inserisci("1", "fuori", CODICE)
    await marca.inserisci("2", "fuori", CODICE)
    # La maschera dice quali aree restano inserite: la seconda porta con sé la prima.
    assert combivox.comandi[-1] == ("/insAree.xml", "bIns0=3&idc=49&fIns=0")
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.FUORI, StatoArea.FUORI]
    await marca.disinserisci("1", CODICE)
    assert combivox.comandi[-1] == ("/insAree.xml", "bIns0=2&idc=49&fIns=0")
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.FUORI]


async def test_il_tempo_d_uscita_e_il_preallarme(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.tempo_d_uscita = True
    await marca.leggi()
    await marca.inserisci("1", "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_USCITA
    combivox.in_uscita = False
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    combivox.in_ingresso = True
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_INGRESSO
    # Si disinserisce anche nel preallarme, per la strada di sempre.
    await marca.disinserisci("1", CODICE)
    assert combivox.comandi[-1] == DISINSERISCI_TUTTO
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_l_uscita_che_non_segna_ancora_l_area(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    # Se la centrale segnasse l'area solo a tempo scaduto, il tempo d'uscita che parte
    # basta a dire che ha preso il comando.
    await marca.leggi()
    with patch.object(combivox, "_inserisci", side_effect=lambda *_: setattr(combivox, "in_uscita", True)):
        await marca.inserisci("1", "fuori", CODICE)
    assert combivox.comandi == [INSERISCI_CASA]
    assert combivox.inserite == set()
    # E da lì si può annullare, anche se l'area non è ancora segnata.
    await marca.disinserisci("1", CODICE)
    assert combivox.comandi[-1] == DISINSERISCI_TUTTO
    assert combivox.in_uscita is False


async def test_con_una_zona_aperta_non_inserisce_e_dice_quale(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.apri(2)
    combivox.apri(3)
    combivox.escluse.add(3)
    await marca.leggi()
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("1", "fuori", CODICE)
    assert no.value.zone == ["2"]
    assert combivox.comandi == [INSERISCI_CASA]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # Chiusa la finestra, va.
    combivox.apri(2, False)
    await marca.inserisci("1", "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_un_uscita_che_c_era_gia_non_vale_da_conferma(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    # Il riferimento non è sicuro di che cosa sia «0D»: se una centrale lo desse
    # anche a riposo, non deve bastare a dire che l'area si è inserita.
    combivox.apri(1)
    await marca.leggi()
    with patch.object(combivox, "condizione", return_value="0D"):
        assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
        with pytest.raises(ZoneAperte) as no:
            await marca.inserisci("1", "fuori", CODICE)
        assert no.value.zone == ["1"]
        combivox.apri(1, False)
        await marca.inserisci("1", "fuori", CODICE)
        assert (await marca.leggi()).aree[0].stato is StatoArea.IN_USCITA


async def test_esclude_e_riprende_una_zona(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    assert Combivox.ESCLUDE_ZONE is True
    combivox.apri(2)
    await marca.leggi()
    await marca.escludi("2", True, CODICE)
    assert combivox.comandi == [("/execBypass.xml", "nCmd=2&idc=49")]
    assert combivox.escluse == {2}
    assert [(z.numero, z.esclusa) for z in (await marca.leggi()).zone] == [(1, False), (2, True), (3, False)]
    # È uno scambio: già esclusa, non lo si rimanda (la riprenderebbe).
    await marca.escludi("2", True, CODICE)
    assert len(combivox.comandi) == 1
    # Con la finestra esclusa si inserisce.
    await marca.inserisci("1", "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.disinserisci("1", CODICE)
    await marca.escludi("2", False, CODICE)
    assert combivox.comandi[-1] == ("/execBypass.xml", "nCmd=2&idc=49")
    assert combivox.escluse == set()
    await marca.escludi("2", False, None)
    assert len(combivox.comandi) == 4
    with pytest.raises(ErroreComando):
        await marca.escludi("9", True, CODICE)
    with pytest.raises(ErroreCodice):
        await marca.escludi("2", True, "000000")
    assert len(combivox.comandi) == 4


async def test_lo_scambio_che_non_riesce(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    await marca.leggi()
    combivox.pigra = 99
    with pytest.raises(ErroreComando):
        await marca.escludi("1", True, CODICE)
    # Mandato una volta sola: due scambi si disfano.
    assert combivox.comandi == [("/execBypass.xml", "nCmd=1&idc=49")]
    # Una riga di stato senza le zone incluse: non si scambia alla cieca.
    combivox.pigra = 0
    combivox.lunghezza = combivox.segnale + 92
    with pytest.raises(NonSiPuo):
        await marca.escludi("2", True, CODICE)
    assert len(combivox.comandi) == 1


async def test_il_codice_sbagliato_del_comando(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    await marca.leggi()
    with pytest.raises(ErroreCodice):
        await marca.inserisci("1", "fuori", "000000")
    combivox.inserite = {1}
    with pytest.raises(ErroreCodice):
        await marca.disinserisci("1", "135790")
    assert combivox.comandi == []
    assert combivox.inserite == {1}
    # Senza codice comanda chi è entrato; gli spazi intorno non contano.
    await marca.disinserisci("1", f" {CODICE} ")
    assert combivox.inserite == set()


async def test_il_codice_di_quattro_cifre(combivox: CentraleCombivoxFinta) -> None:
    combivox.codice = "123400"
    async with aiohttp.ClientSession() as sessione:
        marca = Combivox(dati_di_prova(combivox) | {CONF_CODICE: "1234"}, sessione)
        assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
        await marca.inserisci("1", "fuori", "1234")
        assert combivox.inserite == {1}
        with pytest.raises(ErroreCodice):
            await marca.disinserisci("1", "12345")


async def test_il_codice_che_la_centrale_non_accetta(combivox: CentraleCombivoxFinta) -> None:
    async with aiohttp.ClientSession() as sessione:
        marca = Combivox(dati_di_prova(combivox) | {CONF_CODICE: "111111"}, sessione)
        with pytest.raises(ErroreAccesso):
            await marca.apri()
        with pytest.raises(ErroreAccesso):
            await marca.leggi()
        # Ha bussato e ha insistito quanto il sito vuole, poi ha smesso.
        assert sum(r.startswith("POST /login.cgi?Basic%20") for r in combivox.richieste) == 2
        assert sum(r.startswith("POST /login2.cgi?Basic%20") for r in combivox.richieste) == 12
        assert combivox.accessi == 0
        # Un codice che non è di cifre non parte nemmeno.
        prima = len(combivox.richieste)
        with pytest.raises(ErroreAccesso):
            await Combivox(dati_di_prova(combivox) | {CONF_CODICE: "abc"}, sessione).leggi()
        assert len(combivox.richieste) == prima


async def test_il_biscotto_che_arriva_dopo(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.senza_biscotto = 4
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
    assert sum(r.startswith("POST /login2.cgi") for r in combivox.richieste) == 5
    assert sum(r.startswith("POST /login.cgi") for r in combivox.richieste) == 1


async def test_il_biscotto_dato_prima_di_rimandare(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.rimbalza = True
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
    assert "GET /index.htm" in combivox.richieste
    assert combivox.accessi == 1


async def test_la_centrale_che_non_c_e(combivox: CentraleCombivoxFinta) -> None:
    porta = combivox.porta
    async with aiohttp.ClientSession() as sessione:
        marca = Combivox(dati_di_prova(combivox), sessione)
        await marca.leggi()
        await combivox.ferma()
        with pytest.raises(ErroreConnessione):
            await marca.leggi()
        with pytest.raises(ErroreConnessione):
            await marca.inserisci("1", "fuori", CODICE)
        with pytest.raises(ErroreConnessione):
            await Combivox({"host": "127.0.0.1", "port": porta, CONF_CODICE: CODICE}, sessione).apri()


async def test_la_centrale_che_non_risponde_in_tempo(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    await marca.leggi()
    combivox.lenta = 0.5
    with patch.object(modulo, "TEMPO_MASSIMO", 0.05), pytest.raises(ErroreConnessione):
        await marca.leggi()
    with patch.object(modulo, "TEMPO_MASSIMO", 0.05), pytest.raises(ErroreConnessione):
        await marca.inserisci("1", "fuori", CODICE)
    assert combivox.comandi == []
    combivox.lenta = 0
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]


async def test_una_risposta_che_non_e_la_sua(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    combivox.rotta = False
    await marca.leggi()
    combivox.stato_rotto = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    combivox.stato_rotto = False
    combivox.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.disinserisci("1", CODICE)


async def test_la_sessione_scaduta_si_riprende(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    await marca.leggi()
    await marca.leggi()
    assert combivox.accessi == 1
    # La centrale la dimentica (si è riavviata, o è scaduta): dà la pagina
    # d'ingresso al posto dello stato. Si rientra, una volta, senza rifare il resto.
    combivox.sessioni.clear()
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
    assert combivox.accessi == 2
    assert combivox.richieste.count("GET /labelProgStato.xml") == 1
    # Lo stesso nel mezzo di un comando.
    combivox.sessioni.clear()
    await marca.inserisci("1", "fuori", CODICE)
    assert combivox.accessi == 3
    assert combivox.inserite == {1}


async def test_non_fa_piu_entrare_dopo_che_si_era_entrati(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    await marca.leggi()
    # Qualcuno è sul sito della centrale e la sessione è sua: non è il codice a essere sbagliato.
    combivox.sessioni.clear()
    combivox.senza_biscotto = 99
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    combivox.senza_biscotto = 0
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]


async def test_la_sessione_che_la_centrale_non_riconosce(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    await marca.leggi()
    # Dà il biscotto ma poi non lo riconosce: non si gira in tondo.
    with patch.object(combivox, "_dentro", return_value=False), pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert combivox.accessi == 2


async def test_i_nomi_che_arrivano_dopo(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.nomi_lenti = 3
    assert [z.nome for z in (await marca.leggi()).zone] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]
    assert combivox.richieste.count("GET /labelProgStato.xml") == 4
    # Prima li ha fatti preparare.
    assert combivox.richieste.index("GET /reqProg.cgi?id=9") < combivox.richieste.index("GET /labelProgStato.xml")


async def test_i_nomi_che_non_arrivano(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.nomi_lenti = 99
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert combivox.richieste.count("GET /labelProgStato.xml") == 5
    # Alla prossima lettura si riprova, e il modello non lo si richiede.
    combivox.nomi_lenti = 0
    assert len((await marca.leggi()).zone) == 3
    assert combivox.richieste.count("GET /jscript9.js") == 1


async def test_la_centrale_senza_nomi(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    aree, combivox.aree = combivox.aree, {}
    zone, combivox.zone = combivox.zone, {}
    quadro = await marca.leggi()
    assert (quadro.aree, quadro.zone) == ((), ())
    # Una pagina vuota non si tiene: può essere solo presto.
    combivox.aree, combivox.zone = aree, zone
    assert len((await marca.leggi()).zone) == 3


async def test_l_effetto_che_arriva_dopo(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    await marca.leggi()
    combivox.pigra = 3
    await marca.inserisci("1", "fuori", CODICE)
    assert combivox.inserite == {1}
    await marca.disinserisci("1", CODICE)
    assert combivox.inserite == set()
    await marca.escludi("3", True, CODICE)
    assert combivox.escluse == {3}
    assert len(combivox.comandi) == 3


async def test_il_comando_che_la_centrale_non_esegue(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    await marca.leggi()
    combivox.pigra = 99
    # Niente di aperto e l'area non si inserisce: è un no, ma non per le zone.
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci("1", "fuori", CODICE)
    assert not isinstance(no.value, ZoneAperte)
    combivox.pigra = 0
    combivox.inserite = {1}
    combivox.pigra = 99
    with pytest.raises(ErroreComando):
        await marca.disinserisci("1", CODICE)
    assert [c[0] for c in combivox.comandi] == ["/insAree.xml", "/insAree.xml"]


async def test_in_allarme_si_disinserisce_per_l_altra_strada(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    combivox.aree[2] = "Garage"
    combivox.inserite = {1}
    await marca.leggi()
    combivox.scatta(2)
    quadro = await marca.leggi()
    # In allarme è l'area inserita; la zona è quella in memoria.
    assert [a.stato for a in quadro.aree] == [StatoArea.ALLARME, StatoArea.DISINSERITA]
    assert [z.allarme for z in quadro.zone] == [False, True, False]
    # Il sito prima rimanda, poi fa aspettare, poi disinserisce.
    combivox.rimanda = 1
    combivox.aspetta = 1
    await marca.disinserisci("1", CODICE)
    assert [c[0] for c in combivox.comandi] == [
        "/reqProg.cgi?req=255",
        "/reqProg.cgi?req=255",
        "/reqProg.cgi?req=0",
        "/reqProg.cgi?req=0",
    ]
    corpi = [c[1] for c in combivox.comandi]
    # A ogni RESEND una parola nuova; dopo il WAIT la stessa, tre volte.
    assert corpi[0] != corpi[1]
    assert corpi[1] == corpi[2] == corpi[3]
    basic = corpi[1].removeprefix("txt_zip=Basic=").split("&")[0]
    assert corpi[1] == f"txt_zip=Basic={basic}&hTxt=Basic={basic}&ncc=6"
    assert codice_del_basic(basic, "combivox", PERMUTA_DEL_COMANDO) == CODICE
    assert combivox.provenienze["/reqProg.cgi?req=0"] == f"http://127.0.0.1:{combivox.porta}/index.htm?id=10&req=0"
    quadro = await marca.leggi()
    assert [a.stato for a in quadro.aree] == [StatoArea.DISINSERITA, StatoArea.DISINSERITA]
    # La memoria resta in centrale, ma la zona non è più «in allarme».
    assert combivox.memoria == {2}
    assert [z.allarme for z in quadro.zone] == [False, False, False]


async def test_in_allarme_al_primo_colpo_o_mai(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    await marca.leggi()
    # Suona con niente di inserito (un sabotaggio): in allarme sono tutte le aree.
    combivox.scatta(1)
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME
    combivox.subito = True
    await marca.disinserisci("1", CODICE)
    assert [c[0] for c in combivox.comandi] == ["/reqProg.cgi?req=255"]
    assert combivox.suona is False
    # Rimanda sempre: dopo cinque parole si smette.
    combivox.comandi.clear()
    combivox.inserite = {1}
    combivox.scatta(1)
    combivox.rimanda = 99
    with pytest.raises(ErroreComando):
        await marca.disinserisci("1", CODICE)
    assert [c[0] for c in combivox.comandi] == ["/reqProg.cgi?req=255"] * 5
    assert len({c[1] for c in combivox.comandi}) == 5
    # Fa aspettare sempre: cinque volte la stessa, poi basta.
    combivox.comandi.clear()
    combivox.rimanda, combivox.subito, combivox.aspetta = 0, False, 99
    with pytest.raises(ErroreComando):
        await marca.disinserisci("1", CODICE)
    assert [c[0] for c in combivox.comandi] == ["/reqProg.cgi?req=255"] + ["/reqProg.cgi?req=0"] * 5
    assert combivox.suona is True


async def test_chiudi_lascia_la_sessione(marca: Combivox, combivox: CentraleCombivoxFinta) -> None:
    await marca.apri()
    await marca.leggi()
    assert combivox.accessi == 1
    await marca.chiudi()
    await marca.leggi()
    assert combivox.accessi == 2
    # I nomi e il modello restano quelli presi la prima volta.
    assert combivox.richieste.count("GET /labelProgStato.xml") == 1


async def test_senza_una_sessione_di_home_assistant_se_ne_fa_una(combivox: CentraleCombivoxFinta) -> None:
    marca = Combivox(dati_di_prova(combivox))
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
    sua = marca.sessione
    assert isinstance(sua, aiohttp.ClientSession)
    await marca.chiudi()
    assert sua.closed
    assert marca.sessione is None
    await marca.chiudi()


async def test_la_faccia_comune_della_finta(combivox: CentraleCombivoxFinta) -> None:
    assert sorted(dati_di_prova(combivox)) == sorted(campo.chiave for campo in Combivox.CAMPI)
    assert [campo.chiave for campo in Combivox.CAMPI if campo.credenziale] == [CONF_CODICE]
    assert [campo.chiave for campo in Combivox.CAMPI if campo.indirizzo] == ["host", "port"]
    assert (Combivox.CHIAVE, Combivox.NOME, Combivox.COME) == ("combivox", "Combivox", "local_polling")
    assert Combivox.identita(dati_di_prova(combivox)) == f"127.0.0.1:{combivox.porta}"
