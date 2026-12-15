"""I sensori: uno per ogni zona, e lo stato della centrale.

Ogni zona (rilevatore, contatto, sensore di fumo...) è un binary_sensor acceso
quando è aperta. Le zone senza nome — quelle che l'installatore non ha mai
programmato — ci sono ma partono disabilitate: si accendono dal registro delle
entità se servono.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntity,
    BinarySensorEntityDescription,
)
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinatore import CoordinatoreTecnoalarm, Dati, TecnoalarmConfigEntry
from .entita import EntitaTecnoalarm
from .riconosci import classe_zona

PARALLEL_UPDATES = 0


@dataclass(frozen=True, kw_only=True)
class DescrizioneSensoreCentrale(BinarySensorEntityDescription):
    acceso: Callable[[Dati], bool]


def _g(dati: Dati, *nomi: str) -> bool:
    return any(dati.centrale.generale.get(nome, False) for nome in nomi)


SENSORI_CENTRALE: tuple[DescrizioneSensoreCentrale, ...] = (
    DescrizioneSensoreCentrale(
        key="allarme",
        translation_key="allarme",
        device_class=BinarySensorDeviceClass.SAFETY,
        acceso=lambda d: _g(d, "alarm", "program_alarm") or any(prog.allarme for prog in d.gruppi.programmi),
    ),
    DescrizioneSensoreCentrale(
        key="sabotaggio",
        translation_key="sabotaggio",
        device_class=BinarySensorDeviceClass.TAMPER,
        acceso=lambda d: _g(d, "tamper_active", "tamper_alarm"),
    ),
    DescrizioneSensoreCentrale(
        key="rete",
        translation_key="rete",
        device_class=BinarySensorDeviceClass.POWER,
        acceso=lambda d: not _g(d, "power_alarm"),
    ),
    DescrizioneSensoreCentrale(
        key="batteria",
        translation_key="batteria",
        device_class=BinarySensorDeviceClass.BATTERY,
        acceso=lambda d: _g(d, "battery_alarm"),
    ),
    DescrizioneSensoreCentrale(
        key="guasto",
        translation_key="guasto",
        device_class=BinarySensorDeviceClass.PROBLEM,
        acceso=lambda d: _g(d, "fault", "failure_active", "failure_alarm"),
    ),
    DescrizioneSensoreCentrale(
        key="anomalia",
        translation_key="anomalia",
        device_class=BinarySensorDeviceClass.PROBLEM,
        acceso=lambda d: _g(d, "anomaly_active", "anomaly_alarm"),
    ),
    DescrizioneSensoreCentrale(
        key="rapina",
        translation_key="rapina",
        device_class=BinarySensorDeviceClass.SAFETY,
        acceso=lambda d: _g(d, "robbery_active", "robbery_alarm"),
    ),
    DescrizioneSensoreCentrale(
        key="panico",
        translation_key="panico",
        device_class=BinarySensorDeviceClass.SAFETY,
        acceso=lambda d: _g(d, "panic"),
    ),
    DescrizioneSensoreCentrale(
        key="mascheramento",
        translation_key="mascheramento",
        device_class=BinarySensorDeviceClass.TAMPER,
        acceso=lambda d: _g(d, "mask_active", "mask_alarm"),
    ),
    DescrizioneSensoreCentrale(
        key="sirena_interna",
        translation_key="sirena_interna",
        device_class=BinarySensorDeviceClass.SOUND,
        acceso=lambda d: _g(d, "internal_siren"),
    ),
    DescrizioneSensoreCentrale(
        key="sirena_esterna",
        translation_key="sirena_esterna",
        device_class=BinarySensorDeviceClass.SOUND,
        acceso=lambda d: _g(d, "external_siren"),
    ),
    DescrizioneSensoreCentrale(
        key="manutenzione",
        translation_key="manutenzione",
        entity_category=EntityCategory.DIAGNOSTIC,
        acceso=lambda d: _g(d, "maintenance"),
    ),
    DescrizioneSensoreCentrale(
        key="zone_escluse",
        translation_key="zone_escluse",
        entity_category=EntityCategory.DIAGNOSTIC,
        acceso=lambda d: _g(d, "zones_isolated") or any(z.esclusa for z in d.zone),
    ),
    DescrizioneSensoreCentrale(
        key="memoria_allarme",
        translation_key="memoria_allarme",
        entity_category=EntityCategory.DIAGNOSTIC,
        acceso=lambda d: _g(d, "generic_memory") or any(prog.memoria_allarme for prog in d.gruppi.programmi),
    ),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: TecnoalarmConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    coordinatore = entry.runtime_data
    entita: list[BinarySensorEntity] = [SensoreCollegamento(coordinatore)]
    entita.extend(SensoreCentrale(coordinatore, descrizione) for descrizione in SENSORI_CENTRALE)
    entita.extend(SensoreZona(coordinatore, i) for i in range(coordinatore.anagrafica.max_zone))
    async_add_entities(entita)


class SensoreZona(EntitaTecnoalarm, BinarySensorEntity):
    def __init__(self, coordinatore: CoordinatoreTecnoalarm, indice: int) -> None:
        super().__init__(coordinatore, f"zona_{indice}")
        self._indice = indice
        nome = coordinatore.anagrafica.nomi_zone[indice]
        self._attr_name = coordinatore.anagrafica.nome_zona(indice)
        self._attr_device_class = classe_zona(nome) if nome else None
        self._attr_entity_registry_enabled_default = bool(nome)

    @property
    def available(self) -> bool:
        return super().available and self._indice < len(self.coordinator.data.zone)

    @property
    def is_on(self) -> bool:
        return self.coordinator.data.zone[self._indice].aperta

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        zona = self.coordinator.data.zone[self._indice]
        return {"zona": self._indice + 1, "esclusa": zona.esclusa}


class SensoreCentrale(EntitaTecnoalarm, BinarySensorEntity):
    entity_description: DescrizioneSensoreCentrale

    def __init__(self, coordinatore: CoordinatoreTecnoalarm, descrizione: DescrizioneSensoreCentrale) -> None:
        super().__init__(coordinatore, descrizione.key)
        self.entity_description = descrizione

    @property
    def is_on(self) -> bool:
        return self.entity_description.acceso(self.coordinator.data)


class SensoreCollegamento(EntitaTecnoalarm, BinarySensorEntity):
    """Se Home Assistant riesce a parlare con la centrale. Sempre disponibile."""

    _attr_translation_key = "collegamento"
    _attr_device_class = BinarySensorDeviceClass.CONNECTIVITY
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinatore: CoordinatoreTecnoalarm) -> None:
        super().__init__(coordinatore, "collegamento")

    @property
    def available(self) -> bool:
        return True

    @property
    def is_on(self) -> bool:
        return self.coordinator.last_update_success
