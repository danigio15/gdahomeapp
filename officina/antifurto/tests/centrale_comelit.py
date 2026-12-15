"""Una centrale Comelit VEDO finta: le sue pagine web, in HTTP, su 127.0.0.1.

Risponde come la centrale vera a `login.cgi`, alle quattro pagine
`user/*.json` e ad `action.cgi` (il formato è quello documentato in
`marche/comelit.py`), nel modo del firmware di prima (comandi in `GET`) o di
quello nuovo (comandi in `POST`, e 404 anche quando ha fatto). Con `hub=True`
fa l'hub Comelit: le pagine dell'allarme hanno `vedo_` davanti e si entra in
due tempi, prima nell'hub e poi nell'allarme.

Come la vera, a un comando non dice mai di no: con una zona aperta
semplicemente non inserisce. Tiene il conto di quello che le è stato chiesto,
così le prove sanno che cosa è passato sul filo.
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import secrets
from unittest.mock import patch

from aiohttp import web

PIN = "246810"
PIN_HUB = "135790"

AREE = 8
ZONE = 16
SEGNO_DEL_FIRMWARE_NUOVO = "www.comelitgroup.com"

_INSERITA = {"tot": 4, "p1": 1, "p12": 3}
_FUORI_SERVIZIO = 0x0080 | 0x0100 | 0x8000


class CentraleComelitFinta:
    def __init__(self, *, hub: bool = False, firmware_nuovo: bool = False) -> None:
        self.hub = hub
        self.firmware_nuovo = firmware_nuovo
        self.pin = PIN
        self.pin_hub = PIN_HUB
        self.aree: list[dict | None] = [None] * AREE
        self.zone: list[dict | None] = [None] * ZONE
        self.aree[0] = self._area("Casa", p1=1, p2=1)
        # Come in una centrale vera, i posti non sono tutti presi né in fila.
        self.zone[1] = self._zona("Porta ingresso")
        self.zone[2] = self._zona("Finestra cucina")
        self.zone[4] = self._zona("IR soggiorno")
        self.sessioni: dict[str, bool] = {}  # biscotto → è entrato anche nell'allarme
        self.accessi: list[str] = []  # con che campo si è entrati: «code», «dom», «alm»
        self.uscite = 0
        self.comandi: list[tuple[str, str, int, int]] = []  # (metodo, azione, area, forzato)
        self.richieste: list[tuple[str, str]] = []
        # Quello che è arrivato a `login.cgi` e ad `action.cgi`, campo per campo.
        self.moduli: list[tuple[str, dict[str, str]]] = []
        self.tempo_uscita = False  # inserendo resta in tempo d'uscita
        self.sorda = False  # riceve i comandi e non fa niente
        self.rotta = False  # risponde 500 a tutto
        self.lenta = 0.0  # quanti secondi ci mette a rispondere
        self.latin1 = False  # scrive in ISO-8859-1, come le centrali più vecchie
        self.spezzata = False  # le pagine non sono JSON
        self._runner: web.AppRunner | None = None
        self.porta = 0

    @staticmethod
    def _area(nome: str, *, p1: int = 0, p2: int = 0) -> dict:
        return {
            "nome": nome,
            "p1": p1,
            "p2": p2,
            "ready": 0,
            "armed": 0,
            "alarm": 0,
            "alarm_memory": 0,
            "sabotage": 0,
            "anomaly": 0,
            "in_time": 0,
            "out_time": 0,
        }

    @staticmethod
    def _zona(nome: str, in_area: int = 1) -> dict:
        return {"nome": nome, "in_area": in_area, "stato": 0}

    # --- Per le prove ----------------------------------------------------------

    def apri(self, indice: int, aperta: bool = True) -> None:
        zona = self.zone[indice]
        zona["stato"] = zona["stato"] | 1 if aperta else zona["stato"] & ~1

    def aggiungi_area(self, nome: str, *, p1: int = 0, p2: int = 0) -> int:
        indice = next(i for i, area in enumerate(self.aree) if area is None)
        self.aree[indice] = self._area(nome, p1=p1, p2=p2)
        return indice

    def scorda_le_sessioni(self) -> None:
        """Come dopo un riavvio, o quando la sessione scade."""
        self.sessioni.clear()

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        app = web.Application()
        pagine = "/user/vedo_" if self.hub else "/user/"
        app.router.add_post("/login.cgi", self._login)
        for nome in ("area_desc", "zone_desc", "area_stat", "zone_stat"):
            app.router.add_get(f"{pagine}{nome}.json", self._pagina)
        azione = "/user/action.cgi" if self.hub else "/action.cgi"
        if self.firmware_nuovo:
            app.router.add_post(azione, self._azione)
        else:
            app.router.add_get(azione, self._azione)
        app.router.add_route("*", "/{resto:.*}", self._non_trovata)
        self._runner = web.AppRunner(app, shutdown_timeout=0.1)
        await self._runner.setup()
        sito = web.TCPSite(self._runner, "127.0.0.1", 0)
        await sito.start()
        self.porta = self._runner.addresses[0][1]

    async def ferma(self) -> None:
        if self._runner is not None:
            await self._runner.cleanup()
            self._runner = None

    async def _prima(self, richiesta: web.Request) -> web.Response | None:
        self.richieste.append((richiesta.method, richiesta.path))
        if self.lenta:
            await asyncio.sleep(self.lenta)
        return web.Response(status=500) if self.rotta else None

    def _dentro(self, richiesta: web.Request) -> bool:
        """È entrato, e fin dentro l'allarme."""
        return self.sessioni.get(richiesta.cookies.get("uid", ""), False)

    def _non_trovata_pagina(self) -> web.Response:
        segno = f'<a href="http://{SEGNO_DEL_FIRMWARE_NUOVO}">Comelit</a>' if self.firmware_nuovo else ""
        return web.Response(
            status=404, text=f"<html><body>404 Not Found {segno}</body></html>", content_type="text/html"
        )

    async def _non_trovata(self, richiesta: web.Request) -> web.Response:
        return await self._prima(richiesta) or self._non_trovata_pagina()

    async def _login(self, richiesta: web.Request) -> web.Response:
        if (no := await self._prima(richiesta)) is not None:
            return no
        modulo = await richiesta.post()
        self.moduli.append((richiesta.path, dict(modulo)))
        vecchio = richiesta.cookies.get("uid", "")
        risposta = web.Response(text="", content_type="text/html")
        if "logout" in modulo:
            self.uscite += 1
            self.sessioni.pop(vecchio, None)
            return risposta
        if self.hub:
            if modulo.get("dom") == self.pin_hub:
                self.accessi.append("dom")
                self._apri_sessione(risposta, self.pin_hub == self.pin)
            elif modulo.get("alm") == self.pin and vecchio in self.sessioni:
                self.accessi.append("alm")
                self.sessioni.pop(vecchio)
                self._apri_sessione(risposta, True)
        elif modulo.get("code") == self.pin:
            self.accessi.append("code")
            self._apri_sessione(risposta, True)
        # Un PIN sbagliato: 200 lo stesso, ma senza biscotto.
        return risposta

    def _apri_sessione(self, risposta: web.Response, allarme: bool) -> None:
        biscotto = secrets.token_hex(8)
        self.sessioni[biscotto] = allarme
        risposta.set_cookie("uid", biscotto, path="/")

    async def _pagina(self, richiesta: web.Request) -> web.Response:
        if (no := await self._prima(richiesta)) is not None:
            return no
        if self.spezzata:
            return web.Response(text="<html>", content_type="application/json")
        testa = {"logged": 1, "rt_stat": 9, "vedo_auth": [0, 1], "life": 1}
        if not self._dentro(richiesta):
            dati = {"logged": 0, "rt_stat": 0, "vedo_auth": [0, 0], "life": 0}
        else:
            nome = richiesta.path.rsplit("/", 1)[1].removeprefix("vedo_").removesuffix(".json")
            dati = {**testa, **getattr(self, f"_{nome}")()}
        codifica = "iso-8859-1" if self.latin1 else "utf-8"
        return web.Response(body=json.dumps(dati, ensure_ascii=False).encode(codifica), content_type="application/json")

    def _area_desc(self) -> dict:
        return {
            "present": [int(a is not None) for a in self.aree],
            "description": [a["nome"] if a else "" for a in self.aree],
            "p1_pres": [a["p1"] if a else 0 for a in self.aree],
            "p2_pres": [a["p2"] if a else 0 for a in self.aree],
        }

    def _zone_desc(self) -> dict:
        return {
            "present": "".join(str(int(z is not None)) for z in self.zone),
            "in_area": [z["in_area"] if z else 0 for z in self.zone],
            "description": [z["nome"] if z else "" for z in self.zone],
        }

    def _area_stat(self) -> dict:
        campi = ("ready", "armed", "alarm", "alarm_memory", "sabotage", "anomaly", "in_time", "out_time")
        return {
            "zone_open": int(any(z and z["stato"] & 1 for z in self.zone)),
            **{campo: [a[campo] if a else 0 for a in self.aree] for campo in campi},
        }

    def _zone_stat(self) -> dict:
        return {"status": ",".join(f"{z['stato']:04x}" if z else "0200" for z in self.zone)}

    async def _azione(self, richiesta: web.Request) -> web.Response:
        if (no := await self._prima(richiesta)) is not None:
            return no
        if self.firmware_nuovo:
            modulo = await richiesta.post()
            self.moduli.append((richiesta.path, dict(modulo)))
            buona = modulo.get("vedo_param") == "1"
            azione, area, forzato = (
                modulo.get("type_param", ""),
                modulo.get("area_param", ""),
                modulo.get("forced", "0"),
            )
        else:
            domanda = richiesta.query
            self.moduli.append((richiesta.path, dict(domanda)))
            buona = domanda.get("vedo") == "1"
            azione = next((a for a in ("tot", "p1", "p12", "dis") if a in domanda), "")
            area, forzato = domanda.get(azione, ""), domanda.get("force", "0")
        if buona and self._dentro(richiesta) and azione in ("tot", "p1", "p12", "dis") and area.isdigit():
            self.comandi.append((richiesta.method, azione, int(area), int(forzato)))
            if not self.sorda:
                self._esegui(azione, int(area), bool(int(forzato)))
        # Il firmware nuovo risponde «non trovata» anche quando ha fatto.
        return self._non_trovata_pagina() if self.firmware_nuovo else web.Response(text="", content_type="text/html")

    def _esegui(self, azione: str, indice: int, forzato: bool) -> None:
        # 32 vuol dire tutte le aree.
        for i, area in enumerate(self.aree):
            if area is None or indice not in (i, 32):
                continue
            if azione == "dis":
                area.update(armed=0, out_time=0, in_time=0, alarm=0)
                continue
            if (azione in ("p1", "p12") and not area["p1"]) or (azione == "p12" and not area["p2"]):
                continue
            aperte = any(
                z and z["stato"] & 1 and not z["stato"] & _FUORI_SERVIZIO and z["in_area"] >> i & 1 for z in self.zone
            )
            if aperte and not forzato:
                continue
            if self.tempo_uscita:
                area["out_time"] = 1
            else:
                area["armed"] = _INSERITA[azione]


def dati_di_prova(finta: CentraleComelitFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    dati = {"host": "127.0.0.1", "port": finta.porta, "codice": finta.pin}
    return {**dati, "pin_hub": finta.pin_hub} if finta.hub else dati


def collega(finta: CentraleComelitFinta) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi alla finta: niente. Ma le attese
    che la centrale vera vuole tra una pagina e l'altra, qui no."""
    return patch.multiple(
        "custom_components.gdahome_antifurto.marche.comelit",
        ATTESA_TRA_CHIAMATE=0,
        ATTESA_DOPO_ACCESSO=0,
        ATTESA_DOPO_COMANDO=0,
    )
