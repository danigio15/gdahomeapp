/* Il nuovo aspetto 2.0, «tenue».
 *
 * «Non mi piace troppo colorato e da fastidio agli occhi. Non riesci a fare
 * una cosa piu' elegante e professionale?» — e, prima ancora, «non mi piace
 * che hai tolto il colore alle pagine delle sezioni». Fra le tre proposte
 * (sobrio, tenue, profondo) e' stata scelta «tenue»; «non vedo cambiamenti»
 * ha portato le scritte.
 *
 *  · superfici neutre: un fondo grigio caldo, le schede bianche (o grafite al
 *    buio) con un filo sottile e un'ombra appena accennata, gli stessi angoli
 *    dappertutto, niente aloni, niente macchie, niente velature;
 *  · il colore solo dove dice qualcosa: il pallino della luce, il numero del
 *    clima, l'oggetto della sezione, la linguetta scelta. Una scheda accesa non
 *    si riempie: si riconosce dal suo segno;
 *  · la testata appena velata del colore della sezione, col suo oggetto;
 *  · le scritte come si scrivono, non in maiuscoletto da nove pixel, e i titoli
 *    e i numeri nell'Inter invece che nel maiuscolo stretto.
 *
 * Il flusso dell'Energia resta quello di oggi.
 *
 * Di serie e' spento: si accende con la chiave `cd_aspetto` di questo schermo
 * o con l'evento `dashboardmodern:aspetto`, e senza la plancia resta com'e'
 * per tutti. Tocca solo l'aspetto: nessun comando cambia. */
import { oggettoWidget } from "../core/oggetti-widget.js";
import { doc, installStyle, root } from "./shared.js";

export const CHIAVE_DELL_ASPETTO = "cd_aspetto";
export const ASPETTI = Object.freeze(["tenue"]);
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
const PULSANTI_CON_EMOJI =
  ".sub-tab-btn, .dm-lucip-bulk button, .dm-cl-bulk button, #temp-grid .cp-temp-target .lbl";

/* La base, comune alle tre proposte, e le tre testate. */
const B = "html[data-dm-aspetto]";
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
const TEMPERATURE = "#temp-grid";
const METEO = "body .dm-testata-riga";
const ELETTRODOMESTICI = "body #page-appliances-main";
const SICUREZZA = "body #page-security";
const IMPOSTAZIONI = "body #page-config";
const FINESTRE = "body #page-tapparelle#page-tapparelle";
const TASTI_DELLE_FINESTRE =
  ':is([data-svc="open_cover"],[data-svc="stop_cover"],[data-svc="close_cover"])';
const FUORI_DAL_FLUSSO = ":not(:is(.flow-stage,.flow-stage *))";
/* Scritte che arrivano gia' in maiuscolo dal codice che le disegna. */
const MAIUSCOLE_DI_FABBRICA = ":is(.dm-lucip-room-name,.dm-lucip-badge)";
/* Scritte che arrivano in minuscolo e cominciano una riga. */
/* La data corta dell'orologio («mar 8 dic») sta in una griglia, e la lettera
 * iniziale la prende da sola; quella lunga la scrive gia' maiuscola
 * l'orologio. Nessuna delle due si tocca nel «display»: sul telefono la
 * lunga e' nascosta apposta, sul computer la corta. */
const DA_INIZIARE_MAIUSCOLE = ":is(.dm-casa-coda,.dm-orologio-data)";
const TITOLI_E_NUMERI =
  ":is(.dm-page-mast-title,.brand-text h1,.dm-orologio-ora,.dm-tile-value,.dm-tile-unit,.tapp-name,.tapp-pos,.dm-trend-title,.temp-value,.temp-hum-val,.dm-cl-target b,.dm-cl-deg,.dm-lucip-kpi b,.dm-cl-kpi b,.dm-tapp-kpi b)";

/* Altri gruppi di selettori, per la stessa ragione di quelli sopra. */
const ETICHETTE_DELLE_TEMPERATURE = ":is(.cp-temp-current-lbl,.cp-temp-target .lbl)";
const ETICHETTE_DEGLI_APPARECCHI =
  ":is(.dm-ap-cycle-cap,.dm-ap-cycle-cell small,.dm-side-cap,.dm-ap-room)";
const NUMERI_DEGLI_APPARECCHI = ":is(.dm-ap-meter-row strong,.g-val)";
const RIQUADRI_DEGLI_APPARECCHI = ":is(.dm-ap-panel,.dm-ap-cycle)";
const DIDASCALIE_DELL_ANTIFURTO = ":is(.dm-sec-cap,.dm-sec-mode-hint)";
const SCRITTE_DELLE_FINESTRE = ":is(.tapp-state,.dm-tapp-kpi span)";
const NUMERI_DEL_METEO = ":is(.w-temp,.w-detail)";

export const CSS = `
/* ═══ la base ═══ */
${B}{
  --dm-asp-fondo:#f3f3f1;--dm-asp-filo:rgba(15,23,42,.08);
  --dm-asp-ombra:0 1px 2px rgba(15,23,42,.05);--dm-asp-angolo:16px;
}
${B}${SCURO}{--dm-asp-fondo:#0a0f1c;--dm-asp-filo:rgba(255,255,255,.08);--dm-asp-ombra:none}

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

/* gli stati si leggono come frasi (il maiuscolo lo toglie «le scritte») */
${B} ${STATI_A_FRASE}{font-size:12px !important}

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

/* ═══ la testata appena velata del colore della sezione ═══ */
${B} ${TESTATA}{
  background:color-mix(in srgb,rgb(var(--dm-mast-a,${SEZ})) 9%,var(--card-bg)) !important;
  border:1px solid color-mix(in srgb,rgb(var(--dm-mast-a,${SEZ})) 18%,transparent) !important;
}
${B} ${TESTATA} .dm-page-mast-title{
  color:color-mix(in srgb,rgb(var(--dm-mast-a,${SEZ})) 78%,var(--text)) !important;
  -webkit-text-fill-color:currentColor !important;
}
${B} ${CASA}{
  background:color-mix(in srgb,rgb(${COLORE_DI_CASA}) 9%,var(--card-bg)) !important;
  border:1px solid color-mix(in srgb,rgb(${COLORE_DI_CASA}) 18%,transparent) !important;box-shadow:var(--dm-asp-ombra) !important;
}

/* ═══ le scritte: un carattere solo, e niente maiuscoletto ═══
 * Il maiuscolo stretto e spaziato dappertutto e' cio' che fa sembrare la
 * plancia un cruscotto: le scritte tornano come si scrivono, e i titoli e i
 * numeri passano all'Inter, lo stesso carattere del resto. Il flusso
 * dell'Energia resta com'e'. */
${B} body ${FUORI_DAL_FLUSSO}{text-transform:none !important;letter-spacing:normal !important}
${B} body ${MAIUSCOLE_DI_FABBRICA},${B} body ${STATI_A_FRASE}{
  text-transform:lowercase !important;display:inline-block;
}
${B} body ${MAIUSCOLE_DI_FABBRICA}::first-letter,${B} body ${STATI_A_FRASE}::first-letter,${B} body ${DA_INIZIARE_MAIUSCOLE}::first-letter{
  text-transform:uppercase !important;
}
${B} body .dm-casa-coda{display:inline-block}
${B} body nav.tabs .tab .text,${B} body nav.tabs .tab span{text-transform:none !important;letter-spacing:normal !important}
${B} ${TITOLI_E_NUMERI}{
  font-family:'Inter',system-ui,sans-serif !important;letter-spacing:-.02em !important;
}
${B} ${TESTATA} .dm-page-mast-title{font-size:clamp(28px,3.2vw,38px) !important;font-weight:800 !important}
${B} ${TESTATA} .dm-page-mast-sub{font-size:13px !important;font-weight:500 !important;margin-top:6px !important}
${B} ${TESTATA} .dm-mast-back{font-size:13px !important;font-weight:700 !important}
${B} ${CASA} .brand-text h1{font-size:22px !important;font-weight:800 !important}
${B} ${CASA} .brand-text p{font-size:12px !important;font-weight:500 !important}
${B} ${CASA} .dm-orologio-ora{font-weight:700 !important;font-variant-numeric:tabular-nums}
${B} ${CASA} .dm-orologio-data{font-size:11px !important;font-weight:600 !important}
${B} ${CASA} .dm-orologio-giorno{font-weight:600 !important}
/* il meteo accanto all'ora: lo stesso carattere, e il cielo detto in parole.
 * Nessun «display»: sul telefono il cielo a parole e' nascosto apposta. */
${B} ${METEO} ${NUMERI_DEL_METEO}{font-family:'Inter',system-ui,sans-serif !important;letter-spacing:-.01em !important}
${B} ${METEO} .w-temp{font-weight:700 !important}
${B} ${METEO} .w-detail{font-weight:600 !important;color:var(--text-dim,#64748b) !important;border-color:var(--dm-asp-filo) !important}
${B} ${METEO} .w-state{
  text-transform:lowercase !important;font-weight:600 !important;color:var(--text-dim,#64748b) !important;
}
${B} ${METEO} .w-state::first-letter{text-transform:uppercase !important}
@media (max-width:560px){
  ${B} ${CASA} .brand-text h1{font-size:20px !important}
}
${B} body nav.tabs .tab .text{font-size:11px !important;font-weight:700 !important}
${B} #dm-widgets .dm-widgets-title{font-size:17px !important;font-weight:800 !important;color:var(--text) !important}
${B} .dm-casa-coda{font-size:12px !important;font-weight:600 !important}
${B} ${TESSERE} .dm-tile-label{font-size:13px !important;font-weight:700 !important}
${B} ${TESSERE} .dm-tile-value{font-size:30px !important;font-weight:700 !important}
${B} ${TESSERE} .dm-tile-unit{font-size:15px !important;font-weight:600 !important}
${B} .dm-lucip-room-name{font-size:15px !important;font-weight:800 !important;color:var(--text) !important}
${B} .dm-cl-tab-tx,${B} .sub-tab-btn{font-weight:700 !important}

/* ═══ le schede delle Temperature, come tutte le altre ═══
 * «Migliora quelle card temperatura che stonano con tutto»: avevano ancora la
 * barra arcobaleno, la riga colorata, l'alone, l'emoji e la pastiglia. Restano
 * il nome, come sta la stanza (un punto e una parola, nel colore di sempre), la
 * temperatura grande e l'umidita' accanto. */
${B} ${TEMPERATURE} .temp-card{
  background:var(--card-bg) !important;border:1px solid var(--dm-asp-filo) !important;
  border-radius:var(--dm-asp-angolo) !important;box-shadow:var(--dm-asp-ombra) !important;
  padding:16px 18px 18px !important;gap:16px !important;min-height:0 !important;transform:none !important;
}
${B} ${TEMPERATURE} .temp-card::before,${B} ${TEMPERATURE} .temp-card::after{display:none !important}
${B} ${TEMPERATURE} .cp-icon{display:none !important}
${B} ${TEMPERATURE} .cp-name{font-size:16px !important;font-weight:700 !important;letter-spacing:-.01em !important}
${B} ${TEMPERATURE} .temp-comfort-badge{
  background:none !important;border:0 !important;padding:0 !important;min-width:0 !important;min-height:0 !important;
  gap:6px !important;font-size:12px !important;font-weight:600 !important;letter-spacing:normal !important;
  text-transform:none !important;
}
${B} ${TEMPERATURE} .temp-comfort-badge::before{
  content:"";width:7px;height:7px;border-radius:50%;background:currentColor;flex:0 0 auto;
}
${B} ${TEMPERATURE} .temp-card-body{grid-template-columns:minmax(0,1fr) auto !important;align-items:end !important;gap:18px !important}
${B} ${TEMPERATURE} ${ETICHETTE_DELLE_TEMPERATURE}{
  font-size:12px !important;font-weight:500 !important;letter-spacing:normal !important;text-transform:none !important;
}
${B} ${TEMPERATURE} .cp-temp-current{
  font-family:'Inter',system-ui,sans-serif !important;font-size:44px !important;font-weight:700 !important;
  letter-spacing:-.03em !important;line-height:1 !important;
}
${B} ${TEMPERATURE} .cp-temp-current::after{color:var(--text-dim,#64748b) !important;font-weight:500 !important}
${B} ${TEMPERATURE} .cp-temp-target{
  border:0 !important;border-image:none !important;border-left:1px solid var(--dm-asp-filo) !important;
  padding:0 0 9px 16px !important;min-width:92px !important;
}
${B} ${TEMPERATURE} .cp-temp-target::after{left:16px !important;height:2px !important}
${B} ${TEMPERATURE} .cp-temp-target .val{
  font-family:'Inter',system-ui,sans-serif !important;font-size:22px !important;font-weight:600 !important;
  letter-spacing:-.02em !important;color:var(--text) !important;
}
${B} #dm-beta16-temperature-tabs .dm-beta27-temperature-tab{
  min-height:38px !important;padding:7px 14px !important;border:1px solid var(--dm-asp-filo) !important;
  box-shadow:none !important;font-size:13px !important;font-weight:600 !important;letter-spacing:normal !important;
  text-transform:none !important;color:var(--text) !important;
}
${B} #dm-beta16-temperature-tabs .dm-beta27-temperature-tab.active{
  background:var(--text) !important;color:var(--card-bg) !important;border-color:transparent !important;box-shadow:none !important;
}
${B} #dm-beta16-temperature-tabs .dm-beta27-temperature-tab-icon{display:none !important}

/* ═══ le rifiniture ═══ */
/* le etichette piccole si leggono: undici pixel, non otto */
${B} ${PAGINE_DELLE_LUCI} .dm-lucip-kpi > span:first-child,${B} .dm-cl-kpi span,${B} .dm-cl-cap{
  font-size:11.5px !important;font-weight:600 !important;
}
${B} ${PAGINE_DELLE_LUCI} .dm-lucip-dim-head{font-size:11.5px !important;font-weight:600 !important}
${B} ${PAGINE_DELLE_LUCI} .dm-lucip-dim-head b{font-size:12px !important}
/* le Finestre tengono i loro selettori col doppio nome: il maiuscolo va tolto la' */
${B} ${FINESTRE} ${SCRITTE_DELLE_FINESTRE}{
  text-transform:none !important;letter-spacing:normal !important;font-size:12px !important;font-weight:600 !important;
}
${B} ${FINESTRE} .tapp-name{
  font-size:15px !important;font-weight:700 !important;white-space:nowrap !important;overflow:hidden !important;
  text-overflow:ellipsis !important;min-width:0 !important;
}
/* i tre tasti pari: nessuno gridato in blu pieno */
${B} ${FINESTRE} .tapp-btn${TASTI_DELLE_FINESTRE}{
  background:var(--card-bg) !important;border-color:var(--dm-asp-filo) !important;color:var(--text) !important;
  box-shadow:none !important;font-size:14px !important;font-weight:600 !important;letter-spacing:normal !important;
}
/* sul telefono il titolo della testata sta su una riga */
@media (max-width:560px){
  ${B} ${TESTATA} .dm-page-mast-title{font-size:24px !important}
}
/* il titolo delle Stanze, come gli altri */
${B} body .dm-stanze-indice-testa h1{
  font-family:'Inter',system-ui,sans-serif !important;font-size:20px !important;font-weight:800 !important;
  letter-spacing:-.02em !important;text-transform:none !important;
}

/* ═══ Elettrodomestici, Sicurezza, Impostazioni ═══ */
/* l'apparecchio su un fondo calmo, lo stesso acceso o spento: lo stato lo dice
 * la parola accanto al nome */
${B} ${ELETTRODOMESTICI} .dm-ap-card{
  border:1px solid var(--dm-asp-filo) !important;border-radius:var(--dm-asp-angolo) !important;
  box-shadow:var(--dm-asp-ombra) !important;background:var(--card-bg) !important;
}
${B} ${ELETTRODOMESTICI} .dm-ap-hero{background:color-mix(in srgb,var(--text) 4%,var(--card-bg)) !important}
${B} ${ELETTRODOMESTICI} ${RIQUADRI_DEGLI_APPARECCHI}{background:color-mix(in srgb,var(--text) 3%,var(--card-bg)) !important}
${B} ${ELETTRODOMESTICI} .dm-ap-badge{
  text-transform:lowercase !important;letter-spacing:normal !important;font-size:11px !important;font-weight:600 !important;
}
${B} ${ELETTRODOMESTICI} .dm-ap-badge::first-letter{text-transform:uppercase !important}
${B} ${ELETTRODOMESTICI} ${ETICHETTE_DEGLI_APPARECCHI}{
  font-size:11.5px !important;font-weight:600 !important;letter-spacing:normal !important;text-transform:none !important;
}
${B} ${ELETTRODOMESTICI} ${NUMERI_DEGLI_APPARECCHI}{
  font-family:'Inter',system-ui,sans-serif !important;font-weight:700 !important;letter-spacing:-.02em !important;
}
/* l'antifurto: niente caratteri a macchina, lo stato come una parola */
${B} ${SICUREZZA} .dm-sec-shell{--dm-sec-mono:'Inter',system-ui,sans-serif}
${B} ${SICUREZZA} ${DIDASCALIE_DELL_ANTIFURTO}{font-size:12px !important;font-weight:500 !important}
${B} ${SICUREZZA} #alarm-state-text-new{
  font-family:'Inter',system-ui,sans-serif !important;font-weight:800 !important;letter-spacing:-.02em !important;
  text-transform:lowercase !important;display:inline-block;
}
${B} ${SICUREZZA} #alarm-state-text-new::first-letter{text-transform:uppercase !important}
${B} ${SICUREZZA} .dm-sec-cctv-head h3{
  font-family:'Inter',system-ui,sans-serif !important;font-weight:700 !important;letter-spacing:-.01em !important;
}
/* le Impostazioni: il titolo come le altre testate */
${B} ${IMPOSTAZIONI} .cfg-hero-title{
  font-family:'Inter',system-ui,sans-serif !important;font-weight:800 !important;letter-spacing:-.02em !important;
  text-transform:lowercase !important;display:inline-block;
}
${B} ${IMPOSTAZIONI} .cfg-hero-title::first-letter{text-transform:uppercase !important}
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
