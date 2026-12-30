"""Le prove girano dentro un Home Assistant vero; finte sono solo le centrali."""

from __future__ import annotations

from collections.abc import AsyncGenerator, Generator
from unittest.mock import patch

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.gdahome_antifurto.const import CONF_CODICE, CONF_MARCA, CONF_SSL, DOMAIN

from .centrale_elmax import PIN, CentraleElmaxFinta
from .centrale_hikvision import CentraleHikvisionFinta


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations: None) -> None:
    """Senza questo Home Assistant ignora custom_components."""


@pytest.fixture(autouse=True)
def senza_attese() -> Generator[None]:
    """I due secondi che si aspettano quando la centrale è occupata, qui no."""
    with patch("custom_components.gdahome_antifurto.marche.elmax.ATTESA_SE_OCCUPATA", 0):
        yield


@pytest.fixture
async def elmax(socket_enabled: None) -> AsyncGenerator[CentraleElmaxFinta]:
    """Una centrale Elmax finta in ascolto su 127.0.0.1, su una porta qualsiasi."""
    finta = CentraleElmaxFinta()
    await finta.avvia()
    yield finta
    await finta.ferma()


@pytest.fixture
async def hikvision(socket_enabled: None) -> AsyncGenerator[CentraleHikvisionFinta]:
    """Una centrale Hikvision finta in ascolto su 127.0.0.1, su una porta qualsiasi."""
    finta = CentraleHikvisionFinta()
    await finta.avvia()
    yield finta
    await finta.ferma()


@pytest.fixture
def voce_elmax(hass: HomeAssistant, elmax: CentraleElmaxFinta) -> MockConfigEntry:
    # In italiano, come la casa vera: gli entity_id vengono dai nomi tradotti.
    hass.config.language = "it"
    return MockConfigEntry(
        domain=DOMAIN,
        title="Elmax Video Box",
        unique_id=f"elmax:127.0.0.1:{elmax.porta}",
        data={CONF_MARCA: "elmax", "host": "127.0.0.1", "port": elmax.porta, CONF_SSL: False, CONF_CODICE: PIN},
    )
