"""Bentel Absoluta e Absoluta Plus, in rete di casa: il protocollo ITv2 della
scheda di rete ABS-IP, su una porta TCP (3064 di serie), senza cifratura.

Sul filo passano cornici:

    7E  lunghezza  seq  rseq  [comando (2 byte)  dati…]  crc.alto crc.basso  7F

 - Dentro la cornice 7D si scrive 7D 00, 7E si scrive 7D 01 e 7F si scrive 7D 02.
 - La lunghezza conta tutto quello che la segue, CRC compreso: un byte fino a
   127, altrimenti due col primo bit acceso.
 - Il CRC è il CRC-16/CCITT-FALSE (polinomio 1021, partenza FFFF), sulla
   lunghezza e su quello che la segue.
 - `seq` è il numero di chi scrive: 0 il primo pacchetto, poi da 1 a 255 e di
   nuovo 1. `rseq` è l'ultimo numero ricevuto dall'altro. Ogni pacchetto che
   porta un comando va confermato con uno vuoto (lunghezza 4); uno non
   confermato si rimanda uguale.
 - I comandi che vogliono un sì o un no portano, dopo il codice, un numero di
   domanda: la risposta è `0502 numero esito` (00 fatto), oppure `0501 comando
   errore` quando il comando non passa affatto.

Si apre così: `060A` (chi siamo) e la centrale risponde col suo; `060E` e la
centrale risponde con l'indirizzo della scheda; `060D` (la versione) e la
centrale dice la sua, con modello e firmware; poi si entra col PIN di un utente
(`0400`: le cifre a mezzo byte, riempite di A davanti: «1234» è AA 12 34).
Entrati, la centrale dice da sé che aree (`0772`) e che zone (`0770`) sono di
quell'utente: si vede e si comanda solo quello che è suo.

 - Lo stato si chiede con `0800`: delle aree (`0812`, tre byte l'una: nel primo
   il bit 0 è «inserita» e gli altri dicono come — o, da disinserita, se è
   pronta) e delle zone (`0811`, un byte l'una: aperta, sabotaggio, guasto,
   batteria, …, allarme, memoria, esclusa). Le zone la centrale non le annuncia
   da sé: si chiedono.
 - I nomi si chiedono a blocchi (`0800` di `0771`): l'opzione 1 sono le zone, la
   3 le aree (spostate di uno: la prima voce è la scritta del tastierino).
 - `0900 area modo` inserisce (02 tutto, 01 parziale, 07 parziale senza ritardo
   d'ingresso), `0901 area` disinserisce. Non portano codice: comanda l'utente
   che è entrato.
 - `074A` esclude o riprende una zona, ma la centrale lo fa davvero solo quando
   l'utente esce (`0401`), e uscito l'utente la scheda chiude il filo: ogni
   esclusione costa un'uscita e un rientro.

I modi: «fuori» è l'inserimento totale, «casa» il parziale, «notte» il parziale
senza ritardo d'ingresso. Che cosa resti a guardare il parziale lo programma
l'installatore.

La scheda tiene un collegamento ITv2 solo, ed è l'ultimo della fila: quando si
collega BOSS o l'app Bentel la centrale chiude la sessione (`060B`) e finché
quelli restano rifiuta di riaprirla (errore 09). Allora non si bussa di
continuo: si aspetta un minuto dopo la chiusura e due dopo ogni rifiuto.

Formato delle cornici, comandi, esiti e le cose viste sulle centrali vere sono
quelli dell'integrazione `bentelalarm_for_ha` di valerix85 (MIT), letta come
riferimento: vedi `LICENZE-DI-RIFERIMENTO.txt`. Provata contro una centrale
finta, non ancora su una vera.
"""

from __future__ import annotations

import asyncio
import binascii
from collections.abc import Awaitable, Callable, Iterable
import contextlib
import time
from typing import Any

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

PORTA = 3064
TEMPO_CONNESSIONE = 10
# Quanto si aspetta la risposta a una domanda che la centrale ha ricevuto.
TEMPO_RISPOSTA = 6.0
# Le domande a cui un firmware vecchio può non rispondere (i nomi, le zone di un'area).
TEMPO_FACOLTATIVA = 4.0
# Quanto si aspetta la conferma di un pacchetto, e quante volte lo si manda.
TEMPO_CONFERMA = 1.5
INVII = 4
# Entrati, la centrale dice da sé aree e zone dell'utente: le si aspetta un po'.
ATTESA_DELLE_NOTIFICHE = 5.0
# All'uscita non si aspetta a lungo: la scheda chiude il filo.
TEMPO_USCITA = 3.0
# La scheda vuole sentire qualcuno: dopo tanto silenzio le si dice «ci sono».
SILENZIO_MASSIMO = 5.0
# Dopo un'esclusione (che è un'uscita) si rientra, ma non nello stesso istante.
ATTESA_DOPO_L_USCITA = 0.5
# La centrale ha chiuso la sessione (BOSS o l'app): non si bussa subito.
ATTESA_DOPO_LA_FINE = 60.0
# Ha rifiutato di aprirla (errore 09): c'è ancora qualcun altro.
ATTESA_SE_OCCUPATA = 120.0
# Dopo un sì all'inserimento la centrale ci mette qualche secondo a partire col
# tempo d'uscita: fino ad allora l'area «sta inserendo».
TEMPO_PER_INSERIRE = 12.0
# Dopo un sì al disinserimento uno stato che la dice ancora inserita è vecchio.
TEMPO_PER_DISINSERIRE = 5.0
# Tante domande di fila senza risposta e il filo si dà per perso.
MUTE_CHE_BASTANO = 3
ZONE_PER_DOMANDA = 64
NOMI_PER_DOMANDA = 8

_INIZIO, _FINE, _FUGA = 0x7E, 0x7F, 0x7D
_SCRITTO = {_FUGA: b"\x7d\x00", _INIZIO: b"\x7d\x01", _FINE: b"\x7d\x02"}
_LETTO = {0x00: _FUGA, 0x01: _INIZIO, 0x02: _FINE}
_CORNICE_AL_MASSIMO = 4096

# Quello che la centrale annuncia da sé.
_TEMPO_D_USCITA = 0x0230
_TEMPO_D_INGRESSO = 0x0231
# Entrare e uscire.
_ENTRA = 0x0400
_ESCI = 0x0401
# I sì e i no.
_ERRORE = 0x0501
_RISPOSTA = 0x0502
# La sessione.
_APRI = 0x060A
_FINE_SESSIONE = 0x060B
_VERSIONE = 0x060D
_ACCESSO = 0x060E
_CAPACITA = 0x0613
# La configurazione.
_ESCLUDI = 0x074A
_ZONE_UTENTE = 0x0770
_NOMI = 0x0771
_AREE_UTENTE = 0x0772
# Lo stato.
_RICHIESTA = 0x0800
_STATO_ZONE = 0x0811
_STATO_AREE = 0x0812
_GUASTO = 0x0823
# I comandi.
_INSERISCI = 0x0900
_DISINSERISCI = 0x0901
_ATTIVITA = 0x0912

# `060A`: un dispositivo «di terzi» (8F), versione 1.00, protocollo 2.03, 50 byte
# in scrittura e 1024 in lettura, nessuna cifratura.
_CHI_SIAMO = bytes.fromhex("8f 0000 0100 0203 0032 0400 0001 00")
# `060E`: un identificativo di quattro byte, vuoto.
_IL_NOSTRO_NOME = bytes.fromhex("04 00000000")
# `060D`: la versione che dichiarano i clienti che funzionano.
_LA_NOSTRA_VERSIONE = bytes.fromhex("3500001e 0203 0000 010301")
# `0912`: «ci sono».
_CI_SONO = bytes.fromhex("00 04")

_ERRORE_SESSIONE, _ERRORE_PRESA = 0x07, 0x09
_ERRORI = {
    0x01: "lunghezza del comando sbagliata",
    0x02: "comando sconosciuto",
    0x03: "numero di sequenza sbagliato",
    0x04: "la centrale non risponde alla scheda",
    0x05: "comando passante non valido",
    0x06: "destinazione non valida",
    0x07: "sessione non valida o non attiva",
    0x08: "pacchetto troppo lungo",
    0x09: "la centrale è presa da un'altra sessione",
    0x0A: "sottocomando sconosciuto",
    0x0B: "la centrale si è appena accesa",
}
_ESITO_CODICE, _ESITO_OCCUPATA = 0x11, 0x13
_ESITI = {
    0x10: "non è nel modo di programmazione giusto",
    0x11: "codice non valido",
    0x12: "serve un codice",
    0x13: "centrale o area occupata",
    0x14: "area non valida",
    0x17: "funzione non disponibile",
    0x18: "errore interno",
    0x19: "il comando è scaduto",
    0x1C: "dispositivo o modulo non valido",
}
# A `0900` la centrale risponde così quando non inserisce: di solito una zona
# aperta, oppure una condizione che lo impedisce (rete, batteria, sabotaggio).
_NON_INSERISCE = (0x01, 0x04)

_TOTALE, _PARZIALE, _PARZIALE_SUBITO = 0x02, 0x01, 0x07
_MODO = {"fuori": _TOTALE, "casa": _PARZIALE, "notte": _PARZIALE_SUBITO}

# Il primo byte dello stato di un'area. Il bit 0 dice se è inserita, e gli
# altri cambiano senso con lui.
_INSERITA = 0x01
_IN_PARZIALE, _IN_TOTALE, _DI_NOTTE = 0x02, 0x04, 0x08
_SENZA_INGRESSO, _IN_USCITA, _IN_INGRESSO = 0x10, 0x20, 0x40
_PRONTA, _PRONTA_FORZANDO, _NON_PRONTA = 0x02, 0x04, 0x08
# Il secondo.
_IN_ALLARME, _CON_GUASTI, _SIRENA = 0x01, 0x02, 0x40

# Lo stato di una zona.
_APERTA, _SABOTATA, _GUASTA, _SCARICA = 0x01, 0x02, 0x04, 0x08
_ZONA_IN_ALLARME, _ESCLUSA = 0x20, 0x80

# `0823`: di che guasto si tratta (i tipi che hanno una voce loro), e se c'è
# adesso (1) o è solo in memoria (2); 0 è il rientro.
_GUASTO_ADESSO = 1
_SABOTAGGI = frozenset({0x01, 0x81})
_SENZA_RETE = frozenset({0x09, 0x84})
_BATTERIE = frozenset({0x03, 0x86, 0x87, 0x8F})

_MODELLI = {
    0x00B2: "Absoluta 104",
    0x00B3: "Absoluta 42",
    0x00B4: "Absoluta 16",
    0x00BC: "Absoluta 630",
    0x00BD: "Absoluta 128",
    0x00BE: "Absoluta 48",
    0x00BF: "Absoluta 18",
}

_NOMI_DI_ZONA, _NOMI_DI_AREA = 0x01, 0x03
# Tra i nomi delle aree il primo è la scritta del tastierino: l'area 1 è la voce 2.
_SCARTO_DELLE_AREE = 1
_AREE_AL_MASSIMO = 16


# --- Il filo: cornici, numeri, maschere ----------------------------------------


class CorniceRotta(ValueError):
    """Una cornice che non torna: corta, con una fuga sbagliata, col CRC diverso."""


def crc(dati: bytes) -> int:
    """CRC-16/CCITT-FALSE."""
    return binascii.crc_hqx(bytes(dati), 0xFFFF)


def imbottisci(dati: bytes) -> bytes:
    """I tre byte riservati (7D, 7E, 7F) scritti come 7D e un numero."""
    return b"".join(_SCRITTO.get(byte) or bytes([byte]) for byte in dati)


def sbottisci(dati: bytes) -> bytes:
    chiaro = bytearray()
    resto = iter(dati)
    for byte in resto:
        if byte != _FUGA:
            chiaro.append(byte)
            continue
        dopo = next(resto, None)
        if dopo not in _LETTO:
            raise CorniceRotta("fuga senza seguito" if dopo is None else f"fuga sconosciuta 7D {dopo:02X}")
        chiaro.append(_LETTO[dopo])
    return bytes(chiaro)


def impacchetta(seq: int, rseq: int, comando: bytes = b"") -> bytes:
    """La cornice pronta per il filo. Senza comando è una conferma."""
    corpo = bytes([seq & 0xFF, rseq & 0xFF]) + comando
    lunga = len(corpo) + 2
    if lunga > 0x7FFF:
        raise CorniceRotta("pacchetto troppo lungo")
    testa = bytes([lunga]) if lunga <= 0x7F else bytes([0x80 | (lunga >> 8), lunga & 0xFF])
    tutto = testa + corpo
    return bytes([_INIZIO]) + imbottisci(tutto + crc(tutto).to_bytes(2, "big")) + bytes([_FINE])


def spacchetta(corpo: bytes) -> tuple[int, int, bytes]:
    """Da quello che sta tra 7E e 7F, già sbottito: (seq, rseq, comando)."""
    if len(corpo) < 5:
        raise CorniceRotta("cornice troppo corta")
    testa = 2 if corpo[0] & 0x80 else 1
    lunga = ((corpo[0] & 0x7F) << 8 | corpo[1]) if testa == 2 else corpo[0]
    fine = testa + lunga
    if lunga < 4 or fine > len(corpo):
        raise CorniceRotta(f"lunghezza {lunga} in una cornice di {len(corpo)} byte")
    if crc(corpo[: fine - 2]) != int.from_bytes(corpo[fine - 2 : fine], "big"):
        raise CorniceRotta("il CRC non torna")
    return corpo[testa], corpo[testa + 1], bytes(corpo[testa + 2 : fine - 2])


class Cornici:
    """Dai byte che arrivano, come arrivano, i pacchetti interi."""

    def __init__(self) -> None:
        self._resto = bytearray()
        self.rotte = 0

    def dai(self, dati: bytes) -> list[tuple[int, int, bytes]]:
        self._resto += dati
        pronti = []
        while (fine := self._resto.find(_FINE)) >= 0:
            pezzo = bytes(self._resto[:fine])
            del self._resto[: fine + 1]
            # Un nuovo inizio ricomincia sempre: conta l'ultimo.
            inizio = pezzo.rfind(_INIZIO)
            if inizio < 0:
                continue
            try:
                pronti.append(spacchetta(sbottisci(pezzo[inizio + 1 :])))
            except CorniceRotta:
                self.rotte += 1
        # Quello che resta serve solo dall'ultimo inizio in poi.
        inizio = self._resto.rfind(_INIZIO)
        if inizio < 0:
            self._resto.clear()
        elif inizio:
            del self._resto[:inizio]
        if len(self._resto) > _CORNICE_AL_MASSIMO:
            self._resto.clear()
            self.rotte += 1
        return pronti


def variabile(numero: int | None) -> bytes:
    """Un numero «a lunghezza variabile»: quanti byte, poi i byte. Niente è 00."""
    if numero is None:
        return b"\x00"
    lungo = max(1, (numero.bit_length() + 7) // 8)
    return bytes([lungo]) + numero.to_bytes(lungo, "big")


def leggi_variabile(dati: bytes, da: int) -> tuple[int | None, int]:
    """Il numero che comincia lì, e dove finisce."""
    if da >= len(dati):
        raise ValueError("manca la lunghezza di un numero")
    fine = da + 1 + dati[da]
    if fine > len(dati):
        raise ValueError("un numero è troncato")
    return (int.from_bytes(dati[da + 1 : fine], "big") if dati[da] else None), fine


def maschera(numeri: Iterable[int], lunga: int) -> bytes:
    """Il bit 0 del primo byte è il numero 1, il bit 0 del secondo è il 9."""
    bit = bytearray(lunga)
    for numero in numeri:
        bit[(numero - 1) // 8] |= 1 << ((numero - 1) % 8)
    return bytes(bit)


def accesi(dati: bytes) -> list[int]:
    return [byte * 8 + bit + 1 for byte, valore in enumerate(dati) for bit in range(8) if valore >> bit & 1]


def codice_sul_filo(codice: str) -> bytes:
    """Il PIN in tre byte: le cifre a mezzo byte, riempite di A davanti."""
    if not (codice.isascii() and codice.isdigit() and 1 <= len(codice) <= 6):
        raise ValueError("il PIN è fatto di cifre, da una a sei")
    return bytes.fromhex(codice.rjust(6, "A"))


def stato_delle_aree(dati: bytes) -> dict[int, bytes]:
    """`0812`: la maschera delle aree, quanti byte l'una, e gli stati in fila."""
    quali = accesi(dati[1 : 1 + dati[0]])
    da = 1 + dati[0]
    passo = dati[da]
    stati = {}
    for posto, area in enumerate(quali):
        pezzo = dati[da + 1 + posto * passo : da + 1 + (posto + 1) * passo]
        if not passo or len(pezzo) < passo:
            break
        stati[area] = bytes(pezzo)
    return stati


def stato_delle_zone(dati: bytes) -> dict[int, int]:
    """`0811`: la prima zona, quante sono, quanti byte l'una, e gli stati in fila."""
    prima, da = leggi_variabile(dati, 0)
    quante, da = leggi_variabile(dati, da)
    passo = dati[da]
    stati = {}
    for posto in range(quante or 0):
        pezzo = dati[da + 1 + posto * passo : da + 1 + (posto + 1) * passo]
        if prima is None or not passo or len(pezzo) < passo:
            break
        stati[prima + posto] = pezzo[0]
    return stati


def zone_assegnate(dati: bytes) -> tuple[int | None, list[int]]:
    """`0770`: l'area (niente se sono tutte quelle dell'utente) e la maschera delle zone."""
    area, da = leggi_variabile(dati, 0)
    return area, accesi(dati[da:])


def nomi(dati: bytes) -> tuple[int, int, list[str]]:
    """`0771`: l'opzione, dalla voce alla voce, la lunghezza e i nomi (Windows-1252).

    La lunghezza, sulle centrali vere, è quella di tutto il blocco; qualcuno
    la intende di un nome solo: si accettano tutti e due i sensi.
    """
    opzione, da = leggi_variabile(dati, 0)
    prima, da = leggi_variabile(dati, da)
    ultima = prima
    if prima is not None:
        ultima, da = leggi_variabile(dati, da)
    lunga, da = leggi_variabile(dati, da)
    quanti = 1 if prima is None or ultima is None else max(1, ultima - prima + 1)
    testo = dati[da:]
    passo = lunga or 0
    if quanti > 1 and passo % quanti == 0 and len(testo) < passo * quanti:
        passo //= quanti
    letti = []
    for posto in range(quanti if passo else 0):
        pezzo = testo[posto * passo : (posto + 1) * passo]
        if len(pezzo) < passo:
            break
        letti.append(pezzo.replace(b"\xff", b"").replace(b"\x00", b"").decode("cp1252", "replace").strip())
    return opzione or 0, prima or 0, letti


def versione(dati: bytes) -> tuple[str, str]:
    """`060D`: (firmware, modello). 35 00 00 1E è il firmware 3.50.30."""
    if len(dati) < 8:
        raise ValueError("versione troppo corta")
    firmware = f"{dati[0] >> 4}.{dati[0] & 0x0F}{dati[1]:X}.{dati[3]:02d}"
    prodotto = dati[6] << 8 | dati[7]
    return firmware, _MODELLI.get(prodotto, "Absoluta")


def guasti_annunciati(dati: bytes) -> list[tuple[tuple[int, int, int], int]]:
    """`0823`: per ogni guasto il tipo di dispositivo, il tipo di guasto, il
    numero del dispositivo e lo stato (0 rientrato, 1 c'è, 2 in memoria)."""
    letti = []
    da = 0
    while da < len(dati):
        dispositivo, da = leggi_variabile(dati, da)
        tipo, da = leggi_variabile(dati, da)
        numero, da = leggi_variabile(dati, da)
        letti.append(((dispositivo or 0, tipo or 0, numero or 0), dati[da]))
        da += 1
    return letti


def _dopo(numero: int) -> int:
    """I numeri di sequenza: dopo il 255 viene l'1 (lo 0 è solo del primo pacchetto)."""
    return numero + 1 if numero < 255 else 1


def _file(numeri: Iterable[int], al_massimo: int) -> list[tuple[int, int]]:
    """I numeri raccolti in file senza buchi: (il primo, quanti)."""
    file: list[tuple[int, int]] = []
    for numero in sorted(set(numeri)):
        if file and sum(file[-1]) == numero and file[-1][1] < al_massimo:
            file[-1] = (file[-1][0], file[-1][1] + 1)
        else:
            file.append((numero, 1))
    return file


# --- Una sessione --------------------------------------------------------------


class _Caduta(Exception):
    """Il filo non c'è più."""


class _Muta(Exception):
    """La centrale ha ricevuto la domanda e non ha risposto."""


class _NonCapita(Exception):
    """La risposta è arrivata, ma non si legge."""


class _Rifiuto(Exception):
    """La centrale ha detto di no: con un esito (`0502`) o con un errore (`0501`)."""

    def __init__(self, comando: int, codice: int, *, errore: bool = False) -> None:
        testo = (_ERRORI if errore else _ESITI).get(codice, f"{'errore' if errore else 'esito'} {codice:02X}")
        super().__init__(f"{testo} (comando {comando:04X})")
        self.comando = comando
        self.codice = codice
        self.errore = errore


_Riconosci = Callable[[int, bytes], Any]


class _Sessione:
    """Un filo aperto con la scheda: i numeri di sequenza, le conferme, le
    domande con le loro risposte, e quello che la centrale dice da sé.

    Chi ascolta è un compito a parte, perché la centrale parla anche quando
    nessuno le ha chiesto niente, e ogni suo pacchetto va confermato subito.
    """

    def __init__(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        self._lettore = lettore
        self._scrittore = scrittore
        self._cornici = Cornici()
        self._seq = 0
        self._ha_scritto = False
        self._rseq = 0
        self._ha_letto = False
        # Il numero del pacchetto in volo, finché la centrale non lo conferma.
        self._da_confermare: int | None = None
        self._conferma = asyncio.Event()
        self._uno_scrive = asyncio.Lock()
        self._uno_chiede = asyncio.Lock()
        self._domanda = 0
        self._in_attesa: tuple[int, int, _Riconosci | None, asyncio.Future] | None = None
        self._aspettati: dict[int, list[asyncio.Future]] = {}
        self._ultimo_invio = time.monotonic()
        self._viva: asyncio.Task | None = None
        # Perché è caduta, se è caduta; e quando la centrale l'ha chiusa lei.
        self.caduta: str | None = None
        self.finita_alle: float | None = None
        # Le domande di fila rimaste senza risposta.
        self.mute = 0
        # Quello che la centrale ha detto.
        self.aree: list[int] = []
        self.zone: list[int] = []
        self.zone_di: dict[int, list[int]] = {}
        self.stato_aree: dict[int, bytes] = {}
        self.stato_zone: dict[int, int] = {}
        self.in_uscita: set[int] = set()
        self.in_ingresso: set[int] = set()
        self.guasti: dict[tuple[int, int, int], int] = {}
        self.zone_al_massimo: int | None = None
        self.firmware = ""
        self.modello = ""
        self._ascolto = asyncio.create_task(self._ascolta(), name="bentel-ascolto")

    # Il filo.

    def cade(self, perche: str) -> None:
        """Il filo è perso: chi aspettava qualcosa lo viene a sapere."""
        if self.caduta is not None:
            return
        self.caduta = perche
        errore = _Caduta(perche)
        futuri = [futuro for lista in self._aspettati.values() for futuro in lista]
        if self._in_attesa is not None:
            futuri.append(self._in_attesa[3])
        self._aspettati.clear()
        for futuro in futuri:
            if not futuro.done():
                futuro.set_exception(errore)
                futuro.exception()  # letta: qualcuno di questi nessuno lo aspetta più
        self._conferma.set()

    async def _ascolta(self) -> None:
        try:
            while True:
                dati = await self._lettore.read(1024)
                if not dati:
                    self.cade("la centrale ha chiuso il filo")
                    return
                for seq, rseq, comando in self._cornici.dai(dati):
                    self._arrivato(seq, rseq, comando)
        except Exception as err:
            # Qualunque cosa fermi l'ascolto, il filo è perso: che si sappia.
            self.cade(str(err) or type(err).__name__)

    def _scrivi(self, seq: int, comando: bytes = b"") -> None:
        if self.caduta is None:
            self._scrittore.write(impacchetta(seq, self._rseq, comando))

    def _arrivato(self, seq: int, rseq: int, comando: bytes) -> None:
        if rseq == self._da_confermare:
            self._da_confermare = None
            self._conferma.set()
        if not comando:
            return
        if self._ha_letto and seq == self._rseq:
            # Lo stesso di prima: la nostra conferma si era persa.
            self._scrivi(self._seq)
            return
        if self._ha_letto and seq == 0:
            self._scrivi(self._seq)
            self.cade("la centrale ha ricominciato a contare")
            return
        self._rseq = seq
        self._ha_letto = True
        self._scrivi(self._seq)
        if len(comando) >= 2:
            self._smista(int.from_bytes(comando[:2], "big"), comando[2:])

    async def manda(self, comando: bytes) -> None:
        """Un pacchetto, finché la centrale non lo conferma."""
        async with self._uno_scrive:
            if self.caduta is not None:
                raise _Caduta(self.caduta)
            if self._ha_scritto:
                self._seq = _dopo(self._seq)
            self._ha_scritto = True
            self._da_confermare = self._seq
            self._conferma.clear()
            for _ in range(INVII):
                self._scrivi(self._seq, comando)
                self._ultimo_invio = time.monotonic()
                try:
                    async with asyncio.timeout(TEMPO_CONFERMA):
                        await self._scrittore.drain()
                        await self._conferma.wait()
                except TimeoutError:
                    continue  # non l'ha confermato: lo stesso pacchetto, di nuovo
                except OSError as err:
                    self.cade(str(err) or type(err).__name__)
                if self.caduta is not None:
                    raise _Caduta(self.caduta)
                return
            self.cade("la centrale non conferma quello che riceve")
            raise _Caduta(self.caduta)

    # Le domande.

    def aspetta(self, comando: int) -> asyncio.Future:
        """Il prossimo pacchetto della centrale con quel comando."""
        futuro = asyncio.get_running_loop().create_future()
        self._aspettati.setdefault(comando, []).append(futuro)
        return futuro

    def non_aspettare(self, comando: int, futuro: asyncio.Future) -> None:
        with contextlib.suppress(KeyError, ValueError):
            self._aspettati[comando].remove(futuro)
        futuro.cancel()

    async def arriva(self, futuro: asyncio.Future) -> bytes:
        try:
            return await asyncio.wait_for(futuro, TEMPO_RISPOSTA)
        except TimeoutError:
            raise _Muta("la centrale non ha detto la sua") from None

    async def chiedi(
        self, comando: int, dati: bytes = b"", riconosci: _Riconosci | None = None, tempo: float | None = None
    ) -> Any:
        """Un comando col suo numero di domanda, e la risposta.

        Senza `riconosci` la risposta è il sì (`0502` con 00). Con `riconosci`
        è il primo pacchetto per cui lui torna qualcosa.
        """
        async with self._uno_chiede:
            self._domanda = _dopo(self._domanda)
            futuro = asyncio.get_running_loop().create_future()
            self._in_attesa = (comando, self._domanda, riconosci, futuro)
            try:
                await self.manda(comando.to_bytes(2, "big") + bytes([self._domanda]) + dati)
                try:
                    risposta = await asyncio.wait_for(futuro, TEMPO_RISPOSTA if tempo is None else tempo)
                except TimeoutError:
                    self.mute += 1
                    raise _Muta(f"nessuna risposta al comando {comando:04X}") from None
                except (_Rifiuto, _NonCapita):
                    self.mute = 0  # ha detto di no, ma ha risposto
                    raise
                self.mute = 0
                return risposta
            finally:
                self._in_attesa = None

    def _guarda_la_domanda(self, comando: int, dati: bytes) -> None:
        if self._in_attesa is None or self._in_attesa[3].done():
            return
        chiesto, numero, riconosci, futuro = self._in_attesa
        if comando == _RISPOSTA and len(dati) >= 2 and dati[0] == numero:
            if dati[1]:
                futuro.set_exception(_Rifiuto(chiesto, dati[1]))
            elif riconosci is None:
                futuro.set_result(None)
        elif comando == _ERRORE and len(dati) >= 3 and int.from_bytes(dati[:2], "big") == chiesto:
            futuro.set_exception(_Rifiuto(chiesto, dati[2], errore=True))
        elif riconosci is not None and comando not in (_RISPOSTA, _ERRORE):
            try:
                risposta = riconosci(comando, dati)
            except (IndexError, ValueError) as err:
                futuro.set_exception(_NonCapita(f"risposta che non capisco al comando {chiesto:04X}: {err}"))
            else:
                if risposta is not None:
                    futuro.set_result(risposta)

    def _smista(self, comando: int, dati: bytes) -> None:
        # Quello che non si legge si lascia passare: chi lo aspettava lo saprà.
        with contextlib.suppress(IndexError, ValueError):
            self._impara(comando, dati)
        for futuro in self._aspettati.pop(comando, []):
            if not futuro.done():
                futuro.set_result(dati)
        self._guarda_la_domanda(comando, dati)

    def _impara(self, comando: int, dati: bytes) -> None:
        if comando == _STATO_AREE:
            self.stato_aree.update(stato_delle_aree(dati))
        elif comando == _STATO_ZONE:
            self.stato_zone.update(stato_delle_zone(dati))
        elif comando in (_TEMPO_D_USCITA, _TEMPO_D_INGRESSO):
            area, da = leggi_variabile(dati, 0)
            # Il tempo d'uscita corre col bit alto; quello d'ingresso con qualunque valore.
            corre = bool(dati[da] & 0x80) if comando == _TEMPO_D_USCITA else bool(dati[da])
            quali = self.in_uscita if comando == _TEMPO_D_USCITA else self.in_ingresso
            if area:
                (quali.add if corre else quali.discard)(area)
        elif comando == _AREE_UTENTE:
            self.aree = accesi(dati[1 : 1 + dati[0]])
        elif comando == _ZONE_UTENTE:
            area, quali = zone_assegnate(dati)
            if area:
                self.zone_di[area] = quali
            else:
                self.zone = quali
        elif comando == _CAPACITA:
            self.zone_al_massimo, _ = leggi_variabile(dati, 0)
        elif comando == _VERSIONE:
            self.firmware, self.modello = versione(dati)
        elif comando == _GUASTO:
            for quale, stato in guasti_annunciati(dati):
                if stato:
                    self.guasti[quale] = stato
                else:
                    self.guasti.pop(quale, None)
        elif comando == _FINE_SESSIONE:
            self.finita_alle = time.monotonic()
            self.cade("la centrale ha chiuso la sessione")

    # Aprire, entrare, restare, uscire.

    async def _ricambia(self, futuro: asyncio.Future) -> None:
        """La centrale fa la stessa domanda a noi, e vuole il suo sì."""
        dati = await self.arriva(futuro)
        if not dati:
            raise _NonCapita("la centrale ha aperto senza un numero di domanda")
        await self.manda(_RISPOSTA.to_bytes(2, "big") + bytes([dati[0], 0x00]))

    async def saluta(self) -> None:
        la_sua_apertura = self.aspetta(_APRI)
        il_suo_accesso = self.aspetta(_ACCESSO)
        await self.chiedi(_APRI, _CHI_SIAMO)
        await self._ricambia(la_sua_apertura)
        await self.chiedi(_ACCESSO, _IL_NOSTRO_NOME)
        await self._ricambia(il_suo_accesso)
        la_sua_versione = self.aspetta(_VERSIONE)
        await self.manda(_VERSIONE.to_bytes(2, "big") + _LA_NOSTRA_VERSIONE)
        # Se non la dice si va avanti lo stesso: manca solo il nome del modello.
        with contextlib.suppress(_Muta):
            await self.arriva(la_sua_versione)

    async def entra(self, codice: bytes) -> None:
        annunci = {_AREE_UTENTE: self.aspetta(_AREE_UTENTE), _ZONE_UTENTE: self.aspetta(_ZONE_UTENTE)}
        try:
            # Nessuna area in particolare, livello «utente», e il codice.
            await self.chiedi(_ENTRA, b"\x00\x02" + bytes([len(codice)]) + codice)
            # Aree e zone dell'utente arrivano da sé, in un ordine qualsiasi.
            await asyncio.wait(annunci.values(), timeout=ATTESA_DELLE_NOTIFICHE)
        finally:
            for comando, futuro in annunci.items():
                self.non_aspettare(comando, futuro)
        if self.caduta is not None:
            raise _Caduta(self.caduta)
        self._viva = asyncio.create_task(self._resta_viva(), name="bentel-viva")

    async def _resta_viva(self) -> None:
        """Quando nessuno chiede niente da un po', un «ci sono»."""
        while self.caduta is None:
            zitta_da = time.monotonic() - self._ultimo_invio
            if zitta_da < SILENZIO_MASSIMO:
                await asyncio.sleep(max(0.05, SILENZIO_MASSIMO - zitta_da))
                continue
            try:
                await self.chiedi(_ATTIVITA, _CI_SONO)
            except _Muta:
                if self.mute >= MUTE_CHE_BASTANO:
                    self.cade("la centrale non risponde più")
            except (_Rifiuto, _NonCapita):
                # Non lo vuole: non si insiste più in fretta di così.
                await asyncio.sleep(max(0.05, SILENZIO_MASSIMO))
            except _Caduta:
                return

    async def chiudi(self, *, salutando: bool = True) -> None:
        """Esce e chiude la sessione, se il filo c'è ancora, e lo lascia."""
        if self._viva is not None:
            self._viva.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._viva
            self._viva = None
        if salutando and self.caduta is None:
            # Uscito l'utente la scheda di solito chiude da sé.
            with contextlib.suppress(_Caduta, _Muta, _Rifiuto, _NonCapita):
                await self.chiedi(_ESCI, b"\x00", tempo=TEMPO_USCITA)
            with contextlib.suppress(_Caduta, TimeoutError):
                await asyncio.wait_for(self.manda(_FINE_SESSIONE.to_bytes(2, "big")), TEMPO_USCITA)
        self.cade("chiusa da qui")
        self._ascolto.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await self._ascolto
        self._scrittore.close()
        with contextlib.suppress(OSError, TimeoutError):
            await asyncio.wait_for(self._scrittore.wait_closed(), TEMPO_USCITA)


# --- La marca ------------------------------------------------------------------


class Bentel(Marca):
    CHIAVE = "bentel"
    NOME = "Bentel"
    # Le zone la centrale non le annuncia: si chiedono, e spesso.
    INTERVALLO = 5
    ESCLUDE_ZONE = True
    COME = "local_polling"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        Campo(CONF_CODICE, genere="segreto", credenziale=True),
    )

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        self._pin = str(self.dati.get(CONF_CODICE) or "").strip()
        self._filo: _Sessione | None = None
        # Fino a quando non si bussa (c'è qualcun altro), e fino a quando si aspetta un attimo.
        self._presa_fino_a = 0.0
        self._pausa_fino_a = 0.0
        # Quello che della centrale si impara una volta.
        self._aree: list[int] = []
        self._zone: list[int] = []
        self._zone_di: dict[int, list[int]] = {}
        self._nomi_aree: dict[int, str] = {}
        self._nomi_zone: dict[int, str] = {}
        self._nomi_letti = False
        self._modello = ""
        self._firmware = ""
        # Le zone che la centrale assegna all'utente ma di cui non dice lo stato,
        # e quelle di cui almeno una volta l'ha detto.
        self._zone_mute: set[int] = set()
        self._zone_viste: set[int] = set()
        self._una_alla_volta = False
        self._piu_zone_insieme = False
        # I sì appena avuti: l'area che sta per inserirsi, e quella appena disinserita.
        self._sta_inserendo: dict[int, float] = {}
        self._disinserita: dict[int, float] = {}

    # --- Collegarsi --------------------------------------------------------------

    async def apri(self) -> None:
        await self._fai(None)

    async def chiudi(self) -> None:
        with contextlib.suppress(OSError):
            await self._stacca(salutando=True)

    async def _stacca(self, *, salutando: bool = False) -> None:
        filo, self._filo = self._filo, None
        if filo is None:
            return
        if filo.finita_alle is not None:
            self._presa_fino_a = max(self._presa_fino_a, filo.finita_alle + ATTESA_DOPO_LA_FINE)
        await filo.chiudi(salutando=salutando)

    async def _collegata(self) -> _Sessione:
        """La sessione aperta: quella che c'è, o una nuova."""
        if self._filo is not None and self._filo.caduta is None:
            return self._filo
        await self._stacca()
        adesso = time.monotonic()
        if adesso < self._presa_fino_a:
            raise ErroreOccupata(
                "la centrale è presa da un'altra sessione (BOSS o l'app Bentel): "
                f"riprovo tra {int(self._presa_fino_a - adesso) + 1} secondi"
            )
        if adesso < self._pausa_fino_a:
            await asyncio.sleep(self._pausa_fino_a - adesso)
        try:
            codice = codice_sul_filo(self._pin)
        except ValueError as err:
            raise ErroreAccesso(str(err)) from err
        try:
            lettore, scrittore = await asyncio.wait_for(
                asyncio.open_connection(str(self.dati["host"]), int(self.dati["port"])), TEMPO_CONNESSIONE
            )
        except (OSError, TimeoutError, ValueError, KeyError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err
        filo = _Sessione(lettore, scrittore)
        try:
            try:
                await filo.saluta()
                try:
                    await filo.entra(codice)
                except _Rifiuto as no:
                    if no.codice == _ESITO_CODICE and not no.errore:
                        raise ErroreAccesso("la centrale ha rifiutato il PIN") from no
                    raise
                await self._conosci(filo)
            except (_Rifiuto, _Caduta, _Muta, _NonCapita, OSError) as err:
                raise self._detto(err, filo) from err
        except BaseException:
            self._filo = filo
            await self._stacca()
            raise
        self._filo = filo
        return filo

    def _detto(self, err: Exception, filo: _Sessione) -> ErroreCentrale:
        """Quello che è andato storto sul filo, nelle parole comuni."""
        if isinstance(err, _Rifiuto):
            if err.errore and err.codice == _ERRORE_PRESA:
                self._presa_fino_a = time.monotonic() + ATTESA_SE_OCCUPATA
                return ErroreOccupata("la centrale è presa da un'altra sessione (BOSS o l'app Bentel)")
            if err.errore and err.codice == _ERRORE_SESSIONE:
                filo.cade("la centrale non riconosce più la sessione")
                return ErroreConnessione(str(err))
            if not err.errore and err.codice == _ESITO_OCCUPATA:
                return ErroreOccupata("la centrale è occupata")
            if not err.errore and err.codice == _ESITO_CODICE:
                return ErroreCodice("la centrale ha rifiutato il codice")
            return ErroreComando(str(err))
        if filo.finita_alle is not None:
            self._presa_fino_a = max(self._presa_fino_a, filo.finita_alle + ATTESA_DOPO_LA_FINE)
            return ErroreOccupata(
                "la centrale ha chiuso la sessione: si è collegato qualcun altro (BOSS o l'app Bentel)"
            )
        if isinstance(err, _Muta) and filo.mute >= MUTE_CHE_BASTANO:
            filo.cade("la centrale non risponde più")
        return ErroreConnessione(str(err) or type(err).__name__)

    async def _fai[T](self, cosa: Callable[[_Sessione], Awaitable[T]] | None) -> T | None:
        """Con la sessione aperta, e con gli inciampi del filo detti nelle parole comuni."""
        filo = await self._collegata()
        if cosa is None:
            return None
        try:
            return await cosa(filo)
        except (_Rifiuto, _Caduta, _Muta, _NonCapita, OSError) as err:
            raise self._detto(err, filo) from err

    # --- Conoscere la centrale -----------------------------------------------------

    async def _conosci(self, filo: _Sessione) -> None:
        """Le aree e le zone dell'utente, di che area è ogni zona, e i nomi."""
        self._modello = filo.modello or self._modello
        self._firmware = filo.firmware or self._firmware
        aree = sorted(filo.aree)
        if not aree:
            # Non le ha annunciate: sono quelle di cui dà lo stato.
            aree = sorted(await self._stato_aree(filo, range(1, _AREE_AL_MASSIMO + 1)))
        zone = sorted(filo.zone)
        if not zone:
            with contextlib.suppress(_Rifiuto, _Muta, _NonCapita):
                zone = sorted(await self._zone_assegnate(filo, 0))
        if not zone and filo.zone_al_massimo:
            zone = list(range(1, filo.zone_al_massimo + 1))
        self._aree, self._zone = aree, zone
        self._zone_di.update(filo.zone_di)
        for area in aree:
            if area in self._zone_di:
                continue
            try:
                self._zone_di[area] = await self._zone_assegnate(filo, area)
            except (_Rifiuto, _Muta, _NonCapita):
                break  # questo firmware non lo sa dire: non si insiste
        if not self._nomi_letti:
            await self._leggi_nomi(filo, _NOMI_DI_AREA, aree, _SCARTO_DELLE_AREE, self._nomi_aree)
            await self._leggi_nomi(filo, _NOMI_DI_ZONA, zone, 0, self._nomi_zone)
            self._nomi_letti = True

    async def _zone_assegnate(self, filo: _Sessione, area: int) -> list[int]:
        def riconosci(comando: int, dati: bytes) -> list[int] | None:
            if comando != _ZONE_UTENTE:
                return None
            di_chi, quali = zone_assegnate(dati)
            return quali if (di_chi or 0) == area else None

        return await filo.chiedi(
            _RICHIESTA, _ZONE_UTENTE.to_bytes(2, "big") + variabile(area), riconosci, TEMPO_FACOLTATIVA
        )

    async def _blocco_di_nomi(self, filo: _Sessione, opzione: int, prima: int, ultima: int) -> list[str]:
        def riconosci(comando: int, dati: bytes) -> list[str] | None:
            if comando != _NOMI:
                return None
            quale, da, letti = nomi(dati)
            return letti if (quale, da) == (opzione, prima) else None

        domanda = _NOMI.to_bytes(2, "big") + variabile(opzione) + variabile(prima) + variabile(ultima)
        return await filo.chiedi(_RICHIESTA, domanda, riconosci, TEMPO_FACOLTATIVA)

    async def _leggi_nomi(
        self, filo: _Sessione, opzione: int, numeri: list[int], scarto: int, dove: dict[int, str]
    ) -> None:
        """A blocchi; un blocco rifiutato si richiede voce per voce, e una voce
        rifiutata resta senza nome. Se la centrale tace si smette di chiedere."""
        for prima, quante in _file(numeri, NOMI_PER_DOMANDA):
            try:
                letti = await self._blocco_di_nomi(filo, opzione, prima + scarto, prima + scarto + quante - 1)
            except _Muta:
                return
            except (_Rifiuto, _NonCapita):
                letti = []
                if quante > 1:
                    for numero in range(prima, prima + quante):
                        try:
                            letti += (await self._blocco_di_nomi(filo, opzione, numero + scarto, numero + scarto))[:1]
                        except _Muta:
                            return
                        except (_Rifiuto, _NonCapita):
                            letti.append("")
            for posto, nome in enumerate(letti[:quante]):
                if nome:
                    dove[prima + posto] = nome

    # --- Le letture ----------------------------------------------------------------

    async def _stato_aree(self, filo: _Sessione, aree: Iterable[int]) -> dict[int, bytes]:
        # La maschera delle aree è sempre di due byte: le aree sono sedici.
        domanda = _STATO_AREE.to_bytes(2, "big") + b"\x02" + maschera(aree, 2)
        return await filo.chiedi(
            _RICHIESTA, domanda, lambda comando, dati: stato_delle_aree(dati) if comando == _STATO_AREE else None
        )

    async def _stato_zone(self, filo: _Sessione, prima: int, quante: int) -> dict[int, int]:
        domanda = _STATO_ZONE.to_bytes(2, "big") + variabile(prima) + variabile(quante)
        return await filo.chiedi(
            _RICHIESTA, domanda, lambda comando, dati: stato_delle_zone(dati) if comando == _STATO_ZONE else None
        )

    async def _una_zona(self, filo: _Sessione, zona: int) -> dict[int, int]:
        """Una zona sola. Quella che la centrale rifiuta, o non mette nella
        risposta, o di cui non ha mai detto niente, da qui non si vede: si lascia."""
        try:
            avute = await self._stato_zone(filo, zona, 1)
        except _Rifiuto:
            avute = {}
        except _Muta:
            # Una zona che ha sempre risposto e adesso tace: è il filo, non la zona.
            if zona in self._zone_viste:
                raise
            avute = {}
        if zona not in avute and zona not in self._zone_viste:
            self._zone_mute.add(zona)
        return avute

    async def _leggi_zone(self, filo: _Sessione) -> None:
        zone = [zona for zona in self._zone if zona not in self._zone_mute]
        buone = set(zone)
        coperte: set[int] = set()
        for prima, quante in _file(zone, 1 if self._una_alla_volta else ZONE_PER_DOMANDA):
            fila = [zona for zona in range(prima, prima + quante) if zona in buone]
            # Certe centrali a qualunque domanda rispondono con tutte le zone.
            if all(zona in coperte for zona in fila):
                continue
            if quante == 1:
                coperte.update(await self._una_zona(filo, prima))
                continue
            avute: dict[int, int] = {}
            try:
                try:
                    avute = await self._stato_zone(filo, prima, quante)
                except _Muta:
                    # Una risposta persa capita: si richiede, una volta.
                    avute = await self._stato_zone(filo, prima, quante)
                self._piu_zone_insieme = True
            except _Rifiuto:
                pass  # c'è dentro una zona che non vuole: una per una
            except _Muta:
                if self._piu_zone_insieme:
                    raise
                # Non ha mai risposto a più zone insieme: questa centrale le vuole una per una.
                self._una_alla_volta = True
            coperte.update(avute)
            # Le risposte troncate (a sedici zone, per esempio): il resto una per una.
            for zona in fila:
                if zona not in coperte:
                    coperte.update(await self._una_zona(filo, zona))
        self._zone_viste.update(coperte)

    async def leggi(self) -> Quadro:
        return await self._fai(self._leggi)

    async def _leggi(self, filo: _Sessione) -> Quadro:
        await self._leggi_zone(filo)
        if self._aree:
            await self._stato_aree(filo, self._aree)
        return self._quadro(filo)

    def _stato(self, numero: int, grezzo: bytes, filo: _Sessione) -> tuple[StatoArea, bool | None]:
        primo, secondo = grezzo[0], grezzo[1] if len(grezzo) > 1 else 0
        adesso = time.monotonic()
        if primo & _INSERITA and adesso < self._disinserita.get(numero, 0.0):
            # Ha appena detto sì al disinserimento: questo stato è di prima.
            primo, secondo = _PRONTA, secondo & ~(_IN_ALLARME | _SIRENA)
        else:
            self._disinserita.pop(numero, None)
        if secondo & (_IN_ALLARME | _SIRENA):
            return StatoArea.ALLARME, None
        if not primo & _INSERITA:
            if adesso < self._sta_inserendo.get(numero, 0.0):
                return StatoArea.IN_USCITA, None
            self._sta_inserendo.pop(numero, None)
            if primo & (_PRONTA | _PRONTA_FORZANDO):
                return StatoArea.DISINSERITA, True
            return StatoArea.DISINSERITA, False if primo & _NON_PRONTA else None
        self._sta_inserendo.pop(numero, None)
        if primo & _IN_INGRESSO or numero in filo.in_ingresso:
            return StatoArea.IN_INGRESSO, None
        if primo & _IN_USCITA or numero in filo.in_uscita:
            return StatoArea.IN_USCITA, None
        if primo & _IN_TOTALE:
            return StatoArea.FUORI, None
        if primo & _IN_PARZIALE:
            return (StatoArea.NOTTE if primo & (_SENZA_INGRESSO | _DI_NOTTE) else StatoArea.CASA), None
        if primo & _DI_NOTTE:
            return StatoArea.NOTTE, None
        # I modi «su misura» dell'installatore inseriscono senza dire quale dei tre.
        return StatoArea.PARZIALE, None

    def _quadro(self, filo: _Sessione) -> Quadro:
        aree = []
        for numero in self._aree:
            grezzo = filo.stato_aree.get(numero)
            if not grezzo:
                continue
            stato, inseribile = self._stato(numero, grezzo, filo)
            aree.append(
                Area(
                    id=str(numero),
                    nome=self._nomi_aree.get(numero, ""),
                    stato=stato,
                    modi=tuple(_MODO),
                    inseribile=inseribile,
                )
            )
        zone = []
        for numero in self._zone:
            if numero in self._zone_mute or numero not in filo.stato_zone:
                continue
            stato_zona = filo.stato_zone[numero]
            zone.append(
                Zona(
                    id=str(numero),
                    numero=numero,
                    nome=self._nomi_zone.get(numero, ""),
                    aperta=bool(stato_zona & _APERTA),
                    esclusa=bool(stato_zona & _ESCLUSA),
                    allarme=bool(stato_zona & _ZONA_IN_ALLARME),
                    sabotaggio=bool(stato_zona & _SABOTATA),
                    aree=tuple(str(area) for area in self._aree if numero in self._zone_di.get(area, ())),
                )
            )
        secondi = [grezzo[1] for grezzo in filo.stato_aree.values() if len(grezzo) > 1]
        stati_zona = [zona_stato for numero, zona_stato in filo.stato_zone.items() if numero not in self._zone_mute]
        adesso = {tipo for (_, tipo, _), stato in filo.guasti.items() if stato == _GUASTO_ADESSO}
        return Quadro(
            aree=tuple(aree),
            zone=tuple(zone),
            modello=self._modello or "Absoluta",
            firmware=self._firmware,
            guasti={
                "sabotaggio": bool(adesso & _SABOTAGGI) or any(stato & _SABOTATA for stato in stati_zona),
                "rete": bool(adesso & _SENZA_RETE),
                "batteria": bool(adesso & _BATTERIE) or any(stato & _SCARICA for stato in stati_zona),
                "guasto": bool(adesso)
                or any(secondo & _CON_GUASTI for secondo in secondi)
                or any(stato & _GUASTA for stato in stati_zona),
                "sirena": any(secondo & _SIRENA for secondo in secondi),
            },
        )

    # --- I comandi -----------------------------------------------------------------

    def _controlla(self, codice: str | None) -> None:
        """I comandi ITv2 non portano codice: comanda l'utente che è entrato.
        Un codice diverso dal suo, qui, è un codice sbagliato."""
        if codice is not None and str(codice).strip() != self._pin:
            raise ErroreCodice("il codice non è quello dell'utente collegato alla centrale")

    @staticmethod
    def _numero(ident: str, conosciuti: list[int], che: str) -> int:
        try:
            numero = int(ident)
        except (TypeError, ValueError):
            numero = 0
        if numero < 1 or (conosciuti and numero not in conosciuti):
            raise ErroreComando(f"{che} «{ident}» non c'è, o non è dell'utente collegato")
        return numero

    def _aperte(self, filo: _Sessione, area: int) -> list[str]:
        """Le zone aperte e non escluse di quell'area (di tutte, se di chi sono non si sa)."""
        sue = self._zone_di.get(area)
        return [
            str(numero)
            for numero in self._zone
            if numero not in self._zone_mute
            and (sue is None or numero in sue)
            and filo.stato_zone.get(numero, 0) & (_APERTA | _ESCLUSA) == _APERTA
        ]

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        self._controlla(codice)
        if modo not in _MODO:
            raise ErroreComando(f"quest'area non ha l'inserimento «{modo}»")

        async def cosa(filo: _Sessione) -> None:
            numero = self._numero(area, self._aree, "l'area")
            try:
                await filo.chiedi(_INSERISCI, variabile(numero) + bytes([_MODO[modo]]))
            except _Rifiuto as no:
                if no.errore or no.codice not in _NON_INSERISCE:
                    raise
                # Dice solo di no. Il perché si legge dallo stato, adesso.
                with contextlib.suppress(_Rifiuto, _Muta, _NonCapita):
                    await self._leggi_zone(filo)
                    await self._stato_aree(filo, [numero])
                aperte = self._aperte(filo, numero)
                grezzo = filo.stato_aree.get(numero, b"\x00")
                if aperte:
                    raise ZoneAperte(aperte) from no
                if not grezzo[0] & _INSERITA and grezzo[0] & _NON_PRONTA:
                    raise ZoneAperte() from no
                raise ErroreComando(
                    "la centrale non inserisce: qualcosa lo impedisce (manca la rete, batteria, sabotaggio, un guasto)"
                ) from no
            self._disinserita.pop(numero, None)
            self._sta_inserendo[numero] = time.monotonic() + TEMPO_PER_INSERIRE

        await self._fai(cosa)

    async def disinserisci(self, area: str, codice: str | None) -> None:
        self._controlla(codice)

        async def cosa(filo: _Sessione) -> None:
            numero = self._numero(area, self._aree, "l'area")
            await filo.chiedi(_DISINSERISCI, variabile(numero))
            filo.in_uscita.discard(numero)
            filo.in_ingresso.discard(numero)
            self._sta_inserendo.pop(numero, None)
            self._disinserita[numero] = time.monotonic() + TEMPO_PER_DISINSERIRE

        await self._fai(cosa)

    async def escludi(self, zona: str, esclusa: bool, codice: str | None) -> None:
        self._controlla(codice)

        async def cosa(filo: _Sessione) -> None:
            numero = self._numero(zona, self._zone, "la zona")
            await filo.chiedi(_ESCLUDI, b"\x00" + variabile(numero) + bytes([0x01 if esclusa else 0x00]))
            # La centrale lo fa davvero quando l'utente esce: si esce adesso.
            with contextlib.suppress(_Rifiuto, _Muta, _NonCapita, _Caduta):
                await filo.chiedi(_ESCI, b"\x00", tempo=TEMPO_USCITA)

        await self._fai(cosa)
        # Uscito l'utente la scheda chiude il filo: si rientra alla prossima richiesta.
        await self._stacca()
        self._pausa_fino_a = time.monotonic() + ATTESA_DOPO_L_USCITA
