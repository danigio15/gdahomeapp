/* Il nuovo aspetto 2.0: tre vetri da provare sopra la plancia di oggi.
 *
 * «Pensa ad un restyling grafico totale più bello di tutto» e poi, visti i
 * primi tre: «basati su vetro e fammi qualche proposta più bella dove non
 * c'è effetto che è realizzato da AI». Quindi niente cielo d'aurora, niente
 * scritte sfumate di colore, niente bagliori attorno alle tessere: vetro
 * come quello vero, smerigliato, con la luce che viene dall'alto (un filo
 * chiaro sul bordo di sopra, l'ombra corta sotto), su un fondo di un colore
 * solo con la sua grana. Un colore d'accento, uno, per quello che si sceglie;
 * i colori delle cose (la luce ambra, il caldo arancio) restano i loro.
 *
 *  · «ghiaccio»  grigio freddo e vetro latte, accento blu acciaio;
 *  · «fume»      vetro fumé su grafite, accento ambra come una lampadina;
 *  · «sabbia»    vetro latte su sabbia calda, accento terracotta.
 *
 * Ognuno ha il chiaro e lo scuro. Si accende con `html[data-dm-stile="…"]`
 * (chiave `cd_stile` di questo schermo, o l'evento `dashboardmodern:stile`);
 * di serie e' spento e la plancia resta com'e'. Tocca solo l'aspetto: nessun
 * elemento si sposta e nessun comando cambia. */
import { doc, installStyle, root } from "./shared.js";

export const CHIAVE_DELLO_STILE = "cd_stile";
export const STILI = Object.freeze(["ghiaccio", "fume", "sabbia"]);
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

const G = "html[data-dm-stile]";
const SCURO = '[data-theme="dark"]';
const di = (nome) => `html[data-dm-stile="${nome}"]`;

/* La grana del fondo: un rumore fine, fermo, come la carta o l'intonaco.
 * E' quello che toglie al colore pieno l'aria da disegno fatto al computer. */
const GRANA = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .05 0'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>",
)}")`;

/* I colori di ogni vetro: fondo, vetro, bordo, il filo di luce, l'ombra, i
 * testi e l'accento. */
const TINTE = {
  ghiaccio: {
    chiaro: [
      "#e6eaee",
      "rgba(255,255,255,.64)",
      "rgba(255,255,255,.92)",
      "rgba(255,255,255,1)",
      "rgba(20,30,45,.14)",
      "#121820",
      "#5b6573",
      "#2d5bc4",
      "#ffffff",
      "rgba(255,255,255,.72)",
    ],
    scuro: [
      "#0f1216",
      "rgba(255,255,255,.045)",
      "rgba(255,255,255,.08)",
      "rgba(255,255,255,.11)",
      "rgba(0,0,0,.55)",
      "#edf0f4",
      "#8c95a2",
      "#86a8ff",
      "#0b1020",
      "rgba(255,255,255,.06)",
    ],
  },
  fume: {
    chiaro: [
      "#d9d7d2",
      "rgba(250,249,246,.58)",
      "rgba(255,255,255,.75)",
      "rgba(255,255,255,.95)",
      "rgba(30,25,20,.16)",
      "#1c1b19",
      "#6b6862",
      "#a8570e",
      "#ffffff",
      "rgba(255,255,255,.62)",
    ],
    scuro: [
      "#111111",
      "rgba(38,38,40,.62)",
      "rgba(255,255,255,.07)",
      "rgba(255,255,255,.10)",
      "rgba(0,0,0,.6)",
      "#f0eee9",
      "#9b978f",
      "#f0a63a",
      "#1a1206",
      "rgba(255,255,255,.06)",
    ],
  },
  sabbia: {
    chiaro: [
      "#ebe3d6",
      "rgba(255,252,246,.62)",
      "rgba(255,255,255,.85)",
      "rgba(255,255,255,1)",
      "rgba(60,40,20,.14)",
      "#241d16",
      "#7a6d5e",
      "#b0502a",
      "#ffffff",
      "rgba(255,255,255,.7)",
    ],
    scuro: [
      "#1a1613",
      "rgba(255,240,222,.05)",
      "rgba(255,236,214,.08)",
      "rgba(255,240,220,.10)",
      "rgba(0,0,0,.55)",
      "#f3ece2",
      "#a89a88",
      "#e48d60",
      "#1a0f08",
      "rgba(255,240,222,.06)",
    ],
  },
};
const NOMI_DELLE_TINTE = [
  "--bg-sculpted",
  "--vg-vetro",
  "--vg-bordo",
  "--vg-luce",
  "--vg-ombra",
  "--text",
  "--text-dim",
  "--vg-accento",
  "--vg-su-accento",
  "--vg-chip",
];
const tinta = (valori) =>
  NOMI_DELLE_TINTE.map((n, i) => `${n}:${valori[i]};`).join("") +
  "--card-bg:var(--vg-vetro);--card-glass:var(--vg-vetro);--card-border:var(--vg-bordo);--surface-2:var(--vg-chip);--surface-3:var(--vg-chip);";
const TOKEN = Object.entries(TINTE)
  .map(([nome, t]) => `${di(nome)}{${tinta(t.chiaro)}}\n${di(nome)}${SCURO}{${tinta(t.scuro)}}`)
  .join("\n");

/* Le superfici di vetro: la testata, le testate delle pagine, le tessere, i
 * riquadri. */
const SUPERFICI = [
  "header",
  ".dm-page-mast",
  ".dm-tile",
  /* le tessere di Home hanno le regole sotto un id: si va alla pari */
  ":is(#dm-widgets,#dm-widget-popup,#dm-casa-popup,#dm-qa-popup) .dm-tile",
  ".dm-lucip-card",
  ".dm-lucip-kpi",
  ".dm-lucip-bulk",
  ".dm-cl-card",
  ".dm-cl-kpi",
  ".dm-cl-bulk",
  ".dm-cl-switch",
  ".flow-stage",
];
const ogni = (lista) => lista.map((x) => `${G} ${x}`).join(",");
const PILLOLE = [
  ".sub-tab-btn",
  ".dm-casa-chip",
  ".dm-lucip-room-btn",
  ".back-home-btn",
  ".dm-cl-tab",
];
const BAGLIORI = [
  ".dm-tile-alone",
  ".dm-lucip-glow",
  ".dm-page-mast::after",
  "header::after",
  ".animated-mesh-bg::before",
  ".animated-mesh-bg::after",
];

/* Le icone della barra in basso, a linea, al posto delle emoji: la stessa
 * mano per tutte, il colore del testo (e quello dell'accento sulla scelta).
 * Le linguette senza disegno qui tengono la loro. */
const ICONE = {
  home: "M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z",
  energy: "M13 2.5 4.5 14H11l-1 7.5L18.5 10H12z",
  "appliances-main":
    "M5 3h14v18H5zM5 7.5h14M8 5.2h.01M11 5.2h.01M12 18a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  ev: "M5 16.5h14M6.5 16.5V19M17.5 16.5V19M4.5 16.5V12l2-5.5h11l2 5.5v4.5M4.5 12h15M8 14.2h.01M16 14.2h.01",
  boiler:
    "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8",
  clima: "M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.5 4.5 12 6.5l2.5-2M9.5 19.5l2.5-2 2.5 2",
  temp: "M14 14.6V5a2 2 0 0 0-4 0v9.6a4 4 0 1 0 4 0zM12 9v7",
  tapparelle: "M4 3.5h16v17H4zM4 8h16M4 12h16M4 16h16",
  irrigazione: "M12 3.5s6 6.4 6 10.7a6 6 0 0 1-12 0c0-4.3 6-10.7 6-10.7z",
  piscina:
    "M3 17c2 0 2-1.3 4.5-1.3S9.5 17 12 17s2-1.3 4.5-1.3S18.5 17 21 17M3 20.5c2 0 2-1.3 4.5-1.3S9.5 20.5 12 20.5s2-1.3 4.5-1.3 2 1.3 4.5 1.3M8 14V5a2 2 0 0 1 4 0M16 14V5a2 2 0 0 0-4 0M8 9h8",
  security: "M12 2.8 4.5 5.8v5.6c0 4.6 3.1 8.3 7.5 9.8 4.4-1.5 7.5-5.2 7.5-9.8V5.8z",
  server: "M3.5 4h17v12h-17zM8.5 20h7M12 16v4",
  config:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2.5v3M12 18.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M2.5 12h3M18.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1",
  luci: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z",
  stanze:
    "M4.5 11V8.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2V11M3 12.5a1.8 1.8 0 0 1 3.6 0V14h10.8v-1.5a1.8 1.8 0 0 1 3.6 0V18H3zM5 18v2M19 18v2",
  calendario: "M4 5h16v15.5H4zM4 9.5h16M8.5 3v4M15.5 3v4",
  rifiuti: "M4 6.5h16M9 6.5V4h6v2.5M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6",
  citofono: "M6 3h12v18H6zM12 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9.5 13h5M9.5 16h5",
  ups: "M3 7.5h16v9H3zM21 10.5v3M6.5 10.5h4v3h-4z",
};
const maschera = (d) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'><path d='${d}'/></svg>`,
  )}") center/contain no-repeat`;
const ICONE_CSS = Object.entries(ICONE)
  .map(
    ([tab, d]) =>
      `${G} nav.tabs .tab[data-tab="${tab}"] .icon{font-size:0 !important;color:inherit !important;width:24px;height:24px;display:inline-block;background:currentColor !important;-webkit-mask:${maschera(d)};mask:${maschera(d)}}`,
  )
  .join("\n");

export const CSS = `
${TOKEN}
/* il fondo: un colore, la luce dall'alto, la grana */
${G} body,${G} .animated-mesh-bg{
  background:${GRANA},linear-gradient(180deg,rgba(255,255,255,.38),rgba(255,255,255,0) 45%),var(--bg-sculpted) !important;
  background-attachment:fixed !important;
}
${G}${SCURO} body,${G}${SCURO} .animated-mesh-bg{
  background:${GRANA},linear-gradient(180deg,rgba(255,255,255,.035),rgba(255,255,255,0) 50%),var(--bg-sculpted) !important;
  background-attachment:fixed !important;
}
${ogni(BAGLIORI)}{display:none !important}

/* un carattere solo, e i titoli d'inchiostro */
${G} body *:not(svg):not(svg *){font-family:'Inter',system-ui,sans-serif !important}
${ogni(["h1", "h2", "h3", ".dm-page-mast-title", ".brand-text h1"])}{
  text-transform:none !important;letter-spacing:-.025em !important;font-weight:750 !important;
  color:var(--text) !important;-webkit-text-fill-color:currentColor !important;background:none !important;
}
${G} .dm-page-mast-title{font-size:clamp(26px,3.2vw,38px) !important}
${ogni([".dm-page-mast-sub", ".brand-text p"])}{text-transform:none !important;letter-spacing:0 !important;font-weight:550 !important;color:var(--text-dim) !important}
${ogni([".dm-tile-value", ".dm-cl-deg", ".n-main", ".dm-orologio-ora"])}{
  font-variant-numeric:tabular-nums;letter-spacing:-.035em !important;font-weight:650 !important;
}

/* il vetro */
${ogni(SUPERFICI)}{
  background:var(--vg-vetro) !important;background-image:none !important;
  border:1px solid var(--vg-bordo) !important;border-radius:22px !important;
  box-shadow:inset 0 1px 0 var(--vg-luce),0 1px 2px var(--vg-ombra),0 14px 34px -18px var(--vg-ombra) !important;
  -webkit-backdrop-filter:blur(20px) saturate(125%) !important;backdrop-filter:blur(20px) saturate(125%) !important;
}
${ogni([".dm-tile-chip", ".dm-lucip-orb", ".dm-cl-ic", ".dm-casa-chip .dm-casa-pastiglia"])}{
  background:var(--vg-chip) !important;border:1px solid var(--vg-bordo) !important;box-shadow:inset 0 1px 0 var(--vg-luce) !important;
}

/* le cose accese tengono il loro colore, senza alone */
${G} .dm-lucip-card.is-on{border-color:rgba(217,119,6,.42) !important}
${G} .dm-lucip-card.is-on .dm-lucip-orb{background:rgba(245,158,11,.16) !important;border-color:rgba(217,119,6,.35) !important}
${G} .dm-cl-card.is-on{border-color:rgba(234,88,12,.4) !important}
${ogni([".dm-cl-tab.active", ".dm-lucip-orb", ".dm-cl-pwr", ".dm-tile"])}{filter:none !important}
${G} .dm-cl-tab.active{box-shadow:none !important}

/* le pillole, e quella scelta col colore d'accento */
${ogni(PILLOLE)}{
  background:var(--vg-chip) !important;border:1px solid var(--vg-bordo) !important;border-radius:999px !important;
  box-shadow:inset 0 1px 0 var(--vg-luce) !important;-webkit-backdrop-filter:blur(12px) !important;backdrop-filter:blur(12px) !important;
}
${G} .sub-tab-btn.active{background:var(--vg-accento) !important;border-color:transparent !important;color:var(--vg-su-accento) !important;box-shadow:none !important}

/* la barra in basso: una lastra sola, la linguetta scelta d'accento */
${G}:root nav.tabs,${G}:root body nav.tabs.bottom-nav-bar.bottom-nav-bar{
  background:var(--vg-vetro) !important;
  background:color-mix(in srgb,var(--bg-sculpted) 82%,transparent) !important;border:1px solid var(--vg-bordo) !important;border-radius:26px !important;
  box-shadow:inset 0 1px 0 var(--vg-luce),0 18px 40px -16px var(--vg-ombra) !important;
  -webkit-backdrop-filter:blur(26px) saturate(130%) !important;backdrop-filter:blur(26px) saturate(130%) !important;
}
${G} nav.tabs .tab.active{background:var(--vg-accento) !important;border-radius:18px !important;box-shadow:none !important}
${G} nav.tabs .tab.active,${G} nav.tabs .tab.active *{color:var(--vg-su-accento) !important;-webkit-text-fill-color:var(--vg-su-accento) !important}
${G} .section-title{letter-spacing:.06em !important}

${ICONE_CSS}
${Object.keys(ICONE)
  .map((tab) => `${G} nav.tabs .tab[data-tab="${tab}"] .icon > *`)
  .join(",")}{display:none !important}
${G} nav.tabs .tab .text{letter-spacing:.02em !important}
${G} nav.tabs .tab .icon{filter:none !important;transform:none !important}

/* la grana delle tessere di Home: sotto il vetro ne basta un filo */
${G} :is(#dm-widgets,#dm-widget-popup,#dm-casa-popup,#dm-qa-popup) .dm-tile::before{opacity:.1 !important}

/* la lampadina accesa, del suo colore */
${G} .dm-lucip-card.is-on .dm-lucip-orb{color:#d97706 !important}
${G}${SCURO} .dm-lucip-card.is-on .dm-lucip-orb{color:#f5b041 !important}
${G} .dm-lucip-orb svg{stroke:currentColor !important}

@media (max-width:640px){
  ${ogni(SUPERFICI)}{border-radius:20px !important}
  ${G} nav.tabs{border-radius:22px 22px 0 0 !important}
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
