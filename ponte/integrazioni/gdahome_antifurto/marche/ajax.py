"""Ajax (Hub, Hub 2, Hub Plus…), dal cloud: la «Enterprise API» di Ajax Systems.

Un hub Ajax in rete di casa non risponde a nessuno: parla solo col suo cloud.
Il cloud ha un'API REST, `https://api.ajax.systems/api`, che Ajax apre solo a
chi le chiede una chiave («API key»): senza quella chiave qui non si entra, e
non c'è un'altra strada. Ogni richiesta porta la chiave (`X-Api-Key`), e si
parla così:

 - `POST login` con `{"login": e-mail, "passwordHash": SHA-256 della password,
   in esadecimale}` dà `sessionToken` (dura un quarto d'ora), `refreshToken`
   (dura giorni) e `userId`; da lì ogni richiesta porta anche
   `X-Session-Token`. 401 è un no alla chiave («User is not authorized») o a
   e-mail e password («Wrong login or password»); 400 «Totp is required…» è un
   account con la verifica in due passaggi; 423 è l'account bloccato per i
   troppi tentativi sbagliati: per questo un no all'accesso non si riprova mai
   da soli;
 - `POST refresh` con `{"userId", "refreshToken"}` dà un gettone nuovo senza
   rifare l'accesso;
 - `GET user/<userId>/hubs` dà gli hub dell'account (`hubId`);
 - `GET user/<userId>/hubs/<hub>` dà l'hub: `name`, `state`, `groupsEnabled`,
   `hubSubtype`, `firmware.version`, `tampered`, `externallyPowered`. `state`
   dice due cose in una parola: quanto è inserito (`DISARMED`, `ARMED`,
   `PARTIALLY_ARMED`) e se la modalità notte è accesa (`…_NIGHT_MODE_ON`,
   `…_NIGHT_MODE_OFF`, o `NIGHT_MODE` da solo);
 - `GET user/<userId>/hubs/<hub>/groups` dà i gruppi, quando l'hub li usa:
   `id`, `groupName`, `state` (`ARMED`, `DISARMED`);
 - `GET user/<userId>/hubs/<hub>/devices?enrich=true` dà i dispositivi: `id`,
   `deviceName`, `deviceType`, `groupId` e, dentro `model`, il resto. Di un
   contatto `reedClosed` (falso: aperto) e, se è usato (`extraContactAware`),
   `extraContactClosed`; di un ingresso filare `externalContactState` (`OK`:
   chiuso) e lo schema delle resistenze (`wiringSchemeSpecificDetails`); di
   tutti `tampered`;
 - `PUT user/<userId>/hubs/<hub>/commands/arming` con `{"command", "ignoreProblems"}`
   comanda l'hub: `ARM`, `DISARM`, `NIGHT_MODE_ON`, `NIGHT_MODE_OFF`;
 - `PUT user/<userId>/hubs/<hub>/groups/<gruppo>/commands/arming` comanda un
   gruppo: `ARM`, `DISARM`.

Le aree: un hub senza gruppi è un'area sola, col nome dell'hub; un hub coi
gruppi ha un'area per gruppo. Se l'account ha più hub ci sono tutti. «Fuori» è
`ARM`. «Notte» è la modalità notte di Ajax, che è dell'hub e non di un gruppo:
chiesta da un gruppo l'accende per tutto l'hub, e un gruppo disinserito con la
notte accesa si legge «notte». «Casa» Ajax non ce l'ha. Disinserire un gruppo
lo disinserisce e, se era accesa, spegne la notte dell'hub.

Chi comanda è l'account della configurazione: un codice Ajax da qui non lo
vuole.

Le zone sono i contatti (DoorProtect), gli ingressi filari (MultiTransmitter)
e i volumetrici (MotionProtect, MotionCam, CombiProtect). Di un volumetrico il
cloud a chi lo interroga non dice se sta vedendo qualcuno: si legge sempre
chiuso. Escludere una zona da qui non si può: i riferimenti non conoscono un
comando per farlo.

Le zone aperte: si inserisce con `ignoreProblems` falso, e se c'è qualcosa di
aperto o che non va il cloud risponde 412; quali zone non lo dice.

Dopo un comando il cloud può mostrare ancora per qualche secondo lo stato di
prima: lo si rilegge un paio di volte prima di tornare. Di allarme in corso e
di tempi d'uscita e d'ingresso a chi interroga non dice niente.

Indirizzi, testate, campi e comandi sono quelli di `ajax-security-hass` di
foXaCe (MIT), nella sua modalità diretta, e di `ha-ajax-systems` di exabird
(MIT), per il 412 e per `bypassState`; letti come riferimento: vedi
`LICENZE-DI-RIFERIMENTO.txt`. Provata contro un cloud finto, non ancora su
quello vero.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable, Mapping
import contextlib
from dataclasses import dataclass
import hashlib
import json
import re
import time
from typing import Any
from urllib.parse import quote

import aiohttp

from ..modello import (
    Area,
    Campo,
    ErroreAccesso,
    ErroreCentrale,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    Marca,
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

CONF_CHIAVE_API = "chiave_api"
CONF_UTENTE = "utente"
CONF_PASSWORD = "password"

# Dove sta il cloud. Le prove lo cambiano con quello finto.
CLOUD = "https://api.ajax.systems/api"
TEMPO_MASSIMO = 30
# Il gettone di sessione dura un quarto d'ora: lo si rinnova un po' prima.
DURATA_DEL_GETTONE = 900.0
MARGINE_DEL_GETTONE = 120.0
# «Rallenta» (429): si riprova, poco dopo, un paio di volte.
RIPROVE_SE_FRENATA = 2
ATTESA_SE_FRENATA = 5.0
# Dopo un comando accettato: quante volte, e ogni quanto, si guarda se il cloud lo mostra.
CONTROLLI_DOPO_COMANDO = 3
ATTESA_DOPO_COMANDO = 1.0
# Le zone del secondo hub di un account partono da 1001, quelle del terzo da 2001.
NUMERI_PER_HUB = 1000

MODI = ("fuori", "notte")

_INSERISCI, _DISINSERISCI = "ARM", "DISARM"
_NOTTE_ACCESA, _NOTTE_SPENTA = "NIGHT_MODE_ON", "NIGHT_MODE_OFF"
# Non inserisce perché c'è qualcosa di aperto, o che non va.
_NON_PRONTA = 412
_FATTO = (200, 202, 204)
# I no dell'accesso che non si aggiustano riprovando.
_RIFIUTI_DELL_ACCESSO = (400, 401, 403, 422, 423)
_BLOCCATO = 423
_FRENATA = 429

_APERTURA, _FILARE, _VOLUMETRICO = "apertura", "filare", "volumetrico"
_VOLUMETRICI = ("motionprotect", "motioncam", "combiprotect", "curtainoutdoor")
_CHIUSO = "OK"


@dataclass(slots=True)
class _Sessione:
    gettone: str = ""
    rinnovo: str = ""
    utente: str = ""
    presa: float = 0.0


# Le sessioni aperte, per cloud, chiave e account. Chi prova i dati nella
# procedura guidata e chi poi legge davvero usano la stessa: un accesso in
# meno, perché Ajax frena chi entra troppo spesso.
_SESSIONI: dict[tuple[str, str, str, str], _Sessione] = {}


def impronta(password: str) -> str:
    """La password come la vuole il cloud: SHA-256, in esadecimale."""
    return hashlib.sha256(password.encode()).hexdigest()


def _spezza(testo: Any) -> tuple[StatoArea, bool]:
    """Lo `state` di un hub o di un gruppo: quanto è inserito, e se la notte è accesa."""
    stato = str(testo if testo is not None else "").strip().upper()
    notte = "NIGHT_MODE_ON" in stato or stato == "NIGHT_MODE"
    if "PARTIAL" in stato:
        return StatoArea.PARZIALE, notte
    # «DISARMED» va guardato prima: dentro c'è scritto anche «ARMED».
    if "DISARMED" in stato:
        return StatoArea.DISINSERITA, notte
    if "ARMED" in stato:
        return StatoArea.FUORI, notte
    if notte:
        return StatoArea.DISINSERITA, True
    raise ValueError(f"uno stato che non conosco: {testo!r}")


def _stato(inserita: StatoArea, notte: bool) -> StatoArea:
    """Quello che si vede: la notte conta solo dove non c'è già un inserimento."""
    return StatoArea.NOTTE if (notte and inserita is StatoArea.DISINSERITA) else inserita


def _genere(tipo: Any) -> str | None:
    """Che zona è un dispositivo, dal suo `deviceType`; niente se non è una zona."""
    nome = re.sub(r"[^a-z0-9]", "", str(tipo or "").lower())
    if nome.startswith("doorprotect"):
        return _APERTURA
    if "wireinput" in nome:
        return _FILARE
    if nome.startswith(_VOLUMETRICI) and "doorbell" not in nome:
        return _VOLUMETRICO
    return None


def _filare(contatto: Any, schema: Any) -> tuple[bool, bool | None]:
    """Un ingresso filare: (aperto, manomesso). Dipende da come sono messe le resistenze."""
    aperto = contatto is not None and contatto != _CHIUSO
    manomesso: bool | None = None
    if not isinstance(schema, Mapping):
        return aperto, manomesso
    tipo = schema.get("wiringSchemeType")
    if tipo == "TWO_EOL":
        # Due resistenze: il primo contatto è l'antimanomissione, il secondo è la zona.
        primo = _tra(schema.get("contactOneDetails")).get("contactState")
        secondo = _tra(schema.get("contactTwoDetails")).get("contactState")
        if primo:
            manomesso = primo != _CHIUSO
        if secondo:
            aperto = secondo != _CHIUSO
    elif tipo == "ONE_EOL":
        dettaglio = _tra(schema.get("contactDetails")).get("contactState")
        aperto = aperto or bool(dettaglio and dettaglio != _CHIUSO)
    elif tipo == "NO_EOL":
        dettaglio = schema.get("contactState")
        aperto = aperto or bool(dettaglio and dettaglio != _CHIUSO)
    return aperto, manomesso


def _tra(voce: Any) -> Mapping:
    return voce if isinstance(voce, Mapping) else {}


def _lista(dati: Any) -> list:
    if not isinstance(dati, list):
        raise ValueError("mi aspettavo un elenco")
    return dati


def _detto(dati: Any) -> str:
    """Quello che il cloud dice di un no (`message`), se lo dice."""
    return str(_tra(dati).get("message") or "").strip()[:200]


def _modello(sottotipo: Any) -> str:
    """`HUB_2_PLUS` è un «Hub 2 Plus»."""
    return str(sottotipo or "").replace("_", " ").strip().title()


def _esclusa(voce: Mapping) -> bool | None:
    """Un riferimento la legge in `bypassState` (un elenco: vuoto è «no»), l'altro in `bypassed`."""
    if "bypassState" not in voce and "bypassed" not in voce:
        return None
    return bool(voce.get("bypassState")) or bool(voce.get("bypassed"))


def _zona(voce: Mapping, genere: str) -> tuple[bool, bool | None]:
    """(aperta, manomessa) di un dispositivo che è una zona."""
    manomessa = bool(voce["tampered"]) if "tampered" in voce else None
    if genere == _APERTURA:
        aperta = voce.get("reedClosed") is False or (
            bool(voce.get("extraContactAware")) and voce.get("extraContactClosed") is False
        )
        return aperta, manomessa
    if genere == _FILARE:
        aperta, del_filo = _filare(voce.get("externalContactState"), voce.get("wiringSchemeSpecificDetails"))
        return aperta, manomessa if del_filo is None else del_filo
    # Un volumetrico: a chi interroga il cloud non dice se sta vedendo qualcuno.
    return False, manomessa


def _quadro(hub: list[tuple[str, Mapping, list, list]]) -> Quadro:
    """Dagli hub come li dà il cloud — (id, hub, gruppi, dispositivi) — al quadro."""
    aree: list[Area] = []
    zone: list[Zona] = []
    viste: set[str] = set()
    numeri: set[int] = set()
    manomissioni: list[bool] = []
    correnti: list[bool] = []
    for posto, (ident, dettagli, gruppi, dispositivi) in enumerate(hub):
        inserito, notte = _spezza(dettagli.get("state"))
        sue: list[Area] = []
        for gruppo in gruppi:
            if not isinstance(gruppo, Mapping) or gruppo.get("id") in (None, ""):
                continue
            sue.append(
                Area(
                    id=f"{ident}:{gruppo['id']}",
                    nome=str(gruppo.get("groupName") or "").strip(),
                    stato=_stato(_spezza(gruppo.get("state"))[0], notte),
                    modi=MODI,
                )
            )
        coi_gruppi = bool(sue)
        if not coi_gruppi:
            sue.append(
                Area(id=ident, nome=str(dettagli.get("name") or "").strip(), stato=_stato(inserito, notte), modi=MODI)
            )
        aree.extend(sue)
        dei_gruppi = {area.id for area in sue}
        if "tampered" in dettagli:
            manomissioni.append(bool(dettagli["tampered"]))
        if "externallyPowered" in dettagli:
            correnti.append(bool(dettagli["externallyPowered"]))

        base = posto * NUMERI_PER_HUB
        trovate: list[tuple[str, Mapping, str, int | None]] = []
        for dispositivo in dispositivi:
            if not isinstance(dispositivo, Mapping) or dispositivo.get("id") in (None, ""):
                continue
            # Con `enrich=true` il grosso sta in `model`.
            voce = {**dispositivo, **_tra(dispositivo.get("model"))}
            if "tampered" in voce:
                manomissioni.append(bool(voce["tampered"]))
            genere = _genere(voce.get("deviceType", voce.get("type")))
            ident_zona = str(dispositivo["id"])
            # Lo stesso dispositivo può comparire due volte: vale la prima.
            if genere is None or ident_zona in viste:
                continue
            viste.add(ident_zona)
            indice = voce.get("cmsDeviceIndex")
            suo = indice if isinstance(indice, int) and not isinstance(indice, bool) and indice > 0 else None
            if suo is not None and base + suo not in numeri:
                numeri.add(base + suo)
            else:
                suo = None
            trovate.append((ident_zona, voce, genere, suo))
        libero = base
        for ident_zona, voce, genere, suo in trovate:
            if suo is None:
                # Senza il suo numero (o con un numero già preso): il primo libero.
                libero += 1
                while libero in numeri:
                    libero += 1
                numeri.add(libero)
            aperta, manomessa = _zona(voce, genere)
            if manomessa:
                manomissioni.append(True)
            gruppo = voce.get("groupId")
            sua = f"{ident}:{gruppo}" if coi_gruppi and gruppo not in (None, "") else ident
            zone.append(
                Zona(
                    id=ident_zona,
                    numero=base + suo if suo is not None else libero,
                    nome=str(voce.get("deviceName") or voce.get("name") or "").strip(),
                    aperta=aperta,
                    esclusa=_esclusa(voce),
                    sabotaggio=manomessa,
                    aree=(sua,) if sua in dei_gruppi else (),
                )
            )
    guasti: dict[str, bool] = {}
    if manomissioni:
        guasti["sabotaggio"] = any(manomissioni)
    if correnti:
        guasti["rete"] = not all(correnti)
    primo = hub[0][1] if hub else {}
    return Quadro(
        aree=tuple(aree),
        zone=tuple(zone),
        modello=_modello(primo.get("hubSubtype")),
        firmware=str(_tra(primo.get("firmware")).get("version") or "").strip(),
        guasti=guasti,
    )


def _voce(ident: str) -> str:
    """Un identificativo dentro un indirizzo."""
    return quote(ident, safe="")


class Ajax(Marca):
    CHIAVE = "ajax"
    NOME = "Ajax"
    CAMPI = (
        Campo(CONF_CHIAVE_API, genere="segreto", credenziale=True),
        Campo(CONF_UTENTE),
        Campo(CONF_PASSWORD, genere="segreto", credenziale=True),
    )
    INTERVALLO = 30
    ESCLUDE_ZONE = False
    VUOLE_CODICE = False
    COME = "cloud_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        self._chiave_api = str(self.dati.get(CONF_CHIAVE_API) or "").strip()
        self._utente = str(self.dati.get(CONF_UTENTE) or "").strip()
        self._impronta = impronta(str(self.dati.get(CONF_PASSWORD) or ""))
        self._ultimo: Quadro | None = None
        # Gli hub che all'ultima lettura avevano la notte accesa.
        self._di_notte: dict[str, bool] = {}
        # In un giro di comandi: la notte già accesa o spenta, e gli hub che
        # non hanno mostrato in tempo un comando (non li si aspetta due volte).
        self._gia_dette: set[tuple[str, str]] = set()
        self._lenti: set[str] = set()

    @classmethod
    def identita(cls, dati: Mapping[str, Any]) -> str:
        """Una voce è un account: i suoi hub ci stanno tutti dentro."""
        return str(dati.get(CONF_UTENTE, "")).strip().lower()

    # --- Il filo -------------------------------------------------------------

    def _sessione(self) -> _Sessione:
        return _SESSIONI.setdefault((CLOUD, self._chiave_api, self._utente.lower(), self._impronta), _Sessione())

    async def _chiedi(self, metodo: str, percorso: str, corpo: dict | None = None, *, gettone: str = ""):
        """Una richiesta. Torna (codice HTTP, risposta già letta, o niente)."""
        testate = {"Content-Type": "application/json", "X-Api-Key": self._chiave_api}
        if gettone:
            testate["X-Session-Token"] = gettone
        try:
            async with self.sessione.request(
                metodo,
                f"{CLOUD}/{percorso}",
                json=corpo,
                headers=testate,
                timeout=aiohttp.ClientTimeout(total=TEMPO_MASSIMO),
            ) as risposta:
                testo = await risposta.text(errors="replace")
                stato = risposta.status
        except (aiohttp.ClientError, TimeoutError, OSError) as err:
            raise ErroreConnessione(f"il cloud Ajax non risponde: {str(err) or type(err).__name__}") from err
        try:
            return stato, json.loads(testo) if testo.strip() else None
        except ValueError:
            return stato, None

    def _tieni(self, dati: Any, *, anche_utente: bool) -> bool:
        """Mette da parte i gettoni di una risposta; falso se non ci sono."""
        gettone = str(_tra(dati).get("sessionToken") or "")
        utente = str(_tra(dati).get("userId") or "")
        if not gettone or (anche_utente and not utente):
            return False
        sessione = self._sessione()
        sessione.gettone = gettone
        # Se al rinnovo non ne arriva uno nuovo si tiene quello che c'è.
        sessione.rinnovo = str(_tra(dati).get("refreshToken") or "") or sessione.rinnovo
        sessione.utente = utente or sessione.utente
        sessione.presa = time.monotonic()
        return True

    async def _entra(self) -> None:
        """L'accesso con e-mail e password. Un no non si riprova: troppi no e
        Ajax blocca l'account."""
        sessione = self._sessione()
        sessione.gettone = sessione.rinnovo = ""
        stato, dati = await self._chiedi("POST", "login", {"login": self._utente, "passwordHash": self._impronta})
        detto = _detto(dati)
        if stato == _FRENATA:
            raise ErroreOccupata("Ajax dice di rallentare (HTTP 429): troppi accessi")
        if stato == _BLOCCATO:
            raise ErroreAccesso("Ajax ha bloccato l'accesso di questo account (HTTP 423): troppi tentativi sbagliati")
        if stato in _RIFIUTI_DELL_ACCESSO:
            if "totp" in detto.lower():
                raise ErroreAccesso("l'account ha la verifica in due passaggi: da qui non ci si entra")
            if "not authorized" in detto.lower():
                raise ErroreAccesso("Ajax non riconosce la chiave API")
            raise ErroreAccesso(f"Ajax ha rifiutato l'accesso (HTTP {stato})" + (f": {detto}" if detto else ""))
        if stato != 200 or not self._tieni(dati, anche_utente=True):
            # Il cloud risponde 500 anche a certe chiavi API sbagliate: non si
            # distingue da un suo guasto, e un guasto non deve far richiedere le credenziali.
            raise ErroreConnessione(f"risposta inattesa all'accesso (HTTP {stato})")

    async def _rinnova(self) -> bool:
        """Un gettone nuovo senza rifare l'accesso. Falso se va rifatto."""
        sessione = self._sessione()
        if not sessione.rinnovo or not sessione.utente:
            return False
        stato, dati = await self._chiedi(
            "POST",
            "refresh",
            {"userId": sessione.utente, "refreshToken": sessione.rinnovo},
            gettone=sessione.gettone,
        )
        if stato == _FRENATA:
            raise ErroreOccupata("Ajax dice di rallentare (HTTP 429)")
        if stato >= 500:
            raise ErroreConnessione(f"il cloud Ajax non rinnova la sessione (HTTP {stato})")
        return stato == 200 and self._tieni(dati, anche_utente=False)

    async def _autorizzata(self, metodo: str, coda: str, corpo: dict | None = None):
        """Col gettone buono: lo prende se manca, lo rinnova se sta per
        scadere, e se il cloud non lo riconosce più lo riprende, una volta. Se
        il cloud dice di rallentare riprova, poco dopo."""
        sessione = self._sessione()
        vecchio = time.monotonic() - sessione.presa > DURATA_DEL_GETTONE - MARGINE_DEL_GETTONE
        if not sessione.gettone or (vecchio and not await self._rinnova()):
            await self._entra()
        ripreso = False
        frenate = 0
        while True:
            stato, dati = await self._chiedi(
                metodo, f"user/{_voce(sessione.utente)}/{coda}", corpo, gettone=sessione.gettone
            )
            if stato == 401 and not ripreso:
                ripreso = True
                if not await self._rinnova():
                    await self._entra()
                continue
            if stato == _FRENATA and frenate < RIPROVE_SE_FRENATA:
                frenate += 1
                await asyncio.sleep(ATTESA_SE_FRENATA)
                continue
            if stato == _FRENATA:
                raise ErroreOccupata("Ajax dice di rallentare (HTTP 429)")
            return stato, dati

    async def _dammi(self, coda: str) -> Any:
        """Una lettura: torna quello che il cloud ha risposto."""
        stato, dati = await self._autorizzata("GET", coda)
        if stato in (401, 403):
            raise ErroreAccesso(f"Ajax non lascia leggere a questo account (HTTP {stato})")
        if stato != 200 or dati is None:
            raise ErroreConnessione(f"risposta inattesa dal cloud Ajax (HTTP {stato})")
        return dati

    # --- Le letture ------------------------------------------------------------

    async def leggi(self) -> Quadro:
        self._gia_dette.clear()
        self._lenti.clear()
        try:
            elenco = _lista(await self._dammi("hubs"))
            # In ordine di identificativo: i numeri delle zone non cambiano da una lettura all'altra.
            ids = sorted({str(voce["hubId"]) for voce in elenco if isinstance(voce, Mapping) and voce.get("hubId")})
            hub: list[tuple[str, Mapping, list, list]] = []
            for ident in ids:
                dettagli = await self._dammi(f"hubs/{_voce(ident)}")
                if not isinstance(dettagli, Mapping):
                    raise ValueError("l'hub non è come me l'aspettavo")
                gruppi: list = []
                if dettagli.get("groupsEnabled"):
                    gruppi = _lista(await self._dammi(f"hubs/{_voce(ident)}/groups"))
                dispositivi = _lista(await self._dammi(f"hubs/{_voce(ident)}/devices?enrich=true"))
                hub.append((ident, dettagli, gruppi, dispositivi))
            quadro = _quadro(hub)
            self._di_notte = {ident: _spezza(dettagli.get("state"))[1] for ident, dettagli, _, _ in hub}
        except (KeyError, TypeError, ValueError, AttributeError) as err:
            raise ErroreConnessione(f"risposta che non capisco: {err}") from err
        self._ultimo = quadro
        return quadro

    async def _hub_adesso(self, hub: str) -> tuple[StatoArea, bool]:
        dettagli = await self._dammi(f"hubs/{_voce(hub)}")
        try:
            return _spezza(dettagli.get("state"))
        except (AttributeError, ValueError) as err:
            raise ErroreConnessione(f"risposta che non capisco: {err}") from err

    async def _gruppo_adesso(self, hub: str, gruppo: str) -> StatoArea:
        try:
            for voce in _lista(await self._dammi(f"hubs/{_voce(hub)}/groups")):
                if isinstance(voce, Mapping) and str(voce.get("id")) == gruppo:
                    return _spezza(voce.get("state"))[0]
        except ValueError as err:
            raise ErroreConnessione(f"risposta che non capisco: {err}") from err
        raise ErroreConnessione("il cloud Ajax non mostra più quel gruppo")

    # --- I comandi -------------------------------------------------------------

    def _dove(self, area: str) -> tuple[str, str | None]:
        """Di che hub è un'area, e di che gruppo (se è un gruppo)."""
        if self._ultimo is not None and self._ultimo.area(area) is None:
            raise ErroreComando("il cloud Ajax quest'area non la mostra")
        hub, _, gruppo = str(area).partition(":")
        return hub, gruppo or None

    async def _manda(self, hub: str, gruppo: str | None, comando: str) -> None:
        coda = f"hubs/{_voce(hub)}/commands/arming"
        if gruppo is not None:
            coda = f"hubs/{_voce(hub)}/groups/{_voce(gruppo)}/commands/arming"
        inserisce = comando in (_INSERISCI, _NOTTE_ACCESA)
        # Chi inserisce vuole sapere se c'è qualcosa di aperto; chi disinserisce no.
        stato, dati = await self._autorizzata("PUT", coda, {"command": comando, "ignoreProblems": not inserisce})
        if stato in _FATTO:
            return
        detto = _detto(dati)
        if stato == _NON_PRONTA and inserisce:
            raise ZoneAperte(messaggio=detto or "Ajax non inserisce: c'è qualcosa di aperto, o che non va")
        if stato == 401:
            raise ErroreAccesso("Ajax non riconosce più la sessione")
        if stato >= 500:
            raise ErroreConnessione(f"il cloud Ajax non ha eseguito il comando (HTTP {stato})")
        raise ErroreComando(f"HTTP {stato}" + (f": {detto}" if detto else ""))

    async def _aspetta(self, hub: str, fatto: Callable[[], Awaitable[bool]]) -> bool:
        """Dopo un comando accettato: guarda se il cloud lo mostra, per un po'.
        Il comando è già passato: se non si vede in tempo lo dirà la lettura dopo."""
        if hub in self._lenti:
            return False
        for _ in range(CONTROLLI_DOPO_COMANDO):
            await asyncio.sleep(ATTESA_DOPO_COMANDO)
            try:
                if await fatto():
                    return True
            except ErroreCentrale:
                break
        self._lenti.add(hub)
        return False

    async def _la_notte(self, hub: str, accesa: bool) -> None:
        """La modalità notte è dell'hub: in un giro di comandi la si dice una volta sola."""
        comando, contrario = (_NOTTE_ACCESA, _NOTTE_SPENTA) if accesa else (_NOTTE_SPENTA, _NOTTE_ACCESA)
        if (hub, comando) in self._gia_dette:
            return
        await self._manda(hub, None, comando)
        self._gia_dette.discard((hub, contrario))
        self._gia_dette.add((hub, comando))

        async def si_vede() -> bool:
            return (await self._hub_adesso(hub))[1] is accesa

        await self._aspetta(hub, si_vede)

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        hub, gruppo = self._dove(area)
        vista = self._ultimo.area(area) if self._ultimo else None
        if modo not in (vista.modi if vista else MODI):
            raise ErroreComando(f"quest'area non ha l'inserimento «{modo}»")
        if modo == "notte":
            await self._la_notte(hub, True)
            return
        await self._manda(hub, gruppo, _INSERISCI)

        async def inserita() -> bool:
            if gruppo is None:
                return (await self._hub_adesso(hub))[0] is StatoArea.FUORI
            return await self._gruppo_adesso(hub, gruppo) is StatoArea.FUORI

        await self._aspetta(hub, inserita)

    async def disinserisci(self, area: str, codice: str | None) -> None:
        hub, gruppo = self._dove(area)
        await self._manda(hub, gruppo, _DISINSERISCI)
        if gruppo is not None:

            async def spento() -> bool:
                return await self._gruppo_adesso(hub, gruppo) is StatoArea.DISINSERITA

            await self._aspetta(hub, spento)
            # Il gruppo è disinserito, ma con la notte accesa resterebbe «notte».
            if self._di_notte.get(hub):
                await self._la_notte(hub, False)
            return
        visto: list[tuple[StatoArea, bool]] = []

        async def spenta() -> bool:
            visto[:] = [await self._hub_adesso(hub)]
            return visto[0] == (StatoArea.DISINSERITA, False)

        if not await self._aspetta(hub, spenta) and visto and visto[0] == (StatoArea.DISINSERITA, True):
            # `DISARM` di solito spegne anche la notte. Se il cloud mostra
            # ancora «disinserito, notte accesa», la si spegne col suo comando;
            # se era solo in ritardo a mostrarlo, è un comando in più che non cambia niente.
            with contextlib.suppress(ErroreComando):
                await self._manda(hub, None, _NOTTE_SPENTA)
