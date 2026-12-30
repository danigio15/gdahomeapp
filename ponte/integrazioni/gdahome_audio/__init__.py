"""GdAHome Audio: i processori audio ControlSpace EX in Home Assistant.

Per gli EX-440C, EX-1280C ed EX-1280: un cursore, un muto e uno strumento per
ogni ingresso e ogni uscita, senza sapere niente del progetto caricato nel
processore; e, scrivendone i nomi nelle opzioni, i moduli del progetto (Gain,
selettori), i gruppi e i preset. Si parla col processore in rete di casa,
sulla porta dei comandi (10055), come fa un sistema di controllo.

Sono le entità che il mixer del pannello a muro di GdAHome sa già usare:
`number` per i cursori, `switch` per i muti, `sensor` per i led, `button` per
i preset.
"""

from __future__ import annotations

import re

from homeassistant.const import EVENT_HOMEASSISTANT_STOP, Platform
from homeassistant.core import Event, HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.typing import ConfigType
import voluptuous as vol

from .centro import AudioConfigEntry, Centro
from .const import DOMAIN, SERVIZIO_MANDA

PIATTAFORME = [Platform.BUTTON, Platform.NUMBER, Platform.SELECT, Platform.SENSOR, Platform.SWITCH]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

# Le frasi che si possono mandare a mano: quelle che leggono e regolano
# l'audio. Quelle che cambiano la rete del processore o lo riavviano no.
_FRASI_PERMESSE = re.compile(r"^(SA|GA|MA|SS|GS|SG|GG|SH|SN|GN|SV|GV|SI|SM|GM|GL|SRC|GRC)(?![A-Za-z])")

_SCHEMA_MANDA = vol.Schema(
    {
        vol.Required("comando"): vol.All(cv.string, vol.Length(min=2, max=200)),
        vol.Optional("voce"): cv.string,
    }
)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    async def manda(call: ServiceCall) -> ServiceResponse:
        """Una frase del protocollo, scritta a mano, e quello che risponde."""
        frase = call.data["comando"].strip()
        if not _FRASI_PERMESSE.match(frase) or "\r" in frase or "\n" in frase:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="frase_non_permessa")
        voci = [
            v
            for v in hass.config_entries.async_loaded_entries(DOMAIN)
            if call.data.get("voce") in (None, v.entry_id, v.title)
        ]
        if len(voci) != 1:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="quale_processore")
        centro: Centro = voci[0].runtime_data
        return {"risposta": await centro.async_domanda(frase)}

    hass.services.async_register(
        DOMAIN, SERVIZIO_MANDA, manda, schema=_SCHEMA_MANDA, supports_response=SupportsResponse.OPTIONAL
    )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: AudioConfigEntry) -> bool:
    centro = Centro(hass, entry)
    await centro.async_avvia()
    entry.runtime_data = centro
    entry.async_on_unload(entry.add_update_listener(_opzioni_cambiate))

    async def alla_chiusura(_evento: Event) -> None:
        await centro.async_ferma()

    entry.async_on_unload(hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, alla_chiusura))
    await hass.config_entries.async_forward_entry_setups(entry, PIATTAFORME)
    # Un modulo tolto dalle opzioni non deve lasciare qui le sue entità.
    registro = er.async_get(hass)
    for voce in er.async_entries_for_config_entry(registro, entry.entry_id):
        if voce.unique_id not in centro.identita:
            registro.async_remove(voce.entity_id)
    # Adesso che ci sono tutte, ogni cursore sa dire qual è il suo muto e
    # qual è il suo strumento.
    centro.ridillo()
    return True


async def async_unload_entry(hass: HomeAssistant, entry: AudioConfigEntry) -> bool:
    scaricata = await hass.config_entries.async_unload_platforms(entry, PIATTAFORME)
    if scaricata:
        await entry.runtime_data.async_ferma()
    return scaricata


async def _opzioni_cambiate(hass: HomeAssistant, entry: AudioConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)
