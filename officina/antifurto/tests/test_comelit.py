"""La marca Comelit da sola, contro la centrale finta: senza Home Assistant."""

from __future__ import annotations

from collections.abc import AsyncGenerator, Generator
from unittest.mock import patch

import aiohttp
import pytest

from custom_components.gdahome_antifurto.const import CONF_CODICE
from custom_components.gdahome_antifurto.marche import comelit as modulo
from custom_components.gdahome_antifurto.marche.comelit import CONF_PIN_HUB, Comelit, _parole, _quadro, _testo
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    StatoArea,
    ZoneAperte,
)

from .centrale_comelit import PIN, PIN_HUB, CentraleComelitFinta, collega, dati_di_prova


@pytest.fixture(autouse=True)
def senza_respiri() -> Generator[None]:
    """Le pause che la centrale vera vuole tra una pagina e l'altra, qui no."""
    with collega(None):
        yield


@pytest.fixture
async def accendi(socket_enabled: None) -> AsyncGenerator:
    """Accende una centrale finta, fatta come si vuole, e alla fine la spegne."""
    accese: list[CentraleComelitFinta] = []

    async def _accendi(**come) -> CentraleComelitFinta:
        finta = CentraleComelitFinta(**come)
        await finta.avvia()
        accese.append(finta)
        return finta

    yield _accendi
    for finta in accese:
        await finta.ferma()


@pytest.fixture
async def comelit(accendi) -> CentraleComelitFinta:
    return await accendi()


@pytest.fixture
async def sessione() -> AsyncGenerator[aiohttp.ClientSession]:
    async with aiohttp.ClientSession() as sessione:
        yield sessione


@pytest.fixture
def marca(comelit: CentraleComelitFinta, sessione: aiohttp.ClientSession) -> Comelit:
    return Comelit(dati_di_prova(comelit), sessione)


# --- Le letture ----------------------------------------------------------------


async def test_legge_aree_e_zone(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    comelit.apri(2)
    comelit.zone[4]["stato"] = 0x0080
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == ("VEDO", "")
    # Dei suoi otto posti la centrale ne usa uno: gli altri non ci sono.
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("0", "Casa", StatoArea.DISINSERITA, ("fuori", "casa", "notte"), None)
    ]
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.aree) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", False, False, ("0",)),
        ("2", 2, "Finestra cucina", True, False, ("0",)),
        ("4", 4, "IR soggiorno", False, True, ("0",)),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    assert quadro.guasti == {"sabotaggio": False, "guasto": False}


async def test_come_sta_un_area(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    area = comelit.aree[0]
    for inserita, stato in ((1, StatoArea.CASA), (2, StatoArea.PARZIALE), (3, StatoArea.NOTTE), (4, StatoArea.FUORI)):
        area["armed"] = inserita
        assert (await marca.leggi()).aree[0].stato is stato
    # Il tempo d'uscita e quello d'ingresso si vedono, e l'allarme vince su tutto.
    area["out_time"] = 1
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_USCITA
    area["in_time"] = 1
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_INGRESSO
    area["alarm"] = 1
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME


async def test_quello_che_la_centrale_dice_di_se_e_delle_zone(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    comelit.aree[0]["anomaly"] = 1
    assert (await marca.leggi()).guasti == {"sabotaggio": False, "guasto": True}
    comelit.aree[0]["anomaly"] = 0
    comelit.zone[1]["stato"] = 0x0008  # sabotata
    comelit.zone[2]["stato"] = 0x0023  # aperta, in allarme, inserita
    comelit.zone[4]["stato"] = 0x0101  # aperta ma isolata
    quadro = await marca.leggi()
    assert quadro.guasti == {"sabotaggio": True, "guasto": False}
    assert [(z.nome, z.aperta, z.esclusa, z.allarme, z.sabotaggio) for z in quadro.zone] == [
        ("Porta ingresso", False, False, False, True),
        ("Finestra cucina", True, False, True, False),
        ("IR soggiorno", True, True, False, False),
    ]
    # Una zona che la centrale adesso non sente non c'è: non si dice «chiusa» a caso.
    comelit.zone[4]["stato"] = 0x0200
    assert [z.nome for z in (await marca.leggi()).zone] == ["Porta ingresso", "Finestra cucina"]


async def test_un_area_offre_solo_i_parziali_che_dichiara(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    garage = comelit.aggiungi_area("Garage")
    comelit.zone[4]["in_area"] = 1 << garage
    comelit.zone[2]["in_area"] = 0b11
    quadro = await marca.leggi()
    assert [(a.id, a.nome, a.modi) for a in quadro.aree] == [
        ("0", "Casa", ("fuori", "casa", "notte")),
        ("1", "Garage", ("fuori",)),
    ]
    assert [z.aree for z in quadro.zone] == [("0",), ("0", "1"), ("1",)]
    with pytest.raises(ErroreComando):
        await marca.inserisci("1", "notte", PIN)
    assert comelit.comandi == []
    # Ogni area si comanda col suo numero.
    await marca.inserisci("1", "fuori", PIN)
    assert comelit.comandi == [("GET", "tot", 1, 0)]
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.FUORI]


async def test_i_nomi_in_latin_1(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    comelit.latin1 = True
    comelit.zone[2]["nome"] = "Finestra caffè"
    assert [z.nome for z in (await marca.leggi()).zone][1] == "Finestra caffè"
    assert _testo("caffè".encode()) == _testo("caffè".encode("iso-8859-1")) == "caffè"


# --- I comandi -----------------------------------------------------------------


@pytest.mark.parametrize("firmware_nuovo", [False, True])
@pytest.mark.parametrize(
    ("modo", "azione", "stato"),
    [("fuori", "tot", StatoArea.FUORI), ("casa", "p1", StatoArea.CASA), ("notte", "p12", StatoArea.NOTTE)],
)
async def test_inserisce_e_disinserisce(accendi, sessione, firmware_nuovo: bool, modo: str, azione: str, stato) -> None:
    finta = await accendi(firmware_nuovo=firmware_nuovo)
    marca = Comelit(dati_di_prova(finta), sessione)
    metodo = "POST" if firmware_nuovo else "GET"
    area = (await marca.leggi()).aree[0].id
    await marca.inserisci(area, modo, PIN)
    assert finta.comandi == [(metodo, azione, 0, 0)]
    assert (await marca.leggi()).aree[0].stato is stato
    await marca.disinserisci(area, PIN)
    assert finta.comandi[-1] == (metodo, "dis", 0, 0)
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_il_comando_sul_filo_col_firmware_di_prima(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    await marca.inserisci("0", "fuori", PIN)
    percorso, domanda = comelit.moduli[-1]
    # Il segno del tempo c'è, ed è l'ora in millesimi.
    assert int(domanda.pop("_")) > 1_600_000_000_000
    assert (percorso, domanda) == ("/action.cgi", {"vedo": "1", "tot": "0", "force": "0"})
    assert comelit.moduli[0] == ("/login.cgi", {"code": PIN})


async def test_il_comando_sul_filo_col_firmware_nuovo(accendi, sessione) -> None:
    finta = await accendi(firmware_nuovo=True)
    marca = Comelit(dati_di_prova(finta), sessione)
    await marca.inserisci("0", "casa", PIN)
    assert finta.moduli[-1] == (
        "/action.cgi",
        {"forced": "0", "vedo_param": "1", "type_param": "p1", "area_param": "0"},
    )
    # Che firmware sia lo si chiede una volta, dopo l'accesso.
    assert finta.richieste.count(("GET", "/index.shtml")) == 1


async def test_con_una_zona_aperta_non_inserisce_e_dice_quale(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    comelit.apri(2)
    await marca.leggi()
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("0", "fuori", PIN)
    assert no.value.zone == ["2"]
    # Il comando è partito, senza forzare: è la centrale che non ha inserito.
    assert comelit.comandi == [("GET", "tot", 0, 0)]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # Una zona aperta ma esclusa non ferma niente.
    comelit.zone[2]["stato"] |= 0x0080
    await marca.inserisci("0", "fuori", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_le_zone_aperte_di_un_altra_area_non_c_entrano(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    garage = comelit.aggiungi_area("Garage")
    comelit.zone[4]["in_area"] = 1 << garage
    comelit.apri(4)
    comelit.apri(1)
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("0", "fuori", PIN)
    assert no.value.zone == ["1"]


async def test_un_no_senza_zone_aperte_e_un_no_e_basta(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    comelit.sorda = True
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci("0", "fuori", PIN)
    assert not isinstance(no.value, ZoneAperte)
    comelit.aree[0]["armed"] = 4
    with pytest.raises(ErroreComando):
        await marca.disinserisci("0", PIN)
    # Ha guardato tante volte quante deve, prima di arrendersi.
    assert comelit.richieste.count(("GET", "/user/area_stat.json")) >= 2 * modulo.CONTROLLI_DOPO_COMANDO


async def test_il_tempo_d_uscita_e_un_inserimento_riuscito(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    comelit.tempo_uscita = True
    await marca.inserisci("0", "fuori", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_USCITA


async def test_il_codice_sbagliato_del_comando(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    await marca.leggi()
    with pytest.raises(ErroreCodice):
        await marca.inserisci("0", "fuori", "000000")
    comelit.aree[0]["armed"] = 4
    with pytest.raises(ErroreCodice):
        await marca.disinserisci("0", "000000")
    # Il confronto si fa qui: alla centrale non è arrivato niente.
    assert comelit.comandi == []
    # Senza codice comanda chi è entrato col PIN, come fa la centrale.
    await marca.disinserisci("0", None)
    assert comelit.comandi == [("GET", "dis", 0, 0)]


@pytest.mark.parametrize("area", ["cucina", "5", "32"])
async def test_un_area_che_la_centrale_non_ha(marca: Comelit, comelit: CentraleComelitFinta, area: str) -> None:
    # Nemmeno il 32, che per la centrale vuol dire «tutte»: qui si comanda un'area alla volta.
    with pytest.raises(ErroreComando):
        await marca.disinserisci(area, PIN)
    with pytest.raises(ErroreComando):
        await marca.inserisci(area, "fuori", PIN)
    assert comelit.comandi == []


# --- L'accesso e la sessione ---------------------------------------------------


async def test_il_pin_sbagliato_e_la_centrale_che_non_c_e(comelit: CentraleComelitFinta, sessione) -> None:
    with pytest.raises(ErroreAccesso):
        await Comelit({**dati_di_prova(comelit), CONF_CODICE: "111111"}, sessione).leggi()
    dati = dati_di_prova(comelit)
    await comelit.ferma()
    with pytest.raises(ErroreConnessione):
        await Comelit(dati, sessione).leggi()


async def test_una_risposta_che_non_e_la_sua(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    await marca.leggi()
    comelit.spezzata = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    comelit.spezzata = False
    comelit.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.inserisci("0", "fuori", PIN)
    # Anche all'accesso.
    comelit.scorda_le_sessioni()
    await marca.chiudi()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()


async def test_una_pagina_a_cui_manca_un_pezzo(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    comelit._zone_stat = lambda: {"status": "00zz"}
    with pytest.raises(ErroreConnessione):
        await marca.leggi()


async def test_la_centrale_che_non_risponde_in_tempo(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    await marca.leggi()
    comelit.lenta = 0.5
    with patch.object(modulo, "TEMPO_MASSIMO", 0.05):
        with pytest.raises(ErroreConnessione):
            await marca.leggi()
        with pytest.raises(ErroreConnessione):
            await marca.disinserisci("0", PIN)


async def test_la_sessione_si_tiene_e_si_riapre(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    await marca.leggi()
    await marca.leggi()
    assert comelit.accessi == ["code"]
    # I nomi si chiedono una volta sola, gli stati ogni volta.
    assert comelit.richieste.count(("GET", "/user/area_desc.json")) == 1
    assert comelit.richieste.count(("GET", "/user/zone_desc.json")) == 1
    assert comelit.richieste.count(("GET", "/user/zone_stat.json")) == 2
    # La centrale la dimentica (è scaduta, si è riavviata): si rientra, una volta.
    comelit.scorda_le_sessioni()
    await marca.leggi()
    assert comelit.accessi == ["code", "code"]
    # Anche quando scade proprio prima di un comando.
    comelit.scorda_le_sessioni()
    await marca.inserisci("0", "fuori", PIN)
    assert comelit.accessi == ["code", "code", "code"]
    assert comelit.aree[0]["armed"] == 4


async def test_chiudendo_si_lascia_libera_la_centrale(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    # Senza essere mai entrati non c'è niente da lasciare.
    await marca.chiudi()
    assert comelit.uscite == 0
    await marca.leggi()
    assert len(comelit.sessioni) == 1
    await marca.chiudi()
    assert (comelit.uscite, comelit.sessioni) == (1, {})
    assert comelit.moduli[-1] == ("/login.cgi", {"logout": "1"})
    # E dopo si rientra come la prima volta.
    await marca.leggi()
    assert comelit.accessi == ["code", "code"]
    # Una centrale che non c'è più non impedisce di chiudere.
    await comelit.ferma()
    await marca.chiudi()


async def test_una_sessione_che_non_regge_non_e_un_pin_sbagliato(marca: Comelit, comelit: CentraleComelitFinta) -> None:
    comelit._dentro = lambda richiesta: False
    with pytest.raises(ErroreConnessione) as no:
        await marca.leggi()
    assert not isinstance(no.value, ErroreAccesso)
    assert comelit.accessi == ["code", "code"]


# --- Attraverso l'hub ----------------------------------------------------------


async def test_attraverso_l_hub(accendi, sessione) -> None:
    finta = await accendi(hub=True)
    dati = dati_di_prova(finta)
    assert dati[CONF_PIN_HUB] == PIN_HUB
    marca = Comelit(dati, sessione)
    quadro = await marca.leggi()
    assert [a.nome for a in quadro.aree] == ["Casa"]
    assert [z.nome for z in quadro.zone] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]
    # Prima nell'hub, poi nell'allarme, ognuno col suo PIN.
    assert finta.moduli[:2] == [("/login.cgi", {"dom": PIN_HUB}), ("/login.cgi", {"alm": PIN})]
    assert ("GET", "/user/vedo_zone_stat.json") in finta.richieste
    await marca.inserisci("0", "fuori", PIN)
    percorso, domanda = finta.moduli[-1]
    assert (percorso, {k: v for k, v in domanda.items() if k != "_"}) == (
        "/user/action.cgi",
        {"vedo": "1", "tot": "0", "force": "0"},
    )
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await marca.disinserisci("0", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # Scaduta la sessione si rifà tutta la strada.
    finta.scorda_le_sessioni()
    await marca.leggi()
    assert finta.accessi == ["dom", "alm", "dom", "alm"]


async def test_l_hub_con_lo_stesso_pin_apre_anche_l_allarme(accendi, sessione) -> None:
    finta = await accendi(hub=True)
    finta.pin_hub = PIN
    marca = Comelit(dati_di_prova(finta), sessione)
    assert [a.nome for a in (await marca.leggi()).aree] == ["Casa"]
    assert finta.accessi == ["dom"]


async def test_i_pin_sbagliati_dell_hub(accendi, sessione) -> None:
    finta = await accendi(hub=True)
    with pytest.raises(ErroreAccesso):
        await Comelit({**dati_di_prova(finta), CONF_PIN_HUB: "111111"}, sessione).leggi()
    with pytest.raises(ErroreAccesso):
        await Comelit({**dati_di_prova(finta), CONF_CODICE: "111111"}, sessione).leggi()
    assert finta.accessi == ["dom"]


# --- Le pagine del riferimento -------------------------------------------------


def test_le_parole_di_stato_delle_zone() -> None:
    # Dalle pagine di prova di aiocomelit: non disponibile, inserita e a riposo,
    # aperta e inibita.
    assert _parole("0200,0020,8001") == [0x0200, 0x0020, 0x8001]
    assert _parole("0001, 0080,") == [1, 0x80, 0]


def test_le_pagine_di_una_centrale_inserita() -> None:
    """Le pagine di prova di `aiocomelit`, accorciate e coi nomi cambiati: una
    centrale inserita in totale, con un'anomalia e una zona aperta e inibita."""
    testa = {"logged": 1, "rt_stat": 9, "vedo_auth": [0, 1], "life": 1}
    aree_desc = {
        **testa,
        "present": [1, 1, 0, 0, 0, 0, 0, 0],
        "description": ["Casa", "Garage", "", "", "", "", "", ""],
        "p1_pres": [0, 0, 0, 0, 0, 0, 0, 0],
        "p2_pres": [0, 0, 0, 0, 0, 0, 0, 0],
    }
    aree_stat = {
        **testa,
        "zone_open": 1,
        "ready": [10, 10, 0, 0, 0, 0, 0, 0],
        "armed": [4, 4, 0, 0, 0, 0, 0, 0],
        "alarm": [0, 0, 0, 0, 0, 0, 0, 0],
        "alarm_memory": [0, 0, 0, 0, 0, 0, 0, 0],
        "sabotage": [0, 0, 0, 0, 0, 0, 0, 0],
        "anomaly": [1, 1, 0, 0, 0, 0, 0, 0],
        "in_time": [0, 0, 0, 0, 0, 0, 0, 0],
        "out_time": [0, 0, 0, 0, 0, 0, 0, 0],
    }
    zone_desc = {
        **testa,
        "life": 0,
        "present": "00101010",
        "in_area": [0, 0, 1, 0, 2, 0, 1, 0],
        "description": ["", "", "Porta ingresso", "", "IR soggiorno", "", "Finestra cucina", ""],
    }
    zone_stat = {**testa, "status": "0200,0200,0020,0200,0020,0200,8001,0200"}
    quadro = _quadro(aree_desc, zone_desc, aree_stat, zone_stat)
    assert [(a.id, a.nome, a.stato, a.modi) for a in quadro.aree] == [
        ("0", "Casa", StatoArea.FUORI, ("fuori",)),
        ("1", "Garage", StatoArea.FUORI, ("fuori",)),
    ]
    assert [(z.numero, z.nome, z.aperta, z.esclusa, z.aree) for z in quadro.zone] == [
        (2, "Porta ingresso", False, False, ("0",)),
        (4, "IR soggiorno", False, False, ("1",)),
        (6, "Finestra cucina", True, True, ("0",)),
    ]
    assert quadro.aperte() == ()
    assert quadro.guasti == {"sabotaggio": False, "guasto": True}
