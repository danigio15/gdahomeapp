"""Le prove girano dentro un Home Assistant vero; finta è solo la centrale."""

from __future__ import annotations

from collections.abc import AsyncGenerator, Generator
from unittest.mock import AsyncMock, patch

from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.tecnoalarm.const import CONF_APP_ID, CONF_CODICE, CONF_PASSPHRASE, DOMAIN

from .centrale_finta import CODICE_MASTER, PASSPHRASE, CentraleFinta


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations: None) -> None:
    """Senza questo Home Assistant ignora custom_components."""


@pytest.fixture(autouse=True)
def senza_attesa() -> Generator[None]:
    """La mezza secondo che la centrale vera vuole prima del cifrato, qui no."""
    with (
        patch("custom_components.tecnoalarm.protocollo.ATTESA_CIFRATURA", 0),
        patch("custom_components.tecnoalarm.coordinatore.ATTESA_NUOVO_TENTATIVO", 0),
    ):
        yield


@pytest.fixture(autouse=True)
def ricerca() -> Generator[AsyncMock]:
    """La ricerca in rete, finta: di serie non trova niente (e non bussa alla
    rete della macchina che fa le prove). Una prova le mette le centrali che
    vuole in `return_value`."""
    with patch("custom_components.tecnoalarm.config_flow.cerca_centrali", AsyncMock(return_value=[])) as finta:
        yield finta


@pytest.fixture
async def centrale(socket_enabled: None) -> AsyncGenerator[CentraleFinta]:
    """Una TP42 finta in ascolto su 127.0.0.1, su una porta qualsiasi."""
    finta = CentraleFinta()
    await finta.avvia()
    yield finta
    await finta.ferma()


@pytest.fixture
def voce(hass: HomeAssistant, centrale: CentraleFinta) -> MockConfigEntry:
    # In italiano, come la casa vera: gli entity_id vengono dai nomi tradotti.
    hass.config.language = "it"
    return MockConfigEntry(
        domain=DOMAIN,
        title="Tecnoalarm TP42",
        unique_id=f"127.0.0.1:{centrale.porta}",
        data={
            CONF_HOST: "127.0.0.1",
            CONF_PORT: centrale.porta,
            CONF_PASSPHRASE: PASSPHRASE,
            CONF_CODICE: CODICE_MASTER,
            CONF_APP_ID: 4321,
        },
    )
