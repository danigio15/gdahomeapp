"""«Rileggi la centrale»: dopo che l'installatore ha cambiato nomi o zone."""

from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import protocollo as p
from .const import DOMAIN
from .coordinatore import CoordinatoreTecnoalarm, TecnoalarmConfigEntry
from .entita import EntitaTecnoalarm

PARALLEL_UPDATES = 1


async def async_setup_entry(
    hass: HomeAssistant,
    entry: TecnoalarmConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    async_add_entities([TastoRileggi(entry.runtime_data)])


class TastoRileggi(EntitaTecnoalarm, ButtonEntity):
    _attr_translation_key = "rileggi"
    _attr_entity_category = EntityCategory.CONFIG

    def __init__(self, coordinatore: CoordinatoreTecnoalarm) -> None:
        super().__init__(coordinatore, "rileggi")

    async def async_press(self) -> None:
        try:
            await self.coordinator.async_rileggi_anagrafica()
        except p.ErroreTecnoalarm as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="centrale_irraggiungibile",
                translation_placeholders={"errore": str(err)},
            ) from err
        # I nomi nuovi entrano nelle entità solo ricaricando.
        self.hass.config_entries.async_schedule_reload(self.coordinator.config_entry.entry_id)
