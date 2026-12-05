"""Home Assistant 2026.12: i dispositivi figli nel catalogo dei dispositivi.

Una ciabatta, un modulo a piu' relè, un apparecchio Matter a piu' parti
diventano un padre con dei figli. I figli stanno in `child_devices`, non in
`devices`; marca e modello li ha il padre; un figlio senza stanza sta in
quella del padre. Il registro qui e' finto: la versione di Home Assistant
delle prove i figli non li conosce ancora.
"""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest

pytest.importorskip(
    "homeassistant", reason="serve Home Assistant per caricare il catalogo"
)

from custom_components.dashboardmodern import device_catalog  # noqa: E402


class _Registro:
    def __init__(
        self, devices: list[Any], child_devices: list[Any] | None = None
    ) -> None:
        self.devices = {d.id: d for d in devices}
        if child_devices is not None:
            self.child_devices = list(child_devices)

    def async_get(self, device_id: str) -> Any:
        if device_id in self.devices:
            return self.devices[device_id]
        for figlio in getattr(self, "child_devices", ()):
            if figlio.id == device_id:
                return figlio
        return None


PADRE = SimpleNamespace(
    id="ciabatta",
    area_id="cucina",
    name="Ciabatta",
    name_by_user=None,
    manufacturer="Marca",
    model="Quattro prese",
    model_id=None,
    via_device_id="router",
)
FIGLIO = SimpleNamespace(
    id="presa-1",
    area_id=None,
    name=None,
    name_by_user=None,
    parent_device_id="ciabatta",
)


def test_i_figli_entrano_nel_catalogo() -> None:
    registro = _Registro([PADRE], [FIGLIO])
    assert [d.id for d in device_catalog._dispositivi_e_figli(registro)] == [
        "ciabatta",
        "presa-1",
    ]
    # Prima della 2026.12 `child_devices` non c'e'.
    assert [d.id for d in device_catalog._dispositivi_e_figli(_Registro([PADRE]))] == [
        "ciabatta"
    ]


def test_marca_e_modello_vengono_dal_padre() -> None:
    registro = _Registro([PADRE], [FIGLIO])
    assert device_catalog._il_padre(registro, FIGLIO) is PADRE
    assert device_catalog._il_padre(registro, PADRE) is PADRE


def test_il_figlio_senza_stanza_sta_in_quella_del_padre(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    chieste: list[str] = []

    def effettiva(hass: Any, device: Any) -> str:
        chieste.append(device.id)
        return "cucina"

    monkeypatch.setattr(
        device_catalog.dr, "async_get_effective_area_id", effettiva, raising=False
    )
    assert device_catalog._area_effettiva(None, FIGLIO) == "cucina"
    # Chi ha una stanza sua tiene la sua, senza chiedere.
    assert device_catalog._area_effettiva(None, PADRE) == "cucina"
    assert chieste == ["presa-1"]


def test_prima_della_2026_12_vale_l_area_del_dispositivo(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delattr(device_catalog.dr, "async_get_effective_area_id", raising=False)
    assert device_catalog._area_effettiva(None, FIGLIO) is None
    assert device_catalog._area_effettiva(None, PADRE) == "cucina"
