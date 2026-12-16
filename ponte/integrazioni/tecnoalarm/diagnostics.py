"""La diagnostica: anagrafica e stato grezzo, senza passphrase né codice."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.const import CONF_HOST
from homeassistant.core import HomeAssistant

from .const import CONF_CODICE, CONF_PASSPHRASE
from .coordinatore import TecnoalarmConfigEntry

DA_NASCONDERE = {CONF_PASSPHRASE, CONF_CODICE, CONF_HOST}


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: TecnoalarmConfigEntry) -> dict[str, Any]:
    coordinatore = entry.runtime_data
    dati = coordinatore.data
    return {
        "configurazione": async_redact_data(dict(entry.data), DA_NASCONDERE),
        "opzioni": dict(entry.options),
        "anagrafica": asdict(coordinatore.anagrafica),
        "ultimo_aggiornamento_riuscito": coordinatore.last_update_success,
        "ultimo_rifiuto": coordinatore.cliente.ultimo_rifiuto,
        "stato": None
        if dati is None
        else {
            "centrale": asdict(dati.centrale),
            "programmi": [asdict(prog) for prog in dati.gruppi.programmi],
            "telecomandi": list(dati.gruppi.telecomandi),
            "zone": [asdict(z) for z in dati.zone],
        },
    }
