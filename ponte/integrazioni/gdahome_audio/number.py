"""I cursori: il livello di ogni ingresso, di ogni uscita, dei moduli e dei gruppi.

In dB, mezzo dB a passo. I canali «per posto» vanno da -60 a +12; i moduli e
i gruppi scendono fino a -60,5, che per il processore è «chiuso».

Ogni cursore di un canale dice nei suoi attributi qual è il suo muto e qual è
il suo strumento: così il mixer del pannello a muro, scelto il cursore, trova
da solo gli altri due.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.number import NumberEntity, NumberMode
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .centro import AudioConfigEntry, Centro, Modulo
from .const import DOMAIN
from .elenchi import Numerato
from .entita import EntitaAudio
from .modelli import Canale
from .protocollo import CHIUSO, VOLUME_MASSIMO, VOLUME_MINIMO, livello_del_modulo, numero_in_chiaro

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: AudioConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    centro = entry.runtime_data
    entita: list[NumberEntity] = [VolumeDelCanale(centro, c) for c in centro.canali]
    entita.extend(LivelloDelModulo(centro, m) for m in centro.moduli)
    entita.extend(LivelloDelGruppo(centro, g) for g in centro.gruppi)
    async_add_entities(entita)


class _Cursore(EntitaAudio, NumberEntity):
    _attr_native_unit_of_measurement = "dB"
    _attr_native_step = 0.5
    _attr_native_max_value = VOLUME_MASSIMO
    _attr_native_min_value = CHIUSO
    _attr_mode = NumberMode.SLIDER
    _attr_icon = "mdi:tune-vertical"


class VolumeDelCanale(_Cursore):
    _attr_native_min_value = VOLUME_MINIMO

    def __init__(self, centro: Centro, canale: Canale) -> None:
        super().__init__(centro, f"volume_{canale.chiave}", (("volume", canale.posto, canale.canale),))
        self._canale = canale
        if canale.genere == "altro":
            self._attr_name = canale.nome
        else:
            self._attr_translation_key = canale.genere
            self._attr_translation_placeholders = {"numero": str(canale.numero)}

    @property
    def native_value(self) -> float | None:
        return self.centro.volume(self._canale)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        registro = er.async_get(self.hass)
        voce = self.centro.entry.entry_id
        dove = (self._canale.posto, self._canale.canale)
        return {
            "in_attesa": dove in self.centro.in_attesa,
            "entita_del_muto": registro.async_get_entity_id("switch", DOMAIN, f"{voce}_muto_{self._canale.chiave}"),
            "entita_del_segnale": registro.async_get_entity_id(
                "sensor", DOMAIN, f"{voce}_segnale_{self._canale.chiave}"
            ),
        }

    async def async_set_native_value(self, value: float) -> None:
        await self.centro.async_metti_volume(self._canale, value)


class LivelloDelModulo(_Cursore):
    def __init__(self, centro: Centro, modulo: Modulo) -> None:
        super().__init__(
            centro, f"modulo_{centro.sigle[modulo.nome]}_livello", (("modulo", modulo.nome, modulo.livello),)
        )
        self._modulo = modulo
        self._attr_name = modulo.nome.lstrip("#").strip() or modulo.nome

    @property
    def native_value(self) -> float | None:
        return livello_del_modulo(self.centro.stato.get(("modulo", self._modulo.nome, self._modulo.livello)))

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        registro = er.async_get(self.hass)
        voce = self.centro.entry.entry_id
        return {
            "entita_del_muto": registro.async_get_entity_id(
                "switch", DOMAIN, f"{voce}_modulo_{self.centro.sigle[self._modulo.nome]}_muto"
            ),
        }

    async def async_set_native_value(self, value: float) -> None:
        await self.centro.async_metti_modulo(self._modulo.nome, self._modulo.livello, numero_in_chiaro(value))


class LivelloDelGruppo(_Cursore):
    def __init__(self, centro: Centro, gruppo: Numerato) -> None:
        super().__init__(centro, f"gruppo_{gruppo.numero}_livello", (("gruppo", gruppo.numero),))
        self._numero = gruppo.numero
        if gruppo.nome:
            self._attr_name = gruppo.nome
        else:
            self._attr_translation_key = "gruppo"
            self._attr_translation_placeholders = {"numero": str(gruppo.numero)}

    @property
    def native_value(self) -> float | None:
        return self.centro.stato.get(("gruppo", self._numero))

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        registro = er.async_get(self.hass)
        voce = self.centro.entry.entry_id
        return {
            "entita_del_muto": registro.async_get_entity_id("switch", DOMAIN, f"{voce}_gruppo_{self._numero}_muto"),
        }

    async def async_set_native_value(self, value: float) -> None:
        await self.centro.async_metti_gruppo(self._numero, value)
