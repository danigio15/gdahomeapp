"""Elmax, in rete di casa: l'API locale (v2) delle centrali con scheda video IP.

La centrale risponde in HTTP(S) su `/api/v2`:

 - `POST login` con `{"pin": …}` dà un gettone (`{"token": "JWT …"}`), che
   scade e si richiede di nuovo;
 - `GET discovery` dà tutta la centrale: `aree` (ognuna con `stato`, quanto è
   inserita, e `statoSessione`, se è pronta o in allarme) e `zone` (`aperta`,
   `esclusa`);
 - `POST cmd/<endpoint>/<comando>` con `{"code": …}` inserisce (4 totale,
   1 il parziale P1, 2 il parziale P2) e disinserisce (0).

I parziali li programma l'installatore: qui P1 è «Casa» e P2 è «Notte», che è
come li usano quasi tutti; P1+P2 insieme è un inserimento «su misura». Un'area
offre solo i modi che dichiara (`statiDisponibili`).

Con HTTPS la centrale presenta un certificato suo, firmato da sé: lo si prende
una volta quando la si collega, lo si tiene nella voce, e da allora ci si fida
solo di quello.

Le zone aperte: la centrale dice da sé quando un'area non è pronta
(`statoSessione` 1). Escludere una zona da qui non si può: quest'API non ha un
comando per farlo.

Il formato delle risposte e i comandi sono quelli della libreria `elmax-api`
di Alberto Geniola (MIT), letta come riferimento: vedi `LICENZE-DI-RIFERIMENTO.txt`.
Provata contro una centrale finta, non ancora su una vera.
"""

from __future__ import annotations

import asyncio
import base64
import json
import ssl
import time
from typing import Any

import aiohttp

from ..const import CONF_CERTIFICATO, CONF_CODICE, CONF_SSL
from ..modello import (
    Area,
    Campo,
    ErroreAccesso,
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

PORTA_SSL = 443
PORTA_SENZA_SSL = 80
TEMPO_MASSIMO = 20
# Occupata (422): si riprova, poco dopo, per un po'.
RIPROVE_SE_OCCUPATA = 3
ATTESA_SE_OCCUPATA = 2.0
# Il gettone si rinnova quando gli resta meno di così.
MARGINE_DEL_GETTONE = 60

# `stato` di un'area: quanto è inserita.
_DISINSERITA, _P1, _P2, _P1_P2, _TOTALE = 0, 1, 2, 3, 4
# `statoSessione` di un'area.
_NON_PRONTA, _IN_ALLARME = 1, 3

_COMANDO_DEL_MODO = {"fuori": _TOTALE, "casa": _P1, "notte": _P2}
_STATO = {
    _DISINSERITA: StatoArea.DISINSERITA,
    _P1: StatoArea.CASA,
    _P2: StatoArea.NOTTE,
    _P1_P2: StatoArea.PARZIALE,
    _TOTALE: StatoArea.FUORI,
}


def _scadenza(gettone: str) -> float:
    """Quando scade il gettone (il campo `exp`), o 0 se non lo dice."""
    try:
        corpo = gettone.split(".")[1]
        corpo += "=" * (-len(corpo) % 4)
        return float(json.loads(base64.urlsafe_b64decode(corpo)).get("exp", 0))
    except (IndexError, ValueError, TypeError, AttributeError):
        return 0.0


def _prendi_certificato(host: str, porta: int) -> str:
    try:
        return ssl.get_server_certificate((host, porta), timeout=TEMPO_MASSIMO)
    except (OSError, ssl.SSLError) as err:
        raise ErroreConnessione(f"non riesco a leggere il certificato: {err}") from err


def _contesto(certificato: str) -> ssl.SSLContext:
    """Ci si fida solo del certificato preso quando la centrale è stata collegata."""
    contesto = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    # Il certificato è firmato da sé e porta il nome che gli ha dato la
    # fabbrica, non l'indirizzo di casa: si controlla che sia quello, non il nome.
    contesto.check_hostname = False
    contesto.verify_mode = ssl.CERT_REQUIRED
    contesto.load_verify_locations(cadata=certificato)
    return contesto


class Elmax(Marca):
    CHIAVE = "elmax"
    NOME = "Elmax"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA_SSL, indirizzo=True),
        Campo(CONF_SSL, genere="si_no", predefinito=True, indirizzo=True),
        Campo(CONF_CODICE, genere="segreto", credenziale=True),
    )

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        con_ssl = bool(self.dati.get(CONF_SSL, True))
        self._base = f"{'https' if con_ssl else 'http'}://{self.dati['host']}:{self.dati['port']}/api/v2"
        self._ssl: ssl.SSLContext | bool | None = None
        if con_ssl:
            certificato = self.dati.get(CONF_CERTIFICATO)
            if certificato:
                try:
                    self._ssl = _contesto(certificato)
                except (ssl.SSLError, ValueError) as err:
                    raise ErroreConnessione(f"il certificato tenuto in memoria non si legge: {err}") from err
        self._gettone = ""
        self._scade = 0.0
        self._ultimo: Quadro | None = None

    @classmethod
    async def prepara(cls, hass: Any, dati: dict[str, Any]) -> dict[str, Any]:
        if not dati.get(CONF_SSL, True):
            return {**dati, CONF_CERTIFICATO: ""}
        certificato = await asyncio.get_running_loop().run_in_executor(
            None, _prendi_certificato, dati["host"], int(dati["port"])
        )
        return {**dati, CONF_CERTIFICATO: certificato}

    # --- Il filo -------------------------------------------------------------

    async def _chiedi(self, metodo: str, percorso: str, corpo: dict | None = None, *, col_gettone: bool = True):
        """Una richiesta. Torna (codice HTTP, risposta già letta)."""
        testate = {"Accept": "application/json", "Content-Type": "application/json"}
        if col_gettone:
            testate["Authorization"] = f"JWT {self._gettone}"
        try:
            async with self.sessione.request(
                metodo,
                f"{self._base}/{percorso}",
                json=corpo if metodo == "POST" else None,
                headers=testate,
                ssl=self._ssl,
                timeout=aiohttp.ClientTimeout(total=TEMPO_MASSIMO),
            ) as risposta:
                testo = await risposta.text()
                try:
                    dati = json.loads(testo) if testo else None
                except ValueError:
                    dati = None
                return risposta.status, dati
        except (aiohttp.ClientError, TimeoutError, OSError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err

    async def _entra(self) -> None:
        stato, dati = await self._chiedi("POST", "login", {"pin": str(self.dati[CONF_CODICE])}, col_gettone=False)
        # Un PIN sbagliato torna 401 o 403; le versioni vecchie un 200 vuoto.
        if stato in (401, 403) or (stato == 200 and not dati):
            raise ErroreAccesso("la centrale ha rifiutato il PIN")
        if stato == 422:
            raise ErroreOccupata("la centrale è occupata")
        gettone = str((dati or {}).get("token", "")) if stato == 200 else ""
        if not gettone.startswith("JWT "):
            raise ErroreConnessione(f"risposta inattesa all'accesso (HTTP {stato})")
        self._gettone = gettone[4:]
        self._scade = _scadenza(self._gettone)

    async def _autorizzata(self, metodo: str, percorso: str, corpo: dict | None = None):
        """Col gettone buono: lo prende se manca o sta per scadere, e se la
        centrale non lo riconosce più lo riprende, una volta. Se è occupata
        riprova, poco dopo."""
        if not self._gettone or (self._scade and self._scade - time.time() < MARGINE_DEL_GETTONE):
            await self._entra()
        rientrata = False
        occupata = 0
        while True:
            stato, dati = await self._chiedi(metodo, percorso, corpo)
            if stato == 401 and not rientrata:
                rientrata = True
                await self._entra()
                continue
            if stato == 422 and occupata < RIPROVE_SE_OCCUPATA:
                occupata += 1
                await asyncio.sleep(ATTESA_SE_OCCUPATA)
                continue
            if stato == 422:
                raise ErroreOccupata("la centrale è occupata")
            return stato, dati

    async def chiudi(self) -> None:
        self._gettone = ""

    # --- Le letture ------------------------------------------------------------

    async def leggi(self) -> Quadro:
        stato, dati = await self._autorizzata("GET", "discovery")
        if stato in (401, 403):
            raise ErroreAccesso("la centrale ha rifiutato il PIN")
        if stato != 200 or not isinstance(dati, dict):
            raise ErroreConnessione(f"risposta inattesa (HTTP {stato})")
        try:
            self._ultimo = _quadro(dati)
        except (KeyError, TypeError, ValueError) as err:
            raise ErroreConnessione(f"risposta che non capisco: {err}") from err
        return self._ultimo

    # --- I comandi -------------------------------------------------------------

    async def _comanda(self, area: str, comando: int, codice: str | None) -> None:
        stato, _ = await self._autorizzata("POST", f"cmd/{area}/{comando}", {"code": str(codice or "")})
        if stato == 403:
            raise ErroreCodice("la centrale ha rifiutato il codice")
        if stato != 200:
            raise ErroreComando(f"HTTP {stato}")

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        comando = _COMANDO_DEL_MODO.get(modo)
        vista = self._ultimo.area(area) if self._ultimo else None
        if comando is None or (vista is not None and modo not in vista.modi):
            raise ErroreComando(f"quest'area non ha l'inserimento «{modo}»")
        if vista is not None and vista.inseribile is False:
            raise ZoneAperte()
        await self._comanda(area, comando, codice)

    async def disinserisci(self, area: str, codice: str | None) -> None:
        await self._comanda(area, _DISINSERITA, codice)


def _quadro(dati: dict) -> Quadro:
    aree = []
    for voce in dati.get("aree") or []:
        if voce.get("visibile") is False:
            continue
        sessione = int(voce.get("statoSessione", 0))
        inserita = int(voce.get("stato", 0))
        stato = StatoArea.ALLARME if sessione == _IN_ALLARME else _STATO.get(inserita, StatoArea.PARZIALE)
        disponibili = {int(s) for s in voce.get("statiDisponibili") or [_TOTALE]}
        modi = tuple(modo for modo, comando in _COMANDO_DEL_MODO.items() if comando in disponibili) or ("fuori",)
        aree.append(
            Area(
                id=str(voce["endpointId"]),
                nome=str(voce.get("nome") or "").strip(),
                stato=stato,
                modi=modi,
                inseribile=False if (inserita == _DISINSERITA and sessione == _NON_PRONTA) else None,
            )
        )
    zone = []
    for voce in dati.get("zone") or []:
        if voce.get("visibile") is False:
            continue
        zone.append(
            Zona(
                id=str(voce["endpointId"]),
                numero=int(voce.get("indice", len(zone))),
                nome=str(voce.get("nome") or "").strip(),
                aperta=bool(voce.get("aperta")),
                esclusa=bool(voce.get("esclusa")) if "esclusa" in voce else None,
            )
        )
    return Quadro(
        aree=tuple(aree),
        zone=tuple(zone),
        modello=str(dati.get("tipo_accessorio") or "").strip(),
        firmware=str(dati.get("release") or "").strip(),
    )
