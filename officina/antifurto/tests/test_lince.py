"""La marca Lince da sola, contro la centrale finta: senza Home Assistant."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator, Generator
from unittest.mock import patch

import aiohttp
import pytest

from custom_components.gdahome_antifurto.const import CONF_CODICE
from custom_components.gdahome_antifurto.marche import lince as modulo
from custom_components.gdahome_antifurto.marche.lince import (
    AREA,
    CONF_CODICE_INSTALLATORE,
    CONF_PROGRAMMI_CASA,
    CONF_PROGRAMMI_FUORI,
    CONF_PROGRAMMI_NOTTE,
    CONF_ZONE_FILARI,
    CONF_ZONE_LETTE,
    CONF_ZONE_RADIO,
    Lince,
    _chiavi,
    _quante,
    cifra_codice,
    leggi_impianto,
    leggi_programmi,
    leggi_zona_filare,
    leggi_zona_radio,
    zone_filari,
    zone_radio,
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

from .centrale_lince import CODICE, INSTALLATORE, CentraleLinceFinta, collega, dati_di_prova


@pytest.fixture(autouse=True)
def senza_attese() -> Generator[None]:
    """Le pause che il modulo vero vuole tra un passo e l'altro, qui no."""
    with collega(None):
        yield


@pytest.fixture
async def lince(socket_enabled: None) -> AsyncGenerator[CentraleLinceFinta]:
    """Una centrale Lince finta in ascolto su 127.0.0.1, su una porta qualsiasi."""
    finta = CentraleLinceFinta()
    await finta.avvia()
    yield finta
    await finta.ferma()


@pytest.fixture
async def sessione() -> AsyncGenerator[aiohttp.ClientSession]:
    async with aiohttp.ClientSession() as sessione:
        yield sessione


def _dati(finta: CentraleLinceFinta, **altro) -> dict:
    """I dati di chi non ha scritto il codice installatore, più quello che si vuole."""
    dati = dati_di_prova(finta)
    del dati[CONF_CODICE_INSTALLATORE]
    return {**dati, **altro}


@pytest.fixture
def marca(lince: CentraleLinceFinta, sessione: aiohttp.ClientSession) -> Lince:
    return Lince(_dati(lince), sessione)


@pytest.fixture
def coi_parziali(lince: CentraleLinceFinta, sessione: aiohttp.ClientSession) -> Lince:
    """La stessa centrale, con «Casa» e «Notte» scritti quando la si collega."""
    return Lince(_dati(lince, **{CONF_PROGRAMMI_CASA: "G1", CONF_PROGRAMMI_NOTTE: "g1, g2"}), sessione)


# --- La cifratura del codice ---------------------------------------------------

# Chiavi inventate; le attese sono uscite facendo girare su queste chiavi la
# funzione di cifratura del riferimento (`encode_euronet_password`).
CHIAVI = [17, 203, 64, 5, 150, 99, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]


@pytest.mark.parametrize(
    ("codice", "cifrato"),
    [
        ("246810", "035255118061167083"),
        # Più corto di sei cifre: i posti vuoti valgono 245 più il posto.
        ("1234", "032249115049111153"),
        ("000000", "033251112053166083"),
        ("9", "040061183253111153"),
    ],
)
def test_il_codice_si_cifra_come_nel_riferimento(codice: str, cifrato: str) -> None:
    assert cifra_codice(codice, CHIAVI) == cifrato


def test_le_chiavi_stanno_nella_pagina() -> None:
    fila = ",".join(str(c) for c in CHIAVI)
    assert _chiavi(f'<script>var arr = "{fila},";</script>') == CHIAVI
    assert _chiavi(f'arr="{fila},99,98"') == CHIAVI
    # A metà, o senza: non sono chiavi.
    assert _chiavi('var arr = "17,203,64,5,150,99,1,";') is None
    assert _chiavi("<html>In attesa</html>") is None


# --- Le risposte, lette -----------------------------------------------------------

# Anche queste attese sono uscite dal riferimento, dandogli le stesse risposte
# (`get_stato_centrale`, `get_stato_zone_filari`, `get_stato_zone_radio`).


def test_lo_stato_dell_impianto() -> None:
    impianto = leggi_impianto("13OL", "%34%10%48%16%603%200%2470%2264%33%135%")
    assert impianto.programmi == {"G1", "G3"}
    assert impianto.senza_codice is True
    assert impianto.qualcosa_aperto is True
    assert impianto.allarme is False
    # Manca la rete, la batteria è buona, il fusibile è saltato, e c'è un
    # sabotaggio (del bus e degli ingressi).
    assert impianto.guasti == {"sabotaggio": True, "rete": True, "batteria": False, "guasto": True}
    assert impianto.firmware == "2.00"

    tranquillo = leggi_impianto("K", "%35%0%0%0%603%200%2470%2264%0%0%")
    assert tranquillo.programmi == frozenset()
    assert (tranquillo.senza_codice, tranquillo.qualcosa_aperto, tranquillo.allarme) == (False, False, False)
    assert tranquillo.guasti == {"sabotaggio": False, "rete": False, "batteria": False, "guasto": False}

    assert leggi_impianto("1234K", "%39%0%0%0%603%200%2470%2264%0%0%").allarme is True
    assert leggi_impianto("1234K", "%39%0%0%0%603%200%2470%2264%0%0%").programmi == {"G1", "G2", "G3", "GEXT"}
    for primo, voce in ((35 | 64, "sabotaggio"), (35 | 128, "sabotaggio"), (35 | 16, "guasto"), (33, "batteria")):
        assert leggi_impianto("K", f"%{primo}%0%0%0%603%200%2470%2264%0%0%").guasti[voce] is True


def test_uno_stato_a_meta_dice_solo_i_programmi() -> None:
    impianto = leggi_impianto("2KL", "%35%0%")
    assert impianto.programmi == {"G2"}
    assert impianto.guasti is None
    assert impianto.firmware == ""
    with pytest.raises(ErroreConnessione):
        leggi_impianto("K", "%35%zero%0%")


def test_le_zone_filari_dalle_maschere() -> None:
    zone = zone_filari("4,17179869186,1,8,16,", 35, {"2": {"nome": "Finestra cucina"}})
    assert len(zone) == 35
    assert [(z.id, z.numero) for z in zone[:2]] == [("f1", 1), ("f2", 2)]
    assert [z.numero for z in zone if z.aperta] == [2, 35]
    assert [z.numero for z in zone if z.esclusa] == [1]
    assert [z.numero for z in zone if z.allarme] == [3]
    assert zone[1].nome == "Finestra cucina"
    assert zone[0].nome == ""
    # Solo quelle che la centrale ha davvero.
    assert [z.numero for z in zone_filari("0,2,0,0,0", 3, {})] == [1, 2, 3]
    # Meno di cinque maschere: non sono le zone.
    assert zone_filari("", 3, {}) == []
    with pytest.raises(ErroreConnessione):
        zone_filari("0,x,0,0,0", 3, {})


def test_le_zone_radio_dalle_maschere() -> None:
    zone, scarica = zone_radio("1,2,4,8,16,512", 1, 20, {"13": {"nome": "Finestra cucina"}})
    assert [(z.id, z.numero) for z in zone] == [(f"r{n}", 100 + n) for n in range(11, 21)]
    assert [z.id for z in zone if z.allarme] == ["r11"]
    assert [z.id for z in zone if z.aperta] == ["r13"]
    assert zone[2].nome == "Finestra cucina"
    # Se una radio è esclusa lo stato non lo dice.
    assert {z.esclusa for z in zone} == {None}
    assert scarica is True
    # La batteria scarica di un posto che la centrale non usa non conta.
    zone, scarica = zone_radio("1,2,4,8,16,512", 1, 15, {})
    assert [z.id for z in zone] == ["r11", "r12", "r13", "r14", "r15"]
    assert scarica is False
    # L'ultimo gruppo ha quattro posti soli.
    assert [z.id for z in zone_radio("0,0,0,0,0,0", 6, 64, {})[0]] == ["r61", "r62", "r63", "r64"]
    assert zone_radio("0,0,0", 0, 10, {}) == ([], False)


def test_le_pagine_delle_zone() -> None:
    filare = (
        '<form><INPUT value="Porta &amp; ingresso " maxlength="16" name="nom_i" type="text">'
        '<input type="checkbox" name="G1_i" checked="checked"><input type="checkbox" name="G2_i">'
        '<input name="G3_i" type="checkbox" CHECKED><input type="checkbox" name="Ge_i">'
        '<input type="checkbox" name="esc_i" checked></form>'
    )
    assert leggi_zona_filare(filare) == {"nome": "Porta & ingresso", "programmi": ["G1", "G3"]}
    assert leggi_zona_filare("<html></html>") == {"nome": "", "programmi": []}
    assert leggi_zona_radio('<input type="text" name="nom_r" value="IR soggiorno">') == {"nome": "IR soggiorno"}
    # Un posto radio senza sensore.
    assert leggi_zona_radio('<input type="text" name="nom_r" value="Non Disponibile">') == {"nome": ""}


def test_i_programmi_e_i_numeri_scritti_a_mano() -> None:
    assert leggi_programmi("gext, g1") == ("G1", "GEXT")
    assert leggi_programmi("G1 G2;G3+GEXT") == ("G1", "G2", "G3", "GEXT")
    assert leggi_programmi("") == ()
    assert leggi_programmi(None) == ()
    with pytest.raises(ErroreComando):
        leggi_programmi("G1,G5")
    assert _quante(" 8 ", 35, "filari") == 8
    assert _quante(12, 35, "filari") == 12
    assert _quante("99", 35, "filari") == 35
    assert _quante("-3", 35, "filari") == 0
    assert _quante("", 64, "radio") == 0
    assert _quante(None, 64, "radio") == 0
    with pytest.raises(ErroreComando):
        _quante("otto", 35, "filari")


def test_che_cosa_chiede_la_procedura_guidata(lince: CentraleLinceFinta) -> None:
    campi = {campo.chiave: campo for campo in Lince.CAMPI}
    assert set(dati_di_prova(lince)) <= set(campi)
    assert [c.chiave for c in Lince.CAMPI if c.credenziale] == ["password", CONF_CODICE]
    assert [c.chiave for c in Lince.CAMPI if c.indirizzo] == ["host", "port"]
    assert campi["port"].predefinito == 80
    assert campi[CONF_PROGRAMMI_FUORI].predefinito == "G1,G2,G3,GEXT"
    assert (Lince.CHIAVE, Lince.ESCLUDE_ZONE, Lince.VUOLE_CODICE, Lince.COME) == ("lince", False, True, "local_polling")
    assert Lince.identita({"host": "192.0.2.10", "port": 80}) == "192.0.2.10:80"


# --- Collegarla: numeri, programmi e nomi --------------------------------------


async def test_i_nomi_si_leggono_una_volta_col_codice_installatore(lince: CentraleLinceFinta) -> None:
    lince.aggiungi_filare(4, "Basculante città", ("GEXT",))
    lince.aggiungi_radio(2, "Finestra bagno")
    dati = await Lince.prepara(None, {**dati_di_prova(lince), CONF_PROGRAMMI_CASA: " g1 ", CONF_ZONE_RADIO: "2"})
    # Il codice installatore è servito adesso e non resta nella voce.
    assert CONF_CODICE_INSTALLATORE not in dati
    assert INSTALLATORE not in str(dati)
    assert (dati[CONF_ZONE_FILARI], dati[CONF_ZONE_RADIO]) == (4, 2)
    assert (dati[CONF_PROGRAMMI_FUORI], dati[CONF_PROGRAMMI_CASA], dati[CONF_PROGRAMMI_NOTTE]) == (
        "G1,G2,G3,GEXT",
        "G1",
        "",
    )
    assert dati[CONF_ZONE_LETTE] == {
        "filari": {
            "1": {"nome": "Porta ingresso", "programmi": ["G1", "G2", "G3"]},
            "2": {"nome": "Finestra cucina", "programmi": ["G1", "G2", "G3"]},
            "3": {"nome": "IR soggiorno", "programmi": ["G3"]},
            # Il nome arriva in Latin-1, con la sua lettera accentata.
            "4": {"nome": "Basculante città", "programmi": ["GEXT"]},
        },
        # Il posto radio 1 non ha un sensore.
        "radio": {"1": {"nome": ""}, "2": {"nome": "Finestra bagno"}},
    }
    # È entrata col codice installatore, ha letto, ed è uscita.
    assert lince.accessi == [INSTALLATORE]
    assert lince.percorsi()[:3] == ["GET index.htm", "POST login.html", "POST status.xml"]
    assert lince.percorsi()[3:] == [
        *(f"GET ingresso-filari.html?{n}" for n in range(1, 5)),
        "GET ingresso-radio.html?1",
        "GET ingresso-radio.html?2",
        "POST NoLogin.html",
        "POST logout.html",
    ]
    assert lince.dentro is None
    # E rifacendolo dopo (cambio d'indirizzo, credenziali) i nomi restano.
    richieste = len(lince.richieste)
    assert await Lince.prepara(None, dict(dati)) == dati
    assert len(lince.richieste) == richieste


async def test_il_codice_installatore_sbagliato(lince: CentraleLinceFinta) -> None:
    with pytest.raises(ErroreAccesso):
        await Lince.prepara(None, {**dati_di_prova(lince), CONF_CODICE_INSTALLATORE: "111111"})
    assert lince.accessi == ["111111"]
    assert not any("ingresso" in percorso for percorso in lince.percorsi())


async def test_senza_codice_installatore_non_si_entra(lince: CentraleLinceFinta) -> None:
    dati = await Lince.prepara(None, _dati(lince, **{CONF_PROGRAMMI_FUORI: ""}))
    assert CONF_ZONE_LETTE not in dati
    # «Fuori» lasciato vuoto è tutto.
    assert dati[CONF_PROGRAMMI_FUORI] == "G1,G2,G3,GEXT"
    assert lince.richieste == []
    with pytest.raises(ErroreComando):
        await Lince.prepara(None, _dati(lince, **{CONF_ZONE_FILARI: "otto"}))
    with pytest.raises(ErroreComando):
        await Lince.prepara(None, _dati(lince, **{CONF_PROGRAMMI_NOTTE: "G9"}))


async def test_le_pagine_non_ancora_pronte_si_richiedono(lince: CentraleLinceFinta) -> None:
    lince.non_pronte = 2
    dati = await Lince.prepara(None, dati_di_prova(lince))
    assert [z["nome"] for z in dati[CONF_ZONE_LETTE]["filari"].values()] == [
        "IR soggiorno",
        "Porta ingresso",
        "Finestra cucina",
    ]
    # Una che non arriva mai resta senza nome, e la centrale si collega lo stesso.
    lince.non_pronte = 1000
    dati = await Lince.prepara(None, dati_di_prova(lince))
    assert dati[CONF_ZONE_LETTE] == {"filari": {}, "radio": {}}
    assert lince.dentro is None


# --- Le letture ------------------------------------------------------------------


async def test_legge_l_area_e_le_zone(lince: CentraleLinceFinta, sessione: aiohttp.ClientSession) -> None:
    lince.apri(2)
    lince.filari[3]["esclusa"] = True
    lince.filari[3]["aperta"] = True
    lince.filari[1]["allarme_24h"] = True
    marca = Lince(await Lince.prepara(None, dati_di_prova(lince)), sessione)
    lince.richieste.clear()
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == ("EuroNET", "2.00")
    # I programmi della centrale sono un'area sola; il pannello non le dà un nome.
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        (AREA, "", StatoArea.DISINSERITA, ("fuori",), None)
    ]
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.allarme, z.aree) for z in quadro.zone] == [
        ("f1", 1, "Porta ingresso", False, False, True, ()),
        ("f2", 2, "Finestra cucina", True, False, False, ()),
        ("f3", 3, "IR soggiorno", True, True, False, ()),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    assert quadro.guasti == {"sabotaggio": False, "rete": False, "batteria": False, "guasto": False}
    # Due domande, tutte e due con l'accesso del modulo, e nessun codice.
    assert lince.richieste == [("POST", "status.xml", "Sta="), ("POST", "status.xml", "Ing=0")]
    assert lince.accessi == [INSTALLATORE]


async def test_senza_nomi_le_zone_ci_sono_lo_stesso(marca: Lince, lince: CentraleLinceFinta) -> None:
    lince.apri(1)
    quadro = await marca.leggi()
    assert [(z.id, z.numero, z.nome, z.aperta) for z in quadro.zone] == [
        ("f1", 1, "", True),
        ("f2", 2, "", False),
        ("f3", 3, "", False),
    ]
    assert lince.accessi == []


async def test_come_sta_l_area(coi_parziali: Lince, lince: CentraleLinceFinta) -> None:
    assert (await coi_parziali.leggi()).aree[0].modi == ("fuori", "casa", "notte")
    for programmi, stato in (
        (set(), StatoArea.DISINSERITA),
        ({"G1"}, StatoArea.CASA),
        ({"G1", "G2"}, StatoArea.NOTTE),
        ({"G1", "G2", "G3", "GEXT"}, StatoArea.FUORI),
        # Un insieme che non è nessuno dei tre.
        ({"G3"}, StatoArea.PARZIALE),
        ({"G1", "G2", "G3"}, StatoArea.PARZIALE),
    ):
        lince.programmi = programmi
        assert (await coi_parziali.leggi()).aree[0].stato is stato
    lince.allarme = True
    assert (await coi_parziali.leggi()).aree[0].stato is StatoArea.ALLARME


async def test_le_zone_radio(lince: CentraleLinceFinta, sessione: aiohttp.ClientSession) -> None:
    lince.aggiungi_radio(1, "Finestra cucina")["aperta"] = True
    lince.aggiungi_radio(12, "IR soggiorno")["allarme_24h"] = True
    lince.aggiungi_radio(25, "Porta ingresso")
    marca = Lince(await Lince.prepara(None, {**dati_di_prova(lince), CONF_ZONE_FILARI: "0"}), sessione)
    lince.richieste.clear()
    quadro = await marca.leggi()
    # Venticinque posti: tre gruppi da dieci, e nessuna domanda sulle filari.
    assert [corpo for _, _, corpo in lince.richieste] == ["Sta=", "Can=0", "Can=1", "Can=2"]
    assert [z.numero for z in quadro.zone] == list(range(101, 126))
    assert [(z.id, z.nome) for z in quadro.zone if z.nome] == [
        ("r1", "Finestra cucina"),
        ("r12", "IR soggiorno"),
        ("r25", "Porta ingresso"),
    ]
    assert [z.id for z in quadro.zone if z.aperta] == ["r1"]
    assert [z.id for z in quadro.zone if z.allarme] == ["r12"]
    assert quadro.guasti["batteria"] is False
    # La pila scarica di un sensore radio è «batteria».
    lince.radio[25]["batteria"] = True
    assert (await marca.leggi()).guasti["batteria"] is True


async def test_i_guasti(marca: Lince, lince: CentraleLinceFinta) -> None:
    lince.rete = False
    assert (await marca.leggi()).guasti == {"sabotaggio": False, "rete": True, "batteria": False, "guasto": False}
    lince.rete, lince.batteria = True, False
    assert (await marca.leggi()).guasti["batteria"] is True
    lince.batteria, lince.fusibile_saltato = True, True
    assert (await marca.leggi()).guasti["guasto"] is True
    lince.fusibile_saltato = False
    for voce in ("sabotaggio_centrale", "sabotaggio_ingresso", "sabotaggio_bus", "sabotaggio_ingressi"):
        setattr(lince, voce, True)
        assert (await marca.leggi()).guasti["sabotaggio"] is True, voce
        setattr(lince, voce, False)
    assert (await marca.leggi()).guasti["sabotaggio"] is False


async def test_una_risposta_storta(marca: Lince, lince: CentraleLinceFinta) -> None:
    # Meno numeri del solito: i programmi si leggono, i guasti no.
    lince.programmi = {"G1", "G2", "G3", "GEXT"}
    lince.stato_storto = "%35%0%"
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.FUORI
    assert (quadro.guasti, quadro.firmware) == ({}, "")
    lince.stato_storto = "%trentacinque%"
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    # Nemmeno XML.
    lince.stato_storto = "<"
    with pytest.raises(ErroreConnessione):
        await marca.leggi()


# --- I comandi -------------------------------------------------------------------


async def test_inserisce_in_ogni_modo_e_disinserisce(coi_parziali: Lince, lince: CentraleLinceFinta) -> None:
    for modo, programmi, stato in (
        ("fuori", ("G1", "G2", "G3", "GEXT"), StatoArea.FUORI),
        ("casa", ("G1",), StatoArea.CASA),
        ("notte", ("G1", "G2"), StatoArea.NOTTE),
    ):
        lince.richieste.clear()
        await coi_parziali.inserisci(AREA, modo, CODICE)
        assert lince.comandi[-1] == programmi
        assert lince.programmi == set(programmi)
        assert (await coi_parziali.leggi()).aree[0].stato is stato
        domanda = "&".join(f"{p}=on" for p in programmi)
        # Le chiavi, il codice cifrato, il controllo, il comando, l'uscita, e si riguarda.
        assert lince.percorsi()[:8] == [
            "GET index.htm",
            "POST login.html",
            "POST status.xml",
            f"GET index.htm?{domanda}",
            "POST NoLogin.html",
            "POST logout.html",
            "POST status.xml",
            "POST status.xml",
        ]
        assert lince.richieste[4][2] == "Login=force"
        assert lince.richieste[5][2] == "logout=1"
        # Dopo il comando nessuno tiene la sessione del pannello.
        assert lince.dentro is None

        await coi_parziali.disinserisci(AREA, CODICE)
        assert lince.comandi[-1] == ()
        assert "GET index.htm?dummy=0" in lince.percorsi()
        assert lince.programmi == set()
        assert (await coi_parziali.leggi()).aree[0].stato is StatoArea.DISINSERITA
        assert lince.dentro is None
    # Il codice è arrivato cifrato con le chiavi di quella volta, e la finta l'ha disfatto.
    assert lince.accessi == [CODICE] * 6
    cifrati = [corpo for _, percorso, corpo in lince.richieste if percorso == "login.html"]
    assert all(len(c) == len("psw=") + 18 and CODICE not in c for c in cifrati)


async def test_un_modo_che_non_c_e(marca: Lince, lince: CentraleLinceFinta) -> None:
    for area, modo in ((AREA, "casa"), (AREA, "notte"), (AREA, "vacanza"), ("2", "fuori")):
        with pytest.raises(ErroreComando):
            await marca.inserisci(area, modo, CODICE)
    with pytest.raises(ErroreComando):
        await marca.disinserisci("2", CODICE)
    assert lince.richieste == []


async def test_il_codice_sbagliato(marca: Lince, lince: CentraleLinceFinta) -> None:
    with pytest.raises(ErroreCodice):
        await marca.inserisci(AREA, "fuori", "135791")
    lince.programmi = {"G1"}
    with pytest.raises(ErroreCodice):
        await marca.disinserisci(AREA, "135791")
    assert lince.accessi == ["135791", "135791"]
    # Nessun comando è partito, e la centrale è rimasta com'era.
    assert lince.comandi == []
    assert not any("=on" in p or "dummy" in p for p in lince.percorsi())
    assert lince.programmi == {"G1"}
    # Un codice che non può essere un codice non arriva nemmeno al pannello.
    quante = len(lince.richieste)
    for codice in (None, "", "12ab", "1234567", "١٢٣٤"):
        with pytest.raises(ErroreCodice):
            await marca.inserisci(AREA, "fuori", codice)
    assert len(lince.richieste) == quante
    # Un codice più corto di sei cifre va bene.
    lince.codice = "1234"
    await marca.disinserisci(AREA, "1234")
    assert lince.programmi == set()


async def test_la_password_del_modulo_sbagliata(lince: CentraleLinceFinta, sessione: aiohttp.ClientSession) -> None:
    marca = Lince(_dati(lince, password="un'altra"), sessione)
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    with pytest.raises(ErroreAccesso):
        await marca.inserisci(AREA, "fuori", CODICE)
    with pytest.raises(ErroreAccesso):
        await Lince.prepara(None, {**dati_di_prova(lince), "password": "un'altra"})
    assert lince.accessi == []
    # Con lettere accentate, come le manda il riferimento (UTF-8).
    lince.password = "città-2468"
    assert (await Lince(_dati(lince), sessione).leggi()).aree


async def test_le_zone_aperte(lince: CentraleLinceFinta, sessione: aiohttp.ClientSession) -> None:
    dati = await Lince.prepara(None, {**dati_di_prova(lince), CONF_PROGRAMMI_CASA: "G1,G2"})
    marca = Lince(dati, sessione)
    lince.apri(2)
    lince.apri(3)
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci(AREA, "fuori", CODICE)
    assert no.value.zone == ["f2", "f3"]
    assert lince.programmi == set()
    assert lince.dentro is None
    # «Casa» sono G1 e G2: l'IR del soggiorno, che è solo di G3, non c'entra.
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci(AREA, "casa", CODICE)
    assert no.value.zone == ["f2"]
    lince.apri(2, False)
    await marca.inserisci(AREA, "casa", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.CASA
    await marca.disinserisci(AREA, CODICE)
    # Una zona esclusa non ferma niente.
    lince.filari[3]["esclusa"] = True
    await marca.inserisci(AREA, "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_le_zone_aperte_senza_sapere_di_che_programma_sono(marca: Lince, lince: CentraleLinceFinta) -> None:
    """Senza i nomi non si sa di che programma è una zona: le aperte sono tutte."""
    lince.aggiungi_radio(1, "Finestra cucina")["aperta"] = True
    lince.apri(3)
    marca = Lince({**marca.dati, CONF_ZONE_RADIO: "1", CONF_PROGRAMMI_CASA: "G1"}, marca.sessione)
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci(AREA, "casa", CODICE)
    assert no.value.zone == ["f3", "r1"]


async def test_se_la_centrale_inserisce_lo_stesso_non_e_un_errore(marca: Lince, lince: CentraleLinceFinta) -> None:
    """Che cosa faccia la centrale vera con una zona aperta non si sa: se
    inserisce, qui è inserita."""
    lince.inserisce_con_aperte = True
    lince.apri(2)
    await marca.inserisci(AREA, "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_un_comando_che_non_fa_effetto(marca: Lince, lince: CentraleLinceFinta) -> None:
    lince.sorda = True
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci(AREA, "fuori", CODICE)
    assert not isinstance(no.value, ZoneAperte | ErroreCodice)
    lince.programmi = {"G1", "G2", "G3", "GEXT"}
    with pytest.raises(ErroreComando):
        await marca.disinserisci(AREA, CODICE)
    assert lince.comandi == [("G1", "G2", "G3", "GEXT"), ()]
    # Ha guardato tante volte quante deve, poi ha detto di no.
    assert lince.percorsi()[-modulo.CONTROLLI_DOPO_COMANDO :] == ["POST status.xml"] * modulo.CONTROLLI_DOPO_COMANDO
    assert lince.dentro is None


async def test_una_centrale_che_ci_mette_un_po(marca: Lince, lince: CentraleLinceFinta) -> None:
    lince.lenta = modulo.CONTROLLI_DOPO_COMANDO
    await marca.inserisci(AREA, "fuori", CODICE)
    assert lince.programmi == {"G1", "G2", "G3", "GEXT"}
    await marca.disinserisci(AREA, CODICE)
    assert lince.programmi == set()


async def test_se_i_programmi_si_sommano(coi_parziali: Lince, lince: CentraleLinceFinta) -> None:
    """Se la centrale aggiunge i programmi chiesti a quelli già inseriti, invece
    di metterli al loro posto, il comando è riuscito lo stesso: lo stato lo dice."""
    lince.somma = True
    lince.programmi = {"G3"}
    await coi_parziali.inserisci(AREA, "casa", CODICE)
    assert lince.programmi == {"G1", "G3"}
    assert (await coi_parziali.leggi()).aree[0].stato is StatoArea.PARZIALE
    await coi_parziali.disinserisci(AREA, CODICE)
    assert lince.programmi == set()


async def test_il_biscotto_della_sessione_si_riporta(marca: Lince, lince: CentraleLinceFinta) -> None:
    lince.con_biscotto = True
    await marca.inserisci(AREA, "fuori", CODICE)
    assert lince.programmi == {"G1", "G2", "G3", "GEXT"}
    await marca.chiudi()
    await marca.disinserisci(AREA, CODICE)
    assert lince.programmi == set()


async def test_le_chiavi_a_meta_si_richiedono(marca: Lince, lince: CentraleLinceFinta) -> None:
    lince.chiavi_corte = modulo.TENTATIVI_DELLE_CHIAVI - 1
    await marca.inserisci(AREA, "fuori", CODICE)
    assert lince.percorsi()[:3] == ["GET index.htm"] * 3
    lince.chiavi_corte = modulo.TENTATIVI_DELLE_CHIAVI
    with pytest.raises(ErroreConnessione):
        await marca.disinserisci(AREA, CODICE)
    assert lince.accessi == [CODICE]
    assert lince.programmi == {"G1", "G2", "G3", "GEXT"}


# --- La sessione di un altro -------------------------------------------------------


@pytest.mark.parametrize("rinvia", [True, False])
async def test_il_pannello_in_uso_da_un_altro(marca: Lince, lince: CentraleLinceFinta, rinvia: bool) -> None:
    lince.dentro = "altro"
    lince.rinvia = rinvia
    for _ in range(modulo.SOGLIA_SENZA_SESSIONE - 1):
        with pytest.raises(ErroreOccupata):
            await marca.leggi()
    assert lince.forzature == 0
    # Alla terza volta di fila la sessione si libera, e la lettura riesce.
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert lince.forzature == 1
    assert ("POST", "NoLogin.html", "Login=force") in lince.richieste


async def test_una_lettura_buona_azzera_il_conto(marca: Lince, lince: CentraleLinceFinta) -> None:
    for _ in range(3):
        lince.dentro = "altro"
        with pytest.raises(ErroreOccupata):
            await marca.leggi()
        with pytest.raises(ErroreOccupata):
            await marca.leggi()
        lince.dentro = None
        await marca.leggi()
    assert lince.forzature == 0


async def test_un_comando_col_pannello_in_uso(marca: Lince, lince: CentraleLinceFinta) -> None:
    """Le chiavi si chiedono tre volte: alla terza il pannello si libera e si comanda."""
    lince.dentro = "altro"
    await marca.inserisci(AREA, "fuori", CODICE)
    assert lince.forzature == 2  # una per liberarlo, una uscendo
    assert lince.programmi == {"G1", "G2", "G3", "GEXT"}


async def test_un_pannello_che_non_si_libera(marca: Lince, lince: CentraleLinceFinta) -> None:
    lince.dentro = "altro"
    with patch.object(modulo, "SOGLIA_SENZA_SESSIONE", 99), pytest.raises(ErroreOccupata):
        await marca.inserisci(AREA, "fuori", CODICE)
    assert lince.accessi == []
    assert lince.forzature == 0


# --- Quando non risponde -----------------------------------------------------------


async def test_irraggiungibile(lince: CentraleLinceFinta, sessione: aiohttp.ClientSession) -> None:
    dati = dati_di_prova(lince)
    marca = Lince(_dati(lince), sessione)
    await lince.ferma()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.inserisci(AREA, "fuori", CODICE)
    with pytest.raises(ErroreConnessione):
        await marca.disinserisci(AREA, CODICE)
    with pytest.raises(ErroreConnessione):
        await Lince.prepara(None, dati)
    await marca.chiudi()


async def test_una_centrale_rotta(marca: Lince, lince: CentraleLinceFinta) -> None:
    lince.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.inserisci(AREA, "fuori", CODICE)


async def test_una_centrale_che_non_risponde_in_tempo(socket_enabled: None, sessione: aiohttp.ClientSession) -> None:
    """Accetta il collegamento e poi tace: si aspetta il tempo massimo, non per sempre."""
    fili = []

    async def muta(lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        fili.append(scrittore)
        await lettore.read()

    server = await asyncio.start_server(muta, "127.0.0.1", 0)
    porta = server.sockets[0].getsockname()[1]
    marca = Lince(
        {"host": "127.0.0.1", "port": porta, "password": "x", CONF_CODICE: CODICE, CONF_ZONE_FILARI: 3}, sessione
    )
    try:
        with patch.object(modulo, "TEMPO_MASSIMO", 0.2), pytest.raises(ErroreConnessione):
            await marca.leggi()
    finally:
        for filo in fili:
            filo.close()
        server.close()
        await server.wait_closed()


async def test_esce_anche_se_il_comando_cade(marca: Lince, lince: CentraleLinceFinta) -> None:
    """Entrata, e poi la pagina del comando non arriva: la sessione non resta aperta."""
    vera = marca._pagina

    async def cade(metodo: str, percorso: str, corpo: str | None = None) -> bytes:
        if "=on" in percorso:
            raise ErroreConnessione("filo caduto")
        return await vera(metodo, percorso, corpo)

    with patch.object(marca, "_pagina", cade), pytest.raises(ErroreConnessione):
        await marca.inserisci(AREA, "fuori", CODICE)
    assert lince.accessi == [CODICE]
    assert lince.uscite == 1
    assert lince.dentro is None


async def test_dalla_procedura_al_comando_coi_dati_di_prova(
    lince: CentraleLinceFinta, sessione: aiohttp.ClientSession
) -> None:
    """La strada della prova di tutte le marche: i dati di prova, «fuori», e via."""
    marca = Lince(await Lince.prepara(None, dati_di_prova(lince)), sessione)
    await marca.apri()
    quadro = await marca.leggi()
    assert [z.nome for z in quadro.zone] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]
    assert quadro.aree[0].stato is StatoArea.DISINSERITA
    await marca.inserisci(AREA, "fuori", marca.dati[CONF_CODICE])
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.disinserisci(AREA, marca.dati[CONF_CODICE])
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    await marca.chiudi()
