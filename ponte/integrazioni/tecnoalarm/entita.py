"""Quello che tutte le entità della centrale hanno in comune."""

from __future__ import annotations

from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN, PRODUTTORE
from .coordinatore import CoordinatoreTecnoalarm


class EntitaTecnoalarm(CoordinatorEntity[CoordinatoreTecnoalarm]):
    _attr_has_entity_name = True

    def __init__(self, coordinatore: CoordinatoreTecnoalarm, chiave: str) -> None:
        super().__init__(coordinatore)
        entry = coordinatore.config_entry
        anagrafica = coordinatore.anagrafica
        self._attr_unique_id = f"{entry.entry_id}_{chiave}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name=f"Tecnoalarm {anagrafica.modello}",
            manufacturer=PRODUTTORE,
            model=anagrafica.modello,
            sw_version=coordinatore.data.centrale.firmware if coordinatore.data else None,
        )

    @property
    def anagrafica(self):
        return self.coordinator.anagrafica
