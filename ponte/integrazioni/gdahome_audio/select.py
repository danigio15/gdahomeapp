"""I selettori di sorgente: quale ingresso passa."""

from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .centro import AudioConfigEntry, Centro
from .elenchi import Selettore
from .entita import EntitaAudio

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: AudioConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    centro = entry.runtime_data
    async_add_entities(SelettoreDiSorgente(centro, s) for s in centro.selettori)


class SelettoreDiSorgente(EntitaAudio, SelectEntity):
    _attr_icon = "mdi:import"

    def __init__(self, centro: Centro, selettore: Selettore) -> None:
        super().__init__(centro, f"modulo_{centro.sigle[selettore.nome]}_sorgente", (("modulo", selettore.nome, (1,)),))
        self._nome = selettore.nome
        self._attr_name = selettore.nome.lstrip("#").strip() or selettore.nome
        self._attr_options = list(selettore.voci)

    @property
    def current_option(self) -> str | None:
        detto = str(self.centro.stato.get(("modulo", self._nome, (1,)), "")).strip()
        if not detto.isdigit() or not 1 <= int(detto) <= len(self._attr_options):
            return None
        return self._attr_options[int(detto) - 1]

    async def async_select_option(self, option: str) -> None:
        await self.centro.async_metti_modulo(self._nome, (1,), str(self._attr_options.index(option) + 1))
