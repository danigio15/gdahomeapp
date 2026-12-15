"""La ricerca della centrale nella rete di casa."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator
import contextlib
from unittest.mock import patch

from homeassistant.core import HomeAssistant
import pytest

from custom_components.tecnoalarm import cerca

from .centrale_finta import CentraleFinta

# --- A chi si bussa -----------------------------------------------------------------


def test_una_rete_di_casa_tutta_tranne_home_assistant() -> None:
    indirizzi = cerca.indirizzi_da_provare([("192.168.1.10", 24)])
    assert len(indirizzi) == 253
    assert indirizzi[0] == "192.168.1.1"
    assert indirizzi[-1] == "192.168.1.254"
    assert "192.168.1.10" not in indirizzi


def test_una_rete_larga_si_stringe_attorno_a_home_assistant() -> None:
    indirizzi = cerca.indirizzi_da_provare([("10.20.30.40", 16)])
    assert len(indirizzi) == 253
    assert all(i.startswith("10.20.30.") for i in indirizzi)


def test_niente_internet_niente_loopback_niente_link_local() -> None:
    assert cerca.indirizzi_da_provare([("8.8.8.8", 24), ("127.0.0.1", 8), ("169.254.3.4", 16)]) == []


def test_reti_sbagliate_si_saltano() -> None:
    assert cerca.indirizzi_da_provare([("non-un-ip", 24), ("192.168.1.10", "x")]) == []


def test_due_schede_senza_doppioni_e_senza_gli_esclusi() -> None:
    indirizzi = cerca.indirizzi_da_provare(
        [("192.168.1.10", 24), ("192.168.1.11", 24), ("192.168.2.5", 24)], escludi=["192.168.1.50"]
    )
    assert len(indirizzi) == len(set(indirizzi))
    assert "192.168.1.50" not in indirizzi
    assert "192.168.1.11" not in indirizzi
    assert "192.168.2.1" in indirizzi


def test_mai_troppi_indirizzi() -> None:
    reti = [(f"192.168.{n}.1", 24) for n in range(10)]
    assert len(cerca.indirizzi_da_provare(reti)) == cerca.MASSIMO_INDIRIZZI


# --- Chi sembra una centrale -----------------------------------------------------------


@contextlib.asynccontextmanager
async def _servizio(cosa_fa) -> AsyncGenerator[int]:
    server = await asyncio.start_server(cosa_fa, "127.0.0.1", 0)
    try:
        yield server.sockets[0].getsockname()[1]
    finally:
        server.close()
        await server.wait_closed()


async def test_la_centrale_aspetta_in_silenzio(centrale: CentraleFinta) -> None:
    assert await cerca.sembra_una_centrale("127.0.0.1", centrale.porta, attesa_saluto=0.2)


async def test_chi_saluta_per_primo_non_e_una_centrale(socket_enabled: None) -> None:
    async def saluta(lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        scrittore.write(b"SSH-2.0-OpenSSH\r\n")
        await scrittore.drain()
        await asyncio.sleep(1)
        scrittore.close()

    async with _servizio(saluta) as porta:
        assert not await cerca.sembra_una_centrale("127.0.0.1", porta, attesa_saluto=0.5)


async def test_chi_chiude_subito_non_e_una_centrale(socket_enabled: None) -> None:
    async def chiude(lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        scrittore.close()

    async with _servizio(chiude) as porta:
        assert not await cerca.sembra_una_centrale("127.0.0.1", porta, attesa_saluto=0.5)


async def test_porta_chiusa(centrale: CentraleFinta) -> None:
    porta = centrale.porta
    await centrale.ferma()
    assert not await cerca.sembra_una_centrale("127.0.0.1", porta)


async def test_cerca_centrali_le_trova_e_le_mette_in_ordine(hass: HomeAssistant) -> None:
    async def reti(_hass: HomeAssistant) -> list[tuple[str, int]]:
        return [("192.168.1.10", 24)]

    provati: list[str] = []

    async def finta(indirizzo: str, porta: int) -> bool:
        provati.append(indirizzo)
        return indirizzo in {"192.168.1.30", "192.168.1.4", "192.168.1.50"}

    with patch.object(cerca, "_reti_di_casa", reti), patch.object(cerca, "sembra_una_centrale", finta):
        trovate = await cerca.cerca_centrali(hass, escludi={"192.168.1.50"})
    # In ordine di indirizzo, non di testo; quella gia' collegata non si prova.
    assert trovate == ["192.168.1.4", "192.168.1.30"]
    assert len(provati) == 252
    assert "192.168.1.50" not in provati


async def test_senza_reti_non_si_cerca(hass: HomeAssistant) -> None:
    async def nessuna(_hass: HomeAssistant) -> list[tuple[str, int]]:
        return []

    with patch.object(cerca, "_reti_di_casa", nessuna):
        assert await cerca.cerca_centrali(hass) == []


@pytest.mark.usefixtures("socket_enabled")
async def test_le_reti_di_casa_vengono_da_home_assistant(hass: HomeAssistant) -> None:
    schede = [
        {"enabled": True, "ipv4": [{"address": "192.168.1.10", "network_prefix": 24}]},
        {"enabled": False, "ipv4": [{"address": "10.0.0.2", "network_prefix": 8}]},
    ]
    with patch("homeassistant.components.network.async_get_adapters", return_value=schede):
        assert await cerca._reti_di_casa(hass) == [("192.168.1.10", 24)]
