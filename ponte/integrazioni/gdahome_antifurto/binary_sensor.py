"""I sensori: uno per ogni zona, e quello che la centrale dice di sé.

Ogni zona (contatto, volumetrico, rilevatore di fumo...) è un `binary_sensor`
acceso quando è aperta, con la classe indovinata dal nome che le ha dato
l'installatore; se il nome non dice niente resta generica, e in Home Assistant
si cambia con «Mostra come». L'attributo `esclusa` è lo stesso delle zone
Tecnoalarm: la plancia lo legge già.
"""

from __future__ import annotations

from homeassistant.components.binary_sensor import BinarySensorDeviceClass, BinarySensorEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinatore import AntifurtoConfigEntry, CoordinatoreAntifurto
from .entita import EntitaAntifurto
from .modello import GUASTI, StatoArea, Zona
from .riconosci import classe_zona

PARALLEL_UPDATES = 0

_CLASSE_DEL_GUASTO = {
    "sabotaggio": BinarySensorDeviceClass.TAMPER,
    "rete": BinarySensorDeviceClass.POWER,
    "batteria": BinarySensorDeviceClass.BATTERY,
    "guasto": BinarySensorDeviceClass.PROBLEM,
    "sirena": BinarySensorDeviceClass.SOUND,
}


async def async_setup_entry(
    hass: HomeAssistant,
    entry: AntifurtoConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    coordinatore = entry.runtime_data
    quadro = coordinatore.data
    entita: list[BinarySensorEntity] = [SensoreCollegamento(coordinatore), SensoreAllarme(coordinatore)]
    entita.extend(SensoreGuasto(coordinatore, chiave) for chiave in GUASTI if chiave in quadro.guasti)
    entita.extend(SensoreZona(coordinatore, zona) for zona in quadro.zone)
    async_add_entities(entita)


class SensoreZona(EntitaAntifurto, BinarySensorEntity):
    def __init__(self, coordinatore: CoordinatoreAntifurto, zona: Zona) -> None:
        super().__init__(coordinatore, f"zona_{zona.numero}")
        self._id = zona.id
        self._numero = zona.numero
        self._attr_name = zona.nome or f"Zona {zona.numero}"
        self._attr_device_class = classe_zona(zona.nome) if zona.nome else None

    def _zona(self) -> Zona | None:
        return next((z for z in self.coordinator.data.zone if z.id == self._id), None)

    @property
    def available(self) -> bool:
        return super().available and self._zona() is not None

    @property
    def is_on(self) -> bool | None:
        zona = self._zona()
        return zona.aperta if zona else None

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        zona = self._zona()
        attributi: dict[str, object] = {"zona": self._numero}
        if zona is None:
            return attributi
        for nome in ("esclusa", "allarme", "sabotaggio"):
            valore = getattr(zona, nome)
            if valore is not None:
                attributi[nome] = valore
        return attributi


class SensoreAllarme(EntitaAntifurto, BinarySensorEntity):
    """Acceso quando un'area sta suonando."""

    _attr_translation_key = "allarme"
    _attr_device_class = BinarySensorDeviceClass.SAFETY

    def __init__(self, coordinatore: CoordinatoreAntifurto) -> None:
        super().__init__(coordinatore, "allarme")

    @property
    def is_on(self) -> bool:
        return any(a.stato is StatoArea.ALLARME for a in self.coordinator.data.aree)


class SensoreGuasto(EntitaAntifurto, BinarySensorEntity):
    def __init__(self, coordinatore: CoordinatoreAntifurto, chiave: str) -> None:
        super().__init__(coordinatore, chiave)
        self._chiave = chiave
        self._attr_translation_key = chiave
        self._attr_device_class = _CLASSE_DEL_GUASTO[chiave]

    @property
    def is_on(self) -> bool:
        acceso = bool(self.coordinator.data.guasti.get(self._chiave, False))
        # «Rete» è acceso quando la corrente c'è: la centrale dice quando manca.
        return not acceso if self._chiave == "rete" else acceso


class SensoreCollegamento(EntitaAntifurto, BinarySensorEntity):
    """Se Home Assistant riesce a parlare con la centrale. Sempre disponibile."""

    _attr_translation_key = "collegamento"
    _attr_device_class = BinarySensorDeviceClass.CONNECTIVITY
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinatore: CoordinatoreAntifurto) -> None:
        super().__init__(coordinatore, "collegamento")

    @property
    def available(self) -> bool:
        return True

    @property
    def is_on(self) -> bool:
        return self.coordinator.last_update_success
