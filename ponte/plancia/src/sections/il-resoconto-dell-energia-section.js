/* Il resoconto del mese, nel Report dell'Energia (Energia 2.0).
 *
 * «Lo storico salvato dall'add-on invece che chiesto ogni volta a Home
 * Assistant, quindi veloce e senza timeout. In più un resoconto mensile, il
 * confronto col mese prima e i consigli.»
 *
 * Accanto a «Panoramica» e «Analisi» c'e' una terza linguetta, «Resoconto».
 * Il mese e' quello scelto in testa al Report. I giorni li chiede al ponte
 * (`ponte/energia/storico`), che li tiene in casa anche a plancia chiusa: la
 * risposta e' qualche chilobyte e arriva subito, senza passare dal Recorder.
 * I conti sono di `core/il-resoconto-dell-energia.js`; qui le parole e il
 * disegno.
 *
 * Fuori dal ponte (o con un add-on vecchio) il comando non c'e': la linguetta
 * lo dice, invece di restare a girare.
 */
import {
  COMANDO_DELLO_STORICO_DELL_ENERGIA,
  giorniDaChiedere,
  giorniDellaRisposta,
  meseDi,
  resocontoDelMese,
} from "../core/il-resoconto-dell-energia.js";
import { CHIAVE_FASCE } from "../core/fasce-della-tariffa.js";
import {
  clean,
  doc,
  esc,
  installStyle,
  locale,
  nomeDellEntita,
  readJson,
  root,
  section,
  t,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_RESOCONTO_ENERGIA__";
const STYLE_ID = "dm-res-energia-style";
const state = (root[KEY] ||= {
  installed: false,
  aperto: false,
  cache: new Map(),
  giro: 0,
});

/* Il mese in corso cambia: la sua risposta vale cinque minuti. I mesi chiusi
 * non cambiano piu'. */
const BUONA_PER = 5 * 60_000;
const ATTESA = 6_000;

const broker = () => root.DashboardModernEnergyService?.broker || null;

/* ── i dati ───────────────────────────────────────────────────────────── */

/* Il mese scelto in testa al Report, o quello di adesso. */
export function meseScelto() {
  const mese = Number(doc?.getElementById("ed-sel-month")?.value);
  const anno = Number(doc?.getElementById("ed-sel-year")?.value);
  if (mese >= 1 && mese <= 12 && anno > 2000) return `${anno}-${String(mese).padStart(2, "0")}`;
  return meseDi(Date.now());
}

const oggiScritto = () => {
  const d = new Date();
  return `${meseDi(d.getTime())}-${String(d.getDate()).padStart(2, "0")}`;
};

async function giorniDelPonte(mese) {
  const chiave = `mese|${mese}`;
  const tenuto = state.cache.get(chiave);
  if (tenuto && (tenuto.chiuso || Date.now() - tenuto.quando < BUONA_PER)) return tenuto.giorni;
  const b = broker();
  if (!b?.request) throw new Error("senza ponte");
  const intervallo = giorniDaChiedere(mese);
  const risposta = await b.request(
    { type: COMANDO_DELLO_STORICO_DELL_ENERGIA, da: intervallo.da, a: intervallo.a },
    ATTESA,
  );
  const giorni = giorniDellaRisposta(risposta);
  state.cache.set(chiave, {
    giorni,
    quando: Date.now(),
    chiuso: mese < meseDi(Date.now()),
  });
  return giorni;
}

/* Il nome di un carico: quello che gli ha dato chi abita (elettrodomestici e
 * carichi dell'Energia), poi quello di Home Assistant. */
export function nomeDelCarico(id) {
  for (const nome of ["appliances", "loads"]) {
    const elenco = section(nome, []);
    for (const voce of Array.isArray(elenco) ? elenco : []) {
      const suo = clean(voce?.power_entity || voce?.power);
      if (suo === id) {
        const scelto = clean(voce?.name || voce?.report_label);
        if (scelto) return scelto;
      }
    }
  }
  return nomeDellEntita(id);
}

/* ── le parole ────────────────────────────────────────────────────────── */

const nomeDelMese = (mese) => {
  const m = /^(\d{4})-(\d{2})$/.exec(mese || "");
  if (!m) return mese;
  return new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleDateString(locale(), {
    month: "long",
  });
};
const euro = (n) =>
  Number(n).toLocaleString(locale(), {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const kwhScritti = (n, cifre = 0) =>
  Number(n).toLocaleString(locale(), {
    minimumFractionDigits: cifre,
    maximumFractionDigits: cifre,
  });

/** Un consiglio, scritto: `{icona, titolo, testo}`. */
export function consiglioScritto(c) {
  if (c.tipo === "fascia") {
    const quota = Math.round(c.quota * 100);
    const { cara, dalle } = c;
    const risparmio = euro(c.eur);
    return {
      icona: "🕖",
      titolo: t(`Lavaggi e ricarica dopo le ${dalle}`, `Laundry and charging after ${dalle}`),
      testo: c.weekend
        ? t(
            `Il ${quota}% della rete l'hai presa in ${cara}, la fascia più cara. Lavatrice, lavastoviglie e auto dopo le ${dalle} e nel fine settimana costano meno: spostandone un terzo risparmi circa ${risparmio} al mese.`,
            `${quota}% of your grid energy came in ${cara}, the priciest band. Washer, dishwasher and car cost less after ${dalle} and at weekends: moving a third of it saves about ${risparmio} a month.`,
          )
        : t(
            `Il ${quota}% della rete l'hai presa in ${cara}, la fascia più cara. Lavatrice, lavastoviglie e auto dopo le ${dalle} costano meno: spostandone un terzo risparmi circa ${risparmio} al mese.`,
            `${quota}% of your grid energy came in ${cara}, the priciest band. Washer, dishwasher and car cost less after ${dalle}: moving a third of it saves about ${risparmio} a month.`,
          ),
    };
  }
  if (c.tipo === "notte") {
    const { watt } = c;
    const kwh = kwhScritti(c.kwh);
    const costo = c.eur === null ? "" : euro(c.eur);
    return {
      icona: "🌙",
      titolo: t("Quello che resta sempre acceso", "What is always on"),
      testo: costo
        ? t(
            `Di notte la casa non scende sotto i ${watt} W: in un mese fanno ${kwh} kWh, circa ${costo}. Cerca cosa resta acceso: un vecchio frigorifero, un deumidificatore, le prese in standby.`,
            `At night the house never drops below ${watt} W: that is ${kwh} kWh a month, about ${costo}. Look for what stays on: an old fridge, a dehumidifier, devices on standby.`,
          )
        : t(
            `Di notte la casa non scende sotto i ${watt} W: in un mese fanno ${kwh} kWh. Cerca cosa resta acceso: un vecchio frigorifero, un deumidificatore, le prese in standby.`,
            `At night the house never drops below ${watt} W: that is ${kwh} kWh a month. Look for what stays on: an old fridge, a dehumidifier, devices on standby.`,
          ),
    };
  }
  if (c.tipo === "sole") {
    const kwh = kwhScritti(c.kwh);
    const quota = Math.round(c.quota * 100);
    const costo = c.eur === null ? "" : euro(c.eur);
    return {
      icona: "☀️",
      titolo: t("Il sole che regali alla rete", "The sun you give away"),
      testo: costo
        ? t(
            `Hai ceduto alla rete ${kwh} kWh di sole, il ${quota}% di quello prodotto. Lavatrice e lavastoviglie a mezzogiorno lo userebbero gratis: circa ${costo} in meno in bolletta.`,
            `You gave ${kwh} kWh of sun to the grid, ${quota}% of what you made. Washer and dishwasher at midday would use it for free: about ${costo} off the bill.`,
          )
        : t(
            `Hai ceduto alla rete ${kwh} kWh di sole, il ${quota}% di quello prodotto. Lavatrice e lavastoviglie a mezzogiorno lo userebbero gratis.`,
            `You gave ${kwh} kWh of sun to the grid, ${quota}% of what you made. Washer and dishwasher at midday would use it for free.`,
          ),
    };
  }
  const nome = nomeDelCarico(c.id);
  const quota = Math.round(c.quota * 100);
  const kwh = kwhScritti(c.kwh);
  const costo = c.eur === null ? "" : euro(c.eur);
  return {
    icona: "📈",
    titolo: t(`${nome} pesa più di tutti`, `${nome} uses the most`),
    testo: costo
      ? t(
          `Da solo fa il ${quota}% di quello che consuma la casa: ${kwh} kWh questo mese, ${costo} di rete. Un programma più corto, un grado in meno o qualche ora spento si sentono in bolletta.`,
          `On its own it is ${quota}% of what the house uses: ${kwh} kWh this month, ${costo} from the grid. A shorter program, one degree less or a few hours off show on the bill.`,
        )
      : t(
          `Da solo fa il ${quota}% di quello che consuma la casa: ${kwh} kWh questo mese. Un programma più corto, un grado in meno o qualche ora spento si sentono in bolletta.`,
          `On its own it is ${quota}% of what the house uses: ${kwh} kWh this month. A shorter program, one degree less or a few hours off show on the bill.`,
        ),
  };
}

/* ── il disegno ───────────────────────────────────────────────────────── */

function confrontoMarkup(r) {
  const c = r.confronto;
  if (!c || c.pct === null) return "";
  const giu = c.pct <= 0;
  const quanto = Math.abs(c.pct);
  const prima = nomeDelMese(c.mese);
  const testo = c.stessiGiorni
    ? t(`${quanto}% sugli stessi giorni di ${prima}`, `${quanto}% vs the same days of ${prima}`)
    : t(`${quanto}% su ${prima}`, `${quanto}% vs ${prima}`);
  return `<span class="dm-res-chip" data-dm-res-verso="${giu ? "giu" : "su"}">${giu ? "▼" : "▲"} ${esc(testo)}</span>`;
}

function barreMarkup(r) {
  const massimo = Math.max(1, ...r.barre.map((b) => b.kwh || 0));
  const colonne = r.barre
    .map((b) => {
      const alta = b.kwh === null ? 0 : Math.max(3, Math.round((b.kwh / massimo) * 100));
      const titolo =
        b.kwh === null ? "" : ` title="${esc(`${b.giorno} · ${kwhScritti(b.kwh, 1)} kWh`)}"`;
      return `<span class="dm-res-col"${b.kwh === null ? " data-vuota" : ""}${b.futuro ? " data-futura" : ""}${b.oggi ? " data-oggi" : ""}${titolo}><i style="height:${alta}%"></i></span>`;
    })
    .join("");
  const ultimo = r.barre.length;
  return `<div class="dm-res-barre" data-dm-res-barre="${ultimo}">${colonne}</div>
  <div class="dm-res-assi"><span>1</span><span>15</span><span>${ultimo}</span></div>`;
}

function carichiMarkup(r) {
  if (!r.carichi.length) return "";
  const massimo = Math.max(...r.carichi.map((c) => c.kwh || 0), 0.1);
  const righe = r.carichi
    .map((c) => {
      const nome = nomeDelCarico(c.id);
      return `<li class="dm-res-carico" data-dm-res-carico="${esc(c.id)}">
        <div class="dm-res-carico-testa"><b>${esc(nome)}</b><span>${esc(kwhScritti(c.kwh, 1))} kWh${c.eur === null ? "" : ` · ${esc(euro(c.eur))}`}</span></div>
        <div class="dm-res-carico-barra"><i style="width:${Math.max(3, Math.round((c.kwh / massimo) * 100))}%"></i></div>
      </li>`;
    })
    .join("");
  return `<div class="dm-res-titolo"><b>${esc(t("Chi consuma di più", "Biggest consumers"))}</b></div>
  <ul class="dm-res-carta dm-res-carichi">${righe}</ul>`;
}

function consigliMarkup(r) {
  if (!r.consigli.length) return "";
  const righe = r.consigli
    .map((c) => {
      const scritto = consiglioScritto(c);
      return `<li class="dm-res-consiglio" data-dm-res-consiglio="${esc(c.tipo)}">
        <span class="dm-res-consiglio-icona" aria-hidden="true">${scritto.icona}</span>
        <div><b>${esc(scritto.titolo)}</b><p>${esc(scritto.testo)}</p></div>
      </li>`;
    })
    .join("");
  return `<div class="dm-res-titolo"><b>${esc(t("Consigli", "Tips"))}</b><span>${esc(t("Dai consumi di questo mese", "From this month's usage"))}</span></div>
  <ul class="dm-res-consigli">${righe}</ul>`;
}

/** Il resoconto disegnato. Pubblico per le prove. */
export function resocontoMarkup(r) {
  const mese = nomeDelMese(r.mese);
  const numeri = [
    r.eur === null
      ? ""
      : `<span><b>${esc(euro(r.eur))}</b> ${esc(t("di rete", "from the grid"))}</span>`,
    r.sole === null
      ? ""
      : `<span data-dm-res-sole><b>${esc(kwhScritti(r.sole))} kWh</b> ${esc(t("dal sole", "from the sun"))}</span>`,
    r.risparmio === null || !(r.risparmio > 0)
      ? ""
      : `<span data-dm-res-risparmio><b>${esc(euro(r.risparmio))}</b> ${esc(t("risparmiati", "saved"))}</span>`,
  ]
    .filter(Boolean)
    .join("");
  const quantiGiorni = r.giorniConDati;
  const nota =
    quantiGiorni < r.giorni && !r.barre.some((b) => b.futuro)
      ? `<p class="dm-res-nota">${esc(t(`L'add-on ha ${quantiGiorni} giorni di questo mese: conta dal giorno in cui è acceso.`, `The add-on has ${quantiGiorni} days of this month: it counts from the day it was turned on.`))}</p>`
      : "";
  return `<div class="dm-res-carta dm-res-testa">
    <div class="dm-res-etichetta">${esc(t(`Consumato a ${mese}`, `Used in ${mese}`))}</div>
    <div class="dm-res-grande"><strong>${esc(kwhScritti(r.kwh))}</strong><small>kWh</small>${confrontoMarkup(r)}</div>
    ${numeri ? `<div class="dm-res-numeri">${numeri}</div>` : ""}
    ${barreMarkup(r)}
    ${nota}
  </div>
  ${carichiMarkup(r)}
  ${consigliMarkup(r)}`;
}

function vuotoMarkup(icona, titolo, testo) {
  return `<div class="dm-res-carta dm-res-vuoto"><span aria-hidden="true">${icona}</span><b>${esc(titolo)}</b><small>${esc(testo)}</small></div>`;
}

async function disegna() {
  const pannello = doc?.getElementById("ed-pane-resoconto");
  if (!pannello || !state.aperto) return;
  const giro = ++state.giro;
  const mese = meseScelto();
  pannello.dataset.dmResMese = mese;
  if (!state.cache.has(`mese|${mese}`))
    pannello.innerHTML = `<div class="dm-res-carta dm-res-vuoto" data-dm-res-carica><span class="dm-res-spin"></span>${esc(t("Chiedo i giorni all'add-on…", "Asking the add-on for the days…"))}</div>`;
  let giorni;
  try {
    giorni = await giorniDelPonte(mese);
  } catch (_errore) {
    if (giro !== state.giro) return;
    pannello.dataset.dmResStato = "senza-ponte";
    pannello.innerHTML = vuotoMarkup(
      "🧾",
      t("Il resoconto lo prepara l'add-on GdAHome", "The GdAHome add-on prepares this report"),
      t(
        "L'add-on tiene i giorni dell'energia in casa, anche a plancia chiusa: si apre subito e non aspetta Home Assistant. Aggiornalo all'ultima versione per vederlo qui.",
        "The add-on keeps the energy days at home, even with the dashboard closed: it opens at once and doesn't wait for Home Assistant. Update it to the latest version to see it here.",
      ),
    );
    return;
  }
  if (giro !== state.giro) return;
  const r = resocontoDelMese(giorni, mese, {
    fasce: readJson(CHIAVE_FASCE, {}),
    oggi: oggiScritto(),
  });
  if (!r) {
    const nome = nomeDelMese(mese);
    pannello.dataset.dmResStato = "vuoto";
    pannello.innerHTML = vuotoMarkup(
      "📭",
      t(`Di ${nome} l'add-on non ha giorni`, `The add-on has no days for ${nome}`),
      t(
        "Comincia a contare dal giorno in cui è acceso: il resoconto si riempie giorno per giorno.",
        "It counts from the day it was turned on: the report fills up day by day.",
      ),
    );
    return;
  }
  pannello.dataset.dmResStato = "pronto";
  pannello.innerHTML = resocontoMarkup(r);
}

/* ── la linguetta ─────────────────────────────────────────────────────── */

function assicura() {
  const linguette = doc?.querySelector("#page-energy .ed-inner-tabs");
  const analisi = doc?.getElementById("ed-pane-analisi");
  if (!linguette || !analisi) return false;
  if (!doc.getElementById("ed-tab-res")) {
    const tasto = doc.createElement("button");
    tasto.type = "button";
    tasto.className = "ed-inner-tab";
    tasto.id = "ed-tab-res";
    tasto.dataset.dmResApri = "";
    tasto.textContent = `🧾 ${t("Resoconto", "Monthly report")}`;
    linguette.appendChild(tasto);
  }
  if (!doc.getElementById("ed-pane-resoconto")) {
    const pannello = doc.createElement("div");
    pannello.id = "ed-pane-resoconto";
    pannello.className = "dm-res";
    pannello.hidden = true;
    analisi.after(pannello);
  }
  return true;
}

export function apriIlResoconto() {
  if (!assicura()) return false;
  state.aperto = true;
  for (const id of ["ed-pane-panoramica", "ed-pane-analisi"]) {
    const nodo = doc.getElementById(id);
    if (nodo) nodo.style.display = "none";
  }
  for (const id of ["ed-tab-pan", "ed-tab-ana"]) doc.getElementById(id)?.classList.remove("active");
  doc.getElementById("ed-tab-res")?.classList.add("active");
  doc.getElementById("ed-pane-resoconto").hidden = false;
  disegna();
  return true;
}

function chiudi() {
  state.aperto = false;
  state.giro += 1;
  doc.getElementById("ed-tab-res")?.classList.remove("active");
  const pannello = doc.getElementById("ed-pane-resoconto");
  if (pannello) pannello.hidden = true;
}

const CSS = `
.dm-res{
  --res-card:var(--card-bg,#fff);--res-soft:var(--surface-2,#f7f9fc);--res-sunk:var(--surface-3,#eef2f8);
  --res-line:var(--card-border,#e6ecf3);--res-text:var(--text,#0f172a);--res-dim:var(--text-dim,#64748b);
  --res-shadow:0 4px 20px rgba(15,23,42,.06),0 1px 4px rgba(15,23,42,.04);
  --res-c:124,58,237;--res-sole:22,163,74;--res-giu:22,163,74;--res-su:220,38,38;
  display:flex;flex-direction:column;gap:14px;margin-top:14px;color:var(--res-text)
}
.dm-res[hidden]{display:none}
html[data-theme="dark"] .dm-res{
  --res-card:var(--card-bg,#151b26);--res-soft:var(--surface-2,#1b2230);--res-sunk:var(--surface-3,#232c3d);
  --res-line:var(--card-border,#2a3445);--res-text:var(--text,#e8edf5);--res-dim:var(--text-dim,#94a3b8);
  --res-shadow:0 4px 20px rgba(0,0,0,.38),0 1px 4px rgba(0,0,0,.26);
  --res-c:167,139,250;--res-sole:74,222,128;--res-giu:74,222,128;--res-su:248,113,113
}
.dm-res-carta{background:var(--res-card);border:1px solid var(--res-line);border-radius:22px;box-shadow:var(--res-shadow)}
.dm-res-testa{padding:18px 20px 14px}
.dm-res-etichetta{font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--res-dim)}
.dm-res-grande{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 10px;margin-top:4px}
.dm-res-grande strong{font-size:44px;line-height:1.05;font-weight:800;letter-spacing:-1px;font-variant-numeric:tabular-nums}
.dm-res-grande small{font-size:18px;font-weight:700;color:var(--res-dim)}
.dm-res-chip{margin-left:auto;align-self:center;padding:5px 12px;border-radius:999px;font-size:12.5px;font-weight:800;white-space:nowrap}
.dm-res-chip[data-dm-res-verso="giu"]{background:rgba(var(--res-giu),.14);color:rgb(var(--res-giu))}
.dm-res-chip[data-dm-res-verso="su"]{background:rgba(var(--res-su),.12);color:rgb(var(--res-su))}
.dm-res-numeri{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:6px;font-size:13.5px;font-weight:650;color:var(--res-dim)}
.dm-res-numeri b{color:var(--res-text);font-weight:800}
.dm-res-numeri [data-dm-res-sole] b,.dm-res-numeri [data-dm-res-risparmio] b{color:rgb(var(--res-sole))}
.dm-res-barre{display:flex;align-items:flex-end;gap:3px;height:120px;margin-top:16px}
.dm-res-col{flex:1;min-width:0;height:100%;display:flex;align-items:flex-end;border-radius:5px;background:var(--res-soft)}
.dm-res-col i{display:block;width:100%;border-radius:5px;background:linear-gradient(180deg,rgba(var(--res-c),1),rgba(var(--res-c),.7))}
.dm-res-col[data-oggi] i{background:linear-gradient(180deg,rgba(var(--res-c),.55),rgba(var(--res-c),.35))}
.dm-res-col[data-vuota]{background:repeating-linear-gradient(135deg,var(--res-sunk) 0 3px,transparent 3px 6px)}
.dm-res-col[data-futura]{background:var(--res-soft);opacity:.5}
.dm-res-assi{display:flex;justify-content:space-between;margin-top:6px;font-size:11.5px;font-weight:650;color:var(--res-dim)}
.dm-res-nota{margin:10px 0 0;font-size:12.5px;line-height:1.45;color:var(--res-dim)}
.dm-res-titolo{display:flex;align-items:baseline;gap:8px;margin:4px 4px -4px}
.dm-res-titolo b{font-size:16px;font-weight:800}
.dm-res-titolo span{font-size:12.5px;font-weight:650;color:var(--res-dim)}
.dm-res-carichi{list-style:none;margin:0;padding:6px 0}
.dm-res-carico{padding:10px 18px}
.dm-res-carico + .dm-res-carico{border-top:1px solid var(--res-line)}
.dm-res-carico-testa{display:flex;align-items:baseline;gap:10px}
.dm-res-carico-testa b{flex:1;min-width:0;font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dm-res-carico-testa span{font-size:13px;font-weight:700;color:var(--res-dim);white-space:nowrap;font-variant-numeric:tabular-nums}
.dm-res-carico-barra{height:7px;margin-top:7px;border-radius:999px;background:var(--res-soft);overflow:hidden}
.dm-res-carico-barra i{display:block;height:100%;border-radius:999px;background:rgb(var(--res-c))}
.dm-res-consigli{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.dm-res-consiglio{display:flex;gap:14px;align-items:flex-start;padding:14px 18px;border-radius:20px;background:linear-gradient(180deg,rgba(var(--res-sole),.08),rgba(var(--res-sole),.02)),var(--res-card);border:1px solid rgba(var(--res-sole),.28);box-shadow:var(--res-shadow)}
.dm-res-consiglio-icona{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:rgba(var(--res-sole),.14);font-size:19px}
.dm-res-consiglio b{display:block;font-size:14.5px;font-weight:800}
.dm-res-consiglio p{margin:3px 0 0;font-size:13px;line-height:1.5;font-weight:600;color:var(--res-dim)}
.dm-res-vuoto{display:flex;flex-direction:column;align-items:center;gap:8px;padding:40px 18px;text-align:center;color:var(--res-dim);font-size:13px;font-weight:650;line-height:1.5}
.dm-res-vuoto > span{font-size:30px}
.dm-res-vuoto b{color:var(--res-text);font-size:16px}
.dm-res-vuoto small{max-width:60ch;font-size:13px}
.dm-res-spin{width:26px;height:26px;border-radius:50%;border:3px solid var(--res-sunk);border-top-color:rgb(var(--res-c));animation:dm-res-gira .8s linear infinite}
@keyframes dm-res-gira{to{transform:rotate(360deg)}}
@media (max-width:640px){
  .dm-res-testa{padding:16px}
  .dm-res-grande strong{font-size:38px}
  .dm-res-chip{margin-left:0}
  .dm-res-barre{height:100px;gap:2px}
  .dm-res-carico{padding:10px 16px}
  .dm-res-consiglio{padding:12px 14px;gap:12px}
}
`;

export function installIlResocontoDellEnergia() {
  if (state.installed || !doc) return false;
  state.installed = true;
  installStyle(STYLE_ID, CSS);
  assicura();
  root.apriIlResocontoDellEnergia = apriIlResoconto;
  doc.addEventListener(
    "click",
    (evento) => {
      const bersaglio = evento.target;
      if (bersaglio?.closest?.("#ed-tab-res")) {
        apriIlResoconto();
        return;
      }
      if (state.aperto && bersaglio?.closest?.("#ed-tab-pan, #ed-tab-ana")) chiudi();
    },
    true,
  );
  doc.addEventListener("change", (evento) => {
    if (!state.aperto) return;
    if (evento.target?.closest?.("#ed-sel-month, #ed-sel-year")) disegna();
  });
  /* La pagina si ridisegna: la linguetta resta, e se era aperta resta aperta. */
  root.addEventListener?.("dashboardmodern:state-changed", () => {
    assicura();
    if (state.aperto && doc.getElementById("ed-pane-resoconto")?.hidden) apriIlResoconto();
  });
  return true;
}
