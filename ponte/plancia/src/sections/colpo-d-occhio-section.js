/* «Colpo d'occhio»: la plancia di una pagina sola (vedi `core/colpo-d-occhio.js`).
 *
 * «Una pagina unica, senza sezioni, ma con popup diretti per vedere i dati.»
 * Quando il config della plancia lo accende (`cd_occhio.attiva`), una tela
 * copre la plancia classica come fa il pannello a muro: in cima il nome della
 * casa, se e' collegata e l'ora; il meteo, che apre le previsioni dei sette
 * giorni e da li' quelle di ogni ora; poi i riquadri grandi.
 *
 *   · Fotovoltaico: il flusso dell'energia — sole, casa, rete, batteria —
 *     adesso, oggi e questo mese, con le linee che si muovono dove passa.
 *   · Telecamere: la griglia delle istantanee; toccata una, il video dal vivo
 *     col motore della plancia (WebRTC, HLS, MJPEG, istantanee), l'audio e lo
 *     schermo intero.
 *   · Antifurto: i tasti grandi dei modi, accesi quando sono inseriti; con una
 *     centrale vera i suoi inserimenti, col tastierino della plancia.
 *   · Cancello (e ogni cosa che si apre): un tocco, la vibrazione e la scritta
 *     che dice che e' partito.
 *
 * Niente nomi e niente entita' scritte qui: viene tutto dal config. E niente
 * chiavi nella pagina: i comandi passano dalla presa di chi e' entrato.
 */
import {
  CHIAVE_OCCHIO,
  CHIAVE_STANZA_QUI,
  climaDi,
  BIANCHI_DELLA_LUCE,
  COLORI_DELLA_LUCE,
  esadecimaleDaRgb,
  idDiStanza,
  regolazioniDellaLuce,
  rgbDaEsadecimale,
  servizioDellaLuce,
  riquadriDallaStanza,
  riquadriDelPannello,
  colonneDeiRiquadri,
  grigliaDeiRiquadri,
  flussoDellEnergia,
  modoInserito,
  numeroDi,
  occhioPulito,
  periodiDellEnergia,
  servizioDelClima,
  servizioDelModo,
  servizioDelModoDelClima,
  servizioDelRiquadro,
  servizioDellaTapparella,
  servizioPerAprire,
  statoDelRiquadro,
  aggiungiDallaStoria,
  cieloDelMeteo,
  contatoriTotali,
  domandaDeiTotali,
  domandaDellaStoriaDeiTotali,
  kwhDaiTotali,
} from "../core/colpo-d-occhio.js";
import { roomPages } from "./rooms-page-section.js";
import { roomGlyph } from "../core/personalization-catalog.js";
import { alarmActiveMode, alarmCodeNeeded, alarmModes } from "../core/alarm-panel.js";
import { disegnoDelCatalogo } from "../core/catalogo-disegni.js";
import {
  giorniCheVengono,
  oggiFraMassimaEMinima,
  segnoDelTempo,
} from "../core/la-card-del-meteo.js";
import { istantaneaInViaggio, loadCameraFrame, sorvegliaIFlussi } from "./live-ui-section.js";
import { chiediLeCapacita } from "./telecamera-capacita-section.js";
import { apriIlMenu, premiumDellaCasa, premiumRicordato } from "./plancia-a-muro-section.js";
import { fermaIVideo } from "./telecamera-webrtc-section.js";
import { CHIAVE_RISERVATE, telecamereVisibili } from "../core/telecamere-riservate.js";
import { normalizePeople } from "../core/person-model.js";
import { parolaDellaCondizione, previsioniDelMeteo } from "./meteo-section.js";
import { puoConfigurare } from "./la-config-e-di-chi-la-amministra-section.js";
import {
  allStates,
  chiamaServizio,
  chiediAHomeAssistant,
  clean,
  doc,
  esc,
  installStyle,
  lexicalGlobal,
  locale,
  rattoppaSeCambia,
  readJson,
  root,
  scriviSeCambia,
  senzaCadere,
  t,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_COLPO_D_OCCHIO__";
const ID = "dm-occhio";
const state = (root[KEY] ||= {
  installed: false,
  frame: 0,
  cameraUrls: new Map(),
  premium: null,
  chiedendo: false,
  timer: 0,
  finestra: null,
  periodo: "adesso",
  avviso: null,
});

/** La stanza di questo pannello, scritta sull'apparecchio: "" e' la casa. */
export function stanzaDiQuestoPannello() {
  try {
    return idDiStanza(root.localStorage?.getItem?.(CHIAVE_STANZA_QUI));
  } catch (_errore) {
    return "";
  }
}

/** Mette questo pannello in una stanza (o in tutta la casa, con ""). */
export function mettiQuestoPannelloIn(stanza) {
  const id = idDiStanza(stanza);
  try {
    if (id) root.localStorage?.setItem?.(CHIAVE_STANZA_QUI, id);
    else root.localStorage?.removeItem?.(CHIAVE_STANZA_QUI);
  } catch (_errore) {}
  ridisegna();
}

/** La pagina della sezione Stanze di una stanza, o `null`. */
export function paginaDellaStanza(id) {
  if (!idDiStanza(id)) return null;
  try {
    return roomPages().find((p) => !p.senzaStanza && p.id === id) || null;
  } catch (_errore) {
    return null;
  }
}

/** Il config di adesso, coi tasti della stanza di questo pannello. */
export function occhioDiQui() {
  const occhio = occhioPulito(readJson(CHIAVE_OCCHIO, null));
  /* Una stanza cancellata dalla casa: il pannello torna di tutta la casa. */
  const pagina = paginaDellaStanza(stanzaDiQuestoPannello());
  const { riquadri, da } = riquadriDelPannello(
    occhio,
    pagina?.id || "",
    pagina ? riquadriDallaStanza(pagina) : [],
  );
  return { ...occhio, stanza: pagina?.id || "", pagina, riquadri, riquadriDa: da };
}

/* Il config da disegnare adesso: le telecamere riservate, quando in casa c'e'
 * qualcuno (o non si sa), non ci sono — la stessa regola della plancia
 * principale, che qui vale per la griglia, per il video e per il conto. */
function occhioDaMostrare(states) {
  const occhio = occhioDiQui();
  return {
    ...occhio,
    telecamere: telecamereVisibili(occhio.telecamere, {
      config: readJson(CHIAVE_RISERVATE, {}),
      persone: normalizePeople(readJson("cd_people", [])),
      states,
    }),
  };
}

/* ── le parole ────────────────────────────────────────────────────────── */

const lingua = () => locale() || "it";
const numero = (v, cifre = 0) =>
  Number(v).toLocaleString(lingua(), {
    maximumFractionDigits: cifre,
    minimumFractionDigits: cifre,
  });

function ora(iso, opzioni) {
  try {
    return new Date(iso).toLocaleString(lingua(), opzioni);
  } catch (_errore) {
    return "";
  }
}

const iniziale = (s) => s.charAt(0).toLocaleUpperCase(lingua()) + s.slice(1);

/* ── i pezzi ──────────────────────────────────────────────────────────── */

function segno(nome, misura = 30) {
  return disegnoDelCatalogo(nome, misura) || "";
}

function meteoDiQui(occhio, states) {
  const id = occhio.meteo || Object.keys(states || {}).find((e) => e.startsWith("weather.")) || "";
  return id ? { id, stato: states[id] } : null;
}

/* La stanza in cui sta il pannello, se ne ha una: la pagina della sezione
 * Stanze, coi suoi sensori. */
export function stanzaDellOcchio(occhio) {
  return occhio?.pagina || null;
}

/* Il segno della stanza: lo stesso della pagina Stanze. */
function stanzaIcona(stanza) {
  return `<span class="oc-testa-stanza">${esc(roomGlyph(stanza?.icon) || "🏠")}</span>`;
}

/* La riga sotto il nome quando la pagina sta in una stanza: quanto fa e
 * l'umidita', dai sensori della stanza. */
function rigaDellaStanza(stanza, states) {
  if (!stanza) return "";
  const gradi = numeroDi(states, stanza.temp);
  const umidita = numeroDi(states, stanza.hum);
  const pezzi = [];
  if (gradi !== null) pezzi.push(`🌡 ${numero(gradi, 1)}°`);
  if (umidita !== null) pezzi.push(`💧 ${numero(umidita)}%`);
  return pezzi.join("  ·  ");
}

function testataMarkup(occhio, admin) {
  const stanza = stanzaDellOcchio(occhio);
  const casa = occhio.titolo || clean(root.__HASS__?.config?.location_name) || t("Casa", "Home");
  /* In una stanza il nome e' il suo; sotto, i suoi gradi o il nome della casa. */
  const nome = stanza?.name || casa;
  const riga =
    occhio.sottotitolo ||
    rigaDellaStanza(stanza, allStates() || {}) ||
    (stanza ? casa : t("Casa a colpo d'occhio", "Home at a glance"));
  const adesso = new Date();
  const collegata = Object.keys(allStates() || {}).length > 0;
  return `<div class="oc-testa">
      <button type="button" class="oc-menu" data-oc="menu" aria-label="${esc(t("Apri il menu", "Open menu"))}"><span></span><span></span><span></span></button>
      <span class="oc-testa-ic" aria-hidden="true">${stanza ? stanzaIcona(stanza) : segno("home", 32)}</span>
      <div class="oc-testa-testo">
        <h1>${esc(nome)}</h1>
        <p data-oc-riga-stanza="${Boolean(stanza)}">${esc(riga)}</p>
      </div>
      <div class="oc-testa-stato">
        <span class="oc-pill" data-su="${collegata}"><i aria-hidden="true"></i>${esc(
          collegata ? t("Connesso", "Connected") : t("Offline", "Offline"),
        )}</span>
        <span class="oc-ora">${esc(
          adesso.toLocaleTimeString(lingua(), { hour: "2-digit", minute: "2-digit" }),
        )}</span>
      </div>
      ${
        admin
          ? `<button type="button" class="oc-config" data-oc="config" aria-label="${esc(
              t("Config", "Config"),
            )}">${segno("tools", 22) || "⚙"}</button>`
          : ""
      }
    </div>`;
}

const minutiDi = (quando) =>
  quando.toLocaleTimeString(lingua(), { hour: "2-digit", minute: "2-digit" });

/* Il meteo come la card della plancia principale: il segno grosso, i gradi,
 * la condizione e la massima e la minima di oggi; le misure in pastiglie
 * larghe uguali (umidita', vento, pressione, tramonto); sotto un filo, i
 * quattro giorni che vengono. Le previsioni sono quelle del popup: una
 * domanda sola per tutti e due. */
function meteoMarkup(occhio, states) {
  const m = meteoDiQui(occhio, states);
  if (!m?.stato) return "";
  const a = m.stato.attributes || {};
  const p = previsioniDelMeteo(m.id, () => ridisegna());
  const gradi = (v) =>
    v == null || v === "" || !Number.isFinite(Number(v)) ? "" : `${numero(v)}°`;
  const oggi = oggiFraMassimaEMinima(p.giornaliere);
  const misure = [];
  const misura = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  if (misura(a.humidity) !== null)
    misure.push(["💧", t("Umidità", "Humidity"), `${numero(a.humidity)}%`]);
  if (misura(a.wind_speed) !== null)
    misure.push([
      "💨",
      t("Vento", "Wind"),
      `${numero(a.wind_speed)} ${clean(a.wind_speed_unit) || "km/h"}`,
    ]);
  if (misura(a.pressure) !== null)
    misure.push([
      "🧭",
      t("Pressione", "Pressure"),
      `${numero(a.pressure)} ${clean(a.pressure_unit) || "hPa"}`,
    ]);
  const tramonto = Date.parse(clean(states["sun.sun"]?.attributes?.next_setting));
  if (Number.isFinite(tramonto))
    misure.push([
      "🌅",
      t("Tramonto", "Sunset"),
      ora(tramonto, { hour: "2-digit", minute: "2-digit" }),
    ]);
  const giorni = giorniCheVengono(p.giornaliere, 4);
  /* L'ora e il giorno, grandi: di fianco al meteo sono la prima cosa che si
   * legge da lontano. I minuti li tiene il battito della pagina. */
  const adesso = new Date();
  return `<button type="button" class="oc-meteo" data-oc="meteo" data-cielo="${cieloDelMeteo(m.stato.state, states["sun.sun"]?.state)}">
      <span class="oc-meteo-ora">
        <b data-oc-minuti>${esc(minutiDi(adesso))}</b>
        <i>${esc(adesso.toLocaleDateString(lingua(), { weekday: "long", day: "numeric", month: "long" }))}</i>
      </span>
      <span class="oc-meteo-capo">
        <span class="oc-meteo-segno" aria-hidden="true">${segnoDelTempo(m.stato.state)}</span>
        <span class="oc-meteo-gradi">
          <b>${esc(gradi(a.temperature) || "—")}</b>
          <small>${esc(parolaDellaCondizione(m.stato.state) || m.stato.state)}</small>
          ${
            oggi
              ? `<em>${esc(t("Oggi", "Today"))} <b>${esc(gradi(oggi.alta))}</b>${
                  gradi(oggi.bassa) ? ` / ${esc(gradi(oggi.bassa))}` : ""
                }</em>`
              : ""
          }
        </span>
      </span>
      ${
        misure.length
          ? `<span class="oc-meteo-misure">${misure
              .map(
                ([segno, parola, valore]) =>
                  `<span>${segno} <i>${esc(parola)}</i> <b>${esc(valore)}</b></span>`,
              )
              .join("")}</span>`
          : ""
      }
      ${
        giorni.length
          ? `<span class="oc-meteo-giorni">${giorni
              .map(
                (g) => `<span class="oc-meteo-giorno">
                  <i>${esc(ora(g.quando, { weekday: "short" }).replace(/\./g, ""))}</i>
                  <span aria-hidden="true">${segnoDelTempo(g.condizione)}</span>
                  <b>${esc(gradi(g.alta))} <i>${esc(gradi(g.bassa))}</i></b>
                </span>`,
              )
              .join("")}</span>`
          : ""
      }
    </button>`;
}

/* La riga piccola sotto il nome di un riquadro: lo stato in due parole. */
function sottoDelRiquadro(r, occhio, states) {
  if (r.tipo === "energia") {
    const f = flussoDellEnergia(occhio, states, "adesso");
    if (f.nodi.solare == null) return t("Flusso energia", "Energy flow");
    if (f.nodi.solare < 30) return t("Sole spento", "No sun");
    return potenzaInParole(f.nodi.solare);
  }
  if (r.tipo === "telecamere") {
    const n = occhio.telecamere.length;
    return n
      ? t(`${n} telecamere · dal vivo`, `${n} cameras · live`)
      : t("Da scegliere", "To set up");
  }
  if (r.tipo === "antifurto") {
    const a = occhio.antifurto;
    if (a.modi.length) {
      const accesi = a.modi.filter((m) => modoInserito(m, states, a.modi));
      if (!accesi.length) return t("Disinserito", "Disarmed");
      if (accesi.length === 1) return accesi[0].nome || t("Inserito", "Armed");
      return t(`${accesi.length} modalità`, `${accesi.length} modes`);
    }
    if (a.centrale) {
      const s = clean(states?.[a.centrale]?.state);
      return s === "disarmed"
        ? t("Disinserito", "Disarmed")
        : s.startsWith("armed")
          ? t("Inserito", "Armed")
          : s === "triggered"
            ? t("Allarme!", "Alarm!")
            : "—";
    }
    return t("Da scegliere", "To set up");
  }
  if (r.tipo === "apri") {
    if (!r.entita) return t("Da scegliere", "To set up");
    return clean(states?.[r.entita]?.state) === "on"
      ? t("In funzione", "Running")
      : t("Tocca per aprire", "Tap to open");
  }
  const st = statoDelRiquadro(r, states);
  if (!st.configurato) return t("Da scegliere", "To set up");
  if (st.muto) return t("Non risponde", "Not responding");
  if (r.tipo === "luce" || r.tipo === "presa") {
    if (!st.acceso) return t("Spenta", "Off");
    return st.percento !== null
      ? t(`Accesa · ${st.percento}%`, `On · ${st.percento}%`)
      : t("Accesa", "On");
  }
  if (r.tipo === "clima") {
    if (st.modo === "off")
      return st.attuale !== null
        ? t(`Spento · ${numero(st.attuale, 1)}°`, `Off · ${numero(st.attuale, 1)}°`)
        : t("Spento", "Off");
    const ora = st.attuale !== null ? `${numero(st.attuale, 1)}°` : "—";
    return st.obiettivo !== null ? `${ora} → ${numero(st.obiettivo, 1)}°` : ora;
  }
  if (r.tipo === "tapparella") {
    if (st.inMoto) return t("In movimento", "Moving");
    if (st.posizione !== null && st.posizione > 0 && st.posizione < 100)
      return t(`Aperta al ${st.posizione}%`, `Open ${st.posizione}%`);
    return st.aperta ? t("Aperta", "Open") : t("Chiusa", "Closed");
  }
  if (r.tipo === "scena") return t("Tocca per avviare", "Tap to run");
  return "";
}

/* I numeri vivi del riquadro dell'energia, quando sul telefono prende tutta
 * la riga: il sole, la casa, la rete e la batteria, senza aprire niente. */
function viviDellEnergia(occhio, states) {
  const f = flussoDellEnergia(occhio, states, "adesso");
  const n = f.nodi;
  const pezzi = [];
  if (n.solare != null) pezzi.push(["☀️", potenzaInParole(n.solare)]);
  if (n.casa != null) pezzi.push(["🏠", potenzaInParole(n.casa)]);
  if (n.comprata != null || n.venduta != null) {
    const esce = (n.venduta ?? 0) > 50;
    const entra = (n.comprata ?? 0) > 50;
    pezzi.push([
      "⚡",
      `${esce ? "▲ " : entra ? "▼ " : ""}${potenzaInParole(esce ? n.venduta : (n.comprata ?? 0))}`,
    ]);
  }
  if (f.soc != null) pezzi.push(["🔋", `${numero(f.soc)}%`]);
  if (pezzi.length < 2) return "";
  return `<span class="oc-riquadro-vivi">${pezzi
    .map(
      ([icona, valore]) => `<span><i aria-hidden="true">${icona}</i><b>${esc(valore)}</b></span>`,
    )
    .join("")}</span>`;
}

function nomeDelRiquadro(r) {
  if (r.nome) return r.nome;
  return {
    energia: t("Fotovoltaico", "Solar"),
    telecamere: t("Telecamere", "Cameras"),
    antifurto: t("Antifurto", "Alarm"),
    apri: t("Cancello", "Gate"),
    luce: t("Luce", "Light"),
    presa: t("Presa", "Plug"),
    clima: t("Clima", "Climate"),
    tapparella: t("Tapparella", "Shutter"),
    scena: t("Scena", "Scene"),
  }[r.tipo];
}

/* Se il riquadro ha qualcosa da dire che chiede attenzione: l'antifurto
 * inserito si accende del suo colore. */
function riquadroAcceso(r, occhio, states) {
  /* Una luce o una presa accesa, un clima che sta scaldando o
   * raffreddando: si accendono del loro colore anche loro. */
  if (r.tipo === "luce" || r.tipo === "presa") return statoDelRiquadro(r, states).acceso === true;
  if (r.tipo === "clima") {
    const st = statoDelRiquadro(r, states);
    return st.acceso === true && st.modo !== "off";
  }
  if (r.tipo !== "antifurto") return false;
  const a = occhio.antifurto;
  if (a.modi.some((m) => modoInserito(m, states, a.modi))) return true;
  return clean(states?.[a.centrale]?.state).startsWith("armed");
}

function riquadriMarkup(occhio, states) {
  if (!occhio.riquadri.length)
    return `<p class="oc-vuoto">${esc(
      t("Nessun riquadro: aggiungili dal Config.", "No tiles: add them from the Config."),
    )}</p>`;
  const vivi = viviDellEnergia(occhio, states);
  const eVivo = (r) => Boolean(vivi) && r.tipo === "energia";
  const griglia = grigliaDeiRiquadri(occhio.riquadri.length, {
    vivo: occhio.riquadri.some(eVivo),
  });
  /* L'ultimo che non sia l'energia coi suoi numeri: sul telefono, rimasto
   * solo, prende tutta la riga. */
  let coda = -1;
  if (griglia.codaSola) occhio.riquadri.forEach((r, i) => !eVivo(r) && (coda = i));
  return `<h2 class="oc-titolo">${esc(t("Azioni rapide", "Quick actions"))}</h2>
    <div class="oc-riquadri" data-colonne="${griglia.colonne}" data-accanto="${griglia.accanto}" style="--oc-rg:${griglia.righe};--oc-r2:${griglia.righeInDue};--oc-ca:${griglia.accanto}">${occhio.riquadri
      .map((r, i) => {
        const suoi = r.tipo === "energia" ? vivi : "";
        const regola = r.tipo === "luce" && regolazioniDellaLuce(r.entita, states) !== null;
        return `<button type="button" class="oc-riquadro" data-oc="riquadro" data-oc-id="${esc(r.id)}"
          data-tipo="${esc(r.tipo)}" data-acceso="${riquadroAcceso(r, occhio, states)}" data-vivi="${Boolean(suoi)}" data-largo="${griglia.primoLargo && i === 0}" data-coda="${i === coda}" data-regola="${regola}" style="--oc:${esc(r.colore)}">
          <span class="oc-riquadro-ic" aria-hidden="true">${segno(r.disegno, 34)}</span>${
            regola
              ? `<span class="oc-riquadro-regola" data-oc="luce" data-oc-id="${esc(r.id)}" role="button" aria-label="${esc(
                  t("Colore e intensità", "Colour and brightness"),
                )}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg></span>`
              : ""
          }
          <span class="oc-riquadro-testo">
            <strong>${esc(nomeDelRiquadro(r))}</strong>
            <small>${esc(sottoDelRiquadro(r, occhio, states))}</small>
            ${suoi}
          </span>
        </button>`;
      })
      .join("")}</div>`;
}

/* ── le finestre ──────────────────────────────────────────────────────── */

function finestraMarkup(titolo, corpo, { larga = false, video = false } = {}) {
  return `<div class="oc-velo" data-oc="velo">
      <section class="oc-finestra${larga ? " oc-larga" : ""}${video ? " oc-del-video" : ""}" role="dialog" aria-modal="true">
        <div class="oc-finestra-testa">
          <h3>${titolo}</h3>
          <button type="button" class="oc-chiudi" data-oc="chiudi"><span aria-hidden="true">✕</span>${esc(t("Chiudi", "Close"))}</button>
        </div>
        <div class="oc-finestra-corpo">${corpo}</div>
      </section>
    </div>`;
}

/* Il meteo: i sette giorni, e un giorno toccato apre le sue ore. */
function meteoFinestra(occhio, states) {
  const m = meteoDiQui(occhio, states);
  if (!m) return "";
  const p = previsioniDelMeteo(m.id, () => ridisegna());
  const giorno = state.finestra?.giorno || "";
  if (giorno) {
    /* Oggi da adesso in poi: le ore gia' passate non sono previsioni. */
    const daOra = Date.now() - 3600_000;
    const ore = p.orarie.filter(
      (o) => clean(o.datetime).slice(0, 10) === giorno && Date.parse(o.datetime) >= daOra,
    );
    const titolo = `⏰ ${esc(iniziale(ora(`${giorno}T12:00:00`, { weekday: "long", day: "numeric", month: "long" })))}`;
    const corpo = ore.length
      ? `<ul class="oc-ore">${ore
          .map(
            (o) =>
              `<li><span>${segnoDelTempo(o.condition)}</span><b>${esc(
                ora(o.datetime, { hour: "2-digit", minute: "2-digit" }),
              )}</b><strong>${esc(numero(o.temperature))}°</strong>${
                o.precipitation
                  ? `<small>💧 ${esc(numero(o.precipitation, 1))} mm</small>`
                  : "<small></small>"
              }</li>`,
          )
          .join("")}</ul>`
      : `<p class="oc-vuoto">${esc(p.pronte ? t("Nessun dato orario", "No hourly data") : t("Arrivano le previsioni…", "Loading forecast…"))}</p>`;
    return finestraMarkup(
      `<button type="button" class="oc-indietro" data-oc="giorni" aria-label="${esc(t("Indietro", "Back"))}">←</button>${titolo}`,
      corpo,
    );
  }
  const giorni = p.giornaliere.slice(0, 7);
  const corpo = giorni.length
    ? `<ul class="oc-giorni">${giorni
        .map(
          (
            g,
          ) => `<li><button type="button" data-oc="giorno" data-oc-giorno="${esc(clean(g.datetime).slice(0, 10))}">
            <span class="oc-g-segno">${segnoDelTempo(g.condition)}</span>
            <span class="oc-g-nome">${esc(iniziale(ora(g.datetime, { weekday: "long", day: "numeric" })))}</span>
            <span class="oc-g-temp">${g.templow != null ? `<i>${esc(numero(g.templow))}°</i>` : ""}<b>${esc(
              numero(g.temperature),
            )}°</b></span>
          </button></li>`,
        )
        .join("")}</ul>`
    : `<p class="oc-vuoto">${esc(p.pronte ? t("Nessuna previsione", "No forecast") : t("Arrivano le previsioni…", "Loading forecast…"))}</p>`;
  return finestraMarkup(`🌤️ ${esc(t("Previsioni 7 giorni", "7-day forecast"))}`, corpo);
}

/* ── i contatori totali ───────────────────────────────────────────────────
 *
 * «Non c'è la possibilità di inserire l'entità totale e da lì ricavare i dati
 * giornalieri e mensili.» Il conto lo fa `core/colpo-d-occhio.js`; qui c'è
 * solo la domanda a Home Assistant, fatta quando la finestra è aperta e
 * rifatta ogni cinque minuti: nel mezzo il contatore di adesso porta avanti il
 * numero da solo (`kwhDaiTotali` aggiunge quello che è cresciuto dall'ultima
 * ora chiusa). */
const TOTALI_OGNI_MS = 5 * 60_000;
const TOTALI_RIPROVA_MS = 30_000;
/* Il Recorder tiene di solito dieci giorni di storia: dopo il dieci del mese
 * la storia non arriva al primo, e chiederla tutta non servirebbe. */
const STORIA_DEL_MESE_FINO_AL = 10;

function chiediITotali(occhio, memo) {
  const firma = memo.firma;
  const domanda = domandaDeiTotali(occhio, Date.now());
  if (!domanda) return;
  memo.inCorso = true;
  chiediAHomeAssistant(domanda, 20000)
    .then(async (risposta) => {
      const adesso = Date.now();
      const conti = kwhDaiTotali(risposta || {}, occhio, allStates() || {}, adesso);
      const storia = {};
      /* Un contatore che il Recorder registra ma di cui non compila le
       * statistiche (gli manca `state_class`): lo si cerca nella storia. */
      if (conti.senzaStatistiche.length) {
        const periodi =
          new Date(adesso).getDate() <= STORIA_DEL_MESE_FINO_AL ? ["giorno", "mese"] : ["giorno"];
        for (const periodo of periodi) {
          try {
            storia[periodo] = await chiediAHomeAssistant(
              domandaDellaStoriaDeiTotali(conti.senzaStatistiche, periodo, adesso),
              20000,
            );
          } catch (_errore) {}
        }
      }
      if (memo.firma !== firma) return;
      Object.assign(memo, { risposta: risposta || {}, storia, quando: Date.now(), fallita: 0 });
    })
    .catch(() => {
      memo.fallita = Date.now();
    })
    .finally(() => {
      memo.inCorso = false;
      ridisegna();
    });
}

/* I kilowattora di oggi e del mese ricavati dai totali: `null` finché la
 * prima risposta non è arrivata (la finestra scrive «…»), poi i numeri. */
function totaliDiAdesso(occhio, states) {
  const ids = contatoriTotali(occhio);
  if (!ids.length) return null;
  const firma = ids.join("|");
  const memo = (state.totali ||= {
    firma: "",
    quando: 0,
    risposta: null,
    storia: {},
    inCorso: false,
    fallita: 0,
  });
  if (memo.firma !== firma)
    Object.assign(memo, { firma, quando: 0, risposta: null, storia: {}, fallita: 0 });
  const adesso = Date.now();
  if (
    !memo.inCorso &&
    adesso - memo.quando > TOTALI_OGNI_MS &&
    adesso - memo.fallita > TOTALI_RIPROVA_MS
  )
    chiediITotali(occhio, memo);
  /* Home Assistant non ha risposto: un trattino, non un'attesa senza fine. */
  if (!memo.risposta) return memo.fallita ? { giorno: {}, mese: {} } : null;
  const conti = kwhDaiTotali(memo.risposta, occhio, states, adesso);
  for (const periodo of ["giorno", "mese"])
    if (memo.storia[periodo])
      aggiungiDallaStoria(conti, memo.storia[periodo], occhio, states, periodo, adesso);
  return conti;
}

/* Il fotovoltaico: il flusso dell'energia, uguale a quello della plancia
 * principale.
 *
 * «I flussi energia non mi piacciono, devono essere come la plancia principale
 * come struttura.» E poi: «graficamente non è uguale alla plancia principale,
 * deve essere uguale.» Il Solare in alto al centro, la Rete a sinistra e la
 * Batteria a destra un po' più giù, la Casa sotto al centro; le linee solo
 * dove passa energia, col binario tenue e la scia che corre; attorno a ogni
 * cerchio l'anello chiaro con l'arco pieno che dice quanto pesa quel numero
 * (per la batteria: quanto è carica). Misure, colori e scritte sono quelli del
 * flusso della plancia; i numeri sono quelli scelti nella scheda Colpo
 * d'occhio. */
function energiaFinestra(occhio, states) {
  const periodi = periodiDellEnergia(occhio);
  if (!periodi.includes(state.periodo)) state.periodo = periodi[0] || "adesso";
  const nomi = {
    adesso: ["⚡", t("Istantanea", "Live")],
    giorno: ["📅", t("Giornaliera", "Daily")],
    mese: ["📆", t("Mensile", "Monthly")],
  };
  /* I totali si chiedono appena la finestra si apre, non al primo tocco su
   * «Giornaliera»: quando ci si arriva il numero c'è già. */
  const totali = totaliDiAdesso(occhio, states);
  const f = flussoDellEnergia(occhio, states, state.periodo, totali);
  if (!f.configurato)
    return finestraMarkup(
      `${segno("solar", 22)} ${esc(t("Fotovoltaico", "Solar"))}`,
      `<p class="oc-vuoto">${esc(t("Le misure dell'energia si scelgono nel Config.", "Pick the energy sensors in the Config."))}</p>`,
    );
  const linguette =
    periodi.length > 1
      ? `<div class="oc-linguette-flusso">${periodi
          .map(
            (p) =>
              `<button type="button" data-oc="periodo" data-oc-periodo="${p}" aria-pressed="${p === state.periodo}"><i aria-hidden="true">${nomi[p][0]}</i> ${esc(nomi[p][1])}</button>`,
          )
          .join("")}</div>`
      : "";
  return finestraMarkup(
    `${segno("solar", 22)} ${esc(t("Fotovoltaico", "Solar"))}`,
    `${linguette}${flussoMarkup(f)}`,
    { larga: true },
  );
}

/* Watt o kilowatt come li scrive il flusso della plancia: 850 W, 5,35 kW. */
function potenzaInParole(v) {
  if (v == null) return "—";
  return Math.abs(v) >= 1000 ? `${numero(v / 1000, 2)} kW` : `${numero(Math.round(v))} W`;
}

/* Un numero che sta arrivando (i totali chiesti a Home Assistant) è «…»,
 * uno che non c'è è un trattino. */
const manca = (f) => (f.attesa ? "…" : "—");

function valoreDelNodo(v, f) {
  if (f.unita === "W") return potenzaInParole(v);
  /* Oltre i mille il decimo non lo legge nessuno, e nel cerchio non ci sta. */
  return v == null ? manca(f) : `${numero(v, Math.abs(v) >= 1000 ? 0 : 1)} kWh`;
}

/* Il valore di un cerchio, scritto come nella plancia principale: numero e
 * unita' della stessa misura, sulla stessa riga. Un numero lungo («370,0
 * kWh») si scrive un po' piu' piccolo, cosi' nel cerchio di un telefono non
 * tocca l'anello. */
function valoreMarkup(scritta) {
  const taglio = scritta.lastIndexOf(" ");
  const lungo = (taglio < 0 ? scritta : scritta.slice(0, taglio)).length >= 5;
  return `<span class="oc-n-val"${lungo ? ' data-lungo="true"' : ""}>${esc(scritta)}</span>`;
}

/* Rete e batteria hanno due versi, e si scrivono come nella plancia
 * principale. Adesso: la rete col segno (meno quando si vende), la batteria
 * con la freccia (▼ si carica, ▲ si scarica). Nei periodi tutti e due i
 * versi, uno sotto l'altro: rosso quello che costa, verde quello che rende. */
function dueVersi(f, entra, esce) {
  const a = f.nodi[entra];
  const b = f.nodi[esce];
  const rete = entra === "comprata";
  if (f.unita === "W") {
    const soglia = rete ? 50 : 30;
    let scritta = a == null && b == null ? "—" : "0 W";
    if ((a ?? 0) > soglia) scritta = `${rete ? "" : "▼ "}${potenzaInParole(a)}`;
    else if ((b ?? 0) > soglia) scritta = `${rete ? "-" : "▲ "}${potenzaInParole(b)}`;
    return `<span class="oc-n-val">${esc(scritta)}</span>`;
  }
  const n = (v) => (v == null ? manca(f) : numero(v, Math.abs(v) >= 1000 ? 0 : 1));
  const [giu, su] = rete ? ["costa", "rende"] : ["rende", "costa"];
  return `<span class="oc-n-val oc-n-doppio"><b data-verso="${giu}">↓ ${esc(n(a))} kWh</b><b data-verso="${su}">↑ ${esc(n(b))} kWh</b></span>`;
}

/* I binari fra i quattro cerchi, con le stesse strade del flusso della
 * plancia principale: uno per lo schermo largo e uno per quello stretto. La
 * larghezza e' in millesimi del palco, l'altezza in punti (il palco e' alto
 * quanto dice ALTO_DEL_PALCO); i colori sono quelli delle sue linee. */
const ALTO_DEL_PALCO = 380;
const BINARI = Object.freeze({
  "sole-casa": ["#ff9f0a", "M 500 138 L 500 219", "M 500 72 L 500 295"],
  "sole-rete": ["#ff9f0a", "M 442 86 Q 250 86 250 132", "M 450 72 Q 200 72 200 166"],
  "sole-batteria": ["#ff9f0a", "M 558 86 Q 750 86 750 132", "M 550 72 Q 800 72 800 166"],
  "rete-casa": ["#2563eb", "M 307 185 Q 500 185 500 219", "M 200 166 Q 500 166 500 295"],
  "batteria-casa": ["#14b8a6", "M 693 185 Q 500 185 500 219", "M 800 166 Q 500 166 500 295"],
});

function flussoMarkup(f) {
  const l = f.linee;
  const nodi = f.nodi;
  const acceso = {
    "sole-casa": l.soleCasa,
    "sole-rete": l.soleRete,
    "sole-batteria": l.soleBatteria,
    "rete-casa": l.reteCasa,
    "batteria-casa": l.batteriaCasa,
  };
  const attivo = {
    solare: l.soleCasa || l.soleRete || l.soleBatteria,
    rete: l.reteCasa || l.soleRete,
    batteria: l.batteriaCasa || l.soleBatteria,
    casa: l.soleCasa || l.reteCasa || l.batteriaCasa,
  };
  /* L'arco dell'anello: quanto pesa il numero di quel cerchio rispetto al più
   * grande dei quattro, con un filo visibile se c'è qualcosa. La batteria, se
   * dice quanto è carica, dice quello. */
  const peso = {
    solare: nodi.solare ?? 0,
    rete: Math.max(nodi.comprata ?? 0, nodi.venduta ?? 0),
    batteria: Math.max(nodi.carica ?? 0, nodi.scarica ?? 0),
    casa: nodi.casa ?? 0,
  };
  const massimo = Math.max(peso.solare, peso.rete, peso.batteria, peso.casa);
  const arco = (chi) => {
    if (chi === "batteria" && f.soc != null) return Math.max(0, Math.min(100, Math.round(f.soc)));
    if (!(massimo > 0) || !(peso[chi] > 0)) return 0;
    return Math.max(4, Math.round((peso[chi] / massimo) * 100));
  };
  /* Sotto ogni scia il suo binario tenue; la strada e' lunga cento
   * (pathLength), cosi' la scia e' un settimo della strada, qualunque sia. */
  const binari = (quale) =>
    Object.entries(BINARI)
      .map(
        ([id, strade]) =>
          `<path class="oc-binario" data-acceso="${acceso[id]}" style="--c:${strade[0]}" d="${strade[quale]}"/><path class="oc-linea" pathLength="100" data-linea="${id}" data-acceso="${acceso[id]}" style="--c:${strade[0]}" d="${strade[quale]}"/>`,
      )
      .join("");
  /* Ogni cerchio apre lo storico dell'entita' che sta mostrando, come nella
   * plancia principale: nell'Istantanea la potenza viva, nei periodi il totale
   * del giorno o del mese. Dove quell'entita' non c'e', il cerchio non si
   * tocca. Il titolo dello storico dice il cerchio e la vista. */
  const ETICHETTE = {
    adesso: t("Istantanea", "Live"),
    giorno: t("Giornaliera", "Daily"),
    mese: t("Mensile", "Monthly"),
  };
  const storicoAttr = (chi, nome) => {
    const ent = f.storico?.[chi];
    if (!ent) return "";
    const titolo = `${nome} · ${ETICHETTE[f.periodo] || ""}`.trim();
    return ` data-oc="storico-energia" data-oc-ent="${esc(ent)}" data-oc-nome="${esc(titolo)}" role="button" tabindex="0" title="${esc(t("Apri lo storico", "Open the history"))} — ${esc(titolo)}"`;
  };
  const nodo = (chi, nome, icona, colore, corpo, extra = "") =>
    `<div class="oc-n${f.storico?.[chi] ? " oc-n-storico" : ""}" data-nodo="${chi}"${storicoAttr(chi, nome)} data-attivo="${attivo[chi]}" data-doppio="${corpo.includes("oc-n-doppio")}" style="--n:${colore};--arco:${arco(chi)}">
      <span class="oc-n-nome">${esc(nome)}</span><span class="oc-n-ic" aria-hidden="true">${icona}</span>${corpo}${extra}
    </div>`;
  /* Quanto e' carica la batteria sta sotto i suoi watt, come nella plancia:
   * solo adesso, nei periodi il cerchio dice i due versi. */
  const carica =
    f.unita === "W" && f.soc != null ? `<span class="oc-n-soc">${esc(numero(f.soc))}%</span>` : "";
  return `<div class="oc-palco" data-periodo="${esc(f.periodo)}">
      <svg class="oc-strade" data-per="largo" viewBox="0 0 1000 ${ALTO_DEL_PALCO}" preserveAspectRatio="none" aria-hidden="true">${binari(1)}</svg>
      <svg class="oc-strade" data-per="stretto" viewBox="0 0 1000 ${ALTO_DEL_PALCO}" preserveAspectRatio="none" aria-hidden="true">${binari(2)}</svg>
      ${nodo("solare", t("Solare", "Solar"), "☀️", "#f59e0b", valoreMarkup(valoreDelNodo(nodi.solare, f)))}
      ${nodo("rete", t("Rete", "Grid"), "⚡", "#1e40af", dueVersi(f, "comprata", "venduta"))}
      ${nodo("batteria", t("Batteria", "Battery"), "🔋", "#15803d", dueVersi(f, "carica", "scarica"), carica)}
      ${nodo("casa", t("Casa", "Home"), "🏠", "#3b82f6", valoreMarkup(valoreDelNodo(nodi.casa, f)))}
    </div>`;
}

/* Le telecamere: la griglia delle istantanee. */
function telecamereFinestra(occhio) {
  const cam = occhio.telecamere;
  const corpo = cam.length
    ? `<div class="oc-cctv"><strong>${esc(t("TVCC dal vivo", "Live CCTV"))}</strong><span class="oc-pill" data-su="true"><i aria-hidden="true"></i>${esc(
        t("Attivo", "Active"),
      )}</span></div>
      <div class="oc-cam-griglia">${cam
        .map(
          (
            c,
            i,
          ) => `<button type="button" class="oc-cam" data-oc="telecamera" data-oc-cam="${esc(c.entity)}">
            <img alt="" data-oc-foto="${esc(c.entity)}" data-oc-vivo="${c.vivo}">
            <span class="oc-cam-attesa" aria-hidden="true">${esc(t("In attesa del fotogramma", "Waiting for a frame"))}</span>
            <span class="oc-cam-su"><b>CAM ${String(i + 1).padStart(2, "0")} // ${esc(
              (c.nome || c.entity.split(".")[1]).toUpperCase(),
            )}</b><i>REC</i></span>
            <span class="oc-cam-giu"><b data-oc-orologio></b><i>CH${i + 1}</i></span>
          </button>`,
        )
        .join("")}</div>`
    : `<p class="oc-vuoto">${esc(t("Le telecamere si scelgono nel Config.", "Pick the cameras in the Config."))}</p>`;
  return finestraMarkup(`${segno("camera", 22)} ${esc(t("Telecamere", "Cameras"))}`, corpo, {
    larga: true,
  });
}

/* Una telecamera dal vivo: lo spazio dove il motore della plancia mette il
 * video. Il motore lo riempie dopo il disegno (`accendiIlVideo`). */
function telecameraFinestra(occhio) {
  const c = occhio.telecamere.find((x) => x.entity === state.finestra?.cam);
  if (!c) return "";
  return finestraMarkup(
    `<button type="button" class="oc-indietro" data-oc="telecamere" aria-label="${esc(t("Indietro", "Back"))}">←</button>📹 ${esc(
      c.nome || c.entity,
    )}`,
    `<div class="oc-video" data-oc-video="${esc(c.entity)}"></div>`,
    { larga: true, video: true },
  );
}

/* L'antifurto: i tasti grandi. */
function antifurtoFinestra(occhio, states) {
  const a = occhio.antifurto;
  let tasti = "";
  if (a.modi.length) {
    tasti = a.modi
      .map((m, i) => {
        const acceso = modoInserito(m, states, a.modi);
        return `<button type="button" class="oc-modo" data-oc="modo" data-oc-modo="${i}" data-acceso="${acceso}" style="--oc:${esc(m.colore)}">
          <span class="oc-modo-ic" aria-hidden="true">${segno(m.disegno, 38)}</span>
          <strong>${esc(m.nome || m.entita)}</strong>
          <b class="oc-modo-stato">${esc(acceso ? t("Attivato", "On") : t("Disattivato", "Off"))}</b>
        </button>`;
      })
      .join("");
  } else if (a.centrale) {
    const stato = states?.[a.centrale];
    const modi = alarmModes(stato);
    const attivo = alarmActiveMode(
      stato?.state,
      modi.map((m) => m.mode),
    );
    const NOMI = {
      away: t("Totale", "Away"),
      home: t("Casa", "Home"),
      night: t("Notte", "Night"),
      vacation: t("Vacanza", "Vacation"),
      custom_bypass: t("Parziale", "Custom"),
      disarmed: t("Disinserisci", "Disarm"),
    };
    const COLORI = ["#7c3aed", "#06b6d4", "#f59e0b", "#e11d48", "#10b981"];
    tasti = modi
      .map((m, i) => {
        const disarma = m.service === "alarm_disarm";
        const acceso = attivo === m.mode;
        return `<button type="button" class="oc-modo" data-oc="centrale" data-oc-servizio="${esc(m.service)}" data-acceso="${acceso}"
          style="--oc:${disarma ? "#64748b" : COLORI[i % COLORI.length]}">
          <span class="oc-modo-ic" aria-hidden="true">${segno(disarma ? "unlock" : m.disegno || "security", 38)}</span>
          <strong>${esc(NOMI[m.mode] || m.mode)}</strong>
          <b class="oc-modo-stato">${esc(acceso ? t("Attivato", "On") : t("Disattivato", "Off"))}</b>
        </button>`;
      })
      .join("");
  }
  const corpo = tasti
    ? `<div class="oc-modi">${tasti}</div>`
    : `<p class="oc-vuoto">${esc(t("I modi dell'antifurto si scelgono nel Config.", "Pick the alarm modes in the Config."))}</p>`;
  return finestraMarkup(`${segno("security", 22)} ${esc(t("Antifurto", "Alarm"))}`, corpo);
}

/* Il PIN di un modo su misura: il tastierino, come quello della plancia
 * principale. Il codice si confronta qui; giusto, il modo parte. */
function codiceFinestra(occhio) {
  const f = state.finestra;
  const m = occhio.antifurto.modi[f?.modo];
  if (!m) return "";
  const punti = Array.from(
    { length: Math.max(4, (f.scritto || "").length) },
    (_x, i) => `<i class="${i < (f.scritto || "").length ? "si" : ""}"></i>`,
  ).join("");
  const tasti = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✓"]
    .map(
      (k) =>
        `<button type="button" class="oc-cifra${k === "✓" ? " ok" : ""}" data-oc="cifra" data-oc-cifra="${k}" aria-label="${esc(k === "⌫" ? t("Cancella", "Delete") : k === "✓" ? "OK" : k)}">${k}</button>`,
    )
    .join("");
  return finestraMarkup(
    `<button type="button" class="oc-indietro" data-oc="antifurto" aria-label="${esc(t("Indietro", "Back"))}">←</button>🔒 ${esc(m.nome || m.entita)}`,
    `<div class="oc-codice${f.errore ? " sbagliato" : ""}"><p>${esc(f.errore ? t("Codice sbagliato", "Wrong code") : t("Scrivi il codice", "Enter the code"))}</p><div class="oc-punti">${punti}</div><div class="oc-cifre">${tasti}</div></div>`,
  );
}

/* Un modo su misura premuto: col codice, se ne ha uno, prima il tastierino. */
function premiIlModo(occhio, i, codice = null) {
  const a = occhio.antifurto;
  const m = a.modi[i];
  if (!m) return;
  if (m.pin && codice === null) return apriFinestra({ tipo: "codice", modo: i, scritto: "" });
  if (m.pin && codice !== m.pin) {
    state.finestra = { tipo: "codice", modo: i, scritto: "", errore: true };
    vibra([60, 40, 60]);
    return ridisegna();
  }
  const servizio = servizioDelModo(m, modoInserito(m, allStates(), a.modi));
  if (!servizio) {
    avviso(
      t(
        "Questo modo non sa cosa premere: guardalo nel Config",
        "This mode has nothing to press: check it in the Config",
      ),
      "male",
    );
    return;
  }
  try {
    chiamaServizio({ domain: servizio.domain, service: servizio.service, data: servizio.data });
  } catch (_errore) {
    avviso(t("⚠️ Non connesso", "⚠️ Not connected"), "male");
    return;
  }
  vibra(30);
  if (state.finestra?.tipo === "codice") state.finestra = { tipo: "antifurto" };
  const chi = m.nome || m.entita;
  avviso(t(`${chi}: comando inviato`, `${chi}: command sent`));
  ridisegna();
}

function finestraDiAdesso(occhio, states) {
  const f = state.finestra;
  if (!f) return "";
  if (f.tipo === "meteo") return meteoFinestra(occhio, states);
  if (f.tipo === "energia") return energiaFinestra(occhio, states);
  if (f.tipo === "telecamere") return telecamereFinestra(occhio);
  if (f.tipo === "telecamera") return telecameraFinestra(occhio);
  if (f.tipo === "antifurto") return antifurtoFinestra(occhio, states);
  if (f.tipo === "codice") return codiceFinestra(occhio);
  if (f.tipo === "clima") return climaFinestra(occhio, states);
  if (f.tipo === "tapparella") return tapparellaFinestra(occhio, states);
  if (f.tipo === "luce") return luceFinestra(occhio, states);
  if (f.tipo === "conferma") return confermaFinestra(occhio);
  return "";
}

/* La stessa finestra, anche quando dentro cambia tutto: i giorni del meteo e
 * le ore di un giorno, i modi dell'antifurto e il suo tastierino. */
const famigliaDellaFinestra = (f) =>
  !f ? "" : f.tipo === "codice" ? "antifurto" : f.id ? `${f.tipo}:${f.id}` : f.tipo;

/* Una telecamera della griglia resta com'è: la foto e il video ce li ha messi
 * il motore della plancia, e il disegno nuovo non li sa. */
const tieniLaTelecamera = (a, b) =>
  Boolean(a.classList?.contains("oc-cam")) && a.dataset.ocCam === b.dataset?.ocCam;

/* «Sistema il popup di conferma dell'apertura del cancello.» Era la finestra
 * del browser — grigia, piccola, col nome del sito in cima, e su un pannello
 * a muro nemmeno compare. È una finestra della pagina, come le altre: la
 * domanda, e due tasti grandi. */
function confermaFinestra(occhio) {
  const r = riquadroDellaFinestra(occhio);
  if (!r) return "";
  const corpo = `<div class="oc-conferma" style="--oc:${esc(r.colore)}">
      <span class="oc-conferma-ic" aria-hidden="true">${segno(r.disegno, 44)}</span>
      <p>${esc(t(`Aprire ${nomeDelRiquadro(r)}?`, `Open ${nomeDelRiquadro(r)}?`))}</p>
      <div class="oc-conferma-tasti">
        <button type="button" class="oc-conferma-no" data-oc="chiudi">${esc(t("Annulla", "Cancel"))}</button>
        <button type="button" class="oc-conferma-si" data-oc="conferma-si">${esc(t("Apri", "Open"))}</button>
      </div>
    </div>`;
  return finestraMarkup(`${segno(r.disegno, 22)} ${esc(nomeDelRiquadro(r))}`, corpo);
}

/* Il riquadro della finestra aperta. */
const riquadroDellaFinestra = (occhio) =>
  occhio.riquadri.find((x) => x.id === state.finestra?.id) || null;

/* Il clima della stanza: quanto fa, quanto si vuole coi tasti − e + grandi,
 * e i suoi modi. */
const NOMI_DEI_MODI_DEL_CLIMA = () => ({
  off: t("Spento", "Off"),
  heat: t("Caldo", "Heat"),
  cool: t("Freddo", "Cool"),
  auto: t("Auto", "Auto"),
  heat_cool: t("Caldo e freddo", "Heat/cool"),
  dry: t("Deumidifica", "Dry"),
  fan_only: t("Ventola", "Fan"),
});
const SEGNI_DEI_MODI_DEL_CLIMA = {
  off: "⏻",
  heat: "🔥",
  cool: "❄️",
  auto: "♻️",
  heat_cool: "🌗",
  dry: "💧",
  fan_only: "🌀",
};

function climaFinestra(occhio, states) {
  const r = riquadroDellaFinestra(occhio);
  if (!r) return "";
  const c = climaDi(r.entita, states);
  const nomi = NOMI_DEI_MODI_DEL_CLIMA();
  const gradi = (v) => (v === null ? "—" : `${numero(v, 1)}°`);
  const azione =
    c.azione === "heating"
      ? t("Sta scaldando", "Heating")
      : c.azione === "cooling"
        ? t("Sta raffreddando", "Cooling")
        : c.modo === "off"
          ? t("Spento", "Off")
          : t("In attesa", "Idle");
  const corpo = `<div class="oc-clima" style="--oc:${esc(r.colore)}" data-azione="${esc(c.azione || c.modo)}">
      <div class="oc-clima-ora"><span>${esc(t("In stanza", "In the room"))}</span><b>${esc(gradi(c.attuale))}</b>${
        c.umidita !== null ? `<small>💧 ${esc(numero(c.umidita))}%</small>` : ""
      }</div>
      <div class="oc-clima-voluta">
        <button type="button" class="oc-clima-passo" data-oc="clima-giu" aria-label="${esc(t("Meno", "Down"))}">−</button>
        <div><span>${esc(t("Voluta", "Target"))}</span><b>${esc(gradi(c.obiettivo))}</b><small>${esc(azione)}</small></div>
        <button type="button" class="oc-clima-passo" data-oc="clima-su" aria-label="${esc(t("Più", "Up"))}">+</button>
      </div>
      ${
        c.modi.length
          ? `<div class="oc-clima-modi">${c.modi
              .map(
                (m) =>
                  `<button type="button" class="oc-clima-modo" data-oc="clima-modo" data-oc-modo-clima="${esc(m)}" data-acceso="${c.modo === m}">${SEGNI_DEI_MODI_DEL_CLIMA[m] || "•"} ${esc(nomi[m] || m)}</button>`,
              )
              .join("")}</div>`
          : ""
      }
    </div>`;
  return finestraMarkup(`${segno(r.disegno, 22)} ${esc(nomeDelRiquadro(r))}`, corpo);
}

/* La tapparella: dov'e' adesso e i tre tasti, su, ferma, giu'. */
function tapparellaFinestra(occhio, states) {
  const r = riquadroDellaFinestra(occhio);
  if (!r) return "";
  const st = statoDelRiquadro(r, states);
  const dove =
    st.posizione !== null
      ? `${st.posizione}%`
      : st.aperta
        ? t("Aperta", "Open")
        : t("Chiusa", "Closed");
  const tasto = (gesto, segnetto, parola) =>
    `<button type="button" class="oc-tapparella-tasto" data-oc="tapparella" data-oc-gesto="${gesto}"><span aria-hidden="true">${segnetto}</span>${esc(parola)}</button>`;
  const corpo = `<div class="oc-tapparella" style="--oc:${esc(r.colore)}">
      <div class="oc-tapparella-finestra" aria-hidden="true"><i style="height:${100 - (st.posizione ?? (st.aperta ? 100 : 0))}%"></i></div>
      <div class="oc-tapparella-lato">
        <p><span>${esc(t("Adesso", "Now"))}</span><b>${esc(dove)}</b></p>
        <div class="oc-tapparella-tasti">
          ${tasto("su", "▲", t("Apri", "Open"))}
          ${tasto("ferma", "■", t("Ferma", "Stop"))}
          ${tasto("giu", "▼", t("Chiudi", "Close"))}
        </div>
      </div>
    </div>`;
  return finestraMarkup(`${segno(r.disegno, 22)} ${esc(nomeDelRiquadro(r))}`, corpo);
}

/* La luce che si regola: l'intensita' (la barra e i tre livelli pronti) e,
 * se la luce li sa fare, i colori (otto pronti e il selettore per tutti gli
 * altri) e i bianchi. «Una lampada RGB sulla plancia a colpo d'occhio: si
 * può inserire il controllo del cambio colore e intensità?» */
function luceFinestra(occhio, states) {
  const r = riquadroDellaFinestra(occhio);
  if (!r) return "";
  const l = regolazioniDellaLuce(r.entita, states);
  if (!l) return "";
  const adesso = l.rgb ? esadecimaleDaRgb(l.rgb) : "";
  const pronti = [10, 50, 100]
    .map(
      (p) =>
        `<button type="button" class="oc-luce-livello" data-oc="luce-livello" data-oc-livello="${p}" data-acceso="${l.acceso && l.percento === p}">${p}%</button>`,
    )
    .join("");
  const colori = l.colori
    ? `<div class="oc-luce-gruppo"><span>${esc(t("Colore", "Colour"))}</span><div class="oc-luce-colori">${COLORI_DELLA_LUCE.map(
        (c, i) => {
          const hex = esadecimaleDaRgb(c);
          return `<button type="button" class="oc-luce-colore" data-oc="luce-colore" data-oc-colore="${i}" data-acceso="${hex === adesso}" style="--c:${hex}" aria-label="${hex}"></button>`;
        },
      ).join(
        "",
      )}<label class="oc-luce-altro" aria-label="${esc(t("Altro colore", "Other colour"))}" style="--c:${esc(adesso || "#ffffff")}"><input type="color" data-oc-luce="colore" value="${esc(adesso || "#ffffff")}"></label></div></div>`
    : "";
  const parole = [t("Caldo", "Warm"), t("Neutro", "Neutral"), t("Freddo", "Cool")];
  const bianchi = l.bianchi
    ? `<div class="oc-luce-gruppo"><span>${esc(t("Bianco", "White"))}</span><div class="oc-luce-bianchi">${BIANCHI_DELLA_LUCE.map(
        (k, i) =>
          `<button type="button" class="oc-luce-bianco" data-oc="luce-bianco" data-oc-kelvin="${k}" data-k="${i}">${esc(parole[i])}</button>`,
      ).join("")}</div></div>`
    : "";
  const corpo = `<div class="oc-luce" style="--oc:${esc(r.colore)};--luce:${esc(adesso || r.colore)}" data-acceso="${l.acceso}">
      <div class="oc-luce-ora">
        <span>${esc(t("Intensità", "Brightness"))}</span>
        <b>${esc(l.acceso ? `${l.percento}%` : t("Spenta", "Off"))}</b>
      </div>
      <input class="oc-luce-barra" type="range" min="1" max="100" step="1" value="${l.acceso ? l.percento : 1}" data-oc-luce="livello" aria-label="${esc(
        t("Intensità", "Brightness"),
      )}" style="--p:${l.acceso ? l.percento : 0}%">
      <div class="oc-luce-livelli">${pronti}</div>
      ${colori}
      ${bianchi}
      <button type="button" class="oc-luce-spegni" data-oc="luce-spegni" data-acceso="${l.acceso}">${esc(
        l.acceso ? t("Spegni", "Turn off") : t("Accendi", "Turn on"),
      )}</button>
    </div>`;
  return finestraMarkup(`${segno(r.disegno, 22)} ${esc(nomeDelRiquadro(r))}`, corpo);
}

/* Un comando della finestra della luce. */
function regolaLaLuce(occhio, voluto, el = null) {
  const r = riquadroDellaFinestra(occhio);
  if (!r) return;
  const servizio = servizioDellaLuce(r.entita, voluto, allStates() || {});
  if (!servizio) return;
  manda(servizio, nomeDelRiquadro(r), el);
}

/* La barra dell'intensita' e il selettore del colore: il comando parte
 * quando si lascia, non a ogni passo. */
function alCambio(evento) {
  const el = evento.target;
  const cosa = el?.dataset?.ocLuce;
  if (!cosa || state.finestra?.tipo !== "luce") return;
  const occhio = occhioDiQui();
  if (cosa === "livello") return regolaLaLuce(occhio, { percento: Number(el.value) });
  if (cosa === "colore") {
    const rgb = rgbDaEsadecimale(el.value);
    if (rgb) regolaLaLuce(occhio, { rgb });
  }
}

/* Mentre si trascina, la barra si riempie e il numero segue il dito. */
function allInput(evento) {
  const el = evento.target;
  if (el?.dataset?.ocLuce !== "livello") return;
  el.style.setProperty("--p", `${el.value}%`);
  const scritta = el.closest(".oc-luce")?.querySelector(".oc-luce-ora b");
  if (scritta) scritta.textContent = `${el.value}%`;
}

/* ── Premium ──────────────────────────────────────────────────────────────
 *
 * Come la plancia a muro: la pagina a colpo d'occhio si accende solo se il
 * ponte dice che la casa e' Premium. Con Base la plancia resta quella di
 * sempre, e il config resta scritto per il giorno dopo. La risposta del ponte
 * vale mezz'ora; nel frattempo vale quello che il dispositivo ha saputo
 * l'ultima volta, cosi' una casa Premium non vede la plancia classica prima
 * della sua. */
const MEZZ_ORA = 30 * 60 * 1000;

function eCasaPremium() {
  if (state.premium === null && premiumRicordato() === true) state.premium = true;
  /* Si richiede alla mezz'ora: una licenza scaduta spegne la pagina, una
   * comprata la accende, senza ricaricare. */
  if (state.premium === null || Date.now() - (state.chiestaIl || 0) > MEZZ_ORA) chiediLaLicenza();
  return state.premium === true;
}

function chiediLaLicenza() {
  if (state.chiedendo) return;
  state.chiedendo = true;
  state.chiestaIl = Date.now();
  premiumDellaCasa()
    .then((premium) => {
      const prima = state.premium;
      state.premium = premium === true;
      if (prima !== state.premium) ridisegna();
    })
    .catch(() => {})
    .finally(() => {
      state.chiedendo = false;
    });
}

/* ── il disegno ───────────────────────────────────────────────────────── */

function editorAperto() {
  return Boolean(doc?.getElementById("editor-modal"));
}

function tela() {
  let nodo = doc.getElementById(ID);
  if (!nodo) {
    nodo = doc.createElement("div");
    nodo.id = ID;
    nodo.innerHTML = `<div class="oc-pagina"></div><div class="oc-sopra"></div><div class="oc-avviso" role="status" aria-live="polite"></div>`;
    doc.body.appendChild(nodo);
    nodo.addEventListener("click", alClic);
    nodo.addEventListener("keydown", alTasto);
    nodo.addEventListener("change", alCambio);
    nodo.addEventListener("input", allInput);
  }
  return nodo;
}

function togliLaTela() {
  chiudiIlVideo();
  lasciaLeTelecamere();
  if (state.timer) root.clearInterval?.(state.timer);
  state.timer = 0;
  doc?.getElementById(ID)?.remove();
  doc?.documentElement?.classList?.remove("dm-occhio-acceso");
}

export function disegna() {
  if (!doc?.body) return;
  const states = allStates() || {};
  const occhio = occhioDaMostrare(states);
  /* Col Config aperto la pagina resta dov'e', nascosta dal foglio di stile
   * (`:has(#editor-modal)`): quando il Config si chiude ricompare da sola,
   * senza che nessuno debba accorgersene. */
  if (!occhio.attiva || !eCasaPremium()) {
    togliLaTela();
    return;
  }
  let admin = false;
  try {
    admin = puoConfigurare();
  } catch (_errore) {}
  const nodo = tela();
  doc.documentElement.classList.add("dm-occhio-acceso");
  nodo.dataset.tema = doc.documentElement.getAttribute("data-theme") || "light";
  const pagina = nodo.querySelector(".oc-pagina");
  const meteo = meteoMarkup(occhio, states);
  /* Senza meteo i riquadri prendono tutta la larghezza. */
  pagina.dataset.meteo = String(Boolean(meteo));
  scriviSeCambia(
    pagina,
    `${testataMarkup(occhio, admin)}${meteo}${riquadriMarkup(occhio, states)}`,
  );
  /* Il video vivo non si ridisegna: la finestra della telecamera resta
   * com'e' finche' resta aperta, se no ogni stato che cambia lo riavvierebbe.
   * Una telecamera riservata che smette di potersi vedere — e' rientrato
   * qualcuno — invece si chiude subito. */
  const sopra = nodo.querySelector(".oc-sopra");
  const video = sopra.querySelector("[data-oc-video]");
  /* «Aperta» lo dice la finestra, non il video ancora in pagina: qui bastava
   * che la telecamera fosse ancora fra quelle del colpo d'occhio, cioe'
   * sempre, e la finestra del video non si chiudeva piu' — ne' con la ✕, ne'
   * col tocco fuori, ne' con Esc. Lo stesso difetto della Casa 3D
   * (`cosaFareDelVideo` in `core/casa-3d.js`). */
  const ancoraLei =
    state.finestra?.tipo === "telecamera" && state.finestra.cam === video?.dataset.ocVideo;
  if (video && ancoraLei && occhio.telecamere.some((c) => c.entity === video.dataset.ocVideo))
    return;
  if (video) chiudiIlVideo();
  /* «Quando si cambia con il tab fa un refresh il popup, non mi piace.» La
   * finestra si riscriveva intera a ogni cambio — una linguetta, un numero
   * nuovo — e rifaceva la sua entrata: il velo che sfuma, il foglio che sale.
   * Finché la finestra è la stessa si cambia solo quello che è diverso; una
   * finestra nuova entra, com'è giusto. Il video di una telecamera no: quello
   * si scrive una volta e resta (vedi sopra). */
  const markup = finestraDiAdesso(occhio, states);
  const famiglia = markup ? famigliaDellaFinestra(state.finestra) : "";
  const stessa = famiglia && famiglia !== "telecamera" && sopra.dataset.ocFinestra === famiglia;
  const cambiata = stessa
    ? rattoppaSeCambia(sopra, markup, { tieni: tieniLaTelecamera })
    : scriviSeCambia(sopra, markup);
  sopra.dataset.ocFinestra = famiglia;
  if (cambiata) {
    if (!sopra.querySelector("img[data-oc-foto]")) lasciaLeTelecamere();
    aggiornaLeTelecamere();
    accendiIlVideo(occhio, sopra);
  }
  avviaIlBattito();
}

function ridisegna() {
  if (state.frame) return;
  const giro = () => {
    state.frame = 0;
    try {
      disegna();
    } catch (errore) {
      root.console?.warn?.("[DashboardModern] colpo d'occhio", errore);
    }
  };
  state.frame = root.requestAnimationFrame?.(giro) || 0;
  if (!state.frame) giro();
}

/* Il battito: l'ora in cima e gli orologi delle telecamere ogni secondo; le
 * telecamere della griglia al passo della plancia principale. */
function avviaIlBattito() {
  if (state.timer) return;
  let giri = 0;
  state.timer =
    root.setInterval?.(() => {
      giri += 1;
      const nodo = doc?.getElementById(ID);
      if (!nodo) {
        root.clearInterval?.(state.timer);
        state.timer = 0;
        return;
      }
      /* Nessuno guarda: la scheda del browser e' dietro, o c'e' il Config. */
      if (doc.hidden || editorAperto()) return;
      const adesso = new Date().toLocaleTimeString(lingua(), { hour12: false });
      aggiornaGliOrologi(nodo, adesso);
      if (giri % 2 === 0 && nodo.querySelector("img[data-oc-foto]")) {
        sorvegliaIFlussi();
        aggiornaLeTelecamere();
      }
      if (giri % 20 === 0) ridisegna();
    }, 1000) || 0;
}

/* Gli orologi della testata e delle telecamere si scrivono ogni secondo.
 * `scriviSeCambia` si ricorda il testo che ha scritto per accorgersi di chi
 * riscrive la pagina al posto suo: un orologio che cambia sembrava uno di
 * quelli, e al primo stato nuovo della casa il popup delle telecamere si
 * riscriveva da capo — si chiudeva e si riapriva, con l'animazione, a ogni
 * aggiornamento. Il testo degli orologi e' nostro: se prima del battito il
 * pezzo era com'era stato scritto, dopo lo e' ancora. */
function aggiornaGliOrologi(nodo, adesso) {
  const pezzi = [...nodo.querySelectorAll(".oc-pagina,.oc-sopra")].map((pezzo) => ({
    pezzo,
    intatto: pezzo.dataset.dmScritto !== undefined && pezzo.textContent === pezzo.dataset.dmTesto,
  }));
  for (const el of nodo.querySelectorAll("[data-oc-orologio]")) el.textContent = adesso;
  /* L'ora grande dice i minuti: si riscrive solo quando cambiano. */
  const minuti = minutiDi(new Date());
  for (const el of nodo.querySelectorAll("[data-oc-minuti]"))
    if (el.textContent !== minuti) el.textContent = minuti;
  for (const { pezzo, intatto } of pezzi) if (intatto) pezzo.dataset.dmTesto = pezzo.textContent;
}

/* ── le telecamere della griglia ──────────────────────────────────────── */

/* Il motore e' quello della plancia principale (`loadCameraFrame`): la foto
 * si scarica a parte e si posa solo quando e' arrivata tutta, il fotogramma
 * di prima resta a schermo, chi e' «dal vivo» prende il flusso continuo (e se
 * il flusso si ferma si torna alle istantanee), e una telecamera che la foto
 * non la da' prova il video muto. Qui c'e' solo il passo, lo stesso della
 * Sicurezza e della tessera Telecamere:
 *
 *   · un fotogramma ogni quattro secondi per telecamera, non a ogni ridisegno;
 *   · una foto che sta arrivando non si interrompe, si aspetta quella;
 *   · due telecamere alla volta, cosi' la prima si vede subito;
 *   · una a cui la casa ha detto di no si riprova ogni due secondi. */
const PASSO_DELLE_TELECAMERE_MS = 4000;
const RIPROVA_LA_TELECAMERA_MS = 2000;
const TELECAMERE_IN_VOLO = 2;

function aggiornaLeTelecamere() {
  const nodo = doc?.getElementById(ID);
  const immagini = [...(nodo?.querySelectorAll?.("img[data-oc-foto]") || [])];
  if (!immagini.length) return false;
  const adesso = Date.now();
  state.chieste ||= new WeakMap();
  const coda = immagini.filter((image) => {
    if (istantaneaInViaggio(image, adesso)) return false;
    const ultima = state.chieste.get(image) || 0;
    const freno =
      image.dataset.dmCameraState === "ready"
        ? PASSO_DELLE_TELECAMERE_MS - 500
        : RIPROVA_LA_TELECAMERA_MS;
    if (adesso - ultima < freno) return false;
    state.chieste.set(image, adesso);
    return true;
  });
  /* Le capacita' (WebRTC, HLS) si chiedono una volta: una Ring che le foto
   * non le da' il video lo trova solo cosi'. Il freno e' quello del modulo. */
  for (const image of coda) chiediLeCapacita(clean(image.dataset.ocFoto), adesso).catch(() => {});
  const tira = async () => {
    while (coda.length) {
      const image = coda.shift();
      if (!image?.isConnected) continue;
      await loadCameraFrame(
        { entity: clean(image.dataset.ocFoto), vivo: image.dataset.ocVivo === "true" },
        image,
        state.cameraUrls,
      ).catch(() => false);
    }
  };
  Promise.all(Array.from({ length: Math.min(TELECAMERE_IN_VOLO, coda.length) }, tira)).catch(
    () => {},
  );
  return true;
}

/* Chiusa la griglia, i flussi si spengono e le foto scaricate si buttano. */
function lasciaLeTelecamere() {
  if (!state.cameraUrls.size) return;
  try {
    fermaIVideo();
  } catch (_errore) {}
  for (const url of state.cameraUrls.values()) {
    if (typeof url === "string" && url.startsWith("blob:")) {
      try {
        root.URL?.revokeObjectURL?.(url);
      } catch (_errore) {}
    }
  }
  state.cameraUrls.clear();
}

/* ── il video ─────────────────────────────────────────────────────────── */

function accendiIlVideo(occhio, sopra) {
  const posto = sopra.querySelector("[data-oc-video]");
  if (!posto) return;
  const c = occhio.telecamere.find((x) => x.entity === posto.dataset.ocVideo);
  const apri = lexicalGlobal("dmCamOpen");
  if (!c || typeof apri !== "function") {
    posto.innerHTML = `<p class="oc-vuoto">${esc(t("Il video non si apre da qui.", "The video cannot open here."))}</p>`;
    return;
  }
  try {
    apri({ entity: c.entity, stream: c.stream, name: c.nome }, c.nome || c.entity, posto);
    state.videoAperto = true;
  } catch (errore) {
    root.console?.warn?.("[DashboardModern] colpo d'occhio, video", errore);
  }
}

/* Chiude solo il video che ha aperto il Colpo d'occhio. Il motore delle
 * telecamere e' uno, e `dmCamCleanup` ferma qualunque video sia aperto:
 * chiamarlo a ogni ridisegno — e il Colpo d'occhio si ridisegna a ogni stato
 * che cambia in casa, anche quando e' spento — fermava la telecamera aperta
 * dalla plancia, a schermo intero compreso, al primo sensore che si muoveva. */
function chiudiIlVideo() {
  if (!state.videoAperto) return;
  state.videoAperto = false;
  try {
    lexicalGlobal("dmCamCleanup")?.();
  } catch (_errore) {}
}

/* ── i gesti ──────────────────────────────────────────────────────────── */

function vibra(quanto = 10) {
  try {
    root.navigator?.vibrate?.(quanto);
  } catch (_errore) {}
}

function avviso(testo, tipo = "bene") {
  const el = doc?.getElementById(ID)?.querySelector(".oc-avviso");
  if (!el) return;
  el.textContent = testo;
  el.dataset.tipo = tipo;
  el.classList.add("visto");
  root.clearTimeout?.(state.avviso);
  state.avviso = root.setTimeout?.(() => el.classList.remove("visto"), 2200);
}

function apriFinestra(finestra) {
  if (state.finestra?.tipo === "telecamera") chiudiIlVideo();
  state.finestra = finestra;
  vibra();
  ridisegna();
}

function chiudi() {
  if (state.finestra?.tipo === "telecamera") chiudiIlVideo();
  state.finestra = null;
  ridisegna();
}

/* Un comando partito: la vibrazione, il tasto che pulsa, la scritta. */
function manda(servizio, chi, bottone = null) {
  try {
    chiamaServizio({ domain: servizio.domain, service: servizio.service, data: servizio.data });
  } catch (_errore) {
    avviso(t("⚠️ Non connesso", "⚠️ Not connected"), "male");
    return false;
  }
  vibra(20);
  bottone?.classList.add("oc-pulsa");
  root.setTimeout?.(() => bottone?.classList.remove("oc-pulsa"), 900);
  avviso(t(`${chi}: comando inviato`, `${chi}: command sent`));
  return true;
}

/* Una luce, una presa, una scena: un tocco e basta. */
function premiIlTasto(r, bottone) {
  const servizio = servizioDelRiquadro(r);
  if (!servizio) {
    avviso(t("Scegli cosa comanda nel Config", "Pick what it controls in the Config"), "male");
    return;
  }
  manda(servizio, nomeDelRiquadro(r), bottone);
}

function apriIlCancello(r, bottone, { confermato = false } = {}) {
  const servizio = servizioPerAprire(r.entita);
  if (!servizio) {
    avviso(t("Scegli cosa apre nel Config", "Pick what it opens in the Config"), "male");
    return;
  }
  /* La conferma e' una finestra della pagina (`confermaFinestra`). */
  if (r.conferma && !confermato) return apriFinestra({ tipo: "conferma", id: r.id });
  try {
    chiamaServizio({
      domain: servizio.domain,
      service: servizio.service,
      data: { entity_id: r.entita },
    });
  } catch (_errore) {
    avviso(t("⚠️ Non connesso", "⚠️ Not connected"), "male");
    return;
  }
  vibra([40, 30, 40]);
  bottone?.classList.add("oc-pulsa");
  root.setTimeout?.(() => bottone?.classList.remove("oc-pulsa"), 1200);
  avviso(t(`${nomeDelRiquadro(r)}: comando inviato`, `${nomeDelRiquadro(r)}: command sent`));
}

/* I cerchi del flusso sono div con role="button": da tastiera Invio e Spazio
 * li aprono come un clic. Gli altri comandi sono gia' veri <button>. */
function alTasto(evento) {
  if (evento.key !== "Enter" && evento.key !== " ") return;
  const el = evento.target?.closest?.('[data-oc="storico-energia"]');
  if (!el) return;
  evento.preventDefault();
  alClic(evento);
}

function alClic(evento) {
  const el = evento.target?.closest?.("[data-oc]");
  if (!el) return;
  const cosa = el.dataset.oc;
  const occhio = occhioDiQui();
  if (cosa === "velo") {
    if (evento.target === el) chiudi();
    return;
  }
  if (cosa === "chiudi") return chiudi();
  /* Il ☰: come sulla plancia a muro, apre la barra laterale di Home
   * Assistant, o il menu dell'app GdAHome quando la plancia sta li'. */
  if (cosa === "menu") {
    apriIlMenu({ idTela: ID, tasto: '[data-oc="menu"]', rimisura: () => {} });
    return;
  }
  if (cosa === "config") {
    try {
      root.apriConfigEntita?.();
      root.setTimeout?.(() => root.editorSwitch?.("occhio"), 50);
      /* Il Config sta sopra: la pagina si fa da parte finche' e' aperto. */
      ridisegna();
    } catch (_errore) {}
    return;
  }
  if (cosa === "meteo") return apriFinestra({ tipo: "meteo" });
  if (cosa === "giorno") return apriFinestra({ tipo: "meteo", giorno: el.dataset.ocGiorno });
  if (cosa === "giorni") return apriFinestra({ tipo: "meteo" });
  if (cosa === "periodo") {
    state.periodo = el.dataset.ocPeriodo;
    vibra(6);
    return ridisegna();
  }
  /* Un cerchio del flusso: apre lo storico della sua entita', come nella
   * plancia principale. Il modale dello storico e' quello del guscio; lo
   * stile piu' in basso lo fa salire sopra il Colpo d'occhio. */
  if (cosa === "storico-energia") {
    const ent = clean(el.dataset.ocEnt);
    if (!ent) return;
    vibra(8);
    try {
      root.apriStorico?.(evento, ent, clean(el.dataset.ocNome) || ent);
    } catch (_errore) {}
    return;
  }
  if (cosa === "telecamere") return apriFinestra({ tipo: "telecamere" });
  if (cosa === "telecamera")
    return apriFinestra({ tipo: "telecamera", cam: clean(el.dataset.ocCam) });
  /* Il segno della luce che si regola, dentro il riquadro: apre la sua
   * finestra invece di accendere o spegnere. */
  if (cosa === "luce") {
    const r = occhio.riquadri.find((x) => x.id === el.dataset.ocId);
    if (r) apriFinestra({ tipo: "luce", id: r.id });
    return;
  }
  if (cosa === "luce-livello")
    return regolaLaLuce(occhio, { percento: Number(el.dataset.ocLivello) }, el);
  if (cosa === "luce-colore") {
    const rgb = COLORI_DELLA_LUCE[Number(el.dataset.ocColore)];
    if (rgb) regolaLaLuce(occhio, { rgb }, el);
    return;
  }
  if (cosa === "luce-bianco")
    return regolaLaLuce(occhio, { kelvin: Number(el.dataset.ocKelvin) }, el);
  if (cosa === "luce-spegni") {
    const r = riquadroDellaFinestra(occhio);
    const l = r ? regolazioniDellaLuce(r.entita, allStates() || {}) : null;
    return regolaLaLuce(
      occhio,
      l?.acceso ? { spegni: true } : { percento: l?.percento || 100 },
      el,
    );
  }
  if (cosa === "riquadro") {
    const r = occhio.riquadri.find((x) => x.id === el.dataset.ocId);
    if (!r) return;
    if (r.tipo === "apri") return apriIlCancello(r, el);
    if (r.tipo === "luce" || r.tipo === "presa" || r.tipo === "scena") return premiIlTasto(r, el);
    if (r.tipo === "clima" || r.tipo === "tapparella") {
      if (!r.entita) {
        avviso(t("Scegli cosa comanda nel Config", "Pick what it controls in the Config"), "male");
        return;
      }
      return apriFinestra({ tipo: r.tipo, id: r.id });
    }
    return apriFinestra({ tipo: r.tipo });
  }
  if (
    cosa === "clima-su" ||
    cosa === "clima-giu" ||
    cosa === "clima-modo" ||
    cosa === "tapparella"
  ) {
    const r = riquadroDellaFinestra(occhio);
    if (!r) return;
    const servizio =
      cosa === "tapparella"
        ? servizioDellaTapparella(r.entita, clean(el.dataset.ocGesto))
        : cosa === "clima-modo"
          ? servizioDelModoDelClima(r.entita, clean(el.dataset.ocModoClima))
          : servizioDelClima(r.entita, allStates(), cosa === "clima-su" ? 1 : -1);
    if (!servizio) return;
    return manda(servizio, nomeDelRiquadro(r), el);
  }
  if (cosa === "conferma-si") {
    const r = riquadroDellaFinestra(occhio);
    state.finestra = null;
    ridisegna();
    if (!r) return;
    const tasto = [...(doc.getElementById(ID)?.querySelectorAll(".oc-riquadro") || [])].find(
      (x) => x.dataset.ocId === r.id,
    );
    return apriIlCancello(r, tasto || null, { confermato: true });
  }
  if (cosa === "modo") return premiIlModo(occhio, Number(el.dataset.ocModo));
  if (cosa === "antifurto") return apriFinestra({ tipo: "antifurto" });
  if (cosa === "cifra") {
    const f = state.finestra;
    if (f?.tipo !== "codice") return;
    const k = clean(el.dataset.ocCifra);
    if (k === "✓") return premiIlModo(occhio, f.modo, f.scritto || "");
    f.errore = false;
    f.scritto = k === "⌫" ? (f.scritto || "").slice(0, -1) : `${f.scritto || ""}${k}`.slice(0, 8);
    vibra(6);
    return ridisegna();
  }
  if (cosa === "centrale") {
    const servizio = clean(el.dataset.ocServizio);
    const id = occhio.antifurto.centrale;
    if (!id || !servizio) return;
    vibra(15);
    /* Con un codice si passa dal tastierino della plancia, che lo chiede e
     * lo manda insieme; senza, il comando parte subito. */
    if (alarmCodeNeeded(allStates()?.[id], servizio)) {
      const tastierino = lexicalGlobal("promptPinAndSet");
      if (typeof tastierino === "function") return tastierino(servizio);
    }
    chiamaServizio({ domain: "alarm_control_panel", service: servizio, data: { entity_id: id } });
  }
}

/* ── il foglio ────────────────────────────────────────────────────────── */

function installaLoStile() {
  const P = `#${ID}`;
  installStyle(
    "dm-occhio-style",
    `
    html.dm-occhio-acceso:not(:has(#editor-modal)),html.dm-occhio-acceso:not(:has(#editor-modal)) body{overflow:hidden!important}
    html:has(#editor-modal) #${ID}{display:none!important}
    html.dm-occhio-acceso #custom-keypad{z-index:2147483600!important}
    /* Lo storico di un cerchio usa il modale del guscio, che di suo sta molto
       piu' in basso del Colpo d'occhio: qui lo fa salire sopra la tela, come
       il tastierino. */
    html.dm-occhio-acceso #history-modal{z-index:2147483600!important}
    /* «Se clicco a schermo intero su iPhone non si vede.» Su iPhone lo
     * schermo intero e' finto: il guscio stacca il riquadro del video dalla
     * finestra, lo appende al \`body\` e lo fa fisso, grande quanto il vetro.
     * Ma il suo piano e' sotto quello di questa pagina, che copre tutto: il
     * video finiva dietro, e nella finestra restava solo il tasto. Qui sale
     * sopra la pagina (e sotto il tastierino, che se serve deve vedersi). */
    html.dm-occhio-acceso body>#video-iframe-container{z-index:2147483500!important}
    /* «Se clicco a schermo intero su iPhone non si vede.» Su iPhone lo
     * schermo intero e' finto: il guscio stacca il riquadro del video dalla
     * finestra, lo appende al \`body\` e lo fa fisso, grande quanto il vetro.
     * Ma il suo piano e' sotto quello di questa pagina, che copre tutto: il
     * video finiva dietro, e nella finestra restava solo il tasto. Qui sale
     * sopra la pagina (e sotto il tastierino, che se serve deve vedersi). */
    html.dm-occhio-acceso body>#video-iframe-container{z-index:2147483500!important}
    /* Il colpo d'occhio e' una pagina sola: non c'e' dove andare, quindi la
     * barra in basso, la sua maniglia e il tasto che galleggia non si
     * disegnano, mai. Lo schermo e' tutto suo. */
    html.dm-occhio-acceso nav.tabs.bottom-nav-bar,html.dm-occhio-acceso .bottom-nav-handle,html.dm-occhio-acceso #bottomNavHandle,
    html.dm-occhio-acceso #dm-assist-tasto{display:none!important}
    ${P}{--oc-bg:#eef2f7;--oc-card:#fff;--oc-bordo:#e2e8f0;--oc-testo:#0a0e17;--oc-fioco:#64748b;--oc-morbido:#f8fafc;
      --oc-ombra:0 1px 2px rgba(15,23,42,.04),0 4px 12px rgba(15,23,42,.06);--oc-ombra-su:0 6px 20px rgba(15,23,42,.10);
      position:fixed;inset:0;z-index:2147483000;overflow-y:auto;-webkit-overflow-scrolling:touch;
      background:radial-gradient(1100px 420px at 50% -120px,color-mix(in srgb,#38bdf8 9%,var(--oc-bg)) 0%,var(--oc-bg) 70%) var(--oc-bg);color:var(--oc-testo);font-family:'Inter',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
    ${P}[data-tema="dark"]{--oc-bg:#0b1120;--oc-card:#111827;--oc-bordo:#1f2a44;--oc-testo:#e5e7eb;--oc-fioco:#94a3b8;--oc-morbido:#0f172a;
      --oc-ombra:0 1px 2px rgba(0,0,0,.3),0 6px 16px rgba(0,0,0,.35);--oc-ombra-su:0 10px 28px rgba(0,0,0,.45)}
    ${P} *{box-sizing:border-box}
    ${P} svg{display:block}
    ${P} .oc-pagina{max-width:1400px;margin:0 auto;padding:16px 16px 100px}
    ${P} button{font:inherit;color:inherit}

    ${P} .oc-testa{display:flex;align-items:center;gap:18px;margin-bottom:20px;padding:22px 26px;border-radius:28px;
      background:var(--oc-card);border:1px solid var(--oc-bordo);box-shadow:var(--oc-ombra)}
    ${P} .oc-testa-ic{display:grid;place-items:center;flex:0 0 auto;width:60px;height:60px;border-radius:20px;
      background:linear-gradient(135deg,#f59e0b,#ea580c);box-shadow:0 10px 24px rgba(245,158,11,.35)}
    ${P} .oc-testa-ic svg{width:34px;height:34px}
    ${P} .oc-testa-testo{flex:1;min-width:0}
    ${P} .oc-testa-testo h1{margin:0;font-family:'Oswald',system-ui,sans-serif;font-size:26px;font-weight:700;letter-spacing:1.2px;
      text-transform:uppercase;line-height:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    ${P} .oc-testa-testo p{margin:4px 0 0;font-size:11px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:var(--oc-fioco)}
    ${P} .oc-testa-stato{display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex:0 0 auto}
    ${P} .oc-pill{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;font-size:11px;font-weight:800;
      letter-spacing:.8px;text-transform:uppercase;color:#065f46;background:#d1fae5}
    ${P} .oc-pill i{width:8px;height:8px;border-radius:50%;background:#10b981;animation:oc-batte 2s ease-in-out infinite}
    ${P} .oc-pill[data-su="false"]{color:#991b1b;background:#fee2e2}
    ${P} .oc-pill[data-su="false"] i{background:#dc2626;animation:none}
    @keyframes oc-batte{0%,100%{box-shadow:0 0 0 0 rgba(16,185,129,.5)}50%{box-shadow:0 0 0 6px rgba(16,185,129,0)}}
    ${P} .oc-ora{padding:6px 10px;border-radius:999px;font-family:'Oswald',system-ui,sans-serif;font-size:11px;font-weight:700;letter-spacing:1px;
      background:var(--oc-morbido);border:1px solid var(--oc-bordo)}
    ${P} .oc-menu{display:flex;flex-direction:column;justify-content:center;gap:5px;flex:0 0 auto;width:52px;height:52px;padding:0 14px;
      border-radius:16px;border:1px solid var(--oc-bordo);background:var(--oc-morbido);cursor:pointer;box-shadow:var(--oc-ombra)}
    ${P} .oc-menu span{display:block;height:3px;border-radius:3px;background:var(--oc-testo)}
    /* Col menu aperto la pagina scende sotto il cassetto (o si scosta, con
     * la barra di Home Assistant larga): lo fa \`apriIlMenu\`. */
    ${P}[data-mu-sotto-il-menu]{z-index:4!important}
    ${P}[data-mu-accanto-al-menu]{right:0}
    ${P} .oc-config{display:grid;place-items:center;flex:0 0 auto;width:42px;height:42px;border-radius:14px;border:1px solid var(--oc-bordo);
      background:var(--oc-morbido);cursor:pointer}
    ${P} .oc-config svg{width:22px;height:22px}

    /* Il meteo: la card prende il colore del cielo che c'e' (\`data-cielo\`),
     * e sopra le scritte sono chiare. La forma resta quella della card della
     * plancia principale: il segno e i gradi, le misure in pastiglie, sotto
     * un filo i quattro giorni che vengono. */
    ${P} .oc-meteo{--c1:#1e90e6;--c2:#1d4ed8;position:relative;overflow:hidden;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);
      align-items:center;gap:14px 20px;width:100%;margin-bottom:20px;padding:22px 24px 18px;border:0;border-radius:26px;cursor:pointer;text-align:left;
      color:#fff;background:linear-gradient(135deg,var(--c1),var(--c2));box-shadow:0 14px 34px color-mix(in srgb,var(--c2) 34%,transparent);
      text-shadow:0 1px 2px rgba(15,23,42,.18);transition:transform .18s cubic-bezier(.16,1,.3,1),box-shadow .2s ease}
    ${P} .oc-meteo::before{content:"";position:absolute;right:-70px;top:-110px;width:300px;height:300px;border-radius:50%;pointer-events:none;
      background:radial-gradient(circle,rgba(255,255,255,.30),rgba(255,255,255,0) 66%)}
    ${P} .oc-meteo>*{position:relative}
    ${P} .oc-meteo[data-cielo="nuvole-sole"]{--c1:#4b8fe0;--c2:#3b5fc4}
    ${P} .oc-meteo[data-cielo="nuvole"]{--c1:#6c7f9b;--c2:#465670}
    ${P} .oc-meteo[data-cielo="nebbia"]{--c1:#7a889e;--c2:#525f75}
    ${P} .oc-meteo[data-cielo="pioggia"]{--c1:#4f7399;--c2:#2f4664}
    ${P} .oc-meteo[data-cielo="temporale"]{--c1:#4a5480;--c2:#252b49}
    ${P} .oc-meteo[data-cielo="neve"]{--c1:#4a8ccc;--c2:#345fae}
    ${P} .oc-meteo[data-cielo="notte"]{--c1:#27336b;--c2:#0f172a}
    ${P} .oc-meteo[data-cielo="notte"]::before{background:radial-gradient(circle,rgba(199,210,254,.22),rgba(199,210,254,0) 66%)}
    ${P} .oc-meteo:hover{transform:translateY(-4px);box-shadow:0 20px 44px color-mix(in srgb,var(--c2) 42%,transparent)}
    ${P} .oc-meteo-capo{display:flex;align-items:center;gap:16px;min-width:0}
    ${P} .oc-meteo-segno{font-size:58px;line-height:1;flex:0 0 auto;filter:drop-shadow(0 6px 14px rgba(15,23,42,.22))}
    ${P} .oc-meteo-gradi{display:grid;gap:3px;min-width:0}
    ${P} .oc-meteo-gradi>b{font-size:48px;font-weight:900;letter-spacing:-2px;line-height:1;font-variant-numeric:tabular-nums}
    ${P} .oc-meteo-gradi small{font-size:12px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:rgba(255,255,255,.9);
      overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    ${P} .oc-meteo-gradi em{font-style:normal;font-size:12px;font-weight:800;color:rgba(255,255,255,.82);font-variant-numeric:tabular-nums}
    ${P} .oc-meteo-gradi em b{color:#fff}
    ${P} .oc-meteo-misure{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
    ${P} .oc-meteo-misure>span{display:flex;align-items:center;gap:7px;padding:9px 13px;border-radius:14px;background:rgba(255,255,255,.16);
      border:1px solid rgba(255,255,255,.22);font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${P} .oc-meteo-misure i{font-style:normal;color:rgba(255,255,255,.82)}
    ${P} .oc-meteo-misure b{font-weight:900;font-variant-numeric:tabular-nums}
    ${P} .oc-meteo-giorni{grid-column:1/-1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;
      border-top:1px solid rgba(255,255,255,.22);padding-top:14px}
    ${P} .oc-meteo-giorno{display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px 4px;border-radius:15px;background:rgba(255,255,255,.14)}
    ${P} .oc-meteo-giorno>i{font-style:normal;font-size:10px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:rgba(255,255,255,.85)}
    ${P} .oc-meteo-giorno>span{font-size:22px;line-height:1}
    ${P} .oc-meteo-giorno>b{font-size:12.5px;font-weight:800;font-variant-numeric:tabular-nums}
    ${P} .oc-meteo-giorno>b i{font-style:normal;color:rgba(255,255,255,.72)}

    ${P} .oc-titolo{margin:18px 4px 14px;font-size:13px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:var(--oc-fioco)}
    ${P} .oc-riquadri{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
    @media(min-width:1000px){${P} .oc-riquadri{grid-template-columns:repeat(4,minmax(0,1fr))}}
    /* Sei tasti — tre, cinque, nove — in righe da tre: su un pannello da
     * sette o otto pollici due righe piene, non quattro e due. */
    @media(min-width:600px){${P} .oc-riquadri[data-colonne="3"]{grid-template-columns:repeat(3,minmax(0,1fr))}}
    ${P} .oc-testa-stanza{font-size:32px;line-height:1}
    ${P} .oc-testa-testo p[data-oc-riga-stanza="true"]{font-size:15px;letter-spacing:.6px;color:var(--oc-testo);font-variant-numeric:tabular-nums}
    /* Una luce spenta resta grigia; accesa, il disegno prende il colore. */
    ${P} .oc-riquadro:is([data-tipo="luce"],[data-tipo="presa"],[data-tipo="clima"])[data-acceso="false"] .oc-riquadro-ic{
      background:var(--oc-morbido);box-shadow:none;border:1px solid var(--oc-bordo)}
    ${P} .oc-riquadro:is([data-tipo="luce"],[data-tipo="presa"],[data-tipo="clima"])[data-acceso="false"] .oc-riquadro-ic svg{opacity:.55;filter:grayscale(1)}
    ${P} .oc-riquadro:is([data-tipo="luce"],[data-tipo="presa"])[data-acceso="true"]{
      background:linear-gradient(160deg,color-mix(in srgb,var(--oc) 14%,var(--oc-card)) 0%,var(--oc-card) 70%)}
    ${P} .oc-riquadro{--oc:#f59e0b;position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;
      min-height:140px;padding:28px 20px;border-radius:24px;cursor:pointer;text-align:center;background:var(--oc-card);
      border:1px solid var(--oc-bordo);box-shadow:var(--oc-ombra);transition:transform .3s cubic-bezier(.165,.84,.44,1),box-shadow .3s,border-color .3s}
    ${P} .oc-riquadro::before{content:"";position:absolute;inset:0;pointer-events:none;
      background:radial-gradient(circle at 50% 0%,color-mix(in srgb,var(--oc) 12%,transparent) 0%,transparent 70%)}
    ${P} .oc-riquadro:hover{transform:translateY(-4px);box-shadow:var(--oc-ombra-su);border-color:color-mix(in srgb,var(--oc) 40%,transparent)}
    ${P} .oc-riquadro:active{transform:translateY(-2px) scale(.98)}
    ${P} .oc-riquadro[data-acceso="true"]{border-color:var(--oc);box-shadow:0 12px 32px color-mix(in srgb,var(--oc) 25%,transparent)}
    ${P} .oc-riquadro-ic{position:relative;display:grid;place-items:center;width:64px;height:64px;margin-bottom:12px;border-radius:20px;
      background:linear-gradient(135deg,var(--oc),color-mix(in srgb,var(--oc) 70%,transparent));box-shadow:0 8px 20px color-mix(in srgb,var(--oc) 35%,transparent)}
    ${P} .oc-riquadro-ic svg{width:36px;height:36px}
    ${P} .oc-riquadro-testo{position:relative;display:flex;flex-direction:column;align-items:center;min-width:0;max-width:100%}
    ${P} .oc-riquadro strong{position:relative;max-width:100%;font-family:'Oswald',system-ui,sans-serif;font-size:18px;font-weight:700;letter-spacing:1.2px;
      text-transform:uppercase;line-height:1.05;overflow-wrap:anywhere}
    /* Lo stato in una pastiglia del colore del riquadro: si legge da lontano. */
    ${P} .oc-riquadro small{position:relative;max-width:100%;margin-top:8px;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.6px;
      text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
      color:color-mix(in srgb,var(--oc) 46%,var(--oc-testo));background:color-mix(in srgb,var(--oc) 11%,var(--oc-morbido))}
    ${P} .oc-riquadro[data-acceso="true"] small{color:#fff;background:var(--oc)}
    ${P} .oc-riquadro-vivi{display:none}
    ${P} .oc-pulsa{animation:oc-pulsa 1.2s ease-out}
    @keyframes oc-pulsa{0%{box-shadow:var(--oc-ombra),0 0 0 0 color-mix(in srgb,var(--oc) 50%,transparent);transform:scale(1)}
      30%{box-shadow:var(--oc-ombra),0 0 0 16px transparent;transform:scale(1.04)}100%{transform:scale(1)}}
    ${P} .oc-vuoto{margin:0;padding:28px 12px;text-align:center;font-size:13px;font-weight:800;color:var(--oc-fioco)}

    ${P} .oc-velo{position:fixed;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;
      padding:var(--oc-velo-su) 20px var(--oc-velo-giu);
      background:rgba(15,23,42,.65);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);animation:oc-entra .35s cubic-bezier(.4,0,.2,1)}
    @keyframes oc-entra{from{opacity:0}to{opacity:1}}
    ${P} .oc-finestra{display:flex;flex-direction:column;width:100%;max-width:520px;max-height:min(86vh,calc(var(--oc-vh) - var(--oc-velo-su) - var(--oc-velo-giu)));overflow:hidden;border-radius:28px;
      background:var(--oc-card);box-shadow:0 30px 80px rgba(0,0,0,.4);animation:oc-sale .45s cubic-bezier(.16,1,.3,1)}
    ${P} .oc-finestra.oc-larga{max-width:900px}
    @keyframes oc-sale{0%{transform:translateY(24px) scale(.94);opacity:0}60%{opacity:1}100%{transform:none;opacity:1}}
    ${P} .oc-finestra-testa{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 24px;border-bottom:1px solid var(--oc-bordo)}
    ${P} .oc-finestra-testa h3{display:flex;align-items:center;gap:8px;min-width:0;margin:0;font-family:'Oswald',system-ui,sans-serif;font-size:19px;font-weight:700;
      letter-spacing:.8px;text-transform:uppercase}
    ${P} .oc-finestra-testa h3 svg{width:24px;height:24px}
    ${P} .oc-chiudi,${P} .oc-indietro{display:grid;place-items:center;flex:0 0 auto;width:36px;height:36px;border:0;border-radius:50%;cursor:pointer;
      font-size:14px;font-weight:800;color:var(--oc-fioco);background:var(--oc-morbido);transition:transform .3s}
    /* «Ingrandisci il simbolo x con scritta chiudi nei popup.» La ✕ era un
     * tondino di 36 punti con un segno di 14, in un angolo: sul telefono si
     * cercava e si mancava. Adesso e' un tasto alto 44, con la ✕ grande e la
     * parola accanto. La testata stringe i suoi margini di quanto il tasto e'
     * cresciuto, e resta alta com'era: il video sotto non perde niente. */
    ${P} .oc-chiudi{display:inline-flex;align-items:center;gap:8px;width:auto;height:44px;padding:0 16px 0 14px;border-radius:999px;
      font-size:15px;font-weight:700;letter-spacing:.2px;white-space:nowrap;color:var(--oc-testo);border:1px solid var(--oc-bordo);transition:background .2s}
    ${P} .oc-chiudi span{font-size:20px;font-weight:800;line-height:1;transition:transform .3s}
    ${P} .oc-chiudi:hover span{transform:rotate(90deg)}
    ${P} .oc-finestra-corpo{padding:16px 20px 20px;overflow-y:auto}

    ${P} .oc-giorni,${P} .oc-ore{display:grid;gap:8px;margin:0;padding:0;list-style:none}
    ${P} .oc-giorni button{display:flex;align-items:center;gap:16px;width:100%;padding:14px 18px;border-radius:16px;cursor:pointer;text-align:left;
      background:var(--oc-morbido);border:1px solid var(--oc-bordo);transition:transform .25s,background .25s}
    ${P} .oc-giorni button:hover{transform:translateX(4px);background:var(--oc-card)}
    ${P} .oc-g-segno{font-size:28px}
    ${P} .oc-g-nome{flex:1;font-size:12px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:var(--oc-fioco)}
    ${P} .oc-g-temp{font-family:'Oswald',system-ui,sans-serif;font-size:20px;font-weight:700}
    ${P} .oc-g-temp i{font-style:normal;color:#0ea5e9;margin-right:12px}
    ${P} .oc-g-temp b{color:#e11d48}
    ${P} .oc-ore li{display:grid;grid-template-columns:30px 60px 1fr auto;align-items:center;gap:12px;padding:10px 16px;border-radius:12px;
      background:var(--oc-morbido);border:1px solid var(--oc-bordo)}
    ${P} .oc-ore span{font-size:22px}
    ${P} .oc-ore b{font-size:13px;font-weight:800}
    ${P} .oc-ore strong{font-family:'Oswald',system-ui,sans-serif;font-size:18px;color:#e11d48}
    ${P} .oc-ore small{font-size:11px;font-weight:700;color:#0ea5e9}

    /* Le linguette dei periodi: una riga sola, anche sul telefono. */
    ${P} .oc-linguette-flusso{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:4px;max-width:520px;margin:0 auto 14px;padding:4px;
      border-radius:999px;background:var(--oc-morbido);border:1px solid var(--oc-bordo)}
    ${P} .oc-linguette-flusso button{min-width:0;padding:10px 8px;border:0;border-radius:999px;cursor:pointer;font-size:12.5px;font-weight:800;
      letter-spacing:.6px;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--oc-fioco);background:transparent;
      transition:background .25s,color .25s,box-shadow .25s}
    ${P} .oc-linguette-flusso button i{font-style:normal}
    ${P} .oc-linguette-flusso button[aria-pressed="true"]{color:var(--oc-testo);background:var(--oc-card);box-shadow:0 2px 8px rgba(15,23,42,.14)}
    /* Il flusso, uguale a quello della plancia principale.
     *
     * «Graficamente non e' uguale alla plancia principale, deve essere
     * uguale.» Le stesse misure, prese sulla plancia: la carta bianca col
     * bordo sottile; i cerchi di carta con l'anello intorno che si riempie
     * quanto pesa il numero, e l'alone del loro colore quando ci passa
     * energia; il nome piccolo in maiuscolo, il disegno, il numero in Oswald
     * con l'unita' della stessa misura; le linee solo dove passa energia, col
     * binario tenue e la scia che corre. Il Solare in alto, la Rete e la
     * Batteria ai lati, la Casa sotto al centro, sulle stesse strade. */
    ${P} .oc-palco{position:relative;width:100%;height:380px;margin:0 auto;border-radius:16px;overflow:hidden;
      background:var(--oc-card);border:1px solid var(--oc-bordo);box-shadow:0 1px 2px rgba(15,23,42,.05)}
    ${P} .oc-strade{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
    ${P} .oc-strade[data-per="stretto"]{display:none}
    ${P} .oc-binario{fill:none;stroke:var(--c);stroke-opacity:.2;stroke-width:3px;stroke-linecap:round}
    ${P} .oc-linea{fill:none;stroke:var(--c);stroke-width:4.5px;stroke-linecap:round;stroke-dasharray:14 86;
      filter:drop-shadow(0 0 5px var(--c));animation:oc-scorre 1.6s linear infinite}
    ${P} .oc-binario[data-acceso="false"],${P} .oc-linea[data-acceso="false"]{display:none}
    @keyframes oc-scorre{from{stroke-dashoffset:0}to{stroke-dashoffset:-100}}
    ${P} .oc-n{--n:#64748b;--arco:0;position:absolute;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;
      width:140px;height:140px;padding:5px;transform:translate(-50%,-50%);border-radius:50%;text-align:center;
      background:var(--oc-card);border:1px solid var(--oc-bordo);box-shadow:0 4px 14px rgba(15,23,42,.08);
      transition:transform .3s ease,box-shadow .3s ease}
    ${P} .oc-n::before{content:"";position:absolute;inset:-7px;z-index:-1;border-radius:50%;pointer-events:none;
      background:conic-gradient(var(--n) calc(var(--arco) * 1%),color-mix(in srgb,var(--n) 16%,transparent) 0);
      -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4.5px));
      mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4.5px));transition:background .4s ease}
    ${P} .oc-n[data-attivo="true"]{transform:translate(-50%,-50%) scale(1.07);
      box-shadow:0 4px 14px rgba(15,23,42,.08),0 0 22px color-mix(in srgb,var(--n) 30%,transparent)}
    ${P} .oc-n[data-nodo="solare"]{left:50%;top:86px}
    ${P} .oc-n[data-nodo="rete"]{left:25%;top:185px}
    ${P} .oc-n[data-nodo="batteria"]{left:75%;top:185px}
    ${P} .oc-n[data-nodo="casa"]{left:50%;top:279px;width:145px;height:145px}
    /* Un cerchio che apre lo storico: la mano del mouse e l'anello col tasto di
       tabulazione, come i carichi della plancia principale. */
    ${P} .oc-n-storico{cursor:pointer}
    ${P} .oc-n-storico:focus-visible{outline:2px solid var(--primary-color,#0ea5e9);outline-offset:3px}
    /* (Il maiuscolo e la spaziatura col punto esclamativo: il nuovo aspetto li
     * toglie a tutto quello che non e' il flusso della plancia, e questo lo e'.) */
    ${P} .oc-n-nome{width:90%;font-size:9.5px;font-weight:800;letter-spacing:-.2px!important;line-height:1.1;text-transform:uppercase!important;white-space:nowrap;
      overflow:hidden;text-overflow:ellipsis;color:var(--oc-fioco)}
    ${P} .oc-n-ic{margin:1px 0;font-size:21px;line-height:1.25}
    ${P} .oc-n-val{margin-top:2px;font-family:'DM Oswald','Oswald',sans-serif;font-size:17px;font-weight:700;line-height:1.1;color:var(--oc-testo);
      white-space:nowrap;font-variant-numeric:tabular-nums}
    ${P} .oc-palco:not([data-periodo="adesso"]) .oc-n-val{font-size:16px;letter-spacing:-.5px!important}
    ${P} .oc-palco:not([data-periodo="adesso"]) .oc-n-val[data-lungo="true"]{font-size:15px}
    ${P} .oc-palco .oc-n .oc-n-val.oc-n-doppio{display:flex;flex-direction:column;align-items:center;margin-top:1px;font-family:'Inter',system-ui,sans-serif;font-size:11.5px;
      font-weight:800;line-height:1.15;letter-spacing:-.5px!important}
    ${P} .oc-n-doppio b{font-weight:800}
    ${P} .oc-n-doppio b[data-verso="costa"]{color:#e11d48}
    ${P} .oc-n-doppio b[data-verso="rende"]{color:#10b981}
    /* Quanto e' carica la batteria: piccolo, sotto i suoi watt. */
    ${P} .oc-n-soc{font-size:10px;font-weight:800;line-height:1.15;letter-spacing:-.5px!important;color:var(--oc-fioco);font-variant-numeric:tabular-nums}
    /* Sullo schermo stretto, come nella plancia: i cerchi piu' piccoli, Rete e
     * Batteria piu' in alto e piu' ai lati, la Casa piu' giu', le strade loro. */
    @media(max-width:768px){
      ${P} .oc-strade[data-per="largo"]{display:none}
      ${P} .oc-strade[data-per="stretto"]{display:block}
      ${P} .oc-n{width:82px;height:82px;padding:3px}
      ${P} .oc-n[data-nodo="solare"]{top:72px}
      ${P} .oc-n[data-nodo="rete"]{left:20%;top:166px}
      ${P} .oc-n[data-nodo="batteria"]{left:80%;top:166px}
      ${P} .oc-n[data-nodo="casa"]{top:295px;width:96px;height:96px}
      ${P} .oc-n-nome{font-size:8px}
      ${P} .oc-n-ic{font-size:18px}
      ${P} .oc-n-val{font-size:13px}
      ${P} .oc-palco:not([data-periodo="adesso"]) .oc-n-val{font-size:11px}
      ${P} .oc-palco:not([data-periodo="adesso"]) .oc-n-val[data-lungo="true"]{font-size:10.5px}
      ${P} .oc-palco .oc-n .oc-n-val.oc-n-doppio{font-size:10px;line-height:1.1}
      ${P} .oc-n-soc{font-size:9px}
    }
    /* La conferma prima di aprire. */
    ${P} .oc-conferma{--oc:#10b981;display:flex;flex-direction:column;align-items:center;gap:16px;padding:10px 4px 4px;text-align:center}
    ${P} .oc-conferma-ic{display:grid;place-items:center;width:84px;height:84px;border-radius:28px;
      background:linear-gradient(135deg,var(--oc),color-mix(in srgb,var(--oc) 70%,transparent));box-shadow:0 12px 28px color-mix(in srgb,var(--oc) 35%,transparent)}
    ${P} .oc-conferma-ic svg{width:46px;height:46px}
    ${P} .oc-conferma p{margin:0;font-family:'Oswald',system-ui,sans-serif;font-size:24px;font-weight:700;letter-spacing:.6px;line-height:1.2;overflow-wrap:anywhere}
    ${P} .oc-conferma-tasti{display:grid;grid-template-columns:1fr 1fr;gap:12px;width:100%;margin-top:6px}
    ${P} .oc-conferma-tasti button{min-height:64px;padding:0 14px;border-radius:20px;cursor:pointer;font-family:'Oswald',system-ui,sans-serif;font-size:20px;
      font-weight:700;letter-spacing:1.2px;text-transform:uppercase;transition:transform .15s ease}
    ${P} .oc-conferma-tasti button:active{transform:scale(.97)}
    ${P} .oc-conferma-no{color:var(--oc-testo);background:var(--oc-morbido);border:2px solid var(--oc-bordo)}
    ${P} .oc-conferma-si{color:#fff;border:2px solid transparent;background:linear-gradient(135deg,var(--oc),color-mix(in srgb,var(--oc) 72%,#000));
      box-shadow:0 10px 24px color-mix(in srgb,var(--oc) 38%,transparent)}
    ${P} .oc-cctv{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;padding:12px 16px;border-radius:16px;
      background:var(--oc-morbido);border:1px solid var(--oc-bordo)}
    ${P} .oc-cctv strong{font-family:'Oswald',system-ui,sans-serif;font-size:16px;letter-spacing:.8px;text-transform:uppercase}
    ${P} .oc-cam-griglia{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:14px}
    ${P} .oc-cam{position:relative;overflow:hidden;padding:0;padding-top:56.25%;border-radius:20px;cursor:pointer;background:#0f172a;
      border:1px solid var(--oc-bordo);box-shadow:var(--oc-ombra);transition:transform .3s,border-color .3s}
    ${P} .oc-cam:hover{transform:translateY(-3px) scale(1.01);border-color:#06b6d4}
    /* Come nella plancia principale: l'immagine si vede solo quando ha un
     * fotogramma vero, mai un'icona rotta o un lampo nero fra uno e l'altro. */
    ${P} .oc-cam img{position:absolute;inset:0;z-index:1;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .25s ease}
    ${P} .oc-cam img[data-dm-camera-state="ready"],${P} .oc-cam img[data-dm-camera-frame]{opacity:1}
    /* Il video dal vivo lo mette il motore della plancia accanto alla foto:
     * senza questo stava sotto di lei con la sua misura vera, allungava il
     * riquadro in una striscia alta e allargava la finestra mentre la si
     * guardava. Sta sopra la foto, nella stessa cornice 16:9. */
    ${P} .oc-cam>video.dm-cam-video{position:absolute;inset:0;z-index:1;width:100%;height:100%;object-fit:cover;opacity:0;
      pointer-events:none;background:#0b1220;transition:opacity .35s ease}
    ${P} .oc-cam[data-dm-video="on"]>video.dm-cam-video{opacity:1}
    ${P} .oc-cam-attesa{position:absolute;inset:0;display:grid;place-items:center;padding:0 16px;font-size:12px;font-weight:700;letter-spacing:.4px;
      color:rgba(226,232,240,.7);text-align:center}
    ${P} .oc-cam-su,${P} .oc-cam-giu{position:absolute;left:0;right:0;z-index:2;display:flex;justify-content:space-between;align-items:center;
      padding:9px 12px;font-family:ui-monospace,Menlo,monospace;font-size:10.5px;font-weight:800;letter-spacing:.8px;color:#fff}
    ${P} .oc-cam-su{top:0;background:linear-gradient(180deg,rgba(0,0,0,.7),transparent)}
    ${P} .oc-cam-giu{bottom:0;background:linear-gradient(0deg,rgba(0,0,0,.7),transparent)}
    ${P} .oc-cam-su b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    ${P} .oc-cam i{font-style:normal}
    ${P} .oc-cam-su i{color:#ef4444;animation:oc-rec 1.5s ease-in-out infinite}
    ${P} .oc-cam-su i::before{content:"● "}
    ${P} .oc-cam-giu i{color:#06b6d4}
    @keyframes oc-rec{50%{opacity:.5}}
    ${P} .oc-video{min-height:200px}
    /* «Anche il popup video non si adatta perfettamente allo schermo.» La
     * finestra era larga quanto lo schermo e il video, che e' alto nove
     * sedicesimi della larghezza, finiva piu' alto del posto che c'era: il
     * fondo dell'immagine e il tasto «Schermo intero» restavano fuori, da
     * andare a cercare scorrendo. Adesso la larghezza si fa sull'altezza che
     * c'e' davvero — lo schermo meno le fasce del telefono, meno la testata
     * e il tasto — e il video ci sta tutto, grande quanto si puo'. */
    ${P} .oc-finestra.oc-del-video{--oc-alto:calc(var(--oc-vh) - var(--oc-velo-su) - var(--oc-velo-giu));--oc-sotto:200px;max-height:var(--oc-alto);
      max-width:min(1280px,max(240px,calc((var(--oc-alto) - var(--oc-sotto))*16/9 + 28px)))}
    /* Quando il video non parte da solo (l'anteprima a scatti) sotto ci sono
     * due tasti e una riga di spiegazione: i tasti stanno uno accanto
     * all'altro, cosi' il posto in piu' da lasciare e' solo quello della riga. */
    ${P} .oc-finestra.oc-del-video:has(.cam-audio-btn){--oc-sotto:244px}
    ${P} .oc-del-video .cam-popup-body{--oc-g:15px;--oc-t:50px;gap:var(--oc-g)}
    ${P} .oc-del-video .cam-popup-body:has(>.cam-audio-btn)>:is(.cam-fs-btn,.cam-audio-btn){box-sizing:border-box;width:calc(50% - 6px);height:var(--oc-t);
      margin-top:0;padding:0 8px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${P} .oc-del-video .cam-popup-body:has(>.cam-audio-btn)>.cam-fs-btn{align-self:flex-start}
    ${P} .oc-del-video .cam-popup-body:has(>.cam-audio-btn)>.cam-audio-btn{align-self:flex-end;margin-top:calc(0px - var(--oc-t) - var(--oc-g))}
    /* Un telefono sdraiato e' basso: la testata e i margini si stringono, e
     * quello che avanza va al video. */
    @media(max-height:480px){
      ${P} .oc-del-video .oc-finestra-testa{padding:6px 14px}
      ${P} .oc-del-video .oc-chiudi{height:40px;padding:0 14px 0 12px;font-size:14px}
      ${P} .oc-del-video .oc-chiudi span{font-size:18px}
      ${P} .oc-del-video .oc-finestra-corpo{padding:8px 10px 10px}
      ${P} .oc-finestra.oc-del-video{--oc-sotto:158px;max-width:min(1280px,max(240px,calc((var(--oc-alto) - var(--oc-sotto))*16/9 + 20px)))}
      ${P} .oc-finestra.oc-del-video:has(.cam-audio-btn){--oc-sotto:196px}
      ${P} .oc-del-video .cam-popup-body{--oc-g:8px;--oc-t:40px}
      ${P} .oc-del-video .cam-fs-btn{margin-top:0;padding:10px}
      ${P} .oc-del-video .cam-popup-body:has(>.cam-audio-btn)>:is(.cam-fs-btn,.cam-audio-btn){font-size:11px;letter-spacing:.2px;padding:0 4px}
      ${P} .oc-del-video .cam-popup-hint{margin-top:0}
    }
    /* Il posto del video e' alto quanto il video: su un telefono sdraiato
     * duecento punti di minimo erano piu' dello schermo che resta. */
    ${P} .oc-del-video .oc-video{min-height:0}
    ${P} .oc-del-video .oc-video:empty{aspect-ratio:16/9}
    /* E comunque vada — un tasto in piu', una riga che va a capo — a cedere e'
     * la cornice del video, non il fondo della finestra: la cornice si
     * accorcia e l'immagine ci sta dentro intera, coi tasti sempre in vista. */
    ${P} .oc-del-video .oc-finestra-corpo{display:flex;flex-direction:column;min-height:0}
    ${P} .oc-del-video .oc-video,${P} .oc-del-video .cam-popup-body{display:flex;flex-direction:column;flex:0 1 auto;min-height:0}
    ${P} .oc-del-video .cam-popup-body>*{flex:0 0 auto}
    ${P} .oc-del-video .cam-popup-body>.cam-zoom-container:not(:fullscreen){flex:0 1 auto;min-height:110px;padding-top:0!important;aspect-ratio:16/9}

    ${P} .oc-modi{display:flex;flex-direction:column;gap:16px}
    /* Il clima: quanto fa, e quanto si vuole fra un − e un + grandi. */
    ${P} .oc-clima{--oc:#ef4444;display:flex;flex-direction:column;gap:18px}
    ${P} .oc-clima-ora{display:flex;align-items:baseline;gap:12px;padding:14px 18px;border-radius:18px;background:var(--oc-morbido);border:1px solid var(--oc-bordo)}
    ${P} .oc-clima-ora span{font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--oc-fioco)}
    ${P} .oc-clima-ora b{font-size:28px;font-weight:900;font-variant-numeric:tabular-nums}
    ${P} .oc-clima-ora small{margin-left:auto;font-size:14px;font-weight:800;color:var(--oc-fioco)}
    ${P} .oc-clima-voluta{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:16px;padding:22px;border-radius:26px;
      border:3px solid var(--oc);background:linear-gradient(135deg,var(--oc-card) 0%,color-mix(in srgb,var(--oc) 10%,var(--oc-card)) 100%);
      box-shadow:0 12px 32px color-mix(in srgb,var(--oc) 22%,transparent)}
    ${P} .oc-clima-voluta>div{display:flex;flex-direction:column;align-items:center;gap:4px}
    ${P} .oc-clima-voluta>div span,${P} .oc-clima-voluta>div small{font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--oc-fioco)}
    ${P} .oc-clima-voluta>div b{font-family:'Oswald',system-ui,sans-serif;font-size:64px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
    ${P} .oc-clima-passo{width:78px;height:78px;border-radius:50%;border:none;cursor:pointer;font:700 40px/1 'Inter',system-ui,sans-serif;color:#fff;
      background:linear-gradient(135deg,var(--oc),color-mix(in srgb,var(--oc) 70%,#000));box-shadow:0 10px 24px color-mix(in srgb,var(--oc) 40%,transparent)}
    ${P} .oc-clima-passo:active{transform:scale(.94)}
    ${P} .oc-clima-modi{display:flex;flex-wrap:wrap;gap:10px}
    ${P} .oc-clima-modo{flex:1 1 120px;min-height:52px;padding:10px 14px;border-radius:16px;cursor:pointer;font-size:15px;font-weight:800;
      color:var(--oc-testo);background:var(--oc-card);border:2px solid var(--oc-bordo)}
    ${P} .oc-clima-modo[data-acceso="true"]{border-color:var(--oc);background:color-mix(in srgb,var(--oc) 12%,var(--oc-card))}
    /* La luce che si regola: il segno nel riquadro, e la sua finestra. */
    ${P} .oc-riquadro-regola{position:absolute;top:12px;right:12px;z-index:2;display:grid;place-items:center;width:40px;height:40px;border-radius:14px;
      color:var(--oc-testo);background:color-mix(in srgb,var(--oc-card) 82%,transparent);border:1px solid var(--oc-bordo);box-shadow:var(--oc-ombra);cursor:pointer}
    ${P} .oc-riquadro[data-acceso="true"] .oc-riquadro-regola{color:#fff;border-color:transparent;
      background:linear-gradient(135deg,var(--oc),color-mix(in srgb,var(--oc) 70%,#000))}
    ${P} .oc-riquadro[data-regola="true"]::after{display:none}
    ${P} .oc-luce{--oc:#f59e0b;--luce:var(--oc);display:flex;flex-direction:column;gap:16px}
    ${P} .oc-luce-ora{display:flex;align-items:baseline;justify-content:space-between;padding:12px 16px;border-radius:16px;
      background:var(--oc-morbido);border:1px solid var(--oc-bordo)}
    ${P} .oc-luce-ora span,${P} .oc-luce-gruppo>span{font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--oc-fioco)}
    ${P} .oc-luce-ora b{font-size:28px;font-weight:900;font-variant-numeric:tabular-nums}
    ${P} .oc-luce-barra{-webkit-appearance:none;appearance:none;width:100%;height:56px;margin:0;border-radius:18px;cursor:pointer;
      background:linear-gradient(90deg,var(--luce) 0 var(--p,0%),var(--oc-morbido) var(--p,0%) 100%);border:2px solid var(--oc-bordo)}
    ${P} .oc-luce-barra::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:48px;border-radius:12px;background:#fff;
      box-shadow:0 2px 8px rgba(15,23,42,.35)}
    ${P} .oc-luce-barra::-moz-range-thumb{width:26px;height:48px;border:0;border-radius:12px;background:#fff;box-shadow:0 2px 8px rgba(15,23,42,.35)}
    ${P} .oc-luce-livelli,${P} .oc-luce-bianchi{display:flex;gap:10px}
    ${P} :is(.oc-luce-livello,.oc-luce-bianco){flex:1;min-height:52px;border-radius:16px;cursor:pointer;font-size:16px;font-weight:800;
      color:var(--oc-testo);background:var(--oc-card);border:2px solid var(--oc-bordo)}
    ${P} .oc-luce-livello[data-acceso="true"]{border-color:var(--oc);background:color-mix(in srgb,var(--oc) 12%,var(--oc-card))}
    ${P} .oc-luce-bianco[data-k="0"]{background:linear-gradient(135deg,#ffd9a0,#fff1dc);color:#1f2937}
    ${P} .oc-luce-bianco[data-k="1"]{background:linear-gradient(135deg,#fff7ea,#ffffff);color:#1f2937}
    ${P} .oc-luce-bianco[data-k="2"]{background:linear-gradient(135deg,#dbeafe,#f8fbff);color:#1f2937}
    ${P} .oc-luce-gruppo{display:flex;flex-direction:column;gap:10px}
    ${P} .oc-luce-colori{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:10px}
    ${P} :is(.oc-luce-colore,.oc-luce-altro){aspect-ratio:1;min-width:0;border-radius:50%;cursor:pointer;background:var(--c);
      border:3px solid var(--oc-card);box-shadow:0 0 0 2px var(--oc-bordo)}
    ${P} .oc-luce-colore[data-acceso="true"]{box-shadow:0 0 0 3px var(--oc-testo)}
    ${P} .oc-luce-altro{position:relative;overflow:hidden;background:conic-gradient(#ff3b30,#ffd60a,#34c759,#0a84ff,#5e5ce6,#ff37af,#ff3b30)}
    ${P} .oc-luce-altro input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0}
    ${P} .oc-luce-spegni{min-height:56px;border-radius:18px;cursor:pointer;font-family:'Oswald',system-ui,sans-serif;font-size:20px;font-weight:700;
      letter-spacing:1.2px;text-transform:uppercase;color:#fff;border:0;background:linear-gradient(135deg,var(--oc),color-mix(in srgb,var(--oc) 70%,#000))}
    ${P} .oc-luce-spegni[data-acceso="true"]{color:var(--oc-testo);background:var(--oc-card);border:2px solid var(--oc-bordo)}
    @media(max-width:480px){${P} .oc-luce-colori{grid-template-columns:repeat(5,minmax(0,1fr))}}
    /* La tapparella: la finestra disegnata, quanto e' aperta, e i tre tasti. */
    ${P} .oc-tapparella{--oc:#0ea5e9;display:grid;grid-template-columns:150px 1fr;gap:20px;align-items:stretch}
    ${P} .oc-tapparella-finestra{position:relative;min-height:220px;border-radius:18px;overflow:hidden;border:6px solid var(--oc-bordo);
      background:linear-gradient(180deg,#bae6fd,#e0f2fe)}
    ${P} .oc-tapparella-finestra i{position:absolute;left:0;right:0;top:0;transition:height .4s ease;
      background:repeating-linear-gradient(180deg,color-mix(in srgb,var(--oc) 55%,#334155) 0 12px,color-mix(in srgb,var(--oc) 40%,#1e293b) 12px 14px)}
    ${P} .oc-tapparella-lato{display:flex;flex-direction:column;gap:14px}
    ${P} .oc-tapparella-lato p{display:flex;align-items:baseline;justify-content:space-between;margin:0;padding:12px 16px;border-radius:16px;
      background:var(--oc-morbido);border:1px solid var(--oc-bordo)}
    ${P} .oc-tapparella-lato p span{font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--oc-fioco)}
    ${P} .oc-tapparella-lato p b{font-size:26px;font-weight:900;font-variant-numeric:tabular-nums}
    ${P} .oc-tapparella-tasti{display:flex;flex-direction:column;gap:10px;flex:1}
    ${P} .oc-tapparella-tasto{display:flex;align-items:center;gap:14px;flex:1;min-height:56px;padding:0 18px;border-radius:18px;cursor:pointer;
      font-family:'Oswald',system-ui,sans-serif;font-size:20px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;
      color:var(--oc-testo);background:var(--oc-card);border:2px solid var(--oc-bordo);box-shadow:var(--oc-ombra)}
    ${P} .oc-tapparella-tasto span{display:grid;place-items:center;width:36px;height:36px;border-radius:12px;color:#fff;font-size:15px;
      background:linear-gradient(135deg,var(--oc),color-mix(in srgb,var(--oc) 70%,#000))}
    ${P} .oc-tapparella-tasto:active{transform:scale(.97)}
    ${P} .oc-codice{display:flex;flex-direction:column;align-items:center;gap:18px;padding:6px 0}
    ${P} .oc-codice p{margin:0;font-size:15px;font-weight:800;color:var(--oc-fioco)}
    ${P} .oc-codice.sbagliato p{color:#e11d48}
    ${P} .oc-punti{display:flex;gap:12px}
    ${P} .oc-punti i{width:14px;height:14px;border-radius:50%;border:2px solid var(--oc-fioco)}
    ${P} .oc-punti i.si{background:var(--oc-testo);border-color:var(--oc-testo)}
    ${P} .oc-codice.sbagliato .oc-punti i{border-color:#e11d48}
    ${P} .oc-cifre{display:grid;grid-template-columns:repeat(3,72px);gap:12px}
    ${P} .oc-cifra{height:72px;border-radius:50%;border:1px solid var(--oc-bordo);background:var(--oc-card);color:var(--oc-testo);
      font:700 26px/1 'Inter',system-ui,sans-serif;cursor:pointer;box-shadow:var(--oc-ombra)}
    ${P} .oc-cifra:active{transform:scale(.94)}
    ${P} .oc-cifra.ok{background:#10b981;border-color:#10b981;color:#fff}
    ${P} .oc-modo{--oc:#64748b;display:flex;align-items:center;gap:22px;width:100%;min-height:130px;padding:30px 26px;border-radius:26px;cursor:pointer;
      text-align:left;background:var(--oc-card);border:3px solid var(--oc-bordo);box-shadow:var(--oc-ombra);transition:transform .3s,box-shadow .3s}
    ${P} .oc-modo:hover{transform:translateY(-3px);box-shadow:var(--oc-ombra-su)}
    ${P} .oc-modo:active{transform:scale(.98)}
    ${P} .oc-modo-ic{display:grid;place-items:center;flex:0 0 auto;width:76px;height:76px;border-radius:24px;background:var(--oc-morbido)}
    ${P} .oc-modo-ic svg{width:40px;height:40px}
    ${P} .oc-modo strong{flex:1;min-width:0;overflow-wrap:anywhere;text-align:left;font-family:'Oswald',system-ui,sans-serif;font-size:32px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;line-height:1}
    ${P} .oc-modo-stato{display:flex;align-items:center;gap:8px;flex:0 0 auto;padding:14px 22px;border-radius:999px;font-size:14px;font-weight:800;
      letter-spacing:1.5px;text-transform:uppercase;white-space:nowrap;color:#94a3b8;background:var(--oc-morbido);border:2px solid var(--oc-bordo)}
    ${P} .oc-modo-stato::before{content:"";width:10px;height:10px;border-radius:50%;background:#94a3b8}
    ${P} .oc-modo[data-acceso="true"]{border-color:var(--oc);background:linear-gradient(135deg,var(--oc-card) 0%,color-mix(in srgb,var(--oc) 8%,var(--oc-card)) 100%);
      box-shadow:0 12px 32px color-mix(in srgb,var(--oc) 25%,transparent)}
    ${P} .oc-modo[data-acceso="true"] .oc-modo-ic{background:linear-gradient(135deg,var(--oc),color-mix(in srgb,var(--oc) 70%,transparent))}
    /* Il nome del modo acceso: il suo colore, ma schiarito o scurito verso il
     * testo — un blu pieno su un fondo blu notte non si leggeva. */
    ${P} .oc-modo[data-acceso="true"] strong{color:color-mix(in srgb,var(--oc) 45%,var(--oc-testo))}
    ${P} .oc-modo[data-acceso="true"] .oc-modo-stato{color:#fff;background:var(--oc);border-color:var(--oc)}
    ${P} .oc-modo[data-acceso="true"] .oc-modo-stato::before{background:#fff}

    ${P} .oc-avviso{position:fixed;bottom:calc(30px + var(--oc-fondo));left:50%;z-index:3;transform:translateX(-50%) translateY(20px);padding:14px 24px;border-radius:999px;
      font-size:14px;font-weight:800;letter-spacing:.5px;white-space:nowrap;color:#fff;background:#059669;box-shadow:0 12px 32px rgba(0,0,0,.3);
      opacity:0;pointer-events:none;transition:all .4s cubic-bezier(.165,.84,.44,1)}
    ${P} .oc-avviso[data-tipo="male"]{background:#dc2626}
    ${P} .oc-avviso.visto{opacity:1;transform:translateX(-50%) translateY(0)}

    /* Chi non sa misurare sul contenitore, sul telefono: cerchi fissi piu' piccoli. */
    @media(max-width:420px){${P} .oc-linguette-flusso button i{display:none}}
    @media(max-width:768px){
      ${P} .oc-pagina{padding:12px 12px 80px}
      ${P} .oc-testa{padding:16px 18px;border-radius:22px;gap:12px}
      ${P} .oc-testa-ic{width:48px;height:48px;border-radius:16px}
      ${P} .oc-menu{width:44px;height:44px;padding:0 12px;border-radius:14px;gap:4px}
      /* Sul telefono il ☰ prende il posto dell'icona della casa. */
      ${P} .oc-menu + .oc-testa-ic{display:none}
      ${P} .oc-testa-ic svg{width:28px;height:28px}
      ${P} .oc-testa-testo h1{font-size:20px}
      ${P} .oc-testa-testo p{font-size:10px}
      ${P} .oc-testa-testo p[data-oc-riga-stanza="true"]{font-size:13px;letter-spacing:.2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      ${P} .oc-testa-stanza{font-size:26px}
      ${P} .oc-pill{font-size:9px;padding:4px 8px}
      ${P} .oc-ora{font-size:10px;padding:4px 8px}
      ${P} .oc-meteo{grid-template-columns:1fr;padding:14px 14px 12px;gap:10px}
      ${P} .oc-meteo-segno{font-size:40px}
      ${P} .oc-meteo-gradi>b{font-size:32px;letter-spacing:-1.4px}
      ${P} .oc-meteo-gradi small{font-size:10.5px}
      ${P} .oc-meteo-misure{grid-template-columns:repeat(auto-fit,minmax(106px,1fr))}
      ${P} .oc-meteo-misure>span{padding:7px 9px;font-size:11px;gap:5px}
      ${P} .oc-meteo-misure i{display:none}
      ${P} .oc-meteo-giorno>span{font-size:19px}
      ${P} .oc-riquadro{padding:22px 12px;border-radius:20px;min-height:120px}
      ${P} .oc-riquadro-ic{width:52px;height:52px;border-radius:16px;margin-bottom:10px}
      ${P} .oc-riquadro-ic svg{width:30px;height:30px}
      ${P} .oc-riquadro strong{font-size:14px;letter-spacing:1px}
      ${P} .oc-riquadro small{font-size:9.5px;margin-top:6px;padding:3px 8px}
      ${P} .oc-finestra{max-width:96vw;border-radius:22px}
      ${P} .oc-finestra-testa{padding:12px 18px}
      ${P} .oc-finestra-testa h3{font-size:16px}
      ${P} .oc-finestra-corpo{padding:12px 14px 16px}
      ${P} .oc-linguette-flusso button{padding:9px 4px;font-size:11px;letter-spacing:.3px}
      ${P} .oc-conferma p{font-size:21px}
      ${P} .oc-conferma-tasti button{min-height:58px;font-size:18px}
      ${P} .oc-modi{gap:12px}
      ${P} .oc-clima-voluta{padding:16px;gap:10px}
      ${P} .oc-clima-voluta>div b{font-size:48px}
      ${P} .oc-clima-passo{width:62px;height:62px;font-size:32px}
      ${P} .oc-tapparella{grid-template-columns:96px 1fr;gap:14px}
      ${P} .oc-tapparella-finestra{min-height:180px;border-width:4px}
      ${P} .oc-modo{padding:20px 16px;border-radius:22px;gap:12px;min-height:100px}
      ${P} .oc-modo-ic{width:52px;height:52px;border-radius:16px}
      ${P} .oc-modo-ic svg{width:28px;height:28px}
      ${P} .oc-modo strong{font-size:20px;letter-spacing:.5px}
      /* Il nome si stringe, la pastiglia dello stato resta intera dentro la scheda. */
      ${P} .oc-modo-stato{padding:9px 12px;font-size:10px;letter-spacing:.5px;gap:6px}
    }
    /* Il telefono. «Aggiusta tutti i popup di colpo d'occhio: non sono al
     * centro ma in basso.» Salivano dal basso come i fogli delle app;
     * adesso stanno al centro come sul tablet, con un margine ai lati e
     * fra le fasce del telefono (l'orologio in alto, i tasti di Android in
     * basso), gli angoli tondi da tutte e quattro le parti. */
    @media(max-width:600px) and (min-height:560px){
      ${P} .oc-meteo{padding:16px 16px 14px;border-radius:22px}
      ${P} .oc-meteo-segno{font-size:46px}
      ${P} .oc-meteo-gradi>b{font-size:38px}
      ${P} .oc-velo{padding:var(--oc-velo-su) 12px var(--oc-velo-giu)}
      ${P} .oc-finestra,${P} .oc-finestra.oc-del-video{max-width:100%;border-radius:24px}
    }
    /* Chi ha chiesto meno movimento: la finestra c'e' e basta, non sale. */
    @media(prefers-reduced-motion:reduce){
      ${P} .oc-finestra{animation:none}
    }
    /* I pannelli a muro: un 7 pollici e' alto 600, un 4 pollici quadrato 480.
     * «Se ci fosse un 7 o 8 pollici i tasti diventano 6»: e i sei si devono
     * vedere tutti, senza scorrere. La testata, il meteo e i riquadri si
     * stringono in altezza; sotto i 520 il meteo tiene solo i gradi. */
    @media(max-height:640px) and (min-width:440px){
      ${P} .oc-pagina{padding-top:10px}
      ${P} .oc-testa{padding:10px 16px;margin-bottom:10px;border-radius:20px;gap:12px}
      ${P} .oc-testa-ic,${P} .oc-menu{width:44px;height:44px;border-radius:14px}
      ${P} .oc-testa-ic svg{width:26px;height:26px}
      ${P} .oc-testa-stanza{font-size:26px}
      ${P} .oc-testa-testo h1{font-size:22px}
      ${P} .oc-meteo{margin-bottom:8px;padding:10px 16px;gap:8px 16px}
      ${P} .oc-meteo-segno{font-size:36px}
      ${P} .oc-meteo-gradi>b{font-size:30px}
      ${P} .oc-meteo-giorni{display:none}
      ${P} .oc-titolo{margin:6px 4px 8px;font-size:11px}
      ${P} .oc-riquadri{gap:10px}
      /* Due righe di tasti riempiono quello che avanza sotto il meteo. */
      ${P} .oc-riquadro{min-height:clamp(96px,calc((100vh - 232px) / 2),180px);padding:14px 10px;border-radius:20px}
      ${P} .oc-riquadro-ic{width:46px;height:46px;border-radius:15px;margin-bottom:8px}
      ${P} .oc-riquadro-ic svg{width:26px;height:26px}
      ${P} .oc-riquadro strong{font-size:15px}
    }
    @media(max-height:520px) and (min-width:440px){
      ${P} .oc-meteo{grid-template-columns:1fr}
      ${P} .oc-meteo-misure{display:none}
      ${P} .oc-meteo-gradi em{display:none}
      ${P} .oc-titolo{display:none}
      ${P} .oc-riquadro{padding:12px 8px}
      ${P} .oc-riquadro-ic{width:40px;height:40px;margin-bottom:6px}
    }

    /* ── il cruscotto ────────────────────────────────────────────────────
     *
     * «A colpo d'occhio non ha navbar, in quanto ha solo quella sezione.»
     * La pagina e' tutto lo schermo, e lo riempie: niente spazio tenuto per
     * una barra che non c'e', niente meta' schermo vuota sotto i riquadri.
     *
     *   · la testata e' una riga leggera, non una card;
     *   · un riquadro ha il disegno in alto a sinistra e il nome in basso,
     *     come i tasti delle app di casa; acceso, si tinge del suo colore e
     *     porta un punto luminoso: si legge dall'altra parte della stanza;
     *   · i riquadri si spartiscono l'altezza che avanza;
     *   · su uno schermo sdraiato (tablet, pannello a muro) il meteo sta di
     *     fianco, alto quanto lo schermo, con l'ora grande: e' un cruscotto. */
    /* Le fasce del telefono. La pagina e' fissa a tutto schermo e non eredita
     * i margini del corpo: l'orologio e le icone in cima, i tasti in fondo, se
     * li scansa da sola.
     *
     * «Su zfold 8 aperto tutto schermo i dati superiori del telefono vanno
     * sulla plancia»: la testata cominciava dal bordo del vetro, sotto
     * l'orologio. «Da smartphone non scrolla e come puoi vedere cancello è
     * sotto»: l'ultimo riquadro finiva dietro i tasti di Android, e non c'era
     * altra pagina da scorrere per tirarlo fuori. I due numeri sono quelli
     * della plancia (navigation-section): dentro una cornice env() risponde
     * zero, e li misura lei dal documento in cima o glieli scrive l'app. */
    ${P}{--oc-cima:max(var(--dm-cima-libera,0px),env(safe-area-inset-top,0px));
      --oc-fondo:max(var(--dm-fondo-di-sistema,0px),env(safe-area-inset-bottom,0px));
      --oc-velo-su:max(20px,calc(var(--oc-cima) + 10px));--oc-velo-giu:max(20px,calc(var(--oc-fondo) + 10px));--oc-vh:100vh}
    @supports(height:100dvh){${P}{--oc-vh:100dvh}}
    /* E chi scorre non passa dietro l'orologio: la fascia resta del colore
     * della pagina, alta quanto la fascia e non un pixel di piu'. */
    ${P}::before{content:"";position:sticky;top:0;z-index:1;display:block;height:var(--oc-cima);margin-bottom:calc(-1*var(--oc-cima));
      background:var(--oc-bg);pointer-events:none}
    ${P} .oc-pagina{display:flex;flex-direction:column;min-height:100%;padding:calc(16px + var(--oc-cima)) 16px calc(20px + var(--oc-fondo))}
    ${P} .oc-testa{margin-bottom:14px;padding:2px 4px;border:0;border-radius:0;background:none;box-shadow:none;gap:14px}
    ${P} .oc-menu,${P} .oc-config{width:48px;height:48px;border-radius:16px;background:var(--oc-card);border:1px solid var(--oc-bordo);box-shadow:var(--oc-ombra)}
    ${P} .oc-testa-ic{width:48px;height:48px;border-radius:16px}
    ${P} .oc-testa-ic svg{width:28px;height:28px}
    ${P} .oc-testa-stato{flex-direction:row;align-items:center;gap:8px}
    ${P} .oc-ora{background:var(--oc-card);border:1px solid var(--oc-bordo)}
    ${P} .oc-titolo{margin:4px 4px 12px}

    ${P} .oc-meteo{margin-bottom:16px;border-radius:30px}
    ${P} .oc-meteo::after{content:"";position:absolute;left:-90px;bottom:-150px;width:340px;height:340px;border-radius:50%;pointer-events:none;
      background:radial-gradient(circle,rgba(255,255,255,.16),rgba(255,255,255,0) 68%)}
    ${P} .oc-meteo-ora{display:none;flex-direction:column;gap:6px;min-width:0}
    ${P} .oc-meteo-ora b{font-size:56px;font-weight:800;letter-spacing:-2.5px;line-height:.95;font-variant-numeric:tabular-nums}
    ${P} .oc-meteo-ora i{display:block;font-style:normal;font-size:13px;font-weight:700;letter-spacing:.02em;color:rgba(255,255,255,.88);
      white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${P} .oc-meteo-ora i::first-letter{text-transform:uppercase}

    ${P} .oc-riquadro{--ic:54px;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(10px,1fr) auto;justify-items:start;align-items:start;
      min-height:132px;padding:18px;border-radius:26px;text-align:left}
    ${P} .oc-riquadro::before{background:radial-gradient(120% 90% at 0% 0%,color-mix(in srgb,var(--oc) 15%,transparent) 0%,transparent 62%)}
    ${P} .oc-riquadro::after{content:"";position:absolute;top:20px;right:20px;width:10px;height:10px;border-radius:50%;opacity:0;
      background:var(--oc);box-shadow:0 0 0 5px color-mix(in srgb,var(--oc) 22%,transparent);transition:opacity .25s ease}
    ${P} .oc-riquadro[data-acceso="true"]::after{opacity:1}
    ${P} .oc-riquadro[data-acceso="true"],${P} .oc-riquadro:is([data-tipo="luce"],[data-tipo="presa"])[data-acceso="true"]{
      border-color:color-mix(in srgb,var(--oc) 70%,transparent);
      background:linear-gradient(150deg,color-mix(in srgb,var(--oc) 24%,var(--oc-card)) 0%,color-mix(in srgb,var(--oc) 7%,var(--oc-card)) 78%)}
    ${P} .oc-riquadro-ic{grid-row:1;width:var(--ic);height:var(--ic);margin:0;border-radius:30%}
    ${P} .oc-riquadro-ic svg{width:calc(var(--ic)*.58);height:calc(var(--ic)*.58)}
    ${P} .oc-riquadro-testo{grid-row:3;align-items:flex-start;gap:7px;width:100%}
    ${P} .oc-riquadro strong{font-size:18px;text-align:left}
    ${P} .oc-riquadro small{margin-top:0}
    ${P} .oc-riquadro-vivi>span{display:flex;align-items:center;gap:7px;min-width:0}
    ${P} .oc-riquadro-vivi i{font-style:normal}
    ${P} .oc-riquadro-vivi b{min-width:0;overflow:hidden;text-overflow:ellipsis;font-family:'Oswald',system-ui,sans-serif;font-weight:700;letter-spacing:.3px;
      white-space:nowrap;font-variant-numeric:tabular-nums}

    /* Dai seicento in su i riquadri si spartiscono l'altezza che avanza, fino
     * a un tetto per riga: un tasto alto mezzo metro non serve a nessuno. */
    @media(min-width:600px){
      ${P} .oc-riquadri{--oc-r:var(--oc-r2,1);--oc-tetto:clamp(230px,36vh,480px);flex:1 1 auto;grid-auto-rows:minmax(min-content,1fr);
        max-height:calc(var(--oc-r)*var(--oc-tetto) + (var(--oc-r) - 1)*14px)}
      ${P} .oc-riquadri[data-colonne="3"]{--oc-r:var(--oc-rg,1)}
      /* Gli anelli in basso a destra, del colore del riquadro: un tasto
       * grande non resta un rettangolo vuoto. */
      ${P} .oc-riquadro{--ic:60px;--anello:36px}
      ${P} .oc-riquadro::before{
        background:repeating-radial-gradient(circle at 100% 100%,transparent 0 var(--anello),color-mix(in srgb,var(--oc) 13%,transparent) var(--anello) calc(var(--anello) + 2px));
        -webkit-mask-image:radial-gradient(circle at 100% 100%,#000 0,rgba(0,0,0,.5) 34%,transparent 62%);mask-image:radial-gradient(circle at 100% 100%,#000 0,rgba(0,0,0,.5) 34%,transparent 62%)}
      ${P} .oc-riquadro:not([data-acceso="true"]){background:radial-gradient(120% 90% at 0% 0%,color-mix(in srgb,var(--oc) 13%,var(--oc-card)) 0%,var(--oc-card) 60%)}
    }
    @media(min-width:1000px){${P} .oc-riquadri{--oc-r:var(--oc-rg,1)}}
    /* Un tablet in piedi ha riquadri alti: l'energia ci scrive i suoi numeri. */
    @media(min-width:600px) and (min-height:900px){
      ${P} .oc-riquadro[data-vivi="true"] small{display:none}
      ${P} .oc-riquadro[data-vivi="true"] .oc-riquadro-vivi{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 10px;width:100%;font-size:14px}
    }
    /* Tre riquadri per riga su uno schermo stretto: i numeri uno sotto l'altro,
     * che in due colonne «1,54 kW» non ci sta. */
    @media(min-width:600px) and (max-width:899px) and (min-height:900px){
      ${P} .oc-riquadri[data-colonne="3"] .oc-riquadro[data-vivi="true"] .oc-riquadro-vivi{grid-template-columns:minmax(0,1fr);font-size:15px}
    }
    @media(max-width:768px){
      ${P} .oc-pagina{padding:calc(12px + var(--oc-cima)) 12px calc(16px + var(--oc-fondo))}
      ${P} .oc-testa{padding:2px 2px;gap:10px}
      ${P} .oc-menu,${P} .oc-config,${P} .oc-testa-ic{width:44px;height:44px;border-radius:14px}
      ${P} .oc-testa-stato{flex-direction:column;align-items:flex-end;gap:5px}
      ${P} .oc-riquadri{--oc-tetto:210px;gap:12px}
      ${P} .oc-riquadro{--ic:46px;min-height:128px;padding:14px;border-radius:22px}
      ${P} .oc-riquadro::after{top:16px;right:16px;width:9px;height:9px}
      ${P} .oc-riquadro strong{font-size:15px}
    }
    /* Il telefono: il riquadro dell'energia prende tutta la riga e dice i suoi
     * numeri senza aprire niente. */
    @media(max-width:600px) and (min-height:560px){
      /* Sul telefono in fondo resta sempre da scorrere: anche dove la fascia
       * dei tasti non si riesce a misurare, l'ultimo riquadro sale sopra. */
      ${P} .oc-pagina{padding-bottom:max(72px,calc(16px + var(--oc-fondo)))}
      ${P} .oc-riquadri{grid-auto-flow:dense}
      ${P} .oc-riquadro:is([data-vivi="true"],[data-coda="true"]){--ic:56px;grid-column:1/-1;display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:14px;
        min-height:0;padding:16px}
      ${P} .oc-riquadro:is([data-vivi="true"],[data-coda="true"]) .oc-riquadro-ic{flex:0 0 auto}
      ${P} .oc-riquadro:is([data-vivi="true"],[data-coda="true"]) .oc-riquadro-testo{flex:1;gap:9px}
      ${P} .oc-riquadro[data-vivi="true"] small{display:none}
      ${P} .oc-riquadro[data-vivi="true"] .oc-riquadro-vivi{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 12px;width:100%;font-size:15px}
    }
    /* Un tablet in piedi: l'ora grande sta nella card del meteo, a sinistra. */
    @media(min-width:760px){
      ${P} .oc-pagina[data-meteo="true"] .oc-ora{display:none}
      ${P} .oc-meteo{grid-template-columns:auto minmax(0,1fr) minmax(0,1.15fr)}
      ${P} .oc-meteo-ora{display:flex;justify-content:center;align-self:stretch;padding-right:22px;border-right:1px solid rgba(255,255,255,.24)}
    }
    @media(min-width:760px) and (max-height:640px){
      ${P} .oc-meteo-ora b{font-size:38px;letter-spacing:-1.5px}
      ${P} .oc-meteo-ora i{font-size:11px}
    }
    /* Lo schermo sdraiato: il cruscotto. Il meteo a sinistra, alto quanto lo
     * schermo; a destra i riquadri, che si spartiscono tutto il resto. */
    @media(min-width:900px) and (min-height:480px) and (min-aspect-ratio:5/4){
      ${P} .oc-pagina{display:grid;grid-template-columns:minmax(min(300px,100%),34%) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);column-gap:20px;
        max-width:none;padding:calc(16px + var(--oc-cima)) 22px calc(22px + var(--oc-fondo))}
      ${P} .oc-pagina[data-meteo="false"]{grid-template-columns:minmax(0,1fr)}
      ${P} .oc-testa{grid-column:1/-1}
      ${P} .oc-titolo{display:none}
      ${P} .oc-meteo{grid-column:1;grid-row:2;display:flex;flex-direction:column;align-items:stretch;gap:clamp(12px,2.2vh,22px);margin:0;
        padding:clamp(18px,3.4vh,36px) clamp(18px,2.2vw,34px);border-radius:34px}
      ${P} .oc-meteo-ora{display:flex;padding:0;border:0;align-self:auto}
      ${P} .oc-meteo-ora b{font-size:clamp(50px,6.6vw,104px);letter-spacing:-.04em}
      ${P} .oc-meteo-ora i{font-size:clamp(12px,1.9vh,17px)}
      ${P} .oc-meteo-capo{flex:1 1 auto;gap:clamp(12px,1.6vw,22px)}
      ${P} .oc-meteo-segno{font-size:clamp(48px,10.5vh,104px)}
      ${P} .oc-meteo-gradi{gap:5px}
      ${P} .oc-meteo-gradi>b{font-size:clamp(40px,8.4vh,80px)}
      ${P} .oc-meteo-gradi small{font-size:clamp(11px,1.7vh,15px)}
      ${P} .oc-meteo-gradi em{font-size:clamp(11px,1.7vh,15px)}
      ${P} .oc-meteo-misure{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
      ${P} .oc-meteo-misure>span{padding:clamp(7px,1.3vh,12px) 13px}
      ${P} .oc-meteo-giorni{display:grid;padding-top:clamp(10px,1.8vh,18px)}
      ${P} .oc-meteo-giorno{padding:clamp(7px,1.5vh,14px) 4px}
      ${P} .oc-riquadri,${P} .oc-riquadri[data-colonne="3"]{grid-column:2;grid-row:2;grid-template-columns:repeat(var(--oc-ca,2),minmax(0,1fr));
        gap:16px;max-height:none;min-height:0}
      ${P} .oc-pagina[data-meteo="false"] .oc-riquadri{grid-column:1;grid-template-columns:repeat(4,minmax(0,1fr))}
      ${P} .oc-pagina[data-meteo="false"] .oc-riquadri[data-colonne="3"]{grid-template-columns:repeat(3,minmax(0,1fr))}
      ${P} .oc-pagina[data-meteo="true"] .oc-riquadro[data-largo="true"]{grid-column:span 2}
      ${P} .oc-riquadro{--ic:clamp(44px,9.2vh,86px);--anello:clamp(26px,5.2vh,46px);min-height:112px;padding:clamp(14px,2.8vh,28px);border-radius:clamp(22px,3.6vh,32px)}
      ${P} .oc-riquadro::after{top:clamp(16px,3vh,30px);right:clamp(16px,3vh,30px);width:12px;height:12px}
      ${P} .oc-riquadro-testo{gap:clamp(6px,1.2vh,12px)}
      ${P} .oc-riquadro strong{font-size:clamp(15px,3vh,28px)}
      ${P} .oc-riquadro small{padding:clamp(3px,.7vh,6px) clamp(9px,1.4vh,14px);font-size:clamp(10px,1.55vh,13.5px)}
    }
    /* Con l'altezza che c'e', nel cruscotto l'energia dice i suoi numeri. */
    @media(min-width:900px) and (min-height:680px) and (min-aspect-ratio:5/4){
      ${P} .oc-riquadro[data-vivi="true"] small{display:none}
      /* Due colonne di numeri, grandi quanto lascia la larghezza del riquadro;
       * con quattro riquadri per riga, una colonna sola. */
      ${P} .oc-riquadro[data-vivi="true"] .oc-riquadro-vivi{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(5px,1.1vh,12px) 10px;width:100%;
        font-size:clamp(12.5px,calc(3.1vw / var(--oc-ca,2)),23px)}
      ${P} .oc-riquadri[data-accanto="4"] .oc-riquadro-vivi{grid-template-columns:minmax(0,1fr);gap:3px;font-size:14px}
      ${P} .oc-riquadri[data-accanto="1"] .oc-riquadro-vivi{grid-template-columns:repeat(4,minmax(0,max-content));gap:8px 30px;font-size:23px}
    }
    @media(min-width:900px) and (min-aspect-ratio:5/4) and (max-height:540px){
      ${P} .oc-meteo-giorni{display:none}
    }
    /* Con uno schermo alto i giorni che vengono si leggono uno sotto l'altro. */
    @media(min-width:900px) and (min-height:760px) and (min-aspect-ratio:5/4){
      ${P} .oc-meteo-capo{flex:0 0 auto;margin-top:clamp(4px,1.6vh,18px)}
      ${P} .oc-meteo-misure{margin-top:auto}
      ${P} .oc-meteo-giorni{grid-template-columns:minmax(0,1fr);gap:8px}
      ${P} .oc-meteo-giorno{flex-direction:row;justify-content:space-between;gap:12px;padding:clamp(9px,1.5vh,14px) 16px;border-radius:16px}
      ${P} .oc-meteo-giorno>i{flex:1;font-size:12px;text-align:left}
      ${P} .oc-meteo-giorno>span{font-size:24px}
      ${P} .oc-meteo-giorno>b{flex:1;font-size:15px;text-align:right}
    }
    `,
  );
}

export function installColpoDOcchio() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installaLoStile();
  for (const evento of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:states-ready",
    "dashboardmodern:state-changed",
    "dashboardmodern:persistence-restored",
  ])
    root.addEventListener?.(evento, ridisegna);
  root.addEventListener?.("storage", ridisegna);
  /* Chiudere il Config rimette la pagina: il Config si apre sopra di lei. */
  for (const nome of ["render", "chiudiEditor", "closeEditor"]) {
    const prima = root[nome];
    if (typeof prima !== "function" || prima.__dmOcchio) continue;
    const avvolta = function (...args) {
      const esito = prima.apply(this, args);
      ridisegna();
      return esito;
    };
    avvolta.__dmOcchio = true;
    avvolta.__dmPrevious = prima;
    root[nome] = avvolta;
  }
  doc.addEventListener?.("keydown", (evento) => {
    if (evento.key === "Escape" && state.finestra) chiudi();
  });
  ridisegna();
  return true;
}

senzaCadere(installColpoDOcchio);
