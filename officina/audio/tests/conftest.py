"""Le prove girano dentro un Home Assistant vero; finto è solo il processore."""

from __future__ import annotations

from collections.abc import AsyncGenerator, Generator
from unittest.mock import patch

from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.gdahome_audio.const import CONF_MODELLO, DOMAIN

from .processore_finto import ProcessoreFinto


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations: None) -> None:
    """Senza questo Home Assistant ignora custom_components."""


@pytest.fixture(autouse=True)
def senza_attese() -> Generator[None]:
    """Dopo una caduta qui si riprova subito, e chi non risponde si aspetta poco."""
    with (
        patch("custom_components.gdahome_audio.centro.RIPROVE", (0.05,)),
        patch("custom_components.gdahome_audio.centro._ATTESA_DEGLI_AVVISI", 0.3),
        patch("custom_components.gdahome_audio.processore.ATTESA", 0.5),
    ):
        yield


@pytest.fixture
async def finto(socket_enabled: None) -> AsyncGenerator[ProcessoreFinto]:
    """Un EX-440C finto in ascolto su 127.0.0.1, su una porta qualsiasi."""
    processore = ProcessoreFinto()
    await processore.avvia()
    yield processore
    await processore.ferma()


@pytest.fixture
def voce(hass: HomeAssistant, finto: ProcessoreFinto) -> MockConfigEntry:
    # In italiano, come la casa vera: gli entity_id vengono dai nomi tradotti.
    hass.config.language = "it"
    return MockConfigEntry(
        domain=DOMAIN,
        title="Processore",
        unique_id=f"127.0.0.1:{finto.porta}",
        data={CONF_HOST: "127.0.0.1", CONF_PORT: finto.porta, CONF_MODELLO: "ex_440c"},
    )
