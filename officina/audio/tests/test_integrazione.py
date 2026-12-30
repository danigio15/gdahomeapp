"""L'integrazione dentro Home Assistant, contro il processore finto."""

from __future__ import annotations

import asyncio

from homeassistant.config_entries import SOURCE_USER, ConfigEntryState
from homeassistant.const import ATTR_ENTITY_ID, CONF_HOST, CONF_PORT, STATE_OFF, STATE_ON, STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.gdahome_audio.const import (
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
)
from custom_components.gdahome_audio.diagnostics import async_get_config_entry_diagnostics

from .processore_finto import ProcessoreFinto

INGRESSO = "number.processore_ingresso_1"
MUTO = "switch.processore_ingresso_1_muto"
SEGNALE = "sensor.processore_ingresso_1_segnale"
USCITA = "number.processore_uscita_2"
PRESET = "sensor.processore_preset_attivo"

PROGETTO = {
    CONF_MODULI: "Gain 1\n#Palco",
    CONF_INGRESSI: "Input 1",
    CONF_SELETTORI: "Selettore 1=TV, Radio, PC",
    CONF_GRUPPI: "1=Platea\n2",
    CONF_SCENE: "1=Riunione\n2",
    CONF_CANALI: "7,1=Radiomicrofono",
}


async def _avvia(hass: HomeAssistant, voce: MockConfigEntry, **opzioni) -> None:
    if opzioni:
        hass.config_entries.async_update_entry(voce, options=opzioni) if voce.entry_id in {
            v.entry_id for v in hass.config_entries.async_entries(DOMAIN)
        } else None
    if voce.entry_id not in {v.entry_id for v in hass.config_entries.async_entries(DOMAIN)}:
        if opzioni:
            voce = _con_le_opzioni(voce, opzioni)
        voce.add_to_hass(hass)
    assert await hass.config_entries.async_setup(voce.entry_id)
    await hass.async_block_till_done()
    assert voce.state is ConfigEntryState.LOADED


def _con_le_opzioni(voce: MockConfigEntry, opzioni: dict) -> MockConfigEntry:
    object.__setattr__(voce, "options", opzioni)
    return voce


async def _aspetta(hass: HomeAssistant, quando, *, al_massimo: float = 3.0) -> None:
    """Aspetta che una cosa diventi vera: gli avvisi e gli strumenti arrivano da soli."""
    fine = asyncio.get_running_loop().time() + al_massimo
    while not quando():
        assert asyncio.get_running_loop().time() < fine, "non è successo in tempo"
        await asyncio.sleep(0.02)
        await hass.async_block_till_done()


async def _servizio(hass: HomeAssistant, dominio: str, servizio: str, entita: str, **dati) -> None:
    await hass.services.async_call(dominio, servizio, {ATTR_ENTITY_ID: entita, **dati}, blocking=True)


@pytest.fixture(autouse=True)
async def alla_fine_si_scarica(hass: HomeAssistant):
    yield
    for voce in hass.config_entries.async_entries(DOMAIN):
        if voce.state is ConfigEntryState.LOADED:
            await hass.config_entries.async_unload(voce.entry_id)
    await hass.async_block_till_done()


# --- La configurazione ---------------------------------------------------------


async def test_la_procedura_si_collega_davvero(hass: HomeAssistant, finto: ProcessoreFinto) -> None:
    passo = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert passo["type"] is FlowResultType.FORM
    fatto = await hass.config_entries.flow.async_configure(
        passo["flow_id"], {CONF_HOST: " 127.0.0.1 ", CONF_PORT: finto.porta, CONF_MODELLO: "ex_440c"}
    )
    await hass.async_block_till_done()
    assert fatto["type"] is FlowResultType.CREATE_ENTRY
    assert fatto["title"] == "EX-440C"
    assert fatto["data"] == {CONF_HOST: "127.0.0.1", CONF_PORT: finto.porta, CONF_MODELLO: "ex_440c"}
    assert finto.ricevute[0] == "GV 1,1"
    assert hass.states.get("number.ex_440c_input_1") is not None


async def test_la_procedura_prende_il_nome_scelto(hass: HomeAssistant, finto: ProcessoreFinto) -> None:
    passo = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    fatto = await hass.config_entries.flow.async_configure(
        passo["flow_id"],
        {CONF_HOST: "127.0.0.1", CONF_PORT: finto.porta, CONF_MODELLO: "ex_1280c", CONF_NOME: " Regia "},
    )
    await hass.async_block_till_done()
    assert fatto["title"] == "Regia"


async def test_la_procedura_dice_se_non_c_e_nessuno(hass: HomeAssistant, finto: ProcessoreFinto) -> None:
    porta = finto.porta
    await finto.ferma()
    passo = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    no = await hass.config_entries.flow.async_configure(
        passo["flow_id"], {CONF_HOST: "127.0.0.1", CONF_PORT: porta, CONF_MODELLO: "ex_440c"}
    )
    assert no["type"] is FlowResultType.FORM
    assert no["errors"] == {"base": "cannot_connect"}


async def test_la_procedura_dice_se_non_e_un_processore(hass: HomeAssistant, finto: ProcessoreFinto) -> None:
    finto.zitto = True
    passo = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    no = await hass.config_entries.flow.async_configure(
        passo["flow_id"], {CONF_HOST: "127.0.0.1", CONF_PORT: finto.porta, CONF_MODELLO: "ex_440c"}
    )
    assert no["errors"] == {"base": "non_risponde"}
    # Poi risponde: lo stesso modulo va avanti.
    finto.zitto = False
    fatto = await hass.config_entries.flow.async_configure(
        passo["flow_id"], {CONF_HOST: "127.0.0.1", CONF_PORT: finto.porta, CONF_MODELLO: "ex_440c"}
    )
    await hass.async_block_till_done()
    assert fatto["type"] is FlowResultType.CREATE_ENTRY


async def test_lo_stesso_processore_non_si_collega_due_volte(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await _avvia(hass, voce)
    passo = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    no = await hass.config_entries.flow.async_configure(
        passo["flow_id"], {CONF_HOST: "127.0.0.1", CONF_PORT: finto.porta, CONF_MODELLO: "ex_440c"}
    )
    assert no["type"] is FlowResultType.ABORT
    assert no["reason"] == "already_configured"


async def test_il_processore_cambia_indirizzo(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await _avvia(hass, voce)
    altro = ProcessoreFinto()
    await altro.avvia()
    try:
        passo = await voce.start_reconfigure_flow(hass)
        assert passo["step_id"] == "reconfigure"
        fatto = await hass.config_entries.flow.async_configure(
            passo["flow_id"], {CONF_HOST: "127.0.0.1", CONF_PORT: altro.porta}
        )
        await hass.async_block_till_done()
        assert fatto["reason"] == "reconfigure_successful"
        assert voce.data[CONF_PORT] == altro.porta
        assert voce.unique_id == f"127.0.0.1:{altro.porta}"
        await _aspetta(hass, lambda: altro.collegati == 1)
    finally:
        await hass.config_entries.async_unload(voce.entry_id)
        await altro.ferma()


async def test_le_opzioni(hass: HomeAssistant, voce: MockConfigEntry) -> None:
    await _avvia(hass, voce)
    passo = await hass.config_entries.options.async_init(voce.entry_id)
    assert passo["type"] is FlowResultType.FORM
    fatto = await hass.config_entries.options.async_configure(
        passo["flow_id"],
        {CONF_INTERVALLO: 30, CONF_STRUMENTI: 0.05, CONF_MODULI: " Gain 1 \n", CONF_SCENE: "1=Riunione"},
    )
    await hass.async_block_till_done()
    assert fatto["type"] is FlowResultType.CREATE_ENTRY
    # Sotto il minimo gli strumenti non scendono; quello che non si scrive resta vuoto.
    assert voce.options == {
        CONF_INTERVALLO: 30,
        CONF_STRUMENTI: 0.2,
        CONF_MODULI: "Gain 1",
        CONF_INGRESSI: "",
        CONF_SELETTORI: "",
        CONF_GRUPPI: "",
        CONF_SCENE: "1=Riunione",
        CONF_CANALI: "",
    }
    # Cambiate le opzioni si ricarica: il modulo e il preset ci sono.
    assert hass.states.get("number.processore_gain_1").state == "0.0"
    assert hass.states.get("button.processore_riunione") is not None


# --- Gli ingressi e le uscite, senza sapere niente del progetto ----------------


async def test_un_cursore_un_muto_e_uno_strumento_per_canale(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    finto.volumi[(3, 1)] = 0x64
    finto.muti[(1, 2)] = True
    await _avvia(hass, voce)
    for n in range(1, 5):
        for entita in (
            f"number.processore_ingresso_{n}",
            f"switch.processore_ingresso_{n}_muto",
            f"sensor.processore_ingresso_{n}_segnale",
            f"number.processore_uscita_{n}",
            f"switch.processore_uscita_{n}_muto",
            f"sensor.processore_uscita_{n}_segnale",
        ):
            assert hass.states.get(entita) is not None, entita
    cursore = hass.states.get(INGRESSO)
    assert cursore.state == "-10.0"
    assert cursore.attributes["unit_of_measurement"] == "dB"
    assert (cursore.attributes["min"], cursore.attributes["max"], cursore.attributes["step"]) == (-60, 12, 0.5)
    # Il cursore dice qual è il suo muto e qual è il suo strumento.
    assert cursore.attributes["entita_del_muto"] == MUTO
    assert cursore.attributes["entita_del_segnale"] == SEGNALE
    assert hass.states.get(MUTO).state == STATE_OFF
    assert hass.states.get("switch.processore_uscita_2_muto").state == STATE_ON


async def test_il_modello_grande_ha_dodici_ingressi_e_otto_uscite(hass: HomeAssistant, socket_enabled: None) -> None:
    grande = ProcessoreFinto("ex_1280c")
    await grande.avvia()
    hass.config.language = "it"
    voce = MockConfigEntry(
        domain=DOMAIN,
        title="Grande",
        unique_id=f"127.0.0.1:{grande.porta}",
        data={CONF_HOST: "127.0.0.1", CONF_PORT: grande.porta, CONF_MODELLO: "ex_1280c"},
    )
    try:
        await _avvia(hass, voce)
        assert hass.states.get("number.grande_ingresso_12").state == "0.0"
        assert hass.states.get("number.grande_uscita_8").state == "0.0"
        assert hass.states.get("number.grande_ingresso_13") is None
        await _servizio(hass, "number", "set_value", "number.grande_ingresso_12", value=-6)
        # «EX-1280C Analog Input 12 = Slot 5, Ch 4»
        assert "SV 5,4,6c" in grande.ricevute
    finally:
        await hass.config_entries.async_unload(voce.entry_id)
        await grande.ferma()


async def test_muovere_un_cursore(hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry) -> None:
    await _avvia(hass, voce)
    await _servizio(hass, "number", "set_value", INGRESSO, value=-20)
    assert finto.volumi[(3, 1)] == 0x50
    assert hass.states.get(INGRESSO).state == "-20.0"
    assert hass.states.get(INGRESSO).attributes["in_attesa"] is False
    await _servizio(hass, "number", "set_value", USCITA, value=3.5)
    assert finto.volumi[(1, 2)] == 0x7F
    assert hass.states.get(USCITA).state == "3.5"


async def test_il_muto(hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry) -> None:
    await _avvia(hass, voce)
    await _servizio(hass, "switch", "turn_on", MUTO)
    assert finto.muti[(3, 1)] is True
    assert hass.states.get(MUTO).state == STATE_ON
    await _servizio(hass, "switch", "turn_off", MUTO)
    assert finto.muti[(3, 1)] is False
    assert hass.states.get(MUTO).state == STATE_OFF


async def test_un_livello_mandato_a_un_canale_muto_si_tiene_da_parte(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    """Il processore lo ignora; qui lo si ricorda e lo si manda appena il muto si toglie."""
    finto.muti[(3, 1)] = True
    await _avvia(hass, voce)
    await _servizio(hass, "number", "set_value", INGRESSO, value=-12)
    assert finto.volumi[(3, 1)] == 0x78
    assert hass.states.get(INGRESSO).state == "-12.0"
    assert hass.states.get(INGRESSO).attributes["in_attesa"] is True
    await _servizio(hass, "switch", "turn_off", MUTO)
    assert finto.volumi[(3, 1)] == 0x60
    assert hass.states.get(INGRESSO).state == "-12.0"
    assert hass.states.get(INGRESSO).attributes["in_attesa"] is False


async def test_gli_strumenti_seguono_il_segnale(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    finto.segnali[3] = [0x78, 1, 0x40, 0x64]
    finto.segnali[1] = [0x46, 0, 0, 0x78]
    await _avvia(hass, voce, **{CONF_STRUMENTI: 0.05})
    await _aspetta(hass, lambda: hass.states.get(SEGNALE).state == "0.0")
    strumento = hass.states.get(SEGNALE)
    assert strumento.attributes["unit_of_measurement"] == "dBFS"
    assert (strumento.attributes["min"], strumento.attributes["max"]) == (-60.0, 0.0)
    assert hass.states.get("sensor.processore_ingresso_2_segnale").state == "-59.5"
    assert hass.states.get("sensor.processore_ingresso_3_segnale").state == "-28.0"
    # Le uscite analogiche sono in dBu.
    uscita = hass.states.get("sensor.processore_uscita_1_segnale")
    assert uscita.state == "0.0"
    assert uscita.attributes["unit_of_measurement"] == "dBu"
    assert (uscita.attributes["min"], uscita.attributes["max"]) == (-35.0, 25.0)
    assert hass.states.get("sensor.processore_uscita_4_segnale").state == "25.0"
    # E si muovono da soli.
    finto.segnali[3] = [0x50, 1, 0x40, 0x64]
    await _aspetta(hass, lambda: hass.states.get(SEGNALE).state == "-20.0")


async def test_un_posto_che_non_dice_il_segnale_non_fa_cadere_il_resto(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    del finto.segnali[1]
    await _avvia(hass, voce, **{CONF_STRUMENTI: 0.05})
    await _aspetta(hass, lambda: hass.states.get(SEGNALE).state == "-60.0")
    await asyncio.sleep(2.5)
    await hass.async_block_till_done()
    # Le uscite restano senza strumento, e dopo un po' non glielo si chiede più.
    assert hass.states.get("sensor.processore_uscita_1_segnale").state == STATE_UNAVAILABLE
    assert hass.states.get(SEGNALE).state == "-60.0"
    assert hass.states.get(INGRESSO).state == "0.0"
    assert voce.runtime_data.collegato
    assert len([f for f in finto.ricevute if f == "GL 1"]) == 3


async def test_gli_strumenti_si_spengono(hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry) -> None:
    await _avvia(hass, voce, **{CONF_STRUMENTI: 0})
    assert hass.states.get(SEGNALE) is None
    await asyncio.sleep(0.2)
    assert not [f for f in finto.ricevute if f.startswith("GL")]


# --- Quello che cambia altrove -------------------------------------------------


async def test_un_cursore_mosso_altrove_si_vede_subito(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await _avvia(hass, voce)
    assert voce.runtime_data.avvisa is True
    finto.muovi_il_volume(3, 1, 0x50)
    await _aspetta(hass, lambda: hass.states.get(INGRESSO).state == "-20.0")


async def test_se_il_processore_non_avvisa_si_rilegge(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    finto.avvisa = False
    await _avvia(hass, voce)
    assert voce.runtime_data.avvisa is False
    finto.muovi_il_volume(3, 1, 0x50)
    await voce.runtime_data.async_rileggi()
    await hass.async_block_till_done()
    assert hass.states.get(INGRESSO).state == "-20.0"


async def test_anche_se_il_processore_ridice_i_miei_comandi(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    finto.eco = True
    await _avvia(hass, voce)
    await _servizio(hass, "number", "set_value", INGRESSO, value=-20)
    await _servizio(hass, "switch", "turn_on", MUTO)
    assert hass.states.get(INGRESSO).state == "-20.0"
    assert hass.states.get(MUTO).state == STATE_ON


# --- Il progetto: moduli, selettori, gruppi, preset ----------------------------


async def test_i_moduli_del_progetto(hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry) -> None:
    await _avvia(hass, voce, **PROGETTO)
    gain = hass.states.get("number.processore_gain_1")
    assert gain.state == "0.0"
    assert gain.attributes["min"] == -60.5
    assert gain.attributes["entita_del_muto"] == "switch.processore_gain_1_muto"
    # Il «#» davanti al nome serve al processore, non a chi legge.
    assert hass.states.get("number.processore_palco").state == "-6.0"
    assert hass.states.get("switch.processore_palco_muto").state == STATE_ON
    # Un ingresso per nome tiene il livello al 3 e il muto al 4.
    assert hass.states.get("number.processore_input_1").state == "-10.0"
    assert hass.states.get("switch.processore_input_1_muto").state == STATE_OFF

    await _servizio(hass, "number", "set_value", "number.processore_gain_1", value=-12.5)
    assert 'SA "Gain 1">1=-12.5' in finto.ricevute
    assert hass.states.get("number.processore_gain_1").state == "-12.5"
    await _servizio(hass, "switch", "turn_off", "switch.processore_palco_muto")
    assert 'SA "#Palco">2=F' in finto.ricevute
    assert hass.states.get("switch.processore_palco_muto").state == STATE_OFF
    await _servizio(hass, "switch", "turn_on", "switch.processore_input_1_muto")
    assert 'SA "Input 1">4=O' in finto.ricevute
    await _servizio(hass, "number", "set_value", "number.processore_input_1", value=-21)
    assert 'SA "Input 1">3=-21' in finto.ricevute


async def test_un_selettore_di_sorgente(hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry) -> None:
    await _avvia(hass, voce, **PROGETTO)
    selettore = hass.states.get("select.processore_selettore_1")
    assert selettore.state == "Radio"
    assert selettore.attributes["options"] == ["TV", "Radio", "PC"]
    await _servizio(hass, "select", "select_option", "select.processore_selettore_1", option="PC")
    assert finto.moduli["Selettore 1"][1] == "3"
    assert hass.states.get("select.processore_selettore_1").state == "PC"


async def test_i_gruppi(hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry) -> None:
    await _avvia(hass, voce, **PROGETTO)
    assert hass.states.get("number.processore_platea").state == "0.0"
    assert hass.states.get("switch.processore_platea_muto").state == STATE_OFF
    # Un gruppo senza nome prende il suo numero; chiuso è -60,5.
    assert hass.states.get("number.processore_gruppo_2").state == "-60.5"
    assert hass.states.get("switch.processore_gruppo_2_muto").state == STATE_ON
    await _servizio(hass, "number", "set_value", "number.processore_platea", value=-6)
    assert finto.gruppi[1] == 0x6C
    await _servizio(hass, "number", "set_value", "number.processore_platea", value=-60.5)
    assert finto.gruppi[1] == 0xFF
    assert hass.states.get("number.processore_platea").state == "-60.5"
    await _servizio(hass, "switch", "turn_on", "switch.processore_platea_muto")
    assert finto.muti_dei_gruppi[1] is True


async def test_un_preset_si_richiama_e_tutto_si_rilegge(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await _avvia(hass, voce, **PROGETTO)
    assert hass.states.get(PRESET).state == "unknown"
    await _servizio(hass, "button", "press", "button.processore_riunione")
    assert "SS 1" in finto.ricevute
    assert hass.states.get(PRESET).state == "Riunione"
    assert hass.states.get(PRESET).attributes["numero"] == 1
    # Quello che il preset ha spostato si vede subito.
    assert hass.states.get(INGRESSO).state == "-10.0"
    assert hass.states.get("switch.processore_ingresso_2_muto").state == STATE_ON
    # Un preset senza nome prende il suo numero.
    await _servizio(hass, "button", "press", "button.processore_preset_2")
    assert hass.states.get(PRESET).state == "2"


async def test_un_canale_in_piu(hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry) -> None:
    finto.segnali[7] = [0x64] + [0] * 31
    await _avvia(hass, voce, **PROGETTO, **{CONF_STRUMENTI: 0.05})
    assert hass.states.get("number.processore_radiomicrofono").state == "0.0"
    await _servizio(hass, "number", "set_value", "number.processore_radiomicrofono", value=-3)
    assert finto.volumi[(7, 1)] == 0x72
    await _servizio(hass, "switch", "turn_on", "switch.processore_radiomicrofono_muto")
    assert finto.muti[(7, 1)] is True
    await _aspetta(hass, lambda: hass.states.get("sensor.processore_radiomicrofono_segnale").state == "-10.0")


async def test_un_modulo_che_il_processore_non_conosce(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await _avvia(hass, voce, **{CONF_MODULI: "Gain 1\nScritto male"})
    assert hass.states.get("number.processore_gain_1").state == "0.0"
    assert hass.states.get("number.processore_scritto_male").state == STATE_UNAVAILABLE
    diagnostica = await async_get_config_entry_diagnostics(hass, voce)
    assert diagnostica["moduli_non_riconosciuti"] == {"Scritto male": "nome_sconosciuto"}
    # E il resto va lo stesso.
    assert hass.states.get(INGRESSO).state == "0.0"


async def test_due_nomi_che_si_somigliano_hanno_ognuno_le_sue_entita(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    # «Gain 1» e «#Gain 1» si riducono alla stessa sigla: senza un'impronta in
    # più avrebbero lo stesso identificativo, e uno dei due sparirebbe.
    finto.moduli["#Gain 1"] = {1: "-6.0", 2: "O"}
    finto.livelli_dei_moduli.add(("#Gain 1", 1))
    await _avvia(hass, voce, **{CONF_MODULI: "Gain 1\n#Gain 1"})
    registro = er.async_get(hass)
    suoi = er.async_entries_for_config_entry(registro, voce.entry_id)
    livelli = sorted(e.unique_id for e in suoi if e.unique_id.endswith("_livello") and "_modulo_" in e.unique_id)
    muti = sorted(e.unique_id for e in suoi if e.unique_id.endswith("_muto") and "_modulo_" in e.unique_id)
    assert len(livelli) == len(muti) == 2
    # Il primo tiene l'identificativo di sempre.
    assert f"{voce.entry_id}_modulo_gain_1_livello" in livelli
    valori = sorted(hass.states.get(e.entity_id).state for e in suoi if e.unique_id in livelli)
    assert valori == ["-6.0", "0.0"]
    # E ogni livello trova il muto suo, non quello dell'altro.
    for uno in (e for e in suoi if e.unique_id in livelli):
        muto = hass.states.get(uno.entity_id).attributes["entita_del_muto"]
        assert registro.async_get(muto).unique_id == uno.unique_id.replace("_livello", "_muto")


async def test_un_no_del_processore_si_dice_bene(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await _avvia(hass, voce, **PROGETTO)
    del finto.moduli["Gain 1"]
    with pytest.raises(HomeAssistantError) as no:
        await _servizio(hass, "number", "set_value", "number.processore_gain_1", value=-3)
    assert no.value.translation_key == "rifiutato_nome_sconosciuto"


async def test_togliere_un_modulo_dalle_opzioni_toglie_le_sue_entita(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await _avvia(hass, voce, **PROGETTO)
    registro = er.async_get(hass)
    assert registro.async_get("number.processore_gain_1") is not None
    hass.config_entries.async_update_entry(voce, options={**PROGETTO, CONF_MODULI: "#Palco", CONF_SCENE: ""})
    await hass.async_block_till_done()
    assert voce.state is ConfigEntryState.LOADED
    assert registro.async_get("number.processore_gain_1") is None
    assert registro.async_get("switch.processore_gain_1_muto") is None
    assert registro.async_get("button.processore_riunione") is None
    assert registro.async_get("number.processore_palco") is not None
    assert registro.async_get(INGRESSO) is not None


# --- Quando il filo cade -------------------------------------------------------


async def test_il_programma_di_progetto_va_in_linea_e_ci_si_ricollega(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await _avvia(hass, voce)
    await finto.butta_giu()
    await _aspetta(hass, lambda: hass.states.get(INGRESSO).state == STATE_UNAVAILABLE)
    # Intanto qualcosa è cambiato.
    finto.volumi[(3, 1)] = 0x50
    await _aspetta(hass, lambda: hass.states.get(INGRESSO).state == "-20.0", al_massimo=5)
    assert hass.states.get(MUTO).state == STATE_OFF
    assert voce.runtime_data.collegato


async def test_se_smette_di_rispondere_lo_si_dice_e_si_riprova(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await _avvia(hass, voce, **{CONF_STRUMENTI: 0.05})
    await _aspetta(hass, lambda: hass.states.get(SEGNALE).state == "-60.0")
    finto.zitto = True
    with pytest.raises(HomeAssistantError) as no:
        await _servizio(hass, "number", "set_value", INGRESSO, value=-3)
    assert no.value.translation_key == "non_risponde"
    # Il filo è su ma dall'altra parte non parla più nessuno: lo si dice.
    await _aspetta(hass, lambda: hass.states.get(INGRESSO).state == STATE_UNAVAILABLE, al_massimo=8)
    # E quando torna a parlare ci si ritrova.
    finto.zitto = False
    await _aspetta(hass, lambda: hass.states.get(INGRESSO).state == "0.0", al_massimo=8)
    assert voce.runtime_data.ultimo_errore == ""


async def test_un_processore_spento_si_riprova(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await finto.ferma()
    voce.add_to_hass(hass)
    assert not await hass.config_entries.async_setup(voce.entry_id)
    await hass.async_block_till_done()
    assert voce.state is ConfigEntryState.SETUP_RETRY


# --- Il comando a mano e la diagnostica ----------------------------------------


async def test_una_frase_scritta_a_mano(hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry) -> None:
    await _avvia(hass, voce, **PROGETTO)
    risposta = await hass.services.async_call(
        DOMAIN, "manda", {"comando": 'GA "Gain 1">1'}, blocking=True, return_response=True
    )
    assert risposta == {"risposta": 'GA "Gain 1">1=0'}
    risposta = await hass.services.async_call(
        DOMAIN, "manda", {"comando": 'SA "Gain 1">1=-3', "voce": voce.entry_id}, blocking=True, return_response=True
    )
    assert risposta == {"risposta": "ACK"}
    # Quello che ha cambiato lo vede anche il cursore, al prossimo giro.
    await voce.runtime_data.async_rileggi()
    await hass.async_block_till_done()
    assert hass.states.get("number.processore_gain_1").state == "-3.0"


@pytest.mark.parametrize("frase", ["IP 192.0.2.10", "RESET", "NP T,D", "GV 1,1\rRESET", "sa", "SUBITO"])
async def test_da_li_non_si_tocca_la_rete_del_processore(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry, frase: str
) -> None:
    await _avvia(hass, voce)
    prima = list(finto.ricevute)
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "manda", {"comando": frase}, blocking=True, return_response=True)
    assert [f for f in finto.ricevute[len(prima) :] if not f.startswith(("GV", "GM", "GL", "GS"))] == []


async def test_la_diagnostica_non_dice_l_indirizzo(
    hass: HomeAssistant, finto: ProcessoreFinto, voce: MockConfigEntry
) -> None:
    await _avvia(hass, voce, **PROGETTO)
    diagnostica = await async_get_config_entry_diagnostics(hass, voce)
    assert diagnostica["configurazione"][CONF_HOST] == "**REDACTED**"
    assert diagnostica["modello"] == "EX-440C"
    assert diagnostica["collegato"] is True
    assert diagnostica["avvisa_da_solo"] is True
    assert diagnostica["stato"]["volume 3 1"] == 0.0
    assert "127.0.0.1" not in str(diagnostica)
