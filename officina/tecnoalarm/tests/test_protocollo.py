"""Il protocollo da solo, contro la centrale finta e contro tecnoctl."""

from __future__ import annotations

import asyncio
import importlib
import secrets
import sys
import types
import warnings

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms
import pytest

from custom_components.tecnoalarm import protocollo as p

from .centrale_finta import CODICE_MASTER, CODICE_UTENTE, PASSPHRASE, CentraleFinta

with warnings.catch_warnings():
    warnings.simplefilter("ignore")
    from cryptography.hazmat.primitives.ciphers.modes import CFB


def _cliente(centrale: CentraleFinta, codice: str = CODICE_MASTER, passphrase: str = PASSPHRASE):
    return p.ClienteTecnoalarm("127.0.0.1", passphrase, codice, porta=centrale.porta, timeout=1.5)


def test_la_cfb_fatta_a_mano_e_quella_di_cryptography():
    chiave, iv = secrets.token_bytes(16), secrets.token_bytes(16)
    testo = secrets.token_bytes(1000)
    attesa = Cipher(algorithms.AES(chiave), CFB(iv)).encryptor().update(testo)
    # A pezzi di lunghezze qualsiasi, come arrivano dal TCP.
    cifra = p.FlussoCFB(chiave, iv, cifra=True)
    pezzi, i = [], 0
    for lunghezza in (1, 15, 16, 17, 3, 200, 748):
        pezzi.append(cifra.update(testo[i : i + lunghezza]))
        i += lunghezza
    assert b"".join(pezzi) == attesa
    decifra = p.FlussoCFB(chiave, iv, cifra=False)
    assert decifra.update(attesa[:7]) + decifra.update(attesa[7:]) == testo


def test_crc_modbus():
    assert p.crc16(b"123456789") == 0x4B37


def test_i_dle_si_raddoppiano_e_si_tolgono():
    t = p.trama(p.RDY, 0x10, 0x1010, 0x10, b"\x10\x10\x00")
    assert t[:2] == bytes((p.DLE, p.RDY))
    risposta, consumati = p.estrai_trama(t + b"avanzo")
    assert consumati == len(t)
    assert p.leggi_risposta(risposta, 0x10, 0x1010, 0x10, 3) == b"\x10\x10\x00"
    # Mezza trama: si aspetta il resto.
    assert p.estrai_trama(t[:-1]) is None


async def test_profilo_permessi_e_nomi(centrale):
    async with _cliente(centrale) as cliente:
        assert cliente.master
        profilo = await cliente.profilo()
        assert profilo.modello == "TP42"
        assert (profilo.max_programmi, profilo.max_telecomandi, profilo.max_zone) == (8, 8, 42)
        permessi = await cliente.permessi()
        assert permessi.programmi == frozenset(range(8))
        assert permessi.telecomandi is True
        assert await cliente.nome("programma", 0) == "Totale"
        assert await cliente.nome("zona", 2) == "IR soggiorno"
        assert await cliente.nome("zona", 40) == ""
        assert await cliente.nome("telecomando", 0) == "Cancello"


async def test_stati(centrale):
    centrale.stato.aperte = {1, 30}
    centrale.stato.escluse = {4}
    centrale.stato.programmi[1] = p.INSERITO
    centrale.stato.allarmi = {1}
    centrale.stato.telecomandi[0] = True
    centrale.stato.generale = {(0, 3), (0, 4)}  # mancanza rete, sabotaggio
    async with _cliente(centrale) as cliente:
        zone = await cliente.stati_zone()
        assert len(zone) == 42  # due richieste: 25 + 17
        assert [i for i, z in enumerate(zone) if z.aperta] == [1, 30]
        assert [i for i, z in enumerate(zone) if z.esclusa] == [4]
        gruppi = await cliente.stato_gruppi()
        assert gruppi.programmi[1] == p.StatoProgramma(p.INSERITO, False, True, False)
        assert gruppi.programmi[0].stato == p.DISINSERITO
        assert gruppi.telecomandi[:2] == (True, False)
        stato = await cliente.stato_centrale()
        assert stato.generale["power_alarm"] and stato.generale["tamper_active"] and stato.generale["alarm"]
        assert not stato.generale["battery_alarm"]


async def test_inserire_con_zone_aperte(centrale):
    centrale.stato.aperte = {1}
    async with _cliente(centrale) as cliente:
        with pytest.raises(p.ZoneAperte) as errore:
            await cliente.inserisci(0)
        assert errore.value.zone == [1]
        assert centrale.stato.programmi[0] == p.DISINSERITO
        assert await cliente.inserisci(0, escludi_aperte=True) == [1]
        assert centrale.stato.programmi[0] == p.PARZIALE
        await cliente.disinserisci(0)
        assert centrale.stato.programmi[0] == p.DISINSERITO
        await cliente.inserisci(3)  # programma 4: senza zone, si inserisce pieno
        assert centrale.stato.programmi[3] == p.INSERITO


async def test_telecomandi_ed_esclusioni(centrale):
    async with _cliente(centrale) as cliente:
        await cliente.telecomando(1, True)
        assert centrale.stato.telecomandi[1]
        await cliente.escludi_zona(7, True)
        assert 7 in centrale.stato.escluse
        await cliente.escludi_zona(7, False)
        assert 7 not in centrale.stato.escluse


async def test_il_codice_utente_ha_i_suoi_limiti(centrale):
    async with _cliente(centrale, CODICE_UTENTE) as cliente:
        assert not cliente.master
        assert (await cliente.permessi()).programmi == frozenset({0, 1})
        assert (await cliente.permessi()).telecomandi is False
        with pytest.raises(p.ErroreComando):
            await cliente.inserisci(2)
        with pytest.raises(p.ErroreComando):
            await cliente.telecomando(0, True)
        with pytest.raises(p.ErroreComando):
            await cliente.escludi_zona(0, True)
        await cliente.inserisci(1)
        assert centrale.stato.programmi[1] == p.INSERITO


async def test_codice_sbagliato(centrale):
    with pytest.raises(p.ErroreCodice):
        async with _cliente(centrale, "999999"):
            pass


async def test_passphrase_sbagliata(centrale):
    with pytest.raises(p.ErrorePassphrase):
        async with _cliente(centrale, passphrase="un'altra"):
            pass


async def test_nessuno_risponde(socket_enabled):
    server = await asyncio.start_server(lambda r, w: None, "127.0.0.1", 0)
    porta = server.sockets[0].getsockname()[1]
    server.close()
    await server.wait_closed()
    with pytest.raises(p.ErroreConnessione):
        async with p.ClienteTecnoalarm("127.0.0.1", PASSPHRASE, CODICE_MASTER, porta=porta, timeout=1):
            pass


async def test_la_centrale_rifiuta_un_comando(centrale):
    centrale.stato.rifiuta_tutto = True
    async with _cliente(centrale) as cliente:
        with pytest.raises(p.ErroreComando):
            await cliente.disinserisci(0)


async def test_a_un_nak_si_riprova_una_volta(centrale, monkeypatch):
    monkeypatch.setattr(p, "ATTESA_RIPROVA", 0)
    centrale.stato.nak_ai_comandi = 1
    async with _cliente(centrale) as cliente:
        await cliente.inserisci(1)
    assert centrale.stato.programmi[1] == p.INSERITO


async def test_due_nak_e_la_centrale_dice_perche(centrale, monkeypatch):
    monkeypatch.setattr(p, "ATTESA_RIPROVA", 0)
    centrale.stato.nak_ai_comandi = 2
    centrale.stato.generale.add((0, 4))  # manomissione in corso
    async with _cliente(centrale) as cliente:
        with pytest.raises(p.ComandoRifiutato) as errore:
            await cliente.inserisci(1)
    assert errore.value.motivi == ["c'è una manomissione"]
    assert "NAK" not in errore.value.testo("Notte")
    assert errore.value.testo("Notte").startswith("«Notte», perché segnala")
    assert centrale.stato.programmi[1] == p.DISINSERITO


async def test_due_nak_senza_motivi_dice_cosa_guardare(centrale, monkeypatch):
    monkeypatch.setattr(p, "ATTESA_RIPROVA", 0)
    centrale.stato.nak_ai_comandi = 2
    async with _cliente(centrale) as cliente:
        with pytest.raises(p.ComandoRifiutato) as errore:
            await cliente.disinserisci(0)
    assert errore.value.motivi == []
    assert "tastiera" in errore.value.testo()


async def test_senza_precedenza_il_comando_si_manda_lo_stesso(centrale, monkeypatch):
    """La TP42 negava la precedenza due volte su due, senza segnalare niente."""
    monkeypatch.setattr(p, "ATTESA_RIPROVA", 0)
    centrale.stato.nega_precedenza = True
    async with _cliente(centrale) as cliente:
        await cliente.inserisci(1)
        assert cliente.ultimo_rifiuto is None
    assert centrale.stato.programmi[1] == p.INSERITO


async def test_senza_precedenza_e_senza_comando_lo_dice_e_lo_ricorda(centrale, monkeypatch):
    monkeypatch.setattr(p, "ATTESA_RIPROVA", 0)
    centrale.stato.nega_precedenza = True
    centrale.stato.vuole_precedenza = True
    async with _cliente(centrale) as cliente:
        with pytest.raises(p.ComandoRifiutato) as errore:
            await cliente.inserisci(1)
        assert cliente.ultimo_rifiuto == {
            "cosa": "programma",
            "bersaglio": 2,
            "azione": p.OP_INSERISCI,
            "passi_rifiutati": ["precedenza", "comando", "precedenza", "comando"],
            "sessione": 1,
            "codice_master": True,
            "motivi": [],
        }
    assert errore.value.passo == "precedenza"
    assert "diagnostica" in errore.value.testo("Notte")
    assert centrale.stato.programmi[1] == p.DISINSERITO


async def test_senza_precedenza_la_zona_si_esclude_lo_stesso(centrale, monkeypatch):
    """La TP42 nega la precedenza anche prima di un'esclusione: «NAK al record 2319»."""
    monkeypatch.setattr(p, "ATTESA_RIPROVA", 0)
    centrale.stato.nega_precedenza = True
    async with _cliente(centrale) as cliente:
        await cliente.escludi_zona(7, True)
        assert 7 in centrale.stato.escluse
        await cliente.escludi_zona(7, False)
        assert 7 not in centrale.stato.escluse
        assert cliente.ultimo_rifiuto is None


async def test_esclusione_rifiutata_lo_dice_e_lo_ricorda(centrale, monkeypatch):
    monkeypatch.setattr(p, "ATTESA_RIPROVA", 0)
    centrale.stato.nega_precedenza = True
    centrale.stato.vuole_precedenza = True
    async with _cliente(centrale) as cliente:
        with pytest.raises(p.ComandoRifiutato) as errore:
            await cliente.escludi_zona(7, True)
        assert cliente.ultimo_rifiuto["cosa"] == "zona"
        assert cliente.ultimo_rifiuto["bersaglio"] == 8
        assert cliente.ultimo_rifiuto["passi_rifiutati"] == ["precedenza", "comando", "precedenza", "comando"]
    assert errore.value.cosa == "zona"
    assert 7 not in centrale.stato.escluse


def _tecnoctl():
    """tecnoctl vuole `cryptography` 47: a quella di Home Assistant si presta la CFB."""
    try:
        return importlib.import_module("tecnoctl")
    except ImportError:
        pass
    try:
        importlib.import_module("cryptography.hazmat.decrepit.ciphers.modes")
    except ImportError:
        finto = types.ModuleType("cryptography.hazmat.decrepit.ciphers.modes")
        finto.CFB = CFB
        sys.modules["cryptography.hazmat.decrepit.ciphers.modes"] = finto
    try:
        return importlib.import_module("tecnoctl")
    except ImportError:
        return None


async def test_tecnoctl_capisce_la_centrale_finta(centrale):
    """tecnoctl è stato provato su centrali vere: se capisce anche la finta,
    la finta dice le cose come le dice una centrale vera."""
    tecnoctl = _tecnoctl()
    if tecnoctl is None:
        pytest.skip("tecnoctl non installato")
    centrale.stato.aperte = {1}
    centrale.stato.programmi[2] = p.INSERITO

    def lavora():
        with tecnoctl.AlarmClient("127.0.0.1", PASSPHRASE, CODICE_MASTER, port=centrale.porta, timeout=2) as alarm:
            stato = alarm.status()
            zone = alarm.zones()
            programmi = alarm.programs()
            escluse = alarm.arm(0, exclude_open=True)
            return stato, zone, programmi, escluse

    stato, zone, programmi, escluse = await asyncio.to_thread(lavora)
    assert stato["panel"]["model"] == "TP42"
    assert [z["name"] for z in zone[:3]] == ["Porta ingresso", "Finestra cucina", "IR soggiorno"]
    assert [z["zone"] for z in zone if z["open"]] == [2]
    assert programmi[2]["state_name"] == "armed"
    assert programmi[0]["name"] == "Totale"
    assert escluse == [1]
    assert centrale.stato.programmi[0] == p.PARZIALE
