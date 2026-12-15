/* Quando la centrale dice di no: perche', e cosa si puo' fare.
 *
 * «Se imposto la centrale Tecnoalarm non mi fa inserire l'antifurto.»
 *
 * Il tasto «Fuori» mandava il servizio a Home Assistant e non ascoltava la
 * risposta. Una centrale vera pero' sa dire di no — c'e' una zona aperta, il
 * codice non comanda quel programma, in rete non risponde — e quel no restava
 * dentro Home Assistant: sulla plancia si premeva e non succedeva niente.
 *
 * Qui si legge il no. Home Assistant lo manda con le parole in inglese, ma
 * accanto mette la chiave e i pezzi (`translation_key`, i segnaposto): con
 * quelli si capisce di che genere e', e chi disegna lo ridice nella lingua di
 * chi guarda. Per le zone aperte della Tecnoalarm c'e' anche il passo dopo:
 * lo stesso inserimento, escludendole (`tecnoalarm.inserisci`).
 *
 * Le centrali delle altre marche (`gdahome_antifurto`, l'altra integrazione
 * nostra) dicono di no con le stesse chiavi. In piu' ne hanno una per le
 * marche che una zona da qui non la sanno escludere (`zone_aperte_e_basta`):
 * le zone si dicono lo stesso, ma il passo dopo e' «chiudile e riprova».
 *
 * E' puro: niente pagina, niente presa.
 */

const pulito = (v) => String(v ?? "").trim();

export const DOMINIO_TECNOALARM = "tecnoalarm";
export const DOMINIO_ANTIFURTO = "gdahome_antifurto";
/* Le integrazioni nostre: le loro chiavi sappiamo cosa vogliono dire. */
const NOSTRE = new Set([DOMINIO_TECNOALARM, DOMINIO_ANTIFURTO]);
export const SERVIZIO_CHE_ESCLUDE = "inserisci";

/* Fuori, Casa e Notte come li chiama l'integrazione. Gli altri inserimenti
 * (vacanza, parziale) il pannello della centrale non li ha. */
export const MODO_DEL_SERVIZIO = Object.freeze({
  alarm_arm_away: "fuori",
  alarm_arm_home: "casa",
  alarm_arm_night: "notte",
});

export const GENERI_DEL_RIFIUTO = Object.freeze([
  "zone_aperte",
  "codice",
  "rifiutato",
  "irraggiungibile",
  "muta",
  "riavvio",
  "altro",
]);

/**
 * Di che genere e' il no, e i suoi pezzi.
 *
 * `errore` e' quello di `chiediAHomeAssistant`: `message`, `code`, e — quando
 * l'integrazione li manda — `chiave`, `dominio`, `segnaposto`.
 *
 * Torna `{ genere, zone, programma, dettaglio, testo, tecnoalarm, dominio,
 * esclude }`:
 *  - `zone_aperte`: quali (`zone`), di che programma; `esclude` dice se
 *    quella centrale sa inserire escludendole, e `dominio` di chi e' il
 *    servizio che lo fa;
 *  - `codice`: il codice non e' quello;
 *  - `rifiutato`: la centrale ha risposto di no (`dettaglio` dice cosa);
 *  - `irraggiungibile`: non si riesce a parlarle (`dettaglio`);
 *  - `muta`: non e' arrivata nessuna risposta;
 *  - `riavvio`: il servizio che esclude le zone non c'e' ancora — Home
 *    Assistant carica l'integrazione aggiornata solo al riavvio;
 *  - `altro`: quello che ha detto Home Assistant, cosi' com'e' (`testo`).
 */
export function leggiIlRifiuto(errore) {
  const testo = pulito(errore?.message);
  const codice = pulito(errore?.code);
  const chiave = pulito(errore?.chiave);
  const dominio = pulito(errore?.dominio);
  const pezzi =
    errore?.segnaposto && typeof errore.segnaposto === "object" ? errore.segnaposto : {};
  const tecnoalarm = dominio === DOMINIO_TECNOALARM;
  const nostra = NOSTRE.has(dominio);
  const base = {
    genere: "altro",
    zone: "",
    programma: "",
    dettaglio: "",
    testo,
    tecnoalarm,
    dominio: nostra ? dominio : "",
    esclude: false,
  };
  /* Nessuna risposta: il tempo e' scaduto, o la presa e' caduta nel mentre. */
  if (!codice && !chiave && /^(timeout|socket|msgId)$/.test(testo))
    return { ...base, genere: "muta", testo: "" };
  if (chiave === "service_not_found" || codice === "not_found")
    return { ...base, genere: "riavvio" };
  if (nostra && (chiave === "zone_aperte" || chiave === "zone_aperte_e_basta"))
    return {
      ...base,
      genere: "zone_aperte",
      zone: pulito(pezzi.zone),
      programma: pulito(pezzi.programma),
      esclude: chiave === "zone_aperte",
    };
  if (nostra && chiave === "codice_sbagliato") return { ...base, genere: "codice" };
  if (nostra && chiave === "comando_rifiutato")
    return { ...base, genere: "rifiutato", dettaglio: pulito(pezzi.errore) };
  if (nostra && chiave === "centrale_irraggiungibile")
    return { ...base, genere: "irraggiungibile", dettaglio: pulito(pezzi.errore) };
  /* Le altre centrali: il codice sbagliato lo dicono tutte con questa chiave
   * o con queste parole. */
  if (chiave === "invalid_code" || /\b(invalid|wrong|incorrect)\b.*\bcode\b/i.test(testo))
    return { ...base, genere: "codice" };
  return base;
}

/**
 * Lo stesso inserimento, escludendo le zone aperte: la chiamata, o `null` se
 * non si puo' (non e' una centrale nostra che lo sa fare, o non e' Fuori,
 * Casa o Notte). Il servizio e' quello dell'integrazione che ha detto di no.
 */
export function comandoCheEsclude({
  entita = "",
  servizio = "",
  codice = "",
  rifiuto = null,
} = {}) {
  const pannello = pulito(entita);
  const modo = MODO_DEL_SERVIZIO[pulito(servizio)];
  if (!rifiuto || rifiuto.genere !== "zone_aperte" || rifiuto.esclude !== true) return null;
  if (!NOSTRE.has(rifiuto.dominio)) return null;
  if (!modo || !/^alarm_control_panel\.[a-z0-9_]+$/i.test(pannello)) return null;
  const data = { entity_id: pannello, modo, escludi_aperte: true };
  if (pulito(codice)) data.code = pulito(codice);
  return { domain: rifiuto.dominio, service: SERVIZIO_CHE_ESCLUDE, data };
}
