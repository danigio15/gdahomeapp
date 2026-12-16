"""Una centrale Lince finta: il pannello web del modulo EuroNET, in HTTP, su 127.0.0.1.

Risponde come il modulo vero alle pagine che la marca usa (`status.xml`,
`index.htm`, `login.html`, `logout.html`, `NoLogin.html`, `ingresso-filari.html`,
`ingresso-radio.html`; il formato è quello documentato in `marche/lince.py`).
Compone le risposte e legge il codice cifrato per conto suo, senza il codice
della marca. Tiene il conto di quello che le è stato chiesto, così le prove
sanno che cosa è passato sul filo.

Due cose il riferimento non le dice, e qui sono un'ipotesi che si può girare:
che cosa fa la centrale quando le si chiede di inserire con una zona aperta
(`inserisce_con_aperte`: di serie non inserisce), e se i programmi chiesti
prendono il posto di quelli già inseriti o si sommano (`somma`: di serie
prendono il posto).
"""

from __future__ import annotations

import base64
import contextlib
import html
import random
from unittest.mock import patch

from aiohttp import web

PASSWORD = "modulo-di-prova"
CODICE = "246810"
INSTALLATORE = "135790"
PROGRAMMI = ("G1", "G2", "G3", "GEXT")
_LETTERA = {"G1": "1", "G2": "2", "G3": "3", "GEXT": "4"}
_CASELLA = {"G1": "G1_i", "G2": "G2_i", "G3": "G3_i", "GEXT": "Ge_i"}

_XML = (
    '<?xml version="1.0" encoding="utf-8"?>\n'
    "<response><dtime>{ora}</dtime><gstate>{gstate}</gstate><in_state>{in_state}</in_state>"
    "<aview>0</aview></response>"
)
_SENZA_SESSIONE = (
    "<html><head><title>EuroNET</title></head><body>"
    '<form method="post" action="NoLogin.html"><p>Un altro utente è collegato.</p>'
    '<input type="hidden" name="Login" value="force"><input type="submit" value="Forza"></form>'
    "</body></html>"
)


class CentraleLinceFinta:
    def __init__(self) -> None:
        self.password = PASSWORD
        self.codice = CODICE
        self.installatore = INSTALLATORE
        self.programmi: set[str] = set()
        self.filari: dict[int, dict] = {
            1: self._filare("Porta ingresso", ("G1", "G2", "G3")),
            2: self._filare("Finestra cucina", ("G1", "G2", "G3")),
            3: self._filare("IR soggiorno", ("G3",)),
        }
        self.radio: dict[int, dict] = {}
        # Lo stato dell'impianto.
        self.rete = True
        self.batteria = True
        self.allarme = False
        self.guasto = False
        self.servizio = False
        self.sabotaggio_centrale = False
        self.sabotaggio_ingresso = False
        self.sabotaggio_bus = False
        self.sabotaggio_ingressi = False
        self.fusibile_saltato = False
        self.versione = 200
        # Chi tiene la sessione del pannello: nessuno, «utente», «installatore»,
        # o «altro» (qualcuno entrato dal browser).
        self.dentro: str | None = None
        self.chiavi: list[int] = []
        self._dado = random.Random(20261215)
        # Come si comporta.
        self.rotta = False  # risponde 500 a tutto
        self.rinvia = True  # la pagina «senza sessione» arriva con un rinvio (302)
        self.con_biscotto = False  # la sessione è di chi riporta il biscotto dato all'accesso
        self.chiavi_corte = 0  # quante volte ancora `index.htm` dà le chiavi a metà
        self.non_pronte = 0  # quante pagine di zona ancora rispondono «In attesa»
        self.lenta = 0  # dopo quante letture dello stato un comando fa effetto
        self.sorda = False  # prende i comandi e non fa niente
        self.inserisce_con_aperte = False
        self.somma = False
        self.stato_storto: str | None = None  # un `in_state` messo al posto di quello vero
        # Quello che è passato sul filo.
        self.richieste: list[tuple[str, str, str]] = []
        self.accessi: list[str] = []  # i codici arrivati a `login.html`, già in chiaro
        self.comandi: list[tuple[str, ...]] = []
        self.forzature = 0
        self.uscite = 0
        self._in_arrivo: tuple[set[str], int] | None = None
        self._biscotto = ""
        self._runner: web.AppRunner | None = None
        self.porta = 0

    @staticmethod
    def _filare(nome: str, programmi: tuple[str, ...]) -> dict:
        return {
            "nome": nome,
            "programmi": programmi,
            "aperta": False,
            "esclusa": False,
            "allarme_24h": False,
            "memoria_24h": False,
            "memoria_allarme": False,
        }

    # --- Per le prove ----------------------------------------------------------

    def apri(self, numero: int, aperta: bool = True) -> None:
        self.filari[numero]["aperta"] = aperta

    def aggiungi_filare(self, numero: int, nome: str, programmi: tuple[str, ...] = PROGRAMMI) -> dict:
        self.filari[numero] = self._filare(nome, programmi)
        return self.filari[numero]

    def aggiungi_radio(self, numero: int, nome: str) -> dict:
        self.radio[numero] = {
            "nome": nome,
            "aperta": False,
            "allarme_24h": False,
            "memoria_24h": False,
            "memoria_allarme": False,
            "supervisione": False,
            "batteria": False,
        }
        return self.radio[numero]

    def percorsi(self) -> list[str]:
        return [f"{metodo} {percorso}" for metodo, percorso, _ in self.richieste]

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        app = web.Application(middlewares=[self._portineria])
        app.router.add_get("/index.htm", self._index)
        app.router.add_post("/login.html", self._login)
        app.router.add_post("/logout.html", self._logout)
        app.router.add_route("*", "/NoLogin.html", self._nologin)
        app.router.add_post("/status.xml", self._status)
        app.router.add_get("/ingresso-filari.html", self._ingresso_filare)
        app.router.add_get("/ingresso-radio.html", self._ingresso_radio)
        self._runner = web.AppRunner(app)
        await self._runner.setup()
        sito = web.TCPSite(self._runner, "127.0.0.1", 0)
        await sito.start()
        self.porta = self._runner.addresses[0][1]

    async def ferma(self) -> None:
        if self._runner is not None:
            await self._runner.cleanup()

    @web.middleware
    async def _portineria(self, richiesta: web.Request, handler) -> web.StreamResponse:
        """Tiene il conto, e prima di tutto vuole l'accesso del modulo."""
        corpo = await richiesta.text()
        self.richieste.append((richiesta.method, richiesta.path_qs.lstrip("/"), corpo))
        if self.rotta:
            return web.Response(status=500)
        atteso = "Basic " + base64.b64encode(f"admin:{self.password}".encode()).decode()
        if richiesta.headers.get("Authorization") != atteso:
            return web.Response(status=401, headers={"WWW-Authenticate": 'Basic realm="EuroNET"'})
        return await handler(richiesta)

    def _sua(self, richiesta: web.Request) -> bool:
        """Se chi chiede è quello che tiene la sessione."""
        if self.dentro not in ("utente", "installatore"):
            return False
        return not self.con_biscotto or richiesta.cookies.get("sessione") == self._biscotto

    def _di_un_altro(self) -> web.Response | None:
        """Quando la sessione è di un altro ogni pagina porta a `NoLogin.html`."""
        if self.dentro != "altro":
            return None
        if self.rinvia:
            return web.Response(status=302, headers={"Location": "/NoLogin.html"})
        return web.Response(text=_SENZA_SESSIONE.replace("EuroNET", "NoLogin"), content_type="text/html")

    async def _nologin(self, richiesta: web.Request) -> web.Response:
        if richiesta.method == "POST" and (await richiesta.post()).get("Login") == "force":
            self.forzature += 1
            self.dentro = None
            return web.Response(text="<html><body>OK</body></html>", content_type="text/html")
        return web.Response(text=_SENZA_SESSIONE, content_type="text/html")

    # --- Entrare e uscire ------------------------------------------------------

    async def _index(self, richiesta: web.Request) -> web.Response:
        altro = self._di_un_altro()
        if altro:
            return altro
        domanda = richiesta.query
        if self._sua(richiesta) and self.dentro == "utente" and domanda:
            voluti = tuple(p for p in PROGRAMMI if domanda.get(p) == "on")
            if voluti or "dummy" in domanda:
                self.comandi.append(voluti)
                if not self.sorda:
                    self._esegui(set(voluti))
        self.chiavi = [self._dado.randrange(256) for _ in range(16)]
        da_scrivere = self.chiavi
        if self.chiavi_corte > 0:
            self.chiavi_corte -= 1
            da_scrivere = self.chiavi[:7]
        pagina = (
            "<html><head><title>EuroNET</title><script>\n"
            f'var arr = "{",".join(str(c) for c in da_scrivere)},";\n'
            '</script></head><body><form method="post" action="login.html">'
            '<input type="password" name="psw"></form></body></html>'
        )
        return web.Response(text=pagina, content_type="text/html")

    def _in_chiaro(self, psw: str) -> str | None:
        """Disfa la cifratura: sei posti di tre cifre, ognuno in XOR con la sua
        chiave; dove il codice è finito c'è 245 più il posto."""
        if len(psw) != 18 or not psw.isdigit() or len(self.chiavi) < 16:
            return None
        valori = [int(psw[3 * posto : 3 * posto + 3]) ^ self.chiavi[posto] for posto in range(6)]
        codice = ""
        for posto, valore in enumerate(valori):
            if valore == 245 + posto:
                # Da qui in poi è tutto riempimento.
                if any(valori[p] != 245 + p for p in range(posto, 6)):
                    return None
                break
            codice += chr(valore)
        return codice

    async def _login(self, richiesta: web.Request) -> web.Response:
        altro = self._di_un_altro()
        if altro:
            return altro
        codice = self._in_chiaro(str((await richiesta.post()).get("psw", "")))
        self.accessi.append(codice if codice is not None else "?")
        # Le chiavi valgono una volta sola.
        self.chiavi = []
        risposta = web.Response(text="<html><body>EuroNET</body></html>", content_type="text/html")
        if codice in (self.codice, self.installatore):
            self.dentro = "utente" if codice == self.codice else "installatore"
            if self.con_biscotto:
                self._biscotto = f"{self._dado.randrange(1 << 32):08x}"
                risposta.set_cookie("sessione", self._biscotto)
        return risposta

    async def _logout(self, richiesta: web.Request) -> web.Response:
        altro = self._di_un_altro()
        if altro:
            return altro
        if (await richiesta.post()).get("logout") == "1":
            self.uscite += 1
            self.dentro = None
        return web.Response(text="<html><body>EuroNET</body></html>", content_type="text/html")

    # --- I comandi -------------------------------------------------------------

    def _aperte_in(self, programmi: set[str]) -> bool:
        filari = any(z["aperta"] and not z["esclusa"] and programmi & set(z["programmi"]) for z in self.filari.values())
        return filari or (bool(programmi) and any(z["aperta"] for z in self.radio.values()))

    def _esegui(self, voluti: set[str]) -> None:
        if voluti and self._aperte_in(voluti) and not self.inserisce_con_aperte:
            return
        nuovi = (self.programmi | voluti) if (self.somma and voluti) else voluti
        if self.lenta:
            self._in_arrivo = (nuovi, self.lenta)
        else:
            self.programmi = nuovi

    # --- Lo stato --------------------------------------------------------------

    def _gstate(self) -> str:
        aperto = any(z["aperta"] and not z["esclusa"] for z in self.filari.values()) or any(
            z["aperta"] for z in self.radio.values()
        )
        lettera = "F" if self.guasto else "S" if self.servizio else "O" if aperto else "K"
        programmi = "".join(_LETTERA[p] for p in PROGRAMMI if p in self.programmi)
        return programmi + lettera + ("" if self.dentro in ("utente", "installatore") else "L")

    def _impianto(self) -> str:
        if self.stato_storto is not None:
            return self.stato_storto
        filari = self.filari.values()
        primo = (
            self.rete * 1
            | self.batteria * 2
            | self.allarme * 4
            | self.guasto * 16
            | 32
            | self.sabotaggio_centrale * 64
            | self.sabotaggio_ingresso * 128
        )
        decimo = (
            any(z["esclusa"] for z in filari) * 1 | any(z["aperta"] for z in filari) * 2 | self.sabotaggio_ingressi * 4
        )
        numeri = [primo, 0, self.sabotaggio_bus * 16, self.fusibile_saltato * 16, 603, self.versione, 2470, 2264, 0]
        return "%" + "%".join(str(n) for n in [*numeri, decimo]) + "%"

    def _maschera(self, zone: dict[int, dict], cosa: str, primo: int = 1, quante: int = 64) -> int:
        return sum(1 << (n - primo) for n, z in zone.items() if z[cosa] and primo <= n < primo + quante)

    async def _status(self, richiesta: web.Request) -> web.Response:
        altro = self._di_un_altro()
        if altro:
            return altro
        domanda = await richiesta.text()
        if domanda == "Sta=":
            if self._in_arrivo:
                nuovi, mancano = self._in_arrivo
                self._in_arrivo = (nuovi, mancano - 1) if mancano > 1 else None
                if mancano <= 1:
                    self.programmi = nuovi
            in_state = self._impianto()
        elif domanda == "Ing=0":
            colonne = ("allarme_24h", "aperta", "esclusa", "memoria_24h", "memoria_allarme")
            in_state = ",".join(str(self._maschera(self.filari, c)) for c in colonne) + ","
        elif domanda.startswith("Can="):
            primo = int(domanda[4:]) * 10 + 1
            colonne = ("allarme_24h", "memoria_24h", "aperta", "memoria_allarme", "supervisione", "batteria")
            in_state = ",".join(str(self._maschera(self.radio, c, primo, 10)) for c in colonne)
        else:
            in_state = ""
        testo = _XML.format(ora="12:30 15/12/26", gstate=self._gstate(), in_state=in_state)
        return web.Response(body=testo.encode(), content_type="text/xml")

    # --- Le pagine delle zone --------------------------------------------------

    def _pagina_di_zona(self, richiesta: web.Request) -> web.Response | int:
        """Il numero della zona chiesta, o la risposta di quando non si può."""
        altro = self._di_un_altro()
        if altro:
            return altro
        # Le pagine di programmazione sono dell'installatore.
        if not self._sua(richiesta) or self.dentro != "installatore":
            return web.Response(status=302, headers={"Location": "/NoLogin.html"})
        if self.non_pronte > 0:
            self.non_pronte -= 1
            return web.Response(text="<html><body>In attesa...</body></html>", content_type="text/html")
        return int(richiesta.query_string or 0)

    async def _ingresso_filare(self, richiesta: web.Request) -> web.Response:
        numero = self._pagina_di_zona(richiesta)
        if not isinstance(numero, int):
            return numero
        zona = self.filari.get(numero)
        nome = zona["nome"] if zona else f"INGRESSO {numero:02d}"
        caselle = "".join(
            f'<input type="checkbox" name="{campo}"{" checked" if zona and p in zona["programmi"] else ""}>'
            for p, campo in _CASELLA.items()
        )
        esclusa = '<input type="checkbox" name="esc_i"' + (" checked>" if zona and zona["esclusa"] else ">")
        pagina = (
            f'<html><body><form><select id="num_in"><option value="{numero}" selected>{numero}</option></select>'
            f'<input type="text" name="nom_i" maxlength="16" value="{html.escape(nome)}">'
            f"{caselle}{esclusa}</form></body></html>"
        )
        return web.Response(body=pagina.encode("iso-8859-1"), content_type="text/html")

    async def _ingresso_radio(self, richiesta: web.Request) -> web.Response:
        numero = self._pagina_di_zona(richiesta)
        if not isinstance(numero, int):
            return numero
        zona = self.radio.get(numero)
        nome = zona["nome"] if zona else "Non Disponibile"
        pagina = (
            f'<html><body><form><input type="text" name="nom_r" maxlength="16" value="{html.escape(nome)}">'
            '<input type="checkbox" name="sup_r" checked><input type="checkbox" name="esc_r"></form></body></html>'
        )
        return web.Response(body=pagina.encode("iso-8859-1"), content_type="text/html")


def dati_di_prova(finta: CentraleLinceFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    dati = {
        "host": "127.0.0.1",
        "port": finta.porta,
        "password": finta.password,
        "codice": finta.codice,
        "zone_filari": str(max(finta.filari, default=0)),
        "codice_installatore": finta.installatore,
    }
    return {**dati, "zone_radio": str(max(finta.radio))} if finta.radio else dati


def collega(finta: CentraleLinceFinta | None) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi alla finta: niente. Ma le attese
    che il modulo vero vuole tra un passo e l'altro, qui no."""
    return patch.multiple(
        "custom_components.gdahome_antifurto.marche.lince",
        ATTESA_FRA_I_TENTATIVI_DELLE_CHIAVI=0,
        ATTESA_DOPO_ACCESSO=0,
        ATTESA_DOPO_IL_FORZATO=0,
        ATTESA_DOPO_COMANDO=0,
        ATTESA_FRA_LE_ZONE=0,
        ATTESA_FRA_I_GIRI=0,
    )
