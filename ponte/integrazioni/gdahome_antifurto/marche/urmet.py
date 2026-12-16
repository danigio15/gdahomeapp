"""Urmet 1067, in rete di casa: l'interfaccia web della centrale (il suo «WebServer»).

La centrale, col suo modulo di rete, ha una pagina web; quella pagina parla
con la centrale in HTTP, con domande e risposte in JSON. Ogni risposta è
`{"result": "ACK", "data": …}` oppure `{"result": "NAK", …}`:

 - `GET /sys/info.cgi`, senza entrare: il modello (`cmodel`), la versione
   (`swpver`) e `sesstate`, cioè chi tiene la sessione in questo momento
   (-1 nessuno, 1 qualcuno entrato dal web, 4 qualcuno col codice);
 - `POST /user/login.cgi` con `{"user": …, "pwd": md5(md5(password))}` apre la
   sessione; ogni richiesta porta un biscotto `TRACKID`, e l'accesso ne dà uno
   nuovo che vale da lì in poi. `POST /user/logout.cgi` la chiude;
 - `GET /spweco/plantstructure.cgi`: com'è fatto l'impianto, `cfgzone` (le
   «zone» Urmet, coi loro `NID` e `NAME`) e `cfgsensor` (gli ingressi, con
   `PID`, le zone di cui fanno parte);
 - `GET /spweco/detailedstates.cgi`: `activezone` (le zone inserite) e
   `sensorstate`, per ogni ingresso che ha qualcosa da dire `O` (aperto),
   `X` (isolato) e `A` (memoria d'allarme);
 - `GET /spweco/getfailures.cgi` (le anomalie) e `getbreakings.cgi` (gli
   eventi d'allarme, ognuno con l'ingresso `ID` e la data `DATE`);
 - `POST /spweco/access.cgi` con `{"code": …}` porta la sessione al livello
   dell'utente della centrale; solo allora valgono `activate.cgi` e
   `deactivate.cgi` con `{"zone": [numeri]}`, ed `exclude.cgi` e `include.cgi`
   con `{"sensor": [numeri]}`.

Le parole: la «zona» Urmet è un gruppo di ingressi che si inserisce insieme,
cioè quello che qui si chiama area; l'«ingresso» Urmet è la zona. Ogni area si
inserisce e si disinserisce da sola, e basta: i parziali di questa centrale
sono le sue aree, non modi di un'area, quindi qui c'è solo «fuori».

La centrale tiene una sessione sola. Per questo si entra, si legge e si esce
ogni volta, e di serie una volta al minuto: nel frattempo l'app e il browser
restano liberi. Se la sessione ce l'ha qualcun altro la lettura salta, e per
qualche giro resta buono l'ultimo quadro (mai dopo un comando). Dopo un
comando la sessione resta aperta per la lettura che segue, così il comando e
lo stato nuovo passano da un accesso solo. L'accesso rifiutato non dice
perché: se `sesstate` dice che la sessione è di un altro è «occupata»,
altrimenti si riprova una volta e poi sono le credenziali.

Il codice utente serve solo per comandare. Quello tenuto in memoria lo si
prova una volta all'apertura, perché uno sbagliato si sappia subito: codici
sbagliati ripetuti bloccano la centrale.

Quello che la centrale non dice lo si ricava, e va saputo:

 - che un'area sta suonando: quando, dopo averla vista inserita, tra gli
   eventi d'allarme ne compare uno nuovo di un suo ingresso;
 - che non inserisce per una zona aperta: quando al comando dice di no, o dice
   di sì e l'area non risulta inserita, e ha ingressi aperti non isolati.

Gli indirizzi, i campi e i tempi (le riprove dopo l'accesso, i valori senza
senso subito dopo un cambio) sono quelli dell'integrazione `urmet_1067` di
Alberto Giardino (MIT), letta come riferimento: vedi
`LICENZE-DI-RIFERIMENTO.txt`. Provata contro una centrale finta, non ancora su
una vera.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator, Callable
import contextlib
from dataclasses import dataclass
import hashlib
import json
import time
from typing import Any
import uuid

import aiohttp

from ..const import CONF_CODICE
from ..modello import (
    Area,
    Campo,
    ErroreAccesso,
    ErroreCentrale,
    ErroreCodice,
    ErroreComando,
    ErroreConnessione,
    ErroreOccupata,
    Marca,
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

CONF_UTENTE = "utente"
CONF_PASSWORD = "password"

PORTA = 80
TEMPO_MASSIMO = 15
# Dopo l'accesso lo stato arriva NAK per qualche secondo, mentre la pagina si
# allinea con la centrale; e subito dopo un cambio può arrivare con valori
# senza senso. Si richiede, poco dopo, per un po'.
RIPROVE_LETTURA = 6
ATTESA_LETTURA = 2.0
# Un comando accettato la centrale lo riporta nello stato un momento dopo.
RIPROVE_COMANDO = 6
ATTESA_COMANDO = 2.0
# La centrale lascia cadere una sessione ferma dopo 120 secondi: una sessione
# la si riusa solo se ci si è parlato da meno di così.
SESSIONE_FRESCA = 30.0
# Quante letture di fila possono saltare (la sessione è di un altro, la pagina
# non risponde) tenendo buono l'ultimo quadro.
LETTURE_SALTATE = 4
# Un accesso rifiutato a sessione libera si riprova, una volta sola.
PROVE_D_ACCESSO = 2
# Quando il modello non si legge: è la serie per cui è scritta questa marca.
SERIE = "1067"

_MODI = ("fuori",)


def impronta(password: str) -> str:
    """La password come la manda la pagina della centrale: l'MD5 dell'MD5, in esadecimale."""
    prima = hashlib.md5(password.encode(), usedforsecurity=False).hexdigest()
    return hashlib.md5(prima.encode(), usedforsecurity=False).hexdigest()


def _ack(risposta: dict) -> bool:
    return risposta.get("result") == "ACK"


def _perche(risposta: dict) -> str:
    """Il motivo di un no, quando la centrale lo dà."""
    return str(risposta.get("info") or "").strip()


@dataclass(frozen=True, slots=True)
class _Ingresso:
    numero: int
    nome: str
    aree: tuple[int, ...]


@dataclass(frozen=True, slots=True)
class _Impianto:
    """Com'è fatta la centrale: non cambia finché l'installatore non la riprogramma."""

    aree: tuple[tuple[int, str], ...]
    ingressi: tuple[_Ingresso, ...]

    def ha(self, area: int) -> bool:
        return any(numero == area for numero, _ in self.aree)

    def dell_area(self, area: int) -> frozenset[int]:
        return frozenset(i.numero for i in self.ingressi if area in i.aree)


def _impianto(dati: Any) -> _Impianto:
    """`plantstructure.cgi`. `ValueError` e simili se non è fatto così."""
    aree = tuple((int(voce["NID"]), str(voce.get("NAME") or "").strip()) for voce in dati["cfgzone"])
    conosciute = {numero for numero, _ in aree}
    ingressi = []
    for voce in dati.get("cfgsensor") or []:
        di = voce.get("PID") or []
        if isinstance(di, int):
            di = [di]
        ingressi.append(
            _Ingresso(
                numero=int(voce["NID"]),
                nome=str(voce.get("NAME") or "").strip(),
                aree=tuple(int(numero) for numero in di if int(numero) in conosciute),
            )
        )
    return _Impianto(aree=aree, ingressi=tuple(ingressi))


def _sensato(dettagli: Any) -> bool:
    """Subito dopo un cambio la centrale può dare segni che non sono né 0 né 1."""
    if not isinstance(dettagli, dict):
        return False
    attive = dettagli.get("activezone") or []
    segni = dettagli.get("sensorstate") or []
    if not isinstance(attive, list) or not isinstance(segni, list):
        return False
    if not all(isinstance(numero, int) for numero in attive):
        return False
    return all(
        isinstance(voce, dict)
        and isinstance(voce.get("ID"), int)
        and all(voce.get(segno, 0) in (0, 1) for segno in ("A", "O", "X"))
        for voce in segni
    )


def _attive(dettagli: dict) -> set[int]:
    """Le aree inserite. Lo stato è già passato da `_sensato`."""
    return set(dettagli.get("activezone") or [])


def _segni(dettagli: dict) -> dict[int, dict]:
    """I segni di ogni ingresso; chi li ha tutti a zero la centrale non lo elenca."""
    return {voce["ID"]: voce for voce in dettagli.get("sensorstate") or []}


def _aperti(impianto: _Impianto, dettagli: dict, area: int) -> list[str]:
    """Gli ingressi di quell'area aperti e non isolati, come `id` di zona."""
    segni = _segni(dettagli)
    return [
        str(numero)
        for numero in sorted(impianto.dell_area(area))
        if segni.get(numero, {}).get("O") and not segni.get(numero, {}).get("X")
    ]


def _eventi(allarmi: Any) -> frozenset[tuple[int, ...]]:
    """Gli eventi d'allarme, ognuno col suo ingresso e la sua data: ciò che li distingue."""
    visti = set()
    for voce in allarmi if isinstance(allarmi, list) else []:
        if not isinstance(voce, dict):
            continue
        data = voce.get("DATE")
        pezzi = (
            [data.get(pezzo, 0) for pezzo in ("YR", "MT", "DAY", "HR", "MIN", "SEC")] if isinstance(data, dict) else []
        )
        if pezzi and all(isinstance(numero, int) for numero in (voce.get("ID"), *pezzi)):
            visti.add((voce["ID"], *pezzi))
    return frozenset(visti)


def _quadro(
    impianto: _Impianto,
    dettagli: dict,
    anomalie: Any,
    suonano: dict[int, frozenset[int]],
    modello: str = "",
    firmware: str = "",
) -> Quadro:
    """`suonano`: per ogni area in allarme, i suoi ingressi che l'hanno dato."""
    attive = _attive(dettagli)
    segni = _segni(dettagli)
    aree = []
    for numero, nome in impianto.aree:
        if numero in suonano:
            stato = StatoArea.ALLARME
        elif numero in attive:
            stato = StatoArea.FUORI
        else:
            stato = StatoArea.DISINSERITA
        aree.append(Area(id=str(numero), nome=nome, stato=stato, modi=_MODI))
    scattati = frozenset().union(*suonano.values())
    zone = []
    for ingresso in impianto.ingressi:
        suoi = segni.get(ingresso.numero, {})
        zone.append(
            Zona(
                id=str(ingresso.numero),
                numero=ingresso.numero,
                nome=ingresso.nome,
                aperta=bool(suoi.get("O")),
                esclusa=bool(suoi.get("X")),
                allarme=ingresso.numero in scattati,
                aree=tuple(str(area) for area in ingresso.aree),
            )
        )
    return Quadro(
        aree=tuple(aree),
        zone=tuple(zone),
        modello=modello,
        firmware=firmware,
        # Che anomalia sia lo dice solo il suo testo: qui c'è o non c'è.
        guasti={"guasto": bool(anomalie)},
    )


class Urmet(Marca):
    CHIAVE = "urmet"
    NOME = "Urmet"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        # Quelli della pagina web della centrale (gli stessi dell'app).
        Campo(CONF_UTENTE, credenziale=True),
        Campo(CONF_PASSWORD, genere="segreto", credenziale=True),
        # Il codice utente della centrale: serve solo per comandare. Vuoto, lo
        # si scrive ogni volta.
        Campo(CONF_CODICE, genere="segreto", obbligatorio=False, credenziale=True),
    )
    # Una sessione sola: leggendo più spesso l'app e il browser non entrano più.
    INTERVALLO = 60
    ESCLUDE_ZONE = True
    COME = "local_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        self._base = f"http://{self.dati['host']}:{self.dati.get('port') or PORTA}"
        self._utente = str(self.dati.get(CONF_UTENTE) or "")
        self._impronta = impronta(str(self.dati.get(CONF_PASSWORD) or ""))
        self._codice = str(self.dati.get(CONF_CODICE) or "").strip()
        # Il biscotto lo si tiene a mano: il barattolo di aiohttp quelli di un
        # indirizzo numerico li butta.
        self._traccia = uuid.uuid4().hex
        self._dentro = False
        self._elevata = ""  # il codice con cui questa sessione è salita di livello
        self._ultima_voce = 0.0
        self._modello: str | None = None
        self._firmware = ""
        self._piano: _Impianto | None = None
        self._ultimo: Quadro | None = None
        self._saltate = 0
        # Per ogni area inserita, gli eventi d'allarme che c'erano già quando la si è vista inserita.
        self._gia_visti: dict[int, frozenset[tuple[int, ...]]] = {}

    # --- Il filo -------------------------------------------------------------

    async def _chiedi(self, metodo: str, percorso: str, corpo: dict | None = None) -> tuple[int, dict]:
        """Una richiesta. Torna (codice HTTP, risposta già letta)."""
        try:
            async with self.sessione.request(
                metodo,
                self._base + percorso,
                json=corpo if metodo == "POST" else None,
                headers={"Cookie": f"TRACKID={self._traccia}"},
                timeout=aiohttp.ClientTimeout(total=TEMPO_MASSIMO),
            ) as risposta:
                stato = risposta.status
                nuova = risposta.cookies.get("TRACKID")
                if nuova is not None and nuova.value:
                    self._traccia = nuova.value
                testo = (await risposta.read()).decode("utf-8", "replace").strip()
        except (aiohttp.ClientError, TimeoutError, OSError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err
        self._ultima_voce = time.monotonic()
        if stato == 404:
            # Così risponde, per esempio, all'uscita quando una sessione non c'è.
            return stato, {"result": "NAK"}
        try:
            dati = json.loads(testo) if testo else {}
        except ValueError as err:
            raise ErroreConnessione(f"risposta che non capisco a {percorso} (HTTP {stato})") from err
        if not isinstance(dati, dict):
            raise ErroreConnessione(f"risposta che non capisco a {percorso} (HTTP {stato})")
        return stato, dati

    async def _leggi_voce(self, percorso: str) -> Any:
        """Una lettura che deve dire ACK: torna il suo `data`."""
        _, risposta = await self._chiedi("GET", percorso)
        if not _ack(risposta):
            raise ErroreOccupata(f"la centrale non ha risposto a {percorso} ({_perche(risposta) or 'NAK'})")
        return risposta.get("data")

    async def _chi_c_e(self) -> dict:
        """`sys/info.cgi`, che non vuole la sessione: chi è la centrale e chi la tiene."""
        _, risposta = await self._chiedi("GET", "/sys/info.cgi")
        dati = risposta.get("data")
        if not _ack(risposta) or not isinstance(dati, dict):
            return {}
        self._modello = str(dati.get("cmodel") or "").split("-")[-1].strip() or SERIE
        self._firmware = str(dati.get("swpver") or "").strip()
        return dati

    async def _entra(self) -> None:
        """Apre la sessione, se non ce n'è già una appena usata."""
        if self._dentro and time.monotonic() - self._ultima_voce < SESSIONE_FRESCA:
            return
        # Una sessione vecchia può essere ancora sua: la si chiude prima.
        await self._esci()
        for _ in range(PROVE_D_ACCESSO):
            stato, risposta = await self._chiedi(
                "POST", "/user/login.cgi", {"user": self._utente, "pwd": self._impronta}
            )
            if stato == 404:
                raise ErroreConnessione("a quell'indirizzo non c'è la pagina web di una centrale Urmet 1067")
            dati = risposta.get("data")
            try:
                livello = int(dati.get("authlevel", -1)) if isinstance(dati, dict) else -1
            except (TypeError, ValueError):
                livello = -1
            if _ack(risposta) and livello >= 1:
                self._dentro = True
                self._elevata = ""
                return
            # Dice di no allo stesso modo a chi sbaglia la password e a chi
            # arriva mentre la sessione è di un altro: chi la tiene lo dice
            # `sesstate`.
            try:
                tenuta = int((await self._chi_c_e()).get("sesstate", -1))
            except (TypeError, ValueError):
                tenuta = -1
            if tenuta >= 1:
                raise ErroreOccupata("la sessione della centrale è di un altro (l'app o il browser)")
            # Libera: o le credenziali sono sbagliate, o l'altro è uscito
            # proprio tra il no e la domanda. Si riprova una volta, per non
            # dare per sbagliata una password buona.
        raise ErroreAccesso("la centrale ha rifiutato utente e password")

    async def _sali(self, codice: str) -> None:
        """Porta la sessione al livello dell'utente della centrale."""
        if self._elevata and self._elevata == codice:
            return
        _, risposta = await self._chiedi("POST", "/spweco/access.cgi", {"code": codice})
        if not _ack(risposta):
            self._elevata = ""
            raise ErroreCodice(f"la centrale ha rifiutato il codice ({_perche(risposta) or 'NAK'})")
        self._elevata = codice

    async def _esci(self) -> None:
        dentro, self._dentro, self._elevata = self._dentro, False, ""
        if dentro:
            with contextlib.suppress(ErroreCentrale):
                await self._chiedi("POST", "/user/logout.cgi", {})

    @contextlib.asynccontextmanager
    async def _da_utente(self, codice: str | None) -> AsyncGenerator[None]:
        """Una sessione al livello dell'utente. Se va bene resta aperta per la
        lettura che segue; se va male si esce subito."""
        codice = str(codice or self._codice or "").strip()
        if not codice:
            raise ErroreCodice("per comandare serve il codice utente della centrale")
        try:
            await self._entra()
            await self._sali(codice)
            yield
        except Exception:
            await self._esci()
            raise

    async def apri(self) -> None:
        """Prova subito il codice tenuto in memoria: uno sbagliato va saputo
        adesso, non al primo inserimento. Senza codice non c'è niente da aprire."""
        if not self._codice:
            return
        try:
            await self._entra()
            await self._sali(self._codice)
        except ErroreCodice as err:
            await self._esci()
            raise ErroreAccesso("la centrale ha rifiutato il codice utente") from err
        except ErroreCentrale:
            await self._esci()
            raise

    async def chiudi(self) -> None:
        await self._esci()

    # --- Le letture ------------------------------------------------------------

    async def _dettagli(self) -> dict:
        """Lo stato, quando è leggibile: dopo l'accesso e dopo un cambio ci mette un momento."""
        for giro in range(RIPROVE_LETTURA):
            if giro:
                await asyncio.sleep(ATTESA_LETTURA)
            _, risposta = await self._chiedi("GET", "/spweco/detailedstates.cgi")
            dati = risposta.get("data")
            if _ack(risposta) and dati is None:
                dati = {}
            if _ack(risposta) and _sensato(dati):
                return dati
        raise ErroreOccupata("la centrale non dà uno stato leggibile (non ha ancora finito di allinearsi?)")

    def _suonano(self, impianto: _Impianto, attive: set[int], allarmi: Any) -> dict[int, frozenset[int]]:
        """Le aree inserite per cui è arrivato un evento d'allarme dopo che le
        si è viste inserite, coi loro ingressi che l'hanno dato."""
        adesso = _eventi(allarmi)
        self._gia_visti = {area: self._gia_visti.get(area, adesso) for area in attive}
        suonano = {}
        for area, prima in self._gia_visti.items():
            nuovi = frozenset(evento[0] for evento in adesso - prima) & impianto.dell_area(area)
            if nuovi:
                suonano[area] = nuovi
        return suonano

    async def _conosci(self) -> _Impianto:
        """Com'è fatto l'impianto: lo si chiede una volta."""
        if self._piano is None:
            dati = await self._leggi_voce("/spweco/plantstructure.cgi")
            try:
                self._piano = _impianto(dati)
            except (KeyError, TypeError, ValueError, AttributeError) as err:
                raise ErroreConnessione(f"un impianto che non capisco: {err!r}") from err
        return self._piano

    async def _leggi_tutto(self) -> Quadro:
        try:
            if self._modello is None:
                await self._chi_c_e()
            await self._entra()
            impianto = await self._conosci()
            dettagli = await self._dettagli()
            anomalie = await self._leggi_voce("/spweco/getfailures.cgi")
            allarmi = await self._leggi_voce("/spweco/getbreakings.cgi")
        finally:
            await self._esci()
        suonano = self._suonano(impianto, _attive(dettagli) & {numero for numero, _ in impianto.aree}, allarmi)
        return _quadro(impianto, dettagli, anomalie, suonano, self._modello or SERIE, self._firmware)

    async def leggi(self) -> Quadro:
        try:
            quadro = await self._leggi_tutto()
        except (ErroreOccupata, ErroreConnessione):
            # La sessione è di un altro, o la pagina per un momento non
            # risponde: per qualche giro resta buono l'ultimo quadro.
            if self._ultimo is None or self._saltate >= LETTURE_SALTATE:
                raise
            self._saltate += 1
            return self._ultimo
        self._saltate = 0
        self._ultimo = quadro
        return quadro

    # --- I comandi -------------------------------------------------------------

    async def _comanda(self, cosa: str, corpo: dict) -> dict:
        """Un comando. Torna la risposta, ACK o NAK che sia."""
        # Quello che si sapeva prima non è più buono, comunque vada a finire:
        # se la lettura dopo salta, non si ridà un quadro di prima del comando.
        self._ultimo = None
        _, risposta = await self._chiedi("POST", f"/spweco/{cosa}.cgi", corpo)
        return risposta

    async def _finche(self, fatto: Callable[[dict], bool]) -> dict | None:
        """Rilegge lo stato finché la centrale non riporta il cambio. Torna lo
        stato che lo riporta, o `None` se non lo riporta in tempo."""
        for _ in range(RIPROVE_COMANDO):
            await asyncio.sleep(ATTESA_COMANDO)
            dettagli = await self._dettagli()
            if fatto(dettagli):
                return dettagli
        return None

    @staticmethod
    def _numero(ident: str, che_cosa: str) -> int:
        try:
            return int(ident)
        except (TypeError, ValueError) as err:
            raise ErroreComando(f"{che_cosa} «{ident}» non c'è") from err

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        if modo not in _MODI:
            raise ErroreComando(f"quest'area non ha l'inserimento «{modo}»")
        numero = self._numero(area, "l'area")
        async with self._da_utente(codice):
            impianto = await self._conosci()
            if not impianto.ha(numero):
                raise ErroreComando(f"l'area «{area}» non c'è")
            prima = await self._dettagli()
            if numero in _attive(prima):
                return
            risposta = await self._comanda("activate", {"zone": [numero]})
            if not _ack(risposta):
                aperti = _aperti(impianto, prima, numero)
                if aperti:
                    raise ZoneAperte(aperti)
                raise ErroreComando(_perche(risposta) or "la centrale ha detto di no all'inserimento")
            if await self._finche(lambda d: numero in _attive(d)) is None:
                # Ha detto di sì ma l'area non risulta inserita. Con ingressi
                # aperti il motivo più probabile sono quelli: è una deduzione,
                # la centrale il perché non lo dice.
                aperti = _aperti(impianto, await self._dettagli(), numero)
                if aperti:
                    raise ZoneAperte(aperti)
                raise ErroreComando("la centrale ha accettato il comando, ma l'area non risulta inserita")

    async def disinserisci(self, area: str, codice: str | None) -> None:
        numero = self._numero(area, "l'area")
        async with self._da_utente(codice):
            if not (await self._conosci()).ha(numero):
                raise ErroreComando(f"l'area «{area}» non c'è")
            if numero not in _attive(await self._dettagli()):
                return
            risposta = await self._comanda("deactivate", {"zone": [numero]})
            if not _ack(risposta):
                raise ErroreComando(_perche(risposta) or "la centrale ha detto di no al disinserimento")
            if await self._finche(lambda d: numero not in _attive(d)) is None:
                raise ErroreComando("la centrale ha accettato il comando, ma l'area risulta ancora inserita")

    async def escludi(self, zona: str, esclusa: bool, codice: str | None) -> None:
        numero = self._numero(zona, "la zona")
        async with self._da_utente(codice):
            if not any(i.numero == numero for i in (await self._conosci()).ingressi):
                raise ErroreComando(f"la zona «{zona}» non c'è")
            risposta = await self._comanda("exclude" if esclusa else "include", {"sensor": [numero]})
            if not _ack(risposta):
                raise ErroreComando(_perche(risposta) or "la centrale ha detto di no")
            if await self._finche(lambda d: bool(_segni(d).get(numero, {}).get("X")) == esclusa) is None:
                raise ErroreComando("la centrale ha accettato il comando, ma la zona non risulta cambiata")
