"""La diagnostica: che cosa dice il processore, senza il suo indirizzo."""

from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.const import CONF_HOST
from homeassistant.core import HomeAssistant

from .centro import AudioConfigEntry


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: AudioConfigEntry) -> dict[str, Any]:
    centro = entry.runtime_data
    return {
        "configurazione": async_redact_data(dict(entry.data), {CONF_HOST}),
        "opzioni": dict(entry.options),
        "modello": centro.modello.nome,
        "collegato": centro.collegato,
        "avvisa_da_solo": centro.avvisa,
        "ultimo_errore": centro.ultimo_errore,
        "moduli_non_riconosciuti": dict(centro.rifiuti),
        "livelli_in_attesa": {f"{posto:x},{canale:x}": db for (posto, canale), db in centro.in_attesa.items()},
        "stato": {" ".join(str(p) for p in chiave): valore for chiave, valore in sorted(centro.stato.items(), key=str)},
    }
