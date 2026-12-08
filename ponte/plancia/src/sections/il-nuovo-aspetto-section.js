/* Il nuovo aspetto 2.0, «Colori di casa»: la proposta da vedere prima.
 *
 * «Non mi piace che hai tolto il colore alle pagine delle sezioni.» e poi
 * «Devi proporre un restyling totale ma voglio vedere prima tutto.» Il colore
 * delle sezioni e' la cosa piu' riuscita della plancia: qui diventa il
 * protagonista invece di sparire.
 *
 *  · la testata di ogni pagina e' piena del colore della sua sezione, col
 *    titolo bianco e il disegno della sezione (gli oggetti di
 *    `core/oggetti-widget.js`, gli stessi della barra) in un riquadro bianco;
 *  · la pagina prende un velo del suo colore, e cosi' la linguetta scelta
 *    della barra e i pulsanti scelti dentro la pagina;
 *  · niente piu' macchie sfocate sul fondo ne' aloni attorno alle tessere: le
 *    tessere di Home prendono un velo del colore della loro sezione;
 *  · le emoji rimaste (il flusso dell'Energia, i suoi pulsanti) diventano gli
 *    oggetti, o se ne vanno;
 *  · e i difetti visti nei render: la luce spenta col pallino arancione, il
 *    tasto della voce sopra l'ultima linguetta, i caratteri misti del Clima.
 *
 * Di serie e' spento: si accende con la chiave `cd_aspetto` di questo schermo
 * («colori») o con l'evento `dashboardmodern:aspetto`, e senza la plancia
 * resta com'e' per tutti. Tocca solo l'aspetto: nessun comando cambia. */
import { oggettoWidget } from "../core/oggetti-widget.js";
import { doc, installStyle, root } from "./shared.js";

export const CHIAVE_DELL_ASPETTO = "cd_aspetto";
export const ASPETTI = Object.freeze(["colori"]);
const STYLE_ID = "dm-nuovo-aspetto-style";
const KEY = "__DASHBOARDMODERN_NUOVO_ASPETTO__";
const state = (root[KEY] ||= { installed: false, aspetto: "", giro: 0, dopo: 0 });

/* Il verde della casa: Home non ha testata, e il suo colore e' quello del
 * titolo «Smart Home». */
export const COLORE_DI_CASA = "22,163,74";

/** L'aspetto da usare: «colori», oppure niente (la plancia di oggi). */
export function aspettoValido(valore) {
  const v = String(valore ?? "")
    .trim()
    .toLowerCase();
  return ASPETTI.includes(v) ? v : "";
}

/* Il disegno di ogni pagina, fra gli oggetti delle tessere. */
export const OGGETTO_DELLA_PAGINA = Object.freeze({
  "page-luci": "luci",
  "page-clima": "clima",
  "page-energy": "energia",
  "page-temp": "temperatura",
  "page-tapparelle": "tapparelle",
  "page-stanze": "stanze",
  "page-config": "impostazioni",
  "page-security": "sicurezza",
  "page-ev": "ev",
  "page-boiler": "scaldabagno",
  "page-piscina": "piscina",
  "page-irrigazione": "irrigazione",
  "page-appliances-main": "elettrodomestici",
  "page-rifiuti": "rifiuti",
  "page-citofono": "citofono",
  "page-ups": "ups",
  "page-batterie": "batterie",
  "page-calendario": "agenda",
  "page-prese": "prese",
  "page-robot": "robot",
  "page-varchi": "varchi",
  "page-presenza": "presenza",
  "page-stampanti": "stampanti",
  "page-piante": "piante",
  "page-allerte": "allerte",
  "page-server": "minipc",
  "page-animali": "animale",
  "page-gdanav": "gdanav",
});

/* I nodi del flusso dell'Energia e il loro oggetto, al posto dell'emoji. */
export const OGGETTO_DEL_NODO = Object.freeze([
  ["n-solar", "solare"],
  ["n-grid", "energia"],
  ["n-battery", "batterie"],
  ["n-home", "home"],
  ["n-boiler", "scaldabagno"],
  ["n-wb", "ev"],
  ["n-clima", "clima"],
  ["n-lav", "elettrodomestici"],
  ["n-cuc", "cottura"],
]);

/** L'oggetto di un nodo del flusso, dal suo id (anche `n-solar-day`). */
export function oggettoDelNodo(id) {
  const chiave = String(id || "");
  const voce = OGGETTO_DEL_NODO.find(([n]) => chiave === n || chiave.startsWith(`${n}-`));
  return voce ? voce[1] : "";
}

/* Un'emoji in testa a una scritta, col suo spazio. */
const EMOJI_IN_TESTA = /^\s*(\p{Extended_Pictographic}️?(‍\p{Extended_Pictographic}️?)*)\s*/u;

/** La scritta senza l'emoji davanti, e l'emoji tolta. */
export function senzaEmojiInTesta(testo) {
  const s = String(testo ?? "");
  const m = s.match(EMOJI_IN_TESTA);
  return m ? { emoji: m[1], resto: s.slice(m[0].length) } : { emoji: "", resto: s };
}

/* I pulsanti che portavano un'emoji davanti alla scritta. */
const PULSANTI_CON_EMOJI = ".sub-tab-btn, .dm-lucip-bulk button, .dm-cl-bulk button";

const A = 'html[data-dm-aspetto="colori"]';
const SCURO = '[data-theme="dark"]';
const SEZ = "var(--dm-sez,22,163,74)";

export const CSS = `
/* ── il fondo: un velo del colore della sezione, niente macchie ── */
${A} body,${A} .animated-mesh-bg{
  background:var(--bg-sculpted) !important;
  background:color-mix(in srgb,rgb(${SEZ}) 6%,var(--bg-sculpted)) !important;
}
${A}${SCURO} body,${A}${SCURO} .animated-mesh-bg{
  background:color-mix(in srgb,rgb(${SEZ}) 4%,var(--bg-sculpted)) !important;
}
${A} .animated-mesh-bg::before,${A} .animated-mesh-bg::after{display:none !important}

/* ── la testata: piena del colore della sezione ── */
${A} body .dm-page-mast{
  background:linear-gradient(165deg,rgba(255,255,255,.12),rgba(0,0,0,.14)),rgb(var(--dm-mast-a,${SEZ})) !important;
  border:0 !important;padding-right:clamp(110px,16vw,190px) !important;min-height:150px;
  box-shadow:0 1px 2px rgba(15,23,42,.10),0 18px 36px -20px rgba(var(--dm-mast-a,${SEZ}),.85) !important;
}
${A}${SCURO} body .dm-page-mast{
  background:linear-gradient(165deg,rgba(255,255,255,.05),rgba(0,0,0,.34)),rgb(var(--dm-mast-a,${SEZ})) !important;
  box-shadow:0 18px 36px -22px rgba(0,0,0,.8) !important;
}
${A} body .dm-page-mast::after{display:none !important}
${A} body .dm-page-mast .dm-page-mast-title{
  color:#fff !important;-webkit-text-fill-color:#fff !important;background:none !important;
  font-size:clamp(28px,4.2vw,46px) !important;letter-spacing:1.5px !important;
  text-shadow:0 1px 0 rgba(0,0,0,.12) !important;
}
${A} body .dm-page-mast .dm-page-mast-sub{color:rgba(255,255,255,.88) !important}
${A} body .dm-page-mast .dm-mast-back{
  background:rgba(255,255,255,.2) !important;border-color:rgba(255,255,255,.38) !important;
  color:#fff !important;box-shadow:none !important;
}
${A} body .dm-page-mast .dm-mast-back *{color:#fff !important}
${A} .dm-asp-ogg{
  position:absolute;right:clamp(18px,3vw,34px);top:50%;transform:translateY(-50%) rotate(-4deg);
  width:clamp(76px,9vw,112px);height:clamp(76px,9vw,112px);border-radius:30%;
  display:grid;place-items:center;background:rgba(255,255,255,.94);
  box-shadow:0 1px 0 rgba(255,255,255,.6) inset,0 12px 26px -10px rgba(0,0,0,.45);pointer-events:none;
}
${A}${SCURO} .dm-asp-ogg{background:rgba(255,255,255,.9)}
${A} .dm-asp-ogg > svg{width:68%;height:68%;display:block}

/* ── Home: la testata verde, come le altre pagine nel loro colore ── */
${A} body header:has(.brand-text){
  background:linear-gradient(165deg,rgba(255,255,255,.12),rgba(0,0,0,.16)),rgb(${SEZ}) !important;
  border:0 !important;box-shadow:0 1px 2px rgba(15,23,42,.10),0 18px 36px -20px rgba(${SEZ},.85) !important;
}
${A}${SCURO} body header:has(.brand-text){
  background:linear-gradient(165deg,rgba(255,255,255,.05),rgba(0,0,0,.34)),rgb(${SEZ}) !important;
  box-shadow:0 18px 36px -22px rgba(0,0,0,.8) !important;
}
${A} body header:has(.brand-text) .brand-text h1{
  color:#fff !important;-webkit-text-fill-color:#fff !important;background:none !important;
}
${A} body header:has(.brand-text) .brand-text p,${A} body header:has(.brand-text) .dm-orologio-giorno{color:rgba(255,255,255,.86) !important}
${A} body header:has(.brand-text) .dm-orologio-ora{color:#fff !important;-webkit-text-fill-color:#fff !important}
${A} body header:has(.brand-text) .dm-testata-riga{
  background:rgba(255,255,255,.14) !important;border-color:rgba(255,255,255,.26) !important;box-shadow:none !important;
}
${A} body header:has(.brand-text) :is(.ha-menu-btn,.dm-editor-entry,.status-pill){
  background:rgba(255,255,255,.2) !important;border-color:rgba(255,255,255,.34) !important;
  color:#fff !important;box-shadow:none !important;
}

/* ── le schede: lo stesso taglio dappertutto, il bordo del colore di casa ── */
${A} :is(.dm-lucip-card,.dm-cl-card,.flow-stage,.dm-lucip-kpi,.dm-lucip-bulk,.dm-cl-kpi,.dm-cl-bulk){
  border-radius:20px !important;
  border-color:rgba(${SEZ},.22) !important;
}
${A} :is(.dm-cl-kpi,.dm-cl-bulk,.dm-lucip-kpi,.dm-lucip-bulk){box-shadow:0 1px 2px rgba(15,23,42,.06) !important}

/* ── i pulsanti scelti dentro la pagina: pieni del colore della sezione ── */
${A} .sub-tab-btn.active{
  background:rgb(${SEZ}) !important;color:#fff !important;border-color:transparent !important;
  box-shadow:0 8px 18px -10px rgba(${SEZ},.9) !important;
}
${A} .sub-tab-btn{border-radius:999px !important}
${A} .dm-asp-emoji{display:none !important}

/* ── la barra in basso: la linguetta scelta nel colore della sua sezione ── */
${A} nav.tabs .tab.active{
  background:rgba(${SEZ},.15) !important;box-shadow:inset 0 0 0 1px rgba(${SEZ},.3) !important;
}
${A} nav.tabs .tab.active .text{color:rgb(${SEZ}) !important;-webkit-text-fill-color:currentColor !important}
${A}:not(${SCURO}) nav.tabs .tab.active .text{color:color-mix(in srgb,rgb(${SEZ}) 78%,#000) !important}
${A}${SCURO} nav.tabs .tab.active{background:rgba(${SEZ},.24) !important}
${A}${SCURO} nav.tabs .tab.active .text{color:color-mix(in srgb,rgb(${SEZ}) 55%,#fff) !important}

/* ── Home: le tessere col velo della loro sezione, senza alone ── */
${A} :is(#dm-widgets,#dm-widget-popup,#dm-casa-popup,#dm-qa-popup) .dm-tile-alone{display:none !important}
${A} :is(#dm-widgets,#dm-widget-popup,#dm-casa-popup,#dm-qa-popup) .dm-tile{
  background:linear-gradient(160deg,color-mix(in srgb,var(--dm-widget-accent) 13%,var(--card-bg)),var(--card-bg) 70%) !important;
  border:1px solid color-mix(in srgb,var(--dm-widget-accent) 28%,transparent) !important;
  box-shadow:0 1px 2px rgba(15,23,42,.06),0 10px 24px -16px color-mix(in srgb,var(--dm-widget-accent) 70%,transparent) !important;
}
${A} :is(#dm-widgets,#dm-widget-popup,#dm-casa-popup,#dm-qa-popup) .dm-tile-chip{
  background:color-mix(in srgb,var(--dm-widget-accent) 16%,var(--card-bg)) !important;
  border-color:color-mix(in srgb,var(--dm-widget-accent) 30%,transparent) !important;box-shadow:none !important;
}
${A} :is(#dm-widgets,#dm-widget-popup,#dm-casa-popup,#dm-qa-popup) .dm-tile-label{
  color:color-mix(in srgb,var(--dm-widget-accent) 72%,var(--text)) !important;
}

/* ── l'Energia: gli oggetti al posto delle emoji ── */
${A} .node-icon.dm-asp-nodo{display:flex;justify-content:center;font-size:0 !important}
${A} .node-icon.dm-asp-nodo > svg{width:30px;height:30px}

/* ── i difetti ── */
/* La luce spenta non ha il pallino arancione: a colpo d'occhio sembrava accesa. */
${A} .dm-lucip-card:not(.is-on){--dm-light-segno:#94a3b8}
/* Il Clima con un carattere solo per i suoi pulsanti. */
${A} .dm-cl-card :is(.dm-cl-timer,.dm-cl-modes button,.dm-cl-pills button,.dm-cl-foot button){
  font-family:'Inter',system-ui,sans-serif !important;font-size:12px !important;font-weight:800 !important;
  letter-spacing:.08em !important;text-transform:uppercase !important;
}
/* Il tasto della voce sta in fondo alla barra: la barra gli lascia il posto. */
@media (max-width:760px){
  ${A} body.dm-assist-galleggia nav.tabs .dm-nav-scroll{padding-right:64px !important}
}
@media (max-width:560px){
  ${A} body .dm-page-mast{min-height:124px;padding-right:104px !important}
}
`;

/* ── il comportamento ────────────────────────────────────────────────────── */

function coloreDellaPaginaAttiva() {
  const pagina = doc?.querySelector?.(".page.active");
  const testata = pagina?.querySelector?.(".dm-page-mast");
  const tinta = testata ? String(testata.style.getPropertyValue("--dm-mast-a") || "").trim() : "";
  return /^\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}$/.test(tinta) ? tinta : COLORE_DI_CASA;
}

function decora() {
  if (!doc || state.aspetto !== "colori") return;
  const html = doc.documentElement;
  const tinta = coloreDellaPaginaAttiva();
  if (html.style.getPropertyValue("--dm-sez") !== tinta) html.style.setProperty("--dm-sez", tinta);
  for (const testata of doc.querySelectorAll(".dm-page-mast")) {
    const chiave = OGGETTO_DELLA_PAGINA[testata.getAttribute("data-dm-page-mast") || ""];
    if (!chiave || testata.querySelector(":scope > .dm-asp-ogg")) continue;
    const posto = doc.createElement("span");
    posto.className = "dm-asp-ogg";
    posto.setAttribute("aria-hidden", "true");
    posto.innerHTML = oggettoWidget(chiave);
    testata.appendChild(posto);
  }
  for (const icona of doc.querySelectorAll(".node .node-icon:not(.dm-asp-nodo)")) {
    const chiave = oggettoDelNodo(icona.closest(".node")?.id);
    if (!chiave) continue;
    icona.dataset.dmAspPrima = icona.textContent;
    icona.classList.add("dm-asp-nodo");
    icona.innerHTML = oggettoWidget(chiave);
  }
  for (const tasto of doc.querySelectorAll(PULSANTI_CON_EMOJI)) {
    const primo = tasto.firstChild;
    if (!primo || primo.nodeType !== 3) continue;
    const { emoji, resto } = senzaEmojiInTesta(primo.nodeValue);
    if (!emoji) continue;
    const via = doc.createElement("span");
    via.className = "dm-asp-emoji";
    via.textContent = `${emoji} `;
    primo.nodeValue = resto;
    tasto.insertBefore(via, primo);
  }
}

function togli() {
  if (!doc) return;
  doc.documentElement.style.removeProperty("--dm-sez");
  for (const n of doc.querySelectorAll(".dm-asp-ogg")) n.remove();
  for (const icona of doc.querySelectorAll(".node-icon.dm-asp-nodo")) {
    icona.textContent = icona.dataset.dmAspPrima || "";
    delete icona.dataset.dmAspPrima;
    icona.classList.remove("dm-asp-nodo");
  }
  for (const via of doc.querySelectorAll(".dm-asp-emoji")) {
    const accanto = via.nextSibling;
    if (accanto?.nodeType === 3) accanto.nodeValue = via.textContent + accanto.nodeValue;
    else via.after(doc.createTextNode(via.textContent));
    via.remove();
  }
}

/* Si ripassa quando la pagina cambia: dopo un tocco (la barra, i pulsanti)
 * e quando arrivano gli stati. Nessun osservatore sul documento: subito,
 * e ancora un momento dopo, per quello che si ridisegna con calma. */
function prossimoGiro() {
  if (state.aspetto !== "colori") return;
  if (!state.giro) {
    const passo = root.requestAnimationFrame || ((f) => root.setTimeout(f, 16));
    state.giro = passo(() => {
      state.giro = 0;
      decora();
    });
  }
  root.clearTimeout?.(state.dopo);
  state.dopo = root.setTimeout?.(decora, 450);
}

/** Mette (o toglie) l'aspetto sulla pagina. */
export function applicaLAspetto(aspetto, documento = doc) {
  const html = documento?.documentElement;
  if (!html) return "";
  const v = aspettoValido(aspetto);
  if (v) html.setAttribute("data-dm-aspetto", v);
  else html.removeAttribute("data-dm-aspetto");
  if (documento !== doc) return v;
  state.aspetto = v;
  if (v) {
    decora();
    prossimoGiro();
  } else togli();
  return v;
}

function leggiLAspetto() {
  try {
    return aspettoValido(root.localStorage?.getItem(CHIAVE_DELL_ASPETTO));
  } catch {
    return "";
  }
}

export function installIlNuovoAspetto() {
  if (state.installed || !doc) return false;
  state.installed = true;
  installStyle(STYLE_ID, CSS);
  applicaLAspetto(leggiLAspetto());
  doc.addEventListener("click", prossimoGiro, true);
  root.addEventListener?.("dashboardmodern:states-ready", prossimoGiro);
  root.addEventListener?.("dashboardmodern:state-changed", prossimoGiro);
  root.addEventListener?.("dashboardmodern:aspetto", (evento) => {
    const scelto = aspettoValido(evento?.detail?.aspetto);
    try {
      if (scelto) root.localStorage?.setItem(CHIAVE_DELL_ASPETTO, scelto);
      else root.localStorage?.removeItem(CHIAVE_DELL_ASPETTO);
    } catch {
      /* senza memoria l'aspetto vale finche' la pagina e' aperta */
    }
    applicaLAspetto(scelto);
  });
  return true;
}
