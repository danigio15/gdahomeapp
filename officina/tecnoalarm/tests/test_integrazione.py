"""L'integrazione dentro Home Assistant, contro la centrale finta."""

from __future__ import annotations

from datetime import timedelta

from homeassistant.components.alarm_control_panel import AlarmControlPanelEntityFeature, AlarmControlPanelState
from homeassistant.config_entries import SOURCE_USER, ConfigEntryState
from homeassistant.const import ATTR_ENTITY_ID, CONF_HOST, CONF_PORT, STATE_OFF, STATE_ON, STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.tecnoalarm import protocollo as p
from custom_components.tecnoalarm.const import (
    CODICE_MAI,
    CODICE_SEMPRE,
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
)
from custom_components.tecnoalarm.diagnostics import async_get_config_entry_diagnostics

from .centrale_finta import CODICE_MASTER, CODICE_UTENTE, PASSPHRASE, CentraleFinta

CENTRALE = "alarm_control_panel.tecnoalarm_tp42"
TOTALE = "alarm_control_panel.tecnoalarm_tp42_totale"
PERIMETRALE = "alarm_control_panel.tecnoalarm_tp42_perimetrale"


async def _avvia(hass: HomeAssistant, voce: MockConfigEntry) -> None:
    voce.add_to_hass(hass)
    assert await hass.config_entries.async_setup(voce.entry_id)
    await hass.async_block_till_done()
    assert voce.state is ConfigEntryState.LOADED


async def _rileggi(hass: HomeAssistant, voce: MockConfigEntry) -> None:
    await voce.runtime_data.async_refresh()
    await hass.async_block_till_done()


async def _servizio(hass: HomeAssistant, dominio: str, servizio: str, entita: str, **dati) -> None:
    await hass.services.async_call(dominio, servizio, {ATTR_ENTITY_ID: entita, **dati}, blocking=True)


# --- La configurazione ---------------------------------------------------------


async def test_configurazione_riuscita(hass: HomeAssistant, centrale: CentraleFinta) -> None:
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    # Nessuna centrale trovata in rete: si scrive l'indirizzo a mano.
    assert risultato["type"] is FlowResultType.FORM
    assert risultato["step_id"] == "a_mano"
    risultato = await hass.config_entries.flow.async_configure(
        risultato["flow_id"],
        {CONF_HOST: "127.0.0.1", CONF_PORT: centrale.porta, CONF_PASSPHRASE: PASSPHRASE, CONF_CODICE: CODICE_MASTER},
    )
    assert risultato["type"] is FlowResultType.CREATE_ENTRY
    assert risultato["title"] == "Tecnoalarm TP42"
    assert 1 <= risultato["data"][CONF_APP_ID] <= 0xFFFF
    assert risultato["data"][CONF_CODICE] == CODICE_MASTER


@pytest.mark.parametrize(
    ("passphrase", "codice", "errore"),
    [
        ("sbagliata", CODICE_MASTER, {"base": "passphrase_sbagliata"}),
        (PASSPHRASE, "999999", {CONF_CODICE: "codice_sbagliato"}),
        (PASSPHRASE, "12ab", {CONF_CODICE: "codice_non_valido"}),
    ],
)
async def test_configurazione_con_errori(
    hass: HomeAssistant, centrale: CentraleFinta, passphrase: str, codice: str, errore: dict
) -> None:
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    risultato = await hass.config_entries.flow.async_configure(
        risultato["flow_id"],
        {CONF_HOST: "127.0.0.1", CONF_PORT: centrale.porta, CONF_PASSPHRASE: passphrase, CONF_CODICE: codice},
    )
    assert risultato["type"] is FlowResultType.FORM
    assert risultato["errors"] == errore


async def test_configurazione_senza_centrale(hass: HomeAssistant, centrale: CentraleFinta) -> None:
    porta = centrale.porta
    await centrale.ferma()
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    risultato = await hass.config_entries.flow.async_configure(
        risultato["flow_id"],
        {CONF_HOST: "127.0.0.1", CONF_PORT: porta, CONF_PASSPHRASE: PASSPHRASE, CONF_CODICE: CODICE_MASTER},
    )
    assert risultato["errors"] == {"base": "cannot_connect"}


async def test_la_stessa_centrale_due_volte(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    voce.add_to_hass(hass)
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    risultato = await hass.config_entries.flow.async_configure(
        risultato["flow_id"],
        {CONF_HOST: "127.0.0.1", CONF_PORT: centrale.porta, CONF_PASSPHRASE: PASSPHRASE, CONF_CODICE: CODICE_MASTER},
    )
    assert risultato["type"] is FlowResultType.ABORT
    assert risultato["reason"] == "already_configured"


async def test_la_centrale_trovata_in_rete(
    hass: HomeAssistant, centrale: CentraleFinta, ricerca, monkeypatch: pytest.MonkeyPatch
) -> None:
    # La centrale trovata si collega sulla porta di sempre: qui quella della finta.
    monkeypatch.setattr(p, "PORTA_PREDEFINITA", centrale.porta)
    ricerca.return_value = ["127.0.0.1", "192.168.1.77"]
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert risultato["type"] is FlowResultType.FORM
    assert risultato["step_id"] == "user"
    assert risultato["description_placeholders"] == {"quante": "2"}
    scelte = [o["value"] for o in risultato["data_schema"].schema["centrale"].config["options"]]
    assert scelte == ["127.0.0.1", "192.168.1.77", "cerca_ancora", "a_mano"]

    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], {"centrale": "127.0.0.1"})
    assert risultato["step_id"] == "credenziali"
    assert risultato["description_placeholders"] == {"host": "127.0.0.1"}

    risultato = await hass.config_entries.flow.async_configure(
        risultato["flow_id"], {CONF_PASSPHRASE: "sbagliata", CONF_CODICE: CODICE_MASTER}
    )
    assert risultato["step_id"] == "credenziali"
    assert risultato["errors"] == {"base": "passphrase_sbagliata"}

    risultato = await hass.config_entries.flow.async_configure(
        risultato["flow_id"], {CONF_PASSPHRASE: PASSPHRASE, CONF_CODICE: CODICE_MASTER}
    )
    assert risultato["type"] is FlowResultType.CREATE_ENTRY
    assert risultato["title"] == "Tecnoalarm TP42"
    assert risultato["data"][CONF_HOST] == "127.0.0.1"
    assert risultato["data"][CONF_PORT] == centrale.porta


async def test_cerca_di_nuovo_e_a_mano(hass: HomeAssistant, ricerca) -> None:
    ricerca.return_value = ["192.168.1.77"]
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert ricerca.await_count == 1

    ricerca.return_value = ["192.168.1.77", "192.168.1.78"]
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], {"centrale": "cerca_ancora"})
    assert ricerca.await_count == 2
    assert risultato["step_id"] == "user"
    assert risultato["description_placeholders"] == {"quante": "2"}

    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], {"centrale": "a_mano"})
    assert risultato["step_id"] == "a_mano"
    assert risultato["errors"] == {}


async def test_la_ricerca_salta_le_centrali_gia_collegate(hass: HomeAssistant, ricerca, voce) -> None:
    voce.add_to_hass(hass)
    await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert ricerca.await_args.kwargs["escludi"] == {"127.0.0.1"}


# --- Le entità ------------------------------------------------------------------


async def test_tutte_le_zone_e_i_rilevatori(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    registro = er.async_get(hass)

    attese = {
        "binary_sensor.tecnoalarm_tp42_porta_ingresso": "door",
        "binary_sensor.tecnoalarm_tp42_finestra_cucina": "window",
        "binary_sensor.tecnoalarm_tp42_ir_soggiorno": "motion",
        "binary_sensor.tecnoalarm_tp42_volum_camera": "motion",
        "binary_sensor.tecnoalarm_tp42_fumo_cucina": "smoke",
    }
    for entita, classe in attese.items():
        stato = hass.states.get(entita)
        assert stato is not None, entita
        assert stato.state == STATE_OFF
        assert stato.attributes["device_class"] == classe

    # Tutte le 42 zone della TP42 ci sono; quelle senza nome partono spente.
    zone = [
        e
        for e in er.async_entries_for_config_entry(registro, voce.entry_id)
        if e.domain == "binary_sensor" and "_zona_" in e.unique_id
    ]
    assert len(zone) == 42
    assert sum(1 for e in zone if e.disabled_by is None) == 5
    sesta = registro.async_get_entity_id("binary_sensor", DOMAIN, f"{voce.entry_id}_zona_5")
    assert registro.async_get(sesta).disabled_by is er.RegistryEntryDisabler.INTEGRATION

    # Programmi: Totale, Perimetrale e Notte accesi, gli altri cinque spenti.
    programmi = [
        e for e in er.async_entries_for_config_entry(registro, voce.entry_id) if "_programma_" in e.unique_id
    ]
    assert len(programmi) == 8
    assert sorted(e.original_name for e in programmi if e.disabled_by is None) == ["Notte", "Perimetrale", "Totale"]

    # Telecomandi con nome, esclusioni (master) presenti ma spente.
    assert hass.states.get("switch.tecnoalarm_tp42_cancello").state == STATE_OFF
    esclusione = registro.async_get_entity_id("switch", DOMAIN, f"{voce.entry_id}_esclusione_0")
    assert registro.async_get(esclusione).disabled_by is er.RegistryEntryDisabler.INTEGRATION

    assert hass.states.get("binary_sensor.tecnoalarm_tp42_collegamento").state == STATE_ON
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_alimentazione_di_rete").state == STATE_ON
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.DISARMED


async def test_le_zone_si_aprono(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    centrale.stato.aperte = {1, 2}
    await _rileggi(hass, voce)
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_finestra_cucina").state == STATE_ON
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_ir_soggiorno").state == STATE_ON
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_porta_ingresso").state == STATE_OFF
    aperte = hass.states.get("sensor.tecnoalarm_tp42_zone_aperte")
    assert aperte.state == "2"
    assert aperte.attributes["zone"] == ["Finestra cucina", "IR soggiorno"]


async def test_fuori_casa_notte_e_disinserisci(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    stato = hass.states.get(CENTRALE)
    funzioni = AlarmControlPanelEntityFeature(stato.attributes["supported_features"])
    assert funzioni == (
        AlarmControlPanelEntityFeature.ARM_AWAY
        | AlarmControlPanelEntityFeature.ARM_HOME
        | AlarmControlPanelEntityFeature.ARM_NIGHT
    )
    # Di serie il codice serve per disinserire, non per inserire.
    assert stato.attributes["code_format"] == "number"
    assert stato.attributes["code_arm_required"] is False
    assert stato.attributes["programmi_fuori"] == ["Totale"]
    assert stato.attributes["programmi_casa"] == ["Perimetrale"]
    assert stato.attributes["programmi_notte"] == ["Notte"]

    await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
    assert centrale.stato.programmi[:3] == [p.INSERITO, 0, 0]
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_AWAY
    assert hass.states.get(TOTALE).state == AlarmControlPanelState.ARMED_AWAY

    # Da Fuori a Casa: il Totale si spegne, il Perimetrale si accende.
    await _servizio(hass, "alarm_control_panel", "alarm_arm_home", CENTRALE)
    assert centrale.stato.programmi[:3] == [0, p.INSERITO, 0]
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_HOME

    await _servizio(hass, "alarm_control_panel", "alarm_arm_night", CENTRALE)
    assert centrale.stato.programmi[:3] == [0, 0, p.INSERITO]
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_NIGHT

    # Due programmi insieme, dalla tastiera: non è nessuno dei tre modi.
    centrale.stato.programmi[1] = p.INSERITO
    await _rileggi(hass, voce)
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_CUSTOM_BYPASS

    await _servizio(hass, "alarm_control_panel", "alarm_disarm", CENTRALE, code=CODICE_MASTER)
    assert centrale.stato.programmi == [0] * 8
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.DISARMED


async def test_inserire_con_una_finestra_aperta(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    centrale.stato.aperte = {1}
    with pytest.raises(HomeAssistantError) as errore:
        await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
    assert errore.value.translation_key == "zone_aperte"
    assert errore.value.translation_placeholders == {"programma": "Totale", "zone": "Finestra cucina"}
    assert centrale.stato.programmi[0] == p.DISINSERITO

    # Il programma da solo si inserisce escludendo la finestra.
    await _servizio(hass, "alarm_control_panel", "alarm_arm_custom_bypass", TOTALE)
    assert centrale.stato.programmi[0] == p.PARZIALE
    assert hass.states.get(TOTALE).state == AlarmControlPanelState.ARMED_CUSTOM_BYPASS


async def test_un_nak_della_centrale_si_spiega_col_nome_del_programma(
    hass: HomeAssistant, centrale: CentraleFinta, voce, monkeypatch
) -> None:
    """«La centrale ha rifiutato il comando: … ha rifiutato la richiesta (NAK)»."""
    monkeypatch.setattr(p, "ATTESA_RIPROVA", 0)
    await _avvia(hass, voce)
    centrale.stato.nak_ai_comandi = 2
    centrale.stato.generale.add((0, 5))  # anomalia in corso
    with pytest.raises(HomeAssistantError) as errore:
        await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
    assert errore.value.translation_key == "comando_rifiutato"
    assert errore.value.translation_placeholders == {"errore": "«Totale», perché segnala che c'è un'anomalia."}
    assert centrale.stato.programmi[0] == p.DISINSERITO

    # Un NAK solo: si riprova e si inserisce.
    centrale.stato.nak_ai_comandi = 1
    await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
    assert centrale.stato.programmi[0] == p.INSERITO


async def test_inserire_lo_stesso_escludendo_le_zone_aperte(
    hass: HomeAssistant, centrale: CentraleFinta, voce
) -> None:
    """«Non mi fa inserire»: con una zona aperta si può dire «escludila»."""
    await _avvia(hass, voce)
    centrale.stato.aperte = {1}
    with pytest.raises(HomeAssistantError) as errore:
        await _servizio(hass, "alarm_control_panel", "alarm_arm_night", CENTRALE)
    assert errore.value.translation_key == "zone_aperte"
    assert centrale.stato.programmi[:3] == [0, 0, 0]

    # Senza escludere, il servizio nostro si rifiuta allo stesso modo.
    with pytest.raises(HomeAssistantError) as errore:
        await _servizio(hass, DOMAIN, "inserisci", CENTRALE, modo="notte", escludi_aperte=False)
    assert errore.value.translation_key == "zone_aperte"
    assert centrale.stato.programmi[:3] == [0, 0, 0]

    # Escludendo, la Notte si inserisce: parziale, perché una zona è fuori.
    await _servizio(hass, DOMAIN, "inserisci", CENTRALE, modo="notte")
    assert centrale.stato.programmi[:3] == [0, 0, p.PARZIALE]

    # Da Notte a Fuori: la Notte si spegne, il Totale si accende escludendo.
    await _servizio(hass, DOMAIN, "inserisci", CENTRALE, modo="fuori", escludi_aperte=True)
    assert centrale.stato.programmi[:3] == [p.PARZIALE, 0, 0]

    # Un programma da solo: il modo non sceglie niente.
    await _servizio(hass, "alarm_control_panel", "alarm_disarm", CENTRALE, code=CODICE_MASTER)
    await _servizio(hass, DOMAIN, "inserisci", PERIMETRALE)
    assert centrale.stato.programmi[:3] == [0, p.PARZIALE, 0]


async def test_inserisci_un_modo_senza_programmi(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    voce.add_to_hass(hass)
    hass.config_entries.async_update_entry(voce, options={**voce.options, CONF_PROGRAMMI_CASA: []})
    await _avvia(hass, voce)
    with pytest.raises(ServiceValidationError) as errore:
        await _servizio(hass, DOMAIN, "inserisci", CENTRALE, modo="casa")
    assert errore.value.translation_key == "modo_senza_programmi"
    with pytest.raises(Exception):
        await _servizio(hass, DOMAIN, "inserisci", CENTRALE, modo="vacanza")
    assert centrale.stato.programmi == [0] * 8


async def test_uscita_e_allarme(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    centrale.stato.programmi[0] = p.USCITA
    await _rileggi(hass, voce)
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMING
    assert voce.runtime_data.update_interval.total_seconds() == 3  # mentre si esce, si guarda più spesso

    centrale.stato.programmi[0] = p.INSERITO
    centrale.stato.allarmi = {0}
    await _rileggi(hass, voce)
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.TRIGGERED
    assert hass.states.get(TOTALE).state == AlarmControlPanelState.TRIGGERED
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_allarme").state == STATE_ON
    assert voce.runtime_data.update_interval.total_seconds() == 10


async def test_lo_stato_della_centrale(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    centrale.stato.generale = {(0, 3), (0, 4), (0, 2), (5, 4)}  # rete, sabotaggio, batteria, sirena esterna
    await _rileggi(hass, voce)
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_alimentazione_di_rete").state == STATE_OFF
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_sabotaggio").state == STATE_ON
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_batteria").state == STATE_ON
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_sirena_esterna").state == STATE_ON
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_sirena_interna").state == STATE_OFF


async def test_telecomandi(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    await _servizio(hass, "switch", "turn_on", "switch.tecnoalarm_tp42_cancello")
    assert centrale.stato.telecomandi[0] is True
    assert hass.states.get("switch.tecnoalarm_tp42_cancello").state == STATE_ON
    await _servizio(hass, "switch", "turn_off", "switch.tecnoalarm_tp42_cancello")
    assert centrale.stato.telecomandi[0] is False


async def test_escludere_una_zona(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    # L'esclusione parte disabilitata: la si accende prima, come dal registro.
    voce.add_to_hass(hass)
    er.async_get(hass).async_get_or_create(
        "switch", DOMAIN, f"{voce.entry_id}_esclusione_1", config_entry=voce, suggested_object_id="esclusione_finestra"
    )
    assert await hass.config_entries.async_setup(voce.entry_id)
    await hass.async_block_till_done()
    await _servizio(hass, "switch", "turn_on", "switch.esclusione_finestra")
    assert 1 in centrale.stato.escluse
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_finestra_cucina").attributes["esclusa"] is True
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_zone_escluse").state == STATE_ON


async def test_codice_utente_senza_master(hass: HomeAssistant, centrale: CentraleFinta) -> None:
    voce = MockConfigEntry(
        domain=DOMAIN,
        unique_id="utente",
        data={
            CONF_HOST: "127.0.0.1",
            CONF_PORT: centrale.porta,
            CONF_PASSPHRASE: PASSPHRASE,
            CONF_CODICE: CODICE_UTENTE,
            CONF_APP_ID: 7,
        },
    )
    await _avvia(hass, voce)
    registro = er.async_get(hass)
    voci = er.async_entries_for_config_entry(registro, voce.entry_id)
    # Niente esclusioni né telecomandi: il codice non li comanda.
    assert not [e for e in voci if e.domain == "switch"]
    # Il codice comanda Totale e Perimetrale: la Notte resta fuori dai modi.
    stato = hass.states.get(CENTRALE)
    assert stato.attributes["programmi_notte"] == []
    assert not stato.attributes["supported_features"] & AlarmControlPanelEntityFeature.ARM_NIGHT


async def test_opzioni(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    risultato = await hass.config_entries.options.async_init(voce.entry_id)
    assert risultato["type"] is FlowResultType.FORM
    risultato = await hass.config_entries.options.async_configure(
        risultato["flow_id"],
        {
            CONF_INTERVALLO: 20.0,
            CONF_TIENI_APERTA: False,
            CONF_PROGRAMMI_FUORI: ["0", "1"],
            CONF_PROGRAMMI_CASA: [],
            CONF_PROGRAMMI_NOTTE: ["2"],
            CONF_ESCLUDI_APERTE: True,
            CONF_CODICE_RICHIESTO: CODICE_SEMPRE,
        },
    )
    assert risultato["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert voce.options[CONF_INTERVALLO] == 20

    stato = hass.states.get(CENTRALE)
    assert stato.attributes["code_format"] == "number"
    assert not stato.attributes["supported_features"] & AlarmControlPanelEntityFeature.ARM_HOME

    with pytest.raises(ServiceValidationError):
        await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE, code="000000")
    assert centrale.stato.programmi[0] == p.DISINSERITO

    # Con una finestra aperta ora si inserisce lo stesso, escludendola.
    centrale.stato.aperte = {1}
    await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE, code=CODICE_MASTER)
    assert centrale.stato.programmi[:2] == [p.PARZIALE, p.PARZIALE]
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_AWAY


async def test_il_codice_serve_per_disinserire(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    """«Non si è aperto il tastierino per il codice in disinserimento»."""
    await _avvia(hass, voce)
    stato = hass.states.get(CENTRALE)
    # `code_format` apre il tastierino della plancia per disinserire; per
    # inserire no, come sulla tastiera della centrale.
    assert stato.attributes["code_format"] == "number"
    assert stato.attributes["code_arm_required"] is False

    await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
    assert centrale.stato.programmi[0] == p.INSERITO

    for codice in ({}, {"code": "000000"}):
        with pytest.raises(ServiceValidationError):
            await _servizio(hass, "alarm_control_panel", "alarm_disarm", CENTRALE, **codice)
        with pytest.raises(ServiceValidationError):
            await _servizio(hass, "alarm_control_panel", "alarm_disarm", TOTALE, **codice)
    assert centrale.stato.programmi[0] == p.INSERITO

    await _servizio(hass, "alarm_control_panel", "alarm_disarm", CENTRALE, code=CODICE_MASTER)
    assert centrale.stato.programmi[0] == p.DISINSERITO


@pytest.mark.parametrize(
    ("salvato", "formato", "per_inserire"),
    [
        (True, "number", True),  # il vecchio «Chiedi il codice» acceso
        (False, "number", False),  # il vecchio spento: il codice per disinserire
        (CODICE_SEMPRE, "number", True),
        (CODICE_MAI, None, False),
    ],
)
async def test_quando_il_codice_dalle_opzioni(
    hass: HomeAssistant, centrale: CentraleFinta, voce, salvato, formato, per_inserire
) -> None:
    voce.add_to_hass(hass)
    hass.config_entries.async_update_entry(voce, options={CONF_CODICE_RICHIESTO: salvato})
    await _avvia(hass, voce)
    stato = hass.states.get(CENTRALE)
    assert stato.attributes["code_format"] == formato
    assert stato.attributes["code_arm_required"] is per_inserire
    if formato is None:
        await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
        await _servizio(hass, "alarm_control_panel", "alarm_disarm", CENTRALE)
        assert centrale.stato.programmi[0] == p.DISINSERITO


async def test_i_nomi_si_leggono_una_volta(hass: HomeAssistant, centrale: CentraleFinta, voce, hass_storage) -> None:
    await _avvia(hass, voce)
    assert hass_storage[f"{DOMAIN}.{voce.entry_id}"]["data"]["nomi_zone"][0] == "Porta ingresso"
    assert await hass.config_entries.async_unload(voce.entry_id)

    # Senza la centrale che dice i nomi, al riavvio vengono dall'archivio.
    from custom_components.tecnoalarm import coordinatore as c

    async def vietato(*_args, **_kwargs):
        raise AssertionError("i nomi dovevano venire dall'archivio")

    originale = p.ClienteTecnoalarm.nome
    p.ClienteTecnoalarm.nome = vietato
    try:
        assert await hass.config_entries.async_setup(voce.entry_id)
        await hass.async_block_till_done()
    finally:
        p.ClienteTecnoalarm.nome = originale
    assert voce.state is ConfigEntryState.LOADED
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_porta_ingresso") is not None
    assert c.VERSIONE_ARCHIVIO == 1


async def test_rileggi_la_centrale(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    from . import centrale_finta

    await _avvia(hass, voce)
    # L'installatore dà un nome alla sesta zona.
    try:
        centrale_finta.NOMI_ZONE[5] = "Finestra bagno"
        await _servizio(hass, "button", "press", "button.tecnoalarm_tp42_rileggi_la_centrale")
        await hass.async_block_till_done()
    finally:
        centrale_finta.NOMI_ZONE[5] = ""
    registro = er.async_get(hass)
    sesta = registro.async_get(registro.async_get_entity_id("binary_sensor", DOMAIN, f"{voce.entry_id}_zona_5"))
    assert sesta.original_name == "Finestra bagno"
    assert sesta.original_device_class == "window"


async def test_una_connessione_chiusa_si_riprova_subito(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    coordinatore = voce.runtime_data
    prima = centrale.stato.connessioni
    centrale.stato.aperte = {1}
    centrale.stato.chiudi_le_prossime = 1
    await _rileggi(hass, voce)
    assert centrale.stato.connessioni == prima + 2
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_finestra_cucina").state == STATE_ON
    assert coordinatore.letture_fallite_di_fila == 0
    assert coordinatore.update_interval == timedelta(seconds=10)


async def test_un_giro_perso_tiene_gli_ultimi_stati(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    coordinatore = voce.runtime_data
    centrale.stato.aperte = {1}
    centrale.stato.chiudi_le_prossime = 2
    await _rileggi(hass, voce)
    # Niente «non disponibile» per un giro perso: si tengono gli ultimi stati
    # e si riprova fra due secondi.
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_finestra_cucina").state == STATE_OFF
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_collegamento").state == STATE_ON
    assert coordinatore.letture_fallite_di_fila == 1
    assert coordinatore.ultimo_errore
    assert coordinatore.update_interval == timedelta(seconds=2)
    await _rileggi(hass, voce)
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_finestra_cucina").state == STATE_ON
    assert coordinatore.letture_fallite_di_fila == 0
    assert coordinatore.update_interval == timedelta(seconds=10)


async def test_in_uscita_si_tollera_di_meno(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    coordinatore = voce.runtime_data
    centrale.stato.programmi[0] = p.USCITA
    await _rileggi(hass, voce)
    assert coordinatore.update_interval == timedelta(seconds=3)
    await centrale.ferma()
    await _rileggi(hass, voce)
    assert hass.states.get(CENTRALE).state != STATE_UNAVAILABLE
    # Mentre si esce si legge ogni 3 secondi: tre secondi e venti, non dieci.
    coordinatore.ultima_lettura_riuscita -= 24
    await _rileggi(hass, voce)
    assert hass.states.get(CENTRALE).state == STATE_UNAVAILABLE


async def test_diagnostica_senza_indirizzo_negli_errori(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    await centrale.ferma()
    await _rileggi(hass, voce)
    diagnostica = await async_get_config_entry_diagnostics(hass, voce)
    errore = diagnostica["letture"]["ultimo_errore"]
    assert errore
    assert "127.0.0.1" not in errore
    assert diagnostica["letture"]["fallite_di_fila"] == 1


async def test_centrale_che_sparisce(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    await centrale.ferma()
    await _rileggi(hass, voce)
    # Un giro solo non basta: la centrale può essere occupata un attimo.
    assert hass.states.get(CENTRALE).state != STATE_UNAVAILABLE
    # Quando tace da più di un intervallo e venti secondi, si arrende.
    voce.runtime_data.ultima_lettura_riuscita -= 31
    await _rileggi(hass, voce)
    assert hass.states.get(CENTRALE).state == STATE_UNAVAILABLE
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_porta_ingresso").state == STATE_UNAVAILABLE
    assert hass.states.get("binary_sensor.tecnoalarm_tp42_collegamento").state == STATE_OFF
    # Home Assistant non manda comandi a un'entità non disponibile; il
    # coordinatore, se ci prova, dice perché non va.
    with pytest.raises(HomeAssistantError) as errore:
        await voce.runtime_data.async_comanda(lambda centrale: centrale.disinserisci(0))
    assert errore.value.translation_key == "centrale_irraggiungibile"


async def test_codice_cambiato_chiede_le_credenziali(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    # Qualcuno ha cancellato il codice dalla centrale: la centrale lo rifiuta.
    voce.runtime_data.cliente._codice = "654321"
    await _rileggi(hass, voce)
    flussi = hass.config_entries.flow.async_progress()
    assert [f["context"]["source"] for f in flussi] == ["reauth"]

    risultato = await hass.config_entries.flow.async_configure(
        flussi[0]["flow_id"], {CONF_PASSPHRASE: PASSPHRASE, CONF_CODICE: CODICE_MASTER}
    )
    assert risultato["type"] is FlowResultType.ABORT
    assert risultato["reason"] == "reauth_successful"
    assert voce.data[CONF_CODICE] == CODICE_MASTER


async def test_diagnostica_senza_segreti(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    await _avvia(hass, voce)
    diagnostica = await async_get_config_entry_diagnostics(hass, voce)
    assert diagnostica["ultimo_rifiuto"] is None
    letture = diagnostica["letture"]
    assert letture["riuscite"] >= 1
    assert letture["fallite"] == 0
    assert letture["durata_ultima_lettura_s"] is not None
    assert letture["intervallo_attuale_s"] == 10
    assert letture["connessione_tenuta_aperta"] is False
    testo = str(diagnostica)
    assert PASSPHRASE not in testo
    assert CODICE_MASTER not in testo
    assert diagnostica["anagrafica"]["modello"] == "TP42"
    assert len(diagnostica["stato"]["zone"]) == 42


async def test_si_scarica_e_si_chiude(hass: HomeAssistant, centrale: CentraleFinta, voce) -> None:
    voce.add_to_hass(hass)
    hass.config_entries.async_update_entry(voce, options={CONF_TIENI_APERTA: True})
    assert await hass.config_entries.async_setup(voce.entry_id)
    await hass.async_block_till_done()
    cliente = voce.runtime_data.cliente
    assert cliente.collegato  # tenuta aperta fra un giro e l'altro
    assert await hass.config_entries.async_unload(voce.entry_id)
    assert not cliente.collegato
