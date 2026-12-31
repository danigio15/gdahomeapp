"""Una centrale Hikvision della famiglia AX finta: l'interfaccia ISAPI, in HTTP, su 127.0.0.1.

Risponde come la centrale vera all'accesso con la sfida (`sessionLogin`), alle
letture di aree e zone e ai comandi (il formato è quello documentato in
`marche/hikvision.py`). L'impronta della password la calcola da sé, con
`hashlib`, senza passare per il codice della marca: se i due conti non tornano
uguali, l'accesso fallisce. Tiene il conto di quello che le è stato chiesto.
"""

from __future__ import annotations

import contextlib
import hashlib
import uuid
from xml.etree import ElementTree

from aiohttp import web

UTENTE = "casa"
PASSWORD = "Segreta-2468"
MODELLO = "DS-PWA64-L-WE"
VERSIONE = "V1.2.9"
SPAZIO = "http://www.hikvision.com/ver20/XMLSchema"


def _sha(testo: str) -> str:
    return hashlib.sha256(testo.encode()).hexdigest()


class CentraleHikvisionFinta:
    def __init__(self) -> None:
        self.aree = [{"id": 1, "name": "Casa", "arming": "disarm", "alarm": False, "enabled": True}]
        self.zone = [
            self._zona(0, "Porta ingresso", "magnetContact"),
            self._zona(1, "Finestra cucina", "magnetContact"),
            self._zona(2, "IR soggiorno", "passiveInfraredDetector"),
            # Un posto libero: nessun rivelatore abbinato.
            {"id": 3, "name": "Wireless Zone 4", "status": "notRelated"},
        ]
        # Come la centrale chiede l'impronta: «2» (un sale), «1» (due sali), «0» (reversibile).
        self.maniera = "2"
        self.giri = 100
        self.sale = "a1b2c3d4e5f60718"
        self.sale2 = "0f1e2d3c4b5a6978"
        self.sfide: dict[str, str] = {}
        self.sessioni: set[str] = set()
        self.accessi = 0
        self.comandi: list[tuple[str, str]] = []
        self.bloccata = False
        self.rotta = False  # risponde 500 a tutto
        self.rifiuta = ""  # il no della centrale ai comandi d'inserimento
        self.senza_biscotto = False  # ridice la sessione nel corpo, senza Set-Cookie
        # Le versioni nuove vogliono sapere a che titolo si entra (`X-Userlevel`):
        # senza, non fanno entrare. Qui si tiene anche il conto di chi non l'ha detto.
        self.vuole_titolo = False
        self.senza_titolo: list[str] = []
        self.modello = MODELLO
        self._runner: web.AppRunner | None = None
        self.porta = 0

    @staticmethod
    def _zona(ident: int, nome: str, tipo: str) -> dict:
        zona = {
            "id": ident,
            "name": nome,
            "status": "online",
            "tamperEvident": False,
            "bypassed": False,
            "armed": False,
            "alarm": False,
            "detectorType": tipo,
            "subSystemNo": 1,
            "linkageSubSystem": [1],
        }
        if tipo == "magnetContact":
            zona["magnetOpenStatus"] = False
        return zona

    # --- Per le prove ----------------------------------------------------------

    def apri(self, ident: int, aperta: bool = True) -> None:
        zona = self.zone[ident]
        if "magnetOpenStatus" in zona:
            zona["magnetOpenStatus"] = aperta
        else:
            zona["status"] = "trigger" if aperta else "online"

    def filata(self, nome: str) -> dict:
        """Una zona filata, come nelle ibride: senza magnete, attaccata alla scheda."""
        zona = {
            "id": len(self.zone),
            "name": nome,
            "status": "online",
            "zoneAttrib": "wired",
            "accessModuleType": "localZone",
            "tamperEvident": False,
            "bypassed": False,
            "armed": False,
            "alarm": False,
            "subSystemNo": 1,
            "linkageSubSystem": [1],
        }
        self.zone.append(zona)
        return zona

    def scade(self) -> None:
        """La sessione scade: alla prossima richiesta la centrale dice 401."""
        self.sessioni.clear()

    def aggiungi_area(self, nome: str) -> dict:
        area = {"id": len(self.aree) + 1, "name": nome, "arming": "disarm", "alarm": False, "enabled": True}
        self.aree.append(area)
        return area

    def impronta_attesa(self, sfida: str) -> str:
        if self.maniera == "0":
            esito = f"{_sha(PASSWORD)}{sfida}"
            for _ in range(1, self.giri):
                esito = _sha(esito)
            return esito
        esito = _sha(f"{UTENTE}{self.sale}{PASSWORD}")
        if self.maniera == "1":
            esito = _sha(f"{UTENTE}{self.sale2}{esito}")
        esito = _sha(f"{esito}{sfida}")
        for _ in range(2, self.giri):
            esito = _sha(esito)
        return esito

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        app = web.Application()
        app.router.add_get("/ISAPI/Security/sessionLogin/capabilities", self._sfida)
        app.router.add_post("/ISAPI/Security/sessionLogin", self._login)
        app.router.add_put("/ISAPI/Security/sessionLogout", self._logout)
        app.router.add_get("/ISAPI/System/deviceInfo", self._chi_e)
        app.router.add_get("/ISAPI/SecurityCP/status/subSystems", self._aree)
        app.router.add_get("/ISAPI/SecurityCP/status/zones", self._zone)
        app.router.add_put("/ISAPI/SecurityCP/control/arm/{area}", self._inserisci)
        app.router.add_put("/ISAPI/SecurityCP/control/disarm/{area}", self._disinserisci)
        app.router.add_put("/ISAPI/SecurityCP/control/bypass/{zona}", self._escludi)
        app.router.add_put("/ISAPI/SecurityCP/control/Recoverbypass/{zona}", self._riprendi)
        self._runner = web.AppRunner(app)
        await self._runner.setup()
        sito = web.TCPSite(self._runner, "127.0.0.1", 0)
        await sito.start()
        self.porta = self._runner.addresses[0][1]

    async def ferma(self) -> None:
        if self._runner is not None:
            await self._runner.cleanup()

    def _dentro(self, richiesta: web.Request) -> bool:
        biscotto = richiesta.headers.get("Cookie", "")
        nome, _, valore = biscotto.partition("=")
        return nome.startswith("WebSession") and valore in self.sessioni

    @staticmethod
    def _no(stato: int, perche: str) -> web.Response:
        return web.json_response(
            {"statusCode": 4, "statusString": "Invalid Operation", "subStatusCode": perche, "errorMsg": perche},
            status=stato,
        )

    def _prima(self, richiesta: web.Request, *, json: bool = True) -> web.Response | None:
        """Quello che ogni via controlla prima di rispondere."""
        if self.rotta:
            return web.Response(status=500)
        self._titolo(richiesta)
        if not self._dentro(richiesta):
            return web.Response(status=401)
        if json and richiesta.query.get("format") != "json":
            return web.Response(status=400, text="<ResponseStatus/>")
        return None

    def _titolo(self, richiesta: web.Request) -> bool:
        """Se la richiesta dice a che titolo entra (amministratore o operatore)."""
        detto = richiesta.headers.get("X-Userlevel") == "1"
        if not detto:
            self.senza_titolo.append(richiesta.path)
        return detto

    async def _sfida(self, richiesta: web.Request) -> web.Response:
        if self.rotta:
            return web.Response(status=500)
        if not self._titolo(richiesta) and self.vuole_titolo:
            return web.Response(status=401)
        if richiesta.query.get("username") != UTENTE:
            return web.Response(status=401)
        sessione, sfida = uuid.uuid4().hex, uuid.uuid4().hex
        self.sfide[sessione] = sfida
        versione = {"2": "<sessionIDVersion>2</sessionIDVersion>", "1": "<sessionIDVersion>1</sessionIDVersion>"}
        return web.Response(
            content_type="application/xml",
            text=(
                f'<?xml version="1.0" encoding="UTF-8"?><SessionLoginCap version="2.0" xmlns="{SPAZIO}">'
                f"<sessionID>{sessione}</sessionID><challenge>{sfida}</challenge>"
                f"<iterations>{self.giri}</iterations>"
                f"<isIrreversible>{'false' if self.maniera == '0' else 'true'}</isIrreversible>"
                f"<salt>{self.sale}</salt><salt2>{self.sale2}</salt2>"
                f"{versione.get(self.maniera, '')}</SessionLoginCap>"
            ),
        )

    async def _login(self, richiesta: web.Request) -> web.Response:
        if self.rotta:
            return web.Response(status=500)
        if not self._titolo(richiesta) and self.vuole_titolo:
            return web.Response(status=401)
        corpo = ElementTree.fromstring(await richiesta.text())
        detto = {figlio.tag: figlio.text or "" for figlio in corpo}
        sfida = self.sfide.pop(detto.get("sessionID", ""), None)
        if not richiesta.query.get("timeStamp", "").isdigit():
            return web.Response(status=400)
        if self.bloccata:
            return web.Response(
                status=401,
                content_type="application/xml",
                text=f'<ResponseStatus xmlns="{SPAZIO}"><statusString>Unauthorized</statusString>'
                "<lockStatus>locked</lockStatus><unlockTime>600</unlockTime></ResponseStatus>",
            )
        if sfida is None or detto.get("userName") != UTENTE or detto.get("password") != self.impronta_attesa(sfida):
            return web.Response(
                status=401,
                content_type="application/xml",
                text=f'<ResponseStatus xmlns="{SPAZIO}"><statusString>Unauthorized</statusString>'
                "<lockStatus>unlock</lockStatus><retryLoginTime>4</retryLoginTime></ResponseStatus>",
            )
        self.accessi += 1
        sessione = uuid.uuid4().hex
        self.sessioni.add(sessione)
        risposta = web.Response(
            content_type="application/xml",
            text=f'<SessionLogin xmlns="{SPAZIO}"><statusValue>200</statusValue>'
            f"<sessionID>{sessione}</sessionID></SessionLogin>",
        )
        if not self.senza_biscotto:
            risposta.headers["Set-Cookie"] = f"WebSession_{self.porta}={sessione}; path=/; HttpOnly"
        return risposta

    async def _logout(self, richiesta: web.Request) -> web.Response:
        _, _, valore = richiesta.headers.get("Cookie", "").partition("=")
        self.sessioni.discard(valore)
        return web.Response(text="<ResponseStatus/>")

    async def _chi_e(self, richiesta: web.Request) -> web.Response:
        if (no := self._prima(richiesta, json=False)) is not None:
            return no
        return web.Response(
            content_type="application/xml",
            text=f'<DeviceInfo version="2.0" xmlns="{SPAZIO}"><deviceName>AX PRO</deviceName>'
            f"<model>{self.modello}</model><firmwareVersion>{VERSIONE}</firmwareVersion></DeviceInfo>",
        )

    async def _aree(self, richiesta: web.Request) -> web.Response:
        if (no := self._prima(richiesta)) is not None:
            return no
        return web.json_response({"SubSysList": [{"SubSys": area} for area in self.aree]})

    async def _zone(self, richiesta: web.Request) -> web.Response:
        if (no := self._prima(richiesta)) is not None:
            return no
        return web.json_response({"ZoneList": [{"Zone": zona} for zona in self.zone]})

    def _area(self, richiesta: web.Request) -> dict | None:
        return next((a for a in self.aree if str(a["id"]) == richiesta.match_info["area"]), None)

    async def _inserisci(self, richiesta: web.Request) -> web.Response:
        if (no := self._prima(richiesta)) is not None:
            return no
        via = richiesta.query.get("ways", "")
        self.comandi.append((f"arm/{richiesta.match_info['area']}", via))
        area = self._area(richiesta)
        if area is None or via not in ("away", "stay"):
            return self._no(400, "badParameters")
        if self.rifiuta:
            return self._no(403, self.rifiuta)
        area["arming"] = via
        for zona in self.zone:
            if "armed" in zona:
                zona["armed"] = True
        return web.json_response({"statusCode": 1, "statusString": "OK", "subStatusCode": "ok"})

    async def _disinserisci(self, richiesta: web.Request) -> web.Response:
        if (no := self._prima(richiesta)) is not None:
            return no
        self.comandi.append((f"disarm/{richiesta.match_info['area']}", ""))
        area = self._area(richiesta)
        if area is None:
            return self._no(400, "badParameters")
        area["arming"] = "disarm"
        area["alarm"] = False
        return web.json_response({"statusCode": 1, "statusString": "OK", "subStatusCode": "ok"})

    def _zona_chiesta(self, richiesta: web.Request) -> dict | None:
        return next((z for z in self.zone if str(z["id"]) == richiesta.match_info["zona"] and "bypassed" in z), None)

    async def _escludi(self, richiesta: web.Request) -> web.Response:
        return await self._esclusione(richiesta, True)

    async def _riprendi(self, richiesta: web.Request) -> web.Response:
        return await self._esclusione(richiesta, False)

    async def _esclusione(self, richiesta: web.Request, esclusa: bool) -> web.Response:
        if (no := self._prima(richiesta)) is not None:
            return no
        self.comandi.append((f"{'bypass' if esclusa else 'Recoverbypass'}/{richiesta.match_info['zona']}", ""))
        zona = self._zona_chiesta(richiesta)
        if zona is None:
            return self._no(400, "badParameters")
        zona["bypassed"] = esclusa
        return web.json_response({"statusCode": 1, "statusString": "OK", "subStatusCode": "ok"})


def dati_di_prova(finta: CentraleHikvisionFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    return {"host": "127.0.0.1", "port": finta.porta, "utente": UTENTE, "password": PASSWORD}


def collega(finta: CentraleHikvisionFinta) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi alla finta: per questa niente."""
    return contextlib.nullcontext()
