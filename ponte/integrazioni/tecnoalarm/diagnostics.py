"""La diagnostica: anagrafica e stato grezzo, senza passphrase né codice."""

from __future__ import annotations

from dataclasses import asdict
import time
from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.const import CONF_HOST
from homeassistant.core import HomeAssistant

from .const import CONF_CODICE, CONF_PASSPHRASE
from .coordinatore import TecnoalarmConfigEntry

DA_NASCONDERE = {CONF_PASSPHRASE, CONF_CODICE, CONF_HOST}


def _senza_indirizzo(testo: str | None, host: str | None) -> str | None:
    """L'errore senza l'indirizzo della centrale, come nella configurazione."""
    if not testo or not host:
        return testo
    return testo.replace(str(host), "**REDACTED**")


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: TecnoalarmConfigEntry) -> dict[str, Any]:
    coordinatore = entry.runtime_data
    dati = coordinatore.data
    return {
        "configurazione": async_redact_data(dict(entry.data), DA_NASCONDERE),
        "opzioni": dict(entry.options),
        "anagrafica": asdict(coordinatore.anagrafica),
        "ultimo_aggiornamento_riuscito": coordinatore.last_update_success,
        "ultimo_rifiuto": coordinatore.cliente.ultimo_rifiuto,
        "letture": {
            "intervallo_attuale_s": coordinatore.update_interval.total_seconds()
            if coordinatore.update_interval
            else None,
            "connessione_tenuta_aperta": coordinatore.tieni_aperta,
            "durata_ultima_lettura_s": coordinatore.durata_ultima_lettura,
            "secondi_dall_ultima_lettura_riuscita": None
            if coordinatore.ultima_lettura_riuscita is None
            else round(time.monotonic() - coordinatore.ultima_lettura_riuscita, 1),
            "riuscite": coordinatore.letture_riuscite_totali,
            "fallite": coordinatore.letture_fallite_totali,
            "fallite_di_fila": coordinatore.letture_fallite_di_fila,
            "ultimo_errore": _senza_indirizzo(coordinatore.ultimo_errore, entry.data.get(CONF_HOST)),
        },
        "stato": None
        if dati is None
        else {
            "centrale": asdict(dati.centrale),
            "programmi": [asdict(prog) for prog in dati.gruppi.programmi],
            "telecomandi": list(dati.gruppi.telecomandi),
            "zone": [asdict(z) for z in dati.zone],
        },
    }
