"""Le frasi e le risposte, da sole: gli esempi sono quelli del documento."""

from __future__ import annotations

import pytest

from custom_components.gdahome_audio import elenchi
from custom_components.gdahome_audio.modelli import MODELLI, scala_del_segnale, segnale_di
from custom_components.gdahome_audio.protocollo import (
    CHIUSO,
    Pezzo,
    Spezzatore,
    acceso_del_modulo,
    avvisami,
    chiedi_modulo,
    chiedi_volume,
    db_di,
    leggi,
    livello_del_modulo,
    metti_gruppo,
    metti_modulo,
    metti_muto,
    metti_volume,
    nome_buono,
    numero_in_chiaro,
    passi_di,
    richiama_scena,
)

# --- Le frasi ------------------------------------------------------------------


def test_i_livelli_per_posto_contano_in_esadecimale_a_mezzi_db() -> None:
    # «SV 1,3,50  Set volume for slot 1, channel 3 to -20dB»
    assert metti_volume(1, 3, -20) == "SV 1,3,50"
    # «EX-440C Dante Input 12 = Slot 7, Ch C», «EX-1280C USB Input 1 = Slot A, Ch 1»
    assert chiedi_volume(7, 12) == "GV 7,c"
    assert chiedi_volume(10, 1) == "GV a,1"
    assert metti_volume(1, 1, 0) == "SV 1,1,78"
    assert metti_volume(1, 1, 12) == "SV 1,1,90"
    # Fuori scala si ferma ai bordi.
    assert metti_volume(1, 1, 40) == "SV 1,1,90"
    assert metti_volume(1, 1, -90) == "SV 1,1,0"
    assert metti_muto(2, 1, True) == "SM 2,1,M"
    assert metti_muto(2, 1, False) == "SM 2,1,U"


def test_i_passi_e_i_db_vanno_e_tornano() -> None:
    for passi in range(0x91):
        assert passi_di(db_di(passi)) == passi
    assert db_di(0x78) == 0
    assert db_di(0x90) == 12
    assert db_di(0) == -60


def test_i_preset_e_i_gruppi() -> None:
    # «SS b  recalls Parameter Set 11»
    assert richiama_scena(11) == "SS b"
    # «SG 2,78  = 0 dB»
    assert metti_gruppo(2, 0) == "SG 2,78"
    # Sotto -60 un gruppo si chiude: FFh.
    assert metti_gruppo(2, CHIUSO) == "SG 2,ff"


def test_i_moduli_scrivono_i_numeri_in_chiaro() -> None:
    # «SA"Input 1">3=-21», «SA"Output 1">1=-3.5»
    assert metti_modulo("Input 1", (3,), numero_in_chiaro(-21)) == 'SA "Input 1">3=-21'
    assert metti_modulo("Output 1", (1,), numero_in_chiaro(-3.5)) == 'SA "Output 1">1=-3.5'
    assert numero_in_chiaro(-3.3) == "-3.5"
    assert numero_in_chiaro(10) == "10"
    assert chiedi_modulo("Gain 4", 1) == 'GA "Gain 4">1'
    assert avvisami(chiedi_modulo("Gain 1", 2)) == 'SUB "GA "Gain 1">2"'


@pytest.mark.parametrize("nome", ["", 'Con "virgolette"', "Due\rrighe", "Uno;Due", "x" * 65])
def test_un_nome_che_romperebbe_la_frase_non_passa(nome: str) -> None:
    assert not nome_buono(nome)


# --- Le risposte ---------------------------------------------------------------


def test_le_risposte_del_dispositivo() -> None:
    # «GV 2,1,78  the level for slot 2 channel 1 is set to 0dB»
    assert leggi("GV 2,1,78") == (("volume", 2, 1), 0.0)
    assert leggi("GV 7,c,50") == (("volume", 7, 12), -20.0)
    # «GM 3,2,U  slot 3, channel 2 is un-muted»
    assert leggi("GM 3,2,U") == (("muto", 3, 2), False)
    assert leggi("GM 3,2,M") == (("muto", 3, 2), True)
    # La scala dei gruppi è quella scritta: 0h = -60 dB, 90h = +12 dB, mezzo dB
    # a passo (e «SG 2,78» è 0 dB). L'esempio «GG 2,80 = 1dB» del documento non
    # torna con la sua stessa scala: qui vale la scala.
    assert leggi("GG 2,78") == (("gruppo", 2), 0.0)
    assert leggi("GG 2,7a") == (("gruppo", 2), 1.0)
    assert leggi("GG 1,ff") == (("gruppo", 1), CHIUSO)
    assert leggi("GN 1,M") == (("muto_gruppo", 1), True)
    # «S 5»
    assert leggi("S 5") == (("scena",), 5)
    assert leggi("S b") == (("scena",), 11)


def test_il_segnale_e_una_fila_di_passi() -> None:
    # «GL 1 [78,1,40,64]  0.0, -59.5, -28.0, and -10.0dBFS»
    chiave, valori = leggi("GL 3 [78,1,40,64]")
    assert chiave == ("segnale", 3)
    assert [segnale_di(3, v) for v in valori] == [0.0, -59.5, -28.0, -10.0]
    # «GL 8,3 [28,0,…]»: coi parametri è un'altra chiave.
    assert leggi("GL 8,3 [28,0,0]") == (("segnale", 8, 3), (0x28, 0, 0))
    # Le uscite analogiche sono in dBu, da -35 a +25.
    assert scala_del_segnale(1) == ("dBu", -35.0, 25.0)
    assert scala_del_segnale(3) == ("dBFS", -60.0, 0.0)
    assert segnale_di(1, 0x78) == 25.0
    assert segnale_di(1, 0) == -35.0


def test_le_risposte_dei_moduli_in_tutti_i_modi_in_cui_sono_scritte() -> None:
    # «GA"Input 2">5=F», «GA "Gain 1">2=O», e la forma «…>Index 2>=Value».
    assert leggi('GA"Input 2">5=F') == (("modulo", "Input 2", (5,)), "F")
    assert leggi('GA "Gain 1">2=O') == (("modulo", "Gain 1", (2,)), "O")
    assert leggi('GA "Main L">1>=-6') == (("modulo", "Main L", (1,)), "-6")
    assert leggi('GA "PEQ">2>3=1000') == (("modulo", "PEQ", (2, 3)), "1000")
    assert livello_del_modulo("11.0") == 11.0
    assert livello_del_modulo("-6") == -6.0
    assert livello_del_modulo("boh") is None
    assert acceso_del_modulo("O") is True
    assert acceso_del_modulo("F") is False
    assert acceso_del_modulo("") is None


def test_gli_avvisi() -> None:
    assert leggi("SUB yes") == (("avvisi", ""), True)
    assert leggi("SUB no") == (("avvisi", ""), False)
    assert leggi('SUB "GV 1,1",yes') == (("avvisi", "GV 1,1"), True)
    assert leggi('SUB "GA "Gain 1">2",yes') == (("avvisi", 'GA "Gain 1">2'), True)
    assert leggi('SUB "GA "Gain 1">2",no') == (("avvisi", 'GA "Gain 1">2'), False)


@pytest.mark.parametrize("riga", ["", "IP 192.0.2.10", "boh", "GV 1,1", "GM 1,1,X", "Palco"])
def test_quello_che_non_si_conosce_si_lascia_passare(riga: str) -> None:
    assert leggi(riga) is None


# --- Il filo -------------------------------------------------------------------


def test_le_righe_arrivano_anche_a_pezzi() -> None:
    s = Spezzatore()
    assert s.dai(b"GV 1,1") == []
    assert s.dai(b",78\rGM 1,") == [Pezzo("riga", "GV 1,1,78")]
    assert s.dai(b"1,U\r\n") == [Pezzo("riga", "GM 1,1,U")]


@pytest.mark.parametrize("fine", [b"", b"\r", b"\r\n"])
def test_il_si_e_il_no_col_ritorno_a_capo_e_senza(fine: bytes) -> None:
    s = Spezzatore()
    assert s.dai(b"\x06" + fine) == [Pezzo("ack")]
    assert s.dai(b"\x1501" + fine) == [Pezzo("nak", "01")]
    assert s.dai(b"\x15 03" + fine) == [Pezzo("nak", "03")]
    # Attaccati a una riga, prima e dopo.
    assert s.dai(b"\x06" + fine + b'GA "Gain 1">1=3\r\x1502' + fine) == [
        Pezzo("ack"),
        Pezzo("riga", 'GA "Gain 1">1=3'),
        Pezzo("nak", "02"),
    ]


def test_un_no_a_meta_aspetta_le_sue_cifre() -> None:
    s = Spezzatore()
    assert s.dai(b"\x15") == []
    assert s.dai(b"0") == []
    assert s.dai(b"1") == [Pezzo("nak", "01")]
    # Senza cifre è un no lo stesso.
    assert s.dai(b"\x15\r") == [Pezzo("nak", "99")]


# --- I modelli e gli elenchi ---------------------------------------------------


def test_ogni_modello_ha_i_suoi_posti() -> None:
    piccolo = MODELLI["ex_440c"].canali()
    assert [(c.genere, c.numero, c.posto, c.canale) for c in piccolo] == [
        ("ingresso", 1, 3, 1),
        ("ingresso", 2, 3, 2),
        ("ingresso", 3, 3, 3),
        ("ingresso", 4, 3, 4),
        ("uscita", 1, 1, 1),
        ("uscita", 2, 1, 2),
        ("uscita", 3, 1, 3),
        ("uscita", 4, 1, 4),
    ]
    grande = MODELLI["ex_1280c"].canali()
    assert len([c for c in grande if c.genere == "ingresso"]) == 12
    assert len([c for c in grande if c.genere == "uscita"]) == 8
    # «EX-1280C Analog Input 12 = Slot 5, Ch 4»
    dodici = next(c for c in grande if c.genere == "ingresso" and c.numero == 12)
    assert (dodici.posto, dodici.canale) == (5, 4)
    otto = next(c for c in grande if c.genere == "uscita" and c.numero == 8)
    assert (otto.posto, otto.canale) == (2, 4)


def test_gli_elenchi_scritti_a_mano() -> None:
    assert elenchi.nomi('Gain 1\n\n  #Palco  \nGain 1\ncon "virgolette"') == ("Gain 1", "#Palco")
    assert elenchi.selettori("Selettore 1=TV, Radio,,PC\nSelettore 2") == (
        elenchi.Selettore("Selettore 1", ("TV", "Radio", "3", "PC")),
        elenchi.Selettore("Selettore 2", tuple(str(n) for n in range(1, 17))),
    )
    assert elenchi.numerati("1=Riunione\n2\nx=no\n300=troppo\n1=doppio", 0xFF) == (
        elenchi.Numerato(1, "Riunione"),
        elenchi.Numerato(2, ""),
    )
    suoi = MODELLI["ex_440c"].canali()
    altri = elenchi.canali("7,1=Radiomicrofono\n7,c\n3,1=già suo\nboh=no\nz,1=no", suoi)
    assert [(c.posto, c.canale, c.nome) for c in altri] == [(7, 1, "Radiomicrofono"), (7, 12, "7,C")]


def test_le_sigle_dei_nomi_non_si_ripetono() -> None:
    date = elenchi.sigle(["Gain 1", "#Gain 1", "Gain-1", "Палко", "舞台", "Uscita"])
    assert date["Gain 1"] == "gain_1"
    assert date["Uscita"] == "uscita"
    assert date["Палко"] == "x"
    assert len(set(date.values())) == 6
    assert all(date[nome].startswith("gain_1_") for nome in ("#Gain 1", "Gain-1"))
    # L'impronta è del nome: cambiare posto non la cambia.
    assert elenchi.sigle(["Gain 1", "Gain-1", "#Gain 1"])["#Gain 1"] == date["#Gain 1"]
