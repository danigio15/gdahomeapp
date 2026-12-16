"""La marca El.Mo. da sola, contro il cloud finto: senza Home Assistant."""

from __future__ import annotations

from collections.abc import AsyncGenerator
import json

import aiohttp
import pytest

from custom_components.gdahome_antifurto.const import CONF_CODICE
from custom_components.gdahome_antifurto.marche import elmo as modulo
from custom_components.gdahome_antifurto.marche.elmo import (
    CONF_DOMINIO,
    CONF_METRONET,
    CONF_PASSWORD,
    CONF_UTENTE,
    Elmo,
    _altrove,
    _esito,
    _guasti,
    _nomi,
    _quadro,
    _sessione_della_pagina,
    _utente_e_codice,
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

from .centrale_elmo import ALTROVE, CODICE, MODELLO, VERSIONE, CentraleElmoFinta, collega, dati_di_prova


@pytest.fixture
async def elmo(socket_enabled: None) -> AsyncGenerator[CentraleElmoFinta]:
    """Un cloud finto in ascolto su 127.0.0.1, e la marca puntata a lui."""
    finta = CentraleElmoFinta()
    await finta.avvia()
    with collega(finta):
        yield finta
    await finta.ferma()


@pytest.fixture
async def sessione() -> AsyncGenerator[aiohttp.ClientSession]:
    async with aiohttp.ClientSession() as sessione:
        yield sessione


@pytest.fixture
def marca(elmo: CentraleElmoFinta, sessione: aiohttp.ClientSession) -> Elmo:
    return Elmo(dati_di_prova(elmo), sessione)


# --- Le letture ----------------------------------------------------------------


async def test_legge_aree_e_zone(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    elmo.apri(2)
    elmo.ingressi[2]["Excluded"] = True
    elmo.anomalie["PanelNoPower"] = 1
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == (MODELLO, VERSIONE)
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA, ("fuori",), None)
    ]
    # L'ingresso che la centrale non usa non c'è.
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", False, False),
        ("2", 2, "Finestra cucina", True, False),
        ("3", 3, "IR soggiorno", False, True),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    assert quadro.guasti == {"sabotaggio": False, "rete": True, "batteria": False, "guasto": False}
    # Si entra una volta: dall'API e dalla pagina, col dominio di serie che non va nell'indirizzo.
    assert (elmo.accessi, elmo.pagine) == (1, [""])
    assert [percorso for percorso, _ in elmo.chiamate] == ["strings", "areas", "inputs", "statusadv"]


async def test_i_nomi_si_leggono_una_volta_per_sessione(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    await marca.leggi()
    await marca.leggi()
    assert (elmo.accessi, elmo.quante("strings"), elmo.quante("areas")) == (1, 1, 2)


async def test_piu_settori_e_il_settore_inserito_in_parte(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    elmo.aggiungi_settore("Garage")
    elmo.aggiungi_settore("Riserva", in_uso=False)
    elmo.settori[1]["ActivePartial"] = True
    quadro = await marca.leggi()
    assert [(a.id, a.nome, a.stato) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA),
        ("2", "Garage", StatoArea.PARZIALE),
    ]
    await marca.inserisci("2", "fuori", CODICE)
    assert elmo.comandi()[-1] == {"CommandType": "1", "ElementsClass": "9", "ElementsIndexes": "2"}
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.FUORI]


async def test_il_dominio_dell_installatore_e_il_cloud_metronet(
    elmo: CentraleElmoFinta, sessione: aiohttp.ClientSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    elmo.dominio = "installatore prova"
    await Elmo(dati_di_prova(elmo), sessione).leggi()
    assert elmo.pagine == ["installatore prova"]
    # Con «Metronet» sì, l'altro cloud: quello di e-Connect non lo si tocca.
    monkeypatch.setattr(modulo, "ECONNECT", "http://127.0.0.1:1")
    monkeypatch.setattr(modulo, "ECONNECT_PAGINA", "http://127.0.0.1:1")
    assert (await Elmo({**dati_di_prova(elmo), CONF_METRONET: True}, sessione).leggi()).aree
    with pytest.raises(ErroreConnessione):
        await Elmo(dati_di_prova(elmo), sessione).leggi()


def test_l_identita_di_un_impianto() -> None:
    dati = {CONF_UTENTE: " Utente.Prova ", CONF_PASSWORD: "x", CONF_DOMINIO: "", CONF_METRONET: False}
    assert Elmo.identita(dati) == "econnect:default:utente.prova"
    assert Elmo.identita({**dati, CONF_DOMINIO: "Prova", CONF_METRONET: True}) == "metronet:prova:utente.prova"
    assert Elmo.COME == "cloud_polling"


# --- I comandi -----------------------------------------------------------------


async def test_inserisce_e_disinserisce(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    area = (await marca.leggi()).aree[0].id
    elmo.chiamate.clear()
    await marca.inserisci(area, "fuori", CODICE)
    assert elmo.chiamate == [
        ("panel/syncLogin", {"userId": "1", "password": CODICE}),
        ("panel/syncSendCommand", {"CommandType": "1", "ElementsClass": "9", "ElementsIndexes": "1"}),
    ]
    # La centrale resta nostra fino alla lettura dopo, che la lascia.
    assert elmo.lucchetto
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    assert not elmo.lucchetto
    assert elmo.chiamate[2] == ("panel/syncLogout", {})

    await marca.disinserisci(area, CODICE)
    assert elmo.comandi()[-1] == {"CommandType": "2", "ElementsClass": "9", "ElementsIndexes": "1"}
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert not elmo.lucchetto


@pytest.mark.parametrize("modo", ["casa", "notte"])
async def test_casa_e_notte_non_ci_sono(marca: Elmo, elmo: CentraleElmoFinta, modo: str) -> None:
    quadro = await marca.leggi()
    assert quadro.aree[0].modi == ("fuori",)
    with pytest.raises(ErroreComando):
        await marca.inserisci(quadro.aree[0].id, modo, CODICE)
    assert elmo.quante("panel/syncLogin") == 0


async def test_il_codice_sbagliato_del_comando(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    area = (await marca.leggi()).aree[0].id
    with pytest.raises(ErroreCodice):
        await marca.inserisci(area, "fuori", "000000")
    with pytest.raises(ErroreCodice):
        await marca.disinserisci(area, None)
    assert elmo.comandi() == []
    assert not elmo.lucchetto
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_la_centrale_che_vuole_il_numero_dell_utente(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    elmo.senza_numero_utente = False
    elmo.utente_del_codice = "12"
    area = (await marca.leggi()).aree[0].id
    await marca.inserisci(area, "fuori", f"12{CODICE}")
    assert ("panel/syncLogin", {"userId": "12", "password": CODICE}) in elmo.chiamate
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    # Senza il numero davanti vale l'utente 1, che qui non è lui.
    with pytest.raises(ErroreCodice):
        await marca.disinserisci(area, CODICE)


async def test_con_una_zona_aperta_non_inserisce(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    area = (await marca.leggi()).aree[0].id
    elmo.apri(1)
    elmo.apri(3)
    elmo.ingressi[2]["Excluded"] = True
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci(area, "fuori", CODICE)
    # Il cloud non dice quali: sono quelle aperte e non escluse rilette subito dopo.
    assert no.value.zone == ["1"]
    assert not elmo.lucchetto
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_un_no_senza_zone_aperte_resta_un_no(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    await marca.leggi()
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci("7", "fuori", CODICE)
    assert not isinstance(no.value, ZoneAperte | ErroreCodice)
    assert not elmo.lucchetto
    with pytest.raises(ErroreComando):
        await marca.inserisci("non-un-numero", "fuori", CODICE)


async def test_piu_settori_in_un_solo_accesso(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    elmo.aggiungi_settore("Garage")
    quadro = await marca.leggi()
    elmo.chiamate.clear()
    for area in quadro.aree:
        await marca.inserisci(area.id, "fuori", CODICE)
    # Due comandi, una volta sola la centrale presa per noi; la lascia la lettura.
    assert [percorso for percorso, _ in elmo.chiamate] == [
        "panel/syncLogin",
        "panel/syncSendCommand",
        "panel/syncSendCommand",
    ]
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.FUORI, StatoArea.FUORI]
    assert (elmo.quante("panel/syncLogin"), elmo.quante("panel/syncLogout")) == (1, 1)
    # Con un altro codice la si lascia e la si riprende: e se è sbagliato, è un no.
    await marca.disinserisci("1", CODICE)
    with pytest.raises(ErroreCodice):
        await marca.disinserisci("2", "000000")
    assert not elmo.lucchetto
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.FUORI]


async def test_quello_che_e_gia_cosi_non_e_un_no(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    """«Disinserisci tutto» con un settore solo inserito: l'altro, se la
    centrale dice di no perché è già disinserito, non deve fermare niente."""
    elmo.rifiuta_se_gia_cosi = True
    elmo.aggiungi_settore("Garage")
    await marca.leggi()
    await marca.inserisci("2", "fuori", CODICE)
    await marca.inserisci("2", "fuori", CODICE)
    await marca.disinserisci("1", CODICE)
    await marca.disinserisci("2", CODICE)
    assert len(elmo.comandi()) == 4
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.DISINSERITA]
    assert not elmo.lucchetto
    # Un no a disinserire un settore che inserito lo è, anche solo in parte, resta un no.
    elmo.settori[0]["ActivePartial"] = True
    with pytest.raises(ErroreComando):
        await marca.disinserisci("1", CODICE)
    assert not elmo.lucchetto


async def test_escludere_una_zona_da_qui_non_si_fa(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    assert Elmo.ESCLUDE_ZONE is False
    await marca.leggi()
    elmo.chiamate.clear()
    with pytest.raises(NonSiPuo):
        await marca.escludi("2", True, CODICE)
    assert elmo.chiamate == []


async def test_occupata_riprova_e_poi_lo_dice(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    area = (await marca.leggi()).aree[0].id
    elmo.occupata = 2
    await marca.inserisci(area, "fuori", CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    elmo.occupata = 10
    with pytest.raises(ErroreOccupata):
        await marca.disinserisci(area, CODICE)
    assert elmo.occupata == 10 - 1 - modulo.RIPROVE_SE_OCCUPATA
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_chiudendo_lascia_la_centrale(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    area = (await marca.leggi()).aree[0].id
    await marca.inserisci(area, "fuori", CODICE)
    assert elmo.lucchetto
    await marca.chiudi()
    assert not elmo.lucchetto
    # E dopo si rientra da capo.
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    assert elmo.accessi == 2


# --- L'accesso e la sessione ---------------------------------------------------


async def test_le_credenziali_sbagliate_e_il_cloud_che_non_c_e(
    elmo: CentraleElmoFinta, sessione: aiohttp.ClientSession
) -> None:
    for sbagliato in ({CONF_PASSWORD: "un'altra"}, {CONF_UTENTE: "nessuno"}, {CONF_DOMINIO: "altro"}):
        with pytest.raises(ErroreAccesso):
            await Elmo({**dati_di_prova(elmo), **sbagliato}, sessione).leggi()
    assert elmo.pagine == []
    marca = Elmo(dati_di_prova(elmo), sessione)
    await elmo.ferma()
    with pytest.raises(ErroreConnessione) as no:
        await marca.leggi()
    # Nel messaggio l'indirizzo chiamato non c'è: porterebbe con sé la password.
    assert elmo.password not in str(no.value)
    with pytest.raises(ErroreConnessione):
        await marca.inserisci("1", "fuori", CODICE)


async def test_la_sessione_che_vale_e_quella_della_pagina(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    await marca.leggi()
    # Quella di `api/login` questo cloud finto non la riconosce: si è letto con quella della pagina.
    assert elmo.solo_dalla_pagina
    assert elmo.sessioni == {marca._sessione_id}
    assert marca._api == elmo.indirizzo


async def test_una_pagina_senza_sessione(marca: Elmo, elmo: CentraleElmoFinta, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(modulo, "ECONNECT_PAGINA", f"{elmo.indirizzo}/non-c-e")
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert elmo.accessi == 1
    assert elmo.chiamate == []


async def test_la_sessione_scade_e_si_rientra(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    area = (await marca.leggi()).aree[0].id
    elmo.sessioni.clear()
    await marca.leggi()
    assert elmo.accessi == 2
    # Anche prima di un comando.
    elmo.sessioni.clear()
    await marca.inserisci(area, "fuori", CODICE)
    assert elmo.accessi == 3
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    # E con la centrale già presa: sessione nuova, la si riprende, il comando passa.
    await marca.disinserisci(area, CODICE)
    elmo.sessioni.clear()
    elmo.lucchetto = ""
    await marca.inserisci(area, "fuori", CODICE)
    assert elmo.accessi == 4
    assert elmo.lucchetto == marca._sessione_id
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    assert elmo.accessi == 4


async def test_il_cloud_rimanda_a_un_altro_indirizzo(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    elmo.rimanda = True
    quadro = await marca.leggi()
    assert [a.nome for a in quadro.aree] == ["Casa"]
    # I dati della centrale arrivano dall'indirizzo vero, e da lì in poi si parla con quello.
    assert quadro.modello == MODELLO
    assert marca._api == f"{elmo.indirizzo}{ALTROVE}"
    assert elmo.accessi == 1


def test_non_si_va_da_cifrato_a_in_chiaro() -> None:
    assert _altrove("https://cloud.invalid", "https://altro.invalid/") == "https://altro.invalid"
    assert _altrove("http://127.0.0.1:8080", "http://127.0.0.1:8080/altrove") == "http://127.0.0.1:8080/altrove"
    for cattivo in ("http://altro.invalid", "ftp://altro.invalid", "", None):
        with pytest.raises(ErroreConnessione):
            _altrove("https://cloud.invalid", cattivo)


async def test_una_risposta_che_non_e_la_sua(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    await marca.leggi()
    elmo.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.inserisci("1", "fuori", CODICE)
    with pytest.raises(ErroreConnessione):
        await Elmo(marca.dati, marca.sessione).leggi()


# --- Quando il cloud non ha lo stato -------------------------------------------


@pytest.mark.parametrize("come", ["collegata", "azzerata"])
async def test_senza_stato_si_tiene_quello_di_prima_per_poco(marca: Elmo, elmo: CentraleElmoFinta, come: str) -> None:
    area = (await marca.leggi()).aree[0].id
    await marca.inserisci(area, "fuori", CODICE)
    prima = await marca.leggi()
    assert prima.aree[0].stato is StatoArea.FUORI

    # `collegata` va a False, `azzerata` a True.
    setattr(elmo, come, come == "azzerata")
    for _ in range(modulo.LETTURE_A_VUOTO):
        assert await marca.leggi() is prima
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    # Appena torna, torna.
    setattr(elmo, come, come != "azzerata")
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    assert marca._a_vuoto == 0


async def test_senza_stato_alla_prima_lettura_e_irraggiungibile(marca: Elmo, elmo: CentraleElmoFinta) -> None:
    elmo.collegata = False
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.inserisci("1", "fuori", CODICE)


# --- Il formato, contro le risposte del riferimento ----------------------------

# Le risposte di prova di `econnect-python` (tests/fixtures/responses.py), coi nomi cambiati.
_STRINGS = """[
    {"AccountId": 1, "Class": 9, "Index": 0, "Description": "Casa",
     "Created": "/Date(1546004120767+0100)/", "Version": "AAAAAAAAgPc="},
    {"AccountId": 1, "Class": 9, "Index": 1, "Description": "Garage",
     "Created": "/Date(1546004120770+0100)/", "Version": "AAAAAAAAgPg="},
    {"AccountId": 1, "Class": 10, "Index": 0, "Description": "Porta ingresso",
     "Created": "/Date(1546004147493+0100)/", "Version": "AAAAAAAAgRw="},
    {"AccountId": 1, "Class": 10, "Index": 1, "Description": "Finestra cucina",
     "Created": "/Date(1546004147493+0100)/", "Version": "AAAAAAAAgRw="},
    {"AccountId": 1, "Class": 12, "Index": 0, "Description": "Uscita 1",
     "Created": "/Date(1546004147493+0100)/", "Version": "AAAAAAAAgRw="}
]"""
_AREAS = """[
    {"Active": true, "ActivePartial": false, "Max": false, "Activable": true, "ActivablePartial": false,
     "InUse": true, "Id": 1, "Index": 0, "Element": 1, "CommandId": 0, "InProgress": false},
    {"Active": true, "ActivePartial": false, "Max": false, "Activable": true, "ActivablePartial": false,
     "InUse": true, "Id": 2, "Index": 1, "Element": 2, "CommandId": 0, "InProgress": false},
    {"Active": false, "ActivePartial": false, "Max": false, "Activable": false, "ActivablePartial": false,
     "InUse": true, "Id": 3, "Index": 2, "Element": 3, "CommandId": 0, "InProgress": false},
    {"Active": false, "ActivePartial": false, "Max": false, "Activable": true, "ActivablePartial": false,
     "InUse": false, "Id": 4, "Index": 3, "Element": 5, "CommandId": 0, "InProgress": false}
]"""
_INPUTS = """[
    {"Alarm": true, "MemoryAlarm": false, "Excluded": false, "InUse": true, "IsVideo": false,
     "Id": 1, "Index": 0, "Element": 1, "CommandId": 0, "InProgress": false},
    {"Alarm": true, "MemoryAlarm": false, "Excluded": false, "InUse": true, "IsVideo": false,
     "Id": 2, "Index": 1, "Element": 2, "CommandId": 0, "InProgress": false},
    {"Alarm": false, "MemoryAlarm": false, "Excluded": true, "InUse": true, "IsVideo": false,
     "Id": 3, "Index": 2, "Element": 3, "CommandId": 0, "InProgress": false},
    {"Alarm": false, "MemoryAlarm": false, "Excluded": false, "InUse": false, "IsVideo": false,
     "Id": 42, "Index": 3, "Element": 4, "CommandId": 0, "InProgress": false}
]"""
_STATUSADV = """{
    "StatusUid": 1,
    "PanelLeds": {"InputsLed": 2, "AnomaliesLed": 1, "AlarmLed": 0, "TamperLed": 0},
    "PanelAnomalies": {
        "HasAnomaly": false, "PanelTamper": 0, "PanelNoPower": 0, "PanelLowBattery": 0, "GsmAnomaly": 0,
        "GsmLowBalance": 0, "PstnAnomaly": 0, "SystemTest": 0, "ModuleRegistration": 0, "RfInterference": 0,
        "InputFailure": 0, "InputAlarm": 0, "InputBypass": 0, "InputLowBattery": 0, "InputNoSupervision": 0,
        "DeviceTamper": 0, "DeviceFailure": 0, "DeviceNoPower": 0, "DeviceLowBattery": 0,
        "DeviceNoSupervision": 0, "DeviceSystemBlock": 0
    },
    "PanelAlignmentAdv": {"ManualFwUpAvailable": false, "Id": 1, "Index": -1, "Element": 0}
}"""
_PANEL = {"Description": "ET-PROVA 1.0.1", "Major": 1, "Minor": 0, "Revision": 1, "Model": "ET-PROVA"}
_PAGINA_DI_STATO = """
<script type="text/javascript">
    var sessionTimeout = 1200000;
    var apiURL = 'https://connect.elmospa.com/api/';
    var sessionId = 'f8h23b4e-7a9f-4d3f-9b08-2769263ee33c';

    var canElevate = '1';
    var connectionStatus = '1';
    var loggedIn = '0';
</script>
"""
_ESITO = '[{"Poller": {"Poller": 1, "Panel": 1}, "CommandId": 5, "Successful": %s}]'


def test_il_quadro_dalle_risposte_del_riferimento() -> None:
    nomi = _nomi(json.loads(_STRINGS))
    assert nomi == {9: {0: "Casa", 1: "Garage"}, 10: {0: "Porta ingresso", 1: "Finestra cucina"}, 12: {0: "Uscita 1"}}
    quadro = _quadro(json.loads(_AREAS), json.loads(_INPUTS), nomi, json.loads(_STATUSADV), _PANEL)
    # Il settore non in uso non c'è; quello senza nome resta senza (il telaio gli dà il numero).
    assert [(a.id, a.nome, a.stato) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.FUORI),
        ("2", "Garage", StatoArea.FUORI),
        ("3", "", StatoArea.DISINSERITA),
    ]
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", True, False),
        ("2", 2, "Finestra cucina", True, False),
        ("3", 3, "", False, True),
    ]
    assert (quadro.modello, quadro.firmware) == ("ET-PROVA", "1.0.1")
    assert quadro.guasti == {"sabotaggio": False, "rete": False, "batteria": False, "guasto": False}


def test_il_quadro_da_risposte_monche() -> None:
    # Senza i dati della centrale e senza anomalie: niente modello, niente guasti.
    quadro = _quadro([], [], {}, {"StatusUid": 1}, {})
    assert (quadro.aree, quadro.zone, quadro.modello, quadro.firmware, dict(quadro.guasti)) == ((), (), "", "", {})
    assert _quadro([], [], {}, None, {"Description": "Centrale 2.0"}).modello == "Centrale 2.0"
    # Un settore senza `InUse` non è una risposta di quest'API.
    with pytest.raises(KeyError):
        _quadro([{"Active": True, "Element": 1, "Index": 0}], [], {}, {}, {})


def test_i_guasti() -> None:
    assert _guasti({"PanelAnomalies": {"DeviceTamper": 1, "InputLowBattery": 1}}) == {
        "sabotaggio": True,
        "batteria": True,
    }
    assert _guasti({"PanelAnomalies": {"PanelNoPower": 0, "DeviceFailure": 2}}) == {"rete": False, "guasto": True}
    assert _guasti({"PanelLeds": {}}) == {}
    assert _guasti([]) == {}


def test_la_sessione_nella_pagina_di_stato() -> None:
    assert _sessione_della_pagina(_PAGINA_DI_STATO) == "f8h23b4e-7a9f-4d3f-9b08-2769263ee33c"
    assert _sessione_della_pagina("var  sessionId='abc';") == "abc"
    assert _sessione_della_pagina("<html><form></form></html>") == ""
    assert _sessione_della_pagina("var sessionId = '';") == ""


def test_l_esito_di_un_comando() -> None:
    assert _esito(_ESITO % "true") == (True, "")
    assert _esito(_ESITO % "false") == (False, "")
    con_parole = '[{"CommandId": 147, "Successful": false, "ErrorMessages": ["uno", "due"]}]'
    assert _esito(con_parole) == (False, "uno; due")
    for rotto in ("", "Server Error", "[]", "{}", '[{"CommandId": 5}]', "[5]"):
        with pytest.raises(ErroreConnessione):
            _esito(rotto)


def test_l_utente_e_il_codice() -> None:
    # Chi non vuole il numero dell'utente lo vuole a 1, qualunque codice sia.
    assert _utente_e_codice("246810", True) == ("1", "246810")
    assert _utente_e_codice("12246810", True) == ("1", "12246810")
    # Chi lo vuole: le ultime sei cifre sono il codice, quelle prima l'utente.
    assert _utente_e_codice("12246810", False) == ("12", "246810")
    assert _utente_e_codice("3246810", False) == ("3", "246810")
    assert _utente_e_codice(" 246810 ", False) == ("1", "246810")
    assert _utente_e_codice("2468", False) == ("1", "2468")
    for sbagliato in ("", None, "ab246810", "12abcdef"):
        with pytest.raises(ErroreCodice):
            _utente_e_codice(sbagliato, False)


# --- La faccia uguale per tutte ------------------------------------------------


async def test_i_dati_di_prova_portano_alla_finta(elmo: CentraleElmoFinta, sessione: aiohttp.ClientSession) -> None:
    dati = dati_di_prova(elmo)
    assert sorted(dati) == sorted(campo.chiave for campo in Elmo.CAMPI)
    marca = Elmo(dati, sessione)
    quadro = await marca.leggi()
    assert [a.nome for a in quadro.aree] == ["Casa"]
    assert [z.nome for z in quadro.zone] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]
    await marca.inserisci(quadro.aree[0].id, "fuori", dati[CONF_CODICE])
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.chiudi()
    assert not elmo.lucchetto
