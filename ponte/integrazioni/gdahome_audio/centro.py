"""Il centro: tiene il filo col processore, lo rilegge e gli porta i comandi.

Un compito solo, in sottofondo: se il filo è giù lo riapre (il programma di
progetto del costruttore lo chiude ogni volta che va in linea), ogni tanto
rilegge tutto, e fra una rilettura e l'altra legge gli strumenti — il segnale
di ogni ingresso e di ogni uscita — per i led del mixer.

Quello che cambia arriva alle entità per chiave: ognuna ascolta solo le sue,
così uno strumento che si muove non ridisegna tutto il resto.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable, Iterator
import contextlib
from dataclasses import dataclass
import logging
from time import monotonic
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryNotReady, HomeAssistantError

from . import elenchi
from .const import (
    CONF_CANALI,
    CONF_GRUPPI,
    CONF_INGRESSI,
    CONF_INTERVALLO,
    CONF_MODELLO,
    CONF_MODULI,
    CONF_SCENE,
    CONF_SELETTORI,
    CONF_STRUMENTI,
    DOMAIN,
    INTERVALLO,
    INTERVALLO_SE_AVVISA,
    RIPROVE,
    STRUMENTI,
)
from .modelli import MODELLI, Canale
from .processore import ErroreProcessore, NessunaRisposta, NonCollegato, Processore, Rifiutato
from .protocollo import (
    CHIEDI_SCENA,
    CHIEDI_SE_AVVISA,
    PORTA,
    Chiave,
    avvisami,
    chiedi_gruppo,
    chiedi_modulo,
    chiedi_muto,
    chiedi_muto_gruppo,
    chiedi_segnale,
    chiedi_volume,
    metti_gruppo,
    metti_modulo,
    metti_muto,
    metti_muto_gruppo,
    metti_volume,
    passi_di,
    richiama_scena,
)

_LOGGER = logging.getLogger(__name__)

type AudioConfigEntry = ConfigEntry[Centro]

# Quanti silenzi di fila prima di dire che il processore non c'è più.
_SILENZI = 3
_ATTESA_DEGLI_AVVISI = 1.5


@dataclass(frozen=True, slots=True)
class Modulo:
    """Un modulo del progetto, col suo nome, e dove tiene livello e muto."""

    nome: str
    livello: tuple[int, ...]
    muto: tuple[int, ...]


class Centro:
    def __init__(self, hass: HomeAssistant, entry: AudioConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        opzioni = entry.options
        self.modello = MODELLI[entry.data[CONF_MODELLO]]
        suoi = self.modello.canali()
        self.canali: tuple[Canale, ...] = suoi + elenchi.canali(opzioni.get(CONF_CANALI), suoi)
        # I moduli «a livello e muto»: Gain, uscite, Dante… tengono il livello
        # all'indice 1 e il muto al 2; gli ingressi al 3 e al 4.
        nomi_dei_moduli = elenchi.nomi(opzioni.get(CONF_MODULI))
        self.moduli: tuple[Modulo, ...] = tuple(Modulo(n, (1,), (2,)) for n in nomi_dei_moduli) + tuple(
            Modulo(n, (3,), (4,)) for n in elenchi.nomi(opzioni.get(CONF_INGRESSI)) if n not in nomi_dei_moduli
        )
        presi = {m.nome for m in self.moduli}
        self.selettori = tuple(s for s in elenchi.selettori(opzioni.get(CONF_SELETTORI)) if s.nome not in presi)
        # La sigla di ogni nome negli identificativi: una per nome, mai due uguali.
        self.sigle = {
            **elenchi.sigle(m.nome for m in self.moduli),
            **elenchi.sigle(s.nome for s in self.selettori),
        }
        self.gruppi = elenchi.numerati(opzioni.get(CONF_GRUPPI), 0x40)
        self.scene = elenchi.numerati(opzioni.get(CONF_SCENE), 0xFF)
        self.intervallo = float(opzioni.get(CONF_INTERVALLO, INTERVALLO))
        self.strumenti = float(opzioni.get(CONF_STRUMENTI, STRUMENTI))
        self.processore = Processore(entry.data[CONF_HOST], int(entry.data.get(CONF_PORT, PORTA)))
        # I livelli chiesti a un canale muto: il processore li ignora, quindi
        # si tengono da parte e si mandano appena il muto si toglie.
        self.in_attesa: dict[tuple[int, int], float] = {}
        # Se il processore avvisa da solo di quello che cambia.
        self.avvisa = False
        # I moduli che il processore non riconosce, e perché.
        self.rifiuti: dict[str, str] = {}
        self.ultimo_errore = ""
        # Gli identificativi delle entità di adesso: le altre si tolgono.
        self.identita: set[str] = set()
        self._ascoltano: dict[Chiave, list[Callable[[], None]]] = {}
        self._tutti: list[Callable[[], None]] = []
        self._posti_degli_strumenti: dict[int, int] = {}
        self._posti_muti: dict[int, int] = {}
        self._posti_vivi: set[int] = set()
        self._compito: asyncio.Task | None = None
        self.processore.ascolta(self._cambiata)
        self.processore.alla_caduta(self._dillo_a_tutti)

    # --- Chi ascolta -----------------------------------------------------------

    @property
    def collegato(self) -> bool:
        return self.processore.collegato

    @property
    def stato(self) -> dict[Chiave, Any]:
        return self.processore.stato

    def ascolta(self, chiavi: tuple[Chiave, ...], quando: Callable[[], None]) -> Callable[[], None]:
        """`quando()` a ogni cambio di una di quelle chiavi, e del collegamento."""
        for chiave in chiavi:
            self._ascoltano.setdefault(chiave, []).append(quando)
        self._tutti.append(quando)

        def basta() -> None:
            for chiave in chiavi:
                with contextlib.suppress(ValueError):
                    self._ascoltano.get(chiave, []).remove(quando)
            with contextlib.suppress(ValueError):
                self._tutti.remove(quando)

        return basta

    def leggi_lo_strumento(self, posto: int) -> Callable[[], None]:
        """Uno strumento di quel posto è in uso: da adesso lo si legge."""
        self._posti_degli_strumenti[posto] = self._posti_degli_strumenti.get(posto, 0) + 1

        def basta() -> None:
            rimasti = self._posti_degli_strumenti.get(posto, 0) - 1
            if rimasti > 0:
                self._posti_degli_strumenti[posto] = rimasti
            else:
                self._posti_degli_strumenti.pop(posto, None)

        return basta

    def _cambiata(self, chiave: Chiave) -> None:
        if chiave[0] == "volume":
            # Il livello è cambiato davvero: quello tenuto da parte non vale più.
            self.in_attesa.pop((chiave[1], chiave[2]), None)
        self._dillo(chiave)

    def _dillo(self, chiave: Chiave) -> None:
        for quando in list(self._ascoltano.get(chiave, ())):
            quando()

    def _dillo_a_tutti(self) -> None:
        for quando in list(self._tutti):
            quando()

    def ridillo(self) -> None:
        """Tutte le entità riscrivono il loro stato."""
        self._dillo_a_tutti()

    def _dimentica(self, chiave: Chiave) -> None:
        if self.stato.pop(chiave, None) is not None:
            self._dillo(chiave)

    # --- Le letture ------------------------------------------------------------

    def _domande(self) -> Iterator[tuple[str, Chiave, str]]:
        """Tutto quello che si chiede a ogni giro: frase, chiave, e di chi è."""
        for c in self.canali:
            yield chiedi_volume(c.posto, c.canale), ("volume", c.posto, c.canale), ""
            yield chiedi_muto(c.posto, c.canale), ("muto", c.posto, c.canale), ""
        for m in self.moduli:
            yield chiedi_modulo(m.nome, *m.livello), ("modulo", m.nome, m.livello), m.nome
            yield chiedi_modulo(m.nome, *m.muto), ("modulo", m.nome, m.muto), m.nome
        for s in self.selettori:
            yield chiedi_modulo(s.nome, 1), ("modulo", s.nome, (1,)), s.nome
        for g in self.gruppi:
            yield chiedi_gruppo(g.numero), ("gruppo", g.numero), ""
            yield chiedi_muto_gruppo(g.numero), ("muto_gruppo", g.numero), ""
        yield CHIEDI_SCENA, ("scena",), ""

    async def _tutto(self) -> None:
        """Rilegge tutto. Quello che non risponde resta senza valore; se non
        risponde più niente, è il processore che non c'è."""
        riuscite = 0
        silenzi = 0
        for frase, chiave, modulo in self._domande():
            try:
                await self.processore.chiedi(frase, chiave)
            except Rifiutato as err:
                silenzi = 0
                riuscite += 1
                self._dimentica(chiave)
                if modulo and self.rifiuti.get(modulo) != err.motivo:
                    self.rifiuti[modulo] = err.motivo
                    _LOGGER.warning("Il processore non riconosce «%s»: %s", modulo, err)
                continue
            except NessunaRisposta:
                self._dimentica(chiave)
                silenzi += 1
                if silenzi >= _SILENZI:
                    raise
                continue
            silenzi = 0
            riuscite += 1
            if modulo:
                self.rifiuti.pop(modulo, None)
        if not riuscite:
            raise NessunaRisposta("niente")

    async def _fatti_avvisare(self) -> None:
        """Se il processore sa avvisare di quello che cambia, glielo si chiede:
        così un cursore mosso altrove si vede subito. Se no si rilegge e basta."""
        self.avvisa = False
        try:
            if not await self.processore.chiedi(CHIEDI_SE_AVVISA, ("avvisi", ""), attesa=_ATTESA_DEGLI_AVVISI):
                return
            for frase, _chiave, _modulo in self._domande():
                if not await self.processore.chiedi(avvisami(frase), ("avvisi", frase), attesa=_ATTESA_DEGLI_AVVISI):
                    return
        except (NessunaRisposta, Rifiutato):
            return
        self.avvisa = True

    def _ogni(self) -> float:
        return max(self.intervallo, INTERVALLO_SE_AVVISA) if self.avvisa else self.intervallo

    async def _collega(self) -> None:
        await self.processore.apri()
        await self._tutto()
        await self._fatti_avvisare()
        self._posti_muti.clear()
        self._posti_vivi.clear()
        self.ultimo_errore = ""

    async def async_avvia(self) -> None:
        try:
            await self._collega()
        except ErroreProcessore as err:
            await self.processore.chiudi()
            raise ConfigEntryNotReady(
                translation_domain=DOMAIN,
                translation_key="non_risponde",
                translation_placeholders={"errore": str(err) or type(err).__name__},
            ) from err
        self._compito = self.entry.async_create_background_task(self.hass, self._giro(), f"{DOMAIN} {self.entry.title}")

    async def async_ferma(self) -> None:
        compito, self._compito = self._compito, None
        if compito is not None:
            compito.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await compito
        await self.processore.chiudi()

    async def async_rileggi(self) -> None:
        """Rilegge tutto adesso (dopo un preset, o quando lo si chiede)."""
        with contextlib.suppress(ErroreProcessore):
            await self._tutto()

    async def _strumenti(self) -> None:
        for posto in sorted(self._posti_degli_strumenti):
            if self._posti_muti.get(posto, 0) >= _SILENZI:
                continue
            try:
                await self.processore.chiedi(chiedi_segnale(posto), ("segnale", posto))
                self._posti_muti.pop(posto, None)
                self._posti_vivi.add(posto)
            except (NessunaRisposta, Rifiutato) as err:
                self._posti_muti[posto] = self._posti_muti.get(posto, 0) + 1
                self._dimentica(("segnale", posto))
                # Un posto che il segnale non l'ha mai detto non fa cadere
                # tutto: dopo un po' si smette di chiederglielo. Uno che lo
                # diceva e ha smesso vuol dire che il processore non parla più.
                if posto in self._posti_vivi and self._posti_muti[posto] >= _SILENZI:
                    raise NessunaRisposta("GL") from err

    async def _giro(self) -> None:
        prossima = monotonic() + self._ogni()
        cadute = 0
        while True:
            try:
                if not self.collegato:
                    self._dillo_a_tutti()
                    await asyncio.sleep(RIPROVE[min(cadute, len(RIPROVE) - 1)])
                    cadute += 1
                    await self._collega()
                    cadute = 0
                    prossima = monotonic() + self._ogni()
                    self._dillo_a_tutti()
                    continue
                legge_gli_strumenti = self.strumenti > 0 and bool(self._posti_degli_strumenti)
                if legge_gli_strumenti:
                    await self._strumenti()
                if monotonic() >= prossima:
                    await self._tutto()
                    prossima = monotonic() + self._ogni()
                await asyncio.sleep(self.strumenti if legge_gli_strumenti else 1.0)
            except ErroreProcessore as err:
                self.ultimo_errore = str(err) or type(err).__name__
                _LOGGER.debug("Il processore non risponde (%s): riprovo", self.ultimo_errore)
                await self.processore.chiudi()
                self._dillo_a_tutti()

    # --- I comandi -------------------------------------------------------------

    @contextlib.contextmanager
    def _comando(self) -> Iterator[None]:
        """I no del processore diventano errori di Home Assistant detti bene."""
        try:
            yield
        except Rifiutato as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key=f"rifiutato_{err.motivo}",
            ) from err
        except (NonCollegato, NessunaRisposta) as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="non_risponde",
                translation_placeholders={"errore": str(err) or type(err).__name__},
            ) from err

    def volume(self, canale: Canale) -> float | None:
        dove = (canale.posto, canale.canale)
        return self.in_attesa.get(dove, self.stato.get(("volume", *dove)))

    async def async_metti_volume(self, canale: Canale, db: float) -> None:
        dove = (canale.posto, canale.canale)
        chiave: Chiave = ("volume", *dove)
        with self._comando():
            await self.processore.manda(metti_volume(*dove, db))
            letto = await self.processore.chiedi(chiedi_volume(*dove), chiave)
        if passi_di(letto) != passi_di(db) and self.stato.get(("muto", *dove)):
            # Da muto il processore i livelli non li prende: si tiene da parte.
            self.in_attesa[dove] = float(db)
        else:
            self.in_attesa.pop(dove, None)
        self._dillo(chiave)

    async def async_metti_muto(self, canale: Canale, muto: bool) -> None:
        dove = (canale.posto, canale.canale)
        with self._comando():
            await self.processore.manda(metti_muto(*dove, muto))
            ora = await self.processore.chiedi(chiedi_muto(*dove), ("muto", *dove))
            if not ora and dove in self.in_attesa:
                db = self.in_attesa.pop(dove)
                await self.processore.manda(metti_volume(*dove, db))
                await self.processore.chiedi(chiedi_volume(*dove), ("volume", *dove))
        self._dillo(("volume", *dove))

    async def async_metti_modulo(self, nome: str, indici: tuple[int, ...], valore: str) -> None:
        with self._comando():
            await self.processore.ordina(metti_modulo(nome, indici, valore))
            await self.processore.chiedi(chiedi_modulo(nome, *indici), ("modulo", nome, indici))

    async def async_metti_gruppo(self, numero: int, db: float) -> None:
        with self._comando():
            await self.processore.manda(metti_gruppo(numero, db))
            await self.processore.chiedi(chiedi_gruppo(numero), ("gruppo", numero))

    async def async_metti_muto_gruppo(self, numero: int, muto: bool) -> None:
        with self._comando():
            await self.processore.manda(metti_muto_gruppo(numero, muto))
            await self.processore.chiedi(chiedi_muto_gruppo(numero), ("muto_gruppo", numero))

    async def async_richiama_scena(self, numero: int) -> None:
        with self._comando():
            await self.processore.manda(richiama_scena(numero))
            await self.processore.chiedi(CHIEDI_SCENA, ("scena",))
        # Un preset sposta mezzo processore: si rilegge tutto subito.
        self.in_attesa.clear()
        await self.async_rileggi()
        self._dillo_a_tutti()

    async def async_domanda(self, frase: str) -> str:
        with self._comando():
            return await self.processore.domanda(frase, attesa=_ATTESA_DEGLI_AVVISI)
