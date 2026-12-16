"""AMC Elettronica, dal cloud: le centrali serie X e serie K, per la strada dell'app AMC Plus.

La centrale non si raggiunge in rete di casa: il suo modulo IP o GPRS tiene un
filo col cloud di AMC, e l'app parla solo col cloud. Qui si fa come l'app. Un
protocollo locale non è noto, e non lo si inventa: senza internet questa marca
non va.

Il cloud è un WebSocket (`wss://service.amc-cloud.com/ws/client`), un oggetto
JSON per messaggio. Domande e risposte si riconoscono dal campo `command`, non
c'è un numero di richiesta:

 - `loginUser` con `data: {email, password}` dà `status` «Logged» e il gettone
   in `user.token`; il gettone vale solo sul filo che l'ha avuto. Gli altri
   esiti sono dei no («Wrong password», «User not found», «Not confirmed»);
   «too many requests» vuol dire che si è entrati troppe volte, e allora si
   aspetta dieci minuti;
 - `getStates` con `token`, `layout: null` e `centrals: [{centralID,
   centralUsername, centralPassword}]` dà tutta la centrale sotto
   `centrals.<centralID>`. I tre dati sono l'«Account Cloud» che il tastierino
   mostra in Utente → Parametri di rete: il codice UID (32 cifre esadecimali),
   User Name e Password. `statusID` 1 è «funziona»; 0 con `status` «wrong
   login …» è un no a nome e password della centrale; -1 «not available» è una
   centrale che il cloud non vede. Modello e firmware stanno in fondo a
   `status` («working X412/3.73»);
 - `data` è una fila di sezioni, che si cercano per il loro `index` e non per
   il posto: 0 i gruppi, 1 le aree, 2 le zone, 3 le uscite, 4 lo stato del
   sistema, 5 le notifiche, 7 gli utenti. Ogni voce ha un `index`, un `name` e
   i suoi `states`: `bit_showHide` (si vede), `bit_on` (un'area: inserita; una
   zona: inclusa, 0 è esclusa), `bit_opened` e `anomaly` (una zona non è a
   riposo), `bit_notReady` (un'area non è pronta), `redalert` (allarme),
   `bit_exludable` (la si può comandare). `sonIDs` è una maschera di bit: di
   un gruppo dice le aree, di un'area le zone;
 - `setStates` con il gettone, i tre dati della centrale, `group` (la sezione),
   `index` (la voce) e `state` (`true` o `false`, proprio i booleani JSON)
   inserisce o disinserisce un'area, e include o esclude una zona. Il cloud non
   risponde: lo stato nuovo arriva da sé;
 - dopo un `getStates` il cloud tiene aggiornati: o rimanda tutto lo stato a
   ogni cambiamento, o manda `applyPatch` con delle toppe (JSON Patch, RFC
   6902) sul documento `{"centrals": {…}}` — dove però il numero dopo `/data/`
   e dopo `/list/` è l'`index` della sezione e della voce, non il posto nella
   fila. `checkCentrals` chiede di rileggere.

Le centrali più nuove (`amcProtoVer` da 2 in su: le serie «V») vogliono anche
chi comanda: `userPIN` (il codice utente, una stringa) e `userIdx` (il suo
numero). La sezione 7 porta gli utenti, e il codice si cerca lì come chiave:
un codice che non c'è è un codice sbagliato, e lo si sa prima di mandare
niente. Le altre (`amcProtoVer` 1, o assente) comandano col solo accesso.

Una centrale AMC non ha «fuori», «casa» e «notte»: ha aree, che sono inserite
o no, e gruppi, che sono insiemi di aree. Qui ogni area è un'area, e si
inserisce in un modo solo, «fuori»; i gruppi fanno da aree solo se di aree in
vista non ce ne sono.

Si tiene un filo solo, aperto: lo stato in memoria lo aggiorna il cloud, e
tutto intero lo si richiede all'inizio, prima di ogni comando, quando una toppa
non combacia e ogni tanto per sicurezza. Così al cloud non si chiede tutto a
ogni giro.

Le zone aperte: il cloud non dice di no a un comando. Dopo un inserimento si
aspetta che l'area risulti inserita; se non succede e in quell'area c'è
qualcosa di aperto, sono quelle zone.

Messaggi, sezioni e stati sono quelli di `ha-amc-cloud` di Michele Franzin
(MIT) — che ne ha scritto anche la descrizione, `docs/protocol.md` — e di
`ha_amc_alarm` di vermut (MIT), per il codice utente e le toppe; letti come
riferimento: vedi `LICENZE-DI-RIFERIMENTO.txt`. Provata contro un cloud finto,
non ancora su una centrale vera.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable, Iterator, Mapping
import contextlib
import json
import re
import time
from typing import Any

import aiohttp

from ..const import CONF_CODICE
from ..modello import (
    Area,
    Campo,
    ErroreAccesso,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    Marca,
    NonSiPuo,
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

CONF_UTENTE = "utente"
CONF_PASSWORD = "password"
CONF_ID_CENTRALE = "id_centrale"
CONF_UTENTE_CENTRALE = "utente_centrale"
CONF_PASSWORD_CENTRALE = "password_centrale"

# Dove sta il cloud. Le prove lo cambiano con quello finto.
CLOUD = "wss://service.amc-cloud.com/ws/client"
# Quanto si aspetta il filo, e ogni risposta.
TEMPO_MASSIMO = 20
# Un ping ogni tanto: il cloud lascia cadere chi tace per un minuto.
BATTITO = 50.0
# Ogni quanto si richiede tutto lo stato, anche se il cloud ha taciuto.
RINFRESCO = 60.0
# Una centrale che il cloud non vede o non accetta: si richiede non più spesso di così.
ATTESA_SE_FERMA = 30.0
# Fra un accesso e l'altro: chi rientra di continuo si fa chiudere fuori.
ATTESA_FRA_ACCESSI = 15.0
# «too many requests»: prima di riprovare.
ATTESA_SE_TROPPI_ACCESSI = 600.0
# Una centrale che funzionava può dire «wrong login» per sbaglio: ci si crede dopo tante volte.
RIFIUTI_PRIMA_DI_CREDERCI = 5
# Dopo un comando: quanto si aspetta l'effetto, e dopo quanto silenzio si richiede lo stato.
TEMPO_DELL_EFFETTO = 15.0
PASSO_DELL_EFFETTO = 4.0

# Le sezioni di `data`, per il loro `index`.
_GRUPPI, _AREE, _ZONE, _SISTEMA, _UTENTI = 0, 1, 2, 4, 7
# `statusID` di una centrale che funziona.
_FUNZIONA = 1
_RIFIUTATA = "wrong login"
_ENTRATO = "Logged"
_TROPPI = "too many requests"
_RIENTRA = "not logged, please login"
# Le versioni del protocollo che l'app conosce.
_VERSIONE_MASSIMA = 4

# Lo stato del sistema (sezione 4): le voci si riconoscono dal numero, perché
# il nome lo scrive la centrale nella sua lingua. 0 segnale GSM, 1 batteria,
# 2 rete elettrica, 3 linea telefonica, 4 e 5 sabotaggio della centrale e
# della linea, 6 periferiche, 7 collegamenti, 8 radio, 10 rete mobile.
_GUASTO_DELLA_VOCE = {
    0: "guasto",
    1: "batteria",
    2: "rete",
    3: "guasto",
    4: "sabotaggio",
    5: "sabotaggio",
    6: "guasto",
    7: "guasto",
    8: "guasto",
    10: "guasto",
}

_MODELLO = re.compile(r"([A-Za-z0-9-]+)/([\w.-]+)\s*$")

# Fino a quando un account non deve riprovare a entrare, dopo un «too many
# requests». Sta qui e non nella marca: vale per l'account, e la marca Home
# Assistant la rifà da capo ogni volta che riprova a collegarla.
_FERMI: dict[str, float] = {}


# --- Il documento della centrale ----------------------------------------------


def _intero(valore: Any) -> int | None:
    try:
        return int(valore)
    except (TypeError, ValueError):
        return None


def _acceso(stati: Mapping[str, Any], nome: str) -> bool:
    valore = stati.get(nome)
    try:
        return int(valore or 0) > 0
    except (TypeError, ValueError):
        return bool(valore)


def _sezione(centrale: Mapping[str, Any], numero: int) -> Mapping[str, Any] | None:
    """Una sezione di `data`, cercata per il suo `index`."""
    data = centrale.get("data")
    for pezzo in data if isinstance(data, list) else ():
        if isinstance(pezzo, Mapping) and _intero(pezzo.get("index")) == numero:
            return pezzo
    return None


def _voce(centrale: Mapping[str, Any], sezione: int, indice: int) -> dict | None:
    """Una voce, cercata per il suo `index`; `None` se non c'è o non ha stati."""
    lista = (_sezione(centrale, sezione) or {}).get("list")
    for voce in lista if isinstance(lista, list) else ():
        if isinstance(voce, dict) and _intero(voce.get("index")) == indice and isinstance(voce.get("states"), dict):
            return voce
    return None


def _in_vista(centrale: Mapping[str, Any], sezione: int) -> Iterator[tuple[int, dict, dict]]:
    """Le voci di una sezione che la centrale mostra: (indice, voce, stati)."""
    lista = (_sezione(centrale, sezione) or {}).get("list")
    for voce in lista if isinstance(lista, list) else ():
        if not isinstance(voce, dict):
            continue
        indice, stati = _intero(voce.get("index")), voce.get("states")
        if indice is not None and isinstance(stati, dict) and _acceso(stati, "bit_showHide"):
            yield indice, voce, stati


def figli(voce: Mapping[str, Any]) -> set[int]:
    """`sonIDs` è una maschera: il bit n è la voce con `index` n (5 = 0b101 sono la 0 e la 2).

    Resta un intero, grande quanto serve: con più di 53 figli un numero con la
    virgola li perderebbe.
    """
    maschera = _intero(voce.get("sonIDs")) or 0
    return {bit for bit in range(max(maschera, 0).bit_length()) if maschera >> bit & 1}


def versione(centrale: Mapping[str, Any]) -> int:
    """La versione del protocollo della centrale: se manca è la 1, come per l'app."""
    valore = centrale.get("amcProtoVer")
    if valore in (None, "", 0, "0"):
        return 1
    numero = _intero(valore)
    if numero is None or not 1 <= numero <= _VERSIONE_MASSIMA:
        raise NonSiPuo(f"la centrale parla una versione del protocollo che non conosco ({valore!r})")
    return numero


def utenti(centrale: Mapping[str, Any]) -> Mapping[str, Any] | None:
    """Gli utenti della centrale (sezione 7), per codice; `None` se la sezione non c'è."""
    sezione = _sezione(centrale, _UTENTI)
    if sezione is None:
        return None
    elenco = sezione.get("users")
    return elenco if isinstance(elenco, Mapping) else {}


def modello_e_firmware(stato: Any) -> tuple[str, str]:
    """Da «working X412/3.73» il modello e il firmware; due vuoti se non ci sono."""
    trovato = _MODELLO.search(stato) if isinstance(stato, str) else None
    return (trovato[1], trovato[2]) if trovato else ("", "")


def _sezione_delle_aree(centrale: Mapping[str, Any]) -> int:
    """Le aree sono le aree; i gruppi solo se di aree in vista non ce ne sono."""
    return _AREE if any(True for _ in _in_vista(centrale, _AREE)) else _GRUPPI


def _zone_delle_aree(centrale: Mapping[str, Any], sezione: int) -> dict[str, set[int]]:
    """Per ogni area che si mostra, i numeri (`index`) delle sue zone."""
    sue: dict[str, set[int]] = {}
    for indice, voce, _ in _in_vista(centrale, sezione):
        if sezione == _AREE:
            zone = figli(voce)
        else:
            # Un gruppo dice le sue aree, e ogni area le sue zone.
            zone = set()
            for area in figli(voce):
                zone |= figli(_voce(centrale, _AREE, area) or {})
        sue[f"{sezione}.{indice}"] = zone
    return sue


def quadro(centrale: Mapping[str, Any]) -> Quadro:
    """Dal documento della centrale al linguaggio comune."""
    sezione = _sezione_delle_aree(centrale)
    zone_di = _zone_delle_aree(centrale, sezione)

    zone = []
    in_allarme: set[str] = set()
    for indice, voce, stati in _in_vista(centrale, _ZONE):
        sue = {area for area, numeri in zone_di.items() if indice in numeri}
        # Le risposte più vecchie scrivono in `filters` anche le aree e i gruppi della zona.
        filtri = voce.get("filters")
        sue |= {str(filtro) for filtro in filtri if str(filtro) in zone_di} if isinstance(filtri, list) else set()
        esclusa = not _acceso(stati, "bit_on")
        allarme = _acceso(stati, "redalert")
        if allarme and not esclusa:
            in_allarme |= sue
        zone.append(
            Zona(
                id=str(indice),
                # In centrale le voci si contano da 0, sul tastierino da 1.
                numero=indice + 1,
                nome=str(voce.get("name") or "").strip(),
                # `anomaly` arriva sempre insieme a `bit_opened`; da sola sarebbe una zona non a riposo lo stesso.
                aperta=_acceso(stati, "bit_opened") or _acceso(stati, "anomaly"),
                esclusa=esclusa,
                allarme=allarme,
                aree=tuple(sorted(sue)),
            )
        )

    aree = []
    for indice, voce, stati in _in_vista(centrale, sezione):
        ident = f"{sezione}.{indice}"
        inserita = _acceso(stati, "bit_on")
        if inserita and (_acceso(stati, "redalert") or ident in in_allarme):
            stato = StatoArea.ALLARME
        else:
            stato = StatoArea.FUORI if inserita else StatoArea.DISINSERITA
        aree.append(
            Area(
                id=ident,
                nome=str(voce.get("name") or "").strip(),
                stato=stato,
                modi=("fuori",),
                inseribile=None if inserita or "bit_notReady" not in stati else not _acceso(stati, "bit_notReady"),
            )
        )

    guasti: dict[str, bool] = {}
    for indice, _, stati in _in_vista(centrale, _SISTEMA):
        nome = _GUASTO_DELLA_VOCE.get(indice)
        if nome:
            guasti[nome] = guasti.get(nome, False) or _acceso(stati, "anomaly") or _acceso(stati, "redalert")

    modello, firmware = modello_e_firmware(centrale.get("status"))
    return Quadro(aree=tuple(aree), zone=tuple(zone), modello=modello, firmware=firmware, guasti=guasti)


# --- Le toppe -----------------------------------------------------------------


class NonCombacia(ValueError):
    """Una toppa che sul documento non si riesce a mettere: si rilegge tutto."""


def _posto(fila: list, indice: str) -> int:
    for posto, voce in enumerate(fila):
        if isinstance(voce, Mapping) and str(voce.get("index")) == indice:
            return posto
    raise NonCombacia(f"nessuna voce con index {indice}")


def _dentro(nodo: Any, passo: str) -> Any:
    if isinstance(nodo, list):
        # Solo un posto contato da capo: «-1» per Python sarebbe l'ultimo.
        if not passo.isdigit() or int(passo) >= len(nodo):
            raise NonCombacia(f"posto {passo} che non c'è")
        return nodo[int(passo)]
    if isinstance(nodo, dict) and passo in nodo:
        return nodo[passo]
    raise NonCombacia(f"manca {passo}")


def applica_toppa(documento: dict, toppa: Any) -> None:
    """Mette una toppa (`add`, `replace`, `remove`) sul documento `{"centrals": {…}}`.

    È JSON Patch con una cosa di AMC: dopo `data` e dopo `list` il numero è
    l'`index` della sezione o della voce, non il posto nella fila. Solo
    `add` su `/list/0` è un posto: mette in testa (così arrivano le notifiche).
    """
    if not isinstance(toppa, Mapping):
        raise NonCombacia("toppa che non è un oggetto")
    cosa, percorso = toppa.get("op"), toppa.get("path")
    if cosa not in ("add", "replace", "remove") or not isinstance(percorso, str) or not percorso.startswith("/"):
        raise NonCombacia(f"toppa che non conosco ({cosa!r})")
    passi = [passo.replace("~1", "/").replace("~0", "~") for passo in percorso.split("/")[1:]]
    nodo: Any = documento
    for quanti, passo in enumerate(passi):
        ultimo = quanti == len(passi) - 1
        prima = passi[quanti - 1] if quanti else None
        in_testa = ultimo and prima == "list" and cosa == "add" and passo == "0"
        if prima in ("data", "list") and isinstance(nodo, list) and passo.isdigit() and not in_testa:
            passo = str(_posto(nodo, passo))
        if not ultimo:
            nodo = _dentro(nodo, passo)
            continue
        valore = toppa.get("value")
        if isinstance(nodo, list):
            if cosa == "add" and passo == "-":
                nodo.append(valore)
                return
            posto = int(passo) if passo.isdigit() else -1
            if not 0 <= posto <= len(nodo) - (cosa != "add"):
                raise NonCombacia(f"posto {passo} che non c'è")
            if cosa == "add":
                nodo.insert(posto, valore)
            elif cosa == "remove":
                del nodo[posto]
            elif isinstance(nodo[posto], dict) and isinstance(valore, Mapping):
                nodo[posto].update(valore)
            else:
                nodo[posto] = valore
        elif not isinstance(nodo, dict) or (cosa != "add" and passo not in nodo):
            raise NonCombacia(f"manca {passo}")
        elif cosa == "remove":
            del nodo[passo]
        elif cosa == "replace" and isinstance(nodo[passo], dict) and isinstance(valore, Mapping):
            # Gli stati arrivano interi; se ne arrivasse solo una parte, il resto resta.
            nodo[passo].update(valore)
        else:
            nodo[passo] = valore


# --- Il filo ------------------------------------------------------------------


def busta(dati: Any, uid: str) -> dict | None:
    """Il messaggio con la sua busta, o `None` se non è un messaggio.

    A volte la risposta a `getStates` arriva nuda, solo `{"<centralID>": {…}}`:
    le si rimette la busta.
    """
    if not isinstance(dati, dict):
        return None
    if "command" in dati:
        return dati
    if any(str(chiave).lower() == uid.lower() and isinstance(valore, dict) for chiave, valore in dati.items()):
        return {"command": "getStates", "status": "ok", "layout": None, "centrals": dati}
    return None


class _Filo:
    """Un collegamento al cloud, dall'apertura alla caduta. Per ricollegarsi se ne fa un altro."""

    def __init__(self, sessione: Any, uid: str, arrivato: Callable[[dict], None], caduto: Callable[[], None]) -> None:
        self._sessione = sessione
        self._uid = uid
        self._arrivato = arrivato
        self._caduto = caduto
        self._ws: aiohttp.ClientWebSocketResponse | None = None
        self._lettore: asyncio.Task[None] | None = None
        # Chi aspetta una risposta, per comando: non c'è altro da cui riconoscerla.
        self._attese: dict[str, asyncio.Future[dict]] = {}
        self.gettone = ""

    @property
    def vivo(self) -> bool:
        return self._lettore is not None and not self._lettore.done()

    async def apri(self) -> None:
        try:
            async with asyncio.timeout(TEMPO_MASSIMO):
                self._ws = await self._sessione.ws_connect(CLOUD, heartbeat=BATTITO)
        except (aiohttp.ClientError, TimeoutError, OSError) as err:
            raise ErroreConnessione(f"non arrivo al cloud di AMC: {err or type(err).__name__}") from err
        self._lettore = asyncio.create_task(self._leggi(self._ws), name="gdahome_antifurto amc")

    async def chiudi(self) -> None:
        if self._ws is not None and not self._ws.closed:
            with contextlib.suppress(aiohttp.ClientError, OSError, TimeoutError):
                await self._ws.close()
        if self._lettore is not None and not self._lettore.done():
            self._lettore.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._lettore

    async def manda(self, messaggio: dict) -> None:
        if self._ws is None or not self.vivo:
            raise ErroreConnessione("il filo col cloud è caduto")
        try:
            async with asyncio.timeout(TEMPO_MASSIMO):
                await self._ws.send_str(json.dumps(messaggio))
        except (aiohttp.ClientError, TimeoutError, OSError) as err:
            raise ErroreConnessione(f"non riesco a scrivere al cloud: {err or type(err).__name__}") from err

    async def chiedi(self, messaggio: dict) -> dict:
        """Manda e aspetta il primo messaggio con lo stesso `command`."""
        comando = str(messaggio["command"])
        attesa: asyncio.Future[dict] = asyncio.get_running_loop().create_future()
        self._attese[comando] = attesa
        try:
            await self.manda(messaggio)
            async with asyncio.timeout(TEMPO_MASSIMO):
                return await attesa
        except TimeoutError as err:
            raise ErroreConnessione(f"il cloud non ha risposto a {comando}") from err
        finally:
            self._attese.pop(comando, None)

    async def _leggi(self, ws: aiohttp.ClientWebSocketResponse) -> None:
        motivo = "il cloud ha chiuso il filo"
        try:
            async for pezzo in ws:
                if pezzo.type is aiohttp.WSMsgType.TEXT:
                    self._testo(pezzo.data)
                elif pezzo.type is aiohttp.WSMsgType.ERROR:
                    motivo = "il filo col cloud si è rotto"
                    break
        except (aiohttp.ClientError, OSError) as err:
            motivo = f"il filo col cloud si è rotto: {err or type(err).__name__}"
        finally:
            for attesa in self._attese.values():
                if not attesa.done():
                    attesa.set_exception(ErroreConnessione(motivo))
            self._caduto()

    def _testo(self, testo: str) -> None:
        try:
            messaggio = busta(json.loads(testo), self._uid)
        except ValueError:
            return
        if messaggio is None:
            return
        self._arrivato(messaggio)
        attesa = self._attese.get(str(messaggio.get("command")))
        if attesa is not None and not attesa.done():
            attesa.set_result(messaggio)


# --- La marca -----------------------------------------------------------------


class Amc(Marca):
    CHIAVE = "amc"
    NOME = "AMC"
    CAMPI = (
        Campo(CONF_UTENTE, credenziale=True),
        Campo(CONF_PASSWORD, genere="segreto", credenziale=True),
        Campo(CONF_ID_CENTRALE),
        Campo(CONF_UTENTE_CENTRALE, credenziale=True),
        Campo(CONF_PASSWORD_CENTRALE, genere="segreto", credenziale=True),
        # Solo per le centrali che vogliono chi comanda (le serie «V»).
        Campo(CONF_CODICE, genere="segreto", obbligatorio=False, credenziale=True),
    )
    # Leggere è guardare lo stato in memoria, che il cloud tiene aggiornato.
    INTERVALLO = 5
    ESCLUDE_ZONE = True
    # Le centrali della prima versione un codice non ce l'hanno, e alle altre si
    # dà quello scritto qui: Home Assistant non avrebbe con che confrontarne uno digitato.
    VUOLE_CODICE = False
    COME = "cloud_push"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        self._uid = str(self.dati.get(CONF_ID_CENTRALE) or "").strip()
        self._codice = str(self.dati.get(CONF_CODICE) or "").strip()
        self._account = str(self.dati.get(CONF_UTENTE) or "").strip().lower()
        self._filo: _Filo | None = None
        # L'ultimo documento della centrale, come l'ha dato il cloud, e la chiave sotto cui l'ha dato.
        self._centrale: dict | None = None
        self._chiave = self._uid
        # Va richiesto tutto: una toppa non combaciava, o il cloud l'ha chiesto.
        self._da_rileggere = True
        self._arrivato_a = 0.0
        self._novita = asyncio.Event()
        self._entrato_a: float | None = None
        self._ha_funzionato = False
        self._rifiuti = 0

    @classmethod
    def identita(cls, dati: Mapping[str, Any]) -> str:
        """Una centrale è il suo codice UID, da qualunque account la si guardi."""
        return str(dati.get(CONF_ID_CENTRALE, "")).strip().lower()

    # --- Il filo -------------------------------------------------------------

    def _la_centrale(self) -> dict:
        return {
            "centralID": self._uid,
            "centralUsername": str(self.dati.get(CONF_UTENTE_CENTRALE) or ""),
            "centralPassword": str(self.dati.get(CONF_PASSWORD_CENTRALE) or ""),
        }

    def _puo_entrare(self) -> None:
        """Chi entra di continuo si fa chiudere fuori: fra un accesso e l'altro si aspetta."""
        adesso = time.monotonic()
        if adesso < _FERMI.get(self._account, 0.0):
            raise ErroreOccupata("il cloud di AMC ha detto «troppi accessi»: riprovo più tardi")
        if self._entrato_a is not None and adesso - self._entrato_a < ATTESA_FRA_ACCESSI:
            raise ErroreConnessione("sono appena entrato nel cloud di AMC e devo rientrare: riprovo fra poco")

    async def _entra(self, filo: _Filo) -> None:
        self._puo_entrare()
        self._entrato_a = time.monotonic()
        risposta = await filo.chiedi(
            {
                "command": "loginUser",
                "data": {
                    "email": str(self.dati.get(CONF_UTENTE) or ""),
                    "password": str(self.dati.get(CONF_PASSWORD) or ""),
                },
            }
        )
        esito = str(risposta.get("status") or "")
        utente = risposta.get("user")
        gettone = utente.get("token") if isinstance(utente, Mapping) else None
        if esito == _ENTRATO and isinstance(gettone, str) and gettone:
            filo.gettone = gettone
            return
        if _TROPPI in esito.lower():
            _FERMI[self._account] = time.monotonic() + ATTESA_SE_TROPPI_ACCESSI
            raise ErroreOccupata("il cloud di AMC ha detto «troppi accessi»: riprovo più tardi")
        raise ErroreAccesso(f"il cloud di AMC ha rifiutato l'accesso ({esito or 'senza dire perché'})")

    async def _collegato(self) -> _Filo:
        """Il filo aperto e già entrato; se è caduto se ne fa un altro."""
        if self._filo is not None and self._filo.vivo:
            return self._filo
        await self._lascia()
        self._puo_entrare()
        filo = _Filo(self.sessione, self._uid, self._arrivato, self._novita.set)
        await filo.apri()
        try:
            await self._entra(filo)
        except BaseException:
            await filo.chiudi()
            raise
        self._filo = filo
        return filo

    async def _lascia(self) -> None:
        filo, self._filo = self._filo, None
        self._centrale = None
        self._da_rileggere = True
        if filo is not None:
            await filo.chiudi()

    async def apri(self) -> None:
        await self._collegato()

    async def chiudi(self) -> None:
        await self._lascia()

    # --- Quello che arriva -----------------------------------------------------

    def _arrivato(self, messaggio: dict) -> None:
        """Ogni messaggio del cloud, chiesto o no. Non alza mai: gira dentro chi legge il filo."""
        comando = messaggio.get("command")
        if comando == "getStates":
            self._stati(messaggio)
        elif comando == "applyPatch":
            self._toppe(messaggio.get("patch"))
        elif comando == "checkCentrals":
            self._da_rileggere = True
        self._novita.set()

    def _stati(self, messaggio: dict) -> None:
        centrali = messaggio.get("centrals")
        if messaggio.get("status") == "error" or not isinstance(centrali, dict):
            return
        if messaggio.get("layout") == "list":
            # Solo il riassunto, senza `data`: lo stato intero va richiesto.
            self._da_rileggere = True
            return
        chiave = next((c for c in centrali if str(c).lower() == self._uid.lower()), None)
        sua = centrali.get(chiave) if chiave is not None else None
        self._centrale = sua if isinstance(sua, dict) else {}
        self._chiave = str(chiave) if chiave is not None else self._uid
        self._da_rileggere = False
        self._arrivato_a = time.monotonic()
        if str(self._centrale.get("status") or "").lower().startswith(_RIFIUTATA):
            self._rifiuti += 1
        else:
            self._rifiuti = 0

    def _toppe(self, toppe: Any) -> None:
        if not self._centrale or not isinstance(toppe, list):
            self._da_rileggere = True
            return
        documento = {"centrals": {self._chiave: self._centrale}}
        for toppa in toppe:
            try:
                applica_toppa(documento, toppa)
            except (NonCombacia, KeyError, TypeError, ValueError, AttributeError):
                self._da_rileggere = True
        sua = documento["centrals"].get(self._chiave) if isinstance(documento.get("centrals"), dict) else None
        if isinstance(sua, dict):
            self._centrale = sua
        else:
            self._centrale = None
            self._da_rileggere = True

    # --- Le letture ------------------------------------------------------------

    async def _chiedi_stati(self, filo: _Filo) -> None:
        """Richiede tutto lo stato. Se il cloud ha dimenticato il gettone si rientra, una volta, sullo stesso filo."""
        try:
            for giro in (1, 2):
                risposta = await filo.chiedi(
                    {"command": "getStates", "token": filo.gettone, "layout": None, "centrals": [self._la_centrale()]}
                )
                if risposta.get("status") != "error":
                    return
                if risposta.get("message") != _RIENTRA or giro == 2:
                    raise ErroreConnessione(f"il cloud di AMC ha risposto con un errore: {risposta.get('message')}")
                await self._entra(filo)
        except (ErroreConnessione, ErroreAccesso, ErroreOccupata):
            # Un filo che non risponde, o su cui non si entra più, non serve: al prossimo giro se ne fa un altro.
            await self._lascia()
            raise

    async def _aggiorna(self, filo: _Filo) -> None:
        """Richiede tutto quando serve: all'inizio, dopo una toppa che non combacia, e ogni tanto per sicurezza."""
        buona = bool(self._centrale) and isinstance(self._centrale.get("data"), list)
        eta = time.monotonic() - self._arrivato_a
        if self._centrale is None or self._da_rileggere or eta >= (RINFRESCO if buona else ATTESA_SE_FERMA):
            await self._chiedi_stati(filo)

    def _buona(self) -> dict:
        """Il documento della centrale, se il cloud dice che funziona e le credenziali vanno bene."""
        centrale = self._centrale
        if not centrale:
            raise ErroreConnessione("il cloud di AMC non ha dato lo stato di questa centrale")
        testo = str(centrale.get("status") or "")
        if testo.lower().startswith(_RIFIUTATA):
            # A una centrale che un momento prima funzionava può capitare per sbaglio: prima si riprova.
            if self._ha_funzionato and self._rifiuti < RIFIUTI_PRIMA_DI_CREDERCI:
                raise ErroreConnessione("il cloud di AMC non riconosce la centrale, forse per poco")
            raise ErroreAccesso("il cloud di AMC ha rifiutato il nome e la password della centrale")
        numero = centrale.get("statusID")
        if (numero is not None and numero != _FUNZIONA) or not isinstance(centrale.get("data"), list):
            raise ErroreConnessione(
                f"il cloud di AMC non vede la centrale ({testo or 'nessuno stato'}): "
                "non è collegata, o il codice UID non è il suo"
            )
        versione(centrale)
        # Una centrale con gli utenti vuole chi comanda: il codice scritto dev'essere uno dei suoi.
        gli_utenti = utenti(centrale)
        if gli_utenti and self._codice not in gli_utenti:
            raise ErroreAccesso("questa centrale vuole un codice utente, e quello scritto non è fra i suoi")
        self._ha_funzionato = True
        return centrale

    async def leggi(self) -> Quadro:
        await self._aggiorna(await self._collegato())
        centrale = self._buona()
        try:
            return quadro(centrale)
        except (KeyError, TypeError, ValueError, AttributeError) as err:
            raise ErroreConnessione(f"risposta del cloud che non capisco: {err}") from err

    # --- I comandi -------------------------------------------------------------

    def _chi_comanda(self, centrale: Mapping[str, Any], codice: str | None) -> dict:
        """Dalla versione 2 ogni comando porta il codice dell'utente e il suo numero."""
        gli_utenti = utenti(centrale)
        if versione(centrale) < 2 and not gli_utenti:
            return {}
        pin = str(codice or self._codice or "").strip()
        if not pin:
            raise ErroreCodice("questa centrale vuole un codice utente")
        utente = (gli_utenti or {}).get(pin)
        numero = _intero(utente.get("index")) if isinstance(utente, Mapping) else None
        if numero is None:
            raise ErroreCodice("la centrale non conosce questo codice utente")
        return {"userPIN": pin, "userIdx": numero}

    def _stato_di(self, sezione: int, indice: int) -> bool | None:
        voce = _voce(self._centrale or {}, sezione, indice)
        return _acceso(voce["states"], "bit_on") if voce else None

    async def _aspetta(self, filo: _Filo, sezione: int, indice: int, acceso: bool) -> bool:
        """Aspetta che la voce risulti com'è stata chiesta.

        Il cloud a un comando non risponde: lo stato nuovo arriva da sé. Se tace
        troppo, o una toppa non combaciava, lo si richiede.
        """
        scadenza = time.monotonic() + TEMPO_DELL_EFFETTO
        while True:
            self._novita.clear()
            if self._da_rileggere:
                await self._chiedi_stati(filo)
            if self._stato_di(sezione, indice) is acceso:
                return True
            resta = scadenza - time.monotonic()
            if resta <= 0:
                return False
            if not filo.vivo:
                await self._lascia()
                raise ErroreConnessione("il filo col cloud è caduto mentre aspettavo l'effetto del comando")
            try:
                async with asyncio.timeout(min(PASSO_DELL_EFFETTO, resta)):
                    await self._novita.wait()
            except TimeoutError:
                self._da_rileggere = True

    async def _imposta(self, sezione: int, indice: int, acceso: bool, codice: str | None, che_cosa: str) -> bool:
        """Manda `setStates` su una voce e dice se l'effetto si è visto."""
        filo = await self._collegato()
        # Prima di comandare si guarda com'è adesso, non com'era.
        await self._chiedi_stati(filo)
        centrale = self._buona()
        voce = _voce(centrale, sezione, indice)
        if voce is None:
            raise ErroreComando(f"la centrale non ha {che_cosa}")
        # L'app mostra l'interruttore di una zona solo se ha `bit_exludable`.
        if sezione == _ZONE and not _acceso(voce["states"], "bit_exludable"):
            raise NonSiPuo(f"la centrale non lascia escludere {che_cosa} da qui")
        chi = self._chi_comanda(centrale, codice)
        if _acceso(voce["states"], "bit_on") is acceso:
            return True
        await filo.manda(
            {
                "command": "setStates",
                "token": filo.gettone,
                **self._la_centrale(),
                "group": sezione,
                "index": indice,
                # Proprio `true` e `false`: 1 e `null` il cloud li ignora senza dire niente.
                "state": acceso,
                **chi,
            }
        )
        return await self._aspetta(filo, sezione, indice, acceso)

    @staticmethod
    def _dell_area(area: str) -> tuple[int, int]:
        sezione, _, indice = str(area).partition(".")
        trovati = _intero(sezione), _intero(indice)
        if trovati[0] not in (_GRUPPI, _AREE) or trovati[1] is None:
            raise ErroreComando(f"non conosco l'area «{area}»")
        return trovati[0], trovati[1]

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        if modo != "fuori":
            raise ErroreComando(f"quest'area non ha l'inserimento «{modo}»")
        sezione, indice = self._dell_area(area)
        if await self._imposta(sezione, indice, True, codice, f"l'area «{area}»"):
            return
        # Non ha inserito, e il cloud non dice perché: se in quell'area c'è
        # qualcosa di aperto, è quello.
        try:
            visto = quadro(self._buona())
        except (KeyError, TypeError, ValueError, AttributeError) as err:
            raise ErroreConnessione(f"risposta del cloud che non capisco: {err}") from err
        aperte = [zona.id for zona in visto.zone if zona.aperta and not zona.esclusa and area in zona.aree]
        vista = visto.area(area)
        if aperte or (vista is not None and vista.inseribile is False):
            raise ZoneAperte(aperte or None)
        raise ErroreComando("la centrale non ha confermato l'inserimento")

    async def disinserisci(self, area: str, codice: str | None) -> None:
        sezione, indice = self._dell_area(area)
        if not await self._imposta(sezione, indice, False, codice, f"l'area «{area}»"):
            raise ErroreComando("la centrale non ha confermato il disinserimento")

    async def escludi(self, zona: str, esclusa: bool, codice: str | None) -> None:
        indice = _intero(zona)
        if indice is None:
            raise ErroreComando(f"non conosco la zona «{zona}»")
        # Di una zona `bit_on` vuol dire inclusa: escluderla è spegnerla.
        if not await self._imposta(_ZONE, indice, not esclusa, codice, f"la zona «{zona}»"):
            raise ErroreComando("la centrale non ha confermato " + ("l'esclusione" if esclusa else "l'inclusione"))
