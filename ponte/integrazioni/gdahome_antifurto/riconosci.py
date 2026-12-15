"""Indovinare dal nome che cosa è una zona.

La centrale dà solo un nome corto, scritto dall'installatore. Da lì
si prova a capire se una zona è una porta, una finestra o un volumetrico, così
la plancia la mette fra i varchi o fra i sensori di presenza. Se il nome non
dice niente la zona resta generica, e in Home Assistant si cambia con «Mostra
come».
"""

from __future__ import annotations

import re
import unicodedata

from homeassistant.components.binary_sensor import BinarySensorDeviceClass

# Nell'ordine: vince la prima che trova una parola.
_CLASSI_ZONA: tuple[tuple[BinarySensorDeviceClass, tuple[str, ...]], ...] = (
    (BinarySensorDeviceClass.SMOKE, ("fumo", "smoke", "incendio", "fire")),
    (BinarySensorDeviceClass.GAS, ("gas", "metano", "co")),
    (BinarySensorDeviceClass.MOISTURE, ("allag", "acqua", "water", "flood")),
    (BinarySensorDeviceClass.TAMPER, ("sabot", "tamper", "manomiss")),
    (BinarySensorDeviceClass.VIBRATION, ("vibra", "urto", "inerzial", "shock", "sismic")),
    (BinarySensorDeviceClass.GARAGE_DOOR, ("basculante", "garage", "box", "serranda", "sezionale")),
    (
        BinarySensorDeviceClass.WINDOW,
        ("finestra", "finestre", "fin", "fines", "vetrata", "vetro", "lucernario", "window", "persiana", "tapparella"),
    ),
    (
        BinarySensorDeviceClass.DOOR,
        ("porta", "porte", "portone", "portoncino", "ingresso", "door", "portafinestra", "cancello", "uscio"),
    ),
    (
        BinarySensorDeviceClass.MOTION,
        (
            "ir",
            "pir",
            "dt",
            "volum",
            "vol",
            "radar",
            "movim",
            "motion",
            "infrarosso",
            "rivelatore",
            "rilevatore",
            "barriera",
            "tenda",
            "esterno",
            "est",
        ),
    ),
)


def _parole(nome: str) -> list[str]:
    semplice = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().lower()
    return [p for p in re.split(r"[^a-z0-9]+", semplice) if p]


def _contiene(parole: list[str], chiavi: tuple[str, ...]) -> bool:
    for parola in parole:
        for chiave in chiavi:
            # Le chiavi corte (ir, dt, co, fin...) devono essere la parola intera,
            # le lunghe bastano all'inizio: «volumetrico» per «volum».
            if parola == chiave or (len(chiave) > 3 and parola.startswith(chiave)):
                return True
    return False


def classe_zona(nome: str) -> BinarySensorDeviceClass | None:
    parole = _parole(nome)
    # «Portafinestra» è una finestra che si apre come una porta: per la casa è
    # una finestra, come la chiama chi la monta.
    if any(p.startswith("portafin") for p in parole):
        return BinarySensorDeviceClass.WINDOW
    for classe, chiavi in _CLASSI_ZONA:
        if _contiene(parole, chiavi):
            return classe
    return None
