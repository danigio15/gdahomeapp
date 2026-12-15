"""Tecnoalarm: la centrale d'allarme in Home Assistant, in rete locale.

Un pannello d'allarme per ogni programma e uno per tutta la centrale, un
sensore per ogni zona, lo stato della centrale (sabotaggio, rete, batteria,
sirene...), i telecomandi e, col codice master, l'esclusione delle zone.
"""

from __future__ import annotations

from homeassistant.const import Platform
from homeassistant.core import HomeAssistant

from .coordinatore import CoordinatoreTecnoalarm, TecnoalarmConfigEntry, archivio

PIATTAFORME = [
    Platform.ALARM_CONTROL_PANEL,
    Platform.BINARY_SENSOR,
    Platform.BUTTON,
    Platform.SENSOR,
    Platform.SWITCH,
]


async def async_setup_entry(hass: HomeAssistant, entry: TecnoalarmConfigEntry) -> bool:
    coordinatore = CoordinatoreTecnoalarm(hass, entry)
    await coordinatore.async_config_entry_first_refresh()
    entry.runtime_data = coordinatore
    entry.async_on_unload(entry.add_update_listener(_opzioni_cambiate))
    await hass.config_entries.async_forward_entry_setups(entry, PIATTAFORME)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: TecnoalarmConfigEntry) -> bool:
    scaricata = await hass.config_entries.async_unload_platforms(entry, PIATTAFORME)
    if scaricata:
        await entry.runtime_data.async_chiudi()
    return scaricata


async def async_remove_entry(hass: HomeAssistant, entry: TecnoalarmConfigEntry) -> None:
    """Via la centrale, via anche i nomi tenuti in `.storage`."""
    await archivio(hass, entry.entry_id).async_remove()


async def _opzioni_cambiate(hass: HomeAssistant, entry: TecnoalarmConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)
