"""La configurazione: l'indirizzo del processore e che modello è.

Prima di creare la voce ci si collega davvero e gli si fa una domanda: se non
risponde lo si dice subito, con la differenza fra «non c'è nessuno a
quell'indirizzo» e «c'è qualcuno ma non parla questo linguaggio».

Nelle opzioni si scrive quello che del progetto non si può leggere da fuori:
i nomi dei moduli, i gruppi, i preset.
"""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import callback
from homeassistant.helpers import selector
import voluptuous as vol

from .centro import AudioConfigEntry
from .const import (
    CONF_CANALI,
    CONF_GRUPPI,
    CONF_INGRESSI,
    CONF_INTERVALLO,
    CONF_MODELLO,
    CONF_MODULI,
    CONF_NOME,
    CONF_SCENE,
    CONF_SELETTORI,
    CONF_STRUMENTI,
    DOMAIN,
    INTERVALLO,
    INTERVALLO_MASSIMO,
    INTERVALLO_MINIMO,
    STRUMENTI,
    STRUMENTI_MASSIMO,
    STRUMENTI_MINIMO,
)
from .modelli import MODELLI
from .processore import ErroreProcessore, NessunaRisposta, NonCollegato, Processore, Rifiutato
from .protocollo import CHIEDI_SCENA, PORTA, chiedi_volume

_PORTA = vol.All(vol.Coerce(int), vol.Range(min=1, max=65535))
_ELENCHI = (CONF_MODULI, CONF_INGRESSI, CONF_SELETTORI, CONF_GRUPPI, CONF_SCENE, CONF_CANALI)


async def _prova(host: str, porta: int) -> dict[str, str]:
    """Si collega e fa una domanda. Torna gli errori per il modulo (vuoto se va)."""
    processore = Processore(host, porta)
    try:
        await processore.apri()
        try:
            # La prima uscita c'è su tutti i modelli; se a quella non risponde
            # si prova col preset attivo, che non dipende dal modello.
            await processore.chiedi(chiedi_volume(1, 1), ("volume", 1, 1))
        except (NessunaRisposta, Rifiutato):
            await processore.chiedi(CHIEDI_SCENA, ("scena",))
    except NonCollegato:
        return {"base": "cannot_connect"}
    except ErroreProcessore:
        return {"base": "non_risponde"}
    finally:
        await processore.chiudi()
    return {}


def _indirizzo(predefiniti: dict[str, Any] | None = None) -> dict:
    predefiniti = predefiniti or {}
    return {
        vol.Required(CONF_HOST, default=predefiniti.get(CONF_HOST, vol.UNDEFINED)): str,
        vol.Required(CONF_PORT, default=predefiniti.get(CONF_PORT, PORTA)): _PORTA,
    }


class AudioConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errori: dict[str, str] = {}
        if user_input is not None:
            host = user_input[CONF_HOST].strip()
            porta = int(user_input[CONF_PORT])
            await self.async_set_unique_id(f"{host}:{porta}".lower())
            self._abort_if_unique_id_configured()
            errori = await _prova(host, porta)
            if not errori:
                modello = user_input[CONF_MODELLO]
                return self.async_create_entry(
                    title=user_input.get(CONF_NOME, "").strip() or MODELLI[modello].nome,
                    data={CONF_HOST: host, CONF_PORT: porta, CONF_MODELLO: modello},
                )
        schema = vol.Schema(
            {
                **_indirizzo(),
                vol.Required(CONF_MODELLO): selector.SelectSelector(
                    selector.SelectSelectorConfig(
                        options=list(MODELLI),
                        mode=selector.SelectSelectorMode.LIST,
                        translation_key=CONF_MODELLO,
                    )
                ),
                vol.Optional(CONF_NOME): str,
            }
        )
        return self.async_show_form(
            step_id="user", data_schema=self.add_suggested_values_to_schema(schema, user_input), errors=errori
        )

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Il processore ha cambiato indirizzo."""
        entry = self._get_reconfigure_entry()
        errori: dict[str, str] = {}
        if user_input is not None:
            host = user_input[CONF_HOST].strip()
            porta = int(user_input[CONF_PORT])
            await self.async_set_unique_id(f"{host}:{porta}".lower())
            if self.unique_id != entry.unique_id:
                self._abort_if_unique_id_configured()
            errori = await _prova(host, porta)
            if not errori:
                return self.async_update_reload_and_abort(
                    entry, data={**entry.data, CONF_HOST: host, CONF_PORT: porta}, unique_id=self.unique_id
                )
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=vol.Schema(_indirizzo(dict(entry.data))),
            description_placeholders={"nome": entry.title},
            errors=errori,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: AudioConfigEntry) -> OptionsFlow:
        return OpzioniAudio()


class OpzioniAudio(OptionsFlow):
    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(
                data={
                    CONF_INTERVALLO: int(user_input[CONF_INTERVALLO]),
                    CONF_STRUMENTI: float(user_input[CONF_STRUMENTI]),
                    **{chiave: str(user_input.get(chiave) or "").strip() for chiave in _ELENCHI},
                }
            )
        opzioni = self.config_entry.options
        righe = selector.TextSelector(selector.TextSelectorConfig(multiline=True))
        campi: dict = {
            vol.Required(CONF_INTERVALLO, default=opzioni.get(CONF_INTERVALLO, INTERVALLO)): selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=INTERVALLO_MINIMO,
                    max=INTERVALLO_MASSIMO,
                    step=1,
                    unit_of_measurement="s",
                    mode=selector.NumberSelectorMode.BOX,
                )
            ),
            vol.Required(CONF_STRUMENTI, default=opzioni.get(CONF_STRUMENTI, STRUMENTI)): vol.All(
                selector.NumberSelector(
                    selector.NumberSelectorConfig(
                        min=0,
                        max=STRUMENTI_MASSIMO,
                        step=0.1,
                        unit_of_measurement="s",
                        mode=selector.NumberSelectorMode.BOX,
                    )
                ),
                # Sotto il minimo non si scende: 0 li spegne e basta.
                lambda v: 0.0 if float(v) <= 0 else max(STRUMENTI_MINIMO, float(v)),
            ),
        }
        for chiave in _ELENCHI:
            campi[vol.Optional(chiave, description={"suggested_value": opzioni.get(chiave, "")})] = righe
        return self.async_show_form(step_id="init", data_schema=vol.Schema(campi))
