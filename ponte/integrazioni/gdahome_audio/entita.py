"""Quello che tutte le entità di un processore hanno in comune."""

from __future__ import annotations

import re

from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity import Entity

from .centro import Centro
from .const import DOMAIN
from .protocollo import Chiave


def sigla(nome: str) -> str:
    """Un nome di modulo, buono per stare in un identificativo."""
    return re.sub(r"[^a-z0-9]+", "_", nome.lower()).strip("_") or "x"


class EntitaAudio(Entity):
    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, centro: Centro, chiave: str, ascolta: tuple[Chiave, ...]) -> None:
        self.centro = centro
        self._ascolta = ascolta
        entry = centro.entry
        self._attr_unique_id = f"{entry.entry_id}_{chiave}"
        centro.identita.add(self._attr_unique_id)
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name=entry.title,
            manufacturer="Bose Professional",
            model=centro.modello.nome,
        )

    @property
    def available(self) -> bool:
        return self.centro.collegato and all(chiave in self.centro.stato for chiave in self._ascolta)

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(self.centro.ascolta(self._ascolta, self.async_write_ha_state))
