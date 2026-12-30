"""Il filo col processore finto, senza Home Assistant intorno."""

from __future__ import annotations

import asyncio

import pytest

from custom_components.gdahome_audio.processore import NessunaRisposta, NonCollegato, Processore, Rifiutato
from custom_components.gdahome_audio.protocollo import (
    CHIEDI_SCENA,
    CHIEDI_SE_AVVISA,
    avvisami,
    chiedi_modulo,
    chiedi_muto,
    chiedi_segnale,
    chiedi_volume,
    metti_modulo,
    metti_muto,
    metti_volume,
    richiama_scena,
)

from .processore_finto import ProcessoreFinto


@pytest.fixture
async def filo(finto: ProcessoreFinto):
    processore = Processore("127.0.0.1", finto.porta)
    await processore.apri()
    yield processore
    await processore.chiudi()


async def _un_momento() -> None:
    await asyncio.sleep(0.05)


async def test_una_domanda_e_la_sua_risposta(filo: Processore, finto: ProcessoreFinto) -> None:
    assert await filo.chiedi(chiedi_volume(3, 1), ("volume", 3, 1)) == 0.0
    assert await filo.chiedi(chiedi_muto(3, 1), ("muto", 3, 1)) is False
    assert await filo.chiedi(CHIEDI_SCENA, ("scena",)) == 0
    assert finto.ricevute == ["GV 3,1", "GM 3,1", "GS"]
    assert filo.stato[("volume", 3, 1)] == 0.0


async def test_un_comando_del_dispositivo_non_risponde_e_si_rilegge(filo: Processore, finto: ProcessoreFinto) -> None:
    await filo.manda(metti_volume(3, 2, -20))
    assert await filo.chiedi(chiedi_volume(3, 2), ("volume", 3, 2)) == -20.0
    assert finto.volumi[(3, 2)] == 0x50


async def test_da_muto_il_livello_non_lo_prende(filo: Processore, finto: ProcessoreFinto) -> None:
    await filo.manda(metti_muto(3, 2, True))
    assert await filo.chiedi(chiedi_muto(3, 2), ("muto", 3, 2)) is True
    await filo.manda(metti_volume(3, 2, -20))
    assert await filo.chiedi(chiedi_volume(3, 2), ("volume", 3, 2)) == 0.0


@pytest.mark.parametrize("fine", [b"\r", b""])
async def test_un_modulo_dice_si(filo: Processore, finto: ProcessoreFinto, fine: bytes) -> None:
    finto.fine_del_si = fine
    await filo.ordina(metti_modulo("Gain 1", (1,), "-12.5"))
    assert await filo.chiedi(chiedi_modulo("Gain 1", 1), ("modulo", "Gain 1", (1,))) == "-12.5"
    await filo.ordina(metti_modulo("Gain 1", (2,), "O"))
    assert finto.moduli["Gain 1"] == {1: "-12.5", 2: "O"}


async def test_un_modulo_dice_no_e_dice_perche(filo: Processore) -> None:
    with pytest.raises(Rifiutato) as no:
        await filo.ordina(metti_modulo("Non c'è", (1,), "0"))
    assert (no.value.codice, no.value.motivo) == ("01", "nome_sconosciuto")
    with pytest.raises(Rifiutato) as no:
        await filo.ordina(metti_modulo("Gain 1", (7,), "0"))
    assert no.value.motivo == "indice_sbagliato"
    with pytest.raises(Rifiutato) as no:
        await filo.ordina(metti_modulo("Gain 1", (1,), "40"))
    assert no.value.motivo == "valore_fuori_scala"
    with pytest.raises(Rifiutato):
        await filo.chiedi(chiedi_modulo("Non c'è", 1), ("modulo", "Non c'è", (1,)))
    # Dopo un no il filo è ancora buono.
    assert await filo.chiedi(chiedi_modulo("Gain 1", 1), ("modulo", "Gain 1", (1,))) == "0"


async def test_il_segnale(filo: Processore, finto: ProcessoreFinto) -> None:
    finto.segnali[3] = [0x78, 1, 0x40, 0x64]
    assert await filo.chiedi(chiedi_segnale(3), ("segnale", 3)) == (0x78, 1, 0x40, 0x64)


async def test_chi_non_risponde_non_blocca(filo: Processore, finto: ProcessoreFinto) -> None:
    finto.zitto = True
    with pytest.raises(NessunaRisposta):
        await filo.chiedi(chiedi_volume(3, 1), ("volume", 3, 1), attesa=0.1)
    finto.zitto = False
    assert await filo.chiedi(chiedi_volume(3, 1), ("volume", 3, 1)) == 0.0
    # Una frase libera che non ha risposta torna vuota.
    assert await filo.domanda(metti_volume(3, 1, -3), attesa=0.1) == ""
    assert await filo.domanda(chiedi_volume(3, 1)) == "GV 3,1,72"
    assert await filo.domanda(metti_modulo("Gain 1", (1,), "1")) == "ACK"


async def test_gli_avvisi_arrivano_da_soli(filo: Processore, finto: ProcessoreFinto) -> None:
    cambiate: list = []
    filo.ascolta(cambiate.append)
    assert await filo.chiedi(CHIEDI_SE_AVVISA, ("avvisi", "")) is True
    domanda = chiedi_volume(3, 1)
    assert await filo.chiedi(avvisami(domanda), ("avvisi", domanda)) is True
    domanda = chiedi_modulo("Gain 1", 2)
    assert await filo.chiedi(avvisami(domanda), ("avvisi", domanda)) is True
    await _un_momento()
    cambiate.clear()
    # Qualcuno muove il cursore da un'altra parte.
    finto.muovi_il_volume(3, 1, 0x50)
    finto.muovi_il_modulo("Gain 1", 2, "O")
    await _un_momento()
    assert filo.stato[("volume", 3, 1)] == -20.0
    assert filo.stato[("modulo", "Gain 1", (2,))] == "O"
    assert cambiate == [("volume", 3, 1), ("modulo", "Gain 1", (2,))]
    # Lo stesso valore due volte non è un cambio.
    finto.muovi_il_volume(3, 1, 0x50)
    await _un_momento()
    assert len(cambiate) == 2


async def test_un_processore_che_non_avvisa(filo: Processore, finto: ProcessoreFinto) -> None:
    finto.avvisa = False
    with pytest.raises(NessunaRisposta):
        await filo.chiedi(CHIEDI_SE_AVVISA, ("avvisi", ""), attesa=0.1)


async def test_un_preset_si_richiama_e_si_rilegge(filo: Processore, finto: ProcessoreFinto) -> None:
    await filo.manda(richiama_scena(1))
    assert await filo.chiedi(CHIEDI_SCENA, ("scena",)) == 1
    assert await filo.chiedi(chiedi_volume(3, 1), ("volume", 3, 1)) == -10.0
    assert await filo.chiedi(chiedi_muto(3, 2), ("muto", 3, 2)) is True


async def test_quando_il_processore_butta_giu_lo_si_sa(filo: Processore, finto: ProcessoreFinto) -> None:
    cadute: list[bool] = []
    filo.alla_caduta(lambda: cadute.append(True))
    await finto.butta_giu()
    await _un_momento()
    assert not filo.collegato
    assert cadute == [True]
    with pytest.raises(NonCollegato):
        await filo.chiedi(chiedi_volume(3, 1), ("volume", 3, 1))
    # E ci si ricollega.
    await filo.apri()
    assert await filo.chiedi(chiedi_volume(3, 1), ("volume", 3, 1)) == 0.0


async def test_la_caduta_a_meta_domanda_non_resta_appesa(filo: Processore, finto: ProcessoreFinto) -> None:
    finto.zitto = True
    domanda = asyncio.create_task(filo.chiedi(chiedi_volume(3, 1), ("volume", 3, 1), attesa=5))
    await _un_momento()
    await finto.butta_giu()
    with pytest.raises(NonCollegato):
        await domanda


async def test_nessuno_a_quella_porta(finto: ProcessoreFinto) -> None:
    porta = finto.porta
    await finto.ferma()
    with pytest.raises(NonCollegato):
        await Processore("127.0.0.1", porta, attesa=0.5).apri()
