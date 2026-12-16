"""Paradox, in rete di casa: le pagine web del modulo di rete IP100 o IP150.

Le centrali Paradox non hanno la rete: gliela dà un modulo (IP100, IP150) che
porta con sé un piccolo sito, in HTTP senza cifratura. Fino al firmware 3.x
del modulo quel sito mostra lo stato della centrale e la comanda, e qui si
parla con quello:

 - `GET /login_page.html` dà la pagina d'accesso, che porta un valore di
   sessione (`loginaff("91AC…",…)`), diverso ogni volta;
 - utente e password non passano mai come sono. Della password si fa l'MD5
   (in esadecimale maiuscolo) e gli si attacca il valore di sessione: è la
   chiave. `p` è l'MD5 della chiave, `u` è l'utente cifrato con quella chiave
   in un RC4 fatto a modo del modulo (la chiave si rimescola dall'ultima
   lettera alla prima, e l'indice gira col posto nel testo). Si entra con
   `GET /default.html?u=…&p=…`: se la pagina che torna si intitola
   «Paradox IP Module» si è dentro;
 - `GET /index.html` dice che cosa c'è: `tbl_areanam` (i nomi delle aree),
   `tbl_zone` (per ogni posto di zona le aree di cui fa parte, un bit per
   area, e il nome: 0 vuol dire posto vuoto) e `tbl_troublename`. Subito dopo
   l'accesso il modulo ci mette un momento a darla: si riprova;
 - `GET /statuslive.html` dice come stanno: `tbl_useraccess` (un numero per
   area: 1 disinserita, 2 inserita, 3 in allarme, 4 inserita «notte», 5
   inserita «in casa», 6 tempo d'ingresso, 7 tempo d'uscita, 8 pronta, 9 non
   pronta, 10 inserita «in casa» senza ritardi; 0 è un'area che non c'è o che
   quest'utente non vede), `tbl_statuszone` (un numero per zona: sono aperte
   1, 2 — in allarme —, 4, 6 e 9; le altre chiuse), `tbl_alarmes` (le aree
   che suonano) e `tbl_troubles` (i guasti accesi);
 - si comanda con la stessa pagina: `?area=00&value=r` inserisce tutto, `s`
   «in casa» (stay), `p` «notte» (sleep), `d` disinserisce. L'area si conta
   da zero, su due cifre;
 - `GET /keep_alive.html?msgid=1` tiene viva la sessione, `GET /logout.html`
   la chiude.

Il modulo tiene una sessione sola, di chi è entrato per ultimo, e non usa
biscotti: chi entra butta fuori chi c'era, anche chi sta guardando la pagina
del modulo dal browser. Perciò qui si entra una volta e si resta dentro (un
segno di vita ogni pochi secondi, come fa la pagina), si fa una richiesta alla
volta, e quando la sessione cade si rientra subito una volta sola: poi non
prima di un minuto, per non litigare con chi sta usando il browser. Chiudendo
si esce, così il modulo resta libero. Accessi sbagliati ripetuti bloccano il
modulo per dieci minuti: dopo un rifiuto delle credenziali non si bussa più,
finché non le si riscrive.

Il codice: quest'interfaccia non ne chiede uno per comando, comanda chi è
entrato. Per questo `VUOLE_CODICE` è False e il codice che arriva ai comandi
non si guarda.

Ai comandi il modulo non risponde né sì né no: dopo ogni comando si rilegge lo
stato finché l'area non è come le è stato chiesto (il tempo d'uscita conta
come inserita), e se non lo diventa il comando si manda una seconda volta. Se
non inserisce e in quell'area c'è qualcosa di aperto, sono quelle le zone.
Escludere una zona da qui non si può: il riferimento non ha il comando.

Pagine, tabelle, numeri di stato, comandi e il modo di cifrare l'accesso sono
quelli dell'integrazione `paradox-hass` di Tomas Kislan (MIT), letta come
riferimento: vedi `LICENZE-DI-RIFERIMENTO.txt`. Il protocollo binario della
porta 10000 (quello con la password del PC) non è pubblico e qui non c'è.
Provata contro una centrale finta, non ancora su una vera.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
import hashlib
import json
import re
import time
from typing import Any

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
    NonSiPuo,
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

CONF_UTENTE = "utente"
CONF_PASSWORD = "password"

PORTA = 80
TEMPO_MASSIMO = 20
# Il modulo ogni tanto non sente chi bussa: una connessione che in rete di casa
# non si apre in due secondi non si aprirà, e conviene bussare di nuovo.
TEMPO_DI_CONNESSIONE = 2
RIPROVE_DI_CONNESSIONE = 2
# Dopo l'accesso la pagina con i nomi arriva quando il modulo è pronto.
RIPROVE_DELL_INDICE = 10
ATTESA_DELL_INDICE = 1.0
# Ogni quanto si dà un segno di vita, e dopo quanto senza letture si smette:
# una marca che nessuno legge più non deve tenere occupato il modulo.
ATTESA_TRA_SEGNI = 3.0
SENZA_LETTURE = 600.0
# Rientrare butta fuori chi sta usando la pagina del modulo: non più di una
# volta al minuto.
ATTESA_TRA_ACCESSI = 60.0
# Dopo un comando si guarda se l'area ha cambiato stato: tante volte, ogni
# tanto; poi il comando si manda di nuovo.
INVII_DEL_COMANDO = 2
CONTROLLI_DOPO_COMANDO = 5
ATTESA_DOPO_COMANDO = 1.0

# Il titolo della pagina che il modulo dà a chi è entrato.
TITOLO_DA_DENTRO = "Paradox IP Module"

# `value` di un comando.
_INSERISCI, _IN_CASA, _NOTTE, _DISINSERISCI = "r", "s", "p", "d"
_LETTERA_DEL_MODO = {"fuori": _INSERISCI, "casa": _IN_CASA, "notte": _NOTTE}

# I numeri di `tbl_useraccess`: come sta un'area.
_ASSENTE = 0
_DISINSERITA, _INSERITA, _IN_ALLARME, _INSERITA_NOTTE, _INSERITA_IN_CASA = 1, 2, 3, 4, 5
_TEMPO_D_INGRESSO, _TEMPO_D_USCITA, _PRONTA, _NON_PRONTA, _IN_CASA_SENZA_RITARDI = 6, 7, 8, 9, 10
_STATO = {
    _DISINSERITA: StatoArea.DISINSERITA,
    _INSERITA: StatoArea.FUORI,
    _IN_ALLARME: StatoArea.ALLARME,
    _INSERITA_NOTTE: StatoArea.NOTTE,
    _INSERITA_IN_CASA: StatoArea.CASA,
    _TEMPO_D_INGRESSO: StatoArea.IN_INGRESSO,
    _TEMPO_D_USCITA: StatoArea.IN_USCITA,
    _PRONTA: StatoArea.DISINSERITA,
    _NON_PRONTA: StatoArea.DISINSERITA,
    _IN_CASA_SENZA_RITARDI: StatoArea.CASA,
}
# Che cosa dice che un comando è stato eseguito. Il tempo d'uscita conta:
# dura più di quanto qui si aspetti.
_CONFERMANO = {
    _INSERISCI: frozenset({_INSERITA, _TEMPO_D_USCITA}),
    _IN_CASA: frozenset({_INSERITA_IN_CASA, _IN_CASA_SENZA_RITARDI, _TEMPO_D_USCITA}),
    _NOTTE: frozenset({_INSERITA_NOTTE, _TEMPO_D_USCITA}),
    _DISINSERISCI: frozenset({_DISINSERITA, _PRONTA, _NON_PRONTA}),
}

# I numeri di `tbl_statuszone`: aperta, in allarme, aperta con un guasto,
# aperta con memoria d'allarme, aperta. Tutti gli altri sono «chiusa».
_ZONA_IN_ALLARME = 2
_ZONA_APERTA = frozenset({1, _ZONA_IN_ALLARME, 4, 6, 9})

# Le pagine dell'accesso il modulo le dà a un browser: ci si presenta così.
_TESTATE_DA_BROWSER = {
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-GB,en;q=0.9",
    "Connection": "keep-alive",
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
}

_SEME = re.compile(r'loginaff\("(\w+)"', re.ASCII)
_TITOLO = re.compile(r"<title>([^<]*)</title>", re.IGNORECASE)
# Una stringa JavaScript tra virgolette, con le sue barre.
_STRINGA = r'"(?:[^"\\]|\\.)*"'


# --- L'accesso cifrato ---------------------------------------------------------


def _unita(testo: str) -> list[int]:
    """Il testo come lo vede il JavaScript del modulo: unità UTF-16, una per posto."""
    grezzo = testo.encode("utf-16-le", "surrogatepass")
    return [grezzo[i] | grezzo[i + 1] << 8 for i in range(0, len(grezzo), 2)]


def impronta(testo: str) -> str:
    """L'MD5 del modulo: di ogni lettera conta solo il byte basso; esadecimale maiuscolo."""
    return hashlib.md5(bytes(u & 0xFF for u in _unita(testo)), usedforsecurity=False).hexdigest().upper()


def rc4(chiave: str, testo: str) -> str:
    """L'RC4 del modulo, in esadecimale maiuscolo. Non è l'RC4 di tutti.

    La chiave rimescola il mazzo una volta sola, dall'ultima lettera alla
    prima; poi l'indice non avanza per conto suo, è il posto della lettera nel
    testo. Una chiave più lunga del mazzo (256) il modulo non la sa usare.
    """
    lettere = _unita(chiave)
    if len(lettere) > 256:
        raise ValueError("chiave troppo lunga")
    mazzo = list(range(256))
    j = 0
    for i in range(len(lettere) - 1, -1, -1):
        j = (j + lettere[i] + mazzo[i]) % 256
        mazzo[i], mazzo[j] = mazzo[j], mazzo[i]
    cifrato = []
    j = 0
    for posto, lettera in enumerate(_unita(testo)):
        i = posto % 256
        j = (j + mazzo[i]) % 256
        mazzo[i], mazzo[j] = mazzo[j], mazzo[i]
        cifrato.append(f"{lettera ^ mazzo[(mazzo[i] + mazzo[j]) % 256]:02X}")
    return "".join(cifrato)


def credenziali(seme: str, utente: str, password: str) -> tuple[str, str]:
    """`u` e `p` di `default.html`, dal valore di sessione della pagina d'accesso."""
    chiave = impronta(password) + seme
    return rc4(chiave, utente), impronta(chiave)


# --- Le pagine -----------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class _Piano:
    """Quello che c'è, da `index.html`: non cambia da una lettura all'altra."""

    # Per ogni posto di zona: (le aree di cui fa parte, un bit per area; il nome).
    zone: tuple[tuple[int, str], ...]
    aree: tuple[str, ...]
    guasti: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class _Stato:
    """Come stanno, da `statuslive.html`."""

    zone: tuple[int, ...]
    aree: tuple[int, ...]
    # Gli indici (da zero) delle aree che suonano e dei guasti accesi.
    allarmi: frozenset[int]
    guasti: tuple[int, ...]

    def area(self, indice: int) -> int:
        return self.aree[indice] if 0 <= indice < len(self.aree) else _ASSENTE


class _Caduta(Exception):
    """Il modulo ha risposto, ma non con la pagina chiesta: la sessione non c'è più."""


def _tabella(pagina: str, nome: str) -> list[Any] | None:
    """`nome = new Array(…)` in una pagina, come lista; None se non c'è."""
    trovata = re.search(rf"{nome}\s*=\s*new Array\(((?:[^\"()]|{_STRINGA})*)\)", pagina)
    if trovata is None:
        return None
    dentro = trovata.group(1).strip().removesuffix(",")
    return json.loads(f"[{dentro}]")


def _numeri(valori: list[Any], nome: str) -> tuple[int, ...]:
    """Una tabella di soli numeri: a volte scritti nudi, a volte tra virgolette."""
    numeri = []
    for valore in valori:
        if isinstance(valore, bool) or not isinstance(valore, int | str) or not str(valore).isdecimal():
            raise ValueError(f"{nome} non è fatta di numeri")
        numeri.append(int(valore))
    return tuple(numeri)


def _nomi(valori: list[Any] | None) -> tuple[str, ...]:
    return tuple(str(v).strip() for v in valori or ())


def _leggi_piano(pagina: str) -> _Piano:
    """Zone, aree e guasti di `index.html`. `ValueError` se non è quella pagina."""
    zone = _tabella(pagina, "tbl_zone")
    if zone is None:
        raise ValueError("manca tbl_zone")
    if len(zone) % 2:
        raise ValueError("tbl_zone non va a coppie")
    coppie = tuple(zip(_numeri(zone[::2], "tbl_zone"), _nomi(zone[1::2]), strict=True))
    return _Piano(
        zone=coppie, aree=_nomi(_tabella(pagina, "tbl_areanam")), guasti=_nomi(_tabella(pagina, "tbl_troublename"))
    )


def _leggi_stato(pagina: str) -> _Stato:
    """Le tabelle di `statuslive.html`. `ValueError` se non è quella pagina."""
    zone = _tabella(pagina, "tbl_statuszone")
    aree = _tabella(pagina, "tbl_useraccess")
    if zone is None or aree is None:
        raise ValueError("mancano le tabelle di stato")
    return _Stato(
        zone=_numeri(zone, "tbl_statuszone"),
        aree=_numeri(aree, "tbl_useraccess"),
        allarmi=frozenset(_numeri(_tabella(pagina, "tbl_alarmes") or [], "tbl_alarmes")),
        guasti=_numeri(_tabella(pagina, "tbl_troubles") or [], "tbl_troubles"),
    )


def _quadro(piano: _Piano, stato: _Stato) -> Quadro:
    """Le due pagine, nel linguaggio comune. Aree e zone si contano da 1, come sul tastierino."""
    aree = []
    for indice, numero in enumerate(stato.aree):
        # Suona: lo dice la tabella degli allarmi, qualunque sia il numero dell'area.
        come = StatoArea.ALLARME if indice in stato.allarmi else _STATO.get(numero)
        # Un'area che non c'è, o in uno stato che non conosco, non si mostra:
        # meglio un pannello che manca di uno che dice «disinserita» senza saperlo.
        if numero == _ASSENTE or come is None:
            continue
        aree.append(
            Area(
                id=str(indice + 1),
                nome=piano.aree[indice] if indice < len(piano.aree) else "",
                stato=come,
                modi=tuple(_LETTERA_DEL_MODO),
                inseribile={_PRONTA: True, _NON_PRONTA: False}.get(numero),
            )
        )
    zone = []
    for posto, (di_aree, nome) in enumerate(piano.zone):
        if not di_aree:
            continue
        numero = stato.zone[posto] if posto < len(stato.zone) else 0
        zone.append(
            Zona(
                id=str(posto + 1),
                numero=posto + 1,
                nome=nome,
                aperta=numero in _ZONA_APERTA,
                allarme=numero == _ZONA_IN_ALLARME,
                aree=tuple(str(bit + 1) for bit in range(di_aree.bit_length()) if di_aree >> bit & 1),
            )
        )
    # Quali guasti siano lo dicono solo i nomi, nella lingua del modulo: qui
    # si dice se ce n'è almeno uno.
    return Quadro(aree=tuple(aree), zone=tuple(zone), guasti={"guasto": bool(stato.guasti)})


def _testo(grezzo: bytes) -> str:
    try:
        return grezzo.decode("utf-8")
    except UnicodeDecodeError:
        return grezzo.decode("iso-8859-1")


class Paradox(Marca):
    CHIAVE = "paradox"
    NOME = "Paradox"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        # Le due cose che si scrivono nella pagina d'accesso del modulo.
        Campo(CONF_UTENTE, genere="segreto", credenziale=True),
        Campo(CONF_PASSWORD, genere="segreto", credenziale=True),
    )
    INTERVALLO = 5
    # Escludere una zona da qui non si può: di queste pagine non si conosce il comando.
    ESCLUDE_ZONE = False
    # Comanda chi è entrato nel modulo: un codice per comando non c'è.
    VUOLE_CODICE = False
    COME = "local_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        host = str(self.dati["host"]).strip("[]")
        self._base = f"http://{f'[{host}]' if ':' in host else host}:{self.dati.get('port') or PORTA}"
        self._utente = str(self.dati.get(CONF_UTENTE) or "")
        self._password = str(self.dati.get(CONF_PASSWORD) or "")
        # Una richiesta alla volta: il filo è uno, anche per i segni di vita.
        self._filo = asyncio.Lock()
        self._dentro = False
        # Un rifiuto resta: accessi sbagliati ripetuti bloccano il modulo.
        self._rifiutata = False
        self._piano: _Piano | None = None
        self._ultimo_rientro: float | None = None
        self._ultima_lettura = 0.0
        self._segni: asyncio.Task[None] | None = None

    # --- Il filo -------------------------------------------------------------

    async def _chiedi(
        self, percorso: str, domanda: dict[str, str] | None = None, *, da_browser: bool = False
    ) -> tuple[int, str]:
        """Una richiesta. Torna (codice HTTP, pagina).

        Gli errori dicono solo che cosa è andato storto, mai l'indirizzo
        chiesto: quello dell'accesso porta le credenziali cifrate.
        """
        testate = {**_TESTATE_DA_BROWSER, "Referer": f"{self._base}/login.html"} if da_browser else None
        for giro in range(RIPROVE_DI_CONNESSIONE + 1):
            try:
                async with self.sessione.get(
                    f"{self._base}{percorso}",
                    params=domanda,
                    headers=testate,
                    timeout=aiohttp.ClientTimeout(total=TEMPO_MASSIMO, sock_connect=TEMPO_DI_CONNESSIONE),
                ) as risposta:
                    return risposta.status, _testo(await risposta.read())
            except aiohttp.ConnectionTimeoutError:
                # Non ha aperto: la richiesta non è partita, si può bussare di nuovo.
                if giro == RIPROVE_DI_CONNESSIONE:
                    raise ErroreConnessione(f"{percorso}: il modulo non apre la connessione") from None
            except (aiohttp.ClientError, TimeoutError, OSError, ValueError) as err:
                raise ErroreConnessione(f"{percorso}: {type(err).__name__}") from None
        raise ErroreConnessione(f"{percorso}: il modulo non apre la connessione")

    async def _pagina(self, percorso: str, domanda: dict[str, str] | None = None) -> str:
        """Una pagina dell'accesso: deve esserci."""
        codice, pagina = await self._chiedi(percorso, domanda, da_browser=True)
        if not 200 <= codice < 300:
            raise ErroreConnessione(f"risposta inattesa a {percorso} (HTTP {codice})")
        return pagina

    async def _esci(self) -> None:
        """Lascia la sessione. Un modulo che non risponde non lo impedisce."""
        self._dentro = False
        try:
            await self._chiedi("/logout.html")
        except ErroreCentrale:
            return

    async def _entra(self) -> None:
        """Entra nel modulo e legge che cosa c'è. Chi c'era prima è fuori."""
        if self._rifiutata:
            raise ErroreAccesso("il modulo ha già rifiutato utente e password: non riprovo, per non farlo bloccare")
        # Si comincia uscendo: una sessione rimasta aperta chiuderebbe fuori tutti.
        await self._esci()
        trovato = _SEME.search(await self._pagina("/login_page.html"))
        if trovato is None:
            raise ErroreConnessione("a quell'indirizzo non c'è la pagina d'accesso di un modulo Paradox")
        try:
            u, p = credenziali(trovato.group(1), self._utente, self._password)
        except ValueError:
            raise ErroreConnessione("pagina d'accesso che non capisco") from None
        titolo = _TITOLO.search(await self._pagina("/default.html", {"u": u, "p": p}))
        if titolo is None:
            raise ErroreConnessione("risposta inattesa all'accesso")
        if titolo.group(1).strip() != TITOLO_DA_DENTRO:
            self._rifiutata = True
            raise ErroreAccesso("il modulo ha rifiutato utente e password")
        self._dentro = True
        for giro in range(RIPROVE_DELL_INDICE + 1):
            try:
                self._piano = _leggi_piano(await self._pagina("/index.html"))
            except (ErroreConnessione, ValueError) as err:
                if giro == RIPROVE_DELL_INDICE:
                    await self._esci()
                    raise ErroreConnessione(f"entrata, ma il modulo non dice che cosa c'è: {err}") from None
                await asyncio.sleep(ATTESA_DELL_INDICE)
            else:
                return

    async def _pagina_di_stato(self) -> _Stato:
        codice, pagina = await self._chiedi("/statuslive.html")
        if codice == 404:
            # Il firmware nuovo del modulo (il riferimento lo dice del 5.x) fa entrare
            # ma questa pagina non ce l'ha più.
            await self._esci()
            raise NonSiPuo("questo modulo non ha più le pagine di stato: serve un firmware sotto il 4")
        if not 200 <= codice < 300:
            raise _Caduta(f"HTTP {codice}")
        try:
            return _leggi_stato(pagina)
        except ValueError as err:
            raise _Caduta("la pagina d'accesso" if _SEME.search(pagina) else str(err)) from None

    async def _stato(self) -> _Stato:
        """Lo stato, da dentro: se la sessione è caduta si rientra, ma non di continuo."""
        if self._piano is None:
            # La prima volta: si entra e basta.
            await self._entra()
            try:
                return await self._pagina_di_stato()
            except _Caduta as err:
                raise ErroreConnessione(f"entrata, ma al posto dello stato il modulo dà {err}") from None
        if self._dentro:
            try:
                return await self._pagina_di_stato()
            except _Caduta:
                pass
        adesso = time.monotonic()
        if self._ultimo_rientro is not None and adesso - self._ultimo_rientro < ATTESA_TRA_ACCESSI:
            if self._dentro:
                raise ErroreOccupata("la sessione col modulo è caduta (qualcuno è entrato nella sua pagina?)")
            raise ErroreConnessione("non sono riuscita a rientrare nel modulo: riprovo fra poco")
        self._ultimo_rientro = adesso
        await self._entra()
        try:
            return await self._pagina_di_stato()
        except _Caduta as err:
            raise ErroreConnessione(f"rientrata, ma al posto dello stato il modulo dà {err}") from None

    async def _tieni_viva(self) -> None:
        """Un segno di vita ogni tanto, finché qualcuno legge."""
        while time.monotonic() - self._ultima_lettura < SENZA_LETTURE:
            await asyncio.sleep(ATTESA_TRA_SEGNI)
            async with self._filo:
                if not self._dentro:
                    continue
                try:
                    # Che cosa risponda non importa: se la sessione è caduta lo dirà la prossima lettura.
                    await self._chiedi("/keep_alive.html", {"msgid": "1"})
                except ErroreCentrale:
                    continue

    async def chiudi(self) -> None:
        """Smette coi segni di vita ed esce, così il modulo resta libero per gli altri."""
        segni, self._segni = self._segni, None
        if segni is not None:
            segni.cancel()
            await asyncio.gather(segni, return_exceptions=True)
        async with self._filo:
            if self._dentro:
                await self._esci()
            self._piano = None

    # --- Le letture ------------------------------------------------------------

    async def leggi(self) -> Quadro:
        async with self._filo:
            stato = await self._stato()
            quadro = _quadro(self._piano, stato)
        self._ultima_lettura = time.monotonic()
        if self._segni is None or self._segni.done():
            self._segni = asyncio.get_running_loop().create_task(self._tieni_viva())
        return quadro

    # --- I comandi -------------------------------------------------------------

    async def _area(self, area: str) -> int:
        """L'indice (da zero) dell'area da comandare. Si passa di qui prima di
        ogni comando: se la sessione è caduta si rientra adesso, non col
        comando in mano."""
        stato = await self._stato()
        indice = int(area) - 1 if str(area).isdecimal() else -1
        if stato.area(indice) == _ASSENTE:
            raise ErroreComando(f"non conosco l'area «{area}»")
        return indice

    async def _comanda(self, indice: int, lettera: str) -> tuple[bool, _Stato]:
        """Manda il comando e aspetta che l'area sia come le è stato chiesto.
        Torna (fatto, l'ultimo stato letto)."""
        for _ in range(INVII_DEL_COMANDO):
            codice, pagina = await self._chiedi("/statuslive.html", {"area": f"{indice:02d}", "value": lettera})
            if not 200 <= codice < 300:
                raise ErroreComando(f"HTTP {codice}")
            if _SEME.search(pagina):
                raise ErroreOccupata("la sessione col modulo è caduta mentre comandavo")
            for giro in range(CONTROLLI_DOPO_COMANDO):
                if giro:
                    await asyncio.sleep(ATTESA_DOPO_COMANDO)
                stato = await self._stato()
                if stato.area(indice) in _CONFERMANO[lettera]:
                    return True, stato
            # Con qualcosa di aperto non inserirà nemmeno alla seconda.
            if lettera != _DISINSERISCI and self._ferme(indice, stato) is not None:
                break
        return False, stato

    def _ferme(self, indice: int, stato: _Stato) -> list[str] | None:
        """Le zone aperte di quell'area, se ce ne sono; una lista vuota se
        l'area dice solo «non pronta»; None se niente la trattiene."""
        aperte = [zona.id for zona in _quadro(self._piano, stato).aperte((str(indice + 1),))]
        if aperte or stato.area(indice) == _NON_PRONTA:
            return aperte
        return None

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        lettera = _LETTERA_DEL_MODO.get(modo)
        if lettera is None:
            raise ErroreComando(f"quest'area non ha l'inserimento «{modo}»")
        async with self._filo:
            indice = await self._area(area)
            fatto, stato = await self._comanda(indice, lettera)
            if fatto:
                return
            # Non ha inserito, e non dice perché: se in quell'area c'è qualcosa
            # di aperto, è per quello.
            ferme = self._ferme(indice, stato)
        if ferme is not None:
            raise ZoneAperte(ferme or None)
        raise ErroreComando("la centrale non ha inserito l'area")

    async def disinserisci(self, area: str, codice: str | None) -> None:
        async with self._filo:
            fatto, _ = await self._comanda(await self._area(area), _DISINSERISCI)
        if not fatto:
            raise ErroreComando("la centrale non ha disinserito l'area")
