"""Dal nome di 16 caratteri al tipo di zona e ai modi della centrale."""

from __future__ import annotations

from homeassistant.components.binary_sensor import BinarySensorDeviceClass as C
import pytest

from custom_components.tecnoalarm.riconosci import classe_zona, modi_predefiniti


@pytest.mark.parametrize(
    ("nome", "classe"),
    [
        ("Porta ingresso", C.DOOR),
        ("P.ta blindata", None),
        ("Portone", C.DOOR),
        ("Finestra bagno", C.WINDOW),
        ("Fin. cucina", C.WINDOW),
        ("Portafinestra", C.WINDOW),
        ("Portafin. sala", C.WINDOW),
        ("Tapparella camer", C.WINDOW),
        ("IR soggiorno", C.MOTION),
        ("DT corridoio", C.MOTION),
        ("Volumetrico sala", C.MOTION),
        ("Barriera giardin", C.MOTION),
        ("Fumo cucina", C.SMOKE),
        ("Rivelatore gas", C.GAS),
        ("Allagamento", C.MOISTURE),
        ("Basculante box", C.GARAGE_DOOR),
        ("Sabotaggio sirena", C.TAMPER),
        ("Inerziale vetro", C.VIBRATION),
        ("Zona cantina", None),
        ("Irrigazione", None),  # «ir» vale solo come parola intera
    ],
)
def test_classe_zona(nome: str, classe: C | None) -> None:
    assert classe_zona(nome) == classe


def test_modi_dai_nomi() -> None:
    nomi = ["Totale", "Perimetrale", "Notte", "", "", "", "", ""]
    assert modi_predefiniti(nomi, list(range(8))) == {"fuori": [0], "casa": [1], "notte": [2]}


def test_senza_un_totale_fuori_e_tutto() -> None:
    nomi = ["Piano terra", "Primo piano", "", "", "", "", "", ""]
    assert modi_predefiniti(nomi, list(range(8))) == {"fuori": [0, 1], "casa": [], "notte": []}


def test_senza_nomi_fuori_sono_i_programmi_permessi() -> None:
    assert modi_predefiniti([""] * 8, [0, 1]) == {"fuori": [0, 1], "casa": [], "notte": []}


def test_solo_i_programmi_che_il_codice_comanda() -> None:
    nomi = ["Totale", "Perimetrale", "Notte", "", "", "", "", ""]
    assert modi_predefiniti(nomi, [0, 1]) == {"fuori": [0], "casa": [1], "notte": []}
