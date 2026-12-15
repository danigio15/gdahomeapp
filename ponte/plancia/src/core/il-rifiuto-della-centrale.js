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
 * E' puro: niente pagina, niente presa.
 */

const pulito = (v) => String(v ?? "").trim();

export const DOMINIO_TECNOALARM = "tecnoalarm";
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
 * Torna `{ genere, zone, programma, dettaglio, testo, tecnoalarm }`:
 *  - `zone_aperte`: quali (`zone`), di che programma;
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
  const base = { genere: "altro", zone: "", programma: "", dettaglio: "", testo, tecnoalarm };
  /* Nessuna risposta: il tempo e' scaduto, o la presa e' caduta nel mentre. */
  if (!codice && !chiave && /^(timeout|socket|msgId)$/.test(testo))
    return { ...base, genere: "muta", testo: "" };
  if (chiave === "service_not_found" || codice === "not_found")
    return { ...base, genere: "riavvio" };
  if (tecnoalarm && chiave === "zone_aperte")
    return {
      ...base,
      genere: "zone_aperte",
      zone: pulito(pezzi.zone),
      programma: pulito(pezzi.programma),
    };
  if (tecnoalarm && chiave === "codice_sbagliato") return { ...base, genere: "codice" };
  if (tecnoalarm && chiave === "comando_rifiutato")
    return { ...base, genere: "rifiutato", dettaglio: pulito(pezzi.errore) };
  if (tecnoalarm && chiave === "centrale_irraggiungibile")
    return { ...base, genere: "irraggiungibile", dettaglio: pulito(pezzi.errore) };
  /* Le altre centrali: il codice sbagliato lo dicono tutte con questa chiave
   * o con queste parole. */
  if (chiave === "invalid_code" || /\b(invalid|wrong|incorrect)\b.*\bcode\b/i.test(testo))
    return { ...base, genere: "codice" };
  return base;
}

/**
 * Lo stesso inserimento, escludendo le zone aperte: la chiamata, o `null` se
 * non si puo' (non e' una Tecnoalarm, o non e' Fuori, Casa o Notte).
 */
export function comandoCheEsclude({
  entita = "",
  servizio = "",
  codice = "",
  rifiuto = null,
} = {}) {
  const pannello = pulito(entita);
  const modo = MODO_DEL_SERVIZIO[pulito(servizio)];
  if (!rifiuto || rifiuto.genere !== "zone_aperte" || rifiuto.tecnoalarm !== true) return null;
  if (!modo || !/^alarm_control_panel\.[a-z0-9_]+$/i.test(pannello)) return null;
  const data = { entity_id: pannello, modo, escludi_aperte: true };
  if (pulito(codice)) data.code = pulito(codice);
  return { domain: DOMINIO_TECNOALARM, service: SERVIZIO_CHE_ESCLUDE, data };
}
