"""Una centrale Paradox finta: le pagine web del suo modulo di rete, in HTTP, su 127.0.0.1.

Risponde come il modulo IP100/IP150 (firmware fino al 3.x) a `login_page.html`,
`default.html`, `index.html`, `statuslive.html`, `keep_alive.html` e
`logout.html`: il formato è quello documentato in `marche/paradox.py`. Con
`firmware_nuovo=True` fa il modulo col firmware nuovo (il 5.x), che fa entrare ma
la pagina di stato non ce l'ha più (404).

Come il modulo vero tiene una sessione sola e senza biscotti, e a un comando
non dice mai di no: con una zona aperta semplicemente non inserisce. L'accesso
lo verifica facendo il conto per conto suo, con un RC4 e un MD5 scritti qui e
non presi dalla marca: se i due non sono d'accordo, non si entra.

Che cosa risponda un modulo vero a un accesso sbagliato, a un comando, a un
segno di vita e a chi non ha più la sessione il riferimento non l'ha mai
catturato: qui a chi non è dentro torna la pagina d'accesso (è quello che il
riferimento presume), e le altre risposte sono riempitivi. Tiene il conto di
quello che le è stato chiesto, così le prove sanno che cosa è passato sul filo.
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
import json
import secrets
from unittest.mock import patch

from aiohttp import web

UTENTE = "246810"
PASSWORD = "prova-di-casa"

POSTI_DI_ZONA = 32
TITOLO_DA_DENTRO = "Paradox IP Module"

# `value` di un comando → il numero che l'area prende in `tbl_useraccess`.
_INSERITA = {"r": 2, "s": 5, "p": 4}
_TEMPO_D_USCITA = 7
_APERTA = (1, 2, 4, 6, 9)


def _md5(testo: str) -> str:
    return hashlib.md5(testo.encode("latin-1"), usedforsecurity=False).hexdigest().upper()


def _decifra(chiave: str, cifrato: str) -> str | None:
    """Il verso contrario dell'RC4 del modulo: da `u` all'utente. Vale per
    utenti di sole lettere a un byte, due cifre esadecimali l'una."""
    try:
        grezzo = bytes.fromhex(cifrato)
    except ValueError:
        return None
    scatola = bytearray(range(256))
    b = 0
    for a in reversed(range(len(chiave))):
        b = (b + ord(chiave[a]) + scatola[a]) & 0xFF
        scatola[a], scatola[b] = scatola[b], scatola[a]
    chiaro = []
    b = 0
    for n, byte in enumerate(grezzo):
        a = n & 0xFF
        b = (b + scatola[a]) & 0xFF
        scatola[a], scatola[b] = scatola[b], scatola[a]
        chiaro.append(chr(byte ^ scatola[(scatola[a] + scatola[b]) & 0xFF]))
    return "".join(chiaro)


class CentraleParadoxFinta:
    def __init__(self, *, firmware_nuovo: bool = False) -> None:
        self.firmware_nuovo = firmware_nuovo
        self.utente = UTENTE
        self.password = PASSWORD
        self.sito = "Casa mia"
        # Il numero di `tbl_useraccess` di ogni area: 1 disinserita, 0 non c'è.
        self.aree: list[dict] = [{"nome": "Casa", "stato": 1}, {"nome": "", "stato": 0}]
        # Come in una centrale vera, i posti non sono tutti presi né in fila.
        self.zone: list[dict | None] = [None] * POSTI_DI_ZONA
        self.zone[0] = self._zona("Porta ingresso")
        self.zone[1] = self._zona("Finestra cucina")
        self.zone[3] = self._zona("IR soggiorno")
        self.allarmi: list[int] = []  # gli indici delle aree che suonano
        self.guasti: list[int] = []  # gli indici dei guasti accesi
        self.nomi_dei_guasti = ["Guasto di rete", "Guasto di batteria", "Sirena scollegata"]
        self.dentro = False
        self.seme = ""  # il valore di sessione dell'ultima pagina d'accesso
        self.seme_fisso = ""  # se scritto, è sempre quello
        self.accessi = 0
        self.rifiuti = 0
        self.uscite = 0
        self.segni = 0  # quanti segni di vita sono arrivati da dentro
        self.comandi: list[tuple[int, str]] = []  # (indice dell'area, lettera)
        self.richieste: list[tuple[str, dict[str, str]]] = []
        self.testate: list[tuple[str, dict[str, str]]] = []
        self.indice_non_pronto = 0  # quante volte ancora `index.html` non è pronta
        self.tempo_uscita = False  # inserendo resta in tempo d'uscita
        self.sorda = 0  # quanti comandi ancora riceve senza fare niente (-1: sempre)
        self.rotta = False  # risponde 500 a tutto
        self.rotta_ai_comandi = False  # risponde 500 ai comandi soltanto
        self.cade_al_comando = False  # la sessione cade proprio quando arriva un comando
        self.muta_sullo_stato = False  # la pagina di stato arriva senza tabelle
        self.lenta = 0.0  # quanti secondi ci mette a rispondere
        self._runner: web.AppRunner | None = None
        self.porta = 0

    @staticmethod
    def _zona(nome: str, aree: int = 1) -> dict:
        return {"nome": nome, "aree": aree, "stato": 0}

    # --- Per le prove ----------------------------------------------------------

    def apri(self, posto: int, aperta: bool = True) -> None:
        self.zone[posto]["stato"] = 1 if aperta else 0

    def aggiungi_area(self, nome: str) -> int:
        """Dà un nome e uno stato alla prima area libera. Torna il suo indice."""
        indice = next((i for i, area in enumerate(self.aree) if not area["stato"]), len(self.aree))
        if indice == len(self.aree):
            self.aree.append({})
        self.aree[indice] = {"nome": nome, "stato": 1}
        return indice

    def scorda_la_sessione(self) -> None:
        """Come quando qualcuno entra dal browser, o il modulo riparte."""
        self.dentro = False

    def chieste(self, percorso: str) -> int:
        return sum(1 for chiesto, _ in self.richieste if chiesto == percorso)

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        app = web.Application()
        for percorso, pagina in (
            ("/login_page.html", "_login_page"),
            ("/default.html", "_default"),
            ("/index.html", "_index"),
            ("/statuslive.html", "_statuslive"),
            ("/keep_alive.html", "_keep_alive"),
            ("/logout.html", "_logout"),
        ):
            app.router.add_get(percorso, self._servi(pagina))
        self._runner = web.AppRunner(app, shutdown_timeout=0.1)
        await self._runner.setup()
        sito = web.TCPSite(self._runner, "127.0.0.1", 0)
        await sito.start()
        self.porta = self._runner.addresses[0][1]

    async def ferma(self) -> None:
        if self._runner is not None:
            await self._runner.cleanup()
            self._runner = None

    def _servi(self, pagina: str):
        """La pagina si cerca per nome a ogni richiesta: così una prova può
        cambiarne una anche a centrale accesa."""

        async def servi(richiesta: web.Request) -> web.Response:
            self.richieste.append((richiesta.path, dict(richiesta.query)))
            self.testate.append((richiesta.path, dict(richiesta.headers)))
            if self.lenta:
                await asyncio.sleep(self.lenta)
            if self.rotta:
                return web.Response(status=500, text="errore")
            risposta = getattr(self, pagina)(richiesta)
            if isinstance(risposta, web.Response):
                return risposta
            return web.Response(text=risposta, content_type="text/html", charset="utf-8")

        return servi

    # --- Le pagine -------------------------------------------------------------

    def _pagina_d_accesso(self) -> str:
        self.seme = self.seme_fisso or secrets.token_hex(8).upper()
        return (
            "<html><head><meta http-equiv='content-type' content='text/html; charset=UTF-8' />"
            "<script type='text/javascript' src='commun.js'></script>"
            f"<title>{self.sito}</title></head><body><div id='LOGIN'></div>"
            "<script type='text/javascript'>document.getElementById('LOGIN').innerHTML = "
            f'loginaff("{self.seme}",0,"{self.sito}","","user",1);logininit("user");</script></body></html>'
        )

    def _login_page(self, richiesta: web.Request) -> str:
        return self._pagina_d_accesso()

    def _default(self, richiesta: web.Request) -> str:
        # Il conto dell'accesso, rifatto qui: la chiave è l'MD5 della password
        # più il valore di sessione dato con l'ultima pagina d'accesso.
        chiave = _md5(self.password) + self.seme
        buone = bool(self.seme) and (
            richiesta.query.get("p") == _md5(chiave) and _decifra(chiave, richiesta.query.get("u", "")) == self.utente
        )
        # Il valore di sessione vale una volta sola.
        self.seme = ""
        self.dentro = buone
        if not buone:
            self.rifiuti += 1
            return self._pagina_d_accesso()
        self.accessi += 1
        return (
            '<html><head><meta http-equiv="content-type"content="text/html; charset=UTF-8"/>'
            f"<title>{TITOLO_DA_DENTRO}</title></head>"
            '<frameset cols="100%,0"><frame src="waitaff.html"name="mainframe"/>'
            '<frame src="waitlive.html"name="liveframe"/></frameset></html>'
        )

    @staticmethod
    def _tabella(nome: str, valori: list, *, tra_virgolette: bool = False) -> str:
        """`nome = new Array(…);` come lo scrive il modulo."""
        if tra_virgolette:
            valori = [str(valore) for valore in valori]
        return f"{nome} = new Array({','.join(json.dumps(valore, ensure_ascii=False) for valore in valori)});"

    def _index(self, richiesta: web.Request) -> str | web.Response:
        if not self.dentro:
            return self._pagina_d_accesso()
        if self.indice_non_pronto:
            self.indice_non_pronto -= 1
            return "<html><head><title></title></head><body>attendere</body></html>"
        zone: list = []
        for zona in self.zone:
            # Un posto vuoto: nessuna area, e uno spazio per nome.
            zone += [zona["aree"], zona["nome"]] if zona else [0, " "]
        return (
            "<html><head><title></title><script type='text/javascript'>\n"
            f'top.document.title="{self.sito}";\nvar ProductID="26";\nvar ArmOnly="0";\n'
            f"{self._tabella('tbl_areanam', [area['nome'] for area in self.aree])}\n"
            f"{self._tabella('tbl_zone', zone)}\n"
            f"{self._tabella('tbl_troublename', [*self.nomi_dei_guasti, ''])}\n"
            "</script></head><frameset id='fsIndex' cols='*,240,500,260,*'>"
            "<frame src='menu.html' name='contents'></frameset></html>"
        )

    def _statuslive(self, richiesta: web.Request) -> str | web.Response:
        if self.firmware_nuovo:
            return web.Response(status=404, text="Not Found")
        if not self.dentro:
            return self._pagina_d_accesso()
        if self.rotta_ai_comandi and richiesta.query:
            return web.Response(status=500, text="errore")
        if self.cade_al_comando and richiesta.query:
            self.dentro = False
            return self._pagina_d_accesso()
        self._comando(richiesta.query)
        if self.muta_sullo_stato:
            return "<html><body>nessuna tabella</body></html>"
        return (
            '<html><head></head><body><form name="statuslive" action="statuslive.html" method="get">'
            "<input type='hidden' name='area' /><input type='hidden' name='value'></form>"
            "<script type='text/javascript'>var hebrew = \"0\";\n"
            f"{self._tabella('tbl_statuszone', [zona['stato'] if zona else 0 for zona in self.zone])}"
            'var stayd="0";var option="29";'
            f"{self._tabella('tbl_useraccess', [area['stato'] for area in self.aree])}"
            f"{self._tabella('tbl_alarmes', self.allarmi, tra_virgolette=True)}"
            f"{self._tabella('tbl_troubles', self.guasti, tra_virgolette=True)}"
            "top.updatedata(tbl_useraccess,tbl_statuszone,stayd,option);\n"
            "setTimeout('window.location.replace(\"statuslive.html\")',2000);\n"
            "</script></body></html>"
        )

    def _keep_alive(self, richiesta: web.Request) -> str:
        if not self.dentro:
            return self._pagina_d_accesso()
        self.segni += 1
        return ""

    def _logout(self, richiesta: web.Request) -> str:
        self.uscite += 1
        self.dentro = False
        return "<html><body></body></html>"

    # --- I comandi -------------------------------------------------------------

    def _comando(self, domanda) -> None:
        lettera, area = domanda.get("value", ""), domanda.get("area", "")
        if lettera not in (*_INSERITA, "d") or not area.isdecimal():
            return
        indice = int(area)
        self.comandi.append((indice, lettera))
        if self.sorda:
            self.sorda -= 1 if self.sorda > 0 else 0
            return
        if indice >= len(self.aree) or not self.aree[indice]["stato"]:
            return
        if lettera == "d":
            self.aree[indice]["stato"] = 1
            self.allarmi = [a for a in self.allarmi if a != indice]
            return
        # Con una zona aperta in quell'area non inserisce, e non lo dice.
        if any(zona and zona["stato"] in _APERTA and zona["aree"] >> indice & 1 for zona in self.zone):
            return
        self.aree[indice]["stato"] = _TEMPO_D_USCITA if self.tempo_uscita else _INSERITA[lettera]


def dati_di_prova(finta: CentraleParadoxFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    return {"host": "127.0.0.1", "port": finta.porta, "utente": finta.utente, "password": finta.password}


def collega(finta: CentraleParadoxFinta | None) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi alla finta: niente. Ma le attese
    che il modulo vero vuole dopo l'accesso e dopo un comando, qui no."""
    return patch.multiple(
        "custom_components.gdahome_antifurto.marche.paradox",
        ATTESA_DELL_INDICE=0,
        ATTESA_DOPO_COMANDO=0,
    )
