import {
  SOURCE_LOCALE,
  allStates,
  chiediAHomeAssistant,
  clean,
  cloneValue,
  conservaIlConfigurato,
  contatoreCheNonSiLegge,
  doc,
  elettrodomesticiDellImpianto,
  getDeviceVisual,
  getLocale,
  isCumulativeEnergyEntity,
  lexicalGlobal,
  normalizeDevice,
  pick,
  plantLoads,
  quandoSiCambiaPagina,
  readJson,
  root,
  senzaCadere
} from "./chunk-TQI7YEY7.js";
import {
  immaginePulita
} from "./chunk-YQJBIIR6.js";

// src/core/runtime-steps.js
function runSteps(steps, { onError } = {}) {
  const caduti = [];
  for (const step of steps || []) {
    const [name, run] = Array.isArray(step) ? step : [];
    if (typeof run !== "function") continue;
    try {
      run();
    } catch (error) {
      caduti.push(String(name));
      try {
        onError?.(String(name), error);
      } catch (_ignored) {
      }
    }
  }
  return caduti;
}
var stepReporter = (console_, prefisso) => (name, error) => console_?.error?.(`[DashboardModern] ${prefisso}: "${name}" non e' andato a buon fine`, error);

// src/core/energy-projection.js
var COOLING_SLOT_MAP = Object.freeze({
  "cooling.inverter_ac_temperature": "dm.energy_temperatura_ac_inverter",
  "cooling.inverter_dc_temperature": "dm.energy_temperatura_dc_inverter",
  "cooling.battery_temperature": "dm.energy_temperatura_batteria",
  "cooling.fan_power": "dm.energy_potenza_ventola_inverter",
  "cooling.fan_switch": "dm.energy_interruttore_ventola_inverter"
});
var ENERGY_SLOT_MAP = Object.freeze({
  ...COOLING_SLOT_MAP,
  "house.power": "dm.energy_potenza_consumo_casa",
  "house.daily_energy": "dm.energy_consumo_casa_oggi",
  "house.monthly_energy": "dm.energy_consumo_casa_mese",
  "house.annual_energy": "dm.energy_consumo_casa_anno",
  "house.total_energy": "dm.core_043",
  "grid.power": "dm.energy_potenza_scambio_rete",
  "grid.daily_import_energy": "dm.energy_energia_prelevata_oggi",
  "grid.daily_export_energy": "dm.energy_energia_immessa_oggi",
  "grid.monthly_import_energy": "dm.energy_rete_acquistata_mese",
  "grid.monthly_export_energy": "dm.energy_rete_venduta_mese",
  "grid.annual_import_energy": "dm.energy_rete_acquistata_anno",
  "grid.annual_export_energy": "dm.energy_rete_venduta_anno",
  "grid.total_import_energy": "dm.core_045",
  "grid.total_export_energy": "dm.core_044",
  "solar.power": "dm.energy_potenza_fotovoltaico",
  "solar.daily_energy": "dm.energy_produzione_solare_oggi",
  "solar.monthly_energy": "dm.energy_produzione_solare_mese",
  "solar.annual_energy": "dm.energy_produzione_solare_anno",
  "solar.total_energy": "dm.core_046",
  "battery.power": "dm.energy_potenza_batteria",
  "battery.soc": "dm.energy_stato_carica_batteria",
  "battery.daily_charged_energy": "dm.energy_batteria_caricata_oggi",
  "battery.monthly_charged_energy": "dm.energy_batteria_caricata_mese",
  "battery.annual_charged_energy": "dm.energy_batteria_caricata_anno",
  "battery.daily_discharged_energy": "dm.energy_batteria_scaricata_oggi",
  "battery.monthly_discharged_energy": "dm.energy_batteria_usata_mese",
  "battery.annual_discharged_energy": "dm.energy_batteria_usata_anno",
  "battery.total_charged_energy": "dm.core_041",
  "battery.total_discharged_energy": "dm.core_042"
});
var TOTAL_ENERGY_ALIASES = Object.freeze([
  {
    path: "house.total_energy",
    targets: {
      daily_energy: "dm.energy_consumo_casa_oggi",
      monthly_energy: "dm.energy_consumo_casa_mese",
      annual_energy: "dm.energy_consumo_casa_anno"
    }
  },
  {
    path: "grid.total_import_energy",
    targets: {
      daily_import_energy: "dm.energy_energia_prelevata_oggi",
      monthly_import_energy: "dm.energy_rete_acquistata_mese",
      annual_import_energy: "dm.energy_rete_acquistata_anno"
    }
  },
  {
    path: "grid.total_export_energy",
    targets: {
      daily_export_energy: "dm.energy_energia_immessa_oggi",
      monthly_export_energy: "dm.energy_rete_venduta_mese",
      annual_export_energy: "dm.energy_rete_venduta_anno"
    }
  },
  {
    path: "solar.total_energy",
    targets: {
      daily_energy: "dm.energy_produzione_solare_oggi",
      monthly_energy: "dm.energy_produzione_solare_mese",
      annual_energy: "dm.energy_produzione_solare_anno"
    }
  },
  {
    path: "battery.total_charged_energy",
    targets: {
      daily_charged_energy: "dm.energy_batteria_caricata_oggi",
      monthly_charged_energy: "dm.energy_batteria_caricata_mese",
      annual_charged_energy: "dm.energy_batteria_caricata_anno"
    }
  },
  {
    path: "battery.total_discharged_energy",
    targets: {
      daily_discharged_energy: "dm.energy_batteria_scaricata_oggi",
      monthly_discharged_energy: "dm.energy_batteria_usata_mese",
      annual_discharged_energy: "dm.energy_batteria_usata_anno"
    }
  }
]);
var REPORT_ICON_BY_TYPE = Object.freeze({
  forno: "♨️",
  oven: "♨️",
  frigo: "❄️",
  frigorifero: "❄️",
  fridge: "❄️",
  refrigerator: "❄️",
  congelatore: "🧊",
  freezer: "🧊",
  lavatrice: "🧺",
  washer: "🧺",
  washing_machine: "🧺",
  lavastoviglie: "🍽️",
  dishwasher: "🍽️",
  asciugatrice: "💨",
  dryer: "💨",
  microonde: "〰️",
  microwave: "〰️",
  boiler: "🚿",
  scaldabagno: "🚿",
  tv: "📺",
  televisore: "📺",
  condizionatore: "❄️",
  climatizzatore: "❄️",
  ventilatore: "🌀",
  fan: "🌀",
  robot: "🤖",
  aspirapolvere: "🧹",
  piano_cottura: "🔥",
  cappa: "🌬️",
  caffe: "☕",
  bollitore: "🫖",
  tostapane: "🍞"
});
var MDI_ICON_GLYPHS = Object.freeze({
  "mdi:stove": "♨️",
  "mdi:fridge-outline": "❄️",
  "mdi:fridge-bottom": "🧊",
  "mdi:washing-machine": "🧺",
  "mdi:dishwasher": "🍽️",
  "mdi:tumble-dryer": "💨",
  "mdi:microwave": "〰️",
  "mdi:water-boiler": "🚿",
  "mdi:television": "📺",
  "mdi:air-conditioner": "❄️",
  "mdi:fan": "🌀",
  "mdi:robot-vacuum": "🤖",
  "mdi:vacuum": "🧹",
  "mdi:coffee-maker": "☕",
  "mdi:kettle": "🫖",
  "mdi:toaster": "🍞",
  "mdi:flash": "⚡",
  "mdi:power-plug": "🔌",
  "mdi:devices": "🔌"
});
var configured = (value) => String(value || "").trim();
var normalizedToken = (value) => configured(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
function adoptEnergySlots(energy = {}, overrides = {}) {
  const oggetto2 = (valore) => valore && typeof valore === "object" && !Array.isArray(valore);
  const sorgente = oggetto2(energy) ? energy : {};
  const mappate = oggetto2(overrides) ? overrides : {};
  let fuori = sorgente;
  for (const [path, slot] of Object.entries(ENERGY_SLOT_MAP)) {
    const entita = configured(mappate[slot]);
    if (!entita || String(entita).startsWith("dm_derived.")) continue;
    const [group, key] = path.split(".");
    if (configured(fuori[group]?.[key])) continue;
    if (fuori === sorgente) fuori = { ...sorgente };
    fuori[group] = { ...oggetto2(fuori[group]) ? fuori[group] : {}, [key]: entita };
  }
  return fuori;
}
function projectEnergySlots(energy = {}, overrides = {}) {
  const result = { ...overrides };
  const totalPaths = new Set(TOTAL_ENERGY_ALIASES.map((definition) => definition.path));
  for (const [path, slot] of Object.entries(ENERGY_SLOT_MAP)) {
    if (totalPaths.has(path)) continue;
    const [group, key] = path.split(".");
    const value = configured(energy[group]?.[key]);
    if (value) result[slot] = value;
    else delete result[slot];
  }
  for (const definition of TOTAL_ENERGY_ALIASES) {
    const [group, totalKey] = definition.path.split(".");
    const totalEntity = configured(energy[group]?.[totalKey]);
    const totalSlot = ENERGY_SLOT_MAP[definition.path];
    const needsDerivation = Object.keys(definition.targets).some(
      (periodKey) => !configured(energy[group]?.[periodKey])
    );
    if (totalEntity && needsDerivation) result[totalSlot] = totalEntity;
    else delete result[totalSlot];
    for (const [periodKey, periodSlot] of Object.entries(definition.targets)) {
      const explicit = configured(energy[group]?.[periodKey]);
      if (explicit) result[periodSlot] = explicit;
      else delete result[periodSlot];
    }
  }
  return result;
}
function entityIds(item = {}) {
  return [
    item.total_energy_entity,
    item.report_entity,
    item.energy_entity,
    item.monthly_energy_entity,
    item.daily_energy_entity,
    item.history_entity,
    item.entity,
    ...item.entities || []
  ].map(
    (entry) => typeof entry === "string" ? entry : entry?.entity || entry?.entity_id || entry?.id || entry?.value
  ).map(configured).filter(Boolean);
}
function entityAttributes(states, entityId) {
  return states?.[entityId]?.attributes || {};
}
function entityUnit(states, entityId) {
  return configured(entityAttributes(states, entityId).unit_of_measurement).toLowerCase();
}
function isPowerUnit(unit) {
  return /^(w|kw|mw)$/.test(configured(unit).toLowerCase());
}
function isEnergyUnit(unit) {
  return /^(wh|kwh|mwh)$/.test(configured(unit).toLowerCase());
}
function isValidEnergyCandidate(states, entityId) {
  if (!entityId || isPowerUnit(entityUnit(states, entityId))) return false;
  const attributes = entityAttributes(states, entityId);
  if (!Object.keys(attributes).length) return true;
  return isEnergyUnit(entityUnit(states, entityId)) || configured(attributes.device_class).toLowerCase() === "energy";
}
function reportEntityForDevice(item = {}, states = globalThis.STATES || {}) {
  const candidates = [...new Set(entityIds(item))];
  const configuredReport = configured(item.report_entity);
  const userSelectedReport = item.metadata?.report_entity_explicit === true;
  if (userSelectedReport && isValidEnergyCandidate(states, configuredReport))
    return configuredReport;
  const explicitTotal = configured(item.total_energy_entity);
  if (isCumulativeEnergyEntity(explicitTotal, states)) return explicitTotal;
  if (contatoreCheNonSiLegge(explicitTotal, states)) return explicitTotal;
  if (isCumulativeEnergyEntity(configuredReport, states)) return configuredReport;
  const cumulative = candidates.find((entityId) => isCumulativeEnergyEntity(entityId, states));
  if (cumulative) return cumulative;
  const explicitPeriod = [
    item.monthly_energy_entity,
    item.energy_entity,
    item.daily_energy_entity,
    configuredReport
  ].map(configured).find((entityId) => isValidEnergyCandidate(states, entityId));
  if (explicitPeriod) return explicitPeriod;
  return candidates.find((entityId) => isEnergyUnit(entityUnit(states, entityId))) || candidates.find(
    (entityId) => configured(entityAttributes(states, entityId).device_class).toLowerCase() === "energy" && !isPowerUnit(entityUnit(states, entityId))
  ) || candidates.find(
    (entityId) => !isPowerUnit(entityUnit(states, entityId)) && /energy|energia|kwh|consum|total|totale/i.test(entityId)
  ) || "";
}
function lifetimeHistoryForDevice(item = {}, entity = "", states = globalThis.STATES || {}) {
  const storico = configured(item.history_entity);
  if (isCumulativeEnergyEntity(storico, states)) return storico;
  const totale = configured(item.total_energy_entity);
  if (isCumulativeEnergyEntity(totale, states) || contatoreCheNonSiLegge(totale, states))
    return totale;
  const candidates = [
    item.history_entity,
    item.total_energy_entity,
    item.report_entity,
    entity,
    ...entityIds(item)
  ].map(configured).filter(Boolean);
  return candidates.find((candidate) => isCumulativeEnergyEntity(candidate, states)) || "";
}
function glyphForMdi(icon) {
  const value = configured(icon).toLowerCase();
  if (MDI_ICON_GLYPHS[value]) return MDI_ICON_GLYPHS[value];
  if (/fridge|snowflake/.test(value)) return "❄️";
  if (/stove|fire/.test(value)) return "♨️";
  if (/wash/.test(value)) return "🧺";
  if (/dish/.test(value)) return "🍽️";
  if (/dryer|wind|fan/.test(value)) return "💨";
  if (/water|boiler|shower/.test(value)) return "🚿";
  if (/television/.test(value)) return "📺";
  if (/coffee/.test(value)) return "☕";
  if (/kettle/.test(value)) return "🫖";
  if (/toaster/.test(value)) return "🍞";
  return "⚡";
}
function reportGlyphByType(...tokens) {
  for (const candidate of tokens.map(normalizedToken).filter(Boolean)) {
    if (REPORT_ICON_BY_TYPE[candidate]) return REPORT_ICON_BY_TYPE[candidate];
    const match = Object.keys(REPORT_ICON_BY_TYPE).find((key) => candidate.includes(key));
    if (match) return REPORT_ICON_BY_TYPE[match];
  }
  return "";
}
function reportIconForDevice(item = {}) {
  const override = configured(item.report_icon);
  if (override) return override.startsWith("mdi:") ? glyphForMdi(override) : override;
  const visual = getDeviceVisual(item);
  const chosenIcon = visual?.kind === "icon" && visual.value && !/^mdi:devices?$/i.test(visual.value) ? visual.value : "";
  if (chosenIcon) return glyphForMdi(chosenIcon);
  const byType = reportGlyphByType(
    visual?.kind === "asset" ? visual.value : "",
    item.visual_key,
    item.device_type,
    item.type,
    item.category,
    item.name
  );
  if (byType) return byType;
  const loose = configured(item.emoji_icon || item.icon);
  if (loose) return loose.startsWith("mdi:") ? glyphForMdi(loose) : loose;
  return visual?.kind === "icon" && visual.value ? glyphForMdi(visual.value) : "⚡";
}
function canonicalReportDevices(appliances = [], loads = [], states = globalThis.STATES || {}, impianto = null) {
  const seenEntities = /* @__PURE__ */ new Set();
  const suoi = impianto?.plant ? [
    ...elettrodomesticiDellImpianto(appliances, impianto.plant, {
      impianti: impianto.list || [impianto.plant],
      carichi: loads,
      stanze: impianto.stanze || []
    }),
    ...plantLoads(loads, impianto.plant, impianto.index || 0)
  ] : [...appliances, ...loads];
  return suoi.filter(
    (item) => item.show_in_report !== false && (item.show_in_report === true || entityIds(item).length > 0)
  ).sort((a, b) => (a.report_order ?? a.order ?? 0) - (b.report_order ?? b.order ?? 0)).map((item, index) => {
    const entity = reportEntityForDevice(item, states);
    const visual = getDeviceVisual(item);
    const history = lifetimeHistoryForDevice(item, entity, states);
    return {
      key: item.id || `report-${index}`,
      name: item.report_label || item.name || item.id,
      icon: reportIconForDevice(item),
      visual,
      visual_key: item.visual_key || "",
      image: visual?.kind === "image" ? visual.value : "",
      entity,
      history,
      cumulative: Boolean(history)
    };
  }).filter((item) => {
    if (!item.entity || seenEntities.has(item.entity)) return false;
    seenEntities.add(item.entity);
    return true;
  });
}

// src/core/strategie-telecamera.js
var pulito = (valore) => String(valore ?? "").trim();
var ATTESE = Object.freeze({
  WEBRTC: 3e3,
  /* Il video dritto da go2rtc, trattato dall'add-on (`opzioni.diretta`): il
   * tempo perche' go2rtc si colleghi alla telecamera, risponda, e il video si
   * colleghi. In casa e' un secondo; da fuori casa non si collega, e allora
   * questo e' quanto si perde prima di tornare alla strada di Home Assistant
   * — una volta, poi la plancia per un po' non ci riprova. */
  DIRETTA: 6e3,
  HLS_LOCALE: 1e4,
  HLS_SVEGLIA: 25e3,
  /* Il proxy dal vivo risponde appena ha un'immagine. E' la strada di chi un
   * flusso non ce l'ha, non un tentativo dopo altri: se non ha nemmeno
   * un'immagine restano le istantanee, che non costano attesa. Il tempo e' uno
   * solo — chi dorme e chi no aspettano lo stesso, perche' qui non c'e' niente
   * da svegliare: si chiede un fotogramma e o arriva o non arriva. */
  MJPEG_SVEGLIA: 8e3
});
var SA_TRASMETTERE = 2;
function tipiDiFlusso(stato = {}, capacita = null) {
  const elenco = elencoDetto(capacita);
  if (elenco) return new Set(elenco.map((tipo) => pulito(tipo).toLowerCase()).filter(Boolean));
  const attributi = stato?.attributes || {};
  const vecchio = pulito(attributi.frontend_stream_type).toLowerCase();
  if (vecchio) return /* @__PURE__ */ new Set([vecchio]);
  const sa = Number(attributi.supported_features);
  return new Set(Number.isFinite(sa) && (sa & SA_TRASMETTERE) === SA_TRASMETTERE ? ["hls"] : []);
}
function elencoDetto(capacita) {
  const dette = capacita?.frontend_stream_types;
  return dette instanceof Set ? [...dette] : Array.isArray(dette) ? dette : null;
}
var CHE_DORMONO = Object.freeze([
  "ring",
  "arlo",
  "aarlo",
  "blink",
  "nest",
  "eufy",
  "wyze",
  "tuya"
]);
function siSveglia(stato = {}) {
  const attributi = stato?.attributes || {};
  const indizi = `${pulito(stato?.entity_id)} ${pulito(attributi.friendly_name)} ${pulito(attributi.brand)}`.toLowerCase();
  return CHE_DORMONO.some((nome) => indizi.includes(nome));
}
function attesaDelFlusso(stato = {}, capacita = null) {
  return siSveglia(stato) || soloWebRtcNativo(capacita) ? ATTESE.HLS_SVEGLIA : ATTESE.HLS_LOCALE;
}
function soloWebRtcNativo(capacita = null) {
  const elenco = elencoDetto(capacita);
  if (!elenco) return false;
  const tipi = new Set(elenco.map((tipo) => pulito(tipo).toLowerCase()));
  return tipi.has("web_rtc") && !tipi.has("hls");
}
function strategieDellaTelecamera(cam = {}, stato = {}, opzioni = {}) {
  const nomeDelFlusso = pulito(cam.stream);
  const go2rtc = Boolean(nomeDelFlusso) && opzioni.go2rtcRaggiungibile !== false;
  const appenaCaduta = pulito(opzioni.appenaCaduta);
  const dorme = siSveglia(stato);
  const attesaDelSuoFlusso = attesaDelFlusso(stato, opzioni.capacita);
  const webrtcNelBrowser = opzioni.webrtcNelBrowser !== false;
  const hlsNelBrowser = opzioni.hlsNelBrowser !== false;
  const tipi = tipiDiFlusso(stato, opzioni.capacita);
  const nativa = tipi.has("web_rtc");
  const diretta = opzioni.diretta === true;
  const strade = [];
  const scelta = (nome) => strade.some((strada) => strada.nome === nome && !strada.salta);
  const GIA_SCELTA = "strada-gia-scelta";
  if (!webrtcNelBrowser) strade.push({ nome: "WebRTC", salta: "browser-senza-webrtc" });
  else if (appenaCaduta === "WebRTC" && (go2rtc || nativa || diretta))
    strade.push({ nome: "WebRTC", salta: "appena-caduta" });
  else if (go2rtc) strade.push({ nome: "WebRTC", attesa: ATTESE.WEBRTC, flusso: nomeDelFlusso });
  else if (nativa || diretta)
    strade.push({
      nome: "WebRTC",
      /* Una telecamera in cloud che negozia in nativo deve prima svegliarsi:
       * il tempo e' quello della sveglia, non quello della rete di casa. E qui
       * l'attesa non e' buttata — e' la strada scelta, non una prova.
       *
       * Con la diretta davanti il tempo e' la somma dei due: se go2rtc non si
       * raggiunge, alla nativa deve restare tutto il suo. Chi ha solo la
       * diretta ha solo il suo, e dopo tocca all'HLS o al proxy. */
      attesa: (nativa ? attesaDelSuoFlusso : 0) + (diretta ? ATTESE.DIRETTA : 0),
      /* `nativa` dice al guscio COME si negozia — per entita', sul filo di
       * casa — ed e' cosi' anche per la diretta. */
      nativa: true,
      ...diretta ? { diretta: true } : {}
    });
  else
    strade.push({
      nome: "WebRTC",
      salta: nomeDelFlusso ? "go2rtc-fuori-portata" : "senza-nome-di-flusso"
    });
  const webrtcInCorsa = scelta("WebRTC");
  const flussoHls = tipi.has("hls");
  if (webrtcInCorsa) strade.push({ nome: "HLS", salta: GIA_SCELTA });
  else if (!hlsNelBrowser) strade.push({ nome: "HLS", salta: "browser-senza-hls" });
  else if (!flussoHls) strade.push({ nome: "HLS", salta: "senza-flusso-dichiarato" });
  else
    strade.push({
      nome: "HLS",
      attesa: attesaDelSuoFlusso,
      sveglia: dorme
    });
  strade.push({ nome: "MJPEG", attesa: ATTESE.MJPEG_SVEGLIA, sveglia: dorme });
  strade.push({ nome: "Istantanee" });
  return strade;
}
function stradaScelta(strade = []) {
  return strade.find((strada) => !strada?.salta && pulito(strada?.nome) !== "Istantanee") || null;
}
var daProvare = (strade = []) => strade.filter((strada) => !strada.salta);
function diagnosi(tentativi = []) {
  return tentativi.map((tentativo) => ({
    nome: pulito(tentativo?.nome),
    salta: pulito(tentativo?.salta) || null,
    errore: pulito(tentativo?.errore) || null
  })).filter((tentativo) => tentativo.nome);
}

// src/sections/telecamera-capacita-section.js
var KEY = "__DASHBOARDMODERN_TELECAMERA_CAPACITA__";
var state = root[KEY] ||= {
  installed: false,
  /* entity → { frontend_stream_types: [...] } quando ha risposto, oppure
   * `{ caduta: quando }` quando la domanda è stata fatta e non ha risposto. */
  dette: /* @__PURE__ */ new Map(),
  /* entity → la domanda che sta viaggiando: chi arriva mentre viaggia la
   * aspetta, invece di rifarla o di andare avanti senza. */
  inCorso: /* @__PURE__ */ new Map()
};
var ATTESA = 6e3;
var RIPROVA_DOPO = 3e4;
function siPuoRichiedere(entity, adesso) {
  const detta = state.dette.get(entity);
  if (detta === void 0) return true;
  if (detta && typeof detta === "object" && Array.isArray(detta.frontend_stream_types))
    return false;
  const quando = Number(detta?.caduta) || 0;
  return adesso - quando >= RIPROVA_DOPO;
}
function telecamereDiCasa() {
  try {
    const lette = root.getCameras?.();
    if (Array.isArray(lette)) return lette;
  } catch (_errore) {
  }
  const salvate = readJson("cd_cameras", []);
  return Array.isArray(salvate) ? salvate : [];
}
function entitaDelle(righe) {
  const viste = /* @__PURE__ */ new Set();
  for (const riga of righe) {
    const entity = clean(riga?.entity || riga?.camera_entity);
    if (entity.startsWith("camera.")) viste.add(entity);
  }
  return [...viste];
}
function capacitaDellaTelecamera(entity) {
  const detta = state.dette.get(clean(entity));
  return Array.isArray(detta?.frontend_stream_types) ? detta : null;
}
function capacitaChieste(entity) {
  return Boolean(capacitaDellaTelecamera(entity));
}
async function chiediLeCapacita(entity, adesso = Date.now(), { forza = false } = {}) {
  const cercata = clean(entity);
  if (!cercata.startsWith("camera.")) return null;
  const inViaggio = state.inCorso.get(cercata);
  if (inViaggio) return inViaggio;
  if (capacitaChieste(cercata) || !forza && !siPuoRichiedere(cercata, adesso))
    return capacitaDellaTelecamera(cercata);
  const domanda = chiedi(cercata).finally(() => state.inCorso.delete(cercata));
  state.inCorso.set(cercata, domanda);
  return domanda;
}
async function chiedi(cercata) {
  try {
    const risposta = await chiediAHomeAssistant(
      { type: "camera/capabilities", entity_id: cercata },
      ATTESA
    );
    const tipi = risposta?.frontend_stream_types;
    const elenco = tipi instanceof Set ? [...tipi] : Array.isArray(tipi) ? tipi : null;
    state.dette.set(
      cercata,
      elenco ? { frontend_stream_types: elenco } : { caduta: Date.now() }
    );
  } catch (_errore) {
    state.dette.set(cercata, { caduta: Date.now() });
  }
  return capacitaDellaTelecamera(cercata);
}
async function capacitaInArrivo(entity) {
  const cercata = clean(entity);
  const inViaggio = state.inCorso.get(cercata);
  if (inViaggio) await inViaggio.catch(() => null);
  return capacitaDellaTelecamera(cercata);
}
function chiediLeCapacitaDiTutte(adesso = Date.now()) {
  for (const entity of entitaDelle(telecamereDiCasa())) {
    if (state.inCorso.has(entity) || !siPuoRichiedere(entity, adesso)) continue;
    chiediLeCapacita(entity, adesso).catch(() => {
    });
  }
}
state.dirette ||= {
  telecamere: /* @__PURE__ */ new Set(),
  /* Le telecamere chieste oltre a quelle della scheda Telecamere: il pannello
   * a muro e la Home ne mostrano anche di non configurate. */
  altre: /* @__PURE__ */ new Set(),
  chieste: /* @__PURE__ */ new Set(),
  chiestoIl: 0,
  inCorso: null,
  senza: false,
  /* Se nell'add-on l'indirizzo di go2rtc c'è: `null` finché non l'ha detto. */
  acceso: null,
  reteCadutaIl: 0,
  cadute: /* @__PURE__ */ new Map(),
  /* Le telecamere a cui go2rtc ha risposto senza video, e quando. */
  mute: /* @__PURE__ */ new Map(),
  /* La telecamera che il popup sta guardando dritta da go2rtc, se ce n'è una. */
  nelPopup: ""
};
state.dirette.mute ||= /* @__PURE__ */ new Map();
var DIRETTE_OGNI = 6e4;
var PAUSA_DELLA_RETE = 10 * 6e4;
var PAUSA_DELLA_TELECAMERA = 6e4;
var PAUSA_SENZA_VIDEO = 10 * 6e4;
function vaDiretta(entity, adesso = Date.now()) {
  const dirette = state.dirette;
  const cercata = clean(entity);
  if (!cercata || !dirette.telecamere.has(cercata)) return false;
  if (dirette.reteCadutaIl && adesso - dirette.reteCadutaIl < PAUSA_DELLA_RETE) return false;
  const muta = dirette.mute.get(cercata);
  if (muta && adesso - muta < PAUSA_SENZA_VIDEO) return false;
  const caduta = dirette.cadute.get(cercata);
  return !(caduta && adesso - caduta < PAUSA_DELLA_TELECAMERA);
}
function laDirettaNonVa(entity, { rete = false, senzaVideo = false } = {}, adesso = Date.now()) {
  if (senzaVideo) state.dirette.mute.set(clean(entity), adesso);
  else if (rete) state.dirette.reteCadutaIl = adesso;
  else state.dirette.cadute.set(clean(entity), adesso);
}
function laDirettaVa(entity) {
  state.dirette.reteCadutaIl = 0;
  state.dirette.cadute.delete(clean(entity));
  state.dirette.mute.delete(clean(entity));
}
function ilPopupGuardaDritta(entity = "") {
  state.dirette.nelPopup = clean(entity);
}
function laDirettaDelPopupNonSiVede(adesso = Date.now()) {
  const entity = state.dirette.nelPopup;
  if (!entity) return false;
  state.dirette.nelPopup = "";
  laDirettaNonVa(entity, { senzaVideo: true }, adesso);
  return true;
}
function telecamereDaChiedere() {
  return [.../* @__PURE__ */ new Set([...entitaDelle(telecamereDiCasa()), ...state.dirette.altre])];
}
function chiediLeDirette(adesso = Date.now(), { forza = false, ancheSenzaTelecamere = false } = {}) {
  const dirette = state.dirette;
  if (dirette.inCorso) return dirette.inCorso;
  if (dirette.senza) return Promise.resolve(false);
  if (!forza && dirette.chiestoIl && adesso - dirette.chiestoIl < DIRETTE_OGNI)
    return Promise.resolve(false);
  const entita = telecamereDaChiedere();
  if (!entita.length && !ancheSenzaTelecamere) {
    dirette.telecamere = /* @__PURE__ */ new Set();
    return Promise.resolve(false);
  }
  dirette.chiestoIl = adesso;
  dirette.inCorso = chiediAHomeAssistant({ type: "ponte/go2rtc/stato", entita }, ATTESA).then(
    (risposta) => {
      const elenco = Array.isArray(risposta?.telecamere) ? risposta.telecamere : [];
      dirette.telecamere = new Set(elenco.map((una) => clean(una)).filter(Boolean));
      dirette.chieste = new Set(entita);
      dirette.acceso = typeof risposta?.acceso === "boolean" ? risposta.acceso : elenco.length ? true : null;
      return true;
    },
    (errore) => {
      dirette.telecamere = /* @__PURE__ */ new Set();
      const codice = clean(errore?.code);
      if (codice === "unknown_command" || codice === "unknown_type" || /not permitted/i.test(clean(errore?.message)))
        dirette.senza = true;
      else if (clean(errore?.message) === "socket") dirette.chiestoIl = 0;
      else dirette.chieste = new Set(entita);
      return false;
    }
  ).finally(() => {
    dirette.inCorso = null;
  });
  return dirette.inCorso;
}
async function direttaInArrivo(entity, adesso = Date.now()) {
  const dirette = state.dirette;
  const cercata = clean(entity);
  if (!cercata.startsWith("camera.") || dirette.senza) return false;
  if (dirette.inCorso) await dirette.inCorso.catch(() => false);
  if (!dirette.chieste.has(cercata)) {
    if (!entitaDelle(telecamereDiCasa()).includes(cercata)) dirette.altre.add(cercata);
    await chiediLeDirette(adesso, { forza: true }).catch(() => false);
  }
  return vaDiretta(cercata, adesso);
}
function statoDelGo2rtcDiretto(adesso = Date.now()) {
  const dirette = state.dirette;
  const stato = dirette.senza ? "senza" : dirette.acceso === true ? "acceso" : dirette.acceso === false ? "spento" : "ignoto";
  let senzaVideo = 0;
  for (const [una, quando] of dirette.mute)
    if (dirette.telecamere.has(una) && adesso - quando < PAUSA_SENZA_VIDEO) senzaVideo += 1;
  return {
    stato,
    telecamere: dirette.telecamere.size,
    chieste: dirette.chieste.size,
    senzaVideo
  };
}
function installTelecameraCapacita() {
  if (state.installed) return false;
  state.installed = true;
  for (const evento of [
    "dashboardmodern:runtime-ready",
    "dashboardmodern:states-ready",
    "dashboardmodern:bridge-ready"
  ])
    root.addEventListener?.(evento, () => {
      chiediLeCapacitaDiTutte();
      chiediLeDirette().catch(() => {
      });
    });
  root.addEventListener?.("dashboardmodern:config-saved", () => {
    chiediLeCapacitaDiTutte();
    chiediLeDirette(Date.now(), { forza: true }).catch(() => {
    });
  });
  root.addEventListener?.("online", () => {
    state.dirette.reteCadutaIl = 0;
  });
  chiediLeCapacitaDiTutte();
  chiediLeDirette().catch(() => {
  });
  return true;
}

// src/core/telecamera-parla.js
var pulito2 = (valore) => String(valore ?? "").trim();
function puoParlare(cam = {}) {
  const scelta = cam?.parla;
  return scelta === true || scelta === "true" || scelta === 1 || scelta === "1";
}
function laRispostaAscolta(sdp) {
  const sezioni = pulito2(sdp).split(/\r?\n(?=m=)/).slice(1);
  return sezioni.some((sezione) => {
    const righe = sezione.split(/\r?\n/);
    const testa = /^m=audio\s+(\d+)\s/.exec(righe[0] || "");
    if (!testa || Number(testa[1]) === 0) return false;
    return !righe.some((riga) => /^a=(inactive|sendonly)\s*$/.test(riga.trim()));
  });
}
var PERCHE_NON_PARLA = Object.freeze({
  SENZA_HTTPS: "senza-https",
  SENZA_MICROFONO: "senza-microfono",
  MICROFONO_NEGATO: "microfono-negato",
  NON_ASCOLTA: "non-ascolta",
  NON_SI_COLLEGA: "non-si-collega"
});
function percheNonParla(errore) {
  const nome = pulito2(errore?.name);
  const detto = pulito2(errore?.message);
  if (Object.values(PERCHE_NON_PARLA).includes(detto)) return detto;
  if (nome === "NotAllowedError" || nome === "SecurityError")
    return PERCHE_NON_PARLA.MICROFONO_NEGATO;
  if (nome === "NotFoundError" || nome === "NotReadableError")
    return PERCHE_NON_PARLA.SENZA_MICROFONO;
  return PERCHE_NON_PARLA.NON_SI_COLLEGA;
}

// src/core/telecamera-webrtc.js
var pulito3 = (valore) => String(valore ?? "").trim();
function tipoDiFlusso(stato = {}, capacita = null) {
  const vecchio = pulito3(stato?.attributes?.frontend_stream_type).toLowerCase();
  if (!capacita && vecchio === "webrtc") return "web_rtc";
  const tipi = tipiDiFlusso(stato || {}, capacita);
  if (tipi.has("web_rtc")) return "web_rtc";
  if (tipi.has("hls")) return "hls";
  return "";
}
var STUN_DI_RIPIEGO = Object.freeze([{ urls: "stun:stun.l.google.com:19302" }]);
function serverIce(risposta) {
  const configurazione = risposta?.configuration || risposta || {};
  const elenco = Array.isArray(configurazione.iceServers) ? configurazione.iceServers : [];
  const validi = elenco.filter(
    (voce) => voce && (typeof voce.urls === "string" || Array.isArray(voce.urls))
  );
  return {
    iceServers: validi.length ? validi : [...STUN_DI_RIPIEGO],
    /* `getCandidatesUpfront`: alcuni server vogliono l'offerta gia' completa
     * dei candidati, senza trickle. Lo dice Home Assistant. */
    tuttiPrima: Boolean(risposta?.getCandidatesUpfront ?? configurazione.getCandidatesUpfront),
    /* `dataChannel`: il canale dati che alcune integrazioni vogliono trovare
     * nell'offerta (#164). Il lettore di Home Assistant lo apre quando c'e', e
     * un'offerta senza e' un'offerta diversa da quella che l'integrazione ha
     * provato. */
    canaleDati: pulito3(risposta?.dataChannel ?? configurazione.dataChannel)
  };
}
function candidatoInJson(candidato) {
  if (!candidato) return null;
  const dato = typeof candidato.toJSON === "function" ? candidato.toJSON() : candidato;
  const testo = pulito3(dato?.candidate);
  if (!testo) return null;
  return {
    candidate: testo,
    sdpMid: dato.sdpMid ?? null,
    sdpMLineIndex: Number.isFinite(dato.sdpMLineIndex) ? dato.sdpMLineIndex : null
  };
}
function candidatoDaEvento(evento) {
  const grezzo = evento?.candidate;
  if (!grezzo) return null;
  if (typeof grezzo === "string") return { candidate: grezzo, sdpMid: null, sdpMLineIndex: 0 };
  return candidatoInJson(grezzo);
}
var CANDIDATI_ENTRO = 1e3;
function tipoDelCandidato(candidato) {
  const testo = typeof candidato === "string" ? candidato : candidato?.candidate;
  const trovato = /\styp\s+([a-z]+)/i.exec(String(testo ?? ""));
  return trovato ? trovato[1].toLowerCase() : "";
}
function hannoIlProtocollo(iceServers, protocollo) {
  for (const voce of Array.isArray(iceServers) ? iceServers : []) {
    const indirizzi = Array.isArray(voce?.urls) ? voce.urls : [voce?.urls];
    if (indirizzi.some((uno) => protocollo.test(String(uno ?? "")))) return true;
  }
  return false;
}
function candidatiCheBastano(tipi, iceServers) {
  const arrivati = tipi instanceof Set ? tipi : new Set(tipi || []);
  if (hannoIlProtocollo(iceServers, /^turns?:/i)) return arrivati.has("relay");
  if (hannoIlProtocollo(iceServers, /^stuns?:/i)) return arrivati.has("srflx");
  return arrivati.size > 0;
}
var PAUSA_VIDEO_MS = 6e4;
function videoInPausa(immagine, adesso = Date.now()) {
  const fino = Number(immagine?.dataset?.dmCameraVideoPausa);
  return Number.isFinite(fino) && fino > adesso;
}
function mettiInPausaIlVideo(immagine, adesso = Date.now(), durata = PAUSA_VIDEO_MS) {
  if (!immagine?.dataset) return 0;
  const fino = adesso + Math.max(0, Number(durata) || 0);
  immagine.dataset.dmCameraVideoPausa = String(fino);
  return fino;
}
function ilVideoDipinge(video) {
  if (!video || !(Number(video.videoWidth) > 0)) return false;
  try {
    const qualita = video.getVideoPlaybackQuality?.();
    if (qualita && Number.isFinite(qualita.totalVideoFrames) && qualita.totalVideoFrames === 0)
      return false;
  } catch (_errore) {
  }
  return true;
}
function fotogrammiDelVideo(video) {
  try {
    const n = video?.getVideoPlaybackQuality?.()?.totalVideoFrames;
    return Number.isFinite(n) ? n : null;
  } catch (_errore) {
    return null;
  }
}
var PAUSA_SENZA_IMMAGINE_MS = 10 * 6e4;
var PAUSA_VIDEO_FERMO_MS = 5 * 6e4;
var VIDEO_FERMO_DOPO_MS = 12e3;
function ilVideoSiEFermato(memoria, fotogrammi, adesso, { siVede = true } = {}) {
  if (!memoria) return false;
  if (!siVede || fotogrammi === null || fotogrammi === void 0) {
    memoria.fermoDa = 0;
    return false;
  }
  if (fotogrammi !== memoria.fotogrammi) {
    memoria.fotogrammi = fotogrammi;
    memoria.fermoDa = 0;
    return false;
  }
  memoria.fermoDa ||= adesso;
  return adesso - memoria.fermoDa >= VIDEO_FERMO_DOPO_MS;
}
function senzaImmagineFinoA(registro, entity, adesso = Date.now()) {
  const fino = Number(registro?.get?.(pulito3(entity)));
  return Number.isFinite(fino) && fino > adesso ? fino : 0;
}
function segnaSenzaImmagine(registro, entity, adesso = Date.now(), durata) {
  const chi = pulito3(entity);
  if (!registro?.set || !chi) return 0;
  const fino = adesso + (Number(durata) > 0 ? Number(durata) : PAUSA_SENZA_IMMAGINE_MS);
  registro.set(chi, fino);
  return fino;
}
var ATTESA_VIDEO = Object.freeze({ SVEGLIA: 25e3, LOCALE: 12e3 });
function attesaDelVideo(stato = {}) {
  const acceso2 = pulito3(stato?.state).toLowerCase() === "streaming";
  return acceso2 ? ATTESA_VIDEO.LOCALE : ATTESA_VIDEO.SVEGLIA;
}

// src/sections/telecamera-webrtc-section.js
var KEY2 = "__DASHBOARDMODERN_TELECAMERA_WEBRTC__";
var state2 = root[KEY2] ||= { installed: false, sessioni: /* @__PURE__ */ new Map() };
state2.ice ||= /* @__PURE__ */ new Map();
state2.senzaImmagine ||= /* @__PURE__ */ new Map();
async function faiPartireIlVideo(video, { conAudio = false } = {}) {
  if (!video || typeof video.play !== "function") return "";
  const prova = async (muto) => {
    video.muted = muto;
    if (muto) video.setAttribute("muted", "");
    else {
      video.removeAttribute("muted");
      try {
        video.volume = 1;
      } catch (_errore) {
      }
    }
    await video.play();
  };
  if (conAudio) {
    try {
      await prova(false);
      try {
        root.dmHideAudioMini?.();
      } catch (_errore) {
      }
      return "audio";
    } catch (_errore) {
    }
  }
  try {
    await prova(true);
    if (conAudio) {
      try {
        root.dmShowAudioMini?.();
      } catch (_errore) {
      }
    }
    return "muto";
  } catch (_errore) {
  }
  return "fermo";
}
function presa() {
  const socket = lexicalGlobal("ws");
  const pending = lexicalGlobal("pendingWsCallbacks");
  if (!socket || socket.readyState !== 1 || !pending) throw new Error("socket");
  return { socket, pending };
}
function prossimoId() {
  return root.eval("msgId++");
}
function sottoscrivi(payload, gestore) {
  const { socket, pending } = presa();
  const id = prossimoId();
  const avvolto = (messaggio) => gestore(messaggio);
  avvolto.keepAlive = true;
  pending[id] = avvolto;
  socket.send(JSON.stringify({ ...payload, id }));
  return {
    id,
    chiudi() {
      delete pending[id];
      try {
        if (socket.readyState === 1)
          socket.send(
            JSON.stringify({ id: prossimoId(), type: "unsubscribe_events", subscription: id })
          );
      } catch (_error) {
      }
    }
  };
}
function spedisci(payload) {
  const { socket } = presa();
  socket.send(JSON.stringify({ ...payload, id: prossimoId() }));
}
var DURATA_DEI_SERVER_ICE = 5 * 6e4;
function serverIceDiCasa(entity, adesso = Date.now()) {
  const tenuta = state2.ice.get(entity);
  if (tenuta && adesso - tenuta.quando < DURATA_DEI_SERVER_ICE) return tenuta.promessa;
  const promessa = chiediAHomeAssistant(
    { type: "camera/webrtc/get_client_config", entity_id: entity },
    4e3
  ).then(serverIce, () => {
    if (state2.ice.get(entity)?.promessa === promessa) state2.ice.delete(entity);
    return serverIce(null);
  });
  state2.ice.set(entity, { quando: adesso, promessa });
  return promessa;
}
function preparaLeTelecamere() {
  let preparate = 0;
  try {
    presa();
  } catch (_error) {
    return 0;
  }
  const stati = allStates() || {};
  for (const cam of root.getCameras?.() || []) {
    const entity = clean(cam?.entity);
    if (!entity || tipoDiFlusso(stati[entity], capacitaDellaTelecamera(entity)) !== "web_rtc")
      continue;
    serverIceDiCasa(entity);
    preparate += 1;
  }
  return preparate;
}
function raccoltaIceFinita(pc, attesa = 2500) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const fine = () => {
      pc.removeEventListener("icegatheringstatechange", controlla);
      resolve();
    };
    const controlla = () => {
      if (pc.iceGatheringState === "complete") fine();
    };
    pc.addEventListener("icegatheringstatechange", controlla);
    root.setTimeout?.(fine, attesa);
  });
}
function candidatiNellOfferta(pc, iceServers, tetto = CANDIDATI_ENTRO, quandoSiPuoSmettere = null) {
  if (pc?.iceGatheringState === "complete" || typeof pc?.addEventListener !== "function")
    return Promise.resolve();
  return new Promise((resolve) => {
    const tipi = /* @__PURE__ */ new Set();
    let timer = 0;
    const fine = () => {
      pc.removeEventListener?.("icecandidate", arrivato);
      pc.removeEventListener?.("icegatheringstatechange", controlla);
      root.clearTimeout?.(timer);
      resolve();
    };
    function arrivato(evento) {
      if (!evento?.candidate) return fine();
      const tipo = tipoDelCandidato(evento.candidate);
      if (tipo) tipi.add(tipo);
      if (candidatiCheBastano(tipi, iceServers)) fine();
    }
    function controlla() {
      if (pc.iceGatheringState === "complete") fine();
    }
    pc.addEventListener("icecandidate", arrivato);
    pc.addEventListener("icegatheringstatechange", controlla);
    timer = root.setTimeout?.(fine, tetto) || 0;
    quandoSiPuoSmettere?.(fine);
  });
}
function offertaVecchia(entity, pc, sdp) {
  return chiediAHomeAssistant(
    { type: "camera/web_rtc_offer", entity_id: entity, offer: sdp },
    12e3
  ).then((risposta) => {
    const answer = clean(risposta?.answer);
    if (!answer) throw new Error("web_rtc_offer");
    return pc.setRemoteDescription({ type: "answer", sdp: `${answer}\r
` });
  });
}
async function avviaWebRtcNativo(entity, video, {
  attesa = 15e3,
  conAudio = false,
  quandoSiPuoChiudere = null,
  microfono = null,
  soloVoce = false
} = {}) {
  if (typeof root.RTCPeerConnection !== "function") throw new Error("browser-senza-webrtc");
  presa();
  const ice = await serverIceDiCasa(entity);
  const pc = new root.RTCPeerConnection({ iceServers: ice.iceServers, bundlePolicy: "max-bundle" });
  let smettiDiRaccogliere = null;
  let chiudiPresto = () => {
    try {
      pc.close();
    } catch (_error) {
    }
    smettiDiRaccogliere?.();
  };
  quandoSiPuoChiudere?.((...argomenti) => chiudiPresto(...argomenti));
  pc.ontrack = (evento) => {
    const flusso = evento.streams?.[0];
    if (flusso && video && video.srcObject !== flusso) {
      video.srcObject = flusso;
      faiPartireIlVideo(video, { conAudio }).catch(() => {
      });
    }
  };
  if (ice.canaleDati) {
    try {
      pc.createDataChannel(ice.canaleDati);
    } catch (_error) {
    }
  }
  const voce = microfono?.getAudioTracks?.()?.[0];
  if (voce) pc.addTransceiver(voce, { direction: "sendrecv", streams: [microfono] });
  else pc.addTransceiver("audio", { direction: "recvonly" });
  if (!soloVoce) pc.addTransceiver("video", { direction: "recvonly" });
  const offerta = await pc.createOffer();
  await pc.setLocalDescription(offerta);
  if (ice.tuttiPrima) await raccoltaIceFinita(pc);
  else
    await candidatiNellOfferta(pc, ice.iceServers, CANDIDATI_ENTRO, (fine) => {
      smettiDiRaccogliere = fine;
    });
  if (pc.signalingState === "closed") throw new Error("closed");
  const sdp = pc.localDescription?.sdp || offerta.sdp;
  return new Promise((resolve, reject) => {
    let chiusa = false;
    let sessione = "";
    let sottoscrizione = null;
    const inAttesa = [];
    const timer = root.setTimeout?.(() => fallisci(new Error("timeout-webrtc")), attesa);
    const chiudi = () => {
      if (chiusa) return;
      chiusa = true;
      root.clearTimeout?.(timer);
      sottoscrizione?.chiudi();
      try {
        pc.close();
      } catch (_error) {
      }
    };
    const fallisci = (errore) => {
      if (chiusa) return;
      chiudi();
      reject(errore);
    };
    chiudiPresto = chiudi;
    const riuscita = () => {
      if (chiusa) return;
      root.clearTimeout?.(timer);
      resolve({ pc, chiudi, idSottoscrizione: sottoscrizione?.id ?? null });
    };
    const mandaCandidato = (candidato) => {
      try {
        spedisci({
          type: "camera/webrtc/candidate",
          entity_id: entity,
          session_id: sessione,
          candidate: candidato
        });
      } catch (_error) {
      }
    };
    pc.onicecandidate = (evento) => {
      const candidato = candidatoInJson(evento.candidate);
      if (!candidato || ice.tuttiPrima) return;
      if (sessione) mandaCandidato(candidato);
      else inAttesa.push(candidato);
    };
    pc.onconnectionstatechange = () => {
      if (["failed", "closed"].includes(pc.connectionState) && !chiusa)
        fallisci(new Error(pc.connectionState));
    };
    const gestore = async (messaggio) => {
      if (messaggio?.type === "result") {
        if (messaggio.success === false) {
          const codice = clean(messaggio.error?.code);
          if (codice === "unknown_command" || codice === "unknown_type") {
            sottoscrizione?.chiudi();
            offertaVecchia(entity, pc, sdp).then(riuscita, fallisci);
            return;
          }
          fallisci(new Error(clean(messaggio.error?.message) || "camera/webrtc/offer"));
        }
        return;
      }
      const evento = messaggio?.event || {};
      if (evento.type === "session") {
        sessione = clean(evento.session_id);
        while (sessione && inAttesa.length) mandaCandidato(inAttesa.shift());
      } else if (evento.type === "answer") {
        try {
          await pc.setRemoteDescription({ type: "answer", sdp: evento.answer });
          riuscita();
        } catch (errore) {
          fallisci(errore);
        }
      } else if (evento.type === "candidate") {
        const candidato = candidatoDaEvento(evento);
        if (candidato) {
          try {
            await pc.addIceCandidate(candidato);
          } catch (_error) {
          }
        }
      } else if (evento.type === "error") {
        fallisci(new Error(clean(evento.message) || clean(evento.code) || "webrtc"));
      }
    };
    try {
      sottoscrizione = sottoscrivi(
        { type: "camera/webrtc/offer", entity_id: entity, offer: sdp },
        gestore
      );
    } catch (errore) {
      fallisci(errore);
    }
  });
}
var DIRETTA_SI_COLLEGA_ENTRO = 2500;
var DIRETTA_RISPONDE_ENTRO = ATTESE.DIRETTA - DIRETTA_SI_COLLEGA_ENTRO;
var RACCOLTA_DELLA_DIRETTA = 400;
var GO2RTC_SENZA_VIDEO = "go2rtc-senza-video";
function laRispostaMandaVideo(sdp) {
  const sezioni = String(sdp ?? "").split(/\r?\n(?=m=)/).slice(1);
  return sezioni.some((sezione) => {
    const righe = sezione.split(/\r?\n/);
    const testa = /^m=video\s+(\d+)\s/.exec(righe[0] || "");
    if (!testa || Number(testa[1]) === 0) return false;
    return !righe.some((riga) => /^a=(inactive|recvonly)\s*$/.test(riga));
  });
}
function portaImmagini(flusso) {
  return typeof flusso?.getVideoTracks !== "function" || flusso.getVideoTracks().length > 0;
}
async function avviaDaGo2rtc(entity, video, { conAudio = false, quandoSiPuoChiudere = null, microfono = null, soloVoce = false } = {}) {
  if (typeof root.RTCPeerConnection !== "function") throw new Error("browser-senza-webrtc");
  presa();
  const pc = new root.RTCPeerConnection({ iceServers: [], bundlePolicy: "max-bundle" });
  let chiusa = false;
  const chiudi = () => {
    if (chiusa) return;
    chiusa = true;
    try {
      pc.close();
    } catch (_error) {
    }
  };
  quandoSiPuoChiudere?.(chiudi);
  pc.ontrack = (evento) => {
    const flusso = evento.streams?.[0];
    if (flusso && video && video.srcObject !== flusso && portaImmagini(flusso)) {
      video.srcObject = flusso;
      faiPartireIlVideo(video, { conAudio }).catch(() => {
      });
    }
  };
  const voce = microfono?.getAudioTracks?.()?.[0];
  if (voce) pc.addTransceiver(voce, { direction: "sendrecv", streams: [microfono] });
  else pc.addTransceiver("audio", { direction: "recvonly" });
  if (!soloVoce) pc.addTransceiver("video", { direction: "recvonly" });
  let trattata = false;
  let senzaVideo = false;
  try {
    const offerta = await pc.createOffer();
    await pc.setLocalDescription(offerta);
    await raccoltaIceFinita(pc, RACCOLTA_DELLA_DIRETTA);
    const risposta = await chiediAHomeAssistant(
      {
        type: "ponte/go2rtc/offerta",
        entity_id: entity,
        offer: pc.localDescription?.sdp || offerta.sdp
      },
      DIRETTA_RISPONDE_ENTRO
    );
    const answer = typeof risposta?.answer === "string" ? risposta.answer : "";
    if (!answer) throw new Error("go2rtc-senza-risposta");
    if (chiusa) throw new Error("closed");
    if (!soloVoce && !laRispostaMandaVideo(answer)) {
      senzaVideo = true;
      throw new Error(GO2RTC_SENZA_VIDEO);
    }
    await pc.setRemoteDescription({ type: "answer", sdp: answer });
    trattata = true;
    await siCollega(pc, DIRETTA_SI_COLLEGA_ENTRO);
  } catch (errore) {
    if (!chiusa && !soloVoce)
      laDirettaNonVa(entity, senzaVideo ? { senzaVideo } : { rete: trattata });
    chiudi();
    throw errore;
  }
  if (!soloVoce) laDirettaVa(entity);
  return { pc, chiudi, idSottoscrizione: null, diretta: true };
}
async function apriLaVoce(entity, microfono, { quandoSiPuoChiudere = null } = {}) {
  const id = clean(entity);
  const ascolta = (sessione2) => {
    if (laRispostaAscolta(sessione2?.pc?.currentRemoteDescription?.sdp)) return sessione2;
    try {
      sessione2?.chiudi?.();
    } catch (_error) {
    }
    throw new Error(PERCHE_NON_PARLA.NON_ASCOLTA);
  };
  let nonAscolta = false;
  let diretta = false;
  try {
    diretta = await direttaInArrivo(id);
  } catch (_errore) {
  }
  if (diretta) {
    try {
      return ascolta(
        await avviaDaGo2rtc(id, null, { microfono, soloVoce: true, quandoSiPuoChiudere })
      );
    } catch (errore) {
      if (clean(errore?.message) === "closed") throw errore;
      nonAscolta = clean(errore?.message) === PERCHE_NON_PARLA.NON_ASCOLTA;
    }
  }
  try {
    await chiediLeCapacita(id, Date.now(), { forza: true });
  } catch (_errore) {
  }
  const nativa = tipoDiFlusso(allStates()?.[id], capacitaDellaTelecamera(id)) === "web_rtc";
  if (!nativa) throw new Error(nonAscolta ? PERCHE_NON_PARLA.NON_ASCOLTA : PERCHE_NON_PARLA.NON_SI_COLLEGA);
  const sessione = await avviaWebRtcNativo(id, null, {
    attesa: attesaDelFlusso(allStates()?.[id], capacitaDellaTelecamera(id)),
    microfono,
    soloVoce: true,
    quandoSiPuoChiudere
  });
  try {
    await siCollega(sessione.pc);
  } catch (_errore) {
    try {
      sessione.chiudi?.();
    } catch (_error) {
    }
    throw new Error(PERCHE_NON_PARLA.NON_SI_COLLEGA);
  }
  return ascolta(sessione);
}
async function avviaHls(entity, video) {
  const risposta = await chiediAHomeAssistant(
    { type: "camera/stream", entity_id: entity, format: "hls" },
    15e3
  );
  const url = clean(risposta?.url);
  if (!url) throw new Error("hls-senza-url");
  const nativo = typeof video?.canPlayType === "function" && video.canPlayType("application/vnd.apple.mpegurl") !== "";
  if (nativo) {
    video.src = url;
    return {
      chiudi() {
        try {
          video.removeAttribute("src");
          video.load?.();
        } catch (_error) {
        }
      }
    };
  }
  const Hls = root.Hls || (typeof root.__DM_CARICA_HLS__ === "function" ? await root.__DM_CARICA_HLS__() : null);
  if (!Hls || typeof Hls.isSupported !== "function" || !Hls.isSupported())
    throw new Error("hls-non-supportato");
  const lettore = new Hls({ lowLatencyMode: true, backBufferLength: 10, maxBufferLength: 8 });
  lettore.loadSource(url);
  lettore.attachMedia(video);
  return {
    chiudi() {
      try {
        lettore.destroy();
      } catch (_error) {
      }
    }
  };
}
function videoDellaTessera(image) {
  const cornice = image?.parentElement;
  if (!cornice) return null;
  let video = cornice.querySelector(":scope > video.dm-cam-video");
  if (!video) {
    video = doc.createElement("video");
    video.className = "dm-cam-video";
    video.muted = true;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("autoplay", "");
    video.setAttribute("playsinline", "");
    image.after(video);
  }
  return video;
}
var LATO_DEL_FERMO = 640;
function tieniLUltimoFotogramma(video, image) {
  if (!doc || !video || !image) return false;
  const largo = Number(video.videoWidth) || 0;
  const alto = Number(video.videoHeight) || 0;
  if (!largo || !alto || Number(video.readyState) < 2) return false;
  try {
    const scala = Math.min(1, LATO_DEL_FERMO / Math.max(largo, alto));
    const tela = doc.createElement("canvas");
    tela.width = Math.max(1, Math.round(largo * scala));
    tela.height = Math.max(1, Math.round(alto * scala));
    tela.getContext("2d").drawImage(video, 0, 0, tela.width, tela.height);
    const fermo = tela.toDataURL("image/jpeg", 0.78);
    if (!String(fermo).startsWith("data:image/jpeg")) return false;
    image.onload = null;
    image.onerror = null;
    delete image.dataset.dmCameraStream;
    image.src = fermo;
    image.dataset.dmCameraFrame = "1";
    image.dataset.dmCameraState = "ready";
    return true;
  } catch (_error) {
    return false;
  }
}
function staNelloSchermo(video) {
  try {
    const r = video.getBoundingClientRect?.();
    if (!r || !r.width || !r.height) return false;
    const alto = Number(root.innerHeight) || 0;
    const largo = Number(root.innerWidth) || 0;
    return r.bottom > 0 && r.right > 0 && (!alto || r.top < alto) && (!largo || r.left < largo);
  } catch (_errore) {
    return true;
  }
}
function sorvegliaIVideo(adesso = Date.now()) {
  let caduti = 0;
  for (const sessione of [...state2.sessioni.values()]) {
    if (!sessione.viva) {
      if (sessione.partito) sessione.guardaSeDipinge?.();
      continue;
    }
    const fermo = ilVideoSiEFermato(sessione, fotogrammiDelVideo(sessione.video), adesso, {
      siVede: !doc?.hidden && !sessione.fuoriDal && staNelloSchermo(sessione.video)
    });
    if (!fermo) continue;
    sessione.cade?.({ senzaImmagine: PAUSA_VIDEO_FERMO_MS });
    caduti += 1;
  }
  return caduti;
}
function spegniSessione(entity, { pausa = true } = {}) {
  const sessione = state2.sessioni.get(entity);
  if (!sessione) return false;
  state2.sessioni.delete(entity);
  root.clearTimeout?.(sessione.timer);
  const { video, image } = sessione;
  if (sessione.viva) tieniLUltimoFotogramma(video, image);
  try {
    sessione.chiudi?.();
  } catch (_error) {
  }
  if (video) {
    try {
      video.srcObject = null;
      video.removeAttribute("src");
      video.load?.();
    } catch (_error) {
    }
    const cornice = video.parentElement;
    if (cornice) delete cornice.dataset.dmVideo;
  }
  if (pausa && image) mettiInPausaIlVideo(image);
  return true;
}
async function provaIlVideo(camera, image) {
  const entity = clean(camera?.entity);
  if (!entity || !image || !doc) return false;
  const stato = allStates()?.[entity];
  const tipo = tipoDiFlusso(stato, await capacitaInArrivo(entity));
  const diretta = await direttaInArrivo(entity);
  if (!tipo && !diretta || image.isConnected === false) return false;
  if (ilPopupMostra(entity)) {
    nelPopup.tessera = { camera: { entity }, image };
    return true;
  }
  const viva = state2.sessioni.get(entity);
  if (viva) {
    if (viva.image === image) return true;
    spegniSessione(entity, { pausa: false });
  }
  if (videoInPausa(image)) return false;
  if (senzaImmagineFinoA(state2.senzaImmagine, entity)) return false;
  const video = videoDellaTessera(image);
  if (!video) return false;
  const sessione = {
    entity,
    image,
    video,
    tipo,
    chiudi: null,
    timer: 0,
    viva: false,
    /* Il lettore e' partito (`playing`), con o senza immagini. */
    partito: false,
    fotogrammi: null,
    fermoDa: 0
  };
  state2.sessioni.set(entity, sessione);
  const cornice = video.parentElement;
  const caduta = ({ senzaImmagine: senzaImmagine3 = 0 } = {}) => {
    if (state2.sessioni.get(entity) !== sessione) return;
    if (senzaImmagine3) segnaSenzaImmagine(state2.senzaImmagine, entity, Date.now(), senzaImmagine3);
    spegniSessione(entity);
  };
  const primoFotogramma = () => {
    if (state2.sessioni.get(entity) !== sessione || sessione.viva) return;
    sessione.partito = true;
    if (!ilVideoDipinge(video)) return;
    sessione.viva = true;
    root.clearTimeout?.(sessione.timer);
    if (cornice) cornice.dataset.dmVideo = "on";
    image.dataset.dmCameraFrame = "1";
    image.dataset.dmCameraState = "ready";
    if (image.dataset.dmCameraStream) tieniLUltimoFotogramma(video, image);
    sessione.fotogrammi = fotogrammiDelVideo(video);
  };
  sessione.guardaSeDipinge = primoFotogramma;
  sessione.cade = caduta;
  video.addEventListener("playing", primoFotogramma);
  video.addEventListener("loadeddata", primoFotogramma);
  video.addEventListener("resize", primoFotogramma);
  video.addEventListener("timeupdate", primoFotogramma);
  video.addEventListener("error", () => caduta(), { once: true });
  sessione.timer = root.setTimeout?.(
    () => {
      if (!sessione.viva) caduta({ senzaImmagine: sessione.partito ? PAUSA_SENZA_IMMAGINE_MS : 0 });
    },
    (tipo ? attesaDelVideo(stato) : 0) + (diretta ? ATTESE.DIRETTA : 0)
  );
  const diCasa = () => tipo === "web_rtc" ? avviaWebRtcNativo(entity, video, { attesa: attesaDelVideo(stato) }) : tipo ? avviaHls(entity, video) : Promise.reject(new Error("senza-flusso"));
  const avvio = diretta ? avviaDaGo2rtc(entity, video, {
    quandoSiPuoChiudere: (chiudi) => {
      sessione.chiudi = chiudi;
    }
  }).catch((errore) => {
    if (state2.sessioni.get(entity) !== sessione) throw errore;
    sessione.chiudi = null;
    return diCasa();
  }) : diCasa();
  avvio.then((esito) => {
    if (state2.sessioni.get(entity) !== sessione) {
      esito?.chiudi?.();
      return;
    }
    sessione.chiudi = esito?.chiudi || null;
    const pc = esito?.pc;
    sessione.pc = pc || null;
    sessione.idSottoscrizione = esito?.idSottoscrizione ?? null;
    if (pc)
      pc.addEventListener("connectionstatechange", () => {
        if (["failed", "disconnected", "closed"].includes(pc.connectionState)) caduta();
      });
    faiPartireIlVideo(video, { conAudio: false }).catch(() => {
    });
  }).catch(() => caduta());
  return true;
}
function fermaIVideo() {
  let fermati = 0;
  for (const entity of [...state2.sessioni.keys()])
    if (spegniSessione(entity, { pausa: false })) fermati += 1;
  return fermati;
}
var FUORI_VISTA_PER = 15e3;
function fermaIVideoFuoriVista(seSiVede, adesso = Date.now()) {
  if (typeof seSiVede !== "function") return 0;
  let fermati = 0;
  for (const [entity, sessione] of [...state2.sessioni.entries()]) {
    let siVede = true;
    try {
      siVede = seSiVede(sessione.image) !== false;
    } catch (_error) {
    }
    if (siVede) {
      sessione.fuoriDal = 0;
      continue;
    }
    sessione.fuoriDal ||= adesso;
    if (adesso - sessione.fuoriDal < FUORI_VISTA_PER) continue;
    if (spegniSessione(entity, { pausa: false })) fermati += 1;
  }
  return fermati;
}
var chiudiIlNegoziatoDelPopup = null;
var giroDelPopup = 0;
var nelPopup = null;
var LA_TESSERA_RIPARTE_DOPO = 400;
function ilPopupMostra(entity) {
  return Boolean(
    nelPopup && nelPopup.entity === entity && nelPopup.video && nelPopup.video.isConnected !== false
  );
}
function ridaiLaTesseraAlMuro() {
  const era = nelPopup;
  nelPopup = null;
  const tessera = era?.tessera;
  if (!tessera?.image) return false;
  root.setTimeout?.(() => {
    if (ilPopupMostra(era.entity)) return;
    const { image } = tessera;
    if (image.isConnected === false) return;
    if (typeof image.getClientRects === "function" && !image.getClientRects().length) return;
    provaIlVideo(tessera.camera, image).catch(() => {
    });
  }, LA_TESSERA_RIPARTE_DOPO);
  return true;
}
function passaIlVideoDellaTessera(entity, videoEl) {
  const tessera = state2.sessioni.get(entity);
  const flusso = tessera?.viva && tessera.pc && tessera.video?.srcObject;
  if (!flusso || !videoEl || tessera.pc.connectionState !== "connected") return null;
  state2.sessioni.delete(entity);
  root.clearTimeout?.(tessera.timer);
  tieniLUltimoFotogramma(tessera.video, tessera.image);
  try {
    tessera.video.srcObject = null;
    const cornice = tessera.video.parentElement;
    if (cornice) delete cornice.dataset.dmVideo;
  } catch (_error) {
  }
  videoEl.srcObject = flusso;
  faiPartireIlVideo(videoEl, { conAudio: true }).catch(() => {
  });
  chiudiIlNegoziatoDelPopup = tessera.chiudi || null;
  root.__dmWebRtcPc = tessera.pc;
  try {
    root.eval('typeof _dmPc !== "undefined" && (_dmPc = __dmWebRtcPc)');
  } catch (_error) {
  }
  root._dmNativeSubId = tessera.idSottoscrizione ?? null;
  return tessera.pc;
}
async function avviaPerIlPopup(entityId, videoEl) {
  const entity = clean(entityId);
  try {
    chiudiIlNegoziatoDelPopup?.();
  } catch (_error) {
  }
  chiudiIlNegoziatoDelPopup = null;
  giroDelPopup += 1;
  const mioGiro = giroDelPopup;
  ilPopupGuardaDritta("");
  const sotto = state2.sessioni.get(entity);
  nelPopup = {
    entity,
    video: videoEl,
    tessera: sotto?.image ? { camera: { entity }, image: sotto.image } : null
  };
  const passato = passaIlVideoDellaTessera(entity, videoEl);
  if (passato) return passato;
  spegniSessione(entity, { pausa: false });
  if (vaDiretta(entity)) {
    try {
      const diretta = await avviaDaGo2rtc(entity, videoEl, {
        conAudio: true,
        quandoSiPuoChiudere: (chiudi) => {
          chiudiIlNegoziatoDelPopup = chiudi;
        }
      });
      root.__dmWebRtcPc = diretta.pc;
      try {
        root.eval('typeof _dmPc !== "undefined" && (_dmPc = __dmWebRtcPc)');
      } catch (_error) {
      }
      root._dmNativeSubId = null;
      ilPopupGuardaDritta(entity);
      return diretta.pc;
    } catch (errore) {
      if (mioGiro !== giroDelPopup) throw errore;
      chiudiIlNegoziatoDelPopup = null;
      const nativa = tipoDiFlusso(allStates()?.[entity], capacitaDellaTelecamera(entity)) === "web_rtc";
      if (!nativa) throw new Error(NON_SI_COLLEGA);
    }
  }
  const sessione = await avviaWebRtcNativo(entity, videoEl, {
    attesa: attesaDelFlusso(allStates()?.[entity], capacitaDellaTelecamera(entity)),
    conAudio: true,
    quandoSiPuoChiudere: (chiudi) => {
      chiudiIlNegoziatoDelPopup = chiudi;
    }
  });
  root.__dmWebRtcPc = sessione.pc;
  try {
    root.eval('typeof _dmPc !== "undefined" && (_dmPc = __dmWebRtcPc)');
  } catch (_error) {
  }
  root._dmNativeSubId = sessione.idSottoscrizione;
  try {
    await siCollega(sessione.pc);
  } catch (errore) {
    try {
      sessione.chiudi?.();
    } catch (_error) {
    }
    throw errore;
  }
  return sessione.pc;
}
var COLLEGAMENTO_ENTRO = 6e3;
var NON_SI_COLLEGA = "webrtc-non-si-collega";
function siCollega(pc, entro = COLLEGAMENTO_ENTRO) {
  const collegata = () => pc?.connectionState === "connected" || ["connected", "completed"].includes(pc?.iceConnectionState);
  const caduta = () => ["failed", "closed"].includes(pc?.connectionState) || pc?.iceConnectionState === "failed";
  if (!pc || collegata()) return Promise.resolve(pc);
  if (caduta()) return Promise.reject(new Error(NON_SI_COLLEGA));
  return new Promise((resolve, reject) => {
    let finito = false;
    const fine = (errore) => {
      if (finito) return;
      finito = true;
      root.clearTimeout?.(timer);
      pc.removeEventListener?.("connectionstatechange", guarda);
      pc.removeEventListener?.("iceconnectionstatechange", guarda);
      if (errore) reject(errore);
      else resolve(pc);
    };
    const guarda = () => {
      if (collegata()) fine();
      else if (caduta()) fine(new Error(NON_SI_COLLEGA));
    };
    const timer = root.setTimeout?.(() => fine(new Error(NON_SI_COLLEGA)), entro);
    pc.addEventListener?.("connectionstatechange", guarda);
    pc.addEventListener?.("iceconnectionstatechange", guarda);
  });
}
function fermaIlNegoziatoDelPopup() {
  giroDelPopup += 1;
  ilPopupGuardaDritta("");
  ridaiLaTesseraAlMuro();
  if (!chiudiIlNegoziatoDelPopup) return false;
  try {
    chiudiIlNegoziatoDelPopup();
  } catch (_error) {
  }
  chiudiIlNegoziatoDelPopup = null;
  return true;
}
function installaNelPopup() {
  if (typeof root.dmStartWebRTCNative !== "function" || root.dmStartWebRTCNative.__dmTelecameraWebRtc)
    return false;
  avviaPerIlPopup.__dmTelecameraWebRtc = true;
  avviaPerIlPopup.__dmPrevious = root.dmStartWebRTCNative;
  root.dmStartWebRTCNative = avviaPerIlPopup;
  const pulizia = root.dmCamCleanup;
  if (typeof pulizia === "function" && !pulizia.__dmTelecameraWebRtc) {
    const nostra = (...argomenti) => {
      fermaIlNegoziatoDelPopup();
      return pulizia.apply(root, argomenti);
    };
    nostra.__dmTelecameraWebRtc = true;
    nostra.__dmPrevious = pulizia;
    root.dmCamCleanup = nostra;
  }
  return true;
}
function installTelecameraWebRtc() {
  if (!doc || state2.installed) return false;
  state2.installed = true;
  installaNelPopup();
  for (const evento of ["dashboardmodern:legacy-ready", "pageshow"])
    root.addEventListener?.(evento, installaNelPopup);
  const prepara = () => root.setTimeout?.(() => senzaCadere(preparaLeTelecamere), 1500);
  for (const evento of ["dashboardmodern:runtime-ready", "dashboardmodern:legacy-ready"])
    root.addEventListener?.(evento, prepara);
  quandoSiCambiaPagina(() => senzaCadere(preparaLeTelecamere));
  return true;
}
senzaCadere(installTelecameraWebRtc);

// src/transport/hosted-bridge-guard.js
var root2 = globalThis;
var HOSTED_PLACEHOLDER = "__dashboardmodern_hosted__";
var clean2 = (value) => String(value ?? "").trim();
function parentValue(key) {
  try {
    return root2.parent && root2.parent !== root2 ? root2.parent[key] : void 0;
  } catch (_error) {
    return void 0;
  }
}
function nativeCredential() {
  return clean2(
    root2.DASHBOARDMODERN_AUTH_TOKEN || root2.__DASHBOARDMODERN_REAL_TOKEN__ || root2.__DASHBOARDMODERN_CONNECTION__?.token
  );
}
function hasUsableNativeCredential() {
  const token = nativeCredential();
  return Boolean(token && token !== HOSTED_PLACEHOLDER);
}
function isStructurallyHostedDashboard() {
  if (root2.__DASHBOARDMODERN_HOSTED__ === true || root2.__DASHBOARDMODERN_BRIDGED__ === true)
    return true;
  try {
    if (/[?&](?:dmi|dmp)=/.test(root2.location?.search || "")) return true;
    return Boolean(root2.parent && root2.parent !== root2 && parentValue("__DASHBOARDMODERN_HOST__") === true);
  } catch (_error) {
    return false;
  }
}
function isHostedDashboard() {
  return isStructurallyHostedDashboard();
}
function isNativeSocket(SocketCtor = root2.WebSocket) {
  if (typeof SocketCtor !== "function") return false;
  try {
    return /\[native code\]/.test(Function.prototype.toString.call(SocketCtor));
  } catch (_error) {
    return false;
  }
}
function ensureSocketConstants(SocketCtor) {
  if (typeof SocketCtor !== "function") return SocketCtor;
  for (const [key, fallback] of Object.entries({ CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 })) {
    if (SocketCtor[key] != null) continue;
    try {
      Object.defineProperty(SocketCtor, key, {
        configurable: true,
        enumerable: true,
        value: fallback
      });
    } catch (_error) {
      try {
        SocketCtor[key] = fallback;
      } catch (_ignored) {
      }
    }
  }
  return SocketCtor;
}
function deferredSocketConstructor(SocketCtor) {
  function DeferredSocket(...args) {
    const inner = Reflect.construct(SocketCtor, args);
    Object.defineProperty(this, "__dmInnerSocket", { value: inner });
    for (const property of ["onopen", "onmessage", "onerror", "onclose"]) {
      let assigned = null;
      Object.defineProperty(this, property, {
        configurable: true,
        enumerable: true,
        get: () => assigned,
        set: (handler) => {
          assigned = typeof handler === "function" ? handler : null;
          inner[property] = assigned ? (event) => root2.setTimeout?.(() => assigned.call(this, event), 0) : null;
        }
      });
    }
  }
  DeferredSocket.prototype = Object.create(SocketCtor.prototype || Object.prototype);
  DeferredSocket.prototype.constructor = DeferredSocket;
  DeferredSocket.prototype.send = function send(...args) {
    return this.__dmInnerSocket.send(...args);
  };
  DeferredSocket.prototype.close = function close(...args) {
    return this.__dmInnerSocket.close?.(...args);
  };
  DeferredSocket.prototype.addEventListener = function addEventListener(type, handler, options) {
    if (typeof this.__dmInnerSocket.addEventListener !== "function") return void 0;
    return this.__dmInnerSocket.addEventListener(
      type,
      (event) => root2.setTimeout?.(() => handler.call(this, event), 0),
      options
    );
  };
  DeferredSocket.prototype.removeEventListener = function removeEventListener(...args) {
    return this.__dmInnerSocket.removeEventListener?.(...args);
  };
  for (const property of ["readyState", "url", "protocol", "extensions", "bufferedAmount", "binaryType"]) {
    Object.defineProperty(DeferredSocket.prototype, property, {
      configurable: true,
      enumerable: true,
      get() {
        return this.__dmInnerSocket[property];
      },
      set(value) {
        this.__dmInnerSocket[property] = value;
      }
    });
  }
  ensureSocketConstants(DeferredSocket);
  DeferredSocket.__dmPreloadedCredentialSocket = true;
  return DeferredSocket;
}
function parseSocketMessage(event) {
  try {
    return JSON.parse(event?.data || event);
  } catch (_error) {
    return null;
  }
}
function wrapInjectedHostedAdapter(BridgeCtor) {
  if (typeof BridgeCtor !== "function" || BridgeCtor.__dmInjectedHostedAdapter !== true || BridgeCtor.__dmHostedHandshakeAdapter === true)
    return BridgeCtor;
  class HostedHandshakeAdapter extends BridgeCtor {
    constructor(...args) {
      super(...args);
      const original = Object.getOwnPropertyDescriptor(this, "onmessage");
      if (!original?.set) return;
      let assigned = null;
      Object.defineProperty(this, "onmessage", {
        configurable: true,
        enumerable: true,
        get: () => assigned,
        set: (handler) => {
          assigned = typeof handler === "function" ? handler : null;
          original.set.call(this, (event) => {
            if (parseSocketMessage(event)?.type === "auth_required") {
              this.send(JSON.stringify({ type: "auth", access_token: HOSTED_PLACEHOLDER }));
              return;
            }
            assigned?.call(this, event);
          });
        }
      });
    }
  }
  ensureSocketConstants(HostedHandshakeAdapter);
  HostedHandshakeAdapter.__dmInjectedHostedAdapter = true;
  HostedHandshakeAdapter.__dmHostedHandshakeAdapter = true;
  return HostedHandshakeAdapter;
}
function adoptHostedBridge() {
  if (!isStructurallyHostedDashboard()) return false;
  let bridge = typeof root2.__DASHBOARDMODERN_BRIDGE_WS__ === "function" && root2.__DASHBOARDMODERN_BRIDGE_WS__ || typeof parentValue("__DASHBOARDMODERN_BRIDGE_WS__") === "function" && parentValue("__DASHBOARDMODERN_BRIDGE_WS__");
  if (typeof bridge !== "function") return false;
  bridge = wrapInjectedHostedAdapter(bridge);
  ensureSocketConstants(bridge);
  root2.__DASHBOARDMODERN_HOSTED__ = true;
  root2.__DASHBOARDMODERN_BRIDGED__ = true;
  root2.__DASHBOARDMODERN_BRIDGE_WS__ = bridge;
  if (root2.WebSocket !== bridge) root2.WebSocket = bridge;
  return true;
}
function restoreCredentialedPreloadedSocket() {
  if (isStructurallyHostedDashboard()) return false;
  const current = root2.WebSocket;
  const preloaded = root2.__DASHBOARDMODERN_PRELUDE_WS__;
  if (!hasUsableNativeCredential()) return false;
  if (typeof preloaded !== "function" || current?.name !== "StubSocket") return false;
  const restored = root2.__DASHBOARDMODERN_PRELUDE_DEFERRED_WS__ || deferredSocketConstructor(preloaded);
  root2.__DASHBOARDMODERN_PRELUDE_DEFERRED_WS__ = restored;
  root2.WebSocket = restored;
  return true;
}
function isHostedBridgeReady() {
  if (!isStructurallyHostedDashboard()) return false;
  adoptHostedBridge();
  const SocketCtor = root2.WebSocket;
  if (typeof SocketCtor !== "function") return false;
  if (SocketCtor.name === "StubSocket" || isNativeSocket(SocketCtor)) return false;
  ensureSocketConstants(SocketCtor);
  return root2.__DASHBOARDMODERN_BRIDGED__ === true;
}
function clearCredential(key) {
  try {
    delete root2[key];
  } catch (_error) {
    root2[key] = "";
  }
}
function sanitizeHostedCredentials() {
  const hosted = isStructurallyHostedDashboard();
  if (hosted) {
    for (const key of [
      "DASHBOARDMODERN_AUTH_TOKEN",
      "__DASHBOARDMODERN_REAL_TOKEN__",
      "LONG_LIVED_TOKEN",
      "HA_TOKEN"
    ])
      clearCredential(key);
    const connection = root2.__DASHBOARDMODERN_CONNECTION__;
    if (connection) connection.token = "";
    adoptHostedBridge();
  } else {
    for (const key of ["DASHBOARDMODERN_AUTH_TOKEN", "__DASHBOARDMODERN_REAL_TOKEN__"]) {
      if (clean2(root2[key]) === HOSTED_PLACEHOLDER) clearCredential(key);
    }
    const connection = root2.__DASHBOARDMODERN_CONNECTION__;
    if (connection && clean2(connection.token) === HOSTED_PLACEHOLDER) connection.token = "";
    restoreCredentialedPreloadedSocket();
  }
  const reconnect = root2.__DASHBOARDMODERN_LEGACY_RECONNECT__;
  if (hosted && reconnect?.timer) {
    root2.clearTimeout?.(reconnect.timer);
    reconnect.timer = 0;
    reconnect.callback = null;
    reconnect.args = [];
    reconnect.cancelled = true;
  }
}
async function waitForHostedBridge({ timeout = 5e3, interval = 25 } = {}) {
  if (!isStructurallyHostedDashboard()) return true;
  sanitizeHostedCredentials();
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (isHostedBridgeReady()) return true;
    await new Promise((resolve) => root2.setTimeout?.(resolve, interval));
  }
  throw new Error("DashboardModern hosted bridge is not ready");
}
function installHostedBridgeGuard() {
  sanitizeHostedCredentials();
  if (root2.__DASHBOARDMODERN_HOST_GUARD_INSTALLED__) return;
  root2.__DASHBOARDMODERN_HOST_GUARD_INSTALLED__ = true;
  for (const event of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:bridge-ready",
    "pageshow"
  ]) {
    root2.addEventListener?.(event, sanitizeHostedCredentials);
  }
}
installHostedBridgeGuard();

// legacy/build-info.js
var BUILD_INFO = Object.freeze({ "generated": true, "integrationVersion": "2.1.1", "dashboardVersion": "2.1.1", "moduleVersion": 14, "schemaVersion": 4, "date": "2027-01-02T17:30:57+00:00", "commit": "7867ad3416c31cc69881c05ea8d5616330530c7d", "assetHash": "7ab95b887d55d1f1" });

// src/core/nome-accanto-al-dispositivo.js
var clean3 = (value) => String(value ?? "").trim();
function umano(testo) {
  const pulito8 = clean3(testo).replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return pulito8 ? pulito8[0].toUpperCase() + pulito8.slice(1) : "";
}
function nomeAccantoAlDispositivo(entity, dispositivo = {}, states = {}) {
  const voce = clean3(entity);
  const proprio = clean3(states?.[voce]?.attributes?.friendly_name);
  const prefissi = [
    clean3(states?.[clean3(dispositivo?.entity)]?.attributes?.friendly_name),
    clean3(dispositivo?.name)
  ].filter(Boolean);
  if (proprio) {
    for (const suo of prefissi) {
      if (proprio.length <= suo.length || !proprio.toLowerCase().startsWith(suo.toLowerCase()))
        continue;
      const coda2 = proprio.slice(suo.length).replace(/^[\s:·\-–—]+/, "");
      if (coda2) return umano(coda2);
    }
    return proprio;
  }
  const oggetto2 = voce.split(".")[1] || voce;
  const radice = clean3(dispositivo?.entity).split(".")[1] || "";
  const coda = radice && oggetto2.startsWith(`${radice}_`) ? oggetto2.slice(radice.length + 1) : oggetto2;
  return umano(coda);
}

// src/core/comandi-accanto.js
var clean4 = (value) => String(value ?? "").trim();
var DOMINI_COMANDO = Object.freeze({
  button: "tasto",
  input_button: "tasto",
  script: "tasto",
  scene: "tasto",
  /* Un apparecchio comandato a automazioni e' un apparecchio come gli altri.
   *
   * Non tutti pubblicano dei «button»: chi ha un robot che Home Assistant non
   * integra a fondo si scrive le automazioni — Pulizia, Pausa, Dock, Pulizia
   * programmata — ed e' quello il suo cruscotto. Lasciarle fuori voleva dire
   * far nascere quel robot dall'integrazione con la riga dei comandi vuota. */
  automation: "tasto",
  switch: "interruttore",
  input_boolean: "interruttore",
  select: "tendina",
  input_select: "tendina",
  /* Un telecomando (`remote`) da solo si accende e si spegne; con un comando
   * scritto accanto — `remote.sala:volume_up` — e' un tasto che lo manda
   * (`remote.send_command`). «I remote li aggiungi nel config, ma non
   * compaiono»: non erano fra questi, e l'elenco li lasciava cadere. */
  remote: "interruttore"
});
var CON_COMANDO = /^(remote\.[a-z0-9_]+):([^\s,;:]{1,64})$/i;
function partiDelComando(voce) {
  const testo = clean4(voce && typeof voce === "object" ? voce.entity : voce);
  const m = CON_COMANDO.exec(testo);
  return m ? { entity: m[1], comando: m[2] } : { entity: testo, comando: "" };
}
var COMANDI_MASSIMI = 12;
function genereDelComando(entity) {
  const { entity: id, comando } = partiDelComando(entity);
  if (comando) return "tasto";
  if (id.includes(":")) return "";
  return DOMINI_COMANDO[id.split(".")[0]] || "";
}
function elencoComandi(input) {
  const grezzi = Array.isArray(input) ? input : typeof input === "string" ? input.split(/[\s,;]+/) : [];
  const visti = /* @__PURE__ */ new Set();
  const fuori = [];
  for (const voce of grezzi) {
    const entity = clean4(voce && typeof voce === "object" ? voce.entity : voce);
    if (!entity || !genereDelComando(entity) || visti.has(entity)) continue;
    visti.add(entity);
    fuori.push(entity);
    if (fuori.length >= COMANDI_MASSIMI) break;
  }
  return fuori;
}
var PAROLA_DAVANTI = /^(scorciatoia|shortcut)\s*[:·\-–—]?\s*/i;
function senzaLaParolaDavanti(nome) {
  const coda = clean4(nome).replace(PAROLA_DAVANTI, "");
  return coda ? coda[0].toUpperCase() + coda.slice(1) : clean4(nome);
}
var NOME_DEL_COMANDO_AL_PIU = 40;
function nomiDeiComandi(input, comandi = []) {
  const voci = new Set(elencoComandi(comandi));
  const fuori = {};
  if (!input || typeof input !== "object") return fuori;
  for (const [voce, nome] of Object.entries(input)) {
    const scritto2 = clean4(nome).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").slice(0, NOME_DEL_COMANDO_AL_PIU).trim();
    if (voci.has(clean4(voce)) && scritto2) fuori[clean4(voce)] = scritto2;
  }
  return fuori;
}
function comandiDelDispositivo(dispositivo = {}, states = {}) {
  return elencoComandi(dispositivo?.comandi).map((entity) => {
    const genere = genereDelComando(entity);
    const { entity: id, comando } = partiDelComando(entity);
    const corrente = states?.[id];
    const attributi = corrente?.attributes || {};
    const stato = clean4(corrente?.state).toLowerCase();
    const suo = clean4(dispositivo?.nomi?.[entity]).slice(0, NOME_DEL_COMANDO_AL_PIU);
    const base = senzaLaParolaDavanti(nomeAccantoAlDispositivo(id, dispositivo, states));
    return {
      entity,
      genere,
      name: suo || (comando ? `${base} · ${comando}` : base),
      entita: id,
      comando,
      /* Un tasto mai premuto sta su «unknown», ed e' un tasto che funziona:
       * non raggiungibile e' solo chi lo dice. */
      available: Boolean(corrente) && stato !== "unavailable",
      acceso: genere === "interruttore" ? stato === "on" : null,
      opzioni: genere === "tendina" && Array.isArray(attributi.options) ? attributi.options.map(clean4).filter(Boolean) : [],
      scelta: genere === "tendina" ? clean4(corrente?.state) : ""
    };
  });
}
function comandoDelDispositivo(voce = {}, valore = "") {
  const { entity, comando } = partiDelComando(voce?.entity);
  const dominio = entity.split(".")[0];
  const genere = genereDelComando(voce?.entity);
  if (!genere) return null;
  if (comando)
    return {
      domain: "remote",
      service: "send_command",
      data: { entity_id: entity, command: comando }
    };
  if (genere === "tendina") {
    const opzione = clean4(valore);
    if (!opzione) return null;
    return {
      domain: dominio,
      service: "select_option",
      data: { entity_id: entity, option: opzione }
    };
  }
  if (genere === "interruttore")
    return { domain: dominio, service: "toggle", data: { entity_id: entity } };
  if (dominio === "button" || dominio === "input_button")
    return { domain: dominio, service: "press", data: { entity_id: entity } };
  if (dominio === "automation")
    return { domain: dominio, service: "trigger", data: { entity_id: entity } };
  return { domain: dominio, service: "turn_on", data: { entity_id: entity } };
}
var SI_ABILITANO = Object.freeze(/* @__PURE__ */ new Set(["automation"]));
function siPuoAbilitare(entity) {
  return SI_ABILITANO.has(clean4(entity).split(".")[0]);
}
function siPuoScegliere(entity) {
  return genereDelComando(entity) === "tendina";
}
function comandoCheAbilita(voce = {}) {
  const entity = clean4(voce?.entity);
  if (!siPuoAbilitare(entity)) return null;
  return { domain: entity.split(".")[0], service: "toggle", data: { entity_id: entity } };
}
function comandiVicini(dispositivo = {}, states = {}) {
  const entity = clean4(dispositivo?.entity);
  const radice = entity.split(".")[1] || "";
  if (!radice) return [];
  const nome = clean4(states?.[entity]?.attributes?.friendly_name).toLowerCase();
  const gia = new Set(elencoComandi(dispositivo?.comandi));
  const trovati = [];
  for (const [id, corrente] of Object.entries(states || {})) {
    if (gia.has(id) || !genereDelComando(id)) continue;
    const oggetto2 = id.split(".")[1] || "";
    const stessoId = oggetto2.startsWith(`${radice}_`);
    const suoNome = clean4(corrente?.attributes?.friendly_name).toLowerCase();
    const stessoNome = Boolean(nome) && suoNome.startsWith(`${nome} `);
    if (stessoId || stessoNome) trovati.push(id);
  }
  const ordine = { tasto: 0, tendina: 1, interruttore: 2 };
  return trovati.sort(
    (a, b) => ordine[genereDelComando(a)] - ordine[genereDelComando(b)] || a.localeCompare(b)
  );
}

// src/core/da-quanto.js
var UN_MINUTO = 6e4;
var UNORA = 60 * UN_MINUTO;
var UN_GIORNO = 24 * UNORA;
function quandoCambiaIlDaQuando(da, adesso) {
  if (!Number.isFinite(da) || !Number.isFinite(adesso)) return null;
  const passati = Math.max(0, adesso - da);
  if (passati < UNORA) return UN_MINUTO - passati % UN_MINUTO;
  if (passati < UN_GIORNO) return UNORA - passati % UNORA;
  return UN_GIORNO - passati % UN_GIORNO;
}
function prossimoCambioDelDaQuando(righe = [], adesso = 0) {
  let minimo = null;
  for (const riga of Array.isArray(righe) ? righe : []) {
    const fra = quandoCambiaIlDaQuando(riga?.da, adesso);
    if (fra == null) continue;
    if (minimo == null || fra < minimo) minimo = fra;
  }
  return minimo;
}
function quantoTempoInParole(minuti) {
  if (!Number.isFinite(minuti) || minuti < 1) return pick("appena adesso", "just now");
  if (minuti < 60) {
    const tondi = Math.round(minuti);
    return tondi === 1 ? pick("1 minuto", "1 minute") : `${tondi} ${pick("minuti", "minutes")}`;
  }
  const ore = Math.floor(minuti / 60);
  if (ore < 24) return ore === 1 ? pick("1 ora", "1 hour") : `${ore} ${pick("ore", "hours")}`;
  const giorni = Math.floor(ore / 24);
  return giorni === 1 ? pick("1 giorno", "1 day") : `${giorni} ${pick("giorni", "days")}`;
}

// src/core/racconto-tessera.js
var VERDETTI = Object.freeze({
  bene: "bene",
  corso: "corso",
  guarda: "guarda"
});
var IN_ITALIANO = (italiano) => italiano;
var PAROLE_VERDETTO = Object.freeze({
  bene: ["Tutto regolare", "All clear"],
  corso: ["In corso", "Running"],
  guarda: ["Da guardare", "Needs a look"]
});
function parolaDelVerdetto(tono, traduci = IN_ITALIANO) {
  const parole2 = PAROLE_VERDETTO[tono] || PAROLE_VERDETTO.bene;
  return traduci(parole2[0], parole2[1]);
}
var GRAVITA = Object.freeze({ bene: 0, corso: 1, guarda: 2 });
function tonoPiuSerio(uno, altro) {
  return (GRAVITA[altro] || 0) > (GRAVITA[uno] || 0) ? altro : uno;
}
function verdettoDellaTessera(tessera, traduci = IN_ITALIANO) {
  const chiave2 = tessera?.alert ? "guarda" : tesseraInMoto(tessera) ? "corso" : "bene";
  const parole2 = PAROLE_VERDETTO[chiave2];
  return { tono: chiave2, testo: traduci(parole2[0], parole2[1]) };
}
function tesseraInMoto(tessera) {
  if (typeof tessera?.attiva === "boolean") return tessera.attiva;
  return Number(tessera?.ring) > 0;
}
function daQuanto(minuti, traduci = IN_ITALIANO) {
  const quanti = Math.max(0, Math.round(Number(minuti) || 0));
  if (quanti < 1) return traduci("da poco", "just now");
  if (quanti < 60)
    return traduci(`da ${quanti} minut${quanti === 1 ? "o" : "i"}`, `for ${quanti} min`);
  const ore = Math.floor(quanti / 60);
  const resto = quanti % 60;
  if (ore < 24) {
    if (!resto) return traduci(ore === 1 ? "da un'ora" : `da ${ore} ore`, `for ${ore}h`);
    const testaOre = ore === 1 ? "un'ora" : `${ore} ore`;
    return traduci(`da ${testaOre} e ${resto}`, `for ${ore}h ${resto}m`);
  }
  const giorni = Math.floor(ore / 24);
  return traduci(
    `da ${giorni} giorn${giorni === 1 ? "o" : "i"}`,
    `for ${giorni} day${giorni === 1 ? "" : "s"}`
  );
}
function fraQuanto(minuti, traduci = IN_ITALIANO) {
  const quanti = Math.max(0, Math.round(Number(minuti) || 0));
  if (quanti < 1) return traduci("a momenti", "any moment");
  if (quanti < 60)
    return traduci(`fra ${quanti} minut${quanti === 1 ? "o" : "i"}`, `in ${quanti} min`);
  const ore = Math.floor(quanti / 60);
  const resto = quanti % 60;
  if (ore < 24) {
    if (!resto) return traduci(ore === 1 ? "fra un'ora" : `fra ${ore} ore`, `in ${ore}h`);
    const testaOre = ore === 1 ? "un'ora" : `${ore} ore`;
    return traduci(`fra ${testaOre} e ${resto}`, `in ${ore}h ${resto}m`);
  }
  const giorni = Math.floor(ore / 24);
  return traduci(
    `fra ${giorni} giorn${giorni === 1 ? "o" : "i"}`,
    `in ${giorni} day${giorni === 1 ? "" : "s"}`
  );
}
function numero(valore, decimali = 0, lingua = "it-IT") {
  const n = Number(valore);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(lingua, {
    minimumFractionDigits: decimali,
    maximumFractionDigits: decimali
  });
}
var conta = (righe, prova) => Array.isArray(righe) ? righe.filter(prova).length : 0;
var MODI_IN_MOTO = /* @__PURE__ */ new Set([
  "running",
  "cleaning",
  "on",
  "heat",
  "cool",
  "heat_cool",
  "auto",
  "dry",
  "fan_only",
  "open",
  "opening",
  "returning",
  "charging",
  "washing",
  "drying"
]);
var acceso = (riga) => {
  if (typeof riga?.on === "boolean") return riga.on;
  if (typeof riga?.open === "boolean") return riga.open;
  const modo = String(riga?.mode ?? riga?.state ?? "").trim().toLowerCase();
  return modo ? MODI_IN_MOTO.has(modo) : false;
};
var numeriDi = (righe, campo) => (Array.isArray(righe) ? righe : []).map((riga) => Number(riga?.[campo])).filter((valore) => Number.isFinite(valore));
var media = (valori) => valori.length ? valori.reduce((somma, valore) => somma + valore, 0) / valori.length : null;
var nomeDi = (riga) => String(riga?.name || "").trim();
var FRASI = Object.freeze({
  /* Le vasche (#127): gli acquari e i terrari. Contare le righe direbbe
   * «4 cose, nessuna in funzione» — e una vasca non è una cosa che funziona o
   * no: sta bene o vuole qualcosa. La tessera porta quante sono e quante
   * vogliono qualcosa, e la frase dice quello. */
  acquario: (tr, _righe, tessera) => {
    const quante = Number(tessera?.vasche) || 0;
    const daGuardare = Number(tessera?.daGuardare) || 0;
    if (!quante) return tr("Qui non c'e' ancora niente.", "Nothing configured here yet.");
    if (!daGuardare)
      return quante === 1 ? tr("Tutto nella norma.", "All in range.") : tr(`Tutte e ${quante} nella norma.`, `All ${quante} in range.`);
    if (quante === 1) return tr("C'e' qualcosa da guardare.", "Something needs a look.");
    return tr(
      `${daGuardare} su ${quante} vogliono qualcosa.`,
      `${daGuardare} of ${quante} need something.`
    );
  },
  /* Lo scaldabagno (#253) non si racconta contando righe.
   *
   * La frase generica dice «uno su otto in funzione» perche' conta le righe
   * della tessera, e le righe qui sono le caselle: due interruttori e sei
   * misure. Ma di uno scaldabagno non si vuole sapere quante caselle sono
   * accese: si vuole sapere se c'e' acqua calda, e quanta ne manca. */
  scaldabagno: (tr, _righe, tessera) => {
    const unita = Array.isArray(tessera?.unita) ? tessera.unita : [];
    if (!unita.length) return tr("Qui non c'e' ancora niente.", "Nothing configured here yet.");
    const gradi = (valore) => numero(valore, 1);
    if (unita.length === 1) {
      const solo = unita[0];
      if (solo.stato === "spento")
        return solo.temperatura == null ? tr("E' spento.", "It is off.") : tr(
          `Spento, l'acqua e' a ${gradi(solo.temperatura)}°.`,
          `Off, the water is at ${gradi(solo.temperatura)}°.`
        );
      if (solo.stato === "pronto")
        return tr(
          `Acqua pronta a ${gradi(solo.temperatura)}°.`,
          `Water ready at ${gradi(solo.temperatura)}°.`
        );
      if (solo.stato === "scalda") {
        if (solo.temperatura == null || solo.obiettivo == null)
          return tr("Sta scaldando.", "Heating.");
        const mancano = gradi(Math.max(0, solo.obiettivo - solo.temperatura));
        return tr(
          `L'acqua e' a ${gradi(solo.temperatura)}°: ne mancano ${mancano} all'obiettivo.`,
          `The water is at ${gradi(solo.temperatura)}°: ${mancano} to go.`
        );
      }
      return tr("Non risponde.", "Not answering.");
    }
    const scaldano = unita.filter((riga) => riga.stato === "scalda").length;
    const pronti = unita.filter((riga) => riga.stato === "pronto").length;
    if (scaldano)
      return tr(
        `${scaldano} su ${unita.length} stanno scaldando.`,
        `${scaldano} of ${unita.length} are heating.`
      );
    if (pronti === unita.length) return tr("Acqua pronta ovunque.", "Water ready everywhere.");
    return tr(
      `${pronti} su ${unita.length} con l'acqua pronta.`,
      `${pronti} of ${unita.length} with hot water.`
    );
  },
  /* La caldaia (#253) non si racconta col numero di caselle accese.
   *
   * La cosa che si vuole sapere e' se l'impianto sta davvero cedendo calore —
   * il salto fra mandata e ritorno — e se la pressione regge. Un «tre su
   * cinque in funzione» qui non risponderebbe a nessuna delle due. */
  caldaia: (tr, _righe, tessera) => {
    const lettura = tessera?.lettura;
    if (!lettura) return tr("Qui non c'e' ancora niente.", "Nothing configured here yet.");
    if (lettura.pressione != null && lettura.pressione < 1)
      return tr(
        `Pressione a ${numero(lettura.pressione, 1)} bar: sotto il minimo, la caldaia puo' bloccarsi.`,
        `Pressure at ${numero(lettura.pressione, 1)} bar: below minimum, the boiler may lock out.`
      );
    const acceso2 = lettura.fiamma === true || lettura.acceso === true;
    if (!acceso2) return tr("Il bruciatore e' spento.", "The burner is off.");
    if (lettura.salto == null) return tr("Il bruciatore sta lavorando.", "The burner is running.");
    if (lettura.salto < 3)
      return tr(
        `Mandata e ritorno quasi uguali (${numero(lettura.salto, 1)}°): l'acqua gira senza cedere calore.`,
        `Flow and return nearly equal (${numero(lettura.salto, 1)}°): water circulates without giving off heat.`
      );
    return tr(
      `Cede ${numero(lettura.salto, 1)}° fra mandata e ritorno.`,
      `Giving off ${numero(lettura.salto, 1)}° between flow and return.`
    );
  },
  /* Il gruppo di continuita' (#256) non si racconta contando righe.
   *
   * Le righe sono le sue caselle — rete, batteria, carico, autonomia — e
   * «due su sei in funzione» non e' una notizia. La notizia e' una sola, e
   * cambia di segno: o la corrente c'e', e allora si dice quanta riserva
   * c'e' dietro; o la corrente e' caduta, e allora si dice da quanto e per
   * quanto ancora. */
  ups: (tr, _righe, tessera, adesso = Date.now()) => {
    const lettura = tessera?.lettura;
    if (!lettura) return tr("Qui non c'e' ancora niente.", "Nothing configured here yet.");
    const carica = lettura.batteria == null ? null : numero(lettura.batteria, 0);
    if (lettura.rete === false) {
      const da = Number(tessera?.da);
      const quando = Number.isFinite(da) ? ` ${daQuanto((adesso - da) / 6e4, tr)}` : "";
      if (lettura.autonomia != null)
        return tr(
          `Manca la corrente${quando}: restano ${numero(lettura.autonomia, 0)} minuti di batteria.`,
          `Mains is out${quando}: ${numero(lettura.autonomia, 0)} minutes of battery left.`
        );
      if (carica != null)
        return tr(
          `Manca la corrente${quando}: la batteria e' al ${carica}%.`,
          `Mains is out${quando}: the battery is at ${carica}%.`
        );
      return tr(`Manca la corrente${quando}.`, `Mains is out${quando}.`);
    }
    if (lettura.rete !== true) return tr("Non risponde.", "Not answering.");
    if (lettura.scarica)
      return carica == null ? tr(
        "La corrente c'e', ma la batteria e' scarica: adesso non reggerebbe.",
        "Mains is on, but the battery is low: it would not hold right now."
      ) : tr(
        `La corrente c'e', ma la batteria e' al ${carica}%: adesso non reggerebbe.`,
        `Mains is on, but the battery is at ${carica}%: it would not hold right now.`
      );
    const carico = lettura.carico == null ? "" : tr(
      `, con un carico del ${numero(lettura.carico, 0)}%`,
      `, at ${numero(lettura.carico, 0)}% load`
    );
    if (carica == null) return tr(`La corrente c'e'${carico}.`, `Mains is on${carico}.`);
    return tr(
      `La corrente c'e' e la batteria e' al ${carica}%${carico}.`,
      `Mains is on and the battery is at ${carica}%${carico}.`
    );
  },
  /* L'agenda (#259) non si racconta contando righe.
   *
   * «Sette cose in programma» non e' una risposta: la domanda e' «cosa ho
   * adesso, cosa viene dopo, e cosa mi resta da fare». Sono due mezze
   * risposte da unire in una frase sola — e quando una delle due meta' non
   * c'e', la frase e' l'altra e basta, senza una virgola appesa al vuoto. */
  /* Le allerte (#296) si raccontano per chi ha qualcosa da dire, non contando
   * righe: «due su sei in funzione» non e' una notizia, «fulmini a otto
   * chilometri» si'. I nomi arrivano gia' nella lingua giusta dalle righe. */
  allerte: (tr, righe) => {
    if (!righe.length) return tr("Qui non c'e' ancora niente.", "Nothing configured here yet.");
    const attive = righe.filter(
      (riga) => ["nota", "attenzione", "allarme"].includes(riga?.livello)
    );
    const mute = righe.filter((riga) => riga?.livello === "ignoto").length;
    if (!attive.length) {
      if (mute === 1)
        return tr(
          "Tutto tranquillo, ma una fonte non risponde.",
          "All quiet, but one source is not answering."
        );
      if (mute > 1)
        return tr(
          `Tutto tranquillo, ma ${mute} fonti non rispondono.`,
          `All quiet, but ${mute} sources are not answering.`
        );
      return tr(
        "Tutto tranquillo: nessuna fonte ha qualcosa da dire.",
        "All quiet: no source has anything to say."
      );
    }
    const elenco = attive.map((riga) => `${riga.name} (${riga.value})`).join(", ");
    if (attive.some((riga) => riga.livello === "allarme"))
      return tr(`Allarme: ${elenco}.`, `Alarm: ${elenco}.`);
    if (attive.some((riga) => riga.livello === "attenzione"))
      return tr(`Attenzione: ${elenco}.`, `Watch out: ${elenco}.`);
    return tr(`Da notare: ${elenco}.`, `Worth noting: ${elenco}.`);
  },
  /* La raccolta differenziata (#293): la frase e' la risposta alla domanda
   * della sera, e la parola del quando arriva gia' tradotta dalla tessera. */
  rifiuti: (tr, _righe, tessera) => {
    const prossimi = Array.isArray(tessera?.prossimi) ? tessera.prossimi : [];
    if (!prossimi.length) return tr("Nessun ritiro in vista.", "No collection in sight.");
    const nomi = prossimi.map((riga) => riga.name).filter(Boolean).join(", ");
    const quando = String(tessera?.value || "").trim();
    if (prossimi[0].quando === "oggi")
      return tr(`Oggi ritirano ${nomi}.`, `Today they collect ${nomi}.`);
    if (prossimi[0].quando === "domani")
      return tr(
        `Domani ritirano ${nomi}: stasera va fuori.`,
        `Tomorrow they collect ${nomi}: it goes out tonight.`
      );
    return tr(`Prossimo ritiro ${quando}: ${nomi}.`, `Next collection ${quando}: ${nomi}.`);
  },
  agenda: (tr, _righe, tessera, adesso = Date.now()) => {
    const primi = Array.isArray(tessera?.primi) ? tessera.primi : [];
    const daFare = Number(tessera?.daFare) || 0;
    const titolo = (evento) => String(evento?.summary || "").trim() || tr("un impegno", "an appointment");
    const cose = daFare ? tr(
      `Restano ${daFare} cos${daFare === 1 ? "a" : "e"} da fare.`,
      `${daFare} thing${daFare === 1 ? "" : "s"} left to do.`
    ) : "";
    if (!primi.length) {
      if (tessera?.inArrivo) return tr("Sto guardando l'agenda.", "Checking the calendar.");
      const vuoto = tr("Non c'e' niente in programma.", "Nothing scheduled.");
      return cose ? `${vuoto} ${cose}` : vuoto;
    }
    const [testa, dopo] = primi;
    const primo = titolo(testa);
    const secondo = dopo ? titolo(dopo) : "";
    let impegni;
    if (testa.inizio <= adesso && testa.fine > adesso)
      impegni = dopo ? tr(
        `«${primo}» e' in corso; poi tocca a «${secondo}».`,
        `“${primo}” is under way; then “${secondo}”.`
      ) : tr(`«${primo}» e' in corso.`, `“${primo}” is under way.`);
    else {
      const minuti = Math.max(0, Math.round((testa.inizio - adesso) / 6e4));
      if (minuti <= 90)
        impegni = tr(
          `«${primo}» comincia fra ${minuti} minut${minuti === 1 ? "o" : "i"}.`,
          `“${primo}” starts in ${minuti} min.`
        );
      else
        impegni = dopo ? tr(
          `Il prossimo e' «${primo}», poi «${secondo}».`,
          `Next up is “${primo}”, then “${secondo}”.`
        ) : tr(`Il prossimo e' «${primo}».`, `Next up is “${primo}”.`);
    }
    return cose ? `${impegni} ${cose}` : impegni;
  },
  luci: (tr, righe) => {
    const accese = conta(righe, acceso);
    if (!accese) return tr("Sono tutte spente.", "Every light is off.");
    const nomi = righe.filter(acceso).map(nomeDi).filter(Boolean);
    const elenco = nomi.slice(0, 2).join(tr(" e ", " and "));
    if (accese === 1) return tr(`${elenco} e' l'unica accesa.`, `${elenco} is the only one on.`);
    const altre = nomi.length > 2 ? tr(" e altre", " and others") : "";
    return tr(
      `${accese} luci accese su ${righe.length}: ${elenco}${altre}.`,
      `${accese} lights on out of ${righe.length}: ${elenco}${altre}.`
    );
  },
  clima: (tr, righe) => {
    const accese = conta(righe, acceso);
    if (!accese) return tr("Sono tutte spente.", "Every zone is off.");
    const ambiente = media(numeriDi(righe.filter(acceso), "ambient"));
    const obiettivo = media(numeriDi(righe.filter(acceso), "target"));
    const testa = tr(
      `${accese} zon${accese === 1 ? "a accesa" : "e accese"} su ${righe.length}.`,
      `${accese} zone${accese === 1 ? "" : "s"} on out of ${righe.length}.`
    );
    if (ambiente == null || obiettivo == null) return testa;
    const scarto = Math.abs(obiettivo - ambiente);
    if (scarto < 0.15)
      return tr(`${testa} Sono gia' all'obiettivo.`, `${testa} Already at target.`);
    return tr(
      `${testa} Manca${scarto < 1 ? "" : "no"} ${numero(scarto, 1)}° all'obiettivo.`,
      `${testa} ${numero(scarto, 1, "en-US")}° to go.`
    );
  },
  /* Una tapparella dice di essere aperta con `open`, non con la posizione: il
   * contatto di una finestra la posizione non ce l'ha, e quella dietro un rele'
   * nemmeno. Contando la posizione, `Number(null)` fa zero e una finestra
   * spalancata risultava chiusa. */
  tapparelle: (tr, righe) => {
    const aperte = conta(
      righe,
      (riga) => typeof riga?.open === "boolean" ? riga.open : Number(riga?.position) > 0
    );
    if (!aperte) return tr("Sono tutte chiuse.", "All shutters are down.");
    if (aperte === righe.length) return tr("Sono tutte aperte.", "All shutters are up.");
    return tr(
      `${aperte} aperte su ${righe.length}, le altre chiuse.`,
      `${aperte} of ${righe.length} are up.`
    );
  },
  batterie: (tr, righe) => {
    const livelli = numeriDi(righe, "level");
    if (!livelli.length) return tr("Nessuna batteria risponde.", "No battery is reporting.");
    const piuBassa = Math.min(...livelli);
    const quale = righe.find((riga) => Number(riga?.level) === piuBassa);
    const nome = nomeDi(quale);
    return tr(
      `La piu' bassa e' ${nome || "un sensore"} al ${numero(piuBassa, 0)}%, su ${livelli.length}.`,
      `The lowest is ${nome || "one sensor"} at ${numero(piuBassa, 0, "en-US")}%, out of ${livelli.length}.`
    );
  },
  allagamenti: (tr, righe) => {
    const bagnate = conta(righe, acceso);
    if (!bagnate)
      return tr(
        `Nessuna perdita. Tutte e ${righe.length} le sonde hanno risposto.`,
        `No leak. All ${righe.length} probes have answered.`
      );
    const nomi = righe.filter(acceso).map(nomeDi).filter(Boolean).slice(0, 2).join(tr(" e ", " and "));
    return tr(`C'e' acqua: ${nomi}.`, `Water at ${nomi}.`);
  },
  /* Le cose da fare non stanno in `rows`: quella tessera tiene le liste in
   * `blocks`, e contando le righe usciva sempre zero — «non c'e' niente da
   * fare» anche col numero della mattonella a tre. Si contano le voci ancora
   * aperte, che e' quello che il numero grande dice gia'. */
  todo: (tr, _righe, tessera) => {
    const quante = vociDaFare(tessera);
    if (!quante) return tr("Non c'e' niente da fare.", "Nothing left to do.");
    return tr(
      `${quante} cos${quante === 1 ? "a" : "e"} ancora da fare.`,
      `${quante} thing${quante === 1 ? "" : "s"} still to do.`
    );
  }
});
function vociDaFare(tessera) {
  const blocchi = Array.isArray(tessera?.blocks) ? tessera.blocks : [];
  if (blocchi.length) {
    return blocchi.reduce(
      (somma, blocco) => somma + (Array.isArray(blocco?.items) ? blocco.items : []).filter(
        (voce) => String(voce?.status || "").toLowerCase() !== "completed"
      ).length,
      0
    );
  }
  const dallaMattonella = Number(tessera?.value);
  return Number.isFinite(dallaMattonella) ? dallaMattonella : 0;
}
function fraseDellaTessera(tessera, traduci = IN_ITALIANO, adesso = Date.now()) {
  const righe = Array.isArray(tessera?.rows) ? tessera.rows : [];
  const suMisura = FRASI[tessera?.key];
  if (suMisura) return suMisura(traduci, righe, tessera, adesso);
  if (!righe.length) return traduci("Qui non c'e' ancora niente.", "Nothing configured here yet.");
  const attive = conta(righe, acceso);
  if (!attive)
    return traduci(
      `${righe.length} cos${righe.length === 1 ? "a" : "e"}, nessuna in funzione.`,
      `${righe.length} thing${righe.length === 1 ? "" : "s"}, none running.`
    );
  return traduci(
    `${attive} su ${righe.length} in funzione.`,
    `${attive} of ${righe.length} running.`
  );
}
var BRICIOLE = Object.freeze({
  todo: [
    ["Promemoria", "Scadenze", "Note"],
    ["Reminders", "Due dates", "Notes"]
  ],
  luci: [
    ["Accese", "Stanze", "Gruppi"],
    ["On", "Rooms", "Groups"]
  ],
  clima: [
    ["Riscaldamento", "Raffrescamento", "Zone"],
    ["Heating", "Cooling", "Zones"]
  ],
  tapparelle: [
    ["Posizione", "Finestre", "Gruppi"],
    ["Position", "Windows", "Groups"]
  ],
  sicurezza: [
    ["Antifurto", "Zone", "Ingressi"],
    ["Alarm", "Zones", "Entries"]
  ],
  telecamere: [
    ["Riprese", "Movimento", "Archivio"],
    ["Feeds", "Motion", "Archive"]
  ],
  energia: [
    ["Produzione", "Consumi", "Report"],
    ["Production", "Use", "Report"]
  ],
  elettrodomestici: [
    ["Cicli", "Consumi", "Stato"],
    ["Cycles", "Use", "State"]
  ],
  temperatura: [
    ["Stanze", "Umidita'", "Andamento"],
    ["Rooms", "Humidity", "Trend"]
  ],
  ev: [
    ["Carica", "Autonomia", "Wallbox"],
    ["Charge", "Range", "Wallbox"]
  ],
  robot: [
    ["Pulizia", "Mappa", "Batteria"],
    ["Cleaning", "Map", "Battery"]
  ],
  solare: [
    ["Circuito primario", "Boiler", "Ricircolo sanitario"],
    ["Primary loop", "Tank", "Recirculation"]
  ],
  /* Le macchine di casa dicono quello che la loro finestra mostra davvero:
   * «Programmi · Pioggia» sull'irrigazione prometteva due cose che non c'erano,
   * e «Acqua calda · Resistenza · Consumo» non ci stava e finiva nei puntini. */
  scaldabagno: [["Acqua calda"], ["Hot water"]],
  caldaia: [
    ["Riscaldamento", "Acqua calda"],
    ["Heating", "Hot water"]
  ],
  piscina: [
    ["Acqua", "Filtrazione"],
    ["Water", "Filtering"]
  ],
  irrigazione: [["Zone"], ["Zones"]],
  batterie: [
    ["Livelli", "Soglie", "Autonomia"],
    ["Levels", "Thresholds", "Runtime"]
  ],
  agenda: [
    ["Impegni", "Da fare", "Prossimi giorni"],
    ["Appointments", "To-do", "Coming days"]
  ],
  ups: [
    ["Rete", "Batteria", "Carico"],
    ["Mains", "Battery", "Load"]
  ],
  allagamenti: [
    ["Sonde", "Perdite", "Controllo"],
    ["Probes", "Leaks", "Checks"]
  ],
  allerte: [
    ["Terremoti", "Meteo", "Fulmini"],
    ["Earthquakes", "Weather", "Lightning"]
  ],
  rifiuti: [
    ["Materiali", "Prossimo ritiro", "Calendario"],
    ["Materials", "Next collection", "Calendar"]
  ]
});
function bricioleDellaSezione(chiave2, traduci = IN_ITALIANO) {
  const voce = BRICIOLE[String(chiave2 || "").replace(/^custom-.*/, "")];
  if (!voce) return [];
  return voce[0].map((parola, posto) => traduci(parola, voce[1][posto] ?? parola));
}

// src/core/quanto-dura.js
var pulito4 = (valore) => String(valore ?? "").trim();
var ORE = Object.freeze(["h", "hr", "hrs", "ore", "hours", "hour", "ora"]);
var MINUTI = Object.freeze(["min", "mins", "minuti", "minutes", "minute"]);
var SECONDI = Object.freeze(["s", "sec", "secs", "secondi", "seconds", "second"]);
var GIORNI = Object.freeze(["d", "day", "days", "giorni", "giorno"]);
function inMinuti(valore, unita) {
  const quanto = Number(valore);
  if (!Number.isFinite(quanto)) return null;
  const misura = pulito4(unita).toLowerCase();
  if (MINUTI.includes(misura)) return quanto;
  if (SECONDI.includes(misura)) return quanto / 60;
  if (ORE.includes(misura)) return quanto * 60;
  if (GIORNI.includes(misura)) return quanto * 1440;
  return null;
}

// src/core/letture-accanto.js
var clean5 = (value) => String(value ?? "").trim();
var LETTURE_MASSIME = 10;
var DOMINI_LETTURA = Object.freeze([
  "sensor",
  "binary_sensor",
  "number",
  "input_number",
  "input_text",
  /* Una tendina si puo' anche solo guardare: la sorgente scelta, il preset
   * dell'equalizzatore. Si scelgono a mano; da sole si propongono fra i
   * comandi, dove si toccano. */
  "select",
  "input_select"
]);
var SI_PROPONGONO = /* @__PURE__ */ new Set(["sensor", "binary_sensor", "number", "input_number", "input_text"]);
function eUnaLettura(entity) {
  return DOMINI_LETTURA.includes(clean5(entity).split(".")[0]);
}
function elencoLetture(input) {
  const grezzi = Array.isArray(input) ? input : typeof input === "string" ? input.split(/[\s,;]+/) : [];
  const visti = /* @__PURE__ */ new Set();
  const fuori = [];
  for (const voce of grezzi) {
    const entity = clean5(voce && typeof voce === "object" ? voce.entity : voce);
    if (!entity || !eUnaLettura(entity) || visti.has(entity)) continue;
    visti.add(entity);
    fuori.push(entity);
    if (fuori.length >= LETTURE_MASSIME) break;
  }
  return fuori;
}
var LETTURE_NOTE = Object.freeze([
  {
    chiave: "principale",
    disegno: "broom",
    re: /\b(spazzola principale|main brush|brush life|spazzola)\b/
  },
  { chiave: "laterale", disegno: "broom", re: /\b(spazzola laterale|side brush)\b/ },
  { chiave: "mocio", disegno: "water", re: /\b(mocio|mop|panno)\b/ },
  { chiave: "filtro", disegno: "wind", re: /\b(filtro|filter)\b/ },
  /* Quelle di una TV (#451): il canale, la sorgente, cosa sta facendo, il
   * volume. Un robot non ha un canale e una TV non ha una spazzola: un
   * dizionario piu' largo non confonde nessuno, e la plancia riconosce le
   * letture di tutt'e due senza due elenchi da tenere allineati. */
  { chiave: "canale", disegno: "tv", re: /\b(canale|channel)\b/ },
  { chiave: "sorgente", disegno: "sliders", re: /\b(sorgente|source|input)\b/ },
  { chiave: "riproduzione", disegno: "play", re: /\b(playback|riproduzione|media status)\b/ },
  { chiave: "volume", disegno: "speaker", re: /\b(volume)\b/ },
  {
    chiave: "quante",
    disegno: "list",
    re: /\b(pulizie|cleanings|clean count|cleaning count|conteggio)\b/
  },
  { chiave: "area", disegno: "clean", re: /\b(area|superficie|mq)\b/ },
  { chiave: "durata", disegno: "timer", re: /\b(durata|duration|tempo|time)\b/ },
  /* Il consumo si riconosce ma non si sceglie da solo.
   *
   * Una TV di SmartThings pubblica sette sensori fra energia e potenza —
   * `energy`, `powerenergy`, `deltaenergy`, `energy_meter`, `energysaved`,
   * `power`, `power_meter` — e metterli tutti su una scheda vorrebbe dire una
   * scheda fatta di consumi. Chi ne vuole uno lo sceglie, e quello che sceglie
   * porta il suo disegno; il posto dei consumi restano Carichi ed Energia. */
  {
    chiave: "energia",
    disegno: "power",
    soloAMano: true,
    re: /\b(energia|energy|potenza|power|consumo|kwh)\b/
  }
]);
var DIAGNOSTICA = /\b(ip|indirizzo ip|ssid|wi fi|wifi|rssi|segnale|signal|mac|firmware|versione|version|batteria|battery|errore|error|stato|state|update|aggiornamento)\b/;
var parole = (entity, states) => `${clean5(entity)} ${clean5(states?.[clean5(entity)]?.attributes?.friendly_name)}`.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function letturaNota(entity, states = {}) {
  const testo = parole(entity, states);
  return LETTURE_NOTE.find((nota) => nota.re.test(testo)) || null;
}
function durataLeggibile(valore, unita, lingua = getLocale()) {
  const minuti = inMinuti(valore, unita);
  if (minuti === null) return null;
  if (Math.abs(minuti) < 120)
    return `${numero(minuti, Number.isInteger(minuti) ? 0 : 1, lingua)} ${pick("min", "min", lingua)}`;
  const ore = minuti / 60;
  if (Math.abs(ore) >= 24 * 7) {
    const giorni = ore / 24;
    const cifre2 = Math.abs(giorni) >= 10 || Number.isInteger(giorni) ? 0 : 1;
    return `${numero(giorni, cifre2, lingua)} ${pick("giorni", "days", lingua)}`;
  }
  const cifre = Math.abs(ore) >= 100 || Number.isInteger(ore) ? 0 : 1;
  return `${numero(ore, cifre, lingua)} ${pick("h", "h", lingua)}`;
}
function decimaliPer(valore) {
  if (Number.isInteger(valore)) return 0;
  if (Math.abs(valore) >= 100) return 0;
  if (Math.abs(valore) >= 10) return 1;
  return 2;
}
var APERTURE = /* @__PURE__ */ new Set(["door", "garage_door", "window", "opening"]);
var SPENTO = /* @__PURE__ */ new Set(["unavailable", "unknown", "none", ""]);
var NUMERO_PURO = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i;
var DATA_CON_ORA = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;
function distanzaBreve(minuti, lingua) {
  if (minuti < 60) return `${Math.max(1, Math.round(minuti))} ${pick("min", "min", lingua)}`;
  const ore = Math.floor(minuti / 60);
  if (ore < 48) return `${ore} ${pick("h", "h", lingua)}`;
  return `${Math.floor(ore / 24)} ${pick("giorni", "days", lingua)}`;
}
function istanteDellaLettura(grezzo, attributi = {}) {
  const testo = clean5(grezzo);
  if (clean5(attributi?.device_class) !== "timestamp" && !DATA_CON_ORA.test(testo)) return null;
  const istante2 = Date.parse(testo);
  return Number.isFinite(istante2) ? istante2 : null;
}
function letturaDelDispositivo(entity, dispositivo = {}, states = {}, lingua = getLocale(), adesso = Date.now()) {
  const voce = clean5(entity);
  const corrente = states?.[voce];
  const grezzo = clean5(corrente?.state);
  const attributi = corrente?.attributes || {};
  const unita = clean5(attributi.unit_of_measurement);
  const nota = letturaNota(voce, states);
  const base = {
    entity: voce,
    name: nomeAccantoAlDispositivo(voce, dispositivo, states),
    disegno: nota?.disegno || "",
    chiave: nota?.chiave || "",
    unita
  };
  if (!corrente || SPENTO.has(grezzo.toLowerCase()))
    return { ...base, available: false, valore: null, testo: "—" };
  if (voce.startsWith("binary_sensor.")) {
    const acceso2 = grezzo.toLowerCase() === "on";
    if (APERTURE.has(clean5(attributi.device_class).toLowerCase()))
      return {
        ...base,
        available: true,
        valore: null,
        testo: acceso2 ? pick("Aperta", "Open", lingua) : pick("Chiusa", "Closed", lingua)
      };
    return {
      ...base,
      available: true,
      valore: null,
      testo: acceso2 ? pick("Sì", "Yes", lingua) : pick("No", "No", lingua)
    };
  }
  const istante2 = istanteDellaLettura(grezzo, attributi);
  if (istante2 !== null) {
    const minuti = (adesso - istante2) / 6e4;
    const quanto = distanzaBreve(Math.abs(minuti), lingua);
    const testo = Math.abs(minuti) < 1 ? quantoTempoInParole(0) : minuti > 0 ? `${quanto} ${pick("fa", "ago", lingua)}` : `${pick("fra", "in", lingua)} ${quanto}`;
    return { ...base, available: true, valore: null, istante: istante2, testo };
  }
  const valore = NUMERO_PURO.test(grezzo) ? Number(grezzo.replace(",", ".")) : Number.NaN;
  if (!Number.isFinite(valore)) return { ...base, available: true, valore: null, testo: grezzo };
  const tempo = durataLeggibile(valore, unita, lingua);
  if (tempo) return { ...base, available: true, valore, testo: tempo };
  const scritte = (grezzo.split(/[.,]/)[1] || "").length;
  const scritto2 = numero(valore, Math.min(decimaliPer(valore), scritte), lingua);
  return { ...base, available: true, valore, testo: unita ? `${scritto2} ${unita}` : scritto2 };
}
function lettureDelDispositivo(dispositivo = {}, states = {}, lingua = getLocale(), adesso = Date.now()) {
  return elencoLetture(dispositivo?.letture).map(
    (entity) => letturaDelDispositivo(entity, dispositivo, states, lingua, adesso)
  );
}
function giaInUso(dispositivo = {}) {
  const usate = new Set([clean5(dispositivo?.entity), clean5(dispositivo?.battery)].filter(Boolean));
  for (const mappa2 of Array.isArray(dispositivo?.mappe) ? dispositivo.mappe : [])
    usate.add(clean5(mappa2));
  const mappa = clean5(dispositivo?.mapEntity);
  if (mappa) usate.add(mappa);
  for (const comando of Array.isArray(dispositivo?.comandi) ? dispositivo.comandi : [])
    usate.add(clean5(comando));
  return usate;
}
function lettureVicine(dispositivo = {}, states = {}, candidate = null) {
  const entity = clean5(dispositivo?.entity);
  const gia = new Set(elencoLetture(dispositivo?.letture));
  const usate = giaInUso(dispositivo);
  const trovate = [];
  if (Array.isArray(candidate)) {
    for (const grezzo of candidate) {
      const id = clean5(grezzo);
      if (!id || gia.has(id) || usate.has(id) || !eUnaLettura(id)) continue;
      if (!SI_PROPONGONO.has(id.split(".")[0])) continue;
      trovate.push(id);
    }
  } else {
    const radice = entity.split(".")[1] || "";
    if (!radice) return [];
    const nome = clean5(states?.[entity]?.attributes?.friendly_name).toLowerCase();
    for (const [id, corrente] of Object.entries(states || {})) {
      if (gia.has(id) || usate.has(id) || !eUnaLettura(id)) continue;
      if (!SI_PROPONGONO.has(id.split(".")[0])) continue;
      const oggetto2 = id.split(".")[1] || "";
      const suoNome = clean5(corrente?.attributes?.friendly_name).toLowerCase();
      if (!oggetto2.startsWith(`${radice}_`) && !(nome && suoNome.startsWith(`${nome} `))) continue;
      trovate.push(id);
    }
  }
  const rango = (id) => {
    if (DIAGNOSTICA.test(parole(id, states))) return LETTURE_NOTE.length + 1;
    const nota = letturaNota(id, states);
    return nota ? LETTURE_NOTE.indexOf(nota) : LETTURE_NOTE.length;
  };
  return trovate.sort((a, b) => rango(a) - rango(b) || a.localeCompare(b));
}
function lettureRiconosciute(dispositivo = {}, states = {}, candidate = null) {
  return elencoLetture(
    lettureVicine(dispositivo, states, candidate).filter((id) => {
      const nota = letturaNota(id, states);
      return nota && !nota.soloAMano && !DIAGNOSTICA.test(parole(id, states));
    })
  );
}

// src/core/telecomando.js
var pulito5 = (valore) => String(valore ?? "").trim();
var TASTI_DEL_TELECOMANDO = Object.freeze([
  "su",
  "giu",
  "sinistra",
  "destra",
  "ok",
  "indietro",
  "home",
  "menu",
  "canale_meno",
  "canale_piu"
]);
var TELECOMANDI = Object.freeze({
  /* Samsung con l'integrazione locale. SmartThings un telecomando non lo
   * pubblica: accende, spegne e cambia sorgente, e quello la scheda lo fa già. */
  samsungtv: {
    nome: "Samsung Smart TV",
    via: "remote",
    tasti: {
      su: "KEY_UP",
      giu: "KEY_DOWN",
      sinistra: "KEY_LEFT",
      destra: "KEY_RIGHT",
      ok: "KEY_ENTER",
      indietro: "KEY_RETURN",
      home: "KEY_HOME",
      menu: "KEY_MENU",
      canale_meno: "KEY_CHDOWN",
      canale_piu: "KEY_CHUP"
    }
  },
  /* Android TV e Google TV: i Sony e i Philips recenti, TCL, Xiaomi, il
   * Chromecast con Google TV. */
  androidtv_remote: {
    nome: "Android TV Remote",
    via: "remote",
    tasti: {
      su: "DPAD_UP",
      giu: "DPAD_DOWN",
      sinistra: "DPAD_LEFT",
      destra: "DPAD_RIGHT",
      ok: "DPAD_CENTER",
      indietro: "BACK",
      home: "HOME",
      menu: "MENU",
      canale_meno: "CHANNEL_DOWN",
      canale_piu: "CHANNEL_UP"
    }
  },
  /* Apple TV: il tasto che torna indietro si chiama «menu», e i canali non ci
   * sono. */
  apple_tv: {
    nome: "Apple TV",
    via: "remote",
    tasti: {
      su: "up",
      giu: "down",
      sinistra: "left",
      destra: "right",
      ok: "select",
      indietro: "menu",
      home: "home"
    }
  },
  roku: {
    nome: "Roku",
    via: "remote",
    tasti: {
      su: "up",
      giu: "down",
      sinistra: "left",
      destra: "right",
      ok: "select",
      indietro: "back",
      home: "home",
      canale_meno: "channel_down",
      canale_piu: "channel_up"
    }
  },
  /* Sony Bravia: i nomi sono quelli che la TV stessa dà ai suoi tasti. */
  braviatv: {
    nome: "Sony Bravia TV",
    via: "remote",
    tasti: {
      su: "Up",
      giu: "Down",
      sinistra: "Left",
      destra: "Right",
      ok: "Confirm",
      indietro: "Return",
      home: "Home",
      menu: "Options",
      canale_meno: "ChannelDown",
      canale_piu: "ChannelUp"
    }
  },
  /* Philips, con JointSpace. */
  philips_js: {
    nome: "Philips TV",
    via: "remote",
    tasti: {
      su: "CursorUp",
      giu: "CursorDown",
      sinistra: "CursorLeft",
      destra: "CursorRight",
      ok: "Confirm",
      indietro: "Back",
      home: "Home",
      menu: "Options",
      canale_meno: "ChannelStepDown",
      canale_piu: "ChannelStepUp"
    }
  },
  /* LG webOS: niente entità `remote`, i tasti li prende il lettore. */
  webostv: {
    nome: "LG webOS TV",
    via: "webostv",
    tasti: {
      su: "UP",
      giu: "DOWN",
      sinistra: "LEFT",
      destra: "RIGHT",
      ok: "ENTER",
      indietro: "BACK",
      home: "HOME",
      menu: "MENU",
      canale_meno: "CHANNELDOWN",
      canale_piu: "CHANNELUP"
    }
  }
});
var MUTI = /* @__PURE__ */ new Set(["", "unknown", "unavailable"]);
var risponde = (stato) => Boolean(stato) && !MUTI.has(pulito5(stato.state).toLowerCase());
var eUnTelecomando = (entity) => /^remote\.[^.\s]+$/.test(pulito5(entity));
function telecomandoGemello(entity, states = {}) {
  const oggetto2 = pulito5(entity).split(".")[1] || "";
  if (!oggetto2) return "";
  const gemello = `remote.${oggetto2}`;
  return states?.[gemello] ? gemello : "";
}
function entitaDaRiconoscere(voci = [], states = {}) {
  const viste = /* @__PURE__ */ new Set();
  for (const voce of Array.isArray(voci) ? voci : []) {
    const entity = pulito5(voce?.entity);
    if (!entity) continue;
    viste.add(entity);
    if (eUnTelecomando(voce?.telecomando)) viste.add(pulito5(voce.telecomando));
    const gemello = telecomandoGemello(entity, states);
    if (gemello) viste.add(gemello);
  }
  return [...viste];
}
function telecomandoDelLettore(lettore = {}, states = {}, piattaforme = {}) {
  if (!lettore?.acceso) return null;
  const entity = pulito5(lettore.entity);
  if (!entity) return null;
  const dellaTv = pulito5(piattaforme?.[entity]);
  const scelto = eUnTelecomando(lettore.telecomando) ? pulito5(lettore.telecomando) : "";
  const remoto = scelto || telecomandoGemello(entity, states);
  if (remoto && risponde(states?.[remoto])) {
    const suo = pulito5(piattaforme?.[remoto]);
    const regola2 = TELECOMANDI[suo];
    if (regola2?.via === "remote" && (scelto || suo === dellaTv))
      return { via: "remote", entity: remoto, piattaforma: suo, tasti: regola2.tasti };
  }
  const regola = TELECOMANDI[dellaTv];
  if (regola && regola.via !== "remote")
    return { via: regola.via, entity, piattaforma: dellaTv, tasti: regola.tasti };
  return null;
}
function tastiDelTelecomando(telecomando) {
  const tasti = telecomando?.tasti || {};
  return TASTI_DEL_TELECOMANDO.filter((tasto) => Boolean(tasti[tasto]));
}
function comandoDelTelecomando(telecomando, tasto) {
  const nome = telecomando?.tasti?.[tasto];
  const entity = pulito5(telecomando?.entity);
  if (!nome || !entity) return null;
  if (telecomando.via === "remote")
    return {
      domain: "remote",
      service: "send_command",
      data: { entity_id: entity, command: nome }
    };
  if (telecomando.via === "webostv")
    return { domain: "webostv", service: "button", data: { entity_id: entity, button: nome } };
  return null;
}
function esitoDelTelecomando(lettore = {}, piattaforme = {}) {
  const dellaTv = pulito5(piattaforme?.[pulito5(lettore?.entity)]);
  if (TELECOMANDI[dellaTv] && TELECOMANDI[dellaTv].via !== "remote")
    return { esito: "tv", piattaforma: dellaTv };
  const scelto = pulito5(lettore?.telecomando);
  if (!scelto) return { esito: "nessuno", piattaforma: "" };
  if (!eUnTelecomando(scelto)) return { esito: "non_remote", piattaforma: "" };
  if (!Object.prototype.hasOwnProperty.call(piattaforme || {}, scelto))
    return { esito: "attesa", piattaforma: "" };
  const suo = pulito5(piattaforme[scelto]);
  if (TELECOMANDI[suo]?.via === "remote") return { esito: "pronto", piattaforma: suo };
  return { esito: "sconosciuto", piattaforma: suo };
}
function telecomandiInCasa(states = {}) {
  return Object.keys(states || {}).filter(eUnTelecomando).sort((a, b) => a.localeCompare(b));
}

// src/core/media-player.js
var pulito6 = (valore) => String(valore ?? "").trim();
var CHIAVE_MEDIA = "cd_media_player";
var SA = Object.freeze({
  PAUSA: 1,
  CERCA: 2,
  VOLUME: 4,
  MUTO: 8,
  PRECEDENTE: 16,
  SUCCESSIVO: 32,
  ACCENDI: 128,
  SPEGNI: 256,
  PASSI_VOLUME: 1024,
  SORGENTE: 2048,
  FERMA: 4096,
  SUONA: 16384,
  /* Sfogliare quello che c'e' da ascoltare, e metterlo in coda.
   *
   * «Con Sonos e Music Assistant, dalla plancia non si riesce a scegliere
   * cosa suonare.» Non si riusciva perche' non c'era: la scheda muoveva il
   * volume, la sorgente e la pausa di qualcosa che qualcun altro aveva fatto
   * partire. Chi accende la musica lo fa da un'altra app, e poi torna qui per
   * abbassarla.
   *
   * Sono le ultime due bandiere di `MediaPlayerEntityFeature` che servono a
   * dei tasti: `BROWSE_MEDIA` dice che quel lettore sa elencare cosa ha da
   * offrire, `MEDIA_ENQUEUE` che sa mettere in coda invece di interrompere. */
  SFOGLIA: 131072,
  /* Mettersi in gruppo con altri lettori e suonare la stessa cosa: Sonos,
   * Music Assistant, gli altoparlanti Google. «Visto che hai Sonos prevedi il
   * pulsante gruppo.» */
  GRUPPO: 524288,
  ACCODA: 2097152,
  /* Cercare dentro il lettore («SEARCH_MEDIA»): Music Assistant, che cerca in
   * tutti i suoi fornitori, Deezer compreso. Non e' «CERCA» qui sopra, che e'
   * il punto del brano. */
  TROVA: 4194304
});
var STATI_VIVI = /* @__PURE__ */ new Set(["playing", "paused", "buffering", "idle", "on", "standby"]);
function modoDelLettore(stato) {
  const grezzo = pulito6(stato).toLowerCase();
  if (!grezzo || grezzo === "unknown" || grezzo === "unavailable") return "";
  if (grezzo === "off") return "off";
  if (grezzo === "standby") return "standby";
  return STATI_VIVI.has(grezzo) ? "running" : "";
}
function normalizzaLettore(stored, indice = 0) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  return {
    id: pulito6(dato.id) || `lettore-${indice + 1}`,
    entity: pulito6(dato.entity),
    nome: pulito6(dato.nome || dato.name),
    icona: pulito6(dato.icona || dato.icon),
    room_id: pulito6(dato.room_id || dato.room),
    /* Quello che l'integrazione pubblica accanto al lettore (#451).
     *
     * «Le TV dove vanno messe?» — nella scheda dei lettori, perché per Home
     * Assistant una TV è un `media_player` come uno speaker. Quello che la
     * scheda non copriva è il resto che un'integrazione come SmartThings porta
     * con sé: l'interruttore dell'alimentazione, il canale, la sorgente, il
     * volume, il consumo. Sono entità a parte, e sono le stesse due liste che
     * hanno il robot e gli elettrodomestici. */
    comandi: elencoComandi(dato.comandi ?? dato.commands),
    letture: elencoLetture(dato.letture ?? dato.readings),
    /* Il telecomando della TV (#132): il `remote.*` che riceve le frecce.
     * Può mancare — LG webOS le prende dal lettore, e il telecomando che porta
     * il nome della TV si trova da solo. */
    telecomando: eUnTelecomando(dato.telecomando) ? pulito6(dato.telecomando) : ""
  };
}
function lettoriConfigurati(stored) {
  const righe = Array.isArray(stored) ? stored : [];
  return righe.map((riga, i) => normalizzaLettore(riga, i)).filter((riga) => riga.entity);
}
var numero2 = (valore) => {
  const n = Number(valore);
  return Number.isFinite(n) ? n : null;
};
function istante(valore) {
  const testo = pulito6(valore);
  if (!testo) return null;
  const quando = Date.parse(testo);
  return Number.isFinite(quando) ? quando : null;
}
function letturaDelLettore(voce, states = {}, resolve = (valore) => valore, piattaforme = {}) {
  const risolvi = (valore) => {
    const grezza = pulito6(valore);
    try {
      return pulito6(resolve(grezza)) || grezza;
    } catch (_error) {
      return grezza;
    }
  };
  const entity = pulito6(voce?.entity);
  const risolta = risolvi(entity);
  const stato = states?.[risolta] || states?.[entity] || null;
  const grezzo = pulito6(stato?.state).toLowerCase();
  const attributi = stato?.attributes || {};
  const muto = !stato || grezzo === "" || grezzo === "unavailable" || grezzo === "unknown";
  const bandiere = Number(attributi.supported_features) || 0;
  const sa = (bandiera) => Boolean(bandiere & bandiera);
  const volume = numero2(attributi.volume_level);
  return {
    id: voce?.id || entity,
    entity: risolta || entity,
    nome: pulito6(voce?.nome) || pulito6(attributi.friendly_name) || entity,
    icona: pulito6(voce?.icona),
    room_id: pulito6(voce?.room_id),
    muto,
    stato: grezzo,
    acceso: !muto && STATI_VIVI.has(grezzo),
    suona: grezzo === "playing" || grezzo === "buffering",
    inPausa: grezzo === "paused",
    fermo: grezzo === "idle" || grezzo === "on" || grezzo === "standby",
    spento: grezzo === "off",
    titolo: pulito6(attributi.media_title),
    artista: pulito6(attributi.media_artist || attributi.media_album_artist),
    album: pulito6(attributi.media_album_name || attributi.media_series_title),
    applicazione: pulito6(attributi.app_name),
    copertina: pulito6(attributi.entity_picture),
    volume: volume === null ? null : Math.min(1, Math.max(0, volume)),
    mutato: attributi.is_volume_muted === true,
    sorgente: pulito6(attributi.source),
    /* Con chi suona insieme: Home Assistant mette per primo chi guida il
     * gruppo, e lo stesso elenco sta su tutti i lettori del gruppo. Da solo,
     * l'elenco e' vuoto o ha solo lui. */
    gruppo: (Array.isArray(attributi.group_members) ? attributi.group_members : []).map(pulito6).filter(Boolean),
    sorgenti: (Array.isArray(attributi.source_list) ? attributi.source_list : []).map(pulito6).filter(Boolean),
    durata: numero2(attributi.media_duration),
    posizione: numero2(attributi.media_position),
    posizioneAggiornata: istante(attributi.media_position_updated_at),
    puo: {
      pausa: sa(SA.PAUSA) || sa(SA.SUONA),
      precedente: sa(SA.PRECEDENTE),
      successivo: sa(SA.SUCCESSIVO),
      volume: sa(SA.VOLUME),
      passiVolume: sa(SA.PASSI_VOLUME),
      muto: sa(SA.MUTO),
      sorgente: sa(SA.SORGENTE),
      accendi: sa(SA.ACCENDI),
      spegni: sa(SA.SPEGNI),
      /* Sfogliare e far partire. Sono due bandiere e vanno insieme:
       * un lettore che sa elencare la sua libreria ma non sa ricevere un
       * brano apre una finestra da cui non si esce con niente, e un elenco
       * che non si puo' toccare e' la stessa cosa di un tasto rotto. */
      suona: sa(SA.SUONA),
      sfoglia: sa(SA.SFOGLIA) && sa(SA.SUONA),
      /* La coda la sa solo chi ce l'ha: su un Chromecast «accoda» sostituisce
       * quello che sta suonando, e chi lo premeva perdeva il brano. */
      accoda: sa(SA.ACCODA) && sa(SA.SUONA),
      /* Cercare ha senso solo se poi si suona quello che si e' trovato. */
      trova: sa(SA.TROVA) && sa(SA.SUONA),
      gruppo: sa(SA.GRUPPO)
    },
    /* Quello che sta accanto (#451): l'interruttore dell'alimentazione, la
     * tendina della sorgente di SmartThings, il canale, il volume, il
     * consumo. Entità a parte, scelte da chi configura. */
    comandi: comandiDelDispositivo(
      { ...voce, comandi: comandiColTelecomando(voce, risolvi, piattaforme) },
      states
    ),
    letture: lettureDelDispositivo(voce, states),
    /* Le frecce, OK, indietro, i canali (#132) — solo a TV accesa, e solo
     * quelli che la sua integrazione sa ricevere. In standby la TV risponde ma
     * lo schermo è spento: una freccia lì non muove niente. */
    telecomando: telecomandoDelLettore(
      {
        entity: risolta || entity,
        telecomando: voce?.telecomando ? risolvi(voce.telecomando) : "",
        acceso: !muto && STATI_VIVI.has(grezzo) && grezzo !== "standby"
      },
      states,
      piattaforme
    )
  };
}
function comandiColTelecomando(voce, risolvi, piattaforme = {}) {
  const comandi = elencoComandi(voce?.comandi ?? voce?.commands);
  const scelto = eUnTelecomando(voce?.telecomando) ? risolvi(voce.telecomando) : "";
  if (!scelto || comandi.includes(scelto)) return comandi;
  const { esito } = esitoDelTelecomando(
    { entity: risolvi(voce?.entity), telecomando: scelto },
    piattaforme
  );
  if (esito === "pronto" || esito === "tv") return comandi;
  return elencoComandi([scelto, ...comandi]);
}
function bindLettoreToDevice({
  device = {},
  entities = [],
  states = {},
  indice = 0,
  precedente = {}
} = {}) {
  const elenco = (Array.isArray(entities) ? entities : []).filter(
    (voce) => voce && !voce.disabled && pulito6(voce.entity_id).includes(".")
  );
  const dominio = (voce) => pulito6(voce.entity_id).split(".")[0];
  const suo = elenco.find((voce) => dominio(voce) === "media_player");
  const comandi = elencoComandi(
    elenco.filter((voce) => !["config", "diagnostic"].includes(pulito6(voce.category))).map((voce) => pulito6(voce.entity_id))
  );
  const remoto = elenco.find((voce) => dominio(voce) === "remote");
  const nato = {
    ...normalizzaLettore(precedente, indice),
    nome: pulito6(precedente.nome) || pulito6(device.name),
    entity: pulito6(suo?.entity_id) || pulito6(precedente.entity),
    comandi: comandi.length ? comandi : elencoComandi(precedente.comandi),
    telecomando: pulito6(remoto?.entity_id) || (eUnTelecomando(precedente.telecomando) ? pulito6(precedente.telecomando) : "")
  };
  const letture = lettureRiconosciute(
    nato,
    states,
    elenco.map((voce) => pulito6(voce.entity_id))
  );
  nato.letture = letture.length ? letture : elencoLetture(precedente.letture);
  return nato;
}
function lettureDeiLettori(stored, states = {}, resolve, piattaforme = {}) {
  return lettoriConfigurati(stored).map(
    (voce) => letturaDelLettore(voce, states, resolve, piattaforme)
  );
}
function compagniDelGruppo(lettura) {
  const gruppo = Array.isArray(lettura?.gruppo) ? lettura.gruppo : [];
  return gruppo.filter((id) => id !== lettura?.entity);
}
function servizioDelGruppo(lettura, altro) {
  const id = pulito6(altro);
  if (!lettura?.entity || !id || id === lettura.entity) return null;
  if (compagniDelGruppo(lettura).includes(id))
    return { service: "unjoin", data: { entity_id: id } };
  return { service: "join", data: { entity_id: lettura.entity, group_members: [id] } };
}
function posizioneOra(lettura, adesso = Date.now()) {
  const durata = lettura?.durata;
  const posizione = lettura?.posizione;
  if (!Number.isFinite(durata) || durata <= 0 || !Number.isFinite(posizione)) return null;
  let secondi = posizione;
  if (lettura.suona && Number.isFinite(lettura.posizioneAggiornata))
    secondi += Math.max(0, (adesso - lettura.posizioneAggiornata) / 1e3);
  const dentro = Math.min(durata, Math.max(0, secondi));
  return { secondi: dentro, durata, quota: durata ? dentro / durata : 0 };
}
function orologio(secondi) {
  if (!Number.isFinite(secondi) || secondi < 0) return "";
  const tutti = Math.floor(secondi);
  const ore = Math.floor(tutti / 3600);
  const minuti = Math.floor(tutti % 3600 / 60);
  const resto = tutti % 60;
  const due = (n) => String(n).padStart(2, "0");
  return ore ? `${ore}:${due(minuti)}:${due(resto)}` : `${minuti}:${due(resto)}`;
}
function ilTastoCentrale(lettura) {
  if (!lettura) return "";
  if (lettura.spento) return lettura.puo?.accendi ? "accendi" : "";
  if (!lettura.puo?.pausa) return "";
  return lettura.suona ? "pausa" : "suona";
}
var PASSO_DEL_VOLUME = 0.01;
function volumeDopoIlPasso(volume, verso) {
  const adesso = Number.isFinite(Number(volume)) ? Number(volume) : 0;
  const dopo = adesso + Math.sign(Number(verso) || 0) * PASSO_DEL_VOLUME;
  return Math.min(1, Math.max(0, Math.round(dopo * 100) / 100));
}
function comandoDelLettore(comando, lettura) {
  if (comando === "centro") {
    if (!lettura || lettura.spento) return "turn_on";
    return "media_play_pause";
  }
  if (comando === "precedente") return "media_previous_track";
  if (comando === "successivo") return "media_next_track";
  if (comando === "muto") return "volume_mute";
  if (comando === "volume") return "volume_set";
  if (comando === "alza") return "volume_up";
  if (comando === "abbassa") return "volume_down";
  if (comando === "sorgente") return "select_source";
  if (comando === "spegni") return "turn_off";
  if (comando === "accendi") return "turn_on";
  return "";
}

// src/core/robot-model.js
var clean6 = (value) => String(value ?? "").trim();
var numero3 = (value) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
};
var VACUUM_FEATURES = Object.freeze({
  TURN_ON: 1,
  TURN_OFF: 2,
  PAUSE: 4,
  STOP: 8,
  RETURN_HOME: 16,
  FAN_SPEED: 32,
  BATTERY: 64,
  STATUS: 128,
  SEND_COMMAND: 256,
  LOCATE: 512,
  CLEAN_SPOT: 1024,
  MAP: 2048,
  STATE: 4096,
  START: 8192
});
var MOWER_FEATURES = Object.freeze({
  START_MOWING: 1,
  PAUSE: 2,
  DOCK: 4
});
function robotSpecies(entity) {
  return clean6(entity).toLowerCase().startsWith("lawn_mower.") ? "lawn_mower" : "vacuum";
}
var SPECIES_LABELS = Object.freeze({
  vacuum: ["Aspirapolvere", "Vacuum"],
  lawn_mower: ["Tagliaerba", "Lawn mower"]
});
var ROBOT_STATES = Object.freeze({
  cleaning: ["Sta pulendo", "Cleaning"],
  mowing: ["Sta tagliando", "Mowing"],
  returning: ["Torna alla base", "Returning to dock"],
  docked: ["Alla base", "Docked"],
  idle: ["In attesa", "Idle"],
  paused: ["In pausa", "Paused"],
  error: ["Errore", "Error"],
  unavailable: ["Non raggiungibile", "Unavailable"],
  unknown: ["Sconosciuto", "Unknown"]
});
function robotStateLabel(state3, locale = getLocale()) {
  const labels = ROBOT_STATES[clean6(state3).toLowerCase()] || ROBOT_STATES.unknown;
  const code = locale === true ? "en" : locale === false ? SOURCE_LOCALE : locale;
  return pick(labels[0], labels[1], code);
}
var MAPPE_MASSIME = 4;
var DOMINI_MAPPA = ["camera", "image"];
function eUnaMappa(entity) {
  return DOMINI_MAPPA.includes(clean6(entity).split(".")[0]);
}
function elencoMappe(input) {
  const grezzi = Array.isArray(input) ? input : typeof input === "string" ? input.split(/[\s,;]+/) : input && typeof input === "object" ? [input] : [];
  const visti = /* @__PURE__ */ new Set();
  const fuori = [];
  for (const voce of grezzi) {
    const entity = clean6(voce && typeof voce === "object" ? voce.entity : voce);
    if (!entity || !eUnaMappa(entity) || visti.has(entity)) continue;
    visti.add(entity);
    fuori.push(entity);
    if (fuori.length >= MAPPE_MASSIME) break;
  }
  return fuori;
}
var senzaImmagine = ({ immagine: _grezza, ...resto } = {}) => resto;
function normalizeRobot(input = {}, index = 0) {
  const mappe = elencoMappe(
    input.mappe ?? input.map_entities ?? input.mapEntity ?? input.map_entity
  );
  return conservaIlConfigurato(
    {
      id: clean6(input.id) || `robot-${index + 1}`,
      name: clean6(input.name),
      entity: clean6(input.entity || input.entities?.[0]),
      mappe,
      mapEntity: mappe[0] || "",
      /* La batteria puo' essere un sensore a parte: molti tagliaerba la
       * pubblicano cosi', fuori dall'entita' del robot. Il campo e' facoltativo
       * e deve sopravvivere alla normalizzazione, o sparirebbe a ogni salvataggio. */
      battery: clean6(input.battery || input.battery_entity || input.batteryEntity),
      room: clean6(input.room || input.room_id),
      /* I comandi a parte del robot (#306): tasti, tendine e interruttori che
       * l'integrazione pubblica accanto a lui. Sopravvivono alla normalizzazione
       * come la batteria, o sparirebbero a ogni salvataggio. */
      comandi: elencoComandi(input.comandi ?? input.commands),
      /* I loro nomi scritti a mano (#340): «Scorciatoia 3» diventa «Lava
       * la cucina». Solo per i comandi che ci sono. */
      nomi: nomiDeiComandi(input.nomi, input.comandi ?? input.commands),
      /* Le altre letture (#468): i sensori del robot che chi configura vuole
       * vedere sulla scheda. Come i comandi, sopravvivono alla
       * normalizzazione o sparirebbero a ogni salvataggio. */
      letture: elencoLetture(input.letture ?? input.readings),
      /* «Riquadri con l'immagine»: la foto o il disegno della card, pulita. */
      ...immaginePulita(input.immagine) ? { immagine: immaginePulita(input.immagine) } : {}
    },
    senzaImmagine(input),
    "robots"
  );
}
var ESITI_ELENCO = Object.freeze({
  aggiunto: "aggiunto",
  gia: "gia",
  pieno: "pieno",
  nonValida: "nonValida"
});
var ELENCHI = Object.freeze({
  comandi: {
    elenco: elencoComandi,
    valida: (e) => Boolean(genereDelComando(e)),
    tetto: COMANDI_MASSIMI
  },
  mappe: { elenco: elencoMappe, valida: eUnaMappa, tetto: MAPPE_MASSIME },
  letture: { elenco: elencoLetture, valida: eUnaLettura, tetto: LETTURE_MASSIME }
});
function tettoDellElenco(tipo) {
  return ELENCHI[tipo]?.tetto ?? 0;
}
function conLaVoce(elenco, nuovo, tipo = "comandi") {
  const regola = ELENCHI[tipo];
  if (!regola) return { elenco: [], esito: ESITI_ELENCO.nonValida };
  const attuali = regola.elenco(elenco);
  const entity = clean6(nuovo);
  if (!regola.valida(entity)) return { elenco: attuali, esito: ESITI_ELENCO.nonValida };
  if (attuali.includes(entity)) return { elenco: attuali, esito: ESITI_ELENCO.gia };
  if (attuali.length >= regola.tetto) return { elenco: attuali, esito: ESITI_ELENCO.pieno };
  return { elenco: [...attuali, entity], esito: ESITI_ELENCO.aggiunto };
}
function mappeSuggerite(robot = {}, states = {}) {
  const entity = clean6(robot?.entity);
  const radice = entity.split(".")[1] || "";
  if (!radice) return [];
  const nome = clean6(states?.[entity]?.attributes?.friendly_name).toLowerCase();
  const gia = new Set(elencoMappe(robot?.mappe ?? robot?.mapEntity));
  const trovate = [];
  for (const [id, corrente] of Object.entries(states || {})) {
    if (gia.has(id) || !eUnaMappa(id)) continue;
    const oggetto2 = id.split(".")[1] || "";
    const suoNome = clean6(corrente?.attributes?.friendly_name).toLowerCase();
    if (!oggetto2.startsWith(`${radice}_`) && !(nome && suoNome.startsWith(`${nome} `))) continue;
    trovate.push(id);
  }
  const dice = (id) => MAPPA.test(`${id} ${clean6(states?.[id]?.attributes?.friendly_name)}`) ? 0 : 1;
  return trovate.sort((a, b) => dice(a) - dice(b) || a.localeCompare(b));
}
var CARICA = /batter|carica|charge/i;
var MAPPA = /mapp?a|map|planim/i;
function bindRobotToDevice({
  device = {},
  entities = [],
  states = {},
  index = 0,
  precedente = {}
} = {}) {
  const elenco = (Array.isArray(entities) ? entities : []).filter(
    (voce) => voce && !voce.disabled && clean6(voce.entity_id).includes(".")
  );
  const dominio = (voce) => clean6(voce.entity_id).split(".")[0];
  const parole2 = (voce) => `${clean6(voce.entity_id)} ${clean6(voce.name)} ${clean6(states?.[clean6(voce.entity_id)]?.attributes?.friendly_name)}`;
  const suo = elenco.find((voce) => ["vacuum", "lawn_mower"].includes(dominio(voce)));
  const immagini = elenco.filter((voce) => ["camera", "image"].includes(dominio(voce)));
  const mappe = elencoMappe(
    immagini.slice().sort((a, b) => Number(MAPPA.test(parole2(b))) - Number(MAPPA.test(parole2(a)))).map((voce) => clean6(voce.entity_id))
  );
  const batterie = elenco.filter((voce) => dominio(voce) === "sensor");
  const batteria = batterie.find((voce) => clean6(voce.device_class) === "battery") || batterie.find(
    (voce) => CARICA.test(parole2(voce)) && clean6(states?.[clean6(voce.entity_id)]?.attributes?.device_class) === "battery"
  ) || batterie.find((voce) => CARICA.test(parole2(voce)));
  const ordine = { tasto: 0, tendina: 1, interruttore: 2 };
  const comandi = elencoComandi(
    elenco.filter((voce) => genereDelComando(voce.entity_id)).filter((voce) => !["config", "diagnostic"].includes(clean6(voce.category))).sort(
      (a, b) => ordine[genereDelComando(a.entity_id)] - ordine[genereDelComando(b.entity_id)] || clean6(a.entity_id).localeCompare(clean6(b.entity_id))
    ).map((voce) => clean6(voce.entity_id))
  );
  const nato = {
    ...normalizeRobot(precedente, index),
    name: clean6(precedente.name) || clean6(device.name) || clean6(precedente.name),
    entity: clean6(suo?.entity_id) || clean6(precedente.entity),
    mappe: mappe.length ? mappe : elencoMappe(precedente.mappe ?? precedente.mapEntity),
    battery: clean6(batteria?.entity_id) || clean6(precedente.battery),
    comandi: comandi.length ? comandi : elencoComandi(precedente.comandi)
  };
  nato.mapEntity = nato.mappe[0] || "";
  const letture = lettureRiconosciute(
    nato,
    states,
    elenco.map((voce) => clean6(voce.entity_id))
  );
  nato.letture = letture.length ? letture : elencoLetture(precedente.letture);
  return nato;
}
function normalizeRobots(input = []) {
  const list = Array.isArray(input) ? input : input && typeof input === "object" ? [input] : [];
  const visti = /* @__PURE__ */ new Set();
  return list.map((item, index) => normalizeRobot(item, index)).filter((robot) => {
    if (!robot.entity) return true;
    if (visti.has(robot.entity)) return false;
    visti.add(robot.entity);
    return true;
  });
}
var drawableRobots = (robots = []) => normalizeRobots(robots).filter((robot) => Boolean(robot.entity));
function robotMapPicture(states = {}, mapEntity = "") {
  const reference = clean6(mapEntity);
  if (!reference) return "";
  return clean6(states?.[reference]?.attributes?.entity_picture);
}
function mappeDelRobot(robot = {}, states = {}) {
  return elencoMappe(robot?.mappe ?? robot?.mapEntity).map((entity) => ({
    entity,
    name: nomeAccantoAlDispositivo(entity, robot, states),
    picture: robotMapPicture(states, entity)
  }));
}
function robotView(robot = {}, states = {}) {
  const entity = clean6(robot.entity);
  const species = robotSpecies(entity);
  const current = states?.[entity];
  const raw = clean6(current?.state).toLowerCase();
  const known = Object.prototype.hasOwnProperty.call(ROBOT_STATES, raw);
  const attributes = current?.attributes || {};
  const features = Number(attributes.supported_features) || 0;
  const batteryEntity = clean6(robot.battery);
  const separata = batteryEntity ? numero3(states?.[batteryEntity]?.state) : null;
  const battery = separata !== null ? separata : numero3(attributes.battery_level);
  return {
    id: clean6(robot.id),
    entity,
    species,
    name: clean6(robot.name) || clean6(attributes.friendly_name) || entity,
    room: clean6(robot.room),
    available: Boolean(current) && raw !== "unavailable" && raw !== "",
    state: current ? known ? raw : "unknown" : "unavailable",
    battery,
    batteryEntity,
    charging: raw === "docked" && battery !== null && battery < 100,
    cleaning: raw === "cleaning",
    mowing: raw === "mowing",
    /* Un tagliaerba non ha potenza di aspirazione, qualunque cosa dicano i
     * suoi attributi: senza velocita' il disegno non mostra la tendina. */
    fanSpeed: species === "lawn_mower" ? "" : clean6(attributes.fan_speed),
    fanSpeeds: species !== "lawn_mower" && Array.isArray(attributes.fan_speed_list) ? attributes.fan_speed_list.map(clean6).filter(Boolean) : [],
    features,
    error: clean6(attributes.error),
    /* Le mappe (#468): tutte quelle configurate, ognuna col suo disegno di
     * adesso. `mapEntity` e `mapPicture` restano la prima — la scheda apre su
     * quella, e chi legge solo loro legge la mappa in cima. */
    mappe: mappeDelRobot(robot, states),
    mapEntity: clean6(robot.mapEntity),
    mapPicture: robotMapPicture(states, robot.mapEntity),
    /* Le altre letture (#468): filtro, spazzole, area pulita… quelle che chi
     * configura ha scelto, gia' scritte come vanno lette. */
    letture: lettureDelDispositivo(robot, states),
    /* I comandi a parte (#306), come stanno adesso. */
    comandi: comandiDelDispositivo(robot, states)
  };
}
var ROBOT_ACTIONS = Object.freeze([
  { act: "start", disegno: "play", it: "Avvia", en: "Start", feature: VACUUM_FEATURES.START },
  { act: "pause", disegno: "pause", it: "Pausa", en: "Pause", feature: VACUUM_FEATURES.PAUSE },
  { act: "stop", disegno: "stop", it: "Ferma", en: "Stop", feature: VACUUM_FEATURES.STOP },
  {
    act: "return",
    disegno: "home",
    it: "Alla base",
    en: "Dock",
    feature: VACUUM_FEATURES.RETURN_HOME
  },
  {
    act: "spot",
    disegno: "spiral",
    it: "Pulizia mirata",
    en: "Spot clean",
    feature: VACUUM_FEATURES.CLEAN_SPOT
  },
  { act: "locate", disegno: "bell", it: "Trovalo", en: "Locate", feature: VACUUM_FEATURES.LOCATE }
]);
var MOWER_ACTIONS = Object.freeze([
  { act: "start", disegno: "play", it: "Avvia", en: "Start", feature: MOWER_FEATURES.START_MOWING },
  { act: "pause", disegno: "pause", it: "Pausa", en: "Pause", feature: MOWER_FEATURES.PAUSE },
  { act: "return", disegno: "home", it: "Alla base", en: "Dock", feature: MOWER_FEATURES.DOCK }
]);
function robotActions(view = {}) {
  const catalogo = robotSpecies(view.entity) === "lawn_mower" ? MOWER_ACTIONS : ROBOT_ACTIONS;
  const features = Number(view.features) || 0;
  if (!features) return catalogo;
  return catalogo.filter((action) => (features & action.feature) !== 0);
}
var SERVIZI = Object.freeze({
  vacuum: Object.freeze({
    start: "start",
    pause: "pause",
    stop: "stop",
    return: "return_to_base",
    spot: "clean_spot",
    locate: "locate"
  }),
  lawn_mower: Object.freeze({
    start: "start_mowing",
    pause: "pause",
    return: "dock"
  })
});
function robotCommand(action, view = {}) {
  const act = clean6(action);
  const species = robotSpecies(view.entity);
  const features = Number(view.features) || 0;
  if (species === "vacuum") {
    if (act === "start" && features && !(features & VACUUM_FEATURES.START))
      return { domain: "vacuum", service: "turn_on", data: { entity_id: view.entity } };
    if (act === "stop" && features && !(features & VACUUM_FEATURES.STOP) && features & VACUUM_FEATURES.TURN_OFF)
      return { domain: "vacuum", service: "turn_off", data: { entity_id: view.entity } };
  }
  const service = SERVIZI[species][act];
  if (!service) return null;
  return { domain: species, service, data: { entity_id: view.entity } };
}
function robotFanCommand(view = {}, speed = "") {
  const fan = clean6(speed);
  if (!fan || robotSpecies(view.entity) === "lawn_mower") return null;
  return {
    domain: "vacuum",
    service: "set_fan_speed",
    data: { entity_id: view.entity, fan_speed: fan }
  };
}

// src/core/signed-energy.js
var DERIVED_DOMAIN = "dm_derived";
var POWER_PAIRS = Object.freeze({
  // La casella di sempre e' il prelievo (il verso positivo del runtime):
  // il derivato e' power - power_export.
  grid: Object.freeze({ opposite: "power_export", oppositeIsRuntimePositive: false }),
  // La casella di sempre sta nel riquadro «carica», il runtime vuole positiva
  // la scarica: il derivato e' power_discharge - power.
  battery: Object.freeze({ opposite: "power_discharge", oppositeIsRuntimePositive: true })
});
function powerPairSource(energy = {}, group = "") {
  const pair = POWER_PAIRS[group];
  if (!pair) return null;
  if (signedSource(energy, group)?.entities?.power) return null;
  const opposite = clean7(energy?.[group]?.[pair.opposite]);
  if (!opposite) return null;
  const principale = clean7(energy?.[group]?.power);
  return {
    group,
    main: isDerivedEntity(principale) ? "" : principale,
    opposite,
    oppositeIsRuntimePositive: pair.oppositeIsRuntimePositive
  };
}
var clean7 = (value) => String(value ?? "").trim();
var SIGNED_GROUPS = Object.freeze({
  grid: Object.freeze({
    positiveDefault: "import",
    directions: Object.freeze(["import", "export"]),
    /* La direzione che il runtime si aspetta col segno positivo. */
    runtimePositive: "import",
    powerField: "power",
    periods: Object.freeze([
      Object.freeze({
        key: "daily",
        positive: "daily_import_energy",
        negative: "daily_export_energy"
      }),
      Object.freeze({
        key: "monthly",
        positive: "monthly_import_energy",
        negative: "monthly_export_energy"
      }),
      Object.freeze({
        key: "annual",
        positive: "annual_import_energy",
        negative: "annual_export_energy"
      })
    ])
  }),
  battery: Object.freeze({
    positiveDefault: "discharge",
    directions: Object.freeze(["discharge", "charge"]),
    runtimePositive: "discharge",
    powerField: "power",
    periods: Object.freeze([
      Object.freeze({
        key: "daily",
        positive: "daily_discharged_energy",
        negative: "daily_charged_energy"
      }),
      Object.freeze({
        key: "monthly",
        positive: "monthly_discharged_energy",
        negative: "monthly_charged_energy"
      }),
      Object.freeze({
        key: "annual",
        positive: "annual_discharged_energy",
        negative: "annual_charged_energy"
      })
    ])
  })
});
var SIGNED_MEASURES = Object.freeze(["power", "daily", "monthly", "annual"]);
var derivedEntityId = (group, field) => `${DERIVED_DOMAIN}.${group}_${field}`;
var isDerivedEntity = (entity) => clean7(entity).startsWith(`${DERIVED_DOMAIN}.`);
function signedSource(energy = {}, group = "") {
  const definition = SIGNED_GROUPS[group];
  if (!definition) return null;
  const declared = energy?.[group]?.signed;
  if (!declared || typeof declared !== "object") return null;
  const entities = {};
  for (const measure of SIGNED_MEASURES) {
    const entity = clean7(declared[measure]);
    if (entity) entities[measure] = entity;
  }
  const dichiarato = definition.directions.includes(clean7(declared.positive));
  if (!Object.keys(entities).length && !dichiarato) return null;
  const positive = dichiarato ? clean7(declared.positive) : definition.positiveDefault;
  return { group, entities, positive, inverted: positive !== definition.runtimePositive };
}
function potenzaDelGruppo(energy, group, source) {
  if (source.entities.power) return source.entities.power;
  if (powerPairSource(energy, group)) return "";
  const potenza = clean7(energy?.[group]?.[SIGNED_GROUPS[group].powerField]);
  return isDerivedEntity(potenza) ? "" : potenza;
}
function applySignedSources(energy = {}) {
  let result = energy;
  const own = (group) => {
    if (result === energy) result = { ...energy };
    if (result[group] === energy?.[group]) result[group] = { ...energy?.[group] || {} };
    else if (!result[group]) result[group] = {};
    return result[group];
  };
  for (const group of Object.keys(SIGNED_GROUPS)) {
    const source = signedSource(energy, group);
    if (!source) continue;
    const definition = SIGNED_GROUPS[group];
    const potenza = potenzaDelGruppo(energy, group, source);
    if (potenza && (source.inverted || source.entities.power)) {
      own(group)[definition.powerField] = source.inverted ? derivedEntityId(group, definition.powerField) : potenza;
    }
    for (const period of definition.periods) {
      if (!source.entities[period.key]) continue;
      const target = own(group);
      target[period.positive] = derivedEntityId(group, period.positive);
      target[period.negative] = derivedEntityId(group, period.negative);
    }
  }
  for (const group of Object.keys(POWER_PAIRS)) {
    if (!powerPairSource(energy, group)) continue;
    own(group)[SIGNED_GROUPS[group].powerField] = derivedEntityId(
      group,
      SIGNED_GROUPS[group].powerField
    );
  }
  return result;
}
var numeric = (value) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
};
function splitSignedReading(value) {
  const parsed = numeric(value);
  if (parsed === null) return { positive: null, negative: null };
  return { positive: Math.max(parsed, 0), negative: Math.max(-parsed, 0) };
}
function readingFrom(states, entity) {
  const source = states?.[entity];
  if (!source) return null;
  const raw = clean7(source.state);
  if (!raw || raw === "unknown" || raw === "unavailable") return { source, value: null };
  return { source, value: numeric(raw) };
}
var POWER_UNIT_FACTORS = Object.freeze({
  W: 1,
  w: 1,
  kW: 1e3,
  KW: 1e3,
  kw: 1e3,
  MW: 1e6,
  mW: 1e-3
});
function wattsFromState(snapshot) {
  if (!snapshot) return null;
  const valore = Number.parseFloat(String(snapshot.state ?? "").replace(",", "."));
  if (!Number.isFinite(valore)) return null;
  const unit = clean7(snapshot.attributes?.unit_of_measurement);
  if (!unit) return valore;
  const factor = POWER_UNIT_FACTORS[unit] ?? POWER_UNIT_FACTORS[unit.toLowerCase()];
  return factor === void 0 ? valore : valore * factor;
}
function watts(reading) {
  if (!reading || reading.value === null || reading.value === void 0) return null;
  const unit = clean7(reading.source?.attributes?.unit_of_measurement);
  if (!unit) return reading.value;
  const factor = POWER_UNIT_FACTORS[unit];
  return factor === void 0 ? null : reading.value * factor;
}
function derivedState(id, source, value, unit) {
  return {
    entity_id: id,
    state: value === null ? "unavailable" : String(value),
    last_changed: source?.last_changed,
    last_updated: source?.last_updated,
    attributes: {
      ...source?.attributes || {},
      friendly_name: id,
      unit_of_measurement: unit ?? source?.attributes?.unit_of_measurement
    }
  };
}
function derivedEnergyStates(energy = {}, states = {}) {
  const result = {};
  for (const group of Object.keys(SIGNED_GROUPS)) {
    const source = signedSource(energy, group);
    if (!source) continue;
    const definition = SIGNED_GROUPS[group];
    const potenza = potenzaDelGruppo(energy, group, source);
    if (potenza && source.inverted) {
      const reading = readingFrom(states, potenza);
      const id = derivedEntityId(group, definition.powerField);
      result[id] = derivedState(
        id,
        reading?.source,
        reading?.value === null || reading?.value === void 0 ? null : -reading.value
      );
    }
    for (const period of definition.periods) {
      const entity = source.entities[period.key];
      if (!entity) continue;
      const reading = readingFrom(states, entity);
      const split = splitSignedReading(reading?.value);
      const forPositive = source.inverted ? split.negative : split.positive;
      const forNegative = source.inverted ? split.positive : split.negative;
      const positiveId = derivedEntityId(group, period.positive);
      const negativeId = derivedEntityId(group, period.negative);
      result[positiveId] = derivedState(positiveId, reading?.source, forPositive);
      result[negativeId] = derivedState(negativeId, reading?.source, forNegative);
    }
  }
  for (const group of Object.keys(POWER_PAIRS)) {
    const pair = powerPairSource(energy, group);
    if (!pair) continue;
    const oppositeReading = readingFrom(states, pair.opposite);
    const mainReading = pair.main ? readingFrom(states, pair.main) : null;
    const mainValue = pair.main ? watts(mainReading) : 0;
    const oppositeValue = watts(oppositeReading);
    const id = derivedEntityId(group, SIGNED_GROUPS[group].powerField);
    const value = mainValue === null || oppositeValue === null ? null : pair.oppositeIsRuntimePositive ? oppositeValue - mainValue : mainValue - oppositeValue;
    result[id] = derivedState(id, oppositeReading?.source || mainReading?.source, value, "W");
  }
  return result;
}
function signedSourceEntities(energy = {}) {
  const ids = /* @__PURE__ */ new Set();
  for (const group of Object.keys(SIGNED_GROUPS)) {
    const source = signedSource(energy, group);
    if (!source) continue;
    for (const entity of Object.values(source.entities)) ids.add(entity);
    const potenza = potenzaDelGruppo(energy, group, source);
    if (potenza && source.inverted) ids.add(potenza);
  }
  for (const group of Object.keys(POWER_PAIRS)) {
    const pair = powerPairSource(energy, group);
    if (!pair) continue;
    if (pair.main) ids.add(pair.main);
    ids.add(pair.opposite);
  }
  return [...ids];
}

// src/core/prese-model.js
var pulito7 = (valore) => String(valore ?? "").trim();
var chiave = (valore) => pulito7(valore).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
var DOMINI_PRESA = Object.freeze(["switch", "input_boolean", "light", "fan"]);
function eEntitaDiPresa(valore) {
  const testo = pulito7(valore).toLowerCase();
  return DOMINI_PRESA.some((dominio) => new RegExp(`^${dominio}\\.[a-z0-9_]+$`).test(testo));
}
function nomeDiRipiego(entity, indice) {
  const coda = pulito7(entity).split(".")[1];
  if (!coda) return `Presa ${indice + 1}`;
  return coda.replaceAll("_", " ").replace(/^\p{Ll}/u, (lettera) => lettera.toUpperCase());
}
function normalizzata(voce, indice) {
  const entity = pulito7(voce?.entity || voce?.entita || voce?.entity_id);
  const name = pulito7(voce?.name || voce?.nome) || nomeDiRipiego(entity, indice);
  const { immagine: grezza, ...resto } = voce || {};
  const immagine = immaginePulita(grezza);
  return {
    ...resto,
    ...immagine ? { immagine } : {},
    id: pulito7(voce?.id) || `presa-${chiave(name) || indice + 1}`,
    name,
    entity,
    icon: pulito7(voce?.icon) || "🔌",
    /* La stanza sta sulla presa, non in una mappa a parte: e' una cosa sola da
     * leggere, e cambiare il nome della stanza non la scollega perche' dentro
     * ci va l'identificativo. */
    room_id: pulito7(voce?.room_id || voce?.roomId || voce?.room),
    /* Quanto sta consumando, se la presa lo sa dire (#465).
     *
     * «Le prese che hanno anche la lettura dei consumi: e' possibile mettere
     * oltre lo switch anche l'entita' del consumo?» Una presa smart pubblica
     * due entita' — l'interruttore e il wattmetro — e sono due entita'
     * distinte, non due letture della stessa: la seconda va indicata, non
     * indovinata. E' facoltativa: chi non ce l'ha non compila niente, e la
     * card resta quella di prima. */
    power: pulito7(voce?.power || voce?.power_entity || voce?.consumo),
    order: Number.isFinite(+voce?.order) ? +voce.order : indice
  };
}
function normalizzaPrese(grezzo) {
  const voci = Array.isArray(grezzo) ? grezzo.filter(Boolean) : [];
  return voci.map((voce, indice) => normalizzata(voce, indice)).sort((sinistra, destra) => sinistra.order - destra.order).map((voce, indice) => ({ ...voce, order: indice }));
}
function preseConfigurate(grezzo) {
  return normalizzaPrese(grezzo).filter((presa2) => eEntitaDiPresa(presa2.entity));
}
function presePerStanza(grezzo, stanze = [], senzaStanza = "") {
  const prese = preseConfigurate(grezzo);
  const elenco = Array.isArray(stanze) ? stanze.filter(Boolean) : [];
  const gruppi = [];
  const posto = /* @__PURE__ */ new Map();
  for (const stanza of elenco) {
    const id = pulito7(stanza?.id);
    const nome = pulito7(stanza?.name);
    if (!id && !nome) continue;
    const gruppo = { room: nome || id, roomId: id, prese: [] };
    gruppi.push(gruppo);
    if (id) posto.set(chiave(id), gruppo);
    if (nome) posto.set(chiave(nome), gruppo);
  }
  const orfane = { room: senzaStanza, roomId: "", prese: [] };
  for (const presa2 of prese) {
    const gruppo = posto.get(chiave(presa2.room_id)) || orfane;
    gruppo.prese.push(presa2);
  }
  if (orfane.prese.length) gruppi.push(orfane);
  return gruppi.filter((gruppo) => gruppo.prese.length);
}

// src/core/room-overview.js
var clean8 = (value) => String(value ?? "").trim();
var lower = (value) => clean8(value).toLowerCase();
function slug(value = "") {
  return String(value).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
var roomKey = (value) => slug(value).replace(/^room-/, "");
var ROOM_ASSIGN_KEY = "cd_stanze_entita";
function roomOrderRank(rooms = []) {
  const posti = /* @__PURE__ */ new Map();
  array(rooms).map((room, index) => ({
    nome: clean8(room?.name),
    posto: Number.isFinite(+room?.order) ? +room.order : index
  })).filter((voce) => voce.nome).sort((sinistra, destra) => sinistra.posto - destra.posto).forEach((voce, posizione) => {
    const chiave2 = roomKey(voce.nome);
    if (!posti.has(chiave2)) posti.set(chiave2, posizione);
  });
  return (nome) => {
    const posto = posti.get(roomKey(clean8(nome)));
    return posto === void 0 ? Number.MAX_SAFE_INTEGER : posto;
  };
}
var ROOM_BLOCKS = Object.freeze([
  { key: "clima", section: "climate" },
  { key: "luci", section: "lights" },
  /* Le prese hanno la stanza addosso come le luci — «la sezione Prese non
   * viene riportata dentro Stanze» — e qui si leggono dall'altro lato. */
  { key: "prese", section: "prese" },
  { key: "coperture", section: "covers" },
  { key: "elettrodomestici", section: "appliances" },
  /* I lettori (#405).
   *
   * «I vari player presenti nelle stanze: attualmente appare un Playing
   *  generico, che se cliccato rimanda alla home della dashboard. Un'idea
   *  potrebbe essere avere la sezione Media Player nelle stanze invece che
   *  classificarli come Altro in questa stanza.»
   *
   * La stanza un lettore ce l'ha addosso: la sua scheda la chiede, come la
   * chiedono le luci e le telecamere. Mancava soltanto la riga qui, e senza
   * quella un lettore poteva arrivare in una stanza solo per assegnazione a
   * mano — cioe' nel mucchio dell'«Altro», dove il tocco non porta da nessuna
   * parte. Era lo stesso difetto che avevano le telecamere, corretto li' e
   * rimasto qui. */
  { key: "media", section: "media" },
  { key: "telecamere", section: "cameras" },
  { key: "carichi", section: "loads" },
  { key: "robot", section: "robots" },
  { key: "irrigazione", section: "irrigation" },
  /* Tutto il resto della casa.
   *
   * Le sezioni qui sopra la stanza ce l'hanno addosso perche' la loro scheda
   * la chiede. Ce ne sono altre che non la chiedono e non e' detto che
   * debbano: un sensore di allagamento, una sonda di temperatura, la finestra
   * di un avviso, la pompa della piscina. Senza di loro la pagina di una
   * stanza racconta meta' della stanza.
   *
   * Per quelle c'e' una assegnazione a mano, entita' per entita', che si fa
   * dalla riga in cui l'entita' e' gia' scritta — in qualunque scheda si
   * trovi. Sta in fondo perche' e' quello che avanza dopo aver guardato le
   * cose che una stanza ce l'hanno per mestiere. */
  { key: "altro", section: "assigned" }
]);
function roomRefOf(item = {}) {
  return clean8(item.room_id || item.roomId || item.room || "");
}
function entityOf(item = {}) {
  return clean8(
    item?.entity || item?.entities?.[0] || item?.contact || item?.contact_entity || item?.power || item?.power_entity || ""
  );
}
function nomiRipetuti(rooms = []) {
  const quante = /* @__PURE__ */ new Map();
  for (const room of Array.isArray(rooms) ? rooms : []) {
    const sue = new Set([lower(room?.name), roomKey(room?.name)].filter(Boolean));
    for (const chiave2 of sue) quante.set(chiave2, (quante.get(chiave2) || 0) + 1);
  }
  return new Set([...quante.entries()].filter(([, volte]) => volte > 1).map(([chiave2]) => chiave2));
}
function belongsToRoom(item, room, ripetuti = null) {
  const riferimento = roomRefOf(item);
  if (!riferimento) return false;
  const chiave2 = roomKey(riferimento);
  if (riferimento === clean8(room?.id)) return true;
  if (Boolean(chiave2) && chiave2 === roomKey(room?.id)) return true;
  if (ripetuti?.has(lower(riferimento)) || chiave2 && ripetuti?.has(chiave2)) return false;
  return lower(riferimento) === lower(room?.name) || Boolean(chiave2) && chiave2 === roomKey(room?.name);
}
function stanzaDalRiferimento(riferimento, rooms = [], ripetuti = null) {
  const stanze = Array.isArray(rooms) ? rooms.filter(Boolean) : [];
  const cercato = clean8(riferimento);
  if (!cercato || !stanze.length) return null;
  const chiave2 = roomKey(cercato);
  const perId = stanze.find(
    (room) => cercato === clean8(room?.id) || Boolean(chiave2) && chiave2 === roomKey(room?.id)
  );
  if (perId) return perId;
  const divisi = ripetuti || nomiRipetuti(stanze);
  if (divisi.has(lower(cercato)) || chiave2 && divisi.has(chiave2)) return null;
  return stanze.find(
    (room) => lower(cercato) === lower(room?.name) || Boolean(chiave2) && chiave2 === roomKey(room?.name)
  ) || null;
}
var array = (value) => Array.isArray(value) ? value.filter(Boolean) : [];
var PRIMARY_TEMPERATURE_ID = "primary";
function normalizeTemperatureEntry(entry = {}, index = 0) {
  return {
    id: clean8(entry.id) || `temperature-extra-${index + 1}`,
    name: clean8(entry.name || entry.label),
    temp: clean8(entry.temp || entry.temperature_entity || entry.entity),
    hum: clean8(entry.hum || entry.humidity_entity)
  };
}
function humidityEntry(entry = {}) {
  const scelta = clean8(entry?.hum || entry?.humidity_entity);
  if (scelta) return scelta;
  const temp = clean8(entry?.temp || entry?.temperature_entity || entry?.entity);
  const gemella = temp.replace("_temperature", "_humidity");
  return gemella !== temp ? gemella : "";
}
function stanzaAllAperto(room = {}) {
  return room?.outdoor === true || room?.outdoor === "true";
}
function primaLeStanzeDiCasa(voci = [], stanzaDi = (voce) => voce) {
  const elenco = Array.isArray(voci) ? voci : [];
  return [
    ...elenco.filter((voce) => !stanzaAllAperto(stanzaDi(voce))),
    ...elenco.filter((voce) => stanzaAllAperto(stanzaDi(voce)))
  ];
}
function temperatureEntries(room = {}) {
  const entries = [];
  const primaryTemp = clean8(room.temp);
  const primaryHum = clean8(room.hum);
  if (primaryTemp || primaryHum) {
    entries.push({
      id: PRIMARY_TEMPERATURE_ID,
      name: clean8(room.temp_name),
      temp: primaryTemp,
      hum: primaryHum
    });
  }
  const extras = Array.isArray(room?.metadata?.temperature_entries) ? room.metadata.temperature_entries : [];
  extras.map(normalizeTemperatureEntry).filter((entry) => entry.temp || entry.hum).forEach((entry) => entries.push(entry));
  return entries;
}
function lightItems(lights, assignments = {}) {
  const stanzaDi = (entity, item) => clean8(item?.room_id || item?.roomId || item?.room) || clean8(assignments?.[entity]);
  if (Array.isArray(lights))
    return lights.map((light) => {
      const entity = clean8(light.entity || light.entities?.[0] || light.id);
      return { ...light, entity, room: stanzaDi(entity, light) };
    });
  return Object.entries(lights || {}).map(([entity, name]) => ({
    id: entity,
    entity: clean8(entity),
    name: clean8(name),
    room: stanzaDi(clean8(entity))
  }));
}
function loadItems(loads) {
  return array(loads).map((load) => ({
    ...load,
    room_id: clean8(load?.room_id || load?.roomId || load?.room || load?.metadata?.flow_room)
  }));
}
var irrigationZones = (irrigation) => array(irrigation?.zones ?? irrigation);
function roomOverviewModel(input = {}) {
  const stanze = array(input.rooms).map((room, index) => ({
    id: clean8(room.id) || `room-${roomKey(room.name) || index + 1}`,
    name: clean8(room.name) || `Stanza ${index + 1}`,
    icon: clean8(room.icon),
    floor: clean8(room.floor),
    temp: clean8(room.temp),
    hum: clean8(room.hum),
    /* Le sonde in piu' viaggiano con la stanza.
     *
     * Una stanza puo' avere piu' di una coppia di sensori — il comodino, il
     * termostato a muro, la sonda della veranda — e le associazioni oltre la
     * prima stanno in `metadata.temperature_entries`. Questa proiezione le
     * lasciava fuori, cosi' chi disegna la pagina Stanze poteva vedere solo
     * la prima coppia per quante ne fossero configurate: la pagina non aveva
     * modo di sapere che le altre esistevano. Il nome della prima sta in
     * `temp_name`, e senza di lui tre righe uguali non si distinguono. */
    temp_name: clean8(room.temp_name),
    metadata: {
      temperature_entries: array(room?.metadata?.temperature_entries)
    },
    rgb: clean8(room.rgb),
    order: Number.isFinite(+room.order) ? +room.order : index
  })).filter((room) => room.name).sort((a, b) => a.order - b.order);
  const sorgenti = {
    climate: array(input.climate),
    lights: lightItems(input.lights, input.lightRooms),
    prese: array(input.prese),
    covers: array(input.covers),
    appliances: array(input.appliances),
    media: array(input.media),
    cameras: array(input.cameras),
    loads: loadItems(input.loads),
    robots: array(input.robots),
    irrigation: irrigationZones(input.irrigation),
    assigned: array(input.assigned)
  };
  const ripetuti = nomiRipetuti(stanze);
  const assegnate = /* @__PURE__ */ new Set();
  const entitaGiaViste = /* @__PURE__ */ new Set();
  const nuova = (item) => {
    if (assegnate.has(item)) return false;
    const entita = entityOf(item);
    if (entita && entitaGiaViste.has(entita)) return false;
    return true;
  };
  const segna = (item) => {
    assegnate.add(item);
    const entita = entityOf(item);
    if (entita) entitaGiaViste.add(entita);
  };
  const pagine = stanze.map((room) => {
    const blocchi = ROOM_BLOCKS.map((blocco) => {
      const voci = sorgenti[blocco.section].filter((item) => {
        if (!nuova(item)) return false;
        if (!belongsToRoom(item, room, ripetuti)) return false;
        segna(item);
        return true;
      });
      return { ...blocco, voci };
    });
    return {
      ...room,
      senzaStanza: false,
      blocchi,
      /* Il conteggio sulla pillola: quante cose ci sono, non quanti blocchi.
       * I sensori della stanza — temperatura e umidita' — non si contano: sono
       * la stanza, non una cosa dentro la stanza. */
      count: blocchi.reduce((totale, blocco) => totale + blocco.voci.length, 0)
    };
  });
  const orfane = ROOM_BLOCKS.map((blocco) => ({
    ...blocco,
    voci: sorgenti[blocco.section].filter((item) => {
      if (!nuova(item)) return false;
      segna(item);
      return true;
    })
  }));
  const quanteOrfane = orfane.reduce((totale, blocco) => totale + blocco.voci.length, 0);
  if (quanteOrfane)
    pagine.push({
      id: "dm-senza-stanza",
      name: "",
      icon: "📦",
      floor: "",
      temp: "",
      hum: "",
      temp_name: "",
      metadata: { temperature_entries: [] },
      rgb: "",
      order: pagine.length,
      senzaStanza: true,
      blocchi: orfane,
      count: quanteOrfane
    });
  return pagine;
}
function pickRoomPage(pagine = [], scelta = "") {
  const chiave2 = clean8(scelta);
  return pagine.find((pagina) => pagina.id === chiave2) || pagine[0] || null;
}
function roomSceneEntities(pagina = null) {
  const luci = pagina?.blocchi?.find((blocco) => blocco.key === "luci")?.voci || [];
  return luci.map((luce) => clean8(luce.entity || luce.id)).filter((entity) => /^(light|switch)\./i.test(entity));
}
function roomSceneSummary(pagina = null, states = {}) {
  const entita = roomSceneEntities(pagina);
  const accese = entita.filter((entity) => lower(states?.[entity]?.state) === "on").length;
  return { totale: entita.length, accese };
}

// src/core/migrations.js
var SECTION_KEYS = Object.freeze({
  rooms: "cd_stanze",
  cameras: "cd_cameras",
  appliances: "cd_appliances",
  loads: "cd_loads",
  lights: "cd_luci",
  climate: "cd_clima_units",
  ev: "cd_ev_cars",
  covers: "cd_tapparelle",
  pool: "cd_piscina",
  irrigation: "cd_irrigazione",
  robots: "cd_robot",
  sockets: "cd_prese",
  energy: "cd_energy_model",
  energyLoads: "cd_energy_loads",
  entityOverrides: "cd_entity_overrides"
});
function slug2(value = "") {
  return String(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
var senzaImmagine2 = ({ immagine: _grezza, ...resto } = {}) => resto;
function migrateRooms(input = []) {
  const used = /* @__PURE__ */ new Set();
  return (Array.isArray(input) ? input : []).filter(Boolean).map((room, index) => {
    const seed = [room.floor, room.name].filter(Boolean).map(slug2).filter(Boolean).join("-") || `room-${index + 1}`;
    const base = String(room.id || room.room_id || `room-${seed}`);
    let id = base;
    let collision = 2;
    while (used.has(id)) id = `${base}-${collision++}`;
    used.add(id);
    const tempName = String(room.temp_name || room.temperature_name || "");
    const humName = String(room.hum_name || room.humidity_name || "");
    return conservaIlConfigurato(
      {
        id,
        name: String(room.name || `Room ${index + 1}`),
        icon: room.icon || "",
        floor: room.floor || "",
        // Temperature sensors historically lived on cd_stanze. Keep these
        // fields in the canonical room projection: dropping them here makes
        // DashboardStore.persist() destructively rewrite cd_stanze.
        temp: String(room.temp || room.temperature_entity || ""),
        hum: String(room.hum || room.humidity_entity || ""),
        ...tempName ? { temp_name: tempName } : {},
        ...humName ? { hum_name: humName } : {},
        rgb: room.rgb || "",
        order: Number.isFinite(+room.order) ? +room.order : index,
        metadata: { ...room.metadata || {} },
        /* All'aperto (#251) e' un si' o un no. Chi non l'ha mai scelto non se
         * lo trova scritto addosso: la chiave c'e' solo se c'era. */
        ...room.outdoor !== void 0 ? { outdoor: stanzaAllAperto(room) } : {},
        /* L'immagine della stanza («Riquadri con l'immagine»): solo pulita. */
        ...immaginePulita(room.immagine) ? { immagine: immaginePulita(room.immagine) } : {},
        /* L'interruttore «Immagine» della stanza: un si' o un no, e solo se
         * qualcuno l'ha toccato — non scritto vuol dire «come prima». */
        ...typeof room.mostraImmagine === "boolean" ? { mostraImmagine: room.mostraImmagine } : {}
      },
      (({ mostraImmagine: _interruttore, ...resto }) => resto)(senzaImmagine2(room)),
      "rooms"
    );
  });
}
function migrateDevices(section, input, rooms) {
  return (Array.isArray(input) ? input : []).filter(Boolean).map((item, index) => normalizeDevice(item, section, { rooms, index }));
}
var migrateCameras = (input, rooms) => migrateDevices("cameras", input, rooms);
var migrateAppliances = (input, rooms) => migrateDevices("appliances", input, rooms);
var migrateLoads = (input, rooms) => migrateDevices("loads", input, rooms);
var migrateClimate = (input, rooms) => migrateDevices("climate", input, rooms);
var migrateCovers = (input, rooms) => migrateDevices("covers", input, rooms);
function migrateLights(input = {}, rooms = []) {
  const values = Array.isArray(input) ? input : Object.entries(input || {}).map(([entity, name]) => ({ entity, name }));
  return migrateDevices("lights", values, rooms);
}
function migrateEv(input = [], rooms = []) {
  return migrateDevices("ev", Array.isArray(input) ? input : input ? [input] : [], rooms);
}
function migrateRobots(input = []) {
  return normalizeRobots(input);
}
function migrateSockets(input = []) {
  return normalizzaPrese(input);
}
function migratePool(input = {}) {
  return input && !Array.isArray(input) ? cloneValue(input) : {};
}
function migrateIrrigation(input = {}) {
  return input && !Array.isArray(input) ? cloneValue(input) : {};
}
function migrateEnergy(input = {}) {
  const value = input && !Array.isArray(input) ? input : {};
  const uscita = {
    house: { ...value.house || {} },
    grid: { ...value.grid || {} },
    solar: { ...value.solar || {} },
    battery: { ...value.battery || {} },
    metadata: { ...value.metadata || {} }
  };
  if (value.cooling && typeof value.cooling === "object" && !Array.isArray(value.cooling))
    uscita.cooling = { ...value.cooling };
  const id = String(value.id ?? "").trim();
  if (id) uscita.id = id;
  const name = String(value.name ?? "").trim();
  if (name) uscita.name = name;
  if (Array.isArray(value.plants) && value.plants.length)
    uscita.plants = value.plants.map(
      (impianto) => impianto && typeof impianto === "object" && !Array.isArray(impianto) ? { ...impianto } : {}
    );
  const importRateEntity = String(value.rates?.import_entity ?? "").trim();
  if (importRateEntity) uscita.rates = { import_entity: importRateEntity };
  return uscita;
}
function normalizeEnergyLoads(input = []) {
  const used = /* @__PURE__ */ new Set();
  return (Array.isArray(input) ? input : []).filter(Boolean).slice(0, 8).map((item, index) => {
    const seed = slug2(item.id || item.name) || `load-${index + 1}`;
    const base = String(item.id || `energy-load-${seed}`);
    let id = base;
    let collision = 2;
    while (used.has(id)) id = `${base}-${collision++}`;
    used.add(id);
    return conservaIlConfigurato(
      {
        id,
        name: String(item.name || `Carico ${index + 1}`),
        icon: String(item.icon || "mdi:flash"),
        power_entity: String(item.power_entity || ""),
        energy_entity: String(item.energy_entity || ""),
        color: String(item.color || "#0ea5e9"),
        order: Number.isFinite(+item.order) ? +item.order : index
      },
      item,
      "energyLoads"
    );
  }).sort((left, right) => left.order - right.order);
}
function migrateEntityOverrides(input = {}) {
  return input && !Array.isArray(input) ? cloneValue(input) : {};
}
function normalizeSection(section, input, context = {}) {
  const rooms = context.rooms || [];
  const migrations = {
    rooms: migrateRooms,
    cameras: migrateCameras,
    appliances: migrateAppliances,
    loads: migrateLoads,
    lights: migrateLights,
    climate: migrateClimate,
    ev: migrateEv,
    covers: migrateCovers,
    pool: migratePool,
    irrigation: migrateIrrigation,
    robots: migrateRobots,
    sockets: migrateSockets,
    energy: migrateEnergy,
    energyLoads: normalizeEnergyLoads,
    entityOverrides: migrateEntityOverrides
  };
  return migrations[section]?.(input, rooms) ?? cloneValue(input);
}
function canonicalize(input = {}, version) {
  const source = input.sections || input;
  const rooms = migrateRooms(source.rooms || []);
  const sections = { rooms };
  for (const section of Object.keys(SECTION_KEYS).filter((key) => key !== "rooms"))
    sections[section] = normalizeSection(section, source[section], { rooms });
  return {
    state: {
      schema_version: version,
      sections,
      visibility: { ...input.visibility || input.sections_visibility || {} }
    },
    changes: [`schema ${input.schema_version || 0} → ${version}`]
  };
}
var migrateV0ToV1 = (input) => canonicalize(input, 1).state;
var migrateV1ToV2 = (input) => canonicalize(input, 2).state;
var migrateV2ToV3 = (input) => canonicalize(input, 3).state;
var fingerprint = (item) => String(
  item.monthly_energy_entity || item.total_energy_entity || item.power_entity || item.entity || ""
).trim();
function migrateV3ToV4(input, legacy = {}) {
  const next = canonicalize(input, 4).state;
  const sections = next.sections;
  const overrides = { ...sections.entityOverrides || {}, ...legacy.entityOverrides || {} };
  sections.entityOverrides = overrides;
  for (const [path, slot] of Object.entries(ENERGY_SLOT_MAP)) {
    const [group, key] = path.split(".");
    if (!sections.energy[group]?.[key] && overrides[slot])
      sections.energy[group][key] = overrides[slot];
  }
  const washer = Object.entries(overrides).filter(
    ([key, value]) => key.startsWith("dm.lavatrice_") && value
  );
  const existingWasher = sections.appliances.find((item) => item.device_type === "lavatrice");
  if (existingWasher) {
    existingWasher.visual_type ||= "asset";
    existingWasher.visual_key ||= "lavatrice";
    if (!existingWasher.image && legacy.washerImage) existingWasher.image = legacy.washerImage;
  } else if (washer.length) {
    const get = (suffix) => washer.find(([key]) => key.includes(suffix))?.[1] || "";
    sections.appliances.push(
      normalizeDevice(
        {
          id: "appliance-lavatrice",
          name: "Lavatrice",
          device_type: "lavatrice",
          visual_type: "asset",
          visual_key: "lavatrice",
          image: legacy.washerImage || "",
          entities: washer.map(([, entity]) => entity),
          state_entity: get("fase_corrente"),
          power_entity: get("potenza_presa"),
          history_entity: get("tempo_rimanente"),
          control_entity: get("presa_avvio") || get("avvio_ciclo"),
          metadata: { migrated_from: "entity-overrides-v3" },
          order: sections.appliances.length
        },
        "appliances",
        { rooms: sections.rooms, index: sections.appliances.length }
      )
    );
  }
  const seen = new Set(sections.loads.map(fingerprint).filter(Boolean));
  const add = (raw, category) => {
    const item = normalizeDevice(
      {
        ...raw,
        category,
        id: raw.id,
        power_entity: raw.power_entity || raw.pwr || raw.pwrLive || "",
        monthly_energy_entity: raw.monthly_energy_entity || raw.entity || "",
        history_entity: raw.history_entity || raw.entity || "",
        state_entity: raw.state_entity || raw.bin || "",
        icon: /^mdi:/i.test(String(raw.icon || "")) ? raw.icon : "",
        report_icon: !/^mdi:/i.test(String(raw.icon || "")) ? raw.icon || "" : "",
        emoji_icon: !/^mdi:/i.test(String(raw.icon || "")) ? raw.icon || "" : "",
        image: raw.image || "",
        room_id: raw.room_id || "",
        room: raw.room || "",
        show_in_report: raw.show_in_report !== false,
        show_in_dashboard: category !== "manual-report" && raw.show_in_dashboard !== false
      },
      "loads",
      { rooms: sections.rooms, index: sections.loads.length }
    );
    const key = fingerprint(item);
    if (key && seen.has(key)) return;
    if (key) seen.add(key);
    sections.loads.push(item);
  };
  Object.entries(legacy.subloads || {}).forEach(
    ([category, items]) => (items || []).forEach((item) => add(item, category))
  );
  (legacy.reportDevices || []).forEach((item) => add(item, "manual-report"));
  return next;
}
function preserveEnergySemantics(energy) {
  if (!energy) return false;
  const previous = Number(energy.metadata?.semantics_version) || 0;
  let changed = false;
  if (previous < 3) {
    for (const group of ["house", "solar"]) {
      const model = energy[group] ||= {};
      const total = String(model.total_energy || "").trim();
      const annual = String(model.annual_energy || "").trim();
      if (total && !annual) {
        model.annual_energy = total;
        changed = true;
      }
      if (annual && !total) {
        model.total_energy = annual;
        changed = true;
      }
    }
  }
  if (previous !== 4) changed = true;
  energy.metadata = { ...energy.metadata || {}, semantics_version: 4 };
  return changed;
}
var LEGACY_FLOW_LOADS = Object.freeze([
  [
    "boiler",
    "Boiler",
    "mdi:water-boiler",
    "#ea580c",
    "dm.boiler_potenza_resistenza_boiler",
    "dm.energy_boiler_oggi"
  ],
  [
    "wb",
    "Wallbox",
    "mdi:car-electric",
    "#06b6d4",
    "dm.ev_potenza_wallbox",
    "dm.ev_energia_wallbox_oggi"
  ],
  [
    "clima",
    "Clima",
    "mdi:snowflake",
    "#0ea5e9",
    "dm.energy_potenza_condizionatori",
    "dm.energy_condizionatori_oggi"
  ],
  [
    "lav",
    "Lavanderia",
    "mdi:washing-machine",
    "#7c3aed",
    "dm.energy_potenza_lavanderia",
    "dm.energy_lavanderia_oggi"
  ],
  ["cuc", "Cucina", "mdi:stove", "#e11d48", "dm.energy_potenza_cucina", "dm.energy_cucina_oggi"]
]);
function migrateLegacyEnergyLoads(energyLoads = [], overrides = {}, energy = {}) {
  if (Array.isArray(energyLoads) && energyLoads.length) return normalizeEnergyLoads(energyLoads);
  if (energy?.metadata?.energy_loads_migrated) return [];
  return normalizeEnergyLoads(
    LEGACY_FLOW_LOADS.flatMap(([id, name, icon, color, powerSlot, energySlot]) => {
      const power_entity = String(overrides[powerSlot] || "").trim();
      const energy_entity = String(overrides[energySlot] || "").trim();
      return power_entity || energy_entity ? [{ id: `energy-load-${id}`, name, icon, color, power_entity, energy_entity }] : [];
    })
  );
}
function applicaIlVersoDellaBatteria(energy, stored) {
  if (!energy || energy.metadata?.battery_direction_migrated) return false;
  let cambiato = false;
  if (versoGirato(stored)) {
    const battery = { ...energy.battery || {} };
    const signed = { ...battery.signed || {} };
    if (!SIGNED_GROUPS.battery.directions.includes(String(signed.positive || "").trim())) {
      signed.positive = "charge";
      battery.signed = signed;
      energy.battery = battery;
      cambiato = true;
    }
  }
  energy.metadata = { ...energy.metadata || {}, battery_direction_migrated: true };
  return cambiato;
}
function migrateState(input = {}, legacy = {}) {
  let state3 = cloneValue(input);
  const changes = [];
  let version = +state3.schema_version || 0;
  const steps = [migrateV0ToV1, migrateV1ToV2, migrateV2ToV3];
  while (version < 3) {
    state3 = steps[version](state3);
    changes.push(`schema ${version} → ${version + 1}`);
    version++;
  }
  if (version === 3) {
    state3 = migrateV3ToV4(state3, legacy);
    changes.push("schema 3 → 4");
  }
  if (+state3.schema_version >= 4 && preserveEnergySemantics(state3.sections?.energy))
    changes.push("energy annual/lifetime semantics migrated");
  if (+state3.schema_version >= 4) {
    const energy = state3.sections.energy ||= migrateEnergy();
    const loads = migrateLegacyEnergyLoads(
      state3.sections.energyLoads,
      { ...state3.sections.entityOverrides || {}, ...legacy.entityOverrides || {} },
      energy
    );
    if (!energy.metadata?.energy_loads_migrated) {
      state3.sections.energyLoads = loads;
      energy.metadata = { ...energy.metadata || {}, energy_loads_migrated: true };
      changes.push(`legacy energy flow loads migrated (${loads.length})`);
    } else state3.sections.energyLoads = normalizeEnergyLoads(state3.sections.energyLoads);
    if (!energy.metadata?.cooling_migrated) {
      const overrides = {
        ...state3.sections.entityOverrides || {},
        ...legacy.entityOverrides || {}
      };
      const semina = {};
      for (const [path, slot] of Object.entries(COOLING_SLOT_MAP)) {
        const campo = path.split(".")[1];
        const entita = String(overrides[slot] || "").trim();
        if (entita && !String(energy.cooling?.[campo] || "").trim()) semina[campo] = entita;
      }
      if (Object.keys(semina).length) {
        energy.cooling = { ...energy.cooling || {}, ...semina };
        changes.push(`legacy cooling entities migrated (${Object.keys(semina).length})`);
      }
      energy.metadata = { ...energy.metadata || {}, cooling_migrated: true };
    }
    if (applicaIlVersoDellaBatteria(energy, legacy.batteryDirection))
      changes.push("battery direction migrated from cd_batteria_verso");
  }
  return { state: state3, changes };
}
function versoGirato(stored) {
  if (stored === true || stored === "true" || stored === 1) return true;
  if (stored && typeof stored === "object" && !Array.isArray(stored))
    return versoGirato(stored.girata);
  return false;
}
function readLegacyState(storage) {
  const parse = (key, fallback) => {
    try {
      return JSON.parse(storage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const sections = {};
  for (const [section, key] of Object.entries(SECTION_KEYS))
    sections[section] = parse(
      key,
      ["pool", "irrigation", "energy", "entityOverrides"].includes(section) ? {} : section === "lights" ? {} : []
    );
  const overrides = parse("cd_entity_overrides", {});
  const washerEntities = Object.entries(overrides).filter(
    ([key, value]) => key.startsWith("dm.lavatrice_") && value
  );
  if (washerEntities.length && !sections.appliances.some((item) => item?.device_type === "lavatrice")) {
    const get = (suffix) => washerEntities.find(([key]) => key.includes(suffix))?.[1] || "";
    sections.appliances.push({
      id: "appliance-lavatrice",
      name: "Lavatrice",
      // Keep the project's original built-in washer artwork identifier.
      icon: "lavatrice",
      device_type: "lavatrice",
      entities: washerEntities.map(([, entity]) => entity),
      state_entity: get("fase_corrente"),
      power_entity: get("potenza_presa"),
      history_entity: get("tempo_rimanente"),
      control_entity: get("presa_avvio") || get("avvio_ciclo"),
      order: sections.appliances.length,
      metadata: { migrated_from: "lavatrice" }
    });
  }
  if (!sections.loads.length) {
    const extras = parse("cd_subloads_extra", {});
    const reports = parse("cd_report_devices", []);
    const seen = /* @__PURE__ */ new Set();
    const add = (item) => {
      const fingerprint2 = String(item.monthly_energy_entity || item.power_entity || "").trim();
      if (fingerprint2 && seen.has(fingerprint2)) return;
      if (fingerprint2) seen.add(fingerprint2);
      sections.loads.push(item);
    };
    Object.entries(extras || {}).forEach(
      ([category, items]) => (items || []).forEach(
        (item, index) => add({
          id: item.id || `load-${slug2(category) || "secondary"}-${index + 1}`,
          name: item.name || "",
          icon: item.icon || "",
          category,
          room_id: item.room_id || "",
          room: item.room || "",
          power_entity: item.power_entity || item.pwr || item.pwrLive || "",
          state_entity: item.state_entity || item.bin || "",
          show_in_report: item.show_in_report !== false,
          show_in_dashboard: item.show_in_dashboard !== false,
          order: sections.loads.length
        })
      )
    );
    reports.forEach(
      (item, index) => add({
        id: item.id || `load-report-${index + 1}`,
        name: item.name || "",
        icon: item.icon || "",
        category: "manual-report",
        monthly_energy_entity: item.monthly_energy_entity || item.entity || "",
        history_entity: item.history_entity || item.entity || "",
        show_in_report: true,
        show_in_dashboard: false,
        order: sections.loads.length
      })
    );
  }
  return { schema_version: 0, sections, visibility: parse("cd_sections", {}) };
}

// src/core/il-fotovoltaico-di-questa-casa.js
var oggetto = (valore) => valore && typeof valore === "object" && !Array.isArray(valore) ? valore : {};
var scritto = (valore) => String(valore ?? "").trim().length > 0;
var SENZA_FOTOVOLTAICO = "senza_fotovoltaico";
var spentoAMano = (impianto) => oggetto(oggetto(impianto).metadata)[SENZA_FOTOVOLTAICO] === true;
var gruppoScritto = (impianto, gruppo) => Object.values(oggetto(oggetto(impianto)[gruppo])).some(scritto);
function cEIlFotovoltaico(impianto) {
  if (spentoAMano(impianto)) return false;
  return gruppoScritto(impianto, "solar");
}
var cEIlPrelievoDaRete = (impianto) => Object.entries(oggetto(oggetto(impianto).grid)).some(
  ([chiave2, valore]) => chiave2.includes("import") && scritto(valore)
);
function siPuoDireLAutosufficienza(impianto) {
  return cEIlFotovoltaico(impianto) && gruppoScritto(impianto, "house") && cEIlPrelievoDaRete(impianto);
}
function conIlFotovoltaico(impianto, acceso2) {
  const base = oggetto(impianto);
  const metadata = { ...oggetto(base.metadata) };
  if (acceso2) delete metadata[SENZA_FOTOVOLTAICO];
  else metadata[SENZA_FOTOVOLTAICO] = true;
  return { ...base, metadata };
}

export {
  umano,
  nomeAccantoAlDispositivo,
  partiDelComando,
  genereDelComando,
  elencoComandi,
  comandiDelDispositivo,
  comandoDelDispositivo,
  siPuoAbilitare,
  siPuoScegliere,
  comandoCheAbilita,
  comandiVicini,
  inMinuti,
  quandoCambiaIlDaQuando,
  prossimoCambioDelDaQuando,
  quantoTempoInParole,
  VERDETTI,
  parolaDelVerdetto,
  tonoPiuSerio,
  verdettoDellaTessera,
  daQuanto,
  fraQuanto,
  numero,
  fraseDellaTessera,
  bricioleDellaSezione,
  eUnaLettura,
  elencoLetture,
  lettureDelDispositivo,
  lettureVicine,
  TELECOMANDI,
  telecomandoGemello,
  entitaDaRiconoscere,
  tastiDelTelecomando,
  comandoDelTelecomando,
  esitoDelTelecomando,
  telecomandiInCasa,
  CHIAVE_MEDIA,
  SA,
  modoDelLettore,
  normalizzaLettore,
  lettoriConfigurati,
  letturaDelLettore,
  bindLettoreToDevice,
  lettureDeiLettori,
  compagniDelGruppo,
  servizioDelGruppo,
  posizioneOra,
  orologio,
  ilTastoCentrale,
  volumeDopoIlPasso,
  comandoDelLettore,
  runSteps,
  stepReporter,
  COOLING_SLOT_MAP,
  ENERGY_SLOT_MAP,
  adoptEnergySlots,
  projectEnergySlots,
  reportEntityForDevice,
  reportIconForDevice,
  canonicalReportDevices,
  robotSpecies,
  SPECIES_LABELS,
  robotStateLabel,
  elencoMappe,
  ESITI_ELENCO,
  tettoDellElenco,
  conLaVoce,
  mappeSuggerite,
  bindRobotToDevice,
  normalizeRobots,
  drawableRobots,
  robotView,
  robotActions,
  robotCommand,
  robotFanCommand,
  POWER_PAIRS,
  powerPairSource,
  SIGNED_GROUPS,
  SIGNED_MEASURES,
  isDerivedEntity,
  signedSource,
  applySignedSources,
  wattsFromState,
  derivedEnergyStates,
  signedSourceEntities,
  eEntitaDiPresa,
  normalizzaPrese,
  presePerStanza,
  roomKey,
  ROOM_ASSIGN_KEY,
  roomOrderRank,
  nomiRipetuti,
  stanzaDalRiferimento,
  normalizeTemperatureEntry,
  humidityEntry,
  stanzaAllAperto,
  primaLeStanzeDiCasa,
  temperatureEntries,
  roomOverviewModel,
  pickRoomPage,
  roomSceneEntities,
  roomSceneSummary,
  SECTION_KEYS,
  normalizeSection,
  applicaIlVersoDellaBatteria,
  migrateState,
  readLegacyState,
  siSveglia,
  strategieDellaTelecamera,
  stradaScelta,
  daProvare,
  diagnosi,
  capacitaDellaTelecamera,
  capacitaChieste,
  chiediLeCapacita,
  chiediLeCapacitaDiTutte,
  vaDiretta,
  laDirettaDelPopupNonSiVede,
  chiediLeDirette,
  direttaInArrivo,
  statoDelGo2rtcDiretto,
  installTelecameraCapacita,
  puoParlare,
  PERCHE_NON_PARLA,
  percheNonParla,
  videoInPausa,
  avviaWebRtcNativo,
  apriLaVoce,
  sorvegliaIVideo,
  provaIlVideo,
  fermaIVideo,
  fermaIVideoFuoriVista,
  NON_SI_COLLEGA,
  fermaIlNegoziatoDelPopup,
  installTelecameraWebRtc,
  isStructurallyHostedDashboard,
  isHostedDashboard,
  sanitizeHostedCredentials,
  waitForHostedBridge,
  installHostedBridgeGuard,
  spentoAMano,
  cEIlFotovoltaico,
  siPuoDireLAutosufficienza,
  conIlFotovoltaico,
  BUILD_INFO
};
