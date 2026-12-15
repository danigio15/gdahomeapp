"""Una centrale SATEL INTEGRA finta dietro al suo modulo ETHM-1 Plus: il
«protocollo di integrazione», in TCP, su 127.0.0.1.

Parla le cornici vere (`FE FE comando dati crc FE 0D`, FE scritto FE F0) e, se
ha una chiave di integrazione, le vuole cifrate. Tiene un cliente solo: a chi
arriva secondo dice «Busy!» e chiude. A un comando che non conosce non
risponde, come la vera. Tiene il conto di quello che le è stato chiesto, così
le prove sanno che cosa è passato sul filo.

Il CRC, le cornici e la cifratura qui sono riscritti da capo, non presi dalla
marca: se la marca sbagliasse, la finta non sbaglierebbe con lei.
"""

from __future__ import annotations

import asyncio
from collections.abc import Iterator
import contextlib
import os
from unittest.mock import patch

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

CODICE = "246810"
CHIAVE = "prova-chiave"
# 66 è la INTEGRA 64 Plus; 72 la 256 Plus, con le maschere lunghe.
TIPO, MODELLO = 66, "INTEGRA 64 Plus"
VERSIONE, FIRMWARE = b"12320120527", "1.23 (2012-05-27)"
ITALIANO = 6

_MARCA = "custom_components.gdahome_antifurto.marche.satel"


def crc(dati: bytes) -> int:
    somma = 0x147A
    for byte in dati:
        somma = ((somma << 1) | (somma >> 15)) & 0xFFFF
        somma = ~somma & 0xFFFF
        somma = (somma + (somma >> 8) + byte) & 0xFFFF
    return somma


def cornice(comando: int, dati: bytes = b"") -> bytes:
    corpo = bytes([comando]) + dati
    corpo += bytes([crc(corpo) >> 8, crc(corpo) & 0xFF])
    fuori = bytearray(b"\xfe\xfe")
    for byte in corpo:
        fuori.append(byte)
        if byte == 0xFE:
            fuori.append(0xF0)
    return bytes(fuori + b"\xfe\x0d")


def _corpo(grezza: bytes) -> bytes | None:
    """Da una cornice intera, comando e dati; None se il CRC non torna."""
    dentro = grezza[:-2].lstrip(b"\xfe").replace(b"\xfe\xf0", b"\xfe")
    if len(dentro) < 3 or crc(dentro[:-2]) != (dentro[-2] << 8 | dentro[-1]):
        return None
    return dentro[:-2]


def _maschera(numeri, lunga: int) -> bytes:
    """Un bit per numero; quelli che in una maschera corta non stanno non ci sono."""
    fuori = bytearray(lunga)
    for numero in numeri:
        if numero <= lunga * 8:
            fuori[(numero - 1) // 8] |= 1 << ((numero - 1) % 8)
    return bytes(fuori)


def _numeri(maschera: bytes) -> set[int]:
    return {byte * 8 + bit + 1 for byte, valore in enumerate(maschera) for bit in range(8) if valore & (1 << bit)}


class _Aes:
    """La cifratura del modulo: AES-192, la chiave di dodici caratteri due volte."""

    def __init__(self, chiave: str) -> None:
        self._aes = Cipher(algorithms.AES((chiave.encode("ascii")[:12].ljust(12)) * 2), modes.ECB())

    def _blocco(self, dati: bytes, *, indietro: bool = False) -> bytes:
        verso = self._aes.decryptor() if indietro else self._aes.encryptor()
        return verso.update(dati) + verso.finalize()

    @staticmethod
    def _xor(a: bytes, b: bytes) -> bytes:
        return bytes(x ^ y for x, y in zip(a, b, strict=False))

    def cifra(self, dati: bytes) -> bytes:
        dati = dati.ljust(16, b"\x00")
        catena, fuori = self._blocco(bytes(16)), b""
        while dati:
            pezzo, dati = dati[:16], dati[16:]
            if len(pezzo) == 16:
                catena = self._blocco(self._xor(pezzo, catena))
                fuori += catena
            else:
                fuori += self._xor(pezzo, self._blocco(catena))
        return fuori

    def decifra(self, dati: bytes) -> bytes:
        catena, fuori = self._blocco(bytes(16)), b""
        while dati:
            pezzo, dati = dati[:16], dati[16:]
            if len(pezzo) == 16:
                fuori += self._xor(self._blocco(pezzo, indietro=True), catena)
                catena = pezzo
            else:
                fuori += self._xor(pezzo, self._blocco(catena))
        return fuori


class CentraleSatelFinta:
    def __init__(self, chiave: str = "", tipo: int = TIPO) -> None:
        self.chiave = chiave
        self.tipo = tipo
        self.lingua, self.alfabeto = ITALIANO, "cp1252"
        # Il modulo dichiara (bit 0) di saper dare le maschere da 32 byte.
        self.modulo = b"20520180111\x01"
        self.codici = {CODICE}
        # Codici che la centrale conosce ma che non possono comandare.
        self.senza_accesso: set[str] = set()
        self.aree: dict[int, dict] = {}
        self.zone: dict[int, dict] = {}
        self.aggiungi_area(1, "Casa")
        self.aggiungi_zona(1, "Porta ingresso")
        self.aggiungi_zona(2, "Finestra cucina")
        self.aggiungi_zona(3, "IR soggiorno")
        # I bit accesi nei tre byte dei guasti della centrale (6 batteria, 7 rete).
        self.guasti: set[int] = set()
        self.occupata = False  # un'altra applicazione tiene il modulo
        self.muta = False  # prende i comandi e non risponde
        self.sorde: set[int] = set()  # comandi che questa centrale non conosce
        self.tempo_uscita = False  # inserendo, l'area passa prima dal tempo d'uscita
        self.rifiuto = 0x11  # come dice di no quando c'è una zona aperta
        self.non_pronta = False  # dice di no anche con tutto chiuso (un guasto)
        self.buon_esito = 0xFF  # «accettato»; certi comandi li chiude con 00
        self.ricevuti: list[tuple[int, bytes]] = []
        self.collegamenti = 0
        self.rifiutati = 0  # quanti si sono sentiti dire «Busy!»
        self.porta = 0
        self._server: asyncio.Server | None = None
        self._cliente: asyncio.StreamWriter | None = None
        self._aperti: set[asyncio.StreamWriter] = set()
        self._aes = _Aes(chiave) if chiave else None
        self._lui = 0  # il numero del cliente, nei pacchetti cifrati
        self._contatore = 0

    # --- Per le prove ----------------------------------------------------------

    def aggiungi_area(self, numero: int, nome: str) -> dict:
        self.aree[numero] = {
            "nome": nome,
            "modo": None,
            "uscita": False,
            "ingresso": False,
            "allarme": False,
            "incendio": False,
        }
        return self.aree[numero]

    def aggiungi_zona(self, numero: int, nome: str, area: int = 1) -> dict:
        self.zone[numero] = {
            "nome": nome,
            "area": area,
            "aperta": False,
            "esclusa": False,
            "sabotaggio": False,
            "allarme": False,
        }
        return self.zone[numero]

    def apri(self, numero: int, aperta: bool = True) -> None:
        self.zone[numero]["aperta"] = aperta

    def fine_uscita(self) -> None:
        for area in self.aree.values():
            area["uscita"] = False

    def comandi(self, comando: int) -> list[bytes]:
        """I dati di tutte le volte che è arrivato quel comando."""
        return [dati for chi, dati in self.ricevuti if chi == comando]

    async def stacca(self) -> None:
        """Il modulo lascia cadere il cliente, come fa con chi tace troppo."""
        if self._cliente is not None:
            cliente, self._cliente = self._cliente, None
            cliente.close()
            with contextlib.suppress(OSError):
                await cliente.wait_closed()

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        self._server = await asyncio.start_server(self._servi, "127.0.0.1", self.porta)
        self.porta = self._server.sockets[0].getsockname()[1]

    async def ferma(self) -> None:
        if self._server is None:
            return
        self._server.close()
        for aperto in list(self._aperti):
            aperto.close()
        with contextlib.suppress(OSError, TimeoutError):
            async with asyncio.timeout(2):
                await self._server.wait_closed()
        self._server = None

    async def _servi(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        self._aperti.add(scrittore)
        try:
            if self._cliente is not None:
                # Chi c'era può essersene appena andato: gli si dà un attimo.
                await asyncio.sleep(0.01)
            if self.occupata or self._cliente is not None:
                self.rifiutati += 1
                scrittore.write(b"Busy!\r\n")
                await scrittore.drain()
                return
            self._cliente = scrittore
            self.collegamenti += 1
            self._contatore = 0
            await (self._cifrato(lettore, scrittore) if self._aes else self._in_chiaro(lettore, scrittore))
        except (OSError, asyncio.IncompleteReadError):
            pass
        finally:
            if self._cliente is scrittore:
                self._cliente = None
            self._aperti.discard(scrittore)
            scrittore.close()

    async def _in_chiaro(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        while self._cliente is scrittore:
            grezza = await lettore.readuntil(b"\xfe\x0d")
            corpo = _corpo(grezza[max(grezza.rfind(b"\xfe\xfe"), 0) :])
            if corpo is None:
                continue
            risposta = self._rispondi(corpo[0], corpo[1:])
            if risposta is not None:
                scrittore.write(risposta)
                await scrittore.drain()

    async def _cifrato(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        assert self._aes is not None
        while self._cliente is scrittore:
            lungo = (await lettore.readexactly(1))[0]
            chiaro = self._aes.decifra(await lettore.readexactly(lungo))
            inizio, fine = chiaro.find(b"\xfe\xfe", 6), chiaro.find(b"\xfe\x0d", 6)
            corpo = _corpo(chiaro[inizio : fine + 2]) if 0 <= inizio < fine else None
            if corpo is None:
                # Con un'altra chiave non si capisce niente: il modulo chiude.
                return
            self._lui = chiaro[4]
            risposta = self._rispondi(corpo[0], corpo[1:])
            if risposta is not None:
                testa = os.urandom(2) + self._contatore.to_bytes(2, "big") + bytes([0x5A, self._lui])
                self._contatore += 1
                pacchetto = self._aes.cifra(testa + risposta)
                scrittore.write(bytes([len(pacchetto)]) + pacchetto)
                await scrittore.drain()

    # --- Il protocollo ---------------------------------------------------------

    def _lunga(self, dati: bytes) -> int:
        """Le maschere delle zone: 16 byte, 32 se la domanda porta un byte in più."""
        return 32 if dati else 16

    def _rispondi(self, comando: int, dati: bytes) -> bytes | None:
        self.ricevuti.append((comando, dati))
        if self.muta or comando in self.sorde:
            return None
        zone = {
            0x00: "aperta",
            0x01: "sabotaggio",
            0x02: "allarme",
            0x06: "esclusa",
        }
        if comando in zone:
            return cornice(comando, _maschera((n for n, z in self.zone.items() if z[zone[comando]]), self._lunga(dati)))
        if comando == 0x03:
            return cornice(comando, bytes(self._lunga(dati)))
        aree = {
            0x0A: lambda a: a["modo"] is not None and not a["uscita"],
            0x2A: lambda a: a["modo"] == 1 and not a["uscita"],
            0x0B: lambda a: a["modo"] == 2 and not a["uscita"],
            0x0C: lambda a: a["modo"] == 3 and not a["uscita"],
            0x0E: lambda a: a["ingresso"],
            0x0F: lambda a: a["uscita"],
            0x10: lambda a: False,
            0x13: lambda a: a["allarme"],
            0x14: lambda a: a["incendio"],
        }
        if comando in aree:
            return cornice(comando, _maschera((n for n, a in self.aree.items() if aree[comando](a)), 4))
        if comando == 0x1A:
            # L'orologio, e nell'ottavo byte «ci sono guasti».
            return cornice(comando, bytes.fromhex("20261215093000") + bytes([0x40 if self.guasti else 0, 0]))
        if comando == 0x1B:
            return cornice(comando, bytes(40) + _maschera((g + 1 for g in self.guasti), 3) + bytes(4))
        if comando == 0x7C:
            return cornice(comando, self.modulo)
        if comando == 0x7E:
            return cornice(comando, bytes([self.tipo]) + VERSIONE + bytes([self.lingua, 0xFF]))
        if comando == 0xEE and len(dati) == 2:
            return self._nome(dati[0], dati[1])
        if 0x80 <= comando <= 0x87 and len(dati) > 8:
            return cornice(0xEF, bytes([self._comanda(comando, dati[:8].hex().rstrip("f"), _numeri(dati[8:]))]))
        return None

    def _nome(self, che: int, numero: int) -> bytes:
        numero = numero or 256
        if che == 0x10 and numero in self.aree:
            nome, sua = self.aree[numero]["nome"], 1
        elif che == 0x05 and numero in self.zone:
            nome, sua = self.zone[numero]["nome"], self.zone[numero]["area"]
        else:
            return cornice(0xEF, b"\x08")
        scritto = nome.encode(self.alfabeto)[:16].ljust(16)
        return cornice(0xEE, bytes([che, numero & 0xFF, 0x01]) + scritto + bytes([sua]))

    def _comanda(self, comando: int, codice: str, numeri: set[int]) -> int:
        """Esegue e torna l'esito."""
        if codice in self.senza_accesso:
            return 0x02
        if codice not in self.codici:
            return 0x01
        if comando in (0x86, 0x87):
            if not numeri <= set(self.zone):
                return 0x08
            for numero in numeri:
                self.zone[numero]["esclusa"] = comando == 0x86
            return self.buon_esito
        if not numeri or not numeri <= set(self.aree):
            return 0x08
        if comando <= 0x83:
            aperte = any(z["aperta"] and not z["esclusa"] and z["area"] in numeri for z in self.zone.values())
            if aperte or self.non_pronta:
                return self.rifiuto
            for numero in numeri:
                self.aree[numero].update(modo=comando - 0x80, uscita=self.tempo_uscita)
        elif comando == 0x84:
            for numero in numeri:
                self.aree[numero].update(modo=None, uscita=False, ingresso=False)
        elif comando == 0x85:
            for numero in numeri:
                self.aree[numero].update(allarme=False, incendio=False)
        return self.buon_esito


def dati_di_prova(finta: CentraleSatelFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    dati = {"host": "127.0.0.1", "port": finta.porta, "codice": CODICE}
    if finta.chiave:
        dati["passphrase"] = finta.chiave
    return dati


@contextlib.contextmanager
def collega(finta: CentraleSatelFinta) -> Iterator[None]:
    """Quello che serve perché la marca arrivi alla finta in fretta: quando il
    modulo è occupato qui non si aspetta a riprovare, e il suo saluto arriva subito."""
    with patch(f"{_MARCA}.ATTESA_SE_OCCUPATA", 0), patch(f"{_MARCA}.ATTESA_DEL_SALUTO", 0.05):
        yield
