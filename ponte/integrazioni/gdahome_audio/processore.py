"""Il filo col processore: una connessione sola, una frase alla volta.

Il processore fa da servente sulla porta 10055 e parla quando gli pare: le
risposte alle domande e gli avvisi di quello che cambia arrivano sullo stesso
filo e sono scritti uguali. Quindi qui c'è un solo modo di ascoltare: ogni
riga che arriva aggiorna `stato`, e chi ha fatto una domanda aspetta che
arrivi la riga con la sua chiave.

Una frase alla volta, perché il sì e il no dei moduli non dicono a quale
comando rispondono: è l'ordine che lo dice.

Niente Home Assistant qui dentro: si prova contro un processore finto.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable
import contextlib
import logging
from typing import Any

from .protocollo import FINE, PORTA, RIFIUTI, Chiave, Spezzatore, leggi

_LOGGER = logging.getLogger(__name__)

ATTESA = 3.0

_MAI = object()
# Chi aspetta «la prima cosa che arriva», qualunque sia.
QUALSIASI: Chiave = ("qualsiasi",)


class ErroreProcessore(Exception):
    """Qualunque cosa sia andata storta col processore."""


class NonCollegato(ErroreProcessore):
    """Il filo non c'è: indirizzo, porta, rete, o l'ha chiuso lui."""


class NessunaRisposta(ErroreProcessore):
    """La frase è partita, la risposta non è arrivata in tempo."""


class Rifiutato(ErroreProcessore):
    """Ha capito e ha detto di no (`NAK`)."""

    def __init__(self, codice: str) -> None:
        self.codice = codice
        self.motivo = RIFIUTI.get(codice, "errore")
        super().__init__(f"{self.motivo} ({codice})")


class Processore:
    def __init__(self, host: str, porta: int = PORTA, *, attesa: float | None = None) -> None:
        self.host = host
        self.porta = porta
        self.attesa = attesa or ATTESA
        # Tutto quello che il processore ha detto di sé, per chiave.
        self.stato: dict[Chiave, Any] = {}
        self._scrive: asyncio.StreamWriter | None = None
        self._legge: asyncio.Task | None = None
        self._fila = asyncio.Lock()
        # Chi sta aspettando: la chiave attesa (o `None` per il sì) e dove dirlo.
        self._aspetta: tuple[Chiave | None, asyncio.Future] | None = None
        self._ascoltano: list[Callable[[Chiave], None]] = []
        self._alla_caduta: list[Callable[[], None]] = []

    @property
    def collegato(self) -> bool:
        return self._scrive is not None

    def ascolta(self, quando: Callable[[Chiave], None]) -> Callable[[], None]:
        """`quando(chiave)` ogni volta che un valore cambia."""
        self._ascoltano.append(quando)
        return lambda: self._ascoltano.remove(quando) if quando in self._ascoltano else None

    def alla_caduta(self, quando: Callable[[], None]) -> None:
        self._alla_caduta.append(quando)

    # --- Il filo ---------------------------------------------------------------

    async def apri(self) -> None:
        await self.chiudi()
        try:
            async with asyncio.timeout(self.attesa):
                legge, scrive = await asyncio.open_connection(self.host, self.porta)
        except (OSError, TimeoutError) as err:
            raise NonCollegato(str(err) or type(err).__name__) from err
        self._scrive = scrive
        self._legge = asyncio.create_task(self._ascolta_il_filo(legge, scrive))

    async def chiudi(self) -> None:
        compito, self._legge = self._legge, None
        scrive = self._scrive
        self._cade(avvisa=False)
        if compito is not None and compito is not asyncio.current_task():
            compito.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await compito
        if scrive is not None:
            scrive.close()
            with contextlib.suppress(OSError, TimeoutError):
                async with asyncio.timeout(1):
                    await scrive.wait_closed()

    def _cade(self, *, avvisa: bool = True) -> None:
        era_su = self._scrive is not None
        self._scrive = None
        if self._aspetta is not None and not self._aspetta[1].done():
            self._aspetta[1].set_exception(NonCollegato("il processore ha chiuso il collegamento"))
        if era_su and avvisa:
            for quando in list(self._alla_caduta):
                quando()

    async def _ascolta_il_filo(self, legge: asyncio.StreamReader, scrive: asyncio.StreamWriter) -> None:
        spezzatore = Spezzatore()
        try:
            while arrivati := await legge.read(4096):
                for pezzo in spezzatore.dai(arrivati):
                    self._arriva(pezzo.genere, pezzo.testo)
        except OSError as err:
            _LOGGER.debug("Il filo col processore è caduto: %s", err)
        finally:
            # Solo se il filo è ancora questo: una riapertura ne ha già uno nuovo.
            if self._scrive is scrive:
                self._cade()
                scrive.close()

    def _arriva(self, genere: str, testo: str) -> None:
        aspetta = self._aspetta
        if genere == "ack":
            if aspetta is not None and aspetta[0] in (None, QUALSIASI) and not aspetta[1].done():
                aspetta[1].set_result("ACK" if aspetta[0] == QUALSIASI else True)
            return
        if genere == "nak":
            if aspetta is not None and not aspetta[1].done():
                aspetta[1].set_exception(Rifiutato(testo))
            return
        if aspetta is not None and aspetta[0] == QUALSIASI and not aspetta[1].done():
            aspetta[1].set_result(testo)
        letta = leggi(testo)
        if letta is None:
            _LOGGER.debug("Riga che non conosco: %r", testo)
            return
        chiave, valore = letta
        if chiave[0] != "avvisi":
            cambiata = self.stato.get(chiave, _MAI) != valore
            self.stato[chiave] = valore
            if cambiata:
                for quando in list(self._ascoltano):
                    quando(chiave)
        if aspetta is not None and aspetta[0] == chiave and not aspetta[1].done():
            aspetta[1].set_result(valore)

    # --- Le frasi --------------------------------------------------------------

    def _scrivi(self, frase: str) -> None:
        if self._scrive is None:
            raise NonCollegato("il processore non è collegato")
        self._scrive.write(frase.encode("ascii", "replace") + FINE)

    async def _scambia(self, frase: str, chiave: Chiave | None, attesa: float | None) -> Any:
        async with self._fila:
            futuro: asyncio.Future = asyncio.get_running_loop().create_future()
            self._aspetta = (chiave, futuro)
            try:
                self._scrivi(frase)
                async with asyncio.timeout(attesa or self.attesa):
                    return await futuro
            except TimeoutError as err:
                raise NessunaRisposta(frase.split(" ", 1)[0]) from err
            except OSError as err:
                self._cade()
                raise NonCollegato(str(err) or type(err).__name__) from err
            finally:
                self._aspetta = None

    async def chiedi(self, frase: str, chiave: Chiave, *, attesa: float | None = None) -> Any:
        """Una domanda: torna quello che il processore risponde per quella chiave."""
        return await self._scambia(frase, chiave, attesa)

    async def ordina(self, frase: str, *, attesa: float | None = None) -> None:
        """Un comando a un modulo: aspetta il sì, e il no diventa `Rifiutato`."""
        await self._scambia(frase, None, attesa)

    async def domanda(self, frase: str, *, attesa: float | None = None) -> str:
        """Una frase qualsiasi: torna la prima cosa che il processore dice dopo
        (una riga, o «ACK»), o niente se non dice niente."""
        try:
            return str(await self._scambia(frase, QUALSIASI, attesa))
        except NessunaRisposta:
            return ""

    async def manda(self, frase: str) -> None:
        """Un comando del dispositivo o del sistema: non risponde niente."""
        async with self._fila:
            try:
                self._scrivi(frase)
                if self._scrive is not None:
                    await self._scrive.drain()
            except OSError as err:
                self._cade()
                raise NonCollegato(str(err) or type(err).__name__) from err
