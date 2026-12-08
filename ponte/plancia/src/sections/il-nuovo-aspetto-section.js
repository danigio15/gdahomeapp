/* Il nuovo aspetto 2.0: tre stili da provare sopra la plancia di oggi.
 *
 * «Pensa ad un restyling grafico totale più bello di tutto, mostra sempre e
 * dimmi prima cosa vorresti fare con più possibilità.» Prima di rifare tutto
 * si sceglie la strada: qui ci sono tre direzioni, ognuna un foglio di stile
 * che si accende con `html[data-dm-stile="…"]` e lascia com'e' la plancia di
 * oggi quando non c'e'. Di serie e' spento: lo stile si sceglie con la chiave
 * `cd_stile` (o con l'evento `dashboardmodern:stile`), e senza scelta non
 * cambia niente per nessuno.
 *
 *  · «vetro»       vetro smerigliato su un cielo d'aurora, angoli morbidi,
 *                  titoli in minuscolo, la barra in basso che galleggia;
 *  · «essenziale»  carta e inchiostro: niente ombre ne' bagliori, righe
 *                  sottili, numeri grandi, un colore solo per cio' che e'
 *                  acceso;
 *  · «colore»      tessere piene, colorate per quello che fanno (luce ambra,
 *                  caldo arancio, freddo azzurro, energia verde), come i
 *                  widget del telefono.
 *
 * Tocca solo l'aspetto: nessun elemento si sposta di pagina e nessun
 * comando cambia. Quando la scelta sara' fatta, lo stile scelto diventa il
 * nuovo aspetto e gli altri due se ne vanno. */
import { doc, installStyle, root } from "./shared.js";

export const CHIAVE_DELLO_STILE = "cd_stile";
export const STILI = Object.freeze(["vetro", "essenziale", "colore"]);
const STYLE_ID = "dm-nuovo-aspetto-style";
const KEY = "__DASHBOARDMODERN_NUOVO_ASPETTO__";
const state = (root[KEY] ||= { installed: false });

/** Lo stile da usare: uno dei tre, oppure niente (la plancia di oggi). */
export function stileValido(valore) {
  const v = String(valore ?? "")
    .trim()
    .toLowerCase();
  return STILI.includes(v) ? v : "";
}

function leggiLoStile() {
  try {
    return stileValido(root.localStorage?.getItem(CHIAVE_DELLO_STILE));
  } catch {
    return "";
  }
}

/** Mette (o toglie) lo stile sulla pagina. */
export function applicaLoStile(stile, documento = doc) {
  const html = documento?.documentElement;
  if (!html) return "";
  const v = stileValido(stile);
  if (v) html.setAttribute("data-dm-stile", v);
  else html.removeAttribute("data-dm-stile");
  return v;
}

const V = 'html[data-dm-stile="vetro"]';
const E = 'html[data-dm-stile="essenziale"]';
const C = 'html[data-dm-stile="colore"]';
const SCURO = '[data-theme="dark"]';

/* Le superfici: la testata, le testate delle pagine, le tessere, i riquadri. */
const SUPERFICI = [
  "header",
  ".dm-page-mast",
  ".dm-tile",
  ".dm-lucip-card",
  ".dm-lucip-kpi",
  ".dm-lucip-bulk",
  ".dm-cl-card",
  ".dm-cl-kpi",
  ".dm-cl-bulk",
  ".dm-cl-switch",
  ".flow-stage",
  ".flow-view",
];
const su = (p) => SUPERFICI.map((s) => `${p} ${s}`).join(",");
const TITOLI = ["h1", "h2", "h3", ".dm-page-mast-title", ".brand-text h1"];
const ti = (p) => TITOLI.map((s) => `${p} ${s}`).join(",");

export const CSS = `
/* ───────────── comune ai tre: titoli e numeri ───────────── */
${ti(V)},${ti(E)},${ti(C)}{
  font-family:'Inter',system-ui,sans-serif !important;text-transform:none !important;
  letter-spacing:-.02em !important;font-weight:800 !important;
}
/* Un carattere solo: l'Inter anche per i numeri, che oggi sono in Oswald. */
${V} body *:not(svg):not(svg *),${E} body *:not(svg):not(svg *),${C} body *:not(svg):not(svg *){
  font-family:'Inter',system-ui,sans-serif !important;
}
${V} .dm-tile-value,${E} .dm-tile-value,${C} .dm-tile-value,
${V} .dm-cl-deg,${E} .dm-cl-deg,${C} .dm-cl-deg,
${V} .n-main,${E} .n-main,${C} .n-main,
${V} .dm-orologio-ora,${E} .dm-orologio-ora,${C} .dm-orologio-ora{
  font-variant-numeric:tabular-nums;letter-spacing:-.045em !important;font-weight:750 !important;
}
${V} .dm-page-mast-sub,${E} .dm-page-mast-sub,${C} .dm-page-mast-sub,
${V} .brand-text p,${E} .brand-text p,${C} .brand-text p{
  text-transform:none !important;letter-spacing:0 !important;font-weight:600 !important;
}

/* ───────────── «vetro» ───────────── */
${V}{
  --bg-sculpted:#e9eff7;--card-bg:rgba(255,255,255,.58);--card-glass:rgba(255,255,255,.58);
  --card-border:rgba(255,255,255,.75);--surface-2:rgba(255,255,255,.5);--surface-3:rgba(255,255,255,.4);
  --shadow-sculpted:0 10px 40px rgba(31,45,80,.10);--shadow-glass:0 10px 40px rgba(31,45,80,.10);
}
${V}${SCURO}{
  --bg-sculpted:#070b16;--card-bg:rgba(30,40,70,.42);--card-glass:rgba(30,40,70,.42);
  --card-border:rgba(255,255,255,.09);--surface-2:rgba(255,255,255,.06);--surface-3:rgba(255,255,255,.09);
  --shadow-sculpted:0 14px 44px rgba(0,0,0,.45);--shadow-glass:0 14px 44px rgba(0,0,0,.45);
}
${V} body,${V} .animated-mesh-bg{
  background:
    radial-gradient(60vw 50vh at 8% 0%,rgba(125,211,252,.55),transparent 70%),
    radial-gradient(55vw 55vh at 100% 20%,rgba(196,181,253,.55),transparent 70%),
    radial-gradient(70vw 60vh at 40% 110%,rgba(134,239,172,.45),transparent 70%),
    var(--bg-sculpted) !important;
  background-attachment:fixed !important;
}
${V}${SCURO} body,${V}${SCURO} .animated-mesh-bg{
  background:
    radial-gradient(60vw 50vh at 8% 0%,rgba(14,165,233,.28),transparent 70%),
    radial-gradient(55vw 55vh at 100% 20%,rgba(139,92,246,.30),transparent 70%),
    radial-gradient(70vw 60vh at 40% 110%,rgba(16,185,129,.22),transparent 70%),
    var(--bg-sculpted) !important;
  background-attachment:fixed !important;
}
${su(V)}{
  background:var(--card-bg) !important;border:1px solid var(--card-border) !important;
  -webkit-backdrop-filter:blur(22px) saturate(170%);backdrop-filter:blur(22px) saturate(170%);
  box-shadow:var(--shadow-sculpted) !important;border-radius:26px !important;
}
${V} .dm-tile-alone,${V} .dm-lucip-glow{opacity:.55}
${V} .dm-page-mast::after,${V} header::after{display:none !important}
${V} .dm-page-mast-title{color:var(--text) !important;-webkit-text-fill-color:currentColor !important;background:none !important}
${V} .brand-text h1{background:linear-gradient(120deg,#0ea5e9,#8b5cf6 55%,#10b981) !important;-webkit-background-clip:text !important;-webkit-text-fill-color:transparent !important}
${V} nav.tabs{
  background:rgba(255,255,255,.55) !important;border:1px solid rgba(255,255,255,.8) !important;
  -webkit-backdrop-filter:blur(26px) saturate(180%);backdrop-filter:blur(26px) saturate(180%);
  box-shadow:0 18px 50px rgba(31,45,80,.18) !important;border-radius:30px !important;
}
${V}${SCURO} nav.tabs{background:rgba(20,28,52,.55) !important;border-color:rgba(255,255,255,.1) !important;box-shadow:0 18px 50px rgba(0,0,0,.55) !important}
${V} nav.tabs .tab.active{background:rgba(255,255,255,.85) !important;color:#0f172a !important;border-radius:22px !important;box-shadow:0 6px 18px rgba(31,45,80,.15) !important}
${V}${SCURO} nav.tabs .tab.active{background:rgba(255,255,255,.14) !important;color:#fff !important}
${V} .sub-tab-btn,${V} .dm-casa-chip,${V} .dm-lucip-room-btn,${V} .back-home-btn{
  background:rgba(255,255,255,.5) !important;border:1px solid var(--card-border) !important;
  -webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-radius:999px !important;
}
${V}${SCURO} .sub-tab-btn,${V}${SCURO} .dm-casa-chip,${V}${SCURO} .dm-lucip-room-btn,${V}${SCURO} .back-home-btn{background:rgba(255,255,255,.06) !important}

/* ───────────── «essenziale» ───────────── */
${E}{
  --bg-sculpted:#f5f4f0;--card-bg:#ffffff;--card-glass:#ffffff;--card-border:rgba(20,20,20,.09);
  --surface-2:#f7f6f3;--surface-3:#efede8;--text:#141414;--text-dim:#6b6b66;
  --shadow-sculpted:none;--shadow-hover:none;--shadow-glass:none;--shadow-glass-strong:none;
}
${E}${SCURO}{
  --bg-sculpted:#0e0f11;--card-bg:#16171a;--card-glass:#16171a;--card-border:rgba(255,255,255,.08);
  --surface-2:#1b1c20;--surface-3:#222328;--text:#f2f2ef;--text-dim:#8e8e88;
}
${E} body,${E} .animated-mesh-bg{background:var(--bg-sculpted) !important}
${E} .animated-mesh-bg::before,${E} .animated-mesh-bg::after{display:none !important}
${su(E)}{
  background:var(--card-bg) !important;border:1px solid var(--card-border) !important;
  box-shadow:none !important;border-radius:18px !important;
  -webkit-backdrop-filter:none !important;backdrop-filter:none !important;
}
${E} .dm-tile-alone,${E} .dm-lucip-glow,${E} .dm-page-mast::after,${E} header::after{display:none !important}
${E} .dm-tile,${E} .dm-lucip-card,${E} .dm-cl-card{background-image:none !important}
${E} .dm-tile-chip,${E} .dm-lucip-orb,${E} .dm-cl-ic{box-shadow:none !important;background:var(--surface-3) !important;border:0 !important}
${E} .dm-lucip-orb{color:var(--text-dim) !important}
${E} .dm-lucip-card.is-on .dm-lucip-orb{background:rgba(245,158,11,.16) !important;color:#d97706 !important}
${E} .dm-lucip-orb svg{stroke:currentColor !important}
${E} .dm-page-mast-title,${E} .brand-text h1{color:var(--text) !important;-webkit-text-fill-color:currentColor !important;background:none !important}
${E} .dm-page-mast-title{font-size:clamp(30px,4vw,44px) !important;font-weight:750 !important}
${E} .dm-tile-value,${E} .dm-cl-deg,${E} .n-main{font-weight:300 !important}
${E} nav.tabs{
  background:var(--card-bg) !important;border:1px solid var(--card-border) !important;
  box-shadow:none !important;border-radius:18px !important;
}
${E} nav.tabs .tab.active{background:var(--text) !important;color:var(--bg-sculpted) !important;border-radius:12px !important;box-shadow:none !important}
${E} nav.tabs .tab.active,${E} nav.tabs .tab.active *{color:var(--bg-sculpted) !important;-webkit-text-fill-color:var(--bg-sculpted) !important}
${E} .sub-tab-btn,${E} .dm-casa-chip,${E} .dm-lucip-room-btn,${E} .back-home-btn,${E} .dm-cl-tab{
  background:transparent !important;border:1px solid var(--card-border) !important;box-shadow:none !important;border-radius:10px !important;
}
${E} .sub-tab-btn.active,${E} .dm-cl-tab.active{background:var(--text) !important;color:var(--bg-sculpted) !important;border-color:var(--text) !important}
${E} .section-title{letter-spacing:.08em !important}
${E} .dm-lucip-card.is-on{border-color:rgba(217,119,6,.55) !important}

/* ───────────── «colore» ───────────── */
${C}{
  --bg-sculpted:#eef0f4;--card-bg:#ffffff;--card-border:transparent;--surface-2:#f3f4f7;--surface-3:#e8eaf0;
  --shadow-sculpted:0 2px 0 rgba(15,23,42,.04);
}
${C}${SCURO}{
  --bg-sculpted:#000000;--card-bg:#1c1c1f;--card-border:transparent;--surface-2:#232327;--surface-3:#2c2c31;
  --shadow-sculpted:none;
}
${C} body,${C} .animated-mesh-bg{background:var(--bg-sculpted) !important}
${C} .animated-mesh-bg::before,${C} .animated-mesh-bg::after{display:none !important}
${su(C)}{
  background:var(--card-bg) !important;border:0 !important;box-shadow:var(--shadow-sculpted) !important;
  border-radius:28px !important;-webkit-backdrop-filter:none !important;backdrop-filter:none !important;
}
${C} .dm-tile-alone,${C} .dm-lucip-glow,${C} .dm-page-mast::after,${C} header::after{display:none !important}
${C} .dm-tile{min-height:150px}
${C} .dm-tile:nth-child(5n+1){background:linear-gradient(150deg,#fbbf24,#f59e0b) !important}
${C} .dm-tile:nth-child(5n+2){background:linear-gradient(150deg,#fb923c,#ea580c) !important}
${C} .dm-tile:nth-child(5n+3){background:linear-gradient(150deg,#a78bfa,#7c3aed) !important}
${C} .dm-tile:nth-child(5n+4){background:linear-gradient(150deg,#34d399,#059669) !important}
${C} .dm-tile:nth-child(5n+5){background:linear-gradient(150deg,#60a5fa,#2563eb) !important}
${C} .dm-tile,${C} .dm-tile *{color:#fff !important;-webkit-text-fill-color:#fff !important}
${C} .dm-tile:nth-child(5n+1),${C} .dm-tile:nth-child(5n+1) *{color:#3b2300 !important;-webkit-text-fill-color:#3b2300 !important}
${C} .dm-tile-chip{background:rgba(255,255,255,.28) !important;border:0 !important;box-shadow:none !important}
${C} .dm-lucip-card.is-on{background:linear-gradient(150deg,#fcd34d,#f59e0b) !important}
${C} .dm-lucip-card.is-on,${C} .dm-lucip-card.is-on *{color:#3b2300 !important}
${C} .dm-lucip-card.is-on .dm-lucip-orb{background:rgba(255,255,255,.4) !important;box-shadow:none !important}
${C} .dm-lucip-card.is-on .dm-lucip-badge{background:rgba(255,255,255,.35) !important;border-color:transparent !important}
${C} .dm-cl-card.is-on{background:linear-gradient(150deg,#fb923c,#ea580c) !important}
${C} .dm-cl-card.is-on,${C} .dm-cl-card.is-on *{color:#fff !important;-webkit-text-fill-color:#fff !important}
${C} .dm-cl-card.is-on .dm-cl-ic,${C} .dm-cl-card.is-on .dm-cl-state{background:rgba(255,255,255,.25) !important;border-color:transparent !important}
${C} .dm-cl-card.is-on button,${C} .dm-cl-card.is-on .dm-cl-timer,${C} .dm-cl-card.is-on .dm-cl-pills > *{background:rgba(255,255,255,.22) !important;border-color:rgba(255,255,255,.35) !important;box-shadow:none !important}
${C} .dm-cl-card.is-on .dm-cl-pwr{background:#fff !important}
${C} .dm-cl-card.is-on .dm-cl-pwr,${C} .dm-cl-card.is-on .dm-cl-pwr *{color:#ea580c !important;-webkit-text-fill-color:#ea580c !important}
${C} .dm-page-mast{background:transparent !important;box-shadow:none !important}
${C} .dm-page-mast-title{color:var(--text) !important;-webkit-text-fill-color:currentColor !important;background:none !important;font-size:clamp(32px,4.5vw,48px) !important}
${C} nav.tabs{background:var(--card-bg) !important;border:0 !important;border-radius:30px !important;box-shadow:0 10px 30px rgba(15,23,42,.12) !important}
${C}${SCURO} nav.tabs{box-shadow:0 10px 30px rgba(0,0,0,.6) !important}
${C} nav.tabs .tab.active{background:#2563eb !important;color:#fff !important;border-radius:22px !important;box-shadow:none !important}
${C} nav.tabs .tab.active *{color:#fff !important}
${C} .sub-tab-btn,${C} .dm-casa-chip,${C} .dm-lucip-room-btn,${C} .back-home-btn{background:var(--card-bg) !important;border:0 !important;box-shadow:none !important;border-radius:999px !important}
${C} .sub-tab-btn.active{background:#2563eb !important;color:#fff !important}

@media (max-width:640px){
  ${su(V)}{border-radius:22px !important}
  ${C} .dm-tile{min-height:132px}
}
`;

export function installIlNuovoAspetto() {
  if (state.installed || !doc) return false;
  state.installed = true;
  installStyle(STYLE_ID, CSS);
  applicaLoStile(leggiLoStile());
  root.addEventListener?.("dashboardmodern:stile", (evento) => {
    const scelto = stileValido(evento?.detail?.stile);
    try {
      if (scelto) root.localStorage?.setItem(CHIAVE_DELLO_STILE, scelto);
      else root.localStorage?.removeItem(CHIAVE_DELLO_STILE);
    } catch {
      /* senza memoria lo stile vale finche' la pagina e' aperta */
    }
    applicaLoStile(scelto);
  });
  root.addEventListener?.("storage", (evento) => {
    if (evento?.key === CHIAVE_DELLO_STILE) applicaLoStile(stileValido(evento.newValue));
  });
  return true;
}
