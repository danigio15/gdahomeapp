"""La configurazione: dove sta la centrale, la passphrase di rete e il codice.

La passphrase è quella che l'app myTecnoalarm chiede per collegarsi in locale
(la imposta l'installatore sulla scheda di rete della centrale). Il codice è un
codice utente della centrale: comanda i programmi che quel codice comanda
dalla tastiera. Col codice master si possono anche escludere le zone.
"""

from __future__ import annotations

from collections.abc import Mapping
import secrets
from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import callback
from homeassistant.helpers import selector
import voluptuous as vol

from . import protocollo as p
from .alarm_control_panel import modi_della_centrale
from .const import (
    CONF_APP_ID,
    CONF_CODICE,
    CONF_CODICE_RICHIESTO,
    CONF_ESCLUDI_APERTE,
    CONF_INTERVALLO,
    CONF_PASSPHRASE,
    CONF_PROGRAMMI_CASA,
    CONF_PROGRAMMI_FUORI,
    CONF_PROGRAMMI_NOTTE,
    CONF_TIENI_APERTA,
    DOMAIN,
    INTERVALLO_MASSIMO,
    INTERVALLO_MINIMO,
    INTERVALLO_PREDEFINITO,
)
from .coordinatore import TecnoalarmConfigEntry

_PASSWORD = selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD))
_PORTA = vol.All(vol.Coerce(int), vol.Range(min=1, max=65535))


def _schema_credenziali(predefiniti: Mapping[str, Any] | None = None) -> dict:
    predefiniti = predefiniti or {}
    return {
        vol.Required(CONF_PASSPHRASE, default=predefiniti.get(CONF_PASSPHRASE, vol.UNDEFINED)): _PASSWORD,
        vol.Required(CONF_CODICE): _PASSWORD,
    }


def _schema_indirizzo(predefiniti: Mapping[str, Any] | None = None) -> dict:
    predefiniti = predefiniti or {}
    return {
        vol.Required(CONF_HOST, default=predefiniti.get(CONF_HOST, vol.UNDEFINED)): str,
        vol.Required(CONF_PORT, default=predefiniti.get(CONF_PORT, p.PORTA_PREDEFINITA)): _PORTA,
    }


async def _prova(dati: Mapping[str, Any]) -> tuple[str | None, dict[str, str]]:
    """Si collega davvero. Torna (modello, errori per il modulo)."""
    codice = str(dati[CONF_CODICE]).strip()
    if not codice.isdigit() or not 4 <= len(codice) <= 6:
        return None, {CONF_CODICE: "codice_non_valido"}
    try:
        async with p.ClienteTecnoalarm(
            dati[CONF_HOST],
            dati[CONF_PASSPHRASE],
            codice,
            porta=dati[CONF_PORT],
            app_id=dati[CONF_APP_ID],
        ) as centrale:
            profilo = await centrale.profilo()
    except p.ErroreConnessione:
        return None, {"base": "cannot_connect"}
    except p.ErrorePassphrase:
        return None, {"base": "passphrase_sbagliata"}
    except p.ErroreCodice:
        return None, {CONF_CODICE: "codice_sbagliato"}
    except p.ErroreTecnoalarm:
        return None, {"base": "unknown"}
    return profilo.modello, {}


class TecnoalarmConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errori: dict[str, str] = {}
        if user_input is not None:
            dati = {**user_input, CONF_CODICE: str(user_input[CONF_CODICE]).strip()}
            dati[CONF_APP_ID] = secrets.randbelow(0xFFFE) + 1
            await self.async_set_unique_id(f"{dati[CONF_HOST]}:{dati[CONF_PORT]}")
            self._abort_if_unique_id_configured()
            modello, errori = await _prova(dati)
            if not errori:
                return self.async_create_entry(title=f"Tecnoalarm {modello}", data=dati)
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(
                vol.Schema({**_schema_indirizzo(), **_schema_credenziali()}), user_input
            ),
            errors=errori,
        )

    async def async_step_reauth(self, entry_data: Mapping[str, Any]) -> ConfigFlowResult:
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        entry = self._get_reauth_entry()
        errori: dict[str, str] = {}
        if user_input is not None:
            dati = {**entry.data, **user_input, CONF_CODICE: str(user_input[CONF_CODICE]).strip()}
            _, errori = await _prova(dati)
            if not errori:
                return self.async_update_reload_and_abort(entry, data=dati)
        return self.async_show_form(
            step_id="reauth_confirm",
            data_schema=vol.Schema(_schema_credenziali()),
            description_placeholders={"host": entry.data[CONF_HOST]},
            errors=errori,
        )

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        entry = self._get_reconfigure_entry()
        errori: dict[str, str] = {}
        if user_input is not None:
            dati = {**entry.data, **user_input}
            await self.async_set_unique_id(f"{dati[CONF_HOST]}:{dati[CONF_PORT]}")
            if self.unique_id != entry.unique_id:
                self._abort_if_unique_id_configured()
            _, errori = await _prova(dati)
            if not errori:
                return self.async_update_reload_and_abort(entry, data=dati, unique_id=self.unique_id)
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=vol.Schema(_schema_indirizzo(entry.data)),
            errors=errori,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: TecnoalarmConfigEntry) -> OptionsFlow:
        return OpzioniTecnoalarm()


class OpzioniTecnoalarm(OptionsFlow):
    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(data={**user_input, CONF_INTERVALLO: int(user_input[CONF_INTERVALLO])})

        entry: TecnoalarmConfigEntry = self.config_entry
        opzioni = entry.options
        coordinatore = getattr(entry, "runtime_data", None)
        schema: dict = {
            vol.Required(
                CONF_INTERVALLO, default=opzioni.get(CONF_INTERVALLO, INTERVALLO_PREDEFINITO)
            ): selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=INTERVALLO_MINIMO,
                    max=INTERVALLO_MASSIMO,
                    step=1,
                    unit_of_measurement="s",
                    mode=selector.NumberSelectorMode.BOX,
                )
            ),
            vol.Required(CONF_TIENI_APERTA, default=opzioni.get(CONF_TIENI_APERTA, False)): bool,
        }
        if coordinatore is not None and hasattr(coordinatore, "anagrafica"):
            anagrafica = coordinatore.anagrafica
            scelte = [
                selector.SelectOptionDict(value=str(i), label=anagrafica.nome_programma(i))
                for i in anagrafica.programmi_permessi
            ]
            modi = modi_della_centrale(coordinatore)
            for chiave, modo in (
                (CONF_PROGRAMMI_FUORI, "fuori"),
                (CONF_PROGRAMMI_CASA, "casa"),
                (CONF_PROGRAMMI_NOTTE, "notte"),
            ):
                schema[vol.Optional(chiave, default=[str(i) for i in modi[modo]])] = selector.SelectSelector(
                    selector.SelectSelectorConfig(options=scelte, multiple=True, mode=selector.SelectSelectorMode.LIST)
                )
        schema[vol.Required(CONF_ESCLUDI_APERTE, default=opzioni.get(CONF_ESCLUDI_APERTE, False))] = bool
        schema[vol.Required(CONF_CODICE_RICHIESTO, default=opzioni.get(CONF_CODICE_RICHIESTO, False))] = bool
        return self.async_show_form(step_id="init", data_schema=vol.Schema(schema))
