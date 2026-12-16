"""BTicino MyHOME, in rete di casa: l'antifurto letto attraverso il gateway OpenWebNet.

Sola lettura. L'antifurto MyHOME (le centrali 3485 e 3486 e le loro parenti)
sta sul bus dell'impianto; in rete di casa lo si raggiunge attraverso il
gateway (F454, MH202, MH200N…), che parla OpenWebNet: righe di testo sulla
porta 20000, ognuna chiusa da `##`.

 - Appena collegati il gateway dice `*#*1##` (sì; `*#*0##` è no). Gli si
   chiede una sessione: `*99*0##` per fare domande, `*99*1##` per ascoltare
   quello che passa sul bus.
 - Poi viene la password, in uno di tre modi, e quale lo sceglie il gateway.
   Nessuna: risponde subito sì (quando l'indirizzo di chi chiama è fra quelli
   di cui si fida). La password OPEN, di sole cifre: manda un numero
   (`*#603356072##`) e aspetta `*#<il conto fatto con la password>##`. La
   password con lettere e cifre: manda `*98*1##` (SHA-1) o `*98*2##`
   (SHA-256), gli si dice sì, manda un numero suo (Ra), gli si risponde con
   uno nostro e con la prova (`*#<Rb>*<prova>##`), e lui dà la sua prova di
   conoscere la password, che si controlla prima dell'ultimo sì. Numeri e
   prove viaggiano scritti in cifre, due per ogni cifra esadecimale.
 - L'antifurto è il «chi» 5. `*#5*0##` chiede come sta la centrale, `*#5*#N##`
   come sta la zona N (da 1 a 8); il gateway risponde con le righe di stato e
   chiude con sì (o con no, se quella cosa non c'è).
 - Le righe di stato sono `*5*<che cosa>*<dove>##`. Dove: vuoto, `*` o `0` è
   la centrale; `#N` è la zona N; due cifre `ZS` sono il sensore S della zona
   Z. Che cosa: 0 manutenzione, 1 attiva, 2 disattivata, 4 batteria guasta,
   5 batteria a posto, 6 manca la rete, 7 rete presente, 8 inserito,
   9 disinserito, 10 batteria scarica, 11 zona attiva, 18 zona non attiva
   (parzializzata), 12 allarme tecnico, 13 fine dell'allarme tecnico,
   15 intrusione, 16 manomissione, 17 antipanico, 31 allarme silenzioso.

Che cosa NON si può fare: inserire e disinserire. Le centrali rifiutano i
comandi d'inserimento mandati come righe del «chi» 5, qualunque sia il
gateway: l'integrazione MyHOME lo documenta (riportando l'assistenza BTicino)
e la sua libreria avverte che nessuna cattura mostra un comando accettato. Chi
inserisce da fuori lo fa con un comando ausiliario (`*9*…`) che l'installatore
ha legato a un'automazione della centrale: è diverso in ogni impianto, e qui
non c'è. Perciò l'area non offre nessun modo e i comandi rispondono di no,
senza mandare niente sul filo.

Come si traduce nel linguaggio comune:

 - un'area sola, tutto l'impianto: disinserita, inserita («fuori»), oppure
   «parziale» quando è inserita e una delle zone dichiarate non è attiva.
   «Casa» e «notte» sul bus non esistono;
 - le otto zone dell'antifurto MyHOME sono gruppi di sensori, e il bus non
   dice se una porta è aperta: dice se la zona è attiva (se no è `esclusa`) e
   quando in quella zona scatta un allarme. Una zona è quindi «aperta» solo
   mentre ha un allarme d'intrusione;
 - gli allarmi non stanno nella risposta alla domanda di stato: passano sul
   bus quando succedono. Per non perderli fra una lettura e l'altra si tiene
   aperta anche una sessione d'ascolto. Un allarme resta finché la centrale è
   inserita; uno arrivato a centrale disinserita (manomissione, antipanico) si
   vede per una lettura. L'allarme tecnico resta fino alla sua fine (13);
 - i nomi sul bus non ci sono: li scrive chi configura (`nomi`), e con i nomi
   dichiara quali zone l'impianto usa.

Un gateway senza centrale antifurto può rispondere lo stesso «disinserito»
(con il «dove» vuoto): da qui non si distingue.

La sessione delle domande si apre e si chiude a ogni lettura, così il gateway
— alcuni ne reggono una sola — resta libero per le altre app.

Sessioni, password e righe del «chi» 5 sono quelli della libreria `OWNd` di
anotherjulien (Apache-2.0) e della documentazione dell'integrazione `MyHOME`
di OpenWebNet-HA (Apache-2.0), lette come riferimento: vedi
`LICENZE-DI-RIFERIMENTO.txt`. Provata contro un gateway finto, non ancora su
uno vero.
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
import hmac
import re
import secrets
import socket

from ..modello import (
    Area,
    Campo,
    ErroreAccesso,
    ErroreCentrale,
    ErroreConnessione,
    ErroreOccupata,
    Marca,
    NonSiPuo,
    Quadro,
    StatoArea,
    Zona,
)

CONF_NOMI = "nomi"

PORTA = 20000
TEMPO_MASSIMO = 10
# Il gateway ha poche sessioni: se sono tutte prese si riprova, poco dopo.
RIPROVE_SE_OCCUPATO = 2
ATTESA_SE_OCCUPATO = 1.5
# Quante righe può avere una risposta prima di dire che qualcosa non va.
MASSIMO_RISPOSTE = 64
# Le zone dell'antifurto MyHOME vanno da 1 a 8.
ZONE = 8
AREA = "0"

_SI = "*#*1##"
_NO = "*#*0##"
_FINE = b"##"
_DI_COMANDO = 0
_DI_ASCOLTO = 1
_STATO_DELLA_CENTRALE = "*#5*0##"

_NUMERO = re.compile(r"\*#(\d{4,})##")
_SCEGLIE_LA_PROVA = re.compile(r"\*98\*(\d)##")
# `*5*<che cosa>*<dove>##`; i parametri dopo `#` non servono.
_STATO = re.compile(r"\*5\*(\d+)(?:#\d+)*\*(\*|#?\d*)(?:#\d+)*##")
_ALGORITMO = {"1": "sha1", "2": "sha256"}
# Le due parole che il gateway vuole dentro la prova di chi chiama.
_PAROLE_DELLA_PROVA = "736F70653E636F70653E"

# Che cosa dice una riga di stato.
_MANUTENZIONE, _DISATTIVATA, _INSERITA, _DISINSERITA = 0, 2, 8, 9
_BATTERIA_GUASTA, _BATTERIA_A_POSTO, _BATTERIA_SCARICA = 4, 5, 10
_SENZA_RETE, _CON_LA_RETE = 6, 7
_ZONA_ATTIVA, _ZONA_NON_ATTIVA = 11, 18
_TECNICO, _FINE_DEL_TECNICO = 12, 13
_INTRUSIONE, _MANOMISSIONE, _ANTIPANICO, _SILENZIOSO = 15, 16, 17, 31

_SOLA_LETTURA = (
    "l'antifurto BTicino da qui si può solo leggere: la centrale non accetta dal gateway "
    "né inserimenti né disinserimenti"
)


# --- Le password ---------------------------------------------------------------


def _password_open(password: str, numero: str) -> int:
    """Il conto della password OPEN: il numero del gateway dice, cifra per
    cifra, come rimescolare i 32 bit della password."""
    tutti = 0xFFFFFFFF
    valore = 0
    partito = False
    for cifra in numero:
        # Gli zeri in testa non contano: si parte dalla prima cifra che non lo è.
        if cifra != "0" and not partito:
            valore = int(password) & tutti
            partito = True
        if cifra in "123":
            passi = {"1": 7, "2": 4, "3": 3}[cifra]
            valore = (valore >> passi | valore << (32 - passi)) & tutti
        elif cifra in "456":
            passi = {"4": 1, "5": 5, "6": 12}[cifra]
            valore = (valore << passi | valore >> (32 - passi)) & tutti
        elif cifra in "78":
            a, b, c, d = valore.to_bytes(4, "big")
            valore = int.from_bytes(bytes((d, a, c, b) if cifra == "7" else (c, d, b, a)), "big")
        elif cifra == "9":
            valore = ~valore & tutti
    return valore


def _in_cifre(esadecimale: str) -> str:
    """`a1` → `1001`: ogni cifra esadecimale scritta con due cifre."""
    return "".join(f"{int(cifra, 16):02d}" for cifra in esadecimale)


def _da_cifre(cifre: str) -> str:
    """`1001` → `a1`. Alza `ValueError` se non sono coppie da 00 a 15."""
    if len(cifre) % 2:
        raise ValueError("cifre spaiate")
    valori = [int(cifre[i : i + 2]) for i in range(0, len(cifre), 2)]
    if any(valore > 15 for valore in valori):
        raise ValueError("non è una cifra esadecimale")
    return "".join(f"{valore:x}" for valore in valori)


def _impronta(algoritmo: str, testo: str) -> str:
    return hashlib.new(algoritmo, testo.encode()).hexdigest()


def _prova_nostra(algoritmo: str, password: str, ra: str, rb: str) -> str:
    """La prova che chi chiama conosce la password. `ra` e `rb` in cifre, e in cifre torna."""
    testo = _da_cifre(ra) + _da_cifre(rb) + _PAROLE_DELLA_PROVA + _impronta(algoritmo, password)
    return _in_cifre(_impronta(algoritmo, testo))


def _prova_del_gateway(algoritmo: str, password: str, ra: str, rb: str) -> str:
    """La prova che il gateway deve dare in cambio: la stessa, senza le due parole."""
    return _in_cifre(_impronta(algoritmo, _da_cifre(ra) + _da_cifre(rb) + _impronta(algoritmo, password)))


# --- Il filo -------------------------------------------------------------------


class _Chiuso(ErroreConnessione):
    """Il gateway ha chiuso il collegamento."""


class _Filo:
    """Un collegamento col gateway, una riga per volta."""

    def __init__(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        self._lettore = lettore
        self._scrittore = scrittore

    async def leggi(self, *, senza_fretta: bool = False) -> str:
        """La prossima riga. `senza_fretta` è per chi ascolta: sul bus può non passare niente per ore."""
        try:
            async with asyncio.timeout(None if senza_fretta else TEMPO_MASSIMO):
                grezza = await self._lettore.readuntil(_FINE)
            return grezza.decode("ascii")
        except TimeoutError as err:
            raise ErroreConnessione("il gateway non risponde") from err
        except (asyncio.IncompleteReadError, ConnectionError) as err:
            raise _Chiuso("il gateway ha chiuso il collegamento") from err
        except (OSError, asyncio.LimitOverrunError, UnicodeDecodeError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err

    async def scrivi(self, riga: str) -> None:
        try:
            self._scrittore.write(riga.encode("ascii"))
            async with asyncio.timeout(TEMPO_MASSIMO):
                await self._scrittore.drain()
        except ConnectionError as err:
            raise _Chiuso("il gateway ha chiuso il collegamento") from err
        except (OSError, TimeoutError, UnicodeEncodeError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err

    def tieni_vivo(self) -> None:
        """Fa controllare al sistema che dall'altra parte ci sia ancora qualcuno:
        una sessione d'ascolto morta in silenzio non se ne accorgerebbe mai."""
        presa = self._scrittore.get_extra_info("socket")
        with contextlib.suppress(OSError, AttributeError):
            presa.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)
            presa.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPIDLE, 30)
            presa.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPINTVL, 10)
            presa.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPCNT, 3)

    async def chiudi(self) -> None:
        self._scrittore.close()
        with contextlib.suppress(OSError, TimeoutError):
            async with asyncio.timeout(1):
                await self._scrittore.wait_closed()


async def _con_la_prova(filo: _Filo, password: str, quale: str) -> None:
    """La password con lettere e cifre: ci si dà la prova a vicenda."""
    algoritmo = _ALGORITMO.get(quale)
    if algoritmo is None:
        raise ErroreConnessione(f"il gateway chiede una prova che non conosco ({quale})")
    if not password:
        await filo.scrivi(_NO)
        raise ErroreAccesso("il gateway chiede la password")
    if not password.isascii():
        raise ErroreAccesso("la password ha lettere che il gateway non accetta")
    await filo.scrivi(_SI)
    numero = _NUMERO.fullmatch(await filo.leggi())
    if numero is None:
        raise ErroreConnessione("il gateway non ha mandato il suo numero")
    ra = numero[1]
    rb = _in_cifre(secrets.token_hex(hashlib.new(algoritmo).digest_size))
    try:
        nostra = _prova_nostra(algoritmo, password, ra, rb)
        sua = _prova_del_gateway(algoritmo, password, ra, rb)
    except ValueError as err:
        raise ErroreConnessione(f"il numero del gateway non si legge: {err}") from err
    await filo.scrivi(f"*#{rb}*{nostra}##")
    risposta = await filo.leggi()
    if risposta == _NO:
        raise ErroreAccesso("il gateway ha rifiutato la password")
    numero = _NUMERO.fullmatch(risposta)
    if numero is None or not hmac.compare_digest(numero[1], sua):
        with contextlib.suppress(ErroreCentrale):
            await filo.scrivi(_NO)
        raise ErroreConnessione("chi risponde non ha dimostrato di conoscere la password: non è il gateway")
    await filo.scrivi(_SI)


async def _con_la_password_open(filo: _Filo, password: str, numero: str) -> None:
    if not password:
        raise ErroreAccesso("il gateway chiede la password OPEN")
    if not (password.isascii() and password.isdigit()):
        raise ErroreAccesso("il gateway chiede la password OPEN, che è di sole cifre")
    await filo.scrivi(f"*#{_password_open(password, numero)}##")
    risposta = await filo.leggi()
    if risposta == _NO:
        raise ErroreAccesso("il gateway ha rifiutato la password OPEN")
    if risposta != _SI:
        raise ErroreConnessione("risposta che non capisco dopo la password")


async def _presentati(filo: _Filo, password: str, genere: int) -> None:
    """Chiede la sessione e dà la password nel modo che il gateway sceglie."""
    try:
        saluto = await filo.leggi()
        if saluto == _NO:
            raise ErroreOccupata("il gateway non accetta altre sessioni")
        if saluto != _SI:
            raise ErroreConnessione("a quell'indirizzo non risponde un gateway OpenWebNet")
        await filo.scrivi(f"*99*{genere}##")
        risposta = await filo.leggi()
        if risposta == _SI:
            return
        if risposta == _NO:
            raise ErroreOccupata("il gateway ha rifiutato la sessione: forse ne ha già troppe aperte")
        if prova := _SCEGLIE_LA_PROVA.fullmatch(risposta):
            await _con_la_prova(filo, password, prova[1])
        elif numero := _NUMERO.fullmatch(risposta):
            await _con_la_password_open(filo, password, numero[1])
        else:
            raise ErroreConnessione("risposta che non capisco alla richiesta di sessione")
    except _Chiuso as err:
        # Chiudere a metà dell'accesso è il modo di alcuni gateway di dire che
        # le sessioni sono finite: non è un no alla password.
        raise ErroreOccupata(
            "il gateway ha chiuso il collegamento durante l'accesso: forse ha già tutte le sessioni prese"
        ) from err


async def _entra(host: str, porta: int, password: str, genere: int) -> _Filo:
    """Si collega e apre una sessione, di comando o d'ascolto."""
    try:
        async with asyncio.timeout(TEMPO_MASSIMO):
            lettore, scrittore = await asyncio.open_connection(host, porta)
    except (OSError, TimeoutError) as err:
        raise ErroreConnessione(str(err) or type(err).__name__) from err
    filo = _Filo(lettore, scrittore)
    try:
        await _presentati(filo, password, genere)
    except BaseException:
        await filo.chiudi()
        raise
    return filo


async def _domanda(filo: _Filo, riga: str) -> tuple[list[str], bool]:
    """Una domanda. Torna le righe della risposta, e se il gateway ha chiuso con un sì."""
    await filo.scrivi(riga)
    risposte: list[str] = []
    while len(risposte) <= MASSIMO_RISPOSTE:
        risposta = await filo.leggi()
        if risposta in (_SI, _NO):
            return risposte, risposta == _SI
        risposte.append(risposta)
    raise ErroreConnessione("il gateway non finisce più di rispondere")


# --- Quello che la centrale ha detto ---------------------------------------------


class _Memoria:
    """Lo stato dell'antifurto, messo insieme riga dopo riga: quelle delle
    risposte e quelle sentite passare sul bus."""

    def __init__(self) -> None:
        self.inserita: bool | None = None
        # In questa lettura la centrale ha detto se è inserita o no.
        self.detto = False
        self.attive: dict[int, bool] = {}
        # Le zone di cui si è avuta notizia dall'inizio di questa lettura.
        self.rinfrescate: set[int] = set()
        # Le zone con un'intrusione o una manomissione; 0 quando non si sa quale.
        self.intrusioni: set[int] = set()
        self.manomissioni: set[int] = set()
        # Antipanico e allarme silenzioso: sono dell'impianto, non di una zona.
        self.generale = False
        # I «dove» con un allarme tecnico in corso, e quelli con la batteria giù.
        self.tecnici: set[str] = set()
        self.batterie: set[str] = set()
        self.batteria_detta = False
        self.senza_rete: bool | None = None
        # È arrivato un allarme che nessuna lettura ha ancora mostrato.
        self.fresco = False

    def nuova_lettura(self) -> None:
        self.detto = False
        self.rinfrescate.clear()

    @staticmethod
    def _dove(dove: str) -> tuple[bool, int | None]:
        """(è la centrale, la zona se è di una zona)."""
        if dove in ("", "*"):
            return True, None
        if dove.startswith("#"):
            numero = int(dove[1:]) if dove[1:] else 0
            return False, numero if 1 <= numero <= ZONE else None
        if len(dove) == 1:
            return True, None
        # Due cifre: la zona e il suo sensore. La zona 0 è quella degli ingressi.
        numero = int(dove[0])
        return False, numero if 1 <= numero <= ZONE else None

    def senti(self, riga: str) -> None:
        """Una riga del «chi» 5; tutto il resto che passa sul bus non riguarda l'antifurto."""
        stato = _STATO.fullmatch(riga)
        if stato is None:
            return
        cosa, dove = int(stato[1]), stato[2]
        centrale, zona = self._dove(dove)
        if cosa == _INSERITA and centrale:
            self.inserita, self.detto = True, True
        elif cosa in (_DISINSERITA, _MANUTENZIONE, _DISATTIVATA) and centrale:
            self.inserita, self.detto = False, True
        elif cosa in (_ZONA_ATTIVA, _ZONA_NON_ATTIVA) and zona is not None:
            self.attive[zona] = cosa == _ZONA_ATTIVA
            self.rinfrescate.add(zona)
        elif cosa in (_BATTERIA_GUASTA, _BATTERIA_SCARICA):
            self.batterie.add(dove)
            self.batteria_detta = True
        elif cosa == _BATTERIA_A_POSTO:
            self.batterie.discard(dove)
            self.batteria_detta = True
        elif cosa in (_SENZA_RETE, _CON_LA_RETE):
            self.senza_rete = cosa == _SENZA_RETE
        elif cosa == _INTRUSIONE:
            self.intrusioni.add(zona or 0)
            self.fresco = True
        elif cosa == _MANOMISSIONE:
            self.manomissioni.add(zona or 0)
            self.fresco = True
        elif cosa in (_ANTIPANICO, _SILENZIOSO):
            self.generale = True
            self.fresco = True
        elif cosa == _TECNICO:
            self.tecnici.add(dove)
        elif cosa == _FINE_DEL_TECNICO:
            if centrale:
                self.tecnici.clear()
            else:
                self.tecnici.discard(dove)

    def smaltisci(self) -> None:
        """Prima di ogni quadro. Un allarme resta finché la centrale è
        inserita; a centrale disinserita se ne va, ma solo dopo essere stato
        mostrato almeno in una lettura."""
        if self.inserita is False and not self.fresco:
            self.intrusioni.clear()
            self.manomissioni.clear()
            self.generale = False
        self.fresco = False

    @property
    def in_allarme(self) -> bool:
        return bool(self.intrusioni or self.manomissioni or self.generale or self.tecnici)


def _nomi(testo: str) -> dict[int, str]:
    """`0=Casa, 1=Porta ingresso, 3` → i nomi per numero: 0 è l'impianto, da 1
    a 8 le zone. Un numero senza nome dichiara la zona e basta; quello che non
    si capisce si salta."""
    nomi: dict[int, str] = {}
    for pezzo in re.split(r"[,;\n]+", testo):
        numero, _, nome = re.sub(r"[:=]", "=", pezzo, count=1).partition("=")
        numero = numero.strip()
        if numero.isascii() and numero.isdigit() and int(numero) <= ZONE:
            nomi[int(numero)] = nome.strip()
    return nomi


# --- La marca ------------------------------------------------------------------


class Bticino(Marca):
    CHIAVE = "bticino"
    NOME = "BTicino"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        # Vuota quando il gateway si fida dell'indirizzo di chi chiama.
        Campo("password", genere="segreto", obbligatorio=False, credenziale=True),
        Campo(CONF_NOMI, obbligatorio=False),
    )
    # Ogni lettura è una domanda che il gateway porta sul bus: senza fretta.
    # Gli allarmi non aspettano la lettura, li raccoglie l'ascolto.
    INTERVALLO = 15
    ESCLUDE_ZONE = False
    # Non si comanda, quindi un codice non c'è.
    VUOLE_CODICE = False
    COME = "local_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        self._host = str(self.dati["host"]).strip("[]")
        self._porta = int(self.dati.get("port") or PORTA)
        self._password = str(self.dati.get("password") or "")
        nomi = _nomi(str(self.dati.get(CONF_NOMI) or ""))
        self._nome_dell_impianto = nomi.pop(0, "")
        self._nomi_delle_zone = nomi
        self._memoria = _Memoria()
        self._ascolto: asyncio.Task[None] | None = None
        # Una lettura è già andata a buon fine.
        self._letta = False

    # --- Le sessioni -----------------------------------------------------------

    async def _sessione_di_comando(self) -> _Filo:
        riprove = 0
        while True:
            try:
                return await _entra(self._host, self._porta, self._password, _DI_COMANDO)
            except ErroreOccupata:
                if riprove >= RIPROVE_SE_OCCUPATO:
                    raise
            riprove += 1
            await asyncio.sleep(ATTESA_SE_OCCUPATO)

    async def _ascolta(self) -> None:
        """Apre la sessione d'ascolto, se non c'è o è caduta. Un gateway che
        non ne dà una non impedisce di leggere: gli allarmi non si sentiranno,
        e si riprova alla lettura dopo."""
        if self._ascolto is not None and not self._ascolto.done():
            return
        await self._smetti_di_ascoltare()
        try:
            filo = await _entra(self._host, self._porta, self._password, _DI_ASCOLTO)
        except ErroreOccupata:
            return
        filo.tieni_vivo()
        self._ascolto = asyncio.create_task(self._senti_tutto(filo), name=f"gdahome_antifurto bticino {self._host}")

    async def _senti_tutto(self, filo: _Filo) -> None:
        try:
            while True:
                self._memoria.senti(await filo.leggi(senza_fretta=True))
        except ErroreCentrale:
            # Caduta: il gateway ogni tanto le sessioni le rinnova. Si riapre
            # alla lettura dopo.
            pass
        finally:
            await filo.chiudi()

    async def _smetti_di_ascoltare(self) -> None:
        compito, self._ascolto = self._ascolto, None
        if compito is None:
            return
        compito.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await compito

    async def chiudi(self) -> None:
        await self._smetti_di_ascoltare()

    # --- Le letture ------------------------------------------------------------

    async def leggi(self) -> Quadro:
        try:
            # Prima l'ascolto, poi la domanda: così fra le due non si perde niente.
            await self._ascolta()
            quadro = await self._interroga()
        except BaseException:
            # Finché una lettura non è riuscita nessuno sa di dover chiamare
            # `chiudi`: l'ascolto non deve restare appeso al gateway.
            if not self._letta:
                await self._smetti_di_ascoltare()
            raise
        return quadro

    async def _interroga(self) -> Quadro:
        memoria = self._memoria
        memoria.nuova_lettura()
        filo = await self._sessione_di_comando()
        try:
            righe, _ = await _domanda(filo, _STATO_DELLA_CENTRALE)
            for riga in righe:
                memoria.senti(riga)
            # Le zone dichiarate di cui la centrale non ha parlato si chiedono una per una.
            for zona in sorted(set(self._nomi_delle_zone) - memoria.rinfrescate):
                righe, _ = await _domanda(filo, f"*#5*#{zona}##")
                for riga in righe:
                    memoria.senti(riga)
                if zona not in memoria.rinfrescate:
                    memoria.attive.pop(zona, None)
        finally:
            await filo.chiudi()
        if not memoria.detto:
            if self._letta:
                raise ErroreConnessione("il gateway non dice più se l'antifurto è inserito")
            # Risponde, ma di un antifurto non sa niente: nessuna area.
            return Quadro(aree=(), zone=(), modello="MyHOME")
        self._letta = True
        return self._quadro()

    def _quadro(self) -> Quadro:
        memoria = self._memoria
        memoria.smaltisci()
        dichiarate = self._nomi_delle_zone
        if memoria.in_allarme:
            stato = StatoArea.ALLARME
        elif not memoria.inserita:
            stato = StatoArea.DISINSERITA
        elif any(memoria.attive.get(zona) is False for zona in dichiarate):
            stato = StatoArea.PARZIALE
        else:
            stato = StatoArea.FUORI
        # Senza nomi, le zone sono quelle di cui la centrale ha parlato.
        numeri = dichiarate or (set(memoria.attive) | memoria.intrusioni | memoria.manomissioni) - {0}
        zone = tuple(
            Zona(
                id=str(numero),
                numero=numero,
                nome=dichiarate.get(numero, ""),
                aperta=numero in memoria.intrusioni,
                esclusa=None if numero not in memoria.attive else not memoria.attive[numero],
                allarme=numero in memoria.intrusioni,
                sabotaggio=numero in memoria.manomissioni,
                aree=(AREA,),
            )
            for numero in sorted(numeri)
        )
        guasti = {"sabotaggio": bool(memoria.manomissioni)}
        if memoria.batteria_detta:
            guasti["batteria"] = bool(memoria.batterie)
        if memoria.senza_rete is not None:
            guasti["rete"] = memoria.senza_rete
        return Quadro(
            aree=(Area(id=AREA, nome=self._nome_dell_impianto, stato=stato, modi=()),),
            zone=zone,
            modello="MyHOME",
            guasti=guasti,
        )

    # --- I comandi -------------------------------------------------------------

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        raise NonSiPuo(_SOLA_LETTURA)

    async def disinserisci(self, area: str, codice: str | None) -> None:
        raise NonSiPuo(_SOLA_LETTURA)
