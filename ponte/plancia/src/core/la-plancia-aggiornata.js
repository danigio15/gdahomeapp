/* La plancia che si rimette in pari con l'add-on, da sola.
 *
 * «Prepara la ricarica automatica del pannello.» Il tablet a muro resta acceso
 * giorni interi, e nessuno lo chiude: l'add-on si aggiorna, il ponte riparte,
 * il filo cade e torna — e sullo schermo resta la plancia di prima, con le
 * correzioni di ieri. Chi guarda vede «non ha cambiato», e ha ragione.
 *
 * La plancia sa quale versione sta facendo girare: e' scritta nel suo
 * indirizzo, `/dashboardmodern_static/<impronta>/…`, e l'impronta cambia a ogni
 * aggiornamento (`ponte/src/plancia.js`). Il ponte sa quale versione ha adesso:
 * lo dice a chi gli chiede `ponte/plancia`, la stessa domanda con cui l'app
 * trova la pagina. Se le due impronte non sono la stessa, la plancia a schermo
 * e' vecchia.
 *
 * Ricaricare pero' e' una cosa che si fa **quando nessuno la sta usando**:
 * mai sotto il dito di chi accende una luce, mai con il Config aperto a meta',
 * mai con una telecamera o il citofono a tutto schermo. Il pannello a riposo e'
 * il momento giusto; fuori dal muro, qualche minuto senza un tocco.
 *
 * Qui non c'e' DOM: solo le regole. Chi guarda lo schermo e chi ricarica sta
 * in `sections/la-plancia-si-aggiorna-section.js`. */

/** Quanto deve restare intatto lo schermo prima di ricaricare. */
export const CALMA_MS = 2 * 60_000;

/** Ogni quanto si riguarda, mentre una plancia nuova aspetta il momento. */
export const RIGUARDA_MS = 30_000;

/** Fra una domanda al ponte e l'altra, almeno questo: il filo che torna, la
 * pagina che torna in vista e la rete che torna arrivano spesso insieme. */
export const DOMANDA_MS = 20_000;

/** Quanto vale un tentativo andato a vuoto. Una pagina ricaricata che si
 * ritrova con la stessa impronta vecchia — chi la ospita non sa ancora della
 * nuova — non riprova a ogni giro: ricaricherebbe all'infinito. */
export const TENTATIVO_MS = 60 * 60_000;

/* Un'impronta e' fatta di cifre e lettere: `www` (le foto caricate) non e'
 * un'impronta, e una cartella senza impronta non dice nessuna versione. */
const UN_IMPRONTA = /^[0-9a-f]{8,64}$/i;

/** L'impronta della plancia che sta girando, dall'indirizzo di un suo file;
 * stringa vuota se l'indirizzo non ne porta una. */
export function improntaDellIndirizzo(indirizzo) {
  const m = /\/dashboardmodern_static\/([^/?#]+)\/(?:legacy|src|pacco)\//.exec(
    String(indirizzo || ""),
  );
  return m && UN_IMPRONTA.test(m[1]) ? m[1].toLowerCase() : "";
}

/** L'impronta detta dal ponte, ripulita: vuota se non e' un'impronta. */
export function improntaDetta(risposta) {
  const impronta = typeof risposta?.impronta === "string" ? risposta.impronta.trim() : "";
  return UN_IMPRONTA.test(impronta) ? impronta.toLowerCase() : "";
}

/** Lo stesso indirizzo con l'impronta nuova al posto della vecchia: la pagina,
 * la sua chiave e i suoi parametri restano quelli. `null` se l'indirizzo non
 * porta la vecchia, e allora la plancia sta dentro qualcuno che la ricostruisce
 * (il pannello di Home Assistant, `legacy/host.js`). */
export function indirizzoConLImpronta(indirizzo, vecchia, nuova) {
  const testo = String(indirizzo || "");
  if (!vecchia || !nuova || vecchia === nuova) return null;
  if (!UN_IMPRONTA.test(vecchia) || !UN_IMPRONTA.test(nuova)) return null;
  const cerca = `/dashboardmodern_static/${vecchia}/`;
  const dove = testo.toLowerCase().indexOf(cerca.toLowerCase());
  if (dove < 0) return null;
  return `${testo.slice(0, dove)}/dashboardmodern_static/${nuova}/${testo.slice(dove + cerca.length)}`;
}

/** Se la plancia a schermo e' vecchia: le due impronte ci sono e non sono la
 * stessa. Senza una delle due non si sa, e non si fa niente. */
export function eVecchia(qui, la) {
  return Boolean(qui && la && qui !== la);
}

/**
 * Cosa si fa adesso, con una plancia nuova che c'e':
 * - «niente»: non c'e' niente di nuovo, o un tentativo verso questa stessa
 *   impronta e' gia' andato a vuoto da poco, o e' l'anteprima del Config;
 * - «aspetta»: c'e', ma qualcuno sta usando la plancia — si riguarda fra poco;
 * - «ricarica»: c'e', e lo schermo e' libero.
 */
export function cosaFareDellAggiornamento({
  qui = "",
  la = "",
  ora = 0,
  ultimoTocco = 0,
  riposo = false,
  config = false,
  finestra = false,
  scrive = false,
  nascosta = false,
  anteprima = false,
  tentato = null,
} = {}) {
  if (!eVecchia(qui, la) || anteprima) return "niente";
  if (tentato && tentato.verso === la && Number(ora) - Number(tentato.il) < TENTATIVO_MS)
    return "niente";
  /* Una pagina che non si vede si ricarica quando torna davanti: e' li' che
   * la si guarda di nuovo, e un WebView in secondo piano lavora a rilento. */
  if (nascosta) return "aspetta";
  if (config || finestra || scrive) return "aspetta";
  if (riposo) return "ricarica";
  return Number(ora) - Number(ultimoTocco) >= CALMA_MS ? "ricarica" : "aspetta";
}
