"""Hikvision della famiglia AX, in rete di casa: l'interfaccia ISAPI della centrale.

Le centrali che parlano così sono quelle che si configurano dalla loro pagina
web e dall'app del costruttore: AX PRO (DS-PWA64, DS-PWA96, senza fili), AX Hub
(DS-PWA32, la prima della famiglia) e AX Hybrid PRO (DS-PHA, con le zone
filate insieme a quelle senza fili). Cambia il modo di chiedere l'impronta
della password, che qui si segue com'è chiesto, e nelle ibride le zone filate
non hanno il magnete: sono aperte quando la centrale le dà «trigger».

La centrale risponde in HTTP sulla porta della sua pagina web (in HTTPS se la
porta è la 443: il certificato è il suo, fatto in casa, e non si controlla).
Si entra con un utente e la sua password, e la password non viaggia mai in
chiaro:

 - `GET /ISAPI/Security/sessionLogin/capabilities?username=…` dà, in XML, una
   sessione (`sessionID`), una sfida (`challenge`), i sali (`salt`, `salt2`),
   quante volte ripetere l'impronta (`iterations`) e in che modo
   (`isIrreversible`, `sessionIDVersion`);
 - `POST /ISAPI/Security/sessionLogin?timeStamp=…` con l'impronta SHA-256
   della password mescolata a sale e sfida apre la sessione: la centrale dà
   un biscotto, che ogni richiesta dopo si porta dietro. Quando scade risponde
   401, e si rientra una volta;
 - `GET /ISAPI/SecurityCP/status/subSystems?format=json`: le aree (`SubSys`),
   ognuna con `arming` (`disarm`, `away`, `stay`, `arming`) e `alarm`;
 - `GET /ISAPI/SecurityCP/status/zones?format=json`: le zone (`Zone`), con
   `status`, `magnetOpenStatus`, `bypassed`, `alarm`, `tamperEvident` e le
   aree di cui fanno parte;
 - `PUT /ISAPI/SecurityCP/control/arm/<area>?ways=away` (o `stay`) inserisce,
   `PUT …/control/disarm/<area>` disinserisce;
 - `PUT …/control/bypass/<zona>` esclude una zona, `…/Recoverbypass/<zona>`
   la riprende.

Le parole: «away» è l'inserimento totale, cioè «fuori»; «stay» è quello di chi
resta in casa. Un terzo parziale questa centrale non ce l'ha, quindi «notte»
qui non c'è.

Ogni richiesta dice anche a che titolo si entra (`X-Userlevel: 1`, cioè
amministratore o operatore, non installatore): le versioni nuove lo vogliono,
le vecchie lo lasciano cadere.

Si comanda con l'utente della configurazione, come fa l'app: per questo
`VUOLE_CODICE` è False e Home Assistant non chiede un codice. Conviene un
utente fatto apposta, con il permesso di inserire e disinserire: la centrale
blocca per un po' l'utente dopo qualche password sbagliata, e l'utente
installatore non può inserire.

Le zone aperte: la centrale non ha una parola sola per dire «non pronta». Se
al comando dice di no e quell'area ha zone aperte non escluse, il no è quello.

Gli indirizzi, il modo di calcolare l'impronta della password e i comandi sono
quelli della libreria `hikaxpro` (MIT), letta come riferimento: vedi
`LICENZE-DI-RIFERIMENTO.txt`. Provata contro una centrale finta, non ancora su
una vera.
"""

from __future__ import annotations

import contextlib
import hashlib
import json
import time
from typing import Any
from urllib.parse import quote
from xml.etree import ElementTree
from xml.sax.saxutils import escape

import aiohttp

from ..modello import (
    Area,
    Campo,
    ErroreAccesso,
    ErroreComando,
    ErroreConnessione,
    Marca,
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

CONF_UTENTE = "utente"
CONF_PASSWORD = "password"

PORTA = 80
PORTA_CIFRATA = 443
TEMPO_MASSIMO = 20
# A che titolo si entra: 0 è l'installatore, 1 l'amministratore o l'operatore.
TITOLO = "1"

_STATO = {
    "disarm": StatoArea.DISINSERITA,
    "away": StatoArea.FUORI,
    "stay": StatoArea.CASA,
    "arming": StatoArea.IN_USCITA,
}
_VIA_DEL_MODO = {"fuori": "away", "casa": "stay"}
MODI = tuple(_VIA_DEL_MODO)


def _sha(testo: str) -> str:
    return hashlib.sha256(testo.encode("utf-8")).hexdigest()


def impronta(utente: str, password: str, sfida: dict[str, Any]) -> str:
    """La password come la vuole la centrale: mai in chiaro, mescolata alla sfida."""
    giri = int(sfida.get("iterations") or 0)
    domanda = str(sfida.get("challenge") or "")
    if sfida.get("isIrreversible"):
        esito = _sha(f"{utente}{sfida.get('salt') or ''}{password}")
        if str(sfida.get("sessionIDVersion") or "") != "2":
            esito = _sha(f"{utente}{sfida.get('salt2') or ''}{esito}")
        esito = _sha(f"{esito}{domanda}")
        for _ in range(2, giri):
            esito = _sha(esito)
        return esito
    esito = f"{_sha(password)}{domanda}"
    for _ in range(1, giri):
        esito = _sha(esito)
    return esito


def _voci(xml: str) -> dict[str, str]:
    """Le voci di primo livello di una risposta XML, senza lo spazio dei nomi."""
    try:
        radice = ElementTree.fromstring(xml)
    except ElementTree.ParseError as err:
        raise ErroreConnessione(f"risposta che non capisco: {err}") from err
    return {figlio.tag.rpartition("}")[2]: (figlio.text or "").strip() for figlio in radice}


class Hikvision(Marca):
    CHIAVE = "hikvision"
    NOME = "Hikvision"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        Campo(CONF_UTENTE, credenziale=True),
        Campo(CONF_PASSWORD, genere="segreto", credenziale=True),
    )
    INTERVALLO = 10
    ESCLUDE_ZONE = True
    # Comanda l'utente della configurazione, come nell'app.
    VUOLE_CODICE = False
    COME = "local_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        porta = int(self.dati.get("port") or PORTA)
        self._cifrata = porta == PORTA_CIFRATA
        self._base = f"{'https' if self._cifrata else 'http'}://{self.dati['host']}:{porta}"
        self._utente = str(self.dati.get(CONF_UTENTE) or "").strip()
        self._password = str(self.dati.get(CONF_PASSWORD) or "")
        # Il biscotto lo si tiene a mano: il barattolo di aiohttp quelli di un
        # indirizzo numerico li butta.
        self._biscotto = ""
        self._modello: str | None = None
        self._firmware = ""
        self._ultimo: Quadro | None = None

    # --- Il filo -------------------------------------------------------------

    async def _chiedi(self, metodo: str, percorso: str, *, corpo: str | None = None) -> tuple[int, str]:
        """Una richiesta. Torna (codice HTTP, testo della risposta)."""
        testate = {"X-Userlevel": TITOLO}
        if self._biscotto:
            testate["Cookie"] = self._biscotto
        # Il certificato della centrale è fatto in casa: in rete di casa non
        # si controlla. `None` è «come sempre», per l'HTTP.
        sicurezza = {"ssl": False} if self._cifrata else {}
        try:
            async with self.sessione.request(
                metodo,
                f"{self._base}{percorso}",
                data=corpo,
                headers=testate,
                timeout=aiohttp.ClientTimeout(total=TEMPO_MASSIMO),
                **sicurezza,
            ) as risposta:
                if "/sessionLogin?" in percorso and risposta.status == 200:
                    # Il biscotto della sessione: nome e valore, senza il resto.
                    primo = risposta.headers.get("Set-Cookie", "").split(";")[0].strip()
                    self._biscotto = primo if "=" in primo else ""
                return risposta.status, await risposta.text()
        except (aiohttp.ClientError, TimeoutError, OSError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err

    async def _entra(self) -> None:
        self._biscotto = ""
        stato, testo = await self._chiedi(
            "GET", f"/ISAPI/Security/sessionLogin/capabilities?username={quote(self._utente, safe='')}"
        )
        if stato in (401, 403):
            raise ErroreAccesso("la centrale ha rifiutato l'utente")
        if stato != 200:
            raise ErroreConnessione(f"risposta inattesa all'accesso (HTTP {stato})")
        sfida: dict[str, Any] = dict(_voci(testo))
        sfida["isIrreversible"] = sfida.get("isIrreversible") == "true"
        if not sfida.get("sessionID") or not sfida.get("challenge"):
            raise ErroreConnessione("la centrale non ha dato una sessione")
        versione = sfida.get("sessionIDVersion")
        corpo = (
            "<SessionLogin>"
            f"<userName>{escape(self._utente)}</userName>"
            f"<password>{impronta(self._utente, self._password, sfida)}</password>"
            f"<sessionID>{escape(str(sfida['sessionID']))}</sessionID>"
            + (f"<sessionIDVersion>{escape(str(versione))}</sessionIDVersion>" if versione else "")
            + "</SessionLogin>"
        )
        stato, testo = await self._chiedi(
            "POST", f"/ISAPI/Security/sessionLogin?timeStamp={int(time.time())}", corpo=corpo
        )
        if stato in (401, 403):
            bloccato = "locked" in testo
            raise ErroreAccesso(
                "la centrale ha bloccato l'utente per troppe password sbagliate: riprova più tardi"
                if bloccato
                else "la centrale ha rifiutato utente o password"
            )
        if stato != 200:
            raise ErroreConnessione(f"risposta inattesa all'accesso (HTTP {stato})")
        if not self._biscotto:
            # Le versioni che non danno il biscotto ridicono la sessione nel corpo.
            sessione = _voci(testo).get("sessionID") if testo.strip().startswith("<") else ""
            if not sessione:
                raise ErroreConnessione("la centrale non ha dato una sessione")
            self._biscotto = f"WebSession={sessione}"

    async def _autorizzata(self, metodo: str, percorso: str) -> tuple[int, Any]:
        """Con la sessione buona: entra se manca, e se la centrale non la
        riconosce più rientra, una volta. Torna (codice HTTP, JSON o None)."""
        if not self._biscotto:
            await self._entra()
        giunta = "&" if "?" in percorso else "?"
        stato, testo = await self._chiedi(metodo, f"{percorso}{giunta}format=json")
        if stato == 401:
            await self._entra()
            stato, testo = await self._chiedi(metodo, f"{percorso}{giunta}format=json")
        try:
            dati = json.loads(testo) if testo.strip() else None
        except ValueError:
            dati = None
        return stato, dati

    async def chiudi(self) -> None:
        if not self._biscotto:
            return
        with contextlib.suppress(ErroreConnessione):
            await self._chiedi("PUT", "/ISAPI/Security/sessionLogout")
        self._biscotto = ""

    # --- Le letture ------------------------------------------------------------

    async def _leggi(self, percorso: str) -> dict:
        stato, dati = await self._autorizzata("GET", percorso)
        if stato in (401, 403):
            raise ErroreAccesso("la centrale non lascia leggere a questo utente")
        if stato != 200 or not isinstance(dati, dict):
            raise ErroreConnessione(f"risposta inattesa (HTTP {stato})")
        return dati

    async def _chi_e(self) -> None:
        """Modello e versione: una volta sola, e se non li dice pazienza."""
        if self._modello is not None:
            return
        self._modello = ""
        stato, testo = await self._chiedi("GET", "/ISAPI/System/deviceInfo")
        if stato != 200:
            return
        try:
            voci = _voci(testo)
        except ErroreConnessione:
            return
        self._modello = voci.get("model", "")
        self._firmware = voci.get("firmwareVersion", "")

    async def leggi(self) -> Quadro:
        aree = await self._leggi("/ISAPI/SecurityCP/status/subSystems")
        zone = await self._leggi("/ISAPI/SecurityCP/status/zones")
        await self._chi_e()
        try:
            self._ultimo = _quadro(aree, zone, self._modello or "", self._firmware)
        except (KeyError, TypeError, ValueError) as err:
            raise ErroreConnessione(f"risposta che non capisco: {err}") from err
        return self._ultimo

    # --- I comandi -------------------------------------------------------------

    async def _comanda(self, percorso: str) -> None:
        stato, dati = await self._autorizzata("PUT", percorso)
        if stato == 200:
            return
        perche = ""
        if isinstance(dati, dict):
            perche = str(dati.get("errorMsg") or dati.get("subStatusCode") or dati.get("statusString") or "")
        if stato in (401, 403) and not perche:
            perche = "questo utente non ha il permesso"
        raise ErroreComando(perche or f"HTTP {stato}")

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        via = _VIA_DEL_MODO.get(modo)
        if via is None:
            raise ErroreComando(f"questa centrale non ha l'inserimento «{modo}»")
        try:
            await self._comanda(f"/ISAPI/SecurityCP/control/arm/{int(area)}?ways={via}")
        except ErroreComando as err:
            aperte = self._ultimo.aperte((area,)) if self._ultimo else ()
            if aperte:
                raise ZoneAperte([z.id for z in aperte]) from err
            raise

    async def disinserisci(self, area: str, codice: str | None) -> None:
        await self._comanda(f"/ISAPI/SecurityCP/control/disarm/{int(area)}")

    async def escludi(self, zona: str, esclusa: bool, codice: str | None) -> None:
        via = "bypass" if esclusa else "Recoverbypass"
        await self._comanda(f"/ISAPI/SecurityCP/control/{via}/{int(zona)}")


def _quadro(aree_dette: dict, zone_dette: dict, modello: str, firmware: str) -> Quadro:
    aree = []
    for busta in aree_dette.get("SubSysList") or []:
        voce = busta.get("SubSys") or {}
        if voce.get("enabled") is False:
            continue
        ident = int(voce["id"])
        come = str(voce.get("arming") or "disarm")
        # Inserita in un modo che non è né «away» né «stay»: su misura.
        stato = StatoArea.ALLARME if voce.get("alarm") else _STATO.get(come, StatoArea.PARZIALE)
        aree.append(
            Area(
                id=str(ident),
                nome=str(voce.get("name") or "").strip() or f"Area {ident}",
                stato=stato,
                modi=MODI,
            )
        )
    conosciute = {area.id for area in aree}
    zone = []
    for busta in zone_dette.get("ZoneList") or []:
        voce = busta.get("Zone") or {}
        come = str(voce.get("status") or "")
        # Un posto di zona senza rivelatore non è una zona di casa.
        if come == "notRelated":
            continue
        ident = int(voce["id"])
        sue = voce.get("linkageSubSystem")
        if not isinstance(sue, list) or not sue:
            sue = [voce["subSystemNo"]] if "subSystemNo" in voce else []
        magnete = voce.get("magnetOpenStatus")
        zone.append(
            Zona(
                id=str(ident),
                # La centrale conta da zero, l'app e il tastierino da uno.
                numero=ident + 1,
                nome=str(voce.get("name") or "").strip() or f"Zona {ident + 1}",
                aperta=magnete is True or come == "trigger",
                esclusa=bool(voce["bypassed"]) if "bypassed" in voce else None,
                allarme=bool(voce["alarm"]) if "alarm" in voce else None,
                sabotaggio=bool(voce["tamperEvident"]) if "tamperEvident" in voce else None,
                aree=tuple(str(int(a)) for a in sue if str(int(a)) in conosciute),
            )
        )
    return Quadro(aree=tuple(aree), zone=tuple(zone), modello=modello, firmware=firmware)
