"""La marca Vimar da sola, contro il gateway finto: senza Home Assistant."""

from __future__ import annotations

import asyncio
import base64
from collections.abc import AsyncGenerator, Callable, Generator
import re
from unittest.mock import patch
import uuid

import aiohttp
import pytest

from custom_components.gdahome_antifurto.const import CONF_CERTIFICATO, CONF_CODICE
from custom_components.gdahome_antifurto.marche import vimar as modulo
from custom_components.gdahome_antifurto.marche.vimar import (
    CONF_ID_CLIENTE,
    CONF_ID_DISPOSITIVO,
    CONF_ID_UTENTE,
    CONF_PASSWORD,
    CONF_UTENTE,
    Vimar,
    _chiave_pubblica,
    _lettura,
    _parole,
    codice_di_accesso,
    valore_plus,
)
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreCentrale,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    StatoArea,
    ZoneAperte,
)

from .centrale_vimar import (
    DUID,
    PASSWORD,
    PIN,
    PIN_CHE_GUARDA,
    UTENTE,
    CentraleVimarFinta,
    apri_codice,
    certificato_a_caso,
    chiave_pubblica,
    collega,
    dati_di_prova,
)

TUTTI = ("fuori", "casa", "notte")


def _plus(modo: str) -> str:
    return f'{{"mode":"{modo}","special":false,"forced":false,"inhibitZones":false}}'


async def _finche(vero: Callable[[], bool]) -> None:
    """Aspetta che diventi vero quello che deve diventarlo, per poco."""
    async with asyncio.timeout(2):
        while not vero():
            await asyncio.sleep(0.005)


@pytest.fixture(autouse=True)
def senza_respiri() -> Generator[None]:
    """Il respiro che il gateway vero vuole tra una domanda e l'altra, qui no."""
    with collega(None):
        yield


@pytest.fixture
async def accendi(socket_enabled: None) -> AsyncGenerator:
    """Accende un gateway finto, fatto come si vuole, e alla fine lo spegne."""
    accesi: list[CentraleVimarFinta] = []

    async def _accendi(**come) -> CentraleVimarFinta:
        finta = CentraleVimarFinta(**come)
        await finta.avvia()
        accesi.append(finta)
        return finta

    yield _accendi
    for finta in accesi:
        await finta.ferma()


@pytest.fixture
async def vimar(accendi) -> CentraleVimarFinta:
    """La By-alarm Plus."""
    return await accendi()


@pytest.fixture
async def di_prima(accendi) -> CentraleVimarFinta:
    """La By-alarm di prima della Plus."""
    return await accendi(plus=False)


@pytest.fixture
async def sessione() -> AsyncGenerator[aiohttp.ClientSession]:
    async with aiohttp.ClientSession() as sessione:
        yield sessione


@pytest.fixture
async def collegata(sessione: aiohttp.ClientSession) -> AsyncGenerator:
    """Fa una marca verso un gateway finto, e alla fine la stacca."""
    fatte: list[Vimar] = []

    def _collegata(finta: CentraleVimarFinta, **altri) -> Vimar:
        marca = Vimar({**dati_di_prova(finta), **altri}, sessione)
        fatte.append(marca)
        return marca

    yield _collegata
    for marca in fatte:
        await marca.chiudi()


@pytest.fixture
def marca(vimar: CentraleVimarFinta, collegata) -> Vimar:
    return collegata(vimar)


# --- Le letture ----------------------------------------------------------------


async def test_legge_aree_e_zone(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    vimar.apri(1)
    vimar.zone[2]["esclusa"] = True
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == ("By-alarm Plus", "")
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("21001", "Casa", StatoArea.DISINSERITA, TUTTI, None)
    ]
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.aree) for z in quadro.zone] == [
        ("22001", 1, "Porta ingresso", False, False, ("21001",)),
        ("22002", 2, "Finestra cucina", True, False, ("21001",)),
        ("22003", 3, "IR soggiorno", False, True, ("21001",)),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    assert quadro.guasti == {"sabotaggio": False, "rete": False, "batteria": False, "guasto": False}


async def test_una_zona_aperta_ma_esclusa_non_conta(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    vimar.apri(2)
    vimar.zone[2]["esclusa"] = True
    quadro = await marca.leggi()
    assert (quadro.zone[2].aperta, quadro.zone[2].esclusa) == (True, True)
    assert quadro.aperte() == ()


@pytest.mark.parametrize(
    ("stato", "uscita", "stati", "allarmi", "atteso"),
    [
        ("Tot", False, [], [], StatoArea.FUORI),
        ("ParA", False, [], [], StatoArea.NOTTE),
        ("ParB", False, [], [], StatoArea.CASA),
        # I parziali C e D non hanno un posto tra i tre modi: sono «su misura».
        ("ParC", False, [], [], StatoArea.PARZIALE),
        ("ParD", False, [], [], StatoArea.PARZIALE),
        ("Tot", True, [], [], StatoArea.IN_USCITA),
        ("Dis", True, [], [], StatoArea.DISINSERITA),
        ("Tot", False, ["Burglar", "Memory"], [2], StatoArea.ALLARME),
        ("Dis", False, ["Technical"], [], StatoArea.ALLARME),
        # La memoria di un allarme finito non è un allarme, e l'elenco delle
        # zone dell'ultimo allarme resta pieno anche dopo.
        ("Tot", False, ["Memory"], [2], StatoArea.FUORI),
        ("Dis", False, ["Memory"], [2], StatoArea.DISINSERITA),
    ],
)
async def test_come_sta_un_area_della_plus(
    marca: Vimar, vimar: CentraleVimarFinta, stato, uscita, stati, allarmi, atteso
) -> None:
    vimar.aree[0].update(stato=stato, uscita=uscita, stati=stati, allarmi=allarmi)
    assert (await marca.leggi()).aree[0].stato is atteso


async def test_i_guasti_della_plus(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    # A riposo è «Idle»; la parola del guasto il riferimento non la conosce: vale qualunque altra.
    vimar.anomalie["MainsACAbsent"] = "Alarm"
    assert (await marca.leggi()).guasti == {"sabotaggio": False, "rete": True, "batteria": False, "guasto": False}
    vimar.anomalie.update(MainsACAbsent="Idle", SomeDeviceBatteryLow="Alarm", GSMNoLine="Alarm")
    assert (await marca.leggi()).guasti == {"sabotaggio": False, "rete": False, "batteria": True, "guasto": True}
    # Il sabotaggio: della centrale, di una tastiera, di una zona.
    vimar.anomalie.update(SomeDeviceBatteryLow="Idle", GSMNoLine="Idle", DeviceTamper="Alarm")
    assert (await marca.leggi()).guasti["sabotaggio"] is True
    vimar.anomalie["DeviceTamper"] = "Idle"
    vimar.tastiera = "Alarm"
    assert (await marca.leggi()).guasti["sabotaggio"] is True
    vimar.tastiera = "Idle"
    vimar.zone[0]["sabotata"] = True
    quadro = await marca.leggi()
    assert quadro.guasti["sabotaggio"] is True
    assert [z.sabotaggio for z in quadro.zone] == [True, False, False]
    vimar.zone[0].update(sabotata=False, info="Alarm")
    quadro = await marca.leggi()
    assert quadro.guasti["sabotaggio"] is False
    assert [z.allarme for z in quadro.zone] == [True, False, False]


async def test_le_zone_sono_delle_loro_aree(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    vimar.aggiungi_area("Garage", modi=("Dis", "Tot"))
    vimar.aggiungi_zona("Basculante", area=1)
    # Una zona può essere di due aree.
    vimar.aree[1]["zone"].append(1)
    vimar.apri(3)
    quadro = await marca.leggi()
    assert [(a.id, a.nome, a.modi) for a in quadro.aree] == [("21001", "Casa", TUTTI), ("21002", "Garage", ("fuori",))]
    assert [z.aree for z in quadro.zone] == [("21001", "21002"), ("21001",), ("21001",), ("21002",)]
    assert quadro.aperte(("21001",)) == ()
    assert [z.nome for z in quadro.aperte(("21002",))] == ["Basculante"]


async def test_la_by_alarm_di_prima(di_prima: CentraleVimarFinta, collegata) -> None:
    marca = collegata(di_prima)
    di_prima.apri(0)
    quadro = await marca.leggi()
    assert quadro.modello == "By-alarm"
    assert [(a.id, a.nome, a.stato, a.modi) for a in quadro.aree] == [("5", "Casa", StatoArea.DISINSERITA, TUTTI)]
    # Di quali aree sia una zona questa centrale non lo dice: è di tutte.
    assert [(z.id, z.numero, z.nome, z.aperta, z.aree) for z in quadro.zone] == [
        ("101", 1, "Porta ingresso", True, ()),
        ("102", 2, "Finestra cucina", False, ()),
        ("103", 3, "IR soggiorno", False, ()),
    ]
    assert quadro.guasti == {"sabotaggio": False}
    for inserita, stato in (("Tot", StatoArea.FUORI), ("Int", StatoArea.CASA), ("Par", StatoArea.NOTTE)):
        di_prima.aree[0]["stato"] = inserita
        assert (await marca.leggi()).aree[0].stato is stato
    di_prima.servizio["ZoneTamper"] = "True"
    assert (await marca.leggi()).guasti == {"sabotaggio": True}


async def test_l_allarme_della_by_alarm_di_prima(di_prima: CentraleVimarFinta, collegata) -> None:
    marca = collegata(di_prima)
    # Lo dice il blocco di servizio, per tutta la centrale: con un'area sola è quella.
    di_prima.servizio["AreaAlarm"] = "True"
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME
    # Con più aree non dice quale: sono quelle inserite.
    di_prima.aggiungi_area("Garage")["stato"] = "Tot"
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.ALLARME]


# --- I comandi -----------------------------------------------------------------


@pytest.mark.parametrize(
    ("modo", "suo", "stato"),
    [("fuori", "Tot", StatoArea.FUORI), ("casa", "ParB", StatoArea.CASA), ("notte", "ParA", StatoArea.NOTTE)],
)
async def test_inserisce_e_disinserisce_la_plus(marca: Vimar, vimar: CentraleVimarFinta, modo, suo, stato) -> None:
    area = (await marca.leggi()).aree[0].id
    await marca.inserisci(area, modo, PIN)
    assert vimar.comandi[-1] == (21001, "SFE_Cmd_Insert", _plus(suo))
    assert (await marca.leggi()).aree[0].stato is stato
    await marca.disinserisci(area, PIN)
    assert vimar.comandi[-1] == (21001, "SFE_Cmd_Insert", _plus("Dis"))
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # Il comando è `doaction`, con l'area nel suo numero e il codice d'accesso a parte.
    richiesta = vimar.richieste("doaction")[0]
    assert richiesta["args"] == [{"idsf": 21001, "sfetype": "SFE_Cmd_Insert", "value": _plus(suo)}]
    assert list(richiesta["params"][0]) == ["accesscode"]


@pytest.mark.parametrize(
    ("modo", "comando", "stato"),
    [
        # Il totale si chiede con «On», non con «Tot» che è come poi lo si legge.
        ("fuori", ("SFE_Cmd_On", "On"), StatoArea.FUORI),
        ("casa", ("SFE_Cmd_Int", "Int"), StatoArea.CASA),
        ("notte", ("SFE_Cmd_Par", "Par"), StatoArea.NOTTE),
    ],
)
async def test_inserisce_e_disinserisce_la_by_alarm_di_prima(
    di_prima: CentraleVimarFinta, collegata, modo, comando, stato
) -> None:
    marca = collegata(di_prima)
    area = (await marca.leggi()).aree[0].id
    await marca.inserisci(area, modo, PIN)
    assert di_prima.comandi[-1] == (5, *comando)
    assert (await marca.leggi()).aree[0].stato is stato
    await marca.disinserisci(area, PIN)
    assert di_prima.comandi[-1] == (5, "SFE_Cmd_Dis", "Dis")
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_senza_codice_usa_quello_della_configurazione(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    # Si comanda anche senza aver letto prima: la lettura la fa da sé.
    await marca.inserisci("21001", "fuori", None)
    assert vimar.aree[0]["stato"] == "Tot"
    await marca.disinserisci("21001", None)
    assert vimar.aree[0]["stato"] == "Dis"
    assert {codice for codice, _ in vimar.codici} == {PIN}


async def test_il_tempo_d_uscita(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    vimar.tempo_uscita = True
    await marca.inserisci("21001", "fuori", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_USCITA
    vimar.aree[0]["uscita"] = False
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_un_area_offre_solo_i_modi_del_codice(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    vimar.aree[0]["modi"] = ["Dis", "Tot", "ParC"]
    quadro = await marca.leggi()
    assert quadro.aree[0].modi == ("fuori",)
    with pytest.raises(ErroreComando):
        await marca.inserisci("21001", "notte", PIN)
    with pytest.raises(ErroreComando):
        await marca.inserisci("21009", "fuori", PIN)
    with pytest.raises(ErroreComando):
        await marca.disinserisci("21009", PIN)
    assert vimar.comandi == []


async def test_un_codice_che_guarda_soltanto(vimar: CentraleVimarFinta, collegata) -> None:
    vimar.aree[0]["stato"] = "Tot"
    marca = collegata(vimar, **{CONF_CODICE: PIN_CHE_GUARDA})
    quadro = await marca.leggi()
    # Legge tutto, ma la centrale non gli lascia chiedere niente: nessun modo.
    assert (quadro.aree[0].stato, quadro.aree[0].modi) == (StatoArea.FUORI, ())
    assert len(quadro.zone) == 3
    with pytest.raises(ErroreComando):
        await marca.inserisci("21001", "fuori", None)
    with pytest.raises(ErroreComando):
        await marca.disinserisci("21001", None)
    assert vimar.comandi == []


async def test_il_codice_sbagliato_del_comando(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    await marca.leggi()
    with pytest.raises(ErroreCodice):
        await marca.inserisci("21001", "fuori", "000000")
    # È partito davvero quello digitato, non quello della configurazione.
    assert vimar.codici[-1][0] == "000000"
    assert vimar.aree[0]["stato"] == "Dis"
    await marca.inserisci("21001", "fuori", PIN)
    with pytest.raises(ErroreCodice):
        await marca.disinserisci("21001", "000000")
    assert vimar.aree[0]["stato"] == "Tot"
    await marca.disinserisci("21001", PIN)
    assert vimar.aree[0]["stato"] == "Dis"


# --- Le zone aperte --------------------------------------------------------------


async def test_con_una_zona_aperta_non_inserisce_e_dice_quale(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    vimar.apri(1)
    await marca.leggi()
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("21001", "fuori", PIN)
    assert no.value.zone == ["22002"]
    assert vimar.aree[0]["stato"] == "Dis"
    # Esclusa, non impedisce più.
    vimar.zone[1]["esclusa"] = True
    await marca.inserisci("21001", "fuori", PIN)
    assert vimar.aree[0]["stato"] == "Tot"


async def test_la_zona_aperta_dopo_l_ultima_lettura(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    await marca.leggi()
    vimar.apri(0)
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("21001", "casa", PIN)
    assert no.value.zone == ["22001"]


async def test_la_zona_che_intanto_si_e_richiusa(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    # Un sensore di movimento: aperto alla lettura, a riposo quando arriva il no.
    vimar.apri(2)
    await marca.leggi()
    vimar.apri(2, False)
    vimar.apri(0)
    vimar.blocco = True
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("21001", "fuori", PIN)
    assert no.value.zone == ["22003", "22001"]


async def test_un_blocco_senza_un_perche(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    vimar.aggiungi_area("Garage")
    vimar.aggiungi_zona("Basculante", area=1)
    # Aperta c'è solo una zona di un'altra area: non è colpa sua.
    vimar.apri(3)
    await marca.leggi()
    vimar.blocco = True
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci("21001", "fuori", PIN)
    assert not isinstance(no.value, ZoneAperte | ErroreCodice)
    assert "blocco di sistema" in str(no.value)
    # Il disinserimento rifiutato così è un rifiuto e basta.
    vimar.blocco = False
    await marca.inserisci("21001", "fuori", PIN)
    vimar.aree[0]["modi"] = ["Tot"]
    with pytest.raises(ErroreComando):
        await marca.disinserisci("21001", PIN)


async def test_le_zone_aperte_della_by_alarm_di_prima(di_prima: CentraleVimarFinta, collegata) -> None:
    marca = collegata(di_prima)
    di_prima.blocco = True
    await marca.leggi()
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci("5", "fuori", PIN)
    assert not isinstance(no.value, ZoneAperte)
    # Qui le zone non dicono di che area sono: quelle aperte valgono per tutte.
    di_prima.apri(1)
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("5", "fuori", PIN)
    assert no.value.zone == ["102"]


# --- I no all'ingresso -----------------------------------------------------------


@pytest.mark.parametrize(
    ("campo", "valore"),
    [
        (CONF_PASSWORD, "un'altra"),
        (CONF_UTENTE, "altro@example.com"),
        (CONF_ID_UTENTE, "00000000-0000-4000-8000-000000000000"),
        (CONF_ID_DISPOSITIVO, "A00000FFF00002"),
    ],
)
async def test_le_credenziali_sbagliate(vimar: CentraleVimarFinta, collegata, campo, valore) -> None:
    marca = collegata(vimar, **{campo: valore})
    with pytest.raises(ErroreAccesso):
        await marca.apri()
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    assert vimar.agganci == 0
    # Dopo un no non resta appeso nessun filo.
    await _finche(lambda: vimar.aperti == 0)


async def test_il_codice_utente_sbagliato_nella_configurazione(vimar: CentraleVimarFinta, collegata) -> None:
    marca = collegata(vimar, **{CONF_CODICE: "000000"})
    # Ci si aggancia con l'account e la password del gateway; il codice serve per leggere.
    await marca.apri()
    with pytest.raises(ErroreAccesso):
        await marca.leggi()


async def test_il_gateway_che_non_c_e(vimar: CentraleVimarFinta, collegata) -> None:
    dati = dati_di_prova(vimar)
    await vimar.ferma()
    marca = collegata(vimar)
    with pytest.raises(ErroreConnessione):
        await marca.apri()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.inserisci("21001", "fuori", PIN)
    with pytest.raises(ErroreConnessione):
        await Vimar.prepara(None, dati)


async def test_non_risponde_e_poi_torna(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    await marca.leggi()
    vimar.muta = {"sfdiscovery"}
    with patch.object(modulo, "TEMPO_MASSIMO", 0.05), pytest.raises(ErroreConnessione):
        await marca.leggi()
    # Il filo su cui non ha risposto non è più buono: la lettura ci ha già
    # riprovato una volta su uno nuovo, e la prossima ne apre un altro.
    assert vimar.agganci == 2
    vimar.muta = set()
    assert len((await marca.leggi()).zone) == 3
    assert vimar.agganci == 3
    await _finche(lambda: vimar.aperti == 1)


async def test_un_comando_senza_risposta_non_si_ripete(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    await marca.leggi()
    vimar.muta = {"doaction"}
    with patch.object(modulo, "TEMPO_MASSIMO", 0.05), pytest.raises(ErroreConnessione):
        await marca.inserisci("21001", "fuori", PIN)
    assert len(vimar.richieste("doaction")) == 1


async def test_non_risponde_all_aggancio(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    vimar.muta = {"attach"}
    with patch.object(modulo, "TEMPO_MASSIMO", 0.05), pytest.raises(ErroreConnessione):
        await marca.apri()
    await _finche(lambda: vimar.aperti == 0)
    # La risposta a «session» invece non serve: la si aspetta un po' e si va avanti.
    vimar.muta = {"session"}
    with patch.object(modulo, "ATTESA_DELLA_SESSIONE", 0.05):
        assert len((await marca.leggi()).aree) == 1


async def test_la_sessione_scaduta_si_rifa_una_volta(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    await marca.leggi()
    vimar.scadute = 1
    assert len((await marca.leggi()).zone) == 3
    assert vimar.agganci == 2
    # Anche col comando in mano: il gateway non l'aveva fatto, lo si ridà.
    vimar.scadute = 1
    await marca.inserisci("21001", "fuori", PIN)
    assert (vimar.agganci, len(vimar.comandi), vimar.aree[0]["stato"]) == (3, 1, "Tot")
    # Se continua a dirlo non si insiste.
    vimar.scadute = 10
    with pytest.raises(ErroreCentrale) as no:
        await marca.leggi()
    assert not isinstance(no.value, ErroreAccesso | ErroreConnessione)
    assert vimar.agganci == 4
    vimar.scadute = 10
    with pytest.raises(ErroreComando):
        await marca.disinserisci("21001", PIN)
    assert vimar.aree[0]["stato"] == "Tot"


async def test_il_filo_caduto_si_rifa(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    await marca.leggi()
    # Il gateway si riavvia: che la marca se ne sia già accorta o no, la
    # lettura dopo va a buon fine su un filo nuovo.
    await vimar.butta_giu()
    assert len((await marca.leggi()).zone) == 3
    assert vimar.agganci == 2
    # Il contatore del codice d'accesso riparte con la sessione nuova.
    assert vimar.codici == [(PIN, 1), (PIN, 1)]


async def test_risposte_che_non_sono_le_sue(vimar: CentraleVimarFinta, collegata) -> None:
    vimar.aggancio_monco = True
    with pytest.raises(ErroreConnessione):
        await collegata(vimar).apri()
    vimar.aggancio_monco = False
    vimar.lettura_monca = True
    with pytest.raises(ErroreConnessione):
        await collegata(vimar).leggi()


async def test_tiene_viva_la_sessione(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    with patch.object(modulo, "OGNI_QUANTO_VIVA", 0.01), patch.object(modulo, "TEMPO_DEL_VIVA", 0.05):
        await marca.apri()
        await _finche(lambda: len(vimar.richieste("keepalive")) >= 3)
        viva = vimar.richieste("keepalive")[0]
        assert (viva["type"], viva["token"], viva["args"], viva["params"]) == ("request", vimar.gettoni[0], [], [])
        # Se il gateway non risponde più al «ci sono», alla prossima lettura ci si riaggancia.
        vimar.muta = {"keepalive"}
        quante = len(vimar.richieste("keepalive"))
        await _finche(lambda: len(vimar.richieste("keepalive")) > quante)
        await asyncio.sleep(0.1)
        vimar.muta = set()
        assert len((await marca.leggi()).zone) == 3
        assert vimar.agganci == 2


async def test_chiudi_lascia_libero_il_gateway(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    await marca.leggi()
    assert vimar.aperti == 1
    await marca.chiudi()
    await _finche(lambda: vimar.aperti == 0)
    assert (marca._ascolto, marca._viva, marca._attese) == (None, None, {})
    await marca.chiudi()
    # E poi si ricollega da sé.
    assert len((await marca.leggi()).aree) == 1
    assert vimar.agganci == 2


async def test_senza_una_sessione_data_se_ne_fa_una_sua(vimar: CentraleVimarFinta) -> None:
    marca = Vimar(dati_di_prova(vimar))
    try:
        assert len((await marca.leggi()).zone) == 3
    finally:
        await marca.chiudi()
    assert marca._sua is None


# --- Quello che passa sul filo ---------------------------------------------------


async def test_i_due_tempi_e_i_messaggi(vimar: CentraleVimarFinta, collegata) -> None:
    cliente = str(uuid.uuid4())
    marca = collegata(vimar, **{CONF_ID_CLIENTE: cliente})
    await marca.leggi()
    await marca.inserisci("21001", "fuori", PIN)

    # Due WebSocket, sullo stesso percorso e col sottoprotocollo del gateway,
    # ognuno col suo biscotto a caso.
    assert [(s["percorso"], s["sottoprotocolli"]) for s in vimar.strette] == [("/wss", ["ipconnector-protocol"])] * 2
    biscotti = [s["biscotto"] for s in vimar.strette]
    assert all(re.fullmatch(r"Token=[A-Za-z0-9]{12}", biscotto) for biscotto in biscotti)
    assert biscotti[0] != biscotti[1]
    await _finche(lambda: vimar.aperti == 1)

    primo, aggancio, conf, info, sai, comando = vimar.messaggi
    # Il primo tempo: chi siamo e da dove, su un filo che poi si chiude.
    assert re.fullmatch(r"[A-Za-z0-9]{12}", primo.pop("token"))
    assert primo == {
        "type": "request",
        "function": "session",
        "source": cliente,
        "target": DUID,
        "msgid": "1",
        "args": [
            {
                "communication": {
                    "ipaddress": "127.0.0.1",
                    "ipport": 9999,
                    "communicationmode": 4,
                    "requireencryption": True,
                }
            }
        ],
        "params": [],
    }
    # Il secondo: l'aggancio, con l'account, la password del gateway e la
    # veste del programma dell'installatore. Il gettone è ancora a caso.
    assert re.fullmatch(r"[A-Za-z0-9]{12}", aggancio.pop("token"))
    assert aggancio == {
        "type": "request",
        "function": "attach",
        "source": cliente,
        "target": DUID,
        "msgid": "1",
        "args": [
            {
                "credential": {"username": UTENTE, "useruid": vimar.id_utente, "password": PASSWORD},
                "clientinfo": {
                    "manufacturertag": "Vimar",
                    "clienttag": "instapp",
                    "sfmodelversion": "1.0.0",
                    "lang": "it",
                    "protocolversion": "2.2",
                },
                "communication": {"ipaddress": "127.0.0.1"},
            }
        ],
        "params": [],
    }
    # Da lì in poi il gettone è quello della sessione e i numeri vanno in fila.
    gettone = vimar.gettoni[0]
    assert [(m["function"], m["msgid"], m["token"]) for m in (conf, info, sai, comando)] == [
        ("sfdiscovery", "2", gettone),
        ("sfdiscovery", "3", gettone),
        ("sfdiscovery", "4", gettone),
        ("doaction", "5", gettone),
    ]
    assert all((m["type"], m["source"], m["target"]) == ("request", cliente, DUID) for m in vimar.messaggi)
    # La lettura: prima le due domande sul gateway, poi l'antifurto col codice d'accesso.
    assert (conf["args"], conf["params"]) == ([{"sfcategory": "ConfGateway"}], [])
    assert (info["args"], info["params"]) == ([{"sfcategory": "InfoGateway"}], [])
    assert sai["args"] == [{"sfcategory": "Sai"}]
    (parametri,) = sai["params"]
    assert set(parametri) == {"accesscode", "idambient", "withvalues"}
    assert (parametri["idambient"], parametri["withvalues"]) == ([], True)
    # Il codice d'accesso: gettone, codice e un contatore che parte da 1 e cresce.
    assert apri_codice(parametri["accesscode"]) == f"{gettone}:{PIN}:1"
    assert apri_codice(comando["params"][0]["accesscode"]) == f"{gettone}:{PIN}:2"


def test_il_codice_di_accesso() -> None:
    chiave = _chiave_pubblica(chiave_pubblica())
    cifrato = codice_di_accesso(chiave, "AbCdEfGhIjKl", "246810", 1)
    # RSA con riempimento PKCS#1 v1.5, in base64: lungo quanto la chiave, e mai uguale due volte.
    assert len(base64.b64decode(cifrato, validate=True)) == 256
    assert apri_codice(cifrato) == "AbCdEfGhIjKl:246810:1"
    altro = codice_di_accesso(chiave, "AbCdEfGhIjKl", "246810", 1)
    assert altro != cifrato
    assert apri_codice(altro) == "AbCdEfGhIjKl:246810:1"
    assert apri_codice(codice_di_accesso(chiave, "AbCdEfGhIjKl", "135790", 42)) == "AbCdEfGhIjKl:135790:42"
    with pytest.raises(ErroreConnessione):
        _chiave_pubblica("-----BEGIN PUBLIC KEY-----\nnon-una-chiave\n-----END PUBLIC KEY-----\n")
    with pytest.raises(ErroreConnessione):
        codice_di_accesso(chiave, "x" * 300, "246810", 1)


def test_il_valore_del_comando_della_plus() -> None:
    # Scritto così, senza spazi, nella documentazione del riferimento.
    assert valore_plus("Tot") == '{"mode":"Tot","special":false,"forced":false,"inhibitZones":false}'
    assert valore_plus("Dis") == '{"mode":"Dis","special":false,"forced":false,"inhibitZones":false}'


def test_l_elenco_degli_stati_di_un_area() -> None:
    assert _parole("[Memory]") == ["Memory"]
    assert _parole("[Burglar,Memory]") == ["Burglar", "Memory"]
    assert _parole('["Burglar","Memory"]') == ["Burglar", "Memory"]
    assert _parole("[]") == []
    assert _parole("") == []
    assert _parole(None) == []


async def test_quello_che_il_gateway_manda_da_se(marca: Vimar, vimar: CentraleVimarFinta) -> None:
    # Una notifica sua con lo stesso numero di una richiesta in attesa non è la risposta.
    vimar.intrusi = True
    assert len((await marca.leggi()).zone) == 3
    await marca.inserisci("21001", "fuori", PIN)
    assert vimar.aree[0]["stato"] == "Tot"
    # E il numero della risposta può tornare scritto come numero.
    vimar.intrusi = False
    vimar.numeri_interi = True
    await marca.chiudi()
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


# --- I blocchi, come li dà il riferimento ------------------------------------------

# I modi permessi, come li manda il gateway a un codice che può comandare.
MODI_DIS_TOT = (
    '[{"forcedAllowed":false,"inhibitZonesAllowed":false,"mode":"Dis","specialAllowed":false},'
    '{"forcedAllowed":false,"inhibitZonesAllowed":false,"mode":"Tot","specialAllowed":true}]'
)


def _area_plus(idsf: int, nome: str, inserita: str, zone: str, **altri: str) -> dict:
    elementi = {"SFE_State_AreaId": str(idsf - 21000), "SFE_State_Insert": inserita, "SFE_State_Zones": zone, **altri}
    return {
        "sstype": "SS_Area_Saig2",
        "idsf": idsf,
        "name": nome,
        "elements": [{"sfetype": tipo, "value": valore} for tipo, valore in elementi.items()],
    }


def test_i_blocchi_della_plus() -> None:
    blocchi = [
        {"sstype": "SS_SaiPlant_All_Saig2", "idsf": 20001, "name": "Impianto", "elements": []},
        _area_plus(21001, "Casa", "Tot", "[1,2,3,4,5]", SFE_AvailableInsertMode=MODI_DIS_TOT),
        _area_plus(21002, "Garage", "Dis", "[5,6]", SFE_State_AreaStatus="[]"),
        {
            "sstype": "SS_Zone",
            "idsf": 22001,
            "name": "Porta ingresso",
            "elements": [{"sfetype": "SFE_State_ZoneId", "value": "1"}],
        },
        {
            "sstype": "SS_Zone",
            "idsf": 22005,
            "name": "IR soggiorno",
            "elements": [{"sfetype": "SFE_State_ZoneId", "value": "5"}],
        },
        # Quello che non si capisce si salta: un blocco senza numero, uno che non è un blocco.
        {"sstype": "SS_Zone", "name": "Senza numero", "elements": []},
        {"sstype": "SS_ByalarmCommand_Saig2", "idsf": 40001, "name": "Linea 1", "elements": []},
        "non un blocco",
    ]
    lettura = _lettura(blocchi)
    assert lettura.plus is True
    assert lettura.quadro.modello == "By-alarm Plus"
    assert [(a.id, a.nome, a.stato, a.modi) for a in lettura.quadro.aree] == [
        ("21001", "Casa", StatoArea.FUORI, ("fuori",)),
        # Senza l'elenco dei modi permessi non le si può chiedere niente.
        ("21002", "Garage", StatoArea.DISINSERITA, ()),
    ]
    assert lettura.disinseribili == {"21001"}
    # Una zona che la centrale descrive solo col numero: chiusa, e il resto non si sa.
    assert [(z.id, z.numero, z.aperta, z.esclusa, z.allarme, z.sabotaggio, z.aree) for z in lettura.quadro.zone] == [
        ("22001", 1, False, None, None, None, ("21001",)),
        ("22005", 5, False, None, None, None, ("21001", "21002")),
    ]
    # Senza il blocco dei guasti non se ne inventano.
    assert lettura.quadro.guasti == {}


def test_l_allarme_della_plus_quando_non_dice_lo_stato_dell_area() -> None:
    # Vale l'elenco delle zone in allarme, ma solo ad area inserita.
    blocchi = [
        _area_plus(21001, "Casa", "Tot", "[1,2,3]", SFE_State_ZoneAlarm="[3]"),
        _area_plus(21002, "Garage", "Tot", "[6,7]", SFE_State_ZoneAlarm="[]"),
        _area_plus(21003, "Cantina", "Dis", "[8]", SFE_State_ZoneAlarm="[8]"),
    ]
    assert [a.stato for a in _lettura(blocchi).quadro.aree] == [
        StatoArea.ALLARME,
        StatoArea.FUORI,
        StatoArea.DISINSERITA,
    ]


def test_i_blocchi_della_by_alarm_di_prima() -> None:
    servizio = {
        "sstype": "SS_Service_Saig",
        "elements": [
            {"sfetype": "SFE_State_AreaAlarm", "value": "True"},
            {"sfetype": "SFE_State_Maintenance", "value": "On"},
        ],
    }
    area = {
        "sstype": "SS_Area",
        "idsf": 5,
        "name": "Casa",
        "elements": [{"sfetype": "SFE_State_Insert", "value": "Int"}, {"sfetype": "SFE_State_Status", "value": "Ok"}],
    }
    lettura = _lettura([servizio, area])
    assert (lettura.plus, lettura.quadro.modello, lettura.disinseribili) == (False, "By-alarm", {"5"})
    assert [(a.id, a.nome, a.stato, a.modi) for a in lettura.quadro.aree] == [("5", "Casa", StatoArea.ALLARME, TUTTI)]
    servizio["elements"][0]["value"] = "False"
    assert _lettura([servizio, area]).quadro.aree[0].stato is StatoArea.CASA
    # Un'area che non dice come sta è disinserita, come nel riferimento.
    area["elements"] = []
    assert _lettura([servizio, area]).quadro.aree[0].stato is StatoArea.DISINSERITA


# --- Il certificato e l'identità ---------------------------------------------------


async def test_prepara_prende_il_certificato_e_si_da_un_nome(vimar: CentraleVimarFinta, collegata) -> None:
    dati = await Vimar.prepara(None, dati_di_prova(vimar))
    assert dati[CONF_CERTIFICATO] == vimar.certificato
    assert uuid.UUID(dati[CONF_ID_CLIENTE]).version == 4
    # Il nome che ci si è dati resta quello, anche quando si ripassa di qui.
    assert (await Vimar.prepara(None, dati))[CONF_ID_CLIENTE] == dati[CONF_ID_CLIENTE]
    assert len((await collegata(vimar, **dati).leggi()).zone) == 3
    assert {m["source"] for m in vimar.messaggi} == {dati[CONF_ID_CLIENTE]}


async def test_un_altro_certificato_a_quell_indirizzo(vimar: CentraleVimarFinta, collegata) -> None:
    _, altro = certificato_a_caso()
    marca = collegata(vimar, **{CONF_CERTIFICATO: altro.decode()})
    with pytest.raises(ErroreConnessione, match="certificato"):
        await marca.leggi()
    # Non gli si è detto niente: né chi siamo, né le credenziali.
    await _finche(lambda: vimar.aperti == 0)
    assert vimar.messaggi == []
    with pytest.raises(ErroreConnessione):
        Vimar({**dati_di_prova(vimar), CONF_CERTIFICATO: "non un certificato"})


def test_la_stessa_centrale_e_quella_con_lo_stesso_identificativo() -> None:
    dati = {"host": "192.0.2.10", "port": 20615, CONF_ID_DISPOSITIVO: f" {DUID} "}
    assert Vimar.identita(dati) == DUID.lower()
    assert Vimar.identita({**dati, "host": "192.0.2.77"}) == Vimar.identita(dati)
    assert Vimar.identita({**dati, CONF_ID_DISPOSITIVO: "A00000FFF00002"}) != Vimar.identita(dati)


def test_i_campi_della_procedura() -> None:
    assert [campo.chiave for campo in Vimar.CAMPI] == [
        "host",
        "port",
        "utente",
        "id_utente",
        "id_dispositivo",
        "password",
        "codice",
    ]
    assert [campo.chiave for campo in Vimar.CAMPI if campo.credenziale] == ["password", "codice"]
    assert [campo.chiave for campo in Vimar.CAMPI if campo.indirizzo] == ["host", "port"]
    assert (Vimar.CHIAVE, Vimar.ESCLUDE_ZONE, Vimar.VUOLE_CODICE) == ("vimar", False, True)
