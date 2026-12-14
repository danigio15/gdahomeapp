"""Gli interruttori: i telecomandi (le uscite comandabili della centrale) e,
col codice master, l'esclusione delle zone."""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import protocollo as p
from .coordinatore import CoordinatoreTecnoalarm, TecnoalarmConfigEntry
from .entita import EntitaTecnoalarm

PARALLEL_UPDATES = 1


async def async_setup_entry(
    hass: HomeAssistant,
    entry: TecnoalarmConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    coordinatore = entry.runtime_data
    anagrafica = coordinatore.anagrafica
    entita: list[SwitchEntity] = []
    if anagrafica.telecomandi_permessi is not False:
        entita.extend(InterruttoreTelecomando(coordinatore, i) for i in range(anagrafica.max_telecomandi))
    if anagrafica.master:
        entita.extend(InterruttoreEsclusione(coordinatore, i) for i in range(anagrafica.max_zone))
    async_add_entities(entita)


class InterruttoreTelecomando(EntitaTecnoalarm, SwitchEntity):
    def __init__(self, coordinatore: CoordinatoreTecnoalarm, indice: int) -> None:
        super().__init__(coordinatore, f"telecomando_{indice}")
        self._indice = indice
        self._attr_name = coordinatore.anagrafica.nome_telecomando(indice)
        self._attr_entity_registry_enabled_default = bool(coordinatore.anagrafica.nomi_telecomandi[indice])

    @property
    def available(self) -> bool:
        return super().available and self._indice < len(self.coordinator.data.gruppi.telecomandi)

    @property
    def is_on(self) -> bool:
        return self.coordinator.data.gruppi.telecomandi[self._indice]

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self._metti(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._metti(False)

    async def _metti(self, acceso: bool) -> None:
        async def comando(centrale: p.ClienteTecnoalarm) -> None:
            await centrale.telecomando(self._indice, acceso)

        await self.coordinator.async_comanda(comando)


class InterruttoreEsclusione(EntitaTecnoalarm, SwitchEntity):
    """Acceso = zona esclusa: la centrale non la guarda finché non si reinclude."""

    _attr_translation_key = "esclusione"
    _attr_entity_category = EntityCategory.CONFIG
    _attr_entity_registry_enabled_default = False

    def __init__(self, coordinatore: CoordinatoreTecnoalarm, indice: int) -> None:
        super().__init__(coordinatore, f"esclusione_{indice}")
        self._indice = indice
        self._attr_translation_placeholders = {"zona": coordinatore.anagrafica.nome_zona(indice)}

    @property
    def available(self) -> bool:
        return super().available and self._indice < len(self.coordinator.data.zone)

    @property
    def is_on(self) -> bool:
        return self.coordinator.data.zone[self._indice].esclusa

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self._metti(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._metti(False)

    async def _metti(self, esclusa: bool) -> None:
        async def comando(centrale: p.ClienteTecnoalarm) -> None:
            await centrale.escludi_zona(self._indice, esclusa)

        await self.coordinator.async_comanda(comando)
