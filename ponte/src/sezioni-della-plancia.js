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
 *   senza «telecamere» niente movimento ne' campanello. */
import { laVede } from "./plance.js";

/* Le sezioni della plancia (`plancia/src/core/lelenco-delle-sezioni.js`) a cui
 * appartiene ciascun evento. Un evento che qui non c'e' — una personalizzata,
 * un messaggio di Home Assistant, la prova, un viaggio di GdANav — non dipende
 * da nessuna sezione. */
export const SEZIONI_DELL_EVENTO = Object.freeze({
  antifurto: ["security"],
  ingresso: ["security"],
  inserimenti: ["security"],
  uscito: ["security"],
  movimento: ["security"],
  campanello: ["security", "citofono"],
  aperture: ["varchi", "porte", "security"],
  blackout: ["energy", "ups"],
  elettrodomestici: ["appliances"],
  frigo: ["appliances"],
  pioggia: ["meteo"],
  animali: ["animali"],
  arrivi: ["presenza", "home"],
  suggerimenti: ["home"],
  riepilogo: ["home", "energy"],
});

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

/** Se una sezione e' accesa: quello che non e' scritto e' acceso. */
export const sezioneAccesa = (spente, chiave) => !spente?.has?.(chiave);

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
 * ospite, questi permessi: vuoto se arriva.
 */
export function percheNoPerLaPlancia(evento, spente, ospite = null) {
  const tipo = String(evento?.tipo || "");
  if (tipo === "allarmi" || tipo === "prova") return "";
  const sezioni = SEZIONI_DELL_EVENTO[tipo];
  if (sezioni?.length && spente?.size && !sezioni.some((una) => sezioneAccesa(spente, una)))
    return `sezione «${sezioni[0]}» spenta nella sua plancia`;
  const permesso = PERMESSO_DELL_EVENTO[tipo];
  if (ospite && permesso && ospite.permessi?.[permesso] !== true)
    return `l'invito non permette «${permesso}»`;
  return "";
}

/** Le voci di notifica che a questa plancia servono: quelle senza sezione, e
 * quelle con almeno una sezione accesa. */
export function vociPerLaPlancia(voci, spente) {
  return (Array.isArray(voci) ? voci : []).filter((tipo) => {
    const sezioni = SEZIONI_DELL_EVENTO[tipo];
    return !sezioni?.length || !spente?.size || sezioni.some((una) => sezioneAccesa(spente, una));
  });
}
