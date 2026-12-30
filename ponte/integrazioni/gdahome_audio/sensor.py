"""Gli strumenti: il segnale di ogni ingresso e di ogni uscita, e il preset attivo.

Il segnale è quello che il processore dice con `GL`: in dBFS per gli ingressi
e per tutto quello che è digitale (da -60 a 0), in dBu per le uscite
analogiche (da -35 a +25). Lo si legge ogni secondo (si cambia nelle opzioni):
è quello che muove i led del mixer del pannello a muro. Gli attributi `min` e
`max` dicono la scala, e il mixer la legge da lì.

Uno strumento che si muove ogni secondo riempie lo storico di Home Assistant:
conviene escludere questi sensori dal `recorder`.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .centro import AudioConfigEntry, Centro
from .entita import EntitaAudio
from .modelli import Canale, scala_del_segnale, segnale_di

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: AudioConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    centro = entry.runtime_data
    entita: list[SensorEntity] = [ScenaAttiva(centro)]
    if centro.strumenti > 0:
        entita.extend(SegnaleDelCanale(centro, c) for c in centro.canali)
    async_add_entities(entita)


class SegnaleDelCanale(EntitaAudio, SensorEntity):
    _attr_icon = "mdi:signal-variant"
    _attr_suggested_display_precision = 1

    def __init__(self, centro: Centro, canale: Canale) -> None:
        super().__init__(centro, f"segnale_{canale.chiave}", (("segnale", canale.posto),))
        self._canale = canale
        unita, minimo, massimo = scala_del_segnale(canale.posto)
        self._attr_native_unit_of_measurement = unita
        self._attr_extra_state_attributes: dict[str, Any] = {"min": minimo, "max": massimo}
        if canale.genere == "altro":
            self._attr_translation_key = "segnale"
            self._attr_translation_placeholders = {"nome": canale.nome}
        else:
            self._attr_translation_key = f"{canale.genere}_segnale"
            self._attr_translation_placeholders = {"numero": str(canale.numero)}

    def _passi(self) -> int | None:
        valori = self.centro.stato.get(("segnale", self._canale.posto)) or ()
        return valori[self._canale.canale - 1] if len(valori) >= self._canale.canale else None

    @property
    def available(self) -> bool:
        return super().available and self._passi() is not None

    @property
    def native_value(self) -> float | None:
        passi = self._passi()
        return None if passi is None else segnale_di(self._canale.posto, passi)

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(self.centro.leggi_lo_strumento(self._canale.posto))


class ScenaAttiva(EntitaAudio, SensorEntity):
    """L'ultimo preset richiamato: col nome scritto nelle opzioni, se c'è."""

    _attr_translation_key = "preset_attivo"
    _attr_icon = "mdi:playlist-check"

    def __init__(self, centro: Centro) -> None:
        super().__init__(centro, "scena_attiva", (("scena",),))

    @property
    def native_value(self) -> str | None:
        numero = self.centro.stato.get(("scena",))
        if not numero:
            return None
        nome = next((s.nome for s in self.centro.scene if s.numero == numero), "")
        return nome or str(numero)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"numero": self.centro.stato.get(("scena",))}
