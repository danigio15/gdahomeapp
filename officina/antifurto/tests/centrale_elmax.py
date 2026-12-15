"""Una centrale Elmax finta: l'API locale v2, in HTTP, su 127.0.0.1.

Risponde come la centrale vera a `login`, `discovery` e `cmd/<endpoint>/<comando>`
(il formato è quello documentato in `marche/elmax.py`). Tiene il conto di
quello che le è stato chiesto, così le prove sanno che cosa è passato sul filo.
"""

from __future__ import annotations

import base64
import contextlib
import json
import time

from aiohttp import web

PIN = "246810"
MODELLO = "Video Box"
RELEASE = "4.13.2"


def _gettone(scade_fra: float) -> str:
    def pezzo(dati: dict) -> str:
        return base64.urlsafe_b64encode(json.dumps(dati).encode()).decode().rstrip("=")

    return f"{pezzo({'alg': 'HS256'})}.{pezzo({'exp': time.time() + scade_fra})}.firma"


class CentraleElmaxFinta:
    def __init__(self) -> None:
        self.aree = [
            {
                "endpointId": "abc123-area-0",
                "visibile": True,
                "indice": 0,
                "nome": "Casa",
                "statoSessione": 0,
                "stato": 0,
                "statiDisponibili": [0, 1, 2, 3, 4],
                "statiSessioneDisponibili": [0, 1, 2, 3],
            }
        ]
        self.zone = [
            self._zona(0, "Porta ingresso"),
            self._zona(1, "Finestra cucina"),
            self._zona(2, "IR soggiorno"),
            self._zona(3, "Riserva", visibile=False),
        ]
        self.gettoni: set[str] = set()
        self.accessi = 0
        self.comandi: list[tuple[str, int, dict]] = []
        self.occupata = 0  # quante volte ancora risponde 422
        self.durata_gettone = 3600.0
        self.rotta = False  # risponde 500 a tutto
        self._runner: web.AppRunner | None = None
        self.porta = 0

    @staticmethod
    def _zona(indice: int, nome: str, *, visibile: bool = True) -> dict:
        return {
            "endpointId": f"abc123-zona-{indice}",
            "visibile": visibile,
            "indice": indice,
            "nome": nome,
            "aperta": False,
            "esclusa": False,
        }

    # --- Per le prove ----------------------------------------------------------

    def apri(self, indice: int, aperta: bool = True) -> None:
        self.zone[indice]["aperta"] = aperta
        self._pronta()

    def _pronta(self) -> None:
        """Con una zona aperta e non esclusa un'area disinserita non è inseribile."""
        aperte = any(z["aperta"] and not z["esclusa"] and z["visibile"] for z in self.zone)
        for area in self.aree:
            if area["stato"] == 0 and area["statoSessione"] != 3:
                area["statoSessione"] = 1 if aperte else 0

    def aggiungi_area(self, nome: str, stati: list[int] | None = None) -> dict:
        area = {
            **self.aree[0],
            "endpointId": f"abc123-area-{len(self.aree)}",
            "indice": len(self.aree),
            "nome": nome,
            "stato": 0,
            "statoSessione": 0,
            "statiDisponibili": stati or [0, 4],
        }
        self.aree.append(area)
        return area

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        app = web.Application()
        app.router.add_post("/api/v2/login", self._login)
        app.router.add_get("/api/v2/discovery", self._discovery)
        app.router.add_post("/api/v2/cmd/{endpoint}/{comando}", self._cmd)
        self._runner = web.AppRunner(app)
        await self._runner.setup()
        sito = web.TCPSite(self._runner, "127.0.0.1", 0)
        await sito.start()
        self.porta = self._runner.addresses[0][1]

    async def ferma(self) -> None:
        if self._runner is not None:
            await self._runner.cleanup()

    def _autorizzata(self, richiesta: web.Request) -> bool:
        testata = richiesta.headers.get("Authorization", "")
        return testata.startswith("JWT ") and testata[4:] in self.gettoni

    async def _login(self, richiesta: web.Request) -> web.Response:
        if self.rotta:
            return web.Response(status=500)
        corpo = await richiesta.json()
        if str(corpo.get("pin")) != PIN:
            return web.Response(status=403)
        self.accessi += 1
        gettone = _gettone(self.durata_gettone)
        self.gettoni.add(gettone)
        return web.json_response({"token": f"JWT {gettone}"})

    async def _discovery(self, richiesta: web.Request) -> web.Response:
        if self.rotta:
            return web.Response(status=500)
        if not self._autorizzata(richiesta):
            return web.Response(status=401)
        return web.json_response(
            {
                "release": RELEASE,
                "tipo_accessorio": MODELLO,
                "release_accessorio": "4.13",
                "tappFeature": False,
                "sceneFeature": False,
                "pushFeature": False,
                "zone": self.zone,
                "aree": self.aree,
                "uscite": [],
                "tapparelle": [],
                "gruppi": [],
                "scenari": [],
            }
        )

    async def _cmd(self, richiesta: web.Request) -> web.Response:
        if not self._autorizzata(richiesta):
            return web.Response(status=401)
        if self.occupata > 0:
            self.occupata -= 1
            return web.Response(status=422)
        corpo = await richiesta.json()
        comando = int(richiesta.match_info["comando"])
        area = next((a for a in self.aree if a["endpointId"] == richiesta.match_info["endpoint"]), None)
        self.comandi.append((richiesta.match_info["endpoint"], comando, corpo))
        if area is None:
            return web.Response(status=404)
        if str(corpo.get("code")) != PIN:
            return web.Response(status=403)
        if comando not in area["statiDisponibili"]:
            return web.Response(status=400)
        if comando != 0 and area["statoSessione"] == 1:
            return web.Response(status=409)
        area["stato"] = comando
        area["statoSessione"] = 2 if comando else 0
        self._pronta()
        return web.json_response({})


def dati_di_prova(finta: CentraleElmaxFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    return {"host": "127.0.0.1", "port": finta.porta, "ssl": False, "codice": PIN}


def collega(finta: CentraleElmaxFinta) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi alla finta: per la Elmax niente."""
    return contextlib.nullcontext()
