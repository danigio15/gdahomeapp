"""Il linguaggio dei processori: le frasi da dire e come si leggono le risposte.

È il «Serial Control Protocol» dei processori ControlSpace (v5.14), quello
che parlano sulla porta 10055 della rete: testo ASCII, ogni frase finita da
un ritorno a capo (0x0D).

Due famiglie di frasi, e sono diverse:

- quelle **del dispositivo e del sistema** (`GV`, `SV`, `GM`, `SM`, `GL`,
  `SS`, `GS`, `SG`, `GG`, `SN`, `GN`) contano in esadecimale e ai comandi non
  rispondono: per sapere se un `SV` è andato si chiede subito dopo un `GV`;
- quelle **dei moduli** (`SA`, `GA`) scrivono i numeri in chiaro («-21»,
  «-3.5»), chiamano il modulo col nome fra virgolette che ha nel progetto, e
  a un comando rispondono `ACK` (0x06) oppure `NAK` (0x15) con due cifre.

Niente Home Assistant qui dentro, e nemmeno la rete: solo testo. Si prova da
solo.
"""

from __future__ import annotations

from dataclasses import dataclass
import re
from typing import Any

FINE = b"\r"
ACK = 0x06
NAK = 0x15

PORTA = 10055

# I volumi «per posto» (SV/GV): da 0 (-60 dB) a 0x90 (+12 dB), mezzo dB a passo.
VOLUME_MINIMO = -60.0
VOLUME_MASSIMO = 12.0
# I moduli e i gruppi scendono di un altro mezzo passo: -60,5 dB è «chiuso».
CHIUSO = -60.5
_PASSI_AL_MASSIMO = 0x90
_GRUPPO_CHIUSO = 0xFF

# Perché un modulo dice di no.
RIFIUTI = {
    "01": "nome_sconosciuto",
    "02": "indice_sbagliato",
    "03": "valore_fuori_scala",
    "99": "errore",
}


def passi_di(db: float) -> int:
    """Da dB ai passi di mezzo dB che vuole `SV`."""
    return max(0, min(_PASSI_AL_MASSIMO, round((float(db) - VOLUME_MINIMO) * 2)))


def db_di(passi: int) -> float:
    return VOLUME_MINIMO + passi / 2


def numero_in_chiaro(valore: float) -> str:
    """Come i moduli vogliono un numero: «-21», «-3.5», senza unità."""
    arrotondato = round(float(valore) * 2) / 2
    return f"{arrotondato:g}"


def nome_buono(nome: str) -> bool:
    """Un nome di modulo si può scrivere fra virgolette in una frase."""
    return bool(nome) and len(nome) <= 64 and not re.search(r'["\r\n;]', nome)


# --- Le frasi ------------------------------------------------------------------


def chiedi_volume(posto: int, canale: int) -> str:
    return f"GV {posto:x},{canale:x}"


def metti_volume(posto: int, canale: int, db: float) -> str:
    return f"SV {posto:x},{canale:x},{passi_di(db):x}"


def chiedi_muto(posto: int, canale: int) -> str:
    return f"GM {posto:x},{canale:x}"


def metti_muto(posto: int, canale: int, muto: bool) -> str:
    return f"SM {posto:x},{canale:x},{'M' if muto else 'U'}"


def chiedi_segnale(posto: int) -> str:
    return f"GL {posto:x}"


CHIEDI_SCENA = "GS"


def richiama_scena(numero: int) -> str:
    return f"SS {numero:x}"


def chiedi_gruppo(numero: int) -> str:
    return f"GG {numero:x}"


def metti_gruppo(numero: int, db: float) -> str:
    passi = _GRUPPO_CHIUSO if float(db) < VOLUME_MINIMO else passi_di(db)
    return f"SG {numero:x},{passi:x}"


def chiedi_muto_gruppo(numero: int) -> str:
    return f"GN {numero:x}"


def metti_muto_gruppo(numero: int, muto: bool) -> str:
    return f"SN {numero:x},{'M' if muto else 'U'}"


def chiedi_modulo(nome: str, *indici: int) -> str:
    return f'GA "{nome}">{">".join(str(i) for i in indici)}'


def metti_modulo(nome: str, indici: tuple[int, ...], valore: str) -> str:
    return f'SA "{nome}">{">".join(str(i) for i in indici)}={valore}'


CHIEDI_SE_AVVISA = "SUB"


def avvisami(frase: str) -> str:
    """Chiede di essere avvisati quando cambia quello che `frase` legge."""
    return f'SUB "{frase}"'


# --- Le risposte ---------------------------------------------------------------

# Una chiave dice di che cosa parla una risposta; il valore è già tradotto.
Chiave = tuple[Any, ...]

_HEX = r"([0-9a-fA-F]+)"
_VOLUME = re.compile(rf"^GV\s*{_HEX}\s*,\s*{_HEX}\s*,\s*{_HEX}$", re.IGNORECASE)
_MUTO = re.compile(rf"^GM\s*{_HEX}\s*,\s*{_HEX}\s*,\s*([MU])$", re.IGNORECASE)
_SEGNALE = re.compile(rf"^GL\s*{_HEX}\s*(?:,\s*{_HEX}\s*)?\[([0-9a-fA-F,\s]*)\]$", re.IGNORECASE)
_SCENA = re.compile(rf"^S\s+{_HEX}$", re.IGNORECASE)
_GRUPPO = re.compile(rf"^GG\s*{_HEX}\s*,\s*{_HEX}$", re.IGNORECASE)
_MUTO_GRUPPO = re.compile(rf"^GN\s*{_HEX}\s*,\s*([MU])$", re.IGNORECASE)
# Il documento scrive la risposta sia `…>1=valore` sia `…>1>=valore`: vanno bene tutte e due.
_MODULO = re.compile(r'^GA\s*"(.+)"((?:\s*>\s*\d+)+)\s*>?\s*=(.*)$', re.IGNORECASE)
_AVVISI = re.compile(r'^SUB\s*(?:"(.*)"\s*,\s*)?(\S+)$', re.IGNORECASE)


def leggi(riga: str) -> tuple[Chiave, Any] | None:
    """Una riga del processore: di che cosa parla e che cosa dice.

    `None` per quello che non si conosce: si lascia passare.
    """
    riga = riga.strip()
    if m := _VOLUME.match(riga):
        return ("volume", int(m[1], 16), int(m[2], 16)), db_di(min(int(m[3], 16), _PASSI_AL_MASSIMO))
    if m := _MUTO.match(riga):
        return ("muto", int(m[1], 16), int(m[2], 16)), m[3].upper() == "M"
    if m := _SEGNALE.match(riga):
        valori = tuple(int(v, 16) for v in m[3].replace(" ", "").split(",") if v)
        chiave: Chiave = ("segnale", int(m[1], 16)) if m[2] is None else ("segnale", int(m[1], 16), int(m[2], 16))
        return chiave, valori
    if m := _GRUPPO.match(riga):
        passi = int(m[2], 16)
        return ("gruppo", int(m[1], 16)), CHIUSO if passi > _PASSI_AL_MASSIMO else db_di(passi)
    if m := _MUTO_GRUPPO.match(riga):
        return ("muto_gruppo", int(m[1], 16)), m[2].upper() == "M"
    if m := _MODULO.match(riga):
        indici = tuple(int(i) for i in re.findall(r"\d+", m[2]))
        return ("modulo", m[1], indici), m[3].strip()
    if m := _AVVISI.match(riga):
        return ("avvisi", m[1] or ""), m[2].lower() == "yes"
    if m := _SCENA.match(riga):
        return ("scena",), int(m[1], 16)
    return None


def livello_del_modulo(valore: str) -> float | None:
    """Il livello che dice un modulo («-6», «11.0»)."""
    try:
        return float(valore)
    except (TypeError, ValueError):
        return None


def acceso_del_modulo(valore: str) -> bool | None:
    """Un sì o no di un modulo: `O` acceso, `F` spento."""
    lettera = str(valore).strip().upper()[:1]
    return {"O": True, "F": False}.get(lettera)


# --- Il filo -------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Pezzo:
    """Una cosa arrivata dal filo: una riga, un sì (`ack`) o un no (`nak`)."""

    genere: str
    testo: str = ""


_TROPPO = 64 * 1024


class Spezzatore:
    """Dai byte che arrivano alle righe, ai sì e ai no.

    Le righe finiscono con un ritorno a capo. Il sì è un byte solo (0x06) e il
    no è un byte (0x15) seguito da due cifre: possono arrivare col ritorno a
    capo o senza, e qui vanno bene in tutti e due i modi.
    """

    def __init__(self) -> None:
        self._resto = bytearray()

    def dai(self, arrivati: bytes) -> list[Pezzo]:
        self._resto.extend(arrivati)
        pezzi: list[Pezzo] = []
        while True:
            while self._resto[:1] in (b"\r", b"\n"):
                del self._resto[:1]
            if not self._resto:
                break
            primo = self._resto[0]
            if primo == ACK:
                del self._resto[:1]
                pezzi.append(Pezzo("ack"))
                continue
            if primo == NAK:
                codice = self._codice_del_no()
                if codice is None:
                    break
                pezzi.append(Pezzo("nak", codice))
                continue
            fine = next((i for i, b in enumerate(self._resto) if b in (0x0D, ACK, NAK)), -1)
            if fine < 0:
                if len(self._resto) > _TROPPO:
                    self._resto.clear()
                break
            riga = self._resto[:fine].decode("ascii", "replace").strip()
            del self._resto[:fine]
            if riga:
                pezzi.append(Pezzo("riga", riga))
        return pezzi

    def _codice_del_no(self) -> str | None:
        """Le due cifre dopo il no; `None` se non sono ancora arrivate."""
        dopo = self._resto[1:]
        spazi = len(dopo) - len(dopo.lstrip(b" "))
        cifre = dopo[spazi : spazi + 2]
        if len(cifre) == 2 and cifre.isdigit():
            del self._resto[: 1 + spazi + 2]
            return cifre.decode("ascii")
        # Un no senza cifre, chiuso dal ritorno a capo o seguito da altro.
        if len(dopo) > spazi and (len(cifre) == 2 or dopo[spazi : spazi + 1] in (b"\r", b"\n")):
            del self._resto[: 1 + spazi]
            return "99"
        return None
