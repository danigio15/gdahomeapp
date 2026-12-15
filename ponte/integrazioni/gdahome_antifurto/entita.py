"""Quello che tutte le entità di una centrale hanno in comune."""

from __future__ import annotations

from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinatore import CoordinatoreAntifurto


class EntitaAntifurto(CoordinatorEntity[CoordinatoreAntifurto]):
    _attr_has_entity_name = True

    def __init__(self, coordinatore: CoordinatoreAntifurto, chiave: str) -> None:
        super().__init__(coordinatore)
        entry = coordinatore.config_entry
        quadro = coordinatore.data
        self._attr_unique_id = f"{entry.entry_id}_{chiave}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name=entry.title,
            manufacturer=type(coordinatore.marca).NOME,
            model=(quadro.modello if quadro else None) or None,
            sw_version=(quadro.firmware if quadro else None) or None,
        )
