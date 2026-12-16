"""La marca Paradox da sola, contro la centrale finta: senza Home Assistant."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator, Generator
from unittest.mock import patch

import aiohttp
import pytest

from custom_components.gdahome_antifurto.marche import paradox as modulo
from custom_components.gdahome_antifurto.marche.paradox import (
    CONF_PASSWORD,
    CONF_UTENTE,
    Paradox,
    _leggi_piano,
    _leggi_stato,
    _Piano,
    _quadro,
    _Stato,
    _testo,
    credenziali,
    impronta,
    rc4,
)
from custom_components.gdahome_antifurto.modello import (
    ErroreAccesso,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    NonSiPuo,
    StatoArea,
    ZoneAperte,
)

from .centrale_paradox import PASSWORD, UTENTE, CentraleParadoxFinta, _decifra, collega, dati_di_prova


@pytest.fixture(autouse=True)
def senza_respiri() -> Generator[None]:
    """Le attese che il modulo vero vuole dopo l'accesso e dopo un comando, qui no."""
    with collega(None):
        yield


@pytest.fixture
async def accendi(socket_enabled: None) -> AsyncGenerator:
    """Accende una centrale finta, fatta come si vuole, e alla fine la spegne."""
    accese: list[CentraleParadoxFinta] = []

    async def _accendi(**come) -> CentraleParadoxFinta:
        finta = CentraleParadoxFinta(**come)
        await finta.avvia()
        accese.append(finta)
        return finta

    yield _accendi
    for finta in accese:
        await finta.ferma()


@pytest.fixture
async def paradox(accendi) -> CentraleParadoxFinta:
    return await accendi()


@pytest.fixture
async def sessione() -> AsyncGenerator[aiohttp.ClientSession]:
    async with aiohttp.ClientSession() as sessione:
        yield sessione


@pytest.fixture
async def collegate(sessione: aiohttp.ClientSession) -> AsyncGenerator:
    """Fa una marca verso una centrale finta, e alla fine la chiude: i segni di
    vita non devono restare in giro."""
    fatte: list[Paradox] = []

    def _collega(finta: CentraleParadoxFinta, **altri) -> Paradox:
        marca = Paradox({**dati_di_prova(finta), **altri}, sessione)
        fatte.append(marca)
        return marca

    yield _collega
    for marca in fatte:
        await marca.chiudi()


@pytest.fixture
def marca(paradox: CentraleParadoxFinta, collegate) -> Paradox:
    return collegate(paradox)


# --- L'accesso cifrato: i conti ------------------------------------------------


@pytest.mark.parametrize(
    ("testo", "atteso"),
    [
        # I vettori della RFC 1321, in maiuscolo come li scrive il modulo.
        ("", "D41D8CD98F00B204E9800998ECF8427E"),
        ("a", "0CC175B9C0F1B6A831C399E269772661"),
        ("abc", "900150983CD24FB0D6963F7D28E17F72"),
        ("message digest", "F96B697D7CB7938D525A2F31AAF161D0"),
        # Di ogni lettera conta solo il byte basso: «Ł» (U+0141) vale «A», «é» vale 0xE9.
        ("Ł", "7FC56270E7A70FA81A5935B72EACBE29"),
        ("é", "3406877694691DDD1DFB0ACA54681407"),
    ],
)
def test_l_md5_del_modulo(testo: str, atteso: str) -> None:
    assert impronta(testo) == atteso


@pytest.mark.parametrize(
    ("chiave", "testo", "atteso"),
    [
        # Il vettore pubblicato nel commento del plugin Vera per l'IP150
        # (a-lurker/Vera-Plugin-Paradox-IP150-wps), riportato dal riferimento.
        ("ThisIsTheKeyText", "SomePlainTextToEncode", "97CB570A47F30A423F0BE579B3B6DD338DA2E9FECA"),
        # Gli altri vengono dalle tabelle di prova del riferimento (tests/spec/crypto.json).
        ("key", "user", "397D46DC"),
        ("k", "u", "1E"),
        ("", "user", "75716075"),
        ("key", "", ""),
        ("Secret", "Attack at dawn", "34CD7BF60D993178750C53583C37"),
        ("5F4DCC3B5AA765D61D8327DEB882CF9991AC25D06A0C26BA", "user", "D29AC468"),
        # Una lettera oltre il byte dà tre cifre, non due.
        ("key", "ĀŁ", "14C14F"),
        ("k" * 256, "user", "09E6D718"),
    ],
)
def test_l_rc4_del_modulo(chiave: str, testo: str, atteso: str) -> None:
    assert rc4(chiave, testo) == atteso


def test_l_rc4_del_modulo_non_e_quello_di_tutti() -> None:
    # Lo stesso testo con la stessa chiave nell'RC4 classico darebbe questo.
    assert rc4("ThisIsTheKeyText", "SomePlainTextToEncode") != "059577E3F29C2C6C7BC033CCC9238ECCB4AF648949"
    # Una chiave più lunga del mazzo il modulo non la sa usare.
    with pytest.raises(ValueError, match="chiave"):
        rc4("k" * 257, "user")


@pytest.mark.parametrize(
    ("seme", "utente", "password", "u", "p"),
    [
        # Il vettore pubblicato nelle prove di un client indipendente
        # (tracstarr/ParadoxAlarmControl, HashComputeTests.cs), riportato dal riferimento.
        ("52C2BA535E51C1A1", "8888", "TESThash", "B4A672AE", "DB2916A7C33D423D70B0D73DFD198B25"),
        # Gli altri vengono dalle tabelle di prova del riferimento (tests/spec/crypto.json).
        ("91AC25D06A0C26BA", "user", "1234", "EBA2095C", "82016AC9BD9B087D6C393B19C756B255"),
        ("A86572A01074210A", "user", "1234", "87E973C2", "2FB788E0C53B0F6668F9BF79698B8B6D"),
        ("91AC25D06A0C26BA", "user", "654321", "26B1C3D0", "B100B3EDF90F91099F99098305136856"),
        ("0000000000000000", "master", "paradox", "EE18D2FF9B4C", "46189B084D7A707EAB025225933211FF"),
        ("91AC25D06A0C26BA", "user", "p@ss:w0rd/#?", "D9742858", "365E57BB021C1C5BECCB3354A345BFD6"),
        ("91AC25D06A0C26BA", "user", "", "FF76C305", "9638491F7F167B8C79B36ADF01CDBB0D"),
        ("91AC25D06A0C26BA", "", "1234", "", "82016AC9BD9B087D6C393B19C756B255"),
        ("91AC25D06A0C26BA", "Ünï", "1234", "42BF83", "82016AC9BD9B087D6C393B19C756B255"),
        # Una password con lettere larghe si riduce ai byte bassi prima di tutto.
        ("91AC25D06A0C26BA", "user", "żółć", "1AAC963F", "89631543ED6CD2903235E74C635A1D5C"),
    ],
)
def test_le_credenziali_dell_accesso(seme: str, utente: str, password: str, u: str, p: str) -> None:
    assert credenziali(seme, utente, password) == (u, p)


def test_la_finta_fa_il_conto_per_conto_suo() -> None:
    """Il verso contrario, scritto nella centrale finta, torna dagli stessi vettori."""
    assert _decifra("ThisIsTheKeyText", "97CB570A47F30A423F0BE579B3B6DD338DA2E9FECA") == "SomePlainTextToEncode"
    assert _decifra("5F4DCC3B5AA765D61D8327DEB882CF9991AC25D06A0C26BA", "D29AC468") == "user"
    assert _decifra("key", "non è esadecimale") is None


# --- Le pagine: come si leggono ------------------------------------------------

# Fatte come quelle catturate dal riferimento su un modulo vero (tests/data),
# coi nomi cambiati.
PAGINA_INDICE = """<html><head><title></title><script type='text/javascript'>
    top.document.title="Casa mia";
    var ProductID="26";
    var ProductVer=532;
    var ArmOnly="0";
    tbl_areanam = new Array("Casa","Garage");
    tbl_zone = new Array(1,"Porta ingresso",1,"Finestra cucina",3,"IR soggiorno",2,"Basculante (\\"nuova\\")",\
0," ",0," ");
    tbl_troublename = new Array("Guasto di rete","Guasto di batteria, o batteria assente","");
</script></head><frameset id='fsIndex' cols='*,240,500,260,*'></frameset></html>"""

PAGINA_STATO = """<html><body><script type='text/javascript'>var hebrew = "0";
tbl_statuszone = new Array(5,0,6,0,0,0);var stayd="0";var option="29";tbl_useraccess = new Array(1,0);\
tbl_alarmes = new Array();tbl_troubles = new Array("16","19","38");\
if(top.mainframe.formframe&& typeof(top.mainframe.formframe.startstatus)!="undefined"){
top.savedata(tbl_useraccess, tbl_statuszone, -1, option);
top.updatedata(tbl_useraccess,tbl_statuszone,stayd,option);
}
</script></body></html>"""


def test_la_pagina_con_i_nomi() -> None:
    piano = _leggi_piano(PAGINA_INDICE)
    assert piano.aree == ("Casa", "Garage")
    # I posti vuoti restano al loro posto: una zona è il suo posto nella tabella.
    assert piano.zone == (
        (1, "Porta ingresso"),
        (1, "Finestra cucina"),
        (3, "IR soggiorno"),
        (2, 'Basculante ("nuova")'),
        (0, ""),
        (0, ""),
    )
    assert piano.guasti == ("Guasto di rete", "Guasto di batteria, o batteria assente", "")


def test_una_pagina_con_i_nomi_che_non_e_quella() -> None:
    # Senza le aree e senza i guasti si legge lo stesso; senza le zone no.
    assert _leggi_piano('<script>tbl_zone = new Array(16,"Cantina",);</script>') == _Piano(
        zone=((16, "Cantina"),), aree=(), guasti=()
    )
    assert _leggi_piano("<script>tbl_zone = new Array();</script>").zone == ()
    for pagina in (
        "<html><head><title></title></head><body>attendere</body></html>",
        '<script>tbl_zone = new Array(1,"Porta ingresso",1);</script>',
        '<script>tbl_zone = new Array("Porta ingresso",1);</script>',
        "<script>tbl_zone = new Array(1,Porta);</script>",
    ):
        with pytest.raises(ValueError):
            _leggi_piano(pagina)


def test_la_pagina_di_stato() -> None:
    stato = _leggi_stato(PAGINA_STATO)
    assert stato == _Stato(zone=(5, 0, 6, 0, 0, 0), aree=(1, 0), allarmi=frozenset(), guasti=(16, 19, 38))
    assert (stato.area(0), stato.area(1), stato.area(2), stato.area(-1)) == (1, 0, 0, 0)
    # Gli indici degli allarmi arrivano tra virgolette o nudi; le due tabelle possono mancare.
    assert _leggi_stato(
        'tbl_statuszone = new Array(0);tbl_useraccess = new Array(2,10);tbl_alarmes = new Array("1");'
    ) == (_Stato(zone=(0,), aree=(2, 10), allarmi=frozenset({1}), guasti=()))
    assert _leggi_stato("tbl_statuszone = new Array();tbl_useraccess = new Array();tbl_alarmes = new Array(0,1);") == (
        _Stato(zone=(), aree=(), allarmi=frozenset({0, 1}), guasti=())
    )
    for pagina in (
        "<html>no</html>",
        "tbl_statuszone = new Array(0);",
        'tbl_statuszone = new Array(0);tbl_useraccess = new Array("uno");',
        "tbl_statuszone = new Array(0);tbl_useraccess = new Array(1.5);",
    ):
        with pytest.raises(ValueError):
            _leggi_stato(pagina)


def test_le_due_pagine_nel_linguaggio_comune() -> None:
    quadro = _quadro(_leggi_piano(PAGINA_INDICE), _leggi_stato(PAGINA_STATO))
    # La seconda area ha 0: quest'utente non la vede, e non c'è.
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA, ("fuori", "casa", "notte"), None)
    ]
    # 5 è chiusa con memoria d'allarme, 6 aperta con memoria d'allarme.
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.allarme, z.aree) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", False, None, False, ("1",)),
        ("2", 2, "Finestra cucina", False, None, False, ("1",)),
        ("3", 3, "IR soggiorno", True, None, False, ("1", "2")),
        ("4", 4, 'Basculante ("nuova")', False, None, False, ("2",)),
    ]
    assert quadro.guasti == {"guasto": True}
    assert (quadro.modello, quadro.firmware) == ("", "")


@pytest.mark.parametrize(
    ("numero", "stato", "inseribile"),
    [
        (1, StatoArea.DISINSERITA, None),
        (2, StatoArea.FUORI, None),
        (3, StatoArea.ALLARME, None),
        (4, StatoArea.NOTTE, None),
        (5, StatoArea.CASA, None),
        (6, StatoArea.IN_INGRESSO, None),
        (7, StatoArea.IN_USCITA, None),
        (8, StatoArea.DISINSERITA, True),
        (9, StatoArea.DISINSERITA, False),
        (10, StatoArea.CASA, None),
    ],
)
def test_come_sta_un_area(numero: int, stato: StatoArea, inseribile: bool | None) -> None:
    piano = _Piano(zone=(), aree=("Casa",), guasti=())
    (area,) = _quadro(piano, _Stato(zone=(), aree=(numero,), allarmi=frozenset(), guasti=())).aree
    assert (area.stato, area.inseribile) == (stato, inseribile)
    # Se la tabella degli allarmi dice che suona, suona, qualunque sia il numero.
    (area,) = _quadro(piano, _Stato(zone=(), aree=(numero,), allarmi=frozenset({0}), guasti=())).aree
    assert area.stato is StatoArea.ALLARME


def test_un_area_che_non_c_e_o_che_non_si_capisce_non_si_mostra() -> None:
    piano = _Piano(zone=(), aree=("Casa", "Garage", "Cantina"), guasti=())
    quadro = _quadro(piano, _Stato(zone=(), aree=(0, 11, 2, 1), allarmi=frozenset({0}), guasti=()))
    # 0 non c'è nemmeno se suona; 11 non si sa che cosa sia; la quarta non ha nome.
    assert [(a.id, a.nome, a.stato) for a in quadro.aree] == [
        ("3", "Cantina", StatoArea.FUORI),
        ("4", "", StatoArea.DISINSERITA),
    ]
    assert quadro.guasti == {"guasto": False}


@pytest.mark.parametrize("numero", range(13))
def test_come_sta_una_zona(numero: int) -> None:
    piano = _Piano(zone=((1, "Porta ingresso"), (1, "Finestra cucina")), aree=("Casa",), guasti=())
    # La tabella di stato può essere più corta dei posti: quello che manca è chiuso.
    prima, seconda = _quadro(piano, _Stato(zone=(numero,), aree=(1,), allarmi=frozenset(), guasti=())).zone
    assert prima.aperta is (numero in (1, 2, 4, 6, 9))
    assert prima.allarme is (numero == 2)
    assert (seconda.aperta, seconda.allarme) == (False, False)


def test_le_pagine_in_latin_1() -> None:
    assert _testo("Finestra caffè".encode()) == "Finestra caffè"
    assert _testo("Finestra caffè".encode("iso-8859-1")) == "Finestra caffè"


# --- Le letture ----------------------------------------------------------------


def test_che_cosa_chiede_la_marca() -> None:
    assert [(c.chiave, c.genere, c.credenziale, c.indirizzo) for c in Paradox.CAMPI] == [
        ("host", "testo", False, True),
        ("port", "porta", False, True),
        ("utente", "segreto", True, False),
        ("password", "segreto", True, False),
    ]
    assert (CONF_UTENTE, CONF_PASSWORD) == ("utente", "password")
    # Comanda chi è entrato: un codice per comando non c'è, e le zone non si escludono.
    assert Paradox.VUOLE_CODICE is False
    assert Paradox.ESCLUDE_ZONE is False


async def test_legge_aree_e_zone(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.apri(1)
    quadro = await marca.leggi()
    # Delle due aree del modulo una sola è in uso: l'altra non c'è.
    assert [(a.id, a.nome, a.stato, a.modi, a.inseribile) for a in quadro.aree] == [
        ("1", "Casa", StatoArea.DISINSERITA, ("fuori", "casa", "notte"), None)
    ]
    # Dei trentadue posti tre sono presi, e non in fila: il numero è il posto.
    assert [(z.id, z.numero, z.nome, z.aperta, z.esclusa, z.allarme, z.aree) for z in quadro.zone] == [
        ("1", 1, "Porta ingresso", False, None, False, ("1",)),
        ("2", 2, "Finestra cucina", True, None, False, ("1",)),
        ("4", 4, "IR soggiorno", False, None, False, ("1",)),
    ]
    assert [z.nome for z in quadro.aperte()] == ["Finestra cucina"]
    assert quadro.guasti == {"guasto": False}


async def test_l_accesso_sul_filo(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.seme_fisso = "91AC25D06A0C26BA"
    await marca.leggi()
    # Prima si esce (una sessione rimasta aperta chiuderebbe fuori tutti), poi si entra.
    assert [percorso for percorso, _ in paradox.richieste] == [
        "/logout.html",
        "/login_page.html",
        "/default.html",
        "/index.html",
        "/statuslive.html",
    ]
    # Utente e password non passano mai come sono.
    u, p = credenziali("91AC25D06A0C26BA", UTENTE, PASSWORD)
    assert paradox.richieste[2] == ("/default.html", {"u": u, "p": p})
    assert UTENTE not in u
    assert paradox.richieste[4] == ("/statuslive.html", {})
    # Le pagine dell'accesso si chiedono come le chiede un browser, dalla pagina d'accesso.
    testate = dict(paradox.testate)
    for percorso in ("/login_page.html", "/default.html", "/index.html"):
        assert testate[percorso]["Referer"] == f"http://127.0.0.1:{paradox.porta}/login.html"
        assert testate[percorso]["User-Agent"].startswith("Mozilla/")
    assert "Referer" not in testate["/statuslive.html"]
    assert all("Cookie" not in t for _, t in paradox.testate)
    # Una volta dentro si resta dentro: la lettura dopo è una pagina sola.
    await marca.leggi()
    assert [percorso for percorso, _ in paradox.richieste[5:]] == ["/statuslive.html"]
    assert (paradox.accessi, paradox.rifiuti) == (1, 0)


async def test_piu_aree_e_zone_di_piu_aree(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    garage = paradox.aggiungi_area("Garage")
    paradox.zone[3]["aree"] = 1 << garage
    paradox.zone[1]["aree"] = 0b11
    quadro = await marca.leggi()
    assert [(a.id, a.nome) for a in quadro.aree] == [("1", "Casa"), ("2", "Garage")]
    assert [z.aree for z in quadro.zone] == [("1",), ("1", "2"), ("2",)]
    # Ogni area si comanda col suo numero, contato da zero e su due cifre.
    await marca.inserisci("2", "fuori", None)
    assert paradox.comandi == [(1, "r")]
    assert ("/statuslive.html", {"area": "01", "value": "r"}) in paradox.richieste
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.DISINSERITA, StatoArea.FUORI]


async def test_allarme_e_guasti(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.aree[0]["stato"] = 2
    paradox.allarmi = [0]
    paradox.zone[1]["stato"] = 2
    paradox.guasti = [1]
    quadro = await marca.leggi()
    assert quadro.aree[0].stato is StatoArea.ALLARME
    assert [(z.nome, z.aperta, z.allarme) for z in quadro.zone] == [
        ("Porta ingresso", False, False),
        ("Finestra cucina", True, True),
        ("IR soggiorno", False, False),
    ]
    assert quadro.guasti == {"guasto": True}
    await marca.disinserisci("1", None)
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


# --- I comandi -----------------------------------------------------------------


@pytest.mark.parametrize(
    ("modo", "lettera", "stato"),
    [("fuori", "r", StatoArea.FUORI), ("casa", "s", StatoArea.CASA), ("notte", "p", StatoArea.NOTTE)],
)
async def test_inserisce_e_disinserisce(marca: Paradox, paradox: CentraleParadoxFinta, modo, lettera, stato) -> None:
    area = (await marca.leggi()).aree[0].id
    await marca.inserisci(area, modo, None)
    assert paradox.comandi == [(0, lettera)]
    assert paradox.richieste.count(("/statuslive.html", {"area": "00", "value": lettera})) == 1
    assert (await marca.leggi()).aree[0].stato is stato
    await marca.disinserisci(area, None)
    assert paradox.comandi == [(0, lettera), (0, "d")]
    assert paradox.richieste.count(("/statuslive.html", {"area": "00", "value": "d"})) == 1
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # Tutto con un accesso solo.
    assert paradox.accessi == 1


async def test_si_comanda_anche_senza_aver_mai_letto(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.inserisci("1", "fuori", None)
    assert paradox.comandi == [(0, "r")]
    assert paradox.aree[0]["stato"] == 2


async def test_il_tempo_d_uscita_conta_come_inserita(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.tempo_uscita = True
    await marca.inserisci("1", "casa", None)
    assert paradox.comandi == [(0, "s")]
    assert (await marca.leggi()).aree[0].stato is StatoArea.IN_USCITA


async def test_un_codice_non_serve_e_non_si_guarda(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    """Comanda chi è entrato nel modulo: un codice per comando quest'interfaccia
    non ce l'ha, quindi un «codice sbagliato» qui non esiste."""
    await marca.inserisci("1", "fuori", "000000")
    await marca.disinserisci("1", "999999")
    assert paradox.comandi == [(0, "r"), (0, "d")]
    assert all(set(domanda) <= {"area", "value"} for percorso, domanda in paradox.richieste if "value" in domanda)


async def test_con_una_zona_aperta_non_inserisce(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.apri(1)
    paradox.apri(3)
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("1", "fuori", None)
    # La centrale non dice quali: sono quelle che in quell'area risultano aperte.
    assert no.value.zone == ["2", "4"]
    # Con qualcosa di aperto il comando non si ripete.
    assert paradox.comandi == [(0, "r")]
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    # Chiuse le zone, inserisce.
    paradox.apri(1, False)
    paradox.apri(3, False)
    await marca.inserisci("1", "fuori", None)
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI


async def test_le_zone_aperte_di_un_altra_area_non_c_entrano(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    garage = paradox.aggiungi_area("Garage")
    paradox.zone[3]["aree"] = 1 << garage
    paradox.apri(3)
    await marca.inserisci("1", "fuori", None)
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("2", "fuori", None)
    assert no.value.zone == ["4"]
    assert [a.stato for a in (await marca.leggi()).aree] == [StatoArea.FUORI, StatoArea.DISINSERITA]


async def test_non_pronta_senza_dire_perche(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.aree[0]["stato"] = 9
    paradox.sorda = -1
    assert (await marca.leggi()).aree[0].inseribile is False
    with pytest.raises(ZoneAperte) as no:
        await marca.inserisci("1", "notte", None)
    assert no.value.zone is None
    assert paradox.comandi == [(0, "p")]


async def test_un_comando_che_non_arriva_si_manda_di_nuovo(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.sorda = 1
    await marca.inserisci("1", "fuori", None)
    assert paradox.comandi == [(0, "r"), (0, "r")]
    assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
    # Tra un invio e l'altro si è guardato lo stato tutte le volte dette.
    assert paradox.chieste("/statuslive.html") >= modulo.CONTROLLI_DOPO_COMANDO + 2


async def test_una_centrale_che_non_esegue(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.sorda = -1
    with pytest.raises(ErroreComando) as no:
        await marca.inserisci("1", "fuori", None)
    assert not isinstance(no.value, ZoneAperte)
    assert paradox.comandi == [(0, "r")] * modulo.INVII_DEL_COMANDO
    paradox.aree[0]["stato"] = 2
    paradox.comandi.clear()
    with pytest.raises(ErroreComando):
        await marca.disinserisci("1", None)
    assert paradox.comandi == [(0, "d")] * modulo.INVII_DEL_COMANDO


async def test_tra_un_controllo_e_l_altro_si_aspetta(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.sorda = -1
    attese: list[float] = []

    async def aspetta(secondi: float) -> None:
        attese.append(secondi)

    with (
        patch.object(modulo, "ATTESA_DOPO_COMANDO", 1.0),
        patch.object(modulo.asyncio, "sleep", aspetta),
        pytest.raises(ErroreComando),
    ):
        await marca.inserisci("1", "fuori", None)
    # Subito dopo il comando si guarda, poi a ogni secondo: quattro attese per invio.
    assert attese == [1.0] * (modulo.INVII_DEL_COMANDO * (modulo.CONTROLLI_DOPO_COMANDO - 1))


async def test_modi_e_aree_che_non_ci_sono(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    with pytest.raises(ErroreComando):
        await marca.inserisci("1", "vacanza", None)
    for area in ("2", "9", "0", "soggiorno", ""):
        with pytest.raises(ErroreComando):
            await marca.inserisci(area, "fuori", None)
        with pytest.raises(ErroreComando):
            await marca.disinserisci(area, None)
    assert paradox.comandi == []
    with pytest.raises(NonSiPuo):
        await marca.escludi("1", True, None)


async def test_un_comando_a_cui_il_modulo_risponde_con_un_errore(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    paradox.rotta_ai_comandi = True
    with pytest.raises(ErroreComando, match="HTTP 500"):
        await marca.inserisci("1", "fuori", None)
    with pytest.raises(ErroreComando, match="HTTP 500"):
        await marca.disinserisci("1", None)
    assert paradox.comandi == []
    # Le letture intanto vanno, e senza rientrare.
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA
    assert paradox.accessi == 1


async def test_la_sessione_cade_proprio_sul_comando(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    paradox.cade_al_comando = True
    # Al posto dello stato torna la pagina d'accesso: il comando non è stato
    # eseguito, e non lo si ripete alla cieca.
    with pytest.raises(ErroreOccupata):
        await marca.inserisci("1", "fuori", None)
    assert paradox.chieste("/statuslive.html") == 3
    assert paradox.aree[0]["stato"] == 1
    paradox.cade_al_comando = False
    await marca.inserisci("1", "fuori", None)
    assert paradox.aree[0]["stato"] == 2


# --- Le credenziali ------------------------------------------------------------


@pytest.mark.parametrize("sbagliate", [{"password": "un'altra"}, {"utente": "135790"}, {"utente": "", "password": ""}])
async def test_credenziali_sbagliate(paradox: CentraleParadoxFinta, collegate, sbagliate) -> None:
    marca = collegate(paradox, **sbagliate)
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    # Un rifiuto non si riprova: accessi sbagliati ripetuti bloccano il modulo.
    assert (paradox.accessi, paradox.rifiuti) == (0, 1)
    assert paradox.chieste("/index.html") == 0
    # Né adesso né dopo: da qui in poi la marca dice di no senza più bussare.
    bussate = len(paradox.richieste)
    with pytest.raises(ErroreAccesso):
        await marca.inserisci("1", "fuori", None)
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    assert (paradox.rifiuti, len(paradox.richieste), paradox.comandi) == (1, bussate, [])


async def test_a_quell_indirizzo_non_c_e_un_modulo_paradox(paradox: CentraleParadoxFinta, collegate) -> None:
    paradox.sito = "Un altro sito"
    paradox._pagina_d_accesso = lambda: "<html><head><title>Benvenuti</title></head></html>"
    with pytest.raises(ErroreConnessione):
        await collegate(paradox).leggi()
    assert paradox.chieste("/default.html") == 0


async def test_un_accesso_a_cui_il_modulo_risponde_a_modo_suo(paradox: CentraleParadoxFinta, collegate) -> None:
    # Una pagina senza titolo non dice né sì né no: non è un rifiuto delle credenziali.
    originale = paradox._default
    paradox._default = lambda richiesta: "<html><body>attendere</body></html>"
    with pytest.raises(ErroreConnessione):
        await collegate(paradox).leggi()
    paradox._default = originale
    # Un valore di sessione più lungo di quanto la cifratura del modulo regga.
    paradox.seme_fisso = "A" * 300
    with pytest.raises(ErroreConnessione):
        await collegate(paradox).leggi()
    assert paradox.chieste("/default.html") == 1
    paradox.seme_fisso = ""
    assert (await collegate(paradox).leggi()).aree[0].nome == "Casa"


# --- Il filo -------------------------------------------------------------------


async def test_centrale_spenta(paradox: CentraleParadoxFinta, collegate) -> None:
    marca = collegate(paradox)
    await paradox.ferma()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    with pytest.raises(ErroreConnessione):
        await marca.inserisci("1", "fuori", None)
    with pytest.raises(ErroreConnessione):
        await marca.disinserisci("1", None)
    # Chiudere una marca che non è mai entrata non bussa a nessuno.
    await marca.chiudi()


async def test_centrale_che_si_spegne_dopo(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    await paradox.ferma()
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    # Anche l'uscita non riesce, e non fa rumore.
    await marca.chiudi()


async def test_centrale_rotta(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.rotta = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()


async def test_centrale_che_si_rompe_dopo(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    paradox.rotta = True
    # Lo stato torna con un errore: si prova a rientrare, e non si riesce.
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert paradox.chieste("/login_page.html") == 2
    paradox.rotta = False
    # Riparata, non si rientra subito: è passato meno di un minuto dall'ultima prova.
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert paradox.chieste("/login_page.html") == 2
    with patch.object(modulo, "ATTESA_TRA_ACCESSI", 0):
        assert (await marca.leggi()).aree[0].nome == "Casa"
    assert paradox.accessi == 2


async def test_rientrata_ma_lo_stato_non_si_legge(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    paradox.muta_sullo_stato = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    # È rientrata una volta per vedere se bastava, e si è fermata lì.
    assert paradox.accessi == 2
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    assert paradox.accessi == 2


async def test_centrale_che_non_risponde_in_tempo(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    paradox.lenta = 0.5
    with patch.object(modulo, "TEMPO_MASSIMO", 0.05), pytest.raises(ErroreConnessione):
        await marca.leggi()
    paradox.lenta = 0
    assert (await marca.leggi()).aree[0].stato is StatoArea.DISINSERITA


class _SessioneCheNonApre:
    """Una sessione le cui prime connessioni non si aprono, come quando il
    modulo non sente chi bussa."""

    def __init__(self, vera: aiohttp.ClientSession, quante: int) -> None:
        self.vera = vera
        self.quante = quante
        self.bussate = 0

    def get(self, *argomenti, **altri):
        self.bussate += 1
        if self.quante:
            self.quante -= 1
            raise aiohttp.ConnectionTimeoutError("non apre")
        return self.vera.get(*argomenti, **altri)


async def test_una_connessione_che_non_si_apre_si_ritenta(
    paradox: CentraleParadoxFinta, sessione: aiohttp.ClientSession
) -> None:
    che_non_apre = _SessioneCheNonApre(sessione, modulo.RIPROVE_DI_CONNESSIONE)
    marca = Paradox(dati_di_prova(paradox), che_non_apre)
    assert (await marca.leggi()).aree[0].nome == "Casa"
    # Le due bussate a vuoto non sono arrivate al modulo; la terza sì.
    assert che_non_apre.bussate == len(paradox.richieste) + modulo.RIPROVE_DI_CONNESSIONE
    await marca.chiudi()
    # Ma non all'infinito.
    che_non_apre.quante = 99
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert che_non_apre.quante == 99 - 2 * (modulo.RIPROVE_DI_CONNESSIONE + 1)


async def test_la_pagina_con_i_nomi_arriva_dopo_un_momento(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.indice_non_pronto = 3
    assert [z.nome for z in (await marca.leggi()).zone] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]
    assert paradox.chieste("/index.html") == 4
    assert paradox.accessi == 1


async def test_la_pagina_con_i_nomi_non_arriva_mai(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.indice_non_pronto = 99
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert paradox.chieste("/index.html") == modulo.RIPROVE_DELL_INDICE + 1
    # Era entrata: esce, per non lasciare il modulo occupato.
    assert (paradox.accessi, paradox.uscite, paradox.dentro) == (1, 2, False)
    assert paradox.chieste("/statuslive.html") == 0


async def test_il_firmware_nuovo_non_ha_piu_queste_pagine(accendi, collegate) -> None:
    finta = await accendi(firmware_nuovo=True)
    marca = collegate(finta)
    with pytest.raises(NonSiPuo):
        await marca.leggi()
    # È entrata, ha visto che la pagina di stato non c'è, ed è uscita.
    assert (finta.accessi, finta.dentro) == (1, False)


async def test_entrata_ma_lo_stato_non_si_legge(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    paradox.muta_sullo_stato = True
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    # Appena entrata non rientra subito: un accesso solo.
    assert paradox.accessi == 1


# --- La sessione ---------------------------------------------------------------


async def test_quando_la_sessione_cade_si_rientra(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    paradox.scorda_la_sessione()
    paradox.apri(0)
    quadro = await marca.leggi()
    assert [z.nome for z in quadro.aperte()] == ["Porta ingresso"]
    assert paradox.accessi == 2


async def test_non_si_rientra_di_continuo(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    """Chi rientra butta fuori chi sta usando la pagina del modulo: la prima
    volta subito, poi non prima di un minuto."""
    await marca.leggi()
    paradox.scorda_la_sessione()
    await marca.leggi()
    paradox.scorda_la_sessione()
    with pytest.raises(ErroreOccupata):
        await marca.leggi()
    with pytest.raises(ErroreOccupata):
        await marca.inserisci("1", "fuori", None)
    assert (paradox.accessi, paradox.comandi) == (2, [])
    # Passato il minuto, rientra.
    with patch.object(modulo, "ATTESA_TRA_ACCESSI", 0):
        assert (await marca.leggi()).aree[0].nome == "Casa"
    assert paradox.accessi == 3


async def test_rientrando_i_nomi_si_rileggono(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    paradox.zone[5] = paradox._zona("Porta garage")
    assert len((await marca.leggi()).zone) == 3
    paradox.scorda_la_sessione()
    assert [z.nome for z in (await marca.leggi()).zone][-1] == "Porta garage"


async def test_rientrando_le_credenziali_non_vanno_piu(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    paradox.password = "cambiata"
    paradox.scorda_la_sessione()
    with pytest.raises(ErroreAccesso):
        await marca.leggi()
    with patch.object(modulo, "ATTESA_TRA_ACCESSI", 0), pytest.raises(ErroreAccesso):
        await marca.leggi()
    assert paradox.rifiuti == 1


async def test_la_sessione_cade_prima_di_un_comando(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    paradox.scorda_la_sessione()
    await marca.inserisci("1", "fuori", None)
    # Si rientra prima, non col comando in mano: il comando parte una volta sola.
    assert paradox.comandi == [(0, "r")]
    assert paradox.accessi == 2


async def test_un_rientro_non_riuscito_non_si_riprova_subito(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    paradox.scorda_la_sessione()
    paradox.indice_non_pronto = 99
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    paradox.indice_non_pronto = 0
    with pytest.raises(ErroreConnessione):
        await marca.leggi()
    assert paradox.accessi == 2
    with patch.object(modulo, "ATTESA_TRA_ACCESSI", 0):
        await marca.leggi()
    assert paradox.accessi == 3


async def test_i_segni_di_vita(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    with patch.object(modulo, "ATTESA_TRA_SEGNI", 0.01):
        # Prima di una lettura riuscita non si dà nessun segno.
        assert marca._segni is None
        await marca.leggi()
        await asyncio.sleep(0.15)
        assert paradox.segni >= 2
        assert ("/keep_alive.html", {"msgid": "1"}) in paradox.richieste
        # Un modulo che ai segni risponde male non ferma niente.
        paradox.rotta = True
        await asyncio.sleep(0.05)
        paradox.rotta = False
        assert (await marca.leggi()).aree[0].nome == "Casa"
        assert paradox.accessi == 1
        # Mentre si è fuori non se ne danno: la sessione non c'è, e si rientra alla prossima lettura.
        marca._dentro = False
        segni = paradox.segni
        await asyncio.sleep(0.05)
        assert paradox.segni == segni
        marca._dentro = True
        # Chiudendo si smette, e si esce.
        uscite = paradox.uscite
        await marca.chiudi()
        assert marca._segni is None
        assert (paradox.uscite, paradox.dentro) == (uscite + 1, False)
        segni = paradox.segni
        await asyncio.sleep(0.05)
        assert paradox.segni == segni


async def test_i_segni_di_vita_a_un_modulo_spento(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    with patch.object(modulo, "ATTESA_TRA_SEGNI", 0.01):
        await marca.leggi()
        await paradox.ferma()
        await asyncio.sleep(0.1)
        # Nessuno risponde, e i segni continuano senza rompersi.
        assert not marca._segni.done()
        with pytest.raises(ErroreConnessione):
            await marca.leggi()


async def test_senza_letture_i_segni_di_vita_smettono(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    with patch.object(modulo, "ATTESA_TRA_SEGNI", 0.01), patch.object(modulo, "SENZA_LETTURE", 0.05):
        await marca.leggi()
        await asyncio.sleep(0.2)
        assert marca._segni.done()
        segni = paradox.segni
        assert segni >= 1
        await asyncio.sleep(0.05)
        assert paradox.segni == segni
        # Alla prossima lettura riprendono.
        await marca.leggi()
        assert not marca._segni.done()


async def test_chiudendo_si_esce_e_poi_si_puo_rientrare(marca: Paradox, paradox: CentraleParadoxFinta) -> None:
    await marca.leggi()
    await marca.chiudi()
    assert (paradox.uscite, paradox.dentro) == (2, False)
    # Chiudere due volte non bussa due volte.
    await marca.chiudi()
    assert paradox.uscite == 2
    assert (await marca.leggi()).aree[0].nome == "Casa"
    assert paradox.accessi == 2


# --- La faccia comune ----------------------------------------------------------


async def test_la_finta_ha_la_faccia_di_tutte(paradox: CentraleParadoxFinta, sessione: aiohttp.ClientSession) -> None:
    dati = dati_di_prova(paradox)
    assert sorted(dati) == sorted(campo.chiave for campo in Paradox.CAMPI)
    assert (dati["host"], dati["port"]) == ("127.0.0.1", paradox.porta)
    assert Paradox.identita(dati) == f"127.0.0.1:{paradox.porta}"
    with collega(paradox):
        marca = Paradox(dati, sessione)
        await marca.apri()
        quadro = await marca.leggi()
        assert [a.nome for a in quadro.aree] == ["Casa"]
        assert quadro.aree[0].stato is StatoArea.DISINSERITA
        assert [(z.nome, z.aperta) for z in quadro.zone] == [
            ("Porta ingresso", False),
            ("Finestra cucina", False),
            ("IR soggiorno", False),
        ]
        await marca.inserisci(quadro.aree[0].id, "fuori", None)
        assert (await marca.leggi()).aree[0].stato is StatoArea.FUORI
        await marca.chiudi()
