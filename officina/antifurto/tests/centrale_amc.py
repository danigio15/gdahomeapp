"""Un cloud AMC finto: il WebSocket dell'app, su 127.0.0.1, con dietro una centrale.

Risponde come il cloud vero a `loginUser`, `getStates` e `setStates` (messaggi,
sezioni e stati sono quelli documentati in `marche/amc.py`): il gettone vale
solo sul filo che l'ha avuto, a un comando non risponde e lo stato nuovo lo
spinge da sé — tutto intero, come fa con una X412, o a toppe (`applyPatch`).
Tiene il conto di quello che gli è stato chiesto, così le prove sanno che cosa
è passato sul filo.

La centrale è una X412 con un gruppo «Tutto», un'area «Casa» e tre zone; con
`protocollo = 2` diventa una di quelle che vogliono il codice utente.
"""

from __future__ import annotations

import contextlib
import copy
import json
from unittest.mock import patch

from aiohttp import WSMsgType, web

EMAIL = "casa@example.com"
PASSWORD = "parola-di-prova"
UID = "0123456789ABCDEF0123456789ABCDEF"
UTENTE_CENTRALE = "casa"
PASSWORD_CENTRALE = "chiave-di-prova"
CODICE = "246810"
NUMERO_DELL_UTENTE = 3
MODELLO = "X412"
FIRMWARE = "3.73"

GRUPPI, AREE, ZONE, USCITE, SISTEMA, NOTIFICHE, UTENTI = 0, 1, 2, 3, 4, 5, 7
_NOMI_DELLE_SEZIONI = {
    GRUPPI: "GRUPPI",
    AREE: "AREE",
    ZONE: "INGRESSI",
    USCITE: "USCITE",
    SISTEMA: "STATO SISTEMA",
    NOTIFICHE: "Notifications",
}
_SISTEMA = (
    "Segnale GSM",
    "Livello Batteria",
    "Alimentazione",
    "Linea Telefonica",
    "Tamper Centrale",
    "Tamper Linee",
    "Periferiche",
    "Connessioni",
    "Wireless",
)


def voce(sezione: int, indice: int, nome: str, *, figli: int = 0, in_vista: bool = True, accesa: bool = False) -> dict:
    """Una voce di una sezione, con tutti i campi che il cloud vero le dà."""
    return {
        "index": indice,
        "name": nome,
        "Id": 40000 + sezione * 100 + indice,
        "states": {
            "redalert": 0,
            "progress": 0,
            "bit_showHide": int(in_vista),
            "bit_on": int(accesa),
            # Si comandano gruppi, aree, zone e uscite; le voci del sistema no.
            "bit_exludable": int(sezione != SISTEMA),
            "bit_armed": 0,
            "anomaly": 0,
            "bit_opened": 0,
            "bit_notReady": 0,
            "remote": False,
        },
        "unvisited": 0,
        "group": sezione,
        "filters": [f"{sezione}.{indice}"],
        "sonIDs": figli,
        "notifications": [],
    }


class CentraleAmcFinta:
    def __init__(self) -> None:
        self.protocollo = 1
        self.nome = "Casa"
        self.sezioni: dict[int, list[dict]] = {
            GRUPPI: [voce(GRUPPI, 0, "Tutto", figli=0b1)],
            AREE: [voce(AREE, 0, "Casa", figli=0b111)],
            ZONE: [
                voce(ZONE, 0, "Porta ingresso", accesa=True),
                voce(ZONE, 1, "Finestra cucina", accesa=True),
                voce(ZONE, 2, "IR soggiorno", accesa=True),
                voce(ZONE, 3, "Riserva", accesa=True, in_vista=False),
            ],
            USCITE: [],
            SISTEMA: [voce(SISTEMA, indice, nome) for indice, nome in enumerate(_SISTEMA)],
            NOTIFICHE: [],
        }
        # In che ordine le sezioni stanno in `data`: chi legge le cerca per `index`.
        self.ordine = [GRUPPI, AREE, ZONE, USCITE, SISTEMA, NOTIFICHE]
        self.utenti = {CODICE: {"name": "Utente 1", "index": NUMERO_DELL_UTENTE, "exclusionLists": {}}}

        # Come si comporta, per le prove.
        self.spinge = "tutto"  # dopo un comando: «tutto», «toppe» o «niente»
        self.inserisce_con_zone_aperte = False
        self.esito_accesso: str | None = None  # al posto di «Logged»
        self.stato_centrale: tuple[int, str] | None = None  # (statusID, status) al posto dello stato vero
        self.scorda = 0  # quante volte ancora risponde «not logged, please login»
        self.nuda = 0  # quante volte ancora risponde senza busta
        self.muta = False  # a `getStates` non risponde

        # Quello che è passato sul filo.
        self.ricevuti: list[dict] = []
        self.accessi = 0
        self.fili: list[dict] = []
        self._gettoni = 0
        self._runner: web.AppRunner | None = None
        self.porta = 0

    # --- Per le prove ----------------------------------------------------------

    @property
    def indirizzo(self) -> str:
        return f"ws://127.0.0.1:{self.porta}/ws/client"

    def trova(self, sezione: int, indice: int) -> dict:
        return next(v for v in self.sezioni[sezione] if v["index"] == indice)

    def stati(self, sezione: int, indice: int) -> dict:
        return self.trova(sezione, indice)["states"]

    def chiesti(self, comando: str) -> list[dict]:
        return [m for m in self.ricevuti if m.get("command") == comando]

    def apri(self, indice: int, aperta: bool = True) -> None:
        """Una zona si apre (o un sensore vede muoversi): `bit_opened` e `anomaly` insieme."""
        self.stati(ZONE, indice).update(bit_opened=int(aperta), anomaly=int(aperta))
        self._ricalcola()

    def escludi(self, indice: int, esclusa: bool = True) -> None:
        self.stati(ZONE, indice)["bit_on"] = int(not esclusa)
        self._ricalcola()

    def aggiungi_area(self, nome: str, zone: tuple[str, ...] = ()) -> dict:
        """Un'area in più, con le sue zone nuove; entra anche nel gruppo «Tutto»."""
        maschera = 0
        for nome_zona in zone:
            indice = max(v["index"] for v in self.sezioni[ZONE]) + 1
            self.sezioni[ZONE].append(voce(ZONE, indice, nome_zona, accesa=True))
            maschera |= 1 << indice
        area = voce(AREE, max(v["index"] for v in self.sezioni[AREE]) + 1, nome, figli=maschera)
        self.sezioni[AREE].append(area)
        self.trova(GRUPPI, 0)["sonIDs"] |= 1 << area["index"]
        return area

    def _zone_di(self, area: dict) -> list[dict]:
        return [z for z in self.sezioni[ZONE] if area["sonIDs"] >> z["index"] & 1]

    def _ricalcola(self) -> None:
        """Quello che la centrale deduce: aree non pronte, zone di aree inserite, gruppi."""
        for zona in self.sezioni[ZONE]:
            zona["states"]["bit_armed"] = 0
        for area in self.sezioni[AREE]:
            sue = self._zone_di(area)
            ferma = any(z["states"]["bit_opened"] and z["states"]["bit_on"] for z in sue)
            area["states"].update(anomaly=int(ferma), bit_notReady=int(ferma))
            if area["states"]["bit_on"]:
                for zona in sue:
                    zona["states"]["bit_armed"] = 1
        for gruppo in self.sezioni[GRUPPI]:
            sue = [a["states"] for a in self.sezioni[AREE] if gruppo["sonIDs"] >> a["index"] & 1]
            ferma = any(s["bit_notReady"] for s in sue)
            gruppo["states"].update(
                bit_on=int(bool(sue) and all(s["bit_on"] for s in sue)), anomaly=int(ferma), bit_notReady=int(ferma)
            )

    def documento(self) -> dict:
        """La centrale come la dà `getStates` con `layout: null`."""
        data = [
            {"index": s, "name": _NOMI_DELLE_SEZIONI[s], "list": copy.deepcopy(self.sezioni[s]), "unvisited": 0}
            for s in self.ordine
        ]
        if self.protocollo >= 2:
            data.append({"index": UTENTI, "users": copy.deepcopy(self.utenti)})
        partizioni = self.sezioni[GRUPPI] + self.sezioni[AREE]
        return {
            "amcProtoVer": self.protocollo,
            "realName": self.nome,
            "statusID": 1,
            "status": f"working {MODELLO}/{FIRMWARE}",
            "generalStates": {
                "armedCount": sum(v["states"]["bit_on"] for v in partizioni),
                "redalertCount": sum(v["states"]["redalert"] for v in partizioni),
                "anomalyCount": sum(v["states"]["anomaly"] for v in partizioni),
                "remoteCount": 0,
            },
            "data": data,
            "videos": None,
        }

    async def spingi_messaggio(self, messaggio: dict) -> None:
        for filo in list(self.fili):
            if filo["gettone"]:
                await filo["ws"].send_json(messaggio)

    async def spingi(self) -> None:
        """Rimanda tutto lo stato a chi è entrato, come il cloud vero a ogni cambiamento."""
        await self.spingi_messaggio(
            {"command": "getStates", "status": "ok", "layout": None, "centrals": {UID: self.documento()}}
        )

    async def spingi_toppe(self, *toppe: dict) -> None:
        await self.spingi_messaggio({"command": "applyPatch", "patch": list(toppe)})

    def toppa_degli_stati(self, sezione: int, indice: int) -> dict:
        """La toppa con cui il cloud dice gli stati nuovi di una voce: per `index`, non per posto."""
        return {
            "op": "replace",
            "path": f"/centrals/{UID}/data/{sezione}/list/{indice}/states",
            "value": dict(self.stati(sezione, indice)),
        }

    async def cade(self) -> None:
        """Il cloud lascia cadere tutti i fili."""
        for filo in list(self.fili):
            await filo["ws"].close()

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        app = web.Application()
        app.router.add_get("/ws/client", self._filo)
        self._runner = web.AppRunner(app)
        await self._runner.setup()
        sito = web.TCPSite(self._runner, "127.0.0.1", 0)
        await sito.start()
        self.porta = self._runner.addresses[0][1]

    async def ferma(self) -> None:
        await self.cade()
        if self._runner is not None:
            await self._runner.cleanup()

    async def _filo(self, richiesta: web.Request) -> web.WebSocketResponse:
        ws = web.WebSocketResponse()
        await ws.prepare(richiesta)
        filo = {"ws": ws, "gettone": None}
        self.fili.append(filo)
        try:
            async for pezzo in ws:
                if pezzo.type is not WSMsgType.TEXT:
                    continue
                messaggio = json.loads(pezzo.data)
                self.ricevuti.append(messaggio)
                comando = messaggio.get("command")
                if comando == "loginUser":
                    await self._login(filo, messaggio)
                elif comando == "getStates":
                    await self._get_states(filo, messaggio)
                elif comando == "setStates" and filo["gettone"] and messaggio.get("token") == filo["gettone"]:
                    await self._set_states(messaggio)
        finally:
            self.fili.remove(filo)
        return ws

    async def _login(self, filo: dict, messaggio: dict) -> None:
        self.accessi += 1
        dati = messaggio.get("data") or {}
        if self.esito_accesso is not None:
            esito = self.esito_accesso
        elif dati.get("email") != EMAIL:
            esito = "User not found"
        elif dati.get("password") != PASSWORD:
            esito = "Wrong password"
        else:
            esito = "Logged"
        if esito != "Logged":
            filo["gettone"] = None
            await filo["ws"].send_json({"command": "loginUser", "status": esito})
            return
        self._gettoni += 1
        filo["gettone"] = f"gettone-{self._gettoni}"
        await filo["ws"].send_json(
            {
                "command": "loginUser",
                "user": {"email": EMAIL, "token": filo["gettone"], "userState": "confirmed"},
                "token": None,
                "status": "Logged",
            }
        )

    async def _get_states(self, filo: dict, messaggio: dict) -> None:
        if self.muta:
            return
        # Il gettone vale solo sul filo che l'ha avuto.
        if not filo["gettone"] or messaggio.get("token") != filo["gettone"] or self.scorda > 0:
            self.scorda = max(self.scorda - 1, 0)
            filo["gettone"] = None
            await filo["ws"].send_json(
                {"command": "getStates", "status": "error", "message": "not logged, please login"}
            )
            return
        chiesta = (messaggio.get("centrals") or [{}])[0]
        esito = "ok"
        if chiesta.get("centralID") != UID:
            centrale, esito = {"statusID": -1, "status": "not available"}, "ko"
        elif (chiesta.get("centralUsername"), chiesta.get("centralPassword")) != (UTENTE_CENTRALE, PASSWORD_CENTRALE):
            centrale = {
                "amcProtoVer": self.protocollo,
                "realName": self.nome,
                "statusID": 0,
                "status": f"wrong login {MODELLO}/{FIRMWARE}",
            }
        elif self.stato_centrale is not None:
            numero, testo = self.stato_centrale
            centrale, esito = {"statusID": numero, "status": testo}, ("ko" if numero < 0 else "ok")
        else:
            centrale = self.documento()
            if messaggio.get("layout") == "list":
                del centrale["data"]
        if self.nuda > 0:
            self.nuda -= 1
            await filo["ws"].send_json({chiesta.get("centralID"): centrale})
            return
        await filo["ws"].send_json(
            {
                "command": "getStates",
                "status": esito,
                "layout": messaggio.get("layout"),
                "centrals": {chiesta.get("centralID"): centrale},
            }
        )

    def _inserisci_area(self, area: dict, accesa: bool) -> None:
        if accesa and area["states"]["bit_notReady"] and not self.inserisce_con_zone_aperte:
            return
        area["states"]["bit_on"] = int(accesa)

    def _esegui(self, messaggio: dict) -> None:
        if (messaggio.get("centralID"), messaggio.get("centralUsername"), messaggio.get("centralPassword")) != (
            UID,
            UTENTE_CENTRALE,
            PASSWORD_CENTRALE,
        ):
            return
        # Come il cloud vero: `state` è un booleano JSON, 1 e null li ignora senza dire niente.
        accesa = messaggio.get("state")
        if not isinstance(accesa, bool):
            return
        if self.protocollo >= 2:
            # Chi comanda: il codice è una stringa, il numero dell'utente un numero.
            pin, numero = messaggio.get("userPIN"), messaggio.get("userIdx")
            utente = self.utenti.get(pin) if isinstance(pin, str) else None
            if utente is None or type(numero) is not int or numero != utente["index"]:
                return
        sezione, indice = messaggio.get("group"), messaggio.get("index")
        if (sezione, indice) == (-1, -1):
            for area in self.sezioni[AREE]:
                self._inserisci_area(area, accesa)
        elif sezione == GRUPPI:
            gruppo = self.trova(GRUPPI, indice)
            for area in self.sezioni[AREE]:
                if gruppo["sonIDs"] >> area["index"] & 1:
                    self._inserisci_area(area, accesa)
        elif sezione == AREE:
            self._inserisci_area(self.trova(AREE, indice), accesa)
        elif sezione == ZONE:
            self.stati(ZONE, indice)["bit_on"] = int(accesa)
        self._ricalcola()

    async def _set_states(self, messaggio: dict) -> None:
        prima = copy.deepcopy(self.sezioni)
        with contextlib.suppress(StopIteration):
            self._esegui(messaggio)
        if self.spinge == "tutto":
            await self.spingi()
        elif self.spinge == "toppe":
            toppe = [
                self.toppa_degli_stati(sezione, adesso["index"])
                for sezione, voci in self.sezioni.items()
                for adesso, allora in zip(voci, prima[sezione], strict=True)
                if adesso["states"] != allora["states"]
            ]
            if toppe:
                await self.spingi_toppe(*toppe)


def dati_di_prova(finta: CentraleAmcFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    dati = {
        "utente": EMAIL,
        "password": PASSWORD,
        "id_centrale": UID,
        "utente_centrale": UTENTE_CENTRALE,
        "password_centrale": PASSWORD_CENTRALE,
    }
    # Il codice utente lo vogliono solo le centrali dalla versione 2 in su.
    return {**dati, "codice": CODICE} if finta.protocollo >= 2 else dati


def collega(finta: CentraleAmcFinta, **altro) -> contextlib.AbstractContextManager:
    """La marca va al cloud finto invece che a quello di AMC, e non aspetta:
    né fra un accesso e l'altro, né a lungo un effetto che non arriva. Con
    `altro` una prova cambia le attese che le servono."""
    return patch.multiple(
        "custom_components.gdahome_antifurto.marche.amc",
        **{
            "CLOUD": finta.indirizzo,
            # Chi è stato fermato per i troppi accessi, in un'altra prova: qui nessuno.
            "_FERMI": {},
            "ATTESA_FRA_ACCESSI": 0,
            "ATTESA_SE_FERMA": 0,
            "TEMPO_DELL_EFFETTO": 5.0,
            "PASSO_DELL_EFFETTO": 0.05,
            **altro,
        },
    )
