"""Indovinare dal nome che cosa è una zona e a che cosa serve un programma.

La centrale dà solo un nome di 16 caratteri, scritto dall'installatore. Da lì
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

_PROGRAMMI_FUORI = ("totale", "tutto", "tutta", "fuori", "globale", "away", "generale", "completo")
_PROGRAMMI_CASA = ("perimetr", "casa", "parzial", "giorno", "home", "esterno", "esterni")
_PROGRAMMI_NOTTE = ("notte", "night", "sera", "notturno")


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


def modi_predefiniti(nomi: list[str], permessi: list[int]) -> dict[str, list[int]]:
    """Quali programmi inserire per Fuori, Casa e Notte, se nessuno l'ha detto.

    Fuori: il programma che si chiama «Totale» (o simile); se non c'è, tutti
    quelli che il codice comanda e che hanno un nome. Casa e Notte solo se c'è
    un programma che si chiama così: altrimenti quei tasti non compaiono.
    """
    con_nome = [i for i in permessi if i < len(nomi) and nomi[i]]
    candidati = con_nome or list(permessi)

    def chi(chiavi: tuple[str, ...]) -> list[int]:
        return [i for i in candidati if i < len(nomi) and _contiene(_parole(nomi[i]), chiavi)]

    fuori = chi(_PROGRAMMI_FUORI) or candidati
    casa = [i for i in chi(_PROGRAMMI_CASA) if i not in fuori]
    notte = [i for i in chi(_PROGRAMMI_NOTTE) if i not in fuori]
    return {"fuori": fuori, "casa": casa, "notte": notte}
