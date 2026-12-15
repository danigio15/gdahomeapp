"""Una centrale Combivox finta: il sito di Amicaweb/Smartweb, in HTTP, su 127.0.0.1.

Risponde come il sito vero alle pagine che la marca usa (`login.cgi`,
`login2.cgi`, `reqProg.cgi`, `labelProgStato.xml`, `jscript9.js`,
`status9.xml`, `insAree.xml`, `execBypass.xml`); pagine, campi e posti nella
riga di stato sono quelli documentati in `marche/combivox.py`. La parola
d'accesso la disfa da sé, facendo al contrario i passi di chi entra, e ne tira
fuori il codice. Tiene il conto di quello che le è stato chiesto, così le
prove sanno che cosa è passato sul filo.

Quattro cose del sito vero il riferimento non le dice, e qui sono scelte della
finta: come si chiama il biscotto, che cosa c'è nelle risposte ai comandi (qui
niente), quanto è lunga la riga di stato di ogni modello, e che cosa succede
quando le si chiede di inserire con una zona aperta (qui non inserisce, e non
lo dice).
"""

from __future__ import annotations

import asyncio
import base64
import binascii
from collections.abc import Callable, Iterable, Sequence
import contextlib
import secrets
from unittest.mock import patch
from urllib.parse import parse_qs

from aiohttp import web

CODICE = "246810"
TIPO = "AMICA 64 GSM"
WEB = "Amicaweb"
MODELLO = "Amica 64 GSM (Amicaweb)"
BISCOTTO = "sid"

PERMUTA_DELL_ACCESSO = (2, 7, 6, 1, 4, 5, 8, 3)
PERMUTA_DEL_COMANDO = (7, 1, 6, 2, 8, 4, 3, 5)

_PAGINA_D_INGRESSO = (
    "<!DOCTYPE html>\n<html><head><title>Login</title></head>"
    '<body><form action="login.cgi" method="post"><input name="Basic"></form></body></html>'
)
_VUOTA = '<?xml version="1.0" encoding="UTF-8"?>\n<response></response>'


def codice_della_parola(parola: str, permuta: Sequence[int]) -> str | None:
    """Disfa una parola d'accesso: torna il codice, o `None` se non è una parola."""
    if len(parola) != 18 or not parola.isdecimal():
        return None
    mossa = [int(cifra) for cifra in parola[10:]]
    if sorted(mossa) != list(range(8)):
        return None
    seconda = [""] * 8
    for posto, da in enumerate(mossa):
        seconda[da] = parola[2 + posto]
    prima = [""] * 8
    for posto, da in enumerate(permuta):
        prima[da - 1] = seconda[posto]
    return "".join(prima)[:6]


def codice_del_basic(basic: str, utente: str, permuta: Sequence[int]) -> str | None:
    try:
        chi, _, parola = base64.b64decode(basic, validate=True).decode("ascii").partition(":")
    except (binascii.Error, UnicodeDecodeError):
        return None
    return codice_della_parola(parola, permuta) if chi == utente else None


def maschera(numeri: Iterable[int], lunga: int = 40) -> str:
    """Un bit per zona (o area), contando da 1, in esadecimale."""
    campo = bytearray(lunga)
    for numero in numeri:
        campo[(numero - 1) // 8] |= 1 << ((numero - 1) % 8)
    return campo.hex().upper()


class CentraleCombivoxFinta:
    def __init__(self) -> None:
        self.codice = CODICE
        self.tipo, self.web = TIPO, WEB
        self.aree: dict[int, str] = {1: "Casa"}
        self.zone: dict[int, str] = {1: "Porta ingresso", 2: "Finestra cucina", 3: "IR soggiorno"}
        self.inserite: set[int] = set()
        self.aperte: set[int] = set()
        self.escluse: set[int] = set()
        self.memoria: set[int] = set()
        self.suona = False
        self.in_ingresso = False
        self.in_uscita = False
        # Con il tempo d'uscita, dopo un inserimento resta «in uscita» finché non glielo si toglie.
        self.tempo_d_uscita = False
        self.anomalie = 0
        # Com'è fatta la riga di stato: dove sta il segnale, quanto è lunga,
        # di quanto sono spostate le zone aperte (4 nella Elisa 24 GSM con Smartweb).
        self.segnale = 96
        self.lunghezza = 1506
        self.sfasamento = 0
        # Per le prove: quante volte ancora…
        self.senza_biscotto = 0  # …`login2.cgi` non dà il biscotto
        self.nomi_lenti = 0  # …`labelProgStato.xml` non è pronto
        self.pigra = 0  # …lo stato resta com'era dopo un comando
        self.rimanda = 0  # …in allarme risponde RESEND
        self.aspetta = 0  # …in allarme risponde WAIT
        self.subito = False  # in allarme disinserisce al primo colpo
        self.rimbalza = False  # `login2.cgi` dà il biscotto e rimanda alla prima pagina
        self.rotta = False  # risponde 500 a tutto
        self.lenta = 0.0  # quanti secondi ci mette a rispondere
        self.stato_rotto = False  # `status9.xml` non ha una riga di stato
        self.sessioni: set[str] = set()
        self.accessi = 0
        self.richieste: list[str] = []
        self.provenienze: dict[str, str] = {}
        self.comandi: list[tuple[str, str]] = []
        self._bussate: set[str] = set()
        self._nomi_pronti = False
        self._in_coda: list[list] = []
        self._parola_in_attesa = ""
        self._runner: web.AppRunner | None = None
        self.porta = 0

    # --- Per le prove ----------------------------------------------------------

    def apri(self, zona: int, aperta: bool = True) -> None:
        (self.aperte.add if aperta else self.aperte.discard)(zona)

    def scatta(self, zona: int) -> None:
        """Suona, per quella zona: che resta in memoria."""
        self.suona = True
        self.memoria.add(zona)

    def condizione(self) -> str:
        if self.suona:
            return "8C"
        if self.in_ingresso:
            return "8D"
        return "0E" if self.in_uscita else "0C"

    def si(self) -> str:
        """La riga di stato, in esadecimale."""
        riga = ["0"] * self.lunghezza
        dove = self.segnale

        def scrivi(da: int, che: str) -> None:
            # Una riga corta finisce dove finisce: quello che non ci sta non c'è.
            if da + len(che) <= self.lunghezza:
                riga[da : da + len(che)] = che

        scrivi(0, "031600FFFFFF05091DFF")
        scrivi(dove - 32, self.condizione())
        scrivi(dove - 28, "04")
        scrivi(dove - 12, f"{sum(1 << (n - 1) for n in self.inserite):04X}")
        scrivi(dove, "FFFFFF0101")
        scrivi(dove + 90, "FFFF")
        scrivi(dove + 10 + self.sfasamento, maschera(self.aperte)[: 80 - self.sfasamento])
        scrivi(dove + 94, maschera(set(range(1, 321)) - self.escluse))
        scrivi(dove + 174, "FFFF")
        scrivi(dove + 346, f"{self.anomalie:02X}")
        if self.lunghezza - 84 >= dove + 348:
            scrivi(self.lunghezza - 84, maschera(self.memoria))
        return "".join(riga)

    def _esegui(self, cosa: Callable[[], None]) -> None:
        if self.pigra:
            self._in_coda.append([self.pigra, cosa])
        else:
            cosa()

    def _inserisci(self, volute: set[int], modo: int) -> None:
        if self.suona:
            return  # in allarme `insAree.xml` non viene ascoltato
        if volute - self.inserite:
            aperte = (self.aperte & set(self.zone)) - self.escluse
            if aperte and modo != 1:
                return
            self.escluse |= aperte
            self.in_uscita = self.tempo_d_uscita
        self.inserite = volute & set(self.aree)
        if not self.inserite:
            self.in_uscita = self.in_ingresso = False

    def _disinserisci_tutto(self) -> None:
        self.inserite = set()
        self.suona = self.in_uscita = self.in_ingresso = False

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        app = web.Application(middlewares=[self._ogni_richiesta])
        app.router.add_post("/login.cgi", self._login)
        app.router.add_post("/login2.cgi", self._login2)
        app.router.add_get("/index.htm", self._prima_pagina)
        app.router.add_get("/reqProg.cgi", self._prepara)
        app.router.add_post("/reqProg.cgi", self._in_allarme)
        app.router.add_get("/labelProgStato.xml", self._nomi)
        app.router.add_get("/jscript9.js", self._jscript)
        app.router.add_get("/status9.xml", self._stato)
        app.router.add_post("/insAree.xml", self._ins_aree)
        app.router.add_post("/execBypass.xml", self._bypass)
        self._runner = web.AppRunner(app)
        await self._runner.setup()
        sito = web.TCPSite(self._runner, "127.0.0.1", 0)
        await sito.start()
        self.porta = self._runner.addresses[0][1]

    async def ferma(self) -> None:
        if self._runner is not None:
            await self._runner.cleanup()
            self._runner = None

    @web.middleware
    async def _ogni_richiesta(self, richiesta: web.Request, handler) -> web.StreamResponse:
        self.richieste.append(f"{richiesta.method} {richiesta.path_qs}")
        self.provenienze[richiesta.path_qs] = richiesta.headers.get("Referer", "")
        if self.lenta:
            await asyncio.sleep(self.lenta)
        if self.rotta:
            return web.Response(status=500)
        return await handler(richiesta)

    def _dentro(self, richiesta: web.Request) -> bool:
        return richiesta.cookies.get(BISCOTTO) in self.sessioni

    @staticmethod
    def _ingresso() -> web.Response:
        return web.Response(text=_PAGINA_D_INGRESSO, content_type="text/html")

    @staticmethod
    def _xml(testo: str = _VUOTA) -> web.Response:
        return web.Response(text=testo, content_type="text/xml")

    async def _login(self, richiesta: web.Request) -> web.Response:
        modulo = await richiesta.post()
        basic = str(modulo.get("Basic", ""))
        if richiesta.rel_url.raw_query_string == f"Basic%20{basic}":
            self._bussate.add(basic)
        return web.Response(text="", content_type="text/html")

    async def _login2(self, richiesta: web.Request) -> web.Response:
        modulo = await richiesta.post()
        basic = str(modulo.get("Basic", ""))
        # La stessa parola di `login.cgi`, nell'indirizzo e nel modulo.
        if richiesta.rel_url.raw_query_string != f"Basic%20{basic}" or basic not in self._bussate:
            return self._ingresso()
        if codice_del_basic(basic, "admin", PERMUTA_DELL_ACCESSO) != self.codice:
            return self._ingresso()
        if self.senza_biscotto > 0:
            self.senza_biscotto -= 1
            return self._ingresso()
        sessione = secrets.token_hex(8)
        self.sessioni.add(sessione)
        self.accessi += 1
        risposta = web.Response(text="", content_type="text/html")
        if self.rimbalza:
            risposta = web.Response(status=302, headers={"Location": "/index.htm"})
        risposta.set_cookie(BISCOTTO, sessione)
        return risposta

    async def _prima_pagina(self, richiesta: web.Request) -> web.Response:
        return web.Response(text="<html><body>Combivox</body></html>", content_type="text/html")

    async def _prepara(self, richiesta: web.Request) -> web.Response:
        if not self._dentro(richiesta):
            return self._ingresso()
        if richiesta.query.get("id") == "9":
            self._nomi_pronti = True
        # Il sito vero qui risponde con una pagina: non è la porta d'ingresso.
        return web.Response(text="<html><body>OK</body></html>", content_type="text/html")

    async def _nomi(self, richiesta: web.Request) -> web.Response:
        if not self._dentro(richiesta):
            return self._ingresso()
        if not self._nomi_pronti:
            return web.Response(status=404)
        if self.nomi_lenti > 0:
            self.nomi_lenti -= 1
            return web.Response(status=503)
        voci = [f"<a{n}>{self.aree.get(n, '').encode().hex().upper()}</a{n}>" for n in range(1, 9)]
        voci += [f"<z{n}>{self.zone.get(n, '').encode().hex().upper()}</z{n}>" for n in range(1, 65)]
        return self._xml(f'<?xml version="1.0" encoding="UTF-8"?>\n<response>{"".join(voci)}</response>')

    async def _jscript(self, richiesta: web.Request) -> web.Response:
        testo = f'var numZone = 64;\nvar vertype = "{self.tipo}";\n'
        if self.web:
            testo += f"var typWeb = '{self.web}';\n"
        return web.Response(text=testo + "function avvia() {}\n", content_type="application/javascript")

    async def _stato(self, richiesta: web.Request) -> web.Response:
        if not self._dentro(richiesta):
            return self._ingresso()
        for voce in list(self._in_coda):
            if voce[0] <= 0:
                self._in_coda.remove(voce)
                voce[1]()
            else:
                voce[0] -= 1
        if self.stato_rotto:
            return self._xml("<response><cd>0F0C1A0A1E00</cd></response>")
        return self._xml(
            f'<?xml version="1.0" encoding="UTF-8"?>\n<response><cd>0F0C1A0A1E00</cd><si>{self.si()}</si></response>'
        )

    async def _ins_aree(self, richiesta: web.Request) -> web.Response:
        corpo = await richiesta.text()
        if not self._dentro(richiesta):
            return self._ingresso()
        self.comandi.append(("/insAree.xml", corpo))
        campi = parse_qs(corpo)
        try:
            bit, modo = int(campi["bIns0"][0]), int(campi["fIns"][0])
        except (KeyError, ValueError):
            return web.Response(status=400)
        if campi.get("idc") != ["49"]:
            return web.Response(status=400)
        volute = {n for n in range(1, 9) if bit >> (n - 1) & 1}
        self._esegui(lambda: self._inserisci(volute, modo))
        return self._xml()

    async def _bypass(self, richiesta: web.Request) -> web.Response:
        corpo = await richiesta.text()
        if not self._dentro(richiesta):
            return self._ingresso()
        self.comandi.append(("/execBypass.xml", corpo))
        campi = parse_qs(corpo)
        try:
            zona = int(campi["nCmd"][0])
        except (KeyError, ValueError):
            return web.Response(status=400)
        if campi.get("idc") != ["49"]:
            return web.Response(status=400)
        # Uno scambio: esclusa se era inclusa, inclusa se era esclusa.
        self._esegui(lambda: self.escluse.symmetric_difference_update({zona}))
        return self._xml()

    async def _in_allarme(self, richiesta: web.Request) -> web.Response:
        corpo = await richiesta.text()
        if not self._dentro(richiesta):
            return self._ingresso()
        self.comandi.append((richiesta.path_qs, corpo))
        # `txt_zip=Basic=<base64>&hTxt=Basic=<base64>&ncc=6`, scritto così com'è.
        pezzi = dict(pezzo.split("=", 1) for pezzo in corpo.split("&") if "=" in pezzo)
        basic = pezzi.get("txt_zip", "").removeprefix("Basic=")
        in_regola = (
            pezzi.get("hTxt") == pezzi.get("txt_zip")
            and pezzi.get("ncc") == "6"
            and richiesta.content_type == "text/plain"
        )
        passo = richiesta.query.get("req")
        if passo == "255":
            if not in_regola or codice_del_basic(basic, "combivox", PERMUTA_DEL_COMANDO) != self.codice:
                return web.Response(text="RESEND")
            if self.rimanda > 0:
                self.rimanda -= 1
                return web.Response(text="RESEND")
            if self.subito:
                self._esegui(self._disinserisci_tutto)
                return web.Response(text="REDIRECT")
            self._parola_in_attesa = basic
            return web.Response(text="WAIT")
        if passo == "0":
            if not basic or basic != self._parola_in_attesa:
                return web.Response(text="RESEND")
            if self.aspetta > 0:
                self.aspetta -= 1
                return web.Response(text="WAIT")
            self._parola_in_attesa = ""
            self._esegui(self._disinserisci_tutto)
            return web.Response(text="REDIRECT")
        return web.Response(status=400)


def dati_di_prova(finta: CentraleCombivoxFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    return {"host": "127.0.0.1", "port": finta.porta, "codice": CODICE}


def collega(finta: CentraleCombivoxFinta) -> contextlib.AbstractContextManager:
    """Alla finta la marca arriva da sé; qui si tolgono solo le attese, che sul sito vero sono secondi."""
    return patch.multiple(
        "custom_components.gdahome_antifurto.marche.combivox",
        ATTESA_DOPO_L_ACCESSO=0,
        ATTESA_DEL_BISCOTTO=0,
        ATTESA_DEI_NOMI=0,
        ATTESA_FRA_I_TENTATIVI_DEI_NOMI=0,
        ATTESA_DELL_EFFETTO=0,
        ATTESA_SE_RIMANDA=0,
        ATTESA_SE_ASPETTA=0,
    )
