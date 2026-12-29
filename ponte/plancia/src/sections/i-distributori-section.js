/* I prezzi dei distributori vicino a casa, nella pagina Auto (#621).
 *
 * Dal campo: «Vorrei avere una panoramica dei prezzi dei distributori nelle
 * mie zone».
 *
 * Due cose. Nel Config, scheda Auto, un blocco «Prezzi dei distributori»:
 * spento di serie — chi non lo accende non scarica niente —, con il
 * carburante, quanto lontano guardare e quali zone di Home Assistant (casa, e
 * chi ne ha altre: il lavoro, la casa al mare); e, a chi ha piu' di un'auto,
 * con quali si vedono (#713: «solo in quella a Gasolio»). Nella pagina Auto,
 * in fondo,
 * una carta con i distributori di ogni zona dal meno caro: marca, indirizzo,
 * distanza, il prezzo al litro e se e' self. Toccandone uno si apre sulla
 * mappa.
 *
 * I prezzi li trova il ponte (`ponte/carburanti/vicino`), sugli elenchi che
 * il Ministero pubblica ogni mattina: si scarica tutta l'Italia e si cerca in
 * casa, a nessuno si dice dove sta la casa. Per questo la carta c'e' solo
 * dove c'e' il ponte, e solo in Italia ha qualcosa da dire.
 *
 * I conti stanno in `core/i-distributori.js`.
 */
import {
  CARBURANTI,
  CASELLA_DEI_DISTRIBUTORI,
  IN_VISTA,
  RAGGI_KM,
  RICHIEDI_DOPO,
  chiaveDellaDomanda,
  classifica,
  euroScritto,
  giornoScritto,
  leZone,
  sceltePulite,
  siVedonoConQuestaAuto,
  zoneScelte,
} from "../core/i-distributori.js";
import { linkDellaMappa } from "../core/auto-termica.js";
import { VEHICLE_KEY_FIELD } from "../core/vehicle-model.js";
import { activeVehicle, profiles } from "./ev-section.js";
import { chiediAlPonte, ilPonteCE } from "./i-dispositivi-dal-ponte-section.js";
import {
  allStates,
  chiediAHomeAssistant,
  clean,
  doc,
  esc,
  installStyle,
  NOTA_DI_SCHEDA,
  onEditorRedraw,
  quandoSiCambiaPagina,
  readJson,
  root,
  senzaCadere,
  t,
  wrapFunction,
  writeJsonIfChanged,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_DISTRIBUTORI__";
const state = (root[KEY] ||= {
  installed: false,
  dati: null,
  chiave: "",
  quando: 0,
  inCorso: "",
  errore: false,
  aperte: {},
  casa: null,
  casaChiesta: false,
  firma: "",
});

const SCHEDA = "sez2";
const BLOCCO = "dm-distributori-config";
const CARTA = "dm-distributori";

/* Quanto si aspetta il ponte: la prima volta scarica gli elenchi. */
const ATTESA = 120_000;

export function scelteDeiDistributori() {
  return sceltePulite(readJson(CASELLA_DEI_DISTRIBUTORI, {}));
}

export function scriviLeScelte(scelte) {
  const pulite = sceltePulite(scelte);
  writeJsonIfChanged(CASELLA_DEI_DISTRIBUTORI, pulite);
  return pulite;
}

function nomeDelCarburante(carburante) {
  if (carburante === "gasolio") return t("Gasolio", "Diesel");
  if (carburante === "gpl") return t("GPL", "LPG");
  if (carburante === "metano") return t("Metano", "CNG");
  return t("Benzina", "Petrol");
}

function zoneNote() {
  return leZone(allStates(), state.casa).map((zona) => ({
    ...zona,
    nome: zona.nome || t("Casa", "Home"),
  }));
}

/* Le vetture di casa che hanno una chiave: `[{ chiave, nome }]`. */
function leAuto() {
  const auto = [];
  for (const vettura of profiles() || []) {
    const chiave = clean(vettura?.[VEHICLE_KEY_FIELD]);
    if (!chiave || auto.some((una) => una.chiave === chiave)) continue;
    auto.push({ chiave, nome: clean(vettura?.name) || t("Auto", "Car") });
  }
  return auto;
}

/* Se con la vettura in vista i prezzi si vedono (#713). */
function conQuestaAuto(scelte) {
  return siVedonoConQuestaAuto(
    scelte,
    activeVehicle()?.[VEHICLE_KEY_FIELD],
    leAuto().map((una) => una.chiave),
  );
}

/* Casa, per quando `zone.home` non e' fra gli stati: Home Assistant lo dice a
 * chi glielo chiede (`get_config`). Lo si chiede una volta. */
function chiediLaCasa() {
  if (state.casa || state.casaChiesta) return;
  state.casaChiesta = true;
  chiediAHomeAssistant({ type: "get_config" })
    .then((config) => {
      const lat = Number(config?.latitude);
      const lon = Number(config?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      state.casa = { latitude: lat, longitude: lon, location_name: clean(config?.location_name) };
      aggiorna();
    })
    .catch(() => {});
}

/* ── la carta nella pagina Auto ──────────────────────────────────────────── */

function lingua() {
  return clean(doc?.documentElement?.lang) || "it";
}

function rigaMarkup(riga, primo, carburante) {
  const dove = [riga.indirizzo, riga.comune].filter(Boolean).join(", ");
  const km = Number(riga.km);
  const distanza = Number.isFinite(km)
    ? `${km.toLocaleString(lingua(), { maximumFractionDigits: 1 })} km`
    : "";
  const sotto = [dove, distanza, riga.autostrada ? t("in autostrada", "on the motorway") : ""]
    .filter(Boolean)
    .join(" · ");
  const unita = carburante === "metano" ? "€/kg" : "€/L";
  const modo = riga.prezzo.self ? t("self", "self-service") : t("servito", "attended");
  const speciale = riga.prezzo.speciale && riga.prezzo.nome ? ` · ${riga.prezzo.nome}` : "";
  return `<li><a class="dm-distributori-riga" data-primo="${primo}" href="${esc(
    linkDellaMappa({ lat: Number(riga.lat), lon: Number(riga.lon) }),
  )}" target="_blank" rel="noopener noreferrer">
      <span class="dm-distributori-nome"><b>${esc(riga.nome)}</b><small>${esc(sotto)}</small></span>
      <span class="dm-distributori-prezzo"><b>${esc(euroScritto(riga.prezzo.euro, lingua()))}</b><small>${esc(
        `${unita} · ${modo}${speciale}`,
      )}</small></span>
    </a></li>`;
}

function zonaMarkup(zona, indice, scelte, conTitolo) {
  const righe = classifica(state.dati?.distributori, scelte.carburante, indice);
  const titolo = conTitolo ? `<h4 class="dm-distributori-zona-nome">${esc(zona.nome)}</h4>` : "";
  if (!righe.length)
    return `<div class="dm-distributori-zona">${titolo}<p class="dm-distributori-vuoto">${esc(
      t(
        "Nessun distributore con questo carburante qui vicino.",
        "No station with this fuel nearby.",
      ),
    )}</p></div>`;
  const aperta = state.aperte[zona.id] === true;
  const viste = aperta ? righe : righe.slice(0, IN_VISTA);
  const altro =
    righe.length > IN_VISTA
      ? `<button type="button" class="dm-distributori-tutti" data-dm-distributori-tutti="${esc(zona.id)}">${esc(
          aperta
            ? t("Mostra meno", "Show fewer")
            : `${t("Mostra tutti", "Show all")} (${righe.length})`,
        )}</button>`
      : "";
  return `<div class="dm-distributori-zona">${titolo}
      <ol class="dm-distributori-elenco">${viste.map((riga, i) => rigaMarkup(riga, i === 0, scelte.carburante)).join("")}</ol>
      ${altro}
    </div>`;
}

function cartaMarkup(scelte, zone) {
  const tasti = CARBURANTI.map(
    (carburante) =>
      `<button type="button" class="dm-distributori-tasto" data-dm-distributori-carburante="${carburante}" aria-pressed="${
        carburante === scelte.carburante
      }">${esc(nomeDelCarburante(carburante))}</button>`,
  ).join("");
  let corpo = "";
  if (state.dati) {
    corpo = zone.map((zona, indice) => zonaMarkup(zona, indice, scelte, zone.length > 1)).join("");
    const giorno = giornoScritto(state.dati.estratto);
    corpo += `<p class="dm-distributori-fonte">${esc(
      t(
        "Prezzi comunicati dai gestori al Ministero delle Imprese e del Made in Italy.",
        "Prices reported by station operators to the Italian Ministry of Enterprises.",
      ),
    )}${giorno ? ` ${esc(t("Elenco del", "List of"))} ${esc(giorno)}.` : ""}</p>`;
  } else if (state.errore) {
    corpo = `<p class="dm-distributori-vuoto">${esc(
      t(
        "I prezzi adesso non si scaricano. Riprova più tardi.",
        "Prices can't be downloaded right now. Try again later.",
      ),
    )}</p>`;
  } else if (!zone.length) {
    corpo = `<p class="dm-distributori-vuoto">${esc(
      t(
        "Non so dove sta la casa: scegli una zona nel Config, scheda Auto.",
        "I don't know where home is: pick a zone in the Config, Car tab.",
      ),
    )}</p>`;
  } else {
    corpo = `<p class="dm-distributori-vuoto">${esc(t("Sto scaricando i prezzi…", "Downloading prices…"))}</p>`;
  }
  return `<div class="dm-auto-carta-testa">
      <span class="dm-auto-carta-ico" aria-hidden="true">⛽</span>
      <span class="dm-auto-carta-titolo">${esc(t("Prezzi dei distributori", "Fuel station prices"))}</span>
      <small class="dm-distributori-raggio">${esc(`${scelte.km} km`)}</small>
    </div>
    <div class="dm-distributori-tasti" role="group">${tasti}</div>
    ${corpo}`;
}

async function chiedi(zone, km, chiave) {
  state.inCorso = chiave;
  try {
    const dati = await chiediAlPonte(
      { type: "ponte/carburanti/vicino", punti: zone.map(({ lat, lon }) => ({ lat, lon })), km },
      ATTESA,
    );
    if (state.inCorso !== chiave) return;
    state.dati = dati && Array.isArray(dati.distributori) ? dati : null;
    state.errore = !state.dati;
    state.chiave = chiave;
    state.quando = Date.now();
  } catch (_errore) {
    if (state.inCorso !== chiave) return;
    /* I prezzi di prima, se sono della stessa domanda, restano: meglio ieri
     * che niente. */
    if (state.chiave !== chiave) state.dati = null;
    state.errore = !state.dati;
    state.quando = Date.now();
  } finally {
    if (state.inCorso === chiave) state.inCorso = "";
    dipingi();
  }
}

function paginaAuto() {
  return doc?.getElementById?.("page-ev") || null;
}

function dipingi() {
  const pagina = paginaAuto();
  if (!pagina) return;
  const scelte = scelteDeiDistributori();
  let carta = doc.getElementById(CARTA);
  if (!scelte.acceso || !ilPonteCE() || !conQuestaAuto(scelte)) {
    carta?.remove();
    state.firma = "";
    return;
  }
  const zone = zoneScelte(scelte, zoneNote());
  if (!carta) {
    carta = doc.createElement("section");
    carta.id = CARTA;
    carta.className = "dm-auto-carta dm-distributori";
    state.firma = "";
  }
  if (carta.parentElement !== pagina || carta !== pagina.lastElementChild) pagina.append(carta);
  const firma = JSON.stringify([
    scelte,
    zone,
    state.chiave,
    state.quando,
    state.errore,
    state.aperte,
    lingua(),
  ]);
  if (firma === state.firma) return;
  state.firma = firma;
  carta.innerHTML = cartaMarkup(scelte, zone);
}

/** Ridisegna la carta e, se la pagina Auto e' in vista e i prezzi sono
 * vecchi o di un'altra domanda, li richiede. */
export function aggiorna() {
  const pagina = paginaAuto();
  if (!pagina) return false;
  const scelte = scelteDeiDistributori();
  /* Con un'auto che non li vuole non si chiede niente al ponte. */
  if (!scelte.acceso || !ilPonteCE() || !conQuestaAuto(scelte)) {
    dipingi();
    return false;
  }
  const zone = zoneScelte(scelte, zoneNote());
  if (!zone.length) chiediLaCasa();
  const chiave = chiaveDellaDomanda(zone, scelte.km);
  /* Un'altra domanda: i prezzi di prima non sono di queste zone. */
  if (state.chiave && state.chiave !== chiave) {
    state.dati = null;
    state.chiave = "";
    state.errore = false;
  }
  dipingi();
  if (!zone.length || !pagina.classList.contains("active")) return false;
  if (state.inCorso === chiave) return false;
  const freschi = state.chiave === chiave || state.errore;
  if (freschi && Date.now() - state.quando < RICHIEDI_DOPO) return false;
  void chiedi(zone, scelte.km, chiave);
  return true;
}

/* ── il blocco nel Config, scheda Auto ───────────────────────────────────── */

function schedaAttiva() {
  return clean(doc?.querySelector?.(".ed-tab.active")?.dataset?.tab);
}

function corpoDelBlocco() {
  const scelte = scelteDeiDistributori();
  const titolo = t("Prezzi dei distributori", "Fuel station prices");
  const carburanti = CARBURANTI.map(
    (carburante) =>
      `<option value="${carburante}"${carburante === scelte.carburante ? " selected" : ""}>${esc(nomeDelCarburante(carburante))}</option>`,
  ).join("");
  const raggi = RAGGI_KM.map(
    (km) => `<option value="${km}"${km === scelte.km ? " selected" : ""}>${km} km</option>`,
  ).join("");
  const zone = zoneNote()
    .map(
      (zona) =>
        `<label class="dm-distributori-zona-scelta"><input type="checkbox" data-dm-distributori-zona="${esc(zona.id)}"${
          scelte.zone.includes(zona.id) ? " checked" : ""
        }> <span>${esc(zona.nome)}</span></label>`,
    )
    .join("");
  /* Con una vettura sola non c'e' niente da scegliere. */
  const vetture = leAuto();
  const volute = scelte.auto.filter((chiave) => vetture.some((una) => una.chiave === chiave));
  const auto =
    vetture.length > 1
      ? vetture
          .map(
            (una) =>
              `<label class="dm-distributori-zona-scelta"><input type="checkbox" data-dm-distributori-auto="${esc(una.chiave)}"${
                !volute.length || volute.includes(una.chiave) ? " checked" : ""
              }> <span>${esc(una.nome)}</span></label>`,
          )
          .join("")
      : "";
  return `<div class="ed-slot-lbl">⛽ ${esc(titolo)}</div>
    <div class="dm-distributori-nota">${esc(
      t(
        "Nella pagina Auto, i distributori vicino alle tue zone dal meno caro. Solo in Italia: sono i prezzi che i gestori comunicano al Ministero. La casa scarica l'elenco di tutta Italia e cerca da sé: a nessuno dice dove sei.",
        "On the Car page, the fuel stations near your zones, cheapest first. Italy only: these are the prices operators report to the Ministry. Your home downloads the list for the whole country and searches it locally: it tells nobody where you are.",
      ),
    )}</div>
    <label class="dm-distributori-acceso"><input type="checkbox" data-dm-distributori-acceso${scelte.acceso ? " checked" : ""}> <span>${esc(
      t("Mostra i prezzi dei distributori", "Show fuel station prices"),
    )}</span></label>
    <div class="dm-distributori-scelte"${scelte.acceso ? "" : " hidden"}>
      <label><span>${esc(t("Carburante", "Fuel"))}</span><select class="ed-input" data-dm-distributori-campo="carburante">${carburanti}</select></label>
      <label><span>${esc(t("Quanto lontano", "How far"))}</span><select class="ed-input" data-dm-distributori-campo="km">${raggi}</select></label>
      ${zone ? `<div class="dm-distributori-zone"><span>${esc(t("Zone", "Zones"))}</span>${zone}</div>` : ""}
      ${auto ? `<div class="dm-distributori-zone"><span>${esc(t("Mostra con queste auto", "Show with these cars"))}</span>${auto}</div>` : ""}
    </div>`;
}

export function ensureBloccoDeiDistributori() {
  if (!doc || schedaAttiva() !== SCHEDA || !ilPonteCE()) {
    doc?.getElementById?.(BLOCCO)?.remove();
    return false;
  }
  const corpo = doc.getElementById("ed-body");
  if (!corpo) return false;
  chiediLaCasa();
  let blocco = doc.getElementById(BLOCCO);
  const firma = JSON.stringify([
    scelteDeiDistributori(),
    zoneNote().map((zona) => [zona.id, zona.nome]),
    leAuto(),
    lingua(),
  ]);
  if (blocco && blocco.dataset.firma === firma && blocco.parentElement === corpo) return true;
  if (!blocco) {
    blocco = doc.createElement("div");
    blocco.id = BLOCCO;
    blocco.className = "ed-slot dm-distributori-config";
  }
  blocco.dataset.firma = firma;
  blocco.innerHTML = corpoDelBlocco();
  if (blocco.parentElement !== corpo) corpo.append(blocco);
  return true;
}

function onChange(evento) {
  const blocco = evento.target?.closest?.(`#${BLOCCO}`);
  if (!blocco) return;
  const scelte = scelteDeiDistributori();
  const acceso = blocco.querySelector("[data-dm-distributori-acceso]");
  if (acceso) scelte.acceso = acceso.checked;
  for (const campo of blocco.querySelectorAll("[data-dm-distributori-campo]")) {
    if (campo.dataset.dmDistributoriCampo === "km") scelte.km = Number(campo.value);
    else scelte.carburante = campo.value;
  }
  const caselle = [...blocco.querySelectorAll("[data-dm-distributori-zona]")];
  if (caselle.length) {
    scelte.zone = caselle
      .filter((casella) => casella.checked)
      .map((casella) => casella.dataset.dmDistributoriZona);
  }
  const vetture = [...blocco.querySelectorAll("[data-dm-distributori-auto]")];
  if (vetture.length) {
    const spuntate = vetture.filter((casella) => casella.checked);
    /* Tutte o nessuna e' la stessa cosa: con tutte. Nessuna spuntata sarebbe
     * un interruttore spento scritto in un altro modo, e quello c'e' gia'. */
    scelte.auto =
      spuntate.length && spuntate.length < vetture.length
        ? spuntate.map((casella) => casella.dataset.dmDistributoriAuto)
        : [];
  }
  scriviLeScelte(scelte);
  ensureBloccoDeiDistributori();
  aggiorna();
}

function onClick(evento) {
  const tasto = evento.target?.closest?.("[data-dm-distributori-carburante]");
  if (tasto) {
    scriviLeScelte({
      ...scelteDeiDistributori(),
      carburante: tasto.dataset.dmDistributoriCarburante,
    });
    aggiorna();
    return;
  }
  const tutti = evento.target?.closest?.("[data-dm-distributori-tutti]");
  if (tutti) {
    const zona = tutti.dataset.dmDistributoriTutti;
    state.aperte = { ...state.aperte, [zona]: !state.aperte[zona] };
    dipingi();
  }
}

function installStili() {
  installStyle(
    "dm-distributori-style",
    `
    #page-ev .dm-distributori{margin-top:14px}
    /* Sotto la pagina Auto nuova: il suo fondo fa gia' da stacco, e la carta
       prende la forma delle sue. */
    #page-ev[data-dm-nuova] .dm-distributori{margin:-22px 0 40px;padding:18px 20px;border-radius:22px;
      border-color:var(--card-border,#e2e8f0);background:var(--card-bg,#fff);
      box-shadow:var(--shadow-sculpted,0 6px 18px rgba(15,23,42,.07))}
    #page-ev .dm-distributori-raggio{margin-left:auto;font-size:12px;font-weight:700;color:var(--text-dim,#64748b)}
    #page-ev .dm-distributori-tasti{display:flex;flex-wrap:wrap;gap:6px}
    #page-ev .dm-distributori-tasto{
      appearance:none;border:1px solid var(--card-border,rgba(148,163,184,.3));background:transparent;color:inherit;
      font:inherit;font-size:13px;font-weight:700;padding:6px 12px;border-radius:999px;cursor:pointer}
    #page-ev .dm-distributori-tasto[aria-pressed="true"]{background:var(--accent,#2563eb);border-color:var(--accent,#2563eb);color:#fff}
    #page-ev .dm-distributori-zona{display:grid;gap:8px;min-width:0}
    #page-ev .dm-distributori-zona-nome{margin:4px 0 0;font-size:13px;font-weight:800;letter-spacing:.02em;color:var(--text-dim,#64748b)}
    #page-ev .dm-distributori-elenco{list-style:none;margin:0;padding:0;display:grid;gap:6px}
    #page-ev .dm-distributori-riga{
      display:flex;align-items:center;gap:12px;min-width:0;padding:10px 12px;border-radius:14px;
      background:rgba(148,163,184,.1);color:inherit;text-decoration:none}
    #page-ev .dm-distributori-riga[data-primo="true"]{background:rgba(34,197,94,.14);box-shadow:inset 0 0 0 1px rgba(34,197,94,.4)}
    #page-ev .dm-distributori-nome{display:grid;gap:2px;min-width:0;flex:1 1 auto}
    #page-ev .dm-distributori-nome b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #page-ev .dm-distributori-nome small{font-size:12px;color:var(--text-dim,#64748b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #page-ev .dm-distributori-prezzo{display:grid;justify-items:end;gap:1px;flex:0 0 auto}
    #page-ev .dm-distributori-prezzo b{font-size:20px;font-variant-numeric:tabular-nums;line-height:1.1}
    #page-ev .dm-distributori-riga[data-primo="true"] .dm-distributori-prezzo b{color:#15803d}
    #page-ev .dm-distributori-prezzo small{font-size:11px;color:var(--text-dim,#64748b);white-space:nowrap}
    #page-ev .dm-distributori-tutti{
      appearance:none;border:0;background:transparent;color:var(--accent,#2563eb);font:inherit;font-size:13px;
      font-weight:700;padding:6px 2px;justify-self:start;cursor:pointer}
    #page-ev :is(.dm-distributori-vuoto,.dm-distributori-fonte){margin:0;${NOTA_DI_SCHEDA}}
    [data-theme="dark"] #page-ev .dm-distributori-riga[data-primo="true"] .dm-distributori-prezzo b{color:#4ade80}
    #${BLOCCO}{margin-bottom:16px;display:grid;gap:8px}
    #${BLOCCO} .dm-distributori-nota{${NOTA_DI_SCHEDA}}
    #${BLOCCO} :is(.dm-distributori-acceso,.dm-distributori-zona-scelta){display:flex;align-items:center;gap:8px;font-size:14px;cursor:pointer}
    #${BLOCCO} .dm-distributori-scelte{display:grid;gap:10px}
    #${BLOCCO} .dm-distributori-scelte[hidden]{display:none}
    #${BLOCCO} .dm-distributori-scelte>label{display:grid;gap:4px;font-size:13px}
    #${BLOCCO} .dm-distributori-zone{display:grid;gap:6px;font-size:13px}
    `,
  );
}

export function installDistributori() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStili();
  doc.addEventListener("change", onChange);
  doc.addEventListener("click", onClick);
  /* La pagina Auto che si apre: e' il momento di guardare i prezzi. E gli
   * annunci del guscio: gli stati (le zone) arrivano dopo di noi. */
  quandoSiCambiaPagina(aggiorna);
  /* E l'auto che cambia: i prezzi possono valere per una e non per l'altra.
   * Il cambio d'auto e' del guscio, che puo' arrivare dopo di noi: ci si
   * aggancia adesso e, se non c'era ancora, ai suoi annunci. */
  const alCambioDAuto = () => wrapFunction("cdEvApplyCar", "__dmDistributori", () => aggiorna());
  alCambioDAuto();
  for (const evento of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:persistence-restored",
  ])
    root.addEventListener?.(evento, () => {
      alCambioDAuto();
      aggiorna();
    });
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState !== "hidden") aggiorna();
  });
  root.addEventListener?.("storage", (evento) => {
    if (evento.key === CASELLA_DEI_DISTRIBUTORI || evento.key === null) aggiorna();
  });
  onEditorRedraw("__dmDistributori", () => root.queueMicrotask?.(ensureBloccoDeiDistributori));
  ensureBloccoDeiDistributori();
  aggiorna();
  return true;
}

senzaCadere(installDistributori);
