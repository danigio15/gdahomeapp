"""La marca AMC da sola, contro il cloud finto: senza Home Assistant."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator, Callable, Generator
import socket

import aiohttp
import pytest

from custom_components.gdahome_antifurto.const import CONF_CODICE
from custom_components.gdahome_antifurto.marche import amc
from custom_components.gdahome_antifurto.marche.amc import (
    Amc,
    NonCombacia,
    applica_toppa,
    busta,
    figli,
    modello_e_firmware,
    quadro,
    utenti,
    versione,
)
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    NonSiPuo,
    Quadro,
    StatoArea,
    ZoneAperte,
)

from .centrale_amc import (
    AREE,
    CODICE,
    EMAIL,
    FIRMWARE,
    GRUPPI,
    MODELLO,
    NOTIFICHE,
    NUMERO_DELL_UTENTE,
    PASSWORD,
    PASSWORD_CENTRALE,
    SISTEMA,
    UID,
    USCITE,
    UTENTE_CENTRALE,
    ZONE,
    CentraleAmcFinta,
    collega,
    dati_di_prova,
    voce,
)

CASA = "1.0"
LA_CENTRALE = {"centralID": UID, "centralUsername": UTENTE_CENTRALE, "centralPassword": PASSWORD_CENTRALE}


@pytest.fixture
async def cloud(socket_enabled: None) -> AsyncGenerator[CentraleAmcFinta]:
    """Un cloud AMC finto in ascolto su 127.0.0.1, su una porta qualsiasi."""
    finta = CentraleAmcFinta()
    await finta.avvia()
    yield finta
    await finta.ferma()


@pytest.fixture
def al_finto(cloud: CentraleAmcFinta) -> Generator[None]:
    with collega(cloud):
        yield


@pytest.fixture
async def fabbrica(cloud: CentraleAmcFinta) -> AsyncGenerator[Callable[..., Amc]]:
    """Fa marche collegate al cloud finto, e alla fine le chiude tutte."""
    fatte: list[Amc] = []
    async with aiohttp.ClientSession() as sessione:

        def fai(**altri) -> Amc:
            fatte.append(Amc({**dati_di_prova(cloud), **altri}, sessione))
            return fatte[-1]

        yield fai
        for fatta in fatte:
            await fatta.chiudi()


@pytest.fixture
def marca(fabbrica: Callable[..., Amc], al_finto: None) -> Amc:
    return fabbrica()


async def _finche(leggi, vero, per: float = 3.0) -> Quadro:
    """Rilegge finché non è vero: quello che il cloud spinge arriva un attimo dopo."""
    async with asyncio.timeout(per):
        while True:
            visto = await leggi()
            if vero(visto):
                return visto
            await asyncio.sleep(0.01)


async def _nessun_filo(cloud: CentraleAmcFinta) -> None:
    async with asyncio.timeout(3):
        while cloud.fili:
            await asyncio.sleep(0.01)


def _porta_chiusa() -> int:
    with socket.socket() as presa:
        presa.bind(("127.0.0.1", 0))
        return presa.getsockname()[1]


# --- Le letture ---------------------------------------------------------------


async def test_legge_aree_e_zone(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.apri(1)
    cloud.escludi(2)
    visto = await marca.leggi()
    assert (visto.modello, visto.firmware) == (MODELLO, FIRMWARE)
    # I gruppi non sono aree, finché di aree ce n'è.
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in visto.aree] == [
        (CASA, "Casa", StatoArea.DISINSERITA, ("fuori",), False)
    ]
    # La zona che la centrale non mostra non c'è. In centrale si conta da 0, sul tastierino da 1.
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.allarme, z.aree) for z in visto.zone] == [
        ("0", 1, "Porta ingresso", False, False, False, (CASA,)),
        ("1", 2, "Finestra cucina", True, False, False, (CASA,)),
        ("2", 3, "IR soggiorno", False, True, False, (CASA,)),
    ]
    assert [z.nome for z in visto.aperte()] == ["Finestra cucina"]
    assert visto.guasti == {"guasto": False, "batteria": False, "rete": False, "sabotaggio": False}


async def test_le_domande_sono_quelle_dell_app(marca: Amc, cloud: CentraleAmcFinta) -> None:
    await marca.leggi()
    # La password va com'è scritta, e la centrale si chiede coi tre dati del suo «Account Cloud».
    assert cloud.ricevuti == [
        {"command": "loginUser", "data": {"email": EMAIL, "password": PASSWORD}},
        {"command": "getStates", "token": "gettone-1", "layout": None, "centrals": [LA_CENTRALE]},
    ]


async def test_le_sezioni_si_cercano_per_numero_non_per_posto(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.ordine = [NOTIFICHE, ZONE, SISTEMA, AREE, USCITE, GRUPPI]
    cloud.sezioni[ZONE].reverse()
    cloud.apri(0)
    visto = await marca.leggi()
    assert [a.nome for a in visto.aree] == ["Casa"]
    assert [(z.id, z.nome, z.aperta) for z in visto.zone] == [
        ("2", "IR soggiorno", False),
        ("1", "Finestra cucina", False),
        ("0", "Porta ingresso", True),
    ]


async def test_i_guasti(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.stati(SISTEMA, 2)["anomaly"] = 1  # manca la corrente
    cloud.stati(SISTEMA, 5)["redalert"] = 1  # sabotaggio delle linee
    visto = await marca.leggi()
    assert visto.guasti == {"guasto": False, "batteria": False, "rete": True, "sabotaggio": True}
    cloud.stati(SISTEMA, 2)["anomaly"] = 0
    cloud.stati(SISTEMA, 1)["anomaly"] = 1
    cloud.stati(SISTEMA, 7)["anomaly"] = 1
    await cloud.spingi()
    visto = await _finche(marca.leggi, lambda q: q.guasti["batteria"])
    assert visto.guasti == {"guasto": True, "batteria": True, "rete": False, "sabotaggio": True}


async def test_l_allarme(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.stati(AREE, 0)["bit_on"] = 1
    cloud.stati(ZONE, 0)["redalert"] = 1
    visto = await marca.leggi()
    assert visto.aree[0].stato is StatoArea.ALLARME
    assert [z.allarme for z in visto.zone] == [True, False, False]
    # Anche quando lo dice l'area e nessuna zona.
    cloud.stati(ZONE, 0)["redalert"] = 0
    cloud.stati(AREE, 0)["redalert"] = 1
    await cloud.spingi()
    visto = await _finche(marca.leggi, lambda q: not q.zone[0].allarme)
    assert visto.aree[0].stato is StatoArea.ALLARME
    # Un'area disinserita non è in allarme.
    cloud.stati(AREE, 0)["bit_on"] = 0
    await cloud.spingi()
    await _finche(marca.leggi, lambda q: q.aree[0].stato is StatoArea.DISINSERITA)


async def test_piu_aree_ognuna_con_le_sue_zone(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.aggiungi_area("Garage", ("Basculante",))
    cloud.apri(1)
    visto = await marca.leggi()
    assert [(a.id, a.nome, a.inseribile) for a in visto.aree] == [(CASA, "Casa", False), ("1.1", "Garage", True)]
    assert [(z.nome, z.aree) for z in visto.zone][2:] == [("IR soggiorno", (CASA,)), ("Basculante", ("1.1",))]
    assert [z.nome for z in visto.aperte(("1.1",))] == []
    # La zona aperta è di «Casa»: il garage si inserisce lo stesso, da solo.
    await marca.inserisci("1.1", "fuori", None)
    assert cloud.chiesti("setStates")[-1]["index"] == 1
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.FUORI]


async def test_senza_aree_in_vista_i_gruppi_fanno_da_aree(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.stati(AREE, 0)["bit_showHide"] = 0
    visto = await marca.leggi()
    assert [(a.id, a.nome, a.modi) for a in visto.aree] == [("0.0", "Tutto", ("fuori",))]
    # Le zone del gruppo sono quelle delle sue aree.
    assert {z.aree for z in visto.zone} == {("0.0",)}
    await marca.inserisci("0.0", "fuori", None)
    assert cloud.chiesti("setStates")[-1] == {
        "command": "setStates",
        "token": "gettone-1",
        **LA_CENTRALE,
        "group": GRUPPI,
        "index": 0,
        "state": True,
    }
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


# --- I comandi ----------------------------------------------------------------


async def test_inserisce_e_disinserisce(marca: Amc, cloud: CentraleAmcFinta) -> None:
    area = (await marca.leggi()).aree[0].id
    await marca.inserisci(area, "fuori", None)
    # `state` è proprio il booleano JSON; una centrale della prima versione non vuole chi comanda.
    assert cloud.chiesti("setStates") == [
        {"command": "setStates", "token": "gettone-1", **LA_CENTRALE, "group": AREE, "index": 0, "state": True}
    ]
    assert cloud.chiesti("setStates")[0]["state"] is True
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.disinserisci(area, None)
    assert cloud.chiesti("setStates")[-1] == {
        "command": "setStates",
        "token": "gettone-1",
        **LA_CENTRALE,
        "group": AREE,
        "index": 0,
        "state": False,
    }
    assert cloud.chiesti("setStates")[-1]["state"] is False
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


@pytest.mark.parametrize("modo", ["casa", "notte"])
async def test_solo_fuori(marca: Amc, cloud: CentraleAmcFinta, modo: str) -> None:
    assert (await marca.leggi()).aree[0].modi == ("fuori",)
    with pytest.raises(ErroreComando):
        await marca.inserisci(CASA, modo, None)
    assert cloud.chiesti("setStates") == []


async def test_gia_inserita_non_comanda(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.stati(AREE, 0)["bit_on"] = 1
    await marca.inserisci(CASA, "fuori", None)
    assert cloud.chiesti("setStates") == []
    # Ma prima di decidere ha guardato com'è adesso.
    assert len(cloud.chiesti("getStates")) == 1


@pytest.mark.parametrize("area", ["2.0", "x", "1.x", ""])
async def test_un_area_che_non_e_un_area(marca: Amc, cloud: CentraleAmcFinta, area: str) -> None:
    with pytest.raises(ErroreComando):
        await marca.inserisci(area, "fuori", None)
    with pytest.raises(ErroreComando):
        await marca.disinserisci(area, None)
    assert cloud.chiesti("setStates") == []


async def test_un_area_che_la_centrale_non_ha(marca: Amc, cloud: CentraleAmcFinta) -> None:
    with pytest.raises(ErroreComando):
        await marca.inserisci("1.9", "fuori", None)
    assert cloud.chiesti("setStates") == []


@pytest.mark.parametrize("spinge", ["tutto", "toppe", "niente"])
async def test_l_effetto_arriva_comunque(marca: Amc, cloud: CentraleAmcFinta, spinge: str) -> None:
    """Il cloud a un comando non risponde: lo stato nuovo arriva intero, a toppe,
    o non arriva — e allora lo si richiede."""
    cloud.spinge = spinge
    await marca.leggi()
    await marca.inserisci(CASA, "fuori", None)
    assert cloud.stati(AREE, 0)["bit_on"] == 1
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.disinserisci(CASA, None)
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_zone_aperte(fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta) -> None:
    cloud.apri(1)
    with collega(cloud, TEMPO_DELL_EFFETTO=0.3):
        marca = fabbrica()
        with pytest.raises(ZoneAperte) as no:
            await marca.inserisci(CASA, "fuori", None)
        # Il comando è partito: a dire di no è la centrale, e si capisce dal fatto che non inserisce.
        assert len(cloud.chiesti("setStates")) == 1
        assert no.value.zone == ["1"]
        assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
        # Non pronta, ma senza dire per quale zona.
        cloud.apri(1, False)
        cloud._ricalcola = lambda: None
        cloud.stati(AREE, 0)["bit_notReady"] = 1
        with pytest.raises(ZoneAperte) as no:
            await marca.inserisci(CASA, "fuori", None)
        assert no.value.zone is None


async def test_se_la_centrale_inserisce_lo_stesso_va_bene(marca: Amc, cloud: CentraleAmcFinta) -> None:
    """Un sensore che vede muoversi qualcuno è «aperto»: se la centrale inserisce, non è un no."""
    cloud.inserisce_con_zone_aperte = True
    cloud.apri(2)
    await marca.inserisci(CASA, "fuori", None)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_un_comando_senza_effetto(fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta) -> None:
    """Niente di aperto, e la centrale non fa quello che le si chiede: è un no e basta."""
    cloud._inserisci_area = lambda area, accesa: None
    with collega(cloud, TEMPO_DELL_EFFETTO=0.3):
        marca = fabbrica()
        with pytest.raises(ErroreComando) as no:
            await marca.inserisci(CASA, "fuori", None)
        assert not isinstance(no.value, ZoneAperte)
        cloud.stati(AREE, 0)["bit_on"] = 1
        with pytest.raises(ErroreComando):
            await marca.disinserisci(CASA, None)


async def test_esclude_e_riprende_una_zona(marca: Amc, cloud: CentraleAmcFinta) -> None:
    assert Amc.ESCLUDE_ZONE is True
    cloud.apri(1)
    await marca.escludi("1", True, None)
    # Di una zona `bit_on` vuol dire inclusa: escluderla è `state: false` sulla sezione 2.
    assert cloud.chiesti("setStates") == [
        {"command": "setStates", "token": "gettone-1", **LA_CENTRALE, "group": ZONE, "index": 1, "state": False}
    ]
    visto = await marca.leggi()
    assert [(z.aperta, z.esclusa) for z in visto.zone] == [(False, False), (True, True), (False, False)]
    assert visto.aperte() == ()
    assert visto.aree[0].inseribile is True
    # Esclusa quella aperta, l'area si inserisce.
    await marca.inserisci(CASA, "fuori", None)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.disinserisci(CASA, None)
    await marca.escludi("1", False, None)
    assert cloud.chiesti("setStates")[-1]["state"] is True
    assert (await marca.leggi()).zone[1].esclusa is False


async def test_una_zona_che_non_si_puo_escludere(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.stati(ZONE, 2)["bit_exludable"] = 0
    with pytest.raises(NonSiPuo):
        await marca.escludi("2", True, None)
    for zona in ("9", "soggiorno"):
        with pytest.raises(ErroreComando):
            await marca.escludi(zona, True, None)
    assert cloud.chiesti("setStates") == []


async def test_un_esclusione_senza_effetto(fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta) -> None:
    with collega(cloud, TEMPO_DELL_EFFETTO=0.3):
        marca = fabbrica()
        await marca.leggi()
        cloud._esegui = lambda messaggio: None
        with pytest.raises(ErroreComando):
            await marca.escludi("0", True, None)


# --- Le centrali che vogliono chi comanda (dalla versione 2) --------------------


async def test_dalla_versione_2_ogni_comando_porta_codice_e_utente(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.protocollo = 2
    marca.dati[CONF_CODICE] = CODICE
    marca._codice = CODICE
    await marca.leggi()
    await marca.inserisci(CASA, "fuori", None)
    comando = cloud.chiesti("setStates")[-1]
    assert comando == {
        "command": "setStates",
        "token": "gettone-1",
        **LA_CENTRALE,
        "group": AREE,
        "index": 0,
        "state": True,
        "userPIN": CODICE,
        "userIdx": NUMERO_DELL_UTENTE,
    }
    # Il codice è una stringa, il numero dell'utente un numero.
    assert type(comando["userPIN"]) is str
    assert type(comando["userIdx"]) is int
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.escludi("0", True, CODICE)
    assert cloud.chiesti("setStates")[-1]["userPIN"] == CODICE
    await marca.disinserisci(CASA, CODICE)
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_dati_di_prova_di_una_centrale_col_codice(
    fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta, al_finto: None
) -> None:
    cloud.protocollo = 4
    assert dati_di_prova(cloud)[CONF_CODICE] == CODICE
    marca = fabbrica()
    await marca.inserisci(CASA, "fuori", None)
    assert cloud.chiesti("setStates")[-1]["userIdx"] == NUMERO_DELL_UTENTE
    assert cloud.stati(AREE, 0)["bit_on"] == 1


async def test_codice_sbagliato(fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta, al_finto: None) -> None:
    cloud.protocollo = 2
    marca = fabbrica()
    await marca.leggi()
    # Il codice si cerca fra gli utenti della centrale: uno che non c'è non parte nemmeno.
    with pytest.raises(ErroreCodice):
        await marca.inserisci(CASA, "fuori", "135790")
    with pytest.raises(ErroreCodice):
        await marca.disinserisci(CASA, "135790")
    with pytest.raises(ErroreCodice):
        await marca.escludi("0", True, "135790")
    assert cloud.chiesti("setStates") == []


@pytest.mark.parametrize("codice", ["", "135790"])
async def test_il_codice_scritto_non_e_della_centrale(
    fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta, al_finto: None, codice: str
) -> None:
    """Chi collega una centrale che vuole il codice lo sa subito, non al primo comando."""
    cloud.protocollo = 2
    with pytest.raises(ErroreAccesso):
        await fabbrica(codice=codice).leggi()


async def test_una_centrale_nuova_che_non_dice_gli_utenti(
    fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta, al_finto: None
) -> None:
    """Si legge; ma comandare no, perché il numero dell'utente non si sa."""
    cloud.protocollo = 2
    cloud.utenti = {}
    marca = fabbrica()
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
    with pytest.raises(ErroreCodice):
        await marca.inserisci(CASA, "fuori", None)
    assert cloud.chiesti("setStates") == []


async def test_una_versione_che_non_conosco(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.protocollo = 9
    with pytest.raises(NonSiPuo):
        await marca.leggi()


# --- I no dell'accesso ---------------------------------------------------------


@pytest.mark.parametrize(
    "sbagliati",
    [{"password": "un'altra"}, {"utente": "nessuno@example.com"}],
)
async def test_credenziali_dell_account_sbagliate(
    fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta, al_finto: None, sbagliati: dict
) -> None:
    marca = fabbrica(**sbagliati)
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    with pytest.raises(ErroreAccesso):
        await marca.apri()
    assert cloud.chiesti("getStates") == []
    # Il filo su cui non si è entrati non resta aperto.
    await _nessun_filo(cloud)


async def test_account_non_ancora_confermato(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.esito_accesso = "Not confirmed"
    with pytest.raises(ErroreAccesso):
        await marca.leggi()


@pytest.mark.parametrize("sbagliati", [{"utente_centrale": "altro"}, {"password_centrale": "un'altra"}])
async def test_credenziali_della_centrale_sbagliate(
    fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta, al_finto: None, sbagliati: dict
) -> None:
    with pytest.raises(ErroreAccesso):
        await fabbrica(**sbagliati).leggi()


async def test_un_wrong_login_di_passaggio_non_chiede_le_credenziali(
    fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta
) -> None:
    """A una centrale che funzionava capita: ci si crede solo se lo ripete."""
    with collega(cloud, RINFRESCO=0):
        marca = fabbrica()
        await marca.leggi()
        cloud.stato_centrale = (0, f"wrong login {MODELLO}/{FIRMWARE}")
        for _ in range(4):
            with pytest.raises(ErroreConnessione):
                await marca.leggi()
        cloud.stato_centrale = None
        assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
        # Il conto riparte.
        cloud.stato_centrale = (0, f"wrong login {MODELLO}/{FIRMWARE}")
        for _ in range(4):
            with pytest.raises(ErroreConnessione):
                await marca.leggi()
        with pytest.raises(ErroreAccesso):
            await marca.leggi()


async def test_troppi_accessi(fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta, al_finto: None) -> None:
    cloud.esito_accesso = "too many requests"
    marca = fabbrica()
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    # E per un po' non ci riprova nemmeno: né un accesso, né un filo.
    cloud.esito_accesso = None
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    # Vale per l'account: nemmeno una marca rifatta da capo ci riprova (Home
    # Assistant la rifà ogni volta che ritenta di collegarla).
    with pytest.raises(ErroreOccupata):
        await fabbrica().apri()
    assert cloud.accessi == 1
    assert len(cloud.fili) == 0
    # Un altro account non c'entra: arriva al cloud, che gli risponde per quello che è.
    with pytest.raises(ErroreAccesso):
        await fabbrica(utente="altro@example.com").leggi()
    assert cloud.accessi == 2
    # Passata l'attesa, rientra.
    amc._FERMI[EMAIL] -= amc.ATTESA_SE_TROPPI_ACCESSI
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
    assert cloud.accessi == 3


# --- Il filo ------------------------------------------------------------------


async def test_cloud_irraggiungibile(fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta) -> None:
    with collega(cloud, CLOUD=f"ws://127.0.0.1:{_porta_chiusa()}/ws/client"):
        marca = fabbrica()
        with pytest.raises(ErroreConnessione):
            await marca.apri()
        with pytest.raises(ErroreConnessione):
            await marca.leggi()
        with pytest.raises(ErroreConnessione):
            await marca.inserisci(CASA, "fuori", None)
        await marca.chiudi()


async def test_cloud_che_non_risponde(fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta) -> None:
    cloud.muta = True
    with collega(cloud, TEMPO_MASSIMO=0.2):
        marca = fabbrica()
        with pytest.raises(ErroreConnessione):
            await marca.leggi()
        # Un filo che non risponde non si tiene: al giro dopo se ne fa un altro.
        await _nessun_filo(cloud)
        cloud.muta = False
        assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
        assert cloud.accessi == 2


async def test_una_centrale_che_il_cloud_non_vede(
    fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta, al_finto: None
) -> None:
    with pytest.raises(ErroreConnessione):
        await fabbrica(id_centrale="F" * 32).leggi()
    marca = fabbrica()
    await marca.leggi()
    cloud.stato_centrale = (-1, "not available")
    await cloud.spingi_messaggio(
        {"command": "getStates", "status": "ko", "layout": None, "centrals": {UID: {"statusID": -1, "status": "x"}}}
    )
    with pytest.raises(ErroreConnessione):
        await _finche(marca.leggi, lambda q: False, per=1)
    with pytest.raises(ErroreConnessione):
        await marca.inserisci(CASA, "fuori", None)
    assert cloud.chiesti("setStates") == []
    # Quando torna, torna.
    cloud.stato_centrale = None
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
    # Lo stesso filo, sempre: non si rientra per questo.
    assert cloud.accessi == 2


async def test_il_filo_cade_e_si_rifa(marca: Amc, cloud: CentraleAmcFinta) -> None:
    await marca.leggi()
    await cloud.cade()
    cloud.apri(0)
    visto = await _finche(marca.leggi, lambda q: q.zone[0].aperta)
    assert visto.aree[0].nome == "Casa"
    # Su un filo nuovo il gettone di prima non vale: si rientra.
    assert cloud.accessi == 2
    assert cloud.chiesti("getStates")[-1]["token"] == "gettone-2"


async def test_fra_un_accesso_e_l_altro_si_aspetta(fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta) -> None:
    with collega(cloud, ATTESA_FRA_ACCESSI=15):
        marca = fabbrica()
        await marca.leggi()
        await cloud.cade()
        with pytest.raises(ErroreConnessione):
            await _finche(marca.leggi, lambda q: False, per=1)
        assert cloud.accessi == 1
        # Passata l'attesa, rientra.
        marca._entrato_a -= 15
        assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
        assert cloud.accessi == 2


async def test_il_cloud_dimentica_il_gettone(marca: Amc, cloud: CentraleAmcFinta) -> None:
    await marca.leggi()
    cloud.scorda = 1
    await cloud.spingi_messaggio({"command": "checkCentrals"})
    cloud.apri(2)
    visto = await _finche(marca.leggi, lambda q: q.zone[2].aperta)
    assert visto.zone[2].aperta
    # Si rientra sullo stesso filo, e si richiede.
    assert cloud.accessi == 2
    assert len(cloud.fili) == 1
    assert [m["command"] for m in cloud.ricevuti] == ["loginUser", "getStates", "getStates", "loginUser", "getStates"]


async def test_il_cloud_dimentica_subito_di_nuovo(fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta) -> None:
    """Un «rientra» appena dopo essere entrati vuol dire che c'è dell'altro: non si insiste."""
    cloud.scorda = 1
    with collega(cloud, ATTESA_FRA_ACCESSI=15):
        marca = fabbrica()
        with pytest.raises(ErroreConnessione):
            await marca.leggi()
    assert cloud.accessi == 1
    cloud.scorda = 5
    with collega(cloud):
        with pytest.raises(ErroreConnessione):
            await marca.leggi()
        await _nessun_filo(cloud)


async def test_una_risposta_senza_busta(marca: Amc, cloud: CentraleAmcFinta) -> None:
    cloud.nuda = 1
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
    assert len(cloud.chiesti("getStates")) == 1


async def test_chiudere_lascia_libero_il_cloud(marca: Amc, cloud: CentraleAmcFinta) -> None:
    await marca.apri()
    assert len(cloud.fili) == 1
    assert cloud.accessi == 1
    await marca.chiudi()
    await _nessun_filo(cloud)
    await marca.chiudi()
    # E dopo si può riaprire.
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]


# --- Quello che il cloud spinge ------------------------------------------------


async def test_lo_stato_spinto_intero_non_si_richiede(marca: Amc, cloud: CentraleAmcFinta) -> None:
    await marca.leggi()
    await marca.leggi()
    cloud.apri(1)
    await cloud.spingi()
    visto = await _finche(marca.leggi, lambda q: q.zone[1].aperta)
    assert visto.aree[0].inseribile is False
    # Tutte queste letture, e al cloud lo stato l'ha chiesto una volta sola.
    assert len(cloud.chiesti("getStates")) == 1


async def test_le_toppe(marca: Amc, cloud: CentraleAmcFinta) -> None:
    # Il posto nella fila non è il numero della voce: la toppa parla per numero.
    cloud.ordine = [NOTIFICHE, ZONE, SISTEMA, AREE, USCITE, GRUPPI]
    cloud.sezioni[ZONE].reverse()
    await marca.leggi()
    cloud.apri(0)
    await cloud.spingi_toppe(
        cloud.toppa_degli_stati(ZONE, 0),
        cloud.toppa_degli_stati(AREE, 0),
        # Una notifica nuova, in testa: così arrivano.
        {"op": "add", "path": f"/centrals/{UID}/data/5/list/0", "value": {"name": "Apertura", "category": 2}},
        {"op": "replace", "path": f"/centrals/{UID}/data/5/unvisited", "value": "1"},
    )
    visto = await _finche(marca.leggi, lambda q: q.zone[2].aperta)
    assert [(z.id, z.aperta) for z in visto.zone] == [("2", False), ("1", False), ("0", True)]
    assert visto.aree[0].inseribile is False
    assert len(cloud.chiesti("getStates")) == 1


async def test_una_toppa_che_non_combacia_fa_rileggere(marca: Amc, cloud: CentraleAmcFinta) -> None:
    await marca.leggi()
    cloud.apri(2)
    await cloud.spingi_toppe(
        {"op": "replace", "path": f"/centrals/{UID}/data/2/list/99/states", "value": {"bit_opened": 1}}
    )
    visto = await _finche(marca.leggi, lambda q: q.zone[2].aperta)
    assert visto.zone[2].aperta
    assert len(cloud.chiesti("getStates")) == 2
    # Anche una toppa per un'altra centrale, o una che non è una fila di toppe.
    for quante, toppe in enumerate(
        ([{"op": "replace", "path": f"/centrals/{'F' * 32}/realName", "value": "x"}], "rotta"), start=3
    ):
        await cloud.spingi_messaggio({"command": "applyPatch", "patch": toppe})
        async with asyncio.timeout(3):
            while len(cloud.chiesti("getStates")) < quante:
                await marca.leggi()
                await asyncio.sleep(0.01)


async def test_il_cloud_chiede_di_rileggere(marca: Amc, cloud: CentraleAmcFinta) -> None:
    await marca.leggi()
    cloud.apri(0)
    await cloud.spingi_messaggio({"command": "checkCentrals"})
    await _finche(marca.leggi, lambda q: q.zone[0].aperta)
    assert len(cloud.chiesti("getStates")) == 2
    # Un riassunto (`layout: "list"`) non è lo stato: lo si richiede intero.
    cloud.apri(1)
    riassunto = cloud.documento()
    del riassunto["data"]
    await cloud.spingi_messaggio(
        {"command": "getStates", "status": "ok", "layout": "list", "centrals": {UID: riassunto}}
    )
    await _finche(marca.leggi, lambda q: q.zone[1].aperta)
    assert len(cloud.chiesti("getStates")) == 3
    # Quello che non riguarda lo stato non fa niente.
    await cloud.spingi_messaggio({"command": "updateVideoList", "videos": []})
    await cloud.spingi_messaggio({"command": "visitedOK"})
    await asyncio.sleep(0.05)
    await marca.leggi()
    assert len(cloud.chiesti("getStates")) == 3


async def test_ogni_tanto_si_richiede_tutto_per_sicurezza(
    fabbrica: Callable[..., Amc], cloud: CentraleAmcFinta
) -> None:
    with collega(cloud):
        marca = fabbrica()
        await marca.leggi()
        cloud.apri(1)  # e il cloud non lo dice
        assert not (await marca.leggi()).zone[1].aperta
        marca._arrivato_a -= 60
        assert (await marca.leggi()).zone[1].aperta
        assert len(cloud.chiesti("getStates")) == 2


# --- La faccia comune e la marca -------------------------------------------------


async def test_la_finta_come_la_vuole_la_prova_di_ogni_marca(socket_enabled: None) -> None:
    finta = CentraleAmcFinta()
    await finta.avvia()
    try:
        assert finta.porta
        async with aiohttp.ClientSession() as sessione:
            with collega(finta):
                dati = dati_di_prova(finta)
                assert sorted(dati) == sorted(c.chiave for c in Amc.CAMPI if c.obbligatorio)
                marca = Amc(dati, sessione)
                await marca.apri()
                visto = await marca.leggi()
                assert [(a.nome, a.stato) for a in visto.aree] == [("Casa", StatoArea.DISINSERITA)]
                assert [(z.nome, z.aperta) for z in visto.zone] == [
                    ("Porta ingresso", False),
                    ("Finestra cucina", False),
                    ("IR soggiorno", False),
                ]
                await marca.inserisci(visto.aree[0].id, "fuori", dati.get(CONF_CODICE))
                assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
                await marca.chiudi()
    finally:
        await finta.ferma()


def test_la_marca() -> None:
    assert (Amc.CHIAVE, Amc.NOME, Amc.COME) == ("amc", "AMC", "cloud_push")
    # Il codice non si chiede in Home Assistant: o la centrale non ne ha, o è quello scritto.
    assert (Amc.ESCLUDE_ZONE, Amc.VUOLE_CODICE) == (True, False)
    assert [(c.chiave, c.genere, c.obbligatorio, c.credenziale, c.indirizzo) for c in Amc.CAMPI] == [
        ("utente", "testo", True, True, False),
        ("password", "segreto", True, True, False),
        ("id_centrale", "testo", True, False, False),
        ("utente_centrale", "testo", True, True, False),
        ("password_centrale", "segreto", True, True, False),
        ("codice", "segreto", False, True, False),
    ]
    # Una centrale è il suo codice UID, comunque lo si scriva.
    assert Amc.identita({"id_centrale": f" {UID.lower()} "}) == Amc.identita({"id_centrale": UID}) == UID.lower()


# --- Il formato, contro gli esempi della documentazione del riferimento ----------


def test_sonids_e_una_maschera_di_bit() -> None:
    # «5 = 0b101 is areas 0 and 2».
    assert figli({"sonIDs": 5}) == {0, 2}
    assert figli({"sonIDs": 3909}) == {0, 2, 6, 8, 9, 10, 11}
    assert figli({"sonIDs": 0}) == figli({}) == figli({"sonIDs": None}) == set()
    # Più di 53 figli: resta un intero, non perde nessuno.
    assert figli({"sonIDs": 2**53 + 1}) == {0, 53}
    assert figli({"sonIDs": (1 << 70) | 1}) == {0, 70}


def test_modello_e_firmware_dallo_stato() -> None:
    assert modello_e_firmware("working X412/3.73") == ("X412", "3.73")
    assert modello_e_firmware("wrong login X864V/4.10") == ("X864V", "4.10")
    assert modello_e_firmware("not available") == ("", "")
    assert modello_e_firmware(None) == ("", "")


def test_la_versione_del_protocollo() -> None:
    # Se manca (o è 0, null, vuota) è la 1, come per l'app.
    for manca in ({}, {"amcProtoVer": None}, {"amcProtoVer": 0}, {"amcProtoVer": ""}):
        assert versione(manca) == 1
    assert [versione({"amcProtoVer": v}) for v in (1, 2, "3", 4)] == [1, 2, 3, 4]
    for strana in (5, -1, "x", [2]):
        with pytest.raises(NonSiPuo):
            versione({"amcProtoVer": strana})


def test_gli_utenti_per_codice() -> None:
    # `{"index": 7, "users": {"<user code>": {"name": "…", "index": 3, "exclusionLists": {…}}}}`
    centrale = {"data": [{"index": 5, "list": []}, {"index": 7, "users": {"1234": {"name": "Uno", "index": 3}}}]}
    assert utenti(centrale) == {"1234": {"name": "Uno", "index": 3}}
    assert utenti({"data": [{"index": 5, "list": []}]}) is None
    assert utenti({"data": [{"index": 7, "users": None}]}) == {}


def test_la_busta() -> None:
    messaggio = {"command": "getStates", "status": "ok", "centrals": {}}
    assert busta(messaggio, UID) is messaggio
    # A volte la risposta arriva nuda, solo `{"<centralID>": {…}}`.
    nuda = {UID: {"statusID": 1, "status": "working X412/3.73"}}
    assert busta(nuda, UID.lower()) == {"command": "getStates", "status": "ok", "layout": None, "centrals": nuda}
    for altro in ({"F" * 32: {}}, {UID: "x"}, {}, [1], "x", None):
        assert busta(altro, UID) is None


def _documento() -> dict:
    """Un documento dove il posto nella fila non è mai l'`index`."""
    centrale = {
        "amcProtoVer": 1,
        "statusID": 1,
        "status": "working X412/3.73",
        "data": [
            {"index": 5, "name": "Notifications", "list": [{"name": "vecchia", "index": 0}], "unvisited": 0},
            {
                "index": 2,
                "name": "INGRESSI",
                "list": [voce(ZONE, 23, "IR soggiorno"), voce(ZONE, 19, "Porta ingresso")],
            },
            {"index": 1, "name": "AREE", "list": [voce(AREE, 4, "Casa", figli=(1 << 19) | (1 << 23))]},
        ],
    }
    return {"centrals": {UID: centrale}}


def test_una_toppa_parla_per_index_non_per_posto() -> None:
    documento = _documento()
    # L'esempio della documentazione: `/centrals/<id>/data/2/list/19/states`, con gli stati interi.
    stati = {
        "redalert": 0,
        "progress": 0,
        "bit_showHide": 1,
        "bit_on": 1,
        "bit_exludable": 1,
        "bit_armed": 0,
        "anomaly": 1,
        "bit_opened": 1,
        "bit_notReady": 0,
        "video": 0,
    }
    applica_toppa(documento, {"op": "replace", "path": f"/centrals/{UID}/data/2/list/19/states", "value": stati})
    zone = documento["centrals"][UID]["data"][1]["list"]
    assert zone[1]["index"] == 19
    assert zone[1]["states"]["bit_opened"] == 1
    assert zone[0]["states"]["bit_opened"] == 0
    # Quello che la toppa non nomina resta.
    assert zone[1]["states"]["remote"] is False
    assert zone[1]["states"]["video"] == 0
    visto = quadro(documento["centrals"][UID])
    assert [(z.id, z.numero, z.aperta, z.aree) for z in visto.zone] == [
        ("23", 24, False, ("1.4",)),
        ("19", 20, True, ("1.4",)),
    ]


def test_le_toppe_delle_notifiche() -> None:
    documento = _documento()
    centrale = documento["centrals"][UID]
    notifica = {"command": "notification", "name": "Inibizione", "category": 4, "centralGroup": 2, "centralIndex": 23}
    # In testa alle notifiche: `add` su `/list/0` è un posto, non un `index`.
    applica_toppa(documento, {"op": "add", "path": f"/centrals/{UID}/data/5/list/0", "value": notifica})
    assert [n["name"] for n in centrale["data"][0]["list"]] == ["Inibizione", "vecchia"]
    # E fra quelle della voce che l'ha data: lì il numero è un posto.
    applica_toppa(
        documento, {"op": "add", "path": f"/centrals/{UID}/data/2/list/23/notifications/0", "value": notifica}
    )
    assert centrale["data"][1]["list"][0]["notifications"] == [notifica]
    applica_toppa(documento, {"op": "replace", "path": f"/centrals/{UID}/data/5/unvisited", "value": "8"})
    assert centrale["data"][0]["unvisited"] == "8"
    applica_toppa(documento, {"op": "remove", "path": f"/centrals/{UID}/data/2/list/23/notifications/0"})
    assert centrale["data"][1]["list"][0]["notifications"] == []
    applica_toppa(documento, {"op": "add", "path": f"/centrals/{UID}/data/2/list/23/notifications/-", "value": 1})
    assert centrale["data"][1]["list"][0]["notifications"] == [1]
    applica_toppa(documento, {"op": "remove", "path": f"/centrals/{UID}/data/2/list/19"})
    assert [z["index"] for z in centrale["data"][1]["list"]] == [23]
    applica_toppa(documento, {"op": "add", "path": f"/centrals/{UID}/realName", "value": "Casa"})
    assert centrale["realName"] == "Casa"


@pytest.mark.parametrize(
    "toppa",
    [
        {"op": "replace", "path": f"/centrals/{UID}/data/2/list/99/states", "value": {}},
        {"op": "replace", "path": f"/centrals/{UID}/data/9/list/19/states", "value": {}},
        {"op": "replace", "path": f"/centrals/{'F' * 32}/realName", "value": "x"},
        {"op": "replace", "path": f"/centrals/{UID}/nonce", "value": 1},
        {"op": "remove", "path": f"/centrals/{UID}/nonce"},
        {"op": "remove", "path": f"/centrals/{UID}/data/2/list/23/notifications/0"},
        {"op": "add", "path": f"/centrals/{UID}/data/2/list/23/notifications/5", "value": 1},
        {"op": "add", "path": f"/centrals/{UID}/data/2/list/23/name/x", "value": 1},
        # Un posto si conta da capo: «-1» non è l'ultimo.
        {"op": "replace", "path": f"/centrals/{UID}/data/5/list/-1/name", "value": "x"},
        {"op": "remove", "path": f"/centrals/{UID}/data/5/list/-1"},
        {"op": "move", "path": f"/centrals/{UID}/realName", "from": "/x"},
        {"op": "replace", "path": "centrals", "value": {}},
        {"op": "replace", "value": {}},
        "replace",
    ],
)
def test_una_toppa_che_non_combacia(toppa) -> None:
    documento = _documento()
    with pytest.raises(NonCombacia):
        applica_toppa(documento, toppa)
    assert documento == _documento()


def test_il_quadro_da_un_documento_come_quello_vero() -> None:
    """Le forme che la documentazione del riferimento descrive, tutte insieme."""
    zona_vecchia = voce(ZONE, 60, "Finestra cucina", accesa=True)
    # Le risposte più vecchie scrivono in `filters` anche le aree e i gruppi della zona.
    zona_vecchia["filters"] = ["2.60", "1.0", "0.0"]
    zona_muta = voce(ZONE, 7, "Senza stati", accesa=True)
    zona_muta["states"] = None
    sistema = [voce(SISTEMA, n, f"Voce {n}") for n in (1, 2, 10, 42)]
    sistema[2]["states"]["anomaly"] = 1  # la rete mobile
    centrale = {
        "realName": "Casa",
        "statusID": 1,
        "status": "working K8/1.77",
        "data": [
            "rotta",
            {"index": 4, "name": "STATO SISTEMA", "list": sistema},
            {"index": 2, "name": "INGRESSI", "list": [zona_vecchia, zona_muta, "rotta", {"index": "x"}]},
            {
                "index": 1,
                "name": "AREE",
                "list": [voce(AREE, 0, "Casa", accesa=True), voce(AREE, 1, "Garage", figli=1 << 60)],
            },
            {"index": 0, "name": "GRUPPI", "list": [voce(GRUPPI, 0, "Tutto", figli=0b11)]},
        ],
    }
    visto = quadro(centrale)
    assert (visto.modello, visto.firmware) == ("K8", "1.77")
    assert [(a.id, a.nome, a.stato, a.inseribile) for a in visto.aree] == [
        ("1.0", "Casa", StatoArea.FUORI, None),
        ("1.1", "Garage", StatoArea.DISINSERITA, True),
    ]
    # La zona 60 è del garage per la maschera e di casa per i filtri.
    assert [(z.id, z.numero, z.aree) for z in visto.zone] == [("60", 61, ("1.0", "1.1"))]
    # Solo le voci che si conoscono: la 42 non dice niente.
    assert visto.guasti == {"batteria": False, "rete": False, "guasto": True}
    assert quadro({"status": "working X412/3.73"}) == Quadro(aree=(), zone=(), modello="X412", firmware="3.73")
