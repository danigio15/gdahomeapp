"""Combivox, in rete di casa: il sito delle centrali Amica ed Elisa con la scheda di rete.

Le centrali Combivox con Amicaweb, Amicaweb Plus o Smartweb hanno un piccolo
sito in HTTP, quello che si apre dal browser. Qui gli si parla come fa il
browser:

 - si entra col codice utente, che sul filo non passa mai com'è: lo si allunga
   a sei cifre, gli si aggiungono due cifre a caso, lo si rimescola due volte
   (una permutazione fissa, poi una a caso che viaggia in coda) e lo si manda
   come `Basic` a `login.cgi` e poi a `login2.cgi`, che si richiama finché non
   dà il biscotto della sessione;
 - `reqProg.cgi?id=9` fa preparare alla centrale i nomi, che poi stanno in
   `labelProgStato.xml` (`a1`… le aree, `z1`… le zone, in esadecimale);
   `jscript9.js` dice che centrale è (`vertype`, `typWeb`);
 - `status9.xml` è tutta la centrale in una riga esadecimale (`<si>`): si
   cerca il segnale `FFFFFF` (al carattere 64 o 96) e da lì si contano i
   posti — sedici byte prima lo stato (a riposo, tempo d'uscita, preallarme,
   allarme), cinque byte prima le aree inserite, un bit per area; cinque byte
   dopo le zone aperte, un bit per zona, poi le zone incluse; in fondo la
   memoria d'allarme;
 - `insAree.xml` con `bIns0=<maschera>&idc=49&fIns=0` dice quali aree devono
   restare inserite: per inserirne una la si aggiunge a quelle che lo sono
   già, per disinserirla la si toglie;
 - `execBypass.xml` con `nCmd=<zona>&idc=49` scambia una zona fra inclusa ed
   esclusa: prima si guarda com'è, e si scambia solo se serve;
 - con la centrale in allarme `insAree.xml` non viene ascoltato: si
   disinserisce da `reqProg.cgi` (`req=255`, poi `req=0`), col codice
   rimescolato in un altro modo, finché la centrale risponde `REDIRECT`. Così
   si disinserisce tutta la centrale, non un'area sola.

Queste centrali inseriscono per aree: un'area è inserita o no, e i parziali
si fanno scegliendo quali aree. Qui ogni area ha perciò solo «fuori».

Ai comandi la centrale non risponde né sì né no. Dopo ogni comando si rilegge
lo stato finché l'effetto si vede; se un'area non si inserisce e ci sono zone
aperte e non escluse, il no è «zone aperte», con quelle zone. La centrale non
dice di quali aree è una zona: si danno tutte quelle aperte.

Il codice di un comando la centrale non lo chiede: comanda chi è entrato. Lo
si confronta qui con quello della configurazione, che è quello con cui si
entra.

Quando la centrale suona non dice per quale zona né per quale area: tiene una
memoria d'allarme per zona, che resta finché non la si cancella. Qui una zona
è «in allarme» se la centrale sta suonando e quella zona è in memoria; e in
allarme sono le aree inserite (tutte, se non ce n'è nessuna).

Pagine, campi, posti nella riga di stato e ordine delle richieste sono quelli
dell'integrazione `ha-combivox-web` di Giammarco (MIT), letta come
riferimento: vedi `LICENZE-DI-RIFERIMENTO.txt`. Provata contro una centrale
finta, non ancora su una vera.
"""

from __future__ import annotations

import asyncio
import base64
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from http.cookies import SimpleCookie
import random
import re
from typing import Any

import aiohttp

from ..const import CONF_CODICE
from ..modello import (
    Area,
    Campo,
    ErroreAccesso,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    Marca,
    NonSiPuo,
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

PORTA = 80
TEMPO_MASSIMO = 10

# Entrare: dopo `login.cgi` la centrale ci pensa; il biscotto lo dà `login2.cgi`,
# non sempre alla prima.
ATTESA_DOPO_L_ACCESSO = 1.0
ATTESA_DEL_BISCOTTO = 1.0
TENTATIVI_DEL_BISCOTTO = 6
# I nomi: la centrale li prepara quando glielo si chiede, e ci mette un po'.
ATTESA_DEI_NOMI = 2.0
TENTATIVI_DEI_NOMI = 5
ATTESA_FRA_I_TENTATIVI_DEI_NOMI = 1.0
# Dopo un comando lo stato cambia un paio di secondi più tardi.
ATTESA_DELL_EFFETTO = 1.0
CONTROLLI_DELL_EFFETTO = 5
# Disinserire in allarme: `RESEND` vuole una parola nuova, `WAIT` la stessa.
TENTATIVI_IN_ALLARME = 5
ATTESA_SE_RIMANDA = 0.5
ATTESA_SE_ASPETTA = 0.2

CIFRE_DEL_CODICE = 6
# Come si rimescola il codice (posti contati da 1) e con che utente.
UTENTE_DELL_ACCESSO = "admin"
PERMUTA_DELL_ACCESSO = (2, 7, 6, 1, 4, 5, 8, 3)
UTENTE_DEL_COMANDO = "combivox"
PERMUTA_DEL_COMANDO = (7, 1, 6, 2, 8, 4, 3, 5)

# `idc`, fisso in ogni comando.
_IDC = 49
# `fIns`: 0 inserisce col tempo d'uscita. (1 forza con le zone aperte, 2 senza ritardi.)
_INSERIMENTO_NORMALE = 0
AREE_AL_MASSIMO = 8
ZONE_AL_MASSIMO = 320

# Il byte di stato, sedici byte prima del segnale.
_IN_USCITA = frozenset({"0E", "0D", "0A"})
_IN_INGRESSO = frozenset({"8D"})
_IN_ALLARME = frozenset({"8C", "88"})

# Il segnale `FFFFFF` sta al carattere 64 (Amicaweb) o 96 (Amicaweb Plus, Smartweb).
_POSTI_DEL_SEGNALE = (64, 96)
_SEGNALE = "FFFFFF"
# La Elisa 24 GSM con Smartweb (segnale a 96, riga di 1506 caratteri) ha le
# zone aperte due byte più in là.
_ELISA_SFASATA = ("ELISA 24 GSM", "smartweb", 96, 1506, 4)

_SI = re.compile(r"<si>\s*([0-9A-Fa-f]+)\s*</si>")
_NOME = re.compile(r"<([az])(\d+)>\s*([0-9A-Fa-f]*)\s*</\1\2>")
_VERTYPE = re.compile(r"var\s+vertype\s*=\s*[\"']([^\"']+)[\"']")
_TYPWEB = re.compile(r"var\s+typWeb\s*=\s*[\"']([^\"']+)[\"']")


# --- La parola d'accesso ---------------------------------------------------------


def codice_pieno(codice: Any) -> str:
    """Il codice come lo vuole la centrale: almeno sei cifre, con gli zeri in coda."""
    return str(codice or "").strip().ljust(CIFRE_DEL_CODICE, "0")


def parola(codice: str, permuta: Sequence[int], mossa: Sequence[int], testa: str, coda: str) -> str:
    """La parola d'accesso: il codice rimescolato.

    Al codice si attaccano due cifre (`coda`); gli otto caratteri si prendono
    nell'ordine di `permuta`, poi in quello di `mossa` (una permutazione di
    1…8 tirata a caso). La parola è: due cifre (`testa`), gli otto caratteri,
    e `mossa` stessa, contata da zero, perché la centrale possa tornare indietro.
    """
    prima = codice + coda
    seconda = "".join(prima[posto - 1] for posto in permuta)
    terza = "".join(seconda[posto - 1] for posto in mossa)
    return testa + terza + "".join(str(posto - 1) for posto in mossa)


def credenziale(utente: str, codice: str, permuta: Sequence[int]) -> str:
    """`utente:parola` in base64, con una parola nuova ogni volta."""
    mossa = random.sample(range(1, 9), 8)
    coda = f"{random.randint(0, 99):02d}"
    testa = f"{random.randint(0, 99):02d}"
    return base64.b64encode(f"{utente}:{parola(codice, permuta, mossa, testa, coda)}".encode()).decode()


# --- La riga di stato ------------------------------------------------------------


def _bit(campo: bytes | None, numero: int) -> bool | None:
    """Il bit di quella zona (o area), contando da 1; `None` se il campo non c'è o non ci arriva."""
    if campo is None or not 1 <= numero <= len(campo) * 8:
        return None
    return bool(campo[(numero - 1) // 8] >> ((numero - 1) % 8) & 1)


@dataclass(frozen=True, slots=True)
class Stato:
    """Quello che dice `status9.xml`, già contato."""

    # Il byte di stato, in esadecimale: «0C» a riposo, «8C» in allarme…
    condizione: str
    # Le aree inserite: il bit 0 è l'area 1.
    inserite: int
    aperte: bytes
    incluse: bytes | None = None
    memoria: bytes | None = None
    anomalie: int | None = None

    def aperta(self, zona: int) -> bool:
        return bool(_bit(self.aperte, zona))

    def esclusa(self, zona: int) -> bool | None:
        inclusa = _bit(self.incluse, zona)
        return None if inclusa is None else not inclusa

    def in_memoria(self, zona: int) -> bool | None:
        return _bit(self.memoria, zona)

    @property
    def in_allarme(self) -> bool:
        return self.condizione in _IN_ALLARME


def leggi_stato(testo: str, *, sfasata: bool = False) -> Stato:
    """Conta i posti nella riga `<si>`. Alza `ValueError` se non è una riga di stato.

    `sfasata` è per la centrale che ha le zone aperte due byte più in là (vedi
    `_ELISA_SFASATA`): vale solo con quel segnale e quella lunghezza.
    """
    trovata = _SI.search(testo)
    if trovata is None:
        raise ValueError("manca la riga di stato")
    si = trovata.group(1).upper()
    segnale = next((p for p in _POSTI_DEL_SEGNALE if si[p : p + len(_SEGNALE)] == _SEGNALE), None)
    if segnale is None:
        raise ValueError("nella riga di stato non c'è il segnale")
    aperte = segnale + 10
    if len(si) < aperte + 2:
        raise ValueError("la riga di stato è troppo corta")
    incluse = aperte + 80 + 4
    anomalie = segnale + 346
    memoria = len(si) - 4 - 80
    if sfasata and (segnale, len(si)) == _ELISA_SFASATA[2:4]:
        aperte += _ELISA_SFASATA[4]

    def campo(da: int) -> bytes:
        pezzo = si[da : da + 80]
        return bytes.fromhex(pezzo[: len(pezzo) // 2 * 2])

    return Stato(
        condizione=si[segnale - 32 : segnale - 30],
        inserite=int(si[segnale - 10 : segnale - 8], 16),
        aperte=campo(aperte),
        incluse=campo(incluse) if len(si) > incluse else None,
        memoria=campo(memoria) if memoria >= anomalie + 2 else None,
        anomalie=int(si[anomalie : anomalie + 2], 16) if len(si) >= anomalie + 2 else None,
    )


def stato_area(inserita: bool, stato: Stato) -> StatoArea:
    """Lo stato della centrale è uno solo: qui lo si dà alle aree a cui tocca."""
    tocca = inserita or not stato.inserite
    if stato.in_allarme and tocca:
        return StatoArea.ALLARME
    if stato.condizione in _IN_INGRESSO and tocca:
        return StatoArea.IN_INGRESSO
    if not inserita:
        return StatoArea.DISINSERITA
    return StatoArea.IN_USCITA if stato.condizione in _IN_USCITA else StatoArea.FUORI


# --- I nomi ----------------------------------------------------------------------


def _nome(esadecimale: str) -> str:
    try:
        grezzo = bytes.fromhex(esadecimale)
    except ValueError:
        return ""
    try:
        nome = grezzo.decode("utf-8")
    except UnicodeDecodeError:
        nome = grezzo.decode("latin-1")
    return nome.replace("\x00", "").strip()


def leggi_nomi(testo: str) -> tuple[dict[int, str], dict[int, str]]:
    """Da `labelProgStato.xml`: (aree, zone), numero → nome. Senza nome non c'è."""
    aree: dict[int, str] = {}
    zone: dict[int, str] = {}
    for genere, numero, esadecimale in _NOME.findall(testo):
        nome = _nome(esadecimale)
        if not nome:
            continue
        if genere == "a" and 1 <= int(numero) <= AREE_AL_MASSIMO:
            aree[int(numero)] = nome
        elif genere == "z" and 1 <= int(numero) <= ZONE_AL_MASSIMO:
            zone[int(numero)] = nome
    return aree, zone


def modello(tipo: str, web: str) -> str:
    """«AMICA 64 GSM» e «Amicaweb» diventano «Amica 64 GSM (Amicaweb)»."""
    parole = [p.capitalize() if p.upper() in ("AMICA", "ELISA") else p.upper() for p in tipo.split()]
    centrale = " ".join(parole)
    return f"{centrale} ({web.strip()})" if centrale and web.strip() else centrale


def _alla_porta(stato: int, tipo: str, testo: str) -> bool:
    """A chi non ha (più) la sessione la centrale dà la pagina d'ingresso, non lo stato."""
    inizio = testo.lstrip()[:15].lower()
    return stato in (401, 403) or "text/html" in tipo.lower() or inizio.startswith(("<!doctype", "<html"))


class Combivox(Marca):
    CHIAVE = "combivox"
    NOME = "Combivox"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        Campo(CONF_CODICE, genere="segreto", credenziale=True),
    )
    INTERVALLO = 5
    ESCLUDE_ZONE = True
    COME = "local_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        self._base = f"http://{self.dati['host']}:{self.dati.get('port') or PORTA}"
        self._codice = codice_pieno(self.dati.get(CONF_CODICE))
        self._propria: aiohttp.ClientSession | None = None
        self._biscotto = ""
        # Questo codice, da quando si è accesi, è già entrato una volta.
        self._gia_entrata = False
        # (`vertype`, `typWeb`), i nomi delle aree e delle zone: si prendono una volta.
        self._tipo: tuple[str, str] | None = None
        self._nomi: tuple[dict[int, str], dict[int, str]] | None = None

    # --- Il filo -------------------------------------------------------------

    async def _chiedi(
        self, metodo: str, percorso: str, corpo: Any = None, testate: dict[str, str] | None = None
    ) -> tuple[int, str, str, SimpleCookie]:
        """Una richiesta. Torna (codice HTTP, tipo del contenuto, testo, biscotti)."""
        if self.sessione is None:
            self._propria = self.sessione = aiohttp.ClientSession()
        testate = dict(testate or {})
        if self._biscotto:
            testate["Cookie"] = self._biscotto
        try:
            async with self.sessione.request(
                metodo,
                f"{self._base}{percorso}",
                data=corpo,
                headers=testate,
                timeout=aiohttp.ClientTimeout(total=TEMPO_MASSIMO),
            ) as risposta:
                testo = (await risposta.read()).decode("utf-8", "replace")
                # Se la centrale rimanda a un'altra pagina, il biscotto può
                # averlo dato prima di rimandare.
                biscotti: SimpleCookie = SimpleCookie()
                for passo in (*risposta.history, risposta):
                    biscotti.update(passo.cookies)
                return risposta.status, risposta.headers.get("Content-Type", ""), testo, biscotti
        except (aiohttp.ClientError, TimeoutError, OSError, ValueError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err

    async def _entra(self) -> None:
        """Prende il biscotto della sessione."""
        self._biscotto = ""
        if not self._codice.isdecimal():
            raise ErroreAccesso("il codice della centrale è fatto di sole cifre")
        basic = credenziale(UTENTE_DELL_ACCESSO, self._codice, PERMUTA_DELL_ACCESSO)
        stato, *_ = await self._chiedi("POST", f"/login.cgi?Basic%20{basic}", {"Basic": basic})
        if stato != 200:
            raise ErroreConnessione(f"risposta inattesa all'accesso (HTTP {stato})")
        await asyncio.sleep(ATTESA_DOPO_L_ACCESSO)
        for _ in range(TENTATIVI_DEL_BISCOTTO):
            await asyncio.sleep(ATTESA_DEL_BISCOTTO)
            *_, biscotti = await self._chiedi("POST", f"/login2.cgi?Basic%20{basic}", {"Basic": basic})
            for nome, briciola in biscotti.items():
                self._biscotto = f"{nome}={briciola.value}"
                self._gia_entrata = True
                return
        # Niente biscotto. Se con questo codice si era già entrati, è più
        # facile che la centrale sia presa (qualcuno è sul suo sito) che non
        # che il codice sia cambiato: non si richiedono le credenziali per questo.
        if self._gia_entrata:
            raise ErroreOccupata("la centrale non fa più entrare: forse qualcun altro è collegato")
        raise ErroreAccesso("la centrale non ha accettato il codice")

    async def _corredo(self) -> tuple[dict[int, str], dict[int, str]]:
        """Che centrale è e come si chiamano aree e zone: una volta, appena entrati."""
        if self._tipo is not None and self._nomi is not None:
            return self._nomi
        await self._entra()
        if self._tipo is None:
            stato, _, testo, _ = await self._chiedi("GET", "/jscript9.js")
            tipo = _VERTYPE.search(testo) if stato == 200 else None
            web = _TYPWEB.search(testo) if stato == 200 else None
            self._tipo = (tipo.group(1).strip() if tipo else "", web.group(1).strip() if web else "")
        if self._nomi is not None:
            return self._nomi
        await self._chiedi("GET", "/reqProg.cgi?id=9", testate={"Referer": f"{self._base}/index.htm?id=6"})
        await asyncio.sleep(ATTESA_DEI_NOMI)
        nomi: tuple[dict[int, str], dict[int, str]] = ({}, {})
        risposto = False
        for giro in range(TENTATIVI_DEI_NOMI):
            if giro:
                await asyncio.sleep(ATTESA_FRA_I_TENTATIVI_DEI_NOMI)
            stato, _, testo, _ = await self._chiedi("GET", "/labelProgStato.xml")
            if stato != 200:
                continue
            risposto = True
            nomi = leggi_nomi(testo)
            if nomi[0] or nomi[1]:
                # Si tengono solo se ci sono: una pagina vuota può essere solo presto.
                self._nomi = nomi
                break
        if not risposto:
            raise ErroreConnessione("la centrale non dà i nomi delle aree e delle zone")
        return nomi

    @property
    def _sfasata(self) -> bool:
        tipo, web = self._tipo or ("", "")
        return tipo.upper() == _ELISA_SFASATA[0] and _ELISA_SFASATA[1] in web.lower()

    async def _stato(self) -> Stato:
        """La riga di stato, adesso. Se la sessione è scaduta si rientra, una volta."""
        if not self._biscotto:
            await self._entra()
        rientrata = False
        while True:
            stato, tipo, testo, _ = await self._chiedi("GET", "/status9.xml")
            if not _alla_porta(stato, tipo, testo):
                break
            if rientrata:
                raise ErroreConnessione("la centrale non riconosce la sessione appena aperta")
            rientrata = True
            await self._entra()
        if stato != 200:
            raise ErroreConnessione(f"risposta inattesa (HTTP {stato})")
        try:
            return leggi_stato(testo, sfasata=self._sfasata)
        except ValueError as err:
            raise ErroreConnessione(f"risposta che non capisco: {err}") from err

    async def apri(self) -> None:
        await self._corredo()

    async def chiudi(self) -> None:
        self._biscotto = ""
        if self._propria is not None:
            propria, self._propria, self.sessione = self._propria, None, None
            await propria.close()

    # --- Le letture ------------------------------------------------------------

    async def leggi(self) -> Quadro:
        aree, zone = await self._corredo()
        stato = await self._stato()
        return Quadro(
            aree=tuple(
                Area(id=str(n), nome=aree[n], stato=stato_area(bool(stato.inserite >> (n - 1) & 1), stato))
                for n in sorted(aree)
            ),
            zone=tuple(
                Zona(
                    id=str(n),
                    numero=n,
                    nome=zone[n],
                    aperta=stato.aperta(n),
                    esclusa=stato.esclusa(n),
                    allarme=None if stato.in_memoria(n) is None else bool(stato.in_allarme and stato.in_memoria(n)),
                )
                for n in sorted(zone)
            ),
            modello=modello(*(self._tipo or ("", ""))),
            guasti={} if stato.anomalie is None else {"guasto": stato.anomalie != 0},
        )

    # --- I comandi -------------------------------------------------------------

    def _vaglia(self, codice: str | None) -> None:
        """La centrale non chiede un codice per comando: lo si confronta con quello con cui si entra."""
        if codice and codice_pieno(codice) != self._codice:
            raise ErroreCodice("il codice non è quello della centrale")

    @staticmethod
    def _numero(ident: str, nomi: dict[int, str], cosa: str) -> int:
        try:
            numero = int(ident)
        except (TypeError, ValueError):
            numero = 0
        if numero not in nomi:
            raise ErroreComando(f"{cosa} «{ident}» in questa centrale non c'è")
        return numero

    async def _comanda(self, percorso: str, corpo: Any, testate: dict[str, str] | None = None) -> str:
        """Un comando, una volta sola: non lo si ripete mai da sé (uno scambio ripetuto si disfa)."""
        stato, _, testo, _ = await self._chiedi("POST", percorso, corpo, testate)
        if stato != 200:
            raise ErroreComando(f"HTTP {stato}")
        return testo

    async def _aspetta(self, fatto: Callable[[Stato], bool]) -> tuple[bool, Stato]:
        """Rilegge lo stato finché l'effetto del comando si vede, per un po'."""
        for _ in range(CONTROLLI_DELL_EFFETTO - 1):
            await asyncio.sleep(ATTESA_DELL_EFFETTO)
            stato = await self._stato()
            if fatto(stato):
                return True, stato
        await asyncio.sleep(ATTESA_DELL_EFFETTO)
        stato = await self._stato()
        return fatto(stato), stato

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        if modo != "fuori":
            raise NonSiPuo(f"questa centrale inserisce un'area per intero: «{modo}» non c'è")
        self._vaglia(codice)
        aree, zone = await self._corredo()
        bit = 1 << (self._numero(area, aree, "l'area") - 1)
        adesso = await self._stato()
        if adesso.inserite & bit:
            return
        await self._comanda("/insAree.xml", f"bIns0={adesso.inserite | bit}&idc={_IDC}&fIns={_INSERIMENTO_NORMALE}")
        # L'area segnata, o il tempo d'uscita che parte (se non c'era già prima del comando).
        partiva = adesso.condizione in _IN_USCITA
        inserita, dopo = await self._aspetta(
            lambda s: bool(s.inserite & bit) or (s.condizione in _IN_USCITA and not partiva)
        )
        if inserita:
            return
        aperte = [str(n) for n in sorted(zone) if dopo.aperta(n) and not dopo.esclusa(n)]
        if aperte:
            raise ZoneAperte(aperte)
        raise ErroreComando("la centrale non ha inserito l'area")

    async def disinserisci(self, area: str, codice: str | None) -> None:
        self._vaglia(codice)
        aree, _ = await self._corredo()
        bit = 1 << (self._numero(area, aree, "l'area") - 1)
        adesso = await self._stato()
        if adesso.in_allarme:
            await self._spegni_l_allarme()
        elif adesso.inserite & bit or adesso.condizione in _IN_USCITA | _IN_INGRESSO:
            await self._comanda(
                "/insAree.xml", f"bIns0={adesso.inserite & ~bit}&idc={_IDC}&fIns={_INSERIMENTO_NORMALE}"
            )
        else:
            return
        disinserita, _ = await self._aspetta(lambda s: not s.inserite & bit)
        if not disinserita:
            raise ErroreComando("la centrale non ha disinserito l'area")

    async def _spegni_l_allarme(self) -> None:
        """Con la centrale in allarme si disinserisce da `reqProg.cgi`: tutta la centrale."""
        testate = {"Referer": f"{self._base}/index.htm?id=10&req=0", "Content-Type": "text/plain;charset=UTF-8"}
        corpo = ""
        for giro in range(TENTATIVI_IN_ALLARME):
            if giro:
                await asyncio.sleep(ATTESA_SE_RIMANDA)
            basic = credenziale(UTENTE_DEL_COMANDO, self._codice, PERMUTA_DEL_COMANDO)
            corpo = f"txt_zip=Basic={basic}&hTxt=Basic={basic}&ncc={CIFRE_DEL_CODICE}"
            risposta = await self._comanda("/reqProg.cgi?req=255", corpo, testate)
            if "REDIRECT" in risposta:
                return
            if "WAIT" in risposta:
                break
        else:
            raise ErroreComando("la centrale in allarme non ha accettato il disinserimento")
        # Ha detto di aspettare: si insiste con la stessa parola.
        for giro in range(TENTATIVI_IN_ALLARME):
            if giro:
                await asyncio.sleep(ATTESA_SE_ASPETTA)
            if "REDIRECT" in await self._comanda("/reqProg.cgi?req=0", corpo, testate):
                return
        raise ErroreComando("la centrale in allarme non ha finito di disinserire")

    async def escludi(self, zona: str, esclusa: bool, codice: str | None) -> None:
        self._vaglia(codice)
        _, zone = await self._corredo()
        numero = self._numero(zona, zone, "la zona")
        adesso = (await self._stato()).esclusa(numero)
        if adesso is None:
            raise NonSiPuo("questa centrale non dice quali zone sono escluse: non si può scambiarne una alla cieca")
        if adesso == esclusa:
            return
        await self._comanda("/execBypass.xml", {"nCmd": str(numero), "idc": str(_IDC)})
        fatto, _ = await self._aspetta(lambda s: s.esclusa(numero) == esclusa)
        if not fatto:
            raise ErroreComando("la centrale non ha " + ("escluso" if esclusa else "ripreso") + " la zona")
