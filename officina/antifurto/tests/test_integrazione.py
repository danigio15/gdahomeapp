"""L'integrazione dentro Home Assistant, contro la centrale finta.

Il telaio è lo stesso per tutte le marche: qui lo si prova con la Elmax.
"""

from __future__ import annotations

from homeassistant.components.alarm_control_panel import AlarmControlPanelEntityFeature, AlarmControlPanelState
from homeassistant.config_entries import SOURCE_USER, ConfigEntryState
from homeassistant.const import ATTR_ENTITY_ID, STATE_OFF, STATE_ON, STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.gdahome_antifurto.const import (
    CONF_CERTIFICATO,
    CONF_CODICE,
    CONF_CODICE_RICHIESTO,
    CONF_INTERVALLO,
    CONF_MARCA,
    CONF_SSL,
    DOMAIN,
)
from custom_components.gdahome_antifurto.diagnostics import async_get_config_entry_diagnostics

from .centrale_elmax import PIN, CentraleElmaxFinta

CENTRALE = "alarm_control_panel.elmax_video_box"
PORTA = "binary_sensor.elmax_video_box_porta_ingresso"
FINESTRA = "binary_sensor.elmax_video_box_finestra_cucina"
VOLUMETRICO = "binary_sensor.elmax_video_box_ir_soggiorno"


async def _avvia(hass: HomeAssistant, voce: MockConfigEntry) -> None:
    if voce.entry_id not in {v.entry_id for v in hass.config_entries.async_entries(DOMAIN)}:
        voce.add_to_hass(hass)
    assert await hass.config_entries.async_setup(voce.entry_id)
    await hass.async_block_till_done()
    assert voce.state is ConfigEntryState.LOADED


async def _rileggi(hass: HomeAssistant, voce: MockConfigEntry) -> None:
    await voce.runtime_data.async_refresh()
    await hass.async_block_till_done()


async def _servizio(hass: HomeAssistant, dominio: str, servizio: str, entita: str, **dati) -> None:
    await hass.services.async_call(dominio, servizio, {ATTR_ENTITY_ID: entita, **dati}, blocking=True)


def _dati(finta: CentraleElmaxFinta, **altri) -> dict:
    return {"host": "127.0.0.1", "port": finta.porta, CONF_SSL: False, CONF_CODICE: PIN, **altri}


# --- La configurazione ---------------------------------------------------------


async def test_configurazione_riuscita(hass: HomeAssistant, elmax: CentraleElmaxFinta) -> None:
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    # Prima la marca.
    assert risultato["type"] is FlowResultType.FORM
    assert risultato["step_id"] == "user"
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], {CONF_MARCA: "elmax"})
    # Poi il passo di quella marca, col suo nome.
    assert risultato["type"] is FlowResultType.FORM
    assert risultato["step_id"] == "elmax"
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], _dati(elmax))
    assert risultato["type"] is FlowResultType.CREATE_ENTRY
    assert risultato["title"] == "Elmax Video Box"
    assert risultato["data"] == {CONF_MARCA: "elmax", **_dati(elmax), CONF_CERTIFICATO: ""}
    assert risultato["result"].unique_id == f"elmax:127.0.0.1:{elmax.porta}"


@pytest.mark.parametrize(
    ("cambia", "errore"),
    [
        ({CONF_CODICE: "111111"}, {"base": "credenziali_sbagliate"}),
        ({"port": 9}, {"base": "cannot_connect"}),
    ],
)
async def test_configurazione_con_errori(hass: HomeAssistant, elmax: CentraleElmaxFinta, cambia, errore) -> None:
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], {CONF_MARCA: "elmax"})
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], {**_dati(elmax), **cambia})
    assert risultato["type"] is FlowResultType.FORM
    assert risultato["errors"] == errore
    # Corretto l'errore, si entra.
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], _dati(elmax))
    assert risultato["type"] is FlowResultType.CREATE_ENTRY


async def test_una_centrale_senza_aree_non_si_collega(hass: HomeAssistant, elmax: CentraleElmaxFinta) -> None:
    elmax.aree.clear()
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], {CONF_MARCA: "elmax"})
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], _dati(elmax))
    assert risultato["errors"] == {"base": "nessuna_area"}


async def test_una_centrale_che_la_marca_non_sa_usare_lo_dice(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Per esempio un modulo col firmware troppo nuovo: non un errore a caso.
    from custom_components.gdahome_antifurto.marche.elmax import Elmax
    from custom_components.gdahome_antifurto.modello import NonSiPuo

    async def leggi(self):
        raise NonSiPuo("firmware troppo nuovo")

    monkeypatch.setattr(Elmax, "leggi", leggi)
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], {CONF_MARCA: "elmax"})
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], _dati(elmax))
    assert risultato["errors"] == {"base": "non_supportata"}


async def test_la_stessa_centrale_non_si_collega_due_volte(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry
) -> None:
    await _avvia(hass, voce_elmax)
    risultato = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], {CONF_MARCA: "elmax"})
    risultato = await hass.config_entries.flow.async_configure(risultato["flow_id"], _dati(elmax))
    assert risultato["type"] is FlowResultType.ABORT
    assert risultato["reason"] == "already_configured"


async def test_il_pin_cambiato_chiede_di_riscriverlo(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry
) -> None:
    voce_elmax.add_to_hass(hass)
    hass.config_entries.async_update_entry(voce_elmax, data={**voce_elmax.data, CONF_CODICE: "111111"})
    assert not await hass.config_entries.async_setup(voce_elmax.entry_id)
    await hass.async_block_till_done()
    assert voce_elmax.state is ConfigEntryState.SETUP_ERROR
    procedure = hass.config_entries.flow.async_progress_by_handler(DOMAIN)
    assert [p["step_id"] for p in procedure] == ["reauth_confirm"]
    risultato = await hass.config_entries.flow.async_configure(procedure[0]["flow_id"], {CONF_CODICE: "222222"})
    assert risultato["errors"] == {"base": "credenziali_sbagliate"}
    risultato = await hass.config_entries.flow.async_configure(procedure[0]["flow_id"], {CONF_CODICE: PIN})
    assert risultato["type"] is FlowResultType.ABORT
    assert risultato["reason"] == "reauth_successful"
    await hass.async_block_till_done()
    assert voce_elmax.data[CONF_CODICE] == PIN
    assert voce_elmax.state is ConfigEntryState.LOADED


async def test_la_centrale_che_cambia_indirizzo(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry
) -> None:
    await _avvia(hass, voce_elmax)
    risultato = await voce_elmax.start_reconfigure_flow(hass)
    assert risultato["step_id"] == "reconfigure"
    risultato = await hass.config_entries.flow.async_configure(
        risultato["flow_id"], {"host": "127.0.0.1", "port": 9, CONF_SSL: False}
    )
    assert risultato["errors"] == {"base": "cannot_connect"}
    risultato = await hass.config_entries.flow.async_configure(
        risultato["flow_id"], {"host": "127.0.0.1", "port": elmax.porta, CONF_SSL: False}
    )
    assert risultato["type"] is FlowResultType.ABORT
    assert risultato["reason"] == "reconfigure_successful"
    # Il codice non si è chiesto e non si è perso.
    assert voce_elmax.data[CONF_CODICE] == PIN
    assert voce_elmax.unique_id == f"elmax:127.0.0.1:{elmax.porta}"


# --- Le entità -----------------------------------------------------------------


async def test_le_entita_di_una_centrale(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry, entity_registry: er.EntityRegistry
) -> None:
    elmax.apri(1)
    await _avvia(hass, voce_elmax)
    centrale = hass.states.get(CENTRALE)
    assert centrale.state == AlarmControlPanelState.DISARMED
    assert centrale.attributes["supported_features"] == (
        AlarmControlPanelEntityFeature.ARM_AWAY
        | AlarmControlPanelEntityFeature.ARM_HOME
        | AlarmControlPanelEntityFeature.ARM_NIGHT
    )
    # Un codice in memoria c'è: in Home Assistant non lo si chiede.
    assert centrale.attributes["code_format"] is None
    assert centrale.attributes["code_arm_required"] is False
    assert centrale.attributes["marca"] == "Elmax"
    # Con un'area sola c'è solo il pannello della centrale.
    pannelli = [
        e
        for e in er.async_entries_for_config_entry(entity_registry, voce_elmax.entry_id)
        if e.domain == "alarm_control_panel"
    ]
    assert [e.unique_id for e in pannelli] == [f"{voce_elmax.entry_id}_centrale"]

    # Le zone: una per quelle che la centrale mostra, con la classe dal nome.
    assert hass.states.get(PORTA).state == STATE_OFF
    assert hass.states.get(PORTA).attributes["device_class"] == "door"
    assert hass.states.get(FINESTRA).state == STATE_ON
    assert hass.states.get(FINESTRA).attributes["device_class"] == "window"
    assert hass.states.get(FINESTRA).attributes["zona"] == 1
    assert hass.states.get(FINESTRA).attributes["esclusa"] is False
    assert hass.states.get(VOLUMETRICO).attributes["device_class"] == "motion"
    assert hass.states.get("binary_sensor.elmax_video_box_riserva") is None
    # L'identificativo che il ponte cerca per trovarle.
    assert entity_registry.async_get(FINESTRA).unique_id == f"{voce_elmax.entry_id}_zona_1"
    assert hass.states.get("binary_sensor.elmax_video_box_collegamento").state == STATE_ON
    assert hass.states.get("binary_sensor.elmax_video_box_allarme").state == STATE_OFF


async def test_inserire_e_disinserire(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry
) -> None:
    await _avvia(hass, voce_elmax)
    for servizio, comando, stato in (
        ("alarm_arm_away", 4, AlarmControlPanelState.ARMED_AWAY),
        ("alarm_arm_home", 1, AlarmControlPanelState.ARMED_HOME),
        ("alarm_arm_night", 2, AlarmControlPanelState.ARMED_NIGHT),
    ):
        await _servizio(hass, "alarm_control_panel", servizio, CENTRALE)
        # Lo stato è già quello nuovo: dopo il comando si rilegge subito.
        assert hass.states.get(CENTRALE).state == stato
        assert elmax.comandi[-1][1:] == (comando, {"code": PIN})
        await _servizio(hass, "alarm_control_panel", "alarm_disarm", CENTRALE)
        assert hass.states.get(CENTRALE).state == AlarmControlPanelState.DISARMED


async def test_lo_stato_segue_la_centrale(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry
) -> None:
    await _avvia(hass, voce_elmax)
    elmax.aree[0].update(stato=3, statoSessione=2)
    await _rileggi(hass, voce_elmax)
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_CUSTOM_BYPASS
    elmax.aree[0].update(stato=4, statoSessione=3)
    await _rileggi(hass, voce_elmax)
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.TRIGGERED
    assert hass.states.get("binary_sensor.elmax_video_box_allarme").state == STATE_ON
    assert hass.states.get(CENTRALE).attributes["aree_in_allarme"] == ["Casa"]


async def test_con_una_zona_aperta_dice_quale(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry
) -> None:
    await _avvia(hass, voce_elmax)
    elmax.apri(1)
    elmax.apri(2)
    await _rileggi(hass, voce_elmax)
    with pytest.raises(HomeAssistantError) as no:
        await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
    # Questa marca le zone da qui non le esclude: la chiave lo dice, e la
    # plancia non propone «Inserisci escludendole».
    assert no.value.translation_domain == DOMAIN
    assert no.value.translation_key == "zone_aperte_e_basta"
    assert no.value.translation_placeholders == {
        "programma": "Elmax Video Box",
        "zone": "Finestra cucina, IR soggiorno",
    }
    assert elmax.comandi == []
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.DISARMED
    # E il servizio che esclude dice che qui non si può.
    with pytest.raises(HomeAssistantError) as no:
        await _servizio(hass, DOMAIN, "inserisci", CENTRALE, modo="fuori", escludi_aperte=True)
    assert no.value.translation_key == "comando_rifiutato"
    # Chiuse le zone, lo stesso servizio inserisce.
    elmax.apri(1, False)
    elmax.apri(2, False)
    await _rileggi(hass, voce_elmax)
    await _servizio(hass, DOMAIN, "inserisci", CENTRALE, modo="notte", escludi_aperte=True)
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_NIGHT


async def test_il_no_della_centrale_e_la_centrale_che_non_risponde(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry
) -> None:
    await _avvia(hass, voce_elmax)
    elmax.occupata = 10
    with pytest.raises(HomeAssistantError) as no:
        await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
    assert no.value.translation_key == "centrale_irraggiungibile"
    elmax.occupata = 0
    await elmax.ferma()
    with pytest.raises(HomeAssistantError) as no:
        await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
    assert no.value.translation_key == "centrale_irraggiungibile"
    await _rileggi(hass, voce_elmax)
    assert hass.states.get(CENTRALE).state == STATE_UNAVAILABLE
    # Il collegamento resta disponibile, e dice di no.
    assert hass.states.get("binary_sensor.elmax_video_box_collegamento").state == STATE_OFF


async def test_il_codice_chiesto_in_home_assistant(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry
) -> None:
    voce_elmax.add_to_hass(hass)
    hass.config_entries.async_update_entry(voce_elmax, options={CONF_CODICE_RICHIESTO: True})
    await _avvia(hass, voce_elmax)
    centrale = hass.states.get(CENTRALE)
    assert centrale.attributes["code_format"] == "number"
    assert centrale.attributes["code_arm_required"] is True
    # Senza codice lo ferma Home Assistant; con quello sbagliato, noi.
    with pytest.raises(ServiceValidationError):
        await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
    with pytest.raises(ServiceValidationError) as no:
        await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE, code="000000")
    assert no.value.translation_key == "codice_sbagliato"
    assert elmax.comandi == []
    await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE, code=PIN)
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_AWAY
    await _servizio(hass, DOMAIN, "inserisci", CENTRALE, modo="casa", escludi_aperte=False, code=PIN)
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_HOME


async def test_piu_aree(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry, entity_registry: er.EntityRegistry
) -> None:
    elmax.aggiungi_area("Garage")
    await _avvia(hass, voce_elmax)
    casa = "alarm_control_panel.elmax_video_box_casa"
    garage = "alarm_control_panel.elmax_video_box_garage"
    assert hass.states.get(casa).state == AlarmControlPanelState.DISARMED
    # Il garage ha solo il totale.
    assert hass.states.get(garage).attributes["supported_features"] == AlarmControlPanelEntityFeature.ARM_AWAY
    with pytest.raises(ServiceValidationError):
        await _servizio(hass, "alarm_control_panel", "alarm_arm_night", garage)
    with pytest.raises(ServiceValidationError) as no:
        await _servizio(hass, DOMAIN, "inserisci", garage, modo="notte", escludi_aperte=False)
    assert no.value.translation_key == "modo_non_previsto"
    assert elmax.comandi == []

    # Un'area sola inserita: la centrale intera è «su misura».
    await _servizio(hass, "alarm_control_panel", "alarm_arm_away", garage)
    assert hass.states.get(garage).state == AlarmControlPanelState.ARMED_AWAY
    assert hass.states.get(casa).state == AlarmControlPanelState.DISARMED
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_CUSTOM_BYPASS
    assert hass.states.get(CENTRALE).attributes["aree_inserite"] == ["Garage"]

    # Fuori dalla centrale le inserisce tutte; Notte solo quella che ce l'ha.
    await _servizio(hass, "alarm_control_panel", "alarm_arm_away", CENTRALE)
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.ARMED_AWAY
    await _servizio(hass, "alarm_control_panel", "alarm_disarm", CENTRALE)
    assert hass.states.get(CENTRALE).state == AlarmControlPanelState.DISARMED
    await _servizio(hass, "alarm_control_panel", "alarm_arm_night", CENTRALE)
    assert hass.states.get(casa).state == AlarmControlPanelState.ARMED_NIGHT
    assert hass.states.get(garage).state == AlarmControlPanelState.DISARMED


async def test_opzioni_e_diagnostica(
    hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry
) -> None:
    await _avvia(hass, voce_elmax)
    risultato = await hass.config_entries.options.async_init(voce_elmax.entry_id)
    assert risultato["step_id"] == "init"
    risultato = await hass.config_entries.options.async_configure(
        risultato["flow_id"], {CONF_INTERVALLO: 30, CONF_CODICE_RICHIESTO: False}
    )
    assert risultato["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert voce_elmax.runtime_data.update_interval.total_seconds() == 30

    diagnostica = await async_get_config_entry_diagnostics(hass, voce_elmax)
    testo = str(diagnostica)
    assert PIN not in testo
    assert "127.0.0.1" not in testo
    assert diagnostica["configurazione"][CONF_MARCA] == "elmax"
    assert [z["nome"] for z in diagnostica["quadro"]["zone"]] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]


def test_la_diagnostica_nasconde_anche_i_campi_del_cloud() -> None:
    # I campi delle marche dal cloud portano a un account: non escono mai.
    from custom_components.gdahome_antifurto.diagnostics import DA_NASCONDERE
    from custom_components.gdahome_antifurto.marche import MARCHE

    segreti = {"password", "utente", "host", "dominio", "codice", "passphrase", "pin", "id_"}
    for marca in MARCHE.values():
        for campo in marca.CAMPI:
            if campo.genere == "segreto" or campo.credenziale or any(p in campo.chiave for p in segreti):
                assert campo.chiave in DA_NASCONDERE, f"{marca.CHIAVE}: {campo.chiave} esce in chiaro"
    # Il PIN del modulo Comelit e il codice dell'installatore Lince compresi.
    assert {"pin_hub", "codice_installatore"} <= DA_NASCONDERE


async def test_si_scarica_pulita(hass: HomeAssistant, elmax: CentraleElmaxFinta, voce_elmax: MockConfigEntry) -> None:
    await _avvia(hass, voce_elmax)
    assert await hass.config_entries.async_unload(voce_elmax.entry_id)
    await hass.async_block_till_done()
    assert voce_elmax.state is ConfigEntryState.NOT_LOADED
    assert hass.states.get(CENTRALE).state == STATE_UNAVAILABLE
