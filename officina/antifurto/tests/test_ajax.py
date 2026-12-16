"""La marca Ajax da sola, contro il cloud finto: senza Home Assistant."""

from __future__ import annotations

from collections.abc import AsyncGenerator
import hashlib

import aiohttp
import pytest

from custom_components.gdahome_antifurto.marche import ajax as modulo
from custom_components.gdahome_antifurto.marche.ajax import (
    MODI,
    Ajax,
    _filare,
    _genere,
    _modello,
    _quadro,
    _spezza,
    _stato,
    impronta,
)
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    StatoArea,
    ZoneAperte,
)

from .centrale_ajax import (
    CHIAVE_API,
    FIRMWARE,
    HUB,
    ID_UTENTE,
    MODELLO,
    PASSWORD,
    UTENTE,
    CentraleAjaxFinta,
    collega,
    dati_di_prova,
)

INSERISCI = {"command": "ARM", "ignoreProblems": False}
DISINSERISCI = {"command": "DISARM", "ignoreProblems": True}
NOTTE = {"command": "NIGHT_MODE_ON", "ignoreProblems": False}
GIORNO = {"command": "NIGHT_MODE_OFF", "ignoreProblems": True}
LEGGI_HUB = ("GET", f"user/{ID_UTENTE}/hubs/{HUB}")
LEGGI_GRUPPI = ("GET", f"user/{ID_UTENTE}/hubs/{HUB}/groups")


@pytest.fixture
async def ajax(socket_enabled: None) -> AsyncGenerator[CentraleAjaxFinta]:
    """Un cloud Ajax finto in ascolto su 127.0.0.1, e la marca che guarda lì."""
    finta = CentraleAjaxFinta()
    await finta.avvia()
    with collega(finta):
        yield finta
    await finta.ferma()


@pytest.fixture
async def sessione() -> AsyncGenerator[aiohttp.ClientSession]:
    async with aiohttp.ClientSession() as aperta:
        yield aperta


@pytest.fixture
def marca(ajax: CentraleAjaxFinta, sessione: aiohttp.ClientSession) -> Ajax:
    return Ajax(dati_di_prova(ajax), sessione)


# --- Le letture ----------------------------------------------------------------


async def test_un_hub_senza_gruppi_e_un_area_sola(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    ajax.apri(1)
    ajax.escludi(0)
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == (MODELLO, FIRMWARE)
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        (HUB, "Casa", StatoArea.DISINSERITA, ("fuori", "notte"), None)
    ]
    # La sirena non è una zona. Il numero è quello che il dispositivo ha nell'hub.
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.sabotaggio, z.aree) for z in quadro.zone] == [
        ("00B10001", 1, "Porta ingresso", False, True, False, (HUB,)),
        ("00B10002", 2, "Finestra cucina", True, False, False, (HUB,)),
        ("00B10003", 3, "IR soggiorno", False, False, False, (HUB,)),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    assert quadro.guasti == {"sabotaggio": False, "rete": False}
    # Tre richieste per hub, e i dispositivi chiesti per intero.
    assert [percorso for _, percorso in ajax.richieste[1:]] == [
        f"user/{ID_UTENTE}/hubs",
        f"user/{ID_UTENTE}/hubs/{HUB}",
        f"user/{ID_UTENTE}/hubs/{HUB}/devices?enrich=true",
    ]


async def test_quello_che_l_hub_dice_di_se(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    ajax.casa.a_corrente = False
    assert (await marca.leggi()).guasti == {"sabotaggio": False, "rete": True}
    # Il coperchio aperto di un dispositivo qualsiasi, anche di uno che non è una zona.
    ajax.casa.dispositivi[3]["model"]["tampered"] = True
    assert (await marca.leggi()).guasti["sabotaggio"] is True
    ajax.casa.dispositivi[3]["model"]["tampered"] = False
    ajax.casa.dispositivi[2]["model"]["tampered"] = True
    quadro = await marca.leggi()
    assert quadro.guasti["sabotaggio"] is True
    assert [z.sabotaggio for z in quadro.zone] == [False, False, True]


async def test_coi_gruppi_ogni_gruppo_e_un_area(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    gruppi = ajax.casa.coi_gruppi("Casa", "Garage")
    ajax.casa.dispositivi[1]["groupId"] = "2"
    ajax.casa.dispositivi[2]["groupId"] = None
    gruppi[1]["state"] = "ARMED"
    ajax.apri(1)
    quadro = await marca.leggi()
    assert [(a.id, a.nome, a.stato, a.modi) for a in quadro.aree] == [
        (f"{HUB}:1", "Casa", StatoArea.DISINSERITA, MODI),
        (f"{HUB}:2", "Garage", StatoArea.FUORI, MODI),
    ]
    # Ogni zona è del suo gruppo; quella senza gruppo è di tutti.
    assert [(z.nome, z.aree) for z in quadro.zone] == [
        ("Porta ingresso", (f"{HUB}:1",)),
        ("Finestra cucina", (f"{HUB}:2",)),
        ("IR soggiorno", ()),
    ]
    assert quadro.aperte((f"{HUB}:1",)) == ()
    assert [z.nome for z in quadro.aperte((f"{HUB}:2",))] == ["Finestra cucina"]
    assert LEGGI_GRUPPI in ajax.richieste


async def test_la_notte_dell_hub_si_legge_sui_gruppi_disinseriti(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    gruppi = ajax.casa.coi_gruppi("Casa", "Garage")
    gruppi[1]["state"] = "ARMED"
    ajax.casa.stato_scritto = "DISARMED_NIGHT_MODE_ON"
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.NOTTE, StatoArea.FUORI]


async def test_piu_hub_nello_stesso_account(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    garage = ajax.aggiungi_hub("00A10000", "Garage")
    garage.aggiungi("00B20001", "Basculante", "DoorProtect", 1, reedClosed=False)
    garage.inserito = True
    quadro = await marca.leggi()
    # In ordine di identificativo; le zone del secondo hub partono da 1001.
    assert [(a.id, a.nome, a.stato) for a in quadro.aree] == [
        ("00A10000", "Garage", StatoArea.FUORI),
        (HUB, "Casa", StatoArea.DISINSERITA),
    ]
    assert [(z.numero, z.nome, z.aree) for z in quadro.zone] == [
        (1, "Basculante", ("00A10000",)),
        (1001, "Porta ingresso", (HUB,)),
        (1002, "Finestra cucina", (HUB,)),
        (1003, "IR soggiorno", (HUB,)),
    ]
    await marca.disinserisci("00A10000", None)
    assert ajax.comandi == [("00A10000", None, DISINSERISCI)]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_un_account_senza_hub_non_ha_aree(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    ajax.hub.clear()
    quadro = await marca.leggi()
    assert (quadro.aree, quadro.zone, quadro.modello) == ((), (), "")


# --- I comandi -----------------------------------------------------------------


@pytest.mark.parametrize(
    ("modo", "comando", "stato"),
    [("fuori", INSERISCI, StatoArea.FUORI), ("notte", NOTTE, StatoArea.NOTTE)],
)
async def test_inserisce_e_disinserisce(marca: Ajax, ajax: CentraleAjaxFinta, modo, comando, stato) -> None:
    await marca.leggi()
    await marca.inserisci(HUB, modo, None)
    assert ajax.comandi == [(HUB, None, comando)]
    assert (await marca.leggi()).aree[0].stato is stato
    await marca.disinserisci(HUB, None)
    # `DISARM` spegne anche la notte: non serve altro.
    assert ajax.comandi == [(HUB, None, comando), (HUB, None, DISINSERISCI)]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_se_disinserire_non_spegne_la_notte_la_spegne_lei(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    ajax.disarm_lascia_la_notte = True
    await marca.leggi()
    await marca.inserisci(HUB, "notte", None)
    assert (await marca.leggi()).aree[0].stato is StatoArea.NOTTE
    await marca.disinserisci(HUB, None)
    assert ajax.comandi[1:] == [(HUB, None, DISINSERISCI), (HUB, None, GIORNO)]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_coi_gruppi_si_comanda_il_gruppo(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    ajax.casa.coi_gruppi("Casa", "Garage")
    await marca.leggi()
    await marca.inserisci(f"{HUB}:2", "fuori", None)
    assert ajax.comandi == [(HUB, "2", INSERISCI)]
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.FUORI]
    await marca.disinserisci(f"{HUB}:2", None)
    assert ajax.comandi[-1] == (HUB, "2", DISINSERISCI)
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.DISINSERITA]


async def test_coi_gruppi_la_notte_e_dell_hub_e_si_dice_una_volta(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    ajax.casa.coi_gruppi("Casa", "Garage")
    await marca.leggi()
    # Il pannello della centrale la chiede a ogni gruppo: all'hub arriva una volta.
    await marca.inserisci(f"{HUB}:1", "notte", None)
    await marca.inserisci(f"{HUB}:2", "notte", None)
    assert ajax.comandi == [(HUB, None, NOTTE)]
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.NOTTE, StatoArea.NOTTE]
    # Disinserire un gruppo spegne anche la notte, che è di tutti; anche quella una volta.
    await marca.disinserisci(f"{HUB}:1", None)
    await marca.disinserisci(f"{HUB}:2", None)
    assert ajax.comandi[1:] == [(HUB, "1", DISINSERISCI), (HUB, None, GIORNO), (HUB, "2", DISINSERISCI)]
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.DISINSERITA]
    # Senza la notte accesa, al gruppo arriva solo il suo comando.
    await marca.disinserisci(f"{HUB}:1", None)
    assert ajax.comandi[4:] == [(HUB, "1", DISINSERISCI)]


async def test_casa_non_c_e_e_un_area_che_non_c_e_nemmeno(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    await marca.leggi()
    with pytest.raises(ErroreComando):
        await marca.inserisci(HUB, "casa", None)
    with pytest.raises(ErroreComando):
        await marca.inserisci("00A19999", "fuori", None)
    with pytest.raises(ErroreComando):
        await marca.disinserisci(f"{HUB}:7", None)
    assert ajax.comandi == []


@pytest.mark.parametrize("modo", ["fuori", "notte"])
async def test_con_un_contatto_aperto_non_inserisce(marca: Ajax, ajax: CentraleAjaxFinta, modo: str) -> None:
    ajax.apri(0)
    quadro = await marca.leggi()
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci(HUB, modo, None)
    # Il cloud non dice quali: si leggono dal quadro.
    assert no.value.zone is None
    assert [z.nome for z in quadro.aperte((HUB,))] == ["Porta ingresso"]
    assert ajax.comandi[-1][2]["ignoreProblems"] is False
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # Esclusa (dall'app di Ajax: da qui non si può), inserisce.
    ajax.escludi(0)
    await marca.inserisci(HUB, modo, None)
    assert (await marca.leggi()).aree[0].stato is not StatoArea.DISINSERITA


async def test_coi_gruppi_conta_il_contatto_del_gruppo(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    ajax.casa.coi_gruppi("Casa", "Garage")
    ajax.apri(0)
    await marca.leggi()
    with pytest.raises(ZoneAperte):
        await marca.inserisci(f"{HUB}:1", "fuori", None)
    await marca.inserisci(f"{HUB}:2", "fuori", None)
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.FUORI]


async def test_il_comando_rifiutato(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    await marca.leggi()
    ajax.senza_permesso = True
    with pytest.raises(ErroreComando, match=r"403.*Access denied") as no:
        await marca.inserisci(HUB, "fuori", None)
    assert not isinstance(no.value, ZoneAperte)
    with pytest.raises(ErroreComando):
        await marca.disinserisci(HUB, None)
    ajax.senza_permesso = False
    ajax.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.inserisci(HUB, "fuori", None)


async def test_dopo_un_comando_aspetta_che_il_cloud_lo_mostri(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    await marca.leggi()
    # Per due letture il cloud mostra ancora lo stato di prima.
    ajax.ritardo = 2
    prima = ajax.richieste.count(LEGGI_HUB)
    await marca.inserisci(HUB, "fuori", None)
    assert ajax.richieste.count(LEGGI_HUB) - prima == 3
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    # Se non lo mostra in tempo torna lo stesso: il comando è passato. E in
    # quel giro di comandi non lo si aspetta una seconda volta.
    ajax.ritardo = 50
    prima = ajax.richieste.count(LEGGI_HUB)
    await marca.disinserisci(HUB, None)
    assert ajax.richieste.count(LEGGI_HUB) - prima == modulo.CONTROLLI_DOPO_COMANDO
    await marca.inserisci(HUB, "notte", None)
    assert ajax.richieste.count(LEGGI_HUB) - prima == modulo.CONTROLLI_DOPO_COMANDO
    assert [c[2]["command"] for c in ajax.comandi] == ["ARM", "DISARM", "NIGHT_MODE_ON"]
    # Alla lettura dopo si ricomincia.
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    ajax.ritardo = 0
    prima = ajax.richieste.count(LEGGI_HUB)
    await marca.inserisci(HUB, "fuori", None)
    assert ajax.richieste.count(LEGGI_HUB) - prima == 1


async def test_coi_gruppi_aspetta_guardando_i_gruppi(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    ajax.casa.coi_gruppi("Casa", "Garage")
    await marca.leggi()
    ajax.ritardo = 1
    prima = ajax.richieste.count(LEGGI_GRUPPI)
    await marca.inserisci(f"{HUB}:1", "fuori", None)
    assert ajax.richieste.count(LEGGI_GRUPPI) - prima == 2
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.FUORI, StatoArea.DISINSERITA]


# --- L'accesso -----------------------------------------------------------------


async def test_l_accesso_sul_filo(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    await marca.leggi()
    assert ajax.richieste[0] == ("POST", "login")
    # La password non viaggia: viaggia la sua impronta.
    assert ajax.tentativi == [{"login": UTENTE, "passwordHash": hashlib.sha256(PASSWORD.encode()).hexdigest()}]
    assert ajax.testate_dell_accesso["X-Api-Key"] == CHIAVE_API
    assert "X-Session-Token" not in ajax.testate_dell_accesso


def test_l_impronta_della_password() -> None:
    # I vettori dello standard (FIPS 180-2) per SHA-256.
    assert impronta("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    assert impronta("") == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    assert impronta("è") == hashlib.sha256("è".encode()).hexdigest()


@pytest.mark.parametrize(
    ("dati", "come"),
    [
        ({"password": "sbagliata"}, {}),
        ({"utente": "altro@example.invalid"}, {}),
        ({"chiave_api": "un-altra-chiave"}, {}),
        ({}, {"due_passaggi": True}),
        ({}, {"bloccato": True}),
    ],
)
async def test_le_credenziali_rifiutate_non_si_riprovano(
    ajax: CentraleAjaxFinta, sessione: aiohttp.ClientSession, dati: dict, come: dict
) -> None:
    for nome, valore in come.items():
        setattr(ajax, nome, valore)
    with pytest.raises(ErroreAccesso):
        await Ajax({**dati_di_prova(ajax), **dati}, sessione).leggi()
    # Un tentativo solo: troppi no e Ajax blocca l'account.
    assert ajax.richieste == [("POST", "login")]


async def test_il_cloud_che_non_c_e(ajax: CentraleAjaxFinta, sessione: aiohttp.ClientSession) -> None:
    await ajax.ferma()
    with pytest.raises(ErroreConnessione):
        await Ajax(dati_di_prova(ajax), sessione).leggi()


async def test_il_cloud_rotto(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    # Rotto fin dall'accesso: non è un no alle credenziali.
    ajax.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    ajax.rotta = False
    await marca.leggi()
    ajax.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    ajax.rotta = False
    # Una pagina al posto dei dati.
    ajax.sporca = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    ajax.sporca = False
    assert (await marca.leggi()).aree[0].nome == "Casa"


@pytest.mark.parametrize("stato", ["BOH", "", "NIGHT_MODE_OFF"])
async def test_uno_stato_che_non_conosce_non_lo_inventa(marca: Ajax, ajax: CentraleAjaxFinta, stato) -> None:
    ajax.casa.stato_scritto = stato
    with pytest.raises(ErroreConnessione, match="non capisco"):
        await marca.leggi()


async def test_una_risposta_fatta_in_un_altro_modo(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    ajax.casa.dispositivi = {"devices": []}
    with pytest.raises(ErroreConnessione, match="non capisco"):
        await marca.leggi()


async def test_frenata_riprova_e_poi_lo_dice(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    await marca.leggi()
    ajax.frenata = modulo.RIPROVE_SE_FRENATA
    assert (await marca.leggi()).aree[0].nome == "Casa"
    ajax.frenata = 10
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    ajax.frenata = 10
    with pytest.raises(ErroreOccupata):
        await marca.inserisci(HUB, "fuori", None)
    assert ajax.comandi == []


async def test_frenata_all_accesso(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    ajax.frena_gli_accessi = True
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    assert ajax.richieste == [("POST", "login")]


async def test_il_gettone_si_tiene_si_rinnova_e_si_riprende(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    await marca.leggi()
    await marca.leggi()
    assert (ajax.accessi, ajax.rinnovi) == (1, 0)
    # Il cloud non lo riconosce più: lo si rinnova, senza rifare l'accesso.
    ajax.dimentica_i_gettoni()
    await marca.leggi()
    assert (ajax.accessi, ajax.rinnovi) == (1, 1)
    # Nemmeno quello di rinnovo vale più: si rientra, una volta.
    ajax.dimentica_i_gettoni(anche_i_rinnovi=True)
    await marca.leggi()
    assert (ajax.accessi, ajax.rinnovi) == (2, 1)
    # Un gettone che sta per scadere: lo si rinnova prima di chiedere, senza
    # aspettare che il cloud dica di no.
    marca._sessione().presa -= modulo.DURATA_DEL_GETTONE
    quante = len(ajax.richieste)
    await marca.leggi()
    assert (ajax.accessi, ajax.rinnovi) == (2, 2)
    assert ajax.richieste[quante] == ("POST", "refresh")
    assert len(ajax.richieste) - quante == 4
    # Sta per scadere e il rinnovo non vale più: si rientra.
    marca._sessione().presa -= modulo.DURATA_DEL_GETTONE
    ajax.rinnovabili.clear()
    await marca.leggi()
    assert (ajax.accessi, ajax.rinnovi) == (3, 2)


async def test_un_gettone_che_non_si_riprende_e_un_no(marca: Ajax, ajax: CentraleAjaxFinta) -> None:
    await marca.leggi()
    ajax._autorizzata = lambda richiesta: ajax._no(401, "Session token is invalid or expired")
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    # Un rinnovo, una richiesta rifatta, e basta.
    assert ajax.richieste.count(("POST", "refresh")) == 1


async def test_la_sessione_serve_anche_a_chi_viene_dopo(
    marca: Ajax, ajax: CentraleAjaxFinta, sessione: aiohttp.ClientSession
) -> None:
    # La procedura guidata prova i dati, poi il coordinatore legge: un accesso solo.
    await marca.leggi()
    await marca.chiudi()
    await Ajax(dati_di_prova(ajax), sessione).leggi()
    assert ajax.accessi == 1
    # Ma chi ha altre credenziali non entra con quella sessione.
    with pytest.raises(ErroreAccesso):
        await Ajax({**dati_di_prova(ajax), "password": "sbagliata"}, sessione).leggi()
    assert (await marca.leggi()).aree[0].nome == "Casa"
    assert ajax.accessi == 1


# --- Come si leggono le parole del cloud ----------------------------------------


@pytest.mark.parametrize(
    ("scritto", "si_vede"),
    [
        ("DISARMED", StatoArea.DISINSERITA),
        ("DISARMED_NIGHT_MODE_OFF", StatoArea.DISINSERITA),
        ("DISARMED_NIGHT_MODE_ON", StatoArea.NOTTE),
        ("ARMED", StatoArea.FUORI),
        ("ARMED_NIGHT_MODE_OFF", StatoArea.FUORI),
        # La notte sopra un inserimento totale: resta totale.
        ("ARMED_NIGHT_MODE_ON", StatoArea.FUORI),
        ("NIGHT_MODE", StatoArea.NOTTE),
        ("NIGHT_MODE_ON", StatoArea.NOTTE),
        ("PARTIALLY_ARMED", StatoArea.PARZIALE),
        ("armed", StatoArea.FUORI),
        ("disarmed", StatoArea.DISINSERITA),
    ],
)
def test_lo_stato_di_un_hub(scritto: str, si_vede: StatoArea) -> None:
    # Le parole sono quelle delle prove del riferimento (`_parse_security_state`, `security_mode`).
    assert _stato(*_spezza(scritto)) is si_vede


@pytest.mark.parametrize("scritto", [None, 42, "", "SOMETHING_ELSE", [], "NIGHT_MODE_OFF"])
def test_uno_stato_sconosciuto_e_un_errore(scritto) -> None:
    with pytest.raises(ValueError, match="non conosco"):
        _spezza(scritto)


def test_la_notte_e_l_inserimento_sono_due_cose() -> None:
    assert _spezza("ARMED_NIGHT_MODE_ON") == (StatoArea.FUORI, True)
    assert _spezza("DISARMED_NIGHT_MODE_ON") == (StatoArea.DISINSERITA, True)
    assert _spezza("ARMED_NIGHT_MODE_OFF") == (StatoArea.FUORI, False)
    assert _spezza("NIGHT_MODE") == (StatoArea.DISINSERITA, True)


@pytest.mark.parametrize(
    ("tipo", "genere"),
    [
        ("DoorProtect", "apertura"),
        ("DoorProtectPlus", "apertura"),
        ("DoorProtectSPlus", "apertura"),
        ("DoorProtectPlusFibra", "apertura"),
        ("door_protect_plus", "apertura"),
        ("MultiTransmitterWireInput", "filare"),
        ("multitransmitter_fibra_wire_input", "filare"),
        ("wire_input_mt {\n}\n", "filare"),
        ("WireInputRS", "filare"),
        ("MotionProtect", "volumetrico"),
        ("MotionProtectOutdoor", "volumetrico"),
        ("MotionCam", "volumetrico"),
        ("MotionCamOutdoorPhod", "volumetrico"),
        ("motion_cam_s_phod", "volumetrico"),
        ("CombiProtect", "volumetrico"),
        ("CurtainOutdoorJeweller", "volumetrico"),
        ("MotionCamVideoDoorbell", None),
        ("MultiTransmitter", None),
        ("HomeSiren", None),
        ("GlassProtect", None),
        ("FireProtect2Plus", None),
        ("LeaksProtect", None),
        ("KeypadPlus", None),
        ("Relay", None),
        ("Hub", None),
        ("", None),
        (None, None),
    ],
)
def test_che_zona_e_un_dispositivo(tipo, genere) -> None:
    assert _genere(tipo) == genere


@pytest.mark.parametrize(
    ("contatto", "schema", "aperto"),
    [
        # I vettori delle prove del riferimento (`_parse_door_state_from_wiring`).
        ("OK", None, False),
        ("TRIGGERED", None, True),
        (None, None, False),
        ("OK", {"wiringSchemeType": "TWO_EOL", "contactTwoDetails": {"contactState": "OK"}}, False),
        ("OK", {"wiringSchemeType": "TWO_EOL", "contactTwoDetails": {"contactState": "ALARM"}}, True),
        ("OK", {"wiringSchemeType": "ONE_EOL", "contactDetails": {"contactState": "ALARM"}}, True),
        ("OK", {"wiringSchemeType": "ONE_EOL", "contactDetails": {"contactState": "OK"}}, False),
        ("OK", {"wiringSchemeType": "NO_EOL", "contactState": "ALARM"}, True),
        ("OK", {"wiringSchemeType": "NO_EOL", "contactState": "OK"}, False),
        ("TRIGGERED", {"wiringSchemeType": "WAT"}, True),
        # Con due resistenze quello che conta è il secondo contatto.
        ("TRIGGERED", {"wiringSchemeType": "TWO_EOL", "contactTwoDetails": {"contactState": "OK"}}, False),
        ("TRIGGERED", {"wiringSchemeType": "ONE_EOL", "contactDetails": {"contactState": "OK"}}, True),
    ],
)
def test_un_ingresso_filare(contatto, schema, aperto: bool) -> None:
    assert _filare(contatto, schema)[0] is aperto


def test_la_manomissione_di_un_ingresso_filare() -> None:
    due = {"wiringSchemeType": "TWO_EOL", "contactTwoDetails": {"contactState": "OK"}}
    assert _filare("OK", {**due, "contactOneDetails": {"contactState": "OK"}}) == (False, False)
    assert _filare("OK", {**due, "contactOneDetails": {"contactState": "ALARM"}}) == (False, True)
    # Dove non c'è un contatto per la manomissione non se ne dice niente.
    assert _filare("OK", due) == (False, None)
    assert _filare("OK", {"wiringSchemeType": "ONE_EOL"}) == (False, None)


def test_il_modello() -> None:
    assert _modello("HUB_2_PLUS") == "Hub 2 Plus"
    assert _modello("HUB") == "Hub"
    assert _modello(None) == ""


def _un_hub(*dispositivi: dict, gruppi: tuple[dict, ...] = (), **dettagli) -> list:
    return [("00A1", {"name": "Casa", "state": "DISARMED", **dettagli}, list(gruppi), list(dispositivi))]


def test_le_zone_come_le_da_il_cloud() -> None:
    quadro = _quadro(
        _un_hub(
            # Aperto il contatto in più, che è usato.
            {
                "id": "A",
                "deviceName": " Porta ingresso ",
                "deviceType": "DoorProtectPlus",
                "model": {"reedClosed": True, "extraContactAware": True, "extraContactClosed": False, "bypassed": True},
            },
            # Aperto il contatto in più, ma non è usato: non conta.
            {
                "id": "B",
                "deviceName": "Finestra cucina",
                "deviceType": "DoorProtect",
                "model": {"reedClosed": True, "extraContactAware": False, "extraContactClosed": False},
            },
            # Un ingresso filare, con la sua manomissione.
            {
                "id": "C",
                "deviceName": "Garage",
                "deviceType": "MultiTransmitterWireInput",
                "model": {
                    "tampered": False,
                    "bypassState": [],
                    "externalContactState": "OK",
                    "wiringSchemeSpecificDetails": {
                        "wiringSchemeType": "TWO_EOL",
                        "contactOneDetails": {"contactState": "ALARM"},
                        "contactTwoDetails": {"contactState": "ALARM"},
                    },
                },
            },
            # Senza `model`: i campi stanno fuori.
            {"id": "D", "deviceName": "IR soggiorno", "deviceType": "MotionProtect", "bypassState": ["BYPASS"]},
            # Lo stesso dispositivo una seconda volta, uno senza identificativo, e uno che non è un dispositivo.
            {"id": "A", "deviceName": "Doppione", "deviceType": "DoorProtect", "model": ["non", "un", "oggetto"]},
            {"deviceName": "Senza identificativo", "deviceType": "DoorProtect"},
            "niente",
        )
    )
    assert [(z.id, z.nome, z.aperta, z.esclusa, z.sabotaggio) for z in quadro.zone] == [
        ("A", "Porta ingresso", True, True, None),
        ("B", "Finestra cucina", False, None, None),
        ("C", "Garage", True, False, True),
        ("D", "IR soggiorno", False, True, None),
    ]
    # La manomissione di un ingresso filare è un sabotaggio come gli altri.
    assert quadro.guasti == {"sabotaggio": True}


def test_i_numeri_delle_zone() -> None:
    def contatto(ident: str, numero=None) -> dict:
        return {"id": ident, "deviceType": "DoorProtect", "model": {"cmsDeviceIndex": numero}}

    quadro = _quadro(
        _un_hub(
            contatto("A"),
            contatto("B", 1),
            contatto("C", 3),
            # Un numero già preso, e dei numeri che non lo sono.
            contatto("D", 3),
            contatto("E", 0),
            contatto("F", True),
            contatto("G", "7"),
        )
    )
    # Prima chi ha il suo numero; gli altri prendono i primi liberi, nell'ordine in cui arrivano.
    assert {z.id: z.numero for z in quadro.zone} == {"A": 2, "B": 1, "C": 3, "D": 4, "E": 5, "F": 6, "G": 7}
    assert len({z.numero for z in quadro.zone}) == len(quadro.zone)


def test_i_gruppi_come_li_da_il_cloud() -> None:
    quadro = _quadro(
        _un_hub(
            {"id": "A", "deviceType": "DoorProtect", "groupId": 2, "model": {"reedClosed": False}},
            {"id": "B", "deviceType": "DoorProtect", "groupId": "9"},
            gruppi=({"id": 1, "groupName": "Casa", "state": "ARMED"}, {"id": 2, "state": "DISARMED"}, {"id": ""}, 7),
            state="PARTIALLY_ARMED",
            groupsEnabled=True,
        )
    )
    assert [(a.id, a.nome, a.stato) for a in quadro.aree] == [
        ("00A1:1", "Casa", StatoArea.FUORI),
        ("00A1:2", "", StatoArea.DISINSERITA),
    ]
    # Un gruppo che il cloud non mostra: la zona è di tutti.
    assert [(z.id, z.aree) for z in quadro.zone] == [("A", ("00A1:2",)), ("B", ())]
    # I gruppi accesi ma senza un gruppo: l'hub resta un'area sola.
    solo = _quadro(_un_hub(groupsEnabled=True, state="ARMED_NIGHT_MODE_OFF"))
    assert [(a.id, a.nome, a.stato) for a in solo.aree] == [("00A1", "Casa", StatoArea.FUORI)]


# --- Come si presenta al telaio ------------------------------------------------


def test_un_account_e_una_voce() -> None:
    assert Ajax.identita({"utente": " Casa@Example.Invalid "}) == "casa@example.invalid"
    assert (Ajax.CHIAVE, Ajax.COME, Ajax.VUOLE_CODICE, Ajax.ESCLUDE_ZONE) == ("ajax", "cloud_polling", False, False)
    assert [(c.chiave, c.genere, c.credenziale) for c in Ajax.CAMPI] == [
        ("chiave_api", "segreto", True),
        ("utente", "testo", False),
        ("password", "segreto", True),
    ]


async def test_la_finta_e_come_la_vuole_la_prova_comune(ajax: CentraleAjaxFinta, sessione) -> None:
    dati = dati_di_prova(ajax)
    assert sorted(dati) == sorted(c.chiave for c in Ajax.CAMPI)
    marca = Ajax(dati, sessione)
    await marca.apri()
    quadro = await marca.leggi()
    assert [(a.nome, a.stato) for a in quadro.aree] == [("Casa", StatoArea.DISINSERITA)]
    assert [(z.nome, z.aperta) for z in quadro.zone] == [
        ("Porta ingresso", False),
        ("Finestra cucina", False),
        ("IR soggiorno", False),
    ]
    assert "fuori" in quadro.aree[0].modi
    await marca.inserisci(quadro.aree[0].id, "fuori", None)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.chiudi()
