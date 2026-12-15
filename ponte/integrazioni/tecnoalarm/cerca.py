"""La ricerca della centrale nella rete di casa.

Tecnoalarm non annuncia le centrali in rete: niente mDNS, niente SSDP, niente
risposta a un messaggio di ricerca. Anche l'app myTecnoalarm, in locale, vuole
indirizzo e porta scritti a mano. Quello che una centrale fa sempre è tenere
aperta la porta del protocollo locale (10001), e allora la si cerca così: si
bussa a quella porta su ogni indirizzo delle reti di casa che Home Assistant
vede, e si propongono quelli che aprono.

Bussare non basta a dire «è una Tecnoalarm»: senza passphrase la centrale non
risponde a niente, quindi non c'è un saluto da riconoscere. C'è però un
segno: col protocollo Tecnoalarm parla per primo chi si collega (manda il
vettore iniziale), e la centrale aspetta in silenzio. Chi invece saluta appena
ci si collega — un server con un'intestazione, una console — non è una
centrale, e non lo si propone. Poi è la passphrase, al passo dopo, a dire se
l'indirizzo scelto è davvero la centrale.

Si bussa e si chiude subito, senza mandare un byte: per la centrale è come un
cliente che ci ripensa.
"""

from __future__ import annotations

import asyncio
from collections.abc import Iterable
import contextlib
import ipaddress
import logging

from homeassistant.core import HomeAssistant

from .protocollo import PORTA_PREDEFINITA

_LOGGER = logging.getLogger(__name__)

# Quanto si aspetta che un indirizzo apra la porta. In rete di casa una
# risposta arriva in pochi millisecondi; un indirizzo senza nessuno dietro
# non risponde mai, e senza un limite la ricerca durerebbe minuti.
ATTESA_APERTURA = 0.8
# Quanto si ascolta, a porta aperta, per sentire se chi c'è saluta per primo.
ATTESA_SALUTO = 0.4
# Quanti indirizzi si provano insieme.
INSIEME = 96
# Mai più di tanti indirizzi: una rete /16 sono 65mila case da bussare.
MASSIMO_INDIRIZZI = 1024


def indirizzi_da_provare(reti: Iterable[tuple[str, int]], escludi: Iterable[str] = ()) -> list[str]:
    """Gli indirizzi a cui bussare, dalle reti di Home Assistant (indirizzo, prefisso).

    Solo reti private IPv4. Una rete più larga di una /24 si restringe alla /24
    attorno all'indirizzo di Home Assistant, dove una centrale sta quasi sempre.
    Home Assistant stesso e gli indirizzi da escludere non si provano.
    """
    tolti = {str(i) for i in escludi}
    visti: dict[str, None] = {}
    for indirizzo, prefisso in reti:
        try:
            io = ipaddress.IPv4Address(indirizzo)
            rete = ipaddress.IPv4Network(f"{indirizzo}/{int(prefisso)}", strict=False)
        except (ValueError, TypeError):
            continue
        if not io.is_private or io.is_loopback or io.is_link_local:
            continue
        if rete.prefixlen < 24:
            rete = ipaddress.IPv4Network(f"{indirizzo}/24", strict=False)
        tolti.add(str(io))
        for ospite in rete.hosts():
            visti.setdefault(str(ospite))
    return [i for i in visti if i not in tolti][:MASSIMO_INDIRIZZI]


async def sembra_una_centrale(
    indirizzo: str,
    porta: int = PORTA_PREDEFINITA,
    *,
    attesa_apertura: float = ATTESA_APERTURA,
    attesa_saluto: float = ATTESA_SALUTO,
) -> bool:
    """La porta si apre e chi c'è aspetta in silenzio, come fa una centrale."""
    try:
        lettore, scrittore = await asyncio.wait_for(asyncio.open_connection(indirizzo, porta), attesa_apertura)
    except (OSError, TimeoutError):
        return False
    try:
        try:
            await asyncio.wait_for(lettore.read(1), attesa_saluto)
        except TimeoutError:
            return True
        except OSError:
            return False
        # Ha detto qualcosa, o ha chiuso subito: non è una centrale che aspetta.
        return False
    finally:
        scrittore.close()
        with contextlib.suppress(OSError):
            await scrittore.wait_closed()


async def _reti_di_casa(hass: HomeAssistant) -> list[tuple[str, int]]:
    from homeassistant.components import network  # noqa: PLC0415

    reti: list[tuple[str, int]] = []
    with contextlib.suppress(Exception):
        for scheda in await network.async_get_adapters(hass):
            if not scheda.get("enabled"):
                continue
            reti.extend(
                (ip["address"], ip["network_prefix"])
                for ip in scheda.get("ipv4", [])
                if ip.get("address") and ip.get("network_prefix") is not None
            )
    if not reti:
        with contextlib.suppress(Exception):
            reti.append((await network.async_get_source_ip(hass), 24))
    return reti


async def cerca_centrali(
    hass: HomeAssistant, porta: int = PORTA_PREDEFINITA, escludi: Iterable[str] = ()
) -> list[str]:
    """Gli indirizzi delle reti di casa che sembrano una centrale, in ordine."""
    indirizzi = indirizzi_da_provare(await _reti_di_casa(hass), escludi)
    if not indirizzi:
        return []
    semaforo = asyncio.Semaphore(INSIEME)

    async def prova(indirizzo: str) -> str | None:
        async with semaforo:
            return indirizzo if await sembra_una_centrale(indirizzo, porta) else None

    trovati = [i for i in await asyncio.gather(*(prova(i) for i in indirizzi)) if i]
    _LOGGER.debug("Cercate centrali su %d indirizzi: trovate %s", len(indirizzi), trovati)
    return sorted(trovati, key=ipaddress.IPv4Address)
