"""Le marche che questa integrazione sa parlare.

Aggiungerne una è: un file qui con una classe `Marca`, una riga in `MARCHE`, e
le sue parole in `strings.json` (il passo della procedura guidata, col suo
nome, e la voce nell'elenco delle marche).
"""

from __future__ import annotations

from ..modello import Marca
from .ajax import Ajax
from .amc import Amc
from .bentel import Bentel
from .bticino import Bticino
from .combivox import Combivox
from .comelit import Comelit
from .elmax import Elmax
from .elmo import Elmo
from .hikvision import Hikvision
from .lince import Lince
from .paradox import Paradox
from .risco import Risco
from .satel import Satel
from .urmet import Urmet
from .vimar import Vimar

MARCHE: dict[str, type[Marca]] = {
    marca.CHIAVE: marca
    for marca in (
        Elmax,
        Satel,
        Comelit,
        Risco,
        Bentel,
        Combivox,
        Bticino,
        Paradox,
        Vimar,
        Lince,
        Urmet,
        Amc,
        Elmo,
        Ajax,
        Hikvision,
    )
}
