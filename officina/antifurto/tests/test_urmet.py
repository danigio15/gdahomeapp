"""La marca Urmet da sola, contro la centrale finta: senza Home Assistant."""

from __future__ import annotations

from collections.abc import AsyncGenerator, Generator
import hashlib
from unittest.mock import patch

import aiohttp
from aiohttp import web
import pytest

from custom_components.gdahome_antifurto.const import CONF_CODICE
from custom_components.gdahome_antifurto.marche import urmet as modulo
from custom_components.gdahome_antifurto.marche.urmet import (
    CONF_PASSWORD,
    CONF_UTENTE,
    Urmet,
    _eventi,
    _impianto,
    _quadro,
    _sensato,
    impronta,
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

from .centrale_urmet import CODICE, MODELLO, PASSWORD, UTENTE, VERSIONE, CentraleUrmetFinta, collega, dati_di_prova


@pytest.fixture(autouse=True)
def senza_attese() -> Generator[None]:
    """I secondi che la centrale vera vuole dopo l'accesso e dopo un comando, qui no."""
    with collega(None):
        yield


@pytest.fixture
async def urmet(socket_enabled: None) -> AsyncGenerator[CentraleUrmetFinta]:
    """Una centrale Urmet finta in ascolto su 127.0.0.1, su una porta qualsiasi."""
    finta = CentraleUrmetFinta()
    await finta.avvia()
    yield finta
    await finta.ferma()


@pytest.fixture
async def sessione() -> AsyncGenerator[aiohttp.ClientSession]:
    async with aiohttp.ClientSession() as aperta:
        yield aperta


@pytest.fixture
def marca(urmet: CentraleUrmetFinta, sessione: aiohttp.ClientSession) -> Urmet:
    return Urmet(dati_di_prova(urmet), sessione)


def _percorsi(finta: CentraleUrmetFinta) -> list[str]:
    return [f"{metodo} {percorso}" for metodo, percorso, _ in finta.richieste]


def _mandati(finta: CentraleUrmetFinta, percorso: str) -> list[dict | None]:
    return [corpo for _, dove, corpo in finta.richieste if dove == percorso]


# --- Quello che passa sul filo -------------------------------------------------


def test_l_impronta_della_password() -> None:
    # Il vettore è quello delle prove del riferimento: md5(md5("password")).
    assert impronta("password") == "696d29e0940a4957748fe3fc9efd22a3"
    # E per un'altra strada: l'MD5 del testo esadecimale dell'MD5, non dei suoi byte.
    assert hashlib.md5(b"password").hexdigest() == "5f4dcc3b5aa765d61d8327deb882cf99"
    assert impronta("password") == hashlib.md5(b"5f4dcc3b5aa765d61d8327deb882cf99").hexdigest()
    assert impronta("") == hashlib.md5(b"d41d8cd98f00b204e9800998ecf8427e").hexdigest()
    assert impronta("perché") == hashlib.md5(hashlib.md5("perché".encode()).hexdigest().encode()).hexdigest()


async def test_una_lettura_entra_legge_ed_esce(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    await marca.leggi()
    assert _percorsi(urmet) == [
        "GET /sys/info.cgi",
        "POST /user/login.cgi",
        "GET /spweco/plantstructure.cgi",
        "GET /spweco/detailedstates.cgi",
        "GET /spweco/getfailures.cgi",
        "GET /spweco/getbreakings.cgi",
        "POST /user/logout.cgi",
    ]
    # La password non passa com'è, e il codice per leggere non serve.
    assert _mandati(urmet, "/user/login.cgi") == [{"user": UTENTE, "pwd": impronta(PASSWORD)}]
    assert urmet.codici_provati == []
    # La sessione è stata lasciata: l'app può entrare.
    assert (urmet.traccia, urmet.livello, urmet.uscite) == (None, -1, 1)
    # Chi è e com'è fatta la centrale lo si chiede una volta sola.
    urmet.richieste.clear()
    await marca.leggi()
    assert _percorsi(urmet) == [
        "POST /user/login.cgi",
        "GET /spweco/detailedstates.cgi",
        "GET /spweco/getfailures.cgi",
        "GET /spweco/getbreakings.cgi",
        "POST /user/logout.cgi",
    ]


async def test_il_biscotto_e_quello_che_da_l_accesso(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    prima = marca._traccia
    await marca._entra()
    # La finta risponde NAK a chi non porta il biscotto dato all'accesso.
    assert marca._traccia == urmet.traccia != prima
    assert await marca._leggi_voce("/spweco/getfailures.cgi") == []
    marca._traccia = prima
    with pytest.raises(ErroreOccupata):
        await marca._leggi_voce("/spweco/getfailures.cgi")


# --- Le letture ----------------------------------------------------------------


async def test_legge_aree_e_zone(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    urmet.apri(2)
    urmet.segni[3]["X"] = 1
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == (MODELLO, VERSIONE)
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA, ("fuori",), None)
    ]
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.allarme, z.aree) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", False, False, False, ("1",)),
        ("2", 2, "Finestra cucina", True, False, False, ("1",)),
        ("3", 3, "IR soggiorno", False, True, False, ("1",)),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    assert dict(quadro.guasti) == {"guasto": False}


async def test_un_anomalia_e_un_guasto(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    urmet.anomalie.append({"CODE": "Batteria bassa"})
    assert dict((await marca.leggi()).guasti) == {"guasto": True}


async def test_piu_aree_ognuna_coi_suoi_ingressi(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    garage = urmet.aggiungi_area("Garage", ("Basculante",))
    urmet.apri(4)
    quadro = await marca.leggi()
    assert [(a.id, a.nome) for a in quadro.aree] == [("1", "Casa"), (str(garage), "Garage")]
    assert quadro.zone[3].aree == (str(garage),)
    assert [z.nome for z in quadro.aperte(("1",))] == []
    assert [z.nome for z in quadro.aperte((str(garage),))] == ["Basculante"]
    # Si inserisce un'area sola: l'altra resta com'è.
    await marca.inserisci("1", "fuori", CODICE)
    assert _mandati(urmet, "/spweco/activate.cgi") == [{"zone": [1]}]
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.FUORI, StatoArea.DISINSERITA]


async def test_dopo_l_accesso_lo_stato_ci_mette_un_momento(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    # Due NAK mentre la pagina si allinea, poi una volta coi segni senza senso.
    urmet.allineamento = 2
    urmet.sporchi = 1
    urmet.apri(1)
    quadro = await marca.leggi()
    assert [z.aperta for z in quadro.zone] == [True, False, False]
    assert _percorsi(urmet).count("GET /spweco/detailedstates.cgi") == 4
    # Se non si allinea mai lo si dice, e si esce lo stesso.
    urmet.allineamento = 99
    with pytest.raises(ErroreOccupata):
        await Urmet(marca.dati, marca.sessione).leggi()
    assert urmet.traccia is None


def test_lo_stato_sensato_e_quello_no() -> None:
    assert _sensato({})
    assert _sensato({"activezone": [1], "sensorstate": [{"A": 0, "ID": 13, "O": 1, "X": 1}]})
    # I valori presi dal riferimento, come li ha dati una centrale vera.
    assert not _sensato({"sensorstate": [{"A": 1193383220, "ID": 13, "O": 857396, "X": 1}]})
    assert not _sensato({"sensorstate": [{"A": 0, "O": 1, "X": 0}]})
    assert not _sensato({"activezone": ["1"]})
    assert not _sensato({"activezone": 1})
    assert not _sensato([])


def test_l_impianto_e_il_quadro_dalle_risposte() -> None:
    impianto = _impianto(
        {
            "cfgzone": [{"NID": 1, "NAME": "Esterno"}, {"NID": 2, "NAME": " Perimetro "}, {"NID": 3, "NAME": ""}],
            "cfgsensor": [
                {"NID": 1, "NAME": "IR soggiorno", "PID": [2]},
                {"NID": 13, "NAME": "Finestra cucina", "PID": [2, 3, 9]},
                {"NID": 46, "NAME": "Porta ingresso", "PID": 3},
            ],
        }
    )
    assert impianto.aree == ((1, "Esterno"), (2, "Perimetro"), (3, ""))
    # Un'area che l'impianto non ha (la 9) non conta.
    assert [(i.numero, i.aree) for i in impianto.ingressi] == [(1, (2,)), (13, (2, 3)), (46, (3,))]
    assert impianto.dell_area(3) == {13, 46}
    # Lo stato ha la forma di quello catturato dal riferimento su una centrale vera.
    dettagli = {
        "activezone": [2, 1],
        "sensorstate": [
            {"A": 0, "ID": 1, "O": 0, "X": 1},
            {"A": 0, "ID": 13, "O": 1, "X": 0},
            {"A": 1, "ID": 46, "O": 0, "X": 0},
        ],
    }
    quadro = _quadro(impianto, dettagli, [], {})
    assert [a.stato for a in quadro.aree] == [StatoArea.FUORI, StatoArea.FUORI, StatoArea.DISINSERITA]
    assert [(z.aperta, z.esclusa, z.allarme) for z in quadro.zone] == [
        (False, True, False),
        (True, False, False),
        # La memoria d'allarme (`A`) da sola non è un allarme.
        (False, False, False),
    ]
    quadro = _quadro(impianto, dettagli, [], {2: frozenset({13})})
    assert [a.stato for a in quadro.aree] == [StatoArea.FUORI, StatoArea.ALLARME, StatoArea.DISINSERITA]
    assert [z.allarme for z in quadro.zone] == [False, True, False]
    with pytest.raises(KeyError):
        _impianto({"cfgsensor": []})


def test_gli_eventi_d_allarme_si_distinguono_per_ingresso_e_data() -> None:
    # La forma è quella catturata dal riferimento.
    data = {"DAY": 6, "HR": 12, "MIN": 21, "MT": 10, "SEC": 17, "YR": 26}
    evento = {"CAT": 2, "CODE": "Allarme intrusione", "DATE": data, "DT": 1, "ID": 46, "NAME": "Porta ingresso"}
    assert _eventi([evento, dict(evento)]) == {(46, 26, 10, 6, 12, 21, 17)}
    assert len(_eventi([evento, {**evento, "DATE": {**data, "SEC": 18}}, {**evento, "ID": 13}])) == 3
    # Quello che non ha un ingresso o una data non si conta, e non fa cadere niente.
    assert _eventi([{"ID": 46}, {"DATE": data}, "?", {"ID": "x", "DATE": data}]) == frozenset()
    assert _eventi(None) == frozenset()


# --- I comandi -------------------------------------------------------------------


async def test_inserisce_e_disinserisce(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    area = (await marca.leggi()).aree[0].id
    urmet.richieste.clear()
    await marca.inserisci(area, "fuori", CODICE)
    assert urmet.attive == {1}
    assert _percorsi(urmet) == [
        "POST /user/login.cgi",
        "POST /spweco/access.cgi",
        "GET /spweco/detailedstates.cgi",
        "POST /spweco/activate.cgi",
        "GET /spweco/detailedstates.cgi",
    ]
    assert _mandati(urmet, "/spweco/access.cgi") == [{"code": CODICE}]
    assert _mandati(urmet, "/spweco/activate.cgi") == [{"zone": [1]}]
    # La sessione resta aperta per la lettura che segue, che poi la chiude.
    assert urmet.livello == 4
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    assert (urmet.accessi, urmet.traccia) == (2, None)

    await marca.disinserisci(area, CODICE)
    assert _mandati(urmet, "/spweco/deactivate.cgi") == [{"zone": [1]}]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert urmet.accessi == 3


async def test_quello_che_c_e_gia_non_si_richiede(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    await marca.disinserisci("1", CODICE)
    urmet.attive = {1}
    await marca.inserisci("1", "fuori", CODICE)
    assert _mandati(urmet, "/spweco/activate.cgi") == []
    assert _mandati(urmet, "/spweco/deactivate.cgi") == []
    # Il codice però la centrale l'ha visto: uno sbagliato non passa nemmeno così.
    assert urmet.codici_provati == [CODICE]


@pytest.mark.parametrize("modo", ["casa", "notte", "vacanza"])
async def test_i_parziali_non_ci_sono_e_non_si_bussa(marca: Urmet, urmet: CentraleUrmetFinta, modo: str) -> None:
    with pytest.raises(ErroreComando):
        await marca.inserisci("1", modo, CODICE)
    assert urmet.richieste == []


@pytest.mark.parametrize("area", ["7", "soggiorno", ""])
async def test_un_area_che_non_c_e(marca: Urmet, urmet: CentraleUrmetFinta, area: str) -> None:
    with pytest.raises(ErroreComando):
        await marca.inserisci(area, "fuori", CODICE)
    with pytest.raises(ErroreComando):
        await marca.disinserisci(area, CODICE)
    assert _mandati(urmet, "/spweco/activate.cgi") == _mandati(urmet, "/spweco/deactivate.cgi") == []
    assert urmet.traccia is None


async def test_la_centrale_riporta_il_cambio_un_momento_dopo(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    urmet.ritardo = 3
    await marca.inserisci("1", "fuori", CODICE)
    assert _percorsi(urmet).count("GET /spweco/detailedstates.cgi") == 1 + 4
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    # Se non lo riporta mai, il sì della centrale non basta.
    urmet.ritardo = 99
    with pytest.raises(ErroreComando, match="ancora inserita"):
        await marca.disinserisci("1", CODICE)
    assert urmet.traccia is None


async def test_il_codice_sbagliato(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    with pytest.raises(ErroreCodice):
        await marca.inserisci("1", "fuori", "000000")
    with pytest.raises(ErroreCodice):
        await marca.escludi("2", True, "000000")
    assert urmet.codici_provati == ["000000", "000000"]
    assert _mandati(urmet, "/spweco/activate.cgi") == _mandati(urmet, "/spweco/exclude.cgi") == []
    # Dopo un no si esce: la sessione non resta presa.
    assert (urmet.attive, urmet.traccia, urmet.uscite) == (set(), None, 2)


async def test_senza_codice_in_memoria_vale_quello_scritto(
    urmet: CentraleUrmetFinta, sessione: aiohttp.ClientSession
) -> None:
    dati = dati_di_prova(urmet)
    del dati[CONF_CODICE]
    marca = Urmet(dati, sessione)
    await marca.apri()
    assert urmet.richieste == []
    with pytest.raises(ErroreCodice):
        await marca.inserisci("1", "fuori", None)
    assert urmet.richieste == []
    await marca.inserisci("1", "fuori", CODICE)
    # Nella stessa sessione, un altro codice la centrale lo deve vedere di nuovo.
    with pytest.raises(ErroreCodice):
        await marca.disinserisci("1", "000000")
    assert urmet.codici_provati == [CODICE, "000000"]
    assert (urmet.accessi, urmet.attive) == (1, {1})


async def test_con_una_zona_aperta_dice_quali(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    garage = urmet.aggiungi_area("Garage", ("Basculante",))
    urmet.apri(2)
    urmet.apri(3)
    urmet.segni[3]["X"] = 1
    urmet.apri(4)
    # La centrale dice di no: aperte e non isolate, di quell'area, c'è solo la 2.
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("1", "fuori", CODICE)
    assert no.value.zone == ["2"]
    assert (urmet.attive, urmet.traccia) == (set(), None)
    # La centrale dice di sì ma non inserisce: è lo stesso no.
    urmet.con_aperte = "tace"
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci(str(garage), "fuori", CODICE)
    assert no.value.zone == ["4"]
    assert (urmet.attive, urmet.traccia) == (set(), None)
    # Una centrale che con le zone aperte inserisce lo stesso: non la si ferma da qui.
    urmet.con_aperte = "inserisce"
    await marca.inserisci("1", "fuori", CODICE)
    assert urmet.attive == {1}


async def test_un_no_senza_zone_aperte_e_un_comando_rifiutato(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    await marca.leggi()
    # Sparisce dall'impianto dopo che la marca l'ha letto: la centrale dice NAK.
    urmet.aree.clear()
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci("1", "fuori", CODICE)
    assert not isinstance(no.value, ZoneAperte | ErroreCodice)
    assert urmet.traccia is None


async def test_esclude_e_riprende_una_zona(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    assert Urmet.ESCLUDE_ZONE is True
    urmet.apri(2)
    urmet.ritardo = 1
    await marca.escludi("2", True, CODICE)
    assert _mandati(urmet, "/spweco/exclude.cgi") == [{"sensor": [2]}]
    # Esclusa quella aperta, l'area si inserisce: tutto nella stessa sessione.
    await marca.inserisci("1", "fuori", CODICE)
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.FUORI
    assert [(z.aperta, z.esclusa) for z in quadro.zone] == [(False, False), (True, True), (False, False)]
    assert quadro.aperte() == ()
    assert (urmet.accessi, urmet.codici_provati, urmet.uscite) == (1, [CODICE], 1)

    await marca.escludi("2", False, None)
    assert _mandati(urmet, "/spweco/include.cgi") == [{"sensor": [2]}]
    assert (await marca.leggi()).zone[1].esclusa is False
    with pytest.raises(ErroreComando):
        await marca.escludi("9", True, CODICE)
    with pytest.raises(ErroreComando):
        await marca.escludi("finestra", True, CODICE)
    assert _mandati(urmet, "/spweco/exclude.cgi") == [{"sensor": [2]}]


async def test_un_esclusione_che_la_centrale_non_riporta(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    urmet.ritardo = 99
    with pytest.raises(ErroreComando, match="non risulta cambiata"):
        await marca.escludi("2", True, CODICE)
    assert urmet.traccia is None


# --- L'allarme ---------------------------------------------------------------------


async def test_un_evento_nuovo_a_area_inserita_e_un_allarme(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    garage = urmet.aggiungi_area("Garage", ("Basculante",))
    # Una memoria d'allarme vecchia, di prima dell'inserimento: non conta.
    urmet.suona(1)
    await marca.inserisci("1", "fuori", CODICE)
    quadro = await marca.leggi()
    assert [a.stato for a in quadro.aree] == [StatoArea.FUORI, StatoArea.DISINSERITA]
    assert [z.allarme for z in quadro.zone] == [False, False, False, False]
    # Un evento di un'altra area, che non è inserita: nemmeno.
    urmet.suona(4)
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.FUORI, StatoArea.DISINSERITA]
    # Un evento nuovo di un suo ingresso: suona, e si sa quale.
    urmet.suona(2)
    quadro = await marca.leggi()
    assert [a.stato for a in quadro.aree] == [StatoArea.ALLARME, StatoArea.DISINSERITA]
    assert [z.allarme for z in quadro.zone] == [False, True, False, False]
    # Resta in allarme finché non si disinserisce; poi è di nuovo memoria.
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME
    await marca.disinserisci("1", CODICE)
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.DISINSERITA]
    await marca.inserisci("1", "fuori", CODICE)
    await marca.inserisci(str(garage), "fuori", CODICE)
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.FUORI, StatoArea.FUORI]


# --- I no ----------------------------------------------------------------------------


@pytest.mark.parametrize("con_ack", [False, True])
@pytest.mark.parametrize("campo", [CONF_UTENTE, CONF_PASSWORD])
async def test_utente_o_password_sbagliati(
    urmet: CentraleUrmetFinta, sessione: aiohttp.ClientSession, campo: str, con_ack: bool
) -> None:
    urmet.rifiuto_con_ack = con_ack
    with pytest.raises(ErroreAccesso):
        await Urmet({**dati_di_prova(urmet), campo: "sbagliata"}, sessione).leggi()
    # Per capire che non è occupata si guarda chi tiene la sessione: nessuno.
    # Allora si riprova, una volta sola, e poi lo si dice.
    assert _percorsi(urmet) == ["GET /sys/info.cgi"] + ["POST /user/login.cgi", "GET /sys/info.cgi"] * 2
    assert urmet.accessi == 0


async def test_l_altro_esce_proprio_mentre_si_bussa(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    # Il no arriva perché la sessione è di un altro, ma quando si guarda chi
    # la tiene è già libera: non è una password sbagliata.
    urmet.entra_un_altro()
    urmet.esce_dopo_il_no = True
    assert (await marca.leggi()).aree[0].nome == "Casa"
    assert _percorsi(urmet).count("POST /user/login.cgi") == 2


async def test_il_codice_in_memoria_si_prova_all_apertura(
    urmet: CentraleUrmetFinta, sessione: aiohttp.ClientSession
) -> None:
    sbagliata = Urmet({**dati_di_prova(urmet), CONF_CODICE: "000000"}, sessione)
    with pytest.raises(ErroreAccesso):
        await sbagliata.apri()
    # Una volta sola, e poi fuori: codici sbagliati ripetuti bloccano la centrale.
    assert (urmet.codici_provati, urmet.traccia) == (["000000"], None)

    giusta = Urmet(dati_di_prova(urmet), sessione)
    await giusta.apri()
    assert (urmet.codici_provati[-1], urmet.livello) == (CODICE, 4)
    # La lettura che segue usa quella sessione, e la chiude.
    accessi = urmet.accessi
    await giusta.leggi()
    assert (urmet.accessi, urmet.traccia) == (accessi, None)
    assert urmet.codici_provati == ["000000", CODICE]


async def test_la_sessione_e_di_un_altro(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    urmet.entra_un_altro()
    # Alla prima lettura non c'è un quadro da tenere buono: lo si dice.
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    with pytest.raises(ErroreOccupata):
        await marca.apri()
    with pytest.raises(ErroreOccupata):
        await marca.inserisci("1", "fuori", CODICE)
    urmet.scade()
    urmet.apri(1)
    buono = await marca.leggi()
    assert buono.zone[0].aperta is True

    # Chi ha aperto l'app col codice (livello 4) la tiene allo stesso modo.
    urmet.entra_un_altro(livello=4)
    urmet.apri(1, False)
    for _ in range(modulo.LETTURE_SALTATE):
        assert await marca.leggi() is buono
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    # Un comando non aspetta: dice subito che è occupata.
    with pytest.raises(ErroreOccupata):
        await marca.inserisci("1", "fuori", CODICE)
    assert urmet.traccia == "di-un-altro"
    # Quando l'altro esce si torna a leggere, e il conto riparte.
    urmet.scade()
    assert (await marca.leggi()).zone[0].aperta is False
    urmet.entra_un_altro()
    assert (await marca.leggi()).zone[0].aperta is False


async def test_dopo_un_comando_non_si_da_un_quadro_vecchio(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    await marca.leggi()
    await marca.inserisci("1", "fuori", CODICE)
    urmet.rotta = True
    # Il quadro di prima dice «disinserita»: adesso sarebbe una bugia.
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    urmet.rotta = False
    urmet.scade()
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    # Lo stesso quando il comando è finito male dopo essere partito: la
    # centrale ha disinserito, ma non l'ha riportato in tempo.
    urmet.ritardo = 99
    with pytest.raises(ErroreComando):
        await marca.disinserisci("1", CODICE)
    urmet.entra_un_altro()
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    urmet.scade()
    urmet.riporta()
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_una_sessione_ferma_da_troppo_non_si_riusa(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    await marca.inserisci("1", "fuori", CODICE)
    with patch.object(modulo, "SESSIONE_FRESCA", 0):
        assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    # Si è usciti dalla vecchia e rientrati, invece di fidarsi.
    assert (urmet.accessi, urmet.uscite) == (2, 2)


async def test_la_centrale_che_non_c_e(urmet: CentraleUrmetFinta, sessione: aiohttp.ClientSession) -> None:
    dati = dati_di_prova(urmet)
    await urmet.ferma()
    marca = Urmet(dati, sessione)
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.apri()
    with pytest.raises(ErroreConnessione):
        await marca.inserisci("1", "fuori", CODICE)
    await marca.chiudi()


async def test_una_risposta_che_non_e_la_sua(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    urmet.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    urmet.rotta = False
    # Un impianto senza le sue aree non è un impianto.
    urmet.aree = None
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert urmet.traccia is None


async def test_a_quell_indirizzo_c_e_un_altra_cosa(socket_enabled: None, sessione: aiohttp.ClientSession) -> None:
    # Un server web qualsiasi, che non conosce nessuno di questi indirizzi.
    runner = web.AppRunner(web.Application())
    await runner.setup()
    await web.TCPSite(runner, "127.0.0.1", 0).start()
    try:
        porta = runner.addresses[0][1]
        dati = {"host": "127.0.0.1", "port": porta, CONF_UTENTE: UTENTE, CONF_PASSWORD: PASSWORD}
        with pytest.raises(ErroreConnessione):
            await Urmet(dati, sessione).leggi()
    finally:
        await runner.cleanup()


async def test_una_centrale_che_non_risponde_in_tempo(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    urmet.lenta = 0.5
    with patch.object(modulo, "TEMPO_MASSIMO", 0.05), pytest.raises(ErroreConnessione):
        await marca.leggi()
    with patch.object(modulo, "TEMPO_MASSIMO", 0.05), pytest.raises(ErroreConnessione):
        await marca.disinserisci("1", CODICE)
    urmet.lenta = 0


async def test_chiudere_lascia_libera_la_centrale(marca: Urmet, urmet: CentraleUrmetFinta) -> None:
    await marca.chiudi()
    assert urmet.richieste == []
    await marca.apri()
    assert urmet.livello == 4
    await marca.chiudi()
    assert (urmet.traccia, urmet.livello, urmet.uscite) == (None, -1, 1)
    await marca.chiudi()
    assert urmet.uscite == 1


def test_come_si_presenta() -> None:
    assert (Urmet.CHIAVE, Urmet.NOME, Urmet.COME, Urmet.INTERVALLO) == ("urmet", "Urmet", "local_polling", 60)
    assert [(c.chiave, c.genere, c.obbligatorio, c.credenziale, c.indirizzo) for c in Urmet.CAMPI] == [
        ("host", "testo", True, False, True),
        ("port", "porta", True, False, True),
        ("utente", "testo", True, True, False),
        ("password", "segreto", True, True, False),
        ("codice", "segreto", False, True, False),
    ]
    assert Urmet.identita({"host": "192.0.2.10", "port": 80}) == "192.0.2.10:80"
