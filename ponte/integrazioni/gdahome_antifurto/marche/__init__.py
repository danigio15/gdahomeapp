"""Le marche che questa integrazione sa parlare.

Aggiungerne una è: un file qui con una classe `Marca`, una riga in `MARCHE`, e
le sue parole in `strings.json` (il passo della procedura guidata, col suo
nome, e la voce nell'elenco delle marche).
"""

from __future__ import annotations

from ..modello import Marca
from .bentel import Bentel
from .combivox import Combivox
from .comelit import Comelit
from .elmax import Elmax
from .risco import Risco
from .satel import Satel

MARCHE: dict[str, type[Marca]] = {
    marca.CHIAVE: marca
    for marca in (
        Elmax,
        Satel,
        Comelit,
        Risco,
        Bentel,
        Combivox,
    )
}
