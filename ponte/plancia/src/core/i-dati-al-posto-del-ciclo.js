/* I dati che chi ha la casa sceglie al posto dell'«Ultimo ciclo».
 *
 * «Questo cliente ha la Neff e depuratore Grohe. Li ho messi dentro ma
 *  nell'integrazione non ci sono i consumi e rimane sempre a 0. Su Grohe ci
 *  sono altri dati che potrebbero stare lì, tipo la rimanenza del filtro, i
 *  litri consumati…»
 * «Il forno legge la temperatura, sulla cappa solo l'avvio e la durata.»
 *
 * Il riquadro in fondo alla card conta sui watt: l'avvio e la durata li ricava
 * da acceso e spento, il consumo e il costo dalla potenza. Un apparecchio che
 * la potenza non la dichiara ha due caselle con «—» per sempre, e un
 * depuratore che sa quanto filtro gli resta non lo può dire da nessuna parte.
 *
 * Due regole, le stesse delle voci che colorano e di quelle nascoste:
 *
 *   · si scrive cio' che si SCEGLIE. Un apparecchio senza questo campo ha
 *     l'«Ultimo ciclo» di sempre, e nessuno si ritrova la card cambiata per un
 *     aggiornamento;
 *   · al massimo quattro, nell'ordine in cui si sono scelti: sono le quattro
 *     caselle del riquadro, e una quinta non ci starebbe.
 *
 * Il modulo e' puro: entrano un apparecchio e degli stati, escono le righe.
 */

import { nomeAccantoAlDispositivo, umano } from "./nome-accanto-al-dispositivo.js";
import { pick } from "./i18n.js";

const clean = (valore) => String(valore ?? "").trim();

/** Il campo in cui l'apparecchio tiene i dati scelti. */
export const CAMPO_DATI_DEL_CICLO = "dati_ciclo";

/** Quante caselle ha il riquadro. */
export const MASSIMO_DATI_DEL_CICLO = 4;

/**
 * L'elenco com'e' scritto, ripulito e tagliato a quattro.
 *
 * Accetta l'array salvato e la stringa con le virgole del campo nascosto della
 * scheda, come gli altri elenchi dell'apparecchio.
 */
export function elencoDatiDelCiclo(scritto) {
  const grezzo = Array.isArray(scritto) ? scritto : clean(scritto).split(",");
  const viste = new Set();
  const elenco = [];
  for (const voce of grezzo) {
    const id = clean(typeof voce === "string" ? voce : voce?.entity || voce?.entity_id);
    if (!id || !id.includes(".") || viste.has(id)) continue;
    viste.add(id);
    elenco.push(id);
    if (elenco.length >= MASSIMO_DATI_DEL_CICLO) break;
  }
  return elenco;
}

const NESSUNA_RISPOSTA = /^(unknown|unavailable|none|null)$/i;

/* Un'ora scritta da un'integrazione: la data ISO con la «T» in mezzo. Un
 * numero qualunque non deve sembrare una data. */
const SEMBRA_UN_ORA = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;

function numeroInParole(valore, locale) {
  const assoluto = Math.abs(valore);
  const decimali = assoluto >= 100 ? 0 : assoluto >= 10 ? 1 : 2;
  return new Intl.NumberFormat(locale === "en" ? "en-GB" : "it-IT", {
    maximumFractionDigits: decimali,
  }).format(valore);
}

/**
 * Lo stato di un'entita' scritto per la casella: il numero con la sua unita',
 * l'ora quando e' un'ora, sì e no per un sensore che e' acceso o spento.
 *
 * `quando(ms)` scrive un'ora: chi chiama passa quella della card, cosi' «ieri
 * 23:08» si scrive in un posto solo.
 */
export function valoreDelDato(stato = null, { locale = "it", quando = null } = {}) {
  const grezzo = clean(stato?.state);
  if (!grezzo || NESSUNA_RISPOSTA.test(grezzo)) return "—";
  const attributi = stato?.attributes || {};
  if (clean(attributi.device_class) === "timestamp" || SEMBRA_UN_ORA.test(grezzo)) {
    const ms = Date.parse(grezzo);
    if (Number.isFinite(ms)) return typeof quando === "function" ? quando(ms) : grezzo;
  }
  const numero = Number(grezzo);
  if (grezzo !== "" && Number.isFinite(numero)) {
    const unita = clean(attributi.unit_of_measurement);
    const testo = numeroInParole(numero, locale);
    if (!unita) return testo;
    return unita === "%" ? `${testo}%` : `${testo} ${unita}`;
  }
  if (/^on$/i.test(grezzo)) return pick("Sì", "Yes", locale);
  if (/^off$/i.test(grezzo)) return pick("No", "No", locale);
  return umano(grezzo);
}

/**
 * Le righe del riquadro, una per dato scelto: chi e' (`entity`), come si
 * chiama accanto all'apparecchio (`label`) e cosa dice adesso (`value`).
 *
 * Un elenco vuoto vuol dire «nessuna scelta»: la card tiene l'«Ultimo ciclo».
 */
export function datiDelCiclo(apparecchio = {}, states = {}, opzioni = {}) {
  return elencoDatiDelCiclo(apparecchio?.[CAMPO_DATI_DEL_CICLO]).map((entity) => ({
    entity,
    label: nomeAccantoAlDispositivo(entity, apparecchio, states),
    value: valoreDelDato(states?.[entity], opzioni),
  }));
}
