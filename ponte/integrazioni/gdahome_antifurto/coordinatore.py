"""Il coordinatore: letture e comandi in fila, e i no della centrale detti bene.

Letture e comandi passano tutti dallo stesso lucchetto: molte centrali reggono
una richiesta alla volta. Dopo un comando si rilegge subito, senza aspettare il
giro.

Quando la centrale dice di no a un inserimento, il no arriva a Home Assistant
con una chiave e i suoi pezzi (`zone_aperte` con i nomi delle zone,
`codice_sbagliato`, `comando_rifiutato`, `centrale_irraggiungibile`): la
plancia li legge e li ridice nella lingua di chi guarda, e per le zone aperte
propone il passo dopo. Sono le stesse chiavi dell'integrazione Tecnoalarm.
"""

from __future__ import annotations

import asyncio
from datetime import timedelta
import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed, HomeAssistantError, ServiceValidationError
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import CONF_INTERVALLO, CONF_MARCA, DOMAIN, INTERVALLO_IN_TRANSIZIONE
from .marche import MARCHE
from .modello import (
    Area,
    ErroreAccesso,
    ErroreCentrale,
    ErroreCodice,
    ErroreComando,
    Marca,
    Quadro,
    StatoArea,
    ZoneAperte,
)

_LOGGER = logging.getLogger(__name__)

type AntifurtoConfigEntry = ConfigEntry[CoordinatoreAntifurto]


class CoordinatoreAntifurto(DataUpdateCoordinator[Quadro]):
    config_entry: AntifurtoConfigEntry
    marca: Marca

    def __init__(self, hass: HomeAssistant, entry: AntifurtoConfigEntry) -> None:
        classe = MARCHE[entry.data[CONF_MARCA]]
        self._intervallo = timedelta(seconds=entry.options.get(CONF_INTERVALLO, classe.INTERVALLO))
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=f"{DOMAIN} {classe.CHIAVE} {entry.title}",
            update_interval=self._intervallo,
        )
        self.marca = classe(entry.data, async_get_clientsession(hass))
        self._lucchetto = asyncio.Lock()

    async def async_chiudi(self) -> None:
        async with self._lucchetto:
            try:
                await self.marca.chiudi()
            except ErroreCentrale:
                _LOGGER.debug("La centrale non ha risposto alla chiusura")

    # --- Le letture ------------------------------------------------------------

    async def _async_setup(self) -> None:
        try:
            async with self._lucchetto:
                await self.marca.apri()
        except ErroreAccesso as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except ErroreCentrale as err:
            raise UpdateFailed(f"Non riesco a collegarmi alla centrale: {err}") from err

    async def _async_update_data(self) -> Quadro:
        try:
            async with self._lucchetto:
                quadro = await self.marca.leggi()
        except ErroreAccesso as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except ErroreCentrale as err:
            raise UpdateFailed(str(err) or type(err).__name__) from err
        self._regola_intervallo(quadro)
        return quadro

    def _regola_intervallo(self, quadro: Quadro) -> None:
        """Più spesso mentre si esce o sta per suonare, poi di nuovo calmi."""
        in_transizione = any(a.stato in (StatoArea.IN_USCITA, StatoArea.IN_INGRESSO) for a in quadro.aree)
        self.update_interval = (
            min(self._intervallo, timedelta(seconds=INTERVALLO_IN_TRANSIZIONE)) if in_transizione else self._intervallo
        )

    # --- I comandi -------------------------------------------------------------

    def _nomi(self, zone) -> str:
        return ", ".join(z.nome or f"Zona {z.numero}" for z in zone)

    async def _comanda(self, cosa, nome: str, aree: tuple[str, ...]) -> None:
        """Esegue e rilegge. I no diventano errori di Home Assistant con chiave e pezzi."""
        esclude = type(self.marca).ESCLUDE_ZONE
        try:
            async with self._lucchetto:
                await cosa()
                quadro = await self.marca.leggi()
        except ZoneAperte as err:
            prima = self.data
            aperte = prima.aperte(aree) if err.zone is None else tuple(z for z in prima.zone if z.id in set(err.zone))
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="zone_aperte" if esclude else "zone_aperte_e_basta",
                translation_placeholders={"programma": nome, "zone": self._nomi(aperte) or "?"},
            ) from err
        except ErroreCodice as err:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="codice_sbagliato") from err
        except ErroreComando as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="comando_rifiutato",
                translation_placeholders={"errore": str(err)},
            ) from err
        except ErroreCentrale as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="centrale_irraggiungibile",
                translation_placeholders={"errore": str(err) or type(err).__name__},
            ) from err
        self._regola_intervallo(quadro)
        self.async_set_updated_data(quadro)

    async def async_inserisci(
        self, aree: list[Area], modo: str, codice: str | None, *, escludi_aperte: bool, nome: str
    ) -> None:
        """Inserisce quelle aree in quel modo. Con `escludi_aperte`, prima
        esclude le zone che in questo momento sono aperte."""
        ids = tuple(a.id for a in aree)

        async def cosa() -> None:
            if escludi_aperte:
                for zona in self.data.aperte(ids):
                    await self.marca.escludi(zona.id, True, codice)
            for area in aree:
                await self.marca.inserisci(area.id, modo, codice)

        await self._comanda(cosa, nome, ids)

    async def async_disinserisci(self, aree: list[Area], codice: str | None, *, nome: str) -> None:
        async def cosa() -> None:
            for area in aree:
                await self.marca.disinserisci(area.id, codice)

        await self._comanda(cosa, nome, tuple(a.id for a in aree))
