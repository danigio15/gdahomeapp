/* La pagina Auto del muro, disegnata: la ricarica dell'auto elettrica.
 *
 * A sinistra (o in alto, sul tablet in verticale e sul pannello quadrato)
 * l'auto attaccata alla sua colonnina, con la batteria grande, l'autonomia,
 * lo stato e le misure della ricarica; a destra i tasti, grandi per il dito:
 * avvia o ferma, la corrente, la modalita', il limite. Ci sono solo i pezzi
 * che hanno un'entita': con la sola batteria e l'interruttore la pagina e'
 * l'auto e un tasto.
 *
 * Cosa si legge e cosa parte col tocco lo decide il nucleo
 * (`core/la-ricarica-al-muro.js`); qui si disegna e basta.
 *
 * ── Il movimento ────────────────────────────────────────────────────────
 *
 * Uno solo: mentre carica, i trattini nel cavo scorrono verso l'auto. E' un
 * `transform` su un pezzo piccolo, che il browser muove senza ridisegnare la
 * pagina — niente JavaScript a ogni fotogramma — e si ferma da solo quando
 * la carica si ferma (il pezzo non c'e' piu'), con «riduci animazioni» e sul
 * pannello leggero. */
import { durataInParole } from "../core/il-tempo-della-ricarica.js";
import { tappeDelNumero } from "../core/la-ricarica-al-muro.js";
import { oggettoWidget } from "../core/oggetti-widget.js";
import { clean, esc, locale, t } from "./shared.js";

/* I colori dello stato: il cavo, la luce della colonnina, la barra della
 * batteria e la pastiglia. */
const COLORE_DELLO_STATO = Object.freeze({
  carica: "#10b981",
  collegata: "#0ea5e9",
  completa: "#22c55e",
  scollegata: "#94a3b8",
  ferma: "#f59e0b",
  guasto: "#ef4444",
  "": "#94a3b8",
});

const PAROLE_DELLO_STATO = () => ({
  carica: t("In carica", "Charging"),
  collegata: t("Collegata", "Plugged in"),
  completa: t("Carica completa", "Fully charged"),
  scollegata: t("Scollegata", "Unplugged"),
  ferma: t("Non in carica", "Not charging"),
  guasto: t("Errore della colonnina", "Charger error"),
});

/* Le modalita' che si riconoscono, col loro nome e il loro colore; le altre
 * si scrivono come le scrive la colonnina. */
const MODALITA = () => ({
  spenta: [t("Spenta", "Off"), "#64748b"],
  sole: [t("Solare", "Solar"), "#f59e0b"],
  minsole: [t("Min + solare", "Min + solar"), "#eab308"],
  veloce: [t("Veloce", "Fast"), "#0ea5e9"],
  programmata: [t("Programmata", "Scheduled"), "#8b5cf6"],
  intelligente: [t("Intelligente", "Smart"), "#10b981"],
  eco: [t("Eco", "Eco"), "#22c55e"],
  normale: [t("Normale", "Normal"), "#64748b"],
});

const numero = (valore, cifre = 0) =>
  Number(valore).toLocaleString(locale(), {
    minimumFractionDigits: 0,
    maximumFractionDigits: cifre,
  });

const parolaDellaModalita = (voce) => {
  const nota = MODALITA()[voce.chiave];
  if (nota) return nota;
  const testo = clean(voce.id).replace(/[_-]+/g, " ");
  return [testo.charAt(0).toLocaleUpperCase(locale()) + testo.slice(1), "#64748b"];
};

/* ── l'auto e la sua colonnina ───────────────────────────────────────────
 *
 * Un disegno solo, di fianco: la colonnina a muro con la sua luce, il cavo,
 * l'auto con la striscia della batteria sotto le porte. Lo stato cambia i
 * colori (`--ev`) e il cavo: dentro la presa dell'auto se e' collegata,
 * appeso alla colonnina se no. Gli identificatori delle sfumature portano il
 * nome di chi disegna: il pannello e l'anteprima del config possono stare
 * nella stessa pagina. */
function disegnoDellAuto({ dove, stato, batteria }) {
  const g = (nome) => `mu-ev-${dove}-${nome}`;
  const attaccata = stato && stato !== "scollegata";
  const pieno = Number.isFinite(batteria) ? Math.max(0, Math.min(100, batteria)) : 0;
  const cavo = attaccata
    ? `<path d="M29 87C29 118 40 128 58 128H116C128 128 132 114 133 96" class="mu-ev-cavo"/>
       <rect x="127.5" y="84" width="11" height="14" rx="3.5" fill="url(#${g("box")})" stroke="#0b1220" stroke-opacity=".35"/>`
    : `<path d="M29 87C28 112 50 116 52 101V92" class="mu-ev-cavo"/>
       <rect x="47" y="80" width="10" height="13" rx="3.5" fill="url(#${g("box")})" stroke="#0b1220" stroke-opacity=".35"/>`;
  return `<svg class="mu-ev-svg" viewBox="0 0 360 150" aria-hidden="true">
    <defs>
      <linearGradient id="${g("auto")}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" class="mu-ev-s1"/><stop offset=".55" class="mu-ev-s2"/><stop offset="1" class="mu-ev-s3"/></linearGradient>
      <linearGradient id="${g("vetro")}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#cfe8f7"/><stop offset="1" stop-color="#5b7a95"/></linearGradient>
      <linearGradient id="${g("box")}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" class="mu-ev-b1"/><stop offset="1" class="mu-ev-b2"/></linearGradient>
      <radialGradient id="${g("cerchio")}" cx=".4" cy=".35" r=".7">
        <stop offset="0" stop-color="#e2e8f0"/><stop offset=".6" stop-color="#94a3b8"/><stop offset="1" stop-color="#475569"/></radialGradient>
    </defs>
    <path d="M4 131.5H356" class="mu-ev-suolo"/>
    <ellipse cx="236" cy="129" rx="122" ry="5.5" fill="#0b1220" opacity=".16"/>
    <ellipse cx="29" cy="129" rx="16" ry="2.5" fill="#0b1220" opacity=".1"/>
    <rect x="10" y="30" width="38" height="64" rx="10" fill="url(#${g("box")})"/>
    <rect x="10.5" y="30.5" width="37" height="63" rx="9.5" fill="none" stroke="#fff" stroke-opacity=".35"/>
    <rect x="15" y="36" width="28" height="34" rx="6.5" fill="#0b1220" opacity=".88"/>
    <circle cx="29" cy="53" r="8.5" class="mu-ev-luce"/>
    <path d="M30.6 46.8 25.8 54h3.8l-1.4 5.8 5-7.4h-3.8z" class="mu-ev-lampo"/>
    <rect x="22" y="77" width="14" height="10" rx="3.5" fill="#0b1220" opacity=".7"/>
    <path d="M122 102V90Q122 80 131 76L153 56Q161 47 177 46H262Q274 46 284 53L306 70Q340 73 347 86L349 99Q349 106 342 106H332A22 22 0 0 0 288 106H186A22 22 0 0 0 142 106H128Q122 106 122 102Z" fill="url(#${g("auto")})"/>
    <path d="M151 72 166 55Q170 51 178 51H259Q268 51 275 57L292 72Z" fill="url(#${g("vetro")})"/>
    <path d="M182 51h15l-14 21h-15z" fill="#fff" opacity=".22"/>
    <path d="M211 51h6l-3 21h-6z" fill="url(#${g("auto")})"/>
    <path d="M132 75.5H300" stroke="#fff" stroke-opacity=".38" stroke-width="1.3"/>
    <path d="M209.5 75v29M151 76v24M289 75v8" stroke="#0b1220" stroke-opacity=".18" stroke-width="1.2" fill="none"/>
    <rect x="168" y="80" width="12" height="3" rx="1.5" fill="#0b1220" opacity=".28"/>
    <rect x="227" y="80" width="12" height="3" rx="1.5" fill="#0b1220" opacity=".28"/>
    <path d="M334 79.5Q343 81 346.5 88H335Z" fill="#fef9c3"/>
    <path d="M122.5 83.5 130 82v6l-7.5 1z" fill="#ef4444"/>
    <rect x="130" y="82" width="7" height="8" rx="2" fill="#0b1220" opacity="${attaccata ? ".55" : ".18"}"/>
    <rect x="190" y="98" width="94" height="5" rx="2.5" fill="#0b1220" opacity=".28"/>
    <rect x="190" y="98" width="${((94 * pieno) / 100).toFixed(1)}" height="5" rx="2.5" class="mu-ev-pacco"/>
    ${[164, 310]
      .map(
        (x) => `<circle cx="${x}" cy="112" r="18.5" fill="#111827"/>
    <circle cx="${x}" cy="112" r="11.5" fill="url(#${g("cerchio")})"/>
    <circle cx="${x}" cy="112" r="8" fill="none" stroke="#0b1220" stroke-opacity=".35" stroke-width="3" stroke-dasharray="2.2 2.8"/>
    <circle cx="${x}" cy="112" r="2.6" fill="#334155"/>`,
      )
      .join("")}
    ${cavo}
  </svg>`;
}

/* I trattini che scorrono nel cavo, sul tratto dritto per terra. Stanno
 * sopra il disegno, nella stessa misura (`.mu-ev-tela`), e si muovono col
 * `transform`. */
const FLUSSO = `<span class="mu-ev-flusso" aria-hidden="true"><i></i></span>`;

/* ── i tasti ─────────────────────────────────────────────────────────── */

const SEGNI = Object.freeze({
  avvia: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
  ferma: '<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none"/>',
  meno: '<path d="M6 12h12"/>',
  piu: '<path d="M12 6v12M6 12h12"/>',
});
const segno = (nome, misura) =>
  `<svg width="${misura}" height="${misura}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true">${SEGNI[nome]}</svg>`;

/* Un numero da comandare: il nome, «−» il valore «+», e sotto le tappe. */
function rigaDelNumero(campo, lettura, titolo) {
  if (!lettura) return "";
  const valore = Number.isFinite(lettura.valore) ? lettura.valore : null;
  const unita = lettura.unita || (campo === "limite" ? "%" : "A");
  const scritto = valore === null ? "—" : numero(valore, 1);
  const tappe = tappeDelNumero(lettura, campo);
  const passo = (verso, nome, etichetta) =>
    `<button type="button" class="mu-ev-pm" data-mu-fa="ev" data-mu-ev="passo" data-mu-campo="${campo}" data-mu-verso="${verso}" data-mu-mostrato="${valore ?? ""}" aria-label="${esc(etichetta)}"${lettura.spento ? " disabled" : ""}>${segno(nome, 26)}</button>`;
  return `<div class="mu-ev-riga" data-mu-ev-riga="${campo}">
    <div class="mu-ev-riga-testa"><span class="mu-et">${esc(titolo)}</span></div>
    <div class="mu-ev-passi">${passo(-1, "meno", t("Meno", "Less"))}<b class="mu-ev-valore" data-mu-ev-valore="${campo}">${esc(scritto)}<i>${esc(unita)}</i></b>${passo(1, "piu", t("Più", "More"))}</div>
    ${
      tappe.length > 1
        ? `<div class="mu-ev-tappe" style="--n:${tappe.length}">${tappe
            .map(
              (v) =>
                `<button type="button" class="${v === valore ? "si" : ""}" data-mu-fa="ev" data-mu-ev="tappa" data-mu-campo="${campo}" data-mu-valore="${v}" aria-pressed="${v === valore}"${lettura.spento ? " disabled" : ""}>${esc(numero(v, 1))}</button>`,
            )
            .join("")}</div>`
        : ""
    }
  </div>`;
}

function rigaDellaModalita(modalita) {
  if (!modalita) return "";
  return `<div class="mu-ev-riga" data-mu-ev-riga="modalita">
    <div class="mu-ev-riga-testa"><span class="mu-et">${esc(t("Modalità", "Mode"))}</span></div>
    <div class="mu-ev-modi" style="--n:${Math.min(modalita.voci.length, 4)}">${modalita.voci
      .map((voce) => {
        const [nome, colore] = parolaDellaModalita(voce);
        const si = voce.id === modalita.accesa;
        return `<button type="button" class="${si ? "si" : ""}" style="--mc:${colore}" data-mu-fa="ev" data-mu-ev="modo" data-mu-valore="${esc(voce.id)}" aria-pressed="${si}"${modalita.spento ? " disabled" : ""}><i></i>${esc(nome)}</button>`;
      })
      .join("")}</div>
  </div>`;
}

/* Quando finisce: l'ora, e quanto manca. «Domani» se passa la mezzanotte. */
function quandoFinisce(vista, adesso) {
  if (vista.stato !== "carica" || !vista.fine) return null;
  const fine = vista.fine;
  const oggi = new Date(adesso);
  const domani = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate() + 1);
  let ora = "";
  try {
    ora = fine.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
  } catch (_errore) {
    ora = `${fine.getHours()}:${String(fine.getMinutes()).padStart(2, "0")}`;
  }
  const quanto = vista.minuti === null ? "" : durataInParole(vista.minuti);
  return {
    ora: fine >= domani ? `${t("domani", "tomorrow")} ${ora}` : ora,
    sotto: quanto ? `${vista.stimato ? "≈ " : ""}${quanto}` : "",
  };
}

/**
 * La pagina Auto.
 *
 * `vista` e' quella del nucleo (`vistaDellaRicarica`), con gia' dentro quello
 * che il tablet aspetta dopo un tocco; `accento` il colore della pagina,
 * `dove` un nome per le sfumature del disegno, `adesso` l'istante.
 */
export function paginaDellaRicarica({
  vista,
  accento = "#06b6d4",
  dove = "muro",
  adesso = Date.now(),
  classe = "",
  fondo = "",
  foto = "",
}) {
  const v = vista || {};
  const stato = v.stato || "";
  const colore = COLORE_DELLO_STATO[stato] || COLORE_DELLO_STATO[""];
  const parole = PAROLE_DELLO_STATO();
  const batteria = Number.isFinite(v.batteria) ? Math.round(v.batteria) : null;
  const vuota =
    batteria === null &&
    !stato &&
    !v.comando &&
    !v.corrente &&
    !v.modalita &&
    !v.limite &&
    v.kw === null &&
    v.energia === null;
  if (vuota)
    return `<div class="mu-ev mu-ev-solo" style="--acc:${accento};--ev:${colore}"><div class="mu-carta mu-ev-vuoto">
      <span class="mu-chip mu-acc" style="--c:96px">${oggettoWidget("ev", "", `muro-${dove}-ev-vuoto`).replace('class="dm-oggetto"', 'class="dm-oggetto" style="width:60px;height:60px"')}</span>
      <b>${esc(t("Nessuna auto da mostrare", "No car to show"))}</b>
      <span>${esc(
        t(
          "Scegli le entità dell'auto e della colonnina in ⚙️ Config › A muro, in questa pagina: la batteria, lo stato, l'interruttore della ricarica.",
          "Choose the car and charger entities in ⚙️ Config › On the wall, on this page: the battery, the state, the charging switch.",
        ),
      )}</span>
    </div></div>`;

  /* Le misure sotto l'auto: ci sono quelle che hanno un numero. */
  const fine = quandoFinisce(v, adesso);
  const misure = [];
  /* A cavo fuori una potenza e una sessione a zero non dicono niente. */
  const ferma = stato === "scollegata";
  if (!ferma && v.kw !== null && v.kw !== undefined)
    misure.push([
      "potenza",
      t("Potenza", "Power"),
      `${numero(v.kw, v.kw < 10 ? 1 : 0)}<i>kW</i>`,
      "",
    ]);
  if (!ferma && v.energia !== null && v.energia !== undefined)
    misure.push([
      "energia",
      t("Questa sessione", "This session"),
      `${numero(v.energia, v.energia < 100 ? 1 : 0)}<i>kWh</i>`,
      "",
    ]);
  if (fine) misure.push(["fine", t("Finisce alle", "Done at"), esc(fine.ora), fine.sotto]);
  const misureMarkup = misure.length
    ? `<div class="mu-ev-misure" style="--n:${misure.length}">${misure
        .map(
          ([k, nome, valore, sotto]) =>
            `<div class="mu-ev-misura" data-mu-ev-misura="${k}"><span class="mu-et">${esc(nome)}</span><b>${valore}</b>${sotto ? `<small>${esc(sotto)}</small>` : ""}</div>`,
        )
        .join("")}</div>`
    : "";

  const limite = v.limite && Number.isFinite(v.limite.valore) ? v.limite.valore : null;
  const autonomia = v.autonomia
    ? `<span class="mu-ev-km" data-mu-ev-autonomia><b>${esc(numero(v.autonomia.valore))}</b> ${esc(v.autonomia.unita)}</span>`
    : "";
  const pastiglia = parole[stato]
    ? `<span class="mu-ev-stato" data-mu-ev-stato="${stato}"><i></i>${esc(parole[stato])}</span>`
    : "";
  const carica = `<div class="mu-ev-carica">
      <div class="mu-ev-soc-riga">
        <b class="mu-ev-soc" data-mu-ev-batteria>${batteria === null ? "—" : esc(numero(batteria))}<i>%</i></b>
        <div class="mu-ev-soc-lato">${pastiglia}${autonomia}</div>
      </div>
      <span class="mu-ev-barra" role="img" aria-label="${esc(`${t("Batteria", "Battery")} ${batteria ?? "—"}%`)}"><i style="width:${batteria ?? 0}%"></i>${
        limite !== null && limite < 100
          ? `<u style="left:${Math.max(0, Math.min(100, limite))}%" title="${esc(t("Limite di carica", "Charge limit"))}"></u>`
          : ""
      }</span>
    </div>`;

  const scena = `<div class="mu-carta mu-ev-scena${stato === "carica" ? " mu-accesa" : ""}${classe}">${fondo}
    <div class="mu-ev-disegno${foto ? " mu-ev-con-foto" : ""}">${
      /* La foto dell'auto della sezione Auto della plancia, se c'e': prende
       * il posto del disegno, intera, nel suo riquadro. */
      foto
        ? `<img class="mu-ev-foto" src="${esc(foto)}" alt="" decoding="async" draggable="false">`
        : `<div class="mu-ev-tela">${disegnoDellAuto({ dove, stato, batteria })}${stato === "carica" ? FLUSSO : ""}</div>`
    }</div>
    ${carica}
    ${misureMarkup}
  </div>`;

  /* I tasti: avvia o ferma, la corrente, la modalita', il limite. */
  const tasto = v.comando;
  const grande = tasto
    ? `<button type="button" class="mu-ev-tasto${tasto.azione === "ferma" ? " ferma" : ""}" data-mu-fa="ev" data-mu-ev="ricarica" aria-pressed="${tasto.azione === "ferma"}"${tasto.spento ? " disabled" : ""}>${segno(tasto.azione === "ferma" ? "ferma" : "avvia", 30)}<span class="mu-ev-lungo">${esc(
        tasto.azione === "ferma"
          ? t("Ferma la ricarica", "Stop charging")
          : t("Avvia la ricarica", "Start charging"),
      )}</span><span class="mu-ev-corto">${esc(
        tasto.azione === "ferma" ? t("Ferma", "Stop") : t("Avvia", "Start"),
      )}</span></button>`
    : "";
  const righe = [
    rigaDelNumero("corrente", v.corrente, t("Corrente di ricarica", "Charging current")),
    rigaDellaModalita(v.modalita),
    rigaDelNumero("limite", v.limite, t("Limite di carica", "Charge limit")),
  ].filter(Boolean);
  const comandi =
    grande || righe.length
      ? `<div class="mu-carta mu-ev-comandi${righe.length ? "" : " solo-tasto"}" data-mu-ev-righe="${righe.length}">${grande}${righe.join("")}</div>`
      : "";
  return `<div class="mu-ev${comandi ? "" : " mu-ev-solo"}" data-mu-ev-pagina="${stato || "ignoto"}" style="--acc:${accento};--ev:${colore}">${scena}${comandi}</div>`;
}

/* ── lo stile ─────────────────────────────────────────────────────────────
 *
 * Una griglia: l'auto e i tasti affiancati sul tablet in orizzontale, uno
 * sopra l'altro in verticale e quando lo spazio e' stretto (il pannello
 * quadrato da quattro pollici). Lo decide lo spazio della pagina, non lo
 * schermo: `container`. */
export function stileDellaRicaricaAlMuro(MURO, ID = "dm-muro") {
  return `
${MURO} .mu-pag-auto{grid-template-rows:auto 1fr}
${MURO} .mu-ev-fuori{container:muev/size;min-height:0;min-width:0}
${MURO} .mu-ev{height:100%;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px;min-height:0}
${MURO} .mu-ev.mu-ev-solo{grid-template-columns:minmax(0,1fr)}
${MURO} .mu-ev-scena{display:flex;flex-direction:column;gap:14px;padding:20px 24px;min-height:0;min-width:0}
${MURO} .mu-ev-disegno{flex:1 1 auto;min-height:60px;container-type:size;display:grid;place-items:center}
${MURO} .mu-ev-foto{display:block;width:100%;height:100%;min-height:0;object-fit:contain;filter:drop-shadow(0 10px 14px rgba(15,23,42,.22));-webkit-user-drag:none;user-select:none}
${MURO} .mu-ev-tela{position:relative;width:min(100cqw,240cqh);height:min(100cqh,calc(100cqw / 2.4))}
${MURO} .mu-ev-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
${MURO} .mu-ev-svg .mu-ev-s1{stop-color:color-mix(in srgb,var(--acc) 45%,#fff)}
${MURO} .mu-ev-svg .mu-ev-s2{stop-color:var(--acc)}
${MURO} .mu-ev-svg .mu-ev-s3{stop-color:color-mix(in srgb,var(--acc) 62%,#0b1220)}
${MURO} .mu-ev-svg .mu-ev-b1{stop-color:#f8fafc}
${MURO} .mu-ev-svg .mu-ev-b2{stop-color:#cbd5e1}
${MURO}[data-tema="dark"] .mu-ev-svg .mu-ev-b1{stop-color:#475569}
${MURO}[data-tema="dark"] .mu-ev-svg .mu-ev-b2{stop-color:#1e293b}
${MURO} .mu-ev-suolo{stroke:color-mix(in srgb,var(--text) 14%,transparent);stroke-width:1.4;stroke-linecap:round}
${MURO} .mu-ev-cavo{fill:none;stroke:color-mix(in srgb,var(--ev) 55%,#1e293b);stroke-width:4;stroke-linecap:round}
${MURO}[data-tema="dark"] .mu-ev-cavo{stroke:color-mix(in srgb,var(--ev) 60%,#0b1220)}
${MURO} .mu-ev-luce{fill:color-mix(in srgb,var(--ev) 22%,transparent);stroke:var(--ev);stroke-width:2.4}
${MURO} .mu-ev-lampo{fill:var(--ev)}
${MURO} .mu-ev-pacco{fill:var(--ev)}
${MURO} .mu-ev-flusso{position:absolute;left:16.1%;width:16.1%;top:83.6%;height:3.4%;overflow:hidden;border-radius:999px}
${MURO} .mu-ev-flusso i{position:absolute;top:0;bottom:0;left:-100%;width:200%;
  background:repeating-linear-gradient(90deg,#ecfdf5 0 5%,transparent 5% 12.5%);opacity:.95;will-change:transform;animation:mu-ev-scorre 1.4s linear infinite}
@keyframes mu-ev-scorre{to{transform:translateX(50%)}}
@media (prefers-reduced-motion:reduce){${MURO} .mu-ev-flusso i{animation:none}}
#${ID}[data-leggero="1"] .mu-ev-flusso i{animation-duration:2.4s}
/* Con la foto della propria auto il disegno lascia il posto alla foto, e i
   numeri stanno sul velo, bianchi. */
${MURO} .mu-ev-scena.dm-rq-fondo{--text:#fff;--text-dim:rgba(255,255,255,.8)}
${MURO} .mu-ev-scena.dm-rq-fondo .mu-ev-disegno{visibility:hidden}
${MURO} .mu-ev-scena.dm-rq-fondo .mu-ev-misura{background:rgba(15,23,42,.35)}
${MURO} .mu-ev-carica{flex:none;display:flex;flex-direction:column;gap:12px;min-width:0}
${MURO} .mu-ev-soc-riga{display:flex;align-items:flex-end;gap:18px;min-width:0}
${MURO} .mu-ev-soc{font-family:Oswald,Inter,sans-serif;font-weight:500;font-size:92px;line-height:.82;letter-spacing:-.02em;color:var(--text);font-variant-numeric:tabular-nums;white-space:nowrap}
${MURO} .mu-ev-soc i{font-style:normal;font-size:.42em;margin-left:3px;color:var(--text-dim)}
${MURO} .mu-ev-soc-lato{display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-width:0;padding-bottom:2px}
${MURO} .mu-ev-stato{display:inline-flex;align-items:center;gap:8px;max-width:100%;padding:7px 14px 7px 11px;border-radius:999px;font:800 15px/1.1 Inter,system-ui,sans-serif;letter-spacing:.02em;
  color:color-mix(in srgb,var(--ev) 72%,var(--text));background:color-mix(in srgb,var(--ev) 13%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ev) 38%,transparent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${MURO} .mu-ev-stato i{flex:none;width:9px;height:9px;border-radius:50%;background:var(--ev);box-shadow:0 0 0 3px color-mix(in srgb,var(--ev) 22%,transparent)}
${MURO} .mu-ev-km{font-size:17px;font-weight:700;color:var(--text-dim);white-space:nowrap}
${MURO} .mu-ev-km b{font-family:Oswald,Inter,sans-serif;font-weight:500;font-size:26px;color:var(--text)}
${MURO} .mu-ev-barra{position:relative;display:block;height:14px;border-radius:999px;background:color-mix(in srgb,var(--text) 9%,transparent)}
${MURO} .mu-ev-barra i{position:absolute;left:0;top:0;bottom:0;min-width:14px;border-radius:inherit;background:linear-gradient(90deg,color-mix(in srgb,var(--ev) 60%,#fff),var(--ev))}
${MURO} .mu-ev-barra u{position:absolute;top:-5px;bottom:-5px;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--text);opacity:.55}
${MURO} .mu-ev-misure{flex:none;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:10px}
${MURO} .mu-ev-misura{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:16px;min-width:0;
  background:color-mix(in srgb,var(--text) 4%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--text) 8%,transparent)}
${MURO} .mu-ev-misura .mu-et{font-size:10.5px;letter-spacing:.08em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${MURO} .mu-ev-misura>b{font-family:Oswald,Inter,sans-serif;font-weight:500;font-size:30px;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
${MURO} .mu-ev-misura>b i{font-style:normal;font-family:Inter,system-ui,sans-serif;font-size:13px;font-weight:700;margin-left:4px;color:var(--text-dim)}
${MURO} .mu-ev-misura>small{font-size:12px;font-weight:700;color:var(--text-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${MURO} .mu-ev-comandi{display:flex;flex-direction:column;gap:14px;padding:20px;min-height:0;min-width:0;overflow-y:auto;scrollbar-width:none}
${MURO} .mu-ev-comandi::-webkit-scrollbar{display:none}
${MURO} .mu-ev-tasto{flex:0 0 auto;min-height:88px;display:flex;align-items:center;justify-content:center;gap:14px;padding:0 20px;border:0;border-radius:22px;cursor:pointer;
  font:800 22px/1.1 Inter,system-ui,sans-serif;color:#fff;background:linear-gradient(160deg,#34d399,#059669);box-shadow:0 12px 24px -14px #059669,inset 0 1px 0 rgba(255,255,255,.35);transition:transform .12s ease}
${MURO} .mu-ev-tasto.ferma{background:linear-gradient(160deg,#fb7185,#e11d48);box-shadow:0 12px 24px -14px #e11d48,inset 0 1px 0 rgba(255,255,255,.35)}
${MURO} .mu-ev-tasto:active{transform:scale(.97)}
${MURO} .mu-ev-corto{display:none}
${MURO} .mu-ev-tasto:disabled{opacity:.45}
${MURO} .mu-ev-comandi.solo-tasto{justify-content:center}
${MURO} .mu-ev:has(>.mu-ev-comandi.solo-tasto){grid-template-columns:minmax(0,1.7fr) minmax(0,1fr)}
${MURO} .mu-ev-comandi.solo-tasto .mu-ev-tasto{flex:1 1 auto;max-height:340px;flex-direction:column;gap:16px;font-size:26px}
${MURO} .mu-ev-comandi.solo-tasto .mu-ev-tasto svg{width:56px;height:56px}
${MURO} .mu-ev-riga{display:flex;flex-direction:column;gap:9px;padding-top:12px;border-top:1px solid color-mix(in srgb,var(--text) 8%,transparent);min-width:0}
${MURO} .mu-ev-tasto+.mu-ev-riga{border-top:0;padding-top:2px}
${MURO} .mu-ev-riga-testa{display:flex;align-items:center;gap:8px;min-width:0}
${MURO} .mu-ev-riga-testa .mu-et{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${MURO} .mu-ev-passi{display:grid;grid-template-columns:64px minmax(0,1fr) 64px;align-items:center;gap:10px}
${MURO} .mu-ev-pm{height:58px;display:grid;place-items:center;border:0;border-radius:18px;cursor:pointer;color:var(--text);
  background:color-mix(in srgb,var(--text) 6%,var(--card-bg));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--text) 12%,transparent);transition:transform .12s ease}
${MURO} .mu-ev-pm:active{transform:scale(.94)}
${MURO} .mu-ev-pm:disabled,${MURO} .mu-ev-tappe button:disabled,${MURO} .mu-ev-modi button:disabled{opacity:.4}
${MURO} .mu-ev-valore{text-align:center;font-family:Oswald,Inter,sans-serif;font-weight:500;font-size:42px;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap}
${MURO} .mu-ev-valore i{font-style:normal;font-family:Inter,system-ui,sans-serif;font-size:16px;font-weight:800;margin-left:5px;color:var(--text-dim)}
${MURO} .mu-ev-tappe{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:8px}
${MURO} .mu-ev-tappe button,${MURO} .mu-ev-modi button{min-height:46px;padding:0 6px;text-align:center;border:0;border-radius:14px;cursor:pointer;font:800 16px/1.1 Inter,system-ui,sans-serif;color:var(--text-dim);
  background:color-mix(in srgb,var(--text) 5%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--text) 10%,transparent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${MURO} .mu-ev-tappe button.si{color:var(--text);background:color-mix(in srgb,var(--acc) 20%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--acc) 60%,transparent)}
${MURO} .mu-ev-modi{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:8px}
${MURO} .mu-ev-modi button{display:flex;align-items:center;justify-content:center;gap:7px;min-height:52px}
${MURO} .mu-ev-modi button i{flex:none;width:9px;height:9px;border-radius:50%;background:var(--mc);opacity:.55}
${MURO} .mu-ev-modi button.si{color:var(--text);background:color-mix(in srgb,var(--mc) 18%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--mc) 62%,transparent)}
${MURO} .mu-ev-modi button.si i{opacity:1;box-shadow:0 0 0 3px color-mix(in srgb,var(--mc) 25%,transparent)}
${MURO} .mu-ev-vuoto{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:40px;text-align:center}
${MURO} .mu-ev-vuoto>b{font-size:30px;font-weight:800}
${MURO} .mu-ev-vuoto>span:last-child{max-width:640px;font-size:18px;font-weight:600;line-height:1.45;color:var(--text-dim)}
/* Stretto (il tablet in verticale, il pannello quadrato): uno sopra l'altro,
   l'auto piu' bassa, i tasti sotto. */
@container muev (max-aspect-ratio:5/4){
  ${MURO} .mu-ev{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto}
  ${MURO} .mu-ev.mu-ev-solo{grid-template-rows:minmax(0,1fr)}
  ${MURO} .mu-ev-comandi{overflow:visible}
  ${MURO} .mu-ev-comandi.solo-tasto .mu-ev-tasto{flex:none;min-height:96px;flex-direction:row;font-size:24px}
  ${MURO} .mu-ev-comandi.solo-tasto .mu-ev-tasto svg{width:34px;height:34px}
}
/* Il pannello piccolo: tutto piu' raccolto, le tappe della corrente via (il
   «−» e il «+» bastano), la riga del numero accanto al suo nome. */
${MURO}[data-compatto="1"] .mu-ev{gap:10px}
${MURO}[data-compatto="1"] .mu-ev-scena{padding:12px 14px;gap:8px;border-radius:20px}
${MURO}[data-compatto="1"] .mu-ev-disegno{min-height:44px}
${MURO}[data-compatto="1"] .mu-ev-carica{gap:7px}
${MURO}[data-compatto="1"] .mu-ev-soc-riga{gap:10px}
${MURO}[data-compatto="1"] .mu-ev-soc{font-size:50px}
${MURO}[data-compatto="1"] .mu-ev-soc-lato{gap:4px}
${MURO}[data-compatto="1"] .mu-ev-stato{padding:4px 10px 4px 8px;font-size:12px;gap:6px}
${MURO}[data-compatto="1"] .mu-ev-stato i{width:7px;height:7px}
${MURO}[data-compatto="1"] .mu-ev-km{font-size:12px}
${MURO}[data-compatto="1"] .mu-ev-km b{font-size:18px}
${MURO}[data-compatto="1"] .mu-ev-barra{height:9px}
${MURO}[data-compatto="1"] .mu-ev-barra u{top:-3px;bottom:-3px}
${MURO}[data-compatto="1"] .mu-ev-misure{gap:6px}
${MURO}[data-compatto="1"] .mu-ev-misura{padding:5px 9px;gap:2px;border-radius:11px}
${MURO}[data-compatto="1"] .mu-ev-misura .mu-et{font-size:8.5px}
${MURO}[data-compatto="1"] .mu-ev-misura>b{font-size:18px}
${MURO}[data-compatto="1"] .mu-ev-misura>b i{font-size:10px;margin-left:2px}
${MURO}[data-compatto="1"] .mu-ev-misura>small{display:none}
${MURO}[data-compatto="1"] .mu-ev-comandi{padding:10px 12px;gap:6px;border-radius:20px}
${MURO}[data-compatto="1"] .mu-ev-tasto{min-height:54px;border-radius:16px;font-size:16px;gap:10px}
${MURO}[data-compatto="1"] .mu-ev-tasto svg{width:22px;height:22px}
${MURO}[data-compatto="1"] .mu-ev-riga{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);align-items:center;gap:6px 10px;padding-top:6px}
${MURO}[data-compatto="1"] .mu-ev-riga[data-mu-ev-riga="modalita"]{grid-template-columns:minmax(0,1fr)}
${MURO}[data-compatto="1"] .mu-ev-riga-testa .mu-et{font-size:9.5px;white-space:normal;line-height:1.2}
${MURO}[data-compatto="1"] .mu-ev-passi{grid-template-columns:44px minmax(0,1fr) 44px;gap:6px}
${MURO}[data-compatto="1"] .mu-ev-pm{height:40px;border-radius:13px}
${MURO}[data-compatto="1"] .mu-ev-pm svg{width:20px;height:20px}
${MURO}[data-compatto="1"] .mu-ev-valore{font-size:26px}
${MURO}[data-compatto="1"] .mu-ev-valore i{font-size:11px;margin-left:3px}
${MURO}[data-compatto="1"] .mu-ev-tappe{display:none}
${MURO}[data-compatto="1"] .mu-ev-modi{gap:5px;grid-template-columns:repeat(2,minmax(0,1fr))}
${MURO}[data-compatto="1"] .mu-ev-modi button{min-height:38px;border-radius:11px;font-size:12px;gap:5px;padding:0 4px}
${MURO}[data-compatto="1"] .mu-ev-modi button i{width:7px;height:7px}
${MURO}[data-compatto="1"] .mu-ev-vuoto{padding:18px;gap:10px}
${MURO}[data-compatto="1"] .mu-ev-vuoto>b{font-size:20px}
${MURO}[data-compatto="1"] .mu-ev-vuoto>span:last-child{font-size:13px}
${MURO}[data-compatto="1"] .mu-ev-vuoto .mu-chip{--c:64px!important}
/* Il pannello quadrato: l'auto in una striscia, col numero accanto e le
   misure sotto; il tasto e la corrente affiancati, poi la modalita' e il
   limite. Ci sta tutto senza scorrere. */
@container muev (max-aspect-ratio:5/4){
  ${MURO}[data-compatto="1"] .mu-ev{grid-template-rows:auto minmax(0,1fr)}
  ${MURO}[data-compatto="1"] .mu-ev.mu-ev-solo{grid-template-rows:minmax(0,1fr)}
  ${MURO}[data-compatto="1"] .mu-ev-scena{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"disegno carica" "misure misure";align-items:center;gap:6px 12px}
  ${MURO}[data-compatto="1"] .mu-ev-solo .mu-ev-scena{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto auto;grid-template-areas:"disegno" "carica" "misure"}
  ${MURO}[data-compatto="1"] .mu-ev-disegno{grid-area:disegno;height:66px;min-height:0}
  ${MURO}[data-compatto="1"] .mu-ev-solo .mu-ev-disegno{height:auto}
  ${MURO}[data-compatto="1"] .mu-ev-carica{grid-area:carica}
  ${MURO}[data-compatto="1"] .mu-ev-misure{grid-area:misure}
  ${MURO}[data-compatto="1"] .mu-ev:not(.mu-ev-solo) .mu-ev-barra{display:none}
  ${MURO}[data-compatto="1"] .mu-ev-comandi{flex-direction:row;flex-wrap:wrap;align-content:flex-start;overflow-y:auto}
  ${MURO}[data-compatto="1"] .mu-ev-comandi.solo-tasto{align-content:stretch}
  ${MURO}[data-compatto="1"] .mu-ev-comandi.solo-tasto .mu-ev-tasto{min-height:54px;flex:1 1 100%}
  ${MURO}[data-compatto="1"] .mu-ev-tasto{flex:1 1 40%;align-self:stretch}
  ${MURO}[data-compatto="1"] .mu-ev-riga{flex:1 1 100%}
  ${MURO}[data-compatto="1"] .mu-ev-tasto+.mu-ev-riga[data-mu-ev-riga="corrente"]{flex:1 1 50%;display:flex;flex-direction:column;align-items:stretch;padding-top:0;gap:3px;border-top:0}
  ${MURO}[data-compatto="1"] .mu-ev-riga[data-mu-ev-riga="modalita"] .mu-ev-riga-testa{display:none}
  ${MURO}[data-compatto="1"] .mu-ev-modi{grid-template-columns:repeat(var(--n),minmax(0,1fr))}
  ${MURO}[data-compatto="1"] .mu-ev-scena{padding:10px 14px}
  ${MURO}[data-compatto="1"] .mu-ev-misura{padding:4px 9px}
  ${MURO}[data-compatto="1"] .mu-ev-tasto+.mu-ev-riga .mu-ev-riga-testa .mu-et{white-space:nowrap}
  ${MURO}[data-compatto="1"] .mu-ev-comandi:not(.solo-tasto) .mu-ev-lungo{display:none}
  ${MURO}[data-compatto="1"] .mu-ev-comandi:not(.solo-tasto) .mu-ev-corto{display:inline}
}
`;
}
