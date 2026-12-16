"""Vimar By-alarm e By-alarm Plus, in rete di casa: il gateway SAIG.

Il gateway (art. 03812 per la By-alarm Plus) ascolta sulla porta 20615 un
WebSocket cifrato (`wss://<gateway>:20615/wss`, sottoprotocollo
`ipconnector-protocol`), col suo certificato firmato da sé. Ci passano
messaggi JSON, una richiesta e la sua risposta, appaiate dal numero `msgid`:

    {"type": "request", "function": …, "source": <chi chiede>,
     "target": <il gateway, il suo DUID>, "token": …, "msgid": "1",
     "args": […], "params": […]}

La risposta porta `error` (0 se è andata) e `result`.

 - Ci si collega in due tempi. Prima un filo che si apre e si chiude subito,
   con la sola richiesta `session` (chi siamo e da che indirizzo); poi il filo
   vero, con `attach`: l'account Vimar (`username`, `useruid`), la password
   del gateway e chi dice di essere chi chiama (`clienttag` «instapp»,
   `protocolversion` «2.2»: sono quelli del programma dell'installatore, con
   quelli dell'app di casa il gateway rifiuta). `attach` torna il gettone della
   sessione e una chiave pubblica RSA.
 - Il codice utente non viaggia mai da solo: ogni lettura e ogni comando
   portano un `accesscode`, che è `<gettone>:<codice>:<contatore>` cifrato con
   quella chiave (RSA, PKCS#1 v1.5) e scritto in base64. Il contatore parte da
   1 e cresce a ogni uso.
 - `sfdiscovery` con `sfcategory` «Sai» (e `accesscode`, `idambient` vuoto,
   `withvalues` vero) torna tutta la centrale a blocchi, ognuno col suo
   `sstype`, il suo numero `idsf`, il `name` e gli `elements` (`sfetype` e
   `value`, quasi sempre una parola: «True», «Dis», «Idle»). Prima, come fa il
   programma di riferimento, si chiedono «ConfGateway» e «InfoGateway».
 - `doaction` con `{idsf, sfetype, value}` e l'`accesscode` comanda un'area.
 - `keepalive` ogni 25 secondi tiene viva la sessione.

Le centrali sono due e parlano con blocchi diversi; quale sia lo si capisce
dai blocchi stessi:

 - By-alarm: aree `SS_Area`, `SFE_State_Insert` «Dis», «Tot», «Int», «Par», e
   un comando per modo (`SFE_Cmd_On` col valore «On», `SFE_Cmd_Int`,
   `SFE_Cmd_Par`, `SFE_Cmd_Dis`). L'allarme lo dice il blocco di servizio
   (`SS_Service_Saig`), per tutta la centrale e non area per area.
 - By-alarm Plus: aree `SS_Area_Saig2`, `SFE_State_Insert` «Dis», «Tot»,
   «ParA»…«ParD», un comando solo (`SFE_Cmd_Insert`) il cui valore è a sua
   volta JSON: `{"mode":"Tot","special":false,"forced":false,
   "inhibitZones":false}`. Ogni area dice che cosa quel codice utente può
   chiederle (`SFE_AvailableInsertMode`), se è nel tempo d'uscita
   (`SFE_State_ExitTimeBuzzer`) e se è in allarme (`SFE_State_AreaStatus`:
   «Burglar», «Technical», «Memory»). I guasti stanno in
   `SS_SaiPlant_ControlUnitAnomalies`: «Idle» è a riposo, qualunque altra
   parola è il guasto.

I modi sono quelli del programma di riferimento: «Fuori» è il totale; sulla
By-alarm «Casa» è l'interno («Int») e «Notte» il parziale («Par»); sulla Plus
«Notte» è il parziale A e «Casa» il parziale B, e i parziali C e D si leggono
(«su misura») ma da qui non si chiedono.

Le zone aperte: il gateway rifiuta l'inserimento con l'errore 23, «blocco di
sistema», e non dice perché. Allora si guardano le zone di quell'area aperte
poco prima del comando e subito dopo il no: se ce ne sono sono quelle,
altrimenti è un rifiuto e basta. Escludere una zona da qui non si può: nel
riferimento il comando non c'è.

Il certificato: lo si prende una volta quando si collega la centrale, lo si
tiene nella voce, e da allora si parla solo con chi presenta quello. Una voce
che non ce l'ha (non è passata dalla procedura guidata) non controlla.

Messaggi, blocchi, comandi e codici d'errore sono quelli dell'integrazione
`byalarm_saig` di Daniele Pirro (MIT), letta come riferimento: vedi
`LICENZE-DI-RIFERIMENTO.txt`. Provata contro una centrale finta, non ancora su
una vera.
"""

from __future__ import annotations

import asyncio
import base64
from collections.abc import Awaitable, Callable
import contextlib
from dataclasses import dataclass
import json
import secrets
import ssl
import string
from typing import Any
import uuid

import aiohttp
from cryptography.exceptions import UnsupportedAlgorithm
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.serialization import load_pem_public_key

from ..const import CONF_CERTIFICATO, CONF_CODICE
from ..modello import (
    Area,
    Campo,
    ErroreAccesso,
    ErroreCentrale,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    Marca,
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

CONF_UTENTE = "utente"
CONF_ID_UTENTE = "id_utente"
CONF_ID_DISPOSITIVO = "id_dispositivo"
CONF_PASSWORD = "password"
# Chi siamo per il gateway: un identificativo a caso, fatto una volta e tenuto nella voce.
CONF_ID_CLIENTE = "id_cliente"

PORTA = 20615
PERCORSO = "/wss"
SOTTOPROTOCOLLO = "ipconnector-protocol"

TEMPO_DI_COLLEGAMENTO = 10
TEMPO_MASSIMO = 15
# La risposta a «session» non serve a niente: la si aspetta un po', e poi si va avanti.
ATTESA_DELLA_SESSIONE = 10
# Ogni quanto si dice al gateway che ci siamo ancora, e quanto si aspetta che risponda.
OGNI_QUANTO_VIVA = 25
TEMPO_DEL_VIVA = 10
# Tra una domanda e l'altra della lettura il programma di riferimento respira.
ATTESA_TRA_DOMANDE = 0.3
TEMPO_DI_CHIUSURA = 3
MESSAGGIO_MASSIMO = 16 * 1024 * 1024

# Chi diciamo di essere: il programma dell'installatore. Con «userapp» e «2.4»,
# quelli dell'app di casa, il gateway rifiuta l'aggancio.
_CHI_SIAMO = {
    "manufacturertag": "Vimar",
    "clienttag": "instapp",
    "sfmodelversion": "1.0.0",
    "lang": "it",
    "protocolversion": "2.2",
}
# Quello che si dichiara nel primo tempo, oltre all'indirizzo.
_PORTA_DICHIARATA = 9999
_MODO_DI_COMUNICARE = 4

# I codici d'errore del gateway che il riferimento conosce.
_PERMESSO_NEGATO = 2
_ERRORE_DI_SESSIONE = 16
_PASSWORD_SBAGLIATA = 21
_BLOCCO_DI_SISTEMA = 23
_ERRORI = {
    _PERMESSO_NEGATO: "permesso negato",
    3: "non è il gateway con quell'identificativo",
    6: "richiesta che il gateway non conosce",
    7: "richiesta scritta male",
    10: "valore che quel comando non accetta",
    _ERRORE_DI_SESSIONE: "sessione non valida",
    _PASSWORD_SBAGLIATA: "password del gateway sbagliata",
    _BLOCCO_DI_SISTEMA: "blocco di sistema",
    25: "richiesta incompleta",
}
# Con questi il gateway dice che non si fida di chi chiede.
_NON_SI_FIDA = (_PERMESSO_NEGATO, _PASSWORD_SBAGLIATA)

# By-alarm: un comando per modo, e come si legge `SFE_State_Insert`.
_COMANDO = {"fuori": ("SFE_Cmd_On", "On"), "casa": ("SFE_Cmd_Int", "Int"), "notte": ("SFE_Cmd_Par", "Par")}
_DISINSERISCI = ("SFE_Cmd_Dis", "Dis")
_STATO = {"Tot": StatoArea.FUORI, "Int": StatoArea.CASA, "Par": StatoArea.NOTTE}

# By-alarm Plus: un comando solo, col modo dentro.
_INSERISCI_PLUS = "SFE_Cmd_Insert"
_MODO_PLUS = {"fuori": "Tot", "casa": "ParB", "notte": "ParA"}
_STATO_PLUS = {"Tot": StatoArea.FUORI, "ParB": StatoArea.CASA, "ParA": StatoArea.NOTTE}
_DISINSERITA = "Dis"
_IN_ALLARME = ("Burglar", "Technical")
_A_RIPOSO = "Idle"

# Le voci di `SS_SaiPlant_ControlUnitAnomalies`, raccolte nelle parole comuni.
_GUASTI_PLUS = {
    "sabotaggio": ("DeviceTamper",),
    "rete": ("MainsACAbsent",),
    "batteria": (
        "LowBattery",
        "BatteryDisconnected",
        "BatteryShortCircuit",
        "BatteryInefficiency",
        "SomeDeviceBatteryLow",
    ),
    "guasto": ("ControlUnitNoLink", "PSTNNoLine", "GSMNoLine", "GSMJamming"),
}

_LETTERE = string.ascii_letters + string.digits


class _Rifiuto(ErroreCentrale):
    """Il gateway ha risposto con un suo codice d'errore."""

    def __init__(self, errore: int, funzione: str) -> None:
        perche = _ERRORI.get(errore)
        super().__init__(f"errore {errore} a «{funzione}»" + (f": {perche}" if perche else ""))
        self.errore = errore
        self.funzione = funzione


@dataclass(frozen=True, slots=True)
class _Lettura:
    quadro: Quadro
    # È una By-alarm Plus: cambia il comando.
    plus: bool
    # Le aree che questo codice può disinserire (sulla By-alarm, tutte).
    disinseribili: frozenset[str]


# --- I pezzi del protocollo ------------------------------------------------------


def _a_caso(lunghezza: int = 12) -> str:
    """Un gettone di lettere e cifre: quello che si manda finché il gateway non dà il suo."""
    return "".join(secrets.choice(_LETTERE) for _ in range(lunghezza))


def _contesto() -> ssl.SSLContext:
    """Il gateway ha un certificato firmato da sé, e cifrari che oggi di serie
    non si accettano più: chi sia lo si controlla dopo, col certificato tenuto
    in memoria."""
    contesto = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    contesto.check_hostname = False
    contesto.verify_mode = ssl.CERT_NONE
    contesto.minimum_version = ssl.TLSVersion.TLSv1_2
    try:
        contesto.set_ciphers("DEFAULT:@SECLEVEL=0")
    except ssl.SSLError:
        contesto.set_ciphers("ALL")
    return contesto


async def _prendi_certificato(host: str, porta: int) -> str:
    """Il certificato che il gateway presenta adesso, in PEM."""
    scrive = None
    try:
        async with asyncio.timeout(TEMPO_DI_COLLEGAMENTO):
            _, scrive = await asyncio.open_connection(host, porta, ssl=_contesto(), server_hostname=host)
        cifrato = scrive.get_extra_info("ssl_object")
        der = cifrato.getpeercert(binary_form=True) if cifrato is not None else None
    except (OSError, TimeoutError, ValueError) as err:
        raise ErroreConnessione(f"non riesco a leggere il certificato: {err or type(err).__name__}") from err
    finally:
        if scrive is not None:
            scrive.close()
            with contextlib.suppress(OSError, TimeoutError):
                async with asyncio.timeout(TEMPO_DI_CHIUSURA):
                    await scrive.wait_closed()
    if not der:
        raise ErroreConnessione("il gateway non ha presentato un certificato")
    return ssl.DER_cert_to_PEM_cert(der)


def _chiave_pubblica(pem: str) -> Any:
    try:
        return load_pem_public_key(pem.encode("utf-8"))
    except (ValueError, TypeError, AttributeError, UnsupportedAlgorithm) as err:
        raise ErroreConnessione(f"la chiave del gateway non si legge: {err}") from err


def codice_di_accesso(chiave: Any, gettone: str, codice: str, contatore: int) -> str:
    """`<gettone>:<codice>:<contatore>` cifrato con la chiave del gateway, in base64."""
    try:
        cifrato = chiave.encrypt(f"{gettone}:{codice}:{contatore}".encode(), padding.PKCS1v15())
    except (ValueError, TypeError, AttributeError, UnsupportedAlgorithm) as err:
        raise ErroreConnessione(f"la chiave del gateway non si usa: {err}") from err
    return base64.b64encode(cifrato).decode("ascii")


def valore_plus(modo: str) -> str:
    """Il valore di `SFE_Cmd_Insert`: JSON scritto stretto, dentro il JSON del messaggio."""
    return json.dumps({"mode": modo, "special": False, "forced": False, "inhibitZones": False}, separators=(",", ":"))


def _vero(valore: Any) -> bool:
    return valore is True or valore == "True"


def _parole(grezzo: Any) -> list[str]:
    """`SFE_State_AreaStatus`: un elenco come `[Burglar,Memory]`, senza
    virgolette (non è JSON), oppure in JSON."""
    if not grezzo or not isinstance(grezzo, str):
        return []
    try:
        elenco = json.loads(grezzo)
        if isinstance(elenco, list):
            return [str(voce) for voce in elenco]
    except ValueError:
        pass
    return [voce.strip().strip('"') for voce in grezzo.strip().strip("[]").split(",") if voce.strip()]


def _elenco(grezzo: Any) -> list:
    """Un elenco scritto in JSON dentro un valore; vuoto se non lo è."""
    try:
        elenco = json.loads(grezzo or "[]")
    except (ValueError, TypeError):
        return []
    return elenco if isinstance(elenco, list) else []


def _elementi(blocco: dict) -> dict[str, Any]:
    """Gli `elements` di un blocco: `sfetype` → `value` (il primo, se ripetuto)."""
    elementi: dict[str, Any] = {}
    for voce in blocco.get("elements") or []:
        if isinstance(voce, dict) and isinstance(voce.get("sfetype"), str):
            elementi.setdefault(voce["sfetype"], voce.get("value"))
    return elementi


def _area_plus(ident: str, nome: str, elementi: dict[str, Any]) -> tuple[Area, bool]:
    """Un'area della By-alarm Plus, e se questo codice la può disinserire."""
    inserita = elementi.get("SFE_State_Insert") or _DISINSERITA
    stati = _parole(elementi.get("SFE_State_AreaStatus"))
    if stati:
        allarme = any(stato in _IN_ALLARME for stato in stati)
    else:
        # L'elenco delle zone dell'ultimo allarme resta pieno anche dopo: vale
        # solo se la centrale non dice lo stato dell'area, e ad area inserita.
        allarme = bool(_elenco(elementi.get("SFE_State_ZoneAlarm"))) and inserita != _DISINSERITA
    if allarme:
        stato = StatoArea.ALLARME
    elif inserita == _DISINSERITA:
        stato = StatoArea.DISINSERITA
    elif _vero(elementi.get("SFE_State_ExitTimeBuzzer")):
        stato = StatoArea.IN_USCITA
    else:
        stato = _STATO_PLUS.get(inserita, StatoArea.PARZIALE)
    permessi = {
        voce["mode"]
        for voce in _elenco(elementi.get("SFE_AvailableInsertMode"))
        if isinstance(voce, dict) and "mode" in voce
    }
    modi = tuple(modo for modo, suo in _MODO_PLUS.items() if suo in permessi)
    return Area(id=ident, nome=nome, stato=stato, modi=modi), _DISINSERITA in permessi


def _lettura(blocchi: list) -> _Lettura:
    """I blocchi di `sfdiscovery`, nel linguaggio comune."""
    plus = False
    servizio: dict[str, Any] | None = None
    anomalie: dict[str, Any] | None = None
    dispositivi: list[Any] = []
    aree_viste: list[tuple[str, str, dict[str, Any], bool]] = []
    zone_viste: list[tuple[str, str, dict[str, Any]]] = []
    for blocco in blocchi:
        if not isinstance(blocco, dict):
            continue
        tipo = blocco.get("sstype")
        elementi = _elementi(blocco)
        numero = blocco.get("idsf")
        nome = str(blocco.get("name") or "").strip()
        if tipo == "SS_SaiPlant_All_Saig2":
            plus = True
        elif tipo == "SS_SaiPlant_ControlUnitAnomalies":
            plus = True
            anomalie = elementi
        elif tipo in ("SS_SaiPlant_Keyboard", "SS_SaiPlant_Expansion"):
            dispositivi.append(elementi.get("SFE_State_DeviceTamper"))
        elif tipo == "SS_Service_Saig":
            servizio = elementi
        elif tipo in ("SS_Area", "SS_Area_Saig2") and type(numero) is int:
            plus = plus or tipo == "SS_Area_Saig2"
            aree_viste.append((str(numero), nome, elementi, tipo == "SS_Area_Saig2"))
        elif tipo == "SS_Zone" and type(numero) is int:
            zone_viste.append((str(numero), nome, elementi))

    # By-alarm: l'allarme lo dice il blocco di servizio, per tutta la centrale.
    allarme = servizio is not None and _vero(servizio.get("SFE_State_AreaAlarm"))
    aree: list[Area] = []
    disinseribili: set[str] = set()
    zone_di: dict[str, set[int]] = {}
    for ident, nome, elementi, sua_plus in aree_viste:
        zone_di[ident] = {z for z in _elenco(elementi.get("SFE_State_Zones")) if type(z) is int}
        if sua_plus:
            area, disinseribile = _area_plus(ident, nome, elementi)
            if disinseribile:
                disinseribili.add(ident)
        else:
            inserita = elementi.get("SFE_State_Insert") or _DISINSERITA
            stato = StatoArea.DISINSERITA if inserita == _DISINSERITA else _STATO.get(inserita, StatoArea.PARZIALE)
            # Quale area suoni la centrale non lo dice: con un'area sola è
            # quella, con più d'una sono quelle inserite.
            if allarme and (len(aree_viste) == 1 or stato is not StatoArea.DISINSERITA):
                stato = StatoArea.ALLARME
            area = Area(id=ident, nome=nome, stato=stato, modi=tuple(_COMANDO))
            disinseribili.add(ident)
        aree.append(area)

    zone: list[Zona] = []
    for ident, nome, elementi in zone_viste:
        numero = int(elementi.get("SFE_State_ZoneId") or 0)
        zone.append(
            Zona(
                id=ident,
                numero=numero,
                nome=nome,
                aperta=_vero(elementi.get("SFE_State_Opened")),
                esclusa=_vero(elementi["SFE_State_Excluded"]) if "SFE_State_Excluded" in elementi else None,
                allarme=elementi["SFE_State_AlarmInfo"] == "Alarm" if "SFE_State_AlarmInfo" in elementi else None,
                sabotaggio=_vero(elementi["SFE_State_Tamper"]) if "SFE_State_Tamper" in elementi else None,
                aree=tuple(area for area, sue in zone_di.items() if numero in sue),
            )
        )

    # I guasti: solo le voci che questa centrale dice.
    guasti: dict[str, bool] = {}
    for parola, voci in _GUASTI_PLUS.items():
        valori = [(anomalie or {}).get(f"SFE_State_{voce}") for voce in voci]
        if any(valore is not None for valore in valori):
            guasti[parola] = any(valore != _A_RIPOSO for valore in valori if valore is not None)
    # Il sabotaggio può essere della centrale, di una tastiera o di
    # un'espansione, di una zona; la By-alarm lo dice nel blocco di servizio.
    sabotaggi = [valore != _A_RIPOSO for valore in dispositivi if valore]
    sabotaggi += [zona.sabotaggio for zona in zone if zona.sabotaggio is not None]
    if servizio is not None:
        sabotaggi.append(
            _vero(servizio.get("SFE_State_ZoneTamper")) or _vero(servizio.get("SFE_State_DeviceTamperAlarm"))
        )
    if sabotaggi or "sabotaggio" in guasti:
        guasti["sabotaggio"] = guasti.get("sabotaggio", False) or any(sabotaggi)
    return _Lettura(
        quadro=Quadro(
            aree=tuple(aree),
            zone=tuple(zone),
            modello="By-alarm Plus" if plus else "By-alarm",
            guasti=guasti,
        ),
        plus=plus,
        disinseribili=frozenset(disinseribili),
    )


# --- La marca ------------------------------------------------------------------


class Vimar(Marca):
    CHIAVE = "vimar"
    NOME = "Vimar"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        Campo(CONF_UTENTE),
        Campo(CONF_ID_UTENTE),
        Campo(CONF_ID_DISPOSITIVO),
        Campo(CONF_PASSWORD, genere="segreto", credenziale=True),
        Campo(CONF_CODICE, genere="segreto", credenziale=True),
    )
    # Ogni lettura sono tre domande al gateway: il riferimento la fa ogni mezzo minuto.
    INTERVALLO = 30
    # Escludere una zona da qui non si può: nel riferimento il comando non c'è.
    ESCLUDE_ZONE = False
    COME = "local_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        host = str(self.dati["host"]).strip().strip("[]")
        self._host = host
        self._indirizzo = f"wss://{f'[{host}]' if ':' in host else host}:{int(self.dati['port'])}{PERCORSO}"
        self._gateway = str(self.dati[CONF_ID_DISPOSITIVO]).strip()
        self._cliente = str(self.dati.get(CONF_ID_CLIENTE) or uuid.uuid4())
        self._pin = str(self.dati[CONF_CODICE]).strip()
        self._ssl = _contesto()
        # Il certificato preso quando la centrale è stata collegata: si parla solo con chi ha quello.
        self._atteso: bytes | None = None
        certificato = self.dati.get(CONF_CERTIFICATO)
        if certificato:
            try:
                self._atteso = ssl.PEM_cert_to_DER_cert(certificato)
            except (ValueError, TypeError) as err:
                raise ErroreConnessione(f"il certificato tenuto in memoria non si legge: {err}") from err
        self._sua: aiohttp.ClientSession | None = None  # la sessione HTTP, se non ce n'è una data
        self._lucchetto = asyncio.Lock()
        self._filo: aiohttp.ClientWebSocketResponse | None = None
        self._caduto = False
        self._ascolto: asyncio.Task | None = None
        self._viva: asyncio.Task | None = None
        self._attese: dict[str, asyncio.Future] = {}
        self._numero = 0
        self._gettone = ""
        self._chiave: Any = None
        self._contatore = 0
        self._ultima: _Lettura | None = None

    @classmethod
    def identita(cls, dati) -> str:
        """Il gateway è quello col suo identificativo, anche se cambia indirizzo."""
        return str(dati.get(CONF_ID_DISPOSITIVO, "")).strip().lower()

    @classmethod
    async def prepara(cls, hass: Any, dati: dict[str, Any]) -> dict[str, Any]:
        host = str(dati["host"]).strip().strip("[]")
        certificato = await _prendi_certificato(host, int(dati["port"]))
        return {**dati, CONF_CERTIFICATO: certificato, CONF_ID_CLIENTE: dati.get(CONF_ID_CLIENTE) or str(uuid.uuid4())}

    # --- Il filo -------------------------------------------------------------

    async def _apri_filo(self) -> aiohttp.ClientWebSocketResponse:
        """Un WebSocket verso il gateway, già controllato."""
        if self.sessione is None and self._sua is None:
            self._sua = aiohttp.ClientSession()
        try:
            async with asyncio.timeout(TEMPO_DI_COLLEGAMENTO):
                filo = await (self.sessione or self._sua).ws_connect(
                    self._indirizzo,
                    protocols=(SOTTOPROTOCOLLO,),
                    ssl=self._ssl,
                    headers={"Cache-Control": "no-cache", "Cookie": f"Token={_a_caso()}"},
                    compress=0,
                    max_msg_size=MESSAGGIO_MASSIMO,
                )
        except (aiohttp.ClientError, TimeoutError, OSError, ValueError) as err:
            raise ErroreConnessione(f"il gateway non risponde: {err or type(err).__name__}") from err
        if self._atteso is not None:
            cifrato = filo.get_extra_info("ssl_object")
            presentato = cifrato.getpeercert(binary_form=True) if cifrato is not None else None
            if presentato != self._atteso:
                await self._chiudi_filo(filo)
                raise ErroreConnessione(
                    "a quell'indirizzo risponde un certificato che non è quello del gateway collegato: "
                    "se è stato il gateway a cambiarlo, ricollegalo da «Riconfigura»"
                )
        return filo

    @staticmethod
    async def _chiudi_filo(filo: aiohttp.ClientWebSocketResponse) -> None:
        with contextlib.suppress(aiohttp.ClientError, TimeoutError, OSError):
            async with asyncio.timeout(TEMPO_DI_CHIUSURA):
                await filo.close()

    async def _primo_tempo(self) -> None:
        """Il filo che si apre e si chiude: dice al gateway chi sta per agganciarsi."""
        filo = await self._apri_filo()
        try:
            qui = filo.get_extra_info("sockname")
            messaggio = {
                "type": "request",
                "function": "session",
                "source": self._cliente,
                "target": self._gateway,
                "token": _a_caso(),
                "msgid": "1",
                "args": [
                    {
                        "communication": {
                            "ipaddress": str(qui[0]) if qui else "0.0.0.0",
                            "ipport": _PORTA_DICHIARATA,
                            "communicationmode": _MODO_DI_COMUNICARE,
                            "requireencryption": True,
                        }
                    }
                ],
                "params": [],
            }
            async with asyncio.timeout(TEMPO_DI_COLLEGAMENTO):
                await filo.send_str(json.dumps(messaggio))
            with contextlib.suppress(TimeoutError):
                async with asyncio.timeout(ATTESA_DELLA_SESSIONE):
                    await filo.receive()
        except (aiohttp.ClientError, TimeoutError, OSError) as err:
            raise ErroreConnessione(f"il gateway non ha preso «session»: {err or type(err).__name__}") from err
        finally:
            await self._chiudi_filo(filo)

    async def _collega(self) -> None:
        """I due tempi: `session` su un filo che si butta, `attach` su quello che resta."""
        await self._primo_tempo()
        filo = await self._apri_filo()
        self._filo = filo
        self._caduto = False
        self._numero = 0
        self._contatore = 0
        self._gettone = ""
        self._chiave = None
        self._ascolto = asyncio.create_task(self._ascolta(filo))
        try:
            risposta = await self._chiedi(
                "attach",
                [
                    {
                        "credential": {
                            "username": str(self.dati[CONF_UTENTE]).strip(),
                            "useruid": str(self.dati[CONF_ID_UTENTE]).strip(),
                            "password": str(self.dati[CONF_PASSWORD]),
                        },
                        "clientinfo": dict(_CHI_SIAMO),
                        "communication": {"ipaddress": self._host},
                    }
                ],
            )
            try:
                risultato = risposta["result"][0]
                gettone = risultato["token"]
                chiave = _chiave_pubblica(risultato["secureinfo"]["publickey"])
            except (KeyError, IndexError, TypeError, AttributeError) as err:
                raise ErroreConnessione("risposta all'aggancio che non capisco") from err
            if not isinstance(gettone, str) or not gettone:
                raise ErroreConnessione("il gateway non ha dato il gettone della sessione")
        except _Rifiuto as no:
            await self._stacca()
            raise ErroreAccesso(f"il gateway ha rifiutato l'aggancio ({no})") from no
        except BaseException:
            await self._stacca()
            raise
        self._gettone = gettone
        self._chiave = chiave
        self._viva = asyncio.create_task(self._tieni_viva())

    async def _stacca(self) -> None:
        """Chiude il filo e ferma chi lo ascolta e chi lo tiene vivo."""
        filo, self._filo = self._filo, None
        compiti = [compito for compito in (self._ascolto, self._viva) if compito is not None]
        self._ascolto = self._viva = None
        self._gettone = ""
        self._chiave = None
        for compito in compiti:
            compito.cancel()
        self._lascia_le_attese()
        if compiti:
            await asyncio.gather(*compiti, return_exceptions=True)
        if filo is not None:
            await self._chiudi_filo(filo)

    def _lascia_le_attese(self) -> None:
        """Chi aspettava una risposta non la avrà più: glielo si dice subito."""
        for attesa in self._attese.values():
            if not attesa.done():
                attesa.set_exception(ErroreConnessione("il collegamento col gateway si è interrotto"))
        self._attese.clear()

    async def _pronta(self) -> bool:
        """Collegata e agganciata; se il filo è caduto lo si rifà. Dice se l'ha rifatto adesso."""
        async with self._lucchetto:
            if self._filo is not None and not self._filo.closed and not self._caduto and self._gettone:
                return False
            await self._stacca()
            await self._collega()
            return True

    async def _ascolta(self, filo: aiohttp.ClientWebSocketResponse) -> None:
        """Legge tutto quello che arriva e dà ogni risposta a chi la aspetta."""
        try:
            async for arrivo in filo:
                if arrivo.type not in (aiohttp.WSMsgType.TEXT, aiohttp.WSMsgType.BINARY):
                    continue
                try:
                    messaggio = json.loads(arrivo.data)
                except (ValueError, RecursionError):
                    continue
                if not isinstance(messaggio, dict):
                    continue
                # Quello che il gateway manda di sua iniziativa non è una
                # risposta, anche se porta un numero che si sta aspettando.
                if messaggio.get("type") in ("request", "event", "notification"):
                    continue
                numero = messaggio.get("msgid")
                attesa = self._attese.pop(str(numero), None) if type(numero) in (str, int) else None
                if attesa is not None and not attesa.done():
                    attesa.set_result(messaggio)
        except (aiohttp.ClientError, OSError, TimeoutError):
            pass
        finally:
            if filo is self._filo:
                self._caduto = True
                self._lascia_le_attese()

    async def _tieni_viva(self) -> None:
        """Ogni tanto dice al gateway che ci siamo. Se non risponde, il filo è da rifare."""
        while True:
            await asyncio.sleep(OGNI_QUANTO_VIVA)
            try:
                await self._chiedi("keepalive", entro=TEMPO_DEL_VIVA)
            except ErroreCentrale:
                self._caduto = True
                return

    async def _chiedi(
        self, funzione: str, argomenti: list | None = None, parametri: list | None = None, *, entro: float | None = None
    ) -> dict:
        """Una richiesta sul filo aperto, e la sua risposta."""
        entro = TEMPO_MASSIMO if entro is None else entro
        filo = self._filo
        if filo is None or filo.closed or self._caduto:
            raise ErroreConnessione("il gateway non è collegato")
        self._numero += 1
        numero = str(self._numero)
        messaggio = {
            "type": "request",
            "function": funzione,
            "source": self._cliente,
            "target": self._gateway,
            "token": self._gettone or _a_caso(),
            "msgid": numero,
            "args": argomenti if argomenti is not None else [],
            "params": parametri if parametri is not None else [],
        }
        attesa: asyncio.Future = asyncio.get_running_loop().create_future()
        self._attese[numero] = attesa
        try:
            async with asyncio.timeout(entro):
                await filo.send_str(json.dumps(messaggio))
                risposta = await attesa
        except TimeoutError as err:
            # Un gateway che non risponde più: il filo non è più buono.
            self._caduto = True
            raise ErroreConnessione(f"nessuna risposta a «{funzione}» entro {entro} secondi") from err
        except (aiohttp.ClientError, OSError) as err:
            self._caduto = True
            raise ErroreConnessione(f"non riesco a mandare «{funzione}»: {err or type(err).__name__}") from err
        finally:
            if self._attese.get(numero) is attesa:
                del self._attese[numero]
            if not attesa.done():
                attesa.cancel()
            elif not attesa.cancelled():
                attesa.exception()  # perché nessuno la trovi poi «mai letta»
        errore = risposta.get("error", 0)
        if type(errore) is not int:
            raise ErroreConnessione(f"risposta a «{funzione}» che non capisco")
        if errore:
            raise _Rifiuto(errore, funzione)
        return risposta

    async def _con_la_sessione[T](self, cosa: Callable[[], Awaitable[T]], *, si_ripete: bool = False) -> T:
        """Fa `cosa` da agganciata, e in due casi ci si riaggancia e la si rifà,
        una volta. Se il gateway dice che la sessione non vale più: non l'aveva
        fatta. E se il filo, aperto da prima, era caduto senza che lo si
        sapesse: ma solo quello che `si_ripete` senza danno, una lettura; un
        comando no, perché forse è arrivato."""
        nuova = await self._pronta()
        try:
            return await cosa()
        except _Rifiuto as no:
            if no.errore != _ERRORE_DI_SESSIONE:
                raise
        except ErroreConnessione:
            if nuova or not si_ripete:
                raise
        self._caduto = True
        await self._pronta()
        return await cosa()

    def _accesso(self, codice: str) -> str:
        self._contatore += 1
        return codice_di_accesso(self._chiave, self._gettone, codice, self._contatore)

    async def apri(self) -> None:
        await self._pronta()

    async def chiudi(self) -> None:
        async with self._lucchetto:
            await self._stacca()
        if self._sua is not None:
            await self._sua.close()
            self._sua = None

    # --- Le letture ------------------------------------------------------------

    async def _scopri(self) -> list:
        await self._chiedi("sfdiscovery", [{"sfcategory": "ConfGateway"}])
        await asyncio.sleep(ATTESA_TRA_DOMANDE)
        await self._chiedi("sfdiscovery", [{"sfcategory": "InfoGateway"}])
        await asyncio.sleep(ATTESA_TRA_DOMANDE)
        risposta = await self._chiedi(
            "sfdiscovery",
            [{"sfcategory": "Sai"}],
            [{"accesscode": self._accesso(self._pin), "idambient": [], "withvalues": True}],
        )
        blocchi = risposta.get("result")
        if not isinstance(blocchi, list):
            raise ErroreConnessione("risposta alla lettura che non capisco")
        return blocchi

    async def leggi(self) -> Quadro:
        try:
            blocchi = await self._con_la_sessione(self._scopri, si_ripete=True)
        except _Rifiuto as no:
            if no.errore in _NON_SI_FIDA:
                raise ErroreAccesso(f"il gateway non accetta più il codice utente ({no})") from no
            raise
        try:
            self._ultima = _lettura(blocchi)
        except (KeyError, IndexError, TypeError, ValueError, AttributeError) as err:
            raise ErroreConnessione(f"risposta che non capisco: {err}") from err
        return self._ultima.quadro

    # --- I comandi -------------------------------------------------------------

    async def _area(self, area: str) -> tuple[_Lettura, Area]:
        """L'area da comandare, com'era all'ultima lettura."""
        if self._ultima is None:
            await self.leggi()
        vista = self._ultima.quadro.area(area) if self._ultima else None
        if self._ultima is None or vista is None:
            raise ErroreComando(f"non conosco l'area «{area}»")
        return self._ultima, vista

    async def _comanda(self, area: str, comando: str, valore: str, codice: str | None) -> None:
        pin = str(codice).strip() if codice else self._pin

        async def cosa() -> None:
            await self._chiedi(
                "doaction",
                [{"idsf": int(area), "sfetype": comando, "value": valore}],
                [{"accesscode": self._accesso(pin)}],
            )

        await self._con_la_sessione(cosa)

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        lettura, vista = await self._area(area)
        if modo not in vista.modi:
            raise ErroreComando(f"quest'area non ha l'inserimento «{modo}»")
        comando, valore = (_INSERISCI_PLUS, valore_plus(_MODO_PLUS[modo])) if lettura.plus else _COMANDO[modo]
        prima = [zona.id for zona in lettura.quadro.aperte((area,))]
        try:
            await self._comanda(area, comando, valore, codice)
        except _Rifiuto as no:
            if no.errore in _NON_SI_FIDA:
                raise ErroreCodice("il gateway ha rifiutato il codice") from no
            if no.errore != _BLOCCO_DI_SISTEMA:
                raise ErroreComando(str(no)) from no
            # Non dice perché: le zone aperte di quell'area, viste poco prima
            # del comando e subito dopo il no (un sensore di movimento intanto
            # può essersi richiuso).
            aperte = list(prima)
            with contextlib.suppress(ErroreCentrale):
                aperte += [zona.id for zona in (await self.leggi()).aperte((area,)) if zona.id not in prima]
            if aperte:
                raise ZoneAperte(aperte) from no
            raise ErroreComando("il gateway ha rifiutato l'inserimento (blocco di sistema) e non dice perché") from no

    async def disinserisci(self, area: str, codice: str | None) -> None:
        lettura, _ = await self._area(area)
        if area not in lettura.disinseribili:
            raise ErroreComando("con questo codice quest'area non si può disinserire")
        comando, valore = (_INSERISCI_PLUS, valore_plus(_DISINSERITA)) if lettura.plus else _DISINSERISCI
        try:
            await self._comanda(area, comando, valore, codice)
        except _Rifiuto as no:
            if no.errore in _NON_SI_FIDA:
                raise ErroreCodice("il gateway ha rifiutato il codice") from no
            raise ErroreComando(str(no)) from no
