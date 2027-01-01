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
 * Dalla 2.0 e' acceso di serie. Chi preferisce la plancia di prima sceglie
 * «Classico» nel Config, accanto al tema: la scelta sta nella chiave
 * `cd_aspetto` di questo schermo («classico», o niente per «tenue»), come il
 * tema, e la cambia anche l'evento `dashboardmodern:aspetto`. Tocca solo
 * l'aspetto: nessun comando cambia. */
import { oggettoWidget } from "../core/oggetti-widget.js";
import { mezzoInPagina } from "./auto-termica-section.js";
import { doc, esc, installStyle, planciaVisibile, root, t } from "./shared.js";

export const CHIAVE_DELL_ASPETTO = "cd_aspetto";
export const ASPETTI = Object.freeze(["tenue"]);
/** L'aspetto di serie, quando su questo schermo non si e' scelto niente. */
export const ASPETTO_DI_SERIE = "tenue";
/** La plancia di prima, scelta apposta. */
export const CLASSICO = "classico";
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
  ":is(.dm-lucip-card,.dm-cl-card,.flow-stage,.dm-lucip-kpi,.dm-lucip-bulk,.dm-cl-kpi,.dm-cl-bulk)";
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
/* i numeri del flusso dell'energia: col carattere di sempre (vedi «i caratteri») */
const NUMERI_DEL_FLUSSO = ".flow-stage span:not(.dual-val)";
/* le etichette che la plancia di oggi scrive spaziate e in maiuscolo */
const SCRITTE_SPAZIATE = ":is(.dm-trend-kicker,.dm-tapp-room)";
const ETICHETTE_DEL_SERVER = ":is(.srv-temp-title,.srv-tel-lbl,.srv-status-lbl)";
const SERVER = "body #page-server#page-server";
/* le parole che arrivano gia' in maiuscolo: si leggono come le altre */
const PAROLE_GRIDATE =
  ":is(#v-srv-net-status,#v-srv-net-status2,#v-srv-inv-status,#page-server .srv-status-val,#page-automazioni-casa .tag)";
const STATO_DEL_SOLARE = "#page-boiler .state";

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
/* il ritocco delle Finestre scrive l'angolo sulla scheda: lo legge da qui */
${B} #page-tapparelle{--dm-tapp-angolo:var(--dm-asp-angolo)}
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
/* l'alone resta solo dove serve: dietro la tessera che chiede attenzione */
${B} ${TESSERE} .dm-tile:not([data-alert="true"]) .dm-tile-alone{display:none !important}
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
/* Le tessere restano sulle colonne di sempre (auto-fill, le stesse della
 * fila delle persone): allargate a tutta la riga si sfalsavano dalle card
 * delle persone sopra, e la Home tornava «montata storta». */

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
  background:none !important;font-size:clamp(28px,3.4vw,40px) !important;letter-spacing:-.01em !important;text-shadow:none !important;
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
/* Le pillole compatte tengono le loro misure: nome e numero su due righe
 * dentro 52 pixel. Col numero a 30 pixel la pillola cresceva a 67 e la
 * compatta non era piu' compatta. Il nome, senza maiuscoletto, sale a 11. */
${B} #dm-widgets[data-dm-compatto="sempre"] .dm-tile-value{font-size:15.5px !important;font-weight:800 !important}
${B} #dm-widgets[data-dm-compatto="sempre"] .dm-tile-unit{font-size:9.5px !important}
${B} #dm-widgets[data-dm-compatto="sempre"] .dm-tile-label{font-size:11px !important}
@media (max-width:520px){
  ${B} #dm-widgets[data-dm-compatto="auto"] .dm-tile-value{font-size:15.5px !important;font-weight:800 !important}
  ${B} #dm-widgets[data-dm-compatto="auto"] .dm-tile-unit{font-size:9.5px !important}
  ${B} #dm-widgets[data-dm-compatto="auto"] .dm-tile-label{font-size:11px !important}
}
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
/* i balconi restano tratteggiati: si vede che stanno fuori dalla media */
${B} ${TEMPERATURE} .temp-card[data-dm-fuori="true"]{border-style:dashed !important}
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

/* ═══ una pagina come l'altra ═══ */
${B} ${NUMERI_DEL_FLUSSO}{font-family:'DM Oswald',sans-serif !important}
${B} body ${SCRITTE_SPAZIATE}{letter-spacing:normal !important;text-transform:none !important}
${B} body ${PAROLE_GRIDATE}{text-transform:lowercase !important;letter-spacing:normal !important;display:inline-block}
${B} body ${PAROLE_GRIDATE}::first-letter{text-transform:uppercase !important}
${B} body ${STATO_DEL_SOLARE}{text-transform:lowercase !important;letter-spacing:normal !important}
${B} body ${STATO_DEL_SOLARE}::first-letter{text-transform:uppercase !important}
/* il Server scrive le sue etichette con una regola sull'identificativo */
${B} ${SERVER} ${ETICHETTE_DEL_SERVER}{letter-spacing:normal !important;text-transform:none !important;font-size:11.5px !important}
/* la telecamera che aspetta l'immagine lo dice con calma */
${B} body .dm-cam-feed::after{text-transform:none !important;letter-spacing:.02em !important}
/* le stanze delle Temperature: il nome alla misura degli altri pulsanti */
${B} #dm-beta16-temperature-tabs .dm-beta27-temperature-tab > span{font-size:13px !important;letter-spacing:normal !important}
`;

/* ── i caratteri ─────────────────────────────────────────────────────────── */

/* «Devono essere tutte omogenee»: la plancia di oggi scrive i numeri e molti
 * titoli col carattere stretto (Oswald, in quasi quattrocento posti) e alcune
 * didascalie con quello da terminale (Share Tech Mono). Con l'aspetto acceso
 * quei due nomi portano ai file di Inter: una regola sola al posto di
 * quattrocento, e niente da rincorrere quando una sezione ne aggiunge uno.
 * Il flusso dell'energia resta com'e': i suoi numeri passano a un nome
 * proprio («DM Oswald») che porta ai file veri di Oswald. */
const SOTTOINSIEMI = Object.freeze([
  [
    "latin",
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  ],
  [
    "latin-ext",
    "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
  ],
  ["cyrillic", "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116"],
  ["cyrillic-ext", "U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F"],
  [
    "vietnamese",
    "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB",
  ],
]);
/* [nome chiesto, peso chiesto, file, peso del file] */
const SCAMBI = Object.freeze([
  ["Oswald", 500, "inter", 700],
  ["Oswald", 700, "inter", 800],
  ["Share Tech Mono", 400, "inter", 400],
  ["Share Tech Mono", 700, "inter", 700],
  ["DM Oswald", 500, "oswald", 500],
  ["DM Oswald", 700, "oswald", 700],
]);
const CARATTERI_ID = "dm-nuovo-aspetto-caratteri";

/** Le regole dei caratteri, coi file nella cartella `cartella` (un indirizzo
 * che finisce con «/»). Vuoto se la cartella non e' un indirizzo buono. */
export function caratteriDellAspetto(cartella) {
  if (typeof cartella !== "string" || !/^(https?:|\.{0,2}\/)[^"'()\s]*\/$/.test(cartella))
    return "";
  return SCAMBI.flatMap(([nome, peso, file, pesoDelFile]) =>
    SOTTOINSIEMI.map(
      ([parte, intervallo]) =>
        `@font-face{font-family:'${nome}';font-style:normal;font-display:swap;font-weight:${peso};` +
        `src:url(${cartella}${file}-${parte}-${pesoDelFile}-normal.woff2) format('woff2');unicode-range:${intervallo}}`,
    ),
  ).join("\n");
}

/* La cartella dei caratteri e' accanto al foglio che li dichiara: cosi' vale
 * nella plancia, dentro Home Assistant e sul pannello, ovunque sia servita. */
function cartellaDeiCaratteri() {
  const foglio = doc?.querySelector?.('link[href*="caratteri.css"]');
  if (!foglio?.href) return "";
  try {
    return new URL("fonts/", foglio.href).href;
  } catch {
    return "";
  }
}

function mettiICaratteri() {
  if (!doc || doc.getElementById(CARATTERI_ID)) return;
  const regole = caratteriDellAspetto(cartellaDeiCaratteri());
  if (!regole) return;
  const foglio = doc.createElement("style");
  foglio.id = CARATTERI_ID;
  foglio.textContent = regole;
  (doc.head || doc.documentElement).appendChild(foglio);
}

/* ── il comportamento ────────────────────────────────────────────────────── */

function coloreDellaPaginaAttiva() {
  const pagina = doc?.querySelector?.(".page.active");
  const testata = pagina?.querySelector?.(".dm-page-mast");
  const tinta = testata ? String(testata.style.getPropertyValue("--dm-mast-a") || "").trim() : "";
  return /^\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}$/.test(tinta) ? tinta : COLORE_DI_CASA;
}

function eUnaMotoInPagina() {
  try {
    return mezzoInPagina() === "moto";
  } catch (_errore) {
    return false;
  }
}

function decora() {
  if (!doc || !state.aspetto) return;
  const html = doc.documentElement;
  const tinta = coloreDellaPaginaAttiva();
  if (html.style.getPropertyValue("--dm-sez") !== tinta) html.style.setProperty("--dm-sez", tinta);
  for (const testata of doc.querySelectorAll(".dm-page-mast")) {
    const diPagina = OGGETTO_DELLA_PAGINA[testata.getAttribute("data-dm-page-mast") || ""];
    if (!diPagina) continue;
    /* La pagina del veicolo disegna quello che c'e': con una moto in uso il
     * titolo dice «Moto», e accanto non ci sta un'automobilina. */
    const chiave = diPagina === "ev" && eUnaMotoInPagina() ? "moto" : diPagina;
    let posto = testata.querySelector(":scope > .dm-asp-ogg");
    if (posto && (posto.dataset.dmOggetto || diPagina) === chiave) continue;
    if (!posto) {
      posto = doc.createElement("span");
      posto.className = "dm-asp-ogg";
      posto.setAttribute("aria-hidden", "true");
      testata.appendChild(posto);
    }
    posto.dataset.dmOggetto = chiave;
    posto.innerHTML = oggettoWidget(chiave, "", `asp-mast-${chiave}`);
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
  doc.getElementById(CARATTERI_ID)?.remove();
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
  /* Sotto il pannello a muro (o con la plancia da parte) non c'e' niente da
   * decorare che si veda: ogni tocco sul muro e ogni stato di casa facevano
   * cercare due volte in tutto il documento. Tolto il muro arriva un
   * «states-ready», e si ripassa. */
  if (!planciaVisibile()) return;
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
    mettiICaratteri();
    decora();
    prossimoGiro();
  } else togli();
  return v;
}

/** L'aspetto per quello che e' scritto su questo schermo: niente vuol dire
 *  quello di serie, «classico» la plancia di prima. */
export function aspettoDaRicordo(scritto) {
  const v = String(scritto ?? "")
    .trim()
    .toLowerCase();
  if (!v) return ASPETTO_DI_SERIE;
  if (v === CLASSICO) return "";
  /* Un nome che non c'e' piu' (le proposte scartate) torna a quello di serie. */
  return aspettoValido(v) || ASPETTO_DI_SERIE;
}

function leggiLAspetto() {
  try {
    return aspettoDaRicordo(root.localStorage?.getItem(CHIAVE_DELL_ASPETTO));
  } catch {
    return ASPETTO_DI_SERIE;
  }
}

/** Sceglie l'aspetto su questo schermo: «tenue» o «classico». */
export function scegliLAspetto(scelto) {
  const v = aspettoValido(scelto);
  try {
    if (v === ASPETTO_DI_SERIE) root.localStorage?.removeItem(CHIAVE_DELL_ASPETTO);
    else if (v) root.localStorage?.setItem(CHIAVE_DELL_ASPETTO, v);
    else root.localStorage?.setItem(CHIAVE_DELL_ASPETTO, CLASSICO);
  } catch {
    /* senza memoria l'aspetto vale finche' la pagina e' aperta */
  }
  applicaLAspetto(v);
  segnaLaScelta(v);
  return v;
}

/* La scelta nel Config, sotto il tema: «Tenue» e «Classico». Si mette una
 * volta sola, accanto alla scheda del tema, quando il Config c'e'. */
function segnaLaScelta(v = state.aspetto) {
  doc?.querySelectorAll?.("[data-dm-aspetto-opt]").forEach((tasto) => {
    tasto.classList.toggle("active", tasto.dataset.dmAspettoOpt === (v || CLASSICO));
  });
}

function mettiLaScelta() {
  const tema = doc?.getElementById?.("theme-seg")?.closest?.(".cfg-card");
  if (!tema || doc.querySelector?.("[data-dm-aspetto-opt]")) return false;
  const scheda = doc.createElement("div");
  scheda.className = "cfg-card cfg-card-theme";
  scheda.dataset.dmAspettoScheda = "true";
  scheda.innerHTML = `<div class="cfg-card-ico" style="--cc-rgb: 100,116,139;">✨</div>
    <div class="cfg-card-txt">
      <div class="cfg-card-nm">${esc(t("Stile", "Style"))}</div>
      <div class="cfg-card-ds">${esc(t("Lo stile della plancia su questo dispositivo", "The dashboard style on this device"))}</div>
      <div class="theme-seg">
        <button type="button" class="theme-opt" data-dm-aspetto-opt="tenue"><span class="theme-opt-ico">✨</span><span>${esc(t("Tenue (2.0)", "Soft (2.0)"))}</span></button>
        <button type="button" class="theme-opt" data-dm-aspetto-opt="${CLASSICO}"><span class="theme-opt-ico">🏠</span><span>${esc(t("Classico", "Classic"))}</span></button>
      </div>
    </div>`;
  tema.after(scheda);
  segnaLaScelta();
  return true;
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
    scegliLAspetto(evento?.detail?.aspetto);
  });
  doc.addEventListener("click", (evento) => {
    const tasto = evento.target?.closest?.("[data-dm-aspetto-opt]");
    if (!tasto) return;
    evento.preventDefault();
    root.navigator?.vibrate?.(8);
    scegliLAspetto(tasto.dataset.dmAspettoOpt);
  });
  mettiLaScelta();
  /* Il Config puo' nascere dopo: la scelta si mette quando compare. */
  for (const evento of ["dashboardmodern:editor-rendered", "dashboardmodern:page-changed"])
    root.addEventListener?.(evento, () => mettiLaScelta());
  return true;
}
