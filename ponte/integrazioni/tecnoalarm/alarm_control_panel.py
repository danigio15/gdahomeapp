"""I pannelli d'allarme: uno per tutta la centrale, uno per ogni programma.

Nelle centrali Tecnoalarm il modo d'inserimento è il programma: «Totale»,
«Perimetrale», «Notte» sono gruppi di zone, ognuno col suo stato. Ogni
programma diventa un pannello con Inserisci (Fuori) e Inserisci escludendo le
zone aperte.

Il pannello della centrale mette insieme i programmi: Fuori, Casa e Notte
inseriscono i programmi scelti nelle opzioni (e disinseriscono gli altri),
Disinserisci li spegne tutti. Lo stato si legge confrontando i programmi
inseriti con quei tre gruppi: se non somiglia a nessuno è «personalizzato».

«Se imposto la centrale Tecnoalarm non mi fa inserire l'antifurto.» Con una
zona aperta — una finestra, ma anche il volumetrico davanti a chi sta
inserendo — la centrale si rifiuta, e i tre servizi di Home Assistant non hanno
modo di dire «inserisci lo stesso, escludendola». Il servizio
`tecnoalarm.inserisci` è quella risposta: lo stesso modo, con le zone aperte
escluse, deciso volta per volta da chi ha letto quali sono.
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

from . import protocollo as p
from .const import (
    CODICE_MAI,
    CODICE_SEMPRE,
    CONF_CODICE,
    CONF_CODICE_RICHIESTO,
    CONF_ESCLUDI_APERTE,
    CONF_PROGRAMMI_CASA,
    CONF_PROGRAMMI_FUORI,
    CONF_PROGRAMMI_NOTTE,
    DOMAIN,
    quando_il_codice,
)
from .coordinatore import CoordinatoreTecnoalarm, TecnoalarmConfigEntry
from .entita import EntitaTecnoalarm
from .riconosci import modi_predefiniti

PARALLEL_UPDATES = 1

SERVIZIO_INSERISCI = "inserisci"
MODI = ("fuori", "casa", "notte")


def modi_della_centrale(coordinatore: CoordinatoreTecnoalarm) -> dict[str, list[int]]:
    """I programmi di Fuori, Casa e Notte: dalle opzioni, o indovinati dai nomi."""
    anagrafica = coordinatore.anagrafica
    opzioni = coordinatore.config_entry.options
    predefiniti = modi_predefiniti(anagrafica.nomi_programmi, anagrafica.programmi_permessi)
    modi = {}
    for modo, chiave in (("fuori", CONF_PROGRAMMI_FUORI), ("casa", CONF_PROGRAMMI_CASA), ("notte", CONF_PROGRAMMI_NOTTE)):
        scelti = opzioni.get(chiave)
        elenco = predefiniti[modo] if scelti is None else [int(i) for i in scelti]
        modi[modo] = sorted(i for i in elenco if i in anagrafica.programmi_permessi)
    return modi


async def async_setup_entry(
    hass: HomeAssistant,
    entry: TecnoalarmConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    coordinatore = entry.runtime_data
    anagrafica = coordinatore.anagrafica
    nessun_nome = not any(anagrafica.nomi_programmi)
    entita: list[AlarmControlPanelEntity] = [PannelloCentrale(coordinatore)]
    entita.extend(
        PannelloProgramma(
            coordinatore,
            i,
            abilitato=i in anagrafica.programmi_permessi and (bool(anagrafica.nomi_programmi[i]) or nessun_nome),
        )
        for i in range(anagrafica.max_programmi)
    )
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


def _stato_programma(programma: p.StatoProgramma) -> AlarmControlPanelState:
    if programma.allarme:
        return AlarmControlPanelState.TRIGGERED
    if programma.preallarme:
        return AlarmControlPanelState.PENDING
    if programma.stato == p.DISINSERITO:
        return AlarmControlPanelState.DISARMED
    if programma.stato in p.IN_USCITA:
        return AlarmControlPanelState.ARMING
    if programma.stato in p.PARZIALI:
        return AlarmControlPanelState.ARMED_CUSTOM_BYPASS
    return AlarmControlPanelState.ARMED_AWAY


class _Pannello(EntitaTecnoalarm, AlarmControlPanelEntity):
    def __init__(self, coordinatore: CoordinatoreTecnoalarm, chiave: str) -> None:
        super().__init__(coordinatore, chiave)
        opzioni = coordinatore.config_entry.options
        quando = quando_il_codice(opzioni.get(CONF_CODICE_RICHIESTO))
        self._escludi_aperte: bool = opzioni.get(CONF_ESCLUDI_APERTE, False)
        # `code_format` dice alla plancia che un codice c'è, e quindi apre il
        # tastierino per disinserire; `code_arm_required` lo chiede anche per
        # inserire.
        self._codice_per_disinserire = quando != CODICE_MAI
        self._codice_per_inserire = quando == CODICE_SEMPRE
        self._attr_code_format = CodeFormat.NUMBER if self._codice_per_disinserire else None
        self._attr_code_arm_required = self._codice_per_inserire

    def _controlla_codice(self, codice: str | None, *, disinserire: bool = False) -> None:
        serve = self._codice_per_disinserire if disinserire else self._codice_per_inserire
        if serve and codice != self.coordinator.config_entry.data[CONF_CODICE]:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="codice_sbagliato")

    def _programmi(self) -> tuple[p.StatoProgramma, ...]:
        return self.coordinator.data.gruppi.programmi

    async def _metti(self, da_inserire: list[int], *, escludi: bool, da_disinserire: list[int] | None = None) -> None:
        async def comando(centrale: p.ClienteTecnoalarm) -> None:
            for i in da_disinserire or ():
                await centrale.disinserisci(i)
            for i in da_inserire:
                await centrale.inserisci(i, escludi_aperte=escludi)

        await self.coordinator.async_comanda(comando)


class PannelloProgramma(_Pannello):
    _attr_supported_features = AlarmControlPanelEntityFeature.ARM_AWAY | AlarmControlPanelEntityFeature.ARM_CUSTOM_BYPASS

    def __init__(self, coordinatore: CoordinatoreTecnoalarm, indice: int, *, abilitato: bool) -> None:
        super().__init__(coordinatore, f"programma_{indice}")
        self._indice = indice
        self._attr_name = coordinatore.anagrafica.nome_programma(indice)
        self._attr_entity_registry_enabled_default = abilitato

    @property
    def available(self) -> bool:
        return super().available and self._indice < len(self._programmi())

    @property
    def alarm_state(self) -> AlarmControlPanelState | None:
        return _stato_programma(self._programmi()[self._indice])

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        programma = self._programmi()[self._indice]
        return {
            "programma": self._indice + 1,
            "stato_centrale": p.NOMI_STATI_PROGRAMMA.get(programma.stato, programma.stato),
            "memoria_allarme": programma.memoria_allarme,
            "comandabile": self._indice in self.anagrafica.programmi_permessi,
        }

    async def async_alarm_disarm(self, code: str | None = None) -> None:
        self._controlla_codice(code, disinserire=True)
        await self._metti([], escludi=False, da_disinserire=[self._indice])

    async def async_alarm_arm_away(self, code: str | None = None) -> None:
        self._controlla_codice(code)
        await self._metti([self._indice], escludi=self._escludi_aperte)

    async def async_alarm_arm_custom_bypass(self, code: str | None = None) -> None:
        self._controlla_codice(code)
        await self._metti([self._indice], escludi=True)

    async def async_inserisci(self, modo: str = "fuori", escludi_aperte: bool = True, code: str | None = None) -> None:
        """Il programma è uno solo: il modo non sceglie niente."""
        self._controlla_codice(code)
        await self._metti([self._indice], escludi=escludi_aperte)


class PannelloCentrale(_Pannello):
    """Tutta la centrale: Fuori, Casa e Notte sono gruppi di programmi."""

    _attr_name = None  # prende il nome del dispositivo

    def __init__(self, coordinatore: CoordinatoreTecnoalarm) -> None:
        super().__init__(coordinatore, "centrale")
        self._modi = modi_della_centrale(coordinatore)
        funzioni = AlarmControlPanelEntityFeature(0)
        if self._modi["fuori"]:
            funzioni |= AlarmControlPanelEntityFeature.ARM_AWAY
        if self._modi["casa"]:
            funzioni |= AlarmControlPanelEntityFeature.ARM_HOME
        if self._modi["notte"]:
            funzioni |= AlarmControlPanelEntityFeature.ARM_NIGHT
        self._attr_supported_features = funzioni

    @property
    def alarm_state(self) -> AlarmControlPanelState | None:
        programmi = self._programmi()
        if any(prog.allarme for prog in programmi):
            return AlarmControlPanelState.TRIGGERED
        if any(prog.preallarme for prog in programmi):
            return AlarmControlPanelState.PENDING
        inseriti = {i for i, prog in enumerate(programmi) if prog.stato != p.DISINSERITO}
        if not inseriti:
            return AlarmControlPanelState.DISARMED
        if any(prog.stato in p.IN_USCITA for prog in programmi):
            return AlarmControlPanelState.ARMING
        for modo, stato in (
            ("fuori", AlarmControlPanelState.ARMED_AWAY),
            ("casa", AlarmControlPanelState.ARMED_HOME),
            ("notte", AlarmControlPanelState.ARMED_NIGHT),
        ):
            if self._modi[modo] and inseriti == set(self._modi[modo]):
                return stato
        return AlarmControlPanelState.ARMED_CUSTOM_BYPASS

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        anagrafica = self.anagrafica
        programmi = self._programmi()
        return {
            "programmi_inseriti": [
                anagrafica.nome_programma(i) for i, prog in enumerate(programmi) if prog.stato != p.DISINSERITO
            ],
            "programmi_in_allarme": [anagrafica.nome_programma(i) for i, prog in enumerate(programmi) if prog.allarme],
            "programmi_fuori": [anagrafica.nome_programma(i) for i in self._modi["fuori"]],
            "programmi_casa": [anagrafica.nome_programma(i) for i in self._modi["casa"]],
            "programmi_notte": [anagrafica.nome_programma(i) for i in self._modi["notte"]],
        }

    async def _modo(self, modo: str, codice: str | None, *, escludi: bool | None = None) -> None:
        self._controlla_codice(codice)
        voluti = self._modi[modo]
        programmi = self._programmi()
        comandabili = set(self.anagrafica.programmi_permessi)
        da_disinserire = [
            i for i, prog in enumerate(programmi) if prog.stato != p.DISINSERITO and i not in voluti and i in comandabili
        ]
        da_inserire = [i for i in voluti if programmi[i].stato == p.DISINSERITO]
        await self._metti(
            da_inserire,
            escludi=self._escludi_aperte if escludi is None else escludi,
            da_disinserire=da_disinserire,
        )

    async def async_alarm_disarm(self, code: str | None = None) -> None:
        self._controlla_codice(code, disinserire=True)
        comandabili = set(self.anagrafica.programmi_permessi)
        await self._metti(
            [],
            escludi=False,
            da_disinserire=[
                i for i, prog in enumerate(self._programmi()) if prog.stato != p.DISINSERITO and i in comandabili
            ],
        )

    async def async_alarm_arm_away(self, code: str | None = None) -> None:
        await self._modo("fuori", code)

    async def async_alarm_arm_home(self, code: str | None = None) -> None:
        await self._modo("casa", code)

    async def async_alarm_arm_night(self, code: str | None = None) -> None:
        await self._modo("notte", code)

    async def async_inserisci(self, modo: str = "fuori", escludi_aperte: bool = True, code: str | None = None) -> None:
        """Fuori, Casa o Notte, decidendo qui se le zone aperte si escludono."""
        if not self._modi.get(modo):
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="modo_senza_programmi",
                translation_placeholders={"modo": modo},
            )
        await self._modo(modo, code, escludi=escludi_aperte)
