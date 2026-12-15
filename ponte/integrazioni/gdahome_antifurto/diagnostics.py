"""La diagnostica: il quadro della centrale, senza indirizzo né codici."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.core import HomeAssistant

from .const import CONF_CERTIFICATO, CONF_CODICE
from .coordinatore import AntifurtoConfigEntry

DA_NASCONDERE = {CONF_CODICE, CONF_CERTIFICATO, "host", "utente", "password", "passphrase"}


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: AntifurtoConfigEntry) -> dict[str, Any]:
    coordinatore = entry.runtime_data
    quadro = coordinatore.data
    return {
        "configurazione": async_redact_data(dict(entry.data), DA_NASCONDERE),
        "opzioni": dict(entry.options),
        "come": type(coordinatore.marca).COME,
        "ultimo_aggiornamento_riuscito": coordinatore.last_update_success,
        "quadro": None if quadro is None else {**asdict(quadro), "guasti": dict(quadro.guasti)},
    }
