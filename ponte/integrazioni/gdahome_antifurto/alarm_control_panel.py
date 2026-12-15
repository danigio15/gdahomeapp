"""I pannelli d'allarme: uno per tutta la centrale, uno per ogni area.

Con un'area sola c'è solo il pannello della centrale. Con più aree ce n'è
anche uno per ciascuna, e quello della centrale le comanda tutte insieme:
Fuori le inserisce tutte, Casa e Notte inseriscono quelle che quel modo ce
l'hanno, Disinserisci le spegne tutte.

`gdahome_antifurto.inserisci` è lo stesso inserimento, decidendo volta per
volta se le zone aperte si escludono: i tre servizi di Home Assistant non hanno
modo di dirlo. È il servizio che la plancia chiama dopo aver letto quali sono.
"""

from __future__ import annotations

from homeassistant.components.alarm_control_panel import (
    AlarmControlPanelEntity,
    AlarmControlPanelEntityFeature,
    AlarmControlPanelState,
    CodeFormat,
)
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv, entity_platform
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
import voluptuous as vol

from .const import CONF_CODICE, CONF_CODICE_RICHIESTO, DOMAIN, MODI
from .coordinatore import AntifurtoConfigEntry, CoordinatoreAntifurto
from .entita import EntitaAntifurto
from .modello import INSERITE, Area, StatoArea

PARALLEL_UPDATES = 1

SERVIZIO_INSERISCI = "inserisci"

_FUNZIONE = {
    "fuori": AlarmControlPanelEntityFeature.ARM_AWAY,
    "casa": AlarmControlPanelEntityFeature.ARM_HOME,
    "notte": AlarmControlPanelEntityFeature.ARM_NIGHT,
}
_STATO = {
    StatoArea.DISINSERITA: AlarmControlPanelState.DISARMED,
    StatoArea.FUORI: AlarmControlPanelState.ARMED_AWAY,
    StatoArea.CASA: AlarmControlPanelState.ARMED_HOME,
    StatoArea.NOTTE: AlarmControlPanelState.ARMED_NIGHT,
    StatoArea.PARZIALE: AlarmControlPanelState.ARMED_CUSTOM_BYPASS,
    StatoArea.IN_USCITA: AlarmControlPanelState.ARMING,
    StatoArea.IN_INGRESSO: AlarmControlPanelState.PENDING,
    StatoArea.ALLARME: AlarmControlPanelState.TRIGGERED,
}


async def async_setup_entry(
    hass: HomeAssistant,
    entry: AntifurtoConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    coordinatore = entry.runtime_data
    aree = coordinatore.data.aree
    entita: list[AlarmControlPanelEntity] = [PannelloCentrale(coordinatore)]
    if len(aree) > 1:
        entita.extend(PannelloArea(coordinatore, area) for area in aree)
    async_add_entities(entita)

    entity_platform.async_get_current_platform().async_register_entity_service(
        SERVIZIO_INSERISCI,
        {
            vol.Optional("modo", default="fuori"): vol.In(MODI),
            vol.Optional("escludi_aperte", default=True): cv.boolean,
            vol.Optional("code"): cv.string,
        },
        "async_inserisci",
    )


class _Pannello(EntitaAntifurto, AlarmControlPanelEntity):
    def __init__(self, coordinatore: CoordinatoreAntifurto, chiave: str) -> None:
        super().__init__(coordinatore, chiave)
        entry = coordinatore.config_entry
        self._memorizzato: str = str(entry.data.get(CONF_CODICE) or "")
        # Il codice si chiede in Home Assistant quando l'ha voluto chi abita,
        # o quando non ce n'è uno in memoria da dare alla centrale. Mai a una
        # marca che di codici non ne usa: non ci sarebbe con che confrontarlo.
        self._da_digitare: bool = coordinatore.marca.VUOLE_CODICE and (
            entry.options.get(CONF_CODICE_RICHIESTO, False) or not self._memorizzato
        )
        if self._da_digitare:
            self._attr_code_format = CodeFormat.NUMBER
            self._attr_code_arm_required = True
        else:
            self._attr_code_format = None
            self._attr_code_arm_required = False

    def _aree(self) -> list[Area]:
        raise NotImplementedError

    def _nome(self) -> str:
        raise NotImplementedError

    def _codice(self, digitato: str | None) -> str | None:
        """Il codice da dare alla centrale. Se in memoria ce n'è uno e si
        chiede di digitarlo, quello digitato deve essere quello."""
        digitato = (digitato or "").strip()
        if not self._da_digitare:
            return self._memorizzato or None
        if not digitato or (self._memorizzato and digitato != self._memorizzato):
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="codice_sbagliato")
        return digitato

    @property
    def supported_features(self) -> AlarmControlPanelEntityFeature:
        funzioni = AlarmControlPanelEntityFeature(0)
        for area in self._aree():
            for modo in area.modi:
                funzioni |= _FUNZIONE.get(modo, AlarmControlPanelEntityFeature(0))
        return funzioni

    @property
    def available(self) -> bool:
        return super().available and bool(self._aree())

    @property
    def alarm_state(self) -> AlarmControlPanelState | None:
        aree = self._aree()
        stati = {a.stato for a in aree}
        for urgente in (StatoArea.ALLARME, StatoArea.IN_INGRESSO):
            if urgente in stati:
                return _STATO[urgente]
        if not stati & (INSERITE | {StatoArea.IN_USCITA}):
            return AlarmControlPanelState.DISARMED
        if StatoArea.IN_USCITA in stati:
            return AlarmControlPanelState.ARMING
        # Tutte inserite allo stesso modo: è quel modo. Altrimenti è «su misura».
        if len(stati) == 1:
            return _STATO[next(iter(stati))]
        return AlarmControlPanelState.ARMED_CUSTOM_BYPASS

    async def _inserisci(self, modo: str, codice: str | None, *, escludi: bool = False) -> None:
        con_quel_modo = [a for a in self._aree() if modo in a.modi]
        if not con_quel_modo:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="modo_non_previsto",
                translation_placeholders={"modo": modo},
            )
        await self.coordinator.async_inserisci(
            con_quel_modo, modo, self._codice(codice), escludi_aperte=escludi, nome=self._nome()
        )

    async def async_alarm_disarm(self, code: str | None = None) -> None:
        await self.coordinator.async_disinserisci(self._aree(), self._codice(code), nome=self._nome())

    async def async_alarm_arm_away(self, code: str | None = None) -> None:
        await self._inserisci("fuori", code)

    async def async_alarm_arm_home(self, code: str | None = None) -> None:
        await self._inserisci("casa", code)

    async def async_alarm_arm_night(self, code: str | None = None) -> None:
        await self._inserisci("notte", code)

    async def async_inserisci(self, modo: str = "fuori", escludi_aperte: bool = True, code: str | None = None) -> None:
        await self._inserisci(modo, code, escludi=escludi_aperte)


class PannelloCentrale(_Pannello):
    """Tutta la centrale."""

    _attr_name = None  # prende il nome del dispositivo

    def __init__(self, coordinatore: CoordinatoreAntifurto) -> None:
        super().__init__(coordinatore, "centrale")

    def _aree(self) -> list[Area]:
        return list(self.coordinator.data.aree)

    def _nome(self) -> str:
        return self.coordinator.config_entry.title

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        aree = self._aree()
        return {
            "marca": type(self.coordinator.marca).NOME,
            "aree_inserite": [a.nome or a.id for a in aree if a.stato in INSERITE],
            "aree_in_allarme": [a.nome or a.id for a in aree if a.stato is StatoArea.ALLARME],
        }


class PannelloArea(_Pannello):
    """Una sola area, quando la centrale ne ha più d'una."""

    def __init__(self, coordinatore: CoordinatoreAntifurto, area: Area) -> None:
        super().__init__(coordinatore, f"area_{area.id}")
        self._id = area.id
        self._attr_name = area.nome or f"Area {area.id}"

    def _aree(self) -> list[Area]:
        area = self.coordinator.data.area(self._id)
        return [area] if area else []

    def _nome(self) -> str:
        return str(self._attr_name)
