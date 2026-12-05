/* Le entita' nuove, nella stanza dove Home Assistant dice che stanno.
 *
 * «Ho aggiunto qualche entita' e sulla plancia principale non riesco a
 *  metterla dentro le stanze. Ho fatto l'autorilevamento e non me le vede.»
 *
 * L'autorilevamento e' fatto per partire da zero: luci, stanze, clima e
 * telecamere gia' configurati non li tocca, per non buttare via il lavoro di
 * chi li ha sistemati. Su una plancia gia' fatta, quindi, un'entita' aggiunta
 * dopo non arrivava in nessuna stanza: bisognava cercarla e assegnarla a mano.
 *
 * Qui si cercano solo quelle: le entita' che nessuna scheda nomina ancora, che
 * in Home Assistant hanno un'area, e la cui area ha lo stesso nome di una
 * stanza della plancia. Vanno nell'assegnazione a mano (`cd_stanze_entita`),
 * la stessa casella che scrive la tendina della stanza: la pagina Stanze le
 * trova li', e chi non le vuole le toglie da li'. Quello che c'e' gia' resta
 * com'e'.
 *
 * Modulo puro: niente pagina, niente memoria. Chi lo chiama gli passa tutto.
 */
import { roomKey } from "./room-overview.js";

/* Le cose che in una stanza si guardano o si comandano. Un sensore qualunque
 * no: un dispositivo ne porta dieci (batteria, segnale, versione), e una
 * stanza piena di quelli non si legge piu'. */
const DOMINI = new Set([
  "light",
  "switch",
  "fan",
  "cover",
  "climate",
  "media_player",
  "lock",
  "humidifier",
  "valve",
  "vacuum",
  "water_heater",
  "input_boolean",
  "scene",
]);

/* Dei sensori, solo quelli che dicono qualcosa della stanza. */
const CLASSI_DEI_SENSORI = new Set([
  "temperature",
  "humidity",
  "illuminance",
  "carbon_dioxide",
  "door",
  "window",
  "opening",
  "garage_door",
  "motion",
  "occupancy",
  "presence",
  "moisture",
  "smoke",
  "gas",
]);

const pulito = (valore) => String(valore ?? "").trim();

/** Se un'entita' e' del genere che in una stanza ha senso. */
export function vaNellaStanza(entita, stato) {
  const dominio = pulito(entita).split(".")[0];
  if (DOMINI.has(dominio)) return true;
  if (dominio !== "sensor" && dominio !== "binary_sensor") return false;
  return CLASSI_DEI_SENSORI.has(pulito(stato?.attributes?.device_class));
}

/** Le entita' che Home Assistant tiene da parte: nascoste, spente, di servizio. */
export function nascosteDaiRegistri(registri) {
  const nascoste = new Set();
  for (const voce of registri?.ents || []) {
    if (voce?.hidden_by || voce?.disabled_by || voce?.entity_category)
      nascoste.add(pulito(voce.entity_id));
  }
  return nascoste;
}

/**
 * Le entita' nuove da mettere nelle stanze: `[{ entity, room, stanza }]`, con
 * `room` il valore che la tendina scriverebbe (l'id della stanza, o il nome se
 * non ne ha uno) e `stanza` il nome da far leggere.
 *
 * - `aree`: `Map` entity_id → nome dell'area in Home Assistant;
 * - `stati`: gli stati di adesso (un'entita' che non c'e' piu' non si mette);
 * - `stanze`: le stanze della plancia;
 * - `giaMesse`: le entita' che una scheda o un'assegnazione nomina gia';
 * - `nascoste`: quelle che Home Assistant tiene da parte.
 */
export function entitaNuoveNelleStanze({
  aree,
  stati = {},
  stanze = [],
  giaMesse = new Set(),
  nascoste = new Set(),
} = {}) {
  /* Una stanza per nome. Due stanze con lo stesso nome (il bagno di sopra e
   * quello di sotto) non dicono quale delle due: quelle si lasciano a mano. */
  const perNome = new Map();
  const ripetute = new Set();
  for (const stanza of Array.isArray(stanze) ? stanze : []) {
    const nome = pulito(stanza?.name);
    const valore = pulito(stanza?.id) || nome;
    const chiave = roomKey(nome);
    if (!chiave || !valore) continue;
    if (perNome.has(chiave)) ripetute.add(chiave);
    else perNome.set(chiave, { room: valore, stanza: nome });
  }
  const trovate = [];
  for (const [entita, area] of aree instanceof Map ? aree : []) {
    const id = pulito(entita);
    if (!id || giaMesse.has(id) || nascoste.has(id) || !stati[id]) continue;
    if (!vaNellaStanza(id, stati[id])) continue;
    const chiave = roomKey(area);
    if (ripetute.has(chiave)) continue;
    const dove = perNome.get(chiave);
    if (dove) trovate.push({ entity: id, ...dove });
  }
  return trovate.sort(
    (a, b) => a.stanza.localeCompare(b.stanza) || a.entity.localeCompare(b.entity),
  );
}
