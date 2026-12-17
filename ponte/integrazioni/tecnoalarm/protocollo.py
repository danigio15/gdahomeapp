"""Il protocollo locale delle centrali Tecnoalarm: TCP cifrato, porta 10001.

È lo stesso filo che usa l'app myTecnoalarm quando parla con la centrale in
rete di casa, senza passare dal cloud. Tecnoalarm non lo documenta: la forma
dei messaggi viene da tecnoctl (https://github.com/EnricoDev1/tecnoctl,
licenza MIT, Copyright (c) 2026 Enrico), che l'ha ricostruita dall'app. Qui è
riscritta per asyncio, senza dipendere da una versione precisa di
`cryptography`.

Come gira una sessione:

1. si apre il TCP e si manda in chiaro un vettore iniziale (IV) di 16 byte;
2. da lì in poi tutto è AES-128-CFB, con chiave i primi 16 caratteri della
   passphrase di rete (completati con spazi), in un verso e nell'altro;
3. il primo messaggio chiede l'ora (record 1): se la passphrase è sbagliata la
   centrale riceve rumore e non risponde;
4. il secondo presenta il codice utente (record 2305) e riceve il numero di
   sessione, che poi accompagna ogni richiesta. Sessione 1 vuol dire codice
   master.

Ogni messaggio è DLE + controllo + corpo + CRC16 (Modbus) del corpo, con i
DLE del corpo raddoppiati. Il corpo è un'intestazione "ponte" (record 2304)
che porta dentro il record vero, il suo indice e i suoi dati.

ATTENZIONE: la cifratura non autentica niente. La porta 10001 non va mai
aperta verso internet.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
import logging
import secrets
import struct

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

_LOGGER = logging.getLogger(__name__)

PORTA_PREDEFINITA = 10001

DLE, STX, ACK, RDY, NAK, BUSY = 0x10, 0x02, 0x06, 0x0C, 0x15, 0x0F
RECORD_PONTE = 2304

R_OROLOGIO = 1
R_AUTENTICAZIONE = 2305
R_OPERAZIONE = 2306
R_NOME_PROGRAMMA = 2307
R_NOME_TELECOMANDO = 2308
R_NOME_ZONA = 2310
R_INFO_CENTRALE = 2313
R_PERMESSI = 2314
R_STATO_ZONE = 2316
R_STATO_GRUPPI = 2317
R_STATO_CENTRALE = 2318
R_PRIORITA = 2319
R_ESCLUDI_ZONA = 2320
R_REINCLUDI_ZONA = 2321
R_NOME_TELECOMANDO_EVOLUTION = 2339
R_STATO_GRUPPI_EVOLUTION = 2340

OP_INSERISCI = 3
OP_DISINSERISCI = 4
OP_TELECOMANDO_ON = 11
OP_TELECOMANDO_OFF = 12
OP_ZONE_APERTE = 24

MODELLI_EVOLUTION = {49, 50, 57, 58}
MODELLI_TESTO_LUNGO = {35, 36, 38, 39, 42, 43, 44, 45, 46, 47, 48, 49, 50, 57, 58}
NOMI_MODELLI = {
    33: "TP888",
    34: "TP888E",
    35: "TP440",
    36: "TP440E",
    38: "TP42",
    39: "TP42E",
    42: "EV424",
    43: "EV424E",
    45: "TP888P",
    46: "TP888PE",
    47: "TP312",
    48: "TP312E",
    49: "EV50",
    50: "EV50E",
    57: "EV150",
    58: "EV150E",
}
# modello -> (programmi, telecomandi, zone)
LIMITI_MODELLI = {
    13: (32, 16, 256),
    24: (32, 32, 512),
    25: (8, 8, 96),
    29: (8, 8, 28),
    30: (8, 8, 28),
    31: (8, 8, 28),
    32: (8, 8, 28),
    33: (8, 8, 88),
    34: (8, 8, 88),
    35: (32, 32, 440),
    36: (32, 32, 440),
    38: (8, 8, 42),
    39: (8, 8, 42),
    40: (8, 8, 28),
    41: (8, 8, 28),
    42: (6, 6, 24),
    43: (6, 6, 24),
    44: (32, 32, 440),
    45: (16, 16, 88),
    46: (16, 16, 88),
    47: (32, 32, 312),
    48: (32, 32, 312),
    49: (8, 32, 50),
    50: (8, 32, 50),
    57: (16, 32, 150),
    58: (16, 32, 150),
}
LIMITI_IGNOTI = (8, 8, 28)

# Lo stato di un programma, nei 4 bit bassi del suo byte.
DISINSERITO = 0
PRE_USCITA = 1
USCITA = 2
INSERITO = 3
USCITA_PARZIALE = 4
PARZIALE = 5
FINE_PARZIALE = 6
IN_USCITA = {PRE_USCITA, USCITA, USCITA_PARZIALE}
NOMI_STATI_PROGRAMMA = {
    DISINSERITO: "disinserito",
    PRE_USCITA: "pre_uscita",
    USCITA: "uscita",
    INSERITO: "inserito",
    USCITA_PARZIALE: "uscita_parziale",
    PARZIALE: "parziale",
    FINE_PARZIALE: "fine_parziale",
}
PARZIALI = {PARZIALE, FINE_PARZIALE}

# Gli 8 byte dello stato generale, bit per bit (dal meno significativo).
BIT_STATO_GENERALE = (
    (
        "standby",
        "fault",
        "battery_alarm",
        "power_alarm",
        "tamper_active",
        "anomaly_active",
        "robbery_active",
        "technical_active",
    ),
    (
        "chime",
        "line_status",
        "prealarm",
        "program_alarm",
        "access_denied",
        "alarm",
        "system_ok",
        "cellular_status",
    ),
    (
        "tamper_alarm",
        "anomaly_alarm",
        "false_code_alarm",
        "false_key_alarm",
        "alive_alarm",
        "mask_alarm",
        "robbery_alarm",
        "technical_alarm",
    ),
    (
        "generic_memory",
        "exit_time",
        "maintenance",
        "call_active",
        "partial_warning",
        "automatic_warning",
        "zones_isolated",
        "mask_active",
    ),
    (
        "tamper_memory",
        "anomaly_memory",
        "false_code_memory",
        "false_key_memory",
        "call_memory",
        "battery_memory",
        "power_memory",
        "line_memory",
    ),
    (
        "cellular_memory",
        "voice_memory_expired",
        "answerer_on",
        "internal_siren",
        "external_siren",
        "output_1",
        "output_2",
        "local_expansion",
    ),
    (
        "panic",
        "failure_alarm",
        "failure_active",
        "mask_key_active",
        "output_3",
        "output_4",
        "isolation_inhibited",
        "failure_memory",
    ),
    (
        "tecno_output_internal_siren",
        "tecno_output_external_siren",
        "tecno_output_1",
        "tecno_output_2",
        "tecno_output_3",
        "tecno_output_4",
        "reserved_6",
        "reserved_7",
    ),
)

ZONE_PER_RICHIESTA = 25
# L'app ufficiale lascia alla centrale il tempo di passare in cifrato.
ATTESA_CIFRATURA = 0.5
# Dopo un NAK a un comando si riprova una volta, dopo un attimo: la centrale
# dice di no anche quando è occupata con la tastiera o con un'altra app.
ATTESA_RIPROVA = 1.5


class ErroreTecnoalarm(Exception):
    """Qualcosa non è andato col filo della centrale."""


class ErroreConnessione(ErroreTecnoalarm):
    """Il TCP non si apre, si chiude o non risponde in tempo."""


class ErrorePassphrase(ErroreTecnoalarm):
    """Il TCP c'è, ma la centrale non capisce: passphrase (o porta) sbagliata."""


class ErroreCodice(ErroreTecnoalarm):
    """La centrale ha rifiutato il codice utente."""


class ErroreComando(ErroreTecnoalarm):
    """La centrale ha rifiutato un comando, o il codice non lo permette."""


class ErroreNak(ErroreComando):
    """La centrale ha risposto NAK: la richiesta non l'ha eseguita."""

    def __init__(self, record: int, dettaglio: str = "NAK") -> None:
        self.record = record
        super().__init__(f"la centrale ha risposto {dettaglio} al record {record}")


# Quello che la centrale segnala nel suo stato e che di solito spiega un NAK.
MOTIVI_DEL_RIFIUTO = {
    "maintenance": "è in manutenzione",
    "tamper_active": "c'è una manomissione",
    "anomaly_active": "c'è un'anomalia",
    "fault": "c'è un guasto",
    "mask_active": "un rivelatore è accecato",
    "power_alarm": "manca la corrente",
    "battery_alarm": "la batteria è bassa",
    "exit_time": "c'è un tempo d'uscita in corso",
    "alarm": "c'è un allarme in corso",
    "prealarm": "c'è un preallarme in corso",
    "access_denied": "ha negato l'accesso",
}


class ComandoRifiutato(ErroreComando):
    """Un comando a cui la centrale ha detto NAK anche la seconda volta.

    Il testo dice dove si è fermato e, se la centrale lo segnala, perché:
    «ha rifiutato la richiesta (NAK)» non diceva niente a chi era davanti
    alla porta col telefono in mano.
    """

    def __init__(self, cosa: str, bersaglio: int, passo: str, motivi: list[str]) -> None:
        self.cosa = cosa
        self.bersaglio = bersaglio
        self.passo = passo
        self.motivi = motivi
        super().__init__(self.testo())

    def testo(self, nome: str = "") -> str:
        chi = f"«{nome}»" if nome else f"{self.cosa} {self.bersaglio + 1}"
        # Si legge dopo «La centrale ha rifiutato il comando: », che è di chi
        # lo mostra: qui solo chi e perché.
        if self.motivi:
            return f"{chi}, perché segnala che " + ", ".join(self.motivi) + "."
        if self.passo == "precedenza":
            return (
                f"{chi}, perché non ha dato la precedenza a Home Assistant e il comando senza "
                "precedenza non l'ha voluto. Di solito una tastiera o l'app myTecnoalarm la stanno "
                "usando: se non è così, manda la diagnostica dell'integrazione Tecnoalarm."
            )
        if self.cosa == "zona":
            return (
                f"{chi}, due volte e senza dire perché. Succede se la zona non si può escludere "
                "(nella programmazione della centrale non è escludibile) o se un programma che la "
                "contiene è inserito: guarda cosa segnala la tastiera."
            )
        return (
            f"{chi}, due volte e senza dire perché. Succede se una zona del programma è in "
            "anomalia o manomessa, o se il codice non può farlo: guarda cosa segnala la tastiera."
        )


class ZoneAperte(ErroreComando):
    """Il programma ha zone aperte: si inserisce solo escludendole."""

    def __init__(self, programma: int, zone: list[int]) -> None:
        self.programma = programma
        self.zone = zone
        elenco = ", ".join(str(z + 1) for z in zone)
        super().__init__(f"Il programma {programma + 1} ha zone aperte: {elenco}")


def crc16(dati: bytes) -> int:
    """CRC16 Modbus: polinomio 0xA001, partenza 0xFFFF."""
    crc = 0xFFFF
    for byte in dati:
        crc ^= byte
        for _ in range(8):
            crc = (crc >> 1) ^ (0xA001 if crc & 1 else 0)
    return crc


def chiave_da_passphrase(passphrase: str) -> bytes:
    """I primi 16 caratteri, completati con spazi; un byte per carattere."""
    return bytes(ord(c) & 0xFF for c in passphrase[:16].ljust(16))


class FlussoCFB:
    """AES-CFB a 128 bit, un byte alla volta, fatto con AES-ECB.

    La CFB di `cryptography` è finita fra i cifrari "decrepiti" e cambia posto
    da una versione all'altra; Home Assistant ne fissa una sua. La CFB è
    abbastanza semplice da farla qui: il flusso di un blocco è AES(blocco
    cifrato precedente), e il primo "precedente" è l'IV.
    """

    def __init__(self, chiave: bytes, iv: bytes, *, cifra: bool) -> None:
        if len(iv) != 16:
            raise ValueError("l'IV è di 16 byte")
        self._aes = Cipher(algorithms.AES(chiave), modes.ECB()).encryptor()
        self._cifra = cifra
        self._flusso = self._aes.update(iv)
        self._blocco = bytearray()

    def update(self, dati: bytes) -> bytes:
        uscita = bytearray(len(dati))
        for i, byte in enumerate(dati):
            fuori = byte ^ self._flusso[len(self._blocco)]
            uscita[i] = fuori
            self._blocco.append(fuori if self._cifra else byte)
            if len(self._blocco) == 16:
                self._flusso = self._aes.update(bytes(self._blocco))
                self._blocco.clear()
        return bytes(uscita)


def trama(controllo: int, sessione: int, record: int, indice: int = 0, dati: bytes = b"") -> bytes:
    """Un messaggio già pronto da cifrare: DLE raddoppiati compresi."""
    corpo = struct.pack("<HHHHHH", RECORD_PONTE, sessione, len(dati) + 6, record, indice, len(dati)) + dati
    intero = corpo + struct.pack("<H", crc16(corpo))
    return bytes((DLE, controllo)) + intero.replace(b"\x10", b"\x10\x10")


def estrai_trama(buffer: bytes | bytearray) -> tuple[bytes, int] | None:
    """Toglie dal buffer (già decifrato) una risposta intera.

    Torna (risposta senza DLE raddoppiati, byte consumati), oppure None se la
    risposta non è ancora arrivata tutta.
    """
    if len(buffer) < 2:
        return None
    if buffer[0] != DLE:
        raise ErroreTecnoalarm(f"risposta che non comincia con DLE (0x{buffer[0]:02x})")

    scarto = 0
    if buffer[1] == BUSY:
        if len(buffer) < 4:
            return None
        if buffer[2] != DLE:
            raise ErroreTecnoalarm("risposta BUSY malformata")
        scarto = 2

    controllo = buffer[scarto + 1]
    if controllo in (ACK, NAK):
        return bytes(buffer[: scarto + 2]), scarto + 2
    if controllo != RDY:
        raise ErroreTecnoalarm(f"byte di controllo inatteso 0x{controllo:02x}")

    letto = bytearray(buffer[: scarto + 2])
    cursore = scarto + 2
    attesi = None
    while cursore < len(buffer):
        byte = buffer[cursore]
        letto.append(byte)
        cursore += 1
        if byte == DLE:
            if cursore == len(buffer):
                return None
            if buffer[cursore] != DLE:
                raise ErroreTecnoalarm("DLE non raddoppiato nella risposta")
            cursore += 1
        if attesi is None and len(letto) >= scarto + 14:
            lunghezza = int.from_bytes(letto[scarto + 12 : scarto + 14], "little")
            if lunghezza > 4096:
                raise ErroreTecnoalarm(f"lunghezza implausibile {lunghezza}")
            attesi = scarto + lunghezza + 16
        if attesi is not None and len(letto) == attesi:
            return bytes(letto), cursore
        if attesi is not None and len(letto) > attesi:
            raise ErroreTecnoalarm("risposta più lunga di quanto dichiarato")
    return None


def leggi_risposta(risposta: bytes, sessione: int, record: int, indice: int, attesi: int) -> bytes:
    """Controlla una risposta e ne torna i dati."""
    scarto = 2 if risposta[1] == BUSY else 0
    controllo = risposta[scarto + 1]
    if controllo == NAK:
        raise ErroreNak(record)
    if controllo == ACK:
        if attesi:
            raise ErroreTecnoalarm("la centrale ha risposto ACK senza i dati attesi")
        return b""

    ponte, sess, interna, rec, ind, lunghezza = struct.unpack_from("<HHHHHH", risposta, scarto + 2)
    if ponte != RECORD_PONTE:
        raise ErroreTecnoalarm(f"record ponte inatteso {ponte}")
    if sess != sessione:
        raise ErroreTecnoalarm(f"sessione {sess} invece di {sessione}")
    if interna != lunghezza + 6:
        raise ErroreTecnoalarm("lunghezza interna incoerente")
    if rec != record or ind != indice:
        raise ErroreTecnoalarm(f"risposta per {rec}/{ind} invece di {record}/{indice}")
    if lunghezza != attesi:
        raise ErroreTecnoalarm(f"{lunghezza} byte invece di {attesi}")
    inizio = scarto + 14
    fine = inizio + lunghezza
    if int.from_bytes(risposta[fine : fine + 2], "little") != crc16(risposta[scarto + 2 : fine]):
        raise ErroreTecnoalarm("CRC della risposta sbagliato")
    return risposta[inizio:fine]


def schema_gruppi(modello: int) -> tuple[int, int, int, int]:
    """(lunghezza, byte dei telecomandi, dove cominciano i programmi, quanti)."""
    if modello == 13:
        return 34, 2, 2, 32
    if modello in (24, 35, 36, 44, 47, 48):
        return 36, 4, 4, 32
    if modello in (57, 58):
        return 64, 4, 32, 16
    if modello in (45, 46):
        return 20, 4, 4, 16
    if modello in (49, 50):
        return 64, 4, 32, 8
    if modello in (42, 43):
        return 12, 2, 4, 6
    return 12, 4, 4, 8


@dataclass(frozen=True, slots=True)
class Profilo:
    modello_id: int
    natura_firmware: int
    max_programmi: int
    max_telecomandi: int
    max_zone: int

    @property
    def modello(self) -> str:
        return NOMI_MODELLI.get(self.modello_id, f"Modello {self.modello_id}")

    @property
    def evolution(self) -> bool:
        return self.modello_id in MODELLI_EVOLUTION


@dataclass(frozen=True, slots=True)
class Permessi:
    programmi: frozenset[int]  # indici da 0
    telecomandi: bool | None


@dataclass(frozen=True, slots=True)
class StatoProgramma:
    stato: int
    preallarme: bool
    allarme: bool
    memoria_allarme: bool


@dataclass(frozen=True, slots=True)
class StatoGruppi:
    programmi: tuple[StatoProgramma, ...]
    telecomandi: tuple[bool, ...]


@dataclass(frozen=True, slots=True)
class StatoZona:
    aperta: bool
    esclusa: bool
    grezzo: str


@dataclass(frozen=True, slots=True)
class StatoCentrale:
    firmware: str
    tensione_rete_grezza: int
    tensione_batteria_grezza: int
    generale: dict[str, bool]
    grezzo: str


def leggi_stato_centrale(dati: bytes) -> StatoCentrale:
    generale = {
        nome: bool(dati[8 + byte] & (1 << bit))
        for byte, nomi in enumerate(BIT_STATO_GENERALE)
        for bit, nome in enumerate(nomi)
    }
    return StatoCentrale(
        firmware=f"{dati[0]}.{dati[1]} (hw {dati[2]})",
        tensione_rete_grezza=dati[5],
        tensione_batteria_grezza=dati[6],
        generale=generale,
        grezzo=dati.hex(),
    )


def leggi_stato_gruppi(dati: bytes, profilo: Profilo) -> StatoGruppi:
    _, byte_telecomandi, inizio, quanti = schema_gruppi(profilo.modello_id)
    bit_telecomandi = int.from_bytes(dati[:byte_telecomandi], "little")
    programmi = tuple(
        StatoProgramma(
            stato=valore & 0x0F,
            preallarme=bool(valore & 0x10),
            allarme=bool(valore & 0x20),
            memoria_allarme=bool(valore & 0x40),
        )
        for valore in dati[inizio : inizio + min(quanti, profilo.max_programmi)]
    )
    telecomandi = tuple(bool(bit_telecomandi & (1 << i)) for i in range(profilo.max_telecomandi))
    return StatoGruppi(programmi, telecomandi)


def leggi_zona(dati: bytes) -> StatoZona:
    return StatoZona(aperta=bool(dati[0] & 0x02 or dati[3] & 0x02), esclusa=bool(dati[0] & 0x01), grezzo=dati.hex())


def leggi_nome(grezzo: bytes, natura_firmware: int) -> str:
    """Un nome: i primi 16 byte fino al primo zero. Vuoto = mai programmato."""
    testo = grezzo[:16].split(b"\0", 1)[0]
    if natura_firmware == 5:  # firmware greco
        return testo.decode("iso-8859-7", "replace").strip()
    try:
        return testo.decode("utf-8").strip()
    except UnicodeDecodeError:
        return testo.decode("latin-1").strip()


def dati_operazione(azione: int, bersaglio: int, sessione: int, zone_escluse: list[int] | tuple[int, ...] = ()) -> bytes:
    if not 0 <= bersaglio <= 0xFF:
        raise ValueError("programma o telecomando fuori intervallo")
    if len(zone_escluse) > 25:
        raise ErroreComando("non si escludono più di 25 zone aperte in un colpo")
    dati = bytearray(60)
    dati[0], dati[1] = azione, bersaglio
    dati[4:6] = sessione.to_bytes(2, "little")
    dati[6], dati[7] = 14, 32
    for posizione, zona in enumerate(zone_escluse):
        struct.pack_into("<H", dati, 10 + posizione * 2, zona)
    return bytes(dati)


class ClienteTecnoalarm:
    """Una sessione TCP con la centrale. Indici di programmi, zone e
    telecomandi da 0, come li vuole la centrale.

    Si usa così:

        async with ClienteTecnoalarm(host, passphrase, codice) as centrale:
            profilo = await centrale.profilo()
    """

    def __init__(
        self,
        host: str,
        passphrase: str,
        codice: str,
        *,
        porta: int = PORTA_PREDEFINITA,
        app_id: int = 1,
        timeout: float = 8.0,
    ) -> None:
        if not host:
            raise ValueError("serve l'indirizzo della centrale")
        if not passphrase:
            raise ValueError("serve la passphrase di rete")
        if not codice.isdigit() or not 4 <= len(codice) <= 6:
            raise ValueError("il codice è di 4-6 cifre")
        if not 0 <= app_id <= 0xFFFF:
            raise ValueError("l'app ID sta in 16 bit")
        self.host = host
        self.porta = porta
        self.timeout = timeout
        self._chiave = chiave_da_passphrase(passphrase)
        self._codice = codice
        self._app_id = app_id
        self.sessione = 0
        self._lettore: asyncio.StreamReader | None = None
        self._scrittore: asyncio.StreamWriter | None = None
        self._cifra: FlussoCFB | None = None
        self._decifra: FlussoCFB | None = None
        self._ricevuti = bytearray()
        self._profilo: Profilo | None = None
        self._permessi: Permessi | None = None
        # L'ultimo comando che la centrale ha rifiutato: va nella diagnostica.
        self.ultimo_rifiuto: dict[str, object] | None = None

    @property
    def collegato(self) -> bool:
        return self._scrittore is not None

    @property
    def master(self) -> bool:
        return self.sessione == 1

    async def __aenter__(self) -> ClienteTecnoalarm:
        await self.connetti()
        return self

    async def __aexit__(self, *_: object) -> None:
        await self.chiudi()

    async def connetti(self) -> None:
        await self.chiudi()
        self.sessione = 0
        self._ricevuti.clear()
        try:
            self._lettore, self._scrittore = await asyncio.wait_for(
                asyncio.open_connection(self.host, self.porta), self.timeout
            )
        except (OSError, TimeoutError) as err:
            raise ErroreConnessione(f"{self.host}:{self.porta} non risponde: {err}") from err

        try:
            iv = secrets.token_bytes(16)
            self._cifra = FlussoCFB(self._chiave, iv, cifra=True)
            self._decifra = FlussoCFB(self._chiave, iv, cifra=False)
            await asyncio.sleep(ATTESA_CIFRATURA)
            self._scrittore.write(iv)
            await self._scrittore.drain()
            try:
                await self._scambio(R_OROLOGIO, attesi=10)
            except ErroreTecnoalarm as err:
                raise ErrorePassphrase(
                    f"la centrale non risponde all'ora: passphrase di rete o porta sbagliata ({err})"
                ) from err

            autenticazione = bytearray(48)
            autenticazione[:2] = self._app_id.to_bytes(2, "little")
            autenticazione[2 : 2 + len(self._codice)] = bytes(map(int, self._codice))
            autenticazione[8] = 1
            try:
                risposta = await self._scambio(R_AUTENTICAZIONE, dati=bytes(autenticazione), attesi=3)
            except ErroreConnessione:
                raise
            except ErroreTecnoalarm as err:
                raise ErroreCodice(f"la centrale ha rifiutato il codice ({err})") from err
            if risposta[0] != ACK:
                raise ErroreCodice(f"la centrale ha rifiutato il codice (risposta {risposta.hex()})")
            self.sessione = int.from_bytes(risposta[1:3], "little")
            _LOGGER.debug("Collegato a %s:%d, sessione %d", self.host, self.porta, self.sessione)
        except BaseException:
            await self.chiudi()
            raise

    async def chiudi(self) -> None:
        scrittore, self._scrittore, self._lettore = self._scrittore, None, None
        if scrittore is None:
            return
        scrittore.close()
        try:
            await asyncio.wait_for(scrittore.wait_closed(), 2)
        except (OSError, TimeoutError):
            pass

    async def _scambio(self, record: int, indice: int = 0, dati: bytes = b"", attesi: int = 0) -> bytes:
        if self._scrittore is None or self._lettore is None or self._cifra is None or self._decifra is None:
            raise ErroreConnessione("non collegato")
        try:
            self._scrittore.write(self._cifra.update(trama(STX, self.sessione, record, indice, dati)))
            await self._scrittore.drain()
            async with asyncio.timeout(self.timeout):
                while True:
                    intera = estrai_trama(self._ricevuti)
                    if intera is not None:
                        risposta, consumati = intera
                        del self._ricevuti[:consumati]
                        return leggi_risposta(risposta, self.sessione, record, indice, attesi)
                    pezzo = await self._lettore.read(4096)
                    if not pezzo:
                        raise ErroreConnessione("la centrale ha chiuso la connessione")
                    self._ricevuti.extend(self._decifra.update(pezzo))
        except TimeoutError as err:
            raise ErroreConnessione(f"nessuna risposta al record {record}") from err
        except OSError as err:
            raise ErroreConnessione(f"connessione persa: {err}") from err

    # --- Letture ---------------------------------------------------------

    async def profilo(self) -> Profilo:
        if self._profilo is None:
            info = await self._scambio(R_INFO_CENTRALE, attesi=16)
            programmi, telecomandi, zone = LIMITI_MODELLI.get(info[0], LIMITI_IGNOTI)
            self._profilo = Profilo(info[0], info[1], programmi, telecomandi, zone)
        return self._profilo

    async def stato_centrale(self) -> StatoCentrale:
        return leggi_stato_centrale(await self._scambio(R_STATO_CENTRALE, attesi=16))

    async def stato_gruppi(self) -> StatoGruppi:
        profilo = await self.profilo()
        lunghezza = schema_gruppi(profilo.modello_id)[0]
        record = R_STATO_GRUPPI_EVOLUTION if profilo.evolution else R_STATO_GRUPPI
        return leggi_stato_gruppi(await self._scambio(record, attesi=lunghezza), profilo)

    async def permessi(self) -> Permessi:
        if self._permessi is None:
            modello = (await self.profilo()).modello_id
            lunghezza = 12 if modello in (35, 36, 47, 48) else 8
            dati = await self._scambio(R_PERMESSI, indice=self.sessione, attesi=lunghezza)
            maschera = int.from_bytes(dati[:4], "little")
            posto = (4 if modello in (35, 36, 47, 48, 57, 58) else 0) + 6
            massimo = (await self.profilo()).max_programmi
            self._permessi = Permessi(
                programmi=frozenset(i for i in range(massimo) if maschera & (1 << i)),
                telecomandi=(not bool(dati[posto] & 0x02)) if posto < len(dati) else None,
            )
        return self._permessi

    async def nome(self, tipo: str, indice: int) -> str:
        """Il nome di un programma, una zona o un telecomando; vuoto se non c'è."""
        profilo = await self.profilo()
        lungo = profilo.modello_id in MODELLI_TESTO_LUNGO
        if tipo == "programma":
            record, lunghezza = R_NOME_PROGRAMMA, 32 if lungo else 24
        elif tipo == "zona":
            record, lunghezza = R_NOME_ZONA, 32 if lungo else 24
        elif tipo == "telecomando":
            if profilo.evolution:
                record, lunghezza = R_NOME_TELECOMANDO_EVOLUTION, 38
            else:
                record, lunghezza = R_NOME_TELECOMANDO, 34 if lungo else 26
        else:
            raise ValueError(f"tipo sconosciuto {tipo!r}")
        grezzo = await self._scambio(record, indice=indice, attesi=lunghezza)
        return leggi_nome(grezzo, profilo.natura_firmware)

    async def stati_zone(self) -> list[StatoZona]:
        totale = (await self.profilo()).max_zone
        zone: list[StatoZona] = []
        inizio = 0
        while inizio < totale:
            quante = min(ZONE_PER_RICHIESTA, totale - inizio)
            grezzo = await self._scambio(
                R_STATO_ZONE, indice=inizio, dati=struct.pack("<H", quante), attesi=quante * 4
            )
            zone.extend(leggi_zona(grezzo[i * 4 : i * 4 + 4]) for i in range(quante))
            inizio += quante
        return zone

    async def zone_aperte(self, programma: int) -> list[int]:
        await self._controlla("programma", programma)
        risposta = await self._scambio(
            R_OPERAZIONE, dati=dati_operazione(OP_ZONE_APERTE, programma, self.sessione), attesi=104
        )
        if risposta[0] != ACK:
            raise ErroreComando(f"lettura delle zone aperte rifiutata ({risposta[:4].hex()})")
        quante = int.from_bytes(risposta[2:4], "little")
        if quante > 50:
            raise ErroreTecnoalarm(f"numero di zone aperte implausibile: {quante}")
        return [int.from_bytes(risposta[4 + i * 2 : 6 + i * 2], "little") for i in range(quante)]

    # --- Comandi ---------------------------------------------------------

    async def inserisci(self, programma: int, *, escludi_aperte: bool = False) -> list[int]:
        """Inserisce un programma. Torna le zone aperte che ha escluso."""
        await self._controlla("programma", programma)
        if programma not in (await self.permessi()).programmi:
            raise ErroreComando(f"il codice non comanda il programma {programma + 1}")
        if (await self.stato_centrale()).generale["maintenance"]:
            raise ErroreComando("la centrale è in manutenzione")

        async def le_aperte() -> list[int]:
            aperte = await self.zone_aperte(programma)
            if aperte and not escludi_aperte:
                raise ZoneAperte(programma, aperte)
            return aperte

        return await self._comanda(OP_INSERISCI, programma, "programma", le_aperte)

    async def disinserisci(self, programma: int) -> None:
        await self._controlla("programma", programma)
        if programma not in (await self.permessi()).programmi:
            raise ErroreComando(f"il codice non comanda il programma {programma + 1}")
        await self._comanda(OP_DISINSERISCI, programma, "programma")

    async def telecomando(self, telecomando: int, acceso: bool) -> None:
        await self._controlla("telecomando", telecomando)
        if (await self.permessi()).telecomandi is False:
            raise ErroreComando("il codice non comanda i telecomandi")
        await self._comanda(OP_TELECOMANDO_ON if acceso else OP_TELECOMANDO_OFF, telecomando, "telecomando")

    async def _comanda(
        self,
        azione: int,
        bersaglio: int,
        cosa: str,
        zone: Callable[[], Awaitable[list[int]]] | None = None,
    ) -> list[int]:
        """Precedenza e comando; a un NAK si riprova una volta, poi si dice perché.

        Un NAK vuol dire che la centrale non ha eseguito niente: riprovare non
        inserisce due volte. Le zone aperte si rileggono a ogni giro, perché
        nel frattempo qualcuno può aver aperto una porta.

        La precedenza negata non ferma il comando: una TP42 la negava sempre,
        due volte su due, senza segnalare niente nel suo stato. Se la centrale
        il comando lo vuole solo con la precedenza, lo rifiuta lei; se no si
        inserisce lo stesso. Per questo la precedenza negata non è un avviso
        nel registro: con la TP42 sarebbe una riga a ogni comando andato bene.
        Se poi il comando lo rifiuta, il passo negato finisce nel perché e in
        `ultimo_rifiuto`.
        """
        passi: list[str] = []
        for tentativo in (1, 2):
            escluse = await zone() if zone else []
            try:
                await self._priorita()
            except ErroreNak as err:
                passi.append("precedenza")
                _LOGGER.debug(
                    "La centrale ha negato la precedenza (%s %d, tentativo %d): %s; si manda il comando lo stesso",
                    cosa,
                    bersaglio + 1,
                    tentativo,
                    err,
                )
            try:
                await self._operazione(azione, bersaglio, escluse)
            except ErroreNak as err:
                passi.append("comando")
                _LOGGER.warning(
                    "La centrale ha detto NAK al comando (%s %d, tentativo %d): %s",
                    cosa,
                    bersaglio + 1,
                    tentativo,
                    err,
                )
                if tentativo == 1:
                    await asyncio.sleep(ATTESA_RIPROVA)
                continue
            self.ultimo_rifiuto = None
            return escluse
        motivi = await self._motivi_del_rifiuto()
        passo = "precedenza" if "precedenza" in passi else "comando"
        self.ultimo_rifiuto = {
            "cosa": cosa,
            "bersaglio": bersaglio + 1,
            "azione": azione,
            "passi_rifiutati": passi,
            "sessione": self.sessione,
            "codice_master": self.master,
            "motivi": motivi,
        }
        raise ComandoRifiutato(cosa, bersaglio, passo, motivi)

    async def _motivi_del_rifiuto(self) -> list[str]:
        try:
            generale = (await self.stato_centrale()).generale
        except ErroreTecnoalarm:
            return []
        return [motivo for chiave, motivo in MOTIVI_DEL_RIFIUTO.items() if generale.get(chiave)]

    async def escludi_zona(self, zona: int, esclusa: bool) -> None:
        """Esclude o reinclude una zona, con la stessa regola dei comandi.

        La precedenza negata non ferma l'esclusione: la TP42 la nega sempre, e
        fermarsi lì voleva dire non poter escludere niente — «NAK al record
        2319» a ogni tocco dell'interruttore. Se l'esclusione la vuole solo con
        la precedenza, la rifiuta lei. A un NAK si riprova una volta.
        """
        await self._controlla("zona", zona)
        if not self.master:
            raise ErroreComando("escludere una zona richiede il codice master")
        record = R_ESCLUDI_ZONA if esclusa else R_REINCLUDI_ZONA
        passi: list[str] = []
        for tentativo in (1, 2):
            try:
                await self._priorita()
            except ErroreNak as err:
                passi.append("precedenza")
                _LOGGER.debug(
                    "La centrale ha negato la precedenza (zona %d, tentativo %d): %s; si esclude lo stesso",
                    zona + 1,
                    tentativo,
                    err,
                )
            try:
                risposta = await self._scambio(record, indice=zona, attesi=1)
                if risposta != bytes((ACK,)):
                    raise ErroreNak(record, f"{risposta.hex()} invece di ACK")
            except ErroreNak as err:
                passi.append("comando")
                _LOGGER.warning(
                    "La centrale ha detto NAK all'%s della zona %d (tentativo %d): %s",
                    "esclusione" if esclusa else "inclusione",
                    zona + 1,
                    tentativo,
                    err,
                )
                if tentativo == 1:
                    await asyncio.sleep(ATTESA_RIPROVA)
                continue
            self.ultimo_rifiuto = None
            return
        motivi = await self._motivi_del_rifiuto()
        self.ultimo_rifiuto = {
            "cosa": "zona",
            "bersaglio": zona + 1,
            "azione": record,
            "passi_rifiutati": passi,
            "sessione": self.sessione,
            "codice_master": self.master,
            "motivi": motivi,
        }
        raise ComandoRifiutato("zona", zona, "precedenza" if "precedenza" in passi else "comando", motivi)

    async def _priorita(self) -> None:
        await self._scambio(R_PRIORITA, dati=b"\x01\x00\x00\x00")

    async def _operazione(self, azione: int, bersaglio: int, zone_escluse: list[int] | tuple[int, ...] = ()) -> None:
        risposta = await self._scambio(
            R_OPERAZIONE, dati=dati_operazione(azione, bersaglio, self.sessione, zone_escluse), attesi=1
        )
        if risposta != bytes((ACK,)):
            raise ErroreNak(R_OPERAZIONE, f"{risposta.hex()} invece di ACK")

    async def _controlla(self, tipo: str, indice: int) -> None:
        profilo = await self.profilo()
        massimo = {
            "programma": profilo.max_programmi,
            "telecomando": profilo.max_telecomandi,
            "zona": profilo.max_zone,
        }[tipo]
        if not 0 <= indice < massimo:
            raise ValueError(f"{tipo} {indice + 1} fuori da 1..{massimo}")
