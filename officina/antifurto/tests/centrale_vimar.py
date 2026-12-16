"""Un gateway Vimar By-alarm (SAIG) finto: il suo WebSocket cifrato, su 127.0.0.1.

Risponde come il gateway vero a `session`, `attach`, `keepalive`,
`sfdiscovery` e `doaction` (il formato è quello documentato in
`marche/vimar.py`), col suo certificato firmato da sé e la sua chiave RSA per
il codice d'accesso. Fa la By-alarm Plus (blocchi `Saig2`, di serie) o la
By-alarm di prima (`plus=False`).

Dove il riferimento non dice come risponde il gateway vero, qui si è scelto, e
va saputo:

 - a `session`, a «ConfGateway» e a «InfoGateway» risponde con un risultato
   vuoto (il riferimento quelle risposte non le legge);
 - a un codice utente sbagliato risponde con l'errore 2, «permesso negato»;
 - a chi chiede senza essersi agganciato, o con un gettone non suo, risponde
   con l'errore 16, «errore di sessione»;
 - il contatore del codice d'accesso deve crescere a ogni uso.

Tiene il conto di quello che le è stato chiesto, così le prove sanno che cosa
è passato sul filo.
"""

from __future__ import annotations

import base64
import contextlib
import datetime
import functools
import json
from pathlib import Path
import secrets
import ssl
import tempfile
from unittest.mock import patch

from aiohttp import WSMsgType, web
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, padding, rsa
from cryptography.x509.oid import NameOID

PIN = "246810"
# Un codice che la centrale conosce ma che non può inserire né disinserire.
PIN_CHE_GUARDA = "135790"
UTENTE = "abitante@example.com"
ID_UTENTE = "0f0e0d0c-0b0a-4908-8706-050403020100"
DUID = "A00000FFF00001"
PASSWORD = "parola-del-gateway"

PERCORSO = "/wss"
SOTTOPROTOCOLLO = "ipconnector-protocol"

_ANOMALIE = (
    "DeviceTamper",
    "ControlUnitNoLink",
    "MainsACAbsent",
    "LowBattery",
    "BatteryDisconnected",
    "BatteryShortCircuit",
    "BatteryInefficiency",
    "PSTNNoLine",
    "GSMNoLine",
    "GSMJamming",
    "SomeDeviceBatteryLow",
)
# By-alarm: un comando per modo, col suo valore, e lo stato che ne viene.
_COMANDI = {
    ("SFE_Cmd_On", "On"): "Tot",
    ("SFE_Cmd_Int", "Int"): "Int",
    ("SFE_Cmd_Par", "Par"): "Par",
    ("SFE_Cmd_Dis", "Dis"): "Dis",
}


def _elemento(tipo: str, valore: str) -> dict:
    return {"sfetype": tipo, "value": valore}


def _json(valore) -> str:
    return json.dumps(valore, separators=(",", ":"))


@functools.cache
def chiave_rsa() -> rsa.RSAPrivateKey:
    """La chiave con cui il gateway finto apre i codici d'accesso: una per tutte le prove."""
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


def chiave_pubblica() -> str:
    return (
        chiave_rsa()
        .public_key()
        .public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
        .decode()
    )


def apri_codice(cifrato: str) -> str:
    """Quello che c'è dentro un codice d'accesso: `<gettone>:<codice>:<contatore>`."""
    return chiave_rsa().decrypt(base64.b64decode(cifrato), padding.PKCS1v15()).decode()


def certificato_a_caso() -> tuple[bytes, bytes]:
    """Un certificato firmato da sé, come quello del gateway: (chiave, certificato), in PEM."""
    chiave = ec.generate_private_key(ec.SECP256R1())
    nome = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "gateway-finto")])
    adesso = datetime.datetime.now(datetime.UTC)
    certificato = (
        x509.CertificateBuilder()
        .subject_name(nome)
        .issuer_name(nome)
        .public_key(chiave.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(adesso - datetime.timedelta(days=1))
        .not_valid_after(adesso + datetime.timedelta(days=3650))
        .sign(chiave, hashes.SHA256())
    )
    return (
        chiave.private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
        ),
        certificato.public_bytes(serialization.Encoding.PEM),
    )


@functools.cache
def _certificato_di_tutte() -> tuple[bytes, bytes]:
    return certificato_a_caso()


class CentraleVimarFinta:
    def __init__(self, *, plus: bool = True) -> None:
        self.plus = plus
        self.duid = DUID
        self.utente = UTENTE
        self.id_utente = ID_UTENTE
        self.password = PASSWORD
        self.pin = PIN
        self.aree: list[dict] = []
        self.zone: list[dict] = []
        self.aggiungi_area("Casa")
        for nome in ("Porta ingresso", "Finestra cucina", "IR soggiorno"):
            self.aggiungi_zona(nome)
        # By-alarm Plus: i guasti della centrale e il sabotaggio della tastiera.
        self.anomalie = dict.fromkeys(_ANOMALIE, "Idle")
        self.tastiera = "Idle"
        # By-alarm: il blocco di servizio.
        self.servizio = {
            "Maintenance": "Off",
            "AreaArmed": "False",
            "AreaAlarm": "False",
            "AreaAlarmMemory": "False",
            "ZoneMask": "False",
            "ZoneTamper": "False",
            "DeviceTamperAlarm": "False",
            "DeviceTamperAlarmMemory": "False",
        }
        # Quello che è passato sul filo.
        self.strette: list[dict] = []  # ogni WebSocket aperto: percorso, sottoprotocollo, biscotto
        self.messaggi: list[dict] = []  # ogni richiesta, così com'è arrivata
        self.comandi: list[tuple[int, str, str]] = []  # (idsf, sfetype, value) di ogni `doaction`
        self.codici: list[tuple[str, int]] = []  # (codice, contatore) di ogni codice d'accesso aperto
        self.gettoni: list[str] = []  # il gettone dato a ogni aggancio
        self.agganci = 0
        # Come si comporta.
        self.muta: set[str] = set()  # le funzioni a cui non risponde
        self.scadute = 0  # a quante richieste ancora risponde «errore di sessione»
        self.blocco = False  # rifiuta ogni inserimento con l'errore 23, senza un perché
        self.tempo_uscita = False  # inserendo resta nel tempo d'uscita
        self.numeri_interi = False  # risponde col `msgid` scritto come numero
        self.aggancio_monco = False  # risponde ad `attach` senza gettone né chiave
        self.lettura_monca = False  # risponde alla lettura con un risultato che non è un elenco
        self.intrusi = False  # prima di ogni risposta manda una notifica sua, con lo stesso `msgid`
        self._fili: set[web.WebSocketResponse] = set()
        self._runner: web.AppRunner | None = None
        self._cartella: tempfile.TemporaryDirectory | None = None
        self.certificato = ""  # quello che presenta, in PEM
        self.porta = 0

    # --- Per le prove ----------------------------------------------------------

    def aggiungi_area(self, nome: str, *, modi: tuple[str, ...] = ("Dis", "Tot", "ParA", "ParB")) -> dict:
        numero = len(self.aree) + 1
        area = {
            "idsf": 21000 + numero if self.plus else 4 + numero,
            "numero": numero,
            "nome": nome,
            "stato": "Dis",
            "modi": list(modi),
            "zone": [],
            "allarmi": [],
            "stati": [],
            "uscita": False,
        }
        self.aree.append(area)
        return area

    def aggiungi_zona(self, nome: str, area: int = 0) -> dict:
        numero = len(self.zone) + 1
        zona = {
            "idsf": (22000 if self.plus else 100) + numero,
            "numero": numero,
            "nome": nome,
            "aperta": False,
            "sabotata": False,
            "mascherata": False,
            "esclusa": False,
            "info": "Idle",
        }
        self.zone.append(zona)
        self.aree[area]["zone"].append(numero)
        return zona

    def apri(self, indice: int, aperta: bool = True) -> None:
        self.zone[indice]["aperta"] = aperta

    @property
    def aperti(self) -> int:
        """Quanti WebSocket sono aperti adesso."""
        return len(self._fili)

    def richieste(self, funzione: str) -> list[dict]:
        return [m for m in self.messaggi if m.get("function") == funzione]

    async def butta_giu(self) -> None:
        """Chiude tutti i fili, come un gateway che si riavvia."""
        for filo in list(self._fili):
            await filo.close()

    async def manda(self, messaggio: dict) -> None:
        """Manda qualcosa di sua iniziativa a chi è collegato."""
        for filo in list(self._fili):
            await filo.send_str(json.dumps(messaggio))

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        chiave, certificato = _certificato_di_tutte()
        self.certificato = certificato.decode()
        self._cartella = tempfile.TemporaryDirectory()
        cartella = Path(self._cartella.name)
        (cartella / "chiave.pem").write_bytes(chiave)
        (cartella / "certificato.pem").write_bytes(certificato)
        contesto = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        contesto.load_cert_chain(cartella / "certificato.pem", cartella / "chiave.pem")
        app = web.Application()
        app.router.add_get(PERCORSO, self._wss)
        self._runner = web.AppRunner(app, shutdown_timeout=0.1)
        await self._runner.setup()
        sito = web.TCPSite(self._runner, "127.0.0.1", 0, ssl_context=contesto)
        await sito.start()
        self.porta = self._runner.addresses[0][1]

    async def ferma(self) -> None:
        await self.butta_giu()
        if self._runner is not None:
            await self._runner.cleanup()
            self._runner = None
        if self._cartella is not None:
            self._cartella.cleanup()
            self._cartella = None

    async def _wss(self, richiesta: web.Request) -> web.StreamResponse:
        chiesti = [p.strip() for p in richiesta.headers.get("Sec-WebSocket-Protocol", "").split(",")]
        if SOTTOPROTOCOLLO not in chiesti:
            return web.Response(status=400)
        self.strette.append(
            {"percorso": richiesta.path, "sottoprotocolli": chiesti, "biscotto": richiesta.headers.get("Cookie", "")}
        )
        filo = web.WebSocketResponse(protocols=(SOTTOPROTOCOLLO,))
        await filo.prepare(richiesta)
        sessione = {"gettone": "", "contatore": 0}
        self._fili.add(filo)
        try:
            async for arrivo in filo:
                if arrivo.type is not WSMsgType.TEXT:
                    continue
                messaggio = json.loads(arrivo.data)
                self.messaggi.append(messaggio)
                risposta = self._rispondi(messaggio, sessione)
                if risposta is None:
                    continue
                if self.intrusi:
                    await filo.send_str(json.dumps(self._notifica(messaggio)))
                await filo.send_str(json.dumps(risposta))
        finally:
            self._fili.discard(filo)
        return filo

    # --- Il protocollo ---------------------------------------------------------

    def _busta(self, messaggio: dict, errore: int = 0, risultato: list | None = None) -> dict:
        numero = messaggio.get("msgid")
        return {
            "type": "response",
            "function": messaggio.get("function"),
            "source": self.duid,
            "target": messaggio.get("source"),
            "token": messaggio.get("token"),
            "msgid": int(numero) if self.numeri_interi else numero,
            "error": errore,
            "result": risultato if risultato is not None else [],
        }

    def _notifica(self, messaggio: dict) -> dict:
        """Un cambio di stato detto di sua iniziativa: una richiesta del gateway, non una risposta."""
        return {
            "type": "request",
            "function": "changestatus",
            "source": self.duid,
            "target": messaggio.get("source"),
            "msgid": messaggio.get("msgid"),
            "args": [{"idsf": self.zone[0]["idsf"], "elements": [_elemento("SFE_State_Opened", "True")]}],
            "params": [{"requiredresp": False}],
            "error": 7,
        }

    def _rispondi(self, messaggio: dict, sessione: dict) -> dict | None:
        funzione = messaggio.get("function")
        if funzione in self.muta:
            return None
        if messaggio.get("target") != self.duid:
            return self._busta(messaggio, 3)
        if funzione == "session":
            return self._busta(messaggio)
        if funzione == "attach":
            return self._attach(messaggio, sessione)
        if self.scadute > 0:
            self.scadute -= 1
            sessione["gettone"] = ""
            return self._busta(messaggio, 16)
        if not sessione["gettone"] or messaggio.get("token") != sessione["gettone"]:
            return self._busta(messaggio, 16)
        if funzione == "keepalive":
            return self._busta(messaggio)
        if funzione == "sfdiscovery":
            return self._sfdiscovery(messaggio, sessione)
        if funzione == "doaction":
            return self._doaction(messaggio, sessione)
        return self._busta(messaggio, 6)

    def _attach(self, messaggio: dict, sessione: dict) -> dict:
        try:
            dati = messaggio["args"][0]
            credenziale, chi = dati["credential"], dati["clientinfo"]
        except (KeyError, IndexError, TypeError):
            return self._busta(messaggio, 7)
        # Solo il programma dell'installatore: l'app di casa è rifiutata.
        if chi.get("clienttag") != "instapp" or chi.get("protocolversion") != "2.2":
            return self._busta(messaggio, 2)
        if credenziale.get("username") != self.utente or credenziale.get("useruid") != self.id_utente:
            return self._busta(messaggio, 2)
        if credenziale.get("password") != self.password:
            return self._busta(messaggio, 21)
        self.agganci += 1
        if self.aggancio_monco:
            return self._busta(messaggio, 0, [{}])
        sessione["gettone"] = secrets.token_urlsafe(9)
        sessione["contatore"] = 0
        self.gettoni.append(sessione["gettone"])
        return self._busta(
            messaggio, 0, [{"token": sessione["gettone"], "secureinfo": {"publickey": chiave_pubblica()}}]
        )

    def _codice(self, messaggio: dict, sessione: dict) -> str | None:
        """Il codice utente dentro il codice d'accesso, se è scritto per questa sessione."""
        try:
            chiaro = apri_codice(messaggio["params"][0]["accesscode"])
            gettone, codice, contatore = chiaro.split(":")
            numero = int(contatore)
        except (KeyError, IndexError, TypeError, ValueError):
            return None
        if gettone != sessione["gettone"] or numero <= sessione["contatore"]:
            return None
        sessione["contatore"] = numero
        self.codici.append((codice, numero))
        return codice

    def _sfdiscovery(self, messaggio: dict, sessione: dict) -> dict:
        try:
            categoria = messaggio["args"][0]["sfcategory"]
        except (KeyError, IndexError, TypeError):
            return self._busta(messaggio, 7)
        if categoria in ("ConfGateway", "InfoGateway"):
            return self._busta(messaggio)
        if categoria != "Sai":
            return self._busta(messaggio, 10)
        parametri = messaggio.get("params") or [{}]
        if parametri[0].get("idambient") != [] or parametri[0].get("withvalues") is not True:
            return self._busta(messaggio, 7)
        codice = self._codice(messaggio, sessione)
        if codice not in (self.pin, PIN_CHE_GUARDA):
            return self._busta(messaggio, 2)
        if self.lettura_monca:
            return {**self._busta(messaggio), "result": {"blocchi": []}}
        return self._busta(messaggio, 0, self.blocchi(guarda_soltanto=codice == PIN_CHE_GUARDA))

    def _aperte(self, area: dict) -> bool:
        return any(z["aperta"] and not z["esclusa"] and z["numero"] in area["zone"] for z in self.zone)

    def _doaction(self, messaggio: dict, sessione: dict) -> dict:
        codice = self._codice(messaggio, sessione)
        try:
            azione = messaggio["args"][0]
            idsf, tipo, valore = azione["idsf"], azione["sfetype"], azione["value"]
        except (KeyError, IndexError, TypeError):
            return self._busta(messaggio, 7)
        self.comandi.append((idsf, tipo, valore))
        if codice != self.pin:
            return self._busta(messaggio, 2)
        area = next((a for a in self.aree if a["idsf"] == idsf), None)
        if area is None:
            return self._busta(messaggio, 10)
        if self.plus:
            try:
                modo = json.loads(valore)["mode"] if tipo == "SFE_Cmd_Insert" else None
            except (ValueError, KeyError, TypeError):
                modo = None
            if modo not in area["modi"]:
                return self._busta(messaggio, 10)
        else:
            # Il valore è quello del comando, non lo stato: `SFE_Cmd_On` vuole «On».
            modo = _COMANDI.get((tipo, valore))
            if modo is None:
                return self._busta(messaggio, 10)
        if modo == "Dis":
            area.update(stato="Dis", uscita=False, stati=[s for s in area["stati"] if s == "Memory"])
            self.servizio["AreaAlarm"] = "False"
        elif self.blocco or self._aperte(area):
            return self._busta(messaggio, 23)
        else:
            area.update(stato=modo, uscita=self.tempo_uscita)
        self.servizio["AreaArmed"] = str(any(a["stato"] != "Dis" for a in self.aree))
        return self._busta(messaggio)

    # --- I blocchi -------------------------------------------------------------

    def blocchi(self, *, guarda_soltanto: bool = False) -> list[dict]:
        """Tutta la centrale, come la racconta `sfdiscovery` «Sai»."""
        return [
            *(self._testa_plus() if self.plus else self._testa()),
            *self._blocchi_aree(guarda_soltanto),
            *self._blocchi_zone(),
        ]

    def _testa_plus(self) -> list[dict]:
        return [
            {
                "sstype": "SS_SaiPlant_All_Saig2",
                "idsf": 21000,
                "name": "All areas",
                "elements": [_elemento("SFE_Cmd_MemResetAll", ""), _elemento("SFE_Cmd_MuteAll", "")],
            },
            {
                "sstype": "SS_SaiPlant_ControlUnitAnomalies",
                "idsf": 34000,
                "name": "Control Unit Anomalies",
                "elements": [_elemento(f"SFE_State_{nome}", valore) for nome, valore in self.anomalie.items()],
            },
            {
                "sstype": "SS_SaiPlant_Keyboard",
                "idsf": 31501,
                "name": "Tastiera 1",
                "elements": [_elemento("SFE_State_DeviceId", "1"), _elemento("SFE_State_DeviceTamper", self.tastiera)],
            },
        ]

    def _testa(self) -> list[dict]:
        return [
            {
                "sstype": "SS_Service_Saig",
                "idsf": 1,
                "name": "Service",
                "elements": [_elemento(f"SFE_State_{nome}", valore) for nome, valore in self.servizio.items()],
            }
        ]

    def _blocchi_aree(self, guarda_soltanto: bool) -> list[dict]:
        if not self.plus:
            return [
                {
                    "sstype": "SS_Area",
                    "idsf": area["idsf"],
                    "name": area["nome"],
                    "elements": [_elemento("SFE_State_Insert", area["stato"]), _elemento("SFE_State_Status", "Ok")],
                }
                for area in self.aree
            ]
        blocchi = []
        for area in self.aree:
            modi = [
                {"forcedAllowed": False, "inhibitZonesAllowed": False, "mode": modo, "specialAllowed": modo == "Tot"}
                for modo in ([] if guarda_soltanto else area["modi"])
            ]
            # L'elenco degli stati è scritto senza virgolette: non è JSON.
            stati = f"[{','.join(area['stati'])}]"
            blocchi.append(
                {
                    "sstype": "SS_Area_Saig2",
                    "idsf": area["idsf"],
                    "name": area["nome"],
                    "elements": [
                        _elemento("SFE_State_AreaId", str(area["numero"])),
                        _elemento("SFE_State_Insert", area["stato"]),
                        _elemento("SFE_State_ZoneAlarm", _json(area["allarmi"])),
                        _elemento("SFE_State_ExitTimeBuzzer", str(area["uscita"])),
                        _elemento("SFE_State_Zones", _json(area["zone"])),
                        _elemento("SFE_State_AreaStatus", stati),
                        _elemento("SFE_AvailableInsertMode", _json(modi)),
                        _elemento("SFE_Cmd_Insert", ""),
                    ],
                }
            )
        return blocchi

    def _blocchi_zone(self) -> list[dict]:
        return [
            {
                "sstype": "SS_Zone",
                "idsf": zona["idsf"],
                "name": zona["nome"],
                "elements": [
                    _elemento("SFE_State_ZoneId", str(zona["numero"])),
                    _elemento("SFE_State_Opened", str(zona["aperta"])),
                    _elemento("SFE_State_Tamper", str(zona["sabotata"])),
                    _elemento("SFE_State_Mask", str(zona["mascherata"])),
                    _elemento("SFE_State_Excluded", str(zona["esclusa"])),
                    _elemento("SFE_State_Timed", "False"),
                    _elemento("SFE_State_AlarmInfo", zona["info"]),
                ],
            }
            for zona in self.zone
        ]


def dati_di_prova(finta: CentraleVimarFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    return {
        "host": "127.0.0.1",
        "port": finta.porta,
        "utente": finta.utente,
        "id_utente": finta.id_utente,
        "id_dispositivo": finta.duid,
        "password": finta.password,
        "codice": finta.pin,
    }


def collega(finta: CentraleVimarFinta | None) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi alla finta: niente. Ma il
    respiro che il gateway vero vuole tra una domanda e l'altra, qui no."""
    return patch.multiple("custom_components.gdahome_antifurto.marche.vimar", ATTESA_TRA_DOMANDE=0)
