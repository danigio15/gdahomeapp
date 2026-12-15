/* Le zone e gli ingressi della centrale (#511).
 *
 * «Tutti i miei sensori di presenza sono riferiti alla centrale: magari
 * aprendo Sicurezza, dove leggo zone — sarebbero i sensori di presenza — e
 * dove leggo ingressi — sarebbero i varchi mappati dalla centrale.»
 *
 * E' il vocabolario di chi ha una centrale d'allarme vera: quello che la
 * plancia chiama «presenza» sul pannello si chiama ZONA, e quello che chiama
 * «varco» si chiama INGRESSO. Le due pagine esistono gia' e restano dove sono;
 * qui c'e' il modo di rivederle dalla parte della Sicurezza, che e' il posto da
 * cui uno guarda quando vuole sapere se puo' inserire l'antifurto.
 *
 * Non nasce nessun elenco nuovo. Le righe sono quelle che la Presenza e i
 * Varchi costruiscono gia' — stessi nomi, stessi stati, stesso conto — perche'
 * due elenchi della stessa casa sono il modo di far dire due numeri diversi
 * alle stesse porte. Qui si sceglie soltanto QUALI di quelle righe appartengono
 * a questa centrale.
 *
 * E la regola di appartenenza e' una sola: sono sue SOLO quelle che ha
 * dichiarato. Una centrale che non dichiara niente non ha zone, e il riquadro
 * in pagina non c'e'.
 *
 * Qui c'era la regola opposta — «chi non dichiara niente le ha tutte» — nata
 * per far comparire il riquadro senza configurare niente. Costava troppo:
 * «in zone sicurezza non devi rilevare tu e mettere tutto». Una casa con
 * settanta sensori di presenza si apriva Sicurezza e li trovava tutti dentro
 * la centrale, dichiarati da noi al posto suo, e per togliere i sessantasette
 * che non c'entravano bisognava spegnerli uno per uno. Adesso la centrale
 * parte vuota e si riempie di quello che le viene detto: e' l'unica cosa che
 * non indovina niente.
 *
 * Il modulo e' puro: entrano le righe e una centrale, escono le righe che sono
 * sue.
 */

const pulito = (valore) => String(valore ?? "").trim();

/** Dove una centrale tiene le sue zone e i suoi ingressi. */
export const CAMPO_ZONE = "zone";
export const CAMPO_INGRESSI = "ingressi";

/**
 * L'elenco com'e' scritto, ripulito.
 *
 * Accetta l'array salvato e la stringa con le virgole del campo nascosto: e'
 * la stessa forma con cui viaggiano gli altri elenchi di entita' della
 * plancia, e chiederlo a ogni chiamante vorrebbe dire lo stesso `split`
 * scritto in tre posti.
 */
export function elencoDiEntita(scritto) {
  const grezzo = Array.isArray(scritto) ? scritto : pulito(scritto).split(",");
  const viste = new Set();
  const elenco = [];
  for (const voce of grezzo) {
    const id = pulito(typeof voce === "string" ? voce : voce?.entity || voce?.entity_id);
    if (!id || !id.includes(".") || viste.has(id)) continue;
    viste.add(id);
    elenco.push(id);
  }
  return elenco;
}

/** Le entita' che questa centrale dichiara come sue zone. */
export function zoneScritte(centrale = {}) {
  return elencoDiEntita(centrale?.[CAMPO_ZONE]);
}

/** Le entita' che questa centrale dichiara come suoi ingressi. */
export function ingressiScritti(centrale = {}) {
  return elencoDiEntita(centrale?.[CAMPO_INGRESSI]);
}

/* Chi appartiene a una centrale che non ha dichiarato niente: nessuno.
 *
 * Un elenco vuoto vuol dire «nessuna», e un riquadro vuoto non si disegna —
 * ci pensa `ceQualcosaDaMostrare`. Nessuno viene adottato per assomigliare a
 * una zona: la centrale mostra quello che le e' stato detto, e finche' non le
 * si dice niente la pagina Sicurezza resta quella di prima.
 *
 * E quello che le e' stato detto si vede TUTTO. Una zona dichiarata che la
 * Presenza o i Varchi non conoscono — un'entita' senza la classe giusta, o
 * fuori dall'elenco scritto a mano di quelle pagine — prima spariva in
 * silenzio: «voglio vedere nella sezione sicurezza tutta la centrale con
 * tutte le zone». Una centrale Tecnoalarm chiama zona ogni suo ingresso
 * d'allarme, anche quando dal nome non si capisce se e' un volumetrico. Per
 * quelle si fa la riga dallo stato, con le stesse parole: `riserva`. */
function suoi(righe, scelte, riserva = null) {
  if (!scelte.length) return [];
  const insieme = new Set(scelte);
  const trovate = righe.filter((riga) => insieme.has(pulito(riga?.entity)));
  if (typeof riserva !== "function") return trovate;
  const viste = new Set(trovate.map((riga) => pulito(riga.entity)));
  const mancanti = scelte
    .filter((id) => !viste.has(id))
    .map((id) => riserva(id))
    .filter(Boolean)
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return [...trovate, ...mancanti];
}

const MUTI = new Set(["unavailable", "unknown", "none", ""]);

/* Il nome di una zona letta dallo stato: quello che Home Assistant mostra. */
function nomeDallo(stato, id, nomeDi) {
  return pulito(nomeDi?.(id)) || pulito(stato?.attributes?.friendly_name) || id;
}

/** La riga di una zona che la Presenza non conosce, letta dal suo stato.
 *
 * Gli stessi tre stati della Presenza: attivo, libero, muto. Un'entita' che
 * non c'e' piu' fra gli stati e' muta, non libera. */
export function rigaDellaZona(id, states = {}, nomeDi = null) {
  const entity = pulito(id);
  if (!entity.includes(".")) return null;
  const stato = states?.[entity];
  const grezzo = pulito(stato?.state).toLowerCase();
  return {
    entity,
    name: nomeDallo(stato, entity, nomeDi),
    stato: MUTI.has(grezzo) ? "" : grezzo === "on" ? "attivo" : "libero",
    glifo: "motion",
  };
}

/** La riga di un ingresso che i Varchi non conoscono, letta dal suo stato.
 *
 * Aperto, chiuso, muto; finestra o porta dalla classe; esclusa se la centrale
 * lo dice (l'attributo `esclusa` delle zone Tecnoalarm). */
export function rigaDellIngresso(id, states = {}, nomeDi = null) {
  const entity = pulito(id);
  if (!entity.includes(".")) return null;
  const stato = states?.[entity];
  const grezzo = pulito(stato?.state).toLowerCase();
  const finestra = pulito(stato?.attributes?.device_class) === "window";
  return {
    entity,
    name: nomeDallo(stato, entity, nomeDi),
    stato: MUTI.has(grezzo) ? "" : grezzo === "on" ? "aperto" : "chiuso",
    glifo: finestra ? "window" : "door",
    tipo: finestra ? "finestra" : "porta",
    escluso: stato?.attributes?.esclusa === true ? "escluso" : "",
  };
}

/**
 * Le zone di questa centrale: le righe della Presenza che le appartengono.
 *
 * `righe` sono quelle di `presenzaDiCasa`, gia' fatte e gia' ordinate. Con
 * `states` (e, se c'e', `nomeDi`) anche le zone dichiarate che la Presenza non
 * ha si vedono, lette dal loro stato.
 */
export function zoneDellaCentrale(
  righe = [],
  centrale = {},
  { states = null, nomeDi = null } = {},
) {
  return suoi(
    Array.isArray(righe) ? righe : [],
    zoneScritte(centrale),
    states ? (id) => rigaDellaZona(id, states, nomeDi) : null,
  );
}

/** Gli ingressi di questa centrale: le righe dei Varchi che le appartengono.
 *
 * Con `states`, anche l'esclusione che dice la centrale stessa (l'attributo
 * `esclusa` delle zone Tecnoalarm) arriva sulle righe dei Varchi: quella
 * pagina conosce solo le esclusioni fatte dalla plancia, e una finestra
 * esclusa dal tastierino si sarebbe vista sorvegliata. */
export function ingressiDellaCentrale(
  righe = [],
  centrale = {},
  { states = null, nomeDi = null } = {},
) {
  const trovati = suoi(
    Array.isArray(righe) ? righe : [],
    ingressiScritti(centrale),
    states ? (id) => rigaDellIngresso(id, states, nomeDi) : null,
  );
  if (!states) return trovati;
  return trovati.map((riga) =>
    riga.escluso !== "escluso" && states?.[pulito(riga.entity)]?.attributes?.esclusa === true
      ? { ...riga, escluso: "escluso" }
      : riga,
  );
}

/**
 * La stessa centrale, con questa entita' dentro o fuori da un elenco.
 *
 * Non modifica l'originale, e un elenco che resta vuoto sparisce: «nessuna» e
 * «non l'ho detto» adesso sono la stessa cosa, e fra le due si scrive la piu'
 * corta invece di lasciare in giro un campo con l'array vuoto dentro.
 */
export function conEntita(centrale = {}, campo, entity, dentro = true) {
  const id = pulito(entity);
  const chiave = campo === CAMPO_INGRESSI ? CAMPO_INGRESSI : CAMPO_ZONE;
  if (!id) return { ...centrale };
  const elenco = new Set(elencoDiEntita(centrale?.[chiave]));
  if (dentro) elenco.add(id);
  else elenco.delete(id);
  const prossima = { ...centrale };
  if (elenco.size) prossima[chiave] = [...elenco];
  else delete prossima[chiave];
  return prossima;
}

/**
 * Se vale la pena disegnare il riquadro: senza righe non si scrive niente.
 *
 * Un titolo «Zone» sopra il vuoto non dice che non ci sono zone, sembra che la
 * pagina si sia rotta.
 */
export function ceQualcosaDaMostrare(zone = [], ingressi = []) {
  return zone.length > 0 || ingressi.length > 0;
}
