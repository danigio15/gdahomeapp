/* «Integrazioni»: la finestra da cui si collega la casa.
 *
 * «Nella parte iniziale del config metterei una nuova sezione chiamata
 * integrazioni. Dove lì mettere l'auto, che in realtà ha anche le moto,
 * centrali antifurti, e poi struttura anche le integrazioni per inverter,
 * elettrodomestici, per tutto. Così, se riusciamo a strutturare tutto, mano
 * mano ci staccheremo completamente da Home Assistant.»
 *
 * Una pagina sola per collegare: si sceglie una famiglia («Inverter e
 * batterie»), si tocca la marca, si risponde alle domande. Chi serve quella
 * marca — un'integrazione scritta da GdAHome o una di Home Assistant — lo sa
 * il ponte (`ponte/src/collega.js`): qui si vede un segno accanto al nome, e
 * il giro è lo stesso. Il giorno che una marca passa dalla seconda alla prima
 * questa pagina non cambia.
 *
 * «Integrazioni non lo volevo in configura entità, ma fuori»: non è una
 * scheda dell'editor. È una finestra sua, che si apre dalla pagina
 * Configurazione (`la-pagina-configurazione-section.js`), accanto a
 * «Configura Entità» e non dentro.
 *
 * E quello che si collega va da solo nella plancia: la finestra dice cosa sono
 * i dispositivi arrivati e dove li ha messi (`dalla-integrazione-section.js`).
 */
import {
  FAMIGLIE,
  IN_PRIMA_PAGINA,
  cosaFaLaNostra,
  dentroLaFamiglia,
  famiglieConQualcosa,
  iConti,
  laFamiglia,
  leMarche,
  vaGuardata,
} from "../core/integrazioni-del-config.js";
import { creaLaMemoriaDeiLoghi } from "../core/loghi-degli-aggiornamenti.js";
import { DOVE_SI_COMPRA } from "./automazioni-section.js";
import {
  STILI_DELL_ESITO,
  esitoMarkup,
  mettiNellaPlancia,
  rileggiLEsito,
  scegliDove,
} from "./dalla-integrazione-section.js";
import { apriLaProcedura } from "./procedura-guidata-section.js";
import {
  activeLocale,
  chiediAHomeAssistant,
  clean,
  doc,
  esc,
  installStyle,
  root,
  t,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_INTEGRAZIONI__";
const state = (root[KEY] ||= {
  installed: false,
  stato: null,
  catalogo: null,
  quando: 0,
  chiede: false,
  /* Perché non c'è niente da mostrare: «assente» (non c'è l'add-on),
   * «vietato» (non amministra), o la frase dell'errore. */
  senza: "",
  famiglia: "",
  cerca: "",
  aperta: "",
  quante: 0,
  inVolo: "",
  avviso: null,
  /* Cosa è arrivato dall'integrazione appena collegata, e dove è finito. */
  esito: null,
});

const FINESTRA = "dm-int-finestra";

const B = "dm-int";
const ASPETTA = 20_000;
const FRESCO = 60_000;
/* Le marche a video prima di «Mostra altre». */
const A_VOLTA = 24;

const ascoltano = new Set();
export function quandoCambianoLeIntegrazioni(chi) {
  ascoltano.add(chi);
}

const finestra = () => doc?.getElementById?.(FINESTRA) || null;
const aperta = () => Boolean(finestra()?.classList?.contains("show"));
const corpo = () => finestra()?.querySelector?.("[data-dm-int-pagina]") || null;
const lingua = () => clean(activeLocale()) || "it";
const conN = (frase, n) => frase.replace("{n}", String(n));

/* ── i nomi ───────────────────────────────────────────────────────────── */

function testiDellaFamiglia(chiave) {
  switch (chiave) {
    case "auto":
      return [
        t("Auto e moto", "Cars and motorbikes"),
        t(
          "La batteria, la ricarica, dove si trova e i viaggi.",
          "Battery, charging, location and trips.",
        ),
      ];
    case "antifurto":
      return [
        t("Centrali antifurto", "Alarm panels"),
        t("La centrale, le zone e gli inserimenti.", "The panel, its zones and arming."),
      ];
    case "energia":
      return [
        t("Inverter e batterie", "Inverters and batteries"),
        t(
          "Il fotovoltaico, l'accumulo e quello che producono.",
          "Solar panels, storage and what they produce.",
        ),
      ];
    case "ricarica":
      return [
        t("Colonnine di ricarica", "Charging stations"),
        t(
          "La colonnina di casa, quando carica e quanto.",
          "The home charger, when it charges and how much.",
        ),
      ];
    case "contatori":
      return [
        t("Contatori", "Meters"),
        t(
          "Corrente, acqua e gas: quanto si consuma.",
          "Electricity, water and gas: how much is used.",
        ),
      ];
    case "elettrodomestici":
      return [
        t("Elettrodomestici", "Appliances"),
        t("Lavatrice, lavastoviglie, forno e frigorifero.", "Washer, dishwasher, oven and fridge."),
      ];
    case "clima":
      return [
        t("Clima e riscaldamento", "Climate and heating"),
        t(
          "Condizionatori, termostati, caldaie e pompe di calore.",
          "Air conditioners, thermostats, boilers and heat pumps.",
        ),
      ];
    case "acqua":
      return [
        t("Irrigazione e piscina", "Irrigation and pool"),
        t(
          "Centraline del giardino, piscina e addolcitori.",
          "Garden controllers, pool and water softeners.",
        ),
      ];
    case "luci":
      return [
        t("Luci, prese e domotica", "Lights, plugs and smart home"),
        t(
          "Lampadine, prese, interruttori e i ponti che li guidano.",
          "Bulbs, plugs, switches and the bridges that run them.",
        ),
      ];
    case "tapparelle":
      return [
        t("Tapparelle e tende", "Shutters and blinds"),
        t("I motori di tapparelle, tende e finestre.", "Motors for shutters, blinds and windows."),
      ];
    case "porte":
      return [
        t("Serrature, cancelli e citofoni", "Locks, gates and intercoms"),
        t("Quello che si apre, e chi suona.", "What opens, and who is at the door."),
      ];
    case "telecamere":
      return [
        t("Telecamere", "Cameras"),
        t("Le telecamere e i registratori.", "Cameras and recorders."),
      ];
    case "robot":
      return [
        t("Robot", "Robots"),
        t("Aspirapolvere, lavapavimenti e tagliaerba.", "Vacuums, mops and lawn mowers."),
      ];
    case "media":
      return [
        t("Musica e TV", "Music and TV"),
        t("Altoparlanti, televisori e amplificatori.", "Speakers, TVs and amplifiers."),
      ];
    case "rete":
      return [
        t("Rete e server", "Network and servers"),
        t(
          "Router, dischi di rete, server e stampanti.",
          "Routers, network storage, servers and printers.",
        ),
      ];
    case "aria":
      return [
        t("Aria e sensori", "Air and sensors"),
        t(
          "Qualità dell'aria, stazioni meteo e purificatori.",
          "Air quality, weather stations and purifiers.",
        ),
      ];
    case "animali":
      return [
        t("Animali", "Pets"),
        t(
          "Mangiatoie, fontanelle, collari e acquari.",
          "Feeders, fountains, collars and aquariums.",
        ),
      ];
    case "persone":
      return [
        t("Persone e salute", "People and health"),
        t("Dove sono, l'orologio, la bilancia.", "Where they are, the watch, the scale."),
      ];
    case "altro":
      return [
        t("Altro", "Other"),
        t("Tutto quello che non sta in una famiglia.", "Everything that does not fit a family."),
      ];
    case "servizi":
      return [
        t("Servizi in rete", "Online services"),
        t(
          "Calendari, meteo, messaggi e assistenti.",
          "Calendars, weather, messages and assistants.",
        ),
      ];
    default:
      return [chiave, ""];
  }
}

/* Le integrazioni scritte da GdAHome: cosa fanno, in una riga. */
function cosaFa(una) {
  switch (una.chiave) {
    case "gdaauto":
      return t(
        "Collega l'auto o la moto della tua marca: batteria, ricarica, posizione e comandi.",
        "Connects the car or motorbike of your brand: battery, charging, location and controls.",
      );
    case "gdanav":
      return t(
        "Porta in casa l'auto vista dal navigatore: la meta, l'arrivo e la batteria.",
        "Brings the car as the navigator sees it into the house: destination, arrival and battery.",
      );
    case "tecnoalarm":
      return t(
        "La centrale Tecnoalarm in rete di casa: programmi, zone e memorie.",
        "The Tecnoalarm panel on the home network: programs, zones and memory.",
      );
    case "antifurto":
      return t(
        "Le centrali delle altre marche: aree, zone e inserimenti.",
        "Alarm panels of the other brands: areas, zones and arming.",
      );
    case "audio":
      return t(
        "Processori audio e amplificatori: zone, volume e sorgenti.",
        "Audio processors and amplifiers: zones, volume and sources.",
      );
    default:
      return "";
  }
}

const PORTA = Object.freeze({
  gdaauto: "ponte/gdaauto",
  gdanav: "ponte/gdanav",
  tecnoalarm: "ponte/tecnoalarm",
  antifurto: "ponte/antifurto",
  audio: "ponte/audio",
});

function parolaDelloStato(voce) {
  if (voce.disattivata) return [t("disattivata", "disabled"), "spenta"];
  switch (voce.stato) {
    case "ok":
      return [t("funziona", "working"), "bene"];
    case "errore":
      return [t("errore", "error"), "male"];
    case "in-avvio":
      return [t("in avvio", "starting"), "attesa"];
    case "non-risponde":
      return [t("non risponde", "unreachable"), "attesa"];
    case "non-caricata":
      return [t("non caricata", "not loaded"), "attesa"];
    default:
      return ["", "spenta"];
  }
}

/* ── le domande al ponte ──────────────────────────────────────────────── */

const chiedi = (tipo, altro = {}, attesa = ASPETTA) =>
  chiediAHomeAssistant({ type: tipo, lingua: lingua(), ...altro }, attesa);

function cambiato() {
  for (const chi of ascoltano) {
    try {
      chi();
    } catch (_errore) {}
  }
  disegna();
}

async function leggi({ subito = false } = {}) {
  if (state.chiede || (!subito && state.quando && Date.now() - state.quando < FRESCO)) return;
  state.chiede = true;
  try {
    state.stato = await chiedi("ponte/collega/stato");
    state.senza = "";
  } catch (errore) {
    const codice = clean(errore?.code || errore?.message);
    if (["unknown_command", "socket", "msgId"].includes(codice)) state.senza = "assente";
    else if (codice === "unauthorized") state.senza = "vietato";
    else if (!state.stato)
      state.senza =
        clean(errore?.message) === "timeout"
          ? t("Home Assistant non ha risposto in tempo.", "Home Assistant did not answer in time.")
          : clean(errore?.message) || t("Non ha funzionato.", "That did not work.");
  } finally {
    state.chiede = false;
    state.quando = Date.now();
    cambiato();
  }
  if (!state.catalogo && !state.senza && aperta()) void leggiIlCatalogo();
}

let catalogoInVolo = false;
async function leggiIlCatalogo() {
  if (state.catalogo || catalogoInVolo || state.senza) return;
  catalogoInVolo = true;
  try {
    state.catalogo = await chiedi("ponte/collega/catalogo", {}, 30_000);
    cambiato();
  } catch (_errore) {
    /* Le nostre si vedono lo stesso; si riprova alla prossima apertura. */
  } finally {
    catalogoInVolo = false;
  }
}

/* ── i loghi ──────────────────────────────────────────────────────────── */

const LOGHI = creaLaMemoriaDeiLoghi({
  chiedi: (dominio) => chiediAHomeAssistant({ type: "ponte/collega/logo", dominio }, 15_000),
  arrivato: (dominio, url) => posaIlLogo(dominio, url),
  riprova: (dominio, fra) =>
    root.setTimeout?.(() => {
      if (doc?.querySelector?.(`[data-dm-int-logo="${dominio}"]`)) LOGHI.logo(dominio);
    }, fra + 50),
  colPonte: () => true,
});

/* Il logo che arriva si posa dov'è, senza ridisegnare la pagina. */
function posaIlLogo(dominio, url) {
  for (const posto of doc?.querySelectorAll?.(`[data-dm-int-logo="${dominio}"]`) || [])
    posto.innerHTML = `<img src="${esc(url)}" alt="" decoding="async">`;
}

const COLORI = [
  "#0ea5e9",
  "#8b5cf6",
  "#f59e0b",
  "#10b981",
  "#ef4444",
  "#6366f1",
  "#14b8a6",
  "#64748b",
];

function logo(nome, dominio = "") {
  const d = /^[a-z0-9_]+$/.test(clean(dominio)) ? clean(dominio) : "";
  let h = 0;
  for (const c of d || clean(nome)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const url = d ? LOGHI.logo(d) : "";
  const lettera = (clean(nome).replace(/[^\p{L}\p{N}]/gu, "")[0] || "?").toUpperCase();
  return `<span class="${B}-logo" style="--l:${COLORI[h % COLORI.length]}"${d ? ` data-dm-int-logo="${esc(d)}"` : ""} aria-hidden="true">${
    url ? `<img src="${esc(url)}" alt="" decoding="async">` : esc(lettera)
  }</span>`;
}

/* ── i pezzi ──────────────────────────────────────────────────────────── */

/* Le nostre non hanno un marchio di fabbrica: portano il segno di famiglia. */
const insegna = (famiglia) =>
  `<span class="${B}-insegna" aria-hidden="true">${esc(laFamiglia(famiglia)?.glifo || "🧩")}</span>`;

const NOSTRA = () => `<span class="${B}-nostra">GdAHome</span>`;

function via(quale) {
  if (quale === "casa")
    return `<span class="${B}-via" data-via="casa">${esc(t("in casa", "local"))}</span>`;
  if (quale === "internet")
    return `<span class="${B}-via" data-via="internet">${esc(t("via internet", "cloud"))}</span>`;
  return "";
}

function tessera(una, dentro = {}) {
  const [nome] = testiDellaFamiglia(una.chiave);
  const collegate = dentro.voci?.length || 0;
  const sotto = collegate
    ? conN(
        collegate === 1 ? t("{n} collegata", "{n} connected") : t("{n} collegate", "{n} connected"),
        collegate,
      )
    : dentro.marche
      ? conN(
          dentro.marche === 1 ? t("{n} marca", "{n} brand") : t("{n} marche", "{n} brands"),
          dentro.marche,
        )
      : t("Collega", "Connect");
  return `<button type="button" class="${B}-tessera" data-dm-int-famiglia="${esc(una.chiave)}" style="--c:${una.colore}"${collegate ? " data-piena" : ""}>
    <span class="${B}-glifo" aria-hidden="true">${esc(una.glifo)}</span>
    <span class="${B}-tessera-testo"><b>${esc(nome)}</b><small>${dentro.daGuardare ? `<i class="${B}-punto" aria-label="${esc(t("Da guardare", "Needs attention"))}"></i>` : ""}${esc(sotto)}</small></span>
  </button>`;
}

/* In breve, per la tessera della pagina Configurazione: i segni delle famiglie
 * principali e come stanno le cose. I conti arrivano dal ponte un momento dopo. */
export function integrazioniInBreve() {
  void leggi();
  const conti = state.stato ? iConti(state.stato) : null;
  const righe = [];
  if (conti?.collegate)
    righe.push({
      testo: conN(
        conti.collegate === 1
          ? t("{n} collegata", "{n} connected")
          : t("{n} collegate", "{n} connected"),
        conti.collegate,
      ),
      tono: "bene",
    });
  if (conti?.daGuardare)
    righe.push({
      testo: conN(t("{n} da guardare", "{n} to check"), conti.daGuardare),
      tono: "attesa",
    });
  if (conti?.trovate)
    righe.push({
      testo: conN(t("{n} trovate in rete", "{n} found on the network"), conti.trovate),
      tono: "nuove",
    });
  return {
    famiglie: IN_PRIMA_PAGINA.map((chiave) => laFamiglia(chiave).glifo),
    righe,
  };
}

function riepilogo() {
  const c = iConti(state.stato);
  const parte = c.tutte ? Math.round((c.nostre / c.tutte) * 100) : 0;
  const numero = (n, testo, tono = "") =>
    `<div class="${B}-numero"${tono ? ` data-tono="${tono}"` : ""}><b>${esc(String(n))}</b><span>${esc(testo)}</span></div>`;
  return `<div class="${B}-riepilogo">
    <div class="${B}-numeri">
      ${numero(c.collegate, t("Collegate", "Connected"))}
      ${numero(c.daGuardare, t("Da guardare", "Needs attention"), c.daGuardare ? "attesa" : "")}
      ${numero(c.trovate, t("Trovate in rete", "Found on the network"), c.trovate ? "nuove" : "")}
    </div>
    ${
      c.tutte
        ? `<div class="${B}-autonomia"><div><b>${esc(t("Scritte da GdAHome", "Written by GdAHome"))}</b><span>${esc(t("{a} su {b}", "{a} of {b}").replace("{a}", c.nostre).replace("{b}", c.tutte))}</span></div><div class="${B}-barra"><i style="width:${parte}%"></i></div></div>`
        : ""
    }
  </div>`;
}

const titolo = (testo, nota = "") =>
  `<h3 class="${B}-titolo">${esc(testo)}${nota ? `<small>${esc(nota)}</small>` : ""}</h3>`;

/* Trovate in rete e da riparare: una riga e un tasto. */
function riga(f, tasto, sotto) {
  return `<div class="${B}-riga">${logo(f.integrazione, f.dominio)}
    <div class="${B}-riga-testo"><b>${esc(f.titolo || f.integrazione)}</b><small>${esc(sotto)}</small></div>
    <button type="button" class="${B}-tasto" data-dm-int-flusso="${esc(f.flow_id)}" data-nome="${esc(f.integrazione)}" data-nostra="${f.nostra ? "si" : ""}">${esc(tasto)}</button></div>`;
}

const daRiparare = (elenco) =>
  elenco.length
    ? `${titolo(t("Da sistemare", "To fix"))}<div class="${B}-righe">${elenco
        .map((f) =>
          riga(
            f,
            t("Sistema", "Fix"),
            t("{nome} chiede di rientrare", "{nome} asks you to sign in again").replace(
              "{nome}",
              f.integrazione,
            ),
          ),
        )
        .join("")}</div>`
    : "";

const trovate = (elenco) =>
  elenco.length
    ? `${titolo(t("Trovate in rete", "Found on the network"), t("Sono già in casa: basta confermarle.", "Already in the house: just confirm them."))}<div class="${B}-righe">${elenco
        .map((f) => riga(f, t("Collega", "Connect"), f.integrazione))
        .join("")}</div>`
    : "";

function voceMarkup(voce) {
  const [parola, tono] = parolaDelloStato(voce);
  const spiegata = state.aperta === voce.id;
  const cose = [];
  if (voce.integrazione !== voce.titolo) cose.push(voce.integrazione);
  if (voce.dispositivi)
    cose.push(
      conN(
        voce.dispositivi === 1
          ? t("{n} dispositivo", "{n} device")
          : t("{n} dispositivi", "{n} devices"),
        voce.dispositivi,
      ),
    );
  const azione = (cosa, testo, classe = "") =>
    `<button type="button" class="${B}-tasto ${classe}" data-dm-int-voce="${esc(voce.id)}" data-cosa="${cosa}"${state.inVolo === voce.id ? " disabled" : ""}>${esc(testo)}</button>`;
  return `<div class="${B}-voce"${spiegata ? " data-aperta" : ""}>
    <button type="button" class="${B}-voce-testa" data-dm-int-apri="${esc(voce.id)}" aria-expanded="${spiegata}">
      ${voce.nostra ? insegna(voce.famiglia) : logo(voce.integrazione, voce.dominio)}
      <span class="${B}-riga-testo"><b>${esc(voce.titolo)}</b><small>${esc(cose.join(" · "))}</small></span>
      ${voce.nostra ? NOSTRA() : ""}
      ${parola ? `<span class="${B}-stato" data-tono="${tono}">${esc(parola)}</span>` : ""}
    </button>
    ${
      spiegata
        ? `<div class="${B}-voce-dentro">${voce.perche && vaGuardata(voce) ? `<p>${esc(voce.perche)}</p>` : ""}<div class="${B}-tasti">${
            voce.disattivata || voce.famiglia === "servizi"
              ? ""
              : azione("plancia", t("Metti nella plancia", "Put in the dashboard"), `${B}-pieno`)
          }${
            voce.opzioni ? azione("opzioni", t("Opzioni", "Options")) : ""
          }${voce.ricaricabile && !voce.disattivata ? azione("ricarica", t("Ricarica", "Reload")) : ""}${azione("elimina", t("Scollega", "Disconnect"), `${B}-rosso`)}</div></div>`
        : ""
    }
  </div>`;
}

function marcaMarkup(m) {
  const dati = m.nostra
    ? `data-dm-int-nostra="${esc(m.chiave)}" data-marca="${esc(m.id)}"`
    : `data-dm-int-marca="${esc(m.dominio)}" data-nome="${esc(m.nome)}"`;
  const sotto = [
    m.nostra ? NOSTRA() : "",
    via(m.via),
    m.prova ? `<span class="${B}-via">${esc(t("in prova", "beta"))}</span>` : "",
    m.con && m.con !== m.nome ? `<span class="${B}-via">${esc(m.con)}</span>` : "",
  ].join("");
  return `<button type="button" class="${B}-marca" ${dati}${state.inVolo ? " disabled" : ""}>${logo(m.nome, m.logo)}<span class="${B}-riga-testo"><b>${esc(m.nome)}</b><small>${sotto}</small></span></button>`;
}

function marcheMarkup(marche) {
  const quante = Math.max(state.quante, A_VOLTA);
  const inPiu = marche.length - quante;
  /* Un tasto per altre due marche è più lungo di quelle due marche. */
  const altre = inPiu > 6 ? inPiu : 0;
  return `<div class="${B}-marche">${(altre ? marche.slice(0, quante) : marche).map(marcaMarkup).join("")}</div>${
    altre > 0
      ? `<button type="button" class="${B}-tasto ${B}-altre" data-dm-int-altre>${esc(conN(t("Mostra altre {n}", "Show {n} more"), altre))}</button>`
      : ""
  }`;
}

/* La carta di una nostra: cosa fa, com'è messa, e il passo che manca. */
function nostraMarkup(una) {
  const fa = cosaFaLaNostra(una);
  const passo = {
    aggiungi: t(
      "Si mette in Home Assistant da qui, e serve un riavvio la prima volta.",
      "It is added to Home Assistant from here, and needs one restart the first time.",
    ),
    riavvia: t(
      "È pronta: parte dopo un riavvio di Home Assistant.",
      "It is ready: it starts after Home Assistant restarts.",
    ),
    prendi: t(
      "C'è una copia messa da HACS: falla viaggiare con l'add-on, si aggiorna da sola.",
      "There is a copy from HACS: let it travel with the add-on, it updates by itself.",
    ),
    collega: "",
  }[fa];
  const parola = {
    aggiungi: t("Aggiungi", "Add"),
    riavvia: t("Riavvia Home Assistant", "Restart Home Assistant"),
    prendi: t("Falla viaggiare con l'add-on", "Let it travel with the add-on"),
    collega: t("Collega", "Connect"),
  }[fa];
  const occupata = state.inVolo ? " disabled" : "";
  return `<div class="${B}-carta">
    <div class="${B}-carta-testa">${insegna(una.famiglia)}
      <div class="${B}-riga-testo"><b>${esc(una.nome)}</b><small>${NOSTRA()}<span class="${B}-via">${esc(una.versione)}</span></small></div></div>
    <p>${esc(cosaFa(una))}${passo ? ` ${esc(passo)}` : ""}</p>
    <div class="${B}-tasti"><button type="button" class="${B}-tasto ${B}-pieno" data-dm-int-nostra="${esc(una.chiave)}" data-marca=""${occupata}>${esc(parola)}</button>${
      fa === "collega" && !una.nostra && una.siPrende
        ? `<button type="button" class="${B}-tasto" data-dm-int-nostra="${esc(una.chiave)}" data-cosa="prendi"${occupata}>${esc(t("Falla viaggiare con l'add-on", "Let it travel with the add-on"))}</button>`
        : ""
    }</div>
  </div>`;
}

function premiumMarkup() {
  if (state.stato?.premium) return "";
  return `<div class="${B}-premium"><b>⭐ GdAHome Premium</b><p>${esc(
    t(
      "Le integrazioni scritte da GdAHome sono libere. Collegare le altre marche da qui è di Premium: intanto puoi cercarle e guardarle.",
      "The integrations written by GdAHome are free. Connecting the other brands from here is part of Premium: meanwhile you can search and browse them.",
    ),
  )}</p><small>${esc(DOVE_SI_COMPRA())}</small></div>`;
}

function avvisoMarkup() {
  const a = state.avviso;
  if (!a) return "";
  return `<div class="${B}-avviso" data-tono="${a.tono}" role="status"><span>${esc(a.testo)}</span>${
    a.scheda
      ? `<button type="button" class="${B}-tasto ${B}-pieno" data-dm-int-scheda="${esc(a.scheda)}">${esc(t("Scegli cosa mostrare", "Choose what to show"))}</button>`
      : ""
  }</div>`;
}

const nessuna = (testo) => `<div class="${B}-vuoto">${esc(testo)}</div>`;

/* ── le tre viste: la ricerca, una famiglia, tutto ────────────────────── */

const nomiDiFamiglia = (chiave) => testiDellaFamiglia(chiave);

function vistaCerca() {
  const marche = leMarche(state.stato, state.catalogo, {
    famiglia: state.famiglia,
    cerca: state.cerca,
    nomi: nomiDiFamiglia,
  });
  if (!marche.length)
    return nessuna(
      state.catalogo
        ? t("Nessuna marca con questo nome.", "No brand with this name.")
        : t("Sto caricando le marche…", "Loading the brands…"),
    );
  return (marche.some((m) => !m.nostra) ? premiumMarkup() : "") + marcheMarkup(marche);
}

function vistaFamiglia(chiave) {
  const dentro = dentroLaFamiglia(state.stato, chiave);
  const scheda = laFamiglia(chiave)?.scheda;
  const marche = leMarche(state.stato, state.catalogo, { famiglia: chiave });
  const nostre = marche.filter((m) => m.nostra && m.id);
  const altre = marche.filter((m) => !m.nostra);
  return [
    daRiparare(dentro.riparazioni),
    trovate(dentro.trovate),
    dentro.voci.length
      ? `${titolo(t("Collegate", "Connected"))}<div class="${B}-righe">${dentro.voci.map(voceMarkup).join("")}</div>${
          scheda
            ? `<button type="button" class="${B}-tasto" data-dm-int-scheda="${esc(scheda)}">${esc(t("Scegli cosa mostrare", "Choose what to show"))} →</button>`
            : ""
        }`
      : "",
    dentro.nostre.length
      ? `${titolo(t("Di GdAHome", "By GdAHome"), t("Scritte da noi, viaggiano nell'add-on.", "Written by us, they travel in the add-on."))}<div class="${B}-carte">${dentro.nostre.map(nostraMarkup).join("")}</div>${
          nostre.length ? marcheMarkup(nostre) : ""
        }`
      : "",
    altre.length
      ? `${titolo(t("Con Home Assistant", "With Home Assistant"), t("Le collega lui, con le sue domande.", "It connects them, with its own questions."))}${premiumMarkup()}${marcheMarkup(altre)}`
      : state.catalogo
        ? ""
        : nessuna(t("Sto caricando le marche…", "Loading the brands…")),
  ].join("");
}

function vistaTutto() {
  const s = state.stato;
  const storte = s.voci.filter((v) => vaGuardata(v) && !s.riparazioni.some((r) => r.voce === v.id));
  return [
    riepilogo(),
    daRiparare(s.riparazioni),
    storte.length
      ? `${titolo(t("Da guardare", "Needs attention"))}<div class="${B}-righe">${storte.map(voceMarkup).join("")}</div>`
      : "",
    trovate(s.trovate),
    titolo(t("Cosa vuoi collegare?", "What do you want to connect?")),
    `<div class="${B}-griglia">${famiglieConQualcosa(s)
      .map((una) => tessera(una, una))
      .join("")}</div>`,
    `<p class="${B}-nota">${esc(
      t(
        "Le integrazioni col segno GdAHome le scriviamo noi e si aggiornano con l'add-on. Le altre sono di Home Assistant. Ogni volta che ne scriviamo una nuova la trovi qui, allo stesso posto.",
        "Integrations marked GdAHome are written by us and update with the add-on. The others belong to Home Assistant. Each time we write a new one you find it here, in the same place.",
      ),
    )}</p>`,
  ].join("");
}

function vista() {
  if (state.senza === "assente")
    return nessuna(
      t(
        "Le integrazioni si collegano dall'add-on GdAHome: apri il Config dall'app o dalla pagina dell'add-on, aggiornato all'ultima versione.",
        "Integrations are connected through the GdAHome add-on: open the Config from the app or the add-on page, updated to the latest version.",
      ),
    );
  if (state.senza === "vietato")
    return nessuna(
      t(
        "Le integrazioni le gestisce chi amministra Home Assistant.",
        "Integrations are managed by whoever administers Home Assistant.",
      ),
    );
  if (state.senza) return nessuna(state.senza);
  if (!state.stato) return nessuna(t("Un momento…", "One moment…"));
  if (state.esito) return esitoMarkup(state.esito);
  if (clean(state.cerca)) return vistaCerca();
  return state.famiglia ? vistaFamiglia(state.famiglia) : vistaTutto();
}

/* La testata e la casella restano ferme: cambia quello che c'è sotto, così
 * chi scrive nella ricerca non perde la casella. */
function pagina() {
  const f = state.famiglia ? laFamiglia(state.famiglia) : null;
  const [nome, scopo] = f ? testiDellaFamiglia(f.chiave) : ["", ""];
  const cerca =
    state.senza || state.esito
      ? ""
      : `<input type="search" class="${B}-cerca" data-dm-int-cerca value="${esc(state.cerca)}" autocomplete="off"
      placeholder="${esc(t("Cerca una marca o una cosa…", "Search a brand or a thing…"))}" aria-label="${esc(t("Cerca una marca o una cosa…", "Search a brand or a thing…"))}">`;
  return `<div class="${B}">${
    f && !state.esito
      ? `<button type="button" class="${B}-indietro" data-dm-int-famiglia="">← ${esc(t("Tutte le integrazioni", "All integrations"))}</button>
    <div class="${B}-testa" style="--c:${f.colore}"><span class="${B}-glifo" aria-hidden="true">${esc(f.glifo)}</span><div><b>${esc(nome)}</b><small>${esc(scopo)}</small></div></div>`
      : ""
  }${cerca}<div data-dm-int-corpo></div></div>`;
}

/* La finestra, a tutta pagina: in alto il nome e la X, sotto la pagina che
 * scorre. `modal-wrapper` con `show` è il segno che l'app e la plancia già
 * conoscono: il tasto Indietro di Android la chiude come le altre. */
function creaLaFinestra() {
  if (finestra() || !doc?.body) return finestra();
  const nuova = doc.createElement("div");
  nuova.id = FINESTRA;
  nuova.className = "modal-wrapper";
  nuova.innerHTML = `<div class="${B}-guscio" role="dialog" aria-modal="true" aria-labelledby="${B}-nome">
    <div class="${B}-cima"><img src="./logo.png" alt="" width="44" height="44">
      <div><b id="${B}-nome"></b><small></small></div>
      <button type="button" class="${B}-chiudi" data-dm-int-chiudi>✕</button></div>
    <div class="${B}-scorre"><div data-dm-int-pagina></div></div>
  </div>`;
  doc.body.append(nuova);
  return nuova;
}

/** Apre la finestra; con una famiglia, già dentro quella. */
export function apriLeIntegrazioni(famiglia = "") {
  const qui = creaLaFinestra();
  if (!qui) return;
  /* Chi è andato a vedere una scheda e torna ritrova l'esito dov'era. */
  const esito = famiglia ? null : state.esito;
  apriLaFamiglia(clean(famiglia));
  state.esito = esito;
  qui.querySelector(`#${B}-nome`).textContent = t("Integrazioni", "Integrations");
  qui.querySelector(`.${B}-cima small`).textContent = t(
    "Collega la casa: auto, antifurto, inverter, elettrodomestici e il resto.",
    "Connect the house: cars, alarm, inverters, appliances and the rest.",
  );
  qui.querySelector("[data-dm-int-chiudi]").setAttribute("aria-label", t("Chiudi", "Close"));
  qui.classList.add("show");
  disegna();
  inCima();
  qui.querySelector("[data-dm-int-chiudi]").focus?.({ preventScroll: true });
}

export function chiudiLeIntegrazioni() {
  finestra()?.classList.remove("show");
}

function inCima() {
  const scorre = finestra()?.querySelector?.(`.${B}-scorre`);
  if (scorre) scorre.scrollTop = 0;
}

function disegna() {
  const body = corpo();
  if (!body || !aperta()) return false;
  void leggi();
  if (state.stato && !state.catalogo) void leggiIlCatalogo();
  const quale = `${lingua()}|${state.famiglia}|${state.senza}|${Boolean(state.esito)}`;
  if (body.dataset.quale !== quale || !body.querySelector("[data-dm-int-corpo]")) {
    body.dataset.quale = quale;
    body.innerHTML = pagina();
  }
  const dentro = body.querySelector("[data-dm-int-corpo]");
  const markup = avvisoMarkup() + vista();
  if (dentro.__dmIntMarkup !== markup) {
    dentro.innerHTML = markup;
    dentro.__dmIntMarkup = markup;
  }
  return true;
}

/* ── i gesti ──────────────────────────────────────────────────────────── */

function dice(testo, { tono = "", scheda = "" } = {}) {
  state.avviso = testo ? { testo, tono, scheda } : null;
  cambiato();
  if (testo) corpo()?.querySelector?.(`.${B}-avviso`)?.scrollIntoView?.({ block: "nearest" });
}

const nonVa = (errore) => {
  const codice = clean(errore?.code);
  dice(
    codice === "premium-richiesto"
      ? t(
          "Per collegare questa marca serve GdAHome Premium.",
          "Connecting this brand needs GdAHome Premium.",
        )
      : clean(errore?.message) || t("Non ha funzionato.", "That did not work."),
    { tono: "male" },
  );
};

function conferma({ icona = "🔗", titolo: testa, messaggio, si }, poi) {
  if (typeof root.confermaAzione === "function") {
    root.confermaAzione({
      icon: icona,
      title: testa,
      message: messaggio,
      confirmLabel: si,
      cancelLabel: t("Annulla", "Cancel"),
      onConfirm: poi,
    });
    return;
  }
  if (!root.confirm || root.confirm(messaggio)) poi();
}

/* Mette nella plancia quello che questa voce ha portato, e lo racconta. Con
 * `subito` la voce era già collegata: i suoi dispositivi ci sono già. */
async function nellaPlancia(voce, nome, famiglia, { subito = false } = {}) {
  const esito = { voce, nome, famiglia, righe: null };
  state.esito = esito;
  state.avviso = null;
  cambiato();
  inCima();
  try {
    Object.assign(esito, await mettiNellaPlancia(voce, { nome, famiglia, subito }));
  } catch (errore) {
    const messaggio = clean(errore?.message);
    esito.errore =
      messaggio === "timeout"
        ? t("Home Assistant non ha risposto in tempo.", "Home Assistant did not answer in time.")
        : messaggio || t("Non ha funzionato.", "That did not work.");
  }
  await leggi({ subito: true });
  cambiato();
}

/* Collegata: da qui fa tutto lei. La voce la dice la procedura; se non la
 * dice, è quella che prima non c'era. */
async function collegata(passo, nome, famiglia) {
  const comeSiChiama = clean(passo?.titolo) || nome;
  const prima = new Set((state.stato?.voci || []).map((v) => v.id));
  let voce = clean(passo?.voce);
  if (!voce) {
    await leggi({ subito: true });
    voce = (state.stato?.voci || []).find((v) => !prima.has(v.id))?.id || "";
  }
  if (voce) return nellaPlancia(voce, comeSiChiama, famiglia);
  dice(t("«{nome}» è collegata.", "“{nome}” is connected.").replace("{nome}", comeSiChiama), {
    tono: "bene",
    scheda: laFamiglia(famiglia)?.scheda || "",
  });
}

async function inVolo(chi, lavoro) {
  if (state.inVolo) return;
  state.inVolo = chi;
  state.avviso = null;
  cambiato();
  try {
    await lavoro();
  } catch (errore) {
    nonVa(errore);
  } finally {
    state.inVolo = "";
    cambiato();
  }
}

function usaLaNostra(chiave, marca, cosa = "") {
  const una = (state.stato?.nostre || []).find((n) => n.chiave === chiave);
  const porta = PORTA[chiave];
  if (!una || !porta) return;
  const fa = cosa || cosaFaLaNostra(una);
  if (fa === "collega") {
    const nome = (una.marche || []).find((m) => m.id === marca)?.nome || una.nome;
    apriLaProcedura({
      handler: una.dominio,
      prefisso: porta,
      nome,
      risposte: marca ? { marca, marchio_scelto: marca } : null,
      chiudeDaSola: true,
      quandoFinisce: (passo) => void collegata(passo, nome, una.famiglia),
    });
    return;
  }
  const scritte = {
    aggiungi: [
      t("Aggiungere {nome}?", "Add {nome}?"),
      t(
        "GdAHome la mette in Home Assistant. Poi serve un riavvio, una volta sola.",
        "GdAHome puts it into Home Assistant. Then one restart is needed.",
      ),
      t("Aggiungi", "Add"),
    ],
    prendi: [
      t("Falla viaggiare con l'add-on", "Let it travel with the add-on"),
      t(
        "La versione dell'add-on prende il posto di quella di HACS. Quello che hai collegato resta. Poi serve un riavvio, una volta sola.",
        "The add-on's version takes the place of the HACS one. What you have connected stays. Then one restart is needed.",
      ),
      t("Procedi", "Go ahead"),
    ],
    riavvia: [
      t("Riavvia Home Assistant", "Restart Home Assistant"),
      t("La casa resta ferma per circa un minuto.", "The house stops for about a minute."),
      t("Riavvia", "Restart"),
    ],
  }[fa];
  conferma(
    { titolo: scritte[0].replace("{nome}", una.nome), messaggio: scritte[1], si: scritte[2] },
    () =>
      void inVolo(chiave, async () => {
        if (fa === "riavvia") {
          /* Il filo cade perché Home Assistant si spegne: è la risposta. */
          await chiedi(`${porta}/riavvia`, {}, 8000).catch(() => null);
          dice(
            t(
              "Home Assistant si sta riavviando. Fra un paio di minuti torna qui e collega.",
              "Home Assistant is restarting. Come back here in a couple of minutes and connect.",
            ),
          );
          state.quando = 0;
          return;
        }
        await chiedi(`${porta}/${fa === "aggiungi" ? "installa" : "prendi"}`);
        state.quando = 0;
        await leggi({ subito: true });
      }),
  );
}

function usaLaVoce(id, cosa) {
  const voce = (state.stato?.voci || []).find((v) => v.id === id);
  if (!voce) return;
  if (cosa === "plancia") {
    void nellaPlancia(voce.id, voce.titolo, voce.famiglia, { subito: true });
    return;
  }
  if (!voce.nostra && !state.stato.premium) {
    nonVa({ code: "premium-richiesto" });
    return;
  }
  if (cosa === "opzioni") {
    apriLaProcedura({
      handler: id,
      genere: "opzioni",
      prefisso: "ponte/collega",
      nome: voce.titolo,
      quandoFinisce: () => void leggi({ subito: true }),
    });
    return;
  }
  if (cosa === "ricarica") {
    void inVolo(id, async () => {
      await chiedi("ponte/collega/ricarica", { voce: id }, 45_000);
      await leggi({ subito: true });
    });
    return;
  }
  conferma(
    {
      icona: "🗑️",
      titolo: t("Scollegare «{nome}»?", "Disconnect “{nome}”?").replace("{nome}", voce.titolo),
      messaggio: t(
        "I suoi dispositivi spariscono da Home Assistant e dalla plancia. Per riaverli va ricollegata.",
        "Its devices disappear from Home Assistant and from the dashboard. To get them back, connect it again.",
      ),
      si: t("Scollega", "Disconnect"),
    },
    () =>
      void inVolo(id, async () => {
        await chiedi("ponte/collega/elimina", { voce: id, conferma: true }, 45_000);
        state.aperta = "";
        await leggi({ subito: true });
      }),
  );
}

function apriLaFamiglia(chiave) {
  state.famiglia = laFamiglia(chiave)?.chiave || "";
  state.cerca = "";
  state.quante = 0;
  state.aperta = "";
  state.avviso = null;
  state.esito = null;
}

/* «Scegli cosa mostrare»: la scheda sta in «Configura Entità», quindi si
 * chiude qui e si apre di là. La scheda si chiede nello stesso giro
 * dell'apertura: così il Config sa che la vuole chi ha aperto. */
function vaiAllaScheda(dove) {
  const [scheda, parte = ""] = clean(dove).split(":");
  chiudiLeIntegrazioni();
  root.apriConfigEntita?.();
  root.editorSwitch?.(scheda);
  if (!parte) return;
  root.setTimeout?.(() => {
    [...doc.querySelectorAll(`.ed-tab[data-tab="${scheda}"]`)]
      .find((una) => clean(una.dataset.dmVista) === parte)
      ?.click();
  }, 300);
}

function onClick(evento) {
  if (state.esito && evento.target?.closest?.("[data-dm-dove-salva]"))
    root.setTimeout?.(() => rileggiLEsito(state.esito) && cambiato(), 60);
  const in_ = (selettore) => evento.target?.closest?.(`#${FINESTRA} ${selettore}`);
  let tocco;
  if (in_("[data-dm-int-chiudi]")) chiudiLeIntegrazioni();
  else if ((tocco = in_("[data-dm-int-famiglia]"))) {
    apriLaFamiglia(clean(tocco.dataset.dmIntFamiglia));
    disegna();
    inCima();
  } else if ((tocco = in_("[data-dm-int-scheda]"))) {
    state.avviso = null;
    vaiAllaScheda(tocco.dataset.dmIntScheda);
  } else if ((tocco = in_("[data-dm-int-dove]"))) {
    scegliDove(state.esito?.righe?.[Number(tocco.dataset.dmIntDove)]);
  } else if ((tocco = in_("[data-dm-int-esito]"))) {
    const { voce, nome, famiglia } = state.esito || {};
    if (tocco.dataset.dmIntEsito === "ancora" && voce)
      void nellaPlancia(voce, nome, famiglia, { subito: true });
    else {
      state.esito = null;
      cambiato();
      inCima();
    }
  } else if ((tocco = in_("[data-dm-int-apri]"))) {
    const id = clean(tocco.dataset.dmIntApri);
    state.aperta = state.aperta === id ? "" : id;
    cambiato();
  } else if ((tocco = in_("[data-dm-int-voce]"))) {
    usaLaVoce(clean(tocco.dataset.dmIntVoce), clean(tocco.dataset.cosa));
  } else if ((tocco = in_("[data-dm-int-nostra]"))) {
    usaLaNostra(
      clean(tocco.dataset.dmIntNostra),
      clean(tocco.dataset.marca),
      clean(tocco.dataset.cosa),
    );
  } else if (in_("[data-dm-int-altre]")) {
    state.quante = Math.max(state.quante, A_VOLTA) + 60;
    cambiato();
  } else if ((tocco = in_("[data-dm-int-flusso]") || in_("[data-dm-int-marca]"))) {
    const flow = clean(tocco.dataset.dmIntFlusso);
    const nome = clean(tocco.dataset.nome);
    if (!state.stato?.premium && !tocco.dataset.nostra) {
      nonVa({ code: "premium-richiesto" });
      return;
    }
    const dominio = clean(tocco.dataset.dmIntMarca);
    const famiglia =
      [...(state.stato?.trovate || []), ...(state.stato?.riparazioni || [])].find(
        (f) => f.flow_id === flow,
      )?.famiglia || (state.catalogo?.marche || []).find((m) => m.dominio === dominio)?.famiglia;
    apriLaProcedura({
      ...(flow ? { flow_id: flow } : { handler: dominio }),
      prefisso: "ponte/collega",
      nome,
      chiudeDaSola: true,
      quandoFinisce: (passo) => void collegata(passo, nome, famiglia),
    });
  }
}

function onInput(evento) {
  const casella = evento.target?.closest?.(`#${FINESTRA} [data-dm-int-cerca]`);
  if (!casella) return;
  state.cerca = casella.value || "";
  state.quante = 0;
  disegna();
}

function onTasto(evento) {
  /* Con una domanda o una procedura aperta sopra, Esc è di quella. */
  if (evento.key !== "Escape" || !aperta()) return;
  if (doc.querySelector("#confirm-modal.show,#pg-foglio")) return;
  chiudiLeIntegrazioni();
}

function installStili() {
  const Q = `#${FINESTRA}`;
  installStyle(
    `${B}-style`,
    `
    ${Q} .${B}-griglia{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
    ${Q} .${B}-tessera{all:unset;cursor:pointer;box-sizing:border-box;display:flex;align-items:center;gap:12px;min-width:0;
      padding:13px 14px;border-radius:18px;border:1px solid var(--card-border,#e2e8f0);background:var(--card-bg,#fff);
      box-shadow:0 1px 2px rgba(15,23,42,.04);transition:border-color .15s,box-shadow .15s}
    ${Q} .${B}-tessera:hover{border-color:var(--c);box-shadow:0 6px 18px color-mix(in srgb,var(--c) 16%,transparent)}
    ${Q} .${B} button:focus-visible,${Q} .${B}-tessera:focus-visible{outline:3px solid color-mix(in srgb,var(--primary-color,#0ea5e9) 45%,transparent);outline-offset:2px}
    ${Q} .${B}-glifo{display:grid;place-items:center;flex:0 0 auto;width:44px;height:44px;border-radius:14px;font-size:22px;
      background:color-mix(in srgb,var(--c,#0ea5e9) 15%,var(--card-bg,#fff))}
    ${Q} .${B}-tessera-testo,${Q} .${B}-riga-testo{min-width:0;flex:1 1 auto;text-align:left}
    ${Q} .${B}-tessera-testo b,${Q} .${B}-riga-testo b{display:block;font-size:15px;font-weight:800;line-height:1.22;color:var(--text,#0f172a);overflow-wrap:anywhere}
    ${Q} .${B}-tessera-testo small,${Q} .${B}-riga-testo small{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-top:3px;
      font-size:12.5px!important;font-weight:600!important;line-height:1.3;color:var(--text-dim,#64748b)!important}
    ${Q} .${B}-tessera[data-piena] small{color:#047857!important}
    ${Q} .${B}-punto{width:8px;height:8px;border-radius:50%;background:#f59e0b;flex:0 0 auto}
    html body ${Q}.modal-wrapper{z-index:9990;padding:var(--dm-cima-libera,0px) 0 0!important;align-items:stretch;justify-content:stretch;background:var(--bg-sculpted,#f4f6fb)}
    ${Q} .${B}-guscio{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;height:calc(100dvh - var(--dm-cima-libera,0px));color:var(--text,#0f172a)}
    ${Q} .${B}-cima{flex:0 0 auto;display:flex;align-items:center;gap:14px;box-sizing:border-box;
      padding:max(12px,env(safe-area-inset-top,0px)) max(16px,calc((100% - 1120px) / 2)) 12px;background:var(--card-bg,#fff);border-bottom:1px solid var(--card-border,#e2e8f0)}
    ${Q} .${B}-cima img{flex:0 0 auto;border-radius:12px;object-fit:contain}
    ${Q} .${B}-cima>div{flex:1 1 auto;min-width:0}
    ${Q} .${B}-cima b{display:block;font-size:21px;font-weight:900;letter-spacing:-.02em;line-height:1.15}
    ${Q} .${B}-cima small{display:block;margin-top:2px;font-size:13px;line-height:1.35;color:var(--text-dim,#64748b)}
    ${Q} .${B}-chiudi{all:unset;cursor:pointer;flex:0 0 auto;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;font-size:17px;background:var(--surface-2,#f1f5f9);color:var(--text,#0f172a)}
    ${Q} .${B}-chiudi:focus-visible{outline:3px solid color-mix(in srgb,var(--primary-color,#0ea5e9) 45%,transparent);outline-offset:2px}
    ${Q} .${B}-scorre{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;box-sizing:border-box;
      padding:18px max(16px,calc((100% - 1120px) / 2)) calc(28px + var(--dm-fondo-di-sistema,env(safe-area-inset-bottom,0px)))}
    ${Q} .${B}{display:block;max-width:1120px}
    ${Q} .${B}-cerca{width:100%;box-sizing:border-box;min-height:48px;padding:0 16px;border-radius:14px;border:1px solid var(--card-border,#e2e8f0);background:var(--card-bg,#fff);color:var(--text,#0f172a);font:inherit;font-size:16px;margin:0 0 16px}
    ${Q} .${B}-riepilogo{padding:16px 18px;border-radius:20px;margin-bottom:6px;border:1px solid var(--card-border,#dbe7f3);
      background:linear-gradient(135deg,color-mix(in srgb,#0ea5e9 11%,var(--card-bg,#fff)),var(--card-bg,#fff) 70%)}
    ${Q} .${B}-numeri{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    ${Q} .${B}-numero b{display:block;font-size:28px;font-weight:900;letter-spacing:-.02em;line-height:1.1;color:var(--text,#0f172a)}
    ${Q} .${B}-numero span{font-size:12.5px;font-weight:650;color:var(--text-dim,#64748b)}
    ${Q} .${B}-numero[data-tono="attesa"] b{color:#d97706}
    ${Q} .${B}-numero[data-tono="nuove"] b{color:#0284c7}
    ${Q} .${B}-autonomia{margin-top:14px;padding-top:12px;border-top:1px solid var(--card-border,#e2e8f0)}
    ${Q} .${B}-autonomia>div:first-child{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:var(--text-dim,#64748b)}
    ${Q} .${B}-autonomia b{font-weight:800;color:var(--text,#0f172a)}
    ${Q} .${B}-barra{height:8px;margin-top:8px;border-radius:99px;overflow:hidden;background:var(--surface-2,#e2e8f0)}
    ${Q} .${B}-barra i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#0ea5e9,#10b981)}
    ${Q} .${B} .${B}-titolo{margin:24px 0 10px;font-size:17px;font-weight:900;color:var(--text,#0f172a)}
    ${Q} .${B} .${B}-titolo small{display:block;margin-top:2px;font-size:13px!important;font-weight:500!important;color:var(--text-dim,#64748b)!important}
    ${Q} .${B}-indietro{all:unset;cursor:pointer;display:inline-block;margin:0 0 12px;font-size:14px;font-weight:800;color:var(--primary-color,#0284c7)}
    ${Q} .${B}-testa{display:flex;align-items:center;gap:14px;margin:0 0 16px}
    ${Q} .${B}-testa .${B}-glifo{width:54px;height:54px;border-radius:16px;font-size:28px}
    ${Q} .${B}-testa b{display:block;font-size:22px;font-weight:900;letter-spacing:-.01em;line-height:1.15;color:var(--text,#0f172a)}
    ${Q} .${B}-testa small{display:block;margin-top:3px;font-size:13.5px!important;font-weight:500!important;color:var(--text-dim,#64748b)!important}
    ${Q} .${B}-righe{display:grid;gap:8px;margin-bottom:10px}
    ${Q} .${B}-riga,${Q} .${B}-voce{border-radius:16px;border:1px solid var(--card-border,#e2e8f0);background:var(--card-bg,#fff)}
    ${Q} .${B}-riga{display:flex;align-items:center;gap:12px;padding:11px 12px}
    ${Q} .${B}-voce-testa{all:unset;cursor:pointer;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:12px;padding:11px 12px}
    ${Q} .${B}-voce-dentro{padding:0 12px 12px}
    ${Q} .${B}-voce-dentro p{margin:0 0 10px;font-size:13px;line-height:1.45;color:#b45309}
    ${Q} .${B}-stato{flex:0 0 auto;padding:4px 9px;border-radius:99px;font-size:11.5px;font-weight:800;background:var(--surface-2,#f1f5f9);color:var(--text-dim,#64748b)}
    ${Q} .${B}-stato[data-tono="bene"]{background:#dcfce7;color:#166534}
    ${Q} .${B}-stato[data-tono="attesa"]{background:#fef3c7;color:#92400e}
    ${Q} .${B}-stato[data-tono="male"]{background:#fee2e2;color:#991b1b}
    ${Q} .${B}-logo{display:grid;place-items:center;flex:0 0 auto;width:42px;height:42px;border-radius:12px;overflow:hidden;
      font-size:18px;font-weight:900;color:#fff;background:var(--l,#64748b)}
    ${Q} .${B}-logo:has(img){background:#fff;border:1px solid var(--card-border,#e2e8f0);box-sizing:border-box}
    ${Q} .${B}-logo img{width:30px;height:30px;object-fit:contain}
    ${Q} .${B}-nostra{flex:0 0 auto;padding:2px 7px;border-radius:7px;font-size:10.5px;font-weight:900;letter-spacing:.02em;color:#fff;background:linear-gradient(135deg,#0ea5e9,#0284c7)}
    ${Q} .${B}-via{padding:2px 7px;border-radius:7px;font-size:10.5px;font-weight:750;background:var(--surface-2,#f1f5f9);color:var(--text-dim,#64748b)}
    ${Q} .${B}-via[data-via="casa"]{background:#dcfce7;color:#166534}
    ${Q} .${B}-tasti{display:flex;flex-wrap:wrap;gap:8px}
    ${Q} .${B}-tasto{all:unset;cursor:pointer;box-sizing:border-box;flex:0 0 auto;min-height:38px;display:inline-flex;align-items:center;justify-content:center;
      padding:8px 14px;border-radius:12px;font-size:13.5px;font-weight:800;text-align:center;
      background:color-mix(in srgb,var(--primary-color,#0ea5e9) 13%,var(--card-bg,#fff));color:var(--primary-color,#0369a1)}
    ${Q} .${B}-tasto.${B}-pieno{background:#0284c7;color:#fff}
    ${Q} .${B}-tasto.${B}-rosso{background:#fee2e2;color:#b91c1c}
    ${Q} .${B} button:disabled{opacity:.5;cursor:default}
    ${Q} .${B}-altre{margin-top:10px;width:100%}
    ${Q} .${B}-carte{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:10px;margin-bottom:12px}
    ${Q} .${B}-carta{padding:14px 15px;border-radius:18px;border:1px solid color-mix(in srgb,#0ea5e9 35%,var(--card-border,#e2e8f0));
      background:linear-gradient(160deg,color-mix(in srgb,#0ea5e9 9%,var(--card-bg,#fff)),var(--card-bg,#fff) 60%);display:flex;flex-direction:column}
    ${Q} .${B}-carta-testa{display:flex;align-items:center;gap:12px}
    ${Q} .${B}-insegna{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;font-size:21px;background:var(--card-bg,#fff);border:1px solid var(--card-border,#e2e8f0);box-sizing:border-box}
    ${Q} .${B}-carta p{margin:10px 0 12px;font-size:13.5px;line-height:1.45;color:var(--text-dim,#475569);flex:1 1 auto}
    ${Q} .${B}-marche{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:8px}
    ${Q} .${B}-marca{all:unset;cursor:pointer;box-sizing:border-box;min-width:0;display:flex;align-items:center;gap:10px;padding:10px 11px;border-radius:15px;
      border:1px solid var(--card-border,#e2e8f0);background:var(--card-bg,#fff)}
    ${Q} .${B}-marca:hover{border-color:var(--primary-color,#0ea5e9)}
    ${Q} .${B}-marca .${B}-riga-testo b{font-size:14px}
    ${Q} .${B}-premium{margin:0 0 12px;padding:13px 15px;border-radius:16px;border:1px solid #fcd34d;background:#fffbeb;color:#78350f}
    ${Q} .${B}-premium p{margin:4px 0;font-size:13.5px;line-height:1.45}
    ${Q} .${B}-premium small{font-size:12px!important;color:#92400e!important}
    ${Q} .${B}-avviso{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:0 0 14px;padding:12px 14px;border-radius:14px;
      font-size:14px;font-weight:700;background:var(--surface-2,#f1f5f9);color:var(--text,#0f172a)}
    ${Q} .${B}-avviso[data-tono="bene"]{background:#dcfce7;color:#14532d}
    ${Q} .${B}-avviso[data-tono="male"]{background:#fee2e2;color:#7f1d1d}
    ${Q} .${B}-vuoto{padding:18px;border-radius:16px;border:1px dashed var(--card-border,#cbd5e1);font-size:14px;line-height:1.5;color:var(--text-dim,#64748b)}
    ${Q} .${B}-nota{margin:18px 0 6px;font-size:13px;line-height:1.5;color:var(--text-dim,#64748b)}
    html[data-theme="dark"] ${Q} .${B}-tessera[data-piena] small{color:#6ee7b7!important}
    html[data-theme="dark"] ${Q} :is(.${B}-stato[data-tono="bene"],.${B}-via[data-via="casa"],.${B}-avviso[data-tono="bene"]){background:rgba(16,185,129,.18);color:#6ee7b7}
    html[data-theme="dark"] ${Q} .${B}-stato[data-tono="attesa"]{background:rgba(245,158,11,.18);color:#fcd34d}
    html[data-theme="dark"] ${Q} :is(.${B}-stato[data-tono="male"],.${B}-avviso[data-tono="male"],.${B}-tasto.${B}-rosso){background:rgba(239,68,68,.18);color:#fca5a5}
    html[data-theme="dark"] ${Q} .${B}-tasto:not(.${B}-pieno):not(.${B}-rosso){color:#7dd3fc}
    html[data-theme="dark"] ${Q} .${B}-premium{background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.4);color:#fde68a}
    html[data-theme="dark"] ${Q} .${B}-premium small{color:#fcd34d!important}
    html[data-theme="dark"] ${Q} .${B}-voce-dentro p{color:#fcd34d}
    @media (max-width:760px){
      ${Q} .${B}-griglia{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      ${Q} .${B}-tessera{flex-direction:column;align-items:flex-start;gap:9px;padding:12px}
      ${Q} .${B}-tessera-testo b{font-size:14.5px}
      ${Q} .${B}-marche{grid-template-columns:repeat(2,minmax(0,1fr))}
      ${Q} .${B}-marca{flex-direction:column;align-items:flex-start;gap:8px}
      ${Q} .${B}-numero b{font-size:25px}
      ${Q} .${B}-voce-testa .${B}-nostra{display:none}
    }
    ${STILI_DELL_ESITO(Q)}`,
  );
}

export function installIntegrazioniSection() {
  if (!doc || state.installed) return;
  state.installed = true;
  installStili();
  doc.addEventListener("click", onClick);
  doc.addEventListener("input", onInput);
  doc.addEventListener("keydown", onTasto);
}
