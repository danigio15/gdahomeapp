"""SATEL INTEGRA e INTEGRA Plus, in rete di casa: il «protocollo di integrazione»
del modulo ETHM-1 Plus, su una porta TCP (7094 di serie).

Sul filo passano cornici:

    FE FE  comando  dati…  crc.alto crc.basso  FE 0D

Un byte FE dentro la cornice si scrive FE F0. Il CRC parte da 0x147A e per ogni
byte: ruota di un bit a sinistra, inverte, somma il suo byte alto e il byte. La
centrale risponde con lo stesso comando e i suoi dati, oppure con EF e un byte
d'esito (00 fatto, FF accettato, 01 codice sconosciuto, 02 senza accesso,
11 e 12 non può inserire). A un comando che non conosce non risponde affatto.

 - Lo stato si chiede un elenco alla volta, e ogni elenco è una maschera di
   bit: le zone violate (00), in sabotaggio (01, 03), in allarme (02), escluse
   (06); le aree inserite (0A; 2A, 0B, 0C dicono in quale dei modi 1, 2, 3),
   nel tempo d'ingresso (0E) e d'uscita (0F, 10), in allarme (13, 14).
 - I nomi si leggono uno alla volta (EE): le aree con 10, le zone con 05, che
   dice anche di che area è la zona. Un numero non usato torna EF 08.
 - I comandi portano il codice utente (otto byte, le cifre a mezzo byte e il
   resto F) e la maschera: da 80 a 83 inseriscono nei modi da 0 a 3, 84
   disinserisce, 85 toglie l'allarme, 86 esclude le zone e 87 le riprende.

I modi: 0 è l'inserimento totale («fuori»), 1 è «casa», 2 è «notte»; che cosa
restino a guardare l'1 e il 2 lo programma l'installatore. Il modo 3 si legge
(«parziale») ma da qui non si comanda. Un'area in allarme, disinserita, resta
«in allarme» finché non lo si toglie: qui lo si toglie insieme.

Le zone aperte: la centrale dice solo «non posso inserire» (11, 12). Quali
siano lo si vede rileggendo, in quel momento, le violate e le escluse.

Il modulo tiene un cliente solo: a chi arriva secondo dice «Busy!» e chiude.
E stacca chi tace per 25 secondi: il filo si riapre da sé alla prima richiesta.

Con la chiave di integrazione il filo è cifrato: ogni cornice viaggia in un
pacchetto preceduto dalla sua lunghezza, AES-192 (la chiave, dodici caratteri,
due volte) con le sue catene, e in testa sei byte: due a caso, un contatore, il
numero di chi parla e quello dell'altro.

Formato, comandi ed esiti sono quelli delle librerie `satel_integra` di
Krzysztof Machelski e `satel-integra-integration-protocol` di Tomasz Maj (MIT
tutte e due), lette come riferimento; l'ordine con cui si leggono gli stati di
un'area e l'allarme tolto dopo il disinserimento sono quelli dell'integrazione
di Home Assistant (Apache-2.0): vedi `LICENZE-DI-RIFERIMENTO.txt`.
Provata contro una centrale finta, non ancora su una vera.
"""

from __future__ import annotations

import asyncio
from collections.abc import Iterable
import contextlib
from dataclasses import dataclass
import itertools
import os

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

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

CONF_CHIAVE = "passphrase"

PORTA = 7094
TEMPO_CONNESSIONE = 10
TEMPO_RISPOSTA = 5
# I comandi che una centrale più vecchia può non conoscere: a quelli non
# risponde, e non la si aspetta a lungo.
TEMPO_FACOLTATIVA = 2
# Dopo tanti silenzi di fila un comando facoltativo non si chiede più.
SILENZI_CHE_BASTANO = 2
# Appena collegati il modulo, se è preso, lo dice subito.
ATTESA_DEL_SALUTO = 0.1
# Occupato, o caduto appena collegati: si riprova, poco dopo.
RIPROVE_SE_OCCUPATA = 2
ATTESA_SE_OCCUPATA = 2.0

_INIZIO = b"\xfe\xfe"
_FINE = b"\xfe\x0d"
_FE = b"\xfe"
_FE_SCRITTO = b"\xfe\xf0"
_OCCUPATO = b"Busy"

# Gli elenchi delle zone.
_ZONE_VIOLATE = 0x00
_ZONE_IN_SABOTAGGIO = 0x01
_ZONE_IN_ALLARME = 0x02
_ZONE_IN_ALLARME_SABOTAGGIO = 0x03
_ZONE_ESCLUSE = 0x06
# Gli elenchi delle aree.
_AREE_INSERITE = 0x0A
_AREE_NEL_MODO_2 = 0x0B
_AREE_NEL_MODO_3 = 0x0C
_AREE_IN_INGRESSO = 0x0E
_AREE_IN_USCITA = 0x0F
_AREE_IN_USCITA_AGLI_ULTIMI = 0x10
_AREE_IN_ALLARME = 0x13
_AREE_IN_ALLARME_INCENDIO = 0x14
_AREE_NEL_MODO_1 = 0x2A
# La centrale.
_OROLOGIO_E_STATO = 0x1A
_GUASTI = 0x1B
_VERSIONE_DEL_MODULO = 0x7C
_VERSIONE = 0x7E
_NOME = 0xEE
_ESITO = 0xEF
# I comandi.
_INSERISCI = 0x80  # più il modo: 0, 1, 2 (3)
_DISINSERISCI = 0x84
_TOGLI_ALLARME = 0x85
_ESCLUDI = 0x86
_RIPRENDI = 0x87

# Che cosa si chiede con EE.
_NOME_DI_ZONA = 0x05
_NOME_DI_AREA = 0x10

_FATTO, _ACCETTATO = 0x00, 0xFF
_CODICE_SCONOSCIUTO, _SENZA_ACCESSO = 0x01, 0x02
_NON_PUO_MA_SI_FORZA, _NON_PUO = 0x11, 0x12
_ESITI = {
    0x03: "l'utente non esiste",
    0x04: "l'utente esiste già",
    0x05: "codice sbagliato o già usato",
    0x06: "codice telefonico già usato",
    0x07: "il codice è lo stesso",
    0x08: "errore",
}

_MODO = {"fuori": 0, "casa": 1, "notte": 2}

# Il tipo di centrale (il primo byte di 7E): nome, zone, aree.
_CENTRALI = {
    0: ("INTEGRA 24", 24, 4),
    1: ("INTEGRA 32", 32, 16),
    2: ("INTEGRA 64", 64, 32),
    3: ("INTEGRA 128", 128, 32),
    4: ("INTEGRA 128-WRL SIM300", 128, 32),
    66: ("INTEGRA 64 Plus", 64, 32),
    67: ("INTEGRA 128 Plus", 128, 32),
    72: ("INTEGRA 256 Plus", 256, 32),
    132: ("INTEGRA 128-WRL LEON", 128, 32),
}
# Una centrale che non è nell'elenco: si cerca fin dove arrivano le più grandi
# che rispondono con maschere corte.
_ZONE_SE_NON_SI_SA, _AREE_AL_MASSIMO = 128, 32

# La lingua della centrale (il tredicesimo byte di 7E) dice in che alfabeto
# sono scritti i nomi.
_ALFABETI = {
    "cp1250": (0, 5, 7, 8, 19, 22, 28),
    "cp1251": (2, 3, 24, 26, 27),
    "cp1253": (14,),
    "cp1254": (21,),
    "cp1257": (23, 25, 30),
}
_ALFABETO = {lingua: alfabeto for alfabeto, lingue in _ALFABETI.items() for lingua in lingue}
_ALFABETO_DI_SERIE = "cp1252"

# Nei guasti (1B) i tre byte della centrale cominciano qui; contando i bit dal
# primo: 6 batteria scarica, 7 manca la rete, 13 manca la batteria.
_GUASTI_DELLA_CENTRALE = 40
_BIT_BATTERIA, _BIT_RETE, _BIT_SENZA_BATTERIA = 6, 7, 13
# In 1A l'ottavo byte dice, con questo bit, che c'è almeno un guasto.
_CI_SONO_GUASTI = 0x40

_sessioni = itertools.count()


# --- Le cornici ----------------------------------------------------------------


def crc(dati: bytes) -> int:
    somma = 0x147A
    for byte in dati:
        somma = ((somma << 1) & 0xFFFF) | (somma >> 15)
        somma ^= 0xFFFF
        somma = (somma + (somma >> 8) + byte) & 0xFFFF
    return somma


def impacchetta(comando: int, dati: bytes = b"") -> bytes:
    """La cornice di un comando, pronta per il filo."""
    corpo = bytes([comando]) + dati
    corpo += crc(corpo).to_bytes(2, "big")
    return _INIZIO + corpo.replace(_FE, _FE_SCRITTO) + _FINE


def spacchetta(cornice: bytes) -> tuple[int, bytes]:
    """Da una cornice intera il comando e i dati. `ValueError` se non torna."""
    if not cornice.startswith(_INIZIO) or not cornice.endswith(_FINE):
        raise ValueError("cornice senza capo o senza coda")
    # In testa i FE possono essere più di due: sono solo un richiamo.
    corpo = cornice[: -len(_FINE)].lstrip(_FE).replace(_FE_SCRITTO, _FE)
    if len(corpo) < 3:
        raise ValueError("cornice troppo corta")
    if crc(corpo[:-2]) != int.from_bytes(corpo[-2:], "big"):
        raise ValueError("il CRC non torna")
    return corpo[0], corpo[1:-2]


def maschera(numeri: Iterable[int], lunga: int) -> bytes:
    """Un bit per numero, dall'1: il primo è il bit basso del primo byte."""
    valore = 0
    for numero in numeri:
        if not 1 <= numero <= lunga * 8:
            raise ValueError(f"{numero} non sta in {lunga} byte")
        valore |= 1 << (numero - 1)
    return valore.to_bytes(lunga, "little")


def accesi(dati: bytes) -> frozenset[int]:
    """I numeri che in una maschera hanno il bit acceso."""
    valore = int.from_bytes(dati, "little")
    return frozenset(numero + 1 for numero in range(len(dati) * 8) if valore >> numero & 1)


def codice_sul_filo(codice: str | None) -> bytes:
    """Il codice utente in otto byte: una cifra ogni mezzo byte, il resto F.
    Dove la centrale vuole un prefisso, il prefisso sta davanti al codice."""
    codice = (codice or "").strip()
    if not (4 <= len(codice) <= 16 and codice.isascii() and codice.isdigit()):
        raise ErroreCodice("il codice è fatto di cifre, da 4 a 16")
    return bytes.fromhex(codice.ljust(16, "F"))


# --- La cifratura --------------------------------------------------------------


class Cifra:
    """AES-192 a blocchi di sedici byte, incatenati come li incatena il modulo.

    La catena parte dal blocco di zeri cifrato. Un blocco intero si mescola
    alla catena e si cifra, e diventa la catena; l'ultimo, se è più corto, si
    mescola soltanto alla catena cifrata un'altra volta.
    """

    BLOCCO = 16

    def __init__(self, chiave: str) -> None:
        try:
            dodici = chiave.encode("ascii")[:12].ljust(12, b" ")
        except UnicodeEncodeError as err:
            raise ErroreAccesso("la chiave di integrazione ha lettere che la centrale non conosce") from err
        self._aes = Cipher(algorithms.AES(dodici * 2), modes.ECB())

    def cifra(self, dati: bytes) -> bytes:
        dati = dati.ljust(self.BLOCCO, b"\x00")
        aes = self._aes.encryptor()
        catena = aes.update(bytes(self.BLOCCO))
        fuori = bytearray()
        for inizio in range(0, len(dati), self.BLOCCO):
            blocco = dati[inizio : inizio + self.BLOCCO]
            if len(blocco) == self.BLOCCO:
                catena = aes.update(_mescola(blocco, catena))
                fuori += catena
            else:
                catena = aes.update(catena)
                fuori += _mescola(blocco, catena)
        return bytes(fuori)

    def decifra(self, dati: bytes) -> bytes:
        avanti, indietro = self._aes.encryptor(), self._aes.decryptor()
        catena = avanti.update(bytes(self.BLOCCO))
        fuori = bytearray()
        for inizio in range(0, len(dati), self.BLOCCO):
            blocco = dati[inizio : inizio + self.BLOCCO]
            if len(blocco) == self.BLOCCO:
                fuori += _mescola(indietro.update(blocco), catena)
                catena = blocco
            else:
                catena = avanti.update(catena)
                fuori += _mescola(blocco, catena)
        return bytes(fuori)


def _mescola(blocco: bytes, catena: bytes) -> bytes:
    return bytes(a ^ b for a, b in zip(blocco, catena, strict=False))


# --- Il filo -------------------------------------------------------------------


class _Caduto(Exception):
    """Il filo è venuto giù a metà di una domanda."""

    def __init__(self, messaggio: str, *, chiave: bool = False) -> None:
        super().__init__(messaggio)
        # Come cade un filo cifrato quando la chiave non è quella della centrale.
        self.chiave = chiave


class _Muta(Exception):
    """Ha preso la domanda e non ha risposto in tempo."""


@dataclass(frozen=True, slots=True)
class _Impianto:
    """Quello che della centrale non cambia: si legge una volta."""

    modello: str
    firmware: str
    # nome di ogni area, per numero
    aree: dict[int, str]
    # nome e area (0 se non lo dice) di ogni zona, per numero
    zone: dict[int, tuple[str, int]]
    # Le zone sono più di 128: le maschere sono di 32 byte, e si chiedono
    # aggiungendo un byte alla domanda.
    lunghe: bool


class Satel(Marca):
    CHIAVE = "satel"
    NOME = "Satel"
    INTERVALLO = 10
    ESCLUDE_ZONE = True
    COME = "local_polling"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        Campo(CONF_CODICE, genere="segreto", credenziale=True),
        Campo(CONF_CHIAVE, genere="segreto", obbligatorio=False, credenziale=True),
    )

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        self._chiave = str(self.dati.get(CONF_CHIAVE) or "")
        self._cifra: Cifra | None = None
        # Questa chiave ha già aperto un discorso con la centrale.
        self._chiave_buona = False
        self._lettore: asyncio.StreamReader | None = None
        self._scrittore: asyncio.StreamWriter | None = None
        self._resto = b""
        self._contatore = 0
        self._io = 0
        self._lei = 0
        self._uno_alla_volta = asyncio.Lock()
        self._impianto: _Impianto | None = None
        self._silenzi: dict[int, int] = {}

    # --- Collegarsi --------------------------------------------------------------

    async def apri(self) -> None:
        async with self._uno_alla_volta:
            await self._collegata()

    async def chiudi(self) -> None:
        await self._stacca()

    def _molla(self) -> asyncio.StreamWriter | None:
        """Lascia il filo senza aspettare che sia chiuso."""
        scrittore, self._scrittore, self._lettore, self._resto = self._scrittore, None, None, b""
        if scrittore is not None:
            scrittore.close()
        return scrittore

    async def _stacca(self) -> None:
        scrittore = self._molla()
        if scrittore is None:
            return
        try:
            async with asyncio.timeout(TEMPO_RISPOSTA):
                await scrittore.wait_closed()
        except (OSError, TimeoutError):
            pass

    async def _collegata(self) -> bool:
        """Il filo aperto. Torna True se l'ha aperto adesso."""
        if self._scrittore is not None and self._lettore is not None:
            if not (self._scrittore.is_closing() or self._lettore.at_eof()):
                return False
            # Il modulo ha staccato (lo fa con chi tace): si riapre.
            await self._stacca()
        riprove = 0
        while True:
            try:
                await self._apri_il_filo()
            except ErroreOccupata:
                if riprove >= RIPROVE_SE_OCCUPATA:
                    raise
                riprove += 1
                await asyncio.sleep(ATTESA_SE_OCCUPATA)
            else:
                return True

    async def _apri_il_filo(self) -> None:
        if self._chiave and self._cifra is None:
            self._cifra = Cifra(self._chiave)
        try:
            async with asyncio.timeout(TEMPO_CONNESSIONE):
                self._lettore, self._scrittore = await asyncio.open_connection(
                    str(self.dati["host"]), int(self.dati["port"])
                )
        except (OSError, TimeoutError, ValueError, KeyError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err
        self._resto = b""
        self._contatore = 0
        self._io = next(_sessioni) & 0xFF
        self._lei = 0
        # Un modulo libero aspetta in silenzio; uno preso lo dice e chiude.
        try:
            async with asyncio.timeout(ATTESA_DEL_SALUTO):
                saluto = await self._lettore.read(64)
        except TimeoutError:
            return
        except OSError as err:
            await self._stacca()
            raise ErroreConnessione(str(err) or type(err).__name__) from err
        # Cifrato, quello che un modulo preso dice non si legge: ma parla per
        # primo solo quando è preso.
        if _OCCUPATO in saluto or (saluto and self._cifra is not None):
            await self._stacca()
            raise ErroreOccupata("il modulo è collegato a un'altra applicazione")
        if not saluto:
            await self._stacca()
            raise ErroreConnessione("il modulo ha chiuso appena collegato")
        self._resto = saluto

    # --- Una domanda e la sua risposta -------------------------------------------

    async def _una_cornice(self) -> bytes:
        """La prossima cornice che arriva, in chiaro."""
        assert self._lettore is not None
        if self._cifra is None:
            prima, self._resto = self._resto, b""
            try:
                grezzo = prima + await self._lettore.readuntil(_FINE)
            except asyncio.IncompleteReadError as err:
                if _OCCUPATO in (prima + err.partial).split(_INIZIO)[0]:
                    raise ErroreOccupata("il modulo è collegato a un'altra applicazione") from err
                raise _Caduto("il modulo ha chiuso la connessione") from err
            # Dentro una cornice due FE di fila non ci sono mai: l'ultima coppia è il capo.
            inizio = grezzo.rfind(_INIZIO)
            if _OCCUPATO in grezzo[: max(inizio, 0)]:
                raise ErroreOccupata("il modulo è collegato a un'altra applicazione")
            if inizio < 0:
                raise ValueError("cornice senza capo")
            return grezzo[inizio:]
        try:
            lunga = (await self._lettore.readexactly(1))[0]
            chiaro = self._cifra.decifra(await self._lettore.readexactly(lunga))
        except asyncio.IncompleteReadError as err:
            raise _Caduto("il modulo ha chiuso la connessione", chiave=not self._chiave_buona) from err
        # In testa: due byte a caso, il contatore, il suo numero, il mio.
        inizio, fine = chiaro.find(_INIZIO, 6), chiaro.find(_FINE, 6)
        if len(chiaro) < 6 or chiaro[5] != self._io or inizio < 0 or fine < inizio:
            raise _Caduto("quello che arriva non si decifra", chiave=not self._chiave_buona)
        self._lei = chiaro[4]
        return chiaro[inizio : fine + len(_FINE)]

    def _per_il_filo(self, cornice: bytes) -> bytes:
        if self._cifra is None:
            return cornice
        testa = os.urandom(2) + self._contatore.to_bytes(2, "big") + bytes([self._io, self._lei])
        self._contatore = (self._contatore + 1) & 0xFFFF
        pacchetto = self._cifra.cifra(testa + cornice)
        return bytes([len(pacchetto)]) + pacchetto

    async def _scambia(self, comando: int, dati: bytes, tempo: float) -> tuple[int, bytes]:
        assert self._scrittore is not None
        try:
            async with asyncio.timeout(tempo):
                self._scrittore.write(self._per_il_filo(impacchetta(comando, dati)))
                await self._scrittore.drain()
                while True:
                    risposta, corpo = spacchetta(await self._una_cornice())
                    # Il resto sono risposte arrivate tardi a domande di prima.
                    if risposta in (comando, _ESITO):
                        self._chiave_buona = True
                        return risposta, corpo
        except TimeoutError as err:
            raise _Muta from err
        except (OSError, asyncio.LimitOverrunError) as err:
            raise _Caduto(str(err) or type(err).__name__) from err
        except ValueError as err:
            raise _Caduto(f"risposta che non capisco: {err}", chiave=self._cifra is not None) from err

    async def _domanda(self, comando: int, dati: bytes, *, facoltativa: bool) -> tuple[int, bytes] | None:
        """Manda un comando e torna la risposta: (comando, dati).

        Se il filo cade lo riapre e richiede, una volta: i comandi di questo
        protocollo si possono ripetere senza danno. A una domanda facoltativa
        la centrale può non rispondere: allora torna None e il filo resta.
        """
        async with self._uno_alla_volta:
            for ultima in (False, True):
                nuovo = await self._collegata()
                try:
                    return await self._scambia(comando, dati, TEMPO_FACOLTATIVA if facoltativa else TEMPO_RISPOSTA)
                except asyncio.CancelledError:
                    # La risposta arriverebbe a chi fa la domanda dopo.
                    self._molla()
                    raise
                except _Muta as err:
                    if facoltativa:
                        return None
                    await self._stacca()
                    raise ErroreConnessione("la centrale non risponde ai comandi") from err
                except ErroreOccupata:
                    await self._stacca()
                    if ultima:
                        raise
                    await asyncio.sleep(ATTESA_SE_OCCUPATA)
                except _Caduto as err:
                    await self._stacca()
                    if ultima:
                        if err.chiave and not self._chiave_buona:
                            raise ErroreAccesso("la chiave di integrazione non è quella della centrale") from err
                        raise ErroreConnessione(str(err)) from err
                    # Caduto appena aperto: gli si dà il tempo di liberarsi.
                    if nuovo:
                        await asyncio.sleep(ATTESA_SE_OCCUPATA)
        raise ErroreConnessione("la centrale non risponde")  # pragma: no cover

    async def _chiedi(self, comando: int, dati: bytes = b"") -> tuple[int, bytes]:
        risposta = await self._domanda(comando, dati, facoltativa=False)
        assert risposta is not None
        return risposta

    async def _elenco(self, comando: int, lunghezze: tuple[int, ...], *, in_piu: bytes = b"") -> frozenset[int]:
        """Una maschera, che la centrale deve saper dare."""
        chi, corpo = await self._chiedi(comando, in_piu)
        if chi != comando or len(corpo) not in lunghezze:
            raise ErroreConnessione(f"risposta che non capisco al comando {comando:02X}")
        return accesi(corpo)

    async def _se_la_sa(self, comando: int, lunghezze: tuple[int, ...]) -> bytes | None:
        """La risposta a un comando che una centrale più vecchia può non
        conoscere. Dopo un no, o qualche silenzio di fila, non lo si chiede più."""
        if self._silenzi.get(comando, 0) >= SILENZI_CHE_BASTANO:
            return None
        risposta = await self._domanda(comando, b"", facoltativa=True)
        if risposta is None:
            self._silenzi[comando] = self._silenzi.get(comando, 0) + 1
            return None
        chi, corpo = risposta
        if chi != comando or len(corpo) not in lunghezze:
            self._silenzi[comando] = SILENZI_CHE_BASTANO
            return None
        self._silenzi.pop(comando, None)
        return corpo

    # --- Le letture ------------------------------------------------------------

    async def _nome(self, che: int, numero: int, alfabeto: str) -> tuple[str, int] | None:
        """Nome e appartenenza di un'area o di una zona; None se quel numero non c'è."""
        # Sul filo il 256 si scrive 0.
        chi, corpo = await self._chiedi(_NOME, bytes([che, numero & 0xFF]))
        if chi == _ESITO:
            return None
        if len(corpo) != 20 or corpo[0] != che or corpo[1] != numero & 0xFF:
            raise ErroreConnessione("risposta che non capisco alla richiesta di un nome")
        return corpo[3:19].decode(alfabeto, errors="replace").strip("\x00 "), corpo[19]

    async def _conosci(self) -> _Impianto:
        if self._impianto is not None:
            return self._impianto
        chi, corpo = await self._chiedi(_VERSIONE)
        if chi != _VERSIONE or len(corpo) != 14:
            raise ErroreConnessione("risposta che non capisco alla richiesta della versione")
        modello, quante_zone, quante_aree = _CENTRALI.get(corpo[0], ("", _ZONE_SE_NON_SI_SA, _AREE_AL_MASSIMO))
        firmware = _versione(corpo[1:12])
        alfabeto = _ALFABETO.get(corpo[12], _ALFABETO_DI_SERIE)
        # Le maschere lunghe le dà solo un modulo che dichiara di saperle dare.
        modulo = await self._se_la_sa(_VERSIONE_DEL_MODULO, (12,))
        lunghe = quante_zone > 128 and modulo is not None and bool(modulo[11] & 0x01)
        if not lunghe:
            quante_zone = min(quante_zone, 128)

        aree: dict[int, str] = {}
        for numero in range(1, quante_aree + 1):
            trovata = await self._nome(_NOME_DI_AREA, numero, alfabeto)
            if trovata is not None:
                aree[numero] = trovata[0]
        zone: dict[int, tuple[str, int]] = {}
        for numero in range(1, quante_zone + 1):
            trovata = await self._nome(_NOME_DI_ZONA, numero, alfabeto)
            if trovata is not None:
                zone[numero] = trovata
        self._impianto = _Impianto(modello, firmware, aree, zone, lunghe)
        return self._impianto

    async def _zone(self, comando: int, impianto: _Impianto) -> frozenset[int]:
        return await self._elenco(comando, (16, 32), in_piu=b"\x00" if impianto.lunghe else b"")

    async def _aree(self, comando: int) -> frozenset[int]:
        return await self._elenco(comando, (4,))

    async def leggi(self) -> Quadro:
        impianto = await self._conosci()
        violate = await self._zone(_ZONE_VIOLATE, impianto)
        sabotate = await self._zone(_ZONE_IN_SABOTAGGIO, impianto) | await self._zone(
            _ZONE_IN_ALLARME_SABOTAGGIO, impianto
        )
        suonate = await self._zone(_ZONE_IN_ALLARME, impianto)
        escluse = await self._zone(_ZONE_ESCLUSE, impianto)

        inserite = await self._aree(_AREE_INSERITE)
        modo_1 = await self._se_la_sa(_AREE_NEL_MODO_1, (4,))
        per_modo = {
            StatoArea.CASA: accesi(modo_1 or b""),
            StatoArea.NOTTE: await self._aree(_AREE_NEL_MODO_2),
            StatoArea.PARZIALE: await self._aree(_AREE_NEL_MODO_3),
        }
        in_ingresso = await self._aree(_AREE_IN_INGRESSO)
        in_uscita = await self._aree(_AREE_IN_USCITA) | await self._aree(_AREE_IN_USCITA_AGLI_ULTIMI)
        in_allarme = await self._aree(_AREE_IN_ALLARME) | await self._aree(_AREE_IN_ALLARME_INCENDIO)

        def stato(numero: int) -> StatoArea:
            if numero in in_allarme:
                return StatoArea.ALLARME
            if numero in in_ingresso:
                return StatoArea.IN_INGRESSO
            # L'elenco delle inserite le porta tutte, in qualunque modo.
            for modo, elenco in per_modo.items():
                if numero in elenco:
                    return modo
            if numero in inserite:
                return StatoArea.FUORI
            return StatoArea.IN_USCITA if numero in in_uscita else StatoArea.DISINSERITA

        guasti: dict[str, bool] = {}
        orologio = await self._se_la_sa(_OROLOGIO_E_STATO, (9,))
        if orologio is not None:
            guasti["guasto"] = bool(orologio[7] & _CI_SONO_GUASTI)
        elenco = await self._se_la_sa(_GUASTI, (47,))
        if elenco is not None:
            rotti = accesi(elenco[_GUASTI_DELLA_CENTRALE : _GUASTI_DELLA_CENTRALE + 3])
            guasti["rete"] = _BIT_RETE + 1 in rotti
            guasti["batteria"] = bool(rotti & {_BIT_BATTERIA + 1, _BIT_SENZA_BATTERIA + 1})

        return Quadro(
            aree=tuple(
                Area(id=str(numero), nome=nome, stato=stato(numero), modi=tuple(_MODO))
                for numero, nome in impianto.aree.items()
            ),
            zone=tuple(
                Zona(
                    id=str(numero),
                    numero=numero,
                    nome=nome,
                    aperta=numero in violate,
                    esclusa=numero in escluse,
                    allarme=numero in suonate,
                    sabotaggio=numero in sabotate,
                    aree=(str(area),) if area in impianto.aree else (),
                )
                for numero, (nome, area) in impianto.zone.items()
            ),
            modello=impianto.modello,
            firmware=impianto.firmware,
            guasti=guasti,
        )

    # --- I comandi -------------------------------------------------------------

    async def _comanda(self, comando: int, codice: str | None, bersagli: bytes) -> int:
        """Un comando col codice. Torna l'esito quando è un «non posso inserire»;
        gli altri no li alza."""
        chi, corpo = await self._chiedi(comando, codice_sul_filo(codice) + bersagli)
        if chi != _ESITO or len(corpo) != 1:
            raise ErroreComando("la centrale ha risposto in un modo che non capisco")
        esito = corpo[0]
        if esito == _CODICE_SCONOSCIUTO:
            raise ErroreCodice("la centrale non conosce questo codice")
        if esito == _SENZA_ACCESSO:
            raise ErroreComando("questo codice non ha il permesso di farlo")
        if esito in (_FATTO, _ACCETTATO, _NON_PUO_MA_SI_FORZA, _NON_PUO):
            return esito
        raise ErroreComando(_ESITI.get(esito, f"esito {esito:02X}"))

    @staticmethod
    def _numero(ident: str, massimo: int, che: str) -> int:
        try:
            numero = int(ident)
        except (TypeError, ValueError) as err:
            raise ErroreComando(f"{che} «{ident}» non esiste") from err
        if not 1 <= numero <= massimo:
            raise ErroreComando(f"{che} «{ident}» non esiste")
        return numero

    async def _aperte(self, area: int) -> list[str]:
        """Le zone di quell'area che adesso sono aperte e non escluse."""
        impianto = await self._conosci()
        aperte = await self._zone(_ZONE_VIOLATE, impianto) - await self._zone(_ZONE_ESCLUSE, impianto)
        return [str(numero) for numero, (_, sua) in impianto.zone.items() if numero in aperte and sua in (0, area)]

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        if modo not in _MODO:
            raise ErroreComando(f"quest'area non ha l'inserimento «{modo}»")
        numero = self._numero(area, _AREE_AL_MASSIMO, "l'area")
        esito = await self._comanda(_INSERISCI + _MODO[modo], codice, maschera([numero], 4))
        if esito in (_FATTO, _ACCETTATO):
            return
        # Non dice perché: si guarda che cosa è aperto in questo momento.
        try:
            aperte = await self._aperte(numero)
        except ErroreCentrale:
            raise ZoneAperte() from None
        if aperte:
            raise ZoneAperte(aperte)
        if esito == _NON_PUO_MA_SI_FORZA:
            raise ErroreComando("la centrale non è pronta a inserire: dal tastierino si può forzare")
        raise ErroreComando("la centrale dice che adesso non può inserire")

    async def disinserisci(self, area: str, codice: str | None) -> None:
        numero = self._numero(area, _AREE_AL_MASSIMO, "l'area")
        bersaglio = maschera([numero], 4)
        suonava = numero in (await self._aree(_AREE_IN_ALLARME) | await self._aree(_AREE_IN_ALLARME_INCENDIO))
        if await self._comanda(_DISINSERISCI, codice, bersaglio) not in (_FATTO, _ACCETTATO):
            raise ErroreComando("la centrale non ha disinserito")
        if suonava:
            # Disinserita, l'area resta «in allarme» finché non lo si toglie.
            with contextlib.suppress(ErroreComando):
                await self._comanda(_TOGLI_ALLARME, codice, bersaglio)

    async def escludi(self, zona: str, esclusa: bool, codice: str | None) -> None:
        impianto = await self._conosci()
        numero = self._numero(zona, 256 if impianto.lunghe else 128, "la zona")
        bersaglio = maschera([numero], 32 if impianto.lunghe else 16)
        if await self._comanda(_ESCLUDI if esclusa else _RIPRENDI, codice, bersaglio) not in (_FATTO, _ACCETTATO):
            raise ErroreComando(
                "la centrale non ha escluso la zona" if esclusa else "la centrale non ha ripreso la zona"
            )


def _versione(grezza: bytes) -> str:
    """Undici cifre, «12320120527»: la versione 1.23 del 2012-05-27."""
    try:
        cifre = grezza.decode("ascii")
    except UnicodeDecodeError:
        return ""
    if len(cifre) != 11 or not cifre.isdigit():
        return cifre.strip()
    return f"{cifre[0]}.{cifre[1:3]} ({cifre[3:7]}-{cifre[7:9]}-{cifre[9:11]})"
