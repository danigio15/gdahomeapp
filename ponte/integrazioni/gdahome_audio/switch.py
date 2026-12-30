"""I muti: acceso vuol dire muto."""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .centro import AudioConfigEntry, Centro, Modulo
from .elenchi import Numerato
from .entita import EntitaAudio
from .modelli import Canale
from .protocollo import acceso_del_modulo

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: AudioConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    centro = entry.runtime_data
    entita: list[SwitchEntity] = [MutoDelCanale(centro, c) for c in centro.canali]
    entita.extend(MutoDelModulo(centro, m) for m in centro.moduli)
    entita.extend(MutoDelGruppo(centro, g) for g in centro.gruppi)
    async_add_entities(entita)


class _Muto(EntitaAudio, SwitchEntity):
    _attr_icon = "mdi:volume-off"

    async def _metti(self, muto: bool) -> None:
        raise NotImplementedError

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self._metti(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._metti(False)


class MutoDelCanale(_Muto):
    def __init__(self, centro: Centro, canale: Canale) -> None:
        super().__init__(centro, f"muto_{canale.chiave}", (("muto", canale.posto, canale.canale),))
        self._canale = canale
        if canale.genere == "altro":
            self._attr_translation_key = "muto"
            self._attr_translation_placeholders = {"nome": canale.nome}
        else:
            self._attr_translation_key = f"{canale.genere}_muto"
            self._attr_translation_placeholders = {"numero": str(canale.numero)}

    @property
    def is_on(self) -> bool | None:
        return self.centro.stato.get(("muto", self._canale.posto, self._canale.canale))

    async def _metti(self, muto: bool) -> None:
        await self.centro.async_metti_muto(self._canale, muto)


class MutoDelModulo(_Muto):
    def __init__(self, centro: Centro, modulo: Modulo) -> None:
        super().__init__(centro, f"modulo_{centro.sigle[modulo.nome]}_muto", (("modulo", modulo.nome, modulo.muto),))
        self._modulo = modulo
        self._attr_translation_key = "muto"
        self._attr_translation_placeholders = {"nome": modulo.nome.lstrip("#").strip() or modulo.nome}

    @property
    def is_on(self) -> bool | None:
        return acceso_del_modulo(self.centro.stato.get(("modulo", self._modulo.nome, self._modulo.muto), ""))

    async def _metti(self, muto: bool) -> None:
        await self.centro.async_metti_modulo(self._modulo.nome, self._modulo.muto, "O" if muto else "F")


class MutoDelGruppo(_Muto):
    def __init__(self, centro: Centro, gruppo: Numerato) -> None:
        super().__init__(centro, f"gruppo_{gruppo.numero}_muto", (("muto_gruppo", gruppo.numero),))
        self._numero = gruppo.numero
        if gruppo.nome:
            self._attr_translation_key = "muto"
            self._attr_translation_placeholders = {"nome": gruppo.nome}
        else:
            self._attr_translation_key = "gruppo_muto"
            self._attr_translation_placeholders = {"numero": str(gruppo.numero)}

    @property
    def is_on(self) -> bool | None:
        return self.centro.stato.get(("muto_gruppo", self._numero))

    async def _metti(self, muto: bool) -> None:
        await self.centro.async_metti_muto_gruppo(self._numero, muto)
