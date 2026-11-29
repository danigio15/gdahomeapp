import {
  createApplianceViewModel,
  createEntityPickerField,
  isRetiredEditorSlot,
  programFacts,
  sectionForEditorSlot
} from "./chunk-CRXLYBPZ.js";
import {
  CHIAVE_FASCE,
  CHIAVE_VARCHI,
  DEFAULT_EXPORT_RATE,
  DEFAULT_IMPORT_RATE,
  FAMIGLIE,
  ORARI_DI_SERIE,
  PASSO_DEL_CLIMA,
  applianceArtwork,
  canonicalArtworkType,
  carBrandVisual,
  caselleDi,
  coloreDelSegno,
  configuredLightGroups,
  directEmoji,
  elencoConCorrente,
  famigliaDellaScheda,
  hexToRgb,
  hsvToRgb,
  iconGlyphMarkup,
  immagineAccesa,
  immagineDellaStanza,
  importRateEntity,
  kelvinToHex,
  lEnergiaInParole,
  laPotenzaInParole,
  lightColorHex,
  lightCommand,
  lightSummary,
  lightView,
  lightsSignature,
  nomeDellaFascia,
  nomeProgressivo,
  normalizzaLeFasce,
  openIconPicker,
  oraDeiMinuti,
  orarioDellaFascia,
  overridesPerScelto,
  passoDelClima,
  persistEnergyField,
  prezzoMedioDelleFasce,
  readableInk,
  resolveRate,
  rgbToHex,
  rgbToHsv,
  righeDichiarate,
  roomGlyph,
  scalaDellUnita,
  statoDellImmagine,
  tintaDellaFascia,
  varchiConfigurati
} from "./chunk-KACNOOF5.js";
import {
  cEIlFotovoltaico,
  eEntitaDiPresa,
  humidityEntry,
  normalizeTemperatureEntry,
  normalizzaPrese,
  presePerStanza,
  primaLeStanzeDiCasa,
  roomOrderRank,
  siPuoScegliere,
  stanzaAllAperto,
  temperatureEntries,
  wattsFromState
} from "./chunk-CBN5HBVL.js";
import {
  GRUPPI_DISEGNI,
  IMPIANTO_SCELTO_KEY,
  LENTE_SELECTOR,
  ZOOM_MASSIMO,
  ZOOM_MINIMO,
  activeLocale,
  allStates,
  applyTemperatureReading,
  canonicalApplianceVisualKey,
  cercaDisegni,
  chiamaServizio,
  chiaveDelDisegno,
  clean,
  comfortBadgeText,
  contenutoNoto,
  dashboardStore,
  disegnoDaRiquadro,
  disegnoDelCatalogo,
  doc,
  entitaSoloLettura,
  esc,
  finestraVisibile,
  fondoMarkup,
  formatNumber,
  fuocoDallaFinestra,
  getLocale,
  gettoneDiAccesso,
  immaginePulita,
  installStyle,
  intlLocale,
  lexicalGlobal,
  onEditorRedraw,
  paginaVisibile,
  pick,
  planciaVisibile,
  plantAt,
  plantLoads,
  prossimoIdentificativo,
  quandoSiCambiaPagina,
  readJson,
  registraIlContoDelleFasce,
  riquadroConImmagineMarkup,
  root,
  scriviSeCambia,
  scriviTestoSeCambia,
  section,
  segnaSoloLettura,
  segnoPiuAlto,
  senzaCadere,
  setLexicalGlobal,
  siComanda,
  srcDaMostrare,
  stileInLinea,
  t,
  temperatureCardLabels,
  tr,
  wrapFunction,
  writeIconGlyph,
  writeJsonIfChanged
} from "./chunk-Z33ELZ7A.js";

// src/core/chi-ha-la-finestra.js
var FINESTRA_LUCI = "gestione_luci";
var FINESTRA_ELETTRODOMESTICO = "appliance_view";
function aperta(finestra3) {
  try {
    return Boolean(finestra3?.classList?.contains?.("show"));
  } catch (_errore) {
    return false;
  }
}
function padroneDellaFinestra(finestra3, ripiego = null) {
  if (!aperta(finestra3)) return null;
  const scritto = finestra3.dataset?.dmFinestra;
  const tipo = String((scritto === void 0 ? ripiego : scritto) || "").trim();
  if (!tipo) return null;
  return Object.freeze({ tipo, gettone: String(finestra3.dataset?.dmGettone ?? "") });
}
function laFinestraEDi(finestra3, tipo, { gettone = null, ripiego = null } = {}) {
  const padrone = padroneDellaFinestra(finestra3, ripiego);
  if (!padrone || padrone.tipo !== tipo) return false;
  return gettone == null || padrone.gettone === String(gettone);
}

// src/sections/lights-scene-section.js
var KEY = "__DASHBOARDMODERN_LIGHTS_SCENE_SECTION__";
var MARKER = "__dmLightsSceneOwner";
var STYLE_ID = "dm-lights-scene-style";
var CONTROL_ID = "dm-light-control-modal";
var LIST_ID = "details-list";
var HOLD_MS = 6e3;
var LIVE_MS = 320;
var state = root[KEY] ||= {
  installed: false,
  listeners: false,
  signature: "",
  holds: /* @__PURE__ */ new Map(),
  live: 0,
  liveAt: 0
};
var SWATCHES = Object.freeze([
  { hex: "#ff2d2d", it: "Rosso", en: "Red" },
  { hex: "#ff6b1a", it: "Arancione", en: "Orange" },
  { hex: "#ffb300", it: "Ambra", en: "Amber" },
  { hex: "#ffe066", it: "Giallo", en: "Yellow" },
  { hex: "#7bd94a", it: "Verde", en: "Green" },
  { hex: "#18c39a", it: "Verde acqua", en: "Teal" },
  { hex: "#25d3ee", it: "Ciano", en: "Cyan" },
  { hex: "#2f7bff", it: "Blu", en: "Blue" },
  { hex: "#6d4bff", it: "Indaco", en: "Indigo" },
  { hex: "#b64bff", it: "Viola", en: "Violet" },
  { hex: "#ff4bd8", it: "Magenta", en: "Magenta" },
  { hex: "#ffd9c2", it: "Bianco caldo", en: "Warm white" }
]);
var KELVIN_PRESETS = Object.freeze([
  { kelvin: 2200, it: "Candela", en: "Candle" },
  { kelvin: 2700, it: "Caldo", en: "Warm" },
  { kelvin: 4e3, it: "Neutro", en: "Neutral" },
  { kelvin: 5500, it: "Freddo", en: "Cool" },
  { kelvin: 6500, it: "Luce diurna", en: "Daylight" }
]);
var BRIGHTNESS_PRESETS = Object.freeze([1, 25, 50, 75, 100]);
function popupFilter() {
  const filter = root._luciPopupFilter;
  return Array.isArray(filter) && filter.length ? new Set(filter.map(clean)) : null;
}
function heldValue(id, field) {
  const hold = state.holds.get(`${id}:${field}`);
  if (!hold) return null;
  if (hold.expires <= Date.now()) {
    state.holds.delete(`${id}:${field}`);
    return null;
  }
  return hold.value;
}
function holdValue(id, field, value) {
  state.holds.set(`${id}:${field}`, { value, expires: Date.now() + HOLD_MS });
}
function releaseHolds(id) {
  for (const key of [...state.holds.keys()]) {
    if (key.startsWith(`${id}:`)) state.holds.delete(key);
  }
}
function lightViews() {
  const names = readJson("cd_luci", {});
  const states2 = allStates();
  const allowed = popupFilter();
  const bloccate = entitaSoloLettura();
  const seen = /* @__PURE__ */ new Set();
  const entries = [];
  for (const group of configuredLightGroups()) {
    for (const id of group.entities) {
      if (seen.has(id)) continue;
      seen.add(id);
      entries.push({ id, room: group.room });
    }
  }
  const monitored = root.cdLightList?.();
  for (const id of Array.isArray(monitored) ? monitored.map(clean) : []) {
    if (!id.includes(".") || seen.has(id)) continue;
    seen.add(id);
    entries.push({ id, room: t("Altre zone", "Other areas") });
  }
  return entries.filter(({ id }) => !allowed || allowed.has(id)).map(
    ({ id, room }) => lightView(id, {
      name: names[id],
      state: states2[id],
      room,
      floor: clean(root.cdRoomFloorOf?.(room)),
      /* Il divieto viaggia col modello, sempre. `lightView` da' per buono
       * che si comandi, e senza questa riga la finestra dei controlli
       * disegnava il tasto e `lightCommand` — che rifiuta guardando proprio
       * qui — non aveva niente da rifiutare. */
      comandabile: siComanda(id, bloccate)
    })
  );
}
function ordineStanze() {
  try {
    return roomOrderRank(section("rooms", readJson("cd_stanze", [])) || []);
  } catch (_error) {
    return () => Number.MAX_SAFE_INTEGER;
  }
}
function lightGroups(views) {
  const floors = root.cdFloorNames?.();
  const order = Array.isArray(floors) ? floors : [];
  const rank = (floor) => {
    const index = order.indexOf(floor);
    return index < 0 ? Number.MAX_SAFE_INTEGER : index;
  };
  const others = t("Altre zone", "Other areas");
  const rooms3 = /* @__PURE__ */ new Map();
  for (const view of views) {
    const room = view.room || others;
    if (!rooms3.has(room)) rooms3.set(room, []);
    rooms3.get(room).push(view);
  }
  const groups = [];
  const singles = [];
  for (const [room, members] of rooms3) {
    if (room !== others && members.length === 1) {
      singles.push(members[0]);
      continue;
    }
    if (room === others) {
      singles.push(...members);
      continue;
    }
    groups.push({ room, floor: members[0].floor, views: members, merged: false });
  }
  const stanza = ordineStanze();
  groups.sort(
    (left, right) => rank(left.floor) - rank(right.floor) || stanza(left.room) - stanza(right.room)
  );
  if (singles.length) groups.push({ room: others, floor: "", views: singles, merged: true });
  return groups;
}
function cardColor(view) {
  const hex = heldValue(view.id, "hex");
  if (hex && view.on) return hex;
  const kelvin = heldValue(view.id, "kelvin");
  if (kelvin && view.on) return kelvinToHex(kelvin);
  return lightColorHex(view);
}
function cardLevel(view) {
  if (!view.on) return 0;
  const held = heldValue(view.id, "brightness");
  if (held != null) return held;
  return view.brightness == null ? 100 : view.brightness;
}
function stateText(view) {
  if (!view.available) return t("NON DISPONIBILE", "UNAVAILABLE");
  if (!view.on) return t("SPENTA", "OFF");
  const level = cardLevel(view);
  return view.dimmable ? `${t("ACCESA", "ON")} · ${level}%` : t("ACCESA", "ON");
}
function capabilityBadges(view) {
  if (view.domain !== "light") return [{ kind: "switch", label: "SWITCH" }];
  if (view.colorful) return [{ kind: "rgb", label: "RGB" }];
  if (view.tunable) return [{ kind: "white", label: t("BIANCO", "WHITE") }];
  if (view.dimmable) return [{ kind: "dim", label: t("DIMMER", "DIMMER") }];
  return [];
}
var BULB = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1h6c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2Z"/></svg>`;
var PLUG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-6 6 6 6 0 0 1-6-6V8ZM12 17v5"/></svg>`;
var SLIDERS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg>`;
function cardMarkup(view, showRoom) {
  const title = showRoom && view.room ? view.room : view.name;
  const subtitle = showRoom && view.room && view.room !== view.name ? view.name : "";
  const badges = capabilityBadges(view).map((badge) => `<span class="dm-lightx-badge" data-kind="${badge.kind}">${badge.label}</span>`).join("");
  const level = cardLevel(view);
  const dimmer = view.dimmable ? `<label class="dm-lightx-dim"><span class="dm-lightx-dim-lbl">${t("Luminosità", "Brightness")}</span><input class="dm-lightx-range" type="range" min="0" max="100" step="1" value="${level}" data-dm-light-brightness aria-label="${t("Luminosità", "Brightness")} ${esc(view.name)}"></label>` : "";
  const tools = view.dimmable || view.colorful || view.tunable || view.effects.length ? `<button type="button" class="dm-lightx-tune" data-dm-light-open aria-label="${t("Controlli di", "Controls for")} ${esc(view.name)}">${SLIDERS}</button>` : "";
  return `<article class="lgx-card dm-lightx-card ${view.on ? "is-on" : ""}" data-luce="${esc(view.id)}" data-dm-light="${esc(view.id)}" data-dm-light-available="${view.available}" style="--dm-light-color:${esc(cardColor(view))};--dm-light-ink:${readableInk(cardColor(view))};--dm-light-level:${view.on ? Math.max(12, level) : 0}%">
    <div class="lgx-glow"></div>
    <div class="dm-lightx-main">
      <span class="lgx-row-top">
        <span class="lgx-orb dm-lightx-orb">${view.domain === "light" ? BULB : PLUG}</span>
        <span class="dm-lightx-badges">${badges}</span>
        <button
          type="button"
          class="lgx-led ${view.on ? "on" : ""}"
          data-dm-light-toggle
          aria-pressed="${view.on}"
          aria-label="${t("Interruttore di", "Switch for")} ${esc(view.name)}"
        ></button>
      </span>
      <span class="lgx-name">${esc(title)}</span>
      ${subtitle ? `<span class="lgx-sub">${esc(subtitle)}</span>` : ""}
      <span class="lgx-state" data-dm-light-state>${stateText(view)}</span>
    </div>
    ${dimmer || tools ? `<div class="dm-lightx-tools">${dimmer}${tools}</div>` : ""}
  </article>`;
}
function groupMarkup(group, previousFloor) {
  const summary = lightSummary(group.views);
  const floorHeading = group.floor && group.floor !== previousFloor ? `<div class="lgx-zona dm-lightx-floor">🏢 ${esc(group.floor.toUpperCase())}</div>` : "";
  const action = summary.on ? "off" : "on";
  const label = summary.on ? t("Spegni", "All off") : t("Accendi", "All on");
  return `${floorHeading}<div class="dm-lightx-room" data-dm-light-group="${esc(group.room)}">
      <span class="lgx-zona dm-lightx-room-name">${esc(group.room.toUpperCase())}</span>
      <span class="dm-lightx-room-count">${summary.on}/${summary.total}</span>
      <button type="button" class="dm-lightx-room-btn" data-dm-light-room="${action}" data-dm-light-room-name="${esc(group.room)}">${label}</button>
    </div>
    <div class="lgx-grid">${group.views.map((view) => cardMarkup(view, group.merged)).join("")}</div>`;
}
function renderLightsPopupMarkup(views) {
  const summary = lightSummary(views);
  const counter = summary.on ? `<b>${summary.on}</b><span>${summary.on === 1 ? t("accesa", "on") : t("accese", "on")}</span>` : `<span>${t("Tutte spente", "All off")}</span>`;
  const bar = `<div class="lgx-bar dm-lightx-bar">
      <div class="lgx-bar-l"><span class="lgx-dot ${summary.on ? "active" : ""}"></span>${counter}</div>
      ${summary.on ? `<div class="lgx-alloff" data-dm-light-all="off">${t("Spegni tutte", "Turn all off")}</div>` : ""}
    </div>`;
  if (!views.length)
    return `${bar}<div class="dm-lightx-empty">${t("Nessuna luce configurata.", "No configured lights.")}</div>`;
  let floor = "";
  const body = lightGroups(views).map((group) => {
    const markup = groupMarkup(group, floor);
    if (group.floor) floor = group.floor;
    return markup;
  }).join("");
  return `${bar}${body}`;
}
function listNode() {
  return doc?.getElementById(LIST_ID) || null;
}
function paint() {
  const list = listNode();
  if (!list) return false;
  const views = lightViews();
  const scrollTop = list.scrollTop;
  list.innerHTML = renderLightsPopupMarkup(views);
  list.scrollTop = scrollTop;
  state.signature = lightsSignature(views);
  return true;
}
function syncCard(card, view) {
  card.classList.toggle("is-on", view.on);
  card.dataset.dmLightAvailable = String(view.available);
  const color = cardColor(view);
  card.style.setProperty("--dm-light-color", color);
  card.style.setProperty("--dm-light-ink", readableInk(color));
  const level = cardLevel(view);
  card.style.setProperty("--dm-light-level", view.on ? `${Math.max(12, level)}%` : "0%");
  card.querySelector(".lgx-led")?.classList.toggle("on", view.on);
  card.querySelector("[data-dm-light-toggle]")?.setAttribute("aria-pressed", String(view.on));
  const label = card.querySelector("[data-dm-light-state]");
  const text = stateText(view);
  if (label && label.textContent !== text) label.textContent = text;
  const range = card.querySelector("[data-dm-light-brightness]");
  if (range && doc.activeElement !== range) range.value = String(level);
}
function popupOurs() {
  return laFinestraEDi(doc?.getElementById("details-modal"), FINESTRA_LUCI, {
    ripiego: lexicalGlobal("currentPopupType")
  });
}
function sync() {
  const list = listNode();
  if (!list) return false;
  if (!popupOurs()) {
    syncControl();
    return false;
  }
  const views = lightViews();
  const painted = Boolean(list.querySelector("[data-dm-light]"));
  if (!painted || lightsSignature(views) !== state.signature) return paint();
  const byId = new Map(views.map((view) => [view.id, view]));
  for (const card of list.querySelectorAll("[data-dm-light]")) {
    const view = byId.get(card.dataset.dmLight);
    if (view) syncCard(card, view);
  }
  const groups = new Map(lightGroups(views).map((group) => [group.room, group.views]));
  for (const heading of list.querySelectorAll("[data-dm-light-group]")) {
    const summary2 = lightSummary(groups.get(heading.dataset.dmLightGroup) || []);
    const count = heading.querySelector(".dm-lightx-room-count");
    const text = `${summary2.on}/${summary2.total}`;
    if (count && count.textContent !== text) count.textContent = text;
    const button = heading.querySelector("[data-dm-light-room]");
    if (button) {
      button.dataset.dmLightRoom = summary2.on ? "off" : "on";
      const label = summary2.on ? t("Spegni", "All off") : t("Accendi", "All on");
      if (button.textContent !== label) button.textContent = label;
    }
  }
  const summary = lightSummary(views);
  const bar = list.querySelector(".dm-lightx-bar");
  if (bar) {
    const counter = summary.on ? `<b>${summary.on}</b><span>${summary.on === 1 ? t("accesa", "on") : t("accese", "on")}</span>` : `<span>${t("Tutte spente", "All off")}</span>`;
    const markup = `<div class="lgx-bar-l"><span class="lgx-dot ${summary.on ? "active" : ""}"></span>${counter}</div>${summary.on ? `<div class="lgx-alloff" data-dm-light-all="off">${t("Spegni tutte", "Turn all off")}</div>` : ""}`;
    scriviSeCambia(bar, markup);
  }
  syncControl();
  return true;
}
function viewOf(id) {
  const entity = clean(id);
  if (!entity) return null;
  const names = readJson("cd_luci", {});
  return lightView(entity, {
    name: names[entity],
    state: allStates()[entity],
    comandabile: siComanda(entity)
  });
}
function send(view, change) {
  const command = lightCommand(view, change);
  if (!command) return;
  try {
    if (typeof root.dmCallHaService === "function") {
      const result = root.dmCallHaService(command.domain, command.service, command.data);
      result?.catch?.(() => {
      });
      return;
    }
    if (command.service === "toggle") root.toggle?.(view.id);
  } catch (_error) {
  }
}
function feedback(pattern = 10) {
  try {
    root.navigator?.vibrate?.(pattern);
  } catch (_error) {
  }
}
function applyLive(view, field, value) {
  const color = field === "hex" ? value : field === "kelvin" ? kelvinToHex(value) : cardColor(view);
  const level = field === "brightness" ? value : cardLevel(view);
  const on = field !== "brightness" || value > 0;
  const card = listNode()?.querySelector(`[data-dm-light="${view.id}"]`) || null;
  const dialog = controlNode()?.querySelector(".dm-lightctl-dialog") || null;
  for (const node of [card, dialog]) {
    if (!node) continue;
    node.style.setProperty("--dm-light-color", color);
    node.style.setProperty("--dm-light-ink", readableInk(color));
    node.style.setProperty("--dm-light-level", on ? `${Math.max(12, level)}%` : "0%");
  }
  if (card) {
    card.classList.toggle("is-on", on);
    card.querySelector(".lgx-led")?.classList.toggle("on", on);
    const label = card.querySelector("[data-dm-light-state]");
    if (label) label.textContent = view.dimmable ? `${t("ACCESA", "ON")} · ${level}%` : t("ACCESA", "ON");
  }
  const modal = controlNode();
  if (!modal) return;
  const hero = modal.querySelector("[data-dm-light-hero-state]");
  if (hero) hero.textContent = view.dimmable ? `${t("ACCESA", "ON")} · ${level}%` : t("ACCESA", "ON");
  const percent = modal.querySelector("[data-dm-light-level]");
  if (percent) percent.textContent = `${level}%`;
  const kelvin = modal.querySelector("[data-dm-light-kelvin-value]");
  if (kelvin && field === "kelvin") kelvin.textContent = `${value} K`;
  const preview = modal.querySelector("[data-dm-light-hex]");
  if (preview && field === "hex" && doc.activeElement !== preview) preview.value = value;
}
function live(view, change, field, value, { commit = false } = {}) {
  holdValue(view.id, field, value);
  applyLive(view, field, value);
  const now = Date.now();
  if (state.live) {
    root.clearTimeout?.(state.live);
    state.live = 0;
  }
  if (commit || now - state.liveAt >= LIVE_MS) {
    state.liveAt = now;
    send(view, change);
  } else {
    state.live = root.setTimeout?.(() => {
      state.live = 0;
      state.liveAt = Date.now();
      send(view, change);
    }, LIVE_MS);
  }
}
function toggleLight(id) {
  const view = viewOf(id);
  if (!view) return;
  feedback();
  releaseHolds(view.id);
  send(view, { power: !view.on });
  sync();
}
function setRoomPower(room, on) {
  feedback(15);
  const group = lightGroups(lightViews()).find((item) => item.room === room);
  for (const view of group?.views || []) {
    if (view.on === on) continue;
    releaseHolds(view.id);
    send(view, { power: on });
  }
  sync();
}
function allOff() {
  feedback(15);
  for (const view of lightViews()) {
    if (!view.on) continue;
    releaseHolds(view.id);
    send(view, { power: false });
  }
  sync();
}
function controlNode() {
  return doc?.getElementById(CONTROL_ID) || null;
}
function hueFrom(view) {
  const hex = heldValue(view.id, "hex") || (view.rgb ? rgbToHex(view.rgb) : "");
  return hex ? rgbToHsv(hexToRgb(hex)) : [40, 60, 100];
}
function renderLightControlMarkup(view) {
  const level = cardLevel(view);
  const [hue, saturation] = hueFrom(view);
  const color = cardColor(view);
  const kelvin = heldValue(view.id, "kelvin") || view.kelvin || Math.round((view.minKelvin + view.maxKelvin) / 2);
  const brightness = view.dimmable ? `<section class="dm-lightctl-block" data-block="brightness">
        <div class="dm-lightctl-block-head"><span>${t("Luminosità", "Brightness")}</span><b data-dm-light-level>${level}%</b></div>
        <input class="dm-lightctl-range dm-lightctl-dim" type="range" min="0" max="100" step="1" value="${level}" data-dm-light-brightness aria-label="${t("Luminosità", "Brightness")}">
        <div class="dm-lightctl-presets">${BRIGHTNESS_PRESETS.map((value) => `<button type="button" data-dm-light-brightness-preset="${value}">${value}%</button>`).join("")}</div>
      </section>` : "";
  const colorBlock = view.colorful ? `<section class="dm-lightctl-block" data-block="color">
        <div class="dm-lightctl-block-head"><span>${t("Colore", "Colour")}</span><span class="dm-lightctl-preview" data-dm-light-preview></span></div>
        <div class="dm-lightctl-swatches">${SWATCHES.map((swatch) => `<button type="button" class="dm-lightctl-swatch" data-dm-light-color="${swatch.hex}" style="--dm-swatch:${swatch.hex}" title="${t(swatch.it, swatch.en)}" aria-label="${t(swatch.it, swatch.en)}"></button>`).join("")}</div>
        <label class="dm-lightctl-slot"><span>${t("Tinta", "Hue")}</span><input class="dm-lightctl-range dm-lightctl-hue" type="range" min="0" max="360" step="1" value="${hue}" data-dm-light-hue aria-label="${t("Tinta", "Hue")}"></label>
        <label class="dm-lightctl-slot"><span>${t("Saturazione", "Saturation")}</span><input class="dm-lightctl-range dm-lightctl-sat" type="range" min="0" max="100" step="1" value="${saturation}" data-dm-light-saturation aria-label="${t("Saturazione", "Saturation")}"></label>
        <label class="dm-lightctl-exact"><span>${t("Colore esatto", "Exact colour")}</span><input type="color" value="${esc(color)}" data-dm-light-hex aria-label="${t("Colore esatto", "Exact colour")}"></label>
      </section>` : "";
  const whiteBlock = view.tunable ? `<section class="dm-lightctl-block" data-block="white">
        <div class="dm-lightctl-block-head"><span>${t("Bianco", "White")}</span><b data-dm-light-kelvin-value>${kelvin} K</b></div>
        <input class="dm-lightctl-range dm-lightctl-kelvin" type="range" min="${view.minKelvin}" max="${view.maxKelvin}" step="50" value="${kelvin}" data-dm-light-kelvin aria-label="${t("Temperatura colore", "Colour temperature")}">
        <div class="dm-lightctl-presets">${KELVIN_PRESETS.filter((preset) => preset.kelvin >= view.minKelvin && preset.kelvin <= view.maxKelvin).map(
    (preset) => `<button type="button" data-dm-light-kelvin-preset="${preset.kelvin}" style="--dm-swatch:${kelvinToHex(preset.kelvin)}">${t(preset.it, preset.en)}</button>`
  ).join("")}</div>
      </section>` : "";
  const effectBlock = view.effects.length ? `<section class="dm-lightctl-block" data-block="effect">
        <div class="dm-lightctl-block-head"><span>${t("Effetto", "Effect")}</span></div>
        <select class="dm-lightctl-select" data-dm-light-effect aria-label="${t("Effetto", "Effect")}">${view.effects.map(
    (effect) => `<option value="${esc(effect)}" ${effect === view.effect ? "selected" : ""}>${esc(effect)}</option>`
  ).join("")}</select>
      </section>` : "";
  const plain = !view.dimmable && !view.colorful && !view.tunable && !view.effects.length ? `<p class="dm-lightctl-note">${view.domain === "light" ? t(
    "Questa luce dichiara solo acceso e spento: Home Assistant non espone né luminosità né colore.",
    "This light only reports on and off: Home Assistant exposes neither brightness nor colour."
  ) : t(
    "Questa luce è collegata a uno switch: accende e spegne soltanto.",
    "This light is wired to a switch: it only turns on and off."
  )}</p>` : "";
  return `<section class="dm-section-dialog dm-lightctl-dialog" role="dialog" aria-modal="true" aria-labelledby="dm-lightctl-title" style="--dm-light-color:${esc(color)};--dm-light-ink:${readableInk(color)};--dm-light-level:${view.on ? Math.max(12, level) : 0}%">
    <header><strong id="dm-lightctl-title">${view.domain === "light" ? "💡" : "🔌"} ${esc(view.name)}</strong><button type="button" data-close aria-label="${t("Chiudi", "Close")}">✕</button></header>
    <div class="dm-lightctl-body">
      <div class="dm-lightctl-hero">
        <span class="dm-lightctl-orb">${view.domain === "light" ? BULB : PLUG}</span>
        <span class="dm-lightctl-hero-text">
          <b data-dm-light-hero-state>${stateText(view)}</b>
          ${view.room ? `<small>${esc(view.room)}</small>` : ""}
        </span>
        ${view.comandabile === false ? `<span class="dm-lightctl-bloccata">🔒 ${esc(t("Solo lettura", "Read only"))}</span>` : `<button type="button" class="dm-lightctl-power" data-dm-light-power aria-pressed="${view.on}">${view.on ? t("Spegni", "Turn off") : t("Accendi", "Turn on")}</button>`}
      </div>
      ${view.comandabile === false ? `<p class="dm-lightctl-note">${t(
    "Questa presa è configurata come «si vede ma non si comanda»: la finestra la racconta, ma non la accende né la spegne.",
    "This socket is configured as shown but not controllable: this window reports it, it never switches it."
  )}</p>` : ""}
      ${view.available ? "" : `<p class="dm-lightctl-note">${t("Entità non disponibile in Home Assistant.", "Entity unavailable in Home Assistant.")}</p>`}
      ${brightness}${colorBlock}${whiteBlock}${effectBlock}${plain}
    </div>
  </section>`;
}
function bindControl(modal, id) {
  const current = () => viewOf(id);
  const onKey = (event) => {
    if (event.key === "Escape") close();
  };
  const close = () => {
    doc.removeEventListener("keydown", onKey, true);
    modal.remove();
  };
  doc.addEventListener("keydown", onKey, true);
  modal.__dmChiudi = close;
  modal.querySelector("[data-close]")?.addEventListener("click", close);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      close();
      return;
    }
    const swatch = event.target?.closest?.("[data-dm-light-color]");
    if (swatch) {
      const view = current();
      if (view) live(view, { hex: swatch.dataset.dmLightColor }, "hex", swatch.dataset.dmLightColor, { commit: true });
      return;
    }
    const brightnessPreset = event.target?.closest?.("[data-dm-light-brightness-preset]");
    if (brightnessPreset) {
      const view = current();
      const value = Number(brightnessPreset.dataset.dmLightBrightnessPreset);
      if (view) live(view, { brightnessPct: value }, "brightness", value, { commit: true });
      return;
    }
    const kelvinPreset = event.target?.closest?.("[data-dm-light-kelvin-preset]");
    if (kelvinPreset) {
      const view = current();
      const value = Number(kelvinPreset.dataset.dmLightKelvinPreset);
      if (view) live(view, { kelvin: value }, "kelvin", value, { commit: true });
      return;
    }
    if (event.target?.closest?.("[data-dm-light-power]")) {
      toggleLight(id);
      syncControl();
    }
  });
  const slide = (event, commit) => {
    const view = current();
    if (!view) return;
    const target = event.target;
    if (target?.matches?.("[data-dm-light-brightness]")) {
      const value = Number(target.value);
      if (value === 0) {
        releaseHolds(view.id);
        send(view, { power: false });
        sync();
        return;
      }
      live(view, { brightnessPct: value }, "brightness", value, { commit });
      return;
    }
    if (target?.matches?.("[data-dm-light-hue],[data-dm-light-saturation]")) {
      const hue = Number(modal.querySelector("[data-dm-light-hue]")?.value) || 0;
      const saturation = Number(modal.querySelector("[data-dm-light-saturation]")?.value) || 0;
      const hex = rgbToHex(hsvToRgb(hue, saturation, 100));
      live(view, { hex }, "hex", hex, { commit });
      return;
    }
    if (target?.matches?.("[data-dm-light-kelvin]")) {
      const value = Number(target.value);
      live(view, { kelvin: value }, "kelvin", value, { commit });
      return;
    }
    if (target?.matches?.("[data-dm-light-hex]")) {
      live(view, { hex: target.value }, "hex", target.value, { commit });
      return;
    }
    if (target?.matches?.("[data-dm-light-effect]")) {
      send(view, { effect: target.value, power: true });
    }
  };
  modal.addEventListener("input", (event) => slide(event, false));
  modal.addEventListener("change", (event) => slide(event, true));
}
function openLightControl(id) {
  if (!doc) return false;
  const view = lightViews().find((item) => item.id === clean(id)) || viewOf(id);
  if (!view) return false;
  const prima = controlNode();
  if (typeof prima?.__dmChiudi === "function") prima.__dmChiudi();
  else prima?.remove();
  const modal = doc.createElement("div");
  modal.id = CONTROL_ID;
  modal.className = "dm-section-modal dm-lightctl";
  modal.dataset.dmLightControl = view.id;
  modal.innerHTML = renderLightControlMarkup(view);
  doc.body.append(modal);
  bindControl(modal, view.id);
  syncControl();
  modal.querySelector("[data-close]")?.focus?.();
  return true;
}
function syncControl() {
  const modal = controlNode();
  if (!modal) return false;
  const view = viewOf(modal.dataset.dmLightControl);
  if (!view) return false;
  const dialog = modal.querySelector(".dm-lightctl-dialog");
  const level = cardLevel(view);
  const color = cardColor(view);
  dialog?.style?.setProperty("--dm-light-color", color);
  dialog?.style?.setProperty("--dm-light-ink", readableInk(color));
  dialog?.style?.setProperty("--dm-light-level", view.on ? `${Math.max(12, level)}%` : "0%");
  const hero = modal.querySelector("[data-dm-light-hero-state]");
  const text = stateText(view);
  if (hero && hero.textContent !== text) hero.textContent = text;
  const power = modal.querySelector("[data-dm-light-power]");
  if (power) {
    power.setAttribute("aria-pressed", String(view.on));
    const label = view.on ? t("Spegni", "Turn off") : t("Accendi", "Turn on");
    if (power.textContent !== label) power.textContent = label;
  }
  const write = (selector, value) => {
    const node = modal.querySelector(selector);
    if (node && doc.activeElement !== node) node.value = String(value);
  };
  write("[data-dm-light-brightness]", level);
  const percent = modal.querySelector("[data-dm-light-level]");
  if (percent) percent.textContent = `${level}%`;
  if (view.colorful) {
    const [hue, saturation] = hueFrom(view);
    write("[data-dm-light-hue]", hue);
    write("[data-dm-light-saturation]", saturation);
    write("[data-dm-light-hex]", color);
  }
  if (view.tunable) {
    const kelvin = heldValue(view.id, "kelvin") || view.kelvin;
    if (kelvin) {
      write("[data-dm-light-kelvin]", kelvin);
      const readout = modal.querySelector("[data-dm-light-kelvin-value]");
      if (readout) readout.textContent = `${kelvin} K`;
    }
  }
  return true;
}
function installListeners() {
  const list = listNode();
  if (!list || list.dataset.dmLightsBound === "true") return false;
  list.dataset.dmLightsBound = "true";
  list.addEventListener("click", (event) => {
    const card = event.target?.closest?.("[data-dm-light]");
    if (event.target?.closest?.("[data-dm-light-all]")) {
      allOff();
      return;
    }
    const room = event.target?.closest?.("[data-dm-light-room]");
    if (room) {
      setRoomPower(room.dataset.dmLightRoomName, room.dataset.dmLightRoom === "on");
      return;
    }
    if (!card) return;
    if (event.target?.closest?.("[data-dm-light-open]")) {
      openLightControl(card.dataset.dmLight);
      return;
    }
    if (event.target?.closest?.("[data-dm-light-toggle]")) toggleLight(card.dataset.dmLight);
  });
  const slide = (event, commit) => {
    const card = event.target?.closest?.("[data-dm-light]");
    if (!card || !event.target?.matches?.("[data-dm-light-brightness]")) return;
    const view = viewOf(card.dataset.dmLight);
    if (!view) return;
    const value = Number(event.target.value);
    if (value === 0) {
      releaseHolds(view.id);
      send(view, { power: false });
      sync();
      return;
    }
    live(view, { brightnessPct: value }, "brightness", value, { commit });
  };
  list.addEventListener("input", (event) => slide(event, false));
  list.addEventListener("change", (event) => slide(event, true));
  return true;
}
function installOwners() {
  const open = root.apriGestioneLuci;
  if (typeof open === "function" && !open[MARKER]) {
    let ownedOpen = function(...args) {
      const result = open.apply(this, args);
      installListeners();
      paint();
      return result;
    };
    ownedOpen[MARKER] = true;
    ownedOpen.__dmPrevious = open;
    root.apriGestioneLuci = ownedOpen;
  }
  const update = root.updateGestioneLuci;
  if (typeof update !== "function" || !update[MARKER]) {
    let ownedUpdate = function() {
      installListeners();
      return sync();
    };
    ownedUpdate[MARKER] = true;
    if (typeof update === "function") ownedUpdate.__dmPrevious = update;
    root.updateGestioneLuci = ownedUpdate;
  }
  root.dmOpenLightControl = openLightControl;
  return true;
}
function installStyles() {
  installStyle(
    STYLE_ID,
    `
    /* The popup cards keep every legacy .lgx- class, so the base skin still
       paints them; what changes here is that the colour is the lamp's own
       instead of a fixed amber, and that a dimmer has a track. */
    #details-list .dm-lightx-bar{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;flex-wrap:wrap!important}
    #details-list .dm-lightx-room{display:flex!important;align-items:center!important;gap:9px!important;margin:14px 4px 8px!important}
    #details-list .dm-lightx-room:first-of-type{margin-top:2px!important}
    #details-list .dm-lightx-room .lgx-zona{margin:0!important;flex:0 1 auto!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
    #details-list .dm-lightx-room-count{flex:0 0 auto!important;padding:2px 9px!important;border:1px solid var(--card-border,rgba(148,163,184,.32))!important;border-radius:999px!important;font-size:10px!important;font-weight:800!important;letter-spacing:.6px!important;color:var(--text-dim,#94a3b8)!important}
    #details-list .dm-lightx-room-btn{margin-left:auto!important;flex:0 0 auto!important;padding:6px 13px!important;border:1px solid var(--card-border,rgba(148,163,184,.32))!important;border-radius:999px!important;background:transparent!important;color:var(--text-dim,#94a3b8)!important;font-size:10px!important;font-weight:800!important;letter-spacing:.7px!important;text-transform:uppercase!important;cursor:pointer!important}
    #details-list .dm-lightx-room-btn:active{transform:scale(.96)!important}
    #details-list .dm-lightx-floor{opacity:.7!important;font-size:12px!important;letter-spacing:1.2px!important}
    #details-list .dm-lightx-empty{padding:18px 4px!important;color:var(--text-dim,#94a3b8)!important;font-size:12.5px!important;font-weight:600!important;line-height:1.5!important}

    #details-list .dm-lightx-card{display:grid!important;gap:8px!important;padding:0!important;cursor:default!important}
    #details-list .dm-lightx-card:hover{transform:none!important}
    #details-list .dm-lightx-card:active{transform:none!important}
    #details-list .dm-lightx-card[data-dm-light-available="false"]{opacity:.55!important}
    /* The glow, the border and the LED all read the lamp's own colour. */
    #details-list .dm-lightx-card.is-on{border-color:color-mix(in srgb,var(--dm-light-color,#f59e0b) 55%,transparent)!important;box-shadow:0 6px 22px color-mix(in srgb,var(--dm-light-color,#f59e0b) 22%,transparent)!important}
    #details-list .dm-lightx-card.is-on .lgx-glow{background:radial-gradient(circle at 22% 20%,color-mix(in srgb,var(--dm-light-color,#f59e0b) 30%,transparent) 0%,transparent 64%)!important}
    #details-list .dm-lightx-card.is-on .lgx-led{background:var(--dm-light-color,#f59e0b)!important;box-shadow:0 0 10px color-mix(in srgb,var(--dm-light-color,#f59e0b) 70%,transparent)!important}
    #details-list .dm-lightx-card.is-on .dm-lightx-orb{background:radial-gradient(circle at 38% 32%,color-mix(in srgb,var(--dm-light-color,#f59e0b) 25%,#fff),var(--dm-light-color,#f59e0b))!important;color:var(--dm-light-ink,#0f172a)!important;box-shadow:0 3px 12px color-mix(in srgb,var(--dm-light-color,#f59e0b) 45%,transparent)!important}
    #details-list .dm-lightx-card.is-on .lgx-state{color:color-mix(in srgb,var(--dm-light-color,#f59e0b) 60%,var(--text,#0f172a))!important}

    /* Il corpo della tessera **non accende**.
     *
     * Prima era tutto un tasto: il disegno, il nome, la stanza, la scritta
     * sotto — dovunque si toccasse, la luce cambiava. Su una parete di dieci
     * luci vuol dire accenderne una ogni volta che si scorre la pagina col
     * dito, o che si legge da vicino quale sia quale. «Non avere tutto il
     * rettangolo completo che dove premi accende.»
     *
     * Adesso quello che accende e' il pallino a destra, e basta: e' gia' lui
     * a dire se la luce e' accesa, ed e' il posto dove uno lo cerca. Il resto
     * della tessera si legge e si tocca senza conseguenze. */
    #details-list .dm-lightx-main{display:grid!important;gap:1px!important;box-sizing:border-box!important;width:100%!important;margin:0!important;padding:12px 12px 4px!important;border:0!important;border-radius:18px 18px 0 0!important;background:transparent!important;color:inherit!important;font:inherit!important;text-align:left!important;-webkit-tap-highlight-color:transparent!important}

    /* Il pallino: quello che si vede resta di dieci punti — e' una spia, non
     * un bottone da premere col pollice — ma quello che si **tocca** e' un
     * tondo di trentotto, disegnato intorno e invisibile. Dieci punti su un
     * telefono non si prendono. */
    #details-list .lgx-led{position:relative!important;box-sizing:content-box!important;padding:0!important;border:0!important;background:#e2e8f0;cursor:pointer!important;-webkit-tap-highlight-color:transparent!important}
    #details-list .lgx-led::after{content:''!important;position:absolute!important;inset:-14px!important;border-radius:50%!important}
    #details-list .lgx-led:active{transform:scale(.85)!important}
    #details-list .lgx-led:focus-visible{outline:2px solid var(--dm-light-color,#f59e0b)!important;outline-offset:3px!important}
    #details-list .dm-lightx-main .lgx-row-top{display:flex!important;align-items:center!important;gap:8px!important;margin-bottom:10px!important}
    #details-list .dm-lightx-main .lgx-orb{display:flex!important;align-items:center!important;justify-content:center!important}
    #details-list .dm-lightx-badges{display:flex!important;flex-wrap:wrap!important;gap:4px!important;margin-left:auto!important}
    #details-list .dm-lightx-badge{padding:2px 6px!important;border-radius:999px!important;font-size:8.5px!important;font-weight:900!important;letter-spacing:.6px!important;background:color-mix(in srgb,var(--dm-light-color,#f59e0b) 16%,transparent)!important;color:color-mix(in srgb,var(--dm-light-color,#f59e0b) 55%,var(--text,#0f172a))!important;border:1px solid color-mix(in srgb,var(--dm-light-color,#f59e0b) 26%,transparent)!important}
    #details-list .dm-lightx-badge[data-kind="switch"]{background:rgba(148,163,184,.14)!important;color:var(--text-dim,#64748b)!important;border-color:rgba(148,163,184,.3)!important}

    #details-list .dm-lightx-tools{display:flex!important;align-items:center!important;gap:8px!important;padding:0 12px 11px!important}
    #details-list .dm-lightx-dim{display:grid!important;flex:1 1 auto!important;min-width:0!important;gap:2px!important}
    #details-list .dm-lightx-dim-lbl{font-size:8.5px!important;font-weight:800!important;letter-spacing:.7px!important;text-transform:uppercase!important;color:var(--text-dim,#94a3b8)!important}
    #details-list .dm-lightx-tune{display:grid!important;place-items:center!important;flex:0 0 auto!important;width:36px!important;height:36px!important;padding:0!important;border:1px solid var(--card-border,rgba(148,163,184,.3))!important;border-radius:12px!important;background:transparent!important;color:var(--text-dim,#94a3b8)!important;cursor:pointer!important}
    #details-list .dm-lightx-card.is-on .dm-lightx-tune{border-color:color-mix(in srgb,var(--dm-light-color,#f59e0b) 40%,transparent)!important;color:color-mix(in srgb,var(--dm-light-color,#f59e0b) 60%,var(--text,#0f172a))!important}
    #details-list .dm-lightx-tune svg{width:19px!important;height:19px!important}
    #details-list .dm-lightx-tune:active{transform:scale(.94)!important}

    /* One track shape for the card dimmer and for every slider in the sheet:
       the filled part is the light's colour, the rest is the empty groove. */
    #details-list .dm-lightx-range,.dm-lightctl .dm-lightctl-range{box-sizing:border-box!important;width:100%!important;height:26px!important;margin:0!important;padding:0!important;border:0!important;appearance:none!important;-webkit-appearance:none!important;background:transparent!important;cursor:pointer!important;touch-action:pan-y!important}
    #details-list .dm-lightx-range::-webkit-slider-runnable-track,.dm-lightctl .dm-lightctl-range::-webkit-slider-runnable-track{height:12px;border-radius:999px;background:linear-gradient(90deg,var(--dm-light-color,#f59e0b) 0 var(--dm-light-level,0%),rgba(148,163,184,.24) var(--dm-light-level,0%) 100%)}
    #details-list .dm-lightx-range::-moz-range-track,.dm-lightctl .dm-lightctl-range::-moz-range-track{height:12px;border-radius:999px;background:linear-gradient(90deg,var(--dm-light-color,#f59e0b) 0 var(--dm-light-level,0%),rgba(148,163,184,.24) var(--dm-light-level,0%) 100%)}
    #details-list .dm-lightx-range::-webkit-slider-thumb,.dm-lightctl .dm-lightctl-range::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;margin-top:-4px;border-radius:50%;border:2px solid #fff;background:var(--dm-light-color,#f59e0b);box-shadow:0 2px 6px rgba(15,23,42,.32)}
    #details-list .dm-lightx-range::-moz-range-thumb,.dm-lightctl .dm-lightctl-range::-moz-range-thumb{width:20px;height:20px;border-radius:50%;border:2px solid #fff;background:var(--dm-light-color,#f59e0b);box-shadow:0 2px 6px rgba(15,23,42,.32)}

    /* The control sheet reuses the canonical modal shell owned by
       editor-contracts-section.js; only its own height and inner blocks are
       declared here, so the two do not compete over the same rules. */
    .dm-lightctl .dm-lightctl-dialog{height:auto!important;max-height:min(760px,calc(100dvh - 32px))!important;grid-template-rows:auto minmax(0,1fr)!important}
    .dm-lightctl .dm-lightctl-body{min-height:0!important;overflow:auto!important;display:grid!important;align-content:start!important;gap:14px!important;padding:18px 20px 22px!important}
    .dm-lightctl .dm-lightctl-hero{display:flex!important;align-items:center!important;gap:14px!important;padding:14px!important;border:1px solid color-mix(in srgb,var(--dm-light-color,#f59e0b) 30%,var(--divider-color,#e2e8f0))!important;border-radius:20px!important;background:radial-gradient(120% 100% at 0% 0%,color-mix(in srgb,var(--dm-light-color,#f59e0b) 14%,transparent),transparent 70%)!important}
    .dm-lightctl .dm-lightctl-orb{display:grid!important;place-items:center!important;flex:0 0 auto!important;width:52px!important;height:52px!important;border-radius:50%!important;background:radial-gradient(circle at 38% 32%,color-mix(in srgb,var(--dm-light-color,#f59e0b) 25%,#fff),var(--dm-light-color,#f59e0b))!important;color:var(--dm-light-ink,#0f172a)!important;box-shadow:0 6px 18px color-mix(in srgb,var(--dm-light-color,#f59e0b) 40%,transparent)!important}
    .dm-lightctl .dm-lightctl-orb svg{width:26px!important;height:26px!important}
    .dm-lightctl .dm-lightctl-hero-text{display:grid!important;gap:2px!important;flex:1 1 auto!important;min-width:0!important}
    .dm-lightctl .dm-lightctl-hero-text b{font-size:14px!important;font-weight:900!important;letter-spacing:.6px!important}
    .dm-lightctl .dm-lightctl-hero-text small{font-size:11px!important;color:var(--secondary-text-color,#64748b)!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
    .dm-lightctl .dm-lightctl-bloccata{flex:0 0 auto!important;display:inline-flex!important;align-items:center!important;gap:6px!important;padding:11px 16px!important;border-radius:14px!important;border:1px dashed var(--card-border,#cbd5e1)!important;color:var(--text-dim,#64748b)!important;font-size:11px!important;font-weight:900!important;letter-spacing:.6px!important;text-transform:uppercase!important}
    .dm-lightctl .dm-lightctl-power{flex:0 0 auto!important;padding:11px 18px!important;border:0!important;border-radius:14px!important;background:var(--dm-light-color,#f59e0b)!important;color:var(--dm-light-ink,#0f172a)!important;font-size:12px!important;font-weight:900!important;letter-spacing:.6px!important;text-transform:uppercase!important;cursor:pointer!important}
    .dm-lightctl .dm-lightctl-power[aria-pressed="false"]{background:var(--secondary-background-color,#f1f5f9)!important;color:var(--secondary-text-color,#64748b)!important}
    .dm-lightctl .dm-lightctl-block{display:grid!important;gap:10px!important;padding:14px!important;border:1px solid var(--divider-color,#e2e8f0)!important;border-radius:18px!important}
    .dm-lightctl .dm-lightctl-block-head{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;font-size:11px!important;font-weight:900!important;letter-spacing:.9px!important;text-transform:uppercase!important;color:var(--secondary-text-color,#64748b)!important}
    .dm-lightctl .dm-lightctl-block-head b{font-size:14px!important;color:var(--text,#0f172a)!important}
    .dm-lightctl .dm-lightctl-preview{width:26px!important;height:26px!important;border-radius:50%!important;border:2px solid #fff!important;background:var(--dm-light-color,#f59e0b)!important;box-shadow:0 2px 8px rgba(15,23,42,.24)!important}
    .dm-lightctl .dm-lightctl-presets{display:flex!important;flex-wrap:wrap!important;gap:8px!important}
    .dm-lightctl .dm-lightctl-presets button{flex:1 1 auto!important;min-height:38px!important;padding:8px 12px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:12px!important;background:var(--secondary-background-color,#f8fafc)!important;color:inherit!important;font-size:11.5px!important;font-weight:800!important;cursor:pointer!important}
    .dm-lightctl .dm-lightctl-presets button[data-dm-light-kelvin-preset]{border-left:6px solid var(--dm-swatch,#fff)!important}
    .dm-lightctl .dm-lightctl-swatches{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr))!important;gap:8px!important}
    .dm-lightctl .dm-lightctl-swatch{aspect-ratio:1!important;min-height:34px!important;padding:0!important;border:2px solid #fff!important;border-radius:50%!important;background:var(--dm-swatch,#fff)!important;box-shadow:0 2px 8px rgba(15,23,42,.2)!important;cursor:pointer!important}
    .dm-lightctl .dm-lightctl-swatch:active{transform:scale(.92)!important}
    .dm-lightctl .dm-lightctl-slot{display:grid!important;gap:2px!important}
    .dm-lightctl .dm-lightctl-slot>span{font-size:10.5px!important;font-weight:800!important;letter-spacing:.6px!important;text-transform:uppercase!important;color:var(--secondary-text-color,#64748b)!important}
    .dm-lightctl .dm-lightctl-hue::-webkit-slider-runnable-track{background:linear-gradient(90deg,#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000)!important}
    .dm-lightctl .dm-lightctl-hue::-moz-range-track{background:linear-gradient(90deg,#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000)!important}
    .dm-lightctl .dm-lightctl-sat::-webkit-slider-runnable-track{background:linear-gradient(90deg,#ffffff,var(--dm-light-color,#f59e0b))!important}
    .dm-lightctl .dm-lightctl-sat::-moz-range-track{background:linear-gradient(90deg,#ffffff,var(--dm-light-color,#f59e0b))!important}
    .dm-lightctl .dm-lightctl-kelvin::-webkit-slider-runnable-track{background:linear-gradient(90deg,#ffb46b,#ffd7ae,#fff6ec,#f2f6ff,#cfe0ff)!important}
    .dm-lightctl .dm-lightctl-kelvin::-moz-range-track{background:linear-gradient(90deg,#ffb46b,#ffd7ae,#fff6ec,#f2f6ff,#cfe0ff)!important}
    .dm-lightctl .dm-lightctl-exact{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;font-size:10.5px!important;font-weight:800!important;letter-spacing:.6px!important;text-transform:uppercase!important;color:var(--secondary-text-color,#64748b)!important}
    .dm-lightctl .dm-lightctl-exact input{width:56px!important;height:38px!important;padding:2px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:12px!important;background:transparent!important;cursor:pointer!important}
    .dm-lightctl .dm-lightctl-select{box-sizing:border-box!important;width:100%!important;min-height:44px!important;padding:10px 12px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:13px!important;background:var(--ha-card-background,var(--card-bg,#fff))!important;color:inherit!important}
    .dm-lightctl .dm-lightctl-note{margin:0!important;color:var(--secondary-text-color,#64748b)!important;font-size:12px!important;font-weight:600!important;line-height:1.5!important}

    @media(max-width:560px){
      #details-list .dm-lightx-main{padding:11px 11px 4px!important}
      #details-list .dm-lightx-tools{padding:0 11px 10px!important}
      .dm-lightctl .dm-lightctl-hero{flex-wrap:wrap!important}
      .dm-lightctl .dm-lightctl-power{flex:1 1 100%!important}
      .dm-lightctl .dm-lightctl-swatches{grid-template-columns:repeat(6,minmax(0,1fr))!important}
    }
  `
  );
}
function installLightsSceneSection() {
  if (!doc) return;
  installStyles();
  installOwners();
  installListeners();
  if (!state.listeners) {
    state.listeners = true;
    for (const eventName of [
      "dashboardmodern:legacy-ready",
      "dashboardmodern:runtime-ready",
      "dashboardmodern:persistence-restored"
    ]) {
      root.addEventListener?.(eventName, () => {
        installOwners();
        installListeners();
      });
    }
    root.addEventListener?.("dashboardmodern:state-changed", () => {
      if (controlNode() || popupOurs() && listNode()?.querySelector("[data-dm-light]")) sync();
    });
  }
  state.installed = true;
}
if (doc?.readyState === "loading") {
  doc.addEventListener("DOMContentLoaded", installLightsSceneSection, { once: true });
} else {
  senzaCadere(installLightsSceneSection);
}

// src/sections/lights-page-section.js
var KEY2 = "__DASHBOARDMODERN_LIGHTS_PAGE__";
var state2 = root[KEY2] ||= {
  installed: false,
  frame: 0,
  signature: "",
  holds: /* @__PURE__ */ new Map(),
  live: 0,
  liveAt: 0
};
var LIGHTS_PAGE_ID = "page-luci";
var LIGHTS_TAB = "luci";
var HOLD_MS2 = 6e3;
var LIVE_MS2 = 320;
function heldValue2(id, field) {
  const hold = state2.holds.get(`${id}:${field}`);
  if (!hold) return null;
  if (hold.expires <= Date.now()) {
    state2.holds.delete(`${id}:${field}`);
    return null;
  }
  return hold.value;
}
function holdValue2(id, field, value) {
  state2.holds.set(`${id}:${field}`, { value, expires: Date.now() + HOLD_MS2 });
}
function releaseHolds2(id) {
  for (const key of [...state2.holds.keys()]) {
    if (key.startsWith(`${id}:`)) state2.holds.delete(key);
  }
}
function pageLightGroups() {
  const names = readJson("cd_luci", {});
  const states2 = allStates();
  const seen = /* @__PURE__ */ new Set();
  const groups = [];
  for (const group of configuredLightGroups()) {
    const views = [];
    for (const id of group.entities) {
      if (seen.has(id)) continue;
      seen.add(id);
      views.push(
        lightView(id, {
          name: names[id],
          state: states2[id],
          room: group.room,
          comandabile: siComanda(id)
        })
      );
    }
    if (views.length) groups.push({ room: group.room, views });
  }
  const monitored = root.cdLightList?.();
  const extra = [];
  for (const id of Array.isArray(monitored) ? monitored.map(clean) : []) {
    if (!id.includes(".") || seen.has(id)) continue;
    seen.add(id);
    const room = t("Altre zone", "Other areas");
    extra.push(
      lightView(id, { name: names[id], state: states2[id], room, comandabile: siComanda(id) })
    );
  }
  if (extra.length) groups.push({ room: t("Altre zone", "Other areas"), views: extra });
  return groups;
}
function groupViews(groups) {
  return groups.flatMap((group) => group.views);
}
function cardColor2(view) {
  const hex = heldValue2(view.id, "hex");
  if (hex && view.on) return hex;
  const kelvin = heldValue2(view.id, "kelvin");
  if (kelvin && view.on) return kelvinToHex(kelvin);
  return lightColorHex(view);
}
function cardLevel2(view) {
  if (!view.on) return 0;
  const held = heldValue2(view.id, "brightness");
  if (held != null) return held;
  return view.brightness == null ? 100 : view.brightness;
}
function stateText2(view) {
  if (!view.available) return t("NON DISPONIBILE", "UNAVAILABLE");
  if (!view.on) return t("SPENTA", "OFF");
  const level = cardLevel2(view);
  return view.dimmable ? `${t("ACCESA", "ON")} · ${level}%` : t("ACCESA", "ON");
}
function capabilityBadge(view) {
  if (view.domain !== "light") return { kind: "switch", label: "SWITCH" };
  if (view.colorful) return { kind: "rgb", label: "RGB" };
  if (view.tunable) return { kind: "white", label: t("BIANCO", "WHITE") };
  if (view.dimmable) return { kind: "dim", label: t("DIMMER", "DIMMER") };
  return null;
}
var BULB2 = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1h6c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2Z"/></svg>`;
var PLUG2 = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-6 6 6 6 0 0 1-6-6V8ZM12 17v5"/></svg>`;
var SLIDERS2 = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg>`;
function pageSummaryMarkup(summary) {
  if (!summary.on) return `<span>${t("Tutte spente", "All off")}</span>`;
  const word = summary.on === 1 ? t("accesa", "on") : t("accese", "on");
  return `<b>${summary.on}/${summary.total}</b><span>${word}</span>`;
}
function renderLightsHeroMarkup(views) {
  const summary = lightSummary(views);
  return `<section class="dm-lucip-hero" role="group" aria-label="${esc(t("Luci", "Lights"))}">
    <div class="dm-lucip-kpi">
      <span>${esc(t("Stato", "State"))}</span>
      <span class="dm-lucip-count ${summary.on ? "is-on" : ""}" data-dm-lucip-summary>${pageSummaryMarkup(summary)}</span>
    </div>
    <div class="dm-lucip-bulk">
      <button type="button" data-dm-lucip-all="on">💡 ${esc(t("Accendi tutte", "Turn all on"))}</button>
      <span class="dm-lucip-bulk-div" aria-hidden="true"></span>
      <button type="button" data-dm-lucip-all="off">${esc(t("Spegni tutte", "Turn all off"))}</button>
    </div>
  </section>`;
}
function cardConImmagineMarkup(view) {
  const color = cardColor2(view);
  const bloccata = view.comandabile === false;
  const levetta = bloccata ? "" : `<button type="button" class="dm-rq-int" data-dm-lucip-toggle aria-pressed="${view.on}" aria-label="${t("Interruttore di", "Switch for")} ${esc(view.name)}"><i></i></button>`;
  const consumo = view.consumo ? `<span class="dm-rq-val" data-kind="consumo">${esc(view.consumo)}</span>` : "";
  return riquadroConImmagineMarkup({
    immagine: view.immagine,
    nome: view.name,
    stato: stateText2(view),
    acceso: false,
    accento: coloreDelSegno(color),
    destra: levetta,
    tag: "article",
    classi: `dm-lucip-rq ${view.on ? "is-on" : ""}`,
    attributi: `data-dm-lucip="${esc(view.id)}" data-dm-lucip-available="${view.available}" data-dm-lucip-comandabile="${!bloccata}"${bloccata ? " data-dm-lucip-open" : ""}`,
    extraStato: consumo,
    attributiStato: "data-dm-lucip-state"
  });
}
function pageCardMarkup(view) {
  if (immaginePulita(view?.immagine)) return cardConImmagineMarkup(view);
  const badge = capabilityBadge(view);
  const level = cardLevel2(view);
  const color = cardColor2(view);
  const dimmer = view.dimmable ? `<label class="dm-lucip-dim"><span class="dm-lucip-dim-head"><span>${t("Luminosità", "Brightness")}</span><b data-dm-lucip-level>${view.on ? `${level}%` : "—"}</b></span><input class="dm-lucip-range" type="range" min="0" max="100" step="1" value="${level}" data-dm-lucip-brightness aria-label="${t("Luminosità", "Brightness")} ${esc(view.name)}"></label>` : "";
  const tools = view.colorful || view.tunable || view.effects.length ? `<button type="button" class="dm-lucip-tune" data-dm-lucip-open aria-label="${t("Controlli di", "Controls for")} ${esc(view.name)}">${SLIDERS2}</button>` : "";
  const bloccata = view.comandabile === false;
  return `<article class="dm-lucip-card ${view.on ? "is-on" : ""}" data-dm-lucip="${esc(view.id)}" data-dm-disp-nome="${esc(view.name)}" data-dm-lucip-available="${view.available}" data-dm-lucip-comandabile="${!bloccata}" style="--dm-light-color:${esc(color)};--dm-light-segno:${esc(coloreDelSegno(color))};--dm-light-ink:${readableInk(color)};--dm-light-level:${view.on ? Math.max(12, level) : 0}%">
    <span class="dm-lucip-glow" aria-hidden="true"></span>
    ${/* Il corpo della tessera **non accende piu'**.
   *
   * Prima era tutto un tasto: il disegno, il nome, lo stato, i cartellini
   * — dovunque si toccasse, la luce cambiava. Su una pagina di venti luci
   * vuol dire accenderne una ogni volta che si scorre col dito o che ci si
   * avvicina per leggere quale sia quale. «Non avere tutto il rettangolo
   * completo che dove premi accende.»
   *
   * Quello che accende e' la levetta a destra, e basta: e' gia' lei a dire
   * se la luce e' accesa, ed e' li' che uno la cerca.
   *
   * Con un'eccezione, che c'era gia' e resta: una luce che si guarda e
   * basta la levetta non ce l'ha proprio, e allora il corpo torna un tasto
   * — ma apre le informazioni, non accende. «Puoi mettere un popup che
   * apre piu' informazioni, ma mai accendere o spegnere.» */
  bloccata ? `<button type="button" class="dm-lucip-main" data-dm-lucip-open title="${esc(t("Si vede ma non si comanda", "Shown but not controllable"))}">` : `<div class="dm-lucip-main">`}
      <span class="dm-lucip-orb" aria-hidden="true">${view.domain === "light" ? BULB2 : PLUG2}</span>
      <span class="dm-lucip-title">
        <strong>${esc(view.name)}</strong>
        <span class="dm-lucip-meta">
          <small class="dm-lucip-state" data-dm-lucip-state>${stateText2(view)}</small>
          ${view.consumo ? `<span class="dm-lucip-badge" data-kind="consumo">⚡ ${esc(view.consumo)}</span>` : ""}
          ${bloccata ? `<span class="dm-lucip-badge" data-kind="bloccata">🔒 ${esc(t("Solo lettura", "Read only"))}</span>` : ""}
          ${badge ? `<span class="dm-lucip-badge" data-kind="${badge.kind}">${badge.label}</span>` : ""}
        </span>
      </span>
      ${bloccata ? "" : `<button
              type="button"
              class="dm-lucip-led"
              data-dm-lucip-toggle
              aria-pressed="${view.on}"
              aria-label="${t("Interruttore di", "Switch for")} ${esc(view.name)}"
            ></button>`}
    ${bloccata ? "</button>" : "</div>"}
    ${dimmer || tools ? `<div class="dm-lucip-tools">${dimmer}${tools}</div>` : ""}
  </article>`;
}
function roomMarkup(group) {
  const summary = lightSummary(group.views);
  const action = summary.on ? "off" : "on";
  const label = summary.on ? t("Spegni", "All off") : t("Accendi", "All on");
  return `<div class="dm-lucip-room" data-dm-lucip-group="${esc(group.room)}" role="heading" aria-level="3">
      <span class="dm-lucip-room-name">${esc(group.room.toUpperCase())}</span>
      <span class="dm-lucip-room-count" data-on="${summary.on > 0}">${summary.on}/${summary.total}</span>
      <button type="button" class="dm-lucip-room-btn" data-dm-lucip-room="${action}" data-dm-lucip-room-name="${esc(group.room)}">${label}</button>
    </div>
    <div class="dm-lucip-grid" data-dm-blocco="zona-${esc(slugDellaZona(group.room))}" data-dm-disp-nome="${esc(group.room)}">${group.views.map((view) => pageCardMarkup(view)).join("")}</div>`;
}
function slugDellaZona(nome) {
  return String(nome || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "zona";
}
function renderLightsPageMarkup(groups) {
  const views = groupViews(groups);
  if (!views.length) {
    return `<div class="ed-empty dm-lucip-empty">${t("Nessuna luce configurata.", "No configured lights.")}</div>`;
  }
  return `${renderLightsHeroMarkup(views)}${groups.map((group) => roomMarkup(group)).join("")}`;
}
function lastPage() {
  const pages = doc?.querySelectorAll?.(".page");
  return pages?.length ? pages[pages.length - 1] : null;
}
function ensureLightsPage() {
  if (!doc) return null;
  let page = doc.getElementById(LIGHTS_PAGE_ID);
  if (page) return page;
  const sorella = lastPage();
  if (!sorella?.parentElement) return null;
  page = doc.createElement("section");
  page.className = "page";
  page.id = LIGHTS_PAGE_ID;
  page.innerHTML = `<div class="dm-lucip-wrap" id="lucip-wrap"></div>`;
  sorella.after(page);
  return page;
}
function ensureLightsTab() {
  if (!doc) return null;
  let tab = doc.querySelector(`.tab[data-tab="${LIGHTS_TAB}"]`);
  if (tab) return tab;
  const nav = doc.querySelector("nav.tabs");
  if (!nav) return null;
  const before = nav.querySelector('.tab[data-tab="tapparelle"]') || nav.querySelector('.tab[data-tab="security"]') || nav.querySelector('.tab[data-tab="config"]');
  tab = doc.createElement("button");
  tab.className = "tab";
  tab.dataset.tab = LIGHTS_TAB;
  tab.id = `tab-${LIGHTS_TAB}`;
  tab.innerHTML = `<span class="icon">💡</span><span class="text">${esc(t("Luci", "Lights"))}</span>`;
  tab.addEventListener("click", () => {
    for (const node of doc.querySelectorAll(".tab")) node.classList.remove("active");
    for (const node of doc.querySelectorAll(".page")) node.classList.remove("active");
    tab.classList.add("active");
    ensureLightsPage()?.classList.add("active");
    root.scrollTo?.({ top: 0, behavior: "instant" });
    if (doc.documentElement) doc.documentElement.scrollTop = 0;
    if (doc.body) doc.body.scrollTop = 0;
    if (root.navigator?.vibrate) root.navigator.vibrate(5);
    schedule();
  });
  if (before) before.before(tab);
  else nav.append(tab);
  return tab;
}
function teachNavVisibility() {
  const previous = root.cdNavVisMap;
  if (typeof previous !== "function" || previous.__dmLightsPage) return;
  const wrapped = function cdNavVisMap(...args) {
    const map = previous.apply(this, args) || {};
    return { ...map, [LIGHTS_TAB]: LIGHTS_TAB };
  };
  Object.assign(wrapped, previous);
  wrapped.__dmLightsPage = true;
  wrapped.__dmPrevious = previous;
  root.cdNavVisMap = wrapped;
}
function wrapNode() {
  return doc?.getElementById("lucip-wrap") || null;
}
function paint2() {
  const page = ensureLightsPage();
  const wrap = wrapNode();
  if (!wrap) return false;
  if (!page.classList.contains("active")) return true;
  const groups = pageLightGroups();
  const views = groupViews(groups);
  const signature = lightsSignature(views);
  if (state2.signature !== signature || !wrap.querySelector("[data-dm-lucip]")) {
    state2.signature = signature;
    const scrollTop = wrap.scrollTop;
    wrap.innerHTML = renderLightsPageMarkup(groups);
    wrap.scrollTop = scrollTop;
    return true;
  }
  syncValues(wrap, groups, views);
  return true;
}
function riallineaLeCardDelleLuci() {
  if (!doc || !planciaVisibile()) return 0;
  let quante = 0;
  for (const card of doc.querySelectorAll(".page.active [data-dm-lucip]")) {
    const entity = clean(card.getAttribute("data-dm-lucip"));
    const view = entity ? viewOf2(entity) : null;
    if (!view) continue;
    syncCard2(card, view);
    quante += 1;
  }
  return quante;
}
function syncCard2(card, view) {
  card.classList.toggle("is-on", view.on);
  card.dataset.dmLucipAvailable = String(view.available);
  const color = cardColor2(view);
  card.style.setProperty("--dm-light-color", color);
  card.style.setProperty("--dm-light-segno", coloreDelSegno(color));
  card.style.setProperty("--dm-light-ink", readableInk(color));
  const level = cardLevel2(view);
  card.style.setProperty("--dm-light-level", view.on ? `${Math.max(12, level)}%` : "0%");
  card.querySelector("[data-dm-lucip-toggle]")?.setAttribute("aria-pressed", String(view.on));
  const label = card.querySelector("[data-dm-lucip-state]");
  const text = stateText2(view);
  if (label && label.textContent !== text) label.textContent = text;
  const range = card.querySelector("[data-dm-lucip-brightness]");
  if (range && doc.activeElement !== range) range.value = String(level);
  const readout = card.querySelector("[data-dm-lucip-level]");
  if (readout) {
    const value = view.on ? `${level}%` : "—";
    if (readout.textContent !== value) readout.textContent = value;
  }
}
function syncValues(wrap, groups, views) {
  const byId = new Map(views.map((view) => [view.id, view]));
  for (const card of wrap.querySelectorAll("[data-dm-lucip]")) {
    const view = byId.get(card.dataset.dmLucip);
    if (view) syncCard2(card, view);
  }
  const byRoom = new Map(groups.map((group) => [group.room, group.views]));
  for (const heading of wrap.querySelectorAll("[data-dm-lucip-group]")) {
    const summary2 = lightSummary(byRoom.get(heading.dataset.dmLucipGroup) || []);
    const count = heading.querySelector(".dm-lucip-room-count");
    const text = `${summary2.on}/${summary2.total}`;
    if (count) {
      if (count.textContent !== text) count.textContent = text;
      count.dataset.on = String(summary2.on > 0);
    }
    const button = heading.querySelector("[data-dm-lucip-room]");
    if (button) {
      button.dataset.dmLucipRoom = summary2.on ? "off" : "on";
      const label = summary2.on ? t("Spegni", "All off") : t("Accendi", "All on");
      if (button.textContent !== label) button.textContent = label;
    }
  }
  const summary = lightSummary(views);
  const counter = wrap.querySelector("[data-dm-lucip-summary]");
  if (counter) {
    const markup = pageSummaryMarkup(summary);
    scriviSeCambia(counter, markup);
    counter.classList.toggle("is-on", summary.on > 0);
  }
}
function viewOf2(id) {
  const entity = clean(id);
  if (!entity) return null;
  const names = readJson("cd_luci", {});
  const stato = allStates()[entity];
  const view = lightView(entity, {
    name: names[entity],
    state: stato,
    comandabile: siComanda(entity)
  });
  const promesso = heldValue2(entity, "power");
  if (promesso == null || !view.available) return view;
  if (promesso === view.on) {
    releaseHolds2(entity);
    return view;
  }
  return { ...view, on: promesso };
}
function send2(view, change) {
  chiamaServizio(lightCommand(view, change));
}
function feedback2(pattern = 10) {
  try {
    root.navigator?.vibrate?.(pattern);
  } catch (_error) {
  }
}
function live2(view, change, field, value, { commit = false } = {}) {
  holdValue2(view.id, field, value);
  const card = wrapNode()?.querySelector(`[data-dm-lucip="${CSS.escape(view.id)}"]`);
  if (card) syncCard2(card, { ...view, on: value > 0, brightness: value });
  const now = Date.now();
  if (state2.live) {
    root.clearTimeout?.(state2.live);
    state2.live = 0;
  }
  if (commit || now - state2.liveAt >= LIVE_MS2) {
    state2.liveAt = now;
    send2(view, change);
  } else {
    state2.live = root.setTimeout?.(() => {
      state2.live = 0;
      state2.liveAt = Date.now();
      send2(view, change);
    }, LIVE_MS2);
  }
}
function toggleLight2(id) {
  const view = viewOf2(id);
  if (!view) return;
  const acceso2 = !view.on;
  feedback2();
  releaseHolds2(view.id);
  holdValue2(view.id, "power", acceso2);
  send2(view, { power: acceso2 });
  schedule();
  root.setTimeout?.(schedule, HOLD_MS2 + 60);
}
function setRoomPower2(room, on) {
  feedback2(15);
  const group = pageLightGroups().find((item) => item.room === room);
  for (const view of group?.views || []) {
    if (view.on === on || !view.available) continue;
    releaseHolds2(view.id);
    send2(view, { power: on });
  }
  schedule();
}
function setAllPower(on) {
  feedback2(15);
  for (const view of groupViews(pageLightGroups())) {
    if (view.on === on || !view.available) continue;
    releaseHolds2(view.id);
    send2(view, { power: on });
  }
  schedule();
}
function handleClick(event) {
  if (event.target?.closest?.("#lucip-wrap")) {
    const all = event.target?.closest?.("[data-dm-lucip-all]");
    if (all) {
      setAllPower(all.dataset.dmLucipAll === "on");
      return;
    }
    const room = event.target?.closest?.("[data-dm-lucip-room]");
    if (room) {
      setRoomPower2(room.dataset.dmLucipRoomName, room.dataset.dmLucipRoom === "on");
      return;
    }
  }
  const card = event.target?.closest?.("[data-dm-lucip]");
  if (!card) return;
  if (event.target?.closest?.("[data-dm-lucip-open]")) {
    openLightControl(card.dataset.dmLucip);
    return;
  }
  if (event.target?.closest?.("[data-dm-lucip-toggle]")) {
    const vista = viewOf2(card.dataset.dmLucip);
    if (vista?.comandabile === false) {
      openLightControl(card.dataset.dmLucip);
      return;
    }
    toggleLight2(card.dataset.dmLucip);
  }
}
function handleSlide(event, commit) {
  const card = event.target?.closest?.("[data-dm-lucip]");
  if (!card || !event.target?.matches?.("[data-dm-lucip-brightness]")) return;
  const view = viewOf2(card.dataset.dmLucip);
  if (!view) return;
  const value = Number(event.target.value);
  if (value === 0) {
    releaseHolds2(view.id);
    send2(view, { power: false });
    schedule();
    return;
  }
  live2(view, { brightnessPct: value }, "brightness", value, { commit });
}
function repaint() {
  state2.frame = 0;
  ensureLightsPage();
  teachNavVisibility();
  ensureLightsTab();
  paint2();
  riallineaLeCardDelleLuci();
}
function schedule() {
  if (state2.frame) return;
  state2.frame = root.requestAnimationFrame?.(repaint) || root.setTimeout?.(repaint, 0) || 0;
}
function installStyles2() {
  installStyle(
    "dm-lights-page-style",
    `
      /* La larghezza non se la sceglie questa sezione: sta in --dm-page-room e
       * tutte le pagine la seguono insieme. */
      /* La colonna e' dichiarata, e non e' un di piu'.
         Una griglia senza colonne se ne fa una implicita larga quanto il figlio
         piu' largo: qui il figlio piu' largo e' la testata, che tiene il
         riquadro dei conti e i due tasti «accendi tutte / spegni tutte»
         affiancati, e a 390 punti la sua larghezza naturale e' 387 dove ce ne
         sono 354. La pagina usciva di sedici pixel e si portava dietro tutte le
         card, che di quella colonna sono figlie. Misurato in un browser vero,
         pagina per pagina: «luci» scorreva di lato di 16px e nessun'altra
         sezione lo faceva. E' lo stesso guasto della card della Musica — anche
         li' una griglia senza colonne — e vale per tre pagine, perche' questo
         foglio lo portano Luci, Stanze e Prese. */
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-wrap{box-sizing:border-box;width:100%;max-width:var(--dm-page-room,none);margin:0 auto;padding:0 4px 18px;display:grid;grid-template-columns:minmax(0,1fr);gap:12px}

      /* La fascia in alto, nella forma di Clima e Tapparelle: la lettura a
       * sinistra, un solo controllo segmentato con i due comandi di casa. */
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-hero{display:flex;align-items:stretch;gap:10px;flex-wrap:wrap;margin:0 0 4px}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-kpi{display:flex;flex-direction:column;justify-content:center;gap:2px;min-width:110px;padding:10px 17px;border:1px solid var(--divider-color,#dbe4ee);border-radius:18px;background:var(--card-bg,#fff);box-shadow:0 12px 28px -22px rgba(15,23,42,.5)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-kpi>span{font-size:9px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;color:var(--secondary-text-color,#64748b)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-count{display:inline-flex;align-items:baseline;gap:6px;color:var(--text,#0f172a);font-size:17px;font-weight:900;letter-spacing:-.2px}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-count span{font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--secondary-text-color,#64748b)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-count.is-on b{color:#d97706}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-bulk{display:flex;align-items:stretch;flex:1 1 260px;border:1px solid var(--divider-color,#dbe4ee);border-radius:18px;background:var(--card-bg,#fff);box-shadow:0 12px 28px -22px rgba(15,23,42,.5);overflow:hidden}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-bulk button{flex:1 1 0;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 16px;border:0;background:transparent;cursor:pointer;font:inherit;font-size:12px;font-weight:800;letter-spacing:.5px;color:var(--secondary-text-color,#64748b);transition:color .25s ease,background .25s ease}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-bulk button[data-dm-lucip-all="on"]:hover{color:#b45309;background:color-mix(in srgb,#f59e0b 14%,transparent)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-bulk button[data-dm-lucip-all="off"]:hover{color:var(--text,#0f172a);background:color-mix(in srgb,#64748b 12%,transparent)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-bulk button:active{transform:scale(.97)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-bulk-div{width:1px;margin:9px 0;background:var(--divider-color,#dbe4ee)}

      /* L'intestazione di una stanza: nome, conto e comando di gruppo, con la
       * riga che chiude come sulle Tapparelle. */
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room{display:flex;align-items:center;gap:10px;margin:8px 2px 0;color:var(--secondary-text-color,#64748b);font-size:11px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room-name{flex:0 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room-count{flex:0 0 auto;padding:2px 9px;border:1px solid var(--divider-color,#dbe4ee);border-radius:999px;font-size:10px;letter-spacing:.6px;transition:color .25s ease,border-color .25s ease,background .25s ease}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room-count[data-on="true"]{color:#b45309;border-color:color-mix(in srgb,#f59e0b 45%,transparent);background:color-mix(in srgb,#f59e0b 12%,transparent)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room::after{content:"";flex:1 1 auto;height:1px;background:linear-gradient(90deg,var(--divider-color,#dbe4ee),transparent)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room-btn{order:9;flex:0 0 auto;padding:6px 13px;border:1px solid var(--divider-color,#dbe4ee);border-radius:999px;background:transparent;color:var(--secondary-text-color,#64748b);font-size:10px;font-weight:800;letter-spacing:.7px;text-transform:uppercase;cursor:pointer;transition:color .2s ease,border-color .2s ease}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room-btn:hover{color:var(--text,#0f172a);border-color:color-mix(in srgb,#f59e0b 45%,var(--divider-color,#dbe4ee))}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room-btn:active{transform:scale(.96)}

      /* auto-fill lasciava le colonne vuote in piedi: quattro luci su uno
       * schermo largo restavano quattro tessere strette a sinistra e mezzo
       * metro di bianco a destra. Con auto-fit le colonne vuote spariscono e
       * le card si allargano fino al tetto — oltre il quale una luce sola non
       * diventa un cartellone. */
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(288px,100%),1fr))}

      /* La card: la superficie, il bagliore, il bordo e il LED leggono il
       * colore della lampada stessa, mai un ambra fisso. */
      /* La card non e' una riga bianca: anche da spenta ha un respiro — un
       * velo di gradiente, l'angolo appena tinto, il binario in fondo — e da
       * accesa tutto prende il colore vero della lampada. */
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card{position:relative;display:grid;align-content:start;gap:0;overflow:hidden;border:1px solid var(--divider-color,#dbe4ee);border-radius:22px;background:radial-gradient(120% 90% at 100% 0%,color-mix(in srgb,#94a3b8 7%,transparent) 0%,transparent 55%),linear-gradient(180deg,var(--card-bg,#fff) 0%,color-mix(in srgb,#94a3b8 4%,var(--card-bg,#fff)) 100%);box-shadow:0 16px 32px -24px rgba(15,23,42,.45);transition:border-color .25s ease,box-shadow .25s ease,transform .15s ease}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card::after{content:"";position:absolute;left:0;right:0;bottom:0;height:3px;background:linear-gradient(90deg,color-mix(in srgb,var(--dm-light-segno,#f59e0b) 55%,transparent),transparent 70%);opacity:.25;transition:opacity .3s ease}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card.is-on::after{opacity:1}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card[data-dm-lucip-available="false"]{opacity:.55}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card.is-on{border-color:color-mix(in srgb,var(--dm-light-segno,#f59e0b) 55%,transparent);background:radial-gradient(120% 90% at 100% 0%,color-mix(in srgb,var(--dm-light-segno,#f59e0b) 16%,transparent) 0%,transparent 60%),linear-gradient(150deg,color-mix(in srgb,var(--dm-light-segno,#f59e0b) 9%,var(--card-bg,#fff)),var(--card-bg,#fff) 58%);box-shadow:0 8px 26px color-mix(in srgb,var(--dm-light-segno,#f59e0b) 24%,transparent)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-glow{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .3s ease}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card.is-on .dm-lucip-glow{opacity:1;background:radial-gradient(120% 90% at 14% 0%,color-mix(in srgb,var(--dm-light-segno,#f59e0b) 24%,transparent) 0%,transparent 62%)}

      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-main{position:relative;display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;margin:0;padding:14px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
      /* Il corpo si tocca solo dove apre qualcosa, cioe' sulle luci che si
       * guardano e basta: solo li' e' rimasto un tasto. */
      :is(#page-luci,#page-stanze,#page-prese) button.dm-lucip-main{cursor:pointer}
      :is(#page-luci,#page-stanze,#page-prese) button.dm-lucip-main:active{transform:scale(.985)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-orb{display:grid;place-items:center;flex:0 0 auto;width:50px;height:50px;border-radius:17px;background:linear-gradient(160deg,var(--secondary-background-color,#eef3f8),color-mix(in srgb,#94a3b8 14%,var(--secondary-background-color,#eef3f8)));color:var(--secondary-text-color,#94a3b8);box-shadow:inset 0 1px 0 rgba(255,255,255,.7),inset 0 -1px 2px rgba(15,23,42,.06);transition:background .3s ease,color .3s ease,box-shadow .3s ease,border-radius .3s ease}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-orb svg{width:26px;height:26px}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card.is-on .dm-lucip-orb{border-radius:50%;background:radial-gradient(circle at 38% 32%,color-mix(in srgb,var(--dm-light-color,#f59e0b) 25%,#fff),var(--dm-light-color,#f59e0b));color:var(--dm-light-ink,#0f172a);box-shadow:0 3px 16px color-mix(in srgb,var(--dm-light-segno,#f59e0b) 50%,transparent),inset 0 1px 0 rgba(255,255,255,.55),0 0 0 1px color-mix(in srgb,var(--dm-light-segno,#f59e0b) 30%,transparent)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-title{display:grid;gap:2px;min-width:0;flex:1 1 auto}
      /* «Lampadario C…» non dice quale lampadario e': il nome ha due righe
       * prima di arrendersi, e i trattini di «Salone - Faretti» sono un punto
       * dove andare a capo, non dove tagliare. */
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-title strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:15.5px;font-weight:900;line-height:1.22;letter-spacing:-.2px;overflow-wrap:anywhere}
      /* Stato e pastiglia stanno sotto il nome, non accanto: prima si
         dividevano la riga con lui, e «Lampadario grande del salone» finiva a
         due lettere per riga. Il nome adesso ha tutta la larghezza. */
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-meta{display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-state{font-size:9.5px;font-weight:800;letter-spacing:1px;text-transform:uppercase;white-space:nowrap;color:var(--secondary-text-color,#94a3b8)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card.is-on .dm-lucip-state{color:color-mix(in srgb,var(--dm-light-segno,#f59e0b) 60%,var(--text,#0f172a))}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-badge{flex:0 0 auto;padding:2px 7px;border-radius:999px;font-size:8.5px;font-weight:900;letter-spacing:.6px;background:color-mix(in srgb,var(--dm-light-segno,#f59e0b) 16%,transparent);color:color-mix(in srgb,var(--dm-light-segno,#f59e0b) 55%,var(--text,#0f172a));border:1px solid color-mix(in srgb,var(--dm-light-segno,#f59e0b) 26%,transparent)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-badge[data-kind="switch"]{background:rgba(148,163,184,.14);color:var(--secondary-text-color,#64748b);border-color:rgba(148,163,184,.3)}
      /* Una cosa che si guarda e basta. Il tasto resta dov'era — la riga non
         cambia forma sotto gli occhi di chi la conosce — ma non risponde al
         dito, non si illumina al passaggio, e il lucchetto lo dice. Il rifiuto
         vero sta nel motore: qui c'e' solo il modo di accorgersene prima di
         provarci. */
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-badge[data-kind="bloccata"]{background:rgba(148,163,184,.16);color:var(--secondary-text-color,#64748b);border-color:rgba(148,163,184,.34)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-badge[data-kind="consumo"]{background:rgba(245,158,11,.16);color:#b45309;border-color:rgba(245,158,11,.34);font-variant-numeric:tabular-nums}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card[data-dm-lucip-comandabile="false"] .dm-lucip-main{cursor:default}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card[data-dm-lucip-comandabile="false"] .dm-lucip-orb,
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card[data-dm-lucip-comandabile="false"] .dm-lucip-led{opacity:.5}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card[data-dm-lucip-comandabile="false"] .dm-lucip-main:hover,
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card[data-dm-lucip-comandabile="false"] .dm-lucip-main:active{transform:none;filter:none}
      /* Il puntino grigio diceva poco: al suo posto un interruttore a
       * pillola, con la manopola che scorre e si tinge del colore della
       * lampada. E' decorativo — il gesto resta il tocco sulla card — ma
       * racconta lo stato a colpo d'occhio. */
      /* La levetta: adesso e' lei l'interruttore, e quindi e' un tasto vero.
       * Quello che si vede resta di trentotto per ventidue; quello che si
       * tocca e' un po' piu' largo intorno, col ::before, perche' su un
       * telefono il dito arriva vicino e non preciso. Il ::after e' gia'
       * preso: e' la pallina che scorre. */
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-led{position:relative;flex:0 0 auto;width:38px;height:22px;padding:0;border:0;border-radius:999px;background:rgba(148,163,184,.28);box-shadow:inset 0 1px 3px rgba(15,23,42,.18);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .25s ease,box-shadow .25s ease}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-led::before{content:"";position:absolute;inset:-11px -8px;border-radius:999px}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-led:active{transform:scale(.94)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-led:focus-visible{outline:2px solid var(--dm-light-segno,#f59e0b);outline-offset:3px}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-led::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(15,23,42,.35);transition:transform .25s ease,background .25s ease}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card.is-on .dm-lucip-led{background:color-mix(in srgb,var(--dm-light-segno,#f59e0b) 75%,#fff);box-shadow:inset 0 1px 3px color-mix(in srgb,var(--dm-light-segno,#f59e0b) 40%,rgba(15,23,42,.2)),0 0 12px color-mix(in srgb,var(--dm-light-segno,#f59e0b) 45%,transparent)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card.is-on .dm-lucip-led::after{transform:translateX(16px)}

      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-tools{position:relative;display:flex;align-items:center;gap:10px;padding:0 14px 13px}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-dim{display:grid;flex:1 1 auto;min-width:0;gap:3px}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-dim-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:8.5px;font-weight:800;letter-spacing:.7px;text-transform:uppercase;color:var(--secondary-text-color,#94a3b8)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-dim-head b{font-size:11px;letter-spacing:.3px;color:var(--text,#0f172a);font-variant-numeric:tabular-nums}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card.is-on .dm-lucip-dim-head b{color:color-mix(in srgb,var(--dm-light-segno,#f59e0b) 60%,var(--text,#0f172a))}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-tune{display:grid;place-items:center;flex:0 0 auto;width:36px;height:36px;padding:0;border:1px solid var(--divider-color,#dbe4ee);border-radius:12px;background:transparent;color:var(--secondary-text-color,#94a3b8);cursor:pointer}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card.is-on .dm-lucip-tune{border-color:color-mix(in srgb,var(--dm-light-segno,#f59e0b) 40%,transparent);color:color-mix(in srgb,var(--dm-light-segno,#f59e0b) 60%,var(--text,#0f172a))}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-tune svg{width:19px;height:19px}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-tune:active{transform:scale(.94)}

      /* Il binario del dimmer: la parte piena e' il colore della lampada. */
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-range{box-sizing:border-box;width:100%;height:26px;margin:0;padding:0;border:0;appearance:none;-webkit-appearance:none;background:transparent;cursor:pointer;touch-action:pan-y}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-range::-webkit-slider-runnable-track{height:12px;border-radius:999px;background:linear-gradient(90deg,var(--dm-light-segno,#f59e0b) 0 var(--dm-light-level,0%),rgba(148,163,184,.24) var(--dm-light-level,0%) 100%)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-range::-moz-range-track{height:12px;border-radius:999px;background:linear-gradient(90deg,var(--dm-light-segno,#f59e0b) 0 var(--dm-light-level,0%),rgba(148,163,184,.24) var(--dm-light-level,0%) 100%)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-range::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;margin-top:-4px;border-radius:50%;border:2px solid #fff;background:var(--dm-light-segno,#f59e0b);box-shadow:0 2px 6px rgba(15,23,42,.32)}
      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-range::-moz-range-thumb{width:20px;height:20px;border-radius:50%;border:2px solid #fff;background:var(--dm-light-segno,#f59e0b);box-shadow:0 2px 6px rgba(15,23,42,.32)}

      :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-empty{color:var(--secondary-text-color,#94a3b8);font-size:12.5px;font-weight:600;line-height:1.5;padding:18px 4px}

      /* Da schermo largo la pagina cambia respiro, non impianto: la fascia in
       * alto smette di essere due bottoni lunghi mezzo metro, il comando della
       * stanza torna accanto al suo conteggio invece di finire all'altro capo
       * dello schermo, e la card si allarga quanto basta perche' il nome ci
       * stia davvero. */
      @media(min-width:900px){
        /* Da qui in su le tessere non stanno piu' su colonne fisse: crescono
         * fino a riempire la riga e si fermano a 384px, cosi' quattro luci
         * occupano la larghezza intera invece di lasciare mezzo metro di
         * bianco a destra, e una luce sola non diventa un cartellone. */
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-grid{display:flex;flex-wrap:wrap}
        /* Anche la card con l'immagine (.dm-lucip-rq, che la classe della
         * card non la porta): larga «100%», prendeva la fila intera — un
         * cartellone 16:9 largo tutto lo schermo. */
        :is(#page-luci,#page-stanze,#page-prese) :is(.dm-lucip-card,.dm-lucip-rq){flex:1 1 306px;max-width:396px}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-bulk{flex:0 1 560px}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-kpi{min-width:132px}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room{margin-top:14px}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room-btn{order:0}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-room::after{order:1}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-main{gap:14px;padding:16px}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-orb{width:54px;height:54px;border-radius:18px}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-orb svg{width:28px;height:28px}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-title strong{font-size:15.5px}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-tools{padding:0 16px 15px}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card:hover{transform:translateY(-2px);box-shadow:0 22px 40px -26px rgba(15,23,42,.55)}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card.is-on:hover{box-shadow:0 14px 34px color-mix(in srgb,var(--dm-light-segno,#f59e0b) 30%,transparent)}
      }
      @media(max-width:560px){
        /* «1fr» da solo ha per minimo il contenuto minimo, e il nome lungo di
           una luce non e' un minimo: si sceglie «minmax(0,1fr)», cosi' e' il
           nome ad accorciarsi e non la colonna ad allargarsi. */
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-grid{grid-template-columns:minmax(0,1fr)}
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-bulk button{padding:11px 10px}
      }
      @media(prefers-reduced-motion:reduce){
        :is(#page-luci,#page-stanze,#page-prese) .dm-lucip-card,:is(#page-luci,#page-stanze,#page-prese) .dm-lucip-glow,:is(#page-luci,#page-stanze,#page-prese) .dm-lucip-orb,:is(#page-luci,#page-stanze,#page-prese) .dm-lucip-led,:is(#page-luci,#page-stanze,#page-prese) .dm-lucip-led::after{transition:none}
      }
    `
  );
}
function installGuardiaSoloLettura() {
  const originale = root.toggle;
  if (typeof originale !== "function" || originale.__dmGuardiaSoloLettura) return false;
  function toggleGuardato(entity, ...resto) {
    if (!siComanda(clean(entity))) {
      root.edToast?.(t("🔒 Si vede ma non si comanda", "🔒 Shown but not controllable"));
      return void 0;
    }
    return originale.call(this, entity, ...resto);
  }
  toggleGuardato.__dmGuardiaSoloLettura = true;
  toggleGuardato.__dmPrevious = originale;
  root.toggle = toggleGuardato;
  return true;
}
function installLightsPageSection() {
  if (!doc || state2.installed) return;
  state2.installed = true;
  installStyles2();
  ensureLightsPage();
  teachNavVisibility();
  ensureLightsTab();
  doc.addEventListener("click", handleClick);
  doc.addEventListener("input", (event) => handleSlide(event, false));
  doc.addEventListener("change", (event) => handleSlide(event, true));
  for (const name of ["render", "cdApplyNavVis"])
    wrapFunction(name, "__dmLightsPageSection", schedule);
  quandoSiCambiaPagina(schedule);
  for (const event of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:states-ready",
    "dashboardmodern:state-changed",
    "dashboardmodern:persistence-restored",
    "dashboardmodern:config-reset"
  ]) {
    root.addEventListener?.(event, schedule);
    root.addEventListener?.(event, installGuardiaSoloLettura);
  }
  installGuardiaSoloLettura();
  schedule();
}

// src/core/media-picker.js
var clean2 = (value) => String(value ?? "").trim();
function browseMessage(id, mediaContentId = "") {
  const message = { id, type: "media_source/browse_media" };
  const target = clean2(mediaContentId);
  if (target) message.media_content_id = target;
  return message;
}
function resolveMessage(id, mediaContentId, expires = 3600) {
  return {
    id,
    type: "media_source/resolve_media",
    media_content_id: clean2(mediaContentId),
    expires
  };
}
var IMAGE_EXTENSION = /\.(?:png|jpe?g|gif|webp|avif|bmp|svg)$/i;
function isImageEntry(entry = {}) {
  if (entry.expandable) return false;
  const kind = clean2(entry.kind).toLowerCase();
  if (kind === "image") return true;
  if (kind.startsWith("image/")) return true;
  return IMAGE_EXTENSION.test(clean2(entry.title)) || IMAGE_EXTENSION.test(clean2(entry.id));
}
function normalizeEntry(child = {}) {
  return {
    id: clean2(child.media_content_id),
    title: clean2(child.title) || clean2(child.media_content_id),
    kind: clean2(child.media_class || child.media_content_type),
    expandable: child.can_expand === true,
    playable: child.can_play === true,
    thumbnail: clean2(child.thumbnail)
  };
}
function normalizeBrowseResult(result = {}) {
  const entries = (Array.isArray(result.children) ? result.children : []).map(normalizeEntry);
  const folders = entries.filter((entry) => entry.expandable);
  const images = entries.filter((entry) => isImageEntry(entry));
  return {
    id: clean2(result.media_content_id),
    title: clean2(result.title),
    folders,
    images,
    /* Quante voci sono state lasciate fuori: dirlo e' meglio che far credere
     * che la cartella contenga solo questo. */
    skipped: entries.length - folders.length - images.length
  };
}
function imageServeUrl(upload = {}) {
  const id = clean2(upload.id);
  return id ? `/api/image/serve/${id}/original` : "";
}
function fileNameFor(reference, fallback = "foto.png") {
  const tail = clean2(reference).split("?")[0].split("/").filter(Boolean).at(-1);
  return tail && /\./.test(tail) ? decodeURIComponent(tail) : fallback;
}
function wwwListMessage(id, path = "") {
  return { id, type: "dashboardmodern/www/list", path: clean2(path) };
}
function normalizeWwwResult(result = {}) {
  const voci = (elenco) => Array.isArray(elenco) ? elenco : [];
  return {
    id: clean2(result.path),
    title: clean2(result.path).split("/").filter(Boolean).at(-1) || "/local",
    folders: voci(result.folders).map((entry) => ({
      id: clean2(entry.path),
      title: clean2(entry.name) || clean2(entry.path),
      expandable: true
    })),
    images: voci(result.images).map((entry) => ({
      id: clean2(entry.path),
      title: clean2(entry.name) || clean2(entry.path),
      url: clean2(entry.url) || `/local/${clean2(entry.path)}`,
      expandable: false
    })),
    available: result.available !== false,
    truncated: result.truncated === true,
    skipped: 0
  };
}

// src/sections/media-picker-section.js
var KEY3 = "__DASHBOARDMODERN_MEDIA_PICKER__";
var state3 = root[KEY3] ||= { installed: false };
function askHomeAssistant(payload, timeout = 8e3) {
  return new Promise((resolve2, reject) => {
    const socket = lexicalGlobal("ws");
    const pending = lexicalGlobal("pendingWsCallbacks");
    if (!socket || socket.readyState !== 1 || !pending) {
      reject(new Error(t("Home Assistant non è collegata", "Home Assistant is not connected")));
      return;
    }
    let id = 0;
    try {
      id = root.eval("msgId++");
    } catch (_error) {
      reject(new Error("msgId"));
      return;
    }
    const timer = root.setTimeout?.(() => {
      delete pending[id];
      reject(new Error(t("Home Assistant non risponde", "Home Assistant is not answering")));
    }, timeout);
    pending[id] = (message) => {
      root.clearTimeout?.(timer);
      if (message?.success === false)
        reject(new Error(clean(message?.error?.message) || "media_source"));
      else resolve2(message?.result);
    };
    try {
      socket.send(JSON.stringify({ ...payload, id }));
    } catch (error) {
      root.clearTimeout?.(timer);
      delete pending[id];
      reject(error);
    }
  });
}
var browse = (mediaContentId) => askHomeAssistant(browseMessage(0, mediaContentId)).then(normalizeBrowseResult);
var resolve = (mediaContentId) => askHomeAssistant(resolveMessage(0, mediaContentId));
var listWww = (path) => askHomeAssistant(wwwListMessage(0, path)).then(normalizeWwwResult);
async function blobBase64(blob) {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binario = "";
  const passo = 32768;
  for (let i = 0; i < bytes.length; i += passo)
    binario += String.fromCharCode.apply(null, bytes.subarray(i, i + passo));
  return btoa(binario);
}
var MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
async function storeImage(blob, name, { cartella = "" } = {}) {
  if (Number(blob?.size) > MAX_UPLOAD_BYTES)
    throw new Error(t("la foto supera i 10 MB", "the photo exceeds 10 MB"));
  try {
    const result = await askHomeAssistant(
      {
        type: "dashboardmodern/www/upload",
        filename: clean(name) || "foto.png",
        ...cartella ? { cartella } : {},
        data: await blobBase64(blob)
      },
      3e4
    );
    const path = clean(result?.path);
    if (path) return path;
  } catch (errore) {
    if (/invalid_upload|invalid_data/.test(clean(errore?.message))) throw errore;
  }
  const body = new FormData();
  body.append("file", blob, name);
  const token = gettoneDiAccesso();
  const response = await fetch("/api/image/upload", {
    method: "POST",
    body,
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const url = imageServeUrl(await response.json());
  if (!url) throw new Error("upload");
  return url;
}
async function fetchSigned(url) {
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.blob();
}
function dialogMarkup() {
  return `<section class="dm-section-dialog dm-media-dialog" role="dialog" aria-modal="true" aria-labelledby="dm-media-title">
    <header>
      <strong id="dm-media-title">📁 ${t("Scegli la foto", "Choose the photo")}</strong>
      <button type="button" data-close aria-label="${t("Chiudi", "Close")}">✕</button>
    </header>
    <form class="dm-media-body" data-body novalidate>
      <nav class="dm-media-trail" data-trail></nav>
      <div class="dm-media-list" data-list></div>
      <output class="dm-media-status" data-status></output>
      <footer>
        <label class="ed-btn-add dm-media-upload">⬆️ ${t("Dal dispositivo", "From this device")}
          <input type="file" accept="image/*" data-upload hidden>
        </label>
        <button type="button" class="ed-btn-add" data-cancel>${t("Annulla", "Cancel")}</button>
      </footer>
    </form>
  </section>`;
}
function pickMediaImage() {
  if (!doc) return Promise.resolve("");
  doc.getElementById("dm-media-picker-modal")?.remove();
  const modal = doc.createElement("div");
  modal.id = "dm-media-picker-modal";
  modal.className = "dm-section-modal";
  modal.innerHTML = dialogMarkup();
  modal.querySelector("[data-body]")?.addEventListener("submit", (evento) => evento.preventDefault());
  doc.body.append(modal);
  const list = modal.querySelector("[data-list]");
  const trailNode = modal.querySelector("[data-trail]");
  const status = modal.querySelector("[data-status]");
  const RADICE = { fonte: "root", id: "", title: t("Scegli dove cercare", "Choose where to look") };
  const trail = [RADICE];
  return new Promise((done) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      modal.remove();
      done(value);
    };
    const say = (message, kind = "info") => {
      status.dataset.kind = kind;
      status.textContent = message;
    };
    const paintTrail = () => {
      trailNode.replaceChildren();
      trail.forEach((step, index) => {
        const button = doc.createElement("button");
        button.type = "button";
        button.className = "dm-media-crumb";
        button.textContent = step.title;
        button.disabled = index === trail.length - 1;
        button.addEventListener("click", () => {
          trail.splice(index + 1);
          open(step);
        });
        trailNode.append(button);
      });
    };
    const riga2 = (kind, testo, apri3) => {
      const row = doc.createElement("button");
      row.type = "button";
      row.className = "dm-media-row";
      row.dataset.mediaKind = kind;
      const icona = kind === "image" ? "🖼️" : kind === "source" ? "🗂️" : "📁";
      row.innerHTML = `<span class="dm-media-icon">${icona}</span><span class="dm-media-name">${esc(testo)}</span>${kind === "image" ? "" : '<span class="dm-media-go" aria-hidden="true">›</span>'}`;
      row.addEventListener("click", apri3);
      list.append(row);
      return row;
    };
    const copiaDaiMedia = async (entry) => {
      say(t("Copio la foto…", "Copying the photo…"));
      try {
        const resolved2 = await resolve(entry.id);
        const url = clean(resolved2?.url);
        if (!url) throw new Error("resolve");
        finish(await storeImage(await fetchSigned(url), fileNameFor(url, `${entry.title}`)));
      } catch (error) {
        say(
          t(
            `Non riesco a copiare la foto in Home Assistant (${clean(error?.message)}). Mettila in /config/www e scrivi /local/nomefile.`,
            `Cannot copy the photo into Home Assistant (${clean(error?.message)}). Put it in /config/www and type /local/filename.`
          ),
          "error"
        );
      }
    };
    const mostraRadice = () => {
      list.replaceChildren();
      say("");
      riga2("source", t("File in /local (config/www)", "Files in /local (config/www)"), () => {
        const passo = { fonte: "www", id: "", title: "/local" };
        trail.push(passo);
        open(passo);
      });
      riga2("source", t("Cartelle media di Home Assistant", "Home Assistant media folders"), () => {
        const passo = { fonte: "media", id: "", title: t("Media", "Media") };
        trail.push(passo);
        open(passo);
      });
    };
    const mostraCartella = (folder, fonte) => {
      list.replaceChildren();
      const righe = [
        ...folder.folders.map((entry) => ({ entry, cartella: true })),
        ...folder.images.map((entry) => ({ entry, cartella: false }))
      ];
      if (!righe.length) {
        list.innerHTML = `<div class="ed-empty">${t("Cartella vuota", "Empty folder")}</div>`;
        return;
      }
      for (const { entry, cartella } of righe)
        riga2(cartella ? "folder" : "image", entry.title, () => {
          if (cartella) {
            const passo = { fonte, id: entry.id, title: entry.title };
            trail.push(passo);
            open(passo);
            return;
          }
          if (fonte === "www") finish(entry.url);
          else copiaDaiMedia(entry);
        });
      const avanzi = folder.skipped > 0 || folder.truncated;
      if (avanzi) {
        const note = doc.createElement("small");
        note.className = "dm-media-skipped";
        note.textContent = folder.truncated ? t(
          "La cartella ha troppi file: ne sono elencati solo i primi.",
          "The folder has too many files: only the first ones are listed."
        ) : t(
          `${folder.skipped} elementi che non sono foto non sono elencati.`,
          `${folder.skipped} entries that are not photos are not listed.`
        );
        list.append(note);
      }
    };
    const open = async (step) => {
      paintTrail();
      if (step.fonte === "root") {
        mostraRadice();
        return;
      }
      say(t("Leggo…", "Reading…"));
      list.replaceChildren();
      try {
        if (step.fonte === "www") {
          const folder2 = await listWww(step.id);
          if (!folder2.available) {
            say(
              t(
                "La cartella config/www non esiste ancora: creala e mettici dentro le foto.",
                "The config/www folder does not exist yet: create it and put the photos in there."
              ),
              "error"
            );
            return;
          }
          say("");
          mostraCartella(folder2, "www");
          return;
        }
        const folder = await browse(step.id);
        say("");
        mostraCartella(folder, "media");
      } catch (error) {
        say(clean(error?.message) || t("Non riesco a leggere", "Cannot read"), "error");
      }
    };
    modal.querySelector("[data-upload]").addEventListener("change", async (event) => {
      const file = event.target?.files?.[0];
      if (!file) return;
      say(t("Carico la foto…", "Uploading the photo…"));
      try {
        finish(await storeImage(file, file.name || "foto.png"));
      } catch (error) {
        say(
          t(
            `Caricamento non riuscito (${clean(error?.message)}).`,
            `Upload failed (${clean(error?.message)}).`
          ),
          "error"
        );
      }
    });
    modal.querySelectorAll("[data-close],[data-cancel]").forEach((button) => button.addEventListener("click", () => finish("")));
    modal.addEventListener("click", (event) => {
      if (event.target === modal) finish("");
    });
    open(RADICE);
  });
}
function installMediaPickerSection() {
  if (state3.installed || !doc) return;
  state3.installed = true;
  installStyle(
    "dm-media-picker-style",
    `
      .dm-media-dialog{max-width:520px!important}
      .dm-media-trail{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px}
      .dm-media-crumb{border:none;background:none;padding:2px 6px;border-radius:8px;font:inherit;font-size:12px;font-weight:800;color:var(--info-color,#0369a1);cursor:pointer}
      .dm-media-crumb:disabled{color:var(--secondary-text-color,#64748b);cursor:default}
      .dm-media-crumb+.dm-media-crumb::before{content:"›";margin-right:6px;color:var(--secondary-text-color,#94a3b8)}
      .dm-media-body{display:grid!important;align-content:start!important;gap:10px!important}
      .dm-media-list{display:grid;gap:6px;min-height:0;padding:2px}
      .dm-media-row{display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:10px;width:100%;padding:10px 12px;border:1px solid var(--divider-color,#dbe4ee);border-radius:14px;background:var(--card-background-color,#fff);font:inherit;text-align:left;cursor:pointer}
      .dm-media-row:hover{border-color:var(--info-color,#0ea5e9)}
      .dm-media-icon{font-size:18px}
      .dm-media-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:700}
      .dm-media-go{color:var(--secondary-text-color,#94a3b8)}
      .dm-media-skipped,.dm-media-status{display:block;margin-top:6px;font-size:11.5px;color:var(--secondary-text-color,#64748b)}
      .dm-media-status[data-kind="error"]{color:var(--error-color,#dc2626);font-weight:700}
      .dm-media-upload{cursor:pointer}
    `
  );
}

// src/core/superfici-con-immagine.js
var SUPERFICI_CON_IMMAGINE = Object.freeze([
  Object.freeze({
    chiave: "luci",
    pagine: Object.freeze(["page-luci", "page-home", "page-stanze"]),
    nome: Object.freeze({ it: "Luci", en: "Lights" }),
    sezione: "lights",
    chiaveDellaVoce: "entity",
    selettore: ".dm-lucip-card[data-dm-lucip]",
    attributi: Object.freeze(["data-dm-lucip"])
  }),
  Object.freeze({
    chiave: "clima",
    pagine: Object.freeze(["page-clima", "page-stanze"]),
    nome: Object.freeze({ it: "Clima", en: "Climate" }),
    sezione: "climate",
    chiaveDellaVoce: "entity",
    selettore: ".dm-cl-card[data-dm-cl]",
    attributi: Object.freeze(["data-dm-cl"])
  }),
  Object.freeze({
    chiave: "tapparelle",
    pagine: Object.freeze(["page-tapparelle", "page-stanze"]),
    nome: Object.freeze({ it: "Tapparelle", en: "Blinds" }),
    sezione: "covers",
    chiaveDellaVoce: "entity",
    selettore: ".tapp-card[data-tapp]",
    attributi: Object.freeze(["data-tapp"])
  }),
  Object.freeze({
    chiave: "telecamere",
    pagine: Object.freeze(["page-security", "page-citofono"]),
    nome: Object.freeze({ it: "Telecamere", en: "Cameras" }),
    sezione: "cameras",
    chiaveDellaVoce: "entity",
    selettore: ".cam-card[data-dm-entity]",
    attributi: Object.freeze(["data-dm-entity"]),
    /* Il fondo del video: si vede quando la telecamera non manda niente. */
    dentro: ".dm-cam-feed"
  }),
  Object.freeze({
    chiave: "stanze",
    pagine: Object.freeze(["page-stanze", "page-temp", "page-home"]),
    nome: Object.freeze({ it: "Stanze", en: "Rooms" }),
    sezione: "rooms",
    chiaveDellaVoce: "id",
    /* La stessa stanza e' tre card: la tessera delle Stanze, quella della
     * Temperatura e quella delle stanze in Home (#348: «le stanze nella home
     * non hanno l'immagine di sfondo»). L'immagine e' una, della stanza. */
    selettore: ".dm-stanze-tessera[data-dm-stanza],.temp-card[data-room-id],.dm-stanza-plancia[data-dm-stanza-plancia]",
    attributi: Object.freeze(["data-dm-stanza", "data-room-id", "data-dm-stanza-plancia"])
  }),
  Object.freeze({
    chiave: "elettrodomestici",
    pagine: Object.freeze(["page-appliances-main"]),
    nome: Object.freeze({ it: "Elettrodomestici", en: "Appliances" }),
    sezione: "appliances",
    chiaveDellaVoce: "id",
    selettore: ".dm-ap-card[data-appliance-id]",
    attributi: Object.freeze(["data-appliance-id"])
  }),
  Object.freeze({
    chiave: "robot",
    pagine: Object.freeze(["page-robot"]),
    nome: Object.freeze({ it: "Robot", en: "Robots" }),
    sezione: "robots",
    chiaveDellaVoce: "entity",
    selettore: ".dm-robot-card[data-dm-robot]",
    attributi: Object.freeze(["data-dm-robot"])
  }),
  Object.freeze({
    chiave: "varchi",
    pagine: Object.freeze(["page-varchi"]),
    nome: Object.freeze({ it: "Varchi", en: "Openings" }),
    casella: "cd_varchi",
    forma: "righe",
    chiaveDellaVoce: "entity",
    selettore: ".dm-varco[data-dm-ultime]",
    attributi: Object.freeze(["data-dm-ultime"])
  }),
  Object.freeze({
    chiave: "presenza",
    pagine: Object.freeze(["page-presenza"]),
    nome: Object.freeze({ it: "Presenza", en: "Presence" }),
    casella: "cd_presenza",
    forma: "righe",
    chiaveDellaVoce: "entity",
    selettore: ".dm-presenza[data-dm-ultime]",
    attributi: Object.freeze(["data-dm-ultime"])
  }),
  Object.freeze({
    chiave: "azioni",
    pagine: Object.freeze(["page-home"]),
    nome: Object.freeze({ it: "Azioni rapide", en: "Quick actions" }),
    casella: "cd_quick_actions",
    chiaveDellaVoce: "indice",
    selettore: "#qa-grid .qa-btn",
    attributi: Object.freeze([])
  }),
  /* Le card che non sono una voce di un elenco — un nodo del flusso
   * dell'energia, la vasca, una zona dell'irrigazione, una tessera della
   * Home — tengono l'immagine in una casella sola (`CHIAVE_DELLE_IMMAGINI`),
   * per «superficie:chiave della card». */
  Object.freeze({
    chiave: "energia",
    /* Le sezioni del deposito le cui card sono queste. */
    copre: Object.freeze(["energy", "energyLoads", "loads"]),
    nome: Object.freeze({ it: "Energia", en: "Energy" }),
    forma: "mappa",
    chiaveDellaVoce: "mappa",
    pagine: Object.freeze(["page-energy"]),
    selettore: ".dm-flow-node[data-dm-flow-node]",
    attributi: Object.freeze(["data-dm-flow-node"])
  }),
  Object.freeze({
    chiave: "piscina",
    /* Le sezioni del deposito le cui card sono queste. */
    copre: Object.freeze(["pool"]),
    nome: Object.freeze({ it: "Piscina", en: "Pool" }),
    forma: "mappa",
    chiaveDellaVoce: "mappa",
    pagine: Object.freeze(["page-piscina"]),
    selettore: ".dm-pool-block[data-dm-pool]",
    attributi: Object.freeze(["data-dm-pool"]),
    /* La foto prende il posto del disegno della vasca: va sul palco. */
    dentro: "[data-dm-pool-stage]"
  }),
  Object.freeze({
    chiave: "irrigazione",
    /* Le sezioni del deposito le cui card sono queste. */
    copre: Object.freeze(["irrigation"]),
    nome: Object.freeze({ it: "Irrigazione", en: "Irrigation" }),
    forma: "mappa",
    chiaveDellaVoce: "mappa",
    pagine: Object.freeze(["page-irrigazione"]),
    selettore: ".dm-irr-card[data-dm-irr-card]",
    attributi: Object.freeze(["data-dm-irr-card"])
  }),
  Object.freeze({
    chiave: "home",
    nome: Object.freeze({ it: "Home", en: "Home" }),
    forma: "mappa",
    chiaveDellaVoce: "mappa",
    pagine: Object.freeze(["page-home"]),
    selettore: ".dm-tile[data-dm-widget]",
    attributi: Object.freeze(["data-dm-widget"])
  }),
  /* L'auto ha la sua foto, e il blocco «Immagine» la sceglie li', nella
   * scheda dell'auto (`ev-section.js`). */
  Object.freeze({
    chiave: "auto",
    nome: Object.freeze({ it: "Auto", en: "Car" }),
    sezione: "ev",
    chiaveDellaVoce: "id",
    propria: true
  }),
  Object.freeze({
    chiave: "dispositivi",
    nome: Object.freeze({ it: "Dispositivi", en: "Devices" }),
    casella: "cd_devices",
    chiaveDellaVoce: "indice",
    propria: true
  }),
  Object.freeze({
    chiave: "prese",
    nome: Object.freeze({ it: "Prese", en: "Sockets" }),
    casella: "cd_prese",
    chiaveDellaVoce: "entity",
    propria: true
  })
]);
var CHIAVE_DELLE_IMMAGINI = "cd_immagini_riquadri";
var CHIAVE_SCIOLTA = /^[a-z]+:[A-Za-z0-9_.:-]{1,120}$/;
var IMMAGINI_SCIOLTE_AL_MASSIMO = 200;
function immaginiSciolte(grezzo) {
  if (!grezzo || typeof grezzo !== "object" || Array.isArray(grezzo)) return {};
  const fuori = {};
  for (const [chiave, valore] of Object.entries(grezzo).slice(0, IMMAGINI_SCIOLTE_AL_MASSIMO)) {
    const pulita = CHIAVE_SCIOLTA.test(chiave) ? immaginePulita(valore) : null;
    if (pulita) fuori[chiave] = pulita;
  }
  return fuori;
}
function conLImmagineSciolta(grezzo, superficie, id, immagine) {
  const fuori = immaginiSciolte(grezzo);
  const chiave = `${superficie}:${id}`;
  const pulita = immaginePulita(immagine);
  if (pulita && CHIAVE_SCIOLTA.test(chiave)) fuori[chiave] = pulita;
  else delete fuori[chiave];
  return fuori;
}
function superficieConImmagine(chiave) {
  return SUPERFICI_CON_IMMAGINE.find((s) => s.chiave === chiave) || null;
}
var SUPERFICI_DA_VESTIRE = Object.freeze(
  SUPERFICI_CON_IMMAGINE.filter((s) => !s.propria && s.selettore)
);
function idDellaCard(superficie, card) {
  for (const nome of superficie?.attributi || []) {
    const valore = String(card?.getAttribute?.(nome) ?? "").trim();
    if (valore) return valore;
  }
  return "";
}
function voceDellaCard(superficie, elenco, card, indice = -1) {
  if (superficie?.chiaveDellaVoce === "mappa") {
    const id2 = idDellaCard(superficie, card);
    const immagine = id2 ? immaginiSciolte(elenco)[`${superficie.chiave}:${id2}`] : null;
    return immagine ? { immagine } : null;
  }
  const voci = Array.isArray(elenco) ? elenco : [];
  if (superficie?.chiaveDellaVoce === "indice") return voci[indice] || null;
  const id = idDellaCard(superficie, card);
  if (!id) return null;
  const campo = superficie?.chiaveDellaVoce === "id" ? "id" : "entity";
  return voci.find((v) => String(v?.[campo] ?? "") === id) || null;
}
function nomeDellaVoce(voce, ripiego = "") {
  return String(voce?.name || voce?.nome || "").trim() || String(voce?.entity || voce?.id || "").trim() || ripiego;
}
var PAGINE_CON_IMMAGINI = Object.freeze([
  ...new Set(SUPERFICI_DA_VESTIRE.flatMap((s) => s.pagine || []))
]);

// src/sections/riquadri-con-immagine-section.js
var KEY4 = "__DASHBOARDMODERN_RIQUADRI_CON_IMMAGINE__";
var state4 = root[KEY4] ||= { installed: false, blocchi: /* @__PURE__ */ new Map(), misure: /* @__PURE__ */ new Map() };
var EVENTO_IMMAGINE = "dm-rqi-cambia";
var CARTELLA_DEI_RIQUADRI = "riquadri";
var LATO_MASSIMO = 1200;
var QUALITA = 0.85;
var STILE = `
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
.dm-rq-fondo :where(div,span,b,strong,label,p,h1,h2,h3,h4,em,output):not(button *,button,select *,input,[class*="pill"],[class*="pill"] *,[class*="badge"] *,[class*="chip"] *,[class*="flag"],[class*="tag"]){color:#fff!important;text-shadow:0 1px 2px rgba(0,0,0,.45)}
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
var ICONA_FOTO = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.6"/><path d="M8 6l1.6-2.4h4.8L16 6"/></svg>`;
var ICONA_TAVOLOZZA = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.6-1.6-1.8-1.6-3.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4-4-7-9-7Z"/><circle cx="7.5" cy="11" r="1.3" fill="currentColor"/><circle cx="10.5" cy="7" r="1.3" fill="currentColor"/><circle cx="15" cy="7.5" r="1.3" fill="currentColor"/></svg>`;
var ICONA_CASA = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>`;
function statoDel(chiave) {
  let s = state4.blocchi.get(chiave);
  if (!s) {
    s = { disegni: false, cerca: "", forma: 1, messaggio: "", tipo: "" };
    state4.blocchi.set(chiave, s);
  }
  return s;
}
var nomeDelDisegno = (voce) => activeLocale() === "it" ? voce?.nome?.it || "" : tr(voce?.nome?.en || "");
function misureDi(immagine) {
  if (chiaveDelDisegno(immagine)) return { larghezza: 240, altezza: 240 };
  return state4.misure.get(immagine?.src) || { larghezza: 4, altezza: 3 };
}
var percentuale = (n) => `${(n * 100).toFixed(2)}%`;
function cornice(immagine, forma) {
  const f = finestraVisibile(misureDi(immagine), forma, immagine);
  return `left:${percentuale(f.x)};top:${percentuale(f.y)};width:${percentuale(f.w)};height:${percentuale(f.h)}`;
}
function grigliaDeiDisegni(chiave, scelta) {
  const s = statoDel(chiave);
  const lingua2 = activeLocale();
  const trovati = cercaDisegni(s.cerca, lingua2);
  if (!trovati.length)
    return `<div class="dm-rqi-vuoto">${esc(t("Nessun disegno con questo nome.", "No drawing by that name."))}</div>`;
  const pollice = (voce) => `<button type="button" class="dm-rqi-pollice${voce.chiave === scelta ? " si" : ""}" data-dm-rqi-scegli="${esc(voce.chiave)}" aria-pressed="${voce.chiave === scelta}" title="${esc(nomeDelDisegno(voce))}"><img src="${esc(srcDaMostrare({ src: `disegno:${voce.chiave}` }))}" alt="" loading="lazy" decoding="async"><span>${esc(nomeDelDisegno(voce))}</span></button>`;
  const noti = new Set(GRUPPI_DISEGNI.map((g) => g.chiave));
  const gruppi = [
    ...GRUPPI_DISEGNI.map((g) => ({
      nome: lingua2 === "it" ? g.nome.it : tr(g.nome.en),
      voci: trovati.filter((d) => d.gruppo === g.chiave)
    })),
    { nome: t("Altri", "Others"), voci: trovati.filter((d) => !noti.has(d.gruppo)) }
  ].filter((g) => g.voci.length);
  return gruppi.map(
    (g) => `<div class="dm-rqi-gruppo"><div class="dm-rqi-sub">${esc(g.nome)}</div><div class="dm-rqi-pollici">${g.voci.map(pollice).join("")}</div></div>`
  ).join("");
}
var ANTEPRIMA_DI_SERIE = () => ({
  stato: t("Acceso", "On"),
  acceso: true,
  destra: `<span class="dm-rq-int on" aria-hidden="true"><i></i></span>`,
  comandi: "",
  classi: ""
});
function corpoDelBlocco(chiave, immagine, { nome, accento, anteprima: anteprima2 = null }) {
  const come = anteprima2 && typeof anteprima2 === "object" ? anteprima2 : ANTEPRIMA_DI_SERIE();
  const s = statoDel(chiave);
  const pulita = immaginePulita(immagine);
  const scelta = chiaveDelDisegno(pulita);
  const forma = s.forma === 1.5 ? 1.5 : 1;
  const zoom = Math.round((pulita?.zoom || 1) * 100);
  const inquadratura = pulita ? `<div class="dm-rqi-sub">${esc(scelta ? t("Inquadratura · il disegno", "Framing · the drawing") : t("Inquadratura · la tua foto", "Framing · your photo"))}</div>
    <div class="dm-rqi-crop">
      <div class="dm-rqi-tela" data-dm-rqi-tela tabindex="0" role="slider" aria-label="${esc(t("Dove guardare", "Where to look"))}" aria-valuetext="${pulita.fuoco[0]}% ${pulita.fuoco[1]}%" style="aspect-ratio:${misureDi(pulita).larghezza}/${misureDi(pulita).altezza}">
        <img src="${esc(srcDaMostrare(pulita))}" alt="" draggable="false" data-dm-rqi-misura="${esc(pulita.src)}">
        <div class="dm-rqi-cornice" data-dm-rqi-cornice style="${cornice(pulita, forma)}"></div>
        <span class="dm-rqi-mano">✥ ${esc(t("Trascina per spostare", "Drag to move"))}</span>
      </div>
      <div class="dm-rqi-lato">
        <div class="dm-rqi-sub">${esc(t("Forma", "Shape"))}</div>
        <div class="dm-rqi-seg" role="group"><button type="button" class="${forma === 1 ? "si" : ""}" data-dm-rqi-forma="1" aria-pressed="${forma === 1}">${esc(t("Home 1:1", "Home 1:1"))}</button><button type="button" class="${forma === 1.5 ? "si" : ""}" data-dm-rqi-forma="1.5" aria-pressed="${forma === 1.5}">${esc(t("Muro 3:2", "Wall 3:2"))}</button></div>
        <label class="dm-rqi-zoom"><span>${esc(t("Zoom", "Zoom"))} <b data-dm-rqi-zoom-letto>${zoom}%</b></span><input type="range" min="${ZOOM_MINIMO * 100}" max="${ZOOM_MASSIMO * 100}" step="5" value="${zoom}" data-dm-rqi-zoom aria-label="${esc(t("Zoom", "Zoom"))}"></label>
        <div class="dm-rqi-anteprima" data-dm-rqi-anteprima inert>${riquadroConImmagineMarkup({
    immagine: pulita,
    nome: nome || t("Riquadro", "Tile"),
    stato: String(come.stato ?? ""),
    acceso: Boolean(come.acceso),
    accento: come.accento || accento,
    destra: String(come.destra || ""),
    comandi: String(come.comandi || ""),
    classi: String(come.classi || ""),
    stile: `aspect-ratio:${forma}`
  })}</div>
        <div class="dm-rqi-mini">${esc(t("Si salva solo dove guardare e lo zoom: la foto resta intera, e ogni forma di riquadro la taglia da lì.", "Only where to look and the zoom are saved: the photo stays whole, and each tile shape crops it from there."))}</div>
      </div>
    </div>
    <div class="dm-rqi-azioni"><button type="button" class="dm-rqi-togli" data-dm-rqi-togli>✕ ${esc(t("Togli immagine", "Remove image"))}</button><span class="dm-rqi-mini">${esc(t("Torna il disegno di sempre.", "The usual drawing comes back."))}</span></div>` : "";
  return `<div class="dm-rqi-testa"><h3>${esc(t("Immagine", "Image"))}</h3><small>${esc(t("Riempie il riquadro al posto del disegno", "Fills the tile instead of the drawing"))}</small></div>
    <div class="dm-rqi-due">
      <label class="dm-rqi-big"><span class="dm-rqi-ic">${ICONA_FOTO}</span><span><b>${esc(t("Carica una foto", "Upload a photo"))}</b><small>${esc(t("Dal telefono o dal computer · JPG, PNG, HEIC", "From the phone or the computer · JPG, PNG, HEIC"))}</small></span><input type="file" accept="image/*" data-dm-rqi-carica></label>
      <button type="button" class="dm-rqi-big" data-dm-rqi-disegni aria-expanded="${s.disegni}"><span class="dm-rqi-ic viola">${ICONA_TAVOLOZZA}</span><span><b>${esc(t("Scegli dai disegni", "Choose from the drawings"))}</b><small>${esc(t("Le illustrazioni della plancia", "The dashboard's illustrations"))}</small></span></button>
    </div>
    <output class="dm-rqi-stato" data-dm-rqi-stato data-tipo="${esc(s.tipo)}">${esc(s.messaggio)}</output>
    ${s.disegni ? `<div class="dm-rqi-scelta"><input type="search" class="dm-rqi-cerca" data-dm-rqi-cerca value="${esc(s.cerca)}" placeholder="${esc(t("Cerca un disegno…", "Search a drawing…"))}" aria-label="${esc(t("Cerca un disegno…", "Search a drawing…"))}" autocomplete="off"><div class="dm-rqi-griglia" data-dm-rqi-griglia>${grigliaDeiDisegni(chiave, scelta)}</div></div>` : ""}
    ${inquadratura}
    <div class="dm-rqi-nota"><span class="dm-rqi-ic">${ICONA_CASA}</span><span><b>${esc(t("Resta in casa, nell'add-on", "It stays at home, in the add-on"))}</b><small>${esc(t("La foto si salva nell'add-on GdAHome, con le altre foto della plancia. Prima di partire il telefono la riduce a 1200 px; non passa da nessun server esterno.", "The photo is saved in the GdAHome add-on, with the dashboard's other photos. Before it leaves, the phone shrinks it to 1200 px; it goes through no outside server."))}</small></span></div>`;
}
function bloccoImmagineMarkup({
  chiave,
  immagine,
  nome = "",
  accento = "#0ea5e9",
  anteprima: anteprima2 = null
}) {
  const pulita = immaginePulita(immagine);
  const come = anteprima2 && typeof anteprima2 === "object" ? anteprima2 : null;
  return `<section class="dm-rqi" data-dm-rqi="${esc(chiave)}" data-dm-rqi-nome="${esc(nome)}" data-dm-rqi-accento="${esc(accento)}"${come ? ` data-dm-rqi-come="${esc(JSON.stringify(come))}"` : ""} data-dm-rqi-valore="${esc(JSON.stringify(pulita))}">${corpoDelBlocco(chiave, pulita, { nome, accento, anteprima: come })}</section>`;
}
function anteprimaDel(blocco) {
  try {
    return JSON.parse(blocco?.dataset?.dmRqiCome || "null");
  } catch (_errore) {
    return null;
  }
}
function valoreDel(blocco) {
  try {
    return immaginePulita(JSON.parse(blocco?.dataset?.dmRqiValore || "null"));
  } catch (_errore) {
    return null;
  }
}
function ridipingi(blocco) {
  if (!blocco) return;
  blocco.innerHTML = corpoDelBlocco(blocco.dataset.dmRqi, valoreDel(blocco), {
    nome: blocco.dataset.dmRqiNome || "",
    accento: blocco.dataset.dmRqiAccento || "#0ea5e9",
    anteprima: anteprimaDel(blocco)
  });
}
function scegli(blocco, immagine, { ridisegna = true } = {}) {
  const pulita = immaginePulita(immagine);
  blocco.dataset.dmRqiValore = JSON.stringify(pulita);
  if (ridisegna) ridipingi(blocco);
  blocco.dispatchEvent(
    new CustomEvent(EVENTO_IMMAGINE, {
      bubbles: true,
      detail: { chiave: blocco.dataset.dmRqi, immagine: pulita }
    })
  );
}
function diciNelBlocco(blocco, messaggio, tipo = "") {
  const s = statoDel(blocco.dataset.dmRqi);
  s.messaggio = messaggio;
  s.tipo = tipo;
  const uscita = blocco.querySelector("[data-dm-rqi-stato]");
  if (uscita) {
    uscita.textContent = messaggio;
    uscita.dataset.tipo = tipo;
  }
}
function aggiornaLaVista(blocco, immagine) {
  const s = statoDel(blocco.dataset.dmRqi);
  const forma = s.forma === 1.5 ? 1.5 : 1;
  const c = blocco.querySelector("[data-dm-rqi-cornice]");
  if (c) c.setAttribute("style", cornice(immagine, forma));
  const tela = blocco.querySelector("[data-dm-rqi-tela]");
  tela?.setAttribute("aria-valuetext", `${immagine.fuoco[0]}% ${immagine.fuoco[1]}%`);
  const img = blocco.querySelector("[data-dm-rqi-anteprima] .dm-rq-img");
  if (img) img.setAttribute("style", stileInLinea(immagine));
  const letto = blocco.querySelector("[data-dm-rqi-zoom-letto]");
  if (letto) letto.textContent = `${Math.round(immagine.zoom * 100)}%`;
}
async function apriLaFoto(file) {
  if (typeof root.createImageBitmap === "function") {
    try {
      const bitmap = await root.createImageBitmap(file);
      return {
        sorgente: bitmap,
        w: bitmap.width,
        h: bitmap.height,
        chiudi: () => bitmap.close?.()
      };
    } catch (_errore) {
    }
  }
  const url = root.URL.createObjectURL(file);
  try {
    const img = await new Promise((fatto, rotto) => {
      const nuova = new root.Image();
      nuova.onload = () => fatto(nuova);
      nuova.onerror = () => rotto(new Error("decode"));
      nuova.src = url;
    });
    return {
      sorgente: img,
      w: img.naturalWidth,
      h: img.naturalHeight,
      chiudi: () => root.URL.revokeObjectURL(url)
    };
  } catch (errore) {
    root.URL.revokeObjectURL(url);
    throw errore;
  }
}
var comeBlob = (tela, tipo) => new Promise((fatto) => {
  try {
    tela.toBlob((blob) => fatto(blob), tipo, QUALITA);
  } catch (_errore) {
    fatto(null);
  }
});
async function riduciLaFoto(file, lato = LATO_MASSIMO) {
  const aperta2 = await apriLaFoto(file);
  try {
    if (!aperta2.w || !aperta2.h) throw new Error("decode");
    const scala = Math.min(1, lato / Math.max(aperta2.w, aperta2.h));
    const w = Math.max(1, Math.round(aperta2.w * scala));
    const h = Math.max(1, Math.round(aperta2.h * scala));
    const tela = doc.createElement("canvas");
    tela.width = w;
    tela.height = h;
    const ctx = tela.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(aperta2.sorgente, 0, 0, w, h);
    let blob = await comeBlob(tela, "image/webp");
    let suffisso = ".webp";
    if (!blob || blob.type !== "image/webp") {
      blob = await comeBlob(tela, "image/jpeg");
      suffisso = ".jpg";
    }
    if (!blob) throw new Error("encode");
    const radice = clean(file?.name).replace(/\.[^.]*$/, "").slice(0, 60) || "riquadro";
    return { blob, nome: `${radice}${suffisso}`, larghezza: w, altezza: h };
  } finally {
    aperta2.chiudi();
  }
}
async function caricaNelBlocco(blocco, file) {
  diciNelBlocco(blocco, t("Riduco e carico la foto…", "Shrinking and uploading the photo…"));
  try {
    const ridotta = await riduciLaFoto(file);
    const src = await storeImage(ridotta.blob, ridotta.nome, { cartella: CARTELLA_DEI_RIQUADRI });
    const immagine = immaginePulita({ src, fuoco: [50, 50], zoom: 1 });
    if (!immagine) throw new Error(t("indirizzo non valido", "invalid address"));
    state4.misure.set(immagine.src, { larghezza: ridotta.larghezza, altezza: ridotta.altezza });
    statoDel(blocco.dataset.dmRqi).disegni = false;
    diciNelBlocco(blocco, "");
    scegli(blocco, immagine);
  } catch (errore) {
    diciNelBlocco(
      blocco,
      `${t("Caricamento non riuscito", "Upload failed")} (${clean(errore?.message) || "?"})`,
      "errore"
    );
  }
}
function bloccoDi(evento) {
  return evento.target?.closest?.("[data-dm-rqi]") || null;
}
function onClick(evento) {
  const blocco = bloccoDi(evento);
  if (!blocco) return;
  const chiave = blocco.dataset.dmRqi;
  const s = statoDel(chiave);
  const bersaglio = evento.target.closest(
    "[data-dm-rqi-disegni],[data-dm-rqi-scegli],[data-dm-rqi-forma],[data-dm-rqi-togli]"
  );
  if (!bersaglio) return;
  evento.preventDefault();
  evento.stopPropagation();
  const d = bersaglio.dataset;
  if (d.dmRqiDisegni !== void 0) {
    s.disegni = !s.disegni;
    ridipingi(blocco);
    if (s.disegni) blocco.querySelector("[data-dm-rqi-cerca]")?.focus?.({ preventScroll: true });
    return;
  }
  if (d.dmRqiScegli) {
    const voce = disegnoDaRiquadro(d.dmRqiScegli);
    if (!voce) return;
    diciNelBlocco(blocco, "");
    scegli(blocco, { src: `disegno:${voce.chiave}`, fuoco: voce.fuoco, zoom: 1 });
    return;
  }
  if (d.dmRqiForma) {
    s.forma = Number(d.dmRqiForma) === 1.5 ? 1.5 : 1;
    ridipingi(blocco);
    return;
  }
  if (d.dmRqiTogli !== void 0) {
    diciNelBlocco(blocco, "");
    scegli(blocco, null);
  }
}
function onInput(evento) {
  const blocco = bloccoDi(evento);
  if (!blocco) return;
  const campo = evento.target;
  if (campo.matches?.("[data-dm-rqi-cerca]")) {
    statoDel(blocco.dataset.dmRqi).cerca = campo.value;
    const griglia = blocco.querySelector("[data-dm-rqi-griglia]");
    if (griglia)
      griglia.innerHTML = grigliaDeiDisegni(
        blocco.dataset.dmRqi,
        chiaveDelDisegno(valoreDel(blocco))
      );
    evento.stopPropagation();
    return;
  }
  if (campo.matches?.("[data-dm-rqi-zoom]")) {
    const ora2 = valoreDel(blocco);
    if (!ora2) return;
    const nuova = immaginePulita({ ...ora2, zoom: Number(campo.value) / 100 });
    blocco.dataset.dmRqiValore = JSON.stringify(nuova);
    aggiornaLaVista(blocco, nuova);
    evento.stopPropagation();
  }
}
function onChange(evento) {
  const blocco = bloccoDi(evento);
  if (!blocco) return;
  const campo = evento.target;
  if (campo.matches?.("[data-dm-rqi-carica]")) {
    evento.stopPropagation();
    const file = campo.files?.[0];
    campo.value = "";
    if (file) caricaNelBlocco(blocco, file);
    return;
  }
  if (campo.matches?.("[data-dm-rqi-zoom]")) {
    evento.stopPropagation();
    const ora2 = valoreDel(blocco);
    if (ora2) scegli(blocco, { ...ora2, zoom: Number(campo.value) / 100 }, { ridisegna: false });
    return;
  }
  if (campo.matches?.("[data-dm-rqi-cerca]")) evento.stopPropagation();
}
function onPointerDown(evento) {
  const tela = evento.target?.closest?.("[data-dm-rqi-tela]");
  if (!tela || evento.button > 0) return;
  const blocco = tela.closest("[data-dm-rqi]");
  const immagine = valoreDel(blocco);
  if (!blocco || !immagine) return;
  evento.preventDefault();
  const forma = statoDel(blocco.dataset.dmRqi).forma === 1.5 ? 1.5 : 1;
  const misure = misureDi(immagine);
  const rett = tela.getBoundingClientRect();
  if (!rett.width || !rett.height) return;
  let f = finestraVisibile(misure, forma, immagine);
  const px = (evento.clientX - rett.left) / rett.width;
  const py = (evento.clientY - rett.top) / rett.height;
  let ora2 = immagine;
  const dentro = px >= f.x && px <= f.x + f.w && py >= f.y && py <= f.y + f.h;
  if (!dentro) {
    const fuoco = fuocoDallaFinestra(misure, forma, immagine, px - f.w / 2, py - f.h / 2);
    ora2 = immaginePulita({ ...immagine, fuoco });
    f = finestraVisibile(misure, forma, ora2);
    aggiornaLaVista(blocco, ora2);
  }
  const inizio = { x: evento.clientX, y: evento.clientY, fx: f.x, fy: f.y };
  try {
    tela.setPointerCapture?.(evento.pointerId);
  } catch (_errore) {
  }
  const muovi = (e) => {
    const fuoco = fuocoDallaFinestra(
      misure,
      forma,
      ora2,
      inizio.fx + (e.clientX - inizio.x) / rett.width,
      inizio.fy + (e.clientY - inizio.y) / rett.height
    );
    ora2 = immaginePulita({ ...ora2, fuoco });
    blocco.dataset.dmRqiValore = JSON.stringify(ora2);
    aggiornaLaVista(blocco, ora2);
  };
  const lascia = () => {
    tela.removeEventListener("pointermove", muovi);
    tela.removeEventListener("pointerup", lascia);
    tela.removeEventListener("pointercancel", lascia);
    scegli(blocco, ora2, { ridisegna: false });
  };
  tela.addEventListener("pointermove", muovi);
  tela.addEventListener("pointerup", lascia);
  tela.addEventListener("pointercancel", lascia);
}
var FRECCE = Object.freeze({
  ArrowLeft: [-2, 0],
  ArrowRight: [2, 0],
  ArrowUp: [0, -2],
  ArrowDown: [0, 2]
});
function onKeyDown(evento) {
  const tela = evento.target?.closest?.("[data-dm-rqi-tela]");
  const passo = FRECCE[evento.key];
  if (!tela || !passo) return;
  const blocco = tela.closest("[data-dm-rqi]");
  const ora2 = valoreDel(blocco);
  if (!ora2) return;
  evento.preventDefault();
  const nuova = immaginePulita({
    ...ora2,
    fuoco: [ora2.fuoco[0] + passo[0], ora2.fuoco[1] + passo[1]]
  });
  aggiornaLaVista(blocco, nuova);
  scegli(blocco, nuova, { ridisegna: false });
}
function ricordaLaMisura(evento) {
  const img = evento.target;
  if (!img?.matches?.("img[data-dm-rqi-misura]")) return;
  const src = img.dataset.dmRqiMisura;
  if (!src || chiaveDelDisegno({ src }) || !img.naturalWidth) return;
  const prima = state4.misure.get(src);
  if (prima?.larghezza === img.naturalWidth && prima?.altezza === img.naturalHeight) return;
  state4.misure.set(src, { larghezza: img.naturalWidth, altezza: img.naturalHeight });
  ridipingi(img.closest("[data-dm-rqi]"));
}
function fotoCheNonSiVede(evento) {
  const img = evento.target;
  if (!img?.matches?.("img[data-dm-rqi-misura]")) return;
  const src = img.dataset.dmRqiMisura;
  if (!src || chiaveDelDisegno({ src })) return;
  const blocco = img.closest("[data-dm-rqi]");
  if (!blocco) return;
  diciNelBlocco(
    blocco,
    t(
      "La foto è salvata, ma il browser non riesce ad aprirla. Riprova a caricarla; se resta così, riavvia Home Assistant.",
      "The photo is saved, but the browser cannot open it. Try uploading it again; if it stays like this, restart Home Assistant."
    ),
    "errore"
  );
}
var ACCENTO_DEI_DISPOSITIVI = "#0ea5e9";
function dispositivi() {
  try {
    const letti = root.getDevices?.();
    if (Array.isArray(letti)) return letti;
  } catch (_errore) {
  }
  const salvati = readJson("cd_devices", []);
  return Array.isArray(salvati) ? salvati : [];
}
function vestiLaCardDelDispositivo(card, dispositivo, indice) {
  const immagine = immaginePulita(dispositivo?.immagine);
  if (!card || !immagine) return false;
  if (card.dataset.dmRqVestita === JSON.stringify(immagine)) return false;
  const tasto = card.querySelector(".dev-pwr");
  const stato = card.querySelector(`#dev-st-${indice}`)?.textContent || "—";
  const valore = card.querySelector(`#dev-val-${indice}`)?.textContent || "";
  card.classList.add("dm-rq");
  card.style.setProperty("--acc", ACCENTO_DEI_DISPOSITIVI);
  card.dataset.dmRqVestita = JSON.stringify(immagine);
  const markup = riquadroConImmagineMarkup({
    immagine,
    nome: clean(dispositivo?.name),
    stato,
    acceso: card.classList.contains("on"),
    accento: ACCENTO_DEI_DISPOSITIVI
  });
  const scatola = doc.createElement("div");
  scatola.innerHTML = markup;
  const fatto = scatola.firstElementChild;
  if (!fatto) return false;
  card.replaceChildren(...fatto.childNodes);
  const statoNodo = card.querySelector(".dm-rq-stato>span");
  if (statoNodo) {
    statoNodo.id = `dev-st-${indice}`;
    statoNodo.classList.add("dev-st");
    const val = doc.createElement("span");
    val.id = `dev-val-${indice}`;
    val.className = "dev-val dm-rq-val";
    val.textContent = valore;
    statoNodo.after(val);
  }
  if (tasto) {
    tasto.className = "dev-pwr dm-rq-int dm-rq-segue";
    tasto.replaceChildren(doc.createElement("i"));
    tasto.setAttribute("aria-label", clean(dispositivo?.name));
    card.querySelector(".dm-rq-alto")?.append(tasto);
  }
  return true;
}
function vestiIDispositivi() {
  const elenco = dispositivi();
  elenco.forEach((d, i) => {
    const card = doc?.getElementById?.(`dev-card-${i}`);
    if (!card) return;
    if (immaginePulita(d?.immagine)) vestiLaCardDelDispositivo(card, d, i);
  });
}
var SCHEDA_HOME = "sez0";
var schedaAperta = () => clean(doc?.querySelector?.(".ed-tab.active")?.dataset?.tab);
var chiaveDelDispositivo = (i) => `dispositivo-${i}`;
function pollicino(d) {
  const immagine = immaginePulita(d?.immagine);
  if (immagine)
    return `<img src="${esc(srcDaMostrare(immagine))}" alt="" style="${esc(stileInLinea(immagine))}">`;
  return esc(clean(d?.icon) || "🔌");
}
function pannelloDeiDispositivi() {
  const elenco = dispositivi();
  if (!elenco.length) return "";
  const aperto = state4.dispositivoAperto ?? -1;
  return `<div class="ed-sec-title">🖼️ ${esc(t("Immagini dei Dispositivi", "Device images"))}</div>
    <div class="ed-intro">${esc(t("Un dispositivo della Home può avere una foto o un disegno che riempie il suo riquadro. Nome e stato restano sul velo scuro in fondo, in bianco.", "A Home device can have a photo or a drawing that fills its tile. Name and state stay on the dark veil at the bottom, in white."))}</div>
    <div class="ed-list">${elenco.map((d, i) => {
    const nome = clean(d?.name) || `#${i + 1}`;
    const immagine = immaginePulita(d?.immagine);
    return `<div class="ed-row dm-rq-riga" data-dm-rq-dispositivo="${i}">
        <span class="dm-rq-pollicino" aria-hidden="true">${pollicino(d)}</span>
        <span class="ed-row-main"><strong class="ed-row-new">${esc(nome)}</strong><small class="ed-row-old">${esc(immagine ? chiaveDelDisegno(immagine) ? t("Disegno", "Drawing") : t("Foto", "Photo") : t("Senza immagine", "No image"))}</small></span>
        <button type="button" class="dm-rq-apri" data-dm-rq-apri="${i}" aria-expanded="${aperto === i}">🖼️ ${esc(t("Immagine", "Image"))}</button>
      </div>${aperto === i ? bloccoImmagineMarkup({ chiave: chiaveDelDispositivo(i), immagine, nome, accento: ACCENTO_DEI_DISPOSITIVI }) : ""}`;
  }).join("")}</div>`;
}
function firmaDelPannello() {
  return `${state4.dispositivoAperto ?? -1}|${JSON.stringify(dispositivi().map((d) => [d?.name, d?.icon, d?.immagine]))}`;
}
function ensurePannelloDeiDispositivi(body = doc?.getElementById?.("ed-body")) {
  if (!body) return false;
  let pannello = body.querySelector(":scope > [data-dm-rq-dispositivi]");
  if (schedaAperta() !== SCHEDA_HOME || !dispositivi().length) {
    pannello?.remove();
    return false;
  }
  const firma2 = firmaDelPannello();
  if (pannello && pannello.dataset.dmFirma === firma2 && body.lastElementChild === pannello)
    return true;
  if (!pannello) {
    pannello = doc.createElement("div");
    pannello.className = "dm-rq-dispositivi";
    pannello.dataset.dmRqDispositivi = "true";
  }
  if (pannello.dataset.dmFirma !== firma2) {
    pannello.dataset.dmFirma = firma2;
    pannello.innerHTML = pannelloDeiDispositivi();
  }
  if (body.lastElementChild !== pannello) body.append(pannello);
  return true;
}
function onClickDelPannello(evento) {
  const tasto = evento.target?.closest?.("[data-dm-rq-dispositivi] [data-dm-rq-apri]");
  if (!tasto) return;
  evento.preventDefault();
  const i = Number(tasto.dataset.dmRqApri);
  state4.dispositivoAperto = state4.dispositivoAperto === i ? -1 : i;
  ensurePannelloDeiDispositivi();
}
function onCambiaDispositivo(evento) {
  const chiave = String(evento.detail?.chiave || "");
  const m = /^dispositivo-(\d+)$/.exec(chiave);
  if (!m) return;
  const i = Number(m[1]);
  const elenco = dispositivi().map((d) => ({ ...d }));
  if (!elenco[i]) return;
  const immagine = immaginePulita(evento.detail?.immagine);
  if (immagine) elenco[i].immagine = immagine;
  else delete elenco[i].immagine;
  writeJsonIfChanged("cd_devices", elenco);
  root.buildDeviceCards?.();
  const riga2 = doc?.querySelector?.(`[data-dm-rq-dispositivo="${i}"] .dm-rq-pollicino`);
  if (riga2) riga2.innerHTML = pollicino(elenco[i]);
  const pannello = doc?.querySelector?.("[data-dm-rq-dispositivi]");
  if (pannello) pannello.dataset.dmFirma = firmaDelPannello();
}
function nomeDellaCard(card, ripiego) {
  const detto = clean(card.getAttribute?.("aria-label"));
  if (detto) return detto;
  const scritta = card.querySelector?.(
    "[class*='label'],[class*='name'],[class*='nome'],[class*='titolo'],strong,b"
  );
  return clean(scritta?.textContent).slice(0, 40) || ripiego;
}
function vociDi(superficie) {
  if (superficie.forma === "mappa") {
    const mappa = immaginiSciolte(readJson(CHIAVE_DELLE_IMMAGINI, {}));
    const viste = /* @__PURE__ */ new Map();
    for (const card of doc?.querySelectorAll?.(superficie.selettore) || []) {
      if (card.closest("#dm-muro")) continue;
      const id = idDellaCard(superficie, card);
      if (!id || viste.has(id)) continue;
      viste.set(id, {
        chiave: id,
        name: nomeDellaCard(card, id),
        immagine: mappa[`${superficie.chiave}:${id}`] || null
      });
    }
    return [...viste.values()];
  }
  if (superficie.sezione) {
    const voci2 = section(superficie.sezione, []);
    return Array.isArray(voci2) ? voci2 : [];
  }
  if (superficie.chiave === "dispositivi") return dispositivi();
  if (superficie.forma === "righe") {
    const righe = readJson(superficie.casella, {})?.righe;
    return Array.isArray(righe) ? righe : [];
  }
  const voci = readJson(superficie.casella, []);
  return Array.isArray(voci) ? voci : [];
}
function vestiUnaCard(superficie, card, voce) {
  const immagine = immaginePulita(voce?.immagine);
  const dove = superficie.dentro && card.querySelector(superficie.dentro) || card;
  const firma2 = immagine ? JSON.stringify(immagine) : "";
  const posata = dove.querySelector(":scope > .dm-rq-img");
  if ((dove.dataset.dmRqFondo || "") === firma2 && Boolean(posata) === Boolean(immagine))
    return false;
  dove.querySelectorAll(":scope > .dm-rq-img, :scope > .dm-rq-velo").forEach((n) => n.remove());
  if (!immagine) {
    dove.classList.remove("dm-rq-fondo");
    delete dove.dataset.dmRqFondo;
    return true;
  }
  dove.classList.add("dm-rq-fondo");
  dove.dataset.dmRqFondo = firma2;
  dove.insertAdjacentHTML("afterbegin", fondoMarkup(immagine));
  return true;
}
function vestiLeCardDellaPlancia(radice = doc) {
  if (!radice?.querySelectorAll) return 0;
  let toccate = 0;
  for (const superficie of SUPERFICI_DA_VESTIRE) {
    const card = [...radice.querySelectorAll(superficie.selettore)];
    if (!card.length) continue;
    const voci = superficie.forma === "mappa" ? readJson(CHIAVE_DELLE_IMMAGINI, {}) : vociDi(superficie);
    const stanze2 = superficie.chiave === "stanze";
    card.forEach((c, indice) => {
      if (c.closest("#dm-muro") || c.classList.contains("dm-rq")) return;
      let voce = voceDellaCard(superficie, voci, c, indice);
      if (stanze2) voce = { immagine: immagineDellaStanza(voce) };
      if (vestiUnaCard(superficie, c, voce)) toccate += 1;
    });
  }
  return toccate;
}
function guardaLaPlancia() {
  if (!root.MutationObserver || !doc?.getElementById) return;
  let inAttesa = false;
  const giro2 = () => {
    inAttesa = false;
    try {
      vestiLeCardDellaPlancia();
    } catch (_errore) {
    }
  };
  state4.osservatore ||= new root.MutationObserver(() => {
    if (inAttesa) return;
    inAttesa = true;
    (root.requestAnimationFrame || root.setTimeout)(giro2);
  });
  const guardate = state4.pagineGuardate ||= /* @__PURE__ */ new Set();
  for (const id of PAGINE_CON_IMMAGINI) {
    const pagina = doc.getElementById(id);
    if (!pagina || guardate.has(pagina)) continue;
    guardate.add(pagina);
    state4.osservatore.observe(pagina, { childList: true, subtree: true });
  }
  giro2();
}
var chiaveDellaCard = (superficie, k) => `card:${superficie}:${k}`;
function pannelloDelleCard() {
  const gruppi = SUPERFICI_DA_VESTIRE.map((superficie) => ({
    superficie,
    voci: vociDi(superficie)
  })).filter((g) => g.voci.length);
  if (!gruppi.length) return "";
  const aperta2 = state4.cardAperta || "";
  const lingua2 = activeLocale();
  return `<div class="ed-sec-title">🖼️ ${esc(t("Immagini dei riquadri", "Tile images"))}</div>
    <div class="ed-intro">${esc(t("Ogni card della plancia può avere una foto o un disegno che la riempie: le luci, il clima, le tapparelle, le telecamere, le stanze, le azioni rapide. I comandi restano sopra, in chiaro; a muro la stessa immagine si vede nelle pagine che si riempiono da sole.", "Every dashboard card can have a photo or a drawing that fills it: lights, climate, blinds, cameras, rooms, quick actions. The controls stay on top, readable; on the wall the same image shows on the pages that fill themselves."))}</div>
    ${gruppi.map(
    ({
      superficie,
      voci
    }) => `<div class="dm-rq-sub-titolo">${esc(lingua2 === "it" ? superficie.nome.it : tr(superficie.nome.en))}</div>
    <div class="ed-list">${voci.map((voce, k) => {
      const chiave = chiaveDellaCard(superficie.chiave, k);
      const nome = nomeDellaVoce(voce, `#${k + 1}`);
      const immagine = immaginePulita(voce?.immagine);
      const stanza = superficie.chiave === "stanze";
      const stato = stanza ? statoDellImmagine(voce) : immagine ? "" : "nessuna";
      const vista = stanza ? { ...voce, immagine: immagineDellaStanza(voce) || immagine } : voce;
      const detto = {
        spenta: t("Spenta", "Off"),
        automatico: t("Disegno automatico", "Automatic drawing"),
        nessuna: t("Senza immagine", "No image")
      }[stato] || (chiaveDelDisegno(immagine) ? t("Disegno", "Drawing") : t("Foto", "Photo"));
      const interruttore = stanza ? `<label class="dm-rq-mostra" title="${esc(t("Immagine", "Image"))}"><input type="checkbox" role="switch" data-dm-rq-mostra="${k}" aria-label="${esc(`${t("Immagine", "Image")} · ${nome}`)}"${immagineAccesa(voce) ? " checked" : ""}></label>` : "";
      return `<div class="ed-row dm-rq-riga" data-dm-rq-card="${esc(chiave)}"${stato ? ` data-dm-rq-stato="${stato}"` : ""}>
        <span class="dm-rq-pollicino" aria-hidden="true">${pollicino({ ...vista, icon: voce?.icon || "🖼️" })}</span>
        <span class="ed-row-main"><strong class="ed-row-new">${esc(nome)}</strong><small class="ed-row-old">${esc(detto)}</small></span>
        ${interruttore}<button type="button" class="dm-rq-apri" data-dm-rq-apri-card="${esc(chiave)}" aria-expanded="${aperta2 === chiave}" aria-label="${esc(`${t("Immagine", "Image")} · ${nome}`)}">🖼️<span class="dm-rq-apri-testo"> ${esc(t("Immagine", "Image"))}</span></button>
      </div>${aperta2 === chiave ? bloccoImmagineMarkup({ chiave, immagine, nome, accento: ACCENTO_DEI_DISPOSITIVI, anteprima: { stato: "", acceso: false, destra: "", comandi: "", classi: "dm-rq-lettura" } }) : ""}`;
    }).join("")}</div>`
  ).join("")}`;
}
async function accendiLImmagineDellaStanza(indice, acceso2) {
  const voce = vociDi(superficieConImmagine("stanze"))[indice];
  const store2 = dashboardStore();
  if (!voce?.id || !store2?.updateItem) return false;
  await store2.updateItem("rooms", voce.id, { mostraImmagine: acceso2 === true });
  vestiLeCardDellaPlancia();
  return true;
}
function onCambiaLInterruttore(evento) {
  const campo = evento.target;
  if (!campo?.matches?.("[data-dm-rq-card-pannello] [data-dm-rq-mostra]")) return;
  accendiLImmagineDellaStanza(Number(campo.dataset.dmRqMostra), campo.checked).catch(() => false).finally(() => ensurePannelloDelleCard());
}
function firmaDelleCard() {
  return `${state4.cardAperta || ""}|${JSON.stringify(
    SUPERFICI_DA_VESTIRE.map(
      (s) => vociDi(s).map((v) => [nomeDellaVoce(v), v?.icon, v?.immagine, v?.mostraImmagine])
    )
  )}`;
}
function ensurePannelloDelleCard(body = doc?.getElementById?.("ed-body")) {
  if (!body) return false;
  let pannello = body.querySelector(":scope > [data-dm-rq-card-pannello]");
  if (schedaAperta() !== SCHEDA_HOME) {
    pannello?.remove();
    return false;
  }
  const firma2 = firmaDelleCard();
  if (!pannello) {
    pannello = doc.createElement("div");
    pannello.className = "dm-rq-dispositivi dm-rq-card-pannello";
    pannello.dataset.dmRqCardPannello = "true";
  }
  if (pannello.dataset.dmFirma !== firma2) {
    pannello.dataset.dmFirma = firma2;
    pannello.innerHTML = pannelloDelleCard();
  }
  if (!pannello.innerHTML.trim()) {
    pannello.remove();
    return false;
  }
  if (body.lastElementChild !== pannello) body.append(pannello);
  return true;
}
function onClickDelleCard(evento) {
  const tasto = evento.target?.closest?.("[data-dm-rq-card-pannello] [data-dm-rq-apri-card]");
  if (!tasto) return;
  evento.preventDefault();
  const chiave = tasto.dataset.dmRqApriCard;
  state4.cardAperta = state4.cardAperta === chiave ? "" : chiave;
  ensurePannelloDelleCard();
}
async function mettiLImmagineAllaVoce(chiaveSuperficie, indice, immagine) {
  const superficie = superficieConImmagine(chiaveSuperficie);
  if (!superficie || superficie.propria) return false;
  const voci = vociDi(superficie);
  const voce = voci[indice];
  if (!voce) return false;
  const pulita = immaginePulita(immagine);
  if (superficie.forma === "mappa") {
    writeJsonIfChanged(
      CHIAVE_DELLE_IMMAGINI,
      conLImmagineSciolta(
        readJson(CHIAVE_DELLE_IMMAGINI, {}),
        superficie.chiave,
        voce.chiave,
        pulita
      )
    );
  } else if (superficie.sezione) {
    const store2 = dashboardStore();
    if (!store2?.updateItem || !voce.id) return false;
    await store2.updateItem(superficie.sezione, voce.id, {
      immagine: pulita,
      ...superficie.chiave === "stanze" && pulita ? { mostraImmagine: true } : {}
    });
  } else {
    const nuove = voci.map((v) => ({ ...v }));
    if (pulita) nuove[indice].immagine = pulita;
    else delete nuove[indice].immagine;
    if (superficie.forma === "righe")
      writeJsonIfChanged(superficie.casella, { ...readJson(superficie.casella, {}), righe: nuove });
    else writeJsonIfChanged(superficie.casella, nuove);
    if (superficie.chiave === "azioni") root.buildQuickActions?.();
  }
  vestiLeCardDellaPlancia();
  return true;
}
function onCambiaCard(evento) {
  const m = /^card:([a-z]+):(\d+)$/.exec(String(evento.detail?.chiave || ""));
  if (!m) return;
  mettiLImmagineAllaVoce(m[1], Number(m[2]), evento.detail?.immagine).catch(() => false).finally(() => {
    const pannello = doc?.querySelector?.("[data-dm-rq-card-pannello]");
    const riga2 = doc?.querySelector?.(`[data-dm-rq-card="${m[0]}"] .dm-rq-pollicino`);
    const voce = vociDi(superficieConImmagine(m[1]))[Number(m[2])];
    if (riga2 && voce) riga2.innerHTML = pollicino({ ...voce, icon: voce.icon || "🖼️" });
    if (pannello) pannello.dataset.dmFirma = firmaDelleCard();
  });
}
function installRiquadriConImmagine() {
  if (state4.installed || !doc) return false;
  state4.installed = true;
  installStyle("dm-riquadri-con-immagine-style", STILE);
  doc.addEventListener("click", onClick, true);
  doc.addEventListener("input", onInput, true);
  doc.addEventListener("change", onChange, true);
  doc.addEventListener("pointerdown", onPointerDown, true);
  doc.addEventListener("keydown", onKeyDown, true);
  doc.addEventListener("load", ricordaLaMisura, true);
  doc.addEventListener("error", fotoCheNonSiVede, true);
  doc.addEventListener("click", onClickDelPannello);
  doc.addEventListener(EVENTO_IMMAGINE, onCambiaDispositivo);
  doc.addEventListener("click", onClickDelleCard);
  doc.addEventListener("change", onCambiaLInterruttore);
  doc.addEventListener(EVENTO_IMMAGINE, onCambiaCard);
  wrapFunction("buildDeviceCards", "__dmRiquadriConImmagine", vestiIDispositivi);
  wrapFunction("updateDeviceCards", "__dmRiquadriConImmagine", vestiIDispositivi);
  for (const evento of ["dashboardmodern:legacy-ready", "dashboardmodern:persistence-restored"])
    root.addEventListener?.(evento, () => {
      wrapFunction("buildDeviceCards", "__dmRiquadriConImmagine", vestiIDispositivi);
      wrapFunction("updateDeviceCards", "__dmRiquadriConImmagine", vestiIDispositivi);
      vestiIDispositivi();
      guardaLaPlancia();
    });
  onEditorRedraw("__dmRiquadriConImmagineEditor", () => {
    ensurePannelloDeiDispositivi();
    ensurePannelloDelleCard();
  });
  vestiIDispositivi();
  guardaLaPlancia();
  doc.addEventListener?.("DOMContentLoaded", guardaLaPlancia, { once: true });
  return true;
}

// src/core/le-voci-che-colorano.js
var clean3 = (valore) => String(valore ?? "").trim();
var CAMPO_COLORANO = "colorano";
var ACCESA = /^(on|problem|triggered|alert|alarm|fault|error|leak|open|opened)$/i;
function eAccesa(stato) {
  return ACCESA.test(clean3(stato));
}
function elencoColorano(scritto) {
  const grezzo = Array.isArray(scritto) ? scritto : clean3(scritto).split(",");
  const viste = /* @__PURE__ */ new Set();
  const elenco = [];
  for (const voce of grezzo) {
    const id = clean3(typeof voce === "string" ? voce : voce?.entity || voce?.entity_id);
    if (!id || !id.includes(".") || viste.has(id)) continue;
    viste.add(id);
    elenco.push(id);
  }
  return elenco;
}
function vociCheColorano(apparecchio = {}) {
  return new Set(elencoColorano(apparecchio?.[CAMPO_COLORANO]));
}
function qualcosaColora(apparecchio = {}, states2 = {}) {
  for (const entity of vociCheColorano(apparecchio))
    if (eAccesa(states2?.[entity]?.state)) return true;
  return false;
}

// src/core/appliance-card-view-model.js
var clean4 = (value) => String(value ?? "").trim();
var entityRef = (value) => clean4(typeof value === "string" ? value : value?.entity || value?.entity_id);
var finiteOrNull = (value) => {
  if (value === "" || value == null) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
};
var clamp01 = (value) => Math.min(1, Math.max(0, value));
var APPLIANCE_DEFAULT_MAX_WATTS = Object.freeze({
  washer: 2200,
  dishwasher: 2200,
  dryer: 2600,
  oven: 2800,
  microwave: 1200,
  fridge: 300,
  boiler: 1500,
  cooktop: 3500,
  television: 250,
  hood: 300,
  iron: 2400,
  vacuum: 900,
  "robot-vacuum": 80,
  "air-conditioner": 2200,
  fan: 120,
  coffee: 1400,
  toaster: 1e3,
  kettle: 2200,
  generic: 2e3
});
var HEAT_TYPES = /* @__PURE__ */ new Set(["oven", "cooktop", "boiler", "iron", "toaster", "kettle", "coffee"]);
var COLD_TYPES = /* @__PURE__ */ new Set(["fridge", "air-conditioner", "fan"]);
var WATER_TYPES = /* @__PURE__ */ new Set(["washer", "dishwasher"]);
function applianceAccent(artworkType) {
  const type = clean4(artworkType);
  if (HEAT_TYPES.has(type) || type === "dryer") return "heat";
  if (COLD_TYPES.has(type)) return "cold";
  if (WATER_TYPES.has(type)) return "water";
  return "neutral";
}
function isFreezerDevice(device = {}) {
  return /congel|freez/i.test(
    [device.visual_key, device.device_type, device.type, device.icon, device.name].map(clean4).join(" ")
  );
}
function isContinuousDevice(artworkType, device = {}) {
  return clean4(artworkType) === "fridge" || isFreezerDevice(device);
}
function parseDurationSeconds(value, unit = "") {
  const raw = clean4(value);
  if (!raw || /^(unknown|unavailable|none|null|idle)$/i.test(raw)) return null;
  let match = raw.match(/^(\d{1,3}):(\d{2}):(\d{2})$/);
  if (match) return +match[1] * 3600 + +match[2] * 60 + +match[3];
  match = raw.match(/^(\d{1,3}):(\d{2})$/);
  if (match) return +match[1] * 3600 + +match[2] * 60;
  const numeric = Number(raw);
  if (!Number.isFinite(numeric)) return null;
  const normalizedUnit = clean4(unit).toLowerCase();
  if (/^(s|sec|secs|second|seconds)$/.test(normalizedUnit)) return Math.max(0, Math.round(numeric));
  if (/^(h|hr|hrs|hour|hours)$/.test(normalizedUnit))
    return Math.max(0, Math.round(numeric * 3600));
  if (/^(ms|millisecond|milliseconds)$/.test(normalizedUnit))
    return Math.max(0, Math.round(numeric / 1e3));
  return Math.max(0, Math.round(numeric * 60));
}
function parseTimestampMs(value) {
  const raw = clean4(value);
  if (!raw || /^(unknown|unavailable|none|null)$/i.test(raw)) return null;
  if (/^\d{10}(\.\d+)?$/.test(raw)) return Math.round(Number(raw) * 1e3);
  if (/^\d{13}$/.test(raw)) return Number(raw);
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}
function formatClockDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.round((total - hours * 3600) / 60);
  if (minutes === 60) return `${hours + 1}:00`;
  return `${hours}:${String(minutes).padStart(2, "0")}`;
}
function formatMinutesLabel(minutes, locale = "it") {
  const value = finiteOrNull(minutes);
  if (value == null || value < 0) return "—";
  const rounded = Math.round(value);
  if (rounded < 60) return `${rounded}min`;
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  if (!rest) return `${hours}h`;
  return `${hours}h ${rest}min`;
}
function formatPowerLabel(watts) {
  const numeric = Number(watts);
  if (!Number.isFinite(numeric)) return "0 W";
  const value = Math.max(0, numeric);
  return laPotenzaInParole(value, { decimali: value > 0 && value < 10 ? 1 : 0 });
}
function formatKwhLabel(kwh) {
  const value = finiteOrNull(kwh);
  if (value == null) return "—";
  return lEnergiaInParole(value, { decimali: value >= 10 ? 1 : 2 });
}
function formatCostLabel(cost) {
  const value = finiteOrNull(cost);
  if (value == null) return "—";
  return `${new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} €`;
}
function formatStartLabel(startMs, now, locale = "it", incerto = false) {
  const start = finiteOrNull(startMs);
  const reference = finiteOrNull(now);
  if (start == null || reference == null) return "—";
  if (incerto) {
    const quando2 = formatStartLabel(start, reference, locale);
    return quando2 === "—" ? quando2 : `${pick("da prima di", "from before", locale)} ${quando2}`;
  }
  const startDate = new Date(start);
  const nowDate = new Date(reference);
  const dayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const clock = `${String(startDate.getHours()).padStart(2, "0")}:${String(
    startDate.getMinutes()
  ).padStart(2, "0")}`;
  if (start >= dayStart.getTime()) return `${pick("oggi", "today", locale)} ${clock}`;
  if (start >= dayStart.getTime() - 864e5)
    return `${pick("ieri", "yesterday", locale)} ${clock}`;
  const day = String(startDate.getDate()).padStart(2, "0");
  const month = String(startDate.getMonth() + 1).padStart(2, "0");
  return `${day}/${month} ${clock}`;
}
function stateSnapshot(states2, reference) {
  const entity = entityRef(reference);
  return entity ? states2?.[entity] || null : null;
}
function numericState(states2, reference) {
  const snapshot = stateSnapshot(states2, reference);
  return snapshot ? finiteOrNull(snapshot.state) : null;
}
var CASELLE_DEL_TOTALE = Object.freeze([
  "total_energy_entity",
  "history_entity",
  "report_entity"
]);
function eIlTotaleTravestito(device = {}, entity = "", resolve2 = (value) => value) {
  const quale = clean4(resolve2(entityRef(entity)));
  if (!quale) return false;
  const totale = clean4(resolve2(entityRef(device.total_energy_entity)));
  return CASELLE_DEL_TOTALE.some((casella) => {
    if (clean4(resolve2(entityRef(device[casella]))) !== quale) return false;
    return casella !== "report_entity" || !totale || totale === quale;
  });
}
function dailyEnergyKwh(device = {}, states2 = {}) {
  for (const reference of [device.daily_energy_entity, device.energy_today, device.daily_energy]) {
    if (eIlTotaleTravestito(device, reference)) continue;
    const snapshot = stateSnapshot(states2, reference);
    if (!snapshot) continue;
    const numeric = finiteOrNull(snapshot.state);
    if (numeric == null) continue;
    const unit = clean4(snapshot.attributes?.unit_of_measurement).toLowerCase();
    if (unit === "wh") return Math.max(0, numeric / 1e3);
    if (unit === "mwh") return Math.max(0, numeric * 1e3);
    if (unit && unit !== "kwh") continue;
    return Math.max(0, numeric);
  }
  return null;
}
function remainingInfo(device = {}, states2 = {}, now = 0, record = null) {
  const snapshot = stateSnapshot(states2, device.remaining_entity);
  let seconds = null;
  if (snapshot) {
    const unit = clean4(snapshot.attributes?.unit_of_measurement);
    const deviceClass = clean4(snapshot.attributes?.device_class).toLowerCase();
    const raw = clean4(snapshot.state);
    if (deviceClass === "timestamp" || /^\d{4}-\d{2}-\d{2}[T ]/.test(raw)) {
      const end = parseTimestampMs(raw);
      if (end != null && finiteOrNull(now) != null)
        seconds = Math.max(0, Math.round((end - now) / 1e3));
    } else {
      seconds = parseDurationSeconds(raw, unit);
    }
  }
  let totalSeconds = null;
  const cycleMinutes = finiteOrNull(device.cycle_minutes);
  if (cycleMinutes != null && cycleMinutes > 0) totalSeconds = Math.round(cycleMinutes * 60);
  if (totalSeconds == null) {
    const durationSnapshot = stateSnapshot(states2, device.cycle_duration_entity);
    if (durationSnapshot)
      totalSeconds = parseDurationSeconds(
        durationSnapshot.state,
        clean4(durationSnapshot.attributes?.unit_of_measurement)
      );
  }
  if (totalSeconds == null && seconds != null) {
    const tracked = finiteOrNull(record?.active?.maxRemainingSeconds);
    if (tracked != null && tracked >= seconds) totalSeconds = tracked;
  }
  const fraction = seconds != null && totalSeconds != null && totalSeconds > 0 ? clamp01(seconds / totalSeconds) : null;
  return {
    seconds,
    totalSeconds,
    fraction,
    label: seconds != null ? formatClockDuration(seconds) : ""
  };
}
var TEMPERATURA_DI_CONTORNO = /(ambient|ambiente|room|stanza|esterno|outdoor|target|obiettivo|setpoint|impostat)/i;
function tieneUnaTemperatura(device) {
  if (isFreezerDevice(device)) return true;
  const tipo = clean4(device?.visual_key || device?.device_type || device?.type);
  return COLD_TYPES.has(tipo) || tipo === "frigo" || tipo === "congelatore";
}
function candidateTemperatures(device, states2) {
  const trovate = [];
  for (const reference of device.entities || []) {
    const candidate = stateSnapshot(states2, reference);
    const unit = clean4(candidate?.attributes?.unit_of_measurement);
    if (!candidate || !/^°?[CF]$/i.test(unit) || finiteOrNull(candidate.state) == null) continue;
    const nome = `${clean4(reference)} ${clean4(candidate.attributes?.friendly_name)}`;
    trovate.push({ candidate, contorno: TEMPERATURA_DI_CONTORNO.test(nome) });
  }
  return trovate;
}
function temperatureInfo(device = {}, states2 = {}, quale = 1) {
  const casella = quale === 2 ? device.temperature_entity_2 : device.temperature_entity;
  let snapshot = stateSnapshot(states2, casella);
  if (!snapshot && quale === 1 && !clean4(casella) && tieneUnaTemperatura(device)) {
    const trovate = candidateTemperatures(device, states2);
    const buone = trovate.filter((voce) => !voce.contorno);
    const scelta = buone.length === 1 ? buone[0] : trovate.length === 1 ? trovate[0] : null;
    snapshot = scelta?.candidate || null;
  }
  if (!snapshot) return null;
  const value = finiteOrNull(snapshot.state);
  if (value == null) return null;
  const unit = clean4(snapshot.attributes?.unit_of_measurement) || "°C";
  const freezer = isFreezerDevice(device);
  const min = finiteOrNull(device.temp_min) ?? (freezer ? -25 : 0);
  const max = finiteOrNull(device.temp_max) ?? (freezer ? -10 : 10);
  const fraction = max > min ? clamp01((value - min) / (max - min)) : null;
  const rounded = Math.round(value * 10) / 10;
  return {
    value,
    unit,
    min,
    max,
    fraction,
    label: `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded} ${unit}`
  };
}
function powerInfo(device = {}, watts, artworkType) {
  const max = finiteOrNull(device.max_power) ?? APPLIANCE_DEFAULT_MAX_WATTS[clean4(artworkType)] ?? APPLIANCE_DEFAULT_MAX_WATTS.generic;
  const value = finiteOrNull(watts);
  return {
    watts: value,
    max,
    fraction: value != null && max > 0 ? clamp01(value / max) : 0,
    label: formatPowerLabel(value ?? 0)
  };
}
function lastCycleInfo(device = {}, states2 = {}, options = {}) {
  const { now = 0, locale = "it", record = null, priceKwh = null, dailyKwh = null } = options;
  const continuous = Boolean(options.continuous);
  const price = finiteOrNull(device.price_kwh) ?? finiteOrNull(priceKwh);
  const active = record?.active;
  const last = record?.last;
  const running = Boolean(options.running);
  const trackerStart = running && active ? active.startMs : last?.startMs;
  const trackerEnd = running && active ? finiteOrNull(now) : last?.endMs;
  let startMs = null;
  const startSnapshot = stateSnapshot(states2, device.last_start_entity);
  if (startSnapshot) startMs = parseTimestampMs(startSnapshot.state);
  if (startMs == null) startMs = finiteOrNull(trackerStart);
  const avvioIncerto = !startSnapshot && Boolean(running && active ? active.avvioIncerto : last?.avvioIncerto);
  let durationMinutes = null;
  const durationSnapshot = stateSnapshot(states2, device.last_duration_entity);
  if (durationSnapshot) {
    const seconds = parseDurationSeconds(
      durationSnapshot.state,
      clean4(durationSnapshot.attributes?.unit_of_measurement)
    );
    if (seconds != null) durationMinutes = seconds / 60;
  }
  if (durationMinutes == null && !continuous) {
    const start = finiteOrNull(trackerStart);
    const end = finiteOrNull(trackerEnd);
    if (start != null && end != null && end >= start) durationMinutes = (end - start) / 6e4;
  }
  let kwh = numericState(states2, device.last_energy_entity);
  if (kwh == null) {
    if (running && active) {
      const dailyDelta = finiteOrNull(active.lastDailyKwh) != null && finiteOrNull(active.startDailyKwh) != null ? active.lastDailyKwh - active.startDailyKwh : null;
      kwh = dailyDelta != null && dailyDelta >= 5e-4 ? dailyDelta : finiteOrNull(active.kwhIntegral) > 5e-4 ? active.kwhIntegral : null;
    } else if (last) {
      kwh = finiteOrNull(last.kwh);
    }
  }
  if (kwh == null && continuous) kwh = finiteOrNull(dailyKwh);
  let cost = numericState(states2, device.last_cost_entity);
  if (cost == null && kwh != null && price != null) cost = kwh * price;
  return {
    startMs,
    durationMinutes,
    kwh,
    cost,
    live: running && Boolean(active),
    /* `true` quando l'avvio — e quindi la durata — e' un «almeno»: chi
     * disegna puo' dirlo, invece di far passare per misura una supposizione. */
    avvioIncerto,
    startLabel: formatStartLabel(startMs, now, locale, avvioIncerto),
    durationLabel: continuous && durationMinutes == null ? "—" : avvioIncerto && durationMinutes != null ? `${pick("almeno", "at least", locale)} ${formatMinutesLabel(durationMinutes, locale)}` : formatMinutesLabel(durationMinutes, locale),
    energyLabel: formatKwhLabel(kwh),
    costLabel: formatCostLabel(cost)
  };
}
function applianceAlarm(device = {}, states2 = {}, mode = "") {
  if (mode === "unavailable") return true;
  if (qualcosaColora(device, states2)) return true;
  const snapshot = stateSnapshot(states2, device.alert_entity);
  if (!snapshot) return false;
  return eAccesa(snapshot.state);
}
function applianceDoor(device = {}, states2 = {}) {
  const snapshot = stateSnapshot(states2, device.door_entity);
  if (!snapshot) return null;
  const stato = clean4(snapshot.state).toLowerCase();
  if (!stato || stato === "unavailable" || stato === "unknown" || stato === "none") return null;
  return /^(on|open|opened|aperta|aperto|dooropen)$/.test(stato);
}
function applianceArtworkType(device = {}) {
  for (const candidate of [
    device.visual_key,
    device.device_type,
    device.type,
    device.icon,
    device.name,
    device.report_label
  ]) {
    const canonical = canonicalArtworkType(clean4(candidate));
    if (canonical) return canonical;
  }
  return "generic";
}
function applianceCardModel(device = {}, states2 = {}, options = {}) {
  const { rooms: rooms3 = [], locale = "it", now = 0, priceKwh = null, record = null, index = 0 } = options;
  const base = createApplianceViewModel(device, states2, rooms3, locale);
  const artworkType = applianceArtworkType(device);
  const continuous = isContinuousDevice(artworkType, device);
  const running = base.mode === "running";
  const remaining = running ? remainingInfo(device, states2, now, record) : remainingInfo(device, states2, now, null);
  const temperature = temperatureInfo(device, states2);
  const temperature2 = temperatureInfo(device, states2, 2);
  const daily = dailyEnergyKwh(device, states2);
  return Object.freeze({
    ...base,
    index,
    artworkType,
    accent: applianceAccent(artworkType),
    freezer: isFreezerDevice(device),
    continuous,
    running,
    remaining: running ? remaining : { ...remaining, seconds: null, fraction: null, label: "" },
    temperature,
    temperature2,
    power: powerInfo(device, base.watts, artworkType),
    cycle: lastCycleInfo(device, states2, {
      now,
      locale,
      record,
      priceKwh,
      dailyKwh: daily,
      continuous,
      running
    }),
    alarm: applianceAlarm(device, states2, base.mode),
    /* La porta, quando e' stata dichiarata: `true` aperta, `false` chiusa,
     * `null` quando non c'e' — e allora la card non ne parla. */
    door: applianceDoor(device, states2),
    dailyKwh: daily,
    /* Cosa sta facendo, in parole: la fase del programma, i gradi, i giri, il
     * programma. Un apparecchio senza integrazione non ne ha, e la card resta
     * quella di prima. */
    program: programFacts(device, states2, { locale, mode: base.mode })
  });
}

// src/sections/prese-section.js
var KEY5 = "__DASHBOARDMODERN_PRESE_SECTION__";
var state5 = root[KEY5] ||= { installed: false, frame: 0, firma: "" };
var PRESE_PAGE_ID = "page-prese";
var PRESE_TAB = "prese";
var CHIAVE = "cd_prese";
var ICONA_PRESA_PREDEFINITA = "mdi:power-plug";
function iconaPresaMarkup(icon2, size = 24) {
  const token = clean(icon2);
  const emoji = directEmoji(token);
  if (emoji) return esc(emoji);
  return iconGlyphMarkup("load", token || ICONA_PRESA_PREDEFINITA, { size });
}
function presiConfigurate() {
  const canonico = section("sockets", null);
  if (Array.isArray(canonico) && canonico.length) return normalizzaPrese(canonico);
  return normalizzaPrese(readJson(CHIAVE, []));
}
function salvaPrese(elenco) {
  const pulite = normalizzaPrese(elenco);
  const cambiato = writeJsonIfChanged(CHIAVE, pulite, { sync: false });
  try {
    root.DashboardModernModules?.store?.replaceSection?.("sockets", pulite)?.catch?.(() => {
    });
  } catch (_error) {
  }
  if (cambiato) {
    root.cdMarkDirty?.();
    root.cdSyncPush?.();
  }
  return pulite;
}
function stanze() {
  const canoniche = section("rooms", null);
  const elenco = Array.isArray(canoniche) && canoniche.length ? canoniche : readJson("cd_stanze", []);
  return Array.isArray(elenco) ? elenco : [];
}
function consumoDellaPresa(presa, states2) {
  const entity = clean(presa?.power);
  if (!entity) return "";
  const watt = wattsFromState(states2?.[entity]);
  return watt == null ? "" : formatPowerLabel(watt);
}
function vistaDi(presa, states2 = allStates()) {
  return {
    ...lightView(presa.entity, {
      name: presa.name,
      state: states2?.[presa.entity],
      room: presa.room_id,
      comandabile: siComanda(presa.entity)
    }),
    /* La scheda e' quella delle luci, e una luce un wattmetro non ce l'ha: il
     * campo esce solo di qui, e li' si disegna solo se c'e'. */
    consumo: consumoDellaPresa(presa, states2),
    /* «Riquadri con l'immagine»: la foto o il disegno della presa, che la
     * card delle luci sa mostrare. */
    immagine: presa.immagine || null
  };
}
function ultimaPagina() {
  const pagine = doc?.querySelectorAll?.(".page");
  return pagine?.length ? pagine[pagine.length - 1] : null;
}
function ensurePresePage() {
  if (!doc) return null;
  let pagina = doc.getElementById(PRESE_PAGE_ID);
  if (pagina) return pagina;
  const sorella = ultimaPagina();
  if (!sorella?.parentElement) return null;
  pagina = doc.createElement("section");
  pagina.className = "page";
  pagina.id = PRESE_PAGE_ID;
  pagina.innerHTML = `<div class="dm-lucip-wrap" id="prese-wrap"></div>`;
  sorella.after(pagina);
  return pagina;
}
function ensurePreseTab() {
  if (!doc) return null;
  let voce = doc.querySelector(`.tab[data-tab="${PRESE_TAB}"]`);
  if (voce) return voce;
  const barra = doc.querySelector("nav.tabs");
  if (!barra) return null;
  const dopo = barra.querySelector('.tab[data-tab="luci"]');
  voce = doc.createElement("button");
  voce.className = "tab";
  voce.dataset.tab = PRESE_TAB;
  voce.id = `tab-${PRESE_TAB}`;
  voce.innerHTML = `<span class="icon">🔌</span><span class="text">${esc(t("Prese", "Sockets"))}</span>`;
  voce.addEventListener("click", () => {
    for (const nodo of doc.querySelectorAll(".tab")) nodo.classList.remove("active");
    for (const nodo of doc.querySelectorAll(".page")) nodo.classList.remove("active");
    voce.classList.add("active");
    ensurePresePage()?.classList.add("active");
    if (root.navigator?.vibrate) root.navigator.vibrate(5);
    schedule2();
  });
  if (dopo) dopo.after(voce);
  else barra.append(voce);
  return voce;
}
function insegnaLaVisibilita() {
  const precedente = root.cdNavVisMap;
  if (typeof precedente !== "function" || precedente.__dmPrese) return;
  const avvolta = function cdNavVisMap(...args) {
    const mappa = precedente.apply(this, args) || {};
    return { ...mappa, [PRESE_TAB]: PRESE_TAB };
  };
  Object.assign(avvolta, precedente);
  avvolta.__dmPrese = true;
  avvolta.__dmPrevious = precedente;
  root.cdNavVisMap = avvolta;
}
function gruppoMarkup(gruppo, states2) {
  const viste = gruppo.prese.map((presa) => vistaDi(presa, states2));
  const riepilogo = lightSummary(viste);
  return `<div class="dm-lucip-room" data-dm-prese-group="${esc(gruppo.room)}" role="heading" aria-level="3">
      <span class="dm-lucip-room-name">${esc(gruppo.room)}</span>
      <span class="dm-lucip-room-count">${pageSummaryMarkup(riepilogo)}</span>
    </div>
    <div class="dm-lucip-grid">${viste.map((vista) => pageCardMarkup(vista)).join("")}</div>`;
}
function vuotoMarkup() {
  return `<div class="dm-lucip-empty">
      <strong>${esc(t("Nessuna presa configurata", "No socket configured"))}</strong>
    </div>`;
}
function firma(gruppi, states2) {
  return gruppi.flatMap(
    (gruppo) => gruppo.prese.map(
      (presa) => `${gruppo.room}~${presa.entity}~${presa.name}~${clean(states2?.[presa.entity]?.state)}~${siComanda(presa.entity)}~${consumoDellaPresa(presa, states2)}~${JSON.stringify(presa.immagine || null)}`
    )
  ).join("|");
}
function dipingi() {
  const pagina = ensurePresePage();
  const contenitore = pagina?.querySelector?.("#prese-wrap");
  if (!contenitore) return;
  if (!paginaVisibile(PRESE_PAGE_ID)) return;
  const states2 = allStates();
  const gruppi = presePerStanza(presiConfigurate(), stanze(), t("Altre zone", "Other areas"));
  const attuale = firma(gruppi, states2);
  if (contenitore.dataset.firma === attuale && contenitore.firstElementChild) return;
  contenitore.dataset.firma = attuale;
  contenitore.innerHTML = gruppi.length ? gruppi.map((gruppo) => gruppoMarkup(gruppo, states2)).join("") : vuotoMarkup();
}
function schedule2() {
  if (state5.frame) return;
  state5.frame = root.requestAnimationFrame?.(() => {
    state5.frame = 0;
    insegnaLaVisibilita();
    ensurePreseTab();
    dipingi();
  });
  if (!state5.frame) {
    insegnaLaVisibilita();
    ensurePreseTab();
    dipingi();
  }
}
function opzioniStanza(scelta) {
  const elenco = stanze();
  const attuale = clean(scelta);
  return [
    `<option value="">— ${esc(t("Altre zone", "Other areas"))} —</option>`,
    ...elenco.map((stanza) => {
      const id = clean(stanza?.id) || clean(stanza?.name);
      const nome = clean(stanza?.name) || id;
      return `<option value="${esc(id)}"${id === attuale ? " selected" : ""}>${esc(nome)}</option>`;
    })
  ].join("");
}
function rigaMarkup(presa, indice) {
  const stanza = stanze().find((voce) => clean(voce?.id) === presa.room_id);
  return `<article class="ed-row dm-presa-row" data-presa-index="${indice}">
    <div class="dm-presa-icon" aria-hidden="true">${iconaPresaMarkup(presa.icon, 22)}</div>
    <div class="ed-row-main">
      <div class="ed-row-new">${esc(presa.name)}</div>
      <div class="ed-row-old mono">${esc(presa.entity)}${stanza ? ` · 🏠 ${esc(clean(stanza.name))}` : ""}${presa.power ? ` · ⚡ ${esc(presa.power)}` : ""}</div>
    </div>
    <button type="button" class="ed-del" data-presa-edit title="${esc(t("Modifica", "Edit"))}">✏️</button>
    <button type="button" class="ed-del" data-presa-del title="${esc(t("Elimina", "Delete"))}">🗑️</button>
  </article>`;
}
function renderPreseEditor(target) {
  if (!target) return false;
  const prese = presiConfigurate();
  const modifica = state5.modifica ?? null;
  const corrente2 = modifica === null ? null : prese[modifica];
  target.innerHTML = `<section class="ed-form dm-prese-editor" data-dm-prese-editor>
    ${root.cdSecToggleHtml?.("prese") || ""}
    <div class="ed-intro">${esc(
    t(
      "Le prese di casa: la TV del salotto, quella della camera, il Firestick, il modem. Si accendono e si spengono come le luci, ma stanno per conto loro — cosi' «spegni tutte le luci» non spegne il modem.",
      "The sockets around the house: the living-room TV, the bedroom one, the Firestick, the modem. They switch on and off like lights, but they live on their own — so «turn all lights off» does not turn off the modem."
    )
  )}</div>
    <div class="ed-list">${prese.length ? prese.map((presa, indice) => rigaMarkup(presa, indice)).join("") : `<div class="ed-empty">${esc(t("Nessuna presa", "No socket"))}</div>`}</div>
    <div class="ed-sec-title">${corrente2 ? `✏️ ${esc(t("Modifica presa", "Edit socket"))}` : `＋ ${esc(t("Aggiungi presa", "Add socket"))}`}</div>
    <label class="ed-slot"><span class="ed-slot-lbl">${esc(t("Nome", "Name"))}</span><input id="ed-presa-name" class="ed-input" value="${esc(corrente2?.name || "")}" placeholder="${esc(t("TV Salotto", "Living-room TV"))}"></label>
    <label class="ed-slot"><span class="ed-slot-lbl">${esc(t("Entità Home Assistant", "Home Assistant entity"))}</span><span class="ed-form-row"><input id="ed-presa-ent" class="ed-input mono" value="${esc(corrente2?.entity || "")}" placeholder="switch.tv_salotto" autocomplete="off" spellcheck="false"><button type="button" class="dm-entity-picker" data-presa-pick aria-label="${esc(t("Scegli entità", "Choose entity"))}">🔍</button></span></label>
    <label class="ed-slot"><span class="ed-slot-lbl">${esc(t("Consumo (facoltativo)", "Power draw (optional)"))}</span><span class="ed-form-row"><input id="ed-presa-power" class="ed-input mono" value="${esc(corrente2?.power || "")}" placeholder="sensor.tv_salotto_power" autocomplete="off" spellcheck="false"><button type="button" class="dm-entity-picker" data-presa-power-pick aria-label="${esc(t("Scegli entità", "Choose entity"))}">🔍</button></span></label>
    <div class="ed-hint">${esc(
    t(
      "Il wattmetro della presa, se ce l'ha: la card scrive quanto sta consumando accanto allo stato. Senza, la card resta com'è.",
      "The socket's power meter, if it has one: the card writes how much it is drawing next to its state. Without it the card stays as it is."
    )
  )}</div>
    <div class="ed-form-row">
      <label class="ed-slot"><span class="ed-slot-lbl">${esc(t("Icona", "Icon"))}</span><span class="ed-form-row dm-presa-icon-row"><input id="ed-presa-icon" class="ed-input" value="${esc(corrente2?.icon || ICONA_PRESA_PREDEFINITA)}" hidden><button type="button" class="dm-presa-icon-btn" data-presa-icon-pick aria-label="${esc(t("Scegli icona dal catalogo", "Choose icon from the catalog"))}" title="${esc(t("Scegli icona dal catalogo", "Choose icon from the catalog"))}">${iconaPresaMarkup(corrente2?.icon, 26)}</button></span></label>
      <label class="ed-slot"><span class="ed-slot-lbl">${esc(t("Stanza", "Room"))}</span><select id="ed-presa-room" class="ed-input">${opzioniStanza(corrente2?.room_id)}</select></label>
    </div>
    <label class="ed-slot dm-presa-lock"><span class="ed-slot-lbl">${esc(t("Si vede ma non si comanda", "Shown but not controllable"))}</span><span class="ed-form-row dm-solo-lettura-riga"><input type="checkbox" id="ed-presa-lock" ${corrente2 && !siComanda(corrente2.entity) ? "checked" : ""}><small>${esc(
    t(
      "Per le prese che non vanno spente: il frigo, il modem, il congelatore. La riga resta dov'è, il tasto smette di rispondere.",
      "For sockets that must not be switched off: the fridge, the modem, the freezer. The row stays where it is, the button stops responding."
    )
  )}</small></span></label>
    ${bloccoImmagineMarkup({
    chiave: CHIAVE_DEL_BLOCCO,
    immagine: state5.immagine !== void 0 ? state5.immagine : corrente2?.immagine,
    nome: corrente2?.name || "",
    accento: "#f59e0b"
  })}
    <output data-presa-error class="dm-presa-error"></output>
    <button type="button" class="ed-btn-add" data-presa-save>${corrente2 ? `💾 ${esc(t("Salva modifiche", "Save changes"))}` : `＋ ${esc(t("Aggiungi presa", "Add socket"))}`}</button>
    ${corrente2 ? `<button type="button" class="ed-btn-add" data-presa-cancel>${esc(t("Annulla modifica", "Cancel edit"))}</button>` : ""}
  </section>`;
  const campoIcona = target.querySelector("#ed-presa-icon");
  const bottoneIcona = target.querySelector("[data-presa-icon-pick]");
  if (campoIcona && bottoneIcona) {
    const dipingiIcona = () => {
      bottoneIcona.innerHTML = iconaPresaMarkup(campoIcona.value, 26);
    };
    campoIcona.addEventListener("input", dipingiIcona);
    campoIcona.addEventListener("change", dipingiIcona);
  }
  return true;
}
var CHIAVE_DEL_BLOCCO = "presa";
function onImmagine(event) {
  if (event.detail?.chiave !== CHIAVE_DEL_BLOCCO) return;
  state5.immagine = event.detail.immagine || null;
}
function leggiModulo() {
  return {
    name: clean(doc?.getElementById("ed-presa-name")?.value),
    entity: clean(doc?.getElementById("ed-presa-ent")?.value),
    power: clean(doc?.getElementById("ed-presa-power")?.value),
    icon: clean(doc?.getElementById("ed-presa-icon")?.value) || ICONA_PRESA_PREDEFINITA,
    room_id: clean(doc?.getElementById("ed-presa-room")?.value),
    bloccata: Boolean(doc?.getElementById("ed-presa-lock")?.checked)
  };
}
function ridisegnaScheda() {
  const corpo2 = doc?.getElementById("ed-body");
  if (corpo2?.querySelector("[data-dm-prese-editor]")) renderPreseEditor(corpo2);
}
function onEditorClick(event) {
  const pannello = event.target?.closest?.("[data-dm-prese-editor]");
  if (!pannello) return;
  const prese = presiConfigurate();
  if (event.target.closest("[data-presa-pick]")) {
    event.preventDefault();
    root.wzPickEntity?.(doc.getElementById("ed-presa-ent"));
    return;
  }
  if (event.target.closest("[data-presa-power-pick]")) {
    event.preventDefault();
    root.wzPickEntity?.(doc.getElementById("ed-presa-power"));
    return;
  }
  if (event.target.closest("[data-presa-icon-pick]")) {
    event.preventDefault();
    openIconPicker(doc.getElementById("ed-presa-icon"), "load");
    return;
  }
  if (event.target.closest("[data-presa-cancel]")) {
    event.preventDefault();
    state5.modifica = null;
    state5.immagine = void 0;
    ridisegnaScheda();
    return;
  }
  if (event.target.closest("[data-presa-save]")) {
    event.preventDefault();
    const modulo = leggiModulo();
    const errore = pannello.querySelector("[data-presa-error]");
    if (!eEntitaDiPresa(modulo.entity)) {
      if (errore)
        errore.textContent = t(
          "Inserisci un'entità valida (switch, input_boolean, light o fan).",
          "Enter a valid entity (switch, input_boolean, light or fan)."
        );
      return;
    }
    const indice2 = state5.modifica ?? null;
    const gia = prese.findIndex((presa) => presa.entity === modulo.entity);
    if (gia >= 0 && gia !== indice2) {
      if (errore)
        errore.textContent = t(
          "Questa entità è già configurata.",
          "This entity is already configured."
        );
      return;
    }
    if (errore) errore.textContent = "";
    const elenco = prese.slice();
    const voce = {
      ...indice2 === null ? {} : elenco[indice2],
      name: modulo.name,
      entity: modulo.entity,
      icon: modulo.icon,
      room_id: modulo.room_id,
      power: modulo.power
    };
    if (state5.immagine !== void 0) {
      if (state5.immagine) voce.immagine = state5.immagine;
      else delete voce.immagine;
    }
    const entitaPrima = indice2 === null ? "" : clean(elenco[indice2]?.entity);
    if (entitaPrima && entitaPrima !== clean(voce.entity)) segnaSoloLettura(entitaPrima, false);
    if (indice2 === null) elenco.push(voce);
    else elenco[indice2] = voce;
    salvaPrese(elenco);
    segnaSoloLettura(modulo.entity, modulo.bloccata);
    state5.modifica = null;
    state5.immagine = void 0;
    ridisegnaScheda();
    schedule2();
    return;
  }
  const riga2 = event.target.closest("[data-presa-index]");
  if (!riga2) return;
  const indice = Number(riga2.dataset.presaIndex);
  if (!Number.isFinite(indice) || !prese[indice]) return;
  if (event.target.closest("[data-presa-edit]")) {
    event.preventDefault();
    state5.modifica = state5.modifica === indice ? null : indice;
    state5.immagine = void 0;
    ridisegnaScheda();
    return;
  }
  if (event.target.closest("[data-presa-del]")) {
    event.preventDefault();
    const nome = prese[indice].name;
    const domanda = t(`Elimino "${nome}"?`, `Remove "${nome}"?`);
    if (root.confirm && !root.confirm(domanda)) return;
    state5.modifica = null;
    state5.immagine = void 0;
    const entitaVia = clean(prese[indice]?.entity);
    if (entitaVia) segnaSoloLettura(entitaVia, false);
    salvaPrese(prese.filter((_presa, posizione) => posizione !== indice));
    ridisegnaScheda();
    schedule2();
  }
}
function installStyles3() {
  installStyle(
    "dm-prese-section-style",
    `
      #page-prese .dm-lucip-empty{display:grid;gap:6px;padding:22px 18px;border:1px dashed var(--divider-color,#dbe4ee);border-radius:18px;background:var(--card-bg,#fff);text-align:center}
      #page-prese .dm-lucip-empty strong{font-size:14px;font-weight:900}
      #page-prese .dm-lucip-empty span{font-size:12px;color:var(--secondary-text-color,#64748b);font-weight:700}
      .dm-prese-editor .dm-presa-row{align-items:center}
      .dm-prese-editor .dm-presa-icon{flex:0 0 auto;font-size:20px;width:30px;text-align:center}
      .dm-prese-editor .dm-presa-icon svg{display:block;margin:0 auto}
      .dm-prese-editor .dm-presa-icon-row{align-items:center}
      .dm-prese-editor .dm-presa-icon-btn{display:grid;place-items:center;width:52px;height:44px;padding:6px;
        border:1px solid var(--divider-color,#dbe4ee);border-radius:12px;cursor:pointer;
        background:linear-gradient(145deg,color-mix(in srgb,var(--primary-color,#0ea5e9) 10%,var(--card-background-color,#fff)),var(--card-background-color,#fff))}
      .dm-prese-editor .dm-presa-icon-btn:hover{filter:brightness(1.04)}
      .dm-prese-editor .dm-presa-icon-btn svg{display:block}
      .dm-prese-editor .dm-presa-error:empty{display:none}
      .dm-prese-editor .dm-presa-error{display:block;margin:6px 0 0;color:#b91c1c;font-size:12px;font-weight:800}
      .dm-prese-editor .dm-presa-lock small{display:block;margin-top:3px;color:var(--secondary-text-color,#64748b);font-size:11px;font-weight:700;line-height:1.35}
    `
  );
}
function installPreseSection() {
  if (!doc || state5.installed) return;
  state5.installed = true;
  installStyles3();
  ensurePresePage();
  insegnaLaVisibilita();
  ensurePreseTab();
  doc.addEventListener("click", onEditorClick);
  doc.addEventListener(EVENTO_IMMAGINE, onImmagine);
  onEditorRedraw("__dmPreseEditor", ridisegnaScheda);
  for (const nome of ["render", "cdApplyNavVis"]) wrapFunction(nome, "__dmPreseSection", schedule2);
  quandoSiCambiaPagina(schedule2);
  for (const evento of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:states-ready",
    "dashboardmodern:state-changed",
    "dashboardmodern:persistence-restored"
  ])
    root.addEventListener?.(evento, schedule2);
  schedule2();
}

// src/core/avviso-chat.js
var EVENTO_DI_CASA = "dashboardmodern_chat";
var EVENTO_STATO = "dashboardmodern:chat-stato";
var CHIAVE_TESSERA = "assistenza";
var ANTEPRIMA_MAX = 120;
var pulito = (valore) => String(valore ?? "").trim();
function anteprima(testo, massimo = ANTEPRIMA_MAX) {
  const piatto = pulito(testo).replace(/\s+/g, " ");
  const tetto = Math.max(1, Math.floor(Number(massimo) || ANTEPRIMA_MAX));
  if (piatto.length <= tetto) return piatto;
  return `${piatto.slice(0, Math.max(1, tetto - 1)).trimEnd()}…`;
}
function statoDellaChat(grezzo) {
  const unread = Math.max(0, Math.floor(Number(grezzo?.unread) || 0));
  return {
    enabled: Boolean(grezzo?.enabled),
    unread,
    preview: unread ? anteprima(grezzo?.preview) : "",
    writtenAt: unread ? Number(grezzo?.written_at ?? grezzo?.writtenAt) || 0 : 0
  };
}
function eUnEventoDellaChat(messaggio) {
  return messaggio?.type === "event" && pulito(messaggio?.event?.event_type) === EVENTO_DI_CASA;
}
function paroleDelleRisposte(quante) {
  const n = Math.max(0, Math.floor(Number(quante) || 0));
  if (n === 1) return pick("1 risposta nuova", "1 new reply");
  return pick(`${n} risposte nuove`, `${n} new replies`);
}
function tesseraDellaChat(stato) {
  const letto = statoDellaChat(stato);
  if (!letto.enabled || !letto.unread) return null;
  return {
    key: CHIAVE_TESSERA,
    accent: "#22c55e",
    icon: "💬",
    label: pick("Assistenza", "Support"),
    value: String(letto.unread),
    caption: letto.preview || paroleDelleRisposte(letto.unread),
    ring: null,
    alert: true,
    attiva: true,
    risposte: letto.unread,
    anteprima: letto.preview,
    scrittoIl: letto.writtenAt
  };
}

// src/sections/assistenza-section.js
var WS_STATE = "dashboardmodern/chat/state";
var WS_THREAD = "dashboardmodern/chat/thread";
var WS_SEND = "dashboardmodern/chat/send";
var WS_FORGET = "dashboardmodern/chat/forget";
var WS_QUEUE = "dashboardmodern/chat/queue";
var WS_OPEN = "dashboardmodern/chat/open";
var WS_ANSWER = "dashboardmodern/chat/answer";
var WS_DROP = "dashboardmodern/chat/drop";
var WS_TYPES = Object.freeze([
  WS_STATE,
  WS_THREAD,
  WS_SEND,
  WS_FORGET,
  WS_QUEUE,
  WS_OPEN,
  WS_ANSWER,
  WS_DROP
]);
var MAX_TESTO = 4e3;
var state6 = {
  installed: false,
  enabled: false,
  console: false,
  opened: false,
  name: "",
  unread: 0,
  /* L'ultima risposta non letta, in breve, e quando e' arrivata: sono quello
   * che la tessera in Home mostra prima che qualcuno apra la finestra. */
  preview: "",
  writtenAt: 0,
  /* La stessa risposta, senza il taglio della tessera. */
  testo: "",
  messages: [],
  conversazioni: [],
  linea: "",
  filo: [],
  tab: "mia",
  busy: false,
  avviso: "",
  /* La conversazione col cestino gia' armato: il primo tocco arma, il secondo
   * cancella. Una sola, perche' armarne due insieme vorrebbe dire due tasti
   * rossi accanto e nessuno che sappia piu' quale stava per premere. */
  daButtare: "",
  /* Quello che si sta scrivendo, perche' un ridisegno non se lo porti via. */
  bozza: ""
};
function lingua() {
  try {
    return clean(getLocale()) || "";
  } catch (_errore) {
    return "";
  }
}
function broker() {
  return root.DashboardModernEnergyService?.broker || null;
}
async function chiedi(type, payload = {}) {
  const canale = broker();
  if (typeof canale?.request !== "function") {
    throw new Error(t("Plancia non collegata.", "Dashboard not connected."));
  }
  return canale.request({ type, ...payload });
}
function quando(scrittoIl) {
  const numero5 = Number(scrittoIl) || 0;
  if (!numero5) return "";
  const data = new Date(numero5);
  const oggi = /* @__PURE__ */ new Date();
  const stessoGiorno2 = data.getFullYear() === oggi.getFullYear() && data.getMonth() === oggi.getMonth() && data.getDate() === oggi.getDate();
  const ora2 = data.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return stessoGiorno2 ? ora2 : `${data.toLocaleDateString()} ${ora2}`;
}
function avvertenzaMarkup() {
  return `
    <div class="dm-chat-patto">
      <div class="dm-chat-patto-ico" aria-hidden="true">🔒</div>
      <div>${esc(
    t(
      "Quello che scrivi qui arriva a chi mantiene la plancia, e a nessun altro. Non passa da GitHub e non diventa pubblico. Insieme al messaggio partono solo la versione della plancia, quella di Home Assistant e la lingua. Puoi cancellare la conversazione quando vuoi.",
      "What you write here reaches whoever maintains the dashboard, and nobody else. It does not go through GitHub and does not become public. Along with the message only the dashboard version, the Home Assistant version and the language are sent. You can delete the conversation whenever you want."
    )
  )}</div>
    </div>`;
}
function messaggioMarkup(riga2, dallaConsole = false) {
  const daConsole = clean(riga2?.da) === "console";
  const mio = dallaConsole ? daConsole : !daConsole;
  const ora2 = quando(riga2?.scritto_il);
  return `
    <div class="dm-chat-riga ${mio ? "mia" : "sua"}">
      <div class="dm-chat-bolla">
        <div class="dm-chat-testo">${esc(clean(riga2?.testo))}</div>
        ${ora2 ? `<div class="dm-chat-ora">${esc(ora2)}</div>` : ""}
      </div>
    </div>`;
}
function filoMarkup(messaggi, dallaConsole = false) {
  const righe = Array.isArray(messaggi) ? messaggi : [];
  if (!righe.length) {
    return `
      <div class="dm-chat-vuoto">
        <div class="dm-chat-vuoto-ico" aria-hidden="true">💬</div>
        <div>${esc(
      t(
        "Scrivi pure: dall'altra parte c'e' una persona, non un modulo.",
        "Go ahead and write: on the other side there is a person, not a form."
      )
    )}</div>
      </div>`;
  }
  return `<div class="dm-chat-filo" data-dm-chat="filo">${righe.map((riga2) => messaggioMarkup(riga2, dallaConsole)).join("")}</div>`;
}
var EMOJI_DELLA_CHAT = Object.freeze([
  "🙂",
  "😀",
  "😅",
  "😉",
  "😊",
  "🤔",
  "😐",
  "😕",
  "😢",
  "😱",
  "👍",
  "👎",
  "🙏",
  "👏",
  "💪",
  "🤝",
  "👋",
  "🤞",
  "✅",
  "❌",
  "⚠️",
  "❓",
  "❗",
  "💡",
  "🔧",
  "🔌",
  "🔋",
  "📷",
  "📎",
  "🏠",
  "🚗",
  "☀️",
  "🌧️",
  "🔥",
  "❄️",
  "💧",
  "🎉",
  "❤️",
  "⏳",
  "📅"
]);
function conLEmoji(testo = "", emoji = "", inizio = null, fine = null, massimo = Infinity) {
  const base = String(testo ?? "");
  const segno2 = String(emoji ?? "");
  const dentro = (valore, difetto) => Number.isInteger(valore) && valore >= 0 ? Math.min(valore, base.length) : difetto;
  const da = dentro(inizio, base.length);
  const a = Math.max(da, dentro(fine, da));
  if (!segno2) return { testo: base, cursore: a, pieno: false };
  const prossimo = `${base.slice(0, da)}${segno2}${base.slice(a)}`;
  if (prossimo.length > massimo) return { testo: base, cursore: a, pieno: true };
  return { testo: prossimo, cursore: da + segno2.length, pieno: false };
}
function emojiMarkup() {
  return `
    <div class="dm-chat-emoji" data-dm-chat="emoji" hidden>
      ${EMOJI_DELLA_CHAT.map(
    (segno2) => `<button type="button" class="dm-chat-emoji-uno" data-dm-emoji="${esc(segno2)}"
             tabindex="-1" aria-label="${esc(segno2)}">${esc(segno2)}</button>`
  ).join("")}
    </div>`;
}
function casellaMarkup(dove) {
  const bozza = state6.bozza || "";
  const rimasti = MAX_TESTO - bozza.length;
  return `
    <div class="dm-chat-campo">
      <textarea id="${dove}" rows="3" maxlength="${MAX_TESTO}" placeholder="${esc(
    t("Scrivi il tuo messaggio…", "Write your message…")
  )}">${esc(bozza)}</textarea>
      ${emojiMarkup()}
      <div class="dm-chat-sotto">
        <button type="button" class="dm-chat-emoji-apri" data-dm-chat="emoji-apri"
          aria-expanded="false" aria-label="${esc(t("Metti un'emoji", "Add an emoji"))}"
          title="${esc(t("Metti un'emoji", "Add an emoji"))}">🙂</button>
        <span class="dm-chat-rimasti" data-dm-chat="rimasti">${rimasti}</span>
        <button type="button" class="dm-chat-btn" data-dm-chat="manda"
          ${state6.busy ? "disabled" : ""}>${esc(
    state6.busy ? t("Invio…", "Sending…") : t("Manda", "Send")
  )}</button>
      </div>
    </div>`;
}
function avvisoMarkup() {
  if (!state6.avviso) return "";
  const male = state6.avviso.startsWith("!");
  return `<div class="dm-chat-avviso${male ? " male" : ""}">${esc(
    male ? state6.avviso.slice(1) : state6.avviso
  )}</div>`;
}
function nomeMarkup() {
  return `
    <div class="dm-chat-nome">
      <label for="dm-chat-comechiamo">${esc(
    t("Come ti chiami (facoltativo)", "Your name (optional)")
  )}</label>
      <input id="dm-chat-comechiamo" type="text" maxlength="60"
        value="${esc(state6.name)}" placeholder="${esc(
    t("Lascia vuoto se preferisci", "Leave empty if you prefer")
  )}">
    </div>`;
}
function miaMarkup() {
  const patto = state6.messages.length ? "" : avvertenzaMarkup();
  const cancella2 = state6.messages.length ? `<div class="dm-chat-azioni">
         <button type="button" class="dm-chat-btn chiaro" data-dm-chat="cancella">${esc(
    t("Cancella la conversazione", "Delete the conversation")
  )}</button>
       </div>` : "";
  return `${patto}${filoMarkup(state6.messages)}${nomeMarkup()}${casellaMarkup(
    "dm-chat-mio"
  )}${cancella2}`;
}
function buttaMarkup(linea, lungo = false) {
  const armato = state6.daButtare === linea;
  const titolo = t("Cancella la conversazione", "Delete the conversation");
  const scritta = armato ? t("Confermi?", "Confirm?") : lungo ? titolo : "🗑";
  return `
    <button type="button" class="dm-chat-butta${armato ? " armato" : ""}${lungo ? " lungo" : ""}" data-dm-chat-butta="${esc(linea)}" ${state6.busy ? "disabled" : ""}
      title="${esc(titolo)}" aria-label="${esc(titolo)}">${esc(scritta)}</button>`;
}
function codaMarkup(conversazioni = state6.conversazioni) {
  const righe = Array.isArray(conversazioni) ? conversazioni : [];
  if (!righe.length) {
    return `<div class="dm-chat-vuoto">${esc(
      t("Nessuna conversazione aperta.", "No open conversation.")
    )}</div>`;
  }
  return `<div class="dm-chat-coda">${righe.map((voce) => {
    const linea = clean(voce?.id);
    const nome = clean(voce?.nome) || linea.slice(0, 12);
    const nonLetti = Number(voce?.non_letti) || 0;
    const note = [clean(voce?.versione), clean(voce?.ha), clean(voce?.lingua)].filter(Boolean).join(" · ");
    return `
        <div class="dm-chat-voce${state6.linea === linea ? " aperta" : ""}">
          <button type="button" class="dm-chat-voce-apri"
            data-dm-chat-linea="${esc(linea)}">
            <div class="dm-chat-voce-testa">
              <span class="dm-chat-voce-nm">${esc(nome)}</span>
              ${nonLetti ? `<span class="dm-chat-segno">${nonLetti}</span>` : ""}
            </div>
            <div class="dm-chat-voce-ult">${esc(clean(voce?.ultimo))}</div>
            ${note ? `<div class="dm-chat-voce-note">${esc(note)}</div>` : ""}
          </button>
          ${buttaMarkup(linea)}
        </div>`;
  }).join("")}</div>`;
}
function consoleMarkup() {
  if (!state6.linea) return codaMarkup();
  return `
    <div class="dm-chat-azioni fra">
      <button type="button" class="dm-chat-btn chiaro" data-dm-chat="indietro">${esc(
    t("← Tutte le conversazioni", "← All conversations")
  )}</button>
      ${buttaMarkup(state6.linea, true)}
    </div>
    ${filoMarkup(state6.filo, true)}
    ${casellaMarkup("dm-chat-console")}`;
}
function schedeMarkup() {
  if (!state6.console) return "";
  const voci = [
    ["mia", t("La mia", "Mine")],
    ["coda", t("Conversazioni", "Conversations")]
  ];
  return `<div class="dm-chat-tabs">${voci.map(
    ([id, nome]) => `<button type="button" class="dm-chat-tab${state6.tab === id ? " attiva" : ""}" data-dm-chat-tab="${id}">${esc(nome)}</button>`
  ).join("")}</div>`;
}
function tesseraMarkup() {
  const pallino = state6.unread ? `<span class="dm-chat-badge">${state6.unread}</span>` : "";
  return `
    <div class="cfg-card-ico" style="--cc-rgb: 34,197,94;">💬</div>
    <div class="cfg-card-txt">
      <div class="cfg-card-nm">${esc(t("Assistenza", "Support"))}${pallino}</div>
      <div class="cfg-card-ds">${esc(
    t(
      "Scrivi a chi mantiene la plancia: conversazione privata, non passa da GitHub",
      "Write to whoever maintains the dashboard: a private conversation, not through GitHub"
    )
  )}</div>
    </div>
    <div class="cfg-card-arrow">›</div>`;
}
function installaTessera() {
  annuncia();
  const griglia = doc?.querySelector?.("#page-config .cfg-grid");
  if (!griglia) return false;
  let tessera = doc.getElementById("dm-chat-card");
  if (!state6.enabled) {
    tessera?.remove();
    return true;
  }
  if (!tessera) {
    tessera = doc.createElement("div");
    tessera.className = "cfg-card dm-chat-card";
    tessera.id = "dm-chat-card";
    tessera.addEventListener("click", () => apri());
    griglia.append(tessera);
  }
  tessera.innerHTML = tesseraMarkup();
  return true;
}
var ultimoAnnuncio = "";
function statoDellaChat2() {
  return {
    enabled: state6.enabled,
    unread: state6.unread,
    preview: state6.preview,
    writtenAt: state6.writtenAt,
    /* Per la finestra in Home: l'ultima risposta come l'ha data il backend,
     * senza il taglio della tessera, e l'ultima domanda di casa se il filo e'
     * gia' stato letto. Senza, la finestra non le disegna. */
    testo: state6.unread ? state6.testo : "",
    domanda: state6.unread ? ultimaDomanda() : null
  };
}
function ultimaDomanda() {
  const righe = Array.isArray(state6.messages) ? state6.messages : [];
  for (let indice = righe.length - 1; indice >= 0; indice -= 1) {
    const riga2 = righe[indice];
    if (clean(riga2?.da) === "console") continue;
    const testo = clean(riga2?.testo);
    if (testo) return { testo, scrittoIl: Number(riga2?.scritto_il) || 0 };
  }
  return null;
}
async function rispondiDallaHome(testo) {
  const frase = clean(testo).slice(0, MAX_TESTO);
  if (!frase) return;
  try {
    await chiedi(WS_SEND, { message: frase, name: state6.name, locale: lingua() });
  } catch (errore) {
    state6.bozza = frase;
    state6.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  }
  apri();
}
function annuncia() {
  const adesso = statoDellaChat2();
  const firma2 = JSON.stringify(adesso);
  if (firma2 === ultimoAnnuncio) return false;
  ultimoAnnuncio = firma2;
  try {
    root.dispatchEvent?.(new CustomEvent(EVENTO_STATO, { detail: adesso }));
  } catch (_errore) {
  }
  return true;
}
function lettaTutta() {
  state6.unread = 0;
  state6.preview = "";
  state6.writtenAt = 0;
  state6.testo = "";
}
var orecchio = { id: 0, socket: null, gestore: null, controllato: 0 };
var OGNI_QUANTO_SI_CONTROLLA = 1e4;
function presaDelGuscio() {
  const socket = lexicalGlobal("ws");
  const pending = lexicalGlobal("pendingWsCallbacks");
  if (!socket || socket.readyState !== 1 || !pending) return null;
  return { socket, pending };
}
function inAscolto(presa = presaDelGuscio()) {
  return Boolean(
    presa && orecchio.id && presa.socket === orecchio.socket && presa.pending[orecchio.id] === orecchio.gestore
  );
}
function ascolta() {
  const presa = presaDelGuscio();
  if (!presa) return false;
  if (inAscolto(presa)) return true;
  let id;
  try {
    id = root.eval("msgId++");
  } catch (_errore) {
    return false;
  }
  if (!Number.isFinite(Number(id))) return false;
  const gestore = (messaggio) => {
    if (eUnEventoDellaChat(messaggio)) ricaricaStato();
  };
  gestore.keepAlive = true;
  presa.pending[id] = gestore;
  try {
    presa.socket.send(
      JSON.stringify({ id, type: "subscribe_events", event_type: EVENTO_DI_CASA })
    );
  } catch (_errore) {
    delete presa.pending[id];
    return false;
  }
  orecchio.id = id;
  orecchio.socket = presa.socket;
  orecchio.gestore = gestore;
  return true;
}
function controllaLOrecchio() {
  const adesso = Date.now();
  if (adesso - orecchio.controllato < OGNI_QUANTO_SI_CONTROLLA) return;
  orecchio.controllato = adesso;
  ascolta();
}
function finestra() {
  let modale = doc?.getElementById?.("dm-chat-modal");
  if (modale) return modale;
  if (!doc?.body) return null;
  modale = doc.createElement("div");
  modale.className = "modal-wrapper";
  modale.id = "dm-chat-modal";
  modale.innerHTML = `
    <div class="modal-card dm-chat-pannello" role="dialog" aria-modal="true"
         aria-labelledby="dm-chat-titolo">
      <div class="cfg-hero dm-chat-hero">
        <div class="cfg-hero-ico" aria-hidden="true">💬</div>
        <div class="cfg-hero-txt">
          <div class="cfg-hero-title" id="dm-chat-titolo" data-dm-chat="titolo"></div>
          <div class="cfg-hero-sub" data-dm-chat="sottotitolo"></div>
        </div>
        <button class="ev-waw-close" type="button" data-dm-chat="chiudi"></button>
      </div>
      <div class="dm-chat-body" data-dm-chat="corpo"></div>
    </div>`;
  modale.addEventListener("click", (event) => {
    if (event.target === modale) chiudi();
  });
  modale.querySelector('[data-dm-chat="chiudi"]')?.addEventListener("click", () => chiudi());
  doc.body.append(modale);
  return modale;
}
function apri() {
  const modale = finestra();
  if (!modale) return;
  state6.avviso = "";
  state6.daButtare = "";
  modale.classList.add("show");
  disegna();
  ricarica();
  accendiIlGiro();
}
function chiudi() {
  spegniIlGiro();
  state6.daButtare = "";
  doc?.getElementById?.("dm-chat-modal")?.classList.remove("show");
}
function disegna() {
  const modale = doc?.getElementById?.("dm-chat-modal");
  if (!modale) return;
  modale.querySelector('[data-dm-chat="titolo"]').textContent = t(
    "Assistenza",
    "Support"
  );
  modale.querySelector('[data-dm-chat="sottotitolo"]').textContent = t(
    "Una conversazione privata con chi mantiene la plancia",
    "A private conversation with whoever maintains the dashboard"
  );
  modale.querySelector('[data-dm-chat="chiudi"]').textContent = t("Chiudi", "Close");
  const corpo2 = modale.querySelector('[data-dm-chat="corpo"]');
  const attivo = doc?.activeElement;
  const dovEro = attivo?.id && corpo2.contains(attivo) && typeof attivo.selectionStart === "number" ? { id: attivo.id, da: attivo.selectionStart, a: attivo.selectionEnd } : null;
  const dentro = state6.console && state6.tab === "coda" ? consoleMarkup() : miaMarkup();
  corpo2.innerHTML = schedeMarkup() + avvisoMarkup() + dentro;
  agganciaEventi(corpo2);
  if (dovEro) {
    const tornato = doc.getElementById(dovEro.id);
    if (tornato) {
      tornato.focus({ preventScroll: true });
      try {
        tornato.setSelectionRange(dovEro.da, dovEro.a);
      } catch (_errore) {
      }
    }
  }
  const filo = corpo2.querySelector('[data-dm-chat="filo"]');
  if (filo) filo.scrollTop = filo.scrollHeight;
}
function agganciaEventi(corpo2) {
  corpo2.querySelectorAll("[data-dm-chat-tab]").forEach((bottone) => {
    bottone.addEventListener("click", () => {
      state6.tab = bottone.dataset.dmChatTab;
      state6.linea = "";
      state6.daButtare = "";
      disegna();
      if (state6.tab === "coda") caricaCoda();
    });
  });
  corpo2.querySelectorAll("[data-dm-chat-linea]").forEach((bottone) => {
    bottone.addEventListener("click", () => apriLinea(bottone.dataset.dmChatLinea));
  });
  corpo2.querySelectorAll("[data-dm-chat-butta]").forEach((bottone) => {
    bottone.addEventListener("click", () => butta(bottone.dataset.dmChatButta));
  });
  corpo2.querySelector('[data-dm-chat="indietro"]')?.addEventListener("click", () => {
    state6.linea = "";
    state6.filo = [];
    state6.daButtare = "";
    disegna();
    caricaCoda();
  });
  corpo2.querySelector('[data-dm-chat="manda"]')?.addEventListener("click", () => manda());
  corpo2.querySelector('[data-dm-chat="cancella"]')?.addEventListener("click", () => cancella());
  const comeMiChiamo = corpo2.querySelector("#dm-chat-comechiamo");
  if (comeMiChiamo) {
    comeMiChiamo.addEventListener("input", () => {
      state6.name = clean(comeMiChiamo.value);
    });
  }
  const pannello = corpo2.querySelector('[data-dm-chat="emoji"]');
  const apriEmoji = corpo2.querySelector('[data-dm-chat="emoji-apri"]');
  const campo = corpo2.querySelector("textarea");
  if (pannello && apriEmoji && campo) {
    apriEmoji.addEventListener("click", () => {
      const chiuso = pannello.hidden;
      pannello.hidden = !chiuso;
      apriEmoji.setAttribute("aria-expanded", String(chiuso));
      if (chiuso) campo.focus();
    });
    pannello.addEventListener("mousedown", (evento) => {
      if (evento.target.closest("[data-dm-emoji]")) evento.preventDefault();
    });
    pannello.addEventListener("click", (evento) => {
      const scelta = evento.target.closest("[data-dm-emoji]");
      if (!scelta) return;
      const esito = conLEmoji(
        campo.value,
        scelta.dataset.dmEmoji,
        campo.selectionStart,
        campo.selectionEnd,
        MAX_TESTO
      );
      if (esito.pieno) return;
      campo.value = esito.testo;
      campo.setSelectionRange?.(esito.cursore, esito.cursore);
      campo.focus();
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  if (campo) {
    campo.addEventListener("input", () => {
      state6.bozza = campo.value;
      const rimasti = corpo2.querySelector('[data-dm-chat="rimasti"]');
      if (rimasti) rimasti.textContent = String(MAX_TESTO - campo.value.length);
    });
    campo.addEventListener("keydown", (evento) => {
      if (evento.key === "Enter" && !evento.shiftKey && !evento.isComposing) {
        evento.preventDefault();
        manda();
      }
    });
  }
}
var RINFRESCO = 15e3;
var giro = 0;
var inVolo = false;
function accendiIlGiro() {
  spegniIlGiro();
  giro = root.setInterval?.(() => {
    if (!doc?.getElementById?.("dm-chat-modal")?.classList.contains("show")) {
      spegniIlGiro();
      return;
    }
    if (doc?.hidden) return;
    rinfresca();
  }, RINFRESCO);
}
function spegniIlGiro() {
  if (giro) root.clearInterval?.(giro);
  giro = 0;
}
var segno = (righe) => `${righe.length}:${Number(righe[righe.length - 1]?.id) || 0}`;
async function rinfresca() {
  if (state6.busy || inVolo || !state6.enabled) return;
  const dovEro = { console: state6.console, tab: state6.tab, linea: state6.linea };
  const stessoPosto = () => state6.console === dovEro.console && state6.tab === dovEro.tab && state6.linea === dovEro.linea;
  inVolo = true;
  try {
    if (dovEro.console && dovEro.tab === "coda") {
      if (dovEro.linea) {
        const filo = await chiedi(WS_OPEN, { line: dovEro.linea });
        const righe = Array.isArray(filo?.messages) ? filo.messages : [];
        if (!stessoPosto() || segno(righe) === segno(state6.filo)) return;
        state6.filo = righe;
      } else {
        const coda = await chiedi(WS_QUEUE);
        const righe = Array.isArray(coda?.conversations) ? coda.conversations : [];
        if (!stessoPosto()) return;
        if (JSON.stringify(righe) === JSON.stringify(state6.conversazioni)) return;
        state6.conversazioni = righe;
      }
    } else {
      const filo = await chiedi(WS_THREAD);
      const righe = Array.isArray(filo?.messages) ? filo.messages : [];
      if (!stessoPosto() || segno(righe) === segno(state6.messages)) return;
      state6.messages = righe;
      lettaTutta();
      installaTessera();
    }
  } catch (_errore) {
    return;
  } finally {
    inVolo = false;
  }
  disegna();
}
async function ricaricaStato() {
  try {
    const stato = await chiedi(WS_STATE);
    state6.enabled = Boolean(stato?.enabled);
    state6.console = Boolean(stato?.console);
    state6.opened = Boolean(stato?.opened);
    state6.name = clean(stato?.name);
    const letto = statoDellaChat(stato);
    state6.unread = letto.unread;
    state6.preview = letto.preview;
    state6.writtenAt = letto.writtenAt;
    state6.testo = letto.unread ? clean(stato?.preview) : "";
  } catch (_errore) {
    installaTessera();
    return false;
  }
  installaTessera();
  return true;
}
async function ricarica() {
  await ricaricaStato();
  if (!state6.enabled) return;
  await caricaFilo();
  if (state6.console && state6.tab === "coda") await caricaCoda();
  disegna();
}
async function caricaFilo() {
  try {
    const filo = await chiedi(WS_THREAD);
    state6.messages = Array.isArray(filo?.messages) ? filo.messages : [];
    lettaTutta();
  } catch (errore) {
    state6.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  }
  installaTessera();
}
async function caricaCoda() {
  try {
    const coda = await chiedi(WS_QUEUE);
    state6.conversazioni = Array.isArray(coda?.conversations) ? coda.conversations : [];
  } catch (errore) {
    state6.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  }
  disegna();
}
async function apriLinea(linea) {
  const nome = clean(linea);
  if (!nome) return;
  state6.linea = nome;
  state6.filo = [];
  state6.daButtare = "";
  disegna();
  try {
    const filo = await chiedi(WS_OPEN, { line: nome });
    state6.filo = Array.isArray(filo?.messages) ? filo.messages : [];
  } catch (errore) {
    state6.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  }
  disegna();
}
function campoDi(identificativo) {
  return clean(doc?.getElementById?.(identificativo)?.value);
}
async function manda() {
  const console_ = state6.console && state6.tab === "coda" && state6.linea;
  const testo = campoDi(console_ ? "dm-chat-console" : "dm-chat-mio");
  if (!testo) return;
  state6.busy = true;
  state6.avviso = "";
  state6.bozza = testo;
  disegna();
  try {
    if (console_) {
      await chiedi(WS_ANSWER, { line: state6.linea, message: testo });
      state6.bozza = "";
      await apriLinea(state6.linea);
    } else {
      await chiedi(WS_SEND, { message: testo, name: state6.name, locale: lingua() });
      state6.bozza = "";
      await caricaFilo();
    }
  } catch (errore) {
    state6.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  } finally {
    state6.busy = false;
    disegna();
  }
}
async function butta(linea) {
  const nome = clean(linea);
  if (!nome) return;
  if (state6.daButtare !== nome) {
    state6.daButtare = nome;
    disegna();
    return;
  }
  state6.daButtare = "";
  state6.busy = true;
  state6.avviso = "";
  disegna();
  try {
    await chiedi(WS_DROP, { line: nome });
    state6.conversazioni = state6.conversazioni.filter(
      (voce) => clean(voce?.id) !== nome
    );
    if (state6.linea === nome) {
      state6.linea = "";
      state6.filo = [];
    }
    state6.avviso = t("Conversazione cancellata.", "Conversation deleted.");
  } catch (errore) {
    state6.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  } finally {
    state6.busy = false;
    disegna();
  }
  await caricaCoda();
}
async function cancella() {
  state6.busy = true;
  disegna();
  try {
    await chiedi(WS_FORGET);
    state6.messages = [];
    state6.unread = 0;
    state6.avviso = t("Conversazione cancellata.", "Conversation deleted.");
  } catch (errore) {
    state6.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  } finally {
    state6.busy = false;
    installaTessera();
    disegna();
  }
}
var CSS2 = `
#dm-chat-modal .modal-card.dm-chat-pannello { max-width:640px; padding:20px; }
.dm-chat-hero { position:relative; margin-bottom:16px; }
.dm-chat-hero .cfg-hero-txt { flex:1; min-width:0; }
.dm-chat-hero .ev-waw-close { flex-shrink:0; }
.dm-chat-body { display:flex; flex-direction:column; gap:12px; }

.dm-chat-tabs { display:flex; gap:8px; }
.dm-chat-tab { flex:1 1 0; padding:10px 12px; border-radius:14px; cursor:pointer;
  border:1px solid var(--card-border,#e2e8f0); background:var(--surface-3,#f1f5f9);
  color:var(--text,#0f172a); font-size:13px; font-weight:700; text-align:center; }
.dm-chat-tab.attiva { background:var(--accent,#22c55e); color:#fff;
  border-color:transparent; }

/* Il patto: si legge una volta sola, prima della prima riga. */
.dm-chat-patto { display:flex; gap:10px; padding:12px 14px; border-radius:16px;
  background:var(--surface-3,#f1f5f9); border:1px solid var(--card-border,#e2e8f0);
  color:var(--text-dim,#64748b); font-size:12px; line-height:1.5; }
.dm-chat-patto-ico { flex-shrink:0; font-size:16px; }

/* Il filo: alto quanto basta, e si legge dal fondo. */
.dm-chat-filo { display:flex; flex-direction:column; gap:8px; max-height:46vh;
  overflow-y:auto; padding:4px 2px; }
.dm-chat-riga { display:flex; }
.dm-chat-riga.mia { justify-content:flex-end; }
.dm-chat-bolla { max-width:78%; padding:9px 13px; border-radius:18px;
  background:var(--surface-3,#f1f5f9); border:1px solid var(--card-border,#e2e8f0); }
.dm-chat-riga.mia .dm-chat-bolla { background:var(--accent,#22c55e); color:#fff;
  border-color:transparent; }
.dm-chat-testo { font-size:13px; line-height:1.5; white-space:pre-wrap;
  word-break:break-word; }
.dm-chat-ora { margin-top:3px; font-size:10px; opacity:.7; text-align:right; }

.dm-chat-vuoto { display:grid; gap:8px; justify-items:center; padding:26px 18px;
  border:1px dashed var(--card-border,#e2e8f0); border-radius:18px;
  color:var(--text-dim,#64748b); font-size:13px; text-align:center; }
.dm-chat-vuoto-ico { font-size:26px; }

.dm-chat-nome { display:grid; gap:5px; }
.dm-chat-nome label { font-size:11px; font-weight:700; color:var(--text-dim,#64748b); }
.dm-chat-nome input { width:100%; box-sizing:border-box; padding:9px 13px;
  border-radius:14px; border:1px solid var(--card-border,#e2e8f0);
  background:var(--surface-2,#fff); color:var(--text,#0f172a); font:inherit;
  font-size:13px; }
.dm-chat-campo textarea { width:100%; box-sizing:border-box; padding:11px 13px;
  border-radius:14px; border:1px solid var(--card-border,#e2e8f0);
  background:var(--surface-2,#fff); color:var(--text,#0f172a); font:inherit;
  font-size:13px; resize:vertical; }
.dm-chat-sotto { display:flex; align-items:center; justify-content:space-between;
  gap:10px; margin-top:8px; }
.dm-chat-emoji-apri { width:34px; height:34px; padding:0; flex:0 0 auto;
  border-radius:50%; border:1px solid var(--card-border,#e2e8f0);
  background:var(--surface-3,#f1f5f9); font-size:17px; line-height:1;
  cursor:pointer; }
.dm-chat-emoji-apri[aria-expanded="true"] { background:var(--accent,#22c55e);
  border-color:transparent; }
/* Il conto dei caratteri prende lo spazio in mezzo, cosi' il tasto delle
   emoji resta a sinistra e «Manda» a destra dove sono sempre stati. */
.dm-chat-sotto .dm-chat-rimasti { flex:1 1 auto; text-align:right; }
.dm-chat-emoji { display:flex; flex-wrap:wrap; gap:4px; margin-top:8px;
  padding:8px; border-radius:14px; background:var(--surface-3,#f1f5f9);
  border:1px solid var(--card-border,#e2e8f0); max-height:148px;
  overflow-y:auto; }
.dm-chat-emoji[hidden] { display:none; }
.dm-chat-emoji-uno { width:34px; height:34px; padding:0; border:0;
  border-radius:10px; background:transparent; font-size:19px; line-height:1;
  cursor:pointer; }
.dm-chat-emoji-uno:hover { background:var(--surface-2,#fff); }
.dm-chat-rimasti { font-size:11px; color:var(--text-dim,#64748b); }
.dm-chat-btn { padding:9px 18px; border-radius:50px; cursor:pointer; border:0;
  background:var(--accent,#22c55e); color:#fff; font-size:13px; font-weight:700; }
.dm-chat-btn[disabled] { opacity:.6; cursor:default; }
.dm-chat-btn.chiaro { background:var(--surface-3,#f1f5f9);
  color:var(--text-dim,#64748b); border:1px solid var(--card-border,#e2e8f0); }
.dm-chat-azioni { display:flex; justify-content:flex-end; align-items:center;
  gap:10px; }
.dm-chat-azioni.fra { justify-content:space-between; }

.dm-chat-avviso { padding:9px 13px; border-radius:14px; font-size:12px;
  background:rgba(34,197,94,0.12); color:#15803d; }
.dm-chat-avviso.male { background:rgba(239,68,68,0.12); color:#b91c1c; }

/* L'elenco di chi risponde. */
.dm-chat-coda { display:flex; flex-direction:column; gap:8px; max-height:52vh;
  overflow-y:auto; }
.dm-chat-voce { display:flex; align-items:center; gap:8px; padding:11px 13px;
  border-radius:16px; border:1px solid var(--card-border,#e2e8f0);
  background:var(--surface-3,#f1f5f9); color:var(--text,#0f172a); }
.dm-chat-voce.aperta { border-color:var(--accent,#22c55e); }
/* Il tasto che apre prende tutta la riga tranne il cestino;
   min-width:0 e' quello che lascia accorciare l'ultima frase invece di far
   debordare la riga. */
.dm-chat-voce-apri { flex:1 1 auto; min-width:0; display:grid; gap:3px; padding:0;
  border:0; background:none; color:inherit; font:inherit; text-align:left;
  cursor:pointer; }
.dm-chat-voce-testa { display:flex; align-items:center; gap:8px; }
.dm-chat-voce-nm { font-size:13px; font-weight:800; }
.dm-chat-voce-ult { font-size:12px; color:var(--text-dim,#64748b);
  overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.dm-chat-voce-note { font-size:10px; color:var(--text-dim,#64748b); opacity:.8; }
/* Il cestino: grigio finche' e' solo un tasto, rosso quando e' armato e il
   tocco dopo cancella per davvero. */
.dm-chat-butta { flex-shrink:0; padding:7px 11px; border-radius:12px;
  cursor:pointer; font:inherit; font-size:12px; font-weight:700; line-height:1;
  border:1px solid var(--card-border,#e2e8f0); background:var(--surface-2,#fff);
  color:var(--text-dim,#64748b); }
.dm-chat-butta.lungo { padding:9px 16px; border-radius:50px; }
.dm-chat-butta.armato { background:rgba(239,68,68,0.12); color:#b91c1c;
  border-color:rgba(239,68,68,0.35); }
.dm-chat-butta[disabled] { opacity:.6; cursor:default; }

.dm-chat-segno, .dm-chat-badge { min-width:18px; height:18px; padding:0 6px;
  border-radius:999px; background:var(--accent,#22c55e); color:#fff;
  font-size:10px; font-weight:900; display:inline-grid; place-items:center; }
.dm-chat-badge { margin-left:7px; }
`;
function installAssistenzaSection() {
  if (!doc || state6.installed) return state6;
  state6.installed = true;
  installStyle("dm-chat-style", CSS2);
  const prova = () => {
    ricaricaStato();
    ascolta();
  };
  root.addEventListener?.("dashboardmodern:legacy-ready", prova);
  root.addEventListener?.("dashboardmodern:runtime-ready", prova);
  root.addEventListener?.("dashboardmodern:states-ready", prova);
  root.addEventListener?.("dashboardmodern:state-changed", controllaLOrecchio);
  doc.addEventListener("visibilitychange", () => {
    if (!doc.hidden) prova();
  });
  doc.addEventListener(
    "click",
    (event) => {
      if (event.target?.closest?.('[data-tab="config"]')) root.setTimeout?.(prova, 0);
    },
    true
  );
  doc.addEventListener("click", (event) => {
    if (event.target?.closest?.("[data-dm-chat-rispondi]")) {
      rispondiDallaHome(doc.getElementById("dm-w-chat-risposta")?.value || "");
      return;
    }
    if (event.target?.closest?.("[data-dm-apri-chat]")) apri();
  });
  prova();
  root.DashboardModernAssistenza = Object.freeze({ apri, chiudi });
  return state6;
}
senzaCadere(installAssistenzaSection);

// src/sections/ricordati-di-salvare-section.js
var KEY6 = "__DASHBOARDMODERN_RICORDATI_DI_SALVARE__";
var state7 = root[KEY6] ||= {
  installed: false,
  sporca: "",
  nome: "",
  lascia: false
};
var SENZA_SALVA = /* @__PURE__ */ new Set(["runtime", "visib", "export", "rileva", "backup", "scollegati"]);
var USCITE = [
  ".ed-tab",
  "[data-dm-famiglia]",
  "[data-dm-famiglia-tutte]",
  ".ed-head-close[onclick*='remove']"
].join(",");
var SALVATAGGI = [
  "[data-dm-save-all]",
  ".ed-save-btn",
  "[data-energy-save]",
  "[data-report-save]",
  "[data-dm-loads-save]",
  "[onclick*='edSaveSezione']",
  "[onclick*='edSecSave']"
].join(",");
var NON_SALVANO = "[data-ev-edit],[data-ev-add-new],.dm-section-switch";
function eUnSalvataggio(bersaglio) {
  const bottone = bersaglio?.closest?.(
    "button,[role='button'],a,input[type='button'],input[type='submit']"
  );
  if (!bottone || bottone.matches(NON_SALVANO)) return false;
  if (bottone.matches(SALVATAGGI) || bottone.matches(".ed-btn-add")) return true;
  for (const attributo of bottone.attributes || []) {
    if (attributo.name.startsWith("data-") && /sav|salv|submit/i.test(attributo.name)) return true;
    if (attributo.name === "onclick" && /save|salva|add[A-Z(]|aggiungi/i.test(attributo.value))
      return true;
  }
  return false;
}
var DIALOGO = "dm-ricordati-di-salvare";
function sembraUnEntita(valore) {
  return /^[a-z_][a-z0-9_]*\.[a-z0-9_]+$/i.test(clean(valore));
}
function corpo() {
  return doc?.getElementById?.("ed-body") || null;
}
function schedaAttiva() {
  return doc?.querySelector?.(".ed-tab.active") || null;
}
function nomeDellaScheda(bottone) {
  return clean(bottone?.textContent).replace(/^[^\p{L}\p{N}]+/u, "") || "";
}
function dimenticaLeModifiche() {
  state7.sporca = "";
  state7.nome = "";
}
function campoDiRicerca(campo) {
  if (campo.type === "search") return true;
  const segni = `${campo.className || ""} ${campo.id || ""} ${campo.getAttribute?.("role") || ""}`;
  return /search|cerca|filtr|filter|combobox/i.test(segni);
}
function onModifica(evento) {
  const campo = evento.target;
  if (!campo?.matches?.("input,select,textarea")) return;
  const dentro = corpo();
  if (!dentro || !dentro.contains(campo)) return;
  if (campo.type === "hidden" || campoDiRicerca(campo)) return;
  if (!sembraUnEntita(campo.value)) return;
  const scheda = schedaAttiva();
  const chiave = clean(scheda?.dataset?.tab);
  if (!chiave || SENZA_SALVA.has(chiave)) return;
  state7.sporca = chiave;
  state7.nome = nomeDellaScheda(scheda);
}
function premiSalva() {
  const dentro = corpo();
  if (!dentro) return false;
  const piede = dentro.querySelector("[data-dm-save-all]");
  if (piede) {
    piede.click();
    return true;
  }
  const bottoni = [...dentro.querySelectorAll(SALVATAGGI)];
  for (const bottone of bottoni) {
    try {
      bottone.click();
    } catch (_error) {
    }
  }
  return bottoni.length > 0;
}
function chiudiIlDialogo() {
  doc?.getElementById?.(DIALOGO)?.remove();
}
function prosegui(bersaglio) {
  dimenticaLeModifiche();
  chiudiIlDialogo();
  if (!bersaglio?.isConnected) return;
  state7.lascia = true;
  try {
    bersaglio.click();
  } finally {
    state7.lascia = false;
  }
}
function mostraIlDialogo(bersaglio) {
  chiudiIlDialogo();
  const nome = state7.nome;
  const scatola = doc.createElement("div");
  scatola.id = DIALOGO;
  scatola.className = "dm-rds-velo";
  scatola.setAttribute("role", "alertdialog");
  scatola.setAttribute("aria-modal", "true");
  scatola.innerHTML = `<div class="dm-rds-card">
    <div class="dm-rds-titolo">💾 ${esc(t("Non hai salvato", "You haven't saved"))}</div>
    ${nome ? `<div class="dm-rds-scheda">${esc(nome)}</div>` : ""}
    <div class="dm-rds-testo">${esc(
    t(
      "Hai inserito delle entità in questa sezione senza salvarle. Se esci adesso, andranno perse.",
      "You entered entities in this section without saving them. If you leave now, they will be lost."
    )
  )}</div>
    <div class="dm-rds-bottoni">
      <button type="button" class="dm-rds-salva" data-dm-rds="salva">💾 ${esc(
    t("Salva e continua", "Save and continue")
  )}</button>
      <button type="button" class="dm-rds-esci" data-dm-rds="esci">${esc(
    t("Esci senza salvare", "Leave without saving")
  )}</button>
      <button type="button" class="dm-rds-resta" data-dm-rds="resta">${esc(
    t("Resta qui", "Stay here")
  )}</button>
    </div>
  </div>`;
  scatola.addEventListener("click", (evento) => {
    evento.stopPropagation();
    const scelta = evento.target?.closest?.("[data-dm-rds]")?.dataset?.dmRds;
    if (!scelta && evento.target !== scatola) return;
    if (scelta === "salva") {
      try {
        premiSalva();
      } catch (_error) {
      }
      prosegui(bersaglio);
      return;
    }
    if (scelta === "esci") {
      prosegui(bersaglio);
      return;
    }
    chiudiIlDialogo();
  });
  (doc.getElementById("editor-modal") || doc.body).append(scatola);
  scatola.querySelector("[data-dm-rds='salva']")?.focus?.();
}
function onTocco(evento) {
  const bersaglio = evento.target;
  if (bersaglio?.closest?.(`#${DIALOGO}`)) return;
  if (eUnSalvataggio(bersaglio)) {
    if (corpo()?.contains(bersaglio)) dimenticaLeModifiche();
    return;
  }
  if (state7.lascia || !state7.sporca) return;
  const uscita = bersaglio?.closest?.(USCITE);
  if (!uscita) return;
  if (uscita.matches(".ed-tab") && clean(uscita.dataset.tab) === state7.sporca) return;
  if (!corpo()) {
    dimenticaLeModifiche();
    return;
  }
  evento.preventDefault();
  evento.stopImmediatePropagation();
  mostraIlDialogo(uscita);
}
function installStili() {
  installStyle(
    "dm-ricordati-di-salvare-style",
    `
.dm-rds-velo{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.55)}
.dm-rds-card{width:min(420px,100%);background:var(--surface-2,#1c1f26);color:var(--text,#fff);border:1px solid var(--divider-color,rgba(255,255,255,.12));border-radius:18px;padding:18px;box-shadow:0 18px 48px rgba(0,0,0,.45)}
.dm-rds-titolo{font-weight:800;font-size:16px;margin-bottom:8px}
.dm-rds-scheda{font-weight:700;font-size:13px;opacity:.75;margin-bottom:6px}
.dm-rds-testo{font-size:14px;line-height:1.45;opacity:.9;margin-bottom:16px}
.dm-rds-bottoni{display:flex;flex-direction:column;gap:8px}
.dm-rds-bottoni button{width:100%;padding:12px 14px;border-radius:12px;border:none;font-weight:700;font-size:14px;cursor:pointer}
.dm-rds-salva{background:var(--accent,#3b82f6);color:#fff}
.dm-rds-esci{background:rgba(239,68,68,.16);color:#f87171}
.dm-rds-resta{background:var(--surface-3,rgba(255,255,255,.08));color:var(--text,#fff)}
`
  );
}
function installRicordatiDiSalvare() {
  if (!doc || state7.installed) return false;
  state7.installed = true;
  installStili();
  doc.addEventListener("input", onModifica, true);
  doc.addEventListener("change", onModifica, true);
  doc.addEventListener("click", onTocco, true);
  return true;
}
if (doc?.readyState === "loading") {
  doc.addEventListener("DOMContentLoaded", installRicordatiDiSalvare, { once: true });
} else {
  senzaCadere(installRicordatiDiSalvare);
}

// src/core/foto-da-entita.js
var clean5 = (value) => String(value ?? "").trim();
var DOMINI_CON_FOTO = Object.freeze(["image", "camera"]);
function eUnaFotoDaEntita(valore) {
  const testo = clean5(typeof valore === "string" ? valore : valore?.url || valore?.path || "");
  const punto = testo.indexOf(".");
  if (punto <= 0 || testo.includes("/") || testo.includes(" ")) return false;
  return DOMINI_CON_FOTO.includes(testo.slice(0, punto).toLowerCase());
}
function fotoDallEntita(valore, states2 = {}) {
  if (!eUnaFotoDaEntita(valore)) return "";
  const id = clean5(typeof valore === "string" ? valore : valore?.url || valore?.path || "");
  const stato = states2?.[id];
  const foto = clean5(stato?.attributes?.entity_picture);
  if (foto) return foto;
  const dominio2 = id.slice(0, id.indexOf("."));
  if (dominio2 === "camera" && stato) return `/api/camera_proxy/${id}`;
  return "";
}

// src/core/stato-della-ricarica.js
var clean6 = (value) => String(value ?? "").trim();
var GUASTO = /\b(error|errore|fault|guast|fehler|failure|failed)\b/i;
var STACCATO = /\b(disconnect\w*|scollegat\w*|staccat\w*|unplug\w*|not[ _-]?connected|no[ _-]?vehicle|no[ _-]?car|nessun\w* (auto|veicolo))\b/i;
var NON_IN_CARICA = /\b(not[ _-]?charging|non in carica|discharg\w*|charg\w* (complete|finished|done|stopped|paused)|complete|finished|done|stopped|paused|suspended\w*|waiting|ready|pronta|attesa|completat\w*|in pausa|programmat\w*|rigenerazion\w*)\b/i;
var IN_CARICA = /\b(charging|in carica|ricarica in corso|ricaricando|l[äa]dt|laden|cargando|en charge)\b/i;
var ATTACCATO = /\b(connected|collegat\w*|plugged|plug|attaccat\w*|occupied|preparing|angeschlossen|conectad\w*|branch[ée]e?)\b/i;
var SPENTO = /^(off|false|0|idle|none|available|free|libero|nessuno|standby|inactive)$/i;
var ACCESO = /^(on|true|1|active|attiv[ao])$/i;
var MUTO = /^(unknown|unavailable|none|)$/i;
function codiceDellaRicarica({ stato, collegata = null, potenza = null } = {}) {
  const grezzo = clean6(stato);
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
var LETTERE = Object.freeze(["A", "B", "C", "F", "N"]);
var CAVO_DENTRO = /^(on|true|1|home|connected|plugged|collegato|attaccato)$/i;
var CAVO_FUORI = /^(off|false|0|not_home|disconnected|unplugged|scollegato|staccato)$/i;
var CAVO_LETTERA_FUORI = /^[aA]$/;
var CAVO_LETTERA_DENTRO = /^[bBcCdD]$/;
function cavoDalloStato(stato) {
  const grezzo = clean6(stato);
  if (CAVO_LETTERA_DENTRO.test(grezzo)) return true;
  if (CAVO_LETTERA_FUORI.test(grezzo)) return false;
  if (CAVO_DENTRO.test(grezzo)) return true;
  if (CAVO_FUORI.test(grezzo)) return false;
  return null;
}
function eUnaLettera(stato) {
  return /^[abcdfABCDF]$/.test(clean6(stato));
}

// src/core/wallbox-device-binding.js
var clean7 = (value) => String(value ?? "").trim();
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
  return DELLA_WALLBOX.has(clean7(ref));
}
var COMANDABILE = /^(select|input_select|number|input_number)\./;
function eTargetDiCasa(ref, valore) {
  return clean7(ref) === "dm.ev_target_soc" && COMANDABILE.test(clean7(valore));
}
var PAROLE_DEL_CAVO = /\b(connected|connection|plugged|plug|cavo|cable|collegat\w*|vehicle status|angeschlossen|conectad\w*)\b/i;
var CONNESSIONE_DETTA = /\b(connected|connection|plugged|collegat\w*|attaccat\w*|angeschlossen|conectad\w*)\b/i;
var CARICA_IN_CORSO = /\b(charging|in carica|ricarica in corso|l[\u00e4a]dt|cargando|en charge)\b/i;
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
var SOLO_IMPOSTAZIONE = (voce) => clean7(voce?.category).toLowerCase() === "config";
var dominio = (voce) => clean7(voce?.entity_id).split(".")[0];
var parole = (voce, states2) => `${clean7(voce?.entity_id)} ${clean7(voce?.name)} ${clean7(
  states2?.[clean7(voce?.entity_id)]?.attributes?.friendly_name
)}`.replace(/_/g, " ");
var classe = (voce, states2) => clean7(
  voce?.device_class || states2?.[clean7(voce?.entity_id)]?.attributes?.device_class
).toLowerCase();
var unita = (voce, states2) => clean7(voce?.unit || states2?.[clean7(voce?.entity_id)]?.attributes?.unit_of_measurement);
function legaLaWallboxAlDispositivo({ entities = [], states: states2 = {} } = {}) {
  const elenco = (Array.isArray(entities) ? entities : []).filter(
    (voce) => voce && !voce.disabled && clean7(voce.entity_id).includes(".")
  );
  const libere = new Set(elenco.map((voce) => clean7(voce.entity_id)));
  const mappa = {};
  const prendi = (ref, domanda, { ancheImpostazioni = false } = {}) => {
    if (mappa[ref]) return false;
    for (const voce of elenco) {
      const id = clean7(voce.entity_id);
      if (!libere.has(id) || SOLO_IMPOSTAZIONE(voce) && !ancheImpostazioni) continue;
      if (!domanda(voce)) continue;
      mappa[ref] = id;
      libere.delete(id);
      return true;
    }
    return false;
  };
  const conClasse = (nome) => (voce) => classe(voce, states2) === nome;
  const dice = (chiave) => (voce) => PAROLE[chiave].test(parole(voce, states2));
  const percentuale2 = (voce) => unita(voce, states2) === "%";
  const energia = (voce) => conClasse("energy")(voce) || /kwh/i.test(unita(voce, states2));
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
  prendi("dm.ev_percentuale_solare_sessione", (voce) => percentuale2(voce) && dice("sole")(voce));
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
    (voce) => parlaDelCavo(parole(voce, states2)) && !dice("nonTarget")(voce) && (dominio(voce) === "binary_sensor" || eUnaLettera(states2?.[clean7(voce?.entity_id)]?.state))
  );
  return { mappa, evcc: Boolean(mappa["dm.ev_modalita_ricarica_evcc"]) };
}

// src/core/vehicle-model.js
var clean8 = (value) => String(value ?? "").trim();
var VEHICLE_KEY_FIELD = "uid";
var VEHICLE_ID_PREFIX = "auto";
var VEHICLE_SEQ_FIELD = "vehicle_seq";
var VEHICLE_OVERRIDES_FIELD = "ov";
var VEHICLE_PHOTO_FIELDS = Object.freeze({ idle: "img", plugged: "imgPlugged" });
var VEHICLE_CAPACITY_FIELD = "kwh";
var CASELLA_DELLA_CAPACITA = "dm.ev_capacita_batteria";
function kilowattoraDalloStato(stato) {
  const n = Number(clean8(stato?.state).replace(",", "."));
  if (!clean8(stato?.state) || !Number.isFinite(n)) return null;
  const unita2 = clean8(stato?.attributes?.unit_of_measurement).toLowerCase();
  const kwh = unita2 === "wh" ? n / 1e3 : unita2 === "mwh" ? n * 1e3 : n;
  return kwh > 0 && kwh <= 300 ? kwh : null;
}
function capacitaDellaBatteria(car = {}, states2 = null) {
  const letto = Number(clean8(car?.[VEHICLE_CAPACITY_FIELD]).replace(",", "."));
  if (Number.isFinite(letto) && letto > 0) return letto;
  if (!states2 || typeof states2 !== "object") return null;
  const sensore = clean8((car?.ov || car?.overrides || {})[CASELLA_DELLA_CAPACITA]);
  if (!sensore || sensore.startsWith("dm.")) return null;
  return kilowattoraDalloStato(states2[sensore]);
}
var MEZZO_FIELD = "mezzo";
var MEZZI = Object.freeze(["auto", "moto"]);
function mezzoDelVeicolo(valore) {
  return clean8(valore).toLowerCase() === "moto" ? "moto" : "";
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
  const voce = clean8(valore).toLowerCase();
  if (voce === "termica" || voce === "ibrida") return voce;
  return "";
}
var MOTORE_DI_CASA_KEY = "cd_ev_motore";
var CAPACITA_DI_CASA_KEY = "cd_ev_kwh";
function motoreDellaVettura(car, diCasa = "") {
  return car ? tipoMotore(car.tipo) : tipoMotore(diCasa);
}
var siRicarica = (car = {}) => tipoMotore(car?.tipo) !== "termica";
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
    [VEHICLE_KEY_FIELD]: clean8(source[VEHICLE_KEY_FIELD]) || `${VEHICLE_ID_PREFIX}-${index + 1}`,
    name: clean8(source.name),
    brand: clean8(source.brand),
    model: clean8(source.model),
    icon: clean8(source.icon),
    tipo: tipoMotore(source.tipo),
    [MEZZO_FIELD]: mezzoDelVeicolo(source[MEZZO_FIELD]),
    [VEHICLE_CAPACITY_FIELD]: clean8(source[VEHICLE_CAPACITY_FIELD]),
    [VEHICLE_OVERRIDES_FIELD]: Object.fromEntries(
      Object.entries(overrides).map(([chiave, valore]) => [clean8(chiave), clean8(valore)]).filter(([chiave, valore]) => chiave.startsWith("dm.ev_") && valore)
    )
  };
  for (const campo of Object.values(VEHICLE_PHOTO_FIELDS)) {
    const valore = source[campo];
    car[campo] = clean8(typeof valore === "string" ? valore : valore?.url || valore?.path || "");
  }
  return car;
}
function vehicleLabel(car = {}, index = 0, fallback = "Auto") {
  return clean8(car?.name) || `${fallback} ${index + 1}`;
}
function vehicleList(stored = []) {
  const prese = /* @__PURE__ */ new Set();
  return array(stored).map((car, index) => {
    const normalizzata = normalizeVehicle(car, index);
    let uid = normalizzata[VEHICLE_KEY_FIELD];
    for (let numero5 = 2; prese.has(uid); numero5 += 1)
      uid = `${normalizzata[VEHICLE_KEY_FIELD]}-${numero5}`;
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
    name: clean8(nome)
  });
}
function vehicleIndex(list = [], uid = "") {
  const cercato = clean8(uid);
  if (!cercato) return -1;
  return array(list).findIndex((car) => clean8(car?.[VEHICLE_KEY_FIELD]) === cercato);
}
function pickVehicle(list = [], scelta = "") {
  const auto = array(list);
  const riferimento = clean8(scelta);
  if (!riferimento) return auto[0] || null;
  const perUid = auto.find((car) => clean8(car?.[VEHICLE_KEY_FIELD]) === riferimento);
  if (perUid) return perUid;
  const posizione = Number.parseInt(riferimento, 10);
  if (Number.isInteger(posizione) && posizione >= 0 && posizione < auto.length)
    return auto[posizione];
  return auto[0] || null;
}
function vehiclePhotos(car = {}) {
  return {
    idle: clean8(car?.[VEHICLE_PHOTO_FIELDS.idle]),
    plugged: clean8(car?.[VEHICLE_PHOTO_FIELDS.plugged])
  };
}
function vehiclePhoto(car = {}, plugged = false) {
  const foto = vehiclePhotos(car);
  return plugged && foto.plugged || foto.idle || foto.plugged || "";
}
function updateVehicle(list = [], uid, patch = {}) {
  const cercato = clean8(uid);
  if (!cercato) return array(list);
  return array(list).map(
    (car) => clean8(car?.[VEHICLE_KEY_FIELD]) === cercato ? (
      /* L'uid non si riscrive mai da qui: e' l'intera ragione per cui esiste. */
      { ...car, ...patch, [VEHICLE_KEY_FIELD]: car[VEHICLE_KEY_FIELD] }
    ) : car
  );
}
function accogliAutoDalDispositivo(list = [], { name = "", mappa = {}, tipo = "", aperta: aperta2 = "", metadata = {} } = {}) {
  const auto = vehicleList(list);
  const nome = clean8(name);
  const chiaveAperta = clean8(aperta2);
  const caselle = Object.fromEntries(
    Object.entries(isObject(mappa) ? mappa : {}).map(([chiave, valore]) => [clean8(chiave), clean8(valore)]).filter(([chiave, valore]) => chiave.startsWith("dm.ev_") && valore)
  );
  const bersaglio = chiaveAperta && auto.find((car) => clean8(car?.[VEHICLE_KEY_FIELD]) === chiaveAperta) || nome && auto.find((car) => clean8(car?.name) === nome) || null;
  if (bersaglio) {
    const uid = clean8(bersaglio[VEHICLE_KEY_FIELD]);
    const mappatura = { ...bersaglio[VEHICLE_OVERRIDES_FIELD] || {}, ...caselle };
    return {
      cars: updateVehicle(auto, uid, {
        [VEHICLE_OVERRIDES_FIELD]: mappatura,
        overrides: mappatura,
        /* Il motore lo dice chi l'ha dichiarato; l'integrazione parla solo
         * dove nessuno ha ancora detto niente. */
        ...tipoMotore(bersaglio.tipo) || !tipoMotore(tipo) ? {} : { tipo: tipoMotore(tipo) }
      }),
      uid,
      nuova: false
    };
  }
  const nata = {
    ...nuovoVeicolo(auto, nome, metadata),
    tipo: tipoMotore(tipo),
    [VEHICLE_OVERRIDES_FIELD]: caselle,
    overrides: caselle
  };
  return { cars: [...auto, nata], uid: clean8(nata[VEHICLE_KEY_FIELD]), nuova: true };
}
function conLeCaselleScritte(list = [], uid, caselle = {}, eDiCasa = () => false) {
  const auto = array(list);
  const cercato = clean8(uid);
  const posto = cercato ? vehicleIndex(auto, cercato) : -1;
  if (posto < 0) return { cars: auto, cambiato: false };
  const sue = auto[posto]?.[VEHICLE_OVERRIDES_FIELD];
  const mappa = sue && typeof sue === "object" && !Array.isArray(sue) ? sue : {};
  const prossime = { ...mappa };
  let cambiato = false;
  for (const [chiave, valore] of Object.entries(caselle || {})) {
    const ref = clean8(chiave);
    if (!ref.startsWith("dm.ev_")) continue;
    if (eDiCasa(ref, valore)) continue;
    const scritto = clean8(valore);
    if (!scritto || clean8(mappa[ref]) === scritto) continue;
    prossime[ref] = scritto;
    cambiato = true;
  }
  if (!cambiato) return { cars: auto, cambiato: false };
  return {
    cars: updateVehicle(auto, cercato, { [VEHICLE_OVERRIDES_FIELD]: prossime }),
    cambiato: true
  };
}
function normalizzaModello(value) {
  return clean8(value).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9+#]+/g, " ").trim();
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
  const cercata = clean8(chiave);
  if (cercata) {
    const trovata = auto.find((car) => clean8(car?.[VEHICLE_KEY_FIELD]) === cercata) || null;
    if (trovata) return { auto: trovata, motivo: "" };
    return { auto: null, motivo: "chiave-sparita" };
  }
  const nome = clean8(nomeScritto);
  const omonima = nome ? auto.find((car) => clean8(car?.name) === nome) || null : null;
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
    if (!eDellaWallbox(chiave) || !clean8(prossime[chiave])) prossime[chiave] = valore;
  return prossime;
}
function leCaselleDaAdottare(viva = {}, ov = {}) {
  const fuori = {};
  for (const [chiave, valore] of Object.entries(viva || {})) {
    if (!String(chiave).startsWith("dm.ev_") || eDellaWallbox(chiave)) continue;
    if (!clean8(valore) || clean8(ov?.[chiave])) continue;
    fuori[chiave] = valore;
  }
  return fuori;
}

// src/sections/ev-section.js
globalThis.__DM_20260815C__ = true;
var KEY7 = "__DASHBOARDMODERN_EV_SECTION__";
var state8 = root[KEY7] ||= {
  installed: false,
  frame: 0,
  legacyRefreshSignature: "",
  // L'ultimo verdetto valido su "il cavo e' attaccato": un wallbox vero perde
  // la connessione un istante e torna, e in quell'istante ne' il testo di
  // stato ne' la potenza dicono niente di utilizzabile. Senza questo, ogni
  // sparizione veniva letta come "cavo staccato" e la foto tornava a quella
  // di riposo per poi ricambiare al giro successivo -- la stessa auto, ferma,
  // con la fotografia che va avanti e indietro da sola.
  lastPlugged: false
};
var ENTITY_ID = /^[a-z_][a-z0-9_]*\.[a-z0-9_]+$/i;
var HA_ROOTS = ["/local/", "/api/", "/media/", "/hacsfiles/", "/static/", "/frontend_latest/", "/auth/"];
function integrationAssetRoot(base) {
  try {
    const url = new URL(base);
    const match = url.pathname.match(/^(.*\/api\/dashboardmodern\/[^/]+\/)/);
    return match ? `${url.origin}${match[1]}` : "";
  } catch (_error) {
    return "";
  }
}
function resolveVehicleAsset(value, base = doc?.baseURI || root.location?.href || "", states2) {
  if (eUnaFotoDaEntita(value)) return fotoDallEntita(value, states2 || allStates());
  let raw = typeof value === "string" ? value : value?.url || value?.path || "";
  raw = clean(raw).replaceAll("\\", "/");
  if (!raw) return "";
  if (raw.startsWith("disegno:")) return srcDaMostrare(immaginePulita({ src: raw }));
  if (/^(?:data:|blob:|https?:)/i.test(raw)) return raw;
  if (/^(?:file:|[a-z]:\/)/i.test(raw)) return "";
  if (raw.startsWith("/loca/")) raw = `/local/${raw.slice(6)}`;
  else if (raw.startsWith("loca/")) raw = `/local/${raw.slice(5)}`;
  else if (raw.startsWith("/config/www/")) raw = `/local/${raw.slice(12)}`;
  else if (raw.startsWith("config/www/")) raw = `/local/${raw.slice(11)}`;
  else if (raw.startsWith("www/")) raw = `/local/${raw.slice(4)}`;
  else if (raw.startsWith("local/")) raw = `/${raw}`;
  const prefixes = ["/config/custom_components/dashboardmodern/frontend/", "config/custom_components/dashboardmodern/frontend/", "/custom_components/dashboardmodern/frontend/", "custom_components/dashboardmodern/frontend/"];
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
var EV_PHOTO_KEYS = Object.freeze({ idle: "cd_ev_image", plugged: "cd_ev_image_plugged" });
function storedPhoto(key) {
  const stored = root.localStorage?.getItem(key) || "";
  try {
    const parsed = JSON.parse(stored);
    return typeof parsed === "string" ? parsed : parsed?.url || parsed?.path || "";
  } catch (_error) {
    return stored.replace(/^"|"$/g, "");
  }
}
function configuredPhotos() {
  return { idle: storedPhoto(EV_PHOTO_KEYS.idle), plugged: storedPhoto(EV_PHOTO_KEYS.plugged) };
}
function liveState(reference) {
  const id = clean(reference);
  if (!id) return null;
  let resolved2 = id;
  try {
    resolved2 = clean(root.resolveEntity?.(id)) || id;
  } catch (_error) {
  }
  const states2 = allStates();
  return states2[resolved2] || states2[id] || null;
}
var UNPLUGGED_WORDS = /(disconnect|scollegat|staccat|unplug|not[_ ]?connected|no[_ ]?vehicle)/i;
var UNPLUGGED_STATES = /^(off|idle|none|available|free|libero|nessuno|standby|ready)$/i;
var PLUGGED_WORDS = /(charg|ricaric|in carica|connect|collegat|plug|attacc|occupied|preparing|suspended)/i;
var HA_SILENT_STATES = /^(unknown|unavailable)$/i;
var CODICE_STACCATO = /^a$/i;
var CODICE_ATTACCATO = /^[bcd]$/i;
var PLUG_REFS = Object.freeze([
  "dm.ev_cavo_collegato",
  "dm.ev_stato_ricarica",
  "dm.ev_potenza_wallbox",
  "dm.ev_charge_power"
]);
function vehiclePlugged() {
  const cavo = liveState("dm.ev_cavo_collegato");
  const dichiarato = clean(cavo?.state).toLowerCase();
  if (dichiarato && !HA_SILENT_STATES.test(dichiarato)) {
    if (/^(on|true|1|home|connected|plugged|collegato|attaccato)$/.test(dichiarato))
      return state8.lastPlugged = true;
    if (/^(off|false|0|not_home|disconnected|unplugged|scollegato|staccato)$/.test(dichiarato))
      return state8.lastPlugged = false;
  }
  const status = clean(liveState("dm.ev_stato_ricarica")?.state);
  if (status && !HA_SILENT_STATES.test(status)) {
    if (CODICE_STACCATO.test(status)) return state8.lastPlugged = false;
    if (CODICE_ATTACCATO.test(status)) return state8.lastPlugged = true;
    if (UNPLUGGED_STATES.test(status) || UNPLUGGED_WORDS.test(status)) return state8.lastPlugged = false;
    if (PLUGGED_WORDS.test(status)) return state8.lastPlugged = true;
  }
  for (const reference of PLUG_REFS.slice(2)) {
    const raw = liveState(reference)?.state;
    const power = Number(raw);
    if (Number.isFinite(power)) return state8.lastPlugged = power > 10;
  }
  return state8.lastPlugged;
}
function activeVehiclePhoto(photos = configuredPhotos(), plugged = vehiclePlugged()) {
  const sua = vehiclePhoto(activeVehicle(), plugged);
  if (sua) return sua;
  const chosen = plugged ? photos.plugged || photos.idle : photos.idle || photos.plugged;
  return clean(chosen);
}
function applyVehicleAsset() {
  if (!doc) return false;
  const photos = fotoDelProfiloAttivo();
  storePhoto(EV_PHOTO_KEYS.idle, photos.idle);
  storePhoto(EV_PHOTO_KEYS.plugged, photos.plugged);
  const plugged = vehiclePlugged();
  const original = activeVehiclePhoto(photos, plugged);
  const url = resolveVehicleAsset(original);
  setLexicalGlobal("CD_EV_IMAGE", url || "");
  let mounted = false;
  const riposo = resolveVehicleAsset(photos.idle);
  for (const id of ["ev-mod-car-img", "ev-new-car-img"]) {
    const image = doc.getElementById(id);
    if (!image) continue;
    if (!url) {
      image.removeAttribute("src");
      image.style.display = "none";
      continue;
    }
    image.onerror = () => {
      image.dataset.evImageError = url;
      image.style.display = "none";
    };
    image.onload = () => {
      delete image.dataset.evImageError;
      delete image.dataset.evFailed;
      image.style.display = "block";
      image.style.visibility = "visible";
      image.style.opacity = "1";
    };
    const resolved2 = new URL(url, doc.baseURI).href;
    if (image.src !== resolved2 || image.dataset.evFailed === "1") {
      delete image.dataset.evFailed;
      delete image.dataset.evImageError;
      image.src = url;
    }
    image.dataset.evPhoto = plugged ? "plugged" : "idle";
    if (riposo) image.dataset.evIdle = riposo;
    else delete image.dataset.evIdle;
    image.style.display = "block";
    mounted = true;
  }
  const hero = doc.getElementById("lm-hero-card");
  if (hero) {
    hero.dataset.evImage = url ? "configured" : "missing";
    hero.dataset.evCable = plugged ? "plugged" : "unplugged";
  }
  if (state8.ultimaFoto !== url) {
    state8.ultimaFoto = url;
    try {
      root.dispatchEvent?.(
        new CustomEvent("dashboardmodern:ev-foto", { detail: { url, riposo, plugged } })
      );
    } catch (_errore) {
    }
  }
  return mounted;
}
function rimettiInUso(auto, indice) {
  if (!auto || !Number.isInteger(indice) || indice < 0) return false;
  applicaLaMappaDellAuto(auto);
  root.localStorage?.setItem("cd_ev_car_active", String(indice));
  return true;
}
function applicaLaMappaDellAuto(auto) {
  if (!auto) return false;
  try {
    const prossime = laMappaViva(readJson("cd_entity_overrides", {}) || {}, auto.ov || auto.overrides || {});
    writeJsonIfChanged("cd_entity_overrides", prossime);
    root.cdApplyCanonicalOverrides?.(prossime);
  } catch (_error) {
  }
  return true;
}
function seedActiveProfileOverrides() {
  const elenco = profiles();
  if (!elenco.length) return false;
  const attiva = activeVehicle(elenco);
  if (!attiva) return false;
  if (elenco.length === 1) {
    const ov = attiva.ov || attiva.overrides || {};
    const adottate = leCaselleDaAdottare(caselleDiCasa(), ov);
    if (Object.keys(adottate).length) {
      const sua = { ...ov, ...adottate };
      const rimesse = updateVehicle(elenco, uidDi(attiva), { [VEHICLE_OVERRIDES_FIELD]: sua });
      if (rimesse !== elenco) {
        salvaAuto(rimesse);
        return applicaLaMappaDellAuto(activeVehicle(rimesse) || { ...attiva, ov: sua });
      }
    }
  }
  return applicaLaMappaDellAuto(attiva);
}
function scriviNeiCampi(contenitore, quale) {
  let scritti = 0;
  state8.dettandoICampi = true;
  try {
    for (const slot of contenitore.querySelectorAll('input.ed-slot-in[data-ref^="dm.ev_"]')) {
      const valore = quale(clean(slot.dataset.ref));
      if (valore === null || slot.value === valore) continue;
      slot.value = valore;
      slot.dispatchEvent(new Event("input", { bubbles: true }));
      slot.dispatchEvent(new Event("change", { bubbles: true }));
      scritti += 1;
    }
  } finally {
    state8.dettandoICampi = false;
  }
  return scritti;
}
var caselleDiCasa = () => readJson("cd_entity_overrides", {}) || {};
function senzaLaColonnina(mappa) {
  const uscita = {};
  for (const [chiave, valore] of Object.entries(mappa || {}))
    if (!eDellaWallbox(chiave)) uscita[chiave] = valore;
  return uscita;
}
function soloLaColonnina(mappa) {
  const uscita = {};
  for (const [chiave, valore] of Object.entries(mappa || {}))
    if (clean(valore) && (eDellaWallbox(chiave) || eTargetDiCasa(chiave, valore)))
      uscita[chiave] = valore;
  return uscita;
}
function rimettiLaColonnina(colonnina) {
  if (!colonnina || !Object.keys(colonnina).length) return false;
  try {
    const adesso = caselleDiCasa();
    const prossime = { ...adesso, ...colonnina };
    if (JSON.stringify(prossime) === JSON.stringify(adesso)) return false;
    writeJsonIfChanged("cd_entity_overrides", prossime);
    root.cdApplyCanonicalOverrides?.(prossime);
    mostraLeCaselleDellaColonnina(prossime);
  } catch (_errore) {
    return false;
  }
  return true;
}
function mostraLeCaselleDellaColonnina(mappaCasa = caselleDiCasa(), anche = []) {
  const contenitore = doc?.getElementById("ed-body");
  if (!contenitore) return 0;
  const inPiu = new Set(anche.map(clean));
  return scriviNeiCampi(
    contenitore,
    (ref) => eDellaWallbox(ref) || inPiu.has(ref) ? clean(mappaCasa[ref]) : null
  );
}
function caricaCampiDaProfilo(auto) {
  const contenitore = doc?.getElementById("ed-body");
  if (!contenitore) return false;
  const mappa = auto && typeof auto === "object" && (auto.ov || auto.overrides) || {};
  const casa = caselleDiCasa();
  scriviNeiCampi(
    contenitore,
    (ref) => eDellaWallbox(ref) ? clean(casa[ref]) : clean(mappa[ref])
  );
  return true;
}
function evEditorBody() {
  const body = doc?.getElementById("ed-body");
  if (!body) return null;
  const active = clean(doc.querySelector(".ed-tab.active")?.dataset?.tab);
  if (active !== "sez2") return null;
  return [...body.querySelectorAll(".ed-acc-body")].find(
    (node) => node.querySelector('.ed-slot-in[data-ref^="dm.ev_"]')
  ) || null;
}
function legacyPhotoRow(body) {
  return [...body.querySelectorAll(".ed-slot")].find(
    (slot) => /immagine auto|car image/i.test(clean(slot.querySelector(".ed-slot-lbl")?.textContent))
  ) || null;
}
function photoFieldMarkup(kind, label, hint, value) {
  const cerca = t("Scegli un'entità immagine", "Pick an image entity");
  return `<div class="dm-ev-photo" data-ev-photo="${kind}">
    <span class="dm-ev-photo-lbl">${esc(label)}</span>
    <span class="dm-ev-photo-row"><input class="ed-input mono" data-ev-photo-input data-domain="image camera" data-dm-entity-optional="true" value="${esc(value)}" placeholder="/local/auto-${kind}.png" autocomplete="off" spellcheck="false" aria-label="${esc(label)}"><button type="button" class="dm-entity-picker dm-ev-photo-pick" data-ev-photo-pick aria-label="${esc(cerca)}" title="${esc(cerca)}">🔍</button><button type="button" class="dm-ev-photo-browse" data-ev-photo-browse aria-label="${esc(t("Sfoglia le cartelle di Home Assistant", "Browse the Home Assistant folders"))}" title="${esc(t("Sfoglia le cartelle di Home Assistant", "Browse the Home Assistant folders"))}">📁</button></span>
    <small class="dm-ev-photo-hint">${esc(hint)}</small>
    <span class="dm-ev-photo-preview" data-ev-photo-preview></span>
  </div>`;
}
function paintPhotoPreview(field) {
  const preview = field.querySelector("[data-ev-photo-preview]");
  const value = clean(field.querySelector("[data-ev-photo-input]")?.value);
  const url = resolveVehicleAsset(value);
  if (!preview) return;
  if (!url) {
    preview.replaceChildren();
    field.dataset.evPhotoState = "empty";
    return;
  }
  let image = preview.querySelector("img");
  if (!image) {
    image = doc.createElement("img");
    image.alt = "";
    image.decoding = "async";
    preview.replaceChildren(image);
  }
  image.onload = () => {
    field.dataset.evPhotoState = "ok";
  };
  image.onerror = () => {
    field.dataset.evPhotoState = "broken";
  };
  if (image.getAttribute("src") !== url) {
    field.dataset.evPhotoState = "loading";
    image.src = url;
  }
}
function savePhotos(panelNode) {
  const salvate = { idle: "", plugged: "" };
  const elenco = profiles();
  const scriveIlDisegno = vehiclePhotoTargetIndex(elenco) === activeIndex();
  for (const field of panelNode.querySelectorAll("[data-ev-photo]")) {
    const kind = field.dataset.evPhoto === "plugged" ? "plugged" : "idle";
    const value = clean(field.querySelector("[data-ev-photo-input]")?.value);
    const stored = value ? eUnaFotoDaEntita(value) || value.startsWith("disegno:") ? value : resolveVehicleAsset(value) || value : "";
    salvate[kind] = stored;
    if (scriveIlDisegno) root.localStorage?.setItem(EV_PHOTO_KEYS[kind], JSON.stringify(stored));
    delete field.dataset.evPhotoEdited;
  }
  saveProfilePhotos(salvate);
  root.cdMarkDirty?.();
  root.cdSyncPush?.();
  applyVehicleAsset();
  scheduleEvSyncSettled();
}
function bozzaAperta() {
  return editingKey() === "";
}
function editedVehicle(list = profiles()) {
  const chiave = editingKey();
  if (chiave === "") return null;
  if (chiave) return list.find((car) => uidDi(car) === chiave) || null;
  return activeVehicle(list);
}
function vehiclePhotoTargetIndex(cars = profiles()) {
  if (!Array.isArray(cars) || !cars.length) return -1;
  const auto = editedVehicle(cars);
  return auto ? vehicleIndex(cars, uidDi(auto)) : -1;
}
function fotoDelProfiloAttivo() {
  const elenco = profiles();
  if (!elenco.length) return configuredPhotos();
  return fotoDi(elenco[Math.max(0, Math.min(elenco.length - 1, activeIndex()))]);
}
function fotoDelProfiloInModifica() {
  const elenco = profiles();
  if (!elenco.length) return configuredPhotos();
  const indice = vehiclePhotoTargetIndex(elenco);
  if (indice < 0) return { idle: "", plugged: "" };
  return fotoDi(elenco[indice]);
}
function fotoDi(car) {
  return vehiclePhotos(car);
}
function bloccoDellAuto(panelNode, diChi, idle) {
  const firma2 = `${diChi}|${clean(idle)}`;
  let posto = panelNode.querySelector(":scope > [data-ev-immagine]");
  if (posto?.dataset.dmFirma === firma2) return;
  if (!posto) {
    posto = doc.createElement("div");
    posto.dataset.evImmagine = "true";
    const salva = panelNode.querySelector("[data-ev-photos-save]");
    if (salva) salva.before(posto);
    else panelNode.append(posto);
  }
  posto.dataset.dmFirma = firma2;
  const auto = profiles().find((car) => uidDi(car) === diChi);
  posto.innerHTML = diChi ? bloccoImmagineMarkup({
    chiave: `auto:${diChi}`,
    immagine: immaginePulita({ src: clean(idle) }),
    nome: clean(auto?.name) || t("Auto", "Car"),
    accento: "#22c55e",
    anteprima: { stato: "", acceso: false, destra: "", comandi: "", classi: "dm-rq-lettura" }
  }) : "";
}
function onImmagineDellAuto(event) {
  const m = /^auto:(.+)$/.exec(String(event.detail?.chiave || ""));
  if (!m) return;
  const panel = evEditorBody()?.querySelector(":scope > [data-ev-photos]");
  if (!panel || panel.dataset.dmAutoFoto !== m[1]) return;
  const field = panel.querySelector('[data-ev-photo="idle"]');
  const input = field?.querySelector("[data-ev-photo-input]");
  if (!input) return;
  input.value = event.detail?.immagine?.src || "";
  field.dataset.evPhotoEdited = "true";
  paintPhotoPreview(field);
  savePhotos(panel);
  panel.dataset.saved = "true";
}
function ensureVehiclePhotoEditor() {
  const body = evEditorBody();
  if (!body) return false;
  const legacyRow = legacyPhotoRow(body);
  legacyRow?.setAttribute("hidden", "hidden");
  let panelNode = body.querySelector(":scope > [data-ev-photos]");
  const photos = fotoDelProfiloInModifica();
  const elencoDelPannello = profiles();
  const posto = vehiclePhotoTargetIndex(elencoDelPannello);
  const diChi = posto >= 0 ? uidDi(elencoDelPannello[posto]) : "";
  if (!panelNode) {
    panelNode = doc.createElement("section");
    panelNode.className = "ed-form dm-ev-photos";
    panelNode.dataset.evPhotos = "true";
    panelNode.innerHTML = `<div class="ed-sec-title" data-ev-photos-title>📸 ${t("Foto dell'auto", "Vehicle photos")}</div>
      <div class="ed-intro">${t(
      "Due scatti della stessa auto: la plancia mostra quello con il cavo attaccato mentre è in ricarica e l'altro nel resto del tempo. Basta la prima: senza la seconda resta sempre quella.",
      "Two shots of the same car: the dashboard shows the plugged-in one while it charges and the other one the rest of the time. The first is enough — without the second it simply stays."
    )}</div>
      <div class="ed-intro">${t(
      "Al posto del percorso puoi scrivere un'entità immagine (image.auto) o una telecamera (camera.auto): la foto la tiene aggiornata l'integrazione, e la lente 🔍 te la fa cercare.",
      "Instead of a path you can write an image entity (image.car) or a camera (camera.car): the integration keeps the photo up to date, and the 🔍 lens finds it for you."
    )}</div>
      <div class="dm-ev-photo-grid">
        ${photoFieldMarkup("idle", t("Cavo staccato", "Cable unplugged"), t("Percorso /local o entità immagine, es. /local/auto.png o image.auto", "A /local path or an image entity, e.g. /local/car.png or image.car"), photos.idle)}
        ${photoFieldMarkup("plugged", t("Cavo attaccato", "Cable plugged in"), t("Facoltativa: mostrata durante la ricarica", "Optional: shown while charging"), photos.plugged)}
      </div>
      <button type="button" class="ed-save-btn" data-ev-photos-save>💾 ${t("Salva foto", "Save photos")}</button>`;
    (legacyRow || body.lastElementChild)?.insertAdjacentElement?.("beforebegin", panelNode) || body.append(panelNode);
    panelNode.addEventListener("input", (event) => {
      const field = event.target?.closest?.("[data-ev-photo]");
      if (!field) return;
      field.dataset.evPhotoEdited = "true";
      paintPhotoPreview(field);
    });
    panelNode.querySelector("[data-ev-photos-save]").addEventListener("click", () => {
      savePhotos(panelNode);
      panelNode.dataset.saved = "true";
    });
    panelNode.addEventListener("click", (event) => {
      const lente = event.target?.closest?.("[data-ev-photo-pick]");
      if (!lente) return;
      event.preventDefault();
      const field = lente.closest("[data-ev-photo]");
      const input = field?.querySelector("[data-ev-photo-input]");
      if (!input) return;
      input.addEventListener(
        "change",
        () => {
          const pannello = evEditorBody()?.querySelector(":scope > [data-ev-photos]") || panelNode;
          const casella = input.closest("[data-ev-photo]");
          if (!casella?.isConnected) return;
          casella.dataset.evPhotoEdited = "true";
          paintPhotoPreview(casella);
          savePhotos(pannello);
          pannello.dataset.saved = "true";
        },
        { once: true }
      );
      root.wzPickEntity?.(input);
    });
    panelNode.addEventListener("click", async (event) => {
      const button = event.target?.closest?.("[data-ev-photo-browse]");
      if (!button || button.disabled) return;
      event.preventDefault();
      const kind = button.closest("[data-ev-photo]")?.dataset.evPhoto === "plugged" ? "plugged" : "idle";
      button.disabled = true;
      let chosen = "";
      try {
        chosen = await pickMediaImage();
      } finally {
        button.disabled = false;
      }
      if (!chosen) return;
      const panel = evEditorBody()?.querySelector(":scope > [data-ev-photos]");
      const field = panel?.querySelector(`[data-ev-photo="${kind}"]`);
      const input = field?.querySelector("[data-ev-photo-input]");
      if (!panel || !input) return;
      input.value = chosen;
      field.dataset.evPhotoEdited = "true";
      paintPhotoPreview(field);
      savePhotos(panel);
      panel.dataset.saved = "true";
    });
  } else {
    const cambiata = panelNode.dataset.dmAutoFoto !== diChi;
    for (const field of panelNode.querySelectorAll("[data-ev-photo]")) {
      const input = field.querySelector("[data-ev-photo-input]");
      if (!input) continue;
      if (cambiata) delete field.dataset.evPhotoEdited;
      else if (input === doc.activeElement || field.dataset.evPhotoEdited === "true") continue;
      input.value = photos[field.dataset.evPhoto] || "";
    }
  }
  panelNode.dataset.dmAutoFoto = diChi;
  bloccoDellAuto(panelNode, diChi, photos.idle);
  for (const field of panelNode.querySelectorAll("[data-ev-photo]")) paintPhotoPreview(field);
  const titolo = panelNode.querySelector("[data-ev-photos-title]");
  if (titolo) {
    const elenco = profiles();
    const bersaglio = elenco[vehiclePhotoTargetIndex(elenco)];
    const nome = clean(bersaglio?.name);
    const testo = nome && elenco.length > 1 ? `📸 ${t("Foto dell'auto", "Vehicle photos")} — ${nome}` : `📸 ${t("Foto dell'auto", "Vehicle photos")}`;
    if (titolo.textContent !== testo) titolo.textContent = testo;
    if (titolo.dataset.evPhotosFor !== void 0 && titolo.dataset.evPhotosFor !== nome) {
      const foto = fotoDelProfiloInModifica();
      for (const field of panelNode.querySelectorAll("[data-ev-photo]")) {
        delete field.dataset.evPhotoEdited;
        const input = field.querySelector("[data-ev-photo-input]");
        if (input) {
          input.value = foto[field.dataset.evPhoto] || "";
          paintPhotoPreview(field);
        }
      }
    }
    titolo.dataset.evPhotosFor = nome;
  }
  return true;
}
function ensureCarListDecor() {
  const campoNome = doc?.getElementById("ed-evcar-name");
  if (!campoNome) {
    const corpo2 = doc?.getElementById("ed-body");
    if (corpo2?.dataset?.evModulo) delete corpo2.dataset.evModulo;
    return false;
  }
  ensureCarKeys();
  const contenitore = doc.getElementById("ed-body");
  if (!contenitore) return false;
  for (const bottone of contenitore.querySelectorAll('[data-act="use"]')) {
    const riga2 = bottone.closest(".ed-row");
    if (!riga2) continue;
    for (const badge of riga2.querySelectorAll(".pool-badge"))
      if (/attiv/i.test(clean(badge.textContent))) badge.remove();
    bottone.style.setProperty("display", "none", "important");
    const indiceRiga = Number.parseInt(bottone.dataset.idx || "-1", 10);
    const principale = riga2.querySelector(".ed-row-main");
    if (principale) principale.style.cssText = "flex:1 1 auto;min-width:0;";
    if (Number.isFinite(indiceRiga) && !riga2.querySelector("[data-ev-enabled]")) {
      const interruttore2 = doc.createElement("button");
      interruttore2.type = "button";
      interruttore2.className = "dm-ev-enabled";
      interruttore2.dataset.evEnabled = String(indiceRiga);
      interruttore2.innerHTML = "<i></i>";
      interruttore2.addEventListener("click", () => {
        const indice = Number.parseInt(interruttore2.dataset.evEnabled, 10);
        const elenco = ensureCarKeys();
        const auto = elenco[indice];
        if (!auto) return;
        const accesa = auto.enabled !== false;
        const rimesse = elenco.map(
          (car, posto) => posto === indice ? { ...car, enabled: !accesa } : car
        );
        salvaAuto(rimesse);
        if (accesa && uidDi(auto) === uidDi(activeVehicle(rimesse))) {
          const prossima = rimesse.findIndex(
            (car, posto) => posto !== indice && car?.enabled !== false
          );
          if (prossima >= 0) chooseProfile(prossima);
        }
        scheduleEvSync();
        ensureCarListDecor();
      });
      bottone.insertAdjacentElement("beforebegin", interruttore2);
    }
    const interruttore = riga2.querySelector("[data-ev-enabled]");
    if (interruttore) {
      const auto = profiles()[indiceRiga];
      const accesa = auto ? auto.enabled !== false : true;
      interruttore.dataset.on = String(accesa);
      interruttore.setAttribute("aria-pressed", String(accesa));
      interruttore.title = accesa ? t("Attiva nella sezione EV — tocca per toglierla", "Active in the EV section — tap to remove it") : t("Non compare nella sezione EV — tocca per attivarla", "Not in the EV section — tap to add it");
      interruttore.setAttribute("aria-label", interruttore.title);
    }
    if (!riga2.querySelector("[data-ev-edit]")) {
      const matita = doc.createElement("button");
      matita.type = "button";
      matita.className = "ed-btn-add";
      matita.dataset.evEdit = bottone.dataset.idx || "";
      matita.style.cssText = "flex:0 0 auto;margin-right:6px;";
      matita.textContent = "✏️";
      matita.setAttribute("aria-label", t("Modifica questo veicolo", "Edit this vehicle"));
      matita.addEventListener("click", () => {
        const indice = Number.parseInt(matita.dataset.evEdit, 10);
        if (!Number.isFinite(indice)) return;
        const auto = ensureCarKeys()[indice] || profiles()[indice];
        const nome = clean(auto?.name);
        caricaCampiDaProfilo(auto);
        dimenticaLeModifiche();
        apriIlModulo(contenitore);
        setEditingKey(uidDi(auto || {}));
        state8.evRenameArmed = true;
        const campo = doc.getElementById("ed-evcar-name");
        if (campo && nome) {
          campo.value = nome;
          campo.dispatchEvent(new Event("input", { bubbles: true }));
        }
      });
      bottone.insertAdjacentElement("beforebegin", matita);
    }
  }
  const tendina = contenitore.querySelector('select[onchange*="cdEvCarSelEd"]');
  if (tendina) tendina.style.setProperty("display", "none", "important");
  const salva = contenitore.querySelector('button[onclick*="edEvCarAdd"]');
  if (salva) {
    const chiaveAperta = editingKey();
    const elencoAuto = profiles();
    const apertaIndice = chiaveAperta ? vehicleIndex(elencoAuto, chiaveAperta) : -1;
    const nomeAperta = clean(elencoAuto[apertaIndice]?.name);
    const nuova = chiaveAperta === "" || !nomeAperta && apertaIndice < 0;
    const testoSalva = nuova ? `💾 ${t("Salva il nuovo veicolo", "Save the new vehicle")}` : nomeAperta ? `💾 ${t("Salva le modifiche a", "Save changes to")} ${nomeAperta}` : `💾 ${t("Salva veicolo", "Save vehicle")}`;
    if (salva.textContent !== testoSalva) salva.textContent = testoSalva;
    salva.dataset.evSaveCar = "true";
    const rigaNome = salva.parentElement;
    if (rigaNome && !contenitore.querySelector("[data-ev-add-new]")) {
      const aggiungi = doc.createElement("button");
      aggiungi.type = "button";
      aggiungi.className = "ed-btn-add";
      aggiungi.dataset.evAddNew = "true";
      aggiungi.style.cssText = "display:block;width:100%;margin:12px 0 8px;";
      aggiungi.textContent = `＋ ${t("Nuovo veicolo", "New vehicle")}`;
      aggiungi.addEventListener("click", () => {
        const campo = doc.getElementById("ed-evcar-name");
        if (!campo) return;
        setEditingKey("");
        state8.evRenameArmed = false;
        campo.value = "";
        for (const slot of contenitore.querySelectorAll('input.ed-slot-in[data-ref^="dm.ev_"]'))
          slot.value = "";
        campo.dispatchEvent(new Event("input", { bubbles: true }));
        const pannello = doc.querySelector("#ed-body [data-ev-appearance]");
        const marca = pannello?.querySelector?.("select[data-brand]");
        const modello = pannello?.querySelector?.("select[data-model]");
        if (marca && marca.options.length) {
          marca.selectedIndex = 0;
          marca.dispatchEvent(new Event("change", { bubbles: true }));
        }
        if (modello) {
          modello.value = "";
          modello.dispatchEvent(new Event("change", { bubbles: true }));
        }
        const pannelloFoto = doc.querySelector("#ed-body [data-ev-photos]");
        for (const casella of pannelloFoto?.querySelectorAll("[data-ev-photo]") || []) {
          delete casella.dataset.evPhotoEdited;
          const dentro = casella.querySelector("[data-ev-photo-input]");
          if (dentro) dentro.value = "";
          paintPhotoPreview(casella);
        }
        apriIlModulo(contenitore);
        campo.focus();
      });
      rigaNome.insertAdjacentElement("beforebegin", aggiungi);
    }
  }
  segnaIlModulo(contenitore, salva);
  const intro = [...contenitore.querySelectorAll(".ed-intro")].find(
    (nodo) => /salvale come profilo|save them as a profile|Aggiungi auto per crearne/i.test(clean(nodo.textContent))
  );
  if (intro) {
    const testo = `🚗 ${t(
      "Tre gesti, e basta: ＋ Nuovo veicolo apre una scheda vuota, la ✏️ apre un veicolo già salvato, l'interruttore lo accende o lo spegne nella sezione EV. Sotto si dice se è un'auto o una moto, e si compila nome, marca, modello, entità e le due foto — il salvataggio è uno solo: dice se sta creando o modificando, e in fondo alla sezione porta le stesse parole. Quale veicolo guardare si sceglie dalle linguette della sezione, non da qui.",
      "Three gestures, no more: ＋ New vehicle opens an empty card, the ✏️ opens a vehicle you already saved, the switch turns it on or off in the EV section. Below you say whether it is a car or a motorcycle, and you fill in name, brand, model, entities and both photos — there is a single save: it says whether it is creating or editing, and the one at the bottom of the section carries the same words. Which vehicle you look at is picked from the section's own tabs, not from here."
    )}`;
    if (clean(intro.textContent) !== clean(testo)) intro.textContent = testo;
  }
  return true;
}
var PEZZO_DEL_MODULO = "dm-ev-modulo";
function fisarmonicaDelModulo(contenitore) {
  return [...contenitore.querySelectorAll("details.ed-acc")].find(
    (nodo) => nodo.querySelector('.ed-slot-in[data-ref^="dm.ev_"]')
  );
}
function segnaIlModulo(contenitore, salva) {
  const pezzi = [
    fisarmonicaDelModulo(contenitore),
    salva?.parentElement,
    contenitore.querySelector("[data-ev-mezzo-riga]"),
    contenitore.querySelector("[data-ev-tipo-riga]"),
    contenitore.querySelector("[data-ev-kwh-riga]")
  ];
  for (const pezzo of pezzi)
    if (pezzo && pezzo !== contenitore) pezzo.classList.add(PEZZO_DEL_MODULO);
  const segno2 = profiles().length > 0 && !state8.evModuloAperto ? "chiuso" : "aperto";
  if (contenitore.dataset.evModulo !== segno2) contenitore.dataset.evModulo = segno2;
  if (salva && !salva.dataset.evChiudeIlModulo) {
    salva.dataset.evChiudeIlModulo = "true";
    salva.addEventListener("click", () => {
      if (!clean(doc.getElementById("ed-evcar-name")?.value)) return;
      root.setTimeout?.(chiudiIlModulo, 0);
    });
  }
}
function apriIlModulo(contenitore) {
  state8.evModuloAperto = true;
  contenitore.dataset.evModulo = "aperto";
  const fisarmonica = fisarmonicaDelModulo(contenitore);
  if (!fisarmonica) return;
  fisarmonica.open = true;
  try {
    fisarmonica.scrollIntoView?.({ block: "start", behavior: "smooth" });
  } catch (_error) {
  }
}
function chiudiIlModulo() {
  state8.evModuloAperto = false;
  const contenitore = doc?.getElementById("ed-body");
  if (contenitore && profiles().length > 0) contenitore.dataset.evModulo = "chiuso";
}
function legacyProfiles() {
  const cars = readJson("cd_ev_cars", []);
  return Array.isArray(cars) ? cars : [];
}
function canonicalProfiles() {
  const cars = section("ev", []);
  return Array.isArray(cars) ? cars : [];
}
function profiles() {
  const legacy = legacyProfiles();
  return vehicleList(legacy.length ? legacy : canonicalProfiles());
}
function collectEntityIds(value, output, depth = 0) {
  if (depth > 10 || value == null) return;
  if (typeof value === "string") {
    const id = clean(value);
    if (ENTITY_ID.test(id)) output.add(id);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry) => collectEntityIds(entry, output, depth + 1));
    return;
  }
  if (typeof value === "object") Object.values(value).forEach((entry) => collectEntityIds(entry, output, depth + 1));
}
function eventEntityIds(event) {
  const values = event?.detail?.entity_ids || [event?.detail?.entity_id];
  return new Set((Array.isArray(values) ? values : [values]).map(clean).filter(Boolean));
}
function plugEntityIds(output) {
  for (const reference of PLUG_REFS) {
    let resolved2 = "";
    try {
      resolved2 = clean(root.resolveEntity?.(reference));
    } catch (_error) {
    }
    if (resolved2 && resolved2 !== reference) output.add(resolved2);
  }
  return output;
}
function configuredEvEntityIds() {
  const ids = /* @__PURE__ */ new Set();
  collectEntityIds(legacyProfiles(), ids);
  collectEntityIds(canonicalProfiles(), ids);
  plugEntityIds(ids);
  return ids;
}
function stateChangeAffectsEv(event) {
  const changed = eventEntityIds(event);
  if (!changed.size) return false;
  const configured = configuredEvEntityIds();
  if (!configured.size) return false;
  return [...changed].some((id) => configured.has(id));
}
var uidDi = (car) => clean(car?.[VEHICLE_KEY_FIELD]);
var VEHICLE_ACTIVE_KEY = "cd_ev_car_active";
function activeVehicle(list = profiles()) {
  return pickVehicle(list, root.localStorage?.getItem(VEHICLE_ACTIVE_KEY) || "");
}
function activeIndex() {
  const list = profiles();
  const scelta = activeVehicle(list);
  return scelta ? vehicleIndex(list, scelta[VEHICLE_KEY_FIELD]) : -1;
}
var EV_META_KEY = "cd_ev_meta";
var letturaMetadata = () => {
  const salvato = readJson(EV_META_KEY, {});
  return salvato && typeof salvato === "object" && !Array.isArray(salvato) ? salvato : {};
};
function salvaAuto(list) {
  const { cars, metadata } = storedVehicles(list, letturaMetadata());
  writeJsonIfChanged("cd_ev_cars", cars);
  writeJsonIfChanged(EV_META_KEY, metadata, { sync: false });
  try {
    dashboardStore()?.replaceSection?.("ev", cars)?.catch?.(() => {
    });
  } catch (_error) {
  }
  root.cdMarkDirty?.();
  root.cdSyncPush?.();
  return cars;
}
function ensureCarKeys() {
  const legacy = legacyProfiles();
  if (!legacy.length) return legacy;
  const normalizzate = vehicleList(legacy);
  const uguali = normalizzate.length === legacy.length && normalizzate.every((car, posto) => clean(legacy[posto]?.[VEHICLE_KEY_FIELD]) === car[VEHICLE_KEY_FIELD]);
  if (uguali) return normalizzate;
  return salvaAuto(normalizzate);
}
function editingKey() {
  return state8.evEditingUid ?? null;
}
var EVENTO_VEICOLO_IN_SCHEDA = "dashboardmodern:ev-card-subject";
function setEditingKey(value) {
  if (state8.evEditingUid === value) return;
  state8.evEditingUid = value;
  root.dispatchEvent?.(new CustomEvent(EVENTO_VEICOLO_IN_SCHEDA, { detail: { uid: value } }));
  if (typeof root.queueMicrotask === "function") root.queueMicrotask(scheduleEvSync);
  else scheduleEvSync();
}
var BATTERY_REFS = Object.freeze(["dm.ev_batteria_auto", "dm.ev_battery", "dm.ev_soc"]);
function vehicleBatteryEntity(car = profiles()[activeIndex()] || profiles()[0] || {}) {
  const overrides = car.ov || car.overrides || {};
  for (const reference of BATTERY_REFS) {
    const own = clean(overrides[reference]);
    if (own) return own;
  }
  const carOwn = clean(car.battery_entity || car.soc_entity);
  if (carOwn) return carOwn;
  for (const reference of BATTERY_REFS) {
    let resolved2 = "";
    try {
      resolved2 = clean(root.resolveEntity?.(reference));
    } catch (_error) {
    }
    if (resolved2 && resolved2 !== reference) return resolved2;
  }
  return "";
}
function profileMeta(car = {}) {
  const overrides = car.ov || car.overrides || {};
  const batteryEntity = overrides["dm.ev_batteria_auto"] || overrides["dm.ev_battery"] || overrides["dm.ev_soc"] || car.battery_entity || car.soc_entity || overrides["dm.ev_carburante"] || "";
  const current = batteryEntity && (root.STATES?.[batteryEntity] || root._RAW_STATES?.[batteryEntity]);
  const value = Number(current?.state);
  const carica = Number.isFinite(value) ? `${Math.round(value)}%` : "";
  const modello = clean(car.model || car.vehicle_model);
  const pezzi = [modello, carica].filter(Boolean);
  return pezzi.length ? pezzi.join(" · ") : t("Profilo EV", "EV profile");
}
function vehicleProfileVisual(car = {}) {
  const brand = clean(car.brand);
  if (brand) return carBrandVisual(brand, 28);
  const icon2 = clean(car.icon || "mdi:car-electric");
  try {
    return root.cdIconMarkup?.(icon2, 26) || "🚗";
  } catch (_error) {
    return "🚗";
  }
}
function nativeHost() {
  return doc?.getElementById("ev-car-picker") || null;
}
function nativeSelect() {
  return doc?.getElementById("ev-car-sel") || nativeHost()?.querySelector("select") || null;
}
function chooseProfile(index) {
  const select = nativeSelect();
  if (select) select.value = String(index);
  if (typeof root.cdEvApplyCar === "function") root.cdEvApplyCar(index);
  else if (select) {
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
  } else root.localStorage?.setItem("cd_ev_car_active", String(index));
  root.queueMicrotask?.(scheduleEvSync);
}
function selectorStructureSignature(cars) {
  return cars.map((car, index) => [index, uidDi(car), clean(car.name), clean(car.brand), clean(car.icon)].join("~")).join("|");
}
function bindProfileNav(nav) {
  if (nav.dataset.dmEvBound === "true") return;
  nav.dataset.dmEvBound = "true";
  nav.addEventListener("click", (event) => {
    const button = event.target?.closest?.(".dm-vehicle-profile-card[data-vehicle-key]");
    if (!button || !nav.contains(button)) return;
    const index = vehicleIndex(profiles(), clean(button.dataset.vehicleKey));
    if (index >= 0) chooseProfile(index);
  });
}
function buildProfileButtons(nav, cars) {
  nav.innerHTML = cars.map((car, index) => `<button type="button" class="dm-vehicle-profile-card" data-vehicle-key="${esc(uidDi(car))}"><span class="dm-vehicle-profile-icon">${vehicleProfileVisual(car)}</span><span class="dm-vehicle-profile-copy"><strong>${esc(car.name || `${t("Auto", "Vehicle")} ${index + 1}`)}</strong><small></small></span><span class="dm-vehicle-profile-check" aria-hidden="true"></span></button>`).join("");
  bindProfileNav(nav);
}
function carsShownInSection(cars = profiles()) {
  const elenco = Array.isArray(cars) ? cars : [];
  const accese = elenco.filter((car) => car?.enabled !== false);
  return accese.length ? accese : elenco;
}
function paintSelector(host, cars) {
  let nav = host.querySelector(".dm-vehicle-profile-tabs");
  if (!nav) {
    nav = doc.createElement("nav");
    nav.className = "dm-vehicle-profile-tabs";
    nav.setAttribute("aria-label", t("Seleziona auto", "Select vehicle"));
    host.append(nav);
    bindProfileNav(nav);
  }
  if (!cars.length) {
    if (nav.childElementCount) nav.replaceChildren();
    host.dataset.profileCount = "0";
    host.style.display = "none";
    host.dataset.dmEvSignature = "";
    return false;
  }
  host.style.display = "";
  host.dataset.profileCount = String(cars.length);
  const structure = selectorStructureSignature(cars);
  if (host.dataset.dmEvSignature !== structure || nav.children.length !== cars.length) {
    buildProfileButtons(nav, cars);
    host.dataset.dmEvSignature = structure;
  }
  const inUso = uidDi(activeVehicle(profiles()));
  nav.querySelectorAll(".dm-vehicle-profile-card").forEach((button, index) => {
    const chiave = clean(button.dataset.vehicleKey) || uidDi(cars[index]);
    const active = Boolean(inUso) && chiave === inUso;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
    const small = button.querySelector("small"), check = button.querySelector(".dm-vehicle-profile-check");
    const meta = profileMeta(cars[index]);
    if (small && small.textContent !== meta) small.textContent = meta;
    if (check) check.textContent = active ? "✓" : "";
  });
  return true;
}
function popupSelectorHost() {
  const card = doc?.querySelector?.("#ev-popup .ev-popup-card");
  if (!card) return null;
  let host = card.querySelector(":scope > .dm-vehicle-profile-popup");
  if (!host) {
    host = doc.createElement("div");
    host.className = "dm-vehicle-profile-host dm-vehicle-profile-popup";
    const header = card.querySelector(".ev-waw-header");
    if (header) header.insertAdjacentElement("afterend", host);
    else card.prepend(host);
  }
  return host;
}
function renderVehicleSelector() {
  const cars = profiles();
  const visibili = carsShownInSection(cars);
  const popup = popupSelectorHost();
  if (popup) paintSelector(popup, visibili);
  const host = nativeHost();
  if (!host) return false;
  host.classList.add("dm-vehicle-profile-host");
  const select = nativeSelect();
  if (select) {
    select.classList.add("dm-vehicle-native-select");
    select.setAttribute("aria-hidden", "true");
    select.tabIndex = -1;
  }
  return paintSelector(host, visibili);
}
function storePhoto(key, url) {
  const next = clean(url);
  if (clean(storedPhoto(key)) === next) return;
  root.localStorage?.setItem(key, JSON.stringify(next));
}
function restoreProfilePhotos(car) {
  const mostra = fotoDi(car);
  storePhoto(EV_PHOTO_KEYS.idle, mostra.idle);
  storePhoto(EV_PHOTO_KEYS.plugged, mostra.plugged);
}
function seedActiveProfilePhotos() {
  const elenco = profiles();
  if (!elenco.length) return false;
  adoptExistingPhotos();
  const chiesto = activeIndex();
  const indice = chiesto >= 0 && chiesto < elenco.length ? chiesto : 0;
  const car = elenco[indice];
  if (!car) return false;
  const before = configuredPhotos();
  restoreProfilePhotos(car);
  const dopo = configuredPhotos();
  return dopo.idle !== before.idle || dopo.plugged !== before.plugged;
}
function saveProfilePhotos(photos) {
  const cars = profiles();
  if (!cars.length) return false;
  const posizione = vehiclePhotoTargetIndex(cars);
  if (posizione < 0) return false;
  const bersaglio = cars[posizione];
  if (!bersaglio) return false;
  const aggiornate = updateVehicle(cars, uidDi(bersaglio), {
    [VEHICLE_PHOTO_FIELDS.idle]: clean(photos.idle),
    [VEHICLE_PHOTO_FIELDS.plugged]: clean(photos.plugged)
  });
  if (aggiornate === cars) return false;
  salvaAuto(aggiornate);
  return true;
}
var PHOTO_MIGRATION_KEY = "cd_ev_photos_moved";
function adoptExistingPhotos() {
  const cars = profiles();
  if (!cars.length) return false;
  if (root.localStorage?.getItem(PHOTO_MIGRATION_KEY) === "1") return false;
  root.localStorage?.setItem(PHOTO_MIGRATION_KEY, "1");
  const caselle = configuredPhotos();
  const attiva = activeVehicle(cars);
  const aggiornate = attiva && (!vehiclePhotos(attiva).idle || !vehiclePhotos(attiva).plugged) ? updateVehicle(cars, uidDi(attiva), {
    [VEHICLE_PHOTO_FIELDS.idle]: vehiclePhotos(attiva).idle || caselle.idle,
    [VEHICLE_PHOTO_FIELDS.plugged]: vehiclePhotos(attiva).plugged || caselle.plugged
  }) : cars;
  if (aggiornate === cars) return false;
  salvaAuto(aggiornate);
  return true;
}
function legacyRefreshSignature() {
  const cars = legacyProfiles();
  return `${activeIndex()}|${cars.map((car) => `${clean(car.name)}:${clean(car.brand)}:${clean(car.icon)}`).join("|")}`;
}
function installLegacyWrappers() {
  if (typeof root.cdEvCarsRefresh === "function" && !root.cdEvCarsRefresh.__dmEvSection) {
    let refreshProfiles = function(...args) {
      const signature = legacyRefreshSignature();
      if (signature === state8.legacyRefreshSignature) return void 0;
      state8.legacyRefreshSignature = signature;
      const result = previous.apply(this, args);
      root.queueMicrotask?.(scheduleEvSync);
      return result;
    };
    const previous = root.cdEvCarsRefresh;
    refreshProfiles.__dmEvSection = true;
    refreshProfiles.__dmPrevious = previous;
    root.cdEvCarsRefresh = refreshProfiles;
  }
  if (typeof root.cdEvApplyCar === "function" && !root.cdEvApplyCar.__dmEvSection) {
    let applyProfile = function(index, ...rest) {
      const car = legacyProfiles()[Number(index)] || {};
      setEditingKey(uidDi(car));
      state8.evRenameArmed = false;
      if (uidDi(car) || clean(car?.name)) {
        try {
          root.localStorage?.setItem(VEHICLE_ACTIVE_KEY, String(index));
        } catch (_errore) {
        }
        restoreProfilePhotos(car);
        applyVehicleAsset();
      }
      const colonnina = soloLaColonnina(readJson("cd_entity_overrides", {}) || {});
      const result = previous.call(this, index, ...rest);
      rimettiLaColonnina(colonnina);
      restoreProfilePhotos(car);
      applyVehicleAsset();
      state8.legacyRefreshSignature = "";
      root.queueMicrotask?.(scheduleEvSync);
      return result;
    };
    const previous = root.cdEvApplyCar;
    applyProfile.__dmEvSection = true;
    applyProfile.__dmPrevious = previous;
    root.cdEvApplyCar = applyProfile;
  }
  if (typeof root.cdEvCaptureProfile === "function" && !root.cdEvCaptureProfile.__dmEvSection) {
    let captureProfile = function(...args) {
      const profile = previous.apply(this, args) || {};
      const photos = configuredPhotos();
      if (!clean(profile.img)) profile.img = photos.idle;
      profile.imgPlugged = photos.plugged;
      profile.ov = senzaLaColonnina(profile.ov);
      return profile;
    };
    const previous = root.cdEvCaptureProfile;
    captureProfile.__dmEvSection = true;
    captureProfile.__dmPrevious = previous;
    root.cdEvCaptureProfile = captureProfile;
  }
  if (typeof root.edEvCarAdd === "function" && !root.edEvCarAdd.__dmEvSection) {
    let addProfile = function() {
      const elenco = profiles();
      const nomeScritto = clean(doc?.getElementById("ed-evcar-name")?.value);
      const chiaveSessione = editingKey();
      const sessioneEsplicita = chiaveSessione ? elenco.find((car) => uidDi(car) === chiaveSessione) || null : null;
      const sessione = sessioneEsplicita || (chiaveSessione === "" ? null : activeVehicle(elenco) || null);
      const omonima = nomeScritto ? elenco.find(
        (car) => clean(car?.name) === nomeScritto && (!sessione || uidDi(car) !== uidDi(sessione))
      ) : null;
      if (omonima) {
        const avviso = t(
          `Esiste già un'auto "${nomeScritto}": usa la matita per modificarla, o scegli un altro nome`,
          `A car named "${nomeScritto}" already exists: use the pencil to edit it, or pick another name`
        );
        try {
          root.edToast?.(avviso);
        } catch (_error) {
        }
        return void 0;
      }
      let mappatura = {};
      try {
        mappatura = root.cdEvCaptureProfile?.()?.ov || {};
      } catch (_error) {
      }
      const pannello = doc?.querySelector?.("#ed-body [data-ev-appearance]");
      const marcaViva = clean(pannello?.querySelector?.("select[data-brand]")?.value);
      const modelloVivo = clean(pannello?.querySelector?.("select[data-model]")?.value);
      const perNome = nomeScritto ? elenco.find((car) => clean(car?.name) === nomeScritto) || null : null;
      const bersaglio = perNome || (sessioneEsplicita && state8.evRenameArmed && nomeScritto ? sessioneEsplicita : null) || (nomeScritto ? null : chiaveSessione === "" ? null : sessione);
      const rinomina = sessioneEsplicita && state8.evRenameArmed && nomeScritto ? { name: nomeScritto } : {};
      const vestito = marcaViva ? { brand: marcaViva, ...modelloVivo ? { model: modelloVivo } : {} } : {};
      const tendinaMotore = doc?.querySelector?.("#ed-body select[data-ev-tipo]");
      const motore = tendinaMotore ? { tipo: tipoMotore(tendinaMotore.value) } : {};
      const sceltaMezzo = doc?.querySelector?.("#ed-body [data-ev-mezzo-riga]");
      const mezzo = sceltaMezzo ? { [MEZZO_FIELD]: mezzoDelVeicolo(sceltaMezzo.dataset.dmMezzo) } : {};
      const bersaglioEsplicito = Boolean(
        bersaglio && sessioneEsplicita && uidDi(bersaglio) === uidDi(sessioneEsplicita)
      );
      let rimesse;
      let salvata;
      if (bersaglio) {
        const patch = {
          [VEHICLE_OVERRIDES_FIELD]: mappatura,
          ...rinomina,
          ...motore,
          ...mezzo,
          /* Marca e modello: sull'auto che si sta modificando si scrivono
           * sempre, sulle altre solo se sono nude.
           *
           * Il freno serviva a non vestire un'auto diversa da quella che la
           * tendina mostra. Ma sull'auto aperta apposta — quella del tasto
           * «Salva le modifiche a …» — significava che cambiare marca e
           * premere Salva non cambiava niente, e bisognava scoprire il
           * secondo tasto dell'aspetto. Chi ha aperto quella scheda ha detto
           * di quale auto sta parlando. */
          ...bersaglioEsplicito || !clean(bersaglio.brand) ? vestito : {}
        };
        rimesse = salvaAuto(updateVehicle(elenco, uidDi(bersaglio), patch));
        salvata = rimesse.find((car) => uidDi(car) === uidDi(bersaglio)) || null;
      } else {
        const nata = {
          ...nuovoVeicolo(elenco, nomeScritto, letturaMetadata()),
          [VEHICLE_OVERRIDES_FIELD]: mappatura,
          ...vestito,
          ...motore,
          ...mezzo
        };
        rimesse = salvaAuto([...elenco, nata]);
        salvata = rimesse.find((car) => uidDi(car) === nata[VEHICLE_KEY_FIELD]) || null;
      }
      state8.evRenameArmed = false;
      if (salvata) setEditingKey(uidDi(salvata));
      if (elenco.length === 0 && salvata) {
        const posto = vehicleIndex(rimesse, uidDi(salvata));
        if (posto >= 0) rimettiInUso(salvata, posto);
      }
      root.dmRenderVehicleSelector?.();
      root.render?.();
      root.queueMicrotask?.(scheduleEvSyncSettled);
      return void 0;
    };
    const previous = root.edEvCarAdd;
    addProfile.__dmEvSection = true;
    addProfile.__dmPrevious = previous;
    root.edEvCarAdd = addProfile;
  }
  function spiegaIlRifiuto(motivo) {
    try {
      root.console?.warn?.(`[dashboardmodern] caselle dell'auto: ${motivo}`);
    } catch (_errore) {
    }
  }
  function prendiLeCaselle(scritte) {
    if (state8.dettandoICampi || state8.prendendoLeCaselle) return false;
    if (!scritte || !Object.keys(scritte).length) {
      spiegaIlRifiuto("il salvataggio non ha raccolto nessuna casella dell'auto");
      return false;
    }
    const elenco = profiles();
    const { auto: bersaglio, motivo } = laVetturaDelleCaselle({
      elenco,
      chiave: editingKey(),
      nomeScritto: clean(doc?.getElementById("ed-evcar-name")?.value),
      inUso: activeVehicle(elenco)
    });
    if (motivo === "chiave-sparita")
      spiegaIlRifiuto(
        "la scheda ricordava un'auto che nell'elenco non c'e' piu': le caselle vanno su quella in uso"
      );
    if (!bersaglio) {
      if (motivo !== "auto-che-nasce" && motivo !== "nome-nuovo")
        spiegaIlRifiuto(`le caselle non sono finite in nessun profilo: ${motivo}`);
      return false;
    }
    const { cars, cambiato } = conLeCaselleScritte(
      elenco,
      uidDi(bersaglio),
      scritte,
      (ref, valore) => eDellaWallbox(ref) || eTargetDiCasa(ref, valore)
    );
    if (!cambiato) return false;
    state8.prendendoLeCaselle = true;
    try {
      salvaAuto(cars);
    } finally {
      state8.prendendoLeCaselle = false;
    }
    return true;
  }
  if (typeof root.edSaveSezione === "function" && !root.edSaveSezione.__dmEvSection) {
    let saveSection = function(button, ...rest) {
      const result = previous.call(this, button, ...rest);
      try {
        const body = button?.closest?.(".ed-acc-body");
        const panel = body?.querySelector?.("[data-ev-photos]");
        if (panel && panel.querySelector('[data-ev-photo][data-ev-photo-edited="true"]')) {
          savePhotos(panel);
          panel.dataset.saved = "true";
        }
        if (body?.querySelector?.('input.ed-slot-in[data-ref^="dm.ev_"]'))
          prendiLeCaselle(root.cdEvCaptureProfile?.()?.ov || {});
      } catch (_error) {
      }
      return result;
    };
    const previous = root.edSaveSezione;
    saveSection.__dmEvSection = true;
    saveSection.__dmPrevious = previous;
    root.edSaveSezione = saveSection;
  }
  if (typeof root.cdEvCarBtn === "function" && !root.cdEvCarBtn.__dmEvSection) {
    let carButton = function(...args) {
      const primaDelTasto = legacyProfiles();
      const result = previous.apply(this, args);
      const elenco = legacyProfiles();
      if (activeIndex() < 0 && elenco.length) {
        try {
          root.localStorage?.setItem("cd_ev_car_active", "0");
        } catch (_error) {
        }
      }
      if (primaDelTasto.length && !elenco.length) {
        storePhoto(EV_PHOTO_KEYS.idle, "");
        storePhoto(EV_PHOTO_KEYS.plugged, "");
        try {
          root.localStorage?.removeItem("cd_ev_car_active");
        } catch (_error) {
        }
      }
      const indice = Math.max(0, Math.min(elenco.length - 1, activeIndex()));
      const attiva = elenco[indice];
      if (attiva) restoreProfilePhotos(attiva);
      root.queueMicrotask?.(scheduleEvSync);
      return result;
    };
    const previous = root.cdEvCarBtn;
    carButton.__dmEvSection = true;
    carButton.__dmPrevious = previous;
    root.cdEvCarBtn = carButton;
  }
  return Boolean(root.cdEvCarsRefresh || root.cdEvApplyCar);
}
function scheduleEvSyncSettled() {
  scheduleEvSync();
  for (const delay of [120, 420, 900, 1800]) root.setTimeout?.(scheduleEvSync, delay);
}
function scheduleEvSync() {
  if (state8.frame) return;
  const run = () => {
    state8.frame = 0;
    installLegacyWrappers();
    renderVehicleSelector();
    applyVehicleAsset();
    ensureVehiclePhotoEditor();
    ensureCarListDecor();
  };
  state8.frame = root.requestAnimationFrame?.(run) || root.setTimeout?.(run, 0) || 0;
}
function installStyles4() {
  installStyle("dm-ev-photos-style", `
.dm-ev-photos .dm-ev-photo-grid{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))!important;gap:12px!important}
.dm-ev-photos .dm-ev-photo{display:grid!important;gap:6px!important;margin:0!important;padding:11px 12px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:16px!important;background:var(--card-background-color,#fff)!important}
.dm-ev-photos .dm-ev-photo[data-ev-photo-state="ok"]{border-color:color-mix(in srgb,#16a34a 32%,var(--divider-color,#dbe4ee))!important}
.dm-ev-photos .dm-ev-photo[data-ev-photo-state="broken"]{border-color:color-mix(in srgb,#dc2626 38%,var(--divider-color,#dbe4ee))!important}
.dm-ev-photos .dm-ev-photo-lbl{font-size:13px!important;font-weight:800!important;color:var(--text,#0f172a)!important}
.dm-ev-photos .dm-ev-photo-row{display:flex!important;gap:8px!important;min-width:0!important}
.dm-ev-photos .dm-ev-photo-row>input{flex:1 1 auto!important;min-width:0!important}
.dm-ev-photos .dm-ev-photo-browse{flex:0 0 40px!important;height:40px!important;border:none!important;border-radius:11px!important;background:linear-gradient(135deg,#0ea5e9,#0369a1)!important;color:#fff!important;font-size:16px!important;cursor:pointer!important}
.dm-ev-photos .dm-ev-photo-browse:disabled{opacity:.5!important;cursor:progress!important}
/* La lente e' quella di tutta la configurazione: qui prende la misura del
 * tasto cartella che le sta accanto, o le due si vedevano una piu' alta. */
.dm-ev-photos .dm-ev-photo-pick{flex:0 0 40px!important;width:40px!important;min-width:40px!important;height:40px!important;min-height:40px!important;border-radius:11px!important;font-size:15px!important}
.dm-ev-photos .dm-ev-photo-hint{color:var(--secondary-text-color,#64748b)!important;font-size:11px!important;font-weight:650!important}
.dm-ev-photos .dm-ev-photo-preview{display:block!important;min-height:0!important}
.dm-ev-photos .dm-ev-photo-preview img{display:block!important;width:100%!important;max-height:112px!important;object-fit:contain!important;border-radius:11px!important;background:var(--secondary-background-color,#f6f8fb)!important}
.dm-ev-photos .dm-ev-photo[data-ev-photo-state="broken"] .dm-ev-photo-preview img{display:none!important}
.dm-ev-photos .dm-ev-photo[data-ev-photo-state="broken"] .dm-ev-photo-preview::after{content:"⚠️";display:block;text-align:center;font-size:20px}
/* The single legacy photo field this panel replaces is marked hidden when the
 * panel goes in. The editor's own layout pins .ed-slot to display:grid, which
 * outweighs the browser's meaning of the attribute and left the old field on
 * screen under the two new ones. */
#ed-body#ed-body .ed-slot[hidden]{display:none!important}
  `);
  installStyle("dm-ev-section-style", `
#ed-body#ed-body[data-ev-modulo="chiuso"] .dm-ev-modulo,
#ed-body#ed-body[data-ev-modulo="chiuso"] > .dm-save-footer{display:none!important}
#ed-body .dm-ev-enabled{
  flex:0 0 42px;width:42px;height:24px;position:relative;margin-right:8px;border:0;border-radius:999px;
  cursor:pointer;background:color-mix(in srgb,var(--text-dim,#94a3b8) 32%,transparent);
  transition:background .25s ease}
#ed-body .dm-ev-enabled i{
  position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;
  box-shadow:0 2px 6px rgba(15,23,42,.25);transition:transform .25s cubic-bezier(.16,1,.3,1)}
#ed-body .dm-ev-enabled[data-on="true"]{background:#059669}
#ed-body .dm-ev-enabled[data-on="true"] i{transform:translateX(18px)}
#ev-mod-car-img[data-ev-image-error],#ev-new-car-img[data-ev-image-error],#ev-mod-car-img[data-ev-failed="1"],#ev-new-car-img[data-ev-failed="1"]{display:none!important}
#ev-car-picker.dm-vehicle-profile-host{box-sizing:border-box!important;width:fit-content!important;max-width:calc(100% - 28px)!important;margin:12px auto 10px!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important}#ev-car-picker.dm-vehicle-profile-host>.dm-vehicle-native-select{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;white-space:nowrap!important;border:0!important;opacity:0!important;pointer-events:none!important}
#ev-popup .dm-vehicle-profile-popup{box-sizing:border-box!important;width:100%!important;max-width:100%!important;margin:0 0 12px!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important}
/* La striscia si ferma dentro alla finestra. Sul telefono le linguette
   scorrono di lato invece di andare a capo, e la misura che usa per farlo e'
   quella dello schermo: dentro a una finestra, che e' piu' stretta, quella
   misura la faceva sbordare oltre il bordo della card. */
#ev-popup .dm-vehicle-profile-popup>.dm-vehicle-profile-tabs{max-width:100%!important;flex-wrap:wrap!important;justify-content:center!important;overflow-x:visible!important;padding:0!important}
#ev-popup .dm-vehicle-profile-popup .dm-vehicle-profile-card{max-width:100%!important}
.dm-vehicle-profile-tabs{display:flex!important;align-items:stretch!important;justify-content:center!important;flex-wrap:wrap!important;gap:8px!important;width:auto!important;max-width:100%!important}.dm-vehicle-profile-card{display:grid!important;grid-template-columns:58px minmax(0,max-content) 20px!important;align-items:start!important;gap:8px!important;box-sizing:border-box!important;width:max-content!important;max-width:min(100%,340px)!important;min-height:54px!important;margin:0!important;padding:8px 9px!important;border:1px solid var(--divider-color,var(--card-border,#dbe4ee))!important;border-radius:15px!important;background:var(--ha-card-background,var(--card-bg,#fff))!important;color:var(--text,#0f172a)!important;box-shadow:0 6px 16px rgba(15,23,42,.07)!important;text-align:left!important;cursor:pointer!important;transition:border-color .12s ease,box-shadow .12s ease!important}.dm-vehicle-profile-card.active{border-color:var(--accent,#0ea5e9)!important;background:color-mix(in srgb,var(--accent,#0ea5e9) 10%,var(--ha-card-background,#fff))!important;box-shadow:0 0 0 2px color-mix(in srgb,var(--accent,#0ea5e9) 18%,transparent),0 8px 20px rgba(14,165,233,.13)!important}
.dm-vehicle-profile-icon{display:grid!important;place-items:start center!important;align-self:start!important;width:58px!important;height:34px!important;min-width:58px!important;overflow:hidden!important;border-radius:10px!important;background:color-mix(in srgb,var(--accent,#0ea5e9) 10%,transparent)!important}.dm-vehicle-profile-icon .dm-car-brand{display:grid!important;place-items:center!important;width:54px!important;max-width:54px!important;height:28px!important;margin:2px auto 0!important}.dm-vehicle-profile-icon .dm-car-brand img{display:block!important;width:100%!important;height:100%!important;object-fit:contain!important}.dm-vehicle-profile-icon ha-icon{margin:3px auto 0!important}.dm-vehicle-profile-copy{display:grid!important;gap:2px!important;min-width:0!important;padding-top:1px!important}.dm-vehicle-profile-copy strong,.dm-vehicle-profile-copy small{overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}.dm-vehicle-profile-copy strong{max-width:210px!important;font-size:13px!important;font-weight:900!important;line-height:1.1!important}.dm-vehicle-profile-copy small{font-size:9px!important;font-weight:750!important;line-height:1.1!important;color:var(--secondary-text-color,var(--text-dim,#64748b))!important}.dm-vehicle-profile-check{display:grid!important;place-items:center!important;width:20px!important;height:20px!important;border-radius:50%!important;background:var(--accent,#0ea5e9)!important;color:#fff!important;font-size:11px!important;font-weight:900!important;opacity:0!important}.dm-vehicle-profile-card.active .dm-vehicle-profile-check{opacity:1!important}

@media(max-width:620px){#ev-car-picker.dm-vehicle-profile-host{width:auto!important;max-width:calc(100% - 20px)!important;margin:8px auto!important}.dm-vehicle-profile-tabs{justify-content:flex-start!important;flex-wrap:nowrap!important;gap:7px!important;max-width:calc(100vw - 20px)!important;overflow-x:auto!important;padding:2px 2px 5px!important;scrollbar-width:none!important}.dm-vehicle-profile-tabs::-webkit-scrollbar{display:none!important}.dm-vehicle-profile-card{flex:0 0 auto!important;max-width:76vw!important;min-height:50px!important;padding:7px 8px!important;grid-template-columns:52px minmax(0,max-content) 18px!important;gap:7px!important}.dm-vehicle-profile-icon{width:52px!important;min-width:52px!important;height:32px!important}.dm-vehicle-profile-icon .dm-car-brand{width:48px!important;max-width:48px!important;height:25px!important}.dm-vehicle-profile-copy strong{max-width:44vw!important;font-size:12px!important}.dm-vehicle-profile-copy small{font-size:8.5px!important}.dm-vehicle-profile-check{width:18px!important;height:18px!important;font-size:10px!important}}
  `);
}
function bindEditorEntryPoints() {
  onEditorRedraw("__dmEvSection_editorSwitch", scheduleEvSyncSettled);
  onEditorRedraw("__dmEvSection_modulo", () => {
    if (clean(doc?.querySelector?.(".ed-tab.active")?.dataset?.tab) !== "sez2")
      state8.evModuloAperto = false;
  });
  wrapFunction("apriConfigEntita", "__dmEvSection_modulo_apri", () => {
    state8.evModuloAperto = false;
  });
  wrapFunction("apriConfigEntita", "__dmEvSection_apriConfigEntita", () => {
    setEditingKey(null);
    state8.evRenameArmed = false;
    scheduleEvSyncSettled();
  });
}
function installEvSection() {
  if (!doc) return;
  root.dmRenderVehicleSelector = renderVehicleSelector;
  installStyles4();
  installLegacyWrappers();
  bindEditorEntryPoints();
  root.queueMicrotask?.(installLegacyWrappers);
  root.setTimeout?.(installLegacyWrappers, 0);
  seedActiveProfilePhotos();
  seedActiveProfileOverrides();
  scheduleEvSync();
  if (!state8.installed) {
    state8.installed = true;
    doc.addEventListener(EVENTO_IMMAGINE, onImmagineDellAuto);
    doc.addEventListener("click", (event) => {
      if (event.target?.closest?.('[data-tab="ev"],[data-page="ev"],.ed-tab[data-tab="sez2"],.ed-acc-head')) root.setTimeout?.(scheduleEvSync, 0);
    }, true);
    for (const eventName of ["dashboardmodern:legacy-ready", "dashboardmodern:runtime-ready", "pageshow"]) root.addEventListener?.(eventName, () => {
      installLegacyWrappers();
      seedActiveProfilePhotos();
      seedActiveProfileOverrides();
      scheduleEvSyncSettled();
      bindEditorEntryPoints();
    });
    root.addEventListener?.("dashboardmodern:persistence-restored", () => {
      seedActiveProfilePhotos();
      seedActiveProfileOverrides();
      scheduleEvSync();
    });
    root.addEventListener?.("dashboardmodern:state-changed", (event) => {
      if (stateChangeAffectsEv(event)) scheduleEvSync();
    });
  }
}
if (doc?.readyState === "loading") doc.addEventListener("DOMContentLoaded", installEvSection, { once: true });
else senzaCadere(installEvSection);

// src/sections/editor-slots-section.js
var KEY8 = "__DASHBOARDMODERN_EDITOR_SLOTS__";
var STYLE_ID2 = "dm-editor-slots-style";
var state9 = root[KEY8] ||= { installed: false, frame: 0, pending: 0, retries: 0 };
function nomeDaHomeAssistant(entity, states2 = root._RAW_STATES || root.STATES || {}) {
  const id = clean(entity);
  if (!id) return "";
  const name = clean(states2?.[id]?.attributes?.friendly_name);
  return name && name !== id ? name : "";
}
function slotCounts(scope) {
  const inputs = [...scope?.querySelectorAll?.(".ed-slot-in[data-ref]") || []];
  const mapped = inputs.filter((input) => clean(input.value)).length;
  return { total: inputs.length, mapped };
}
function isSlotRow(slot) {
  if (slot.closest("[data-load-form]")) return false;
  return Boolean(slot.querySelector(":scope .ed-slot-in[data-ref]"));
}
function chipMarkup() {
  return `<span class="dm-slot-chip-copy"><b data-chip-name></b><small data-chip-id></small></span><span class="dm-slot-chip-go" aria-hidden="true">›</span>`;
}
function decorate(slot) {
  if (!isSlotRow(slot)) return false;
  const input = slot.querySelector(".ed-slot-in[data-ref]");
  slot.classList.add("dm-slot");
  relabelSlot(slot, input);
  let chip = slot.querySelector(":scope > .dm-slot-chip");
  if (!chip) {
    chip = doc.createElement("button");
    chip.type = "button";
    chip.className = "dm-slot-chip";
    chip.innerHTML = chipMarkup();
    slot.append(chip);
    chip.addEventListener("click", (event) => {
      event.preventDefault();
      try {
        root.wzPickEntity?.(input);
      } catch (_error) {
      }
    });
    input.addEventListener("change", () => paint3(slot));
  }
  ensureSlotClear(slot, input);
  paint3(slot);
  return true;
}
function ensureSlotClear(slot, input) {
  if (slot.querySelector(":scope > .dm-slot-clear")) return;
  const clear = doc.createElement("button");
  clear.type = "button";
  clear.className = "dm-slot-clear";
  clear.innerHTML = `<span aria-hidden="true">🗑</span><span class="dm-slot-clear-tx">${esc(t("Elimina", "Remove"))}</span>`;
  clear.setAttribute(
    "aria-label",
    t("Togli l'entità da questo campo", "Remove the entity from this field")
  );
  clear.hidden = !clean(input.value);
  clear.addEventListener("click", (event) => {
    event.preventDefault();
    if (!clean(input.value)) return;
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    paint3(slot);
  });
  slot.append(clear);
}
function paint3(slot) {
  const input = slot.querySelector(".ed-slot-in[data-ref]");
  const chip = slot.querySelector(":scope > .dm-slot-chip");
  if (!input || !chip) return;
  const value = clean(input.value);
  const label = nomeDaHomeAssistant(value);
  slot.dataset.dmSlot = value ? "mapped" : "empty";
  const clear = slot.querySelector(":scope > .dm-slot-clear");
  if (clear) clear.hidden = !value;
  const name = chip.querySelector("[data-chip-name]");
  const id = chip.querySelector("[data-chip-id]");
  const nameText = value ? label || value : t("Scegli entità", "Choose entity");
  const idText = value && label ? value : "";
  if (name.textContent !== nameText) name.textContent = nameText;
  if (id.textContent !== idText) id.textContent = idText;
  chip.setAttribute(
    "aria-label",
    `${clean(slot.querySelector(".ed-slot-lbl input")?.value) || clean(slot.querySelector(".ed-slot-lbl")?.textContent)}: ${nameText}`
  );
}
function decorateBody(body) {
  let count = 0;
  for (const slot of body.querySelectorAll(".ed-slot")) if (decorate(slot)) count += 1;
  if (!count) return false;
  body.classList.add("dm-slots");
  if (!body.querySelector(":scope > .dm-slots-manual")) {
    const toggle = doc.createElement("button");
    toggle.type = "button";
    toggle.className = "dm-slots-manual";
    toggle.textContent = t("Modifica manuale", "Edit by hand");
    toggle.setAttribute("aria-pressed", "false");
    toggle.addEventListener("click", () => {
      const on = body.classList.toggle("dm-slots-raw");
      toggle.setAttribute("aria-pressed", String(on));
    });
    body.prepend(toggle);
  }
  const counts = slotCounts(body);
  const badge = body.closest("details")?.querySelector(".ed-acc-n");
  if (badge && counts.total) {
    const text = t(
      `${counts.mapped} su ${counts.total} mappate`,
      `${counts.mapped} of ${counts.total} mapped`
    );
    if (badge.textContent !== text) badge.textContent = text;
  }
  return true;
}
function decoraCaselleDiUnaCarta(contenitore) {
  return decorateBody(contenitore) ? 1 : 0;
}
function dropRetiredSlots(scope = doc?.getElementById("ed-body")) {
  if (!scope?.querySelectorAll) return 0;
  let dropped = 0;
  for (const input of scope.querySelectorAll(".ed-slot-in[data-ref]")) {
    if (!isRetiredEditorSlot(input.dataset.ref)) continue;
    const row = input.closest(".ed-slot");
    if (!row) continue;
    row.remove();
    dropped += 1;
  }
  return dropped;
}
var CHIP_MARKER = "dmEntityChip";
var NEVER_A_HOST = "#ed-body,.ed-body,.ed-list,.ed-form,.ed-shell,#editor-modal,#setup-wizard,.dm-section-dialog,form,body";
function lensOf(input) {
  return input.nextElementSibling?.matches?.(LENTE_SELECTOR) ? input.nextElementSibling : null;
}
var FIELD_CAPTIONS = Object.freeze({
  "ed-avv-ent": ["Entità dell'avviso", "Alert entity"],
  "wz-av-ent": ["Entità dell'avviso", "Alert entity"],
  "ed-cam-ent": ["Entità telecamera", "Camera entity"],
  "wz-cam-ent": ["Entità telecamera", "Camera entity"],
  "ed-cl-ent": ["Entità clima", "Climate entity"],
  "wz-cl-ent": ["Entità clima", "Climate entity"],
  "ed-cl-valvola": ["Valvola TRV (posizione %)", "TRV valve (position %)"],
  /* Le caselle in piu' della scheda Finestre: la stessa carta di «Entita'
   * tapparella», col nome scritto da qui. */
  "ed-tp-down": ["Relè di discesa", "Down relay"],
  "ed-tp-tenda": ["Tenda", "Curtain"],
  "ed-tp-down-tenda": ["Tenda · relè di discesa", "Curtain · down relay"],
  "ed-tp-tendasole": ["Tenda da sole", "Awning"],
  "ed-tp-down-tendasole": ["Tenda da sole · relè di discesa", "Awning · down relay"],
  "ed-tp-contact": ["Sensore apertura infisso", "Window contact sensor"],
  "ed-tp-inferriata": ["Sensore apertura inferriata", "Grate contact sensor"],
  "ed-st2-temp": ["Sensore temperatura", "Temperature sensor"],
  "ed-tp-ent": ["Entità tapparella", "Cover entity"],
  "ed-pl-temp": ["Temperatura piscina", "Pool temperature"],
  "ed-pl-ph": ["pH", "pH"],
  "ed-pl-cl": ["Cloro", "Chlorine"],
  "ed-pl-pump": ["Pompa filtrazione", "Filtration pump"],
  "ed-pl-heat": ["Riscaldamento piscina", "Pool heating"],
  "ed-pl-light": ["Luce piscina", "Pool light"],
  "ed-irr-ent": ["Valvola della zona", "Zone valve"],
  "ed-irr-rain": ["Sensore probabilità pioggia", "Rain probability sensor"],
  "ed-irr-weather": ["Meteo", "Weather"],
  "luce-add-ent": ["Entità luce", "Light entity"],
  "ed-st-temp": ["Sensore temperatura", "Temperature sensor"],
  "ed-st-hum": ["Sensore umidità", "Humidity sensor"],
  "wz-qa-ent": ["Entità da comandare", "Entity to control"],
  "ed-qa-ent": ["Entità da comandare", "Entity to control"],
  "wz-dev-sw": ["Interruttore del dispositivo", "Device switch"],
  "wz-dev-pw": ["Potenza istantanea (W)", "Instant power (W)"],
  "wz-dev-sv": ["Stato o programma", "State or programme"],
  "wz-rep-ent": ["Contatore energia (kWh)", "Energy meter (kWh)"],
  "ed-rep2-ent": ["Contatore energia (kWh)", "Energy meter (kWh)"],
  "ed-lu-ent": ["Entità luce", "Light entity"]
});
var PLACEHOLDERS = Object.freeze({
  "wz-qa-ent": [
    "Entità da comandare, es. switch.luce_salone",
    "Entity to control, e.g. switch.luce_salone"
  ],
  "ed-qa-ent": [
    "Interruttore, luce o scena da comandare — i popup non ne hanno bisogno",
    "Switch, light or scene to control — popups do not need one"
  ],
  "wz-dev-sw": [
    "Facoltativo: interruttore, es. switch.lavatrice",
    "Optional: switch, e.g. switch.lavatrice"
  ],
  "wz-dev-pw": [
    "Facoltativo: potenza in W, es. sensor.lavatrice_potenza",
    "Optional: power in W, e.g. sensor.lavatrice_potenza"
  ],
  "wz-dev-sv": [
    "Facoltativo: stato o programma, es. sensor.lavatrice_stato",
    "Optional: state or programme, e.g. sensor.lavatrice_stato"
  ],
  "wz-rep-ent": [
    "Contatore in kWh, es. sensor.lavatrice_energia",
    "kWh meter, e.g. sensor.lavatrice_energia"
  ],
  "ed-rep2-ent": [
    "Contatore in kWh, es. sensor.lavatrice_energia",
    "kWh meter, e.g. sensor.lavatrice_energia"
  ],
  "ed-lu-ent": ["Entità luce, es. light.salone", "Light entity, e.g. light.salone"]
});
var GENERIC_PLACEHOLDER = Object.freeze([
  "Scegli con 🔍, oppure scrivi l'entità: dominio.nome",
  "Pick with 🔍, or type the entity: domain.name"
]);
var PLACEHOLDER_SELECTOR = [
  'input[placeholder*="dm.core_"]',
  ...Object.keys(PLACEHOLDERS).map((id) => `#${id}[placeholder]`)
].join(",");
function rewritePlaceholder(input) {
  const known = PLACEHOLDERS[input.id];
  const current = input.getAttribute("placeholder") || "";
  if (!known && !current.includes("dm.core_")) return false;
  const text = known ? t(known[0], known[1]) : t(GENERIC_PLACEHOLDER[0], GENERIC_PLACEHOLDER[1]);
  if (current === text) return false;
  input.setAttribute("placeholder", text);
  return true;
}
function clarifyEntityPlaceholders(scope = doc) {
  if (!scope?.querySelectorAll) return 0;
  let count = 0;
  for (const input of scope.querySelectorAll(PLACEHOLDER_SELECTOR)) {
    if (rewritePlaceholder(input)) count += 1;
  }
  return count;
}
var SLOT_LABELS = Object.freeze({
  "dm.boiler_sonda_temperatura_1": ["Pannello solare", "Solar panel", "Sonda temperatura 1 (°C)"],
  "dm.boiler_stato_pompa_solare": ["Pompa solare (stato)", "Solar pump (state)", "Stato pompa solare"],
  "dm.boiler_delta_temperatura": ["ΔT Solare", "Solar ΔT", "Delta temperatura (°C)"],
  "dm.boiler_pressione_acqua": ["Pressione", "Pressure", "Pressione acqua (bar)"],
  "dm.boiler_sonda_temperatura_3": ["Accumulo alto", "Tank top", "Sonda temperatura 3 (°C)"],
  "dm.boiler_sonda_temperatura_2": ["Accumulo basso", "Tank bottom", "Sonda temperatura 2 (°C)"],
  "dm.boiler_potenza_resistenza_boiler": [
    "Potenza Boiler",
    "Boiler power",
    "Potenza resistenza boiler (W)"
  ],
  "dm.boiler_pompa_solare": ["Pompa solare", "Solar pump", "Pompa solare (manuale)"],
  "dm.boiler_centralina_solare_termico": ["Centralina", "Controller", "Centralina solare termico"],
  "dm.boiler_interruttore_solare_termico": [
    "Ctrl Solare",
    "Solar control",
    "Interruttore solare termico"
  ],
  "dm.boiler_chiave_solare": ["Chiave solare", "Solar valve", "Valvola solare (chiave)"],
  "dm.boiler_interruttore_boiler": ["Boiler", "Boiler", "Interruttore boiler"],
  "dm.boiler_valvola_di_sicurezza": [
    "V. sicurezza",
    "Safety valve",
    "Valvola di sicurezza (cover)"
  ]
});
function relabelSlot(slot, input) {
  const known = SLOT_LABELS[clean(input?.dataset?.ref)];
  if (!known) return;
  const label = slot.querySelector(".ed-slot-lbl");
  if (!label) return;
  const text = t(known[0], known[1]);
  const field = label.querySelector("input,textarea");
  if (field) {
    if (clean(field.value) !== clean(known[2])) return;
    if (field.value !== text) field.value = text;
    return;
  }
  if (label.querySelector("select")) return;
  if (clean(label.textContent) !== text) label.textContent = text;
}
function fieldAlreadyLabelled(input) {
  if (!input) return true;
  if (input.closest(".ed-slot,[data-entity-field]")?.querySelector(".ed-slot-lbl,.dm-entity-label")) {
    return true;
  }
  if (input.id && doc?.querySelector?.(`label[for="${CSS.escape(input.id)}"]`)) return true;
  const wrapper = input.closest("label");
  return Boolean(wrapper && clean(wrapper.querySelector("span")?.textContent));
}
var RIFERIMENTO_NUDO = /^[a-z][a-z0-9_]*\.[a-z0-9_]+$/i;
function captionFor(input) {
  const known = FIELD_CAPTIONS[input.id];
  if (known) return t(known[0], known[1]);
  const placeholder = clean(input.getAttribute("placeholder"));
  if (!placeholder) return "";
  if (/^es\.\s/i.test(placeholder)) return "";
  if (RIFERIMENTO_NUDO.test(placeholder)) return "";
  return placeholder;
}
function markCaption(host, has) {
  const value = has ? "true" : "false";
  if (host.dataset.dmChipCaption !== value) host.dataset.dmChipCaption = value;
}
function markCardOwner(host) {
  const slot = host.closest(".ed-slot");
  if (!slot || slot.hasAttribute("data-load-group") || slot.closest("[data-load-form]")) return;
  if (!slot.querySelector(":scope > .ed-slot-lbl")) return;
  const value = host.dataset.dmSlot === "mapped" ? "mapped" : "empty";
  if (slot.dataset.dmEntityCard !== value) slot.dataset.dmEntityCard = value;
}
function ensureFieldCaption(host, input) {
  const existing = host.querySelector(":scope > .dm-chip-caption");
  if (fieldAlreadyLabelled(input)) {
    existing?.remove();
    markCaption(host, false);
    return;
  }
  const text = captionFor(input);
  if (!text) {
    markCaption(host, Boolean(existing));
    return;
  }
  markCaption(host, true);
  const caption = existing || doc.createElement("span");
  if (!existing) {
    caption.className = "dm-chip-caption";
    host.prepend(caption);
  }
  if (caption.textContent !== text) caption.textContent = text;
  pin(caption, CAPTION_LAYOUT);
}
var CARD_LAYOUT = Object.freeze([
  ["display", "flex"],
  ["flex-wrap", "wrap"],
  ["align-items", "center"],
  ["gap", "6px 8px"],
  ["grid-template-columns", "none"],
  ["box-sizing", "border-box"],
  ["width", "100%"],
  ["max-width", "100%"],
  ["min-width", "0"]
]);
var CHIP_LAYOUT = Object.freeze([
  ["order", "3"],
  ["flex", "1 1 100%"],
  ["grid-column", "1/-1"],
  ["width", "100%"],
  ["max-width", "100%"],
  ["min-width", "0"],
  ["height", "auto"],
  ["min-height", "44px"]
]);
var MANUAL_LAYOUT = Object.freeze([
  ["order", "2"],
  ["flex", "0 0 auto"],
  ["grid-column", "auto"],
  ["width", "auto"],
  ["min-width", "36px"],
  ["max-width", "none"],
  ["height", "36px"]
]);
var CAPTION_LAYOUT = Object.freeze([
  ["order", "1"],
  ["flex", "1 1 auto"],
  ["grid-column", "auto"],
  ["width", "auto"],
  ["min-width", "0"]
]);
function pin(node, declarations) {
  if (!node?.style) return;
  for (const [name, value] of declarations) {
    if (node.style.getPropertyValue(name) === value && node.style.getPropertyPriority(name) === "important") {
      continue;
    }
    node.style.setProperty(name, value, "important");
  }
}
function chipHost(input, lens) {
  const wrapper = input.parentElement;
  if (!wrapper || wrapper.matches(NEVER_A_HOST) || !wrapper.contains(lens)) return null;
  return wrapper;
}
function paintFieldChip(host) {
  const input = host.querySelector("input[data-entity-input]");
  const chip = host.querySelector(".dm-entity-picker.dm-slot-chip");
  if (!input || !chip) return;
  const value = clean(input.value);
  const label = nomeDaHomeAssistant(value);
  const mapped = value ? "mapped" : "empty";
  if (host.dataset.dmSlot !== mapped) host.dataset.dmSlot = mapped;
  const clearButton = host.querySelector(":scope > .dm-chip-clear");
  if (clearButton) clearButton.hidden = !value;
  const name = chip.querySelector("[data-chip-name]");
  const id = chip.querySelector("[data-chip-id]");
  if (!name || !id) return;
  const nameText = value ? label || value : t("Scegli entità", "Choose entity");
  const idText = value && label ? value : "";
  if (name.textContent !== nameText) name.textContent = nameText;
  if (id.textContent !== idText) id.textContent = idText;
  markCardOwner(host);
  const fieldName = clean(
    input.closest(".ed-slot,[data-entity-field]")?.querySelector(".ed-slot-lbl")?.textContent
  ) || clean(input.getAttribute("aria-label")) || t("Entità", "Entity");
  const etichetta = `${fieldName}: ${nameText}`;
  if (chip.getAttribute("aria-label") !== etichetta) chip.setAttribute("aria-label", etichetta);
}
function decorateField(input) {
  if (input.closest(".dm-slot") || input.matches(".ed-slot-in[data-ref]")) return false;
  const lens = lensOf(input);
  if (!lens) return false;
  const host = chipHost(input, lens);
  if (!host) return false;
  if (host.dataset[CHIP_MARKER] === "true") {
    ensureFieldCaption(host, input);
    paintFieldChip(host);
    return false;
  }
  host.dataset[CHIP_MARKER] = "true";
  input.classList.add("dm-chip-raw");
  lens.classList.add("dm-slot-chip");
  lens.setAttribute("data-dm-no-i18n", "");
  lens.innerHTML = chipMarkup();
  const manual = doc.createElement("button");
  manual.type = "button";
  manual.className = "dm-chip-manual";
  manual.innerHTML = `<span aria-hidden="true">✏️</span><span class="dm-chip-manual-tx">${esc(t("Modifica", "Edit"))}</span>`;
  manual.setAttribute("aria-label", t("Modifica manuale", "Edit by hand"));
  manual.setAttribute("aria-pressed", "false");
  const clearField = doc.createElement("button");
  clearField.type = "button";
  clearField.className = "dm-chip-clear";
  clearField.innerHTML = `<span aria-hidden="true">🗑</span><span class="dm-chip-manual-tx">${esc(t("Elimina", "Remove"))}</span>`;
  clearField.setAttribute(
    "aria-label",
    t("Togli l'entità da questo campo", "Remove the entity from this field")
  );
  clearField.addEventListener("click", (event) => {
    event.preventDefault();
    if (!clean(input.value)) return;
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    paintFieldChip(host);
  });
  manual.addEventListener("click", (event) => {
    event.preventDefault();
    const on = host.dataset.dmEntityRaw !== "true";
    host.dataset.dmEntityRaw = on ? "true" : "false";
    manual.setAttribute("aria-pressed", String(on));
    if (on) input.focus();
  });
  lens.insertAdjacentElement("afterend", manual);
  manual.insertAdjacentElement("afterend", clearField);
  input.addEventListener("change", () => {
    if (typeof root.requestAnimationFrame !== "function") {
      paintFieldChip(host);
      return;
    }
    root.requestAnimationFrame(() => paintFieldChip(host));
  });
  if (!input.closest(".dm-report-row")) {
    pin(host, CARD_LAYOUT);
    pin(lens, CHIP_LAYOUT);
  }
  pin(manual, MANUAL_LAYOUT);
  pin(clearField, MANUAL_LAYOUT);
  ensureFieldCaption(host, input);
  paintFieldChip(host);
  return true;
}
function decorateEntityFields(scope = doc?.getElementById("ed-body")) {
  if (!scope?.querySelectorAll) return 0;
  let pending = 0;
  for (const input of scope.querySelectorAll('input[data-entity-input="true"]')) {
    if (input.closest(".dm-slot") || input.matches(".ed-slot-in[data-ref]") || input.dataset.dmEntityOptional === "true" || input.closest('[data-dm-entity-chip="true"]')) {
      continue;
    }
    if (!decorateField(input)) pending += 1;
  }
  return pending;
}
function rispettaTipoAzione(scope) {
  const tipo = clean(scope?.querySelector?.("#ed-qa-type")?.value);
  if (!tipo) return;
  const riga2 = scope.querySelector("#ed-qa-ent-row") || scope.querySelector("#ed-qa-ent")?.parentElement || null;
  if (!riga2) return;
  const serve = ["toggle", "script", "scene"].includes(tipo);
  riga2.style.setProperty("display", serve ? "flex" : "none", "important");
}
function decorateEditorSlots(scope = doc?.getElementById("ed-body")) {
  if (!scope) return 0;
  clarifyEntityPlaceholders();
  dropRetiredSlots(scope);
  let count = 0;
  for (const body of scope.querySelectorAll(".ed-acc-body")) if (decorateBody(body)) count += 1;
  state9.pending = decorateEntityFields(scope);
  rispettaTipoAzione(scope);
  return count;
}
var MAX_RETRIES = 6;
function schedule3() {
  if (state9.frame) return;
  const run = () => {
    state9.frame = 0;
    let pending = 0;
    for (const scope of [
      doc?.getElementById("ed-body"),
      doc?.getElementById("editor-modal"),
      doc?.getElementById("setup-wizard"),
      ...doc?.querySelectorAll?.(".dm-section-modal") || []
    ].filter(Boolean)) {
      decorateEditorSlots(scope);
      pending += state9.pending;
    }
    if (pending && (state9.retries || 0) < MAX_RETRIES) {
      state9.retries = (state9.retries || 0) + 1;
      schedule3();
      return;
    }
    state9.retries = 0;
  };
  state9.frame = root.requestAnimationFrame?.(run) || root.setTimeout?.(run, 0);
}
function installStyles5() {
  installStyle(
    STYLE_ID2,
    `
.dm-slots{display:grid!important;gap:8px!important}
.dm-slots-manual{
  justify-self:end!important;margin:0 0 2px!important;padding:6px 12px!important;border:1px solid var(--divider-color,#dbe4ee)!important;
  border-radius:999px!important;background:transparent!important;color:var(--secondary-text-color,#64748b)!important;
  font-size:11.5px!important;font-weight:750!important;cursor:pointer!important
}
.dm-slots-manual[aria-pressed="true"]{
  border-color:var(--primary-color,#0ea5e9)!important;color:var(--primary-color,#0ea5e9)!important;
  background:color-mix(in srgb,var(--primary-color,#0ea5e9) 8%,transparent)!important
}
.dm-slots .dm-slot{
  display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;gap:6px!important;
  margin:0!important;padding:11px 13px!important;border:1px solid var(--divider-color,#dbe4ee)!important;
  border-radius:16px!important;background:var(--card-background-color,#fff)!important
}
.dm-slots .dm-slot[data-dm-slot="mapped"]{border-color:color-mix(in srgb,#16a34a 30%,var(--divider-color,#dbe4ee))!important}
.dm-slots .dm-slot>*{grid-column:1/-1!important}
.dm-slots .dm-slot>.dm-slot-chip{grid-column:1!important}
.dm-slots .dm-slot>.dm-slot-clear{grid-column:2!important}
.dm-slots .dm-slot>.ed-slot-lbl{margin:0!important;display:flex!important;align-items:center!important;gap:8px!important}
/* Lo stesso comando della riga in piedi da sola, con lo stesso aspetto. */
.dm-slots .dm-slot>.dm-slot-clear{
  display:inline-flex!important;align-items:center!important;gap:5px!important;
  align-self:stretch!important;padding:0 10px!important;
  border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:999px!important;
  background:transparent!important;color:var(--secondary-text-color,#64748b)!important;
  font-size:11.5px!important;font-weight:800!important;line-height:1!important;
  white-space:nowrap!important;cursor:pointer!important
}
.dm-slots .dm-slot>.dm-slot-clear[hidden]{display:none!important}
.dm-slots .dm-slot>.dm-slot-clear:hover{
  border-color:var(--error-color,#dc2626)!important;color:var(--error-color,#dc2626)!important
}
.dm-slots.dm-slots-raw .dm-slot>.dm-slot-clear{display:none!important}
.dm-slots .dm-slot>.ed-slot-lbl::before{
  content:"";width:7px;height:7px;border-radius:50%;flex:0 0 7px;
  background:var(--divider-color,#cbd5e1)
}
.dm-slots .dm-slot[data-dm-slot="mapped"]>.ed-slot-lbl::before{background:#16a34a}
.dm-slots .dm-slot .wz-lbl-edit{
  border:0!important;background:transparent!important;padding:0!important;width:100%!important;
  font-size:13px!important;font-weight:800!important;color:var(--text,#0f172a)!important
}
.dm-slots .dm-slot .wz-lbl-edit:focus{
  outline:2px solid color-mix(in srgb,var(--primary-color,#0ea5e9) 45%,transparent)!important;
  outline-offset:3px!important;border-radius:6px!important
}
/* the raw field and its lens stay in the DOM: hidden until "Modifica manuale" */
.dm-slots:not(.dm-slots-raw) .dm-slot>div:has(>.ed-slot-in){display:none!important}
.dm-slots.dm-slots-raw .dm-slot>.dm-slot-chip{display:none!important}
.dm-slot-chip{
  display:flex!important;align-items:center!important;gap:10px!important;width:100%!important;
  padding:9px 11px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:12px!important;
  background:var(--secondary-background-color,#f6f8fb)!important;color:var(--text,#0f172a)!important;
  font:inherit!important;text-align:left!important;cursor:pointer!important;min-width:0!important
}
.dm-slot-chip:hover{border-color:var(--primary-color,#0ea5e9)!important}
.dm-slot-chip:focus-visible{outline:2px solid var(--primary-color,#0ea5e9)!important;outline-offset:2px!important}
.dm-slot-chip-copy{display:grid!important;gap:2px!important;min-width:0!important;flex:1 1 auto!important}
.dm-slot-chip-copy b{font-size:13px!important;font-weight:750!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
.dm-slot-chip-copy small{
  font-size:10.5px!important;font-family:ui-monospace,Menlo,monospace!important;
  color:var(--secondary-text-color,#64748b)!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important
}
.dm-slot[data-dm-slot="empty"] .dm-slot-chip-copy b{color:var(--secondary-text-color,#64748b)!important;font-weight:650!important}
.dm-slot-chip-go{flex:0 0 auto!important;font-size:18px!important;color:var(--secondary-text-color,#94a3b8)!important;line-height:1!important}

/* The same card the Sezioni tab gives a slot, on every other entity field.
 *
 * Home draws a slot as a card: a dot that is green once the slot is mapped, the
 * name of the field in bold, a pencil in the corner for whoever wants to type
 * an id, and the picker underneath. Every other tab drew the same three things
 * as a grey caption over a chip with a boxed pencil beside it — the same
 * information, in a different shape, so the configuration read as two products.
 * These rules give the fields outside the accordions that card. */
[data-dm-entity-chip="true"]{
  display:flex!important;flex-wrap:wrap!important;align-items:center!important;
  gap:6px 8px!important;box-sizing:border-box!important;min-width:0!important;
  margin:0 0 8px!important;padding:11px 13px!important;
  border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:16px!important;
  background:var(--card-background-color,#fff)!important
}
[data-dm-entity-chip="true"][data-dm-slot="mapped"]{
  border-color:color-mix(in srgb,#16a34a 30%,var(--divider-color,#dbe4ee))!important
}
[data-dm-entity-chip="true"]>.dm-chip-caption{
  order:1!important;flex:1 1 auto!important;min-width:0!important;
  display:flex!important;align-items:center!important;gap:8px!important;margin:0!important;
  font-size:13px!important;font-weight:800!important;line-height:1.25!important;
  color:var(--text,#0f172a)!important
}
[data-dm-entity-chip="true"]>.dm-chip-caption::before{
  content:"";width:7px;height:7px;border-radius:50%;flex:0 0 7px;
  background:var(--divider-color,#cbd5e1)
}
[data-dm-entity-chip="true"][data-dm-slot="mapped"]>.dm-chip-caption::before{background:#16a34a}
/* The caption this module writes follows the label the forms write: dimmer ink
   in the dark editor, the same as the label itself. */
#editor-modal[data-dm-editor-theme="dark"] .dm-chip-caption{
  color:var(--text-dim,#92a4c2)!important
}
/* I due comandi del campo, scritti. La matita da sola non diceva a cosa
   serviva, e non c'era modo di capire come si toglie un'entita' sbagliata. */
[data-dm-entity-chip="true"] .dm-chip-manual,
[data-dm-entity-chip="true"] .dm-chip-clear{
  display:inline-flex!important;align-items:center!important;gap:5px!important;
  padding:0 10px!important;border-radius:999px!important;
  font-size:11.5px!important;font-weight:800!important;line-height:1!important;
  white-space:nowrap!important;cursor:pointer!important
}
[data-dm-entity-chip="true"] .dm-chip-clear{
  order:2!important;flex:0 0 auto!important;height:36px!important;
  border:1px solid var(--divider-color,#dbe4ee)!important;background:transparent!important;
  color:var(--secondary-text-color,#64748b)!important
}
[data-dm-entity-chip="true"] .dm-chip-clear[hidden]{display:none!important}
[data-dm-entity-chip="true"] .dm-chip-clear:hover{
  border-color:var(--error-color,#dc2626)!important;color:var(--error-color,#dc2626)!important
}
/* Il testo resta anche stretto: e' sul telefono che la matita da sola non si
   capiva, quindi nasconderlo li' sarebbe stato togliere proprio la risposta. */
@media(max-width:520px){
  [data-dm-entity-chip="true"] .dm-chip-manual,
  [data-dm-entity-chip="true"] .dm-chip-clear{padding:0 8px!important;font-size:11px!important}
}
[data-dm-entity-chip="true"] .dm-chip-manual{
  order:2!important;flex:0 0 36px!important;width:36px!important;min-width:36px!important;
  height:36px!important;padding:0!important;border:0!important;border-radius:10px!important;
  background:transparent!important;color:var(--secondary-text-color,#64748b)!important;
  font-size:15px!important;line-height:1!important;cursor:pointer!important
}
[data-dm-entity-chip="true"] .dm-chip-manual[aria-pressed="true"]{
  color:var(--primary-color,#0ea5e9)!important;
  background:color-mix(in srgb,var(--primary-color,#0ea5e9) 10%,transparent)!important
}
[data-dm-entity-chip="true"]>.dm-entity-picker.dm-slot-chip{
  order:3!important;flex:1 1 100%!important;
  display:flex!important;align-items:center!important;gap:10px!important;
  width:100%!important;min-width:0!important;height:auto!important;min-height:44px!important;
  padding:9px 11px!important;border:1px solid var(--divider-color,#dbe4ee)!important;
  border-radius:12px!important;background:var(--secondary-background-color,#f6f8fb)!important;
  color:var(--text,#0f172a)!important;box-shadow:none!important;font:inherit!important;
  font-size:inherit!important;text-align:left!important
}
[data-dm-entity-chip="true"]>.dm-entity-picker.dm-slot-chip:hover{
  transform:none!important;filter:none!important;border-color:var(--primary-color,#0ea5e9)!important
}
/* A field whose form already prints its own label has no caption of its own.
   There the two commands are twins on the line below the picker (#74).

   They used not to be. The pencil was pulled up beside the picker while the
   bin kept order:2 and stayed alone on a line of its own — the very shape
   this rule was written to avoid, moved one button along. Worse, up there the
   pencil kept the 36px square it has when a caption shares its line, and
   «✏️ Modifica» spilled out of it. Every declared row is a field its form
   labels — Openings, Doors and gates, Loads — so this was every one of them. */
[data-dm-entity-chip="true"][data-dm-chip-caption="false"] .dm-chip-manual,
[data-dm-entity-chip="true"][data-dm-chip-caption="false"] .dm-chip-clear{order:4!important}
[data-dm-entity-chip="true"][data-dm-chip-caption="false"] .dm-chip-manual{
  flex:0 0 auto!important;width:auto!important;min-width:36px!important;max-width:none!important;
  height:36px!important;padding:0 11px!important;gap:5px!important;
  border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:999px!important;
  font-size:11.5px!important;font-weight:800!important;color:var(--secondary-text-color,#64748b)!important
}
[data-dm-entity-chip="true"][data-dm-chip-caption="false"]>.dm-entity-picker.dm-slot-chip{
  flex:1 1 100%!important;width:100%!important
}
[data-dm-entity-chip="true"]:not([data-dm-entity-raw="true"])>.dm-chip-raw{display:none!important}
[data-dm-entity-chip="true"][data-dm-entity-raw="true"]>.dm-chip-raw{
  order:9!important;flex:1 1 100%!important;width:100%!important;grid-column:1/-1!important
}

/* Some forms lay their entity row out themselves — the "Aggiungi luce" form
 * pins its own two column grid and its own id'd field to display:block, which
 * outweighs the rules above and left that one row showing the raw id next to a
 * chip squeezed into a 58px column. The id is repeated so the row that carries
 * a chip is laid out by the chip's own rules wherever it is, and the raw field
 * stays behind the pencil on every tab. */
#ed-body#ed-body [data-dm-entity-chip="true"]{
  display:flex!important;flex-wrap:wrap!important;align-items:center!important;
  gap:6px 8px!important;grid-template-columns:none!important;min-width:0!important;
  margin:0 0 8px!important;padding:11px 13px!important;
  border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:16px!important;
  background:var(--card-background-color,#fff)!important
}
#ed-body#ed-body [data-dm-entity-chip="true"] > .dm-chip-caption{
  display:flex!important;order:1!important;flex:1 1 auto!important;grid-column:auto!important;
  width:auto!important;margin:0!important;
  font-size:13px!important;font-weight:800!important;line-height:1.25!important;
  color:var(--text,#0f172a)!important
}
#ed-body#ed-body [data-dm-entity-chip="true"]>.dm-entity-picker.dm-slot-chip{
  order:3!important;flex:1 1 100%!important;width:100%!important;min-width:0!important;
  max-width:none!important;height:auto!important;min-height:44px!important
}
#ed-body#ed-body [data-dm-entity-chip="true"] .dm-chip-manual{
  order:2!important;flex:0 0 36px!important;width:36px!important;min-width:36px!important;
  max-width:36px!important;height:36px!important;border:0!important;background:transparent!important
}
#ed-body#ed-body [data-dm-entity-chip="true"][data-dm-chip-caption="false"] .dm-chip-manual,
#ed-body#ed-body [data-dm-entity-chip="true"][data-dm-chip-caption="false"] .dm-chip-clear{order:4!important}
#ed-body#ed-body [data-dm-entity-chip="true"][data-dm-chip-caption="false"] .dm-chip-manual{
  flex:0 0 auto!important;width:auto!important;min-width:36px!important;max-width:none!important;
  height:36px!important;padding:0 11px!important;gap:5px!important;
  border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:999px!important;
  font-size:11.5px!important;font-weight:800!important;color:var(--secondary-text-color,#64748b)!important
}
#ed-body#ed-body [data-dm-entity-chip="true"][data-dm-chip-caption="false"]>.dm-entity-picker.dm-slot-chip{
  flex:1 1 100%!important;width:100%!important
}
#ed-body#ed-body [data-dm-entity-chip="true"]:not([data-dm-entity-raw="true"])>.dm-chip-raw{display:none!important}
#ed-body#ed-body [data-dm-entity-chip="true"][data-dm-entity-raw="true"]>.dm-chip-raw{
  display:block!important;order:9!important;flex:1 1 100%!important;width:100%!important;max-width:100%!important
}

/* A form that prints its own label already has the two halves of the card —
 * the name above, the picker below — in two separate boxes. Here the label is
 * the card and the row inside it stops drawing a second one, so a field named
 * by its form and a field named by this module end up the same object. The
 * loads editor is left out: it groups its slots into coloured panels of its
 * own, and a card inside each one would be a box in a box.
 *
 * Which rows those are is written on them by markCardOwner, not asked for with
 * a :has() rule — see the note above it. */
#ed-body#ed-body .ed-slot[data-dm-entity-card]{
  display:grid!important;grid-template-columns:minmax(0,1fr)!important;
  gap:6px!important;box-sizing:border-box!important;min-width:0!important;
  margin:0 0 8px!important;padding:11px 13px!important;
  border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:16px!important;
  background:var(--card-background-color,#fff)!important
}
#ed-body#ed-body .ed-slot[data-dm-entity-card="mapped"]{
  border-color:color-mix(in srgb,#16a34a 30%,var(--divider-color,#dbe4ee))!important
}
/* The colour is deliberately absent: the label is the form's, and the dark
   editor gives it a dimmer ink than the body text. Only the shape is stated
   here. */
#ed-body#ed-body .ed-slot[data-dm-entity-card]>.ed-slot-lbl{
  display:flex!important;align-items:center!important;gap:8px!important;margin:0!important;
  font-size:13px!important;font-weight:800!important;line-height:1.25!important
}
#ed-body#ed-body .ed-slot[data-dm-entity-card]>.ed-slot-lbl::before{
  content:"";width:7px;height:7px;border-radius:50%;flex:0 0 7px;
  background:var(--divider-color,#cbd5e1)
}
#ed-body#ed-body .ed-slot[data-dm-entity-card="mapped"]>.ed-slot-lbl::before{
  background:#16a34a
}
#ed-body#ed-body .ed-slot[data-dm-entity-card]>[data-dm-entity-chip="true"]{
  margin:0!important;padding:0!important;border:0!important;background:transparent!important
}

/* The "Aggiungi luce" form pins its own children to display:block, centred and
 * full width, which broke the chip open: the name took the whole line and the
 * chevron dropped under it. The chip states its own inside layout wherever it
 * is printed. */
#ed-body#ed-body .dm-slot-chip{
  display:flex!important;flex-wrap:nowrap!important;align-items:center!important;
  gap:10px!important;text-align:left!important
}
#ed-body#ed-body .dm-slot-chip>.dm-slot-chip-copy{
  display:grid!important;grid-template-columns:minmax(0,1fr)!important;
  flex:1 1 auto!important;width:auto!important;min-width:0!important;
  text-align:left!important
}
#ed-body#ed-body .dm-slot-chip>.dm-slot-chip-go{
  display:inline-block!important;flex:0 0 auto!important;width:auto!important
}
/* An empty slot invites, a mapped one states: same greying as the accordions,
   for the rows outside them. */
[data-dm-entity-chip="true"][data-dm-slot="empty"] .dm-slot-chip-copy b,
#ed-body#ed-body [data-dm-entity-chip="true"][data-dm-slot="empty"] .dm-slot-chip-copy b{
  color:var(--secondary-text-color,#64748b)!important;font-weight:650!important
}
#ed-body#ed-body [data-dm-entity-chip="true"] .dm-slot-chip-copy b{
  font-size:13px!important;overflow:hidden!important;text-overflow:ellipsis!important;
  white-space:nowrap!important
}
  `
  );
}
function bindLegacyEntryPoints() {
  onEditorRedraw("__dmEditorSlots_editorSwitch", schedule3);
  wrapFunction("apriConfigEntita", "__dmEditorSlots_apriConfigEntita", schedule3);
  wrapFunction("edEditCamera", "__dmEditorSlots_edEditCamera", () => {
    for (const id of ["ed-cam-name", "ed-cam-ent", "ed-cam-stream"]) {
      doc?.getElementById?.(id)?.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
}
function installEditorSlotsSection() {
  if (!doc || state9.installed) return;
  state9.installed = true;
  installStyles5();
  root.__DASHBOARDMODERN_DECORATE_ENTITY_FIELDS__ = () => schedule3();
  for (const eventName of ["dashboardmodern:legacy-ready", "dashboardmodern:runtime-ready"]) {
    root.addEventListener?.(eventName, () => {
      bindLegacyEntryPoints();
      schedule3();
    });
  }
  doc.addEventListener(
    "click",
    (event) => {
      if (event.target?.closest?.(".ed-tab,[data-tab],.ed-acc-head,.ed-save-btn,.ed-btn-add,.ed-del")) {
        root.setTimeout?.(schedule3, 0);
      }
    },
    true
  );
  bindLegacyEntryPoints();
  schedule3();
}
if (doc?.readyState === "loading") {
  doc.addEventListener("DOMContentLoaded", installEditorSlotsSection, { once: true });
} else {
  senzaCadere(installEditorSlotsSection);
}

// src/sections/minipc-showcase-section.js
var KEY9 = "__DASHBOARDMODERN_MINIPC_SHOWCASE__";
var STYLE_ID3 = "dm-minipc-showcase-style";
var state10 = root[KEY9] ||= {
  installed: false,
  listeners: false,
  frame: 0,
  trace: [],
  watched: null,
  observer: null
};
if (!Array.isArray(state10.trace)) state10.trace = [];
var WARN_LEVEL = 65;
var ALERT_LEVEL = 85;
var WARN_COLOUR = "#f59e0b";
var ALERT_COLOUR = "#ef4444";
var METRIC_BARS = Object.freeze(["srv-fill-cpu", "srv-fill-ram", "srv-fill-disk"]);
var BAR_MAX = 168;
var TRACE_SAMPLES = 96;
var TRACE_WIDTH = 300;
var TRACE_HEIGHT = 56;
var ICONS = Object.freeze({
  cpu: '<rect x="8.4" y="8.4" width="7.2" height="7.2" rx="1.6"/><rect x="4.6" y="4.6" width="14.8" height="14.8" rx="3"/><path d="M9 2.6v2M15 2.6v2M9 19.4v2M15 19.4v2M2.6 9h2M2.6 15h2M19.4 9h2M19.4 15h2"/>',
  ram: '<rect x="2.6" y="7" width="18.8" height="10" rx="2.2"/><path d="M6.6 17v3M12 17v3M17.4 17v3M6.8 10.4h2.6v3.2H6.8zM14.6 10.4h2.6v3.2h-2.6z"/>',
  disk: '<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="2.6"/><path d="M17.4 17.4 14 14"/>',
  bolt: '<path d="M13.2 2.8 5.6 13.4h5.3l-.9 7.8 8.4-10.6h-5.3l.1-7.8Z"/>',
  clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 6.9V12l3.4 2"/>',
  down: '<path d="M12 3.6v13M6.8 11.4 12 16.6l5.2-5.2M4.6 20.4h14.8"/>',
  up: '<path d="M12 20.4v-13M6.8 12.6 12 7.4l5.2 5.2M4.6 3.6h14.8"/>',
  wifi: '<path d="M2.6 8.8a14 14 0 0 1 18.8 0M5.8 12.4a9.4 9.4 0 0 1 12.4 0M9 16a4.8 4.8 0 0 1 6 0"/><circle cx="12" cy="19.4" r="1.1" fill="currentColor" stroke="none"/>',
  grid: '<path d="M12 2.6 4 8.4V21h16V8.4L12 2.6Z"/><path d="M12.8 10.2 9.4 15.4h3l-.8 4 3.8-5.6h-2.8l.2-3.6Z"/>'
});
var TELEMETRY_ICONS = Object.freeze({
  "dm.server_potenza_raspberry_server": "bolt",
  "dm.server_uptime_home_assistant": "clock",
  "dm.server_speedtest_download": "down",
  "dm.server_speedtest_upload": "up"
});
var TELEMETRY_FLOW = Object.freeze({
  "dm.server_speedtest_download": "in",
  "dm.server_speedtest_upload": "out"
});
var METRIC_ICONS = Object.freeze({
  "dm.server_cpu": "cpu",
  "dm.server_ram": "ram",
  "dm.server_disco": "disk"
});
function icon(name, size = 20) {
  const body = ICONS[name];
  if (!body) return "";
  return `<svg class="dm-srvx-ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
function cardEntity(node) {
  return clean(node?.getAttribute?.("onclick")).match(/dm\.[a-z0-9_]+/)?.[0] || "";
}
function metricLevel(barId, scope = doc) {
  const width = Number.parseFloat(clean(scope?.getElementById?.(barId)?.style?.width));
  if (!Number.isFinite(width)) return null;
  return Math.max(0, Math.min(100, width));
}
function barHeight(level, max = BAR_MAX) {
  const value = Number.isFinite(level) ? Math.max(0, Math.min(100, level)) : 0;
  return Math.round((6 + value / 100 * (max - 6)) * 10) / 10;
}
function levelColour(level, colour) {
  if (Number.isFinite(level) && level > ALERT_LEVEL) return ALERT_COLOUR;
  if (Number.isFinite(level) && level > WARN_LEVEL) return WARN_COLOUR;
  return colour;
}
function levelName(level) {
  if (!Number.isFinite(level)) return "";
  if (level > ALERT_LEVEL) return "alert";
  if (level > WARN_LEVEL) return "warn";
  return "ok";
}
function tempFraction(scope = doc) {
  const dash = clean(
    scope?.getElementById?.("srv-temp-circle")?.getAttribute?.("stroke-dasharray")
  );
  const [drawn, gap] = dash.split(/[\s,]+/).map(Number);
  if (!Number.isFinite(drawn) || !Number.isFinite(gap) || drawn + gap <= 0) return 0;
  return Math.max(0, Math.min(1, drawn / (drawn + gap)));
}
function tempLevel(text) {
  const value = clean(text);
  if (value.includes("🔴")) return "hot";
  if (value.includes("🟡")) return "warm";
  if (value.includes("🟢")) return "ok";
  return "";
}
function tempWording(text) {
  return clean(clean(text).replace(/^[🔴🟡🟢]\s*/u, ""));
}
var CASELLA_DI_RETE = "dm.server_raggiungibilita_google";
var CASELLE_VECCHIE = Object.freeze([
  "dm.server_stato_internet",
  "dm.server_ping_internet",
  "dm.server_internet_lavanderia"
]);
var CASELLE_DI_RETE = Object.freeze([CASELLA_DI_RETE, ...CASELLE_VECCHIE]);
var CONNESSO = /* @__PURE__ */ new Set([
  "on",
  "connected",
  "connesso",
  "online",
  "up",
  "ok",
  "true",
  "home",
  "1"
]);
var SCONNESSO = /* @__PURE__ */ new Set([
  "off",
  "disconnected",
  "non connesso",
  "offline",
  "down",
  "false",
  "not_home",
  "0"
]);
function letturaDellaRete(stato) {
  const grezzo = clean(stato).toLowerCase();
  if (!grezzo || grezzo === "unavailable" || grezzo === "unknown") return null;
  if (CONNESSO.has(grezzo)) return true;
  if (SCONNESSO.has(grezzo)) return false;
  const numero5 = Number(grezzo.replace(",", "."));
  return Number.isFinite(numero5) ? true : null;
}
function reteDelleCaselle(leggi, caselle = CASELLE_DI_RETE) {
  for (const casella of caselle) {
    const detta = letturaDellaRete(leggi(casella));
    if (detta !== null) return { casella, online: detta };
  }
  return { casella: "", online: null };
}
function dopoIlTravaso(scritte, casella = CASELLA_DI_RETE, vecchie = CASELLE_VECCHIE) {
  const dentro = scritte && typeof scritte === "object" ? scritte : null;
  if (!dentro) return null;
  const restanti = vecchie.filter((vecchia) => clean(dentro[vecchia]));
  if (!restanti.length) return null;
  const prossime = { ...dentro };
  if (!clean(dentro[casella])) prossime[casella] = clean(dentro[restanti[0]]);
  for (const vecchia of vecchie) delete prossime[vecchia];
  return prossime;
}
function portaAvantiLaCasella() {
  const scritte = readJson("cd_entity_overrides", {});
  const prossime = dopoIlTravaso(scritte);
  if (!prossime) return false;
  writeJsonIfChanged("cd_entity_overrides", prossime);
  const vivi = lexicalGlobal("ENTITY_OVERRIDES");
  if (vivi && typeof vivi === "object") {
    if (clean(prossime[CASELLA_DI_RETE])) vivi[CASELLA_DI_RETE] = clean(prossime[CASELLA_DI_RETE]);
    for (const vecchia of CASELLE_VECCHIE) delete vivi[vecchia];
  }
  return true;
}
function networkState(scope = doc) {
  const badge = scope?.getElementById?.("waw-net-badge");
  if (badge?.classList?.contains("offline")) return "off";
  if (badge?.classList?.contains("online")) return "on";
  return "";
}
function traceOffset(value, height = TRACE_HEIGHT) {
  const level = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  return (height - 3 - level / 100 * (height - 6)) / height;
}
function smoothPath(points, height = TRACE_HEIGHT) {
  if (!points.length) return "";
  const at = (index) => points[Math.max(0, Math.min(points.length - 1, index))];
  const clamp = (y) => Math.max(1, Math.min(height - 1, y));
  const round = (value) => value.toFixed(1);
  let path = `M${round(points[0].x)} ${round(points[0].y)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = at(index - 1);
    const start = at(index);
    const end = at(index + 1);
    const next = at(index + 2);
    const firstX = start.x + (end.x - previous.x) / 6;
    const firstY = clamp(start.y + (end.y - previous.y) / 6);
    const secondX = end.x - (next.x - start.x) / 6;
    const secondY = clamp(end.y - (next.y - start.y) / 6);
    path += ` C${round(firstX)} ${round(firstY)} ${round(secondX)} ${round(secondY)} ${round(end.x)} ${round(end.y)}`;
  }
  return path;
}
function tracePaths(values, width = TRACE_WIDTH, height = TRACE_HEIGHT) {
  const levels = (values || []).filter((value) => Number.isFinite(value));
  if (!levels.length) return { line: "", area: "" };
  const span = levels.length > 1 ? width / (levels.length - 1) : width;
  const points = levels.map((value, index) => ({
    x: levels.length === 1 ? 0 : index * span,
    y: traceOffset(value, height) * height
  }));
  if (levels.length === 1) points.push({ x: width, y: points[0].y });
  const line = smoothPath(points, height);
  return { line, area: `${line} L${width} ${height} L0 ${height} Z` };
}
function sampleCpu(scope = doc, samples = state10.trace) {
  const level = metricLevel("srv-fill-cpu", scope);
  if (level === null) return samples;
  samples.push(level);
  while (samples.length > TRACE_SAMPLES) samples.shift();
  return samples;
}
var BOX_FACES = ["front", "back", "left", "right", "top", "bottom"].map((face) => `<span class="dm-srvx-f dm-srvx-f-${face}"></span>`).join("");
function mountMachine(scene) {
  let machine = scene.querySelector(":scope > .dm-srvx-machine");
  if (machine) return machine;
  machine = doc.createElement("div");
  machine.className = "dm-srvx-machine";
  machine.setAttribute("aria-hidden", "true");
  machine.innerHTML = `
    <span class="dm-srvx-drop"></span>
    <div class="dm-srvx-box">
      ${BOX_FACES}
      <span class="dm-srvx-panel">
        <i class="dm-srvx-led dm-srvx-led-pwr"></i>
        <i class="dm-srvx-led dm-srvx-led-act"></i>
        <i class="dm-srvx-slot"></i>
      </span>
    </div>`;
  scene.prepend(machine);
  return machine;
}
function mountFloor(scene) {
  if (scene.querySelector(":scope > .dm-srvx-floor")) return;
  const floor = doc.createElement("div");
  floor.className = "dm-srvx-floor";
  floor.setAttribute("aria-hidden", "true");
  scene.prepend(floor);
}
function mountPrism(card, index) {
  if (card.dataset.dmSrvxPrism) return;
  card.dataset.dmSrvxPrism = "true";
  card.style.setProperty("--dm-srvx-slot", String(index));
  const bar = doc.createElement("div");
  bar.className = "dm-srvx-bar";
  bar.setAttribute("aria-hidden", "true");
  bar.innerHTML = BOX_FACES;
  card.prepend(bar);
  const shadow = doc.createElement("span");
  shadow.className = "dm-srvx-drop";
  shadow.setAttribute("aria-hidden", "true");
  card.prepend(shadow);
  const glyph3 = card.querySelector(".srv-metric-icon");
  const name = METRIC_ICONS[cardEntity(card)];
  if (glyph3 && name) glyph3.innerHTML = icon(name, 14);
}
function mountScene(page) {
  const scene = page.querySelector(".srv-hero-metrics");
  if (!scene) return null;
  mountFloor(scene);
  mountMachine(scene);
  const slot = page.querySelector(".srv-hero-icon");
  if (slot && !slot.dataset.dmSrvxRetired) {
    slot.dataset.dmSrvxRetired = "true";
    slot.textContent = "";
  }
  return scene;
}
function mountTrace(page) {
  const hero = page.querySelector(".srv-hero");
  const scene = hero?.querySelector(".srv-hero-metrics");
  if (!scene) return null;
  let trace = hero.querySelector(":scope > .dm-srvx-trace");
  if (trace) return trace;
  trace = doc.createElement("div");
  trace.className = "dm-srvx-trace";
  trace.dataset.dmSrvxTrace = "empty";
  trace.innerHTML = `
    <div class="dm-srvx-trace-head">
      <span class="dm-srvx-trace-lbl">${t("Carico CPU · live", "CPU load · live")}</span>
      <span class="dm-srvx-trace-peak"></span>
    </div>
    <div class="dm-srvx-trace-plot">
      <svg class="dm-srvx-trace-svg" viewBox="0 0 ${TRACE_WIDTH} ${TRACE_HEIGHT}" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="page-server-trace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="currentColor" stop-opacity=".38"/>
            <stop offset="1" stop-color="currentColor" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <path class="dm-srvx-trace-mid" d="M0 ${(TRACE_HEIGHT / 2).toFixed(1)} H${TRACE_WIDTH}" fill="none"/>
        <path class="dm-srvx-trace-area" d=""/>
        <path class="dm-srvx-trace-line" d="" fill="none"/>
      </svg>
      <span class="dm-srvx-trace-dot"></span>
    </div>`;
  scene.insertAdjacentElement("afterend", trace);
  return trace;
}
var GROUPS = Object.freeze([
  { block: ".srv-temp-card", card: ".srv-temp-card", it: "Termica", en: "Thermal" },
  { block: ".srv-tel-grid", card: ".srv-tel-card", it: "Telemetria", en: "Telemetry" },
  {
    block: ".srv-status-grid",
    card: ".srv-status-card",
    it: "Rete e impianto",
    en: "Network & plant"
  }
]);
function mountHeadings(page) {
  for (const group of GROUPS) {
    const block = page.querySelector(group.block);
    if (!block || block.previousElementSibling?.classList?.contains("dm-srvx-head")) continue;
    const heading = doc.createElement("div");
    heading.className = "dm-srvx-head";
    heading.dataset.dmSrvxHead = group.block;
    heading.innerHTML = `<span>${t(group.it, group.en)}</span>`;
    block.insertAdjacentElement("beforebegin", heading);
  }
}
function syncHeadings(page) {
  for (const group of GROUPS) {
    const block = page.querySelector(group.block);
    const heading = block?.previousElementSibling;
    if (!heading?.classList?.contains("dm-srvx-head")) continue;
    const suoi = block.matches(group.card) ? [block] : [...block.children];
    const empty = suoi.length === 0 || suoi.every((nodo) => nodo.style.display === "none");
    const display = empty ? "none" : "";
    if (heading.style.display !== display) heading.style.display = display;
    if (group.block === ".srv-temp-card") {
      const value = empty ? "off" : "on";
      if (page.dataset.dmSrvxThermal !== value) page.dataset.dmSrvxThermal = value;
    }
  }
}
var STATUS_CARD_SLOTS = Object.freeze([
  { id: "waw-net-badge", slots: CASELLE_DI_RETE },
  { id: "waw-inv-badge", slots: ["dm.energy_stato_rete"] }
]);
function slotIsMapped(slot) {
  const overrides = lexicalGlobal("ENTITY_OVERRIDES");
  if (!overrides || typeof overrides !== "object") return true;
  return Boolean(clean(overrides[slot]));
}
function syncStatusCards(page) {
  for (const { id, slots } of STATUS_CARD_SLOTS) {
    const card = page.querySelector(`#${id}`)?.closest(".srv-status-card");
    if (!card) continue;
    const display = slots.some((slot) => slotIsMapped(slot)) ? "" : "none";
    if (card.style.display !== display) card.style.display = display;
  }
}
function mountThermal(page) {
  const card = page.querySelector(".srv-temp-card");
  const info = card?.querySelector(".srv-temp-info");
  if (!info || info.dataset.dmSrvxThermal) return null;
  info.dataset.dmSrvxThermal = "true";
  const badge = doc.createElement("div");
  badge.className = "dm-srvx-temp-badge";
  badge.innerHTML = '<span class="dm-srvx-temp-dot"></span><span class="dm-srvx-temp-txt"></span>';
  info.querySelector(".srv-temp-status")?.insertAdjacentElement("afterend", badge);
  const scale = doc.createElement("div");
  scale.className = "dm-srvx-scale";
  scale.innerHTML = `
    <div class="dm-srvx-scale-track"><span class="dm-srvx-scale-limit"></span><span class="dm-srvx-scale-pin"></span></div>
    <div class="dm-srvx-scale-ends"><span>20°</span><span class="dm-srvx-scale-mark">${t("limite 75°", "75° limit")}</span><span>100°</span></div>`;
  info.append(scale);
  return card;
}
function mountTelemetry(page) {
  for (const tile of page.querySelectorAll(".srv-tel-card")) {
    const entity = cardEntity(tile);
    const glyph3 = tile.querySelector(".srv-tel-icon");
    const name = TELEMETRY_ICONS[entity];
    if (glyph3 && name && !glyph3.dataset.dmSrvxIcon) {
      glyph3.dataset.dmSrvxIcon = name;
      glyph3.innerHTML = icon(name, 19);
    }
    const flow = TELEMETRY_FLOW[entity];
    if (flow && !tile.dataset.dmSrvxFlow) {
      tile.dataset.dmSrvxFlow = flow;
      const stream = doc.createElement("span");
      stream.className = "dm-srvx-stream";
      stream.setAttribute("aria-hidden", "true");
      tile.append(stream);
    }
  }
}
function mountStatusIcons(page) {
  const names = ["wifi", "grid"];
  const cards = [...page.querySelectorAll(".srv-status-card")];
  cards.forEach((card, index) => {
    if (card.dataset.dmSrvxIcon) return;
    card.dataset.dmSrvxIcon = "true";
    const slot = doc.createElement("div");
    slot.className = "dm-srvx-status-ico";
    slot.innerHTML = icon(names[index] || "wifi", 18);
    card.prepend(slot);
  });
}
function renderTrace(trace) {
  if (!trace) return;
  const samples = state10.trace;
  const mode = samples.length ? "on" : "empty";
  if (trace.dataset.dmSrvxTrace !== mode) trace.dataset.dmSrvxTrace = mode;
  if (!samples.length) return;
  const { line, area } = tracePaths(samples);
  const linePath = trace.querySelector(".dm-srvx-trace-line");
  const areaPath = trace.querySelector(".dm-srvx-trace-area");
  if (linePath?.getAttribute("d") !== line) linePath?.setAttribute("d", line);
  if (areaPath?.getAttribute("d") !== area) areaPath?.setAttribute("d", area);
  const offset = `${(traceOffset(samples[samples.length - 1]) * 100).toFixed(1)}%`;
  if (clean(trace.style.getPropertyValue("--dm-srvx-last")) !== offset) {
    trace.style.setProperty("--dm-srvx-last", offset);
  }
  const peak = trace.querySelector(".dm-srvx-trace-peak");
  const value = `${t("picco", "peak")} ${Math.round(Math.max(...samples))}%`;
  if (peak && peak.textContent !== value) peak.textContent = value;
}
function renderPrism(card, index) {
  const level = metricLevel(METRIC_BARS[index] || "", doc);
  const height = `${barHeight(level)}px`;
  if (clean(card.style.getPropertyValue("--dm-srvx-h")) !== height) {
    card.style.setProperty("--dm-srvx-h", height);
  }
  const own = clean(card.querySelector(".srv-metric-fill")?.style?.background) || "#94a3b8";
  const colour = levelColour(level, own);
  if (clean(card.style.getPropertyValue("--dm-srvx-col")) !== colour) {
    card.style.setProperty("--dm-srvx-col", colour);
  }
  const name = levelName(level);
  if (card.dataset.dmSrvxLevel !== name) card.dataset.dmSrvxLevel = name;
}
function renderMinipcShowcase() {
  const page = doc?.getElementById?.("page-server");
  if (!page) return false;
  page.classList.add("dm-srvx");
  page.querySelector(".srv-hero")?.parentElement?.classList.add("dm-srvx-shell");
  mountScene(page);
  mountTelemetry(page);
  mountStatusIcons(page);
  mountHeadings(page);
  syncStatusCards(page);
  syncHeadings(page);
  renderTrace(mountTrace(page));
  const thermal = mountThermal(page) || page.querySelector(".srv-temp-card");
  [...page.querySelectorAll(".srv-hero-metrics .srv-metric")].forEach((card, index) => {
    mountPrism(card, index);
    renderPrism(card, index);
  });
  if (thermal) {
    const source = doc.getElementById("v-srv-temp-status");
    const level = tempLevel(source?.textContent);
    if (thermal.dataset.dmSrvxTemp !== level) thermal.dataset.dmSrvxTemp = level;
    const wording = tempWording(source?.textContent);
    const mirror = thermal.querySelector(".dm-srvx-temp-txt");
    if (mirror && mirror.textContent !== wording) mirror.textContent = wording;
    const pin2 = `${(tempFraction(doc) * 100).toFixed(1)}%`;
    if (clean(thermal.style.getPropertyValue("--dm-srvx-temp")) !== pin2) {
      thermal.style.setProperty("--dm-srvx-temp", pin2);
    }
  }
  raddrizzaLaRete(page);
  const net = networkState(doc);
  if (page.dataset.dmSrvNet !== net) page.dataset.dmSrvNet = net;
  return true;
}
var pulito2 = (valore) => String(valore ?? "").trim();
function comeRgb(esadecimale) {
  const voce = pulito2(esadecimale).replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(voce)) return pulito2(esadecimale);
  const n = Number.parseInt(voce, 16);
  return `rgb(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255})`;
}
function statoDellaCasella(riferimento) {
  const overrides = lexicalGlobal("ENTITY_OVERRIDES") || {};
  const entity = clean(overrides[riferimento]);
  if (!entity) return "";
  return clean(allStates()?.[entity]?.state);
}
function raddrizzaLaRete(page = doc?.getElementById?.("page-server")) {
  if (!page) return "";
  const { online } = reteDelleCaselle(statoDellaCasella);
  const parola = online === true ? t("ONLINE", "ONLINE") : online === false ? t("OFFLINE", "OFFLINE") : t("NON CONFIGURATO", "NOT CONFIGURED");
  const lunga = online === true ? t("CONNESSO", "CONNECTED") : online === false ? t("NON CONNESSO", "NOT CONNECTED") : t("NESSUNA CASELLA COMPILATA", "NO BOX FILLED IN");
  for (const id of ["v-srv-net-status", "v-srv-net-status2"]) {
    const nodo = doc?.getElementById?.(id);
    if (nodo && nodo.textContent !== parola) nodo.textContent = parola;
  }
  for (const id of ["v-srv-net-text", "v-srv-net-text2"]) {
    const nodo = doc?.getElementById?.(id);
    if (nodo && nodo.textContent !== lunga) nodo.textContent = lunga;
  }
  const badge = doc?.getElementById?.("waw-net-badge");
  if (badge) {
    const veste = online === null ? "srv-status-badge" : `srv-status-badge ${online ? "online" : "offline"}`;
    if (badge.className !== veste) badge.className = veste;
    const punto = badge.querySelector(".srv-status-indicator");
    const colore = online === null ? "#94a3b8" : online ? "#10b981" : "#ef4444";
    if (punto) {
      const attuale = pulito2(punto.style.background);
      if (attuale !== colore && attuale !== comeRgb(colore)) punto.style.background = colore;
    }
  }
  return online === null ? "" : online ? "on" : "off";
}
function bindAutoHide() {
  const page = doc?.getElementById?.("page-server");
  if (!page || state10.watched === page) return;
  if (typeof root.MutationObserver !== "function") return;
  state10.observer?.disconnect?.();
  state10.observer = new root.MutationObserver(() => {
    if (pageVisible()) scheduleMinipcShowcase();
  });
  state10.observer.observe(page, { attributes: true, attributeFilter: ["style"], subtree: true });
  state10.watched = page;
}
function scheduleMinipcShowcase() {
  if (state10.frame) return;
  const run = () => {
    state10.frame = 0;
    renderMinipcShowcase();
    state10.observer?.takeRecords?.();
  };
  state10.frame = root.requestAnimationFrame?.(run) || root.setTimeout?.(run, 0) || 0;
}
function correggiDopoIlGuscio() {
  return wrapFunction("render", "__dmMinipcRete", () => {
    try {
      raddrizzaLaRete();
    } catch (_error) {
    }
  });
}
function ridisegnaQuandoCambiaLaMappatura() {
  return wrapFunction("cdApplyCanonicalOverrides", "__dmMinipcMappatura", () => {
    try {
      root.render?.();
    } catch (_error) {
    }
    try {
      raddrizzaLaRete();
    } catch (_error) {
    }
    scheduleMinipcShowcase();
  });
}
function pageVisible() {
  return Boolean(doc?.getElementById("page-server")?.classList.contains("active"));
}
function installMinipcShowcaseSection() {
  if (!doc) return;
  installStyle(STYLE_ID3, minipcShowcaseCss());
  portaAvantiLaCasella();
  if (!state10.listeners) {
    state10.listeners = true;
    for (const eventName of [
      "dashboardmodern:legacy-ready",
      "dashboardmodern:runtime-ready",
      "pageshow"
    ]) {
      root.addEventListener?.(eventName, () => {
        bindAutoHide();
        correggiDopoIlGuscio();
        ridisegnaQuandoCambiaLaMappatura();
        portaAvantiLaCasella();
        scheduleMinipcShowcase();
      });
    }
    for (const evento of ["dashboardmodern:states-ready", "dashboardmodern:persistence-restored"])
      root.addEventListener?.(evento, portaAvantiLaCasella);
    root.addEventListener?.("dashboardmodern:state-changed", () => {
      sampleCpu();
      if (pageVisible()) scheduleMinipcShowcase();
    });
    doc.addEventListener(
      "click",
      (event) => {
        if (event.target?.closest?.('[data-tab="server"],[data-page="server"]')) {
          root.queueMicrotask?.(scheduleMinipcShowcase);
        }
      },
      true
    );
  }
  state10.installed = true;
  bindAutoHide();
  correggiDopoIlGuscio();
  ridisegnaQuandoCambiaLaMappatura();
  sampleCpu();
  renderMinipcShowcase();
}
function minipcShowcaseCss() {
  return `
#page-server.dm-srvx{
  --srvx-surface:var(--card-bg,#fff);
  --srvx-surface-2:var(--surface-2,#f8fafc);
  --srvx-text:var(--text,#0f172a);
  --srvx-dim:var(--text-dim,#64748b);
  --srvx-r:26px;--srvx-r-s:20px;
  --srvx-shadow:0 20px 38px -26px rgba(10,26,44,.55),0 2px 6px -3px rgba(10,26,44,.12);
  --srvx-shadow-s:0 16px 30px -24px rgba(10,26,44,.6),0 2px 5px -3px rgba(10,26,44,.12);
  --srvx-live:#10b981;--srvx-live-rgb:16,185,129;
  /* the scene follows the theme: light surfaces on a light dashboard */
  --srvx-hero-bg:linear-gradient(170deg,#fdfeff 0%,#eef4fb 52%,#e2ebf6 100%);
  --srvx-hero-text:var(--srvx-text);
  --srvx-hero-dim:var(--srvx-dim);
  --srvx-hero-line:rgba(15,23,42,.09);
  --srvx-hero-shadow:0 24px 44px -30px rgba(10,26,44,.55),0 2px 6px -3px rgba(10,26,44,.1);
  --srvx-hero-inset:inset 0 0 0 1px rgba(15,23,42,.05);
  --srvx-floor:rgba(15,23,42,.07);
  --srvx-floor-line:rgba(15,23,42,.09);
  --srvx-drop:rgba(15,32,56,.4);
  --srvx-case:#dfe7f1;--srvx-case-top:#f2f6fb;--srvx-case-side:#b9c6d6;
  --srvx-case-front:#cfd9e6;--srvx-case-edge:rgba(255,255,255,.75);
  --srvx-ink:rgba(15,23,42,.45);--srvx-vane:rgba(15,23,42,.3);
}
#page-server.dm-srvx[data-dm-srv-net="off"]{--srvx-live:#ef4444;--srvx-live-rgb:239,68,68}
#page-server.dm-srvx .dm-srvx-ico{display:block;flex:0 0 auto}

/* ── the board ────────────────────────────────────────────────────────── */
#page-server.dm-srvx .dm-srvx-shell{
  display:grid;gap:14px 16px;align-content:start;
  grid-template-columns:minmax(0,1.02fr) minmax(0,1fr)
}
/* Le righe sono contate a mano, e vanno contate tutte.
 *
 * Questa numerazione e' stata scritta quando la pagina cominciava con la sua
 * scena: intestazioni di sezione non ce n'erano. Adesso ogni sezione ne ha una,
 * e quella si prende la prima riga — l'unica libera, visto che la seconda e la
 * terza sono assegnate qui sotto. La scena finiva cosi' in coda alla pagina,
 * sotto la telemetria: il pezzo piu' grosso della sezione, in fondo.
 *
 * Ora ogni pezzo ha la sua riga dichiarata, nell'ordine in cui si legge. */
#page-server.dm-srvx .dm-page-mast{grid-column:1 / -1;grid-row:1}
#page-server.dm-srvx .srv-hero,
#page-server.dm-srvx .srv-status-grid,
#page-server.dm-srvx .dm-srvx-head[data-dm-srvx-head=".srv-status-grid"]{grid-column:1 / -1}
#page-server.dm-srvx .srv-hero{grid-row:2}
#page-server.dm-srvx .dm-srvx-head[data-dm-srvx-head=".srv-temp-card"],
#page-server.dm-srvx .srv-temp-card{grid-column:1}
#page-server.dm-srvx .dm-srvx-head[data-dm-srvx-head=".srv-tel-grid"],
#page-server.dm-srvx .srv-tel-grid{grid-column:2}
#page-server.dm-srvx .dm-srvx-head[data-dm-srvx-head=".srv-temp-card"],
#page-server.dm-srvx .dm-srvx-head[data-dm-srvx-head=".srv-tel-grid"]{grid-row:3}
#page-server.dm-srvx .srv-temp-card,
#page-server.dm-srvx .srv-tel-grid{grid-row:4}
#page-server.dm-srvx .dm-srvx-head[data-dm-srvx-head=".srv-status-grid"]{grid-row:5}
#page-server.dm-srvx .srv-status-grid{grid-row:6}
/* the thermal card hidden by the auto-hide: telemetry takes the whole row */
#page-server.dm-srvx[data-dm-srvx-thermal="off"] .dm-srvx-head[data-dm-srvx-head=".srv-tel-grid"],
#page-server.dm-srvx[data-dm-srvx-thermal="off"] .srv-tel-grid{grid-column:1 / -1}
/* A tutta larghezza le pastiglie sono tre su due colonne, e la terza restava da
 * sola su una riga sua, larga mezza pagina. Riempiono la riga, quante che
 * siano. */
#page-server.dm-srvx[data-dm-srvx-thermal="off"] .srv-tel-grid{
  grid-template-columns:repeat(auto-fit,minmax(230px,1fr))!important}

/* ── the panel that holds the scene ───────────────────────────────────── */
#page-server.dm-srvx .srv-hero{
  margin-bottom:0!important;padding:20px 22px 22px!important;border:0!important;
  border-radius:var(--srvx-r)!important;
  background:var(--srvx-hero-bg)!important;
  box-shadow:var(--srvx-hero-shadow),var(--srvx-hero-inset)!important;
  color:var(--srvx-hero-text)!important;
  perspective:1250px;perspective-origin:50% 34%
}
#page-server.dm-srvx .srv-hero::before{
  top:-40%!important;right:-10%!important;width:340px!important;height:340px!important;
  background:radial-gradient(circle,rgba(var(--srvx-live-rgb),.13) 0%,transparent 68%)!important
}
#page-server.dm-srvx .srv-hero::after{
  bottom:-30%!important;left:-6%!important;width:280px!important;height:280px!important;
  background:radial-gradient(circle,rgba(56,189,248,.13) 0%,transparent 70%)!important
}
#page-server.dm-srvx .srv-hero-top{margin-bottom:8px!important;z-index:3}
#page-server.dm-srvx .srv-hero-brand{gap:0!important}
/* the glyph slot is retired: the machine below is the real one */
#page-server.dm-srvx .srv-hero-icon{display:none!important}
#page-server.dm-srvx .srv-hero-title{color:var(--srvx-hero-text)!important;font-size:23px!important;letter-spacing:.06em!important}
#page-server.dm-srvx .srv-hero-sub{color:var(--srvx-hero-dim)!important;letter-spacing:.14em!important}
#page-server.dm-srvx .srv-hero-pill{
  background:rgba(var(--srvx-live-rgb),.12)!important;
  border:1px solid rgba(var(--srvx-live-rgb),.32)!important;
  color:var(--srvx-live)!important;padding:8px 15px!important
}
/* Il pallino «sono vivo» lampeggia invece di respirare: il perche' e quanto
 * costava stanno dove sta la cura, nella fondazione del tema, perche' li' vale
 * per tutti i pallini della plancia e non solo per questo. */
#page-server.dm-srvx .srv-hero-dot{
  background:var(--srvx-live)!important;
  box-shadow:0 0 0 4px rgba(var(--srvx-live-rgb),.16)!important
}

/* ── the 3D scene ─────────────────────────────────────────────────────── */
#page-server.dm-srvx .srv-hero-metrics{
  --srvx-scene-h:300px;--srvx-bar-w:54px;--srvx-bar-d:54px;--srvx-gap:84px;
  display:block!important;position:relative;height:var(--srvx-scene-h);
  transform-style:preserve-3d;transform:rotateX(-20deg) rotateY(-17deg) translateY(-6px);
  margin:0 auto!important;max-width:680px
}
#page-server.dm-srvx .dm-srvx-floor{
  position:absolute;left:-30%;right:-30%;top:calc(var(--srvx-scene-h) - 56px);height:520px;
  transform-origin:top center;transform:translateZ(-14px) rotateX(-90deg);
  background:
    linear-gradient(to bottom,var(--srvx-floor) 0%,transparent 70%),
    repeating-linear-gradient(90deg,var(--srvx-floor-line) 0 1px,transparent 1px 54px),
    repeating-linear-gradient(0deg,var(--srvx-floor-line) 0 1px,transparent 1px 54px);
  -webkit-mask-image:radial-gradient(62% 58% at 50% 4%,#000 0%,transparent 76%);
  mask-image:radial-gradient(62% 58% at 50% 4%,#000 0%,transparent 76%)
}
/* the soft contact shadow every object drops on that floor */
#page-server.dm-srvx .dm-srvx-drop{
  position:absolute;left:50%;top:100%;width:var(--srvx-drop-w,130%);height:var(--srvx-drop-h,120px);
  transform-origin:top center;
  transform:translateX(-50%) rotateX(-90deg) translateY(calc(var(--srvx-drop-h,120px) / -2 + 10px));
  background:radial-gradient(ellipse 44% 40% at center,var(--srvx-drop) 0%,transparent 74%);
  filter:blur(5px);pointer-events:none
}

/* the machine: one box, six faces */
#page-server.dm-srvx .dm-srvx-machine{
  --w:206px;--h:48px;--d:132px;--srvx-drop-w:120%;--srvx-drop-h:150px;
  position:absolute;left:6px;bottom:60px;width:var(--w);height:var(--h);
  transform-style:preserve-3d
}
#page-server.dm-srvx .dm-srvx-box,
#page-server.dm-srvx .dm-srvx-bar{position:absolute;inset:0;transform-style:preserve-3d}
#page-server.dm-srvx .dm-srvx-f{position:absolute;left:50%;top:50%;background:var(--srvx-case)}
#page-server.dm-srvx .dm-srvx-f-front,
#page-server.dm-srvx .dm-srvx-f-back{
  width:var(--w);height:var(--h);margin:calc(var(--h) / -2) 0 0 calc(var(--w) / -2)
}
#page-server.dm-srvx .dm-srvx-f-front{transform:translateZ(calc(var(--d) / 2));background:var(--srvx-case-front)}
#page-server.dm-srvx .dm-srvx-f-back{transform:rotateY(180deg) translateZ(calc(var(--d) / 2));background:var(--srvx-case-side)}
#page-server.dm-srvx .dm-srvx-f-left,
#page-server.dm-srvx .dm-srvx-f-right{
  width:var(--d);height:var(--h);margin:calc(var(--h) / -2) 0 0 calc(var(--d) / -2)
}
#page-server.dm-srvx .dm-srvx-f-right{transform:rotateY(90deg) translateZ(calc(var(--w) / 2));background:var(--srvx-case-side)}
#page-server.dm-srvx .dm-srvx-f-left{transform:rotateY(-90deg) translateZ(calc(var(--w) / 2));background:var(--srvx-case-side)}
#page-server.dm-srvx .dm-srvx-f-top,
#page-server.dm-srvx .dm-srvx-f-bottom{
  width:var(--w);height:var(--d);margin:calc(var(--d) / -2) 0 0 calc(var(--w) / -2)
}
#page-server.dm-srvx .dm-srvx-f-top{
  transform:rotateX(90deg) translateZ(calc(var(--h) / 2));backface-visibility:visible;
  background:linear-gradient(150deg,var(--srvx-case-top),var(--srvx-case));
  box-shadow:inset 0 0 0 1px var(--srvx-case-edge)
}
#page-server.dm-srvx .dm-srvx-f-front,
#page-server.dm-srvx .dm-srvx-f-right,
#page-server.dm-srvx .dm-srvx-f-left{box-shadow:inset 0 0 0 1px rgba(15,23,42,.06)}
#page-server.dm-srvx .dm-srvx-f-bottom{transform:rotateX(-90deg) translateZ(calc(var(--h) / 2));background:var(--srvx-case-side)}
/* the lid of the machine, with its vent grille and its fan drawn into it: one
   plane, painted, because a child element does not follow a rotated face */
#page-server.dm-srvx .dm-srvx-machine .dm-srvx-f-top{
  border-radius:3px;
  background-image:
    repeating-linear-gradient(0deg,var(--srvx-ink) 0 2px,transparent 2px 9px),
    radial-gradient(circle,transparent 0 22%,var(--srvx-ink) 22% 24%,transparent 25%),
    conic-gradient(from 0deg,var(--srvx-vane) 0 26deg,transparent 26deg 72deg,
      var(--srvx-vane) 72deg 98deg,transparent 98deg 144deg,
      var(--srvx-vane) 144deg 170deg,transparent 170deg 216deg,
      var(--srvx-vane) 216deg 242deg,transparent 242deg 288deg,
      var(--srvx-vane) 288deg 314deg,transparent 314deg 360deg),
    linear-gradient(150deg,var(--srvx-case-top),var(--srvx-case));
  background-size:34% 52%,40% 62%,32% 50%,cover;
  background-position:76% 42%,17% 44%,18.6% 44%,0 0;
  background-repeat:no-repeat,no-repeat,no-repeat,no-repeat
}

/* the front panel: LEDs and a slot, on the front face */
#page-server.dm-srvx .dm-srvx-panel{
  position:absolute;left:50%;top:50%;width:var(--w);height:var(--h);
  margin:calc(var(--h) / -2) 0 0 calc(var(--w) / -2);
  transform:translateZ(calc(var(--d) / 2 + .4px));
  display:flex;align-items:center;gap:9px;padding:0 16px
}
#page-server.dm-srvx .dm-srvx-led{width:7px;height:7px;border-radius:50%;background:var(--srvx-live)}
#page-server.dm-srvx .dm-srvx-led-pwr{box-shadow:0 0 9px 1px rgba(var(--srvx-live-rgb),.85)}
#page-server.dm-srvx .dm-srvx-led-act{background:#38bdf8;animation:dmSrvxBlink 2.6s steps(1,end) infinite}
#page-server.dm-srvx[data-dm-srv-net="off"] .dm-srvx-led-act{background:#94a3b8;animation:none}
#page-server.dm-srvx .dm-srvx-slot{
  margin-left:auto;width:52px;height:6px;border-radius:99px;background:var(--srvx-ink);opacity:.35
}

/* the three prisms */
#page-server.dm-srvx .srv-hero-metrics .srv-metric{
  position:absolute;bottom:60px;
  left:calc(292px + var(--dm-srvx-slot,0) * var(--srvx-gap));
  width:var(--srvx-bar-w);height:var(--dm-srvx-h,6px);
  background:none!important;border:0!important;box-shadow:none!important;padding:0!important;
  transform-style:preserve-3d;cursor:pointer;
  /* Quanto dura la crescita della colonna, e perche' e' corta.
   *
   * Dal campo: «la torre 3d va a scatti quando si clicca e non apre subito il
   * popup storico». «height» e' una proprieta' che rifa' il calcolo della
   * pagina a ogni fotogramma, e qui la rifa' su una scatola con
   * «preserve-3d» e sei facce dentro: e' il filo del disegno occupato per
   * tutta la durata, e in quel tempo il tocco sembra non rispondere.
   *
   * La cura vera sarebbe animare «transform» invece di «height». Non e' fatta
   * qui apposta: le facce di sopra e di sotto portano uno spostamento in
   * pixel fissi che uno «scaleY» moltiplicherebbe, e una scena 3D si
   * sistema guardandola, non a memoria.
   *
   * Quello che si puo' fare senza toccare un pixel di geometria e'
   * accorciare la finestra in cui quel costo si paga. Non toglie lo scatto:
   * lo fa durare un terzo. E se un giorno la colonna passa a «transform»,
   * questa riga torna lunga senza che cambi altro. */
  transition:height .34s cubic-bezier(.2,.8,.25,1)
}
#page-server.dm-srvx .dm-srvx-bar{--w:var(--srvx-bar-w);--h:100%;--d:var(--srvx-bar-d)}
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f{background:var(--dm-srvx-col,#94a3b8)}
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-front,
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-back{
  width:var(--srvx-bar-w);height:100%;margin:0;left:0;top:0
}
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-front{transform:translateZ(calc(var(--srvx-bar-d) / 2))}
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-back{
  transform:rotateY(180deg) translateZ(calc(var(--srvx-bar-d) / 2));filter:brightness(.7)
}
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-left,
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-right{
  width:var(--srvx-bar-d);height:100%;margin:0;left:0;top:0;filter:brightness(.78)
}
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-right{
  transform:rotateY(90deg) translateZ(calc(var(--srvx-bar-w) - var(--srvx-bar-d) / 2))
}
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-left{transform:rotateY(-90deg) translateZ(calc(var(--srvx-bar-d) / 2))}
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-top,
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-bottom{
  width:var(--srvx-bar-w);height:var(--srvx-bar-d);margin:0;left:0;top:0
}
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-top{
  transform:translateY(calc(var(--srvx-bar-d) / -2)) rotateX(90deg);
  backface-visibility:visible;filter:brightness(1.16)
}
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-bottom,
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-back,
#page-server.dm-srvx .dm-srvx-bar .dm-srvx-f-left{display:none}
#page-server.dm-srvx .srv-hero-metrics .srv-metric .dm-srvx-drop{--srvx-drop-w:190%;--srvx-drop-h:150px}
/* label under the prism and value above it, both turned back to the viewer */
#page-server.dm-srvx .srv-metric-top{
  position:absolute;left:50%;top:100%;width:120px;margin:30px 0 0 -60px;
  display:flex!important;align-items:center!important;justify-content:center!important;
  gap:6px!important;transform:rotateY(17deg) rotateX(20deg)
}
#page-server.dm-srvx .srv-metric>div:not(.srv-metric-top):not(.dm-srvx-bar):not(.srv-metric-bar){
  position:absolute;left:50%;bottom:100%;width:120px;margin:0 0 18px -60px;
  display:flex;align-items:baseline;justify-content:center;gap:2px;
  transform:rotateY(17deg) rotateX(20deg)
}
#page-server.dm-srvx .srv-metric-lbl{
  font-size:10px!important;letter-spacing:.14em!important;color:var(--srvx-hero-dim)!important
}
#page-server.dm-srvx .srv-metric-icon{
  display:grid!important;place-items:center!important;font-size:0!important;
  color:var(--srvx-hero-dim)!important;opacity:.5!important
}
#page-server.dm-srvx .srv-metric-val{
  font-size:25px!important;font-weight:300!important;letter-spacing:-.03em!important;
  color:var(--srvx-hero-text)!important;line-height:1!important
}
#page-server.dm-srvx .srv-metric-unit{
  font-size:12px!important;font-weight:700!important;color:var(--srvx-hero-dim)!important
}
#page-server.dm-srvx .srv-metric[data-dm-srvx-level="alert"] .srv-metric-val,
#page-server.dm-srvx .srv-metric[data-dm-srvx-level="alert"] .srv-metric-lbl{color:#dc2626!important}
#page-server.dm-srvx .srv-metric:hover .dm-srvx-bar{filter:brightness(1.06)}
/* the bar stays: it is the value the prisms read, so it is hidden, not removed */
#page-server.dm-srvx .srv-metric-bar{display:none!important}

/* ── the live curve ───────────────────────────────────────────────────── */
#page-server.dm-srvx .dm-srvx-trace{position:relative;z-index:2;margin:14px 0 0;display:grid;gap:6px}
#page-server.dm-srvx .dm-srvx-trace[data-dm-srvx-trace="empty"]{display:none}
#page-server.dm-srvx .dm-srvx-trace-head{
  display:flex;align-items:baseline;justify-content:space-between;gap:10px;
  font-size:9.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase
}
#page-server.dm-srvx .dm-srvx-trace-lbl{color:var(--srvx-hero-dim)}
#page-server.dm-srvx .dm-srvx-trace-peak{color:var(--srvx-live);letter-spacing:.1em}
#page-server.dm-srvx .dm-srvx-trace-plot{position:relative}
#page-server.dm-srvx .dm-srvx-trace-svg{
  display:block;width:100%;height:46px;color:var(--srvx-live);
  border-bottom:1px solid var(--srvx-hero-line)
}
#page-server.dm-srvx .dm-srvx-trace-mid{
  stroke:var(--srvx-hero-line);stroke-width:1;stroke-dasharray:3 5;vector-effect:non-scaling-stroke
}
/* Il riempimento arriva da qui, non dal markup: il nome porta quello
   della pagina che lo contiene — «page-server» — perche' un nome fisso,
   in una pagina con due tracce, farebbe rispondere la prima per tutte, e
   se la prima stesse in un ramo chiuso non dipingerebbe nessuno. E' il
   difetto delle icone trasparenti su iPhone, con un altro nome. */
#page-server.dm-srvx .dm-srvx-trace-area{fill:url(#page-server-trace)}
#page-server.dm-srvx .dm-srvx-trace-line{
  stroke:var(--srvx-live);stroke-width:2;stroke-linejoin:round;stroke-linecap:round;
  vector-effect:non-scaling-stroke
}
#page-server.dm-srvx .dm-srvx-trace-dot{
  position:absolute;right:0;top:var(--dm-srvx-last,50%);
  width:8px;height:8px;margin:-4px -4px 0 0;border-radius:50%;background:var(--srvx-live);
  box-shadow:0 0 0 3px rgba(var(--srvx-live-rgb),.2);
  /* Stessa ragione della colonna, e lo stesso rimedio parziale. */
  transition:top .28s cubic-bezier(.2,.8,.25,1)
}

/* ── section headings ─────────────────────────────────────────────────── */
#page-server.dm-srvx .dm-srvx-head{
  display:flex;align-items:center;gap:12px;margin:6px 2px -4px;
  font-size:9.5px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;
  color:var(--srvx-dim)
}
#page-server.dm-srvx .dm-srvx-head::after{
  content:"";flex:1;height:1px;
  background:linear-gradient(90deg,color-mix(in srgb,var(--srvx-dim) 32%,transparent),transparent)
}

/* ── CPU temperature ──────────────────────────────────────────────────── */
#page-server.dm-srvx .srv-temp-card{
  gap:18px!important;padding:20px!important;margin-bottom:0!important;border:0!important;
  border-radius:var(--srvx-r)!important;background:var(--srvx-surface)!important;
  box-shadow:var(--srvx-shadow)!important;align-items:center!important
}
#page-server.dm-srvx .srv-temp-ring{width:112px!important;height:112px!important}
#page-server.dm-srvx .srv-temp-ring svg{width:100%!important;height:100%!important}
/* only the track: #srv-temp-circle keeps the stroke the legacy loop writes */
#page-server.dm-srvx .srv-temp-ring circle:not([id]){stroke:var(--srvx-surface-2)!important;stroke-width:8!important}
#page-server.dm-srvx #srv-temp-circle{stroke-width:8!important}
#page-server.dm-srvx .srv-temp-num{font-size:29px!important;font-weight:300!important;letter-spacing:-.04em!important}
#page-server.dm-srvx .srv-temp-unit{font-size:10px!important;letter-spacing:.12em!important;margin-top:2px!important}
#page-server.dm-srvx .srv-temp-title{font-size:9.5px!important;letter-spacing:.18em!important;margin-bottom:8px!important}
/* the legacy line stays the owner of the wording; the badge shows it */
#page-server.dm-srvx .srv-temp-status{display:none!important}
#page-server.dm-srvx .dm-srvx-temp-badge{
  display:inline-flex;align-items:center;gap:8px;padding:6px 13px 6px 10px;border-radius:999px;
  background:var(--srvx-surface-2);font-size:13px;font-weight:800;color:var(--srvx-text)
}
#page-server.dm-srvx .dm-srvx-temp-dot{width:9px;height:9px;border-radius:50%;background:#94a3b8}
#page-server.dm-srvx [data-dm-srvx-temp="ok"] .dm-srvx-temp-dot{background:#10b981;box-shadow:0 0 0 4px rgba(16,185,129,.16)}
#page-server.dm-srvx [data-dm-srvx-temp="warm"] .dm-srvx-temp-dot{background:#f59e0b;box-shadow:0 0 0 4px rgba(245,158,11,.18)}
#page-server.dm-srvx [data-dm-srvx-temp="hot"] .dm-srvx-temp-dot{background:#ef4444;box-shadow:0 0 0 4px rgba(239,68,68,.2)}
#page-server.dm-srvx .srv-temp-sublbl{margin-top:8px!important;font-size:10px!important;letter-spacing:.04em!important}
#page-server.dm-srvx .dm-srvx-scale{margin-top:12px;display:grid;gap:5px}
#page-server.dm-srvx .dm-srvx-scale-track{
  position:relative;height:7px;border-radius:99px;
  background:linear-gradient(90deg,#38bdf8 0%,#34d399 34%,#fbbf24 68%,#ef4444 100%);
  opacity:.85
}
#page-server.dm-srvx .dm-srvx-scale-limit{
  position:absolute;left:68.75%;top:-3px;bottom:-3px;width:2px;border-radius:2px;
  background:var(--srvx-surface);opacity:.85
}
#page-server.dm-srvx .dm-srvx-scale-pin{
  position:absolute;top:50%;left:var(--dm-srvx-temp,0%);width:14px;height:14px;margin:-7px 0 0 -7px;
  border-radius:50%;background:var(--srvx-surface);border:3px solid var(--srvx-text);
  box-shadow:0 4px 10px -3px rgba(10,26,44,.6);
  /* Un secondo e un decimo di «left» animato era la piu' lunga delle tre,
     e finiva per sovrapporsi a tutte e due le altre. */
  transition:left .34s cubic-bezier(.2,.8,.25,1)
}
#page-server.dm-srvx .dm-srvx-scale-ends{
  position:relative;display:flex;justify-content:space-between;font-size:9px;font-weight:800;
  letter-spacing:.08em;color:var(--srvx-dim);text-transform:uppercase
}
#page-server.dm-srvx .dm-srvx-scale-mark{
  position:absolute;left:68.75%;transform:translateX(-50%);white-space:nowrap;opacity:.75
}

/* ── telemetry ────────────────────────────────────────────────────────── */
#page-server.dm-srvx .srv-tel-grid{
  grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important;margin-bottom:0!important;
  perspective:800px
}
#page-server.dm-srvx .srv-tel-card{
  padding:15px 15px 18px!important;border:0!important;border-radius:var(--srvx-r-s)!important;
  background:var(--srvx-surface)!important;box-shadow:var(--srvx-shadow-s)!important;gap:8px!important;
  transition:transform .35s cubic-bezier(.2,.8,.25,1),box-shadow .35s ease!important
}
#page-server.dm-srvx .srv-tel-card::before{
  width:120px!important;height:120px!important;
  background:radial-gradient(circle at top right,rgba(var(--accent-rgb,14,165,233),.14) 0%,transparent 68%)!important
}
#page-server.dm-srvx .srv-tel-card:hover{
  transform:translateY(-4px) rotateX(6deg)!important;
  box-shadow:0 26px 38px -22px rgba(10,26,44,.62)!important
}
#page-server.dm-srvx .srv-tel-icon{
  width:30px!important;height:30px!important;border-radius:10px!important;font-size:0!important;
  background:rgba(var(--accent-rgb,14,165,233),.13)!important;border:0!important;
  color:rgb(var(--accent-rgb,14,165,233))!important
}
#page-server.dm-srvx .srv-tel-lbl{font-size:9.5px!important;letter-spacing:.12em!important}
#page-server.dm-srvx .srv-tel-val{font-size:24px!important;letter-spacing:-.02em!important}
#page-server.dm-srvx .srv-tel-sub{font-size:9.5px!important;color:var(--srvx-dim)!important}
/* download and upload run their own stream along the foot of the tile */
#page-server.dm-srvx .dm-srvx-stream{
  position:absolute;left:15px;right:15px;bottom:11px;height:2px;border-radius:2px;overflow:hidden;
  background:rgba(var(--accent-rgb,14,165,233),.14)
}
#page-server.dm-srvx .dm-srvx-stream::after{
  content:"";position:absolute;top:0;bottom:0;left:0;width:52%;
  background:linear-gradient(90deg,transparent,rgb(var(--accent-rgb,14,165,233)),transparent);
  opacity:.75
}
#page-server.dm-srvx [data-dm-srvx-flow="in"] .dm-srvx-stream::after{animation:dmSrvxFlowIn 2.6s linear infinite}
#page-server.dm-srvx [data-dm-srvx-flow="out"] .dm-srvx-stream::after{animation:dmSrvxFlowOut 2.6s linear infinite}

/* ── connectivity and inverter ────────────────────────────────────────── */
#page-server.dm-srvx .srv-status-grid{gap:12px!important}
#page-server.dm-srvx .srv-status-card{
  padding:15px 17px!important;border:0!important;border-radius:var(--srvx-r-s)!important;
  background:var(--srvx-surface)!important;box-shadow:var(--srvx-shadow-s)!important;gap:12px!important
}
#page-server.dm-srvx .srv-status-card:hover{transform:translateY(-3px)!important;box-shadow:0 22px 34px -22px rgba(10,26,44,.6)!important}
#page-server.dm-srvx .dm-srvx-status-ico{
  width:36px;height:36px;border-radius:13px;display:grid;place-items:center;flex:0 0 auto;
  background:var(--srvx-surface-2);color:var(--srvx-dim)
}
#page-server.dm-srvx .srv-status-left{flex:1;min-width:0}
#page-server.dm-srvx .srv-status-lbl{font-size:9.5px!important;letter-spacing:.12em!important}
#page-server.dm-srvx .srv-status-val{font-size:19px!important}
#page-server.dm-srvx .srv-status-badge{padding:7px 13px!important;border-radius:999px!important;border:0!important}
#page-server.dm-srvx .srv-status-badge.online{background:rgba(16,185,129,.13)!important}
#page-server.dm-srvx .srv-status-badge.offline{background:rgba(239,68,68,.13)!important}
#page-server.dm-srvx .srv-status-indicator{width:7px;height:7px;border-radius:50%}
#page-server.dm-srvx .srv-status-card:has(.srv-status-badge.online) .dm-srvx-status-ico{
  background:rgba(16,185,129,.13);color:#059669
}

@keyframes dmSrvxSpin{to{transform:rotate(360deg)}}
@keyframes dmSrvxBlink{0%,44%{opacity:.25}50%,58%{opacity:1}64%,100%{opacity:.25}}
@keyframes dmSrvxFlowIn{from{transform:translateX(-100%)}to{transform:translateX(192%)}}
@keyframes dmSrvxFlowOut{from{transform:translateX(192%)}to{transform:translateX(-100%)}}

/* ── responsive ───────────────────────────────────────────────────────── */
@media(max-width:900px){
  #page-server.dm-srvx .srv-hero-metrics{--srvx-gap:70px;--srvx-bar-w:46px;--srvx-bar-d:46px}
  #page-server.dm-srvx .dm-srvx-machine{--w:160px;--d:104px}
  #page-server.dm-srvx .srv-hero-metrics .srv-metric{left:calc(200px + var(--dm-srvx-slot,0) * var(--srvx-gap))}
}
@media(max-width:820px){
  #page-server.dm-srvx .dm-srvx-shell{grid-template-columns:minmax(0,1fr)}
  #page-server.dm-srvx .dm-srvx-head,
  #page-server.dm-srvx .srv-temp-card,
  #page-server.dm-srvx .srv-tel-grid{grid-column:1 / -1!important;grid-row:auto!important}
}
@media(max-width:620px){
  #page-server.dm-srvx{--srvx-r:22px;--srvx-r-s:17px}
  #page-server.dm-srvx .srv-hero{padding:16px 14px 18px!important;perspective:900px}
  #page-server.dm-srvx .srv-hero-metrics{
    --srvx-scene-h:250px;--srvx-gap:clamp(52px,17vw,68px);--srvx-bar-w:40px;--srvx-bar-d:40px;
    transform:rotateX(-18deg) rotateY(-15deg)
  }
  #page-server.dm-srvx .dm-srvx-machine{--w:126px;--h:36px;--d:84px;left:2px;bottom:46px}
  #page-server.dm-srvx .dm-srvx-panel{gap:7px;padding:0 11px}
  #page-server.dm-srvx .dm-srvx-slot{width:34px;height:5px}
  #page-server.dm-srvx .srv-hero-metrics .srv-metric{
    bottom:46px;left:calc(148px + var(--dm-srvx-slot,0) * var(--srvx-gap))
  }
  #page-server.dm-srvx .srv-metric-top{width:86px;margin:12px 0 0 -43px;gap:5px!important}
  #page-server.dm-srvx .srv-metric>div:not(.srv-metric-top):not(.dm-srvx-bar):not(.srv-metric-bar){
    width:86px;margin:0 0 10px -43px
  }
  #page-server.dm-srvx .srv-metric-val{font-size:20px!important}
  #page-server.dm-srvx .srv-metric-lbl{font-size:9px!important;letter-spacing:.1em!important}
  #page-server.dm-srvx .srv-hero-top{margin-bottom:2px!important;flex-direction:row!important;align-items:center!important;gap:10px!important}
  #page-server.dm-srvx .srv-hero-pill{padding:6px 11px!important;font-size:10px!important;letter-spacing:.08em!important;flex-shrink:0!important}
  #page-server.dm-srvx .srv-hero-brand{min-width:0!important}
  #page-server.dm-srvx .srv-hero-title,
  #page-server.dm-srvx .srv-hero-sub{
    white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important
  }
  #page-server.dm-srvx .dm-srvx-trace-svg{height:42px}
  #page-server.dm-srvx .srv-temp-card{
    flex-direction:row!important;text-align:left!important;gap:14px!important;padding:16px!important
  }
  #page-server.dm-srvx .srv-temp-ring{width:92px!important;height:92px!important}
  #page-server.dm-srvx .srv-temp-num{font-size:24px!important}
  #page-server.dm-srvx .dm-srvx-temp-badge{font-size:12px!important;padding:5px 11px 5px 9px!important}
  #page-server.dm-srvx .dm-srvx-scale-ends{font-size:8px!important}
  #page-server.dm-srvx .srv-tel-val{font-size:21px!important}
  #page-server.dm-srvx .srv-status-grid{grid-template-columns:1fr!important}
}

/* ── dark theme ───────────────────────────────────────────────────────── */
html[data-theme="dark"] #page-server.dm-srvx{
  --srvx-shadow:0 22px 40px -26px rgba(0,0,0,.78),0 2px 6px -3px rgba(0,0,0,.5);
  --srvx-shadow-s:0 16px 30px -24px rgba(0,0,0,.72),0 2px 5px -3px rgba(0,0,0,.45);
  --srvx-live:#34d399;--srvx-live-rgb:52,211,153;
  --srvx-hero-bg:linear-gradient(170deg,#1c2842 0%,#111a2c 54%,#0a111e 100%);
  --srvx-hero-text:#f2f6ff;
  --srvx-hero-dim:rgba(198,214,240,.74);
  --srvx-hero-line:rgba(255,255,255,.1);
  --srvx-hero-shadow:0 28px 48px -28px rgba(0,0,0,.85),0 2px 6px -3px rgba(0,0,0,.5);
  --srvx-hero-inset:inset 0 1px 0 rgba(255,255,255,.06);
  --srvx-floor:rgba(148,197,255,.08);
  --srvx-floor-line:rgba(148,197,255,.09);
  --srvx-drop:rgba(0,0,0,.5);
  --srvx-case:#33415c;--srvx-case-top:#4a5c7e;--srvx-case-side:#1d2740;
  --srvx-case-front:#28344c;--srvx-case-edge:rgba(214,232,255,.22);
  --srvx-ink:rgba(198,224,255,.4);--srvx-vane:rgba(198,224,255,.28)
}
html[data-theme="dark"] #page-server.dm-srvx[data-dm-srv-net="off"]{--srvx-live:#f87171;--srvx-live-rgb:248,113,113}
html[data-theme="dark"] #page-server.dm-srvx .dm-srvx-scale-pin{border-color:#dbe6f7!important}
html[data-theme="dark"] #page-server.dm-srvx .dm-srvx-status-ico{background:rgba(255,255,255,.06)}

/* ── motion ───────────────────────────────────────────────────────────── */
@media (prefers-reduced-motion:reduce){
  #page-server.dm-srvx *,#page-server.dm-srvx *::before,#page-server.dm-srvx *::after{
    animation:none!important;transition:none!important
  }
}
`;
}
if (doc?.readyState === "loading") {
  doc.addEventListener("DOMContentLoaded", installMinipcShowcaseSection, { once: true });
} else {
  senzaCadere(installMinipcShowcaseSection);
}

// src/sections/temperature-section.js
root.__DM_20260815C__ = true;
var KEY10 = "__DASHBOARDMODERN_TEMPERATURE_SECTION__";
var state11 = root[KEY10] ||= {
  installed: false,
  listeners: false,
  storeUnsubscribe: null,
  signature: ""
};
root.__DM_FIX_20260815A__ = true;
function glyph(icon2) {
  return directEmoji(icon2) || roomGlyph(icon2);
}
function rooms() {
  const values = section("rooms", []);
  return Array.isArray(values) ? values : [];
}
function roomEntries() {
  const voci = [];
  for (const room of rooms()) {
    const entries = temperatureEntries(room).filter((entry) => clean(entry.temp));
    for (const entry of entries) voci.push({ room, entry, quante: entries.length });
  }
  return primaLeStanzeDiCasa(voci, (voce) => voce.room);
}
function eventEntityIds2(event) {
  const values = event?.detail?.entity_ids || [event?.detail?.entity_id];
  return new Set((Array.isArray(values) ? values : [values]).map(clean).filter(Boolean));
}
function temperatureEntityIds() {
  const ids = /* @__PURE__ */ new Set();
  roomEntries().forEach((voce) => {
    const temperature = clean(voce.entry.temp);
    const humidity = entryHumidity(voce.entry);
    if (temperature) ids.add(temperature);
    if (humidity) ids.add(humidity);
  });
  return ids;
}
function stateChangeAffectsTemperature(event) {
  const changed = eventEntityIds2(event);
  if (!changed.size) return false;
  const configured = temperatureEntityIds();
  return [...changed].some((id) => configured.has(id));
}
function exactState(entity) {
  return allStates()[clean(entity)] || null;
}
function numericState2(entity) {
  const value = Number.parseFloat(exactState(entity)?.state);
  return Number.isFinite(value) ? value : null;
}
function comfortLabel(temperature) {
  if (temperature == null) return t("Non disponibile", "Unavailable");
  if (temperature < 18) return t("Freddo", "Cold");
  if (temperature > 26) return t("Caldo", "Hot");
  return "Comfort";
}
function scriviIlCartellino(badge, room, temperature) {
  if (!badge) return false;
  const fuori = stanzaAllAperto(room);
  const label = fuori ? t("All'aperto", "Outdoors") : comfortLabel(temperature);
  badge.textContent = comfortBadgeText(label);
  badge.title = label;
  badge.setAttribute("aria-label", label);
  badge.dataset.comfort = fuori ? "all-aperto" : label.toLowerCase().replaceAll(" ", "-");
  const card = badge.closest?.(".temp-card");
  if (card) {
    if (fuori) card.dataset.dmFuori = "true";
    else delete card.dataset.dmFuori;
  }
  return true;
}
function separatoreAllAperto() {
  const riga2 = doc.createElement("div");
  riga2.className = "dm-temp-fuori-sep";
  riga2.dataset.dmTempFuoriSep = "true";
  const titolo = makeText("dm-temp-fuori-titolo", `🌿 ${t("All'aperto", "Outdoors")}`);
  const nota = makeText(
    "dm-temp-fuori-nota",
    t(
      "Si leggono e basta: non contano nella media della casa",
      "Read-only: they do not count in the home average"
    )
  );
  riga2.append(titolo, nota);
  return riga2;
}
function safeId(entity) {
  return clean(entity).replace(/[.\-]/g, "_");
}
var entryHumidity = (entry) => humidityEntry(entry);
function cardTitle(voce) {
  const base = clean(voce.room.name) || t("Stanza", "Room");
  if (voce.quante <= 1) return base;
  const nome = clean(voce.entry.name) || clean(exactState(voce.entry.temp)?.attributes?.friendly_name);
  if (!nome || nome.toLowerCase() === base.toLowerCase()) return base;
  return `${base} · ${nome}`;
}
function cardSignature(values = roomEntries()) {
  return values.map(
    (voce) => [
      clean(voce.room.id),
      clean(voce.entry.id),
      clean(voce.room.name),
      clean(voce.entry.name),
      clean(voce.room.icon),
      clean(voce.room.floor),
      clean(voce.entry.temp),
      entryHumidity(voce.entry),
      stanzaAllAperto(voce.room) ? "fuori" : ""
    ].join("|")
  ).join(";");
}
function makeText(className, value) {
  const node = doc.createElement("span");
  node.className = className;
  node.textContent = value;
  return node;
}
function openHistory(event, entity, name) {
  if (!entity) return;
  root.apriStorico?.(event, entity, name);
}
function createTemperatureCard(voce) {
  const { room, entry } = voce;
  const temperature = clean(entry.temp);
  const humidity = entryHumidity(entry);
  const tid = safeId(temperature);
  const hid = safeId(humidity);
  const card = doc.createElement("article");
  card.className = "temp-card cp-card dm-temperature-card";
  card.dataset.roomId = clean(room.id);
  card.dataset.temperatureId = clean(entry.id) || "primary";
  card.dataset.dmTemperatureCanonical = "true";
  card.style.setProperty("--cp-rgb", "148, 163, 184");
  card.addEventListener("click", (event) => openHistory(event, temperature, cardTitle(voce)));
  const header = doc.createElement("div");
  header.className = "cp-header temp-card-header";
  const title = doc.createElement("div");
  title.className = "cp-title-wrap";
  const icon2 = doc.createElement("div");
  icon2.className = "cp-icon temp-room-icon";
  icon2.dataset.roomIcon = clean(room.icon || "mdi:home");
  icon2.append(makeText("dm-temperature-icon-fallback", glyph(room.icon)));
  const name = doc.createElement("div");
  name.className = "cp-name temp-room-name";
  name.textContent = cardTitle(voce);
  title.append(icon2, name);
  const badge = doc.createElement("div");
  badge.className = "cp-badge temp-comfort-badge";
  badge.id = `tc_${tid}`;
  header.append(title, badge);
  const body = doc.createElement("div");
  body.className = "cp-body temp-card-body";
  const current = doc.createElement("div");
  current.className = "cp-temp-current-wrap";
  const labels = temperatureCardLabels(room, entry);
  current.append(
    makeText("cp-temp-current-lbl", labels.temperature),
    makeText("cp-temp-current temp-value", "—")
  );
  current.lastElementChild.id = `tv_${tid}`;
  if (humidity) {
    const humidityBox = doc.createElement("div");
    humidityBox.className = "cp-temp-target";
    humidityBox.append(
      makeText("lbl", `💧 ${labels.humidity}`),
      makeText("val temp-hum-val", "—%")
    );
    humidityBox.lastElementChild.id = `hv_${hid}`;
    humidityBox.addEventListener("click", (event) => {
      event.stopPropagation();
      openHistory(event, humidity, `${cardTitle(voce)} ${t("Umidità", "Humidity")}`);
    });
    body.append(current, humidityBox);
  } else {
    body.append(current);
  }
  card.append(header, body);
  return card;
}
function updateCard(card, voce) {
  if (!card || !voce) return;
  const { room, entry } = voce;
  const temperature = numericState2(entry.temp);
  const humidity = numericState2(entryHumidity(entry));
  const value = card.querySelector(".temp-value");
  const humidityValue = card.querySelector(".temp-hum-val");
  const comfort = card.querySelector(".temp-comfort-badge");
  const icon2 = card.querySelector(".cp-icon,.temp-room-icon");
  const name = card.querySelector(".cp-name,.temp-room-name");
  if (value) value.textContent = temperature == null ? "—" : temperature.toFixed(1);
  if (humidityValue)
    humidityValue.textContent = humidity == null ? "—%" : `${humidity.toFixed(0)}%`;
  applyTemperatureReading(card, temperature, humidity);
  scriviIlCartellino(comfort, room, temperature);
  if (icon2) {
    icon2.dataset.roomIcon = clean(room.icon || "mdi:home");
    const fallback = icon2.querySelector(".dm-temperature-icon-fallback") || makeText("dm-temperature-icon-fallback", "");
    fallback.textContent = glyph(room.icon);
    if (!fallback.parentElement) icon2.replaceChildren(fallback);
  }
  if (name) name.textContent = cardTitle(voce);
}
function vocePerCard(values, card) {
  return values.find(
    (voce) => clean(voce.room.id) === clean(card.dataset.roomId) && (clean(voce.entry.id) || "primary") === (clean(card.dataset.temperatureId) || "primary")
  );
}
function normalizeTemperatureCards() {
  const grid = doc?.getElementById("temp-grid");
  if (!grid) return false;
  const values = roomEntries();
  for (const card of grid.querySelectorAll(".temp-card[data-room-id]")) {
    const voce = vocePerCard(values, card);
    if (voce) updateCard(card, voce);
  }
  return values.length > 0;
}
function renderTemperatureCards({ force = false } = {}) {
  const grid = doc?.getElementById("temp-grid");
  if (!grid) return false;
  const values = roomEntries();
  const signature = cardSignature(values);
  if (!force && signature === state11.signature && grid.querySelectorAll(".temp-card[data-dm-temperature-canonical='true']").length === values.length) {
    normalizeTemperatureCards();
    return values.length > 0;
  }
  state11.signature = signature;
  if (!values.length) {
    const empty = doc.createElement("div");
    empty.className = "dm-temperature-empty";
    empty.textContent = t("Nessuna stanza ha ancora un sensore temperatura configurato.", "No room has a temperature sensor configured yet.");
    grid.replaceChildren(empty);
    return false;
  }
  const cards = [];
  for (const voce of values) {
    const card = createTemperatureCard(voce);
    updateCard(card, voce);
    if (stanzaAllAperto(voce.room) && !cards.some((nodo) => nodo.dataset?.dmTempFuoriSep))
      cards.push(separatoreAllAperto());
    cards.push(card);
  }
  grid.replaceChildren(...cards);
  grid.dataset.dmTemperatureRenderer = "canonical";
  return true;
}
function temperatureEditMode(form) {
  const title = clean(
    form?.querySelector("[data-temperature-form-title]")?.textContent
  ).toLowerCase();
  return /^(modifica|edit)\b/.test(title);
}
function syncEditRoomPresentation(form, roomId) {
  const room = rooms().find((item) => clean(item.id) === clean(roomId));
  const floor = form?.querySelector("[data-temperature-floor]");
  const icon2 = form?.querySelector("#dm-temperature-icon");
  if (floor) floor.textContent = room?.floor ? `🏢 ${room.floor}` : "";
  if (icon2) icon2.value = clean(room?.icon || "mdi:thermometer");
}
function resetTemperatureReassignment(form) {
  if (!form) return;
  delete form.dataset.dmOriginalRoom;
  const select = form.querySelector("#dm-temperature-room");
  if (select) delete select.dataset.dmTemperatureRoomEditable;
}
function bindTemperatureRoomReassignment(form) {
  const select = form?.querySelector("#dm-temperature-room");
  if (!select) return false;
  if (temperatureEditMode(form)) {
    form.dataset.dmOriginalRoom ||= clean(select.value);
    select.disabled = false;
    select.dataset.dmTemperatureRoomEditable = "true";
  } else if (form.dataset.dmOriginalRoom) {
    resetTemperatureReassignment(form);
  }
  if (select.dataset.dmTemperatureReassignBound !== "true") {
    select.dataset.dmTemperatureReassignBound = "true";
    select.addEventListener(
      "change",
      (event) => {
        if (!form.dataset.dmOriginalRoom) return;
        event.stopImmediatePropagation();
        syncEditRoomPresentation(form, select.value);
      },
      true
    );
  }
  if (form.dataset.dmTemperatureReassignSubmit !== "true") {
    form.dataset.dmTemperatureReassignSubmit = "true";
    form.addEventListener(
      "submit",
      async (event) => {
        const originalId = clean(form.dataset.dmOriginalRoom);
        if (!originalId) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const targetId = clean(select.value);
        const temp = clean(form.querySelector("#ed-pl-temp")?.value);
        const hum = clean(form.querySelector("#dm-humidity-new")?.value);
        if (!targetId || !temp.includes(".")) {
          root.alert?.(
            t("Seleziona una stanza e un'entità temperatura valida.", "Select a room and a valid temperature entity.")
          );
          return;
        }
        const store2 = dashboardStore();
        const currentRooms = store2?.getSection?.("rooms") || [];
        const target = currentRooms.find((room) => clean(room.id) === targetId);
        if (!target) return;
        const conflict = targetId !== originalId && (clean(target.temp) || clean(target.hum));
        if (conflict) {
          root.alert?.(
            t("La stanza selezionata ha già sensori temperatura configurati.", "The selected room already has temperature sensors configured.")
          );
          return;
        }
        const next = currentRooms.map((room) => {
          const id = clean(room.id);
          if (id === originalId && originalId !== targetId) return { ...room, temp: "", hum: "" };
          if (id === targetId) return { ...room, temp, hum };
          return room;
        });
        try {
          await store2?.replaceSection?.("rooms", next);
          resetTemperatureReassignment(form);
          state11.signature = "";
          renderTemperatureCards({ force: true });
          root.setTimeout?.(() => root.editorSwitch?.("sez7"), 0);
        } catch (error) {
          root.console?.error?.("[DashboardModern] temperature room reassignment", error);
        }
      },
      true
    );
  }
  return true;
}
function normalizeTemperatureConfiguredRows() {
  const values = rooms();
  let normalized = false;
  doc?.querySelectorAll?.("#editor-modal [data-temperature-room][data-room-id]").forEach((row) => {
    const room = values.find((item) => clean(item?.id) === clean(row.dataset.roomId));
    const name = clean(room?.name) || clean(row.dataset.roomName) || clean(row.dataset.roomId) || t("Stanza", "Room");
    let main = row.querySelector(".ed-row-main");
    if (!main) {
      main = doc.createElement("div");
      main.className = "ed-row-main";
      row.querySelector(".dm-temperature-card-icon")?.after(main);
      if (!main.parentElement) row.prepend(main);
    }
    let primary = main.querySelector(".ed-row-new");
    if (!primary) {
      primary = doc.createElement("div");
      primary.className = "ed-row-new";
      main.prepend(primary);
    }
    let secondary = main.querySelector(".ed-row-old");
    if (!secondary) {
      secondary = doc.createElement("div");
      secondary.className = "ed-row-old";
      main.append(secondary);
    }
    primary.textContent = name;
    primary.title = name;
    normalized = true;
    if (room) {
      const sensors = [clean(room.temp), clean(room.hum)].filter(Boolean).join(" · ");
      if (sensors) {
        secondary.textContent = sensors;
        secondary.title = sensors;
      }
    }
    row.dataset.dmTemperatureNameVisible = "true";
  });
  return normalized;
}
function normalizeTemperatureEditor() {
  normalizeTemperatureConfiguredRows();
  const form = doc?.querySelector("#editor-modal [data-temperature-form]");
  if (!form) return false;
  const intro = form.parentElement?.querySelector("[data-temperature-editor]");
  if (intro) {
    intro.textContent = t("Seleziona una stanza esistente e associa i sensori di temperatura e umidità. In modifica puoi anche spostare i sensori in un'altra stanza. Nome e icona si modificano in Stanze.", "Select an existing room and associate its temperature and humidity sensors. You can also move the sensors to another room while editing. Edit room name and icon in Rooms.");
  }
  const iconInput = form.querySelector("#dm-temperature-icon");
  if (iconInput) {
    iconInput.type = "hidden";
    iconInput.hidden = true;
    const label = iconInput.closest("label.ed-slot");
    if (label && label !== form) {
      iconInput.remove();
      label.remove();
      form.append(iconInput);
    } else {
      iconInput.closest("[data-icon-field]")?.remove();
      form.append(iconInput);
    }
    const sync2 = () => {
      const roomId = clean(form.querySelector("#dm-temperature-room")?.value);
      const room = rooms().find((item) => clean(item.id) === roomId);
      iconInput.value = clean(room?.icon || "mdi:thermometer");
    };
    if (form.dataset.dmTemperatureIconBound !== "true") {
      form.dataset.dmTemperatureIconBound = "true";
      form.querySelector("#dm-temperature-room")?.addEventListener("change", sync2);
      form.addEventListener("submit", sync2, true);
    }
    sync2();
  }
  bindTemperatureRoomReassignment(form);
  return true;
}
function installRenderOwner(name) {
  const current = root[name];
  if (current?.__dmCanonicalTemperatureOwner) return false;
  function canonicalTemperatureRender() {
    return renderTemperatureCards();
  }
  canonicalTemperatureRender.__dmCanonicalTemperatureOwner = true;
  canonicalTemperatureRender.__dmPrevious = current;
  root[name] = canonicalTemperatureRender;
  return true;
}
function installEditorNormalizerOwner() {
  const current = root.editorSwitch;
  if (typeof current !== "function" || current.__dmCanonicalTemperatureEditor) return false;
  function canonicalTemperatureEditorSwitch(...args) {
    const result = current.apply(this, args);
    normalizeTemperatureEditor();
    return result;
  }
  canonicalTemperatureEditorSwitch.__dmCanonicalTemperatureEditor = true;
  canonicalTemperatureEditorSwitch.__dmPrevious = current;
  root.editorSwitch = canonicalTemperatureEditorSwitch;
  return true;
}
function installOwners2() {
  installRenderOwner("buildTempCards");
  installRenderOwner("renderTemperature");
  installEditorNormalizerOwner();
}
function subscribeStore() {
  if (state11.storeUnsubscribe) return;
  const store2 = dashboardStore();
  if (typeof store2?.subscribe !== "function") return;
  state11.storeUnsubscribe = store2.subscribe((change) => {
    if (change?.section !== "rooms" && change?.section !== "snapshot") return;
    state11.signature = "";
    renderTemperatureCards({ force: true });
    root.queueMicrotask?.(normalizeTemperatureConfiguredRows);
  });
}
function installStyles6() {
  installStyle(
    "dm-temperature-section-style",
    `
    /* One surface token for the whole card: --ha-card-background only exists
       inside Home Assistant, so every mix has to fall back to the dashboard own
       --card-bg, or the card paints white under light text in dark theme. */
    #page-temp #temp-grid,.temp-grid{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(268px,100%),332px))!important;justify-content:start!important;align-items:start!important;gap:16px!important;width:100%!important;margin:16px 0 0!important;padding:0 18px 28px!important}
    #page-temp .temp-card,#temp-grid .temp-card{--dm-temp-surface:var(--ha-card-background,var(--card-bg,#fff));--dm-temp-accent:100,116,139;position:relative!important;display:grid!important;grid-template-columns:minmax(0,1fr)!important;box-sizing:border-box!important;aspect-ratio:auto!important;width:100%!important;max-width:332px!important;min-height:132px!important;margin:0!important;padding:15px 16px 18px 19px!important;border:1px solid color-mix(in srgb,rgb(var(--dm-temp-accent)) 17%,var(--card-border,var(--divider-color,#e2e8f0)))!important;border-radius:22px!important;gap:13px!important;overflow:hidden!important;background:radial-gradient(118% 82% at 100% 0%,color-mix(in srgb,rgb(var(--dm-temp-accent)) 9%,transparent) 0%,transparent 64%),linear-gradient(180deg,var(--dm-temp-surface) 0%,color-mix(in srgb,rgb(var(--dm-temp-accent)) 3.5%,var(--dm-temp-surface)) 100%)!important;box-shadow:0 14px 30px -18px color-mix(in srgb,rgb(var(--dm-temp-accent)) 34%,rgba(15,23,42,.3))!important;transition:transform .16s ease,box-shadow .16s ease!important}
    /* The comfort state colours the whole tile, so a room reads at a glance. */
    #temp-grid .temp-card:has(.temp-comfort-badge[data-comfort="freddo"]),#temp-grid .temp-card:has(.temp-comfort-badge[data-comfort="cold"]){--dm-temp-accent:14,165,233}
    #temp-grid .temp-card:has(.temp-comfort-badge[data-comfort="comfort"]){--dm-temp-accent:16,185,129}
    #temp-grid .temp-card:has(.temp-comfort-badge[data-comfort="caldo"]),#temp-grid .temp-card:has(.temp-comfort-badge[data-comfort="hot"]){--dm-temp-accent:239,68,68}
    @media(hover:hover) and (pointer:fine){#temp-grid .temp-card:hover{transform:translateY(-2px)!important;box-shadow:0 20px 38px -18px color-mix(in srgb,rgb(var(--dm-temp-accent)) 52%,rgba(15,23,42,.34))!important}}
    #page-temp .temp-card::before,#temp-grid .temp-card::before{content:""!important;position:absolute!important;inset:0 auto 0 0!important;width:4px!important;background:linear-gradient(180deg,rgb(var(--dm-temp-accent)),color-mix(in srgb,rgb(var(--dm-temp-accent)) 28%,transparent))!important;opacity:.92!important}
    /* The comfort scale at the foot of the card: cold to hot from left to right,
       with the reading punched out of it as a notch. It is drawn from the
       --dm-temp-pos variable the updaters set, so no renderer grows markup. */
    #temp-grid .temp-card::after{content:""!important;position:absolute!important;inset:auto 0 0 4px!important;height:5px!important;background-image:linear-gradient(90deg,transparent calc(var(--dm-temp-pos,50) * 1% - 1px),color-mix(in srgb,var(--text,#0f172a) 62%,transparent) calc(var(--dm-temp-pos,50) * 1% - 1px) calc(var(--dm-temp-pos,50) * 1% + 1px),transparent calc(var(--dm-temp-pos,50) * 1% + 1px)),linear-gradient(90deg,transparent calc(var(--dm-temp-pos,50) * 1% - 3.5px),var(--dm-temp-surface) calc(var(--dm-temp-pos,50) * 1% - 3.5px) calc(var(--dm-temp-pos,50) * 1% + 3.5px),transparent calc(var(--dm-temp-pos,50) * 1% + 3.5px)),linear-gradient(90deg,rgb(14,165,233) 0%,rgb(16,185,129) 40%,rgb(250,204,21) 62%,rgb(239,68,68) 100%)!important;opacity:.82!important}
    #temp-grid .temp-card[data-dm-reading="off"]::after{background-image:linear-gradient(90deg,color-mix(in srgb,var(--text-dim,#64748b) 22%,transparent),transparent)!important;opacity:.5!important}
    #page-temp .temp-card-header,#temp-grid .temp-card-header{display:flex!important;min-width:0!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;min-height:40px!important;margin:0!important;padding:0!important}
    #page-temp .cp-title-wrap,#temp-grid .cp-title-wrap{display:flex!important;align-items:center!important;gap:10px!important;min-width:0!important;flex:1 1 0!important}
    #page-temp .cp-icon,#temp-grid .cp-icon{display:grid!important;place-items:center!important;flex:0 0 40px!important;width:40px!important;height:40px!important;margin:0!important;border:1px solid color-mix(in srgb,rgb(var(--dm-temp-accent)) 24%,transparent)!important;border-radius:14px!important;background:color-mix(in srgb,rgb(var(--dm-temp-accent)) 12%,var(--dm-temp-surface))!important;box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 20%,transparent)!important;font-family:Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif!important}
    #page-temp .cp-name,#temp-grid .cp-name{flex:1 1 0!important;min-width:0!important;margin:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;font-size:15.5px!important;font-weight:850!important;letter-spacing:-.2px!important;line-height:1.15!important;color:var(--text,#0f172a)!important}
    /* «width» e' nell'elenco perche' il foglio vecchio la scrive.
       Questa pastiglia era un cerchietto con dentro un'emoji — «width:28px», e
       «24px» sul telefono — e adesso e' una parola: «Comfort», «Freddo»,
       «Non disponibile». La riga qui sotto rifa' tutto il resto con
       «!important», compreso «max-width:none», ma la larghezza vecchia era
       rimasta: la pastiglia restava quella del cerchietto, tirata a 58 dal
       «min-width», e la parola dentro veniva tagliata a meta'. Misurato a 390
       punti: 61 pixel di scritta in 56. */
    #page-temp .temp-comfort-badge,#temp-grid .temp-comfort-badge{position:static!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:0 0 auto!important;width:auto!important;min-width:58px!important;max-width:none!important;min-height:24px!important;padding:4px 9px!important;border:1px solid color-mix(in srgb,currentColor 22%,transparent)!important;border-radius:999px!important;font-size:8.5px!important;font-weight:900!important;letter-spacing:.06em!important;line-height:1!important;white-space:nowrap!important;overflow:hidden!important;transform:none!important;box-shadow:none!important}
    #temp-grid .temp-comfort-badge[data-comfort="freddo"],#temp-grid .temp-comfort-badge[data-comfort="cold"]{background:color-mix(in srgb,var(--info-color,#0ea5e9) 16%,var(--dm-temp-surface))!important;color:color-mix(in srgb,var(--info-color,#0ea5e9) 72%,var(--text,#0f172a))!important}
    #temp-grid .temp-comfort-badge[data-comfort="comfort"]{background:color-mix(in srgb,var(--success-color,#10b981) 16%,var(--dm-temp-surface))!important;color:color-mix(in srgb,var(--success-color,#10b981) 70%,var(--text,#0f172a))!important}
    #temp-grid .temp-comfort-badge[data-comfort="caldo"],#temp-grid .temp-comfort-badge[data-comfort="hot"]{background:color-mix(in srgb,var(--error-color,#ef4444) 15%,var(--dm-temp-surface))!important;color:color-mix(in srgb,var(--error-color,#ef4444) 74%,var(--text,#0f172a))!important}
    #temp-grid .temp-comfort-badge[data-comfort="non-disponibile"],#temp-grid .temp-comfort-badge[data-comfort="unavailable"]{background:color-mix(in srgb,var(--text-dim,#64748b) 14%,var(--dm-temp-surface))!important;color:var(--text-dim,#64748b)!important}
    #page-temp .temp-card-body,#temp-grid .temp-card-body{display:grid!important;grid-template-columns:minmax(0,1.15fr) minmax(88px,.85fr)!important;align-items:end!important;gap:12px!important;width:100%!important;margin:0!important;padding:0!important}
    #page-temp .cp-temp-current-wrap,#temp-grid .cp-temp-current-wrap{display:grid!important;gap:3px!important;min-width:0!important}
    #temp-grid .cp-temp-current-lbl{margin:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;font-size:8px!important;font-weight:900!important;letter-spacing:.12em!important;line-height:1.2!important;text-transform:uppercase!important;color:var(--text-dim,var(--secondary-text-color,#64748b))!important}
    #page-temp .cp-temp-current,#temp-grid .cp-temp-current{display:block!important;margin:0!important;font-size:38px!important;font-weight:850!important;line-height:.92!important;letter-spacing:-1.4px!important;font-variant-numeric:tabular-nums!important;white-space:nowrap!important;color:var(--text,#0f172a)!important}
    /* The reading is a temperature: the degree mark is drawn here so no renderer
       has to change, and it goes away on the card that has nothing to show. */
    #temp-grid .cp-temp-current::after{content:"°"!important;margin-left:2px!important;font-size:.46em!important;font-weight:800!important;letter-spacing:0!important;vertical-align:.52em!important;color:color-mix(in srgb,var(--text,#0f172a) 55%,transparent)!important}
    #temp-grid .temp-card:has(.temp-comfort-badge[data-comfort="non-disponibile"]) .cp-temp-current::after,#temp-grid .temp-card:has(.temp-comfort-badge[data-comfort="unavailable"]) .cp-temp-current::after{content:""!important}
    #page-temp .cp-temp-target,#temp-grid .cp-temp-target{position:relative!important;display:grid!important;align-content:end!important;gap:5px!important;min-width:0!important;margin:0!important;padding:5px 0 9px 13px!important;border-left:1px solid transparent!important;border-image:linear-gradient(180deg,transparent 4%,color-mix(in srgb,rgb(var(--dm-temp-accent)) 32%,var(--card-border,var(--divider-color,#dbe4ee))) 44%,transparent 100%) 1!important;text-align:left!important}
    /* How full the air is, at a glance: the bar fills to the humidity reading. */
    #temp-grid .cp-temp-target::after{content:""!important;position:absolute!important;left:13px!important;right:0!important;bottom:0!important;height:3px!important;border-radius:999px!important;background:linear-gradient(90deg,rgb(56,189,248) 0 calc(var(--dm-hum,0) * 1%),color-mix(in srgb,var(--text-dim,#64748b) 18%,transparent) 0)!important}
    #temp-grid .temp-card[data-dm-humidity="off"] .cp-temp-target::after{background:color-mix(in srgb,var(--text-dim,#64748b) 14%,transparent)!important}
    #temp-grid .cp-temp-target .lbl{overflow:hidden!important;text-overflow:ellipsis!important;font-size:8px!important;font-weight:900!important;letter-spacing:.08em!important;text-transform:uppercase!important;white-space:nowrap!important;color:var(--text-dim,var(--secondary-text-color,#64748b))!important}
    #temp-grid .cp-temp-target .val{font-size:23px!important;font-weight:850!important;line-height:1!important;letter-spacing:-.4px!important;font-variant-numeric:tabular-nums!important;white-space:nowrap!important;color:var(--text-dim,var(--secondary-text-color,#64748b))!important}
    #temp-grid .dm-temperature-icon-fallback{display:block!important;font-size:24px!important;line-height:1!important}
    #temp-grid .dm-temperature-empty{grid-column:1/-1!important;box-sizing:border-box!important;width:100%!important;padding:28px 20px!important;border:1px dashed var(--card-border,var(--divider-color,#dbe4ee))!important;border-radius:22px!important;background:var(--ha-card-background,var(--card-bg,#fff))!important;color:var(--text-dim,#64748b)!important;text-align:center!important;font-weight:750!important}
    /* All'aperto (#251): la card si legge come le altre, ma e' neutra — grigia,
       il bordo a tratti, niente scala del comfort in fondo — e sta sotto il suo
       separatore, che dice perche'. */
    #temp-grid .dm-temp-fuori-sep{grid-column:1/-1!important;display:flex!important;flex-wrap:wrap!important;align-items:baseline!important;gap:4px 14px!important;margin:6px 0 -2px!important;padding:14px 2px 0!important;border-top:1px solid var(--card-border,var(--divider-color,#e2e8f0))!important}
    #temp-grid .dm-temp-fuori-titolo{font-size:11px!important;font-weight:900!important;letter-spacing:.14em!important;text-transform:uppercase!important;color:var(--text-dim,var(--secondary-text-color,#475569))!important}
    #temp-grid .dm-temp-fuori-nota{font-size:12px!important;font-weight:650!important;color:var(--text-dim,var(--secondary-text-color,#64748b))!important}
    #temp-grid .temp-card[data-dm-fuori="true"]{--dm-temp-accent:100,116,139;border-style:dashed!important;border-color:color-mix(in srgb,var(--text-dim,#64748b) 30%,var(--card-border,var(--divider-color,#e2e8f0)))!important;background:color-mix(in srgb,var(--text-dim,#64748b) 6%,var(--dm-temp-surface))!important;box-shadow:0 10px 24px -20px rgba(15,23,42,.32)!important}
    #temp-grid .temp-card[data-dm-fuori="true"]::before{opacity:.55!important}
    #temp-grid .temp-card[data-dm-fuori="true"]::after{content:none!important;display:none!important}
    #temp-grid .temp-card[data-dm-fuori="true"][data-dm-reading="off"] .cp-temp-current::after{content:""!important}
    #temp-grid .temp-comfort-badge[data-comfort="all-aperto"]{background:color-mix(in srgb,var(--text-dim,#64748b) 12%,var(--dm-temp-surface))!important;color:color-mix(in srgb,var(--text-dim,#64748b) 80%,var(--text,#0f172a))!important}
    @media(max-width:680px){#temp-grid .dm-temp-fuori-sep{flex-direction:column!important;align-items:flex-start!important;margin-top:4px!important}}
    #editor-modal [data-temperature-room][data-dm-temperature-name-visible="true"]>.ed-row-main{display:block!important;visibility:visible!important;opacity:1!important;min-width:0!important;align-self:center!important;overflow:hidden!important}
    #editor-modal [data-temperature-room][data-dm-temperature-name-visible="true"]>.ed-row-main>.ed-row-new{display:block!important;visibility:visible!important;opacity:1!important;color:var(--text,#0f172a)!important;font-weight:900!important;line-height:1.25!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
    #editor-modal [data-temperature-room][data-dm-temperature-name-visible="true"]>.ed-row-main>.ed-row-old{display:block!important;visibility:visible!important;opacity:1!important;margin-top:3px!important;color:var(--secondary-text-color,var(--text-dim,#64748b))!important;line-height:1.25!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
    #editor-modal [data-temperature-form] #dm-temperature-icon,#editor-modal [data-temperature-form] [data-icon-field],#editor-modal [data-temperature-form] label.ed-slot:has(#dm-temperature-icon){display:none!important}
    #editor-modal [data-temperature-form] .dm-temperature-actions button{min-height:44px!important}
    #editor-modal [data-temperature-form] #dm-temperature-room[data-dm-temperature-room-editable="true"]{border-color:var(--primary-color,#0ea5e9)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--primary-color,#0ea5e9) 10%,transparent)!important}
    @media(max-width:680px){#page-temp #temp-grid,.temp-grid{grid-template-columns:minmax(0,360px)!important;justify-content:center!important;gap:13px!important;margin-top:12px!important;padding:0 14px 22px!important}#page-temp .temp-card,#temp-grid .temp-card{width:100%!important;max-width:360px!important;min-height:124px!important;padding:13px 14px 16px 17px!important;border-radius:20px!important;gap:11px!important}#page-temp .cp-temp-current,#temp-grid .cp-temp-current{font-size:36px!important}#temp-grid .cp-temp-target .val{font-size:22px!important}}
  `
  );
}
function installTemperatureSection() {
  if (!doc) return;
  installStyles6();
  installOwners2();
  subscribeStore();
  renderTemperatureCards();
  normalizeTemperatureEditor();
  if (!state11.listeners) {
    state11.listeners = true;
    root.addEventListener?.("dashboardmodern:state-changed", (event) => {
      if (stateChangeAffectsTemperature(event)) normalizeTemperatureCards();
    });
    for (const eventName of [
      "dashboardmodern:legacy-ready",
      "dashboardmodern:runtime-ready",
      "dashboardmodern:persistence-restored",
      "dashboardmodern:temperature-editor-rendered"
    ]) {
      root.addEventListener?.(eventName, () => {
        installOwners2();
        subscribeStore();
        state11.signature = "";
        renderTemperatureCards({ force: true });
        normalizeTemperatureConfiguredRows();
      });
    }
    root.addEventListener?.("dashboardmodern:config-reset", () => {
      state11.signature = "";
      renderTemperatureCards({ force: true });
    });
    doc.addEventListener(
      "click",
      (event) => {
        const cancel = event.target?.closest?.("[data-temperature-cancel]");
        if (cancel) resetTemperatureReassignment(cancel.closest("[data-temperature-form]"));
        if (event.target?.closest?.(
          "[data-tab='temp'],[data-tab='temperature'],.ed-tab[data-tab='sez7'],[data-temperature-edit]"
        ))
          root.queueMicrotask?.(() => {
            installOwners2();
            renderTemperatureCards();
            normalizeTemperatureEditor();
          });
      },
      true
    );
  }
  state11.installed = true;
}
if (doc?.readyState === "loading")
  doc.addEventListener("DOMContentLoaded", installTemperatureSection, { once: true });
else senzaCadere(installTemperatureSection);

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
var clean9 = (value) => String(value ?? "").trim();
var vero = (valore) => valore === true || valore === "true" || valore === 1 || valore === "1";
function normalizzaScelta(stored) {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return null;
  const scelta = {};
  let almenoUna = false;
  for (const tipo of TIPI_TERMICI) {
    const acceso2 = vero(stored[tipo]);
    scelta[tipo] = acceso2;
    if (acceso2) almenoUna = true;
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
  const voluta = clean9(richiesta);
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
function accesoCaldaia(state17) {
  const valore = clean9(state17).replace(/[\s_-]+/g, " ");
  if (ACCESI.test(valore)) return true;
  if (SPENTI.test(valore)) return false;
  return null;
}
var numero = (valore) => {
  if (valore === null || valore === void 0 || valore === "") return null;
  const dato = Number(valore);
  return Number.isFinite(dato) ? dato : null;
};
var unitaDi = (stato) => clean9(stato?.attributes?.unit_of_measurement).toLowerCase();
var DOMINI_INTERRUTTORE = /* @__PURE__ */ new Set(["switch", "binary_sensor", "input_boolean", "light"]);
function letturaVentilatore(entity, stato) {
  const id = clean9(entity);
  if (!id) return null;
  const dominio2 = id.split(".")[0];
  const unita2 = unitaDi(stato);
  const valore = clean9(stato?.state);
  if (dominio2 === "fan") {
    const percento = numero(stato?.attributes?.percentage);
    return { entity: id, acceso: accesoCaldaia(valore), percento };
  }
  const dato = DOMINI_INTERRUTTORE.has(dominio2) ? null : numero(valore);
  if (dato === null) return { entity: id, acceso: accesoCaldaia(valore), percento: null };
  return { entity: id, acceso: dato > 0, percento: unita2 === "%" || !unita2 ? dato : null };
}
function letturaPellet(stato) {
  const valore = numero(stato?.state);
  if (unitaDi(stato) === "kg") return { pellet: null, pelletChili: valore };
  return { pellet: valore, pelletChili: null };
}
var PELLET_SCARSO = 15;
function pelletScarso(percento) {
  const quota = numero(percento);
  return quota === null ? null : quota <= PELLET_SCARSO;
}
var USCITE_CALDAIA = Object.freeze(["radiatori", "boiler"]);
function normalizzaCaldaia(stored) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const fuori = { name: clean9(dato.name) };
  for (const { campo } of CASELLE_CALDAIA) fuori[campo] = clean9(dato[campo]);
  const uscita = clean9(dato.uscita).toLowerCase();
  fuori.uscita = USCITE_CALDAIA.includes(uscita) ? uscita : USCITE_CALDAIA[0];
  return fuori;
}
function normalizzaCaldaie(stored) {
  const righe = Array.isArray(stored) ? stored : stored && typeof stored === "object" ? [stored] : [];
  return righe.map((riga2, indice) => ({
    ...normalizzaCaldaia(riga2),
    id: clean9(riga2?.id) || `caldaia-${indice + 1}`
  })).filter((riga2) => CASELLE_CALDAIA.some(({ campo }) => riga2[campo]));
}
function entitaDelleCaldaie(stored) {
  return normalizzaCaldaie(stored).flatMap((riga2) => entitaDellaCaldaia(riga2));
}
function lettureCaldaie(stored, states2 = {}, resolve2 = (value) => value) {
  return normalizzaCaldaie(stored).map((riga2) => ({
    ...letturaCaldaia(riga2, states2, resolve2),
    id: riga2.id
  }));
}
function entitaDellaCaldaia(config) {
  const dato = normalizzaCaldaia(config);
  return CASELLE_CALDAIA.map(({ campo }) => dato[campo]).filter(Boolean);
}
function letturaCaldaia(config, states2 = {}, resolve2 = (value) => value) {
  const dato = normalizzaCaldaia(config);
  const leggi = (riferimento) => {
    const chiave = clean9(riferimento);
    if (!chiave) return null;
    let entity = chiave;
    try {
      entity = clean9(resolve2(chiave)) || chiave;
    } catch (_error) {
      entity = chiave;
    }
    return states2?.[entity] || states2?.[chiave] || null;
  };
  const mandata = numero(leggi(dato.mandata)?.state);
  const ritorno = numero(leggi(dato.ritorno)?.state);
  const secondoSerbatoio = letturaPellet(leggi(dato.pellet2));
  const statoEntita = leggi(dato.stato);
  const fiammaEntita = leggi(dato.fiamma);
  const fiamma = accesoCaldaia(fiammaEntita?.state);
  const acceso2 = accesoCaldaia(statoEntita?.state);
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
    ].filter((voce) => clean9(voce.entity)),
    /* Come si chiama quello che sta facendo adesso: e' la lettura che la
     * pagina non diceva quando c'erano le sonde («non mostra lo stato
     * standby/in funzione»). In funzione se brucia o se e' accesa; a riposo se
     * lo sappiamo e non lo e'; niente se nessuno l'ha mappata. */
    inFunzione: fiamma === true ? true : acceso2 === true ? true : fiamma === false || acceso2 === false ? false : null,
    /* La fiamma accesa e' gia' una caldaia accesa: chi mappa solo il bruciatore
     * non deve mappare anche uno stato per vedere la sua macchina viva. */
    acceso: acceso2 ?? (fiamma === true ? true : fiamma === false ? null : null),
    fiamma,
    mandata,
    ritorno,
    salto: mandata != null && ritorno != null ? Math.round((mandata - ritorno) * 10) / 10 : null,
    acquaCalda: numero(leggi(dato.acquaCalda)?.state),
    pressione: numero(leggi(dato.pressione)?.state),
    modulazione: numero(leggi(dato.modulazione)?.state),
    /* La parola che lo stato dice adesso, cosi' com'e'.
     *
     * Serve a chi la caldaia la legge da una centralina che parla per fasi e
     * ne dice una che non conosciamo — «Stoerung», «Selbsttest»: la scena la
     * scrive invece di dire che nessuno ha mappato niente. */
    statoTesto: clean9(statoEntita?.state),
    /* La caldaia a pellet (#346): il corpo, le due sonde dell'accumulo
     * sanitario, la combustione, il serbatoio e l'obiettivo della centralina.
     * Ognuna c'e' soltanto se e' mappata. */
    temperaturaCaldaia: numero(leggi(dato.temperaturaCaldaia)?.state),
    boilerAlto: numero(leggi(dato.boilerAlto)?.state),
    boilerBasso: numero(leggi(dato.boilerBasso)?.state),
    fumi: numero(leggi(dato.fumi)?.state),
    ventilatore: letturaVentilatore(dato.ventilatoreFumi, leggi(dato.ventilatoreFumi)),
    ossigeno: numero(leggi(dato.ossigeno)?.state),
    ...letturaPellet(leggi(dato.pellet)),
    /* Il secondo serbatoio (#182), letto come il primo: in percentuale
     * riempie il disegno, in chili resta un numero. */
    pellet2: secondoSerbatoio.pellet,
    pellet2Chili: secondoSerbatoio.pelletChili,
    mandataCalcolata: numero(leggi(dato.mandataCalcolata)?.state)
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
  const valore = numero(bar);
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
  const fuori = { name: clean9(dato.name) };
  for (const { campo } of CASELLE_STUFA) fuori[campo] = clean9(dato[campo]);
  return fuori;
}
function normalizzaStufe(stored) {
  const righe = Array.isArray(stored) ? stored : stored && typeof stored === "object" ? [stored] : [];
  return righe.map((riga2, indice) => ({
    ...normalizzaStufa(riga2),
    id: clean9(riga2?.id) || `stufa-${indice + 1}`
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
var muto = (stato) => !stato || MUTE.has(clean9(stato.state).toLowerCase());
function pareggia(testo) {
  return clean9(testo).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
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
  const acceso2 = accesoCaldaia(testo);
  return acceso2 === true ? "lavoro" : acceso2 === false ? "spenta" : null;
}
var FASI_COL_FUOCO = /* @__PURE__ */ new Set(["accensione", "lavoro", "modulazione", "pulizia"]);
function faseDalTermostato(stato) {
  if (muto(stato)) return null;
  const azione = clean9(stato.attributes?.hvac_action).toLowerCase();
  if (azione === "heating") return "lavoro";
  if (azione === "preheating") return "accensione";
  if (azione === "idle") return "attesa";
  if (azione === "off" || clean9(stato.state).toLowerCase() === "off") return "spenta";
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
  const id = clean9(entity);
  if (!id) return null;
  const dominio2 = id.split(".")[0];
  const attributi = stato?.attributes || {};
  const disponibile = !muto(stato);
  const base = { entity: id, dominio: dominio2, disponibile };
  if (dominio2 === "number" || dominio2 === "input_number") {
    const min = numero(attributi.min) ?? 1;
    const max = numero(attributi.max) ?? 5;
    const passo = numero(attributi.step) > 0 ? numero(attributi.step) : 1;
    const valore2 = disponibile ? numero(stato.state) : null;
    const contaDalValore = passo === 1 && min >= 0 && min <= 1 && max <= PALLINI_MASSIMI;
    const posti = Math.round((max - min) / passo) + 1;
    const quanti = contaDalValore ? max : posti >= 2 && posti <= PALLINI_MASSIMI ? posti : null;
    const numerico = { ...base, modo: "numero", valore: valore2, min, max, passo, quanti, contaDalValore };
    return { ...numerico, livello: pallinoDelNumero(numerico, valore2) };
  }
  if (dominio2 === "select" || dominio2 === "input_select") {
    const opzioni = (Array.isArray(attributi.options) ? attributi.options : []).map(clean9).filter(Boolean);
    const valore2 = disponibile ? clean9(stato.state) : null;
    return conLeScelte({ ...base, modo: "scelta", valore: valore2, opzioni });
  }
  if (dominio2 === "fan") {
    const acceso2 = disponibile ? accesoCaldaia(stato.state) : null;
    const percento = numero(attributi.percentage);
    const passo = numero(attributi.percentage_step) > 0 ? numero(attributi.percentage_step) : numero(attributi.speed_count) > 0 ? 100 / numero(attributi.speed_count) : null;
    if (percento !== null || passo !== null) {
      const scatto = passo ?? 20;
      const quanti = Math.round(100 / scatto);
      const valore2 = disponibile ? acceso2 === false ? 0 : percento : null;
      return {
        ...base,
        modo: "percento",
        valore: valore2,
        min: 0,
        max: 100,
        passo: scatto,
        acceso: acceso2,
        quanti: quanti >= 2 && quanti <= PALLINI_MASSIMI ? quanti : null,
        livello: valore2 === null ? null : Math.round(valore2 / scatto)
      };
    }
    const preset = (Array.isArray(attributi.preset_modes) ? attributi.preset_modes : []).map(clean9).filter(Boolean);
    if (preset.length)
      return conLeScelte({
        ...base,
        modo: "preset",
        valore: disponibile ? clean9(attributi.preset_mode) || null : null,
        opzioni: preset,
        acceso: acceso2
      });
    return { ...base, modo: "interruttore", valore: null, acceso: acceso2, quanti: null, livello: null };
  }
  const valore = disponibile ? numero(stato.state) ?? clean9(stato.state) : null;
  return { ...base, modo: "lettura", valore, quanti: null, livello: null };
}
function livelloDaiModi(entity, stato) {
  const id = clean9(entity);
  const modi = stato?.attributes?.fan_modes;
  if (!id || !Array.isArray(modi)) return null;
  const opzioni = modi.map(clean9).filter(Boolean);
  if (!opzioni.length) return null;
  const disponibile = !muto(stato);
  return conLeScelte({
    entity: id,
    dominio: "climate",
    disponibile,
    modo: "modi",
    valore: disponibile ? clean9(stato.attributes?.fan_mode) || null : null,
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
  const ora2 = numero(lettura?.obiettivo);
  if (!direzione || ora2 === null || !Array.isArray(lettura?.scala)) return null;
  const [min, max] = lettura.scala;
  const passo = numero(lettura.passoObiettivo) > 0 ? numero(lettura.passoObiettivo) : PASSO_STUFA;
  const grezzo = min + Math.round((ora2 + direzione * passo - min) / passo) * passo;
  const prossimo = arrotonda(Math.min(max, Math.max(min, grezzo)));
  return prossimo === ora2 ? null : prossimo;
}
function comandoObiettivo(lettura, verso) {
  const temperatura = prossimoObiettivo(lettura, verso);
  if (temperatura === null || !clean9(lettura?.clima)) return null;
  return {
    domain: "climate",
    service: "set_temperature",
    data: { entity_id: clean9(lettura.clima), temperature: temperatura }
  };
}
function comandoAccensione(lettura, accendi) {
  const clima = clean9(lettura?.clima);
  if (clima) {
    const modi = (Array.isArray(lettura.modiClima) ? lettura.modiClima : []).map(clean9).filter(Boolean);
    const modo = accendi ? modi.includes("heat") ? "heat" : modi.find((voce) => voce !== "off") || "heat" : "off";
    return {
      domain: "climate",
      service: "set_hvac_mode",
      data: { entity_id: clima, hvac_mode: modo }
    };
  }
  const interruttore = clean9(lettura?.interruttore);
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
  const id = clean9(entity);
  if (!id) return null;
  const valore = clean9(stato?.state);
  if (DOMINI_INTERRUTTORE.has(id.split(".")[0]))
    return { entity: id, attivo: accesoCaldaia(valore) === true, testo: "" };
  if (NESSUN_ALLARME.test(pareggia(valore))) return { entity: id, attivo: false, testo: "" };
  return { entity: id, attivo: true, testo: valore };
}
function pelletDellaStufa(entity, stato) {
  const id = clean9(entity);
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
function letturaStufa(config, states2 = {}, resolve2 = (value) => value) {
  const dato = normalizzaStufa(config);
  const leggi = (riferimento) => {
    const chiave = clean9(riferimento);
    if (!chiave) return null;
    let entity = chiave;
    try {
      entity = clean9(resolve2(chiave)) || chiave;
    } catch (_error) {
      entity = chiave;
    }
    return states2?.[entity] || states2?.[chiave] || null;
  };
  const clima = leggi(dato.clima);
  const attributi = clima?.attributes || {};
  const climaVivo = Boolean(dato.clima) && !muto(clima);
  const statoEntita = leggi(dato.stato);
  const statoTesto = muto(statoEntita) ? "" : clean9(statoEntita.state);
  const fase = statoTesto ? faseStufa(statoTesto) : faseDalTermostato(clima);
  const interruttore = leggi(dato.interruttore);
  const acceso2 = climaVivo ? clean9(clima.state).toLowerCase() !== "off" : dato.interruttore && !muto(interruttore) ? accesoCaldaia(interruttore.state) : fase === "spenta" ? false : fase && fase !== "allarme" ? true : null;
  const allarmeEntita = allarmeDellaStufa(dato.allarme, leggi(dato.allarme));
  return {
    name: dato.name,
    clima: dato.clima,
    interruttore: dato.interruttore,
    /* L'entita' che accende e spegne: il termostato se c'e', l'interruttore
     * se no. Viaggia con la lettura perche' chi disegna il tasto deve sapere
     * quale chiamare. */
    comando: dato.clima || (DOMINI_COMANDABILI.has(dato.interruttore.split(".")[0]) ? dato.interruttore : ""),
    modiClima: Array.isArray(attributi.hvac_modes) ? attributi.hvac_modes.map(clean9) : [],
    acceso: acceso2,
    fase,
    statoTesto,
    /* Il fuoco dietro il vetro: c'e' nelle fasi in cui la stufa brucia, e
     * quando la fase non si sa lo dice l'acceso — come l'oblo' della caldaia
     * per chi ha mappato solo lo stato. Nello spegnimento resta la brace. */
    brucia: fase ? FASI_COL_FUOCO.has(fase) : acceso2 === true,
    brace: fase === "spegnimento",
    temperatura: numero(leggi(dato.temperatura)?.state) ?? (climaVivo ? numero(attributi.current_temperature) : null),
    obiettivo: climaVivo ? numero(attributi.temperature) : null,
    scala: scalaDellUnita(attributi),
    passoObiettivo: passoDelClima(attributi),
    potenza: livelloDa(dato.potenza, leggi(dato.potenza)),
    /* Il ventilatore e' la sua entita' se c'e'; altrimenti i modi del
     * termostato, se ne ha. */
    ventilatore: dato.ventilatore ? livelloDa(dato.ventilatore, leggi(dato.ventilatore)) : livelloDaiModi(dato.clima, clima),
    fumi: numero(leggi(dato.fumi)?.state),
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
function lettureStufe(stored, states2 = {}, resolve2 = (value) => value) {
  return normalizzaStufe(stored).map((riga2) => ({
    ...letturaStufa(riga2, states2, resolve2),
    id: riga2.id
  }));
}

// src/core/lelenco-delle-sezioni.js
var pulito3 = (valore) => String(valore ?? "").trim();
var SEZIONI = Object.freeze(
  [
    { scheda: "sez0", chiave: "home", glifo: "🏠", it: "Home", en: "Home" },
    { scheda: "sez1", chiave: "energy", glifo: "⚡", it: "Energia", en: "Energy" },
    { scheda: "sez2", chiave: "ev", glifo: "🚗", it: "Auto elettrica", en: "Electric car" },
    /* gdanav: i viaggi pianificati da PC, che si ritrovano nel navigatore. La
     * scheda e' la sua pagina: non c'e' niente da configurare, solo da
     * accendere o spegnere. */
    { scheda: "gdanav", chiave: "gdanav", glifo: "🧭", it: "GdANav", en: "GdANav" },
    /* Il nome non si riscrive qui: e' quello che il modulo degli impianti
     * termici mette sulla linguetta al posto di «Solare», e scriverne un altro
     * vorrebbe dire un elenco che chiama una scheda in un modo e la scheda che
     * si chiama in un altro. Il glifo resta quello del guscio: la linguetta
     * cambia la parola, non il disegno. */
    {
      scheda: "sez3",
      chiave: "boiler",
      glifo: "🌞",
      it: TITOLI_TERMICI.sezione[0],
      en: TITOLI_TERMICI.sezione[1]
    },
    { scheda: "sez4", chiave: "security", glifo: "🛡️", it: "Sicurezza", en: "Security" },
    {
      scheda: "sez6",
      chiave: "server",
      glifo: "🖥️",
      it: "Server e rete",
      en: "Machines and network"
    },
    { scheda: "sez7", chiave: "temp", glifo: "🌡️", it: "Temperature", en: "Temperatures" },
    /* Il meteo (#206): com'e' adesso, la stazione di casa, le previsioni e il
     * radar. */
    { scheda: "meteo", chiave: "meteo", glifo: "🌦️", it: "Meteo", en: "Weather" },
    /* Lo sport: la squadra di calcio, la Formula 1, la MotoGP. */
    { scheda: "sport", chiave: "sport", glifo: "⚽", it: "Sport", en: "Sports" },
    /* La Salute (#227): il corpo di chi abita la casa, e Strava (#344). */
    { scheda: "salute", chiave: "salute", glifo: "❤️", it: "Salute", en: "Health" },
    { scheda: "sez9", chiave: "clima", glifo: "❄️", it: "Clima", en: "Climate" },
    { scheda: "tapp", chiave: "tapparelle", glifo: "🪟", it: "Finestre", en: "Windows" },
    { scheda: "pool", chiave: "piscina", glifo: "🏊", it: "Piscina", en: "Pool" },
    { scheda: "irr", chiave: "irrigazione", glifo: "💧", it: "Irrigazione", en: "Irrigation" },
    {
      scheda: "appliances",
      chiave: "appliances",
      /* La pagina non si chiama come la chiave: e' «appliances-main», e chi
       * mette i disegni nella barra guarda il nome della pagina. Scriverlo qui
       * costa una riga; non scriverlo costa una voce nuda nella barra, che e'
       * il difetto tornato quattro volte. */
      pagina: "appliances-main",
      glifo: "🧺",
      it: "Elettrodomestici",
      en: "Appliances"
    },
    { scheda: "robot", chiave: "robot", glifo: "🤖", it: "Aspirapolvere", en: "Vacuum" },
    { scheda: "animali", chiave: "animali", glifo: "🐾", it: "Animali", en: "Pets" },
    { scheda: "luci", chiave: "luci", glifo: "💡", it: "Luci", en: "Lights" },
    { scheda: "stanze", chiave: "stanze", glifo: "🛋️", it: "Stanze", en: "Rooms" },
    { scheda: "agenda", chiave: "calendario", glifo: "📅", it: "Agenda", en: "Calendar" },
    { scheda: "ups", chiave: "ups", glifo: "🔌", it: "UPS", en: "UPS" },
    { scheda: "allerte", chiave: "allerte", glifo: "⛈️", it: "Allerte", en: "Alerts" },
    { scheda: "rifiuti", chiave: "rifiuti", glifo: "🗑️", it: "Rifiuti", en: "Waste" },
    /* I varchi (#367, #377): i contatti di porte e finestre. È la sezione che
     * in #399 non si trovava — sta nella famiglia della Sicurezza, e da qui
     * adesso si vede senza doverla cercare. */
    { scheda: "varchi", chiave: "varchi", glifo: "🚪", it: "Varchi", en: "Openings" },
    /* La presenza (#432): i sensori di movimento e di presenza. Sta accanto ai
     * varchi perché è la stessa domanda — cosa succede in casa adesso — fatta
     * su un'altra famiglia di sensori. */
    { scheda: "presenza", chiave: "presenza", glifo: "🏃", it: "Presenza", en: "Presence" },
    /* Le stampanti (#469): sono nella famiglia delle macchine — una spina e un
     * indirizzo — non in quella delle stanze. */
    { scheda: "stampanti", chiave: "stampanti", glifo: "🖨️", it: "Stampanti", en: "Printers" },
    {
      scheda: "doors",
      chiave: "porte",
      /* Anche qui pagina e chiave si chiamano diverso: si accende «porte», si
       * apre «aperture». */
      pagina: "aperture",
      glifo: "🔓",
      it: "Porte e cancelli",
      en: "Doors and gates"
    },
    /* Il citofono e la cassetta della posta, la segnalazione #449: sta subito
     * dopo «Porte e cancelli» perché è la stessa porta vista da fuori — chi
     * suona, e cosa è stato lasciato. */
    {
      scheda: "citofono",
      chiave: "citofono",
      glifo: "📮",
      it: "Citofono e posta",
      en: "Intercom and mail"
    },
    { scheda: "media", chiave: "media", glifo: "🎵", it: "Musica", en: "Music" },
    { scheda: "batterie", chiave: "batterie", glifo: "🔋", it: "Batterie", en: "Batteries" },
    /* Le piante (#159): la terra, e quando innaffiare. */
    { scheda: "piante", chiave: "piante", glifo: "🪴", it: "Piante", en: "Plant care" },
    /* L'acquario (#127) non e' piu' una sezione: gli acquari e i terrari sono
     * voci degli Animali, e si accendono e si spengono con loro. */
    /* L'acqua e il gas (#115, #135, #137): i contatori, la pressione, la
     * portata e il sale. */
    {
      scheda: "contatori",
      chiave: "contatori",
      glifo: "💧",
      it: "Acqua e gas",
      en: "Water and gas"
    },
    /* Le sezioni che uno si fa da se' non hanno UNA pagina: ne hanno una per
     * sezione creata, e ognuna si porta il simbolo che l'utente ha scelto. La
     * scheda del Config invece e' una sola, ed e' quella. */
    {
      scheda: "mie",
      chiave: "mie",
      pagina: null,
      glifo: "⭐",
      it: "Le tue sezioni",
      en: "Your sections"
    }
  ].map((voce) => Object.freeze(voce))
);
var CHIAVI_PER_SCHEDA = Object.freeze(
  Object.fromEntries(SEZIONI.map((voce) => [voce.scheda, voce.chiave]))
);
function nomeDellaSezione(chiave) {
  const voce = SEZIONI.find((una) => una.chiave === pulito3(chiave));
  return voce ? { it: voce.it, en: voce.en } : null;
}
function sezioneAccesa(sezioni, chiave) {
  return sezioni?.[pulito3(chiave)] !== false;
}
function sezioniPerFamiglia(elenco = SEZIONI) {
  const perFamiglia = /* @__PURE__ */ new Map();
  for (const voce of elenco) {
    const chiave = famigliaDellaScheda(voce.scheda);
    if (!perFamiglia.has(chiave)) perFamiglia.set(chiave, []);
    perFamiglia.get(chiave).push(voce);
  }
  return FAMIGLIE.filter((famiglia) => perFamiglia.get(famiglia.chiave)?.length).map(
    (famiglia) => ({
      ...famiglia,
      sezioni: perFamiglia.get(famiglia.chiave)
    })
  );
}

// src/sections/config-uniformity-section.js
var KEY11 = "__DASHBOARDMODERN_CONFIG_UNIFORMITY__";
var STYLE_ID4 = "dm-config-uniformity-style";
var state12 = root[KEY11] ||= { installed: false, frame: 0, watched: null, observer: null };
var TAB_SECTION_KEYS = CHIAVI_PER_SCHEDA;
var NO_SAVE_TABS = /* @__PURE__ */ new Set([
  "runtime",
  "visib",
  "export",
  "rileva",
  "backup",
  "scollegati",
  "automazioni"
]);
var SAVE_SELECTOR = [
  ".ed-save-btn",
  "[data-energy-save]",
  "[data-report-save]",
  "[data-dm-loads-save]",
  // Matched on any element: some of these controls are a div with an onclick,
  // not a button.
  '[onclick*="edSaveSezione"]',
  '[onclick*="edSecSave"]',
  '[onclick*="edSaveCosti"]',
  '[onclick*="edPoolSaveCfg"]',
  '[onclick*="edIrrSaveCfg"]'
].join(",");
var SWITCH_SELECTOR = "[data-key][onclick*='edSecTog'],[data-dm-energy-visibility='true']";
function activeTab() {
  return clean(doc?.querySelector?.(".ed-tab.active")?.dataset?.tab);
}
function editorBody() {
  return doc?.getElementById("ed-body") || null;
}
function pruneHiddenSections(body = editorBody(), tab = activeTab()) {
  if (!body || !/^sez\d+$/.test(tab)) return 0;
  const accordions = [...body.querySelectorAll("details.ed-acc")];
  const visible = accordions.filter((node) => node.style.display !== "none");
  if (!visible.length) return 0;
  let removed = 0;
  for (const node of accordions) {
    if (node.style.display !== "none") continue;
    node.remove();
    removed += 1;
  }
  return removed;
}
function piedeDelSalvataggio(body) {
  return body?.querySelector?.(":scope > [data-dm-save-footer]") || null;
}
function bannerMarkup(key) {
  try {
    return clean(root.cdSecToggleHtml?.(key));
  } catch (_error) {
    return "";
  }
}
function ensureVisibilityBanner(body = editorBody(), tab = activeTab()) {
  if (!body) return false;
  const key = TAB_SECTION_KEYS[tab];
  const existing = [...body.querySelectorAll(SWITCH_SELECTOR)];
  const ours = (node) => node.dataset.dmSectionSwitch === "true";
  if (!key) {
    existing.filter(ours).forEach((node) => node.remove());
    return false;
  }
  let banner = existing.find((node) => !ours(node));
  if (banner) existing.filter(ours).forEach((node) => node.remove());
  else {
    banner = existing[0];
    existing.slice(1).forEach((node) => node.remove());
  }
  if (!banner) {
    const markup = bannerMarkup(key);
    if (!markup) return false;
    const holder = doc.createElement("div");
    holder.innerHTML = markup;
    banner = holder.firstElementChild;
    if (!banner) return false;
    banner.dataset.dmSectionSwitch = "true";
    body.insertBefore(banner, piedeDelSalvataggio(body));
  }
  let outermost = banner;
  while (outermost.parentElement && outermost.parentElement !== body)
    outermost = outermost.parentElement;
  const piede = piedeDelSalvataggio(body);
  if (outermost.parentElement === body && outermost.nextElementSibling !== piede)
    body.insertBefore(outermost, piede);
  banner.classList.add("dm-section-switch");
  rinfrescaBanner(banner, key);
  return true;
}
function rinfrescaBanner(banner, key) {
  if (banner.dataset.dmSectionSwitch !== "true") return false;
  const markup = bannerMarkup(key);
  if (!markup) return false;
  const holder = doc.createElement("div");
  holder.innerHTML = markup;
  const fresco = holder.firstElementChild;
  if (!fresco) return false;
  let cambiato = false;
  if (clean(banner.textContent) !== clean(fresco.textContent)) {
    banner.textContent = fresco.textContent;
    cambiato = true;
  }
  const stile = fresco.getAttribute("style");
  if (stile && banner.getAttribute("style") !== stile) {
    banner.setAttribute("style", stile);
    cambiato = true;
  }
  const chiave = fresco.getAttribute("data-key");
  if (chiave && banner.getAttribute("data-key") !== chiave) {
    banner.setAttribute("data-key", chiave);
    cambiato = true;
  }
  const vuota = fresco.hasAttribute("disabled");
  if (banner.hasAttribute("disabled") !== vuota) {
    banner.toggleAttribute("disabled", vuota);
    cambiato = true;
  }
  return cambiato;
}
function accordionKey(details) {
  const summary = details.querySelector?.(":scope > summary");
  if (!summary) return "";
  const clone = summary.cloneNode(true);
  clone.querySelectorAll(".ed-acc-n,small").forEach((node) => node.remove());
  return clean(clone.textContent).replace(/\s+/g, " ");
}
function accordionMemory(tab) {
  const all = state12.accordions ||= {};
  return all[tab] ||= {};
}
function rememberAccordion(event) {
  if (state12.restoring) return;
  const details = event.target;
  if (!details?.classList?.contains?.("ed-acc") || !details.closest?.("#ed-body")) return;
  const key = accordionKey(details);
  const tab = activeTab();
  if (!key || !tab) return;
  accordionMemory(tab)[key] = Boolean(details.open);
}
function restoreAccordions(body = editorBody(), tab = activeTab()) {
  if (!body || !tab) return 0;
  const memory = (state12.accordions || {})[tab];
  if (!memory) return 0;
  let restored = 0;
  state12.restoring = true;
  try {
    for (const details of body.querySelectorAll("details.ed-acc")) {
      const key = accordionKey(details);
      if (!key || !(key in memory)) continue;
      if (Boolean(details.open) !== memory[key]) {
        details.open = memory[key];
        restored += 1;
      }
    }
  } finally {
    state12.restoring = false;
  }
  return restored;
}
function sectionSaves(body) {
  return [...body.querySelectorAll(SAVE_SELECTOR)].filter(
    (button) => !button.closest("[data-dm-save-footer]")
  );
}
function panelOnScreen(button) {
  const panel = button.closest("[data-energy-panel],details.ed-acc,.ed-form,.ed-list") || button.parentElement;
  return !panel || panel.getClientRects().length > 0;
}
function pressTabSaves(body) {
  const buttons = sectionSaves(body).filter(panelOnScreen);
  if (!buttons.length) {
    try {
      root.edSecSave?.();
    } catch (_error) {
    }
    return 0;
  }
  let pressed = 0;
  for (const button of buttons) {
    try {
      button.click();
      pressed += 1;
    } catch (_error) {
    }
  }
  return pressed;
}
function ensureSaveFooter(body = editorBody(), tab = activeTab()) {
  if (!body) return false;
  if (NO_SAVE_TABS.has(tab)) {
    body.querySelector(":scope > [data-dm-save-footer]")?.remove();
    return false;
  }
  let footer = body.querySelector(":scope > [data-dm-save-footer]");
  if (!footer) {
    footer = doc.createElement("div");
    footer.className = "dm-save-footer";
    footer.dataset.dmSaveFooter = "true";
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "ed-save-btn dm-save-footer-btn";
    button.dataset.dmSaveAll = "true";
    button.textContent = `💾 ${t("Salva sezione", "Save section")}`;
    footer.append(button);
    button.addEventListener("click", () => pressTabSaves(body));
  }
  const salvaAuto2 = body.querySelector("[data-ev-save-car]");
  const etichetta = footer.querySelector(".dm-save-footer-btn");
  if (etichetta) {
    const testo = salvaAuto2 ? clean(salvaAuto2.textContent) : `💾 ${t("Salva sezione", "Save section")}`;
    if (testo && etichetta.textContent !== testo) etichetta.textContent = testo;
  }
  if (body.lastElementChild !== footer) body.append(footer);
  return true;
}
function uniformConfiguration(body = editorBody(), tab = activeTab()) {
  if (!body || !tab) return false;
  pruneHiddenSections(body, tab);
  ensureVisibilityBanner(body, tab);
  ensureSaveFooter(body, tab);
  restoreAccordions(body, tab);
  try {
    root.__DASHBOARDMODERN_DECORATE_ENTITY_FIELDS__?.();
  } catch (_error) {
  }
  body.dataset.dmConfigUniform = tab;
  return true;
}
var SETTLE_DELAYS = Object.freeze([120, 420, 900, 1800]);
function watchEditorBody() {
  const body = editorBody();
  if (!body || state12.watched === body) return;
  if (typeof root.MutationObserver !== "function") return;
  state12.observer?.disconnect?.();
  state12.observer = new root.MutationObserver(() => schedule4({ settle: false }));
  state12.observer.observe(body, {
    childList: true,
    attributes: true,
    attributeFilter: ["style"],
    subtree: true
  });
  state12.watched = body;
}
function schedule4({ settle = true } = {}) {
  watchEditorBody();
  if (settle) {
    for (const delay of SETTLE_DELAYS) {
      root.setTimeout?.(() => schedule4({ settle: false }), delay);
    }
  }
  if (state12.frame) return;
  const run = () => {
    state12.frame = 0;
    uniformConfiguration();
  };
  state12.frame = root.requestAnimationFrame?.(run) || root.setTimeout?.(run, 0) || 0;
}
function installStyles7() {
  installStyle(
    STYLE_ID4,
    `
    /* the section switch: same block, same place, on every tab that has one */
    #ed-body > .dm-section-switch{
      display:block!important;box-sizing:border-box!important;width:100%!important;
      margin:0 0 12px!important;order:-1!important
    }

    /* The save: one control, at the end of the tab, the same everywhere.
     *
     * The tab's own save buttons are hidden by the rule itself rather than by a
     * marker this module writes: a panel that redraws itself after the pass —
     * Irrigazione does, and so do the vehicle and server panels — would come
     * back with an unmarked button and a second save on screen. A selector
     * cannot go stale. The buttons stay in the document and stay the thing that
     * actually saves; the footer presses them. */
    /* The id is repeated to outweigh the per-tab rules that pin these same
     * buttons to display:flex — the Irrigazione one is
     * #editor-modal #ed-body:has(#ed-irr-ent) .ed-btn-add, three ids' worth.
     * Same element set, enough weight to be the one that decides. */
    /* Il salvataggio della riga aperta di una scheda dichiarata resta: un
     * pacco dell'accumulo ha piu' di quindici caselle, e il piede sta sotto
     * tutte. «Non c'e' un salva della nuova batteria.» */
    #ed-body#ed-body#ed-body[data-dm-config-uniform]:not([data-dm-config-uniform="visib"]):not([data-dm-config-uniform="runtime"]) :is(
      .ed-save-btn,
      [data-energy-save],
      [data-report-save],
      [data-dm-loads-save],
      [onclick*="edSaveSezione"],
      [onclick*="edSecSave"],
      [onclick*="edSaveCosti"],
      [onclick*="edPoolSaveCfg"],
      [onclick*="edIrrSaveCfg"]
    ):not(.dm-save-footer-btn):not([data-dm-dich-salva]){display:none!important}
    #ed-body > .dm-save-footer{
      display:flex!important;align-items:center!important;gap:12px!important;flex-wrap:wrap!important;
      box-sizing:border-box!important;width:100%!important;margin:18px 0 4px!important;padding:14px 0 0!important;
      border-top:1px solid var(--divider-color,#dbe4ee)!important
    }
    #ed-body > .dm-save-footer > .dm-save-footer-btn{
      flex:1 1 220px!important;min-height:48px!important;margin:0!important
    }
    @media(max-width:600px){
      #ed-body > .dm-save-footer > .dm-save-footer-btn{flex:1 1 100%!important}
    }
  `
  );
}
function bindLegacyEntryPoints2() {
  onEditorRedraw("__dmConfigUniform_editorSwitch", schedule4);
  wrapFunction("apriConfigEntita", "__dmConfigUniform_apriConfigEntita", schedule4);
  wrapFunction("edFilterSez", "__dmConfigUniform_edFilterSez", schedule4);
}
function installConfigUniformitySection() {
  if (!doc || state12.installed) return;
  state12.installed = true;
  installStyles7();
  for (const eventName of ["dashboardmodern:legacy-ready", "dashboardmodern:runtime-ready"]) {
    root.addEventListener?.(eventName, () => {
      bindLegacyEntryPoints2();
      schedule4();
    });
  }
  doc.addEventListener(
    "click",
    (event) => {
      if (event.target?.closest?.(".ed-tab,[data-tab],[data-energy-tab],.ed-btn-add,.ed-del")) {
        root.setTimeout?.(schedule4, 0);
      }
    },
    true
  );
  doc.addEventListener("toggle", rememberAccordion, true);
  bindLegacyEntryPoints2();
  schedule4();
}
if (doc?.readyState === "loading") {
  doc.addEventListener("DOMContentLoaded", installConfigUniformitySection, { once: true });
} else {
  senzaCadere(installConfigUniformitySection);
}

// src/sections/beta22-load-slots-hotfix-section.js
var root2 = globalThis;
var doc2 = root2.document;
var SLOT_KEYS = Object.freeze(["boiler", "wb", "clima", "lav", "cuc"]);
var SECTION_STORAGE = Object.freeze({ loads: "cd_loads", energy: "cd_energy_model" });
var MARKER2 = "__DASHBOARDMODERN_BETA22_LOAD_SLOTS_HOTFIX__";
var clean10 = (value) => String(value ?? "").trim();
var finite = (value) => {
  const parsed = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
};
var escapeHtml = (value) => clean10(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
function store() {
  return root2.DashboardModernModules?.store || null;
}
function readSection(name, fallback) {
  try {
    const holder = store();
    const value = holder?.peekSection ? holder.peekSection(name) : holder?.getSection?.(name);
    if (value !== void 0 && value !== null) return value;
  } catch (_error) {
  }
  try {
    return JSON.parse(root2.localStorage?.getItem?.(SECTION_STORAGE[name]) || "null") ?? fallback;
  } catch (_error) {
    return fallback;
  }
}
function states() {
  const values = {
    ...root2.__HASS__?.states || {},
    ...root2.hass?.states || {}
  };
  for (const name of ["_RAW_STATES", "STATES"]) {
    let lexical = null;
    try {
      lexical = root2.eval?.(`typeof ${name} !== "undefined" && ${name} ? ${name} : null`);
    } catch (_error) {
    }
    if (lexical && typeof lexical === "object") {
      Object.assign(values, lexical);
      continue;
    }
    if (root2[name] && typeof root2[name] === "object") Object.assign(values, root2[name]);
  }
  return values;
}
function carichiDellImpianto(loads = []) {
  let scelto = "";
  try {
    scelto = clean10(root2.localStorage?.getItem(IMPIANTO_SCELTO_KEY));
  } catch (_error) {
    scelto = "";
  }
  const { plant, index } = plantAt(readSection("energy", {}) || {}, scelto);
  return plant ? plantLoads(loads, plant, index) : loads;
}
function configuredFlowLoads(loads = []) {
  return (Array.isArray(loads) ? loads : []).filter(
    (item) => item && item.category !== "manual-report" && item.show_in_dashboard !== false && (clean10(item.name) || clean10(item.power_entity) || clean10(item.daily_energy_entity) || clean10(item.monthly_energy_entity) || clean10(item.total_energy_entity) || clean10(item.history_entity))
  ).slice().sort((left, right) => (Number(left.order) || 0) - (Number(right.order) || 0)).slice(0, SLOT_KEYS.length);
}
function loadPeriodEntity(load = {}, period = "instant") {
  if (period === "day") return clean10(load.daily_energy_entity);
  if (period === "month")
    return clean10(load.monthly_energy_entity || load.history_entity || load.total_energy_entity);
  return clean10(load.power_entity);
}
function stateNumber(entity) {
  if (!entity) return null;
  const source = states()?.[entity];
  return finite(source?.state ?? source);
}
function formatValue(value, period) {
  if (value === null || !Number.isFinite(Number(value))) return "—";
  const tag = intlLocale();
  const digits = period === "instant" ? 0 : 1;
  return `${new Intl.NumberFormat(tag, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(Number(value))} ${period === "instant" ? "W" : "kWh"}`;
}
var flowState = root2[MARKER2] ||= {
  installed: false,
  frame: 0,
  timer: 0,
  bundle: null,
  storeBound: false,
  wrappersBound: false
};
function periodDeviceValue(load, period) {
  if (period !== "month") return stateNumber(loadPeriodEntity(load, period));
  const bundle = flowState.bundle;
  const devices = bundle?.deviceMonth?.devices || [];
  const values = bundle?.deviceMonth?.values;
  if (values?.get) {
    const device = devices.find(
      (item) => clean10(item.id) === clean10(load.id) || clean10(item.key) === clean10(load.id) || clean10(item.name) === clean10(load.name)
    );
    const source = clean10(device?.history || device?.entity);
    if (source) {
      const value = finite(values.get(source));
      if (value !== null) return value;
    }
  }
  return stateNumber(loadPeriodEntity(load, period));
}
function viewConfig(period) {
  if (period === "day") return { id: "view-day", suffix: "-day" };
  if (period === "month") return { id: "view-month", suffix: "-month" };
  return { id: "view-ist", suffix: "" };
}
function slotNode(scope, slot, suffix, index) {
  return scope?.querySelector?.(`#n-${slot}${suffix}`) || scope?.querySelector?.(`#n-${slot}`) || [...scope?.querySelectorAll?.(".node.n-load") || []][index] || null;
}
function valueNode(scope, slot, period, node) {
  const id = period === "instant" ? `v-${slot}-p` : period === "day" ? `v-${slot}-day` : `v-${slot}-month`;
  return scope?.querySelector?.(`#${id}`) || node?.querySelector?.(".node-value,[data-node-value],.n-value") || null;
}
function setVisible(node, visible) {
  if (!node) return;
  node.hidden = !visible;
  if (visible) {
    node.style.removeProperty("display");
    node.style.setProperty("visibility", "visible", "important");
    node.style.setProperty("opacity", "1", "important");
  } else {
    node.style.setProperty("display", "none", "important");
    node.style.setProperty("visibility", "hidden", "important");
  }
}
function setConnector(scope, slot, suffix, visible, loadId = "") {
  for (const id of [`line-home-${slot}${suffix}`, `m-line-home-${slot}${suffix}`]) {
    const line = scope?.querySelector?.(`#${id}`) || doc2?.getElementById?.(id);
    if (!line) continue;
    line.hidden = !visible;
    if (visible) {
      line.style.setProperty("display", "inline", "important");
      line.style.setProperty("visibility", "visible", "important");
      line.dataset.dmCanonicalLoad = loadId;
    } else {
      line.style.setProperty("display", "none", "important");
      line.style.setProperty("visibility", "hidden", "important");
      delete line.dataset.dmCanonicalLoad;
    }
  }
}
function dynamicFlowOwnerInstalled() {
  return root2.__DM_20260817A__ === true;
}
function syncCanonicalLoadBubbles() {
  if (!doc2 || dynamicFlowOwnerInstalled()) return false;
  const loads = configuredFlowLoads(carichiDellImpianto(readSection("loads", [])));
  for (const period of ["instant", "day", "month"]) {
    const { id, suffix } = viewConfig(period);
    const scope = doc2.getElementById(id);
    if (!scope) continue;
    const fallbackNodes = [...scope.querySelectorAll(".node.n-load")];
    SLOT_KEYS.forEach((slot, index) => {
      const node = slotNode(scope, slot, suffix, index);
      const load = loads[index] || null;
      if (!node) return;
      node.dataset.dmFlowSlot = slot;
      setVisible(node, Boolean(load));
      setConnector(scope, slot, suffix, Boolean(load), clean10(load?.id));
      if (!load) return;
      const value = periodDeviceValue(load, period);
      const label = node.querySelector?.(".node-label,.n-label,[data-node-label]");
      const iconNode = node.querySelector?.(".node-icon,.n-icon,[data-node-icon]");
      if (label) label.textContent = clean10(load.name) || "Carico";
      const icon2 = clean10(load.emoji_icon || load.icon || "🔌");
      if (iconNode) {
        if (/^mdi:/i.test(icon2) && typeof root2.cdIconMarkup === "function")
          iconNode.innerHTML = root2.cdIconMarkup(icon2, 28);
        else iconNode.textContent = icon2;
      }
      const target = valueNode(scope, slot, period, node);
      if (target) target.textContent = formatValue(value, period);
      node.dataset.dmCanonicalLoad = clean10(load.id) || clean10(load.name);
      node.dataset.dmCanonicalLoadPeriod = period;
    });
    fallbackNodes.slice(SLOT_KEYS.length).forEach((node) => setVisible(node, false));
    scope.dataset.dmCanonicalLoadCount = String(loads.length);
  }
  return true;
}
function canonicalRoomName(row) {
  const id = clean10(row?.dataset?.roomId);
  const rooms3 = readSection("rooms", []);
  const room = Array.isArray(rooms3) ? rooms3.find((item) => clean10(item.id) === id || clean10(item.room_id) === id) : null;
  return clean10(room?.name) || clean10(row?.dataset?.roomName) || clean10(row?.querySelector?.(".ed-row-new")?.textContent) || t("Stanza", "Room");
}
function repairTemperatureRows() {
  if (!doc2) return false;
  const rows = doc2.querySelectorAll(
    "#editor-modal [data-temperature-room],#ed-body [data-temperature-room]"
  );
  rows.forEach((row) => {
    let main = row.querySelector(".ed-row-main");
    if (!main) {
      main = doc2.createElement("div");
      main.className = "ed-row-main";
      const icon2 = row.querySelector(".dm-temperature-card-icon,.ed-row-icon");
      if (icon2) icon2.after(main);
      else row.prepend(main);
    }
    let name = main.querySelector(".ed-row-new");
    if (!name) {
      name = doc2.createElement("div");
      name.className = "ed-row-new";
      main.prepend(name);
    }
    const label = canonicalRoomName(row);
    name.textContent = label;
    row.dataset.roomName = label;
    row.dataset.dmTemperatureNameVisible = "true";
  });
  return rows.length > 0;
}
function configuredRate(key) {
  const value = root2.cdCfg?.(key);
  if (value !== void 0 && value !== null && value !== "") return clean10(value);
  return clean10(root2.localStorage?.getItem?.(key));
}
function aggiornaNotaPrezzoEntita(card) {
  const nota = card?.querySelector?.("[data-dm-rate-entity-note]");
  if (!nota || card.dataset.dmImportRateMode !== "entity") return;
  const entita = clean10(card.querySelector("#ed-costo-kwh-entita")?.value);
  if (!entita) {
    nota.textContent = t(
      "Scegli l'entità del prezzo: il valore si aggiornerà da solo.",
      "Pick the price entity: the value will update by itself."
    );
    return;
  }
  const valore = stateNumber(entita);
  const prezzo = valore === null ? "—" : new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 4 }).format(valore);
  nota.textContent = `${prezzo} €/kWh · ${t("si aggiorna da solo", "updates by itself")}`;
}
function repairEnergyCostEditor() {
  if (!doc2) return false;
  const editor = doc2.querySelector('#ed-body[data-editor="energy"],#editor-modal [data-editor="energy"]');
  const settings = editor?.querySelector?.('[data-energy-panel="settings"]');
  if (!settings) return false;
  let card = settings.querySelector(".dm-energy-cost-card");
  if (!card) {
    card = doc2.createElement("div");
    card.className = "ed-form dm-energy-cost-card";
    settings.append(card);
  }
  if (card.dataset.dmCostOwner === "beta22-hotfix") {
    aggiornaNotaPrezzoEntita(card);
    return true;
  }
  const buy = configuredRate("cd_costo_kwh");
  const sell = configuredRate("cd_prezzo_immissione");
  const entitaSalvata = importRateEntity(readSection("energy", {}) || {});
  card.dataset.dmCostOwner = "beta22-hotfix";
  card.dataset.dmImportRateMode = entitaSalvata ? "entity" : "number";
  card.innerHTML = `
    <div class="ed-sec-title">💶 ${t("Costo energia", "Energy cost")}</div>
    <div class="ed-hint">${t("Tariffe usate dal Report Energia.", "Rates used by the Energy Report.")}</div>
    <div class="dm-energy-cost-grid">
      <div class="dm-energy-cost-field"><span>${t("Energia acquistata", "Purchased energy")} <small>€/kWh</small></span>
        <span class="dm-rate-mode" role="group" aria-label="${t("Sorgente del prezzo di acquisto", "Purchase price source")}">
          <button type="button" class="dm-rate-mode-btn" data-dm-rate-mode="number">${t("Numero", "Number")}</button>
          <button type="button" class="dm-rate-mode-btn" data-dm-rate-mode="entity">${t("Entità", "Entity")}</button>
        </span>
        <input id="ed-costo-kwh" class="ed-input" type="number" inputmode="decimal" step="0.001" min="0" value="${escapeHtml(buy)}" placeholder="0,000">
        <span class="dm-rate-entity-slot" data-dm-rate-entity-slot hidden></span>
        <small class="dm-rate-entity-note" data-dm-rate-entity-note hidden></small>
      </div>
      <div class="dm-energy-cost-field"><span>${t("Energia venduta", "Sold energy")} <small>€/kWh</small></span><input id="ed-prezzo-imm" class="ed-input" type="number" inputmode="decimal" step="0.001" min="0" value="${escapeHtml(sell)}" placeholder="0,000"></div>
    </div>
    ${leFasceMarkup()}
    <button type="button" class="ed-save-btn" data-dm-save-energy-costs>💾 ${t("Salva costi", "Save costs")}</button>`;
  const slot = card.querySelector("[data-dm-rate-entity-slot]");
  const { field } = createEntityPickerField(doc2, {
    id: "ed-costo-kwh-entita",
    value: entitaSalvata,
    placeholder: "sensor.prezzo_kwh",
    label: t("Entità prezzo", "Price entity"),
    locale: intlLocale(),
    onPick: (input) => root2.wzPickEntity?.(input),
    onChange: () => aggiornaNotaPrezzoEntita(card)
  });
  slot.append(field);
  const applicaModalita = (modalita) => {
    card.dataset.dmImportRateMode = modalita;
    const numero5 = card.querySelector("#ed-costo-kwh");
    if (numero5) numero5.hidden = modalita === "entity";
    slot.hidden = modalita !== "entity";
    const nota = card.querySelector("[data-dm-rate-entity-note]");
    if (nota) nota.hidden = modalita !== "entity";
    card.querySelectorAll("[data-dm-rate-mode]").forEach((bottone) => {
      bottone.dataset.active = bottone.dataset.dmRateMode === modalita ? "true" : "false";
    });
    aggiornaNotaPrezzoEntita(card);
  };
  card.querySelectorAll("[data-dm-rate-mode]").forEach(
    (bottone) => bottone.addEventListener("click", () => applicaModalita(bottone.dataset.dmRateMode))
  );
  applicaModalita(card.dataset.dmImportRateMode);
  card.querySelector("[data-dm-fasce-quante]")?.addEventListener("change", () => ridisegnaLeFasce(card));
  card.querySelector("[data-dm-save-energy-costs]")?.addEventListener("click", () => {
    if (typeof root2.edSaveCosti === "function") {
      root2.edSaveCosti();
      return;
    }
    const importValue = clean10(card.querySelector("#ed-costo-kwh")?.value);
    const exportValue = clean10(card.querySelector("#ed-prezzo-imm")?.value);
    root2.localStorage?.setItem?.("cd_costo_kwh", importValue);
    root2.localStorage?.setItem?.("cd_prezzo_immissione", exportValue);
    salvaLeFasceDellaScheda();
    const entita = clean10(card.querySelector("#ed-costo-kwh-entita")?.value);
    const daEntita = card.dataset.dmImportRateMode === "entity" && entita;
    persistEnergyField(store(), "rates", "import_entity", daEntita ? entita : "");
    root2.cdMarkDirty?.();
    root2.cdSyncPush?.();
  });
  return true;
}
function fasceSalvate() {
  let grezzo = null;
  try {
    grezzo = JSON.parse(root2.localStorage?.getItem?.(CHIAVE_FASCE) || "null");
  } catch (_error) {
    grezzo = null;
  }
  return normalizzaLeFasce(grezzo);
}
function nomeDellaFascia2(indice) {
  return `${t("Fascia", "Band")} ${indice + 1}`;
}
function rigaDellaFasciaMarkup(voce, indice) {
  const ora2 = oraDeiMinuti(voce?.dalle ?? 0);
  const prezzo = voce?.prezzo === null || voce?.prezzo === void 0 ? "" : String(voce.prezzo);
  return `<div class="dm-energy-fascia" data-dm-fascia="${indice}">
      <span class="dm-energy-fascia-nome">${escapeHtml(nomeDellaFascia2(indice))}</span>
      <label><small>${escapeHtml(t("dalle", "from"))}</small>
        <input class="ed-input" type="time" data-dm-fascia-dalle value="${escapeHtml(ora2)}"></label>
      <label><small>€/kWh</small>
        <input class="ed-input" type="number" inputmode="decimal" step="0.001" min="0"
          data-dm-fascia-prezzo value="${escapeHtml(prezzo)}" placeholder="0,000"></label>
    </div>`;
}
function righeDelleFasceMarkup(config) {
  if (!config.quante) return "";
  return config.voci.map((voce, indice) => rigaDellaFasciaMarkup(voce, indice)).join("");
}
function festiviMarkup(config) {
  if (!config.quante) return "";
  const voci = config.voci.map(
    (_voce, indice) => `<option value="${indice}"${config.festivi === indice ? " selected" : ""}>${escapeHtml(
      nomeDellaFascia2(indice)
    )}</option>`
  ).join("");
  return `<label class="dm-energy-fascia-festivi"><span>${escapeHtml(
    t("Sabato e domenica", "Saturday and Sunday")
  )}</span>
    <select class="ed-input" data-dm-fasce-festivi>
      <option value="-1"${config.festivi < 0 ? " selected" : ""}>${escapeHtml(
    t("come i giorni feriali", "same as weekdays")
  )}</option>${voci}
    </select></label>`;
}
function leFasceMarkup() {
  const config = fasceSalvate();
  const scelta = (quante, parola) => `<option value="${quante}"${config.quante === quante ? " selected" : ""}>${escapeHtml(parola)}</option>`;
  return `<div class="dm-energy-fasce" data-dm-fasce>
      <div class="ed-sec-title">⏱️ ${escapeHtml(t("Fasce orarie", "Time-of-use bands"))}</div>
      <label class="dm-energy-fasce-quante"><span>${escapeHtml(
    t("Quante fasce", "How many bands")
  )}</span>
        <select class="ed-input" data-dm-fasce-quante>
          ${scelta(0, t("Una sola: il prezzo qui sopra", "Just one: the price above"))}
          ${scelta(2, t("Due fasce", "Two bands"))}
          ${scelta(3, t("Tre fasce", "Three bands"))}
        </select></label>
      <div class="dm-energy-fasce-righe" data-dm-fasce-righe>${righeDelleFasceMarkup(config)}</div>
      <div data-dm-fasce-festivi-posto>${festiviMarkup(config)}</div>
      <small class="dm-energy-fasce-nota">${escapeHtml(
    t(
      "Ogni fascia vale dalla sua ora fino a quella dopo, e l'ultima attraversa la mezzanotte. Il costo di un ciclo — la lavastoviglie di stanotte — usa il prezzo dell'ora in cui è successo, che è esatto. Il Report di un mese usa la media delle fasce pesata sulle ore: la plancia sa quanti kWh sono passati, non in che ore, quindi lì è una stima.",
      "Each band runs from its hour to the next one, and the last one crosses midnight. A cycle's cost — last night's dishwasher — uses the price of the hour it happened at, which is exact. A month's Report uses the bands averaged by the hours each covers: the dashboard knows how many kWh went through, not at what hours, so there it is an estimate."
    )
  )}</small>
    </div>`;
}
function ridisegnaLeFasce(card) {
  const blocco = card?.querySelector?.("[data-dm-fasce]");
  if (!blocco) return false;
  const config = normalizzaLeFasce(leFasceDelleCaselle(blocco));
  const righe = blocco.querySelector("[data-dm-fasce-righe]");
  if (righe) righe.innerHTML = righeDelleFasceMarkup(config);
  const posto = blocco.querySelector("[data-dm-fasce-festivi-posto]");
  if (posto) posto.innerHTML = festiviMarkup(config);
  return true;
}
function leFasceDelleCaselle(blocco) {
  if (!blocco) return null;
  const quante = Number(blocco.querySelector("[data-dm-fasce-quante]")?.value) || 0;
  const voci = [...blocco.querySelectorAll("[data-dm-fascia]")].map((riga2) => ({
    dalle: riga2.querySelector("[data-dm-fascia-dalle]")?.value || "",
    prezzo: riga2.querySelector("[data-dm-fascia-prezzo]")?.value || ""
  }));
  while (voci.length < quante)
    voci.push({ dalle: ORARI_DI_SERIE[quante]?.[voci.length] || "", prezzo: "" });
  return {
    quante,
    voci,
    festivi: Number(blocco.querySelector("[data-dm-fasce-festivi]")?.value ?? -1)
  };
}
function salvaLeFasceDellaScheda() {
  const blocco = doc2?.querySelector?.(".dm-energy-cost-card [data-dm-fasce]");
  if (!blocco) return false;
  const config = normalizzaLeFasce(leFasceDelleCaselle(blocco));
  try {
    root2.localStorage?.setItem?.(CHIAVE_FASCE, JSON.stringify(config));
  } catch (_error) {
    return false;
  }
  return true;
}
function schedaAperta2() {
  return Boolean(doc2?.getElementById?.("editor-modal") || doc2?.getElementById?.("ed-body"));
}
function applyAll() {
  flowState.frame = 0;
  syncCanonicalLoadBubbles();
  if (!schedaAperta2()) return;
  repairTemperatureRows();
  repairEnergyCostEditor();
}
function schedule5(delay = 0) {
  if (!doc2) return;
  if (delay > 0) {
    root2.setTimeout?.(() => schedule5(), delay);
    return;
  }
  if (flowState.frame) return;
  flowState.frame = root2.requestAnimationFrame?.(applyAll) || root2.setTimeout?.(applyAll, 0);
}
function scheduleSettled() {
  schedule5();
  schedule5(90);
}
function wrapAfter(name) {
  const current = root2[name];
  const marker = `__dmBeta22LoadSlots_${name}`;
  if (typeof current !== "function" || current[marker]) return false;
  const wrapped = function(...args) {
    const result = current.apply(this, args);
    if (result && typeof result.finally === "function") result.finally(scheduleSettled);
    else scheduleSettled();
    return result;
  };
  wrapped[marker] = true;
  wrapped.__dmWrappedOriginal = current;
  root2[name] = wrapped;
  return true;
}
function installWrappers() {
  for (const name of [
    "dmRefreshEnergyFlows",
    "renderEnergyDashboard",
    /* `renderEnergyDay` e `renderEnergyMonth` stavano qui e non esistono in
     * nessun guscio: due agganci a vuoto. Il giorno e il mese passano da
     * `switchEnergyView` e da `renderEnergyDashboard`, che ci sono. */
    "switchEnergyView",
    "render",
    "editorSwitch"
  ])
    wrapAfter(name);
}
function bindStore() {
  if (flowState.storeBound) return;
  const currentStore = store();
  if (!currentStore?.subscribe) return;
  flowState.storeBound = true;
  currentStore.subscribe((change) => {
    if (["loads", "energy", "rooms"].includes(change?.section)) scheduleSettled();
  });
}
function rebindAndSchedule() {
  installWrappers();
  bindStore();
  scheduleSettled();
}
function installStyle2() {
  if (!doc2 || doc2.getElementById("dm-beta22-load-slots-hotfix-style")) return;
  const style = doc2.createElement("style");
  style.id = "dm-beta22-load-slots-hotfix-style";
  style.textContent = `
    #editor-modal [data-temperature-room],#ed-body [data-temperature-room]{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto auto!important;align-items:center!important;column-gap:12px!important}
    #editor-modal [data-temperature-room] .ed-row-main,#ed-body [data-temperature-room] .ed-row-main{display:flex!important;flex-direction:column!important;justify-content:center!important;min-width:0!important;width:auto!important;max-width:none!important;opacity:1!important;visibility:visible!important;overflow:visible!important}
    #editor-modal [data-temperature-room] .ed-row-new,#ed-body [data-temperature-room] .ed-row-new{display:block!important;position:static!important;width:auto!important;max-width:100%!important;min-width:0!important;height:auto!important;opacity:1!important;visibility:visible!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;color:var(--text,#0f172a)!important;font-weight:800!important;font-size:16px!important;line-height:1.25!important}
    #editor-modal [data-temperature-room] .ed-row-old,#ed-body [data-temperature-room] .ed-row-old{display:block!important;max-width:100%!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;color:var(--text-dim,#64748b)!important}
    .dm-energy-cost-card{display:block!important;visibility:visible!important;opacity:1!important}
    .dm-energy-cost-grid{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:12px!important;margin:12px 0!important}
    .dm-energy-cost-field{display:grid!important;gap:7px!important;min-width:0!important;color:var(--text,#0f172a)!important;font-weight:700!important}
    .dm-energy-cost-field .ed-input{display:block!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;min-height:48px!important;padding:10px 12px!important;color:var(--text,#0f172a)!important;background:var(--card-bg,#fff)!important;border:1px solid var(--card-border,rgba(15,23,42,.14))!important;border-radius:14px!important;font-size:16px!important}
    .dm-energy-cost-field .ed-input[hidden]{display:none!important}
    .dm-rate-mode{display:inline-flex!important;width:max-content!important;border:1px solid var(--card-border,rgba(15,23,42,.14))!important;border-radius:12px!important;overflow:hidden!important}
    .dm-rate-mode-btn{appearance:none;border:0;background:transparent;padding:7px 16px;font:inherit;font-weight:800;color:var(--text-dim,#64748b);cursor:pointer}
    .dm-rate-mode-btn[data-active="true"]{background:var(--accent,#0ea5e9);color:#fff}
    .dm-rate-entity-slot{display:block}
    .dm-rate-entity-slot[hidden],.dm-rate-entity-note[hidden]{display:none!important}
    .dm-rate-entity-slot .ed-form-row{display:flex;gap:8px;align-items:center}
    .dm-rate-entity-slot .ed-input{display:block;box-sizing:border-box;width:100%;min-width:0;min-height:48px;padding:10px 12px;border:1px solid var(--card-border,rgba(15,23,42,.14));border-radius:14px;font-size:15px;color:var(--text,#0f172a);background:var(--card-bg,#fff)}
    .dm-rate-entity-slot .dm-entity-picker{min-height:48px;min-width:48px;border:1px solid var(--card-border,rgba(15,23,42,.14));border-radius:14px;background:var(--card-bg,#fff);cursor:pointer;font-size:18px}
    .dm-rate-entity-note{display:block;color:var(--text-dim,#64748b);font-weight:600}
    .dm-battery-soc{display:block;margin-top:3px;font-size:12px;font-weight:800;line-height:1.15;color:var(--success-color,#16a34a)}
    .dm-battery-soc[hidden]{display:none!important}
    /* Le fasce orarie (#72): una riga per fascia — il nome, l'ora e il prezzo —
       con le stesse caselle dei due prezzi qui sopra, perche' sono la stessa
       domanda fatta piu' in fine. */
    .dm-energy-fasce{display:grid!important;gap:10px!important;margin-top:16px!important;
      padding-top:14px!important;border-top:1px solid var(--card-border,rgba(15,23,42,.14))!important}
    .dm-energy-fasce-quante,.dm-energy-fascia-festivi{display:grid!important;gap:7px!important;
      color:var(--text,#0f172a)!important;font-weight:700!important}
    .dm-energy-fasce-righe{display:grid!important;gap:10px!important}
    /* Il nome prende quello che gli serve e non un dito di piu': lo spazio e'
       delle due caselle, che sono quelle da riempire. E l'ora ne vuole
       abbastanza per starci tutta — c'e' chi l'orologio ce l'ha a dodici ore,
       e «08:00 AM» tagliato a meta' non e' un'ora. */
    .dm-energy-fascia{display:grid!important;
      grid-template-columns:minmax(0,auto) minmax(128px,1fr) minmax(96px,1fr)!important;
      align-items:end!important;gap:12px!important}
    .dm-energy-fascia-nome{align-self:center!important;min-width:0!important;
      white-space:nowrap!important;color:var(--text,#0f172a)!important;font-weight:800!important}
    .dm-energy-fascia label{display:grid!important;gap:5px!important;min-width:0!important}
    .dm-energy-fascia small{color:var(--text-dim,#64748b)!important;font-size:11px!important;
      font-weight:800!important;letter-spacing:.6px!important;text-transform:uppercase!important}
    .dm-energy-fasce .ed-input{display:block!important;box-sizing:border-box!important;
      width:100%!important;min-width:0!important;min-height:44px!important;padding:9px 11px!important;
      color:var(--text,#0f172a)!important;background:var(--card-bg,#fff)!important;
      border:1px solid var(--card-border,rgba(15,23,42,.14))!important;border-radius:12px!important;
      font-size:15px!important}
    .dm-energy-fasce-nota{color:var(--text-dim,#64748b)!important;font-size:12px!important;
      font-weight:600!important;line-height:1.5!important}
    @media(max-width:640px){.dm-energy-cost-grid{grid-template-columns:1fr!important}
      .dm-energy-fascia{grid-template-columns:1fr 1fr!important}
      .dm-energy-fascia-nome{grid-column:1 / -1!important}}
  `;
  doc2.head?.append(style);
}
function install() {
  if (!doc2 || flowState.installed) return;
  flowState.installed = true;
  installStyle2();
  installWrappers();
  bindStore();
  for (const eventName of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:states-ready",
    "dashboardmodern:energy-stable",
    "dashboardmodern:energy-bundle",
    "dashboardmodern:temperature-editor-rendered"
  ])
    root2.addEventListener?.(eventName, rebindAndSchedule);
  root2.addEventListener?.("dashboardmodern:period-bundle", (event) => {
    flowState.bundle = event?.detail || null;
    rebindAndSchedule();
  });
  doc2.addEventListener(
    "click",
    (event) => {
      if (event.target?.closest?.(
        "[data-energy-tab],.energy-tab,.sub-tab-btn,.ed-inner-tab,[data-temperature-edit],[data-tab='sez1'],[data-tab='sez7']"
      ))
        rebindAndSchedule();
    },
    true
  );
  scheduleSettled();
  root2.setTimeout?.(rebindAndSchedule, 250);
}
if (doc2?.readyState === "loading") doc2.addEventListener("DOMContentLoaded", install, { once: true });
else senzaCadere(install);

// src/sections/energy-report-polish-section.js
var KEY12 = "__DASHBOARDMODERN_ENERGY_REPORT_POLISH__";
var state13 = root[KEY12] ||= { installed: false, frame: 0, dailyChart: null, legacyDailyChart: null, subscribed: false, contoAFasce: null };
function registraIlContoAFasce(lettore) {
  state13.contoAFasce = typeof lettore === "function" ? lettore : null;
  registraIlContoDelleFasce(lettore);
  return true;
}
function model() {
  try {
    return root.DashboardModernModules?.store?.getSection?.("energy") || {};
  } catch (_error) {
    return {};
  }
}
function appliances() {
  try {
    const store2 = root.DashboardModernModules?.store;
    return [
      ...store2?.getSection?.("appliances") || [],
      ...store2?.getSection?.("loads") || [],
      ...store2?.getSection?.("reportDevices") || []
    ];
  } catch (_error) {
    return [];
  }
}
function resolved(value) {
  const id = clean(value);
  if (!id) return "";
  try {
    return clean(root.resolveEntity?.(id) || id);
  } catch (_error) {
    return id;
  }
}
function historySource(group) {
  if (!group) return "";
  return resolved(group.total_energy || group.total_import_energy || group.total_export_energy || group.total_charged_energy || group.total_discharged_energy || group.monthly_energy || group.annual_energy || group.daily_energy);
}
function sourceFor(kind) {
  const energy = model();
  return historySource(kind === "solar" ? energy.solar : energy.house);
}
function bucketMap(rows = [], daysInMonth = 31) {
  const values = Array.from({ length: daysInMonth }, () => 0);
  for (const row of Array.isArray(rows) ? rows : []) {
    const date = new Date(row?.start || row?.end || 0);
    const day = date.getDate();
    const change = Number(row?.change);
    if (!Number.isFinite(change) || day < 1 || day > daysInMonth) continue;
    values[day - 1] += Math.max(0, change);
  }
  return values;
}
function barreDelleFasce(giorniDelMese, mese, anno) {
  const conto = state13.contoAFasce?.();
  const giorni = conto?.report?.giorni;
  if (!giorni?.length) return [];
  const quante = conto.report.fasce.length;
  const per = Array.from(
    { length: quante },
    () => Array.from({ length: giorniDelMese }, () => 0)
  );
  const suo = `${anno}-${String(mese).padStart(2, "0")}-`;
  for (const voce of giorni) {
    const chiave = String(voce?.giorno || "");
    if (!chiave.startsWith(suo)) continue;
    const giorno = Number(chiave.slice(suo.length));
    if (!(giorno >= 1 && giorno <= giorniDelMese)) continue;
    (voce.per || []).forEach((kwh, indice) => {
      if (per[indice]) per[indice][giorno - 1] += Math.max(0, Number(kwh) || 0);
    });
  }
  return per.map((valori, indice) => ({
    label: nomeDellaFascia(indice),
    /* L'orario viaggia con la serie: nel riquadro che si apre passando sopra
     * una colonna «F2» da solo non dice niente, «F2 19:00–23:00» si'. */
    dmOrario: orarioDellaFascia({ voci: conto.report.fasce }, indice),
    data: valori,
    type: "bar",
    stack: "rete",
    backgroundColor: tintaDellaFascia(quante, indice),
    borderWidth: 0,
    order: 2
  }));
}
function legendaDellAndamento(fasce, ilSole = true) {
  const legenda = doc?.querySelector("#ed-pane-panoramica .ed-chart-legend");
  if (!legenda) return false;
  const voce = (tinta, testo) => `<div class="ed-legend-item"><div class="ed-legend-dot" style="background:${tinta};"></div>${testo}</div>`;
  const markup = [
    /* La voce «Produzione» segue la sua linea: se la linea non si disegna,
       una legenda che la nomina promette un colore che nel grafico non c'e'. */
    ilSole ? voce("#16a34a", t("Produzione", "Production")) : "",
    voce("#0ea5e9", t("Consumo", "Consumption")),
    ...fasce.map((serie) => voce(serie.backgroundColor, serie.label))
  ].join("");
  if (legenda.innerHTML !== markup) legenda.innerHTML = markup;
  legenda.dataset.dmFasce = String(fasce.length);
  return true;
}
function realDataPresent(values) {
  return values.some((value) => Number.isFinite(value) && value > 0);
}
function chartMessage(message) {
  const loading = doc?.getElementById("ed-chart-loading");
  const canvas = doc?.getElementById("ed-daily-canvas");
  if (canvas) canvas.style.display = "none";
  if (loading) {
    loading.style.display = "flex";
    loading.innerHTML = `<span aria-hidden="true">ℹ️</span> ${message}`;
  }
}
function destroyDailyChart(canvas) {
  try {
    root.Chart?.getChart?.(canvas)?.destroy?.();
  } catch (_error) {
  }
  try {
    state13.dailyChart?.destroy?.();
  } catch (_error) {
  }
  state13.dailyChart = null;
}
async function renderActualDailyChart(daysInMonth, selMonth, selYear) {
  const loading = doc?.getElementById("ed-chart-loading");
  const canvas = doc?.getElementById("ed-daily-canvas");
  if (!loading || !canvas) return false;
  destroyDailyChart(canvas);
  loading.style.display = "flex";
  loading.textContent = t("Carico lo storico reale di Home Assistant…", "Loading real Home Assistant history…");
  canvas.style.display = "none";
  const solar = sourceFor("solar");
  const house = sourceFor("house");
  const ids = [...new Set([solar, house].filter(Boolean))];
  if (!ids.length || !root.DashboardModernEnergyService?.statisticsWithGrowth) {
    chartMessage(t("Storico giornaliero non disponibile: configura i contatori energia totali.", "Daily history unavailable: configure cumulative energy meters."));
    return false;
  }
  const year = Number(selYear) || (/* @__PURE__ */ new Date()).getFullYear();
  const month = Math.max(1, Math.min(12, Number(selMonth) || (/* @__PURE__ */ new Date()).getMonth() + 1));
  const days = Number(daysInMonth) || new Date(year, month, 0).getDate();
  const start = new Date(year, month - 1, 1);
  const next = new Date(year, month, 1);
  const now = /* @__PURE__ */ new Date();
  const end = next > now ? now : next;
  if (end <= start) {
    chartMessage(t("Il periodo selezionato non contiene ancora dati.", "The selected period does not contain data yet."));
    return false;
  }
  try {
    const result = await root.DashboardModernEnergyService.statisticsWithGrowth(ids, start.toISOString(), end.toISOString(), "day");
    const production = bucketMap(result?.[solar] || [], days);
    const consumption = bucketMap(result?.[house] || [], days);
    if (!realDataPresent(production) && !realDataPresent(consumption)) {
      chartMessage(t("Nessuna statistica giornaliera reale disponibile per il periodo selezionato.", "No real daily statistics are available for the selected period."));
      return false;
    }
    if (!root.Chart) {
      chartMessage(t("Grafico non disponibile: Chart.js non è caricato.", "Chart unavailable: Chart.js is not loaded."));
      return false;
    }
    const labels = Array.from({ length: days }, (_, index) => String(index + 1));
    const fasce = barreDelleFasce(days, month, year);
    const ilSole = cEIlFotovoltaico(model());
    legendaDellAndamento(fasce, ilSole);
    loading.style.display = "none";
    canvas.style.display = "block";
    canvas.dataset.dmActualHistory = `${year}-${String(month).padStart(2, "0")}`;
    canvas.dataset.dmFasce = String(fasce.length);
    state13.dailyChart = new root.Chart(canvas.getContext("2d"), {
      type: "line",
      data: {
        labels,
        datasets: [
          /* Ogni linea nel suo gruppo, e una sola per gruppo: con l'asse
           * impilato — che serve alle barre — due linee nello stesso gruppo si
           * sommerebbero, e il consumo apparirebbe sopra la produzione invece
           * che accanto. Un gruppo con dentro una cosa sola non si somma con
           * nessuno. */
          /* La produzione esce dal grafico dove i pannelli non ci sono (#82):
             una linea piatta sullo zero, con la sua voce in legenda, dice
             «oggi non ha prodotto» a una casa che non produce mai. */
          ...ilSole ? [{ label: t("Produzione", "Production"), data: production, stack: "sole", order: 0, borderColor: "#16a34a", backgroundColor: "rgba(22,163,74,.15)", fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2 }] : [],
          { label: t("Consumo", "Consumption"), data: consumption, stack: "casa", order: 1, borderColor: "#0ea5e9", backgroundColor: "rgba(14,165,233,.08)", fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2 },
          ...fasce
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { intersect: false, mode: "index" },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}${ctx.dataset.dmOrario ? ` ${ctx.dataset.dmOrario}` : ""}: ${lEnergiaInParole(ctx.parsed.y, { decimali: 2 })}` } } },
        scales: {
          y: { beginAtZero: true, stacked: fasce.length > 0, title: { display: true, text: "kWh" } },
          x: { stacked: fasce.length > 0, grid: { display: false } }
        }
      }
    });
    return true;
  } catch (error) {
    root.console?.warn?.("[DashboardModern] real daily chart unavailable", error);
    if (typeof state13.legacyDailyChart === "function") {
      try {
        destroyDailyChart(canvas);
        loading.style.display = "none";
        canvas.style.display = "block";
        await state13.legacyDailyChart(daysInMonth, selMonth, selYear);
        canvas.dataset.dmHistoryFallback = "legacy-compatible";
        return true;
      } catch (fallbackError) {
        root.console?.warn?.("[DashboardModern] compatible daily chart fallback unavailable", fallbackError);
      }
    }
    chartMessage(t("Storico Home Assistant non raggiungibile per il periodo selezionato.", "Home Assistant history is unavailable for the selected period."));
    return false;
  }
}
function installDailyChartOverride() {
  const current = root.renderEdDailyChart;
  if (typeof current !== "function" || current.__dmActualHistory) return false;
  state13.legacyDailyChart = current;
  const override = async (daysInMonth, selMonth, selYear) => renderActualDailyChart(daysInMonth, selMonth, selYear);
  override.__dmActualHistory = true;
  root.renderEdDailyChart = override;
  return true;
}
function deviceForRow(row, devices) {
  const direct = clean(row.dataset.entity || row.dataset.sensor);
  const name = clean(row.querySelector(".ed-dev-name")?.childNodes?.[0]?.textContent || row.querySelector(".ed-dev-name")?.textContent).toLowerCase();
  return devices.find((item) => {
    const refs = [item.entity, item.history, item.report_entity, item.history_entity, item.total_energy_entity, item.monthly_energy_entity, ...item.entities || []].map(clean);
    return direct && refs.includes(direct) || name && clean(item.name).toLowerCase() === name;
  }) || null;
}
function applyReportArtwork() {
  const rows = doc?.querySelectorAll?.("#ed-device-list .ed-device-row") || [];
  if (!rows.length) return false;
  const devices = appliances();
  rows.forEach((row) => {
    const item = deviceForRow(row, devices);
    if (!item) return;
    const artwork = applianceArtwork(applianceArtworkType(item), 56);
    const icon2 = row.querySelector(".ed-dev-icon");
    if (!artwork || !icon2) return;
    if (icon2.dataset.dmArtwork === clean(item.id || item.name)) return;
    icon2.innerHTML = artwork;
    icon2.dataset.dmArtwork = clean(item.id || item.name);
    icon2.removeAttribute("style");
  });
  return true;
}
function applyAutonomy(bundle) {
  const house = Number(bundle?.month?.house);
  const grid = Number(bundle?.month?.gridImport);
  if (!Number.isFinite(house) || house <= 0 || !Number.isFinite(grid)) return;
  const value = Math.max(0, Math.min(100, Math.round((house - grid) / house * 100)));
  for (const id of ["ed-auto-big", "ed-auto-ring-val"]) {
    const node = doc?.getElementById(id);
    if (node) node.textContent = `${value}%`;
  }
  const kpi = doc?.getElementById("ed-kpi-auto");
  if (kpi) kpi.innerHTML = `${value} <small>%</small>`;
  const circle = doc?.getElementById("ed-auto-circle");
  if (circle) circle.setAttribute("stroke-dasharray", `${201 * value / 100} 201`);
  const card = doc?.querySelector?.(".ed-auto-card,.ed-self-card");
  if (card) card.dataset.dmAutonomyFormula = "(house-gridImport)/house";
}
function rateRaw(key) {
  const configured = root.cdCfg?.(key);
  return configured !== void 0 && configured !== null && configured !== "" ? configured : root.localStorage?.getItem(key);
}
function rateOrDefault(key, fallback) {
  const entita = key === "cd_costo_kwh" ? importRateEntity(model()) : "";
  const sorgente = entita ? resolved(entita) : rateRaw(key);
  const unico = resolveRate(sorgente, allStates(), fallback);
  if (key !== "cd_costo_kwh") return unico;
  return prezzoMedioDelleFasce(normalizzaLeFasce(readJson(CHIAVE_FASCE, {})), unico);
}
function money(value) {
  return `${formatNumber(Math.max(0, Number(value) || 0), 2)} €`;
}
function applyFinancialOverview(bundle) {
  if (!bundle?.month) return false;
  const importPrice = rateOrDefault("cd_costo_kwh", DEFAULT_IMPORT_RATE);
  const exportPrice = rateOrDefault("cd_prezzo_immissione", DEFAULT_EXPORT_RATE);
  const data = bundle.month;
  const aFasce = state13.contoAFasce?.() || null;
  const importCost = aFasce ? Math.max(0, aFasce.euro) : Math.max(0, Number(data.gridImport) || 0) * importPrice;
  const withoutSolar = Math.max(0, Number(data.house) || 0) * importPrice;
  const exportIncome = Math.max(0, Number(data.gridExport) || 0) * exportPrice;
  const realCost = importCost;
  const saved = Math.max(0, withoutSolar - importCost);
  const set = (id, value) => scriviTestoSeCambia(doc?.getElementById(id), value);
  set("ed-fin-pagato", money(withoutSolar));
  set("ed-fin-pagato-sub", lEnergiaInParole(data.house));
  set("ed-fin-costo", money(realCost));
  set("ed-fin-costo-sub", `${formatNumber(data.gridImport, 1)} kWh ${t("dalla rete", "from grid")}`);
  set("ed-fin-risp", money(saved));
  set("ed-fin-imm", money(exportIncome));
  if (bundle.year) {
    const annualImport = Math.max(0, Number(bundle.year.gridImport) || 0) * importPrice;
    const annualWithoutSolar = Math.max(0, Number(bundle.year.house) || 0) * importPrice;
    set("ed-year-pagato", money(annualImport));
    set("ed-year-risparmio", money(Math.max(0, annualWithoutSolar - annualImport)));
  }
  const overview = doc?.getElementById("view-panoramica");
  if (overview) {
    overview.dataset.dmFinancialFormula = aFasce ? "ore*prezzoDellaFascia" : "gridImport*importPrice";
    overview.dataset.dmImportPrice = String(importPrice);
    overview.dataset.dmExportPrice = String(exportPrice);
  }
  return true;
}
function installCostSettingsOwner() {
  const current = root.edSaveCosti;
  if (typeof current === "function" && current.__dmCanonicalEnergyRates) return true;
  function saveCanonicalEnergyRates() {
    const importInput = doc?.getElementById("ed-costo-kwh");
    const exportInput = doc?.getElementById("ed-prezzo-imm");
    const normalize = (input) => {
      const parsed = Number(String(input?.value ?? "").replace(",", "."));
      return Number.isFinite(parsed) && parsed >= 0 ? String(parsed) : "0";
    };
    const importRate = normalize(importInput);
    const exportRate = normalize(exportInput);
    root.localStorage?.setItem("cd_costo_kwh", importRate);
    root.localStorage?.setItem("cd_prezzo_immissione", exportRate);
    salvaLeFasceDellaScheda();
    const card = doc?.querySelector?.(".dm-energy-cost-card");
    const entityInput = doc?.getElementById("ed-costo-kwh-entita");
    const entityId = clean(entityInput?.value);
    const entityMode = card?.dataset?.dmImportRateMode === "entity" && entityId;
    persistEnergyField(
      root.DashboardModernModules?.store,
      "rates",
      "import_entity",
      entityMode ? entityId : ""
    );
    root.cdMarkDirty?.();
    root.cdSyncPush?.();
    root.DashboardModernEnergyService?.refreshNow?.();
    const runtimeBundle = root.__DASHBOARDMODERN_RUNTIME_ROOT__?.bundle;
    if (runtimeBundle) root.setTimeout?.(() => applyFinancialOverview(runtimeBundle), 0);
    return true;
  }
  saveCanonicalEnergyRates.__dmCanonicalEnergyRates = true;
  saveCanonicalEnergyRates.__dmPrevious = current;
  root.edSaveCosti = saveCanonicalEnergyRates;
  return true;
}
function removeWeeklyDash() {
  const diff = doc?.getElementById("ed-w-diff");
  if (diff) {
    diff.hidden = true;
    diff.setAttribute("aria-hidden", "true");
  }
}
function schedule6() {
  if (state13.frame) return;
  state13.frame = root.requestAnimationFrame?.(() => {
    state13.frame = 0;
    removeWeeklyDash();
    applyReportArtwork();
    installDailyChartOverride();
    installCostSettingsOwner();
    const bundle = root.__DASHBOARDMODERN_RUNTIME_ROOT__?.bundle;
    if (bundle?.month) applyFinancialOverview(bundle);
  }) || root.setTimeout?.(() => {
    state13.frame = 0;
    removeWeeklyDash();
    applyReportArtwork();
    installDailyChartOverride();
    installCostSettingsOwner();
    const bundle = root.__DASHBOARDMODERN_RUNTIME_ROOT__?.bundle;
    if (bundle?.month) applyFinancialOverview(bundle);
  }, 0);
}
function subscribeStore2() {
  if (state13.subscribed) return;
  const store2 = root.DashboardModernModules?.store;
  if (typeof store2?.subscribe !== "function") return;
  state13.subscribed = true;
  store2.subscribe((change) => {
    if (["appliances", "loads", "energy", "report", "snapshot"].includes(change?.section)) schedule6();
  });
}
function installStyles8() {
  installStyle("dm-energy-report-polish-style", `
    #ed-w-diff{display:none!important}
    #ed-device-list .ed-dev-icon[data-dm-artwork]{display:grid!important;place-items:center!important;width:58px!important;height:58px!important;min-width:58px!important;padding:0!important;border-radius:17px!important;background:transparent!important;overflow:hidden!important}
    #ed-device-list .ed-dev-icon[data-dm-artwork] .dm-appliance-art,#ed-device-list .ed-dev-icon[data-dm-artwork] svg{display:block!important;width:56px!important;height:56px!important;max-width:56px!important;max-height:56px!important}
    #ed-daily-canvas[data-dm-actual-history]{min-height:250px!important}

    /* La riga sotto «Mese / Anno» non cresce quando arrivano le pastiglie.
     *
     * «C'e' qualcosa che si aggiorna con layout differenti: la riga sotto a
     * mese e anno prima ha una grafica poi cambia.» Misurato: a 412 px di
     * larghezza la riga del periodo passa da 77 a 96 pixel nel momento in cui
     * il pacchetto arriva e le tre pastiglie vengono scritte. Su schermo largo
     * non si muove di un pixel, e per questo non si vede da un computer: li'
     * le pastiglie stanno in fila con le due tendine («margin-left:auto»),
     * mentre sotto ai 640 px la riga diventa una colonna e loro si prendono un
     * rigo tutto loro — un rigo che al primo disegno non c'e' ancora.
     *
     * Venti pixel: e' alta cosi' una pastiglia — quattro di margine sopra,
     * dodici di testo a dieci punti, quattro sotto. Si tiene il posto
     * da subito invece di riempirlo dopo, e cosi' quello che sta sotto non
     * scende piu'. La misura la difende una prova che apre la pagina larga 412
     * e confronta la riga vuota con la riga piena: il giorno che la pastiglia
     * cambia altezza, quella prova cade insieme a questa riga.
     *
     * Vuoto non si scrive niente, e non si mette nessun «—»: un numero finto
     * sotto al mese si legge come un numero. */
    @media (max-width:640px){
      #ed-yoy-chips{min-height:20px!important}
    }
  `);
}
function installEnergyReportPolishSection() {
  if (!doc || state13.installed) return;
  state13.installed = true;
  installStyles8();
  installCostSettingsOwner();
  root.addEventListener?.("dashboardmodern:legacy-ready", () => {
    installDailyChartOverride();
    installCostSettingsOwner();
    for (const name of ["renderEnergyDashboard", "renderEdDeviceList"]) wrapFunction(name, `__dmEnergyReport_${name}`, schedule6);
    subscribeStore2();
    schedule6();
  });
  root.addEventListener?.("dashboardmodern:runtime-ready", () => {
    subscribeStore2();
    installCostSettingsOwner();
    schedule6();
  });
  root.addEventListener?.("dashboardmodern:period-bundle", (event) => {
    applyAutonomy(event.detail);
    applyFinancialOverview(event.detail);
    schedule6();
  });
  root.addEventListener?.("dashboardmodern:energy-stable", (event) => {
    applyAutonomy(event.detail);
    applyFinancialOverview(event.detail);
    schedule6();
  });
  doc.addEventListener("click", (event) => {
    if (event.target?.closest?.("[data-energy-tab],.energy-tab,.sub-tab-btn,.ed-tab")) root.setTimeout?.(schedule6, 0);
  }, true);
  schedule6();
}
senzaCadere(installEnergyReportPolishSection);

// src/sections/beta25-real-device-fixes-section.js
var KEY13 = "__DASHBOARDMODERN_BETA25_REAL_DEVICE_FIXES__";
var state14 = root[KEY13] ||= {
  installed: false,
  listeners: false,
  storeUnsubscribe: null,
  repairingAppliances: false
};
var PRIMARY_ID = "primary";
function glyph2(icon2) {
  return directEmoji(icon2) || roomGlyph(icon2);
}
function roomList() {
  const value = section("rooms", []);
  return Array.isArray(value) ? value : [];
}
function applianceList() {
  const value = section("appliances", []);
  return Array.isArray(value) ? value : [];
}
function projectTemperatureEntries(room = {}, entries = []) {
  const normalized = (Array.isArray(entries) ? entries : []).map(normalizeTemperatureEntry).filter((entry) => entry.temp || entry.hum);
  const primary = normalized[0] || null;
  const metadata = { ...room.metadata || {} };
  const extras = normalized.slice(1).map((entry, index) => ({
    id: clean(entry.id) && entry.id !== PRIMARY_ID ? clean(entry.id) : `temperature-extra-${index + 1}`,
    name: clean(entry.name),
    temp: clean(entry.temp),
    hum: clean(entry.hum)
  }));
  if (extras.length) metadata.temperature_entries = extras;
  else delete metadata.temperature_entries;
  return {
    ...room,
    temp: clean(primary?.temp),
    hum: clean(primary?.hum),
    temp_name: clean(primary?.name),
    metadata
  };
}
function upsertTemperatureEntry(room = {}, entry = {}, editingId = "") {
  const entries = temperatureEntries(room).map((item) => ({ ...item }));
  const next = normalizeTemperatureEntry(entry, entries.length);
  const target = clean(editingId);
  if (target) {
    const index = entries.findIndex((item) => item.id === target);
    if (index >= 0) entries[index] = { ...next, id: target };
    else entries.push(next);
  } else {
    if (!clean(next.id) || next.id === PRIMARY_ID)
      next.id = `temperature-${Date.now().toString(36)}`;
    entries.push(next);
  }
  return projectTemperatureEntries(room, entries);
}
function removeTemperatureEntry(room = {}, entryId = "") {
  const target = clean(entryId);
  const entries = temperatureEntries(room).filter((entry) => entry.id !== target);
  return projectTemperatureEntries(room, entries);
}
function temperatureRecords() {
  return roomList().flatMap(
    (room) => temperatureEntries(room).filter((entry) => clean(entry.temp) || clean(entry.hum)).map((entry) => ({ room, entry }))
  );
}
var humidityEntity = (entry) => humidityEntry(entry);
function renderBeta25TemperatureCards() {
  return renderTemperatureCards();
}
function scriviCampoEntita(input, valore) {
  if (!input) return false;
  input.value = valore;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}
function entityField(id, label, value = "", optional = true) {
  return `<label class="ed-slot"><span class="ed-slot-lbl">${esc(label)}${optional ? ` <span class="ed-acc-n">${t("Facoltativo", "Optional")}</span>` : ""}</span><span class="ed-form-row"><input id="${id}" class="ed-input ed-slot-in mono" value="${esc(value)}" placeholder="sensor.entity"><button type="button" class="dm-entity-picker" data-beta25-pick="${id}" aria-label="${t("Seleziona entità", "Select entity")}">🔍</button></span></label>`;
}
function temperatureRowsMarkup() {
  return temperatureRecords().map(({ room, entry }) => {
    const sensors = [clean(entry.temp), humidityEntity(entry)].filter(Boolean).join(" · ");
    const detail = [clean(entry.name), sensors].filter(Boolean).join(" · ");
    return `<article class="ed-row dm-temperature-card" data-beta25-temperature-row data-room-id="${esc(room.id)}" data-temperature-id="${esc(entry.id)}"><div class="dm-temperature-card-icon">${root.cdIconMarkup?.(room.icon || "🌡️", 28) || esc(glyph2(room.icon))}</div><div class="ed-row-main"><div class="ed-row-new">${esc(clean(room.name) || t("Stanza", "Room"))}</div><div class="ed-row-old">${esc(detail)}</div></div><button type="button" class="ed-del" data-beta25-temperature-edit>✏️</button><button type="button" class="ed-del" data-beta25-temperature-delete>🗑️</button></article>`;
  }).join("");
}
function roomOptions() {
  return roomList().map((room) => `<option value="${esc(room.id)}">${esc(clean(room.name) || clean(room.id))}</option>`).join("");
}
function renderBeta25TemperatureEditor() {
  const active = doc?.querySelector?.(".ed-tab.active")?.dataset?.tab;
  if (active && active !== "sez7" && active !== "temperature" && active !== "temp") return false;
  const target = doc?.getElementById?.("ed-body");
  if (!target || !roomList().length) return false;
  const rows = temperatureRowsMarkup();
  target.innerHTML = `<div class="ed-intro" data-beta25-temperature-editor>${t("La stessa stanza può essere selezionata più volte. Ogni associazione può avere un nome e sensori temperatura/umidità propri.", "The same room can be selected multiple times. Each association can have its own name, temperature entity and humidity entity.")}</div><div class="ed-list" data-beta25-temperature-list>${rows || `<div class="ed-empty">${t("Nessuna temperatura configurata.", "No temperature configured.")}</div>`}</div><form class="ed-form dm-temperature-form" data-beta25-temperature-form><div class="ed-sec-title" data-beta25-temperature-title>＋ ${t("Aggiungi temperatura", "Add temperature")}</div><label class="ed-slot"><span class="ed-slot-lbl">${t("Stanza", "Room")}</span><select id="dm-temperature-room" class="ed-input" required><option value="">— ${t("Seleziona stanza", "Select room")} —</option>${roomOptions()}</select></label><label class="ed-slot"><span class="ed-slot-lbl">${t("Nome temperatura", "Temperature name")} <span class="ed-acc-n">${t("Facoltativo", "Optional")}</span></span><input id="dm-temperature-name" class="ed-input" placeholder="${t("Nome visualizzato facoltativo", "Optional display name")}"></label>${entityField("ed-pl-temp", t("Entità temperatura", "Temperature entity"), "", false)}${entityField("dm-humidity-new", t("Entità umidità", "Humidity entity"))}<div class="dm-temperature-actions"><button type="submit" class="ed-btn-add" data-beta25-temperature-submit>${t("Aggiungi", "Add")}</button><button type="button" class="ed-btn-secondary" data-beta25-temperature-cancel hidden>${t("Annulla", "Cancel")}</button></div></form>`;
  const form = target.querySelector("[data-beta25-temperature-form]");
  const select = form.querySelector("#dm-temperature-room");
  const nameInput = form.querySelector("#dm-temperature-name");
  let editingRoomId = "";
  let editingEntryId = "";
  let temperatureNameDraft = clean(nameInput?.value);
  nameInput?.addEventListener("input", () => {
    temperatureNameDraft = nameInput.value;
  });
  const reset = () => {
    editingRoomId = "";
    editingEntryId = "";
    temperatureNameDraft = "";
    delete form.dataset.beta25EditingId;
    delete form.dataset.beta25EditingRoom;
    form.reset();
    select.disabled = false;
    target.querySelector("[data-beta25-temperature-title]").textContent = `＋ ${t("Aggiungi temperatura", "Add temperature")}`;
    target.querySelector("[data-beta25-temperature-submit]").textContent = t("Aggiungi", "Add");
    target.querySelector("[data-beta25-temperature-cancel]").hidden = true;
  };
  target.querySelectorAll("[data-beta25-pick]").forEach(
    (button) => button.addEventListener("click", () => root.wzPickEntity?.(target.querySelector(`#${button.dataset.beta25Pick}`)))
  );
  target.querySelectorAll("[data-beta25-temperature-edit]").forEach(
    (button) => button.addEventListener("click", () => {
      const row = button.closest("[data-beta25-temperature-row]");
      const room = roomList().find((item) => clean(item.id) === clean(row.dataset.roomId));
      const entry = temperatureEntries(room).find((item) => item.id === row.dataset.temperatureId);
      if (!room || !entry) return;
      editingRoomId = clean(room.id);
      editingEntryId = clean(entry.id);
      form.dataset.beta25EditingId = editingEntryId;
      form.dataset.beta25EditingRoom = editingRoomId;
      select.value = editingRoomId;
      select.disabled = false;
      nameInput.value = clean(entry.name);
      temperatureNameDraft = nameInput.value;
      scriviCampoEntita(form.querySelector("#ed-pl-temp"), clean(entry.temp));
      scriviCampoEntita(form.querySelector("#dm-humidity-new"), clean(entry.hum));
      target.querySelector("[data-beta25-temperature-title]").textContent = `${t("Modifica", "Edit")} ${clean(room.name)}`;
      target.querySelector("[data-beta25-temperature-submit]").textContent = t("Salva modifiche", "Save changes");
      target.querySelector("[data-beta25-temperature-cancel]").hidden = false;
    })
  );
  target.querySelectorAll("[data-beta25-temperature-delete]").forEach(
    (button) => button.addEventListener("click", async () => {
      const row = button.closest("[data-beta25-temperature-row]");
      const store2 = dashboardStore();
      const room = store2?.getSection?.("rooms")?.find((item) => clean(item.id) === clean(row.dataset.roomId));
      if (!room) return;
      await store2.updateItem("rooms", room.id, removeTemperatureEntry(room, row.dataset.temperatureId));
      root.queueMicrotask?.(renderBeta25TemperatureEditor);
    })
  );
  target.querySelector("[data-beta25-temperature-cancel]")?.addEventListener("click", reset);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const roomId = clean(select.value) || editingRoomId;
    const temp = clean(form.querySelector("#ed-pl-temp")?.value);
    if (!roomId || !temp.includes(".")) {
      root.alert?.(t("Seleziona una stanza e un'entità temperatura valida.", "Select a room and a valid temperature entity."));
      return;
    }
    const store2 = dashboardStore();
    const stanze2 = store2?.getSection?.("rooms") || [];
    const room = stanze2.find((item) => clean(item.id) === roomId);
    if (!room) return;
    const voce = {
      id: editingEntryId || `temperature-${Date.now().toString(36)}`,
      name: clean(temperatureNameDraft),
      temp,
      hum: clean(form.querySelector("#dm-humidity-new")?.value)
    };
    const sposta = Boolean(editingEntryId) && Boolean(editingRoomId) && roomId !== editingRoomId;
    if (sposta) {
      const vecchia = stanze2.find((item) => clean(item.id) === editingRoomId);
      if (vecchia)
        await store2.updateItem("rooms", editingRoomId, removeTemperatureEntry(vecchia, editingEntryId));
      await store2.updateItem(
        "rooms",
        roomId,
        upsertTemperatureEntry(room, { ...voce, id: `temperature-${Date.now().toString(36)}` })
      );
    } else {
      await store2.updateItem("rooms", roomId, upsertTemperatureEntry(room, voce, editingEntryId));
    }
    reset();
    renderBeta25TemperatureCards();
    root.queueMicrotask?.(renderBeta25TemperatureEditor);
  });
  target.dataset.renderer = "temperature-beta25";
  return true;
}
function preferredApplianceVisual(device = {}) {
  const selected = clean(device.visual_key || device.device_type || device.type || device.icon || device.name);
  const kind = canonicalArtworkType(selected);
  if (clean(device.visual_type).toLowerCase() === "asset" && kind)
    return { kind: "asset", value: selected, artwork: kind };
  const image = clean(device.image || device.image_url);
  if (image) return { kind: "image", value: image, artwork: "" };
  return kind ? { kind: "asset", value: selected, artwork: kind } : null;
}
async function repairStoredApplianceVisuals() {
  if (state14.repairingAppliances) return false;
  const store2 = dashboardStore();
  if (!store2?.getSection || !store2?.updateItem) return false;
  const repairs = store2.getSection("appliances").filter((device) => {
    const visual = preferredApplianceVisual(device);
    return visual?.kind === "asset" && (clean(device.image) || clean(device.image_url));
  });
  if (!repairs.length) return false;
  state14.repairingAppliances = true;
  try {
    for (const device of repairs)
      await store2.updateItem("appliances", device.id, { image: "", image_url: "" });
    return true;
  } finally {
    state14.repairingAppliances = false;
  }
}
function repairApplianceCards() {
  const configured = applianceList();
  if (!configured.length) return false;
  const byId = new Map(configured.map((device) => [clean(device.id), device]));
  let repaired = false;
  doc?.querySelectorAll?.("#page-appliances-main .appl-wide-card[data-appliance-id],#appl-grid-overview .appl-wide-card[data-appliance-id]").forEach((card, index) => {
    const device = byId.get(clean(card.dataset.applianceId)) || configured[index];
    const visual = preferredApplianceVisual(device);
    if (visual?.kind !== "asset" || !visual.artwork) return;
    const media = card.querySelector(".appl-visual .appl-ic");
    if (!media) return;
    const current = media.querySelector(":scope>.dm-appliance-art");
    if (!current || current.dataset.dmArt !== visual.artwork) media.innerHTML = applianceArtwork(visual.artwork, 96);
    card.dataset.dmArtwork = visual.artwork;
    card.dataset.dmMediaKind = "asset";
    repaired = true;
  });
  return repaired;
}
function installTemperatureOwners() {
  return false;
}
function subscribeStore3() {
  if (state14.storeUnsubscribe || !dashboardStore()?.subscribe) return;
  state14.storeUnsubscribe = dashboardStore().subscribe((change) => {
    if (change?.section === "rooms" || change?.section === "snapshot") {
      installTemperatureOwners();
      renderBeta25TemperatureCards();
      const active = doc?.querySelector?.(".ed-tab.active")?.dataset?.tab;
      if (active === "sez7" || active === "temperature" || active === "temp")
        root.queueMicrotask?.(renderBeta25TemperatureEditor);
    }
    if (change?.section === "appliances") {
      root.queueMicrotask?.(() => {
        repairStoredApplianceVisuals();
        repairApplianceCards();
      });
    }
  });
}
function scheduleTemperatureEditor() {
  root.queueMicrotask?.(() => {
    installTemperatureOwners();
    renderBeta25TemperatureCards();
    renderBeta25TemperatureEditor();
  });
}
function installBeta25RealDeviceFixes() {
  if (!doc) return false;
  installTemperatureOwners();
  subscribeStore3();
  repairStoredApplianceVisuals();
  repairApplianceCards();
  renderBeta25TemperatureCards();
  if (!state14.listeners) {
    state14.listeners = true;
    for (const name of [
      "dashboardmodern:legacy-ready",
      "dashboardmodern:runtime-ready",
      "dashboardmodern:persistence-restored"
    ])
      root.addEventListener?.(name, () => {
        installTemperatureOwners();
        subscribeStore3();
        renderBeta25TemperatureCards();
        repairStoredApplianceVisuals();
        repairApplianceCards();
      });
    root.addEventListener?.("dashboardmodern:temperature-editor-rendered", scheduleTemperatureEditor);
    root.addEventListener?.("dashboardmodern:state-changed", (event) => {
      const changed = new Set(
        (event?.detail?.entity_ids || [event?.detail?.entity_id]).map?.(clean) || []
      );
      if (changed.size && temperatureRecords().some(
        ({ entry }) => changed.has(clean(entry.temp)) || changed.has(humidityEntity(entry))
      ))
        renderBeta25TemperatureCards();
    });
    doc.addEventListener(
      "click",
      (event) => {
        if (event.target?.closest?.(".ed-tab[data-tab='sez7'],[data-tab='temperature'],[data-tab='temp']"))
          root.setTimeout?.(scheduleTemperatureEditor, 0);
        if (event.target?.closest?.("#page-appliances-main,.appl-section-tab"))
          root.queueMicrotask?.(repairApplianceCards);
      },
      true
    );
  }
  state14.installed = true;
  return true;
}
if (doc?.readyState === "loading")
  doc.addEventListener("DOMContentLoaded", installBeta25RealDeviceFixes, { once: true });
else senzaCadere(installBeta25RealDeviceFixes);

// src/core/batterie-di-casa.js
var CHIAVE_BATTERIE = "cd_batterie";
var SOGLIA_PREDEFINITA = 20;
var SOGLIA_MASSIMA = 90;
var pulito4 = (valore) => String(valore ?? "").trim();
var numero2 = (valore) => {
  const letto = Number(valore);
  return Number.isFinite(letto) ? letto : null;
};
function sogliaDelleBatterie(stored) {
  const scritta = numero2(stored?.soglia);
  if (scritta === null) return SOGLIA_PREDEFINITA;
  return Math.round(Math.max(1, Math.min(SOGLIA_MASSIMA, scritta)));
}
function eUnaBatteria(stato) {
  if (pulito4(stato?.attributes?.device_class).toLowerCase() !== "battery") return false;
  return pulito4(stato?.attributes?.unit_of_measurement) === "%";
}
function batterieDichiarate(config) {
  const righe = righeDichiarate(config);
  return righe ? righe.filter((riga2) => riga2.entity) : null;
}
function batterieDiCasa({ configurate = [], stati = {}, tolte = [] } = {}) {
  const elenco = (lista) => Array.isArray(lista) ? lista.map(pulito4).filter(Boolean) : [];
  const fuori = new Set(elenco(tolte));
  const viste = /* @__PURE__ */ new Set();
  const uscita = [];
  const metti = (id) => {
    if (!id || fuori.has(id) || viste.has(id)) return;
    viste.add(id);
    uscita.push(id);
  };
  for (const id of elenco(configurate)) metti(id);
  for (const [id, stato] of Object.entries(stati || {})) if (eUnaBatteria(stato)) metti(pulito4(id));
  return Object.freeze(uscita);
}
function letturaDellaBatteria(entity, stato, { soglia = SOGLIA_PREDEFINITA, nome = "" } = {}) {
  const livello = numero2(stato?.state);
  return Object.freeze({
    entity: pulito4(entity),
    name: pulito4(nome) || pulito4(stato?.attributes?.friendly_name) || pulito4(entity),
    level: livello,
    muta: livello === null,
    scarica: livello !== null && livello <= sogliaDelleBatterie({ soglia })
  });
}
function batterieLette(entities = [], states2 = {}, { soglia, nome } = {}) {
  const quanto = sogliaDelleBatterie({ soglia });
  const dammiIlNome = typeof nome === "function" ? nome : () => "";
  return (Array.isArray(entities) ? entities : []).map((entity) => pulito4(entity)).filter(Boolean).map(
    (entity) => letturaDellaBatteria(entity, states2?.[entity], {
      soglia: quanto,
      nome: dammiIlNome(entity)
    })
  ).sort((sinistra, destra) => {
    if (sinistra.muta !== destra.muta) return sinistra.muta ? 1 : -1;
    if (sinistra.muta) return sinistra.name.localeCompare(destra.name);
    return sinistra.level - destra.level;
  });
}
function riepilogoBatterie(righe = []) {
  const elenco = Array.isArray(righe) ? righe : [];
  const lette = elenco.filter((riga2) => !riga2.muta);
  const scariche = lette.filter((riga2) => riga2.scarica);
  return Object.freeze({
    quante: elenco.length,
    lette: lette.length,
    scariche: scariche.length,
    mute: elenco.length - lette.length,
    /* La piu' bassa fra quelle che rispondono: senza nessuna che risponda non
     * c'e' una piu' bassa, e dire zero sarebbe inventare un allarme. */
    minima: lette.length ? lette[0] : null
  });
}

// src/core/automazioni.js
var pulito5 = (valore) => String(valore ?? "").trim();
var MINUTO = 6e4;
var ORA = 60 * MINUTO;
var GIORNO = 24 * ORA;
var CHIAVE_AUTOMAZIONI = "cd_automazioni";
var AUTOMAZIONI_AL_MASSIMO = 500;
var CONDIZIONI_AL_MASSIMO = 4;
var AZIONI_AL_MASSIMO = 12;
var ORARI_AL_MASSIMO = 4;
var ENTITA_AL_MASSIMO = 60;
var TERMOSTATI_AL_MASSIMO = 6;
var FASCE_AL_MASSIMO = 6;
var ASPETTA_AL_MASSIMO = 12 * 60;
var QUANDO = Object.freeze([
  "orario",
  "apertura",
  "movimento",
  "valore",
  "persone",
  "antifurto",
  "elettrodomestico",
  /* I QUANDO generici, per chi vuole tutto Home Assistant e non solo le cose
   * di casa che la plancia conosce: un'entita' qualsiasi che cambia stato,
   * un attributo che cambia, un evento del bus (il tasto Zigbee che manda
   * `zha_event`), e un battito ogni N minuti. */
  "stato",
  "attributo",
  "evento",
  "ogni"
]);
var SOLO_SE = Object.freeze([
  "notte",
  "fascia",
  "giorni",
  "casa",
  "stato",
  "valore",
  "uguale",
  "attributo",
  "sole"
]);
var ALLORA = Object.freeze([
  "accendi",
  "spegni",
  "tapparella",
  "clima",
  "azione",
  "notifica",
  "aspetta",
  "imposta",
  "media",
  "aspettaChe",
  "servizio"
]);
var MODI = Object.freeze(["ricomincia", "ignora", "coda"]);
var DOMINI = Object.freeze({
  accendi: Object.freeze([
    "light",
    "switch",
    "fan",
    "input_boolean",
    "automation",
    "humidifier",
    "media_player",
    "script",
    "scene",
    "button",
    "input_button"
  ]),
  spegni: Object.freeze([
    "light",
    "switch",
    "fan",
    "input_boolean",
    "automation",
    "humidifier",
    "media_player"
  ]),
  tapparella: Object.freeze(["cover"]),
  clima: Object.freeze(["climate"]),
  apertura: Object.freeze(["binary_sensor", "cover", "lock"]),
  movimento: Object.freeze(["binary_sensor"]),
  valore: Object.freeze(["sensor", "number", "input_number"]),
  persone: Object.freeze(["person", "device_tracker"]),
  antifurto: Object.freeze(["alarm_control_panel"]),
  elettrodomestico: Object.freeze(["sensor"]),
  finestre: Object.freeze(["binary_sensor"]),
  imposta: Object.freeze([
    "input_number",
    "number",
    "input_select",
    "select",
    "input_text",
    "text",
    "input_boolean"
  ]),
  media: Object.freeze(["media_player"])
});
var DOMINI_CHIUSI = /* @__PURE__ */ new Set([
  "hassio",
  "backup",
  "recorder",
  "shell_command",
  "command_line",
  "python_script",
  "pyscript",
  "hacs",
  "update",
  "system_log",
  "logger",
  "auth",
  "cloud",
  "homeassistant_alerts",
  "zha",
  "mqtt"
]);
var SERVIZI_CHIUSI = /* @__PURE__ */ new Set([
  "lock.unlock",
  "lock.open",
  "alarm_control_panel.alarm_disarm",
  "homeassistant.restart",
  "homeassistant.stop",
  "homeassistant.reload_all",
  "homeassistant.reload_core_config",
  "homeassistant.reload_config_entry",
  "homeassistant.set_location",
  "homeassistant.save_persistent_states"
]);
var SERVIZIO_BUONO = /^([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/;
function servizioPermesso(scritto) {
  const m = SERVIZIO_BUONO.exec(pulito5(scritto).toLowerCase());
  if (!m) return false;
  if (DOMINI_CHIUSI.has(m[1]) || SERVIZI_CHIUSI.has(`${m[1]}.${m[2]}`)) return false;
  if (m[2] === "reload" || m[2].startsWith("reload_")) return false;
  return true;
}
var ENTITA_BUONA = /^[a-z_]+\.[a-z0-9_]+$/;
var ORA_BUONA = /^([01]\d|2[0-3]):[0-5]\d$/;
var dominioDi = (id) => pulito5(id).split(".")[0];
function entitaDi(valore, domini = null) {
  const id = pulito5(valore).toLowerCase().slice(0, 255);
  if (!ENTITA_BUONA.test(id)) return "";
  if (domini && !domini.includes(dominioDi(id))) return "";
  return id;
}
function elencoDiEntita(valore, domini, quante = ENTITA_AL_MASSIMO) {
  const elenco = Array.isArray(valore) ? valore : pulito5(valore) ? [valore] : [];
  return [...new Set(elenco.map((v) => entitaDi(v, domini)).filter(Boolean))].slice(0, quante);
}
function numero3(valore) {
  if (valore === null || valore === void 0 || valore === "") return null;
  const n = Number(String(valore).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
var fra = (n, min, max) => Math.max(min, Math.min(max, n));
function intero(valore, min, max, ripiego) {
  const n = numero3(valore);
  return n === null ? ripiego : fra(Math.round(n), min, max);
}
function ora(valore, ripiego = "") {
  const testo = pulito5(valore);
  if (ORA_BUONA.test(testo)) return testo;
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(testo);
  if (m && Number(m[1]) < 24 && Number(m[2]) < 60) return `${m[1].padStart(2, "0")}:${m[2]}`;
  return ripiego;
}
function minutiDi(testo) {
  const scritto = ora(testo);
  if (!scritto) return null;
  const [h, m] = scritto.split(":").map(Number);
  return h * 60 + m;
}
function giorniDi(valore) {
  return Array.isArray(valore) && valore.length === 7 ? valore.map((g) => g === true) : [true, true, true, true, true, true, true];
}
function leggiJson(valore) {
  if (valore && typeof valore === "object") return valore;
  if (typeof valore !== "string") return null;
  try {
    return JSON.parse(valore);
  } catch (_errore) {
    return null;
  }
}
function orologioNelFuso(istante, fuso) {
  if (!fuso) return istante;
  try {
    const parti = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: fuso,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      }).formatToParts(new Date(istante)).map((p) => [p.type, p.value])
    );
    const muro = new Date(
      Number(parti.year),
      Number(parti.month) - 1,
      Number(parti.day),
      Number(parti.hour) % 24,
      Number(parti.minute),
      Number(parti.second),
      new Date(istante).getMilliseconds()
    ).getTime();
    return Number.isFinite(muro) ? muro : istante;
  } catch (_errore) {
    return istante;
  }
}
var giornoDellaSettimana = (istante) => (new Date(istante).getDay() + 6) % 7;
function alleOre(istante, piuGiorni, minuti) {
  const d = new Date(istante);
  d.setDate(d.getDate() + piuGiorni);
  d.setHours(Math.floor(minuti / 60), minuti % 60, 0, 0);
  return d.getTime();
}
var minutiDelGiorno = (istante) => {
  const d = new Date(istante);
  return d.getHours() * 60 + d.getMinutes();
};
function quandoPulito(dato) {
  const d = dato && typeof dato === "object" ? dato : {};
  const tipo = QUANDO.includes(d.tipo) ? d.tipo : "orario";
  if (tipo === "orario") {
    const ore = [...new Set((Array.isArray(d.ore) ? d.ore : [d.ore]).map((o) => ora(o)))].filter(Boolean).slice(0, ORARI_AL_MASSIMO);
    const sole = ["alba", "tramonto"].includes(d.sole) ? d.sole : "";
    return {
      tipo,
      ore: ore.length || sole ? ore : ["07:00"],
      sole,
      scarto: intero(d.scarto, -180, 180, 0),
      giorni: giorniDi(d.giorni)
    };
  }
  if (tipo === "apertura")
    return {
      tipo,
      entita: elencoDiEntita(d.entita, DOMINI.apertura),
      verso: d.verso === "chiude" ? "chiude" : "apre"
    };
  if (tipo === "movimento")
    return {
      tipo,
      entita: elencoDiEntita(d.entita, DOMINI.movimento),
      verso: d.verso === "no" ? "no" : "si",
      minuti: intero(d.minuti, 1, 240, 5)
    };
  if (tipo === "valore")
    return {
      tipo,
      entita: entitaDi(d.entita, DOMINI.valore),
      verso: d.verso === "sotto" ? "sotto" : "sopra",
      soglia: numero3(d.soglia) ?? 0
    };
  if (tipo === "persone")
    return {
      tipo,
      verso: ["arriva", "esce", "tuttiFuori"].includes(d.verso) ? d.verso : "arriva",
      chi: elencoDiEntita(d.chi, DOMINI.persone)
    };
  if (tipo === "antifurto")
    return {
      tipo,
      entita: entitaDi(d.entita, DOMINI.antifurto),
      verso: ["inserito", "disinserito", "suona"].includes(d.verso) ? d.verso : "inserito"
    };
  if (tipo === "stato")
    return {
      tipo,
      entita: elencoDiEntita(d.entita),
      da: testoBreve(d.da),
      a: testoBreve(d.a),
      per: intero(d.per, 0, 240, 0)
    };
  if (tipo === "attributo")
    return {
      tipo,
      entita: entitaDi(d.entita),
      attributo: nomeDi(d.attributo),
      valore: testoBreve(d.valore)
    };
  if (tipo === "evento") return { tipo, evento: nomeDi(d.evento), filtro: filtroPulito(d.filtro) };
  if (tipo === "ogni") return { tipo, minuti: intero(d.minuti, 5, 1440, 30) };
  return {
    tipo,
    entita: entitaDi(d.entita, DOMINI.elettrodomestico),
    soglia: fra(numero3(d.soglia) ?? 5, 0.5, 5e3),
    minuti: intero(d.minuti, 1, 60, 3)
  };
}
var testoBreve = (v) => pulito5(v).replace(/[\r\n]+/g, " ").slice(0, 80);
var nomeDi = (v) => pulito5(v).toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 60);
function filtroPulito(v) {
  const fuori = {};
  const coppie = v && typeof v === "object" && !Array.isArray(v) ? Object.entries(v) : [];
  for (const [k, x] of coppie.slice(0, 6)) {
    const chiave = nomeDi(k);
    if (chiave) fuori[chiave] = testoBreve(x);
  }
  return fuori;
}
function datiPuliti(v) {
  const letto = typeof v === "string" ? leggiJson(v) : v;
  if (!letto || typeof letto !== "object" || Array.isArray(letto)) return {};
  const fuori = {};
  for (const [k, x] of Object.entries(letto).slice(0, 20)) {
    const chiave = nomeDi(k);
    if (!chiave || chiave === "entity_id") continue;
    if (x === null || ["string", "number", "boolean"].includes(typeof x))
      fuori[chiave] = typeof x === "string" ? x.slice(0, 200) : x;
    else if (Array.isArray(x)) fuori[chiave] = x.slice(0, 20).filter((y) => typeof y !== "object");
    else if (typeof x === "object") fuori[chiave] = datiPuliti(JSON.stringify(x));
  }
  return fuori;
}
function condizionePulita(dato) {
  const d = dato && typeof dato === "object" ? dato : {};
  if (!SOLO_SE.includes(d.tipo)) return null;
  const tipo = d.tipo;
  if (tipo === "notte") return { tipo, da: ora(d.da), a: ora(d.a) };
  if (tipo === "fascia") return { tipo, da: ora(d.da, "08:00"), a: ora(d.a, "20:00") };
  if (tipo === "giorni") return { tipo, giorni: giorniDi(d.giorni) };
  if (tipo === "casa") return { tipo, chi: d.chi === "nessuno" ? "nessuno" : "qualcuno" };
  if (tipo === "stato") {
    const entita2 = entitaDi(d.entita);
    return entita2 ? { tipo, entita: entita2, vale: d.vale === "spento" ? "spento" : "acceso" } : null;
  }
  if (tipo === "sole") return { tipo, posizione: d.posizione === "sotto" ? "sotto" : "sopra" };
  if (tipo === "uguale") {
    const entita2 = entitaDi(d.entita);
    return entita2 ? { tipo, entita: entita2, valore: testoBreve(d.valore), non: d.non === true } : null;
  }
  if (tipo === "attributo") {
    const entita2 = entitaDi(d.entita);
    return entita2 ? {
      tipo,
      entita: entita2,
      attributo: nomeDi(d.attributo),
      confronto: ["uguale", "sopra", "sotto"].includes(d.confronto) ? d.confronto : "uguale",
      valore: testoBreve(d.valore)
    } : null;
  }
  const entita = entitaDi(d.entita, DOMINI.valore);
  return entita ? {
    tipo,
    entita,
    verso: d.verso === "sotto" ? "sotto" : "sopra",
    soglia: numero3(d.soglia) ?? 0
  } : null;
}
var MAI_SULLE_COSE = /* @__PURE__ */ new Set(["lock", "alarm_control_panel"]);
var sulleCose = (valore) => elencoDiEntita(valore).filter((e) => !MAI_SULLE_COSE.has(dominioDi(e)));
function azionePulita(dato) {
  const d = dato && typeof dato === "object" ? dato : {};
  if (!ALLORA.includes(d.tipo)) return null;
  const tipo = d.tipo;
  if (tipo === "aspetta") return { tipo, minuti: intero(d.minuti, 1, ASPETTA_AL_MASSIMO, 2) };
  if (tipo === "notifica") {
    const testo = pulito5(d.testo).slice(0, 160);
    return testo ? { tipo, testo } : null;
  }
  if (tipo === "azione") {
    const nome = pulito5(d.nome).slice(0, 80);
    return nome ? { tipo, nome } : null;
  }
  if (tipo === "accendi") {
    const entita = sulleCose(d.entita);
    if (!entita.length) return null;
    const livello = entita.some((e) => dominioDi(e) === "light") ? intero(d.livello, 1, 100, null) : null;
    return livello === null ? { tipo, entita } : { tipo, entita, livello };
  }
  if (tipo === "spegni") {
    const entita = sulleCose(d.entita).filter(
      (e) => !["script", "scene", "button", "input_button"].includes(dominioDi(e))
    );
    return entita.length ? { tipo, entita } : null;
  }
  if (tipo === "tapparella") {
    const entita = elencoDiEntita(d.entita, DOMINI.tapparella);
    if (!entita.length) return null;
    const modo = ["apri", "chiudi", "posizione"].includes(d.modo) ? d.modo : "apri";
    return modo === "posizione" ? { tipo, entita, modo, posizione: intero(d.posizione, 0, 100, 50) } : { tipo, entita, modo };
  }
  if (tipo === "clima") {
    const entita = elencoDiEntita(d.entita, DOMINI.clima);
    if (!entita.length) return null;
    return d.modo === "spegni" ? { tipo, entita, modo: "spegni" } : { tipo, entita, modo: "temperatura", gradi: fra(numero3(d.gradi) ?? 21, 5, 35) };
  }
  if (tipo === "imposta") {
    const entita = entitaDi(d.entita, DOMINI.imposta);
    return entita ? { tipo, entita, valore: testoBreve(d.valore) } : null;
  }
  if (tipo === "media") {
    const entita = elencoDiEntita(d.entita, DOMINI.media);
    if (!entita.length) return null;
    const comando = ["play", "pausa", "stop", "successivo", "volume", "sorgente"].includes(
      d.comando
    ) ? d.comando : "play";
    return comando === "volume" ? { tipo, entita, comando, valore: String(intero(d.valore, 0, 100, 30)) } : comando === "sorgente" ? { tipo, entita, comando, valore: testoBreve(d.valore) } : { tipo, entita, comando };
  }
  if (tipo === "aspettaChe") {
    const entita = entitaDi(d.entita);
    return entita ? {
      tipo,
      entita,
      stato: testoBreve(d.stato) || "off",
      massimo: intero(d.massimo, 1, ASPETTA_AL_MASSIMO, 10)
    } : null;
  }
  const servizio = pulito5(d.servizio).toLowerCase();
  if (!servizioPermesso(servizio)) return null;
  return { tipo, servizio, entita: elencoDiEntita(d.entita), dati: datiPuliti(d.dati) };
}
function fascePulite(valore) {
  const mezzore = new Array(48).fill(false);
  for (const una of Array.isArray(valore) ? valore : []) {
    if (!Array.isArray(una) || una.length !== 2) continue;
    const da = fra(Math.round(Number(una[0]) / 30), 0, 48);
    const a = fra(Math.round(Number(una[1]) / 30), 0, 48);
    if (!Number.isFinite(da) || !Number.isFinite(a)) continue;
    for (let i = da; i < a; i += 1) mezzore[i] = true;
  }
  return fasceDalleMezzore(mezzore);
}
function fasceDalleMezzore(mezzore) {
  const fasce = [];
  let inizio = -1;
  for (let i = 0; i <= 48; i += 1) {
    const piena = i < 48 && mezzore[i] === true;
    if (piena && inizio < 0) inizio = i;
    if (!piena && inizio >= 0) {
      fasce.push([inizio * 30, i * 30]);
      inizio = -1;
    }
  }
  return fasce.slice(0, FASCE_AL_MASSIMO);
}
function mezzoreDelleFasce(fasce) {
  const mezzore = new Array(48).fill(false);
  for (const [da, a] of fascePulite(fasce))
    for (let i = da / 30; i < a / 30; i += 1) mezzore[i] = true;
  return mezzore;
}
var CRONO_DI_SERIE = Object.freeze({
  termostati: Object.freeze([]),
  inCasa: 21,
  fuori: 18,
  feriali: Object.freeze([Object.freeze([360, 480]), Object.freeze([1020, 1320])]),
  festivi: Object.freeze([Object.freeze([480, 1320])]),
  finestre: Object.freeze([]),
  finestraSpegne: true
});
var FASCE_DEL_PROGRAMMA = 8;
var gradiPuliti = (v, ripiego) => fra(Math.round((numero3(v) ?? ripiego) * 2) / 2, 5, 30);
function giornataDelProgramma(valore) {
  const grezze = [];
  for (const f of Array.isArray(valore) ? valore : []) {
    if (!f || typeof f !== "object") continue;
    const da = fra(Math.round(Number(f.da) / 30) * 30, 0, 1440);
    const a = fra(Math.round(Number(f.a) / 30) * 30, 0, 1440);
    if (!Number.isFinite(da) || !Number.isFinite(a) || a <= da) continue;
    grezze.push({ da, a, gradi: gradiPuliti(f.gradi, CRONO_DI_SERIE.inCasa) });
  }
  grezze.sort((x, y) => x.da - y.da || x.a - y.a);
  const fuori = [];
  for (const f of grezze) {
    const prima = fuori[fuori.length - 1];
    const da = prima ? Math.max(f.da, prima.a) : f.da;
    if (f.a <= da) continue;
    if (prima && prima.a === da && prima.gradi === f.gradi) prima.a = f.a;
    else fuori.push({ da, a: f.a, gradi: f.gradi });
  }
  return fuori.slice(0, FASCE_DEL_PROGRAMMA);
}
function programmaPulito(valore) {
  if (!valore || typeof valore !== "object" || Array.isArray(valore)) return null;
  return {
    feriali: giornataDelProgramma(valore.feriali),
    festivi: giornataDelProgramma(valore.festivi)
  };
}
var PROGRAMMA_DI_SERIE = Object.freeze({
  feriali: Object.freeze([
    Object.freeze({ da: 390, a: 510, gradi: 21 }),
    Object.freeze({ da: 1020, a: 1350, gradi: 20.5 })
  ]),
  festivi: Object.freeze([Object.freeze({ da: 480, a: 1380, gradi: 20.5 })])
});
function cronoPulito(dato) {
  const d = dato && typeof dato === "object" ? dato : {};
  const programma = programmaPulito(d.programma);
  const fasceDi = (giorno) => programma[giorno].map((f) => [f.da, f.a]);
  return {
    termostati: elencoDiEntita(d.termostati, DOMINI.clima, TERMOSTATI_AL_MASSIMO),
    inCasa: gradiPuliti(d.inCasa, CRONO_DI_SERIE.inCasa),
    fuori: gradiPuliti(d.fuori, CRONO_DI_SERIE.fuori),
    /* Col programma le fasce si leggono da li': dicono quando si e' «in
     * fascia», e chi le guarda — il racconto, il prossimo passaggio — non
     * deve sapere del programma per non sbagliare. */
    feriali: fascePulite(programma ? fasceDi("feriali") : d.feriali ?? CRONO_DI_SERIE.feriali),
    festivi: fascePulite(programma ? fasceDi("festivi") : d.festivi ?? CRONO_DI_SERIE.festivi),
    finestre: elencoDiEntita(d.finestre, DOMINI.finestre),
    finestraSpegne: d.finestraSpegne !== false,
    ...programma ? { programma } : {}
  };
}
var PASSI_AL_MASSIMO = 8;
var AZIONI_PER_PASSO = 6;
var GIORNO_DELL_ANNO = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
function periodoPulito(valore) {
  const da = pulito5(valore?.da);
  const a = pulito5(valore?.a);
  return GIORNO_DELL_ANNO.test(da) && GIORNO_DELL_ANNO.test(a) && da !== a ? { da, a } : null;
}
function nelPeriodo(periodo, adesso) {
  if (!periodo) return true;
  const d = new Date(adesso);
  const oggi = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return periodo.da <= periodo.a ? oggi >= periodo.da && oggi <= periodo.a : oggi >= periodo.da || oggi <= periodo.a;
}
function routinePulita(dato) {
  const d = dato && typeof dato === "object" ? dato : {};
  const viste = /* @__PURE__ */ new Set();
  const passi = [];
  for (const p of Array.isArray(d.passi) ? d.passi : []) {
    const ora2 = pulito5(p?.ora);
    if (!ORA_BUONA.test(ora2) || viste.has(ora2)) continue;
    viste.add(ora2);
    passi.push({
      ora: ora2,
      allora: (Array.isArray(p.allora) ? p.allora : []).map(azionePulita).filter(Boolean).slice(0, AZIONI_PER_PASSO)
    });
  }
  passi.sort((x, y) => x.ora.localeCompare(y.ora));
  return {
    giorni: giorniDi(d.giorni),
    periodo: periodoPulito(d.periodo),
    passi: passi.slice(0, PASSI_AL_MASSIMO)
  };
}
var CALENDARIO_DI_SERIE = Object.freeze({
  feriale: Object.freeze([Object.freeze([390, 510]), Object.freeze([1050, 1350])]),
  festivo: Object.freeze([Object.freeze([480, 1380])])
});
function calendarioPulito(dato) {
  const d = dato && typeof dato === "object" ? dato : {};
  const giorni = [];
  for (let i = 0; i < 7; i += 1)
    giorni.push(
      fascePulite(
        Array.isArray(d.giorni) && Array.isArray(d.giorni[i]) ? d.giorni[i] : i < 5 ? CALENDARIO_DI_SERIE.feriale : CALENDARIO_DI_SERIE.festivo
      )
    );
  return {
    entita: elencoDiEntita(d.entita, DOMINI.accendi),
    giorni,
    periodo: periodoPulito(d.periodo),
    fuori: d.fuori === "lascia" ? "lascia" : "spegni"
  };
}
var ID_BUONO = /^[a-z0-9_-]{1,64}$/i;
function automazionePulita(dato) {
  const d = dato && typeof dato === "object" && !Array.isArray(dato) ? dato : null;
  if (!d) return null;
  const id = ID_BUONO.test(pulito5(d.id)) ? pulito5(d.id) : "";
  if (!id) return null;
  const nome = pulito5(d.nome).slice(0, 60);
  const attiva = d.attiva !== false;
  const data = /^\d{4}-\d{2}-\d{2}$/.test(pulito5(d.scadenza?.data)) ? pulito5(d.scadenza.data) : "";
  const scadenza = data ? { data, stato: d.scadenza?.stato === "attiva" ? "attiva" : "spenta" } : null;
  const extra = scadenza ? { scadenza } : {};
  if (d.tipo === "crono")
    return { id, nome, attiva, ...extra, tipo: "crono", crono: cronoPulito(d.crono) };
  if (d.tipo === "fasce")
    return { id, nome, attiva, ...extra, tipo: "fasce", fasce: calendarioPulito(d.fasce) };
  const soloSe = (Array.isArray(d.soloSe) ? d.soloSe : []).map(condizionePulita).filter(Boolean).slice(0, CONDIZIONI_AL_MASSIMO);
  if (d.tipo === "routine")
    return {
      id,
      nome,
      attiva,
      ...extra,
      tipo: "routine",
      routine: routinePulita(d.routine),
      soloSe,
      tutte: d.tutte !== false
    };
  const allora = (Array.isArray(d.allora) ? d.allora : []).map(azionePulita).filter(Boolean).slice(0, AZIONI_AL_MASSIMO);
  return {
    id,
    nome,
    attiva,
    ...extra,
    tipo: "regola",
    quando: quandoPulito(d.quando),
    soloSe,
    /* «Tutte» le condizioni, o «almeno una». */
    tutte: d.tutte !== false,
    allora,
    modo: MODI.includes(d.modo) ? d.modo : "ricomincia",
    /* «Non piu' di una volta ogni X minuti». */
    pausa: intero(d.pausa, 0, 1440, 0)
  };
}
var chiaveDelGiornoDi = (istante) => {
  const d = new Date(istante);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
function eAttivaAdesso(a, adesso) {
  if (!a?.attiva) return false;
  if (!a.scadenza) return true;
  const oggi = chiaveDelGiornoDi(adesso);
  if (a.scadenza.stato === "spenta") return oggi >= a.scadenza.data;
  return oggi < a.scadenza.data;
}
function automazioniPulite(valore) {
  const letto = leggiJson(valore);
  const visti = /* @__PURE__ */ new Set();
  const fuori = [];
  for (const una of Array.isArray(letto) ? letto : []) {
    const buona = automazionePulita(una);
    if (!buona || visti.has(buona.id)) continue;
    visti.add(buona.id);
    fuori.push(buona);
    if (fuori.length >= AUTOMAZIONI_AL_MASSIMO) break;
  }
  return fuori;
}
function nuovoId(adesso = Date.now(), caso = Math.random()) {
  return `a${Math.floor(adesso).toString(36)}${Math.floor(caso * 1296).toString(36).padStart(2, "0")}`;
}
function eCompleta(a) {
  if (!a) return false;
  if (a.tipo === "crono") return a.crono.termostati.length > 0;
  if (a.tipo === "fasce") return a.fasce.entita.length > 0;
  if (a.tipo === "routine")
    return a.routine.passi.some((p) => p.allora.some((x) => x.tipo !== "aspetta"));
  const q = a.quando;
  const serveEntita = ["apertura", "movimento", "stato"].includes(q.tipo) ? q.entita.length > 0 : ["valore", "antifurto", "elettrodomestico"].includes(q.tipo) ? Boolean(q.entita) : q.tipo === "attributo" ? Boolean(q.entita && q.attributo) : q.tipo === "evento" ? Boolean(q.evento) : true;
  const faQualcosa = a.allora.some((x) => x.tipo !== "aspetta");
  return serveEntita && faQualcosa;
}
var RAD = Math.PI / 180;
function giulianoDi(ms) {
  return ms / GIORNO + 24405875e-1;
}
var msDelGiuliano = (j) => Math.round((j - 24405875e-1) * GIORNO);
function albaETramonto(lat, lon, giorno) {
  const la = numero3(lat);
  const lo = numero3(lon);
  if (la === null || lo === null) return null;
  const mezzogiorno = new Date(giorno);
  mezzogiorno.setHours(12, 0, 0, 0);
  const n = Math.round(giulianoDi(mezzogiorno.getTime()) - 2451545 + 8e-4);
  const jStella = n - lo / 360;
  const M = (357.5291 + 0.98560028 * jStella) % 360;
  const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 3e-4 * Math.sin(3 * M * RAD);
  const lambda = (M + C + 180 + 102.9372) % 360;
  const transito = 2451545 + jStella + 53e-4 * Math.sin(M * RAD) - 69e-4 * Math.sin(2 * lambda * RAD);
  const sinD = Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD);
  const cosD = Math.cos(Math.asin(sinD));
  const cosW = (Math.sin(-0.833 * RAD) - Math.sin(la * RAD) * sinD) / (Math.cos(la * RAD) * cosD);
  if (cosW < -1 || cosW > 1) return null;
  const w = Math.acos(cosW) / RAD;
  return { alba: msDelGiuliano(transito - w / 360), tramonto: msDelGiuliano(transito + w / 360) };
}
var stessoGiorno = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
function soleDelGiorno(statoDi, giorno) {
  const leggi = typeof statoDi === "function" ? statoDi : () => null;
  const casa = leggi("zone.home")?.attributes || {};
  const sole = leggi("sun.sun")?.attributes || {};
  const calcolato = albaETramonto(casa.latitude, casa.longitude, giorno);
  const daSole = (iso) => {
    const t2 = Date.parse(iso || "");
    if (!Number.isFinite(t2)) return null;
    if (stessoGiorno(t2, giorno)) return t2;
    if (calcolato) return null;
    return alleOre(giorno, 0, minutiDelGiorno(t2));
  };
  const alba = daSole(sole.next_rising) ?? calcolato?.alba ?? null;
  const tramonto = daSole(sole.next_setting) ?? calcolato?.tramonto ?? null;
  return alba !== null && tramonto !== null ? { alba, tramonto } : null;
}
var SCONOSCIUTI = /* @__PURE__ */ new Set(["", "unavailable", "unknown", "none"]);
var SPENTI2 = /* @__PURE__ */ new Set([
  "off",
  "closed",
  "closing",
  "not_home",
  "away",
  "idle",
  "paused",
  "standby",
  "locked",
  "disarmed"
]);
var statoNoto = (stato) => !SCONOSCIUTI.has(pulito5(stato?.state).toLowerCase());
var acceso = (stato) => statoNoto(stato) && !SPENTI2.has(pulito5(stato?.state).toLowerCase());
var RECUPERO_DELL_ORARIO = 5 * MINUTO;
var AVVIO_DELL_ELETTRODOMESTICO = 2 * MINUTO;
function istantiDelGiorno(quando2, istante, statoDi = null) {
  if (quando2?.tipo === "ogni") {
    const fuori = [];
    for (let m = 0; m < 1440; m += quando2.minuti) fuori.push(alleOre(istante, 0, m));
    return fuori;
  }
  if (!quando2 || quando2.tipo !== "orario") return [];
  if (!quando2.giorni[giornoDellaSettimana(istante)]) return [];
  if (quando2.sole) {
    const sole = soleDelGiorno(statoDi, istante);
    if (!sole) return [];
    return [sole[quando2.sole] + quando2.scarto * MINUTO];
  }
  return quando2.ore.map((o) => alleOre(istante, 0, minutiDi(o)));
}
function prossimoIstante(quando2, adesso, statoDi = null) {
  for (let i = 0; i <= 7; i += 1) {
    const giorno = alleOre(adesso, i, 12 * 60);
    const dopo = istantiDelGiorno(quando2, giorno, statoDi).filter((t2) => t2 > adesso).sort((a, b) => a - b);
    if (dopo.length) return dopo[0];
  }
  return null;
}
var fasceDelGiorno = (crono, istante) => giornoDellaSettimana(istante) >= 5 ? crono.festivi : crono.feriali;
function cronoInFascia(crono, adesso) {
  const m = minutiDelGiorno(adesso);
  return fasceDelGiorno(crono, adesso).some(([da, a]) => m >= da && m < a);
}
var giornataDiOggi = (crono, istante) => giornoDellaSettimana(istante) >= 5 ? crono.programma.festivi : crono.programma.feriali;
function gradiAlle(crono, istante) {
  if (crono.programma) {
    const m = minutiDelGiorno(istante);
    const fascia = giornataDiOggi(crono, istante).find((f) => m >= f.da && m < f.a);
    return fascia ? fascia.gradi : crono.fuori;
  }
  return cronoInFascia(crono, istante) ? crono.inCasa : crono.fuori;
}
function cronoVoluto(crono, { adesso, stati = {} }) {
  const aperta2 = crono.finestraSpegne && crono.finestre.some((id) => acceso(stati[id] || null));
  if (aperta2) return "spento";
  return gradiAlle(crono, adesso);
}
function cronoProssimo(crono, adesso) {
  const c = cronoPulito(crono);
  if (c.programma) {
    for (let i = 0; i <= 7; i += 1) {
      const giorno = alleOre(adesso, i, 12 * 60);
      const stacchi = [...new Set(giornataDiOggi(c, giorno).flatMap((f) => [f.da, f.a]))].map((m) => m >= 1440 ? alleOre(giorno, 1, 0) : alleOre(giorno, 0, m)).filter((alle) => alle > adesso).sort((x, y) => x - y);
      for (const alle of stacchi) {
        const voluto = gradiAlle(c, alle);
        if (voluto !== gradiAlle(c, alle - MINUTO)) return { alle, voluto };
      }
    }
    return null;
  }
  for (let i = 0; i <= 7; i += 1) {
    const giorno = alleOre(adesso, i, 12 * 60);
    const stacchi = fasceDelGiorno(c, giorno).flatMap(([da, a]) => [
      { alle: alleOre(giorno, 0, da), voluto: c.inCasa },
      { alle: a >= 1440 ? alleOre(giorno, 1, 0) : alleOre(giorno, 0, a), voluto: c.fuori }
    ]).filter((s) => s.alle > adesso).sort((x, y) => x.alle - y.alle);
    if (stacchi.length) return stacchi[0];
  }
  return null;
}
function prossimiEventi(automazioni, adesso, statoDi = null, quanti = 3) {
  const fuori = [];
  for (const a of automazioni || []) {
    if (!eAttivaAdesso(a, adesso)) continue;
    if (a.tipo === "crono") {
      if (!a.crono.termostati.length) continue;
      const p = cronoProssimo(a.crono, adesso);
      if (p) fuori.push({ id: a.id, alle: p.alle, crono: p.voluto });
      continue;
    }
    if (a.tipo === "routine" || a.tipo === "fasce") {
      const p = prossimoDelPianificatore(a, adesso);
      if (p !== null) fuori.push({ id: a.id, alle: p });
      continue;
    }
    if (a.quando?.tipo !== "orario" && a.quando?.tipo !== "ogni") continue;
    const alle = prossimoIstante(a.quando, adesso, statoDi);
    if (alle !== null) fuori.push({ id: a.id, alle });
  }
  return fuori.sort((x, y) => x.alle - y.alle).slice(0, quanti);
}
function prossimoDelPianificatore(a, adesso) {
  const minuti = [];
  let periodo = null;
  let giornoBuono = () => true;
  if (a?.tipo === "routine") {
    periodo = a.routine.periodo;
    giornoBuono = (g) => a.routine.giorni[g];
    for (const p of a.routine.passi) {
      const [h, m] = p.ora.split(":").map(Number);
      minuti.push({ m: h * 60 + m });
    }
  } else if (a?.tipo === "fasce") {
    if (!a.fasce.entita.length) return null;
    periodo = a.fasce.periodo;
  } else return null;
  const base = new Date(adesso);
  base.setHours(0, 0, 0, 0);
  for (let giorno = 0; giorno < 370; giorno += 1) {
    const inizio = new Date(base);
    inizio.setDate(base.getDate() + giorno);
    if (!nelPeriodo(periodo, inizio.getTime())) continue;
    const g = (inizio.getDay() + 6) % 7;
    if (!giornoBuono(g)) continue;
    const oggi = a.tipo === "fasce" ? a.fasce.giorni[g].flatMap(([da, fine]) => [da, fine]).filter((m) => m < 1440) : minuti.map((x) => x.m);
    for (const m of [...oggi].sort((x, y) => x - y)) {
      const alle = inizio.getTime() + m * MINUTO;
      if (alle > adesso) return alle;
    }
  }
  return null;
}

// src/core/entita-mie.js
var pulito6 = (valore) => String(valore ?? "").trim();
var CHIAVE_ENTITA_MIE = "cd_entita_mie";
var MASSIMO_PER_SEZIONE = 12;
var COMANDABILI2 = /* @__PURE__ */ new Set([
  "switch",
  "light",
  "fan",
  "input_boolean",
  "scene",
  "script",
  "automation"
]);
var TIPO_INTERRUTTORE = "interruttore";
var SERVIZIO_SCRITTO = /^([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/;
var ENTITA_SCRITTA = /^[a-z_]+\.[a-z0-9_]+$/;
var BERSAGLI_LARGHI = ["target", "area_id", "device_id", "floor_id", "label_id"];
var DELICATI = /* @__PURE__ */ new Set(["lock", "alarm_control_panel"]);
var APRE_LA_SERRATURA = /* @__PURE__ */ new Set(["lock.unlock", "lock.open"]);
var ENTITA_PER_TASTO = 10;
function datiScritti(valore) {
  if (valore && typeof valore === "object" && !Array.isArray(valore)) return { ...valore };
  const testo = pulito6(valore);
  if (!testo) return {};
  try {
    const letto = JSON.parse(testo);
    return letto && typeof letto === "object" && !Array.isArray(letto) ? letto : null;
  } catch (_errore) {
    return null;
  }
}
function elencoEntita(valore) {
  const grezzo = Array.isArray(valore) ? valore : pulito6(valore).split(/[\s,;]+/);
  return [...new Set(grezzo.map((uno) => pulito6(uno).toLowerCase()).filter(Boolean))];
}
function parteDellInterruttore(dato, verso) {
  return {
    servizio: pulito6(dato[`${verso}_servizio`] ?? dato[verso]?.servizio).toLowerCase(),
    entity: pulito6(
      Array.isArray(dato[`${verso}_entity`]) ? dato[`${verso}_entity`].join(", ") : dato[`${verso}_entity`] ?? dato[verso]?.entity
    ),
    dati: dato[`${verso}_dati`] ?? dato[verso]?.dati ?? ""
  };
}
function normalizzaVoce2(stored, indice = 0) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const entity = pulito6(dato.entity);
  const voce = {
    id: pulito6(dato.id) || `mia-${indice + 1}`,
    entity,
    nome: pulito6(dato.nome || dato.name),
    icona: pulito6(dato.icona || dato.icon),
    sezione: pulito6(dato.sezione || dato.tab),
    room_id: pulito6(dato.room_id || dato.room)
  };
  if (pulito6(dato.tipo) !== TIPO_INTERRUTTORE) return voce;
  return {
    ...voce,
    tipo: TIPO_INTERRUTTORE,
    /* Un interruttore non va in una stanza: la stanza disegna l'entità con
     * la sua levetta, che chiamerebbe i servizi di quell'entità e non i
     * suoi. */
    room_id: "",
    acceso_se: pulito6(dato.acceso_se) || "on",
    accendi: parteDellInterruttore(dato, "accendi"),
    spegni: parteDellInterruttore(dato, "spegni")
  };
}
var eInterruttore = (voce) => voce?.tipo === TIPO_INTERRUTTORE;
var saCosaFare = (parte) => Boolean(parte?.servizio || parte?.entity);
function entitaMie(stored) {
  const righe = Array.isArray(stored) ? stored : [];
  return righe.map((riga2, indice) => normalizzaVoce2(riga2, indice)).filter((riga2) => eInterruttore(riga2) ? saCosaFare(riga2.accendi) : riga2.entity);
}
function servizioDellInterruttore(parte, verso = "accendi") {
  const entita = elencoEntita(parte?.entity);
  let scritto = pulito6(parte?.servizio).toLowerCase();
  if (!scritto && !entita.length) return { ok: false, perche: "vuoto" };
  if (entita.length > ENTITA_PER_TASTO || entita.some((id) => !ENTITA_SCRITTA.test(id)))
    return { ok: false, perche: "entita" };
  if (!scritto) {
    if (entita.length !== 1) return { ok: false, perche: "servizio" };
    const dominio2 = entita[0].split(".")[0];
    if (verso === "spegni") scritto = `${dominio2}.turn_off`;
    else if (dominio2 === "automation") scritto = "automation.trigger";
    else if (dominio2 === "button" || dominio2 === "input_button") scritto = `${dominio2}.press`;
    else scritto = `${dominio2}.turn_on`;
  }
  const m = SERVIZIO_SCRITTO.exec(scritto);
  if (!m) return { ok: false, perche: "servizio" };
  const [, domain, service] = m;
  const dati = datiScritti(parte?.dati);
  if (dati === null) return { ok: false, perche: "dati" };
  if (BERSAGLI_LARGHI.some((chiave) => chiave in dati)) return { ok: false, perche: "bersaglio" };
  const nominate = elencoEntita(dati.entity_id);
  if (nominate.some((id) => !ENTITA_SCRITTA.test(id))) return { ok: false, perche: "entita" };
  const tutte = [.../* @__PURE__ */ new Set([...entita, ...nominate])];
  if (tutte.length > ENTITA_PER_TASTO) return { ok: false, perche: "entita" };
  if (tutte.some((id) => DELICATI.has(id.split(".")[0]) && id.split(".")[0] !== domain))
    return { ok: false, perche: "chiuso" };
  const nome = `${domain}.${service}`;
  const pin2 = APRE_LA_SERRATURA.has(nome);
  if (pin2) {
    if (tutte.length !== 1) return { ok: false, perche: "serratura" };
  } else if (!servizioPermesso(nome)) return { ok: false, perche: "chiuso" };
  const data = { ...dati };
  delete data.entity_id;
  if (tutte.length) data.entity_id = tutte.length === 1 ? tutte[0] : tutte;
  return {
    ok: true,
    domain,
    service,
    data,
    entita: tutte,
    conferma: DELICATI.has(domain),
    pin: pin2
  };
}
function statiAccesi(scritto) {
  const elenco = pulito6(scritto).split(",").map((uno) => pulito6(uno).toLowerCase()).filter(Boolean);
  return elenco.length ? elenco : ["on"];
}
function letturaDellInterruttore(voce, states2 = {}, resolve2 = (valore) => valore) {
  const entity = pulito6(voce?.entity);
  let risolta = entity;
  try {
    risolta = entity ? pulito6(resolve2(entity)) || entity : "";
  } catch (_error) {
    risolta = entity;
  }
  const stato = entity ? states2?.[risolta] || states2?.[entity] || null : null;
  const grezzo = pulito6(stato?.state);
  const impulso = !entity;
  const muto2 = !impulso && (!stato || grezzo === "" || grezzo === "unavailable" || grezzo === "unknown");
  const acceso2 = !impulso && !muto2 && statiAccesi(voce?.acceso_se).includes(grezzo.toLowerCase());
  const spegnimento = saCosaFare(voce?.spegni);
  return {
    id: pulito6(voce?.id) || entity,
    tipo: TIPO_INTERRUTTORE,
    entity,
    /* Senza nome scritto, quello di Home Assistant: dell'entità che dice lo
     * stato, o di quella che l'accensione comanda. Senza nemmeno quello resta
     * vuoto, e la parola la mette chi disegna — un nome tecnico in pagina no. */
    nome: pulito6(voce?.nome) || pulito6(stato?.attributes?.friendly_name) || pulito6(states2?.[elencoEntita(voce?.accendi?.entity)[0]]?.attributes?.friendly_name),
    icona: pulito6(voce?.icona),
    room_id: "",
    muto: muto2,
    impulso,
    stato: grezzo,
    numero: null,
    unita: "",
    acceso: acceso2,
    comandabile: true,
    tendina: false,
    /* Il tocco: spegne solo se è acceso e lo spegnimento è scritto. Un
     * interruttore senza spegnimento è uno che si accende e basta — uno
     * script che si spegne da sé, una scena — e ogni tocco lo riaccende. */
    verso: acceso2 && spegnimento ? "spegni" : "accendi"
  };
}
function toccoDellInterruttore(voce, states2 = {}, resolve2) {
  const lettura = letturaDellInterruttore(voce, states2, resolve2);
  return { lettura, ...servizioDellInterruttore(voce?.[lettura.verso], lettura.verso) };
}
function entitaDellaSezione(stored, sezione) {
  const quale = pulito6(sezione);
  if (!quale) return [];
  return entitaMie(stored).filter((riga2) => riga2.sezione === quale).slice(0, MASSIMO_PER_SEZIONE);
}
function sezioniConEntita(stored) {
  return [
    ...new Set(
      entitaMie(stored).map((riga2) => riga2.sezione).filter(Boolean)
    )
  ];
}
var numero4 = (valore) => {
  if (valore === null || valore === void 0 || pulito6(valore) === "") return null;
  const n = Number(valore);
  return Number.isFinite(n) ? n : null;
};
function letturaDellaVoce(voce, states2 = {}, resolve2 = (valore) => valore) {
  if (eInterruttore(voce)) return letturaDellInterruttore(voce, states2, resolve2);
  const entity = pulito6(voce?.entity);
  let risolta = entity;
  try {
    risolta = pulito6(resolve2(entity)) || entity;
  } catch (_error) {
    risolta = entity;
  }
  const stato = states2?.[risolta] || states2?.[entity] || null;
  const grezzo = pulito6(stato?.state);
  const muto2 = !stato || grezzo === "" || grezzo === "unavailable" || grezzo === "unknown";
  const dominio2 = entity.split(".")[0];
  return {
    id: voce?.id || entity,
    entity,
    nome: pulito6(voce?.nome) || pulito6(stato?.attributes?.friendly_name) || entity,
    icona: pulito6(voce?.icona),
    room_id: pulito6(voce?.room_id),
    muto: muto2,
    stato: grezzo,
    numero: muto2 ? null : numero4(grezzo),
    unita: pulito6(stato?.attributes?.unit_of_measurement),
    acceso: !muto2 && ["on", "open", "home", "playing", "heat", "cool", "unlocked"].includes(grezzo.toLowerCase()),
    comandabile: COMANDABILI2.has(dominio2),
    /* E quello che non si accende, ma si sceglie: un `select`, un
     * `input_select`. Non e' comandabile nel senso della levetta — non ha due
     * stati — ma non e' neanche roba da guardare e basta: ha delle voci. Il
     * dominio lo riconosce `core/comandi-accanto.js`, che e' il padrone dei
     * generi in tutta la plancia. */
    tendina: siPuoScegliere(entity)
  };
}
function lettureDellaSezione(stored, sezione, states2 = {}, resolve2) {
  return entitaDellaSezione(stored, sezione).map((voce) => letturaDellaVoce(voce, states2, resolve2));
}

// src/core/presenza-in-casa.js
var pulito7 = (valore) => String(valore ?? "").trim();
var CHIAVE_PRESENZA = "cd_presenza";
var CLASSI_DELLA_PRESENZA = Object.freeze(["motion", "occupancy", "presence", "moving"]);
var DISEGNI = Object.freeze({
  motion: "motion",
  moving: "motion",
  occupancy: "person",
  presence: "radar"
});
function disegnoDelRilevatore(classe2) {
  return DISEGNI[pulito7(classe2)] || "motion";
}
function eUnaPresenzaStabile(classe2) {
  const nome = pulito7(classe2);
  return nome === "occupancy" || nome === "presence";
}
function eUnRilevatore(entity, stato) {
  if (!pulito7(entity).startsWith("binary_sensor.")) return false;
  return CLASSI_DELLA_PRESENZA.includes(pulito7(stato?.attributes?.device_class));
}
function normalizzaPresenza(stored) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const elenco = (valori) => (Array.isArray(valori) ? valori : []).map(pulito7).filter((entity) => entity.includes(".")).filter((entity, indice, tutti) => tutti.indexOf(entity) === indice);
  const nomi = {};
  for (const [entity, nome] of Object.entries(
    dato.nomi && typeof dato.nomi === "object" ? dato.nomi : {}
  )) {
    const id = pulito7(entity);
    const scritto = pulito7(nome);
    if (id.includes(".") && scritto) nomi[id] = scritto;
  }
  return { escluse: elenco(dato.escluse), aggiunte: elenco(dato.aggiunte), nomi };
}
function rilevatoriDaImportare(states2 = {}, config, nomeDi2 = (entity) => entity) {
  const scelte = normalizzaPresenza(config);
  const righe = [];
  for (const [entity, stato] of Object.entries(states2 || {})) {
    if (scelte.escluse.includes(entity)) continue;
    const aggiunto = scelte.aggiunte.includes(entity);
    if (!aggiunto && !eUnRilevatore(entity, stato)) continue;
    righe.push({
      entity,
      name: scelte.nomi[entity] || pulito7(nomeDi2(entity)) || entity,
      icon: disegnoDelRilevatore(pulito7(stato?.attributes?.device_class) || "motion")
    });
  }
  return righe.sort((a, b) => a.name.localeCompare(b.name));
}
function eUnRilevatoreDiCasa(entity, stato, config) {
  const id = pulito7(entity);
  if (!id) return false;
  const dichiarate = righeDichiarate(config);
  if (dichiarate) return dichiarate.some((riga2) => riga2.entity === id);
  const scelte = normalizzaPresenza(config);
  if (scelte.escluse.includes(id)) return false;
  if (scelte.aggiunte.includes(id)) return id.includes(".");
  return eUnRilevatore(id, stato);
}
function presenzaConfigurata(states2 = {}, config) {
  const dichiarate = righeDichiarate(config);
  if (dichiarate) return dichiarate.some((riga2) => riga2.entity);
  return Object.entries(states2 || {}).some(
    ([entity, stato]) => eUnRilevatoreDiCasa(entity, stato, config)
  );
}
var MUTI = /* @__PURE__ */ new Set(["unavailable", "unknown", "none", ""]);
var ASSENTE = "assente";
function comeStaIlRilevatore(stato) {
  if (stato === null || stato === void 0) return ASSENTE;
  const grezzo = pulito7(stato?.state).toLowerCase();
  if (MUTI.has(grezzo)) return "";
  return grezzo === "on" ? "attivo" : "libero";
}
function istanteDelCambio(stato) {
  const quando2 = Date.parse(pulito7(stato?.last_changed) || pulito7(stato?.last_updated) || "");
  return Number.isFinite(quando2) ? quando2 : null;
}
function presenzaDiCasa(states2 = {}, config, nomeDi2 = (entity) => entity, stanzaDi = () => "") {
  const dichiarate = righeDichiarate(config);
  const scelte = normalizzaPresenza(config);
  const letta = (entity, nome, icona) => {
    const stato = states2?.[entity];
    const classe2 = pulito7(stato?.attributes?.device_class) || "motion";
    return {
      entity,
      name: pulito7(nome) || pulito7(nomeDi2(entity)) || entity,
      /* La stanza di Home Assistant, quando la sa: e' l'identita' del posto,
       * e serve al conto qui sotto. */
      stanza: pulito7(stanzaDi(entity)),
      classe: classe2,
      glifo: pulito7(icona) || disegnoDelRilevatore(classe2),
      stabile: eUnaPresenzaStabile(classe2),
      stato: comeStaIlRilevatore(stato),
      da: istanteDelCambio(stato)
    };
  };
  const righe = dichiarate ? (
    /* Una riga cominciata e non finita — c'e' il nome, manca l'entita' — sta
     * nella scheda e lo dice, ma sulla pagina non ci va: nel conto delle
     * stanze occupate sarebbe una sorveglianza inventata. */
    dichiarate.filter((riga2) => riga2.entity).map((riga2) => letta(riga2.entity, riga2.name, riga2.icon))
  ) : Object.entries(states2 || {}).filter(([entity, stato]) => eUnRilevatoreDiCasa(entity, stato, config)).map(([entity]) => letta(entity, scelte.nomi[entity], ""));
  const peso = (riga2) => riga2.stato === "attivo" ? 0 : riga2.stato === "" || riga2.stato === ASSENTE ? 1 : 2;
  return righe.sort((a, b) => peso(a) - peso(b) || a.name.localeCompare(b.name));
}
function contoDellaPresenza(righe = []) {
  const posti = /* @__PURE__ */ new Map();
  for (const riga2 of Array.isArray(righe) ? righe : []) {
    const nome = pulito7(riga2?.name);
    const stanza = pulito7(riga2?.stanza);
    const chiave = stanza ? `stanza:${stanza.toLocaleLowerCase()}` : nome ? `nome:${nome.toLocaleLowerCase()}` : `entita:${pulito7(riga2?.entity)}`;
    const posto = posti.get(chiave) || { nome: stanza || nome, attivo: false, libero: false };
    if (riga2?.stato === "attivo") posto.attivo = true;
    else if (riga2?.stato === "libero") posto.libero = true;
    if (!posto.nome && nome) posto.nome = nome;
    posti.set(chiave, posto);
  }
  const tutti = [...posti.values()];
  const attivi = tutti.filter((posto) => posto.attivo);
  return {
    attivi: attivi.length,
    liberi: tutti.filter((posto) => !posto.attivo && posto.libero).length,
    muti: tutti.filter((posto) => !posto.attivo && !posto.libero).length,
    totale: tutti.length,
    nomi: attivi.map((posto) => posto.nome)
  };
}
function ultimoMovimento(righe = []) {
  const istanti = righe.filter((riga2) => riga2?.stato !== "").map((riga2) => riga2?.da).filter((quando2) => Number.isFinite(quando2));
  return istanti.length ? Math.max(...istanti) : null;
}

// src/core/contenuto-delle-sezioni.js
var paresEntita = (valore) => typeof valore === "string" && valore.trim().includes(".");
function qualcosaDentro(valore) {
  if (Array.isArray(valore)) return valore.some(qualcosaDentro);
  if (valore && typeof valore === "object")
    return Object.entries(valore).some(
      ([chiave, figlio]) => chiave === "metadata" ? false : qualcosaDentro(figlio)
    );
  return paresEntita(valore);
}
var stanzaCheMisura = (stanza) => paresEntita(stanza?.temp) || paresEntita(stanza?.hum);
var rigaQualsiasi = (riga2) => Boolean(riga2 && (typeof riga2 !== "object" || Object.keys(riga2).length));
var MAGAZZINO_DELLE_SEZIONI = Object.freeze({
  energy: Object.freeze({
    chiavi: [
      "cd_loads",
      "cd_energy_model",
      "cd_flow_nodes",
      "cd_subloads_extra",
      "cd_subload_groups",
      "cd_gruppi_extra",
      "cd_report_devices"
    ]
  }),
  appliances: Object.freeze({ chiavi: ["cd_appliances", "cd_lavatrice_programmi"] }),
  ev: Object.freeze({
    chiavi: ["cd_ev_cars", "cd_ev_visual", "cd_ev_meta"],
    testi: ["cd_ev_image"]
  }),
  /* La stufa a pellet (#183) sta nella stessa sezione: chi ha solo lei non
   * deve vedersi spegnere la Gestione termica che l'ha configurata. */
  boiler: Object.freeze({
    chiavi: ["cd_caldaia", "cd_scaldabagni", "cd_impianti_termici", "cd_stufe"]
  }),
  /* Le porte non stanno piu' qui: dalla 1.4.5 si disegnano nella loro pagina,
   * che si accende e si spegne da sola. Contarle ancora come contenuto di
   * Sicurezza teneva in barra una scheda vuota a chi ha solo le porte. */
  security: Object.freeze({ chiavi: ["cd_cameras"] }),
  /* Il MiniPC si configura solo dalle caselle dell'editor: nessuna chiave sua,
   * e le entita' arrivano tutte da `cd_entity_overrides`. */
  server: Object.freeze({ chiavi: [] }),
  clima: Object.freeze({ chiavi: ["cd_clima_units", "cd_termico_caldo"] }),
  temp: Object.freeze({ chiavi: [], stanze: stanzaCheMisura }),
  tapparelle: Object.freeze({ chiavi: ["cd_tapparelle"] }),
  piscina: Object.freeze({ chiavi: ["cd_piscina"] }),
  irrigazione: Object.freeze({ chiavi: ["cd_irrigazione"] }),
  stanze: Object.freeze({ chiavi: ["cd_stanze_entita"], stanze: rigaQualsiasi }),
  luci: Object.freeze({ chiavi: ["cd_luci"] }),
  prese: Object.freeze({ chiavi: ["cd_prese"], righe: rigaQualsiasi }),
  robot: Object.freeze({ chiavi: ["cd_robot"], righe: rigaQualsiasi }),
  /* Gli animali (#358): una riga qualsiasi basta, perche' un animale puo'
   * vivere di solo nome e foto — la ciotola e la lettiera arrivano dopo, e la
   * sua scheda esiste gia' prima. */
  animali: Object.freeze({ chiavi: ["cd_animali"], righe: rigaQualsiasi })
});
var sezioniGovernate = () => Object.keys(MAGAZZINO_DELLE_SEZIONI);
function chiaveHaRoba(valore, regola) {
  if (valore === null || valore === void 0) return false;
  if (Array.isArray(valore)) return valore.some(regola?.righe || qualcosaDentro);
  if (typeof valore === "object") {
    if (regola?.righe) return Object.values(valore).some(regola.righe);
    return Object.keys(valore).some(paresEntita) || qualcosaDentro(valore);
  }
  return paresEntita(valore);
}
function contenutoDelleSezioni(leggi) {
  const piene = /* @__PURE__ */ new Set();
  const stanze2 = leggi("cd_stanze");
  const righeStanze = Array.isArray(stanze2) ? stanze2 : [];
  for (const [sezione, regola] of Object.entries(MAGAZZINO_DELLE_SEZIONI)) {
    if (regola.stanze && righeStanze.some(regola.stanze)) piene.add(sezione);
    for (const chiave of regola.chiavi) if (chiaveHaRoba(leggi(chiave), regola)) piene.add(sezione);
    for (const chiave of regola.testi || [])
      if (String(leggi(chiave) || "").trim()) piene.add(sezione);
  }
  const caselle = leggi("cd_entity_overrides");
  if (caselle && typeof caselle === "object")
    for (const [casella, valore] of Object.entries(caselle)) {
      if (!paresEntita(valore)) continue;
      const sezione = sectionForEditorSlot(String(casella));
      if (sezione && MAGAZZINO_DELLE_SEZIONI[sezione]) piene.add(sezione);
    }
  for (const sezione of sezioniConEntita(leggi(CHIAVE_ENTITA_MIE)))
    if (MAGAZZINO_DELLE_SEZIONI[sezione]) piene.add(sezione);
  const vuote = new Set(sezioniGovernate().filter((sezione) => !piene.has(sezione)));
  return { piene, vuote };
}
var SEZIONI_CHE_LEGGONO_LA_CASA = Object.freeze(["varchi", "presenza", "batterie"]);
function haCorrezioni(valore) {
  if (!valore || typeof valore !== "object" || Array.isArray(valore)) return false;
  const elenco = (campo) => Array.isArray(valore[campo]) && valore[campo].some(paresEntita);
  if (elenco("escluse") || elenco("aggiunte")) return true;
  const nomi = valore.nomi;
  return Boolean(nomi && typeof nomi === "object" && Object.keys(nomi).length);
}
function haCorrezioniSulleBatterie(leggi) {
  const nelGruppo = (mappa) => Boolean(mappa && typeof mappa === "object" && Array.isArray(mappa.batt)) && mappa.batt.some(paresEntita);
  if (nelGruppo(leggi("cd_gruppi_extra")) || nelGruppo(leggi("cd_gruppi_removed"))) return true;
  const soglia = leggi("cd_batterie");
  return Boolean(soglia && typeof soglia === "object" && Object.keys(soglia).length);
}
function sceltaSullaSezione(sezione, leggi) {
  if (sezione === "batterie") return haCorrezioniSulleBatterie(leggi);
  if (sezione === "varchi") return haCorrezioni(leggi(CHIAVE_VARCHI));
  if (sezione === "presenza") return haCorrezioni(leggi(CHIAVE_PRESENZA));
  return false;
}
var CHIAVI_DELLE_SEZIONI_CHE_SI_GOVERNANO = Object.freeze([
  "cd_allerte",
  "cd_assist",
  "cd_calendari",
  "cd_citofono",
  "cd_contatori",
  "cd_media_player",
  "cd_meteo",
  "cd_piante",
  "cd_acquario",
  "cd_accumulo",
  "cd_rifiuti",
  "cd_security_doors",
  "cd_sport",
  "cd_salute",
  "cd_sezioni_mie",
  "cd_stampanti",
  "cd_todo",
  "cd_ups"
]);
function qualcosaScritto(valore) {
  if (Array.isArray(valore)) return valore.length > 0;
  if (valore && typeof valore === "object")
    return Object.keys(valore).some((chiave) => chiave !== "metadata");
  return typeof valore === "string" && valore.trim() !== "";
}
function planciaGiaConfigurata(leggi) {
  if (contenutoDelleSezioni(leggi).piene.size) return true;
  const luci = leggi("cd_luci");
  if (luci && typeof luci === "object" && Object.keys(luci).length) return true;
  const caselle = leggi("cd_entity_overrides");
  if (caselle && typeof caselle === "object" && Object.values(caselle).some(paresEntita))
    return true;
  if (CHIAVI_DELLE_SEZIONI_CHE_SI_GOVERNANO.some((chiave) => qualcosaScritto(leggi(chiave))))
    return true;
  return SEZIONI_CHE_LEGGONO_LA_CASA.some((sezione) => sceltaSullaSezione(sezione, leggi));
}

// src/sections/beta26-real-device-stability-section.js
var KEY14 = "__DASHBOARDMODERN_BETA26_REAL_DEVICE_STABILITY__";
var state15 = root[KEY14] ||= {
  installed: false,
  listeners: false,
  storeUnsubscribe: null,
  temperatureSignature: "",
  activeTemperatureRoom: "all",
  temperatureGridObserver: null,
  temperatureGridObserved: null,
  temperatureFilterReentrant: false,
  visibilityTimer: 0,
  treSeminate: false,
  loadsRendering: false,
  editingChild: null,
  popupGroup: "",
  managedRuntimeGroups: /* @__PURE__ */ new Set()
};
state15.managedRuntimeGroups ||= /* @__PURE__ */ new Set();
var FLOW_NODE_DEFAULTS = Object.freeze({
  lav: Object.freeze({
    label: "Carico 1",
    name: "Lavanderia",
    icon: "🧺",
    group: "lavanderia",
    color: "#0ea5e9",
    nodeId: "n-lav",
    lineId: "line-home-lav"
  }),
  cuc: Object.freeze({
    label: "Carico 2",
    name: "Cucina",
    icon: "🍳",
    group: "cucina",
    color: "#f97316",
    nodeId: "n-cuc",
    lineId: "line-home-cuc"
  }),
  boiler: Object.freeze({
    label: "Boiler",
    name: "Boiler",
    icon: "🌞",
    group: "",
    color: "#ea580c",
    nodeId: "n-boiler",
    lineId: "line-home-boiler"
  }),
  wb: Object.freeze({
    label: "Wallbox",
    name: "Wallbox",
    icon: "🚗",
    group: "",
    color: "#2563eb",
    nodeId: "n-wb",
    lineId: "line-home-wb"
  }),
  clima: Object.freeze({
    label: "Clima",
    name: "Clima",
    icon: "❄️",
    group: "",
    color: "#06b6d4",
    nodeId: "n-clima",
    lineId: "line-home-clima"
  })
});
var BUILTIN_LOAD_GROUPS = Object.freeze([
  Object.freeze({ id: "cucina", name: "Cucina", icon: "🍳", color: "#f97316", builtin: true }),
  Object.freeze({
    id: "lavanderia",
    name: "Lavanderia",
    icon: "🧺",
    color: "#0ea5e9",
    builtin: true
  })
]);
function rooms2() {
  const values = section("rooms", []);
  return Array.isArray(values) ? values : [];
}
var humidityEntity2 = (entry = {}) => humidityEntry(entry);
function numericState3(entity) {
  const value = Number.parseFloat(allStates()[clean(entity)]?.state);
  return Number.isFinite(value) ? value : null;
}
function temperatureRecords2(roomValues = rooms2()) {
  return roomValues.flatMap(
    (room) => temperatureEntries(room).filter((entry) => clean(entry.temp) || clean(entry.hum)).map((entry) => ({ room, entry }))
  );
}
function temperatureRecordKey(roomId, temperatureId) {
  return `${clean(roomId)}::${clean(temperatureId) || "primary"}`;
}
function temperatureSignature(roomValues = rooms2()) {
  return temperatureRecords2(roomValues).map(
    ({ room, entry }) => [
      clean(room.id),
      clean(room.name),
      clean(room.icon),
      clean(entry.id),
      clean(entry.name),
      clean(entry.temp),
      clean(entry.hum),
      clean(room.temp_name),
      clean(room.hum_name)
    ].join("|")
  ).join(";");
}
function temperatureRoomTabsModel(roomValues = rooms2()) {
  const configured = primaLeStanzeDiCasa(
    roomValues.filter((room) => temperatureEntries(room).length > 0)
  );
  return [
    {
      id: "all",
      name: t("Tutte", "All"),
      icon: "🏠",
      count: configured.reduce((total, room) => total + temperatureEntries(room).length, 0)
    },
    ...configured.map((room) => ({
      id: clean(room.id),
      name: clean(room.name) || t("Stanza", "Room"),
      icon: clean(room.icon) || "🏠",
      count: temperatureEntries(room).length
    }))
  ];
}
function cardLabels(card, room) {
  const associationId = clean(card?.dataset?.temperatureId);
  const entry = temperatureEntries(room).find((item) => clean(item.id) === associationId) || (associationId && associationId !== "primary" ? { id: associationId } : {});
  return temperatureCardLabels(room, entry);
}
function installCanonicalApplianceArtworkBridge() {
  const current = root.cdApplianceIcon;
  if (typeof current !== "function") return false;
  if (current.__dmBeta26CanonicalArtwork === true) return true;
  function canonicalApplianceIcon(type, size = 96) {
    const visualKey = canonicalApplianceVisualKey(type) || clean(type) || "generico";
    return applianceArtwork(visualKey, size) || current(type, size);
  }
  canonicalApplianceIcon.__dmBeta26CanonicalArtwork = true;
  canonicalApplianceIcon.__dmPrevious = current;
  root.cdApplianceIcon = canonicalApplianceIcon;
  return true;
}
function syncBeta26TemperatureLabels() {
  const grid = doc?.getElementById?.("temp-grid");
  if (!grid) return false;
  const byId = new Map(rooms2().map((room) => [clean(room?.id), room]));
  let synced = false;
  grid.querySelectorAll(".temp-card[data-room-id]").forEach((card) => {
    const room = byId.get(clean(card.dataset.roomId));
    if (!room) return;
    const labels = cardLabels(card, room);
    const temperature = card.querySelector(".cp-temp-current-lbl");
    const humidity = card.querySelector(".cp-temp-target .lbl");
    const humidityText = `💧 ${labels.humidity}`;
    if (temperature && temperature.textContent !== labels.temperature)
      temperature.textContent = labels.temperature;
    if (temperature && temperature.title !== labels.temperature)
      temperature.title = labels.temperature;
    if (humidity && humidity.textContent !== humidityText) humidity.textContent = humidityText;
    if (humidity && humidity.title !== labels.humidity) humidity.title = labels.humidity;
    card.dataset.dmBeta26TemperatureLabels = "stable";
    synced = true;
  });
  return synced;
}
function updateStableTemperatureValues() {
  const grid = doc?.getElementById?.("temp-grid");
  if (!grid) return false;
  const records = new Map(
    temperatureRecords2().map((record) => [
      temperatureRecordKey(record.room.id, record.entry.id),
      record
    ])
  );
  grid.querySelectorAll(".temp-card[data-room-id]").forEach((card) => {
    const record = records.get(
      temperatureRecordKey(card.dataset.roomId, card.dataset.temperatureId)
    );
    if (!record) return;
    const value = numericState3(record.entry.temp);
    const humidity = numericState3(humidityEntity2(record.entry));
    const temperatureValue = card.querySelector(".temp-value");
    const humidityValue = card.querySelector(".temp-hum-val");
    const comfort = card.querySelector(".temp-comfort-badge");
    if (temperatureValue)
      temperatureValue.textContent = value == null ? "—" : value.toFixed(1);
    if (humidityValue)
      humidityValue.textContent = humidity == null ? "—%" : `${humidity.toFixed(0)}%`;
    applyTemperatureReading(card, value, humidity);
    scriviIlCartellino(comfort, record.room, value);
  });
  syncBeta26TemperatureLabels();
  return true;
}
function applyTemperatureRoomFilter() {
  const grid = doc?.getElementById?.("temp-grid");
  if (!grid) return false;
  const tabs = temperatureRoomTabsModel();
  if (!tabs.some((tab) => tab.id === state15.activeTemperatureRoom))
    state15.activeTemperatureRoom = "all";
  grid.querySelectorAll(".temp-card[data-room-id]").forEach((card) => {
    const visible = state15.activeTemperatureRoom === "all" || clean(card.dataset.roomId) === state15.activeTemperatureRoom;
    card.hidden = !visible;
    if (visible) card.style?.removeProperty?.("display");
    else card.style?.setProperty?.("display", "none", "important");
    card.dataset.dmBeta27Filtered = visible ? "visible" : "hidden";
  });
  grid.querySelectorAll("[data-dm-temp-fuori-sep]").forEach((separatore) => {
    separatore.hidden = state15.activeTemperatureRoom !== "all";
    if (separatore.hidden) separatore.style?.setProperty?.("display", "none", "important");
    else separatore.style?.removeProperty?.("display");
  });
  doc?.querySelectorAll?.("#dm-beta16-temperature-tabs [data-room-filter]").forEach(
    (button) => {
      const active = button.dataset.roomFilter === state15.activeTemperatureRoom;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    }
  );
  return true;
}
function observeTemperatureGrid() {
  const grid = doc?.getElementById?.("temp-grid");
  if (!grid || typeof root.MutationObserver !== "function") return false;
  if (state15.temperatureGridObserved === grid) return true;
  state15.temperatureGridObserver?.disconnect?.();
  const observer = new root.MutationObserver(() => {
    if (state15.temperatureFilterReentrant) return;
    state15.temperatureFilterReentrant = true;
    try {
      applyTemperatureRoomFilter();
    } finally {
      state15.temperatureFilterReentrant = false;
    }
  });
  observer.observe(grid, { childList: true });
  state15.temperatureGridObserver = observer;
  state15.temperatureGridObserved = grid;
  return true;
}
function ensureTemperatureRoomTabs() {
  const grid = doc?.getElementById?.("temp-grid");
  if (!grid?.parentElement) return false;
  const tabs = temperatureRoomTabsModel();
  let host = doc.getElementById("dm-beta16-temperature-tabs");
  if (!host) {
    host = doc.createElement("nav");
    host.id = "dm-beta16-temperature-tabs";
    host.className = "dm-temperature-room-tabs dm-beta27-temperature-tabs";
    host.setAttribute("aria-label", t("Stanze temperatura", "Temperature rooms"));
    grid.before(host);
  }
  const signature = tabs.map((tab) => `${tab.id}|${tab.name}|${tab.icon}|${tab.count}`).join(";");
  if (host.dataset.signature !== signature) {
    host.dataset.signature = signature;
    host.replaceChildren(
      ...tabs.map((tab) => {
        const button = doc.createElement("button");
        button.type = "button";
        button.className = "sub-tab-btn dm-beta27-temperature-tab";
        button.dataset.roomFilter = tab.id;
        button.dataset.beta27TemperatureRoom = tab.id;
        button.innerHTML = `<span class="dm-beta27-temperature-tab-icon"></span><span>${esc(tab.name)}</span>${tab.count > 1 ? `<small>${tab.count}</small>` : ""}`;
        writeIconGlyph(button.querySelector(".dm-beta27-temperature-tab-icon"), tab.icon, {
          size: 22,
          fallback: "🏠",
          kind: "room"
        });
        button.addEventListener("click", () => {
          state15.activeTemperatureRoom = tab.id;
          applyTemperatureRoomFilter();
        });
        return button;
      })
    );
  }
  host.hidden = tabs.length <= 1;
  observeTemperatureGrid();
  applyTemperatureRoomFilter();
  return true;
}
function renderStableBeta27Temperature() {
  const grid = doc?.getElementById?.("temp-grid");
  if (!grid) return false;
  const records = temperatureRecords2();
  const signature = temperatureSignature();
  const cards = grid.querySelectorAll(".temp-card[data-room-id]");
  const needsStructure = signature !== state15.temperatureSignature || cards.length !== records.length;
  if (needsStructure) {
    state15.temperatureSignature = signature;
    renderBeta25TemperatureCards();
  }
  if (records.length) {
    grid.dataset.beta25TemperatureRenderer = "multi";
    grid.dataset.dmTemperatureRenderer = "canonical";
  }
  ensureTemperatureRoomTabs();
  updateStableTemperatureValues();
  return records.length > 0;
}
function installStableTemperatureOwners() {
  let installed = false;
  for (const name of ["buildTempCards", "renderTemperature"]) {
    let stableTemperatureOwner = function() {
      return renderStableBeta27Temperature();
    };
    const current = root[name];
    if (current?.__dmBeta27StableTemperatureOwner) continue;
    stableTemperatureOwner.__dmBeta27StableTemperatureOwner = true;
    stableTemperatureOwner.__dmPrevious = current;
    root[name] = stableTemperatureOwner;
    installed = true;
  }
  return installed;
}
var MANUAL_VISIBILITY_KEY = "cd_sections_manual";
function manualVisibilityChoices() {
  const value = readJson(MANUAL_VISIBILITY_KEY, {});
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function rememberManualVisibility(key) {
  const name = clean(key);
  if (!name) return false;
  const current = manualVisibilityChoices();
  if (current[name] === true) return false;
  writeJsonIfChanged(MANUAL_VISIBILITY_KEY, { ...current, [name]: true });
  return true;
}
function magazzino(chiave) {
  const grezzo = root.localStorage?.getItem?.(chiave);
  if (grezzo === null || grezzo === void 0 || grezzo === "") return null;
  try {
    return JSON.parse(grezzo);
  } catch (_error) {
    return grezzo;
  }
}
function legacyVisibilityTargets() {
  const { piene } = contenutoDelleSezioni(magazzino);
  const targets = new Set(piene);
  const luci = magazzino("cd_luci");
  if (luci && typeof luci === "object" && Object.keys(luci).length) targets.add("home");
  const caselle = magazzino("cd_entity_overrides");
  for (const [slot, value] of Object.entries(caselle || {})) {
    if (!clean(value).includes(".")) continue;
    if (!sectionForEditorSlot(String(slot))) targets.add("home");
  }
  for (const sezione of SEZIONI_CHE_LEGGONO_LA_CASA)
    if (sceltaSullaSezione(sezione, magazzino)) targets.add(sezione);
  return [...targets];
}
function cosaDichiaraLaCasa() {
  const states2 = allStates();
  if (!states2 || typeof states2 !== "object" || !Object.keys(states2).length) return null;
  return {
    varchi: varchiConfigurati(states2, magazzino(CHIAVE_VARCHI)),
    presenza: presenzaConfigurata(states2, magazzino(CHIAVE_PRESENZA)),
    batterie: batterieDiCasa({
      configurate: magazzino("cd_gruppi_extra")?.batt,
      stati: states2,
      tolte: magazzino("cd_gruppi_removed")?.batt
    }).length > 0
  };
}
function sezioniDaSpegnere() {
  const { vuote } = contenutoDelleSezioni(magazzino);
  const manual = manualVisibilityChoices();
  return [...vuote].filter((chiave) => manual[chiave] !== true);
}
function chiaveDellaSchedaAperta() {
  const extra = { prese: "prese" };
  const tab = activeTab();
  return TAB_SECTION_KEYS[tab] || extra[tab] || "";
}
function ensureConfiguredSectionsVisible({
  sync: sync2 = true,
  render = true,
  espressa = "",
  /* Se questo giro puo' anche SPEGNERE. Accenderle e' sempre lecito — al
   * massimo si accende una sezione che ha contenuto — mentre spegnerle chiede
   * di sapere che il magazzino c'e' davvero, e quello lo sa solo chi chiama. */
  spegni = false
} = {}) {
  let changed = false;
  const store2 = dashboardStore();
  if (store2?.getState && store2?.ensureSectionVisibleForData) {
    const sections = Object.keys(store2.getState()?.sections || {});
    for (const name of sections)
      if (store2.ensureSectionVisibleForData(name)) changed = true;
    if (changed) store2.persist?.();
  }
  const visibility = readJson("cd_sections", {});
  const next = visibility && typeof visibility === "object" && !Array.isArray(visibility) ? { ...visibility } : {};
  const manual = manualVisibilityChoices();
  for (const key of legacyVisibilityTargets()) {
    if (manual[key] === true && key !== espressa) continue;
    if (next[key] === true) continue;
    next[key] = true;
    changed = true;
  }
  for (const key of spegni ? sezioniDaSpegnere() : []) {
    if (key === espressa) continue;
    if (next[key] === false) continue;
    next[key] = false;
    changed = true;
  }
  if (changed) {
    writeJsonIfChanged("cd_sections", next, { sync: sync2 });
    root.cdApplyNavVis?.();
    if (render) root.render?.();
  }
  return changed;
}
function accendiLeSezioniCheLeggonoLaCasa({ sync: sync2 = true } = {}) {
  const casa = cosaDichiaraLaCasa();
  if (!casa) return false;
  const visibility = readJson("cd_sections", {});
  const next = visibility && typeof visibility === "object" && !Array.isArray(visibility) ? { ...visibility } : {};
  const manual = manualVisibilityChoices();
  let changed = false;
  for (const chiave of SEZIONI_CHE_LEGGONO_LA_CASA) {
    if (!casa[chiave] || manual[chiave] === true || next[chiave] === true) continue;
    next[chiave] = true;
    changed = true;
  }
  if (changed) {
    writeJsonIfChanged("cd_sections", next, { sync: sync2 });
    root.cdApplyNavVis?.();
  }
  return changed;
}
function seedModernSectionVisibility() {
  const visibility = readJson("cd_sections", {});
  const next = visibility && typeof visibility === "object" && !Array.isArray(visibility) ? { ...visibility } : {};
  const targets = legacyVisibilityTargets();
  let changed = false;
  for (const key of sezioniGovernate()) {
    if (key in next) continue;
    next[key] = targets.includes(key);
    changed = true;
  }
  const casa = cosaDichiaraLaCasa();
  const inUso = casa ? planciaGiaConfigurata(magazzino) : false;
  for (const key of casa ? SEZIONI_CHE_LEGGONO_LA_CASA : []) {
    if (key in next) continue;
    next[key] = targets.includes(key) || inUso && casa[key];
    changed = true;
  }
  if (changed) {
    writeJsonIfChanged("cd_sections", next);
    root.cdApplyNavVis?.();
  }
  return changed;
}
function scheduleVisibilityRepair(delay = 80, espressa = "") {
  if (state15.visibilityTimer && !espressa) espressa = clean(state15.visibilityEspressa);
  state15.visibilityEspressa = espressa;
  root.clearTimeout?.(state15.visibilityTimer);
  state15.visibilityTimer = root.setTimeout?.(() => {
    state15.visibilityTimer = 0;
    state15.visibilityEspressa = "";
    ensureConfiguredSectionsVisible({ espressa, spegni: true });
  }, delay);
}
function customGroups() {
  const values = readJson("cd_subload_groups", []);
  return Array.isArray(values) ? values.filter((group) => clean(group?.id)) : [];
}
function loadGroupsModel() {
  const custom = customGroups();
  const byId = new Map(custom.map((group) => [clean(group.id), group]));
  const builtins = BUILTIN_LOAD_GROUPS.map((group) => ({
    ...group,
    ...byId.get(group.id) || {},
    id: group.id,
    builtin: true
  }));
  const extras = custom.filter((group) => !BUILTIN_LOAD_GROUPS.some((builtin) => builtin.id === clean(group.id))).map((group) => ({
    id: clean(group.id),
    name: clean(group.name) || clean(group.id),
    icon: clean(group.icon) || "🔌",
    color: clean(group.color) || "#64748b",
    builtin: false
  }));
  return [...builtins, ...extras];
}
function normalizeFlowNodesForEditor(value = readJson("cd_flow_nodes", {})) {
  const current = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return Object.fromEntries(
    Object.entries(FLOW_NODE_DEFAULTS).map(([key, defaults]) => {
      const saved = current[key] || {};
      return [
        key,
        {
          ...defaults,
          ...saved,
          key,
          enabled: saved.enabled !== false,
          name: clean(saved.name) || defaults.name,
          icon: clean(saved.icon) || defaults.icon,
          group: Object.prototype.hasOwnProperty.call(saved, "group") ? clean(saved.group) : defaults.group,
          pwr: clean(saved.pwr),
          color: clean(saved.color) || defaults.color
        }
      ];
    })
  );
}
function loadExtras() {
  const value = readJson("cd_subloads_extra", {});
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function groupChildren(groupId) {
  const values = loadExtras()[clean(groupId)];
  return Array.isArray(values) ? values : [];
}
function childIdentity(groupId, child = {}) {
  const explicit = clean(child.id);
  if (explicit) return explicit;
  const source = [
    clean(groupId),
    clean(child.pwrLive || child.pwr),
    clean(child.name),
    clean(child.daily),
    clean(child.total)
  ].join("|");
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `subload-${clean(groupId) || "group"}-${(hash >>> 0).toString(36)}`;
}
function childIndexByIdentity(groupId, identity, children = groupChildren(groupId)) {
  const wanted = clean(identity);
  return children.findIndex((child) => childIdentity(groupId, child) === wanted);
}
function canonicalChildPatch(groupId, child) {
  const id = childIdentity(groupId, child);
  const icon2 = clean(child.icon) || "🔌";
  return {
    id,
    name: clean(child.name),
    icon: icon2.startsWith("mdi:") ? icon2 : "",
    emoji_icon: icon2.startsWith("mdi:") ? "" : icon2,
    power_entity: clean(child.pwrLive || child.pwr),
    daily_energy_entity: clean(child.daily),
    monthly_energy_entity: clean(child.monthly),
    total_energy_entity: clean(child.total),
    state_entity: clean(child.bin),
    history_entity: clean(child.pwrLive || child.pwr),
    category: "secondary",
    device_type: "secondary",
    show_in_dashboard: false,
    show_in_report: true,
    metadata: {
      beta27_subload_id: id,
      beta27_subload_group: clean(groupId)
    }
  };
}
async function upsertCanonicalChild(groupId, child) {
  const store2 = dashboardStore();
  if (!store2?.getState || !store2?.addItem || !store2?.updateItem) return false;
  const patch = canonicalChildPatch(groupId, child);
  const loads = store2.getState()?.sections?.loads || [];
  const existing = loads.find(
    (item) => clean(item?.metadata?.beta27_subload_id) === patch.metadata.beta27_subload_id || clean(item?.id) === patch.id
  );
  if (existing) await store2.updateItem("loads", existing.id, { ...patch, id: existing.id });
  else await store2.addItem("loads", patch);
  return true;
}
async function removeCanonicalChild(groupId, child) {
  const store2 = dashboardStore();
  if (!store2?.getState || !store2?.removeItem) return false;
  const identity = childIdentity(groupId, child);
  const existing = (store2.getState()?.sections?.loads || []).find(
    (item) => clean(item?.metadata?.beta27_subload_id) === identity || clean(item?.id) === identity
  );
  if (!existing) return false;
  await store2.removeItem("loads", existing.id);
  return true;
}
async function removeCanonicalGroup(groupId) {
  const store2 = dashboardStore();
  if (!store2?.getState || !store2?.removeItem) return false;
  const matches = (store2.getState()?.sections?.loads || []).filter(
    (item) => clean(item?.metadata?.beta27_subload_group) === clean(groupId)
  );
  for (const item of matches) await store2.removeItem("loads", item.id);
  return matches.length > 0;
}
function legacySubloadsConfig() {
  try {
    const value = root.eval?.(
      "typeof SUBLOADS_CONFIG !== 'undefined' ? SUBLOADS_CONFIG : null"
    );
    return value && typeof value === "object" ? value : null;
  } catch (_error) {
    return null;
  }
}
function synchronizeLegacySubloadRuntime() {
  const runtime = legacySubloadsConfig();
  if (!runtime) return false;
  const extras = loadExtras();
  const groups = loadGroupsModel();
  const activeIds = new Set(groups.map((group) => group.id));
  for (const groupId of state15.managedRuntimeGroups) {
    if (!activeIds.has(groupId)) {
      delete runtime[groupId];
      state15.managedRuntimeGroups.delete(groupId);
    }
  }
  for (const group of groups) {
    runtime[group.id] ||= {
      title: group.name,
      icon: group.icon || "🔌",
      items: [],
      custom: !group.builtin
    };
    runtime[group.id].title = group.name;
    runtime[group.id].icon = group.icon || "🔌";
    runtime[group.id].items = Array.isArray(extras[group.id]) ? [...extras[group.id]] : [];
    if (!group.builtin) state15.managedRuntimeGroups.add(group.id);
  }
  return true;
}
function groupOptions(selected = "") {
  return [
    `<option value="">— ${t("Nessun gruppo", "No group")} —</option>`,
    ...loadGroupsModel().map(
      (group) => `<option value="${esc(group.id)}"${clean(selected) === group.id ? " selected" : ""}>${esc(group.icon)} ${esc(group.name)}</option>`
    )
  ].join("");
}
function entityEditorField(id, label, value = "", placeholder = "sensor.entity") {
  return `<label class="ed-slot"><span class="ed-slot-lbl">${esc(label)}</span><span class="ed-form-row"><input id="${esc(id)}" class="ed-input ed-slot-in mono" value="${esc(value)}" placeholder="${esc(placeholder)}"><button type="button" class="dm-entity-picker" data-beta27-entity-target="${esc(id)}" aria-label="${t("Seleziona", "Select")} ${esc(label)}">🔍</button></span></label>`;
}
function flowNodeMarkup(node) {
  return `<details class="ed-acc dm-beta27-flow-node" data-beta27-flow-node="${esc(node.key)}" open><summary class="ed-acc-head"><span>${esc(node.icon)} ${esc(node.label)} · ${esc(node.name)}</span><small>${node.group ? `${t("gruppo", "group")}: ${esc(node.group)}` : clean(node.pwr) ? "sensore" : t("automatico", "automatic")}</small></summary><div class="ed-acc-body"><label class="dm-beta27-switch"><input type="checkbox" data-flow-enabled${node.enabled ? " checked" : ""}><span>${t("Mostra il cerchio quando configurato", "Show node when configured")}</span></label><div class="ed-form-row"><input class="ed-input" data-flow-name placeholder="${t("Nome visualizzato", "Displayed name")}" value="${esc(node.name)}"><input class="ed-input ed-icon-input" data-flow-icon placeholder="🍳 / mdi:power-plug" value="${esc(node.icon)}"><input class="dm-beta27-color" data-flow-color type="color" value="${esc(node.color)}" title="${t("Colore", "Color")}"></div><label class="ed-slot"><span class="ed-slot-lbl">${t("Gruppo carichi collegato", "Linked load group")}</span><select class="ed-input" data-flow-group>${groupOptions(node.group)}</select></label>${entityEditorField(`dm-beta27-flow-power-${node.key}`, t("Entità potenza diretta (facoltativa)", "Direct power entity (optional)"), node.pwr, "sensor.cucina_power")}</div></details>`;
}
function childSummary(child = {}) {
  const power = clean(child.pwrLive || child.pwr);
  return [power, clean(child.daily), clean(child.monthly), clean(child.total)].filter(Boolean).join(" · ");
}
function groupMarkup2(group) {
  const children = groupChildren(group.id);
  const rows = children.map(
    (child, index) => `<article class="ed-row dm-beta27-child-row" data-beta27-child-group="${esc(group.id)}" data-beta27-child-id="${esc(childIdentity(group.id, child))}" data-beta27-child-index="${index}"><div class="ed-row-main"><div class="ed-row-new">${esc(child.icon || "🔌")} ${esc(child.name || t("Carico", "Load"))}</div><div class="ed-row-old mono">${esc(childSummary(child))}</div></div><button type="button" class="ed-del" data-beta27-child-up title="${t("Sposta su", "Move up")}">▲</button><button type="button" class="ed-del" data-beta27-child-down title="${t("Sposta giù", "Move down")}">▼</button><button type="button" class="ed-del" data-beta27-child-edit title="${t("Modifica", "Edit")}">✏️</button><button type="button" class="ed-del" data-beta27-child-delete title="${t("Elimina", "Delete")}">🗑️</button></article>`
  ).join("");
  return `<details class="ed-acc dm-beta27-load-group" data-beta27-group="${esc(group.id)}" open><summary class="ed-acc-head"><span>${esc(group.icon || "🔌")} ${esc(group.name)}</span><small>${children.length} ${t("carichi", "loads")}</small></summary><div class="ed-acc-body"><div class="ed-form-row dm-beta27-group-meta"><input class="ed-input" data-group-name value="${esc(group.name)}" aria-label="${t("Nome gruppo", "Group name")}"><input class="ed-input ed-icon-input" data-group-icon value="${esc(group.icon || "🔌")}" aria-label="${t("Icona gruppo", "Group icon")}"><input class="dm-beta27-color" data-group-color type="color" value="${esc(group.color || "#64748b")}" title="${t("Colore", "Color")}"><button type="button" class="ed-btn-secondary" data-beta27-group-save>💾</button>${group.builtin ? "" : `<button type="button" class="ed-del" data-beta27-group-delete>🗑️</button>`}</div><div class="ed-list dm-beta27-child-list">${rows || `<div class="ed-empty">${t("Nessun carico in questo gruppo.", "No loads in this group.")}</div>`}</div><button type="button" class="ed-btn-add" data-beta27-child-add>＋ ${t("Aggiungi carico", "Add load")}</button></div></details>`;
}
function childFormMarkup() {
  const editing = state15.editingChild;
  if (!editing) return "";
  const children = groupChildren(editing.groupId);
  const index = editing.id ? childIndexByIdentity(editing.groupId, editing.id, children) : -1;
  const child = index >= 0 ? children[index] || {} : {};
  const title = index >= 0 ? t("Modifica carico", "Edit load") : t("Nuovo carico", "New load");
  return `<div class="ed-form dm-beta27-child-form" data-beta27-child-form><div class="ed-sec-title">🔌 ${title}</div><label class="ed-slot"><span class="ed-slot-lbl">${t("Gruppo", "Group")}</span><select class="ed-input" data-child-group>${groupOptions(editing.groupId)}</select></label><div class="ed-form-row"><input class="ed-input" data-child-name placeholder="${t("Nome", "Name")}" value="${esc(child.name)}"><input class="ed-input ed-icon-input" data-child-icon placeholder="🔥 / mdi:stove" value="${esc(child.icon)}"></div>${entityEditorField("dm-beta27-child-power", t("Potenza istantanea", "Instant power"), child.pwrLive || child.pwr, "sensor.forno_power")}${entityEditorField("dm-beta27-child-state", t("Stato (facoltativo)", "State (optional)"), child.bin, "binary_sensor.forno")}${entityEditorField("dm-beta27-child-daily", t("Energia giornaliera", "Daily energy"), child.daily, "sensor.forno_oggi")}${entityEditorField("dm-beta27-child-monthly", t("Energia mensile", "Monthly energy"), child.monthly, "sensor.forno_mese")}${entityEditorField("dm-beta27-child-total", t("Energia totale", "Total energy"), child.total, "sensor.forno_totale")}<div class="dm-beta27-form-actions"><button type="button" class="ed-btn-add" data-beta27-child-save>💾 ${t("Salva carico", "Save load")}</button><button type="button" class="ed-btn-secondary" data-beta27-child-cancel>${t("Annulla", "Cancel")}</button></div></div>`;
}
function newGroupMarkup() {
  return `<div class="ed-form dm-beta27-new-group"><div class="ed-sec-title">＋ ${t("Nuovo gruppo", "New group")}</div><div class="ed-form-row"><input id="dm-beta27-new-group-name" class="ed-input" placeholder="${t("Nome, es. Cucina", "Name, e.g. Kitchen")}"><input id="dm-beta27-new-group-icon" class="ed-input ed-icon-input" value="🔌" placeholder="🔌"><input id="dm-beta27-new-group-color" class="dm-beta27-color" type="color" value="#64748b"></div><button type="button" class="ed-btn-add" data-beta27-group-add>＋ ${t("Crea gruppo", "Create group")}</button></div>`;
}
function loadsPanelOwnedElsewhere() {
  return root.__DM_20260817B__ === true;
}
function renderBeta27LoadsEditor(target) {
  if (!target || state15.loadsRendering || loadsPanelOwnedElsewhere()) return false;
  if (!target.matches?.('[data-energy-panel="loads"]')) return false;
  state15.loadsRendering = true;
  try {
    const nodes = normalizeFlowNodesForEditor();
    const groups = loadGroupsModel();
    target.dataset.dmBeta27LoadsEditor = "true";
    let host = target.querySelector(":scope > [data-beta27-load-hierarchy]");
    if (!host) {
      host = doc.createElement("section");
      host.dataset.beta27LoadHierarchy = "true";
      target.append(host);
    }
    host.innerHTML = `<div class="dm-beta27-load-editor"><div class="ed-intro dm-beta27-load-intro"><b>${t("Flow carichi Energia", "Energy load flow")}</b><br>${t("Prima configura i cerchi collegati a Casa. Ogni cerchio può usare un sensore di potenza diretto oppure sommare automaticamente tutti i carichi del gruppo collegato. Poi inserisci forno, frigo, lavastoviglie e gli altri dispositivi dentro il gruppo. I nodi vuoti o disabilitati non vengono forzati nel flow.", "First configure the circles connected to Home. Each circle can use a direct power sensor or automatically sum every child of a load group. Then create the appliances inside each group. Empty or disabled nodes are not forced into the flow.")}</div><section class="dm-beta27-load-section"><div class="ed-sec-title">① ${t("CERCHI SOTTO CASA", "CIRCLES UNDER HOME")}</div><div class="ed-intro">${t("Nome, icona, colore, visibilità, gruppo e potenza diretta sono indipendenti per ogni nodo del flow.", "Name, icon, color, visibility, group and direct power are independent for every flow node.")}</div>${Object.values(nodes).map(flowNodeMarkup).join("")}<button type="button" class="ed-save-btn" data-beta27-flow-save>💾 ${t("Salva cerchi flow", "Save flow circles")}</button></section><section class="dm-beta27-load-section"><div class="ed-sec-title">② ${t("GRUPPI E CARICHI INTERNI", "GROUPS AND CHILD LOADS")}</div><div class="ed-intro">${t("Il gruppo è il popup aperto dal cerchio del flow. I figli sono le card interne, per esempio Forno, Frigorifero o Lavastoviglie.", "Groups are the popup opened from a flow circle. Their children are the cards shown inside, such as Oven, Fridge or Dishwasher.")}</div>${groups.map(groupMarkup2).join("")}${newGroupMarkup()}${childFormMarkup()}</section></div>`;
    mountBeta27LoadsEditor(host, target);
  } finally {
    state15.loadsRendering = false;
  }
  return true;
}
function pickEntity(input) {
  if (!input) return;
  root.wzPickEntity?.(input);
}
function persistGroup(groupId, patch) {
  const values = customGroups();
  const index = values.findIndex((group) => clean(group.id) === clean(groupId));
  const builtin = BUILTIN_LOAD_GROUPS.find((group) => group.id === clean(groupId));
  const current = index >= 0 ? values[index] : builtin || { id: clean(groupId) };
  const next = {
    ...current,
    ...patch,
    id: clean(groupId),
    name: clean(patch.name || current.name || groupId),
    icon: clean(patch.icon || current.icon) || "🔌",
    color: clean(patch.color || current.color) || "#64748b"
  };
  if (index >= 0) values[index] = next;
  else values.push(next);
  writeJsonIfChanged("cd_subload_groups", values);
  synchronizeLegacySubloadRuntime();
  return next;
}
function deleteGroup(groupId) {
  if (BUILTIN_LOAD_GROUPS.some((group) => group.id === clean(groupId))) return false;
  const groups = customGroups().filter((group) => clean(group.id) !== clean(groupId));
  const extras = loadExtras();
  delete extras[clean(groupId)];
  writeJsonIfChanged("cd_subload_groups", groups, { sync: false });
  writeJsonIfChanged("cd_subloads_extra", extras);
  const nodes = readJson("cd_flow_nodes", {});
  for (const value of Object.values(nodes || {}))
    if (clean(value?.group) === clean(groupId)) value.group = "";
  writeJsonIfChanged("cd_flow_nodes", nodes);
  const runtime = legacySubloadsConfig();
  if (runtime) delete runtime[clean(groupId)];
  state15.managedRuntimeGroups.delete(clean(groupId));
  synchronizeLegacySubloadRuntime();
  void removeCanonicalGroup(groupId).catch(
    (error) => console.error("[DashboardModern] unable to remove canonical load group", error)
  );
  root.render?.();
  root.queueMicrotask?.(applyFlowNodeCustomization);
  return true;
}
function saveChild(groupId, identity, child) {
  const extras = loadExtras();
  const values = Array.isArray(extras[groupId]) ? [...extras[groupId]] : [];
  const index = identity ? childIndexByIdentity(groupId, identity, values) : -1;
  const next = { ...child, id: clean(identity) || childIdentity(groupId, child) };
  if (index >= 0) values[index] = next;
  else values.push(next);
  extras[groupId] = values;
  writeJsonIfChanged("cd_subloads_extra", extras);
  synchronizeLegacySubloadRuntime();
  void upsertCanonicalChild(groupId, next).catch(
    (error) => console.error("[DashboardModern] unable to synchronize canonical load", error)
  );
  return next;
}
function mutateChild(groupId, identity, operation, { removeCanonical = true } = {}) {
  const extras = loadExtras();
  const values = Array.isArray(extras[groupId]) ? [...extras[groupId]] : [];
  const index = childIndexByIdentity(groupId, identity, values);
  if (index < 0 || index >= values.length) return false;
  const child = values[index];
  if (operation === "delete") {
    values.splice(index, 1);
    if (removeCanonical)
      void removeCanonicalChild(groupId, child).catch(
        (error) => console.error("[DashboardModern] unable to remove canonical load", error)
      );
  }
  if (operation === "up" && index > 0)
    [values[index - 1], values[index]] = [values[index], values[index - 1]];
  if (operation === "down" && index < values.length - 1)
    [values[index + 1], values[index]] = [values[index], values[index + 1]];
  extras[groupId] = values;
  writeJsonIfChanged("cd_subloads_extra", extras);
  synchronizeLegacySubloadRuntime();
  return true;
}
function saveFlowNodes(target) {
  const next = {};
  target.querySelectorAll("[data-beta27-flow-node]").forEach((block) => {
    const key = clean(block.dataset.beta27FlowNode);
    if (!FLOW_NODE_DEFAULTS[key]) return;
    next[key] = {
      enabled: Boolean(block.querySelector("[data-flow-enabled]")?.checked),
      name: clean(block.querySelector("[data-flow-name]")?.value),
      icon: clean(block.querySelector("[data-flow-icon]")?.value),
      color: clean(block.querySelector("[data-flow-color]")?.value),
      group: clean(block.querySelector("[data-flow-group]")?.value),
      pwr: clean(block.querySelector(`#dm-beta27-flow-power-${key}`)?.value)
    };
  });
  writeJsonIfChanged("cd_flow_nodes", next);
  synchronizeLegacySubloadRuntime();
  ensureConfiguredSectionsVisible({ render: false });
  applyFlowNodeCustomization();
}
function groupIdFromName(name) {
  const token = clean(name).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `cl_${token || Date.now().toString(36)}`;
}
function mountBeta27LoadsEditor(target, panel = target) {
  target.querySelectorAll("[data-beta27-entity-target]").forEach((button) => {
    button.addEventListener(
      "click",
      () => pickEntity(target.querySelector(`#${button.dataset.beta27EntityTarget}`))
    );
  });
  target.querySelector("[data-beta27-flow-save]")?.addEventListener("click", () => {
    saveFlowNodes(target);
    renderBeta27LoadsEditor(panel);
  });
  target.querySelectorAll("[data-beta27-group-save]").forEach((button) => {
    button.addEventListener("click", () => {
      const block = button.closest("[data-beta27-group]");
      persistGroup(block.dataset.beta27Group, {
        name: block.querySelector("[data-group-name]")?.value,
        icon: block.querySelector("[data-group-icon]")?.value,
        color: block.querySelector("[data-group-color]")?.value
      });
      renderBeta27LoadsEditor(panel);
    });
  });
  target.querySelectorAll("[data-beta27-group-delete]").forEach((button) => {
    button.addEventListener("click", () => {
      const block = button.closest("[data-beta27-group]");
      deleteGroup(block.dataset.beta27Group);
      state15.editingChild = null;
      renderBeta27LoadsEditor(panel);
    });
  });
  target.querySelector("[data-beta27-group-add]")?.addEventListener("click", () => {
    const name = clean(target.querySelector("#dm-beta27-new-group-name")?.value);
    if (!name) return root.alert?.(t("Inserisci il nome del gruppo.", "Enter the group name."));
    const id = groupIdFromName(name);
    if (loadGroupsModel().some((group) => group.id === id))
      return root.alert?.(t("Esiste già un gruppo con questo nome.", "A group with this name already exists."));
    persistGroup(id, {
      name,
      icon: clean(target.querySelector("#dm-beta27-new-group-icon")?.value) || "🔌",
      color: clean(target.querySelector("#dm-beta27-new-group-color")?.value) || "#64748b"
    });
    synchronizeLegacySubloadRuntime();
    renderBeta27LoadsEditor(panel);
  });
  target.querySelectorAll("[data-beta27-child-add]").forEach((button) => {
    button.addEventListener("click", () => {
      const groupId = button.closest("[data-beta27-group]").dataset.beta27Group;
      state15.editingChild = { groupId, id: null };
      renderBeta27LoadsEditor(panel);
      panel.querySelector("[data-beta27-child-form]")?.scrollIntoView?.({
        behavior: "smooth",
        block: "center"
      });
    });
  });
  target.querySelectorAll("[data-beta27-child-edit]").forEach((button) => {
    button.addEventListener("click", () => {
      const row = button.closest("[data-beta27-child-group]");
      state15.editingChild = {
        groupId: clean(row.dataset.beta27ChildGroup),
        id: clean(row.dataset.beta27ChildId)
      };
      renderBeta27LoadsEditor(panel);
    });
  });
  for (const [selector, operation] of [
    ["[data-beta27-child-delete]", "delete"],
    ["[data-beta27-child-up]", "up"],
    ["[data-beta27-child-down]", "down"]
  ]) {
    target.querySelectorAll(selector).forEach((button) => {
      button.addEventListener("click", () => {
        const row = button.closest("[data-beta27-child-group]");
        mutateChild(
          clean(row.dataset.beta27ChildGroup),
          clean(row.dataset.beta27ChildId),
          operation
        );
        renderBeta27LoadsEditor(panel);
      });
    });
  }
  target.querySelector("[data-beta27-child-cancel]")?.addEventListener("click", () => {
    state15.editingChild = null;
    renderBeta27LoadsEditor(panel);
  });
  target.querySelector("[data-beta27-child-save]")?.addEventListener("click", () => {
    const form = target.querySelector("[data-beta27-child-form]");
    const groupId = clean(form?.querySelector("[data-child-group]")?.value);
    const name = clean(form?.querySelector("[data-child-name]")?.value);
    const power = clean(form?.querySelector("#dm-beta27-child-power")?.value);
    if (!groupId || !name)
      return root.alert?.(t("Scegli il gruppo e inserisci il nome del carico.", "Choose a group and enter the load name."));
    if (!power.includes("."))
      return root.alert?.(t("Configura una entità valida per la potenza istantanea.", "Configure a valid instant power entity."));
    const editingId = clean(state15.editingChild?.id);
    const child = {
      id: editingId,
      name,
      icon: clean(form.querySelector("[data-child-icon]")?.value) || "🔌",
      pwr: power,
      pwrLive: power,
      bin: clean(form.querySelector("#dm-beta27-child-state")?.value),
      daily: clean(form.querySelector("#dm-beta27-child-daily")?.value),
      monthly: clean(form.querySelector("#dm-beta27-child-monthly")?.value),
      total: clean(form.querySelector("#dm-beta27-child-total")?.value)
    };
    if (state15.editingChild?.groupId && state15.editingChild.groupId !== groupId && editingId) {
      mutateChild(state15.editingChild.groupId, editingId, "delete", {
        removeCanonical: false
      });
    }
    saveChild(groupId, editingId, child);
    state15.editingChild = null;
    ensureConfiguredSectionsVisible({ render: false });
    renderBeta27LoadsEditor(panel);
  });
}
function scheduleLoadsEditor() {
  root.queueMicrotask?.(() => {
    const panel = doc?.querySelector?.('[data-energy-panel="loads"]');
    if (panel && !panel.querySelector("[data-beta27-child-form]"))
      renderBeta27LoadsEditor(panel);
  });
}
function applyFlowColor(node, color) {
  if (!node || !clean(color)) return;
  node.dataset.dmBeta27Color = color;
  node.style.setProperty("--dm-flow-color", color);
  node.style.setProperty("--primary-color", color);
  node.style.setProperty("border-color", color);
  node.querySelectorAll?.("circle,.flow-ring,.energy-ring,.node-ring").forEach((part) => {
    part.style.setProperty("stroke", color);
    part.style.setProperty("border-color", color);
  });
}
var RITIRATA_DAL_FLUSSO = (element) => element?.dataset?.dmLegacyEnergyLoad === "replaced";
function nascondiPerConfigurazione(element) {
  if (!element || RITIRATA_DAL_FLUSSO(element)) return;
  if (element.dataset.dmBeta27ForcedHidden !== "true") {
    element.dataset.dmBeta27DisplayPrima = element.style.getPropertyValue("display") || "";
    element.dataset.dmBeta27ForcedHidden = "true";
  }
  element.style.setProperty("display", "none", "important");
}
function rimettiComeStava(element) {
  if (!element || element.dataset.dmBeta27ForcedHidden !== "true") return;
  const prima = element.dataset.dmBeta27DisplayPrima || "";
  delete element.dataset.dmBeta27ForcedHidden;
  delete element.dataset.dmBeta27DisplayPrima;
  if (prima) element.style.setProperty("display", prima);
  else element.style.removeProperty("display");
}
function applyFlowNodeCustomization() {
  const raw = readJson("cd_flow_nodes", {});
  const nodes = normalizeFlowNodesForEditor(raw);
  for (const [key, node] of Object.entries(nodes)) {
    const target = doc?.getElementById?.(node.nodeId);
    const line = doc?.getElementById?.(node.lineId);
    const explicit = raw && Object.prototype.hasOwnProperty.call(raw, key) ? raw[key] : null;
    if (explicit?.enabled === false) {
      nascondiPerConfigurazione(target);
      nascondiPerConfigurazione(line);
      continue;
    }
    for (const element of [target, line]) {
      if (RITIRATA_DAL_FLUSSO(element)) continue;
      rimettiComeStava(element);
    }
    if (target && explicit?.color && !RITIRATA_DAL_FLUSSO(target)) applyFlowColor(target, node.color);
  }
  return true;
}
function patchSubloadPopup(groupId = state15.popupGroup) {
  const id = clean(groupId);
  if (!id) return false;
  if (doc?.getElementById?.("subloads-list")?.dataset?.dmSubloadOwner === "beta30") return false;
  const group = loadGroupsModel().find((item) => item.id === id);
  const title = doc?.getElementById?.("subloads-title");
  const modal = doc?.getElementById?.("subloads-modal");
  if (!group || !title) return false;
  title.innerHTML = `<span style="font-size:24px;">${esc(group.icon || "🔌")}</span> ${esc(group.name)} ${t("ISTANTANEO", "INSTANT")}`;
  const color = group.color || "#0ea5e9";
  title.style.setProperty("--dm-beta27-group-color", color);
  modal?.style?.setProperty("--dm-beta27-group-color", color);
  return true;
}
function installPopupOwner() {
  let installed = false;
  for (const name of ["apriSubLoads"]) {
    let beta27OpenSubLoads = function(type, ...args) {
      state15.popupGroup = clean(type);
      const result = current.call(this, type, ...args);
      root.queueMicrotask?.(() => patchSubloadPopup(type));
      return result;
    };
    const current = root[name];
    if (typeof current !== "function" || current.__dmBeta27PopupOwner) continue;
    Object.assign(beta27OpenSubLoads, current);
    beta27OpenSubLoads.__dmBeta27PopupOwner = true;
    beta27OpenSubLoads.__dmPrevious = current;
    root[name] = beta27OpenSubLoads;
    installed = true;
  }
  return installed;
}
function subscribeStore4() {
  if (state15.storeUnsubscribe) return true;
  const store2 = dashboardStore();
  if (typeof store2?.subscribe !== "function") return false;
  state15.storeUnsubscribe = store2.subscribe((change) => {
    if (change?.status !== "optimistic" && change?.status !== "success") return;
    if (change?.section === "rooms" || change?.section === "snapshot") {
      state15.temperatureSignature = "";
      renderStableBeta27Temperature();
    }
    if (change?.section === "loads" || change?.section === "energy") scheduleLoadsEditor();
  });
  return true;
}
function installStyles9() {
  installStyle(
    "dm-beta27-real-device-stability-style",
    `
      #dm-beta16-temperature-tabs{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:10px!important;width:100%!important;margin:8px 0 0!important;padding:8px 18px 12px!important;overflow-x:auto!important;scrollbar-width:none!important;-webkit-overflow-scrolling:touch!important}
      #dm-beta16-temperature-tabs[hidden]{display:none!important}
      #dm-beta16-temperature-tabs::-webkit-scrollbar{display:none!important}
      /* Col mouse la striscia non si scorre, e le stanze in fondo sparivano.
       *
       * «Se le stanze occupano piu' spazio nella finestra browser non vanno a
       * capo»: la striscia scorre di lato e la sua barra la nascondiamo
       * apposta. Sul telefono e' il gesto giusto — si trascina col dito, e
       * dieci stanze mandate a capo spingerebbero le card a meta' pagina. Ma
       * dove si punta col mouse non c'e' ne' la barra ne' il dito: le stanze
       * oltre il bordo destro non erano nascoste, erano irraggiungibili, e
       * niente diceva che esistessero.
       *
       * Quindi la regola guarda il dispositivo di puntamento, non la
       * larghezza: col mouse va a capo e si vede tutto, al tocco resta la
       * striscia che scorre. */
      @media(hover:hover) and (pointer:fine){
        #dm-beta16-temperature-tabs{flex-wrap:wrap!important;overflow-x:visible!important}
      }
      /* La veste tipografica e' quella delle pillole .sub-tab-btn di tutta la
       * plancia — 12px maiuscolo spaziato, raggio a capsula: qui si aggiunge
       * solo il layout (icona, conteggio, scorrimento), non un font diverso. */
      #dm-beta16-temperature-tabs .dm-beta27-temperature-tab{--dm-tab-surface:var(--ha-card-background,var(--card-bg,#fff));font-family:inherit!important;display:inline-flex!important;align-items:center!important;gap:8px!important;flex:0 0 auto!important;min-height:44px!important;padding:9px 16px!important;border:1.5px solid var(--card-border,var(--divider-color,#dbe4ee))!important;border-radius:100px!important;background:var(--dm-tab-surface)!important;color:var(--text-dim,var(--secondary-text-color,#64748b))!important;font-size:12px!important;font-weight:800!important;letter-spacing:1.2px!important;text-transform:uppercase!important;box-shadow:0 8px 20px -12px rgba(15,23,42,.28)!important;transition:background .14s ease,border-color .14s ease,color .14s ease,transform .14s ease!important}
      #dm-beta16-temperature-tabs .dm-beta27-temperature-tab.active{border-color:color-mix(in srgb,var(--primary-color,#0ea5e9) 46%,transparent)!important;background:color-mix(in srgb,var(--primary-color,#0ea5e9) 12%,var(--dm-tab-surface))!important;color:var(--primary-color,#0284c7)!important;box-shadow:0 10px 22px -12px color-mix(in srgb,var(--primary-color,#0ea5e9) 55%,transparent)!important}
      /* Il nome della stanza ci deve stare. La striscia scorre gia' di lato,
         quindi il taglio a 148px non serviva a proteggere niente: serviva solo
         a far finire «Camera matrimoniale» in tre puntini. Adesso il tetto e'
         largo quanto la maggior parte dello schermo, e le lettere spaziate
         quel tanto che basta a leggersi senza rubare posto. */
      #dm-beta16-temperature-tabs .dm-beta27-temperature-tab{letter-spacing:.6px!important}
      #dm-beta16-temperature-tabs .dm-beta27-temperature-tab>span:not(.dm-beta27-temperature-tab-icon){display:block!important;max-width:min(240px,64vw)!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
      #dm-beta16-temperature-tabs .dm-beta27-temperature-tab-icon{display:grid!important;place-items:center!important;width:24px!important;height:24px!important;font-size:20px!important;line-height:1!important}
      #dm-beta16-temperature-tabs small{display:grid!important;place-items:center!important;min-width:19px!important;height:19px!important;padding:0 5px!important;border-radius:999px!important;background:color-mix(in srgb,currentColor 15%,transparent)!important;color:inherit!important;font-size:9px!important;font-weight:900!important}
      #temp-grid .temp-card[hidden]{display:none!important}
      #temp-grid .temp-room-icon,#temp-grid .temp-room-icon *,#editor-modal .dm-temperature-card-icon,#editor-modal .dm-temperature-card-icon *{animation:none!important;transition:none!important;transform:none!important;will-change:auto!important}
      [data-energy-panel="loads"][data-dm-beta27-loads-editor="true"]{display:block!important}
      .dm-beta27-load-editor{display:grid!important;gap:18px!important;padding-bottom:22px!important}
      .dm-beta27-load-section{display:grid!important;gap:10px!important;padding:14px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:20px!important;background:color-mix(in srgb,var(--primary-color,#0ea5e9) 2%,var(--ha-card-background,#fff))!important}
      .dm-beta27-load-intro{margin:0!important;padding:14px 16px!important;border:1px solid color-mix(in srgb,var(--primary-color,#0ea5e9) 18%,transparent)!important;border-radius:18px!important;background:color-mix(in srgb,var(--primary-color,#0ea5e9) 6%,var(--ha-card-background,#fff))!important}
      .dm-beta27-flow-node,.dm-beta27-load-group{margin:0!important;border-radius:16px!important;overflow:hidden!important}
      .dm-beta27-switch{display:flex!important;align-items:center!important;gap:9px!important;min-height:38px!important;font-size:12px!important;font-weight:800!important;color:var(--secondary-text-color,#64748b)!important}
      .dm-beta27-switch input{width:20px!important;height:20px!important}
      .dm-beta27-color{flex:0 0 52px!important;width:52px!important;min-width:52px!important;height:46px!important;padding:4px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:12px!important;background:var(--ha-card-background,#fff)!important}
      .dm-beta27-group-meta{align-items:center!important}
      .dm-beta27-child-list{display:grid!important;gap:8px!important;margin:8px 0!important}
      .dm-beta27-child-row{grid-template-columns:minmax(0,1fr) repeat(4,42px)!important;gap:6px!important}
      .dm-beta27-child-row>.ed-del{display:grid!important;place-items:center!important;width:42px!important;height:42px!important;margin:0!important}
      .dm-beta27-child-form{margin-top:12px!important;padding:14px!important;border:1px solid color-mix(in srgb,var(--primary-color,#0ea5e9) 24%,transparent)!important;border-radius:18px!important;background:var(--ha-card-background,var(--card-bg,#fff))!important;box-shadow:0 12px 28px rgba(15,23,42,.08)!important}
      .dm-beta27-form-actions{display:flex!important;gap:8px!important;flex-wrap:wrap!important}
      .dm-beta27-form-actions>*{flex:1 1 180px!important}
      #subloads-modal .ev-waw-card{border-color:color-mix(in srgb,var(--dm-beta27-group-color,#0ea5e9) 42%,transparent)!important;box-shadow:0 24px 70px color-mix(in srgb,var(--dm-beta27-group-color,#0ea5e9) 18%,rgba(15,23,42,.28))!important}
      #subloads-title{color:var(--dm-beta27-group-color,var(--primary-color,#0ea5e9))!important}
      @media(min-width:900px){#dm-beta16-temperature-tabs .dm-beta27-temperature-tab>span:not(.dm-beta27-temperature-tab-icon){max-width:320px!important}}
      @media(max-width:640px){#dm-beta16-temperature-tabs{padding:8px 14px 12px!important}.dm-beta27-load-section{padding:11px!important}.dm-beta27-flow-node .ed-form-row,.dm-beta27-group-meta,.dm-beta27-new-group>.ed-form-row{display:grid!important;grid-template-columns:minmax(0,1fr) 70px!important}.dm-beta27-flow-node .ed-form-row>.dm-beta27-color,.dm-beta27-group-meta>.dm-beta27-color,.dm-beta27-new-group .dm-beta27-color{width:100%!important;min-width:0!important}.dm-beta27-child-row{grid-template-columns:minmax(0,1fr) repeat(2,42px)!important}.dm-beta27-child-row>.ed-del:nth-of-type(1),.dm-beta27-child-row>.ed-del:nth-of-type(2){display:none!important}}
    `
  );
}
function installBeta26RealDeviceStability() {
  if (!doc) return false;
  installStyles9();
  installCanonicalApplianceArtworkBridge();
  installStableTemperatureOwners();
  installPopupOwner();
  subscribeStore4();
  synchronizeLegacySubloadRuntime();
  renderStableBeta27Temperature();
  scheduleLoadsEditor();
  root.queueMicrotask?.(applyFlowNodeCustomization);
  if (!state15.listeners) {
    state15.listeners = true;
    for (const eventName of [
      "dashboardmodern:legacy-ready",
      "dashboardmodern:runtime-ready",
      "dashboardmodern:states-ready",
      "dashboardmodern:persistence-restored",
      "dashboardmodern:temperature-editor-rendered"
    ])
      root.addEventListener?.(eventName, () => {
        installCanonicalApplianceArtworkBridge();
        installStableTemperatureOwners();
        installPopupOwner();
        subscribeStore4();
        synchronizeLegacySubloadRuntime();
        renderStableBeta27Temperature();
        scheduleLoadsEditor();
        root.queueMicrotask?.(applyFlowNodeCustomization);
      });
    root.addEventListener?.("dashboardmodern:state-changed", () => {
      renderStableBeta27Temperature();
      applyFlowNodeCustomization();
    });
    doc.addEventListener(
      "click",
      (event) => {
        if (event.target?.closest?.(
          "#page-temp,[data-tab='temp'],[data-tab='temperature'],.ed-tab[data-tab='sez7']"
        ))
          root.queueMicrotask?.(renderStableBeta27Temperature);
        if (event.target?.closest?.(
          "[data-energy-panel='loads'],.ed-inner-tab,.ed-tab[data-tab='sez1'],[data-tab='energy']"
        ))
          scheduleLoadsEditor();
        const button = event.target?.closest?.("button");
        const text = clean(button?.textContent).toLowerCase();
        const manualVisibility = button?.matches?.("[data-key]") || /sezione visibile|sezione nascosta|section visible|section hidden/.test(text);
        if (manualVisibility && clean(button?.getAttribute?.("data-key")))
          rememberManualVisibility(button.getAttribute("data-key"));
        if (button && !manualVisibility && /salva|save|aggiungi|add|crea|create/.test(text))
          scheduleVisibilityRepair(120, chiaveDellaSchedaAperta());
      },
      true
    );
    doc.addEventListener(
      "submit",
      () => {
        scheduleVisibilityRepair(120);
      },
      true
    );
  }
  root.setTimeout?.(() => {
    try {
      seedModernSectionVisibility();
      ensureConfiguredSectionsVisible({ render: false });
    } catch (_error) {
    }
  }, 400);
  root.addEventListener?.("dashboardmodern:persistence-restored", () => {
    try {
      seedModernSectionVisibility();
      ensureConfiguredSectionsVisible({ render: false, spegni: true });
    } catch (_error) {
    }
  });
  for (const eventName of ["dashboardmodern:states-ready", "dashboardmodern:state-changed"])
    root.addEventListener?.(eventName, () => {
      if (state15.treSeminate) return;
      try {
        const visibility = readJson("cd_sections", {});
        if (SEZIONI_CHE_LEGGONO_LA_CASA.every((chiave) => chiave in (visibility || {}))) {
          state15.treSeminate = true;
          return;
        }
        seedModernSectionVisibility();
      } catch (_error) {
      }
    });
  state15.installed = true;
  return true;
}
if (doc?.readyState === "loading")
  doc.addEventListener("DOMContentLoaded", installBeta26RealDeviceStability, { once: true });
else senzaCadere(installBeta26RealDeviceStability);

// src/core/dove-succede.js
var pulito8 = (valore) => String(valore ?? "").trim();
var ALTRO = "altro";
var COMUNI = Object.freeze(["dati", "disegno", "comando", "configurazione", "lentezza"]);
var PROPRIE = Object.freeze({
  home: ["tessere", "persone", "azioni", "meteo"],
  energy: ["flussi", "report", "carichi", "costi"],
  ev: ["foto", "ricarica", "colonnina", "gomme"],
  clima: ["temperature", "comandi", "programmi"],
  tapparelle: ["apertura", "soglie", "verso"],
  luci: ["accensione", "colori", "gruppi"],
  security: ["allarme", "telecamere", "porte"],
  "appliances-main": ["programma", "consumi", "comandi"],
  irrigazione: ["programma", "terreno", "zone"],
  piscina: ["filtrazione", "valori"],
  allerte: ["fonti", "livelli"],
  calendario: ["eventi", "liste", "persone"],
  robot: ["pulizia", "stanze", "comandi"],
  animali: ["ciotola", "lettiera", "acqua"],
  server: ["risorse", "rete"],
  /* Lo Sport (#353): le squadre che si seguono, le partite, le classifiche. */
  sport: ["squadre", "partite", "classifiche"],
  config: ["entita", "sezioni", "aspetto"]
});
function partiDellaSezione(sezione) {
  const chiave = pulito8(sezione).toLowerCase();
  const sue = PROPRIE[chiave] || [];
  return [...sue, ...COMUNI, ALTRO];
}
function parteValida(sezione, parte) {
  const scelta = pulito8(parte);
  if (!scelta) return true;
  return partiDellaSezione(sezione).includes(scelta);
}
function sezioniOfferte(voci) {
  const viste = /* @__PURE__ */ new Set();
  const fuori = [];
  for (const voce of Array.isArray(voci) ? voci : []) {
    const id = pulito8(voce?.id).toLowerCase();
    if (!id || viste.has(id)) continue;
    viste.add(id);
    fuori.push({ id, nome: pulito8(voce?.nome) || id });
  }
  return fuori;
}
function voceDaOffrire({
  attiva = false,
  vista = false,
  piena,
  spenta = false,
  barraNascosta = false,
  nascosta = false
} = {}) {
  if (attiva) return true;
  if (vista) return true;
  if (spenta) return false;
  if (piena === true) return true;
  return Boolean(barraNascosta) && !nascosta;
}

// src/sections/segnalazioni-section.js
var KEY15 = "__DASHBOARDMODERN_SEGNALAZIONI__";
var state16 = root[KEY15] ||= {
  installed: false,
  tickets: [],
  delivery: false,
  console: false,
  account: { connected: false, login: "", maintainer: false },
  /* Il giro dell'autorizzazione, mentre e' in corso: il codice da digitare,
   * l'attesa che GitHub ha chiesto, e il timer che sta interrogando. */
  auth: null,
  authTimer: 0,
  queue: null,
  /* Perche' la coda non e' arrivata, quando non e' arrivata. Il giro zitto
   * inghiottiva l'errore per non disturbare chi non aveva chiesto niente — ed
   * e' giusto — ma cosi' il cruscotto restava vuoto senza dire perche', e il
   * widget non compariva senza dire perche'. Il motivo non urla: aspetta nel
   * posto dove qualcuno andra' a cercarlo. */
  codaErrore: "",
  /* Le conversazioni dove qualcuno ha scritto e nessuno ha ancora aperto il
   * filo. L'elenco lo tiene il backend — il campanello lo riempie nel suo giro
   * — perche' le plance di una casa sono piu' di una: letto dal telefono vuol
   * dire letto anche per il tablet in cucina. */
  nonLetti: [],
  /* La segnalazione appena aperta, finche' non la si congeda. Serve al
   * riquadro che spiega come allegare foto e video: e' il momento in cui chi
   * ha appena scritto ha ancora il file sotto mano. */
  appena: null,
  /* I fili gia' chiesti, per numero di segnalazione. Restano aperti finche' la
   * console e' aperta: richiuderli a ogni ridisegno vorrebbe dire richiedere a
   * GitHub la stessa cosa che si e' appena letta. */
  fili: {},
  filiInCorso: {},
  filtro: "aperte",
  /* Il filtro dell'elenco di chi ha segnalato, che e' un'altra cosa da quello
   * della console: li' si lavora una coda e si parte dalle aperte, qui si
   * guardano le proprie e si parte da tutte. */
  filtroMie: "tutte",
  tipoCoda: "",
  queueAt: 0,
  syncAt: 0,
  codaTimer: 0,
  tab: "nuova",
  tipo: "bug",
  /* Quello che si sta scrivendo. Sta qui e non solo nel DOM perche' ogni
   * ridisegno rifa' il modulo da capo: senza, cambiare tipo a meta' frase
   * cancellava la frase. */
  bozza: { title: "", body: "", sezione: "", funzione: "" },
  busy: false,
  avviso: "",
  config: null
};
var WS_LIST = "dashboardmodern/tickets/list";
var WS_CREATE = "dashboardmodern/tickets/create";
var WS_DELETE = "dashboardmodern/tickets/delete";
var WS_SYNC = "dashboardmodern/tickets/sync";
var WS_QUEUE2 = "dashboardmodern/tickets/queue";
var WS_ANSWER2 = "dashboardmodern/tickets/answer";
var WS_THREAD2 = "dashboardmodern/tickets/thread";
var WS_REPLY = "dashboardmodern/tickets/reply";
var WS_TAKE = "dashboardmodern/tickets/take";
var WS_UNREAD = "dashboardmodern/tickets/unread";
var WS_AUTH_START = "dashboardmodern/tickets/auth/start";
var WS_AUTH_POLL = "dashboardmodern/tickets/auth/poll";
var WS_AUTH_FORGET = "dashboardmodern/tickets/auth/forget";
var WS_TYPES2 = Object.freeze([
  WS_LIST,
  WS_CREATE,
  WS_DELETE,
  WS_SYNC,
  WS_QUEUE2,
  WS_ANSWER2,
  WS_THREAD2,
  WS_REPLY,
  WS_TAKE,
  WS_UNREAD,
  WS_AUTH_START,
  WS_AUTH_POLL,
  WS_AUTH_FORGET
]);
var DIAGNOSTIC_KEYS = Object.freeze([
  "integration_version",
  "ha_version",
  "locale",
  "panel_section",
  /* Dove succede, scelto a mano dalle due tendine: la sezione e la parte. E'
   * la cosa piu' utile che una segnalazione porti, e nessuno la sa meglio di
   * chi la scrive. */
  "sezione",
  "funzione",
  "user_agent",
  /* La forma dell'intestazione (#542).
   *
   * «Da iPhone, tornando alla Home da un'altra plancia, sparisce tutto tranne
   * il meteo e il pallino verde»: manca il blocco a sinistra — il tasto del
   * menu e il nome della casa. Da qui non si riproduce, e chi l'ha segnalato
   * non puo' dare la lettura dal vivo: su iPhone senza un Mac la console non
   * si apre, i bookmarklet non partono e le scorciatoie non si agganciano a
   * Safari. La misura che gli avevo chiesto se la porta la segnalazione
   * stessa, che si scrive con un dito.
   *
   * Sono tre parole sulla struttura della pagina: quanti figli ha
   * l'intestazione, quanti blocchi a sinistra ci sono e dove stanno, e che
   * `display` hanno. Distinguono in un colpo i tre casi possibili — sparito,
   * nascosto, finito altrove — e non nominano nessuna entita', nessun utente,
   * nessun indirizzo: e' la stessa regola di tutte le altre voci. */
  "intestazione"
]);
var MAX_TITOLO = 120;
var MAX_CORPO = 4e3;
var TIPI = [
  {
    id: "bug",
    icona: "🐞",
    disegno: "bug",
    rgb: "220,38,38",
    nome: () => t("Non funziona", "Something is broken"),
    che: () => t(
      "Qualcosa si comporta in modo diverso da come dovrebbe",
      "Something behaves differently from how it should"
    ),
    titolo: () => t("In una riga: cosa succede", "In one line: what happens"),
    corpo: () => t(
      "Cosa hai fatto, cosa ti aspettavi, cosa e' successo invece.",
      "What you did, what you expected, what happened instead."
    )
  },
  {
    id: "feature",
    icona: "✨",
    disegno: "star",
    rgb: "124,58,237",
    nome: () => t("Vorrei che facesse", "I would like it to"),
    che: () => t(
      "Un'idea, una cosa che manca, un modo migliore",
      "An idea, something missing, a better way"
    ),
    titolo: () => t("In una riga: cosa vorresti", "In one line: what you would like"),
    corpo: () => t(
      "A cosa ti servirebbe, e come te la immagini nella plancia.",
      "What you would need it for, and how you picture it in the dashboard."
    )
  },
  {
    id: "assistenza",
    icona: "💬",
    disegno: "chat",
    rgb: "14,165,233",
    nome: () => t("Non ci riesco", "I cannot manage"),
    che: () => t("Serve una mano a configurare o a capire", "You need a hand configuring or understanding"),
    titolo: () => t("In una riga: cosa stai provando a fare", "In one line: what you are trying to do"),
    corpo: () => t(
      "Cosa vorresti ottenere e dove ti sei fermato.",
      "What you are trying to achieve and where you got stuck."
    )
  }
];
function tipoAttivo(id = state16.tipo) {
  return TIPI.find((voce) => voce.id === id) || TIPI[0];
}
var STATI = {
  bozza: { icona: "○", nome: () => t("Da inviare", "To send") },
  inviato: { icona: "●", nome: () => t("Inviata", "Sent") },
  "in-carico": { icona: "◐", nome: () => t("Presa in carico", "Being worked on") },
  risolto: { icona: "✓", nome: () => t("Risolta", "Solved") },
  chiuso: { icona: "×", nome: () => t("Archiviata", "Archived") }
};
var COLONNE = [
  {
    id: "inviato",
    icona: "📥",
    disegno: "inbox",
    rgb: "14,165,233",
    /* «Da lavorare», non «Nuove»: e' la cifra di quelle che nessuno ha ancora
     * preso, e porta lo stesso nome del tasto che le mostra qui sotto. */
    nome: () => t("Da lavorare", "To work on"),
    tiene: (stato) => stato === "inviato"
  },
  {
    id: "in-carico",
    icona: "🔧",
    disegno: "tools",
    rgb: "249,115,22",
    nome: () => t("In lavorazione", "In progress"),
    tiene: (stato) => stato === "in-carico"
  },
  {
    id: "chiuse",
    icona: "✅",
    disegno: "check",
    rgb: "22,163,74",
    nome: () => t("Chiuse", "Closed"),
    tiene: (stato) => stato === "risolto" || stato === "chiuso"
  }
];
function broker2() {
  return root.DashboardModernEnergyService?.broker || null;
}
async function chiedi2(type, payload = {}) {
  const canale = broker2();
  if (typeof canale?.request !== "function") {
    throw new Error(t("Plancia non collegata.", "Dashboard not connected."));
  }
  return canale.request({ type, ...payload });
}
async function haVersion() {
  if (state16.config) return state16.config;
  try {
    const config = await chiedi2("get_config");
    state16.config = clean(config?.version);
  } catch (_error) {
    state16.config = "";
  }
  return state16.config;
}
function versioneIntegrazione() {
  const info = root.DashboardModernModules?.diagnostics?.BUILD_INFO;
  return clean(info?.integrationVersion || info?.dashboardVersion || "");
}
function nomeDellaSezione2(id) {
  const scelta = clean(id);
  if (!scelta) return "";
  const voce = sezioniDellaBarra().find((riga2) => riga2.id === scelta);
  return voce ? voce.nome : scelta;
}
function paginaAttiva() {
  const attiva = doc?.querySelector?.(".page.active");
  return clean(attiva?.id || "").replace(/^page-/, "");
}
function formaDellaTestata() {
  const testata = doc?.querySelector?.("header");
  if (!testata) return "testata:0";
  const sinistre = doc?.querySelectorAll?.(".header-left-wrap") || [];
  const prima = sinistre[0] || null;
  const parti = [
    `figli:${testata.children?.length ?? 0}`,
    `padre:${clean(testata.parentElement?.tagName) || "?"}`,
    `sinistra:${sinistre.length}`
  ];
  if (prima) {
    parti.push(`in:${clean(prima.parentElement?.tagName) || "?"}`);
    try {
      const vestito = root.getComputedStyle?.(prima);
      parti.push(`display:${clean(vestito?.display) || "?"}`);
      parti.push(`vis:${clean(vestito?.visibility) || "?"}`);
      parti.push(`largo:${Math.round(prima.getBoundingClientRect?.().width || 0)}`);
    } catch (_errore) {
      parti.push("display:?");
    }
  }
  return parti.join(" ").slice(0, 190);
}
async function diagnostica() {
  const sezione = clean(state16.bozza.sezione);
  const raccolta = {
    integration_version: versioneIntegrazione(),
    ha_version: await haVersion(),
    locale: clean(doc?.documentElement?.lang),
    panel_section: paginaAttiva(),
    /* Le parole, non gli identificativi: la segnalazione la legge una persona,
     * e «Energia» si capisce dove `energia` va tradotto a mente. */
    sezione: nomeDellaSezione2(sezione),
    funzione: state16.bozza.funzione ? nomeDellaParte(state16.bozza.funzione) : "",
    user_agent: clean(root.navigator?.userAgent).slice(0, 190),
    intestazione: formaDellaTestata()
  };
  return Object.fromEntries(
    Object.entries(raccolta).filter(
      ([chiave, valore]) => valore && DIAGNOSTIC_KEYS.includes(chiave)
    )
  );
}
function codiceMarkup() {
  if (!state16.auth) return "";
  const codice = clean(state16.auth.user_code);
  const dove = `${clean(state16.auth.verification_uri) || "https://github.com/login/device"}?user_code=${encodeURIComponent(codice)}`;
  return `
    <div class="dm-tkt-avviso dm-tkt-device">
      <div>${esc(
    t(
      "Un passaggio solo, e non te lo chiedera' mai piu': apri github.com/login/device e digita questo codice.",
      "One step, and you will never be asked again: open github.com/login/device and type this code."
    )
  )}</div>
      <div class="dm-tkt-codice">${esc(codice)}</div>
      <div class="dm-tkt-azioni">
        <button type="button" class="dm-tkt-btn chiaro" data-dm-tkt="annulla">${esc(
    t("Annulla", "Cancel")
  )}</button>
        <a class="dm-tkt-btn" href="${esc(dove)}"
           target="_blank" rel="noreferrer noopener">${esc(t("Apri GitHub", "Open GitHub"))}</a>
      </div>
    </div>`;
}
function contoMarkup() {
  if (!state16.delivery) return "";
  if (state16.account.connected) {
    return `
      <div class="dm-tkt-conto">
        <span>${esc(t("Collegato come", "Connected as"))} <b>${esc(state16.account.login)}</b></span>
        <button type="button" class="dm-tkt-tolgi" data-dm-tkt="scollega">${esc(
      t("Scollega", "Disconnect")
    )}</button>
      </div>`;
  }
  return `
    <div class="dm-tkt-conto">
      <span>${esc(
    t(
      "Le segnalazioni partono a tuo nome: la prima volta serve un passaggio su GitHub.",
      "Reports go out under your name: the first time takes one step on GitHub."
    )
  )}</span>
      <button type="button" class="dm-tkt-tolgi" data-dm-tkt="collega">${esc(
    t("Collega GitHub", "Connect GitHub")
  )}</button>
    </div>`;
}
async function collega({ salvata = false } = {}) {
  if (!salvata) state16.avviso = "";
  try {
    const avvio = await chiedi2(WS_AUTH_START);
    state16.auth = avvio;
    disegna2();
    attendiAutorizzazione(avvio);
  } catch (errore) {
    const guasto = clean(errore?.message) || t("Non riuscita.", "It did not work.");
    state16.avviso = salvata ? `!${t("Salvata, ma l'autorizzazione non e' partita:", "Saved, but the authorization did not start:")} ${guasto} ${t("Riprova da «Le mie».", "Try again from «Mine».")}` : `!${guasto}`;
    disegna2();
  }
}
function fermaAttesa() {
  if (state16.authTimer) root.clearTimeout?.(state16.authTimer);
  state16.authTimer = 0;
}
function attendiAutorizzazione(avvio) {
  fermaAttesa();
  const scadenza = Date.now() + (Number(avvio.expires_in) || 900) * 1e3;
  const giro2 = async (attesa2) => {
    if (!state16.auth || Date.now() > scadenza) {
      state16.auth = null;
      state16.avviso = `!${t("Il codice e' scaduto: riprova.", "The code expired: try again.")}`;
      disegna2();
      return;
    }
    try {
      const risposta = await chiedi2(WS_AUTH_POLL, { device_code: avvio.device_code });
      if (risposta?.pending) {
        const prossima = Math.max(Number(risposta.interval) || attesa2, 1) * 1e3;
        state16.authTimer = root.setTimeout?.(() => giro2(prossima / 1e3), prossima);
        return;
      }
      state16.auth = null;
      if (risposta?.account) state16.account = risposta.account;
      state16.avviso = risposta?.delivered ? t(
        "Collegato. Le segnalazioni in attesa sono partite.",
        "Connected. Pending reports were sent."
      ) : t("Collegato.", "Connected.");
      await ricarica2();
    } catch (errore) {
      state16.auth = null;
      state16.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
      disegna2();
    }
  };
  const attesa = Math.max(Number(avvio.interval) || 5, 1);
  state16.authTimer = root.setTimeout?.(() => giro2(attesa), attesa * 1e3);
}
function annullaCollegamento() {
  fermaAttesa();
  state16.auth = null;
  disegna2();
}
async function scollega() {
  fermaAttesa();
  try {
    await chiedi2(WS_AUTH_FORGET);
    state16.avviso = t(
      "Scollegato da qui. Per revocare del tutto l'accesso, toglilo anche dalle applicazioni autorizzate su github.com.",
      "Disconnected here. To revoke access entirely, remove it from your authorized apps on github.com too."
    );
  } catch (errore) {
    state16.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  }
  await ricarica2();
}
var CSS3 = `
.dm-tkt-card { cursor: pointer; }
.dm-tkt-badge { display:inline-flex; align-items:center; justify-content:center;
  min-width:20px; height:20px; padding:0 6px; margin-left:8px; border-radius:10px;
  background:var(--accent,#0ea5e9); color:#fff; font-size:11px; font-weight:800; }

/* La finestra: larga come una pagina, perche' il cruscotto e' una pagina. */
#dm-tkt-modal .modal-card.dm-tkt-pannello { max-width:760px; padding:20px; }
.dm-tkt-hero { position:relative; margin-bottom:16px; }
.dm-tkt-hero .cfg-hero-txt { flex:1; min-width:0; }
.dm-tkt-hero .ev-waw-close { flex-shrink:0; }
.dm-tkt-body { display:flex; flex-direction:column; gap:14px; }

/* Le linguette. */
.dm-tkt-tabs { display:flex; gap:8px; flex-wrap:wrap; }
.dm-tkt-tab { flex:1 1 90px; padding:10px 12px; border-radius:14px; cursor:pointer;
  border:1px solid var(--card-border,#e2e8f0); background:var(--surface-3,#f1f5f9);
  color:var(--text,#0f172a); font-size:13px; font-weight:700; text-align:center;
  transition:transform .18s cubic-bezier(.34,1.56,.64,1), background .2s; }
.dm-tkt-tab:hover { transform:translateY(-2px); }
.dm-tkt-tab.attiva { background:var(--accent,#0ea5e9); color:#fff;
  border-color:transparent; }

/* I passi del modulo: un'etichetta piccola che dice a che punto sei. */
.dm-tkt-passo { font-size:10px; font-weight:800; letter-spacing:1.5px;
  text-transform:uppercase; color:var(--text-dim,#64748b); margin-top:4px; }

/* Le tre schede del tipo. */
.dm-tkt-tipi { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
.dm-tkt-tipo { padding:14px 10px; border-radius:18px; cursor:pointer;
  border:2px solid var(--card-border,#e2e8f0); background:var(--surface-3,#f1f5f9);
  color:var(--text,#0f172a); display:flex; flex-direction:column; align-items:center;
  gap:6px; text-align:center; transition:transform .18s cubic-bezier(.34,1.56,.64,1),
  border-color .2s, background .2s; }
.dm-tkt-tipo:hover { transform:translateY(-3px); }
.dm-tkt-tipo.attivo { border-color:rgb(var(--tk-rgb,14,165,233));
  background:rgba(var(--tk-rgb,14,165,233),0.10); }
.dm-tkt-tipo-ico { display:grid; place-items:center; width:30px; height:30px; }
.dm-tkt-tipo-ico .dm-appliance-art,
.dm-tkt-tipo-pill .dm-appliance-art,
.dm-tkt-voce-ico .dm-appliance-art { display:block; line-height:0; }
.dm-tkt-tipo-nm { font-size:13px; font-weight:800; }
.dm-tkt-tipo-ds { font-size:11px; line-height:1.35; color:var(--text-dim,#64748b); }

/* I campi. */
.dm-tkt-campo { display:flex; flex-direction:column; gap:6px; }
.dm-tkt-campo label { font-size:12px; font-weight:700; color:var(--text-dim,#64748b); }
.dm-tkt-campo input, .dm-tkt-campo textarea, .dm-tkt-campo select { width:100%; box-sizing:border-box;
  padding:11px 13px; border-radius:13px; border:1px solid var(--card-border,#e2e8f0);
  background:var(--card-bg,#fff); color:var(--text,#0f172a); font-size:14px;
  font-family:inherit; }
.dm-tkt-campo input:focus, .dm-tkt-campo textarea:focus, .dm-tkt-campo select:focus { outline:none;
  border-color:var(--accent,#0ea5e9);
  box-shadow:0 0 0 3px rgba(var(--accent-rgb,14,165,233),0.18); }
/* Le due tendine stanno affiancate dove c'e' posto e una sotto l'altra sul
   telefono: due caselle strette con dentro «Un comando che non risponde» non
   si leggono. */
.dm-tkt-dove { display:grid; gap:10px; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); }
.dm-tkt-campo select { cursor:pointer; appearance:none;
  background-image:linear-gradient(45deg,transparent 50%,var(--text-dim,#64748b) 50%),
    linear-gradient(135deg,var(--text-dim,#64748b) 50%,transparent 50%);
  background-position:calc(100% - 18px) 50%, calc(100% - 13px) 50%;
  background-size:5px 5px, 5px 5px; background-repeat:no-repeat; padding-right:34px; }
.dm-tkt-campo textarea { min-height:120px; resize:vertical; line-height:1.5; }
.dm-tkt-conta { font-size:11px; color:var(--text-dim,#64748b); text-align:right; }

/* Cosa parte. */
.dm-tkt-diag { border:1px solid var(--card-border,#e2e8f0); border-radius:13px;
  padding:10px 13px; background:var(--surface-3,#f1f5f9); }
.dm-tkt-diag summary { cursor:pointer; font-size:12px; font-weight:700;
  color:var(--text-dim,#64748b); }
.dm-tkt-diag dl { margin:10px 0 0; display:grid; grid-template-columns:auto 1fr;
  gap:4px 12px; font-size:12px; }
.dm-tkt-diag dt { color:var(--text-dim,#64748b); }
.dm-tkt-diag dd { margin:0; color:var(--text,#0f172a); word-break:break-word; }
.dm-tkt-pubblica { display:flex; gap:10px; align-items:flex-start; padding:11px 14px;
  border-radius:14px; font-size:12px; line-height:1.5;
  background:rgba(249,115,22,0.12); color:var(--text,#0f172a); }
.dm-tkt-pubblica-ico { font-size:16px; line-height:1.2; }
.dm-tkt-nota { display:flex; gap:10px; align-items:flex-start; padding:10px 13px;
  border-radius:13px; font-size:12px; line-height:1.5;
  background:var(--surface-3,#f1f5f9); color:var(--text-dim,#64748b); }
.dm-tkt-nota-ico { font-size:15px; line-height:1.25; }
.dm-tkt-aperta { display:flex; flex-direction:column; gap:11px; padding:15px 17px;
  border-radius:18px; background:rgba(22,163,74,0.12);
  border:1px solid rgba(22,163,74,0.25); }
.dm-tkt-aperta-testa { display:flex; gap:9px; align-items:center; font-size:14px;
  color:var(--text,#0f172a); }
.dm-tkt-aperta-ico { font-size:18px; line-height:1; }
.dm-tkt-aperta-testo { font-size:13px; line-height:1.55; color:var(--text,#0f172a); }

/* I tasti. */
.dm-tkt-azioni { display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap; }
.dm-tkt-btn { padding:11px 20px; border-radius:14px; border:none; cursor:pointer;
  font-size:13px; font-weight:800; background:var(--accent,#0ea5e9); color:#fff;
  transition:transform .18s cubic-bezier(.34,1.56,.64,1), filter .2s; }
.dm-tkt-btn:hover { transform:translateY(-2px); filter:brightness(1.05); }
/* Spento vuol dire spento anche quando il tasto e' quello pieno: la sola
   trasparenza lasciava un rettangolo azzurro su fondo scuro, che continua a
   leggersi come «premimi». Perde il colore e prende quello neutro, cosi' la
   differenza fra «non ancora» e «adesso si'» si vede da lontano. */
.dm-tkt-btn[disabled] { opacity:.55; cursor:default; transform:none; filter:none;
  background:var(--surface-3,#f1f5f9); color:var(--text-dim,#64748b);
  border:1px solid var(--card-border,#e2e8f0); }
.dm-tkt-btn.chiaro { background:var(--surface-3,#f1f5f9); color:var(--text,#0f172a);
  border:1px solid var(--card-border,#e2e8f0); }
.dm-tkt-avviso { padding:11px 14px; border-radius:14px; font-size:13px;
  line-height:1.5; font-weight:600; background:rgba(14,165,233,0.12);
  color:var(--text,#0f172a); }
.dm-tkt-avviso.male { background:rgba(220,38,38,0.12); }

/* Il collegamento a GitHub. */
.dm-tkt-device { display:flex; flex-direction:column; gap:10px; }
.dm-tkt-codice { font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
  font-size:26px; font-weight:800; letter-spacing:4px; text-align:center;
  padding:12px; border-radius:14px; background:var(--card-bg,#fff);
  color:var(--text,#0f172a); user-select:all; }
.dm-tkt-collegato { display:flex; align-items:center; gap:10px; flex-wrap:wrap;
  justify-content:space-between; }
a.dm-tkt-btn { text-decoration:none; display:inline-flex; align-items:center; }

/* La scheda tecnica: le versioni in evidenza, il resto sottovoce. */
.dm-tkt-scheda { display:flex; flex-wrap:wrap; gap:6px; margin:8px 0 0; }
.dm-tkt-versione { display:inline-flex; align-items:center; gap:5px;
  padding:3px 9px; border-radius:50px; font-size:11px; font-weight:800;
  background:rgba(14,165,233,0.14); color:var(--text,#0f172a);
  border:1px solid rgba(14,165,233,0.3); }
.dm-tkt-versione b { opacity:.7; font-size:10px; letter-spacing:.06em; }
.dm-tkt-dato { padding:3px 9px; border-radius:50px; font-size:11px; font-weight:600;
  background:var(--surface-3,#f1f5f9); color:var(--text-dim,#64748b);
  border:1px solid var(--card-border,#e2e8f0); }

/* L'elenco, di qua e di la'. */
.dm-tkt-elenco { display:flex; flex-direction:column; gap:12px; }
.dm-tkt-voce { border:1px solid var(--card-border,#e2e8f0); border-radius:18px;
  padding:15px 17px; background:var(--card-bg,#fff);
  box-shadow:var(--shadow-sculpted,0 4px 14px rgba(0,0,0,.05)); }
.dm-tkt-lavoro { border-left:4px solid rgb(var(--tk-rgb,14,165,233)); }
.dm-tkt-voce-testa { display:flex; align-items:center; gap:9px; flex-wrap:wrap; }
.dm-tkt-tipo-pill { display:grid; place-items:center; width:22px; height:22px; }
.dm-tkt-voce-ico { display:grid; place-items:center; width:22px; height:22px; flex:0 0 auto; }
.dm-tkt-voce-tit { flex:1 1 auto; font-size:14px; font-weight:800;
  color:var(--text,#0f172a); word-break:break-word; }
.dm-tkt-stato { font-size:11px; font-weight:800; padding:3px 9px; border-radius:9px;
  background:var(--surface-3,#f1f5f9); color:var(--text-dim,#64748b);
  white-space:nowrap; }
.dm-tkt-stato[data-stato="risolto"] { background:rgba(22,163,74,0.15); color:#15803d; }
.dm-tkt-stato[data-stato="in-carico"] { background:rgba(249,115,22,0.15); color:#c2410c; }
.dm-tkt-stato[data-stato="inviato"] { background:rgba(14,165,233,0.15); color:#0369a1; }
.dm-tkt-stato[data-stato="bozza"] { background:rgba(100,116,139,0.15); }
.dm-tkt-voce-corpo { margin:9px 0 0; font-size:13px; line-height:1.55;
  color:var(--text-dim,#64748b); white-space:pre-wrap; word-break:break-word; }
.dm-tkt-risposta { margin-top:10px; padding:10px 13px; border-radius:13px;
  background:rgba(14,165,233,0.10); font-size:13px; line-height:1.5;
  color:var(--text,#0f172a); white-space:pre-wrap; word-break:break-word; }
.dm-tkt-voce-pie { display:flex; gap:10px; align-items:center; flex-wrap:wrap;
  margin-top:9px; font-size:11px; color:var(--text-dim,#64748b); }
.dm-tkt-link { color:var(--accent,#0ea5e9); font-weight:700; text-decoration:none; }
.dm-tkt-link:hover { text-decoration:underline; }
.dm-tkt-tolgi { background:none; border:none; cursor:pointer; padding:0;
  color:var(--text-dim,#64748b); font-size:11px; font-weight:700;
  text-decoration:underline; }
.dm-tkt-vuoto { display:flex; flex-direction:column; align-items:center; gap:12px;
  padding:34px 14px; text-align:center; font-size:13px;
  color:var(--text-dim,#64748b); }
.dm-tkt-vuoto-ico { font-size:38px; opacity:.55; }
.dm-tkt-conto { display:flex; align-items:center; gap:10px; flex-wrap:wrap;
  justify-content:space-between; padding:10px 13px; border-radius:13px;
  background:var(--surface-3,#f1f5f9); color:var(--text-dim,#64748b);
  font-size:12px; line-height:1.45; }

/* Il cruscotto: i tre numeri e i filtri. */
.dm-tkt-kpi { margin-bottom:0; }
/* Due file: lo stato sopra, il tipo sotto. La seconda sta piu' vicina alla
   prima che all'elenco, cosi' si legge come una coppia e non come due cose
   che capitano di seguito. */
.dm-tkt-filtri { display:flex; gap:8px; flex-wrap:wrap; }
.dm-tkt-filtri + .dm-tkt-filtri { margin-top:6px; }
.dm-tkt-filtro { padding:7px 14px; border-radius:50px; cursor:pointer;
  border:1px solid var(--card-border,#e2e8f0); background:var(--surface-3,#f1f5f9);
  color:var(--text-dim,#64748b); font-size:12px; font-weight:700;
  display:inline-flex; align-items:center; gap:7px; }
.dm-tkt-filtro.attivo { background:var(--accent,#0ea5e9); color:#fff;
  border-color:transparent; }
/* Il conto: dentro il tasto, ma di peso minore del nome — e' un dato, non
   un'etichetta, e non deve rubare la lettura. */
.dm-tkt-quanti { font-size:11px; font-weight:800; opacity:.75;
  padding:1px 6px; border-radius:50px; background:rgba(100,116,139,.18); }
.dm-tkt-filtro.attivo .dm-tkt-quanti { background:rgba(255,255,255,.25); opacity:1; }

/* I segni sulla scheda, e il filo che si apre sotto. */
.dm-tkt-segno { font-size:11px; font-weight:800; padding:3px 8px; border-radius:9px;
  background:var(--surface-3,#f1f5f9); color:var(--text-dim,#64748b);
  white-space:nowrap; }
/* Il segno di «c'e' qualcosa da leggere» prende il colore d'accento: gli altri
   segni sono contorno — quanti allegati, chi ce l'ha in carico — e questo
   invece chiede di essere aperto. Alla pari con loro sarebbe stato l'unico che
   chiede qualcosa vestito come quelli che non chiedono niente. */
.dm-tkt-segno.nuovo { background:color-mix(in srgb, var(--accent,#38bdf8) 20%, transparent);
  color:var(--accent,#38bdf8); }
.dm-tkt-filo { display:flex; flex-direction:column; gap:10px; margin-top:11px; }
.dm-tkt-filo-attesa { padding:14px; text-align:center; font-size:12px;
  color:var(--text-dim,#64748b); }
.dm-tkt-commento { padding:11px 13px; border-radius:14px;
  background:var(--surface-3,#f1f5f9); }
.dm-tkt-commento.originale { background:transparent; padding:0; }
.dm-tkt-commento.mio { background:rgba(14,165,233,0.10); }
.dm-tkt-commento-testa { display:flex; gap:8px; align-items:center; flex-wrap:wrap;
  font-size:11px; color:var(--text-dim,#64748b); }
.dm-tkt-commento .dm-tkt-voce-corpo { margin-top:6px; }
.dm-tkt-allegati { display:flex; gap:10px; flex-wrap:wrap; margin-top:9px; }
.dm-tkt-allegato { display:flex; flex-direction:column; gap:5px; max-width:200px;
  padding:8px; border-radius:12px; border:1px solid var(--card-border,#e2e8f0);
  background:var(--card-bg,#fff); color:var(--text-dim,#64748b); font-size:11px;
  font-weight:700; text-decoration:none; }
.dm-tkt-allegato img { width:100%; max-height:150px; object-fit:cover;
  border-radius:8px; display:block; background:var(--surface-3,#f1f5f9); }
.dm-tkt-allegato span { word-break:break-word; }
.dm-tkt-allegato.solo-link, .dm-tkt-allegato.rotto { flex-direction:row;
  align-items:center; }

@media (max-width:560px) {
  #dm-tkt-modal .modal-card.dm-tkt-pannello { padding:14px 12px; }
  .dm-tkt-tipi { grid-template-columns:1fr; }
  .dm-tkt-tipo { flex-direction:row; text-align:left; gap:12px; }
  .dm-tkt-tipo-ico { width:26px; height:26px; }
  .dm-tkt-tipo-ds { display:none; }
  .dm-tkt-azioni .dm-tkt-btn { flex:1 1 auto; }
}
`;
function tesseraMarkup2() {
  const daInviare = state16.tickets.filter((ticket) => ticket.state === "bozza").length;
  const pallino = daInviare ? `<span class="dm-tkt-badge">${daInviare}</span>` : "";
  return `
    <div class="cfg-card-ico" style="--cc-rgb: 14,165,233;">🎫</div>
    <div class="cfg-card-txt">
      <div class="cfg-card-nm">${esc(t("Segnalazioni", "Reports"))}${pallino}</div>
      <div class="cfg-card-ds">${esc(
    t(
      "Segnala un difetto, proponi un'idea o chiedi aiuto senza uscire dalla plancia",
      "Report a bug, suggest an idea or ask for help without leaving the dashboard"
    )
  )}</div>
    </div>
    <div class="cfg-card-arrow">›</div>`;
}
function installaTessera2() {
  const griglia = doc?.querySelector?.("#page-config .cfg-grid");
  if (!griglia) return false;
  let tessera = doc.getElementById("dm-tkt-card");
  if (!tessera) {
    tessera = doc.createElement("div");
    tessera.className = "cfg-card dm-tkt-card";
    tessera.id = "dm-tkt-card";
    tessera.addEventListener("click", () => apri2());
    griglia.append(tessera);
  }
  tessera.innerHTML = tesseraMarkup2();
  return true;
}
function finestra2() {
  let modale = doc?.getElementById?.("dm-tkt-modal");
  if (modale) return modale;
  if (!doc?.body) return null;
  modale = doc.createElement("div");
  modale.className = "modal-wrapper";
  modale.id = "dm-tkt-modal";
  modale.innerHTML = `
    <div class="modal-card dm-tkt-pannello" role="dialog" aria-modal="true"
         aria-labelledby="dm-tkt-titolo">
      <div class="cfg-hero dm-tkt-hero">
        <div class="cfg-hero-ico" aria-hidden="true">🎫</div>
        <div class="cfg-hero-txt">
          <div class="cfg-hero-title" id="dm-tkt-titolo"
               data-dm-tkt="titolo"></div>
          <div class="cfg-hero-sub" data-dm-tkt="sottotitolo"></div>
        </div>
        <button class="ev-waw-close" type="button" data-dm-tkt="chiudi"></button>
      </div>
      <div class="dm-tkt-body" data-dm-tkt="corpo"></div>
    </div>`;
  modale.addEventListener("click", (event) => {
    if (event.target === modale) chiudi2();
  });
  modale.querySelector('[data-dm-tkt="chiudi"]')?.addEventListener("click", () => chiudi2());
  doc.body.append(modale);
  return modale;
}
function apri2(dove = "") {
  const modale = finestra2();
  if (!modale) return;
  state16.avviso = "";
  if (dove === "mie" || dove === "nuova") state16.tab = dove;
  modale.classList.add("show");
  disegna2();
  ricarica2();
  sincronizza({ zitta: true });
}
function chiudi2() {
  fermaAttesa();
  state16.auth = null;
  state16.appena = null;
  doc?.getElementById?.("dm-tkt-modal")?.classList.remove("show");
}
var CODA_FRESCA = 10 * 60 * 1e3;
function battitoDellaCoda() {
  fermaBattito();
  state16.codaTimer = root.setInterval?.(async () => {
    if (!state16.console || doc?.hidden) return;
    await caricaCoda2({ zitta: true });
    root.dispatchEvent?.(new CustomEvent("dashboardmodern:segnalazioni-coda"));
  }, CODA_FRESCA);
}
function fermaBattito() {
  if (state16.codaTimer) root.clearInterval?.(state16.codaTimer);
  state16.codaTimer = 0;
}
var GIORNI_VECCHIA = 30;
var TIPI_NOTI = ["bug", "feature", "assistenza"];
function giornoDi(istante) {
  const quando2 = new Date(istante);
  if (!Number.isFinite(quando2.getTime())) return "";
  const mese = String(quando2.getMonth() + 1).padStart(2, "0");
  const giorno = String(quando2.getDate()).padStart(2, "0");
  return `${quando2.getFullYear()}-${mese}-${giorno}`;
}
function sommarioConsole() {
  if (!state16.console || !Array.isArray(state16.queue)) return null;
  const daLavorare = state16.queue.filter((ticket) => !CHIUSA.includes(clean(ticket.state)));
  const perTipo = (tipo) => daLavorare.filter((ticket) => clean(ticket.type) === tipo).length;
  const adesso = Date.now();
  const oggi = giornoDi(adesso);
  const nate = (ticket) => Date.parse(clean(ticket.created_at));
  const limite = adesso - GIORNI_VECCHIA * 864e5;
  const diOggi = state16.queue.filter((ticket) => {
    const quando2 = nate(ticket);
    return Number.isFinite(quando2) && giornoDi(quando2) === oggi;
  });
  return {
    /* Chi non porta la data non si conta ne' fra le nuove di oggi ne' fra le
     * ferme: non sapere quando e' nata non la rende vecchia. */
    oggi: diOggi.length,
    /* Di che genere sono quelle di oggi. Sapere che ne sono arrivate due non
     * dice se la giornata e' andata storta o se qualcuno ha avuto due idee:
     * un difetto e un'idea chiedono cose diverse a chi legge. */
    oggiPerTipo: {
      bug: diOggi.filter((ticket) => clean(ticket.type) === "bug").length,
      feature: diOggi.filter((ticket) => clean(ticket.type) === "feature").length,
      assistenza: diOggi.filter((ticket) => clean(ticket.type) === "assistenza").length,
      /* Le arrivate oggi senza tipo hanno un posto anche loro. Sommare i tre
       * generi e fermarsi li' vorrebbe dire dire «oggi niente» in una giornata
       * in cui sono arrivate due issue aperte a mano su GitHub, che un tipo
       * non ce l'hanno: il conto grande direbbe due e l'elenco sotto zero. */
      senza: diOggi.filter((ticket) => !TIPI_NOTI.includes(clean(ticket.type))).length
    },
    vecchie: daLavorare.filter((ticket) => {
      const quando2 = nate(ticket);
      return Number.isFinite(quando2) && quando2 < limite;
    }).length,
    quante: daLavorare.length,
    nuove: daLavorare.filter((ticket) => clean(ticket.state) === "inviato").length,
    inLavorazione: daLavorare.filter((ticket) => clean(ticket.state) === "in-carico").length,
    chiuse: state16.queue.length - daLavorare.length,
    bug: perTipo("bug"),
    feature: perTipo("feature"),
    assistenza: perTipo("assistenza"),
    /* Chi ha scritto e nessuno ha ancora letto. E' l'unica riga del sommario
     * che non si ricava dalla coda: la coda dice quante segnalazioni ci sono,
     * non se sotto una di quelle e' comparso un messaggio da ieri sera. Quello
     * lo sa il campanello, e lo tiene lui.
     *
     * Conversazioni, non messaggi: chi guarda vuole sapere quante porte ha da
     * aprire, non quante frasi ci sono dietro. Quante siano lo dice il filo. */
    nonLetti: state16.nonLetti.length,
    /* La piu' vecchia fra le ferme, per numero: la finestra in Home la nomina. */
    piuVecchia: (() => {
      const ferme = daLavorare.map((ticket) => ({ numero: Number(ticket.number) || 0, quando: nate(ticket) })).filter((voce) => voce.numero && Number.isFinite(voce.quando) && voce.quando < limite).sort((a, b) => a.quando - b.quando);
      return ferme[0]?.numero || 0;
    })(),
    conversazioni: state16.nonLetti.map((voce) => {
      const ticket = state16.queue.find(
        (una) => (Number(una?.number) || 0) === (Number(voce?.number) || 0)
      );
      return {
        number: Number(voce?.number) || 0,
        title: clean(voce?.title),
        messages: Number(voce?.messages) || 1,
        opened: Boolean(voce?.opened),
        autore: clean(ticket?.author),
        stato: clean(ticket?.state)
      };
    })
  };
}
async function ricarica2() {
  try {
    const risposta = await chiedi2(WS_LIST);
    state16.tickets = Array.isArray(risposta?.tickets) ? risposta.tickets : [];
    state16.delivery = Boolean(risposta?.delivery);
    state16.console = Boolean(risposta?.console);
    if (risposta?.account) state16.account = risposta.account;
    sistemaIlCruscotto();
    if (state16.console) {
      await caricaCoda2({ zitta: true });
      root.dispatchEvent?.(new CustomEvent("dashboardmodern:segnalazioni-coda"));
      if (!state16.codaTimer) battitoDellaCoda();
    }
  } catch (_error) {
  }
  installaTessera2();
  disegna2();
}
function schede() {
  const voci = [
    ["nuova", t("Nuova", "New")],
    ["mie", t("Le mie", "Mine")]
  ];
  return `<div class="dm-tkt-tabs">${voci.map(
    ([id, nome]) => `<button type="button" class="dm-tkt-tab${state16.tab === id ? " attiva" : ""}" data-dm-tab="${id}">${esc(nome)}</button>`
  ).join("")}</div>`;
}
function avvisoMarkup2() {
  if (!state16.avviso) return "";
  const male = state16.avviso.startsWith("!");
  return `<div class="dm-tkt-avviso${male ? " male" : ""}">${esc(
    male ? state16.avviso.slice(1) : state16.avviso
  )}</div>`;
}
function moduloMarkup() {
  const scelto = tipoAttivo();
  const tipi = TIPI.map(
    (tipo) => `
      <button type="button" class="dm-tkt-tipo${state16.tipo === tipo.id ? " attivo" : ""}" data-dm-tipo="${tipo.id}" style="--tk-rgb:${tipo.rgb};"
        aria-pressed="${state16.tipo === tipo.id}">
        <span class="dm-tkt-tipo-ico">${disegnoDelCatalogo(tipo.disegno, 30)}</span>
        <span class="dm-tkt-tipo-nm">${esc(tipo.nome())}</span>
        <span class="dm-tkt-tipo-ds">${esc(tipo.che())}</span>
      </button>`
  ).join("");
  const nonConfigurato = state16.delivery ? "" : `<div class="dm-tkt-nota"><span class="dm-tkt-nota-ico" aria-hidden="true">💤</span><span>${esc(
    t(
      "L'invio non e' configurato su questa plancia: la segnalazione resta qui e partira' da sola quando lo sara'.",
      "Sending is not configured on this dashboard: the report stays here and will be sent on its own once it is."
    )
  )}</span></div>`;
  return `
    ${nonConfigurato}
    <div class="dm-tkt-passo">${esc(t("1 · Di che si tratta", "1 · What is it about"))}</div>
    <div class="dm-tkt-tipi">${tipi}</div>
    ${tendineMarkup()}
    <div class="dm-tkt-passo">${esc(t("3 · Raccontalo", "3 · Tell it"))}</div>
    <div class="dm-tkt-campo">
      <label for="dm-tkt-campo-titolo">${esc(t("Titolo", "Title"))}</label>
      <input id="dm-tkt-campo-titolo" type="text" maxlength="${MAX_TITOLO}"
        autocomplete="off" placeholder="${esc(scelto.titolo())}"
        value="${esc(state16.bozza.title)}">
    </div>
    <div class="dm-tkt-campo">
      <label for="dm-tkt-corpo">${esc(t("Descrizione", "Description"))}</label>
      <textarea id="dm-tkt-corpo" maxlength="${MAX_CORPO}"
        placeholder="${esc(scelto.corpo())}">${esc(state16.bozza.body)}</textarea>
      <div class="dm-tkt-conta" data-dm-tkt="conta">${state16.bozza.body.length} / ${MAX_CORPO}</div>
    </div>
    <div class="dm-tkt-passo">${esc(t("4 · Cosa parte", "4 · What gets sent"))}</div>
    <details class="dm-tkt-diag">
      <summary>${esc(
    t("Le cose che la plancia sa gia'", "The things the dashboard already knows")
  )}</summary>
      <dl data-dm-tkt="diag"></dl>
    </details>
    <div class="dm-tkt-nota">
      <span class="dm-tkt-nota-ico" aria-hidden="true">📎</span>
      <span>${esc(
    t(
      "Foto e video si aggiungono dopo, sulla pagina della segnalazione: te lo ricorda lei appena l'hai spedita.",
      "Photos and videos are added afterwards, on the report page: it reminds you as soon as you have sent it."
    )
  )}</span>
    </div>
    <div class="dm-tkt-pubblica">
      <span class="dm-tkt-pubblica-ico" aria-hidden="true">🌍</span>
      <span>${esc(
    t(
      "La segnalazione diventa una pagina pubblica su github.com, aperta a tuo nome: chiunque potra' leggerla. La risposta arriva qui, sotto la discussione.",
      "The report becomes a public page on github.com, opened under your name: anyone will be able to read it. The reply comes back here, under the discussion."
    )
  )}</span>
    </div>
    <div class="dm-tkt-azioni">
      <button type="button" class="dm-tkt-btn" data-dm-tkt="invia" ${state16.busy ? "disabled" : ""}>${esc(state16.busy ? t("Invio…", "Sending…") : t("Invia", "Send"))}</button>
    </div>`;
}
function nomeDellaParte(id) {
  const voci = {
    dati: t("I dati che mostra", "The data it shows"),
    disegno: t("Com'è disegnata", "How it looks"),
    comando: t("Un comando che non risponde", "A control that does not respond"),
    configurazione: t("La sua configurazione", "Its settings"),
    lentezza: t("È lenta o scalda la macchina", "It is slow or it heats the machine"),
    tessere: t("Le tessere", "The widgets"),
    persone: t("Le persone", "The people"),
    azioni: t("Le azioni rapide", "The quick actions"),
    meteo: t("Il meteo e il radar", "The weather and the radar"),
    flussi: t("I flussi e le bolle", "The flows and the bubbles"),
    report: t("Il report e i periodi", "The report and the periods"),
    carichi: t("I carichi", "The loads"),
    costi: t("I costi e le tariffe", "The costs and the tariffs"),
    foto: t("La foto dell'auto", "The car photo"),
    ricarica: t("La ricarica e il target", "The charge and the target"),
    colonnina: t("La colonnina e evcc", "The wallbox and evcc"),
    gomme: t("Le gomme e le letture", "The tyres and the readings"),
    temperature: t("Le temperature", "The temperatures"),
    comandi: t("I comandi in più", "The extra commands"),
    programmi: t("I programmi", "The schedules"),
    apertura: t("Aprire e chiudere", "Opening and closing"),
    soglie: t("Le soglie e l'umidità", "The thresholds and the humidity"),
    verso: t("Il verso invertito", "The inverted direction"),
    accensione: t("Accendere e spegnere", "Turning them on and off"),
    colori: t("I colori e la luminosità", "The colours and the brightness"),
    gruppi: t("I gruppi", "The groups"),
    allarme: t("L'allarme", "The alarm"),
    telecamere: t("Le telecamere", "The cameras"),
    porte: t("Le porte e le finestre", "The doors and the windows"),
    programma: t("Il programma in corso", "The running programme"),
    consumi: t("I consumi", "The consumption"),
    terreno: t("L'umidità del terreno", "The soil moisture"),
    zone: t("Le zone", "The zones"),
    filtrazione: t("La filtrazione", "The filtration"),
    valori: t("Il pH e il cloro", "The pH and the chlorine"),
    fonti: t("Le fonti", "The sources"),
    livelli: t("I livelli e gli avvisi", "The levels and the warnings"),
    eventi: t("Gli eventi", "The events"),
    liste: t("Le liste delle cose da fare", "The to-do lists"),
    pulizia: t("La pulizia", "The cleaning"),
    stanze: t("Le stanze e le mappe", "The rooms and the maps"),
    squadre: t("Le squadre seguite", "The teams you follow"),
    partite: t("Le partite e i risultati", "The matches and the results"),
    classifiche: t("Le classifiche", "The standings"),
    ciotola: t("La ciotola e il cibo", "The bowl and the food"),
    lettiera: t("La lettiera", "The litter box"),
    acqua: t("La fontanella", "The water fountain"),
    risorse: t("Processore, memoria e disco", "CPU, memory and disk"),
    rete: t("La rete e il ping", "The network and the ping"),
    entita: t("L'editor delle entità", "The entity editor"),
    sezioni: t("Quali sezioni si vedono", "Which sections are visible"),
    aspetto: t("Il tema e la barra", "The theme and the bar"),
    [ALTRO]: t("Altro", "Something else")
  };
  return voci[clean(id)] || clean(id);
}
function sezioniDellaBarra() {
  const attiva = paginaAttiva();
  const spente = readJson("cd_sections", {}) || {};
  const voci = [...doc?.querySelectorAll?.(".tab[data-tab]") || []].filter((tab) => {
    const id = clean(tab.dataset.tab);
    const barra = tab.closest?.("nav");
    return voceDaOffrire({
      attiva: id === attiva,
      vista: tab.offsetParent !== null,
      piena: contenutoNoto(id),
      spenta: spente?.[id] === false,
      /* La barra e' fissa: il suo `offsetParent` e' sempre vuoto. Se si
       * vede lo dicono i suoi rettangoli. */
      barraNascosta: Boolean(barra) && !barra.getClientRects?.().length,
      nascosta: root.getComputedStyle?.(tab)?.display === "none"
    });
  }).map((tab) => ({
    id: tab.dataset.tab,
    nome: clean(tab.textContent)
  }));
  return sezioniOfferte(voci);
}
function tendineMarkup() {
  const sezioni = sezioniDellaBarra();
  if (!sezioni.length) return "";
  if (!state16.bozza.sezione && sezioni.some((voce) => voce.id === paginaAttiva()))
    state16.bozza.sezione = paginaAttiva();
  const scelta = clean(state16.bozza.sezione);
  const parte = parteValida(scelta, state16.bozza.funzione) ? clean(state16.bozza.funzione) : "";
  const opzioniSezione = [
    `<option value="">${esc(t("Non lo so", "I do not know"))}</option>`,
    ...sezioni.map(
      (voce) => `<option value="${esc(voce.id)}"${voce.id === scelta ? " selected" : ""}>${esc(voce.nome)}</option>`
    )
  ].join("");
  const opzioniParte = [
    `<option value="">${esc(t("Non lo so", "I do not know"))}</option>`,
    ...partiDellaSezione(scelta).map(
      (id) => `<option value="${esc(id)}"${id === parte ? " selected" : ""}>${esc(nomeDellaParte(id))}</option>`
    )
  ].join("");
  return `
    <div class="dm-tkt-passo">${esc(t("2 · Dove succede", "2 · Where it happens"))}</div>
    <div class="dm-tkt-dove">
      <div class="dm-tkt-campo">
        <label for="dm-tkt-sezione">${esc(t("Sezione", "Section"))}</label>
        <select id="dm-tkt-sezione" data-dm-tkt-dove="sezione">${opzioniSezione}</select>
      </div>
      <div class="dm-tkt-campo">
        <label for="dm-tkt-funzione">${esc(t("Cosa", "What"))}</label>
        <select id="dm-tkt-funzione" data-dm-tkt-dove="funzione">${opzioniParte}</select>
      </div>
    </div>`;
}
function statoMarkup(stato) {
  const voce = STATI[stato] || STATI.bozza;
  return `<span class="dm-tkt-stato" data-stato="${esc(stato)}">${voce.icona} ${esc(voce.nome())}</span>`;
}
function mioCampoMarkup(numero5) {
  if (!numero5 || !state16.fili[numero5]) return "";
  if (!state16.account.connected) {
    return `<div class="dm-tkt-filo-attesa">${esc(
      t(
        "Collega GitHub per scrivere sotto questa segnalazione.",
        "Connect GitHub to write under this report."
      )
    )}</div>`;
  }
  return `
    <div class="dm-tkt-campo">
      <textarea id="dm-tkt-mio-${numero5}" rows="3" placeholder="${esc(
    t(
      "Scrivi qui: il messaggio finisce sotto la segnalazione, a nome tuo.",
      "Write here: the message goes under the report, under your name."
    )
  )}"></textarea>
    </div>
    <div class="dm-tkt-azioni">
      <button type="button" class="dm-tkt-btn" data-dm-scrivi="${numero5}"
        data-dm-serve-testo="${numero5}" data-dm-campo="dm-tkt-mio-${numero5}" disabled>${esc(
    t("Manda il messaggio", "Send the message")
  )}</button>
    </div>`;
}
function voceMarkup(ticket) {
  const tipo = TIPI.find((voce) => voce.id === ticket.type) || TIPI[0];
  const data = ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : "";
  const risposta = ticket.reply ? `<div class="dm-tkt-risposta">${esc(ticket.reply)}</div>` : "";
  const errore = ticket.delivery_error ? `<div class="dm-tkt-voce-pie">⚠︎ ${esc(ticket.delivery_error)}</div>` : "";
  const numero5 = Number(ticket.remote_id) || 0;
  const aperto = Boolean(state16.fili[numero5] || state16.filiInCorso[numero5]);
  const issue = numero5 ? `<button type="button" class="dm-tkt-tolgi" data-dm-filo="${numero5}"
         aria-expanded="${aperto}">${esc(
    aperto ? t("Nascondi tutto", "Hide everything") : t("Vedi la discussione", "See the discussion")
  )}</button>
       <a class="dm-tkt-link" href="${esc(
    clean(ticket.issue_url)
  )}" target="_blank" rel="noreferrer noopener">${esc(
    t("Apri su GitHub", "Open on GitHub")
  )}</a>` : "";
  return `
    <div class="dm-tkt-voce">
      <div class="dm-tkt-voce-testa">
        <span class="dm-tkt-voce-ico">${disegnoDelCatalogo(tipo.disegno, 22)}</span>
        <span class="dm-tkt-voce-tit">${esc(ticket.title)}</span>
        ${nonLetto(numero5) ? `<span class="dm-tkt-segno nuovo" title="${esc(
    t("Messaggi nuovi", "New messages")
  )}">🔵 ${esc(t("risposta", "reply"))}</span>` : ""}
        ${statoMarkup(ticket.state)}
      </div>
      ${aperto ? `${filoMarkup2(numero5)}${mioCampoMarkup(numero5)}` : `<p class="dm-tkt-voce-corpo">${esc(ticket.body)}</p>${diagnosticaMarkup(
    ticket.diagnostics
  )}${risposta}`}
      ${errore}
      <div class="dm-tkt-voce-pie">
        <span>${esc(data)}</span>
        ${issue}
        <button type="button" class="dm-tkt-tolgi" data-dm-tolgi="${esc(
    ticket.id
  )}">${esc(t("Elimina", "Delete"))}</button>
      </div>
    </div>`;
}
function appenaApertaMarkup(appena = state16.appena) {
  if (!appena) return "";
  const numero5 = appena.numero ? `#${esc(appena.numero)}` : "";
  return `
    <div class="dm-tkt-aperta">
      <div class="dm-tkt-aperta-testa">
        <span class="dm-tkt-aperta-ico" aria-hidden="true">✅</span>
        <span><b>${esc(t("Segnalazione aperta", "Report opened"))}</b> ${numero5}</span>
      </div>
      <div class="dm-tkt-aperta-testo">${esc(
    t(
      "Una foto o un video valgono dieci righe di descrizione. Aprila su GitHub e trascinali nel riquadro della risposta: da qui non si possono spedire, GitHub non lo permette a nessun programma.",
      "A photo or a video is worth ten lines of description. Open it on GitHub and drag them into the reply box: they cannot be sent from here, GitHub allows no program to do that."
    )
  )}</div>
      <div class="dm-tkt-azioni">
        <button type="button" class="dm-tkt-btn chiaro" data-dm-tkt="congeda">${esc(
    t("Va bene cosi'", "It is fine as it is")
  )}</button>
        <a class="dm-tkt-btn" href="${esc(appena.url)}"
           target="_blank" rel="noreferrer noopener">${esc(
    t("Aggiungi foto o video", "Add a photo or a video")
  )}</a>
      </div>
    </div>`;
}
function elencoMarkup() {
  if (!state16.tickets.length) {
    return `
      <div class="dm-tkt-vuoto">
        <div class="dm-tkt-vuoto-ico" aria-hidden="true">🎫</div>
        <div>${esc(
      t("Non hai ancora aperto nessuna segnalazione.", "You have not opened any report yet.")
    )}</div>
        <button type="button" class="dm-tkt-btn" data-dm-tab="nuova">${esc(
      t("Aprine una", "Open one")
    )}</button>
      </div>
      ${contoMarkup()}`;
  }
  const statiColConto = FILTRI_STATO.map((filtro) => ({
    ...filtro,
    quante: perStato(state16.tickets, filtro.id).length
  }));
  const mie = perStato(state16.tickets, state16.filtroMie);
  return `
    ${appenaApertaMarkup()}
    ${filaMarkup(statiColConto, state16.filtroMie, "data-dm-filtro-mie")}
    <div class="dm-tkt-elenco">${mie.length ? mie.map(voceMarkup).join("") : `<div class="dm-tkt-vuoto"><div>${esc(t("Nessuna segnalazione in questo stato.", "No report in this state."))}</div></div>`}</div>
    ${contoMarkup()}
    <div class="dm-tkt-azioni">
      <button type="button" class="dm-tkt-btn chiaro" data-dm-tkt="aggiorna" ${state16.busy ? "disabled" : ""}>${esc(t("Aggiorna", "Refresh"))}</button>
    </div>`;
}
var FILTRI_STATO_ID = Object.freeze(["aperte", "in-carico", "chiuse", "tutte"]);
var FILTRI_TIPO_ID = Object.freeze(["", "bug", "feature", "assistenza"]);
var FILTRI_STATO = [
  /* Gli stessi nomi delle cifre grandi qui sopra, apposta: premere «Da
   * lavorare» mostra esattamente quelle contate li'. */
  { id: "aperte", nome: () => t("Da lavorare", "To work on") },
  { id: "in-carico", nome: () => t("In lavorazione", "Being worked on") },
  { id: "chiuse", nome: () => t("Chiuse", "Closed") },
  { id: "tutte", nome: () => t("Tutte", "All") }
];
var FILTRI_TIPO = [
  { id: "", nome: () => t("Ogni tipo", "Any type") },
  { id: "bug", nome: () => t("Difetti", "Bugs") },
  { id: "feature", nome: () => t("Idee", "Ideas") },
  { id: "assistenza", nome: () => t("Aiuto", "Help") }
];
var TIPO_IGNOTO = {
  id: "",
  icona: "•",
  rgb: "113,113,122",
  nome: () => t("Senza tipo", "Untyped")
};
function tipoInCoda(id) {
  return TIPI.find((voce) => voce.id === id) || TIPO_IGNOTO;
}
function contaColonne(coda) {
  return COLONNE.map((colonna) => ({
    ...colonna,
    quante: coda.filter((ticket) => colonna.tiene(clean(ticket.state))).length
  }));
}
function colonneMarkup(coda) {
  return `<div class="ed-kpi-banner dm-tkt-kpi">${contaColonne(coda).map(
    (colonna) => `
        <div class="ed-kpi-item" style="--kpi-rgb:${colonna.rgb};">
          <div class="ed-kpi-icon" aria-hidden="true">${disegnoDelCatalogo(colonna.disegno, 26)}</div>
          <div class="ed-kpi-val">${colonna.quante}</div>
          <div class="ed-kpi-label">${esc(colonna.nome())}</div>
        </div>`
  ).join("")}</div>`;
}
var CHIUSA = ["risolto", "chiuso"];
function bucketDelloStato(ticket = {}) {
  const stato = clean(ticket.state);
  if (CHIUSA.includes(stato)) return "chiuse";
  return stato === "in-carico" ? "in-carico" : "aperte";
}
function perStato(coda, filtro) {
  const voluto = filtro === "nuove" ? "aperte" : clean(filtro);
  if (!["aperte", "in-carico", "chiuse"].includes(voluto)) return coda;
  return coda.filter((ticket) => bucketDelloStato(ticket) === voluto);
}
function filaMarkup(voci, scelto, attributo) {
  return `<div class="dm-tkt-filtri">${voci.map((filtro) => {
    const attivo = scelto === filtro.id;
    const conto = Number.isFinite(filtro.quante) ? `<span class="dm-tkt-quanti">${filtro.quante}</span>` : "";
    return `<button type="button" class="dm-tkt-filtro${attivo ? " attivo" : ""}"
        ${attributo}="${filtro.id}" aria-pressed="${attivo}">${esc(
      filtro.nome()
    )}${conto}</button>`;
  }).join("")}</div>`;
}
function filtriMarkup(coda) {
  const dentroLoStato = perStato(coda, state16.filtro);
  const conIlConto = FILTRI_TIPO.map((filtro) => ({
    ...filtro,
    quante: filtro.id ? dentroLoStato.filter((ticket) => clean(ticket.type) === filtro.id).length : dentroLoStato.length
  }));
  return filaMarkup(FILTRI_STATO, state16.filtro, "data-dm-filtro") + filaMarkup(conIlConto, state16.tipoCoda, "data-dm-tipo-coda");
}
function filtra(coda, filtro = state16.filtro, tipo = state16.tipoCoda) {
  const perLoStato = perStato(coda, filtro);
  if (!tipo) return perLoStato;
  return perLoStato.filter((ticket) => clean(ticket.type) === tipo);
}
function quandoMarkup(ticket) {
  const numero5 = Number(ticket.number) || 0;
  const chi = clean(ticket.author);
  return `#${numero5}${chi ? ` · ${esc(chi)}` : ""}`;
}
function segniMarkup(ticket) {
  const allegati = Number(ticket.attachments) || 0;
  const commenti = Number(ticket.comments) || 0;
  const segni = [];
  if (allegati) {
    segni.push(
      `<span class="dm-tkt-segno" title="${esc(
        t("Allegati", "Attachments")
      )}">📎 ${allegati}</span>`
    );
  }
  if (commenti) {
    segni.push(
      `<span class="dm-tkt-segno" title="${esc(t("Commenti", "Comments"))}">💬 ${commenti}</span>`
    );
  }
  if (nonLetto(ticket.number)) {
    segni.push(
      `<span class="dm-tkt-segno nuovo" title="${esc(
        t("Messaggi nuovi", "New messages")
      )}">🔵 ${esc(t("nuovo", "new"))}</span>`
    );
  }
  const incaricati = Array.isArray(ticket.assignees) ? ticket.assignees.map(clean) : [];
  if (incaricati.length) {
    segni.push(
      `<span class="dm-tkt-segno" title="${esc(t("Presa in carico", "Taken"))}">🙋 ${esc(
        incaricati.join(", ")
      )}</span>`
    );
  }
  return segni.join("");
}
function allegatiMarkup(allegati) {
  if (!Array.isArray(allegati) || !allegati.length) return "";
  return `<div class="dm-tkt-allegati">${allegati.map((allegato) => {
    const url = clean(allegato?.url);
    if (!url.startsWith("https://")) return "";
    const nome = clean(allegato?.name);
    if (allegato?.kind === "image") {
      return `
          <a class="dm-tkt-allegato" href="${esc(url)}"
             target="_blank" rel="noreferrer noopener">
            <img src="${esc(url)}" alt="${esc(nome || t("Allegato", "Attachment"))}"
                 loading="lazy"
                 onerror="const p=this.parentElement;this.remove();p&&p.classList.add('rotto')">
            <span>${esc(nome || t("Apri l'immagine", "Open the image"))}</span>
          </a>`;
    }
    return `
        <a class="dm-tkt-allegato solo-link" href="${esc(url)}"
           target="_blank" rel="noreferrer noopener">
          <span>🎬 ${esc(nome || t("Apri l'allegato", "Open the attachment"))}</span>
        </a>`;
  }).join("")}</div>`;
}
function quandoLeggibile(iso) {
  const quando2 = Date.parse(clean(iso));
  return Number.isFinite(quando2) ? new Date(quando2).toLocaleString() : "";
}
function filoMarkup2(numero5) {
  if (state16.filiInCorso[numero5]) {
    return `<div class="dm-tkt-filo-attesa">${esc(
      t("Leggo la segnalazione…", "Reading the report…")
    )}</div>`;
  }
  const filo = state16.fili[numero5];
  if (!filo) return "";
  const commenti = Array.isArray(filo.comments) ? filo.comments : [];
  const corpo2 = `
    <div class="dm-tkt-commento originale">
      <div class="dm-tkt-commento-testa">${esc(
    t("Il testo della segnalazione", "The text of the report")
  )}</div>
      <p class="dm-tkt-voce-corpo">${esc(clean(filo.body))}</p>
      ${diagnosticaMarkup(filo.diagnostics)}
      ${allegatiMarkup(filo.attachments)}
    </div>`;
  const filaCommenti = commenti.length ? commenti.map(
    (commento) => `
            <div class="dm-tkt-commento${commento.maintainer ? " mio" : ""}">
              <div class="dm-tkt-commento-testa">
                <b>${esc(clean(commento.author))}</b>
                ${commento.maintainer ? `<span class="dm-tkt-segno">${esc(
      /* «tu» solo a chi tiene la repository. Da quando il
       * filo lo legge anche chi ha segnalato, quella
       * pastiglia gli diceva che la risposta del manutentore
       * l'aveva scritta lui. */
      state16.console ? t("tu", "you") : t("manutentore", "maintainer")
    )}</span>` : ""}
                <span>${esc(quandoLeggibile(commento.at))}</span>
              </div>
              <p class="dm-tkt-voce-corpo">${esc(clean(commento.body))}</p>
              ${allegatiMarkup(commento.attachments)}
            </div>`
  ).join("") : `<div class="dm-tkt-filo-attesa">${esc(
    t("Nessuno ha ancora scritto niente.", "Nobody has written anything yet.")
  )}</div>`;
  return `<div class="dm-tkt-filo">${corpo2}${filaCommenti}</div>`;
}
function provenienzaMarkup(ticket) {
  if (clean(ticket.origin) === "plancia") {
    return `<span class="dm-tkt-segno" title="${esc(
      t(
        "Arrivata da una dashboard: la risposta le torna dentro",
        "Came from a dashboard: the reply goes back into it"
      )
    )}">🏠 ${esc(t("dalla plancia", "from a dashboard"))}</span>`;
  }
  return `<span class="dm-tkt-segno" title="${esc(
    t(
      "Aperta direttamente su GitHub: la risposta resta li'",
      "Opened directly on GitHub: the reply stays there"
    )
  )}">🐙 ${esc(t("da GitHub", "from GitHub"))}</span>`;
}
function invitoRisposta(ticket) {
  if (clean(ticket.origin) === "plancia") {
    return t(
      "La risposta finisce sotto la segnalazione, e chi l'ha aperta la trova nella sua plancia.",
      "The reply goes under the report, and whoever opened it finds it in their own dashboard."
    );
  }
  return t(
    "La risposta finisce sotto la segnalazione, su GitHub: chi l'ha aperta la legge li'.",
    "The reply goes under the report, on GitHub: whoever opened it reads it there."
  );
}
var VERSIONI = [
  ["integration_version", "DM"],
  ["ha_version", "HA"]
];
function nomeDelBrowser(agente) {
  const teste = [
    [/edg\/([\d.]+)/i, "Edge"],
    [/opr\/([\d.]+)/i, "Opera"],
    [/firefox\/([\d.]+)/i, "Firefox"],
    [/chrome\/([\d.]+)/i, "Chrome"],
    [/version\/([\d.]+).*safari/i, "Safari"]
  ];
  for (const [forma, nome] of teste) {
    const trovato = forma.exec(agente);
    if (trovato) return `${nome} ${String(trovato[1]).split(".")[0]}`;
  }
  return "";
}
function diagnosticaMarkup(diagnostica2) {
  if (!diagnostica2 || typeof diagnostica2 !== "object") return "";
  const preso = /* @__PURE__ */ new Set();
  const forti = VERSIONI.filter(([chiave]) => clean(diagnostica2[chiave])).map(([chiave, breve]) => {
    preso.add(chiave);
    return `<span class="dm-tkt-versione"><b>${esc(breve)}</b>${esc(
      clean(diagnostica2[chiave])
    )}</span>`;
  });
  const deboli = [];
  for (const [chiave, valore] of Object.entries(diagnostica2)) {
    if (preso.has(chiave)) continue;
    const testo = clean(valore);
    if (!testo) continue;
    const corto = chiave === "user_agent" ? nomeDelBrowser(testo) : testo;
    if (corto) deboli.push(`<span class="dm-tkt-dato">${esc(corto)}</span>`);
  }
  if (!forti.length && !deboli.length) return "";
  return `<div class="dm-tkt-scheda">${forti.join("")}${deboli.join("")}</div>`;
}
function codaVoceMarkup(ticket) {
  const numero5 = Number(ticket.number) || 0;
  const tipo = tipoInCoda(clean(ticket.type));
  const chiusa = CHIUSA.includes(clean(ticket.state));
  const aperto = Boolean(state16.fili[numero5] || state16.filiInCorso[numero5]);
  const scrive = ` data-dm-serve-testo="${numero5}" disabled`;
  const incaricati = Array.isArray(ticket.assignees) ? ticket.assignees.map(clean) : [];
  const presa = incaricati.length > 0;
  const carico = chiusa ? "" : `<button type="button" class="dm-tkt-btn${presa ? "" : " chiaro"}"
          data-dm-carico="${numero5}" data-dm-prendi="${presa ? "" : "1"}"
          aria-pressed="${presa}" title="${esc(
    presa ? `${t("In carico a", "Taken by")} ${incaricati.join(", ")}` : t(
      "Assegna la segnalazione a te su GitHub",
      "Assign the report to yourself on GitHub"
    )
  )}">${esc(
    presa ? t("Lascia", "Release") : t("Prendo in carico", "I'll take it")
  )}</button>`;
  const azioni = chiusa ? `<button type="button" class="dm-tkt-btn chiaro"
         data-dm-rispondi="${numero5}" data-dm-chiudi=""${scrive}>${esc(
    t("Aggiungi una risposta", "Add a reply")
  )}</button>` : `
      <button type="button" class="dm-tkt-btn chiaro"
        data-dm-rispondi="${numero5}" data-dm-chiudi=""${scrive}>${esc(
    t("Rispondi", "Reply")
  )}</button>
      <button type="button" class="dm-tkt-btn"
        data-dm-rispondi="${numero5}" data-dm-chiudi="risolto"${scrive}>${esc(
    t("Rispondi e risolvi", "Reply and solve")
  )}</button>
      <button type="button" class="dm-tkt-btn chiaro"
        data-dm-rispondi="${numero5}" data-dm-chiudi="risolto">${esc(t("Risolvi", "Solve"))}</button>
      <button type="button" class="dm-tkt-btn chiaro"
        data-dm-rispondi="${numero5}" data-dm-chiudi="chiuso">${esc(
    t("Archivia", "Archive")
  )}</button>`;
  return `
    <div class="dm-tkt-voce dm-tkt-lavoro" style="--tk-rgb:${tipo.rgb};">
      <div class="dm-tkt-voce-testa">
        <span class="dm-tkt-tipo-pill" role="img" aria-label="${esc(
    tipo.nome()
  )}" title="${esc(tipo.nome())}">${disegnoDelCatalogo(tipo.disegno, 22)}</span>
        <span class="dm-tkt-voce-tit">${esc(clean(ticket.title))}</span>
        ${segniMarkup(ticket)}
        ${statoMarkup(clean(ticket.state) || "inviato")}
      </div>
      <div class="dm-tkt-voce-pie">
        <span>${quandoMarkup(ticket)}</span>
        ${provenienzaMarkup(ticket)}
        <button type="button" class="dm-tkt-tolgi" data-dm-filo="${numero5}"
          aria-expanded="${aperto}">${esc(
    aperto ? t("Nascondi tutto", "Hide everything") : t("Vedi tutto", "See everything")
  )}</button>
        <a class="dm-tkt-link" href="${esc(clean(ticket.issue_url))}"
           target="_blank" rel="noreferrer noopener">${esc(
    t("Apri su GitHub", "Open on GitHub")
  )}</a>
      </div>
      ${aperto ? filoMarkup2(numero5) : `<p class="dm-tkt-voce-corpo">${esc(clean(ticket.body))}</p>${diagnosticaMarkup(
    ticket.diagnostics
  )}`}
      <div class="dm-tkt-campo">
        <textarea id="dm-tkt-risposta-${numero5}" rows="3"
          placeholder="${esc(invitoRisposta(ticket))}"></textarea>
      </div>
      <div class="dm-tkt-azioni">${carico}${azioni}</div>
    </div>`;
}
function vuotoMarkup2() {
  if (state16.tipoCoda) {
    return t("Niente di questo tipo, qui.", "Nothing of this kind here.");
  }
  if (state16.filtro === "aperte") {
    return t("Nessuna segnalazione da lavorare. Buon per te.", "Nothing to work on. Good for you.");
  }
  if (state16.filtro === "nuove") {
    return t("Nessuna segnalazione ancora da prendere in carico.", "No report left to take on.");
  }
  if (state16.filtro === "in-carico") {
    return t("Non hai niente in lavorazione.", "You have nothing in progress.");
  }
  if (state16.filtro === "chiuse") {
    return t("Ancora niente di chiuso.", "Nothing closed yet.");
  }
  return t("Niente con questo filtro.", "Nothing under this filter.");
}
function consoleMarkup2() {
  if (state16.queue === null) {
    return `<div class="dm-tkt-vuoto">${esc(t("Carico la coda…", "Loading the queue…"))}</div>`;
  }
  const coda = state16.queue;
  const scelte = filtra(coda);
  const elenco = scelte.length ? `<div class="dm-tkt-elenco">${scelte.map(codaVoceMarkup).join("")}</div>` : `<div class="dm-tkt-vuoto">${esc(vuotoMarkup2())}</div>`;
  return `
    ${colonneMarkup(coda)}
    ${filtriMarkup(coda)}
    ${elenco}
    <div class="dm-tkt-azioni">
      <button type="button" class="dm-tkt-btn chiaro" data-dm-tkt="ricarica-coda" ${state16.busy ? "disabled" : ""}>${esc(t("Aggiorna", "Refresh"))}</button>
    </div>`;
}
var CRUSCOTTO_TAB = "cruscotto";
var CRUSCOTTO_PAGE_ID = "page-cruscotto";
function ultimaPagina2() {
  const pagine = doc?.querySelectorAll?.(".page");
  return pagine?.length ? pagine[pagine.length - 1] : null;
}
function creaPaginaCruscotto() {
  if (!doc) return null;
  const gia = doc.getElementById(CRUSCOTTO_PAGE_ID);
  if (gia) return gia;
  const sorella = ultimaPagina2();
  if (!sorella?.parentElement) return null;
  const pagina = doc.createElement("section");
  pagina.className = "page";
  pagina.id = CRUSCOTTO_PAGE_ID;
  pagina.innerHTML = `<div class="dm-tkt-plancia" data-dm-cruscotto></div>`;
  sorella.after(pagina);
  return pagina;
}
function creaVoceCruscotto() {
  if (!doc) return null;
  const gia = doc.querySelector(`.tab[data-tab="${CRUSCOTTO_TAB}"]`);
  if (gia) return gia;
  const barra = doc.querySelector("nav.tabs");
  if (!barra) return null;
  const voce = doc.createElement("button");
  voce.className = "tab";
  voce.dataset.tab = CRUSCOTTO_TAB;
  voce.id = `tab-${CRUSCOTTO_TAB}`;
  voce.innerHTML = `<span class="icon">🎫</span><span class="text">${esc(
    t("Cruscotto", "Console")
  )}</span>`;
  voce.addEventListener("click", () => {
    for (const nodo of doc.querySelectorAll(".tab")) nodo.classList.remove("active");
    for (const nodo of doc.querySelectorAll(".page")) nodo.classList.remove("active");
    voce.classList.add("active");
    creaPaginaCruscotto()?.classList.add("active");
    if (root.navigator?.vibrate) root.navigator.vibrate(5);
    caricaCoda2({ zitta: true });
    disegnaCruscotto();
  });
  barra.append(voce);
  return voce;
}
function insegnaLaVisibilitaDelCruscotto() {
  const precedente = root.cdNavVisMap;
  if (typeof precedente !== "function" || precedente.__dmCruscotto) return;
  const avvolta = function cdNavVisMap(...args) {
    const mappa = precedente.apply(this, args) || {};
    return { ...mappa, [CRUSCOTTO_TAB]: CRUSCOTTO_TAB };
  };
  Object.assign(avvolta, precedente);
  avvolta.__dmCruscotto = true;
  avvolta.__dmPrevious = precedente;
  root.cdNavVisMap = avvolta;
}
function sistemaIlCruscotto() {
  if (!doc) return;
  if (!state16.console) {
    doc.querySelector(`.tab[data-tab="${CRUSCOTTO_TAB}"]`)?.remove();
    doc.getElementById(CRUSCOTTO_PAGE_ID)?.remove();
    return;
  }
  creaPaginaCruscotto();
  creaVoceCruscotto();
  insegnaLaVisibilitaDelCruscotto();
  root.cdApplyNavVis?.();
  disegnaCruscotto();
}
function guastoDellaCoda() {
  if (!state16.codaErrore) return "";
  const cache = Array.isArray(state16.queue) ? ` ${t(
    "I numeri qui sotto sono quelli dell'ultima lettura riuscita.",
    "The numbers below are from the last successful read."
  )}` : "";
  return `<div class="dm-tkt-vuoto">${esc(
    `${t("Non sono riuscito a leggere la coda:", "I could not read the queue:")} ${state16.codaErrore}${cache}`
  )}</div>`;
}
function disegnaCruscotto() {
  const dentro = doc?.querySelector?.("[data-dm-cruscotto]");
  if (!dentro) return;
  const quante = Array.isArray(state16.queue) ? state16.queue.length : 0;
  dentro.innerHTML = `
    <div class="cfg-hero dm-tkt-hero">
      <div class="cfg-hero-ico" aria-hidden="true">🎫</div>
      <div class="cfg-hero-txt">
        <div class="cfg-hero-title">${esc(t("Cruscotto", "Console"))}</div>
        <div class="cfg-hero-sub">${esc(
    `${t("Tutto quello che c'e' sulla repository", "Everything on the repository")} · ${quante}`
  )}</div>
      </div>
    </div>
    ${avvisoMarkup2()}
    ${guastoDellaCoda()}
    ${Array.isArray(state16.queue) ? consoleMarkup2() : state16.codaErrore ? "" : `<div class="dm-tkt-vuoto">${esc(t("Sto leggendo la coda…", "Reading the queue…"))}</div>`}`;
  agganciaEventi2(dentro);
}
function sottotitolo() {
  if (state16.account.connected) {
    return `${t("Le tue richieste", "Your requests")} · ${state16.account.login}`;
  }
  return t(
    "Segnala un difetto, proponi un'idea, chiedi aiuto",
    "Report a bug, suggest an idea, ask for help"
  );
}
function disegnaLaFinestra() {
  const modale = doc?.getElementById?.("dm-tkt-modal");
  if (!modale) return;
  modale.querySelector('[data-dm-tkt="titolo"]').textContent = t("Segnalazioni", "Reports");
  modale.querySelector('[data-dm-tkt="sottotitolo"]').textContent = sottotitolo();
  modale.querySelector('[data-dm-tkt="chiudi"]').textContent = t("Chiudi", "Close");
  const corpo2 = modale.querySelector('[data-dm-tkt="corpo"]');
  const pannello = state16.tab === "mie" ? elencoMarkup() : moduloMarkup();
  corpo2.innerHTML = schede() + avvisoMarkup2() + codiceMarkup() + pannello;
  agganciaEventi2(corpo2);
  if (state16.tab === "nuova") mostraDiagnostica(corpo2);
}
function disegna2() {
  disegnaLaFinestra();
  disegnaCruscotto();
}
async function mostraDiagnostica(corpo2) {
  const lista = corpo2.querySelector('[data-dm-tkt="diag"]');
  if (!lista) return;
  const voci = await diagnostica();
  const nomi = {
    integration_version: t("Versione plancia", "Dashboard version"),
    ha_version: t("Versione Home Assistant", "Home Assistant version"),
    locale: t("Lingua", "Language"),
    panel_section: t("Pagina", "Page"),
    user_agent: t("Browser", "Browser"),
    intestazione: t("Intestazione", "Header")
  };
  lista.innerHTML = Object.entries(voci).map(([chiave, valore]) => `<dt>${esc(nomi[chiave] || chiave)}</dt><dd>${esc(valore)}</dd>`).join("");
}
function raccogliBozza() {
  const modale = doc?.getElementById?.("dm-tkt-modal");
  if (!modale?.querySelector("#dm-tkt-campo-titolo")) return;
  const sezione = clean(modale.querySelector("#dm-tkt-sezione")?.value);
  state16.bozza = {
    title: modale.querySelector("#dm-tkt-campo-titolo")?.value ?? "",
    body: modale.querySelector("#dm-tkt-corpo")?.value ?? "",
    sezione,
    /* La parte vale per la sezione scelta: cambiata quella, una parte che li'
     * non esiste non e' una risposta ma un residuo. */
    funzione: parteValida(sezione, modale.querySelector("#dm-tkt-funzione")?.value) ? clean(modale.querySelector("#dm-tkt-funzione")?.value) : ""
  };
}
function agganciaEventi2(corpo2) {
  corpo2.querySelectorAll("[data-dm-tab]").forEach((bottone) => {
    bottone.addEventListener("click", () => {
      raccogliBozza();
      state16.tab = bottone.dataset.dmTab;
      state16.avviso = "";
      disegna2();
    });
  });
  corpo2.querySelectorAll("[data-dm-tkt-dove]").forEach((tendina) => {
    tendina.addEventListener("change", () => {
      raccogliBozza();
      disegna2();
    });
  });
  corpo2.querySelectorAll("[data-dm-tipo]").forEach((bottone) => {
    bottone.addEventListener("click", () => {
      raccogliBozza();
      state16.tipo = bottone.dataset.dmTipo;
      disegna2();
    });
  });
  corpo2.querySelectorAll("[data-dm-filtro]").forEach((bottone) => {
    bottone.addEventListener("click", () => {
      state16.filtro = bottone.dataset.dmFiltro;
      disegna2();
    });
  });
  corpo2.querySelectorAll("[data-dm-filtro-mie]").forEach((bottone) => {
    bottone.addEventListener("click", () => {
      state16.filtroMie = bottone.dataset.dmFiltroMie;
      disegna2();
    });
  });
  corpo2.querySelectorAll("[data-dm-serve-testo]").forEach((bottone) => {
    const numero5 = bottone.dataset.dmServeTesto;
    const campo = corpo2.querySelector(`#${bottone.dataset.dmCampo || `dm-tkt-risposta-${numero5}`}`);
    if (!campo) return;
    const aggiorna = () => {
      bottone.disabled = !clean(campo.value);
    };
    campo.addEventListener("input", aggiorna);
    aggiorna();
  });
  corpo2.querySelectorAll("[data-dm-tipo-coda]").forEach((bottone) => {
    bottone.addEventListener("click", () => {
      state16.tipoCoda = bottone.dataset.dmTipoCoda;
      disegna2();
    });
  });
  corpo2.querySelector('[data-dm-tkt="invia"]')?.addEventListener("click", invia);
  corpo2.querySelector('[data-dm-tkt="aggiorna"]')?.addEventListener("click", () => sincronizza());
  corpo2.querySelector('[data-dm-tkt="ricarica-coda"]')?.addEventListener("click", () => caricaCoda2());
  corpo2.querySelectorAll("[data-dm-tolgi]").forEach((bottone) => {
    bottone.addEventListener("click", () => elimina(bottone.dataset.dmTolgi));
  });
  corpo2.querySelectorAll("[data-dm-filo]").forEach((bottone) => {
    bottone.addEventListener("click", () => apriFilo(bottone.dataset.dmFilo));
  });
  corpo2.querySelectorAll("[data-dm-rispondi]").forEach((bottone) => {
    bottone.addEventListener(
      "click",
      () => rispondi(bottone.dataset.dmRispondi, bottone.dataset.dmChiudi)
    );
  });
  corpo2.querySelectorAll("[data-dm-scrivi]").forEach((bottone) => {
    bottone.addEventListener("click", () => scrivi(bottone.dataset.dmScrivi));
  });
  corpo2.querySelectorAll("[data-dm-carico]").forEach((bottone) => {
    bottone.addEventListener(
      "click",
      () => prendiInCarico(bottone.dataset.dmCarico, bottone.dataset.dmPrendi === "1")
    );
  });
  corpo2.querySelector('[data-dm-tkt="congeda"]')?.addEventListener("click", () => {
    state16.appena = null;
    disegna2();
  });
  corpo2.querySelector('[data-dm-tkt="collega"]')?.addEventListener("click", collega);
  corpo2.querySelector('[data-dm-tkt="annulla"]')?.addEventListener("click", annullaCollegamento);
  corpo2.querySelector('[data-dm-tkt="scollega"]')?.addEventListener("click", scollega);
  const corpoTesto = corpo2.querySelector("#dm-tkt-corpo");
  const conta = corpo2.querySelector('[data-dm-tkt="conta"]');
  if (corpoTesto && conta) {
    corpoTesto.addEventListener("input", () => {
      conta.textContent = `${corpoTesto.value.length} / ${MAX_CORPO}`;
    });
  }
}
async function invia() {
  raccogliBozza();
  const titolo = clean(state16.bozza.title);
  const corpo2 = clean(state16.bozza.body);
  if (!titolo) {
    state16.avviso = `!${t("Manca il titolo.", "The title is missing.")}`;
    disegna2();
    return;
  }
  if (!corpo2) {
    state16.avviso = `!${t("Manca la descrizione.", "The description is missing.")}`;
    disegna2();
    return;
  }
  state16.busy = true;
  state16.avviso = "";
  let chiediAutorizzazione = false;
  disegna2();
  try {
    const risposta = await chiedi2(WS_CREATE, {
      ticket_type: state16.tipo,
      title: titolo,
      body: corpo2,
      diagnostics: await diagnostica()
    });
    state16.bozza = { title: "", body: "", sezione: "", funzione: "" };
    const aperta2 = risposta?.ticket || {};
    state16.appena = risposta?.delivered && aperta2.issue_url ? { numero: clean(aperta2.remote_id), url: clean(aperta2.issue_url) } : null;
    if (risposta?.delivered) {
      state16.avviso = t("Inviata. Grazie.", "Sent. Thank you.");
    } else if (state16.delivery && !state16.account.connected) {
      state16.avviso = t(
        "Salvata. Manca solo la firma: autorizza GitHub e parte.",
        "Saved. Only the signature is missing: authorize GitHub and it goes."
      );
      chiediAutorizzazione = true;
    } else {
      state16.avviso = t(
        "Salvata. Partira' da sola appena l'invio sara' configurato.",
        "Saved. It will be sent on its own once sending is configured."
      );
    }
    state16.tab = "mie";
  } catch (errore) {
    state16.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  } finally {
    state16.busy = false;
    await ricarica2();
    if (chiediAutorizzazione) await collega({ salvata: true });
  }
}
var RISPOSTE_FRESCHE = 60 * 1e3;
async function sincronizza({ zitta = false } = {}) {
  if (zitta && Date.now() - state16.syncAt < RISPOSTE_FRESCHE) return;
  if (!zitta) {
    state16.busy = true;
    disegna2();
  }
  try {
    const risposta = await chiedi2(WS_SYNC);
    state16.tickets = Array.isArray(risposta?.tickets) ? risposta.tickets : state16.tickets;
    state16.delivery = Boolean(risposta?.delivery);
    state16.syncAt = Date.now();
    await caricaNonLetti();
  } catch (errore) {
    if (!zitta) {
      state16.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
    }
  } finally {
    state16.busy = false;
    installaTessera2();
    disegna2();
  }
}
async function caricaNonLetti() {
  try {
    const risposta = await chiedi2(WS_UNREAD);
    state16.nonLetti = Array.isArray(risposta?.messages) ? risposta.messages : [];
  } catch {
  }
}
function nonLetto(numero5) {
  return state16.nonLetti.some((voce) => Number(voce?.number) === Number(numero5));
}
async function elimina(id) {
  if (!id) return;
  try {
    await chiedi2(WS_DELETE, { ticket_id: id });
  } catch (errore) {
    state16.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  }
  await ricarica2();
}
async function caricaCoda2({ zitta = false } = {}) {
  if (zitta && Array.isArray(state16.queue) && Date.now() - state16.queueAt < CODA_FRESCA) return;
  try {
    const risposta = await chiedi2(WS_QUEUE2);
    state16.queue = Array.isArray(risposta?.tickets) ? risposta.tickets : [];
    state16.queueAt = Date.now();
    state16.codaErrore = "";
    await caricaNonLetti();
  } catch (errore) {
    const motivo = clean(errore?.message) || t("Coda non raggiungibile.", "Queue unreachable.");
    state16.codaErrore = motivo;
    if (zitta) return;
    state16.queue = [];
    state16.avviso = `!${motivo}`;
  }
  if (zitta) aggiornaIlCruscotto();
  else disegna2();
}
function aggiornaIlCruscotto() {
  const dentro = doc?.querySelector?.("[data-dm-cruscotto]");
  if (!dentro) return;
  const scrivendo = [...dentro.querySelectorAll("textarea")].some((campo) => clean(campo.value));
  if (scrivendo) return;
  disegnaCruscotto();
}
async function apriFilo(numero5) {
  const chiave = String(Number(numero5) || 0);
  if (chiave === "0") return;
  if (state16.fili[chiave]) {
    delete state16.fili[chiave];
    disegna2();
    return;
  }
  if (state16.filiInCorso[chiave]) return;
  state16.filiInCorso[chiave] = true;
  disegna2();
  try {
    state16.fili[chiave] = await chiedi2(WS_THREAD2, { number: Number(chiave) });
    state16.nonLetti = state16.nonLetti.filter((voce) => Number(voce?.number) !== Number(chiave));
  } catch (errore) {
    state16.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  } finally {
    delete state16.filiInCorso[chiave];
    disegna2();
  }
}
function campoDi2(identificativo) {
  return clean(doc?.getElementById?.(identificativo)?.value);
}
async function scrivi(numero5) {
  const issue = Number(numero5) || 0;
  if (!issue) return;
  const testo = campoDi2(`dm-tkt-mio-${issue}`);
  if (!testo) return;
  state16.busy = true;
  disegna2();
  try {
    await chiedi2(WS_REPLY, { number: issue, message: testo });
    state16.avviso = t("Messaggio mandato.", "Message sent.");
    delete state16.fili[String(issue)];
  } catch (errore) {
    state16.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  } finally {
    state16.busy = false;
    disegna2();
  }
}
async function prendiInCarico(numero5, prendi) {
  const issue = Number(numero5) || 0;
  if (!issue) return;
  state16.busy = true;
  disegna2();
  try {
    await chiedi2(WS_TAKE, { number: issue, take: Boolean(prendi) });
    state16.avviso = prendi ? t("Presa in carico.", "Taken.") : t("Lasciata libera.", "Released.");
    state16.queue = null;
  } catch (errore) {
    state16.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  } finally {
    state16.busy = false;
    if (state16.queue === null) await caricaCoda2();
    else disegna2();
  }
}
async function rispondi(numero5, chiusura) {
  const issue = Number(numero5) || 0;
  if (!issue) return;
  const testo = campoDi2(`dm-tkt-risposta-${issue}`);
  if (!testo && !chiusura) return;
  state16.busy = true;
  disegna2();
  try {
    await chiedi2(WS_ANSWER2, { number: issue, reply: testo, close: chiusura || "" });
    state16.avviso = t("Risposta pubblicata.", "Reply published.");
    delete state16.fili[String(issue)];
    state16.queue = null;
  } catch (errore) {
    state16.avviso = `!${clean(errore?.message) || t("Non riuscita.", "It did not work.")}`;
  } finally {
    state16.busy = false;
    if (state16.queue === null) await caricaCoda2();
    else disegna2();
  }
}
function installSegnalazioniSection() {
  if (!doc || state16.installed) return state16;
  state16.installed = true;
  installStyle("dm-tkt-style", CSS3);
  const prova = () => {
    if (installaTessera2()) ricarica2();
  };
  root.addEventListener?.("dashboardmodern:legacy-ready", prova);
  root.addEventListener?.("dashboardmodern:runtime-ready", prova);
  doc.addEventListener("click", (event) => {
    if (!event.target?.closest?.("[data-dm-apri-cruscotto]")) return;
    doc.querySelector(`.tab[data-tab="${CRUSCOTTO_TAB}"]`)?.click();
  });
  doc.addEventListener(
    "click",
    (event) => {
      if (event.target?.closest?.('[data-tab="config"]')) {
        root.setTimeout?.(prova, 0);
      }
    },
    true
  );
  prova();
  root.DashboardModernSegnalazioni = Object.freeze({
    apri: apri2,
    chiudi: chiudi2,
    // Serve al generatore delle anteprime: semina lo stato, poi chiede la pagina.
    sistema: sistemaIlCruscotto
  });
  return state16;
}
senzaCadere(installSegnalazioniSection);

export {
  CAMPO_COLORANO,
  elencoColorano,
  parseDurationSeconds,
  parseTimestampMs,
  formatPowerLabel,
  eIlTotaleTravestito,
  dailyEnergyKwh,
  remainingInfo,
  applianceArtworkType,
  applianceCardModel,
  FINESTRA_ELETTRODOMESTICO,
  padroneDellaFinestra,
  laFinestraEDi,
  installLightsSceneSection,
  pageCardMarkup,
  installLightsPageSection,
  pickMediaImage,
  installMediaPickerSection,
  EVENTO_IMMAGINE,
  bloccoImmagineMarkup,
  installRiquadriConImmagine,
  iconaPresaMarkup,
  consumoDellaPresa,
  renderPreseEditor,
  installPreseSection,
  paroleDelleRisposte,
  tesseraDellaChat,
  quando,
  statoDellaChat2 as statoDellaChat,
  apri,
  codiceDellaRicarica,
  cavoDalloStato,
  eUnaLettera,
  eDellaWallbox,
  parlaDelCavo,
  legaLaWallboxAlDispositivo,
  VEHICLE_KEY_FIELD,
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
  siRicarica,
  vehicleLabel,
  vehicleIndex,
  vehiclePhoto,
  updateVehicle,
  accogliAutoDalDispositivo,
  stessoModello,
  ragioneDelRifiuto,
  installRicordatiDiSalvare,
  resolveVehicleAsset,
  liveState,
  vehiclePlugged,
  activeVehiclePhoto,
  mostraLeCaselleDellaColonnina,
  bozzaAperta,
  editedVehicle,
  profiles,
  activeVehicle,
  letturaMetadata,
  salvaAuto,
  editingKey,
  EVENTO_VEICOLO_IN_SCHEDA,
  vehicleBatteryEntity,
  installEvSection,
  nomeDaHomeAssistant,
  decoraCaselleDiUnaCarta,
  decorateEntityFields,
  installEditorSlotsSection,
  registraIlContoAFasce,
  renderActualDailyChart,
  applyFinancialOverview,
  CASELLA_DI_RETE,
  CASELLE_VECCHIE,
  installMinipcShowcaseSection,
  installTemperatureSection,
  preferredApplianceVisual,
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
  SEZIONI,
  nomeDellaSezione,
  sezioneAccesa,
  sezioniPerFamiglia,
  installConfigUniformitySection,
  CHIAVE_BATTERIE,
  sogliaDelleBatterie,
  eUnaBatteria,
  batterieDichiarate,
  batterieDiCasa,
  batterieLette,
  riepilogoBatterie,
  CHIAVE_AUTOMAZIONI,
  CONDIZIONI_AL_MASSIMO,
  AZIONI_AL_MASSIMO,
  ORARI_AL_MASSIMO,
  ENTITA_AL_MASSIMO,
  TERMOSTATI_AL_MASSIMO,
  DOMINI,
  servizioPermesso,
  minutiDi,
  orologioNelFuso,
  fasceDalleMezzore,
  mezzoreDelleFasce,
  FASCE_DEL_PROGRAMMA,
  giornataDelProgramma,
  PROGRAMMA_DI_SERIE,
  cronoPulito,
  PASSI_AL_MASSIMO,
  AZIONI_PER_PASSO,
  nelPeriodo,
  routinePulita,
  calendarioPulito,
  automazionePulita,
  automazioniPulite,
  nuovoId,
  eCompleta,
  cronoVoluto,
  cronoProssimo,
  prossimiEventi,
  CHIAVE_ENTITA_MIE,
  MASSIMO_PER_SEZIONE,
  TIPO_INTERRUTTORE,
  normalizzaVoce2 as normalizzaVoce,
  entitaMie,
  servizioDellInterruttore,
  toccoDellInterruttore,
  sezioniConEntita,
  lettureDellaSezione,
  CHIAVE_PRESENZA,
  eUnaPresenzaStabile,
  rilevatoriDaImportare,
  presenzaConfigurata,
  ASSENTE,
  presenzaDiCasa,
  contoDellaPresenza,
  ultimoMovimento,
  rememberManualVisibility,
  accendiLeSezioniCheLeggonoLaCasa,
  sommarioConsole
};
