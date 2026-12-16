"""La configurazione: prima la marca, poi quello che quella marca chiede.

Ogni marca ha il suo passo, col suo nome (`async_step_<marca>`), così le
parole di ogni modulo — che indirizzo, che porta, che codice — sono le sue, e
tradotte. I campi li dichiara la marca (`CAMPI`); qui si prova a collegarsi
davvero prima di creare la voce.
"""

from __future__ import annotations

from collections.abc import Mapping
import contextlib
import logging
from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import selector
from homeassistant.helpers.aiohttp_client import async_get_clientsession
import voluptuous as vol

from .const import (
    CONF_CODICE_RICHIESTO,
    CONF_INTERVALLO,
    CONF_MARCA,
    DOMAIN,
    INTERVALLO_MASSIMO,
    INTERVALLO_MINIMO,
)
from .coordinatore import AntifurtoConfigEntry
from .marche import MARCHE
from .modello import Campo, ErroreAccesso, ErroreCentrale, ErroreConnessione, ErroreOccupata, Marca, NonSiPuo

_LOGGER = logging.getLogger(__name__)

_SEGRETO = selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD))
_PORTA = vol.All(vol.Coerce(int), vol.Range(min=1, max=65535))


def _schema(campi: tuple[Campo, ...], predefiniti: Mapping[str, Any] | None = None) -> vol.Schema:
    predefiniti = predefiniti or {}
    schema: dict = {}
    for campo in campi:
        valore = predefiniti.get(campo.chiave, campo.predefinito)
        # Un segreto non si ripropone mai: si riscrive.
        if campo.genere == "segreto" or valore is None:
            valore = vol.UNDEFINED
        chiave = (vol.Required if campo.obbligatorio else vol.Optional)(campo.chiave, default=valore)
        schema[chiave] = {"segreto": _SEGRETO, "porta": _PORTA, "si_no": bool}.get(campo.genere, str)
    return vol.Schema(schema)


def _pulisci(campi: tuple[Campo, ...], dati: Mapping[str, Any]) -> dict[str, Any]:
    puliti = dict(dati)
    for campo in campi:
        if isinstance(puliti.get(campo.chiave), str):
            puliti[campo.chiave] = puliti[campo.chiave].strip()
    return puliti


async def _prova(hass, classe: type[Marca], dati: dict[str, Any]) -> tuple[dict[str, Any], str, dict[str, str]]:
    """Si collega davvero. Torna (dati completati, modello, errori per il modulo)."""
    marca: Marca | None = None
    try:
        dati = await classe.prepara(hass, dati)
        marca = classe(dati, async_get_clientsession(hass))
        await marca.apri()
        quadro = await marca.leggi()
    except ErroreAccesso:
        return dati, "", {"base": "credenziali_sbagliate"}
    except ErroreOccupata:
        return dati, "", {"base": "occupata"}
    except ErroreConnessione:
        return dati, "", {"base": "cannot_connect"}
    except NonSiPuo:
        # La centrale risponde, ma in un modo che la marca non sa parlare
        # (per esempio un firmware troppo nuovo): non e' un errore a caso.
        _LOGGER.debug("La centrale non si puo' usare cosi'", exc_info=True)
        return dati, "", {"base": "non_supportata"}
    except ErroreCentrale:
        _LOGGER.debug("La centrale ha risposto in un modo che non mi aspettavo", exc_info=True)
        return dati, "", {"base": "unknown"}
    finally:
        if marca is not None:
            with contextlib.suppress(ErroreCentrale):
                await marca.chiudi()
    if not quadro.aree:
        return dati, "", {"base": "nessuna_area"}
    return dati, quadro.modello, {}


class AntifurtoConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Che marca è la centrale."""
        if user_input is not None and user_input.get(CONF_MARCA) in MARCHE:
            return await self._passo_della_marca(user_input[CONF_MARCA])
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_MARCA): selector.SelectSelector(
                        selector.SelectSelectorConfig(
                            options=list(MARCHE),
                            mode=selector.SelectSelectorMode.LIST,
                            translation_key=CONF_MARCA,
                        )
                    )
                }
            ),
        )

    async def _passo_della_marca(self, chiave: str, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        classe = MARCHE[chiave]
        errori: dict[str, str] = {}
        if user_input is not None:
            dati = {CONF_MARCA: chiave, **_pulisci(classe.CAMPI, user_input)}
            await self.async_set_unique_id(f"{chiave}:{classe.identita(dati)}")
            self._abort_if_unique_id_configured()
            dati, modello, errori = await _prova(self.hass, classe, dati)
            if not errori:
                return self.async_create_entry(title=f"{classe.NOME} {modello}".strip(), data=dati)
        return self.async_show_form(
            step_id=chiave,
            data_schema=self.add_suggested_values_to_schema(_schema(classe.CAMPI), user_input),
            errors=errori,
        )

    async def async_step_reauth(self, entry_data: Mapping[str, Any]) -> ConfigFlowResult:
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """La centrale non accetta più le credenziali: si riscrivono."""
        entry = self._get_reauth_entry()
        classe = MARCHE[entry.data[CONF_MARCA]]
        campi = tuple(c for c in classe.CAMPI if c.credenziale)
        errori: dict[str, str] = {}
        if user_input is not None:
            dati, _, errori = await _prova(self.hass, classe, {**entry.data, **_pulisci(campi, user_input)})
            if not errori:
                return self.async_update_reload_and_abort(entry, data=dati)
        return self.async_show_form(
            step_id="reauth_confirm",
            data_schema=_schema(campi),
            description_placeholders={"nome": entry.title},
            errors=errori,
        )

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """La centrale ha cambiato indirizzo."""
        entry = self._get_reconfigure_entry()
        chiave = entry.data[CONF_MARCA]
        classe = MARCHE[chiave]
        campi = tuple(c for c in classe.CAMPI if c.indirizzo)
        errori: dict[str, str] = {}
        if user_input is not None:
            dati = {**entry.data, **_pulisci(campi, user_input)}
            await self.async_set_unique_id(f"{chiave}:{classe.identita(dati)}")
            if self.unique_id != entry.unique_id:
                self._abort_if_unique_id_configured()
            dati, _, errori = await _prova(self.hass, classe, dati)
            if not errori:
                return self.async_update_reload_and_abort(entry, data=dati, unique_id=self.unique_id)
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=_schema(campi, entry.data),
            description_placeholders={"nome": entry.title},
            errors=errori,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: AntifurtoConfigEntry) -> OptionsFlow:
        return OpzioniAntifurto()


def _passo(chiave: str):
    async def passo(self: AntifurtoConfigFlow, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return await self._passo_della_marca(chiave, user_input)

    return passo


# Un passo per marca, col suo nome: Home Assistant lo cerca come `async_step_<marca>`.
for _chiave in MARCHE:
    setattr(AntifurtoConfigFlow, f"async_step_{_chiave}", _passo(_chiave))


class OpzioniAntifurto(OptionsFlow):
    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(data={**user_input, CONF_INTERVALLO: int(user_input[CONF_INTERVALLO])})
        entry: AntifurtoConfigEntry = self.config_entry
        classe = MARCHE[entry.data[CONF_MARCA]]
        opzioni = entry.options
        campi: dict = {
            vol.Required(
                CONF_INTERVALLO, default=opzioni.get(CONF_INTERVALLO, classe.INTERVALLO)
            ): selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=INTERVALLO_MINIMO,
                    max=INTERVALLO_MASSIMO,
                    step=1,
                    unit_of_measurement="s",
                    mode=selector.NumberSelectorMode.BOX,
                )
            ),
        }
        # «Chiedi il codice» ha senso solo dove un codice c'è.
        if classe.VUOLE_CODICE:
            campi[vol.Required(CONF_CODICE_RICHIESTO, default=opzioni.get(CONF_CODICE_RICHIESTO, False))] = bool
        return self.async_show_form(step_id="init", data_schema=vol.Schema(campi))
