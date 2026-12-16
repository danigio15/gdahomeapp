"""Un cloud Ajax finto: la «Enterprise API», in HTTP, su 127.0.0.1.

Risponde come il cloud vero a `login`, `refresh`, all'elenco degli hub, all'hub,
ai suoi gruppi e ai suoi dispositivi, e ai comandi d'inserimento dell'hub e dei
gruppi (indirizzi, testate e campi sono quelli documentati in `marche/ajax.py`).
Tiene il conto di quello che gli è stato chiesto, così le prove sanno che cosa
è passato sul filo.

Dove i riferimenti non dicono come risponde il cloud vero, qui si è scelto il
caso più semplice, e lo si dice: lo stato di un hub è scritto sempre nella
forma lunga (`DISARMED_NIGHT_MODE_OFF`), quello di un hub coi gruppi inseriti
solo in parte è `PARTIALLY_ARMED`, un comando eseguito risponde 204, e la
parola dentro `bypassState` è inventata (alla marca importa solo che l'elenco
non sia vuoto). Dei messaggi dei no, sono del cloud vero solo i tre
dell'accesso scritti qui sotto: gli altri sono parole qualsiasi, che la marca
non legge.
"""

from __future__ import annotations

from collections.abc import Callable
import contextlib
import hashlib
from unittest.mock import patch

from aiohttp import web

CHIAVE_API = "chiave-di-prova-246810"
UTENTE = "casa@example.invalid"
PASSWORD = "parola-di-prova"
ID_UTENTE = "utente0001"
HUB = "00A10001"
SOTTOTIPO = "HUB_2_PLUS"
MODELLO = "Hub 2 Plus"
FIRMWARE = "2.19.1"

_NON_AUTORIZZATO = "User is not authorized"
_ACCESSO_SBAGLIATO = "Wrong login or password"
_VUOLE_IL_CODICE = "Totp is required for account with enabled 2FA"


class HubFinto:
    def __init__(self, ident: str, nome: str) -> None:
        self.id = ident
        self.nome = nome
        self.inserito = False
        self.notte = False
        self.manomesso = False
        self.a_corrente = True
        self.gruppi: list[dict] = []
        self.dispositivi: list[dict] = []
        # Per le prove: uno `state` scritto a mano, al posto di quello vero.
        self.stato_scritto: str | None = None

    def aggiungi(self, ident: str, nome: str, tipo: str, numero: int | None, **altro) -> dict:
        modello = {"online": True, "tampered": False, "bypassState": [], "batteryChargeLevelPercentage": 100, **altro}
        if numero is not None:
            modello["cmsDeviceIndex"] = numero
        dispositivo = {
            "id": ident,
            "hubId": self.id,
            "deviceName": nome,
            "deviceType": tipo,
            "roomId": "1",
            "groupId": None,
            "model": modello,
        }
        self.dispositivi.append(dispositivo)
        return dispositivo

    def coi_gruppi(self, *nomi: str) -> list[dict]:
        """Accende i gruppi. I dispositivi vanno tutti nel primo, finché una prova non li sposta."""
        self.gruppi = [
            {
                "id": str(numero),
                "groupName": nome,
                "state": "DISARMED",
                "bulkArmInvolved": True,
                "bulkDisarmInvolved": True,
            }
            for numero, nome in enumerate(nomi, start=1)
        ]
        for dispositivo in self.dispositivi:
            dispositivo["groupId"] = "1"
        return self.gruppi

    def stato(self) -> str:
        if self.stato_scritto is not None:
            return self.stato_scritto
        notte = "ON" if self.notte else "OFF"
        if not self.gruppi:
            return f"{'ARMED' if self.inserito else 'DISARMED'}_NIGHT_MODE_{notte}"
        inseriti = [gruppo["state"] == "ARMED" for gruppo in self.gruppi]
        if all(inseriti):
            return f"ARMED_NIGHT_MODE_{notte}"
        if any(inseriti):
            return "PARTIALLY_ARMED"
        return f"DISARMED_NIGHT_MODE_{notte}"

    def dettagli(self) -> dict:
        return {
            "id": self.id,
            "name": self.nome,
            "state": self.stato(),
            "groupsEnabled": bool(self.gruppi),
            "hubSubtype": SOTTOTIPO,
            "color": "WHITE",
            "firmware": {"version": FIRMWARE},
            "tampered": self.manomesso,
            "externallyPowered": self.a_corrente,
            "battery": {"chargeLevelPercentage": 100},
        }

    def aperte(self, gruppo: str | None = None) -> bool:
        """C'è un contatto aperto e non escluso (in quel gruppo, o dovunque)?"""
        return any(
            d["model"].get("reedClosed") is False
            and not d["model"].get("bypassState")
            and not d["model"].get("bypassed")
            and (gruppo is None or d["groupId"] == gruppo)
            for d in self.dispositivi
        )


class CentraleAjaxFinta:
    def __init__(self) -> None:
        casa = HubFinto(HUB, "Casa")
        casa.aggiungi("00B10001", "Porta ingresso", "DoorProtect", 1, reedClosed=True)
        casa.aggiungi("00B10002", "Finestra cucina", "DoorProtectPlus", 2, reedClosed=True, extraContactAware=False)
        casa.aggiungi("00B10003", "IR soggiorno", "MotionProtect", 3)
        # Non è una zona: una sirena.
        casa.aggiungi("00B10004", "Sirena", "HomeSiren", 4)
        self.hub: dict[str, HubFinto] = {HUB: casa}
        self.gettoni: set[str] = set()
        self.rinnovabili: set[str] = set()
        self._contatore = 0
        # Quello che è passato sul filo.
        self.tentativi: list[dict] = []
        self.testate_dell_accesso: dict[str, str] = {}
        self.accessi = 0
        self.rinnovi = 0
        self.richieste: list[tuple[str, str]] = []
        self.comandi: list[tuple[str, str | None, dict]] = []
        self.arricchiti = 0
        # Come si comporta, per le prove.
        self.frenata = 0  # quante volte ancora risponde 429
        self.frena_gli_accessi = False
        self.rotta = False  # risponde 500 a tutto
        self.sporca = False  # risponde qualcosa che non è JSON
        self.due_passaggi = False  # l'account vuole il codice a tempo
        self.bloccato = False  # l'account è chiuso fuori (423)
        self.senza_permesso = False  # l'account non può comandare
        self.ritardo = 0  # per quante letture dello stato un comando non si vede ancora
        self.disarm_lascia_la_notte = False
        self._in_arrivo: list[list] = []
        self._runner: web.AppRunner | None = None
        self.porta = 0

    @property
    def casa(self) -> HubFinto:
        return self.hub[HUB]

    # --- Per le prove ----------------------------------------------------------

    def apri(self, indice: int, aperta: bool = True) -> None:
        """Apre (o richiude) un contatto di «Casa»."""
        self.casa.dispositivi[indice]["model"]["reedClosed"] = not aperta

    def escludi(self, indice: int, esclusa: bool = True) -> None:
        self.casa.dispositivi[indice]["model"]["bypassState"] = ["BYPASS"] if esclusa else []

    def aggiungi_hub(self, ident: str, nome: str) -> HubFinto:
        self.hub[ident] = HubFinto(ident, nome)
        return self.hub[ident]

    def dimentica_i_gettoni(self, *, anche_i_rinnovi: bool = False) -> None:
        """Il gettone di sessione è scaduto; e, volendo, anche quello di rinnovo."""
        self.gettoni.clear()
        if anche_i_rinnovi:
            self.rinnovabili.clear()

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        app = web.Application()
        app.router.add_post("/api/login", self._login)
        app.router.add_post("/api/refresh", self._refresh)
        app.router.add_get("/api/user/{utente}/hubs", self._hubs)
        app.router.add_get("/api/user/{utente}/hubs/{hub}", self._hub)
        app.router.add_get("/api/user/{utente}/hubs/{hub}/groups", self._gruppi)
        app.router.add_get("/api/user/{utente}/hubs/{hub}/devices", self._dispositivi)
        app.router.add_put("/api/user/{utente}/hubs/{hub}/commands/arming", self._comanda_hub)
        app.router.add_put("/api/user/{utente}/hubs/{hub}/groups/{gruppo}/commands/arming", self._comanda_gruppo)
        self._runner = web.AppRunner(app)
        await self._runner.setup()
        sito = web.TCPSite(self._runner, "127.0.0.1", 0)
        await sito.start()
        self.porta = self._runner.addresses[0][1]

    async def ferma(self) -> None:
        if self._runner is not None:
            await self._runner.cleanup()

    @staticmethod
    def _no(stato: int, messaggio: str = "") -> web.Response:
        return web.json_response({"message": messaggio, "messageId": "prova"}, status=stato)

    def _gettoni_nuovi(self) -> dict:
        self._contatore += 1
        gettone, rinnovo = f"sessione-{self._contatore}", f"rinnovo-{self._contatore}"
        self.gettoni.add(gettone)
        self.rinnovabili.add(rinnovo)
        return {"sessionToken": gettone, "userId": ID_UTENTE, "refreshToken": rinnovo}

    def _prima(self, richiesta: web.Request) -> web.Response | None:
        """Quello che vale per ogni richiesta: il guasto, e la chiave API."""
        self.richieste.append((richiesta.method, richiesta.path_qs.removeprefix("/api/")))
        if self.rotta:
            return web.Response(status=500)
        if richiesta.headers.get("X-Api-Key") != CHIAVE_API:
            return self._no(401, _NON_AUTORIZZATO)
        return None

    def _autorizzata(self, richiesta: web.Request) -> web.Response | None:
        """Per le richieste di un utente: anche il gettone, e che l'utente sia lui."""
        if (no := self._prima(richiesta)) is not None:
            return no
        if richiesta.headers.get("X-Session-Token") not in self.gettoni:
            return self._no(401, "Session token is invalid or expired")
        if richiesta.match_info["utente"] != ID_UTENTE:
            return self._no(403, "Access denied")
        if self.frenata > 0:
            self.frenata -= 1
            return web.Response(status=429, headers={"Retry-After": "60"})
        if self.sporca:
            return web.Response(text="<html>manutenzione</html>", content_type="text/html")
        return None

    async def _login(self, richiesta: web.Request) -> web.Response:
        if (no := self._prima(richiesta)) is not None:
            return no
        corpo = await richiesta.json()
        self.tentativi.append(corpo)
        self.testate_dell_accesso = dict(richiesta.headers)
        if self.frena_gli_accessi:
            return web.Response(status=429)
        if self.bloccato:
            return web.json_response({"messageId": "prova"}, status=423)
        giusta = hashlib.sha256(PASSWORD.encode()).hexdigest()
        if corpo.get("login") != UTENTE or corpo.get("passwordHash") != giusta:
            return self._no(401, _ACCESSO_SBAGLIATO)
        if self.due_passaggi and not corpo.get("totp"):
            return self._no(400, _VUOLE_IL_CODICE)
        self.accessi += 1
        return web.json_response(self._gettoni_nuovi())

    async def _refresh(self, richiesta: web.Request) -> web.Response:
        if (no := self._prima(richiesta)) is not None:
            return no
        corpo = await richiesta.json()
        if corpo.get("userId") != ID_UTENTE or corpo.get("refreshToken") not in self.rinnovabili:
            return self._no(401, "Refresh token is invalid or expired")
        # Il gettone di rinnovo vale una volta: ne arriva uno nuovo.
        self.rinnovabili.discard(corpo["refreshToken"])
        self.rinnovi += 1
        return web.json_response(self._gettoni_nuovi())

    def _suo(self, richiesta: web.Request) -> HubFinto | None:
        return self.hub.get(richiesta.match_info["hub"])

    def _scorre(self) -> None:
        """Una lettura dello stato: i comandi in ritardo si avvicinano, e quelli arrivati si vedono."""
        ancora = []
        for voce in self._in_arrivo:
            if voce[0] <= 0:
                voce[1]()
            else:
                voce[0] -= 1
                ancora.append(voce)
        self._in_arrivo = ancora

    def _esegue(self, effetto: Callable[[], None]) -> None:
        if self.ritardo > 0:
            self._in_arrivo.append([self.ritardo, effetto])
        else:
            effetto()

    async def _hubs(self, richiesta: web.Request) -> web.Response:
        if (no := self._autorizzata(richiesta)) is not None:
            return no
        return web.json_response([{"hubId": ident} for ident in self.hub])

    async def _hub(self, richiesta: web.Request) -> web.Response:
        if (no := self._autorizzata(richiesta)) is not None:
            return no
        hub = self._suo(richiesta)
        if hub is None:
            return self._no(404, "Hub not found")
        self._scorre()
        return web.json_response(hub.dettagli())

    async def _gruppi(self, richiesta: web.Request) -> web.Response:
        if (no := self._autorizzata(richiesta)) is not None:
            return no
        hub = self._suo(richiesta)
        if hub is None:
            return self._no(404, "Hub not found")
        self._scorre()
        return web.json_response(hub.gruppi)

    async def _dispositivi(self, richiesta: web.Request) -> web.Response:
        if (no := self._autorizzata(richiesta)) is not None:
            return no
        hub = self._suo(richiesta)
        if hub is None:
            return self._no(404, "Hub not found")
        if richiesta.query.get("enrich") != "true":
            # Senza `enrich` il cloud dà solo il riassunto.
            return web.json_response([{k: v for k, v in d.items() if k != "model"} for d in hub.dispositivi])
        self.arricchiti += 1
        return web.json_response(hub.dispositivi)

    async def _comanda_hub(self, richiesta: web.Request) -> web.Response:
        if (no := self._autorizzata(richiesta)) is not None:
            return no
        hub = self._suo(richiesta)
        corpo = await richiesta.json()
        self.comandi.append((richiesta.match_info["hub"], None, corpo))
        if hub is None:
            return self._no(404, "Hub not found")
        if self.senza_permesso:
            return self._no(403, "Access denied")
        comando = corpo.get("command")
        if comando in ("ARM", "NIGHT_MODE_ON") and hub.aperte() and not corpo.get("ignoreProblems"):
            return self._no(412, "Arming is prevented by malfunctions")
        if comando == "ARM":
            self._esegue(lambda: self._tutto(hub, True))
        elif comando == "DISARM":
            self._esegue(lambda: self._tutto(hub, False))
        elif comando in ("NIGHT_MODE_ON", "NIGHT_MODE_OFF"):
            self._esegue(lambda: setattr(hub, "notte", comando == "NIGHT_MODE_ON"))
        else:
            return self._no(400, "Unknown command")
        return web.Response(status=204)

    def _tutto(self, hub: HubFinto, inserito: bool) -> None:
        hub.inserito = inserito
        for gruppo in hub.gruppi:
            gruppo["state"] = "ARMED" if inserito else "DISARMED"
        if not inserito and not self.disarm_lascia_la_notte:
            hub.notte = False

    async def _comanda_gruppo(self, richiesta: web.Request) -> web.Response:
        if (no := self._autorizzata(richiesta)) is not None:
            return no
        hub = self._suo(richiesta)
        corpo = await richiesta.json()
        self.comandi.append((richiesta.match_info["hub"], richiesta.match_info["gruppo"], corpo))
        gruppo = next((g for g in hub.gruppi if g["id"] == richiesta.match_info["gruppo"]), None) if hub else None
        if gruppo is None:
            return self._no(404, "Group not found")
        if self.senza_permesso:
            return self._no(403, "Access denied")
        comando = corpo.get("command")
        if comando not in ("ARM", "DISARM"):
            return self._no(400, "Unknown command")
        if comando == "ARM" and hub.aperte(gruppo["id"]) and not corpo.get("ignoreProblems"):
            return self._no(412, "Arming is prevented by malfunctions")
        self._esegue(lambda: gruppo.update(state="ARMED" if comando == "ARM" else "DISARMED"))
        return web.Response(status=204)


def dati_di_prova(finta: CentraleAjaxFinta) -> dict:
    """I dati della procedura guidata che portano a questo cloud finto."""
    return {"chiave_api": CHIAVE_API, "utente": UTENTE, "password": PASSWORD}


def collega(finta: CentraleAjaxFinta) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi al cloud finto: il suo indirizzo
    al posto di quello vero, nessuna sessione rimasta da prima, e niente attese."""
    return patch.multiple(
        "custom_components.gdahome_antifurto.marche.ajax",
        CLOUD=f"http://127.0.0.1:{finta.porta}/api",
        _SESSIONI={},
        ATTESA_SE_FRENATA=0,
        ATTESA_DOPO_COMANDO=0,
    )
