/* Il nuovo aspetto 2.0: tre proposte sobrie da vedere prima.
 *
 * «Non mi piace troppo colorato e da fastidio agli occhi. Non riesci a fare
 * una cosa piu' elegante e professionale?» — e, prima ancora, «non mi piace
 * che hai tolto il colore alle pagine delle sezioni».
 *
 * Le tre proposte hanno la stessa base:
 *
 *  · superfici neutre: un fondo grigio caldo, le schede bianche (o grafite al
 *    buio) con un filo sottile e un'ombra appena accennata, gli stessi angoli
 *    dappertutto, niente aloni, niente macchie, niente velature;
 *  · il colore solo dove dice qualcosa: il pallino della luce, il numero del
 *    clima, l'oggetto della sezione, la linguetta scelta. Una scheda accesa non
 *    si riempie: si riconosce dal suo segno;
 *  · gli stati scritti come frasi, non in maiuscoletto da nove pixel.
 *
 * Cambia solo come la testata dice di che sezione si tratta:
 *
 *  · «sobrio»: testata bianca, un filo del colore della sezione a sinistra;
 *  · «tenue»: testata appena velata del colore della sezione;
 *  · «profondo»: testata ardesia, col titolo e un filo in basso nel colore
 *    della sezione.
 *
 * Il flusso dell'Energia resta quello di oggi.
 *
 * Di serie e' spento: si accende con la chiave `cd_aspetto` di questo schermo
 * o con l'evento `dashboardmodern:aspetto`, e senza la plancia resta com'e'
 * per tutti. Tocca solo l'aspetto: nessun comando cambia. */
import { oggettoWidget } from "../core/oggetti-widget.js";
import { doc, installStyle, root } from "./shared.js";

export const CHIAVE_DELL_ASPETTO = "cd_aspetto";
export const ASPETTI = Object.freeze(["sobrio", "tenue", "profondo"]);
const STYLE_ID = "dm-nuovo-aspetto-style";
const KEY = "__DASHBOARDMODERN_NUOVO_ASPETTO__";
const state = (root[KEY] ||= { installed: false, aspetto: "", giro: 0, dopo: 0 });

/* Il verde della casa: Home non ha testata, e il suo colore e' quello del
 * titolo «Smart Home». */
export const COLORE_DI_CASA = "22,163,74";

/** L'aspetto da usare, oppure niente (la plancia di oggi). */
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

/* La base, comune alle tre proposte, e le tre testate. */
const B = "html[data-dm-aspetto]";
const SOBRIO = 'html[data-dm-aspetto="sobrio"]';
const TENUE = 'html[data-dm-aspetto="tenue"]';
const PROFONDO = 'html[data-dm-aspetto="profondo"]';
const SCURO = '[data-theme="dark"]';
const SEZ = "var(--dm-sez,22,163,74)";

/* I gruppi di selettori stanno in costanti: dentro il foglio una virgola in
 * un «:is()» sembra la fine di un selettore a chi legge le regole a pezzi. */
const SCHEDE =
  ":is(.dm-lucip-card,.dm-cl-card,.dm-stanze-tessera,.flow-stage,.dm-lucip-kpi,.dm-lucip-bulk,.dm-cl-kpi,.dm-cl-bulk)";
const TESSERE = ":is(#dm-widgets,#dm-widget-popup,#dm-casa-popup,#dm-qa-popup)";
const PAGINE_DELLE_LUCI = ":is(#page-luci,#page-stanze,#page-prese)";
const TASTI_DI_TESTA = ":is(.ha-menu-btn,.dm-editor-entry,.status-pill)";
const TASTI_DEL_CLIMA = ":is(.dm-cl-timer,.dm-cl-modes,.dm-cl-modo,.dm-cl-actions button)";
const STATI_A_FRASE = ":is(.dm-lucip-state,.tapp-state)";
const TESTATA = "body .dm-page-mast";
const CASA = "body header:has(.brand-text)";

export const CSS = `
/* ═══ la base ═══ */
${B}{
  --dm-asp-fondo:#f3f3f1;--dm-asp-filo:rgba(15,23,42,.08);
  --dm-asp-ombra:0 1px 2px rgba(15,23,42,.05);--dm-asp-angolo:16px;
}
${B}${SCURO}{--dm-asp-fondo:#0e1014;--dm-asp-filo:rgba(255,255,255,.08);--dm-asp-ombra:none}

/* il fondo: un colore solo, niente macchie */
${B} body,${B} .animated-mesh-bg{background:var(--dm-asp-fondo) !important}
${B} .animated-mesh-bg::before,${B} .animated-mesh-bg::after{display:none !important}

/* le schede: bianche, un filo, un'ombra appena */
${B} ${SCHEDE}{
  background:var(--card-bg) !important;border:1px solid var(--dm-asp-filo) !important;
  border-radius:var(--dm-asp-angolo) !important;box-shadow:var(--dm-asp-ombra) !important;
}
${B} body #page-tapparelle#page-tapparelle .tapp-card{
  background:var(--card-bg) !important;border:1px solid var(--dm-asp-filo) !important;
  border-radius:var(--dm-asp-angolo) !important;box-shadow:var(--dm-asp-ombra) !important;
}
${B} .dm-lucip-glow,${B} .dm-lucip-card::after,${B} .dm-cl-card::before{display:none !important}
${B} .dm-lucip-card:hover,${B} .dm-cl-card:hover{transform:none !important}

/* acceso: la scheda non si riempie, il colore resta nel suo segno */
${B} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on{
  border-color:color-mix(in srgb,var(--dm-light-segno,#f59e0b) 34%,var(--dm-asp-filo)) !important;
}
${B} ${PAGINE_DELLE_LUCI} .dm-lucip-card:not(.is-on){--dm-light-segno:#94a3b8}
${B} ${PAGINE_DELLE_LUCI} .dm-lucip-card.is-on .dm-lucip-orb{box-shadow:none !important}
${B} .dm-cl-card.is-on{border-color:rgba(var(--dm-cl-u),.34) !important}

/* Home: le tessere bianche, il colore nell'oggetto e nella parola */
${B} ${TESSERE} .dm-tile-alone{display:none !important}
${B} ${TESSERE} .dm-tile{
  background:var(--card-bg) !important;border:1px solid var(--dm-asp-filo) !important;
  border-radius:var(--dm-asp-angolo) !important;box-shadow:var(--dm-asp-ombra) !important;
}
${B} ${TESSERE} .dm-tile::before,${B} ${TESSERE} .dm-tile::after{display:none !important}
${B} ${TESSERE} .dm-tile-chip{
  background:color-mix(in srgb,var(--dm-widget-accent) 10%,var(--card-bg)) !important;
  border:0 !important;box-shadow:none !important;
}
${B} ${TESSERE} .dm-tile-label{color:var(--text-dim,#64748b) !important}
@media (min-width:761px){
  ${B} #dm-widgets .dm-widgets-grid{grid-template-columns:repeat(auto-fit,minmax(210px,1fr)) !important}
}

/* gli stati si leggono come frasi */
${B} ${STATI_A_FRASE}{
  text-transform:lowercase !important;letter-spacing:0 !important;font-size:12px !important;display:inline-block;
}
${B} ${STATI_A_FRASE}::first-letter{text-transform:uppercase}

/* il Clima con un carattere solo per i suoi pulsanti */
${B} .dm-cl-card ${TASTI_DEL_CLIMA}{
  font-family:'Inter',system-ui,sans-serif !important;font-size:12px !important;font-weight:700 !important;
  letter-spacing:0 !important;text-transform:none !important;
}

/* i pulsanti dentro la pagina: lo scelto in grafite, niente emoji */
${B} .sub-tab-btn{border-radius:999px !important;box-shadow:none !important}
${B} .sub-tab-btn.active{
  background:var(--text) !important;color:var(--card-bg) !important;border-color:transparent !important;
}
${B} .dm-asp-emoji{display:none !important}

/* la barra in basso: bianca, la linguetta scelta appena velata */
${B} body nav.tabs .tab.active,${B}${SCURO} body nav.tabs .tab.active{
  background:rgba(${SEZ},.1) !important;box-shadow:none !important;
}
${B} body nav.tabs .tab.active .text{
  color:color-mix(in srgb,rgb(${SEZ}) 75%,var(--text)) !important;-webkit-text-fill-color:currentColor !important;
}

/* le testate, per tutte: niente sfumature, niente righe che brillano */
${B} ${TESTATA}{
  border-radius:20px !important;padding-right:clamp(96px,12vw,150px) !important;min-height:128px;
  box-shadow:var(--dm-asp-ombra) !important;
}
${B} ${TESTATA}::after{display:none !important}
${B} ${TESTATA} .dm-page-mast-title{
  background:none !important;font-size:clamp(28px,3.4vw,40px) !important;letter-spacing:1px !important;text-shadow:none !important;
}
${B} ${TESTATA} .dm-page-mast-sub{letter-spacing:.06em !important}
${B} ${TESTATA} .dm-mast-back{box-shadow:none !important}
${B} .dm-asp-ogg{
  position:absolute;right:clamp(18px,3vw,32px);top:50%;transform:translateY(-50%);
  width:clamp(56px,6vw,72px);height:clamp(56px,6vw,72px);display:grid;place-items:center;pointer-events:none;
}
${B} .dm-asp-ogg > svg{width:100%;height:100%;display:block}

/* il tasto della voce sta in fondo alla barra: la barra gli lascia il posto */
@media (max-width:760px){
  ${B} body.dm-assist-galleggia nav.tabs .dm-nav-scroll{padding-right:64px !important}
}
@media (max-width:560px){
  ${B} ${TESTATA}{min-height:112px;padding-right:84px !important}
  ${B} .dm-asp-ogg{width:52px;height:52px;right:16px}
}

/* ═══ «sobrio»: testata bianca, un filo del colore a sinistra ═══ */
${SOBRIO} ${TESTATA}{
  background:var(--card-bg) !important;border:1px solid var(--dm-asp-filo) !important;
  box-shadow:inset 5px 0 0 rgb(var(--dm-mast-a,${SEZ})),var(--dm-asp-ombra) !important;
}
${SOBRIO} ${TESTATA} .dm-page-mast-title{color:var(--text) !important;-webkit-text-fill-color:var(--text) !important}
${SOBRIO} ${CASA}{
  background:var(--card-bg) !important;border:1px solid var(--dm-asp-filo) !important;
  box-shadow:inset 5px 0 0 rgb(${COLORE_DI_CASA}),var(--dm-asp-ombra) !important;
}

/* ═══ «tenue»: la testata appena velata del colore della sezione ═══ */
${TENUE} ${TESTATA}{
  background:color-mix(in srgb,rgb(var(--dm-mast-a,${SEZ})) 9%,var(--card-bg)) !important;
  border:1px solid color-mix(in srgb,rgb(var(--dm-mast-a,${SEZ})) 18%,transparent) !important;
}
${TENUE} ${TESTATA} .dm-page-mast-title{
  color:color-mix(in srgb,rgb(var(--dm-mast-a,${SEZ})) 78%,var(--text)) !important;
  -webkit-text-fill-color:currentColor !important;
}
${TENUE} ${CASA}{
  background:color-mix(in srgb,rgb(${COLORE_DI_CASA}) 9%,var(--card-bg)) !important;
  border:1px solid color-mix(in srgb,rgb(${COLORE_DI_CASA}) 18%,transparent) !important;box-shadow:var(--dm-asp-ombra) !important;
}

/* ═══ «profondo»: l'ardesia, e il colore della sezione nel titolo e nel filo ═══
 * Il colore mescolato al fondo scuro faceva il marrone con l'ambra delle Luci e
 * dell'Energia: il fondo resta uno solo, e la sezione si riconosce dal titolo,
 * dal filo in basso e dall'oggetto. */
${PROFONDO} ${TESTATA}{
  background:#182030 !important;border:0 !important;
  box-shadow:inset 0 -3px 0 rgb(var(--dm-mast-a,${SEZ})),var(--dm-asp-ombra) !important;
}
${PROFONDO} ${TESTATA} .dm-page-mast-title{
  color:color-mix(in srgb,rgb(var(--dm-mast-a,${SEZ})) 55%,#fff) !important;
  -webkit-text-fill-color:color-mix(in srgb,rgb(var(--dm-mast-a,${SEZ})) 55%,#fff) !important;
}
${PROFONDO} ${TESTATA} .dm-page-mast-sub{color:rgba(255,255,255,.72) !important}
${PROFONDO} ${TESTATA} .dm-mast-back{
  background:rgba(255,255,255,.1) !important;border-color:rgba(255,255,255,.2) !important;color:#fff !important;
}
${PROFONDO} ${TESTATA} .dm-mast-back *{color:#fff !important}
${PROFONDO} .dm-asp-ogg{
  width:clamp(56px,6vw,68px);height:clamp(56px,6vw,68px);border-radius:16px;background:rgba(255,255,255,.95);
}
${PROFONDO} .dm-asp-ogg > svg{width:70%;height:70%}
${PROFONDO} ${CASA}{
  background:#182030 !important;border:0 !important;
  box-shadow:inset 0 -3px 0 rgb(${COLORE_DI_CASA}),var(--dm-asp-ombra) !important;
}
${PROFONDO} ${CASA} .brand-text h1{color:#fff !important;-webkit-text-fill-color:#fff !important;background:none !important}
${PROFONDO} ${CASA} .brand-text p,${PROFONDO} ${CASA} .dm-orologio-giorno{color:rgba(255,255,255,.72) !important}
${PROFONDO} ${CASA} .dm-orologio-ora{color:#fff !important;-webkit-text-fill-color:#fff !important}
${PROFONDO} ${CASA} .dm-testata-riga{
  background:rgba(255,255,255,.06) !important;border-color:rgba(255,255,255,.12) !important;box-shadow:none !important;
}
${PROFONDO} ${CASA} ${TASTI_DI_TESTA}{
  background:rgba(255,255,255,.1) !important;border-color:rgba(255,255,255,.2) !important;color:#fff !important;box-shadow:none !important;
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
  if (!doc || !state.aspetto) return;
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
  for (const via of doc.querySelectorAll(".dm-asp-emoji")) {
    const accanto = via.nextSibling;
    if (accanto?.nodeType === 3) accanto.nodeValue = via.textContent + accanto.nodeValue;
    else via.after(doc.createTextNode(via.textContent));
    via.remove();
  }
  /* Le icone del flusso cambiate da una prova di prima tornano emoji. */
  for (const icona of doc.querySelectorAll(".node-icon.dm-asp-nodo")) {
    icona.textContent = icona.dataset.dmAspPrima || "";
    delete icona.dataset.dmAspPrima;
    icona.classList.remove("dm-asp-nodo");
  }
}

/* Si ripassa quando la pagina cambia: dopo un tocco (la barra, i pulsanti)
 * e quando arrivano gli stati. Nessun osservatore sul documento: subito,
 * e ancora un momento dopo, per quello che si ridisegna con calma. */
function prossimoGiro() {
  if (!state.aspetto) return;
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
