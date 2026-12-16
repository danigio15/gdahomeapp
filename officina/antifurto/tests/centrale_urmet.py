"""Una centrale Urmet 1067 finta: la sua pagina web, in HTTP, su 127.0.0.1.

Risponde come la centrale vera agli indirizzi che la marca usa (`sys/info`,
`user/login` e `logout`, `spweco/plantstructure`, `detailedstates`,
`getfailures`, `getbreakings`, `access`, `activate`, `deactivate`, `exclude`,
`include`: il formato è quello documentato in `marche/urmet.py`). Tiene una
sessione sola, legata al biscotto `TRACKID` che dà all'accesso, e tiene il
conto di quello che le è stato chiesto.

Del riferimento sono gli indirizzi, i campi, la sessione sola, il `NAK` dello
stato appena entrati e i segni senza senso subito dopo un cambio. Sono invece
scelte di questa finta, perché il riferimento non le dice: che cosa risponde a
chi non ha la sessione (`NAK`), che un nuovo accesso di chi la sessione ce l'ha
già la rinnovi, il testo di `info` al codice sbagliato e che quel no riporti la
sessione al livello di chi è solo entrato, e che cosa fa con una zona aperta
quando le si chiede di inserire (`con_aperte`: di serie dice di no).
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
from unittest.mock import patch
import uuid

from aiohttp import web

UTENTE = "casa"
PASSWORD = "prova-1067"
CODICE = "246810"
MODELLO = "1067/052A"
VERSIONE = "2.0.0-27"

# Segni che non sono né 0 né 1: così li dà la centrale vera subito dopo un cambio.
_SPORCO = {"A": 1193383220, "O": 857396, "X": 1}


def _impronta(password: str) -> str:
    prima = hashlib.md5(password.encode(), usedforsecurity=False).hexdigest()
    return hashlib.md5(prima.encode(), usedforsecurity=False).hexdigest()


def _ack(dati: object = None) -> web.Response:
    return web.json_response({"result": "ACK"} if dati is None else {"result": "ACK", "data": dati})


def _nak(info: str = "") -> web.Response:
    return web.json_response({"result": "NAK", "info": info} if info else {"result": "NAK"})


class CentraleUrmetFinta:
    def __init__(self) -> None:
        # Le «zone» Urmet (per l'integrazione: le aree) e gli ingressi (le zone).
        self.aree = [{"NID": 1, "NAME": "Casa"}]
        self.ingressi = [
            {"NID": 1, "NAME": "Porta ingresso", "PID": [1]},
            {"NID": 2, "NAME": "Finestra cucina", "PID": [1]},
            {"NID": 3, "NAME": "IR soggiorno", "PID": [1]},
        ]
        self.segni: dict[int, dict[str, int]] = {i["NID"]: {"A": 0, "O": 0, "X": 0} for i in self.ingressi}
        self.attive: set[int] = set()
        self.anomalie: list[dict] = []
        self.allarmi: list[dict] = []
        # La sessione, una sola: di chi è (il suo TRACKID) e a che livello.
        self.traccia: str | None = None
        self.livello = -1
        # --- Come si comporta, per le prove ---
        self.allineamento = 0  # quanti NAK dà lo stato dopo ogni accesso
        self.sporchi = 0  # quante volte ancora lo stato arriva con segni senza senso
        self.ritardo = 0  # quante letture dello stato ci mette a riportare un cambio
        self.con_aperte = "rifiuta"  # «rifiuta» (NAK), «tace» (ACK ma non inserisce), «inserisce»
        self.rifiuto_con_ack = False  # l'accesso rifiutato torna ACK con authlevel -1 invece di NAK
        self.esce_dopo_il_no = False  # chi tiene la sessione la lascia subito dopo aver fatto dire di no
        self.rotta = False  # risponde 500 a tutto
        self.lenta = 0.0  # quanti secondi ci mette a rispondere
        # --- Quello che ha visto ---
        self.accessi = 0
        self.uscite = 0
        self.codici_provati: list[str] = []
        self.richieste: list[tuple[str, str, dict | None]] = []
        self._nak_dello_stato = 0
        self._stato_di_prima: dict | None = None
        self._letture_di_prima = 0
        self._runner: web.AppRunner | None = None
        self.porta = 0

    # --- Per le prove ----------------------------------------------------------

    def apri(self, numero: int, aperta: bool = True) -> None:
        self.segni[numero]["O"] = int(aperta)

    def aggiungi_area(self, nome: str, ingressi: tuple[str, ...] = ()) -> int:
        numero = len(self.aree) + 1
        self.aree.append({"NID": numero, "NAME": nome})
        for ingresso in ingressi:
            nid = len(self.ingressi) + 1
            self.ingressi.append({"NID": nid, "NAME": ingresso, "PID": [numero]})
            self.segni[nid] = {"A": 0, "O": 0, "X": 0}
        return numero

    def entra_un_altro(self, livello: int = 1) -> None:
        """Qualcuno apre l'app o il browser: la sessione è sua."""
        self.traccia, self.livello = "di-un-altro", livello

    def scade(self) -> None:
        """La sessione cade (ferma da troppo, o chi la teneva è uscito)."""
        self.traccia, self.livello = None, -1

    def suona(self, ingresso: int) -> None:
        """Un evento d'allarme di quell'ingresso, con la sua memoria."""
        self.segni[ingresso]["A"] = 1
        nome = next(i["NAME"] for i in self.ingressi if i["NID"] == ingresso)
        self.allarmi.append(
            {
                "CAT": 2,
                "CODE": "Allarme intrusione",
                "DATE": {"DAY": 6, "HR": 12, "MIN": 21, "MT": 10, "SEC": len(self.allarmi), "YR": 26},
                "DT": 1,
                "ID": ingresso,
                "NAME": nome,
            }
        )

    def stato(self) -> dict:
        """`detailedstates`: gli ingressi coi segni tutti a zero non ci sono."""
        return {
            "activezone": sorted(self.attive),
            "sensorstate": [
                {"ID": numero, **segni} for numero, segni in sorted(self.segni.items()) if any(segni.values())
            ],
        }

    def riporta(self) -> None:
        """Da adesso lo stato è quello vero, senza altri ritardi."""
        self.ritardo = self._letture_di_prima = 0

    def _sta_per_cambiare(self) -> None:
        """Il cambio che segue lo stato lo riporta solo dopo `ritardo` letture."""
        self._stato_di_prima = self.stato()
        self._letture_di_prima = self.ritardo

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        app = web.Application(middlewares=[self._segna])
        app.router.add_get("/sys/info.cgi", self._info)
        app.router.add_post("/user/login.cgi", self._login)
        app.router.add_post("/user/logout.cgi", self._logout)
        app.router.add_get("/spweco/plantstructure.cgi", self._impianto)
        app.router.add_get("/spweco/detailedstates.cgi", self._dettagli)
        app.router.add_get("/spweco/getfailures.cgi", self._anomalie)
        app.router.add_get("/spweco/getbreakings.cgi", self._allarmi)
        app.router.add_post("/spweco/access.cgi", self._access)
        app.router.add_post("/spweco/activate.cgi", self._activate)
        app.router.add_post("/spweco/deactivate.cgi", self._deactivate)
        app.router.add_post("/spweco/exclude.cgi", self._exclude)
        app.router.add_post("/spweco/include.cgi", self._include)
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
    async def _segna(self, richiesta: web.Request, handler) -> web.StreamResponse:
        corpo = await richiesta.json() if richiesta.method == "POST" and richiesta.can_read_body else None
        self.richieste.append((richiesta.method, richiesta.path, corpo))
        if self.lenta:
            await asyncio.sleep(self.lenta)
        if self.rotta:
            return web.Response(status=500, text="errore")
        richiesta["corpo"] = corpo or {}
        return await handler(richiesta)

    def _sua(self, richiesta: web.Request, livello: int = 1) -> bool:
        """La richiesta porta il biscotto di chi tiene la sessione, al livello che serve."""
        return self.traccia is not None and richiesta.cookies.get("TRACKID") == self.traccia and self.livello >= livello

    async def _info(self, richiesta: web.Request) -> web.Response:
        return _ack({"cmodel": f"URMET - {MODELLO}", "swpver": VERSIONE, "cver": "01.04", "sesstate": self.livello})

    async def _login(self, richiesta: web.Request) -> web.Response:
        corpo = richiesta["corpo"]
        di_un_altro = self.traccia is not None and richiesta.cookies.get("TRACKID") != self.traccia
        giuste = corpo.get("user") == UTENTE and corpo.get("pwd") == _impronta(PASSWORD)
        if di_un_altro and self.esce_dopo_il_no:
            self.scade()
        if di_un_altro or not giuste:
            return _ack({"authlevel": -1}) if self.rifiuto_con_ack else _nak()
        self.accessi += 1
        self.traccia, self.livello = uuid.uuid4().hex, 1
        self._nak_dello_stato = self.allineamento
        risposta = _ack({"authlevel": 1})
        risposta.set_cookie("TRACKID", self.traccia, path="/")
        return risposta

    async def _logout(self, richiesta: web.Request) -> web.Response:
        if not self._sua(richiesta):
            return web.Response(status=404)
        self.uscite += 1
        self.scade()
        return _ack()

    async def _impianto(self, richiesta: web.Request) -> web.Response:
        if not self._sua(richiesta):
            return _nak()
        return _ack({"cfgzone": self.aree, "cfgsensor": self.ingressi})

    async def _dettagli(self, richiesta: web.Request) -> web.Response:
        if not self._sua(richiesta):
            return _nak()
        if self._nak_dello_stato > 0:
            self._nak_dello_stato -= 1
            return _nak()
        if self.sporchi > 0:
            self.sporchi -= 1
            return _ack({**self.stato(), "sensorstate": [{"ID": self.ingressi[0]["NID"], **_SPORCO}]})
        if self._letture_di_prima > 0 and self._stato_di_prima is not None:
            self._letture_di_prima -= 1
            return _ack(self._stato_di_prima)
        return _ack(self.stato())

    async def _anomalie(self, richiesta: web.Request) -> web.Response:
        return _ack(self.anomalie) if self._sua(richiesta) else _nak()

    async def _allarmi(self, richiesta: web.Request) -> web.Response:
        return _ack(self.allarmi) if self._sua(richiesta) else _nak()

    async def _access(self, richiesta: web.Request) -> web.Response:
        if not self._sua(richiesta):
            return _nak()
        codice = str(richiesta["corpo"].get("code", ""))
        self.codici_provati.append(codice)
        if codice != CODICE:
            self.livello = 1
            return _nak("codice rifiutato")
        self.livello = 4
        return _ack({"authlevel": 4})

    def _numeri(self, richiesta: web.Request, campo: str, conosciuti: set[int]) -> list[int] | None:
        """I numeri del comando, se chi chiede è salito di livello e ci sono tutti."""
        numeri = richiesta["corpo"].get(campo)
        if not self._sua(richiesta, livello=2) or not isinstance(numeri, list) or not set(numeri) <= conosciuti:
            return None
        return numeri

    async def _activate(self, richiesta: web.Request) -> web.Response:
        aree = self._numeri(richiesta, "zone", {a["NID"] for a in self.aree})
        if aree is None:
            return _nak()
        aperti = [
            i["NID"]
            for i in self.ingressi
            if set(i["PID"]) & set(aree) and self.segni[i["NID"]]["O"] and not self.segni[i["NID"]]["X"]
        ]
        if aperti and self.con_aperte == "rifiuta":
            return _nak()
        if aperti and self.con_aperte == "tace":
            return _ack()
        self._sta_per_cambiare()
        self.attive |= set(aree)
        return _ack()

    async def _deactivate(self, richiesta: web.Request) -> web.Response:
        aree = self._numeri(richiesta, "zone", {a["NID"] for a in self.aree})
        if aree is None:
            return _nak()
        self._sta_per_cambiare()
        self.attive -= set(aree)
        return _ack()

    def _isola(self, richiesta: web.Request, isolato: bool) -> web.Response:
        ingressi = self._numeri(richiesta, "sensor", set(self.segni))
        if ingressi is None:
            return _nak()
        self._sta_per_cambiare()
        for numero in ingressi:
            self.segni[numero]["X"] = int(isolato)
        return _ack()

    async def _exclude(self, richiesta: web.Request) -> web.Response:
        return self._isola(richiesta, True)

    async def _include(self, richiesta: web.Request) -> web.Response:
        return self._isola(richiesta, False)


def dati_di_prova(finta: CentraleUrmetFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    return {"host": "127.0.0.1", "port": finta.porta, "utente": UTENTE, "password": PASSWORD, "codice": CODICE}


def collega(finta: CentraleUrmetFinta | None) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi alla finta: niente. Ma le attese
    che la centrale vera vuole dopo l'accesso e dopo un comando, qui no."""
    return patch.multiple(
        "custom_components.gdahome_antifurto.marche.urmet",
        ATTESA_LETTURA=0,
        ATTESA_COMANDO=0,
    )
