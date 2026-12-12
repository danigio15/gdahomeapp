// DM-FIX-20260817D
/* Climate section redesign — the "Termica" card.
 *
 * Rebuilds #page-clima as one owner: a masthead with the zone readout, the
 * Freddo/Caldo segmented control and two card grids that put target and room
 * temperature on the same scale instead of printing two unrelated numbers.
 *
 * Contracts preserved on purpose — behaviour stays in the legacy runtime:
 * - the page keeps `.clima-zone-freddo` / `.clima-zone-caldo` and the `.show`
 *   class, plus `#clima-page-mode-freddo` / `#clima-page-mode-caldo` inside
 *   `.clima-page-mode-switch`, so `setClimaPageMode()` and the Beta 12 switch
 *   repair keep working untouched;
 * - the grids keep the ids `#clima-grid-freddo` / `#clima-grid-caldo` and the
 *   cards keep `id="card-<entity with dashes>"`, which is what every legacy
 *   caller looks up;
 * - the buttons call `setTemp()`, `toggleClima()` and `apriClimaPopup()`, so
 *   the service calls, the haptics and the HVAC/fan popup are unchanged. The
 *   card keeps its own `onclick="apriClimaPopup(...)"` so `cdAutoHide()` still
 *   finds the entity reference and hides unmapped units;
 * - the back arrow already in the page is moved back to the top of the section
 *   after every skeleton rebuild.
 *
 * The card no longer carries the legacy `.cp-card` / `.cp-header` / `.cp-body`
 * / `.cp-controls` / `.clima-premium-grid` class names. That is deliberate: the
 * Beta 4 / Beta 7 / Beta 16 / personalization layers all shipped `!important`
 * corrections for those names, so five stylesheets used to fight over one card.
 * With the new names none of those rules match any more and the page has a
 * single renderer and a single stylesheet, the same clean-up the Pool and
 * Irrigation redesign did.
 */
import { canonicalClimateType, climaScalda } from "../core/device-model.js";
import { tastoDelClimaRapido, unitaDelClimaRapido } from "../core/clima-rapido.js";
import { disegnoDellaStanzaAlMuro, stanzaDisegnata } from "../core/il-clima-rapido-al-muro.js";
import { oggettoWidget } from "../core/oggetti-widget.js";
import { letturaValvola } from "../core/valvola-trv.js";
import {
  gradoNellaScala,
  passoDelClima,
  quotaNellaScala,
  scalaDellaZona,
  scalaDichiarata,
} from "../core/scala-clima.js";
import {
  coppiaDelTermostato,
  coppiaSpostata,
  eUnTermostatoACoppia,
  estremoDiPartenza,
  obiettiviDelClima,
  obiettivoDaMuovere,
  obiettivoMostrato,
} from "../core/i-due-obiettivi-del-clima.js";
import { accesoPerIlConsumo, wattDellUnita } from "../core/consumo-del-clima.js";
import { chiamataDelModo, letturaDelModo, prossimoModo } from "../core/modo-del-clima.js";
import {
  FERMI_DELLO_SLIDER,
  contoAllaRovescia,
  durataScritta,
  fermoDeiMinuti,
  minutiDelFermo,
  normalizzaIMinuti,
  quantoManca,
} from "../core/spegnimento-programmato.js";
import { chiSiVede, comeSiLeggeIlPeriodo, normalizzaIMesi } from "../core/stagione-del-clima.js";
import { roomOrderRank } from "../core/room-overview.js";
import { chiamaClima, commutaClima } from "./climate-power-section.js";
import { apriIlFoglioDiScelta, chiudiIlFoglioDiScelta } from "./foglio-di-scelta-section.js";
import {
  STILE_VMC,
  firmaDelleVmc,
  letturaDelleVmc,
  sincronizzaLeVmc,
  vmcMarkup,
} from "./vmc-section.js";
import {
  STILE_DEUMIDIFICATORI,
  deumidificatoriMarkup,
  firmaDeiDeumidificatori,
  letturaDeiDeumidificatori,
  sincronizzaIDeumidificatori,
  toccaUnDeumidificatore,
} from "./deumidificatori-section.js";
import { eUnUmidificatore } from "../core/deumidificatori.js";
import {
  EVENTO_SPEGNIMENTI,
  leggiGliSpegnimenti,
  avvisaCheNonSiPuo,
  programmaSpegnimento,
  scadenzaDi,
} from "./spegnimento-programmato-section.js";
import { statiDelleCaldaie } from "./termico-del-caldo-section.js";
import {
  climaDellaFinestra,
  gradiScritti,
  obiettivoDaMostrare,
  obiettivoInVolo,
  passoDellObiettivo,
} from "./home-widgets-section.js";
import {
  activeLocale,
  allStates,
  clean,
  climaAccesoDaiWatt,
  doc,
  english,
  esc,
  jsArg,
  finiteOrNull,
  installStyle,
  lexicalGlobal,
  readClimateUnits,
  readJson,
  root,
  scriviSeCambia,
  section,
  t,
  wrapFunction,
} from "./shared.js";
import { lEnergiaInParole, laPotenzaInParole } from "../core/le-unita-della-corrente.js";
import { climaInFunzione } from "../core/il-termostato.js";

const KEY = "__DASHBOARDMODERN_CLIMATE_THERMAL__";
const STYLE_ID = "dm-climate-thermal-style";
const state = (root[KEY] ||= {
  installed: false,
  listeners: false,
  history: new Map(),
  climaAperta: "",
  climaAscolto: false,
  /* Un ridisegno da capo chiesto mentre la pagina non si vedeva: si fa
   * quando si apre. */
  ridisegnoRimandato: false,
  osservatore: null,
  /* Quante unita' la stagione sta tenendo fuori (#365): il numero lo dice
   * l'intestazione, o le card sparirebbero senza che nessuno spieghi. */
  fuoriStagione: 0,
  /* «Mostrale lo stesso»: chi tocca il tasto sotto una zona tutta fuori
   * stagione le vede fino a quando la pagina non si ricarica. La stagione
   * scritta in configurazione resta quella. */
  mostraFuoriStagione: false,
  /* La coppia appena mandata a un termostato a coppia, per entita', finche'
   * Home Assistant non la conferma (vedi `coppiaDellaCard`). */
  coppieInAttesa: new Map(),
});

/* Scale of the rail. Cooling units are set between 16° and 30°, radiators
 * between 10° and 28°, which is the range the legacy popup already clamps to. */
const SPARK = Object.freeze({ width: 132, height: 42, pad: 6, samples: 24 });
const OFF_STATES = new Set(["off", "unavailable", "unknown", "none", ""]);

const ICONS = Object.freeze({
  snow: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M4.2 7l15.6 10M19.8 7 4.2 17"/><path d="M12 6.2 9.6 4M12 6.2 14.4 4M12 17.8 9.6 20M12 17.8l2.4 2.2"/></svg>',
  flame:
    '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5c3.2 3 4.8 5.6 4.8 8a4.8 4.8 0 0 1-9.6 0c0-1.3.5-2.5 1.4-3.6.3 1.4 1 2.2 2 2.4-.4-2.4.1-4.7 1.4-6.8Z"/><path d="M6.4 13.5A6.6 6.6 0 0 0 12 21.5a6.6 6.6 0 0 0 5.6-8"/></svg>',
  thermo:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M14 13.6V5a2 2 0 1 0-4 0v8.6a4.4 4.4 0 1 0 4 0Z"/><path d="M12 9.5v6.2"/></svg>',
  power:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><path d="M12 2v10"/></svg>',
  minus:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>',
  report:
    '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/></svg>',
  sliders:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16"/><circle cx="9.5" cy="8" r="2.6"/><circle cx="15" cy="16" r="2.6"/></svg>',
});

const FAN_LABELS = Object.freeze({
  auto: () => t("Auto", "Auto"),
  low: () => t("Min", "Low"),
  medium: () => t("Med", "Med"),
  medium_low: () => t("Med-", "Med-"),
  medium_high: () => t("Med+", "Med+"),
  high: () => t("Max", "High"),
  turbo: () => t("Turbo", "Turbo"),
  quiet: () => t("Silenzioso", "Quiet"),
});

const MODE_LABELS = Object.freeze({
  cool: () => t("Freddo", "Cooling"),
  heat: () => t("Caldo", "Heating"),
  auto: () => t("Auto", "Auto"),
  heat_cool: () => t("Auto", "Auto"),
  dry: () => t("Deumidifica", "Dry"),
  fan_only: () => t("Ventola", "Fan"),
});

const copy = () => ({
  title: t("Sistema climatico", "Climate system"),
  cold: t("Freddo", "Cooling"),
  warm: t("Caldo", "Heating"),
  /* La terza linguetta: i termostati a coppia, col caldo e il freddo insieme. */
  thermostat: t("Termostato", "Thermostat"),
  thermostats: t("Termostati", "Thermostats"),
  emptyThermostat: t("Nessun termostato configurato", "No thermostat configured"),
  thermostatOutOfSeason: t("Termostati fuori stagione", "Thermostats out of season"),
  /* I due meno e i due piu' della card del termostato: chi non vede deve
   * sapere QUALE dei due numeri sta muovendo. */
  warmDown: t("Abbassa il caldo", "Lower the heating"),
  warmUp: t("Alza il caldo", "Raise the heating"),
  coldDown: t("Abbassa il freddo", "Lower the cooling"),
  coldUp: t("Alza il freddo", "Raise the cooling"),
  onLabel: t("Accesi", "Running"),
  ambient: t("Ambiente medio", "Average room"),
  allOn: t("Accendi tutto", "Turn all on"),
  allOff: t("Spegni tutto", "Turn all off"),
  report: t("Report", "Report"),
  target: t("Target", "Target"),
  room: t("Ambiente", "Room"),
  off: t("Spento", "Off"),
  modes: t("Modalità", "Mode"),
  modesAria: t("Modalità e ventola", "Mode and fan speed"),
  warmer: t("Alza il target", "Raise the target"),
  cooler: t("Abbassa il target", "Lower the target"),
  power: t("Accendi o spegni", "Turn on or off"),
  coolers: t("Condizionatori", "Air conditioners"),
  radiators: t("Termosifoni", "Radiators"),
  emptyCold: t("Nessun condizionatore configurato", "No air conditioner configured"),
  emptyWarm: t("Nessun termosifone configurato", "No radiator configured"),
  timerOff: t("Spegnimento", "Switch-off"),
  timerAria: t("Quanto resta accesa", "How long it stays on"),
  timerVia: t("Togli lo spegnimento", "Remove the switch-off"),
  fuoriStagione: (quante) => t(`${quante} fuori stagione`, `${quante} out of season`),
  coldOutOfSeason: t("Condizionatori fuori stagione", "Air conditioners out of season"),
  warmOutOfSeason: t("Termosifoni fuori stagione", "Radiators out of season"),
  seasonHint: (periodo) =>
    t(
      `Si vedono: ${periodo}. Se li accendi compaiono comunque.`,
      `They show: ${periodo}. Switched on, they show anyway.`,
    ),
  seasonHintMixed: t("Se li accendi compaiono comunque.", "Switched on, they show anyway."),
  showAnyway: t("Mostrali lo stesso", "Show them anyway"),
  unitsOne: t("1 unità", "1 unit"),
  units: (value) => t(`${value} unità`, `${value} units`),
  floorsOne: t("1 piano", "1 floor"),
  floors: (value) => t(`${value} piani`, `${value} floors`),
});

/* ── model ────────────────────────────────────────────────────────────── */

export function climateZone(unit) {
  return climateZones(unit)[0];
}

/* Le zone in cui l'unita' vive. Un condizionatore sta in Freddo, un
 * termosifone in Caldo; la pompa di calore (#195) raffresca e riscalda, quindi
 * compare in tutte e due — stessa entita', due card, e il tab Caldo la accende
 * per scaldare.
 *
 * Il termostato a coppia sta in una zona sua, «Termostato», e in nessun'altra:
 * scalda sotto un numero e raffresca sopra un altro, e messo in Caldo o in
 * Freddo costringeva a scegliere quale dei due muovere. Lo si riconosce dagli
 * attributi che pubblica (la regola e' del nucleo, `eUnTermostatoACoppia`),
 * non dal tipo scritto in configurazione: chi l'ha messo come «termosifone»
 * o come «pompa» prima che la linguetta esistesse lo ritrova li' lo stesso.
 * Senza attributi — chi chiede soltanto «dove va questo tipo?», come il Clima
 * rapido della Home — la risposta e' quella di sempre. */
export const ZONE_DEL_CLIMA = Object.freeze(["freddo", "caldo", "termostato"]);

export function climateZones(unit, attributi = null) {
  if (attributi && eUnTermostatoACoppia(attributi)) return ["termostato"];
  const type = canonicalClimateType(unit?.type);
  if (type === "termo") return ["caldo"];
  if (type === "pompa") return ["freddo", "caldo"];
  return ["freddo"];
}

/* Le unita' come le ha scritte la configurazione, tutte: anche i
 * deumidificatori che ci sono finiti dentro (#205), che la fascia loro va a
 * cercare qui. */
export function unitaDelClimaScritte() {
  let values = null;
  if (typeof root.getClimaUnits === "function") {
    try {
      const legacy = root.getClimaUnits();
      if (Array.isArray(legacy) && legacy.length) values = legacy;
    } catch (_error) {}
  }
  if (!values) values = readClimateUnits();
  return Array.isArray(values) ? values : [];
}

export function climateUnits() {
  const values = unitaDelClimaScritte();
  let rooms = [];
  try {
    rooms = root.cdRoomList?.() || [];
  } catch (_error) {}
  /* Gli stati servono a una cosa sola: sapere chi e' un termostato a coppia,
   * che va nella sua linguetta. Si leggono una volta per tutto l'elenco. */
  let states = {};
  try {
    states = allStates() || {};
  } catch (_error) {}
  return values
    .flatMap((unit, index) => {
      const entity = clean(unit?.entity || unit?.entity_id || unit?.entities?.[0]);
      if (!entity) return [];
      /* Un deumidificatore messo fra le unita' del Clima (#205) — era l'unica
       * strada che c'era — non e' un termostato: la card dei gradi non sapeva
       * comandarlo. Esce da qui ed entra nella fascia dei deumidificatori,
       * con il suo nome e la sua stanza, senza riscrivere la configurazione. */
      if (eUnUmidificatore(entity)) return [];
      // La prima zona tiene l'id storico `card-<entity>`: il runtime legacy
      // (`cdAutoHide`) lo cerca per nome. La card gemella della pompa di
      // calore, nell'altra zona, prende un suffisso per non duplicare l'id.
      /* Un clima «non disponibile» non dice com'e' fatto: Home Assistant gli
       * lascia solo qualche attributo, e quelli sembravano una coppia. Dal
       * campo: «quando il clima e' non disponibile esce il Termostato, appena
       * torna online scompare». Finche' non risponde va dove lo mette la
       * configurazione. */
      const stato = resolvedState(entity, states);
      const muto = ["unavailable", "unknown", ""].includes(clean(stato?.state).toLowerCase());
      const attributi = muto ? null : stato?.attributes || null;
      return climateZones(unit, attributi).map((zone, extra) => ({
        entity,
        name: clean(unit?.name) || entity,
        room: unitRoom(unit, rooms),
        /* La valvola termostatica (#300): l'entita' a parte, se c'e'. */
        valvola: clean(unit?.valvola),
        /* I watt della presa sotto il climatizzatore (#490): il report del
         * clima li legge anche per i mesi che la storia non ha piu'. */
        consumo: clean(unit?.consumo),
        soglia_consumo: unit?.soglia_consumo ?? null,
        /* La modalita' del riscaldamento (#362), quanto resta accesa (#364) e
         * i mesi in cui si vede (#365). Tre dati dell'unita', letti dove sono
         * scritti: la card non deve andarseli a cercare da sola. */
        modo: clean(unit?.modo),
        minuti: normalizzaIMinuti(unit?.minuti),
        mesi: normalizzaIMesi(unit?.mesi),
        zone,
        cardId: `card-${entity.replaceAll(".", "-")}${extra ? `--${zone}` : ""}`,
        index,
      }));
    })
    .filter(Boolean);
}

/* The store normalizes a unit to `room_id`, the legacy editor still writes
 * `room` — and since the canonical registry landed, `room` itself often holds
 * an id like `room_msqjk307`. Whatever the field, the card has to print the
 * name the user typed, which is also what the floor grouping asks about. */
export function unitRoom(unit, rooms = null) {
  const reference = clean(unit?.room) || clean(unit?.room_id);
  if (!reference) return "";
  let list = rooms;
  if (!Array.isArray(list)) {
    try {
      list = root.cdRoomList?.() || [];
    } catch (_error) {
      list = [];
    }
  }
  const match = list.find(
    (room) => clean(room?.id) === reference || clean(room?.name) === reference,
  );
  return clean(match?.name) || reference;
}

function resolvedState(entity, states) {
  const reference = clean(entity);
  if (!reference) return null;
  const resolved = clean(root.resolveEntity?.(reference) || reference);
  return states?.[reference] || states?.[resolved] || null;
}

/* L'unita' configurata che sta dietro a quell'entita'.
 *
 * La lettura ha bisogno di sapere se chi la possiede le ha messo accanto una
 * presa e una soglia (#490): quella e' roba dell'unita', non dell'entita'. */
function unitaDellEntita(entity) {
  const cercata = clean(entity);
  if (!cercata) return null;
  const risolta = clean(root.resolveEntity?.(cercata) || cercata);
  return (
    readClimateUnits().find((unita) => {
      const sua = clean(unita?.entity);
      return sua === cercata || sua === risolta;
    }) || null
  );
}

/**
 * One reading of a unit. `on` follows the legacy rule — anything that is not
 * off/unavailable counts as running — so the card agrees with the popup.
 *
 * Salvo quando i watt dicono un'altra cosa (#490). «Il condizionatore da spento
 * mi da' 7 W di consumo e quindi mi risulta acceso: e' messo sotto una presa
 * smart.» Con una presa e una soglia configurate, a decidere sono i watt: e'
 * la stessa regola degli elettrodomestici, e su un climatizzatore comandato da
 * una presa la presa ha ragione piu' del suo `climate.*`. Senza soglia, o con
 * il sensore che non risponde, non cambia niente: la lettura resta quella di
 * sempre, che e' meglio di una card spenta per un sensore che tace.
 */
export function climateReading(entity, states = allStates(), unita = unitaDellEntita(entity)) {
  const entry = resolvedState(entity, states);
  const raw = clean(entry?.state).toLowerCase();
  const attributes = entry?.attributes || {};
  const daiWatt = accesoPerIlConsumo(unita, states);
  /* Uno o due obiettivi: il termostato col caldo e il freddo (la coppia
   * `target_temp_low` / `target_temp_high`) non ha un `temperature`, e la
   * card scriveva «--°» sopra un meno e un piu' che non facevano niente. */
  const obiettivi = obiettiviDelClima(attributes, raw);
  return {
    known: Boolean(entry),
    on: daiWatt === null ? Boolean(entry) && !OFF_STATES.has(raw) : daiWatt,
    /* Se conta fra le accese: un termostato fermo in «auto» la card lo
     * mostra «In pausa», ma non e' un'unita' accesa. */
    inFunzione: daiWatt === null ? climaInFunzione(entry, unita) : daiWatt,
    /* I watt che si stanno leggendo, quando c'e' una presa: la card li scrive,
     * cosi' chi ha messo la soglia vede il numero su cui l'ha messa. */
    watt: wattDellUnita(unita, states),
    mode: raw,
    action: clean(attributes.hvac_action).toLowerCase(),
    /* Per chi ha un obiettivo solo e' quello di sempre. Per chi ne ha due e'
     * quello che la modalita' rende vero — il basso in caldo, l'alto in
     * freddo — e `null` in automatico, dove di numeri ce ne sono due e li
     * porta `obiettivi`. */
    target: obiettivi.doppio ? obiettivoMostrato(obiettivi) : finiteOrNull(attributes.temperature),
    obiettivi,
    ambient: finiteOrNull(attributes.current_temperature),
    fan: clean(attributes.fan_mode).toLowerCase(),
    /* Quello che l'unita' dichiara di se': fin dove arriva e di quanto si
     * muove. La lettura li porta con se' perche' la barra si ridisegna a ogni
     * evento di stato, e andarli a ripescare vorrebbe dire risolvere di nuovo
     * la stessa entita' che si e' appena letta. */
    attributi: attributes,
    /* Il passo e' quello di tutta la plancia (`passoDelClima`): mezzo grado
     * per chi non ne dichiara uno, come il popup. Prima qui ripiegava su un
     * grado intero, e la card e il popup della stessa unita' si muovevano
     * di due misure diverse. */
    passo: passoDelClima(attributes),
  };
}

/* La scala di questa card: quella dell'unita' se la dichiara, altrimenti
 * quella della famiglia in cui la card sta. */
function scalaDellaCard(reading, zone) {
  return scalaDellaZona(reading?.attributi, zone);
}

function stateLabel(reading, zone, labels) {
  if (!reading.on) return labels.off;
  if (reading.mode === "fan_only") return t("Ventilazione", "Fan only");
  if (reading.mode === "dry") return t("Deumidifica", "Drying");
  if (reading.action === "idle") return t("In pausa", "Idle");
  /* Il termostato a coppia non sta da una parte: dice quello che sta facendo
   * adesso, e se non lo dice la modalita' (in automatico, «Auto»). */
  if (zone === "termostato") {
    if (reading.action === "heating") return t("Riscalda", "Heating");
    if (reading.action === "cooling") return t("Raffresca", "Cooling");
    return MODE_LABELS[reading.mode]?.() || t("Acceso", "On");
  }
  /* Quello che l'unita' sta facendo adesso, poi la modalita' viva: la card
   * gemella della pompa di calore nel tab Caldo non deve dire «Riscalda»
   * mentre l'unita' sta raffrescando, e un condizionatore in automatico che
   * scalda non deve dire «Raffresca» solo perche' sta fra i condizionatori
   * (#618: «migliorare la dicitura e l'icona in base a cio' che e'»). */
  if (reading.action === "heating" || reading.action === "preheating")
    return t("Riscalda", "Heating");
  if (reading.action === "cooling") return t("Raffresca", "Cooling");
  if (reading.mode === "cool") return t("Raffresca", "Cooling");
  if (reading.mode === "heat") return t("Riscalda", "Heating");
  if (reading.mode === "auto" || reading.mode === "heat_cool") return t("Automatico", "Auto");
  if (zone === "caldo") return t("Riscalda", "Heating");
  return t("Raffresca", "Cooling");
}

function modeCaption(reading, labels) {
  if (!reading.on) return labels.modes;
  const mode = MODE_LABELS[reading.mode]?.() || labels.modes;
  const fan = reading.fan ? FAN_LABELS[reading.fan]?.() || reading.fan : "";
  return fan ? `${mode} · ${fan}` : mode;
}

function ratio(value, scala) {
  return quotaNellaScala(value, scala);
}

/* ── ambient history (kept in memory, no polling and no history API) ──── */

function pushSample(entity, ambient) {
  if (ambient === null) return false;
  const series = state.history.get(entity) || [];
  const last = series[series.length - 1];
  if (last !== undefined && Math.abs(last - ambient) < 0.05) return false;
  series.push(ambient);
  while (series.length > SPARK.samples) series.shift();
  state.history.set(entity, series);
  return true;
}

/* Il filo della temperatura si adatta al minimo e al massimo della serie: fra
 * 21 e 22 gradi il movimento c'e' e va visto. Quello dei consumi parte invece
 * da zero, ed e' un'altra funzione — avevano lo stesso nome. */
export function filoFraMinimoEMassimo(series, { width, height, pad } = SPARK) {
  if (!Array.isArray(series) || series.length < 3) return null;
  const low = Math.min(...series);
  const high = Math.max(...series);
  const span = high - low || 1;
  const points = series.map((value, index) => [
    (index / (series.length - 1)) * (width - pad) + pad / 2,
    pad + (1 - (value - low) / span) * (height - pad * 2),
  ]);
  const line = points
    .map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const last = points[points.length - 1];
  return {
    line,
    area: `${line} L${last[0].toFixed(1)} ${height} L${points[0][0].toFixed(1)} ${height} Z`,
    end: last,
  };
}

/* ── markup ───────────────────────────────────────────────────────────── */

/* Il disegno e il nome di ogni zona, in un posto solo: la linguetta, la card
 * vuota e quella fuori stagione li chiedono qui. */
function facciaDellaZona(zone, labels) {
  if (zone === "caldo") return { icona: ICONS.flame, nome: labels.warm };
  if (zone === "termostato") return { icona: ICONS.thermo, nome: labels.thermostat };
  return { icona: ICONS.snow, nome: labels.cold };
}

function zoneButton(zone, labels) {
  const cold = zone === "freddo";
  const faccia = facciaDellaZona(zone, labels);
  return `<button type="button" class="clima-page-mode-btn dm-cl-tab${cold ? " active-freddo" : ""}"
      id="clima-page-mode-${esc(zone)}" data-dm-cl-zone="${esc(zone)}" role="tab"
      aria-selected="${cold ? "true" : "false"}" onclick="setClimaPageMode(${jsArg(zone)})">
      <span class="icon dm-cl-tab-ic">${faccia.icona}</span>
      <span class="dm-cl-tab-tx">${esc(faccia.nome)}</span>
      <span class="dm-cl-tab-count" data-dm-cl-count="${zone}">0</span>
    </button>`;
}

function skeletonMarkup(labels) {
  return `<div class="dm-cl-shell" data-dm-lang="${activeLocale()}">
  <div class="dm-cl-mast">
    <span class="dm-cl-mast-ic" aria-hidden="true">${ICONS.thermo}</span>
    <div class="dm-cl-mast-copy">
      <h2>${esc(labels.title)}</h2>
      <p data-dm-cl-sub></p>
      <p class="dm-cl-fuori" data-dm-cl-fuori hidden></p>
    </div>
    <div class="dm-cl-summary">
      <div class="dm-cl-kpi">
        <span>${esc(labels.onLabel)}</span>
        <b data-dm-cl-running>0<small> / 0</small></b>
      </div>
      <div class="dm-cl-kpi">
        <span>${esc(labels.ambient)}</span>
        <b data-dm-cl-average>--°</b>
      </div>
      <div class="dm-cl-kpi" data-dm-cl-caldaia hidden>
        <span>🔥 <span data-dm-cl-caldaia-nome>${esc(t("Caldaia", "Boiler"))}</span></span>
        <b data-dm-cl-caldaia-stato>--</b>
      </div>
      <div class="dm-cl-bulk">
        <button type="button" data-dm-cl-bulk="on">${ICONS.power}${esc(labels.allOn)}</button>
        <span class="dm-cl-bulk-div" aria-hidden="true"></span>
        <button type="button" data-dm-cl-bulk="off">${ICONS.power}${esc(labels.allOff)}</button>
      </div>
    </div>
  </div>

  <div class="clima-page-mode-switch dm-cl-switch" data-dm-naviga role="tablist">
    ${zoneButton("freddo", labels)}
    ${zoneButton("caldo", labels)}
    ${zoneButton("termostato", labels)}
    <!-- Il report: una linguetta della pagina, come il Report dell'Energia.
         Lo apre report-del-clima-section.js, che ascolta il tocco su tutta
         la pagina, e si disegna nel posto qui sotto. -->
    <button type="button" class="clima-page-mode-btn dm-cl-tab dm-cl-tab-report" data-dm-rcl-apri role="tab" aria-selected="false" aria-label="${esc(labels.report)}" hidden>
      <span class="icon dm-cl-tab-ic">${ICONS.report}</span>
      <span class="dm-cl-tab-tx">${esc(labels.report)}</span>
    </button>
  </div>
  <div data-dm-rcl-posto></div>

  <div class="clima-zone clima-zone-freddo show">
    <div class="dm-cl-grid" id="clima-grid-freddo"></div>
  </div>
  <div class="clima-zone clima-zone-caldo">
    <div class="dm-cl-grid" id="clima-grid-caldo"></div>
  </div>
  <!-- La terza zona: i termostati a coppia, col caldo e il freddo insieme.
       Il guscio non la conosce — il suo setClimaPageMode() accetta solo
       freddo e caldo — e la accende installaLaTerzaLinguetta, qui sotto. -->
  <div class="clima-zone clima-zone-termostato">
    <div class="dm-cl-grid dm-cl-grid-termostato" id="clima-grid-termostato"></div>
  </div>

  <!-- La ventilazione meccanica (#371): sta sotto le due zone e fuori da
       entrambe, perche' non e' ne' freddo ne' caldo — e' l'aria di tutta la
       casa, e si vede in tutti e due i modi. -->
  <div data-dm-vmc-posto></div>

  <!-- I deumidificatori (#205): sotto la ventilazione, per la stessa ragione —
       l'umidita' di casa non e' ne' freddo ne' caldo. -->
  <div data-dm-deum-posto></div>
</div>`;
}

function emptyMarkup(zone, labels) {
  const vuota =
    zone === "caldo"
      ? labels.emptyWarm
      : zone === "termostato"
        ? labels.emptyThermostat
        : labels.emptyCold;
  return `<div class="dm-cl-empty">
      <span class="dm-cl-empty-ic" aria-hidden="true">${facciaDellaZona(zone, labels).icona}</span>
      <strong>${esc(vuota)}</strong>
    </div>`;
}

/* La zona e' vuota perche' la stagione la tiene fuori, non perche' manca
 * qualcosa (#196).
 *
 * «Nessun condizionatore configurato, anche se presenti nella
 * configurazione»: l'8 ottobre i condizionatori di maggio-settembre stanno
 * fuori, e la griglia diceva di andarli ad aggiungere. Chi legge pensa di
 * aver perso la configurazione — la paura che l'intestazione «2 fuori
 * stagione» doveva togliere, e che la griglia sotto rimetteva. */
export function seasonEmptyMarkup(zone, fuori, labels = copy()) {
  const periodi = new Set(fuori.map((unit) => comeSiLeggeIlPeriodo(unit.mesi, activeLocale())));
  /* «Da maggio a settembre» apre una frase; dopo i due punti si scrive
   * minuscolo. In inglese i mesi restano maiuscoli. */
  const [periodo] = periodi;
  const scritto = activeLocale() === "it" ? periodo.toLowerCase() : periodo;
  const hint = periodi.size === 1 ? labels.seasonHint(scritto) : labels.seasonHintMixed;
  const titolo =
    zone === "caldo"
      ? labels.warmOutOfSeason
      : zone === "termostato"
        ? labels.thermostatOutOfSeason
        : labels.coldOutOfSeason;
  return `<div class="dm-cl-empty" data-dm-cl-fuori-stagione="${fuori.length}">
      <span class="dm-cl-empty-ic" aria-hidden="true">${facciaDellaZona(zone, labels).icona}</span>
      <strong>${esc(titolo)} · ${fuori.length}</strong>
      <p>${esc(hint)}</p>
      <button type="button" class="dm-cl-empty-btn" data-dm-cl-mostra-fuori>${esc(labels.showAnyway)}</button>
    </div>`;
}

/* La card della linguetta «Termostato»: i due numeri insieme, ognuno col suo
 * meno e il suo piu'.
 *
 * «Caldo 22°» col colore del caldo, «Freddo 40°» col colore del freddo, e
 * accanto a ciascuno i suoi due tasti: niente da scegliere prima di toccare,
 * il meno sotto il caldo abbassa il caldo. Sotto, la temperatura della stanza;
 * in fondo le modalita' (che aprono la finestra) e l'interruttore, come su
 * ogni altra card del Clima. La barra no: con due numeri e due coppie di tasti
 * dice la stessa cosa una terza volta, e sul telefono e' l'altezza che manca.
 *
 * I tasti non hanno `onclick` scritto sopra: li ascolta `suiPastiglie`, in
 * discesa, prima che il tocco arrivi alla card e apra la finestra. */
function estremoMarkup(unit, estremo, labels) {
  const caldo = estremo === "basso";
  const nome = caldo ? labels.warm : labels.cold;
  const tasto = (verso, parola, icona) =>
    `<button type="button" class="dm-cl-step" data-dm-cl-passo="${estremo}" data-dm-cl-verso="${verso}"
          data-dm-cl-ent="${esc(unit.entity)}" aria-label="${esc(`${parola} · ${unit.name}`)}">${icona}</button>`;
  return `<div class="dm-cl-estremo" data-dm-cl-estremo="${estremo}">
          <span class="dm-cl-estremo-ic" aria-hidden="true">${caldo ? ICONS.flame : ICONS.snow}</span>
          <span class="dm-cl-estremo-nome">${esc(nome)}</span>
          <b class="dm-cl-estremo-val" data-dm-cl-estremo-val>--<span class="dm-cl-deg">°</span></b>
          <span class="dm-cl-estremo-tasti">
            ${tasto(-1, caldo ? labels.warmDown : labels.coldDown, ICONS.minus)}
            ${tasto(1, caldo ? labels.warmUp : labels.coldUp, ICONS.plus)}
          </span>
        </div>`;
}

function cardDelTermostato(unit, labels) {
  const entity = jsArg(unit.entity);
  const zona = jsArg(unit.zone);
  const meta = unit.room;
  return `<article class="dm-cl-card dm-cl-card-termostato" id="${esc(unit.cardId)}" data-dm-cl="${esc(unit.entity)}"
      data-dm-cl-zone="termostato" onclick="apriClimaPopup(${entity}, event)">
      <div class="dm-cl-head">
        <span class="dm-cl-ic" aria-hidden="true">${ICONS.thermo}</span>
        <div class="dm-cl-txt">
          <div class="dm-cl-name">${esc(unit.name)}</div>
          ${meta ? `<div class="dm-cl-meta">${esc(meta)}</div>` : ""}
        </div>
        <span class="dm-cl-state"><i aria-hidden="true"></i><span data-dm-cl-state>${esc(labels.off)}</span></span>
      </div>
      <div class="dm-cl-estremi">
        ${estremoMarkup(unit, "basso", labels)}
        ${estremoMarkup(unit, "alto", labels)}
      </div>
      <div class="dm-cl-legend dm-cl-legend-termostato">
        <span>${esc(labels.room)} <b data-dm-cl-ambient>--°</b></span>
      </div>
      <div class="dm-cl-pills">
        <button type="button" class="dm-cl-modo" data-dm-cl-modo hidden><span data-dm-cl-modo-glifo aria-hidden="true"></span><span data-dm-cl-modo-nome></span></button>
        <button type="button" class="dm-cl-timer" data-dm-cl-timer><span aria-hidden="true">⏱</span><span data-dm-cl-timer-testo></span></button>
      </div>
      <div class="dm-cl-foot">
        <button type="button" class="dm-cl-modes" data-dm-cl-modes aria-label="${esc(labels.modesAria)}"
          onclick="event.stopPropagation(); apriClimaPopup(${entity})">
          ${ICONS.sliders}<span data-dm-cl-mode-cap>${esc(labels.modes)}</span>
        </button>
        <div class="dm-cl-actions">
          <button type="button" class="dm-cl-pwr" data-dm-cl-pwr aria-label="${esc(labels.power)}"
            onclick="event.stopPropagation(); toggleClima(${entity}, ${zona})">${ICONS.power}</button>
        </div>
      </div>
    </article>`;
}

function cardMarkup(unit, labels) {
  if (unit.zone === "termostato") return cardDelTermostato(unit, labels);
  /* I due estremi si scrivono qui la prima volta e poi li riscrive
   * `paintCard`: un'unita' che risponde tardi — o che cambia scala passando in
   * Fahrenheit — deve poter correggere la legenda senza rifare la card. */
  const [low, high] = scalaDellaZona(climateReading(unit.entity).attributi, unit.zone);
  const entity = jsArg(unit.entity);
  const zona = jsArg(unit.zone);
  // The family is already in the masthead, so an unassigned unit shows nothing
  // here rather than repeating "Condizionatori" on every card.
  const meta = unit.room;
  return `<article class="dm-cl-card" id="${esc(unit.cardId)}" data-dm-cl="${esc(unit.entity)}"
      data-dm-cl-zone="${esc(unit.zone)}" onclick="apriClimaPopup(${entity}, event)">
      <div class="dm-cl-head">
        <span class="dm-cl-ic" aria-hidden="true">${unit.zone === "caldo" ? ICONS.flame : ICONS.snow}</span>
        <div class="dm-cl-txt">
          <div class="dm-cl-name">${esc(unit.name)}</div>
          ${meta ? `<div class="dm-cl-meta">${esc(meta)}</div>` : ""}
        </div>
        <span class="dm-cl-state"><i aria-hidden="true"></i><span data-dm-cl-state>${esc(labels.off)}</span></span>
      </div>
      <div class="dm-cl-main">
        <div class="dm-cl-target">
          <b data-dm-cl-target>--<span class="dm-cl-deg">°</span></b>
          <span class="dm-cl-cap">${esc(labels.target)}</span>
        </div>
        <svg class="dm-cl-spark" viewBox="0 0 ${SPARK.width} ${SPARK.height}" data-dm-cl-spark hidden aria-hidden="true">
          <path class="dm-cl-spark-area" d=""></path>
          <path class="dm-cl-spark-line" d=""></path>
          <circle class="dm-cl-spark-end" cx="0" cy="0" r="3"></circle>
        </svg>
      </div>
      <div class="dm-cl-rail" aria-hidden="true">
        <span class="dm-cl-bed"></span>
        <span class="dm-cl-fill" data-dm-cl-fill></span>
        <span class="dm-cl-mark" data-dm-cl-mark hidden></span>
        <span class="dm-cl-knob" data-dm-cl-knob hidden></span>
      </div>
      <div class="dm-cl-legend">
        <span data-dm-cl-low>${low}°</span>
        <span>${esc(labels.room)} <b data-dm-cl-ambient>--°</b></span>
        <span data-dm-cl-high>${high}°</span>
      </div>
      <div class="dm-cl-pills">
        <button type="button" class="dm-cl-modo" data-dm-cl-modo hidden><span data-dm-cl-modo-glifo aria-hidden="true"></span><span data-dm-cl-modo-nome></span></button>
        <button type="button" class="dm-cl-timer" data-dm-cl-timer><span aria-hidden="true">⏱</span><span data-dm-cl-timer-testo></span></button>
      </div>
      <div class="dm-cl-valvola" data-dm-cl-valvola hidden aria-hidden="true">
        <span class="dm-cl-valvola-lbl">${esc(t("Valvola", "Valve"))}</span>
        <span class="dm-cl-valvola-rail"><span class="dm-cl-valvola-fill" data-dm-cl-valvola-fill></span></span>
        <span class="dm-cl-valvola-num" data-dm-cl-valvola-testo></span>
      </div>
      <div class="dm-cl-foot">
        <button type="button" class="dm-cl-modes" data-dm-cl-modes aria-label="${esc(labels.modesAria)}"
          onclick="event.stopPropagation(); apriClimaPopup(${entity})">
          ${ICONS.sliders}<span data-dm-cl-mode-cap>${esc(labels.modes)}</span>
        </button>
        <div class="dm-cl-actions">
          <button type="button" class="dm-cl-step" aria-label="${esc(labels.cooler)}"
            onclick="event.stopPropagation(); setTemp(${entity}, 'down', ${zona})">${ICONS.minus}</button>
          <button type="button" class="dm-cl-step" aria-label="${esc(labels.warmer)}"
            onclick="event.stopPropagation(); setTemp(${entity}, 'up', ${zona})">${ICONS.plus}</button>
          <button type="button" class="dm-cl-pwr" data-dm-cl-pwr aria-label="${esc(labels.power)}"
            onclick="event.stopPropagation(); toggleClima(${entity}, ${zona})">${ICONS.power}</button>
        </div>
      </div>
    </article>`;
}

/* ── la stessa card, anche fuori da questa pagina (#11) ──────────────────── */

/* «La tessera del clima nella stanza ha uno stile diverso da quella della
 * pagina Clima.»
 *
 * Vero, ed erano due cose diverse: qui c'e' una card del clima — il numero
 * grande dei gradi, la barra fra il minimo e il massimo, l'ambiente sotto, il
 * meno, il piu' e l'interruttore — e nella stanza c'era la riga che la pagina
 * Stanze da' a QUALUNQUE cosa: pallino, nome, stato, e sotto il pannello dei
 * modi. Non erano due disegni del clima in gara: era questo e la sua assenza.
 *
 * Vince questo, e non per gusto: e' l'unico che risponde senza aprire niente
 * alle quattro domande che uno fa a un condizionatore — a quanto sta, quanto
 * fa in stanza, fra che estremi si muove, e come lo alzo o lo spengo. E ci sta
 * in una griglia di card strette, perche' e' gia' in una: la pagina Clima le
 * mette in fila esattamente come la pagina Stanze.
 *
 * Non una copia somigliante, pero': la copia torna a divergere al primo
 * ritocco, che e' il difetto di partenza. E' questa funzione, chiamata da la'.
 */

/** Il nome della card quando non e' in questa pagina: un id non si ripete. */
const ALTROVE = "--altrove";

/**
 * La card del clima di un'entita', pronta da mettere in un'altra pagina.
 *
 * `stanza: false` toglie la riga della stanza sotto il nome: dentro la pagina
 * di una stanza, ripetere il nome della stanza su ogni card e' rumore. Non e'
 * una seconda versione della card — `cardMarkup` quella riga la salta gia' da
 * se' quando l'unita' non e' assegnata — e' la stessa casella lasciata vuota.
 *
 * Una pompa di calore ha due card qui, una per zona. Fuori di qui no: due card
 * uguali per la stessa macchina, una accanto all'altra, sono la stessa cosa
 * detta due volte. Si sceglie la zona in cui e' accesa adesso, e se e' spenta
 * la prima.
 */
export function laCardDelClima(entity, { stanza = true } = {}) {
  const chiave = clean(entity);
  if (!chiave) return "";
  let unita = [];
  try {
    unita = climateUnits().filter((voce) => voce.entity === chiave);
  } catch (_error) {
    return "";
  }
  if (!unita.length) return "";
  const states = allStates();
  const scelta = unita.find((voce) => climateReading(voce.entity, states).on) || unita[0];
  return cardMarkup(
    {
      ...scelta,
      room: stanza ? scelta.room : "",
      cardId: `${scelta.cardId}${ALTROVE}`,
    },
    copy(),
  );
}

/**
 * Ridipinge le card del clima che stanno dentro `dove`.
 *
 * Si cercano nel documento e non per nome: chi le ha messe li' sa dove sono, e
 * un id per card vorrebbe dire che chi disegna la stanza tiene un elenco di
 * nomi allineato a quello di qui. Torna quante ne ha dipinte, che serve a chi
 * la prova.
 */
export function dipingiLeCardDelClima(dove) {
  if (!dove?.querySelectorAll) return 0;
  const carte = dove.querySelectorAll("[data-dm-cl]");
  if (!carte.length) return 0;
  let unita = [];
  try {
    unita = climateUnits();
  } catch (_error) {
    return 0;
  }
  const labels = copy();
  const states = allStates();
  let dipinte = 0;
  for (const card of carte) {
    const entity = clean(card.dataset.dmCl);
    const zone = clean(card.dataset.dmClZone);
    const unit = unita.find((voce) => voce.entity === entity && voce.zone === zone);
    if (!unit) continue;
    paintCard(card, unit, climateReading(entity, states), labels);
    dipinte += 1;
  }
  return dipinte;
}

/* Per piano, e dentro il piano per stanza — ma la stanza solo quando serve.
 *
 * Si raggruppava per piano soltanto, e la ragione era buona: con un'unita' per
 * stanza un titolo di stanza vuol dire un titolo sopra ogni singola carta, e
 * la stanza sulla carta c'e' gia' scritta.
 *
 * Quella ragione cade quando le unita' per stanza sono piu' d'una: «ho sette
 * termosifoni con valvola smart, ognuna con una o piu' entita' VTherm, quindi
 * almeno si raddoppiano — quattordici o piu' da mostrare. Poterle raggruppare
 * per stanza aiuta a organizzare il contenuto» (#261). Li' il titolo non
 * ripete la carta: dice dove finisce una stanza e comincia l'altra, che dalle
 * carte in fila non si vede.
 *
 * Quindi la stessa regola del piano, che un titolo lo stampa solo se sopra c'e'
 * piu' di un piano: la stanza si intitola quando almeno una tiene piu' di
 * un'unita'. Chi ne ha una per stanza vede esattamente quello che vedeva. */
/* Quale stanza viene prima, secondo la configurazione.
 *
 * L'ordine lo decide chi ci abita, nella scheda Stanze, e la risposta la da'
 * il nucleo: qui si legge soltanto l'elenco salvato. */
function ordineStanze() {
  try {
    return roomOrderRank(section("rooms", readJson("cd_stanze", [])) || []);
  } catch (_error) {
    return () => Number.MAX_SAFE_INTEGER;
  }
}

function floorOf(unit) {
  try {
    return clean(root.cdRoomFloorOf?.(unit.room));
  } catch (_error) {
    return "";
  }
}

/* Il nome di un piano dentro una chiave: «Piano terra» -> «piano-terra». */
function pianoNellaChiave(floor) {
  return (
    String(floor || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "casa"
  );
}

function groupedMarkup(units, labels, zona = "") {
  const groups = new Map();
  for (const unit of units) {
    const floor = floorOf(unit);
    if (!groups.has(floor)) groups.set(floor, []);
    groups.get(floor).push(unit);
  }
  const order = [];
  try {
    const names = root.cdFloorNames?.();
    if (Array.isArray(names)) order.push(...names.map(clean));
  } catch (_error) {}
  const keys = [...groups.keys()].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia < 0 ? 9999 : ia) - (ib < 0 ? 9999 : ib);
  });
  /* Dentro il piano, le stanze nell'ordine scelto in configurazione.
   *
   * Qui non si ordinava affatto: le unita' uscivano nell'ordine in cui erano
   * state configurate. Chi si era messo in fila le stanze — «ho ordinato le
   * stanze ma poi l'ordinamento non me lo ritrovo da nessuna parte, tipo
   * nelle pagine delle luci, clima, tapparelle» — qui non lo ritrovava. */
  const stanza = ordineStanze();
  const conStanze = stanzeDaIntitolare(units);
  return keys
    .map((floor) => {
      const ordinate = groups
        .get(floor)
        .slice()
        .sort((sinistra, destra) => stanza(sinistra.room) - stanza(destra.room));
      const heading =
        floor && keys.length > 1 ? `<div class="dm-cl-floor">🏢 ${esc(floor)}</div>` : "";
      /* Le carte di un piano stanno in un involucro loro, che la griglia non
       * vede (prende le sue colonne e i suoi spazi): in modifica le carte si
       * riordinano dentro il piano e il titolo del piano resta fermo. Prima
       * titoli e carte erano fratelli, e la disposizione non le prendeva. */
      const dentro = (corpo) =>
        `<div class="dm-cl-piano" data-dm-disposizione="${esc(
          `${zona ? `${zona}-` : ""}${pianoNellaChiave(floor)}`,
        )}" data-dm-disp-nome="${esc(floor || t("Le carte", "The cards"))}">${corpo}</div>`;
      if (!conStanze)
        return `${heading}${dentro(ordinate.map((unit) => cardMarkup(unit, labels)).join(""))}`;
      let ultima = null;
      const corpo = ordinate
        .map((unit) => {
          const nome = clean(unit.room);
          const titolo =
            nome && nome !== ultima ? `<div class="dm-cl-room">${esc(nome)}</div>` : "";
          ultima = nome || ultima;
          return `${titolo}${cardMarkup(unit, labels)}`;
        })
        .join("");
      return `${heading}${dentro(corpo)}`;
    })
    .join("");
}

/* Se le stanze meritano un titolo: quando almeno una ne tiene piu' d'una.
 *
 * Con un'unita' per stanza il titolo direbbe quello che la carta dice gia', e
 * raddoppierebbe l'altezza dell'elenco senza aggiungere niente. */
export function stanzeDaIntitolare(units) {
  const conta = new Map();
  for (const unit of Array.isArray(units) ? units : []) {
    const nome = clean(unit?.room);
    if (!nome) continue;
    conta.set(nome, (conta.get(nome) || 0) + 1);
  }
  for (const quante of conta.values()) if (quante > 1) return true;
  return false;
}

/* ── rendering ────────────────────────────────────────────────────────── */

function ensureSkeleton(host, labels) {
  if (host.querySelector(":scope > .dm-cl-shell")) return false;
  const backButton = host.querySelector(":scope > .back-home-btn");
  host.innerHTML = skeletonMarkup(labels);
  // The back arrow belongs to the page, not to the shell: put it back on top.
  if (backButton) host.insertBefore(backButton, host.firstChild);
  return true;
}

function signature(units) {
  return JSON.stringify(
    units.map((unit) => [unit.entity, unit.name, unit.room, unit.zone, unit.valvola || ""]),
  );
}

/* La firma dice cosa c'e' DENTRO la griglia, non cosa ci abbiamo scritto una
 * volta.
 *
 * Erano due cose diverse, e la differenza si paga tutta insieme: la firma
 * stava su una proprieta' del nodo, e bastava che qualcun altro ne
 * riscrivesse il contenuto — il disegno storico del guscio, un pezzo di
 * editor, qualunque mano che passi di li' — perche' quella proprieta'
 * restasse a dire «gia' fatto» sopra una griglia svuotata. Da quel momento
 * non si ridisegnava piu' niente: «l'elenco sparisce e non torna, nemmeno
 * tornando sulla linguetta di partenza» (#541).
 *
 * Contare i figli non dice CHI ha svuotato la griglia — quello resta da
 * trovare — ma toglie a chiunque lo faccia il potere di renderlo definitivo:
 * al giro dopo la griglia si riscrive da sola. */
function syncGrid(grid, units, labels, fuori = []) {
  const current = `${signature(units)}|${signature(fuori)}`;
  if (grid._dmClimaSig === current && grid._dmClimaFigli === grid.childElementCount) return false;
  grid.innerHTML = units.length
    ? groupedMarkup(units, labels, grid.dataset.dmClZone || "")
    : fuori.length
      ? seasonEmptyMarkup(grid.dataset.dmClZone, fuori, labels)
      : emptyMarkup(grid.dataset.dmClZone, labels);
  grid._dmClimaSig = current;
  grid._dmClimaFigli = grid.childElementCount;
  return true;
}

function visibleZone() {
  if (doc?.querySelector(".clima-zone-termostato.show")) return "termostato";
  return doc?.querySelector(".clima-zone-caldo.show") ? "caldo" : "freddo";
}

/* «Flag per invertire i dati della card: target sotto al posto di ambiente,
 * ambiente sopra al posto di target» — c'e' chi guarda la card per sapere
 * quanti gradi FA la stanza, non quanti ne chiede. Il flag e' uno per la
 * sezione, vive in `cd_clima_inverti_card` e viaggia con la configurazione. */
function cartaInvertita() {
  try {
    return root.localStorage?.getItem?.("cd_clima_inverti_card") === "1";
  } catch (_errore) {
    return false;
  }
}

/* Da che parte sta un'unita' accesa, per il colore e l'icona della card
 * (#618): «quando e' in raffrescamento il colore e' giusto, durante il
 * riscaldamento un colore piu' caldo tipo ambra o rosso». La zona dice dove
 * sta la card — un condizionatore sta sempre fra i freddi — ma il colore dice
 * cosa fa l'unita': il fuoco e l'ambra quando scalda, il fiocco e l'azzurro
 * quando raffresca. Spenta, la zona. */
export function versoDellaCard(zone, reading) {
  if (zone === "termostato") return "termostato";
  if (!reading?.on) return zone === "caldo" ? "caldo" : "freddo";
  return climaScalda({ stato: reading.mode, azione: reading.action, zona: zone })
    ? "caldo"
    : "freddo";
}

function paintVerso(card, zone, reading) {
  const verso = versoDellaCard(zone, reading);
  if (card.dataset.dmClVerso === verso) return;
  card.dataset.dmClVerso = verso;
  const icona = card.querySelector(".dm-cl-head > .dm-cl-ic");
  if (icona && verso !== "termostato")
    icona.innerHTML = verso === "caldo" ? ICONS.flame : ICONS.snow;
}

function paintCard(card, unit, reading, labels) {
  const zone = unit.zone;
  card.classList.toggle("is-on", reading.on);
  card.dataset.dmClMode = reading.on ? reading.mode : "off";
  paintVerso(card, zone, reading);

  const stateChip = card.querySelector("[data-dm-cl-state]");
  /* Coi watt accanto, quando c'e' una presa a dirli (#490): chi ha messo la
   * soglia vede il numero su cui l'ha messa, e capisce al volo perche' la card
   * dice spento mentre il termostato dice freddo. */
  if (stateChip) {
    const parola = stateLabel(reading, zone, labels);
    stateChip.textContent =
      reading.watt === null ? parola : `${parola} · ${laPotenzaInParole(reading.watt)}`;
  }

  if (zone === "termostato") {
    paintTermostato(card, unit, reading, labels);
    return;
  }

  /* Col flag acceso il numero grande e' l'ambiente e la riga piccola il
   * target; le didascalie seguono i numeri, o direbbero il falso. */
  const invertita = cartaInvertita();
  /* L'obiettivo appena chiesto col meno o col piu', finche' Home Assistant
   * non lo conferma: due tocchi di fila fanno un grado, non due volte lo
   * stesso mezzo grado. E' la stessa memoria del popup. */
  const obiettivo = obiettivoDaMostrare({ entity: unit.entity, target: reading.target });
  const grande = invertita ? reading.ambient : obiettivo;
  const piccolo = invertita ? obiettivo : reading.ambient;
  const target = card.querySelector("[data-dm-cl-target]");
  if (target) {
    target.innerHTML =
      grande === null
        ? `--<span class="dm-cl-deg">°</span>`
        : `${Math.round(grande * 10) / 10}<span class="dm-cl-deg">°</span>`;
  }
  const didascalia = card.querySelector(".dm-cl-cap");
  if (didascalia) didascalia.textContent = invertita ? labels.room : labels.target;

  const ambient = card.querySelector("[data-dm-cl-ambient]");
  if (ambient) {
    ambient.textContent = piccolo === null ? "--°" : `${piccolo.toFixed(1)}°`;
    const parola = ambient.parentElement?.firstChild;
    if (parola && parola.nodeType === 3)
      parola.nodeValue = `${invertita ? labels.target : labels.room} `;
  }

  const caption = card.querySelector("[data-dm-cl-mode-cap]");
  if (caption) caption.textContent = modeCaption(reading, labels);

  /* La scala della card, adesso: la dichiara l'unita' — una pompa di calore
   * che manda acqua a settanta gradi dice quaranta e settanta — e solo se non
   * la dichiara resta quella della famiglia. */
  const scala = scalaDellaCard(reading, zone);
  const estremoBasso = card.querySelector("[data-dm-cl-low]");
  if (estremoBasso) estremoBasso.textContent = `${gradoScritto(scala[0])}°`;
  const estremoAlto = card.querySelector("[data-dm-cl-high]");
  if (estremoAlto) estremoAlto.textContent = `${gradoScritto(scala[1])}°`;

  const targetRatio = ratio(obiettivo, scala);
  const fill = card.querySelector("[data-dm-cl-fill]");
  const knob = card.querySelector("[data-dm-cl-knob]");
  if (fill) fill.style.width = targetRatio === null ? "0%" : `${(targetRatio * 100).toFixed(1)}%`;
  if (knob) {
    knob.hidden = targetRatio === null;
    if (targetRatio !== null) knob.style.left = `${(targetRatio * 100).toFixed(1)}%`;
  }
  const ambientRatio = ratio(reading.ambient, scala);
  const mark = card.querySelector("[data-dm-cl-mark]");
  if (mark) {
    mark.hidden = ambientRatio === null;
    if (ambientRatio !== null) mark.style.left = `${(ambientRatio * 100).toFixed(1)}%`;
  }

  paintValvola(card, unit, reading);
  paintModo(card, unit);
  paintTimer(card, unit, reading, labels);
  paintSpark(card, unit, reading);
}

/* ── il termostato a coppia: il caldo e il freddo, insieme ─────────────── */

/* La coppia appena mandata e non ancora confermata, per entita'.
 *
 * Chi tocca tre volte il piu' del caldo vuole tre mezzi gradi: senza memoria
 * ogni tocco ripartiva dal numero che Home Assistant non aveva ancora
 * aggiornato, e i tre tocchi mandavano tre volte lo stesso 22,5. Qui la coppia
 * mandata vale finche' Home Assistant non dice la stessa cosa — o per qualche
 * secondo, se non lo dice mai: un comando rifiutato non deve lasciare sulla
 * card un numero che il termostato non ha. Lo stesso fa il muro con la sua
 * attesa. */
const ATTESA_DELLA_COPPIA = 4000;
const coppieInAttesa = (state.coppieInAttesa ||= new Map());

/**
 * La coppia di un termostato come la card la deve mostrare: quella che Home
 * Assistant pubblica, o quella appena mandata se non e' ancora arrivata.
 *
 * `null` se i due numeri non ci sono: un termostato che dichiara la coppia e
 * non la pubblica (spesso nei primi secondi dopo l'avvio) mostra «--» e i
 * suoi tasti non mandano niente.
 */
export function coppiaDellaCard(entity, attributi, adesso = Date.now()) {
  const vera = coppiaDelTermostato(attributi);
  const chiave = clean(entity);
  const attesa = coppieInAttesa.get(chiave);
  if (!attesa) return vera;
  const confermata =
    vera && Math.abs(vera.basso - attesa.basso) < 0.05 && Math.abs(vera.alto - attesa.alto) < 0.05;
  if (confermata || adesso > attesa.scade || !vera) {
    coppieInAttesa.delete(chiave);
    return vera;
  }
  return Object.freeze({ ...vera, basso: attesa.basso, alto: attesa.alto });
}

/* I due numeri, l'ambiente e le modalita' della card del termostato. I tasti
 * a fine corsa si spengono: il piu' del caldo quando il caldo ha raggiunto il
 * freddo (Home Assistant rifiuta un basso sopra l'alto) o il massimo
 * dichiarato, e cosi' via. */
function paintTermostato(card, unit, reading, labels) {
  const coppia = coppiaDellaCard(unit.entity, reading.attributi);
  const scala = scalaDichiarata(reading.attributi);
  card.dataset.dmClObiettivi = coppia ? "entrambi" : "nessuno";
  for (const riga of card.querySelectorAll("[data-dm-cl-estremo]")) {
    const estremo = riga.dataset.dmClEstremo;
    const valore = coppia ? coppia[estremo] : null;
    scriviSeCambia(
      riga.querySelector("[data-dm-cl-estremo-val]"),
      `${valore === null ? "--" : gradoScritto(valore)}<span class="dm-cl-deg">°</span>`,
    );
    for (const tasto of riga.querySelectorAll("[data-dm-cl-passo]")) {
      const fermo =
        !coppia ||
        !coppiaSpostata(coppia, estremo, Number(tasto.dataset.dmClVerso), {
          passo: reading.passo,
          scala,
        });
      if (tasto.disabled !== fermo) tasto.disabled = fermo;
    }
  }
  const ambient = card.querySelector("[data-dm-cl-ambient]");
  if (ambient)
    ambient.textContent = reading.ambient === null ? "--°" : `${reading.ambient.toFixed(1)}°`;
  const caption = card.querySelector("[data-dm-cl-mode-cap]");
  if (caption) caption.textContent = modeCaption(reading, labels);
  paintModo(card, unit);
  paintTimer(card, unit, reading, labels);
}

/**
 * Un passo del meno o del piu' di UNO dei due numeri della card del
 * termostato: `estremo` e' «basso» (il caldo) o «alto» (il freddo).
 *
 * Parte sempre la coppia intera — Home Assistant, a chi lavora coi due numeri,
 * rifiuta una chiamata che ne porta uno solo — col passo dell'unita', dentro
 * il suo minimo e il suo massimo, e senza che il caldo scavalchi il freddo.
 * A fine corsa non parte niente. Torna i dati mandati, o `null`.
 */
export function muoviLEstremo(entity, estremo, verso) {
  const chiave = clean(entity);
  if (!chiave || (estremo !== "basso" && estremo !== "alto")) return null;
  const reading = climateReading(chiave);
  const coppia = coppiaDellaCard(chiave, reading.attributi);
  const dati = coppia
    ? coppiaSpostata(coppia, estremo, verso, {
        passo: reading.passo,
        scala: scalaDichiarata(reading.attributi),
      })
    : null;
  if (!dati) return null;
  root.navigator?.vibrate?.(10);
  coppieInAttesa.set(chiave, {
    basso: dati.target_temp_low,
    alto: dati.target_temp_high,
    scade: Date.now() + ATTESA_DELLA_COPPIA,
  });
  chiamaClima(chiave, "set_temperature", dati);
  ridipingiIlTermostato(chiave);
  return dati;
}

/* Il numero nuovo si vede subito, dovunque ci sia la card di quell'entita':
 * nella pagina Clima e nella pagina di una stanza. */
function ridipingiIlTermostato(entita) {
  try {
    const carte = doc?.querySelectorAll?.("[data-dm-cl]") || [];
    const dove = new Set();
    for (const card of carte) if (card.dataset.dmCl === entita) dove.add(card.parentElement);
    for (const genitore of dove) dipingiLeCardDelClima(genitore);
  } catch (_error) {}
}

/* Il tocco su uno dei quattro tasti della card del termostato. Si ascolta in
 * discesa come le pastiglie, perche' la card intera apre la finestra. */
function passoDelTermostato(event) {
  const tasto = event.target?.closest?.("[data-dm-cl-passo]");
  if (!tasto) return false;
  event.preventDefault();
  event.stopPropagation();
  if (tasto.disabled) return true;
  const entita = clean(tasto.dataset.dmClEnt || tasto.closest("[data-dm-cl]")?.dataset?.dmCl);
  muoviLEstremo(entita, tasto.dataset.dmClPasso, Number(tasto.dataset.dmClVerso) || 0);
  return true;
}

/* ── i due obiettivi fuori dalla card: il passo storico e la finestra ───── */

/* La zona da cui si guarda un'entita' quando chi chiama non la dice: la
 * finestra del Clima e il passo storico non sanno da che card arrivano. Sulla
 * pagina Clima e' la zona in vista; altrove quella dell'unita' accesa, come
 * sceglie `laCardDelClima`, o la prima. */
function zonaDiPartenza(entity) {
  if (climaInVista()) return visibleZone();
  try {
    const unita = climateUnits().filter((voce) => voce.entity === clean(entity));
    const states = allStates();
    return (unita.find((voce) => climateReading(voce.entity, states).on) || unita[0])?.zone || "";
  } catch (_error) {
    return "";
  }
}

/* Quale obiettivo muove un meno o un piu' che non dice quale: quello che la
 * modalita' rende vero, o in automatico quello di partenza. */
function estremoDellaCard(reading, zone) {
  return obiettivoDaMuovere(
    reading?.obiettivi,
    "",
    estremoDiPartenza({ azione: reading?.action, zona: zone }),
  );
}

/**
 * Un passo del meno o del piu' che non dice quale dei due numeri muovere —
 * il `setTemp()` del guscio, il `cpSetTemp()` della finestra — su un
 * termostato coi due obiettivi.
 *
 * La card del termostato non passa di qui: ha un meno e un piu' per numero.
 * Ma `setTemp()` e `cpSetTemp()` li chiama anche chi c'era prima (il runtime
 * storico, le scorciatoie), e il loro passo, che conosce solo `temperature`,
 * mandato a uno di questi termostati e' proprio l'errore da non fare.
 *
 * Torna `false` per chi ne ha uno solo — e allora il passo resta quello di
 * sempre — e `true` per chi ne ha due, anche quando a fine corsa non parte
 * niente. Partono sempre tutti e due i numeri.
 */
export function muoviIlClimaDoppio(entity, verso, zona = "") {
  const chiave = clean(entity);
  if (!chiave) return false;
  const reading = climateReading(chiave);
  if (!reading.obiettivi?.doppio) return false;
  const quale = estremoDellaCard(reading, clean(zona) || zonaDiPartenza(chiave));
  root.navigator?.vibrate?.(10);
  const dati = coppiaSpostata(reading.obiettivi, quale, verso, {
    passo: reading.passo,
    scala: scalaDichiarata(reading.attributi),
  });
  if (dati) chiamaClima(chiave, "set_temperature", dati);
  return true;
}

/* I gradi in cima alla finestra del Clima.
 *
 * Il guscio scrive `temperature` col punto («20.5°») e basta: a un termostato
 * col caldo e il freddo dava «--°», e la prima versione di questa finestra
 * scriveva la coppia grande in cima e di nuovo, coi suoi passi, nel pannello.
 * Adesso la testata dice l'obiettivo una volta sola:
 *
 *   - un numero solo: grande, con la virgola della lingua, e il meno e il piu'
 *     del guscio accanto;
 *   - due numeri: «Minima (caldo)» e «Massima (freddo)», ognuno col suo meno e
 *     il suo piu' — il paio grande del guscio, che non direbbe quale muove, si
 *     toglie;
 *   - nessun numero (una ventola, un deumidificatore, un'unita' che non
 *     risponde): niente obiettivo, resta la riga «adesso». */
function gradiNellaFinestra(finestra, info) {
  const casella = doc?.getElementById?.("cp-temp-val");
  const testata = finestra?.querySelector?.(".clima-temp-display");
  if (!casella || !testata) return false;
  if (finestra.dataset.dmCpfObiettivo !== info.obiettivo)
    finestra.dataset.dmCpfObiettivo = info.obiettivo;
  let coppia = testata.querySelector("[data-dm-cpf-coppia]");
  if (info.obiettivo !== "doppio") {
    if (casella.dataset.dmClDoppio) delete casella.dataset.dmClDoppio;
    if (finestra.dataset.dmClDoppio) delete finestra.dataset.dmClDoppio;
    coppia?.remove();
    if (info.obiettivo === "singolo") {
      /* Passa dal delegato: il nodo e' del guscio, e senza cartello il suo
       * `setTxt` ci riscriverebbe sopra «20.5°» col punto. */
      scriviSeCambia(casella, esc(gradiScritti(info.gradi)));
    }
    return false;
  }
  casella.dataset.dmClDoppio = "entrambi";
  finestra.dataset.dmClDoppio = "entrambi";
  if (!coppia) {
    coppia = doc.createElement("div");
    coppia.className = "dm-cpf-coppia";
    coppia.setAttribute("data-dm-cpf-coppia", "");
    testata.querySelector("[data-dm-cpf-ora]")?.after(coppia);
    if (!coppia.isConnected) testata.append(coppia);
  }
  scriviSeCambia(coppia, info.coppia);
  return true;
}

/* La modalita' del riscaldamento (#362): la pastiglia, e il tocco se si puo'.
 *
 * «Io ho TADO e due modalita' HOME e AWAY ma altri potrebbero avere altre
 * modalita', tipo HOLIDAY, BOOST.» Senza entita' configurata la pastiglia non
 * c'e': non e' una riga vuota da riempire, e' una cosa che quella casa non ha.
 * Con un sensore si legge e basta — un sensore che dice HOME non si puo'
 * mettere su AWAY, e una pastiglia che si preme senza fare niente e' peggio di
 * una pastiglia che non si preme. */
function paintModo(card, unit) {
  const pastiglia = card.querySelector("[data-dm-cl-modo]");
  if (!pastiglia) return;
  if (!unit.modo) {
    pastiglia.hidden = true;
    return;
  }
  const lettura = letturaDelModo(unit.modo, resolvedState(unit.modo, allStates()), activeLocale());
  pastiglia.hidden = !lettura.disponibile;
  if (!lettura.disponibile) return;
  scriviSeCambia(pastiglia.querySelector("[data-dm-cl-modo-glifo]"), lettura.glifo);
  scriviSeCambia(pastiglia.querySelector("[data-dm-cl-modo-nome]"), lettura.nome);
  pastiglia.dataset.dmClModoFamiglia = lettura.famiglia || "";
  pastiglia.dataset.dmClModoEnt = lettura.entita;
  pastiglia.disabled = !lettura.cambiabile;
  pastiglia.setAttribute("aria-label", lettura.nome);
  pastiglia.title = lettura.cambiabile
    ? t("Tocca per cambiare modalità", "Tap to change the mode")
    : lettura.nome;
}

/* Il conto alla rovescia (#364).
 *
 * La pastiglia dice tre cose diverse a seconda di dove siamo: quanto manca se
 * un timer c'e', quanto durera' l'accensione se l'unita' e' spenta e una
 * durata e' configurata, e niente del tutto se non c'e' ne' l'una ne' l'altra.
 * Un'unita' accesa senza timer la offre lo stesso: «utile spesso di notte o
 * per accensioni a spot» vuol dire anche a unita' gia' accesa. */
function paintTimer(card, unit, reading, labels) {
  const pastiglia = card.querySelector("[data-dm-cl-timer]");
  if (!pastiglia) return;
  const scadenza = scadenzaDi(unit.entity);
  const conto = contoAllaRovescia(scadenza, Date.now(), activeLocale());
  const armato = Boolean(conto);
  /* Senza durata configurata la pastiglia compare solo a unita' accesa: su una
   * card spenta e mai configurata sarebbe un tasto che non racconta niente. */
  pastiglia.hidden = !armato && !unit.minuti && !reading.on;
  pastiglia.dataset.dmClTimerOn = armato ? "true" : "false";
  pastiglia.dataset.dmClTimerEnt = unit.entity;
  const testo = armato ? conto : labels.timerOff;
  scriviSeCambia(pastiglia.querySelector("[data-dm-cl-timer-testo]"), testo);
  pastiglia.setAttribute("aria-label", testo);
}

/* La valvola termostatica (#300): quanto e' aperta e quanto chiusa, dalla
 * sua entita' o dagli attributi dell'unita'. Senza niente la riga non c'e'. */
function paintValvola(card, unit, reading) {
  const riga = card.querySelector("[data-dm-cl-valvola]");
  if (!riga) return;
  const valvola = letturaValvola({
    stato: unit.valvola ? resolvedState(unit.valvola, allStates()) : null,
    attributi: reading?.attributi,
  });
  riga.hidden = !valvola;
  riga.setAttribute("aria-hidden", valvola ? "false" : "true");
  if (!valvola) return;
  const fill = riga.querySelector("[data-dm-cl-valvola-fill]");
  if (fill) fill.style.width = `${valvola.aperta}%`;
  const testo = riga.querySelector("[data-dm-cl-valvola-testo]");
  if (testo)
    testo.textContent = `${t(`${valvola.aperta}% aperta`, `${valvola.aperta}% open`)} · ${t(
      `${valvola.chiusa}% chiusa`,
      `${valvola.chiusa}% closed`,
    )}`;
  riga.dataset.dmAperta = String(valvola.aperta);
}

function paintSpark(card, unit, reading) {
  const svg = card.querySelector("[data-dm-cl-spark]");
  if (!svg) return;
  const changed = pushSample(unit.entity, reading.ambient);
  const series = state.history.get(unit.entity) || [];
  const path = filoFraMinimoEMassimo(series);
  if (!path) {
    svg.hidden = true;
    return;
  }
  svg.hidden = false;
  if (!changed && svg.dataset.dmClDrawn === String(series.length)) return;
  svg.dataset.dmClDrawn = String(series.length);
  svg.querySelector(".dm-cl-spark-area")?.setAttribute("d", path.area);
  svg.querySelector(".dm-cl-spark-line")?.setAttribute("d", path.line);
  const end = svg.querySelector(".dm-cl-spark-end");
  if (end) {
    end.setAttribute("cx", path.end[0].toFixed(1));
    end.setAttribute("cy", path.end[1].toFixed(1));
  }
}

function paintSummary(shell, units, states, labels) {
  const zone = zoneWithUnits(units, visibleZone());
  // A page that opens on a zone nobody configured shows an empty grid: put it
  // on the zone that has something, through the runtime's own switch so the
  // two grids and the two buttons stay in step with it.
  if (zone !== visibleZone()) {
    try {
      root.setClimaPageMode?.(zone, true);
    } catch (_error) {}
  }
  const inZone = units.filter((unit) => unit.zone === zone);
  const readings = inZone.map((unit) => climateReading(unit.entity, states));
  const running = readings.filter((reading) => reading.inFunzione).length;
  const ambient = readings.map((reading) => reading.ambient).filter((value) => value !== null);

  const runningEl = shell.querySelector("[data-dm-cl-running]");
  if (runningEl) runningEl.innerHTML = `${running}<small> / ${inZone.length}</small>`;
  /* Le card che la stagione tiene fuori non spariscono in silenzio: chi ha
   * configurato otto termosifoni e a luglio ne vede zero deve leggere perche',
   * o pensa di aver perso la configurazione — ed e' esattamente la paura che
   * questa plancia si porta dietro da mesi. */
  const fuoriEl = shell.querySelector("[data-dm-cl-fuori]");
  if (fuoriEl) {
    const quante = state.fuoriStagione;
    fuoriEl.hidden = !quante;
    if (quante) scriviSeCambia(fuoriEl, `🗓️ ${labels.fuoriStagione(quante)}`);
  }
  const averageEl = shell.querySelector("[data-dm-cl-average]");
  if (averageEl) {
    averageEl.textContent = ambient.length
      ? `${(ambient.reduce((sum, value) => sum + value, 0) / ambient.length).toFixed(1)}°`
      : "--°";
  }
  /* La caldaia configurata dice come sta anche qui, non solo sotto il meteo:
   * accesa (e da quanto) o spenta. Senza caldaia la casella non esiste, e
   * nella zona Freddo nemmeno: «lo stato caldaia lo devi inserire solo nella
   * sezione caldo» — fra i condizionatori non c'entra niente. */
  const caldaiaEl = shell.querySelector("[data-dm-cl-caldaia]");
  if (caldaiaEl) {
    let caldaie = [];
    try {
      if (zone === "caldo") caldaie = statiDelleCaldaie();
    } catch (_error) {}
    /* Una casella per macchina — «la doppia caldaia va inserita anche nella
     * sezione clima». La prima e' quella disegnata qui sopra, le altre sono
     * sue copie: la forma la decide un posto solo, e con una caldaia sola
     * resta esattamente la testata di prima. Quella del guscio non si toglie
     * mai, che e' lo stampo da cui nascono le altre: si nasconde. */
    const caselle = [...shell.querySelectorAll("[data-dm-cl-caldaia]")];
    while (caselle.length < caldaie.length) {
      const copia = caldaiaEl.cloneNode(true);
      caselle.at(-1).after(copia);
      caselle.push(copia);
    }
    for (const avanzata of caselle.splice(Math.max(1, caldaie.length))) avanzata.remove();
    caselle.forEach((casella, indice) => {
      const caldaia = caldaie[indice];
      casella.hidden = !caldaia;
      if (!caldaia) return;
      const nomeEl = casella.querySelector("[data-dm-cl-caldaia-nome]");
      if (nomeEl) nomeEl.textContent = caldaia.nome || t("Caldaia", "Boiler");
      const statoEl = casella.querySelector("[data-dm-cl-caldaia-stato]");
      if (statoEl) {
        const da = caldaia.da;
        statoEl.textContent = !caldaia.noto
          ? "--"
          : caldaia.acceso
            ? `${t("Accesa", "On")}${da ? ` · ${t(`da ${da}`, `for ${da}`)}` : ""}`
            : t("Spenta", "Off");
        statoEl.style.color = caldaia.noto && caldaia.acceso ? "#f97316" : "";
      }
    });
  }
  /* Il report si apre solo se c'e' qualcosa da raccontare. */
  const reportEl = shell.querySelector("[data-dm-rcl-apri]");
  if (reportEl) reportEl.hidden = !units.length;
  /* Scritto sul guscio, per il CSS: con una zona sola il commutatore resta se
   * c'e' il Report. Prima lo diceva un `:has()`, che le WebView vecchie non
   * leggono — e con lui cadeva anche la regola accanto. */
  const conReport = units.length ? "1" : "0";
  if (shell.dataset.dmClReport !== conReport) shell.dataset.dmClReport = conReport;
  const subtitle = shell.querySelector("[data-dm-cl-sub]");
  if (subtitle) {
    const family =
      zone === "caldo"
        ? labels.radiators
        : zone === "termostato"
          ? labels.thermostats
          : labels.coolers;
    const count = inZone.length === 1 ? labels.unitsOne : labels.units(inZone.length);
    subtitle.textContent = inZone.length ? `${family} · ${count}` : family;
  }
  for (const button of shell.querySelectorAll("[data-dm-cl-bulk]")) {
    const wantsOn = button.dataset.dmClBulk === "on";
    button.disabled = wantsOn ? running === inZone.length : running === 0;
  }
  for (const badge of shell.querySelectorAll("[data-dm-cl-count]")) {
    badge.textContent = String(
      units.filter((unit) => unit.zone === badge.dataset.dmClCount).length,
    );
  }
  paintZoneTabs(shell, units);
  paintLaLinguettaDelFreddo(shell, units, labels);
  shell.dataset.dmClZone = zone;
}

/* La linguetta dei condizionatori dice cosa fanno (#618).
 *
 * «Idem nella barra: migliorare la dicitura e l'icona in base a cio' che
 * e'». Un condizionatore sta sempre nella linguetta del freddo, e d'inverno
 * la linguetta diceva «❄ Freddo» sopra tre unita' che scaldavano. Adesso:
 * nessuna accesa che scalda, «Freddo» col fiocco come sempre; tutte quelle
 * accese che scaldano, «Riscaldamento» col fuoco e l'ambra; un po' e un po',
 * «Caldo e freddo» col termometro. */
export function facciaDeiCondizionatori(letture) {
  const accese = (Array.isArray(letture) ? letture : []).filter((lettura) => lettura?.on);
  const scaldano = accese.filter((lettura) =>
    climaScalda({ stato: lettura.mode, azione: lettura.action, zona: "freddo" }),
  ).length;
  if (!scaldano) return "freddo";
  return scaldano === accese.length ? "caldo" : "misto";
}

function paintLaLinguettaDelFreddo(shell, units, labels) {
  const tab = shell.querySelector("#clima-page-mode-freddo");
  if (!tab) return;
  const faccia = facciaDeiCondizionatori(
    units.filter((unit) => unit.zone === "freddo").map((unit) => climateReading(unit.entity)),
  );
  if (tab.dataset.dmClVerso === faccia) return;
  tab.dataset.dmClVerso = faccia;
  const icona = tab.querySelector(".dm-cl-tab-ic");
  const testo = tab.querySelector(".dm-cl-tab-tx");
  if (icona)
    icona.innerHTML =
      faccia === "caldo" ? ICONS.flame : faccia === "misto" ? ICONS.thermo : ICONS.snow;
  if (testo)
    testo.textContent =
      faccia === "caldo"
        ? t("Riscaldamento", "Heating")
        : faccia === "misto"
          ? t("Caldo e freddo", "Heating & cooling")
          : labels.cold;
}

/* Only the zones that have something in them.
 *
 * The page always offered both Freddo and Caldo, so a house with only air
 * conditioners had a Caldo tab that opened on nothing, and one with only
 * radiators a Freddo tab that did the same. A zone with no unit configured
 * takes its tab with it, and when a single zone is left the switch goes too:
 * there is nothing to switch between. The buttons stay in the document, with
 * their ids and their handler, because `setClimaPageMode()` writes to them. */
function paintZoneTabs(shell, units) {
  let configured = 0;
  // Only the buttons: the two grids carry the same attribute, and counting them
  // as well meant every house looked like it had both zones.
  for (const tab of shell.querySelectorAll(".clima-page-mode-btn[data-dm-cl-zone]")) {
    const zone = tab.dataset.dmClZone;
    const has = units.some((unit) => unit.zone === zone);
    if (has) configured += 1;
    const value = has ? "false" : "true";
    if (tab.dataset.dmClEmpty !== value) tab.dataset.dmClEmpty = value;
    /* La linguetta scelta lo dice anche a chi non vede.
     *
     * `setClimaPageMode()` del guscio sposta le classi `active-freddo` e
     * `active-caldo`, e basta: lo stato per l'accessibilita' restava quello
     * scritto al disegno — Freddo scelto per sempre. Qui sta accanto alle
     * altre due cose che la linguetta sa di se', e arriva dopo il guscio
     * perche' il richiamo passa da `wrapFunction`. Sono linguette (`tab`),
     * e col Report aperto la scelta e' il Report, non la zona. */
    const scelta = String(
      tab.classList.contains(`active-${zone}`) && !shell.hasAttribute("data-dm-rcl-aperto"),
    );
    if (tab.getAttribute("aria-selected") !== scelta) tab.setAttribute("aria-selected", scelta);
    if (tab.hasAttribute("aria-pressed")) tab.removeAttribute("aria-pressed");
  }
  // Marked on the shell, which the render keeps, and not on the switch, which a
  // rebuild replaces.
  const zones = String(configured);
  if (shell.dataset.dmClZones !== zones) shell.dataset.dmClZones = zones;
}

/* The zone on screen has to be one that exists: a house with radiators only
 * opened on Freddo, which is empty, and the page looked broken until the user
 * found the other tab. */
function zoneWithUnits(units, current) {
  if (units.some((unit) => unit.zone === current)) return current;
  /* La linguetta ricordata non c'e' piu' — la «Termostato» se ne va con
   * l'ultimo termostato a coppia, e una zona resta vuota quando la stagione
   * la svuota: si va sulla prima che ha qualcosa, nell'ordine delle
   * linguette, e se non ne ha nessuna si resta dove si era. */
  return ZONE_DEL_CLIMA.find((zone) => units.some((unit) => unit.zone === zone)) || current;
}

/* La pagina Clima si dipinge quando si vede.
 *
 * `updateClimaCards` del guscio — che qui e' l'intero renderClimate — gira
 * dentro ogni `render()`, cioe' a ogni cambio di stato di casa: la pagina
 * Clima veniva ridipinta per intero mentre si guardava la Home, e con lei il
 * riepilogo, le linguette, le scintille. Da un'altra pagina non c'e' niente
 * da vedere: si torna subito, e si dipinge quando la pagina si apre — con il
 * ridisegno da capo, se nel frattempo qualcuno lo aveva chiesto. `force` e'
 * per chi deve dipingere a pagina chiusa e sa perche'. */
export function climaInVista() {
  return Boolean(doc?.getElementById?.("page-clima")?.classList?.contains("active"));
}

export function renderClimate({ rebuild = false, force = false } = {}) {
  const host = doc?.getElementById?.("page-clima");
  if (!host) return false;
  if (!force && !climaInVista()) {
    if (rebuild) state.ridisegnoRimandato = true;
    return false;
  }
  if (state.ridisegnoRimandato) {
    rebuild = true;
    state.ridisegnoRimandato = false;
  }
  const labels = copy();
  ensureSkeleton(host, labels);
  const shell = host.querySelector(":scope > .dm-cl-shell");
  if (!shell) return false;

  const tutte = climateUnits();
  /* Chi e' di stagione, e chi no (#365).
   *
   * «Condizionatore solo maggio-settembre, termosifoni ottobre-aprile.» La
   * regola sta nel nucleo; qui si porta soltanto la risposta a «questa e'
   * accesa?», che il nucleo non puo' sapere. Un'unita' accesa resta in pagina
   * per quanto sia fuori stagione: nasconderla vorrebbe dire non poterla piu'
   * spegnere, e il primo di ottobre e' esattamente il giorno in cui serve. */
  const statiOra = allStates();
  const stagione = chiSiVede(tutte, {
    adesso: new Date(),
    accesa: (unita) => climateReading(unita.entity, statiOra).on,
  });
  const units = state.mostraFuoriStagione ? tutte : stagione.dentro;
  const fuori = state.mostraFuoriStagione ? [] : stagione.fuori;
  state.fuoriStagione = fuori.length;
  /* Marcato qui, sul guscio che questa passata ha in mano: `paintSummary` puo'
   * mandare la pagina sull'altra zona, e di li' riparte un disegno.
   *
   * Ma non riparte DENTRO questo: `wrapFunction` rimanda il richiamo a un
   * microtask, cosi' il giro nuovo comincia quando questo e' finito — e non
   * rifa' nemmeno il guscio, che `ensureSkeleton` rifa' solo se non c'e'. La
   * prima stesura di questa riga diceva il contrario, e una segnalazione ci si
   * e' appoggiata per spiegare le card sparite (#541): quella rientranza non
   * esiste, e le card non spariscono — la prova sta in
   * `e2e/il-clima-non-si-svuota-cambiando-linguetta.spec.js`. */
  paintZoneTabs(shell, units);
  for (const zone of ZONE_DEL_CLIMA) {
    const grid = doc.getElementById(`clima-grid-${zone}`);
    if (!grid) continue;
    grid.dataset.dmClZone = zone;
    if (rebuild) grid._dmClimaSig = "";
    syncGrid(
      grid,
      units.filter((unit) => unit.zone === zone),
      labels,
      fuori.filter((unit) => unit.zone === zone),
    );
  }

  const states = allStates();
  for (const unit of units) {
    const card = doc.getElementById(unit.cardId);
    if (card) paintCard(card, unit, climateReading(unit.entity, states), labels);
  }
  paintSummary(shell, units, states, labels);
  dipingiLaVentilazione(shell, states);
  dipingiIDeumidificatori(shell, states);
  return true;
}

/* La ventilazione meccanica (#371).
 *
 * La pagina ha un padrone solo, ed e' questo: il markup e la mano che lo
 * dipinge stanno in `vmc-section.js`, ma a chiamarli e' il giro che possiede
 * la pagina. Due moduli che scrivono sulla stessa pagina e' il difetto che
 * questa plancia ha gia' pagato altrove.
 *
 * Si ridisegna solo quando cambia la FORMA — una macchina che compare, un
 * sensore che comincia a rispondere — e per il resto si riscrivono i numeri:
 * rifare il markup a ogni grado cancellerebbe il pastiglia sotto il dito. */
function dipingiLaVentilazione(shell, states) {
  const posto = shell.querySelector("[data-dm-vmc-posto]");
  if (!posto) return;
  const letture = letturaDelleVmc(states);
  const firma = firmaDelleVmc(letture);
  if (posto.dataset.dmVmcFirma !== firma) {
    posto.dataset.dmVmcFirma = firma;
    posto.innerHTML = vmcMarkup(letture);
  }
  sincronizzaLeVmc(posto, letture);
}

/* I deumidificatori (#205), con la stessa regola della ventilazione: il
 * markup e' di `deumidificatori-section.js`, la mano che lo chiama e' questa,
 * e si rifa' solo quando cambia la forma. Rifare la card a ogni punto di
 * umidita' cancellerebbe il + sotto il dito. */
function dipingiIDeumidificatori(shell, states) {
  const posto = shell.querySelector("[data-dm-deum-posto]");
  if (!posto) return;
  const letture = letturaDeiDeumidificatori(states, unitaDelClimaScritte());
  const firma = firmaDeiDeumidificatori(letture);
  if (posto.dataset.dmDeumFirma !== firma) {
    posto.dataset.dmDeumFirma = firma;
    posto.innerHTML = deumidificatoriMarkup(letture);
  }
  sincronizzaIDeumidificatori(posto, letture);
}

/* ── wiring ───────────────────────────────────────────────────────────── */

function bulkSwitch(wantsOn) {
  if (typeof root.toggleClima !== "function") return;
  const zone = visibleZone();
  const states = allStates();
  for (const unit of climateUnits()) {
    if (unit.zone !== zone) continue;
    const reading = climateReading(unit.entity, states);
    if (!reading.known || reading.on === wantsOn) continue;
    root.toggleClima(unit.entity, zone);
  }
  root.queueMicrotask?.(() => renderClimate());
}

/* Le due pastiglie si ascoltano in DISCESA, non in risalita.
 *
 * La card intera porta scritto `onclick="apriClimaPopup(...)"`, e un gestore
 * scritto sull'elemento parte quando l'evento risale fino a lui — cioe' prima
 * di arrivare al documento. Ascoltando come tutti gli altri, il popup del clima
 * si apriva e solo dopo si scopriva che il tocco era della pastiglia: due cose
 * per un dito solo. In discesa il documento vede il tocco per primo, e
 * fermandolo li' la card non lo riceve mai.
 *
 * Uno `stopPropagation` scritto sul tasto non sarebbe bastato: avrebbe fermato
 * anche il gestore del documento, cioe' proprio questo. */
function suiPastiglie(event) {
  passoDelTermostato(event) || cambiaModo(event) || apriIlTimer(event);
}

function onClick(event) {
  if (toccaUnDeumidificatore(event, unitaDelClimaScritte())) return;
  if (event.target?.closest?.("[data-dm-cl-mostra-fuori]")) {
    event.preventDefault();
    state.mostraFuoriStagione = true;
    renderClimate({ rebuild: true, force: true });
    return;
  }
  const button = event.target?.closest?.("[data-dm-cl-bulk]");
  if (!button || button.disabled) return;
  event.preventDefault();
  bulkSwitch(button.dataset.dmClBulk === "on");
}

/* Un tocco sulla pastiglia della modalita' (#362).
 *
 * Con due modalita' — ed e' il caso di TADO, HOME e AWAY — un menu con due
 * voci dentro e' un passaggio in piu' per niente: si passa all'altra. Con tre
 * o piu' il giro non basta piu' a farsi capire, e si apre l'elenco.
 */
function cambiaModo(event) {
  const pastiglia = event.target?.closest?.("[data-dm-cl-modo]");
  if (!pastiglia || pastiglia.disabled) return false;
  event.preventDefault();
  event.stopPropagation();
  const entita = clean(pastiglia.dataset.dmClModoEnt);
  const lettura = letturaDelModo(entita, resolvedState(entita, allStates()), activeLocale());
  if (!lettura.cambiabile) return true;
  if (lettura.scelte.length > 2) {
    apriIlMenuDelModo(lettura);
    return true;
  }
  mandaIlModo(lettura, prossimoModo(lettura));
  return true;
}

function mandaIlModo(lettura, valore) {
  const chiamata = chiamataDelModo(lettura, valore);
  if (!chiamata) return;
  /* La presa con Home Assistant e' quella che usa tutta la plancia:
   * `dmCallHaService` quando c'e', e il giro storico quando non c'e'. Una
   * strada mia sarebbe una quarta strada per la stessa cosa. */
  try {
    if (typeof root.dmCallHaService === "function") {
      root
        .dmCallHaService(chiamata.dominio, chiamata.servizio, chiamata.dati)
        ?.catch?.((errore) => root.console?.warn?.("[DashboardModern] modo clima", errore));
    } else if (typeof root.cdCallServiceJson === "function") {
      root.cdCallServiceJson(chiamata.dominio, chiamata.servizio, JSON.stringify(chiamata.dati));
    }
  } catch (_error) {}
  root.queueMicrotask?.(() => renderClimate());
}

/* L'elenco delle modalita', quando sono piu' di due.
 *
 * E' il foglio di scelta che la plancia usa gia' altrove: una finestra nuova
 * per ogni elenco vorrebbe dire un'altra cornice da tenere allineata. */
function apriIlMenuDelModo(lettura) {
  const corpo = apriIlFoglioDiScelta({
    titolo: t("Modalità del riscaldamento", "Heating mode"),
    id: "dm-clima-modo",
  });
  if (!corpo) {
    // Senza il foglio si fa comunque qualcosa di utile: si passa alla
    // prossima. Meglio un giro che un tocco che non fa niente.
    mandaIlModo(lettura, prossimoModo(lettura));
    return;
  }
  corpo.className = "dm-foglio-scelta-corpo dm-cl-modo-menu";
  for (const voce of lettura.scelte) {
    const riga = doc.createElement("button");
    riga.type = "button";
    riga.className = "dm-cl-modo-voce";
    riga.setAttribute("aria-pressed", voce.attuale ? "true" : "false");
    riga.innerHTML = `<span aria-hidden="true">${esc(voce.glifo)}</span><span>${esc(voce.nome)}</span>`;
    riga.addEventListener("click", () => {
      chiudiIlFoglioDiScelta();
      mandaIlModo(lettura, voce.valore);
    });
    corpo.append(riga);
  }
}

/* Quanto resta accesa: lo slider (#364).
 *
 * I fermi sono quelli del nucleo — un quarto d'ora, mezz'ora, due ore, la
 * notte intera — e non una scala continua: nessuno accende il condizionatore
 * per 37 minuti, e su un telefono una scala continua te ne fa scegliere 37
 * quando ne volevi 30.
 */
function apriLaFinestraDelTimer(entita, unita, armato) {
  const corpo = apriIlFoglioDiScelta({
    titolo: t("Quanto resta accesa", "How long it stays on"),
    id: "dm-clima-timer",
  });
  if (!corpo) return;
  const partenza = armato
    ? Math.max(1, quantoManca(scadenzaDi(entita), Date.now()).minuti || 0)
    : unita?.minuti || 60;
  const posto = Math.max(0, fermoDeiMinuti(partenza));
  corpo.className = "dm-foglio-scelta-corpo dm-cl-timer-menu";
  corpo.innerHTML = `<div class="dm-cl-timer-valore" data-dm-timer-valore></div>
    <input class="dm-cl-timer-slider" type="range" min="0" max="${FERMI_DELLO_SLIDER.length - 1}"
      step="1" value="${posto}" data-dm-timer-slider
      aria-label="${esc(t("Quanto resta accesa", "How long it stays on"))}">
    <p class="dm-cl-timer-nota">${esc(t("Il conto alla rovescia lo tiene Home Assistant: puoi chiudere la plancia e l'unità si spegne lo stesso.", "Home Assistant keeps the countdown: you can close the dashboard and the unit still switches off."))}</p>
    <div class="dm-cl-timer-tasti">
      ${armato ? `<button type="button" class="dm-cl-timer-via" data-dm-timer-via>${esc(t("Togli", "Remove"))}</button>` : ""}
      <button type="button" class="dm-cl-timer-ok" data-dm-timer-ok>${esc(t("Avvia", "Start"))}</button>
    </div>`;
  const slider = corpo.querySelector("[data-dm-timer-slider]");
  const valore = corpo.querySelector("[data-dm-timer-valore]");
  const scrivi = () => {
    valore.textContent = durataScritta(minutiDelFermo(slider.value), activeLocale());
  };
  scrivi();
  slider.addEventListener("input", scrivi);
  corpo.querySelector("[data-dm-timer-ok]")?.addEventListener("click", async () => {
    const minuti = minutiDelFermo(slider.value);
    chiudiIlFoglioDiScelta();
    /* Chiedere lo spegnimento a unita' spenta vorrebbe dire un conto alla
     * rovescia su niente: si accende, e da li' parte. E' «il tempo che debba
     * restare acceso dal momento che gli do l'on», alla lettera. */
    const spenta = !climateReading(entita, allStates()).on;
    if (spenta) {
      try {
        root.toggleClima?.(entita, unita?.zone || "");
      } catch (_error) {}
    }
    const messo = await programmaSpegnimento(entita, minuti);
    if (!messo) avvisaCheNonSiPuo();
    renderClimate();
  });
  corpo.querySelector("[data-dm-timer-via]")?.addEventListener("click", async () => {
    chiudiIlFoglioDiScelta();
    await programmaSpegnimento(entita, 0);
    renderClimate();
  });
}

/* Un tocco sul conto alla rovescia (#364): si sceglie quanto resta accesa. */
function apriIlTimer(event) {
  const pastiglia = event.target?.closest?.("[data-dm-cl-timer]");
  if (!pastiglia) return false;
  event.preventDefault();
  event.stopPropagation();
  const entita = clean(pastiglia.dataset.dmClTimerEnt);
  const unita = climateUnits().find((voce) => voce.entity === entita);
  if (entita) apriLaFinestraDelTimer(entita, unita, pastiglia.dataset.dmClTimerOn === "true");
  return true;
}

/**
 * Il passo del meno e del piu' per chi la configurazione non la conosce.
 *
 * Le unita' configurate passano da `passoDellObiettivo`, con la loro riga.
 * Chi resta — un'entita' aperta da una scorciatoia, fuori dal Clima — si
 * muove con la stessa regola: il passo dell'unita' (`passoDelClima`, mezzo
 * grado se non lo dichiara), e il numero riportato su quel passo. Prima qui
 * si andava al grado intero sopra o sotto, e lo stesso popup rispondeva col
 * mezzo grado a un'unita' e col grado intero a un'altra.
 *
 * Torna il numero da chiedere, o `null` se non c'e' niente da cui partire.
 */
export function gradoDopoIlPasso(attributi, verso, base) {
  const scritto = base === null || base === undefined || base === "" ? NaN : Number(base);
  const partenza = Number.isFinite(scritto) ? scritto : Number(attributi?.temperature);
  if (!Number.isFinite(partenza)) return null;
  const passo = passoDelClima(attributi);
  const segno = Number(verso) < 0 ? -1 : 1;
  const sulPasso = Math.round((partenza + segno * passo) / passo) * passo;
  const minima = Number(attributi?.min_temp);
  const massima = Number(attributi?.max_temp);
  const dentro = Math.min(
    Number.isFinite(massima) ? massima : Infinity,
    Math.max(Number.isFinite(minima) ? minima : -Infinity, sulPasso),
  );
  return Math.round(dentro * 100) / 100;
}

/* La barra si trascina («possibilita' di scorrere la barra per aumentare e
 * diminuire la temperatura, sia da desktop che da mobile»): il dito o il
 * mouse prendono la corsia, il pomello e il numero seguono in diretta, e al
 * rilascio parte UNA set_temperature col grado scelto, al passo dell'unita'.
 * I ± restano. */
/* Un grado scritto come lo si legge: 45 e non 45,0, ma 45,5 quando il
 * termostato lavora a mezzi gradi e quel mezzo grado e' la scelta. */
function gradoScritto(valore) {
  const numero = Number(valore);
  if (!Number.isFinite(numero)) return "--";
  return String(Math.round(numero * 10) / 10);
}

/* La scala e il passo di UNA presa: la barra si sta trascinando su una card
 * sola, e la scala e' quella dell'unita' che sta sotto le dita. */
function scalaDellaPresa(presa) {
  const reading = climateReading(presa.entity);
  return { scala: scalaDellaCard(reading, presa.zone), passo: reading.passo };
}

function gradoDalPunto(presa, clientX) {
  const { scala, passo } = scalaDellaPresa(presa);
  const box = presa.rail.getBoundingClientRect();
  const frazione = Math.min(1, Math.max(0, (clientX - box.left) / Math.max(1, box.width)));
  return gradoNellaScala(frazione, scala, passo);
}

function dipingiPresa(presa) {
  const [low, high] = scalaDellaPresa(presa).scala;
  const percento = (((presa.grado - low) / (high - low || 1)) * 100).toFixed(1);
  const fill = presa.card.querySelector("[data-dm-cl-fill]");
  const knob = presa.card.querySelector("[data-dm-cl-knob]");
  if (fill) fill.style.width = `${percento}%`;
  if (knob) {
    knob.hidden = false;
    knob.style.left = `${percento}%`;
  }
  /* Il numero grande segue solo quando racconta il target (flag girata
   * spenta): con la carta girata il grande e' l'ambiente e non si tocca. */
  if (!cartaInvertita()) {
    const target = presa.card.querySelector("[data-dm-cl-target]");
    if (target) target.innerHTML = `${gradoScritto(presa.grado)}<span class="dm-cl-deg">°</span>`;
  }
}

/* «Se sposto la temperatura scambia in automatico da riscaldamento a
 * automatico, e non riesce a prendere la temperatura.» Due cose, dal video:
 *
 * - la card intera apre la finestra del Clima al click, e il dito che lascia
 *   la barra un click lo fa sempre: la finestra si apriva sotto il dito, coi
 *   tasti Spento / Auto / Programma, e il tocco dopo prendeva «Auto». Il
 *   click che segue una presa sulla barra adesso si butta;
 * - al rilascio il numero tornava a quello di prima finche' Home Assistant
 *   non rispondeva, e chi riprendeva la barra ripartiva da li'. Il grado
 *   chiesto resta in volo come quello dei meno e piu' (`obiettivoInVolo`). */
const DOPO_LA_PRESA_MS = 700;

/** Se questo click e' quello che il browser manda alla fine di una presa
 * sulla barra di questa card: va buttato, non apre la finestra.
 *
 * La card si riconosce dal termostato che racconta, non dall'elemento: «questo
 * avviene principalmente da telefono iOS». Sull'iPhone il click arriva un
 * attimo dopo il rilascio, e intanto la card si e' gia' ridisegnata (il grado
 * in volo, la risposta di Home Assistant): era un elemento nuovo, il confronto
 * diceva «un'altra card», e la finestra si apriva sotto il dito. */
export function clickDopoLaPresa(presa, card, adesso = Date.now()) {
  if (!presa || !card || adesso - presa.quando >= DOPO_LA_PRESA_MS) return false;
  const entita = clean(card.dataset?.dmCl);
  if (presa.entity && entita) return presa.entity === entita;
  return presa.card === card;
}

function installRailDrag() {
  if (state.railDrag || !doc) return;
  state.railDrag = true;
  let presa = null;
  /* L'ultima presa lasciata, per buttare il click che il browser manda dopo. */
  let lasciata = null;
  doc.addEventListener(
    "click",
    (event) => {
      const card = event.target?.closest?.("[data-dm-cl]");
      if (!clickDopoLaPresa(lasciata, card)) return;
      lasciata = null;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
    },
    true,
  );
  const aggiorna = (event) => {
    if (!presa) return;
    presa.grado = gradoDalPunto(presa, event.clientX);
    dipingiPresa(presa);
  };
  doc.addEventListener(
    "pointerdown",
    (event) => {
      const rail = event.target?.closest?.(".dm-cl-rail");
      const card = rail?.closest?.("[data-dm-cl]");
      if (!rail || !card) return;
      /* Il click sulla card apre il popup: una presa sulla barra no. */
      event.preventDefault();
      event.stopPropagation();
      presa = { rail, card, entity: clean(card.dataset.dmCl), zone: card.dataset.dmClZone };
      try {
        rail.setPointerCapture?.(event.pointerId);
      } catch (_error) {}
      aggiorna(event);
    },
    true,
  );
  doc.addEventListener("pointermove", aggiorna, true);
  const rilascia = (event) => {
    if (!presa) return;
    aggiorna(event);
    if (Number.isFinite(presa.grado)) {
      /* La corsia disegna gia' la scala dell'ENTITA' — non piu' quella della
       * famiglia — quindi il grado sotto il dito e' per costruzione uno che
       * quell'unita' accetta: `gradoNellaScala` lo scatta al suo passo e lo
       * tiene fra i suoi estremi. Non c'e' piu' niente da ritagliare qui, ed
       * e' un bene: il ritaglio di prima arrotondava all'intero superiore il
       * minimo e all'intero inferiore il massimo, cosi' un termostato che
       * dichiara 40,5 non arrivava mai al suo stesso minimo. */
      const prima = climateReading(presa.entity).target;
      obiettivoInVolo(presa.entity, presa.grado, prima);
      chiamaClima(presa.entity, "set_temperature", { temperature: presa.grado });
    }
    lasciata = { card: presa.card, entity: presa.entity, quando: Date.now() };
    presa = null;
  };
  doc.addEventListener("pointerup", rilascia, true);
  /* Una presa che il sistema interrompe non manda niente, ma il click che
   * puo' seguire non deve aprire la finestra lo stesso. */
  doc.addEventListener("pointercancel", () => {
    if (presa) lasciata = { card: presa.card, entity: presa.entity, quando: Date.now() };
    presa = null;
  });
}

function installTemperatureStep() {
  installPassoDellaCard();
  const current = root.cpSetTemp;
  if (typeof current !== "function" || current.__dmClimateThermal) return;
  function cpSetTempThermal(delta) {
    /* Coi due obiettivi il passo e' nostro: quello del guscio leggerebbe
     * `temperature`, che non c'e', e partirebbe da venti gradi. */
    const aperta = clean(state.climaAperta || lexicalGlobal("cpCurrentEntity"));
    const verso = Number(delta) < 0 ? -1 : 1;
    if (muoviIlClimaDoppio(aperta, verso)) return undefined;
    const casella = doc?.getElementById("cp-temp-val");
    const shown = parseFloat(clean(casella?.textContent).replace(",", "."));
    /* Il passo, la scala e l'arrotondamento sono quelli dell'unita' — la
     * stessa regola dei meno e piu' delle tessere (#252). Chi non e' nella
     * configurazione passa dal guscio, ma col passo di tutti. */
    const voluta = passoDellObiettivo(aperta, verso, Number.isFinite(shown) ? shown : undefined);
    if (voluta !== undefined) {
      root.navigator?.vibrate?.(8);
      if (voluta !== null && casella) scriviSeCambia(casella, esc(gradiScritti(voluta)));
      return undefined;
    }
    /* Fuori dalla configurazione: lo stesso passo, sullo stato che Home
     * Assistant manda e dal numero che la finestra sta mostrando. */
    const attributi = allStates()?.[aperta]?.attributes;
    const prossimo = attributi
      ? gradoDopoIlPasso(attributi, verso, Number.isFinite(shown) ? shown : undefined)
      : null;
    if (prossimo === null) return current.call(this, delta);
    root.navigator?.vibrate?.(8);
    chiamaClima(aperta, "set_temperature", { temperature: prossimo });
    if (casella) scriviSeCambia(casella, esc(gradiScritti(prossimo)));
    return undefined;
  }
  cpSetTempThermal.__dmClimateThermal = true;
  cpSetTempThermal.__dmPrevious = current;
  root.cpSetTemp = cpSetTempThermal;
}

/* La linguetta «Termostato», che il guscio non conosce.
 *
 * `setClimaPageMode()` del runtime storico accetta «freddo» e «caldo» e
 * nient'altro: a «termostato» tornava senza fare niente. Qui la si avvolge.
 * Per la terza zona si fa qui quello che il guscio fa per le sue due — la
 * classe `show` sulla zona, la classe `active-<zona>` sul tasto — e per le
 * altre due si lascia fare a lui, togliendo poi la terza di mezzo: altrimenti
 * dal Termostato si tornava al Freddo con due griglie accese insieme.
 *
 * La zona scelta si ricorda come le altre due: nella pagina stessa, che resta
 * quella finche' non si ricarica. Se la linguetta poi sparisce — l'ultimo
 * termostato a coppia tolto dalla configurazione — `zoneWithUnits` riporta
 * la pagina sulla prima zona che ha qualcosa. */
function accendiLaZona(zona) {
  for (const voce of ZONE_DEL_CLIMA) {
    doc
      ?.getElementById?.(`clima-page-mode-${voce}`)
      ?.classList.toggle(`active-${voce}`, voce === zona);
    doc?.querySelector?.(`.clima-zone-${voce}`)?.classList.toggle("show", voce === zona);
  }
}

function installaLaTerzaLinguetta() {
  const current = root.setClimaPageMode;
  if (typeof current !== "function" || current.__dmClimaTermostato) return;
  function setClimaPageModeConTermostato(mode, silent) {
    const zona = clean(mode).toLowerCase();
    if (zona === "termostato") {
      if (!silent) root.navigator?.vibrate?.(8);
      accendiLaZona("termostato");
      root.queueMicrotask?.(() => renderClimate());
      return undefined;
    }
    const esito = current.apply(this, arguments);
    if (zona === "freddo" || zona === "caldo") accendiLaZona(zona);
    return esito;
  }
  Object.assign(setClimaPageModeConTermostato, current);
  setClimaPageModeConTermostato.__dmClimaTermostato = true;
  setClimaPageModeConTermostato.__dmPrevious = current;
  root.setClimaPageMode = setClimaPageModeConTermostato;
}

/* Il meno e il piu' della card chiamano `setTemp()` del guscio, che conosce
 * solo `temperature`: su un termostato coi due obiettivi tornava subito,
 * senza fare niente. Chi ne ha due passa da qui.
 *
 * E adesso anche chi ne ha uno. Il `setTemp()` del guscio va al grado intero
 * («v253: step 1 grado intero»), mentre il popup della stessa unita' va al
 * mezzo grado: «se fai piu' o meno ti cambia la temperatura a un grado e non
 * mezzo; invece se la apri fa i mezzi gradi». Il passo della card e' quello
 * del popup — `passoDellObiettivo`, col passo dell'unita' — e il numero
 * chiesto si vede subito sulla card. */
function installPassoDellaCard() {
  const current = root.setTemp;
  if (typeof current !== "function" || current.__dmClimateThermal) return;
  function setTempThermal(entity, direction, zona) {
    const verso = direction === "up" ? 1 : -1;
    if (muoviIlClimaDoppio(entity, verso, zona)) return undefined;
    const chiave = clean(entity);
    const voluta = passoDellObiettivo(chiave, verso);
    if (voluta !== undefined) {
      root.navigator?.vibrate?.(10);
      if (voluta !== null) renderClimate();
      return undefined;
    }
    /* Un'entita' che la configurazione non conosce: lo stesso passo, sullo
     * stato che Home Assistant manda. */
    const attributi = allStates()?.[chiave]?.attributes;
    const prossimo = attributi ? gradoDopoIlPasso(attributi, verso) : null;
    if (prossimo === null) return current.call(this, entity, direction);
    root.navigator?.vibrate?.(10);
    if (prossimo !== Number(attributi.temperature))
      chiamaClima(chiave, "set_temperature", { temperature: prossimo });
    return undefined;
  }
  setTempThermal.__dmClimateThermal = true;
  setTempThermal.__dmPrevious = current;
  root.setTemp = setTempThermal;
}

/**
 * The legacy `buildClimaCards` / `updateClimaCards` are called by the editor,
 * by the store render coordinator and by the main render loop. Route all of
 * them here so nothing repaints the legacy markup underneath this page.
 */
function installOverrides() {
  const build = root.buildClimaCards;
  if (typeof build !== "function" || !build.__dmClimateThermal) {
    function buildClimaCardsThermal() {
      return renderClimate({ rebuild: true });
    }
    buildClimaCardsThermal.__dmClimateThermal = true;
    buildClimaCardsThermal.__dmPrevious = build;
    root.buildClimaCards = buildClimaCardsThermal;
  }
  const update = root.updateClimaCards;
  if (typeof update !== "function" || !update.__dmClimateThermal) {
    function updateClimaCardsThermal() {
      return renderClimate();
    }
    updateClimaCardsThermal.__dmClimateThermal = true;
    updateClimaCardsThermal.__dmPrevious = update;
    root.updateClimaCards = updateClimaCardsThermal;
  }
  installTemperatureStep();
  // Switching zone changes what the readout summarises.
  wrapFunction("setClimaPageMode", "__dmClimateThermalMode", () => renderClimate());
  installaLaTerzaLinguetta();
  installPannelloDellaFinestra();
  installClimaRapido();
}

/* Il «Clima rapido» disegnava le stanze di un'altra casa.
 *
 * Nel runtime storico c'e' un elenco scritto a mano — Matrimoniale,
 * Cameretta, Cucina, Salone, Bagno, Studio — con dentro le caselle fisse di
 * quella casa. Non e' configurabile da nessuna parte: chi ha altre stanze
 * apriva quel popup e trovava sei tasti coi nomi di casa d'altri, legati a
 * caselle che magari non ha mai riempito.
 *
 * Le unita' del clima le sa la configurazione, ed e' la stessa che disegna la
 * pagina Clima e la scheda: la griglia adesso viene di li'. Il tasto resta
 * quello di prima — stesso vestito, stesso gesto — ma parla della casa vera. */
function unitaDelModo(modo) {
  const grezze = readClimateUnits();
  const perEntita = new Map();
  for (const grezza of Array.isArray(grezze) ? grezze : []) {
    const entity = clean(grezza?.entity || grezza?.entity_id || grezza?.entities?.[0]);
    if (entity && !perEntita.has(entity)) perEntita.set(entity, grezza);
  }
  /* Quali unita' stanno in quale linguetta lo decide il nucleo
   * (`core/clima-rapido.js`), lo stesso che usa il pannello a muro: dal tipo
   * scritto nella configurazione, una volta sola ciascuna. */
  return unitaDelClimaRapido(
    climateUnits().map((unita) => ({ ...unita, type: perEntita.get(unita.entity)?.type })),
    modo,
  );
}

/* Il disegno di casa della stanza di un'unita', se la stanza ha un'icona.
 *
 * La stanza si cerca prima dal riferimento dell'unita', e poi — dal campo:
 * «Bagno e Camera da Letto non sono congrue, esce la fiamma» — dal NOME
 * dell'unita': chi chiama l'unita' come la stanza non ha configurato il
 * legame, ma la stanza e' evidentemente quella. */
function stanzaDellUnitaRapida(riferimento, nomeUnita) {
  let stanze = [];
  try {
    stanze = root.cdRoomList?.() || [];
  } catch (_error) {
    stanze = [];
  }
  const cerca = (chiave) =>
    chiave
      ? stanze.find(
          (voce) =>
            clean(voce?.id) === chiave || clean(voce?.name).toLowerCase() === chiave.toLowerCase(),
        )
      : null;
  return cerca(clean(riferimento)) || cerca(clean(nomeUnita)) || null;
}

/* L'icona del tasto come sul pannello a muro: il disegno della stanza nel
 * tondo (il divano, il letto, la vasca…), con la stoffa del colore dello
 * stato, e da acceso la bollina col fuoco o col fiocco. «Adegua stesso stile
 * anche il popup della plancia principale.» Se la stanza ha un'icona che non
 * ha un disegno, resta la sua icona, nel tondo. */
function iconaRapidaComeAlMuro(unita, { acceso, freddo }) {
  const stanza = stanzaDellUnitaRapida(unita.room, unita.name);
  const scelta = disegnoDellaStanzaAlMuro({
    icona: clean(stanza?.icon),
    nome: [clean(stanza?.name), clean(unita.name)].filter(Boolean).join(" "),
  });
  const stato = acceso ? (freddo ? "freddo" : "caldo") : "spento";
  const dove = `qc-${clean(unita.entity).replace(/[^a-z0-9_-]/gi, "-")}`;
  let figura = "";
  if (scelta.disegno) figura = stanzaDisegnata(scelta.disegno, stato, dove);
  else
    figura = `<span class="ns-cr-glifo">${disegnoDellaStanza(unita.room, unita.name) || disegnoDelModo(freddo)}</span>`;
  const bolla = acceso
    ? `<span class="ns-cr-bolla">${oggettoWidget(freddo ? "clima" : "caldo", freddo ? "❄️" : "🔥", `${dove}-bolla`)}</span>`
    : "";
  return `<span class="ns-cr-icona" aria-hidden="true">${figura}${bolla}</span>`;
}

/* La valvola termostatica del termosifone (#300), sotto il nome: la barretta
 * piena quanto e' aperta e il numero, come sul pannello a muro. «Fai uscire
 * anche la percentuale di apertura della valvola.» Il tocco non cambia. */
function rigaDellaValvolaRapida(unita, stato, finestra = false) {
  const valvola = letturaValvola({
    stato: unita.valvola ? resolvedState(unita.valvola, allStates()) : null,
    attributi: stato?.attributes || null,
  });
  if (!valvola) return finestra ? rigaDellaFinestraRapida() : "";
  let parole = t(`Valvola aperta al ${valvola.aperta}%`, `Valve ${valvola.aperta}% open`);
  if (finestra) parole = `${t("Finestra aperta", "Window open")}, ${parole}`;
  return `<span class="ns-cr-valvola${finestra ? " ns-cr-con-finestra" : ""}" aria-label="${esc(parole)}">${finestra ? FINESTRA_RAPIDA : ""}<i style="--ap:${valvola.aperta}%"></i><b>${valvola.aperta}%</b></span>`;
}

/* La finestra aperta: «metti anche se la finestra e' aperta», e «la barra
 * della valvola deve uscire lo stesso». Con la valvola, l'icona della finestra
 * davanti alla barra; senza, la scritta intera. */
const FINESTRA_RAPIDA =
  '<svg class="ns-cr-icofin" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3v18M4 12h8" stroke="currentColor" stroke-width="1.8"/><path d="M12 5.5l6.5-2v17l-6.5-2z" fill="currentColor" opacity=".4"/></svg>';

function rigaDellaFinestraRapida() {
  return `<span class="ns-cr-valvola ns-cr-finestra">${FINESTRA_RAPIDA}<b>${esc(t("Finestra aperta", "Window open"))}</b></span>`;
}

/* Il termometro dei gradi della stanza, del colore del testo. */
const TERMOMETRO_RAPIDO =
  '<svg class="ns-cr-termometro" viewBox="0 0 12 24" aria-hidden="true"><path d="M6 2a2.5 2.5 0 0 0-2.5 2.5v9.6a5 5 0 1 0 5 0V4.5A2.5 2.5 0 0 0 6 2Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="6" cy="18" r="2.6" fill="currentColor"/><path d="M6 9v8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function disegnoDellaStanza(riferimento, nomeUnita) {
  let stanze = [];
  try {
    stanze = root.cdRoomList?.() || [];
  } catch (_error) {
    stanze = [];
  }
  const cerca = (chiave) =>
    chiave
      ? stanze.find(
          (voce) =>
            clean(voce?.id) === chiave || clean(voce?.name).toLowerCase() === chiave.toLowerCase(),
        )
      : null;
  const stanza = cerca(clean(riferimento)) || cerca(clean(nomeUnita));
  const icona = clean(stanza?.icon);
  if (!icona) return "";
  try {
    return root.DashboardModernIconEngine?.markup?.("room", icona, { size: 46 }) || "";
  } catch (_error) {
    return "";
  }
}

/* Il ripiego quando la stanza non c'e' o non ha disegno: il termosifone o il
 * fiocco di neve del catalogo di casa, non l'emoji nuda — la fiamma gigante
 * di sistema stonava con tutto il resto della plancia. L'emoji resta solo
 * come ultima spiaggia, se il motore dei disegni non risponde. */
function disegnoDelModo(freddo) {
  try {
    return (
      root.DashboardModernIconEngine?.markup?.(
        "action",
        freddo ? "mdi:snowflake" : "mdi:radiator",
        {
          size: 46,
        },
      ) || ""
    );
  } catch (_error) {
    return "";
  }
}

/* Il tocco della parte Caldo, per chi e' un termostato vero.
 *
 * Il runtime storico accende il Caldo con `nsToggleTerm`, che parla solo la
 * lingua degli input_boolean: per i termosifoni pilotati da un'automazione va
 * benissimo, ma un'unita' Caldo che e' una entita' climate.* riceveva una
 * chiamata che il suo dominio non conosce — e il Tasto Clima rapido, appena
 * diventato per-unita', dalla parte Caldo non parlava proprio. Qui il
 * termostato si accende coi SUOI passi (ripiego: riscaldamento, senza toccare
 * altro) e si spegne con la stessa regola dei pulsanti della pagina. */
function toccoCaldoTermostato(entity) {
  const stato = allStates()?.[entity] || null;
  root.navigator?.vibrate?.(15);
  /* Acceso o spento come lo mostra il tasto, deciso dal nucleo: con la presa
   * e la soglia lo dicono i watt (#490), non il termostato che del
   * telecomando non sa niente; con la finestra aperta, quello che si e'
   * chiesto al termostato, che intanto tiene chiusa la valvola. */
  const { acceso } = tastoDelClimaRapido(stato, {
    modo: "caldo",
    accesoDaiWatt: climaAccesoDaiWatt(entity),
  });
  if (acceso) {
    commutaClima(entity, false, "caldo");
  } else {
    let passi = null;
    try {
      passi = root.dmQuickClimateSteps?.(entity, "caldo");
    } catch (_error) {
      passi = null;
    }
    if (!Array.isArray(passi) || !passi.length)
      passi = [{ service: "set_hvac_mode", data: { hvac_mode: "heat" } }];
    /* Distanziati nel tempo come nel ramo Freddo: mandare la temperatura a
     * un'unita' ancora spenta la fa cadere nel vuoto. */
    passi.forEach((passo, indice) => {
      const manda = () => chiamaClima(entity, passo.service, passo.data);
      if (indice === 0) manda();
      else root.setTimeout?.(manda, indice * 700);
    });
  }
  root.setTimeout?.(() => root.renderQuickClima?.(), 500);
}

function tastoRapido(unita, states) {
  const stato = states?.[unita.entity];
  const modo = clean(lexicalGlobal("currentClimaMode")).toLowerCase() || "freddo";
  /* Acceso, gradi e linguetta come li decide il nucleo, lo stesso del
   * pannello a muro: con la presa e la soglia l'acceso lo dicono i watt,
   * come sulla pagina Clima (#490) — acceso dal telecomando, per Home
   * Assistant è «off». */
  const { acceso, perLEntita, freddo, gradi, impostati, ambiente, finestra } = tastoDelClimaRapido(
    stato,
    {
      modo,
      accesoDaiWatt: climaAccesoDaiWatt(unita.entity, states),
    },
  );
  const tasto = doc.createElement("button");
  tasto.type = "button";
  /* Il colore e la bollina dicono cosa fa l'unita' (#618), non la
   * linguetta: un condizionatore che scalda e' arancione anche fra i freddi.
   * Il tocco resta quello della linguetta (`freddo`). */
  const aspettoFreddo = acceso
    ? !climaScalda({
        stato: clean(stato?.state).toLowerCase(),
        azione: clean(stato?.attributes?.hvac_action).toLowerCase(),
        zona: freddo ? "freddo" : "caldo",
      })
    : freddo;
  tasto.className = `ns-clima-btn ns-cr${acceso ? (aspettoFreddo ? " on-clima" : " on-heat") : ""}`;
  tasto.setAttribute("data-entity", unita.entity);
  tasto.onclick = () => {
    /* Il tasto di sempre decide da Home Assistant. Quando i watt dicono
     * un'altra cosa, il tocco fa quello che il tasto mostra: spegne un clima
     * acceso dal telecomando, riaccende quello che la presa dà spento. */
    if (freddo && acceso !== perLEntita) commutaClima(unita.entity, !acceso, "freddo");
    else if (freddo) root.nsToggleClima?.(unita.entity);
    else if (clean(unita.entity).startsWith("climate.")) toccoCaldoTermostato(unita.entity);
    else root.nsToggleTerm?.(unita.entity);
  };
  const nome = clean(unita.name) || clean(unita.room) || unita.entity;
  /* Lo stesso tasto del pannello a muro: il disegno della stanza nel tondo,
   * in alto a sinistra col termometro i gradi della stanza adesso, in alto a
   * destra quelli impostati. Un termosifone che e' solo un interruttore non
   * ha ne' gli uni ne' gli altri. */
  const qui = ambiente;
  const obiettivo = impostati || (qui ? "" : gradi);
  tasto.setAttribute("aria-pressed", String(Boolean(acceso)));
  tasto.innerHTML =
    `${obiettivo ? `<span class="ns-clima-btn-temp" aria-label="${esc(t(`Impostati ${obiettivo}`, `Set to ${obiettivo}`))}">${esc(obiettivo)}</span>` : ""}` +
    `${qui ? `<span class="ns-cr-ambiente" aria-label="${esc(t(`Nella stanza ${qui}`, `In the room ${qui}`))}">${TERMOMETRO_RAPIDO}${esc(qui)}</span>` : ""}` +
    `<span class="ns-clima-btn-icon">${iconaRapidaComeAlMuro(unita, { acceso, freddo: aspettoFreddo })}</span>` +
    `<span class="ns-clima-btn-name">${esc(nome)}</span>` +
    rigaDellaValvolaRapida(unita, stato, finestra);
  return tasto;
}

export function disegnaClimaRapido() {
  const griglia = doc?.getElementById?.("quick-clima-grid");
  if (!griglia) return false;
  /* Senza nemmeno un'unita' configurata si lasciava quello che il runtime
   * aveva disegnato: le sei stanze scritte a mano nel guscio. Dal campo, su
   * una plancia nuova azzerata: «prende ancora dati da altra plancia». Anche
   * senza unita' la griglia dice che non ce n'e'. */
  const modo = clean(lexicalGlobal("currentClimaMode")).toLowerCase() || "freddo";
  const unita = unitaDelModo(modo);
  const states = allStates();
  griglia.replaceChildren();
  if (!unita.length) {
    const vuoto = doc.createElement("p");
    vuoto.className = "ns-clima-empty";
    vuoto.textContent =
      modo === "caldo"
        ? t("Nessun termosifone configurato", "No radiator configured")
        : t("Nessun condizionatore configurato", "No air conditioner configured");
    griglia.append(vuoto);
    return true;
  }
  for (const voce of unita) griglia.append(tastoRapido(voce, states));
  return true;
}

function installClimaRapido() {
  wrapFunction("renderQuickClima", "__dmClimaRapidoStanze", () => disegnaClimaRapido());
}

/* La finestra della pagina Clima prende il pannello della tessera.
 *
 * Nel guscio le modalita' sono cinque, scritte a mano: freddo, caldo, ventola,
 * secco, auto — le stesse per tutti, e nascoste in blocco quando il nome
 * dell'entita' contiene la parola «termosifone». Un tasto che l'unita' non sa
 * eseguire e' peggio di un tasto che non c'e', e una pompa di calore chiamata
 * in un altro modo restava senza modalita' del tutto.
 *
 * Il pannello della tessera quelle cose le sa gia': legge `hvac_modes` e
 * `fan_modes` dell'unita' aperta e offre solo quelle. Qui si mette al posto
 * delle due sezioni scritte a mano. I tasti li ascolta il giro dei widget, che
 * ascolta il documento e non la finestra: non c'e' niente da ricucire. */
function pannelloNellaFinestra(entity) {
  const finestra = doc?.querySelector?.("#clima-popup-overlay .clima-popup");
  if (!finestra) return false;
  const modalita = doc.getElementById("cp-mode-section");
  const ventola = doc.getElementById("cp-fan-section");
  const info = climaDellaFinestra(entity);
  const markup = info?.pannello || "";
  let ospite = finestra.querySelector("[data-dm-cl-panel]");
  /* Si scrive `display`, non `hidden`: le due sezioni del guscio se lo
   * scrivono da sole a ogni apertura, in linea, e una regola in linea batte
   * l'attributo. */
  if (!info) {
    ospite?.remove();
    finestra.querySelector("[data-dm-cpf-ora]")?.remove();
    finestra.querySelector("[data-dm-cpf-coppia]")?.remove();
    for (const chiave of [
      "dmCpf",
      "dmCpfTono",
      "dmCpfAcceso",
      "dmCpfPotenza",
      "dmCpfObiettivo",
      "dmCpfDisponibile",
    ])
      delete finestra.dataset[chiave];
    /* Senza pannello si torna a quello che c'era: e' meglio di niente. */
    for (const nodo of [modalita, ventola]) nodo?.style?.removeProperty("display");
    return false;
  }
  for (const nodo of [modalita, ventola]) nodo?.style?.setProperty("display", "none", "important");
  if (markup) {
    if (!ospite) {
      ospite = doc.createElement("div");
      ospite.setAttribute("data-dm-cl-panel", "");
      (modalita || ventola)?.before(ospite);
      if (!ospite.isConnected) finestra.append(ospite);
    }
    scriviSeCambia(ospite, markup);
  } else ospite?.remove();
  vestiLaFinestra(finestra, info);
  gradiNellaFinestra(finestra, info);
  intestazioneDellaFinestra(entity);
  return true;
}

/* Il guscio della finestra, vestito: la riga «adesso» in cima al riquadro dei
 * gradi, l'obiettivo che si chiama «Obiettivo», il meno e il piu' disegnati
 * invece delle due emoji, e i due bottoni di accensione solo quando servono.
 * Il colore lo decide quello che l'unita' sta facendo (`data-dm-cpf-tono`). */
const GLIFO_MENO =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg>';
const GLIFO_PIU =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14M12 5v14"/></svg>';

function vestiLaFinestra(finestra, info) {
  const insegna = (chiave, valore) => {
    if (finestra.dataset[chiave] !== valore) finestra.dataset[chiave] = valore;
  };
  insegna("dmCpf", "1");
  insegna("dmCpfTono", info.tono);
  insegna("dmCpfAcceso", String(info.acceso));
  insegna("dmCpfPotenza", info.potenza);
  insegna("dmCpfDisponibile", String(info.disponibile !== false));
  const gradi = finestra.querySelector(".clima-temp-display");
  if (gradi) {
    let ora = gradi.querySelector("[data-dm-cpf-ora]");
    if (!ora) {
      ora = doc.createElement("div");
      ora.className = "dm-cpf-ora";
      ora.setAttribute("data-dm-cpf-ora", "");
      gradi.prepend(ora);
    }
    scriviSeCambia(ora, info.ora);
    const bottoni = gradi.querySelectorAll(".clima-temp-btn");
    bottoni.forEach((bottone, i) => {
      if (bottone.dataset.dmCpfGlifo) return;
      bottone.dataset.dmCpfGlifo = "1";
      bottone.innerHTML = i === 0 ? GLIFO_MENO : GLIFO_PIU;
      bottone.setAttribute("aria-label", i === 0 ? t("Abbassa", "Lower") : t("Alza", "Raise"));
    });
    const sotto = gradi.querySelector(".clima-temp-unit");
    const parola = t("Obiettivo", "Target");
    if (sotto && sotto.textContent !== parola) sotto.textContent = parola;
  }
  const acceso = doc.getElementById("cp-btn-on");
  const spegni = doc.getElementById("cp-btn-off");
  if (acceso && !acceso.dataset.dmCpfGlifo) {
    acceso.dataset.dmCpfGlifo = "1";
    acceso.innerHTML = `${GLIFO_ACCENDI}<span>${esc(t("Accendi", "Turn on"))}</span>`;
  }
  if (spegni && !spegni.dataset.dmCpfGlifo) {
    spegni.dataset.dmCpfGlifo = "1";
    spegni.innerHTML = `${GLIFO_ACCENDI}<span>${esc(t("Spegni", "Turn off"))}</span>`;
  }
}

const GLIFO_ACCENDI =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M12 3.5v7.5"/><path d="M6.6 7a7.5 7.5 0 1 0 10.8 0"/></svg>';

/* E il nome in cima alla finestra e' quello che si e' scelto.
 *
 * Nel guscio c'e' una tabella scritta a mano che traduce dieci entita' — le
 * dieci della casa di chi ha scritto la plancia — in «Condizionatore Salone» e
 * simili; per tutte le altre resta il pezzo dopo il punto dell'entita'. In una
 * casa qualunque vuol dire aprire «Pompa Salone» e leggere «pompa». Il nome
 * vero e la stanza stanno nella configurazione, che e' dove li si e' scritti. */
/* Sopra il nome, piccolo: la stanza e che macchina e'. La stanza solo se il
 * nome non la dice gia' — «Salone» sopra «Salone» era la stessa parola due
 * volte. */
const NOMI_DEL_TIPO = () => ({
  termo: t("Termosifone", "Radiator"),
  pompa: t("Pompa di calore", "Heat pump"),
  clima: t("Condizionatore", "Air conditioner"),
});

function intestazioneDellaFinestra(entity) {
  const chiave = clean(entity);
  const grezza = readClimateUnits().find(
    (voce) => clean(voce?.entity || voce?.entity_id || voce?.entities?.[0]) === chiave,
  );
  const unita = climateUnits().find((voce) => voce.entity === chiave);
  if (!unita) return false;
  const nome = doc?.getElementById?.("cp-name");
  const stanza = doc?.getElementById?.("cp-room");
  const tipo = NOMI_DEL_TIPO()[canonicalClimateType(grezza?.type)] || t("Clima", "Climate");
  const nomeScritto = clean(unita.name);
  if (nome && nomeScritto) nome.textContent = nomeScritto;
  const luogo = clean(unita.room);
  const ugualeAlNome = (parola) =>
    Boolean(parola) && nomeScritto.toLocaleLowerCase() === parola.toLocaleLowerCase();
  /* Sempre «Stanza · Tipo», la stessa riga per tutte le unita'; si toglie
   * solo il pezzo che e' il nome stesso — «Salone» sopra «Salone». */
  if (stanza)
    stanza.textContent = [ugualeAlNome(luogo) ? "" : luogo, ugualeAlNome(tipo) ? "" : tipo]
      .filter(Boolean)
      .join(" · ");
  return true;
}

/* Qui non basta `wrapFunction`: quello richiama a cose fatte ma senza dire con
 * che argomenti, e l'entita' aperta e' proprio l'argomento. */
function installPannelloDellaFinestra() {
  const originale = root.apriClimaPopup;
  if (typeof originale !== "function" || originale.__dmClimaPopupPanel) return false;
  function avvolto(entity, ...resto) {
    const esito = originale.call(this, entity, ...resto);
    state.climaAperta = clean(entity);
    root.queueMicrotask?.(() => pannelloNellaFinestra(state.climaAperta));
    return esito;
  }
  Object.assign(avvolto, originale);
  avvolto.__dmClimaPopupPanel = true;
  avvolto.__dmPrevious = originale;
  root.apriClimaPopup = avvolto;
  /* Finche' la finestra e' aperta il pannello segue i gradi: cambia l'unita',
   * cambia quello che c'e' scritto sui tasti. */
  if (!state.climaAscolto) {
    state.climaAscolto = true;
    root.addEventListener?.("dashboardmodern:state-changed", () => {
      const velo = doc?.getElementById?.("clima-popup-overlay");
      if (velo?.classList?.contains("show") && state.climaAperta)
        pannelloNellaFinestra(state.climaAperta);
    });
  }
  return true;
}

/* La casella nella scheda Clima della configurazione: un flag solo per
 * tutta la sezione. Si monta quando la scheda c'e' (si riconosce dal suo
 * campo stanza) e non c'e' gia'. */
function montaFlagCarta() {
  const corpo = doc?.getElementById?.("ed-body");
  if (!corpo) return false;
  /* Accanto al form del Clima, con la vita del form — lo schema del blocco
   * «Tasto Clima rapido», che non trafila. Il flag appeso in coda a ed-body
   * restava visibile in ogni scheda della configurazione («il flag per la
   * card clima presente in tutte le sezioni»): ora vive attaccato al tasto
   * «Aggiungi unita' clima», e col form sparito si toglie da solo. */
  const aggiungi = corpo.querySelector('[onclick*="edAddClima"]');
  const dentroClima = Boolean(corpo.querySelector("#ed-cl-ent")) && Boolean(aggiungi);
  if (!dentroClima) {
    corpo.querySelectorAll("[data-dm-cl-inverti]").forEach((nodo) => nodo.remove());
    return false;
  }
  const blocco = aggiungi.parentElement || corpo;
  corpo.querySelectorAll("[data-dm-cl-inverti]").forEach((nodo) => {
    if (!blocco.contains(nodo)) nodo.remove();
  });
  if (blocco.querySelector("[data-dm-cl-inverti]")) return true;
  const casella = doc.createElement("label");
  casella.className = "ed-check dm-cl-inverti";
  casella.dataset.dmClInverti = "";
  casella.innerHTML =
    `<input type="checkbox"${cartaInvertita() ? " checked" : ""}> ` +
    t(
      "Nelle card mostra grande l'ambiente (target sotto)",
      "On cards show the room temperature big (target below)",
    );
  casella.querySelector("input").addEventListener("change", (evento) => {
    try {
      root.localStorage?.setItem?.("cd_clima_inverti_card", evento.target.checked ? "1" : "0");
      root.cdMarkDirty?.();
      root.cdSyncPush?.();
    } catch (_errore) {}
    renderClimate({ rebuild: true });
  });
  blocco.append(casella);
  return true;
}

/* La pagina si apre cambiando classe — dal tocco sulla barra, da un modulo,
 * da una prova: un osservatore sull'attributo di un elemento solo le vede
 * tutte e non costa niente da fermo. Al primo giro di visibilita' si
 * dipinge; i giri seguenti li portano gli stati. */
function osservaLaPagina() {
  if (state.osservatore || typeof root.MutationObserver !== "function") return false;
  const pagina = doc?.getElementById?.("page-clima");
  if (!pagina) return false;
  let eraInVista = climaInVista();
  state.osservatore = new root.MutationObserver(() => {
    const inVista = climaInVista();
    if (inVista && !eraInVista) renderClimate();
    eraInVista = inVista;
  });
  state.osservatore.observe(pagina, { attributes: true, attributeFilter: ["class"] });
  return true;
}

export function installClimateThermalSection() {
  if (!doc) return;
  installStyle(STYLE_ID, climateCss());
  installStyle("dm-clima-rapido-taglia-style", climaRapidoCss());
  installOverrides();
  if (!state.listeners) {
    state.listeners = true;
    doc.addEventListener("click", onClick);
    doc.addEventListener("click", suiPastiglie, true);
    installRailDrag();
    for (const eventName of [
      "dashboardmodern:legacy-ready",
      "dashboardmodern:runtime-ready",
      "pageshow",
    ]) {
      root.addEventListener?.(eventName, () => {
        installOverrides();
        renderClimate({ rebuild: true });
      });
    }
    // The legacy runtime builds its own cards on DOMContentLoaded through a
    // direct reference, so that one call cannot be intercepted: repaint after it.
    if (doc.readyState === "loading") {
      doc.addEventListener("DOMContentLoaded", () => renderClimate({ rebuild: true }), {
        once: true,
      });
    }
    root.addEventListener?.("dashboardmodern:state-changed", () => renderClimate());
    /* Il conto alla rovescia scende da solo (#364): il battito lo tiene chi
     * parla col backend, e qui si ridisegna quando avvisa. Nessun orologio in
     * questa sezione — ce n'e' gia' uno, ed e' quello giusto. */
    root.addEventListener?.(EVENTO_SPEGNIMENTI, () => renderClimate());
    /* Aprendo la pagina si chiede alla casa quali spegnimenti sono appesi: il
     * timer puo' averlo messo un altro telefono, e il conto alla rovescia e'
     * della casa, non di questa scheda del browser. */
    leggiGliSpegnimenti();
    osservaLaPagina();
    for (const eventoEditor of [
      "dashboardmodern:editor-rendered",
      "dashboardmodern:legacy-ready",
      "dashboardmodern:runtime-ready",
    ])
      root.addEventListener?.(eventoEditor, () => montaFlagCarta());
    doc.addEventListener(
      "click",
      (evento) => {
        if (evento.target?.closest?.('.ed-tab[data-tab], [data-tab="clima"]'))
          root.setTimeout?.(montaFlagCarta, 0);
      },
      true,
    );
  }
  state.installed = true;
  renderClimate({ rebuild: true });
}

/* ── styles ───────────────────────────────────────────────────────────── */

/* Il popup del Clima rapido, rimesso in taglia.
 *
 * Dal campo, con la foto: «le card sono troppo grandi» — la griglia del
 * guscio e' due (o tre) colonne da un frazionario senza tetto, e su una
 * scheda larga ogni stanza diventava un quadrato da duecentocinquanta pixel
 * — e «le icone non si vedono bene, troppo piccole»: il disegno di casa
 * usciva a 34 pixel dentro una casella pensata per un'emoji da 50, per
 * giunta sbiadito dal grigio dello stato spento. Le stanze ora sono
 * pastiglie da 150 al massimo, centrate, e il disegno resta leggibile anche
 * da spento: lo stato lo dice il colore del bordo, non la nebbia. */
function climaRapidoCss() {
  return `
#quick-clima-modal .ns-clima-grid{
  grid-template-columns:repeat(auto-fit,minmax(112px,150px))!important;
  justify-content:center!important}
#quick-clima-modal .ns-clima-btn-icon{filter:saturate(.55) opacity(.85)!important}
#quick-clima-modal .ns-clima-btn.on-clima .ns-clima-btn-icon,
#quick-clima-modal .ns-clima-btn.on-heat .ns-clima-btn-icon{filter:none!important}
#quick-clima-modal .ns-clima-btn-icon svg{display:block}
/* Il tasto come sul pannello a muro (\`plancia-a-muro-section.js\`, .mu-cr-*):
 * il disegno della stanza in un tondo, i gradi della stanza e quelli
 * impostati in alto, il nome sotto, su due righe se serve. */
/* Quadrato quanto basta, e piu' alto quando il nome va su due righe o c'e'
 * la valvola: le carte di una riga crescono insieme, niente si taglia. */
#quick-clima-modal .ns-clima-btn.ns-cr{gap:8px!important;padding:30px 10px 12px!important;border-radius:26px!important;aspect-ratio:auto!important;min-height:150px}
#quick-clima-modal .ns-clima-btn.ns-cr>*{flex-shrink:0}
#quick-clima-modal .ns-clima-btn.ns-cr .ns-clima-btn-icon{filter:none!important;font-size:0!important;line-height:0!important;display:flex!important;justify-content:center!important;width:100%!important}
#quick-clima-modal .ns-cr-icona{position:relative;display:grid;place-items:center;width:clamp(58px,44%,104px);flex:none;aspect-ratio:1/1;border-radius:50%;
  background:radial-gradient(circle at 34% 28%,#fff 0%,#edf1f6 58%,#dbe3ed 100%);box-shadow:inset 0 0 0 1px rgba(15,23,42,.07),0 8px 18px -10px rgba(15,23,42,.35)}
html[data-theme="dark"] #quick-clima-modal .ns-cr-icona{background:radial-gradient(circle at 34% 28%,#3a4a66 0%,#253149 62%,#1b2439 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.07),0 10px 20px -10px rgba(0,0,0,.7)}
#quick-clima-modal .ns-clima-btn.on-clima .ns-cr-icona{background:radial-gradient(circle at 34% 28%,#fff 0%,#eef9ff 60%,#cfeafc 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.6),0 12px 24px -12px rgba(3,105,161,.75)}
#quick-clima-modal .ns-clima-btn.on-heat .ns-cr-icona{background:radial-gradient(circle at 34% 28%,#fff 0%,#fff3ea 60%,#ffd8c4 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.6),0 12px 24px -12px rgba(153,27,27,.75)}
#quick-clima-modal .ns-cr-icona>svg{display:block;width:80%;height:80%}
#quick-clima-modal .ns-cr-glifo{display:grid;place-items:center;width:62%;height:62%;opacity:.85}
#quick-clima-modal .ns-cr-glifo svg{width:100%;height:100%}
#quick-clima-modal .ns-cr-bolla{position:absolute;top:0;right:0;width:32%;height:32%;display:grid;place-items:center;border-radius:50%;background:#fff;box-shadow:0 3px 8px -2px rgba(15,23,42,.35);font-size:12px;line-height:1}
#quick-clima-modal .ns-cr-bolla .dm-oggetto,#quick-clima-modal .ns-cr-bolla svg{width:74%!important;height:74%!important}
#quick-clima-modal .ns-clima-btn.ns-cr .ns-clima-btn-name{font-size:15px;line-height:1.15;overflow-wrap:break-word;max-width:100%;
  display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
#quick-clima-modal .ns-clima-btn.ns-cr .ns-clima-btn-temp{top:10px;right:12px;font-size:14px}
#quick-clima-modal .ns-cr-ambiente{position:absolute;top:10px;left:12px;display:inline-flex;align-items:center;gap:3px;
  font:700 13px 'Oswald',sans-serif;letter-spacing:.4px;color:#94a3b8;opacity:.95}
#quick-clima-modal .ns-cr-termometro{width:.62em;height:1.24em;flex:none}
html[data-theme="dark"] #quick-clima-modal .ns-clima-btn.ns-cr:not(.on-clima):not(.on-heat) .ns-clima-btn-name{color:#cbd5e1}
#quick-clima-modal .ns-cr-valvola{display:flex;align-items:center;gap:6px;width:min(100%,130px);font:700 12px/1.2 'Oswald',sans-serif;letter-spacing:.4px;color:#64748b}
#quick-clima-modal .ns-cr-valvola i{position:relative;flex:1 1 auto;height:5px;border-radius:99px;overflow:hidden;background:rgba(100,116,139,.2)}
#quick-clima-modal .ns-cr-valvola i::after{content:"";position:absolute;inset:0 auto 0 0;width:var(--ap);border-radius:inherit;background:#f97316}
#quick-clima-modal .ns-cr-valvola b{flex:none;min-width:3ch;text-align:right}
#quick-clima-modal .ns-clima-btn.on-clima .ns-cr-valvola,#quick-clima-modal .ns-clima-btn.on-heat .ns-cr-valvola{color:rgba(255,255,255,.95)}
#quick-clima-modal .ns-clima-btn.on-clima .ns-cr-valvola i,#quick-clima-modal .ns-clima-btn.on-heat .ns-cr-valvola i{background:rgba(255,255,255,.32)}
#quick-clima-modal .ns-clima-btn.on-clima .ns-cr-valvola i::after,#quick-clima-modal .ns-clima-btn.on-heat .ns-cr-valvola i::after{background:#fff}
html[data-theme="dark"] #quick-clima-modal .ns-clima-btn.ns-cr:not(.on-clima):not(.on-heat) .ns-cr-valvola{color:#cbd5e1}
#quick-clima-modal .ns-cr-finestra{justify-content:center;gap:5px}
#quick-clima-modal .ns-cr-con-finestra .ns-cr-icofin{flex:none;width:1.3em;height:1.3em}
#quick-clima-modal .ns-cr-finestra .ns-cr-icofin{flex:none;width:1.3em;height:1.3em}
#quick-clima-modal .ns-cr-finestra b{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#quick-clima-modal .ns-clima-btn.on-clima .ns-cr-ambiente,#quick-clima-modal .ns-clima-btn.on-heat .ns-cr-ambiente{color:rgba(255,255,255,.92)}
`;
}

function climateCss() {
  return `
.dm-cl-shell,.dm-cl-shell *,.dm-cl-shell *::before,.dm-cl-shell *::after,
.dm-cl-card,.dm-cl-card *,.dm-cl-card *::before,.dm-cl-card *::after{box-sizing:border-box}
/* I colori e le misure stanno addosso al guscio E alla card (#11).
   La card adesso va anche dove un guscio non c'e' — dentro la pagina di una
   stanza — e una card che questi nomi li prendesse dal nonno, fuori di qui, non
   li troverebbe: un var() senza ripiego non vale bianco, non vale niente, e la
   card si disegnerebbe trasparente sopra la pagina. */
.dm-cl-shell,.dm-cl-card{
  --dm-cl-cold:14,165,233;--dm-cl-warm:234,88,12;--dm-cl-off:148,163,184;--dm-cl-thermo:124,58,237;
  --dm-cl-card:var(--card-bg,#fff);--dm-cl-line:var(--card-border,#e6ecf3);
  --dm-cl-text:var(--text,#0f172a);--dm-cl-dim:var(--text-dim,#64748b);
  --dm-cl-soft:var(--surface-2,#f7f9fc);--dm-cl-sunk:var(--surface-3,#eef2f8);
  --dm-cl-shadow:0 4px 20px rgba(15,23,42,.06),0 1px 4px rgba(15,23,42,.04);
  --dm-cl-zone:var(--dm-cl-cold);
  color:var(--dm-cl-text)
}
.dm-cl-shell{
  display:flex;flex-direction:column;gap:18px;width:100%;max-width:1250px;margin:0 auto
}
.dm-cl-shell[data-dm-cl-zone="caldo"]{--dm-cl-zone:var(--dm-cl-warm)}
.dm-cl-shell[data-dm-cl-zone="termostato"]{--dm-cl-zone:var(--dm-cl-thermo)}
.dm-cl-shell button,.dm-cl-card button{font:inherit;color:inherit}

/* ── masthead ─────────────────────────────────────────────────────────── */
.dm-cl-mast{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:2px 2px 0}
.dm-cl-mast-ic{
  width:48px;height:48px;flex:0 0 48px;display:grid;place-items:center;border-radius:16px;
  background:rgba(var(--dm-cl-zone),.12);color:rgb(var(--dm-cl-zone));transition:background .4s ease,color .4s ease
}
.dm-cl-mast-copy{flex:1 1 220px;min-width:0}
.dm-cl-mast-copy h2{
  margin:0;font-family:"Oswald",system-ui,sans-serif;font-size:clamp(20px,2.6vw,26px);font-weight:700;
  letter-spacing:1.6px;text-transform:uppercase;color:var(--dm-cl-text)
}
.dm-cl-mast-copy p{margin:2px 0 0;font-size:12.5px;font-weight:600;color:var(--dm-cl-dim)}
.dm-cl-summary{display:flex;align-items:stretch;gap:10px;flex-wrap:wrap}
.dm-cl-kpi{
  display:flex;flex-direction:column;justify-content:center;gap:1px;min-width:96px;padding:9px 15px;
  border:1px solid var(--dm-cl-line);border-radius:16px;background:var(--dm-cl-card);box-shadow:var(--dm-cl-shadow)
}
/* «Solo nella sezione caldo»: la casella della caldaia si spegne con
 * l'attributo hidden, ma la regola qui sopra e' d'autore mentre quella che
 * nasconde arriva dal foglio del browser — a parita' di peso perde sempre.
 * Senza questa riga, nel Freddo restava un riquadro vuoto con dentro «--». */
.dm-cl-kpi[hidden]{display:none}
.dm-cl-kpi span{font-size:9px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:var(--dm-cl-dim)}
.dm-cl-kpi b{font-size:19px;font-weight:800;letter-spacing:-.4px;font-variant-numeric:tabular-nums}
.dm-cl-kpi b small{font-size:12px;font-weight:700;color:var(--dm-cl-dim);letter-spacing:0}
.dm-cl-bulk{
  display:flex;align-items:stretch;border:1px solid var(--dm-cl-line);border-radius:16px;
  background:var(--dm-cl-card);box-shadow:var(--dm-cl-shadow);overflow:hidden
}
.dm-cl-bulk button{
  display:inline-flex;align-items:center;gap:8px;padding:11px 16px;border:0;background:transparent;cursor:pointer;
  font-size:12px;font-weight:800;letter-spacing:.4px;color:var(--dm-cl-dim);
  transition:color .25s ease,background .25s ease
}
.dm-cl-bulk button[data-dm-cl-bulk="on"]:hover:not(:disabled){color:rgb(var(--dm-cl-zone));background:rgba(var(--dm-cl-zone),.09)}
.dm-cl-bulk button[data-dm-cl-bulk="off"]:hover:not(:disabled){color:var(--dm-cl-text);background:var(--dm-cl-sunk)}
.dm-cl-bulk button:disabled{opacity:.4;cursor:default}
.dm-cl-bulk-div{width:1px;margin:8px 0;background:var(--dm-cl-line)}

/* ── Freddo / Caldo switch (ids and classes kept for setClimaPageMode) ── */
#page-clima .dm-cl-shell .clima-page-mode-switch.dm-cl-switch{
  display:grid!important;grid-template-columns:none!important;grid-auto-flow:column!important;
  grid-auto-columns:minmax(0,1fr)!important;gap:4px!important;
  width:100%!important;max-width:none!important;margin:0!important;padding:5px!important;
  border:1px solid var(--dm-cl-line)!important;border-radius:20px!important;
  background:var(--dm-cl-card)!important;box-shadow:var(--dm-cl-shadow)!important;overflow:hidden!important
}
#page-clima .dm-cl-shell .clima-page-mode-switch.dm-cl-switch .clima-page-mode-btn{
  display:flex!important;align-items:center!important;justify-content:center!important;gap:9px!important;
  min-height:0!important;padding:13px 10px!important;margin:0!important;border:0!important;border-radius:15px!important;
  background:transparent!important;color:var(--dm-cl-dim)!important;cursor:pointer!important;
  font-family:inherit!important;font-size:13px!important;font-weight:800!important;letter-spacing:1.2px!important;
  text-transform:uppercase!important;box-shadow:none!important;transition:background .3s ease,color .3s ease!important
}
#page-clima .dm-cl-shell .clima-page-mode-switch.dm-cl-switch .clima-page-mode-btn .icon{
  display:inline-flex!important;align-items:center!important;font-size:0!important;line-height:0!important
}
/* A zone nobody configured has no tab, and a page with one zone has no switch:
   the buttons stay in the document for setClimaPageMode(), out of sight.
   La seconda riga e' scritta per esteso perche' la regola che mette i tasti
   in fila (display:flex, qui sopra) e' piu' specifica: con due zone non si
   vedeva, perche' con una sola se ne va tutto il commutatore; con tre — una
   vuota in mezzo a due piene — il tasto vuoto restava li'. */
#page-clima .dm-cl-shell .clima-page-mode-btn[data-dm-cl-empty="true"],
#page-clima .dm-cl-shell .clima-page-mode-switch.dm-cl-switch .clima-page-mode-btn[data-dm-cl-empty="true"]{display:none!important}
#page-clima .dm-cl-shell[data-dm-cl-zones="1"]:not([data-dm-cl-report="1"]) .clima-page-mode-switch{display:none!important}
#page-clima .dm-cl-shell[data-dm-cl-zones="0"] .clima-page-mode-switch{display:none!important}
/* La linguetta Report: accanto alle zone, come il Report nell'Energia. Quando
 * il report e' aperto e' lei la premuta, e la pagina mostra solo la scheda. */
#page-clima .dm-cl-shell .clima-page-mode-switch.dm-cl-switch .dm-cl-tab-report[hidden]{display:none!important}
#page-clima .dm-cl-shell .clima-page-mode-switch.dm-cl-switch .dm-cl-tab-report[aria-selected="true"]{
  background:var(--dm-cl-text)!important;color:var(--dm-cl-card)!important;box-shadow:0 8px 20px rgba(15,23,42,.22)!important}
#page-clima .dm-cl-shell[data-dm-rcl-aperto] .clima-page-mode-switch .clima-page-mode-btn:is(#clima-page-mode-freddo,#clima-page-mode-caldo,#clima-page-mode-termostato){
  background:transparent!important;color:var(--dm-cl-dim)!important;box-shadow:none!important}
#page-clima .dm-cl-shell[data-dm-rcl-aperto] .clima-page-mode-btn[data-dm-cl-zone] .dm-cl-tab-count{background:var(--dm-cl-sunk)!important;color:var(--dm-cl-dim)!important}
#page-clima .dm-cl-shell[data-dm-rcl-aperto] :is(.clima-zone,.dm-cl-summary,[data-dm-vmc-posto],[data-dm-deum-posto]){display:none!important}
.dm-cl-tab-count{
  padding:2px 8px;border-radius:999px;background:var(--dm-cl-sunk);color:var(--dm-cl-dim);
  font-size:10px;font-weight:800;letter-spacing:.4px;font-variant-numeric:tabular-nums
}
#page-clima .dm-cl-shell #clima-page-mode-freddo.active-freddo{
  background:linear-gradient(135deg,rgb(var(--dm-cl-cold)),rgba(var(--dm-cl-cold),.78))!important;color:#fff!important;
  box-shadow:0 8px 20px rgba(var(--dm-cl-cold),.34)!important
}
/* I condizionatori che scaldano (#618): la linguetta prende l'ambra, e il
   caldo che sfuma nel freddo quando fanno un po' e un po'. */
#page-clima .dm-cl-shell #clima-page-mode-freddo.active-freddo[data-dm-cl-verso="caldo"]{
  background:linear-gradient(135deg,rgb(var(--dm-cl-warm)),rgba(var(--dm-cl-warm),.78))!important;
  box-shadow:0 8px 20px rgba(var(--dm-cl-warm),.34)!important
}
#page-clima .dm-cl-shell #clima-page-mode-freddo.active-freddo[data-dm-cl-verso="misto"]{
  background:linear-gradient(120deg,rgb(var(--dm-cl-warm)),rgb(var(--dm-cl-cold)))!important;
  box-shadow:0 8px 20px rgba(var(--dm-cl-thermo),.3)!important
}
#page-clima .dm-cl-shell #clima-page-mode-caldo.active-caldo{
  background:linear-gradient(135deg,rgb(var(--dm-cl-warm)),rgba(var(--dm-cl-warm),.78))!important;color:#fff!important;
  box-shadow:0 8px 20px rgba(var(--dm-cl-warm),.34)!important
}
/* La terza linguetta, i termostati a coppia: il caldo che sfuma nel freddo,
   perche' quello fanno — tutti e due. */
#page-clima .dm-cl-shell #clima-page-mode-termostato.active-termostato{
  background:linear-gradient(120deg,rgb(var(--dm-cl-warm)),rgb(var(--dm-cl-cold)))!important;color:#fff!important;
  box-shadow:0 8px 20px rgba(var(--dm-cl-thermo),.3)!important
}
#page-clima .dm-cl-shell .clima-page-mode-btn.active-freddo .dm-cl-tab-count,
#page-clima .dm-cl-shell .clima-page-mode-btn.active-caldo .dm-cl-tab-count,
#page-clima .dm-cl-shell .clima-page-mode-btn.active-termostato .dm-cl-tab-count{background:rgba(255,255,255,.24);color:#fff}

/* ── grids ────────────────────────────────────────────────────────────── */
.dm-cl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
.dm-cl-piano{grid-column:1/-1;display:grid;grid-template-columns:inherit;gap:inherit;align-items:start;min-width:0}
.dm-cl-floor{
  grid-column:1/-1;display:flex;align-items:center;gap:12px;padding:6px 2px 0;
  font-size:10px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:var(--dm-cl-dim)
}
.dm-cl-floor::after{content:"";flex:1;height:1px;background:var(--dm-cl-line)}
/* Il titolo della stanza sta un gradino sotto quello del piano: stessa fila
   larga tutta la griglia, ma con la voce di chi dice «da qui in giu' e' il
   Salone» e non di chi apre un capitolo. Il filo non ce l'ha: quello separa i
   piani, e ripeterlo dentro farebbe due righe orizzontali per ogni stanza. */
.dm-cl-room{
  grid-column:1/-1;display:flex;align-items:center;gap:8px;padding:10px 2px 0;
  font-size:12.5px;font-weight:800;letter-spacing:.2px;color:var(--dm-cl-text)
}
.dm-cl-room::before{content:"";width:4px;height:14px;border-radius:2px;background:rgb(var(--dm-cl-zone))}
.dm-cl-empty{
  grid-column:1/-1;display:flex;flex-direction:column;align-items:center;gap:6px;padding:34px 18px;
  border:1px dashed var(--dm-cl-line);border-radius:22px;background:var(--dm-cl-soft);text-align:center
}
.dm-cl-empty-ic{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:var(--dm-cl-sunk);color:var(--dm-cl-dim)}
.dm-cl-empty strong{font-size:14px;font-weight:800}
.dm-cl-empty p{margin:0;font-size:12.5px;color:var(--dm-cl-dim)}
.dm-cl-empty-btn{
  margin-top:6px;padding:8px 14px;border:1px solid var(--dm-cl-line);border-radius:999px;
  background:var(--dm-cl-sunk);color:var(--dm-cl-text);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer
}

/* ── card ─────────────────────────────────────────────────────────────── */
.dm-cl-card{
  --dm-cl-u:var(--dm-cl-off);
  position:relative;overflow:hidden;display:flex;flex-direction:column;gap:13px;padding:16px 18px 18px;
  border:1px solid var(--dm-cl-line);border-radius:22px;background:var(--dm-cl-card);
  box-shadow:var(--dm-cl-shadow);cursor:pointer;
  transition:border-color .4s ease,box-shadow .4s ease,transform .4s ease
}
.dm-cl-card[data-dm-cl-zone="freddo"].is-on{--dm-cl-u:var(--dm-cl-cold)}
.dm-cl-card[data-dm-cl-zone="caldo"].is-on{--dm-cl-u:var(--dm-cl-warm)}
.dm-cl-card[data-dm-cl-verso="caldo"].is-on{--dm-cl-u:var(--dm-cl-warm)}
.dm-cl-card[data-dm-cl-verso="freddo"].is-on{--dm-cl-u:var(--dm-cl-cold)}
.dm-cl-card::before{
  content:"";position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .5s ease;
  background:radial-gradient(125% 95% at 86% -20%,rgba(var(--dm-cl-u),.22),transparent 60%)
}
.dm-cl-card.is-on{border-color:rgba(var(--dm-cl-u),.34)}
.dm-cl-card.is-on::before{opacity:1}
.dm-cl-card:hover{transform:translateY(-3px);box-shadow:0 16px 38px rgba(15,23,42,.11)}
.dm-cl-card>*{position:relative}

.dm-cl-head{display:flex;align-items:center;gap:11px}
.dm-cl-ic{
  width:34px;height:34px;flex:0 0 34px;display:grid;place-items:center;border-radius:12px;
  background:var(--dm-cl-sunk);color:var(--dm-cl-dim);transition:background .4s ease,color .4s ease
}
.dm-cl-card.is-on .dm-cl-ic{background:rgba(var(--dm-cl-u),.14);color:rgb(var(--dm-cl-u))}
.dm-cl-txt{flex:1;min-width:0}
.dm-cl-name{font-size:14.5px;font-weight:800;letter-spacing:.1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dm-cl-meta{margin-top:1px;font-size:11px;font-weight:600;color:var(--dm-cl-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dm-cl-state{
  display:inline-flex;align-items:center;gap:5px;flex:0 0 auto;padding:4px 9px;border-radius:8px;
  background:var(--dm-cl-sunk);color:var(--dm-cl-dim);
  font-size:9.5px;font-weight:800;letter-spacing:1px;text-transform:uppercase;
  transition:background .35s ease,color .35s ease
}
.dm-cl-state i{display:none;width:5px;height:5px;border-radius:50%;background:currentColor}
.dm-cl-card.is-on .dm-cl-state{background:rgba(var(--dm-cl-u),.14);color:rgb(var(--dm-cl-u))}
.dm-cl-card.is-on .dm-cl-state i{display:block}

.dm-cl-main{display:flex;align-items:center;justify-content:space-between;gap:12px}
.dm-cl-target{display:flex;align-items:baseline;gap:9px;min-width:0}
.dm-cl-target>b{
  font-size:44px;font-weight:800;line-height:.92;letter-spacing:-1.6px;font-variant-numeric:tabular-nums;
  color:var(--dm-cl-dim);transition:color .4s ease
}
.dm-cl-card.is-on .dm-cl-target>b{color:rgb(var(--dm-cl-u))}
.dm-cl-deg{font-size:.62em;font-weight:700;letter-spacing:0}
.dm-cl-cap{font-size:9px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;color:var(--dm-cl-dim)}
.dm-cl-spark{width:132px;height:42px;flex:0 0 auto;overflow:visible}
.dm-cl-spark[hidden]{display:none}
.dm-cl-spark-area{fill:rgba(var(--dm-cl-u),.14)}
.dm-cl-spark-line{fill:none;stroke:rgb(var(--dm-cl-u));stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.dm-cl-spark-end{fill:rgb(var(--dm-cl-u));stroke:var(--dm-cl-card);stroke-width:2}

.dm-cl-rail{position:relative;height:22px;display:flex;align-items:center;cursor:pointer;touch-action:none}
.dm-cl-bed{position:absolute;left:0;right:0;height:8px;border-radius:999px;background:var(--dm-cl-sunk)}
.dm-cl-fill{
  position:absolute;left:0;height:8px;border-radius:999px;width:0;
  background:linear-gradient(90deg,rgba(var(--dm-cl-u),.32),rgb(var(--dm-cl-u)));
  transition:width .5s ease,background .4s ease
}
.dm-cl-mark{
  position:absolute;width:3px;height:20px;border-radius:2px;background:var(--dm-cl-text);
  transform:translateX(-50%);box-shadow:0 0 0 3px var(--dm-cl-card);transition:left .5s ease
}
.dm-cl-knob{
  position:absolute;width:18px;height:18px;border-radius:50%;background:var(--dm-cl-card);
  border:3.5px solid rgba(var(--dm-cl-off),.9);transform:translateX(-50%);
  box-shadow:0 3px 8px rgba(15,23,42,.18);transition:left .5s ease,border-color .4s ease
}
.dm-cl-card.is-on .dm-cl-knob{border-color:rgb(var(--dm-cl-u))}
.dm-cl-mark[hidden],.dm-cl-knob[hidden]{display:none}
.dm-cl-legend{
  display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:-4px;
  font-size:10px;font-weight:700;color:var(--dm-cl-dim);font-variant-numeric:tabular-nums
}
/* L'Ambiente con la sua temperatura si deve leggere: «e' troppo piccolo»,
 * detto proprio della riga dentro la card. I due estremi della scala restano
 * piccoli, che sono contorno. */
.dm-cl-legend>span:nth-child(2){font-size:12.5px}
.dm-cl-legend b{color:var(--dm-cl-text);font-weight:800;font-size:13.5px}

.dm-cl-valvola{display:flex;align-items:center;gap:8px;margin:2px 0 6px;font-size:11px;font-weight:800;color:var(--text-dim,#64748b)}
.dm-cl-valvola[hidden]{display:none}
.dm-cl-valvola-lbl{flex:0 0 auto;letter-spacing:.06em;text-transform:uppercase;font-size:10px}
.dm-cl-valvola-rail{flex:1 1 auto;height:8px;border-radius:999px;background:color-mix(in srgb,var(--text-dim,#64748b) 16%,transparent);overflow:hidden}
.dm-cl-valvola-fill{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#f97316,#ef4444);transition:width .6s cubic-bezier(.16,1,.3,1)}
.dm-cl-valvola-num{flex:0 0 auto;font-variant-numeric:tabular-nums;color:var(--text,#0f172a)}
/* Le due pastiglie sotto i numeri: la modalita' del riscaldamento (#362) e il
 * conto alla rovescia (#364). Stanno in fila e vanno a capo da sole — su un
 * telefono stretto due pastiglie su una riga si schiacciano. */
.dm-cl-pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}
.dm-cl-modo,.dm-cl-timer{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border:1px solid var(--divider-color,#dbe4ee);border-radius:999px;background:var(--secondary-background-color,#f2f6fa);color:var(--text,#0f172a);font-size:11.5px;font-weight:800;line-height:1;cursor:pointer}
/* L'attributo hidden deve vincere sul display qui sopra: la regola che porta
 * il browser ha la stessa specificita' della classe, e a parita' vince
 * l'ultima scritta da noi — cioe' il display. Senza questa riga un'unita'
 * senza entita' della modalita' mostrava una pastiglia vuota. */
.dm-cl-modo[hidden],.dm-cl-timer[hidden]{display:none}
.dm-cl-modo:disabled{cursor:default;opacity:.9}
.dm-cl-modo[data-dm-cl-modo-famiglia="away"],.dm-cl-modo[data-dm-cl-modo-famiglia="holiday"]{border-color:color-mix(in srgb,#f59e0b 46%,var(--divider-color,#dbe4ee));color:#b45309}
.dm-cl-modo[data-dm-cl-modo-famiglia="home"],.dm-cl-modo[data-dm-cl-modo-famiglia="comfort"]{border-color:color-mix(in srgb,#16a34a 42%,var(--divider-color,#dbe4ee));color:#15803d}
.dm-cl-modo[data-dm-cl-modo-famiglia="boost"]{border-color:color-mix(in srgb,#dc2626 44%,var(--divider-color,#dbe4ee));color:#b91c1c}
.dm-cl-timer[data-dm-cl-timer-on="true"]{border-color:transparent;background:linear-gradient(135deg,#0ea5e9,#0369a1);color:#fff;box-shadow:0 6px 14px rgba(2,132,199,.18)}
.dm-cl-modo:focus-visible,.dm-cl-timer:focus-visible{outline:3px solid color-mix(in srgb,var(--primary-color,#0ea5e9) 32%,transparent);outline-offset:2px}
/* Quante unita' la stagione tiene fuori (#365): si dice, o le card sparite
 * sembrano configurazione persa. */
.dm-cl-fuori{margin:2px 0 0;font-size:11.5px;font-weight:750;color:var(--secondary-text-color,#64748b)}
/* L'elenco delle modalita', quando sono piu' di due. */
.dm-cl-modo-menu{display:grid;gap:8px}
.dm-cl-modo-voce{display:flex;align-items:center;gap:10px;padding:13px 14px;border:1px solid var(--divider-color,#dbe4ee);border-radius:14px;background:var(--card-background-color,#fff);color:var(--text,#0f172a);font-size:14px;font-weight:750;text-align:left;cursor:pointer}
.dm-cl-modo-voce[aria-pressed="true"]{border-color:transparent;background:linear-gradient(135deg,#0ea5e9,#0369a1);color:#fff}
/* Lo slider del «quanto resta accesa». */
.dm-cl-timer-menu{display:grid;gap:12px;justify-items:stretch}
.dm-cl-timer-valore{font-size:30px;font-weight:900;text-align:center;color:var(--text,#0f172a);font-variant-numeric:tabular-nums}
.dm-cl-timer-slider{width:100%;accent-color:var(--primary-color,#0ea5e9)}
.dm-cl-timer-nota{margin:0;font-size:11.5px;font-weight:650;color:var(--secondary-text-color,#64748b);text-align:center}
.dm-cl-timer-tasti{display:flex;gap:8px}
.dm-cl-timer-ok,.dm-cl-timer-via{flex:1 1 0;padding:13px 12px;border:none;border-radius:14px;font-size:14px;font-weight:850;cursor:pointer}
.dm-cl-timer-ok{background:linear-gradient(135deg,#0ea5e9,#0369a1);color:#fff}
.dm-cl-timer-via{background:var(--secondary-background-color,#eef3f8);color:var(--text,#0f172a)}
.dm-cl-foot{display:flex;align-items:center;justify-content:space-between;gap:10px}
.dm-cl-modes{
  display:inline-flex;align-items:center;gap:7px;min-width:0;flex:0 1 auto;padding:8px 13px 8px 10px;cursor:pointer;
  border:1px solid var(--dm-cl-line);border-radius:999px;background:var(--dm-cl-soft);color:var(--dm-cl-dim);
  font-size:10.5px;font-weight:800;letter-spacing:.9px;text-transform:uppercase;
  transition:color .25s ease,border-color .25s ease,background .25s ease
}
.dm-cl-modes span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dm-cl-modes:hover{color:var(--dm-cl-text);background:var(--dm-cl-sunk)}
.dm-cl-card.is-on .dm-cl-modes{border-color:rgba(var(--dm-cl-u),.34);color:rgb(var(--dm-cl-u));background:rgba(var(--dm-cl-u),.1)}
.dm-cl-actions{display:flex;align-items:center;gap:7px;flex:0 0 auto}
.dm-cl-step{
  width:38px;height:38px;display:grid;place-items:center;cursor:pointer;border-radius:50%;
  border:1px solid var(--dm-cl-line);background:var(--dm-cl-soft);color:var(--dm-cl-dim);
  transition:background .2s ease,color .2s ease,transform .12s ease
}
.dm-cl-step:hover{background:var(--dm-cl-sunk);color:var(--dm-cl-text)}
.dm-cl-step:active{transform:scale(.9)}
.dm-cl-pwr{
  width:38px;height:38px;display:grid;place-items:center;cursor:pointer;border:0;border-radius:50%;
  background:var(--dm-cl-sunk);color:var(--dm-cl-dim);
  transition:background .3s ease,color .3s ease,box-shadow .3s ease,transform .12s ease
}
.dm-cl-pwr:active{transform:scale(.95)}
.dm-cl-card.is-on .dm-cl-pwr{background:rgb(var(--dm-cl-u));color:#fff;box-shadow:0 6px 16px rgba(var(--dm-cl-u),.34)}

/* ── la card del termostato a coppia ──────────────────────────────────────
   Due righe, una per numero: il caldo arancio sopra, il freddo azzurro sotto,
   come le due mezze lune del termostato di Home Assistant. Ogni riga ha il
   suo nome, il suo numero e il suo meno e piu': si legge da sola, e il tasto
   che si preme dice gia' quale numero muove. */
.dm-cl-card[data-dm-cl-zone="termostato"].is-on{--dm-cl-u:var(--dm-cl-thermo)}
.dm-cl-estremi{display:grid;gap:7px}
.dm-cl-estremo{
  --dm-cl-o:var(--dm-cl-warm);
  display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;gap:9px;
  padding:7px 7px 7px 12px;border-radius:16px;
  border:1px solid rgba(var(--dm-cl-o),.24);background:rgba(var(--dm-cl-o),.07)
}
.dm-cl-estremo[data-dm-cl-estremo="alto"]{--dm-cl-o:var(--dm-cl-cold)}
/* Il colore sta sui figli e sui tasti scritti per esteso: \`.dm-cl-card
   button\` rimette \`color:inherit\`, e a parita' vincerebbe lui. */
.dm-cl-estremo-ic{display:inline-flex;color:rgb(var(--dm-cl-o))}
.dm-cl-estremo-nome{
  min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  font-size:10.5px;font-weight:800;letter-spacing:1.1px;text-transform:uppercase;color:rgb(var(--dm-cl-o))
}
.dm-cl-estremo-val{
  font-size:30px;font-weight:800;line-height:1;letter-spacing:-1px;font-variant-numeric:tabular-nums;
  color:rgb(var(--dm-cl-o));white-space:nowrap
}
.dm-cl-estremo-tasti{display:flex;gap:6px}
.dm-cl-card .dm-cl-estremo .dm-cl-step{
  border-color:rgba(var(--dm-cl-o),.32);background:var(--dm-cl-card);color:rgb(var(--dm-cl-o))
}
.dm-cl-card .dm-cl-estremo .dm-cl-step:hover:not(:disabled){background:rgba(var(--dm-cl-o),.12)}
.dm-cl-card .dm-cl-estremo .dm-cl-step:disabled{opacity:.35;cursor:default;transform:none}
.dm-cl-legend-termostato{margin-top:0;justify-content:flex-start}
.dm-cl-legend-termostato>span{font-size:12.5px}

/* ── dark theme ───────────────────────────────────────────────────────── */
html[data-theme="dark"] .dm-cl-shell{
  --dm-cl-cold:56,189,248;--dm-cl-warm:251,146,60;--dm-cl-off:100,116,139;--dm-cl-thermo:167,139,250;
  --dm-cl-shadow:0 4px 20px rgba(0,0,0,.38),0 1px 4px rgba(0,0,0,.26)
}
html[data-theme="dark"] .dm-cl-card:hover{box-shadow:0 16px 38px rgba(0,0,0,.5)}
html[data-theme="dark"] .dm-cl-knob{box-shadow:0 3px 8px rgba(0,0,0,.45)}

/* ── phone: one card per row, compact enough to stay under the beta.5
      layout guard (a climate card must not grow past 260px) ───────────── */
@media(max-width:760px){
  #page-clima .dm-cl-shell .dm-cl-grid{grid-template-columns:1fr!important;gap:12px!important}
  /* Sulla card e su quello che ci sta dentro senza chiedere il guscio: la
     stessa card vive anche nella pagina di una stanza (#11), e sul telefono
     deve rimpicciolirsi li' come qui. */
  .dm-cl-card{padding:13px 14px 14px!important;gap:9px!important;border-radius:20px!important}
  .dm-cl-card .dm-cl-target>b{font-size:34px!important}
  .dm-cl-card .dm-cl-spark{display:none!important}
  .dm-cl-card .dm-cl-rail{height:18px!important}
  .dm-cl-card .dm-cl-step,.dm-cl-card .dm-cl-pwr{width:34px!important;height:34px!important}
  .dm-cl-card .dm-cl-estremo-val{font-size:26px}
  .dm-cl-card .dm-cl-estremo{gap:8px;padding:5px 6px 5px 10px}
  #page-clima .dm-cl-shell .clima-page-mode-switch.dm-cl-switch .clima-page-mode-btn{padding:11px 8px!important;font-size:12px!important;letter-spacing:1px!important}
  /* Tre linguette su un telefono: «Termostato» col disegno e il conto non ci
     sta, e finiva sopra il conto del Caldo. Il disegno se ne va — il nome
     basta — e le lettere si stringono un poco. */
  #page-clima .dm-cl-shell[data-dm-cl-zones="3"] .clima-page-mode-switch.dm-cl-switch .clima-page-mode-btn{padding:11px 4px!important;gap:5px!important;font-size:10.5px!important;letter-spacing:.3px!important;min-width:0!important}
  #page-clima .dm-cl-shell[data-dm-cl-zones="3"] .clima-page-mode-switch.dm-cl-switch .clima-page-mode-btn .dm-cl-tab-ic{display:none!important}
  #page-clima .dm-cl-shell[data-dm-cl-zones="3"] .dm-cl-tab-count{padding:1px 6px}
  /* Con tre zone e il Report le linguette sono quattro: il Report resta col
   * suo disegno e lascia il nome (lo dice l'etichetta per chi non vede). */
  #page-clima .dm-cl-shell[data-dm-cl-zones="3"] .clima-page-mode-switch.dm-cl-switch .dm-cl-tab-report .dm-cl-tab-ic{display:inline-flex!important}
  #page-clima .dm-cl-shell[data-dm-cl-zones="3"] .clima-page-mode-switch.dm-cl-switch .dm-cl-tab-report .dm-cl-tab-tx{display:none!important}
  #page-clima .dm-cl-shell[data-dm-cl-zones="3"] .clima-page-mode-switch.dm-cl-switch{grid-auto-columns:minmax(0,1fr)!important}
  #page-clima .dm-cl-shell[data-dm-cl-zones="3"] .clima-page-mode-switch.dm-cl-switch .dm-cl-tab-report{max-width:56px!important}
  .dm-cl-summary{width:100%}
  .dm-cl-bulk{flex:1 1 auto}
  .dm-cl-bulk button{flex:1 1 auto;justify-content:center;padding:11px 10px}
}

/* Due zone e il Report su un telefono stretto: tre linguette pari, il
 * fiocco e la fiamma se ne vanno (il nome basta) e il Report resta col solo
 * disegno, largo quanto un pollice. Senza, il fiocco toccava il bordo e le
 * tre linguette erano larghe ognuna a modo suo. */
@media(max-width:400px){
  #page-clima .dm-cl-shell[data-dm-cl-zones="2"][data-dm-cl-report="1"] .clima-page-mode-switch.dm-cl-switch{grid-auto-columns:minmax(0,1fr)!important}
  #page-clima .dm-cl-shell[data-dm-cl-zones="2"][data-dm-cl-report="1"] .clima-page-mode-switch.dm-cl-switch .clima-page-mode-btn{padding:11px 6px!important;gap:6px!important;font-size:11.5px!important;letter-spacing:.6px!important;min-width:0!important}
  #page-clima .dm-cl-shell[data-dm-cl-zones="2"][data-dm-cl-report="1"] .clima-page-mode-switch.dm-cl-switch .clima-page-mode-btn[data-dm-cl-zone] .dm-cl-tab-ic{display:none!important}
  #page-clima .dm-cl-shell[data-dm-cl-zones="2"][data-dm-cl-report="1"] .clima-page-mode-switch.dm-cl-switch .dm-cl-tab-report .dm-cl-tab-tx{display:none!important}
  #page-clima .dm-cl-shell[data-dm-cl-zones="2"][data-dm-cl-report="1"] .clima-page-mode-switch.dm-cl-switch .dm-cl-tab-report{max-width:56px!important}
  #page-clima .dm-cl-shell[data-dm-cl-zones="2"][data-dm-cl-report="1"] .dm-cl-tab-count{padding:1px 6px}
}

@media(prefers-reduced-motion:reduce){
  .dm-cl-shell *,.dm-cl-card *{transition:none!important;animation:none!important}
}

/* Con due obiettivi il meno e il piu' grandi del guscio non dicono quale
   numero muovono: se ne vanno, e la coppia ha i suoi (sotto, nella testata). */
.clima-popup[data-dm-cl-doppio="entrambi"] .clima-temp-btn{visibility:hidden;pointer-events:none}

/* ── La finestra del termostato, rifatta ─────────────────────────────────
 *
 * Una gerarchia sola: in cima la stanza e il nome; poi il riquadro dei gradi,
 * con la riga «adesso» (cosa sta facendo, i gradi in stanza, l'umidita') e
 * l'obiettivo grande col meno e il piu'; poi la modalita' a segmenti; poi i
 * preset, la ventola, le alette; in fondo il Programma. Un colore solo per
 * volta, quello di cosa l'unita' fa: arancio il caldo, azzurro il freddo,
 * grigio lo spento. Bersagli di almeno 44 punti sotto il dito. */
#clima-popup-overlay .clima-popup[data-dm-cpf]{
  --cpf-acc:#ea580c;--cpf-testo:var(--text,#0f172a);--cpf-dim:var(--text-dim,#64748b);
  --cpf-linea:var(--card-border,#e5eaf1);--cpf-fondo:var(--card-bg,#fff);--cpf-tenue:var(--surface-2,#f5f7fa);
  padding:20px 18px 18px;border-radius:28px;max-width:480px}
#clima-popup-overlay .clima-popup[data-dm-cpf] :is([data-tono],[data-dm-cpf-tono]){--tono:var(--cpf-acc)}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="caldo"],#clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="caldo"]{--cpf-acc:#ea580c;--tono:#ea580c}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="freddo"],#clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="freddo"]{--cpf-acc:#0284c7;--tono:#0284c7}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="spento"],#clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="spento"]{--cpf-acc:#64748b;--tono:#64748b}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="auto"],#clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="auto"]{--cpf-acc:#7c3aed;--tono:#7c3aed}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="secco"],#clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="secco"]{--cpf-acc:#0f766e;--tono:#0f766e}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="ventola"],#clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="ventola"]{--cpf-acc:#0e7490;--tono:#0e7490}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="notte"],#clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="notte"]{--cpf-acc:#4f46e5;--tono:#4f46e5}
html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="caldo"],html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="caldo"]{--cpf-acc:#fb923c;--tono:#fb923c}
html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="freddo"],html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="freddo"]{--cpf-acc:#38bdf8;--tono:#38bdf8}
html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="spento"],html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="spento"]{--cpf-acc:#94a3b8;--tono:#94a3b8}
html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="auto"],html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="auto"]{--cpf-acc:#a78bfa;--tono:#a78bfa}
html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="secco"],html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="secco"]{--cpf-acc:#2dd4bf;--tono:#2dd4bf}
html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="ventola"],html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="ventola"]{--cpf-acc:#22d3ee;--tono:#22d3ee}
html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-tono="notte"],html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf] [data-tono="notte"]{--cpf-acc:#818cf8;--tono:#818cf8}

/* La testa: la stanza piccola, il nome grande, e la X che non li tocca. */
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-popup-close{
  top:14px;right:14px;width:44px;height:44px;border-radius:14px;font-size:15px;
  background:var(--cpf-tenue);border:1px solid var(--cpf-linea);color:var(--cpf-dim)}
#clima-popup-overlay .clima-popup[data-dm-cpf] #cp-room{
  margin:2px 56px 2px 2px;font-size:12.5px;font-weight:700;letter-spacing:0;text-transform:none;
  color:var(--cpf-dim);gap:0;min-height:16px}
#clima-popup-overlay .clima-popup[data-dm-cpf] #cp-room:empty{min-height:8px;margin-bottom:0}
#clima-popup-overlay .clima-popup[data-dm-cpf] #cp-name{
  margin:0 56px 16px 2px;font-size:26px;line-height:1.15;letter-spacing:.2px;overflow-wrap:anywhere}

/* Il riquadro dei gradi. */
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-display{
  display:grid;grid-template-columns:56px minmax(0,1fr) 56px;
  grid-template-areas:"ora ora ora" "meno val piu";align-items:center;gap:16px 8px;
  margin:0 0 18px;padding:14px 14px 18px;border-radius:24px;
  border:1px solid color-mix(in srgb,var(--cpf-acc) 22%,var(--cpf-linea));
  background:linear-gradient(180deg,color-mix(in srgb,var(--cpf-acc) 10%,var(--cpf-fondo)),color-mix(in srgb,var(--cpf-acc) 3%,var(--cpf-fondo)))}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-acceso="false"] .clima-temp-display{
  border-color:var(--cpf-linea);background:var(--cpf-tenue)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-ora{
  grid-area:ora;display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:wrap;min-width:0}
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-btn{
  width:56px;height:56px;border-radius:18px;border:1px solid var(--cpf-linea);background:var(--cpf-fondo);
  color:var(--cpf-testo);box-shadow:0 2px 6px rgba(15,23,42,.07);font-size:0}
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-btn:first-of-type{grid-area:meno}
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-btn:last-of-type{grid-area:piu}
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-btn:hover{
  border-color:color-mix(in srgb,var(--cpf-acc) 55%,var(--cpf-linea));background:var(--cpf-fondo);color:var(--cpf-acc);transform:none}
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-btn:active{transform:scale(.95)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-btn:focus-visible{outline:2px solid var(--cpf-acc);outline-offset:2px}
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-center{grid-area:val;text-align:center;min-width:0}
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-val{
  font-size:64px;line-height:.95;font-variant-numeric:tabular-nums;color:var(--cpf-testo)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-unit{
  margin-top:6px;font-size:12.5px;font-weight:700;letter-spacing:0;text-transform:none;color:var(--cpf-dim)}
#clima-popup-overlay .clima-popup[data-dm-cpf] #cp-temp-curr{display:none}

/* La coppia (caldo e freddo): ognuno col suo nome, il suo meno, il numero e il
 * suo piu'. Sul telefono una sotto l'altra, dove c'e' posto affiancate. Senza
 * obiettivo (una ventola, un'unita' che non risponde) la testata tiene solo la
 * riga «adesso». */
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-obiettivo="doppio"] .clima-temp-display{grid-template-areas:"ora ora ora" "coppia coppia coppia"}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-obiettivo="nessuno"] .clima-temp-display{grid-template-areas:"ora ora ora";padding-bottom:14px}
#clima-popup-overlay .clima-popup[data-dm-cpf]:is([data-dm-cpf-obiettivo="doppio"],[data-dm-cpf-obiettivo="nessuno"]) :is(.clima-temp-btn,.clima-temp-center){display:none!important}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-coppia{grid-area:coppia;display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-estremo{
  display:grid;grid-template-columns:44px minmax(0,1fr) 44px;grid-template-areas:"nome nome nome" "passo passo passo";gap:6px;
  padding:10px 10px 12px;border-radius:18px;background:var(--cpf-fondo);
  border:1px solid color-mix(in srgb,var(--tono) 28%,var(--cpf-linea))}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-estremo-nome{
  grid-area:nome;font-size:12px;font-weight:800;color:var(--tono);text-align:center;letter-spacing:.2px}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-estremo-passo{grid-area:passo;display:flex;align-items:center;gap:6px;min-width:0}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-estremo-passo b{
  flex:1;min-width:0;text-align:center;font-size:32px;line-height:1;font-weight:800;font-variant-numeric:tabular-nums;color:var(--cpf-testo);white-space:nowrap}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-passo{
  flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:14px;cursor:pointer;
  border:1px solid var(--cpf-linea);background:var(--cpf-tenue);color:var(--cpf-testo)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-passo:hover{color:var(--tono);border-color:color-mix(in srgb,var(--tono) 55%,var(--cpf-linea))}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-passo:active{transform:scale(.95)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-passo:focus-visible{outline:2px solid var(--tono);outline-offset:2px}
@media (min-width:460px){
  #clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-coppia{grid-template-columns:repeat(2,minmax(0,1fr))}
}

/* «Adesso»: lo stato colorato a sinistra, le misure a destra. */
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-stato{
  display:inline-flex;align-items:center;gap:7px;min-height:30px;padding:0 12px 0 10px;border-radius:999px;
  font-size:13px;font-weight:800;color:var(--tono);background:color-mix(in srgb,var(--tono) 14%,transparent);white-space:nowrap}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-stato i{
  width:8px;height:8px;border-radius:50%;background:var(--tono);box-shadow:0 0 0 3px color-mix(in srgb,var(--tono) 22%,transparent)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-stato:is([data-dm-cpf-verso="spento"],[data-dm-cpf-verso="attesa"],[data-dm-cpf-verso="assente"]){
  color:var(--cpf-dim);background:color-mix(in srgb,var(--cpf-dim) 12%,transparent)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-stato[data-dm-cpf-verso="spento"] i{background:var(--cpf-dim);box-shadow:none}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-stato[data-dm-cpf-verso="attesa"] i{background:transparent;box-shadow:inset 0 0 0 2px var(--tono)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-stato[data-dm-cpf-verso="assente"] i{background:transparent;box-shadow:inset 0 0 0 2px var(--cpf-dim)}
@media (prefers-reduced-motion:no-preference){
  #clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-stato:is([data-dm-cpf-verso="caldo"],[data-dm-cpf-verso="freddo"],[data-dm-cpf-verso="secco"],[data-dm-cpf-verso="ventola"]) i{animation:dm-cpf-respira 2.4s ease-in-out infinite}
}
@keyframes dm-cpf-respira{50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--tono) 8%,transparent)}}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-misure{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-misura{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;color:var(--cpf-dim)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-misura b{font-size:15px;font-weight:800;color:var(--cpf-testo);font-variant-numeric:tabular-nums}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-misura small{font-size:11.5px;font-weight:600}

/* Il pannello sotto: niente card dentro la card, solo righe ben spaziate. */
#clima-popup-overlay .clima-popup[data-dm-cpf] [data-dm-cl-panel]{margin:0 0 4px}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-w-panel.dm-cpf{
  display:flex;flex-direction:column;margin:0;padding:0;border:0;border-radius:0;background:none;box-shadow:none;gap:16px}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf .dm-w-panel-row{flex-direction:column;align-items:stretch;gap:8px}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf .dm-w-panel-lbl{
  flex:none;margin:0 2px;font-size:12.5px;font-weight:700;letter-spacing:0;text-transform:none;color:var(--cpf-dim)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-modi{
  display:grid;grid-template-columns:repeat(var(--colonne,3),minmax(0,1fr));grid-auto-rows:58px;gap:4px;padding:4px;border-radius:18px;
  background:var(--cpf-tenue);border:1px solid var(--cpf-linea)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-modo{
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:0;height:58px;padding:6px 4px;
  border:0;border-radius:14px;background:transparent;color:var(--cpf-dim);font:inherit;font-size:12px;font-weight:750;
  line-height:1.15;text-align:center;cursor:pointer;transition:background .15s ease,color .15s ease,box-shadow .15s ease}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-modo span{display:block;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-modo[data-lungo] span{white-space:normal;line-height:1.1;text-align:center;overflow-wrap:normal}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-modo:hover{color:var(--cpf-testo)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-modo[data-on="true"]{
  color:var(--tono);background:var(--cpf-fondo);
  box-shadow:0 1px 3px rgba(15,23,42,.10),inset 0 0 0 1.5px color-mix(in srgb,var(--tono) 55%,transparent)}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-modo:focus-visible,
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-chip:focus-visible{outline:2px solid var(--cpf-acc);outline-offset:2px}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-chips{gap:6px}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-chip{
  min-height:44px;padding:0 15px;border-radius:14px;border:1px solid var(--cpf-linea);background:var(--cpf-fondo);
  color:var(--cpf-testo);font-size:13px;font-weight:700;box-shadow:none}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf-chip[data-on="true"]{
  color:var(--cpf-acc);border-color:color-mix(in srgb,var(--cpf-acc) 60%,transparent);
  background:color-mix(in srgb,var(--cpf-acc) 12%,var(--cpf-fondo));box-shadow:none}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf .dm-w-stepper{align-self:flex-start;padding:3px;border-radius:14px}
#clima-popup-overlay .clima-popup[data-dm-cpf] .dm-cpf .dm-w-stepper button{width:44px;height:40px;border-radius:11px;font-size:18px}

/* I due bottoni di accensione del guscio: via quando c'e' la modalita'
 * Spento fra i segmenti; altrimenti uno solo, quello che serve. */
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-power-row{margin:16px 0 0;gap:0}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-potenza="via"] .clima-power-row{display:none}
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-potenza="accendi"] #cp-btn-off,
#clima-popup-overlay .clima-popup[data-dm-cpf][data-dm-cpf-potenza="spegni"] #cp-btn-on{display:none}
#clima-popup-overlay .clima-popup[data-dm-cpf] .clima-pwr-btn{
  min-height:48px;padding:0 16px;border-radius:16px;border:1px solid var(--cpf-linea);background:var(--cpf-fondo);
  color:var(--cpf-testo);font-size:14.5px;font-weight:800;letter-spacing:0;text-transform:none;box-shadow:none;opacity:1!important;transform:none}
#clima-popup-overlay .clima-popup[data-dm-cpf] #cp-btn-on{background:var(--cpf-acc);border-color:transparent;color:#fff}
html[data-theme="dark"] #clima-popup-overlay .clima-popup[data-dm-cpf] #cp-btn-on{color:#0b1220}
@media (max-width:380px){
  #clima-popup-overlay .clima-popup[data-dm-cpf]{padding:18px 14px 16px}
  #clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-display{grid-template-columns:52px minmax(0,1fr) 52px;padding:12px 12px 16px}
  #clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-btn{width:52px;height:52px}
  #clima-popup-overlay .clima-popup[data-dm-cpf] .clima-temp-val{font-size:56px}
}

/* La ventilazione meccanica vive in questa pagina, quindi il suo vestito entra
 * nello stesso foglio: due fogli per una pagina sola sarebbero due posti in cui
 * cercare quando qualcosa si sposta. Le regole le scrive il suo modulo. */
${STILE_VMC}
${STILE_DEUMIDIFICATORI}
`;
}
