"""RISCO, in rete di casa: il collegamento locale delle centrali LightSYS,
LightSYS Plus, ProSYS Plus e della famiglia Agility.

La centrale ascolta su una porta TCP (di serie la 1000) e parla a comandi di
testo, uno per trama. Non è RISCO Cloud: qui si va dritti alla centrale.

Una trama è `STX [DC1] corpo ETX`:

 - il corpo è `<numero a due cifre><comando> ETB <CRC>`; il CRC è il CRC-16
   «Modbus» (polinomio 0xA001, partenza 0xFFFF) di tutto quello che lo
   precede, ETB compreso, scritto in quattro cifre esadecimali maiuscole;
 - con DC1 (0x11) dopo STX il corpo è cifrato: ogni byte in XOR con una
   sequenza di 255 byte che nasce dall'identificativo della centrale;
 - dentro il corpo STX, ETX e DLE viaggiano preceduti da un DLE.

I numeri da 1 a 49 sono di chi chiede, e la risposta torna con lo stesso
numero: il valore dopo `=`, oppure `ACK`, oppure un no (`N06`, `N12`, …). Dal
50 in su sono le trame che la centrale manda da sé quando qualcosa cambia: a
quelle si risponde `ACK` con lo stesso numero, e basta.

Si entra così: `RID` dà l'identificativo (da cui la cifratura), `LCL` dice che
si è in rete di casa, `RMT=<codice d'accesso>` apre la sessione. Da quando la
centrale risponde cifrato, le si scrive cifrato. Si esce con `DCN`.

Poi si chiede: `PNLCNF` e `FSVER?` (che centrale è, e quanto è grande),
`PSTT<n>?` e `PLBL<n>?` per le partizioni, `ZTYPE*<n>?`, `ZLNKTYP<n>?`,
`ZSTT*<n>?`, `ZLBL*<n>?` e `ZPART&*<n>?` per le zone, `SSTT?` per la centrale.
Gli stati sono lettere: c'è la lettera, c'è la cosa (`A` inserita, `H`
inserita «in casa», `a` in allarme, `R` pronta, `E` esiste; per le zone `O`
aperta, `Y` esclusa, `a` allarme, `T` sabotaggio). E si comanda: `ARM=<n>`,
`STAY=<n>`, `DISARM=<n>`, `ZBYPAS=<zona>` (che scambia: esclusa ↔ ripresa).

«Fuori» è `ARM`, «Casa» è `STAY`. Una «Notte» questo protocollo non ce l'ha: i
gruppi (A, B, C, D) si vedono (un'area inserita solo a gruppi è «su misura») ma da qui
non si comandano. Il tempo d'uscita la centrale non lo dice.

Il codice: la centrale non ne chiede uno a ogni comando, comanda chi ha aperto
la sessione col codice d'accesso. Perciò il codice che arriva con un comando
si confronta qui con quello d'accesso, e se non è quello il comando non parte.

Fra una lettura e l'altra il filo resta aperto: un `CLOCK` ogni pochi secondi
lo tiene vivo, e le trame che la centrale manda da sé hanno subito il loro
`ACK`. Se cade, la lettura dopo lo riapre — non prima di qualche secondo,
perché la centrale deve dimenticare la cifratura della sessione di prima.

Trame, comandi, lettere di stato e codici d'errore sono quelli delle librerie
`pyrisco` di On Freund (MIT) e `risco-lan-bridge` di TJForc (MIT), lette come
riferimento: vedi `LICENZE-DI-RIFERIMENTO.txt`. Provata contro una centrale
finta, non ancora su una vera.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Iterable
import contextlib
from dataclasses import dataclass
import hmac
import logging
import time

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
    NonSiPuo,
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

_LOGGER = logging.getLogger(__name__)

PORTA = 1000
TEMPO_COLLEGAMENTO = 10
# Quanto si aspetta la risposta a un comando.
TEMPO_MASSIMO = 10
# Quanto si aspetta il saluto (`DCN`) e la chiusura del filo.
TEMPO_DI_CHIUSURA = 2
# Ogni quanto un `CLOCK`, se nel frattempo non si è chiesto altro.
BATTITO = 5.0
# Dopo una chiusura la centrale vuole un momento prima di una sessione nuova.
PAUSA_PRIMA_DI_RICOLLEGARSI = 5.0
# Se per così tanto nessuno chiede più niente (la lettura più rada è ogni
# cinque minuti), chi teneva il filo non c'è più: lo si lascia libero.
ABBANDONO = 900.0
# Quanti comandi alla volta aspettano la loro risposta.
IN_FILA = 4

STX = b"\x02"
ETX = b"\x03"
DLE = b"\x10"
# Dopo STX: il corpo è cifrato.
CIFRATA = b"\x11"
# Fra il comando e il suo CRC.
ETB = b"\x17"

# I numeri di chi chiede; dal 50 in su parla la centrale.
_PRIMO_NUMERO, _ULTIMO_NUMERO = 1, 49
_LUNGA = 255

_NO_AL_CODICE = "N06"
_NON_PRONTA = "N12"
# In programmazione, occupata, in apprendimento radio, in aggiornamento.
_PRESA = frozenset({"N11", "N16", "N18", "N24"})
_SIGNIFICATO = {
    "N01": "errore",
    "N04": "CRC sbagliato",
    "N05": "parametro non valido",
    "N06": "valore non valido",
    "N07": "impianto inserito",
    "N08": "impianto in allarme",
    "N10": "la centrale non è in programmazione",
    "N11": "la centrale è in programmazione",
    "N12": "non pronta all'inserimento",
    "N13": "errore generale",
    "N14": "il dispositivo non fa questa operazione",
    "N16": "la centrale è occupata",
    "N18": "la centrale è in apprendimento radio",
    "N19": "il dispositivo non esiste",
    "N24": "la centrale è in aggiornamento",
}

_COMANDO_DEL_MODO = {"fuori": "ARM", "casa": "STAY"}

# Quanto è grande ogni famiglia: (nome, zone, partizioni). Le zone di alcune
# crescono col firmware: vedi `_taglia`.
_FAMIGLIE: dict[str, tuple[str, int, int]] = {
    "RW032": ("Agility 4", 32, 3),
    "RW132": ("Agility", 36, 3),
    "RW232": ("WiComm", 36, 3),
    "RW332": ("WiComm Pro", 36, 3),
    "RP432": ("LightSYS", 32, 4),
    "RP432MP": ("LightSYS Plus", 512, 32),
    "RW432MPV": ("LightSYS Air", 128, 32),
    "RP512": ("ProSYS Plus", 64, 32),
}

# Le lettere di `SSTT`, per voce: scatola o sirena manomesse; manca la rete;
# batteria scarica; linea telefonica, orologio, disturbo radio, ausiliaria,
# bus, sirena, vigilanza che non risponde.
_GUASTI = {"sabotaggio": "XY", "rete": "A", "batteria": "B", "guasto": "PCJURE123"}


# --- Le trame ------------------------------------------------------------------


def _tabella_crc() -> tuple[int, ...]:
    tabella = []
    for byte in range(256):
        resto = byte
        for _ in range(8):
            resto = (resto >> 1) ^ 0xA001 if resto & 1 else resto >> 1
        tabella.append(resto)
    return tuple(tabella)


_CRC = _tabella_crc()


def crc(dati: bytes) -> str:
    """Il CRC di un corpo, come viaggia: quattro cifre esadecimali maiuscole."""
    resto = 0xFFFF
    for byte in dati:
        resto = (resto >> 8) ^ _CRC[(resto ^ byte) & 0xFF]
    return f"{resto:04X}"


def chiave_di(identificativo: int) -> bytes:
    """La sequenza con cui si cifra, dall'identificativo della centrale.

    È un registro a scorrimento di 16 bit: a ogni passo entra da destra la
    parità dei bit 1, 2, 4 e 15, e il byte basso è il byte della sequenza.
    L'identificativo 0 dà tutti zeri: cifrare non cambia niente.
    """
    registro = identificativo & 0xFFFF
    sequenza = bytearray(_LUNGA)
    if not registro:
        return bytes(sequenza)
    for posto in range(_LUNGA):
        entra = ((registro >> 1) ^ (registro >> 2) ^ (registro >> 4) ^ (registro >> 15)) & 1
        registro = ((registro << 1) | entra) & 0xFFFF
        sequenza[posto] = registro & 0xFF
    return bytes(sequenza)


def _maschera(corpo: bytes, chiave: bytes) -> bytes:
    if len(corpo) > len(chiave):
        raise ValueError("trama più lunga della chiave")
    return bytes(byte ^ k for byte, k in zip(corpo, chiave, strict=False))


def _con_le_fughe(corpo: bytes) -> bytes:
    protetti = STX + ETX + DLE
    return b"".join(DLE + bytes((byte,)) if byte in protetti else bytes((byte,)) for byte in corpo)


def _senza_le_fughe(corpo: bytes) -> bytes:
    pulito = bytearray()
    posto = 0
    while posto < len(corpo):
        if corpo[posto] == DLE[0]:
            posto += 1
            if posto == len(corpo):
                raise ValueError("un DLE in fondo, da solo")
        pulito.append(corpo[posto])
        posto += 1
    return bytes(pulito)


def componi(numero: int, comando: str, chiave: bytes | None = None) -> bytes:
    """La trama di un comando; con la `chiave`, cifrata."""
    corpo = f"{numero:02d}{comando}".encode() + ETB
    corpo += crc(corpo).encode()
    if chiave is None:
        return STX + _con_le_fughe(corpo) + ETX
    return STX + CIFRATA + _con_le_fughe(_maschera(corpo, chiave)) + ETX


def scomponi(trama: bytes, chiave: bytes | None = None) -> tuple[int | None, str, bool]:
    """Da una trama: (numero, testo, se era cifrata).

    Il numero è `None` per un no che la centrale manda senza numero. Alza
    `ValueError` se la trama non si legge: tronca, cifrata senza che ci sia
    ancora la chiave, o col CRC che non torna.
    """
    if len(trama) < 3 or trama[:1] != STX or trama[-1:] != ETX:
        raise ValueError("non è una trama")
    cifrata = trama[1:2] == CIFRATA
    corpo = _senza_le_fughe(trama[2 if cifrata else 1 : -1])
    if cifrata:
        if chiave is None:
            raise ValueError("cifrata, e la chiave non c'è ancora")
        corpo = _maschera(corpo, chiave)
    testo, separatore, firma = corpo.rpartition(ETB)
    if not separatore or firma != crc(testo + ETB).encode():
        raise ValueError("il CRC non torna")
    parole = testo.decode("utf-8", errors="replace")
    if parole[:1] in ("N", "B"):
        return None, parole, cifrata
    if len(parole) < 2 or not parole[:2].isdecimal():
        raise ValueError("manca il numero")
    return int(parole[:2]), parole[2:], cifrata


async def _leggi_trama(lettore: asyncio.StreamReader) -> bytes:
    """Fino all'ETX che chiude: uno preceduto da un numero dispari di DLE è un dato."""
    trama = await lettore.readuntil(ETX)
    while (len(trama) - 1 - len(trama[:-1].rstrip(DLE))) % 2:
        trama += await lettore.readuntil(ETX)
    return trama


# --- Il filo -------------------------------------------------------------------


class _Rifiuto(ErroreComando):
    """La centrale ha risposto con un no: `codice` è quel no (`N12`)."""

    def __init__(self, codice: str) -> None:
        significato = _SIGNIFICATO.get(codice)
        super().__init__(f"{significato} ({codice})" if significato else f"la centrale ha risposto {codice}")
        self.codice = codice


# Quando si è chiuso l'ultimo filo con ogni centrale: vale per tutte le
# istanze, perché la procedura guidata e la voce ne usano una ciascuna.
_chiusa_alle: dict[tuple[str, int], float] = {}


class _Sessione:
    """Un collegamento aperto: scrive i comandi, e a ognuno ridà la sua risposta."""

    def __init__(self, host: str, porta: int) -> None:
        self._dove = (host, porta)
        self._lettore: asyncio.StreamReader | None = None
        self._scrittore: asyncio.StreamWriter | None = None
        self._chiave: bytes | None = None
        self._cifra = False
        self._attese: dict[int, asyncio.Future[str]] = {}
        # Numeri di comandi lasciati a metà: non si riusano finché la loro
        # risposta non è passata.
        self._sospesi: set[int] = set()
        self._numero = 0
        self._posti = asyncio.Semaphore(IN_FILA)
        self._ascolto: asyncio.Task[None] | None = None
        self._battito: asyncio.Task[None] | None = None
        self._ultimo_scambio = 0.0
        self._ultima_richiesta = time.monotonic()
        self._perche = "non collegata"

    @property
    def viva(self) -> bool:
        return self._scrittore is not None

    async def apri(self, codice: str) -> None:
        pausa = _chiusa_alle.get(self._dove, float("-inf")) + PAUSA_PRIMA_DI_RICOLLEGARSI - time.monotonic()
        if pausa > 0:
            await asyncio.sleep(pausa)
        try:
            async with asyncio.timeout(TEMPO_COLLEGAMENTO):
                self._lettore, self._scrittore = await asyncio.open_connection(*self._dove)
        except (OSError, TimeoutError, ValueError) as err:
            # `ValueError` è un nome che non può essere un indirizzo.
            raise ErroreConnessione(str(err) or type(err).__name__) from err
        self._ascolto = asyncio.create_task(self._ascolta(self._lettore))
        try:
            await self._entra(codice)
        except BaseException:
            self.tronca("l'accesso non è riuscito")
            raise
        self._battito = asyncio.create_task(self._batti())

    async def _entra(self, codice: str) -> None:
        try:
            self._chiave = chiave_di(int(await self.valore("RID"), 16))
            if await self.chiedi("LCL") != "ACK":
                raise ErroreConnessione("la centrale non ha accettato il collegamento locale")
            try:
                risposta = await self.chiedi(f"RMT={codice}")
            except _Rifiuto as no:
                if no.codice == _NO_AL_CODICE:
                    raise ErroreAccesso("la centrale ha rifiutato il codice d'accesso") from no
                raise
            if risposta != "ACK":
                raise ErroreConnessione(f"risposta inattesa all'accesso: {risposta}")
        except _Rifiuto as no:
            raise ErroreConnessione(f"la centrale non fa entrare: {no}") from no
        except ValueError as err:
            raise ErroreConnessione("identificativo della centrale che non capisco") from err

    async def chiudi(self) -> None:
        """Saluta, se c'è ancora qualcuno, e chiude."""
        if self.viva:
            with contextlib.suppress(ErroreCentrale, TimeoutError):
                async with asyncio.timeout(TEMPO_DI_CHIUSURA):
                    await self._scambia("DCN")
        scrittore = self._scrittore
        compiti = [c for c in (self._ascolto, self._battito) if c is not None and c is not asyncio.current_task()]
        self.tronca("chiusa")
        if compiti:
            await asyncio.gather(*compiti, return_exceptions=True)
        if scrittore is not None:
            with contextlib.suppress(OSError, TimeoutError):
                async with asyncio.timeout(TEMPO_DI_CHIUSURA):
                    await scrittore.wait_closed()

    def tronca(self, perche: str) -> None:
        """Chiude subito, senza aspettare niente: chi aspettava una risposta lo sa."""
        scrittore, self._scrittore = self._scrittore, None
        if scrittore is None:
            return
        self._lettore = None
        self._perche = perche
        _chiusa_alle[self._dove] = time.monotonic()
        for attesa in self._attese.values():
            if not attesa.done():
                attesa.set_exception(ErroreConnessione(perche))
                # Chi l'aspettava può essere stato fermato nel frattempo: letta
                # qui, nessuno la troverà «mai ritirata».
                attesa.exception()
        self._attese.clear()
        for compito in (self._ascolto, self._battito):
            if compito is not None and compito is not asyncio.current_task():
                compito.cancel()
        if scrittore.transport.get_write_buffer_size():
            # `close()` aspetterebbe di svuotare quello che un filo morto non prende.
            scrittore.transport.abort()
        else:
            scrittore.close()

    # --- Chiedere --------------------------------------------------------------

    def _prossimo(self) -> int:
        for _ in range(_ULTIMO_NUMERO):
            self._numero = self._numero + 1 if self._numero < _ULTIMO_NUMERO else _PRIMO_NUMERO
            if self._numero not in self._attese and self._numero not in self._sospesi:
                return self._numero
        raise ErroreConnessione("troppe risposte mancanti")

    def _scrivi(self, numero: int, comando: str) -> None:
        if self._scrittore is None:
            raise ErroreConnessione(self._perche)
        try:
            self._scrittore.write(componi(numero, comando, self._chiave if self._cifra else None))
        except (OSError, ValueError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err
        self._ultimo_scambio = time.monotonic()

    async def chiedi(self, comando: str) -> str:
        """Manda un comando e torna la risposta, così com'è. Un no è un `_Rifiuto`
        (o `ErroreOccupata`, se la centrale è presa)."""
        self._ultima_richiesta = time.monotonic()
        return await self._scambia(comando)

    async def _scambia(self, comando: str) -> str:
        async with self._posti:
            try:
                numero = self._prossimo()
            except ErroreConnessione as err:
                self.tronca(str(err))
                raise
            attesa: asyncio.Future[str] = asyncio.get_running_loop().create_future()
            self._attese[numero] = attesa
            mandato = False
            try:
                self._scrivi(numero, comando)
                mandato = True
                async with asyncio.timeout(TEMPO_MASSIMO):
                    risposta = await attesa
            except TimeoutError:
                # Una centrale che tace: si chiude, e la prossima volta si ricomincia.
                self.tronca("la centrale non risponde")
                raise ErroreConnessione("la centrale non risponde") from None
            finally:
                if self._attese.get(numero) is attesa:
                    del self._attese[numero]
                    if mandato and not attesa.done():
                        self._sospesi.add(numero)
        if risposta[:1] in ("N", "B"):
            if risposta in _PRESA:
                raise ErroreOccupata(_SIGNIFICATO[risposta])
            raise _Rifiuto(risposta)
        return risposta

    async def valore(self, comando: str) -> str:
        """La risposta a una domanda: quello che viene dopo `=`."""
        risposta = await self.chiedi(comando)
        _, uguale, valore = risposta.partition("=")
        if not uguale:
            raise ErroreConnessione(f"risposta inattesa a {comando}: {risposta}")
        return valore

    # --- Ascoltare -------------------------------------------------------------

    async def _ascolta(self, lettore: asyncio.StreamReader) -> None:
        perche = "la centrale ha chiuso il collegamento"
        try:
            while True:
                trama = await _leggi_trama(lettore)
                try:
                    numero, testo, cifrata = scomponi(trama, self._chiave)
                except ValueError as err:
                    # Non si sa più che cosa cifra e come: si ricomincia da capo.
                    perche = f"risposta che non capisco: {err}"
                    break
                if cifrata:
                    self._cifra = True
                if numero is None:
                    # Un no senza numero non dice a chi è. Se qualcuno aspetta
                    # una risposta, è una nostra trama arrivata male: si
                    # ricomincia. Se nessuno aspetta niente, lo si lascia passare.
                    if not self._attese:
                        _LOGGER.debug("La centrale ha detto %s, a nessuno", testo)
                        continue
                    perche = f"la centrale ha risposto {testo}"
                    break
                if numero > _ULTIMO_NUMERO:
                    # Parla da sé (uno stato che cambia): basta dirle che è arrivata.
                    self._scrivi(numero, "ACK")
                    continue
                attesa = self._attese.get(numero)
                if attesa is None or attesa.done():
                    self._sospesi.discard(numero)
                else:
                    attesa.set_result(testo)
        except (OSError, EOFError, asyncio.LimitOverrunError, ErroreConnessione) as err:
            _LOGGER.debug("Il filo con la centrale è caduto: %r", err)
        self.tronca(perche)

    async def _batti(self) -> None:
        while self.viva:
            await asyncio.sleep(BATTITO)
            adesso = time.monotonic()
            if adesso - self._ultima_richiesta > ABBANDONO:
                self.tronca("nessuno chiedeva più niente")
                return
            if adesso - self._ultimo_scambio < BATTITO:
                continue
            # Un no dice comunque che il filo è vivo; il silenzio lo chiude da sé.
            with contextlib.suppress(ErroreCentrale):
                await self._scambia("CLOCK")


async def _insieme[T](richieste: Iterable[Awaitable[T]]) -> list[T]:
    """Tante domande insieme (il filo ne tiene in aria `IN_FILA`): alla prima
    che va male le altre si fermano."""
    compiti = [asyncio.ensure_future(richiesta) for richiesta in richieste]
    try:
        return list(await asyncio.gather(*compiti))
    finally:
        for compito in compiti:
            compito.cancel()
        await asyncio.gather(*compiti, return_exceptions=True)


# --- La centrale ---------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class _ZonaNota:
    numero: int
    nome: str
    aree: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class _Impianto:
    """Quello che di una centrale non cambia da una lettura all'altra."""

    modello: str
    firmware: str
    aree: dict[int, str]
    zone: tuple[_ZonaNota, ...]


def _versione(firmware: str) -> tuple[int, ...]:
    numeri = []
    for pezzo in firmware.split("."):
        if not pezzo.isdecimal():
            break
        numeri.append(int(pezzo))
    return tuple(numeri)


def _taglia(tipo: str, firmware: str) -> tuple[str, int, int]:
    """(nome, zone, partizioni) di quella centrale, con quel firmware."""
    famiglia = tipo.split(":")[0].strip()
    if famiglia not in _FAMIGLIE:
        raise NonSiPuo(f"centrale non prevista: {tipo}")
    nome, zone, partizioni = _FAMIGLIE[famiglia]
    versione = _versione(firmware)
    if famiglia == "RP432" and versione >= (3,):
        zone = 50
    if famiglia == "RP512" and versione >= (1, 2, 0, 7):
        zone = 128
    return nome, zone, partizioni


def _aree_della_zona(maschera: str) -> tuple[str, ...]:
    """Da `ZPART`: una cifra esadecimale ogni quattro partizioni, un bit ciascuna."""
    aree = []
    for posto, cifra in enumerate(maschera.strip()):
        bit = int(cifra, 16)
        aree.extend(str(posto * 4 + n + 1) for n in range(4) if bit & (1 << n))
    return tuple(aree)


async def _dettaglio(sessione: _Sessione, comando: str, altrimenti: str) -> str:
    """Un'etichetta, un'appartenenza: se la centrale la nega se ne fa a meno."""
    try:
        return await sessione.valore(comando)
    except _Rifiuto:
        return altrimenti


async def _area(sessione: _Sessione, numero: int) -> tuple[int, str] | None:
    try:
        stato = await sessione.valore(f"PSTT{numero}?")
    except _Rifiuto:
        return None
    if "E" not in stato:
        return None
    return numero, (await _dettaglio(sessione, f"PLBL{numero}?", "")).strip()


async def _zona(sessione: _Sessione, numero: int, vecchia: bool) -> _ZonaNota | None:
    try:
        if int(await sessione.valore(f"ZTYPE*{numero}?")) == 0:
            return None
        if not vecchia and (await _dettaglio(sessione, f"ZLNKTYP{numero}?", "")).strip() == "N":
            return None
        if (await sessione.valore(f"ZSTT*{numero}?")).endswith("N"):
            return None
    except _Rifiuto:
        # Un posto vuoto, su certe centrali, risponde con un no.
        return None
    nome = (await _dettaglio(sessione, f"ZLBL*{numero}?", "")).strip()
    aree = _aree_della_zona(await _dettaglio(sessione, f"ZPART&*{numero}?", "0"))
    return _ZonaNota(numero, nome, aree)


async def _scopri(sessione: _Sessione) -> _Impianto:
    tipo = (await sessione.valore("PNLCNF")).strip()
    # Le centrali che non sono «RP» non hanno `FSVER?` né `ZLNKTYP`.
    vecchia = not tipo.startswith("RP")
    firmware = "" if vecchia else (await _dettaglio(sessione, "FSVER?", "")).split(" ")[0]
    modello, quante_zone, quante_aree = _taglia(tipo, firmware)
    aree = await _insieme(_area(sessione, n) for n in range(1, quante_aree + 1))
    zone = await _insieme(_zona(sessione, n, vecchia) for n in range(1, quante_zone + 1))
    return _Impianto(
        modello=modello,
        firmware=firmware,
        aree=dict(a for a in aree if a is not None),
        zone=tuple(z for z in zone if z is not None),
    )


def _stato_area(lettere: str) -> StatoArea:
    if "a" in lettere:
        return StatoArea.ALLARME
    if "H" in lettere:
        return StatoArea.CASA
    if "A" in lettere:
        return StatoArea.FUORI
    if any(gruppo in lettere for gruppo in "1234"):
        return StatoArea.PARZIALE
    return StatoArea.DISINSERITA


def _area_letta(numero: int, nome: str, lettere: str) -> Area:
    stato = _stato_area(lettere)
    return Area(
        id=str(numero),
        nome=nome,
        stato=stato,
        modi=tuple(_COMANDO_DEL_MODO),
        # Da disinserita la centrale dice se è pronta (`R`); da inserita non serve.
        inseribile=("R" in lettere) if stato is StatoArea.DISINSERITA else None,
    )


class Risco(Marca):
    CHIAVE = "risco"
    NOME = "RISCO"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        Campo(CONF_CODICE, genere="segreto", credenziale=True),
    )
    INTERVALLO = 10
    ESCLUDE_ZONE = True
    COME = "local_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        self._codice = str(self.dati.get(CONF_CODICE) or "").strip()
        self._filo: _Sessione | None = None
        self._impianto: _Impianto | None = None

    # --- Il filo -------------------------------------------------------------

    async def _collegata(self) -> tuple[_Sessione, _Impianto]:
        """Il filo aperto e la centrale già scoperta; se il filo è caduto lo riapre."""
        if self._filo is not None and self._filo.viva and self._impianto is not None:
            return self._filo, self._impianto
        await self.chiudi()
        # Quello che non può stare in una trama non può essere il codice.
        if not self._codice or not (self._codice.isascii() and self._codice.isprintable()):
            raise ErroreAccesso("il codice d'accesso non è valido")
        try:
            porta = int(self.dati["port"])
            filo = _Sessione(str(self.dati["host"]), porta)
        except (KeyError, TypeError, ValueError) as err:
            raise ErroreConnessione(f"indirizzo o porta che non capisco: {err}") from err
        await filo.apri(self._codice)
        try:
            impianto = await _scopri(filo)
        except ValueError as err:
            filo.tronca("scoperta non riuscita")
            raise ErroreConnessione(f"risposta che non capisco: {err}") from err
        except BaseException:
            filo.tronca("scoperta non riuscita")
            raise
        self._filo, self._impianto = filo, impianto
        return filo, impianto

    async def apri(self) -> None:
        await self._collegata()

    async def chiudi(self) -> None:
        filo, self._filo = self._filo, None
        self._impianto = None
        if filo is not None:
            await filo.chiudi()

    # --- Le letture ------------------------------------------------------------

    async def leggi(self) -> Quadro:
        filo, impianto = await self._collegata()
        try:
            stati_aree = await _insieme(filo.valore(f"PSTT{n}?") for n in impianto.aree)
            stati_zone = await _insieme(filo.valore(f"ZSTT*{z.numero}?") for z in impianto.zone)
            sistema = await filo.valore("SSTT?")
        except _Rifiuto:
            filo.tronca("la centrale è cambiata")
            raise
        if any("E" not in stato for stato in stati_aree) or any(stato.endswith("N") for stato in stati_zone):
            # Una partizione o una zona che non c'è più: questa lettura non
            # vale, e la prossima riscopre la centrale da capo.
            filo.tronca("la centrale è cambiata")
            raise ErroreConnessione("la centrale è stata riprogrammata: la rileggo da capo")
        aree = tuple(
            _area_letta(numero, nome, lettere)
            for (numero, nome), lettere in zip(impianto.aree.items(), stati_aree, strict=True)
        )
        zone = tuple(
            Zona(
                id=str(zona.numero),
                numero=zona.numero,
                nome=zona.nome,
                aperta="O" in stato,
                esclusa="Y" in stato,
                allarme="a" in stato,
                sabotaggio="T" in stato,
                aree=zona.aree,
            )
            for zona, stato in zip(impianto.zone, stati_zone, strict=True)
        )
        return Quadro(
            aree=aree,
            zone=zone,
            modello=impianto.modello,
            firmware=impianto.firmware,
            guasti={voce: any(lettera in sistema for lettera in lettere) for voce, lettere in _GUASTI.items()},
        )

    # --- I comandi -------------------------------------------------------------

    def _controlla(self, codice: str | None) -> None:
        """La centrale non chiede un codice a ogni comando: quello che arriva
        deve essere il codice d'accesso, quello che ha aperto la sessione."""
        if codice is None:
            return
        if not hmac.compare_digest(str(codice).strip().encode(), self._codice.encode()):
            raise ErroreCodice("il codice non è quello d'accesso della centrale")

    @staticmethod
    def _numero(ident: str, che_cosa: str) -> int:
        if not str(ident).isdecimal():
            raise ErroreComando(f"{che_cosa} che non conosco: {ident}")
        return int(ident)

    @staticmethod
    async def _comanda(filo: _Sessione, comando: str) -> None:
        try:
            risposta = await filo.chiedi(comando)
        except _Rifiuto as no:
            if no.codice == _NON_PRONTA:
                # Dice solo «non pronta»: quali zone, si legge dal quadro.
                raise ZoneAperte() from no
            raise
        if risposta != "ACK":
            raise ErroreComando(f"risposta inattesa: {risposta}")

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        self._controlla(codice)
        comando = _COMANDO_DEL_MODO.get(modo)
        if comando is None:
            raise ErroreComando(f"questa centrale non ha l'inserimento «{modo}»")
        numero = self._numero(area, "area")
        filo, _ = await self._collegata()
        await self._comanda(filo, f"{comando}={numero}")

    async def disinserisci(self, area: str, codice: str | None) -> None:
        self._controlla(codice)
        numero = self._numero(area, "area")
        filo, _ = await self._collegata()
        await self._comanda(filo, f"DISARM={numero}")

    async def escludi(self, zona: str, esclusa: bool, codice: str | None) -> None:
        self._controlla(codice)
        numero = self._numero(zona, "zona")
        filo, _ = await self._collegata()
        # `ZBYPAS` scambia: prima si guarda com'è adesso, non com'era all'ultima lettura.
        if ("Y" in await filo.valore(f"ZSTT*{numero}?")) != esclusa:
            await self._comanda(filo, f"ZBYPAS={numero}")
