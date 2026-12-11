"""Home Assistant 2026.12: `async_get_device` e' deprecata (smette nella 2027.8).

Il dispositivo di troppo della prima versione si cerca con `async_get_devices`
dove c'e', e con la via di prima sugli Home Assistant che non la conoscono.
Il registro qui e' finto: serve vedere quale delle due strade si prende.
"""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest

pytest.importorskip(
    "homeassistant", reason="serve Home Assistant per caricare l'integrazione"
)

from custom_components.dashboardmodern import (  # noqa: E402
    _dispositivi_con_identificativo,
)

CHIAVE = ("dashboardmodern", "vecchio")


class _RegistroDiPrima:
    """Un Home Assistant di prima della 2026.12: solo `async_get_device`."""

    def __init__(self, dispositivo: Any | None) -> None:
        self._dispositivo = dispositivo

    def async_get_device(self, *, identifiers: set[tuple[str, str]]) -> Any | None:
        assert identifiers == {CHIAVE}
        return self._dispositivo


class _RegistroNuovo(_RegistroDiPrima):
    """Dalla 2026.12: c'e' `async_get_devices`, la vecchia non va toccata."""

    def __init__(self, dispositivi: list[Any]) -> None:
        super().__init__(None)
        self._dispositivi = dispositivi

    def async_get_device(self, **_: Any) -> Any:
        raise AssertionError("async_get_device e' deprecata: non si usa piu'")

    def async_get_devices(self, *, identifiers: set[tuple[str, str]]) -> list[Any]:
        assert identifiers == {CHIAVE}
        return list(self._dispositivi)


def test_sul_nuovo_si_usa_l_elenco_e_si_prendono_tutti() -> None:
    uno, due = SimpleNamespace(id="a"), SimpleNamespace(id="b")
    assert _dispositivi_con_identificativo(_RegistroNuovo([uno, due]), CHIAVE) == [
        uno,
        due,
    ]


def test_sul_nuovo_senza_dispositivo_non_c_e_niente() -> None:
    assert _dispositivi_con_identificativo(_RegistroNuovo([]), CHIAVE) == []


def test_su_quello_di_prima_si_resta_sulla_via_vecchia() -> None:
    uno = SimpleNamespace(id="a")
    assert _dispositivi_con_identificativo(_RegistroDiPrima(uno), CHIAVE) == [uno]
    assert _dispositivi_con_identificativo(_RegistroDiPrima(None), CHIAVE) == []
