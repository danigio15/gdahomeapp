"""El.Mo., dal cloud: l'API di e-Connect, e la stessa sul cloud Metronet di IESS.

Qui non c'è rete di casa: la centrale parla col cloud del produttore, e noi
con quello, da internet. Non è un'API pubblicata dal produttore: è quella che
usano le sue pagine web, e può cambiare senza avviso.

Si entra in due tempi, come fa il riferimento:

 - `GET <cloud>/api/login` con `username`, `password` e `domain` dà la sessione
   (`SessionId`), i dati della centrale (`Panel`) e, se l'impianto sta su un
   altro indirizzo, dove andare (`Redirect`, `RedirectTo`): lì si rientra;
 - `POST <pagina>/<dominio>` col modulo della pagina d'accesso dà la pagina di
   stato, e dentro (`var sessionId = '…'`) la sessione che vale davvero: quella
   dell'API da sola il cloud non la registra.

Poi è tutto `POST <cloud>/api/…` con `sessionId` nel modulo:

 - `strings` dà i nomi (`Class` 9 i settori, 10 gli ingressi; `Index`,
   `Description`);
 - `areas` dà i settori (`Element` il numero, `Active` inserito, `InUse`);
 - `inputs` dà gli ingressi (`Alarm` aperto, `Excluded` escluso, `InUse`);
 - `statusadv` dà le anomalie (`PanelAnomalies`);
 - `panel/syncLogin` con `userId` e `password` (il codice utente) prende la
   centrale per sé: senza non comanda. `panel/syncSendCommand` con
   `CommandType` (1 attiva, 2 disattiva), `ElementsClass` (9 settore) ed
   `ElementsIndexes` (il numero) inserisce e disinserisce.
   `panel/syncLogout` la lascia libera.

Un settore è inserito o no: qui ogni settore è un'area che sa solo «fuori».
Casa e notte quest'API non le conosce: si inseriscono i settori che servono.

La centrale presa per sé si tiene per i comandi di una stessa richiesta
(inserire tre settori è un solo accesso, non tre) e si lascia alla lettura
che la segue, o subito se un comando va male.

Perché un comando è stato rifiutato il cloud non lo dice (`Successful` falso e
basta). Dopo un no si rilegge: se il settore è già come lo si voleva non è un
no; se c'è un ingresso aperto, «zone aperte» è dedotto da lì.

Escludere una zona da qui non si fa. Il comando ci sarebbe (lo stesso, con
`ElementsClass` 10: 2 esclude, 1 riprende), ma quest'API non dice di che
settore è un ingresso: «escludi le aperte e inserisci questo settore»
escluderebbe anche quelle degli altri, e un sensore escluso per sbaglio è il
guasto peggiore che un antifurto possa avere.

Indirizzi, campi e codici dei comandi sono quelli di `econnect-python` e di
`ha-econnect-alarm` di Emanuele Palazzetti (BSD-3-Clause), letti come
riferimento: vedi `LICENZE-DI-RIFERIMENTO.txt`. Provata contro un cloud finto,
non ancora su un impianto vero.
"""

from __future__ import annotations

import asyncio
import json
import re
from typing import Any
from urllib.parse import quote

import aiohttp

from ..const import CONF_CODICE
from ..modello import (
    Area,
    Campo,
    ErroreAccesso,
    ErroreCentrale,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    Marca,
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

CONF_UTENTE = "utente"
CONF_PASSWORD = "password"
CONF_DOMINIO = "dominio"
CONF_METRONET = "metronet"

# I due cloud che parlano quest'API: dove risponde l'API e dove sta la pagina
# d'accesso. Le prove li puntano a un cloud finto.
ECONNECT = "https://connect.elmospa.com"
ECONNECT_PAGINA = "https://webservice.elmospa.com"
METRONET = "https://metronet.iessonline.com"
METRONET_PAGINA = "https://metronet.iessonline.com"

# Il dominio di chi entra dalla pagina principale, senza quello dell'installatore.
DOMINIO_DI_SERIE = "default"

TEMPO_MASSIMO = 20
# Un'altra app tiene la centrale (403 a `syncLogin`): si riprova, poco dopo, per un po'.
RIPROVE_SE_OCCUPATA = 3
ATTESA_SE_OCCUPATA = 2.0
# Quante letture di fila si regge lo stato di prima quando il cloud non ne ha
# uno (centrale non collegata, stato azzerato), prima di dirla irraggiungibile.
LETTURE_A_VUOTO = 3

# `Class` dei nomi; quella dei settori è anche l'`ElementsClass` dei comandi.
_SETTORI, _INGRESSI = 9, 10
# `CommandType`: attivare un settore è inserirlo.
_ATTIVA, _DISATTIVA = 1, 2
# Le centrali che non vogliono il numero dell'utente lo vogliono a 1.
_UTENTE_DI_SERIE = "1"
_CIFRE_DEL_CODICE = 6
# L'`Id` più alto dei settori quando il cloud ha perso lo stato e lo dà vuoto.
_STATO_AZZERATO = 1
_NON_COLLEGATA = "Centrale non connessa"
_NON_AUTENTICATA = "not authenticated"

_SESSIONE_NELLA_PAGINA = re.compile(r"var\s+sessionId\s*=\s*'([^']+)'")

# Le voci di `PanelAnomalies` che fanno ognuno dei guasti del linguaggio comune.
_GUASTI = {
    "sabotaggio": ("PanelTamper", "DeviceTamper"),
    "rete": ("PanelNoPower", "DeviceNoPower"),
    "batteria": ("PanelLowBattery", "DeviceLowBattery", "InputLowBattery"),
    "guasto": ("InputFailure", "DeviceFailure"),
}


class _SenzaStato(ErroreConnessione):
    """Il cloud risponde, ma adesso lo stato della centrale non ce l'ha."""


class _Rifiutato(ErroreComando):
    """Il comando è arrivato e la centrale ha detto di no, senza dire perché."""


def _motivo(err: Exception) -> str:
    """L'errore detto in breve, senza l'indirizzo chiamato: dentro ci sono le credenziali."""
    if isinstance(err, aiohttp.ClientResponseError):
        return f"{type(err).__name__} (HTTP {err.status})"
    return str(err) or type(err).__name__


def _cloud(metronet: bool) -> tuple[str, str]:
    """(API, pagina d'accesso) del cloud scelto, letti adesso."""
    api, pagina = (METRONET, METRONET_PAGINA) if metronet else (ECONNECT, ECONNECT_PAGINA)
    return api.rstrip("/"), pagina.rstrip("/")


def _altrove(da: str, a: Any) -> str:
    """L'indirizzo a cui il cloud rimanda. Mai da cifrato a in chiaro: ci vanno le credenziali."""
    a = str(a or "").strip().rstrip("/")
    if not a.startswith(("https://", "http://")) or (da.startswith("https://") and not a.startswith("https://")):
        raise ErroreConnessione("il cloud rimanda a un indirizzo che non va bene")
    return a


def _sessione_della_pagina(pagina: str) -> str:
    """La sessione scritta nella pagina di stato, o "" se non c'è."""
    trovata = _SESSIONE_NELLA_PAGINA.search(pagina)
    return trovata.group(1) if trovata else ""


def _utente_e_codice(codice: str | None, senza_utente: bool) -> tuple[str, str]:
    """(`userId`, `password`) di `syncLogin`. Le centrali che vogliono il numero
    dell'utente lo prendono scritto davanti al codice: le ultime sei cifre sono
    il codice, quelle prima l'utente."""
    codice = str(codice or "").strip()
    if not codice:
        raise ErroreCodice("manca il codice")
    if senza_utente or len(codice) <= _CIFRE_DEL_CODICE:
        return _UTENTE_DI_SERIE, codice
    utente, parola = codice[:-_CIFRE_DEL_CODICE], codice[-_CIFRE_DEL_CODICE:]
    if not (utente.isdigit() and parola.isdigit()):
        raise ErroreCodice("utente e codice devono essere numeri, scritti di fila")
    return utente, parola


def _esito(testo: str) -> tuple[bool, str]:
    """(riuscito, quello che il cloud aggiunge) di un comando: `[{"Successful": …}]`."""
    try:
        voce = json.loads(testo)[0]
        return bool(voce["Successful"]), "; ".join(str(m) for m in voce.get("ErrorMessages") or [])
    except (ValueError, LookupError, TypeError, AttributeError) as err:
        raise ErroreConnessione("risposta che non capisco al comando") from err


def _numero(ident: str) -> int:
    try:
        return int(ident)
    except (TypeError, ValueError) as err:
        raise ErroreComando(f"«{ident}» non è un numero della centrale") from err


class Elmo(Marca):
    CHIAVE = "elmo"
    NOME = "El.Mo."
    CAMPI = (
        Campo(CONF_UTENTE, credenziale=True),
        Campo(CONF_PASSWORD, genere="segreto", credenziale=True),
        Campo(CONF_DOMINIO, predefinito=DOMINIO_DI_SERIE),
        Campo(CONF_METRONET, genere="si_no", predefinito=False),
        # Serve solo per comandare: senza, Home Assistant lo chiede ogni volta.
        Campo(CONF_CODICE, genere="segreto", obbligatorio=False, credenziale=True),
    )
    # È il cloud di un altro: non lo si interroga più spesso di così, di serie.
    INTERVALLO = 15
    COME = "cloud_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        self._metronet = bool(self.dati.get(CONF_METRONET))
        self._dominio = str(self.dati.get(CONF_DOMINIO) or "").strip() or DOMINIO_DI_SERIE
        # L'API a cui si parla in questa sessione: cambia se il cloud rimanda altrove.
        self._api = ""
        self._sessione_id = ""
        self._pannello: dict[str, Any] = {}
        self._nomi: dict[int, dict[int, str]] | None = None
        # Il codice con cui la centrale è presa per noi, o "" se non lo è.
        self._lucchetto = ""
        self._ultimo: Quadro | None = None
        self._a_vuoto = 0

    @classmethod
    def identita(cls, dati) -> str:
        """Lo stesso impianto è lo stesso utente, nello stesso dominio, sullo stesso cloud."""
        cloud = "metronet" if dati.get(CONF_METRONET) else "econnect"
        dominio = str(dati.get(CONF_DOMINIO) or "").strip() or DOMINIO_DI_SERIE
        return f"{cloud}:{dominio}:{str(dati.get(CONF_UTENTE) or '').strip()}".lower()

    # --- Il filo -------------------------------------------------------------

    async def _richiesta(
        self,
        metodo: str,
        indirizzo: str,
        *,
        parametri: dict[str, str] | None = None,
        campi: dict[str, str] | None = None,
        sessione: aiohttp.ClientSession | None = None,
    ) -> tuple[int, str]:
        """Una richiesta. Torna (codice HTTP, testo). L'API non rimanda mai in
        giro: solo la pagina d'accesso, che ha la sua sessione, segue i rimandi."""
        try:
            async with (sessione or self.sessione).request(
                metodo,
                indirizzo,
                params=parametri,
                data=campi,
                allow_redirects=sessione is not None,
                timeout=aiohttp.ClientTimeout(total=TEMPO_MASSIMO),
            ) as risposta:
                return risposta.status, await risposta.text(errors="replace")
        except (aiohttp.ClientError, TimeoutError, OSError, ValueError) as err:
            raise ErroreConnessione(_motivo(err)) from err

    async def _accesso(self, api: str, credenziali: dict[str, str]) -> dict:
        stato, testo = await self._richiesta("GET", f"{api}/api/login", parametri=credenziali)
        if stato in (401, 403):
            raise ErroreAccesso("il cloud ha rifiutato utente e password (o il dominio non è quello)")
        try:
            dati = json.loads(testo) if stato == 200 else None
        except ValueError:
            dati = None
        if not isinstance(dati, dict):
            raise ErroreConnessione(f"risposta inattesa all'accesso (HTTP {stato})")
        return dati

    async def _entra(self) -> None:
        """Prende una sessione: dall'API, da dove l'API rimanda, e dalla pagina."""
        api, pagina = _cloud(self._metronet)
        utente, password = str(self.dati.get(CONF_UTENTE) or ""), str(self.dati.get(CONF_PASSWORD) or "")
        credenziali = {"username": utente, "password": password, "domain": self._dominio}
        dati = await self._accesso(api, credenziali)
        pannello = dati.get("Panel")
        if dati.get("Redirect"):
            api = _altrove(api, dati.get("RedirectTo"))
            dati = await self._accesso(api, credenziali)
            pannello = dati.get("Panel") or pannello
        if not dati.get("SessionId"):
            raise ErroreConnessione("il cloud non ha dato una sessione")

        # La pagina d'accesso, come da un browser: con i suoi biscotti, che poi si buttano.
        modulo = {
            "IsDisableAccountCreation": "True",
            "IsAllowThemeChange": "True",
            "UserName": utente,
            "Password": password,
            "RememberMe": "false",
        }
        dominio = "" if self._dominio == DOMINIO_DI_SERIE else quote(self._dominio, safe="")
        async with aiohttp.ClientSession() as privata:
            stato, testo = await self._richiesta("POST", f"{pagina}/{dominio}", campi=modulo, sessione=privata)
        sessione_id = _sessione_della_pagina(testo) if stato == 200 else ""
        if not sessione_id:
            raise ErroreConnessione(f"nella pagina d'accesso non trovo la sessione (HTTP {stato})")

        self._api, self._sessione_id = api, sessione_id
        self._pannello = pannello if isinstance(pannello, dict) else {}
        self._lucchetto = ""
        # I nomi si rileggono a ogni accesso: possono essere cambiati.
        self._nomi = None

    def _scorda(self) -> None:
        """La sessione non vale più, e con lei la centrale presa per noi."""
        self._sessione_id = ""
        self._lucchetto = ""

    async def _chiama(self, percorso: str, campi: dict[str, str] | None = None) -> tuple[int, str]:
        if not self._sessione_id:
            await self._entra()
        return await self._richiesta(
            "POST", f"{self._api}/api/{percorso}", campi={**(campi or {}), "sessionId": self._sessione_id}
        )

    async def _interroga(self, percorso: str) -> Any:
        """Una lettura. Se la sessione è scaduta si rientra, una volta."""
        rientrata = False
        while True:
            stato, testo = await self._chiama(percorso)
            scaduta = stato == 401 or (stato == 403 and _NON_AUTENTICATA in testo.lower())
            if not scaduta or rientrata:
                break
            rientrata = True
            self._scorda()
        if scaduta:
            raise ErroreConnessione("il cloud non riconosce la sessione appena presa")
        if stato == 403 and _NON_COLLEGATA in testo:
            raise _SenzaStato("la centrale non è collegata al cloud")
        if stato != 200:
            raise ErroreConnessione(f"risposta inattesa a «{percorso}» (HTTP {stato})")
        try:
            return json.loads(testo)
        except ValueError as err:
            raise ErroreConnessione(f"risposta che non capisco a «{percorso}»") from err

    async def chiudi(self) -> None:
        await self._lascia_lucchetto()
        self._scorda()
        self._nomi = None

    # --- Le letture ------------------------------------------------------------

    async def leggi(self) -> Quadro:
        # I comandi di prima sono finiti: la centrale torna di tutti.
        await self._lascia_lucchetto()
        try:
            quadro = await self._leggi_tutto()
        except _SenzaStato as err:
            # Capita per poco, e non è «tutto spento»: si tiene lo stato di prima.
            self._a_vuoto += 1
            if self._ultimo is None or self._a_vuoto > LETTURE_A_VUOTO:
                raise ErroreConnessione(str(err)) from err
            return self._ultimo
        self._a_vuoto = 0
        self._ultimo = quadro
        return quadro

    async def _leggi_tutto(self) -> Quadro:
        if not self._sessione_id:
            await self._entra()
        nomi = self._nomi
        voci = await self._interroga("strings") if nomi is None else []
        settori = await self._interroga("areas")
        ingressi = await self._interroga("inputs")
        anomalie = await self._interroga("statusadv")
        try:
            if nomi is None:
                nomi = _nomi(voci)
            azzerato = max((int(voce["Id"]) for voce in settori), default=0) == _STATO_AZZERATO
            quadro = _quadro(settori, ingressi, nomi, anomalie, self._pannello)
        except (LookupError, TypeError, ValueError, AttributeError) as err:
            raise ErroreConnessione(f"risposta che non capisco: {err!r}") from err
        if azzerato:
            raise _SenzaStato("il cloud ha perso lo stato della centrale")
        self._nomi = nomi
        return quadro

    async def _stato_adesso(self, numero: int) -> StatoArea | None:
        """Come sta quel settore adesso; None se non si riesce a saperlo."""
        try:
            for voce in await self._interroga("areas"):
                if voce["InUse"] and int(voce["Element"]) == numero:
                    return _stato(voce)
        except (ErroreCentrale, LookupError, TypeError, ValueError, AttributeError):
            pass
        return None

    async def _zone_aperte(self) -> list[str]:
        """Gli ingressi aperti e non esclusi, adesso; nessuno se non si riesce a saperlo."""
        try:
            return [
                str(int(voce["Element"]))
                for voce in await self._interroga("inputs")
                if voce["InUse"] and voce.get("Alarm") and not voce.get("Excluded")
            ]
        except (ErroreCentrale, LookupError, TypeError, ValueError, AttributeError):
            return []

    # --- I comandi -------------------------------------------------------------

    async def _prendi_lucchetto(self, codice: str | None) -> None:
        """Prende la centrale per sé col codice: senza, il cloud non comanda."""
        if not self._sessione_id:
            await self._entra()
        codice = str(codice or "").strip()
        if self._lucchetto and self._lucchetto == codice:
            return
        await self._lascia_lucchetto()
        utente, parola = _utente_e_codice(codice, bool(self._pannello.get("LoginWithoutUserID", True)))
        rientrata = False
        occupata = 0
        while True:
            stato, testo = await self._chiama("panel/syncLogin", {"userId": utente, "password": parola})
            if stato == 401 and not rientrata:
                rientrata = True
                self._scorda()
                continue
            if stato == 403 and _NON_COLLEGATA in testo:
                raise ErroreConnessione("la centrale non è collegata al cloud")
            if stato == 403 and occupata < RIPROVE_SE_OCCUPATA:
                occupata += 1
                await asyncio.sleep(ATTESA_SE_OCCUPATA)
                continue
            break
        if stato == 403:
            raise ErroreOccupata("la centrale è occupata: un'altra app la sta usando")
        if stato != 200:
            raise ErroreConnessione(f"risposta inattesa alla richiesta della centrale (HTTP {stato})")
        riuscito, _ = _esito(testo)
        if not riuscito:
            raise ErroreCodice("la centrale ha rifiutato il codice")
        self._lucchetto = codice

    async def _lascia_lucchetto(self) -> None:
        """Lascia la centrale libera per le altre app. Non alza mai: se la
        richiesta non arriva ci si riprova alla prossima lettura."""
        if not self._lucchetto:
            return
        if self._sessione_id:
            try:
                stato, _ = await self._chiama("panel/syncLogout")
            except ErroreCentrale:
                return
            if stato >= 500:
                return
        self._lucchetto = ""

    async def _comando(self, codice: str | None, tipo: int, numero: int) -> None:
        """Un comando a un settore, con la centrale presa per noi. Se va bene la
        si tiene (ne possono seguire altri: la lascia la lettura dopo); se no
        la si lascia subito."""
        campi = {"CommandType": str(tipo), "ElementsClass": str(_SETTORI), "ElementsIndexes": str(numero)}
        try:
            await self._prendi_lucchetto(codice)
            stato, testo = await self._chiama("panel/syncSendCommand", campi)
            if stato == 401:
                # La sessione è scaduta tra una cosa e l'altra: si rifà tutto, una volta.
                self._scorda()
                await self._prendi_lucchetto(codice)
                stato, testo = await self._chiama("panel/syncSendCommand", campi)
            if stato == 403:
                raise ErroreOccupata("la centrale non è più nostra: un'altra app l'ha presa")
            if stato != 200:
                raise ErroreConnessione(f"risposta inattesa al comando (HTTP {stato})")
            riuscito, detto = _esito(testo)
            if not riuscito:
                raise _Rifiutato(detto or "la centrale ha detto di no")
        except ErroreCentrale:
            await self._lascia_lucchetto()
            raise

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        if modo != "fuori":
            raise ErroreComando(f"un settore si inserisce o no: «{modo}» qui non c'è")
        numero = _numero(area)
        try:
            await self._comando(codice, _ATTIVA, numero)
        except _Rifiutato as no:
            # Il perché il cloud non lo dice. Se è già inserito non è un no; se
            # c'è qualcosa di aperto, è quello.
            if await self._stato_adesso(numero) is StatoArea.FUORI:
                return
            aperte = await self._zone_aperte()
            if aperte:
                raise ZoneAperte(aperte) from no
            raise

    async def disinserisci(self, area: str, codice: str | None) -> None:
        numero = _numero(area)
        try:
            await self._comando(codice, _DISATTIVA, numero)
        except _Rifiutato:
            # Disinserire quello che è già disinserito non è un no.
            if await self._stato_adesso(numero) is not StatoArea.DISINSERITA:
                raise


def _nomi(voci: list) -> dict[int, dict[int, str]]:
    """I nomi, per classe e per indice."""
    nomi: dict[int, dict[int, str]] = {}
    for voce in voci:
        nomi.setdefault(int(voce["Class"]), {})[int(voce["Index"])] = str(voce.get("Description") or "").strip()
    return nomi


def _guasti(anomalie: Any) -> dict[str, bool]:
    """Solo i guasti di cui il cloud dà almeno una voce."""
    voci = anomalie.get("PanelAnomalies") if isinstance(anomalie, dict) else None
    if not isinstance(voci, dict):
        return {}
    return {
        guasto: any(bool(voci.get(chiave)) for chiave in chiavi)
        for guasto, chiavi in _GUASTI.items()
        if any(chiave in voci for chiave in chiavi)
    }


def _stato(settore: dict) -> StatoArea:
    if settore.get("Active"):
        return StatoArea.FUORI
    # Il riferimento non lo guarda; il nome dice inserito in parte.
    if settore.get("ActivePartial"):
        return StatoArea.PARZIALE
    return StatoArea.DISINSERITA


def _quadro(settori: list, ingressi: list, nomi: dict[int, dict[int, str]], anomalie: Any, pannello: dict) -> Quadro:
    aree = []
    for voce in settori:
        if not voce["InUse"]:
            continue
        aree.append(
            Area(
                id=str(int(voce["Element"])),
                nome=nomi.get(_SETTORI, {}).get(int(voce["Index"]), ""),
                stato=_stato(voce),
                modi=("fuori",),
            )
        )
    zone = []
    for voce in ingressi:
        if not voce["InUse"]:
            continue
        numero = int(voce["Element"])
        zone.append(
            Zona(
                id=str(numero),
                numero=numero,
                nome=nomi.get(_INGRESSI, {}).get(int(voce["Index"]), ""),
                aperta=bool(voce.get("Alarm")),
                esclusa=bool(voce["Excluded"]) if "Excluded" in voce else None,
            )
        )
    # «Modello versione», come lo scrive il cloud: la versione è quello che resta.
    modello = str(pannello.get("Model") or "").strip()
    descrizione = str(pannello.get("Description") or "").strip()
    firmware = descrizione[len(modello) :].strip() if modello and descrizione.startswith(modello) else ""
    return Quadro(
        aree=tuple(aree),
        zone=tuple(zone),
        modello=modello or descrizione,
        firmware=firmware,
        guasti=_guasti(anomalie),
    )
