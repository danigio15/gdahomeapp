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

/* I gruppi di selettori stanno in costanti: dentro il foglio una virgola in
 * un «:is()» sembra la fine di un selettore a chi legge le regole a pezzi, e
 * fa credere che questo foglio decida le card del clima anche senza
 * l'aspetto acceso. */
const TASTI_DI_TESTA = ":is(.ha-menu-btn,.dm-editor-entry,.status-pill)";
const CARTE =
  ":is(.dm-lucip-card,.dm-cl-card,.flow-stage,.dm-lucip-kpi,.dm-lucip-bulk,.dm-cl-kpi,.dm-cl-bulk)";
const RIQUADRI = ":is(.dm-cl-kpi,.dm-cl-bulk,.dm-lucip-kpi,.dm-lucip-bulk)";
const TESSERE = ":is(#dm-widgets,#dm-widget-popup,#dm-casa-popup,#dm-qa-popup)";
const PAGINE_DELLE_LUCI = ":is(#page-luci,#page-stanze,#page-prese)";
const SCRITTE_PICCOLE_DEL_CLIMA = ":is(.dm-cl-meta,.dm-cl-cap,.dm-cl-legend)";
const SCRITTE_DEL_CLIMA =
  ":is(.dm-cl-name,.dm-cl-meta,.dm-cl-target>b,.dm-cl-deg,.dm-cl-cap,.dm-cl-legend,.dm-cl-legend b,.dm-cl-state)";
const RIGHE_SOTTO_DELLA_TESSERA = ":is(.dm-tile-caption,.dm-tile-sotto)";
const SCRITTE_DELLA_TESSERA =
  ":is(.dm-tile-label,.dm-tile-value,.dm-tile-unit,.dm-tile-caption,.dm-tile-sotto,.dm-tile-scroll)";
const SCRITTE_DELLA_LUCE =
  ":is(strong,.dm-lucip-state,.dm-lucip-dim-head span,.dm-lucip-dim-head b)";
const SCRITTE_DELLA_TAPPARELLA = ":is(.tapp-name,.tapp-state,.tapp-pos,.dm-tapp-title)";
const SCRITTE_DEL_NODO = ":is(.node-label,span[id^='v-'])";
const TASTI_DEL_CLIMA =
  ":is(.dm-cl-timer,.dm-cl-modes button,.dm-cl-pills button,.dm-cl-foot button)";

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
${A} body header:has(.brand-text) ${TASTI_DI_TESTA}{
  background:rgba(255,255,255,.2) !important;border-color:rgba(255,255,255,.34) !important;
  color:#fff !important;box-shadow:none !important;
}

/* ── i pulsanti scelti dentro la pagina: pieni del colore della sezione ── */
${A} .sub-tab-btn.active{
  background:rgb(${SEZ}) !important;color:#fff !important;border-color:transparent !important;
  box-shadow:0 8px 18px -10px rgba(${SEZ},.9) !important;
}
${A} .sub-tab-btn{border-radius:999px !important}
${A} .dm-asp-emoji{display:none !important}

/* ── la barra in basso: la linguetta scelta nel colore della sua sezione ── */
${A} body nav.tabs .tab.active,${A}${SCURO} body nav.tabs .tab.active{
  background:rgb(${SEZ}) !important;box-shadow:0 10px 20px -12px rgb(${SEZ}) !important;
}
${A} body nav.tabs .tab.active .text,${A}${SCURO} body nav.tabs .tab.active .text{
  color:#fff !important;-webkit-text-fill-color:#fff !important;
}

/* ── Home: la tessera si accende del colore della sua sezione ──
   Spenta e' carta bianca con l'oggetto; accesa — luci accese, clima in
   funzione, una tapparella aperta — si riempie del suo colore e scrive in
   bianco. Il colore dice «qui c'e' qualcosa acceso», e nient'altro. */
${A} ${TESSERE} .dm-tile-alone{display:none !important}
${A} ${TESSERE} .dm-tile{
  background:var(--card-bg) !important;border:1px solid color-mix(in srgb,var(--text) 8%,transparent) !important;
  box-shadow:0 1px 2px rgba(15,23,42,.05) !important;border-radius:22px !important;
}
${A} ${TESSERE} .dm-tile::before,${A} ${TESSERE} .dm-tile::after{display:none !important}
${A} ${TESSERE} .dm-tile-chip{
  background:color-mix(in srgb,var(--dm-widget-accent) 12%,var(--card-bg)) !important;
  border:0 !important;box-shadow:none !important;
}
${A} ${TESSERE} .dm-tile-label{color:color-mix(in srgb,var(--dm-widget-accent) 70%,var(--text)) !important}
${A} ${TESSERE} .dm-tile[data-acceso="true"]{
  --dm-asp-pieno:color-mix(in srgb,var(--dm-widget-accent) 86%,#0b1220);
  background:var(--dm-asp-pieno) !important;border-color:transparent !important;
  box-shadow:0 1px 0 rgba(255,255,255,.18) inset,0 14px 26px -16px var(--dm-asp-pieno) !important;
}
${A} ${TESSERE} .dm-tile[data-acceso="true"] ${SCRITTE_DELLA_TESSERA}{
  color:#fff !important;-webkit-text-fill-color:#fff !important;
}
${A} ${TESSERE} .dm-tile[data-acceso="true"] ${RIGHE_SOTTO_DELLA_TESSERA}{opacity:.86}
${A} ${TESSERE} .dm-tile[data-acceso="true"] .dm-tile-chip{background:rgba(255,255,255,.94) !important}
${A} ${TESSERE} .dm-tile[data-acceso="true"] .dm-tile-punti i{background:rgba(255,255,255,.3) !important;box-shadow:none !important}
${A} ${TESSERE} .dm-tile[data-acceso="true"] .dm-tile-punti i[data-on="true"]{background:#fff !important}
${A} ${TESSERE} .dm-tile[data-acceso="true"] .dm-tile-misura *{border-color:rgba(255,255,255,.5) !important}

/* ── Luci: la card accesa e' piena del colore della SUA luce ──
   Una luce calda e' ambra, una rossa e' rossa: la card la dice col colore
   vero, e scrive con l'inchiostro che su quel colore si legge. */
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card{
  border-radius:22px !important;box-shadow:0 1px 2px rgba(15,23,42,.05) !important;
  border:1px solid color-mix(in srgb,var(--text) 8%,transparent) !important;background:var(--card-bg) !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card::after,
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-glow{display:none !important}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on{
  background:var(--dm-light-segno,#f59e0b) !important;border-color:transparent !important;
  box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 16px 30px -18px var(--dm-light-segno,#f59e0b) !important;
  --dm-asp-ink:var(--dm-light-ink,#1f1300);
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on ${SCRITTE_DELLA_LUCE}{
  color:var(--dm-asp-ink) !important;-webkit-text-fill-color:var(--dm-asp-ink) !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on .dm-lucip-state{opacity:.78}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on .dm-lucip-orb{
  background:rgba(255,255,255,.92) !important;box-shadow:0 4px 12px -6px rgba(0,0,0,.35) !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on .dm-lucip-badge{
  background:rgba(255,255,255,.28) !important;border-color:transparent !important;color:var(--dm-asp-ink) !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on .dm-lucip-led{
  background:rgba(255,255,255,.95) !important;box-shadow:none !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on .dm-lucip-led::after{background:var(--dm-light-segno,#f59e0b) !important}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on .dm-lucip-range::-webkit-slider-runnable-track{
  background:linear-gradient(90deg,rgba(255,255,255,.95) 0 var(--dm-light-level,0%),rgba(0,0,0,.14) var(--dm-light-level,0%) 100%) !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on .dm-lucip-range::-moz-range-track{
  background:linear-gradient(90deg,rgba(255,255,255,.95) 0 var(--dm-light-level,0%),rgba(0,0,0,.14) var(--dm-light-level,0%) 100%) !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on .dm-lucip-range::-webkit-slider-thumb{
  background:#fff !important;border-color:var(--dm-light-segno,#f59e0b) !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card:not(.is-on) .dm-lucip-orb{
  background:color-mix(in srgb,var(--text) 6%,var(--card-bg)) !important;box-shadow:none !important;
}

/* La luce spenta e' tutta grigia: il cursore e l'etichetta non promettono
   un colore che adesso non c'e'. */
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card:not(.is-on) .dm-lucip-range::-webkit-slider-thumb{
  background:#cbd5e1 !important;border-color:#fff !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card:not(.is-on) .dm-lucip-range::-moz-range-thumb{
  background:#cbd5e1 !important;border-color:#fff !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card:not(.is-on) .dm-lucip-badge{
  background:color-mix(in srgb,var(--text) 6%,transparent) !important;border-color:transparent !important;
  color:color-mix(in srgb,var(--text) 55%,transparent) !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on .dm-lucip-orb{color:var(--dm-light-segno,#f59e0b) !important}

/* ── Clima: la card in funzione e' piena del colore di quello che fa ──
   Arancio quando scalda, azzurro quando raffresca. Il numero grande e'
   bianco, la barra e i tasti si fanno chiari sopra il colore. */
${A} .dm-cl-card{
  border-radius:22px !important;box-shadow:0 1px 2px rgba(15,23,42,.05) !important;
  border:1px solid color-mix(in srgb,var(--text) 8%,transparent) !important;background:var(--card-bg) !important;
}
${A} .dm-cl-card::before{display:none !important}
${A} .dm-cl-card.is-on{
  --dm-asp-pieno:color-mix(in srgb,rgb(var(--dm-cl-u)) 88%,#0b1220);
  background:var(--dm-asp-pieno) !important;border-color:transparent !important;
  box-shadow:0 1px 0 rgba(255,255,255,.2) inset,0 18px 32px -18px var(--dm-asp-pieno) !important;
}
${A} .dm-cl-card.is-on ${SCRITTE_DEL_CLIMA}{
  color:#fff !important;-webkit-text-fill-color:#fff !important;
}
${A} .dm-cl-card.is-on ${SCRITTE_PICCOLE_DEL_CLIMA}{opacity:.82}
${A} .dm-cl-card.is-on .dm-cl-state{background:rgba(255,255,255,.2) !important}
${A} .dm-cl-card.is-on .dm-cl-ic{background:rgba(255,255,255,.94) !important;color:rgb(var(--dm-cl-u)) !important}
${A} .dm-cl-card.is-on .dm-cl-bed{background:rgba(0,0,0,.18) !important}
${A} .dm-cl-card.is-on .dm-cl-fill{background:rgba(255,255,255,.95) !important;box-shadow:none !important}
${A} .dm-cl-card.is-on .dm-cl-knob{background:#fff !important;border-color:#fff !important;box-shadow:0 2px 8px rgba(0,0,0,.3) !important}
${A} .dm-cl-card.is-on .dm-cl-mark{background:rgba(255,255,255,.7) !important}
${A} .dm-cl-card.is-on ${TASTI_DEL_CLIMA}{
  background:rgba(255,255,255,.18) !important;border-color:rgba(255,255,255,.32) !important;color:#fff !important;box-shadow:none !important;
}
${A} .dm-cl-card.is-on .dm-cl-actions button{
  background:rgba(255,255,255,.18) !important;border-color:rgba(255,255,255,.32) !important;color:#fff !important;box-shadow:none !important;
}
${A} .dm-cl-card.is-on .dm-cl-actions button:last-child{background:#fff !important;color:rgb(var(--dm-cl-u)) !important}

/* ── Finestre: la tapparella aperta e' piena del viola delle finestre ── */
${A} body #page-tapparelle#page-tapparelle .tapp-card:has(.tapp-st-open){
  background:rgb(${SEZ}) !important;border-color:transparent !important;
  box-shadow:0 1px 0 rgba(255,255,255,.2) inset,0 18px 32px -18px rgb(${SEZ}) !important;
}
${A} body #page-tapparelle#page-tapparelle .tapp-card:has(.tapp-st-open) ${SCRITTE_DELLA_TAPPARELLA}{
  color:#fff !important;-webkit-text-fill-color:#fff !important;
}
${A} body #page-tapparelle#page-tapparelle .tapp-card:has(.tapp-st-open) .tapp-state{
  background:rgba(255,255,255,.2) !important;border-color:transparent !important;
}
${A} body #page-tapparelle#page-tapparelle .tapp-card:has(.tapp-st-open) .tapp-btn{
  background:rgba(255,255,255,.18) !important;border-color:rgba(255,255,255,.3) !important;
  color:#fff !important;box-shadow:none !important;
}
${A} body #page-tapparelle#page-tapparelle .tapp-card:has(.tapp-st-open) .dm-tw-umidita{
  background:rgba(255,255,255,.14) !important;border-color:transparent !important;color:#fff !important;
}

${A} body #page-tapparelle#page-tapparelle .tapp-card:has(.tapp-st-open) .dm-tapp-bar *{
  border-color:rgba(255,255,255,.4) !important;
}
${A} body #page-tapparelle#page-tapparelle .tapp-card:has(.tapp-st-open) .dm-tapp-track{
  background:rgba(255,255,255,.9) !important;opacity:1 !important;
}
${A} body #page-tapparelle#page-tapparelle .dm-tapp-all[data-svc="open_cover"]{
  background:rgb(${SEZ}) !important;color:#fff !important;
}
${A} body #page-tapparelle#page-tapparelle .dm-tapp-bulk{border-radius:16px !important;overflow:hidden}
${A} body #page-tapparelle#page-tapparelle .dm-tapp-kpi b{
  font-family:'Oswald',system-ui,sans-serif !important;font-size:20px !important;font-weight:600 !important;
  color:color-mix(in srgb,rgb(${SEZ}) 80%,var(--text)) !important;
}

/* ── Stanze: la stanza con la luce accesa e' accesa anche lei ── */
${A} #page-stanze .dm-stanze-tessera{
  border-radius:22px !important;box-shadow:0 1px 2px rgba(15,23,42,.05) !important;
  border:1px solid color-mix(in srgb,var(--text) 8%,transparent) !important;
}
${A} #page-stanze .dm-stanze-tessera:has([data-dm-stanza-pill="luci"]){
  background:#f59e0b !important;border-color:transparent !important;
  box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 16px 30px -18px #f59e0b !important;
}
${A} #page-stanze .dm-stanze-tessera:has([data-dm-stanza-pill="luci"]) .dm-stanze-tessera-nome{color:#1f1300 !important}
${A} #page-stanze .dm-stanze-tessera:has([data-dm-stanza-pill="luci"]) .dm-stanze-pill{
  background:rgba(255,255,255,.34) !important;border-color:transparent !important;color:#1f1300 !important;
}

/* ── Energia: il cerchio dove passa corrente e' pieno del suo colore ── */
${A} #page-energy .flow-stage .node.active{
  background:var(--n-color,#3b82f6) !important;border-color:transparent !important;
}
${A} #page-energy .flow-stage .node.active ${SCRITTE_DEL_NODO}{
  color:#fff !important;-webkit-text-fill-color:#fff !important;
}
${A} #page-energy .flow-stage .node.active .node-icon.dm-asp-nodo{
  width:40px;height:40px;margin:2px auto;border-radius:50%;background:#fff;align-items:center;
}
${A} #page-energy .flow-stage .node.active .node-icon.dm-asp-nodo > svg{width:26px;height:26px}

/* ── i comandi per tutta la casa: «accendi» pieno, «spegni» quieto ── */
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-bulk button:first-of-type,${A} .dm-cl-bulk button[data-dm-cl-bulk="on"]{
  background:rgb(${SEZ}) !important;color:#fff !important;
}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-bulk button:first-of-type svg,${A} .dm-cl-bulk button[data-dm-cl-bulk="on"] svg{color:#fff !important}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-bulk,${A} .dm-cl-bulk{border-radius:16px !important}
${A} ${PAGINE_DELLE_LUCI} .dm-lucip-count b,${A} .dm-cl-kpi b{
  font-family:'Oswald',system-ui,sans-serif !important;font-size:24px !important;font-weight:600 !important;
  color:color-mix(in srgb,rgb(${SEZ}) 80%,var(--text)) !important;letter-spacing:.02em !important;
}

/* ── i riepiloghi in cima: una riga sola, piatta ── */
${A} ${RIQUADRI}{
  border-radius:16px !important;box-shadow:none !important;background:var(--card-bg) !important;
  border:1px solid color-mix(in srgb,var(--text) 8%,transparent) !important;
}

/* ── i titoli delle zone: il carattere delle testate ── */
${A} .dm-lucip-room-count[data-on="true"]{background:rgb(${SEZ}) !important;color:#fff !important;border-color:transparent !important}

/* ── l'Energia: gli oggetti al posto delle emoji ── */
${A} .node-icon.dm-asp-nodo{display:flex;justify-content:center;font-size:0 !important}
${A} .node-icon.dm-asp-nodo > svg{width:30px;height:30px}

/* ── le scritte: i titoli nel carattere della casa, gli stati leggibili ── */
/* I nomi delle zone sono titoli: il carattere delle testate, piu' grande. */
${A} .dm-lucip-room-name,${A} #dm-widgets .dm-widgets-title{
  font-family:'Oswald',system-ui,sans-serif !important;font-size:17px !important;font-weight:600 !important;
  letter-spacing:.08em !important;color:var(--text) !important;
}
/* Gli stati erano maiuscoletti da nove pixel: si leggono come una frase. */
${A} .dm-lucip-state,${A} .tapp-state{
  text-transform:lowercase !important;letter-spacing:.01em !important;font-size:12px !important;
  display:inline-block;
}
${A} .dm-lucip-state::first-letter,${A} .tapp-state::first-letter{text-transform:uppercase}
${A} .dm-cl-cap,${A} .dm-tile-label,${A} .dm-casa-coda,${A} .cp-temp-current-lbl,${A} .dm-trend-kicker{
  letter-spacing:.06em !important;
}
${A} .dm-tile-label{font-size:11px !important}

/* ── Home sul computer: le tessere riempiono la riga ── */
@media (min-width:761px){
  ${A} #dm-widgets .dm-widgets-grid{grid-template-columns:repeat(auto-fit,minmax(210px,1fr)) !important}
  ${A} body header:has(.brand-text) .dm-orologio-ora{font-size:44px !important}
}

/* ── i difetti ── */
/* La luce spenta non ha il pallino arancione: a colpo d'occhio sembrava accesa. */
${A} .dm-lucip-card:not(.is-on){--dm-light-segno:#94a3b8}
/* Il Clima con un carattere solo per i suoi pulsanti. */
${A} .dm-cl-card ${TASTI_DEL_CLIMA}{
  font-family:'Inter',system-ui,sans-serif !important;font-size:12px !important;font-weight:800 !important;
  letter-spacing:.08em !important;text-transform:uppercase !important;
}
/* Il tasto della voce sta in fondo alla barra: la barra gli lascia il posto. */
@media (max-width:760px){
  ${A} body.dm-assist-galleggia nav.tabs .dm-nav-scroll{padding-right:64px !important}
}
@media (max-width:560px){
  ${A} body .dm-page-mast{min-height:124px;padding-right:96px !important}
  ${A} .dm-asp-ogg{width:64px;height:64px;right:16px}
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
    posto.innerHTML = oggettoWidget(chiave, "", `asp-mast-${chiave}`);
    testata.appendChild(posto);
  }
  for (const icona of doc.querySelectorAll(".node .node-icon:not(.dm-asp-nodo)")) {
    const chiave = oggettoDelNodo(icona.closest(".node")?.id);
    if (!chiave) continue;
    icona.dataset.dmAspPrima = icona.textContent;
    icona.classList.add("dm-asp-nodo");
    icona.innerHTML = oggettoWidget(chiave, "", `asp-nodo-${icona.closest(".node")?.id || chiave}`);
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
