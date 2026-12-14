"""Quante zone sono aperte, e quali: «cosa c'è di aperto» prima di uscire."""

from __future__ import annotations

from homeassistant.components.sensor import SensorEntity, SensorStateClass
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinatore import CoordinatoreTecnoalarm, TecnoalarmConfigEntry
from .entita import EntitaTecnoalarm

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: TecnoalarmConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    coordinatore = entry.runtime_data
    async_add_entities([SensoreZoneAperte(coordinatore), SensoreZoneEscluse(coordinatore)])


class SensoreZoneAperte(EntitaTecnoalarm, SensorEntity):
    _attr_translation_key = "zone_aperte"
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = "zone"

    def __init__(self, coordinatore: CoordinatoreTecnoalarm) -> None:
        super().__init__(coordinatore, "zone_aperte")

    def _aperte(self) -> list[str]:
        anagrafica = self.anagrafica
        return [anagrafica.nome_zona(i) for i, zona in enumerate(self.coordinator.data.zone) if zona.aperta]

    @property
    def native_value(self) -> int:
        return len(self._aperte())

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        return {"zone": self._aperte()}


class SensoreZoneEscluse(EntitaTecnoalarm, SensorEntity):
    _attr_translation_key = "zone_escluse_elenco"
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = "zone"
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinatore: CoordinatoreTecnoalarm) -> None:
        super().__init__(coordinatore, "zone_escluse_elenco")

    def _escluse(self) -> list[str]:
        anagrafica = self.anagrafica
        return [anagrafica.nome_zona(i) for i, zona in enumerate(self.coordinator.data.zone) if zona.esclusa]

    @property
    def native_value(self) -> int:
        return len(self._escluse())

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        return {"zone": self._escluse()}
