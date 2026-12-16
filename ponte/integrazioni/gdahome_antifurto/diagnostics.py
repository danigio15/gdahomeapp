"""La diagnostica: il quadro della centrale, senza indirizzo né codici."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.core import HomeAssistant

from .const import CONF_CERTIFICATO, CONF_CODICE
from .coordinatore import AntifurtoConfigEntry
from .marche import MARCHE

# Tutto quello che porta a una centrale o a un account: i nomi comuni, i
# campi delle marche dal cloud, e ogni campo che una marca dichiara segreto o
# credenziale (un PIN del modulo, un codice dell'installatore) — cosi' una
# marca nuova non deve ricordarsi di aggiungerli qui.
DA_NASCONDERE = {
    CONF_CODICE,
    CONF_CERTIFICATO,
    "host",
    "utente",
    "password",
    "passphrase",
    "dominio",
    "id_centrale",
    "id_utente",
    "utente_centrale",
    "password_centrale",
} | {
    campo.chiave
    for marca in MARCHE.values()
    for campo in marca.CAMPI
    if campo.genere == "segreto" or campo.credenziale or campo.chiave.startswith("id_")
}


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
