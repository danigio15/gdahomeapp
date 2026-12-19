/* La plancia che si ricarica da sola quando l'add-on si aggiorna.
 *
 * Le regole stanno in `core/la-plancia-aggiornata.js`; qui si guarda lo
 * schermo e si ricarica.
 *
 * Quando si chiede al ponte: quando il filo torna (`gdahome:filo`, che l'app
 * manda appena il suo filo con la casa c'e' di nuovo — ed e' proprio quello
 * che succede quando l'add-on si aggiorna e riparte), quando la pagina torna in
 * vista, quando torna la rete, e una volta all'avvio. Nessun battito fisso: un
 * timer c'e' solo mentre una plancia nuova aspetta che lo schermo si liberi, e
 * muore appena si ricarica.
 *
 * Come si ricarica: se l'indirizzo della pagina porta l'impronta vecchia —
 * l'app, il browser — si va allo stesso indirizzo con l'impronta nuova, e la
 * chiave e i parametri restano quelli. Ricaricare l'indirizzo di prima
 * riaprirebbe la plancia vecchia: l'app ne tiene i file sul telefono. Dentro
 * il pannello di Home Assistant la pagina non ha un indirizzo suo, e si chiede
 * a chi la ospita di ricostruirla (`reloadDashboard`).
 */
import {
  CALMA_MS,
  DOMANDA_MS,
  RIGUARDA_MS,
  cosaFareDellAggiornamento,
  improntaDellIndirizzo,
  improntaDetta,
  indirizzoConLImpronta,
} from "../core/la-plancia-aggiornata.js";
import { bridgeRequest } from "./config-persistence-section.js";
import { EVENTO_DEL_FILO } from "./connection-recovery-section.js";
import { doc, reloadDashboard, root } from "./shared.js";

const KEY = "__DASHBOARDMODERN_LA_PLANCIA_SI_AGGIORNA__";
const state = (root[KEY] ||= {
  installed: false,
  timer: 0,
  ultimoTocco: 0,
  chiestoIl: 0,
  inVolo: false,
  nuova: "",
});

/* La domanda con cui l'app trova la plancia: risponde anche con l'impronta. */
export const LA_DOMANDA = "ponte/plancia";

/* Dove si ricorda l'ultimo tentativo, per la scheda e non per sempre: una
 * pagina ricaricata che si ritrova vecchia non deve riprovare a ogni giro. */
const IL_TENTATIVO = "dm_plancia_aggiornata_verso";

/* L'impronta di questa plancia, dall'indirizzo di questo stesso file. Dentro
 * il pannello di Home Assistant il documento e' `about:srcdoc`, ma i moduli
 * arrivano comunque dal loro indirizzo vero. */
export function improntaDiQui() {
  return improntaDellIndirizzo(import.meta.url);
}

/* ── cosa c'e' sullo schermo ─────────────────────────────────────────────── */

/* Le stesse finestre che fermano il ritorno alla Home: quelle del guscio si
 * aprono con `show`, quelle dei moduli si dichiarano dialoghi — compresa la
 * chiamata del citofono sul muro. */
const FINESTRE =
  '.modal-wrapper.show, .clima-popup-overlay.show, .srv-history-overlay.show, .popup-overlay.show, .overlay.show, .modal.show, dialog[open], [aria-modal="true"], [role="dialog"]';

function siVede(nodo) {
  if (!nodo || nodo.hidden) return false;
  if (typeof nodo.getClientRects === "function" && nodo.getClientRects().length === 0) return false;
  try {
    if (typeof nodo.checkVisibility === "function")
      return nodo.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const stile = root.getComputedStyle?.(nodo);
    return !stile || (stile.visibility !== "hidden" && stile.opacity !== "0");
  } catch (_errore) {
    return true;
  }
}

function finestraAperta() {
  if (doc?.fullscreenElement || doc?.webkitFullscreenElement) return true;
  try {
    return [...(doc?.querySelectorAll?.(FINESTRE) || [])].some(siVede);
  } catch (_errore) {
    return false;
  }
}

/* Il Config, in tutte le sue forme: la pagina della plancia, e quello del
 * pannello a muro aperto sopra (`gdahome-config` nell'ancora). */
function configAperto() {
  if (doc?.querySelector?.("#page-config.active")) return true;
  return /gdahome-config/.test(String(root.location?.hash || ""));
}

/* Qualcuno sta scrivendo: un campo col cursore dentro. */
function scrive() {
  const attivo = doc?.activeElement;
  if (!attivo || attivo === doc?.body) return false;
  return Boolean(attivo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(attivo.tagName || ""));
}

function leggiIlTentativo() {
  try {
    const grezzo = root.sessionStorage?.getItem?.(IL_TENTATIVO);
    const letto = grezzo ? JSON.parse(grezzo) : null;
    return letto && typeof letto.verso === "string" ? letto : null;
  } catch (_errore) {
    return null;
  }
}

function scriviIlTentativo(verso) {
  try {
    root.sessionStorage?.setItem?.(IL_TENTATIVO, JSON.stringify({ verso, il: Date.now() }));
  } catch (_errore) {}
}

function situazione() {
  return {
    qui: improntaDiQui(),
    la: state.nuova,
    ora: Date.now(),
    ultimoTocco: state.ultimoTocco,
    riposo: Boolean(doc?.documentElement?.classList?.contains?.("dm-muro-riposo")),
    config: configAperto(),
    finestra: finestraAperta(),
    scrive: scrive(),
    nascosta: doc?.visibilityState === "hidden",
    anteprima: Boolean(root.__DASHBOARDMODERN_ANTEPRIMA__),
    tentato: leggiIlTentativo(),
  };
}

/* ── la ricarica ─────────────────────────────────────────────────────────── */

function disarma() {
  if (state.timer) root.clearTimeout?.(state.timer);
  state.timer = 0;
}

/* Il timer c'e' solo mentre una plancia nuova aspetta: fra mezzo minuto, o
 * per quel che manca alla calma se manca meno. */
function arma(fra = RIGUARDA_MS) {
  disarma();
  state.timer = root.setTimeout?.(prova, Math.max(1000, fra)) || 0;
}

/** Va alla plancia nuova. Torna `true` se ci si e' mossi. */
export function vaiAllaNuova(qui = improntaDiQui(), nuova = state.nuova) {
  if (!qui || !nuova || qui === nuova) return false;
  scriviIlTentativo(nuova);
  const dove = indirizzoConLImpronta(root.location?.href, qui, nuova);
  if (dove) {
    try {
      root.location.replace(dove);
      return true;
    } catch (_errore) {}
  }
  return reloadDashboard();
}

/** Guarda se e' il momento, e se lo e' ricarica. */
export function prova() {
  state.timer = 0;
  const ora = situazione();
  const cosa = cosaFareDellAggiornamento(ora);
  if (cosa === "ricarica") return vaiAllaNuova(ora.qui, ora.la);
  if (cosa === "aspetta") {
    /* Nascosta, la si riguarda quando torna in vista: niente timer. */
    if (ora.nascosta) return false;
    const manca = CALMA_MS - (ora.ora - ora.ultimoTocco);
    arma(manca > 0 && !ora.riposo ? Math.min(RIGUARDA_MS, manca + 250) : RIGUARDA_MS);
    return false;
  }
  disarma();
  return false;
}

/** Chiede al ponte quale plancia ha adesso. */
export async function chiediAlPonte({ forza = false } = {}) {
  const qui = improntaDiQui();
  if (!qui || state.inVolo) return false;
  const ora = Date.now();
  if (!forza && ora - state.chiestoIl < DOMANDA_MS) {
    if (state.nuova) prova();
    return false;
  }
  state.chiestoIl = ora;
  state.inVolo = true;
  try {
    /* Senza dire quale plancia: i file, e quindi l'impronta, sono gli stessi
     * per tutte, e cosi' non si inciampa nei permessi di una in particolare. */
    const detto = await bridgeRequest(LA_DOMANDA, {}, { rimanda: true });
    const la = improntaDetta(detto);
    if (!la) return false;
    state.nuova = la === qui ? "" : la;
    if (!state.nuova) {
      disarma();
      return false;
    }
    prova();
    return true;
  } catch (_errore) {
    /* Un ponte che non risponde, o non conosce la domanda (la plancia dentro
     * l'integrazione di Home Assistant): non si sa, e non si fa niente. */
    return false;
  } finally {
    state.inVolo = false;
  }
}

function toccato() {
  state.ultimoTocco = Date.now();
}

export function installLaPlanciaSiAggiorna() {
  if (state.installed || !doc) return state.installed;
  /* Fuori dal ponte non c'e' nessuno a cui chiedere, e senza impronta
   * nell'indirizzo non si sa nemmeno da quale versione si parte. */
  if (!improntaDiQui()) return false;
  state.installed = true;
  state.ultimoTocco = Date.now();
  /* Solo i tocchi e i tasti: lo scorrimento da solo no, una pagina che scorre
   * da se' terrebbe la plancia «in uso» per sempre. */
  for (const evento of ["pointerdown", "keydown", "touchstart"])
    doc.addEventListener(evento, toccato, { capture: true, passive: true });
  root.addEventListener?.(EVENTO_DEL_FILO, () => chiediAlPonte({ forza: true }));
  root.addEventListener?.("message", (event) => {
    if (event?.data?.gdahome === "filo") chiediAlPonte({ forza: true });
  });
  root.addEventListener?.("online", () => chiediAlPonte());
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "visible") chiediAlPonte();
  });
  /* E una volta all'avvio, quando la pagina e' gia' in piedi: una plancia
   * ricordata dall'app puo' partire vecchia prima ancora del filo. */
  root.setTimeout?.(() => chiediAlPonte({ forza: true }), 5000);
  return true;
}
