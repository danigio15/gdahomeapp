/* La pagina Configurazione: le due porte, l'aspetto, l'aiuto.
 *
 * «Integrazioni non lo volevo in configura entità, ma fuori. E rifai anche
 * graficamente questa pagina.»
 *
 * La pagina nasce nel guscio (`#page-config`) e ci scrivono in tanti: il tema
 * e la barra sono suoi, le tavolozze e lo stile li mettono le loro sezioni, le
 * segnalazioni e l'assistenza le loro tessere, l'app il suo ☰ nell'insegna.
 * Qui non si sposta e non si rifà niente di tutto questo: si aggiungono la
 * tessera delle Integrazioni e i due titoletti, e l'ordine e la veste li dà il
 * foglio di stile. Chi arriva dopo trova la griglia dove l'ha sempre trovata.
 */
import { AREE } from "../core/config-nuovo.js";
import { TAVOLOZZE } from "../core/tavolozze.js";
import {
  apriLeIntegrazioni,
  integrazioniInBreve,
  quandoCambianoLeIntegrazioni,
} from "./integrazioni-section.js";
import { doc, esc, installStyle, root, t } from "./shared.js";

const KEY = "__DASHBOARDMODERN_PAGINA_CONFIGURAZIONE__";
const state = (root[KEY] ||= { installed: false });

const P = "html body #page-config";
const B = "dm-pc";

const pagina = () => doc?.getElementById?.("page-config") || null;
const griglia = () => pagina()?.querySelector?.(".cfg-grid") || null;

/* Le due porte hanno lo stesso disegno: il segno, il nome, a cosa serve, e in
 * fondo cosa c'è dentro. */
function portaMarkup({ glifo, nome, scopo, segni, righe = [] }) {
  return `<span class="${B}-cima"><span class="${B}-glifo" aria-hidden="true">${esc(glifo)}</span><span class="${B}-freccia" aria-hidden="true">›</span></span>
    <span class="${B}-nome">${esc(nome)}</span>
    <span class="${B}-scopo">${esc(scopo)}</span>
    <span class="${B}-fondo"><span class="${B}-segni" aria-hidden="true">${segni.map((segno) => `<i>${esc(segno)}</i>`).join("")}</span>${
      righe.length
        ? `<span class="${B}-conti">${righe.map((riga) => `<em data-tono="${esc(riga.tono)}">${esc(riga.testo)}</em>`).join("")}</span>`
        : ""
    }</span>`;
}

function scrivi(nodo, markup) {
  if (nodo.__dmPagina === markup) return;
  nodo.innerHTML = markup;
  nodo.__dmPagina = markup;
}

function laPortaDelleIntegrazioni(dove) {
  let porta = doc.getElementById("dm-int-porta");
  if (!porta) {
    porta = doc.createElement("button");
    porta.type = "button";
    porta.id = "dm-int-porta";
    porta.className = `${B}-porta`;
    porta.addEventListener("click", () => {
      root.navigator?.vibrate?.(8);
      apriLeIntegrazioni();
    });
    dove.prepend(porta);
  }
  const breve = integrazioniInBreve();
  scrivi(
    porta,
    portaMarkup({
      glifo: "🔗",
      nome: t("Integrazioni", "Integrations"),
      scopo: t(
        "Collega alla casa auto, antifurto, inverter, elettrodomestici e tutto il resto.",
        "Connect cars, alarm, inverters, appliances and everything else to the house.",
      ),
      segni: breve.famiglie,
      righe: breve.righe,
    }),
  );
}

function laPortaDelleEntita() {
  const porta = doc.getElementById("srv-config-card");
  if (!porta) return;
  porta.classList.add(`${B}-porta`);
  if (!porta.hasAttribute("role")) {
    porta.setAttribute("role", "button");
    porta.tabIndex = 0;
    porta.addEventListener("keydown", (evento) => {
      if (evento.key !== "Enter" && evento.key !== " ") return;
      evento.preventDefault();
      porta.click();
    });
  }
  scrivi(
    porta,
    portaMarkup({
      glifo: "🧩",
      nome: t("Configura Entità", "Configure Entities"),
      scopo: t(
        "Cosa si vede nella plancia, sezione per sezione, e con quali entità.",
        "What the dashboard shows, section by section, and with which entities.",
      ),
      segni: AREE.map((area) => area.glifo),
    }),
  );
}

function titoletto(chiave, testo, prima) {
  const id = `${B}-titolo-${chiave}`;
  let nodo = doc.getElementById(id);
  if (!nodo) {
    nodo = doc.createElement("h3");
    nodo.id = id;
    nodo.className = `${B}-titolo`;
    nodo.dataset.parte = chiave;
    prima(nodo);
  }
  if (nodo.textContent !== testo) nodo.textContent = testo;
  return nodo;
}

/* Nell'app le segnalazioni e l'assistenza hanno la loro voce nel menu, e qui
 * le loro tessere non si vedono: un titolo sopra il niente nemmeno. */
function seVede(nodo) {
  return Boolean(nodo) && root.getComputedStyle?.(nodo)?.display !== "none";
}

export function ensureLaPaginaConfigurazione() {
  const dove = griglia();
  if (!dove) return false;
  pagina().dataset.dmPagina = "true";
  laPortaDelleIntegrazioni(dove);
  laPortaDelleEntita();
  const tema = doc.getElementById("theme-seg")?.closest?.(".cfg-card");
  if (tema) {
    tema.dataset.dmCarta = "tema";
    titoletto("aspetto", t("Aspetto", "Appearance"), (nodo) => tema.before(nodo));
  }
  const barra = doc.getElementById("nav-opt-auto")?.closest?.(".cfg-card");
  if (barra) barra.dataset.dmCarta = "barra";
  const aiuto = titoletto("aiuto", t("Aiuto", "Help"), (nodo) => dove.append(nodo));
  const niente = !["dm-tkt-card", "dm-chat-card"].some((id) => seVede(doc.getElementById(id)));
  if (aiuto.hidden !== niente) aiuto.hidden = niente;
  return true;
}

/* I colori veri di ogni tema, nella sua casella: si sceglie guardando. */
const PROVE = [
  ['[data-theme="light"]', "#eef2f7", "#ffffff", "#0284c7"],
  ['[data-theme="dark"]', "#0c1322", "#1b2540", "#7dd3fc"],
  ...TAVOLOZZE.map((una) => [
    `[data-dm-tavolozza-opt="${una.chiave}"]`,
    una.token["--bg-sculpted"],
    una.token["--card-bg"],
    una.token["--accent"],
  ]),
];

function installStili() {
  installStyle(
    `${B}-style`,
    `
    ${P} .cfg-hero{position:relative;overflow:hidden;border:0;border-radius:26px;padding:20px 24px;margin-bottom:16px;color:#f8fafc;
      background:radial-gradient(120% 180% at 0% 0%,#16407f 0%,transparent 52%),radial-gradient(110% 200% at 100% 100%,#5a3413 0%,transparent 48%),#060b18;
      box-shadow:0 16px 34px -18px rgba(6,11,24,.7)}
    ${P} .cfg-hero::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:1.5px;pointer-events:none;
      background:linear-gradient(100deg,#2f7df6,rgba(148,163,184,.25) 45%,#f59e0b);
      -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
    ${P} .cfg-hero-title{color:#fff!important;font-size:24px}
    ${P} .cfg-hero-sub{color:#b6c2d6;font-size:13px}
    ${P} .cfg-hero .gdahome-menu{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2);box-shadow:none}
    ${P} .cfg-hero .gdahome-menu span{background:#fff}

    ${P} .cfg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
    ${P} .cfg-grid>*{order:60;min-width:0;box-sizing:border-box}
    ${P} .cfg-grid>#dm-int-porta{order:10}
    ${P} .cfg-grid>#srv-config-card{order:11}
    ${P} .cfg-grid>.${B}-titolo{grid-column:1/-1}
    ${P} .cfg-grid>[data-parte="aspetto"]{order:20}
    ${P} .cfg-grid>[data-dm-carta="tema"]{order:21;grid-column:1/-1}
    ${P} .cfg-grid>[data-dm-aspetto-scheda]{order:22}
    ${P} .cfg-grid>[data-dm-carta="barra"]{order:23}
    ${P} .cfg-grid>[data-parte="aiuto"]{order:50}
    ${P} .cfg-grid:not(:has(#dm-chat-card))>#dm-tkt-card{grid-column:1/-1}
    ${P} .${B}-titolo{margin:10px 4px -2px;font-size:17px;font-weight:850;letter-spacing:-.015em;color:var(--text,#0f172a)}
    ${P} .${B}-titolo[hidden]{display:none}

    ${P} .${B}-porta{all:unset;box-sizing:border-box;order:10;cursor:pointer;position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:stretch;gap:0;
      min-width:0;padding:20px 20px 18px;border-radius:26px;border:1px solid var(--card-border,#e2e8f0);color:var(--text,#0f172a);text-align:left;font-family:inherit;
      --pc:#0ea5e9;--pc2:#2563eb;
      background:radial-gradient(130% 120% at 100% 0%,color-mix(in srgb,var(--pc) 20%,transparent),transparent 58%),var(--card-bg,#fff);
      box-shadow:var(--shadow-sculpted,0 4px 20px rgba(15,23,42,.08));transition:transform .18s,box-shadow .2s,border-color .2s}
    ${P} #srv-config-card.${B}-porta{--pc:#8b5cf6;--pc2:#6d28d9}
    ${P} .${B}-porta:hover{border-color:color-mix(in srgb,var(--pc) 55%,var(--card-border,#e2e8f0));transform:translateY(-2px)}
    ${P} .${B}-porta:active{transform:scale(.99)}
    ${P} .${B}-porta:focus-visible{outline:3px solid color-mix(in srgb,var(--pc) 45%,transparent);outline-offset:2px}
    ${P} .${B}-cima{display:flex;align-items:center;justify-content:space-between}
    ${P} .${B}-glifo{display:grid;place-items:center;width:54px;height:54px;border-radius:17px;font-size:26px;background:linear-gradient(145deg,var(--pc),var(--pc2));
      box-shadow:0 10px 20px -8px color-mix(in srgb,var(--pc2) 70%,transparent)}
    ${P} .${B}-freccia{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;padding-bottom:3px;box-sizing:border-box;font-size:22px;line-height:1;color:var(--pc2);background:color-mix(in srgb,var(--pc) 15%,transparent)}
    ${P} .${B}-nome{margin-top:16px;font-size:20px;font-weight:850;letter-spacing:-.02em;line-height:1.2}
    ${P} .${B}-scopo{margin-top:5px;font-size:14px;font-weight:500;line-height:1.45;color:var(--text-dim,#64748b)}
    ${P} .${B}-fondo{margin-top:auto;padding-top:16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 12px}
    ${P} .${B}-segni{display:flex}
    ${P} .${B}-segni i{display:grid;place-items:center;width:32px;height:32px;margin-left:-7px;border-radius:50%;font-style:normal;font-size:15px;
      background:var(--surface-2,#f1f5f9);border:2px solid var(--card-bg,#fff);box-sizing:border-box}
    ${P} .${B}-segni i:first-child{margin-left:-2px}
    ${P} .${B}-conti{display:flex;flex-wrap:wrap;gap:6px}
    ${P} .${B}-conti em{font-style:normal;padding:5px 10px;border-radius:99px;font-size:12.5px;font-weight:750;background:var(--surface-2,#f1f5f9);color:var(--text,#0f172a)}
    ${P} .${B}-conti em[data-tono="bene"]{background:#dcfce7;color:#166534}
    ${P} .${B}-conti em[data-tono="attesa"]{background:#fef3c7;color:#92400e}
    ${P} .${B}-conti em[data-tono="nuove"]{background:#e0f2fe;color:#075985}

    ${P} .cfg-card:not(.${B}-porta){border-radius:22px;padding:18px;gap:14px}
    ${P} .cfg-card-theme{align-items:flex-start}
    ${P} .cfg-card-ico{width:46px;height:46px;border-radius:14px;font-size:21px;box-shadow:none}
    ${P} .cfg-card-nm{font-size:16px;letter-spacing:-.01em}
    ${P} .cfg-card-ds{font-size:13px}
    ${P} .theme-seg{max-width:none;border-radius:16px;padding:4px;gap:4px}
    /* «Fissa» e «A scomparsa»: una sola accesa. Il guscio ha due segni, e uno
       dei due lo mette una volta e non lo toglie. */
    ${P} .theme-opt.nav-active:not(.active){background:transparent;box-shadow:none;color:var(--text-dim,#64748b)}
    ${P} .back-home-btn{margin-top:10px}
    ${P} .theme-opt{min-height:42px;border-radius:12px;font-size:13px}

    /* I temi: nove caselle uguali, ognuna coi suoi colori veri. */
    ${P} [data-dm-carta="tema"] .cfg-card-txt{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:10px 8px}
    ${P} [data-dm-carta="tema"] .cfg-card-txt>:is(.cfg-card-nm,.cfg-card-ds){grid-column:1/-1}
    ${P} [data-dm-carta="tema"] .cfg-card-ds{margin-top:-8px}
    ${P} [data-dm-carta="tema"] .theme-seg{display:contents}
    ${P} [data-dm-carta="tema"] .theme-opt{flex-direction:column;justify-content:flex-start;gap:7px;min-width:0;padding:5px 5px 8px;border-radius:16px;
      background:transparent;box-shadow:none;border:2px solid transparent;font-size:12.5px;line-height:1.2;color:var(--text,#0f172a)}
    ${P} [data-dm-carta="tema"] .theme-opt:hover{background:var(--surface-2,#f1f5f9)}
    ${P} [data-dm-carta="tema"] .theme-opt.active{border-color:#0ea5e9;background:color-mix(in srgb,#0ea5e9 10%,transparent);color:var(--text,#0f172a)}
    ${P} [data-dm-carta="tema"] .theme-opt-ico{--f:#eef2f7;--k:#fff;--a:#0284c7;position:relative;display:block;width:100%;height:54px;border-radius:11px;overflow:hidden;font-size:0;
      box-shadow:inset 0 0 0 1px rgba(100,116,139,.28);
      background:linear-gradient(var(--a),var(--a)) 9px 9px/38% 6px no-repeat,linear-gradient(var(--k),var(--k)) 9px 22px/calc(50% - 12px) 24px no-repeat,linear-gradient(var(--k),var(--k)) calc(100% - 9px) 22px/calc(50% - 12px) 24px no-repeat,var(--f)}
    ${PROVE.map(([chi, f, k, a]) => `${P} ${chi} .theme-opt-ico{--f:${f};--k:${k};--a:${a}}`).join("\n    ")}
    ${P} [data-theme="auto"] .theme-opt-ico{background:linear-gradient(115deg,#eef2f7 0 50%,#0c1322 50% 100%)}
    ${P} [data-theme="auto"] .theme-opt-ico::after{content:"";position:absolute;inset:16px 12px;border-radius:6px;background:linear-gradient(115deg,#fff 0 50%,#1b2540 50% 100%)}

    html[data-theme="dark"] ${P.slice(5)} .${B}-freccia{color:#e2e8f0}
    html[data-theme="dark"] ${P.slice(5)} .${B}-conti em[data-tono="bene"]{background:rgba(16,185,129,.18);color:#6ee7b7}
    html[data-theme="dark"] ${P.slice(5)} .${B}-conti em[data-tono="attesa"]{background:rgba(245,158,11,.18);color:#fcd34d}
    html[data-theme="dark"] ${P.slice(5)} .${B}-conti em[data-tono="nuove"]{background:rgba(14,165,233,.2);color:#7dd3fc}

    @media (max-width:680px){
      ${P} .cfg-hero{padding:16px;border-radius:22px;gap:13px}
      ${P} .cfg-hero-title{font-size:21px}
      ${P} .cfg-grid{grid-template-columns:minmax(0,1fr);gap:12px}
      ${P} .${B}-porta{padding:17px 17px 15px;border-radius:22px}
      ${P} .${B}-nome{margin-top:13px;font-size:19px}
      ${P} [data-dm-carta="tema"]{flex-direction:column}
      ${P} [data-dm-carta="tema"] .cfg-card-ico{display:none}
      ${P} [data-dm-carta="tema"] .cfg-card-txt{width:100%;grid-template-columns:repeat(3,minmax(0,1fr))}
    }
    `,
  );
}

export function installLaPaginaConfigurazione() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStili();
  const giro = () => {
    try {
      ensureLaPaginaConfigurazione();
    } catch (_errore) {}
  };
  quandoCambianoLeIntegrazioni(giro);
  for (const evento of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:page-changed",
  ])
    root.addEventListener?.(evento, giro);
  /* La linguetta Config, premuta qui o dall'app: le altre sezioni ci mettono
   * le loro tessere, e i conti si chiedono di nuovo. */
  doc.addEventListener("click", (evento) => {
    if (evento.target?.closest?.('[data-tab="config"]'))
      for (const attesa of [0, 300]) root.setTimeout?.(giro, attesa);
  });
  giro();
  return true;
}
