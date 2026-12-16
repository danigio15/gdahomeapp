"""Un cloud El.Mo. finto: l'API di e-Connect e la sua pagina d'accesso, su 127.0.0.1.

Risponde come il cloud vero a `api/login`, alla pagina d'accesso (qui sotto
`/pagina`), a `api/strings`, `api/areas`, `api/inputs`, `api/statusadv` e ai
tre `api/panel/sync…` (il formato è quello documentato in `marche/elmo.py`, e
le risposte hanno i campi di quelle del riferimento). Tiene il conto di quello
che gli è stato chiesto, così le prove sanno che cosa è passato sul filo.

Cinque cose il riferimento non le dice, e qui sono una scelta di questo
cloud finto, non un fatto: che con un ingresso aperto e non escluso
l'inserimento sia rifiutato (`rifiuta_con_zone_aperte`); se inserire un
settore già inserito sia un no (`rifiuta_se_gia_cosi`: di serie no, e la marca
è provata in tutti e due i modi); che cosa c'è nello stato «azzerato» oltre
all'`Id` a 1; che la sessione dell'API da sola non valga per leggere
(`solo_dalla_pagina`: il riferimento dice solo che non riceve gli
aggiornamenti); e che a centrale non collegata anche `syncLogin` risponda
«Centrale non connessa», come fanno le letture.
"""

from __future__ import annotations

import contextlib
import secrets
from unittest.mock import patch

from aiohttp import web

UTENTE = "utente.prova"
PASSWORD = "parola-di-prova"
DOMINIO = "default"
CODICE = "246810"
MODELLO = "ET-PROVA"
VERSIONE = "4.2.1"

# Dove rimanda quando l'impianto «sta su un altro indirizzo»: è sempre lui.
ALTROVE = "/altrove"
PAGINA = "/pagina"

_SETTORI, _INGRESSI = 9, 10
_NON_COLLEGATA = '"Centrale non connessa"'


def _sessione() -> str:
    """Una sessione nuova, fatta come quelle vere: cinque gruppi di cifre esadecimali."""
    g = secrets.token_hex(16)
    return f"{g[:8]}-{g[8:12]}-{g[12:16]}-{g[16:20]}-{g[20:]}"


class CentraleElmoFinta:
    def __init__(self) -> None:
        self.settori: list[dict] = []
        self.ingressi: list[dict] = []
        self.nomi: dict[tuple[int, int], str] = {}
        self.aggiungi_settore("Casa")
        for nome in ("Porta ingresso", "Finestra cucina", "IR soggiorno"):
            self.aggiungi_ingresso(nome)
        self.aggiungi_ingresso("Riserva", in_uso=False)
        self.anomalie = {
            "HasAnomaly": False,
            "PanelTamper": 0,
            "PanelNoPower": 0,
            "PanelLowBattery": 0,
            "GsmAnomaly": 0,
            "GsmLowBalance": 0,
            "PstnAnomaly": 0,
            "SystemTest": 0,
            "ModuleRegistration": 0,
            "RfInterference": 0,
            "InputFailure": 0,
            "InputAlarm": 0,
            "InputBypass": 0,
            "InputLowBattery": 0,
            "InputNoSupervision": 0,
            "DeviceTamper": 0,
            "DeviceFailure": 0,
            "DeviceNoPower": 0,
            "DeviceLowBattery": 0,
            "DeviceNoSupervision": 0,
            "DeviceSystemBlock": 0,
        }
        self.utente = UTENTE
        self.password = PASSWORD
        self.dominio = DOMINIO
        self.codice = CODICE
        self.utente_del_codice = "1"
        self.senza_numero_utente = True  # `LoginWithoutUserID`

        self.sessioni: set[str] = set()
        self.lucchetto = ""  # la sessione che tiene la centrale
        self.accessi = 0  # quante volte `api/login` ha detto di sì
        self.pagine: list[str] = []  # i domini con cui è stata chiesta la pagina d'accesso
        self.chiamate: list[tuple[str, dict]] = []  # (percorso, modulo senza la sessione)

        self.occupata = 0  # quante volte ancora `syncLogin` risponde 403
        self.rimanda = False  # `api/login` dice di andare ad ALTROVE
        self.collegata = True  # la centrale è collegata al cloud
        self.azzerata = False  # il cloud ha perso lo stato
        self.rotta = False  # risponde 500 a tutto
        self.rifiuta_con_zone_aperte = True
        self.rifiuta_se_gia_cosi = False  # dice di no a inserire un settore inserito, e viceversa
        self.solo_dalla_pagina = True
        self._runner: web.AppRunner | None = None
        self.porta = 0

    # --- Per le prove ----------------------------------------------------------

    def aggiungi_settore(self, nome: str, *, in_uso: bool = True) -> dict:
        indice = len(self.settori)
        settore = {
            "Active": False,
            "ActivePartial": False,
            "Max": False,
            "Activable": True,
            "ActivablePartial": False,
            "InUse": in_uso,
            "Id": 400101 + indice,
            "Index": indice,
            "Element": indice + 1,
            "CommandId": 0,
            "InProgress": False,
        }
        self.settori.append(settore)
        self.nomi[_SETTORI, indice] = nome
        return settore

    def aggiungi_ingresso(self, nome: str, *, in_uso: bool = True) -> dict:
        indice = len(self.ingressi)
        ingresso = {
            "Alarm": False,
            "MemoryAlarm": False,
            "Excluded": False,
            "InUse": in_uso,
            "IsVideo": False,
            "Id": 400201 + indice,
            "Index": indice,
            "Element": indice + 1,
            "CommandId": 0,
            "InProgress": False,
        }
        self.ingressi.append(ingresso)
        self.nomi[_INGRESSI, indice] = nome
        return ingresso

    def apri(self, numero: int, aperta: bool = True) -> None:
        """Apre (o chiude) l'ingresso con quel numero: quello del tastierino, da 1."""
        self.ingressi[numero - 1]["Alarm"] = aperta

    def comandi(self) -> list[dict]:
        """I moduli arrivati a `syncSendCommand`, in ordine."""
        return [modulo for percorso, modulo in self.chiamate if percorso == "panel/syncSendCommand"]

    def quante(self, percorso: str) -> int:
        return sum(1 for chiamato, _ in self.chiamate if chiamato == percorso)

    @property
    def indirizzo(self) -> str:
        return f"http://127.0.0.1:{self.porta}"

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        app = web.Application()
        for radice in ("", ALTROVE):
            app.router.add_get(f"{radice}/api/login", self._login)
            app.router.add_post(f"{radice}/api/strings", self._strings)
            app.router.add_post(f"{radice}/api/areas", self._areas)
            app.router.add_post(f"{radice}/api/inputs", self._inputs)
            app.router.add_post(f"{radice}/api/statusadv", self._statusadv)
            app.router.add_post(f"{radice}/api/panel/syncLogin", self._sync_login)
            app.router.add_post(f"{radice}/api/panel/syncLogout", self._sync_logout)
            app.router.add_post(f"{radice}/api/panel/syncSendCommand", self._sync_send_command)
        app.router.add_post(f"{PAGINA}/", self._pagina)
        app.router.add_post(f"{PAGINA}/{{dominio}}", self._pagina)
        self._runner = web.AppRunner(app)
        await self._runner.setup()
        sito = web.TCPSite(self._runner, "127.0.0.1", 0)
        await sito.start()
        self.porta = self._runner.addresses[0][1]

    async def ferma(self) -> None:
        if self._runner is not None:
            await self._runner.cleanup()

    def _pannello(self) -> dict:
        maggiore, minore, revisione = (int(n) for n in VERSIONE.split("."))
        return {
            "Description": f"{MODELLO} {VERSIONE}",
            "LastConnection": "01/01/2024 10:00:00",
            "LastDisconnection": "01/01/2024 09:59:00",
            "Major": maggiore,
            "Minor": minore,
            "SourceIP": "192.0.2.10",
            "ConnectionType": "EthernetWiFi",
            "DeviceClass": 92,
            "Revision": revisione,
            "Build": 1,
            "Brand": 0,
            "Language": 0,
            "Areas": 4,
            "SectorsPerArea": 4,
            "TotalSectors": 16,
            "Inputs": 24,
            "Outputs": 24,
            "Operators": 64,
            "SectorsInUse": [s["InUse"] for s in self.settori],
            "Model": MODELLO,
            "LoginWithoutUserID": self.senza_numero_utente,
            "AdditionalInfoSupported": 1,
            "IsFirePanel": False,
        }

    async def _login(self, richiesta: web.Request) -> web.Response:
        if self.rotta:
            return web.Response(status=500, text="Server Error")
        chi = richiesta.query
        if (chi.get("username"), chi.get("password"), chi.get("domain")) != (self.utente, self.password, self.dominio):
            return web.Response(status=403, text="Username or Password is invalid")
        sessione = _sessione()
        if self.rimanda and not richiesta.path.startswith(ALTROVE):
            return web.json_response(
                {
                    "SessionId": sessione,
                    "Domain": self.dominio,
                    "Redirect": True,
                    "RedirectTo": f"{self.indirizzo}{ALTROVE}",
                }
            )
        self.accessi += 1
        if not self.solo_dalla_pagina:
            self.sessioni.add(sessione)
        return web.json_response(
            {
                "SessionId": sessione,
                "Username": self.utente,
                "Domain": self.dominio,
                "Language": "it",
                "IsActivated": True,
                "IsConnected": self.collegata,
                "IsLoggedIn": False,
                "IsLoginInProgress": False,
                "CanElevate": True,
                "Panel": self._pannello(),
                "AccountId": 100,
                "IsManaged": False,
                "Redirect": False,
                "IsElevation": False,
            }
        )

    async def _pagina(self, richiesta: web.Request) -> web.Response:
        """La pagina d'accesso: a chi entra dà la pagina di stato, con la sessione dentro."""
        modulo = await richiesta.post()
        self.pagine.append(richiesta.match_info.get("dominio", ""))
        if (modulo.get("UserName"), modulo.get("Password")) != (self.utente, self.password):
            return web.Response(text="<html><body><form></form></body></html>", content_type="text/html")
        sessione = _sessione()
        self.sessioni.add(sessione)
        pagina = f"""<html><body><script type="text/javascript">
    var sessionTimeout = 1200000;
    var apiURL = '{self.indirizzo}/api/';
    var sessionId = '{sessione}';

    var canElevate = '1';
    var connectionStatus = '1';
</script></body></html>"""
        return web.Response(text=pagina, content_type="text/html")

    async def _modulo(self, richiesta: web.Request) -> tuple[dict, web.Response | None]:
        """Il modulo di una chiamata, e la risposta da dare subito se non può andare avanti."""
        modulo = dict(await richiesta.post())
        sessione = str(modulo.pop("sessionId", ""))
        percorso = richiesta.path.removeprefix(ALTROVE).removeprefix("/api/")
        self.chiamate.append((percorso, dict(modulo)))
        modulo["sessionId"] = sessione
        if self.rotta:
            return modulo, web.Response(status=500, text="Server Error")
        if sessione not in self.sessioni:
            return modulo, web.Response(status=401)
        return modulo, None

    async def _strings(self, richiesta: web.Request) -> web.Response:
        _, no = await self._modulo(richiesta)
        if no is not None:
            return no
        return web.json_response(
            [
                {
                    "AccountId": 1,
                    "Class": classe,
                    "Index": indice,
                    "Description": nome,
                    "Created": "/Date(1704103200000+0100)/",
                    "Version": "AAAAAAAAgPc=",
                }
                for (classe, indice), nome in self.nomi.items()
            ]
        )

    async def _stato(self, richiesta: web.Request, voci: list[dict]) -> web.Response:
        _, no = await self._modulo(richiesta)
        if no is not None:
            return no
        if not self.collegata:
            return web.Response(status=403, text=_NON_COLLEGATA, content_type="application/json")
        if self.azzerata:
            voci = [{**voce, "Id": 1, "InUse": False} for voce in voci[:1]]
        return web.json_response(voci)

    async def _areas(self, richiesta: web.Request) -> web.Response:
        return await self._stato(richiesta, self.settori)

    async def _inputs(self, richiesta: web.Request) -> web.Response:
        return await self._stato(richiesta, self.ingressi)

    async def _statusadv(self, richiesta: web.Request) -> web.Response:
        _, no = await self._modulo(richiesta)
        if no is not None:
            return no
        if not self.collegata:
            return web.Response(status=403, text=_NON_COLLEGATA, content_type="application/json")
        return web.json_response(
            {
                "StatusUid": 400301,
                "PanelLeds": {"InputsLed": 0, "AnomaliesLed": 0, "AlarmLed": 0, "TamperLed": 0},
                "PanelAnomalies": self.anomalie,
                "PanelAlignmentAdv": {"ManualFwUpAvailable": False, "Id": 1, "Index": -1, "Element": 0},
            }
        )

    @staticmethod
    def _esito(riuscito: bool) -> web.Response:
        return web.json_response(
            [{"Poller": {"Poller": 1, "Panel": 1}, "CommandId": 5, "Successful": riuscito, "ErrorMessages": []}]
        )

    async def _sync_login(self, richiesta: web.Request) -> web.Response:
        modulo, no = await self._modulo(richiesta)
        if no is not None:
            return no
        if not self.collegata:
            return web.Response(status=403, text=_NON_COLLEGATA, content_type="application/json")
        if self.occupata > 0:
            self.occupata -= 1
            return web.Response(status=403)
        if self.lucchetto and self.lucchetto != modulo["sessionId"]:
            return web.Response(status=403)
        if (modulo.get("userId"), modulo.get("password")) != (self.utente_del_codice, self.codice):
            return self._esito(False)
        self.lucchetto = modulo["sessionId"]
        return self._esito(True)

    async def _sync_logout(self, richiesta: web.Request) -> web.Response:
        modulo, no = await self._modulo(richiesta)
        if no is not None:
            return no
        if self.lucchetto != modulo["sessionId"]:
            return web.Response(status=403)
        self.lucchetto = ""
        return self._esito(True)

    async def _sync_send_command(self, richiesta: web.Request) -> web.Response:
        modulo, no = await self._modulo(richiesta)
        if no is not None:
            return no
        if self.lucchetto != modulo["sessionId"]:
            return web.Response(status=403)
        tipo, classe = int(modulo["CommandType"]), int(modulo["ElementsClass"])
        numero = int(modulo["ElementsIndexes"])
        voce = next((s for s in self.settori if s["Element"] == numero and s["InUse"]), None)
        if classe != _SETTORI or voce is None or tipo not in (1, 2):
            return self._esito(False)
        if self.rifiuta_se_gia_cosi and voce["Active"] == (tipo == 1):
            return self._esito(False)
        aperte = any(i["InUse"] and i["Alarm"] and not i["Excluded"] for i in self.ingressi)
        if tipo == 1 and aperte and self.rifiuta_con_zone_aperte:
            return self._esito(False)
        voce["Active"] = tipo == 1
        voce["ActivePartial"] = False
        return self._esito(True)


def dati_di_prova(finta: CentraleElmoFinta) -> dict:
    """I dati della procedura guidata che portano a questo cloud finto."""
    return {
        "utente": finta.utente,
        "password": finta.password,
        "dominio": finta.dominio,
        "metronet": False,
        "codice": finta.codice,
    }


def collega(finta: CentraleElmoFinta) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi alla finta: i due cloud (l'API e
    la pagina d'accesso) puntati a lei, e nessuna attesa quando è occupata."""
    return patch.multiple(
        "custom_components.gdahome_antifurto.marche.elmo",
        ECONNECT=finta.indirizzo,
        ECONNECT_PAGINA=f"{finta.indirizzo}{PAGINA}",
        METRONET=finta.indirizzo,
        METRONET_PAGINA=f"{finta.indirizzo}{PAGINA}",
        ATTESA_SE_OCCUPATA=0,
    )
