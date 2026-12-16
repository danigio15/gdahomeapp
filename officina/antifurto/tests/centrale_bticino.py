"""Un gateway OpenWebNet finto con dietro un antifurto MyHOME: righe di testo su 127.0.0.1.

Parla come il gateway vero (il formato è quello documentato in
`marche/bticino.py`): saluta con `*#*1##`, apre sessioni di comando
(`*99*0##`) e d'ascolto (`*99*1##`), e chiede la password in uno dei tre modi —
nessuna, la password OPEN di sole cifre, la prova a vicenda con SHA-1 o
SHA-256. Alle domande sul «chi» 5 risponde come nelle catture riportate
dall'integrazione MyHOME: un F454 con le righe di stato dal «dove» vuoto
(`*5*1*##`, `*5*5*##`, `*5*7*##`, `*5*9*##`), un MH202 con `*5*9*0##`; e, a
scelta, con le zone nella stessa risposta (`*5*11*#1##`) come fa un MH200.

Come la centrale vera, a chi prova a inserire o disinserire con una riga del
«chi» 5 dice di no e non fa niente. Inserire e disinserire, qui, lo si fa «dal
tastierino» (`inserisci`, `disinserisci`), e chi ascolta sente passare le righe
che passerebbero sul bus.

I conti delle password non sono presi dalla marca: quelli della prova a
vicenda sono rifatti qui, e per la password OPEN ci sono numeri e risposte già
calcolati con la libreria di riferimento (`OWNd`, Apache-2.0).
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
import re
import secrets
from unittest.mock import patch

PASSWORD = "246810"
NOMI = "0=Casa, 1=Porta ingresso, 2=Finestra cucina, 3=IR soggiorno"

SI = "*#*1##"
NO = "*#*0##"

# La password OPEN: i numeri che il gateway manda e quello che deve tornare
# quando la password è PASSWORD (calcolati con `calculate_open_password` di OWNd).
RISPOSTE_OPEN = {
    "603356072": "237031440",
    "198273645": "3217292895",
    "907856341": "4244628795",
}
_ALGORITMO = {"sha1": ("1", hashlib.sha1), "sha256": ("2", hashlib.sha256)}

_DOMANDA_DI_ZONA = re.compile(r"\*#5\*#(\d+)##")


def _in_cifre(esadecimale: str) -> str:
    return "".join(f"{int(cifra, 16):02d}" for cifra in esadecimale)


def _da_cifre(cifre: str) -> str:
    return "".join(f"{int(cifre[i : i + 2]):x}" for i in range(0, len(cifre), 2))


class CentraleBticinoFinta:
    def __init__(self, *, accesso: str = "sha256", stile: str = "f454", zone_nel_quadro: bool = False) -> None:
        # «nessuno», «open», «sha1», «sha256»
        self.accesso = accesso
        # «f454»: stato, batteria e rete col «dove» vuoto. «mh202»: solo lo stato, col «dove» 0.
        self.stile = stile
        # Le zone stanno già nella risposta alla domanda sulla centrale.
        self.zone_nel_quadro = zone_nel_quadro
        self.password = PASSWORD
        self.inserita = False
        # Le zone che l'impianto usa: vero se attiva, falso se parzializzata.
        self.zone: dict[int, bool] = {1: True, 2: True, 3: True}
        self.batteria_scarica = False
        self.senza_rete = False
        self.senza_antifurto = False  # il gateway c'è, la centrale antifurto no
        self.senza_ascolto = False  # dice no a chi chiede una sessione d'ascolto
        self.rifiuta = False  # dice no a chi chiede una sessione, qualunque sia
        self.piena = 0  # quante sessioni di comando chiude ancora a metà dell'accesso
        self.muta = False  # accetta il collegamento e non dice niente
        self.straniera = False  # non è un gateway: saluta in un'altra lingua
        self.bugiarda = False  # accetta la password ma non sa dare la sua prova
        self.senza_fine = False  # risponde alle domande e non chiude mai col sì
        # Quello che è passato sul filo.
        self.sessioni: list[str] = []  # «comando», «ascolto»: quelle arrivate in fondo all'accesso
        self.ricevute: list[str] = []  # ogni riga arrivata, in ordine
        self.domande: list[str] = []  # le righe arrivate su una sessione di comando aperta
        self.comandi: list[str] = []  # quelle che provavano a comandare il «chi» 5
        self.porta = 0
        self._server: asyncio.Server | None = None
        self._collegati: set[asyncio.StreamWriter] = set()
        self._in_ascolto: set[asyncio.StreamWriter] = set()
        self._numeri = iter(())

    # --- Per le prove ----------------------------------------------------------

    @property
    def in_ascolto(self) -> int:
        """Quante sessioni d'ascolto sono aperte adesso."""
        return len(self._in_ascolto)

    async def annuncia(self, *righe: str) -> None:
        """Fa passare delle righe sul bus: le sente chi ascolta."""
        for scrittore in list(self._in_ascolto):
            scrittore.write("".join(righe).encode("ascii"))
            with contextlib.suppress(OSError):
                await scrittore.drain()

    async def inserisci(self) -> None:
        """Dal tastierino. Sul bus passa «attiva» e poi «inserito»."""
        self.inserita = True
        await self.annuncia("*5*1*0##", "*5*8*0##")

    async def disinserisci(self) -> None:
        self.inserita = False
        await self.annuncia("*5*2*0##", "*5*1*0##", "*5*9*0##")

    async def parzializza(self, zona: int, parzializzata: bool = True) -> None:
        self.zone[zona] = not parzializzata
        await self.annuncia(f"*5*{18 if parzializzata else 11}*#{zona}##")

    async def butta_giu_chi_ascolta(self) -> None:
        """Come quando il gateway rinnova le sue sessioni."""
        for scrittore in list(self._in_ascolto):
            scrittore.close()
        while self._in_ascolto:
            await asyncio.sleep(0.001)

    # --- Il server -------------------------------------------------------------

    async def avvia(self) -> None:
        self._server = await asyncio.start_server(self._servi, "127.0.0.1", 0)
        self.porta = self._server.sockets[0].getsockname()[1]

    async def ferma(self) -> None:
        if self._server is None:
            return
        self._server.close()
        for scrittore in list(self._collegati):
            scrittore.close()
        # Chi era collegato deve avere il tempo di accorgersene.
        for _ in range(200):
            if not self._collegati:
                break
            await asyncio.sleep(0.005)
        await self._server.wait_closed()
        self._server = None

    async def _riga(self, lettore: asyncio.StreamReader) -> str:
        riga = (await lettore.readuntil(b"##")).decode("ascii")
        self.ricevute.append(riga)
        return riga

    @staticmethod
    async def _manda(scrittore: asyncio.StreamWriter, *righe: str) -> None:
        scrittore.write("".join(righe).encode("ascii"))
        await scrittore.drain()

    async def _servi(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        self._collegati.add(scrittore)
        try:
            await self._sessione(lettore, scrittore)
        except (asyncio.IncompleteReadError, OSError):
            pass
        finally:
            self._collegati.discard(scrittore)
            self._in_ascolto.discard(scrittore)
            scrittore.close()

    async def _sessione(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> None:
        if self.muta:
            await lettore.read()
            return
        if self.straniera:
            await self._manda(scrittore, "220 pronto##")
            return
        await self._manda(scrittore, SI)
        richiesta = await self._riga(lettore)
        if richiesta not in ("*99*0##", "*99*1##"):
            await self._manda(scrittore, NO)
            return
        genere = "comando" if richiesta == "*99*0##" else "ascolto"
        if genere == "comando" and self.piena:
            # Come un MH201 con le sessioni finite: accetta e chiude a metà.
            self.piena -= 1
            return
        if self.rifiuta or (genere == "ascolto" and self.senza_ascolto):
            await self._manda(scrittore, NO)
            return
        if not await self._accesso(lettore, scrittore):
            return
        self.sessioni.append(genere)
        if genere == "ascolto":
            self._in_ascolto.add(scrittore)
            await lettore.read()
            return
        while True:
            domanda = await self._riga(lettore)
            self.domande.append(domanda)
            await self._manda(scrittore, *self._rispondi(domanda))

    async def _accesso(self, lettore: asyncio.StreamReader, scrittore: asyncio.StreamWriter) -> bool:
        if self.accesso == "nessuno":
            await self._manda(scrittore, SI)
            return True
        if self.accesso == "open":
            numero = next(self._numeri, None)
            if numero is None:
                self._numeri = iter(RISPOSTE_OPEN)
                numero = next(self._numeri)
            await self._manda(scrittore, f"*#{numero}##")
            giusta = await self._riga(lettore) == f"*#{RISPOSTE_OPEN[numero]}##"
            await self._manda(scrittore, SI if giusta else NO)
            return giusta
        codice, impronta = _ALGORITMO[self.accesso]
        await self._manda(scrittore, f"*98*{codice}##")
        if await self._riga(lettore) != SI:
            return False
        ra = secrets.token_hex(impronta().digest_size)
        await self._manda(scrittore, f"*#{_in_cifre(ra)}##")
        prova = re.fullmatch(r"\*#(\d+)\*(\d+)##", await self._riga(lettore))
        if prova is None:
            await self._manda(scrittore, NO)
            return False
        rb = _da_cifre(prova[1])
        della_password = impronta(self.password.encode()).hexdigest()
        attesa = impronta(f"{ra}{rb}736F70653E636F70653E{della_password}".encode()).hexdigest()
        if prova[2] != _in_cifre(attesa):
            await self._manda(scrittore, NO)
            return False
        mia = impronta(f"{ra}{rb}{della_password}".encode()).hexdigest()
        if self.bugiarda:
            mia = mia[::-1]
        await self._manda(scrittore, f"*#{_in_cifre(mia)}##")
        return await self._riga(lettore) == SI

    def _rispondi(self, domanda: str) -> list[str]:
        if domanda in ("*#5*0##", "*#5##"):
            if self.senza_antifurto:
                return [NO]
            return [*self.quadro(), *([] if self.senza_fine else [SI])]
        if zona := _DOMANDA_DI_ZONA.fullmatch(domanda):
            numero = int(zona[1])
            if self.senza_antifurto or numero not in self.zone:
                return [NO]
            return [self._riga_di_zona(numero), SI]
        if domanda.startswith("*5*"):
            # Inserire, disinserire, far suonare: la centrale da qui non lo accetta.
            self.comandi.append(domanda)
        return [NO]

    def _riga_di_zona(self, numero: int) -> str:
        return f"*5*{11 if self.zone[numero] else 18}*#{numero}##"

    def quadro(self) -> list[str]:
        """Le righe con cui il gateway risponde alla domanda sulla centrale."""
        dove = "0" if self.stile == "mh202" else ""
        righe = []
        if self.stile == "f454":
            righe += [
                f"*5*1*{dove}##",
                f"*5*{10 if self.batteria_scarica else 5}*{dove}##",
                f"*5*{6 if self.senza_rete else 7}*{dove}##",
            ]
        righe.append(f"*5*{8 if self.inserita else 9}*{dove}##")
        if self.zone_nel_quadro:
            righe += [self._riga_di_zona(numero) for numero in sorted(self.zone)]
        return righe


def dati_di_prova(finta: CentraleBticinoFinta) -> dict:
    """I dati della procedura guidata che portano a questo gateway finto."""
    dati = {"host": "127.0.0.1", "port": finta.porta, "nomi": NOMI}
    return dati if finta.accesso == "nessuno" else {**dati, "password": finta.password}


def collega(finta: CentraleBticinoFinta | None) -> contextlib.AbstractContextManager:
    """Quello che serve perché la marca arrivi alla finta: niente. Ma l'attesa
    prima di riprovare quando il gateway ha le sessioni prese, qui no."""
    return patch("custom_components.gdahome_antifurto.marche.bticino.ATTESA_SE_OCCUPATO", 0)
