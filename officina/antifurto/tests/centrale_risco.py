"""Una centrale RISCO finta: il protocollo locale, in TCP, su 127.0.0.1.

Parla come la centrale vera per quello che la marca le chiede (trame, CRC,
cifratura, comandi e lettere di stato sono quelli documentati in
`marche/risco.py`): `RID`, `LCL`, `RMT=`, `DCN`, `CLOCK`, `PNLCNF`, `FSVER?`,
le domande su partizioni, zone e sistema, `ARM=`, `STAY=`, `DISARM=`,
`ZBYPAS=`. Le trame le compone e le legge per conto suo, senza usare il codice
della marca: se una delle due sbaglia, non si capiscono.

Di suo, e non della centrale vera, ha: in che posto della stringa mette ogni
lettera di stato (la marca guarda solo se la lettera c'è), che cosa segue la
versione in `FSVER`, e i no che dà a chi chiede prima di essere entrato (`N01`)
o nomina una partizione o una zona che non esiste (`N05`, `N19`).

Tiene il conto di quello che le arriva, così le prove sanno che cosa è passato
sul filo, e se era cifrato.
"""

from __future__ import annotations

import asyncio
import contextlib
from dataclasses import dataclass, field
from unittest.mock import patch

CODICE = "246810"
IDENTIFICATIVO = 0x2A31
TIPO = "RP432"
FIRMWARE = "2.70"
MODELLO = "LightSYS"

STX, ETX, DLE, DC1, ETB = 0x02, 0x03, 0x10, 0x11, 0x17

# Le lettere di stato, nell'ordine in cui questa finta le scrive.
_LETTERE_AREA = "aDCFPMNAHROES1234T"
_LETTERE_ZONA = "OAaTRLBYCSH"
_LETTERE_SISTEMA = "BAPCD123XJILMWURSFEYVTZQ"


def _crc(dati: bytes) -> str:
    """CRC-16 «Modbus», un bit alla volta."""
    resto = 0xFFFF
    for byte in dati:
        resto ^= byte
        for _ in range(8):
            resto = (resto >> 1) ^ 0xA001 if resto & 1 else resto >> 1
    return f"{resto:04X}"


def _chiave(identificativo: int) -> list[int]:
    """I 255 byte della cifratura, dall'identificativo."""
    chiave = [0] * 255
    if identificativo == 0:
        return chiave
    registro = identificativo
    for posto in range(255):
        entra = 0
        for peso in (2, 4, 16, 32768):
            if registro & peso:
                entra ^= 1
        registro = (registro << 1 | entra) & 0xFFFF
        chiave[posto] = registro & 0xFF
    return chiave


def _lettere(tutte: str, accese: str) -> str:
    return "".join(lettera if lettera in accese else "-" for lettera in tutte)


@dataclass
class AreaFinta:
    nome: str
    # Le lettere dell'inserimento: «A» tutta, «H» in casa, «1»…«4» i gruppi.
    inserita: str = ""
    allarme: bool = False


@dataclass
class ZonaFinta:
    nome: str
    tipo: int = 5
    # Com'è collegata: «E» a filo, «W» radio, «N» non c'è.
    tecnologia: str = "E"
    aree: tuple[int, ...] = (1,)
    aperta: bool = False
    esclusa: bool = False
    allarme: bool = False
    sabotaggio: bool = False


@dataclass
class _Filo:
    scrittore: asyncio.StreamWriter
    locale: bool = False
    dentro: bool = False
    cifra: bool = False
    ricevuti: list[str] = field(default_factory=list)


class CentraleRiscoFinta:
    def __init__(self) -> None:
        self.codice = CODICE
        self.identificativo: int | str = IDENTIFICATIVO
        self.tipo = TIPO
        self.firmware = FIRMWARE
        self.quante_aree = 4
        self.quante_zone = 32
        self.aree: dict[int, AreaFinta] = {1: AreaFinta("Casa")}
        self.zone: dict[int, ZonaFinta] = {
            1: ZonaFinta("Porta ingresso"),
            2: ZonaFinta("Finestra cucina"),
            3: ZonaFinta("IR soggiorno"),
        }
        # Le lettere accese di `SSTT`: «A» manca la rete, «B» batteria, «X» scatola aperta…
        self.sistema = ""
        # Cifra da quando le dicono `LCL`; con False non cifra mai.
        self.cifra = True
        # Anche l'`ACK` a `LCL` è già cifrato.
        self.cifra_da_subito = True
        self.muta = False  # legge e non risponde
        self.occupata = 0  # a quante domande ancora risponde `N16`
        self.rovina = 0  # quante risposte ancora manda col CRC sbagliato
        self.senza_numero = 0  # a quante domande ancora risponde `N04`, senza numero
        self.collegamenti = 0
        # Tutto quello che è arrivato: (testo, se era cifrato).
        self.ricevuti: list[tuple[str, bool]] = []
        # I numeri delle trame mandate da sé a cui è tornato l'`ACK`.
        self.conferme: list[int] = []
        self._annuncio = 49
        self._fili: list[_Filo] = []
        self._server: asyncio.Server | None = None
        self.porta = 0

    # --- Per le prove ----------------------------------------------------------

    def apri(self, numero: int, aperta: bool = True) -> None:
        self.zone[numero].aperta = aperta

    def aggiungi_area(self, numero: int, nome: str) -> AreaFinta:
        self.aree[numero] = AreaFinta(nome)
        return self.aree[numero]

    @property
    def collegati(self) -> int:
        """Quanti fili sono aperti adesso."""
        return len(self._fili)

    @property
    def comandi(self) -> list[str]:
        """Solo gli ordini: inserimenti, disinserimenti, esclusioni."""
        return [t for t, _ in self.ricevuti if t.startswith(("ARM=", "STAY=", "DISARM=", "ZBYPAS="))]

    def domande(self, inizio: str) -> list[str]:
        return [t for t, _ in self.ricevuti if t.startswith(inizio)]

    async def annuncia(self, testo: str) -> int:
        """Manda da sé una trama (uno stato che cambia), col suo numero dal 50 in su."""
        self._annuncio = self._annuncio + 1 if self._annuncio < 99 else 50
        for filo in self._fili:
            filo.scrittore.write(self._trama(f"{self._annuncio:02d}{testo}", filo.cifra))
            await filo.scrittore.drain()
        return self._annuncio

    async def borbotta(self, testo: str) -> None:
        """Manda una trama senza numero: un no che non è per nessuno."""
        for filo in self._fili:
            filo.scrittore.write(self._trama(testo, filo.cifra))
            await filo.scrittore.drain()

    async def stacca(self) -> None:
        """Butta giù chi è collegato, come una centrale che si riavvia."""
        for filo in list(self._fili):
            filo.scrittore.close()
        while self._fili:
            await asyncio.sleep(0.01)

    # --- Gli stati ---------------------------------------------------------------

    def _pronta(self, numero: int) -> bool:
        return not any(z.aperta and not z.esclusa for z in self.zone.values() if numero in z.aree)

    def _stato_area(self, numero: int) -> str:
        area = self.aree.get(numero)
        if area is None:
            return _lettere(_LETTERE_AREA, "")
        accese = "E" + area.inserita
        if area.allarme:
            accese += "a"
        if not area.inserita and self._pronta(numero):
            accese += "R"
        if any(z.aperta for z in self.zone.values() if numero in z.aree):
            accese += "O"
        return _lettere(_LETTERE_AREA, accese)

    def _stato_zona(self, zona: ZonaFinta | None) -> str:
        if zona is None:
            return _lettere(_LETTERE_ZONA, "") + "N"
        accese = ""
        if zona.aperta:
            accese += "O"
        if zona.esclusa:
            accese += "Y"
        if zona.allarme:
            accese += "a"
        if zona.sabotaggio:
            accese += "T"
        if any(self.aree[a].inserita for a in zona.aree if a in self.aree):
            accese += "A"
        return _lettere(_LETTERE_ZONA, accese) + "-"

    @staticmethod
    def _maschera_aree(aree: tuple[int, ...]) -> str:
        cifre = [0] * ((max(aree, default=1) + 3) // 4)
        for area in aree:
            cifre[(area - 1) // 4] |= 1 << ((area - 1) % 4)
        return "".join(f"{cifra:X}" for cifra in cifre)

    # --- Le risposte -------------------------------------------------------------

    def _risposta(self, filo: _Filo, testo: str) -> str | None:
        """Che cosa risponde a quel comando; None è un `DCN` (risponde e chiude)."""
        if testo == "RID":
            # Una stringa, per le prove, è una risposta che non è un identificativo.
            if isinstance(self.identificativo, str):
                return f"RID={self.identificativo}"
            return f"RID={self.identificativo:04X}"
        if testo == "LCL":
            filo.locale = True
            return "ACK"
        if testo.startswith("RMT="):
            if testo[4:] != self.codice:
                return "N06"
            filo.dentro = True
            return "ACK"
        if testo == "DCN":
            return None
        if not filo.dentro:
            return "N01"
        if self.occupata > 0:
            self.occupata -= 1
            return "N16"
        if testo == "CLOCK":
            return "CLOCK=15/12/2026 10:30"
        if testo == "PNLCNF":
            return f"PNLCNF={self.tipo}"
        if testo == "FSVER?":
            # Dopo la versione e uno spazio la centrale vera scrive altro: qui un segnaposto.
            return f"FSVER={self.firmware} --" if self.tipo.startswith("RP") else "N01"
        if testo == "SSTT?":
            return f"SSTT={_lettere(_LETTERE_SISTEMA, self.sistema)}"
        if testo == "SYSLBL?":
            return "SYSLBL=Centrale"
        for inizio, risponde in (
            ("PSTT", self._di_un_area),
            ("PLBL", self._di_un_area),
            ("ZTYPE*", self._di_una_zona),
            ("ZLNKTYP", self._di_una_zona),
            ("ZSTT*", self._di_una_zona),
            ("ZLBL*", self._di_una_zona),
            ("ZPART&*", self._di_una_zona),
            ("ZAREA&*", self._di_una_zona),
        ):
            if testo.startswith(inizio) and testo.endswith("?") and testo[len(inizio) : -1].isdecimal():
                return risponde(inizio, int(testo[len(inizio) : -1]))
        comando, uguale, numero = testo.partition("=")
        if uguale and numero.isdecimal():
            if comando in ("ARM", "STAY", "DISARM"):
                return self._inserisci(comando, int(numero))
            if comando == "ZBYPAS":
                return self._escludi(int(numero))
        return "N01"

    def _di_un_area(self, che_cosa: str, numero: int) -> str:
        if not 1 <= numero <= self.quante_aree:
            return "N19"
        if che_cosa == "PSTT":
            return f"PSTT{numero}={self._stato_area(numero)}"
        area = self.aree.get(numero)
        return f"PLBL{numero}={(area.nome if area else '').ljust(16)}"

    def _di_una_zona(self, che_cosa: str, numero: int) -> str:
        if not 1 <= numero <= self.quante_zone:
            return "N19"
        zona = self.zone.get(numero)
        if che_cosa == "ZLNKTYP" and not self.tipo.startswith("RP"):
            return "N01"
        valore = {
            "ZTYPE*": str(zona.tipo if zona else 0),
            "ZLNKTYP": zona.tecnologia if zona else "N",
            "ZSTT*": self._stato_zona(zona),
            "ZLBL*": (zona.nome if zona else "").ljust(16),
            "ZPART&*": self._maschera_aree(zona.aree) if zona else "0",
            "ZAREA&*": "0",
        }[che_cosa]
        return f"{che_cosa}{numero}={valore}"

    def _inserisci(self, comando: str, numero: int) -> str:
        area = self.aree.get(numero)
        if area is None:
            return "N05"
        if comando == "DISARM":
            area.inserita = ""
            area.allarme = False
            return "ACK"
        if not self._pronta(numero):
            return "N12"
        area.inserita = "A" if comando == "ARM" else "H"
        return "ACK"

    def _escludi(self, numero: int) -> str:
        zona = self.zone.get(numero)
        if zona is None:
            return "N05"
        if any(self.aree[a].inserita for a in zona.aree if a in self.aree):
            return "N07"
        zona.esclusa = not zona.esclusa
        return "ACK"

    # --- Il filo -------------------------------------------------------------------

    def _trama(self, testo: str, cifra: bool) -> bytes:
        corpo = testo.encode() + bytes((ETB,))
        if self.rovina > 0:
            self.rovina -= 1
            corpo += b"0000" if _crc(corpo) != "0000" else b"FFFF"
        else:
            corpo += _crc(corpo).encode()
        if cifra:
            corpo = bytes(b ^ k for b, k in zip(corpo, _chiave(self.identificativo), strict=False))
        trama = bytearray((STX, DC1) if cifra else (STX,))
        for byte in corpo:
            if byte in (STX, ETX, DLE):
                trama.append(DLE)
            trama.append(byte)
        trama.append(ETX)
        return bytes(trama)

    @staticmethod
    async def _leggi(lettore: asyncio.StreamReader) -> tuple[bytes, bool] | None:
        """Una trama, già senza fughe: (corpo, se è cifrato). None se il filo è finito."""
        while (byte := await lettore.read(1)) != bytes((STX,)):
            if not byte:
                return None
        corpo = bytearray()
        cifrata = False
        primo = True
        while byte := await lettore.read(1):
            if primo and byte[0] == DC1:
                cifrata = True
            elif byte[0] == DLE:
                byte = await lettore.read(1)
                if not byte:
                    return None
                corpo += byte
            elif byte[0] == ETX:
                return bytes(corpo), cifrata
            else:
                corpo += byte
            primo = False
        return None

    async def _servi(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        filo = _Filo(scrittore)
        self._fili.append(filo)
        self.collegamenti += 1
        try:
            while (letta := await self._leggi(lettore)) is not None:
                corpo, cifrata = letta
                if cifrata:
                    corpo = bytes(b ^ k for b, k in zip(corpo, _chiave(self.identificativo), strict=False))
                testo, _, firma = corpo.rpartition(bytes((ETB,)))
                if firma.decode(errors="replace") != _crc(testo + bytes((ETB,))):
                    scrittore.write(self._trama("N04", filo.cifra))
                    continue
                numero, comando = int(testo[:2]), testo[2:].decode()
                if numero >= 50:
                    if comando == "ACK":
                        self.conferme.append(numero)
                    continue
                self.ricevuti.append((comando, cifrata))
                filo.ricevuti.append(comando)
                if self.muta:
                    continue
                if self.senza_numero > 0:
                    self.senza_numero -= 1
                    scrittore.write(self._trama("N04", filo.cifra))
                    continue
                risposta = self._risposta(filo, comando)
                if self.cifra and filo.locale and (self.cifra_da_subito or comando != "LCL"):
                    filo.cifra = True
                scrittore.write(self._trama(f"{numero:02d}{risposta or 'ACK'}", filo.cifra))
                await scrittore.drain()
                if risposta is None:
                    break
        except (OSError, ValueError):
            pass
        finally:
            self._fili.remove(filo)
            scrittore.close()
            with contextlib.suppress(OSError):
                await scrittore.wait_closed()

    async def avvia(self) -> None:
        self._server = await asyncio.start_server(self._servi, "127.0.0.1", self.porta)
        self.porta = self._server.sockets[0].getsockname()[1]

    async def ferma(self) -> None:
        if self._server is None:
            return
        self._server.close()
        await self.stacca()
        await self._server.wait_closed()
        self._server = None


def dati_di_prova(finta: CentraleRiscoFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    return {"host": "127.0.0.1", "port": finta.porta, "codice": CODICE}


def collega(finta: CentraleRiscoFinta) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi alla finta, e in fretta: fra una
    sessione e l'altra non si aspetta."""
    return patch("custom_components.gdahome_antifurto.marche.risco.PAUSA_PRIMA_DI_RICOLLEGARSI", 0)
