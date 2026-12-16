"""Lince, in rete di casa: il modulo EuroNET delle centrali Europlus e GR868.

Il modulo di rete EuroNET (4124EURONET) ha un pannello web, in HTTP senza
cifratura. Ogni richiesta porta l'accesso del modulo (`Authorization: Basic`,
utente `admin` e la sua password) e si parla così:

 - `POST status.xml` con `Sta=` dà lo stato dell'impianto, in XML: `gstate` è
   una fila di lettere — `1` `2` `3` `4` i programmi inseriti (G1, G2, G3,
   GEXT), `O` c'è qualcosa di aperto, `F` guasto, `S` servizio, `K` tutto
   bene, `L` nessuno è entrato con un codice — e `in_state` sono dieci numeri
   separati da `%`, un bit per cosa (rete, batteria, allarme, sabotaggi,
   fusibile, versione);
 - `POST status.xml` con `Ing=0` dà le zone filari: cinque maschere separate
   da virgole (allarme 24h, aperta, esclusa, memoria 24h, memoria d'allarme),
   un bit per zona, la zona 1 nel bit più basso;
 - `POST status.xml` con `Can=<gruppo>` dà le zone radio, dieci per gruppo:
   sei maschere (allarme 24h, memoria 24h, aperta, memoria d'allarme,
   supervisione, batteria scarica);
 - per comandare si entra con un codice: `GET index.htm` porta sedici numeri
   (`arr = "…"`), nuovi ogni volta; il codice, cifra per cifra, si mescola coi
   primi sei (XOR) e si manda a `POST login.html` come `psw=`; se dopo
   `gstate` non ha più la `L`, il codice era buono;
 - da dentro, `GET index.htm?G1=on&G2=on` inserisce quei programmi e
   `GET index.htm?dummy=0` li spegne tutti; poi si esce (`POST NoLogin.html`
   con `Login=force`, `POST logout.html` con `logout=1`);
 - il pannello tiene una sessione sola: quando è di un altro (qualcuno è
   entrato dal browser) ogni pagina rimanda a `NoLogin.html`, e
   `Login=force` la libera;
 - col codice installatore si leggono le pagine `ingresso-filari.html?<n>` e
   `ingresso-radio.html?<n>`, dove stanno i nomi delle zone e i programmi di
   cui fanno parte.

Una centrale Lince non ha aree ma programmi, che si inseriscono insieme come
si vuole: qui la centrale è un'area sola, e «Fuori», «Casa» e «Notte» sono
tre insiemi di programmi, scritti quando la si collega. Un modo senza
programmi non è offerto.

Quante zone ci siano il pannello non lo dice: si scrive quando la si collega.
I nomi si leggono una volta sola, allora, col codice installatore, e si
tengono nella voce; il codice installatore non si conserva.

Le zone aperte: il pannello non risponde sì o no a un comando. Dopo ogni
comando si rilegge lo stato: se i programmi chiesti non sono inseriti e c'è
qualcosa di aperto, sono quelle zone; se non c'è niente di aperto è un rifiuto
e basta. Escludere una zona da qui non si può: il riferimento non conosce un
comando per farlo.

Pagine, campi e cifratura sono quelli di `lince-alarm-for-home-assistant` di
M4v3r1cK87 (MIT), letto come riferimento: vedi `LICENZE-DI-RIFERIMENTO.txt`.
Provata contro una centrale finta, non ancora su una vera.
"""

from __future__ import annotations

import asyncio
from collections.abc import Sequence
import contextlib
from dataclasses import dataclass
import html
import re
from typing import Any
from xml.etree import ElementTree as ET

import aiohttp
from yarl import URL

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
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

CONF_PASSWORD = "password"
CONF_ZONE_FILARI = "zone_filari"
CONF_ZONE_RADIO = "zone_radio"
CONF_CODICE_INSTALLATORE = "codice_installatore"
CONF_PROGRAMMI_FUORI = "programmi_fuori"
CONF_PROGRAMMI_CASA = "programmi_casa"
CONF_PROGRAMMI_NOTTE = "programmi_notte"
# Quello che si è letto col codice installatore, tenuto nella voce.
CONF_ZONE_LETTE = "zone_lette"

# L'utente del modulo è sempre questo: si sceglie solo la password.
UTENTE = "admin"
PORTA = 80
TEMPO_MASSIMO = 10
MAX_FILARI = 35
MAX_RADIO = 64
RADIO_PER_GRUPPO = 10
# Filari e radio si contano tutte e due da 1: le radio qui partono da 101.
PRIMO_NUMERO_RADIO = 100
CIFRE_DEL_CODICE = 6

# Le chiavi a volte arrivano a metà: si richiede la pagina, poco dopo.
TENTATIVI_DELLE_CHIAVI = 3
ATTESA_FRA_I_TENTATIVI_DELLE_CHIAVI = 0.3
# Dopo essere entrati il modulo ci mette un momento a dare retta.
ATTESA_DOPO_ACCESSO = 1.5
# La sessione è di un altro: dopo tante volte di fila la si libera.
SOGLIA_SENZA_SESSIONE = 3
ATTESA_DOPO_IL_FORZATO = 1.2
# Dopo un comando si guarda se i programmi sono cambiati: tante volte, ogni tanto.
ATTESA_DOPO_COMANDO = 1.0
CONTROLLI_DOPO_COMANDO = 4
# Le pagine delle zone: una alla volta, e quelle non ancora pronte si richiedono.
ATTESA_FRA_LE_ZONE = 0.1
GIRI_DEI_NOMI = 4
ATTESA_FRA_I_GIRI = 1.0

AREA = "impianto"
PROGRAMMI = ("G1", "G2", "G3", "GEXT")
TUTTI_I_PROGRAMMI = ",".join(PROGRAMMI)
# Come `gstate` chiama i programmi inseriti.
_LETTERA = {"G1": "1", "G2": "2", "G3": "3", "GEXT": "4"}
_SENZA_CODICE = "L"
_QUALCOSA_APERTO = "O"

# I bit dei dieci numeri di `in_state` (stato dell'impianto).
_RETE_PRESENTE = 1  # nel primo
_BATTERIA_BUONA = 2
_IN_ALLARME = 4
_GUASTO = 16
_SABOTAGGIO_CENTRALE = 64
_SABOTAGGIO_INGRESSO = 128
_SABOTAGGIO_BUS = 16  # nel terzo
_FUSIBILE_SALTATO = 16  # nel quarto
_SABOTAGGIO_INGRESSI = 4  # nel decimo

_SEGNO_SENZA_SESSIONE = "NoLogin"
_SEGNO_NON_PRONTA = "In attesa"
_TESTATE = {"Content-Type": "application/x-www-form-urlencoded"}

_CHIAVI = re.compile(r'arr\s*=\s*"([\d,]+)"')
_CASELLA = '<input[^>]*name="{nome}"[^>]*>'
_VALORE = re.compile(r'value="([^"]*)"', re.IGNORECASE)


# --- La cifratura del codice ---------------------------------------------------


def cifra_codice(codice: str, chiavi: Sequence[int]) -> str:
    """Il codice come lo vuole `login.html`: sei posti, tre cifre l'uno.

    Ogni posto è il carattere del codice (o, dove il codice è finito, 245 più
    il posto) in XOR con la chiave di quel posto.
    """
    pezzi = []
    for posto in range(CIFRE_DEL_CODICE):
        carattere = ord(codice[posto]) if posto < len(codice) else 245 + posto
        pezzi.append(f"{carattere ^ chiavi[posto]:03d}")
    return "".join(pezzi)


def _chiavi(pagina: str) -> list[int] | None:
    """Le sedici chiavi scritte in `index.htm`, o niente se non ci sono tutte."""
    trovate = _CHIAVI.search(pagina)
    if not trovate:
        return None
    chiavi = [int(pezzo) for pezzo in trovate.group(1).split(",") if pezzo]
    return chiavi[:16] if len(chiavi) >= 16 else None


# --- Le risposte ---------------------------------------------------------------


def _testo(grezzo: bytes) -> str:
    try:
        return grezzo.decode("utf-8")
    except UnicodeDecodeError:
        return grezzo.decode("iso-8859-1")


def _xml(grezzo: bytes) -> tuple[str, str]:
    """`gstate` e `in_state` di una risposta di `status.xml`."""
    try:
        radice = ET.fromstring(grezzo)
    except (ET.ParseError, ValueError) as err:
        raise ErroreConnessione(f"risposta che non capisco: {err}") from err
    return (radice.findtext("gstate") or "").strip(), (radice.findtext("in_state") or "").strip()


def _numeri(fila: str, separatore: str) -> list[int]:
    try:
        return [int(pezzo) for pezzo in fila.split(separatore) if pezzo.strip()]
    except ValueError as err:
        raise ErroreConnessione(f"risposta che non capisco: {err}") from err


@dataclass(frozen=True, slots=True)
class Impianto:
    """Lo stato dell'impianto, come lo dice `Sta=`."""

    programmi: frozenset[str]
    # Nessuno è entrato con un codice.
    senza_codice: bool
    qualcosa_aperto: bool
    allarme: bool = False
    guasti: dict[str, bool] | None = None
    firmware: str = ""


def leggi_impianto(gstate: str, in_state: str) -> Impianto:
    programmi = frozenset(nome for nome, lettera in _LETTERA.items() if lettera in gstate)
    senza_codice = _SENZA_CODICE in gstate
    aperto = _QUALCOSA_APERTO in gstate
    numeri = _numeri(in_state, "%")
    # Meno di dieci numeri: i programmi si sanno lo stesso, il resto no.
    if len(numeri) < 10:
        return Impianto(programmi, senza_codice, aperto)
    primo = numeri[0]
    return Impianto(
        programmi,
        senza_codice,
        aperto,
        allarme=bool(primo & _IN_ALLARME),
        guasti={
            "sabotaggio": bool(
                primo & (_SABOTAGGIO_CENTRALE | _SABOTAGGIO_INGRESSO)
                or numeri[2] & _SABOTAGGIO_BUS
                or numeri[9] & _SABOTAGGIO_INGRESSI
            ),
            # Vero quando la corrente manca.
            "rete": not primo & _RETE_PRESENTE,
            "batteria": not primo & _BATTERIA_BUONA,
            "guasto": bool(primo & _GUASTO or numeri[3] & _FUSIBILE_SALTATO),
        },
        firmware=f"{numeri[5] / 100:.2f}",
    )


def _acceso(maschera: int, posto: int) -> bool:
    return bool(maschera >> posto & 1)


def zone_filari(in_state: str, quante: int, lette: dict[str, Any]) -> list[Zona]:
    """Le zone filari da 1 a `quante`, dalle cinque maschere di `Ing=0`."""
    maschere = _numeri(in_state, ",")
    if len(maschere) < 5:
        return []
    allarme_24h, aperta, esclusa = maschere[0], maschere[1], maschere[2]
    return [
        Zona(
            id=f"f{numero}",
            numero=numero,
            nome=str((lette.get(str(numero)) or {}).get("nome") or ""),
            aperta=_acceso(aperta, numero - 1),
            esclusa=_acceso(esclusa, numero - 1),
            allarme=_acceso(allarme_24h, numero - 1),
        )
        for numero in range(1, min(quante, MAX_FILARI) + 1)
    ]


def zone_radio(in_state: str, gruppo: int, quante: int, lette: dict[str, Any]) -> tuple[list[Zona], bool]:
    """Le zone radio di un gruppo (dieci alla volta) dalle sei maschere di
    `Can=<gruppo>`, e se una di loro ha la batteria scarica."""
    maschere = _numeri(in_state, ",")
    if len(maschere) < 6:
        return [], False
    allarme_24h, aperta, batteria = maschere[0], maschere[2], maschere[5]
    zone = []
    scarica = False
    for posto in range(RADIO_PER_GRUPPO):
        numero = gruppo * RADIO_PER_GRUPPO + posto + 1
        if numero > min(quante, MAX_RADIO):
            break
        scarica = scarica or _acceso(batteria, posto)
        zone.append(
            Zona(
                id=f"r{numero}",
                numero=PRIMO_NUMERO_RADIO + numero,
                nome=str((lette.get(str(numero)) or {}).get("nome") or ""),
                aperta=_acceso(aperta, posto),
                allarme=_acceso(allarme_24h, posto),
            )
        )
    return zone, scarica


# --- Le pagine delle zone ------------------------------------------------------


def _nome(pagina: str, campo: str) -> str:
    casella = re.search(_CASELLA.format(nome=campo), pagina, re.IGNORECASE)
    valore = _VALORE.search(casella.group(0)) if casella else None
    return html.unescape(valore.group(1)).strip() if valore else ""


def _spuntata(pagina: str, campo: str) -> bool:
    casella = re.search(_CASELLA.format(nome=campo), pagina, re.IGNORECASE)
    return casella is not None and "checked" in casella.group(0).lower()


def leggi_zona_filare(pagina: str) -> dict[str, Any]:
    """Nome e programmi di una zona filare, da `ingresso-filari.html`."""
    caselle = {"G1": "G1_i", "G2": "G2_i", "G3": "G3_i", "GEXT": "Ge_i"}
    return {
        "nome": _nome(pagina, "nom_i"),
        "programmi": [programma for programma, campo in caselle.items() if _spuntata(pagina, campo)],
    }


def leggi_zona_radio(pagina: str) -> dict[str, Any]:
    """Il nome di una zona radio, da `ingresso-radio.html`."""
    nome = _nome(pagina, "nom_r")
    # Un posto radio senza sensore si chiama così: non è un nome.
    return {"nome": "" if "non disponibile" in nome.lower() else nome}


# --- Quello che si scrive collegandola -----------------------------------------


def _quante(valore: Any, massimo: int, che_cosa: str) -> int:
    testo = str(valore if valore is not None else "").strip()
    if not testo:
        return 0
    try:
        return min(max(int(testo), 0), massimo)
    except ValueError as err:
        raise ErroreComando(f"il numero delle zone {che_cosa} va da 0 a {massimo}") from err


def leggi_programmi(valore: Any) -> tuple[str, ...]:
    """`g1, gext` → («G1», «GEXT»), nell'ordine della centrale."""
    voluti = {pezzo.upper() for pezzo in re.split(r"[\s,;+]+", str(valore or "")) if pezzo}
    estranei = voluti - set(PROGRAMMI)
    if estranei:
        raise ErroreComando(f"non conosco il programma «{min(estranei)}»: ci sono {TUTTI_I_PROGRAMMI}")
    return tuple(programma for programma in PROGRAMMI if programma in voluti)


class Lince(Marca):
    CHIAVE = "lince"
    NOME = "Lince"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        Campo(CONF_PASSWORD, genere="segreto", credenziale=True),
        Campo(CONF_CODICE, genere="segreto", credenziale=True),
        Campo(CONF_ZONE_FILARI),
        Campo(CONF_ZONE_RADIO, predefinito="0", obbligatorio=False),
        # Solo per leggere i nomi delle zone, adesso: non si conserva.
        Campo(CONF_CODICE_INSTALLATORE, genere="segreto", obbligatorio=False),
        Campo(CONF_PROGRAMMI_FUORI, predefinito=TUTTI_I_PROGRAMMI, obbligatorio=False),
        Campo(CONF_PROGRAMMI_CASA, obbligatorio=False),
        Campo(CONF_PROGRAMMI_NOTTE, obbligatorio=False),
    )
    INTERVALLO = 5
    # Escludere una zona da qui non si può: il riferimento non ha il comando.
    ESCLUDE_ZONE = False
    # Si comanda entrando col codice utente, ogni volta.
    VUOLE_CODICE = True
    COME = "local_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        host = str(self.dati["host"]).strip("[]")
        self._base = f"http://{f'[{host}]' if ':' in host else host}:{self.dati['port']}"
        self._accesso = aiohttp.BasicAuth(UTENTE, str(self.dati.get(CONF_PASSWORD) or ""), encoding="utf-8")
        self._filari = _quante(self.dati.get(CONF_ZONE_FILARI), MAX_FILARI, "filari")
        self._radio = _quante(self.dati.get(CONF_ZONE_RADIO), MAX_RADIO, "radio")
        # I modi, ognuno coi suoi programmi. «Fuori» c'è sempre: di serie è tutto.
        self._modi: dict[str, tuple[str, ...]] = {
            "fuori": leggi_programmi(self.dati.get(CONF_PROGRAMMI_FUORI)) or PROGRAMMI
        }
        for modo, campo in (("casa", CONF_PROGRAMMI_CASA), ("notte", CONF_PROGRAMMI_NOTTE)):
            programmi = leggi_programmi(self.dati.get(campo))
            if programmi:
                self._modi[modo] = programmi
        lette = self.dati.get(CONF_ZONE_LETTE)
        lette = lette if isinstance(lette, dict) else {}
        self._lette_filari: dict[str, Any] = lette.get("filari") or {}
        self._lette_radio: dict[str, Any] = lette.get("radio") or {}
        self._biscotti: dict[str, str] = {}
        self._senza_sessione = 0

    @classmethod
    async def prepara(cls, hass: Any, dati: dict[str, Any]) -> dict[str, Any]:
        """Mette in ordine numeri e programmi e, se c'è il codice installatore,
        legge i nomi delle zone. Il codice installatore non resta nella voce."""
        dati = dict(dati)
        installatore = str(dati.pop(CONF_CODICE_INSTALLATORE, "") or "").strip()
        dati[CONF_ZONE_FILARI] = _quante(dati.get(CONF_ZONE_FILARI), MAX_FILARI, "filari")
        dati[CONF_ZONE_RADIO] = _quante(dati.get(CONF_ZONE_RADIO), MAX_RADIO, "radio")
        dati[CONF_PROGRAMMI_FUORI] = ",".join(leggi_programmi(dati.get(CONF_PROGRAMMI_FUORI)) or PROGRAMMI)
        for campo in (CONF_PROGRAMMI_CASA, CONF_PROGRAMMI_NOTTE):
            dati[campo] = ",".join(leggi_programmi(dati.get(campo)))
        if installatore and (dati[CONF_ZONE_FILARI] or dati[CONF_ZONE_RADIO]):
            async with aiohttp.ClientSession() as sessione:
                dati[CONF_ZONE_LETTE] = await cls(dati, sessione).leggi_nomi(installatore)
        return dati

    # --- Il filo -------------------------------------------------------------

    async def _chiedi(self, metodo: str, percorso: str, corpo: str | None = None) -> tuple[int, bytes, bool]:
        """Una richiesta. Torna (codice HTTP, risposta, se è la pagina «senza sessione»).

        I biscotti, se il modulo ne dà, si portano a mano: la sessione di Home
        Assistant è di tutti, e quelli di un indirizzo fatto di numeri non li
        terrebbe.
        """
        testate = dict(_TESTATE)
        if self._biscotti:
            testate["Cookie"] = "; ".join(f"{nome}={valore}" for nome, valore in self._biscotti.items())
        try:
            async with self.sessione.request(
                metodo,
                URL(f"{self._base}/{percorso}", encoded=True),
                data=corpo,
                headers=testate,
                auth=self._accesso,
                timeout=aiohttp.ClientTimeout(total=TEMPO_MASSIMO),
            ) as risposta:
                grezzo = await risposta.read()
                for passaggio in (*risposta.history, risposta):
                    self._biscotti.update({nome: boccone.value for nome, boccone in passaggio.cookies.items()})
                altrove = _SEGNO_SENZA_SESSIONE in str(risposta.url) or _SEGNO_SENZA_SESSIONE.encode() in grezzo[:500]
                return risposta.status, grezzo, altrove
        except (aiohttp.ClientError, TimeoutError, OSError, ValueError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err

    async def _libera(self) -> None:
        """Butta fuori chi tiene la sessione del pannello, chiunque sia."""
        with contextlib.suppress(ErroreConnessione):
            await self._chiedi("POST", "NoLogin.html", "Login=force")

    async def _pagina(self, metodo: str, percorso: str, corpo: str | None = None) -> bytes:
        """Una pagina del pannello, quando la sessione non è di un altro.

        Se lo è, è `ErroreOccupata`; alla terza volta di fila la si libera e
        si richiede, una volta.
        """
        for _ in range(2):
            stato, grezzo, altrove = await self._chiedi(metodo, percorso, corpo)
            if stato in (401, 403):
                raise ErroreAccesso("il modulo ha rifiutato la password")
            if stato != 200:
                raise ErroreConnessione(f"risposta inattesa a {percorso.split('?')[0]} (HTTP {stato})")
            if not altrove:
                self._senza_sessione = 0
                return grezzo
            self._senza_sessione += 1
            if self._senza_sessione < SOGLIA_SENZA_SESSIONE:
                break
            self._senza_sessione = 0
            await self._libera()
            await asyncio.sleep(ATTESA_DOPO_IL_FORZATO)
        raise ErroreOccupata("il pannello del modulo è in uso da un'altra sessione")

    async def _stato(self, domanda: str) -> tuple[str, str]:
        return _xml(await self._pagina("POST", "status.xml", domanda))

    async def _impianto(self) -> Impianto:
        return leggi_impianto(*await self._stato("Sta="))

    async def chiudi(self) -> None:
        """Niente da lasciare: dopo ogni comando si è già usciti."""
        self._biscotti = {}
        self._senza_sessione = 0

    # --- Entrare con un codice, e uscire -----------------------------------------

    async def _prendi_chiavi(self) -> list[int]:
        occupata: ErroreOccupata | None = None
        for tentativo in range(TENTATIVI_DELLE_CHIAVI):
            if tentativo:
                await asyncio.sleep(ATTESA_FRA_I_TENTATIVI_DELLE_CHIAVI)
            try:
                chiavi = _chiavi(_testo(await self._pagina("GET", "index.htm")))
            except ErroreOccupata as err:
                occupata = err
                continue
            occupata = None
            if chiavi:
                return chiavi
        if occupata:
            raise occupata
        raise ErroreConnessione("il modulo non ha dato le chiavi per cifrare il codice")

    async def _entra(self, codice: str) -> bool:
        """Entra con quel codice. Falso se il pannello non l'ha preso per buono."""
        chiavi = await self._prendi_chiavi()
        stato, _, _ = await self._chiedi("POST", "login.html", f"psw={cifra_codice(codice, chiavi)}")
        if stato in (401, 403):
            raise ErroreAccesso("il modulo ha rifiutato la password")
        if stato != 200:
            raise ErroreConnessione(f"risposta inattesa all'accesso (HTTP {stato})")
        # Che cosa risponde a un codice sbagliato non si sa: lo dice lo stato.
        return not (await self._impianto()).senza_codice

    async def _esci(self) -> None:
        """Esce come fa il riferimento: libera la sessione, poi saluta."""
        await self._libera()
        with contextlib.suppress(ErroreConnessione):
            await self._chiedi("POST", "logout.html", "logout=1")
        self._senza_sessione = 0

    # --- Le letture ------------------------------------------------------------

    def _stato_dell_area(self, impianto: Impianto) -> StatoArea:
        if impianto.allarme:
            return StatoArea.ALLARME
        if not impianto.programmi:
            return StatoArea.DISINSERITA
        for modo, stato in (("fuori", StatoArea.FUORI), ("casa", StatoArea.CASA), ("notte", StatoArea.NOTTE)):
            if modo in self._modi and frozenset(self._modi[modo]) == impianto.programmi:
                return stato
        return StatoArea.PARZIALE

    async def leggi(self) -> Quadro:
        impianto = await self._impianto()
        zone: list[Zona] = []
        if self._filari:
            _, fila = await self._stato("Ing=0")
            zone.extend(zone_filari(fila, self._filari, self._lette_filari))
        radio_scarica = False
        for gruppo in range((self._radio + RADIO_PER_GRUPPO - 1) // RADIO_PER_GRUPPO):
            _, fila = await self._stato(f"Can={gruppo}")
            del_gruppo, scarica = zone_radio(fila, gruppo, self._radio, self._lette_radio)
            zone.extend(del_gruppo)
            radio_scarica = radio_scarica or scarica
        guasti = dict(impianto.guasti or {})
        if guasti and radio_scarica:
            guasti["batteria"] = True
        return Quadro(
            aree=(Area(id=AREA, nome="", stato=self._stato_dell_area(impianto), modi=tuple(self._modi)),),
            zone=tuple(zone),
            modello="EuroNET",
            firmware=impianto.firmware,
            guasti=guasti,
        )

    async def _pagina_di_zona(self, percorso: str) -> str | None:
        """La pagina di una zona, o niente se il modulo non l'ha ancora pronta."""
        stato, grezzo, altrove = await self._chiedi("GET", percorso)
        if stato in (401, 403):
            raise ErroreAccesso("il modulo ha rifiutato la password")
        testo = _testo(grezzo)
        if stato != 200 or altrove or _SEGNO_NON_PRONTA in testo:
            return None
        return testo

    async def leggi_nomi(self, installatore: str) -> dict[str, dict[str, Any]]:
        """I nomi delle zone (e i programmi delle filari), col codice installatore.

        Una pagina che non arriva nemmeno ai giri dopo resta senza nome: non è
        un motivo per non collegare la centrale.
        """
        if not await self._entra(installatore):
            raise ErroreAccesso("il codice installatore non è stato accettato")
        lette: dict[str, dict[str, Any]] = {"filari": {}, "radio": {}}
        try:
            await asyncio.sleep(ATTESA_DOPO_ACCESSO)
            for genere, pagina, quante, leggi in (
                ("filari", "ingresso-filari.html", self._filari, leggi_zona_filare),
                ("radio", "ingresso-radio.html", self._radio, leggi_zona_radio),
            ):
                mancano = list(range(1, quante + 1))
                for giro in range(GIRI_DEI_NOMI):
                    if not mancano:
                        break
                    if giro:
                        await asyncio.sleep(ATTESA_FRA_I_GIRI)
                    ancora = []
                    for numero in mancano:
                        await asyncio.sleep(ATTESA_FRA_LE_ZONE)
                        testo = await self._pagina_di_zona(f"{pagina}?{numero}")
                        if testo is None:
                            ancora.append(numero)
                        else:
                            lette[genere][str(numero)] = leggi(testo)
                    mancano = ancora
        finally:
            await self._esci()
        return lette

    # --- I comandi -------------------------------------------------------------

    async def _comanda(self, codice: str | None, programmi: tuple[str, ...]) -> None:
        """Entra col codice, dice quali programmi devono restare inseriti
        (nessuno: disinserisce), esce."""
        codice = str(codice or "").strip()
        if not codice.isascii() or not codice.isdigit() or len(codice) > CIFRE_DEL_CODICE:
            raise ErroreCodice(f"il codice è fatto di cifre, al più {CIFRE_DEL_CODICE}")
        if not await self._entra(codice):
            raise ErroreCodice("la centrale ha rifiutato il codice")
        try:
            await asyncio.sleep(ATTESA_DOPO_ACCESSO)
            domanda = "&".join(f"{programma}=on" for programma in programmi) or "dummy=0"
            await self._pagina("GET", f"index.htm?{domanda}")
        finally:
            await self._esci()

    async def _diventa(self, voluti: frozenset[str]) -> bool:
        """Aspetta che i programmi voluti siano inseriti; o, se non se ne
        vuole nessuno, che non lo sia nessuno."""
        for _ in range(CONTROLLI_DOPO_COMANDO):
            await asyncio.sleep(ATTESA_DOPO_COMANDO)
            inseriti = (await self._impianto()).programmi
            if (voluti <= inseriti) if voluti else not inseriti:
                return True
        return False

    def _guardata_da(self, zona: Zona, programmi: frozenset[str]) -> bool:
        """Se la zona fa parte di quei programmi. Quando non si sa, sì."""
        if not zona.id.startswith("f"):
            return True
        suoi = (self._lette_filari.get(str(zona.numero)) or {}).get("programmi")
        return not suoi or bool(programmi & set(suoi))

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        programmi = self._modi.get(modo)
        if area != AREA or not programmi:
            raise ErroreComando(f"questa centrale non ha l'inserimento «{modo}»")
        voluti = frozenset(programmi)
        await self._comanda(codice, programmi)
        if await self._diventa(voluti):
            return
        # Non ha inserito, e non dice perché: se fra le zone di quei programmi
        # c'è qualcosa di aperto, è per quello.
        aperte = [zona.id for zona in (await self.leggi()).aperte() if self._guardata_da(zona, voluti)]
        if aperte:
            raise ZoneAperte(aperte)
        raise ErroreComando("la centrale non ha inserito i programmi chiesti")

    async def disinserisci(self, area: str, codice: str | None) -> None:
        if area != AREA:
            raise ErroreComando(f"non conosco l'area «{area}»")
        await self._comanda(codice, ())
        if not await self._diventa(frozenset()):
            raise ErroreComando("la centrale non ha disinserito")
