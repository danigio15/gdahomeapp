"""La marca Elmax da sola, contro la centrale finta: senza Home Assistant."""

from __future__ import annotations

import aiohttp
import pytest

from custom_components.gdahome_antifurto.const import CONF_CODICE, CONF_SSL
from custom_components.gdahome_antifurto.marche.elmax import Elmax, _scadenza
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    StatoArea,
    ZoneAperte,
)

from .centrale_elmax import MODELLO, PIN, RELEASE, CentraleElmaxFinta, _gettone


def _dati(finta: CentraleElmaxFinta, **altri) -> dict:
    return {"host": "127.0.0.1", "port": finta.porta, CONF_SSL: False, CONF_CODICE: PIN, **altri}


@pytest.fixture
async def marca(elmax: CentraleElmaxFinta):
    async with aiohttp.ClientSession() as sessione:
        yield Elmax(_dati(elmax), sessione)


async def test_legge_aree_e_zone(marca: Elmax, elmax: CentraleElmaxFinta) -> None:
    elmax.apri(1)
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == (MODELLO, RELEASE)
    assert [(a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("Casa", StatoArea.DISINSERITA, ("fuori", "casa", "notte"), False)
    ]
    # La zona che la centrale non mostra non c'è.
    assert [(z.numero, z.nome, z.aperta, z.esclusa) for z in quadro.zone] == [
        (0, "Porta ingresso", False, False),
        (1, "Finestra cucina", True, False),
        (2, "IR soggiorno", False, False),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]


@pytest.mark.parametrize(
    ("modo", "comando", "stato"),
    [("fuori", 4, StatoArea.FUORI), ("casa", 1, StatoArea.CASA), ("notte", 2, StatoArea.NOTTE)],
)
async def test_inserisce_e_disinserisce(marca: Elmax, elmax: CentraleElmaxFinta, modo, comando, stato) -> None:
    quadro = await marca.leggi()
    area = quadro.aree[0].id
    await marca.inserisci(area, modo, PIN)
    assert elmax.comandi[-1] == (area, comando, {"code": PIN})
    assert (await marca.leggi()).aree[0].stato is stato
    await marca.disinserisci(area, PIN)
    assert elmax.comandi[-1] == (area, 0, {"code": PIN})
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_i_parziali_insieme_sono_su_misura_e_l_allarme_vince(marca: Elmax, elmax: CentraleElmaxFinta) -> None:
    elmax.aree[0]["stato"] = 3
    assert (await marca.leggi()).aree[0].stato is StatoArea.PARZIALE
    elmax.aree[0]["statoSessione"] = 3
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME


async def test_un_area_offre_solo_i_modi_che_dichiara(marca: Elmax, elmax: CentraleElmaxFinta) -> None:
    elmax.aree[0]["statiDisponibili"] = [0, 4]
    quadro = await marca.leggi()
    assert quadro.aree[0].modi == ("fuori",)
    with pytest.raises(ErroreComando):
        await marca.inserisci(quadro.aree[0].id, "notte", PIN)
    assert elmax.comandi == []


async def test_con_una_zona_aperta_non_inserisce_e_non_bussa(marca: Elmax, elmax: CentraleElmaxFinta) -> None:
    elmax.apri(2)
    quadro = await marca.leggi()
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci(quadro.aree[0].id, "fuori", PIN)
    assert no.value.zone is None
    assert elmax.comandi == []


async def test_il_codice_sbagliato_del_comando(marca: Elmax, elmax: CentraleElmaxFinta) -> None:
    quadro = await marca.leggi()
    with pytest.raises(ErroreCodice):
        await marca.inserisci(quadro.aree[0].id, "fuori", "000000")


async def test_il_pin_sbagliato_e_la_centrale_che_non_c_e(elmax: CentraleElmaxFinta) -> None:
    async with aiohttp.ClientSession() as sessione:
        with pytest.raises(ErroreAccesso):
            await Elmax(_dati(elmax, **{CONF_CODICE: "111111"}), sessione).leggi()
        porta = elmax.porta
        await elmax.ferma()
        with pytest.raises(ErroreConnessione):
            await Elmax({"host": "127.0.0.1", "port": porta, CONF_SSL: False, CONF_CODICE: PIN}, sessione).leggi()


async def test_una_risposta_che_non_e_la_sua(marca: Elmax, elmax: CentraleElmaxFinta) -> None:
    elmax.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()


async def test_occupata_riprova_e_poi_lo_dice(marca: Elmax, elmax: CentraleElmaxFinta) -> None:
    quadro = await marca.leggi()
    area = quadro.aree[0].id
    elmax.occupata = 2
    await marca.inserisci(area, "fuori", PIN)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    elmax.occupata = 10
    with pytest.raises(ErroreOccupata):
        await marca.disinserisci(area, PIN)


async def test_il_gettone_si_tiene_e_si_rinnova(marca: Elmax, elmax: CentraleElmaxFinta) -> None:
    await marca.leggi()
    await marca.leggi()
    assert elmax.accessi == 1
    # La centrale lo dimentica (si è riavviata): si rientra, una volta.
    elmax.gettoni.clear()
    await marca.leggi()
    assert elmax.accessi == 2
    # Un gettone che sta per scadere: si rientra prima di chiedere, senza
    # aspettare che la centrale dica di no.
    elmax.durata_gettone = 10
    elmax.gettoni.clear()
    await marca.leggi()
    assert elmax.accessi == 3
    await marca.leggi()
    assert elmax.accessi == 4


def test_la_scadenza_del_gettone() -> None:
    assert _scadenza(_gettone(100)) > 0
    assert _scadenza("non-un-gettone") == 0
    assert _scadenza("a.b.c") == 0
