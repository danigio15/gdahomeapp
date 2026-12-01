/* Il «Clima rapido», scritto una volta sola per chi lo disegna.
 *
 * Il popup «Clima» della Home ha due linguette — Freddo e Caldo — e una
 * griglia di tasti quadrati, uno per unita': l'icona della stanza, il nome,
 * i gradi in alto a destra, il tasto colorato quando e' acceso. Il tocco
 * accende l'unita' coi suoi passi rapidi (modalita', temperatura, ventola),
 * quelli scelti per lei nella scheda Clima della configurazione, o la spegne.
 *
 * «Nella sezione clima dai la possibilita' di utilizzare anche le azioni
 * rapide impostate dalla plancia principale, uguale a come esce dal popup
 * clima»: la pagina Clima del pannello a muro puo' mostrare la stessa
 * griglia. Due posti che disegnano lo stesso tasto devono decidere le stesse
 * cose — quali unita' ci sono, se un tasto e' acceso, che gradi scrive, cosa
 * fa il tocco, cosa dice la riga in fondo — e quelle decisioni stanno qui. Il
 * modulo e' puro: non tocca il documento e non chiama servizi, riceve gli
 * stati e restituisce quello che il tasto deve essere e le chiamate da fare.
 */
import { canonicalClimateType } from "./device-model.js";
import { eUnUmidificatore } from "./deumidificatori.js";
import { obiettiviDelClima, obiettiviScritti } from "./i-due-obiettivi-del-clima.js";
import { quickClimatePresetOf, quickClimateSteps } from "./quick-climate.js";

/** Le due linguette del Clima rapido, nell'ordine del popup. */
export const MODI_DEL_CLIMA_RAPIDO = Object.freeze(["freddo", "caldo"]);

/* Quanto aspetta un passo dopo l'altro: mandare la temperatura a un
 * condizionatore ancora spento la fa cadere nel vuoto (vedi
 * `quickClimateSteps`). Lo stesso intervallo del popup. */
export const PAUSA_FRA_I_PASSI = 700;

const pulito = (valore) => String(valore ?? "").trim();

/** La linguetta, ripulita: tutto quello che non e' «caldo» e' «freddo». */
export const modoDelClimaRapido = (modo) =>
  pulito(modo).toLowerCase() === "caldo" ? "caldo" : "freddo";

/* L'entita' di un'unita' come la scrive chi la configura: `entity`,
 * `entity_id`, o la prima di `entities`. */
const entitaDellUnita = (unita) =>
  pulito(unita?.entity || unita?.entity_id || unita?.entities?.[0]);

/* Le linguette in cui sta un'unita', dal suo tipo e basta: il popup non
 * guarda gli attributi (un termostato a coppia c'e' come c'era). */
function zoneDelTipo(unita) {
  const tipo = canonicalClimateType(unita?.tipo || unita?.type);
  if (tipo === "termo") return ["caldo"];
  if (tipo === "pompa") return ["freddo", "caldo"];
  return ["freddo"];
}

/**
 * Le unita' di una linguetta, una volta sola ciascuna e nell'ordine della
 * configurazione: in Freddo i condizionatori e le pompe di calore, in Caldo i
 * termosifoni, i termostati e le pompe di calore. I deumidificatori finiti fra
 * le unita' del clima (#205) non hanno un tasto qui.
 */
export function unitaDelClimaRapido(unita, modo) {
  const zona = modoDelClimaRapido(modo);
  const viste = new Set();
  return (Array.isArray(unita) ? unita : []).filter((voce) => {
    const entity = entitaDellUnita(voce);
    if (!entity || viste.has(entity) || eUnUmidificatore(entity)) return false;
    if (!zoneDelTipo(voce).includes(zona)) return false;
    viste.add(entity);
    return true;
  });
}

/* I gradi come si leggono: 20,5 e non 20.5; 21 e non 21,0. */
function gradiConLaVirgola(valore) {
  const n = Math.round(Number(valore) * 10) / 10;
  return Number.isInteger(n) ? String(n) : String(n).replace(".", ",");
}

/**
 * Com'e' un tasto adesso.
 *
 * - `perLEntita`: acceso per Home Assistant (ne' spento, ne' assente);
 * - `acceso`: quello che il tasto mostra. Con la presa e la soglia lo dicono
 *   i watt (#490) — `accesoDaiWatt`, `null` quando non lo sanno — e un clima
 *   acceso dal telecomando, per Home Assistant «off», e' acceso lo stesso;
 * - `gradi`: acceso, l'obiettivo (la coppia per un termostato coi due
 *   obiettivi); spento, la temperatura della stanza arrotondata. In Freddo e
 *   in Caldo: «su clima caldo non si vedono i gradi impostati e quelli della
 *   stanza» — il termostato del caldo li ha come il condizionatore;
 * - `impostati`: l'obiettivo (o la coppia), acceso o spento, quando c'e';
 * - `ambiente`: la temperatura della stanza col suo decimale, quando c'e'.
 *   Un termosifone che e' solo un interruttore non ha ne' l'uno ne' l'altra.
 */
export function tastoDelClimaRapido(stato, { modo = "freddo", accesoDaiWatt = null } = {}) {
  const grezzo = pulito(stato?.state).toLowerCase();
  const perLEntita = Boolean(grezzo) && !["off", "unavailable", "unknown"].includes(grezzo);
  const acceso = typeof accesoDaiWatt === "boolean" ? accesoDaiWatt : perLEntita;
  const freddo = modoDelClimaRapido(modo) === "freddo";
  let gradi = "";
  let impostati = "";
  let ambienteScritto = "";
  if (stato) {
    const obiettivo = stato.attributes?.temperature;
    const ambiente = stato.attributes?.current_temperature;
    /* Il termostato coi due obiettivi non ha `temperature`: il tasto
     * scriveva «null°». Scrive la coppia, o quello che la modalita' rende
     * vero. */
    const obiettivi = obiettiviDelClima(stato.attributes, grezzo);
    if (acceso && obiettivi.doppio) gradi = obiettiviScritti(obiettivi);
    else if (acceso && obiettivo !== undefined && obiettivo !== null) gradi = `${obiettivo}°`;
    else if (ambiente !== undefined && ambiente !== null && Number.isFinite(Number(ambiente)))
      gradi = `${Math.round(Number(ambiente))}°`;
    if (obiettivi.doppio) impostati = obiettiviScritti(obiettivi);
    else if (obiettivo !== undefined && obiettivo !== null && Number.isFinite(Number(obiettivo)))
      impostati = `${gradiConLaVirgola(obiettivo)}°`;
    if (ambiente !== undefined && ambiente !== null && Number.isFinite(Number(ambiente)))
      ambienteScritto = `${gradiConLaVirgola(ambiente)}°`;
  }
  return { acceso, perLEntita, freddo, gradi, impostati, ambiente: ambienteScritto };
}

/**
 * I passi rapidi di un'unita' vista da una linguetta: quelli scelti per lei
 * nella plancia principale (`cd_clima_rapido_unita`), poi quelli di tutta la
 * casa (`cd_clima_rapido`), e in Caldo — senza niente di detto — il
 * riscaldamento e basta. Gli attributi servono ai termostati coi due
 * obiettivi, che vogliono la coppia. E' la stessa regola di
 * `dmQuickClimateSteps`, la porta che il popup usa.
 */
export function passiDelClimaRapido(
  entity,
  modo,
  { perUnita = {}, globale = null, attributi = null } = {},
) {
  const zona = modoDelClimaRapido(modo);
  const preset = quickClimatePresetOf(pulito(entity), zona, perUnita || {}, globale);
  return quickClimateSteps(preset, attributi, { zona });
}

/**
 * Cosa fa il tocco su un tasto: le chiamate, nell'ordine, ognuna col suo
 * ritardo in millisecondi. Decide quello che il tasto mostra (`acceso`), come
 * nel popup: un clima che i watt danno acceso si spegne anche se Home
 * Assistant lo crede spento.
 *
 * - un `climate.*` acceso si spegne (`set_hvac_mode: off`, come il popup);
 * - un `climate.*` spento si accende coi suoi passi rapidi, distanziati;
 * - un termosifone che e' un interruttore (`input_boolean`, `switch`…) si
 *   accende o si spegne nel suo dominio.
 */
export function toccoDelClimaRapido(entity, { acceso = false, passi = [] } = {}) {
  const id = pulito(entity);
  const dominio = id.split(".")[0];
  if (!id || !dominio) return [];
  if (dominio !== "climate")
    return [
      {
        domain: dominio,
        service: acceso ? "turn_off" : "turn_on",
        data: { entity_id: id },
        ritardo: 0,
      },
    ];
  if (acceso)
    return [
      {
        domain: "climate",
        service: "set_hvac_mode",
        data: { entity_id: id, hvac_mode: "off" },
        ritardo: 0,
      },
    ];
  return (Array.isArray(passi) ? passi : []).map((passo, indice) => ({
    domain: "climate",
    service: passo.service,
    data: { entity_id: id, ...(passo.data || {}) },
    ritardo: indice * PAUSA_FRA_I_PASSI,
  }));
}

/**
 * Cosa dice la riga in fondo, come chiave: chi disegna la mette in parole.
 *
 * - `caldo`: «Tocca una stanza per accendere il termosifone»;
 * - `perUnita`: in Freddo, quando qualche unita' ha i suoi passi — una riga
 *   sola non puo' dire i passi di tutte, e si dice la verita' generica;
 * - `globale`: in Freddo, i passi di tutta la casa (`quickClimateHint`).
 */
export function suggerimentoDelClimaRapido(modo, { perUnita = {} } = {}) {
  if (modoDelClimaRapido(modo) === "caldo") return "caldo";
  const mappa =
    perUnita && typeof perUnita === "object" && !Array.isArray(perUnita) ? perUnita : {};
  return Object.keys(mappa).length ? "perUnita" : "globale";
}
