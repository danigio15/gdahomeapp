"""I modelli: quali ingressi e quali uscite hanno, e in che «posto» stanno.

I comandi per posto (`SV`, `GV`, `SM`, `GM`, `GL`) non chiamano un canale col
nome che ha nel progetto: lo chiamano col posto e col numero dentro al posto,
che sono fissi per modello (tabella 1 del documento del protocollo). È quello
che permette di avere cursori, muti e strumenti senza sapere niente del
progetto caricato nel processore.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class Canale:
    """Un ingresso o un'uscita: dove sta e come si chiama."""

    posto: int
    canale: int
    # «ingresso», «uscita» o «altro» (un canale scritto a mano nelle opzioni).
    genere: str
    numero: int = 0
    nome: str = ""

    @property
    def chiave(self) -> str:
        return f"{self.posto:x}_{self.canale:x}"


@dataclass(frozen=True, slots=True)
class Modello:
    nome: str
    # I posti degli ingressi e delle uscite analogiche, quattro canali l'uno.
    ingressi: tuple[int, ...]
    uscite: tuple[int, ...]

    def canali(self) -> tuple[Canale, ...]:
        ingressi = tuple(
            Canale(posto, c, "ingresso", numero=i * 4 + c) for i, posto in enumerate(self.ingressi) for c in range(1, 5)
        )
        uscite = tuple(
            Canale(posto, c, "uscita", numero=i * 4 + c) for i, posto in enumerate(self.uscite) for c in range(1, 5)
        )
        return ingressi + uscite


MODELLI: dict[str, Modello] = {
    "ex_440c": Modello("EX-440C", ingressi=(3,), uscite=(1,)),
    "ex_1280c": Modello("EX-1280C", ingressi=(3, 4, 5), uscite=(1, 2)),
    "ex_1280": Modello("EX-1280", ingressi=(3, 4, 5), uscite=(1, 2)),
}

# Le uscite analogiche stanno nei posti 1 e 2: il loro strumento è in dBu
# (da -35 a +25); tutto il resto è in dBFS (da -60 a 0). Mezzo dB a passo.
_POSTI_IN_DBU = (1, 2)


def scala_del_segnale(posto: int) -> tuple[str, float, float]:
    """Unità, minimo e massimo dello strumento di quel posto."""
    return ("dBu", -35.0, 25.0) if posto in _POSTI_IN_DBU else ("dBFS", -60.0, 0.0)


def segnale_di(posto: int, passi: int) -> float:
    _, minimo, massimo = scala_del_segnale(posto)
    return max(minimo, min(massimo, minimo + passi / 2))
