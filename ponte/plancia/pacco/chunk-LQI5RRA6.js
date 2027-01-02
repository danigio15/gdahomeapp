import {
  comandoCheAbilita,
  comandoDelDispositivo,
  conIlFotovoltaico,
  normalizeSection,
  roomOrderRank,
  runSteps,
  stepReporter
} from "./chunk-JJFUBTAC.js";
import {
  righeDichiarate
} from "./chunk-MTAVBKSZ.js";
import {
  PRIMO_IMPIANTO,
  allStates,
  apertaSecondoVerso,
  chiaviDaProvare,
  clean,
  contactEntity,
  disegnoDelCatalogo,
  doc,
  esc,
  getLocale,
  inferriataEntity,
  installStyle,
  jsArg,
  onEditorRedraw,
  pick,
  pickPlant,
  plantList,
  prossimoIdentificativo,
  readJson,
  reloadDashboard,
  root,
  section,
  segnaSoloLettura,
  segnoPiuAlto,
  senzaCadere,
  siComanda,
  storedPlants,
  t,
  writeJsonIfChanged
} from "./chunk-TQI7YEY7.js";
import {
  conLaBaseDellaPlancia,
  disegnoDaRiquadro,
  immaginePulita,
  srcDaMostrare
} from "./chunk-YQJBIIR6.js";

// src/core/appliance-artwork.js
function canonicalArtworkType(value) {
  const token = String(value || "").toLowerCase();
  if (/microonde|microwave/.test(token)) return "microwave";
  if (/forno|oven|stove/.test(token)) return "oven";
  if (/frigo|fridge|refriger|frigorifero|freezer|congelatore/.test(token)) return "fridge";
  if (/accumulo|puffer|storage[_ -]?(?:boiler|tank)/.test(token)) return "storage-boiler";
  if (/friggitrice|air[_ -]?fryer|airfryer/.test(token)) return "air-fryer";
  if (/scaldabagno|boiler|water[_ -]?heater/.test(token)) return "boiler";
  if (/lavastoviglie|dishwasher/.test(token)) return "dishwasher";
  if (/lavatrice|washing[_ -]?machine|washer/.test(token)) return "washer";
  if (/asciugatrice|tumble[_ -]?dryer|dryer/.test(token)) return "dryer";
  if (/piano[_ -]?cottura|cooktop|hob/.test(token)) return "cooktop";
  if (/televis|\btv\b|monitor/.test(token)) return "television";
  if (/cappa|hood|extractor/.test(token)) return "hood";
  if (/ferro|iron/.test(token)) return "iron";
  if (/robot|roomba/.test(token)) return "robot-vacuum";
  if (/aspirapolvere|vacuum/.test(token)) return "vacuum";
  if (/wallbox|colonnina|charging[_ -]?station|stazione[_ -]?di[_ -]?ricarica|ricarica[_ -]?(?:auto|vettura|ev)|(?:ev|car|auto|vettura)[_ -]?charg/.test(
    token
  ))
    return "wallbox";
  if (/condizionatore|air[_ -]?condition|\bsplit\b|clima/.test(token)) return "air-conditioner";
  if (/ventilatore|\bfan\b/.test(token)) return "fan";
  if (/caffe|caffè|coffee/.test(token)) return "coffee";
  if (/tostapane|toaster/.test(token)) return "toaster";
  if (/bollitore|kettle/.test(token)) return "kettle";
  if (/generico|altro|generic|presa|plug/.test(token)) return "generic";
  return "";
}
function artworkBody(type) {
  const panel = '<rect class="dm-art-panel" x="3" y="3" width="90" height="90" rx="20" fill="#e0f2fe"/><path class="dm-art-highlight" fill="#ffffff" opacity=".75" d="M15 13h66a10 10 0 0 1 10 10v8C70 18 42 17 5 39V23A10 10 0 0 1 15 13Z"/>';
  const shell = 'fill="#0f2942"';
  const face = 'fill="#f8fafc"';
  const window = 'fill="#8be2ff"';
  const accent = 'fill="#0ea5e9"';
  const muted = 'fill="#94a3b8"';
  const line = 'fill="none" stroke="#0f2942" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  const lightLine = 'fill="none" stroke="#f8fafc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  const bodies = {
    oven: `${panel}<rect ${shell} x="15" y="10" width="66" height="76" rx="9"/><rect ${face} x="21" y="17" width="54" height="14" rx="5"/><circle ${accent} cx="29" cy="24" r="3.2"/><circle ${muted} cx="39" cy="24" r="3.2"/><circle ${muted} cx="49" cy="24" r="3.2"/><rect ${face} x="21" y="37" width="54" height="40" rx="6"/><rect ${window} x="28" y="44" width="40" height="25" rx="4"/><path ${line} d="M34 61c8-7 20-7 28 0M31 72h34"/>`,
    microwave: `${panel}<rect ${shell} x="10" y="22" width="76" height="54" rx="10"/><rect ${face} x="16" y="29" width="50" height="40" rx="6"/><rect ${window} x="22" y="35" width="38" height="28" rx="4"/><circle ${accent} cx="76" cy="36" r="5"/><rect ${accent} x="70" y="47" width="12" height="5" rx="2.5"/><rect ${muted} x="70" y="57" width="12" height="5" rx="2.5"/><path ${line} d="M31 56h20M34 51c4-5 10-5 14 0"/>`,
    fridge: `${panel}<rect ${shell} x="20" y="8" width="56" height="80" rx="12"/><rect ${face} x="26" y="14" width="44" height="31" rx="7"/><rect ${face} x="26" y="51" width="44" height="30" rx="7"/><rect ${accent} x="31" y="21" width="6" height="17" rx="3"/><rect ${accent} x="31" y="58" width="6" height="17" rx="3"/><circle ${accent} cx="63" cy="22" r="3"/>`,
    "storage-boiler": `${panel}<rect ${shell} x="24" y="7" width="48" height="74" rx="22"/><rect ${face} x="31" y="14" width="34" height="60" rx="16"/><path ${window} d="M32 54c8-6 14 4 22-2 4-3 8-3 11 0v4a16 16 0 0 1-16 16h-2a16 16 0 0 1-15-16Z"/><circle ${face} cx="48" cy="33" r="9"/><circle ${window} cx="48" cy="33" r="6"/><path ${line} d="M48 33l4-4"/><circle ${accent} cx="48" cy="20" r="3"/><path ${line} d="M34 81v7M62 81v7M72 26h13M72 62h13"/>`,
    "air-fryer": `${panel}<path ${shell} d="M31 11h34c9 0 15 7 15 16v31c0 15-12 27-27 27h-10c-15 0-27-12-27-27V27c0-9 6-16 15-16Z"/><rect ${face} x="30" y="18" width="36" height="18" rx="9"/><circle ${window} cx="48" cy="27" r="6"/><circle ${accent} cx="48" cy="27" r="2.6"/><path ${face} d="M25 52h46v8a16 16 0 0 1-16 16H41a16 16 0 0 1-16-16Z"/><rect ${shell} x="40" y="58" width="16" height="6" rx="3"/><path ${line} d="M36 44h24"/>`,
    boiler: `${panel}<rect ${shell} x="20" y="8" width="56" height="76" rx="28"/><rect ${face} x="27" y="15" width="42" height="62" rx="21"/><path ${window} d="M28 51c9-8 16 5 25-3 6-5 10-4 16 0v18a13 13 0 0 1-13 13H40a13 13 0 0 1-13-13Z"/><circle ${shell} cx="48" cy="58" r="8"/><path ${lightLine} d="M48 53v6M44 57l4 4 4-4"/><path ${line} d="M36 86v5M60 86v5"/>`,
    washer: `${panel}<rect ${shell} x="13" y="10" width="70" height="76" rx="9"/><rect ${face} x="19" y="16" width="58" height="14" rx="5"/><circle ${accent} cx="27" cy="23" r="3"/><rect ${muted} x="58" y="20" width="12" height="5" rx="2.5"/><circle ${face} cx="48" cy="57" r="24"/><circle ${window} cx="48" cy="57" r="17"/><path ${lightLine} d="M35 58c8-8 18 8 27-1M38 64c7-5 13 4 20 0"/>`,
    dryer: `${panel}<rect ${shell} x="13" y="10" width="70" height="76" rx="9"/><rect ${face} x="19" y="16" width="58" height="14" rx="5"/><circle ${accent} cx="27" cy="23" r="3"/><circle ${face} cx="48" cy="57" r="24"/><circle ${window} cx="48" cy="57" r="17"/><path ${lightLine} d="M39 64c-5-5 5-8 0-13M48 64c-5-5 5-8 0-13M57 64c-5-5 5-8 0-13"/>`,
    dishwasher: `${panel}<rect ${shell} x="14" y="10" width="68" height="76" rx="9"/><rect ${face} x="20" y="16" width="56" height="14" rx="5"/><circle ${accent} cx="28" cy="23" r="3"/><rect ${face} x="20" y="36" width="56" height="41" rx="6"/><path ${line} d="M27 49h42M30 64h36M33 49v15M44 49v15M55 49v15M66 49v15"/><path ${window} d="M23 67c9-6 16 5 25-2 8-6 14 4 25-1v10H23Z"/>`,
    cooktop: `${panel}<rect ${shell} x="12" y="18" width="72" height="60" rx="10"/><rect ${face} x="18" y="24" width="60" height="48" rx="7"/><circle ${window} cx="35" cy="40" r="10"/><circle ${window} cx="61" cy="40" r="10"/><circle ${window} cx="35" cy="61" r="8"/><circle ${window} cx="61" cy="61" r="8"/><circle ${accent} cx="35" cy="40" r="3"/><circle ${accent} cx="61" cy="61" r="3"/>`,
    television: `${panel}<rect ${shell} x="10" y="18" width="76" height="54" rx="9"/><rect ${window} x="17" y="25" width="62" height="40" rx="5"/><path ${line} d="M39 78h18M48 70v8"/><path ${lightLine} d="M27 53c10-17 29-21 43-9"/>`,
    hood: `${panel}<path ${shell} d="M24 13h48l-5 20H29z"/><rect ${shell} x="18" y="33" width="60" height="12" rx="5"/><rect ${face} x="25" y="37" width="46" height="4" rx="2"/><path ${line} d="M35 54c-5 6-5 12 0 18M48 51c-5 7-5 14 0 22M61 54c-5 6-5 12 0 18"/>`,
    iron: `${panel}<path ${shell} d="M15 62c14-25 28-33 47-24 9 4 15 12 18 24H15z"/><path ${face} d="M27 56c10-13 20-18 32-13 4 2 8 6 10 13H27z"/><path ${line} d="M40 35V24c0-5 4-9 9-9h8M19 69h58"/>`,
    vacuum: `${panel}<rect ${shell} x="24" y="13" width="44" height="51" rx="18"/><circle ${window} cx="46" cy="33" r="10"/><circle ${accent} cx="37" cy="58" r="6"/><path ${line} d="M26 56C12 60 12 75 22 80c8 4 14-1 17-8M68 53h11v10H68"/>`,
    "robot-vacuum": `${panel}<ellipse ${shell} cx="48" cy="52" rx="31" ry="25"/><ellipse ${face} cx="48" cy="47" rx="24" ry="18"/><circle ${window} cx="48" cy="43" r="9"/><circle ${accent} cx="48" cy="43" r="4"/><path ${line} d="M23 62h50M31 72l-7 8M65 72l7 8"/>`,
    "air-conditioner": `${panel}<rect ${shell} x="10" y="18" width="76" height="38" rx="10"/><rect ${face} x="17" y="25" width="62" height="18" rx="6"/><circle ${accent} cx="71" cy="34" r="3"/><path ${line} d="M20 51h56M30 62c-5 6-5 12 0 18M48 62c-5 6-5 12 0 18M66 62c-5 6-5 12 0 18"/>`,
    fan: `${panel}<circle ${shell} cx="48" cy="43" r="29"/><circle ${face} cx="48" cy="43" r="7"/><path ${window} d="M48 35c-7-14 3-22 12-18 8 4 4 13-3 19zM55 47c14-7 22 3 18 12-4 8-13 4-19-3zM41 50c7 14-3 22-12 18-8-4-4-13 3-19z"/><path ${line} d="M48 72v12M35 87h26"/>`,
    coffee: `${panel}<rect ${shell} x="18" y="11" width="50" height="65" rx="10"/><rect ${face} x="25" y="18" width="36" height="14" rx="5"/><circle ${accent} cx="33" cy="25" r="3"/><path ${line} d="M31 39h24v8H31zM43 47v8M56 59h11v16H34V59h11"/><path ${window} d="M39 65h22v6H39z"/>`,
    toaster: `${panel}<rect ${shell} x="16" y="31" width="64" height="43" rx="15"/><rect ${face} x="23" y="38" width="50" height="27" rx="9"/><path ${line} d="M28 31c0-13 7-20 17-20s17 7 17 20M31 24h28M73 43h9M80 43v17"/>`,
    kettle: `${panel}<path ${shell} d="M29 23h34l8 14v35a12 12 0 0 1-12 12H33a12 12 0 0 1-12-12V37z"/><path ${face} d="M31 31h26l6 10v26a8 8 0 0 1-8 8H37a8 8 0 0 1-8-8V41z"/><path ${window} d="M34 51h24v16H34z"/><path ${line} d="M63 32c17 2 19 26 4 32M36 16h20"/>`,
    wallbox: `${panel}<rect ${shell} x="22" y="9" width="52" height="66" rx="12"/><rect ${face} x="29" y="16" width="38" height="26" rx="7"/><path ${accent} d="M52 20l-11 15h8l-3 11 12-16h-8z"/><circle ${window} cx="40" cy="55" r="5"/><circle ${window} cx="56" cy="55" r="5"/><path ${line} d="M30 66h36M74 40c9 3 13 10 13 20v12a7 7 0 0 1-14 0"/>`,
    generic: `${panel}<rect ${shell} x="19" y="17" width="58" height="62" rx="15"/><circle ${face} cx="48" cy="48" r="20"/><rect fill="#94a3b8" x="44.5" y="29" width="7" height="5" rx="1.5"/><rect fill="#94a3b8" x="44.5" y="62" width="7" height="5" rx="1.5"/><circle ${shell} cx="40" cy="48" r="3.6"/><circle ${shell} cx="56" cy="48" r="3.6"/><circle ${accent} cx="68" cy="26" r="3"/>`
  };
  return bodies[type] || "";
}
function applianceArtwork(type, size = 96) {
  const canonical = canonicalArtworkType(type);
  const body = artworkBody(canonical);
  if (!canonical || !body) return "";
  return `<span class="dm-appliance-art dm-appliance-art-0154" data-dm-art="${canonical}" data-dm-art-style="panel"><svg width="${size}" height="${size}" viewBox="0 0 96 96" role="img" aria-hidden="true">${body}</svg></span>`;
}
var APPLIANCE_GLYPHS = Object.freeze({
  washer: "🧺",
  dryer: "👕",
  dishwasher: "🍽️",
  fridge: "🧊",
  oven: "🍕",
  cooktop: "🍳",
  microwave: "🍲",
  hood: "💨",
  "air-fryer": "🍟",
  toaster: "🍞",
  kettle: "🫖",
  coffee: "☕",
  iron: "👔",
  television: "📺",
  fan: "🌀",
  "air-conditioner": "❄️",
  boiler: "♨️",
  /* Non il 🛢️: «icona boiler, che c'entra con il bidone?». Il fusto e' del
   * petrolio; un accumulo d'acqua calda e' acqua calda, come lo scaldabagno.
   * Il disegno grande (`storage-boiler` qui sopra) era gia' il serbatoio. */
  "storage-boiler": "♨️",
  vacuum: "🧹",
  "robot-vacuum": "🤖",
  wallbox: "⛽"
});
function applianceGlyph(type) {
  return APPLIANCE_GLYPHS[canonicalArtworkType(type)] || "";
}

// src/core/light-model.js
var LIGHT_DOMAINS = Object.freeze(["light", "switch", "input_boolean", "fan", "group"]);
var COLOR_MODES = /* @__PURE__ */ new Set(["hs", "xy", "rgb", "rgbw", "rgbww"]);
var DIMMABLE_MODES = /* @__PURE__ */ new Set([
  "brightness",
  "color_temp",
  "hs",
  "xy",
  "rgb",
  "rgbw",
  "rgbww",
  "white"
]);
var LEGACY_BRIGHTNESS = 1;
var LEGACY_COLOR_TEMP = 2;
var LEGACY_EFFECT = 4;
var LEGACY_COLOR = 16;
var DEFAULT_MIN_KELVIN = 2e3;
var DEFAULT_MAX_KELVIN = 6535;
var NEUTRAL_KELVIN = 4e3;
var clean2 = (value) => String(value ?? "").trim();
var clamp = (value, min, max) => Math.min(max, Math.max(min, value));
var numberOrNull = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
function entityDomain(id) {
  const value = clean2(id);
  const index = value.indexOf(".");
  return index > 0 ? value.slice(0, index).toLowerCase() : "";
}
function isLightEntity(id) {
  const value = clean2(id);
  return LIGHT_DOMAINS.some((domain) => new RegExp(`^${domain}\\.[a-z0-9_]+$`, "i").test(value));
}
function colorModes(attributes = {}) {
  const raw = attributes.supported_color_modes;
  return new Set(
    (Array.isArray(raw) ? raw : []).map((mode) => clean2(mode).toLowerCase()).filter(Boolean)
  );
}
function kelvinRange(attributes = {}) {
  const min = numberOrNull(attributes.min_color_temp_kelvin) ?? (numberOrNull(attributes.max_mireds) ? Math.round(1e6 / Number(attributes.max_mireds)) : null);
  const max = numberOrNull(attributes.max_color_temp_kelvin) ?? (numberOrNull(attributes.min_mireds) ? Math.round(1e6 / Number(attributes.min_mireds)) : null);
  const low = min ?? DEFAULT_MIN_KELVIN;
  const high = max ?? DEFAULT_MAX_KELVIN;
  return high > low ? { min: low, max: high } : { min: DEFAULT_MIN_KELVIN, max: DEFAULT_MAX_KELVIN };
}
function brightnessToPercent(brightness) {
  const value = numberOrNull(brightness);
  if (value === null || value <= 0) return null;
  return clamp(Math.round(value / 255 * 100) || 1, 1, 100);
}
function lightView(id, { name = "", state: state5 = null, room = "", floor = "", comandabile = true } = {}) {
  const entity = clean2(id);
  const domain = entityDomain(entity);
  const attributes = state5?.attributes || {};
  const status = clean2(state5?.state).toLowerCase();
  const available = Boolean(state5) && status !== "unavailable" && status !== "unknown";
  const modes = colorModes(attributes);
  const features = Number(attributes.supported_features) || 0;
  const light = domain === "light";
  const legacyOnly = light && modes.size === 0;
  const dimmable = light && ([...modes].some((mode2) => DIMMABLE_MODES.has(mode2)) || legacyOnly && (Boolean(features & LEGACY_BRIGHTNESS) || attributes.brightness != null));
  const colorful = light && ([...modes].some((mode2) => COLOR_MODES.has(mode2)) || legacyOnly && (Boolean(features & LEGACY_COLOR) || Array.isArray(attributes.rgb_color)));
  const tunable = light && (modes.has("color_temp") || legacyOnly && (Boolean(features & LEGACY_COLOR_TEMP) || attributes.color_temp_kelvin != null));
  const effects = Array.isArray(attributes.effect_list) ? attributes.effect_list.map(clean2).filter(Boolean) : [];
  const range = kelvinRange(attributes);
  const kelvin = numberOrNull(attributes.color_temp_kelvin) ?? (numberOrNull(attributes.color_temp) ? Math.round(1e6 / Number(attributes.color_temp)) : null);
  const mode = clean2(attributes.color_mode).toLowerCase();
  const rgb = Array.isArray(attributes.rgb_color) ? attributes.rgb_color.slice(0, 3) : null;
  return {
    id: entity,
    domain,
    name: clean2(name) || clean2(attributes.friendly_name) || entity,
    room: clean2(room),
    floor: clean2(floor),
    available,
    on: status === "on",
    dimmable: Boolean(dimmable),
    colorful: Boolean(colorful),
    tunable: Boolean(tunable),
    effects: light && (effects.length || features & LEGACY_EFFECT) ? effects : [],
    effect: clean2(attributes.effect),
    colorMode: mode,
    brightness: dimmable ? brightnessToPercent(attributes.brightness) : null,
    rgb: colorful ? rgb : null,
    kelvin: tunable ? kelvin === null ? null : clamp(kelvin, range.min, range.max) : null,
    minKelvin: range.min,
    maxKelvin: range.max,
    /* Se questa si comanda.
     *
     * Certe cose in casa si guardano e basta: la presa del frigo, quella del
     * modem, il congelatore in garage. Il tasto c'e' perche' l'entita' e' un
     * interruttore, ma premerlo non e' mai una cosa che si voleva fare — e chi
     * lo preme spesso non e' chi ha configurato la plancia. Chi disegna legge
     * questo per fare il tasto spento; chi comanda non deve nemmeno guardarlo,
     * ci pensa `lightCommand`. */
    comandabile: comandabile !== false
  };
}
function lightColorHex(view, fallback = "#f59e0b") {
  if (!view?.on) return fallback;
  if (view.colorMode === "color_temp" && view.kelvin) return kelvinToHex(view.kelvin);
  if (Array.isArray(view.rgb) && view.rgb.length === 3) return rgbToHex(view.rgb);
  if (view.kelvin) return kelvinToHex(view.kelvin);
  return fallback;
}
var channel = (value) => clamp(Math.round(Number(value) || 0), 0, 255);
function rgbToHex(rgb) {
  const values = Array.isArray(rgb) ? rgb : [];
  if (values.length < 3) return "#ffffff";
  return `#${values.slice(0, 3).map((value) => channel(value).toString(16).padStart(2, "0")).join("")}`;
}
function hexToRgb(hex) {
  const value = clean2(hex).replace(/^#/, "");
  const full = value.length === 3 ? value.split("").map((part) => part + part).join("") : value;
  if (!/^[0-9a-f]{6}$/i.test(full)) return [255, 255, 255];
  return [0, 2, 4].map((offset) => Number.parseInt(full.slice(offset, offset + 2), 16));
}
function hsvToRgb(h, s, v) {
  const hue = ((Number(h) || 0) % 360 + 360) % 360;
  const saturation = clamp(Number(s) || 0, 0, 100) / 100;
  const value = clamp(Number(v) || 0, 0, 100) / 100;
  const c = value * saturation;
  const x = c * (1 - Math.abs(hue / 60 % 2 - 1));
  const m = value - c;
  const sector = Math.floor(hue / 60) % 6;
  const [r, g, b] = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x]
  ][sector];
  return [r, g, b].map((part) => channel((part + m) * 255));
}
function rgbToHsv(rgb) {
  const [r, g, b] = (Array.isArray(rgb) ? rgb : [0, 0, 0]).map((value) => channel(value) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  if (delta > 0) {
    if (max === r) hue = 60 * ((g - b) / delta % 6);
    else if (max === g) hue = 60 * ((b - r) / delta + 2);
    else hue = 60 * ((r - g) / delta + 4);
  }
  if (hue < 0) hue += 360;
  return [Math.round(hue), Math.round(max === 0 ? 0 : delta / max * 100), Math.round(max * 100)];
}
function kelvinToHex(kelvin) {
  const temperature = clamp(Number(kelvin) || NEUTRAL_KELVIN, 1e3, 4e4) / 100;
  let red;
  let green;
  let blue;
  if (temperature <= 66) {
    red = 255;
    green = 99.4708025861 * Math.log(temperature) - 161.1195681661;
    blue = temperature <= 19 ? 0 : 138.5177312231 * Math.log(temperature - 10) - 305.0447927307;
  } else {
    red = 329.698727446 * (temperature - 60) ** -0.1332047592;
    green = 288.1221695283 * (temperature - 60) ** -0.0755148492;
    blue = 255;
  }
  return rgbToHex([red, green, blue]);
}
function luminanza(hex) {
  const canali = hexToRgb(hex).map((value) => {
    const ratio = value / 255;
    return ratio <= 0.04045 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * canali[0] + 0.7152 * canali[1] + 0.0722 * canali[2];
}
function readableInk(hex, dark = "#0f172a", light = "#ffffff") {
  return luminanza(hex) > 0.4 ? dark : light;
}
var TROPPO_CHIARO = 0.62;
var SENZA_TINTA = 14;
function coloreDelSegno(hex, ambra = "#f59e0b") {
  const [h, s, v] = rgbToHsv(hexToRgb(hex));
  if (luminanza(hex) <= TROPPO_CHIARO) return clean2(hex) || ambra;
  if (s < SENZA_TINTA) return ambra;
  return rgbToHex(hsvToRgb(h, Math.max(s, 55), 72));
}
function lightCommand(view, change = {}) {
  const entity = clean2(view?.id);
  const domain = view?.domain === "light" ? "light" : entityDomain(entity) || "homeassistant";
  if (!entity) return null;
  if (view?.comandabile === false) return null;
  const power = change.power;
  const wantsOff = power === false || change.brightnessPct === 0;
  if (wantsOff) return { domain, service: "turn_off", data: { entity_id: entity } };
  if (domain !== "light") {
    return {
      domain,
      service: power === true ? "turn_on" : "toggle",
      data: { entity_id: entity }
    };
  }
  const data = { entity_id: entity };
  if (view?.dimmable && change.brightnessPct != null) {
    data.brightness_pct = clamp(Math.round(Number(change.brightnessPct) || 0), 1, 100);
  }
  if (view?.colorful && change.hex) data.rgb_color = hexToRgb(change.hex);
  if (view?.tunable && change.kelvin != null) {
    data.color_temp_kelvin = clamp(
      Math.round(Number(change.kelvin) || NEUTRAL_KELVIN),
      view.minKelvin || DEFAULT_MIN_KELVIN,
      view.maxKelvin || DEFAULT_MAX_KELVIN
    );
  }
  if (view?.effects?.length && change.effect) data.effect = clean2(change.effect);
  const onlyEntity = Object.keys(data).length === 1;
  if (onlyEntity && power !== true) return { domain, service: "toggle", data };
  return { domain, service: "turn_on", data };
}
function lightSummary(views = []) {
  const list = Array.isArray(views) ? views : [];
  return {
    total: list.length,
    on: list.filter((view) => view.on).length,
    unavailable: list.filter((view) => !view.available).length,
    dimmable: list.filter((view) => view.dimmable).length,
    colorful: list.filter((view) => view.colorful).length
  };
}
function lightsSignature(views = []) {
  return (Array.isArray(views) ? views : []).map(
    (view) => [
      view.id,
      view.name,
      view.room,
      view.floor,
      view.dimmable ? "d" : "",
      view.colorful ? "c" : "",
      view.tunable ? "w" : "",
      view.effects.length,
      view.available ? "" : "x"
    ].join("~")
  ).join("|");
}

// src/core/luce-accanto.js
var clean3 = (value) => String(value ?? "").trim();
var CHIAVE_ACCANTO = "cd_luci_accanto";
var DOMINI_ACCANTO = Object.freeze([
  "automation",
  "switch",
  "input_boolean",
  "script",
  "scene",
  "button",
  "input_button"
]);
var CON_LEVETTA = /* @__PURE__ */ new Set(["automation", "switch", "input_boolean"]);
var FORMA = /^[a-z_]+\.[a-z0-9_]+$/;
function accantoValida(entity) {
  const id = clean3(entity);
  return FORMA.test(id) && DOMINI_ACCANTO.includes(id.split(".")[0]);
}
function accantoDi(luce, mappa) {
  const id = clean3(luce);
  if (!id || !mappa || typeof mappa !== "object" || Array.isArray(mappa)) return "";
  const entity = clean3(mappa[id]);
  return entity !== id && accantoValida(entity) ? entity : "";
}
function vistaAccanto(entity, states = {}) {
  const id = clean3(entity);
  if (!accantoValida(id)) return null;
  const stato = states?.[id];
  const levetta = CON_LEVETTA.has(id.split(".")[0]);
  const valore = clean3(stato?.state);
  const disponibile = Boolean(stato) && valore !== "unavailable" && !(levetta && valore === "unknown");
  return {
    entity: id,
    nome: clean3(stato?.attributes?.friendly_name) || id,
    levetta,
    acceso: levetta && disponibile ? valore === "on" : null,
    disponibile
  };
}
function comandoAccanto(entity) {
  const id = clean3(entity);
  if (!accantoValida(id)) return null;
  return comandoCheAbilita({ entity: id }) || comandoDelDispositivo({ entity: id });
}

// src/sections/lights-alerts-section.js
var KEY = "__DASHBOARDMODERN_LIGHTS_ALERTS_SECTION__";
var state = root[KEY] ||= {
  installed: false,
  listeners: false,
  syncing: false
};
function slug(value) {
  return clean(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function canonicalRooms() {
  const values = section("rooms", readJson("cd_stanze", []));
  return (Array.isArray(values) ? values : []).map((room, index) => {
    const name = clean(room?.name || room?.id || `room-${index + 1}`);
    return {
      ...room,
      id: clean(room?.id) || `room-${slug(name) || index + 1}`,
      name
    };
  }).filter((room) => room.name);
}
function resolveRoom(value, rooms = canonicalRooms()) {
  const raw = clean(value);
  if (!raw) return null;
  const lower = raw.toLowerCase();
  const token = slug(raw).replace(/^room-/, "");
  return rooms.find((room) => clean(room.id) === raw) || rooms.find((room) => clean(room.id).toLowerCase() === lower) || rooms.find((room) => clean(room.name).toLowerCase() === lower) || rooms.find((room) => slug(room.name) === token) || rooms.find((room) => slug(room.id).replace(/^room-/, "") === token) || null;
}
function roomLabel(value, rooms = canonicalRooms()) {
  return resolveRoom(value, rooms)?.name || clean(value) || t("Altre zone", "Other areas");
}
function configuredLightGroups() {
  const lights = readJson("cd_luci", {});
  const assignments = readJson("cd_luci_rooms", {});
  const order = readJson("cd_luci_order", {});
  const preferredRooms = readJson("cd_luci_room_order", []);
  const rooms = canonicalRooms();
  const ids = Object.keys(lights).filter((id) => id.includes("."));
  const grouped = /* @__PURE__ */ new Map();
  ids.forEach((id) => {
    const label = roomLabel(assignments[id], rooms);
    if (!grouped.has(label)) grouped.set(label, []);
    grouped.get(label).push(id);
  });
  const preferredLabels = preferredRooms.map((room) => roomLabel(room, rooms));
  const roomNames = [
    ...preferredLabels.filter(
      (room, index) => grouped.has(room) && preferredLabels.indexOf(room) === index
    ),
    ...[...grouped.keys()].filter((room) => !preferredLabels.includes(room))
  ];
  const posto = roomOrderRank(rooms);
  const prima = [...roomNames];
  roomNames.sort((a, b) => posto(a) - posto(b) || prima.indexOf(a) - prima.indexOf(b));
  return roomNames.map((room) => {
    const current = grouped.get(room) || [];
    const saved = Array.isArray(order[room]) ? order[room] : [];
    const entities = [
      ...saved.filter((id) => current.includes(id)),
      ...current.filter((id) => !saved.includes(id))
    ];
    return { room, entities, lights };
  });
}
function roomOptions(selected) {
  const rooms = canonicalRooms();
  const target = resolveRoom(selected, rooms);
  return [
    `<option value="">— ${t("Altre zone", "Other areas")} —</option>`,
    ...rooms.map(
      (room) => `<option value="${esc(room.id)}" ${target?.id === room.id ? "selected" : ""}>${clean(room.icon) && !clean(room.icon).startsWith("mdi:") ? `${esc(room.icon)} ` : ""}${esc(room.name)}</option>`
    )
  ].join("");
}
function lightMeta(id) {
  const view = lightView(id, { state: allStates()?.[id], comandabile: siComanda(id) });
  const badges = [];
  if (!view.available) badges.push({ kind: "off", label: t("NON DISPONIBILE", "UNAVAILABLE") });
  if (view.colorful) badges.push({ kind: "rgb", label: "RGB" });
  if (view.tunable) badges.push({ kind: "white", label: t("BIANCO", "WHITE") });
  if (view.dimmable && !view.colorful && !view.tunable)
    badges.push({ kind: "dim", label: t("DIMMER", "DIMMER") });
  if (!view.dimmable && !view.colorful && !view.tunable)
    badges.push({ kind: "onoff", label: t("ON/OFF", "ON/OFF") });
  if (view.domain !== "light") badges.push({ kind: "domain", label: view.domain.toUpperCase() });
  return {
    view,
    glyph: view.domain === "light" ? "💡" : "🔌",
    badges: badges.map(
      (badge) => `<span class="dm-light-badge" data-kind="${badge.kind}">${esc(badge.label)}</span>`
    ).join("")
  };
}
function renderCanonicalLightsEditor() {
  const groups = configuredLightGroups();
  const assignments = readJson("cd_luci_rooms", {});
  const add = `<form class="ed-form dm-light-add-form" data-light-add-form onsubmit="event.preventDefault();dmLuceAdd()">
    <div class="ed-sec-title">＋ ${t("AGGIUNGI LUCE", "ADD LIGHT")}</div>
    <div class="ed-form-row"><input id="luce-add-ent" class="ed-input mono" data-entity-input data-light-add-entity data-domain="${LIGHT_DOMAINS.join(" ")}" placeholder="light.salone · switch.lampada"><button type="button" class="dm-entity-picker" data-entity-target="luce-add-ent" onclick="wzPickEntity(document.getElementById('luce-add-ent'))" aria-label="${t("Seleziona entità luce", "Select light entity")}">🔍</button></div>
    <input id="luce-add-name" class="ed-input" placeholder="${t("Nome luce", "Light name")}">
    <label class="dm-light-add-room-slot"><span>${t("Stanza", "Room")}</span><select id="luce-add-room" class="ed-input" aria-label="${t("Stanza", "Room")}">${roomOptions("")}</select></label>
    <div class="dm-light-add-hint">${t("Una luce può essere un'entità light.* oppure uno switch.*: una lampada dietro un relè si aggiunge esattamente allo stesso modo.", "A light can be a light.* entity or a switch.*: a lamp behind a relay is added in exactly the same way.")}</div>
    <output data-light-add-error></output>
    <button type="submit" class="ed-btn-add">＋ ${t("Aggiungi luce", "Add light")}</button>
  </form>`;
  if (!groups.length)
    return `<div class="ed-empty">${t("Nessuna luce configurata.", "No configured lights.")}</div>${add}`;
  const body = groups.map((group, groupIndex) => {
    const rows = group.entities.map((id, index) => {
      const name = group.lights[id] || allStates()?.[id]?.attributes?.friendly_name || id;
      const meta = lightMeta(id);
      return `<article class="ed-row dm-light-row" data-light-entity="${esc(id)}">
            <span class="dm-light-order"><button type="button" class="ed-del" ${index === 0 ? "disabled" : ""} onclick="dmLightMove(${jsArg(id)},-1)" aria-label="${t("Sposta su", "Move up")}">▲</button><button type="button" class="ed-del" ${index === group.entities.length - 1 ? "disabled" : ""} onclick="dmLightMove(${jsArg(id)},1)" aria-label="${t("Sposta giù", "Move down")}">▼</button></span>
            <div class="ed-row-main"><div class="ed-row-new">${meta.glyph} ${esc(name)}</div><div class="ed-row-old mono">${esc(id)}</div><div class="dm-light-badges">${meta.badges}</div></div>
            <select class="ed-input dm-light-room" data-light-entity="${esc(id)}" onchange="dmLightSetRoom(${jsArg(id)},this.value)">${roomOptions(assignments[id])}</select>
            <button type="button" class="ed-del dm-light-edit" onclick="dmOpenLightEditor(${jsArg(id)})" aria-label="${t("Modifica luce", "Edit light")}">✏️</button>
            <button type="button" class="ed-del" onclick="dmLuceDel(${jsArg(id)})" aria-label="${t("Elimina luce", "Delete light")}">🗑️</button>
          </article>`;
    }).join("");
    return `<section class="dm-light-group" data-light-room="${esc(group.room)}"><header class="ed-acc-head"><span>🏠 ${esc(group.room)} · ${group.entities.length}</span><span class="dm-light-room-order"><button type="button" class="ed-del" ${groupIndex === 0 ? "disabled" : ""} onclick="dmLightRoomMove(${jsArg(group.room)},-1)">▲</button><button type="button" class="ed-del" ${groupIndex === groups.length - 1 ? "disabled" : ""} onclick="dmLightRoomMove(${jsArg(group.room)},1)">▼</button></span></header><div class="ed-list">${rows}</div></section>`;
  }).join("");
  return `<div class="ed-intro">${t("Sono mostrate solo le stanze che contengono almeno una luce. Modifica apre tutti i dati della luce, non una finestra del browser. Le pastiglie dicono cosa sa fare ogni luce — RGB, bianco regolabile, dimmer o solo acceso/spento — ed è quello che comanda i controlli nel popup.", "Only rooms containing a light are shown. Edit opens all light fields, not a browser prompt. The pills say what each light can do — RGB, tunable white, dimmer or plain on/off — and that is what drives the controls in the popup.")}</div>${body}${add}`;
}
function persistLightOrder(groups, { sync = true } = {}) {
  const changedOrder = writeJsonIfChanged(
    "cd_luci_order",
    Object.fromEntries(groups.map((group) => [group.room, group.entities])),
    { sync: false }
  );
  const changedRooms = writeJsonIfChanged(
    "cd_luci_room_order",
    groups.map((group) => group.room),
    { sync: false }
  );
  if (sync && (changedOrder || changedRooms)) {
    root.cdMarkDirty?.();
    root.cdSyncPush?.();
  }
  return changedOrder || changedRooms;
}
function rerenderLights() {
  const body = doc?.getElementById("ed-body");
  if (body && doc.querySelector(".ed-tab.active")?.dataset?.tab === "luci") {
    body.innerHTML = renderCanonicalLightsEditor();
    return;
  }
  root.editorSwitch?.("luci");
}
function replaceEntity(value, oldId, newId) {
  if (Array.isArray(value)) return value.map((item) => replaceEntity(item, oldId, newId));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key === oldId ? newId : key,
        replaceEntity(item, oldId, newId)
      ])
    );
  }
  return value === oldId ? newId : value;
}
function saveAllLightMaps({ oldId, entity, name, roomId, soloLettura = null, accanto = null }) {
  const keys = [
    "cd_luci",
    "cd_luci_rooms",
    "cd_luci_order",
    "cd_luci_room_order",
    CHIAVE_ACCANTO,
    "cd_gruppi_extra",
    "cd_gruppi_removed",
    "cd_avvisi_names_extra",
    "cd_quick_actions"
  ];
  const values = Object.fromEntries(
    keys.map((key) => [
      key,
      readJson(key, key === "cd_luci_room_order" || key === "cd_quick_actions" ? [] : {})
    ])
  );
  let changedByLock = false;
  const lights = values.cd_luci && typeof values.cd_luci === "object" ? values.cd_luci : {};
  const assignments = values.cd_luci_rooms && typeof values.cd_luci_rooms === "object" ? values.cd_luci_rooms : {};
  if (entity !== oldId) {
    delete lights[oldId];
    delete assignments[oldId];
    for (const key of keys.slice(2)) values[key] = replaceEntity(values[key], oldId, entity);
  }
  lights[entity] = name;
  if (roomId) assignments[entity] = roomId;
  else delete assignments[entity];
  values.cd_luci = lights;
  values.cd_luci_rooms = assignments;
  if (values.cd_avvisi_names_extra && typeof values.cd_avvisi_names_extra === "object")
    values.cd_avvisi_names_extra[entity] = name;
  if (accanto !== null) {
    const vicine = values[CHIAVE_ACCANTO] && typeof values[CHIAVE_ACCANTO] === "object" && !Array.isArray(values[CHIAVE_ACCANTO]) ? values[CHIAVE_ACCANTO] : {};
    if (accanto && accanto !== entity) vicine[entity] = accanto;
    else delete vicine[entity];
    values[CHIAVE_ACCANTO] = vicine;
  }
  if (entity !== oldId && !siComanda(oldId)) {
    segnaSoloLettura(oldId, false);
    if (soloLettura === null) segnaSoloLettura(entity, true);
  }
  if (soloLettura !== null) changedByLock = segnaSoloLettura(entity, soloLettura);
  let changed = changedByLock;
  for (const key of keys)
    changed = writeJsonIfChanged(key, values[key], { sync: false }) || changed;
  if (changed) {
    root.cdMarkDirty?.();
    root.cdSyncPush?.();
  }
  synchronizeLightAlerts();
}
function openLightEditor(entityId) {
  const oldId = clean(entityId);
  const names = readJson("cd_luci", {});
  if (!oldId || !names[oldId]) return;
  doc?.getElementById("dm-light-editor-modal")?.remove();
  const assignments = readJson("cd_luci_rooms", {});
  const meta = lightMeta(oldId);
  const modal = doc.createElement("div");
  modal.id = "dm-light-editor-modal";
  modal.className = "dm-section-modal";
  modal.innerHTML = `<section class="dm-section-dialog" role="dialog" aria-modal="true" aria-labelledby="dm-light-editor-title">
    <header><strong id="dm-light-editor-title">${meta.glyph} ${t("Modifica luce", "Edit light")}</strong><button type="button" data-close aria-label="${t("Chiudi", "Close")}">✕</button></header>
    <form data-form>
      <label class="ed-slot"><span class="ed-slot-lbl">${t("Nome", "Name")}</span><input class="ed-input" name="name" value="${esc(names[oldId])}" required></label>
      <label class="ed-slot"><span class="ed-slot-lbl">${t("Entità Home Assistant", "Home Assistant entity")}</span><span class="ed-form-row"><input class="ed-input mono" name="entity" value="${esc(oldId)}" required data-domain="${LIGHT_DOMAINS.join(" ")}"><button type="button" class="dm-entity-picker" data-pick>🔍</button></span></label>
      <div class="ed-slot"><span class="dm-light-caps-lbl">${t("Cosa sa fare", "What it can do")}</span><div class="dm-light-caps"><div class="dm-light-badges" data-capabilities>${meta.badges}</div><button type="button" class="dm-light-caps-try" data-controls>${t("Prova i controlli", "Try the controls")}</button></div><small class="dm-light-caps-note">${t("Letto da Home Assistant. Una luce dietro uno switch accende e spegne soltanto; luminosità e colore compaiono nel popup solo se l'entità li dichiara.", "Read from Home Assistant. A light behind a switch only turns on and off; brightness and colour appear in the popup only when the entity declares them.")}</small></div>
      <label class="ed-slot"><span class="ed-slot-lbl">${t("Stanza", "Room")}</span><select class="ed-input" name="room">${roomOptions(assignments[oldId])}</select></label>
      <label class="ed-slot"><span class="ed-slot-lbl">${t("Entità accanto (facoltativa)", "Entity beside (optional)")}</span><span class="ed-form-row"><input class="ed-input mono" name="accanto" value="${esc(accantoDi(oldId, readJson(CHIAVE_ACCANTO, {})))}" data-domain="${DOMINI_ACCANTO.join(" ")}" placeholder="automation.…"><button type="button" class="dm-entity-picker" data-pick-accanto>🔍</button></span><small class="dm-light-caps-note">${t("Per esempio l'automazione che accende questa luce da sola: compare sulla tessera, e da lì la fermi o la riattivi.", "For example the automation that turns this light on by itself: it appears on the card, and from there you pause or resume it.")}</small></label>
      <label class="ed-slot dm-solo-lettura"><span class="ed-slot-lbl">${t("Si vede ma non si comanda", "Shown but not controllable")}</span><span class="ed-form-row dm-solo-lettura-riga"><input type="checkbox" name="soloLettura" ${siComanda(oldId) ? "" : "checked"}><small>${t("Per le luci che vuoi solo vedere, senza rischiare un tocco: la riga resta dov'è, il tasto smette di rispondere.", "For lights you only want to see, with no accidental taps: the row stays where it is, the button stops responding.")}</small></span></label>
      <output data-error></output>
      <footer><button type="button" class="ed-btn-add" data-cancel>${t("Annulla", "Cancel")}</button><button type="submit" class="ed-save-btn">💾 ${t("Salva modifiche", "Save changes")}</button></footer>
    </form>
  </section>`;
  doc.body.append(modal);
  const form = modal.querySelector("[data-form]");
  const entityInput = form.elements.entity;
  const close = () => modal.remove();
  modal.querySelectorAll("[data-close],[data-cancel]").forEach((button) => button.addEventListener("click", close));
  modal.querySelector("[data-pick]").addEventListener("click", () => root.wzPickEntity?.(entityInput));
  modal.querySelector("[data-pick-accanto]").addEventListener("click", () => root.wzPickEntity?.(form.elements.accanto));
  const capabilities = modal.querySelector("[data-capabilities]");
  const describe = () => {
    if (capabilities) capabilities.innerHTML = lightMeta(clean(entityInput.value)).badges;
  };
  entityInput.addEventListener("input", describe);
  entityInput.addEventListener("change", describe);
  modal.querySelector("[data-controls]").addEventListener("click", () => root.dmOpenLightControl?.(clean(entityInput.value)));
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const entity = clean(form.elements.entity.value);
    const name = clean(form.elements.name.value);
    const roomId = clean(form.elements.room.value);
    const error = form.querySelector("[data-error]");
    if (!isLightEntity(entity) || !name) {
      error.textContent = t(
        `Inserisci un nome e un'entità valida (${LIGHT_DOMAINS.map((domain) => `${domain}.*`).join(", ")}).`,
        `Enter a name and a valid entity (${LIGHT_DOMAINS.map((domain) => `${domain}.*`).join(", ")}).`
      );
      return;
    }
    const existing = readJson("cd_luci", {});
    if (entity !== oldId && existing[entity]) {
      error.textContent = t(
        "Questa entità è già configurata.",
        "This entity is already configured."
      );
      return;
    }
    const accanto = clean(form.elements.accanto?.value);
    if (accanto && (!accantoValida(accanto) || accanto === entity)) {
      error.textContent = t(
        "L'entità accanto non è valida: scegli un'automazione, un interruttore, uno script, una scena o un tasto.",
        "The entity beside is not valid: choose an automation, a switch, a script, a scene or a button."
      );
      return;
    }
    saveAllLightMaps({
      oldId,
      entity,
      name,
      roomId,
      soloLettura: Boolean(form.elements.soloLettura?.checked),
      accanto
    });
    close();
    rerenderLights();
  });
}
function addLightFromForm() {
  const entity = clean(doc?.getElementById("luce-add-ent")?.value);
  const name = clean(doc?.getElementById("luce-add-name")?.value) || clean(allStates()?.[entity]?.attributes?.friendly_name) || entity.split(".")[1]?.replaceAll("_", " ") || entity;
  const roomId = clean(doc?.getElementById("luce-add-room")?.value);
  const error = doc?.querySelector("[data-light-add-error]");
  const domini = LIGHT_DOMAINS.map((domain) => `${domain}.*`).join(", ");
  if (!isLightEntity(entity)) {
    if (error)
      error.textContent = t(
        `Inserisci un'entità valida (${domini}).`,
        `Enter a valid entity (${domini}).`
      );
    return false;
  }
  if (readJson("cd_luci", {})[entity]) {
    if (error)
      error.textContent = t(
        "Questa entità è già configurata.",
        "This entity is already configured."
      );
    return false;
  }
  if (error) error.textContent = "";
  saveAllLightMaps({ oldId: entity, entity, name, roomId });
  try {
    root.cdSecShow?.("home");
  } catch (_error) {
  }
  root.edToast?.(t("Luce aggiunta", "Light added"));
  rerenderLights();
  return true;
}
function mapsWithoutLight(values, id) {
  const entity = clean(id);
  const lights = { ...values.cd_luci || {} };
  const assignments = { ...values.cd_luci_rooms || {} };
  delete lights[entity];
  delete assignments[entity];
  const order = Object.fromEntries(
    Object.entries(values.cd_luci_order || {}).map(([room, ids]) => [
      room,
      (Array.isArray(ids) ? ids : []).filter((item) => item !== entity)
    ])
  );
  const extras = { ...values.cd_gruppi_extra || {} };
  if (Array.isArray(extras.luci)) extras.luci = extras.luci.filter((item) => item !== entity);
  const vicine = { ...values[CHIAVE_ACCANTO] || {} };
  delete vicine[entity];
  return {
    cd_luci: lights,
    cd_luci_rooms: assignments,
    cd_luci_order: order,
    cd_gruppi_extra: extras,
    [CHIAVE_ACCANTO]: vicine
  };
}
function deleteLight(id) {
  const values = Object.fromEntries(
    ["cd_luci", "cd_luci_rooms", "cd_luci_order", "cd_gruppi_extra", CHIAVE_ACCANTO].map((key) => [
      key,
      readJson(key, {})
    ])
  );
  const next = mapsWithoutLight(values, id);
  let changed = false;
  for (const [key, value] of Object.entries(next)) {
    changed = writeJsonIfChanged(key, value, { sync: false }) || changed;
  }
  if (changed) {
    root.cdMarkDirty?.();
    root.cdSyncPush?.();
  }
  synchronizeLightAlerts();
  try {
    root.updateGestioneLuci?.();
  } catch (_error) {
  }
  rerenderLights();
}
function openLightDeleteConfirm(entityId) {
  const entity = clean(entityId);
  const names = readJson("cd_luci", {});
  if (!entity || names[entity] === void 0) return false;
  doc?.getElementById("dm-light-delete-modal")?.remove();
  const nome = esc(clean(names[entity]) || entity);
  const modal = doc.createElement("div");
  modal.id = "dm-light-delete-modal";
  modal.className = "dm-section-modal";
  modal.innerHTML = `<section class="dm-section-dialog dm-light-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="dm-light-delete-title">
    <header><strong id="dm-light-delete-title">🗑️ ${t("Elimina luce", "Delete light")}</strong><button type="button" data-close aria-label="${t("Chiudi", "Close")}">✕</button></header>
    <form data-form>
      <p class="dm-light-delete-question">${t(`Rimuovere "${nome}" dalla dashboard?`, `Remove "${nome}" from the dashboard?`)}</p>
      <p class="dm-light-delete-entity mono">${esc(entity)}</p>
      <footer><button type="button" class="ed-btn-add" data-cancel>${t("Annulla", "Cancel")}</button><button type="submit" class="ed-save-btn dm-light-delete-confirm">🗑️ ${t("Elimina luce", "Delete light")}</button></footer>
    </form>
  </section>`;
  doc.body.append(modal);
  const close = () => modal.remove();
  modal.querySelectorAll("[data-close],[data-cancel]").forEach((button) => button.addEventListener("click", close));
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  modal.querySelector("[data-form]").addEventListener("submit", (event) => {
    event.preventDefault();
    close();
    deleteLight(entity);
  });
  modal.querySelector("[data-cancel]")?.focus?.();
  return true;
}
root.dmLightMove = (id, direction) => {
  const groups = configuredLightGroups();
  const group = groups.find((item) => item.entities.includes(id));
  if (!group) return;
  const index = group.entities.indexOf(id);
  const next = index + Number(direction);
  if (next < 0 || next >= group.entities.length) return;
  [group.entities[index], group.entities[next]] = [group.entities[next], group.entities[index]];
  persistLightOrder(groups);
  rerenderLights();
};
root.dmLightRoomMove = (room, direction) => {
  const groups = configuredLightGroups();
  const index = groups.findIndex((item) => item.room === room);
  const next = index + Number(direction);
  if (index < 0 || next < 0 || next >= groups.length) return;
  [groups[index], groups[next]] = [groups[next], groups[index]];
  persistLightOrder(groups);
  rerenderLights();
};
root.dmLightSetRoom = (id, roomId) => {
  const assignments = readJson("cd_luci_rooms", {});
  if (clean(roomId)) assignments[id] = clean(roomId);
  else delete assignments[id];
  const assignmentChanged = writeJsonIfChanged("cd_luci_rooms", assignments, { sync: false });
  const groups = configuredLightGroups();
  const orderChanged = persistLightOrder(groups, { sync: false });
  if (assignmentChanged || orderChanged) {
    root.cdMarkDirty?.();
    root.cdSyncPush?.();
  }
  rerenderLights();
};
root.dmOpenLightEditor = openLightEditor;
root.dmLuceAdd = addLightFromForm;
root.dmLuceDel = openLightDeleteConfirm;
function orderedLightIds() {
  return configuredLightGroups().flatMap((group) => group.entities);
}
function openOrderedLightPicker(groupName, onDone, preselected = []) {
  doc?.getElementById("dm-light-picker-0152")?.remove();
  const names = readJson("cd_luci", {});
  const ordered = orderedLightIds();
  let selected = [...new Set(preselected.filter((id) => ordered.includes(id)))];
  const modal = doc.createElement("div");
  modal.id = "dm-light-picker-0152";
  modal.className = "dm-section-modal";
  modal.innerHTML = `<section class="dm-section-dialog dm-light-picker-dialog" role="dialog" aria-modal="true">
    <header><strong>💡 ${esc(groupName)}</strong><button type="button" data-close aria-label="${t("Chiudi", "Close")}">✕</button></header>
    <input class="ed-input" data-search placeholder="${t("Cerca luce", "Search light")}">
    <div class="ed-list dm-light-picker-list" data-list></div>
    <footer><button type="button" class="ed-btn-add" data-cancel>${t("Annulla", "Cancel")}</button><button type="button" class="ed-save-btn" data-save>💾 ${t("Salva selezione", "Save selection")}</button></footer>
  </section>`;
  doc.body.append(modal);
  const list = modal.querySelector("[data-list]");
  const render = () => {
    const query = clean(modal.querySelector("[data-search]").value).toLowerCase();
    const visible = ordered.filter(
      (id) => `${names[id] || ""} ${id}`.toLowerCase().includes(query)
    );
    list.innerHTML = visible.map((id) => {
      const checked = selected.includes(id);
      const index = selected.indexOf(id);
      return `<article class="ed-row dm-light-picker-row" data-pick-light="${esc(id)}"><input type="checkbox" ${checked ? "checked" : ""}><div class="ed-row-main"><div class="ed-row-new">${esc(names[id] || id)}</div><div class="ed-row-old mono">${esc(id)}</div></div><button type="button" class="ed-del" data-up ${!checked || index <= 0 ? "disabled" : ""}>▲</button><button type="button" class="ed-del" data-down ${!checked || index >= selected.length - 1 ? "disabled" : ""}>▼</button></article>`;
    }).join("");
    list.querySelectorAll("[data-pick-light]").forEach((row) => {
      const id = row.dataset.pickLight;
      row.querySelector("input").addEventListener("change", (event) => {
        selected = event.target.checked ? [...selected.filter((item) => item !== id), id] : selected.filter((item) => item !== id);
        render();
      });
      row.querySelector("[data-up]").addEventListener("click", () => {
        const index = selected.indexOf(id);
        if (index > 0)
          [selected[index - 1], selected[index]] = [selected[index], selected[index - 1]];
        render();
      });
      row.querySelector("[data-down]").addEventListener("click", () => {
        const index = selected.indexOf(id);
        if (index >= 0 && index < selected.length - 1)
          [selected[index + 1], selected[index]] = [selected[index], selected[index + 1]];
        render();
      });
    });
  };
  const close = () => modal.remove();
  modal.querySelector("[data-search]").addEventListener("input", render);
  modal.querySelectorAll("[data-close],[data-cancel]").forEach((button) => button.addEventListener("click", close));
  modal.querySelector("[data-save]").addEventListener("click", () => {
    onDone?.(selected);
    close();
  });
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  render();
}
function synchronizeLightAlerts() {
  if (state.syncing) return false;
  state.syncing = true;
  try {
    const lights = Object.keys(readJson("cd_luci", {})).filter((id) => id.includes("."));
    const removed = readJson("cd_gruppi_removed", {});
    const extras = readJson("cd_gruppi_extra", {});
    const next = [.../* @__PURE__ */ new Set([...extras.luci || [], ...lights])].filter(
      (id) => !(removed.luci || []).includes(id)
    );
    if (JSON.stringify(extras.luci || []) === JSON.stringify(next)) return false;
    extras.luci = next;
    return writeJsonIfChanged("cd_gruppi_extra", extras);
  } finally {
    state.syncing = false;
  }
}
function normalizeAlertEditorDom() {
  const body = doc?.getElementById("ed-body");
  if (!body || !body.querySelector("#ed-avv-grp")) return false;
  body.querySelectorAll(".ed-row").forEach((row) => {
    const label = clean(row.querySelector(".ed-row-new")?.textContent);
    const entity = clean(row.querySelector(".ed-row-old")?.textContent);
    if (!label && !entity) row.remove();
  });
  return true;
}
function installStyles() {
  installStyle(
    "dm-lights-alerts-section-style",
    `
      /* Modal shell/headers/forms/footers are owned only by editor-contracts-section.js. */
      .dm-section-dialog [data-error]{min-height:18px;color:var(--error-color,#dc2626);font-weight:800}
      /* La riga del solo-vista: casella e spiegazione affiancate, larghe.
         Il guscio dei modali detta ai .ed-form-row una griglia «campo + 48px»
         con la sua importanza: qui serve pareggiarne la specificita', o il
         testo finisce schiacciato in una colonnina sul bordo destro. */
      .dm-solo-lettura-riga,
      .dm-section-modal .dm-section-dialog .ed-form-row.dm-solo-lettura-riga{display:flex!important;align-items:flex-start!important;gap:10px!important;grid-template-columns:none!important;width:100%!important}
      .dm-solo-lettura-riga input[type="checkbox"],
      .dm-section-modal .dm-section-dialog .dm-solo-lettura-riga input[type="checkbox"]{flex:0 0 auto!important;width:20px!important;height:20px!important;min-height:20px!important;margin:1px 0 0!important}
      .dm-solo-lettura-riga small,
      .dm-section-modal .dm-section-dialog .dm-solo-lettura-riga small{flex:1 1 auto!important;min-width:0!important;font-size:11.5px!important;font-weight:600!important;line-height:1.45!important;color:var(--secondary-text-color,#64748b)!important;text-align:left!important}
      .dm-light-picker-dialog{grid-template-rows:auto auto minmax(0,1fr) auto!important}
      .dm-light-picker-dialog>[data-search]{box-sizing:border-box!important;width:auto!important;margin:14px 16px 8px!important}
      .dm-light-picker-list{min-height:0!important;overflow:auto!important;padding:8px 16px 16px!important}
      .dm-light-picker-row{display:grid!important;grid-template-columns:auto minmax(0,1fr) 38px 38px!important;align-items:center!important;gap:10px!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;margin:0 0 8px!important}
      .dm-light-picker-row input{width:18px!important;height:18px!important;margin:0!important}
      .dm-light-picker-row .ed-row-main{min-width:0!important}.dm-light-picker-row .ed-row-new,.dm-light-picker-row .ed-row-old{overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
      .dm-light-row{display:grid!important;grid-template-columns:auto minmax(140px,1fr) minmax(150px,260px) 42px 42px!important;align-items:center!important;gap:10px!important;min-width:0!important}
      .dm-light-order{display:grid!important;gap:3px!important}.dm-light-room-order{display:inline-flex!important;gap:4px!important}
      .dm-light-row .dm-light-room{width:100%!important;min-width:0!important}
      .dm-light-badges{display:flex!important;flex-wrap:wrap!important;gap:5px!important;margin-top:5px!important}
      .dm-light-badge{padding:2px 7px!important;border-radius:999px!important;border:1px solid color-mix(in srgb,var(--dm-light-badge,#0ea5e9) 30%,transparent)!important;background:color-mix(in srgb,var(--dm-light-badge,#0ea5e9) 13%,transparent)!important;color:color-mix(in srgb,var(--dm-light-badge,#0ea5e9) 62%,var(--text,#0f172a))!important;font-size:8.5px!important;font-weight:900!important;letter-spacing:.7px!important}
      .dm-light-badge[data-kind="rgb"]{--dm-light-badge:#a855f7}
      .dm-light-badge[data-kind="white"]{--dm-light-badge:#f59e0b}
      .dm-light-badge[data-kind="dim"]{--dm-light-badge:#0ea5e9}
      .dm-light-badge[data-kind="onoff"]{--dm-light-badge:#64748b}
      .dm-light-badge[data-kind="domain"]{--dm-light-badge:#475569}
      .dm-light-badge[data-kind="off"]{--dm-light-badge:#ef4444}
      /* Not an .ed-slot-lbl: the legacy stylesheet appends a pencil to that
         class, and this row is read from Home Assistant, not edited here. */
      .dm-light-caps-lbl{font-size:12px!important;font-weight:800!important;color:var(--secondary-text-color,#64748b)!important}
      .dm-light-caps{display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px!important}
      .dm-light-caps .dm-light-badges{margin-top:0!important}
      .dm-light-caps-try{margin-left:auto!important;min-height:36px!important;padding:8px 14px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:12px!important;background:var(--secondary-background-color,#f8fafc)!important;color:inherit!important;font-size:11.5px!important;font-weight:900!important;cursor:pointer!important}
      .dm-light-add-hint,.dm-light-caps-note{display:block!important;color:var(--secondary-text-color,#64748b)!important;font-size:11px!important;font-weight:600!important;line-height:1.45!important}
      .dm-light-add-room-slot{display:grid!important;gap:4px!important}
      .dm-light-add-room-slot>span{font-size:11px!important;font-weight:800!important;letter-spacing:.5px!important;text-transform:uppercase!important;color:var(--secondary-text-color,#64748b)!important}
      [data-light-add-error]{display:block!important;min-height:16px!important;color:var(--error-color,#dc2626)!important;font-size:12px!important;font-weight:800!important}
      .dm-light-delete-dialog{max-width:420px!important}
      .dm-light-delete-question{margin:0!important;font-size:14px!important;font-weight:700!important;line-height:1.5!important}
      .dm-light-delete-entity{margin:2px 0 0!important;color:var(--secondary-text-color,#64748b)!important;font-size:12px!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
      .dm-light-delete-confirm{background:linear-gradient(135deg,#ef4444,#b91c1c)!important;color:#fff!important}
      @media(max-width:720px){
        .dm-light-row{grid-template-columns:auto minmax(0,1fr) 42px 42px!important}.dm-light-row .dm-light-room{grid-column:1/-1!important;grid-row:2!important}
        .dm-light-picker-row{grid-template-columns:auto minmax(0,1fr) 36px 36px!important;padding:10px!important}
      }
    `
  );
}
function installOwners() {
  if (typeof root.editorRenderLuci === "function")
    root.editorRenderLuci = renderCanonicalLightsEditor;
  root.cdPickLights = openOrderedLightPicker;
  root.cdLuceRen = openLightEditor;
  root.cdLuceAdd = addLightFromForm;
  root.cdLuceDel = openLightDeleteConfirm;
  const alerts = root.editorRenderAvvisi;
  if (typeof alerts === "function" && !alerts.__dmLightsAlertsSection) {
    let canonicalAlerts = function(...args) {
      synchronizeLightAlerts();
      const result = alerts.apply(this, args);
      root.queueMicrotask?.(normalizeAlertEditorDom);
      return result;
    };
    canonicalAlerts.__dmLightsAlertsSection = true;
    canonicalAlerts.__dmPrevious = alerts;
    root.editorRenderAvvisi = canonicalAlerts;
  }
  onEditorRedraw("__dmLightsAlertsEditor", () => {
    installOwners();
    normalizeAlertEditorDom();
  });
}
function installLightsAlertsSection() {
  if (!doc) return;
  installStyles();
  installOwners();
  synchronizeLightAlerts();
  if (!state.listeners) {
    state.listeners = true;
    root.addEventListener?.("dashboardmodern:legacy-ready", () => {
      installOwners();
      synchronizeLightAlerts();
    });
    doc.addEventListener(
      "click",
      (event) => {
        if (event.target?.closest?.(".ed-tab[data-tab='luci'],.ed-tab[data-tab='avvisi']"))
          root.queueMicrotask?.(() => {
            installOwners();
            synchronizeLightAlerts();
            normalizeAlertEditorDom();
          });
      },
      true
    );
  }
  state.installed = true;
}
if (doc?.readyState === "loading")
  doc.addEventListener("DOMContentLoaded", installLightsAlertsSection, { once: true });
else senzaCadere(installLightsAlertsSection);

// src/sections/lo-stile-dei-riquadri.js
var CHI_SI_FA_BIANCO = "div,span,b,strong,label,p,h1,h2,h3,h4,em,output";
var COME_SI_FA_BIANCO = "color:#fff!important;text-shadow:0 1px 2px rgba(0,0,0,.45)";
var IL_TESTO_SI_FA_BIANCO = `.dm-rq-fondo :where(${CHI_SI_FA_BIANCO}):not(button *,button,select *,input,[class*="pill"],[class*="pill"] *,[class*="badge"] *,[class*="chip"] *,[class*="flag"],[class*="tag"]){${COME_SI_FA_BIANCO}}`;
var IL_TESTO_SI_FA_BIANCO_SENZA_ANTENATI = `.dm-rq-fondo{--dm-rq-bianco:1}
.dm-rq-fondo :is([class*="pill"],[class*="badge"],[class*="chip"]){--dm-rq-bianco:0}
@container style(--dm-rq-bianco:1){.dm-rq-fondo :where(${CHI_SI_FA_BIANCO}):not(button *,button,select *,input,[class*="pill"],[class*="flag"],[class*="tag"]){${COME_SI_FA_BIANCO}}}`;
var STILE_DEI_RIQUADRI = `
.dm-rq{position:relative;isolation:isolate;overflow:hidden;container-type:inline-size;box-sizing:border-box;
  border-radius:22px;background:#0b1220;color:#fff;text-align:left;
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.08),0 1px 1px rgba(15,23,42,.06),0 14px 28px -18px rgba(15,23,42,.6);
  transition:box-shadow .25s ease}
button.dm-rq{border:0;padding:0;margin:0;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.dm-rq>.dm-rq-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;margin:0;padding:0;border:0;max-width:none;
  pointer-events:none;user-select:none;-webkit-user-drag:none;transition:filter .35s ease,transform .35s ease}
.dm-rq:not(.on):not(.is-on)>.dm-rq-img{filter:grayscale(.75) brightness(.8) contrast(.95)}
.dm-rq:is(.on,.is-on)>.dm-rq-img{filter:saturate(1.1) brightness(1.04)}
.dm-rq::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;opacity:1;
  background:linear-gradient(to top,rgba(4,9,20,.9) 0%,rgba(4,9,20,.74) 24%,rgba(4,9,20,.3) 44%,rgba(4,9,20,0) 60%),
             linear-gradient(to bottom,rgba(4,9,20,.42) 0%,rgba(4,9,20,0) 26%)}
.dm-rq::after{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s ease;
  background:radial-gradient(120% 55% at 50% 112%,color-mix(in srgb,var(--acc,#0ea5e9) 55%,transparent),transparent 70%);mix-blend-mode:screen}
.dm-rq:is(.on,.is-on)::after{opacity:1}
.dm-rq:is(.on,.is-on){box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--acc,#0ea5e9) 90%,#fff),0 0 0 4px color-mix(in srgb,var(--acc,#0ea5e9) 22%,transparent),0 18px 38px -12px color-mix(in srgb,var(--acc,#0ea5e9) 75%,transparent)}
.dm-rq .dm-rq-alto{position:absolute;z-index:1;top:clamp(7px,4.4cqi,14px);left:clamp(7px,4.4cqi,14px);right:clamp(7px,4.4cqi,14px);display:flex;align-items:center;gap:8px;min-height:0}
.dm-rq .dm-rq-basso{position:absolute;z-index:1;left:clamp(10px,6cqi,18px);right:clamp(8px,5.5cqi,16px);bottom:clamp(9px,5.2cqi,14px);display:block;min-width:0}
.dm-rq .dm-rq-nome{font-family:Oswald,Inter,system-ui,sans-serif;font-weight:500;font-size:clamp(15px,9.4cqi,30px);line-height:1.06;letter-spacing:.005em;color:#fff;
  text-shadow:0 1px 2px rgba(0,0,0,.45);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;text-transform:none;margin:0}
.dm-rq .dm-rq-stato{margin-top:clamp(3px,2cqi,6px);display:flex;align-items:center;gap:6px;min-width:0;font-size:clamp(9.5px,4.7cqi,12px);font-weight:800;letter-spacing:.08em;text-transform:uppercase;
  color:rgba(255,255,255,.8);white-space:nowrap;overflow:hidden;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.dm-rq .dm-rq-stato>span{overflow:hidden;text-overflow:ellipsis;min-width:0;color:inherit;font:inherit;letter-spacing:inherit;text-transform:inherit}
.dm-rq .dm-rq-stato>span:empty{display:none}
.dm-rq .dm-rq-stato>.dm-rq-val:not(:empty)::before{content:"· "}
.dm-rq .dm-rq-stato>i{flex:none;width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.45)}
.dm-rq:is(.on,.is-on) .dm-rq-stato{color:color-mix(in srgb,var(--acc,#0ea5e9) 45%,#fff)}
.dm-rq:is(.on,.is-on) .dm-rq-stato>i{background:color-mix(in srgb,var(--acc,#0ea5e9) 60%,#fff);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc,#0ea5e9) 35%,transparent),0 0 10px var(--acc,#0ea5e9)}
/* I comandi in vetro: si leggono su qualunque foto. */
.dm-rq .dm-rq-int{margin:0 0 0 auto;flex:none;box-sizing:border-box;display:flex;align-items:center;justify-content:flex-start;padding:3px;
  width:clamp(34px,19.5cqi,54px);height:clamp(21px,11.9cqi,32px);border:0;border-radius:999px;cursor:pointer;
  background:rgba(15,23,42,.42);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.3);transition:background .2s ease}
.dm-rq .dm-rq-int>i{display:block;height:100%;aspect-ratio:1;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.35)}
.dm-rq .dm-rq-int.on,.dm-rq.is-on .dm-rq-int[data-dm-lucip-toggle],.dm-rq.on .dm-rq-int.dm-rq-segue{justify-content:flex-end;background:var(--acc,#0ea5e9);box-shadow:inset 0 0 0 1px rgba(255,255,255,.35),0 0 14px color-mix(in srgb,var(--acc,#0ea5e9) 70%,transparent)}
.dm-rq .dm-rq-int svg{display:none}
.dm-rq .dm-rq-tasto{margin:0 0 0 auto;flex:none;display:inline-flex;align-items:center;gap:6px;height:clamp(23px,13.5cqi,36px);padding:0 clamp(9px,6cqi,18px);border:0;border-radius:999px;cursor:pointer;
  font:inherit;font-size:clamp(10.5px,5.6cqi,15px);font-weight:800;color:#fff;white-space:nowrap;
  background:rgba(15,23,42,.42);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--acc,#0ea5e9) 70%,rgba(255,255,255,.4))}
.dm-rq .dm-rq-tasto>b{width:8px;height:8px;border-radius:50%;background:var(--acc,#0ea5e9);box-shadow:0 0 8px var(--acc,#0ea5e9)}
.dm-rq .dm-rq-foto{flex:none;display:grid;place-items:center;width:clamp(20px,10cqi,26px);height:clamp(20px,10cqi,26px);border-radius:8px;
  background:rgba(15,23,42,.42);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
.dm-rq:focus-visible{outline:3px solid color-mix(in srgb,var(--acc,#0ea5e9) 70%,#fff);outline-offset:2px}
/* Piu' tasti in vetro: ON e OFF, ▲ ■ ▼, il meno e il piu' del clima. Alti
 * almeno quanto un dito anche nel riquadro piu' piccolo. */
.dm-rq .dm-rq-due{margin:0 0 0 auto;flex:none;display:flex;gap:clamp(4px,2.4cqi,8px)}
.dm-rq .dm-rq-dt{flex:none;box-sizing:border-box;display:inline-grid;place-items:center;min-width:clamp(34px,17cqi,62px);height:clamp(30px,14cqi,44px);padding:0 clamp(6px,3.4cqi,12px);
  border:0;border-radius:999px;cursor:pointer;font:inherit;font-size:clamp(11px,5.2cqi,15px);font-weight:900;letter-spacing:.06em;color:#fff;white-space:nowrap;
  background:rgba(15,23,42,.46);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.32);transition:background .2s ease,transform .1s ease}
.dm-rq .dm-rq-dt:active{transform:scale(.95)}
.dm-rq .dm-rq-alto>.dm-rq-acceso{margin-left:auto}
.dm-rq .dm-rq-dt:disabled{opacity:.4;cursor:default}
.dm-rq .dm-rq-dt.si,.dm-rq .dm-rq-dt-on.si{background:linear-gradient(135deg,#fbbf24,#f59e0b);color:#1f2937;box-shadow:0 0 16px -2px #f59e0bcc}
.dm-rq .dm-rq-dt-off.si{background:rgba(255,255,255,.34);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.6)}
.dm-rq .dm-rq-dt.dm-rq-acceso.si{background:var(--acc,#0ea5e9);color:#fff;box-shadow:0 0 14px color-mix(in srgb,var(--acc,#0ea5e9) 70%,transparent)}
.dm-rq .dm-rq-dt.premuto{outline:2px solid #fff;outline-offset:2px}
/* La fila dei comandi sul velo, sotto lo stato: il modo, il meno, i gradi, il
 * piu'; la barra della luminosita'. */
.dm-rq .dm-rq-comandi{margin-top:clamp(5px,3cqi,10px);display:flex;flex-wrap:wrap;align-items:center;gap:clamp(4px,2.4cqi,8px);min-width:0}
.dm-rq .dm-rq-gradi{margin-left:auto;display:inline-flex;align-items:center;gap:clamp(4px,2.4cqi,8px)}
.dm-rq .dm-rq-gradi>b{min-width:2.6em;text-align:center;font-family:Oswald,Inter,sans-serif;font-weight:500;font-size:clamp(17px,9cqi,30px);line-height:1;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.dm-rq .dm-rq-estremo{flex:1 1 100%;display:flex;align-items:center;gap:8px;min-width:0}
.dm-rq .dm-rq-estremo>i{font-style:normal;font-size:clamp(10px,4.6cqi,12px);font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:color-mix(in srgb,var(--est,#fff) 55%,#fff)}
.dm-rq .dm-rq-modo{min-width:0;letter-spacing:.02em}
.dm-rq .dm-rq-barra{flex:1 1 100%;min-width:0}
/* Una lettura (un sensore che dice un numero): il numero grande sul velo,
 * l'immagine sempre a colori — «spento» non vuol dire niente per una
 * batteria al 76 %. */
.dm-rq.dm-rq-lettura:not(.on):not(.is-on)>.dm-rq-img{filter:saturate(1.05)}
.dm-rq.dm-rq-lettura .dm-rq-stato{font-family:Oswald,Inter,sans-serif;font-weight:500;font-size:clamp(17px,10cqi,34px);letter-spacing:.01em;text-transform:none;color:#fff}
.dm-rq.dm-rq-lettura .dm-rq-stato>i{display:none}
/* L'immagine di fondo di una card che non e' un riquadro con l'immagine (le
 * card del guscio, le strisce del mixer): la foto sotto, un velo scuro sopra,
 * e la card con tutti i suoi comandi al suo posto, in chiaro. */
.dm-rq-fondo{position:relative;isolation:isolate;overflow:hidden}
.dm-rq-fondo>.dm-rq-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;margin:0;padding:0;border:0;max-width:none;pointer-events:none;user-select:none;-webkit-user-drag:none}
.dm-rq-fondo>.dm-rq-velo{position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;
  background:linear-gradient(to top,rgba(4,9,20,.86) 0%,rgba(4,9,20,.58) 42%,rgba(4,9,20,.3) 100%)}
/* Il testo si fa bianco; i tasti tengono il loro vestito (e il loro stato,
 * acceso o spento), col vetro dietro perche' si stacchino dalla foto. */
.dm-rq-fondo{color:#fff}
${IL_TESTO_SI_FA_BIANCO}
.dm-rq-fondo :where(button){-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
/* Le tessere della Home sono un <button>, e la regola qui sopra lascia
 * stare quello che sta dentro i bottoni: il nome e il numero restavano nei
 * colori della tessera chiara, quasi neri sul disegno (#287: «c'è poco
 * contrasto, e sui dispositivi sono troppo piccole»). Qui: bianchi, con
 * un'ombra che li stacca, un velo scuro anche in alto dove sta il nome, e la
 * riga sotto un poco piu' grande e piena. */
#dm-widgets .dm-tile.dm-rq-fondo :where(.dm-tile-label,.dm-tile-value,.dm-tile-value *,.dm-tile-val,.dm-tile-unit,.dm-tile-misura,.dm-tile-testo,.dm-tile-caption,.dm-tile-caption *,.dm-tile-sotto,.dm-tile-sotto *,.dm-tile-scroll,.dm-tile-scroll *){color:#fff!important;-webkit-text-fill-color:#fff;opacity:1!important;text-shadow:0 1px 3px rgba(0,0,0,.7),0 0 1px rgba(0,0,0,.6)}
#dm-widgets .dm-tile.dm-rq-fondo :is(.dm-tile-scroll,.dm-tile-caption,.dm-tile-sotto){font-size:max(13px,1em);font-weight:700}
#dm-widgets .dm-tile.dm-rq-fondo>.dm-rq-velo{background:linear-gradient(to bottom,rgba(4,9,20,.62) 0%,rgba(4,9,20,.42) 45%,rgba(4,9,20,.82) 100%)}
/* Lo stesso guaio sulle card della Temperatura con la foto della stanza
 * (#294: «i dati che mostra sono troppo scuri e non si capiscono»): il foglio
 * della Temperatura scrive nome, gradi e umidita' coi colori della card chiara
 * e con un selettore piu' forte di quello qui sopra. Qui vincono: bianchi. */
#temp-grid .temp-card.dm-rq-fondo :where(.cp-name,.cp-temp-current,.cp-temp-current-lbl,.cp-temp-target .lbl,.cp-temp-target .val,.dm-temp-fuori-nota){color:#fff!important;-webkit-text-fill-color:#fff;opacity:1!important;text-shadow:0 1px 3px rgba(0,0,0,.7),0 0 1px rgba(0,0,0,.6)}
#temp-grid .temp-card.dm-rq-fondo .cp-temp-current::after{color:rgba(255,255,255,.8)!important}
#temp-grid .temp-card.dm-rq-fondo>.dm-rq-velo{background:linear-gradient(to bottom,rgba(4,9,20,.62) 0%,rgba(4,9,20,.48) 45%,rgba(4,9,20,.84) 100%)}
/* E sulle stanze in Home (#348): il nome, i gradi, l'umidita' e la
 * didascalia sono <i> e <small>, che la regola generale non prende. */
.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-nome,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-gradi,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-grado,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-umido,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-didascalia{color:#fff!important;-webkit-text-fill-color:#fff;opacity:1!important;text-shadow:0 1px 3px rgba(0,0,0,.7),0 0 1px rgba(0,0,0,.6)}
.dm-stanza-plancia.dm-rq-fondo>.dm-rq-velo{background:linear-gradient(to bottom,rgba(4,9,20,.62) 0%,rgba(4,9,20,.42) 45%,rgba(4,9,20,.82) 100%)}
/* E vincono anche sul nuovo aspetto, che riporta nomi e numeri al colore
 * del testo con selettori ancora piu' forti: «Luci» grigio sul disegno della
 * tessera, l'umidita' quasi nera sulla foto della stanza. Una regola
 * importante dentro un livello batte tutte quelle importanti fuori dai
 * livelli, qualunque sia il selettore. Le regole qui sopra restano per i
 * browser che i livelli non li conoscono. */
@layer dm-sopra-la-foto{
#dm-widgets .dm-tile.dm-rq-fondo :where(.dm-tile-label,.dm-tile-value,.dm-tile-value *,.dm-tile-val,.dm-tile-unit,.dm-tile-misura,.dm-tile-testo,.dm-tile-caption,.dm-tile-caption *,.dm-tile-sotto,.dm-tile-sotto *,.dm-tile-scroll,.dm-tile-scroll *),
#temp-grid .temp-card.dm-rq-fondo :where(.cp-name,.cp-temp-current,.cp-temp-current-lbl,.cp-temp-target .lbl,.cp-temp-target .val,.dm-temp-fuori-nota),
.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-nome,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-gradi,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-grado,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-umido,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-didascalia{color:#fff!important;-webkit-text-fill-color:#fff!important;opacity:1!important}
}

/* La vasca con la sua foto: il disegno della piscina lascia il posto alla
 * foto, e restano le scritte dello stato. */
.dm-pool-stage.dm-rq-fondo>:is(.dm-pool-sky,.dm-pool-sun,.dm-pool-hedge,.dm-pool-plant,.dm-pool-deck,.dm-pool-lounger,.dm-pool-parasol,.dm-pool-basin){visibility:hidden}

/* I Dispositivi della Home: la card del guscio col vestito nuovo. */
html body .dev-card.dm-rq{padding:0;border:0;aspect-ratio:1;background:#0b1220}
html body .dev-card.dm-rq.on,html body.dark-theme .dev-card.dm-rq.on{background:#0b1220;border:0}
html body .dev-card.dm-rq .dm-rq-stato .dev-st{font-size:inherit;letter-spacing:inherit;color:inherit;font-weight:inherit}
html body .dev-card.dm-rq .dm-rq-stato .dev-val{font:inherit;color:inherit;margin:0}
/* Lo stato e la lettura su due righe: in una sola la wallbox diceva
 * «IN FUNZI… · 4,20 KW · 7…», e non si leggeva ne' l'uno ne' l'altra. */
html body .dev-card.dm-rq .dm-rq-stato{flex-wrap:wrap;row-gap:2px}
html body .dev-card.dm-rq .dm-rq-stato>.dev-val{flex:1 0 100%;padding-left:13px;text-transform:none;letter-spacing:.02em}
html body .dev-card.dm-rq .dm-rq-stato>.dev-val::before{content:none}

/* I Dispositivi SENZA immagine, accesi, col tema scuro.
 *
 * Il guscio veste la card accesa d'azzurro chiaro (#e0f2fe → #bae6fd), e la
 * versione notturna l'ha scritta sotto «body.dark-theme»: una classe che
 * nessuno mette piu', perche' il tema scuro della plancia e'
 * «html[data-theme="dark"]». Cosi' la card accesa restava azzurro chiaro
 * anche al buio, col nome in «var(--text)» — quasi bianco — sopra: «Luce
 * scale» non si leggeva. Qui la card accesa al buio fa come le altre card
 * accese della plancia (le luci, le prese): il fondo scuro della carta con
 * l'alone del colore della sezione, il bordo acceso, il testo chiaro. Col tema
 * chiaro non cambia niente: queste righe vivono solo sotto l'attributo. */
html[data-theme="dark"] .dev-card.on:not(.dm-rq){border-color:color-mix(in srgb,#0ea5e9 60%,transparent);
  background:radial-gradient(120% 90% at 100% 0%,color-mix(in srgb,#0ea5e9 26%,transparent) 0%,transparent 62%),linear-gradient(150deg,color-mix(in srgb,#0ea5e9 16%,var(--card-bg,#141e34)),var(--card-bg,#141e34) 62%);
  box-shadow:0 0 0 1px color-mix(in srgb,#0ea5e9 22%,transparent),0 14px 30px -16px color-mix(in srgb,#0ea5e9 60%,transparent)}
html[data-theme="dark"] .dev-card.on:not(.dm-rq) .dev-nm,html[data-theme="dark"] .dev-card.on:not(.dm-rq) .dev-val{color:var(--text,#e6edf7)}
html[data-theme="dark"] .dev-card.on:not(.dm-rq) .dev-st{color:#7dd3fc}
html[data-theme="dark"] .dev-card.on:not(.dm-rq) .dev-pwr{background:rgba(14,165,233,.2);color:#7dd3fc;box-shadow:inset 0 0 0 1px rgba(125,211,252,.35)}

/* Le prese con l'immagine: larghe come le altre card della griglia, e alte
 * abbastanza per la foto. Non portano la classe della card delle luci: il suo
 * vestito (il bordo, il fondo, la striscia in basso) e' suo, e qui se ne
 * mette un altro. */
.dm-rq.dm-lucip-rq{display:block;width:100%;aspect-ratio:16/9;min-height:150px}
.dm-rq.dm-lucip-rq[data-dm-lucip-available="false"]{opacity:.55}
/* ── il blocco «Immagine» degli editor ── */
.dm-rqi{--rqi-bordo:var(--divider-color,#dbe4ee);--rqi-carta:var(--card-bg,var(--card-background-color,#fff));--rqi-testo:var(--text,var(--primary-text-color,#0f172a));--rqi-tenue:var(--text-dim,var(--secondary-text-color,#64748b));
  grid-column:1/-1;min-width:0;max-width:100%;display:grid;gap:12px;margin:10px 0 4px;padding:14px;border-radius:18px;border:1px solid var(--rqi-bordo);color:var(--rqi-testo);
  background:linear-gradient(180deg,color-mix(in srgb,var(--rqi-carta) 96%,#0ea5e9),var(--rqi-carta));text-align:left}
.dm-rqi *{box-sizing:border-box}
.dm-rqi-testa{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.dm-rqi-testa h3{margin:0;font-family:Oswald,Inter,sans-serif;font-weight:700;font-size:18px;letter-spacing:.04em;text-transform:uppercase}
.dm-rqi-testa small{margin-left:auto;font-size:12px;color:var(--rqi-tenue);font-weight:600}
.dm-rqi-due{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:10px}
.dm-rqi>*,.dm-rqi-crop>*,.dm-rqi-due>*{min-width:0}
.dm-rqi-big{display:flex;align-items:center;gap:12px;width:100%;padding:11px 13px;border-radius:14px;border:1px solid var(--rqi-bordo);background:var(--rqi-carta);color:inherit;font:inherit;text-align:left;cursor:pointer;
  box-shadow:0 6px 14px -12px rgba(15,23,42,.5)}
.dm-rqi-big:hover,.dm-rqi-big:focus-within,.dm-rqi-big[aria-expanded="true"]{border-color:#0ea5e9;box-shadow:0 0 0 3px rgba(14,165,233,.15)}
.dm-rqi-big>.dm-rqi-ic{flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:color-mix(in srgb,#0ea5e9 14%,var(--rqi-carta));color:#0369a1}
.dm-rqi-big>.dm-rqi-ic.viola{background:color-mix(in srgb,#8b5cf6 14%,var(--rqi-carta));color:#6d28d9}
.dm-rqi-big b{display:block;font-size:14px;font-weight:800}
.dm-rqi-big small{display:block;margin-top:2px;font-size:11.5px;font-weight:600;color:var(--rqi-tenue)}
.dm-rqi-big input[type=file]{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.dm-rqi-big{position:relative}
.dm-rqi-stato{display:block;font-size:12px;font-weight:700;color:var(--rqi-tenue)}
.dm-rqi-stato:empty{display:none}
.dm-rqi-stato[data-tipo="errore"]{color:#b91c1c}
.dm-rqi-sub{font-size:11px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:var(--rqi-tenue);margin:2px 2px 0}
.dm-rqi-cerca{width:100%;height:38px;padding:0 12px;border-radius:12px;border:1px solid var(--rqi-bordo);background:var(--rqi-carta);color:inherit;font:inherit;font-size:13.5px}
.dm-rqi-griglia{display:grid;gap:10px}
.dm-rqi-pollici{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(86px,100%),1fr));gap:8px}
.dm-rqi-pollice{position:relative;aspect-ratio:1;padding:0;border:0;border-radius:12px;overflow:hidden;cursor:pointer;background:#0b1220;box-shadow:inset 0 0 0 1px rgba(15,23,42,.1)}
.dm-rqi-pollice img{display:block;width:100%;height:100%;object-fit:cover}
.dm-rqi-pollice span{position:absolute;left:0;right:0;bottom:0;padding:12px 6px 5px;font-size:10.5px;font-weight:800;color:#fff;text-align:left;
  background:linear-gradient(to top,rgba(4,9,20,.85),transparent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dm-rqi-pollice.si{box-shadow:0 0 0 3px #0ea5e9}
.dm-rqi-pollice:focus-visible{outline:3px solid #0ea5e9;outline-offset:2px}
.dm-rqi-vuoto{font-size:12.5px;color:var(--rqi-tenue);font-weight:600;padding:6px 2px}
.dm-rqi-crop{display:grid;grid-template-columns:minmax(0,1fr) 190px;gap:14px;align-items:start}
@media (max-width:640px){.dm-rqi-crop{grid-template-columns:minmax(0,1fr)}}
.dm-rqi-tela{position:relative;width:100%;max-height:300px;margin:0 auto;border-radius:14px;overflow:hidden;background:#0b1220;touch-action:none;cursor:grab;user-select:none}
.dm-rqi-tela:active{cursor:grabbing}
.dm-rqi-tela:focus-visible{outline:3px solid #0ea5e9;outline-offset:2px}
.dm-rqi-tela>img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;-webkit-user-drag:none}
.dm-rqi-cornice{position:absolute;border-radius:12px;box-shadow:0 0 0 2px #fff,0 0 0 9999px rgba(2,6,23,.58);pointer-events:none;
  background:linear-gradient(90deg,transparent calc(33.3% - .5px),rgba(255,255,255,.35) calc(33.3% - .5px) calc(33.3% + .5px),transparent 0 calc(66.6% - .5px),rgba(255,255,255,.35) calc(66.6% - .5px) calc(66.6% + .5px),transparent 0),
             linear-gradient(180deg,transparent calc(33.3% - .5px),rgba(255,255,255,.35) calc(33.3% - .5px) calc(33.3% + .5px),transparent 0 calc(66.6% - .5px),rgba(255,255,255,.35) calc(66.6% - .5px) calc(66.6% + .5px),transparent 0)}
.dm-rqi-mano{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);padding:5px 10px;border-radius:10px;background:rgba(15,23,42,.6);color:#fff;font-size:11.5px;font-weight:700;white-space:nowrap;pointer-events:none}
.dm-rqi-lato{display:grid;gap:10px;align-content:start}
.dm-rqi-seg{display:flex;gap:3px;padding:3px;border-radius:11px;background:color-mix(in srgb,var(--rqi-testo) 7%,var(--rqi-carta))}
.dm-rqi-seg button{flex:1;padding:7px 4px;border:0;border-radius:9px;background:none;color:var(--rqi-tenue);font:inherit;font-size:12px;font-weight:800;cursor:pointer}
.dm-rqi-seg button.si{background:var(--rqi-carta);color:var(--rqi-testo);box-shadow:0 1px 3px rgba(15,23,42,.15)}
.dm-rqi-zoom{display:grid;gap:6px}
.dm-rqi-zoom span{display:flex;justify-content:space-between;font-size:11px;font-weight:800;color:var(--rqi-tenue);text-transform:uppercase;letter-spacing:.06em}
.dm-rqi-zoom b{color:var(--rqi-testo)}
.dm-rqi-zoom input{width:100%;accent-color:#0ea5e9}
.dm-rqi-anteprima{display:grid;justify-items:center}
.dm-rqi-anteprima .dm-rq{width:100%;max-width:190px;border-radius:18px}
.dm-rqi-mini{font-size:11.5px;line-height:1.45;color:var(--rqi-tenue);font-weight:600}
.dm-rqi-azioni{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.dm-rqi-togli{height:36px;padding:0 14px;border-radius:12px;border:1.5px solid #fecaca;background:#fff5f5;color:#b91c1c;font:inherit;font-size:13px;font-weight:800;cursor:pointer}
.dm-rqi-nota{display:flex;gap:12px;align-items:flex-start;padding:11px 13px;border-radius:14px;background:color-mix(in srgb,#22c55e 10%,var(--rqi-carta));border:1px solid color-mix(in srgb,#22c55e 35%,transparent);color:inherit}
.dm-rqi-nota>.dm-rqi-ic{flex:none;width:28px;height:28px;border-radius:9px;display:grid;place-items:center;background:color-mix(in srgb,#22c55e 22%,var(--rqi-carta));color:#15803d}
.dm-rqi-nota b{display:block;font-size:13px;font-weight:800}
.dm-rqi-nota small{display:block;margin-top:2px;font-size:11.5px;line-height:1.45;font-weight:600;color:var(--rqi-tenue)}

/* La scheda dei Dispositivi nella Home del Config. */
.dm-rq-dispositivi{margin-top:18px}
.dm-rq-dispositivi .dm-rq-riga{align-items:center}
.dm-rq-dispositivi .dm-rq-pollicino{flex:none;width:40px;height:40px;border-radius:10px;overflow:hidden;display:grid;place-items:center;font-size:20px;background:color-mix(in srgb,var(--text,#0f172a) 6%,transparent)}
.dm-rq-dispositivi .dm-rq-pollicino img{width:100%;height:100%;object-fit:cover;display:block}
.dm-rq-dispositivi .dm-rq-apri{flex:none;height:34px;padding:0 12px;border-radius:11px;border:1px solid var(--divider-color,#dbe4ee);background:var(--card-bg,#fff);color:inherit;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer}
.dm-rq-dispositivi .dm-rq-apri[aria-expanded="true"]{border-color:#0ea5e9;color:#0369a1}
/* Sul telefono, con l'interruttore accanto, il tasto dice solo 🖼️: il nome
 * della stanza ha bisogno di quel posto per leggersi intero. */
@media (max-width:600px){.dm-rq-card-pannello .dm-rq-apri{padding:0 10px}.dm-rq-card-pannello .dm-rq-apri-testo{display:none}}
#ed-body .dm-rq-dispositivi .dm-rq-riga .ed-row-main{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:1px;min-width:0;flex:1 1 auto}
#ed-body .dm-rq-dispositivi .dm-rq-riga .ed-row-new,#ed-body .dm-rq-dispositivi .dm-rq-riga .ed-row-old{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#ed-body .dm-rq-card-pannello .dm-rq-mostra{display:inline-flex;align-items:center;flex:none;margin:0 2px 0 0;cursor:pointer}
#ed-body .dm-rq-card-pannello .dm-rq-mostra input{appearance:none;-webkit-appearance:none;position:relative;width:40px!important;height:24px!important;margin:0;padding:0!important;border:0!important;border-radius:999px!important;background:#94a3b8!important;transition:background .15s;cursor:pointer}
#ed-body .dm-rq-card-pannello .dm-rq-mostra input::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .15s}
#ed-body .dm-rq-card-pannello .dm-rq-mostra input:checked{background:#0ea5e9!important}
#ed-body .dm-rq-card-pannello .dm-rq-mostra input:checked::after{transform:translateX(16px)}
#ed-body .dm-rq-card-pannello .dm-rq-mostra input:focus-visible{outline:3px solid color-mix(in srgb,var(--accent,#3b82f6) 35%,transparent);outline-offset:2px}
#ed-body .dm-rq-card-pannello .dm-rq-riga[data-dm-rq-stato="spenta"] .dm-rq-pollicino{filter:grayscale(1);opacity:.55}
.dm-rq-card-pannello .dm-rq-sub-titolo{margin:16px 2px 6px;font-size:11px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:var(--text-dim,#64748b)}
`;
function stileDeiRiquadri({ domandeDiStile = false } = {}) {
  return domandeDiStile ? STILE_DEI_RIQUADRI.replace(IL_TESTO_SI_FA_BIANCO, IL_TESTO_SI_FA_BIANCO_SENZA_ANTENATI) : STILE_DEI_RIQUADRI;
}
var CHIAVE_DELLE_DOMANDE = "dm_rq_domande_di_stile";
function capisceLeDomandeDiStile(scope = globalThis) {
  const documento = scope.document;
  if (!documento?.createElement || typeof scope.getComputedStyle !== "function") return false;
  const browser = String(scope.navigator?.userAgent || "");
  try {
    const saputo = JSON.parse(scope.localStorage?.getItem(CHIAVE_DELLE_DOMANDE) || "null");
    if (saputo && saputo.browser === browser) return saputo.si === true;
  } catch (_errore) {
  }
  let si = false;
  try {
    const prova = documento.createElement("div");
    prova.setAttribute("aria-hidden", "true");
    prova.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;--dm-rq-prova:1";
    const foglio = documento.createElement("style");
    foglio.textContent = "@container style(--dm-rq-prova:1){.dm-rq-prova-dentro{--dm-rq-prova-esito:1}}";
    const dentro = documento.createElement("i");
    dentro.className = "dm-rq-prova-dentro";
    prova.append(foglio, dentro);
    (documento.body || documento.documentElement).append(prova);
    si = scope.getComputedStyle(dentro).getPropertyValue("--dm-rq-prova-esito").trim() === "1";
    prova.remove();
  } catch (_errore) {
    si = false;
  }
  try {
    scope.localStorage?.setItem(CHIAVE_DELLE_DOMANDE, JSON.stringify({ browser, si }));
  } catch (_errore) {
  }
  return si;
}
function installaLoStileDeiRiquadri() {
  if (!doc?.head || doc.getElementById("dm-riquadri-con-immagine-style")) return false;
  return installStyle(
    "dm-riquadri-con-immagine-style",
    stileDeiRiquadri({ domandeDiStile: capisceLeDomandeDiStile() })
  );
}

// src/core/energy-writer.js
var queue = Promise.resolve();
var inFlight = 0;
var clean4 = (value) => String(value ?? "").trim();
var ENERGY_SEMANTICS_FLOOR = 3;
var keptSemanticsVersion = (metadata) => Math.max(Number(metadata?.semantics_version) || 0, ENERGY_SEMANTICS_FLOOR);
var withSemantics = (model) => ({
  ...model.metadata || {},
  semantics_version: keptSemanticsVersion(model.metadata)
});
var energyWriteInFlight = () => inFlight > 0;
async function write(task) {
  inFlight += 1;
  try {
    await task();
  } finally {
    inFlight -= 1;
  }
}
function queueEnergyWrite(task) {
  const run = () => task();
  queue = queue.then(run, run);
  return queue;
}
function flushEnergyWrites() {
  return queue.then(
    () => void 0,
    () => void 0
  );
}
function scriviNellImpianto(model, plantId, muta) {
  const lista = plantList(model);
  const impianto = pickPlant(lista, plantId);
  if (!impianto || impianto.id === PRIMO_IMPIANTO) {
    muta(model);
    return model;
  }
  muta(impianto);
  return storedPlants(
    lista.map((voce) => voce.id === impianto.id ? impianto : voce),
    model
  );
}
function persistEnergyFields(store, updates = [], plantId = "") {
  const changes = (Array.isArray(updates) ? updates : []).filter(
    (entry) => Array.isArray(entry) && clean4(entry[0]) && clean4(entry[1])
  );
  if (!changes.length) return Promise.resolve();
  return queueEnergyWrite(
    () => write(async () => {
      if (!store?.getSection || !store?.replaceSection) return;
      const salvato = store.getSection("energy") || {};
      const model = scriviNellImpianto(salvato, plantId, (bersaglio) => {
        for (const [group, key, value] of changes) {
          bersaglio[group] = { ...bersaglio[group] || {} };
          bersaglio[group][key] = clean4(value);
        }
      });
      model.metadata = withSemantics(model);
      await store.replaceSection("energy", model);
    })
  );
}
var persistEnergyField = (store, group, key, value, plantId = "") => persistEnergyFields(store, [[group, key, value]], plantId);
function persistIlFotovoltaico(store, acceso) {
  return queueEnergyWrite(
    () => write(async () => {
      if (!store?.getSection || !store?.replaceSection) return;
      const model = conIlFotovoltaico(store.getSection("energy") || {}, acceso);
      model.metadata = withSemantics(model);
      await store.replaceSection("energy", model);
    })
  );
}
function persistSignedSource(store, group, signed, plantId = "") {
  return queueEnergyWrite(
    () => write(async () => {
      if (!store?.getSection || !store?.replaceSection) return;
      const salvato = store.getSection("energy") || {};
      const model = scriviNellImpianto(salvato, plantId, (bersaglio) => {
        bersaglio[group] = { ...bersaglio[group] || {} };
        const entities = Object.entries(signed || {}).filter(
          ([key, value]) => key !== "positive" && clean4(value)
        );
        const verso = clean4(signed?.positive);
        if (!entities.length && !verso) delete bersaglio[group].signed;
        else
          bersaglio[group].signed = {
            ...Object.fromEntries(entities.map(([key, value]) => [key, clean4(value)])),
            positive: verso
          };
      });
      model.metadata = withSemantics(model);
      await store.replaceSection("energy", model);
    })
  );
}

// src/core/chiavi-di-configurazione.js
var CONFIG_KEYS_REVISION = 86;
var CONFIG_KEYS = Object.freeze([
  "dm_dashboard_state",
  "dm_schema_version",
  "cd_branding",
  "cd_sections",
  // La scelta fatta a mano sulle sezioni viaggia con la configurazione: se
  // resta su un solo dispositivo, gli altri se la riaccendono da soli.
  "cd_sections_manual",
  "cd_section_names",
  "cd_stanze",
  // Come si presenta una stanza aperta (#160): tessere o righe.
  "cd_stanze_vista",
  "cd_floors",
  "cd_floor_icons",
  "cd_cameras",
  "cd_rilevamenti",
  "cd_appliances",
  "cd_loads",
  "cd_devices",
  "cd_people",
  // Cosa sta accanto alle persone in Home (#175): una scelta della Home.
  "cd_people_accanto",
  // L'assistente di casa: le regolazioni e quello che ha imparato, per tutti.
  "cd_assistente",
  "cd_security_doors",
  // Quali modalita' della centrale si e' scelto di non vedere.
  "cd_antifurto_modi",
  // I tasti d'inserimento scritti a mano, per chi una centrale non ce l'ha
  // (#413): nome, icona, entita' da chiamare, dove leggere se e' inserita.
  "cd_antifurto_su_misura",
  // Quando l'antifurto su misura e' scattato: l'interruttore che lo dice, la
  // sirena e la zona.
  "cd_antifurto_scattato",
  "cd_todo",
  "cd_widgets",
  // In che ordine stanno i blocchi della Home: persone, widget, azioni, dispositivi.
  "cd_home_blocchi",
  // Le pastiglie di stato in cima alla Home si possono spegnere (#491): e'
  // una preferenza della casa, non del dispositivo — chi le spegne le vuole
  // spente sul telefono come sul tablet appeso al muro.
  "cd_home_pastiglie",
  // Il flusso dell'energia grande in Home (#460): la ragione per cui sta qui
  // e' scritta accanto alla revisione 80.
  "cd_home_flusso",
  // Quali stanze si vedono in plancia (#493): «it should also be possible to
  // choose which rooms or areas appear on the home screen». Quali stanze uno
  // vuole davanti e' una scelta della casa, non del dispositivo.
  "cd_home_stanze",
  // La riga sotto il meteo (#356): quali pastiglie si vedono, e da quale
  // contatto arriva la posta (#357).
  "cd_barra_casa",
  "cd_luci",
  "cd_luci_rooms",
  "cd_luci_order",
  // Le cose che si guardano e basta: la presa del frigo, quella del modem.
  "cd_solo_lettura",
  // Le prese: TV del salotto, Firestick, modem.
  "cd_prese",
  "cd_luci_room_order",
  // I sensori porta/finestra che parlano al contrario (#244): ON = chiuso.
  "cd_stati_invertiti",
  // Gli altri nodi del cluster (#470): «poter configurare piu' di un mini pc in
  // modo da monitorare piu' nodi, comodo per chi ha un cluster proxmox». La
  // scheda grande resta il computer su cui gira Home Assistant; qui stanno gli
  // altri, con le loro cinque entita' facoltative.
  "cd_nodi",
  /* Il citofono e la cassetta della posta (#449): chi apre il cancello, chi
   * suona, e i due sensori della cassetta. E' roba di casa — il cancello e' uno
   * solo — e chi la configura dal telefono la deve ritrovare dal computer. */
  "cd_citofono",
  "cd_posta_ritirata",
  "cd_posta_arrivata",
  // Le voci della parte Caldo del Clima (caldaia, pompe): lista libera.
  "cd_termico_caldo",
  // Se la pillola «Caldaia accesa» si mostra nella Home: di serie si'.
  "cd_caldaia_in_home",
  // I programmi rapidi della lavatrice: nome, entita', icona.
  "cd_lavatrice_programmi",
  // La card del Clima girata: grande l'ambiente, piccola la target.
  "cd_clima_inverti_card",
  // La stazione meteo con entita' proprie, dietro la sua casella.
  "cd_meteo_entita_proprie",
  "cd_clima_units",
  // Cosa accende il tasto Clima rapido: modalita', temperatura e ventola.
  "cd_clima_rapido",
  // Gli stessi passi, ma di OGNI unita': la cameretta a 24, il salone a 26.
  "cd_clima_rapido_unita",
  // Le entita' in evidenza: la tessera che tiene d'occhio sensori senza stanza.
  "cd_evidenza",
  "cd_scaldabagni",
  "cd_impianti_termici",
  "cd_caldaia",
  // Le stufe a pellet (#183): la quarta macchina della Gestione termica.
  "cd_stufe",
  // Gli impianti solari e quale di loro sta in pagina (#253 → più d'uno).
  "cd_solari",
  "cd_solare_scelto",
  // Le aree d'allarme e quale di loro il tastierino comanda (#285).
  "cd_centrali",
  "cd_centrale_scelta",
  // Come si vede l'energia in Home con più impianti: somma o una per impianto (#286).
  "cd_energia_tessere",
  /* Oltre quanti watt la tessera Energia si colora, e su quale dei due carichi
   * — casa o rete — si misura (#508). E' il limite del contratto o il consumo
   * che si vuole tenere d'occhio: vale per la casa, non per il tablet da cui
   * lo si e' scritto. */
  "cd_energia_soglia",
  "cd_bollette",
  // Gli Echo che dicono le notifiche (Alexa Media Player): quali, cosa, quando.
  "cd_alexa",
  // Le radio preferite della pagina Musica.
  "cd_radio",
  // La Salute: l'obiettivo dei passi, i sensori scelti, i nomi delle persone.
  "cd_salute",
  // Se il tocco su un'apertura chiede conferma (#275).
  "cd_porte_conferma",
  "cd_ups",
  // Sotto quanto una batteria e' da cambiare (#398): una soglia per tutta la
  // casa, non per questo dispositivo.
  "cd_batterie",
  /* Le soglie con cui si ricarica un tablet a muro (#408): quale batteria,
   * sotto quanto riparte, sopra quanto si ferma. Le entita' sono di casa e
   * la scelta pure: chi la fa dal telefono la vuole ritrovare sul tablet. */
  "cd_batterie_ricarica",
  /* Le stampanti (#469): l'entita' dello stato, e le cartucce quando non si
   * lasciano indovinare dal nome. */
  "cd_stampanti",
  "cd_calendari",
  // Le sezioni che si fa l'utente (#262): titolo, icona, e le entita' dentro.
  "cd_sezioni_mie",
  // Le entita' aggiunte a una pagina che c'e' gia' (#271): quale entita', su
  // quale scheda, con che nome e che icona.
  "cd_entita_mie",
  // I lettori multimediali (#269): quali casse ci sono e come si chiamano.
  "cd_media_player",
  // I sensori di fumo gia' visti: il rilevamento non li ripropone due volte.
  "cd_fumo_rilevato",
  "cd_ev_cars",
  "cd_ev_car_active",
  "cd_ev_visual",
  /* Il motore dichiarato da chi non ha nessun profilo auto (#326). E' una
   * scelta della plancia, come le caselle `dm.ev_*` a cui appartiene: chi la
   * fa sul telefono deve ritrovarla sul computer, o la pagina Auto racconta
   * due macchine diverse a seconda di dove la si guarda. */
  "cd_ev_motore",
  /* I prezzi dei distributori nella pagina Auto (#621): acceso o no, quale
   * carburante, quanto lontano, quali zone. Chi li sceglie sul telefono li
   * ritrova sul pannello. */
  "cd_carburanti",
  /* E la capacita' della batteria della stessa auto, per la stessa ragione: il
   * tempo di fine carica si conta da lei, e un numero scritto sul computer che
   * sul telefono non c'e' fa uscire due tempi diversi per la stessa carica. */
  "cd_ev_kwh",
  /* E se quel veicolo e' un'auto o una moto (#75). Non e' il motore — una moto
   * puo' essere elettrica o a benzina come un'automobile — ed e' della casa
   * allo stesso modo: il garage e' uno solo, e quello che c'e' dentro non
   * cambia col vetro da cui lo si guarda. */
  "cd_ev_mezzo",
  /* `cd_ev_image` e `cd_ev_image_plugged` non stanno piu' qui.
   *
   * Sono le due caselle da cui il disegno legge la foto dell'auto attiva: non
   * una configurazione, ma il disegno di adesso, ricavato dal profilo scelto su
   * *questo* dispositivo. Spedirle voleva dire che la configurazione condivisa
   * si portava dietro la foto dell'auto che era attiva altrove, e al ritorno la
   * riscriveva qui: si apriva la plancia, compariva la foto giusta — quella che
   * la semina aveva appena messo — e un istante dopo arrivava il salvataggio e
   * ci metteva l'altra vettura. Segnalato esattamente cosi', ed era esattamente
   * questo.
   *
   * Le foto viaggiano dove devono, dentro `cd_ev_cars`: ogni auto si porta le
   * sue, e ogni dispositivo disegna quella dell'auto che ha scelto lui. Chi
   * legge queste due chiavi da un salvataggio vecchio non le trova piu' nella
   * lista, quindi non vengono ne' lette ne' riscritte: restano dove sono senza
   * dare fastidio a nessuno. */
  "cd_visual_prefer_image",
  "cd_tapparelle",
  // Sotto che percentuale una tapparella conta come chiusa (#298).
  "cd_tapparelle_soglia",
  "cd_umidita_soglia",
  // Le allerte (#296): quali sensori guardare per terremoti, meteo, fulmini,
  // pollini, comfort e voli.
  "cd_allerte",
  // La raccolta differenziata (#293): i materiali e da dove si legge il ritiro.
  "cd_rifiuti",
  /* I varchi (#367, #377): quali contatti non contano, quali aggiungere a mano
   * e come si chiamano. Sono correzioni al rilevamento di casa, non del vetro:
   * il sensore del frigo etichettato «door» e' sbagliato su ogni dispositivo,
   * e il nome che gli si da' vale per tutti. */
  "cd_varchi",
  /* La presenza (#432): quali rilevatori di movimento non contano, quali
   * aggiungere a mano e come si chiamano. Stessa natura dei varchi — sono
   * correzioni al rilevamento di casa — e quindi stesso viaggio fra i
   * dispositivi. */
  "cd_presenza",
  /* Il verso della batteria (#434), in pensione dalla #435: adesso si dichiara
   * nella scheda Energia, accanto al sensore che descrive, e viaggia dentro il
   * modello. Nessuno lo scrive piu'; resta in elenco perche' e' quello che la
   * migrazione legge per travasarlo, e una configurazione ripristinata su un
   * altro dispositivo deve portarselo dietro fino a quel travaso. */
  "cd_batteria_verso",
  /* Le macchine del server e la rete (#382): quali sensori contano e come si
   * chiamano. Il server e' uno solo per tutta la casa, e il nome che si da' a
   * «pve_qemu_103» vale su ogni dispositivo che lo guarda. */
  "cd_macchine",
  /* La ventilazione meccanica (#371): le sue caselle sono entita' di casa, e
   * viaggiano fra i dispositivi come tutte le altre. */
  "cd_vmc",
  /* I deumidificatori (#205): l'humidifier di ogni macchina e le entita' che
   * le stanno accanto. Sono entita' di casa, e viaggiano come le altre. */
  "cd_deumidificatori",
  /* Assist (#360): quale assistente, se leggere la risposta ad alta voce, se
   * il tasto si vede. Sono preferenze della casa e non del vetro: chi accende
   * Assist dal computer se lo deve ritrovare sul telefono. */
  "cd_assist",
  // Gli animali di casa (#358): nome, foto e le entita' che li riguardano.
  "cd_animali",
  "cd_piscina",
  "cd_irrigazione",
  "cd_robot",
  "cd_energy_model",
  "cd_entity_overrides",
  "cd_quick_actions",
  "cd_muro",
  "cd_occhio",
  "cd_casa3d",
  "cd_navbar_order",
  // La barra a scomparsa o ferma e' una scelta della plancia, non del
  // dispositivo che l'ha fatta: chi la mette ferma sul telefono se la ritrova
  // ferma anche sul computer.
  "cd_navbar_mode",
  // E la lingua della plancia, per la stessa ragione (#350): «su PC avevo
  // settato italiano, da mobile invece e' rimasto inglese».
  "cd_lingua",
  "cd_energy_views",
  "cd_slot_labels",
  "cd_flow_nodes",
  "cd_gruppi_extra",
  "cd_gruppi_removed",
  "cd_avvisi_names_extra",
  "cd_grafico_stanze",
  "cd_avvisi_custom",
  "cd_subload_groups",
  "cd_subloads_extra",
  "cd_report_devices",
  "cd_lavatrice_visual",
  "cd_text_overrides",
  "cd_hidden_elements",
  "cd_costo_kwh",
  "cd_prezzo_immissione",
  /* Le fasce orarie della tariffa (#72): quante sono, da che ora comincia
   * ognuna, quanto costa, e quale vale il fine settimana. Viaggiano come i due
   * prezzi qui sopra, e per la stessa ragione: un contratto e' della casa, non
   * del telefono da cui e' stato scritto. */
  "cd_fasce_kwh",
  /* Le tre della revisione 9, trovate contando chi scrive cosa.
   *
   * `cd_avvisi_icone`: l'icona scelta per ogni avviso. Si sceglieva sul
   * telefono e sul computer restava quella di serie.
   * `cd_stanze_entita`: a quale stanza appartiene un'entita' che la stanza non
   * ce l'ha per mestiere. Configurata da una parte, di la' non esisteva.
   * `cd_ev_meta`: il numero piu' alto mai dato a un'auto. Questo non e' una
   * comodita': se non viaggia, il secondo dispositivo riparte da capo col
   * conteggio e la prossima auto nasce con l'identificativo di una cancellata,
   * ereditandone le foto — che e' esattamente il difetto che quel numero esiste
   * per impedire. */
  "cd_avvisi_icone",
  "cd_stanze_entita",
  "cd_ev_meta",
  "cd_ups_meta",
  /* Le quattro della revisione 31, trovate contando di nuovo chi scrive cosa —
   * «da smartphone vedo le sezioni configurate da pc invece no».
   *
   * `cd_radar_meteo`: da quale servizio o entita' arriva il radar e con che
   * raggio. Si sceglie una volta e vale per la casa, non per il vetro.
   * `cd_orologio`: se l'ora si vede in testata. E' una scelta della plancia
   * come la barra e la lingua, che stanno gia' qui per la stessa ragione.
   * `dm_campi_scelti`: quali caselle di un carico sono state riempite a mano.
   * Questa non e' una comodita': senza, chi indovina le caselle vuote — il
   * contratto dei dispositivi — non sa che di la' non c'e' niente da
   * indovinare, e una casella svuotata apposta sul computer se la ritrova
   * riscritta sul telefono. E' la segnalazione che quel segno esiste per
   * chiudere: «io elimino l'entita' inserita per far usare il calcolo ma non
   * la elimina.» */
  "cd_radar_meteo",
  "cd_orologio",
  "dm_campi_scelti",
  /* E il gemello di `cd_fumo_rilevato`, che sta gia' qui sopra da un pezzo.
   *
   * Sono i sensori di allagamento gia' passati una volta dal rilevamento
   * automatico. Il segno serve perche' una lista vuota resti vuota: senza,
   * togliere l'ultimo sensore fa ripartire il rilevamento e rimette dentro
   * proprio quello che era stato tolto. Restando del dispositivo faceva
   * esattamente questo, sull'altro: si cancellava un sensore sul computer e il
   * telefono, che quel giro non l'aveva mai fatto, se lo rimetteva da solo. Il
   * fumo aveva gia' avuto la sua correzione; l'acqua era rimasta indietro. */
  "cd_allag_rilevato",
  /* Le telecamere che si vedono solo a casa vuota (#81). La ragione per cui
   * sta qui e' scritta accanto alla revisione 53. */
  "cd_telecamere_riservate",
  /* E se il riquadro delle telecamere si veda affatto (#113): la ragione per
   * cui sta qui e' scritta accanto alla revisione 55. */
  "cd_telecamere_in_sicurezza",
  /* I contatori dell'acqua e del gas (#115, #135, #137): la ragione per cui
   * stanno qui e' scritta accanto alla revisione 56. */
  "cd_contatori",
  /* Le piante (#159): la ragione per cui stanno qui e' scritta accanto alla
   * revisione 57. */
  "cd_piante",
  /* L'acquario (#127): la ragione per cui sta qui è scritta accanto alla
   * revisione 58. */
  "cd_acquario",
  /* Le batterie di accumulo (#117): la ragione per cui stanno qui è scritta
   * accanto alla revisione 59. */
  "cd_accumulo",
  /* La pagina Meteo (#206): la ragione per cui sta qui è scritta accanto alla
   * revisione 64. */
  "cd_meteo",
  /* La ricarica di notte: la ragione per cui sta qui è scritta accanto alla
   * revisione 65. */
  "cd_ricarica_notte",
  /* Le automazioni: la ragione per cui sta qui è scritta accanto alla
   * revisione 66. */
  "cd_automazioni",
  /* Le immagini delle card che non sono voci di un elenco: la ragione per
   * cui stanno qui è scritta accanto alla revisione 68. */
  "cd_immagini_riquadri",
  /* Lo sport: la ragione per cui sta qui è scritta accanto alla revisione
   * 70. */
  "cd_sport",
  /* La disposizione delle sezioni: la ragione per cui sta qui è scritta
   * accanto alla revisione 76. */
  "cd_disposizione",
  /* Le posizioni dentro i disegni: la ragione per cui sta qui è scritta
   * accanto alla revisione 77. */
  "cd_disegni",
  /* I testi della sicurezza: la ragione per cui stanno qui è scritta accanto
   * alla revisione 78. */
  "cd_testi_sicurezza",
  /* Le luci di Natale: la ragione per cui stanno qui è scritta accanto alla
   * revisione 79. */
  "cd_feste",
  /* La valvola dell'acqua: la ragione per cui sta qui è scritta accanto alla
   * revisione 81. */
  "cd_valvola_acqua",
  /* I modi della casa: la ragione per cui stanno qui e' scritta accanto alla
   * revisione 82. */
  "cd_modi_della_casa",
  /* Se cade internet: la ragione per cui sta qui e' scritta accanto alla
   * revisione 83. */
  "cd_internet_caduto",
  /* I nomi dei rivelatori: la ragione per cui stanno qui e' scritta accanto
   * alla revisione 84. */
  "cd_nomi_rivelatori",
  /* L'entita' accanto a ogni luce: la ragione per cui sta qui e' scritta
   * accanto alla revisione 85. */
  "cd_luci_accanto"
]);

// src/core/le-unita-della-corrente.js
var SCALA_POTENZA = Object.freeze(["W", "kW", "MW", "GW"]);
var SCALA_ENERGIA = Object.freeze(["Wh", "kWh", "MWh", "GWh"]);
var IL_SALTO = 1e3;
var numeroFinito = (valore) => {
  if (valore === null || valore === void 0 || valore === "") return null;
  const n = Number(valore);
  return Number.isFinite(n) ? n : null;
};
function iDecimaliDellaScala(valore) {
  const assoluto = Math.abs(numeroFinito(valore) ?? 0);
  if (assoluto < 10) return 2;
  if (assoluto < 100) return 1;
  return 0;
}
function scritto(valore, decimali, lingua) {
  return new Intl.NumberFormat(lingua, {
    minimumFractionDigits: decimali,
    maximumFractionDigits: decimali
  }).format(valore);
}
function arrotondato(valore, decimali) {
  return Number(
    new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimali,
      maximumFractionDigits: decimali,
      useGrouping: false
    }).format(valore)
  );
}
function laMisuraGiusta(valore, { scala = SCALA_POTENZA, da, lingua = "it-IT", decimaliBase = 0, vuoto = "—" } = {}) {
  const n = numeroFinito(valore);
  if (n === null) return vuoto;
  const partenza = scala.indexOf(da ?? scala[0]);
  if (partenza < 0) return { numero: scritto(n, decimaliBase, lingua), unita: da };
  let passo = partenza;
  let corrente2 = n;
  let decimali = decimaliBase;
  for (let giro = 0; giro < scala.length; giro += 1) {
    decimali = passo > partenza ? iDecimaliDellaScala(corrente2) : decimaliBase;
    const tondo = arrotondato(corrente2, decimali);
    if (Math.abs(tondo) < IL_SALTO || passo >= scala.length - 1) {
      corrente2 = tondo;
      break;
    }
    corrente2 /= IL_SALTO;
    passo += 1;
  }
  return { numero: scritto(corrente2, decimali, lingua), unita: scala[passo] };
}
function conLUnitaGiusta(valore, opzioni = {}) {
  const misura = laMisuraGiusta(valore, opzioni);
  if (typeof misura === "string") return misura;
  return `${misura.numero} ${misura.unita}`;
}
function laPotenzaInParole(watt, { lingua = "it-IT", decimali = 0, vuoto = "—" } = {}) {
  return conLUnitaGiusta(watt, {
    scala: SCALA_POTENZA,
    da: "W",
    lingua,
    decimaliBase: decimali,
    vuoto
  });
}
function lEnergiaInParole(kWh, { lingua = "it-IT", decimali = 1, vuoto = "—" } = {}) {
  return conLUnitaGiusta(kWh, {
    scala: SCALA_ENERGIA,
    da: "kWh",
    lingua,
    decimaliBase: decimali,
    vuoto
  });
}
function laMisuraDallUnita(valore, unita2, { lingua = "it-IT", decimali = 0 } = {}) {
  const nome = String(unita2 ?? "").trim();
  const scala = SCALA_POTENZA.some((u) => u.toLowerCase() === nome.toLowerCase()) ? SCALA_POTENZA : SCALA_ENERGIA.some((u) => u.toLowerCase() === nome.toLowerCase()) ? SCALA_ENERGIA : null;
  if (!scala) return null;
  const da = scala.find((u) => u.toLowerCase() === nome.toLowerCase());
  const misura = laMisuraGiusta(valore, { scala, da, lingua, decimaliBase: decimali, vuoto: null });
  return typeof misura === "string" || !misura ? null : misura;
}

// src/core/personalization-catalog.js
var clean5 = (value) => String(value ?? "").trim();
var normalized = (value) => clean5(value).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
var ROOM_DEFINITIONS = [
  [
    "living",
    "Salone",
    "Living room",
    "mdi:sofa",
    "salone soggiorno living sofa lounge",
    "<path d='M8 25v-5c0-4 3-7 7-7h18c4 0 7 3 7 7v5'/><path d='M6 24h36v12H6z'/><path d='M10 36v5m28-5v5M18 24v12m12-12v12'/>"
  ],
  [
    "kitchen",
    "Cucina",
    "Kitchen",
    "mdi:stove",
    "cucina kitchen stove cook",
    "<rect x='8' y='8' width='32' height='32' rx='5'/><circle cx='17' cy='17' r='5'/><circle cx='31' cy='17' r='5'/><circle cx='17' cy='30' r='4'/><circle cx='31' cy='30' r='4'/>"
  ],
  [
    "bedroom",
    "Camera",
    "Bedroom",
    "mdi:bed-king-outline",
    "camera letto bedroom bed matrimoniale",
    "<path d='M7 36V17m34 19V22c0-4-3-7-7-7H20'/><path d='M7 25h34v11H7z'/><path d='M10 18h11c3 0 5 2 5 5v2H10z'/>"
  ],
  [
    "kids",
    "Cameretta",
    "Kids room",
    "mdi:teddy-bear",
    "cameretta bambini kids child nursery giochi",
    "<circle cx='24' cy='23' r='9'/><circle cx='15' cy='15' r='4'/><circle cx='33' cy='15' r='4'/><circle cx='21' cy='22' r='1'/><circle cx='27' cy='22' r='1'/><path d='M21 27c2 2 4 2 6 0M13 39c2-7 6-10 11-10s9 3 11 10'/>"
  ],
  [
    "nursery",
    "Nursery",
    "Nursery",
    "mdi:baby-face-outline",
    "nursery neonato neonati bebe baby",
    "<circle cx='24' cy='23' r='12'/><path d='M18 19h.1M30 19h.1M19 28c3 3 7 3 10 0M18 10c4-5 10-5 14 0'/>"
  ],
  [
    "bathroom",
    "Bagno",
    "Bathroom",
    "mdi:shower",
    "bagno bathroom shower doccia vasca",
    "<path d='M10 10v7m0-7c0-4 4-6 7-4l4 3'/><path d='M18 12l8 8'/><path d='M27 23l-9-9'/><path d='M8 29h32c0 7-5 12-12 12h-8c-7 0-12-5-12-12z'/>"
  ],
  [
    "wc",
    "WC",
    "WC",
    "mdi:toilet",
    "wc toilette toilet servizio",
    "<path d='M17 8h14v13H17z'/><path d='M14 22h20c0 9-4 15-10 15s-10-6-10-15z'/><path d='M19 37h10'/>"
  ],
  [
    "dining",
    "Sala da pranzo",
    "Dining room",
    "mdi:table-chair",
    "sala pranzo dining tavolo",
    "<path d='M10 20h28v6H10zM15 26v14m18-14v14'/><path d='M7 16h7v14H7zm27 0h7v14h-7z'/>"
  ],
  [
    "office",
    "Studio",
    "Office",
    "mdi:desk",
    "studio ufficio office smartworking scrivania",
    "<path d='M8 19h32v8H8zM13 27v13m22-13v13'/><rect x='17' y='8' width='14' height='9' rx='2'/>"
  ],
  [
    "guest",
    "Camera ospiti",
    "Guest room",
    "mdi:account-group-outline",
    "ospiti guest camera",
    "<circle cx='18' cy='18' r='6'/><circle cx='31' cy='20' r='5'/><path d='M7 38c1-8 5-12 11-12s10 4 11 12M27 29c6 0 10 3 11 9'/>"
  ],
  [
    "entrance",
    "Ingresso",
    "Entrance",
    "mdi:door-open",
    "ingresso entrata entrance foyer porta",
    "<path d='M12 41V8h23v33'/><path d='M18 11h12v30H18z'/><circle cx='27' cy='26' r='1'/><path d='M8 41h32'/>"
  ],
  [
    "hallway",
    "Corridoio",
    "Hallway",
    "mdi:door",
    "corridoio disimpegno hallway corridor",
    "<path d='M9 41l7-33h16l7 33M16 8h16M13 26h22'/>"
  ],
  [
    "laundry",
    "Lavanderia",
    "Laundry",
    "mdi:washing-machine",
    "lavanderia laundry lavatrice bucato",
    "<rect x='10' y='7' width='28' height='34' rx='5'/><circle cx='24' cy='26' r='9'/><circle cx='17' cy='13' r='1'/><path d='M27 13h6'/>"
  ],
  [
    "pantry",
    "Dispensa",
    "Pantry",
    "mdi:food-variant",
    "dispensa pantry alimenti",
    "<path d='M11 8h26v33H11zM11 20h26M11 31h26'/><path d='M17 13h6m4 12h5m-15 11h8'/>"
  ],
  [
    "wardrobe",
    "Cabina armadio",
    "Walk-in closet",
    "mdi:hanger",
    "armadio guardaroba wardrobe closet cabina",
    "<path d='M24 10a4 4 0 1 1 4 4c0 3-4 3-4 7'/><path d='M24 21L8 35h32z'/>"
  ],
  [
    "storage",
    "Ripostiglio",
    "Storage",
    "mdi:archive-outline",
    "ripostiglio deposito storage closet",
    "<path d='M9 12h30v28H9zM7 8h34v7H7z'/><path d='M19 23h10'/>"
  ],
  [
    "balcony",
    "Balcone",
    "Balcony",
    "mdi:balcony",
    "balcone balcony",
    "<path d='M12 8h24v18H12zM8 26h32v14H8z'/><path d='M14 26v14m7-14v14m7-14v14m7-14v14'/>"
  ],
  [
    "terrace",
    "Terrazza",
    "Terrace",
    "mdi:patio-heater",
    "terrazza terrace patio",
    "<path d='M9 33h30M13 33v8m22-8v8M15 20h18l4 13H11z'/><path d='M24 8v12m-8-7h16'/>"
  ],
  [
    "garage",
    "Garage",
    "Garage",
    "mdi:garage",
    "garage box auto parking",
    "<path d='M7 20L24 8l17 12v21H7z'/><path d='M12 25h24v16H12zM16 29h16M16 34h16'/>"
  ],
  [
    "cellar",
    "Cantina",
    "Cellar",
    "mdi:glass-wine",
    "cantina cellar vino basement",
    "<path d='M16 9h16c0 9-2 14-8 14S16 18 16 9zM24 23v11m-7 6h14M12 9h24'/>"
  ],
  [
    "attic",
    "Mansarda",
    "Attic",
    "mdi:home-roof",
    "mansarda soffitta attic loft",
    "<path d='M6 25L24 8l18 17M11 22v19h26V22'/><path d='M20 41V29h8v12'/>"
  ],
  [
    "utility",
    "Locale tecnico",
    "Utility room",
    "mdi:tools",
    "locale tecnico caldaia utility tools server",
    "<path d='M13 11l10 10-4 4-10-10zM25 23l14 14-4 4-14-14z'/><path d='M32 8a8 8 0 0 0-7 11l4-4 4 4-4 4a8 8 0 0 0 11-7'/>"
  ],
  [
    "gym",
    "Palestra",
    "Gym",
    "mdi:dumbbell",
    "palestra gym fitness",
    "<path d='M6 21v6m5-10v14m5-8h16m5-6v14m5-10v6'/>"
  ],
  [
    "media",
    "Cinema / Media",
    "Media room",
    "mdi:movie-open-outline",
    "cinema media teatro tv gaming",
    "<rect x='8' y='12' width='32' height='28' rx='4'/><path d='M8 20h32M14 12l5 8m5-8l5 8m5-8l5 8'/>"
  ],
  [
    "garden",
    "Giardino",
    "Garden",
    "mdi:flower",
    "giardino garden verde yard",
    "<circle cx='24' cy='20' r='4'/><circle cx='24' cy='11' r='5'/><circle cx='33' cy='20' r='5'/><circle cx='24' cy='29' r='5'/><circle cx='15' cy='20' r='5'/><path d='M24 33v9'/>"
  ],
  [
    "pool",
    "Piscina",
    "Pool",
    "mdi:pool",
    "piscina pool acqua",
    "<path d='M8 25c5-4 8 4 13 0s8 4 13 0 8 4 10 1M8 34c5-4 8 4 13 0s8 4 13 0 8 4 10 1'/><path d='M16 23V11h9v6h-9m9-1h7'/>"
  ]
];
var ROOM_GLYPHS = Object.freeze({
  living: "🛋️",
  kitchen: "🍳",
  bedroom: "🛏️",
  kids: "🧸",
  nursery: "👶",
  bathroom: "🚿",
  wc: "🚽",
  dining: "🍽️",
  office: "💻",
  guest: "🛏️",
  entrance: "🚪",
  hallway: "🚪",
  laundry: "🧺",
  pantry: "🥫",
  wardrobe: "👗",
  storage: "📦",
  balcony: "🌇",
  terrace: "🌤️",
  garage: "🚗",
  cellar: "🍷",
  attic: "🏠",
  utility: "🛠️",
  gym: "🏋️",
  media: "🎬",
  garden: "🌿",
  pool: "🏊"
});
function directEmoji(value) {
  const token = clean5(value);
  if (!token || token.startsWith("mdi:")) return "";
  if (/[<>&"'`]/.test(token)) return "";
  return /[^\p{L}\p{N}\s:_-]/u.test(token) && token.length <= 12 ? token : "";
}
function roomGlyph(value) {
  const token = clean5(value);
  const direct = directEmoji(token);
  if (direct) return direct;
  const legacyAliases = {
    "mdi:bathtub-outline": "🛁",
    "mdi:chef-hat": "🍳",
    "mdi:desk": "💻"
  };
  if (legacyAliases[token.toLowerCase()]) return legacyAliases[token.toLowerCase()];
  return ROOM_GLYPHS[roomCatalogMatch(token)?.id] || "🏠";
}
var ROOM_CATALOG = Object.freeze(
  ROOM_DEFINITIONS.map(
    ([id, it, en, mdi, keywords, body]) => Object.freeze({ id, it, en, mdi, keywords, body })
  )
);
var CAR_NAMES = [
  "Abarth",
  "Alfa Romeo",
  "Alpine",
  "Audi",
  "BMW",
  "BYD",
  "Citroën",
  "Cupra",
  "Dacia",
  "Denza",
  "DS",
  "Fiat",
  "Firefly",
  "Ford",
  "Geely",
  "Honda",
  "Hyundai",
  "Jaecoo",
  "Jeep",
  "Kia",
  "Lancia",
  "Leapmotor",
  "Lexus",
  "Lynk & Co",
  "Maserati",
  "Mazda",
  "Mercedes-Benz",
  "MG",
  "MINI",
  "Mitsubishi",
  "Nissan",
  "NIO",
  "Omoda",
  "Opel",
  "Peugeot",
  "Polestar",
  "Porsche",
  "Renault",
  "SEAT",
  "Škoda",
  "Smart",
  "Subaru",
  "Suzuki",
  "Tesla",
  "Toyota",
  "Volkswagen",
  "Volvo",
  "XPeng",
  "Zeekr"
];
var CAR_BRANDS = Object.freeze(
  CAR_NAMES.map(
    (name) => Object.freeze({
      id: normalized(name).replace(/[^a-z0-9]+/g, "-"),
      name,
      initials: name.split(/[\s-]+/).filter((part) => /[\p{L}\p{N}]/u.test(part)).map((part) => part[0]).join("").slice(0, 3).toUpperCase()
    })
  )
);
var SIMPLE_ICON_SLUGS = Object.freeze({
  abarth: "abarth",
  "alfa-romeo": "alfaromeo",
  audi: "audi",
  bmw: "bmw",
  byd: "byd",
  citroen: "citroen",
  cupra: "cupra",
  dacia: "dacia",
  ds: "dsautomobiles",
  fiat: "fiat",
  ford: "ford",
  honda: "honda",
  hyundai: "hyundai",
  jeep: "jeep",
  kia: "kia",
  lancia: "lancia",
  lexus: "lexus",
  maserati: "maserati",
  mazda: "mazda",
  "mercedes-benz": "mercedesbenz",
  mg: "mg",
  mini: "mini",
  mitsubishi: "mitsubishi",
  nissan: "nissan",
  opel: "opel",
  peugeot: "peugeot",
  polestar: "polestar",
  porsche: "porsche",
  renault: "renault",
  seat: "seat",
  skoda: "skoda",
  smart: "smart",
  subaru: "subaru",
  suzuki: "suzuki",
  tesla: "tesla",
  toyota: "toyota",
  volkswagen: "volkswagen",
  volvo: "volvo",
  xpeng: "xpeng"
});
var CAR_BRAND_OVERRIDES = Object.freeze({});
var CAR_BRAND_COLORS = Object.freeze({
  abarth: "#B01B2E",
  "alfa-romeo": "#981E32",
  audi: "#BB0A30",
  bmw: "#0066B1",
  byd: "#D0021B",
  citroen: "#DA291C",
  cupra: "#95572B",
  dacia: "#646B52",
  fiat: "#941711",
  ford: "#00274E",
  honda: "#E40521",
  hyundai: "#002C5E",
  lancia: "#003B7A",
  leapmotor: "#0B69C7",
  "mercedes-benz": "#00A19B",
  mg: "#FF0000",
  mitsubishi: "#E60012",
  nissan: "#C3002F",
  opel: "#F7FF14",
  porsche: "#B12B28",
  renault: "#FFCC33",
  smart: "#D7E600",
  subaru: "#013C74",
  suzuki: "#E30613",
  tesla: "#CC0000",
  toyota: "#EB0A1E",
  volkswagen: "#151F5D",
  volvo: "#003057",
  xpeng: "#00A0E9"
});
var LOGHI_IN_CASA = Object.freeze([
  "abarth",
  "alfa-romeo",
  "audi",
  "bmw",
  "byd",
  "citroen",
  "cupra",
  "dacia",
  "ds",
  "fiat",
  "ford",
  "honda",
  "hyundai",
  "jeep",
  "kia",
  "lancia",
  "lexus",
  "maserati",
  "mazda",
  "mercedes-benz",
  "mg",
  "mini",
  "mitsubishi",
  "nissan",
  "opel",
  "peugeot",
  "polestar",
  "porsche",
  "renault",
  "seat",
  "skoda",
  "smart",
  "subaru",
  "suzuki",
  "tesla",
  "toyota",
  "volkswagen",
  "volvo",
  "xpeng"
]);
function cartellaLoghi() {
  const qui = import.meta.url;
  const taglio = qui.indexOf("/dashboardmodern_static/");
  if (taglio < 0) return "../../brands/";
  return `${qui.slice(0, taglio)}/dashboardmodern_static/brands/`;
}
function carBrandImageSource(value) {
  const item = brandMatch(value);
  if (!item) return "";
  if (CAR_BRAND_OVERRIDES[item.id]) return CAR_BRAND_OVERRIDES[item.id];
  return LOGHI_IN_CASA.includes(item.id) ? `${cartellaLoghi()}${item.id}.svg` : "";
}
var AZIONI_CHE_SONO_GIA_STANZE = Object.freeze(/* @__PURE__ */ new Set(["laundry", "garage", "pool"]));
var ACTION_ICON_CATALOG = Object.freeze(
  [
    ["home", "Casa", "Home", "mdi:home", "🏠"],
    ["lights", "Luci", "Lights", "mdi:lightbulb", "💡"],
    ["lights-group", "Gruppo luci", "Light group", "mdi:lightbulb-group", "💡"],
    ["climate", "Clima", "Climate", "mdi:snowflake", "❄️"],
    ["heat", "Riscaldamento", "Heating", "mdi:radiator", "🔥"],
    ["security", "Sicurezza", "Security", "mdi:shield-home", "🛡️"],
    /* La porta e il cancello sono due cose diverse.
     *
     * Qui c'era solo il cancello, e si teneva l'emoji della porta: 🚪. Chi
     * configurava un'azione per una porta — «Door Piscina Spa» — la vedeva
     * disegnata come un cancello a stecche, identica a quella del cancello
     * vero due riquadri piu' in la'. Segnalato come «l'icona della porta non
     * compare piu'», ed era esattamente cosi': non c'era. */
    ["door", "Porta", "Door", "mdi:door-closed", "🚪"],
    /* Il ripiego a emoji del cancello era 🚧 — la sbarra dei lavori
     * stradali. Dal campo: «ho inserito cancello e mi ritrovo una sbarra
     * dei lavori stradali». Di norma esce il disegno di casa; quando tocca
     * all'emoji, meglio il portale ⛩️ — lo stesso che il guscio usa nella
     * conferma «Apri Cancello». */
    ["gate", "Cancello", "Gate", "mdi:gate", "⛩️"],
    ["shutters", "Tapparelle", "Shutters", "mdi:window-shutter", "🪟"],
    ["scene", "Scena", "Scene", "mdi:movie-open", "🎬"],
    ["script", "Script", "Script", "mdi:script-text-play", "▶️"],
    ["toggle", "Interruttore", "Toggle", "mdi:toggle-switch-outline", "🔀"],
    ["laundry", "Lavatrice", "Washing machine", "mdi:washing-machine", "🧺"],
    /* I programmi della lavatrice, per i tasti del suo popup: si battezzano
     * uno per uno, e il catalogo non aveva niente da offrire oltre al cesto. */
    ["wash-cotton", "Cotone", "Cotton", "mdi:tshirt-crew", "☁️"],
    ["wash-synthetic", "Sintetici", "Synthetics", "mdi:hanger", "👔"],
    ["wash-wool", "Lana", "Wool", "mdi:sheep", "🧶"],
    ["wash-quick", "Rapido", "Quick wash", "mdi:timer-fast", "⏱️"],
    ["wash-eco", "Eco", "Eco", "mdi:leaf", "🍃"],
    ["wash-spin", "Centrifuga", "Spin", "mdi:rotate-3d-variant", "🔃"],
    ["wash-rinse", "Risciacquo", "Rinse", "mdi:water-sync", "🚿"],
    ["wash-hot", "Igienizzante", "Sanitize", "mdi:thermometer-high", "🧼"],
    ["wash-delicate", "Delicati", "Delicates", "mdi:feather", "🪶"],
    ["wash-duvet", "Piumoni", "Duvets", "mdi:bed-king", "🛌"],
    ["power", "Energia", "Power", "mdi:flash", "⚡"],
    ["ev", "Auto", "Car", "mdi:car-electric", "🚗"],
    ["boiler", "Boiler", "Boiler", "mdi:water-boiler", "♨️"],
    ["water", "Acqua", "Water", "mdi:water", "💧"],
    ["camera", "Telecamera", "Camera", "mdi:cctv", "📷"],
    ["bell", "Avviso", "Alert", "mdi:bell", "🔔"],
    ["star", "Preferito", "Favorite", "mdi:star", "⭐"],
    /* Il catalogo di casa e' UNO, e deve bastare a tutti.
     *
     * «A qualsiasi parte viene richiesta una icona deve puntare sempre ed
     * esclusivamente al nostro catalogo»: le voci qui sotto sono quelle che
     * vivevano nelle griglie separate — la griglia degli avvisi, gli elenchi
     * del guscio — e che chi cercava un'icona non trovava mai in questo
     * elenco. Ognuna porta il suo disegno mdi e il suo ripiego a emoji. */
    ["warning", "Attenzione", "Warning", "mdi:alert", "⚠️"],
    ["alarm", "Allarme", "Alarm", "mdi:alarm-light", "🚨"],
    ["info", "Informazione", "Information", "mdi:information", "ℹ️"],
    ["check", "Risolto", "Resolved", "mdi:check-circle", "✅"],
    ["error", "Errore", "Error", "mdi:close-circle", "❌"],
    ["lock", "Bloccato", "Locked", "mdi:lock", "🔒"],
    ["unlock", "Sbloccato", "Unlocked", "mdi:lock-open-variant", "🔓"],
    ["door-open", "Porta aperta", "Door open", "mdi:door-open", "🛗"],
    ["window", "Finestra", "Window", "mdi:window-closed-variant", "🖼️"],
    ["garage", "Garage", "Garage", "mdi:garage", "🅿️"],
    ["motion", "Movimento", "Motion", "mdi:motion-sensor", "👣"],
    ["presence", "Presenza", "Presence", "mdi:home-account", "🧍"],
    ["fire", "Incendio", "Fire", "mdi:fire", "🧯"],
    ["smoke", "Fumo", "Smoke", "mdi:smoke-detector", "💨"],
    ["gas", "Gas", "Gas", "mdi:gas-cylinder", "🫧"],
    ["leak", "Perdita acqua", "Water leak", "mdi:water-alert", "🚰"],
    ["flood", "Allagamento", "Flood", "mdi:home-flood", "🌊"],
    ["thermometer", "Temperatura", "Temperature", "mdi:thermometer", "🌡️"],
    ["humidity", "Umidità", "Humidity", "mdi:water-percent", "💦"],
    ["sun", "Sole", "Sun", "mdi:white-balance-sunny", "☀️"],
    ["moon", "Notte", "Night", "mdi:weather-night", "🌙"],
    ["wind", "Vento", "Wind", "mdi:weather-windy", "🌬️"],
    ["rain", "Pioggia", "Rain", "mdi:weather-pouring", "🌧️"],
    ["solar", "Fotovoltaico", "Solar", "mdi:solar-power", "🌞"],
    ["battery", "Batteria", "Battery", "mdi:battery", "🔋"],
    ["battery-low", "Batteria scarica", "Battery low", "mdi:battery-alert", "🪫"],
    ["plug", "Presa", "Socket", "mdi:power-plug", "🔌"],
    ["fan", "Ventola", "Fan", "mdi:fan", "🌀"],
    ["vacuum", "Aspirapolvere", "Vacuum", "mdi:robot-vacuum", "🤖"],
    ["irrigation", "Irrigazione", "Irrigation", "mdi:sprinkler-variant", "🌿"],
    ["pool", "Piscina", "Pool", "mdi:pool", "🏊"],
    ["oven", "Forno", "Oven", "mdi:stove", "🍳"],
    ["dishwasher", "Lavastoviglie", "Dishwasher", "mdi:dishwasher", "🍽️"],
    ["dryer", "Asciugatrice", "Dryer", "mdi:tumble-dryer", "👕"],
    ["fridge", "Frigorifero", "Fridge", "mdi:fridge", "🧊"],
    ["tv", "TV", "TV", "mdi:television", "📺"],
    ["speaker", "Casse", "Speaker", "mdi:speaker", "🔊"],
    ["router", "Rete", "Network", "mdi:router-wireless", "📶"],
    ["server", "Server", "Server", "mdi:server", "🖥️"],
    ["printer", "Stampante", "Printer", "mdi:printer", "🖨️"],
    ["person", "Persona", "Person", "mdi:account", "👤"],
    ["pet", "Animale", "Pet", "mdi:paw", "🐾"],
    ["package", "Pacco", "Package", "mdi:package-variant-closed", "📦"],
    ["mail", "Posta", "Mail", "mdi:email", "✉️"],
    ["phone", "Telefono", "Phone", "mdi:cellphone", "📱"],
    ["timer", "Timer", "Timer", "mdi:timer-outline", "⏰"],
    ["calendar", "Scadenza", "Schedule", "mdi:calendar-clock", "📅"],
    ["shopping", "Spesa", "Shopping", "mdi:cart", "🛒"],
    ["todo", "Da fare", "To do", "mdi:format-list-checks", "📝"],
    ["key", "Chiave", "Key", "mdi:key-variant", "🔑"],
    ["bed", "Notte / Riposo", "Night / Rest", "mdi:bed", "🛏️"],
    ["away", "Fuori casa", "Away", "mdi:home-export-outline", "🚶"],
    ["party", "Festa", "Party", "mdi:party-popper", "🎉"],
    ["movie", "Film", "Movie", "mdi:movie-open-play", "🍿"],
    ["music", "Musica", "Music", "mdi:music", "🎵"],
    ["clean", "Pulizie", "Cleaning", "mdi:broom", "🧹"],
    ["tools", "Manutenzione", "Maintenance", "mdi:tools", "🛠️"],
    ["heart", "Salute", "Health", "mdi:heart-pulse", "❤️"],
    ["wifi", "Wi-Fi", "Wi-Fi", "mdi:wifi", "📡"],
    ["refresh", "Aggiorna", "Refresh", "mdi:refresh", "🔄"],
    ["restart", "Riavvia", "Restart", "mdi:restart", "♻️"]
  ].map(
    ([id, it, en, mdi, glyph]) => Object.freeze({ id, it, en, mdi, glyph, group: "action", keywords: "" })
  ).concat(
    ROOM_CATALOG.filter((stanza) => !AZIONI_CHE_SONO_GIA_STANZE.has(stanza.id)).map(
      (stanza) => Object.freeze({
        id: `room-${stanza.id}`,
        it: stanza.it,
        en: stanza.en,
        mdi: stanza.mdi,
        glyph: ROOM_GLYPHS[stanza.id] || "🏠",
        group: "room",
        keywords: stanza.keywords
      })
    )
  )
);
var ACTION_ARTWORK = Object.freeze({
  home: "<path d='M7 22L24 8l17 14v18H29V29H19v11H7z'/>",
  lights: "<path d='M17 30c-4-3-6-7-6-12a13 13 0 0 1 26 0c0 5-2 9-6 12l-2 3H19z'/><path d='M19 37h10M20 41h8'/>",
  "lights-group": "<path d='M7 27c-3-2-4-5-4-8a9 9 0 0 1 18 0c0 3-1 6-4 8l-1 3H8z'/><path d='M31 27c-3-2-4-5-4-8a9 9 0 0 1 18 0c0 3-1 6-4 8l-1 3h-8z'/><path d='M9 34h6m18 0h6'/>",
  climate: "<path d='M24 5v38M8 14l32 20M8 34l32-20'/><path d='M19 10l5-5 5 5M19 38l5 5 5-5M9 20l-1-6 6-1M34 35l6-1-1-6M14 35l-6-1 1-6M39 20l1-6-6-1'/>",
  heat: "<rect x='9' y='12' width='30' height='27' rx='4'/><path d='M16 12v27m8-27v27m8-27v27M12 8v4m24-4v4M14 43v-4m20 4v-4'/>",
  security: "<path d='M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11z'/><path d='M18 23l4 4 8-9'/>",
  door: "<path d='M13 6h22v36H13z'/><path d='M18 11h12v26H18z'/><circle cx='27' cy='25' r='2'/><path d='M9 42h30'/>",
  gate: "<path d='M8 41V9h32v32M14 41V15h20v26M14 23h20M14 31h20'/>",
  shutters: "<rect x='8' y='7' width='32' height='34' rx='3'/><path d='M12 13h24M12 19h24M12 25h24M12 31h24M12 37h24'/>",
  scene: "<rect x='7' y='17' width='34' height='24' rx='3'/><path d='M7 17l5-10h29l-5 10M17 7l-5 10M29 7l-5 10'/>",
  script: "<path d='M12 6h18l7 7v29H12z'/><path d='M30 6v8h7M18 23l12 7-12 7z'/>",
  toggle: "<rect x='5' y='15' width='38' height='18' rx='9'/><circle cx='31' cy='24' r='6'/>",
  laundry: "<rect x='9' y='5' width='30' height='38' rx='5'/><circle cx='24' cy='27' r='10'/><path d='M14 11h3m5 0h12'/>",
  power: "<path d='M27 4L11 27h11l-2 17 17-25H26z'/>",
  ev: "<path d='M10 31l3-12h22l4 12v8H9v-8z'/><path d='M15 19l4-7h10l4 7M15 31h18'/><circle cx='15' cy='37' r='3'/><circle cx='33' cy='37' r='3'/><path d='M24 21v8m-3-4h6'/>",
  boiler: "<rect x='11' y='7' width='26' height='34' rx='6'/><path d='M18 27c0-5 6-7 6-13 5 5 8 9 6 14-1 4-4 7-7 7s-5-3-5-8z'/>",
  water: "<path d='M24 5S11 21 11 30a13 13 0 0 0 26 0C37 21 24 5 24 5z'/>",
  camera: "<rect x='7' y='13' width='34' height='26' rx='5'/><circle cx='24' cy='26' r='8'/><path d='M14 13l4-6h12l4 6'/>",
  bell: "<path d='M11 34h26l-4-6v-8a9 9 0 0 0-18 0v8z'/><path d='M20 39c2 4 6 4 8 0'/>",
  star: "<path d='M24 5l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z'/>"
});
function leapmotorVisual(size = 48) {
  const safeSize = Math.max(20, Math.min(160, Number(size) || 48));
  return `<span class="dm-car-brand dm-leapmotor-mark" data-brand="leapmotor" data-brand-source="inline" data-dm-beta5-brand="Leapmotor" title="Leapmotor" style="width:${safeSize}px;height:${safeSize}px;color:${CAR_BRAND_COLORS.leapmotor || "currentColor"}"><span data-brand-logo="leapmotor" style="display:grid;place-items:center;width:100%;height:100%"><svg width="${safeSize}" height="${safeSize}" viewBox="0 0 48 48" aria-hidden="true" fill="currentColor"><path d="M6 16 17 10v19l6 4v9L6 32z"/><path d="M24 5l18 10v17l-14 8V28l7-4v-6l-7-4v31l-4-2z"/></svg></span></span>`;
}
var nomeVoce = (value) => normalized(value).replace(/^mdi:/, "").replace(/[-_]+/g, " ").trim();
var soloSegno = (value) => clean5(value).replace(/[\uFE0E\uFE0F]/g, "");
function vocePerSegno(catalogo, value, segnoDella = (item) => item.glyph) {
  const segno = soloSegno(value);
  if (!segno) return null;
  return catalogo.find((item) => soloSegno(segnoDella(item)) === segno) || null;
}
function roomCatalogMatch(value) {
  const token = nomeVoce(value);
  if (!token) return ROOM_CATALOG[0];
  const esatta = ROOM_CATALOG.find(
    (item) => item.id === token || nomeVoce(item.mdi) === token || nomeVoce(item.id) === token
  );
  if (esatta) return esatta;
  const perSegno = vocePerSegno(ROOM_CATALOG, value, (item) => ROOM_GLYPHS[item.id]);
  if (perSegno) return perSegno;
  return ROOM_CATALOG.find(
    (item) => normalized(item.mdi).includes(token) || `${item.keywords} ${item.it} ${item.en}`.split(/\s+/).some((word) => token.includes(normalized(word)))
  ) || null;
}
function roomVisual(value, size = 48) {
  const item = roomCatalogMatch(value);
  if (!item) return "";
  const safeSize = Math.max(16, Math.min(160, Number(size) || 48));
  const glyph = ROOM_GLYPHS[item.id] || roomGlyph(item.mdi);
  return `<span class="dm-room-art dm-room-glyph" data-visual="${item.id}" style="font-size:${safeSize}px"><span aria-hidden="true">${glyph}</span></span>`;
}
function contieneLaMarca(frase, marca) {
  if (!marca) return false;
  let da = frase.indexOf(marca);
  while (da >= 0) {
    const prima = da === 0 ? "" : frase[da - 1];
    const dopo = frase[da + marca.length] || "";
    if (!/[\p{L}\p{N}]/u.test(prima) && !/[\p{L}\p{N}]/u.test(dopo)) return true;
    da = frase.indexOf(marca, da + 1);
  }
  return false;
}
function brandMatch(value) {
  const token = normalized(value);
  if (!token) return null;
  return CAR_BRANDS.find(
    (item) => token === normalized(item.name) || token === item.id || contieneLaMarca(token, normalized(item.name))
  ) || null;
}
var testoSicuro = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
function brandFallback(value, safeSize) {
  const nome = String(value ?? "").trim();
  if (!nome)
    return `<span class="dm-car-brand" data-brand="" data-brand-source="empty" aria-hidden="true" style="width:${safeSize}px;height:${safeSize}px;display:grid;place-items:center;font-size:${Math.round(safeSize * 0.62)}px">🚗</span>`;
  const initials = (nome.slice(0, 2) || "?").toUpperCase();
  const fontSize = initials.length > 2 ? 10 : initials.length === 2 ? 13 : 16;
  return `<span class="dm-car-brand" data-brand="" data-brand-source="unknown" title="${testoSicuro(nome)}" style="width:${safeSize}px;height:${safeSize}px"><span data-brand-logo=""><svg width="${safeSize}" height="${safeSize}" viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="3" width="42" height="42" rx="14" fill="currentColor" opacity=".12"/><circle cx="24" cy="24" r="15.5" fill="none" stroke="currentColor" stroke-width="2.4" opacity=".9"/><text x="24" y="28.5" text-anchor="middle" font-size="${fontSize}" font-family="system-ui,sans-serif" font-weight="900" fill="currentColor">${testoSicuro(initials)}</text></svg></span></span>`;
}
function carBrandVisual(value, size = 48) {
  const safeSize = Math.max(20, Math.min(160, Number(size) || 48));
  const item = brandMatch(value);
  if (!item) return brandFallback(value, safeSize);
  if (item.id === "leapmotor") return leapmotorVisual(safeSize);
  const initials = item.initials || item.name.slice(0, 2).toUpperCase();
  const fontSize = initials.length > 2 ? 10 : initials.length === 2 ? 13 : 16;
  const source = carBrandImageSource(item.name);
  if (source) {
    const width = Math.max(safeSize, Math.round(safeSize * 1.75));
    const tinta = CAR_BRAND_COLORS[item.id];
    const maschera = [
      `-webkit-mask-image:url('${source}')`,
      "-webkit-mask-size:contain",
      "-webkit-mask-repeat:no-repeat",
      "-webkit-mask-position:center",
      `mask-image:url('${source}')`,
      "mask-size:contain",
      "mask-repeat:no-repeat",
      "mask-position:center"
    ].join(";");
    return `<span class="dm-car-brand" data-brand="${item.id}" data-brand-source="canonical" data-dm-beta5-brand="${item.name}" title="${item.name}" style="width:${width}px;height:${safeSize}px${tinta ? `;color:${tinta}` : ""}"><span data-brand-logo="${item.id}" data-dm-brand-image="${item.id}" role="img" aria-label="${item.name}" style="display:block;width:100%;height:100%;background:currentColor;${maschera}"></span></span>`;
  }
  const tintaRipiego = CAR_BRAND_COLORS[item.id];
  return `<span class="dm-car-brand" data-brand="${item.id}" data-brand-source="fallback" data-dm-beta5-brand="${item.name}" title="${item.name}" style="width:${safeSize}px;height:${safeSize}px${tintaRipiego ? `;color:${tintaRipiego}` : ""}"><span data-brand-logo="${item.id}"><svg width="${safeSize}" height="${safeSize}" viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="3" width="42" height="42" rx="14" fill="currentColor" opacity=".12"/><circle cx="24" cy="24" r="15.5" fill="none" stroke="currentColor" stroke-width="2.4" opacity=".9"/><text x="24" y="28.5" text-anchor="middle" font-size="${fontSize}" font-family="system-ui,sans-serif" font-weight="900" fill="currentColor">${initials}</text></svg></span></span>`;
}
function actionCatalogMatch(value) {
  const token = nomeVoce(value);
  if (!token) return ACTION_ICON_CATALOG[0];
  return ACTION_ICON_CATALOG.find(
    (item) => nomeVoce(item.id) === token || nomeVoce(item.mdi) === token || nomeVoce(item.it) === token || nomeVoce(item.en) === token
  ) || vocePerSegno(ACTION_ICON_CATALOG, value) || null;
}
var AZIONI_DI_SERIE = Object.freeze({
  luci: "mdi:lightbulb-group",
  luci_group: "mdi:lightbulb-group",
  /* Quello del catalogo DELLE AZIONI, non quello dei carichi: da qui si deve
   * arrivare a un disegno, e un segno che quel catalogo non conosce farebbe
   * ripiegare sull'emoji di sistema — diversa su ogni telefono. */
  prese: "mdi:power-plug",
  clima: "mdi:snowflake",
  antifurto: "mdi:shield-home",
  lavatrice: "mdi:washing-machine",
  toggle: "mdi:toggle-switch-outline",
  script: "mdi:script-text-play",
  scene: "mdi:movie-open",
  /* Un lettore fra le azioni (#269): senza la sua riga prendeva la stella di
   * ripiego, cioe' il segno di «non so cos'e' questo». */
  media: "mdi:speaker"
});
var chiaveDellAzione = (value) => clean5(value).replace(/^builtin_/, "").toLowerCase();
var azioneDiSerie = (type) => AZIONI_DI_SERIE[chiaveDellAzione(type)] || "mdi:star";
function actionVisual(value, size = 48) {
  const item = actionCatalogMatch(value);
  if (!item) return "";
  const safeSize = Math.max(16, Math.min(160, Number(size) || 48));
  return `<span class="dm-action-glyph" data-visual="${item.id}" style="font-size:${safeSize}px"><span aria-hidden="true">${item.glyph || "⭐"}</span></span>`;
}
var LOAD_APPLIANCE_DEFINITIONS = [
  ["power", "Energia", "Power", "mdi:flash", "⚡", "consumo generale casa totale"],
  ["socket", "Presa", "Socket", "mdi:power-socket-eu", "🔌", "presa spina generica"],
  ["light", "Illuminazione", "Lighting", "mdi:lightbulb", "💡", "luce luci lampada"],
  ["lights-group", "Gruppo luci", "Light group", "mdi:lightbulb-group", "🪔", "luci gruppo"],
  ["boiler", "Boiler", "Boiler", "mdi:water-boiler", "♨️", "scaldabagno acqua calda resistenza"],
  ["heat-pump", "Pompa di calore", "Heat pump", "mdi:heat-pump", "🌡️", "pompa calore termica"],
  [
    "air-conditioner",
    "Condizionatore",
    "Air conditioner",
    "mdi:air-conditioner",
    "❄️",
    "clima split freddo"
  ],
  ["radiator", "Riscaldamento", "Heating", "mdi:radiator", "🔥", "termosifone calorifero caldo"],
  [
    "floor-heating",
    "Riscaldamento a pavimento",
    "Underfloor heating",
    "mdi:heating-coil",
    "🌡️",
    "pavimento radiante"
  ],
  [
    "fireplace",
    "Stufa a pellet",
    "Pellet stove",
    "mdi:fireplace",
    "🪵",
    "stufa camino pellet legna"
  ],
  ["oven", "Forno", "Oven", "mdi:toaster-oven", "🍕", "forno cottura"],
  ["hob", "Piano cottura", "Hob", "mdi:countertop", "🍳", "fornelli induzione piastra"],
  ["hood", "Cappa", "Cooker hood", "mdi:air-filter", "💨", "cappa aspirazione cucina"],
  ["microwave", "Microonde", "Microwave", "mdi:microwave", "🍲", "microonde forno"],
  /* I fornelli da banco (#71): «mi piacerebbe pilotare la mia friggitrice ad
   * aria della Philips».
   *
   * L'elenco aveva il forno, il piano, la cappa, il microonde, il bollitore e
   * il barbecue — tutta la cucina tranne quello che si e' comprato mezzo mondo
   * negli ultimi cinque anni. Chi la friggitrice ce l'ha in Home Assistant, in
   * plancia doveva chiamarla «Presa»: non un difetto grave, ma il genere di
   * riga mancante che fa sembrare la plancia una cosa di dieci anni fa.
   *
   * Il disegno c'era gia': `appliance-hero-artwork.js` la friggitrice e il
   * tostapane li sa disegnare da sempre, e nessuno poteva sceglierli — era
   * solo questa riga a mancare. La pentola multifunzione invece no, e non si
   * aggiunge: darle il disegno di un'altra cosa sarebbe una voce che mente
   * appena la si sceglie. */
  [
    "air-fryer",
    "Friggitrice ad aria",
    "Air fryer",
    "mdi:air-fryer",
    "🍟",
    "friggitrice aria airfryer"
  ],
  ["toaster", "Tostapane", "Toaster", "mdi:toaster", "🍞", "tostapane toast pane"],
  ["fridge", "Frigorifero", "Fridge", "mdi:fridge", "🧊", "frigo frigorifero"],
  [
    "freezer",
    "Congelatore",
    "Freezer",
    "mdi:snowflake-variant",
    "🥶",
    "freezer congelatore surgelati"
  ],
  ["dishwasher", "Lavastoviglie", "Dishwasher", "mdi:dishwasher", "🍽️", "lavastoviglie piatti"],
  [
    "washer",
    "Lavatrice",
    "Washing machine",
    "mdi:washing-machine",
    "🧺",
    "lavatrice bucato lavaggio"
  ],
  [
    "dryer",
    "Asciugatrice",
    "Tumble dryer",
    "mdi:tumble-dryer",
    "👕",
    "asciugatrice asciugabiancheria"
  ],
  ["iron", "Ferro da stiro", "Iron", "mdi:iron", "👔", "ferro stiro stireria"],
  ["coffee", "Macchina caffè", "Coffee machine", "mdi:coffee-maker", "☕", "caffe espresso"],
  ["kettle", "Bollitore", "Kettle", "mdi:kettle", "🫖", "bollitore te acqua"],
  ["grill", "Barbecue", "Grill", "mdi:grill", "🍖", "barbecue griglia bbq"],
  ["vacuum", "Aspirapolvere", "Vacuum", "mdi:robot-vacuum", "🤖", "aspirapolvere robot pulizia"],
  ["fan", "Ventilatore", "Fan", "mdi:fan", "🌀", "ventilatore ventola aria"],
  [
    "dehumidifier",
    "Deumidificatore",
    "Dehumidifier",
    "mdi:air-humidifier",
    "🌫️",
    "deumidificatore umidita umidificatore"
  ],
  ["hairdryer", "Asciugacapelli", "Hair dryer", "mdi:hair-dryer", "💇", "phon asciugacapelli"],
  ["tv", "TV", "TV", "mdi:television", "📺", "televisore tv salotto"],
  ["computer", "Computer", "Computer", "mdi:desktop-tower-monitor", "💻", "pc computer postazione"],
  ["server", "Server / NAS", "Server / NAS", "mdi:server", "🖥️", "server nas rack homelab"],
  ["router", "Rete e router", "Network", "mdi:router-wireless", "📶", "router modem rete wifi"],
  ["printer", "Stampante", "Printer", "mdi:printer", "🖨️", "stampante stampa"],
  [
    "ev",
    "Auto elettrica",
    "Electric car",
    "mdi:car-electric",
    "🚗",
    "auto macchina veicolo elettrica"
  ],
  [
    "wallbox",
    "Colonnina di ricarica",
    "Charging station",
    "mdi:ev-station",
    "⛽",
    "wallbox colonnina ricarica"
  ],
  ["solar", "Fotovoltaico", "Solar", "mdi:solar-power", "☀️", "solare fotovoltaico pannelli"],
  ["battery", "Batteria", "Battery", "mdi:battery-charging", "🔋", "batteria accumulo"],
  ["pump", "Pompa", "Pump", "mdi:pump", "💧", "pompa autoclave rilancio"],
  ["water", "Acqua", "Water", "mdi:water", "🚰", "acqua idrico"],
  [
    "softener",
    "Addolcitore",
    "Water softener",
    "mdi:water-opacity",
    "🧂",
    "addolcitore sale durezza calcare acqua"
  ],
  [
    "irrigation",
    "Irrigazione",
    "Irrigation",
    "mdi:sprinkler-variant",
    "🌱",
    "irrigazione giardino annaffiare"
  ],
  [
    "sauna",
    "Sauna e idromassaggio",
    "Sauna and hot tub",
    "mdi:hot-tub",
    "🧖",
    "sauna idromassaggio jacuzzi"
  ],
  ["door", "Porta", "Door", "mdi:door-closed", "🚪", "porta portoncino ingresso door serratura"],
  ["gate", "Cancello", "Gate", "mdi:gate", "⛩️", "cancello portone motore"],
  [
    "shutters",
    "Tapparelle",
    "Shutters",
    "mdi:window-shutter",
    "🪟",
    "tapparelle serrande persiane"
  ],
  ["lift", "Ascensore", "Lift", "mdi:elevator", "🛗", "ascensore montacarichi"]
];
var LOAD_ROOM_SKIP = Object.freeze(/* @__PURE__ */ new Set(["laundry"]));
var LOAD_ICON_CATALOG = Object.freeze([
  ...ROOM_CATALOG.filter((item) => !LOAD_ROOM_SKIP.has(item.id)).map(
    (item) => Object.freeze({
      id: `room-${item.id}`,
      it: item.it,
      en: item.en,
      mdi: item.mdi,
      glyph: ROOM_GLYPHS[item.id] || "🏠",
      group: "room",
      keywords: item.keywords
    })
  ),
  ...LOAD_APPLIANCE_DEFINITIONS.map(
    ([id, it, en, mdi, glyph, keywords]) => Object.freeze({ id, it, en, mdi, glyph, group: "appliance", keywords })
  )
]);
function loadCatalogMatch(value) {
  const token = nomeVoce(value);
  if (!token) return null;
  return LOAD_ICON_CATALOG.find(
    (item) => nomeVoce(item.id) === token || nomeVoce(item.mdi) === token || nomeVoce(item.it) === token || nomeVoce(item.en) === token
  ) || vocePerSegno(LOAD_ICON_CATALOG, value) || null;
}
function loadGlyph(value) {
  const token = clean5(value);
  if (!token) return "🔌";
  const direct = directEmoji(token);
  if (direct) return direct;
  return loadCatalogMatch(token)?.glyph || actionCatalogMatch(token)?.glyph || "🔌";
}
function catalogLabel(item = {}, locale = getLocale()) {
  return pick(item.it, item.en, locale) || item.it || item.en || "";
}

// src/sections/icon-engine-section.js
globalThis.__DM_20260815C__ = true;
var KEY2 = "__DASHBOARDMODERN_ICON_ENGINE__";
var state2 = root[KEY2] ||= {
  installed: false,
  legacyBridge: null
};
var ACTION_BUILTIN_COLORS = Object.freeze({
  luci: "#f59e0b",
  luci_group: "#f59e0b",
  clima: "#0ea5e9",
  antifurto: "#7c3aed",
  lavatrice: "#0ea5e9",
  media: "#8b5cf6"
});
function normalizeKind(value) {
  const kind = clean(value).toLowerCase();
  if (["room", "rooms", "stanza", "stanze"].includes(kind)) return "room";
  if (["car", "cars", "vehicle", "brand"].includes(kind)) return "car";
  if (["load", "loads", "carico", "carichi"].includes(kind)) return "load";
  return "action";
}
function actionGlyph(value) {
  const token = clean(value);
  return directEmoji(token) || actionCatalogMatch(token)?.glyph || "⭐";
}
function canonicalRoomGlyph(value) {
  const token = clean(value);
  const direct = directEmoji(token);
  if (direct) return direct;
  const lower = token.toLowerCase();
  const exact = ROOM_CATALOG.find((item) => clean(item.mdi).toLowerCase() === lower);
  return ROOM_GLYPHS[exact?.id] || roomGlyph(token);
}
function iconGlyph(kind, value) {
  const normalized2 = normalizeKind(kind);
  if (normalized2 === "room") return canonicalRoomGlyph(value);
  if (normalized2 === "load") return loadGlyph(value);
  if (normalized2 === "action") return actionGlyph(value);
  return "🚘";
}
function glyphClass(kind) {
  return normalizeKind(kind) === "room" ? "dm-beta12-room-glyph" : "dm-beta12-action-glyph";
}
function disegnoDiCasa(kind, token, size) {
  const voce = kind === "room" ? roomCatalogMatch(token) : kind === "load" ? loadCatalogMatch(token) : actionCatalogMatch(token);
  for (const chiave of chiaviDaProvare(kind, token, voce)) {
    const elettrodomestico = canonicalArtworkType(chiave);
    if (elettrodomestico) return applianceArtwork(elettrodomestico, size);
    const disegno = disegnoDelCatalogo(chiave, size);
    if (disegno) return disegno;
  }
  return "";
}
function misuraSicura(size) {
  return Math.max(18, Math.min(72, Number(size) || 38));
}
function firmaDelGlifo(kind, token, size, disegnato) {
  return `${kind}|${token}|${misuraSicura(size)}|${disegnato ? "disegno" : "lettera"}`;
}
function glifoDaScrivere(normalized2, token, size) {
  const disegno = disegnoDiCasa(normalized2, token, size);
  const firma = esc(firmaDelGlifo(normalized2, token, size, Boolean(disegno)));
  const testa = `<span class="dm-icon-engine-glyph ${glyphClass(normalized2)}" data-dm-icon-engine-glyph="${normalized2}" data-token="${esc(token)}" data-dm-firma="${firma}"`;
  if (disegno)
    return { disegnato: true, markup: `${testa} data-dm-disegno="casa">${disegno}</span>` };
  const glyph = iconGlyph(normalized2, token);
  return {
    disegnato: false,
    markup: `${testa} style="font-size:${misuraSicura(size)}px"><span aria-hidden="true">${esc(glyph)}</span></span>`
  };
}
function iconGlyphMarkup(kind, value, { size = 38 } = {}) {
  const normalized2 = normalizeKind(kind);
  if (normalized2 === "car") return carBrandVisual(value, size);
  const token = clean(value || (normalized2 === "room" ? "mdi:home" : "mdi:star"));
  return glifoDaScrivere(normalized2, token, size).markup;
}
function exactGlyph(target, kind, token, size, disegnato) {
  const normalized2 = normalizeKind(kind);
  const child = target?.children?.length === 1 ? target.firstElementChild : null;
  return Boolean(
    child && child.classList.contains("dm-icon-engine-glyph") && child.classList.contains(glyphClass(normalized2)) && clean(child.dataset.token) === token && child.dataset.dmFirma === firmaDelGlifo(normalized2, token, size, disegnato)
  );
}
function renderIconGlyph(target, kind, value, { size = 38 } = {}) {
  if (!target) return false;
  const normalized2 = normalizeKind(kind);
  if (normalized2 === "car") {
    const markup2 = iconGlyphMarkup("car", value, { size });
    const signature2 = `car|${clean(value)}|${size}`;
    if (target.dataset.dmIconEngineSignature !== signature2 || target.innerHTML !== markup2) {
      target.innerHTML = markup2;
      target.dataset.dmIconEngineSignature = signature2;
    }
    target.dataset.dmIconEngineOwner = "single";
    return true;
  }
  const token = clean(value || (normalized2 === "room" ? "mdi:home" : "mdi:star"));
  const glyph = iconGlyph(normalized2, token);
  const { markup, disegnato } = glifoDaScrivere(normalized2, token, size);
  const signature = `${normalized2}|${token}|${glyph}|${size}`;
  if (!exactGlyph(target, normalized2, token, size, disegnato)) target.innerHTML = markup;
  target.dataset.dmIconEngineSignature = signature;
  target.dataset.dmIconEngineOwner = "single";
  target.dataset.dmIconEngineGlyphValue = glyph;
  target.style.setProperty("--dm-icon-engine-glyph-size", `${misuraSicura(size)}px`);
  target.dataset.dmSingleGlyphOwner = "true";
  target.dataset.dmBeta12Colored = "true";
  target.dataset.dmBeta12DisplayGlyph = glyph;
  return true;
}
function rowsFor(kind) {
  const normalized2 = normalizeKind(kind);
  if (normalized2 === "car") {
    return CAR_BRANDS.map((item) => ({
      value: item.name,
      label: item.name,
      search: item.name.toLowerCase(),
      visual: iconGlyphMarkup("car", item.name, { size: 48 })
    }));
  }
  if (normalized2 === "room") {
    return ROOM_CATALOG.map((item) => ({
      value: item.mdi,
      label: catalogLabel(item),
      search: `${item.it} ${item.en} ${item.keywords} ${item.mdi}`.toLowerCase(),
      glyph: ROOM_GLYPHS[item.id] || canonicalRoomGlyph(item.mdi),
      size: 31,
      visual: iconGlyphMarkup("room", item.mdi, { size: 31 })
    }));
  }
  if (normalized2 === "load") {
    return LOAD_ICON_CATALOG.map((item) => ({
      value: item.mdi,
      label: catalogLabel(item),
      search: `${item.it} ${item.en} ${item.keywords} ${item.id} ${item.mdi}`.toLowerCase(),
      glyph: item.glyph,
      size: 36,
      group: item.group === "room" ? t("Aree della casa", "Areas of the home") : t("Apparecchi e impianti", "Appliances and plants"),
      visual: iconGlyphMarkup("load", item.mdi, { size: 36 })
    }));
  }
  return ACTION_ICON_CATALOG.map((item) => ({
    value: item.mdi,
    label: catalogLabel(item),
    search: `${item.it} ${item.en} ${item.id} ${item.mdi} ${item.keywords || ""}`.toLowerCase(),
    glyph: item.glyph || actionGlyph(item.mdi),
    size: 36,
    group: item.group === "room" ? t("Le stanze di casa", "Rooms of the home") : t("Comandi e categorie", "Commands and categories"),
    visual: iconGlyphMarkup("action", item.mdi, { size: 36 })
  }));
}
function pickerCopy(kind) {
  const normalized2 = normalizeKind(kind);
  if (normalized2 === "car") {
    return {
      icon: "🚘",
      title: t("Scegli il brand auto", "Choose car brand"),
      placeholder: t("Cerca brand…", "Search brand…")
    };
  }
  if (normalized2 === "room") {
    return {
      icon: "😀",
      title: t("Scegli l'icona", "Choose icon"),
      placeholder: t("Cerca (es. acqua, porta, fuoco)…", "Search (e.g. water, door, fire)…")
    };
  }
  if (normalized2 === "load") {
    return {
      icon: "🔌",
      title: t("Scegli icona del carico", "Choose load icon"),
      placeholder: t("Cerca (es. cucina, forno, garage)…", "Search (e.g. kitchen, oven, garage)…")
    };
  }
  return {
    icon: "⚡",
    title: t("Scegli icona azione", "Choose action icon"),
    placeholder: t("Cerca…", "Search…")
  };
}
function closeIconPicker() {
  for (const id of [
    "dm-visual-picker",
    "dm-icon-picker",
    "dm-beta6-quick-icon-picker",
    "dm-beta9-action-picker",
    "dm-beta5-room-picker"
  ]) {
    doc?.getElementById(id)?.remove();
  }
}
function pointerCanAutofocus() {
  try {
    return Boolean(root.matchMedia?.("(hover:hover) and (pointer:fine)")?.matches);
  } catch (_error) {
    return false;
  }
}
function optionMarkup(item, index, kind) {
  const owned = kind === "car" ? "" : ` data-dm-icon-engine-owner="single" data-dm-icon-engine-glyph-value="${esc(item.glyph)}" style="--dm-icon-engine-glyph-size:${item.size}px"`;
  const label = kind === "room" ? "" : `<b>${esc(item.label)}</b>`;
  return `<button type="button" class="dm-picker-option${kind === "room" ? " dm-beta17-room-option" : ""}" data-index="${index}" data-search-text="${esc(item.search)}" aria-label="${esc(item.label)}" title="${esc(item.label)}"><span class="dm-picker-visual"${owned}>${item.visual}</span>${label}</button>`;
}
function gridMarkup(rows, kind) {
  const parts = [];
  let group = "";
  rows.forEach((item, index) => {
    if (item.group && item.group !== group) {
      group = item.group;
      parts.push(`<h4 class="dm-picker-group">${esc(group)}</h4>`);
    }
    parts.push(optionMarkup(item, index, kind));
  });
  return parts.join("");
}
function syncPickerGroups(modal) {
  const grid = modal.querySelector(".dm-picker-grid");
  if (!grid) return;
  let heading = null;
  let visible = 0;
  for (const node of [...grid.children]) {
    if (node.classList.contains("dm-picker-group")) {
      if (heading) heading.hidden = visible === 0;
      heading = node;
      visible = 0;
      continue;
    }
    if (!node.hidden) visible += 1;
  }
  if (heading) heading.hidden = visible === 0;
}
function openIconPicker(input, kind = "action", options = {}) {
  if (!doc || !input) return false;
  const normalized2 = normalizeKind(kind);
  closeIconPicker();
  const rows = rowsFor(normalized2);
  const copy = pickerCopy(normalized2);
  const modal = doc.createElement("div");
  modal.id = "dm-visual-picker";
  modal.className = `dm-section-modal dm-visual-picker dm-icon-engine-picker dm-icon-engine-${normalized2}-picker`;
  modal.dataset.kind = normalized2;
  modal.dataset.dmIconEngine = "single-owner";
  modal.dataset.dmSingleGlyphOwner = "true";
  modal.dataset.dmBeta17Picker = normalized2;
  modal.dataset.dmBeta12Colored = "true";
  modal.innerHTML = `<section class="dm-section-dialog dm-picker-dialog" role="dialog" aria-modal="true"><header><strong>${copy.icon} ${copy.title}</strong><button type="button" data-close aria-label="${t("Chiudi", "Close")}">✕</button></header><div class="dm-picker-search"><input class="ed-input" type="search" placeholder="🔎 ${esc(copy.placeholder)}" data-search></div><div class="dm-picker-grid">${gridMarkup(rows, normalized2)}</div></section>`;
  doc.body.append(modal);
  const close = () => modal.remove();
  modal.querySelector("[data-close]")?.addEventListener("click", close);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  const search = modal.querySelector("[data-search]");
  search?.addEventListener("input", () => {
    const query = clean(search.value).toLowerCase();
    modal.querySelectorAll(".dm-picker-option").forEach((button) => {
      button.hidden = Boolean(query) && !clean(button.dataset.searchText).includes(query);
    });
    syncPickerGroups(modal);
  });
  modal.querySelectorAll(".dm-picker-option").forEach((button) => {
    button.addEventListener("click", () => {
      const item = rows[Number(button.dataset.index)];
      if (!item) return;
      input.value = options.glifo === true ? item.glyph || item.value : item.value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      close();
    });
  });
  const autofocus = options.autofocus === true || options.autofocus !== false && pointerCanAutofocus();
  if (autofocus) root.requestAnimationFrame?.(() => search?.focus({ preventScroll: true }));
  return true;
}
function quickActionsFromRuntime() {
  try {
    const stored = JSON.parse(root.localStorage?.getItem("cd_quick_actions") || "[]");
    if (Array.isArray(stored) && stored.length) return stored;
  } catch (_error) {
  }
  try {
    const values = root.getQuickActions?.();
    return Array.isArray(values) ? values : [];
  } catch (_error) {
    return [];
  }
}
function actionBuiltinKey(action = {}) {
  return chiaveDellAzione(action.builtin || action.type);
}
function actionToken(action = {}) {
  return clean(action.icon) || azioneDiSerie(action.builtin || action.type);
}
function nascondiIlNomeMdi(row, token) {
  row?.querySelectorAll?.("span,div,b,strong,small").forEach((node) => {
    if (node.children.length) return;
    if (node.closest?.(".ed-row-main")) return;
    const text = clean(node.textContent);
    if (/^mdi:[a-z0-9-]+$/i.test(text) || token && text === token) {
      node.textContent = "";
      node.classList.add("dm-beta7-hidden-mdi-text");
    }
  });
}
function azioneDelCatalogo(value, type) {
  const token = clean(value);
  const serie = azioneDiSerie(type);
  if (!token || token === "⚡") return serie;
  if (token.startsWith("mdi:")) return token;
  return actionCatalogMatch(token)?.mdi || serie;
}
function decoraRigaFormAzione() {
  const type = doc?.getElementById?.("ed-qa-type");
  const input = doc?.getElementById?.("ed-qa-icon");
  if (!type || !input) return false;
  const row = input.closest?.(".ed-form-row") || type.closest?.(".ed-form-row");
  if (!row) return false;
  row.dataset.dmBeta6QuickAction = "true";
  row.classList.add("dm-beta7-action-form-row");
  let trigger = row.querySelector(".dm-beta6-qa-icon-trigger");
  if (!trigger) {
    trigger = doc.createElement("button");
    trigger.type = "button";
    trigger.className = "dm-beta6-qa-icon-trigger";
    trigger.setAttribute("aria-label", t("Scegli icona azione", "Choose action icon"));
    input.insertAdjacentElement("afterend", trigger);
  }
  trigger.title = t("Scegli icona", "Choose icon");
  const serie = azioneDiSerie(type.value);
  const corrente2 = clean(input.value);
  const delCatalogo = azioneDelCatalogo(corrente2, type.value);
  if (delCatalogo !== corrente2) input.value = delCatalogo;
  if (!input.dataset.dmBeta7Serie) input.dataset.dmBeta7Serie = serie;
  input.classList.add("dm-beta6-qa-icon-value");
  if (type.dataset.dmBeta7IconBound !== "true") {
    type.dataset.dmBeta7IconBound = "true";
    type.addEventListener("change", () => {
      const precedente = clean(input.dataset.dmBeta7Serie);
      const prossimo = azioneDiSerie(type.value);
      const scritto2 = clean(input.value);
      if (!scritto2 || scritto2 === precedente || scritto2 === "⚡") input.value = prossimo;
      input.dataset.dmBeta7Serie = prossimo;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  renderIconGlyph(trigger, "action", input.value, { size: 32 });
  return true;
}
function actionColor(action = {}) {
  return clean(action.color) || ACTION_BUILTIN_COLORS[actionBuiltinKey(action)] || "#0ea5e9";
}
function syncQuickActionIcons() {
  if (!doc) return false;
  const actions = quickActionsFromRuntime();
  const nodes = [...doc.querySelectorAll("#qa-grid .qa-btn .icon")];
  nodes.forEach((target, index) => {
    const action = actions[index] || {};
    const token = actionToken(action);
    const color = actionColor(action);
    renderIconGlyph(target, "action", token, { size: 42 });
    target.dataset.dmActionStyle = "icon-engine";
    target.style.setProperty("color", color, "important");
    target.style.setProperty("filter", `drop-shadow(0 6px 12px ${color}4d)`, "important");
  });
  return nodes.length > 0;
}
function superficiDaDecorare() {
  return Boolean(
    doc?.getElementById?.("ed-body") || doc?.getElementById?.("editor-modal") || doc?.getElementById?.("dm-action-editor-modal") || doc?.getElementById?.("dm-room-editor-modal")
  );
}
function syncEditorIconSurfaces() {
  if (!doc || !superficiDaDecorare()) return false;
  let changed = false;
  const actionModal = doc.getElementById("dm-action-editor-modal");
  const actionInput = actionModal?.querySelector('input[name="icon"]');
  const actionPreview = actionModal?.querySelector("[data-action-icon-preview]");
  if (actionInput && actionPreview) {
    renderIconGlyph(actionPreview, "action", actionInput.value, { size: 38 });
    changed = true;
  }
  const roomModal = doc.getElementById("dm-room-editor-modal");
  const roomInput = roomModal?.querySelector('input[name="icon"]');
  const roomPreview = roomModal?.querySelector("[data-room-icon-preview]");
  if (roomInput && roomPreview) {
    renderIconGlyph(roomPreview, "room", roomInput.value, { size: 38 });
    changed = true;
  }
  const actions = quickActionsFromRuntime();
  doc.querySelectorAll('#ed-body [data-dm-edit-kind="action"][data-dm-edit-index]').forEach((edit) => {
    const row = edit.closest(".ed-row");
    const index = Number.parseInt(edit.dataset.dmEditIndex || "-1", 10);
    if (!row || index < 0) return;
    let target = row.querySelector(".dm-beta7-existing-action-icon");
    if (!target) {
      target = doc.createElement("span");
      target.className = "dm-beta7-existing-action-icon";
      row.prepend(target);
    }
    row.classList.add("dm-beta7-action-row");
    nascondiIlNomeMdi(row, clean(actions[index]?.icon));
    renderIconGlyph(target, "action", actionToken(actions[index] || {}), { size: 29 });
    changed = true;
  });
  let rooms = [];
  try {
    const iconStore = root.DashboardModernModules?.store;
    rooms = (iconStore?.peekSection ? iconStore.peekSection("rooms") : iconStore?.getSection?.("rooms")) || [];
  } catch (_error) {
  }
  if (!Array.isArray(rooms) || !rooms.length) {
    try {
      rooms = JSON.parse(root.localStorage?.getItem("cd_stanze") || "[]");
    } catch (_error) {
      rooms = [];
    }
  }
  doc.querySelectorAll('#ed-body [data-dm-edit-kind="room"][data-dm-edit-index]').forEach((edit) => {
    const row = edit.closest(".ed-row");
    const index = Number.parseInt(edit.dataset.dmEditIndex || "-1", 10);
    const room = index >= 0 ? rooms[index] : null;
    if (!row || !room) return;
    let target = row.querySelector(":scope > .dm-room-list-icon");
    if (!target) {
      target = doc.createElement("span");
      target.className = "dm-room-list-icon";
      row.prepend(target);
    }
    const token = clean(room.icon || room.name || "mdi:home");
    target.dataset.roomIcon = token;
    renderIconGlyph(target, "room", token, { size: 31 });
    changed = true;
  });
  doc.querySelectorAll(".dm-temperature-card[data-room-id]").forEach((card) => {
    const room = rooms.find((item) => clean(item?.id) === clean(card.dataset.roomId));
    const target = card.querySelector(".dm-temperature-card-icon");
    if (!room || !target) return;
    renderIconGlyph(target, "room", room.icon || room.name || "mdi:home", { size: 29 });
    changed = true;
  });
  if (decoraRigaFormAzione()) changed = true;
  return changed;
}
var editorSyncQueued = false;
function scheduleEditorIconSurfaces() {
  if (editorSyncQueued) return;
  editorSyncQueued = true;
  const run = () => {
    editorSyncQueued = false;
    syncEditorIconSurfaces();
  };
  if (typeof root.queueMicrotask === "function") root.queueMicrotask(run);
  else Promise.resolve().then(run);
}
function scheduleEditorSyncAfterClick(event) {
  if (!event.target?.closest?.(
    '[data-dm-edit-kind="action"],[data-dm-edit-kind="room"],#dm-action-editor-modal,#dm-room-editor-modal,.dm-beta5-room-icon-trigger,.dm-beta6-qa-icon-trigger'
  )) return;
  scheduleEditorIconSurfaces();
}
function inputForLegacyButton(button) {
  const targetId = clean(button?.dataset?.iconTarget || button?.dataset?.entityTarget);
  return targetId && doc.getElementById(targetId) || button?.closest?.(".dm-icon-field,.ed-form-row")?.querySelector?.("input.ed-icon-input,input") || button?.previousElementSibling || null;
}
function activationFor(target) {
  if (!target?.closest) return null;
  const campoIcona = target.closest("input[data-icon-category]");
  if (campoIcona) {
    return {
      input: campoIcona,
      kind: normalizeKind(campoIcona.dataset.iconCategory),
      glifo: campoIcona.dataset.iconGlifo === "true"
    };
  }
  if (target.closest(".dm-beta5-room-icon-trigger")) {
    return { input: doc.getElementById("ed-room-icon"), kind: "room" };
  }
  if (target.closest(".dm-beta6-qa-icon-trigger")) {
    return { input: doc.getElementById("ed-qa-icon"), kind: "action" };
  }
  const roomPreview = target.closest("#dm-room-editor-modal [data-room-icon-preview]");
  if (roomPreview) {
    return {
      input: roomPreview.closest("#dm-room-editor-modal")?.querySelector('input[name="icon"]'),
      kind: "room"
    };
  }
  const actionPreview = target.closest("#dm-action-editor-modal [data-action-icon-preview]");
  if (actionPreview) {
    return {
      input: actionPreview.closest("#dm-action-editor-modal")?.querySelector('input[name="icon"]'),
      kind: "action"
    };
  }
  const brandPreview = target.closest("[data-brand-preview]");
  if (brandPreview) {
    return {
      input: brandPreview.closest("[data-ev-appearance]")?.querySelector("select[data-brand]"),
      kind: "car"
    };
  }
  const legacy = target.closest("button.dm-icon-picker,.dm-icon-preview-button");
  if (legacy) {
    const input = inputForLegacyButton(legacy);
    if (!input || input.id === "ed-avv-icon" || legacy.dataset.iconCategory === "alerts") return null;
    const category = clean(legacy.dataset.iconCategory || input.dataset?.iconCategory);
    const hint = `${category} ${input.id || ""} ${legacy.title || ""}`;
    if (legacy.closest(".dm-report-icon,[data-energy-panel='report']") || /report/i.test(hint)) {
      return { input, kind: "load" };
    }
    return { input, kind: /room|stanza|rooms/i.test(hint) ? "room" : "action" };
  }
  return null;
}
function handleActivation(event) {
  if (event.type === "keydown" && !["Enter", " "].includes(event.key)) return;
  const activation = activationFor(event.target);
  if (!activation?.input) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  openIconPicker(activation.input, activation.kind, {
    autofocus: event.type === "keydown" ? true : void 0,
    ...activation.glifo ? { glifo: true } : {}
  });
}
function wrapAfter(name, marker, callback) {
  const current = root[name];
  if (typeof current !== "function" || current[marker]) return false;
  function wrapped(...args) {
    const result = current.apply(this, args);
    if (result && typeof result.finally === "function") result.finally(callback);
    else callback();
    return result;
  }
  Object.assign(wrapped, current);
  wrapped[marker] = true;
  wrapped.__dmPrevious = current;
  root[name] = wrapped;
  return true;
}
function disegnaIconaDellaConferma() {
  const bersaglio = doc?.getElementById?.("confirm-icon");
  if (!bersaglio) return false;
  const scritto2 = clean(bersaglio.textContent);
  const token = scritto2 || clean(bersaglio.dataset.dmToken);
  if (!token) return false;
  bersaglio.dataset.dmToken = token;
  return renderIconGlyph(bersaglio, "action", token, { size: 34 });
}
function installRenderOwners() {
  wrapAfter("buildQuickActions", "__dmIconEngineQuickActions", syncQuickActionIcons);
  wrapAfter("render", "__dmIconEngineRender", syncQuickActionIcons);
  wrapAfter("editorSwitch", "__dmIconEngineEditor", scheduleEditorIconSurfaces);
  wrapAfter("edQaTypeChanged", "__dmIconEngineQaType", scheduleEditorIconSurfaces);
  wrapAfter("edAddQA", "__dmIconEngineQaSave", scheduleEditorIconSurfaces);
  wrapAfter("confermaAzione", "__dmIconEngineConferma", disegnaIconaDellaConferma);
}
var CAMPI_DEL_GUSCIO = Object.freeze({
  "ed-st-icon": { kind: "room" },
  "ed-st2-icon": { kind: "room" },
  "wz-st-icon": { kind: "room" },
  /* Il piano scrive il segno, non il nome mdi: le linguette dei piani in
   * Temperature stampano l'icona come testo nudo (`${fIco} ${f}`), quindi un
   * «mdi:home» ci finirebbe scritto per esteso. Il catalogo e' lo stesso, e'
   * il consumatore che sa leggere una cosa sola. */
  "ed-st2-flicon": { kind: "room", glifo: true },
  "ed-rep2-icon": { kind: "load" }
});
function installLegacyBridge() {
  const bridge = (target, category = "") => {
    const input = typeof target === "string" ? doc?.querySelector?.(target) : target instanceof Element ? target : null;
    if (!input) return false;
    return openIconPicker(input, normalizeKind(category || input.dataset?.iconCategory || "action"), {
      autofocus: false
    });
  };
  bridge.__dmIconEngineBridge = true;
  state2.legacyBridge = bridge;
  root.dmIconPicker = bridge;
  hijackLegacyIconPicker(bridge);
}
function hijackLegacyIconPicker(bridge) {
  const originale = root.wzPickIcon;
  if (typeof originale === "function" && originale.__dmIconEngineLegacy) return false;
  function scegliDalCatalogo(target) {
    const input = typeof target === "string" ? doc?.querySelector?.(target) : target instanceof Element ? target : null;
    if (!input) {
      if (typeof originale === "function") return originale.call(this, target);
      return false;
    }
    doc?.getElementById?.("cd-icon-picker")?.remove();
    const campo = CAMPI_DEL_GUSCIO[input.id];
    if (!campo) return bridge(input, input.dataset?.iconCategory || "action");
    return openIconPicker(input, campo.kind, { autofocus: false, glifo: campo.glifo === true });
  }
  scegliDalCatalogo.__dmIconEngineLegacy = true;
  scegliDalCatalogo.__dmPrevious = originale;
  root.wzPickIcon = scegliDalCatalogo;
  return true;
}
function installStyles2() {
  installStyle(
    "dm-icon-engine-style",
    `
      /* Nel cerchio della conferma il disegno prende il colore della finestra,
         che il guscio scrive in --cf-rgb: senza, resterebbe del colore di
         serie mentre il cerchio intorno e' del colore dell'azione. */
      #confirm-icon{display:grid!important;place-items:center!important;width:38px!important;height:38px!important;color:rgb(var(--cf-rgb,14,165,233))!important}
      #confirm-icon .dm-icon-engine-glyph{color:inherit!important}
      .dm-icon-engine-glyph{display:grid!important;place-items:center!important;width:100%!important;height:100%!important;font-family:Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif!important;font-style:normal!important;font-weight:400!important;line-height:1!important;color:initial!important}
      .dm-icon-engine-glyph>span{display:block!important;line-height:1!important}
      [data-dm-icon-engine-owner="single"][data-dm-icon-engine-glyph-value]{position:relative!important;color:initial!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"]{z-index:100040!important}
      /* Il dialogo dei picker ha TRE figli — testata, ricerca, griglia — ma il
       * guscio dei dialoghi di sezione ne prevede due (auto minmax(0,1fr)) ad
       * altezza fissa: la riga elastica finiva alla RICERCA e la griglia
       * cascava in fondo, con un vuoto enorme in mezzo — cercando, l'unica
       * icona trovata restava in basso invece di salire in testa. Qui le righe
       * giuste e l'altezza a contenuto: i risultati stanno sotto la ricerca. */
      .dm-section-modal .dm-section-dialog.dm-picker-dialog{height:auto!important;grid-template-rows:auto auto minmax(0,1fr)!important;align-content:start!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-dialog{width:min(820px,calc(100vw - 22px))!important;max-height:min(88dvh,800px)!important;overflow:hidden!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-search{padding:12px 18px 8px!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-search .ed-input{width:100%!important;box-sizing:border-box!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-grid{display:grid!important;gap:8px!important;padding:6px 16px 18px!important;max-height:60dvh!important;overflow:auto!important;overscroll-behavior:contain!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"][data-kind="room"] .dm-picker-grid{grid-template-columns:repeat(7,minmax(0,1fr))!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"][data-kind="action"] .dm-picker-grid,
      #dm-visual-picker[data-dm-icon-engine="single-owner"][data-kind="load"] .dm-picker-grid,
      #dm-visual-picker[data-dm-icon-engine="single-owner"][data-kind="car"] .dm-picker-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-group{grid-column:1/-1!important;margin:10px 2px 2px!important;font-size:11px!important;font-weight:900!important;letter-spacing:1.2px!important;text-transform:uppercase!important;color:var(--secondary-text-color,#64748b)!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-group:first-child{margin-top:0!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-group[hidden]{display:none!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-option{box-sizing:border-box!important;min-width:0!important;min-height:94px!important;padding:9px 6px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:15px!important;background:var(--ha-card-background,var(--card-background-color,#fff))!important;color:var(--text,#0f172a)!important;transform:none!important;transition:border-color .12s ease,box-shadow .12s ease!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"][data-kind="room"] .dm-picker-option{min-height:54px!important;padding:5px!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-option[hidden]{display:none!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-option:focus-visible{outline:2px solid var(--primary-color,#0ea5e9)!important;outline-offset:2px!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-visual{display:grid!important;place-items:center!important;min-width:0!important;min-height:44px!important;color:initial!important}
      #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-option b{font-size:12px!important;line-height:1.15!important;text-align:center!important;white-space:normal!important}
      @media (hover:none),(pointer:coarse){
        .dm-visual-trigger,.dm-icon-preview-button,.dm-picker-option,.dm-beta6-qa-icon-trigger{transition:none!important;transform:none!important}
      }
      @media(max-width:560px){
        #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-dialog{width:calc(100vw - 12px)!important;max-height:92dvh!important}
        #dm-visual-picker[data-dm-icon-engine="single-owner"] .dm-picker-grid{padding:5px 9px 14px!important;gap:6px!important;max-height:64dvh!important}
        #dm-visual-picker[data-dm-icon-engine="single-owner"][data-kind="room"] .dm-picker-option{min-height:48px!important;border-radius:12px!important}
        #dm-visual-picker[data-dm-icon-engine="single-owner"][data-kind="action"] .dm-picker-option,
        #dm-visual-picker[data-dm-icon-engine="single-owner"][data-kind="load"] .dm-picker-option{min-height:92px!important;border-radius:14px!important}
      }

      /* ── Da qui in giu': fogli di moduli che se ne sono andati ──────────
       *
       * Le regole che seguono stavano in fogli separati, installati DOPO
       * questo, e alcune vincono contro quelle qui sopra per solo ordine di
       * cascata — a pari specificita' vince l'ultima. Stanno quindi in fondo,
       * e nell'ordine in cui quei fogli si installavano: prima le regressioni
       * della scheda Azioni, poi la faccia dei glifi. Spostarle piu' su
       * cambierebbe quello che si vede. */

      /* Il campo icona della scheda Azioni: la casella di testo del guscio
         sparisce e al suo posto si vede il tasto che apre il catalogo. Le
         misure qui sono quelle di ripiego — dentro #editor-modal le
         sovrascrivono, per specificita', le tre regole del blocco successivo. */
      .ed-form-row[data-dm-beta6-quick-action="true"]{display:grid!important;grid-template-columns:minmax(150px,1.25fr) 58px minmax(130px,1fr)!important;gap:8px!important;width:100%!important}
      .ed-form-row[data-dm-beta6-quick-action="true"] #ed-qa-type,.ed-form-row[data-dm-beta6-quick-action="true"] #ed-qa-name{width:100%!important;min-width:0!important;margin:0!important}
      #ed-qa-icon.dm-beta6-qa-icon-value{display:none!important}
      .dm-beta6-qa-icon-trigger{display:grid!important;place-items:center!important;width:58px!important;min-width:58px!important;max-width:58px!important;min-height:52px!important;margin:0!important;padding:8px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:16px!important;background:var(--card-background-color,#fff)!important;color:var(--info-color,#0284c7)!important}
      .dm-beta6-qa-icon-trigger ha-icon,#qa-grid .qa-btn .icon ha-icon{display:inline-flex!important}
      .dm-beta6-qa-icon-trigger ha-icon{--mdc-icon-size:30px!important}
      #qa-grid .qa-btn .icon ha-icon{--mdc-icon-size:30px!important}
      @media(max-width:760px){
        .ed-form-row[data-dm-beta6-quick-action="true"]{grid-template-columns:minmax(0,1fr) 56px!important}
        .ed-form-row[data-dm-beta6-quick-action="true"] #ed-qa-name{grid-column:1/-1!important}
        .dm-beta6-qa-icon-trigger{width:56px!important;min-width:56px!important;max-width:56px!important}
      }

      /* Il nome leggibile sta nella seconda colonna della riga, e la riempie.
         Senza colonna dichiarata un simbolo gia' presente lo spingeva in una
         quinta colonna implicita, fuori dal riquadro; senza larghezza esplicita
         restava alla misura zero che le righe flex del guscio si portano
         dietro, e il nome di un'azione salvata non arrivava allo schermo. */
      #editor-modal .ed-row.dm-beta7-action-row>.ed-row-main{
        grid-column:2!important;
        grid-row:1!important;
        justify-self:stretch!important;
        width:auto!important;
        min-width:0!important;
        max-width:100%!important;
        overflow:hidden!important;
      }
      #editor-modal .ed-row.dm-beta7-action-row>.ed-row-main .ed-row-new,
      #editor-modal .ed-row.dm-beta7-action-row>.ed-row-main .ed-row-old{
        display:block!important;
        min-width:0!important;
        overflow:hidden!important;
        text-overflow:ellipsis!important;
      }

      /* Azioni rapide della Home: il simbolo si vede anche dove l'elemento
         ha-icon non viene definito, come nella cornice di Home Assistant su
         Android. */
      #qa-grid .qa-btn .icon{display:grid!important;place-items:center!important;min-width:54px!important;min-height:54px!important;line-height:1!important;color:var(--accent,#0ea5e9)!important}
      #qa-grid .qa-btn .dm-action-glyph,.dm-beta7-existing-action-icon .dm-action-glyph,.dm-beta6-qa-icon-trigger .dm-action-glyph{display:grid!important;place-items:center!important;width:100%!important;height:100%!important;line-height:1!important}
      #qa-grid .qa-btn .dm-action-glyph>span{display:block!important;line-height:1!important}

      /* Riga di un'azione gia' configurata: simbolo, nome, matita, cestino. */
      #editor-modal .ed-row.dm-beta7-action-row{display:grid!important;grid-template-columns:46px minmax(0,1fr) 42px 42px!important;align-items:center!important;gap:9px!important;min-height:72px!important;padding:10px 12px!important;overflow:hidden!important}
      #editor-modal .dm-beta7-existing-action-icon{display:grid!important;place-items:center!important;width:42px!important;height:42px!important;border-radius:13px!important;background:color-mix(in srgb,var(--accent,#0ea5e9) 10%,var(--card-background-color,#fff))!important;color:var(--accent,#0ea5e9)!important;grid-column:1!important;grid-row:1!important}
      #editor-modal .dm-beta7-action-row>.dm-beta7-existing-action-icon~:not(.ed-del):not([data-dm-edit-kind]){min-width:0!important}
      #editor-modal .dm-beta7-action-row [data-dm-edit-kind="action"]{grid-column:3!important;width:42px!important;height:42px!important;margin:0!important}
      #editor-modal .dm-beta7-action-row .ed-del:not([data-dm-edit-kind]){grid-column:4!important;width:42px!important;height:42px!important;margin:0!important}
      #editor-modal .dm-beta7-hidden-mdi-text{display:none!important}

      /* Form Azioni: tipo + icona sulla prima riga, nome a tutta larghezza. */
      #editor-modal .ed-form-row.dm-beta7-action-form-row{display:grid!important;grid-template-columns:minmax(0,1fr) 64px!important;grid-template-areas:"type icon" "name name"!important;align-items:stretch!important;gap:10px!important;width:100%!important}
      #editor-modal .dm-beta7-action-form-row #ed-qa-type{grid-area:type!important;display:block!important;width:100%!important;min-width:0!important;min-height:54px!important;margin:0!important;padding:0 14px!important;font-size:14px!important;color:var(--text,#0f172a)!important;background:var(--card-background-color,var(--card-bg,#fff))!important}
      #editor-modal .dm-beta7-action-form-row #ed-qa-name{grid-area:name!important;display:block!important;width:100%!important;min-width:0!important;min-height:54px!important;margin:0!important;padding:0 14px!important}
      #editor-modal .dm-beta7-action-form-row #ed-qa-icon{display:none!important}
      #editor-modal .dm-beta7-action-form-row .dm-beta6-qa-icon-trigger{grid-area:icon!important;display:grid!important;place-items:center!important;width:64px!important;min-width:64px!important;max-width:64px!important;height:54px!important;min-height:54px!important;margin:0!important;padding:8px!important;border-radius:16px!important;background:var(--card-background-color,var(--card-bg,#fff))!important;border:1px solid var(--divider-color,var(--card-border,#dbe4ee))!important;color:var(--accent,#0ea5e9)!important;overflow:hidden!important}
      @media(max-width:760px){
        #editor-modal .ed-row.dm-beta7-action-row{grid-template-columns:44px minmax(0,1fr) 40px 40px!important;gap:7px!important;padding:9px!important}
      }

      /* La faccia dei glifi che questo motore stampa: le due classi le scrive
         glyphClass() qui sopra, e a vestirle era il foglio di beta12. */
      .dm-beta12-room-glyph,.dm-beta12-action-glyph{
        display:grid!important;place-items:center!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;
        font-family:Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif!important;font-style:normal!important;font-weight:400!important;line-height:1!important;
        visibility:visible!important;opacity:1!important;color:initial!important
      }
      .dm-beta12-room-glyph>span,.dm-beta12-action-glyph>span{display:block!important;line-height:1!important;filter:drop-shadow(0 5px 8px rgba(15,23,42,.12))!important}
      #qa-grid .qa-btn .dm-beta12-action-glyph{font-size:34px!important}
      #editor-modal .dm-beta7-existing-action-icon .dm-beta12-action-glyph,#editor-modal .dm-beta6-qa-icon-trigger .dm-beta12-action-glyph{font-size:29px!important}
      #editor-modal .dm-room-list-icon .dm-beta12-room-glyph{font-size:31px!important}
      .dm-temperature-card-icon .dm-beta12-room-glyph{font-size:29px!important}
      #dm-visual-picker[data-dm-beta12-colored="true"] .dm-picker-visual{
        display:grid!important;place-items:center!important;min-height:58px!important;color:initial!important
      }
      #dm-visual-picker[data-kind="room"] .dm-picker-visual .dm-beta12-room-glyph,
      #dm-visual-picker[data-kind="action"] .dm-picker-visual .dm-beta12-action-glyph{font-size:38px!important}
      #dm-visual-picker[data-dm-beta12-colored="true"] .dm-picker-option{
        background:linear-gradient(180deg,var(--card-background-color,#fff),color-mix(in srgb,var(--info-color,#0ea5e9) 3%,var(--card-background-color,#fff)))!important
      }
      #dm-room-editor-modal [data-room-icon-preview][data-dm-beta12-colored="true"] .dm-beta12-room-glyph,
      #dm-action-editor-modal [data-action-icon-preview][data-dm-beta12-colored="true"] .dm-beta12-action-glyph{font-size:38px!important}
      @media(max-width:760px){
        #dm-visual-picker[data-kind="room"] .dm-picker-visual .dm-beta12-room-glyph,#dm-visual-picker[data-kind="action"] .dm-picker-visual .dm-beta12-action-glyph{font-size:34px!important}
      }
    `
  );
}
function installIconEngine() {
  if (!doc || state2.installed) return;
  state2.installed = true;
  installStyles2();
  root.addEventListener?.("click", scheduleEditorSyncAfterClick, true);
  root.addEventListener?.("click", handleActivation, true);
  root.addEventListener?.("keydown", handleActivation, true);
  doc.addEventListener(
    "input",
    (event) => {
      if (event.target?.matches?.("#dm-action-editor-modal input[name='icon'],#dm-room-editor-modal input[name='icon'],#ed-qa-icon")) {
        scheduleEditorIconSurfaces();
      }
    },
    true
  );
  doc.addEventListener(
    "change",
    (event) => {
      if (event.target?.matches?.("#dm-action-editor-modal input[name='icon'],#dm-room-editor-modal input[name='icon'],#ed-qa-icon,#ed-qa-type")) {
        scheduleEditorIconSurfaces();
      }
    },
    true
  );
  root.addEventListener?.("dashboardmodern:editor-rendered", scheduleEditorIconSurfaces);
  root.addEventListener?.("dashboardmodern:editor-contracts", scheduleEditorIconSurfaces);
  installLegacyBridge();
  installRenderOwners();
  syncQuickActionIcons();
  syncEditorIconSurfaces();
  for (const eventName of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:states-ready"
  ]) {
    root.addEventListener?.(eventName, () => {
      installLegacyBridge();
      installRenderOwners();
      syncQuickActionIcons();
      scheduleEditorIconSurfaces();
    });
  }
}
root.DashboardModernIconEngine = Object.freeze({
  openPicker: openIconPicker,
  closePicker: closeIconPicker,
  markup: iconGlyphMarkup,
  render: renderIconGlyph,
  glyph: iconGlyph,
  syncQuickActions: syncQuickActionIcons,
  syncEditor: syncEditorIconSurfaces
});
senzaCadere(installIconEngine);

// src/core/disegno-automatico-della-stanza.js
function piatto(testo) {
  return ` ${String(testo ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
}
var REGOLE_DELLE_STANZE = Object.freeze([
  Object.freeze({
    disegno: "terrazzo",
    parole: /\s(balcon|terrazz|veranda|loggi|patio|portic|giardin|cortil|lastric|solarium|terrace|balcon|porch|deck|garden|yard|backyard)\w*/
  }),
  Object.freeze({
    disegno: "garage",
    parole: /\s(garag|box|autorimess|rimessa|carport|posto auto)\w*/
  }),
  Object.freeze({
    disegno: "cantina",
    parole: /\s(cantin|taverna|seminterrat|scantinat|interrat|cellar|basement|wine)\w*/
  }),
  Object.freeze({
    disegno: "mansarda",
    parole: /\s(mansard|soffitt|sottotett|attic|loft)\w*/
  }),
  Object.freeze({
    disegno: "lavatrice",
    parole: /\s(lavanderi|laundry|utility)\w*/
  }),
  Object.freeze({
    disegno: "bagno",
    parole: /\s(bagn|wc|toilet|toelett|servizi|doccia|antibagn|bath|bathroom|shower|restroom)\w*/
  }),
  Object.freeze({
    disegno: "cinema",
    parole: /\s(cinema|home theat|theater|theatre|sala proiezion)\w*/
  }),
  Object.freeze({
    disegno: "cameretta",
    parole: /\s(camerett|bimb|bambin|ragazz|figli|giochi|kid|kids|nursery|children|playroom)\w*/
  }),
  Object.freeze({
    disegno: "camera-letto",
    parole: /\s(camer|letto|matrimonial|notte|ospit|dormitori|bedroom|bed|guest|master|sleeping)\w*/
  }),
  Object.freeze({
    disegno: "stanza-cucina",
    parole: /\s(cucin|cottura|pranzo|kitchen|kitchenette|dining|cuisine)\w*/
  }),
  Object.freeze({
    disegno: "studio",
    parole: /\s(studi|uffic|lavoro|office|study|workspace|scrivani)\w*/
  }),
  Object.freeze({
    disegno: "ingresso",
    parole: /\s(ingress|corridoi|disimpegn|atrio|androne|entrata|hall|hallway|entrance|entry|foyer|corridor)\w*/
  }),
  Object.freeze({
    disegno: "soggiorno",
    parole: /\s(soggiorn|salott|salone|sala|living|lounge|multimedia|tv|televisione|divan|family|relax|open space)\w*/
  })
]);
var ICONE_DELLE_STANZE = Object.freeze(
  [
    ["terrazzo", "balcony|flower|flower-outline|tree|grass|pine-tree|deck|umbrella-beach"],
    ["garage", "garage|garage-variant|car|car-side|car-hatchback"],
    ["cantina", "glass-wine|bottle-wine|stairs-down|barrel"],
    ["lavatrice", "washing-machine|tumble-dryer"],
    ["bagno", "shower|shower-head|bathtub|bathtub-outline|toilet|paper-roll"],
    ["cinema", "projector|theater|filmstrip|movie|movie-open"],
    ["cameretta", "teddy-bear|baby|baby-carriage|toy-brick|human-child|puzzle"],
    ["camera-letto", "bed|bed-double|bed-king|bed-queen|bed-empty|bed-outline|bunk-bed"],
    ["stanza-cucina", "stove|silverware|silverware-fork-knife|fridge|chef-hat|pot-steam|food"],
    ["studio", "desk|desk-lamp|laptop|briefcase|bookshelf|book-open"],
    ["ingresso", "door|door-open|door-closed|coat-rack|key|key-variant"],
    ["soggiorno", "sofa|sofa-outline|television|television-classic|monitor|tv|couch|armchair|seat"]
  ].map(
    ([disegno, nomi]) => Object.freeze({ disegno, parole: new RegExp(`^(?:mdi|hass|si):(?:${nomi})$`) })
  )
);
var DISEGNI_AUTOMATICI = Object.freeze([
  ...new Set([...REGOLE_DELLE_STANZE, ...ICONE_DELLE_STANZE].map((r) => r.disegno))
]);
function dalNome(nome) {
  const n = piatto(nome);
  if (!n.trim()) return "";
  return REGOLE_DELLE_STANZE.find((r) => r.parole.test(n))?.disegno || "";
}
function dallIcona(icona) {
  const i = String(icona ?? "").trim().toLowerCase();
  if (!i || i === "mdi:home" || i === "mdi:home-outline") return "";
  return ICONE_DELLE_STANZE.find((r) => r.parole.test(i))?.disegno || "";
}
function disegnoAutomaticoDellaStanza(stanza) {
  const chiave = dalNome(stanza?.name ?? stanza?.nome) || dallIcona(stanza?.icon ?? stanza?.icona);
  return chiave && disegnoDaRiquadro(chiave) ? chiave : "";
}
function immagineAccesa(stanza) {
  if (typeof stanza?.mostraImmagine === "boolean") return stanza.mostraImmagine;
  return Boolean(immaginePulita(stanza?.immagine));
}
function immagineDellaStanza(stanza) {
  if (!immagineAccesa(stanza)) return null;
  const propria = immaginePulita(stanza?.immagine);
  if (propria) return propria;
  const chiave = disegnoAutomaticoDellaStanza(stanza);
  return chiave ? immaginePulita({ src: `disegno:${chiave}` }) : null;
}
function statoDellImmagine(stanza) {
  if (!immagineAccesa(stanza)) return "spenta";
  const propria = immaginePulita(stanza?.immagine);
  if (propria) return propria.src.startsWith("disegno:") ? "disegno" : "foto";
  return disegnoAutomaticoDellaStanza(stanza) ? "automatico" : "nessuna";
}

// src/sections/config-persistence-section.js
var KEY3 = "__DASHBOARDMODERN_CONFIG_PERSISTENCE__";
var USER_DATA_VERSION = 1;
var WRITER_GENERATION = 1;
var PERSIST_META_KEY = "dm_persistence_meta";
var REMOTE_REFRESH_MIN_MS = 1200;
var SHARED_GET = "dashboardmodern/config/get";
var SHARED_SET = "dashboardmodern/config/set";
var SHARED_RESTORE = "dashboardmodern/config/restore";
var PRIMARY_PROFILE = "primary";
var HYDRATE_RETRY_MS = Object.freeze([1500, 3e3, 6e3, 12e3, 3e4]);
var PUSH_CONFLICT_RETRIES = 2;
var state3 = root[KEY3] ||= {
  installed: false,
  dirtyAt: 0,
  dirtyMarkTimer: 0,
  pushTimer: 0,
  pushPromise: null,
  needsPush: false,
  hydrating: false,
  hydrated: false,
  localWasConfigured: false,
  lastPullAt: 0,
  refreshTimer: 0,
  resetOwnerInstalled: false,
  resetting: false,
  mutationBridgeInstalled: false,
  remoteRevision: 0,
  remoteConfigured: false,
  hydrateRetryTimer: 0,
  transportFailures: 0
};
var LEGACY_SYNC_CONTROL_KEYS = Object.freeze(["cd_sync_ts", "cd_sync_dirty"]);
function instanceId() {
  return String(
    root.__DASHBOARDMODERN_INSTANCE__ || root.__DASHBOARDMODERN_STORAGE_NS__ || "integration"
  );
}
function integrationUserDataKey({ primary = true, instance = "" } = {}) {
  const suffix = primary === false && instance ? `__${String(instance).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 16)}` : "";
  return `dashboardmodern_integration_config${suffix}`;
}
function laPrincipale() {
  const dichiarata = root.__DASHBOARDMODERN_PRIMARY__;
  if (dichiarata !== void 0 && dichiarata !== null) return dichiarata !== false;
  const profilo = sanitizeProfile(root.__DASHBOARDMODERN_PROFILE__ || parentProfile() || "");
  return profilo ? profilo === PRIMARY_PROFILE : true;
}
function userDataKey() {
  return integrationUserDataKey({
    primary: laPrincipale(),
    instance: root.__DASHBOARDMODERN_INSTANCE__
  });
}
function legacyUserDataKey() {
  return `dashboardmodern_v2_config:${instanceId()}`;
}
async function migrateLegacyUserData(fetchValue, pushValue) {
  const current = await fetchValue(userDataKey());
  if (current) return current;
  const legacy = await fetchValue(legacyUserDataKey());
  if (!legacy) return null;
  await pushValue(userDataKey(), legacy);
  return legacy;
}
function sanitizeProfile(value) {
  return String(value ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
}
function parentProfile() {
  try {
    if (root.parent && root.parent !== root) return root.parent.__DASHBOARDMODERN_PROFILE__;
  } catch (_error) {
  }
  return void 0;
}
function configProfileFor({ profile = "", primary = true } = {}) {
  const explicit = sanitizeProfile(profile);
  if (explicit) return explicit;
  return primary !== false ? PRIMARY_PROFILE : "";
}
function currentProfile() {
  return configProfileFor({
    profile: root.__DASHBOARDMODERN_PROFILE__ || parentProfile() || "",
    primary: laPrincipale()
  });
}
function valuesFromStorage(storage = root.localStorage) {
  const values = {};
  for (const key of CONFIG_KEYS) {
    const value = storage?.getItem?.(key);
    if (value !== null && value !== void 0) values[key] = value;
  }
  return values;
}
function localValues() {
  return valuesFromStorage(root.localStorage);
}
function meaningfulScalar(value) {
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value) && value !== 0;
  if (typeof value === "boolean") return value;
  return false;
}
function meaningfulNested(value, { ignoreMetadata = false } = {}) {
  if (Array.isArray(value)) return value.some((item) => meaningfulNested(item));
  if (value && typeof value === "object")
    return Object.entries(value).some(
      ([key, child]) => !(ignoreMetadata && key === "metadata") && meaningfulNested(child)
    );
  return meaningfulScalar(value);
}
function meaningfulConfigValues(values = {}) {
  const stateValue = values.dm_dashboard_state;
  if (stateValue) {
    try {
      const parsed = JSON.parse(stateValue);
      const sections = parsed?.sections || {};
      if (Object.entries(sections).some(
        ([name, value]) => name === "energy" ? meaningfulNested(value, { ignoreMetadata: true }) : meaningfulNested(value)
      ))
        return true;
    } catch (_error) {
    }
  }
  return Object.entries(values).some(([key, value]) => {
    if (["dm_dashboard_state", "dm_schema_version", "cd_sections"].includes(key)) return false;
    try {
      return meaningfulNested(JSON.parse(value));
    } catch (_error) {
      return String(value || "").trim().length > 0;
    }
  });
}
function meaningfulLocal(values = localValues()) {
  return meaningfulConfigValues(values);
}
function normalizeRemoteSnapshot(remote) {
  if (!remote || typeof remote !== "object" || Array.isArray(remote)) return null;
  if (Number(remote.version) === USER_DATA_VERSION && remote.values && typeof remote.values === "object" && !Array.isArray(remote.values)) {
    return {
      version: USER_DATA_VERSION,
      keys_revision: Number(remote.keys_revision) || 0,
      updated_at: Number(remote.updated_at) || 0,
      values: Object.fromEntries(
        CONFIG_KEYS.flatMap(
          (key) => typeof remote.values[key] === "string" ? [[key, remote.values[key]]] : []
        )
      ),
      migrated_from: remote.migrated_from || ""
    };
  }
  const legacyValues = Object.fromEntries(
    CONFIG_KEYS.flatMap((key) => typeof remote[key] === "string" ? [[key, remote[key]]] : [])
  );
  if (Object.keys(legacyValues).length || Object.prototype.hasOwnProperty.call(remote, "__ts") || Object.prototype.hasOwnProperty.call(remote, "_savedAt")) {
    return {
      version: USER_DATA_VERSION,
      keys_revision: 0,
      updated_at: Number(remote.__ts || remote._savedAt) || 0,
      values: legacyValues,
      migrated_from: "legacy-flat"
    };
  }
  return null;
}
function normalizeSharedSnapshot(snapshot2) {
  if (!snapshot2 || typeof snapshot2 !== "object" || Array.isArray(snapshot2)) return null;
  const values = snapshot2.values;
  if (!values || typeof values !== "object" || Array.isArray(values)) return null;
  return {
    revision: Number(snapshot2.revision) || 0,
    updated_at: Number(snapshot2.updated_at) || 0,
    keys_revision: Number(snapshot2.keys_revision) || 0,
    writer_generation: Number(snapshot2.writer_generation) || 0,
    reset: snapshot2.reset === true,
    values: Object.fromEntries(
      CONFIG_KEYS.flatMap((key) => typeof values[key] === "string" ? [[key, values[key]]] : [])
    )
  };
}
function mergeLegacyMissingConfig(remote, local = {}) {
  if (!remote || Number(remote.keys_revision) >= CONFIG_KEYS_REVISION) return remote;
  const mancanti = Object.fromEntries(
    CONFIG_KEYS.flatMap((key) => typeof local?.[key] === "string" ? [[key, local[key]]] : [])
  );
  return {
    ...remote,
    values: { ...mancanti, ...remote.values || {} }
  };
}
function sameConfigValues(left = {}, right = {}) {
  return CONFIG_KEYS.every((key) => {
    const a = Object.prototype.hasOwnProperty.call(left || {}, key) ? String(left[key]) : null;
    const b = Object.prototype.hasOwnProperty.call(right || {}, key) ? String(right[key]) : null;
    return a === b;
  });
}
function persistenceReconcileAction({
  remote = null,
  localConfigured = false,
  pendingAt = 0,
  local = {}
} = {}) {
  if (!remote) return localConfigured ? "push-local" : "none";
  const normalized2 = normalizeRemoteSnapshot(remote);
  if (!normalized2) return "unsupported";
  if (sameConfigValues(local, normalized2.values)) return "in-sync";
  return Number(pendingAt) > Number(normalized2.updated_at || 0) ? "push-local" : "restore-remote";
}
function sharedReconcileAction({
  snapshot: snapshot2 = null,
  recoverable = [],
  local = {},
  localConfigured = false,
  pendingAt = 0,
  syncedRevision = 0,
  chiaviDaTenere = []
} = {}) {
  const normalized2 = snapshot2 ? normalizeSharedSnapshot(snapshot2) : null;
  if (!normalized2) return localConfigured ? "push-local" : "none";
  if (!meaningfulConfigValues(normalized2.values)) {
    if (localConfigured) return "push-local";
    if (!normalized2.reset && recoverable.length > 0) return "auto-recover";
    return "none";
  }
  if (sameConfigValues(local, normalized2.values)) return "in-sync";
  if (localConfigured && Number(normalized2.writer_generation) < WRITER_GENERATION)
    return "push-local";
  if (Number(pendingAt) > 0 && localConfigured && Number(syncedRevision) === Number(normalized2.revision))
    return "push-local";
  if (Number(pendingAt) > 0 && localConfigured && chiaviDaTenere.length > 0)
    return "merge-local";
  return "restore-remote";
}
function conLeModificheInSospeso(remoti = {}, locali = {}, daTenere = [], base = {}) {
  const uscita = { ...remoti && typeof remoti === "object" ? remoti : {} };
  for (const chiave of Array.isArray(daTenere) ? daTenere : []) {
    const nome = String(chiave || "");
    if (!nome || !CONFIG_KEYS.includes(nome)) continue;
    const mio = locali?.[nome];
    if (CHIAVI_A_CASELLE.includes(nome) && mio !== void 0 && mio !== null) {
      uscita[nome] = fondiLeCaselle(uscita[nome], mio, base?.[nome]);
      continue;
    }
    if (mio === void 0 || mio === null) delete uscita[nome];
    else uscita[nome] = mio;
  }
  return uscita;
}
var CHIAVI_A_CASELLE = ["cd_entity_overrides", "cd_disposizione", "cd_disegni"];
function mappaDa(testo) {
  if (testo === void 0 || testo === null) return null;
  try {
    const valore = typeof testo === "string" ? JSON.parse(testo) : testo;
    return valore && typeof valore === "object" && !Array.isArray(valore) ? valore : null;
  } catch (_error) {
    return null;
  }
}
function fondiLeCaselle(remoto, locale, base) {
  const loro = mappaDa(remoto);
  const mia = mappaDa(locale);
  if (!mia) return locale;
  if (!loro) return locale;
  const prima = mappaDa(base);
  const fusa = prima ? { ...loro } : { ...loro, ...mia };
  if (prima) {
    const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    for (const casella of /* @__PURE__ */ new Set([...Object.keys(mia), ...Object.keys(prima)])) {
      if (uguali(mia[casella], prima[casella])) continue;
      if (casella in mia) fusa[casella] = mia[casella];
      else delete fusa[casella];
    }
  }
  return JSON.stringify(fusa);
}
var BASE_KEY = "dm_persistence_base";
function leggiBase(storage = root.localStorage) {
  try {
    const letta = JSON.parse(storage?.getItem?.(BASE_KEY) || "null");
    return letta && typeof letta === "object" && !Array.isArray(letta) ? letta : {};
  } catch (_error) {
    return {};
  }
}
function ricordaBase(values, storage = root.localStorage) {
  if (!values || typeof values !== "object") return;
  try {
    const base = {};
    for (const chiave of CHIAVI_A_CASELLE) if (values[chiave] != null) base[chiave] = values[chiave];
    storage?.setItem?.(BASE_KEY, JSON.stringify(base));
  } catch (_error) {
  }
}
function readMeta(storage = root.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem?.(PERSIST_META_KEY) || "null");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (_error) {
    return {};
  }
}
function writeMeta(patch = {}, storage = root.localStorage) {
  const current = readMeta(storage);
  const next = { ...current, ...patch };
  try {
    storage?.setItem?.(PERSIST_META_KEY, JSON.stringify(next));
  } catch (_error) {
  }
  return next;
}
function legacyPendingTimestamp(storage = root.localStorage) {
  try {
    if (!storage?.getItem?.("cd_sync_dirty")) return 0;
    const value = Number(storage.getItem("cd_sync_ts"));
    return Number.isFinite(value) ? value : 0;
  } catch (_error) {
    return 0;
  }
}
function snapshot() {
  return {
    version: USER_DATA_VERSION,
    keys_revision: CONFIG_KEYS_REVISION,
    writer_generation: WRITER_GENERATION,
    updated_at: Date.now(),
    values: localValues()
  };
}
function hostedBridge() {
  return Boolean(
    root.__DASHBOARDMODERN_HOSTED__ && (root.__DASHBOARDMODERN_BRIDGE_WS__ || root.WebSocket)
  );
}
function sharedStoreEnabled() {
  return Boolean(hostedBridge() && currentProfile());
}
function bridgeRequest(type, payload = {}, { attesa = 8e3, rimanda = false } = {}) {
  if (!hostedBridge()) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const Socket = root.__DASHBOARDMODERN_BRIDGE_WS__ || root.WebSocket;
    const id = 7e5 + Math.floor(Math.random() * 2e5);
    let sent = false;
    let socket;
    let finished = false;
    const timer = root.setTimeout?.(() => {
      if (finished) return;
      try {
        socket?.close?.();
      } catch (_error) {
      }
      finished = true;
      reject(new Error(`${type} timed out`));
    }, attesa);
    const finish = (callback, value) => {
      if (finished) return;
      finished = true;
      if (timer) root.clearTimeout?.(timer);
      try {
        socket?.close?.();
      } catch (_error) {
      }
      callback(value);
    };
    let primaDellaPorta = false;
    const send = (allaPorta = false) => {
      if (finished) return;
      if (sent && !(allaPorta && primaDellaPorta && rimanda)) return;
      primaDellaPorta = !allaPorta && !sent;
      sent = true;
      try {
        socket.send(JSON.stringify({ id, type, ...payload }));
      } catch (error) {
        finish(reject, error);
      }
    };
    try {
      socket = new Socket("ws://dashboardmodern.invalid/api/websocket");
      socket.onmessage = (event) => {
        let message;
        try {
          message = JSON.parse(event?.data || "{}");
        } catch (_error) {
          return;
        }
        if (message.type === "auth_ok") {
          send(true);
          return;
        }
        if (message.type !== "result" || message.id !== id) return;
        if (message.success === false) {
          const errore = new Error(message.error?.message || `${type} failed`);
          if (message.error?.code) errore.code = String(message.error.code);
          finish(reject, errore);
        } else finish(resolve, message.result);
      };
      socket.onerror = () => finish(reject, new Error(`${type} bridge error`));
      root.setTimeout?.(() => {
        if (!sent && !finished && socket?.readyState === 1 && root.__DASHBOARDMODERN_BRIDGE_WS__)
          send();
      }, 25);
    } catch (error) {
      finish(reject, error);
    }
  });
}
root.dmBridgeRequest = bridgeRequest;
function sharedPayload(extra = {}) {
  const payload = { profile: currentProfile(), ...extra };
  const instance = String(root.__DASHBOARDMODERN_INSTANCE__ || "");
  if (instance) payload.entry_id = instance;
  return payload;
}
var ATTESA_DELLA_CONFIGURAZIONE = 12e4;
function sharedGet({ seDiversaDa = 0 } = {}) {
  return bridgeRequest(
    SHARED_GET,
    sharedPayload(Number(seDiversaDa) > 0 ? { se_diversa_da: Number(seDiversaDa) } : {}),
    { rimanda: true, attesa: ATTESA_DELLA_CONFIGURAZIONE }
  );
}
function sharedSet(value, { expectedRevision = null, reset = false } = {}) {
  return bridgeRequest(
    SHARED_SET,
    sharedPayload({
      snapshot: {
        values: value.values,
        keys_revision: value.keys_revision,
        /* Senza questo campo il backend timbra 0 e il recinto scatta CONTRO
         * ogni scatto remoto: due dispositivi aggiornati si rispingerebbero
         * a vicenda — proprio l'oscillazione che il recinto deve fermare. */
        writer_generation: Number(value.writer_generation) || WRITER_GENERATION,
        updated_at: value.updated_at
      },
      ...expectedRevision === null ? {} : { expected_revision: Number(expectedRevision) },
      ...reset ? { reset: true } : {}
    }),
    { attesa: ATTESA_DELLA_CONFIGURAZIONE }
  );
}
function sharedRestoreRevision(revision) {
  return bridgeRequest(SHARED_RESTORE, sharedPayload({ revision: Number(revision) }), {
    attesa: ATTESA_DELLA_CONFIGURAZIONE
  });
}
function chiaviInSospeso(meta = readMeta()) {
  const scritte = Array.isArray(meta.pending_keys) ? meta.pending_keys : [];
  const vive = new Set(scritte.filter((chiave) => CONFIG_KEYS.includes(String(chiave))));
  for (const chiave of state3.dirtyKeys || []) vive.add(chiave);
  return [...vive];
}
function markPending({ schedule = true, key = "" } = {}) {
  if (state3.resetting || state3.hydrating || root.__DASHBOARDMODERN_PERSIST_RESTORE__ || root.__DASHBOARDMODERN_CONFIG_RESETTING__)
    return state3.dirtyAt;
  const now = Date.now();
  state3.dirtyAt = now;
  if (!state3.dirtyKeys) state3.dirtyKeys = /* @__PURE__ */ new Set();
  const nome = String(key || "");
  if (nome && CONFIG_KEYS.includes(nome)) state3.dirtyKeys.add(nome);
  writeMeta({ pending_at: now, pending_keys: chiaviInSospeso() });
  if (schedule && state3.hydrated && hostedBridge()) schedulePush();
  return now;
}
function queuePendingFromStorage(key = "") {
  const nome = String(key || "");
  if (nome && CONFIG_KEYS.includes(nome)) {
    if (!state3.dirtyKeys) state3.dirtyKeys = /* @__PURE__ */ new Set();
    state3.dirtyKeys.add(nome);
  }
  if (state3.dirtyMarkTimer) return;
  state3.dirtyMarkTimer = root.setTimeout?.(() => {
    state3.dirtyMarkTimer = 0;
    markPending();
  }, 0) || 0;
  if (!state3.dirtyMarkTimer) markPending();
}
function rimettiInSospeso(chiavi = []) {
  if (!chiavi.length) return;
  if (!state3.dirtyKeys) state3.dirtyKeys = /* @__PURE__ */ new Set();
  for (const chiave of chiavi) if (CONFIG_KEYS.includes(String(chiave))) state3.dirtyKeys.add(String(chiave));
  state3.dirtyAt = Date.now();
  writeMeta({ pending_at: state3.dirtyAt, pending_keys: chiaviInSospeso() });
}
function improntaDeiValori(values = {}) {
  let h = 2166136261;
  let lunghezza = 0;
  for (const chiave of CONFIG_KEYS) {
    const valore = values?.[chiave];
    if (valore === null || valore === void 0) continue;
    const testo = `${chiave}\0${String(valore)}`;
    lunghezza += testo.length;
    for (let i = 0; i < testo.length; i += 1) {
      h ^= testo.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
  }
  return `${h.toString(16)}-${lunghezza}`;
}
function rememberSynced(revision, updatedAt, values = null) {
  const sincronizzati = values || localValues();
  ricordaBase(sincronizzati);
  state3.dirtyAt = 0;
  state3.dirtyKeys = /* @__PURE__ */ new Set();
  state3.remoteRevision = Number(revision) || 0;
  writeMeta({
    synced_impronta: improntaDeiValori(sincronizzati),
    synced_at: Number(updatedAt) || Date.now(),
    synced_revision: state3.remoteRevision,
    pending_at: 0,
    pending_keys: []
  });
}
async function pushShared(attempt = 0) {
  const value = snapshot();
  const configured = meaningfulLocal(value.values);
  if (!state3.resetting && !configured && state3.remoteConfigured) {
    console.warn("[DashboardModern] empty local configuration not pushed; re-reading shared copy");
    await hydrateRemote({ force: true });
    return false;
  }
  let result;
  try {
    result = await sharedSet(value, {
      expectedRevision: state3.remoteRevision,
      reset: state3.resetting
    });
  } catch (error) {
    console.warn("[DashboardModern] shared config sync failed; local copy kept", error);
    return false;
  }
  const status = String(result?.status || "");
  if (status === "saved" || status === "unchanged") {
    state3.localWasConfigured = configured;
    state3.remoteConfigured = meaningfulConfigValues(result?.snapshot?.values || value.values);
    rememberSynced(result?.snapshot?.revision, result?.snapshot?.updated_at, result?.snapshot?.values || value.values);
    root.dispatchEvent?.(new CustomEvent("dashboardmodern:persistence-saved", { detail: value }));
    return true;
  }
  if (status === "refused-empty") {
    console.warn("[DashboardModern] shared store refused an empty snapshot; restoring it locally");
    return applySharedSnapshot(result.snapshot);
  }
  if (status === "conflict") {
    state3.remoteRevision = Number(result?.snapshot?.revision) || 0;
    state3.remoteConfigured = meaningfulConfigValues(result?.snapshot?.values || {});
    if (attempt >= PUSH_CONFLICT_RETRIES) {
      const rimasto = normalizeSharedSnapshot(result?.snapshot);
      if (rimasto && rimasto.writer_generation < WRITER_GENERATION && configured) {
        console.warn("[DashboardModern] conflict against an older writer; keeping local copy");
        scheduleHydrateRetry(0);
        return false;
      }
      console.warn("[DashboardModern] shared config conflict persisted; keeping the stored copy");
      return applySharedSnapshot(result.snapshot);
    }
    const loro = normalizeSharedSnapshot(result?.snapshot);
    if (loro) {
      const daTenere = chiaviInSospeso();
      const fusi = conLeModificheInSospeso(loro.values, localValues(), daTenere, leggiBase());
      applySharedSnapshot({ ...loro, values: fusi });
      rimettiInSospeso(daTenere);
    }
    return pushShared(attempt + 1);
  }
  console.warn("[DashboardModern] unexpected shared config result", result);
  return false;
}
async function pushLegacyUserData() {
  const value = snapshot();
  try {
    await bridgeRequest("frontend/set_user_data", { key: userDataKey(), value });
    state3.dirtyAt = 0;
    state3.localWasConfigured = meaningfulLocal(value.values);
    writeMeta({ synced_at: value.updated_at, pending_at: 0 });
    root.dispatchEvent?.(new CustomEvent("dashboardmodern:persistence-saved", { detail: value }));
    return true;
  } catch (error) {
    console.warn("[DashboardModern] config sync failed; local copy kept", error);
    return false;
  }
}
async function pushNow() {
  if (!hostedBridge()) return true;
  if (!sharedStoreEnabled()) return pushLegacyUserData();
  if (!state3.hydrated && !state3.resetting) {
    scheduleHydrateRetry(0);
    return false;
  }
  return pushShared();
}
function schedulePush() {
  state3.needsPush = true;
  if (state3.pushPromise) return state3.pushPromise;
  state3.pushPromise = new Promise((resolve) => {
    const run = async () => {
      state3.pushTimer = 0;
      let result = true;
      do {
        state3.needsPush = false;
        result = await pushNow() && result;
      } while (state3.needsPush);
      state3.pushPromise = null;
      resolve(result);
    };
    state3.pushTimer = root.setTimeout?.(run, 140) || 0;
    if (!state3.pushTimer) run();
  });
  return state3.pushPromise;
}
function normalizeRestoredValues(values) {
  const restored = { ...values };
  if (typeof restored.cd_stanze === "string") {
    try {
      restored.cd_stanze = JSON.stringify(
        normalizeSection("rooms", JSON.parse(restored.cd_stanze))
      );
    } catch (_error) {
    }
  }
  if (typeof restored.dm_dashboard_state === "string") {
    try {
      const restoredSnapshot = JSON.parse(restored.dm_dashboard_state);
      restoredSnapshot.sections ||= {};
      restoredSnapshot.sections.rooms = normalizeSection(
        "rooms",
        restoredSnapshot.sections.rooms || []
      );
      if (typeof restored.cd_ev_cars === "string") {
        try {
          restoredSnapshot.sections.ev = normalizeSection(
            "ev",
            JSON.parse(restored.cd_ev_cars) || []
          );
        } catch (_error) {
        }
      }
      restored.dm_dashboard_state = JSON.stringify(restoredSnapshot);
    } catch (_error) {
    }
  }
  return restored;
}
function applyRestoredValues(storage, values) {
  if (!storage || !values || typeof values !== "object" || Array.isArray(values)) return false;
  const restored = normalizeRestoredValues(values);
  for (const key of CONFIG_KEYS) {
    const value = restored[key];
    if (typeof value === "string") storage.setItem(key, value);
    else storage.removeItem?.(key);
  }
  return true;
}
function restoreValues(values) {
  root.__DASHBOARDMODERN_PERSIST_RESTORE__ = true;
  try {
    return applyRestoredValues(root.localStorage, values);
  } finally {
    delete root.__DASHBOARDMODERN_PERSIST_RESTORE__;
  }
}
function refreshRuntimeAfterRestore(remote) {
  const eraRipristino = root.__DASHBOARDMODERN_PERSIST_RESTORE__;
  root.__DASHBOARDMODERN_PERSIST_RESTORE__ = true;
  try {
    root.DashboardModernModules?.store?.migrate?.();
  } catch (error) {
    console.warn(
      "[DashboardModern] canonical state reload after persistence restore failed",
      error
    );
  } finally {
    if (!eraRipristino) delete root.__DASHBOARDMODERN_PERSIST_RESTORE__;
  }
  runSteps(
    [
      /* La mappa delle entita' che il guscio tiene in memoria: senza questo
       * passo restava quella di prima — il MiniPC e il meteo continuavano a
       * leggere le caselle vecchie, e il primo salvataggio dall'editor
       * riscriveva la mappa vecchia sopra quella appena arrivata. */
      [
        "cdApplyCanonicalOverrides",
        () => root.cdApplyCanonicalOverrides?.(
          root.DashboardModernModules?.store?.getSection?.("entityOverrides") || mappaDa(root.localStorage?.getItem?.("cd_entity_overrides")) || {}
        )
      ],
      ["cdEvCarsRefresh", () => root.cdEvCarsRefresh?.()],
      ["buildQuickActions", () => root.buildQuickActions?.()],
      ["cdApplyNavOrder", () => root.cdApplyNavOrder?.()],
      ["cdApplyNavVis", () => root.cdApplyNavVis?.()],
      ["buildTempCards", () => root.buildTempCards?.()],
      ["buildClimaCards", () => root.buildClimaCards?.()],
      /* I Dispositivi della Home: il guscio li disegna solo all'avvio, da
       * quello che il deposito del browser aveva in quel momento. Al primo
       * avvio su un telefono nuovo — o con i dispositivi aggiunti da un altro
       * — il deposito non li aveva, e la Home restava senza «Dispositivi»
       * finche' non si ricaricava la pagina. */
      ["buildDeviceCards", () => root.buildDeviceCards?.()],
      /* Il marchio: la testata la scrive l'avvio, da quello che il deposito
       * del browser aveva in quel momento. Nell'app con piu' case quel
       * deposito puo' essere di un'altra casa, e la configurazione appena
       * arrivata e' l'unica che sa il titolo di questa: senza questo passo
       * restava scritto quello di prima finche' non si riapriva l'app. */
      ["cdApplyBranding", () => root.cdApplyBranding?.()],
      ["render", () => root.render?.()]
    ],
    { onError: stepReporter(root.console, "configurazione ripristinata") }
  );
  root.dispatchEvent?.(new CustomEvent("dashboardmodern:persistence-restored", { detail: remote }));
}
function applySharedSnapshot(rawSnapshot) {
  const normalized2 = normalizeSharedSnapshot(rawSnapshot);
  if (!normalized2) return false;
  const merged = mergeLegacyMissingConfig(normalized2, localValues());
  if (!restoreValues(merged.values)) return false;
  state3.remoteRevision = normalized2.revision;
  state3.remoteConfigured = meaningfulConfigValues(normalized2.values);
  state3.localWasConfigured = meaningfulLocal(localValues());
  rememberSynced(normalized2.revision, normalized2.updated_at, normalized2.values);
  refreshRuntimeAfterRestore(merged);
  return true;
}
async function readLegacyUserData() {
  try {
    const fetchValue = async (key) => (await bridgeRequest("frontend/get_user_data", { key }))?.value;
    const current = await fetchValue(userDataKey());
    return normalizeRemoteSnapshot(current || await fetchValue(legacyUserDataKey()));
  } catch (error) {
    console.warn("[DashboardModern] legacy per-user config not readable", error);
    return null;
  }
}
function revisioneGiaInMano({ local = {}, impronta = "", pendingAt = 0, syncedRevision = 0 } = {}) {
  if (!(Number(syncedRevision) > 0) || Number(pendingAt) > 0 || !impronta) return 0;
  if (!meaningfulConfigValues(local) || improntaDeiValori(local) !== String(impronta)) return 0;
  return Number(syncedRevision);
}
async function hydrateShared() {
  const prima = readMeta();
  const giaInMano = revisioneGiaInMano({
    local: localValues(),
    impronta: prima.synced_impronta,
    pendingAt: Math.max(Number(state3.dirtyAt) || 0, Number(prima.pending_at) || 0),
    syncedRevision: Number(prima.synced_revision) || 0
  });
  const response = await sharedGet({ seDiversaDa: giaInMano });
  state3.lastPullAt = Date.now();
  const local = localValues();
  const meta = readMeta();
  const pendingAt = Math.max(Number(state3.dirtyAt) || 0, Number(meta.pending_at) || 0);
  const syncedRevision = Number(meta.synced_revision) || 0;
  if (response?.unchanged === true) {
    const uguale = giaInMano > 0 && Number(response?.snapshot?.revision) === giaInMano && syncedRevision === giaInMano && revisioneGiaInMano({ local, impronta: meta.synced_impronta, pendingAt, syncedRevision }) === giaInMano;
    if (uguale) {
      state3.remoteRevision = giaInMano;
      state3.remoteConfigured = true;
      state3.localWasConfigured = true;
      return false;
    }
    return hydrateSharedTutta();
  }
  return riconcilia(response, { local, meta, pendingAt, syncedRevision });
}
async function hydrateSharedTutta() {
  const response = await sharedGet();
  state3.lastPullAt = Date.now();
  const local = localValues();
  const meta = readMeta();
  return riconcilia(response, {
    local,
    meta,
    pendingAt: Math.max(Number(state3.dirtyAt) || 0, Number(meta.pending_at) || 0),
    syncedRevision: Number(meta.synced_revision) || 0
  });
}
async function riconcilia(response, { local, meta, pendingAt, syncedRevision }) {
  let stored = normalizeSharedSnapshot(response?.snapshot);
  const recoverable = Array.isArray(response?.recoverable) ? response.recoverable : [];
  if (!stored || !meaningfulConfigValues(stored.values)) {
    const legacy = await readLegacyUserData();
    if (legacy && meaningfulConfigValues(legacy.values)) {
      const migrated = await sharedSet(
        {
          values: mergeLegacyMissingConfig(legacy, local).values,
          keys_revision: legacy.keys_revision,
          updated_at: legacy.updated_at || Date.now()
        },
        { expectedRevision: stored?.revision ?? 0 }
      );
      const adopted = normalizeSharedSnapshot(migrated?.snapshot);
      if (adopted) stored = adopted;
    }
  }
  state3.remoteRevision = stored?.revision || 0;
  state3.remoteConfigured = Boolean(stored && meaningfulConfigValues(stored.values));
  const localConfigured = state3.hydrated ? meaningfulLocal(local) : state3.localWasConfigured;
  const daTenere = chiaviInSospeso(meta);
  const action = sharedReconcileAction({
    snapshot: stored,
    recoverable,
    local,
    localConfigured,
    pendingAt,
    syncedRevision,
    chiaviDaTenere: daTenere
  });
  if (action === "push-local") return await pushShared();
  if (action === "restore-remote") return applySharedSnapshot(stored);
  if (action === "merge-local") {
    const fusi = conLeModificheInSospeso(stored.values, local, daTenere, leggiBase());
    applySharedSnapshot({ ...stored, values: fusi });
    rimettiInSospeso(daTenere);
    return await pushShared();
  }
  if (action === "auto-recover") {
    console.warn("[DashboardModern] shared configuration was empty; restoring the kept revision");
    const restored = await sharedRestoreRevision(recoverable[0].revision);
    return applySharedSnapshot(restored?.snapshot);
  }
  if (action === "in-sync") {
    state3.localWasConfigured = localConfigured;
    rememberSynced(stored.revision, stored.updated_at, stored.values);
    if (Number(stored.keys_revision) < CONFIG_KEYS_REVISION || Number(stored.writer_generation) < WRITER_GENERATION)
      await pushShared();
    return false;
  }
  return false;
}
async function hydrateLegacyUserData() {
  const rawRemote = await migrateLegacyUserData(
    async (key) => (await bridgeRequest("frontend/get_user_data", { key }))?.value,
    (key, value) => bridgeRequest("frontend/set_user_data", { key, value })
  );
  state3.lastPullAt = Date.now();
  const local = localValues();
  const normalizedRemote = normalizeRemoteSnapshot(rawRemote);
  const remote = mergeLegacyMissingConfig(normalizedRemote, local);
  const meta = readMeta();
  const pendingAt = Math.max(Number(state3.dirtyAt) || 0, Number(meta.pending_at) || 0);
  const localConfigured = state3.hydrated ? meaningfulLocal(local) : state3.localWasConfigured;
  const action = persistenceReconcileAction({ remote, localConfigured, pendingAt, local });
  if (action === "push-local") return await pushLegacyUserData();
  if (action === "restore-remote" && remote) {
    if (!restoreValues(remote.values)) return false;
    state3.dirtyAt = 0;
    state3.localWasConfigured = meaningfulLocal(localValues());
    writeMeta({ synced_at: Number(remote.updated_at) || Date.now(), pending_at: 0 });
    refreshRuntimeAfterRestore(remote);
    if (Number(remote.keys_revision) < CONFIG_KEYS_REVISION || remote.migrated_from === "legacy-flat" || !sameConfigValues(localValues(), remote.values))
      await pushLegacyUserData();
    return true;
  }
  if (action === "in-sync" && remote) {
    state3.dirtyAt = 0;
    state3.localWasConfigured = localConfigured;
    writeMeta({ synced_at: Number(remote.updated_at) || Date.now(), pending_at: 0 });
    if (Number(remote.keys_revision) < CONFIG_KEYS_REVISION || remote.migrated_from === "legacy-flat")
      await pushLegacyUserData();
    return false;
  }
  if (action === "unsupported")
    console.warn("[DashboardModern] unsupported remote config snapshot retained without overwrite");
  return false;
}
function scheduleHydrateRetry(failures = state3.transportFailures) {
  if (state3.resetting || !hostedBridge() || state3.hydrateRetryTimer) return;
  const index = Math.min(Math.max(Number(failures) || 0, 0), HYDRATE_RETRY_MS.length - 1);
  state3.hydrateRetryTimer = root.setTimeout?.(() => {
    state3.hydrateRetryTimer = 0;
    hydrateRemote({ force: true }).catch(
      (error) => root.console?.warn?.("[DashboardModern] config hydration retry failed", error)
    );
  }, HYDRATE_RETRY_MS[index]) || 0;
}
async function hydrateRemote(options = {}) {
  const force = options?.force === true;
  if (state3.hydrating || state3.resetting || !force && state3.hydrated || !hostedBridge())
    return false;
  state3.hydrating = true;
  const shared = sharedStoreEnabled();
  try {
    const changed = shared ? await hydrateShared() : await hydrateLegacyUserData();
    state3.hydrated = true;
    state3.transportFailures = 0;
    try {
      root.dispatchEvent?.(
        new CustomEvent("dashboardmodern:persistence-hydrated", { detail: { changed } })
      );
    } catch (_error) {
    }
    return changed;
  } catch (error) {
    console.warn("[DashboardModern] config restore skipped", error);
    if (shared) {
      state3.transportFailures += 1;
      scheduleHydrateRetry();
    } else {
      state3.hydrated = true;
    }
    return false;
  } finally {
    state3.hydrating = false;
  }
}
function scritturaCheCiRiguarda(chiave, istanza = root.__DASHBOARDMODERN_STORAGE_NS__) {
  if (chiave === null || chiave === void 0) return true;
  let nome = String(chiave);
  const spazio = istanza ? `cd_${istanza}_` : "";
  if (spazio) {
    if (!nome.startsWith(spazio)) return false;
    nome = nome.slice(spazio.length);
  }
  return nome === PERSIST_META_KEY || CONFIG_KEYS.includes(nome);
}
function scheduleRemoteRefresh(delay = 0) {
  if (state3.resetting || !hostedBridge()) return;
  if (root.document?.visibilityState === "hidden") return;
  if (state3.refreshTimer) return;
  const elapsed = Date.now() - (Number(state3.lastPullAt) || 0);
  const wait = Math.max(Number(delay) || 0, REMOTE_REFRESH_MIN_MS - elapsed, 0);
  state3.refreshTimer = root.setTimeout?.(() => {
    state3.refreshTimer = 0;
    hydrateRemote({ force: true }).catch(
      (error) => root.console?.warn?.("[DashboardModern] cross-device refresh failed", error)
    );
  }, wait) || 0;
  if (!state3.refreshTimer) hydrateRemote({ force: true });
}
function installStorageMutationBridge() {
  const storage = root.localStorage;
  if (!storage || storage.__dmPersistenceMutationBridge) return false;
  const originalSetItem = storage.setItem?.bind(storage);
  const originalRemoveItem = storage.removeItem?.bind(storage);
  if (!originalSetItem || !originalRemoveItem) return false;
  storage.setItem = function dashboardModernPersistentSetItem(key, value) {
    const managed = CONFIG_KEYS.includes(String(key));
    const before = managed ? storage.getItem(key) : null;
    const result = originalSetItem(key, value);
    if (managed && before !== String(value) && !storage.__dashboardStoreProjecting && !state3.hydrating && !state3.resetting && !root.__DASHBOARDMODERN_PERSIST_RESTORE__ && !root.__DASHBOARDMODERN_CONFIG_RESETTING__)
      queuePendingFromStorage(key);
    return result;
  };
  storage.removeItem = function dashboardModernPersistentRemoveItem(key) {
    const managed = CONFIG_KEYS.includes(String(key));
    const before = managed ? storage.getItem(key) : null;
    const result = originalRemoveItem(key);
    if (managed && before !== null && !storage.__dashboardStoreProjecting && !state3.hydrating && !state3.resetting && !root.__DASHBOARDMODERN_PERSIST_RESTORE__ && !root.__DASHBOARDMODERN_CONFIG_RESETTING__)
      queuePendingFromStorage(key);
    return result;
  };
  storage.__dmPersistenceMutationBridge = true;
  state3.mutationBridgeInstalled = true;
  return true;
}
function resetConfirmation() {
  return t(
    "Eliminare tutta la configurazione GdAHome di questa plancia?",
    "Delete all GdAHome configuration for this dashboard?"
  );
}
var OWN_STORAGE_PREFIXES = Object.freeze(["cd_", "dm_", "dashboardmodern"]);
var isOwnStorageKey = (key) => OWN_STORAGE_PREFIXES.some((prefix) => String(key ?? "").startsWith(prefix));
var storageNamespacePrefix = () => {
  const istanza = root.__DASHBOARDMODERN_STORAGE_NS__;
  return istanza ? `cd_${istanza}_` : "";
};
function clearOwnStorage(storage = root.localStorage) {
  if (!storage) return false;
  const prefisso = storageNamespacePrefix();
  const nostre = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!isOwnStorageKey(key)) continue;
    if (!prefisso) {
      nostre.push(key);
      continue;
    }
    const nome = String(key);
    if (nome.startsWith(prefisso)) nostre.push(nome.slice(prefisso.length));
    else if (!/^(cd_|dm_)/.test(nome)) nostre.push(nome);
  }
  for (const key of nostre) storage.removeItem(key);
  return true;
}
async function resetAllConfig({ skipConfirm = false, reload = true } = {}) {
  if (state3.resetting) return false;
  if (!skipConfirm && root.confirm && !root.confirm(resetConfirmation())) return false;
  state3.resetting = true;
  state3.hydrated = true;
  state3.localWasConfigured = false;
  root.__DASHBOARDMODERN_CONFIG_RESETTING__ = true;
  try {
    if (state3.pushPromise) await state3.pushPromise;
    await Promise.resolve();
  } catch (_error) {
  }
  try {
    clearOwnStorage();
  } catch (error) {
    state3.resetting = false;
    delete root.__DASHBOARDMODERN_CONFIG_RESETTING__;
    root.console?.error?.("[DashboardModern] local reset failed", error);
    return false;
  }
  try {
    root.DashboardModernModules?.store?.reset?.();
  } catch (_error) {
  }
  const empty = snapshot();
  try {
    if (sharedStoreEnabled()) {
      await sharedSet(empty, { reset: true });
      state3.remoteConfigured = false;
      state3.remoteRevision = 0;
    } else if (hostedBridge()) {
      await bridgeRequest("frontend/set_user_data", { key: userDataKey(), value: empty });
    }
  } catch (error) {
    root.console?.warn?.("[DashboardModern] remote reset deferred", error);
    state3.dirtyAt = Date.now();
    writeMeta({ pending_at: state3.dirtyAt });
    state3.needsPush = true;
    schedulePush();
  }
  try {
    clearOwnStorage();
  } catch (_error) {
  }
  root.dispatchEvent?.(new CustomEvent("dashboardmodern:config-reset", { detail: empty }));
  if (reload) root.setTimeout?.(() => reloadDashboard(), 40);
  else {
    state3.resetting = false;
    delete root.__DASHBOARDMODERN_CONFIG_RESETTING__;
  }
  return true;
}
function installResetOwner() {
  if (typeof root.wzResetAll !== "function" || root.wzResetAll.__dmCanonicalReset) return false;
  const canonical = function dashboardModernResetAll() {
    return resetAllConfig();
  };
  canonical.__dmCanonicalReset = true;
  canonical.__dmPrevious = root.wzResetAll;
  root.wzResetAll = canonical;
  state3.resetOwnerInstalled = true;
  return true;
}
function disableLegacySyncState() {
  root.__DASHBOARDMODERN_PERSISTENCE_OWNER__ = "modern-v1";
  for (const key of LEGACY_SYNC_CONTROL_KEYS) {
    try {
      root.localStorage?.removeItem?.(key);
    } catch (_error) {
    }
  }
  try {
    root._cdSyncReqId = -1;
  } catch (_error) {
  }
}
function installConfigPersistenceSection() {
  if (root.__DASHBOARDMODERN_ANTEPRIMA__) {
    state3.installed = true;
    disableLegacySyncState();
    root.cdMarkDirty = () => false;
    root.cdSyncPush = () => Promise.resolve(false);
    root.cdSyncPull = () => Promise.resolve(false);
    return;
  }
  if (state3.installed) {
    disableLegacySyncState();
    installResetOwner();
    installStorageMutationBridge();
    return;
  }
  state3.installed = true;
  state3.localWasConfigured = meaningfulLocal();
  const initialMeta = readMeta();
  const legacyPending = legacyPendingTimestamp();
  state3.dirtyAt = Math.max(Number(initialMeta.pending_at) || 0, legacyPending);
  state3.remoteRevision = Number(initialMeta.synced_revision) || 0;
  if (legacyPending) writeMeta({ pending_at: state3.dirtyAt });
  disableLegacySyncState();
  root.cdMarkDirty = function dashboardModernMarkDirty() {
    return markPending();
  };
  root.cdSyncPush = function dashboardModernSyncPush() {
    if (!state3.hydrated || state3.hydrating) {
      return hydrateRemote().then(() => true);
    }
    markPending({ schedule: false });
    return schedulePush();
  };
  root.cdSyncPull = () => hydrateRemote({ force: true });
  root.dmResetAllConfig = resetAllConfig;
  installResetOwner();
  installStorageMutationBridge();
  root.addEventListener?.("dashboardmodern:legacy-ready", () => {
    disableLegacySyncState();
    installResetOwner();
    installStorageMutationBridge();
    root.setTimeout?.(() => hydrateRemote(), 0);
  });
  root.addEventListener?.("dashboardmodern:runtime-ready", () => {
    disableLegacySyncState();
    installResetOwner();
    installStorageMutationBridge();
    root.setTimeout?.(() => hydrateRemote(), 0);
  });
  root.addEventListener?.("dashboardmodern:store-user-write", () => markPending());
  root.addEventListener?.("focus", () => scheduleRemoteRefresh(40));
  root.addEventListener?.("pageshow", () => scheduleRemoteRefresh(40));
  root.addEventListener?.("storage", (evento) => {
    if (scritturaCheCiRiguarda(evento?.key)) scheduleRemoteRefresh(40);
  });
  root.document?.addEventListener?.("visibilitychange", () => {
    if (root.document?.visibilityState === "visible") scheduleRemoteRefresh(40);
  });
}
senzaCadere(installConfigPersistenceSection);

// src/core/foto-da-entita.js
var clean6 = (value) => String(value ?? "").trim();
var DOMINI_CON_FOTO = Object.freeze(["image", "camera"]);
function eUnaFotoDaEntita(valore) {
  const testo = clean6(typeof valore === "string" ? valore : valore?.url || valore?.path || "");
  const punto = testo.indexOf(".");
  if (punto <= 0 || testo.includes("/") || testo.includes(" ")) return false;
  return DOMINI_CON_FOTO.includes(testo.slice(0, punto).toLowerCase());
}
function fotoDallEntita(valore, states = {}) {
  if (!eUnaFotoDaEntita(valore)) return "";
  const id = clean6(typeof valore === "string" ? valore : valore?.url || valore?.path || "");
  const stato = states?.[id];
  const foto = clean6(stato?.attributes?.entity_picture);
  if (foto) return foto;
  const dominio2 = id.slice(0, id.indexOf("."));
  if (dominio2 === "camera" && stato) return `/api/camera_proxy/${id}`;
  return "";
}

// src/core/foto-dell-auto.js
var clean7 = (value) => String(value ?? "").trim();
var HA_ROOTS = [
  "/local/",
  "/api/",
  "/media/",
  "/hacsfiles/",
  "/static/",
  "/frontend_latest/",
  "/auth/"
];
function integrationAssetRoot(base) {
  try {
    const url = new URL(base);
    const match = url.pathname.match(/^(.*\/api\/dashboardmodern\/[^/]+\/)/);
    return match ? `${url.origin}${match[1]}` : "";
  } catch (_error) {
    return "";
  }
}
var DEL_PONTE = "/dashboardmodern_static/";
var DEL_PONTE_STORTO = `/local${DEL_PONTE}`;
function fotoDelPonte(value) {
  const raw = clean7(typeof value === "string" ? value : value?.url || value?.path || "").replaceAll(
    "\\",
    "/"
  );
  if (raw.startsWith(DEL_PONTE_STORTO)) return raw.slice("/local".length);
  return raw.startsWith(DEL_PONTE) ? raw : "";
}
function indirizzoDellaFotoDellAuto(value, base = "", stati = () => ({})) {
  if (eUnaFotoDaEntita(value))
    return fotoDallEntita(value, typeof stati === "function" ? stati() : stati);
  let raw = typeof value === "string" ? value : value?.url || value?.path || "";
  raw = clean7(raw).replaceAll("\\", "/");
  if (!raw) return "";
  if (raw.startsWith("disegno:")) return srcDaMostrare(immaginePulita({ src: raw }));
  if (/^(?:data:|blob:|https?:)/i.test(raw)) return raw;
  const nelPonte = fotoDelPonte(raw);
  if (nelPonte) return conLaBaseDellaPlancia(nelPonte);
  if (/^(?:file:|[a-z]:\/)/i.test(raw)) return "";
  if (raw.startsWith("/loca/")) raw = `/local/${raw.slice(6)}`;
  else if (raw.startsWith("loca/")) raw = `/local/${raw.slice(5)}`;
  else if (raw.startsWith("/config/www/")) raw = `/local/${raw.slice(12)}`;
  else if (raw.startsWith("config/www/")) raw = `/local/${raw.slice(11)}`;
  else if (raw.startsWith("www/")) raw = `/local/${raw.slice(4)}`;
  else if (raw.startsWith("local/")) raw = `/${raw}`;
  const prefixes = [
    "/config/custom_components/dashboardmodern/frontend/",
    "config/custom_components/dashboardmodern/frontend/",
    "/custom_components/dashboardmodern/frontend/",
    "custom_components/dashboardmodern/frontend/"
  ];
  const prefix = prefixes.find((candidate) => raw.startsWith(candidate));
  if (prefix) {
    const assetRoot = integrationAssetRoot(base);
    return assetRoot ? new URL(raw.slice(prefix.length), assetRoot).href : "";
  }
  if (raw.startsWith("/")) {
    const absolute = raw.replace(/^\/local\/\/+/, "/local/");
    return HA_ROOTS.some((prefix2) => absolute.startsWith(prefix2)) ? absolute : `/local${absolute}`;
  }
  try {
    return new URL(raw.replace(/^\.\//, ""), base).href;
  } catch (_error) {
    return "";
  }
}

// src/core/stato-della-ricarica.js
var clean8 = (value) => String(value ?? "").trim();
var GUASTO = /\b(error|errore|fault|guast|fehler|failure|failed)\b/i;
var STACCATO = /\b(disconnect\w*|scollegat\w*|staccat\w*|unplug\w*|not[ _-]?connected|no[ _-]?vehicle|no[ _-]?car|nessun\w* (auto|veicolo))\b/i;
var NON_IN_CARICA = /\b(not[ _-]?charging|non in carica|discharg\w*|charg\w* (complete|finished|done|stopped|paused)|complete|finished|done|stopped|paused|suspended\w*|waiting|ready|pronta|attesa|completat\w*|in pausa|programmat\w*|rigenerazion\w*)\b/i;
var IN_CARICA = /\b(charging|in carica|ricarica in corso|ricaricando|l[äa]dt|laden|cargando|en charge)\b/i;
var ATTACCATO = /\b(connected|collegat\w*|plugged|plug|attaccat\w*|occupied|preparing|angeschlossen|conectad\w*|branch[ée]e?)\b/i;
var SPENTO = /^(off|false|0|idle|none|available|free|libero|nessuno|standby|inactive)$/i;
var ACCESO = /^(on|true|1|active|attiv[ao])$/i;
var MUTO = /^(unknown|unavailable|none|)$/i;
function codiceDellaRicarica({ stato, collegata = null, potenza = null } = {}) {
  const grezzo = clean8(stato);
  const spazi = grezzo.replace(/_/g, " ");
  const watt = Number(potenza);
  const carica = Number.isFinite(watt) && watt > 10;
  const attaccata = collegata === true;
  const staccata = collegata === false;
  if (/^[aA]$/.test(grezzo)) return "A";
  if (/^[bB]$/.test(grezzo)) return "B";
  if (/^[cCdD]$/.test(grezzo)) return "C";
  if (/^[fF]$/.test(grezzo)) return "F";
  if (!MUTO.test(grezzo)) {
    if (GUASTO.test(spazi)) return "F";
    if (STACCATO.test(spazi)) return "A";
    if (NON_IN_CARICA.test(spazi)) return staccata ? "A" : "B";
    if (IN_CARICA.test(spazi)) return "C";
    if (ATTACCATO.test(spazi)) return carica ? "C" : "B";
    if (ACCESO.test(grezzo)) return "C";
    if (SPENTO.test(grezzo)) return attaccata || carica ? "B" : staccata ? "A" : "N";
  }
  if (carica) return "C";
  if (attaccata) return "B";
  if (staccata) return "A";
  return "";
}
var WATT_CHE_CARICANO = 300;
function laCorrenteDecide(codice, watt) {
  const passano = Number(watt);
  if (watt === null || watt === void 0 || !Number.isFinite(passano)) return codice;
  if (passano < WATT_CHE_CARICANO) return codice;
  return codice === "F" ? "F" : "C";
}
var LETTERE = Object.freeze(["A", "B", "C", "F", "N"]);
var CAVO_DENTRO = /^(on|true|1|home|connected|plugged|collegato|attaccato)$/i;
var CAVO_FUORI = /^(off|false|0|not_home|disconnected|unplugged|scollegato|staccato)$/i;
var CAVO_LETTERA_FUORI = /^[aA]$/;
var CAVO_LETTERA_DENTRO = /^[bBcCdD]$/;
function cavoDalloStato(stato) {
  const grezzo = clean8(stato);
  if (CAVO_LETTERA_DENTRO.test(grezzo)) return true;
  if (CAVO_LETTERA_FUORI.test(grezzo)) return false;
  if (CAVO_DENTRO.test(grezzo)) return true;
  if (CAVO_FUORI.test(grezzo)) return false;
  return null;
}
function eUnaLettera(stato) {
  return /^[abcdfABCDF]$/.test(clean8(stato));
}

// src/core/wallbox-device-binding.js
var clean9 = (value) => String(value ?? "").trim();
var CASELLE_DELLA_WALLBOX = Object.freeze([
  "dm.ev_potenza_wallbox",
  "dm.ev_energia_wallbox_oggi",
  "dm.ev_energia_wallbox_mese",
  "dm.ev_tensione_wallbox",
  "dm.ev_temperatura_wallbox",
  "dm.ev_modalita_ricarica_evcc",
  "dm.ev_energia_sessione",
  "dm.ev_percentuale_solare_sessione",
  /* Il cavo: e' la colonnina a sapere se e' dentro. */
  "dm.ev_cavo_collegato"
]);
var DELLA_WALLBOX = new Set(CASELLE_DELLA_WALLBOX);
function eDellaWallbox(ref) {
  return DELLA_WALLBOX.has(clean9(ref));
}
var COMANDABILE = /^(select|input_select|number|input_number)\./;
function eTargetDiCasa(ref, valore) {
  return clean9(ref) === "dm.ev_target_soc" && COMANDABILE.test(clean9(valore));
}
var PAROLE_DEL_CAVO = /\b(connected|connection|plugged|plug|cavo|cable|collegat\w*|vehicle status|angeschlossen|conectad\w*)\b/i;
var CONNESSIONE_DETTA = /\b(connected|connection|plugged|collegat\w*|attaccat\w*|angeschlossen|conectad\w*)\b/i;
var CARICA_IN_CORSO = /\b(charging|in carica|ricarica in corso|l[\u00e4a]dt|cargando|en charge)\b/i;
var PARLA_DELLA_COLONNINA = /(wall.?box|colonnina|charger|caricatore|evse|ricarica)/i;
var PARLA_DI_OGGI = /(oggi|today|daily|giornalier|_giorno|\bgiorno\b)/i;
var PARLA_D_ALTRO = /(mese|month|mensil|anno|year|annual|settiman|week|session|total|lifetime)/i;
function contatoreProbabileDellaColonnina(states = {}) {
  const trovati = [];
  for (const [id, stato] of Object.entries(states || {})) {
    if (!String(id).startsWith("sensor.")) continue;
    const attributi = stato?.attributes || {};
    const unita2 = clean9(attributi.unit_of_measurement).toLowerCase();
    if (clean9(attributi.device_class) !== "energy" && unita2 !== "kwh" && unita2 !== "wh") continue;
    const dice = `${id} ${clean9(attributi.friendly_name)}`;
    if (!PARLA_DELLA_COLONNINA.test(dice) || !PARLA_DI_OGGI.test(dice)) continue;
    if (PARLA_D_ALTRO.test(dice)) continue;
    trovati.push(id);
  }
  return trovati.length === 1 ? trovati[0] : "";
}
function parlaDelCavo(nome) {
  const testo = String(nome ?? "");
  if (!PAROLE_DEL_CAVO.test(testo)) return false;
  return CONNESSIONE_DETTA.test(testo) || !CARICA_IN_CORSO.test(testo);
}
var PAROLE = Object.freeze({
  colonnina: /\b(wallbox|charger|charging station|ladestation|loadpoint|ladepunkt|evse|go-?e|easee|keba|zaptec|openwb|pulsar|wall connector|colonnina)\b/i,
  sessione: /\b(session|sessione|charged energy|geladene energie|energia caricata)\b/i,
  oggi: /\b(today|oggi|daily|giornaliera|heute|t[äa]glich|hoy)\b/i,
  mese: /\b(month|mese|monthly|mensile|monat|mes)\b/i,
  sole: /\b(solar|pv|autarky|autarkie|autarchia|self.?consumption|sonne)\b/i,
  modalita: /\b(mode|modus|modalit[àa]|charge mode|lademodus)\b/i,
  totale: /\b(total|totale|gesamt|lifetime|cumulat)\b/i,
  /* Il limite di carica: evcc lo chiama «limit SoC», altri «target» o
   * «charge limit». Non «effective» ne' «vehicle», che sono le copie di sola
   * lettura, e non «min», che e' l'altro limite. */
  target: /\b(limit ?soc|limitsoc|soc ?limit|target ?soc|targetsoc|target|charg\w* ?limit|ladelimit|ladeziel|limite (di )?(ri)?carica)\b/i,
  nonTarget: /\b(effective|vehicle|min(imum)?|plan\w*|phase\w*|current|corrente)\b/i
});
var COMANDABILI = /* @__PURE__ */ new Set(["select", "input_select", "number", "input_number"]);
var SOLO_IMPOSTAZIONE = (voce) => clean9(voce?.category).toLowerCase() === "config";
var dominio = (voce) => clean9(voce?.entity_id).split(".")[0];
var parole = (voce, states) => `${clean9(voce?.entity_id)} ${clean9(voce?.name)} ${clean9(
  states?.[clean9(voce?.entity_id)]?.attributes?.friendly_name
)}`.replace(/_/g, " ");
var classe = (voce, states) => clean9(
  voce?.device_class || states?.[clean9(voce?.entity_id)]?.attributes?.device_class
).toLowerCase();
var unita = (voce, states) => clean9(voce?.unit || states?.[clean9(voce?.entity_id)]?.attributes?.unit_of_measurement);
function legaLaWallboxAlDispositivo({ entities = [], states = {} } = {}) {
  const elenco = (Array.isArray(entities) ? entities : []).filter(
    (voce) => voce && !voce.disabled && clean9(voce.entity_id).includes(".")
  );
  const libere = new Set(elenco.map((voce) => clean9(voce.entity_id)));
  const mappa = {};
  const prendi = (ref, domanda, { ancheImpostazioni = false } = {}) => {
    if (mappa[ref]) return false;
    for (const voce of elenco) {
      const id = clean9(voce.entity_id);
      if (!libere.has(id) || SOLO_IMPOSTAZIONE(voce) && !ancheImpostazioni) continue;
      if (!domanda(voce)) continue;
      mappa[ref] = id;
      libere.delete(id);
      return true;
    }
    return false;
  };
  const conClasse = (nome) => (voce) => classe(voce, states) === nome;
  const dice = (chiave) => (voce) => PAROLE[chiave].test(parole(voce, states));
  const percentuale = (voce) => unita(voce, states) === "%";
  const energia = (voce) => conClasse("energy")(voce) || /kwh/i.test(unita(voce, states));
  prendi(
    "dm.ev_modalita_ricarica_evcc",
    (voce) => ["select", "input_select"].includes(dominio(voce)) && dice("modalita")(voce)
  );
  prendi(
    "dm.ev_potenza_wallbox",
    (voce) => conClasse("power")(voce) && (dice("colonnina")(voce) || dominio(voce) === "sensor")
  );
  prendi("dm.ev_energia_sessione", (voce) => energia(voce) && dice("sessione")(voce));
  prendi(
    "dm.ev_energia_wallbox_oggi",
    (voce) => energia(voce) && dice("oggi")(voce) && !dice("mese")(voce)
  );
  prendi("dm.ev_energia_wallbox_mese", (voce) => energia(voce) && dice("mese")(voce));
  prendi("dm.ev_percentuale_solare_sessione", (voce) => percentuale(voce) && dice("sole")(voce));
  prendi("dm.ev_tensione_wallbox", conClasse("voltage"));
  prendi("dm.ev_temperatura_wallbox", conClasse("temperature"));
  prendi(
    "dm.ev_target_soc",
    (voce) => COMANDABILI.has(dominio(voce)) && dice("target")(voce) && !dice("nonTarget")(voce),
    /* Un limite e' un'impostazione per definizione, e le integrazioni lo
     * marcano cosi': qui e' proprio quello che si cerca. */
    { ancheImpostazioni: true }
  );
  prendi(
    "dm.ev_cavo_collegato",
    (voce) => parlaDelCavo(parole(voce, states)) && !dice("nonTarget")(voce) && (dominio(voce) === "binary_sensor" || eUnaLettera(states?.[clean9(voce?.entity_id)]?.state))
  );
  return { mappa, evcc: Boolean(mappa["dm.ev_modalita_ricarica_evcc"]) };
}

// src/core/moto-catalog.js
var pulito = (valore) => String(valore ?? "").trim();
var piatto2 = (valore) => pulito(valore).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
var MOTO_MODELS = Object.freeze({
  Aprilia: [
    "RS 125",
    "RS 457",
    "RS 660",
    "RSV4",
    "Tuono 457",
    "Tuono 660",
    "Tuono V4",
    "Tuareg 660",
    "SR GT 125",
    "SR GT 200",
    "SX 125",
    "RX 125"
  ],
  Askoll: ["eS2", "eS3", "NGS2", "NGS3"],
  Benelli: [
    "BN 125",
    "Leoncino 125",
    "Leoncino 500",
    "Leoncino 800",
    "TRK 502",
    "TRK 502 X",
    "TRK 702",
    "TRK 702 X",
    "752 S",
    "Imperiale 400"
  ],
  Beta: ["RR 125", "RR 300", "RR 350", "RR 390", "Alp 4.0", "Alp X", "Evo 300"],
  BMW: [
    "G 310 R",
    "G 310 GS",
    "F 800 GS",
    "F 900 GS",
    "F 900 R",
    "F 900 XR",
    "R 1250 GS",
    "R 1300 GS",
    "R 1250 RT",
    "R 1300 RT",
    "R 12",
    "R nineT",
    "R 18",
    "S 1000 R",
    "S 1000 RR",
    "S 1000 XR",
    "K 1600 GT",
    "C 400 X",
    "C 400 GT",
    "CE 02",
    "CE 04"
  ],
  CFMoto: [
    "125 NK",
    "300 CL-X",
    "450 NK",
    "450 SR",
    "450 MT",
    "700 CL-X",
    "700 MT",
    "800 NK",
    "800 MT"
  ],
  Ducati: [
    "Monster",
    "Scrambler",
    "Hypermotard 698 Mono",
    "Hypermotard 950",
    "SuperSport 950",
    "DesertX",
    "Multistrada V2",
    "Multistrada V4",
    "Streetfighter V2",
    "Streetfighter V4",
    "Panigale V2",
    "Panigale V4",
    "Diavel V4",
    "XDiavel"
  ],
  Fantic: ["Caballero 125", "Caballero 500", "Caballero 700", "XMF 125", "XEF 125"],
  "Harley-Davidson": [
    "Nightster",
    "Sportster S",
    "Street Bob",
    "Low Rider S",
    "Fat Bob",
    "Fat Boy",
    "Breakout",
    "Heritage Classic",
    "Road King",
    "Street Glide",
    "Road Glide",
    "Pan America 1250"
  ],
  Honda: [
    "Vision 110",
    "SH 125i",
    "SH 150i",
    "SH 350i",
    "SH Mode 125",
    "PCX 125",
    "Forza 125",
    "Forza 350",
    "Forza 750",
    "ADV 350",
    "X-ADV 750",
    "Monkey 125",
    "Super Cub C125",
    "CB 125 R",
    "CB 500 Hornet",
    "CB 750 Hornet",
    "CB 1000 Hornet",
    "CB 650 R",
    "CBR 500 R",
    "CBR 650 R",
    "CBR 1000 RR-R Fireblade",
    "CL 500",
    "CMX 500 Rebel",
    "CMX 1100 Rebel",
    "NX 500",
    "NC 750 X",
    "NT 1100",
    "XL 750 Transalp",
    "CRF 1100 L Africa Twin",
    "GL 1800 Gold Wing"
  ],
  Husqvarna: [
    "Svartpilen 125",
    "Svartpilen 401",
    "Svartpilen 801",
    "Vitpilen 401",
    "Vitpilen 801",
    "Norden 901",
    "701 Enduro",
    "701 Supermoto"
  ],
  Kawasaki: [
    "Z 125",
    "Z 500",
    "Z 650",
    "Z 650 RS",
    "Z 900",
    "Z 900 RS",
    "Z H2",
    "Ninja 125",
    "Ninja 500",
    "Ninja 650",
    "Ninja ZX-6R",
    "Ninja ZX-10R",
    "Ninja 1100 SX",
    "Versys 650",
    "Versys 1100",
    "Vulcan S",
    "Eliminator 500"
  ],
  KTM: [
    "125 Duke",
    "390 Duke",
    "790 Duke",
    "990 Duke",
    "1390 Super Duke R",
    "RC 125",
    "RC 390",
    "390 Adventure",
    "790 Adventure",
    "890 Adventure",
    "1290 Super Adventure S",
    "1390 Super Adventure S",
    "690 SMC R",
    "690 Enduro R"
  ],
  Kymco: [
    "Agility 125",
    "Like 125",
    "People S 125",
    "Downtown 350",
    "DT X360",
    "Xciting S 400",
    "AK 550",
    "CV3"
  ],
  Lambretta: ["V125", "V200", "G350", "X300"],
  "Moto Guzzi": ["V7", "V85 TT", "V100 Mandello", "Stelvio"],
  "Moto Morini": ["Seiemmezzo", "Calibro 700", "X-Cape 650", "X-Cape 1200"],
  "MV Agusta": ["Brutale", "Dragster", "F3", "Superveloce", "Turismo Veloce", "Enduro Veloce"],
  NIU: ["MQi GT", "NQi GTS", "RQi"],
  Peugeot: ["Kisbee 50", "Tweet 125", "Django 125", "Pulsion 125", "XP400", "Metropolis 400"],
  Piaggio: [
    "Piaggio 1",
    "Liberty 125",
    "Medley 125",
    "Medley 150",
    "Beverly 300",
    "Beverly 400",
    "MP3 300",
    "MP3 400",
    "MP3 530"
  ],
  "QJ Motor": ["SRK 400", "SRT 550", "SRT 800"],
  "Royal Enfield": [
    "Hunter 350",
    "Classic 350",
    "Meteor 350",
    "Himalayan 450",
    "Guerrilla 450",
    "Interceptor 650",
    "Continental GT 650",
    "Super Meteor 650",
    "Shotgun 650",
    "Bear 650"
  ],
  Silence: ["S01", "S02"],
  Suzuki: [
    "Address 125",
    "Avenis 125",
    "Burgman 400",
    "SV 650",
    "GSX-8S",
    "GSX-8R",
    "GSX-S1000",
    "GSX-S1000GT",
    "Hayabusa",
    "V-Strom 650",
    "V-Strom 800",
    "V-Strom 1050",
    "DR-Z4S"
  ],
  SYM: ["Fiddle 125", "Symphony 125", "Jet 14", "ADX 125", "HD 300", "Joymax Z+", "Maxsym TL 508"],
  Triumph: [
    "Speed 400",
    "Scrambler 400 X",
    "Trident 660",
    "Tiger Sport 660",
    "Daytona 660",
    "Street Triple 765",
    "Speed Triple 1200",
    "Tiger 900",
    "Tiger 1200",
    "Bonneville T100",
    "Bonneville T120",
    "Speed Twin 900",
    "Speed Twin 1200",
    "Scrambler 900",
    "Scrambler 1200",
    "Rocket 3"
  ],
  Vespa: [
    "Primavera 50",
    "Primavera 125",
    "Primavera 150",
    "Sprint 125",
    "Sprint 150",
    "GTS 125",
    "GTS 300",
    "GTV 300",
    "Elettrica"
  ],
  Voge: ["SR4 Max", "Valico 525 DSX", "Valico 900 DSX"],
  Yamaha: [
    "D'elight 125",
    "RayZR",
    "NMAX 125",
    "NMAX 155",
    "XMAX 125",
    "XMAX 300",
    "TMAX",
    "Tricity 125",
    "Tricity 300",
    "MT-125",
    "MT-03",
    "MT-07",
    "MT-09",
    "MT-10",
    "R125",
    "R3",
    "R7",
    "R9",
    "R1",
    "XSR 125",
    "XSR 700",
    "XSR 900",
    "Tracer 7",
    "Tracer 9",
    "Ténéré 700",
    "Niken GT"
  ],
  Zero: ["S", "SR", "SR/F", "SR/S", "DSR/X", "FX", "FXE"],
  Zontes: [
    "125M",
    "310M",
    "350D",
    "350E",
    "350T",
    "350X",
    "350R",
    "350GK",
    "368D",
    "368E",
    "368G",
    "703F",
    "703RR"
  ]
});
var MOTO_BRANDS = Object.freeze(
  Object.keys(MOTO_MODELS).sort((a, b) => a.localeCompare(b, "it", { sensitivity: "base" }))
);
function modelliDellaMoto(marca) {
  const cercata = piatto2(marca);
  if (!cercata) return [];
  const nome = MOTO_BRANDS.find((una) => piatto2(una) === cercata);
  return nome ? MOTO_MODELS[nome] : [];
}
function eUnModelloDellaMarca(marca, modello) {
  const cercato = piatto2(modello);
  return Boolean(cercato) && modelliDellaMoto(marca).some((uno) => piatto2(uno) === cercato);
}
var MARCHE_ELETTRICHE = Object.freeze(["Askoll", "NIU", "Silence", "Zero"]);
var MODELLI_ELETTRICI = Object.freeze({
  BMW: ["CE 02", "CE 04"],
  Piaggio: ["Piaggio 1"],
  Vespa: ["Elettrica"]
});
function eUnaMotoElettrica(marca, modello) {
  const laMarca = piatto2(marca);
  if (!laMarca) return false;
  if (MARCHE_ELETTRICHE.some((una) => piatto2(una) === laMarca)) return true;
  const ilModello = piatto2(modello);
  if (!ilModello) return false;
  const voce = Object.entries(MODELLI_ELETTRICI).find(([una]) => piatto2(una) === laMarca);
  return Boolean(voce) && voce[1].some((uno) => piatto2(uno) === ilModello);
}

// src/core/vehicle-model.js
var clean10 = (value) => String(value ?? "").trim();
var VEHICLE_KEY_FIELD = "uid";
var VEHICLE_ID_PREFIX = "auto";
var VEHICLE_SEQ_FIELD = "vehicle_seq";
var VEHICLE_OVERRIDES_FIELD = "ov";
var VEHICLE_PHOTO_FIELDS = Object.freeze({ idle: "img", plugged: "imgPlugged" });
var VEHICLE_CAPACITY_FIELD = "kwh";
var CASELLA_DELLA_CAPACITA = "dm.ev_capacita_batteria";
function kilowattoraDalloStato(stato) {
  const n = Number(clean10(stato?.state).replace(",", "."));
  if (!clean10(stato?.state) || !Number.isFinite(n)) return null;
  const unita2 = clean10(stato?.attributes?.unit_of_measurement).toLowerCase();
  const kwh = unita2 === "wh" ? n / 1e3 : unita2 === "mwh" ? n * 1e3 : n;
  return kwh > 0 && kwh <= 300 ? kwh : null;
}
function capacitaDellaBatteria(car = {}, states = null) {
  const letto = Number(clean10(car?.[VEHICLE_CAPACITY_FIELD]).replace(",", "."));
  if (Number.isFinite(letto) && letto > 0) return letto;
  if (!states || typeof states !== "object") return null;
  const sensore = clean10((car?.ov || car?.overrides || {})[CASELLA_DELLA_CAPACITA]);
  if (!sensore || sensore.startsWith("dm.")) return null;
  return kilowattoraDalloStato(states[sensore]);
}
var MEZZO_FIELD = "mezzo";
var MEZZI = Object.freeze(["auto", "moto"]);
function mezzoDelVeicolo(valore) {
  return clean10(valore).toLowerCase() === "moto" ? "moto" : "";
}
var eUnaMoto = (car = {}) => mezzoDelVeicolo(car?.[MEZZO_FIELD]) === "moto";
var MEZZO_DI_CASA_KEY = "cd_ev_mezzo";
function mezzoInUso(car, diCasa = "") {
  return car ? mezzoDelVeicolo(car[MEZZO_FIELD]) : mezzoDelVeicolo(diCasa);
}
var VEHICLE_FIELDS = Object.freeze([
  VEHICLE_KEY_FIELD,
  "name",
  "brand",
  "model",
  "icon",
  "tipo",
  MEZZO_FIELD,
  VEHICLE_CAPACITY_FIELD,
  VEHICLE_PHOTO_FIELDS.idle,
  VEHICLE_PHOTO_FIELDS.plugged
]);
var TIPI_MOTORE = Object.freeze(["elettrica", "termica", "ibrida"]);
function tipoMotore(valore) {
  const voce = clean10(valore).toLowerCase();
  if (voce === "termica" || voce === "ibrida") return voce;
  return "";
}
var MOTORE_DI_CASA_KEY = "cd_ev_motore";
var CAPACITA_DI_CASA_KEY = "cd_ev_kwh";
function motoreDellaVettura(car, diCasa = "") {
  return car ? motoreDelVeicolo(car) : tipoMotore(diCasa);
}
var ELETTRICA_DETTA = "elettrica";
var dettaElettrica = (car) => clean10(car?.tipo).toLowerCase() === ELETTRICA_DETTA;
function laMotoSiRicarica(car = {}) {
  if (eUnaMotoElettrica(car.brand, car.model)) return true;
  if (clean10(car[VEHICLE_CAPACITY_FIELD])) return true;
  const caselle = isObject(car[VEHICLE_OVERRIDES_FIELD]) ? car[VEHICLE_OVERRIDES_FIELD] : {};
  return Boolean(clean10(caselle["dm.ev_batteria_auto"]));
}
function motoreDelVeicolo(car) {
  const tipo = tipoMotore(car?.tipo);
  if (tipo || !car || !eUnaMoto(car)) return tipo;
  if (dettaElettrica(car)) return "";
  return laMotoSiRicarica(car) ? "" : "termica";
}
function motoreDaScrivere(valore, { moto = false, detta = false } = {}) {
  return tipoMotore(valore) || (moto && detta ? ELETTRICA_DETTA : "");
}
var siRicarica = (car = {}) => motoreDelVeicolo(car) !== "termica";
var isObject = (value) => value && typeof value === "object" && !Array.isArray(value);
var array = (value) => Array.isArray(value) ? value.filter(Boolean) : [];
var richiestaDelSegno = (list, metadata) => ({
  elenco: array(list),
  metadata: isObject(metadata) ? metadata : {},
  prefisso: VEHICLE_ID_PREFIX,
  identificativo: (car) => car?.[VEHICLE_KEY_FIELD],
  campoSegno: VEHICLE_SEQ_FIELD,
  minimo: 0
});
function altoSegnoVeicoli(list = [], metadata = {}) {
  return segnoPiuAlto(richiestaDelSegno(list, metadata));
}
function nuovoVeicoloId(list = [], metadata = {}) {
  return prossimoIdentificativo(richiestaDelSegno(list, metadata));
}
function normalizeVehicle(input = {}, index = 0) {
  const source = isObject(input) ? input : {};
  const overrides = isObject(source[VEHICLE_OVERRIDES_FIELD]) ? source[VEHICLE_OVERRIDES_FIELD] : {};
  const car = {
    /* Quello che non conosciamo resta.
     *
     * Un profilo porta anche campi che non appartengono a questo modello: l'id
     * canonico con cui lo store lo indicizza, l'interruttore che dice se e'
     * attiva, e domani chissa'. Riscrivendo l'oggetto da zero sparivano — e lo
     * store, non trovando piu' l'id, gliene assegnava uno nuovo: la stessa auto
     * diventava un'altra a ogni salvataggio. Un padrone che scarta cio' che non
     * capisce non e' meglio dei sei che c'erano prima. */
    ...source,
    /* Un profilo scritto prima che gli uid esistessero ne riceve uno qui, dalla
     * sua posizione — e da quel momento se lo tiene, perche' viene scritto. */
    [VEHICLE_KEY_FIELD]: clean10(source[VEHICLE_KEY_FIELD]) || `${VEHICLE_ID_PREFIX}-${index + 1}`,
    name: clean10(source.name),
    brand: clean10(source.brand),
    model: clean10(source.model),
    icon: clean10(source.icon),
    /* L'«elettrica» detta per esteso resta scritta solo su una moto: e' li'
     * che il vuoto non la dice piu' (`motoreDelVeicolo`). */
    tipo: motoreDaScrivere(source.tipo, {
      moto: mezzoDelVeicolo(source[MEZZO_FIELD]) === "moto",
      detta: dettaElettrica(source)
    }),
    [MEZZO_FIELD]: mezzoDelVeicolo(source[MEZZO_FIELD]),
    [VEHICLE_CAPACITY_FIELD]: clean10(source[VEHICLE_CAPACITY_FIELD]),
    [VEHICLE_OVERRIDES_FIELD]: Object.fromEntries(
      Object.entries(overrides).map(([chiave, valore]) => [clean10(chiave), clean10(valore)]).filter(([chiave, valore]) => chiave.startsWith("dm.ev_") && valore)
    )
  };
  for (const campo of Object.values(VEHICLE_PHOTO_FIELDS)) {
    const valore = source[campo];
    car[campo] = clean10(typeof valore === "string" ? valore : valore?.url || valore?.path || "");
  }
  return car;
}
function vehicleLabel(car = {}, index = 0, fallback = "Auto") {
  return clean10(car?.name) || `${fallback} ${index + 1}`;
}
function vehicleList(stored = []) {
  const prese = /* @__PURE__ */ new Set();
  return array(stored).map((car, index) => {
    const normalizzata = normalizeVehicle(car, index);
    let uid = normalizzata[VEHICLE_KEY_FIELD];
    for (let numero3 = 2; prese.has(uid); numero3 += 1)
      uid = `${normalizzata[VEHICLE_KEY_FIELD]}-${numero3}`;
    prese.add(uid);
    return uid === normalizzata[VEHICLE_KEY_FIELD] ? normalizzata : { ...normalizzata, [VEHICLE_KEY_FIELD]: uid };
  });
}
function storedVehicles(list = [], metadata = {}) {
  const auto = vehicleList(list);
  return {
    cars: auto,
    metadata: {
      ...isObject(metadata) ? metadata : {},
      [VEHICLE_SEQ_FIELD]: altoSegnoVeicoli(auto, metadata)
    }
  };
}
function nuovoVeicolo(list = [], nome = "", metadata = {}) {
  return normalizeVehicle({
    [VEHICLE_KEY_FIELD]: nuovoVeicoloId(list, metadata),
    name: clean10(nome)
  });
}
function vehicleIndex(list = [], uid = "") {
  const cercato = clean10(uid);
  if (!cercato) return -1;
  return array(list).findIndex((car) => clean10(car?.[VEHICLE_KEY_FIELD]) === cercato);
}
function pickVehicle(list = [], scelta = "") {
  const auto = array(list);
  const riferimento = clean10(scelta);
  if (!riferimento) return auto[0] || null;
  const perUid = auto.find((car) => clean10(car?.[VEHICLE_KEY_FIELD]) === riferimento);
  if (perUid) return perUid;
  const posizione = Number.parseInt(riferimento, 10);
  if (Number.isInteger(posizione) && posizione >= 0 && posizione < auto.length)
    return auto[posizione];
  return auto[0] || null;
}
function vehiclePhotos(car = {}) {
  return {
    idle: clean10(car?.[VEHICLE_PHOTO_FIELDS.idle]),
    plugged: clean10(car?.[VEHICLE_PHOTO_FIELDS.plugged])
  };
}
function vehiclePhoto(car = {}, plugged = false) {
  const foto = vehiclePhotos(car);
  return plugged && foto.plugged || foto.idle || foto.plugged || "";
}
function updateVehicle(list = [], uid, patch = {}) {
  const cercato = clean10(uid);
  if (!cercato) return array(list);
  return array(list).map(
    (car) => clean10(car?.[VEHICLE_KEY_FIELD]) === cercato ? (
      /* L'uid non si riscrive mai da qui: e' l'intera ragione per cui esiste. */
      { ...car, ...patch, [VEHICLE_KEY_FIELD]: car[VEHICLE_KEY_FIELD] }
    ) : car
  );
}
function accogliAutoDalDispositivo(list = [], {
  name = "",
  mappa = {},
  tipo = "",
  mezzo = "",
  aperta = "",
  metadata = {},
  comeNuova = false
} = {}) {
  const auto = vehicleList(list);
  const eMoto = mezzoDelVeicolo(mezzo) === "moto" ? { [MEZZO_FIELD]: "moto" } : {};
  const nome = clean10(name);
  const chiaveAperta = clean10(aperta);
  const caselle = Object.fromEntries(
    Object.entries(isObject(mappa) ? mappa : {}).map(([chiave, valore]) => [clean10(chiave), clean10(valore)]).filter(([chiave, valore]) => chiave.startsWith("dm.ev_") && valore)
  );
  const perNome = nome && auto.find((car) => clean10(car?.name) === nome) || null;
  const bersaglio = comeNuova ? perNome : chiaveAperta && auto.find((car) => clean10(car?.[VEHICLE_KEY_FIELD]) === chiaveAperta) || perNome;
  if (bersaglio) {
    const uid = clean10(bersaglio[VEHICLE_KEY_FIELD]);
    const mappatura = { ...bersaglio[VEHICLE_OVERRIDES_FIELD] || {}, ...caselle };
    return {
      cars: updateVehicle(auto, uid, {
        [VEHICLE_OVERRIDES_FIELD]: mappatura,
        overrides: mappatura,
        /* Il motore lo dice chi l'ha dichiarato; l'integrazione parla solo
         * dove nessuno ha ancora detto niente. */
        ...tipoMotore(bersaglio.tipo) || !tipoMotore(tipo) ? {} : { tipo: tipoMotore(tipo) },
        ...eMoto
      }),
      uid,
      nuova: false
    };
  }
  const nata = {
    ...nuovoVeicolo(auto, nome, metadata),
    tipo: tipoMotore(tipo),
    ...eMoto,
    [VEHICLE_OVERRIDES_FIELD]: caselle,
    overrides: caselle
  };
  return { cars: [...auto, nata], uid: clean10(nata[VEHICLE_KEY_FIELD]), nuova: true };
}
function caselleCheCambierebbero(list = [], { name = "", mappa = {}, aperta = "", vive = () => true } = {}) {
  const niente = { auto: null, caselle: [], omonima: false };
  const chiaveAperta = clean10(aperta);
  if (!chiaveAperta) return niente;
  const bersaglio = vehicleList(list).find(
    (car) => clean10(car?.[VEHICLE_KEY_FIELD]) === chiaveAperta
  );
  if (!bersaglio || clean10(bersaglio.name) === clean10(name)) return niente;
  const sue = bersaglio[VEHICLE_OVERRIDES_FIELD] || {};
  const caselle = Object.entries(isObject(mappa) ? mappa : {}).map(([chiave, valore]) => [clean10(chiave), clean10(valore)]).filter(([chiave, valore]) => {
    if (!chiave.startsWith("dm.ev_") || !valore) return false;
    const adesso = clean10(sue[chiave]);
    return Boolean(adesso) && adesso !== valore && Boolean(vive(adesso));
  }).map(([chiave]) => chiave);
  if (!caselle.length) return niente;
  return {
    auto: { uid: chiaveAperta, name: clean10(bersaglio.name) },
    caselle,
    /* C'e' gia' un'altra auto con il nome del dispositivo: «un'altra auto»
     * vuol dire quella, non una in piu'. */
    omonima: vehicleList(list).some((car) => clean10(car?.name) === clean10(name))
  };
}
function conLeCaselleScritte(list = [], uid, caselle = {}, eDiCasa = () => false) {
  const auto = array(list);
  const cercato = clean10(uid);
  const posto = cercato ? vehicleIndex(auto, cercato) : -1;
  if (posto < 0) return { cars: auto, cambiato: false };
  const sue = auto[posto]?.[VEHICLE_OVERRIDES_FIELD];
  const mappa = sue && typeof sue === "object" && !Array.isArray(sue) ? sue : {};
  const prossime = { ...mappa };
  let cambiato = false;
  for (const [chiave, valore] of Object.entries(caselle || {})) {
    const ref = clean10(chiave);
    if (!ref.startsWith("dm.ev_")) continue;
    if (eDiCasa(ref, valore)) continue;
    const scritto2 = clean10(valore);
    if (!scritto2 || clean10(mappa[ref]) === scritto2) continue;
    prossime[ref] = scritto2;
    cambiato = true;
  }
  if (!cambiato) return { cars: auto, cambiato: false };
  return {
    cars: updateVehicle(auto, cercato, { [VEHICLE_OVERRIDES_FIELD]: prossime }),
    cambiato: true
  };
}
function normalizzaModello(value) {
  return clean10(value).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9+#]+/g, " ").trim();
}
function stessoModello(a, b) {
  const uno = normalizzaModello(a);
  const due = normalizzaModello(b);
  if (!uno || !due) return false;
  if (uno === due) return true;
  return ` ${uno} `.includes(` ${due} `) || ` ${due} `.includes(` ${uno} `);
}
function laVetturaDelleCaselle({
  elenco = [],
  chiave = null,
  nomeScritto = "",
  inUso = null
} = {}) {
  const auto = array(elenco);
  if (!auto.length) return { auto: null, motivo: "nessuna-auto" };
  if (chiave === "") return { auto: null, motivo: "auto-che-nasce" };
  const cercata = clean10(chiave);
  if (cercata) {
    const trovata = auto.find((car) => clean10(car?.[VEHICLE_KEY_FIELD]) === cercata) || null;
    if (trovata) return { auto: trovata, motivo: "" };
    return { auto: null, motivo: "chiave-sparita" };
  }
  const nome = clean10(nomeScritto);
  const omonima = nome ? auto.find((car) => clean10(car?.name) === nome) || null : null;
  if (nome && !omonima) return { auto: null, motivo: "nome-nuovo" };
  if (omonima) return { auto: omonima, motivo: "" };
  return inUso ? { auto: inUso, motivo: "" } : { auto: null, motivo: "nessuna-in-uso" };
}
var PAROLE_DEL_RIFIUTO = Object.freeze([
  Object.freeze({
    /* L'integrazione dell'auto non parla piu' col suo servizio.
     *
     * Si riconosce dalle parole che scrive l'integrazione stessa — gettone,
     * sessione scaduta, credenziali — non da un codice HTTP. Un 401 o un 403
     * nudi sono un'altra cosa (vedi sotto), e confonderli manderebbe chi legge
     * a riconnettere un'integrazione che sta benissimo. */
    chiave: "autenticazione",
    segni: /\btoken\b|authenticat|autentic|credential|session (has )?expired|expired session|invalid.{0,12}(login|session|key)|re-?auth/i
  }),
  Object.freeze({
    /* Home Assistant non autorizza CHI GUARDA a comandare quell'entita'.
     *
     * «Unauthorized», «Forbidden», un 401 o un 403 senza altro: qui
     * l'integrazione dell'auto e' sana, e a mancare e' il permesso dell'utente
     * della plancia — o l'entita' e' esposta in sola lettura. Riconnettere
     * l'integrazione non servirebbe a niente. */
    chiave: "permesso",
    segni: /unauthor|not authorized|forbidden|not allowed|permission|\b401\b|\b403\b/i
  }),
  Object.freeze({
    chiave: "non-raggiungibile",
    segni: /time[ -]?out|timed out|unreachable|unavailable|not responding|no response|offline|connection (refused|reset|error)|\b50[234]\b/i
  })
]);
function ragioneDelRifiuto(messaggio) {
  const testo = String(messaggio ?? "").trim();
  if (!testo) return "";
  return PAROLE_DEL_RIFIUTO.find((voce) => voce.segni.test(testo))?.chiave || "";
}
function laMappaViva(viva = {}, ov = {}) {
  const prossime = {};
  for (const [chiave, valore] of Object.entries(viva || {}))
    if (!String(chiave).startsWith("dm.ev_") || eDellaWallbox(chiave)) prossime[chiave] = valore;
  for (const [chiave, valore] of Object.entries(ov || {}))
    if (!eDellaWallbox(chiave) || !clean10(prossime[chiave])) prossime[chiave] = valore;
  return prossime;
}
function leCaselleDaAdottare(viva = {}, ov = {}) {
  const fuori = {};
  for (const [chiave, valore] of Object.entries(viva || {})) {
    if (!String(chiave).startsWith("dm.ev_") || eDellaWallbox(chiave)) continue;
    if (!clean10(valore) || clean10(ov?.[chiave])) continue;
    fuori[chiave] = valore;
  }
  return fuori;
}

// src/core/energy-calculations.js
var number = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
function nonNegative(value) {
  return Math.max(0, number(value));
}
function periodDelta(start, end) {
  const first = number(start);
  const last = number(end);
  if (last >= first) return last - first;
  return nonNegative(last);
}
function sumEnergy(values = []) {
  return values.reduce((total, value) => total + nonNegative(value), 0);
}
function energyBalance({
  solar = 0,
  gridImport = 0,
  gridExport = 0,
  batteryCharge = 0,
  batteryDischarge = 0
} = {}) {
  const production = nonNegative(solar);
  const imported = nonNegative(gridImport);
  const exported = nonNegative(gridExport);
  const charged = nonNegative(batteryCharge);
  const discharged = nonNegative(batteryDischarge);
  const consumption = nonNegative(production + imported + discharged - exported - charged);
  const selfConsumed = Math.min(production, nonNegative(production - exported));
  return Object.freeze({
    production,
    consumption,
    imported,
    exported,
    charged,
    discharged,
    selfConsumed
  });
}
function energyPercentages(balance = {}) {
  const production = nonNegative(balance.production);
  const consumption = nonNegative(balance.consumption);
  const selfConsumed = nonNegative(balance.selfConsumed);
  return Object.freeze({
    selfConsumption: production > 0 ? Math.min(100, selfConsumed / production * 100) : 0,
    selfSufficiency: consumption > 0 ? Math.min(100, selfConsumed / consumption * 100) : 0
  });
}
function energyCost({ imported = 0, exported = 0 } = {}, { importPrice = 0, exportPrice = 0 } = {}) {
  const importCost = nonNegative(imported) * nonNegative(importPrice);
  const exportCredit = nonNegative(exported) * nonNegative(exportPrice);
  return Object.freeze({ importCost, exportCredit, netCost: importCost - exportCredit });
}
var DEFAULT_IMPORT_RATE = 0.25;
var DEFAULT_EXPORT_RATE = 0.1;
var somigliaAUnaEntita = (value) => /^[a-z_][\w-]*\.[\w.-]+$/i.test(value);
function resolveRate(raw, states = {}, fallback = 0) {
  const testo = String(raw ?? "").trim();
  if (!testo) return fallback;
  const sorgente = somigliaAUnaEntita(testo) ? states?.[testo]?.state ?? states?.[testo] : testo;
  const parsed = Number(String(sorgente ?? "").replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
function importRateEntity(model = {}) {
  return String(model?.rates?.import_entity ?? "").trim();
}

// src/core/fasce-della-tariffa.js
var pulito2 = (valore) => String(valore ?? "").trim();
var CHIAVE_FASCE = "cd_fasce_kwh";
var QUANTE_FASCE = Object.freeze([0, 2, 3]);
var ORARI_DI_SERIE = Object.freeze({
  2: Object.freeze(["08:00", "19:00"]),
  3: Object.freeze(["08:00", "19:00", "23:00"])
});
function minutiDellOra(valore) {
  const testo = pulito2(valore);
  const pezzi = /^(\d{1,2})(?::(\d{2}))?$/.exec(testo);
  if (!pezzi) return null;
  const ore = Number(pezzi[1]);
  const minuti = pezzi[2] === void 0 ? 0 : Number(pezzi[2]);
  if (!Number.isInteger(ore) || ore < 0 || ore > 23) return null;
  if (!Number.isInteger(minuti) || minuti < 0 || minuti > 59) return null;
  return ore * 60 + minuti;
}
function minutiDiUnaFascia(valore) {
  if (typeof valore === "number")
    return Number.isInteger(valore) && valore >= 0 && valore <= 1439 ? valore : null;
  return minutiDellOra(valore);
}
function oraDeiMinuti(minuti) {
  const tutti = Number(minuti);
  if (!Number.isFinite(tutti)) return "";
  const dentro = (Math.round(tutti) % 1440 + 1440) % 1440;
  return `${String(Math.floor(dentro / 60)).padStart(2, "0")}:${String(dentro % 60).padStart(2, "0")}`;
}
function prezzoPulito(valore) {
  const numero3 = Number(String(valore ?? "").replace(",", "."));
  return Number.isFinite(numero3) && numero3 > 0 ? numero3 : null;
}
function normalizzaLeFasce(salvato) {
  const dato = salvato && typeof salvato === "object" && !Array.isArray(salvato) ? salvato : {};
  const quante = QUANTE_FASCE.includes(Number(dato.quante)) ? Number(dato.quante) : 0;
  const salvate = Array.isArray(dato.voci) ? dato.voci : [];
  const voci = [];
  for (let indice = 0; indice < quante; indice += 1) {
    const voce = salvate[indice] && typeof salvate[indice] === "object" ? salvate[indice] : {};
    const dalle = minutiDiUnaFascia(voce.dalle);
    voci.push({
      dalle: dalle === null ? minutiDellOra(ORARI_DI_SERIE[quante]?.[indice]) || 0 : dalle,
      prezzo: prezzoPulito(voce.prezzo)
    });
  }
  voci.sort((una, altra) => una.dalle - altra.dalle);
  for (let indice = 1; indice < voci.length; indice += 1)
    if (voci[indice].dalle <= voci[indice - 1].dalle)
      voci[indice].dalle = Math.min(1439, voci[indice - 1].dalle + 1);
  const festivi = Number(dato.festivi);
  return {
    quante,
    voci,
    /* Quale fascia vale il sabato e la domenica, quando ce n'e' una: in Italia
     * il weekend sta tutto in F3, e senza questa riga chi ha tre fasce si
     * troverebbe il sabato pomeriggio contato come un mercoledi'. Indice a
     * partire da zero, oppure -1 per «nessuna regola». */
    festivi: Number.isInteger(festivi) && festivi >= 0 && festivi < quante ? festivi : -1
  };
}
function leFasceValgono(config) {
  return Boolean(config?.quante) && (config.voci || []).some((voce) => voce.prezzo !== null);
}
function fasciaInVigore(config, adesso = /* @__PURE__ */ new Date()) {
  const fasce = config && Array.isArray(config.voci) ? config : normalizzaLeFasce(config);
  if (!fasce.quante || !fasce.voci.length) return -1;
  const istante = adesso instanceof Date && !Number.isNaN(adesso.getTime()) ? adesso : /* @__PURE__ */ new Date();
  const giorno = istante.getDay();
  if (fasce.festivi >= 0 && (giorno === 0 || giorno === 6)) return fasce.festivi;
  return fasciaDelleOre(fasce, istante.getHours() * 60 + istante.getMinutes());
}
function fasciaDelleOre(config, minuti) {
  const fasce = config && Array.isArray(config.voci) ? config : normalizzaLeFasce(config);
  if (!fasce.quante || !fasce.voci.length) return -1;
  const dentro = Number(minuti);
  if (!Number.isFinite(dentro)) return -1;
  let scelta = fasce.voci.length - 1;
  for (let indice = 0; indice < fasce.voci.length; indice += 1)
    if (fasce.voci[indice].dalle <= dentro) scelta = indice;
  return scelta;
}
function prezzoDellaFascia(config, ripiego, adesso = /* @__PURE__ */ new Date()) {
  const fasce = config && Array.isArray(config.voci) ? config : normalizzaLeFasce(config);
  const quale = fasciaInVigore(fasce, adesso);
  if (quale < 0) return ripiego;
  const prezzo = fasce.voci[quale]?.prezzo;
  return prezzo === null || prezzo === void 0 ? ripiego : prezzo;
}
function prezzoMedioDelleFasce(config, ripiego) {
  const fasce = config && Array.isArray(config.voci) ? config : normalizzaLeFasce(config);
  if (!leFasceValgono(fasce)) return ripiego;
  const prezzo = (indice) => {
    const proprio = fasce.voci[indice]?.prezzo;
    return proprio === null || proprio === void 0 ? Number(ripiego) || 0 : proprio;
  };
  const minuti = fasce.voci.map((voce, indice) => {
    const dopo = fasce.voci[indice + 1];
    if (dopo) return dopo.dalle - voce.dalle;
    return 1440 - voce.dalle + fasce.voci[0].dalle;
  });
  const feriale = minuti.reduce((somma, quanti, indice) => somma + quanti * prezzo(indice), 0) / 1440;
  if (fasce.festivi < 0) return feriale;
  return (feriale * 5 + prezzo(fasce.festivi) * 2) / 7;
}
var TINTE_DELLE_FASCE = Object.freeze({
  2: Object.freeze(["#f97316", "#1d4ed8"]),
  3: Object.freeze(["#f97316", "#8b5cf6", "#1d4ed8"])
});
function tintaDellaFascia(quante, indice) {
  const scala = TINTE_DELLE_FASCE[quante] || TINTE_DELLE_FASCE[3];
  return scala[indice] || scala[scala.length - 1];
}
function nomeDellaFascia(indice) {
  return `F${Number(indice) + 1}`;
}
function orarioDellaFascia(config, indice) {
  const voci = config?.voci || [];
  const suo = voci[indice];
  if (!suo) return "";
  const dopo = voci[indice + 1] || voci[0];
  return `${oraDeiMinuti(suo.dalle)}–${oraDeiMinuti(dopo.dalle)}`;
}

// src/core/oggetti-widget.js
var OMBRA = (cx, cy, rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="1.8" fill="#0b1220" opacity=".14"/>`;
function logoDiGdanav() {
  const qui = import.meta.url;
  const taglio = qui.indexOf("/dashboardmodern_static/");
  const cartella = taglio < 0 ? "../../brands/" : `${qui.slice(0, taglio)}/dashboardmodern_static/brands/`;
  return `${cartella}gdanav.webp`;
}
var OGGETTI = Object.freeze({
  /* gdanav: il suo logo, nell'angolo tondo delle altre icone. */
  gdanav: `<image href="${logoDiGdanav()}" x="1" y="1" width="30" height="30" preserveAspectRatio="xMidYMid slice"/>`,
  /* La lampadina: bulbo caldo, ghiera di metallo, il riflesso del vetro. */
  luci: `<defs>
      <radialGradient id="dmoLuceB" cx=".4" cy=".33" r=".75">
        <stop offset="0" stop-color="#fffbe8"/><stop offset=".45" stop-color="#fcd34d"/>
        <stop offset="1" stop-color="#f59e0b"/></radialGradient>
      <linearGradient id="dmoLuceG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#cbd5e1"/><stop offset="1" stop-color="#7c8ba1"/></linearGradient></defs>
    ${OMBRA(16, 27.6, 6.6)}
    <path d="M16 3a8.6 8.6 0 0 0-5 15.5c.8.6 1.3 1.5 1.5 2.5l.2 1h6.6l.2-1c.2-1 .7-1.9 1.5-2.5A8.6 8.6 0 0 0 16 3Z" fill="url(#dmoLuceB)"/>
    <path d="M12.4 22.6h7.2v1.6a2 2 0 0 1-2 2h-3.2a2 2 0 0 1-2-2Z" fill="url(#dmoLuceG)"/>
    <path d="M13.4 24.6h5.2" stroke="#fff" stroke-opacity=".45" stroke-width="1.1"/>
    <path d="M12.6 7.4a6 6 0 0 0-2.2 4.2" stroke="#fff" stroke-opacity=".8" stroke-width="1.7" fill="none" stroke-linecap="round"/>`,
  /* La luna: falce dorata e due stelle, per la buonanotte della casa. */
  notte: `<defs>
      <linearGradient id="dmoLuna" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fef3c7"/><stop offset=".55" stop-color="#fbbf24"/>
        <stop offset="1" stop-color="#d97706"/></linearGradient></defs>
    ${OMBRA(15, 28.4, 7)}
    <path d="M18.4 4.2a11.4 11.4 0 1 0 9.4 16.2A9.4 9.4 0 0 1 18.4 4.2Z" fill="url(#dmoLuna)"/>
    <path d="M10.4 9.2a8.6 8.6 0 0 0-2 6.6" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="m24 5 .9 2.1 2.1.9-2.1.9L24 11l-.9-2.1-2.1-.9 2.1-.9Z" fill="#fde68a"/>
    <path d="m27.6 13 .5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5Z" fill="#fef3c7"/>`,
  /* Il pannello a muro: il tablet con la cornice scura, lo schermo acceso
   * con l'ora e due tessere, e il riflesso del vetro. */
  pannello: `<defs>
      <linearGradient id="dmoPanCornice" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#475569"/><stop offset="1" stop-color="#1e293b"/></linearGradient>
      <linearGradient id="dmoPanSchermo" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs>
    ${OMBRA(16, 28.6, 11)}
    <rect x="3" y="6" width="26" height="20" rx="3.4" fill="url(#dmoPanCornice)"/>
    <rect x="5.2" y="8.2" width="21.6" height="15.6" rx="1.8" fill="url(#dmoPanSchermo)"/>
    <rect x="7.4" y="10.4" width="7.6" height="2.4" rx="1.2" fill="#fff" fill-opacity=".9"/>
    <rect x="7.4" y="15.4" width="7.6" height="6.2" rx="1.4" fill="#fff" fill-opacity=".35"/>
    <rect x="17" y="15.4" width="7.6" height="6.2" rx="1.4" fill="#fde68a" fill-opacity=".85"/>
    <path d="M5.2 13.6 13 8.2h5L5.2 17.4Z" fill="#fff" fill-opacity=".14"/>`,
  /* Il fiocco: sei bracci di ghiaccio e il cuore chiaro nel mezzo. */
  clima: `<defs>
      <linearGradient id="dmoGelo" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#e0f2fe"/><stop offset=".5" stop-color="#38bdf8"/>
        <stop offset="1" stop-color="#0284c7"/></linearGradient></defs>
    <g stroke="url(#dmoGelo)" stroke-width="3" stroke-linecap="round">
      <path d="M16 4v24M6.4 9.6l19.2 12.8M25.6 9.6 6.4 22.4"/></g>
    <g stroke="url(#dmoGelo)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="m12.6 7.4 3.4 2.6 3.4-2.6M12.6 24.6l3.4-2.6 3.4 2.6"/></g>
    <circle cx="16" cy="16" r="2.4" fill="#fff" opacity=".9"/>`,
  /* La fiamma: il clima che scalda. Il fiocco qui sopra e' quello che
   * raffresca; un termosifone o una pompa in riscaldamento non e' ghiaccio. */
  caldo: `<defs>
      <linearGradient id="dmoCaldo" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stop-color="#dc2626"/><stop offset=".55" stop-color="#f97316"/>
        <stop offset="1" stop-color="#fbbf24"/></linearGradient>
      <radialGradient id="dmoCaldoC" cx=".5" cy=".8" r=".6">
        <stop offset="0" stop-color="#fffbeb"/><stop offset=".6" stop-color="#fde68a"/>
        <stop offset="1" stop-color="#fbbf24"/></radialGradient></defs>
    ${OMBRA(16, 28.6, 6.8)}
    <path d="M16.6 3.2c.6 3.4-.9 5.6-2.8 7.8-2 2.3-4.6 4.8-4.6 8.8a6.8 6.8 0 0 0 13.6 0c0-2.7-1.2-4.9-2.6-6.6-.3 1.6-1 2.7-2.1 3.3.6-4.6-.5-9.2-1.5-13.3Z" fill="url(#dmoCaldo)"/>
    <path d="M16 15.6c1.9 1.8 3 3.5 3 5.2a3 3 0 0 1-6 0c0-1.1.5-2.1 1.3-2.9.1 1 .6 1.6 1.4 1.8-.3-1.5 0-2.9.3-4.1Z" fill="url(#dmoCaldoC)"/>
    <path d="M13 9.6c-1.4 1.6-2.4 3.2-2.7 5" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  /* Il termometro: mercurio dentro il vetro, e le tacche della scala. */
  temperatura: `<defs>
      <linearGradient id="dmoMerc" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#fecaca"/><stop offset=".45" stop-color="#ef4444"/>
        <stop offset="1" stop-color="#b91c1c"/></linearGradient>
      <linearGradient id="dmoVetro" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#e2e8f0"/>
        <stop offset="1" stop-color="#b6c2d2"/></linearGradient></defs>
    ${OMBRA(16, 29.2, 6)}
    <path d="M19.4 18.2V6.6a3.4 3.4 0 1 0-6.8 0v11.6a6 6 0 1 0 6.8 0Z" fill="url(#dmoVetro)"/>
    <circle cx="16" cy="22.6" r="4.1" fill="url(#dmoMerc)"/>
    <rect x="14.6" y="9.4" width="2.8" height="11.4" rx="1.4" fill="url(#dmoMerc)"/>
    <path d="M14.2 7.6v9.4" stroke="#fff" stroke-opacity=".75" stroke-width="1.1" stroke-linecap="round"/>
    <g stroke="#94a3b8" stroke-width="1.1" stroke-linecap="round">
      <path d="M20.8 10.6h2.2M20.8 13.8h1.4M20.8 17h2.2"/></g>`,
  /* L'auto: scocca lucida, parabrezza chiaro, ruote in ombra. */
  ev: `<defs>
      <linearGradient id="dmoScocca" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#67e8f9"/><stop offset=".55" stop-color="#06b6d4"/>
        <stop offset="1" stop-color="#0e7490"/></linearGradient>
      <linearGradient id="dmoParab" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f1f9ff"/><stop offset="1" stop-color="#a5c8dd"/></linearGradient></defs>
    ${OMBRA(16, 26.4, 10.6)}
    <path d="M4.4 22.4v-4.2l2.2-5.4A3 3 0 0 1 9.4 11h13.2a3 3 0 0 1 2.8 1.8l2.2 5.4v4.2a1.6 1.6 0 0 1-1.6 1.6h-1.6a1.6 1.6 0 0 1-1.6-1.6v-.8H9.2v.8a1.6 1.6 0 0 1-1.6 1.6H6a1.6 1.6 0 0 1-1.6-1.6Z" fill="url(#dmoScocca)"/>
    <path d="M8.6 17.4 10.2 13h11.6l1.6 4.4Z" fill="url(#dmoParab)"/>
    <circle cx="9.6" cy="18.9" r="1.5" fill="#0b1220" opacity=".5"/>
    <circle cx="22.4" cy="18.9" r="1.5" fill="#0b1220" opacity=".5"/>
    <path d="M6.6 14.8h18.8" stroke="#fff" stroke-opacity=".3" stroke-width="1"/>`,
  /* La moto (2.0.50): uno scooter di profilo, con la stessa scocca
   * dell'automobile qui sopra. «Prevedi di gestire anche le moto»: la pagina
   * si chiamava gia' «Moto», ma in alto a destra restava un'automobilina. Di
   * profilo perche' una moto di fronte e' una riga: due ruote, la sella, lo
   * scudo e il parabrezza si leggono solo di lato. */
  moto: `<defs>
      <linearGradient id="dmoMotoS" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#67e8f9"/><stop offset=".55" stop-color="#06b6d4"/>
        <stop offset="1" stop-color="#0e7490"/></linearGradient>
      <linearGradient id="dmoMotoV" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f1f9ff"/><stop offset="1" stop-color="#a5c8dd"/></linearGradient></defs>
    ${OMBRA(16, 27.2, 11.4)}
    <path d="M23.3 11.6 24.8 22" stroke="#64748b" stroke-width="1.7" stroke-linecap="round"/>
    <circle cx="7.8" cy="22.2" r="4.5" fill="#0b1220"/><circle cx="7.8" cy="22.2" r="1.9" fill="#94a3b8"/>
    <circle cx="24.8" cy="22.2" r="4.5" fill="#0b1220"/><circle cx="24.8" cy="22.2" r="1.9" fill="#94a3b8"/>
    <path d="M3.2 15c0-1.2 1-2.2 2.2-2.2h7.6c.9 0 1.7.5 2 1.4l1.5 3.8h2.6l1.5-8.5c.2-1 1-1.7 2-1.7h.7c.7 0 1.2.6 1.1 1.3l-1.8 10.2c-.2 1-1 1.7-2 1.7h-7c-.4-2.2-2.3-3.8-4.6-3.8-1.4 0-2.7.6-3.5 1.6-.4.5-1.2.4-1.5-.2-.5-.9-.8-2-.8-3.6Z" fill="url(#dmoMotoS)"/>
    <path d="M4.4 12.8c0-1 .8-1.8 1.8-1.8h6.2c1 0 1.8.8 1.8 1.8Z" fill="#0b1220" opacity=".82"/>
    <path d="M21.5 7.9 22.7 3.7a.9.9 0 0 1 1.7 0l.6 4.2Z" fill="url(#dmoMotoV)"/>
    <path d="M20.2 7.1h5.2" stroke="#0b1220" stroke-width="1.7" stroke-linecap="round"/>
    <circle cx="23.9" cy="10.6" r="1.1" fill="#fde68a"/>
    <path d="M20 20.2a5.3 5.3 0 0 1 9.2-1.4" stroke="#0e7490" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <path d="M5.2 15.4h9.2" stroke="#fff" stroke-opacity=".3" stroke-width="1"/>`,
  /* Il sole del solare termico: disco caldo e raggi corti. */
  solare: `<defs>
      <radialGradient id="dmoSole" cx=".38" cy=".34" r=".72">
        <stop offset="0" stop-color="#fff7d6"/><stop offset=".5" stop-color="#fbbf24"/>
        <stop offset="1" stop-color="#ea580c"/></radialGradient></defs>
    <g stroke="#f59e0b" stroke-width="2.6" stroke-linecap="round" opacity=".92">
      <path d="M16 2.8v3.2M16 26v3.2M29.2 16H26M6 16H2.8M25.4 6.6l-2.2 2.2M8.8 23.2l-2.2 2.2M25.4 25.4l-2.2-2.2M8.8 8.8 6.6 6.6"/></g>
    <circle cx="16" cy="16" r="7.4" fill="url(#dmoSole)"/>
    <path d="M11.9 11.5a5.5 5.5 0 0 0-1.6 3.3" stroke="#fff" stroke-opacity=".7" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  /* Lo scaldabagno: il serbatoio di lamiera, l'acqua calda che sale dal fondo,
   * la spia della resistenza. Non e' il sole del solare termico — quello scalda
   * da fuori, questo da dentro, e si vede. */
  scaldabagno: `<defs>
      <linearGradient id="dmoScaldC" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#f8fafc"/><stop offset=".45" stop-color="#dbe3ec"/>
        <stop offset="1" stop-color="#9aa9bb"/></linearGradient>
      <linearGradient id="dmoScaldA" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stop-color="#ea580c"/><stop offset=".55" stop-color="#f97316"/>
        <stop offset="1" stop-color="#fbbf24"/></linearGradient></defs>
    ${OMBRA(16, 29.4, 6.4)}
    <rect x="8.4" y="3.4" width="15.2" height="24" rx="7" fill="url(#dmoScaldC)"/>
    <path d="M10.6 15.6h10.8v6.6a5.4 5.4 0 0 1-5.4 5.4 5.4 5.4 0 0 1-5.4-5.4Z" fill="url(#dmoScaldA)"/>
    <rect x="13.6" y="1.6" width="4.8" height="2.6" rx="1.3" fill="#94a3b8"/>
    <path d="M11.2 8a4.6 4.6 0 0 1 2.8-2.8" stroke="#fff" stroke-opacity=".85" stroke-width="1.6"
      fill="none" stroke-linecap="round"/>
    <circle cx="20.4" cy="11.4" r="1.5" fill="#ef4444"/>
    <path d="M11.6 28.4v2M20.4 28.4v2" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>`,
  /* La caldaia: la scocca a muro, l'oblo' del bruciatore con la fiamma dentro,
   * i due attacchi sotto. Non e' il serbatoio dello scaldabagno — quella
   * scalda e basta, questa serve anche i termosifoni. */
  caldaia: `<defs>
      <linearGradient id="dmoCaldC" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#dbe3ec"/>
        <stop offset="1" stop-color="#a9b6c6"/></linearGradient>
      <radialGradient id="dmoCaldF" cx=".5" cy="1" r=".9">
        <stop offset="0" stop-color="#fde68a"/><stop offset=".5" stop-color="#fb923c"/>
        <stop offset="1" stop-color="#ea580c"/></radialGradient></defs>
    ${OMBRA(16, 28.8, 7.2)}
    <rect x="4.6" y="4.2" width="22.8" height="21" rx="3.4" fill="url(#dmoCaldC)"/>
    <rect x="7.4" y="6.8" width="17.2" height="4.2" rx="1.8" fill="#f8fafc"/>
    <circle cx="22" cy="8.9" r="1.4" fill="#38bdf8"/>
    <rect x="10.4" y="13.4" width="11.2" height="8.4" rx="2.2" fill="#0b1220"/>
    <path d="M16 15.4c1.6 1.5 2.4 2.7 2.4 3.7a2.4 2.4 0 0 1-4.8 0c0-.7.3-1.4.9-2 .1.8.5 1.2 1.1 1.3-.2-1.2 0-2.2.4-3Z" fill="url(#dmoCaldF)"/>
    <path d="M9.6 25.2v3M22.4 25.2v3" stroke="#94a3b8" stroke-width="1.9" stroke-linecap="round"/>`,
  /* La porta: pannello, maniglia, e il pavimento sotto. */
  aperture: `<defs>
      <linearGradient id="dmoPorta" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#fca5a5"/><stop offset=".5" stop-color="#ef4444"/>
        <stop offset="1" stop-color="#b91c1c"/></linearGradient></defs>
    ${OMBRA(16, 28.6, 8.4)}
    <path d="M4.4 27.4h23.2" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M8.6 27V6.4A1.4 1.4 0 0 1 10 5h12a1.4 1.4 0 0 1 1.4 1.4V27Z" fill="url(#dmoPorta)"/>
    <path d="M10.8 7.2h4V25h-4Z" fill="#fff" opacity=".17"/>
    <circle cx="20.4" cy="16.4" r="1.4" fill="#fff" opacity=".9"/>`,
  /* La tapparella: infisso e stecche mezze calate. */
  tapparelle: `<defs>
      <linearGradient id="dmoInfisso" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ede9fe"/><stop offset="1" stop-color="#a78bfa"/></linearGradient>
      <linearGradient id="dmoStecche" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#6d28d9"/></linearGradient></defs>
    <rect x="4.4" y="4.4" width="23.2" height="23.2" rx="2.6" fill="url(#dmoInfisso)"/>
    <rect x="7" y="7" width="18" height="18" rx="1.4" fill="#dbeafe"/>
    <path d="M9.4 22.6 13 10.6" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/>
    <g fill="url(#dmoStecche)">
      <rect x="7" y="7" width="18" height="3" rx="1"/>
      <rect x="7" y="10.8" width="18" height="3" rx="1"/>
      <rect x="7" y="14.6" width="18" height="3" rx="1"/></g>
    <rect x="4.4" y="4.4" width="23.2" height="23.2" rx="2.6" fill="none" stroke="#7c3aed" stroke-opacity=".45" stroke-width="1.4"/>`,
  /* Lo scudo: la piastra e il suo lucido. */
  sicurezza: `<defs>
      <linearGradient id="dmoScudo" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6ee7b7"/><stop offset=".55" stop-color="#10b981"/>
        <stop offset="1" stop-color="#047857"/></linearGradient></defs>
    ${OMBRA(16, 29, 6.4)}
    <path d="M16 3.2 26 6.8v8.4c0 6-4.2 10.2-10 12.4-5.8-2.2-10-6.4-10-12.4V6.8Z" fill="url(#dmoScudo)"/>
    <path d="M16 5.4 8 8.2v7c0 4.6 3.2 8 8 9.9Z" fill="#fff" opacity=".18"/>
    <path d="m11.6 15.6 3.2 3.2 5.8-6.2" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  /* La telecamera: corpo, obiettivo di vetro, spia accesa. */
  telecamere: `<defs>
      <linearGradient id="dmoCam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#7dd3fc"/><stop offset=".55" stop-color="#0284c7"/>
        <stop offset="1" stop-color="#075985"/></linearGradient>
      <radialGradient id="dmoLente" cx=".36" cy=".33" r=".7">
        <stop offset="0" stop-color="#e0f2fe"/><stop offset=".6" stop-color="#0f2942"/>
        <stop offset="1" stop-color="#020c18"/></radialGradient></defs>
    ${OMBRA(16, 27.4, 8.6)}
    <rect x="4.6" y="9" width="19.6" height="14" rx="3.4" fill="url(#dmoCam)"/>
    <path d="m24.2 14.4 4.6-2.8v9l-4.6-2.8Z" fill="url(#dmoCam)"/>
    <circle cx="12.6" cy="16" r="4.6" fill="url(#dmoLente)"/>
    <circle cx="11" cy="14.4" r="1.4" fill="#fff" opacity=".7"/>
    <circle cx="20.6" cy="12.4" r="1.3" fill="#f87171"/>
    <path d="M6.4 11.4h7" stroke="#fff" stroke-opacity=".35" stroke-width="1.2" stroke-linecap="round"/>`,
  /* Il fulmine dell'energia, con il suo bagliore. */
  energia: `<defs>
      <linearGradient id="dmoLampo" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fed7aa"/><stop offset=".45" stop-color="#f97316"/>
        <stop offset="1" stop-color="#c2410c"/></linearGradient></defs>
    ${OMBRA(16, 28.6, 6.2)}
    <path d="M18.6 2 7.4 17.2h6.8L12.8 30l12-16.4h-7.4Z" fill="url(#dmoLampo)"/>
    <path d="M17.6 4.6 10.4 15.4h3.2" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  /* La lavatrice: obl&ograve; di vetro e cassetto del detersivo. */
  elettrodomestici: `<defs>
      <linearGradient id="dmoElet" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#cffafe"/><stop offset="1" stop-color="#a5b4c4"/></linearGradient>
      <radialGradient id="dmoOblo" cx=".38" cy=".34" r=".72">
        <stop offset="0" stop-color="#e0f2fe"/><stop offset=".55" stop-color="#22d3ee"/>
        <stop offset="1" stop-color="#0e7490"/></radialGradient></defs>
    ${OMBRA(16, 28.8, 8)}
    <rect x="5.6" y="3.4" width="20.8" height="24.4" rx="3.4" fill="url(#dmoElet)" stroke="#94a3b8" stroke-opacity=".5" stroke-width="1.2"/>
    <rect x="8.4" y="6.2" width="10.4" height="3.2" rx="1.4" fill="#fff" opacity=".85"/>
    <circle cx="22.4" cy="7.8" r="1.5" fill="#22d3ee"/>
    <circle cx="16" cy="18.6" r="7" fill="url(#dmoOblo)"/>
    <circle cx="16" cy="18.6" r="4.4" fill="#0b1220" opacity=".22"/>
    <path d="M12.4 15a5 5 0 0 0-1.4 3" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  /* La lista delle cose da fare: foglio, spunta e righe. */
  todo: `<defs>
      <linearGradient id="dmoFoglio" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cbd5e1"/></linearGradient>
      <linearGradient id="dmoSpunta" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6ee7b7"/><stop offset="1" stop-color="#059669"/></linearGradient></defs>
    ${OMBRA(16, 28.8, 7.4)}
    <rect x="6" y="4" width="20" height="24" rx="3.2" fill="url(#dmoFoglio)"/>
    <rect x="11.6" y="2.4" width="8.8" height="4.4" rx="2.2" fill="#94a3b8"/>
    <g stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round">
      <path d="M10.4 13h5M10.4 18h7.6M10.4 23h4.4"/></g>
    <circle cx="22" cy="21.6" r="6" fill="url(#dmoSpunta)"/>
    <path d="m19.4 21.8 1.8 1.8 3.6-4" stroke="#fff" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  /* Il robot: scocca tonda, paraurti e la spia del lavoro. */
  robot: `<defs>
      <linearGradient id="dmoRobot" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#e2e8f0"/><stop offset=".5" stop-color="#94a3b8"/>
        <stop offset="1" stop-color="#475569"/></linearGradient></defs>
    ${OMBRA(16, 28.4, 9)}
    <circle cx="16" cy="16.4" r="11.4" fill="url(#dmoRobot)"/>
    <path d="M6 12.4a11.4 11.4 0 0 1 20 0Z" fill="#0f172a" opacity=".22"/>
    <circle cx="16" cy="16.4" r="4.4" fill="#0f172a" opacity=".35"/>
    <circle cx="16" cy="16.4" r="2" fill="#38bdf8"/>
    <path d="M9.4 9.4a9.4 9.4 0 0 1 4.4-2.6" stroke="#fff" stroke-opacity=".75" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  /* La piscina: acqua e onde. */
  piscina: `<defs>
      <linearGradient id="dmoAcqua" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#a5f3fc"/><stop offset=".5" stop-color="#22d3ee"/>
        <stop offset="1" stop-color="#0369a1"/></linearGradient></defs>
    ${OMBRA(16, 28.6, 9.4)}
    <path d="M4 12.4a24 24 0 0 1 24 0v10.4a3.4 3.4 0 0 1-3.4 3.4H7.4A3.4 3.4 0 0 1 4 22.8Z" fill="url(#dmoAcqua)"/>
    <g stroke="#fff" stroke-opacity=".72" stroke-width="1.8" fill="none" stroke-linecap="round">
      <path d="M6.6 17.4c2-1.6 3.4-1.6 5.4 0s3.4 1.6 5.4 0 3.4-1.6 5.4 0 1.6 1.2 2.6.6"/>
      <path d="M6.6 22c2-1.6 3.4-1.6 5.4 0s3.4 1.6 5.4 0 3.4-1.6 5.4 0"/></g>
    <path d="M10.4 12V6.4a2.4 2.4 0 0 1 4.8 0" stroke="#e2e8f0" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  /* L'irrigazione: la goccia con il suo lucido. */
  irrigazione: `<defs>
      <linearGradient id="dmoGoccia" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#bbf7d0"/><stop offset=".5" stop-color="#10b981"/>
        <stop offset="1" stop-color="#047857"/></linearGradient></defs>
    ${OMBRA(16, 29, 6.2)}
    <path d="M16 2.6c4.6 5.6 8.6 10 8.6 14.6a8.6 8.6 0 1 1-17.2 0c0-4.6 4-9 8.6-14.6Z" fill="url(#dmoGoccia)"/>
    <path d="M12.4 12.6a8 8 0 0 0-2 5" stroke="#fff" stroke-opacity=".7" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  /* La batteria: involucro, carica e polo. */
  batterie: `<defs>
      <linearGradient id="dmoBatt" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fde68a"/><stop offset=".55" stop-color="#eab308"/>
        <stop offset="1" stop-color="#a16207"/></linearGradient></defs>
    ${OMBRA(16, 28.6, 7)}
    <rect x="9" y="6.4" width="14" height="21.2" rx="3" fill="#e2e8f0"/>
    <rect x="12.6" y="3.6" width="6.8" height="3.4" rx="1.6" fill="#94a3b8"/>
    <rect x="11" y="13.6" width="10" height="12" rx="1.8" fill="url(#dmoBatt)"/>
    <path d="M11.8 8.6v3.4" stroke="#fff" stroke-opacity=".8" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M17 15.6 13.6 21h2.8l-.8 4 3.6-5.6h-2.6Z" fill="#fff" opacity=".85"/>`,
  /* L'allagamento: la goccia caduta e il cerchio che si allarga. */
  allagamenti: `<defs>
      <linearGradient id="dmoAllag" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#e0f2fe"/><stop offset=".5" stop-color="#38bdf8"/>
        <stop offset="1" stop-color="#0369a1"/></linearGradient></defs>
    <path d="M16 2.6c4 4.8 7.4 8.6 7.4 12.6a7.4 7.4 0 1 1-14.8 0c0-4 3.4-7.8 7.4-12.6Z" fill="url(#dmoAllag)"/>
    <path d="M12.8 11.6a7 7 0 0 0-1.8 4.4" stroke="#fff" stroke-opacity=".7" stroke-width="1.7" fill="none" stroke-linecap="round"/>
    <g stroke="#38bdf8" stroke-width="2" fill="none" stroke-linecap="round" opacity=".65">
      <path d="M6.4 25.4c2.6-2.2 4.6-2.2 7.2 0s4.6 2.2 7.2 0 3.2-1.6 4.8-.4"/></g>`,
  /* L'aria: una foglia, e il soffio che la muove.
   *
   * «Un widget come quello luci che segni la qualita' dell'aria» (#321). Una
   * foglia perche' l'aria buona non ha un oggetto suo — non e' una lampadina,
   * non e' una presa — e quello che le somiglia di piu' e' la cosa che ci
   * vive dentro. Il soffio dietro dice che si muove: un'aria ferma e' il
   * problema, non la soluzione. */
  aria: `<defs>
      <linearGradient id="dmoAriaF" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stop-color="#15803d"/><stop offset=".5" stop-color="#4ade80"/>
        <stop offset="1" stop-color="#bbf7d0"/></linearGradient></defs>
    ${OMBRA(17, 27.4, 7)}
    <path d="M24.6 6.2c1.4 7.4-1 12.6-4.6 15.2-3.4 2.4-7.6 2-9.8-.6-2.2-2.6-1.8-6.6.8-9.4 2.8-3 8-4.8 13.6-5.2Z" fill="url(#dmoAriaF)"/>
    <path d="M22.4 8.6c-4 1.6-7.6 4.6-10.2 9.4" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <g stroke="#7dd3fc" stroke-width="1.9" fill="none" stroke-linecap="round" opacity=".85">
      <path d="M4.4 21.4h5.2"/><path d="M6 25h7.4"/></g>`,
  /* Il fumo: il rilevatore a soffitto, e il fumo che ci arriva sotto.
   *
   * «Un widget che mostri il numero di sensori fumo e allagamento» (#328). Non
   * una fiamma: la fiamma e' il disastro, e la tessera c'e' anche quando non
   * succede niente — quello che sta li' appeso e guarda e' il rilevatore, col
   * suo led. I riccioli sotto dicono cosa sta cercando. */
  fumo: `<defs>
      <linearGradient id="dmoFumoS" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f8fafc"/><stop offset="1" stop-color="#cbd5e1"/></linearGradient></defs>
    ${OMBRA(16, 27.4, 8)}
    <rect x="5.6" y="4.4" width="20.8" height="7.6" rx="3.6" fill="url(#dmoFumoS)" stroke="#94a3b8" stroke-width="1.1"/>
    <rect x="9" y="11.4" width="14" height="2.6" rx="1.3" fill="#94a3b8" opacity=".65"/>
    <circle cx="21.4" cy="8.2" r="1.7" fill="#ef4444"/>
    <g stroke="#94a3b8" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8">
      <path d="M11.4 24.6c-2.6-1.6-2.6-4 0-5.6s2.6-4 0-5.6"/>
      <path d="M16.6 26c-2.6-1.6-2.6-4 0-5.6s2.6-4 0-5.6"/>
      <path d="M21.8 24.6c-2.6-1.6-2.6-4 0-5.6"/></g>`,
  /* Il MiniPC: la scocca di alluminio, la spia accesa e le prese sul davanti.
   * «Nella sezione widget manca completamente minipc»: la tessera adesso c'e',
   * e le serviva il suo oggetto come a tutte le altre. */
  minipc: `<defs>
      <linearGradient id="dmoPcS" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f1f5f9"/><stop offset=".5" stop-color="#94a3b8"/>
        <stop offset="1" stop-color="#334155"/></linearGradient>
      <linearGradient id="dmoPcF" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1e293b"/><stop offset="1" stop-color="#0f172a"/></linearGradient></defs>
    ${OMBRA(16, 27.4, 9.4)}
    <rect x="4.4" y="8.6" width="23.2" height="16.4" rx="3.4" fill="url(#dmoPcS)"/>
    <rect x="6.6" y="11" width="18.8" height="11.6" rx="2.2" fill="url(#dmoPcF)"/>
    <circle cx="10" cy="16.8" r="1.7" fill="#22c55e"/>
    <g fill="#64748b"><rect x="14.2" y="14.6" width="4.4" height="2.4" rx="1"/>
      <rect x="14.2" y="18.4" width="7.6" height="2.2" rx="1"/></g>
    <path d="M6.6 10.4h18.8" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/>`,
  /* Il gruppo di continuita' (#256): la scatola nera col pannello davanti, la
   * batteria dentro che si vede dal livello, e la spia della rete. Non e' la
   * batteria del telefono — quella e' una carica che scende e basta, questa e'
   * una scatola attaccata al muro che regge la casa quando la corrente cade. */
  /* Le allerte (#296): il triangolo del cartello, giallo di serie, col punto
   * esclamativo. E' il segno che tutti leggono da lontano senza una parola. */
  allerte: `<defs>
      <linearGradient id="dmoAllr" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fde68a"/><stop offset=".55" stop-color="#f59e0b"/>
        <stop offset="1" stop-color="#b45309"/></linearGradient></defs>
    ${OMBRA(16, 28.4, 9.4)}
    <path d="M16 3.6 29 25.4a1.6 1.6 0 0 1-1.4 2.4H4.4A1.6 1.6 0 0 1 3 25.4L16 3.6Z" fill="url(#dmoAllr)"/>
    <path d="M16 6.8 26.4 24.4H5.6L16 6.8Z" fill="#fff" fill-opacity=".16"/>
    <rect x="14.5" y="11.4" width="3" height="8.2" rx="1.5" fill="#fff"/>
    <circle cx="16" cy="22.8" r="1.7" fill="#fff"/>`,
  /* I dispositivi non connessi (#33): l'apparecchio con le sue onde, e la
   * sbarra che le taglia.
   *
   * Era l'unica tessera della Home senza un disegno suo: ricadeva sul motore
   * delle icone, cioe' su un'emoji, e un'emoji non e' disegnata qui dentro —
   * ha le sue proporzioni e la sua linea di base, e accanto a sei oggetti
   * nostri si vedeva che era piu' grande e fuori asse. Dal campo, col
   * telefono in mano: «icona non rispondono non allineata».
   *
   * Non un triangolo: quello e' l'avviso, e ce l'ha gia' la tessera accanto.
   * Qui la cosa da riconoscere e' l'apparecchio attaccato al muro che ha
   * smesso di parlare, e la sbarra e' il segno che tutti leggono senza una
   * parola. Le onde restano grigie e non rosse: il rosso e' della sbarra, che
   * e' la notizia — le onde sono quello che non c'e' piu'. */
  nonrisponde: `<defs>
      <linearGradient id="dmoMutoC" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#e2e8f0"/><stop offset=".55" stop-color="#94a3b8"/>
        <stop offset="1" stop-color="#475569"/></linearGradient></defs>
    ${OMBRA(16, 27.8, 7.6)}
    <g fill="none" stroke="#94a3b8" stroke-width="2.1" stroke-linecap="round">
      <path d="M11.9 14.7a5.8 5.8 0 0 1 8.2 0"/>
      <path d="M8.3 11.1a10.9 10.9 0 0 1 15.4 0"/></g>
    <rect x="10.2" y="17.8" width="11.6" height="8.4" rx="2.4" fill="url(#dmoMutoC)"/>
    <path d="M12.4 19.9h7.2" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>
    <path d="M7.7 24.3 24.3 7.7" stroke="#fff" stroke-opacity=".92" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M7.7 24.3 24.3 7.7" stroke="#dc2626" stroke-width="2.6" stroke-linecap="round"/>`,
  /* Le Integrazioni: due anelli di catena agganciati, uno per la casa e uno
   * per quello che ci si collega. */
  integrazioni: `<defs>
      <linearGradient id="dmoLegaA" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#0369a1"/></linearGradient>
      <linearGradient id="dmoLegaB" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6ee7b7"/><stop offset="1" stop-color="#047857"/></linearGradient></defs>
    ${OMBRA(16, 28, 8.4)}
    <g fill="none" stroke-width="3.6">
      <rect x="4.6" y="12.6" width="14.6" height="8.6" rx="4.3" transform="rotate(-42 11.9 16.9)" stroke="url(#dmoLegaA)"/>
      <rect x="12.8" y="9" width="14.6" height="8.6" rx="4.3" transform="rotate(-42 20.1 13.3)" stroke="url(#dmoLegaB)"/></g>
    <path d="M7.5 20.2 11 16.4M21 9.6l3-2.6" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.1" stroke-linecap="round"/>`,
  /* «Se cade internet»: il mondo, e sotto la scatola del modem con le sue
   * spie. Non il segnale sbarrato — quello e' di chi non risponde — ma la
   * cosa che si guarda: la casa attaccata alla rete. */
  internet: `<defs>
      <linearGradient id="dmoNetG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#7dd3fc"/><stop offset=".55" stop-color="#0ea5e9"/>
        <stop offset="1" stop-color="#0369a1"/></linearGradient>
      <linearGradient id="dmoNetM" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f1f5f9"/><stop offset="1" stop-color="#94a3b8"/></linearGradient></defs>
    ${OMBRA(16, 28.2, 8.6)}
    <circle cx="16" cy="12.4" r="8.6" fill="url(#dmoNetG)"/>
    <g fill="none" stroke="#fff" stroke-opacity=".82" stroke-width="1.3" stroke-linecap="round">
      <ellipse cx="16" cy="12.4" rx="3.6" ry="8.6"/>
      <path d="M7.6 12.4h16.8"/><path d="M9.2 8h13.6"/><path d="M9.2 16.8h13.6"/></g>
    <rect x="6.2" y="20.4" width="19.6" height="6.4" rx="2.4" fill="url(#dmoNetM)"/>
    <g fill="#22c55e"><circle cx="10" cy="23.6" r="1.1"/><circle cx="13.4" cy="23.6" r="1.1"/></g>
    <rect x="17.4" y="22.6" width="6" height="2" rx="1" fill="#475569"/>`,
  /* La raccolta differenziata (#293): il bidone verde col coperchio e il
   * simbolo del riciclo sul fianco. Verde perche' e' il colore che sta sui
   * bidoni, non quello del semaforo. */
  rifiuti: `<defs>
      <linearGradient id="dmoRifB" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#86efac"/><stop offset=".5" stop-color="#22c55e"/>
        <stop offset="1" stop-color="#15803d"/></linearGradient></defs>
    ${OMBRA(16, 28.2, 9)}
    <rect x="7.4" y="9.6" width="17.2" height="17.6" rx="2.6" fill="url(#dmoRifB)"/>
    <rect x="5" y="6.2" width="22" height="4.2" rx="2.1" fill="#166534"/>
    <rect x="12.6" y="3.8" width="6.8" height="3" rx="1.5" fill="#166534"/>
    <g fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M13.2 17.2 16 12.6l1.6 2.7"/>
      <path d="M20.2 15.4l2 3.5-3.1-.1"/>
      <path d="M12.6 20.6l-1.9 3.3h3.4"/>
      <path d="M17.4 23.9h4.2l-1.5-2.7"/>
    </g>`,
  /* I varchi: la porta socchiusa, che e' la cosa che si va a cercare.
   *
   * «Almeno a colpo d'occhio so quante finestre sono aperte in questo
   * momento» (#367, #377). Non una porta chiusa — quella non racconta niente —
   * ma il battente che si e' aperto di uno spiraglio, con la luce che passa:
   * si legge prima di leggere il numero. */
  varchi: `<defs>
      <linearGradient id="dmoVarcoB" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fbbf24"/><stop offset=".5" stop-color="#f59e0b"/>
        <stop offset="1" stop-color="#b45309"/></linearGradient>
      <linearGradient id="dmoVarcoL" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fef3c7"/><stop offset="1" stop-color="#fde68a"/></linearGradient></defs>
    ${OMBRA(16, 28.4, 9)}
    <rect x="5.6" y="4.4" width="9.4" height="23.2" rx="1.6" fill="url(#dmoVarcoL)"/>
    <path d="M16.6 3.6 26.4 6.2v19.6l-9.8 2.6z" fill="url(#dmoVarcoB)"/>
    <circle cx="18.8" cy="16" r="1.5" fill="#fff" fill-opacity=".9"/>
    <path d="M8.2 8.6h4.4M8.2 12.4h4.4" stroke="#f59e0b" stroke-opacity=".5" stroke-width="1.4"
      stroke-linecap="round" fill="none"/>`,
  /* La finestra aperta (#162): il telaio, il cielo dove l'anta non c'e' piu',
   * e l'anta girata verso chi guarda.
   *
   * «Separare “Varchi aperti” in due chip distinti.» La porta socchiusa qui
   * sopra resta alle porte; alle finestre serviva la sua. Sono sorelle apposta
   * — lo stesso legno, la stessa anta che gira — perche' sulla fascia stanno
   * una accanto all'altra e dicono la stessa cosa di due varchi diversi. Il
   * davanzale e il vetro celeste sono quello che fa dire «finestra» anche a
   * sedici pixel. */
  finestra: `<defs>
      <linearGradient id="dmoFinT" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fbbf24"/><stop offset=".5" stop-color="#f59e0b"/>
        <stop offset="1" stop-color="#b45309"/></linearGradient>
      <linearGradient id="dmoFinV" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e0f2fe"/><stop offset="1" stop-color="#7dd3fc"/></linearGradient></defs>
    ${OMBRA(16, 28.6, 9.4)}
    <rect x="3.6" y="4.6" width="17.4" height="21" rx="1.8" fill="url(#dmoFinT)"/>
    <rect x="5.9" y="6.9" width="12.8" height="16.4" rx="1" fill="url(#dmoFinV)"/>
    <path d="M8.2 20.6 11.6 9.6" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M18.7 6.9 27.6 4v22.4l-8.9-2.9z" fill="url(#dmoFinT)"/>
    <path d="M20.5 9.1 25.9 7.4v16.2l-5.4-1.7z" fill="url(#dmoFinV)"/>
    <path d="M2.6 26.9h20.2" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>`,
  /* La stampante: il corpo, il foglio che esce e le quattro cartucce.
   *
   * «Volevo chiedere se c'era la possibilita' del controllo delle tv e
   * stampanti» (#469). L'oggetto e' quello vero, visto un po' dall'alto: il
   * foglio bianco che esce dalla fessura si vede anche piccolo, ed e' la cosa
   * che dice «stampante» prima di ogni altra. Le quattro pastiglie sotto sono
   * le cartucce, coi loro colori veri — nero, ciano, magenta, giallo — che
   * sono la seconda domanda che uno si fa. */
  stampanti: `<defs>
      <linearGradient id="dmoStamC" x1="0" y1="0" x2=".3" y2="1">
        <stop offset="0" stop-color="#f8fafc"/><stop offset=".5" stop-color="#cbd5e1"/>
        <stop offset="1" stop-color="#64748b"/></linearGradient>
      <linearGradient id="dmoStamS" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#334155"/><stop offset="1" stop-color="#0f172a"/></linearGradient>
      <linearGradient id="dmoStamF" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e2e8f0"/></linearGradient></defs>
    ${OMBRA(16, 28.2, 9.4)}
    <path d="M9.6 2.6h12.8v5.4H9.6z" fill="url(#dmoStamF)"/>
    <rect x="4.6" y="8" width="22.8" height="12.6" rx="3" fill="url(#dmoStamC)"/>
    <rect x="9.6" y="16.4" width="12.8" height="10.2" rx="1.4" fill="url(#dmoStamF)"/>
    <rect x="8.6" y="14.6" width="14.8" height="3" rx="1.5" fill="url(#dmoStamS)"/>
    <path d="M11.8 19.8h8.4M11.8 22.4h6" stroke="#94a3b8" stroke-opacity=".85" stroke-width="1.2"
      stroke-linecap="round" fill="none"/>
    <rect x="6.6" y="10.2" width="3" height="2.6" rx="1.3" fill="#0f172a"/>
    <rect x="17.6" y="10.4" width="2.2" height="2.4" rx="1.1" fill="#0f172a"/>
    <rect x="20.4" y="10.4" width="2.2" height="2.4" rx="1.1" fill="#06b6d4"/>
    <rect x="23.2" y="10.4" width="2.2" height="2.4" rx="1.1" fill="#d946ef"/>
    <rect x="14.8" y="10.4" width="2.2" height="2.4" rx="1.1" fill="#eab308"/>`,
  /* La presenza: il rilevatore a muro, con le onde che scendono.
   *
   * «Ci vorrebbe una sezione con i sensori presenza o movimento» (#432).
   * L'oggetto e' quello vero — la scatoletta bianca sopra la porta, con la
   * lente scura che occupa la meta' bassa — e le due onde sotto dicono cosa
   * fa: guarda in giu', nella stanza. La lente accesa e' azzurra, che e' il
   * colore con cui la pagina segna una stanza dove c'e' qualcuno. */
  presenza: `<defs>
      <linearGradient id="dmoPresC" x1="0" y1="0" x2=".35" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e2e8f0"/>
        <stop offset="1" stop-color="#94a3b8"/></linearGradient>
      <linearGradient id="dmoPresL" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#334155"/><stop offset="1" stop-color="#0f172a"/></linearGradient>
      <radialGradient id="dmoPresO" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#93c5fd"/><stop offset="1" stop-color="#2563eb"/></radialGradient></defs>
    ${OMBRA(16, 28.4, 8.6)}
    <rect x="8" y="3.8" width="16" height="13.6" rx="4.4" fill="url(#dmoPresC)"/>
    <path d="M9.2 10.8h13.6v2a4.6 4.6 0 0 1-4.6 4.6h-4.4a4.6 4.6 0 0 1-4.6-4.6z"
      fill="url(#dmoPresL)"/>
    <circle cx="16" cy="13.2" r="2" fill="url(#dmoPresO)"/>
    <circle cx="15.3" cy="12.5" r=".62" fill="#fff" fill-opacity=".8"/>
    <path d="M9.6 7a3.2 3.2 0 0 1 2.8-1.8" stroke="#fff" stroke-opacity=".9" stroke-width="1.4"
      stroke-linecap="round" fill="none"/>
    <g fill="none" stroke="#2563eb" stroke-width="1.9" stroke-linecap="round" stroke-opacity=".9">
      <path d="M11.4 22.4a6.4 6.4 0 0 1 9.2 0"/>
      <path d="M13.6 25.8a3.4 3.4 0 0 1 4.8 0"/>
    </g>`,
  /* Il citofono a muro, con la fessura della posta.
   *
   * «Avendo un intercom ho un button.cancello per aprire, inoltre volevo
   * chiedere una sezione per la cassetta della posta» (#449). L'oggetto e'
   * quello che sta accanto alla porta: la scatola chiara appesa al muro, tre
   * feritoie per la voce e il tasto tondo sotto — verde, perche' e' l'unica
   * cosa di questa sezione che si comanda. La fessura in basso e' l'altra
   * meta' della stessa domanda: chi e' passato dal cancello, e cosa ha
   * lasciato.
   */
  citofono: `<defs>
      <linearGradient id="dmoCitC" x1="0" y1="0" x2=".4" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e2e8f0"/>
        <stop offset="1" stop-color="#94a3b8"/></linearGradient>
      <linearGradient id="dmoCitG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#475569"/><stop offset="1" stop-color="#1e293b"/></linearGradient>
      <radialGradient id="dmoCitB" cx=".35" cy=".3" r=".85">
        <stop offset="0" stop-color="#6ee7b7"/><stop offset="1" stop-color="#059669"/></radialGradient></defs>
    ${OMBRA(16, 28.6, 8.2)}
    <rect x="8.4" y="3.2" width="15.2" height="22.4" rx="4.2" fill="url(#dmoCitC)"/>
    <rect x="10.6" y="5.8" width="10.8" height="7.4" rx="2.2" fill="url(#dmoCitG)"/>
    <g fill="#94a3b8" fill-opacity=".9">
      <rect x="12.2" y="7.6" width="7.6" height="1.1" rx=".55"/>
      <rect x="12.2" y="9.6" width="7.6" height="1.1" rx=".55"/>
      <rect x="12.2" y="11.6" width="7.6" height="1.1" rx=".55"/>
    </g>
    <circle cx="16" cy="17.4" r="2.6" fill="url(#dmoCitB)"/>
    <circle cx="15.2" cy="16.6" r=".8" fill="#fff" fill-opacity=".75"/>
    <rect x="11.4" y="21.6" width="9.2" height="1.8" rx=".9" fill="url(#dmoCitG)"/>
    <path d="M11.4 22.5h9.2" stroke="#fff" stroke-opacity=".35" stroke-width=".8"
      stroke-linecap="round" fill="none"/>`,
  /* Il server e la rete: il rack con le sue macchine, e il segnale che esce.
   *
   * «I controlli del server proxmox dove gira HA con tutti i suoi container, e
   * lo stato del fritbox e i suoi ripeter» (#382). Le tre feritoie sono le
   * macchine una sopra l'altra; le onde a destra sono la rete, che e' l'altra
   * meta' della stessa domanda — e' tutto su? */
  macchine: `<defs>
      <linearGradient id="dmoMacS" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#818cf8"/><stop offset=".55" stop-color="#4f46e5"/>
        <stop offset="1" stop-color="#312e81"/></linearGradient></defs>
    ${OMBRA(16, 28.4, 8.4)}
    <rect x="5.4" y="5" width="15.6" height="22" rx="3" fill="url(#dmoMacS)"/>
    <g fill="#e0e7ff" fill-opacity=".92">
      <rect x="7.8" y="8" width="10.8" height="4" rx="1.2"/>
      <rect x="7.8" y="14" width="10.8" height="4" rx="1.2"/>
      <rect x="7.8" y="20" width="10.8" height="4" rx="1.2"/>
    </g>
    <g fill="#22c55e">
      <circle cx="16.6" cy="10" r="1.1"/><circle cx="16.6" cy="16" r="1.1"/><circle cx="16.6" cy="22" r="1.1"/>
    </g>
    <g fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round">
      <path d="M23.6 12.6a5.4 5.4 0 0 1 0 6.8"/>
      <path d="M26.6 9.4a9.6 9.6 0 0 1 0 13.2"/>
    </g>`,
  /* La ventilazione meccanica: la macchina appesa, e i due flussi che si
   * incrociano dentro.
   *
   * E' quello che la VMC fa e che nessun'altra tessera racconta: l'aria che
   * esce calda scalda quella che entra fredda, e le due non si mescolano mai.
   * Il disegno dice la stessa cosa della fascia nella sezione Clima — due
   * frecce incrociate, una tiepida e una fresca — cosi' chi vede la tessera
   * riconosce la sezione prima di aprirla. */
  vmc: `<defs>
      <linearGradient id="dmoVmcS" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#e2e8f0"/><stop offset=".55" stop-color="#94a3b8"/>
        <stop offset="1" stop-color="#475569"/></linearGradient></defs>
    ${OMBRA(16, 28, 8.6)}
    <rect x="4.6" y="7" width="22.8" height="18" rx="3.4" fill="url(#dmoVmcS)"/>
    <rect x="6.8" y="9.2" width="18.4" height="13.6" rx="2.4" fill="#0f172a" fill-opacity=".16"/>
    <g fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 11.4h9.6l-2.6-2.4M17.6 11.4l-2.6 2.4" stroke="#fb923c"/>
      <path d="M24 20.6h-9.6l2.6 2.4M14.4 20.6l2.6-2.4" stroke="#38bdf8"/>
    </g>
    <path d="M9.4 22.6 22.6 9.6" stroke="#fff" stroke-opacity=".45" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="10.6" y="25" width="10.8" height="2.6" rx="1.3" fill="#334155"/>`,
  ups: `<defs>
      <linearGradient id="dmoUpsS" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#64748b"/><stop offset=".45" stop-color="#334155"/>
        <stop offset="1" stop-color="#0f172a"/></linearGradient>
      <linearGradient id="dmoUpsB" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stop-color="#16a34a"/><stop offset=".6" stop-color="#4ade80"/>
        <stop offset="1" stop-color="#bbf7d0"/></linearGradient></defs>
    ${OMBRA(16, 28.8, 7.6)}
    <rect x="7.4" y="4.2" width="17.2" height="23.4" rx="3" fill="url(#dmoUpsS)"/>
    <rect x="9.6" y="6.6" width="12.8" height="7.4" rx="1.8" fill="#0b1220"/>
    <rect x="10.8" y="8.4" width="7.4" height="3.8" rx="1" fill="url(#dmoUpsB)"/>
    <circle cx="20.6" cy="10.3" r="1.3" fill="#22c55e"/>
    <path d="M16.6 16.6 13.4 22h2.6l-.8 4 3.6-5.8h-2.6Z" fill="#fbbf24"/>
    <g fill="#94a3b8"><rect x="9.6" y="24.2" width="4.6" height="2" rx="1"/>
      <rect x="17.8" y="24.2" width="4.6" height="2" rx="1"/></g>
    <path d="M9.6 5.6h12.8" stroke="#fff" stroke-opacity=".4" stroke-width="1.2"/>`,
  /* L'agenda (#259): il blocco di fogli, la testata colorata coi due anelli,
   * il giorno segnato — e la spunta nell'angolo, perche' questa tessera porta
   * tutte e due le cose: quello che succede a un'ora e quello che si spunta. */
  agenda: `<defs>
      <linearGradient id="dmoCalT" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#818cf8"/><stop offset=".55" stop-color="#6366f1"/>
        <stop offset="1" stop-color="#4338ca"/></linearGradient>
      <linearGradient id="dmoCalF" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e2e8f0"/></linearGradient></defs>
    ${OMBRA(16, 28.6, 8.6)}
    <rect x="4.2" y="6.2" width="23.6" height="21.2" rx="3.4" fill="url(#dmoCalF)"/>
    <path d="M4.2 9.6a3.4 3.4 0 0 1 3.4-3.4h16.8a3.4 3.4 0 0 1 3.4 3.4v3.2H4.2Z" fill="url(#dmoCalT)"/>
    <g stroke="#64748b" stroke-width="2.2" stroke-linecap="round">
      <path d="M10.6 3.2v4.4M21.4 3.2v4.4"/></g>
    <rect x="8.6" y="16.4" width="5.2" height="4.4" rx="1.2" fill="#c7d2fe"/>
    <rect x="16.4" y="16.4" width="7" height="4.4" rx="1.2" fill="#e2e8f0"/>
    <rect x="8.6" y="22.4" width="7" height="3" rx="1.2" fill="#e2e8f0"/>
    <circle cx="21.6" cy="23.4" r="3.4" fill="#22c55e"/>
    <path d="m20 23.4 1.1 1.2 2.2-2.4" stroke="#fff" stroke-width="1.5" fill="none"
      stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5.8 8.4a2.6 2.6 0 0 1 2-1.8" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"
      fill="none" stroke-linecap="round"/>`,
  /* La presa: mascherina chiara e i due fori, come quella della sezione. */
  prese: `<defs>
      <linearGradient id="dmoPresa" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f8fafc"/><stop offset=".55" stop-color="#cbd5e1"/>
        <stop offset="1" stop-color="#64748b"/></linearGradient></defs>
    ${OMBRA(16, 28.2, 8)}
    <rect x="5.6" y="5.6" width="20.8" height="20.8" rx="6" fill="url(#dmoPresa)"/>
    <circle cx="16" cy="16" r="7.4" fill="#0f172a" opacity=".14"/>
    <g fill="#334155"><rect x="12.4" y="12.6" width="2.6" height="6.8" rx="1.3"/>
      <rect x="17" y="12.6" width="2.6" height="6.8" rx="1.3"/></g>
    <path d="M8.4 8.6a6 6 0 0 1 3.4-2" stroke="#fff" stroke-opacity=".8" stroke-width="1.7" fill="none" stroke-linecap="round"/>`,
  /* Il diffusore (#269): cassa scura, il cono del woofer che prende la luce,
     il tweeter sopra e il riflesso sullo spigolo. Un altoparlante e' l'unico
     modo di disegnare «musica» che non sia una nota fluttuante: la nota e' un
     simbolo, questa e' una cosa che sta in salotto. */
  media: `<defs>
      <linearGradient id="dmoCassa" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#64748b"/><stop offset=".5" stop-color="#1e293b"/>
        <stop offset="1" stop-color="#0b1220"/></linearGradient>
      <radialGradient id="dmoCono" cx=".38" cy=".3" r=".8">
        <stop offset="0" stop-color="#f8fafc"/><stop offset=".5" stop-color="#94a3b8"/>
        <stop offset="1" stop-color="#334155"/></radialGradient></defs>
    ${OMBRA(16, 28.6, 7.6)}
    <rect x="7.6" y="3.4" width="16.8" height="24" rx="4.4" fill="url(#dmoCassa)"/>
    <circle cx="16" cy="19.6" r="5.8" fill="url(#dmoCono)"/>
    <circle cx="16" cy="19.6" r="2.1" fill="#0b1220" opacity=".55"/>
    <circle cx="16" cy="9.8" r="2.7" fill="url(#dmoCono)"/>
    <circle cx="16" cy="9.8" r=".95" fill="#0b1220" opacity=".5"/>
    <path d="M10 6.2a3.2 3.2 0 0 1 2.2-1.5" stroke="#fff" stroke-opacity=".62" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  /* In evidenza: la stella, con il suo lucido in alto a sinistra. */
  evidenza: `<defs>
      <linearGradient id="dmoStella" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fef3c7"/><stop offset=".5" stop-color="#fbbf24"/>
        <stop offset="1" stop-color="#b45309"/></linearGradient></defs>
    ${OMBRA(16, 28.4, 7.4)}
    <path d="m16 3.6 3.9 7.9 8.7 1.3-6.3 6.1 1.5 8.7L16 23.5l-7.8 4.1 1.5-8.7-6.3-6.1 8.7-1.3Z" fill="url(#dmoStella)"/>
    <path d="m12.6 9.4 2.4-4.6" stroke="#fff" stroke-opacity=".75" stroke-width="1.7" stroke-linecap="round"/>`,
  /* Gli avvisi fatti in casa: il cartello, con il punto esclamativo inciso. */
  custom: `<defs>
      <linearGradient id="dmoAvviso" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fde68a"/><stop offset=".5" stop-color="#f59e0b"/>
        <stop offset="1" stop-color="#b45309"/></linearGradient></defs>
    ${OMBRA(16, 28.2, 8.6)}
    <path d="M16 4.4a2.6 2.6 0 0 1 2.2 1.3l9 15.6a2.6 2.6 0 0 1-2.2 3.9H7a2.6 2.6 0 0 1-2.2-3.9l9-15.6A2.6 2.6 0 0 1 16 4.4Z" fill="url(#dmoAvviso)"/>
    <rect x="14.7" y="11" width="2.6" height="7.6" rx="1.3" fill="#fff" opacity=".92"/>
    <circle cx="16" cy="21.4" r="1.6" fill="#fff" opacity=".92"/>`,
  /* ── gli oggetti delle schede della configurazione ─────────────────────
   *
   * Il menu della configurazione portava le emoji del sistema, e due voci
   * finivano con lo stesso segno: «azioni ed energia hanno lo stesso simbolo
   * nel config». Qui ci sono gli oggetti che mancavano, nella stessa famiglia
   * delle tessere: chi guarda la colonna vede una cosa sola, disegnata da noi.
   */
  /* La casa: tetto, corpo e la finestra accesa. */
  home: `<defs>
      <linearGradient id="dmoCasaT" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f87171"/><stop offset="1" stop-color="#b91c1c"/></linearGradient>
      <linearGradient id="dmoCasaC" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f8fafc"/><stop offset="1" stop-color="#cbd5e1"/></linearGradient></defs>
    ${OMBRA(16, 27.8, 8.6)}
    <path d="M16 3.4 3.6 13.2l1.8 2.3L16 7.2l10.6 8.3 1.8-2.3Z" fill="url(#dmoCasaT)"/>
    <path d="M6.8 14.6 16 7.4l9.2 7.2v11.2H6.8Z" fill="url(#dmoCasaC)"/>
    <rect x="13.4" y="18" width="5.2" height="7.8" rx="1.2" fill="#64748b"/>
    <rect x="8.6" y="16.4" width="3.4" height="3.4" rx="1" fill="#fbbf24"/>`,
  /* Le azioni rapide: il tasto tondo e l'onda del tocco. Non un fulmine —
   * quello e' dell'Energia, e due voci con lo stesso segno non si distinguono
   * piu'. Qui si vede subito che e' una cosa da premere. */
  azioni: `<defs>
      <linearGradient id="dmoTasto" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#a5b4fc"/><stop offset=".5" stop-color="#6366f1"/>
        <stop offset="1" stop-color="#3730a3"/></linearGradient></defs>
    ${OMBRA(16, 28, 7.6)}
    <circle cx="16" cy="15.6" r="9.4" fill="url(#dmoTasto)"/>
    <circle cx="16" cy="15.6" r="5.4" fill="#0f172a" opacity=".2"/>
    <circle cx="16" cy="15.6" r="4" fill="#e0e7ff"/>
    <path d="M10.2 8.6a8 8 0 0 1 4-2.4" stroke="#fff" stroke-opacity=".8" stroke-width="1.7"
      fill="none" stroke-linecap="round"/>
    <g stroke="#6366f1" stroke-width="1.9" fill="none" stroke-linecap="round" opacity=".7">
      <path d="M24.6 22.6a12 12 0 0 0 1.8-3.4M27.8 25a15.6 15.6 0 0 0 2.2-4.4"/></g>`,
  /* Le automazioni: l'orologio viola con le due stelline. Non il tasto delle
   * Azioni — quelle si premono, queste partono da sole — e non l'orologio
   * nudo, che direbbe soltanto «a un orario»: le stelline sono il «da sola».
   * Viola come la loro sezione, che e' l'unica di quel colore. Lo stesso
   * disegno sta nell'app, nel menu (`app/assets/oggetti`). */
  automazioni: `<defs>
      <linearGradient id="dmoAutomazioni" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#c4b5fd"/><stop offset=".55" stop-color="#8b5cf6"/>
        <stop offset="1" stop-color="#5b21b6"/></linearGradient></defs>
    ${OMBRA(15, 28.2, 8)}
    <circle cx="15" cy="16" r="10" fill="url(#dmoAutomazioni)"/>
    <circle cx="15" cy="16" r="7.2" fill="#f5f3ff"/>
    <path d="M15 11.2V16l3.4 2.2" stroke="#5b21b6" stroke-width="2" fill="none"
      stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M8.6 9.4a8.6 8.6 0 0 1 4-2.6" stroke="#fff" stroke-opacity=".85" stroke-width="1.6"
      fill="none" stroke-linecap="round"/>
    <path d="M26.2 3.2l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z" fill="#a78bfa"/>
    <path d="M28.6 10.4l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" fill="#c4b5fd"/>`,
  /* Le stanze: il divano, di fronte. */
  stanze: `<defs>
      <linearGradient id="dmoDivano" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fdba74"/><stop offset="1" stop-color="#c2410c"/></linearGradient></defs>
    ${OMBRA(16, 27.6, 9.4)}
    <rect x="4.6" y="12.4" width="4.6" height="9" rx="2.3" fill="url(#dmoDivano)"/>
    <rect x="22.8" y="12.4" width="4.6" height="9" rx="2.3" fill="url(#dmoDivano)"/>
    <rect x="7.6" y="9.6" width="16.8" height="8.4" rx="2.6" fill="#fed7aa"/>
    <rect x="6.6" y="16" width="18.8" height="7" rx="2.6" fill="url(#dmoDivano)"/>
    <path d="M9.6 11.6h12.8" stroke="#fff" stroke-opacity=".6" stroke-width="1.4" stroke-linecap="round"/>
    <g fill="#7c2d12" opacity=".7"><rect x="8.4" y="23" width="2" height="2.8" rx="1"/>
      <rect x="21.6" y="23" width="2" height="2.8" rx="1"/></g>`,
  /* Le impostazioni: la ruota dentata con il mozzo chiaro. */
  impostazioni: `<defs>
      <linearGradient id="dmoRuota" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#e2e8f0"/><stop offset=".5" stop-color="#94a3b8"/>
        <stop offset="1" stop-color="#475569"/></linearGradient></defs>
    ${OMBRA(16, 28, 7.4)}
    <path d="M16 4.6a11.4 11.4 0 0 1 3.3.5l.9 3a8.6 8.6 0 0 1 2.3 1.3l3-.9a11.4 11.4 0 0 1 2.3 4l-2.1 2.2a8.6 8.6 0 0 1 0 2.6l2.1 2.2a11.4 11.4 0 0 1-2.3 4l-3-.9a8.6 8.6 0 0 1-2.3 1.3l-.9 3a11.4 11.4 0 0 1-6.6 0l-.9-3a8.6 8.6 0 0 1-2.3-1.3l-3 .9a11.4 11.4 0 0 1-2.3-4l2.1-2.2a8.6 8.6 0 0 1 0-2.6l-2.1-2.2a11.4 11.4 0 0 1 2.3-4l3 .9a8.6 8.6 0 0 1 2.3-1.3l.9-3A11.4 11.4 0 0 1 16 4.6Z" fill="url(#dmoRuota)"/>
    <circle cx="16" cy="16" r="4.4" fill="#0f172a" opacity=".22"/>
    <circle cx="16" cy="16" r="3.2" fill="#f8fafc"/>`,
  /* Il backup: il dischetto, con la sua etichetta. */
  backup: `<defs>
      <linearGradient id="dmoDisco" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#60a5fa"/><stop offset=".55" stop-color="#2563eb"/>
        <stop offset="1" stop-color="#1e3a8a"/></linearGradient></defs>
    ${OMBRA(16, 28, 8.4)}
    <path d="M5.6 5.6h16.2l4.6 4.6v16.2H5.6Z" fill="url(#dmoDisco)"/>
    <rect x="10.4" y="5.6" width="9.2" height="6.4" rx="1.2" fill="#e2e8f0"/>
    <rect x="16.4" y="6.8" width="2.4" height="4" rx="1" fill="#1e3a8a"/>
    <rect x="9" y="16.4" width="14" height="10" rx="1.6" fill="#f8fafc"/>
    <g stroke="#94a3b8" stroke-width="1.4" stroke-linecap="round">
      <path d="M11.4 19.4h9.2M11.4 22.2h6.4"/></g>`,
  /* Le persone: due sagome, una davanti all'altra. */
  persone: `<defs>
      <linearGradient id="dmoPers" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#0369a1"/></linearGradient></defs>
    ${OMBRA(16, 27.8, 9)}
    <circle cx="21.8" cy="11.6" r="4.2" fill="#94a3b8"/>
    <path d="M14.6 25.4c.6-4.4 3.6-6.6 7.2-6.6s6.6 2.2 7.2 6.6Z" fill="#94a3b8"/>
    <circle cx="12.4" cy="10.6" r="5" fill="url(#dmoPers)"/>
    <path d="M3.6 25.4c.7-5 4.2-7.6 8.8-7.6s8.1 2.6 8.8 7.6Z" fill="url(#dmoPers)"/>
    <path d="M8.6 7.4a4.6 4.6 0 0 1 3-1.6" stroke="#fff" stroke-opacity=".75" stroke-width="1.5"
      fill="none" stroke-linecap="round"/>`,
  /* Gli animali di casa (#358): l'orma. Il cuscinetto e le quattro dita, con
   * la luce in alto a sinistra come su ogni altro oggetto — un'emoji di zampa
   * accanto a questi disegni si sarebbe vista da un chilometro. */
  animale: `<defs>
      <linearGradient id="dmoAnimale" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fed7aa"/><stop offset=".55" stop-color="#f97316"/>
        <stop offset="1" stop-color="#9a3412"/></linearGradient></defs>
    ${OMBRA(16, 27.8, 8.6)}
    <ellipse cx="16" cy="20.6" rx="6.4" ry="5.2" fill="url(#dmoAnimale)"/>
    <ellipse cx="7.4" cy="15.4" rx="2.6" ry="3.3" fill="url(#dmoAnimale)"/>
    <ellipse cx="12.4" cy="10.2" rx="2.7" ry="3.5" fill="url(#dmoAnimale)"/>
    <ellipse cx="19.6" cy="10.2" rx="2.7" ry="3.5" fill="url(#dmoAnimale)"/>
    <ellipse cx="24.6" cy="15.4" rx="2.6" ry="3.3" fill="url(#dmoAnimale)"/>
    <path d="M11.8 18.8a5.4 5.4 0 0 1 3.4-2.4" stroke="#fff" stroke-opacity=".75" stroke-width="1.5"
      fill="none" stroke-linecap="round"/>`,
  /* Il runtime: il battito sotto vetro, che e' quello che quella scheda mostra. */
  runtime: `<defs>
      <linearGradient id="dmoBatt2" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#059669"/></linearGradient></defs>
    ${OMBRA(16, 27.8, 8.6)}
    <rect x="3.6" y="7" width="24.8" height="18" rx="4" fill="#0f172a"/>
    <rect x="5.6" y="9" width="20.8" height="14" rx="2.6" fill="#052e2b"/>
    <path d="M7 16.4h4l2-4.4 3 8.4 2.4-5 1.8 3h4.8" stroke="url(#dmoBatt2)" stroke-width="2"
      fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M6.4 10.4a3 3 0 0 1 2-1.2" stroke="#fff" stroke-opacity=".45" stroke-width="1.2"
      fill="none" stroke-linecap="round"/>`,
  /* Gli avvisi: la campana, con il suo battaglio. */
  avvisi: `<defs>
      <linearGradient id="dmoCamp" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fde68a"/><stop offset=".5" stop-color="#f59e0b"/>
        <stop offset="1" stop-color="#92400e"/></linearGradient></defs>
    ${OMBRA(16, 28.2, 7.6)}
    <path d="M16 4.2a2 2 0 0 1 2 2v.8a7.6 7.6 0 0 1 5.6 7.3v4.4l2 3.4a1.4 1.4 0 0 1-1.2 2.1H9.6a1.4 1.4 0 0 1-1.2-2.1l2-3.4v-4.4A7.6 7.6 0 0 1 16 7v-.8a2 2 0 0 1 0-2Z" fill="url(#dmoCamp)"/>
    <path d="M13.2 24.6h5.6a2.8 2.8 0 0 1-5.6 0Z" fill="#b45309"/>
    <path d="M12 11.4a5 5 0 0 1 2.8-2.4" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"
      fill="none" stroke-linecap="round"/>`,
  /* I widget: le tessere del ponte, tre riquadri e uno acceso. */
  widget: `<defs>
      <linearGradient id="dmoTess" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#5eead4"/><stop offset=".55" stop-color="#14b8a6"/>
        <stop offset="1" stop-color="#0f766e"/></linearGradient></defs>
    ${OMBRA(16, 28, 8.8)}
    <rect x="4.4" y="4.6" width="10.8" height="10.8" rx="2.8" fill="url(#dmoTess)"/>
    <rect x="17.4" y="4.6" width="10.2" height="6.8" rx="2.4" fill="#cbd5e1"/>
    <rect x="17.4" y="13.6" width="10.2" height="13.8" rx="2.8" fill="#94a3b8"/>
    <rect x="4.4" y="17.6" width="10.8" height="9.8" rx="2.8" fill="#cbd5e1"/>
    <path d="M6.8 7.4a3.4 3.4 0 0 1 2.4-1.4" stroke="#fff" stroke-opacity=".8" stroke-width="1.5"
      fill="none" stroke-linecap="round"/>`,
  /* Le sezioni che si fa l'utente: due carte impilate e la stella di chi le ha
   * scelte. Non il triangolo di «custom», che e' quello degli avvisi fatti in
   * casa e vuol dire pericolo: due cose diverse non portano lo stesso oggetto,
   * ed e' la regola che una prova sorveglia da quando Energia e Azioni avevano
   * lo stesso fulmine. */
  mie: `<defs>
      <linearGradient id="dmoMie" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#c4b5fd"/><stop offset=".55" stop-color="#8b5cf6"/>
        <stop offset="1" stop-color="#5b21b6"/></linearGradient>
      <linearGradient id="dmoMieStella" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fef3c7"/><stop offset=".5" stop-color="#fbbf24"/>
        <stop offset="1" stop-color="#b45309"/></linearGradient></defs>
    ${OMBRA(16, 28, 9)}
    <rect x="6.4" y="6.2" width="18.4" height="12.4" rx="3" fill="#cbd5e1"/>
    <rect x="4.6" y="10.4" width="18.4" height="14.2" rx="3.2" fill="url(#dmoMie)"/>
    <path d="M7.2 13.4a3.2 3.2 0 0 1 2.4-1.4" stroke="#fff" stroke-opacity=".8" stroke-width="1.5"
      fill="none" stroke-linecap="round"/>
    <g fill="#fff" opacity=".85">
      <rect x="7.4" y="17.2" width="9.4" height="1.8" rx=".9"/>
      <rect x="7.4" y="20.6" width="6.4" height="1.8" rx=".9"/>
    </g>
    <path d="M24.2 13.4l1.7 3.5 3.9.6-2.8 2.7.7 3.8-3.5-1.8-3.5 1.8.7-3.8-2.8-2.7 3.9-.6Z"
      fill="url(#dmoMieStella)" stroke="#fff" stroke-opacity=".45" stroke-width=".8"/>`,
  /* Le segnalazioni: la nuvoletta di chi scrive, con la pastiglia di quelle
   * che aspettano una risposta. */
  segnalazioni: `<defs>
      <linearGradient id="dmoSegn" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#bae6fd"/><stop offset=".55" stop-color="#0ea5e9"/>
        <stop offset="1" stop-color="#075985"/></linearGradient>
      <linearGradient id="dmoSegnRosso" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fca5a5"/><stop offset="1" stop-color="#b91c1c"/></linearGradient></defs>
    ${OMBRA(16, 28, 9)}
    <path d="M6.4 5.6h19.2a3 3 0 0 1 3 3v10.6a3 3 0 0 1-3 3H15.8l-5.6 4.3v-4.3H6.4a3 3 0 0 1-3-3V8.6a3 3 0 0 1 3-3Z"
      fill="url(#dmoSegn)"/>
    <path d="M6.6 8.6a2.6 2.6 0 0 1 2-1.4" stroke="#fff" stroke-opacity=".8" stroke-width="1.5"
      fill="none" stroke-linecap="round"/>
    <g fill="#fff" opacity=".9">
      <circle cx="11" cy="14" r="1.7"/><circle cx="16" cy="14" r="1.7"/><circle cx="21" cy="14" r="1.7"/>
    </g>
    <circle cx="25.6" cy="7.4" r="4.2" fill="url(#dmoSegnRosso)" stroke="#fff" stroke-width="1.2"/>`,
  /* L'assistenza: la nuvoletta di chi risponde, verde come la sua tessera,
   * con il cuore di chi mantiene la plancia. Una risposta da leggere e' la
   * sola ragione per cui questa tessera compare. */
  assistenza: `<defs>
      <linearGradient id="dmoAssist" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#bbf7d0"/><stop offset=".55" stop-color="#22c55e"/>
        <stop offset="1" stop-color="#15803d"/></linearGradient>
      <linearGradient id="dmoAssistCuore" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fecdd3"/><stop offset="1" stop-color="#e11d48"/></linearGradient></defs>
    ${OMBRA(16, 28, 9)}
    <path d="M25.6 5.6H6.4a3 3 0 0 0-3 3v10.6a3 3 0 0 0 3 3h9.8l5.6 4.3v-4.3h3.8a3 3 0 0 0 3-3V8.6a3 3 0 0 0-3-3Z"
      fill="url(#dmoAssist)"/>
    <path d="M6.6 8.6a2.6 2.6 0 0 1 2-1.4" stroke="#fff" stroke-opacity=".8" stroke-width="1.5"
      fill="none" stroke-linecap="round"/>
    <path d="M16 18.2l-4.3-4.2a2.6 2.6 0 0 1 3.7-3.7l.6.6.6-.6a2.6 2.6 0 0 1 3.7 3.7Z"
      fill="url(#dmoAssistCuore)" stroke="#fff" stroke-opacity=".7" stroke-width=".8"/>`,
  /* Gli aggiornamenti (#498): il tasto tondo con la freccia in su, quello che
   * si preme per salire. Ghiera di metallo, vetro ambrato e la luce sempre in
   * alto a sinistra — l'ambra e' la stessa della tessera, perche' un
   * aggiornamento non e' un guasto: e' una cosa da fare con calma, e il rosso
   * qui dentro vuol dire «vai a vedere adesso». */
  aggiornamenti: `<defs>
      <linearGradient id="dmoAggGhiera" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e2e8f0"/><stop offset="1" stop-color="#7c8ba1"/></linearGradient>
      <radialGradient id="dmoAggVetro" cx=".38" cy=".3" r=".78">
        <stop offset="0" stop-color="#fde68a"/><stop offset=".5" stop-color="#f59e0b"/>
        <stop offset="1" stop-color="#b45309"/></radialGradient></defs>
    ${OMBRA(16, 28, 8.8)}
    <circle cx="16" cy="15.4" r="11.2" fill="url(#dmoAggGhiera)"/>
    <circle cx="16" cy="15.4" r="9.2" fill="url(#dmoAggVetro)"/>
    <path d="M16 8.2l5.8 6.4h-3.2v6.6h-5.2v-6.6h-3.2Z" fill="#fff" fill-opacity=".95"/>
    <path d="M9.2 10.2a8.8 8.8 0 0 1 4.6-3.6" stroke="#fff" stroke-opacity=".7" stroke-width="1.6"
      fill="none" stroke-linecap="round"/>`,
  /* ── la barra sotto il meteo: i quattro che le mancavano ─────────────────
   *
   * «Icone barra sotto al menu non sono del nostro catalogo, se non esistono
   * creale.» La barra chiede il disegno di casa e ripiega sull'emoji quando il
   * catalogo non ce l'ha: quattro delle sue pastiglie — la posta, l'umidita' e
   * le due della pioggia — cadevano sempre nel ripiego, e stavano in fila
   * accanto a dieci disegni. Il ripiego adesso non serve piu' a nessuna. */
  /* La cassetta della posta (#357): lo sportello, la lettera che spunta e la
   * bandierina alzata — che e' esattamente la notizia che la pastiglia porta. */
  posta: `<defs>
      <linearGradient id="dmoPostaC" x1="0" y1="0" x2=".35" y2="1">
        <stop offset="0" stop-color="#60a5fa"/><stop offset=".55" stop-color="#2563eb"/>
        <stop offset="1" stop-color="#1e3a8a"/></linearGradient>
      <linearGradient id="dmoPostaL" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dbeafe"/></linearGradient>
      <linearGradient id="dmoPostaB" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fca5a5"/><stop offset=".5" stop-color="#ef4444"/>
        <stop offset="1" stop-color="#b91c1c"/></linearGradient></defs>
    ${OMBRA(16, 28.6, 8.6)}
    <path d="M5.6 24.4v-9.8a6.6 6.6 0 0 1 6.6-6.6h6.6a6.6 6.6 0 0 1 6.6 6.6v9.8Z" fill="url(#dmoPostaC)"/>
    <path d="M12.2 8a6.6 6.6 0 0 0-6.6 6.6v9.8h4.4v-9.8A6.6 6.6 0 0 1 16.6 8Z" fill="#0b1220" fill-opacity=".2"/>
    <rect x="13.2" y="13.2" width="11.4" height="7.8" rx="1.4" fill="url(#dmoPostaL)"/>
    <path d="m13.6 14.2 5.3 3.4 5.3-3.4" stroke="#93c5fd" stroke-width="1.3" fill="none"
      stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="4.4" y="24.4" width="23.2" height="2.8" rx="1.4" fill="#334155"/>
    <rect x="25.4" y="8.6" width="1.7" height="9.4" rx=".85" fill="#94a3b8"/>
    <path d="M27.1 9h4l-1.2 1.9 1.2 1.9h-4Z" fill="url(#dmoPostaB)"/>
    <path d="M8.2 14.8a4.4 4.4 0 0 1 3.4-4.4" stroke="#fff" stroke-opacity=".55" stroke-width="1.4"
      fill="none" stroke-linecap="round"/>`,
  /* Le piante (#159): il vaso di coccio e tre foglie. Non è l'irrigazione —
   * quella è una goccia, l'acqua che parte da sola — ma la pianta che aspetta
   * qualcuno che la innaffi. */
  piante: `<defs>
      <linearGradient id="dmoPiantaF" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#bbf7d0"/><stop offset=".5" stop-color="#22c55e"/>
        <stop offset="1" stop-color="#15803d"/></linearGradient>
      <linearGradient id="dmoPiantaV" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fdba74"/><stop offset=".6" stop-color="#ea580c"/>
        <stop offset="1" stop-color="#9a3412"/></linearGradient></defs>
    ${OMBRA(16, 29.2, 6.4)}
    <path d="M10.4 19.6h11.2l-1.6 8.2a1.6 1.6 0 0 1-1.6 1.3h-4.8a1.6 1.6 0 0 1-1.6-1.3Z" fill="url(#dmoPiantaV)"/>
    <rect x="9.4" y="17.6" width="13.2" height="3" rx="1.2" fill="#c2410c"/>
    <path d="M16 17.8V11" stroke="#15803d" stroke-width="1.4" stroke-linecap="round" fill="none"/>
    <path d="M15.6 15.4c-.8-3.8-3.6-6.2-7.6-6.4.4 3.8 3.2 6.2 7.6 6.4Z" fill="url(#dmoPiantaF)"/>
    <path d="M16.4 13.6c.6-4.2 3.6-7 8-7.4-.4 4.2-3.4 7-8 7.4Z" fill="url(#dmoPiantaF)"/>
    <path d="M16 11.4c-1.8-2.4-1.8-5.6 0-8 1.8 2.4 1.8 5.6 0 8Z" fill="url(#dmoPiantaF)"/>
    <path d="M11.8 21.8l.6 5" stroke="#fff" stroke-opacity=".6" stroke-width="1.1"
      stroke-linecap="round" fill="none"/>`,
  /* La cottura (#71): la friggitrice ad aria, col vetro acceso d'arancio e
   * il cassetto con la maniglia. */
  cottura: `<defs>
      <linearGradient id="dmoCotC" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#475569"/><stop offset=".55" stop-color="#1e293b"/>
        <stop offset="1" stop-color="#0b1220"/></linearGradient>
      <radialGradient id="dmoCotV" cx=".45" cy=".4" r=".7">
        <stop offset="0" stop-color="#fef3c7"/><stop offset=".5" stop-color="#fb923c"/>
        <stop offset="1" stop-color="#c2410c"/></radialGradient></defs>
    ${OMBRA(16, 29, 9.4)}
    <path d="M10.4 3.6h11.2a4.6 4.6 0 0 1 4.6 4.6v11.4a8.4 8.4 0 0 1-8.4 8.4h-3.6a8.4 8.4 0 0 1-8.4-8.4V8.2a4.6 4.6 0 0 1 4.6-4.6Z" fill="url(#dmoCotC)"/>
    <rect x="10.2" y="6.4" width="11.6" height="5.4" rx="2.7" fill="#e2e8f0" opacity=".9"/>
    <circle cx="16" cy="9.1" r="1.9" fill="url(#dmoCotV)"/>
    <path d="M7.8 16.4h16.4v3.2a6 6 0 0 1-6 6h-4.4a6 6 0 0 1-6-6Z" fill="url(#dmoCotV)"/>
    <rect x="12.6" y="19.2" width="6.8" height="2.6" rx="1.3" fill="#0f172a" opacity=".75"/>
    <path d="M9.4 6.6v6.6" stroke="#fff" stroke-opacity=".45" stroke-width="1.3" stroke-linecap="round"/>`,
  /* L'acquario (#127): la vasca con l'acqua, la sabbia, due foglie e il pesce
   * rosso. Non è la piscina — quella è l'acqua dove si entra — ma la vasca che
   * si guarda da fuori, col suo mobile sotto. */
  acquario: `<defs>
      <linearGradient id="dmoAcqA" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#bae6fd"/><stop offset=".55" stop-color="#38bdf8"/>
        <stop offset="1" stop-color="#0369a1"/></linearGradient>
      <linearGradient id="dmoAcqP" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fde68a"/><stop offset=".5" stop-color="#f59e0b"/>
        <stop offset="1" stop-color="#c2410c"/></linearGradient></defs>
    ${OMBRA(16, 29.4, 12)}
    <rect x="3" y="6.4" width="26" height="19.6" rx="2.6" fill="#0f2942"/>
    <rect x="4.8" y="9.4" width="22.4" height="14.8" rx="1.4" fill="url(#dmoAcqA)"/>
    <path d="M6.4 11.4h19.2" stroke="#fff" stroke-opacity=".6" stroke-width="1" stroke-linecap="round"/>
    <path d="M4.8 21.8h22.4v1a1.4 1.4 0 0 1-1.4 1.4H6.2a1.4 1.4 0 0 1-1.4-1.4Z" fill="#cbd5e1"/>
    <path d="M8 22.4c-.4-3.4.4-6.4 2.4-8.6-.4 3-.4 5.8 0 8.6Z" fill="#22c55e"/>
    <path d="M10.4 22.4c.4-2.6 1.6-4.6 3.4-5.8-1 2-1.4 3.8-1.4 5.8Z" fill="#16a34a"/>
    <path d="M14.4 16.6c2-2.4 5.6-2.4 7.6 0-2 2.4-5.6 2.4-7.6 0Z" fill="url(#dmoAcqP)"/>
    <path d="M22 16.6l2.8-2v4Z" fill="url(#dmoAcqP)"/>
    <circle cx="16.4" cy="16.3" r=".65" fill="#0f2942"/>
    <circle cx="24.2" cy="13.6" r=".8" fill="#fff" fill-opacity=".85"/>
    <rect x="5.4" y="26" width="21.2" height="2.6" rx="1.3" fill="#1e3a5f"/>`,
  /* Il terrario (le vasche dentro gli Animali): la teca con la lampada calda
   * sopra, la sabbia, il ramo, il sasso e il geco verde. Lo stesso mobile
   * dell'acquario, perché chi li ha tutti e due li vede uno accanto all'altro. */
  terrario: `<defs>
      <linearGradient id="dmoTerA" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fffbeb"/><stop offset=".6" stop-color="#fef3c7"/>
        <stop offset="1" stop-color="#fde68a"/></linearGradient>
      <linearGradient id="dmoTerG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#86efac"/><stop offset=".55" stop-color="#22c55e"/>
        <stop offset="1" stop-color="#15803d"/></linearGradient></defs>
    ${OMBRA(16, 29.4, 12)}
    <rect x="11" y="3.6" width="10" height="3.6" rx="1.8" fill="#1e3a5f"/>
    <path d="M12.4 7.2h7.2l-1.2 2h-4.8Z" fill="#fbbf24"/>
    <rect x="3" y="9" width="26" height="17" rx="2.6" fill="#0f2942"/>
    <rect x="4.8" y="11.6" width="22.4" height="12.6" rx="1.4" fill="url(#dmoTerA)"/>
    <path d="M4.8 21.2h22.4v1.6a1.4 1.4 0 0 1-1.4 1.4H6.2a1.4 1.4 0 0 1-1.4-1.4Z" fill="#fbbf24"/>
    <ellipse cx="22.6" cy="21" rx="3.2" ry="1.8" fill="#94a3b8"/>
    <path d="M6.4 20.6c3.2-2.2 6.2-3.2 10-6.4" stroke="#92400e" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    <path d="M8.6 18.4c1.8-1.8 4.4-2.2 6.6-1.4 1.1.4 1.1 1.2 0 1.6-2.2.9-4.4.9-6.6-.2Z" fill="url(#dmoTerG)"/>
    <path d="M15 17.6c1.8 0 3.2.9 3.9 2.4" stroke="#15803d" stroke-width="1" fill="none" stroke-linecap="round"/>
    <circle cx="9.9" cy="17.9" r=".5" fill="#0f2942"/>
    <rect x="5.4" y="26" width="21.2" height="2.6" rx="1.3" fill="#1e3a5f"/>`,
  /* L'accumulo (#117): il pacco di batterie in piedi, coi due poli in cima, la
   * carica verde dietro il vetro e la saetta. Non è la pila dei sensori —
   * quella è gialla e piccola — né il gruppo di continuità, che è una scatola
   * scura col display: è il blocco che sta in garage accanto all'inverter. */
  accumulo: `<defs>
      <linearGradient id="dmoAccS" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f1f5f9"/><stop offset=".55" stop-color="#cbd5e1"/>
        <stop offset="1" stop-color="#94a3b8"/></linearGradient>
      <linearGradient id="dmoAccB" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stop-color="#15803d"/><stop offset=".6" stop-color="#22c55e"/>
        <stop offset="1" stop-color="#bbf7d0"/></linearGradient></defs>
    ${OMBRA(16, 29, 8.4)}
    <rect x="11" y="3.2" width="3.6" height="2.6" rx="1" fill="#475569"/>
    <rect x="17.4" y="3.2" width="3.6" height="2.6" rx="1" fill="#475569"/>
    <rect x="7.4" y="5.2" width="17.2" height="22.6" rx="3.2" fill="url(#dmoAccS)"/>
    <rect x="9.8" y="8" width="12.4" height="17.4" rx="2" fill="#0f2918"/>
    <rect x="10.8" y="13.2" width="10.4" height="11.2" rx="1.4" fill="url(#dmoAccB)"/>
    <path d="M10.8 16.9h10.4M10.8 20.6h10.4" stroke="#0f2918" stroke-opacity=".35" stroke-width=".7"/>
    <path d="M16.9 14.4 13.8 19.6h2.5l-.8 3.8 3.5-5.5h-2.5Z" fill="#fff" opacity=".9"/>
    <path d="M9 7.2v18" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>`,
  /* I contatori di casa (#115, #135, #137): il contatore d'ottone con la
   * finestra delle cifre e la goccia. Non è l'umidità — quella è una goccia
   * dentro un quadrante di tacche — ma il contatore che si legge in cantina,
   * coi due tubi che entrano ed escono. */
  contatori: `<defs>
      <linearGradient id="dmoContO" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fde68a"/><stop offset=".55" stop-color="#d4a017"/>
        <stop offset="1" stop-color="#92400e"/></linearGradient>
      <linearGradient id="dmoContA" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#bae6fd"/><stop offset=".5" stop-color="#0ea5e9"/>
        <stop offset="1" stop-color="#0369a1"/></linearGradient></defs>
    ${OMBRA(16, 29, 9)}
    <rect x="1.6" y="13.4" width="5" height="5.2" rx="1.2" fill="#94a3b8"/>
    <rect x="25.4" y="13.4" width="5" height="5.2" rx="1.2" fill="#94a3b8"/>
    <circle cx="16" cy="16" r="10.8" fill="url(#dmoContO)"/>
    <circle cx="16" cy="16" r="8.4" fill="#f8fafc"/>
    <rect x="10.4" y="10.6" width="11.2" height="4" rx="1" fill="#0f172a"/>
    <path d="M13.2 11.4v2.4M16 11.4v2.4" stroke="#fff" stroke-width=".9" stroke-linecap="round"/>
    <rect x="18.2" y="11.2" width="2.8" height="2.8" rx=".6" fill="#dc2626"/>
    <path d="M16 16.6c1.7 2 2.9 3.4 2.9 4.7a2.9 2.9 0 1 1-5.8 0c0-1.3 1.2-2.7 2.9-4.7Z" fill="url(#dmoContA)"/>
    <path d="M9.6 10.8a8.6 8.6 0 0 1 4-3.6" stroke="#fff" stroke-opacity=".85" stroke-width="1.4"
      fill="none" stroke-linecap="round"/>`,
  /* L'umidita': il quadrante dell'igrometro con la goccia dentro. Non e' la
   * goccia degli allagamenti — quella e' l'acqua dov'e' finita, questa e'
   * l'acqua che si misura — e sta accanto al termometro, con cui divide la
   * ghiera e il vetro. */
  umidita: `<defs>
      <radialGradient id="dmoUmiG" cx=".35" cy=".3" r=".85">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e2e8f0"/>
        <stop offset="1" stop-color="#94a3b8"/></radialGradient>
      <linearGradient id="dmoUmiA" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#bae6fd"/><stop offset=".5" stop-color="#0ea5e9"/>
        <stop offset="1" stop-color="#0369a1"/></linearGradient></defs>
    ${OMBRA(16, 28.8, 8.6)}
    <circle cx="16" cy="15.4" r="11.2" fill="url(#dmoUmiG)"/>
    <circle cx="16" cy="15.4" r="9.2" fill="#f8fafc"/>
    <g stroke="#94a3b8" stroke-width="1.3" stroke-linecap="round">
      <path d="M16 7.4v1.8M23.9 15.4h-1.8M16 23.4v-1.8M8.1 15.4h1.8"/></g>
    <path d="M16 9.4c2.7 3.2 4.9 5.7 4.9 8.3a4.9 4.9 0 1 1-9.8 0c0-2.6 2.2-5.1 4.9-8.3Z" fill="url(#dmoUmiA)"/>
    <path d="M13.7 15.6a4.6 4.6 0 0 0-1.1 2.9" stroke="#fff" stroke-opacity=".75" stroke-width="1.3"
      fill="none" stroke-linecap="round"/>
    <path d="M8.6 9.2a10.2 10.2 0 0 1 4.6-3.4" stroke="#fff" stroke-opacity=".8" stroke-width="1.6"
      fill="none" stroke-linecap="round"/>`,
  /* La pioggia di adesso: la nuvola e le gocce che stanno cadendo. */
  pioggia: `<defs>
      <linearGradient id="dmoPiogN" x1="0" y1="0" x2=".3" y2="1">
        <stop offset="0" stop-color="#f8fafc"/><stop offset=".5" stop-color="#cbd5e1"/>
        <stop offset="1" stop-color="#64748b"/></linearGradient>
      <linearGradient id="dmoPiogA" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#1d4ed8"/></linearGradient></defs>
    <path d="M10.6 18.4a5.4 5.4 0 0 1-.6-10.7 7.2 7.2 0 0 1 13.6 1.6 4.6 4.6 0 0 1-.8 9.1Z" fill="url(#dmoPiogN)"/>
    <path d="M11.6 8.6a5.8 5.8 0 0 1 5.2-3.4" stroke="#fff" stroke-opacity=".85" stroke-width="1.7"
      fill="none" stroke-linecap="round"/>
    <g fill="url(#dmoPiogA)">
      <path d="M11.4 20.4c1.4 1.8 2.1 2.9 2.1 3.8a2.1 2.1 0 1 1-4.2 0c0-.9.7-2 2.1-3.8Z"/>
      <path d="M16 22.4c1.4 1.8 2.1 2.9 2.1 3.8a2.1 2.1 0 1 1-4.2 0c0-.9.7-2 2.1-3.8Z"/>
      <path d="M20.6 20.4c1.4 1.8 2.1 2.9 2.1 3.8a2.1 2.1 0 1 1-4.2 0c0-.9.7-2 2.1-3.8Z"/></g>`,
  /* La pioggia di oggi: il pluviometro. Sono due domande diverse — quanta ne
   * sta venendo giu' adesso, quanta ne e' caduta da stamattina — e due domande
   * diverse accanto non possono portare lo stesso oggetto. */
  pioggiaOggi: `<defs>
      <linearGradient id="dmoPlvV" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#e2e8f0"/>
        <stop offset="1" stop-color="#b6c2d2"/></linearGradient>
      <linearGradient id="dmoPlvA" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#1d4ed8"/></linearGradient></defs>
    ${OMBRA(16, 29, 6.6)}
    <path d="M7.2 4.6h17.6l-5.4 6.8h-6.8Z" fill="#94a3b8"/>
    <path d="M7.2 4.6h17.6l-1.3 1.6H8.5Z" fill="#e2e8f0"/>
    <rect x="12.4" y="10.4" width="7.2" height="16.6" rx="3.6" fill="url(#dmoPlvV)"/>
    <path d="M13.6 17.2h4.8v6.2a2.4 2.4 0 0 1-4.8 0Z" fill="url(#dmoPlvA)"/>
    <g stroke="#64748b" stroke-width="1.1" stroke-linecap="round">
      <path d="M17.4 13.4h1.5M17.4 16.4h1M17.4 19.4h1.5M17.4 22.4h1"/></g>
    <path d="M14 12.2v12.4" stroke="#fff" stroke-opacity=".75" stroke-width="1.3"
      stroke-linecap="round" fill="none"/>`,
  /* Il meteo: il sole dietro la nuvola. E' l'intestazione della Home nell'elenco
   * dei blocchi, l'unica riga di quell'elenco che non aveva il suo oggetto. */
  meteo: `<defs>
      <radialGradient id="dmoMeteoS" cx=".38" cy=".32" r=".8">
        <stop offset="0" stop-color="#fef3c7"/><stop offset=".55" stop-color="#fbbf24"/>
        <stop offset="1" stop-color="#d97706"/></radialGradient>
      <linearGradient id="dmoMeteoN" x1="0" y1="0" x2=".3" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e2e8f0"/>
        <stop offset="1" stop-color="#94a3b8"/></linearGradient></defs>
    <circle cx="11.6" cy="11.4" r="5.2" fill="url(#dmoMeteoS)"/>
    <g stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round">
      <path d="M11.6 2.8v2.2M11.6 17.8v2.2M2.8 11.4H5M18.2 11.4H20.4M5.4 5.2l1.6 1.6M16.2 16l1.6 1.6M5.4 17.6l1.6-1.6M16.2 6.8l1.6-1.6"/></g>
    <circle cx="9.8" cy="9.6" r="1.5" fill="#fff" fill-opacity=".6"/>
    <path d="M13.4 26.2a5.6 5.6 0 0 1-.6-11.1 7.4 7.4 0 0 1 14 1.7 4.7 4.7 0 0 1-.8 9.4Z" fill="url(#dmoMeteoN)"/>
    <path d="M14.4 16.2a6 6 0 0 1 5.4-3.5" stroke="#fff" stroke-opacity=".85" stroke-width="1.7"
      fill="none" stroke-linecap="round"/>`,
  /* Lo sport: il pallone, cuoio bianco e pentagoni neri. E' la voce della
   * pagina Sport e della sua tessera, e la squadra di calcio quando non c'e'
   * ancora il suo stemma. */
  sport: `<defs>
      <radialGradient id="dmoSportB" cx=".36" cy=".3" r=".85">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e2e8f0"/>
        <stop offset="1" stop-color="#94a3b8"/></radialGradient>
      <linearGradient id="dmoSportP" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#334155"/><stop offset="1" stop-color="#0f172a"/></linearGradient></defs>
    ${OMBRA(16, 29.2, 8.5)}
    <circle cx="16" cy="15" r="12" fill="url(#dmoSportB)"/>
    <g fill="url(#dmoSportP)">
      <path d="M16.0 10.8L20.0 13.7L18.5 18.4L13.5 18.4L12.0 13.7z"/>
      <path d="M16.0 8.7L13.5 6.9L14.5 4.0L17.5 4.0L18.5 6.9z"/>
      <path d="M22.0 13.1L22.9 10.1L26.0 10.1L26.9 13.1L24.5 14.8z"/>
      <path d="M19.7 20.1L22.8 20.1L23.7 23.0L21.2 24.8L18.8 23.0z"/>
      <path d="M12.3 20.1L13.2 23.0L10.8 24.8L8.3 23.0L9.2 20.1z"/>
      <path d="M10.0 13.1L7.5 14.8L5.1 13.1L6.0 10.1L9.1 10.1z"/></g>
    <g stroke="#64748b" stroke-width=".9" stroke-linecap="round" fill="none" opacity=".75">
      <path d="M16.0 10.8L16.0 8.4 M20.0 13.7L22.3 13.0 M18.5 18.4L19.9 20.3 M13.5 18.4L12.1 20.3 M12.0 13.7L9.7 13.0"/></g>
    <circle cx="16" cy="15" r="12" fill="none" stroke="#64748b" stroke-opacity=".5" stroke-width=".8"/>
    <path d="M8.4 8.6a10 10 0 0 1 6.2-3.4" stroke="#fff" stroke-opacity=".9" stroke-width="1.6"
      fill="none" stroke-linecap="round"/>`,
  /* La Formula 1: la bandiera a scacchi che sventola. */
  f1: `<defs>
      <linearGradient id="dmoF1A" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#cbd5e1"/><stop offset=".5" stop-color="#f8fafc"/>
        <stop offset="1" stop-color="#94a3b8"/></linearGradient>
      <linearGradient id="dmoF1L" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient></defs>
    ${OMBRA(9, 29.4, 5)}
    <rect x="6.6" y="3.2" width="2.4" height="26" rx="1.2" fill="url(#dmoF1A)"/>
    <circle cx="7.8" cy="3.4" r="1.9" fill="#e11d48"/>
    <rect x="10" y="5" width="18" height="12" rx="1" fill="#f8fafc"/>
    <g fill="#0f172a"><rect x="10.0" y="5.0" width="3.6" height="3"/><rect x="17.2" y="5.0" width="3.6" height="3"/><rect x="24.4" y="5.0" width="3.6" height="3"/><rect x="13.6" y="8.0" width="3.6" height="3"/><rect x="20.8" y="8.0" width="3.6" height="3"/><rect x="10.0" y="11.0" width="3.6" height="3"/><rect x="17.2" y="11.0" width="3.6" height="3"/><rect x="24.4" y="11.0" width="3.6" height="3"/><rect x="13.6" y="14.0" width="3.6" height="3"/><rect x="20.8" y="14.0" width="3.6" height="3"/></g>
    <rect x="10" y="5" width="18" height="12" rx="1" fill="url(#dmoF1L)"/>
    <rect x="10" y="5" width="18" height="12" rx="1" fill="none" stroke="#334155" stroke-opacity=".55" stroke-width=".8"/>`,
  /* La Salute (#227): il cuore, rosso e lucido, col battito che lo
   * attraversa. E' la voce della pagina, la sua tessera e la sua scheda. */
  salute: `<defs>
      <radialGradient id="dmoSaluteC" cx=".34" cy=".28" r=".9">
        <stop offset="0" stop-color="#fecdd3"/><stop offset=".45" stop-color="#f43f5e"/>
        <stop offset="1" stop-color="#9f1239"/></radialGradient></defs>
    ${OMBRA(16, 29, 9)}
    <path d="M16 27.2C9.4 22.4 3.6 17.6 3.6 11.4 3.6 7.6 6.5 4.8 10.1 4.8c2.5 0 4.6 1.3 5.9 3.3 1.3-2 3.4-3.3 5.9-3.3 3.6 0 6.5 2.8 6.5 6.6 0 6.2-5.8 11-12.4 15.8Z" fill="url(#dmoSaluteC)"/>
    <path d="M5.4 15.4h5.4l1.8-3.6 2.6 7.2 2.4-5.4 1.4 1.8h7.6" stroke="#fff" stroke-width="1.9"
      fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M7.4 8.6a4 4 0 0 1 3.4-2" stroke="#fff" stroke-opacity=".8" stroke-width="1.6"
      fill="none" stroke-linecap="round"/>`,
  /* L'hockey: due bastoni incrociati, col nastro sulla paletta, e il disco
   * nero davanti. E' la squadra di hockey quando non c'e' ancora il suo
   * stemma, e la voce nel Config. */
  hockey: `<defs>
      <linearGradient id="dmoHockeyB" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fde68a"/><stop offset=".55" stop-color="#d97706"/>
        <stop offset="1" stop-color="#92400e"/></linearGradient>
      <radialGradient id="dmoHockeyD" cx=".4" cy=".3" r=".8">
        <stop offset="0" stop-color="#475569"/><stop offset="1" stop-color="#020617"/></radialGradient></defs>
    ${OMBRA(16, 29.2, 11)}
    <path d="M7.2 3.4l12.6 19.2c.6.9 1.6 1.4 2.6 1.4h5.2v-2.8h-4.4c-.4 0-.7-.2-.9-.5L9.6 1.9z" fill="url(#dmoHockeyB)"/>
    <path d="M24.8 3.4L12.2 22.6c-.6.9-1.6 1.4-2.6 1.4H4.4v-2.8h4.4c.4 0 .7-.2.9-.5L22.4 1.9z" fill="url(#dmoHockeyB)"/>
    <path d="M24.4 21.2h3.2v2.8h-3.2zM4.4 21.2h3.2v2.8H4.4z" fill="#1e293b"/>
    <path d="M9.2 3.2l2.2 3.4M22.8 3.2l-2.2 3.4" stroke="#fff" stroke-opacity=".6" stroke-width="1"
      stroke-linecap="round"/>
    <ellipse cx="16" cy="26.4" rx="5.2" ry="2.2" fill="#020617"/>
    <ellipse cx="16" cy="25.4" rx="5.2" ry="2.2" fill="url(#dmoHockeyD)"/>
    <path d="M12.6 24.8a4.6 1.4 0 0 1 4.4-1" stroke="#fff" stroke-opacity=".55" stroke-width=".9"
      fill="none" stroke-linecap="round"/>`,
  /* La MotoGP: il casco da pista, con la visiera scura e la riga di gara. */
  motogp: `<defs>
      <linearGradient id="dmoMotoH" x1="0" y1="0" x2=".4" y2="1">
        <stop offset="0" stop-color="#fb7185"/><stop offset=".55" stop-color="#e11d48"/>
        <stop offset="1" stop-color="#9f1239"/></linearGradient>
      <linearGradient id="dmoMotoV" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#475569"/><stop offset="1" stop-color="#020617"/></linearGradient></defs>
    ${OMBRA(16, 29.2, 10)}
    <path d="M4.5 19.5C4.5 10.6 10.4 5 18 5c6 0 10 4.4 10 10.4v6.2c0 2.7-2 4.9-4.7 4.9H9.6c-2.8 0-5.1-2.3-5.1-5.1z"
      fill="url(#dmoMotoH)"/>
    <path d="M13.6 11.6h13.9c.4 1.1.5 2.3.5 3.6v3.6H16.4c-2.4 0-3.9-2.1-3.3-4.3z" fill="url(#dmoMotoV)"/>
    <path d="M15.2 12.8h10.6" stroke="#fff" stroke-opacity=".45" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M5.6 22.4h22.2" stroke="#f8fafc" stroke-width="2.2"/>
    <path d="M8 10.2a10.6 10.6 0 0 1 7-4" stroke="#fff" stroke-opacity=".8" stroke-width="1.6"
      fill="none" stroke-linecap="round"/>`
});
var CLASSE_DELL_OGGETTO = "dm-oggetto";
var ALTRI_NOMI = Object.freeze({
  porte: "aperture",
  animali: "animale",
  /* Le due pastiglie dei contatti (#162): le porte aperte portano la porta
   * socchiusa che era dei Varchi, le finestre la finestra aperta. */
  porteAperte: "varchi",
  finestreAperte: "finestra",
  /* La tessera «Messaggio» (#138, a Echo e telefoni): la busta della posta.
   * Era l'unica dell'elenco del Config senza disegno. */
  messaggio: "posta"
});
var nomeDelDisegno = (chiave) => {
  const nome = String(chiave || "");
  return ALTRI_NOMI[nome] || nome;
};
var RIPULISCI_IL_PREFISSO = /[^A-Za-z0-9_-]+/g;
var conSfumatureSue = /* @__PURE__ */ new Map();
function disegnoTuttoSuo(nome, disegno, dove) {
  const prefisso = `${String(dove).replace(RIPULISCI_IL_PREFISSO, "-")}-`;
  const chiave = `${nome}|${prefisso}`;
  const gia = conSfumatureSue.get(chiave);
  if (gia !== void 0) return gia;
  const fatto = disegno.replace(/\bid="([A-Za-z0-9_-]+)"/g, `id="${prefisso}$1"`).replace(/url\(#([A-Za-z0-9_-]+)\)/g, `url(#${prefisso}$1)`);
  conSfumatureSue.set(chiave, fatto);
  return fatto;
}
function oggettoWidget(chiave, ripiego = "", dove = "") {
  const nome = nomeDelDisegno(chiave);
  const disegno = OGGETTI[nome];
  if (!disegno)
    return String(ripiego || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  const suo = dove ? disegnoTuttoSuo(nome, disegno, dove) : disegno;
  return `<svg class="${CLASSE_DELL_OGGETTO}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">${conRipiegoDiColore(suo)}</svg>`;
}
function disegnoGiaNellaCasella(casella, chiave) {
  if (!casella || casella.dataset?.dmOggetto !== String(chiave ?? "")) return false;
  return Boolean(casella.firstElementChild?.classList?.contains(CLASSE_DELL_OGGETTO));
}
function conRipiegoDiColore(markup) {
  return String(markup || "").replace(
    /(fill|stroke)="url\(#([A-Za-z0-9_-]+)\)"/g,
    '$1="url(#$2) currentColor"'
  );
}
function haOggettoWidget(chiave) {
  return Object.prototype.hasOwnProperty.call(OGGETTI, nomeDelDisegno(chiave));
}
var CHIAVI_OGGETTI = Object.freeze(Object.keys(OGGETTI));
function definizioniDi(disegno) {
  const apre = disegno.indexOf("<defs>");
  if (apre < 0) return "";
  const chiude = disegno.indexOf("</defs>", apre);
  if (chiude < 0) return "";
  return disegno.slice(apre + "<defs>".length, chiude);
}
var SFUMATURA = /<(linear|radial)Gradient\b[^>]*\bid="([^"]+)"[^>]*>[\s\S]*?<\/\1Gradient>/g;
function raccogliDefinizioni() {
  const viste = /* @__PURE__ */ new Set();
  const pezzi = [];
  for (const disegno of Object.values(OGGETTI)) {
    const dentro = definizioniDi(disegno);
    if (!dentro) continue;
    for (const trovata of dentro.matchAll(SFUMATURA)) {
      const id = trovata[2];
      if (viste.has(id)) continue;
      viste.add(id);
      pezzi.push(trovata[0]);
    }
  }
  return { markup: pezzi.join(""), ids: Object.freeze([...viste]) };
}
var FOGLIO = raccogliDefinizioni();
var FOGLIO_DEFS = FOGLIO.markup;
var ID_FOGLIO_OGGETTI = "dm-oggetti-defs";
function foglioDegliOggetti() {
  return `<svg id="${ID_FOGLIO_OGGETTI}" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none"><defs>${FOGLIO_DEFS}</defs></svg>`;
}

// src/core/kiosk-undo.js
var UNDO_ATTR = "data-dm-kiosk-undo";
function leggiPromemoria(element) {
  let voci = [];
  try {
    voci = JSON.parse(element?.getAttribute?.(UNDO_ATTR) || "[]");
  } catch (_error) {
  }
  return Array.isArray(voci) ? voci : [];
}
function bloccoDiPassaggio(nome, valore) {
  return String(nome || "").trim() === "overflow" && String(valore || "").trim().toLowerCase() === "hidden";
}
function markUndo(element, prima) {
  if (!element?.setAttribute || !prima?.length) return false;
  const esistenti = leggiPromemoria(element);
  const viste = new Set(esistenti.map((voce) => voce?.nome));
  const unione = [...esistenti, ...prima.filter((voce) => voce && !viste.has(voce.nome))];
  try {
    element.setAttribute(UNDO_ATTR, JSON.stringify(unione));
  } catch (_error) {
  }
  return true;
}
function restoreDeclarations(element, prima = []) {
  if (!element?.style) return false;
  for (const { nome, valore, priorita } of prima) {
    if (!nome) continue;
    if (valore) element.style.setProperty(nome, valore, priorita || "");
    else element.style.removeProperty(nome);
  }
  element.removeAttribute?.(UNDO_ATTR);
  return true;
}

// src/sections/beta12-room-color-lock-section.js
var KEY4 = "__DASHBOARDMODERN_BETA12_FINAL_LOCK__";
var KIOSK_ATTR = "data-dm-ios-kiosk";
var KIOSK_STORE_KEY = "dm_kiosk";
var KIOSK_KEYS = ["kiosk", "dm_kiosk"];
var KIOSK_OFF_VALUES = ["0", "false", "off", "no"];
var KIOSK_Z_INDEX = "2147483000";
var NARROW_VIEWPORT = "(max-width: 870px)";
var LONG_PRESS_MS = 650;
var TRAP_PROPERTIES = Object.freeze([
  "transform",
  "filter",
  "backdrop-filter",
  "perspective",
  "contain",
  "will-change"
]);
var state4 = root[KEY4] ||= {
  listeners: false,
  gestureBound: false,
  kioskViewportBound: false
};
state4.active ||= false;
state4.override ??= null;
state4.kioskHost ||= null;
state4.kioskHostCss ||= [];
state4.kioskFrame ||= null;
state4.kioskFrameCss ||= [];
state4.ancestors ||= [];
state4.scrollLock ||= [];
state4.drawer ||= null;
state4.drawerFrame ||= null;
state4.drawerBound ||= false;
state4.retratta ||= false;
state4.ultimoMenu ||= 0;
function isIosDevice(nav = root.navigator) {
  const ua = clean(nav?.userAgent);
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return clean(nav?.platform) === "MacIntel" && Number(nav?.maxTouchPoints || 0) > 1;
}
function isTouchDevice(nav = root.navigator, view = root) {
  if (Number(nav?.maxTouchPoints || 0) > 0) return true;
  try {
    if (view && "ontouchstart" in view) return true;
  } catch (_error) {
  }
  try {
    return Boolean(view?.matchMedia?.("(pointer: coarse)")?.matches);
  } catch (_error) {
    return false;
  }
}
function booleanFromValue(value) {
  return !KIOSK_OFF_VALUES.includes(clean(value).toLowerCase());
}
function kioskValueFromLocation(locationLike) {
  if (!locationLike) return null;
  try {
    const params = new URLSearchParams(locationLike.search || "");
    for (const key of KIOSK_KEYS) {
      if (params.has(key)) return booleanFromValue(params.get(key));
    }
    const hash = clean(locationLike.hash).replace(/^#/, "");
    if (hash.includes("=")) {
      const hashParams = new URLSearchParams(hash.includes("?") ? hash.split("?").pop() : hash);
      for (const key of KIOSK_KEYS) {
        if (hashParams.has(key)) return booleanFromValue(hashParams.get(key));
      }
    }
  } catch (_error) {
  }
  return null;
}
function explicitKioskRequest(candidates = [root.parent, root]) {
  for (const candidate of candidates) {
    try {
      const value = kioskValueFromLocation(candidate?.location);
      if (value !== null) return value;
    } catch (_error) {
    }
  }
  return null;
}
function readStoredKiosk(storage = root.localStorage) {
  try {
    const raw = storage?.getItem?.(KIOSK_STORE_KEY);
    if (raw === null || raw === void 0 || clean(raw) === "") return null;
    return booleanFromValue(raw);
  } catch (_error) {
    return null;
  }
}
function writeStoredKiosk(value, storage = root.localStorage) {
  try {
    storage?.setItem?.(KIOSK_STORE_KEY, value ? "1" : "0");
    return true;
  } catch (_error) {
    return false;
  }
}
function resolveKioskMode({
  override = null,
  explicit = null,
  stored = null,
  ios = false,
  touch = false,
  hosted = false,
  standalone = false,
  narrow = false
} = {}) {
  if (override !== null && override !== void 0) return Boolean(override);
  if (explicit !== null && explicit !== void 0) return Boolean(explicit);
  if (stored !== null && stored !== void 0) return Boolean(stored);
  const dito = Boolean(touch || ios);
  if (dito && hosted && narrow) return true;
  return Boolean(standalone && (ios || dito && narrow));
}
function parentWindow() {
  try {
    const parent = root.parent;
    if (parent && parent !== root && parent.document) return parent;
  } catch (_error) {
  }
  return null;
}
function ownerWindow() {
  return parentWindow() || root;
}
function hostedContext() {
  if (root.__DASHBOARDMODERN_HOSTED__ === true) return true;
  try {
    if (root.frameElement) return true;
  } catch (_error) {
    return true;
  }
  return Boolean(parentWindow());
}
function standaloneDisplay() {
  if (root.navigator?.standalone === true) return true;
  try {
    return Boolean(root.matchMedia?.("(display-mode: standalone)")?.matches);
  } catch (_error) {
    return false;
  }
}
function narrowViewport() {
  for (const view of [ownerWindow(), root]) {
    try {
      const query = view?.matchMedia?.(NARROW_VIEWPORT);
      if (query) return Boolean(query.matches);
    } catch (_error) {
    }
  }
  return false;
}
function kioskEnabled() {
  if (root.__DASHBOARDMODERN_ANTEPRIMA__) return false;
  const explicit = explicitKioskRequest();
  if (explicit !== null && readStoredKiosk() !== explicit) writeStoredKiosk(explicit);
  return resolveKioskMode({
    override: state4.override,
    explicit,
    stored: readStoredKiosk(),
    ios: isIosDevice(),
    touch: isTouchDevice(),
    hosted: hostedContext(),
    standalone: standaloneDisplay(),
    narrow: narrowViewport()
  });
}
function hostForFrame() {
  try {
    const frame = root.frameElement;
    const tree = frame?.getRootNode?.();
    const host = tree?.host;
    return { frame: frame || null, host: host || null };
  } catch (_error) {
    return { frame: null, host: null };
  }
}
function viewportHeightValue(height) {
  return height > 300 ? `${height}px` : "100dvh";
}
function dimenticaLaMisura() {
  state4.viewport = null;
}
function updateKioskViewport(evento) {
  if (evento) dimenticaLaMisura();
  let misura = state4.viewport;
  if (!misura) {
    const target = ownerWindow();
    const viewport = target.visualViewport;
    misura = {
      height: Math.max(1, Math.round(viewport?.height || target.innerHeight || 0)),
      width: Math.max(1, Math.round(viewport?.width || target.innerWidth || 0))
    };
    state4.viewport = misura;
  }
  const { height, width } = misura;
  const stile = doc?.documentElement?.style;
  for (const [nome, valore] of [
    ["--dm-ios-kiosk-height", `${height}px`],
    ["--dm-ios-kiosk-width", `${width}px`]
  ]) {
    if (stile?.getPropertyValue?.(nome) !== valore) stile?.setProperty?.(nome, valore);
  }
  if (state4.active && state4.kioskHost?.style) {
    const value = viewportHeightValue(height);
    for (const property of ["height", "min-height", "max-height"]) {
      state4.kioskHost.style.setProperty(property, value, "important");
    }
  }
  return { height, width };
}
function ricordaEScrivi(element, dichiarazioni, { pagina = false } = {}) {
  const prima = [];
  for (const [nome, valore, priorita] of dichiarazioni) {
    const cera = element.style.getPropertyValue(nome);
    const altrui = pagina && bloccoDiPassaggio(nome, cera);
    prima.push({
      nome,
      valore: altrui ? "" : cera,
      priorita: altrui ? "" : element.style.getPropertyPriority(nome)
    });
    element.style.setProperty(nome, valore, priorita || "");
  }
  markUndo(element, prima);
  return prima;
}
function rimetti(element, prima = []) {
  restoreDeclarations(element, prima);
}
function trapsFixedPosition(property, value) {
  if (!TRAP_PROPERTIES.includes(property)) return false;
  const normalized2 = clean(value).toLowerCase();
  if (!normalized2 || ["none", "auto", "normal"].includes(normalized2)) return false;
  if (property === "contain") return /strict|content|paint|layout/.test(normalized2);
  if (property === "will-change") return /transform|filter|perspective|contain/.test(normalized2);
  return true;
}
function kioskHostStyles({ height = 0, drawerOpen = false } = {}) {
  const viewport = viewportHeightValue(height);
  return {
    position: "fixed",
    inset: "0",
    "z-index": drawerOpen ? "1" : KIOSK_Z_INDEX,
    width: "100%",
    "max-width": "100%",
    height: viewport,
    "min-height": viewport,
    "max-height": viewport,
    margin: "0",
    padding: "0",
    background: "var(--primary-background-color,#f8fafc)",
    overflow: "hidden"
  };
}
function releaseAncestors(host) {
  if (host && state4.ancestorHost === host) return;
  restoreAncestors();
  const view = ownerWindow();
  if (!host || typeof view.getComputedStyle !== "function") return;
  state4.ancestorHost = host;
  let node = host.parentNode || null;
  const touched = [];
  while (node && touched.length < 40) {
    if (node.nodeType === 11) {
      node = node.host || null;
      continue;
    }
    if (node.nodeType !== 1) break;
    let computed = null;
    try {
      computed = view.getComputedStyle(node);
    } catch (_error) {
    }
    if (computed && TRAP_PROPERTIES.some(
      (property) => trapsFixedPosition(property, computed.getPropertyValue(property))
    )) {
      touched.push({
        element: node,
        prima: ricordaEScrivi(
          node,
          TRAP_PROPERTIES.map((property) => [
            property,
            property === "will-change" ? "auto" : "none",
            "important"
          ])
        )
      });
    }
    node = node.parentNode;
  }
  state4.ancestors = touched;
}
function restoreAncestors() {
  for (const entry of state4.ancestors) {
    rimetti(entry?.element, entry?.prima);
  }
  state4.ancestors = [];
  state4.ancestorHost = null;
}
function lockOwnerDocument() {
  if (state4.scrollLock.length) return;
  const view = parentWindow();
  const target = view?.document;
  if (!target) return;
  for (const element of [target.documentElement, target.body]) {
    if (!element?.style) continue;
    state4.scrollLock.push({
      element,
      prima: ricordaEScrivi(element, [["overflow", "hidden", "important"]], { pagina: true })
    });
    element.setAttribute?.(KIOSK_ATTR, "true");
  }
}
function unlockOwnerDocument() {
  for (const entry of state4.scrollLock) {
    if (!entry?.element?.style) continue;
    rimetti(entry.element, entry.prima);
    entry.element.removeAttribute?.(KIOSK_ATTR);
  }
  state4.scrollLock = [];
}
function haDrawer() {
  const view = parentWindow();
  if (!view) return null;
  try {
    const app = view.document.querySelector("home-assistant");
    const main = app?.shadowRoot?.querySelector("home-assistant-main");
    return main?.shadowRoot?.querySelector("ha-drawer") || null;
  } catch (_error) {
    return null;
  }
}
function applyDrawerRetraction(open) {
  state4.retratta = Boolean(open);
  const host = state4.kioskHost;
  if (!host?.style) return;
  host.style.setProperty("z-index", open ? "1" : KIOSK_Z_INDEX, "important");
}
function retrazioneDopo(prima, gesto, { visto = false, aperto = false, apri = false } = {}) {
  if (gesto === "hamburger") return apri ? true : !prima;
  if (gesto === "plancia") return false;
  if (gesto === "cassetto") return visto ? aperto : Boolean(prima);
  return Boolean(prima);
}
var STESSO_GESTO_MS = 350;
function eUnGestoNuovo(ultimo, adesso, finestra = STESSO_GESTO_MS) {
  const passato = Number(adesso) - Number(ultimo);
  if (!Number.isFinite(passato) || !ultimo) return true;
  return passato < 0 || passato >= finestra;
}
function nextFrame(callback) {
  const view = parentWindow() || root;
  if (typeof view.requestAnimationFrame === "function") return view.requestAnimationFrame(callback);
  return root.setTimeout?.(callback, 100) ?? null;
}
function trackDrawer(frames = 20) {
  state4.drawer ||= haDrawer();
  if (!state4.drawer || state4.drawerFrame) return false;
  let visto = false;
  const step = () => {
    const aperto = Boolean(state4.drawer?.hasAttribute?.("open"));
    if (aperto) visto = true;
    applyDrawerRetraction(retrazioneDopo(state4.retratta, "cassetto", { visto, aperto }));
    frames -= 1;
    state4.drawerFrame = state4.active && (aperto || frames > 0) ? nextFrame(step) : null;
  };
  state4.drawerFrame = nextFrame(step);
  return true;
}
function bindDrawerToggle() {
  if (state4.drawerBound) return false;
  const view = parentWindow();
  if (!view?.addEventListener) return false;
  state4.drawerBound = true;
  view.addEventListener(
    "hass-toggle-menu",
    (event) => {
      const adesso = Date.now();
      if (!eUnGestoNuovo(state4.ultimoMenu, adesso)) return;
      state4.ultimoMenu = adesso;
      const apri = Boolean(event?.detail?.open);
      applyDrawerRetraction(retrazioneDopo(state4.retratta, "hamburger", { apri }));
      trackDrawer();
    },
    true
  );
  doc?.addEventListener?.(
    "pointerdown",
    (event) => {
      if (!state4.retratta) return;
      if (event?.target?.closest?.(".ha-menu-btn")) return;
      applyDrawerRetraction(retrazioneDopo(state4.retratta, "plancia"));
    },
    true
  );
  return true;
}
function releaseDrawer() {
  state4.drawer = null;
  state4.drawerFrame = null;
  state4.retratta = false;
}
function activateIosKiosk() {
  if (!doc) return false;
  doc.documentElement?.setAttribute?.(KIOSK_ATTR, "true");
  doc.body?.setAttribute?.(KIOSK_ATTR, "true");
  const { height } = updateKioskViewport();
  if (!state4.kioskViewportBound) {
    state4.kioskViewportBound = true;
    root.visualViewport?.addEventListener?.("resize", updateKioskViewport, { passive: true });
    root.visualViewport?.addEventListener?.("scroll", updateKioskViewport, { passive: true });
    root.addEventListener?.("resize", updateKioskViewport, { passive: true });
    root.addEventListener?.("orientationchange", updateKioskViewport, { passive: true });
  }
  const { frame, host } = hostForFrame();
  if (host && state4.kioskHost !== host) {
    rimetti(state4.kioskHost, state4.kioskHostCss);
    state4.kioskHost = host;
    state4.kioskHostCss = [];
  }
  if (frame && state4.kioskFrame !== frame) {
    rimetti(state4.kioskFrame, state4.kioskFrameCss);
    state4.kioskFrame = frame;
    state4.kioskFrameCss = [];
  }
  if (host) {
    host.dataset.dmIosKiosk = "true";
    const styles = kioskHostStyles({ height, drawerOpen: Boolean(state4.retratta) });
    const scritte = ricordaEScrivi(
      host,
      Object.entries(styles).map(([property, value]) => [property, value, "important"])
    );
    if (!state4.kioskHostCss?.length) state4.kioskHostCss = scritte;
    releaseAncestors(host);
    lockOwnerDocument();
    bindDrawerToggle();
    trackDrawer(1);
  }
  if (frame) {
    frame.dataset.dmIosKiosk = "true";
    const scritte = ricordaEScrivi(frame, [
      ["width", "100%", "important"],
      ["height", "100%", "important"],
      ["min-height", "100%", "important"]
    ]);
    if (!state4.kioskFrameCss?.length) state4.kioskFrameCss = scritte;
  }
  state4.active = true;
  return true;
}
function deactivateIosKiosk() {
  doc?.documentElement?.removeAttribute?.(KIOSK_ATTR);
  doc?.body?.removeAttribute?.(KIOSK_ATTR);
  releaseDrawer();
  unlockOwnerDocument();
  restoreAncestors();
  if (state4.kioskHost) {
    rimetti(state4.kioskHost, state4.kioskHostCss);
    delete state4.kioskHost.dataset.dmIosKiosk;
    state4.kioskHost = null;
    state4.kioskHostCss = [];
  }
  if (state4.kioskFrame) {
    rimetti(state4.kioskFrame, state4.kioskFrameCss);
    delete state4.kioskFrame.dataset.dmIosKiosk;
    state4.kioskFrame = null;
    state4.kioskFrameCss = [];
  }
  state4.active = false;
}
function releaseOwnerDocument() {
  unlockOwnerDocument();
  restoreAncestors();
  if (state4.kioskHost) {
    rimetti(state4.kioskHost, state4.kioskHostCss);
    delete state4.kioskHost.dataset?.dmIosKiosk;
    state4.kioskHost = null;
    state4.kioskHostCss = [];
  }
}
function diciAllAppIlChiosco(acceso) {
  const canale = root.gdahomeSchermo;
  const valore = acceso ? "si" : "no";
  if (!canale?.postMessage || state4.chioscoDetto === valore) return;
  state4.chioscoDetto = valore;
  try {
    canale.postMessage(`chiosco:${valore}`);
  } catch (_error) {
  }
}
var ANNUNCI_SENZA_MISURA = /* @__PURE__ */ new Set([
  "dashboardmodern:legacy-ready",
  "dashboardmodern:runtime-ready",
  "dashboardmodern:states-ready"
]);
function lasciaLaPagina() {
  state4.inUscita = true;
  releaseOwnerDocument();
}
function syncIosKiosk(evento) {
  if (evento?.type === "pageshow") state4.inUscita = false;
  if (state4.inUscita) return false;
  if (evento?.type && !ANNUNCI_SENZA_MISURA.has(evento.type)) dimenticaLaMisura();
  bindKioskGesture();
  if (kioskEnabled()) activateIosKiosk();
  else deactivateIosKiosk();
  diciAllAppIlChiosco(state4.active);
  return state4.active;
}
function kioskToast(message) {
  if (!doc?.body) return;
  let toast = doc.getElementById("dm-kiosk-toast");
  if (!toast) {
    toast = doc.createElement("div");
    toast.id = "dm-kiosk-toast";
    doc.body.append(toast);
  }
  toast.textContent = message;
  toast.dataset.visible = "true";
  root.clearTimeout?.(state4.toastTimer);
  state4.toastTimer = root.setTimeout?.(() => {
    toast.dataset.visible = "false";
  }, 2200);
}
function kioskAttivo() {
  return Boolean(state4.active);
}
function setKioskMode(value) {
  state4.override = Boolean(value);
  writeStoredKiosk(state4.override);
  syncIosKiosk();
  root.dispatchEvent?.(
    new CustomEvent("dashboardmodern:kiosk", { detail: { active: state4.active } })
  );
  return state4.active;
}
function bindKioskGesture() {
  if (state4.gestureBound) return false;
  const button = doc?.querySelector?.(".ha-menu-btn");
  if (!button) return false;
  state4.gestureBound = true;
  let timer = null;
  let fired = false;
  const cancel = () => {
    if (timer !== null) root.clearTimeout?.(timer);
    timer = null;
  };
  const start = () => {
    cancel();
    fired = false;
    timer = root.setTimeout?.(() => {
      timer = null;
      fired = true;
      root.navigator?.vibrate?.(15);
      const active = setKioskMode(!state4.active);
      kioskToast(
        active ? t("Modalità kiosk attiva", "Kiosk mode on") : t("Modalità kiosk disattivata", "Kiosk mode off")
      );
    }, LONG_PRESS_MS);
  };
  button.addEventListener("touchstart", start, { passive: true });
  for (const name of ["touchend", "touchcancel", "touchmove"]) {
    button.addEventListener(name, cancel, { passive: true });
  }
  button.addEventListener("mousedown", start);
  for (const name of ["mouseup", "mouseleave"]) button.addEventListener(name, cancel);
  button.addEventListener("contextmenu", (event) => event.preventDefault?.());
  doc?.addEventListener?.(
    "click",
    (event) => {
      if (!fired) return;
      fired = false;
      if (!button.contains?.(event.target)) return;
      event.preventDefault?.();
      event.stopPropagation?.();
    },
    true
  );
  return true;
}
if (!state4.listeners) {
  state4.listeners = true;
  for (const eventName of ["popstate", "hashchange", "pageshow", "orientationchange"]) {
    root.addEventListener?.(eventName, syncIosKiosk);
  }
  for (const eventName of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:states-ready"
  ]) {
    root.addEventListener?.(eventName, syncIosKiosk);
  }
  doc?.addEventListener?.("visibilitychange", syncIosKiosk);
  let misuraFerma = null;
  const allaNuovaMisura = () => {
    dimenticaLaMisura();
    root.clearTimeout?.(misuraFerma);
    misuraFerma = root.setTimeout?.(() => {
      dimenticaLaMisura();
      syncIosKiosk();
    }, 180);
  };
  for (const vista of new Set([root, parentWindow()].filter(Boolean)))
    vista.addEventListener?.("resize", allaNuovaMisura, { passive: true });
  root.addEventListener?.("pagehide", lasciaLaPagina);
  root.dmReleaseOwnerDocument = releaseOwnerDocument;
}
senzaCadere(
  () => installStyle(
    "dm-beta12-room-color-lock-style",
    `
  html[data-dm-ios-kiosk="true"],html[data-dm-ios-kiosk="true"] body{
    width:100%!important;min-width:0!important;height:var(--dm-ios-kiosk-height,100dvh)!important;
    min-height:var(--dm-ios-kiosk-height,100dvh)!important;max-height:none!important;margin:0!important;
    overflow-x:hidden!important;overscroll-behavior:none!important;
    /* Il fondo segue il tema della PLANCIA: --primary-background-color e' del
     * tema di Home Assistant e dentro questo documento non esiste mai, quindi
     * vinceva sempre il ripiego chiaro — anche col tema scuro attivo. E' il
     * fondo bianco sotto le card scure degli screenshot. */
    background:var(--bg-sculpted,var(--primary-background-color,#f8fafc))!important
  }
  /* La cima del corpo e' la fascia che il sistema si tiene sopra (#214).
   * «env(safe-area-inset-top)» dentro la cornice di Home Assistant risponde
   * zero, e col chiosco la cornice comincia sul bordo del vetro: la fascia
   * della Home — il menu, il nome della casa, l'ingranaggio — finiva sotto
   * l'orologio e si vedeva solo il meteo. Il numero vero lo misura
   * navigation-section dal documento in cima, e lo scrive qui accanto.
   *
   * E c'e' un terzo numero, quello dell'app gdahome: «--gdahome-alto», che
   * Flutter sa e scrive. Dentro l'app su iPhone questa regola si accende
   * (e' un iPhone, la plancia e' a tutto vetro) e, piu' pesante della sua
   * «html body», la batteva con uno zero: env() li' risponde zero e la
   * misura dal documento in cima pure, perche' il documento in cima e' lei.
   * La testata — il menu, il nome della pagina, l'ora — finiva sotto
   * l'orologio e la batteria del telefono. Il piu' grande dei tre. */
  html[data-dm-ios-kiosk="true"] body{
    box-sizing:border-box!important;padding-top:max(env(safe-area-inset-top,0px),var(--dm-cima-di-sistema,0px),var(--gdahome-alto,0px))!important;
    padding-left:max(env(safe-area-inset-left),var(--dm-gutter,14px))!important;
    padding-right:max(env(safe-area-inset-right),var(--dm-gutter,14px))!important;
    -webkit-overflow-scrolling:touch!important
  }
  html[data-dm-ios-kiosk="true"] #bottomNav{padding-bottom:max(env(safe-area-inset-bottom),0px)!important}
  #dm-kiosk-toast{position:fixed;left:50%;bottom:calc(24px + max(env(safe-area-inset-bottom),0px));
    transform:translate(-50%,12px);z-index:2147483001;padding:10px 18px;border-radius:999px;
    background:rgba(15,23,42,.92);color:#f8fafc;font-size:13px;font-weight:800;letter-spacing:.02em;
    pointer-events:none;opacity:0;transition:opacity .2s ease,transform .2s ease}
  #dm-kiosk-toast[data-visible="true"]{opacity:1;transform:translate(-50%,0)}
`
  ),
  "installStyle"
);
senzaCadere(syncIosKiosk);

// src/core/alberatura-del-config.js
var pulito3 = (valore) => String(valore ?? "").trim();
var FAMIGLIE = Object.freeze([
  /* Quello che si collega alla casa: viene prima di scegliere cosa mostrare. */
  Object.freeze({
    chiave: "integrazioni",
    glifo: "🔗",
    it: "Integrazioni",
    en: "Integrations"
  }),
  /* Tutto ciò che riguarda la plancia, non la casa. */
  Object.freeze({
    chiave: "plancia",
    glifo: "⚙️",
    it: "Plancia",
    en: "Dashboard"
  }),
  /* Tutto ciò che misura o muove kWh. */
  Object.freeze({
    chiave: "energia",
    glifo: "⚡",
    it: "Energia",
    en: "Energy"
  }),
  /* L'aria che si respira e l'acqua che scorre. */
  Object.freeze({
    chiave: "clima",
    glifo: "🌡️",
    it: "Clima e acqua",
    en: "Climate and water"
  }),
  /* Le stanze e quello che ci sta dentro. */
  Object.freeze({
    chiave: "casa",
    glifo: "🛋️",
    it: "Casa",
    en: "House"
  }),
  /* Chi entra, chi esce, cosa sorveglia. */
  Object.freeze({
    chiave: "sicurezza",
    glifo: "🛡️",
    it: "Sicurezza",
    en: "Security"
  }),
  /* Quello che la casa ti viene a dire. */
  Object.freeze({
    chiave: "avvisi",
    glifo: "🔔",
    it: "Avvisi",
    en: "Alerts"
  }),
  /* Gli Echo di casa: le notifiche dette ad alta voce e gli avvisi scritti a
   * mano. Una sezione sua, non una scheda fra gli Avvisi. «Alexa» e' un nome
   * proprio, uguale in tutte le lingue: sta in `nome` e non si traduce. */
  Object.freeze({
    chiave: "alexa",
    glifo: "🔊",
    nome: "Alexa"
  }),
  /* Il homelab: l'unica famiglia che non parla della casa. */
  Object.freeze({
    chiave: "macchine",
    glifo: "🖥️",
    it: "Macchine e rete",
    en: "Machines and network"
  })
]);
var FAMIGLIA_IGNOTA = "casa";
var SCHEDE = Object.freeze({
  /* ── 🔗 Integrazioni ────────────────────────────────────────────────── */
  integrazioni: { famiglia: "integrazioni", posizione: 10 },
  // Cosa si collega, per famiglia
  /* ── ⚙️ Plancia ─────────────────────────────────────────────────────── */
  visib: { famiglia: "plancia", posizione: 10 },
  // Impostazioni, lingua, Assist
  sez0: { famiglia: "plancia", posizione: 20 },
  // Home: i blocchi e il loro ordine
  todo: { famiglia: "plancia", posizione: 30 },
  // 🧩 Widget della Home
  /* Le Azioni rapide stanno con la Home, non con la casa.
   *
   * Stavano sotto 🛋️ Casa, insieme alle stanze, alle luci e alle tapparelle —
   * che sono le COSE di casa. Ma le azioni rapide non sono una cosa di casa:
   * sono una fila di tasti sulla Home, come i blocchi di `sez0` e come le
   * tessere di `todo`. Chi va a cercare «cosa compare sulla Home» apre Widget,
   * ci trova le tessere e non le azioni, e conclude che le azioni non si
   * possono piu' configurare — e' successo, e a chi la plancia l'ha scritta.
   *
   * Tre schede rispondono alla stessa domanda: cosa c'e' sulla Home e in che
   * ordine. Adesso stanno nella stessa famiglia, una dopo l'altra. */
  sez8: { famiglia: "plancia", posizione: 35 },
  // ⚡ Azioni rapide della Home
  /* Le automazioni (Premium): subito dopo le Azioni, perche' e' la stessa
   * domanda — cosa fa la casa — detta senza dito: le Azioni si premono, le
   * automazioni partono da sole. */
  automazioni: { famiglia: "plancia", posizione: 36 },
  // ⏰ Automazioni
  /* La plancia a muro: come diventa questa plancia su un tablet fisso. E'
   * una scelta della plancia, non una cosa di casa, e sta con le altre. */
  muro: { famiglia: "plancia", posizione: 37 },
  // 📟 A muro
  /* Il Colpo d'occhio: l'altra forma che questa plancia puo' prendere, una
   * pagina sola coi popup. Sta accanto ad «A muro». */
  occhio: { famiglia: "plancia", posizione: 38 },
  // 👁️ Colpo d'occhio
  entita: { famiglia: "plancia", posizione: 40 },
  // ⭐ Le tue entità
  mie: { famiglia: "plancia", posizione: 50 },
  // ⭐ Le tue sezioni
  backup: { famiglia: "plancia", posizione: 60 },
  // 💾 Backup e ripristino
  runtime: { famiglia: "plancia", posizione: 70 },
  // 🩺 Diagnostica
  /* ── ⚡ Energia ─────────────────────────────────────────────────────── */
  sez1: { famiglia: "energia", posizione: 10 },
  // Contatori, fasce, tariffe
  sez2: { famiglia: "energia", posizione: 20 },
  // Auto elettrica, colonnina, evcc
  gdanav: { famiglia: "energia", posizione: 25 },
  // I viaggi pianificati di gdanav
  ups: { famiglia: "energia", posizione: 30 },
  // UPS (#390)
  /* Le batterie di accumulo (#117): i pacchi e i loro BMS. Stanno con
   * l'Energia e non con le Batterie di Casa — quelle sono le pile dei
   * sensori — perché la loro linguetta è dentro la pagina Energia. */
  accumulo: { famiglia: "energia", posizione: 15 },
  /* ── 🌡️ Clima e acqua ──────────────────────────────────────────────── */
  sez9: { famiglia: "clima", posizione: 10 },
  // Clima: termostati, VMC
  sez7: { famiglia: "clima", posizione: 20 },
  // Temperature delle stanze
  /* Il meteo (#206): subito dopo le temperature delle stanze, come nella
   * barra — la stessa domanda, guardata fuori. */
  meteo: { famiglia: "clima", posizione: 22 },
  /* La scheda che il guscio chiama «Solare» ma che il suo modulo rinomina
   * «Gestione termica»: pompa solare, boiler, scaldabagno, caldaia, pressione
   * dell'acqua, valvola di sicurezza. Era finita sotto Energia al primo giro,
   * perche' la parola «solare» fa pensare ai pannelli sul tetto — ma li' non
   * ci sono kWh: c'e' l'acqua calda, che sta con l'aria che si respira. */
  sez3: { famiglia: "clima", posizione: 25 },
  // Gestione termica: solare, scaldabagno, caldaia
  pool: { famiglia: "clima", posizione: 30 },
  // Piscina
  irr: { famiglia: "clima", posizione: 40 },
  // Irrigazione
  /* L'acqua e il gas (#115, #135, #137): sta con l'acqua di casa, accanto
   * all'irrigazione. Non con l'Energia: li' «Contatori» sono quelli della
   * corrente, e il gas si confronta coi kilowattora ma si paga a metri cubi. */
  contatori: { famiglia: "clima", posizione: 45 },
  /* Le piante (#159): accanto all'irrigazione, perché è la stessa domanda —
   * quando dare l'acqua — per chi un impianto non ce l'ha. */
  piante: { famiglia: "clima", posizione: 42 },
  /* L'acquario (#127) non ha piu' una scheda: sta negli Animali. */
  /* ── 🛋️ Casa ───────────────────────────────────────────────────────── */
  stanze: { famiglia: "casa", posizione: 10 },
  luci: { famiglia: "casa", posizione: 20 },
  /* Le luci di Natale: accanto alle luci, perche' lo sono
   * (`luci-di-natale-editor-section.js`). */
  feste: { famiglia: "casa", posizione: 22 },
  tapp: { famiglia: "casa", posizione: 30 },
  // Finestre e tapparelle
  appliances: { famiglia: "casa", posizione: 40 },
  // Elettrodomestici
  media: { famiglia: "casa", posizione: 50 },
  // Musica
  media_radio: { famiglia: "casa", posizione: 51 },
  // Radio
  /* Lo sport: tempo libero, come la musica, subito dopo. */
  sport: { famiglia: "casa", posizione: 52 },
  robot: { famiglia: "casa", posizione: 60 },
  /* Le stampanti (#469): stanno accanto al robot, che e' l'altra macchina di
   * casa che si guarda per sapere se ha finito. */
  stampanti: { famiglia: "casa", posizione: 65 },
  animali: { famiglia: "casa", posizione: 70 },
  people: { famiglia: "casa", posizione: 80 },
  // Persone
  /* Le batterie (#398) stanno con la casa e non con gli avvisi: sono la
   * manutenzione delle cose che ci sono dentro — la serratura, il sensore, il
   * telecomando — non una notizia che arriva. */
  batterie: { famiglia: "casa", posizione: 100 },
  /* ── 🛡️ Sicurezza ──────────────────────────────────────────────────── */
  sez4: { famiglia: "sicurezza", posizione: 10 },
  // Telecamere, sensori, centrali
  varchi: { famiglia: "sicurezza", posizione: 20 },
  // Contatti di porte e finestre
  presenza: { famiglia: "sicurezza", posizione: 25 },
  // Movimento e presenza
  doors: { famiglia: "sicurezza", posizione: 30 },
  // Apri porte/cancelli
  /* Il citofono e la posta (#449) stanno subito dopo: è la stessa porta vista
   * da fuori — chi suona, e cosa è stato lasciato. */
  citofono: { famiglia: "sicurezza", posizione: 35 },
  /* ── 🔔 Avvisi ─────────────────────────────────────────────────────── */
  avvisi: { famiglia: "avvisi", posizione: 10 },
  // Notifiche della plancia
  allerte: { famiglia: "avvisi", posizione: 20 },
  // Meteo e protezione civile
  agenda: { famiglia: "avvisi", posizione: 30 },
  rifiuti: { famiglia: "avvisi", posizione: 40 },
  /* ── 🔊 Alexa ──────────────────────────────────────────────────────── */
  alexa: { famiglia: "alexa", posizione: 10 },
  // Notifiche dette dagli Echo
  alexa_avvisi: { famiglia: "alexa", posizione: 20 },
  // Avvisi personalizzati
  alexa_musica: { famiglia: "alexa", posizione: 30 },
  // Musica sugli Echo
  /* ── 🖥️ Macchine e rete ────────────────────────────────────────────── */
  sez6: { famiglia: "macchine", posizione: 10 },
  // Server, container, rete
  /* Chi in questa casa non risponde piu'. Sta con le macchine e la rete
   * perche' e' li' che si va a vedere quando qualcosa non si raggiunge, e
   * perche' la ragione vera e' quasi sempre una di quelle: un ripetitore
   * spento, un wifi che non arriva in fondo al giardino. */
  scollegati: { famiglia: "macchine", posizione: 20 }
});
var VISTE = Object.freeze({
  sez4: Object.freeze({
    principale: Object.freeze({ it: "Centrale antifurto", en: "Alarm panel" }),
    altre: Object.freeze([
      Object.freeze({
        chiave: "telecamere",
        posizione: 15,
        glifo: "📹",
        it: "Telecamere",
        en: "Cameras",
        pezzi: Object.freeze({
          sono: "#dm-rilevamenti,#dm-cam-privata,#dm-cam-spenta",
          contengono: "#ed-cam-ent"
        })
      })
    ])
  }),
  sez6: Object.freeze({
    principale: null,
    altre: Object.freeze([
      Object.freeze({
        chiave: "macchine",
        posizione: 12,
        glifo: "🗄️",
        it: "Macchine e container",
        en: "Machines and containers",
        pezzi: Object.freeze({ sono: "#dm-macchine-ed", contengono: "" })
      }),
      Object.freeze({
        chiave: "internet",
        posizione: 14,
        glifo: "🌐",
        it: "Se cade internet",
        en: "If internet drops",
        pezzi: Object.freeze({ sono: "#dm-internet-caduto", contengono: "" })
      })
    ])
  })
});
var PEZZI_DI_TUTTE_LE_VOCI = ".dm-alberatura-titolo,.dm-save-footer,.dm-cn-testa";
function visteDellaScheda(id) {
  return VISTE[pulito3(id)]?.altre || [];
}
function vistaDellaScheda(id, chiave) {
  return visteDellaScheda(id).find((vista) => vista.chiave === pulito3(chiave)) || null;
}
function chiaveDellaVoce(id, vista = "") {
  const scheda = pulito3(id);
  const chiave = pulito3(vista);
  return chiave ? `${scheda}:${chiave}` : scheda;
}
function schedaDellaVoce(chiave) {
  const [scheda, vista = ""] = pulito3(chiave).split(":");
  return { scheda, vista };
}
function vistaDelPezzo(id, pezzo) {
  const prova = (modo, selettore) => {
    if (!selettore) return false;
    try {
      return pezzo?.[modo]?.(selettore) === true;
    } catch (_errore) {
      return false;
    }
  };
  if (prova("e", PEZZI_DI_TUTTE_LE_VOCI)) return "tutte";
  for (const vista of visteDellaScheda(id))
    if (prova("e", vista.pezzi.sono) || prova("contiene", vista.pezzi.contengono))
      return vista.chiave;
  return "";
}
function postoDellaVoce(chiave) {
  const { scheda, vista } = schedaDellaVoce(chiave);
  const base = SCHEDE[scheda];
  if (!vista) return base;
  const voce = vistaDellaScheda(scheda, vista);
  return base && voce ? { famiglia: base.famiglia, posizione: voce.posizione } : void 0;
}
function famigliaDellaScheda(id) {
  return postoDellaVoce(id)?.famiglia || FAMIGLIA_IGNOTA;
}
function nomeDellaFamigliaCon(voce, t2) {
  return voce?.nome || t2(voce?.it, voce?.en);
}
var PESO_IGNOTO = 1e5;
function pesoDellaScheda(id, arrivo = 0) {
  const voce = postoDellaVoce(id);
  if (!voce) return PESO_IGNOTO + arrivo;
  const famigliaIndice = FAMIGLIE.findIndex((riga2) => riga2.chiave === voce.famiglia);
  return (famigliaIndice < 0 ? FAMIGLIE.length : famigliaIndice) * 1e3 + voce.posizione;
}
function inOrdine(schede = []) {
  const arrivo = /* @__PURE__ */ new Map();
  const ids = [];
  for (const voce of schede) {
    const id = pulito3(voce);
    if (!id || arrivo.has(id)) continue;
    arrivo.set(id, arrivo.size);
    ids.push(id);
  }
  return ids.slice().sort((a, b) => pesoDellaScheda(a, arrivo.get(a)) - pesoDellaScheda(b, arrivo.get(b)));
}
function famiglieConSchede(schede = []) {
  const ordinate = inOrdine(schede);
  const perFamiglia = /* @__PURE__ */ new Map();
  for (const id of ordinate) {
    const chiave = famigliaDellaScheda(id);
    if (!perFamiglia.has(chiave)) perFamiglia.set(chiave, []);
    perFamiglia.get(chiave).push(id);
  }
  return FAMIGLIE.filter((voce) => perFamiglia.has(voce.chiave)).map((voce) => ({
    ...voce,
    schede: perFamiglia.get(voce.chiave)
  }));
}
function primaScheda(schede) {
  const gruppi = famiglieConSchede(schede);
  const gruppo = gruppi.find((uno) => uno.chiave !== "integrazioni") || gruppi[0];
  return gruppo?.schede?.[0] || "";
}

// src/core/scala-clima.js
var SCALA_DI_FAMIGLIA = Object.freeze({
  freddo: Object.freeze([16, 30]),
  caldo: Object.freeze([10, 28])
});
var SCALA_LARGA = Object.freeze([5, 35]);
var CORSA_MINIMA = 1;
var numero = (valore) => {
  if (valore === null || valore === void 0 || valore === "") return null;
  const dato = Number(valore);
  return Number.isFinite(dato) ? dato : null;
};
function scalaDichiarata(attributi) {
  const min = numero(attributi?.min_temp);
  const max = numero(attributi?.max_temp);
  if (min === null || max === null) return null;
  if (max - min < CORSA_MINIMA) return null;
  return Object.freeze([min, max]);
}
function scalaDellUnita(attributi, ripiego = SCALA_LARGA) {
  const dichiarata = scalaDichiarata(attributi);
  if (dichiarata) return dichiarata;
  const sicuro = Array.isArray(ripiego) && ripiego.length === 2 ? ripiego : SCALA_LARGA;
  return Object.freeze([Number(sicuro[0]), Number(sicuro[1])]);
}
function scalaDellaZona(attributi, zona) {
  return scalaDellUnita(attributi, SCALA_DI_FAMIGLIA[zona] || SCALA_DI_FAMIGLIA.freddo);
}
var PASSO_DEL_CLIMA = 0.5;
var PASSO_FAHRENHEIT = 1;
function passoDelClima(attributi, unita2 = "") {
  const dichiarato = numero(attributi?.target_temp_step);
  if (dichiarato !== null && dichiarato > 0) return dichiarato;
  return /F$/i.test(String(unita2 || "").trim()) ? PASSO_FAHRENHEIT : PASSO_DEL_CLIMA;
}
function quotaNellaScala(grado, scala) {
  const [low, high] = scala || SCALA_LARGA;
  const dato = numero(grado);
  if (dato === null) return null;
  const corsa = high - low;
  if (!corsa) return 0;
  return Math.min(1, Math.max(0, (dato - low) / corsa));
}
function gradoNellaScala(frazione, scala, passo = 1) {
  const [low, high] = scala || SCALA_LARGA;
  const dentro = Math.min(1, Math.max(0, Number(frazione) || 0));
  const grezzo = low + dentro * (high - low);
  const salto = passo > 0 ? passo : 1;
  const scattato = low + Math.round((grezzo - low) / salto) * salto;
  const fermato = Math.min(high, Math.max(low, scattato));
  return Math.round(fermato * 1e3) / 1e3;
}

// src/core/piu-di-uno.js
var pulito4 = (valore) => String(valore ?? "").trim();
function caselleDi(overrides, refs) {
  const dato = overrides && typeof overrides === "object" ? overrides : {};
  const fuori = {};
  for (const ref of refs || []) {
    const entita = pulito4(dato[ref]);
    if (entita) fuori[ref] = entita;
  }
  return fuori;
}
function normalizzaVoce(stored, indice, refs, primo, suoi = []) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const fuori = {
    id: pulito4(dato.id) || (indice === 0 ? primo : `${primo}-${indice + 1}`),
    nome: pulito4(dato.nome || dato.name),
    caselle: caselleDi(dato.caselle, refs)
  };
  for (const campo of suoi || []) {
    if (dato[campo] !== void 0) fuori[campo] = dato[campo];
  }
  return fuori;
}
function elencoConCorrente(stored, overrides, scelta, refs, primo, suoi = []) {
  const attuali = caselleDi(overrides, refs);
  const righe = Array.isArray(stored) ? stored : [];
  if (!righe.length) {
    if (!Object.keys(attuali).length) return [];
    return [{ id: primo, nome: "", caselle: attuali, corrente: true }];
  }
  const lista = righe.map((riga2, indice) => normalizzaVoce(riga2, indice, refs, primo, suoi));
  const quale = lista.some((riga2) => riga2.id === pulito4(scelta)) ? pulito4(scelta) : lista[0].id;
  return lista.map((riga2) => ({
    ...riga2,
    caselle: riga2.id === quale && Object.keys(attuali).length ? attuali : riga2.caselle,
    corrente: riga2.id === quale
  }));
}
function overridesPerScelto(overrides, scelto, refs) {
  const dato = overrides && typeof overrides === "object" ? overrides : {};
  const fuori = { ...dato };
  const caselle = caselleDi(scelto?.caselle, refs);
  for (const ref of refs || []) {
    if (caselle[ref]) fuori[ref] = caselle[ref];
    else delete fuori[ref];
  }
  return fuori;
}
function nomeProgressivo(voce, indice = 0, base = "") {
  const suo = pulito4(voce?.nome);
  if (suo) return suo;
  return indice === 0 ? base : `${base} ${indice + 1}`;
}

// src/core/impianti-termici.js
var CHIAVE_IMPIANTI = "cd_impianti_termici";
var TIPI_TERMICI = Object.freeze(["solare", "scaldabagno", "caldaia", "stufa"]);
var ETICHETTE_TERMICHE = Object.freeze({
  solare: ["Solare termico", "Solar thermal"],
  scaldabagno: ["Scaldabagno", "Water heater"],
  caldaia: ["Caldaia", "Boiler"],
  stufa: ["Stufa a pellet", "Pellet stove"]
});
var TITOLI_TERMICI = Object.freeze({
  sezione: ["Gestione termica", "Thermal management"],
  solare: ["Impianto solare termico", "Solar thermal plant"],
  scaldabagno: ["Scaldabagno elettrico", "Electric water heater"],
  caldaia: ["Caldaia", "Boiler"],
  stufa: ["Stufa a pellet", "Pellet stove"]
});
var BRICIOLE_TERMICHE = Object.freeze({
  sezione: ["Solare · Scaldabagno · Caldaia · Stufa", "Solar · Water heater · Boiler · Stove"],
  solare: [
    "Circuito primario · Boiler · Ricircolo sanitario",
    "Primary loop · Tank · Recirculation"
  ],
  scaldabagno: ["Acqua calda · Resistenza · Consumo", "Hot water · Element · Consumption"],
  caldaia: ["Mandata · Ritorno · Pressione", "Flow · Return · Pressure"],
  stufa: ["Fiamma · Potenza · Pellet", "Flame · Power · Pellet"]
});
var NOME_SEZIONE = TITOLI_TERMICI.sezione;
var BRICIOLA_SEZIONE = BRICIOLE_TERMICHE.sezione;
var clean11 = (value) => String(value ?? "").trim();
var vero = (valore) => valore === true || valore === "true" || valore === 1 || valore === "1";
function normalizzaScelta(stored) {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return null;
  const scelta = {};
  let almenoUna = false;
  for (const tipo of TIPI_TERMICI) {
    const acceso = vero(stored[tipo]);
    scelta[tipo] = acceso;
    if (acceso) almenoUna = true;
  }
  return { ...scelta, vuota: !almenoUna };
}
function impiantiScelti(stored, indizi = {}) {
  const scelta = normalizzaScelta(stored);
  if (scelta) return TIPI_TERMICI.filter((tipo) => scelta[tipo]);
  const dedotti = TIPI_TERMICI.filter((tipo) => Boolean(indizi[tipo]));
  return dedotti.length ? dedotti : ["solare"];
}
function tabAttiva(scelti, richiesta) {
  const elenco = Array.isArray(scelti) ? scelti.filter(Boolean) : [];
  if (!elenco.length) return "";
  const voluta = clean11(richiesta);
  return elenco.includes(voluta) ? voluta : elenco[0];
}
function servonoLinguette(scelti) {
  return Array.isArray(scelti) && scelti.length > 1;
}
var CHIAVE_CALDAIA = "cd_caldaia";
var GRUPPO_PELLET = "pellet";
var CASELLE_CALDAIA = Object.freeze([
  { campo: "stato", tipo: "acceso" },
  { campo: "fiamma", tipo: "acceso" },
  /* L'interruttore che la accende e la spegne (#274).
   *
   * «Non permette accensione/spegnimento della caldaia»: la pagina leggeva e
   * basta. Lo stato dice se la macchina lavora, ma non la comanda — sono due
   * entita' diverse, e chi ha un `switch` sulla caldaia lo vuole sotto le dita
   * dove la guarda invece che in un'altra pagina. */
  { campo: "interruttore", tipo: "acceso" },
  /* Le elettrovalvole di riciclo (#274).
   *
   * «Non mostra le elettrovalvole di riciclo»: sono quelle che smistano
   * l'acqua fra il riscaldamento e il sanitario, e da come stanno si capisce
   * dove sta andando il calore — che e' meta' di quello che si viene a
   * guardare su questa pagina. Due, perche' due sono in un impianto normale. */
  { campo: "valvola", tipo: "acceso" },
  { campo: "valvola2", tipo: "acceso" },
  { campo: "mandata", tipo: "gradi" },
  { campo: "ritorno", tipo: "gradi" },
  { campo: "acquaCalda", tipo: "gradi" },
  { campo: "pressione", tipo: "bar" },
  { campo: "modulazione", tipo: "percento" },
  /* Quello che una caldaia a pellet o a legna ha in piu' (#346).
   *
   * «Nella sezione caldaia vorrei inserire: temperatura caldaia, temperatura
   * alta e bassa del boiler, temperatura fumi, comando ventilatore fumi,
   * ossigeno residuo, livello riempimento pellet, temperatura mandata
   * calcolata» — da chi ha una Froling PE15 letta con «Froling Connect».
   *
   * Non e' un'altra macchina: e' la stessa caldaia, che invece del gas brucia
   * pellet, e quindi ha una combustione da guardare — i fumi, l'ossigeno che
   * avanza, il ventilatore che tira — e un serbatoio che si svuota. Le
   * caselle stanno in coda a quelle di prima, nell'ordine in cui le ha
   * chieste: chi ha una caldaia a gas non se le trova in mezzo alle sue, e
   * chi ne ha una a pellet non perde niente di quello che aveva gia'.
   *
   * Ognuna e' facoltativa come tutte le altre: quello che non e' mappato non
   * si disegna. Il ventilatore dei fumi e' l'unico che non sa cos'e' finche'
   * non lo si legge — su una Froling e' una percentuale di comando, ma c'e'
   * chi ce l'ha come interruttore — e a dirlo e' la lettura, non chi
   * configura. */
  { campo: "temperaturaCaldaia", tipo: "gradi", gruppo: GRUPPO_PELLET },
  { campo: "boilerAlto", tipo: "gradi", gruppo: GRUPPO_PELLET },
  { campo: "boilerBasso", tipo: "gradi", gruppo: GRUPPO_PELLET },
  { campo: "fumi", tipo: "gradi", gruppo: GRUPPO_PELLET },
  { campo: "ventilatoreFumi", tipo: "percento", gruppo: GRUPPO_PELLET },
  { campo: "ossigeno", tipo: "percento", gruppo: GRUPPO_PELLET },
  { campo: "pellet", tipo: "percento", gruppo: GRUPPO_PELLET },
  /* Il secondo serbatoio (#182).
   *
   * «Potresti aggiungere ancora una lettura pellet in %? Ce n'e' una ma la
   * utilizzo gia'. Attualmente ho messo la seconda lettura pellet nella
   * cartella ossigeno.» La casella dell'ossigeno faceva da serbatoio, e la
   * scena la scriveva come ossigeno: un numero giusto sotto il nome sbagliato.
   *
   * Sta subito dopo il primo perche' e' la stessa domanda — quanto pellet
   * resta — fatta a un altro serbatoio: stessa lettura in percentuale o in
   * chili, stessa soglia sotto cui si ordina. La chiave del primo resta
   * `pellet`: chi ne ha uno solo non ha niente da migrare. */
  { campo: "pellet2", tipo: "percento", gruppo: GRUPPO_PELLET },
  { campo: "mandataCalcolata", tipo: "gradi", gruppo: GRUPPO_PELLET }
]);
var PAROLE_ACCESE = [
  "on|true|1|heat|heating|burning|flame|dhw|attiva|attivo",
  /* Froling, in inglese. */
  "ignition|preheating|preparation|fire (?:maintenance|preservation)|burn ?out",
  /* Froling, in tedesco. */
  "heizen|anheizen|z(?:u|ue|ü)ndung|vorw(?:a|ae|ä)rmen|vorbereitung",
  "feuererhaltung|ausbrand",
  /* Froling, in italiano. */
  "riscaldamento|accensione|preriscaldamento|preparazione|mantenimento(?: fuoco)?",
  "fine combustione|combustione finale"
];
var PAROLE_SPENTE = [
  "off|false|0|idle|stand ?by|none|ferma|fermo",
  /* Froling: caldaia spenta, fuoco spento. */
  "boiler off|fire off|kessel aus|feuer aus|aus",
  "caldaia spenta|fuoco spento|spenta|spento|riposo|a riposo"
];
var ACCESI = new RegExp(`^(?:${PAROLE_ACCESE.join("|")})$`, "i");
var SPENTI = new RegExp(`^(?:${PAROLE_SPENTE.join("|")})$`, "i");
function accesoCaldaia(state5) {
  const valore = clean11(state5).replace(/[\s_-]+/g, " ");
  if (ACCESI.test(valore)) return true;
  if (SPENTI.test(valore)) return false;
  return null;
}
var numero2 = (valore) => {
  if (valore === null || valore === void 0 || valore === "") return null;
  const dato = Number(valore);
  return Number.isFinite(dato) ? dato : null;
};
var unitaDi = (stato) => clean11(stato?.attributes?.unit_of_measurement).toLowerCase();
var DOMINI_INTERRUTTORE = /* @__PURE__ */ new Set(["switch", "binary_sensor", "input_boolean", "light"]);
function letturaVentilatore(entity, stato) {
  const id = clean11(entity);
  if (!id) return null;
  const dominio2 = id.split(".")[0];
  const unita2 = unitaDi(stato);
  const valore = clean11(stato?.state);
  if (dominio2 === "fan") {
    const percento = numero2(stato?.attributes?.percentage);
    return { entity: id, acceso: accesoCaldaia(valore), percento };
  }
  const dato = DOMINI_INTERRUTTORE.has(dominio2) ? null : numero2(valore);
  if (dato === null) return { entity: id, acceso: accesoCaldaia(valore), percento: null };
  return { entity: id, acceso: dato > 0, percento: unita2 === "%" || !unita2 ? dato : null };
}
function letturaPellet(stato) {
  const valore = numero2(stato?.state);
  if (unitaDi(stato) === "kg") return { pellet: null, pelletChili: valore };
  return { pellet: valore, pelletChili: null };
}
var PELLET_SCARSO = 15;
function pelletScarso(percento) {
  const quota = numero2(percento);
  return quota === null ? null : quota <= PELLET_SCARSO;
}
var USCITE_CALDAIA = Object.freeze(["radiatori", "boiler"]);
function normalizzaCaldaia(stored) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const fuori = { name: clean11(dato.name) };
  for (const { campo } of CASELLE_CALDAIA) fuori[campo] = clean11(dato[campo]);
  const uscita = clean11(dato.uscita).toLowerCase();
  fuori.uscita = USCITE_CALDAIA.includes(uscita) ? uscita : USCITE_CALDAIA[0];
  return fuori;
}
function normalizzaCaldaie(stored) {
  const righe = Array.isArray(stored) ? stored : stored && typeof stored === "object" ? [stored] : [];
  return righe.map((riga2, indice) => ({
    ...normalizzaCaldaia(riga2),
    id: clean11(riga2?.id) || `caldaia-${indice + 1}`
  })).filter((riga2) => CASELLE_CALDAIA.some(({ campo }) => riga2[campo]));
}
function entitaDelleCaldaie(stored) {
  return normalizzaCaldaie(stored).flatMap((riga2) => entitaDellaCaldaia(riga2));
}
function lettureCaldaie(stored, states = {}, resolve = (value) => value) {
  return normalizzaCaldaie(stored).map((riga2) => ({
    ...letturaCaldaia(riga2, states, resolve),
    id: riga2.id
  }));
}
function entitaDellaCaldaia(config) {
  const dato = normalizzaCaldaia(config);
  return CASELLE_CALDAIA.map(({ campo }) => dato[campo]).filter(Boolean);
}
function letturaCaldaia(config, states = {}, resolve = (value) => value) {
  const dato = normalizzaCaldaia(config);
  const leggi = (riferimento) => {
    const chiave = clean11(riferimento);
    if (!chiave) return null;
    let entity = chiave;
    try {
      entity = clean11(resolve(chiave)) || chiave;
    } catch (_error) {
      entity = chiave;
    }
    return states?.[entity] || states?.[chiave] || null;
  };
  const mandata = numero2(leggi(dato.mandata)?.state);
  const ritorno = numero2(leggi(dato.ritorno)?.state);
  const secondoSerbatoio = letturaPellet(leggi(dato.pellet2));
  const statoEntita = leggi(dato.stato);
  const fiammaEntita = leggi(dato.fiamma);
  const fiamma = accesoCaldaia(fiammaEntita?.state);
  const acceso = accesoCaldaia(statoEntita?.state);
  const interruttore = accesoCaldaia(leggi(dato.interruttore)?.state);
  return {
    name: dato.name,
    uscita: dato.uscita,
    /* L'interruttore, per comandarla: l'entita' e il suo stato viaggiano
     * insieme perche' chi disegna il tasto deve sapere tutte e due — quale
     * chiamare e come dipingerlo. */
    interruttore: dato.interruttore,
    interruttoreAcceso: interruttore,
    /* Le elettrovalvole, con dentro solo quelle mappate: una valvola che non
     * c'e' non e' una valvola chiusa. */
    valvole: [
      { entity: dato.valvola, acceso: accesoCaldaia(leggi(dato.valvola)?.state) },
      { entity: dato.valvola2, acceso: accesoCaldaia(leggi(dato.valvola2)?.state) }
    ].filter((voce) => clean11(voce.entity)),
    /* Come si chiama quello che sta facendo adesso: e' la lettura che la
     * pagina non diceva quando c'erano le sonde («non mostra lo stato
     * standby/in funzione»). In funzione se brucia o se e' accesa; a riposo se
     * lo sappiamo e non lo e'; niente se nessuno l'ha mappata. */
    inFunzione: fiamma === true ? true : acceso === true ? true : fiamma === false || acceso === false ? false : null,
    /* La fiamma accesa e' gia' una caldaia accesa: chi mappa solo il bruciatore
     * non deve mappare anche uno stato per vedere la sua macchina viva. */
    acceso: acceso ?? (fiamma === true ? true : fiamma === false ? null : null),
    fiamma,
    mandata,
    ritorno,
    salto: mandata != null && ritorno != null ? Math.round((mandata - ritorno) * 10) / 10 : null,
    acquaCalda: numero2(leggi(dato.acquaCalda)?.state),
    pressione: numero2(leggi(dato.pressione)?.state),
    modulazione: numero2(leggi(dato.modulazione)?.state),
    /* La parola che lo stato dice adesso, cosi' com'e'.
     *
     * Serve a chi la caldaia la legge da una centralina che parla per fasi e
     * ne dice una che non conosciamo — «Stoerung», «Selbsttest»: la scena la
     * scrive invece di dire che nessuno ha mappato niente. */
    statoTesto: clean11(statoEntita?.state),
    /* La caldaia a pellet (#346): il corpo, le due sonde dell'accumulo
     * sanitario, la combustione, il serbatoio e l'obiettivo della centralina.
     * Ognuna c'e' soltanto se e' mappata. */
    temperaturaCaldaia: numero2(leggi(dato.temperaturaCaldaia)?.state),
    boilerAlto: numero2(leggi(dato.boilerAlto)?.state),
    boilerBasso: numero2(leggi(dato.boilerBasso)?.state),
    fumi: numero2(leggi(dato.fumi)?.state),
    ventilatore: letturaVentilatore(dato.ventilatoreFumi, leggi(dato.ventilatoreFumi)),
    ossigeno: numero2(leggi(dato.ossigeno)?.state),
    ...letturaPellet(leggi(dato.pellet)),
    /* Il secondo serbatoio (#182), letto come il primo: in percentuale
     * riempie il disegno, in chili resta un numero. */
    pellet2: secondoSerbatoio.pellet,
    pellet2Chili: secondoSerbatoio.pelletChili,
    mandataCalcolata: numero2(leggi(dato.mandataCalcolata)?.state)
  };
}
function serbatoiDellaCaldaia(lettura) {
  return [
    { campo: "pellet", pellet: lettura?.pellet ?? null, chili: lettura?.pelletChili ?? null },
    { campo: "pellet2", pellet: lettura?.pellet2 ?? null, chili: lettura?.pellet2Chili ?? null }
  ].filter((serbatoio) => serbatoio.pellet != null || serbatoio.chili != null).map((serbatoio) => ({ ...serbatoio, scarso: pelletScarso(serbatoio.pellet) === true }));
}
var PRESSIONE_MINIMA = 1;
function verdettoPressione(bar) {
  const valore = numero2(bar);
  if (valore === null) return "";
  if (valore < PRESSIONE_MINIMA) return "bassa";
  if (valore > 2.5) return "alta";
  return "buona";
}
var CHIAVE_SOLARI = "cd_solari";
var CHIAVE_SOLARE_SCELTO = "cd_solare_scelto";
var GRUPPI_DEL_SOLARE = Object.freeze([
  { id: "pannello", it: "☀️ Pannello", en: "☀️ Panel" },
  { id: "circuito", it: "🔁 Circuito", en: "🔁 Circuit" },
  { id: "accumulo", it: "🛢️ Accumulo", en: "🛢️ Tank" },
  { id: "comandi", it: "🎛️ Comandi", en: "🎛️ Controls" }
]);
var ATTESA = Object.freeze({
  temperatura: ["Sensore di temperatura (sensor, °C)", "Temperature sensor (sensor, °C)"],
  delta: [
    "Sensore di temperatura (sensor, °C): pannello meno accumulo",
    "Temperature sensor (sensor, °C): panel minus tank"
  ],
  pressione: ["Sensore di pressione (sensor, bar)", "Pressure sensor (sensor, bar)"],
  potenza: ["Sensore di potenza (sensor, W)", "Power sensor (sensor, W)"],
  gira: [
    "Dice se la pompa gira (binary_sensor o switch): fa scorrere la luce nei tubi",
    "Tells whether the pump runs (binary_sensor or switch): makes the light flow in the pipes"
  ],
  interruttore: [
    "Interruttore da accendere e spegnere (switch o input_boolean)",
    "Switch to turn on and off (switch or input_boolean)"
  ],
  valvola: [
    "Valvola (valve) o interruttore (switch); vuota usa valve.chiave_solare_termico",
    "Valve (valve) or switch (switch); empty uses valve.chiave_solare_termico"
  ],
  sicurezza: [
    "Valvola con posizione (cover): aperta sopra lo zero",
    "Valve with a position (cover): open above zero"
  ]
});
function riga(ref, gruppo, icona, it, en, attesa, fabbrica = []) {
  return Object.freeze({
    ref,
    gruppo,
    icona,
    it,
    en,
    aiutoIt: ATTESA[attesa][0],
    aiutoEn: ATTESA[attesa][1],
    fabbrica: Object.freeze(fabbrica)
  });
}
var CASELLE_SOLARE = Object.freeze([
  riga(
    "dm.boiler_sonda_temperatura_1",
    "pannello",
    "☀️",
    "Pannello solare",
    "Solar panel",
    "temperatura",
    ["Sonda temperatura 1 (°C)", "Sonda pannello solare (°C)", "Solar collector probe (°C)"]
  ),
  riga(
    "dm.boiler_stato_pompa_solare",
    "circuito",
    "🔄",
    "Pompa solare (stato)",
    "Solar pump (state)",
    "gira",
    ["Stato pompa solare", "Pompa solare — se gira", "Solar pump — running"]
  ),
  riga("dm.boiler_delta_temperatura", "circuito", "🌡️", "ΔT Solare", "Solar ΔT", "delta", [
    "Delta temperatura (°C)",
    "Temperature delta (°C)"
  ]),
  riga("dm.boiler_pressione_acqua", "circuito", "💧", "Pressione", "Pressure", "pressione", [
    "Pressione acqua (bar)",
    "Water pressure (bar)"
  ]),
  riga(
    "dm.boiler_sonda_temperatura_3",
    "accumulo",
    "🔺",
    "Accumulo alto",
    "Tank top",
    "temperatura",
    ["Sonda temperatura 3 (°C)", "Sonda accumulo alto (°C)", "Tank top probe (°C)"]
  ),
  riga(
    "dm.boiler_sonda_temperatura_2",
    "accumulo",
    "🔻",
    "Accumulo basso",
    "Tank bottom",
    "temperatura",
    ["Sonda temperatura 2 (°C)", "Sonda accumulo basso (°C)", "Tank bottom probe (°C)"]
  ),
  riga(
    "dm.boiler_potenza_resistenza_boiler",
    "accumulo",
    "⚡",
    "Potenza Boiler",
    "Boiler power",
    "potenza",
    ["Potenza resistenza boiler (W)", "Power resistenza boiler (W)", "Boiler heater power (W)"]
  ),
  riga("dm.boiler_pompa_solare", "comandi", "🔄", "Pompa solare", "Solar pump", "interruttore", [
    "Pompa solare (manuale)",
    "Pompa solare — comando",
    "Solar pump — command"
  ]),
  riga("dm.core_051", "comandi", "🔁", "Ricircolo", "Recirculation", "interruttore", ["Ricircolo"]),
  riga(
    "dm.boiler_centralina_solare_termico",
    "comandi",
    "⚙️",
    "Centralina",
    "Controller",
    "interruttore",
    ["Centralina solare termico"]
  ),
  riga(
    "dm.boiler_interruttore_solare_termico",
    "comandi",
    "♨️",
    "Ctrl Solare",
    "Solar control",
    "interruttore",
    ["Interruttore solare termico"]
  ),
  riga("dm.boiler_chiave_solare", "comandi", "🎛️", "Chiave solare", "Solar valve", "valvola", [
    "Valvola solare (chiave)",
    "Solar valve (key)"
  ]),
  riga("dm.boiler_interruttore_boiler", "comandi", "🌊", "Boiler", "Boiler", "interruttore", [
    "Interruttore boiler"
  ]),
  riga("dm.core_050", "comandi", "🌬️", "PdC", "Heat pump", "interruttore", ["PdC"]),
  riga("dm.core_048", "comandi", "🚀", "Boost", "Boost", "interruttore", ["Boost"]),
  riga(
    "dm.boiler_valvola_di_sicurezza",
    "comandi",
    "🔒",
    "V. sicurezza",
    "Safety valve",
    "sicurezza",
    ["Valvola di sicurezza (cover)", "Safety valve (cover)"]
  )
]);
var REFS_SOLARE = Object.freeze(CASELLE_SOLARE.map((riga2) => riga2.ref));
function caselleSolariDa(overrides) {
  return caselleDi(overrides, REFS_SOLARE);
}
var PRIMO_SOLARE = "solare";
function impiantiSolari(stored, overrides = {}, scelto = "") {
  return elencoConCorrente(stored, overrides, scelto, REFS_SOLARE, PRIMO_SOLARE);
}
function nomeDelSolare(impianto, indice = 0, parole2 = ["Solare termico", "Solar thermal"]) {
  return nomeProgressivo(impianto, indice, parole2[0]);
}
function overridesPerSolare(overrides, impianto) {
  return overridesPerScelto(overrides, impianto, REFS_SOLARE);
}
var CHIAVE_STUFE = "cd_stufe";
var CASELLE_STUFA = Object.freeze([
  { campo: "clima", tipo: "termostato" },
  { campo: "interruttore", tipo: "acceso" },
  { campo: "stato", tipo: "fase" },
  { campo: "temperatura", tipo: "gradi" },
  { campo: "potenza", tipo: "livello" },
  { campo: "ventilatore", tipo: "livello" },
  { campo: "fumi", tipo: "gradi" },
  { campo: "pellet", tipo: "percento" },
  { campo: "allarme", tipo: "allarme" }
]);
function normalizzaStufa(stored) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const fuori = { name: clean11(dato.name) };
  for (const { campo } of CASELLE_STUFA) fuori[campo] = clean11(dato[campo]);
  return fuori;
}
function normalizzaStufe(stored) {
  const righe = Array.isArray(stored) ? stored : stored && typeof stored === "object" ? [stored] : [];
  return righe.map((riga2, indice) => ({
    ...normalizzaStufa(riga2),
    id: clean11(riga2?.id) || `stufa-${indice + 1}`
  })).filter((riga2) => CASELLE_STUFA.some(({ campo }) => riga2[campo]));
}
function entitaDellaStufa(config) {
  const dato = normalizzaStufa(config);
  return CASELLE_STUFA.map(({ campo }) => dato[campo]).filter(Boolean);
}
function entitaDelleStufe(stored) {
  return normalizzaStufe(stored).flatMap((riga2) => entitaDellaStufa(riga2));
}
var MUTE = /* @__PURE__ */ new Set(["", "unavailable", "unknown", "none", "null"]);
var muto = (stato) => !stato || MUTE.has(clean11(stato.state).toLowerCase());
function pareggia(testo) {
  return clean11(testo).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
var FASI_STUFA = Object.freeze({
  accensione: ["Accensione", "Ignition"],
  lavoro: ["Lavoro", "Working"],
  modulazione: ["Modulazione", "Modulating"],
  pulizia: ["Pulizia braciere", "Brazier cleaning"],
  spegnimento: ["Spegnimento", "Shutting down"],
  attesa: ["In attesa", "Standby"],
  spenta: ["Spenta", "Off"],
  allarme: ["In allarme", "In alarm"]
});
var FASI_RICONOSCIUTE = Object.freeze([
  [
    "allarme",
    new RegExp(
      [
        "\\b(?:allarm[ei]|alarm[es]?|alarma|error[ei]?|err|st(?:o|oe)rung|guast[oi]|fault|failure",
        "|failed|blocc(?:o|ata|ato)|blocked|lock ?out|pellet (?:esaurit[oa]|finit[oa]|finished|empty",
        "|leer)|(?:firewood|legna) (?:esaurit[oa]|finit[oa]|finished)|no pellets?",
        "|(?:mancata|fallita) accensione|ignition fail\\w*|door open|porta aperta|t(?:u|ue)r offen",
        "|troppo alt[ao]|surriscald\\w*|(?:temp|temperature|temperatura) (?:too )?high)\\b|fehler",
        "|^(?:a|al|e|er|err) ?\\d{1,3}$"
      ].join("")
    )
  ],
  [null, /\b(?:warning|avviso|wartung|manutenzione|maintenance)\b/],
  [
    "spegnimento",
    new RegExp(
      [
        "\\b(?:spegniment\\w*|raffreddament\\w*|shut ?down|shutting down|switch(?:ing)? off",
        "|turning off|extinguish\\w*|cool(?:ing)?(?: ?down)?|cool fluid|fire stop|final clean\\w*",
        "|pulizia finale|fine combustione|burn ?out|ausbrand|abschalt\\w*|abk(?:u|ue)hl\\w*",
        "|ausk(?:u|ue)hl\\w*|erl(?:o|oe)sch\\w*|nachlauf)\\b"
      ].join("")
    )
  ],
  ["pulizia", /\b(?:pulizia|pulitura|clean\w*)\b|reinigung/],
  [
    "accensione",
    new RegExp(
      [
        "\\b(?:accension\\w*|avvio|partenza|preriscald\\w*|preparazion\\w*",
        "|carica(?:mento)? pellet|carico pellet|fiamma presente|attesa fiamma|stabilizz\\w*",
        "|controllo fiamma|ignit\\w*|start\\w*|preheat\\w*|pre heat\\w*|fuel\\w*|load\\w*",
        "|heat ?up|ign test|test fire|fire present|flame (?:light|present)|stabili[sz]\\w*",
        "|check\\w*|anheiz\\w*|vorheiz\\w*|vorw(?:a|ae)rm\\w*|vorbereit\\w*)\\b",
        "|z(?:u|ue)nd|anz(?:u|ue)nd"
      ].join("")
    )
  ],
  ["modulazione", /\b(?:modula\w*|burning mod|regelbetrieb|reduziert\w*)\b/],
  [
    "lavoro",
    new RegExp(
      [
        "\\b(?:lavoro|in funzione|funzionament\\w*|riscaldament\\w*|work\\w*|heat|heating",
        "|burn\\w*|running|power ?\\d|potenza ?\\d|p ?\\d|heizen|heizbetrieb|betrieb|brennt",
        "|leistung ?\\d|stufe ?\\d|accesa|acceso|on)\\b"
      ].join("")
    )
  ],
  [
    "attesa",
    /\b(?:stand ?by|attesa|in attesa|pronta|pronto|ready|bereit|idle|wait\w*|pausa|pause|sleep|ruhe\w*)\b/
  ],
  ["spenta", /\b(?:spent[ao]|off|aus|ausgeschaltet|stop\w*|ferm[ao]|false|disattivat[ao])\b|^0$/]
]);
function faseStufa(testo) {
  const parola = pareggia(testo);
  if (MUTE.has(parola)) return null;
  for (const [fase, regola] of FASI_RICONOSCIUTE) if (regola.test(parola)) return fase;
  const acceso = accesoCaldaia(testo);
  return acceso === true ? "lavoro" : acceso === false ? "spenta" : null;
}
var FASI_COL_FUOCO = /* @__PURE__ */ new Set(["accensione", "lavoro", "modulazione", "pulizia"]);
function faseDalTermostato(stato) {
  if (muto(stato)) return null;
  const azione = clean11(stato.attributes?.hvac_action).toLowerCase();
  if (azione === "heating") return "lavoro";
  if (azione === "preheating") return "accensione";
  if (azione === "idle") return "attesa";
  if (azione === "off" || clean11(stato.state).toLowerCase() === "off") return "spenta";
  return null;
}
var DOMINI_COMANDABILI = /* @__PURE__ */ new Set(["climate", "switch", "input_boolean", "light", "fan"]);
var PALLINI_MASSIMI = 10;
var arrotonda = (valore) => Math.round(valore * 1e3) / 1e3;
function pallinoDelNumero({ min, passo, quanti, contaDalValore }, valore) {
  if (valore === null || valore === void 0 || !quanti) return null;
  return contaDalValore ? Math.round(valore) : Math.round((valore - min) / passo) + 1;
}
function conLeScelte(livello) {
  const quanti = livello.opzioni.length;
  const indice = livello.opzioni.indexOf(livello.valore);
  return {
    ...livello,
    quanti: quanti >= 2 && quanti <= PALLINI_MASSIMI ? quanti : null,
    livello: indice >= 0 ? indice + 1 : null
  };
}
function livelloDa(entity, stato) {
  const id = clean11(entity);
  if (!id) return null;
  const dominio2 = id.split(".")[0];
  const attributi = stato?.attributes || {};
  const disponibile = !muto(stato);
  const base = { entity: id, dominio: dominio2, disponibile };
  if (dominio2 === "number" || dominio2 === "input_number") {
    const min = numero2(attributi.min) ?? 1;
    const max = numero2(attributi.max) ?? 5;
    const passo = numero2(attributi.step) > 0 ? numero2(attributi.step) : 1;
    const valore2 = disponibile ? numero2(stato.state) : null;
    const contaDalValore = passo === 1 && min >= 0 && min <= 1 && max <= PALLINI_MASSIMI;
    const posti = Math.round((max - min) / passo) + 1;
    const quanti = contaDalValore ? max : posti >= 2 && posti <= PALLINI_MASSIMI ? posti : null;
    const numerico = { ...base, modo: "numero", valore: valore2, min, max, passo, quanti, contaDalValore };
    return { ...numerico, livello: pallinoDelNumero(numerico, valore2) };
  }
  if (dominio2 === "select" || dominio2 === "input_select") {
    const opzioni = (Array.isArray(attributi.options) ? attributi.options : []).map(clean11).filter(Boolean);
    const valore2 = disponibile ? clean11(stato.state) : null;
    return conLeScelte({ ...base, modo: "scelta", valore: valore2, opzioni });
  }
  if (dominio2 === "fan") {
    const acceso = disponibile ? accesoCaldaia(stato.state) : null;
    const percento = numero2(attributi.percentage);
    const passo = numero2(attributi.percentage_step) > 0 ? numero2(attributi.percentage_step) : numero2(attributi.speed_count) > 0 ? 100 / numero2(attributi.speed_count) : null;
    if (percento !== null || passo !== null) {
      const scatto = passo ?? 20;
      const quanti = Math.round(100 / scatto);
      const valore2 = disponibile ? acceso === false ? 0 : percento : null;
      return {
        ...base,
        modo: "percento",
        valore: valore2,
        min: 0,
        max: 100,
        passo: scatto,
        acceso,
        quanti: quanti >= 2 && quanti <= PALLINI_MASSIMI ? quanti : null,
        livello: valore2 === null ? null : Math.round(valore2 / scatto)
      };
    }
    const preset = (Array.isArray(attributi.preset_modes) ? attributi.preset_modes : []).map(clean11).filter(Boolean);
    if (preset.length)
      return conLeScelte({
        ...base,
        modo: "preset",
        valore: disponibile ? clean11(attributi.preset_mode) || null : null,
        opzioni: preset,
        acceso
      });
    return { ...base, modo: "interruttore", valore: null, acceso, quanti: null, livello: null };
  }
  const valore = disponibile ? numero2(stato.state) ?? clean11(stato.state) : null;
  return { ...base, modo: "lettura", valore, quanti: null, livello: null };
}
function livelloDaiModi(entity, stato) {
  const id = clean11(entity);
  const modi = stato?.attributes?.fan_modes;
  if (!id || !Array.isArray(modi)) return null;
  const opzioni = modi.map(clean11).filter(Boolean);
  if (!opzioni.length) return null;
  const disponibile = !muto(stato);
  return conLeScelte({
    entity: id,
    dominio: "climate",
    disponibile,
    modo: "modi",
    valore: disponibile ? clean11(stato.attributes?.fan_mode) || null : null,
    opzioni
  });
}
function livelloConValore(livello, valore) {
  if (!livello) return livello;
  if (livello.modo === "numero")
    return { ...livello, valore, livello: pallinoDelNumero(livello, valore) };
  if (livello.modo === "percento")
    return {
      ...livello,
      valore,
      acceso: valore > 0,
      livello: valore === null ? null : Math.round(valore / livello.passo)
    };
  if (livello.modo === "scelta" || livello.modo === "preset" || livello.modo === "modi")
    return conLeScelte({ ...livello, valore });
  if (livello.modo === "interruttore") return { ...livello, acceso: valore === "on" };
  return livello;
}
function prossimoLivello(livello, verso) {
  const direzione = Math.sign(Number(verso) || 0);
  if (!livello || !direzione || livello.disponibile === false) return null;
  if (livello.modo === "numero") {
    const { valore, min, max, passo } = livello;
    if (valore === null || valore === void 0) return null;
    const grezzo = min + Math.round((valore + direzione * passo - min) / passo) * passo;
    const prossimo = arrotonda(Math.min(max, Math.max(min, grezzo)));
    return prossimo === valore ? null : prossimo;
  }
  if (livello.modo === "percento") {
    const valore = livello.valore ?? 0;
    const grezzo = Math.round((valore + direzione * livello.passo) / livello.passo) * livello.passo;
    const prossimo = Math.round(Math.min(100, Math.max(0, grezzo)));
    return prossimo === Math.round(valore) ? null : prossimo;
  }
  if (livello.modo === "scelta" || livello.modo === "preset" || livello.modo === "modi") {
    const opzioni = livello.opzioni || [];
    if (!opzioni.length) return null;
    const indice = opzioni.indexOf(livello.valore);
    if (indice < 0) return direzione > 0 ? opzioni[0] : null;
    const prossimo = Math.min(opzioni.length - 1, Math.max(0, indice + direzione));
    return prossimo === indice ? null : opzioni[prossimo];
  }
  if (livello.modo === "interruttore") {
    if (direzione > 0) return livello.acceso === true ? null : "on";
    return livello.acceso === false ? null : "off";
  }
  return null;
}
function comandoLivello(livello, verso) {
  const prossimo = prossimoLivello(livello, verso);
  if (prossimo === null) return null;
  const entity_id = livello.entity;
  if (livello.modo === "numero")
    return { domain: livello.dominio, service: "set_value", data: { entity_id, value: prossimo } };
  if (livello.modo === "scelta")
    return {
      domain: livello.dominio,
      service: "select_option",
      data: { entity_id, option: prossimo }
    };
  if (livello.modo === "percento")
    return { domain: "fan", service: "set_percentage", data: { entity_id, percentage: prossimo } };
  if (livello.modo === "preset")
    return {
      domain: "fan",
      service: "set_preset_mode",
      data: { entity_id, preset_mode: prossimo }
    };
  if (livello.modo === "modi")
    return { domain: "climate", service: "set_fan_mode", data: { entity_id, fan_mode: prossimo } };
  if (livello.modo === "interruttore")
    return {
      domain: livello.dominio,
      service: prossimo === "on" ? "turn_on" : "turn_off",
      data: { entity_id }
    };
  return null;
}
var PASSO_STUFA = PASSO_DEL_CLIMA;
function prossimoObiettivo(lettura, verso) {
  const direzione = Math.sign(Number(verso) || 0);
  const ora = numero2(lettura?.obiettivo);
  if (!direzione || ora === null || !Array.isArray(lettura?.scala)) return null;
  const [min, max] = lettura.scala;
  const passo = numero2(lettura.passoObiettivo) > 0 ? numero2(lettura.passoObiettivo) : PASSO_STUFA;
  const grezzo = min + Math.round((ora + direzione * passo - min) / passo) * passo;
  const prossimo = arrotonda(Math.min(max, Math.max(min, grezzo)));
  return prossimo === ora ? null : prossimo;
}
function comandoObiettivo(lettura, verso) {
  const temperatura = prossimoObiettivo(lettura, verso);
  if (temperatura === null || !clean11(lettura?.clima)) return null;
  return {
    domain: "climate",
    service: "set_temperature",
    data: { entity_id: clean11(lettura.clima), temperature: temperatura }
  };
}
function comandoAccensione(lettura, accendi) {
  const clima = clean11(lettura?.clima);
  if (clima) {
    const modi = (Array.isArray(lettura.modiClima) ? lettura.modiClima : []).map(clean11).filter(Boolean);
    const modo = accendi ? modi.includes("heat") ? "heat" : modi.find((voce) => voce !== "off") || "heat" : "off";
    return {
      domain: "climate",
      service: "set_hvac_mode",
      data: { entity_id: clima, hvac_mode: modo }
    };
  }
  const interruttore = clean11(lettura?.interruttore);
  const dominio2 = interruttore.split(".")[0];
  if (!interruttore || !DOMINI_COMANDABILI.has(dominio2)) return null;
  return {
    domain: dominio2,
    service: accendi ? "turn_on" : "turn_off",
    data: { entity_id: interruttore }
  };
}
var NESSUN_ALLARME = new RegExp(
  [
    "^(?:|0|ok|okay|none|no|nessun[oa]?|nessun allarme|nessun errore|no alarms?|no errors?",
    "|no faults?|keine?|kein alarm|keine st(?:o|oe)rung|kein fehler|normale?|off|false",
    "|unknown|unavailable|null|assente|tutto ok|all ok)$"
  ].join("")
);
function allarmeDellaStufa(entity, stato) {
  const id = clean11(entity);
  if (!id) return null;
  const valore = clean11(stato?.state);
  if (DOMINI_INTERRUTTORE.has(id.split(".")[0]))
    return { entity: id, attivo: accesoCaldaia(valore) === true, testo: "" };
  if (NESSUN_ALLARME.test(pareggia(valore))) return { entity: id, attivo: false, testo: "" };
  return { entity: id, attivo: true, testo: valore };
}
function pelletDellaStufa(entity, stato) {
  const id = clean11(entity);
  if (!id) return { pellet: null, pelletChili: null, pelletScarso: null, pelletAvviso: false };
  if (DOMINI_INTERRUTTORE.has(id.split(".")[0]))
    return {
      pellet: null,
      pelletChili: null,
      pelletScarso: accesoCaldaia(stato?.state),
      pelletAvviso: true
    };
  const { pellet, pelletChili } = letturaPellet(stato);
  return { pellet, pelletChili, pelletScarso: pelletScarso(pellet), pelletAvviso: false };
}
function letturaStufa(config, states = {}, resolve = (value) => value) {
  const dato = normalizzaStufa(config);
  const leggi = (riferimento) => {
    const chiave = clean11(riferimento);
    if (!chiave) return null;
    let entity = chiave;
    try {
      entity = clean11(resolve(chiave)) || chiave;
    } catch (_error) {
      entity = chiave;
    }
    return states?.[entity] || states?.[chiave] || null;
  };
  const clima = leggi(dato.clima);
  const attributi = clima?.attributes || {};
  const climaVivo = Boolean(dato.clima) && !muto(clima);
  const statoEntita = leggi(dato.stato);
  const statoTesto = muto(statoEntita) ? "" : clean11(statoEntita.state);
  const fase = statoTesto ? faseStufa(statoTesto) : faseDalTermostato(clima);
  const interruttore = leggi(dato.interruttore);
  const acceso = climaVivo ? clean11(clima.state).toLowerCase() !== "off" : dato.interruttore && !muto(interruttore) ? accesoCaldaia(interruttore.state) : fase === "spenta" ? false : fase && fase !== "allarme" ? true : null;
  const allarmeEntita = allarmeDellaStufa(dato.allarme, leggi(dato.allarme));
  return {
    name: dato.name,
    clima: dato.clima,
    interruttore: dato.interruttore,
    /* L'entita' che accende e spegne: il termostato se c'e', l'interruttore
     * se no. Viaggia con la lettura perche' chi disegna il tasto deve sapere
     * quale chiamare. */
    comando: dato.clima || (DOMINI_COMANDABILI.has(dato.interruttore.split(".")[0]) ? dato.interruttore : ""),
    modiClima: Array.isArray(attributi.hvac_modes) ? attributi.hvac_modes.map(clean11) : [],
    acceso,
    fase,
    statoTesto,
    /* Il fuoco dietro il vetro: c'e' nelle fasi in cui la stufa brucia, e
     * quando la fase non si sa lo dice l'acceso — come l'oblo' della caldaia
     * per chi ha mappato solo lo stato. Nello spegnimento resta la brace. */
    brucia: fase ? FASI_COL_FUOCO.has(fase) : acceso === true,
    brace: fase === "spegnimento",
    temperatura: numero2(leggi(dato.temperatura)?.state) ?? (climaVivo ? numero2(attributi.current_temperature) : null),
    obiettivo: climaVivo ? numero2(attributi.temperature) : null,
    scala: scalaDellUnita(attributi),
    passoObiettivo: passoDelClima(attributi),
    potenza: livelloDa(dato.potenza, leggi(dato.potenza)),
    /* Il ventilatore e' la sua entita' se c'e'; altrimenti i modi del
     * termostato, se ne ha. */
    ventilatore: dato.ventilatore ? livelloDa(dato.ventilatore, leggi(dato.ventilatore)) : livelloDaiModi(dato.clima, clima),
    fumi: numero2(leggi(dato.fumi)?.state),
    ...pelletDellaStufa(dato.pellet, leggi(dato.pellet)),
    /* L'allarme e' quello del suo sensore, o la fase quando la fase e' un
     * allarme: «Allarme pellet esaurito» scritto come stato e' un allarme anche
     * se nessuno ha mappato la casella apposta. */
    allarme: {
      attivo: allarmeEntita?.attivo === true || fase === "allarme",
      testo: allarmeEntita?.attivo && allarmeEntita.testo || (fase === "allarme" ? statoTesto : "")
    }
  };
}
function lettureStufe(stored, states = {}, resolve = (value) => value) {
  return normalizzaStufe(stored).map((riga2) => ({
    ...letturaStufa(riga2, states, resolve),
    id: riga2.id
  }));
}

// src/core/l-esclusione-del-varco.js
var pulito5 = (valore) => String(valore ?? "").trim();
var CAMPO_ESCLUSIONE = "esclusione";
var DOMINI = Object.freeze(["switch.", "input_boolean."]);
function puoEscludere(entity) {
  const id = pulito5(entity);
  return DOMINI.some((dominio2) => id.startsWith(dominio2)) && id.split(".")[1]?.length > 0;
}
var PAROLE2 = Object.freeze(["bypass", "esclusione", "escludi", "escluso"]);
var PAROLA_DEL_DISPOSITIVO = /(^|[^a-z0-9])(bypass|bypassed|exclude|excluded|esclusione|escludi|escluso|esclusa)($|[^a-z0-9])/i;
function esclusioneDelDispositivo(entity, states = {}, dispositivi = null) {
  const id = pulito5(entity);
  const suo = pulito5(dispositivi?.[id]);
  if (!id || !suo) return "";
  const trovati = Object.keys(states || {}).filter((quale) => {
    if (quale === id || !puoEscludere(quale)) return false;
    if (pulito5(dispositivi?.[quale]) !== suo) return false;
    const nome = pulito5(states?.[quale]?.attributes?.friendly_name);
    return PAROLA_DEL_DISPOSITIVO.test(quale.split(".")[1]) || PAROLA_DEL_DISPOSITIVO.test(nome);
  });
  return trovati.length === 1 ? trovati[0] : "";
}
function esclusioneProposta(entity, states = {}, dispositivi = null) {
  const id = pulito5(entity);
  const oggetto = id.split(".")[1] || "";
  if (!oggetto) return "";
  const dalDispositivo = esclusioneDelDispositivo(id, states, dispositivi);
  if (dalDispositivo) return dalDispositivo;
  const nomi = /* @__PURE__ */ new Set();
  for (const dominio2 of DOMINI)
    for (const parola of PAROLE2) {
      nomi.add(`${dominio2}${oggetto}_${parola}`);
      nomi.add(`${dominio2}${parola}_${oggetto}`);
    }
  return Object.keys(states || {}).find((quale) => nomi.has(quale) && puoEscludere(quale)) || "";
}
var NESSUNA_ESCLUSIONE = "-";
function lInterruttoreDelVarco(entity, scritto2, states = {}, dispositivi = null) {
  const mano = pulito5(scritto2);
  if (mano === NESSUNA_ESCLUSIONE) return { interruttore: "", trovato: false };
  if (mano) return { interruttore: mano, trovato: false };
  const trovato = esclusioneProposta(entity, states, dispositivi);
  return { interruttore: trovato, trovato: Boolean(trovato) };
}
var MUTI = /* @__PURE__ */ new Set(["unavailable", "unknown", "none", ""]);
function comeStaLEsclusione(interruttore, states = {}) {
  const id = pulito5(interruttore);
  if (!puoEscludere(id)) return "";
  const grezzo = pulito5(states?.[id]?.state).toLowerCase();
  if (MUTI.has(grezzo)) return "";
  if (grezzo === "on" || grezzo === "true") return "escluso";
  if (grezzo === "off" || grezzo === "false") return "sorvegliato";
  return "";
}
function ilComandoDellEsclusione(interruttore, states = {}) {
  const id = pulito5(interruttore);
  const come = comeStaLEsclusione(id, states);
  if (!come) return null;
  return {
    domain: id.split(".")[0],
    service: come === "escluso" ? "turn_off" : "turn_on",
    data: { entity_id: id }
  };
}
var DURA_LA_DOMANDA_DELLO_SCUDO = 4e3;
var DURA_L_ANNULLA_DELLO_SCUDO = 5e3;
var DURA_L_ERRORE_DELLO_SCUDO = 9e3;
function laMossaDelloScudo(riga2, states = {}, siComanda2 = () => true) {
  const interruttore = pulito5(riga2?.esclusione);
  const comando = ilComandoDellEsclusione(interruttore, states);
  if (!comando) return { mossa: "niente", comando: null };
  if (!siComanda2(interruttore) || !siComanda2(pulito5(riga2?.entity)))
    return { mossa: "bloccato", comando: null };
  return { mossa: comando.service === "turn_on" ? "chiedi" : "manda", comando };
}
function contoDelleEsclusioni(righe = []) {
  const escluse = (Array.isArray(righe) ? righe : []).filter(
    (riga2) => pulito5(riga2?.esclusione) && riga2?.escluso === "escluso"
  );
  return {
    esclusi: escluse.length,
    nomi: escluse.map((riga2) => pulito5(riga2?.name)).filter(Boolean)
  };
}

// src/core/varchi-in-configurazione.js
var clean12 = (value) => String(value ?? "").trim();
var CLASSI_DEL_VARCO = Object.freeze(["door", "window", "opening", "garage_door"]);
function eUnVarco(entity, stato) {
  const id = clean12(entity);
  if (!id.startsWith("binary_sensor.")) return false;
  return CLASSI_DEL_VARCO.includes(clean12(stato?.attributes?.device_class));
}
var MUTI2 = /* @__PURE__ */ new Set(["unavailable", "unknown", "none", ""]);
function comeStaIlVarco(entity, stato, invertiti) {
  const grezzo = clean12(stato?.state).toLowerCase();
  if (MUTI2.has(grezzo)) return "";
  const acceso = grezzo === "on" || grezzo === "open" || grezzo === "true";
  const chiuso = grezzo === "off" || grezzo === "closed" || grezzo === "false";
  if (!acceso && !chiuso) return "";
  const aperta = apertaSecondoVerso(acceso, invertiti?.has?.(clean12(entity)) === true);
  return aperta ? "aperto" : "chiuso";
}
function contaIVarchi(entities = [], states = {}, invertiti) {
  let aperti = 0;
  let chiusi = 0;
  let muti = 0;
  for (const entity of entities) {
    const stato = states?.[clean12(entity)];
    if (!eUnVarco(entity, stato)) continue;
    const come = comeStaIlVarco(entity, stato, invertiti);
    if (come === "aperto") aperti += 1;
    else if (come === "chiuso") chiusi += 1;
    else muti += 1;
  }
  return { aperti, chiusi, muti, totale: aperti + chiusi + muti };
}

// src/core/varchi-di-casa.js
var clean13 = (valore) => String(valore ?? "").trim();
var CHIAVE_VARCHI = "cd_varchi";
var CAMPO_TIPO = "tipo";
var TIPI_DEL_VARCO = Object.freeze(["porta", "finestra"]);
var CAMPI_IN_PIU = Object.freeze([CAMPO_ESCLUSIONE, CAMPO_TIPO]);
function tipoDelVarco({ entity, classe: classe2, tipo } = {}, finestre = null) {
  const scritto2 = clean13(tipo);
  if (TIPI_DEL_VARCO.includes(scritto2)) return scritto2;
  if (finestre?.has?.(clean13(entity))) return "finestra";
  return clean13(classe2) === "window" ? "finestra" : "porta";
}
function eUnContatto(entity) {
  return clean13(entity).startsWith("binary_sensor.");
}
var DISEGNI = Object.freeze({
  door: "door",
  window: "window",
  garage_door: "garage-door",
  opening: "doorway"
});
function disegnoDelVarco(classe2) {
  return DISEGNI[clean13(classe2)] || "door";
}
function normalizzaVarchi(stored) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const elenco = (valori) => (Array.isArray(valori) ? valori : []).map(clean13).filter((entity) => entity.includes(".")).filter((entity, indice, tutti) => tutti.indexOf(entity) === indice);
  const nomi = {};
  for (const [entity, nome] of Object.entries(
    dato.nomi && typeof dato.nomi === "object" ? dato.nomi : {}
  )) {
    const id = clean13(entity);
    const scritto2 = clean13(nome);
    if (id.includes(".") && scritto2) nomi[id] = scritto2;
  }
  return { escluse: elenco(dato.escluse), aggiunte: elenco(dato.aggiunte), nomi };
}
function contattiDichiaratiNelleFinestre(righe) {
  const presi = [];
  for (const item of Array.isArray(righe) ? righe : [])
    for (const entity of [contactEntity(item), inferriataEntity(item)]) {
      const id = clean13(entity);
      if (id.includes(".")) presi.push(id);
    }
  return [...new Set(presi)];
}
function varchiConLeFinestre(config, righeDelleFinestre) {
  const dichiarati = contattiDichiaratiNelleFinestre(righeDelleFinestre);
  const base = config && typeof config === "object" && !Array.isArray(config) ? config : {};
  if (!dichiarati.length) return base;
  return {
    ...base,
    aggiunte: [...Array.isArray(base.aggiunte) ? base.aggiunte : [], ...dichiarati]
  };
}
function varchiDaImportare(states = {}, config, nomeDi = (entity) => entity) {
  const scelte = normalizzaVarchi(config);
  const righe = [];
  for (const [entity, stato] of Object.entries(states || {})) {
    if (scelte.escluse.includes(entity)) continue;
    const aggiunto = scelte.aggiunte.includes(entity);
    if (!aggiunto && !eUnVarco(entity, stato)) continue;
    righe.push({
      entity,
      name: scelte.nomi[entity] || clean13(nomeDi(entity)) || entity,
      icon: disegnoDelVarco(clean13(stato?.attributes?.device_class) || "door")
    });
  }
  return righe.sort((a, b) => a.name.localeCompare(b.name));
}
function eUnVarcoDiCasa(entity, stato, config) {
  const id = clean13(entity);
  if (!id) return false;
  const dichiarate = righeDichiarate(config, CAMPI_IN_PIU);
  if (dichiarate) return dichiarate.some((riga2) => riga2.entity === id);
  const scelte = normalizzaVarchi(config);
  if (scelte.escluse.includes(id)) return false;
  if (scelte.aggiunte.includes(id)) return id.includes(".");
  return eUnVarco(id, stato);
}
function varchiConfigurati(states = {}, config) {
  const dichiarate = righeDichiarate(config, CAMPI_IN_PIU);
  if (dichiarate) return dichiarate.some((riga2) => riga2.entity);
  return Object.entries(states || {}).some(
    ([entity, stato]) => eUnVarcoDiCasa(entity, stato, config)
  );
}
function istanteDelCambio(stato) {
  const quando = Date.parse(clean13(stato?.last_changed) || clean13(stato?.last_updated) || "");
  return Number.isFinite(quando) ? quando : null;
}
function varchiDiCasa(states = {}, config, invertiti, nomeDi = (entity) => entity, finestre = null, dispositivi = null) {
  const dichiarate = righeDichiarate(config, CAMPI_IN_PIU);
  const scelte = normalizzaVarchi(config);
  const letta = (entity, nome, icona, esclusione, tipoScritto = "") => {
    const stato = states?.[entity];
    const classe2 = clean13(stato?.attributes?.device_class) || "door";
    const { interruttore, trovato } = lInterruttoreDelVarco(
      entity,
      esclusione,
      states,
      dispositivi
    );
    return {
      entity,
      name: clean13(nome) || clean13(nomeDi(entity)) || entity,
      classe: classe2,
      glifo: clean13(icona) || disegnoDelVarco(classe2),
      /* Porta o finestra (#162), e se lo ha detto qualcuno o lo si e' dedotto:
       * la scheda mostra la differenza, la fascia sotto il meteo usa il primo. */
      tipo: tipoDelVarco({ entity, classe: classe2, tipo: tipoScritto }, finestre),
      tipoScritto: TIPI_DEL_VARCO.includes(clean13(tipoScritto)) ? clean13(tipoScritto) : "",
      stato: comeStaIlVarco(entity, stato, invertiti),
      /* Escluso dall'antifurto, o no (#136). Sono due campi e non uno perche'
       * sono due domande diverse: `esclusione` dice se questo varco si PUO'
       * escludere — cioe' se c'e' un interruttore, scritto o trovato — e
       * `escluso` come sta adesso. Un varco che si puo' escludere e il cui
       * interruttore non risponde ha il primo e non il secondo, ed e' proprio
       * il caso in cui non si disegna nessun tasto. `esclusioneTrovata` dice
       * se l'ha trovato la plancia: la scheda lo fa vedere. */
      esclusione: interruttore,
      esclusioneTrovata: trovato,
      escluso: comeStaLEsclusione(interruttore, states),
      /* Da quando sta cosi' (#406): «l'ultima apertura o cambio stato». Sotto
       * il nome c'era l'entity_id, che chi guarda la pagina non ha mai
       * chiesto — «volendo il nome del sensore potrebbe essere obsoleto». Qui
       * si porta l'istante grezzo di Home Assistant; a dirlo in parole ci
       * pensa chi disegna, che sa che lingua si parla. */
      da: istanteDelCambio(stato)
    };
  };
  const righe = dichiarate ? (
    /* Una riga cominciata e non finita — c'e' il nome, manca l'entita' — sta
     * nella scheda e lo dice, ma sulla pagina non ci va: non c'e' niente da
     * mostrare, e nel conto degli aperti sarebbe un muto inventato. */
    dichiarate.filter((riga2) => riga2.entity).map(
      (riga2) => letta(riga2.entity, riga2.name, riga2.icon, riga2[CAMPO_ESCLUSIONE], riga2[CAMPO_TIPO])
    )
  ) : Object.entries(states || {}).filter(([entity, stato]) => eUnVarcoDiCasa(entity, stato, config)).map(([entity]) => letta(entity, scelte.nomi[entity], ""));
  const peso = (riga2) => riga2.stato === "aperto" ? 0 : riga2.stato === "" ? 1 : 2;
  return righe.sort((a, b) => peso(a) - peso(b) || a.name.localeCompare(b.name));
}
function nomiETipiDeiVarchi(config) {
  const nomi = { ...normalizzaVarchi(config).nomi };
  const tipi = {};
  for (const riga2 of righeDichiarate(config, CAMPI_IN_PIU) || []) {
    if (!riga2.entity) continue;
    if (clean13(riga2.name)) nomi[riga2.entity] = clean13(riga2.name);
    if (TIPI_DEL_VARCO.includes(clean13(riga2[CAMPO_TIPO])))
      tipi[riga2.entity] = clean13(riga2[CAMPO_TIPO]);
  }
  return { nomi, tipi };
}
function contoDeiVarchi(righe = []) {
  const tutte = Array.isArray(righe) ? righe : [];
  const aperti = tutte.filter((riga2) => riga2?.stato === "aperto");
  const muti = tutte.filter((riga2) => !clean13(riga2?.stato));
  const aperteDiTipo = (quale) => aperti.filter(
    (riga2) => eUnContatto(riga2.entity) && (riga2.tipo || tipoDelVarco(riga2)) === quale
  );
  return {
    porte: aperteDiTipo("porta"),
    finestre: aperteDiTipo("finestra"),
    aperti: aperti.length,
    chiusi: tutte.length - aperti.length - muti.length,
    muti: muti.length,
    totale: tutte.length,
    nomi: aperti.map((riga2) => clean13(riga2.name)).filter(Boolean),
    /* Le righe aperte, non solo quante sono (#482).
     *
     * La fascia sotto il meteo dice «3 varchi aperti» e mette i nomi nel
     * titolo, e per farlo le serve la stessa lista che la tessera usa per la
     * didascalia. Filtrarla una seconda volta la' vorrebbe dire due regole su
     * cosa conta come aperto, e due regole sulla stessa cosa divergono al
     * primo caso strano: un contatto che non risponde. Qui la regola e' una. */
    aperte: aperti
  };
}

export {
  canonicalArtworkType,
  applianceArtwork,
  applianceGlyph,
  laPotenzaInParole,
  lEnergiaInParole,
  laMisuraDallUnita,
  lightView,
  lightColorHex,
  rgbToHex,
  hexToRgb,
  hsvToRgb,
  rgbToHsv,
  kelvinToHex,
  readableInk,
  coloreDelSegno,
  lightCommand,
  lightSummary,
  lightsSignature,
  ROOM_GLYPHS,
  directEmoji,
  roomGlyph,
  ROOM_CATALOG,
  CAR_BRANDS,
  roomCatalogMatch,
  roomVisual,
  carBrandVisual,
  actionCatalogMatch,
  azioneDiSerie,
  actionVisual,
  catalogLabel,
  iconGlyph,
  iconGlyphMarkup,
  openIconPicker,
  CHIAVE_ACCANTO,
  accantoDi,
  vistaAccanto,
  comandoAccanto,
  configuredLightGroups,
  installLightsAlertsSection,
  immagineAccesa,
  immagineDellaStanza,
  statoDellImmagine,
  installaLoStileDeiRiquadri,
  keptSemanticsVersion,
  energyWriteInFlight,
  flushEnergyWrites,
  scriviNellImpianto,
  persistEnergyField,
  persistIlFotovoltaico,
  persistSignedSource,
  CONFIG_KEYS_REVISION,
  CONFIG_KEYS,
  currentProfile,
  bridgeRequest,
  ATTESA_DELLA_CONFIGURAZIONE,
  eUnaFotoDaEntita,
  fotoDelPonte,
  indirizzoDellaFotoDellAuto,
  codiceDellaRicarica,
  laCorrenteDecide,
  cavoDalloStato,
  eUnaLettera,
  eDellaWallbox,
  eTargetDiCasa,
  contatoreProbabileDellaColonnina,
  parlaDelCavo,
  legaLaWallboxAlDispositivo,
  MOTO_BRANDS,
  modelliDellaMoto,
  eUnModelloDellaMarca,
  VEHICLE_KEY_FIELD,
  VEHICLE_OVERRIDES_FIELD,
  VEHICLE_PHOTO_FIELDS,
  VEHICLE_CAPACITY_FIELD,
  CASELLA_DELLA_CAPACITA,
  kilowattoraDalloStato,
  capacitaDellaBatteria,
  MEZZO_FIELD,
  MEZZI,
  mezzoDelVeicolo,
  eUnaMoto,
  MEZZO_DI_CASA_KEY,
  mezzoInUso,
  TIPI_MOTORE,
  tipoMotore,
  MOTORE_DI_CASA_KEY,
  CAPACITA_DI_CASA_KEY,
  motoreDellaVettura,
  ELETTRICA_DETTA,
  motoreDelVeicolo,
  motoreDaScrivere,
  siRicarica,
  vehicleLabel,
  vehicleList,
  storedVehicles,
  nuovoVeicolo,
  vehicleIndex,
  pickVehicle,
  vehiclePhotos,
  vehiclePhoto,
  updateVehicle,
  accogliAutoDalDispositivo,
  caselleCheCambierebbero,
  conLeCaselleScritte,
  stessoModello,
  laVetturaDelleCaselle,
  ragioneDelRifiuto,
  laMappaViva,
  leCaselleDaAdottare,
  nonNegative,
  periodDelta,
  sumEnergy,
  energyBalance,
  energyPercentages,
  energyCost,
  DEFAULT_IMPORT_RATE,
  DEFAULT_EXPORT_RATE,
  resolveRate,
  importRateEntity,
  CHIAVE_FASCE,
  ORARI_DI_SERIE,
  minutiDellOra,
  oraDeiMinuti,
  normalizzaLeFasce,
  leFasceValgono,
  fasciaInVigore,
  fasciaDelleOre,
  prezzoDellaFascia,
  prezzoMedioDelleFasce,
  tintaDellaFascia,
  nomeDellaFascia,
  orarioDellaFascia,
  oggettoWidget,
  disegnoGiaNellaCasella,
  haOggettoWidget,
  CHIAVI_OGGETTI,
  ID_FOGLIO_OGGETTI,
  foglioDegliOggetti,
  kioskAttivo,
  setKioskMode,
  FAMIGLIE,
  VISTE,
  visteDellaScheda,
  vistaDellaScheda,
  chiaveDellaVoce,
  schedaDellaVoce,
  vistaDelPezzo,
  famigliaDellaScheda,
  nomeDellaFamigliaCon,
  inOrdine,
  famiglieConSchede,
  primaScheda,
  elencoConCorrente,
  overridesPerScelto,
  nomeProgressivo,
  scalaDichiarata,
  scalaDellUnita,
  scalaDellaZona,
  PASSO_DEL_CLIMA,
  passoDelClima,
  quotaNellaScala,
  gradoNellaScala,
  CHIAVE_IMPIANTI,
  TIPI_TERMICI,
  ETICHETTE_TERMICHE,
  TITOLI_TERMICI,
  BRICIOLE_TERMICHE,
  NOME_SEZIONE,
  BRICIOLA_SEZIONE,
  impiantiScelti,
  tabAttiva,
  servonoLinguette,
  CHIAVE_CALDAIA,
  GRUPPO_PELLET,
  CASELLE_CALDAIA,
  accesoCaldaia,
  pelletScarso,
  USCITE_CALDAIA,
  normalizzaCaldaie,
  entitaDelleCaldaie,
  lettureCaldaie,
  serbatoiDellaCaldaia,
  verdettoPressione,
  CHIAVE_SOLARI,
  CHIAVE_SOLARE_SCELTO,
  GRUPPI_DEL_SOLARE,
  CASELLE_SOLARE,
  caselleSolariDa,
  PRIMO_SOLARE,
  impiantiSolari,
  nomeDelSolare,
  overridesPerSolare,
  CHIAVE_STUFE,
  CASELLE_STUFA,
  entitaDelleStufe,
  FASI_STUFA,
  livelloConValore,
  prossimoLivello,
  comandoLivello,
  prossimoObiettivo,
  comandoObiettivo,
  comandoAccensione,
  lettureStufe,
  CAMPO_ESCLUSIONE,
  esclusioneProposta,
  DURA_LA_DOMANDA_DELLO_SCUDO,
  DURA_L_ANNULLA_DELLO_SCUDO,
  DURA_L_ERRORE_DELLO_SCUDO,
  laMossaDelloScudo,
  contoDelleEsclusioni,
  eUnVarco,
  comeStaIlVarco,
  contaIVarchi,
  CHIAVE_VARCHI,
  CAMPO_TIPO,
  CAMPI_IN_PIU,
  tipoDelVarco,
  eUnContatto,
  contattiDichiaratiNelleFinestre,
  varchiConLeFinestre,
  varchiDaImportare,
  varchiConfigurati,
  varchiDiCasa,
  nomiETipiDeiVarchi,
  contoDeiVarchi
};
