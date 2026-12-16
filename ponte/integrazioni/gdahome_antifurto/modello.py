"""Il linguaggio comune: quello che ogni marca di centrale sa dire e sa fare.

«Fai integrazioni nostre.» Le centrali d'allarme parlano ognuna a modo suo —
chi in HTTP, chi con pacchetti su una porta, chi in cifrato — ma a chi abita
dicono tutte le stesse cose: quali aree ci sono e come stanno, quali zone sono
aperte, e sì o no a «inserisci» e «disinserisci». Qui c'è quel linguaggio solo.
Ogni marca (`marche/`) traduce il suo protocollo in queste parole, e tutto il
resto — le entità di Home Assistant, la procedura guidata, il rifiuto detto
bene, la plancia — è scritto una volta per tutte.

Niente Home Assistant qui dentro: una marca si prova da sola, contro una
centrale finta, senza una casa intorno.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from collections.abc import Mapping
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any, ClassVar


class StatoArea(StrEnum):
    """Come sta un'area (una partizione, un settore: ogni marca la chiama a modo suo)."""

    DISINSERITA = "disinserita"
    FUORI = "fuori"  # inserita tutta
    CASA = "casa"  # inserita col parziale di chi resta in casa
    NOTTE = "notte"  # inserita col parziale della notte
    PARZIALE = "parziale"  # inserita in un modo che non è uno dei tre
    IN_USCITA = "in_uscita"  # tempo d'uscita: sta inserendo
    IN_INGRESSO = "in_ingresso"  # tempo d'ingresso: sta per suonare
    ALLARME = "allarme"


INSERITE = frozenset({StatoArea.FUORI, StatoArea.CASA, StatoArea.NOTTE, StatoArea.PARZIALE})


@dataclass(frozen=True, slots=True)
class Area:
    id: str
    nome: str
    stato: StatoArea
    # Che cosa le si può chiedere: «fuori», «casa», «notte».
    modi: tuple[str, ...] = ("fuori",)
    # False quando è la centrale stessa a dire che adesso non si può inserire
    # (una zona aperta); None se non lo dice.
    inseribile: bool | None = None


@dataclass(frozen=True, slots=True)
class Zona:
    id: str
    # Il numero che la zona ha in centrale: quello che c'è scritto sul tastierino.
    numero: int
    nome: str
    aperta: bool
    esclusa: bool | None = None
    allarme: bool | None = None
    sabotaggio: bool | None = None
    # Le aree di cui fa parte; vuoto se la centrale non lo dice (allora è di tutte).
    aree: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class Quadro:
    """Tutta la centrale, in un momento."""

    aree: tuple[Area, ...]
    zone: tuple[Zona, ...]
    modello: str = ""
    firmware: str = ""
    # Quello che la centrale dice di sé, solo le voci che conosce:
    # «sabotaggio», «rete» (manca la corrente), «batteria», «guasto», «sirena».
    guasti: Mapping[str, bool] = field(default_factory=dict)

    def area(self, ident: str) -> Area | None:
        return next((a for a in self.aree if a.id == ident), None)

    def aperte(self, aree: tuple[str, ...] | None = None) -> tuple[Zona, ...]:
        """Le zone aperte e non escluse, di quelle aree (o di tutte)."""
        volute = set(aree or ())
        return tuple(
            z for z in self.zone if z.aperta and not z.esclusa and (not volute or not z.aree or volute & set(z.aree))
        )


GUASTI = ("sabotaggio", "rete", "batteria", "guasto", "sirena")


# --- I no ----------------------------------------------------------------------


class ErroreCentrale(Exception):
    """Qualunque cosa sia andata storta con la centrale."""


class ErroreConnessione(ErroreCentrale):
    """Non risponde: indirizzo, porta, rete."""


class ErroreAccesso(ErroreCentrale):
    """Risponde, ma le credenziali della configurazione non le vanno più bene."""


class ErroreOccupata(ErroreCentrale):
    """Risponde, ma è presa: un'altra app è collegata, o sta lavorando."""


class ErroreComando(ErroreCentrale):
    """Ha capito il comando e ha detto di no."""


class ErroreCodice(ErroreComando):
    """Il codice del comando non è quello."""


class ZoneAperte(ErroreComando):
    """Non inserisce perché c'è qualcosa di aperto.

    `zone` sono gli `id` delle zone, quando la centrale dice quali; `None`
    quando dice solo «non pronta» — allora le si legge dal quadro.
    """

    def __init__(self, zone: list[str] | None = None, messaggio: str = "zone aperte") -> None:
        super().__init__(messaggio)
        self.zone = zone


class NonSiPuo(ErroreComando):
    """Questa marca, o questa centrale, quella cosa non la fa."""


# --- Una marca -----------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Campo:
    """Una riga della procedura guidata."""

    chiave: str
    # «testo», «segreto», «porta», «si_no»
    genere: str = "testo"
    predefinito: Any = None
    obbligatorio: bool = True
    # Si richiede di nuovo quando la centrale rifiuta le credenziali.
    credenziale: bool = False
    # Si può cambiare dopo, da «Riconfigura» (l'indirizzo, la porta).
    indirizzo: bool = False


class Marca(ABC):
    """Il traduttore di una marca: dal suo protocollo al linguaggio comune.

    Si costruisce con i dati della voce di configurazione; `sessione` è la
    sessione HTTP di Home Assistant (`aiohttp`), per le marche che parlano in
    HTTP. Tutti i metodi alzano solo `ErroreCentrale` e i suoi figli.
    """

    CHIAVE: ClassVar[str]
    NOME: ClassVar[str]
    CAMPI: ClassVar[tuple[Campo, ...]]
    # Ogni quanti secondi la si legge, di serie.
    INTERVALLO: ClassVar[int] = 10
    # Sa escludere una zona da qui (serve a «inserisci escludendo le aperte»).
    ESCLUDE_ZONE: ClassVar[bool] = False
    # Per inserire e disinserire vuole un codice utente. False per le marche
    # che comandano con l'accesso della configurazione (un account, un gettone):
    # a quelle Home Assistant un codice non lo chiede.
    VUOLE_CODICE: ClassVar[bool] = True
    # «local_polling», «local_push», «cloud_polling», «cloud_push»: per la diagnostica.
    COME: ClassVar[str] = "local_polling"

    def __init__(self, dati: Mapping[str, Any], sessione: Any = None) -> None:
        self.dati = dict(dati)
        self.sessione = sessione

    @classmethod
    def identita(cls, dati: Mapping[str, Any]) -> str:
        """Che cosa fa di due voci la stessa centrale: di serie indirizzo e porta."""
        return f"{dati.get('host', '')}:{dati.get('port', '')}".lower()

    @classmethod
    async def prepara(cls, hass: Any, dati: dict[str, Any]) -> dict[str, Any]:
        """Prima di provarla, una volta: quello che va preso e tenuto nella voce
        (un certificato, un identificativo). Torna i dati, completati."""
        return dati

    async def apri(self) -> None:  # noqa: B027
        """Si collega, se questa marca tiene un filo aperto."""

    async def chiudi(self) -> None:  # noqa: B027
        """Lascia libera la centrale."""

    @abstractmethod
    async def leggi(self) -> Quadro:
        """Tutta la centrale, adesso."""

    @abstractmethod
    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        """Inserisce quell'area in quel modo («fuori», «casa», «notte»)."""

    @abstractmethod
    async def disinserisci(self, area: str, codice: str | None) -> None:
        """Disinserisce quell'area."""

    async def escludi(self, zona: str, esclusa: bool, codice: str | None) -> None:
        """Esclude o riprende una zona. Solo le marche con `ESCLUDE_ZONE`."""
        raise NonSiPuo("questa centrale non esclude le zone da qui")
