/* La plancia che torna alla Home da sola (#654).
 *
 * «Potrebbe essere un'idea di comodità impostare un timer selezionabile: se
 *  uno è in una sezione e magari non torna in Home, la plancia lo fa in
 *  automatico dopo un tot di tempo.»
 *
 * È la scelta di un vetro appeso: sul tablet in corridoio qualcuno apre le
 * Luci, spegne quello che deve e se ne va, e chi passa dopo trova le Luci
 * invece della Home. Sul telefono di solito non la si vuole. Per questo è una
 * tendina, nasce su «Mai», e resta su QUESTO apparecchio come l'intestazione
 * fissa e il chiosco — sono la stessa famiglia di scelte e stanno una sotto
 * l'altra nelle ⚙️ Impostazioni.
 *
 * Quando NON torna, anche a tempo scaduto:
 * - mentre è aperto il Config: lì si sta scrivendo, e perdere la pagina a
 *   metà di una configurazione è peggio di non tornare;
 * - mentre è aperta una finestra (una telecamera, il tastierino, un dialogo)
 *   o qualcosa a tutto schermo: chi guarda una telecamera non tocca;
 * - sul pannello a muro, che ha il suo riposo e la sua «prima pagina»;
 * - dentro l'anteprima del Config, che è una plancia in cornice.
 * Finita la ragione — la finestra si chiude da sola — torna al giro dopo.
 *
 * Costa niente a chi non la usa e quasi niente a chi la usa: un tocco scrive
 * un orario e basta; c'è un solo timer, alla scadenza, che se nel frattempo
 * si è toccato si riarma per il resto.
 */
import { homeSpenta, primaVoceVisibile } from "./home-spenta-section.js";
import {
  MURO_ACCESO,
  NOTA_DI_SCHEDA,
  ORDINE_IMPOSTAZIONI,
  clean,
  doc,
  dopoIGenerali,
  esc,
  inserisciInOrdine,
  installStyle,
  onEditorRedraw,
  root,
  senzaCadere,
  t,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_TORNA_ALLA_HOME__";
const state = (root[KEY] ||= { installed: false, timer: 0, ultimo: 0, minuti: 0 });

const SCHEDA = "visib";
const BLOCCO = "dm-torna-home";

/* Resta su questo vetro, come l'intestazione fissa: non viaggia. */
export const CASELLA = "dm_torna_alla_home";

/** Dopo quanti minuti senza toccare: zero vuol dire mai, ed è la scelta di serie. */
export const SCELTE = Object.freeze([0, 1, 2, 5, 10, 15, 30]);

/* Ogni quanto si riguarda quando il tempo è passato ma c'è una ragione per
 * non tornare (una finestra aperta, il Config). */
export const RIGUARDA_MS = 30_000;

/** Il valore della casella, ripulito: solo una delle scelte, altrimenti mai. */
export function minutiValidi(valore) {
  const numero = Number(clean(valore));
  return SCELTE.includes(numero) ? numero : 0;
}

/** Quanti minuti si sono scelti su questo apparecchio. */
export function minutiScelti(magazzino = root.localStorage) {
  try {
    return minutiValidi(magazzino?.getItem?.(CASELLA));
  } catch (_errore) {
    return 0;
  }
}

/** Quanto manca alla scadenza, in millisecondi: zero se è già passata,
 * infinito se la scelta è «Mai». */
export function quantoManca({ ora = 0, ultimo = 0, minuti = 0 } = {}) {
  const scelti = minutiValidi(minuti);
  if (!scelti) return Number.POSITIVE_INFINITY;
  const resto = Number(ultimo) + scelti * 60_000 - Number(ora);
  return Number.isFinite(resto) ? Math.max(0, resto) : 0;
}

/**
 * Cosa si fa adesso: «torna», «aspetta» (il tempo non è passato: si riarma per
 * il resto), «riguarda» (è passato ma c'è una ragione per non tornare, che può
 * finire da sola) o «niente» (spento, o non c'è dove tornare: ci penserà il
 * prossimo tocco).
 */
export function cosaFare({
  minuti = 0,
  ora = 0,
  ultimo = 0,
  pagina = "",
  destinazione = "",
  config = false,
  finestra = false,
  muro = false,
  nascosta = false,
  anteprima = false,
} = {}) {
  if (!minutiValidi(minuti) || muro || anteprima) return "niente";
  if (quantoManca({ ora, ultimo, minuti }) > 0) return "aspetta";
  /* Una plancia che non si vede non la guarda nessuno: torna quando torna in
   * vista, non mentre sta in secondo piano. */
  if (nascosta) return "niente";
  if (!destinazione || pagina === destinazione) return "niente";
  if (config || finestra) return "riguarda";
  return "torna";
}

/* ── cosa c'è sullo schermo ─────────────────────────────────────────────── */

function paginaAttiva() {
  const attiva = doc?.querySelector?.(".page.active");
  return attiva?.id?.startsWith("page-") ? attiva.id.slice(5) : "";
}

/* Dove si torna: la Home, o — a Home spenta — la prima voce della barra, che
 * è la pagina da cui la plancia parte (`home-spenta-section.js`). */
function laDestinazione() {
  if (!homeSpenta()) return doc?.querySelector?.('.tab[data-tab="home"]') || null;
  return primaVoceVisibile(doc?.querySelectorAll?.(".tab[data-tab]") || []);
}

/* Le finestre del guscio si aprono con `show`; quelle dei moduli si
 * dichiarano dialoghi. Conta solo quello che si vede davvero: il guscio tiene
 * nel documento finestre chiuse, nascoste dal CSS. */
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

function adesso() {
  return Date.now();
}

function situazione() {
  const voce = laDestinazione();
  return {
    minuti: state.minuti,
    ora: adesso(),
    ultimo: state.ultimo,
    pagina: paginaAttiva(),
    destinazione: clean(voce?.dataset?.tab),
    config: paginaAttiva() === "config",
    finestra: finestraAperta(),
    muro: Boolean(doc?.documentElement?.classList?.contains?.(MURO_ACCESO)),
    nascosta: doc?.visibilityState === "hidden",
    anteprima: Boolean(root.__DASHBOARDMODERN_ANTEPRIMA__),
  };
}

/* ── il timer ───────────────────────────────────────────────────────────── */

function disarma() {
  if (state.timer) root.clearTimeout?.(state.timer);
  state.timer = 0;
}

function arma(fra) {
  disarma();
  if (!state.minuti) return;
  const attesa = Number.isFinite(fra) ? fra : quantoManca({ ora: adesso(), ultimo: state.ultimo, minuti: state.minuti });
  if (!Number.isFinite(attesa)) return;
  state.timer = root.setTimeout?.(scade, Math.max(250, attesa)) || 0;
}

function torna() {
  const voce = laDestinazione();
  if (!voce) return false;
  voce.click();
  try {
    root.scrollTo?.({ top: 0, behavior: "instant" });
  } catch (_errore) {}
  return true;
}

function scade() {
  state.timer = 0;
  const cosa = cosaFare(situazione());
  if (cosa === "aspetta") arma();
  else if (cosa === "riguarda") arma(RIGUARDA_MS);
  else if (cosa === "torna") torna();
  /* «niente»: il timer resta spento, e lo riaccende il prossimo tocco. */
  return cosa;
}

/* Un tocco scrive l'orario e basta. Il timer si riaccende solo se era spento
 * — dopo un ritorno, o quando si era già sulla Home. */
function toccato() {
  state.ultimo = adesso();
  if (!state.timer && state.minuti) arma();
}

function rileggi() {
  state.minuti = minutiScelti();
  state.ultimo = adesso();
  arma();
}

/** Scrive la scelta su questo apparecchio e riparte da adesso. */
export function setTornaAllaHome(minuti) {
  const scelti = minutiValidi(minuti);
  try {
    root.localStorage?.setItem?.(CASELLA, String(scelti));
  } catch (_errore) {}
  rileggi();
  return scelti;
}

/* ── il comando nelle Impostazioni ──────────────────────────────────────── */

function schedaAttiva() {
  return clean(doc?.querySelector?.(".ed-tab.active")?.dataset?.tab);
}

function etichettaDellaScelta(minuti) {
  if (!minuti) return t("Mai", "Never");
  if (minuti === 1) return t("Dopo 1 minuto", "After 1 minute");
  return t(`Dopo ${minuti} minuti`, `After ${minuti} minutes`);
}

/* Fatto come gli altri blocchi di questa scheda: etichetta, nota, comando. */
function corpoMarkup() {
  const scelti = minutiScelti();
  const titolo = t("Torna alla Home da sola", "Go back to Home on its own");
  const opzioni = SCELTE.map(
    (minuti) =>
      `<option value="${minuti}"${minuti === scelti ? " selected" : ""}>${esc(etichettaDellaScelta(minuti))}</option>`,
  ).join("");
  return `<div class="ed-slot dm-torna" id="${BLOCCO}">
    <div class="ed-slot-lbl">🏠 ${esc(titolo)}</div>
    <div class="dm-torna-nota">${esc(
      t(
        "Se resti su una pagina senza toccare lo schermo, la plancia torna alla Home. Non succede mentre è aperto il Config o una finestra, per esempio una telecamera. Vale solo su questo apparecchio.",
        "If you stay on a page without touching the screen, the dashboard goes back to Home. It does not happen while the Config or a window, a camera for example, is open. This device only.",
      ),
    )}</div>
    <select class="ed-input" aria-label="${esc(titolo)}" data-dm-torna-scelta>${opzioni}</select>
  </div>`;
}

export function ensureTornaAllaHome() {
  if (!doc || schedaAttiva() !== SCHEDA) return false;
  const corpo = doc.getElementById("ed-body");
  if (!corpo) return false;
  const gia = doc.getElementById(BLOCCO);
  if (gia) {
    /* Ridisegnata la scheda, la scelta può essere cambiata da un'altra
     * finestra: si riscrive solo se dice altro. */
    const tendina = gia.querySelector("[data-dm-torna-scelta]");
    if (tendina && minutiValidi(tendina.value) !== minutiScelti()) tendina.value = String(minutiScelti());
    return true;
  }
  const foglio = doc.createElement("div");
  foglio.innerHTML = corpoMarkup();
  const riga = foglio.firstElementChild;
  if (!riga) return false;
  inserisciInOrdine(corpo, riga, ORDINE_IMPOSTAZIONI.tornaAllaHome, dopoIGenerali);
  return true;
}

function onChange(evento) {
  const tendina = evento.target?.closest?.("[data-dm-torna-scelta]");
  if (!tendina) return;
  setTornaAllaHome(tendina.value);
}

function installStili() {
  installStyle(
    "dm-torna-alla-home-style",
    `
    #${BLOCCO}{margin-bottom:16px}
    #${BLOCCO} .dm-torna-nota{margin:2px 0 8px;${NOTA_DI_SCHEDA}}
    `,
  );
}

/* Quello che dice che c'è qualcuno. Lo scorrimento no: una pagina può
 * scorrere da sola (un elenco che avanza, un radar) e terrebbe sveglia la
 * plancia per sempre; il dito che scorre passa comunque da `touchmove`. */
const TOCCHI = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "touchmove"];

export function installTornaAllaHome() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStili();
  for (const evento of TOCCHI) doc.addEventListener(evento, toccato, { capture: true, passive: true });
  doc.addEventListener("change", onChange);
  /* Tornata in vista dopo il tempo scelto: torna subito, senza aspettare
   * che qualcuno tocchi. */
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState !== "hidden" && state.minuti) scade();
  });
  root.addEventListener?.("storage", (evento) => {
    if (evento.key === CASELLA || evento.key === null) rileggi();
  });
  onEditorRedraw("__dmTornaAllaHome", () => root.queueMicrotask?.(ensureTornaAllaHome));
  rileggi();
  ensureTornaAllaHome();
  return true;
}

senzaCadere(installTornaAllaHome);
