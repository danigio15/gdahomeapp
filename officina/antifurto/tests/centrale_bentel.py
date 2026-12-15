"""Una centrale Bentel Absoluta finta: la scheda ABS-IP col suo ITv2, su 127.0.0.1.

Parla come la vera sul filo (cornici 7E…7F con le fughe, lunghezza, CRC, numeri
di sequenza, conferme, numeri di domanda e `0502`) e segue la stessa apertura:
`060A` e il suo, `060E` e il suo, `060D`, poi l'ingresso col PIN e gli annunci
di aree e zone. Il formato è quello documentato in `marche/bentel.py`; cornici e
CRC qui sono riscritti da capo, così un errore di là non si nasconde di qua.

Fa anche le stranezze viste sulle centrali vere: applica le esclusioni solo
all'uscita dell'utente e poi chiude il filo, risponde troncando le zone, rifiuta
quelle che non ha, perde una risposta, chiude la sessione quando arriva BOSS.
Tiene il conto di quello che le è stato chiesto, così le prove sanno che cosa è
passato sul filo.
"""

from __future__ import annotations

import asyncio
from collections.abc import Iterator
import contextlib
from unittest.mock import patch

PIN = "246810"
# Absoluta 42, firmware 3.60.37: i byte di `060D`.
VERSIONE = bytes.fromhex("36 00 00 25 02 03 00 b3 01 03 01")
MODELLO = "Absoluta 42"
FIRMWARE = "3.60.37"

_MARCA = "custom_components.gdahome_antifurto.marche.bentel"

TOTALE, PARZIALE, PARZIALE_SUBITO = 0x02, 0x01, 0x07
# Il primo byte dello stato di un'area, per ogni modo d'inserimento.
_INSERITA_COSI = {TOTALE: 0x01 | 0x04, PARZIALE: 0x01 | 0x02, PARZIALE_SUBITO: 0x01 | 0x02 | 0x10}
PRONTA, NON_PRONTA = 0x02, 0x08
IN_USCITA, IN_INGRESSO = 0x20, 0x40
APERTA, SABOTATA, IN_ALLARME, ESCLUSA = 0x01, 0x02, 0x20, 0x80

# I comandi che portano un numero di domanda.
_CON_DOMANDA = {0x060A, 0x060E, 0x0400, 0x0401, 0x0800, 0x074A, 0x0900, 0x0901, 0x0912}


def crc(dati: bytes) -> int:
    """CRC-16/CCITT-FALSE, un bit alla volta."""
    resto = 0xFFFF
    for byte in dati:
        resto ^= byte << 8
        for _ in range(8):
            resto = ((resto << 1) ^ 0x1021 if resto & 0x8000 else resto << 1) & 0xFFFF
    return resto


def cornice(seq: int, rseq: int, comando: bytes = b"") -> bytes:
    corpo = bytes([seq, rseq]) + comando
    lunga = len(corpo) + 2
    testa = bytes([lunga]) if lunga < 0x80 else bytes([0x80 | lunga >> 8, lunga & 0xFF])
    tutto = testa + corpo
    tutto += crc(tutto).to_bytes(2, "big")
    return (
        b"\x7e"
        + tutto.replace(b"\x7d", b"\x7d\x00").replace(b"\x7e", b"\x7d\x01").replace(b"\x7f", b"\x7d\x02")
        + b"\x7f"
    )


def scornicia(grezza: bytes) -> tuple[int, int, bytes] | None:
    """Da 7E…7F a (seq, rseq, comando); None se non torna."""
    dentro = grezza[1:-1].replace(b"\x7d\x02", b"\x7f").replace(b"\x7d\x01", b"\x7e").replace(b"\x7d\x00", b"\x7d")
    if len(dentro) < 5:
        return None
    testa = 2 if dentro[0] & 0x80 else 1
    lunga = ((dentro[0] & 0x7F) << 8 | dentro[1]) if testa == 2 else dentro[0]
    if testa + lunga != len(dentro) or crc(dentro[:-2]) != int.from_bytes(dentro[-2:], "big"):
        return None
    return dentro[testa], dentro[testa + 1], dentro[testa + 2 : -2]


def _variabile(numero: int | None) -> bytes:
    if not numero:
        return b"\x00" if numero is None else b"\x01\x00"
    lungo = (numero.bit_length() + 7) // 8
    return bytes([lungo]) + numero.to_bytes(lungo, "big")


def _leggi_variabile(dati: bytes, da: int) -> tuple[int | None, int]:
    lungo = dati[da]
    return (int.from_bytes(dati[da + 1 : da + 1 + lungo], "big") if lungo else None), da + 1 + lungo


def _maschera(numeri, lunga: int) -> bytes:
    bit = bytearray(lunga)
    for numero in numeri:
        bit[(numero - 1) // 8] |= 1 << ((numero - 1) % 8)
    return bytes(bit)


def _due(comando: int) -> bytes:
    return comando.to_bytes(2, "big")


class _Collegamento:
    """Un cliente collegato: i suoi numeri di sequenza e a che punto è."""

    def __init__(self, scrittore: asyncio.StreamWriter) -> None:
        self.scrittore = scrittore
        self.seq = 0
        self.ha_scritto = False
        self.rseq = 0
        self.ha_letto = False
        self.domanda = 0
        # I numeri delle nostre domande a cui il cliente non ha ancora detto sì.
        self.senza_si: set[int] = set()
        self.ha_aperto = False
        self.entrato = False
        # L'ultimo nostro numero che il cliente ha confermato.
        self.confermato = -1

    def manda(self, comando: bytes) -> None:
        if self.ha_scritto:
            self.seq = self.seq + 1 if self.seq < 255 else 1
        self.ha_scritto = True
        self.scrittore.write(cornice(self.seq, self.rseq, comando))

    def conferma(self) -> None:
        self.scrittore.write(cornice(self.seq, self.rseq))

    def chiedi(self, comando: int, dati: bytes) -> None:
        self.domanda += 1
        self.senza_si.add(self.domanda)
        self.manda(_due(comando) + bytes([self.domanda]) + dati)


class CentraleBentelFinta:
    def __init__(self) -> None:
        self.pin = PIN
        self.aree: dict[int, str] = {1: "Casa"}
        self.zone: dict[int, str] = {1: "Porta ingresso", 2: "Finestra cucina", 3: "IR soggiorno"}
        self.area_della_zona: dict[int, int] = {1: 1, 2: 1, 3: 1}
        self.stato_zone: dict[int, int] = {1: 0, 2: 0, 3: 0}
        self.stato_aree: dict[int, bytearray] = {1: bytearray([PRONTA, 0, 0])}
        self.zone_al_massimo = 42
        # Le stranezze, da accendere nelle prove.
        self.annuncia = True  # entrato l'utente dice da sé aree e zone
        self.zone_per_area = True  # sa dire le zone di un'area (firmware nuovo)
        self.piu_zone_insieme = True  # risponde a una domanda su più zone
        self.zone_per_risposta: int | None = None  # tronca le risposte a tante zone
        self.tutte_le_zone = False  # a ogni domanda risponde con tutte, dalla 1
        self.zone_fantasma: set[int] = set()  # assegnate all'utente, ma rifiutate
        self.nomi_fino_alla_zona: int | None = None  # oltre, il nome è rifiutato
        self.muta = 0  # quante domande di stato restano senza risposta
        self.sorda = 0  # quanti pacchetti del cliente non sente affatto
        self.silenziosa = False  # accetta il collegamento e non dice mai niente
        self.presa = False  # c'è BOSS collegato: rifiuta di aprire (errore 09)
        self.occupata = 0  # a quanti comandi risponde «occupata» (esito 13)
        self.blocco = False  # qualcosa impedisce l'inserimento (manca la rete)
        self.con_tempo_d_uscita = False  # inserendo parte il tempo d'uscita
        self.lenta_a_inserire = False  # dice sì e inserisce solo a `fai_inserire()`
        self.guasti: list[bytes] = []  # voci di `0823` annunciate all'ingresso
        # Il conto.
        self.connessioni = 0
        self.accessi = 0
        self.comandi: list[tuple[int, bytes]] = []
        self.errori: list[str] = []
        self._da_escludere: dict[int, bool] = {}
        self._da_inserire: list[tuple[int, int]] = []
        self._server: asyncio.Server | None = None
        self._collegati: set[_Collegamento] = set()
        self._ultimo: _Collegamento | None = None
        self.porta = 0

    # --- Per le prove ----------------------------------------------------------

    def aggiungi_area(self, numero: int, nome: str) -> None:
        self.aree[numero] = nome
        self.stato_aree[numero] = bytearray([PRONTA, 0, 0])

    def aggiungi_zona(self, numero: int, nome: str, area: int = 1) -> None:
        self.zone[numero] = nome
        self.area_della_zona[numero] = area
        self.stato_zone[numero] = 0

    def apri(self, numero: int, aperta: bool = True) -> None:
        self.stato_zone[numero] = (self.stato_zone[numero] | APERTA) if aperta else (self.stato_zone[numero] & ~APERTA)
        self._pronte()

    def _pronte(self) -> None:
        """Con una zona aperta e non esclusa un'area disinserita non è pronta."""
        for area, stato in self.stato_aree.items():
            if not stato[0] & 0x01:
                aperte = any(
                    self.stato_zone[z] & (APERTA | ESCLUSA) == APERTA
                    for z, a in self.area_della_zona.items()
                    if a == area
                )
                stato[0] = NON_PRONTA if aperte else PRONTA

    def chiesti(self, comando: int) -> list[bytes]:
        """I dati di ogni comando di quel tipo arrivato, senza il numero di domanda."""
        return [dati[1:] if comando in _CON_DOMANDA else dati for quale, dati in self.comandi if quale == comando]

    def richieste(self, di: int) -> list[bytes]:
        """Le domande di stato (`0800`) su quel comando."""
        return [dati[2:] for dati in self.chiesti(0x0800) if int.from_bytes(dati[:2], "big") == di]

    @property
    def collegata(self) -> bool:
        return bool(self._collegati)

    @property
    def tutto_confermato(self) -> bool:
        """Il cliente ha confermato l'ultimo pacchetto che gli è stato mandato."""
        return self._ultimo is not None and self._ultimo.confermato == self._ultimo.seq

    def annuncia_stato(self) -> None:
        """La centrale dice da sé lo stato delle aree (lo fa per allarmi e guasti)."""
        for cliente in self._collegati:
            cliente.manda(self._stato_aree())

    def arriva_boss(self) -> None:
        """Si collega BOSS (o l'app): la centrale chiude la sessione ITv2 e la rifiuta."""
        self.presa = True
        for cliente in self._collegati:
            cliente.manda(_due(0x060B))

    def fine_uscita(self) -> None:
        for area, stato in self.stato_aree.items():
            if stato[0] & IN_USCITA:
                stato[0] &= ~IN_USCITA
                for cliente in self._collegati:
                    cliente.manda(_due(0x0230) + _variabile(area) + b"\x00\x00")
        self.annuncia_stato()

    def fai_inserire(self) -> None:
        """Passati i suoi secondi, la centrale inserisce davvero quello a cui ha detto sì."""
        in_coda, self._da_inserire = self._da_inserire, []
        for area, modo in in_coda:
            self._inserisci(area, modo)

    async def stacca(self) -> None:
        """La scheda si riavvia: il filo cade senza un saluto."""
        for cliente in list(self._collegati):
            cliente.scrittore.close()
        await asyncio.sleep(0.05)

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        self._server = await asyncio.start_server(self._servi, "127.0.0.1", 0)
        self.porta = self._server.sockets[0].getsockname()[1]

    async def ferma(self) -> None:
        if self._server is None:
            return
        self._server.close()
        for cliente in list(self._collegati):
            cliente.scrittore.close()
        with contextlib.suppress(TimeoutError):
            await asyncio.wait_for(self._server.wait_closed(), 2)
        self._server = None

    async def _servi(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        cliente = _Collegamento(scrittore)
        self._collegati.add(cliente)
        self._ultimo = cliente
        self.connessioni += 1
        resto = b""
        try:
            while dati := await lettore.read(1024):
                resto += dati
                while (fine := resto.find(b"\x7f")) >= 0:
                    inizio = resto.rfind(b"\x7e", 0, fine)
                    grezza, resto = resto[max(inizio, 0) : fine + 1], resto[fine + 1 :]
                    pacchetto = scornicia(grezza) if inizio >= 0 else None
                    if pacchetto is None:
                        self.errori.append(f"cornice rotta: {grezza.hex()}")
                    elif not self.silenziosa:
                        self._arrivato(cliente, *pacchetto)
                await scrittore.drain()
        except OSError:
            pass
        except Exception as err:
            self.errori.append(f"{type(err).__name__}: {err}")
            raise
        finally:
            self._collegati.discard(cliente)
            scrittore.close()

    def _arrivato(self, cliente: _Collegamento, seq: int, rseq: int, comando: bytes) -> None:
        cliente.confermato = rseq
        if not comando:
            return
        if self.sorda:
            self.sorda -= 1
            return
        if cliente.ha_letto and seq == cliente.rseq:
            cliente.conferma()  # lo stesso di prima: si riconferma e basta
            return
        atteso = 0 if not cliente.ha_letto else (cliente.rseq + 1 if cliente.rseq < 255 else 1)
        if seq != atteso:
            self.errori.append(f"numero di sequenza {seq}, aspettavo {atteso}")
        cliente.rseq = seq
        cliente.ha_letto = True
        cliente.conferma()
        quale, dati = int.from_bytes(comando[:2], "big"), comando[2:]
        self.comandi.append((quale, dati))
        self._esegui(cliente, quale, dati)

    @staticmethod
    def _si(cliente: _Collegamento, domanda: int, esito: int = 0) -> None:
        cliente.manda(_due(0x0502) + bytes([domanda, esito]))

    # --- I comandi ---------------------------------------------------------------

    def _esegui(self, cliente: _Collegamento, quale: int, dati: bytes) -> None:
        if quale == 0x0502:
            cliente.senza_si.discard(dati[0])
        elif quale == 0x060B:
            cliente.scrittore.close()
        elif quale != 0x060A and (not cliente.ha_aperto or cliente.senza_si):
            # Come la vera, non va avanti senza una sessione aperta, né finché
            # il cliente non ha detto sì alle sue domande.
            if cliente.senza_si:
                self.errori.append(f"{quale:04X} prima del sì alla domanda della centrale")
            cliente.manda(_due(0x0501) + _due(quale) + b"\x07")
        elif quale == 0x060A:
            if self.presa:
                cliente.manda(_due(0x0501) + _due(quale) + b"\x09")
                return
            cliente.ha_aperto = True
            self._si(cliente, dati[0])
            cliente.chiedi(0x060A, bytes.fromhex("01 0000 0200 0203 00c8 0032 0001 00"))
        elif quale == 0x060E:
            self._si(cliente, dati[0])
            # L'indirizzo della scheda: sei byte inventati.
            cliente.chiedi(0x060E, bytes.fromhex("06 020000c00002"))
        elif quale == 0x060D:
            cliente.manda(_due(0x060D) + VERSIONE)
        elif quale == 0x0400:
            self._entra(cliente, dati)
        elif quale == 0x0401:
            self._esce(cliente, dati[0])
        elif not cliente.entrato:
            self._si(cliente, dati[0], 0x12)  # serve un codice
        elif quale == 0x0800:
            if self.muta:
                self.muta -= 1
                return
            self._richiesta(cliente, dati[0], int.from_bytes(dati[1:3], "big"), dati[3:])
        elif quale in (0x0900, 0x0901) and self.occupata:
            self.occupata -= 1
            self._si(cliente, dati[0], 0x13)
        elif quale == 0x0900:
            area, da = _leggi_variabile(dati, 1)
            self._comando_inserisci(cliente, dati[0], area or 0, dati[da])
        elif quale == 0x0901:
            area, _ = _leggi_variabile(dati, 1)
            self._si(cliente, dati[0])
            for numero in [area] if area else list(self.aree):
                self.stato_aree[numero][0] = PRONTA
                self.stato_aree[numero][1] = 0
            self._da_inserire.clear()
            self._pronte()
            cliente.manda(_due(0x0232) + bytes([0, 0, 1, 0]))
            cliente.manda(self._stato_aree())
        elif quale == 0x074A:
            zona, da = _leggi_variabile(dati, 2)
            if zona not in self.zone:
                self._si(cliente, dati[0], 0x02)
                return
            self._da_escludere[zona] = bool(dati[da])
            self._si(cliente, dati[0])
        elif quale == 0x0912:
            self._si(cliente, dati[0])
        else:
            self.errori.append(f"comando inatteso {quale:04X}")
            cliente.manda(_due(0x0501) + _due(quale) + b"\x02")

    def _entra(self, cliente: _Collegamento, dati: bytes) -> None:
        domanda, codice = dati[0], dati[4 : 4 + dati[3]]
        if dati[1:3] != b"\x00\x02" or codice != bytes.fromhex(self.pin.rjust(6, "A")):
            self._si(cliente, domanda, 0x11)
            return
        cliente.entrato = True
        self.accessi += 1
        self._si(cliente, domanda)
        cliente.manda(_due(0x0402) + bytes.fromhex("00 00 01 01 00 02 9c 7a 9a 69"))
        cliente.manda(_due(0x0613) + _variabile(self.zone_al_massimo) + bytes.fromhex("01 3f 01 08 01 10 01 80 01 14"))
        if self.annuncia:
            cliente.manda(_due(0x0772) + b"\x02" + _maschera(self.aree, 2))
            cliente.manda(_due(0x0770) + b"\x00" + _maschera(set(self.zone) | self.zone_fantasma, 16))
        cliente.manda(self._stato_aree())
        if self.guasti:
            cliente.manda(_due(0x0823) + b"".join(self.guasti))

    def _esce(self, cliente: _Collegamento, domanda: int) -> None:
        # Le esclusioni scritte si applicano adesso, all'uscita dell'utente.
        for zona, esclusa in self._da_escludere.items():
            self.stato_zone[zona] = (self.stato_zone[zona] | ESCLUSA) if esclusa else (self.stato_zone[zona] & ~ESCLUSA)
        self._da_escludere.clear()
        self._pronte()
        cliente.entrato = False
        self._si(cliente, domanda)
        # E uscito l'utente la scheda chiude il filo.
        cliente.scrittore.close()

    def _stato_aree(self, quali=None) -> bytes:
        aree = sorted(a for a in self.aree if quali is None or a in quali)
        return _due(0x0812) + b"\x02" + _maschera(aree, 2) + b"\x03" + b"".join(bytes(self.stato_aree[a]) for a in aree)

    def _richiesta(self, cliente: _Collegamento, domanda: int, di: int, dati: bytes) -> None:
        if di == 0x0812:
            if dati[:1] != b"\x02" or len(dati) != 3:
                self.errori.append(f"maschera delle aree non di due byte: {dati.hex()}")
                return
            chieste = {byte * 8 + bit + 1 for byte in range(2) for bit in range(8) if dati[1 + byte] >> bit & 1}
            cliente.manda(self._stato_aree(chieste))
        elif di == 0x0811:
            prima, da = _leggi_variabile(dati, 0)
            quante, _ = _leggi_variabile(dati, da)
            if quante > 1 and not self.piu_zone_insieme:
                return
            if any(zona in self.zone_fantasma for zona in range(prima, prima + quante)):
                self._si(cliente, domanda, 0x02)
                return
            if self.zone_per_risposta:
                quante = min(quante, self.zone_per_risposta)
            if self.tutte_le_zone:
                prima, quante = 1, max(self.zone)
            stati = bytes(self.stato_zone.get(zona, 0) for zona in range(prima, prima + quante))
            cliente.manda(_due(0x0811) + _variabile(prima) + _variabile(quante) + b"\x01" + stati)
        elif di == 0x0770:
            area, _ = _leggi_variabile(dati, 0)
            if not area:
                cliente.manda(_due(0x0770) + b"\x00" + _maschera(set(self.zone) | self.zone_fantasma, 16))
            elif not self.zone_per_area:
                return
            else:
                sue = [zona for zona, di_chi in self.area_della_zona.items() if di_chi == area]
                cliente.manda(_due(0x0770) + _variabile(area) + _maschera(sue, 16))
        elif di == 0x0771:
            opzione, da = _leggi_variabile(dati, 0)
            prima, da = _leggi_variabile(dati, da)
            ultima, _ = _leggi_variabile(dati, da)
            if opzione == 1 and self.nomi_fino_alla_zona and ultima > self.nomi_fino_alla_zona:
                self._si(cliente, domanda, 0x02)
                return
            testo = b"".join(self._nome(opzione, voce) for voce in range(prima, ultima + 1))
            # Come la vera: la lunghezza è quella di tutto il blocco.
            cliente.manda(
                _due(0x0771)
                + _variabile(opzione)
                + _variabile(prima)
                + _variabile(ultima)
                + _variabile(len(testo))
                + testo
            )
        else:
            self._si(cliente, domanda, 0x01)

    def _nome(self, opzione: int, voce: int) -> bytes:
        if opzione == 1:
            nome = self.zone.get(voce, "")
        elif opzione == 3:
            # La prima voce è la scritta del tastierino; l'area 1 è la seconda.
            nome = "Benvenuti" if voce == 1 else self.aree.get(voce - 1, "")
        else:
            nome = ""
        return nome.encode("cp1252").ljust(16)

    def _comando_inserisci(self, cliente: _Collegamento, domanda: int, area: int, modo: int) -> None:
        if area not in self.aree or modo & 0x7F not in _INSERITA_COSI:
            self._si(cliente, domanda, 0x14 if area not in self.aree else 0x02)
            return
        if self.blocco or (self.stato_aree[area][0] == NON_PRONTA and not modo & 0x80):
            self._si(cliente, domanda, 0x01)
            if self.blocco:
                cliente.manda(_due(0x0841) + bytes.fromhex("00 ff 01"))
            return
        self._si(cliente, domanda)
        if self.lenta_a_inserire:
            self._da_inserire.append((area, modo))
        else:
            self._inserisci(area, modo)

    def _inserisci(self, area: int, modo: int) -> None:
        self.stato_aree[area][0] = _INSERITA_COSI[modo & 0x7F] | (IN_USCITA if self.con_tempo_d_uscita else 0)
        for cliente in self._collegati:
            cliente.manda(_due(0x0232) + bytes([0, modo & 0x7F, 1, 0]))
            if self.con_tempo_d_uscita:
                cliente.manda(_due(0x0230) + _variabile(area) + b"\x80\x00")
            cliente.manda(self._stato_aree())


def dati_di_prova(finta: CentraleBentelFinta) -> dict:
    """I dati della procedura guidata che portano a questa centrale finta."""
    return {"host": "127.0.0.1", "port": finta.porta, "codice": PIN}


@contextlib.contextmanager
def collega(finta: CentraleBentelFinta) -> Iterator[None]:
    """Quello che serve perché la marca arrivi alla finta in fretta: dopo
    un'esclusione (che è un'uscita) rientra subito."""
    with patch(f"{_MARCA}.ATTESA_DOPO_L_USCITA", 0):
        yield
