"""Un processore finto: parla il protocollo vero su una porta vera.

È scritto dal documento del costruttore («Serial Control Protocol» v5.14), non
da un processore: quello che il documento non dice qui si può girare in tutti
e due i modi (`fine_del_si`, `eco`, `avvisa`), e le prove li provano entrambi.

Tiene quello che tiene un processore: i livelli e i muti di ogni posto, il
segnale, i moduli del progetto coi loro nomi, i gruppi, il preset attivo. E fa
quello che fa un processore: ignora un livello mandato a un canale muto,
risponde `ACK` o `NAK` ai moduli e niente ai comandi del dispositivo, avvisa
chi si è iscritto, e butta giù tutti quando il programma di progetto va in
linea.
"""

from __future__ import annotations

import asyncio
import contextlib
import re

ACK = b"\x06"
NAK = b"\x15"

# I posti di ogni modello e quanti canali hanno (tabella 1 del documento).
POSTI = {
    "ex_440c": {1: 4, 3: 4, 7: 32, 0xA: 4},
    "ex_1280c": {1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 7: 128, 0xA: 4},
}

_FRASE = re.compile(r"^([A-Z]+)\s*(.*)$")
_MODULO = re.compile(r'^"(.+)"((?:>\d+)+)(?:=(.*))?$')


class ProcessoreFinto:
    def __init__(self, modello: str = "ex_440c") -> None:
        self.posti = dict(POSTI[modello])
        # In passi di mezzo dB da -60: 0x78 è 0 dB.
        self.volumi = {(p, c): 0x78 for p, quanti in self.posti.items() for c in range(1, quanti + 1)}
        self.muti = dict.fromkeys(self.volumi, False)
        self.segnali = {p: [0] * quanti for p, quanti in self.posti.items()}
        # I moduli del progetto: nome → {indice: valore}. Chi ha `livello` lo
        # tiene fra -60,5 e +12.
        self.moduli: dict[str, dict[int, str]] = {
            "Gain 1": {1: "0", 2: "F"},
            "#Palco": {1: "-6", 2: "O"},
            "Input 1": {1: "L", 2: "24", 3: "-10", 4: "F", 5: "F"},
            "Selettore 1": {1: "2"},
        }
        self.livelli_dei_moduli = {("Gain 1", 1), ("#Palco", 1), ("Input 1", 3)}
        self.gruppi = {1: 0x78, 2: 0xFF}
        self.muti_dei_gruppi = {1: False, 2: True}
        self.scena = 0
        # Che cosa fa un preset quando lo si richiama.
        self.scene = {1: {"volumi": {(3, 1): 0x64}, "muti": {(3, 2): True}}}

        # Come si comporta dove il documento non è chiaro.
        self.fine_del_si = b"\r"
        self.avvisa = True
        self.eco = False
        self.zitto = False

        self.ricevute: list[str] = []
        self.porta = 0
        self._servente: asyncio.Server | None = None
        self._collegati: dict[asyncio.StreamWriter, set[str]] = {}

    # --- Accendere e spegnere --------------------------------------------------

    async def avvia(self) -> None:
        self._servente = await asyncio.start_server(self._serve, "127.0.0.1", self.porta)
        self.porta = self._servente.sockets[0].getsockname()[1]

    async def ferma(self) -> None:
        if self._servente is not None:
            self._servente.close()
            self._servente = None
        await self.butta_giu()

    async def butta_giu(self) -> None:
        """Il programma di progetto va in linea: i collegamenti cadono tutti."""
        for scrive in list(self._collegati):
            scrive.close()
            with contextlib.suppress(Exception):
                await scrive.wait_closed()
        self._collegati.clear()

    @property
    def collegati(self) -> int:
        return len(self._collegati)

    # --- Quello che succede fuori da qui ----------------------------------------

    def muovi_il_volume(self, posto: int, canale: int, passi: int) -> None:
        """Qualcuno muove un cursore da un'altra parte."""
        self.volumi[(posto, canale)] = passi
        self._avvisa(f"GV {posto:x},{canale:x}", None)

    def muovi_il_modulo(self, nome: str, indice: int, valore: str) -> None:
        self.moduli[nome][indice] = valore
        self._avvisa(f'GA "{nome}">{indice}', None)

    # --- Il filo -----------------------------------------------------------------

    async def _serve(self, legge: asyncio.StreamReader, scrive: asyncio.StreamWriter) -> None:
        self._collegati[scrive] = set()
        try:
            while True:
                riga = await legge.readuntil(b"\r")
                frase = riga.decode("ascii", "replace").strip()
                if not frase:
                    continue
                self.ricevute.append(frase)
                if self.zitto:
                    continue
                risposta = self._rispondi(frase, scrive)
                if risposta:
                    scrive.write(risposta)
                    await scrive.drain()
        except (asyncio.IncompleteReadError, ConnectionError, OSError):
            pass
        finally:
            self._collegati.pop(scrive, None)
            scrive.close()

    def _avvisa(self, domanda: str, da: asyncio.StreamWriter | None) -> None:
        """Dice il valore nuovo a chi si è iscritto a quella domanda."""
        for scrive, iscrizioni in list(self._collegati.items()):
            if domanda not in iscrizioni or (scrive is da and not self.eco):
                continue
            adesso = self._rispondi(domanda, None)
            if adesso:
                scrive.write(adesso)

    @staticmethod
    def _riga(testo: str) -> bytes:
        return testo.encode("ascii") + b"\r"

    def _no(self, codice: str) -> bytes:
        return NAK + codice.encode("ascii") + b"\r"

    def _rispondi(self, frase: str, da: asyncio.StreamWriter | None) -> bytes:
        m = _FRASE.match(frase)
        if not m:
            return b""
        comando, resto = m[1], m[2].strip()
        try:
            return getattr(self, f"_{comando.lower()}", lambda *_: b"")(resto, da)
        except (ValueError, KeyError, IndexError):
            return b""

    # --- I comandi del dispositivo: in esadecimale, e ai comandi non si risponde ---

    def _posto(self, resto: str, quanti: int) -> list[str]:
        pezzi = [p.strip() for p in resto.split(",")]
        if len(pezzi) != quanti:
            raise ValueError(resto)
        return pezzi

    def _gv(self, resto: str, _da) -> bytes:
        p, c = (int(x, 16) for x in self._posto(resto, 2))
        return self._riga(f"GV {p:x},{c:x},{self.volumi[(p, c)]:x}")

    def _sv(self, resto: str, da) -> bytes:
        p, c, passi = (int(x, 16) for x in self._posto(resto, 3))
        # «Set Volume commands will be ignored if the channel is muted.»
        if (p, c) in self.volumi and not self.muti[(p, c)] and 0 <= passi <= 0x90:
            self.volumi[(p, c)] = passi
            self._avvisa(f"GV {p:x},{c:x}", da)
        return b""

    def _gm(self, resto: str, _da) -> bytes:
        p, c = (int(x, 16) for x in self._posto(resto, 2))
        return self._riga(f"GM {p:x},{c:x},{'M' if self.muti[(p, c)] else 'U'}")

    def _sm(self, resto: str, da) -> bytes:
        p, c, come = self._posto(resto, 3)
        dove = (int(p, 16), int(c, 16))
        self.muti[dove] = {"M": True, "U": False, "T": not self.muti[dove]}[come.upper()]
        self._avvisa(f"GM {dove[0]:x},{dove[1]:x}", da)
        return b""

    def _gl(self, resto: str, _da) -> bytes:
        p = int(resto, 16)
        return self._riga(f"GL {p:x} [{','.join(f'{v:x}' for v in self.segnali[p])}]")

    # --- I comandi del sistema ------------------------------------------------------

    def _gs(self, _resto: str, _da) -> bytes:
        return self._riga(f"S {self.scena:x}")

    def _ss(self, resto: str, da) -> bytes:
        self.scena = int(resto, 16)
        effetto = self.scene.get(self.scena, {})
        self.volumi.update(effetto.get("volumi", {}))
        self.muti.update(effetto.get("muti", {}))
        self._avvisa("GS", da)
        return b""

    def _gg(self, resto: str, _da) -> bytes:
        n = int(resto, 16)
        return self._riga(f"GG {n:x},{self.gruppi[n]:x}")

    def _sg(self, resto: str, da) -> bytes:
        n, passi = (int(x, 16) for x in self._posto(resto, 2))
        if n in self.gruppi:
            self.gruppi[n] = passi
            self._avvisa(f"GG {n:x}", da)
        return b""

    def _gn(self, resto: str, _da) -> bytes:
        n = int(resto, 16)
        return self._riga(f"GN {n:x},{'M' if self.muti_dei_gruppi[n] else 'U'}")

    def _sn(self, resto: str, da) -> bytes:
        n, come = self._posto(resto, 2)
        numero = int(n, 16)
        self.muti_dei_gruppi[numero] = {"M": True, "U": False, "T": not self.muti_dei_gruppi[numero]}[come.upper()]
        self._avvisa(f"GN {numero:x}", da)
        return b""

    # --- I moduli: in chiaro, col sì e col no ------------------------------------

    def _ga(self, resto: str, _da) -> bytes:
        m = _MODULO.match(resto)
        if not m or m[3] is not None:
            return self._no("99")
        indici = [int(i) for i in m[2].strip(">").split(">")]
        if m[1] not in self.moduli:
            return self._no("01")
        if len(indici) != 1 or indici[0] not in self.moduli[m[1]]:
            return self._no("02")
        return self._riga(f'GA "{m[1]}">{indici[0]}={self.moduli[m[1]][indici[0]]}')

    def _sa(self, resto: str, da) -> bytes:
        m = _MODULO.match(resto)
        if not m or m[3] is None:
            return self._no("99")
        nome, valore = m[1], m[3].strip()
        indici = [int(i) for i in m[2].strip(">").split(">")]
        if nome not in self.moduli:
            return self._no("01")
        if len(indici) != 1 or indici[0] not in self.moduli[nome]:
            return self._no("02")
        indice = indici[0]
        if (nome, indice) in self.livelli_dei_moduli:
            try:
                livello = float(valore)
            except ValueError:
                return self._no("03")
            if not -60.5 <= livello <= 12:
                return self._no("03")
            valore = f"{livello:g}"
        elif self.moduli[nome][indice] in ("O", "F"):
            if valore.upper() not in ("O", "F", "T"):
                return self._no("03")
            valore = {"O": "O", "F": "F", "T": "F" if self.moduli[nome][indice] == "O" else "O"}[valore.upper()]
        elif nome.startswith("Selettore") and not (valore.isdigit() and 1 <= int(valore) <= 16):
            return self._no("03")
        self.moduli[nome][indice] = valore
        self._avvisa(f'GA "{nome}">{indice}', da)
        return ACK + self.fine_del_si

    # --- Gli avvisi --------------------------------------------------------------

    def _sub(self, resto: str, da) -> bytes:
        if not self.avvisa:
            return b""
        if not resto:
            return self._riga("SUB yes")
        domanda = resto[1:-1] if resto.startswith('"') and resto.endswith('"') else ""
        adesso = self._rispondi(domanda, None) if domanda[:2] in ("GV", "GM", "GA", "GG", "GN", "GS") else b""
        if not adesso or adesso.startswith(NAK):
            return self._riga(f'SUB "{domanda}",no')
        if da is not None:
            self._collegati[da].add(domanda)
        # Il sì, e subito il valore di adesso.
        return self._riga(f'SUB "{domanda}",yes') + adesso

    def _uns(self, resto: str, da) -> bytes:
        domanda = resto[1:-1] if resto.startswith('"') and resto.endswith('"') else ""
        if da is not None:
            self._collegati[da].discard(domanda)
        return self._riga(f'UNS "{domanda}",yes')
