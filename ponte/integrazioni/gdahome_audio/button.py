"""I preset: un tasto per ogni «Parameter Set» scritto nelle opzioni."""

from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .centro import AudioConfigEntry, Centro
from .elenchi import Numerato
from .entita import EntitaAudio

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: AudioConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    centro = entry.runtime_data
    async_add_entities(TastoDellaScena(centro, s) for s in centro.scene)


class TastoDellaScena(EntitaAudio, ButtonEntity):
    _attr_icon = "mdi:playlist-play"

    def __init__(self, centro: Centro, scena: Numerato) -> None:
        super().__init__(centro, f"scena_{scena.numero}", ())
        self._numero = scena.numero
        if scena.nome:
            self._attr_name = scena.nome
        else:
            self._attr_translation_key = "preset"
            self._attr_translation_placeholders = {"numero": str(scena.numero)}

    async def async_press(self) -> None:
        await self.centro.async_richiama_scena(self._numero)
