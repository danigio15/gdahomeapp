"""Il coordinatore: un filo solo con la centrale, letture e comandi in fila.

Molte centrali accettano un solo client TCP alla volta: mentre Home Assistant è
collegato, l'app myTecnoalarm in locale aspetta. Per questo, salvo che si
chieda il contrario nelle opzioni, ci si collega, si legge tutto e si chiude a
ogni giro. Letture e comandi passano tutti dallo stesso lucchetto.

I nomi (programmi, zone, telecomandi) costano una richiesta ciascuno, e una
TP440 ha 440 zone: si leggono una volta e si tengono in memoria in
`.storage`. Il tasto «Rileggi la centrale» li legge di nuovo.

Una lettura andata male (la centrale occupata con l'app o con la tastiera,
un pacchetto perso) si riprova subito una volta; se non va, le entità tengono
gli ultimi stati e si riprova dopo pochi secondi. Diventano «non disponibili»
solo quando la centrale tace da più di un intervallo e venti secondi.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from dataclasses import asdict, dataclass, fields
from datetime import timedelta
import logging
import time
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed, HomeAssistantError
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from . import protocollo as p
from .const import (
    ATTESA_NUOVO_TENTATIVO,
    CONF_APP_ID,
    CONF_CODICE,
    CONF_INTERVALLO,
    CONF_PASSPHRASE,
    CONF_TIENI_APERTA,
    DOMAIN,
    INTERVALLO_DOPO_ERRORE,
    INTERVALLO_IN_TRANSIZIONE,
    INTERVALLO_PREDEFINITO,
    TOLLERANZA_ERRORI,
)

_LOGGER = logging.getLogger(__name__)

VERSIONE_ARCHIVIO = 1


@dataclass(slots=True)
class Anagrafica:
    """Quello che della centrale non cambia da un giro all'altro."""

    modello_id: int
    modello: str
    max_programmi: int
    max_telecomandi: int
    max_zone: int
    master: bool
    programmi_permessi: list[int]
    telecomandi_permessi: bool | None
    nomi_programmi: list[str]
    nomi_zone: list[str]
    nomi_telecomandi: list[str]

    @classmethod
    def da_dict(cls, dati: dict[str, Any]) -> Anagrafica:
        return cls(**{campo.name: dati[campo.name] for campo in fields(cls)})

    def nome_programma(self, indice: int) -> str:
        return self.nomi_programmi[indice] or f"Programma {indice + 1}"

    def nome_zona(self, indice: int) -> str:
        return self.nomi_zone[indice] or f"Zona {indice + 1}"

    def nome_telecomando(self, indice: int) -> str:
        return self.nomi_telecomandi[indice] or f"Telecomando {indice + 1}"


@dataclass(frozen=True, slots=True)
class Dati:
    gruppi: p.StatoGruppi
    zone: list[p.StatoZona]
    centrale: p.StatoCentrale


type TecnoalarmConfigEntry = ConfigEntry[CoordinatoreTecnoalarm]


def archivio(hass: HomeAssistant, entry_id: str) -> Store[dict[str, Any]]:
    """Dove si tengono i nomi letti dalla centrale."""
    return Store(hass, VERSIONE_ARCHIVIO, f"{DOMAIN}.{entry_id}")


class CoordinatoreTecnoalarm(DataUpdateCoordinator[Dati]):
    config_entry: TecnoalarmConfigEntry
    anagrafica: Anagrafica

    def __init__(self, hass: HomeAssistant, entry: TecnoalarmConfigEntry) -> None:
        self._intervallo = timedelta(seconds=entry.options.get(CONF_INTERVALLO, INTERVALLO_PREDEFINITO))
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=f"{DOMAIN} {entry.data[CONF_HOST]}",
            update_interval=self._intervallo,
        )
        self.cliente = p.ClienteTecnoalarm(
            entry.data[CONF_HOST],
            entry.data[CONF_PASSPHRASE],
            entry.data[CONF_CODICE],
            porta=entry.data[CONF_PORT],
            app_id=entry.data[CONF_APP_ID],
        )
        self._tieni_aperta: bool = entry.options.get(CONF_TIENI_APERTA, False)
        self._lucchetto = asyncio.Lock()
        self._archivio = archivio(hass, entry.entry_id)
        # Per la diagnostica e per la tolleranza agli errori.
        self.ultima_lettura_riuscita: float | None = None
        self.durata_ultima_lettura: float | None = None
        self.letture_fallite_di_fila = 0
        self.letture_fallite_totali = 0
        self.letture_riuscite_totali = 0
        self.ultimo_errore: str | None = None
        # L'intervallo in uso quando l'ultima lettura è andata bene: mentre un
        # programma esce si legge ogni 3 secondi e si tollera di meno.
        self._intervallo_buono = self._intervallo

    # --- Il filo ---------------------------------------------------------

    @asynccontextmanager
    async def _sessione(self) -> AsyncIterator[p.ClienteTecnoalarm]:
        async with self._lucchetto:
            if not self.cliente.collegato:
                await self.cliente.connetti()
            try:
                yield self.cliente
            except BaseException:
                await self.cliente.chiudi()
                raise
            if not self._tieni_aperta:
                await self.cliente.chiudi()

    @property
    def tieni_aperta(self) -> bool:
        return self._tieni_aperta

    async def async_chiudi(self) -> None:
        async with self._lucchetto:
            await self.cliente.chiudi()

    # --- L'anagrafica ----------------------------------------------------

    async def _async_setup(self) -> None:
        salvata = await self._archivio.async_load()
        if salvata:
            try:
                self.anagrafica = Anagrafica.da_dict(salvata)
                return
            except (KeyError, TypeError):
                _LOGGER.debug("Anagrafica salvata illeggibile: la rileggo dalla centrale")
        try:
            await self.async_rileggi_anagrafica()
        except p.ErroreCodice as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except p.ErroreTecnoalarm as err:
            raise UpdateFailed(f"Non riesco a leggere la centrale: {err}") from err

    async def async_rileggi_anagrafica(self) -> None:
        async with self._sessione() as centrale:
            profilo = await centrale.profilo()
            permessi = await centrale.permessi()
            nomi_programmi = [await centrale.nome("programma", i) for i in range(profilo.max_programmi)]
            nomi_telecomandi = [await centrale.nome("telecomando", i) for i in range(profilo.max_telecomandi)]
            nomi_zone = [await centrale.nome("zona", i) for i in range(profilo.max_zone)]
            master = centrale.master
        self.anagrafica = Anagrafica(
            modello_id=profilo.modello_id,
            modello=profilo.modello,
            max_programmi=profilo.max_programmi,
            max_telecomandi=profilo.max_telecomandi,
            max_zone=profilo.max_zone,
            master=master,
            programmi_permessi=sorted(permessi.programmi),
            telecomandi_permessi=permessi.telecomandi,
            nomi_programmi=nomi_programmi,
            nomi_zone=nomi_zone,
            nomi_telecomandi=nomi_telecomandi,
        )
        await self._archivio.async_save(asdict(self.anagrafica))

    # --- Le letture --------------------------------------------------------

    @staticmethod
    async def _leggi(centrale: p.ClienteTecnoalarm) -> Dati:
        return Dati(
            gruppi=await centrale.stato_gruppi(),
            zone=await centrale.stati_zone(),
            centrale=await centrale.stato_centrale(),
        )

    async def _leggi_una_volta(self) -> Dati:
        async with self._sessione() as centrale:
            return await self._leggi(centrale)

    async def _async_update_data(self) -> Dati:
        inizio = time.monotonic()
        try:
            try:
                dati = await self._leggi_una_volta()
            except (p.ErroreConnessione, p.ErrorePassphrase) as err:
                # Una connessione tenuta aperta può essere caduta in silenzio;
                # una nuova può trovare la centrale ancora occupata con l'app
                # o la tastiera (e allora non risponde nemmeno all'ora). Se ne
                # apre un'altra, una volta, dopo un attimo.
                _LOGGER.debug("Lettura non riuscita (%s): riprovo", err)
                if not self._tieni_aperta:
                    await asyncio.sleep(ATTESA_NUOVO_TENTATIVO)
                dati = await self._leggi_una_volta()
        except p.ErroreCodice as err:
            self._lettura_fallita(err)
            raise ConfigEntryAuthFailed(str(err)) from err
        except p.ErroreTecnoalarm as err:
            self._lettura_fallita(err)
            if self._tollera(time.monotonic()):
                _LOGGER.debug("Centrale che non risponde (%s): tengo gli ultimi stati e riprovo fra poco", err)
                self.update_interval = timedelta(seconds=INTERVALLO_DOPO_ERRORE)
                return self.data
            raise UpdateFailed(str(err)) from err
        adesso = time.monotonic()
        self.durata_ultima_lettura = round(adesso - inizio, 3)
        self.ultima_lettura_riuscita = adesso
        self.letture_fallite_di_fila = 0
        self.letture_riuscite_totali += 1
        self._regola_intervallo(dati)
        self._intervallo_buono = self.update_interval or self._intervallo
        return dati

    def _lettura_fallita(self, err: Exception) -> None:
        self.letture_fallite_di_fila += 1
        self.letture_fallite_totali += 1
        self.ultimo_errore = str(err)

    def _tollera(self, adesso: float) -> bool:
        """Si tengono gli ultimi stati se l'ultima lettura buona è recente."""
        if self.data is None or self.ultima_lettura_riuscita is None or not self.last_update_success:
            return False
        soglia = self._intervallo_buono.total_seconds() + TOLLERANZA_ERRORI
        return adesso - self.ultima_lettura_riuscita < soglia

    def _regola_intervallo(self, dati: Dati) -> None:
        """Più spesso mentre si esce o c'è un preallarme, poi di nuovo calmi."""
        in_transizione = any(prog.stato in p.IN_USCITA or prog.preallarme for prog in dati.gruppi.programmi)
        self.update_interval = (
            min(self._intervallo, timedelta(seconds=INTERVALLO_IN_TRANSIZIONE)) if in_transizione else self._intervallo
        )

    # --- I comandi ---------------------------------------------------------

    async def async_comanda(self, comando: Callable[[p.ClienteTecnoalarm], Awaitable[Any]]) -> Any:
        """Esegue un comando e rilegge subito lo stato, nella stessa sessione."""
        try:
            async with self._sessione() as centrale:
                risultato = await comando(centrale)
                dati = await self._leggi(centrale)
        except p.ZoneAperte as err:
            zone = ", ".join(self.anagrafica.nome_zona(z) for z in err.zone if z < self.anagrafica.max_zone)
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="zone_aperte",
                translation_placeholders={
                    "programma": self.anagrafica.nome_programma(err.programma),
                    "zone": zone,
                },
            ) from err
        except p.ComandoRifiutato as err:
            if err.cosa == "programma":
                nome = self.anagrafica.nome_programma(err.bersaglio)
            elif err.cosa == "zona":
                nome = self.anagrafica.nome_zona(err.bersaglio)
            else:
                nome = self.anagrafica.nome_telecomando(err.bersaglio)
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="comando_rifiutato",
                translation_placeholders={"errore": err.testo(nome)},
            ) from err
        except p.ErroreComando as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="comando_rifiutato",
                translation_placeholders={"errore": str(err)},
            ) from err
        except p.ErroreTecnoalarm as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="centrale_irraggiungibile",
                translation_placeholders={"errore": str(err)},
            ) from err
        self.ultima_lettura_riuscita = time.monotonic()
        self.letture_fallite_di_fila = 0
        self._regola_intervallo(dati)
        self._intervallo_buono = self.update_interval or self._intervallo
        self.async_set_updated_data(dati)
        return risultato
