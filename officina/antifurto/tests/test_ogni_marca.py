"""Ogni marca, dalla procedura guidata all'inserimento, contro la sua centrale finta.

Il telaio è uno solo e le marche sono tante: qui si prende ogni marca che
l'integrazione porta e la si fa passare per la strada di chi abita — si sceglie
la marca, si scrivono i dati, la centrale entra in Home Assistant con le sue
aree e le sue zone, la si inserisce e la si disinserisce. Una marca aggiunta a
`MARCHE` senza la sua centrale finta qui cade: è voluto.
"""

from __future__ import annotations

import importlib
import json
from pathlib import Path

from homeassistant.components.alarm_control_panel import AlarmControlPanelEntityFeature, AlarmControlPanelState
from homeassistant.config_entries import SOURCE_USER, ConfigEntryState
from homeassistant.const import ATTR_ENTITY_ID
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er
import pytest

from custom_components.gdahome_antifurto.const import CONF_MARCA, DOMAIN
from custom_components.gdahome_antifurto.marche import MARCHE
from custom_components.gdahome_antifurto.modello import Marca

RADICE = Path(__file__).parents[1] / "custom_components" / "gdahome_antifurto"
PAROLE = {
    nome: json.loads((RADICE / nome).read_text(encoding="utf-8"))
    for nome in ("strings.json", "translations/en.json", "translations/it.json")
}


def _finta(chiave: str):
    modulo = importlib.import_module(f"{__package__}.centrale_{chiave}")
    classe = next(
        getattr(modulo, nome) for nome in dir(modulo) if nome.startswith("Centrale") and nome.endswith("Finta")
    )
    return modulo, classe()


@pytest.mark.parametrize("chiave", sorted(MARCHE))
def test_ogni_marca_ha_le_sue_parole(chiave: str) -> None:
    classe = MARCHE[chiave]
    assert issubclass(classe, Marca)
    assert chiave == classe.CHIAVE
    campi = [campo.chiave for campo in classe.CAMPI]
    credenziali = [campo.chiave for campo in classe.CAMPI if campo.credenziale]
    indirizzi = [campo.chiave for campo in classe.CAMPI if campo.indirizzo]
    for nome, parole in PAROLE.items():
        # La voce nell'elenco delle marche, e il passo col suo nome.
        assert parole["selector"]["marca"]["options"].get(chiave), f"{nome}: manca la marca {chiave}"
        passo = parole["config"]["step"].get(chiave)
        assert passo, f"{nome}: manca il passo {chiave}"
        assert passo["title"]
        assert passo["description"]
        # Ogni riga del modulo ha la sua etichetta, e nessuna etichetta è di troppo.
        assert sorted(passo["data"]) == sorted(campi), f"{nome}: le righe di {chiave}"
        assert set(passo.get("data_description", {})) <= set(campi)
        # Anche quando la centrale richiede di nuovo le credenziali, o cambia indirizzo.
        assert set(credenziali) <= set(parole["config"]["step"]["reauth_confirm"]["data"]), f"{nome}: {chiave}"
        assert set(indirizzi) <= set(parole["config"]["step"]["reconfigure"]["data"]), f"{nome}: {chiave}"


@pytest.mark.parametrize("chiave", sorted(MARCHE))
async def test_ogni_marca_dalla_procedura_all_inserimento(
    hass: HomeAssistant, socket_enabled: None, chiave: str
) -> None:
    hass.config.language = "it"
    modulo, finta = _finta(chiave)
    await finta.avvia()
    try:
        with modulo.collega(finta):
            risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
            assert risultato["step_id"] == "user"
            risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], {CONF_MARCA: chiave})
            assert risultato["type"] is FlowResultType.FORM
            assert risultato["step_id"] == chiave
            risultato = await hass.config_entries.flow.async_configure(
                risultato["flow_id"], modulo.dati_di_prova(finta)
            )
            assert risultato["type"] is FlowResultType.CREATE_ENTRY, risultato.get("errors")
            voce = risultato["result"]
            assert voce.unique_id.startswith(f"{chiave}:")
            await hass.async_block_till_done()
            assert voce.state is ConfigEntryState.LOADED

            registro = er.async_get(hass)
            sue = er.async_entries_for_config_entry(registro, voce.entry_id)
            centrale = next(e.entity_id for e in sue if e.unique_id == f"{voce.entry_id}_centrale")
            zone = sorted(
                hass.states.get(e.entity_id).name for e in sue if e.unique_id.startswith(f"{voce.entry_id}_zona_")
            )
            # Le tre zone della centrale finta, coi loro nomi.
            assert len(zone) == 3
            assert sorted(nome.split()[-1] for nome in zone) == ["cucina", "ingresso", "soggiorno"]
            stato = hass.states.get(centrale)
            assert stato.state == AlarmControlPanelState.DISARMED

            # Chi non sa comandare (sola lettura) lo dice non offrendo i tasti.
            if not stato.attributes["supported_features"] & AlarmControlPanelEntityFeature.ARM_AWAY:
                return
            assert stato.attributes["code_arm_required"] is False
            await hass.services.async_call(
                "alarm_control_panel", "alarm_arm_away", {ATTR_ENTITY_ID: centrale}, blocking=True
            )
            await voce.runtime_data.async_refresh()
            await hass.async_block_till_done()
            assert hass.states.get(centrale).state in (
                AlarmControlPanelState.ARMED_AWAY,
                AlarmControlPanelState.ARMING,
            )
            await hass.services.async_call(
                "alarm_control_panel", "alarm_disarm", {ATTR_ENTITY_ID: centrale}, blocking=True
            )
            await voce.runtime_data.async_refresh()
            await hass.async_block_till_done()
            assert hass.states.get(centrale).state == AlarmControlPanelState.DISARMED

            assert await hass.config_entries.async_unload(voce.entry_id)
            await hass.async_block_till_done()
    finally:
        await finta.ferma()
