/* Le sezioni della plancia di chi riceve: cosa gli si mostra e cosa gli
 * arriva.
 *
 * «Se creo una plancia per telecamere a una persona non gli puo' arrivare la
 * notifica elettrodomestici finito. Quindi crea una separazione completa dei
 * ruoli e delle abilitazioni e delle cose che vengono mostrate nell'app.»
 *
 * Fino a qui la separazione era una sola: quali plance una persona puo'
 * aprire. Dentro una plancia, pero', le sezioni si accendono e si spengono
 * (`cd_sections`, dove «non scritto» vuol dire acceso — la stessa regola di
 * `sezioneAccesa` nella plancia), e nessuno le guardava: ne' le notifiche, ne'
 * il menu dell'app, ne' i dati dell'auto. Qui sta la regola, una volta sola:
 *
 * - quale plancia usa un telefono: quella che l'app dice di avere aperta, se
 *   quell'utente la puo' vedere; se no la prima che vede, come risponde il
 *   ponte quando l'app chiede la sua (`commissioni.js`, `_laPlancia`);
 * - quali sezioni ci sono spente;
 * - a quali sezioni appartiene un evento: un evento arriva se almeno una delle
 *   sue sezioni e' accesa. Gli allarmi (fumo, gas, acqua) arrivano sempre: sono
 *   la sicurezza delle persone, non una sezione della plancia.
 * - e i permessi dell'invito per l'ospite: senza «antifurto» niente antifurto,
 *   senza «telecamere» niente movimento ne' campanello.
 *
 * «Le notifiche che arrivano agli altri utenti devono riguardare la plancia
 * che hanno: a un utente ho messo solo le telecamere, ma gli arrivano le
 * notifiche di quando si attiva l'antifurto, e lei l'antifurto in quella
 * plancia non ce l'ha.»
 *
 * La sezione accesa non basta. Dentro la Sicurezza stanno due cose che non
 * vanno sempre insieme, l'antifurto e le telecamere: una plancia fatta per
 * guardare le telecamere ha la Sicurezza accesa e nessuna centrale, e le
 * arrivava ogni inserimento. E una plancia a colpo d'occhio le sezioni non le
 * ha proprio: ha i suoi riquadri, e `cd_sections` li' dentro e' quello che e'
 * rimasto dalla plancia da cui e' partita. Quindi (`quelloCheNonHa`):
 *
 * - l'antifurto c'e' se la plancia ha una centrale, dei modi su misura o lo
 *   «scattato»; nel colpo d'occhio, se ha il riquadro dell'antifurto;
 * - nel colpo d'occhio vale solo quello che i riquadri mostrano;
 * - la plancia principale e' la casa: resta com'era, con tutte le centrali di
 *   casa anche se non ne ha scelta una (`centraliDaGuardare`).
 *
 * «Anche questa notifica non deve uscire a chi non ha la plancia principale:
 * le notifiche non devono portare cose a utenti che non le devono vedere.»
 * Era «La tua giornata», il riepilogo della sera, arrivata a chi ha solo le
 * telecamere. Ci sono notifiche che non parlano di una sezione ma della casa
 * intera, e una sezione accesa non dice niente su chi le puo' leggere:
 *
 * - il riepilogo della sera (e le batterie da cambiare, che viaggiano con
 *   lui) e i suggerimenti dell'assistente raccontano tutta la casa — energia,
 *   elettrodomestici, dispositivi, persone: sono di chi ha la plancia di casa
 *   ([DELLA_CASA_INTERA]);
 * - le personalizzate, quelle delle automazioni di Home Assistant e i
 *   messaggi scritti dalla Home possono dire qualunque cosa: a chi non ha la
 *   plancia di casa arrivano solo se sono per lui, per nome ([SOLO_PER_NOME]),
 *   e mai perche' erano «per tutti».
 *
 * «Anche l'allarme fumi eccetera deve sempre comandare cosa quell'utente
 * vede.» Gli allarmi — fumo, gas, allagamento, monossido — partono da un
 * sensore qualunque della casa, e prima passavano per tutti. Adesso a chi non
 * ha la plancia di casa arriva solo quello di un sensore che la sua plancia
 * nomina ([nominaLEntita]): quello che vede li', e non altro. */
import {
  CASELLA_DELLO_SCATTATO,
  CHIAVE_ANTIFURTO_SCATTATO,
  CHIAVE_ANTIFURTO_SU_MISURA,
  normalizzaModiSuMisura,
  normalizzaScattato,
} from "../plancia/src/core/antifurto-su-misura.js";
import { CHIAVE_OCCHIO, occhioPulito } from "../plancia/src/core/colpo-d-occhio.js";
import { centraliDaGuardare } from "../plancia/src/core/i-modi-della-casa.js";
import { laVede } from "./plance.js";

/* Le due meta' della Sicurezza. Non sono sezioni con un interruttore: sono
 * quello che la plancia ci ha messo dentro. Spenta la Sicurezza, mancano
 * tutte e due. */
export const ANTIFURTO = "antifurto";
export const TELECAMERE = "telecamere";
const SICUREZZA = "security";
const META_DELLA_SICUREZZA = new Set([ANTIFURTO, TELECAMERE]);

/* Le sezioni della plancia (`plancia/src/core/lelenco-delle-sezioni.js`) a cui
 * appartiene ciascun evento. Un evento che qui non c'e' — una personalizzata,
 * un messaggio di Home Assistant, la prova, un viaggio di GdANav — non dipende
 * da nessuna sezione. */
export const SEZIONI_DELL_EVENTO = Object.freeze({
  antifurto: [ANTIFURTO],
  ingresso: [ANTIFURTO],
  inserimenti: [ANTIFURTO],
  uscito: [ANTIFURTO],
  /* Il movimento e' di chi guarda le telecamere o di chi ha l'antifurto; di
   * quale telecamera, lo guarda chi consegna (`notifiche.js`). */
  movimento: [TELECAMERE, ANTIFURTO],
  campanello: [TELECAMERE, "citofono"],
  aperture: ["varchi", "porte", ANTIFURTO],
  blackout: ["energy", "ups"],
  elettrodomestici: ["appliances"],
  frigo: ["appliances"],
  pioggia: ["meteo"],
  animali: ["animali"],
  arrivi: ["presenza", "home"],
  suggerimenti: ["home"],
  riepilogo: ["home", "energy"],
});

/* Quello che racconta la casa intera: solo a chi ha la plancia di casa. */
export const DELLA_CASA_INTERA = Object.freeze(["riepilogo", "suggerimenti"]);

/* Quello che puo' dire qualunque cosa: a chi non ha la plancia di casa solo
 * se e' per lui, per nome. */
export const SOLO_PER_NOME = Object.freeze(["personalizzata", "ha_notify", "messaggio"]);

/** Se l'evento e' per questo utente per nome: lo ha scelto chi lo manda
 * (`solo`), o lo dice chi consegna (`perNome`). «Per tutti» non e' un nome. */
export const ePerNome = (evento, utente) =>
  evento?.perNome === true ||
  (Boolean(utente) && Array.isArray(evento?.solo) && evento.solo.includes(utente));

/** Se la configurazione di una plancia nomina questa entita': in un
 * riquadro, in una stanza, in una casella — dovunque. E' quello che dice se
 * chi ha quella plancia quel sensore lo vede. Il nome intero, non un pezzo:
 * `binary_sensor.fumo` non e' `binary_sensor.fumo_cantina`. */
export function nominaLEntita(valori, entita) {
  const id = String(entita || "")
    .trim()
    .toLowerCase();
  if (!/^[a-z0-9_]+\.[a-z0-9_]+$/.test(id)) return false;
  let testo;
  try {
    testo = JSON.stringify(valori || {}).toLowerCase();
  } catch (_errore) {
    return false;
  }
  let da = 0;
  for (;;) {
    const dove = testo.indexOf(id, da);
    if (dove < 0) return false;
    const prima = dove > 0 ? testo[dove - 1] : "";
    const dopo = testo[dove + id.length] || "";
    if (!/[a-z0-9_.]/.test(prima) && !/[a-z0-9_]/.test(dopo)) return true;
    da = dove + 1;
  }
}

/* Quello che un invito deve permettere perche' l'evento arrivi all'ospite. */
const PERMESSO_DELL_EVENTO = Object.freeze({
  antifurto: "antifurto",
  ingresso: "antifurto",
  inserimenti: "antifurto",
  uscito: "antifurto",
  movimento: "telecamere",
  campanello: "telecamere",
});

function comeOggetto(valore) {
  if (valore && typeof valore === "object" && !Array.isArray(valore)) return valore;
  if (typeof valore !== "string" || !valore.trim()) return null;
  try {
    const letto = JSON.parse(valore);
    return letto && typeof letto === "object" && !Array.isArray(letto) ? letto : null;
  } catch (_errore) {
    return null;
  }
}

/** Le sezioni spente in una plancia, dai suoi valori. */
export function sezioniSpente(valori = {}) {
  const scritte =
    comeOggetto(valori?.cd_sections) || comeOggetto(valori?.dm_dashboard_state)?.visibility || null;
  const spente = new Set();
  if (!scritte || typeof scritte !== "object") return spente;
  for (const [chiave, acceso] of Object.entries(scritte)) if (acceso === false) spente.add(chiave);
  return spente;
}

/** Se una sezione e' accesa: quello che non e' scritto e' acceso. L'antifurto
 * e le telecamere stanno nella Sicurezza: spenta lei, spenti loro. */
export const sezioneAccesa = (spente, chiave) =>
  !spente?.has?.(chiave) && !(META_DELLA_SICUREZZA.has(chiave) && spente?.has?.(SICUREZZA));

function comeLista(valore) {
  if (Array.isArray(valore)) return valore;
  if (typeof valore !== "string" || !valore.trim()) return [];
  try {
    const letta = JSON.parse(valore);
    return Array.isArray(letta) ? letta : [];
  } catch (_errore) {
    return [];
  }
}

/** Se in questa plancia l'antifurto c'e': una centrale scelta (una, o una per
 * area), dei tasti su misura, o l'entita' che dice «scattato». */
export function haLAntifurto(valori = {}) {
  if (centraliDaGuardare(valori, []).length) return true;
  if (normalizzaModiSuMisura(comeLista(valori?.[CHIAVE_ANTIFURTO_SU_MISURA])).length) return true;
  const caselle = {
    ...(comeOggetto(
      comeOggetto(comeOggetto(valori?.dm_dashboard_state)?.sections)?.entityOverrides,
    ) || {}),
    ...(comeOggetto(valori?.cd_entity_overrides) || {}),
  };
  return Boolean(
    normalizzaScattato(valori?.[CHIAVE_ANTIFURTO_SCATTATO], caselle[CASELLA_DELLO_SCATTATO]),
  );
}

/* Quello che i riquadri di un colpo d'occhio portano con se'. Gli altri —
 * una luce, una presa, il clima, una tapparella, una scena, un cancello da
 * aprire — non hanno notifiche loro. */
const DAL_RIQUADRO = Object.freeze({
  energia: "energy",
  telecamere: TELECAMERE,
  antifurto: ANTIFURTO,
});

/**
 * Quello che la plancia di chi riceve non ha: le sezioni spente, e
 * l'antifurto e le telecamere quando non ci sono. `principale`: la plancia di
 * casa, che resta com'era.
 */
export function quelloCheNonHa(valori = {}, { principale = false } = {}) {
  const occhio =
    principale || !valori?.[CHIAVE_OCCHIO] ? null : occhioPulito(valori[CHIAVE_OCCHIO]);
  if (occhio?.attiva) {
    const ha = new Set(occhio.meteo ? ["meteo"] : []);
    for (const riquadro of [...occhio.riquadri, ...Object.values(occhio.perStanza).flat()])
      if (DAL_RIQUADRO[riquadro.tipo]) ha.add(DAL_RIQUADRO[riquadro.tipo]);
    const manca = new Set();
    for (const sezioni of Object.values(SEZIONI_DELL_EVENTO))
      for (const una of sezioni) if (!ha.has(una)) manca.add(una);
    return manca;
  }
  const manca = sezioniSpente(valori);
  if (manca.has(SICUREZZA)) for (const meta of META_DELLA_SICUREZZA) manca.add(meta);
  else if (!principale && !haLAntifurto(valori)) manca.add(ANTIFURTO);
  return manca;
}

/**
 * Quale plancia usa un telefono. `chiesta` e' quella che l'app ha detto di
 * avere aperta: vale se l'utente la puo' vedere. Se no la prima che vede; e
 * se le plance non si conoscono, quella principale.
 */
export function planciaDelTelefono(elenco, chiesta, utente, amministra, principale = "primary") {
  const plance = Array.isArray(elenco) ? elenco : [];
  if (!plance.length) return principale;
  const sue = plance.filter((una) => laVede(una, utente, amministra));
  if (!sue.length) return null;
  const detta = String(chiesta || "").trim();
  if (detta) {
    const quella = sue.find((una) => una?.profilo === detta);
    if (quella) return quella.profilo;
  }
  return sue[0]?.profilo || null;
}

/**
 * Perche' un evento non arriva a chi ha queste sezioni spente e, se e' un
 * ospite, questi permessi: vuoto se arriva. `principale`: se la sua e' la
 * plancia di casa (se non si dice, si'); `utente`: chi tiene il telefono;
 * `nominata`: se la sua plancia nomina l'entita' dell'evento.
 */
export function percheNoPerLaPlancia(
  evento,
  spente,
  ospite = null,
  { principale = true, utente = "", nominata = false } = {},
) {
  const tipo = String(evento?.tipo || "");
  if (tipo === "prova") return "";
  if (tipo === "allarmi") {
    /* Fumo, gas, acqua: a chi ha la plancia di casa sempre; agli altri solo
     * quello di un sensore che la loro plancia mostra. */
    return principale || nominata ? "" : "l'allarme e' di un sensore che la sua plancia non ha";
  }
  if (!principale) {
    if (DELLA_CASA_INTERA.includes(tipo))
      return `«${tipo}» racconta tutta la casa, e la sua non e' la plancia di casa`;
    if (SOLO_PER_NOME.includes(tipo) && !ePerNome(evento, utente))
      return `«${tipo}» non e' per lui per nome, e la sua non e' la plancia di casa`;
  }
  const sezioni = SEZIONI_DELL_EVENTO[tipo];
  if (sezioni?.length && spente?.size && !sezioni.some((una) => sezioneAccesa(spente, una))) {
    if (!META_DELLA_SICUREZZA.has(sezioni[0]))
      return `sezione «${sezioni[0]}» spenta nella sua plancia`;
    return spente.has(SICUREZZA)
      ? `sezione «${SICUREZZA}» spenta nella sua plancia`
      : `nella sua plancia «${sezioni[0]}» non c'e'`;
  }
  const permesso = PERMESSO_DELL_EVENTO[tipo];
  if (ospite && permesso && ospite.permessi?.[permesso] !== true)
    return `l'invito non permette «${permesso}»`;
  return "";
}

/** Le voci di notifica che a questa plancia servono: quelle senza sezione, e
 * quelle con almeno una sezione accesa. A chi non ha la plancia di casa
 * (`principale` falso) non si offrono quelle della casa intera, ne' quelle
 * che gli arrivano solo per nome: non le sceglie lui. */
export function vociPerLaPlancia(voci, spente, { principale = true } = {}) {
  return (Array.isArray(voci) ? voci : []).filter((tipo) => {
    if (!principale && (DELLA_CASA_INTERA.includes(tipo) || SOLO_PER_NOME.includes(tipo)))
      return false;
    const sezioni = SEZIONI_DELL_EVENTO[tipo];
    return !sezioni?.length || !spente?.size || sezioni.some((una) => sezioneAccesa(spente, una));
  });
}
