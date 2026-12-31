"""La marca Hikvision da sola, contro la centrale finta: senza Home Assistant."""

from __future__ import annotations

import hashlib

import aiohttp
import pytest

from custom_components.gdahome_antifurto.marche.hikvision import Hikvision, impronta
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreComando,
    ErroreConnessione,
    StatoArea,
    ZoneAperte,
)

from .centrale_hikvision import MODELLO, PASSWORD, UTENTE, VERSIONE, CentraleHikvisionFinta


def _dati(finta: CentraleHikvisionFinta, **altri) -> dict:
    return {"host": "127.0.0.1", "port": finta.porta, "utente": UTENTE, "password": PASSWORD, **altri}


@pytest.fixture
async def marca(hikvision: CentraleHikvisionFinta):
    async with aiohttp.ClientSession() as sessione:
        yield Hikvision(_dati(hikvision), sessione)


async def test_legge_aree_e_zone(marca: Hikvision, hikvision: CentraleHikvisionFinta) -> None:
    hikvision.apri(1)
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == (MODELLO, VERSIONE)
    assert [(a.id, a.nome, a.stato, a.modi) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA, ("fuori", "casa"))
    ]
    # Il posto di zona senza rivelatore non c'è; i numeri sono quelli dell'app, da uno.
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.aree) for z in quadro.zone] == [
        ("0", 1, "Porta ingresso", False, False, ("1",)),
        ("1", 2, "Finestra cucina", True, False, ("1",)),
        ("2", 3, "IR soggiorno", False, False, ("1",)),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]


async def test_un_rivelatore_senza_magnete_si_apre_quando_scatta(
    marca: Hikvision, hikvision: CentraleHikvisionFinta
) -> None:
    hikvision.apri(2)
    assert [z.nome for z in (await marca.leggi()).aperte()] == ["IR soggiorno"]
    hikvision.zone[2].update(tamperEvident=True, alarm=True)
    zona = (await marca.leggi()).zone[2]
    assert (zona.sabotaggio, zona.allarme) == (True, True)


@pytest.mark.parametrize(
    ("modo", "via", "stato"),
    [("fuori", "away", StatoArea.FUORI), ("casa", "stay", StatoArea.CASA)],
)
async def test_inserisce_e_disinserisce(marca: Hikvision, hikvision: CentraleHikvisionFinta, modo, via, stato) -> None:
    area = (await marca.leggi()).aree[0].id
    await marca.inserisci(area, modo, None)
    assert hikvision.comandi[-1] == ("arm/1", via)
    assert (await marca.leggi()).aree[0].stato is stato
    await marca.disinserisci(area, None)
    assert hikvision.comandi[-1] == ("disarm/1", "")
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_la_notte_questa_centrale_non_ce_l_ha(marca: Hikvision, hikvision: CentraleHikvisionFinta) -> None:
    area = (await marca.leggi()).aree[0].id
    with pytest.raises(ErroreComando):
        await marca.inserisci(area, "notte", None)
    assert hikvision.comandi == []


async def test_gli_stati_che_la_centrale_dice(marca: Hikvision, hikvision: CentraleHikvisionFinta) -> None:
    hikvision.aree[0]["arming"] = "arming"
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_USCITA
    # Un modo che non è né totale né «in casa»: inserita su misura.
    hikvision.aree[0]["arming"] = "vacation"
    assert (await marca.leggi()).aree[0].stato is StatoArea.PARZIALE
    hikvision.aree[0].update(arming="away", alarm=True)
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME


async def test_due_aree_e_una_spenta(marca: Hikvision, hikvision: CentraleHikvisionFinta) -> None:
    hikvision.aggiungi_area("Garage")
    hikvision.aggiungi_area("")["enabled"] = False
    hikvision.zone[2].update(subSystemNo=2, linkageSubSystem=[2])
    quadro = await marca.leggi()
    assert [(a.id, a.nome) for a in quadro.aree] == [("1", "Casa"), ("2", "Garage")]
    assert quadro.zone[2].aree == ("2",)
    await marca.inserisci("2", "fuori", None)
    assert hikvision.comandi[-1] == ("arm/2", "away")
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.FUORI]


async def test_il_no_della_centrale_con_una_zona_aperta(marca: Hikvision, hikvision: CentraleHikvisionFinta) -> None:
    hikvision.apri(1)
    area = (await marca.leggi()).aree[0].id
    hikvision.rifiuta = "armFailed"
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci(area, "fuori", None)
    assert no.value.zone == ["1"]
    # Senza niente di aperto, il no si dice con le parole della centrale.
    hikvision.apri(1, False)
    await marca.leggi()
    with pytest.raises(ErroreComando, match="armFailed") as altro:
        await marca.inserisci(area, "fuori", None)
    assert not isinstance(altro.value, ZoneAperte)


async def test_esclude_e_riprende_una_zona(marca: Hikvision, hikvision: CentraleHikvisionFinta) -> None:
    hikvision.apri(1)
    await marca.leggi()
    await marca.escludi("1", True, None)
    assert hikvision.comandi[-1] == ("bypass/1", "")
    quadro = await marca.leggi()
    assert quadro.zone[1].esclusa is True
    assert quadro.aperte() == ()
    await marca.escludi("1", False, None)
    assert hikvision.comandi[-1] == ("Recoverbypass/1", "")
    assert (await marca.leggi()).zone[1].esclusa is False
    with pytest.raises(ErroreComando):
        await marca.escludi("9", True, None)


@pytest.mark.parametrize("maniera", ["2", "1", "0"])
async def test_l_impronta_della_password_in_ogni_maniera(hikvision: CentraleHikvisionFinta, maniera: str) -> None:
    hikvision.maniera = maniera
    async with aiohttp.ClientSession() as sessione:
        quadro = await Hikvision(_dati(hikvision), sessione).leggi()
    assert len(quadro.zone) == 3
    assert hikvision.accessi == 1


def test_l_impronta_e_quella_dei_conti_fatti_a_mano() -> None:
    def sha(testo: str) -> str:
        return hashlib.sha256(testo.encode()).hexdigest()

    sfida = {"challenge": "c", "salt": "s", "salt2": "t", "iterations": 3, "isIrreversible": True}
    # Con due sali: tre impronte, e poi una in più per arrivare a tre giri.
    assert impronta("u", "p", sfida) == sha(sha(sha("ut" + sha("usp")) + "c"))
    # Con la sessione «2» il secondo sale non entra.
    assert impronta("u", "p", {**sfida, "sessionIDVersion": "2"}) == sha(sha(sha("usp") + "c"))
    # Reversibile: l'impronta della password con la sfida in coda, ripetuta.
    assert impronta("u", "p", {**sfida, "isIrreversible": False}) == sha(sha(sha("p") + "c"))


async def test_la_sessione_si_tiene_e_si_riprende(marca: Hikvision, hikvision: CentraleHikvisionFinta) -> None:
    await marca.leggi()
    await marca.leggi()
    assert hikvision.accessi == 1
    # La centrale la dimentica (si è riavviata, o è scaduta): si rientra, una volta.
    hikvision.scade()
    await marca.leggi()
    assert hikvision.accessi == 2
    # Anche in mezzo a un comando.
    hikvision.scade()
    await marca.inserisci("1", "fuori", None)
    assert hikvision.accessi == 3
    assert hikvision.aree[0]["arming"] == "away"
    # Chiudendo si lascia libera la sessione.
    await marca.chiudi()
    assert hikvision.sessioni == set()


async def test_la_centrale_che_ridice_la_sessione_senza_biscotto(hikvision: CentraleHikvisionFinta) -> None:
    hikvision.senza_biscotto = True
    async with aiohttp.ClientSession() as sessione:
        assert len((await Hikvision(_dati(hikvision), sessione).leggi()).aree) == 1


async def test_le_credenziali_sbagliate_il_blocco_e_la_centrale_che_non_c_e(
    hikvision: CentraleHikvisionFinta,
) -> None:
    async with aiohttp.ClientSession() as sessione:
        with pytest.raises(ErroreAccesso, match="utente o password"):
            await Hikvision(_dati(hikvision, password="sbagliata"), sessione).leggi()
        with pytest.raises(ErroreAccesso):
            await Hikvision(_dati(hikvision, utente="nessuno"), sessione).leggi()
        hikvision.bloccata = True
        with pytest.raises(ErroreAccesso, match="bloccato"):
            await Hikvision(_dati(hikvision), sessione).leggi()
        porta = hikvision.porta
        await hikvision.ferma()
        with pytest.raises(ErroreConnessione):
            await Hikvision({**_dati(hikvision), "port": porta}, sessione).leggi()


async def test_ogni_richiesta_dice_a_che_titolo_entra(hikvision: CentraleHikvisionFinta) -> None:
    """Le versioni nuove, senza `X-Userlevel`, non fanno entrare."""
    hikvision.vuole_titolo = True
    async with aiohttp.ClientSession() as sessione:
        marca = Hikvision(_dati(hikvision), sessione)
        await marca.leggi()
        await marca.inserisci("1", "fuori", None)
        await marca.escludi("0", True, None)
        await marca.chiudi()
    assert hikvision.comandi == [("arm/1", "away"), ("bypass/0", "")]
    assert hikvision.senza_titolo == []


async def test_una_ibrida_con_le_zone_filate(marca: Hikvision, hikvision: CentraleHikvisionFinta) -> None:
    """AX Hybrid PRO: le zone filate non hanno il magnete, si aprono con «trigger»."""
    hikvision.modello = "DS-PHA64-LP"
    filata = hikvision.filata("Contatto garage")
    quadro = await marca.leggi()
    assert quadro.modello == "DS-PHA64-LP"
    zona = quadro.zone[-1]
    assert (zona.id, zona.numero, zona.nome, zona.aperta, zona.aree) == ("4", 5, "Contatto garage", False, ("1",))
    filata["status"] = "trigger"
    assert [z.nome for z in (await marca.leggi()).aperte()] == ["Contatto garage"]
    # E con quella aperta il no della centrale all'inserimento è «zone aperte».
    hikvision.rifiuta = "armFailed"
    with pytest.raises(ZoneAperte) as errore:
        await marca.inserisci("1", "fuori", None)
    assert errore.value.zone == ["4"]


def test_sulla_porta_443_si_parla_cifrato() -> None:
    dati = {"host": "192.0.2.50", "utente": UTENTE, "password": PASSWORD}
    assert Hikvision({**dati, "port": 443})._base == "https://192.0.2.50:443"
    assert Hikvision({**dati, "port": 80})._base == "http://192.0.2.50:80"
    assert Hikvision(dati)._base == "http://192.0.2.50:80"


async def test_una_risposta_che_non_e_la_sua(marca: Hikvision, hikvision: CentraleHikvisionFinta) -> None:
    await marca.leggi()
    hikvision.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
