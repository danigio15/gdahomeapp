"""Comelit VEDO, in rete di casa: le pagine web della centrale (o dell'hub Comelit).

La centrale VEDO risponde in HTTP, senza cifratura, come fa col suo pannello
web:

 - `POST login.cgi` con `code=<PIN>` (un modulo, non JSON) apre la sessione:
   la centrale risponde con un biscotto (`Set-Cookie`), e se non lo dà il PIN
   non era quello. `logout=1` la chiude;
 - `GET user/area_desc.json` e `user/zone_desc.json` dicono che cosa c'è: le
   aree (`present`, `description`, e se hanno i parziali, `p1_pres` e
   `p2_pres`) e le zone (`present` è una fila di «0» e «1», `in_area` dice di
   quali aree è la zona, un bit per area);
 - `GET user/area_stat.json` e `user/zone_stat.json` dicono come stanno: per
   ogni area `armed` (0 disinserita, 1 P1, 2 P2, 3 P1+P2, 4 totale), `alarm`,
   `in_time`, `out_time`, `sabotage`, `anomaly`; per ogni zona una parola di
   quattro cifre esadecimali, un bit per cosa (0001 aperta, 0002 in allarme,
   0008 sabotata, 0080 esclusa, 0100 isolata, 0200 non disponibile, 8000
   inibita);
 - ogni pagina porta `logged`: quando non è 1 la sessione è scaduta, e si
   rientra;
 - si comanda con `action.cgi`: `tot` (totale), `p1`, `p12` (P1+P2) e `dis`
   (disinserisci), col numero dell'area. Il firmware di prima lo vuole in
   `GET` (`?vedo=1&tot=<area>&force=0`), quello nuovo in `POST`
   (`vedo_param=1&type_param=tot&area_param=<area>&forced=0`) e risponde 404
   anche quando ha fatto. Quale dei due sia lo si capisce da `index.shtml`,
   dopo l'accesso.

Dove l'allarme si raggiunge attraverso l'hub Comelit (il «serial bridge») le
pagine sono le stesse con `vedo_` davanti (`user/vedo_area_stat.json`), il
comando è `user/action.cgi`, e si entra prima nell'hub col suo PIN (`dom=`) e
poi, se serve, nell'allarme (`alm=`).

I modi sono quelli dell'integrazione Comelit di Home Assistant: «Fuori» è il
totale, «Casa» è P1, «Notte» è P1+P2; un'area offre Casa e Notte solo se
dichiara i suoi parziali. P2 da solo si può solo leggere («su misura»).

Il codice: questa interfaccia non ne chiede uno per ogni comando, comanda chi
è entrato col PIN. Il PIN della configurazione è quindi anche il codice: uno
diverso, digitato in Home Assistant, è rifiutato qui senza disturbare la
centrale.

Le zone aperte: la centrale non risponde «no» a un comando — il firmware nuovo
risponde 404 comunque. Perciò dopo ogni comando si rilegge lo stato dell'area:
se non è inserita (né in tempo d'uscita) e ha zone aperte, sono quelle; se non
ne ha, è un rifiuto e basta. L'inserimento forzato (`force=1`) non si usa mai, e
un comando per escludere una zona sola quest'interfaccia non ce l'ha.

Pagine, campi e comandi sono quelli della libreria `aiocomelit` di Simone
Chemelli (Apache-2.0), letta come riferimento insieme a
`homeassistant-comelit` di gicamm (Apache-2.0): vedi
`LICENZE-DI-RIFERIMENTO.txt`. Provata contro una centrale finta, non ancora su
una vera.
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import time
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
    Marca,
    Quadro,
    StatoArea,
    Zona,
    ZoneAperte,
)

CONF_PIN_HUB = "pin_hub"

PORTA = 80
TEMPO_MASSIMO = 10
# La centrale è piccola: tra una pagina e l'altra vuole respirare, e dopo
# l'accesso ci mette un momento a essere pronta.
ATTESA_TRA_CHIAMATE = 0.25
ATTESA_DOPO_ACCESSO = 1.5
# Dopo un comando si guarda se l'area ha cambiato stato: tante volte, ogni tanto.
ATTESA_DOPO_COMANDO = 1.0
CONTROLLI_DOPO_COMANDO = 4

_AZIONE_DEL_MODO = {"fuori": "tot", "casa": "p1", "notte": "p12"}
_DISINSERISCI = "dis"
# `armed` di un'area: quanto è inserita.
_STATO = {
    1: StatoArea.CASA,
    2: StatoArea.PARZIALE,
    3: StatoArea.NOTTE,
    4: StatoArea.FUORI,
}

# I bit della parola di stato di una zona.
_APERTA = 0x0001
_IN_ALLARME = 0x0002
_GUASTA = 0x0004
_SABOTATA = 0x0008
_ESCLUSA = 0x0080
_ISOLATA = 0x0100
_NON_DISPONIBILE = 0x0200
_INIBITA = 0x8000
# Esclusa, isolata o inibita: in tutti e tre i casi la zona non sta guardando.
_FUORI_SERVIZIO = _ESCLUSA | _ISOLATA | _INIBITA

# La pagina «non trovata» del firmware nuovo porta l'indirizzo del produttore.
_SEGNO_DEL_FIRMWARE_NUOVO = "www.comelitgroup.com"

_TESTATE = {"Accept": "application/json, text/javascript, */*", "X-Requested-With": "XMLHttpRequest"}


def _testo(grezzo: bytes) -> str:
    """Le centrali più vecchie scrivono i nomi in Latin-1, non in UTF-8."""
    try:
        return grezzo.decode("utf-8")
    except UnicodeDecodeError:
        return grezzo.decode("iso-8859-1")


def _acceso(valore: Any) -> bool:
    """Le pagine dicono sì con 1, con «1», a volte con un numero più grande."""
    if isinstance(valore, str):
        return valore.strip() not in ("", "0")
    return bool(valore)


def _parole(stato: str) -> list[int]:
    """`0200,0020,8001` → le parole di stato delle zone, una per zona."""
    return [int(pezzo.strip() or "0", 16) for pezzo in str(stato).split(",")]


def _voce(lista: Any, indice: int, predefinito: Any = 0) -> Any:
    return lista[indice] if isinstance(lista, list | str) and indice < len(lista) else predefinito


def _quadro(aree_desc: dict, zone_desc: dict, aree_stat: dict, zone_stat: dict) -> Quadro:
    """Le quattro pagine, nel linguaggio comune."""
    presenti = [i for i, c in enumerate(aree_desc.get("present") or []) if _acceso(c)]
    aree = []
    sabotaggio = False
    anomalia = False
    for i in presenti:
        inserita = int(_voce(aree_stat.get("armed"), i) or 0)
        if _acceso(_voce(aree_stat.get("alarm"), i)):
            stato = StatoArea.ALLARME
        elif _acceso(_voce(aree_stat.get("in_time"), i)):
            stato = StatoArea.IN_INGRESSO
        elif _acceso(_voce(aree_stat.get("out_time"), i)):
            stato = StatoArea.IN_USCITA
        elif inserita:
            stato = _STATO.get(inserita, StatoArea.PARZIALE)
        else:
            stato = StatoArea.DISINSERITA
        modi = ["fuori"]
        if _acceso(_voce(aree_desc.get("p1_pres"), i)):
            modi.append("casa")
        if _acceso(_voce(aree_desc.get("p2_pres"), i)):
            modi.append("notte")
        sabotaggio = sabotaggio or _acceso(_voce(aree_stat.get("sabotage"), i))
        anomalia = anomalia or _acceso(_voce(aree_stat.get("anomaly"), i))
        aree.append(
            Area(
                id=str(i),
                nome=str(_voce(aree_desc.get("description"), i, "") or "").strip(),
                stato=stato,
                modi=tuple(modi),
            )
        )

    parole = _parole(zone_stat.get("status") or "")
    zone = []
    for i, c in enumerate(zone_desc.get("present") or ""):
        parola = _voce(parole, i, _NON_DISPONIBILE)
        # Una zona che la centrale non ha, o che adesso non sente, non c'è:
        # meglio un sensore che manca di uno che dice «chiusa» senza saperlo.
        if not _acceso(c) or parola & _NON_DISPONIBILE:
            continue
        in_area = int(_voce(zone_desc.get("in_area"), i) or 0)
        sabotaggio = sabotaggio or bool(parola & _SABOTATA)
        anomalia = anomalia or bool(parola & _GUASTA)
        zone.append(
            Zona(
                id=str(i),
                numero=i,
                nome=str(_voce(zone_desc.get("description"), i, "") or "").strip(),
                aperta=bool(parola & _APERTA),
                esclusa=bool(parola & _FUORI_SERVIZIO),
                allarme=bool(parola & _IN_ALLARME),
                sabotaggio=bool(parola & _SABOTATA),
                aree=tuple(str(a) for a in presenti if in_area >> a & 1),
            )
        )
    return Quadro(
        aree=tuple(aree),
        zone=tuple(zone),
        modello="VEDO",
        guasti={"sabotaggio": sabotaggio, "guasto": anomalia},
    )


class Comelit(Marca):
    CHIAVE = "comelit"
    NOME = "Comelit"
    CAMPI = (
        Campo("host", indirizzo=True),
        Campo("port", genere="porta", predefinito=PORTA, indirizzo=True),
        Campo(CONF_CODICE, genere="segreto", credenziale=True),
        # Solo quando l'indirizzo è quello dell'hub Comelit, non della centrale.
        Campo(CONF_PIN_HUB, genere="segreto", obbligatorio=False),
    )
    INTERVALLO = 10
    # Escludere una zona sola da qui non si può: quest'interfaccia non ha il comando.
    ESCLUDE_ZONE = False
    COME = "local_polling"

    def __init__(self, dati, sessione=None) -> None:
        super().__init__(dati, sessione)
        host = str(self.dati["host"]).strip("[]")
        self._base = f"http://{f'[{host}]' if ':' in host else host}:{self.dati['port']}"
        self._pin = str(self.dati[CONF_CODICE])
        self._pin_hub = str(self.dati.get(CONF_PIN_HUB) or "")
        # Attraverso l'hub le pagine dell'allarme hanno un altro nome.
        self._pagine = "user/vedo_" if self._pin_hub else "user/"
        self._azione = "user/action.cgi" if self._pin_hub else "action.cgi"
        self._firmware = "vedo_index.shtml" if self._pin_hub else "index.shtml"
        self._biscotti: dict[str, str] = {}
        self._firmware_nuovo = False
        self._nomi: tuple[dict, dict] | None = None
        self._ultimo: Quadro | None = None

    # --- Il filo -------------------------------------------------------------

    async def _chiedi(self, metodo: str, percorso: str, *, domanda: dict | None = None, modulo: dict | None = None):
        """Una richiesta. Torna (codice HTTP, testo, biscotti nuovi).

        I biscotti si portano a mano: la sessione di Home Assistant è di tutti,
        e quelli di un indirizzo fatto di numeri non li terrebbe.
        """
        testate = dict(_TESTATE)
        if self._biscotti:
            testate["Cookie"] = "; ".join(f"{nome}={valore}" for nome, valore in self._biscotti.items())
        if metodo == "GET":
            # Il segno del tempo: così nessuno in mezzo risponde con una pagina vecchia.
            domanda = {**(domanda or {}), "_": int(time.time() * 1000)}
        try:
            async with self.sessione.request(
                metodo,
                f"{self._base}/{percorso}",
                params=domanda,
                data=modulo,
                headers=testate,
                timeout=aiohttp.ClientTimeout(total=TEMPO_MASSIMO),
            ) as risposta:
                testo = _testo(await risposta.read())
                biscotti = {nome: boccone.value for nome, boccone in risposta.cookies.items()}
                return risposta.status, testo, biscotti
        except (aiohttp.ClientError, TimeoutError, OSError, ValueError) as err:
            raise ErroreConnessione(str(err) or type(err).__name__) from err

    async def _json(self, nome: str) -> dict:
        """Una pagina dell'allarme, così com'è."""
        await asyncio.sleep(ATTESA_TRA_CHIAMATE)
        stato, testo, _ = await self._chiedi("GET", f"{self._pagine}{nome}.json")
        if stato != 200:
            raise ErroreConnessione(f"risposta inattesa a {nome} (HTTP {stato})")
        try:
            dati = json.loads(testo)
        except ValueError as err:
            raise ErroreConnessione(f"la pagina {nome} non si legge: {err}") from err
        if not isinstance(dati, dict):
            raise ErroreConnessione(f"la pagina {nome} non è quella che mi aspettavo")
        return dati

    async def _presenta(self, modulo: dict[str, str], che_cosa: str) -> None:
        """Dà un PIN a `login.cgi`. Chi lo accetta risponde con un biscotto."""
        stato, _, biscotti = await self._chiedi("POST", "login.cgi", modulo=modulo)
        if stato != 200:
            raise ErroreConnessione(f"risposta inattesa all'accesso (HTTP {stato})")
        if not biscotti:
            raise ErroreAccesso(f"{che_cosa} non è stato accettato")
        self._biscotti.update(biscotti)

    async def _dentro(self) -> bool:
        return _acceso((await self._json("area_stat")).get("logged"))

    async def _entra(self) -> None:
        self._biscotti = {}
        if self._pin_hub:
            await self._presenta({"dom": self._pin_hub}, "il PIN dell'hub")
            # Quando il PIN è lo stesso, l'hub apre anche l'allarme.
            if await self._dentro():
                return
            await self._presenta({"alm": self._pin}, "il PIN dell'allarme")
        else:
            await self._presenta({"code": self._pin}, "il PIN")
        await asyncio.sleep(ATTESA_DOPO_ACCESSO)
        stato, testo, _ = await self._chiedi("GET", self._firmware)
        self._firmware_nuovo = stato == 404 and _SEGNO_DEL_FIRMWARE_NUOVO in testo

    async def _pagina(self, nome: str) -> dict:
        """Una pagina, da dentro: se la sessione è scaduta si rientra, una volta."""
        if not self._biscotti:
            await self._entra()
        dati = await self._json(nome)
        if _acceso(dati.get("logged")):
            return dati
        await self._entra()
        dati = await self._json(nome)
        if _acceso(dati.get("logged")):
            return dati
        raise ErroreConnessione("la centrale ha accettato il PIN ma non tiene aperta la sessione")

    async def chiudi(self) -> None:
        """Esce, se era entrata. Una centrale che non risponde più non lo impedisce."""
        if self._biscotti:
            with contextlib.suppress(ErroreConnessione):
                await self._chiedi("POST", "login.cgi", modulo={"logout": "1"})
        self._biscotti = {}
        self._nomi = None

    # --- Le letture ------------------------------------------------------------

    async def leggi(self) -> Quadro:
        # I nomi non cambiano da una lettura all'altra: si chiedono una volta.
        if self._nomi is None:
            self._nomi = (await self._pagina("area_desc"), await self._pagina("zone_desc"))
        aree_stat = await self._pagina("area_stat")
        zone_stat = await self._pagina("zone_stat")
        try:
            self._ultimo = _quadro(*self._nomi, aree_stat, zone_stat)
        except (KeyError, IndexError, TypeError, ValueError, AttributeError) as err:
            raise ErroreConnessione(f"risposta che non capisco: {err}") from err
        return self._ultimo

    # --- I comandi -------------------------------------------------------------

    def _controlla(self, codice: str | None) -> None:
        if codice is not None and str(codice).strip() != self._pin:
            raise ErroreCodice("il codice non è il PIN della centrale")

    async def _area(self, area: str) -> Area:
        """L'area da comandare, com'era all'ultima lettura. Si passa di qui
        prima di ogni comando: se la sessione è scaduta si rientra adesso, non
        col comando in mano."""
        if self._ultimo is None:
            await self.leggi()
        else:
            await self._pagina("area_stat")
        vista = self._ultimo.area(area) if self._ultimo else None
        if vista is None:
            raise ErroreComando(f"non conosco l'area «{area}»")
        return vista

    async def _comanda(self, area: Area, azione: str) -> int:
        indice = int(area.id)
        if self._firmware_nuovo:
            modulo = {"forced": "0", "vedo_param": "1", "type_param": azione, "area_param": str(indice)}
            stato, _, _ = await self._chiedi("POST", self._azione, modulo=modulo)
            fatto = stato in (200, 404)
        else:
            stato, _, _ = await self._chiedi("GET", self._azione, domanda={"vedo": 1, azione: indice, "force": 0})
            fatto = stato == 200
        if not fatto:
            raise ErroreComando(f"HTTP {stato}")
        return indice

    async def _diventa(self, indice: int, inserita: bool) -> bool:
        """Aspetta che l'area sia come le è stato chiesto. Il tempo d'uscita conta come inserita."""
        for _ in range(CONTROLLI_DOPO_COMANDO):
            await asyncio.sleep(ATTESA_DOPO_COMANDO)
            stato = await self._pagina("area_stat")
            try:
                ora = bool(int(_voce(stato.get("armed"), indice) or 0)) or _acceso(_voce(stato.get("out_time"), indice))
            except (TypeError, ValueError, AttributeError) as err:
                raise ErroreConnessione(f"risposta che non capisco: {err}") from err
            if ora == inserita:
                return True
        return False

    async def inserisci(self, area: str, modo: str, codice: str | None) -> None:
        self._controlla(codice)
        vista = await self._area(area)
        azione = _AZIONE_DEL_MODO.get(modo)
        if azione is None or modo not in vista.modi:
            raise ErroreComando(f"quest'area non ha l'inserimento «{modo}»")
        indice = await self._comanda(vista, azione)
        if await self._diventa(indice, True):
            return
        # Non ha inserito, e non dice perché: se in quell'area c'è qualcosa di
        # aperto, è per quello.
        aperte = [zona.id for zona in (await self.leggi()).aperte((str(indice),))]
        if aperte:
            raise ZoneAperte(aperte)
        raise ErroreComando("la centrale non ha inserito l'area")

    async def disinserisci(self, area: str, codice: str | None) -> None:
        self._controlla(codice)
        indice = await self._comanda(await self._area(area), _DISINSERISCI)
        if not await self._diventa(indice, False):
            raise ErroreComando("la centrale non ha disinserito l'area")
