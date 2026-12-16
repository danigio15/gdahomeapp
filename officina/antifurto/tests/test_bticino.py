"""La marca BTicino da sola, contro il gateway finto: senza Home Assistant.

È una marca di sola lettura: la centrale MyHOME non accetta inserimenti dal
gateway. Perciò qui non ci sono le prove del codice sbagliato e delle zone
aperte all'inserimento — non c'è un comando che possa riceverle. C'è invece la
prova che ogni comando risponde `NonSiPuo` e che sul filo non parte niente.

I vettori delle password (il conto della password OPEN, le due prove con SHA-1
e SHA-256) sono calcolati con le funzioni di `OWNd` (Apache-2.0), la libreria
di riferimento; le righe del «chi» 5 sono quelle dei suoi test e della
documentazione dell'integrazione MyHOME.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator, Callable, Generator
import re
import socket
from unittest.mock import patch

import pytest

from custom_components.gdahome_antifurto.marche import bticino as modulo
from custom_components.gdahome_antifurto.marche.bticino import (
    Bticino,
    _da_cifre,
    _in_cifre,
    _Memoria,
    _nomi,
    _password_open,
    _prova_del_gateway,
    _prova_nostra,
)
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    NonSiPuo,
    StatoArea,
)

from .centrale_bticino import PASSWORD, RISPOSTE_OPEN, CentraleBticinoFinta, collega, dati_di_prova


@pytest.fixture(autouse=True)
def senza_attese() -> Generator[None]:
    """L'attesa prima di riprovare quando il gateway è occupato, qui no."""
    with collega(None):
        yield


@pytest.fixture
async def accendi(socket_enabled: None) -> AsyncGenerator:
    """Accende un gateway finto, fatto come si vuole, e alla fine lo spegne."""
    accesi: list[CentraleBticinoFinta] = []

    async def _accendi(**come) -> CentraleBticinoFinta:
        finta = CentraleBticinoFinta(**come)
        await finta.avvia()
        accesi.append(finta)
        return finta

    yield _accendi
    for finta in accesi:
        await finta.ferma()


@pytest.fixture
async def gateway(accendi) -> CentraleBticinoFinta:
    return await accendi()


@pytest.fixture
async def crea(socket_enabled: None) -> AsyncGenerator:
    """Fa una marca collegata a un gateway finto, e alla fine la chiude.
    `None` toglie un dato: `crea(finta, password=None)` è senza password."""
    fatte: list[Bticino] = []

    def _crea(finta: CentraleBticinoFinta, **cambi) -> Bticino:
        dati = {**dati_di_prova(finta), **cambi}
        marca = Bticino({chiave: valore for chiave, valore in dati.items() if valore is not None})
        fatte.append(marca)
        return marca

    yield _crea
    for marca in fatte:
        await marca.chiudi()


@pytest.fixture
def marca(gateway: CentraleBticinoFinta, crea) -> Bticino:
    return crea(gateway)


async def _finche(condizione: Callable[[], object]) -> None:
    """Aspetta che quello che è passato sul bus sia arrivato dall'altra parte."""
    for _ in range(400):
        if condizione():
            return
        await asyncio.sleep(0.005)
    raise AssertionError("non è successo")


def _porta_chiusa() -> int:
    with socket.socket() as presa:
        presa.bind(("127.0.0.1", 0))
        return presa.getsockname()[1]


# --- Le password, contro vettori noti --------------------------------------------


@pytest.mark.parametrize(
    ("password", "numero", "risposta"),
    [
        ("12345", "603356072", 25280520),
        ("12345", "410501656", 119537670),
        ("12345", "630292165", 4269684735),
        ("12345", "523781130", 537331200),
        ("246810", "603356072", 237031440),
        ("246810", "198273645", 3217292895),
        ("246810", "907856341", 4244628795),
        # Gli zeri in testa non contano; e un numero con tutte e dieci le cifre.
        ("246810", "000123456", 3948960),
        ("246810", "1234567890", 3200515935),
        ("135790", "603356072", 9662480),
    ],
)
def test_il_conto_della_password_open(password: str, numero: str, risposta: int) -> None:
    assert _password_open(password, numero) == risposta


def test_la_finta_fa_gli_stessi_conti() -> None:
    assert {numero: str(_password_open(PASSWORD, numero)) for numero in RISPOSTE_OPEN} == RISPOSTE_OPEN


def test_numeri_scritti_in_cifre() -> None:
    assert _in_cifre("0a1b2cff") == "0010011102121515"
    assert _da_cifre("0010011102121515") == "0a1b2cff"
    for storta in ("001", "0016", "00x1"):
        with pytest.raises(ValueError):
            _da_cifre(storta)


RA_SHA1 = "00010203040506070809101112131415000102030405060708091011121314150001020304050607"
RB_SHA1 = "15141312111009080706050403020100151413121110090807060504030201001514131211100908"
RA_SHA256 = (
    "0001020304050607080910111213141500010203040506070809101112131415"
    "0001020304050607080910111213141500010203040506070809101112131415"
)
RB_SHA256 = (
    "1514131211100908070605040302010015141312111009080706050403020100"
    "1514131211100908070605040302010015141312111009080706050403020100"
)


def test_la_prova_con_sha1() -> None:
    assert (
        _prova_nostra("sha1", "246810", RA_SHA1, RB_SHA1)
        == "02090104020011130011141008041204130506040308121302060814030811090805031302110512"
    )
    assert (
        _prova_del_gateway("sha1", "246810", RA_SHA1, RB_SHA1)
        == "08151510110911120012070705011411080303081404091108071208041404020107030210060703"
    )


def test_la_prova_con_sha256() -> None:
    assert _prova_nostra("sha256", "Casa-246810", RA_SHA256, RB_SHA256) == (
        "0808111109000014051507090311111214140303020508090100031102090613"
        "0203080607141201010803020400000202101508031002080310050303140602"
    )
    assert _prova_del_gateway("sha256", "Casa-246810", RA_SHA256, RB_SHA256) == (
        "1501111407061008130900091110010614000313050510140913010512151210"
        "0812020107090214000310040204130808090313141309150102031108041412"
    )


# --- Le righe del «chi» 5 ----------------------------------------------------------


def test_le_righe_di_stato_della_centrale() -> None:
    memoria = _Memoria()
    assert memoria.inserita is None
    # La risposta di un F454 a centrale disinserita: «attiva» non vuol dire inserita.
    for riga in ("*5*1*##", "*5*5*##", "*5*7*##", "*5*9*##"):
        memoria.senti(riga)
    assert (memoria.inserita, memoria.detto) == (False, True)
    assert (memoria.batteria_detta, memoria.batterie, memoria.senza_rete) == (True, set(), False)
    # Inserendo passa «attiva» e poi «inserito»; disinserendo 2, 1 e 9.
    memoria.senti("*5*1*0##")
    assert memoria.inserita is False
    memoria.senti("*5*8*0##")
    assert memoria.inserita is True
    memoria.senti("*5*2*0##")
    assert memoria.inserita is False
    # La centrale si scrive in tre modi: dove vuoto, `*`, `0`.
    memoria.senti("*5*8**##")
    assert memoria.inserita is True
    memoria.senti("*5*0*0##")
    assert memoria.inserita is False
    # «Inserito» detto di una zona non è lo stato dell'impianto.
    memoria.senti("*5*8*#3##")
    assert memoria.inserita is False


def test_le_righe_delle_zone_e_degli_allarmi() -> None:
    memoria = _Memoria()
    memoria.senti("*5*11*#1##")
    memoria.senti("*5*18*#7##")
    assert memoria.attive == {1: True, 7: False}
    assert memoria.rinfrescate == {1, 7}
    assert not memoria.in_allarme
    # Intrusione: nella zona 2, nel sensore 2 della zona 1, in un ingresso (non si sa che zona).
    memoria.senti("*5*15*#2##")
    memoria.senti("*5*15*12##")
    assert memoria.intrusioni == {1, 2}
    memoria.senti("*5*15*01##")
    assert memoria.intrusioni == {0, 1, 2}
    memoria.senti("*5*16*#3##")
    assert memoria.manomissioni == {3}
    assert (memoria.generale, memoria.fresco) == (False, True)
    memoria.senti("*5*17**##")
    assert memoria.generale is True
    # L'allarme tecnico ha la sua fine.
    memoria.senti("*5*12*#1##")
    assert memoria.tecnici == {"#1"}
    memoria.senti("*5*13*#1##")
    assert memoria.tecnici == set()
    # La batteria della centrale e quella di un sensore sono due cose.
    memoria.senti("*5*4*0##")
    memoria.senti("*5*10*12##")
    memoria.senti("*5*5*0##")
    assert memoria.batterie == {"12"}
    memoria.senti("*5*6*0##")
    assert memoria.senza_rete is True


def test_quello_che_non_riguarda_l_antifurto_si_lascia_passare() -> None:
    memoria = _Memoria()
    for riga in ("*1*1*11##", "*#*1##", "*#5*0##", "*#4*1*0*0215##", "*5*9##", "niente##", ""):
        memoria.senti(riga)
    assert (memoria.inserita, memoria.attive, memoria.in_allarme) == (None, {}, False)


def test_un_allarme_a_centrale_disinserita_si_vede_una_volta() -> None:
    memoria = _Memoria()
    memoria.senti("*5*9*0##")
    memoria.senti("*5*16*#3##")
    memoria.smaltisci()
    assert memoria.manomissioni == {3}
    memoria.smaltisci()
    assert memoria.manomissioni == set()
    # A centrale inserita resta, lettura dopo lettura, finché non la si disinserisce.
    memoria.senti("*5*8*0##")
    memoria.senti("*5*15*#1##")
    for _ in range(3):
        memoria.smaltisci()
        assert memoria.intrusioni == {1}
    memoria.senti("*5*9*0##")
    memoria.smaltisci()
    assert memoria.intrusioni == set()


def test_i_nomi_scritti_da_chi_configura() -> None:
    assert _nomi("0=Casa, 1=Porta ingresso; 2: Finestra cucina\n3 = IR soggiorno") == {
        0: "Casa",
        1: "Porta ingresso",
        2: "Finestra cucina",
        3: "IR soggiorno",
    }
    # Un numero da solo dichiara la zona; quello che non si capisce si salta.
    assert _nomi("4, 9=Fuori dal conto, cantina, =niente, 8=Ora=notte") == {4: "", 8: "Ora=notte"}
    assert _nomi("") == {}


# --- Le letture ----------------------------------------------------------------


async def test_legge_l_impianto_e_le_zone(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    quadro = await marca.leggi()
    assert (quadro.modello, quadro.firmware) == ("MyHOME", "")
    # Un'area sola, e senza nessun modo: da qui non si inserisce.
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("0", "Casa", StatoArea.DISINSERITA, (), None)
    ]
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.allarme, z.sabotaggio, z.aree) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", False, False, False, False, ("0",)),
        ("2", 2, "Finestra cucina", False, False, False, False, ("0",)),
        ("3", 3, "IR soggiorno", False, False, False, False, ("0",)),
    ]
    assert quadro.aperte() == ()
    assert quadro.guasti == {"sabotaggio": False, "batteria": False, "rete": False}
    # Un ascolto che resta aperto, e una sessione di domande: la centrale, poi
    # le zone di cui la centrale non ha parlato, una per una.
    assert gateway.sessioni == ["ascolto", "comando"]
    assert gateway.domande == ["*#5*0##", "*#5*#1##", "*#5*#2##", "*#5*#3##"]
    assert gateway.in_ascolto == 1


async def test_ogni_lettura_apre_e_chiude_la_sua_sessione(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    await marca.leggi()
    await marca.leggi()
    # L'ascolto è sempre quello; le domande ogni volta lasciano libero il gateway.
    assert gateway.sessioni == ["ascolto", "comando", "comando"]
    await _finche(lambda: len(gateway._collegati) == 1)


async def test_inserita_e_parzializzata(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    await gateway.inserisci()
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    # Una zona non attiva è una zona esclusa, e l'inserimento non è più tutto.
    await gateway.parzializza(2)
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.PARZIALE
    assert [(z.nome, z.esclusa) for z in quadro.zone] == [
        ("Porta ingresso", False),
        ("Finestra cucina", True),
        ("IR soggiorno", False),
    ]
    await gateway.parzializza(2, False)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await gateway.disinserisci()
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_le_zone_gia_nella_risposta_non_si_richiedono(accendi, crea) -> None:
    # Come un MH200: alla domanda sulla centrale risponde anche con le zone.
    gateway = await accendi(zone_nel_quadro=True)
    gateway.zone[3] = False
    quadro = await crea(gateway).leggi()
    assert [(z.nome, z.esclusa) for z in quadro.zone] == [
        ("Porta ingresso", False),
        ("Finestra cucina", False),
        ("IR soggiorno", True),
    ]
    assert gateway.domande == ["*#5*0##"]


async def test_un_mh202_dice_solo_se_e_inserita(accendi, crea) -> None:
    gateway = await accendi(stile="mh202")
    marca = crea(gateway)
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.DISINSERITA
    # Di batteria e di rete non ha parlato: quei due sensori non ci sono.
    assert quadro.guasti == {"sabotaggio": False}
    gateway.inserita = True
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_batteria_e_rete(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    gateway.batteria_scarica = True
    gateway.senza_rete = True
    assert (await marca.leggi()).guasti == {"sabotaggio": False, "batteria": True, "rete": True}
    gateway.batteria_scarica = False
    gateway.senza_rete = False
    assert (await marca.leggi()).guasti == {"sabotaggio": False, "batteria": False, "rete": False}


async def test_una_zona_dichiarata_che_la_centrale_non_ha(gateway: CentraleBticinoFinta, crea) -> None:
    marca = crea(gateway, nomi="1=Porta ingresso, 5=Garage")
    quadro = await marca.leggi()
    # Della zona 5 la centrale non dice niente: non si sa se è esclusa.
    assert [(z.numero, z.nome, z.esclusa) for z in quadro.zone] == [(1, "Porta ingresso", False), (5, "Garage", None)]
    assert gateway.domande == ["*#5*0##", "*#5*#1##", "*#5*#5##"]


async def test_senza_nomi_le_zone_sono_quelle_di_cui_la_centrale_parla(accendi, crea) -> None:
    # Un gateway che delle zone non parla: nessuna zona, e nessuna domanda in più.
    muto_sulle_zone = await accendi()
    quadro = await crea(muto_sulle_zone, nomi=None).leggi()
    assert [(a.id, a.nome) for a in quadro.aree] == [("0", "")]
    assert quadro.zone == ()
    assert muto_sulle_zone.domande == ["*#5*0##"]
    # Uno che ne parla: ci sono, senza nome.
    gateway = await accendi(zone_nel_quadro=True)
    gateway.inserita = True
    gateway.zone[2] = False
    quadro = await crea(gateway, nomi=None).leggi()
    assert [(z.id, z.numero, z.nome, z.esclusa) for z in quadro.zone] == [
        ("1", 1, "", False),
        ("2", 2, "", True),
        ("3", 3, "", False),
    ]
    # Senza sapere quali zone l'impianto usa davvero, non si dice «parziale».
    assert quadro.aree[0].stato is StatoArea.FUORI


# --- Gli allarmi, sentiti passare sul bus --------------------------------------------


async def test_un_intrusione_si_sente_e_resta_finche_e_inserita(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    await gateway.inserisci()
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    await gateway.annuncia("*5*15*#2##")
    await _finche(lambda: marca._memoria.intrusioni)
    for _ in range(2):
        quadro = await marca.leggi()
        assert quadro.aree[0].stato is StatoArea.ALLARME
        # La zona «aperta» è quella dove è scattato l'allarme: il bus non dice altro.
        assert [(z.nome, z.aperta, z.allarme) for z in quadro.zone] == [
            ("Porta ingresso", False, False),
            ("Finestra cucina", True, True),
            ("IR soggiorno", False, False),
        ]
        assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    await gateway.disinserisci()
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.DISINSERITA
    assert quadro.aperte() == ()


async def test_l_allarme_di_un_sensore_e_della_sua_zona(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    await gateway.inserisci()
    await marca.leggi()
    # Il sensore 2 della zona 1.
    await gateway.annuncia("*5*15*12##")
    await _finche(lambda: marca._memoria.intrusioni)
    quadro = await marca.leggi()
    assert [z.nome for z in quadro.zone if z.allarme] == ["Porta ingresso"]


async def test_una_manomissione_a_centrale_disinserita(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    await marca.leggi()
    await gateway.annuncia("*5*16*#3##")
    await _finche(lambda: marca._memoria.manomissioni)
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.ALLARME
    assert quadro.guasti["sabotaggio"] is True
    assert [(z.nome, z.aperta, z.sabotaggio) for z in quadro.zone if z.sabotaggio] == [("IR soggiorno", False, True)]
    # Non c'è un «fine della manomissione»: mostrata una volta, se ne va.
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.DISINSERITA
    assert quadro.guasti["sabotaggio"] is False


async def test_antipanico_e_allarme_tecnico(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    await marca.leggi()
    await gateway.annuncia("*5*17*0##")
    await _finche(lambda: marca._memoria.generale)
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # L'allarme tecnico (gas, acqua) non dipende dall'inserimento: resta fino alla sua fine.
    await gateway.annuncia("*5*12*#1##")
    await _finche(lambda: marca._memoria.tecnici)
    for _ in range(2):
        assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME
    await gateway.annuncia("*5*13*#1##")
    await _finche(lambda: not marca._memoria.tecnici)
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_senza_ascolto_si_legge_lo_stesso(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    gateway.senza_ascolto = True
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert gateway.sessioni == ["comando"]
    # E alla lettura dopo ci riprova.
    gateway.senza_ascolto = False
    await marca.leggi()
    assert gateway.sessioni == ["comando", "ascolto", "comando"]


async def test_l_ascolto_caduto_si_riapre(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    await gateway.inserisci()
    await marca.leggi()
    await gateway.butta_giu_chi_ascolta()
    await _finche(lambda: marca._ascolto.done())
    await marca.leggi()
    assert gateway.sessioni == ["ascolto", "comando", "ascolto", "comando"]
    await gateway.annuncia("*5*15*#1##")
    await _finche(lambda: marca._memoria.intrusioni)
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME


async def test_chiudi_lascia_libero_il_gateway(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    await marca.leggi()
    assert gateway.in_ascolto == 1
    await marca.chiudi()
    assert marca._ascolto is None
    await _finche(lambda: not gateway._collegati)
    # Chiudere due volte non fa male, e dopo si può ricominciare.
    await marca.chiudi()
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert gateway.in_ascolto == 1


# --- L'accesso -----------------------------------------------------------------


@pytest.mark.parametrize("accesso", ["nessuno", "open", "sha1", "sha256"])
async def test_entra_nel_modo_che_il_gateway_sceglie(accendi, crea, accesso: str) -> None:
    gateway = await accendi(accesso=accesso)
    quadro = await crea(gateway).leggi()
    assert quadro.aree[0].stato is StatoArea.DISINSERITA
    assert gateway.sessioni == ["ascolto", "comando"]


async def test_sul_filo_senza_password(accendi, crea) -> None:
    gateway = await accendi(accesso="nessuno")
    await crea(gateway).leggi()
    assert gateway.ricevute == ["*99*1##", "*99*0##", "*#5*0##", "*#5*#1##", "*#5*#2##", "*#5*#3##"]


async def test_sul_filo_con_la_password_open(accendi, crea) -> None:
    gateway = await accendi(accesso="open")
    await crea(gateway).leggi()
    # Ai numeri 603356072 e 198273645 la password 246810 risponde così.
    assert gateway.ricevute[:5] == ["*99*1##", "*#237031440##", "*99*0##", "*#3217292895##", "*#5*0##"]


@pytest.mark.parametrize(("accesso", "cifre"), [("sha1", 80), ("sha256", 128)])
async def test_sul_filo_con_la_prova(accendi, crea, accesso: str, cifre: int) -> None:
    gateway = await accendi(accesso=accesso)
    await crea(gateway).leggi()
    # Sì alla prova, il nostro numero con la prova, sì alla prova del gateway.
    assert gateway.ricevute[0] == "*99*1##"
    assert gateway.ricevute[1] == "*#*1##"
    assert re.fullmatch(rf"\*#\d{{{cifre}}}\*\d{{{cifre}}}##", gateway.ricevute[2])
    assert gateway.ricevute[3] == "*#*1##"
    assert gateway.ricevute[4] == "*99*0##"
    # Il nostro numero è nuovo ogni volta.
    assert gateway.ricevute[2] != gateway.ricevute[6]


@pytest.mark.parametrize("accesso", ["open", "sha1", "sha256"])
async def test_password_sbagliata(accendi, crea, accesso: str) -> None:
    gateway = await accendi(accesso=accesso)
    marca = crea(gateway, password="135790")
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    assert gateway.sessioni == []
    assert gateway.domande == []


@pytest.mark.parametrize("accesso", ["open", "sha1", "sha256"])
async def test_password_che_manca(accendi, crea, accesso: str) -> None:
    gateway = await accendi(accesso=accesso)
    with pytest.raises(ErroreAccesso):
        await crea(gateway, password=None).leggi()
    assert gateway.sessioni == []


async def test_la_password_open_e_di_sole_cifre(accendi, crea) -> None:
    gateway = await accendi(accesso="open")
    with pytest.raises(ErroreAccesso):
        await crea(gateway, password="Casa-246810").leggi()
    # Al numero del gateway non si è risposto con un conto a caso.
    assert gateway.ricevute == ["*99*1##"]


async def test_la_password_con_le_lettere(accendi, crea) -> None:
    gateway = await accendi(accesso="sha256")
    gateway.password = "Casa-246810"
    assert (await crea(gateway, password="Casa-246810").leggi()).aree[0].stato is StatoArea.DISINSERITA
    with pytest.raises(ErroreAccesso):
        await crea(gateway, password="Casà-246810").leggi()


async def test_chi_non_sa_la_password_non_e_il_gateway(accendi, crea) -> None:
    gateway = await accendi(accesso="sha256")
    gateway.bugiarda = True
    with pytest.raises(ErroreConnessione):
        await crea(gateway).leggi()
    # Alla prova sbagliata si è risposto di no, e non si è chiesto altro.
    await _finche(lambda: gateway.ricevute[-1] == "*#*0##")
    assert gateway.sessioni == []


# --- Quando non risponde, o è occupato ---------------------------------------------


async def test_gateway_irraggiungibile(socket_enabled: None) -> None:
    marca = Bticino({"host": "127.0.0.1", "port": _porta_chiusa(), "password": PASSWORD})
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert marca._ascolto is None
    await marca.chiudi()


async def test_gateway_che_non_dice_niente(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    gateway.muta = True
    with patch.object(modulo, "TEMPO_MASSIMO", 0.1), pytest.raises(ErroreConnessione):
        await marca.leggi()


async def test_non_e_un_gateway(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    gateway.straniera = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert gateway.ricevute == []


async def test_risposta_che_non_finisce(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    gateway.senza_fine = True
    with patch.object(modulo, "TEMPO_MASSIMO", 0.1), pytest.raises(ErroreConnessione):
        await marca.leggi()
    # La prima lettura non è riuscita: l'ascolto non resta appeso al gateway.
    assert marca._ascolto is None
    await _finche(lambda: not gateway._collegati)


async def test_dopo_una_lettura_riuscita_l_ascolto_resta(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    await marca.leggi()
    gateway.senza_fine = True
    with patch.object(modulo, "TEMPO_MASSIMO", 0.1), pytest.raises(ErroreConnessione):
        await marca.leggi()
    # Un allarme che passa adesso non va perso.
    assert gateway.in_ascolto == 1
    await gateway.annuncia("*5*16*0##")
    await _finche(lambda: marca._memoria.manomissioni)
    gateway.senza_fine = False
    assert (await marca.leggi()).aree[0].stato is StatoArea.ALLARME


async def test_sessioni_finite_si_riprova(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    # Due volte chiude a metà dell'accesso, la terza apre.
    gateway.piena = 2
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert gateway.ricevute.count("*99*0##") == 3
    assert gateway.sessioni == ["ascolto", "comando"]


async def test_sessioni_finite_e_basta(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    gateway.piena = 99
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    assert gateway.ricevute.count("*99*0##") == 1 + modulo.RIPROVE_SE_OCCUPATO
    assert gateway.domande == []


async def test_il_gateway_rifiuta_la_sessione(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    gateway.rifiuta = True
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    assert gateway.sessioni == []


async def test_gateway_senza_antifurto(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    # Risponde, ma di un antifurto non sa niente: nessuna area (la procedura
    # guidata lo dice così), e non un impianto inventato.
    gateway.senza_antifurto = True
    quadro = await marca.leggi()
    assert (quadro.aree, quadro.zone) == ((), ())
    gateway.senza_antifurto = False
    assert len((await marca.leggi()).aree) == 1
    # Se smette di dirlo dopo, non si tiene per buono lo stato di prima.
    gateway.senza_antifurto = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()


async def test_troppe_righe(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    with patch.object(modulo, "MASSIMO_RISPOSTE", 2), pytest.raises(ErroreConnessione):
        await marca.leggi()


# --- I comandi: non ci sono ----------------------------------------------------------


async def test_non_si_inserisce_e_non_si_disinserisce(marca: Bticino, gateway: CentraleBticinoFinta) -> None:
    assert Bticino.ESCLUDE_ZONE is False
    assert Bticino.VUOLE_CODICE is False
    quadro = await marca.leggi()
    assert quadro.aree[0].modi == ()
    prima = list(gateway.ricevute)
    for modo in ("fuori", "casa", "notte"):
        with pytest.raises(NonSiPuo, match="solo leggere"):
            await marca.inserisci("0", modo, PASSWORD)
    with pytest.raises(NonSiPuo, match="solo leggere"):
        await marca.disinserisci("0", None)
    with pytest.raises(NonSiPuo):
        await marca.escludi("1", True, None)
    # Per il telaio è un comando rifiutato, e sul filo non è partito niente.
    assert issubclass(NonSiPuo, ErroreComando)
    assert gateway.ricevute == prima
    assert gateway.comandi == []
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


async def test_la_finta_come_la_vera_ai_comandi_dice_no(gateway: CentraleBticinoFinta) -> None:
    """Perché la marca è di sola lettura: le righe d'inserimento del «chi» 5
    (quelle che la libreria di riferimento tiene «non verificate») la centrale
    le rifiuta."""
    gateway.accesso = "nessuno"
    lettore, scrittore = await asyncio.open_connection("127.0.0.1", gateway.porta)
    try:
        assert await lettore.readuntil(b"##") == b"*#*1##"
        scrittore.write(b"*99*0##")
        assert await lettore.readuntil(b"##") == b"*#*1##"
        for riga in (b"*5*8*0##", b"*5*1*0##", b"*5*9*0##", b"*5*2*0##"):
            scrittore.write(riga)
            assert await lettore.readuntil(b"##") == b"*#*0##"
    finally:
        scrittore.close()
        await scrittore.wait_closed()
    assert gateway.comandi == ["*5*8*0##", "*5*1*0##", "*5*9*0##", "*5*2*0##"]
    assert gateway.inserita is False
