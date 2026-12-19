"""Una centrale Tecnoalarm finta (una TP42) che parla il protocollo locale.

È scritta apposta senza usare `protocollo.py`: trame, CRC e cifratura sono
rifatti qui, e la cifratura usa la CFB di `cryptography` invece di quella fatta
a mano dall'integrazione. Così le prove confrontano due scritture diverse
dello stesso protocollo, non una con sé stessa.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
import struct
import warnings

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms

with warnings.catch_warnings():
    warnings.simplefilter("ignore")
    from cryptography.hazmat.primitives.ciphers.modes import CFB

DLE, STX, ACK, RDY, NAK = 0x10, 0x02, 0x06, 0x0C, 0x15

PASSPHRASE = "segreta-di-rete"
CODICE_MASTER = "123456"
CODICE_UTENTE = "222222"

NOMI_PROGRAMMI = ["Totale", "Perimetrale", "Notte", "", "", "", "", ""]
NOMI_TELECOMANDI = ["Cancello", "Luci giardino", "", "", "", "", "", ""]
NOMI_ZONE = ["Porta ingresso", "Finestra cucina", "IR soggiorno", "Volum. camera", "Fumo cucina"] + [""] * 37
ZONE_DEI_PROGRAMMI = {0: [0, 1, 2, 3, 4], 1: [0, 1], 2: [0, 1, 2]}


def _crc(dati: bytes) -> int:
    crc = 0xFFFF
    for b in dati:
        crc ^= b
        for _ in range(8):
            crc = (crc >> 1) ^ (0xA001 if crc & 1 else 0)
    return crc


@dataclass
class StatoFinto:
    programmi: list[int] = field(default_factory=lambda: [0] * 8)
    allarmi: set[int] = field(default_factory=set)
    preallarmi: set[int] = field(default_factory=set)
    telecomandi: list[bool] = field(default_factory=lambda: [False] * 8)
    aperte: set[int] = field(default_factory=set)
    escluse: set[int] = field(default_factory=set)
    generale: set[tuple[int, int]] = field(default_factory=set)  # (byte, bit)
    connessioni: int = 0
    comandi: list[tuple[int, int, list[int]]] = field(default_factory=list)
    rifiuta_tutto: bool = False
    # Quante volte ancora dire NAK (col solo byte di controllo) ai comandi.
    nak_ai_comandi: int = 0
    # La precedenza negata sempre, e se senza precedenza i comandi si rifiutano.
    nega_precedenza: bool = False
    vuole_precedenza: bool = False
    # Quante delle prossime connessioni chiudere subito, come una centrale
    # occupata con l'app o con la tastiera.
    chiudi_le_prossime: int = 0


class CentraleFinta:
    def __init__(self, passphrase: str = PASSPHRASE) -> None:
        self.chiave = passphrase[:16].ljust(16).encode("latin-1")
        self.stato = StatoFinto()
        self._server: asyncio.Server | None = None
        self.porta = 0

    async def avvia(self) -> None:
        self._server = await asyncio.start_server(self._cliente, "127.0.0.1", 0)
        self.porta = self._server.sockets[0].getsockname()[1]

    async def ferma(self) -> None:
        if self._server is not None:
            self._server.close()
            await self._server.wait_closed()

    # --- Il filo -----------------------------------------------------------

    async def _cliente(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        self.stato.connessioni += 1
        if self.stato.chiudi_le_prossime > 0:
            self.stato.chiudi_le_prossime -= 1
            scrittore.close()
            return
        try:
            iv = await lettore.readexactly(16)
            cifrario = Cipher(algorithms.AES(self.chiave), CFB(iv))
            decifra, cifra = cifrario.decryptor(), cifrario.encryptor()
            buffer = bytearray()
            sessione_aperta = 0
            while True:
                pezzo = await lettore.read(4096)
                if not pezzo:
                    return
                buffer.extend(decifra.update(pezzo))
                while (trama := self._togli(buffer)) is not None:
                    sessione, record, indice, dati = trama
                    if record == 2305:
                        sessione_aperta = self._sessione_del_codice(dati)
                    risposta = self._rispondi(sessione, sessione_aperta, record, indice, dati)
                    if risposta is None:
                        continue  # come una centrale che non ha capito: silenzio
                    scrittore.write(cifra.update(risposta))
                    await scrittore.drain()
        except (asyncio.IncompleteReadError, ConnectionError):
            return
        finally:
            scrittore.close()

    @staticmethod
    def _togli(buffer: bytearray) -> tuple[int, int, int, bytes] | None:
        """Una richiesta intera (DLE STX, DLE raddoppiati), o None."""
        if len(buffer) < 2:
            return None
        if buffer[0] != DLE or buffer[1] != STX:
            # Rumore (passphrase sbagliata): si butta e si resta zitti.
            buffer.clear()
            return None
        corpo = bytearray()
        i = 2
        while i < len(buffer):
            b = buffer[i]
            if b == DLE:
                if i + 1 >= len(buffer):
                    return None
                i += 1
            corpo.append(b)
            i += 1
            if len(corpo) >= 12:
                lunghezza = struct.unpack_from("<H", corpo, 10)[0]
                if len(corpo) == 12 + lunghezza + 2:
                    del buffer[:i]
                    ponte, sessione, interna, record, indice, lung = struct.unpack_from("<HHHHHH", corpo)
                    assert ponte == 2304
                    assert interna == lung + 6
                    assert struct.unpack_from("<H", corpo, 12 + lung)[0] == _crc(bytes(corpo[: 12 + lung]))
                    return sessione, record, indice, bytes(corpo[12 : 12 + lung])
        return None

    @staticmethod
    def _rdy(sessione: int, record: int, indice: int, dati: bytes) -> bytes:
        corpo = struct.pack("<HHHHHH", 2304, sessione, len(dati) + 6, record, indice, len(dati)) + dati
        corpo += struct.pack("<H", _crc(corpo))
        return bytes((DLE, RDY)) + corpo.replace(b"\x10", b"\x10\x10")

    @staticmethod
    def _sessione_del_codice(dati: bytes) -> int:
        for codice, sessione in ((CODICE_MASTER, 1), (CODICE_UTENTE, 5)):
            if dati[2 : 2 + len(codice)] == bytes(map(int, codice)) and not any(dati[2 + len(codice) : 8]):
                return sessione
        return 0

    def _rispondi(self, sessione: int, aperta: int, record: int, indice: int, dati: bytes) -> bytes | None:
        s = self.stato
        if record == 1:
            return self._rdy(0, 1, 0, bytes(range(10)))
        if record == 2305:
            if aperta == 0:
                return self._rdy(0, record, 0, bytes((NAK, 0, 0)))
            return self._rdy(0, record, 0, bytes((ACK,)) + aperta.to_bytes(2, "little"))
        assert sessione == aperta, "richiesta con una sessione diversa da quella data"
        r = lambda d: self._rdy(sessione, record, indice, d)  # noqa: E731
        if record == 2313:
            return r(bytes((38, 1)) + bytes(14))
        if record == 2318:
            stato = bytearray(16)
            stato[0:3] = b"\x03\x0a\x02"
            stato[5], stato[6] = 220, 137
            for byte, bit in s.generale:
                stato[8 + byte] |= 1 << bit
            if s.allarmi:
                stato[9] |= 1 << 5
            return r(bytes(stato))
        if record == 2317:
            dati_gruppi = bytearray(12)
            dati_gruppi[0:4] = sum(1 << i for i, acceso in enumerate(s.telecomandi) if acceso).to_bytes(4, "little")
            for i, stato_p in enumerate(s.programmi):
                valore = stato_p
                valore |= 0x10 if i in s.preallarmi else 0
                valore |= 0x20 if i in s.allarmi else 0
                dati_gruppi[4 + i] = valore
            return r(bytes(dati_gruppi))
        if record == 2314:
            assert indice == sessione
            permessi = bytearray(8)
            maschera = 0xFF if sessione == 1 else 0b011
            permessi[0:4] = maschera.to_bytes(4, "little")
            permessi[6] = 0 if sessione == 1 else 0x02
            return r(bytes(permessi))
        if record in (2307, 2310, 2308):
            nomi, lunghezza = {
                2307: (NOMI_PROGRAMMI, 32),
                2310: (NOMI_ZONE, 32),
                2308: (NOMI_TELECOMANDI, 34),
            }[record]
            return r(nomi[indice].encode("utf-8").ljust(lunghezza, b"\0"))
        if record == 2316:
            quante = struct.unpack("<H", dati)[0]
            risposta = bytearray()
            for zona in range(indice, indice + quante):
                b0 = (0x02 if zona in s.aperte else 0) | (0x01 if zona in s.escluse else 0)
                risposta += bytes((b0, 0, 0, 0))
            return r(bytes(risposta))
        if record == 2319:
            return bytes((DLE, NAK)) if s.nega_precedenza else bytes((DLE, ACK))
        if record in (2320, 2321):
            if sessione != 1:
                return r(bytes((NAK,)))
            if s.nega_precedenza and s.vuole_precedenza:
                return bytes((DLE, NAK))
            (s.escluse.add if record == 2320 else s.escluse.discard)(indice)
            return r(bytes((ACK,)))
        if record == 2306:
            return self._operazione(sessione, r, dati)
        return bytes((DLE, NAK))

    def _operazione(self, sessione: int, r, dati: bytes) -> bytes:
        s = self.stato
        azione, bersaglio = dati[0], dati[1]
        assert int.from_bytes(dati[4:6], "little") == sessione
        assert (dati[6], dati[7]) == (14, 32)
        aperte = sorted(z for z in ZONE_DEI_PROGRAMMI.get(bersaglio, []) if z in s.aperte and z not in s.escluse)
        # Nei dati non c'è un conteggio: la zona 0 e il riempimento sono
        # entrambi zero. Si leggono tante voci quante sono le zone aperte.
        escluse = list(struct.unpack_from("<25H", dati, 10)[: len(aperte)])
        if s.nega_precedenza and s.vuole_precedenza and azione != 24:
            return bytes((DLE, NAK))
        if s.nak_ai_comandi and azione != 24:
            s.nak_ai_comandi -= 1
            return bytes((DLE, NAK))
        if s.rifiuta_tutto and azione != 24:
            return r(bytes((NAK,)))
        if azione == 24:
            risposta = bytearray(104)
            risposta[0] = ACK
            risposta[2:4] = len(aperte).to_bytes(2, "little")
            for i, z in enumerate(aperte):
                risposta[4 + i * 2 : 6 + i * 2] = z.to_bytes(2, "little")
            return r(bytes(risposta))
        s.comandi.append((azione, bersaglio, escluse))
        if azione == 3:
            if aperte and escluse != aperte:
                return r(bytes((NAK,)))  # zone aperte non escluse: non si inserisce
            s.programmi[bersaglio] = 5 if aperte else 3
        elif azione == 4:
            s.programmi[bersaglio] = 0
            s.allarmi.discard(bersaglio)
            s.preallarmi.discard(bersaglio)
        elif azione in (11, 12):
            s.telecomandi[bersaglio] = azione == 11
        return r(bytes((ACK,)))
