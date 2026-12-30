"""Gli elenchi delle opzioni: una cosa per riga, scritta a mano.

Il progetto caricato nel processore non si può leggere da fuori: i nomi dei
moduli, i numeri dei gruppi e delle scene li sa chi l'ha fatto. Nelle opzioni
si scrivono così, una riga l'uno:

- moduli e ingressi: il nome che hanno nel progetto (`Gain 1`);
- selettori: il nome e, se si vuole, le voci (`Selettore 1=TV, Radio, PC`);
- gruppi e scene: il numero e il nome da mostrare (`1=Palco`);
- altri canali: posto e canale in esadecimale, e il nome (`7,1=Radiomicrofono`).
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
import hashlib
import re

from .modelli import Canale
from .protocollo import nome_buono

AL_MASSIMO = 64
VOCI_AL_MASSIMO = 16


def _righe(testo: object) -> list[str]:
    viste: list[str] = []
    for riga in str(testo or "").splitlines():
        riga = riga.strip()
        if riga and riga not in viste:
            viste.append(riga)
    return viste[:AL_MASSIMO]


def sigla(nome: str) -> str:
    """Un nome di modulo, buono per stare in un identificativo."""
    return re.sub(r"[^a-z0-9]+", "_", nome.lower()).strip("_") or "x"


def sigle(nomi_dati: Iterable[str]) -> dict[str, str]:
    """Una sigla per nome, tutte diverse.

    «Gain 1» e «#Gain 1» si riducono alla stessa sigla, e due nomi scritti in
    un altro alfabeto pure: con la stessa sigla le entità avrebbero lo stesso
    identificativo, e Home Assistant ne terrebbe una sola. Il primo nome tiene
    la sigla semplice; chi arriva dopo e le somiglia si porta dietro
    un'impronta del suo nome, che resta quella anche se cambia posto.
    """
    date: dict[str, str] = {}
    prese: set[str] = set()
    for nome in nomi_dati:
        sua = sigla(nome)
        if sua in prese:
            sua = f"{sua}_{hashlib.sha256(nome.encode()).hexdigest()[:6]}"
        prese.add(sua)
        date[nome] = sua
    return date


def nomi(testo: object) -> tuple[str, ...]:
    """I nomi dei moduli, uno per riga."""
    return tuple(riga for riga in _righe(testo) if nome_buono(riga))


@dataclass(frozen=True, slots=True)
class Selettore:
    nome: str
    voci: tuple[str, ...]


def selettori(testo: object) -> tuple[Selettore, ...]:
    trovati: list[Selettore] = []
    for riga in _righe(testo):
        nome, _, resto = riga.partition("=")
        nome = nome.strip()
        if not nome_buono(nome) or any(s.nome == nome for s in trovati):
            continue
        voci: list[str] = []
        for voce in resto.split(","):
            voce = voce.strip()[:40]
            voci.append(voce if voce and voce not in voci else str(len(voci) + 1))
        if not resto.strip():
            voci = [str(n) for n in range(1, VOCI_AL_MASSIMO + 1)]
        trovati.append(Selettore(nome, tuple(voci[:VOCI_AL_MASSIMO])))
    return tuple(trovati)


@dataclass(frozen=True, slots=True)
class Numerato:
    """Un gruppo o una scena: il numero che ha nel processore e il suo nome."""

    numero: int
    nome: str


def numerati(testo: object, al_massimo: int) -> tuple[Numerato, ...]:
    trovati: dict[int, Numerato] = {}
    for riga in _righe(testo):
        numero, _, nome = riga.partition("=")
        if not numero.strip().isdigit():
            continue
        n = int(numero)
        if 1 <= n <= al_massimo and n not in trovati:
            trovati[n] = Numerato(n, nome.strip()[:60])
    return tuple(trovati.values())


_POSTO_E_CANALE = re.compile(r"^([0-9a-fA-F]{1,2})\s*,\s*([0-9a-fA-F]{1,2})$")


def canali(testo: object, gia: tuple[Canale, ...] = ()) -> tuple[Canale, ...]:
    """I canali in più, scritti come `posto,canale=nome` (in esadecimale)."""
    presi = {(c.posto, c.canale) for c in gia}
    trovati: list[Canale] = []
    for riga in _righe(testo):
        dove, _, nome = riga.partition("=")
        m = _POSTO_E_CANALE.match(dove.strip())
        if not m:
            continue
        posto, canale = int(m[1], 16), int(m[2], 16)
        if not (1 <= posto <= 0xB and 1 <= canale <= 0x80) or (posto, canale) in presi:
            continue
        presi.add((posto, canale))
        trovati.append(Canale(posto, canale, "altro", nome=nome.strip()[:60] or f"{posto:X},{canale:X}"))
    return tuple(trovati)
