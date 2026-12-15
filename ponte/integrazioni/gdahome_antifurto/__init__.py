"""GdAHome Antifurto: le centrali d'allarme in Home Assistant, una per marca.

Un pannello d'allarme per tutta la centrale (e uno per ogni area, quando ce
n'è più d'una), un sensore per ogni zona, lo stato della centrale. La marca si
sceglie nella procedura guidata; quello che cambia da una all'altra sta in
`marche/`, tutto il resto è comune.
"""

from __future__ import annotations

from homeassistant.const import Platform
from homeassistant.core import HomeAssistant

from .coordinatore import AntifurtoConfigEntry, CoordinatoreAntifurto

PIATTAFORME = [Platform.ALARM_CONTROL_PANEL, Platform.BINARY_SENSOR]


async def async_setup_entry(hass: HomeAssistant, entry: AntifurtoConfigEntry) -> bool:
    coordinatore = CoordinatoreAntifurto(hass, entry)
    await coordinatore.async_config_entry_first_refresh()
    entry.runtime_data = coordinatore
    entry.async_on_unload(entry.add_update_listener(_opzioni_cambiate))
    await hass.config_entries.async_forward_entry_setups(entry, PIATTAFORME)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: AntifurtoConfigEntry) -> bool:
    scaricata = await hass.config_entries.async_unload_platforms(entry, PIATTAFORME)
    if scaricata:
        await entry.runtime_data.async_chiudi()
    return scaricata


async def _opzioni_cambiate(hass: HomeAssistant, entry: AntifurtoConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)
