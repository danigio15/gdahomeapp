import {
  CASELLA_DI_RETE,
  CASELLE_VECCHIE,
  activeVehicle,
  apri,
  bozzaAperta,
  editedVehicle,
  preferredApplianceVisual,
  profiles,
  renderPreseEditor,
  salvaAuto
} from "../chunk-QKUCXPXQ.js";
import {
  DATI_DEI_MODULI,
  EVCC_DEI_MODULI,
  TELECAMERE_DEI_MODULI,
  hydrateCanonicalRuntime,
  impiantoAperto,
  store
} from "../chunk-AYYKNQBS.js";
import {
  DashboardStore,
  VISIBILITY_SECTION,
  createEnergyReportRows,
  createEntityPickerField,
  createRenderCoordinator,
  hasConfiguredData,
  loadPopupMetrics,
  renderDeviceCard,
  renderEnergyEditor,
  sectionForEditorSlot
} from "../chunk-R4656WSB.js";
import {
  CAR_BRANDS,
  MEZZO_DI_CASA_KEY,
  MEZZO_FIELD,
  ROOM_CATALOG,
  ROOM_GLYPHS,
  VEHICLE_KEY_FIELD,
  actionVisual,
  applianceArtwork,
  canonicalArtworkType,
  carBrandVisual,
  catalogLabel,
  directEmoji,
  disegnoGiaNellaCasella,
  energyWriteInFlight,
  flushEnergyWrites,
  haOggettoWidget,
  lEnergiaInParole,
  mezzoDelVeicolo,
  oggettoWidget,
  persistEnergyField,
  persistIlFotovoltaico,
  persistSignedSource,
  roomGlyph,
  roomVisual,
  stessoModello,
  tipoMotore,
  vehicleIndex
} from "../chunk-BGSHFJNY.js";
import {
  BUILD_INFO,
  ENERGY_SLOT_MAP,
  SECTION_KEYS,
  reportEntityForDevice,
  reportIconForDevice
} from "../chunk-4CKUG7DL.js";
import "../chunk-ZN3SALEE.js";
import "../chunk-MTAVBKSZ.js";
import {
  SCHEMA_VERSION,
  allStates,
  attributoSeCambia,
  classeSeCambia,
  clean,
  dashboardStore,
  disegnoDiCasa,
  doc,
  esc,
  getLocale,
  installStyle,
  normalizeDevice,
  pick,
  plantModel,
  readClimateUnits,
  readJson,
  restyleOnLocaleChange,
  root,
  scriviSeCambia,
  section,
  senzaCadere,
  t,
  wrapFunction,
  writeJsonIfChanged
} from "../chunk-TQI7YEY7.js";
import "../chunk-YQJBIIR6.js";

// src/sections/beta17-final-icon-polish-section.js
root.__DM_20260815C__ = true;
var KEY = "__DASHBOARDMODERN_BETA17_FINAL_ICON_POLISH__";
var state = root[KEY] ||= {
  installed: false,
  temperaturePage: null,
  temperatureObserver: null,
  temperatureEditorFrame: 0,
  storeUnsubscribe: null,
  pendingLabels: /* @__PURE__ */ new Map(),
  flushingLabels: false,
  clearingLabels: false
};
var ROOM_ICON_CHOICES = Object.freeze(
  ROOM_CATALOG.map(
    (item) => Object.freeze([ROOM_GLYPHS[item.id] || roomGlyph(item.mdi), item.keywords, item.mdi])
  )
);
function isTemperatureProgressText(value) {
  const text = clean(value).replaceAll("…", "...").toLowerCase();
  return /^(?:aggiornamento in corso|update in progress|updating)(?:\s*\.*)?$/.test(text);
}
function temperatureRooms() {
  try {
    const values = dashboardStore()?.getSection?.("rooms");
    return Array.isArray(values) ? values : [];
  } catch (_error) {
    return [];
  }
}
function temperatureRoom(id) {
  const token = clean(id);
  return temperatureRooms().find((room) => clean(room?.id) === token) || null;
}
function temperatureLabel(room) {
  return clean(room?.temp_name || room?.temperature_name) || t("Temperatura", "Temperature");
}
function humidityLabel(room) {
  return clean(room?.hum_name || room?.humidity_name) || t("Umidità", "Humidity");
}
function hideTemperatureProgressCopy() {
  const page = doc?.getElementById("page-temp");
  if (!page) return false;
  let hidden = false;
  page.querySelectorAll("div,span,p,small").forEach((node) => {
    if (!isTemperatureProgressText(node.textContent)) {
      if (node.dataset.dmBeta17TemperatureProgressHidden === "true") {
        delete node.dataset.dmBeta17TemperatureProgressHidden;
        node.hidden = false;
        node.removeAttribute("aria-hidden");
        node.style.removeProperty("display");
      }
      return;
    }
    node.dataset.dmBeta17TemperatureProgressHidden = "true";
    node.hidden = true;
    node.setAttribute("aria-hidden", "true");
    node.style.setProperty("display", "none", "important");
    hidden = true;
  });
  return hidden;
}
function bindTemperatureProgressGuard() {
  const page = doc?.getElementById("page-temp");
  if (!page) return false;
  hideTemperatureProgressCopy();
  if (state.temperaturePage === page && state.temperatureObserver) return true;
  state.temperatureObserver?.disconnect?.();
  state.temperaturePage = page;
  if (typeof root.MutationObserver === "function") {
    const unGiroPerFotogramma = () => {
      if (state.temperatureFrame) return;
      state.temperatureFrame = root.requestAnimationFrame?.(() => {
        state.temperatureFrame = 0;
        hideTemperatureProgressCopy();
      }) || 0;
      if (!state.temperatureFrame) hideTemperatureProgressCopy();
    };
    state.temperatureObserver = new root.MutationObserver(unGiroPerFotogramma);
    state.temperatureObserver.observe(page, {
      subtree: true,
      childList: true,
      characterData: true
    });
  }
  return true;
}
function ensureTemperatureRowMain(row, room) {
  if (!row || !room) return false;
  const icon = row.querySelector(":scope > .dm-temperature-card-icon");
  let main = row.querySelector(":scope > .ed-row-main");
  if (!main) {
    main = doc.createElement("div");
    main.className = "ed-row-main";
    if (icon?.parentElement === row) icon.after(main);
    else row.prepend(main);
  }
  let primary = main.querySelector(":scope > .ed-row-new");
  if (!primary) {
    primary = doc.createElement("div");
    primary.className = "ed-row-new";
    main.prepend(primary);
  }
  let secondary = main.querySelector(":scope > .ed-row-old");
  if (!secondary) {
    secondary = doc.createElement("div");
    secondary.className = "ed-row-old";
    main.append(secondary);
  }
  const name = clean(room.name) || clean(room.id) || t("Stanza", "Room");
  const details = [];
  if (clean(room.temp)) details.push(`${temperatureLabel(room)}: ${clean(room.temp)}`);
  if (clean(room.hum)) details.push(`${humidityLabel(room)}: ${clean(room.hum)}`);
  primary.textContent = name;
  primary.title = name;
  secondary.textContent = details.join(" · ");
  secondary.title = secondary.textContent;
  row.dataset.dmTemperatureNameVisible = "true";
  row.dataset.dmBeta20TemperatureRoomName = name;
  for (const node of [main, primary, secondary]) {
    node.style.setProperty("display", "block", "important");
    node.style.setProperty("visibility", "visible", "important");
    node.style.setProperty("opacity", "1", "important");
    node.style.setProperty("min-width", "0", "important");
  }
  main.style.setProperty("overflow", "hidden", "important");
  primary.style.setProperty("color", "var(--text,#0f172a)", "important");
  primary.style.setProperty("font-size", "14px", "important");
  primary.style.setProperty("font-weight", "900", "important");
  primary.style.setProperty("line-height", "1.25", "important");
  secondary.style.setProperty(
    "color",
    "var(--secondary-text-color,var(--text-dim,#64748b))",
    "important"
  );
  secondary.style.setProperty("font-size", "10px", "important");
  secondary.style.setProperty("line-height", "1.3", "important");
  for (const node of [primary, secondary]) {
    node.style.setProperty("white-space", "nowrap", "important");
    node.style.setProperty("overflow", "hidden", "important");
    node.style.setProperty("text-overflow", "ellipsis", "important");
  }
  return true;
}
function repairTemperatureConfiguredRows() {
  const body = doc?.getElementById("ed-body");
  if (!body) return false;
  let repaired = false;
  body.querySelectorAll("[data-temperature-room][data-room-id]").forEach((row) => {
    if (row.matches?.("[data-beta25-temperature-row]") && clean(row.dataset.temperatureId) !== "primary")
      return;
    const room = temperatureRoom(row.dataset.roomId);
    if (room) repaired = ensureTemperatureRowMain(row, room) || repaired;
  });
  return repaired;
}
function makeTemperatureNameField(id, label) {
  const field = doc.createElement("label");
  field.className = "ed-slot dm-temperature-name-field";
  field.dataset.temperatureNameField = id;
  const title = doc.createElement("span");
  title.className = "ed-slot-lbl";
  title.textContent = label;
  const input = doc.createElement("input");
  input.id = id;
  input.type = "text";
  input.autocomplete = "off";
  input.className = "ed-input ed-slot-in";
  input.placeholder = t("Nome visualizzato facoltativo", "Optional display name");
  field.append(title, input);
  return field;
}
function temperatureLabelSourceRoom(form) {
  const original = clean(form?.dataset?.beta25EditingRoom) || clean(form?.dataset?.dmOriginalRoom);
  const selected = clean(form?.querySelector("#dm-temperature-room")?.value);
  return temperatureRoom(original || selected);
}
function beta25TemperatureAssociationMode(form) {
  if (!form?.matches?.("[data-beta25-temperature-form]")) return "legacy";
  const editingId = clean(form.dataset.beta25EditingId);
  if (editingId) return editingId === "primary" ? "primary" : "extra";
  const room = temperatureLabelSourceRoom(form);
  return room && (clean(room.temp) || clean(room.hum)) ? "extra" : "primary";
}
function ensureTemperatureNameFields(form) {
  if (!form) return false;
  let tempInput = form.querySelector("#dm-temperature-name");
  if (!tempInput) {
    const field = makeTemperatureNameField(
      "dm-temperature-name",
      t("Nome temperatura", "Temperature name")
    );
    const anchor = form.querySelector("#ed-pl-temp")?.closest("[data-entity-field],label.ed-slot");
    if (anchor) anchor.before(field);
    else form.append(field);
    tempInput = field.querySelector("input");
  }
  let humInput = form.querySelector("#dm-humidity-name");
  if (!humInput) {
    const field = makeTemperatureNameField("dm-humidity-name", t("Nome umidità", "Humidity name"));
    const anchor = form.querySelector("#dm-humidity-new")?.closest("[data-entity-field],label.ed-slot");
    if (anchor) anchor.before(field);
    else form.append(field);
    humInput = field.querySelector("input");
  }
  const selected = clean(form.querySelector("#dm-temperature-room")?.value);
  const mode = beta25TemperatureAssociationMode(form);
  if (mode === "extra") {
    form.dataset.dmBeta20TemperatureLabelContext = `beta25-extra|${selected}`;
    return true;
  }
  const original = clean(form.dataset.beta25EditingRoom) || clean(form.dataset.dmOriginalRoom);
  const editing = Boolean(original) || /^(modifica|edit)\b/i.test(
    clean(form.querySelector("[data-temperature-form-title]")?.textContent)
  );
  const context = `${editing ? "edit" : "add"}|${original || selected}`;
  if (form.dataset.dmBeta20TemperatureLabelContext !== context) {
    const room = temperatureLabelSourceRoom(form);
    tempInput.value = room ? clean(room.temp_name || room.temperature_name) : "";
    humInput.value = room ? clean(room.hum_name || room.humidity_name) : "";
    form.dataset.dmBeta20TemperatureLabelContext = context;
  }
  return true;
}
function repairTemperatureEditor() {
  repairTemperatureConfiguredRows();
  const form = doc?.querySelector("#editor-modal [data-temperature-form]");
  if (!form) return false;
  return ensureTemperatureNameFields(form);
}
function runTemperatureRepair() {
  repairTemperatureEditor();
}
function scheduleTemperatureRepair() {
  if (state.temperatureEditorFrame) return;
  const run5 = () => {
    state.temperatureEditorFrame = 0;
    runTemperatureRepair();
    root.requestAnimationFrame?.(runTemperatureRepair);
  };
  state.temperatureEditorFrame = root.requestAnimationFrame?.(run5) || root.setTimeout?.(run5, 0) || 0;
}
function captureTemperatureLabels(event) {
  const form = event.target?.closest?.("[data-temperature-form]");
  if (!form || beta25TemperatureAssociationMode(form) === "extra") return;
  const id = clean(form.querySelector("#dm-temperature-room")?.value);
  const temp = clean(form.querySelector("#ed-pl-temp")?.value);
  if (!id || !temp.includes(".")) return;
  state.pendingLabels.set(id, {
    temp_name: clean(form.querySelector("#dm-temperature-name")?.value),
    hum_name: clean(form.querySelector("#dm-humidity-name")?.value)
  });
}
async function flushPendingTemperatureLabels() {
  if (state.flushingLabels || !state.pendingLabels.size) return;
  const store2 = dashboardStore();
  if (!store2?.updateItem) return;
  state.flushingLabels = true;
  try {
    for (const [id, labels] of [...state.pendingLabels.entries()]) {
      const room = temperatureRoom(id);
      if (!room || !clean(room.temp) && !clean(room.hum)) continue;
      const patch = {
        temp_name: clean(labels.temp_name),
        hum_name: clean(labels.hum_name)
      };
      state.pendingLabels.delete(id);
      if (clean(room.temp_name) === patch.temp_name && clean(room.hum_name) === patch.hum_name) {
        continue;
      }
      await store2.updateItem("rooms", id, patch);
    }
  } catch (error) {
    root.console?.error?.("[DashboardModern] temperature entity labels", error);
  } finally {
    state.flushingLabels = false;
  }
}
async function clearOrphanTemperatureLabels() {
  if (state.clearingLabels) return;
  const store2 = dashboardStore();
  if (!store2?.updateItem) return;
  const orphan = temperatureRooms().find(
    (room) => !clean(room.temp) && !clean(room.hum) && (clean(room.temp_name) || clean(room.hum_name))
  );
  if (!orphan) return;
  state.clearingLabels = true;
  try {
    await store2.updateItem("rooms", orphan.id, { temp_name: "", hum_name: "" });
  } catch (error) {
    root.console?.error?.("[DashboardModern] clear temperature entity labels", error);
  } finally {
    state.clearingLabels = false;
  }
}
function subscribeTemperatureLabels() {
  if (state.storeUnsubscribe) return;
  const store2 = dashboardStore();
  if (typeof store2?.subscribe !== "function") return;
  state.storeUnsubscribe = store2.subscribe((change) => {
    if (change?.section !== "rooms" && change?.section !== "snapshot") return;
    flushPendingTemperatureLabels();
    clearOrphanTemperatureLabels();
    scheduleTemperatureRepair();
  });
}
function bindCanonicalPreview(modal, kind, engine) {
  const selector = kind === "action" ? "[data-action-icon-preview]" : "[data-room-icon-preview]";
  const preview = modal.querySelector(selector);
  const input = modal.querySelector('input[name="icon"]');
  if (!preview || !input) return false;
  preview.classList.add("dm-visual-trigger");
  preview.setAttribute("role", "button");
  preview.setAttribute("tabindex", "0");
  preview.removeAttribute("aria-hidden");
  preview.setAttribute(
    "aria-label",
    kind === "action" ? t("Scegli icona azione", "Choose action icon") : t("Scegli icona stanza", "Choose room icon")
  );
  if (preview.dataset.dmCanonicalPickerBound !== "true") {
    preview.dataset.dmCanonicalPickerBound = "true";
    const open = () => engine.openPicker?.(input, kind, { autofocus: false });
    preview.addEventListener("click", open);
    preview.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      open();
    });
  }
  return true;
}
function claimCanonicalModalIconOwner() {
  const engine = root.DashboardModernIconEngine;
  if (typeof engine?.syncEditor !== "function") return false;
  let claimed = false;
  for (const [id, kind] of [
    ["dm-action-editor-modal", "action"],
    ["dm-room-editor-modal", "room"]
  ]) {
    const modal = doc?.getElementById(id);
    if (!modal) continue;
    modal.dataset.dmPersonalized = "true";
    modal.dataset.dmSingleGlyphOwner = "true";
    bindCanonicalPreview(modal, kind, engine);
    claimed = true;
  }
  if (claimed) engine.syncEditor();
  return claimed;
}
function scheduleCanonicalModalClaim(event) {
  if (!event.target?.closest?.('[data-dm-edit-kind="action"],[data-dm-edit-kind="room"]')) return;
  root.setTimeout?.(claimCanonicalModalIconOwner, 0);
}
function scheduleTemperatureRepairFromEvent(event) {
  if (event.target?.closest?.(
    "#editor-modal,[data-tab='temp'],[data-tab='temperature'],.ed-tab[data-tab='sez7'],#page-temp"
  )) {
    scheduleTemperatureRepair();
  }
}
function install() {
  if (!doc || state.installed) return;
  state.installed = true;
  for (const eventName of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:states-ready",
    "dashboardmodern:persistence-restored"
  ]) {
    root.addEventListener?.(eventName, () => {
      bindTemperatureProgressGuard();
      subscribeTemperatureLabels();
      scheduleTemperatureRepair();
    });
  }
  root.addEventListener?.("dashboardmodern:state-changed", () => {
    if (!doc?.getElementById("page-temp")?.classList.contains("active")) return;
    if (state.temperatureFrame) return;
    state.temperatureFrame = root.requestAnimationFrame?.(() => {
      state.temperatureFrame = 0;
      hideTemperatureProgressCopy();
    }) || 0;
    if (!state.temperatureFrame) hideTemperatureProgressCopy();
  });
  root.addEventListener?.("click", scheduleCanonicalModalClaim, true);
  doc.addEventListener("click", scheduleTemperatureRepairFromEvent, true);
  doc.addEventListener("change", scheduleTemperatureRepairFromEvent, true);
  doc.addEventListener("submit", captureTemperatureLabels, true);
  if (doc.readyState === "loading") {
    doc.addEventListener(
      "DOMContentLoaded",
      () => {
        bindTemperatureProgressGuard();
        subscribeTemperatureLabels();
        scheduleTemperatureRepair();
      },
      { once: true }
    );
  } else {
    bindTemperatureProgressGuard();
    subscribeTemperatureLabels();
    scheduleTemperatureRepair();
  }
}
senzaCadere(install);

// src/sections/beta-compat-section.js
var KEY2 = "__DASHBOARDMODERN_BETA_COMPAT__";
var state2 = root[KEY2] ||= { installed: false };
var ROOM_PICKER = Object.freeze([
  ["🏠", "casa home ingresso entrance"],
  ["🛏️", "camera bedroom letto bed matrimoniale"],
  ["🛋️", "salone soggiorno living lounge sofa"],
  ["🍳", "cucina kitchen cook stove"],
  ["🛁", "bagno bathroom bath doccia shower"],
  ["💻", "studio office ufficio smartworking"],
  ["🚗", "garage box auto car"],
  ["🌇", "balcone terrazza balcony terrace"],
  ["🧺", "lavanderia laundry washing"],
  ["🧸", "cameretta bambini kids child nursery"],
  ["🍽️", "sala pranzo dining table"],
  ["🚪", "corridoio disimpegno hallway corridor"],
  ["👗", "cabina armadio guardaroba wardrobe closet"],
  ["📦", "ripostiglio dispensa storage pantry"],
  ["🍷", "cantina cellar wine"],
  ["🏡", "mansarda soffitta attic loft"],
  ["🌳", "giardino garden yard"],
  ["🏊", "piscina pool"],
  ["🛠️", "locale tecnico utility tools server"]
]);
function openCanonicalRoomPicker(input) {
  return Boolean(
    root.DashboardModernIconEngine?.openPicker?.(input, "room", { autofocus: false })
  );
}
function activeVehicleSignature() {
  const cars = profiles();
  if (!cars.length) return "";
  const car = activeVehicle(cars);
  if (!car) return "";
  const brand = String(car.brand || "").trim();
  const model = String(car.model || car.vehicle_model || car.name || "").trim();
  return `${vehicleIndex(cars, car.uid)}|${car.uid}|${brand}|${model}`;
}
function preserveManualEvAppearanceEdit(event) {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement)) return;
  if (!target.matches("#editor-modal [data-ev-appearance] select[data-brand],#editor-modal [data-ev-appearance] select[data-model]")) return;
  const panel = target.closest("[data-ev-appearance]");
  const signature = activeVehicleSignature();
  if (!panel || !signature) return;
  panel.dataset.dmBeta11VehicleSignature = signature;
  panel.dataset.dmBeta11ManualEdit = "true";
}
function install2() {
  if (!doc || state2.installed) return;
  state2.installed = true;
  if (typeof root.consStimato === "undefined") root.consStimato = false;
  doc.addEventListener("input", preserveManualEvAppearanceEdit, true);
  doc.addEventListener("change", preserveManualEvAppearanceEdit, true);
  doc.addEventListener("click", (event) => {
    const button = event.target?.closest?.(
      '.dm-icon-picker[data-icon-category="rooms"],.dm-icon-picker[data-dm-room-catalog="true"],button[title="Selettore icone"],button[title="Icon picker"],button[onclick*="dmIconPicker"]'
    );
    if (!button) return;
    const targetId = button.dataset.iconTarget || button.closest(".dm-icon-field")?.querySelector("input")?.id || button.previousElementSibling?.id;
    const input = targetId ? doc.getElementById(targetId) : button.previousElementSibling;
    if (!(input instanceof HTMLInputElement)) return;
    if (input.id === "ed-avv-icon" || button.classList.contains("dm-beta5-alert-icon-trigger") || button.dataset.iconCategory === "alerts") return;
    const category = button.dataset.iconCategory || input.dataset.iconCategory || "";
    const looksLikeRoom = category === "rooms" || /room|stanza|icon/i.test(input.id || "") || button.title === "Selettore icone" || button.title === "Icon picker";
    if (!looksLikeRoom) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openCanonicalRoomPicker(input);
  }, true);
  const style = doc.createElement("style");
  style.id = "dm-beta-room-picker-style";
  style.textContent = `
    .dm-beta-room-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:10px;padding:12px 18px 20px;max-height:55vh;overflow:auto}
    .dm-beta-room-grid button{min-height:62px;border:1px solid var(--divider-color,#dbe4ee);border-radius:15px;background:var(--card-background-color,#fff);font-size:28px;cursor:pointer}
    .dm-beta-room-grid button:hover{border-color:var(--primary-color,#0ea5e9);transform:translateY(-1px)}
    .dm-beta-room-grid button[hidden]{display:none!important}
    /* Brand e modello used to be pinned to the top of the tab from here, for
       the days when it could land anywhere. It now has one home — inside the
       vehicle accordion — so a rule that yanked it to the top whenever it
       happened to be a direct child only made the tab flicker between two
       layouts. */

    /* Beta11 geometry contracts must outrank historical beta4/beta9 visual
       normalizers even if those modules repaint the mark/room row later. */
    html body #editor-modal #ed-body [data-ev-appearance] [data-brand-preview].dm-brand-preview[data-dm-beta11-ev-preview="true"] > .dm-car-brand{
      box-sizing:border-box!important;width:108px!important;max-width:108px!important;min-width:0!important;height:48px!important;max-height:48px!important;min-height:0!important;overflow:hidden!important;transform:none!important
    }
    html body #editor-modal #ed-body [data-ev-appearance] [data-brand-preview].dm-brand-preview[data-dm-beta11-ev-preview="true"] > .dm-car-brand .dm-beta5-brand-logo,
    html body #editor-modal #ed-body [data-ev-appearance] [data-brand-preview].dm-brand-preview[data-dm-beta11-ev-preview="true"] > .dm-car-brand [data-brand-logo]{
      box-sizing:border-box!important;display:grid!important;place-items:center!important;width:100%!important;max-width:100%!important;min-width:0!important;height:100%!important;max-height:100%!important;min-height:0!important;margin:0!important;padding:0!important;overflow:hidden!important;transform:none!important
    }
    html body #editor-modal #ed-body [data-ev-appearance] [data-brand-preview].dm-brand-preview[data-dm-beta11-ev-preview="true"] > .dm-car-brand svg,
    html body #editor-modal #ed-body [data-ev-appearance] [data-brand-preview].dm-brand-preview[data-dm-beta11-ev-preview="true"] > .dm-car-brand img{
      box-sizing:border-box!important;display:block!important;width:100%!important;max-width:100%!important;min-width:0!important;height:100%!important;max-height:100%!important;min-height:0!important;margin:0!important;padding:0!important;object-fit:contain!important;object-position:center!important;overflow:hidden!important;transform:none!important
    }
    html body #editor-modal #ed-body .ed-row.dm-room-config-row.dm-beta11-room-row{
      grid-template-columns:58px minmax(0,1fr) 48px 48px!important
    }
    html body #editor-modal #ed-body .ed-row.dm-room-config-row.dm-beta11-room-row > .dm-room-list-icon{
      box-sizing:border-box!important;width:56px!important;max-width:56px!important;min-width:56px!important;height:56px!important;max-height:56px!important;min-height:56px!important;overflow:hidden!important
    }
    html body #editor-modal #ed-body .ed-row.dm-room-config-row.dm-beta11-room-row > .dm-room-list-icon svg,
    html body #editor-modal #ed-body .ed-row.dm-room-config-row.dm-beta11-room-row > .dm-room-list-icon ha-icon{
      display:block!important;width:38px!important;max-width:38px!important;height:38px!important;max-height:38px!important;transform:none!important
    }
    @media(max-width:560px){
      html body #editor-modal #ed-body [data-ev-appearance] [data-brand-preview].dm-brand-preview[data-dm-beta11-ev-preview="true"] > .dm-car-brand{width:88px!important;max-width:88px!important;height:44px!important;max-height:44px!important}
      html body #editor-modal #ed-body .ed-row.dm-room-config-row.dm-beta11-room-row{grid-template-columns:58px minmax(0,1fr) 46px 46px!important}
    }
  `;
  doc.head?.append(style);
}
senzaCadere(install2);

// src/core/moto-catalog.js
var pulito = (valore) => String(valore ?? "").trim();
var piatto = (valore) => pulito(valore).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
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
  const cercata = piatto(marca);
  if (!cercata) return [];
  const nome = MOTO_BRANDS.find((una) => piatto(una) === cercata);
  return nome ? MOTO_MODELS[nome] : [];
}
function eUnModelloDellaMarca(marca, modello) {
  const cercato = piatto(modello);
  return Boolean(cercato) && modelliDellaMoto(marca).some((uno) => piatto(uno) === cercato);
}

// src/sections/personalization-section.js
globalThis.__DM_20260815C__ = true;
var KEY3 = "__DASHBOARDMODERN_PERSONALIZATION_SECTION__";
var state3 = root[KEY3] ||= { installed: false, frame: 0, actionEditIndex: -1, subscribed: false, evHomeAttempts: 0 };
var CAR_MODELS = Object.freeze({
  "Abarth": ["500e", "600e"],
  "Alfa Romeo": ["Junior Elettrica", "Junior Ibrida", "Tonale Plug-In Hybrid Q4"],
  "Alpine": ["A290", "A390"],
  "Audi": ["A2 e-tron", "A3 TFSI e", "A5 e-hybrid", "A6 e-tron", "Q3 e-hybrid", "Q4 e-tron", "Q5 e-hybrid", "Q6 e-tron", "Q8 e-tron", "e-tron GT"],
  "BMW": ["iX1", "iX2", "i4", "i5", "i7", "iX", "iX3", "225e Active Tourer", "230e Active Tourer", "330e", "550e", "750e", "X1 xDrive25e", "X1 xDrive30e", "X3 30e", "X5 xDrive50e", "XM"],
  "BYD": ["Dolphin Surf", "Dolphin", "Atto 2", "Atto 2 DM-i", "Atto 3", "Atto 3 Evo", "Seal", "Seal 6 DM-i", "Seal U DM-i", "Sealion 5 DM-i", "Sealion 7", "Tang", "Han"],
  "Citroën": ["ë-C3", "C3 Hybrid", "ë-C3 Aircross", "C3 Aircross Hybrid", "ë-C4", "C4 Hybrid", "ë-C5 Aircross", "C5 Aircross Plug-In Hybrid", "ë-Berlingo", "ë-SpaceTourer"],
  "Cupra": ["Born", "Tavascan", "Terramar e-Hybrid", "Formentor e-Hybrid", "Leon e-Hybrid"],
  "Dacia": ["Spring", "Duster Hybrid", "Bigster Hybrid", "Jogger Hybrid"],
  "Denza": ["Z9 GT", "D9 DM-i"],
  "DS": ["DS 3 E-Tense", "N°4 E-Tense", "N°4 Plug-In Hybrid", "DS 7 E-Tense", "N°8"],
  "Fiat": ["500e", "Grande Panda Electric", "Grande Panda Hybrid", "600e", "600 Hybrid"],
  "Firefly": ["Firefly"],
  "Ford": ["Puma Gen-E", "Explorer EV", "Capri EV", "Mustang Mach-E", "Kuga Hybrid", "Kuga Plug-In Hybrid", "E-Tourneo Courier", "E-Tourneo Custom"],
  "Geely": ["E2", "EX5"],
  "Honda": ["e:Ny1", "Civic e:HEV", "HR-V e:HEV", "ZR-V e:HEV", "CR-V e:HEV", "CR-V e:PHEV", "Prelude e:HEV"],
  "Hyundai": ["Inster", "Kona Electric", "Kona Hybrid", "IONIQ 3", "IONIQ 5", "IONIQ 6", "IONIQ 9", "Tucson Hybrid", "Tucson Plug-In Hybrid", "Santa Fe Hybrid", "Santa Fe Plug-In Hybrid"],
  "Jaecoo": ["Jaecoo 5 EV", "Jaecoo 7 SHS"],
  "Jeep": ["Avenger Electric", "Avenger e-Hybrid", "Avenger 4xe", "Compass e-Hybrid", "Compass 4xe", "Renegade 4xe", "Grand Cherokee 4xe", "Wagoneer S"],
  "Kia": ["Niro EV", "Niro Hybrid", "Niro Plug-In Hybrid", "EV2", "EV3", "EV4", "EV5", "EV6", "EV9", "PV5 Passenger", "Sportage Hybrid", "Sportage Plug-In Hybrid", "Sorento Hybrid", "Sorento Plug-In Hybrid"],
  "Lancia": ["Ypsilon Electric", "Ypsilon Hybrid"],
  "Leapmotor": ["T03", "B03X", "B05", "B10", "B10 Hybrid EV", "C10", "C10 REEV"],
  "Lexus": ["LBX Hybrid", "UX 300e", "UX Hybrid", "NX 350h", "NX 450h+", "RZ", "RX 350h", "RX 450h+", "RX 500h", "ES 300h", "ES 350e", "ES 500e", "LM 350h"],
  "Lynk & Co": ["02", "01 Plug-In Hybrid", "08 Plug-In Hybrid"],
  "Maserati": ["GranTurismo Folgore", "GranCabrio Folgore", "Grecale Folgore"],
  "Mazda": ["Mazda6e", "MX-30", "CX-60 Plug-In Hybrid", "CX-80 Plug-In Hybrid"],
  "Mercedes-Benz": ["EQA", "EQB", "GLB Electric", "CLA Electric", "CLA Hybrid", "C-Class Electric", "EQE", "EQS", "EQE SUV", "EQS SUV", "G 580 EQ", "C-Class Plug-In Hybrid", "E-Class Plug-In Hybrid", "GLA 250 e", "GLC Plug-In Hybrid", "GLE Plug-In Hybrid"],
  "MG": ["MG4 Electric", "MG4 Urban", "MG5 Electric", "MGS5 EV", "IM5", "IM6", "ZS Hybrid+", "HS Hybrid+", "HS Plug-In Hybrid", "Cyberster"],
  "MINI": ["Cooper Electric", "Aceman", "Countryman Electric"],
  "Mitsubishi": ["Eclipse Cross EV", "Outlander Plug-In Hybrid", "Eclipse Cross Plug-In Hybrid", "ASX Hybrid", "Colt Hybrid"],
  "Nissan": ["Micra EV", "Leaf", "Ariya", "Juke Hybrid", "Qashqai e-POWER", "X-Trail e-POWER"],
  "NIO": ["ET5", "ET5 Touring", "ET7", "EL6", "EL7", "EL8"],
  "Omoda": ["Omoda E5", "Omoda 9 SHS"],
  "Opel": ["Corsa Electric", "Corsa Hybrid", "Mokka Electric", "Mokka GSE", "Mokka Hybrid", "Astra Electric", "Astra Plug-In Hybrid", "Astra Hybrid", "Frontera Electric", "Frontera Hybrid", "Grandland Electric", "Grandland Plug-In Hybrid", "Grandland Hybrid", "Combo Electric", "Zafira Electric"],
  "Peugeot": ["e-208", "e-208 GTi", "208 Hybrid", "e-2008", "2008 Hybrid", "e-308", "308 Plug-In Hybrid", "308 Hybrid", "e-3008", "3008 Plug-In Hybrid", "3008 Hybrid", "e-5008", "5008 Plug-In Hybrid", "5008 Hybrid", "e-Rifter"],
  "Polestar": ["Polestar 2", "Polestar 3", "Polestar 4", "Polestar 5"],
  "Porsche": ["Macan Electric", "Taycan", "Cayenne E-Hybrid", "Panamera E-Hybrid"],
  "Renault": ["5 E-Tech electric", "4 E-Tech electric", "Megane E-Tech electric", "Scenic E-Tech electric", "Captur E-Tech full hybrid", "Symbioz E-Tech full hybrid", "Austral E-Tech full hybrid", "Espace E-Tech full hybrid", "Rafale E-Tech full hybrid", "Rafale E-Tech 4x4 Plug-In Hybrid"],
  "SEAT": ["Leon e-HYBRID", "Leon Sportstourer e-HYBRID", "Ibiza Mild Hybrid", "Arona Mild Hybrid"],
  "Škoda": ["Elroq", "Enyaq", "Epiq", "Superb iV", "Kodiaq iV", "Octavia e-TEC"],
  "Smart": ["#1", "#3", "#5"],
  "Subaru": ["Solterra", "Uncharted", "E-Outback", "Forester e-BOXER", "Crosstrek e-BOXER"],
  "Suzuki": ["e VITARA", "Swift Hybrid", "Vitara Hybrid", "S-Cross Hybrid", "Across Plug-In Hybrid"],
  "Tesla": ["Model 3", "Model Y", "Model S", "Model X"],
  "Toyota": ["Aygo X Hybrid", "Yaris Hybrid", "Yaris Cross Hybrid", "Corolla Hybrid", "C-HR Hybrid", "C-HR Plug-In Hybrid", "Prius Plug-In Hybrid", "bZ4X", "bZ4X Touring", "C-HR+", "Urban Cruiser", "RAV4 Hybrid", "RAV4 Plug-In Hybrid", "Highlander Hybrid"],
  "Volkswagen": ["ID. Polo", "ID. Cross", "ID.3", "ID.3 Neo", "ID.4", "ID.5", "ID.7", "ID.7 Tourer", "ID. Buzz", "Golf eHybrid", "Golf GTE", "Passat eHybrid", "Tiguan eHybrid", "Tayron eHybrid"],
  "Volvo": ["EX30", "EX40", "EC40", "EX60", "EX90", "ES90", "XC40 Mild Hybrid", "XC60 Plug-In Hybrid", "XC90 Plug-In Hybrid"],
  "XPeng": ["G6", "G9", "P7", "P7+", "X9", "L03"],
  "Zeekr": ["001", "7X", "7GT", "Zeekr X"]
});
var CAR_MODELS_TERMICI = Object.freeze({
  "Abarth": ["500", "595", "695", "124 Spider", "Punto"],
  "Alfa Romeo": ["Giulia", "Stelvio", "Tonale", "Giulietta", "MiTo", "4C"],
  "Alpine": ["A110"],
  "Audi": ["A1", "A3", "A4", "A5", "A6", "A7", "A8", "Q2", "Q3", "Q5", "Q7", "Q8", "TT", "R8"],
  "BMW": ["Serie 1", "Serie 2", "Serie 3", "Serie 4", "Serie 5", "Serie 7", "Serie 8", "X1", "X2", "X3", "X4", "X5", "X6", "X7", "Z4", "M2", "M3", "M4"],
  "BYD": [],
  "Citroën": ["C1", "C3", "C3 Aircross", "C4", "C4 X", "C5 Aircross", "C5 X", "Berlingo", "SpaceTourer", "Jumpy", "Jumper"],
  "Cupra": ["Formentor", "Leon", "Leon Sportstourer", "Ateca", "Terramar"],
  "Dacia": ["Sandero", "Sandero Stepway", "Logan", "Duster", "Jogger", "Bigster", "Lodgy", "Dokker"],
  "Denza": [],
  "DS": ["DS 3", "DS 4", "DS 7", "DS 9"],
  "Fiat": ["Panda", "Grande Panda", "500", "500X", "500L", "600", "Tipo", "Punto", "Doblò", "Qubo", "Fiorino", "Scudo", "Ulysse", "Ducato"],
  "Firefly": [],
  "Ford": ["Fiesta", "Focus", "Puma", "Kuga", "Mondeo", "EcoSport", "Mustang", "Ranger", "Bronco", "S-Max", "Galaxy", "Tourneo Courier", "Tourneo Connect", "Tourneo Custom", "Transit Custom", "Transit"],
  "Geely": [],
  "Honda": ["Jazz", "Civic", "Civic Type R", "HR-V", "ZR-V", "CR-V"],
  "Hyundai": ["i10", "i20", "i20 N", "i30", "Bayon", "Kona", "Tucson", "Santa Fe", "Staria", "ix20", "ix35", "i40"],
  "Jaecoo": ["Jaecoo 7"],
  "Jeep": ["Avenger", "Renegade", "Compass", "Cherokee", "Grand Cherokee", "Wrangler", "Gladiator", "Commander", "Wagoneer"],
  "Kia": ["Picanto", "Rio", "Stonic", "Ceed", "Ceed Sportswagon", "ProCeed", "XCeed", "Sportage", "Sorento", "Niro", "Soul", "Stinger", "Carens", "Venga", "Optima"],
  "Lancia": ["Ypsilon", "Delta", "Musa", "Thema", "Voyager"],
  "Leapmotor": [],
  "Lexus": ["IS", "LC", "RC", "GS"],
  "Lynk & Co": [],
  "Maserati": ["Grecale", "GranTurismo", "MC20", "Levante", "Ghibli", "Quattroporte"],
  "Mazda": ["Mazda2", "Mazda3", "Mazda6", "CX-3", "CX-30", "CX-5", "CX-60", "CX-80", "MX-5"],
  "Mercedes-Benz": ["Classe A", "Classe B", "Classe C", "Classe E", "Classe S", "CLA", "CLS", "GLA", "GLB", "GLC", "GLE", "GLS", "Classe G", "Classe T", "Classe V", "Vito", "Citan", "SL", "AMG GT"],
  "MG": ["MG3", "ZS", "HS"],
  "MINI": ["Cooper", "Cooper Cabrio", "Countryman", "Clubman", "Paceman"],
  "Mitsubishi": ["Space Star", "Colt", "ASX", "Eclipse Cross", "Outlander", "L200"],
  "Nissan": ["Micra", "Juke", "Qashqai", "X-Trail", "Navara", "Townstar", "Note", "Pulsar", "Pathfinder", "370Z", "GT-R"],
  "NIO": [],
  "Omoda": ["Omoda 5"],
  "Opel": ["Corsa", "Astra", "Astra Sports Tourer", "Mokka", "Crossland", "Grandland", "Frontera", "Insignia", "Zafira", "Combo", "Vivaro", "Movano", "Adam", "Karl", "Meriva"],
  "Peugeot": ["108", "208", "2008", "308", "308 SW", "3008", "408", "5008", "508", "Rifter", "Partner", "Traveller", "Expert", "Boxer"],
  "Polestar": [],
  "Porsche": ["911", "718 Boxster", "718 Cayman", "Macan", "Cayenne", "Panamera"],
  "Renault": ["Twingo", "Clio", "Captur", "Megane", "Arkana", "Austral", "Symbioz", "Espace", "Rafale", "Kadjar", "Koleos", "Scenic", "Talisman", "Kangoo", "Trafic", "Master"],
  "SEAT": ["Mii", "Ibiza", "Arona", "Leon", "Leon Sportstourer", "Ateca", "Tarraco", "Alhambra"],
  "Škoda": ["Citigo", "Fabia", "Scala", "Kamiq", "Octavia", "Karoq", "Kodiaq", "Superb", "Rapid", "Yeti"],
  "Smart": ["ForTwo", "ForFour"],
  "Subaru": ["Impreza", "XV", "Crosstrek", "Forester", "Outback", "Levorg", "BRZ", "WRX"],
  "Suzuki": ["Celerio", "Ignis", "Swift", "Swift Sport", "Baleno", "Vitara", "S-Cross", "Jimny", "Across"],
  "Tesla": [],
  "Toyota": ["Aygo", "Aygo X", "Yaris", "Yaris Cross", "GR Yaris", "Corolla", "Corolla Touring Sports", "C-HR", "RAV4", "Hilux", "Land Cruiser", "Proace", "Proace City", "GR86", "GR Supra", "Auris", "Avensis", "Verso"],
  "Volkswagen": ["up!", "Polo", "Golf", "Golf Variant", "T-Cross", "Taigo", "T-Roc", "Tiguan", "Tayron", "Touareg", "Passat", "Passat Variant", "Arteon", "Touran", "Sharan", "Caddy", "Multivan", "Transporter", "Caravelle", "California", "Amarok", "Scirocco", "Beetle"],
  "Volvo": ["XC40", "XC60", "XC90", "V40", "V60", "V90", "S60", "S90"],
  "XPeng": [],
  "Zeekr": []
});
function gruppiPerMarca(brand) {
  const nome = clean(brand);
  const elettriche = CAR_MODELS[nome] || [];
  const termiche = (CAR_MODELS_TERMICI[nome] || []).filter((model) => !elettriche.includes(model));
  return { elettriche, termiche };
}
function motoreDichiarato(vehicle = {}) {
  const tendina = doc?.querySelector?.("#ed-body select[data-ev-tipo]");
  if (tendina) return tipoMotore(tendina.value);
  return tipoMotore(vehicle?.tipo);
}
function riordinaIModelli() {
  const panel = doc?.querySelector?.("#ed-body [data-ev-appearance]");
  const brandSelect = panel?.querySelector?.("select[data-brand]");
  const modelSelect = panel?.querySelector?.("select[data-model]");
  if (!brandSelect || !modelSelect) return false;
  modelSelect.innerHTML = modelOptions(
    brandSelect.value,
    clean(modelSelect.value),
    motoreDichiarato({}),
    panel.dataset.dmMezzo === "moto"
  );
  return true;
}
function actualVersion() {
  const info = root.DashboardModernModules?.diagnostics?.BUILD_INFO;
  return clean(info?.dashboardVersion || info?.integrationVersion || "");
}
function modelsForBrand(brand, moto = false) {
  if (moto) return modelliDellaMoto(brand);
  const { elettriche, termiche } = gruppiPerMarca(brand);
  return [...elettriche, ...termiche];
}
function chiaveDellaScheda({ current, bozza } = evVisual()) {
  if (bozza) return "bozza";
  if (current) return clean(current[VEHICLE_KEY_FIELD]) || "senza-uid";
  return "casa";
}
function mezzoInScheda(visual = evVisual()) {
  const riga = doc?.querySelector?.("#ed-body [data-ev-mezzo-riga]");
  if (riga && riga.dataset.dmPer === chiaveDellaScheda(visual))
    return mezzoDelVeicolo(riga.dataset.dmMezzo);
  if (visual.bozza) return "";
  if (visual.current) return mezzoDelVeicolo(visual.current[MEZZO_FIELD]);
  return mezzoDelVeicolo(readJson(MEZZO_DI_CASA_KEY, ""));
}
function marchePerIlMezzo(moto) {
  return moto ? [...MOTO_BRANDS] : CAR_BRANDS.map((item) => item.name);
}
function opzioniDelleMarche(moto, scelta = "") {
  const marche = marchePerIlMezzo(moto);
  const corrente = clean(scelta);
  const fuoriElenco = corrente && !marche.includes(corrente) ? `<option value="${esc(corrente)}" selected>${esc(corrente)}</option>` : "";
  return `<option value="">— ${t("Seleziona marchio", "Choose brand")} —</option>${fuoriElenco}${marche.map(
    (nome) => `<option value="${esc(nome)}" ${nome === corrente ? "selected" : ""}>${esc(nome)}</option>`
  ).join("")}`;
}
function marchioDelRiquadro(marca, moto, misura = 56) {
  if (moto && !clean(marca)) return disegnoDiCasa("moto", { misura, ripiego: "ev" });
  return carBrandVisual(marca, misura);
}
function rivestiPerIlMezzo(panel = doc?.querySelector?.("#ed-body [data-ev-appearance]")) {
  if (!panel) return false;
  const mezzo = mezzoInScheda();
  if (panel.dataset.dmMezzo === (mezzo || "auto")) return false;
  const moto = mezzo === "moto";
  panel.dataset.dmMezzo = mezzo || "auto";
  const brandSelect = panel.querySelector("select[data-brand]");
  const modelSelect = panel.querySelector("select[data-model]");
  if (!brandSelect || !modelSelect) return false;
  const marcaPrima = clean(brandSelect.value);
  const resta = marchePerIlMezzo(moto).includes(marcaPrima) ? marcaPrima : "";
  brandSelect.innerHTML = opzioniDelleMarche(moto, resta);
  brandSelect.value = resta;
  const titolo = panel.querySelector(".ed-sec-title");
  if (titolo)
    titolo.textContent = moto ? `🏍️ ${t("Marchio e modello della moto", "Motorcycle brand and model")}` : `🚘 ${t("Marchio e modello del veicolo", "Vehicle brand and model")}`;
  brandSelect.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}
function modelBelongsToBrand(brand, value, moto = false) {
  if (!clean(value)) return false;
  if (moto) return eUnModelloDellaMarca(brand, value);
  return modelsForBrand(brand).some((model) => stessoModello(value, model));
}
function brandForModel(value) {
  if (!clean(value)) return "";
  for (const brand of Object.keys(CAR_MODELS)) {
    if (modelsForBrand(brand).some((model) => stessoModello(value, model))) return brand;
  }
  return "";
}
function effectiveBrand(vehicle = {}) {
  const explicit = clean(vehicle.brand);
  return explicit || brandForModel(vehicle.model || vehicle.name);
}
function effectiveModel(vehicle = {}) {
  const explicit = clean(vehicle.model);
  if (explicit) return explicit;
  const byName = brandForModel(vehicle.name);
  return byName ? clean(vehicle.name) : "";
}
function modelOptions(brand, selected = "", tipo = "", moto = false) {
  const current = clean(selected);
  const voce = (model) => `<option value="${esc(model)}" ${model === current ? "selected" : ""}>${esc(model)}</option>`;
  if (moto) {
    const modelli = modelliDellaMoto(brand);
    const fuori = current && !modelli.includes(current) ? voce(current) : "";
    return [`<option value="">— ${t("Seleziona modello", "Choose model")} —</option>`, fuori, ...modelli.map(voce)].join("");
  }
  const { elettriche, termiche } = gruppiPerMarca(brand);
  const gruppo = (etichetta, values) => values.length ? `<optgroup label="${esc(etichetta)}">${values.map(voce).join("")}</optgroup>` : "";
  const fuoriCatalogo = current && !elettriche.includes(current) && !termiche.includes(current) ? voce(current) : "";
  const aCarburante = gruppo(t("Benzina, diesel, GPL", "Petrol, diesel, LPG"), termiche);
  const aBatteria = gruppo(t("Elettriche e ibride", "Electric and hybrid"), elettriche);
  const ordinati = tipoMotore(tipo) === "termica" ? [aCarburante, aBatteria] : [aBatteria, aCarburante];
  return [`<option value="">— ${t("Seleziona modello", "Choose model")} —</option>`, fuoriCatalogo, ...ordinati].join("");
}
function iconMarkup(value, size = 38) {
  try {
    return root.cdIconMarkup?.(value, size) || esc(value);
  } catch (_error) {
    return esc(value);
  }
}
function openVisualPicker(input, kind = "room") {
  return Boolean(
    root.DashboardModernIconEngine?.openPicker?.(input, kind, { autofocus: false })
  );
}
function decorateRoomModal() {
  const modal = doc?.getElementById("dm-room-editor-modal");
  if (!modal || modal.dataset.dmPersonalized === "true") return;
  modal.dataset.dmPersonalized = "true";
  const input = modal.querySelector('input[name="icon"]');
  const row = input?.closest(".dm-unified-icon-row");
  const preview = modal.querySelector("[data-room-icon-preview]");
  if (!input || !row || !preview) return;
  row.querySelectorAll(".dm-visual-pick-btn").forEach((node) => node.remove());
  preview.classList.add("dm-visual-trigger");
  preview.setAttribute("role", "button");
  preview.setAttribute("tabindex", "0");
  preview.setAttribute("aria-label", t("Scegli icona stanza", "Choose room icon"));
  const open = () => openVisualPicker(input, "room");
  preview.addEventListener("click", open);
  preview.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  });
  const refresh = () => {
    preview.innerHTML = roomVisual(input.value, 52) || iconMarkup(input.value || "mdi:home", 42);
  };
  input.addEventListener("input", refresh);
  refresh();
}
function decorateActionModal() {
  const modal = doc?.getElementById("dm-action-editor-modal");
  if (!modal || modal.dataset.dmPersonalized === "true") return;
  modal.dataset.dmPersonalized = "true";
  const form = modal.querySelector("form");
  const input = form?.elements?.icon;
  const row = input?.closest(".dm-unified-icon-row");
  const preview = form?.querySelector?.("[data-action-icon-preview]");
  if (!input || !row || !preview) return;
  const unlock = () => {
    input.readOnly = false;
    input.closest("label")?.classList.remove("dm-canonical-icon");
  };
  unlock();
  form.elements.type?.addEventListener("change", () => root.queueMicrotask?.(unlock));
  row.querySelectorAll(".dm-visual-pick-btn").forEach((node) => node.remove());
  preview.classList.add("dm-visual-trigger");
  preview.setAttribute("role", "button");
  preview.setAttribute("tabindex", "0");
  preview.setAttribute("aria-label", t("Scegli icona azione", "Choose action icon"));
  const open = () => openVisualPicker(input, "action");
  preview.addEventListener("click", open);
  preview.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  });
  const refresh = () => {
    preview.innerHTML = actionVisual(input.value, 46) || iconMarkup(input.value, 40);
  };
  input.addEventListener("input", refresh);
  input.addEventListener("change", refresh);
  refresh();
}
function temperatureRoomVisuals() {
  const store2 = root.DashboardModernModules?.store;
  if (!store2) return;
  const rooms = (store2.peekSection ? store2.peekSection("rooms") : store2.getSection?.("rooms")) || [];
  doc?.querySelectorAll?.(".dm-temperature-card[data-room-id]").forEach((card) => {
    const room = rooms.find((item) => clean(item.id) === clean(card.dataset.roomId));
    const target = card.querySelector(".dm-temperature-card-icon");
    if (!room || !target) return;
    const visual = roomVisual(room.icon || room.name, 42);
    if (visual) target.innerHTML = visual;
  });
  const formInput = doc?.getElementById("dm-temperature-icon");
  if (formInput) {
    const row = formInput.closest(".dm-icon-field");
    const old = row?.querySelector(".dm-icon-picker");
    if (old) old.dataset.dmRoomCatalog = "true";
  }
}
function decorateRoomEditorRows() {
  if (clean(doc?.querySelector?.(".ed-tab.active")?.dataset?.tab) !== "stanze") return false;
  const rooms = root.DashboardModernModules?.store?.getSection?.("rooms") || readJson("cd_stanze", []);
  let changed = false;
  doc?.querySelectorAll?.('[data-dm-edit-kind="room"][data-dm-edit-index]').forEach((edit) => {
    const room = rooms[Number(edit.dataset.dmEditIndex)];
    const row = edit.closest(".ed-row");
    const main = row?.querySelector(".ed-row-main");
    if (!room || !main) return;
    let visual = row.querySelector(".dm-room-list-icon");
    if (!visual) {
      visual = doc.createElement("span");
      visual.className = "dm-room-list-icon";
      row.prepend(visual);
      changed = true;
    }
    const motore = root.DashboardModernIconEngine;
    if (motore?.render) motore.render(visual, "room", room.icon || room.name || "mdi:home", { size: 34 });
    else {
      const markup = roomVisual(room.icon || room.name, 34) || iconMarkup(room.icon || "mdi:home", 30);
      scriviSeCambia(visual, markup);
    }
    const label = main.querySelector(".ed-row-new");
    if (label) label.textContent = clean(room.name) || t("Stanza", "Room");
    main.dataset.dmRoomIconVisible = "true";
  });
  return changed;
}
function ownedElsewhere(button) {
  return Boolean(button?.closest?.("[data-dm-icon-owner]"));
}
function decorateLegacyIconPickers() {
  doc?.querySelectorAll?.("button.dm-icon-picker").forEach((button) => {
    if (ownedElsewhere(button)) return;
    const targetId = clean(button.dataset.iconTarget || button.dataset.entityTarget);
    const input = targetId && doc.getElementById(targetId) || button.closest(".dm-icon-field,.ed-form-row")?.querySelector("input.ed-icon-input,input");
    if (!input) return;
    const explicitCategory = clean(button.dataset.iconCategory || input.dataset.iconCategory);
    const looksLikeRoom = explicitCategory === "rooms" || /room|stanza|ed-st|floor/i.test(`${input.id || ""} ${button.title || ""} ${button.getAttribute("onclick") || ""}`);
    const category = looksLikeRoom ? "rooms" : explicitCategory;
    button.classList.add("dm-icon-preview-button");
    button.setAttribute("aria-label", category === "rooms" ? t("Scegli icona stanza", "Choose room icon") : t("Scegli icona", "Choose icon"));
    const refresh = () => {
      if (ownedElsewhere(button)) return;
      const value = clean(input.value);
      button.innerHTML = category === "rooms" ? roomVisual(value, 34) || iconMarkup(value || "mdi:home", 30) : actionVisual(value, 34) || iconMarkup(value || "mdi:star", 30);
    };
    if (button.dataset.dmVisualBound !== "true") {
      button.dataset.dmVisualBound = "true";
      input.addEventListener("input", refresh);
      input.addEventListener("change", refresh);
    }
    refresh();
  });
}
function sectionNames() {
  const value = readJson("cd_section_names", {});
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
var PAGE_ALIASES = Object.freeze({ appliances: "appliances-main", "appliances-main": "appliances-main", temp: "temp", clima: "clima", boiler: "boiler", server: "server" });
function setTitleText(node, value) {
  if (!node || !value) return;
  const icon = node.querySelector?.(".icon,.ed-icon,.appl-icon");
  if (!icon && !node.children.length) {
    node.textContent = value;
    return;
  }
  const textNode = [...node.childNodes].find((child) => child.nodeType === Node.TEXT_NODE && clean(child.textContent));
  if (textNode) textNode.textContent = ` ${value}`;
  else if (!node.querySelector?.("[data-dm-section-name]")) node.insertAdjacentHTML("beforeend", `<span data-dm-section-name>${esc(value)}</span>`);
}
var EDITOR_TABS_FOR_SECTION = Object.freeze({
  home: ["sez0"],
  energy: ["sez1"],
  ev: ["sez2"],
  solar: ["sez3"],
  security: ["sez4"],
  server: ["sez6"],
  temp: ["sez7"],
  actions: ["sez8"],
  clima: ["sez9"],
  "appliances-main": ["appliances"],
  tapparelle: ["tapp"],
  irrigazione: ["irr"],
  piscina: ["pool"]
});
function replaceButtonLabel(button, value) {
  if (!button || !value) return;
  const textNodes = [...button.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && clean(node.textContent));
  const target = textNodes.at(-1);
  if (target) target.textContent = ` ${value}`;
  else {
    const label = button.querySelector("[data-dm-config-name]") || doc.createElement("span");
    label.dataset.dmConfigName = "true";
    label.textContent = value;
    if (!label.isConnected) button.append(label);
  }
}
function applySectionNames() {
  const names = sectionNames();
  Object.entries(names).forEach(([rawKey, name]) => {
    const value = clean(name);
    if (!value) return;
    const key = PAGE_ALIASES[rawKey] || rawKey;
    doc?.querySelectorAll?.(`.tab[data-tab="${CSS.escape(key)}"] .text`).forEach((node) => {
      node.textContent = value;
    });
    if (rawKey === "appliances") doc?.querySelectorAll?.('.tab[data-tab="appliances-main"] .text').forEach((node) => {
      node.textContent = value;
    });
    for (const editorTab of EDITOR_TABS_FOR_SECTION[key] || []) {
      doc?.querySelectorAll?.(`.ed-tab[data-tab="${CSS.escape(editorTab)}"]:not([data-dm-vista-nome])`).forEach((button) => replaceButtonLabel(button, value));
    }
    doc?.querySelectorAll?.(`.ed-row[data-section-key="${CSS.escape(key)}"] .ed-row-new`).forEach((node) => {
      const raw = clean(node.textContent);
      const icon = raw.match(/^[^\p{L}\p{N}]+/u)?.[0] || "";
      node.textContent = `${icon}${value}`;
    });
    const page = doc?.getElementById?.(`page-${key}`);
    const selectors = key === "energy" ? [".ed-title-text h2"] : key === "appliances-main" ? [".appl-main-title"] : [".sec-header h1", ".sec-header h2", ".page-title", "h2.section-title"];
    for (const selector of selectors) {
      const target = page?.querySelector?.(selector);
      if (target) {
        setTitleText(target, value);
        break;
      }
    }
  });
}
function renameSection(key, current) {
  const modal = doc.createElement("div");
  modal.className = "dm-section-modal";
  modal.id = "dm-section-rename-modal";
  modal.innerHTML = `<section class="dm-section-dialog" role="dialog" aria-modal="true"><header><strong>✏️ ${t("Rinomina sezione", "Rename section")}</strong><button type="button" data-close aria-label="${t("Chiudi", "Close")}">✕</button></header><form data-form><label class="ed-slot"><span class="ed-slot-lbl">${t("Nome sezione", "Section name")}</span><input class="ed-input" name="name" value="${esc(current)}" required></label><footer><button type="button" class="ed-btn-add" data-close>${t("Annulla", "Cancel")}</button><button type="submit" class="ed-save-btn">💾 ${t("Salva", "Save")}</button></footer></form></section>`;
  doc.body.append(modal);
  modal.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => modal.remove()));
  modal.querySelector("form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = clean(event.currentTarget.elements.name.value);
    if (!value) return;
    const names = sectionNames();
    names[key] = value;
    if (key === "appliances-main") names.appliances = value;
    writeJsonIfChanged("cd_section_names", names);
    applySectionNames();
    modal.remove();
    schedule();
  });
  root.setTimeout?.(() => modal.querySelector("input")?.select(), 30);
}
function ensureSectionRenamer() {
  const body = doc?.getElementById("ed-body");
  if (!body) return;
  body.querySelectorAll("[data-section-renamer]").forEach((node) => node.remove());
  const intro = [...body.querySelectorAll(".ed-intro")].find((node) => /ordine navbar|navbar order/i.test(clean(node.textContent)));
  if (!intro) return;
  const keys = typeof root.cdNavKeys === "function" ? root.cdNavKeys() : [];
  if (!Array.isArray(keys) || !keys.length) return;
  const elenco = intro.nextElementSibling?.matches?.("[data-dm-ordine-barra]") ? intro.nextElementSibling : null;
  let row = elenco ? elenco.firstElementChild : intro.nextElementSibling;
  for (const key of keys) {
    while (row && !row.classList.contains("ed-row")) row = row.nextElementSibling;
    if (!row) break;
    row.dataset.sectionKey = key;
    const main = row.querySelector(".ed-row-main");
    const labelNode = main?.querySelector(".ed-row-new");
    if (main && !main.querySelector("[data-rename]")) {
      const button = doc.createElement("button");
      button.type = "button";
      button.className = "dm-inline-rename";
      button.dataset.rename = "true";
      button.setAttribute("aria-label", t("Rinomina sezione", "Rename section"));
      button.textContent = "✏️";
      button.addEventListener("click", () => {
        const currentNames = sectionNames();
        const persisted = clean(currentNames[key] || (key === "appliances-main" ? currentNames.appliances : ""));
        const rendered = clean(labelNode?.textContent).replace(/^\S+\s*/, "");
        renameSection(key, persisted || rendered || key);
      });
      main.append(button);
    }
    row = row.nextElementSibling;
  }
}
function evVisual() {
  const cars = profiles();
  const current = cars.length ? editedVehicle(cars) : null;
  const active = current ? cars.indexOf(current) : -1;
  return { cars, active, current, bozza: bozzaAperta(), fallback: readJson("cd_ev_visual", {}) };
}
async function saveEvAppearance(brand, model) {
  const { cars, active, current } = evVisual();
  const nomeInScheda = clean(doc?.getElementById("ed-evcar-name")?.value);
  const inBozza = Boolean(nomeInScheda) && Array.isArray(cars) && !cars.some((car) => clean(car?.name) === nomeInScheda);
  if (inBozza) {
    schedule();
    return;
  }
  const store2 = root.DashboardModernModules?.store;
  if (current?.id && typeof store2?.updateItem === "function") {
    await store2.updateItem("ev", current.id, { brand, model });
  } else if (Array.isArray(cars) && active >= 0 && cars[active]) {
    salvaAuto(cars.map((car, posto) => posto === active ? { ...car, brand, model } : car));
  } else {
    writeJsonIfChanged("cd_ev_visual", { brand, model });
  }
  root.cdEvCarsRefresh?.();
  root.dmRenderVehicleSelector?.();
  applyEvAppearance();
  schedule();
}
function applyEvAppearance() {
  const { cars, current, fallback, bozza } = evVisual();
  const visual = bozza ? {} : current || fallback || {};
  const brand = effectiveBrand(visual);
  const model = effectiveModel(visual);
  const picker = doc?.getElementById("ev-car-picker");
  picker?.querySelector?.(".dm-ev-brand-badge")?.remove?.();
  doc?.querySelectorAll?.(".dm-vehicle-profile-card[data-vehicle-key]").forEach((card) => {
    const chiave = clean(card.dataset.vehicleKey);
    const vehicle = chiave ? cars.find((car) => clean(car?.[VEHICLE_KEY_FIELD]) === chiave) : null;
    if (!vehicle) return;
    const inferredBrand = effectiveBrand(vehicle);
    const inferredModel = effectiveModel(vehicle);
    const icon = card.querySelector(".dm-vehicle-profile-icon");
    const name = card.querySelector(".dm-vehicle-profile-copy strong");
    if (inferredBrand && icon) icon.innerHTML = carBrandVisual(inferredBrand, 28);
    const nomeProprio = clean(vehicle.name);
    if (name) {
      const etichetta = nomeProprio || inferredModel;
      if (etichetta && name.textContent !== etichetta) name.textContent = etichetta;
    }
    if (inferredModel) card.title = [inferredBrand, inferredModel].filter(Boolean).join(" ");
    card.dataset.dmVehicleBrand = inferredBrand;
    card.dataset.dmVehicleModel = inferredModel;
  });
  const page = doc?.getElementById("page-ev");
  if (page) {
    page.dataset.dmEvBrand = brand;
    page.dataset.dmEvModel = model;
  }
}
function ensureEvAppearanceEditor() {
  const body = doc?.getElementById("ed-body");
  if (!body) return;
  const activeTab4 = clean(doc.querySelector(".ed-tab.active")?.dataset?.tab);
  if (activeTab4 !== "sez2") {
    body.querySelectorAll("[data-ev-appearance]").forEach((node) => node.remove());
    return;
  }
  const evAccordionBody = () => [...body.querySelectorAll(".ed-acc-body")].find(
    (node) => node.querySelector('.ed-slot-in[data-ref^="dm.ev_"]')
  );
  const existing = body.querySelector("[data-ev-appearance]");
  const bersaglio = evVisual().current;
  const uidBersaglio = clean(bersaglio?.uid);
  if (existing && clean(existing.dataset.dmVehicleUid) !== uidBersaglio) existing.remove();
  else if (existing) {
    rivestiPerIlMezzo(existing);
    const home = evAccordionBody();
    if (home) {
      if (existing.parentElement !== home) home.prepend(existing);
      state3.evHomeAttempts = 0;
    } else if ((state3.evHomeAttempts || 0) < 20) {
      state3.evHomeAttempts = (state3.evHomeAttempts || 0) + 1;
      root.setTimeout?.(schedule, 120);
    }
    return;
  }
  if (!evAccordionBody()) {
    if ((state3.evHomeAttempts || 0) < 20) {
      state3.evHomeAttempts = (state3.evHomeAttempts || 0) + 1;
      root.setTimeout?.(schedule, 120);
    }
    return;
  }
  state3.evHomeAttempts = 0;
  const { current, fallback, bozza } = evVisual();
  const visual = bozza ? {} : current || fallback || {};
  const panel = doc.createElement("section");
  panel.className = "ed-form dm-ev-appearance";
  panel.dataset.evAppearance = "true";
  panel.dataset.dmVehicleUid = clean(current?.uid);
  if (bozza) panel.dataset.dmVehicleDraft = "true";
  const moto = mezzoInScheda() === "moto";
  panel.dataset.dmMezzo = moto ? "moto" : "auto";
  const brand = moto ? clean(visual.brand) : effectiveBrand(visual) || clean(visual.brand);
  const model = moto ? clean(visual.model) : effectiveModel(visual);
  panel.innerHTML = `<div class="ed-sec-title">${moto ? `🏍️ ${t("Marchio e modello della moto", "Motorcycle brand and model")}` : `🚘 ${t("Marchio e modello del veicolo", "Vehicle brand and model")}`}</div><div class="ed-intro">${t("Il logo viene associato automaticamente al marchio. Il modello sostituisce la vecchia icona auto generica.", "The logo is automatically associated with the brand. The model replaces the old generic car icon.")}</div><div class="dm-ev-appearance-grid"><button type="button" class="dm-brand-preview dm-visual-trigger" data-brand-preview aria-label="${t("Scegli brand auto", "Choose car brand")}">${marchioDelRiquadro(brand, moto, 56)}<span class="dm-ev-brand-copy"><b>${esc(brand)}</b>${model ? `<small>${esc(model)}</small>` : ""}</span></button><label class="dm-ev-appearance-field"><span>${t("Marchio", "Brand")}</span><select class="ed-input" data-brand>${opzioniDelleMarche(moto, brand)}</select></label><label class="dm-ev-appearance-field"><span>${t("Modello", "Model")}</span><select class="ed-input" data-model>${modelOptions(brand, model, motoreDichiarato(visual), moto)}</select></label></div><button type="button" class="ed-save-btn" data-save>💾 ${t("Salva brand e modello", "Save brand and model")}</button>`;
  evAccordionBody().prepend(panel);
  const brandSelect = panel.querySelector("select[data-brand]");
  const modelSelect = panel.querySelector("select[data-model]");
  const refreshPreview = () => {
    const selectedBrand = clean(brandSelect.value);
    const selectedModel = clean(modelSelect.value);
    const preview = panel.querySelector("[data-brand-preview]");
    preview.innerHTML = `${marchioDelRiquadro(selectedBrand, panel.dataset.dmMezzo === "moto", 56)}<span class="dm-ev-brand-copy"><b>${esc(selectedBrand)}</b>${selectedModel ? `<small>${esc(selectedModel)}</small>` : ""}</span>`;
    preview.dataset.dmBeta11EvPreview = "true";
    preview.dataset.dmBeta11Brand = selectedBrand.toLowerCase();
    preview.dataset.dmCurrentBrand = selectedBrand;
    preview.querySelector(".dm-car-brand,.dm-leapmotor-mark")?.setAttribute("data-dm-beta11-logo", "true");
    const copy = preview.querySelector(".dm-ev-brand-copy");
    if (copy) {
      copy.dataset.dmBeta11Copy = "true";
      copy.querySelector("b")?.setAttribute("title", selectedBrand);
      copy.querySelector("small")?.setAttribute("title", selectedModel);
    }
  };
  brandSelect.addEventListener("change", () => {
    const previous = clean(modelSelect.value);
    const diMoto = panel.dataset.dmMezzo === "moto";
    modelSelect.innerHTML = modelOptions(
      brandSelect.value,
      modelBelongsToBrand(brandSelect.value, previous, diMoto) ? previous : "",
      motoreDichiarato(visual),
      diMoto
    );
    refreshPreview();
  });
  modelSelect.addEventListener("change", refreshPreview);
  refreshPreview();
  panel.querySelector("[data-brand-preview]").addEventListener("click", () => {
    if (panel.dataset.dmMezzo === "moto") brandSelect.focus();
    else openVisualPicker(brandSelect, "car");
  });
  panel.querySelector("[data-save]").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    panel.dataset.saved = "saving";
    try {
      const livePanel = button.closest("[data-ev-appearance]") || panel;
      const liveBrand = clean(livePanel?.querySelector("select[data-brand]")?.value);
      const liveModel = clean(livePanel?.querySelector("select[data-model]")?.value);
      const diMoto = livePanel?.dataset?.dmMezzo === "moto";
      if (!liveBrand) throw new Error(t("Seleziona un marchio.", "Choose a brand."));
      if (!liveModel) throw new Error(t("Seleziona un modello.", "Choose a model."));
      if (!modelBelongsToBrand(liveBrand, liveModel, diMoto)) throw new Error(t("Il modello selezionato non appartiene al marchio scelto.", "The selected model does not belong to the chosen brand."));
      await saveEvAppearance(liveBrand, liveModel);
      panel.dataset.saved = "true";
    } catch (error) {
      panel.dataset.saved = "error";
      console.error("[DashboardModern] EV appearance save failed", error);
    } finally {
      button.disabled = false;
    }
  });
}
function correctDisplayedVersion() {
  const version = actualVersion();
  if (!version) return;
  const scopes = [doc?.getElementById("page-config"), doc?.getElementById("ed-body"), doc?.getElementById("editor-modal")].filter(Boolean);
  scopes.forEach((scope) => {
    const walker = doc.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const text = node.nodeValue || "";
      if (/v0\.14\.0\b/.test(text)) node.nodeValue = text.replace(/v0\.14\.0\b/g, `v${version}`);
    });
  });
}
function schedule() {
  if (state3.frame) return;
  const run5 = () => {
    state3.frame = 0;
    decorateRoomModal();
    decorateActionModal();
    decorateLegacyIconPickers();
    temperatureRoomVisuals();
    decorateRoomEditorRows();
    ensureSectionRenamer();
    ensureEvAppearanceEditor();
    applySectionNames();
    applyEvAppearance();
    correctDisplayedVersion();
  };
  state3.frame = root.requestAnimationFrame?.(run5) || root.setTimeout?.(run5, 0);
}
function subscribeStore() {
  if (state3.subscribed) return;
  const store2 = root.DashboardModernModules?.store;
  if (typeof store2?.subscribe !== "function") return;
  state3.subscribed = true;
  store2.subscribe(() => schedule());
}
function installStyles() {
  installStyle("dm-personalization-style", `
    .dm-visual-picker{z-index:100020!important}.dm-picker-dialog{width:min(760px,calc(100vw - 24px))!important;max-height:min(82vh,760px)!important}.dm-picker-search{padding:14px 18px 6px}.dm-picker-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px;padding:12px 18px 20px;overflow:auto}.dm-picker-option{display:grid;place-items:center;gap:7px;min-height:108px;padding:10px;border:1px solid var(--divider-color,#dbe4ee);border-radius:16px;background:var(--card-background-color,#fff);color:var(--text,#0f172a);cursor:pointer}.dm-picker-option:hover{border-color:var(--primary-color,#0ea5e9);transform:translateY(-1px)}.dm-picker-option b{font-size:12px;line-height:1.2;text-align:center}.dm-picker-option[hidden]{display:none!important}.dm-picker-visual{display:grid;place-items:center;min-width:52px;min-height:52px}.dm-room-art{display:inline-grid;place-items:center;color:var(--primary-color,#0ea5e9)}
    /* Il marchio non prende l'accento della plancia: quelli che un colore ce
       l'hanno se lo scrivono addosso, e quelli che non ce l'hanno — i marchi
       sostanzialmente neri, lasciati apposta senza — devono seguire
       l'inchiostro di dove stanno, non diventare azzurri. */
    .dm-car-brand{display:grid;place-items:center;color:inherit}.dm-action-glyph{display:inline-grid;place-items:center;color:var(--primary-color,#0ea5e9);line-height:1}.dm-action-glyph svg{display:block!important;max-width:100%!important;max-height:100%!important}
    /* La pastiglia del marchio, nel selettore dell'auto, la dimensiona il
       modulo che le ha dato la forma giusta sul telefono. Qui c'erano cinque
       misure che ne correggevano altrettante, tutte perdenti: la pastiglia da
       94 pixel contro 96, il marchio 88x54 contro 82x44. Resta il modo in cui
       l'immagine riempie la pastiglia, che nessuno contende. */
    #dm-visual-picker[data-kind="car"] .dm-picker-visual .dm-car-brand img,#dm-visual-picker[data-kind="car"] .dm-picker-visual .dm-car-brand svg{display:block!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;object-fit:contain!important}
    .dm-unified-icon-row{grid-template-columns:72px minmax(0,1fr)!important}.dm-visual-pick-btn{display:none!important}.dm-visual-trigger,.dm-icon-preview-button{cursor:pointer!important;transition:transform .15s ease,box-shadow .15s ease!important}.dm-visual-trigger:hover,.dm-icon-preview-button:hover{transform:translateY(-1px)!important}.dm-unified-icon-preview.dm-visual-trigger,.dm-action-icon-preview.dm-visual-trigger{display:grid!important;place-items:center!important;width:72px!important;height:72px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:18px!important;background:var(--secondary-background-color,#eef3f8)!important}/* Il quadratino dell'icona era l'unico controllo della configurazione vestito
       dal browser. Gli si diceva quanto grande e quanto arrotondato, mai di che
       colore: senza una regola sul bordo restava quello di serie — due pixel neri
       in rilievo su un grigio che non e' di nessun tema — mentre ogni cosa
       intorno ha il filo chiaro del tema e il fondo della plancia. Nel Report,
       dove i quadratini stanno in fila accanto ai pulsanti che spostano la voce,
       si vedeva benissimo: stessa riga, due stili diversi. Il vestito e' quello
       del riquadro grande qui accanto, in piccolo, e vale per ogni casella
       dell'icona — non solo per quelle che arrivano a disegnare l'anteprima. */
    .dm-icon-picker{border:1px solid var(--divider-color,#dbe4ee)!important;background:var(--secondary-background-color,#eef3f8)!important;color:var(--text,#0f172a)!important;cursor:pointer!important}
    #editor-modal[data-dm-editor-theme="dark"] .dm-icon-picker{border-color:var(--dm-editor-border,#31405f)!important;background:var(--dm-editor-control,#212d4c)!important;color:var(--dm-editor-text,#edf4ff)!important}
    .dm-icon-picker.dm-icon-preview-button{display:grid!important;place-items:center!important;min-width:54px!important;width:54px!important;height:54px!important;padding:0!important;border-radius:14px!important;font-size:0!important}.dm-temperature-card-icon{display:grid!important;place-items:center!important;width:52px!important;height:52px!important;border-radius:16px!important;background:color-mix(in srgb,var(--primary-color,#0ea5e9) 10%,transparent)!important;overflow:hidden!important}.dm-temperature-form{border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:20px!important;padding:18px!important;background:var(--card-background-color,#fff)!important;display:grid!important;gap:14px!important}.dm-temperature-form>.ed-slot{margin:0!important}.dm-temperature-actions{display:flex!important;gap:10px!important;justify-content:flex-end!important}
    .dm-room-list-icon{display:grid!important;place-items:center!important;align-self:center!important;width:48px!important;height:48px!important;min-width:48px!important;border-radius:14px!important;background:color-mix(in srgb,var(--primary-color,#0ea5e9) 10%,transparent)!important;color:var(--primary-color,#0ea5e9)!important}.ed-row:has(>.dm-room-list-icon){display:grid!important;grid-template-columns:52px minmax(0,1fr) 48px 48px!important;gap:10px!important;align-items:center!important}.ed-row:has(>.dm-room-list-icon)>.ed-row-main{display:block!important;min-width:0!important}
    .dm-inline-rename{display:grid;place-items:center;position:absolute;right:8px;top:50%;transform:translateY(-50%);width:38px;height:38px;border:1px solid color-mix(in srgb,var(--primary-color,#0ea5e9) 28%,var(--divider-color,#dbe4ee));border-radius:12px;background:color-mix(in srgb,var(--primary-color,#0ea5e9) 8%,var(--card-background-color,#fff));cursor:pointer}.ed-row[data-section-key] .ed-row-main{position:relative;padding-right:48px!important}
    .dm-ev-appearance{margin:12px 0 18px!important}.dm-ev-appearance-grid{display:grid;grid-template-columns:auto minmax(190px,1fr) minmax(220px,1fr);gap:12px;align-items:end;margin:12px 0}.dm-ev-appearance-field{display:grid!important;gap:6px!important;min-width:0!important}.dm-ev-appearance-field>span{font-size:12px!important;font-weight:850!important;color:var(--secondary-text-color,#64748b)!important}.dm-brand-preview{box-sizing:border-box;display:grid;grid-template-columns:112px minmax(0,1fr);align-items:center;gap:12px;width:100%;min-height:88px;border:1px solid var(--divider-color,#dbe4ee);border-radius:16px;background:var(--secondary-background-color,#eef3f8);padding:12px;cursor:pointer;color:var(--text,#0f172a);overflow:hidden;text-align:left}.dm-brand-preview>.dm-car-brand{display:grid;place-items:center;width:108px!important;max-width:108px!important;height:48px!important;max-height:48px!important;margin:0!important;overflow:hidden}.dm-brand-preview>.dm-car-brand img,.dm-brand-preview>.dm-car-brand svg{width:100%!important;height:100%!important;object-fit:contain!important}.dm-ev-brand-copy{display:grid!important;gap:2px!important;min-width:0!important}.dm-ev-brand-copy b,.dm-ev-brand-copy small{overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}.dm-ev-brand-copy small{font-size:10px!important;color:var(--secondary-text-color,#64748b)!important}.dm-ev-brand-badge{display:inline-flex;align-items:center;gap:7px;margin-right:10px}.dm-ev-brand-badge>.dm-car-brand{width:58px!important;max-width:58px!important;height:34px!important}.dm-ev-brand-badge>.dm-car-brand img,.dm-ev-brand-badge>.dm-car-brand svg{width:100%!important;height:100%!important;object-fit:contain!important}
    #page-clima .clima-dashboard{max-width:1180px!important;margin-inline:auto!important}#page-clima .clima-premium-grid{display:grid!important;align-items:start!important}#page-clima .clima-premium-grid>:not([style*="grid-column"]){box-sizing:border-box!important;min-height:300px!important;height:clamp(300px,38vw,390px)!important;max-height:390px!important;border-radius:24px!important;padding:18px!important;overflow:hidden!important}#page-clima [class*="clima-controls"],#page-clima [class*="clima-ctl"]{margin-top:auto!important}
    #ed-body [data-dm-edit-kind="action"]{border-radius:14px!important}#ed-body [data-dm-edit-kind="action"]+button{border-radius:12px!important}
    @media(max-width:560px){.dm-brand-preview{grid-template-columns:92px minmax(0,1fr);gap:9px;padding:10px}.dm-brand-preview>.dm-car-brand{width:88px!important;max-width:88px!important;height:44px!important;max-height:44px!important}}
    @media(max-width:760px){.dm-ev-appearance-grid{grid-template-columns:1fr}.dm-brand-preview{grid-column:1}.dm-picker-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.dm-picker-option{min-height:102px;padding:8px}.dm-unified-icon-row{grid-template-columns:64px minmax(0,1fr)!important}.dm-unified-icon-preview.dm-visual-trigger,.dm-action-icon-preview.dm-visual-trigger{width:64px!important;height:64px!important}.dm-inline-rename{right:5px;width:36px;height:36px}.ed-row:has(>.dm-room-list-icon){grid-template-columns:48px minmax(0,1fr) 44px 44px!important}#page-clima .cp-card{aspect-ratio:auto!important;height:auto!important;max-height:none!important}#page-clima .clima-premium-grid>:not([style*="grid-column"]){aspect-ratio:auto!important;min-height:270px!important;height:auto!important;max-height:none!important;padding:14px!important}}
  `);
}
function installPersonalizationSection() {
  if (!doc || state3.installed) return;
  state3.installed = true;
  installStyles();
  doc.addEventListener("click", (event) => {
    const edit = event.target?.closest?.('[data-dm-edit-kind="action"]');
    if (edit) state3.actionEditIndex = Number(edit.dataset.dmEditIndex);
    const roomPicker = event.target?.closest?.('.dm-icon-picker[data-icon-category="rooms"],.dm-icon-picker[data-dm-room-catalog="true"],button[onclick*="dmIconPicker"][onclick*="rooms"]');
    if (roomPicker) {
      const targetId = roomPicker.dataset.iconTarget || roomPicker.closest(".dm-icon-field")?.querySelector("input")?.id || "ed-room-icon";
      const input = doc.getElementById(targetId) || roomPicker.previousElementSibling;
      if (input) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openVisualPicker(input, "room");
      }
    }
    if (event.target?.closest?.(
      ".ed-tab,[data-tab],[data-dm-edit-kind],.ed-btn-add,.ed-save-btn,.ed-del,[data-ev-edit],[data-ev-add-new],[data-ev-mezzo]"
    ))
      root.setTimeout?.(schedule, 0);
  }, true);
  root.addEventListener?.("dashboardmodern:legacy-ready", () => {
    for (const name of ["editorSwitch", "buildTempCards", "buildClimaCards", "cdApplyNavOrder", "cdApplyNavVis", "cdEvCarsRefresh", "editorRenderStanze"]) wrapFunction(name, `__dmPersonal_${name}`, schedule);
    subscribeStore();
    schedule();
  });
  root.addEventListener?.("dashboardmodern:runtime-ready", () => {
    subscribeStore();
    schedule();
  });
  root.addEventListener?.("dashboardmodern:period-bundle", schedule);
  doc.addEventListener("change", (event) => {
    if (event.target?.matches?.("select[data-ev-tipo]")) riordinaIModelli();
    if (event.target?.closest?.("#editor-modal,#ed-body,.dm-section-modal")) root.setTimeout?.(schedule, 0);
  }, true);
  schedule();
}
senzaCadere(installPersonalizationSection);

// src/sections/editor-polish-section.js
globalThis.__DM_20260815C__ = true;
var KEY4 = "__DASHBOARDMODERN_EDITOR_POLISH__";
var state4 = root[KEY4] ||= { installed: false, frame: 0, subscribed: false };
function activeTab() {
  return clean(doc?.querySelector?.(".ed-tab.active")?.dataset?.tab);
}
function sync() {
  try {
    root.cdMarkDirty?.();
    root.cdSyncPush?.();
  } catch (_error) {
  }
}
function polishCanonicalLights() {
  const body = doc?.getElementById("ed-body");
  if (!body || activeTab() !== "luci") return false;
  body.dataset.dmLightsEditor = "canonical-polished";
  body.querySelectorAll(".dm-light-row").forEach((row) => {
    const entity = clean(row.dataset.lightEntity);
    const main = row.querySelector(".ed-row-main");
    const idNode = main?.querySelector(".ed-row-old");
    if (idNode && entity) {
      idNode.textContent = entity;
      idNode.classList.add("dm-light-entity-id");
      idNode.setAttribute("title", entity);
    }
    const edit = row.querySelector(".dm-light-edit");
    if (edit) edit.title = t("Modifica tutti i dati della luce", "Edit all light data");
    const deleteButton = [...row.querySelectorAll("button.ed-del")].find(
      (button) => /elimina luce|delete light/i.test(button.getAttribute("aria-label") || "")
    );
    if (deleteButton) deleteButton.classList.add("dm-light-delete");
  });
  const add = body.querySelector("[data-light-add-form]");
  if (add) {
    add.classList.add("dm-light-add-polished");
    const input = add.querySelector("[data-light-add-entity]");
    if (input)
      input.setAttribute(
        "aria-label",
        t("Entità Home Assistant della nuova luce", "Home Assistant entity for the new light")
      );
  }
  return true;
}
function polishLoadsEditor() {
  const body = doc?.getElementById("ed-body");
  if (!body || !["load", "loads"].includes(activeTab()) && body.dataset.renderer !== "loads")
    return false;
  const form = body.querySelector("[data-load-form]");
  if (!form) return false;
  form.dataset.dmLoadForm = "clarified";
  const firstRow = form.querySelector(":scope > .ed-form-row");
  if (firstRow) firstRow.dataset.loadGroup = "identity";
  const room = form.querySelector("#dm-load-room")?.closest(".ed-form-row") || form.querySelector("#dm-load-room")?.parentElement;
  if (room) room.dataset.loadGroup = "identity";
  const groups = {
    "dm-load-power": "energy-primary",
    "dm-load-day": "energy",
    "dm-load-month": "energy",
    "dm-load-total": "energy",
    "dm-load-history": "energy",
    "dm-load-state": "control-primary",
    "dm-load-control": "control"
  };
  Object.entries(groups).forEach(([id, group]) => {
    const input = form.querySelector(`#${id}`);
    const field = input?.closest(".ed-slot,[data-entity-field]");
    if (field) field.dataset.loadGroup = group;
  });
  form.querySelectorAll(":scope > label.ed-intro").forEach((label) => {
    label.dataset.loadGroup = "visibility";
  });
  const save = form.querySelector("[data-save-load]");
  if (save) save.dataset.loadGroup = "save";
  return true;
}
function labelDelloSlot(slot) {
  const etichetta = slot?.querySelector?.(".ed-slot-lbl");
  const campo = clean(etichetta?.querySelector?.("input.wz-lbl-edit")?.value);
  if (campo) return campo;
  if (!etichetta) return "";
  const copia = etichetta.cloneNode(true);
  copia.querySelectorAll("select,button,input,textarea").forEach((controllo) => controllo.remove());
  return clean(copia.textContent).replace(/✏️/g, "");
}
function serverSlots(body) {
  return [...body.querySelectorAll('input.ed-slot-in[data-ref^="dm.server_"]')].map((input) => {
    const slot = input.closest(".ed-slot") || input.parentElement;
    const ref = clean(input.dataset.ref);
    const label = ref === CASELLA_DI_RETE ? t("Internet", "Internet") : labelDelloSlot(slot) || ref.replace(/^dm\.server_/, "").replace(/_/g, " ");
    return { ref, label, value: clean(input.value), input };
  }).filter((item) => item.ref && !CASELLE_VECCHIE.includes(item.ref));
}
function storeServerValue(item, value) {
  item.input.value = value;
  try {
    if (typeof root.edSetSlot === "function") {
      root.edSetSlot(item.input);
      return;
    }
  } catch (_error) {
  }
  const overrides = readJson("cd_entity_overrides", {});
  if (value) overrides[item.ref] = value;
  else delete overrides[item.ref];
  writeJsonIfChanged("cd_entity_overrides", overrides);
  if (root.ENTITY_OVERRIDES) {
    if (value) root.ENTITY_OVERRIDES[item.ref] = value;
    else delete root.ENTITY_OVERRIDES[item.ref];
  }
  sync();
}
function raccogliValoriCorrenti(panel, slots) {
  panel.querySelectorAll("[data-ref]").forEach((row) => {
    const slot = slots.find((item) => item.ref === row.dataset.ref);
    const input = row.querySelector("[data-server-value]");
    if (slot && input) slot.value = clean(input.value);
  });
}
function renderServerCards(panel, slots, visibleRefs) {
  const list = panel.querySelector("[data-server-list]");
  if (!list) return;
  const visible = slots.filter((slot) => visibleRefs.has(slot.ref));
  list.innerHTML = visible.length ? visible.map(
    (slot) => `<article class="ed-row dm-server-row" data-ref="${esc(slot.ref)}"><span class="dm-server-icon">🖥️</span><div class="dm-server-copy"><strong>${esc(slot.label)}</strong><small class="mono">${esc(slot.ref)}</small><span class="dm-server-entity-row"><input class="ed-input mono" data-server-value data-entity-input="true" value="${esc(slot.value)}" placeholder="sensor.entity"><button type="button" class="dm-entity-picker" data-entity-target="" aria-label="${t("Seleziona entità", "Choose entity")}">🔍</button></span></div><button type="button" class="ed-del" data-remove aria-label="${t("Rimuovi", "Remove")}">🗑️</button></article>`
  ).join("") : `<div class="ed-empty">${t("Nessun parametro aggiunto. Scegline uno dal menu.", "No parameters added. Choose one from the menu.")}</div>`;
  list.querySelectorAll(".dm-server-row").forEach((row, index) => {
    const input = row.querySelector("[data-server-value]");
    const pick2 = row.querySelector(".dm-entity-picker");
    if (input && pick2) {
      const id = `dm-server-entity-${index}-${Math.random().toString(36).slice(2, 7)}`;
      input.id = id;
      pick2.dataset.entityTarget = id;
    }
  });
  list.querySelectorAll("[data-remove]").forEach(
    (button) => button.addEventListener("click", () => {
      raccogliValoriCorrenti(panel, slots);
      const ref = button.closest("[data-ref]")?.dataset.ref;
      const slot = slots.find((item) => item.ref === ref);
      if (slot) {
        slot.value = "";
        storeServerValue(slot, "");
      }
      visibleRefs.delete(ref);
      renderServerCards(panel, slots, visibleRefs);
      root.setTimeout?.(() => root.DashboardModernModules?.render?.mountEntityPickers?.(panel), 0);
    })
  );
}
function ensureServerEditor() {
  const body = doc?.getElementById("ed-body");
  if (!body || !["sez6", "server"].includes(activeTab()) || body.querySelector("[data-server-compact]"))
    return false;
  const slots = serverSlots(body);
  if (!slots.length) return false;
  body.querySelectorAll("details.ed-acc").forEach((details) => {
    details.hidden = true;
    details.dataset.dmServerLegacy = "true";
  });
  const visibleRefs = new Set(slots.filter((slot) => slot.value).map((slot) => slot.ref));
  const panel = doc.createElement("section");
  panel.className = "ed-form dm-server-compact";
  panel.dataset.serverCompact = "true";
  panel.innerHTML = `<div class="ed-sec-title">🖥️ ${t("Monitoraggio server", "Server monitoring")}</div><div class="ed-intro">${t("Aggiungi solo i parametri che vuoi mostrare: ogni voce configurata popola automaticamente la card.", "Add only the parameters you want to show: each configured item automatically populates the card.")}</div><div class="dm-server-add"><select class="ed-input" data-slot-select><option value="">— ${t("Scegli parametro", "Choose parameter")} —</option>${slots.map((slot) => `<option value="${esc(slot.ref)}">${esc(slot.label)}</option>`).join("")}</select><button type="button" class="ed-btn-add" data-add>＋ ${t("Aggiungi", "Add")}</button></div><div class="ed-list dm-server-list" data-server-list></div><button type="button" class="ed-save-btn" data-save>💾 ${t("Salva server", "Save server")}</button>`;
  const testa = body.querySelector(":scope > .dm-cn-testa");
  if (testa) testa.after(panel);
  else body.prepend(panel);
  renderServerCards(panel, slots, visibleRefs);
  panel.querySelector("[data-add]")?.addEventListener("click", () => {
    const ref = clean(panel.querySelector("[data-slot-select]")?.value);
    if (!ref) return;
    raccogliValoriCorrenti(panel, slots);
    visibleRefs.add(ref);
    renderServerCards(panel, slots, visibleRefs);
    root.setTimeout?.(() => root.DashboardModernModules?.render?.mountEntityPickers?.(panel), 0);
  });
  panel.querySelector("[data-save]")?.addEventListener("click", () => {
    panel.querySelectorAll("[data-ref]").forEach((row) => {
      const slot = slots.find((item) => item.ref === row.dataset.ref);
      if (!slot) return;
      const value = clean(row.querySelector("[data-server-value]")?.value);
      slot.value = value;
      storeServerValue(slot, value);
    });
    sync();
    root.render?.();
    panel.dataset.saved = "true";
  });
  root.setTimeout?.(() => root.DashboardModernModules?.render?.mountEntityPickers?.(panel), 0);
  return true;
}
function ensureActionPolish() {
  const body = doc?.getElementById("ed-body");
  if (!body || activeTab() !== "sez8") return false;
  body.classList.add("dm-actions-editor");
  return true;
}
function schedule2() {
  if (state4.frame) return;
  const run5 = () => {
    state4.frame = 0;
    polishCanonicalLights();
    polishLoadsEditor();
    ensureServerEditor();
    ensureActionPolish();
  };
  state4.frame = root.requestAnimationFrame?.(run5) || root.setTimeout?.(run5, 0);
}
function subscribeStore2() {
  if (state4.subscribed) return;
  const store2 = root.DashboardModernModules?.store;
  if (typeof store2?.subscribe !== "function") return;
  state4.subscribed = true;
  store2.subscribe((change) => {
    if (["lights", "loads", "rooms", "entityOverrides", "snapshot"].includes(change?.section))
      schedule2();
  });
}
function installStyles2() {
  installStyle(POLISH_STYLE_ID, polishCss());
  restyleOnLocaleChange(POLISH_STYLE_ID, polishCss);
}
var POLISH_STYLE_ID = "dm-editor-polish-style";
function polishCss() {
  return `
    /* I tasti dell'editor si devono leggere.
       «.ed-btn-add» nasce celeste con la scritta blu. Chi ne vuole uno che
       spicchi gli riscrive il fondo — un gradiente scuro, un grigio — e la
       scritta resta quella di prima: blu su blu, o bianco su verde chiaro.
       Sono tasti larghi quanto la finestra e non si capisce cosa fanno.
       Qui i fondi che il runtime storico si scrive nell'attributo «style»
       (gli unici riconoscibili da un foglio di stile) si portano dietro la
       loro scritta bianca, e i due colori troppo chiari scendono di un tono
       fino a stare sopra il 4,5:1 del WCAG. */
    /* Il celeste di serie con il blu di serie sta a 4,47:1, sotto la soglia per
       un soffio. Il blu scende di mezzo tono e ci passa sopra senza che il
       tasto cambi aspetto. Solo di giorno: la notte il tasto e' gia' scuro con
       la scritta chiara, e questa regola lo rovinerebbe. */
    html:not([data-theme="dark"]) #ed-body .ed-btn-add{color:#075985}
    /* Il tasto secondario non aveva una forma.
       Tre moduli lo chiedono — «Annulla», «Chiudi», il salvataggio di un
       gruppo — e nessun foglio di stile gliela dava: usciva il rettangolo
       grigio del browser in mezzo a tasti tondi, e si vedeva che era finito
       li' per sbaglio. Prende la forma degli altri, in tono minore: e' un
       «ho finito», non un «salva». */
    #ed-body .ed-btn-secondary{
      padding:11px 14px;border:1px solid var(--divider-color,#dbe4ee);border-radius:12px;
      background:var(--secondary-background-color,#f1f5f9);color:var(--text,#0f172a);
      font-family:inherit;font-weight:800;font-size:12px;letter-spacing:.5px;
      text-transform:uppercase;cursor:pointer;transition:.2s}
    #ed-body .ed-btn-secondary:hover{filter:brightness(.97)}
    html[data-theme="dark"] #ed-body .ed-btn-secondary{
      border-color:rgba(148,163,184,.25);background:rgba(148,163,184,.14);color:#e2e8f0}
    #ed-body .ed-btn-add[style*="linear-gradient"],
    #ed-body .ed-btn-add[style*="#94a3b8"]{color:#fff!important}
    #ed-body .ed-btn-add[style*="#0ea5e9"]{background:linear-gradient(135deg,#0369a1,#075985)!important}
    #ed-body .ed-btn-add[style*="#10b981"]{background:linear-gradient(135deg,#047857,#065f46)!important}
    #ed-body .ed-btn-add[style*="#94a3b8"]{background:linear-gradient(135deg,#64748b,#475569)!important}
    /* Il rosso del «Reset totale configurazione» era il quarto della fila, e
       mancava: bianco sul suo capo chiaro sta a 3,76:1. E' il tasto che
       cancella tutto — quello che di tutti deve leggersi meglio. */
    #ed-body .ed-btn-add[style*="#ef4444"]{background:linear-gradient(135deg,#dc2626,#991b1b)!important}
    #ed-body[data-dm-lights-editor="canonical-polished"]{display:grid!important;gap:16px!important}
    #ed-body[data-dm-lights-editor="canonical-polished"]>.ed-intro{margin:0!important;padding:14px 16px!important;border:1px solid color-mix(in srgb,var(--primary-color,#0ea5e9) 35%,var(--divider-color,#dbe4ee))!important;border-radius:16px!important;background:color-mix(in srgb,var(--primary-color,#0ea5e9) 5%,var(--card-background-color,#fff))!important}
    .dm-light-group{border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:20px!important;background:var(--card-background-color,#fff)!important;padding:12px!important;overflow:hidden!important}
    .dm-light-group>.ed-acc-head{border-radius:14px!important;margin-bottom:10px!important}.dm-light-group>.ed-list{display:grid!important;gap:10px!important}
    .dm-light-row{display:grid!important;grid-template-areas:"order main room edit delete"!important;align-items:center!important;min-width:0!important;min-height:82px!important;padding:12px!important;background:var(--secondary-background-color,#f6f8fb)!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:15px!important;overflow:visible!important}
    .dm-light-row .dm-light-order{grid-area:order!important;display:grid!important;grid-template-columns:1fr 1fr!important;gap:5px!important;align-self:center!important}.dm-light-row .dm-light-order>.ed-del{width:30px!important;height:30px!important;min-width:30px!important;padding:0!important}
    .dm-light-row .ed-row-main{grid-area:main!important;display:block!important;visibility:visible!important;opacity:1!important;min-width:0!important;max-width:none!important;overflow:visible!important}.dm-light-row .ed-row-new{display:block!important;visibility:visible!important;opacity:1!important;font-weight:800!important;color:var(--text,#0f172a)!important;white-space:normal!important;overflow-wrap:anywhere!important}.dm-light-entity-id{display:block!important;visibility:visible!important;opacity:1!important;margin-top:4px!important;color:var(--secondary-text-color,#64748b)!important;font-size:12px!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
    .dm-light-room{grid-area:room!important;display:block!important;visibility:visible!important;opacity:1!important;width:100%!important;min-width:0!important;color:var(--text,#0f172a)!important;background:var(--card-background-color,#fff)!important}.dm-light-edit{grid-area:edit!important}.dm-light-delete{grid-area:delete!important}.dm-light-edit,.dm-light-delete{display:grid!important;place-items:center!important;visibility:visible!important;opacity:1!important;width:48px!important;height:48px!important;min-width:48px!important;padding:0!important}
    .dm-light-add-form{border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:20px!important;padding:16px!important;background:var(--card-background-color,#fff)!important;display:grid!important;gap:12px!important}.dm-light-add-form>.ed-form-row{display:flex!important;gap:8px!important;min-width:0!important}.dm-light-add-form>.ed-form-row>.ed-input{flex:1 1 auto!important;min-width:0!important}

    /* Energy > Loads: turn the flat technical form into visually separated
       blocks without moving or replacing its functional inputs/listeners. */
    [data-load-form][data-dm-load-form="clarified"]{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important;padding:18px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:22px!important;background:var(--card-background-color,#fff)!important}
    [data-load-form][data-dm-load-form="clarified"]>.ed-sec-title{grid-column:1/-1!important;margin:0 0 2px!important;font-size:18px!important}
    [data-load-form][data-dm-load-form="clarified"]>[data-load-group="identity"]{grid-column:1/-1!important;display:flex!important;gap:10px!important;padding:12px!important;border:1px solid color-mix(in srgb,var(--primary-color,#0ea5e9) 20%,var(--divider-color,#dbe4ee))!important;border-radius:16px!important;background:color-mix(in srgb,var(--primary-color,#0ea5e9) 5%,var(--card-background-color,#fff))!important}
    [data-load-form][data-dm-load-form="clarified"]>[data-load-group="identity"]>*{min-width:0!important;flex:1 1 0!important}
    [data-load-form][data-dm-load-form="clarified"]>.ed-slot[data-load-group^="energy"]{position:relative!important;display:grid!important;gap:7px!important;min-width:0!important;margin:0!important;padding:14px!important;border:1px solid color-mix(in srgb,#0ea5e9 18%,var(--divider-color,#dbe4ee))!important;border-radius:16px!important;background:color-mix(in srgb,#0ea5e9 4%,var(--card-background-color,#fff))!important}
    [data-load-form][data-dm-load-form="clarified"]>.ed-slot[data-load-group="energy-primary"]{grid-column:1/-1!important;padding-top:42px!important}
    [data-load-form][data-dm-load-form="clarified"]>.ed-slot[data-load-group="energy-primary"]::before{content:"${t("⚡ MISURE ENERGETICHE", "⚡ ENERGY READINGS")}";position:absolute;left:14px;top:12px;font-size:11px;font-weight:900;letter-spacing:.08em;color:#0284c7}
    [data-load-form][data-dm-load-form="clarified"]>.ed-slot[data-load-group^="control"]{position:relative!important;display:grid!important;gap:7px!important;min-width:0!important;margin:0!important;padding:14px!important;border:1px solid color-mix(in srgb,#16a34a 18%,var(--divider-color,#dbe4ee))!important;border-radius:16px!important;background:color-mix(in srgb,#16a34a 4%,var(--card-background-color,#fff))!important}
    [data-load-form][data-dm-load-form="clarified"]>.ed-slot[data-load-group="control-primary"]{padding-top:42px!important}
    [data-load-form][data-dm-load-form="clarified"]>.ed-slot[data-load-group="control-primary"]::before{content:"${t("🎛️ STATO E CONTROLLO", "🎛️ STATE AND CONTROL")}";position:absolute;left:14px;top:12px;font-size:11px;font-weight:900;letter-spacing:.08em;color:#15803d}
    [data-load-form][data-dm-load-form="clarified"]>label[data-load-group="visibility"]{display:flex!important;align-items:center!important;gap:9px!important;margin:0!important;padding:12px 14px!important;border-radius:14px!important;background:var(--secondary-background-color,#f6f8fb)!important;border:1px solid var(--divider-color,#dbe4ee)!important;font-weight:750!important}
    [data-load-form][data-dm-load-form="clarified"]>[data-load-group="save"]{grid-column:1/-1!important;min-height:50px!important;margin-top:2px!important}

    .dm-server-compact{margin-bottom:18px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:20px!important;background:var(--card-background-color,#fff)!important;padding:18px!important}.dm-server-add{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;margin:12px 0 16px}.dm-server-list{display:grid!important;gap:10px!important}.dm-server-row{display:grid!important;grid-template-columns:48px minmax(0,1fr) 48px!important;gap:12px!important;align-items:start!important;min-height:0!important;padding:14px!important}.dm-server-icon{display:grid!important;place-items:center!important;width:44px!important;height:44px!important;border-radius:14px!important;background:color-mix(in srgb,#0ea5e9 12%,transparent)!important;font-size:20px!important}.dm-server-copy{display:grid!important;gap:6px!important;min-width:0!important;color:var(--text,#0f172a)!important;visibility:visible!important;opacity:1!important}.dm-server-copy>strong{display:block!important;font-size:14px!important;font-weight:900!important;color:var(--text,#0f172a)!important}.dm-server-copy>small{display:block!important;font-size:10px!important;color:var(--secondary-text-color,#64748b)!important;overflow-wrap:anywhere!important}.dm-server-entity-row{display:grid!important;grid-template-columns:minmax(0,1fr) 46px!important;gap:8px!important;margin-top:3px!important}.dm-server-entity-row .ed-input{display:block!important;visibility:visible!important;opacity:1!important;min-width:0!important;width:100%!important;color:var(--text,#0f172a)!important;background:var(--card-background-color,#fff)!important}
    .dm-actions-editor{display:grid!important;gap:16px!important}.dm-actions-editor .ed-acc,.dm-actions-editor>.ed-form,.dm-actions-editor>.ed-list{border-radius:20px!important}.dm-actions-editor .ed-row{border-radius:14px!important}
    /* La riga delle luci si impila sotto i 760, non sotto i 900.
       *
       * Qui c'era 900, e in mezzo — fra 761 e 900, la finestra a meta' schermo
       * o il tablet in verticale — usciva una riga rotta: queste quattro aree
       * si applicavano, ma le colonne le decideva un foglio che carica dopo, e
       * ne dava cinque. Il nome della luce finiva schiacciato in 140 pixel con
       * un buco da 257 accanto, e la tendina della stanza sbordava sotto per
       * tutta la larghezza. Da 760 in giu' comanda comunque il foglio del
       * telefono, con la sua riga impilata; sopra, la riga a cinque colonne. */
    @media(max-width:760px){.dm-light-row{grid-template-areas:"order main edit delete" "room room room room"!important}.dm-light-row .dm-light-room{width:100%!important}}
    @media(max-width:720px){.dm-light-row .dm-light-order{grid-template-columns:1fr!important}.dm-server-add{grid-template-columns:1fr!important}[data-load-form][data-dm-load-form="clarified"]{grid-template-columns:1fr!important;padding:14px!important}[data-load-form][data-dm-load-form="clarified"]>*{grid-column:1!important}[data-load-form][data-dm-load-form="clarified"]>[data-load-group="identity"]{display:grid!important;grid-template-columns:1fr!important}}
  `;
}
function installEditorPolishSection() {
  if (!doc || state4.installed) return;
  state4.installed = true;
  installStyles2();
  root.addEventListener?.("dashboardmodern:legacy-ready", () => {
    for (const name of ["editorSwitch", "editorRenderLuci"])
      wrapFunction(name, `__dmEditorPolish_${name}`, schedule2);
    subscribeStore2();
    schedule2();
  });
  root.addEventListener?.("dashboardmodern:runtime-ready", () => {
    subscribeStore2();
    schedule2();
  });
  doc.addEventListener(
    "click",
    (event) => {
      if (event.target?.closest?.(".ed-tab,[data-tab],.ed-btn-add,.ed-save-btn,.ed-del"))
        root.setTimeout?.(schedule2, 0);
    },
    true
  );
  schedule2();
}
senzaCadere(installEditorPolishSection);

// src/sections/beta4-mobile-polish-section.js
globalThis.__DM_20260815C__ = true;
var KEY5 = "__DASHBOARDMODERN_BETA5_ROOT_CAUSES__";
var state5 = root[KEY5] ||= { installed: false, frame: 0, listeners: false, dailyChart: null };
var TAB_ICONS = Object.freeze({
  visib: "⚙️",
  sez0: "🏠",
  sez1: "⚡",
  sez2: "🚗",
  sez3: "🌞",
  sez4: "🛡️",
  sez6: "🖥️",
  sez7: "🌡️",
  sez8: "⚡",
  sez9: "❄️",
  appliances: "🧺",
  luci: "💡",
  /* Il divano, non la porta: la porta e' delle Aperture (`doors`, qui
   * sotto), e da telefono — dove della linguetta resta il solo simbolo —
   * due porte affiancate non si distinguono. */
  stanze: "🛋️",
  avvisi: "🔔",
  tapp: "🪟",
  irr: "💧",
  pool: "🏊",
  /* Le schede nate dopo questa tabella. Senza il loro nome qui la linguetta
   * restava tutta intera — simbolo e parola insieme — e da telefono, dove la
   * colonna si stringe a un simbolo solo, quelle quattro uscivano fuori misura
   * col nome accavallato. Il simbolo e' lo stesso che ognuna si scrive. */
  todo: "🧩",
  backup: "💾",
  people: "👥",
  robot: "🤖",
  doors: "🚪",
  agenda: "📅",
  ups: "🔌",
  allerte: "⚠️",
  rifiuti: "♻️",
  muro: "📟",
  automazioni: "⏰",
  scollegati: "📡",
  /* Le due della beta.12: la Musica (#269) e le entita' che uno si aggiunge
   * (#271). Senza il loro simbolo qui la linguetta restava intera anche dove
   * la colonna si stringe, ed e' lo stesso difetto delle quattro sopra. */
  media: "🔊",
  entita: "⭐",
  /* Gli animali (#358): stessa storia, stessa cura — il simbolo e' quello che
   * la scheda si scrive da se'. */
  animali: "🐾",
  /* Il meteo (#206): il sole dietro la nuvola, come la sua voce nella barra. */
  meteo: "🌦️",
  /* Lo sport: il pallone, come la sua voce nella barra. */
  sport: "⚽"
});
var OGGETTO_DELLA_SCHEDA = Object.freeze({
  visib: "impostazioni",
  sez0: "home",
  sez1: "energia",
  sez2: "ev",
  sez3: "solare",
  sez4: "sicurezza",
  sez6: "minipc",
  sez7: "temperatura",
  /* Non il fulmine: quello e' dell'Energia, ed era lo stesso su due voci. */
  sez8: "azioni",
  sez9: "clima",
  appliances: "elettrodomestici",
  luci: "luci",
  prese: "prese",
  stanze: "stanze",
  avvisi: "avvisi",
  tapp: "tapparelle",
  irr: "irrigazione",
  pool: "piscina",
  todo: "widget",
  backup: "backup",
  people: "persone",
  robot: "robot",
  doors: "aperture",
  agenda: "agenda",
  ups: "ups",
  allerte: "allerte",
  rifiuti: "rifiuti",
  muro: "widget",
  runtime: "runtime",
  telecamere: "telecamere",
  /* Le voci dentro la Sicurezza e il Mini PC (`VISTE`, nell'alberatura): la
   * telecamera, le macchine virtuali, e il mondo con la presa per «Se cade
   * internet». */
  "sez4-telecamere": "telecamere",
  "sez6-macchine": "macchine",
  "sez6-internet": "internet",
  /* Le sezioni che si fa l'utente (#262): questa colonna vuole un disegno per
   * ogni voce, e la prova che lo sorveglia falliva sull'unica senza. */
  mie: "mie",
  /* La Musica (#269) e le entita' che uno si aggiunge (#271) sono arrivate
   * dopo, e per la seconda volta la stessa prova ha trovato una voce nuda:
   * una scheda nuova porta la sua pagina e la sua tessera, e si dimentica
   * questa tabella perche' non e' dove si lavora. La stella e' quella delle
   * evidenze — le due cose sono la stessa famiglia, entita' scelte a mano. */
  media: "media",
  entita: "evidenza",
  /* Gli animali (#358): l'orma di casa, la stessa che porta la loro voce
   * nella barra. */
  animali: "animale",
  /* I varchi (#367, #377): la porta socchiusa, la stessa che porta la loro
   * voce nella barra e la loro tessera in Home. Una scheda nuova si dimentica
   * questa tabella perche' non e' dove si lavora, ed e' la terza volta che la
   * prova la trova nuda. */
  varchi: "varchi",
  /* I dispositivi che non rispondono: il disegno che porta la loro tessera.
   * Il nome della scheda non e' il nome del disegno, e la prova l'ha trovata
   * nuda per la quarta volta. */
  scollegati: "nonrisponde",
  /* Il meteo (#206): lo stesso disegno della sua voce nella barra. */
  meteo: "meteo",
  /* Lo sport: il pallone della sua tessera. */
  sport: "sport",
  /* La Radio della Musica e le tre schede di Alexa (#137, #139): sono
   * arrivate dopo, e la prova ha trovato di nuovo quattro voci nude. */
  media_radio: "media",
  alexa: "media",
  alexa_avvisi: "avvisi",
  alexa_musica: "media"
});
var FLOW_LOADS = Object.freeze({
  boiler: { day: "dm.energy_boiler_oggi", month: "dm.energy_boiler_mese" },
  wb: { day: "dm.ev_energia_wallbox_oggi", month: "dm.ev_energia_wallbox_mese" },
  clima: { day: "dm.energy_condizionatori_oggi", month: "dm.energy_condizionatori_mese" },
  lav: { day: "dm.energy_somma_lavanderia_oggi", month: "dm.energy_somma_lavanderia_mese" },
  cuc: { day: "dm.energy_somma_cucina_oggi", month: "dm.energy_somma_cucina_mese" }
});
var BRAND_LOGOS = Object.freeze({
  abarth: "<path d='M20 5h24l-3 9-9 4 6 5-4 12-8 5-8-5-4-12 6-5-9-4z' fill='none' stroke='currentColor' stroke-width='2.8'/><path d='M27 13l-5 8 6 1-4 8 11-11-7-1 4-5z' fill='currentColor'/>",
  "alfa-romeo": "<circle cx='32' cy='22' r='16' fill='none' stroke='currentColor' stroke-width='2.7'/><path d='M24 10v24M17 17h14' stroke='currentColor' stroke-width='2.3'/><path d='M38 11c-7 6-2 9-7 13 8 0 10 5 5 11 9-4 12-13 2-24z' fill='currentColor' opacity='.78'/>",
  audi: "<g fill='none' stroke='currentColor' stroke-width='3'><circle cx='17' cy='22' r='9'/><circle cx='27' cy='22' r='9'/><circle cx='37' cy='22' r='9'/><circle cx='47' cy='22' r='9'/></g>",
  bmw: "<circle cx='32' cy='22' r='18' fill='none' stroke='currentColor' stroke-width='3'/><circle cx='32' cy='22' r='11' fill='none' stroke='currentColor' stroke-width='2'/><path d='M32 11v11H21A11 11 0 0 1 32 11zm0 11h11a11 11 0 0 1-11 11z' fill='currentColor' opacity='.8'/>",
  byd: "<ellipse cx='32' cy='22' rx='25' ry='13' fill='none' stroke='currentColor' stroke-width='2.6'/><text x='32' y='27' text-anchor='middle' font-size='14' font-weight='900' font-family='system-ui'>BYD</text>",
  citroen: "<path d='M17 24l15-10 15 10M17 33l15-10 15 10' fill='none' stroke='currentColor' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/>",
  cupra: "<path d='M12 15l13 4 7 12 7-12 13-4-9 11 7 8-14-5-4 8-4-8-14 5 7-8z' fill='none' stroke='currentColor' stroke-width='2.5' stroke-linejoin='round'/>",
  dacia: "<path d='M10 11h44v10c0 11-9 18-22 18S10 32 10 21z' fill='none' stroke='currentColor' stroke-width='2.8'/><path d='M20 18h24M25 18v11h14V18' fill='none' stroke='currentColor' stroke-width='3'/>",
  ds: "<path d='M11 30l14-17 8 9-8 8H11zm42-16H37l-7 8 8 8h15l-8-8z' fill='none' stroke='currentColor' stroke-width='2.6' stroke-linejoin='round'/>",
  fiat: "<circle cx='32' cy='22' r='18' fill='none' stroke='currentColor' stroke-width='3'/><text x='32' y='27' text-anchor='middle' font-size='14' font-weight='900' font-family='system-ui'>FIAT</text>",
  ford: "<ellipse cx='32' cy='22' rx='27' ry='14' fill='none' stroke='currentColor' stroke-width='3'/><text x='32' y='27' text-anchor='middle' font-size='14' font-weight='800' font-style='italic' font-family='serif'>Ford</text>",
  honda: "<rect x='10' y='6' width='44' height='32' rx='10' fill='none' stroke='currentColor' stroke-width='2.7'/><path d='M21 13l3 18M43 13l-3 18M23 24h18' fill='none' stroke='currentColor' stroke-width='4' stroke-linecap='round'/>",
  hyundai: "<ellipse cx='32' cy='22' rx='25' ry='15' fill='none' stroke='currentColor' stroke-width='2.8'/><path d='M20 30l8-17M36 31l8-18M26 24l12-4' fill='none' stroke='currentColor' stroke-width='3.5' stroke-linecap='round'/>",
  jeep: "<text x='32' y='27' text-anchor='middle' font-size='18' font-weight='900' font-family='system-ui'>Jeep</text><path d='M16 31h32' stroke='currentColor' stroke-width='2'/>",
  kia: "<ellipse cx='32' cy='22' rx='27' ry='14' fill='none' stroke='currentColor' stroke-width='2.4'/><path d='M15 28V16m0 6l9-6m-9 6l10 6M29 28l6-12 6 12m-9-5h6M45 28V16' fill='none' stroke='currentColor' stroke-width='2.8' stroke-linecap='round' stroke-linejoin='round'/>",
  lancia: "<path d='M32 4l20 8-4 20-16 8-16-8-4-20z' fill='none' stroke='currentColor' stroke-width='2.5'/><path d='M22 25h20M32 11v22M27 14h10' stroke='currentColor' stroke-width='2.5'/>",
  leapmotor: "<circle cx='32' cy='22' r='17' fill='none' stroke='currentColor' stroke-width='3'/><path d='M21 25c6-1 10-5 12-13 2 8 5 12 11 14-6 0-10 3-12 7-2-4-5-7-11-8z' fill='currentColor'/>",
  lexus: "<ellipse cx='32' cy='22' rx='25' ry='15' fill='none' stroke='currentColor' stroke-width='2.7'/><path d='M34 10L22 32h22' fill='none' stroke='currentColor' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'/>",
  mazda: "<ellipse cx='32' cy='22' rx='25' ry='15' fill='none' stroke='currentColor' stroke-width='2.7'/><path d='M15 17c7 0 12 3 17 10 5-7 10-10 17-10-4 9-9 14-17 14s-13-5-17-14z' fill='none' stroke='currentColor' stroke-width='2.8'/>",
  "mercedes-benz": "<circle cx='32' cy='22' r='18' fill='none' stroke='currentColor' stroke-width='2.5'/><path d='M32 7v15L17 31M32 22l15 9' fill='none' stroke='currentColor' stroke-width='2.8' stroke-linejoin='round'/>",
  mg: "<path d='M20 5h24l12 12v10L44 39H20L8 27V17z' fill='none' stroke='currentColor' stroke-width='2.6'/><text x='32' y='28' text-anchor='middle' font-size='16' font-weight='900' font-family='system-ui'>MG</text>",
  mini: "<circle cx='32' cy='22' r='11' fill='none' stroke='currentColor' stroke-width='2.6'/><path d='M21 15H5m16 5H9m12 5H5m38-10h16m-16 5h12m-12 5h16' stroke='currentColor' stroke-width='2.5'/><text x='32' y='25' text-anchor='middle' font-size='6' font-weight='900' font-family='system-ui'>MINI</text>",
  nissan: "<circle cx='32' cy='22' r='17' fill='none' stroke='currentColor' stroke-width='2.5'/><rect x='8' y='17' width='48' height='10' rx='2' fill='var(--card-background-color,#fff)' stroke='currentColor' stroke-width='2'/><text x='32' y='24.5' text-anchor='middle' font-size='8' font-weight='900' font-family='system-ui'>NISSAN</text>",
  opel: "<circle cx='32' cy='22' r='18' fill='none' stroke='currentColor' stroke-width='2.5'/><path d='M8 24h20l-4 7 32-12H36l4-7z' fill='currentColor'/>",
  peugeot: "<path d='M16 6h32v28L32 40 16 34z' fill='none' stroke='currentColor' stroke-width='2.6'/><path d='M35 12c-7 1-11 5-9 10-5 2-5 8 1 10l5-5 5 4 5-6-5-4 3-6z' fill='none' stroke='currentColor' stroke-width='2.4' stroke-linejoin='round'/>",
  polestar: "<path d='M32 4l5 13 13 5-13 5-5 13-5-13-13-5 13-5z' fill='none' stroke='currentColor' stroke-width='2.3'/><path d='M32 10v24M20 22h24' stroke='currentColor' stroke-width='1.6' opacity='.55'/>",
  porsche: "<path d='M17 4h30l4 12-5 17-14 8-14-8-5-17z' fill='none' stroke='currentColor' stroke-width='2.5'/><path d='M22 8v27M42 8v27M18 17h28M18 27h28' stroke='currentColor' stroke-width='1.8'/><path d='M28 13h8l4 8-8 9-8-9z' fill='currentColor' opacity='.7'/>",
  renault: "<path d='M32 3l17 19-17 19-17-19zM32 9L22 22l10 13 10-13z' fill='none' stroke='currentColor' stroke-width='3'/>",
  seat: "<path d='M19 8h31L44 15H25l-4 5h24l-5 7H16l-5 6h30l-5 7H8l-4-7 7-8-4-7z' fill='currentColor'/>",
  skoda: "<circle cx='32' cy='22' r='18' fill='none' stroke='currentColor' stroke-width='2.6'/><path d='M19 24c9-11 19-12 27-7l-6 4 5 4-9 1-5 8-3-8z' fill='currentColor'/><circle cx='25' cy='18' r='2.5' fill='var(--card-background-color,#fff)'/>",
  smart: "<circle cx='23' cy='22' r='14' fill='none' stroke='currentColor' stroke-width='4'/><path d='M34 12h20v20M34 12l20 20' fill='none' stroke='currentColor' stroke-width='3.5' stroke-linecap='round'/>",
  subaru: "<ellipse cx='32' cy='22' rx='25' ry='15' fill='none' stroke='currentColor' stroke-width='2.5'/><g fill='currentColor'><path d='M18 22l2-2 2 2-2 2z'/><path d='M28 15l3-3 3 3-3 3z'/><path d='M39 19l2-2 2 2-2 2z'/><path d='M32 27l2-2 2 2-2 2z'/><path d='M44 27l1.5-1.5L47 27l-1.5 1.5z'/><path d='M25 31l1.5-1.5L28 31l-1.5 1.5z'/></g>",
  suzuki: "<path d='M40 7L20 7l-7 8 17 8-11 7 6 7h21l7-8-17-8 11-7z' fill='none' stroke='currentColor' stroke-width='3' stroke-linejoin='round'/>",
  tesla: "<path d='M13 11c13-6 25-6 38 0l-5 5c-6-2-10-3-14-3v24l-5-6V13c-4 0-8 1-14 3z' fill='currentColor'/>",
  toyota: "<ellipse cx='32' cy='22' rx='25' ry='15' fill='none' stroke='currentColor' stroke-width='2.5'/><ellipse cx='32' cy='18' rx='10' ry='14' fill='none' stroke='currentColor' stroke-width='2.2'/><ellipse cx='32' cy='17' rx='18' ry='7' fill='none' stroke='currentColor' stroke-width='2.2'/>",
  volkswagen: "<circle cx='32' cy='22' r='18' fill='none' stroke='currentColor' stroke-width='2.8'/><path d='M17 10l15 24 15-24M22 10l10 15 10-15M17 28h30' fill='none' stroke='currentColor' stroke-width='2.6' stroke-linejoin='round'/>",
  volvo: "<circle cx='29' cy='24' r='14' fill='none' stroke='currentColor' stroke-width='3'/><path d='M39 14L54 3m-9 1h9v9' fill='none' stroke='currentColor' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/><path d='M16 24h26' stroke='currentColor' stroke-width='2'/>",
  xpeng: "<path d='M8 11l17 6 7 10 7-10 17-6-12 14 11 8-17-4-6 10-6-10-17 4 11-8z' fill='none' stroke='currentColor' stroke-width='2.5' stroke-linejoin='round'/>"
});
function disegnoDellaScheda(tab) {
  const scritto = OGGETTO_DELLA_SCHEDA[tab];
  if (scritto) return scritto;
  return haOggettoWidget(tab) ? tab : "";
}
function activeTab2() {
  return clean(doc?.querySelector?.(".ed-tab.active")?.dataset?.tab);
}
function primoSimbolo(button) {
  const gia = clean(button.querySelector(":scope > .dm-beta4-tab-icon")?.textContent);
  if (gia) return gia;
  const testo = clean(button.textContent);
  const trovato = testo.match(/^[^\p{L}\p{N}\s]+/u);
  return trovato ? trovato[0].trim() : "";
}
function stripLeadingIcon(value) {
  return clean(value).replace(/^[^\p{L}\p{N}]+/u, "").trim();
}
function normalizeBrandKey(value) {
  return clean(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function brandLogo(brand) {
  const key = normalizeBrandKey(brand);
  const body = BRAND_LOGOS[key] || `<path d='M10 10h44v24H10z' fill='none' stroke='currentColor' stroke-width='2.5'/><text x='32' y='27' text-anchor='middle' font-size='10' font-weight='900' font-family='system-ui'>${esc(clean(brand).slice(0, 8).toUpperCase())}</text>`;
  return `<span class="dm-beta5-brand-logo" data-brand-logo="${esc(key)}" title="${esc(brand)}"><svg viewBox="0 0 64 44" role="img" aria-label="${esc(brand)}">${body}</svg></span>`;
}
function syncConfigTabIcons() {
  doc?.querySelectorAll?.(".ed-tab[data-tab]").forEach((button) => {
    const voce = clean(button.dataset.dmVista);
    const tab = voce ? `${clean(button.dataset.tab)}-${voce}` : clean(button.dataset.tab);
    const disegno = disegnoDellaScheda(tab);
    const icon = TAB_ICONS[tab] || primoSimbolo(button);
    if (!icon && !disegno) return;
    const existingLabel = button.querySelector("[data-dm-config-name]");
    const labelText = stripLeadingIcon(existingLabel?.textContent || button.textContent) || tab;
    let iconNode = button.querySelector(":scope > .dm-beta4-tab-icon");
    let labelNode = existingLabel;
    if (!iconNode || !labelNode) {
      const current = labelText;
      button.replaceChildren();
      iconNode = doc.createElement("span");
      iconNode.className = "dm-beta4-tab-icon";
      iconNode.setAttribute("aria-hidden", "true");
      labelNode = doc.createElement("span");
      labelNode.dataset.dmConfigName = "true";
      labelNode.className = "dm-beta4-tab-label";
      labelNode.textContent = current;
      button.append(iconNode, labelNode);
    }
    const marchio = disegno ? oggettoWidget(disegno, "", `config-${tab}`) : "";
    if (marchio) {
      if (!disegnoGiaNellaCasella(iconNode, disegno)) {
        iconNode.innerHTML = marchio;
        iconNode.dataset.dmOggetto = disegno;
      }
    } else {
      delete iconNode.dataset.dmOggetto;
      iconNode.textContent = icon;
    }
    if (!clean(labelNode.textContent)) labelNode.textContent = labelText;
    const nome = clean(labelNode.textContent) || labelText;
    if (button.title !== nome) button.title = nome;
    if (button.getAttribute("aria-label") !== nome) button.setAttribute("aria-label", nome);
  });
}
function normalizeSectionRenameButtons() {
  const body = doc?.getElementById("ed-body");
  if (!body) return false;
  body.querySelectorAll(".ed-row[data-section-key]").forEach((row) => {
    const buttons = [...row.querySelectorAll(".dm-inline-rename[data-rename]")];
    if (!buttons.length) return;
    const primary = buttons.find((button) => button.parentElement?.classList?.contains("ed-row-main")) || buttons[0];
    buttons.forEach((button) => {
      if (button !== primary) button.remove();
    });
    primary.classList.add("dm-beta5-section-rename");
    primary.dataset.dmBeta5Primary = "true";
    primary.removeAttribute("style");
  });
  return true;
}
function polishCarBrandMarks() {
  const hosts = [
    ...doc?.querySelectorAll?.('#dm-visual-picker[data-kind="car"] .dm-picker-option') || [],
    ...doc?.querySelectorAll?.("[data-brand-preview],.dm-ev-brand-badge") || []
  ];
  hosts.forEach((host) => {
    const brand = clean(host.querySelector("b")?.textContent || host.querySelector(".dm-car-brand")?.getAttribute("title"));
    const mark = host.querySelector(".dm-car-brand");
    if (!brand || !mark) return;
    if (mark.dataset.dmBeta5Brand === brand && mark.querySelector("[data-brand-logo]")) return;
    mark.dataset.dmBeta5Brand = brand;
    mark.dataset.dmBeta4Brand = brand;
    mark.innerHTML = brandLogo(brand);
  });
}
function closeRoomPicker() {
  doc?.getElementById("dm-beta5-room-picker")?.remove();
}
function openRoomPicker(input) {
  if (!input) return;
  closeRoomPicker();
  const modal = doc.createElement("div");
  modal.id = "dm-beta5-room-picker";
  modal.className = "dm-section-modal dm-visual-picker";
  modal.innerHTML = `<section class="dm-section-dialog dm-picker-dialog" role="dialog" aria-modal="true"><header><strong>🏠 ${t("Scegli l'icona stanza", "Choose room icon")}</strong><button type="button" data-close aria-label="${t("Chiudi", "Close")}">✕</button></header><div class="dm-picker-search"><input class="ed-input" type="search" placeholder="🔎 ${t("Cerca…", "Search…")}" data-search></div><div class="dm-picker-grid">${ROOM_CATALOG.map((item, index) => `<button type="button" class="dm-picker-option" data-index="${index}" data-search-text="${esc(`${item.it} ${item.en} ${item.keywords || ""}`.toLowerCase())}"><span class="dm-picker-visual">${roomVisual(item.mdi, 46)}</span><b>${esc(catalogLabel(item))}</b></button>`).join("")}</div></section>`;
  doc.body.append(modal);
  modal.querySelector("[data-close]")?.addEventListener("click", closeRoomPicker);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeRoomPicker();
  });
  modal.querySelector("[data-search]")?.addEventListener("input", (event) => {
    const query = clean(event.target.value).toLowerCase();
    modal.querySelectorAll(".dm-picker-option").forEach((button) => {
      button.hidden = Boolean(query) && !button.dataset.searchText.includes(query);
    });
  });
  modal.querySelectorAll(".dm-picker-option").forEach((button) => button.addEventListener("click", () => {
    const item = ROOM_CATALOG[Number(button.dataset.index)];
    if (!item) return;
    input.value = item.mdi;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    closeRoomPicker();
    schedule3();
  }));
  root.setTimeout?.(() => modal.querySelector("[data-search]")?.focus(), 20);
}
function polishRoomFirstInsert() {
  const body = doc?.getElementById("ed-body");
  if (!body || activeTab2() !== "stanze") return false;
  body.dataset.dmBeta5Rooms = "true";
  const input = body.querySelector("#ed-room-icon");
  const name = body.querySelector("#ed-room-name");
  if (!input || !name) return false;
  const row = input.parentElement;
  if (!row) return false;
  row.classList.add("dm-beta5-room-add-row");
  const legacyPreview = body.querySelector("#ed-room-icon-preview");
  if (legacyPreview) legacyPreview.hidden = true;
  const trigger = [...row.querySelectorAll("button")].find((button) => /dmIconPicker|wzPickIcon/i.test(button.getAttribute("onclick") || "") || clean(button.textContent) === "🎨" || button.classList.contains("dm-beta4-room-icon-trigger"));
  if (!trigger) return false;
  trigger.removeAttribute("onclick");
  trigger.removeAttribute("style");
  trigger.className = "dm-beta5-room-icon-trigger";
  trigger.type = "button";
  trigger.setAttribute("aria-label", t("Scegli icona stanza", "Choose room icon"));
  const refresh = () => {
    const value = clean(input.value) || "mdi:home";
    trigger.innerHTML = root.DashboardModernIconEngine?.markup?.("room", value, { size: 40 }) || roomVisual(value, 46) || `<span aria-hidden="true">🏠</span>`;
  };
  if (trigger.dataset.dmBeta5Bound !== "true") {
    trigger.dataset.dmBeta5Bound = "true";
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      openRoomPicker(input);
    });
    input.addEventListener("input", refresh);
    input.addEventListener("change", refresh);
  }
  if (row.firstElementChild !== trigger) row.prepend(trigger);
  refresh();
  return true;
}
function removeAlertFlash(form, customMode) {
  if (!form || customMode) return;
  form.querySelectorAll("button,.dm-action-glyph").forEach((node) => {
    const text = clean(node.textContent);
    const powerGlyph = node.matches?.('.dm-action-glyph[data-action="power"]') || node.querySelector?.('.dm-action-glyph[data-action="power"]');
    if ((text === "⚡" || powerGlyph) && !node.closest(".ed-row")) node.remove();
  });
}
function polishAlertIconField(contenitore) {
  const input = contenitore?.querySelector?.("#ed-avv-icon");
  if (!input) return;
  const row = input.parentElement;
  if (!row) return;
  row.classList.add("dm-beta5-alert-icon-row");
  const button = [...row.querySelectorAll("button")].at(-1);
  if (!button) return;
  button.removeAttribute("style");
  button.classList.add("dm-beta5-alert-icon-trigger");
  button.setAttribute("aria-label", t("Scegli icona avviso", "Choose alert icon"));
}
function polishAlertsFirstInsert() {
  const body = doc?.getElementById("ed-body");
  if (!body || !body.querySelector("#ed-avv-grp")) return false;
  body.dataset.dmBeta5Alerts = "true";
  const group = body.querySelector("#ed-avv-grp");
  const entity = body.querySelector("#ed-avv-ent");
  const custom = body.querySelector("#ed-avv-custom");
  if (!group || !entity) return false;
  const form = group.closest(".ed-form") || group.parentElement;
  entity.parentElement?.classList.add("dm-beta5-alert-entity-row");
  const syncCustom = () => {
    const visible = clean(group.value) === "custom";
    if (custom) {
      custom.hidden = !visible;
      custom.style.display = visible ? "grid" : "none";
      custom.setAttribute("aria-hidden", String(!visible));
    }
    polishAlertIconField(form || body);
    removeAlertFlash(form, visible);
  };
  if (group.dataset.dmBeta5Bound !== "true") {
    group.dataset.dmBeta5Bound = "true";
    group.addEventListener("change", () => root.queueMicrotask?.(syncCustom));
  }
  syncCustom();
  return true;
}
function polishLightsEditor() {
  const body = doc?.getElementById("ed-body");
  if (!body || activeTab2() !== "luci") return false;
  body.dataset.dmBeta5Lights = "true";
  body.querySelectorAll(".dm-light-row").forEach((row) => {
    row.dataset.dmBeta5LightRow = "true";
    row.querySelector(".ed-row-main")?.setAttribute("data-dm-light-main", "true");
    const deleteButton = [...row.children].find((node) => node.matches?.("button.ed-del:not(.dm-light-edit)"));
    deleteButton?.classList.add("dm-light-delete");
  });
  const addEntity = body.querySelector("#luce-add-ent,[data-light-add-entity]");
  addEntity?.parentElement?.classList.add("dm-beta5-light-entity-row");
  return true;
}
function polishClimateCards() {
  const page = doc?.getElementById("page-clima");
  if (!page) return false;
  page.dataset.dmBeta5Climate = "canonical";
  page.querySelectorAll(".cp-card").forEach((card) => card.dataset.dmBeta5ClimateCard = "true");
  return true;
}
function numericState(reference) {
  const id = clean(reference);
  if (!id) return null;
  const resolved2 = clean(root.resolveEntity?.(id) || id);
  const registries = [root.STATES, root._RAW_STATES];
  for (const registry of registries) {
    const raw = registry?.[resolved2]?.state ?? registry?.[id]?.state;
    const value = Number(raw);
    if (Number.isFinite(value)) return Math.max(0, value);
  }
  const projected = Number(root.CD_PERIOD?.[id]);
  return Number.isFinite(projected) ? Math.max(0, projected) : null;
}
function keepSecondaryEnergyFlowsComplete() {
  for (const [load, references] of Object.entries(FLOW_LOADS)) {
    for (const period of ["day", "month"]) {
      const view = doc?.getElementById(`view-${period}`);
      if (view?.hasAttribute?.("data-dm-canonical-load-count")) continue;
      const node = doc?.getElementById(`n-${load}-${period}`);
      const valueNode = doc?.getElementById(`v-${load}-${period}`);
      if (node) {
        node.hidden = false;
        node.style.display = "";
        node.dataset.dmBeta5FlowComplete = "true";
      }
      if (valueNode) {
        const value = numericState(references[period]);
        if (value != null) valueNode.textContent = lEnergiaInParole(value, { decimali: value < 10 ? 2 : 1 });
        else if (!clean(valueNode.textContent)) valueNode.textContent = "—";
      }
    }
  }
  return true;
}
function energyModel() {
  try {
    return root.DashboardModernModules?.store?.getSection?.("energy") || {};
  } catch (_error) {
    return {};
  }
}
function resolved(reference) {
  const value = clean(reference);
  if (!value) return "";
  try {
    return clean(root.resolveEntity?.(value) || value);
  } catch (_error) {
    return value;
  }
}
function energyHistoryRefs() {
  const energy = energyModel();
  return Object.freeze({
    solar: resolved(energy.solar?.total_energy),
    house: resolved(energy.house?.total_energy),
    gridImport: resolved(energy.grid?.total_import_energy),
    gridExport: resolved(energy.grid?.total_export_energy),
    batteryCharged: resolved(energy.battery?.total_charged_energy),
    batteryDischarged: resolved(energy.battery?.total_discharged_energy)
  });
}
function bucketChanges(rows, days) {
  const result = Array.from({ length: days }, () => null);
  for (const row of Array.isArray(rows) ? rows : []) {
    const when = new Date(row?.start || row?.end || 0);
    const day = when.getDate();
    const change = Number(row?.change);
    if (!Number.isFinite(change) || day < 1 || day > days) continue;
    if (result[day - 1] == null) result[day - 1] = 0;
    result[day - 1] += Math.max(0, change);
  }
  return result;
}
function currentBundleDay() {
  const day = root.__DASHBOARDMODERN_RUNTIME_ROOT__?.bundle?.day || {};
  const read = (key, slot) => {
    const value = Number(day?.[key]);
    if (Number.isFinite(value)) return Math.max(0, value);
    return numericState(slot);
  };
  return {
    solar: read("solar", "dm.energy_produzione_solare_oggi"),
    house: read("house", "dm.energy_consumo_casa_oggi"),
    gridImport: read("gridImport", "dm.energy_energia_prelevata_oggi"),
    gridExport: read("gridExport", "dm.energy_energia_immessa_oggi"),
    batteryCharged: read("batteryCharged", "dm.energy_batteria_caricata_oggi"),
    batteryDischarged: read("batteryDischarged", "dm.energy_batteria_scaricata_oggi")
  };
}
function balancedHouse(values, index, refs) {
  const solar = values.solar[index];
  const gridImport = refs.gridImport ? values.gridImport[index] : 0;
  const gridExport = refs.gridExport ? values.gridExport[index] : 0;
  const charged = refs.batteryCharged ? values.batteryCharged[index] : 0;
  const discharged = refs.batteryDischarged ? values.batteryDischarged[index] : 0;
  const hasCore = solar != null && (!refs.gridImport || gridImport != null) && (!refs.gridExport || gridExport != null);
  const hasBattery = (!refs.batteryCharged || charged != null) && (!refs.batteryDischarged || discharged != null);
  if (!hasCore || !hasBattery) return null;
  return Math.max(0, solar - (gridExport || 0) + (gridImport || 0) + (discharged || 0) - (charged || 0));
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
    state5.dailyChart?.destroy?.();
  } catch (_error) {
  }
  state5.dailyChart = null;
}
async function renderRealDailyChart(daysInMonth, selMonth, selYear) {
  const loading = doc?.getElementById("ed-chart-loading");
  const canvas = doc?.getElementById("ed-daily-canvas");
  if (!loading || !canvas) return false;
  destroyDailyChart(canvas);
  loading.style.display = "flex";
  loading.textContent = t("Carico i dati reali di Home Assistant…", "Loading real Home Assistant data…");
  canvas.style.display = "none";
  const now = /* @__PURE__ */ new Date();
  const year = Number(selYear) || now.getFullYear();
  const month = Math.max(1, Math.min(12, Number(selMonth) || now.getMonth() + 1));
  const currentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  const monthDays = Number(daysInMonth) || new Date(year, month, 0).getDate();
  const visibleDays = currentMonth ? Math.min(now.getDate(), monthDays) : monthDays;
  const start = new Date(year, month - 1, 1);
  const next = new Date(year, month, 1);
  const end = currentMonth ? now : next;
  const refs = energyHistoryRefs();
  const ids = [...new Set(Object.values(refs).filter(Boolean))];
  const service = root.DashboardModernEnergyService;
  const values = Object.fromEntries(Object.keys(refs).map((key) => [key, Array.from({ length: visibleDays }, () => null)]));
  if (ids.length && typeof service?.statisticsWithGrowth === "function") {
    try {
      const stats = await service.statisticsWithGrowth(ids, start.toISOString(), end.toISOString(), "day");
      Object.entries(refs).forEach(([key, entity]) => {
        if (entity) values[key] = bucketChanges(stats?.[entity] || [], visibleDays);
      });
    } catch (error) {
      root.console?.warn?.("[DashboardModern] Recorder daily chart unavailable", error);
    }
  }
  const production = values.solar.slice();
  const consumption = values.house.slice();
  for (let index = 0; index < visibleDays; index += 1) {
    const balanced = balancedHouse(values, index, refs);
    if (balanced != null) consumption[index] = balanced;
  }
  if (currentMonth && visibleDays > 0) {
    const today = currentBundleDay();
    const index = visibleDays - 1;
    if (today.solar != null) production[index] = today.solar;
    if (today.house != null) consumption[index] = today.house;
    if (today.solar != null && today.gridImport != null && today.gridExport != null) {
      consumption[index] = Math.max(
        0,
        today.solar - today.gridExport + today.gridImport + (today.batteryDischarged || 0) - (today.batteryCharged || 0)
      );
    }
  }
  const hasReal = production.some((value) => value != null) || consumption.some((value) => value != null);
  if (!hasReal) {
    chartMessage(t("Nessun dato giornaliero reale disponibile per questo periodo.", "No real daily data is available for this period."));
    return false;
  }
  if (!root.Chart) {
    chartMessage(t("Grafico non disponibile: Chart.js non è caricato.", "Chart unavailable: Chart.js is not loaded."));
    return false;
  }
  const labels = Array.from({ length: visibleDays }, (_, index) => String(index + 1));
  loading.style.display = "none";
  canvas.style.display = "block";
  canvas.dataset.dmBeta5RealHistory = `${year}-${String(month).padStart(2, "0")}`;
  canvas.dataset.dmBeta5LastDay = String(visibleDays);
  state5.dailyChart = new root.Chart(canvas.getContext("2d"), {
    type: "line",
    data: {
      labels,
      datasets: [
        { label: t("Produzione", "Production"), data: production, borderColor: "#16a34a", backgroundColor: "rgba(22,163,74,.14)", fill: true, tension: 0.25, pointRadius: 2, pointHoverRadius: 5, borderWidth: 2.5, spanGaps: false },
        { label: t("Consumo", "Consumption"), data: consumption, borderColor: "#0ea5e9", backgroundColor: "rgba(14,165,233,.08)", fill: true, tension: 0.25, pointRadius: 2, pointHoverRadius: 5, borderWidth: 2.2, spanGaps: false }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { intersect: false, mode: "index" },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (context) => `${context.dataset.label}: ${lEnergiaInParole(context.parsed.y, { decimali: 2 })}` } }
      },
      scales: { y: { beginAtZero: true, title: { display: true, text: "kWh" } }, x: { grid: { display: false } } }
    }
  });
  return true;
}
renderRealDailyChart.__dmActualHistory = true;
renderRealDailyChart.__dmBeta4CasaSolar = true;
renderRealDailyChart.__dmBeta5RealOnly = true;
function installRealDailyChartOwner() {
  const reportState = root.__DASHBOARDMODERN_ENERGY_REPORT_POLISH__;
  if (reportState) reportState.legacyDailyChart = null;
  if (root.renderEdDailyChart !== renderRealDailyChart) root.renderEdDailyChart = renderRealDailyChart;
  return true;
}
function run() {
  state5.frame = 0;
  syncConfigTabIcons();
  normalizeSectionRenameButtons();
  polishCarBrandMarks();
  polishRoomFirstInsert();
  polishAlertsFirstInsert();
  polishLightsEditor();
  polishClimateCards();
  keepSecondaryEnergyFlowsComplete();
  installRealDailyChartOwner();
}
function schedule3() {
  if (state5.frame) return;
  state5.frame = root.requestAnimationFrame?.(run) || root.setTimeout?.(run, 0);
}
function installStyles3() {
  installStyle("dm-beta5-root-causes-style", `
    /* Un telefono paga il vetro smerigliato anche quando non si vede.
     *
     * Sopra la Home stanno dodici finestre chiuse: meteo, clima, allarme,
     * carichi, lavatrice, auto, dettagli, tastierino, storico, conferma e i due
     * storici del server. Sono nascoste, ma restano larghe quanto lo schermo e
     * ognuna chiede al browser di sfocare tutto quello che ha dietro. Su un
     * computer non si nota; su un telefono sono dodici livelli a schermo intero
     * che la GPU tiene in memoria e ricompone a ogni scorrimento, e la stessa
     * cosa vale per la barra di navigazione mentre e' ritirata.
     *
     * Dentro due di quelle finestre girava anche una rotella di caricamento,
     * per sempre, senza che nessuno la stesse guardando.
     *
     * Lo sfondo sfocato torna appena la finestra si apre, ed e' l'unico momento
     * in cui qualcuno lo vede.
     *
     * E la barra tenuta ferma non fa eccezione, anche se sta sullo schermo:
     * il suo fondo e' **pieno** (navigation-section), quindi dietro non ci
     * passa niente e una sfocatura sarebbe lavoro che il browser rifa a ogni
     * scorrimento perche' nessuno la veda. Prima era gia' cosi' per sbaglio,
     * ma il fondo era a nove decimi: il vetro spento e l'otto per cento di
     * trasparenza insieme facevano leggere i titoli delle tessere
     * **attraverso** la barra. Adesso e' una scelta, e si tiene in piedi da
     * sola. */
    .modal-wrapper:not(.show),.modal-wrapper:not(.show) *,.clima-popup-overlay:not(.show),.clima-popup-overlay:not(.show) *,.hist-overlay:not(.show),.hist-overlay:not(.show) *,#srv-hist-overlay:not(.show),#srv-hist-overlay:not(.show) *,nav.tabs.bottom-nav-bar:not(.visible){backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
    .modal-wrapper:not(.show) *,.clima-popup-overlay:not(.show) *,.hist-overlay:not(.show) *,#srv-hist-overlay:not(.show) *{animation-play-state:paused!important}
    /* Lo sfondo sfocato deve crescere insieme alla dissolvenza, non comparire
     * di colpo.
     *
     * Le finestre chiuse non tengono piu' il vetro smerigliato, e va bene:
     * nessuno lo guarda. Ma quando la finestra si apre il browser deve
     * costruire la sfocatura a schermo intero tutta nello stesso disegno, e su
     * quel disegno il telefono perde un fotogramma: e' il tremolio che si vede
     * all'apertura di ogni popup.
     *
     * Le altre finestre (clima, storico, storico del server) sfumano gia' ogni
     * proprieta' insieme, quindi il problema non ce l'hanno. Solo .modal-wrapper
     * elenca a mano cosa sfumare, e nell'elenco la sfocatura non c'era: qui la
     * aggiungiamo, con gli stessi 0.4s della dissolvenza. */
    .modal-wrapper{transition:visibility 0s .4s,opacity .4s ease,backdrop-filter .4s ease,-webkit-backdrop-filter .4s ease!important}
    .modal-wrapper.show{transition:opacity .4s ease,backdrop-filter .4s ease,-webkit-backdrop-filter .4s ease!important}
    /* Il foglio su un livello suo, mentre e' in scena.
     *
     * La sfocatura del velo rilegge lo sfondo: ogni scrittura dietro la
     * finestra e' una sfocatura da rifare, e finche' il contenuto del foglio
     * sta nello stesso livello viene ridipinto insieme a lei. Dietro il popup
     * dell'auto, aperto dal cerchio della Wallbox, sono state contate
     * millesettecento scritture in quattro secondi con gli stati fermi: e' da
     * li' che veniva il lampo.
     *
     * La promozione era stata data alla sola finestra dei carichi, quando il
     * lampo si e' visto li'. Ma il motivo non era mai stato suo: vale per ogni
     * finestra che si apra su una pagina viva, e l'auto, il clima, lo storico e
     * la lavatrice stanno tutte nella stessa condizione. Undici finestre, e
     * nessuna ha figli fissi che un livello nuovo strapperebbe alla
     * finestra del browser: verificato aprendole tutte. Vale solo mentre la
     * finestra e' in scena, e non tocca la trasformazione dell'animazione. */
    .modal-wrapper.show>.modal-card{will-change:transform}
    /* E la stessa cosa vale per la barra in basso.
     *
     * Anche lei non tiene il vetro smerigliato mentre e' ritirata, e anche lei
     * elenca a mano cosa sfumare — movimento, posizione, opacita', ombra — con
     * la sfocatura fuori dall'elenco. Ricompare con un tocco, e in quel tocco la
     * sfocatura si accendeva di colpo: il tremolio si vedeva sulla barra come si
     * vedeva sulle finestre. Sale insieme alla dissolvenza, come la' . */
    nav.tabs.bottom-nav-bar{transition:transform .4s cubic-bezier(0.175,0.885,0.32,1.275),bottom .4s cubic-bezier(0.175,0.885,0.32,1.275),opacity .3s ease,box-shadow .4s ease,backdrop-filter .3s ease,-webkit-backdrop-filter .3s ease!important}
    .ed-tab[data-tab]>.dm-beta4-tab-icon{display:inline-grid!important;place-items:center!important;flex:0 0 auto!important;min-width:1.2em!important;margin-right:5px!important;visibility:visible!important;opacity:1!important}
    /* Il disegno di casa occupa il posto del simbolo, alla stessa misura. */
    .ed-tab[data-tab]>.dm-beta4-tab-icon>.dm-oggetto{width:20px;height:20px;display:block}
    .ed-tab[data-tab]>.dm-beta4-tab-label{display:inline!important;white-space:nowrap!important}
    /* Telefono tenuto in piedi: della linguetta resta il simbolo.
     *
     * Le linguette della configurazione stanno in colonna, e su trecentonovanta
     * pixel una colonna che scrive anche i nomi si porta via un terzo dello
     * schermo per dire quello che il simbolo dice gia'. Il nome non sparisce
     * davvero: resta nel titolo del tasto — quindi anche per chi legge a voce —
     * e ricompare da solo appena il telefono si gira, perche' in orizzontale lo
     * schermo e' largo abbastanza e questa regola non vale piu'.
     *
     * Sta qui e non nel foglio della plancia perche' e' qui che quel pezzo di
     * linguetta nasce, e sono queste righe a imporgli di vedersi: nasconderlo
     * da un altro foglio vorrebbe dire due padroni sulla stessa decisione. */
    @media (orientation:portrait) and (max-width:640px){
      #editor-modal .ed-tab[data-tab]>.dm-beta4-tab-label{display:none!important}
      #editor-modal .ed-tab[data-tab]>.dm-beta4-tab-icon{margin-right:0!important;font-size:21px!important}
      #editor-modal .ed-tab[data-tab]>.dm-beta4-tab-icon>.dm-oggetto{width:24px;height:24px}
    }

    #ed-body .ed-row[data-section-key] .ed-row-main{display:grid!important;grid-template-columns:minmax(0,1fr) 44px!important;grid-template-rows:auto!important;align-items:center!important;gap:8px!important;min-width:0!important;padding-right:0!important;position:relative!important}
    #ed-body .ed-row[data-section-key] .ed-row-main>.ed-row-new{grid-column:1!important;grid-row:1!important;min-width:0!important}
    #ed-body .ed-row[data-section-key] .dm-inline-rename[data-dm-beta5-primary="true"]{grid-column:2!important;grid-row:1!important;position:static!important;inset:auto!important;transform:none!important;display:grid!important;place-items:center!important;width:44px!important;min-width:44px!important;height:44px!important;min-height:44px!important;margin:0!important;padding:0!important;border:1px solid color-mix(in srgb,var(--info-color,#0ea5e9) 28%,var(--divider-color,#dbe4ee))!important;border-radius:13px!important;background:color-mix(in srgb,var(--info-color,#0ea5e9) 10%,var(--card-background-color,#fff))!important;color:var(--text,#0f172a)!important;font-size:19px!important;line-height:1!important;box-shadow:none!important;overflow:visible!important}
    /* Only the copies outside the row's main cell are hidden while this module's
     * pass has not run yet. Hiding every unmarked button meant a row printed by
     * another owner after the pass — which happens whenever the tab is redrawn
     * — showed no rename at all until something scheduled another pass. The
     * pass still removes the copies; this rule only covers the window before
     * it. */
    #ed-body .ed-row[data-section-key] :not(.ed-row-main)>.dm-inline-rename[data-rename]:not([data-dm-beta5-primary="true"]){display:none!important}

    /* Il colore del marchio non lo decide questa riga.
     *
     * C'era un color:var(--info-color) con !important, e dipingeva OGNI logo
     * dello stesso azzurro: nato quando i marchi erano sagome monocrome da
     * rendere visibili, e diventato il motivo per cui la tinta d'istituto non
     * arrivava mai a schermo: un !important batte anche lo stile scritto
     * sull'elemento. Adesso il colore lo porta il marchio (Tesla rosso, BMW
     * blu, Renault giallo) e per le case il cui marchio e' nero decide il tema.
     * Qui restano la forma e il fondo, che erano l'altra meta' del lavoro. */
    /* Il «display» lo dichiara personalization-section, che il marchio lo
       disegna: qui c'era un «grid!important» che vinceva sul suo «inline-grid»,
       quindi la riga del padrone non si e' mai vista. Adesso il padrone dice
       «grid» — cioe' quello che si vedeva davvero — e qui resta soltanto lo
       sfondo, che e' la cosa per cui questo foglio esiste. */
    .dm-car-brand{place-items:center!important;background:transparent!important}
    .dm-beta5-brand-logo{display:grid!important;place-items:center!important;width:82px!important;height:54px!important;color:currentColor!important}
    .dm-beta5-brand-logo svg{display:block!important;width:78px!important;height:50px!important;max-width:100%!important;overflow:visible!important}
    /* Il riquadro del marchio e la sua pastiglia li misura beta9: le tre
       misure che stavano qui perdevano tutte, e restavano solo a far numero. */
    [data-brand-preview] .dm-beta5-brand-logo{width:86px!important;height:56px!important}

    /* Il quadratino grezzo dell'icona non si vede MAI: «non voglio vedere
     * doppie icone». Il campo resta nel documento — e' quello che i
     * salvataggi leggono e che il selettore dal catalogo compila — ma a
     * schermo c'e' solo il trigger che apre il catalogo, su ogni misura.
     * Prima si nascondeva solo da telefono, e da desktop uscivano due
     * icone affiancate. */
    #ed-body[data-dm-beta5-rooms="true"] .dm-beta5-room-add-row{display:grid!important;grid-template-columns:58px minmax(0,1fr)!important;gap:10px!important;align-items:center!important;margin-bottom:10px!important}
    #ed-body[data-dm-beta5-rooms="true"] #ed-room-icon{display:none!important}
    #ed-body[data-dm-beta5-rooms="true"] #ed-room-icon-preview{display:none!important}
    /* I due campi devono riempire la loro colonna.
     *
     * La riga nasce dal runtime come una fila flex e i campi si allargavano con
     * il loro flex. Qui sopra la riga diventa una griglia, e in una griglia quel
     * flex non vale piu' niente: un campo di testo tiene la sua larghezza
     * naturale, che senza testo dentro e' zero. Restavano due quadratini larghi
     * quanto la loro cornice, con il resto della riga vuoto. La versione stretta
     * lo aveva gia' risolto per il nome; ora vale anche a schermo largo. */
    #ed-body[data-dm-beta5-rooms="true"] #ed-room-icon,#ed-body[data-dm-beta5-rooms="true"] #ed-room-name{box-sizing:border-box!important;width:100%!important;min-width:0!important;margin:0!important}
    #ed-body[data-dm-beta5-rooms="true"] .dm-beta5-room-icon-trigger{display:grid!important;place-items:center!important;width:58px!important;height:58px!important;min-width:58px!important;padding:0!important;border:1px solid color-mix(in srgb,var(--info-color,#0ea5e9) 24%,var(--divider-color,#dbe4ee))!important;border-radius:16px!important;background:color-mix(in srgb,var(--info-color,#0ea5e9) 8%,var(--card-background-color,#fff))!important;cursor:pointer!important;overflow:hidden!important}

    #ed-body[data-dm-beta5-alerts="true"]{display:grid!important;gap:14px!important}
    #ed-body[data-dm-beta5-alerts="true"] #ed-avv-custom[hidden],#ed-body[data-dm-beta5-alerts="true"] #ed-avv-custom[aria-hidden="true"]{display:none!important}
    #ed-body[data-dm-beta5-alerts="true"] #ed-avv-grp,#ed-body[data-dm-beta5-alerts="true"] #ed-avv-name,#ed-body[data-dm-beta5-alerts="true"] #ed-avv-cond,#ed-body[data-dm-beta5-alerts="true"] #ed-avv-val{box-sizing:border-box!important;width:100%!important;min-width:0!important;margin:0!important}
    #ed-body[data-dm-beta5-alerts="true"] .dm-beta5-alert-entity-row{display:grid!important;grid-template-columns:minmax(0,1fr) 52px!important;gap:8px!important;width:100%!important;min-width:0!important;margin:0!important}
    #ed-body[data-dm-beta5-alerts="true"] .dm-beta5-alert-entity-row>#ed-avv-ent{width:100%!important;min-width:0!important;margin:0!important}
    #ed-body[data-dm-beta5-alerts="true"] #ed-avv-custom{grid-template-columns:1fr!important;gap:10px!important;width:100%!important;min-width:0!important;margin-top:10px!important}
    #ed-body[data-dm-beta5-alerts="true"] #ed-avv-custom>.ed-btn-add{display:block!important;width:100%!important;min-height:48px!important;height:auto!important;margin:0!important;padding:12px 16px!important;white-space:normal!important;line-height:1.25!important}
    #ed-body[data-dm-beta5-alerts="true"] #ed-avv-ents{width:100%!important;min-width:0!important;margin:0!important;line-height:1.4!important}
    #ed-body[data-dm-beta5-alerts="true"] .dm-beta5-alert-icon-row{display:grid!important;grid-template-columns:minmax(0,1fr) 54px!important;gap:8px!important;width:100%!important;min-width:0!important}
    #ed-body[data-dm-beta5-alerts="true"] .dm-beta5-alert-icon-row>#ed-avv-icon{width:100%!important;min-width:0!important;margin:0!important}
    #ed-body[data-dm-beta5-alerts="true"] .dm-beta5-alert-icon-trigger{display:grid!important;place-items:center!important;width:54px!important;height:50px!important;min-width:54px!important;padding:0!important;border-radius:14px!important;box-shadow:none!important}

    #page-clima[data-dm-beta5-climate="canonical"] .clima-premium-grid{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))!important;gap:16px!important;align-items:start!important}
    #page-clima[data-dm-beta5-climate="canonical"] .cp-card{box-sizing:border-box!important;aspect-ratio:auto!important;min-height:0!important;height:auto!important;max-height:none!important;justify-content:flex-start!important;padding:16px!important;gap:14px!important;overflow:hidden!important}
    #page-clima[data-dm-beta5-climate="canonical"] .cp-header{flex:0 0 auto!important}
    #page-clima[data-dm-beta5-climate="canonical"] .cp-body{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;align-items:end!important;gap:18px!important;flex:0 0 auto!important;min-height:0!important;padding:8px 4px!important;margin:0!important}
    #page-clima[data-dm-beta5-climate="canonical"] .cp-temp-current-wrap{align-items:flex-end!important;text-align:right!important}
    #page-clima[data-dm-beta5-climate="canonical"] .cp-controls{flex:0 0 auto!important;margin:0!important;min-height:54px!important;height:54px!important;padding:5px!important}
    #page-clima[data-dm-beta5-climate="canonical"] .cp-btn{height:42px!important}
    #page-clima[data-dm-beta5-climate="canonical"] .cp-temp-target .val{font-size:38px!important;line-height:1!important}

    #ed-daily-canvas[data-dm-beta5-real-history]{min-height:250px!important}

    @media(max-width:760px){
      #ed-body .ed-row[data-section-key] .ed-row-main{grid-template-columns:minmax(0,1fr) 42px!important}
      #ed-body .ed-row[data-section-key] .dm-inline-rename[data-dm-beta5-primary="true"]{width:42px!important;min-width:42px!important;height:42px!important;min-height:42px!important}

      #ed-body[data-dm-beta5-rooms="true"] .dm-beta5-room-add-row{grid-template-columns:56px minmax(0,1fr)!important;gap:9px!important}
      #ed-body[data-dm-beta5-rooms="true"] #ed-room-icon{display:none!important}
      #ed-body[data-dm-beta5-rooms="true"] #ed-room-name{grid-column:2!important;min-width:0!important;width:100%!important}

      #ed-body[data-dm-beta5-lights="true"] .dm-light-group>.ed-list{display:grid!important;gap:10px!important}
      #ed-body[data-dm-beta5-lights="true"] .dm-light-row[data-dm-beta5-light-row="true"]{box-sizing:border-box!important;display:grid!important;grid-template-columns:minmax(0,1fr) 44px 44px!important;grid-template-areas:"main edit delete" "room room room"!important;grid-template-rows:auto auto!important;grid-auto-rows:auto!important;align-items:center!important;gap:8px!important;width:100%!important;min-width:0!important;min-height:0!important;height:auto!important;padding:12px!important;overflow:visible!important}
      #ed-body[data-dm-beta5-lights="true"] .dm-light-row>.dm-light-order{display:none!important}
      #ed-body[data-dm-beta5-lights="true"] .dm-light-row>[data-dm-light-main="true"]{grid-area:main!important;display:block!important;position:static!important;width:auto!important;min-width:0!important;min-height:48px!important;padding:3px 4px!important;visibility:visible!important;opacity:1!important;overflow:hidden!important}
      #ed-body[data-dm-beta5-lights="true"] .dm-light-row>[data-dm-light-main="true"]>.ed-row-new{display:block!important;position:static!important;visibility:visible!important;opacity:1!important;font-size:15px!important;line-height:1.3!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
      #ed-body[data-dm-beta5-lights="true"] .dm-light-row>[data-dm-light-main="true"]>.ed-row-old{display:block!important;position:static!important;visibility:visible!important;opacity:1!important;margin-top:4px!important;font-size:11px!important;line-height:1.25!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
      #ed-body[data-dm-beta5-lights="true"] .dm-light-row>.dm-light-room{grid-area:room!important;grid-column:auto!important;grid-row:auto!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;height:48px!important;margin:0!important}
      #ed-body[data-dm-beta5-lights="true"] .dm-light-row>.dm-light-edit{grid-area:edit!important;display:grid!important;place-items:center!important;position:static!important;width:44px!important;height:44px!important;margin:0!important}
      #ed-body[data-dm-beta5-lights="true"] .dm-light-row>.dm-light-delete{grid-area:delete!important;display:grid!important;place-items:center!important;position:static!important;width:44px!important;height:44px!important;margin:0!important}
      #ed-body[data-dm-beta5-lights="true"] .dm-light-add-form{display:grid!important;grid-template-columns:1fr!important;gap:10px!important;width:100%!important;min-width:0!important}
      #ed-body[data-dm-beta5-lights="true"] .dm-beta5-light-entity-row{display:grid!important;grid-template-columns:minmax(0,1fr) 52px!important;gap:8px!important;width:100%!important;min-width:0!important}

      #page-clima[data-dm-beta5-climate="canonical"] .clima-premium-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}
      #page-clima[data-dm-beta5-climate="canonical"] .cp-card{min-height:0!important;height:auto!important;max-height:none!important;padding:14px!important;gap:11px!important;border-radius:20px!important}
      #page-clima[data-dm-beta5-climate="canonical"] .cp-body{padding:6px 3px!important;gap:12px!important}
      #page-clima[data-dm-beta5-climate="canonical"] .cp-temp-target .val{font-size:34px!important}
      #page-clima[data-dm-beta5-climate="canonical"] .cp-controls{min-height:52px!important;height:52px!important}
      #page-clima[data-dm-beta5-climate="canonical"] .cp-btn{height:40px!important}
    }
  `);
}
function installBeta4MobilePolishSection() {
  if (!doc || state5.installed) return;
  state5.installed = true;
  installStyles3();
  const afterLegacy = () => {
    installRealDailyChartOwner();
    for (const name of [
      "editorSwitch",
      "edNavMove",
      "editorRenderStanze",
      "editorRenderLuci",
      "editorRenderAvvisi",
      "renderEnergyDashboard",
      "render",
      "buildClimaCards"
    ]) wrapFunction(name, `__dmBeta5_${name}`, schedule3);
    schedule3();
  };
  root.addEventListener?.("dashboardmodern:legacy-ready", afterLegacy);
  root.addEventListener?.("dashboardmodern:runtime-ready", () => {
    installRealDailyChartOwner();
    schedule3();
  });
  root.addEventListener?.("dashboardmodern:period-bundle", schedule3);
  root.addEventListener?.("dashboardmodern:energy-stable", schedule3);
  if (!state5.listeners) {
    state5.listeners = true;
    doc.addEventListener("click", (event) => {
      if (event.target?.closest?.(".ed-tab,.dm-inline-rename,[data-brand-preview],.dm-picker-option,.ed-btn-add,.dm-entity-picker,.sub-tab-btn")) root.setTimeout?.(schedule3, 0);
    }, true);
    doc.addEventListener("change", (event) => {
      if (event.target?.closest?.("#editor-modal,#ed-body,#dm-visual-picker,#page-energy")) root.setTimeout?.(schedule3, 0);
    }, true);
  }
  installRealDailyChartOwner();
  schedule3();
}
senzaCadere(installBeta4MobilePolishSection);

// src/sections/beta9-real-device-polish-section.js
var KEY6 = "__DASHBOARDMODERN_BETA9_REAL_DEVICE_POLISH__";
var state6 = root[KEY6] ||= {
  installed: false,
  frame: 0,
  storeUnsubscribe: null
};
function polishQuickActions() {
  return Boolean(root.DashboardModernIconEngine?.syncQuickActions?.());
}
function polishActionPicker() {
  const picker = doc?.querySelector?.('#dm-visual-picker[data-kind="action"][data-dm-icon-engine="single-owner"]');
  return Boolean(picker);
}
function configuredRooms() {
  try {
    const values2 = dashboardStore()?.getSection?.("rooms");
    if (Array.isArray(values2)) return values2;
  } catch (_error) {
  }
  const values = readJson("cd_stanze", []);
  return Array.isArray(values) ? values : [];
}
function roomMarkup(room, size = 34) {
  const value = clean(room?.icon || room?.name || "mdi:home");
  try {
    return roomVisual(value, size) || root.cdIconMarkup?.(value, size) || esc(value);
  } catch (_error) {
    return esc(value.startsWith("mdi:") ? "🏠" : value);
  }
}
function polishRoomRows() {
  const body = doc?.getElementById("ed-body");
  const tab = clean(doc?.querySelector(".ed-tab.active")?.dataset?.tab);
  if (!body || tab !== "stanze") return false;
  const rooms = configuredRooms();
  const rows = [...body.querySelectorAll(".ed-row")];
  rows.forEach((row) => {
    const edit = row.querySelector('[data-dm-edit-kind="room"][data-dm-edit-index]');
    let index = Number.parseInt(edit?.dataset?.dmEditIndex || "-1", 10);
    if (!(index >= 0 && index < rooms.length)) {
      const label = clean(row.querySelector(".ed-row-new")?.textContent).toLowerCase();
      index = rooms.findIndex((room2) => label.includes(clean(room2.name).toLowerCase()));
    }
    const room = rooms[index];
    if (!room) return;
    row.classList.add("dm-room-config-row");
    let visual = row.querySelector(".dm-room-list-icon");
    if (!visual) {
      visual = doc.createElement("span");
      visual.className = "dm-room-list-icon";
      row.prepend(visual);
    }
    const token = clean(room.icon || room.name || "mdi:home");
    visual.dataset.roomIcon = token;
    if (!root.DashboardModernIconEngine?.render?.(visual, "room", token, { size: 31 })) {
      visual.innerHTML = roomMarkup(room, 34);
    }
    visual.setAttribute("title", clean(room.name));
  });
  return true;
}
function temperatureForm() {
  return doc?.querySelector("#editor-modal [data-temperature-form]") || null;
}
function isTemperatureEdit(form) {
  return /^(modifica|edit)\b/i.test(clean(form?.querySelector("[data-temperature-form-title]")?.textContent));
}
function rebuildTemperatureRoomOptions(form, select) {
  const rooms = configuredRooms();
  if (!rooms.length) return;
  const current = clean(select.value || form.dataset.dmOriginalRoom);
  const options = rooms.map((room) => {
    const id = clean(room.id || room.name);
    const icon = clean(room.icon);
    const marker = (clean(room.temp) || clean(room.hum)) && id !== current ? t(" — configurata", " — configured") : "";
    const labelIcon = icon && !icon.startsWith("mdi:") ? `${icon} ` : "";
    return `<option value="${esc(id)}" ${id === current ? "selected" : ""}>${esc(labelIcon)}${esc(room.name || id)}${marker}</option>`;
  }).join("");
  if (select.dataset.dmRoomOptionsSignature !== options) {
    select.innerHTML = options;
    select.dataset.dmRoomOptionsSignature = options;
  }
  if ([...select.options].some((option) => option.value === current)) select.value = current;
}
function repairTemperatureRoomSelect() {
  const form = temperatureForm();
  const select = form?.querySelector("#dm-temperature-room");
  if (!form || !select || !isTemperatureEdit(form)) return false;
  form.dataset.dmOriginalRoom ||= clean(select.value);
  select.disabled = false;
  select.removeAttribute("disabled");
  select.removeAttribute("aria-disabled");
  select.tabIndex = 0;
  select.dataset.dmTemperatureRoomEditable = "true";
  select.dataset.dmRealDeviceEditable = "true";
  select.style.setProperty("pointer-events", "auto", "important");
  select.style.setProperty("opacity", "1", "important");
  select.style.setProperty("cursor", "pointer", "important");
  select.style.setProperty("position", "relative", "important");
  select.style.setProperty("z-index", "8", "important");
  rebuildTemperatureRoomOptions(form, select);
  if (select.dataset.dmPreOpenGuard !== "true") {
    select.dataset.dmPreOpenGuard = "true";
    for (const eventName of ["pointerdown", "touchstart", "mousedown", "focus"]) {
      select.addEventListener(eventName, () => {
        select.disabled = false;
        select.removeAttribute("disabled");
        select.style.setProperty("pointer-events", "auto", "important");
      }, true);
    }
  }
  return true;
}
function polishShutters() {
  const page = doc?.getElementById("page-tapparelle");
  if (!page) return false;
  page.dataset.dmShutterDesign = "beta9-compact-real";
  page.querySelectorAll(".tapp-card").forEach((card) => {
    card.classList.add("dm-beta9-real-shutter-card");
    card.style.setProperty("width", "100%", "important");
    card.style.setProperty("min-height", "0", "important");
    card.style.setProperty("padding", "14px", "important");
    card.style.setProperty("gap", "10px", "important");
    card.style.setProperty("border-radius", "var(--dm-tapp-angolo, 20px)", "important");
    card.style.setProperty("animation", "none", "important");
    card.style.setProperty("transform", "none", "important");
  });
  page.querySelectorAll(".tapp-win").forEach((windowNode) => {
    windowNode.classList.add("dm-beta9-real-shutter-window");
    windowNode.style.setProperty("height", "132px", "important");
    windowNode.style.setProperty("min-height", "132px", "important");
    windowNode.style.setProperty("max-height", "132px", "important");
    windowNode.style.setProperty("margin", "0", "important");
    windowNode.style.setProperty("animation", "none", "important");
  });
  page.querySelectorAll(".tapp-shutter").forEach((shutter) => {
    shutter.style.setProperty("transition", "height .55s cubic-bezier(.2,.8,.2,1)", "important");
    shutter.style.setProperty("filter", "none", "important");
    shutter.style.setProperty("animation", "none", "important");
  });
  page.querySelectorAll(".tapp-shutter i").forEach((slat) => {
    slat.style.setProperty("animation", "none", "important");
    slat.style.setProperty("filter", "none", "important");
    slat.style.setProperty("transform", "none", "important");
  });
  return true;
}
function shutterMoving() {
  const storeCovers = dashboardStore()?.getSection?.("covers") || [];
  const covers = Array.isArray(storeCovers) ? storeCovers : [];
  const states = allStates();
  return covers.some((cover) => {
    const entity = clean(cover.entity || cover.entities?.[0]);
    return ["opening", "closing"].includes(clean(states[entity]?.state).toLowerCase());
  });
}
var ALERT_KINDS = Object.freeze([
  { kind: "door", words: /\bport[ae]\b|portone|ingresso|door|gate/, icons: /🚪|🔓|🔒/ },
  { kind: "window", words: /finestr|window|velux|lucernar/, icons: /🪟/ },
  { kind: "battery", words: /batter|low battery/, icons: /🔋/ },
  { kind: "leak", words: /perdit|allagament|acqua|leak|flood|water|pioggia|rain/, icons: /💧|🌊|🚰|🚿|🛁|🌧️|💦/ },
  { kind: "flame", words: /incendi|fumo|fiamm|gas|fire|smoke|calder|boiler/, icons: /🔥|🌫️|💨|🧯|♨️/ },
  { kind: "motion", words: /moviment|presenz|motion|presence|persona/, icons: /🏃|🚶|👤|🐶|🐱/ },
  { kind: "temperature", words: /temperatur|gelo|freddo|caldo|frost|heat|cold/, icons: /🌡️|❄️|🧊|☀️/ },
  { kind: "power", words: /consum|corrente|potenz|energia|power|presa|plug|rete|wifi|segnale/, icons: /🔌|⚡|📈|📉|📶|📡/ },
  { kind: "light", words: /luce|luci|light|lampad|illumin/, icons: /💡|🔆|🔦/ },
  { kind: "security", words: /antifurto|allarme|alarm|security|sicurezza|telecamer|camera/, icons: /🛡️|🚨|⚠️|🔔|📹|🎥|⏰|❗|🔴/ }
]);
function classifyAlert(card) {
  const name = clean(
    card.querySelector(".g-name")?.textContent || card.querySelector(".dm-tile-label")?.textContent || card.textContent
  ).toLowerCase();
  if (/tapparell|shutter|tenda|cover/.test(name)) return shutterMoving() ? "shutter-moving" : "shutter";
  for (const entry of ALERT_KINDS) {
    if (entry.words.test(name)) return entry.kind;
  }
  const glyph = clean(
    (card.querySelector(".g-icon-wrap") || card.querySelector(".dm-tile-chip"))?.textContent
  );
  if (glyph) {
    for (const entry of ALERT_KINDS) {
      if (entry.icons.test(glyph)) return entry.kind;
    }
  }
  return "generic";
}
function glyphOf(icon) {
  const oggetto = icon.querySelector(":scope > .dm-oggetto, :scope > .dm-icon-engine-glyph");
  if (oggetto) return oggetto;
  const existing = icon.querySelector(":scope > .dm-alert-glyph");
  if (existing && icon.childNodes.length === 1) return existing;
  const glyph = existing || doc.createElement("span");
  if (!existing) glyph.className = "dm-alert-glyph";
  const text = clean(icon.textContent);
  if (clean(glyph.textContent) !== text) glyph.textContent = text;
  icon.textContent = "";
  icon.append(glyph);
  return glyph;
}
function polishAlertAnimations() {
  const bersagli = [
    ...doc?.querySelectorAll?.("#page-home .glance-card") || [],
    ...doc?.querySelectorAll?.('#dm-widgets .dm-tile[data-alert="true"]') || []
  ];
  bersagli.forEach((card) => {
    const icon = (
      /* Dove sta il simbolo: nel Quadro e' il disco, nella tessera del ponte
       * e' la pastiglia. `.dm-tile-ic` e `.dm-tile-ring i` erano i nomi di
       * prima, e da quando non esistono piu' questo giro non trovava niente:
       * gli avvisi del ponte restavano immobili. */
      card.querySelector(".g-icon-wrap") || card.querySelector(".dm-tile-chip")
    );
    if (!icon) return;
    const kind = classifyAlert(card);
    if (icon.dataset.dmAlertMotion === kind && icon.classList.contains(`dm-alert-${kind}`)) return;
    for (const name of [...icon.classList]) {
      if (name === "anim-ping" || name.startsWith("dm-alert-")) icon.classList.remove(name);
    }
    icon.classList.add(`dm-alert-${kind}`);
    if (kind !== "static") glyphOf(icon);
    icon.dataset.dmAlertMotion = kind;
  });
  return true;
}
function polishLightAddForm() {
  const form = doc?.querySelector("#ed-body .dm-light-add-form[data-light-add-form]");
  if (!form) return false;
  form.dataset.dmLightAddLayout = "beta9-real";
  const row = form.querySelector(":scope > .ed-form-row");
  if (row) row.classList.add("dm-light-add-entity-row");
  const entity = form.querySelector("#luce-add-ent");
  const search = row?.querySelector(".dm-entity-picker");
  const name = form.querySelector("#luce-add-name");
  const add = form.querySelector(".ed-btn-add");
  for (const input of [entity, name]) {
    input?.style?.setProperty("width", "100%", "important");
    input?.style?.setProperty("min-width", "0", "important");
    input?.style?.setProperty("max-width", "100%", "important");
  }
  if (search) {
    search.style.setProperty("position", "static", "important");
    search.style.setProperty("transform", "none", "important");
    search.style.setProperty("margin", "0", "important");
  }
  add?.style?.setProperty("width", "100%", "important");
  return true;
}
function ensureStyleLast() {
  const style = doc?.getElementById("dm-beta9-real-device-polish-style");
  if (style && style.parentElement === doc.head && style !== doc.head.lastElementChild) doc.head.append(style);
}
function run2() {
  state6.frame = 0;
  installOwners();
  ensureStyleLast();
  polishQuickActions();
  polishActionPicker();
  polishRoomRows();
  repairTemperatureRoomSelect();
  polishShutters();
  polishAlertAnimations();
  polishLightAddForm();
}
function schedule4() {
  if (state6.frame) return;
  state6.frame = root.requestAnimationFrame?.(run2) || root.setTimeout?.(run2, 0) || 0;
}
function scheduleAfterLegacyWork() {
  schedule4();
  root.setTimeout?.(schedule4, 0);
  root.setTimeout?.(schedule4, 70);
}
function installOwners() {
  for (const name of [
    "editorSwitch",
    "buildQuickActions",
    "renderTapparelle",
    "buildTempCards",
    "render",
    /* `cdFillRoomSelects` stava qui e non esiste: in tutto il frontale lo si
     * chiama solo con l'interrogativo (`globalThis.cdFillRoomSelects?.()`),
     * perche' nessun guscio lo definisce. Era un aggancio a vuoto. */
    // The alerts the user creates live in their own wrap, redrawn by the
    // runtime whenever one of them starts or stops matching. Without this the
    // motion only reached them on the next unrelated state change.
    "cdRenderCustomAvvisi"
  ]) wrapFunction(name, "__dmBeta9RealDevicePolish", scheduleAfterLegacyWork);
}
function subscribeStore3() {
  if (state6.storeUnsubscribe) return;
  const store2 = dashboardStore();
  if (typeof store2?.subscribe !== "function") return;
  state6.storeUnsubscribe = store2.subscribe((change) => {
    if (["rooms", "ev", "lights", "covers", "snapshot"].includes(change?.section))
      scheduleAfterLegacyWork();
  });
}
function installStyles4() {
  installStyle("dm-beta9-real-device-polish-style", `
    html body #page-home #qa-grid .qa-btn .icon{
      display:grid!important;place-items:center!important;width:58px!important;height:58px!important;
      min-width:58px!important;min-height:58px!important;padding:0!important;border-radius:0!important;
      background:transparent!important;box-shadow:none!important;line-height:1!important;overflow:visible!important
    }
    html body #page-home #qa-grid .qa-btn .icon .dm-v01525-action-glyph{
      display:block!important;font-family:Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif!important;
      font-size:42px!important;line-height:1!important;filter:none!important
    }
    #dm-beta9-action-picker .dm-picker-visual,
    #dm-visual-picker[data-kind="action"] .dm-picker-visual{
      background:transparent!important;color:inherit!important
    }
    #dm-beta9-action-picker .dm-v01525-picker-glyph,
    #dm-visual-picker[data-kind="action"] .dm-v01525-picker-glyph{
      display:block!important;font-family:Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif!important;
      font-size:38px!important;line-height:1!important
    }

    /* Il marchio porta il suo colore, e qui non glielo si toglie piu'.
     *
     * Queste righe sono di quando i loghi arrivavano da un CDN come immagini:
     * si normalizzava tutto a un inchiostro solo, e le figure si scolorivano a
     * forza. Da quando le figure stanno in casa e si disegnano come maschera,
     * ognuna sa gia' di che colore e' — quello vero del marchio — e chi non ne
     * ha uno leggibile su fondo scuro apposta non lo dichiara, cosi' segue il
     * tema. Una regola di colore marcata importante, qui sopra, li rimetteva
     * tutti e trentotto dello stesso grigio: esattamente cio' che era stato
     * chiesto di non fare. Della pastiglia si tiene solo il fondo bianco. */
    [data-ev-appearance] .dm-brand-preview,
    #dm-visual-picker[data-kind="car"] .dm-picker-visual{
      background:#fff!important
    }
    #dm-visual-picker[data-kind="car"] .dm-picker-option{
      min-height:116px!important;padding:12px 9px!important;overflow:hidden!important
    }
    #dm-visual-picker[data-kind="car"] .dm-picker-visual{
      width:96px!important;height:58px!important;min-width:0!important;min-height:0!important;padding:7px!important;
      border-radius:13px!important;overflow:hidden!important
    }
    #dm-visual-picker[data-kind="car"] .dm-picker-visual .dm-car-brand{
      width:82px!important;max-width:82px!important;height:44px!important;max-height:44px!important;
      padding:0!important;overflow:hidden!important
    }

    #ed-body .ed-row.dm-room-config-row{
      display:grid!important;grid-template-columns:48px minmax(0,1fr) 44px 44px!important;
      gap:9px!important;align-items:center!important;min-width:0!important;overflow:visible!important
    }
    #ed-body .dm-room-config-row>.dm-room-list-icon{
      display:grid!important;grid-column:1!important;place-items:center!important;width:46px!important;height:46px!important;
      min-width:46px!important;visibility:visible!important;opacity:1!important;border-radius:14px!important;
      background:color-mix(in srgb,var(--primary-color,#0ea5e9) 10%,transparent)!important;
      color:var(--primary-color,#0ea5e9)!important;overflow:hidden!important
    }
    #ed-body .dm-room-config-row>.ed-row-main{grid-column:2!important;display:block!important;min-width:0!important}

    #editor-modal [data-temperature-form] #dm-temperature-room[data-dm-real-device-editable="true"]{
      display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;
      position:relative!important;z-index:8!important;width:100%!important;min-height:54px!important;
      cursor:pointer!important;touch-action:manipulation!important
    }

    /* Le colonne le decide il foglio della pagina Finestre (#349): scritte
       anche qui erano la stessa misura con due padroni, e quella che vinceva
       non era quella che si andava a correggere. */
    html body #page-tapparelle[data-dm-shutter-design="beta9-compact-real"] .tapp-card.dm-beta9-real-shutter-card{
      width:100%!important;min-height:0!important;padding:14px!important;gap:10px!important;
      border-radius:var(--dm-tapp-angolo,20px)!important;animation:none!important;transform:none!important
    }
    html body #page-tapparelle[data-dm-shutter-design="beta9-compact-real"] .tapp-win.dm-beta9-real-shutter-window{
      height:132px!important;min-height:132px!important;max-height:132px!important;margin:0!important;
      border-radius:17px!important;animation:none!important
    }
    html body #page-tapparelle[data-dm-shutter-design="beta9-compact-real"] .tapp-shutter.opening i,
    html body #page-tapparelle[data-dm-shutter-design="beta9-compact-real"] .tapp-shutter.closing i,
    html body #page-tapparelle[data-dm-shutter-design="beta9-compact-real"] .tapp-shutter i{
      animation:none!important;filter:none!important;transform:none!important
    }
    html body #page-tapparelle[data-dm-shutter-design="beta9-compact-real"] .tapp-shutter{
      animation:none!important;filter:none!important;transition:height .55s cubic-bezier(.2,.8,.2,1)!important
    }

    /* Alert motion. The disc holds still; the glyph inside it acts out what the
       alert is reporting.
     *
     * Un indirizzo solo per i due posti in cui un avviso puo' stare: il Quadro
     * storico e la tessera del ponte. Prima ogni regola era scritta tre volte,
     * e due di quelle tre puntavano a dm-tile-ic e dm-tile-ring, che sono
     * nomi che la tessera ha smesso di usare quando il suo simbolo e'
     * diventato la pastiglia. Nessuno se n'e' accorto perche' la terza copia
     * continuava a
     * funzionare sul Quadro: gli avvisi del ponte stavano fermi, e sembrava
     * che le animazioni fossero sparite di nuovo. */
    #page-home .g-icon-wrap[class*="dm-alert-"]{animation:none!important;transform:none!important}
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip) :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){display:inline-block!important;line-height:1!important}
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-static :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){animation:none!important;transform:none!important}
    /* A door swings on its hinge: wide open, a pause, and shut again. */
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-door :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){
      transform-origin:left center!important;animation:dmAlertDoor 3.2s ease-in-out infinite!important}
    /* A window sash swings the other way, and less far. */
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-window :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){
      transform-origin:right center!important;animation:dmAlertWindow 3s ease-in-out infinite!important}
    /* A flat battery empties from the top down, then refills out of sight. */
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-battery :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){
      transform-origin:center bottom!important;animation:dmAlertBattery 3.4s linear infinite!important}
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-leak :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){animation:dmAlertDrip 1.7s ease-in infinite!important}
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-flame :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){animation:dmAlertFlame 1.5s ease-in-out infinite!important}
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-motion :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){animation:dmAlertStep 1.1s ease-in-out infinite!important}
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-temperature :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){animation:dmAlertTemp 2.6s ease-in-out infinite!important}
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-power :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){animation:dmAlertSurge 2.1s ease-in-out infinite!important}
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-light :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){animation:dmAlertLight 2.2s ease-in-out infinite!important}
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-security :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){animation:dmAlertSecurity 1.6s ease-in-out infinite!important}
    /* L'avviso che non si sa leggere: un battito, niente di piu'. */
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-generic :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){animation:dmAlertGeneric 2.4s ease-in-out infinite!important}
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-shutter-moving .dm-alert-glyph{animation:dmAlertShutterMove 1.25s ease-in-out infinite!important}
    /* Il telo si riavvolge verso il cassonetto: scaleY dall'alto, stessa
       regola in due dimensioni di porta e finestra — niente 3D, niente clip. */
    :is(#page-home .g-icon-wrap,#dm-widgets .dm-tile[data-alert="true"] .dm-tile-chip).dm-alert-shutter :is(.dm-alert-glyph,.dm-oggetto,.dm-icon-engine-glyph){
      transform-origin:center top!important;animation:dmAlertShutter 2.8s ease-in-out infinite!important}
    /* The door and the window swing on their hinge with scaleX, not with a
       perspective rotateY. On screen the two are the same movement — the leaf
       narrows towards its hinge and comes back — but rotateY opens a 3D
       rendering context on every alert icon, on the one page that is always on
       screen, and WebKit was killing the page under it. */
    @keyframes dmAlertDoor{
      0%,10%{transform:scaleX(1)}
      42%,58%{transform:scaleX(.44)}
      90%,100%{transform:scaleX(1)}}
    @keyframes dmAlertWindow{
      0%,12%{transform:scaleX(1)}
      46%,60%{transform:scaleX(.74)}
      92%,100%{transform:scaleX(1)}}
    /* Every alert moves on transform and opacity alone.
     *
     * These animations never stop, and the plancia is the page that is on
     * screen almost all the time. A clip-path or a filter in a keyframe makes
     * the engine repaint the glyph on every frame, forever; transform and
     * opacity are the two the compositor can carry on its own. The battery
     * therefore drains by squashing towards its base instead of being clipped,
     * which reads the same and costs nothing per frame. */
    @keyframes dmAlertBattery{
      0%{transform:scaleY(1);opacity:1}
      52%{transform:scaleY(.44);opacity:1}
      68%{transform:scaleY(.44);opacity:.18}
      84%{transform:scaleY(1);opacity:.18}
      100%{transform:scaleY(1);opacity:1}}
    @keyframes dmAlertDrip{
      0%{transform:translateY(-3px) scaleY(.92)}
      55%{transform:translateY(4px) scaleY(1.08)}
      75%{transform:translateY(4px) scaleY(.96)}
      100%{transform:translateY(-3px) scaleY(.92)}}
    @keyframes dmAlertFlame{
      0%,100%{transform:translateY(0) scale(1);opacity:1}
      35%{transform:translateY(-2px) scale(1.07);opacity:.82}
      68%{transform:translateY(-1px) scale(.97);opacity:1}}
    @keyframes dmAlertStep{
      0%,100%{transform:translate(-3px,0)}
      25%{transform:translate(-1px,-2px)}
      50%{transform:translate(3px,0)}
      75%{transform:translate(1px,-2px)}}
    @keyframes dmAlertTemp{0%,100%{transform:translateY(2.5px)}50%{transform:translateY(-2.5px)}}
    @keyframes dmAlertSurge{
      0%,100%{transform:scale(1);opacity:1}
      14%{transform:scale(1.12);opacity:.7}
      26%{transform:scale(1);opacity:1}
      52%{transform:scale(1.06);opacity:.85}
      66%{transform:scale(1);opacity:1}}
    @keyframes dmAlertSecurity{0%,100%{transform:scale(1)}50%{transform:scale(1.075)}}
    @keyframes dmAlertLight{0%,100%{opacity:1}50%{opacity:.62}}
    @keyframes dmAlertGeneric{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.06);opacity:.78}}
    @keyframes dmAlertShutterMove{0%,100%{transform:translateY(-2px)}50%{transform:translateY(2px)}}
    @keyframes dmAlertShutter{
      0%,14%{transform:scaleY(1)}
      44%,56%{transform:scaleY(.55)}
      86%,100%{transform:scaleY(1)}}

    #ed-body .dm-light-add-form[data-dm-light-add-layout="beta9-real"]{
      display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:12px!important;
      width:100%!important;max-width:100%!important;min-width:0!important;overflow:hidden!important
    }
    #ed-body .dm-light-add-form[data-dm-light-add-layout="beta9-real"]>.dm-light-add-entity-row{
      display:grid!important;grid-template-columns:minmax(0,1fr) 58px!important;gap:9px!important;
      width:100%!important;max-width:100%!important;min-width:0!important;align-items:stretch!important
    }
    #ed-body .dm-light-add-form[data-dm-light-add-layout="beta9-real"] #luce-add-ent,
    #ed-body .dm-light-add-form[data-dm-light-add-layout="beta9-real"] #luce-add-name{
      display:block!important;width:100%!important;min-width:0!important;max-width:100%!important;min-height:54px!important;margin:0!important
    }
    #ed-body .dm-light-add-form[data-dm-light-add-layout="beta9-real"] .dm-light-add-entity-row>.dm-entity-picker{
      position:static!important;display:grid!important;place-items:center!important;width:58px!important;height:54px!important;
      min-width:58px!important;max-width:58px!important;margin:0!important;padding:0!important;transform:none!important
    }
    #ed-body .dm-light-add-form[data-dm-light-add-layout="beta9-real"]>.ed-btn-add{
      display:flex!important;width:100%!important;max-width:100%!important;min-height:54px!important;margin:0!important
    }

    @media(max-width:560px){
      html body #page-home #qa-grid .qa-btn .icon{width:54px!important;height:54px!important;min-width:54px!important;min-height:54px!important}
      html body #page-home #qa-grid .qa-btn .icon .dm-v01525-action-glyph{font-size:40px!important}
      #dm-visual-picker[data-kind="car"] .dm-picker-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important}
      #dm-visual-picker[data-kind="car"] .dm-picker-visual{width:82px!important;height:52px!important}
      #dm-visual-picker[data-kind="car"] .dm-picker-visual .dm-car-brand{width:70px!important;height:39px!important}
    }
    /* Gli avvisi animati restano animati anche a movimento ridotto: il
     * movimento e' il segnale — una perdita d'acqua che gocciola, una fiamma
     * che trema — e su molti desktop quell'impostazione di sistema e' attiva
     * senza che nessuno l'abbia scelta per questa plancia. */
  `);
}
function installBeta9RealDevicePolishSection() {
  if (!doc || state6.installed) return;
  state6.installed = true;
  installStyles4();
  installOwners();
  subscribeStore3();
  for (const name of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:states-ready"
  ]) root.addEventListener?.(name, () => {
    installOwners();
    subscribeStore3();
    scheduleAfterLegacyWork();
  });
  root.addEventListener?.("dashboardmodern:state-changed", (event) => {
    const id = clean(event?.detail?.entity_id);
    if (/^(cover|binary_sensor|sensor|light)\./.test(id)) schedule4();
  });
  root.addEventListener?.("dashboardmodern:widgets-painted", () => schedule4());
  doc.addEventListener("click", (event) => {
    if (event.target?.closest?.(
      '.ed-tab[data-tab="sez2"],.ed-tab[data-tab="stanze"],.ed-tab[data-tab="sez7"],.ed-tab[data-tab="luci"],.tab[data-tab="tapparelle"],.dm-beta6-qa-icon-trigger'
    )) scheduleAfterLegacyWork();
  }, true);
  scheduleAfterLegacyWork();
}
senzaCadere(installBeta9RealDevicePolishSection);

// src/sections/beta-entry-section.js
if (typeof document !== "undefined") {
  const marker = "__DASHBOARDMODERN_BETA5_ENTRY_BRIDGE__";
  if (!globalThis[marker]) {
    globalThis[marker] = true;
    const style = document.createElement("style");
    style.id = "dm-beta5-complete-flow-links";
    style.textContent = ["day", "month"].flatMap(
      (period) => ["boiler", "wb", "clima", "lav", "cuc"].map(
        (load) => `#line-home-${load}-${period}`
      )
    ).map((selector) => `${selector}{display:block!important}`).join("");
    document.head?.append(style);
    const evBrandStyle = document.createElement("style");
    evBrandStyle.id = "dm-beta7-ev-brand-layout";
    evBrandStyle.textContent = `
      /* La stessa geometria che beta11 applica dopo la marcatura: la card
       * appena ridisegnata non deve avere un'impaginazione diversa da quella
       * che avra' un attimo dopo. */
      .dm-ev-appearance-grid .dm-brand-preview{
        box-sizing:border-box!important;
        display:grid!important;
        grid-template-columns:112px minmax(0,1fr)!important;
        align-items:center!important;
        gap:12px!important;
        width:100%!important;
        min-height:88px!important;
        padding:12px!important;
        overflow:hidden!important;
        text-align:left!important;
      }
      .dm-ev-appearance-grid .dm-brand-preview .dm-car-brand{
        display:grid!important;
        place-items:center!important;
        width:108px!important;
        max-width:108px!important;
        height:48px!important;
        max-height:48px!important;
        margin:0!important;
        overflow:hidden!important;
      }
      .dm-ev-appearance-grid .dm-brand-preview .dm-car-brand img{
        display:block!important;
        width:100%!important;
        height:100%!important;
        object-fit:contain!important;
        object-position:center!important;
      }
      @media(max-width:560px){
        .dm-ev-appearance-grid .dm-brand-preview{
          grid-template-columns:92px minmax(0,1fr)!important;
          gap:9px!important;
          padding:10px!important;
        }
        .dm-ev-appearance-grid .dm-brand-preview .dm-car-brand{
          width:88px!important;
          max-width:88px!important;
          height:44px!important;
          max-height:44px!important;
        }
      }
      .dm-ev-appearance-grid .dm-brand-preview b{display:block!important;line-height:1.1!important}
      html body #page-tapparelle#page-tapparelle.page{
        animation:none!important;
        transform:none!important;
        opacity:1!important;
      }
      /* Quante colonne e quanto larga una card lo dice il foglio della pagina
       * Finestre, che ne e' il proprietario: la stessa
       * misura scritta in tre fogli e' una misura che, cambiata, resta vecchia
       * in due posti — ed e' quello che teneva le card in colonna sui tablet
       * (#349). Qui resta solo cio' che questo modulo possiede davvero: la card
       * che non si anima e non si sposta. */
      html body #page-tapparelle#page-tapparelle .tapp-card{
        box-sizing:border-box!important;
        width:100%!important;
        min-height:0!important;
        animation:none!important;
        transform:none!important;
      }
      /* La finestra sta ferma: niente animazioni, niente spostamenti. Il colore
       * del cielo pero' cambia piano, ed e' il modulo del cielo a dirlo — qui
       * c'era un "transition:none" che perdeva contro il suo, sempre. */
      html body #page-tapparelle#page-tapparelle .tapp-win{
        box-sizing:border-box!important;
        height:132px!important;
        min-height:132px!important;
        max-height:132px!important;
        margin:0!important;
        animation:none!important;
        transform:none!important;
      }
      html body #page-tapparelle#page-tapparelle .tapp-shutter{
        animation:none!important;
        filter:none!important;
        transition:height .55s cubic-bezier(.2,.8,.2,1)!important;
      }
      html body #page-tapparelle#page-tapparelle .tapp-shutter i{
        animation:none!important;
        filter:none!important;
        transform:none!important;
      }
      @media(hover:none){
        .dm-visual-trigger:hover,.dm-icon-preview-button:hover,.dm-picker-option:hover{transform:none!important}
      }
    `;
    document.head?.append(evBrandStyle);
    const repairTemperatureRoomSelect2 = () => {
      const form = document.querySelector("#editor-modal [data-temperature-form]");
      const select = form?.querySelector("#dm-temperature-room");
      const title = String(form?.querySelector("[data-temperature-form-title]")?.textContent || "").trim();
      if (!select || !/^(modifica|edit)\b/i.test(title)) return;
      select.disabled = false;
      select.removeAttribute("disabled");
      select.removeAttribute("aria-disabled");
      select.tabIndex = 0;
      select.dataset.dmTemperatureRoomEditable = "true";
      select.dataset.dmRealDeviceEditable = "true";
      select.style.setProperty("pointer-events", "auto", "important");
      select.style.setProperty("opacity", "1", "important");
      select.style.setProperty("cursor", "pointer", "important");
    };
    const scheduleTemperatureRoomRepair = () => {
      requestAnimationFrame?.(repairTemperatureRoomSelect2);
      setTimeout(repairTemperatureRoomSelect2, 0);
      setTimeout(repairTemperatureRoomSelect2, 90);
    };
    document.addEventListener("click", (event) => {
      if (event.target?.closest?.("[data-temperature-edit]")) scheduleTemperatureRoomRepair();
    }, true);
    const iconGuardMarker = "__DASHBOARDMODERN_ICON_ENGINE_OWNER_GUARD__";
    if (!globalThis[iconGuardMarker]) {
      const iconGuard = globalThis[iconGuardMarker] = {
        queued: false,
        observed: /* @__PURE__ */ new WeakSet(),
        observers: []
      };
      const configuredRooms2 = () => {
        try {
          const values = globalThis.DashboardModernModules?.store?.getSection?.("rooms");
          if (Array.isArray(values) && values.length) return values;
        } catch (_error) {
        }
        try {
          const values = JSON.parse(localStorage.getItem("cd_stanze") || "[]");
          return Array.isArray(values) ? values : [];
        } catch (_error) {
          return [];
        }
      };
      const syncTemperatureIcons = () => {
        const engine = globalThis.DashboardModernIconEngine;
        if (!engine?.render) return;
        const rooms = configuredRooms2();
        document.querySelectorAll("#temp-grid .dm-temperature-card[data-room-id]").forEach((card) => {
          const target = card.querySelector(".dm-temperature-card-icon,.temp-room-icon,.cp-icon");
          if (!target) return;
          const room = rooms.find((item) => String(item?.id || "").trim() === String(card.dataset.roomId || "").trim());
          const token = String(target.dataset.roomIcon || room?.icon || room?.name || "mdi:home").trim();
          target.dataset.roomIcon = token;
          engine.render(target, "room", token, { size: 31 });
        });
      };
      const syncOwnedIconSurfaces = () => {
        iconGuard.queued = false;
        const engine = globalThis.DashboardModernIconEngine;
        if (!engine) return;
        engine.syncQuickActions?.();
        engine.syncEditor?.();
        syncTemperatureIcons();
      };
      const queueOwnedIconSync = () => {
        if (iconGuard.queued) return;
        iconGuard.queued = true;
        if (typeof queueMicrotask === "function") queueMicrotask(syncOwnedIconSurfaces);
        else Promise.resolve().then(syncOwnedIconSurfaces);
      };
      const observeIconRoot = (node) => {
        if (!node || iconGuard.observed.has(node) || typeof MutationObserver !== "function") return;
        iconGuard.observed.add(node);
        const observer = new MutationObserver(queueOwnedIconSync);
        observer.observe(node, { childList: true, subtree: true });
        iconGuard.observers.push(observer);
      };
      const installScopedIconObservers = () => {
        for (const id of ["ed-body", "qa-grid", "temp-grid"]) observeIconRoot(document.getElementById(id));
      };
      const reconcileOwnedIcons = () => {
        installScopedIconObservers();
        queueOwnedIconSync();
      };
      for (const eventName of [
        "dashboardmodern:legacy-ready",
        "dashboardmodern:runtime-ready",
        "dashboardmodern:states-ready"
      ]) globalThis.addEventListener?.(eventName, reconcileOwnedIcons);
      document.addEventListener("click", (event) => {
        if (event.target?.closest?.("#editor-modal,.ed-tab,[data-dm-edit-kind],[data-temperature-edit]")) {
          reconcileOwnedIcons();
        }
      }, true);
      (() => {
        try {
          reconcileOwnedIcons();
        } catch (errore) {
          (globalThis.__DASHBOARDMODERN_PEZZI_CADUTI__ ||= []).push({ pezzo: "reconcileOwnedIcons", errore: String(errore?.message || errore) });
          globalThis.console?.error?.("[DashboardModern] reconcileOwnedIcons non e' partito", errore);
        }
      })();
    }
  }
}

// src/sections/save-engine-section.js
var KEY7 = "__DASHBOARDMODERN_SAVE_ENGINE__";
var state7 = root[KEY7] ||= {
  installed: false,
  saveOwner: null,
  visibilityRepairing: false
};
var pauseTurn = () => new Promise((resolve) => {
  if (typeof root.setTimeout === "function") root.setTimeout(resolve, 0);
  else queueMicrotask(resolve);
});
function activeEditorTab() {
  return clean(doc?.querySelector?.("#editor-modal .ed-tab.active,.ed-tab.active")?.dataset?.tab);
}
function editorBody() {
  return doc?.getElementById?.("ed-body") || null;
}
function pendingApplianceDraft(body = editorBody()) {
  if (!body) return false;
  const name = clean(body.querySelector("#appl-name")?.value);
  const entityInput = clean(body.querySelector("#appl-ent")?.value);
  const entityChip = [...body.querySelectorAll("span,button,div")].some((node) => {
    if (node.children.length) return false;
    const value = clean(node.textContent);
    return /^(?:sensor|binary_sensor|switch|light|fan|input_boolean)\.[a-z0-9_]+$/i.test(value);
  });
  return Boolean(name || entityInput || entityChip);
}
function applianceCommitButton(body = editorBody()) {
  if (!body) return null;
  return [...body.querySelectorAll("button.ed-btn-add,button")].find((button) => {
    const label = clean(button.textContent).toLowerCase();
    return /(?:aggiungi\s+elettrodomestico|add\s+appliance)/i.test(label) && !/(?:questa\s+entit|this\s+entity|salva\s+sezione|save\s+section)/i.test(label);
  }) || null;
}
async function reconcileLegacyKey(key) {
  const store2 = dashboardStore();
  if (!store2?.reconcileLegacyWrite || !root.localStorage) return false;
  const serialized = root.localStorage.getItem(key);
  if (serialized === null || serialized === void 0) return false;
  await store2.reconcileLegacyWrite(key, serialized);
  return true;
}
async function reconcileAllLegacyConfig() {
  const store2 = dashboardStore();
  if (!store2) return false;
  for (const key of Object.values(SECTION_KEYS)) await reconcileLegacyKey(key);
  await reconcileLegacyKey("cd_sections");
  return true;
}
async function commitPendingAppliance() {
  if (activeEditorTab() !== "appliances") return false;
  const body = editorBody();
  if (!pendingApplianceDraft(body)) return false;
  const button = applianceCommitButton(body);
  if (!button)
    throw new Error(
      t("Pulsante Aggiungi elettrodomestico non trovato", "Add appliance button not found")
    );
  const store2 = dashboardStore();
  const before = JSON.stringify(store2?.getSection?.("appliances") || []);
  button.click();
  await Promise.resolve();
  await pauseTurn();
  await reconcileLegacyKey(SECTION_KEYS.appliances);
  await Promise.resolve();
  const after = JSON.stringify(store2?.getSection?.("appliances") || []);
  if (after === before && pendingApplianceDraft(editorBody())) {
    throw new Error(t("L'elettrodomestico non è entrato nello store", "Appliance did not enter the store"));
  }
  return after !== before;
}
function entityReference(value) {
  return typeof value === "string" && value.trim().includes(".");
}
async function repairConfiguredVisibility() {
  const store2 = dashboardStore();
  if (!store2?.getState || !store2?.getSection || !store2?.transact || state7.visibilityRepairing)
    return false;
  state7.visibilityRepairing = true;
  let changed = false;
  try {
    for (const section2 of Object.keys(SECTION_KEYS)) {
      if (section2 === "entityOverrides") continue;
      const value = store2.getSection(section2);
      const visibilityKey = VISIBILITY_SECTION[section2] || section2;
      if (!hasConfiguredData(section2, value) || store2.getState().visibility?.[visibilityKey] === true)
        continue;
      await store2.transact(section2, "visibility-reconcile", () => null);
      changed = true;
    }
    const overrides = store2.getSection("entityOverrides");
    const visibility = store2.getState().visibility || {};
    const needsOverrideVisibility = Object.entries(overrides || {}).some(([slot, entity]) => {
      if (!entityReference(entity)) return false;
      const mapped = sectionForEditorSlot(slot);
      return mapped && visibility[mapped] !== true;
    });
    if (needsOverrideVisibility) {
      await store2.transact("entityOverrides", "visibility-reconcile", () => null);
      changed = true;
    }
  } finally {
    state7.visibilityRepairing = false;
  }
  return changed;
}
async function saveCurrentSection() {
  const tab = activeEditorTab();
  const applianceDraft = tab === "appliances" && pendingApplianceDraft();
  let applianceCommitted = false;
  if (applianceDraft) applianceCommitted = await commitPendingAppliance();
  await reconcileAllLegacyConfig();
  await repairConfiguredVisibility();
  const store2 = dashboardStore();
  root.cdMarkDirty?.();
  if (store2?.sync) await store2.sync();
  else await root.cdSyncPush?.();
  if (applianceDraft && !applianceCommitted) {
    throw new Error(t("Salvataggio elettrodomestico non riuscito", "Appliance save failed"));
  }
  root.edToast?.(t("Sezione salvata", "Section saved"));
  return true;
}
function installSectionSaveOwner() {
  const current = root.edSecSave;
  if (typeof current !== "function") return false;
  if (current.__dmCanonicalSaveEngine) return true;
  state7.saveOwner ||= current;
  async function canonicalSaveSection() {
    try {
      return await saveCurrentSection();
    } catch (error) {
      root.console?.error?.("[DashboardModern] section save failed", error);
      root.edToast?.(
        `${t("Salvataggio fallito", "Save failed")}: ${clean(error?.message || error)}`
      );
      return false;
    }
  }
  canonicalSaveSection.__dmCanonicalSaveEngine = true;
  canonicalSaveSection.__dmPrevious = current;
  root.edSecSave = canonicalSaveSection;
  return true;
}
function markEnergyDirty(target) {
  const editor = target?.closest?.('[data-editor="energy"]');
  if (!editor) return;
  const actions = editor.querySelector("[data-energy-actions]");
  const save = actions?.querySelector("[data-energy-save]");
  const status = actions?.querySelector("[data-energy-status]");
  if (actions) actions.dataset.state = "dirty";
  if (save) save.disabled = false;
  if (status) status.textContent = t("Modifiche non salvate", "Unsaved changes");
}
function synchronizeEnergyDraftBeforeSave(save) {
  const editor = save?.closest?.('[data-editor="energy"]');
  if (!editor) return;
  editor.querySelectorAll('[data-energy-panel="flows"] input[name]').forEach((input) => input.dispatchEvent(new Event("change", { bubbles: true })));
}
function installDomContracts() {
  if (!doc || state7.installed) return;
  state7.installed = true;
  doc.addEventListener(
    "input",
    (event) => {
      if (event.target?.matches?.('[data-editor="energy"] input[name]')) markEnergyDirty(event.target);
    },
    true
  );
  doc.addEventListener(
    "change",
    (event) => {
      if (event.target?.matches?.('[data-editor="energy"] input[name]')) markEnergyDirty(event.target);
    },
    true
  );
  doc.addEventListener(
    "click",
    (event) => {
      const save = event.target?.closest?.("[data-energy-save]");
      if (save) synchronizeEnergyDraftBeforeSave(save);
    },
    true
  );
}
function installOwners2() {
  installSectionSaveOwner();
  installDomContracts();
}
async function reconcileSaveEngine() {
  installOwners2();
  return false;
}
function installSaveEngineSection() {
  installOwners2();
  for (const event of ["dashboardmodern:legacy-ready", "dashboardmodern:runtime-ready", "pageshow"])
    root.addEventListener?.(event, () => {
      installOwners2();
      root.queueMicrotask?.(
        () => reconcileSaveEngine().catch(
          (error) => root.console?.warn?.("[DashboardModern] save engine reconcile", error)
        )
      );
    });
}
senzaCadere(installSaveEngineSection);

// src/sections/beta11-real-device-polish-section.js
globalThis.__DM_20260815C__ = true;
var KEY8 = "__DASHBOARDMODERN_BETA11_REAL_DEVICE_POLISH__";
var state8 = root[KEY8] ||= {
  installed: false,
  frame: 0,
  listeners: false,
  storeUnsubscribe: null
};
var ALERT_ICON_CATALOG = Object.freeze([
  ["🔔", "Avviso", "Alert", "avviso alert notifica notification campana bell"],
  ["⚠️", "Attenzione", "Warning", "attenzione warning pericolo caution"],
  ["🚨", "Allarme", "Alarm", "allarme alarm sirena emergency emergenza"],
  ["ℹ️", "Informazione", "Information", "informazione info information"],
  ["✅", "OK / Risolto", "OK / Resolved", "ok risolto resolved success"],
  ["❌", "Errore", "Error", "errore error guasto fault"],
  ["🛡️", "Sicurezza", "Security", "sicurezza security antifurto alarm shield"],
  ["🔒", "Bloccato", "Locked", "bloccato locked lock serratura"],
  ["🔓", "Sbloccato", "Unlocked", "sbloccato unlocked unlock"],
  ["🚪", "Porta / Apertura", "Door / Opening", "porta door apertura ingresso entrance"],
  ["🪟", "Finestra / Tapparella", "Window / Shutter", "finestra window tapparella shutter"],
  ["👣", "Movimento", "Motion", "movimento motion presenza presence passi"],
  ["📷", "Telecamera", "Camera", "telecamera camera cctv video"],
  ["🔥", "Incendio / Calore", "Fire / Heat", "incendio fire calore heat fiamma"],
  ["💨", "Fumo / Aria", "Smoke / Air", "fumo smoke aria air vento"],
  ["💧", "Perdita acqua", "Water leak", "perdita acqua water leak goccia"],
  ["🌊", "Allagamento", "Flood", "allagamento flood acqua water"],
  ["🌡️", "Temperatura", "Temperature", "temperatura temperature termometro"],
  ["☀️", "Caldo", "Hot", "caldo hot sole sun"],
  ["❄️", "Freddo / Clima", "Cold / Climate", "freddo cold clima climate neve"],
  ["🔋", "Batteria", "Battery", "batteria battery scarica low"],
  ["⚡", "Energia", "Energy", "energia energy corrente power"],
  ["🔌", "Alimentazione", "Power supply", "alimentazione power presa plug"],
  ["💡", "Luce", "Light", "luce light lampadina"],
  ["🧺", "Elettrodomestico", "Appliance", "elettrodomestico appliance lavatrice laundry"],
  ["🚗", "Auto", "Vehicle", "auto car vehicle ev macchina"],
  ["⛩️", "Cancello / Accesso", "Gate / Access", "cancello gate accesso access"],
  ["🏠", "Casa", "Home", "casa home abitazione"],
  ["👤", "Persona", "Person", "persona person utente user presenza"],
  ["🐾", "Animale", "Pet", "animale pet cane gatto dog cat"],
  ["📦", "Pacco", "Package", "pacco package consegna delivery"],
  ["✉️", "Posta", "Mail", "posta mail lettera mailbox"],
  ["📱", "Telefono", "Phone", "telefono phone smartphone mobile"],
  ["📶", "Rete / Wi-Fi", "Network / Wi-Fi", "rete network wifi internet connessione"],
  ["🖥️", "Server", "Server", "server pc minipc computer sistema"],
  ["⏰", "Timer", "Timer", "timer ora clock sveglia"],
  ["📅", "Scadenza", "Schedule", "scadenza schedule calendario calendar"],
  ["⭐", "Preferito", "Favorite", "preferito favorite star stella"]
]);
function activeTab3() {
  return clean(doc?.querySelector(".ed-tab.active")?.dataset?.tab);
}
function mergedRooms() {
  let canonical = [];
  try {
    const values = dashboardStore()?.getSection?.("rooms");
    if (Array.isArray(values)) canonical = values;
  } catch (_error) {
  }
  const legacy = readJson("cd_stanze", []);
  if (!Array.isArray(legacy) || !legacy.length) return canonical;
  return legacy.map((room, index) => {
    const id = clean(room?.id);
    const name = clean(room?.name).toLowerCase();
    const fallback = canonical.find((candidate) => id && clean(candidate?.id) === id) || canonical.find((candidate) => name && clean(candidate?.name).toLowerCase() === name) || canonical[index] || {};
    return { ...fallback, ...room };
  });
}
function decorateRoomRows() {
  if (activeTab3() !== "stanze") return false;
  const rooms = mergedRooms();
  const rows = [
    ...doc?.querySelectorAll?.(
      '#ed-body .ed-row:has([data-dm-edit-kind="room"][data-dm-edit-index])'
    ) || []
  ];
  rows.forEach((row) => {
    const edit = row.querySelector('[data-dm-edit-kind="room"][data-dm-edit-index]');
    const index = Number.parseInt(edit?.dataset?.dmEditIndex || "-1", 10);
    const room = index >= 0 ? rooms[index] : null;
    if (!room) return;
    const name = clean(room.name || room.id || `Stanza ${index + 1}`);
    row.classList.add("dm-room-config-row", "dm-beta11-room-row");
    row.dataset.dmRoomId = clean(room.id);
    const icon = row.querySelector(":scope > .dm-room-list-icon");
    if (icon) {
      icon.dataset.roomIcon = clean(room.icon || icon.dataset.roomIcon || "mdi:home");
      icon.setAttribute("aria-label", name);
      icon.setAttribute("title", name);
    }
    const label = row.querySelector(".ed-row-new");
    if (label) {
      const main = label.closest(".ed-row-main");
      if (main) {
        main.hidden = false;
        main.removeAttribute("hidden");
        main.removeAttribute("aria-hidden");
      }
      label.hidden = false;
      label.removeAttribute("hidden");
      label.removeAttribute("aria-hidden");
      label.textContent = name;
      label.dataset.dmRoomName = "true";
      label.setAttribute("title", name);
    }
  });
  root.DashboardModernIconEngine?.syncEditor?.();
  return rows.length > 0;
}
function closeAlertPicker() {
  doc?.getElementById("dm-beta11-alert-picker")?.remove();
}
function openAlertPicker(input, titolo) {
  if (!input || !doc) return false;
  const motore = root.dmIconPicker;
  if (typeof motore === "function" && motore.__dmIconEngineBridge) return motore(input, "action");
  closeAlertPicker();
  const intestazione = titolo || `🔔 ${t("Scegli icona avviso", "Choose alert icon")}`;
  const modal = doc.createElement("div");
  modal.id = "dm-beta11-alert-picker";
  modal.className = "dm-section-modal dm-beta11-alert-picker";
  modal.innerHTML = `<section class="dm-section-dialog dm-beta11-alert-dialog" role="dialog" aria-modal="true"><header><strong>${intestazione}</strong><button type="button" data-close aria-label="${t("Chiudi", "Close")}">✕</button></header><div class="dm-beta11-alert-search"><input class="ed-input" type="search" data-search placeholder="🔎 ${t("Cerca icona…", "Search icons…")}"></div><div class="dm-beta11-alert-grid">${ALERT_ICON_CATALOG.map(([glyph, it, en, keywords]) => `<button type="button" class="dm-beta11-alert-option" data-alert-icon="${glyph}" data-search-text="${`${it} ${en} ${keywords}`.toLowerCase()}"><span class="dm-beta11-alert-glyph" aria-hidden="true">${glyph}</span><b>${t(it, en)}</b></button>`).join("")}</div></section>`;
  doc.body.append(modal);
  const close = () => modal.remove();
  modal.querySelector("[data-close]")?.addEventListener("click", close);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  modal.querySelector("[data-search]")?.addEventListener("input", (event) => {
    const query = clean(event.target.value).toLowerCase();
    modal.querySelectorAll(".dm-beta11-alert-option").forEach((button) => {
      button.hidden = Boolean(query) && !clean(button.dataset.searchText).includes(query);
    });
  });
  modal.querySelectorAll(".dm-beta11-alert-option").forEach(
    (button) => button.addEventListener("click", () => {
      input.value = button.dataset.alertIcon || "🔔";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      close();
    })
  );
  return true;
}
function vestiIlCampoAvviso(input) {
  const row = input?.parentElement;
  if (!input || !row) return false;
  row.classList.add("dm-beta11-alert-icon-row");
  let preview = row.querySelector(".dm-beta11-alert-preview");
  if (!preview) {
    preview = doc.createElement("button");
    preview.type = "button";
    preview.className = "dm-beta11-alert-preview";
    preview.setAttribute("aria-label", t("Scegli icona avviso", "Choose alert icon"));
    row.prepend(preview);
    preview.addEventListener("click", () => openAlertPicker(input));
  }
  const valore = clean(input.value) || "🔔";
  if (preview.dataset.alertIcon !== valore) {
    const disegnata = /^mdi:/i.test(valore) ? root.DashboardModernIconEngine?.markup?.("action", valore, { size: 34 }) || "" : "";
    if (disegnata) preview.innerHTML = disegnata;
    else preview.textContent = valore;
    preview.dataset.alertIcon = valore;
  }
  if (input.dataset.dmBeta11Bound !== "true") {
    input.dataset.dmBeta11Bound = "true";
    input.addEventListener("input", decorateAlertIconField);
    input.addEventListener("change", decorateAlertIconField);
  }
  ritiraLeLenti(row, preview);
  return true;
}
function ritiraLeLenti(row, preview) {
  for (const button of row.querySelectorAll(":scope > button")) {
    if (button === preview) continue;
    if (button.dataset.dmBeta11AlertPicker !== "true") button.dataset.dmBeta11AlertPicker = "true";
    if (!button.hidden) button.hidden = true;
  }
}
function decorateAlertIconField() {
  const caselle = doc?.querySelectorAll?.("#ed-avv-icon");
  if (!caselle?.length) return false;
  let vestita = false;
  for (const casella of caselle) if (vestiIlCampoAvviso(casella)) vestita = true;
  return vestita;
}
function run3() {
  state8.frame = 0;
  ensureOwners();
  decorateRoomRows();
  decorateAlertIconField();
}
function schedule5() {
  if (state8.frame) return;
  state8.frame = root.requestAnimationFrame?.(run3) || root.setTimeout?.(run3, 0) || 0;
}
function ensureOwners() {
  for (const name of ["editorSwitch", "cdEvApplyCar", "cdEvCarsRefresh"])
    wrapFunction(name, "__dmBeta11Compatibility", schedule5);
}
function subscribeStore4() {
  if (state8.storeUnsubscribe) return;
  const store2 = dashboardStore();
  if (typeof store2?.subscribe !== "function") return;
  state8.storeUnsubscribe = store2.subscribe((change) => {
    if (["rooms", "ev", "snapshot"].includes(change?.section)) schedule5();
  });
}
function installStyles5() {
  installStyle(
    "dm-beta11-real-device-polish-style",
    `
    html body #editor-modal #ed-body [data-ev-appearance] .dm-brand-preview[data-dm-beta11-ev-preview="true"]{box-sizing:border-box!important;display:grid!important;grid-template-columns:112px minmax(0,1fr)!important;align-items:center!important;gap:12px!important;width:100%!important;min-height:88px!important;padding:12px!important;overflow:hidden!important;text-align:left!important}
    html body #editor-modal #ed-body [data-ev-appearance] .dm-brand-preview .dm-car-brand,html body #editor-modal #ed-body [data-ev-appearance] .dm-brand-preview .dm-leapmotor-mark{display:grid!important;place-items:center!important;box-sizing:border-box!important;width:108px!important;max-width:108px!important;height:48px!important;max-height:48px!important;overflow:hidden!important;transform:none!important}
    html body #editor-modal #ed-body [data-ev-appearance] .dm-brand-preview .dm-car-brand img,html body #editor-modal #ed-body [data-ev-appearance] .dm-brand-preview .dm-car-brand svg,html body #editor-modal #ed-body [data-ev-appearance] .dm-brand-preview .dm-leapmotor-mark svg{display:block!important;width:100%!important;max-width:100%!important;height:100%!important;max-height:100%!important;object-fit:contain!important;object-position:center!important;transform:none!important}
    #ed-body .ed-row.dm-room-config-row.dm-beta11-room-row{box-sizing:border-box!important;display:grid!important;grid-template-columns:58px minmax(0,1fr) 48px 48px!important;gap:10px!important;align-items:center!important;width:100%!important;min-height:88px!important;padding:12px 14px!important;overflow:visible!important}
    #ed-body .dm-beta11-room-row>.dm-room-list-icon{grid-column:1!important;grid-row:1!important;display:grid!important;place-items:center!important;width:56px!important;height:56px!important;min-width:56px!important;min-height:56px!important;visibility:visible!important;opacity:1!important;border-radius:16px!important;background:color-mix(in srgb,var(--primary-color,#0ea5e9) 11%,transparent)!important;overflow:hidden!important}
    #ed-body .dm-beta11-room-row>.ed-row-main{grid-column:2!important;grid-row:1!important;display:grid!important;position:static!important;align-content:center!important;gap:4px!important;min-width:0!important;width:100%!important;height:auto!important;max-height:none!important;visibility:visible!important;opacity:1!important;overflow:visible!important}
    #ed-body .dm-beta11-room-row .ed-row-new{display:block!important;position:static!important;min-width:0!important;width:auto!important;max-width:100%!important;height:auto!important;min-height:1em!important;visibility:visible!important;opacity:1!important;color:var(--text,#0f172a)!important;font-size:16px!important;font-weight:850!important;line-height:1.25!important;text-align:left!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;clip:auto!important;clip-path:none!important;transform:none!important}
    #ed-body .dm-beta11-room-row>[data-dm-edit-kind="room"]{grid-column:3!important;grid-row:1!important}
    #ed-body .dm-beta11-room-row>.ed-del:last-child{grid-column:4!important;grid-row:1!important}
    #ed-body .dm-beta11-alert-icon-row{display:grid!important;grid-template-columns:64px minmax(0,1fr)!important;gap:10px!important;align-items:center!important;min-width:0!important;width:100%!important}
    #ed-body .dm-beta11-alert-preview{display:grid!important;place-items:center!important;width:64px!important;height:64px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:18px!important;background:var(--card-background-color,#fff)!important;font-size:32px!important;cursor:pointer!important}
    #ed-body .dm-beta11-alert-icon-row>#ed-avv-icon{min-width:0!important;width:100%!important;grid-column:2!important}
    #ed-body .dm-beta11-alert-preview{overflow:hidden!important;word-break:break-all!important}
    #ed-body .dm-beta11-alert-preview svg{width:34px!important;height:34px!important;display:block!important}
    #ed-body .dm-beta11-alert-icon-row>.dm-beta5-alert-icon-trigger,
    #ed-body .dm-beta11-alert-icon-row>[data-dm-beta11-alert-picker="true"]{display:none!important}
    .dm-beta11-alert-dialog{width:min(720px,calc(100vw - 24px))!important;max-height:min(82vh,760px)!important;overflow:hidden!important}.dm-beta11-alert-search{padding:14px 16px 8px!important}.dm-beta11-alert-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:10px!important;padding:8px 16px 18px!important;max-height:60vh!important;overflow:auto!important}.dm-beta11-alert-option{display:grid!important;grid-template-rows:48px auto!important;place-items:center!important;gap:7px!important;min-height:94px!important;padding:10px 7px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:16px!important;background:var(--card-background-color,#fff)!important;cursor:pointer!important}.dm-beta11-alert-option[hidden]{display:none!important}.dm-beta11-alert-glyph{font-size:31px!important}.dm-beta11-alert-option b{font-size:11px!important;text-align:center!important}
    @media(max-width:560px){html body #editor-modal #ed-body [data-ev-appearance] .dm-brand-preview[data-dm-beta11-ev-preview="true"]{grid-template-columns:92px minmax(0,1fr)!important;gap:9px!important;padding:10px!important}html body #editor-modal #ed-body [data-ev-appearance] .dm-brand-preview .dm-car-brand,html body #editor-modal #ed-body [data-ev-appearance] .dm-brand-preview .dm-leapmotor-mark{width:88px!important;max-width:88px!important;height:44px!important;max-height:44px!important}#ed-body .ed-row.dm-room-config-row.dm-beta11-room-row{grid-template-columns:56px minmax(0,1fr) 46px 46px!important;gap:8px!important;padding:11px 10px!important}.dm-beta11-alert-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important}}
  `
  );
}
function install3() {
  if (!doc || state8.installed) return;
  state8.installed = true;
  installStyles5();
  ensureOwners();
  subscribeStore4();
  if (!state8.listeners) {
    state8.listeners = true;
    doc.addEventListener(
      "click",
      (event) => {
        const trigger = event.target?.closest?.(
          '.dm-beta5-alert-icon-trigger,[data-dm-beta11-alert-picker="true"]'
        );
        if (trigger) {
          const input = trigger.closest(".dm-beta11-alert-icon-row")?.querySelector("#ed-avv-icon");
          if (input) {
            event.preventDefault();
            event.stopImmediatePropagation();
            openAlertPicker(input);
            return;
          }
        }
        if (event.target?.closest?.(".dm-vehicle-profile-card")) {
          const panel = doc.querySelector("#ed-body [data-ev-appearance]");
          if (panel) delete panel.dataset.dmBeta11ManualEdit;
        }
        if (event.target?.closest?.(".ed-tab,.dm-vehicle-profile-card")) schedule5();
      },
      true
    );
    doc.addEventListener(
      "change",
      (event) => {
        if (event.target?.closest?.("#editor-modal,#ed-body")) schedule5();
      },
      true
    );
    root.addEventListener?.("dashboardmodern:legacy-ready", schedule5);
  }
  schedule5();
}
if (doc?.readyState === "loading") {
  doc.addEventListener("DOMContentLoaded", install3, { once: true });
} else {
  senzaCadere(install3);
}

// src/sections/beta14-real-device-hotfix-section.js
var capturedRooms = readJson("cd_stanze", []);
var state9 = root.__DASHBOARDMODERN_BETA14_HOTFIX__ ||= { installed: false, queued: false, bootRecovered: false, reconcileWrites: 0 };
var same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
function matchingRoom(room, candidates) {
  const id = clean(room?.id);
  const name = clean(room?.name).toLowerCase();
  return candidates.find((candidate) => id && clean(candidate?.id) === id) || candidates.find(
    (candidate) => name && clean(candidate?.name).toLowerCase() === name
  );
}
function recoverRoomSnapshot(base, fallback, { appendMissing = false } = {}) {
  const source = Array.isArray(fallback) ? fallback : [];
  const result = (Array.isArray(base) ? base : []).map((room) => {
    const saved = matchingRoom(room, source);
    if (!saved) return { ...room };
    const next = { ...room };
    for (const field of ["icon", "temp", "hum", "temperature", "humidity"])
      if (!clean(next[field]) && clean(saved[field])) next[field] = saved[field];
    return next;
  });
  if (appendMissing) {
    for (const room of source) {
      if (!matchingRoom(room, result)) result.push({ ...room });
    }
  }
  return result;
}
function resolvedRooms(canonical, current, captured = capturedRooms) {
  if (!state9.bootRecovered) {
    state9.bootRecovered = true;
    return recoverRoomSnapshot(canonical, captured, { appendMissing: !Array.isArray(canonical) || canonical.length === 0 });
  }
  if (!Array.isArray(current) || current.length === 0) return canonical;
  return recoverRoomSnapshot(current, canonical, { appendMissing: false });
}
function reconcileRooms() {
  const store2 = dashboardStore();
  if (!store2?.getSection) return [];
  const canonical = store2.getSection("rooms") || [];
  const next = resolvedRooms(canonical, readJson("cd_stanze", []));
  if (same(next, canonical)) {
    state9.reconcileWrites = 0;
    return next;
  }
  if (state9.reconcileWrites >= 3) {
    console.warn("[DashboardModern beta14] room reconciliation circuit breaker open");
    return next;
  }
  state9.reconcileWrites += 1;
  store2.replaceSection?.("rooms", next);
  return next;
}
function repairClimateLabels() {
  let repaired = false;
  for (const id of ["ed-cl-type", "wz-cl-type"]) {
    const select = doc?.getElementById?.(id);
    if (!select) continue;
    const cool = select.querySelector?.('option[value="clima"]');
    const heat = select.querySelector?.('option[value="termo"],option[value="termostato"]');
    if (cool) cool.textContent = t("❄️ Freddo", "❄️ Cool");
    if (heat) heat.textContent = t("🔥 Caldo", "🔥 Heat");
    let pump = select.querySelector?.('option[value="pompa"]');
    if (!pump && doc?.createElement) {
      pump = doc.createElement("option");
      pump.value = "pompa";
      select.append?.(pump);
    }
    if (pump) pump.textContent = t("♨️ Pompa di calore", "♨️ Heat pump");
    repaired = true;
  }
  return repaired;
}
function installTemperatureCompatibleIconEngine() {
  const engine = root.DashboardModernIconEngine;
  if (!engine?.render || engine.render.__dmTemperatureFallbackCompatible) return;
  const render = function(target, kind, value, options = {}) {
    const canonicalTemperature = clean(kind).toLowerCase() === "room" && target?.closest?.('.dm-temperature-card[data-dm-temperature-canonical="true"]');
    if (!canonicalTemperature) return engine.render(target, kind, value, options);
    const token = clean(value || target?.dataset?.roomIcon || "mdi:home");
    const glyph = engine.glyph?.("room", token) || directEmoji(token) || roomGlyph(token);
    target.dataset.roomIcon = token;
    let fallback = target.querySelector(":scope > .dm-temperature-icon-fallback");
    if (!fallback) {
      fallback = doc.createElement("span");
      fallback.className = "dm-temperature-icon-fallback";
    }
    if (clean(fallback.textContent) !== glyph) fallback.textContent = glyph;
    if (target.children.length !== 1 || target.firstElementChild !== fallback) {
      target.replaceChildren(fallback);
    }
    return true;
  };
  render.__dmTemperatureFallbackCompatible = true;
  root.DashboardModernIconEngine = Object.freeze({ ...engine, render });
}
function setRoomGlyph(target, room) {
  const token = clean(room?.icon || "mdi:home");
  target.dataset.roomIcon = token;
  target.setAttribute("title", clean(room?.name));
  const engine = root.DashboardModernIconEngine;
  if (engine?.render) {
    engine.render(target, "room", token, { size: 31 });
    return;
  }
  const glyph = directEmoji(token) || roomGlyph(token);
  let visual = target.querySelector(".dm-beta14-room-glyph");
  if (!visual) {
    visual = doc.createElement("span");
    visual.className = "dm-beta14-room-glyph";
    target.replaceChildren(visual);
  }
  if (clean(visual.textContent) !== glyph) visual.textContent = glyph;
}
function repairRoomRows() {
  const body = doc?.getElementById?.("ed-body");
  const activeTab4 = clean(doc?.querySelector?.(".ed-tab.active")?.dataset?.tab);
  if (!body || activeTab4 && activeTab4 !== "stanze") return false;
  const rooms = readJson("cd_stanze", []);
  const rows = [...body.querySelectorAll(".ed-row")];
  let repaired = false;
  rows.forEach((row, rowIndex) => {
    const edit = row.querySelector(
      '[data-dm-edit-kind="room"][data-dm-edit-index]'
    );
    const index = Number.parseInt(edit?.dataset?.dmEditIndex ?? rowIndex, 10);
    const label = clean(row.querySelector(".ed-row-new")?.textContent).toLowerCase();
    const room = rooms[index] || rooms.find(
      (item) => label.includes(clean(item?.name).toLowerCase())
    );
    if (!room) return;
    row.classList.add("dm-room-config-row");
    let target = row.querySelector(".dm-room-list-icon");
    if (!target) {
      target = doc.createElement("span");
      target.className = "dm-room-list-icon";
      row.prepend(target);
    }
    setRoomGlyph(target, room);
    repaired = true;
  });
  return repaired;
}
function repairTemperatureRoomIcons() {
  const rooms = readJson("cd_stanze", []);
  doc?.querySelectorAll?.("#temp-grid [data-room-id],#temp-grid .temp-card")?.forEach((card) => {
    if (card.dataset?.dmTemperatureCanonical === "true") return;
    const id = clean(card.dataset?.roomId);
    const name = clean(card.dataset?.roomName || card.querySelector?.("[data-room-name],.name")?.textContent);
    const room = rooms.find((item) => id && clean(item.id) === id) || rooms.find((item) => name && clean(item.name).toLowerCase() === name.toLowerCase());
    if (!room) return;
    const target = card.querySelector?.(".room-icon,.temp-icon,[data-room-icon]");
    if (target) target.textContent = directEmoji(room.icon) || roomGlyph(room.icon);
  });
}
function runUiRepairs() {
  installTemperatureCompatibleIconEngine();
  reconcileRooms();
  repairClimateLabels();
  repairRoomRows();
  repairTemperatureRoomIcons();
}
function installStyles6() {
  installStyle("dm-beta14-real-device-hotfix-style", `
    #page-home #qa-grid .qa-btn .icon[data-dm-beta12-display-glyph]{
      width:56px!important;height:56px!important;min-width:56px!important;min-height:56px!important
    }
    #page-home #qa-grid .qa-btn .icon[data-dm-beta12-display-glyph]>.dm-beta12-action-glyph{
      font-size:30px!important
    }
    #editor-modal #ed-body .dm-room-list-icon[data-room-icon]>.dm-beta12-room-glyph,
    #editor-modal #ed-body .dm-room-list-icon[data-room-icon]>.dm-beta14-room-glyph{
      display:grid!important;place-items:center!important;font-family:Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif!important;font-size:31px!important;line-height:1!important
    }
    #temp-grid .room-icon,#temp-grid .temp-icon,#temp-grid [data-room-icon]{
      display:grid!important;place-items:center!important;font-family:Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif!important;font-size:23px!important;line-height:1!important
    }
    @media(max-width:760px){
      #page-home #qa-grid .qa-btn .icon[data-dm-beta12-display-glyph]>.dm-beta12-action-glyph{font-size:28px!important}
    }
  `);
}
function schedule6() {
  if (state9.queued) return;
  state9.queued = true;
  const run5 = () => {
    state9.queued = false;
    runUiRepairs();
  };
  if (typeof root.requestAnimationFrame === "function") root.requestAnimationFrame(run5);
  else root.setTimeout?.(run5, 0);
}
function wrapOwner(name) {
  const current = root[name];
  if (typeof current !== "function" || current.__dmBeta14Owner) return;
  function wrapped(...args) {
    const result = current.apply(this, args);
    const repair = () => name === "editorSwitch" ? runUiRepairs() : schedule6();
    if (result?.finally) result.finally(repair);
    else repair();
    return result;
  }
  Object.assign(wrapped, current);
  wrapped.__dmBeta14Owner = true;
  wrapped.__dmPrevious = current;
  root[name] = wrapped;
}
function installOwners3() {
  ["editorSwitch", "buildQuickActions", "buildTempCards", "apriSetupWizard", "wzRender"].forEach(
    wrapOwner
  );
}
function installBeta14RealDeviceHotfix() {
  installTemperatureCompatibleIconEngine();
  installOwners3();
  if (state9.installed || !doc) return;
  state9.installed = true;
  installStyles6();
  doc.addEventListener("click", (event) => {
    if (event.target?.closest?.("[data-dm-edit-kind]")) schedule6();
  });
  schedule6();
}
if (doc?.readyState === "loading") doc.addEventListener("DOMContentLoaded", installBeta14RealDeviceHotfix, { once: true });
else senzaCadere(installBeta14RealDeviceHotfix);

// src/sections/beta16-real-device-layout-section.js
globalThis.__DM_20260815C__ = true;
var KEY9 = "__DASHBOARDMODERN_BETA16_REAL_DEVICE_LAYOUT__";
var state10 = root[KEY9] ||= {
  installed: false,
  frame: 0,
  listeners: false,
  storeUnsubscribe: null,
  climateMigration: ""
};
function matchCanonicalRoom(rooms, reference, fallbackName = "") {
  const values = Array.isArray(rooms) ? rooms : [];
  const ref = clean(reference);
  const name = clean(fallbackName).toLowerCase();
  return values.find((room) => ref && clean(room?.id) === ref) || values.find((room) => ref && clean(room?.name).toLowerCase() === ref.toLowerCase()) || values.find((room) => name && clean(room?.name).toLowerCase() === name) || null;
}
function canonicalRooms() {
  try {
    const values = dashboardStore()?.getSection?.("rooms");
    if (Array.isArray(values) && values.length) return values;
  } catch (_error) {
  }
  const legacy = readJson("cd_stanze", []);
  return Array.isArray(legacy) ? legacy : [];
}
function configuredActions() {
  const persisted = readJson("cd_quick_actions", []);
  if (Array.isArray(persisted) && persisted.length) return persisted;
  try {
    const values = root.getQuickActions?.();
    return Array.isArray(values) ? values : [];
  } catch (_error) {
    return [];
  }
}
function roomLabel(reference, fallbackName = "") {
  const room = matchCanonicalRoom(canonicalRooms(), reference, fallbackName);
  return clean(room?.name || fallbackName || reference);
}
function climateRoomMigration() {
  const rooms = canonicalRooms();
  const units = readClimateUnits();
  if (!rooms.length || !units.length) return false;
  let changed = false;
  const next = units.map((unit) => {
    const room = matchCanonicalRoom(rooms, unit?.room || unit?.room_id, unit?.name);
    if (!room) return unit;
    const id = clean(room.id || room.name);
    if (!id || clean(unit?.room) === id) return unit;
    changed = true;
    return { ...unit, room: id };
  });
  if (!changed) return false;
  const signature = JSON.stringify(next.map((item) => [item.entity, item.room]));
  if (signature === state10.climateMigration) return false;
  state10.climateMigration = signature;
  writeJsonIfChanged("cd_clima_units", next, { sync: false });
  root.cdMarkDirty?.();
  root.cdSyncPush?.();
  root.queueMicrotask?.(() => root.buildClimaCards?.());
  return true;
}
function ensureRowMain(row, anchor = null) {
  if (!row) return null;
  let main = row.querySelector(":scope > .ed-row-main");
  if (!main) {
    main = doc.createElement("div");
    main.className = "ed-row-main";
    if (anchor?.parentElement === row) anchor.after(main);
    else row.prepend(main);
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
  main.dataset.dmBeta16Readable = "true";
  return { main, primary, secondary };
}
function repairQuickActionRows() {
  const actions = configuredActions();
  const edits = [...doc?.querySelectorAll?.('#editor-modal #ed-body [data-dm-edit-kind="action"][data-dm-edit-index]') || []];
  edits.forEach((edit) => {
    const index = Number.parseInt(edit.dataset.dmEditIndex || "-1", 10);
    const action = index >= 0 ? actions[index] : null;
    const row = edit.closest(".ed-row");
    if (!action || !row) return;
    const anchor = row.querySelector(":scope > .dm-beta7-existing-action-icon,:scope > .dm-room-list-icon");
    const nodes = ensureRowMain(row, anchor);
    if (!nodes) return;
    const type = clean(action.builtin || action.type).replace(/^builtin_/, "");
    const titoli = {
      luci: t("Luci", "Lights"),
      clima: t("Clima", "Climate"),
      antifurto: t("Antifurto", "Alarm"),
      lavatrice: t("Lavatrice", "Washing machine")
    };
    const name = clean(action.name) || titoli[type] || t("Azione rapida", "Quick action");
    nodes.primary.textContent = name;
    nodes.primary.title = name;
    nodes.secondary.textContent = clean(action.entity) || type;
    row.dataset.dmBeta16ActionName = "true";
  });
  return edits.length > 0;
}
function repairClimateEditorRows() {
  const units = readClimateUnits();
  const edits = [...doc?.querySelectorAll?.('#editor-modal #ed-body [data-dm-edit-kind="climate"][data-dm-edit-index]') || []];
  edits.forEach((edit) => {
    const index = Number.parseInt(edit.dataset.dmEditIndex || "-1", 10);
    const unit = index >= 0 ? units[index] : null;
    const row = edit.closest(".ed-row");
    if (!unit || !row) return;
    const anchor = row.querySelector(":scope > .dm-room-list-icon,:scope > .dm-beta7-existing-action-icon");
    const nodes = ensureRowMain(row, anchor);
    if (!nodes) return;
    const name = clean(unit.name) || clean(unit.entity) || t("Clima", "Climate");
    const room = roomLabel(unit.room || unit.room_id, unit.name);
    nodes.primary.textContent = name;
    nodes.primary.title = name;
    nodes.secondary.textContent = [clean(unit.entity), room ? `🏠 ${room}` : ""].filter(Boolean).join(" · ");
    nodes.secondary.title = nodes.secondary.textContent;
    row.dataset.dmBeta16ClimateName = "true";
  });
  return edits.length > 0;
}
function repairTemperatureEditorRows() {
  const rooms = canonicalRooms();
  const rows = [...doc?.querySelectorAll?.("#editor-modal #ed-body [data-temperature-room][data-room-id]") || []];
  rows.forEach((row) => {
    const room = matchCanonicalRoom(rooms, row.dataset.roomId);
    if (!room) return;
    const anchor = row.querySelector(":scope > .dm-temperature-card-icon");
    const nodes = ensureRowMain(row, anchor);
    if (!nodes) return;
    const name = clean(room.name) || clean(room.id) || t("Stanza", "Room");
    const sensors = [clean(room.temp), clean(room.hum)].filter(Boolean).join(" · ");
    nodes.primary.textContent = name;
    nodes.primary.title = name;
    nodes.secondary.textContent = sensors;
    nodes.secondary.title = sensors;
    row.dataset.dmBeta16TemperatureName = "true";
  });
  return rows.length > 0;
}
function replaceRoomOptions(select, { temperature = false } = {}) {
  if (!select) return false;
  const rooms = canonicalRooms();
  if (!rooms.length) return false;
  const current = clean(select.value);
  const form = select.closest("[data-temperature-form]");
  const editing = Boolean(form?.dataset?.dmOriginalRoom) || /^(modifica|edit)\b/i.test(clean(form?.querySelector?.("[data-temperature-form-title]")?.textContent));
  const placeholder = doc.createElement("option");
  placeholder.value = "";
  placeholder.textContent = `— ${t("Seleziona stanza", "Select room")} —`;
  const options = [placeholder];
  rooms.forEach((room) => {
    const option = doc.createElement("option");
    option.value = clean(room.id || room.name);
    option.textContent = clean(room.name) || option.value;
    if (temperature && !editing && (clean(room.temp) || clean(room.hum)) && option.value !== current) option.disabled = true;
    options.push(option);
  });
  select.replaceChildren(...options);
  if ([...select.options].some((option) => option.value === current)) select.value = current;
  select.dataset.dmBeta16CanonicalRooms = "true";
  return true;
}
function repairRoomSelects() {
  replaceRoomOptions(doc?.getElementById?.("ed-cl-room"));
  doc?.querySelectorAll?.('#dm-climate-editor-modal select[name="room"],#dm-shutter-editor-modal select[name="room"]')?.forEach((select) => replaceRoomOptions(select));
  replaceRoomOptions(doc?.getElementById?.("dm-temperature-room"), { temperature: true });
}
function repairClimateRoomHeadings() {
  const rooms = canonicalRooms();
  let repaired = false;
  for (const [gridId, glyph] of [
    ["clima-grid-freddo", "❄️"],
    ["clima-grid-caldo", "🔥"]
  ]) {
    const grid = doc?.getElementById?.(gridId);
    if (!grid) continue;
    let currentRoom = null;
    [...grid.children].forEach((node) => {
      if (node.classList.contains("cp-card")) {
        const icon = node.querySelector(".cp-icon");
        if (icon) icon.textContent = glyph;
        let badge = node.querySelector(":scope > .dm-beta16-climate-room");
        if (currentRoom) {
          if (!badge) {
            badge = doc.createElement("div");
            badge.className = "dm-beta16-climate-room";
            const header = node.querySelector(":scope > .cp-header");
            if (header) header.after(badge);
            else node.prepend(badge);
          }
          badge.textContent = `🏠 ${clean(currentRoom.name)}`;
          badge.title = clean(currentRoom.name);
          node.dataset.dmBeta16RoomId = clean(currentRoom.id || currentRoom.name);
        } else {
          badge?.remove();
          delete node.dataset.dmBeta16RoomId;
        }
        repaired = true;
        return;
      }
      if (node.matches?.(".dm-cl-card,.dm-cl-room,.dm-cl-floor,.dm-cl-piano,[data-dm-cl]")) return;
      const text = clean(node.textContent);
      if (!text.includes("🏠")) return;
      const roomReference = clean(text.split("🏠").pop());
      const room = matchCanonicalRoom(rooms, roomReference);
      const noRoom = /^(nessuna stanza|no room)$/i.test(roomReference);
      currentRoom = room || null;
      node.classList.add("clima-section-title", "dm-beta16-climate-group-heading");
      if (room) {
        const prefix = text.includes("🏢") ? `${clean(text.split("🏠")[0])} ` : "";
        const name = clean(room.name) || roomReference;
        node.textContent = `${prefix}🏠 ${name}`.trim();
        node.dataset.dmBeta16RoomLabel = clean(room.id || name);
        node.title = name;
      } else if (noRoom) {
        node.dataset.dmBeta16RoomLabel = "";
      }
      repaired = true;
    });
  }
  return repaired;
}
function run4() {
  state10.frame = 0;
  climateRoomMigration();
  repairQuickActionRows();
  repairClimateEditorRows();
  repairTemperatureEditorRows();
  repairRoomSelects();
  repairClimateRoomHeadings();
}
function schedule7() {
  if (state10.frame) return;
  state10.frame = root.requestAnimationFrame?.(run4) || root.setTimeout?.(run4, 0) || 0;
}
function installOwners4() {
  for (const name of [
    "buildQuickActions",
    "editorSwitch",
    "edAddQA",
    "edAddClima",
    "buildTempCards",
    "renderTemperature",
    "buildClimaCards",
    "setClimaPageMode"
  ]) wrapFunction(name, `__dmBeta16_${name}`, schedule7);
}
function subscribeStore5() {
  if (state10.storeUnsubscribe) return;
  const store2 = dashboardStore();
  if (typeof store2?.subscribe !== "function") return;
  state10.storeUnsubscribe = store2.subscribe((change) => {
    if (["rooms", "snapshot"].includes(change?.section)) schedule7();
  });
}
function installStyles7() {
  installStyle("dm-beta16-real-device-layout-style", `
    #editor-modal #ed-body [data-dm-beta16-readable="true"]{display:block!important;min-width:0!important;overflow:hidden!important}
    #editor-modal #ed-body [data-dm-beta16-readable="true"]>.ed-row-new{display:block!important;color:var(--text,#0f172a)!important;font-weight:900!important;line-height:1.25!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
    #editor-modal #ed-body [data-dm-beta16-readable="true"]>.ed-row-old{display:block!important;margin-top:3px!important;color:var(--secondary-text-color,var(--text-dim,#64748b))!important;line-height:1.25!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}

    #page-clima .dm-beta16-climate-room{display:none}

    #page-temp .dm-temperature-room-tabs{display:flex!important;align-items:center!important;gap:8px!important;width:100%!important;max-width:100%!important;margin:10px 0 4px!important;padding:4px 18px 6px!important;overflow-x:auto!important;scrollbar-width:none!important}
    #page-temp .dm-temperature-room-tabs::-webkit-scrollbar{display:none!important}
    #page-temp .dm-temperature-room-tabs>button{flex:0 0 auto!important;display:flex!important;align-items:center!important;gap:7px!important;min-height:42px!important;padding:8px 13px!important;border:1px solid var(--card-border,#e2e8f0)!important;border-radius:15px!important;background:var(--card-bg,#fff)!important;color:var(--text-dim,#64748b)!important;font:800 12px/1 Inter,system-ui,sans-serif!important;box-shadow:0 4px 12px rgba(15,23,42,.05)!important}
    #page-temp .dm-temperature-room-tabs>button>span{font-family:Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif!important;font-size:18px!important;line-height:1!important}
    #page-temp .dm-temperature-room-tabs>button.active{border-color:rgba(14,165,233,.28)!important;background:linear-gradient(135deg,#e0f7ff,#c9efff)!important;color:#036995!important;box-shadow:0 7px 18px rgba(14,165,233,.12)!important}


    @media(max-width:760px){
      #page-clima .clima-page-mode-switch[data-dm-beta12-climate="true"]{width:calc(100% - 12px)!important;margin:8px auto 14px!important;padding:4px!important;gap:3px!important;border-radius:20px!important}
      #page-clima .clima-page-mode-switch[data-dm-beta12-climate="true"] .clima-page-mode-btn{min-height:52px!important;padding:7px 6px!important;gap:6px!important;border-radius:16px!important;font-size:13px!important;letter-spacing:.8px!important}
      #page-clima .clima-page-mode-switch[data-dm-beta12-climate="true"] .clima-page-mode-btn .icon{font-size:21px!important}
      #page-clima .dm-beta16-climate-group-heading{display:none!important}
      #page-clima .dm-beta16-climate-room{display:flex!important;align-items:center!important;min-width:0!important;margin:-2px 0 0!important;padding:3px 6px!important;border-radius:9px!important;background:rgba(14,165,233,.08)!important;color:var(--text-dim,#64748b)!important;font-size:8px!important;font-weight:850!important;line-height:1.15!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}

      #page-temp .dm-temperature-room-tabs{padding-left:8px!important;padding-right:8px!important;margin-top:6px!important}
      #page-temp .dm-temperature-room-tabs>button{min-height:38px!important;padding:7px 10px!important;font-size:11px!important;border-radius:13px!important}

    }

    @media(max-width:360px){
      #page-clima .dm-beta16-climate-room{font-size:7.5px!important;padding:3px 5px!important}
    }
  `);
}
function installBeta16RealDeviceLayout() {
  installOwners4();
  subscribeStore5();
  if (state10.installed || !doc) return;
  state10.installed = true;
  installStyles7();
  for (const eventName of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:states-ready"
  ]) root.addEventListener?.(eventName, () => {
    installOwners4();
    subscribeStore5();
    schedule7();
  });
  doc.addEventListener("click", (event) => {
    if (event.target?.closest?.("#editor-modal,#page-clima,#page-temp")) schedule7();
  }, true);
  doc.addEventListener("change", (event) => {
    if (event.target?.closest?.("#editor-modal")) schedule7();
  }, true);
  schedule7();
}
if (doc?.readyState === "loading") doc.addEventListener("DOMContentLoaded", installBeta16RealDeviceLayout, { once: true });
else senzaCadere(installBeta16RealDeviceLayout);

// src/sections/beta24-energy-recovery-section.js
var root2 = globalThis;
var doc2 = root2.document;
var PATCH_MARKER = "__DASHBOARDMODERN_BETA24_STORE_RECOVERY__";
var PERSIST_META_KEY = "dm_persistence_meta";
var clean2 = (value) => String(value ?? "").trim();
var objectValue = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : {};
var LEGACY_FIXED_LOADS = Object.freeze([
  {
    id: "load-boiler",
    name: "Boiler",
    icon: "mdi:water-boiler",
    powerSlot: "dm.boiler_potenza_resistenza_boiler",
    dailySlot: "dm.energy_boiler_oggi"
  },
  {
    id: "load-wallbox",
    name: "Wallbox",
    icon: "mdi:car-electric",
    powerSlot: "dm.ev_potenza_wallbox",
    dailySlot: "dm.ev_energia_wallbox_oggi"
  },
  {
    id: "load-clima",
    name: "Clima",
    icon: "mdi:snowflake",
    powerSlot: "dm.energy_potenza_condizionatori",
    dailySlot: "dm.energy_condizionatori_oggi"
  },
  {
    id: "load-lavanderia",
    name: "Lavanderia",
    icon: "mdi:washing-machine",
    powerSlot: "dm.energy_potenza_lavanderia",
    dailySlot: "dm.energy_lavanderia_oggi"
  },
  {
    id: "load-cucina",
    name: "Cucina",
    icon: "mdi:stove",
    powerSlot: "dm.energy_potenza_cucina",
    dailySlot: "dm.energy_cucina_oggi"
  }
]);
function parseStorage(storage, key, fallback) {
  try {
    return JSON.parse(storage?.getItem?.(key) || "null") ?? fallback;
  } catch (_error) {
    return fallback;
  }
}
function captureBeforeMigration(storage) {
  return {
    energy: parseStorage(storage, "cd_energy_model", {}),
    overrides: parseStorage(storage, "cd_entity_overrides", {}),
    loads: parseStorage(storage, "cd_loads", []),
    retiredEnergyLoads: parseStorage(storage, "cd_energy_loads", [])
  };
}
function ensureEnergyShape(state12) {
  state12.sections ||= {};
  const current = objectValue(state12.sections.energy);
  const energy = {
    ...current,
    house: { ...objectValue(current.house) },
    grid: { ...objectValue(current.grid) },
    solar: { ...objectValue(current.solar) },
    battery: { ...objectValue(current.battery) },
    /* E il raffreddamento (#533).
     *
     * `ENERGY_SLOT_MAP` comincia con i cinque percorsi `cooling.*`, e questa
     * forma non li conosceva: il giro qui sotto scriveva dentro `undefined` e
     * sollevava un `TypeError`. Non e' un caso di laboratorio — succede a
     * chiunque abbia quei cinque alias nelle sostituzioni e il gruppo perso in
     * un ripristino, che e' esattamente cosa fa una configurazione gia' passata
     * dalla migrazione «legacy cooling entities migrated». */
    cooling: { ...objectValue(current.cooling) },
    metadata: { ...objectValue(current.metadata) }
  };
  state12.sections.energy = energy;
  return energy;
}
function recoverEnergyConfiguration(state12, captured = {}) {
  if (!state12 || typeof state12 !== "object") return 0;
  const energy = ensureEnergyShape(state12);
  const legacyEnergy = objectValue(captured.energy);
  const overrides = {
    ...objectValue(captured.overrides),
    ...objectValue(state12.sections?.entityOverrides)
  };
  let recovered = 0;
  for (const group of ["house", "grid", "solar", "battery"]) {
    for (const [key, value] of Object.entries(objectValue(legacyEnergy[group]))) {
      if (key === "metadata" || clean2(energy[group]?.[key]) || !clean2(value)) continue;
      energy[group][key] = value;
      recovered += 1;
    }
  }
  for (const [path, slot] of Object.entries(ENERGY_SLOT_MAP)) {
    const [group, key] = path.split(".");
    const value = clean2(overrides[slot]);
    if (!value || value.startsWith("dm_derived.") || clean2(energy[group]?.[key])) continue;
    energy[group] ||= {};
    energy[group][key] = value;
    recovered += 1;
  }
  if (recovered) {
    energy.metadata = {
      ...energy.metadata,
      beta24_recovered_energy: true
    };
  }
  return recovered;
}
function loadEntities(load = {}) {
  return [
    load.power_entity,
    load.daily_energy_entity,
    load.monthly_energy_entity,
    load.total_energy_entity,
    load.history_entity,
    load.energy_entity
  ].map(clean2).filter(Boolean);
}
function sameLoad(existing, candidate) {
  if (clean2(existing?.id) && clean2(existing.id) === clean2(candidate?.id)) return true;
  const left = new Set(loadEntities(existing));
  if (loadEntities(candidate).some((entity) => left.has(entity))) return true;
  const leftName = clean2(existing?.name).toLocaleLowerCase();
  const rightName = clean2(candidate?.name).toLocaleLowerCase();
  return Boolean(leftName && rightName && leftName === rightName);
}
function normalizeLoad(raw, rooms, index) {
  return normalizeDevice(
    {
      ...raw,
      category: clean2(raw?.category) || "secondary",
      show_in_dashboard: raw?.show_in_dashboard !== false,
      show_in_report: raw?.show_in_report !== false,
      order: Number.isFinite(+raw?.order) ? +raw.order : index
    },
    "loads",
    { rooms, index }
  );
}
function retiredLoadCandidate(item = {}, index = 0) {
  const cumulative = clean2(
    item.total_energy_entity || item.history_entity || item.energy_entity
  );
  return {
    id: clean2(item.id) || `load-beta22-${index + 1}`,
    name: clean2(item.name) || `Carico ${index + 1}`,
    icon: clean2(item.icon) || "mdi:power-plug",
    power_entity: clean2(item.power_entity),
    daily_energy_entity: clean2(item.daily_energy_entity),
    monthly_energy_entity: clean2(item.monthly_energy_entity),
    total_energy_entity: cumulative,
    history_entity: clean2(item.history_entity) || cumulative,
    category: "secondary",
    show_in_dashboard: true,
    show_in_report: true,
    order: Number.isFinite(+item.order) ? +item.order : index,
    metadata: { ...item.metadata || {}, migrated_from_beta22_energy_loads: true }
  };
}
function recoverCanonicalLoads(state12, captured = {}) {
  if (!state12 || typeof state12 !== "object") return 0;
  state12.sections ||= {};
  const rooms = Array.isArray(state12.sections.rooms) ? state12.sections.rooms : [];
  const current = Array.isArray(state12.sections.loads) ? state12.sections.loads.slice() : [];
  const candidates = [];
  if (Array.isArray(captured.loads)) candidates.push(...captured.loads);
  const overrides = {
    ...objectValue(captured.overrides),
    ...objectValue(state12.sections.entityOverrides)
  };
  for (const definition of LEGACY_FIXED_LOADS) {
    const power = clean2(overrides[definition.powerSlot]);
    const daily = clean2(overrides[definition.dailySlot]);
    if (!power && !daily) continue;
    candidates.push({
      id: definition.id,
      name: definition.name,
      icon: definition.icon,
      power_entity: power,
      daily_energy_entity: daily,
      category: "secondary",
      show_in_dashboard: true,
      show_in_report: true,
      order: candidates.length,
      metadata: { migrated_from_fixed_energy_flow: true }
    });
  }
  const retired = [
    ...Array.isArray(state12.sections.energyLoads) ? state12.sections.energyLoads : [],
    ...Array.isArray(captured.retiredEnergyLoads) ? captured.retiredEnergyLoads : []
  ];
  retired.forEach((item, index) => candidates.push(retiredLoadCandidate(item, index)));
  let added = 0;
  for (const raw of candidates) {
    const candidate = normalizeLoad(raw, rooms, current.length);
    if (!loadEntities(candidate).length && !clean2(candidate.name)) continue;
    if (current.some((item) => sameLoad(item, candidate))) continue;
    current.push(candidate);
    added += 1;
  }
  state12.sections.loads = current.map((item, index) => normalizeLoad(item, rooms, index));
  state12.sections.energyLoads = [];
  return added;
}
function markRecoveredConfigPending(storage, now = Date.now()) {
  if (!storage?.setItem) return false;
  let current = {};
  try {
    const parsed = JSON.parse(storage.getItem?.(PERSIST_META_KEY) || "null");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) current = parsed;
  } catch (_error) {
  }
  const timestamp = Math.max(Number(current.pending_at) || 0, Number(now) || Date.now());
  storage.setItem(PERSIST_META_KEY, JSON.stringify({ ...current, pending_at: timestamp }));
  return true;
}
function recoverStoreState(store2, captured = {}) {
  if (!store2?.state) return { energy: 0, loads: 0 };
  const energy = recoverEnergyConfiguration(store2.state, captured);
  const loads = recoverCanonicalLoads(store2.state, captured);
  if (energy || loads) {
    store2.persist();
    markRecoveredConfigPending(store2.storage);
  }
  return { energy, loads };
}
function installBeta24StoreRecovery() {
  const proto = DashboardStore.prototype;
  if (proto[PATCH_MARKER]) return false;
  const original = proto.migrate;
  if (typeof original !== "function") return false;
  proto.migrate = function dashboardModernBeta24Migrate(...args) {
    const captured = captureBeforeMigration(this.storage);
    const result = original.apply(this, args);
    const repaired = recoverStoreState(this, captured);
    if (repaired.energy || repaired.loads) {
      result.changes ||= [];
      result.changes.push(
        `beta24 recovery: energy ${repaired.energy}, loads ${repaired.loads}`
      );
      root2.console?.info?.("[DashboardStore] beta24 recovery", repaired);
    }
    return result;
  };
  proto[PATCH_MARKER] = true;
  return true;
}
function requestInitialRemoteReconcile() {
  root2.setTimeout?.(() => root2.cdSyncPull?.(), 0);
}
function installRuntimeRecovery() {
  installBeta24StoreRecovery();
  requestInitialRemoteReconcile();
}
try {
  installRuntimeRecovery();
} catch (errore) {
  (globalThis.__DASHBOARDMODERN_PEZZI_CADUTI__ ||= []).push({
    pezzo: "installRuntimeRecovery",
    errore: String(errore?.message || errore)
  });
  globalThis.console?.error?.("[DashboardModern] installRuntimeRecovery non e' partito", errore);
}

// src/sections/beta25-compatibility-section.js
var KEY10 = "__DASHBOARDMODERN_BETA25_COMPATIBILITY__";
var state11 = root[KEY10] ||= {
  installed: false,
  listeners: false,
  storeUnsubscribe: null,
  storeWritesWrapped: false
};
function appliances() {
  const value = section("appliances", []);
  return Array.isArray(value) ? value : [];
}
var inCoda = /* @__PURE__ */ new Set();
var inRitardo = /* @__PURE__ */ new Set();
var RITARDO_MS = 250;
function schedule8(callback) {
  if (!inCoda.has(callback)) {
    inCoda.add(callback);
    const subito = () => {
      inCoda.delete(callback);
      callback();
    };
    if (typeof root.requestAnimationFrame === "function") root.requestAnimationFrame(subito);
    else root.setTimeout?.(subito, 0);
  }
  if (!inRitardo.has(callback)) {
    inRitardo.add(callback);
    root.setTimeout?.(() => {
      inRitardo.delete(callback);
      callback();
    }, RITARDO_MS);
  }
}
function restoreTemperatureEntityPickers(form) {
  if (!form) return false;
  let changed = false;
  form.querySelectorAll("#ed-pl-temp,#dm-humidity-new").forEach((input) => {
    input.dataset.entityInput = "true";
  });
  form.querySelectorAll(".dm-entity-picker[data-beta25-pick]").forEach((button) => {
    const target = clean(button.dataset.beta25Pick);
    if (!target) return;
    const clone = button.cloneNode(true);
    clone.dataset.entityTarget = target;
    clone.dataset.dmBeta25PickerCompat = "true";
    clone.removeAttribute("data-beta25-pick");
    clone.removeAttribute("data-picker-mounted");
    button.replaceWith(clone);
    changed = true;
  });
  try {
    root.DashboardModernModules?.render?.mountEntityPickers?.(form);
  } catch (_error) {
  }
  return changed;
}
function restoreHiddenTemperatureIcon(form) {
  if (!form || form.querySelector("#dm-temperature-icon")) return false;
  const input = doc.createElement("input");
  input.type = "hidden";
  input.id = "dm-temperature-icon";
  input.hidden = true;
  const roomId = clean(form.querySelector("#dm-temperature-room")?.value);
  const room = section("rooms", []).find?.((item) => clean(item.id) === roomId);
  input.value = clean(room?.icon || "🌡️");
  form.append(input);
  return true;
}
function enableTemperatureRoomOptions(select = doc?.getElementById?.("dm-temperature-room")) {
  if (!select) return false;
  const form = select.closest?.("[data-beta25-temperature-form]");
  if (!form) return false;
  select.disabled = false;
  select.removeAttribute("disabled");
  select.removeAttribute("aria-disabled");
  select.tabIndex = 0;
  select.dataset.dmRealDeviceEditable = "true";
  select.dataset.dmBeta26RoomReuse = "true";
  select.style.setProperty("pointer-events", "auto", "important");
  select.style.setProperty("opacity", "1", "important");
  select.style.setProperty("cursor", "pointer", "important");
  for (const option of select.options || []) {
    option.disabled = false;
    option.removeAttribute("disabled");
    option.removeAttribute("aria-disabled");
  }
  return true;
}
function restoreTemperatureContracts() {
  const grid = doc?.getElementById?.("temp-grid");
  if (grid?.dataset.dmTemperatureRenderer === "beta25-multi") {
    grid.dataset.beta25TemperatureRenderer = "multi";
    grid.dataset.dmTemperatureRenderer = "canonical";
  }
  const body = doc?.getElementById?.("ed-body");
  if (!body) return Boolean(grid);
  if (body.dataset.renderer === "temperature-beta25") {
    body.dataset.beta25Renderer = "temperature-beta25";
    body.dataset.renderer = "temperature";
  }
  body.querySelectorAll("[data-beta25-temperature-row]").forEach((row) => {
    row.setAttribute("data-temperature-room", "");
    row.querySelector("[data-beta25-temperature-edit]")?.setAttribute("data-temperature-edit", "");
    row.querySelector("[data-beta25-temperature-delete]")?.setAttribute("data-temperature-delete", "");
  });
  const form = body.querySelector("[data-beta25-temperature-form]");
  if (!form) return Boolean(grid);
  form.setAttribute("data-temperature-form", "");
  restoreHiddenTemperatureIcon(form);
  restoreTemperatureEntityPickers(form);
  const submit = form.querySelector("[data-beta25-temperature-submit]");
  const cancel = form.querySelector("[data-beta25-temperature-cancel]");
  const roomSelect = form.querySelector("#dm-temperature-room");
  submit?.setAttribute("data-temperature-submit", "");
  cancel?.setAttribute("data-temperature-cancel", "");
  const editing = Boolean(cancel && !cancel.hidden);
  form.dataset.dmTemperatureMode = editing ? "edit" : "add";
  enableTemperatureRoomOptions(roomSelect);
  if (submit) {
    submit.style.minHeight = "44px";
    submit.textContent = editing ? t("SALVA MODIFICHE", "SAVE CHANGES") : t("ASSOCIA SENSORI", "ASSOCIATE SENSORS");
  }
  if (cancel) cancel.style.minHeight = "44px";
  return true;
}
function withVisualIntent(item = {}) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return item;
  const hasType = Object.prototype.hasOwnProperty.call(item, "visual_type");
  const hasKey = Object.prototype.hasOwnProperty.call(item, "visual_key");
  const hasImage = Object.prototype.hasOwnProperty.call(item, "image") || Object.prototype.hasOwnProperty.call(item, "image_url");
  if (!hasType && !hasKey && !hasImage) return item;
  const visualType = clean(item.visual_type).toLowerCase();
  const visualKey = clean(item.visual_key);
  const image = clean(item.image || item.image_url);
  const explicitCatalog = Boolean(visualType && visualKey);
  const metadata = { ...item.metadata || {} };
  let markMetadata = false;
  if (explicitCatalog) {
    metadata.visual_selection_explicit = true;
    markMetadata = true;
  } else if (hasImage && image) {
    metadata.visual_selection_explicit = false;
    markMetadata = true;
  }
  return {
    ...item,
    ...image && !explicitCatalog ? { visual_type: "image" } : {},
    ...markMetadata ? { metadata } : {}
  };
}
function wrapApplianceStoreWrites() {
  const store2 = dashboardStore();
  if (!store2 || state11.storeWritesWrapped) return false;
  state11.storeWritesWrapped = true;
  const originalReplace = store2.replaceSection?.bind(store2);
  if (originalReplace)
    store2.replaceSection = (name, value) => originalReplace(
      name,
      name === "appliances" && Array.isArray(value) ? value.map(withVisualIntent) : value
    );
  const originalAdd = store2.addItem?.bind(store2);
  if (originalAdd)
    store2.addItem = (name, item) => originalAdd(name, name === "appliances" ? withVisualIntent(item) : item);
  const originalUpdate = store2.updateItem?.bind(store2);
  if (originalUpdate)
    store2.updateItem = (name, id, patch) => originalUpdate(name, id, name === "appliances" ? withVisualIntent(patch) : patch);
  return true;
}
function protectLegacyCustomImages() {
  const store2 = dashboardStore();
  const list = store2?.state?.sections?.appliances;
  if (!Array.isArray(list)) return false;
  let changed = false;
  for (const device of list) {
    const image = clean(device?.image || device?.image_url);
    if (!image || clean(device?.visual_type).toLowerCase() === "image") continue;
    if (device?.metadata?.visual_selection_explicit === true) continue;
    if (device?.metadata?.visual_selection_explicit === false) {
      device.visual_type = "image";
      changed = true;
    }
  }
  if (changed) store2.persist?.();
  return changed;
}
function repairExplicitCatalogArtwork() {
  if (!doc?.getElementById?.("page-appliances-main")?.classList?.contains("active")) return false;
  let repaired = false;
  const configured = appliances();
  const byId = new Map(configured.map((device) => [clean(device.id), device]));
  doc?.querySelectorAll?.(
    "#page-appliances-main .appl-wide-card[data-appliance-id],#appl-grid-overview .appl-wide-card[data-appliance-id]"
  ).forEach((card, index) => {
    const device = byId.get(clean(card.dataset.applianceId)) || configured[index];
    const key = clean(device?.visual_key);
    if (!key || clean(device?.visual_type).toLowerCase() !== "asset") return;
    const artwork = canonicalArtworkType(key);
    if (!artwork) return;
    const media = card.querySelector(".appl-visual .appl-ic,.appl-ic");
    if (!media) return;
    const current = media.querySelector(":scope > .dm-appliance-art");
    if (!current || current.dataset.dmArt !== artwork) media.innerHTML = applianceArtwork(key, 96);
    card.dataset.dmArtwork = artwork;
    card.dataset.dmMediaKind = "asset";
    repaired = true;
  });
  return repaired;
}
function iconPreviewMarkup(token, size = 27) {
  return root.DashboardModernIconEngine?.markup?.("action", clean(token) || "mdi:power-plug", {
    size
  }) || "🎨";
}
function ensureLoadIconPicker() {
  const input = doc?.getElementById?.("dm-load-icon");
  if (!input) return false;
  input.classList.add("ed-icon-input");
  input.dataset.iconCategory = "action";
  let wrapper = input.closest?.(".dm-beta26-load-icon-field");
  if (!wrapper) {
    wrapper = doc.createElement("span");
    wrapper.className = "dm-beta26-load-icon-field";
    input.replaceWith(wrapper);
    wrapper.append(input);
  }
  let button = wrapper.querySelector(".dm-beta26-load-icon-picker");
  if (!button) {
    button = doc.createElement("button");
    button.type = "button";
    button.className = "dm-icon-picker dm-beta26-load-icon-picker";
    button.dataset.iconTarget = "dm-load-icon";
    button.dataset.iconCategory = "action";
    button.setAttribute("aria-label", t("Scegli icona carico", "Choose load icon"));
    wrapper.append(button);
  }
  const paint = () => {
    button.innerHTML = iconPreviewMarkup(input.value);
    button.dataset.dmLoadIcon = clean(input.value) || "mdi:power-plug";
  };
  if (input.dataset.dmBeta26IconPreviewBound !== "true") {
    input.dataset.dmBeta26IconPreviewBound = "true";
    input.addEventListener("input", paint);
    input.addEventListener("change", paint);
  }
  paint();
  input.closest?.(".ed-form-row")?.classList.add("dm-beta26-load-name-icon-row");
  return true;
}
function applianceEditorVisualMarkup(device = {}, size = 48) {
  const visual = preferredApplianceVisual(device) || {
    kind: "asset",
    value: clean(device.icon || device.name || "generic"),
    artwork: ""
  };
  if (visual.kind === "image" && clean(visual.value)) {
    return `<span class="dm-beta26-appliance-image" data-dm-media-kind="image"><img src="${esc(visual.value)}" alt="" loading="lazy"></span>`;
  }
  const token = clean(visual.value || visual.artwork || device.icon || device.name || "generic");
  return applianceArtwork(token, size) || applianceArtwork("generic", size);
}
function currentApplianceForForm() {
  const name = clean(doc?.getElementById?.("appl-name")?.value);
  const icon = clean(doc?.getElementById?.("appl-icon")?.value);
  const list = appliances();
  return list.find(
    (item) => name && clean(item.name) === name && (!icon || clean(item.icon || item.visual_key || item.device_type) === icon)
  ) || list.find((item) => name && clean(item.name) === name) || { icon: icon || "generico", name };
}
function syncApplianceEditorVisuals() {
  const button = doc?.getElementById?.("appl-icon-btn");
  if (!button) return false;
  const body = button.closest?.("#ed-body") || doc.getElementById?.("ed-body");
  const list = appliances();
  const rows = [...body?.querySelectorAll?.(".ed-list > .ed-row") || []];
  rows.slice(0, list.length).forEach((row, index) => {
    const title = row.querySelector(".ed-row-new");
    if (!title) return;
    let visual = title.querySelector(":scope > .dm-beta26-appliance-row-art");
    if (!visual) {
      const first = title.querySelector(":scope > span");
      visual = first || doc.createElement("span");
      visual.className = "dm-beta26-appliance-row-art";
      if (!visual.parentElement) title.prepend(visual, " ");
    }
    visual.innerHTML = applianceEditorVisualMarkup(list[index], 30);
    visual.dataset.applianceId = clean(list[index]?.id);
  });
  button.innerHTML = applianceEditorVisualMarkup(currentApplianceForForm(), 54);
  button.dataset.dmBeta26Artwork = "canonical";
  button.title = t("Scegli elettrodomestico", "Choose appliance");
  return true;
}
function reconcileAppliances() {
  protectLegacyCustomImages();
  repairExplicitCatalogArtwork();
}
function restoreEditorVisualContracts() {
  restoreTemperatureContracts();
  ensureLoadIconPicker();
  syncApplianceEditorVisuals();
}
function bindRuntimeOwners() {
  for (const name of ["buildTempCards", "renderTemperature"])
    wrapFunction(name, "__dmBeta25CompatTemperature", restoreTemperatureContracts);
  for (const name of ["renderAppliances", "renderApplianceSection"])
    wrapFunction(name, "__dmBeta25CompatAppliances", () => schedule8(reconcileAppliances));
  for (const name of ["editorSwitch", "edApplEdit", "dmApplianceChoose"])
    wrapFunction(name, "__dmBeta26CompatEditor", () => schedule8(restoreEditorVisualContracts));
}
function subscribeStore6() {
  const store2 = dashboardStore();
  if (state11.storeUnsubscribe || !store2?.subscribe) return;
  state11.storeUnsubscribe = store2.subscribe((change) => {
    if (change?.section === "appliances" || change?.section === "snapshot") {
      protectLegacyCustomImages();
      schedule8(repairExplicitCatalogArtwork);
      schedule8(syncApplianceEditorVisuals);
    }
    if (change?.section === "loads" || change?.section === "snapshot")
      schedule8(ensureLoadIconPicker);
    if (change?.section === "rooms" || change?.section === "snapshot")
      schedule8(restoreTemperatureContracts);
  });
}
function installEditorStyles() {
  installStyle(
    "dm-beta26-real-device-editor-style",
    `
      #ed-body .dm-beta26-load-icon-field{display:flex!important;align-items:stretch!important;gap:8px!important;min-width:0!important;flex:1 1 auto!important}
      #ed-body .dm-beta26-load-icon-field>#dm-load-icon{min-width:0!important;flex:1 1 auto!important}
      #ed-body .dm-beta26-load-icon-picker{display:grid!important;place-items:center!important;flex:0 0 54px!important;width:54px!important;height:54px!important;padding:8px!important;border:1px solid var(--divider-color,#dbe4ee)!important;border-radius:16px!important;background:linear-gradient(145deg,color-mix(in srgb,var(--primary-color,#0ea5e9) 10%,var(--ha-card-background,#fff)),var(--ha-card-background,#fff))!important;cursor:pointer!important;overflow:hidden!important}
      #ed-body .dm-beta26-load-icon-picker .dm-icon-engine-glyph{font-size:27px!important}
      #ed-body .dm-beta26-appliance-row-art{display:inline-grid!important;place-items:center!important;width:34px!important;height:34px!important;margin-right:7px!important;vertical-align:middle!important;color:initial!important}
      #ed-body .dm-beta26-appliance-row-art .dm-appliance-art,#ed-body .dm-beta26-appliance-row-art .dm-appliance-art svg{display:block!important;width:32px!important;height:32px!important}
      #ed-body #appl-icon-btn{overflow:hidden!important;padding:4px!important;color:initial!important}
      #ed-body #appl-icon-btn .dm-appliance-art,#ed-body #appl-icon-btn .dm-appliance-art svg,#ed-body #appl-icon-btn .dm-beta26-appliance-image,#ed-body #appl-icon-btn .dm-beta26-appliance-image img{display:block!important;width:52px!important;height:52px!important;max-width:100%!important;max-height:100%!important;object-fit:contain!important}
      #ed-body .dm-beta26-appliance-image{display:grid!important;place-items:center!important;overflow:hidden!important;border-radius:10px!important}
      #ed-body .dm-beta26-appliance-image img{display:block!important;width:100%!important;height:100%!important;object-fit:contain!important}
      #ed-body #dm-temperature-room[data-dm-beta26-room-reuse="true"] option{opacity:1!important;color:var(--text,#0f172a)!important}
      @media(max-width:640px){#ed-body .dm-beta26-load-name-icon-row{align-items:stretch!important}#ed-body .dm-beta26-load-icon-picker{flex-basis:52px!important;width:52px!important;height:52px!important}}
    `
  );
}
function installBeta25Compatibility() {
  if (!doc) return false;
  installEditorStyles();
  bindRuntimeOwners();
  wrapApplianceStoreWrites();
  subscribeStore6();
  protectLegacyCustomImages();
  schedule8(restoreEditorVisualContracts);
  schedule8(repairExplicitCatalogArtwork);
  if (!state11.listeners) {
    state11.listeners = true;
    for (const name of [
      "dashboardmodern:legacy-ready",
      "dashboardmodern:runtime-ready",
      "dashboardmodern:persistence-restored",
      "dashboardmodern:temperature-editor-rendered"
    ])
      root.addEventListener?.(name, () => {
        bindRuntimeOwners();
        wrapApplianceStoreWrites();
        subscribeStore6();
        protectLegacyCustomImages();
        schedule8(restoreEditorVisualContracts);
        schedule8(repairExplicitCatalogArtwork);
      });
    root.addEventListener?.(
      "dashboardmodern:state-changed",
      () => schedule8(repairExplicitCatalogArtwork)
    );
    for (const type of ["pointerdown", "touchstart", "mousedown", "focusin"])
      doc.addEventListener(
        type,
        (event) => {
          const select = event.target?.closest?.("#dm-temperature-room");
          if (select) enableTemperatureRoomOptions(select);
        },
        true
      );
    doc.addEventListener(
      "click",
      (event) => {
        if (event.target?.closest?.(
          "[data-beta25-temperature-edit],[data-beta25-temperature-cancel],.ed-tab[data-tab='sez7'],[data-tab='temperature'],[data-tab='temp']"
        ))
          schedule8(restoreTemperatureContracts);
        if (event.target?.closest?.("#page-appliances-main,.appl-section-tab"))
          schedule8(repairExplicitCatalogArtwork);
        if (event.target?.closest?.(
          "#editor-modal,.ed-tab,[data-edit-load],#appl-icon-btn"
        ))
          schedule8(restoreEditorVisualContracts);
      },
      true
    );
    doc.addEventListener("submit", (event) => {
      if (event.target?.matches?.("[data-beta25-temperature-form]"))
        schedule8(restoreTemperatureContracts);
    });
  }
  state11.installed = true;
  return true;
}
if (doc?.readyState === "loading")
  doc.addEventListener("DOMContentLoaded", installBeta25Compatibility, { once: true });
else senzaCadere(installBeta25Compatibility);

// legacy/modules-entry.js
var MODULES_VERSION = 14;
var COPY_SOURCE = Object.freeze({
  optional: ["Facoltativo", "Optional"],
  select: ["Seleziona", "Select"],
  saveReport: ["Salva Report", "Save Report"],
  saved: ["Report salvato", "Report saved"],
  energySaved: ["Energia salvata", "Energy saved"],
  dirty: ["Modifiche non salvate", "Unsaved changes"],
  saving: ["Salvataggio…", "Saving…"],
  addManual: ["Aggiungi voce manuale", "Add manual entry"],
  empty: ["Nessun elemento configurato.", "No configured items."],
  reportIntro: ["Seleziona e ordina il Report senza modificare l'ordine della dashboard.", "Select and order Report entries without changing dashboard order."],
  reportLabel: ["Etichetta", "Label"],
  reportEntity: ["Entità Report", "Report entity"],
  history: ["Storico", "History"],
  name: ["Nome", "Name"],
  entity: ["Entità", "Entity"],
  add: ["Aggiungi", "Add"],
  required: ["Nome ed entità sono obbligatori", "Name and entity are required"],
  moveUp: ["Sposta su", "Move up"],
  moveDown: ["Sposta giù", "Move down"],
  remove: ["Elimina", "Delete"],
  energyCost: ["Costo energia", "Energy cost"],
  energyRates: ["Tariffe usate dal Report Energia.", "Rates used by the Energy Report."],
  saveCosts: ["Salva costi", "Save costs"],
  rateNumber: ["Numero", "Number"],
  rateEntity: ["Entità", "Entity"],
  rateAutoNote: ["si aggiorna da solo", "updates by itself"],
  ratePickHint: ["Scegli l'entità del prezzo: il valore si aggiornerà da solo.", "Pick the price entity: the value will update by itself."],
  loadsIntro: ["Carichi e Report condividono il modello canonico senza duplicati.", "Loads and Report share the canonical model without duplicates."],
  appliances: ["Elettrodomestici / dispositivi", "Appliances / devices"],
  secondaryLoads: ["Carichi secondari", "Secondary loads"],
  noLoads: ["Nessun carico configurato", "No configured loads"],
  editLoad: ["Modifica carico", "Edit load"],
  newLoad: ["Nuovo carico", "New load"],
  visibleReport: ["Visibile nel report", "Visible in Report"],
  visibleDashboard: ["Visibile nella dashboard", "Visible on dashboard"],
  addLoad: ["Aggiungi carico", "Add load"],
  saveChanges: ["Salva modifiche", "Save changes"],
  powerEntity: ["Entità potenza", "Power entity"],
  dailyEnergy: ["Energia giornaliera", "Daily energy"],
  monthlyEnergy: ["Energia mensile", "Monthly energy"],
  totalEnergy: ["Energia totale", "Total energy"],
  state: ["Stato", "State"],
  control: ["Comando ON/OFF", "On/off control"],
  diagnostics: ["Diagnostica runtime", "Runtime diagnostics"],
  languageVariant: ["Lingua / variante", "Language / variant"],
  activeRenderer: ["Renderer attivo", "Active renderer"],
  loadNameRequired: ["Inserisci il nome del carico", "Enter a load name"],
  energySaveFailed: ["Salvataggio Energia fallito", "Energy save failed"],
  coolingTitle: ["Temperature e raffreddamento", "Temperatures & cooling"],
  coolingHint: ["Sensori della scheda Temperature di Energia: inverter, batteria e ventola. Ogni campo si salva appena lo cambi.", "Sensors for the Energy Temperatures tab: inverter, battery and fan. Every field saves as soon as you change it."],
  coolingAcTemp: ["Temperatura inverter AC", "Inverter AC temperature"],
  coolingDcTemp: ["Temperatura inverter DC", "Inverter DC temperature"],
  coolingBatTemp: ["Temperatura batteria", "Battery temperature"],
  coolingFanPower: ["Potenza ventola", "Fan power"],
  coolingFanSwitch: ["Interruttore ventola", "Fan switch"]
});
var t2 = (key) => {
  const entry = COPY_SOURCE[key];
  return entry ? pick(entry[0], entry[1]) : key;
};
createRenderCoordinator(store, {
  renderSection(section2) {
    if (section2 === "appliances") {
      globalThis.renderAppliances?.();
      globalThis.renderApplianceSection?.(true);
    } else if (section2 === "cameras") {
      const grid = globalThis.document?.getElementById?.("cam-grid");
      if (grid) grid._sig = "";
      globalThis.buildCamCards?.();
      globalThis.refreshCameras?.();
    } else if (section2 === "rooms") {
      globalThis.buildTempCards?.();
      globalThis.renderTemperature?.();
    }
  },
  renderEnergyReport() {
    globalThis.cdRebuildReportDevices?.();
    globalThis.buildReportSelect?.();
  },
  renderNavbar() {
    globalThis.cdApplyNavVis?.();
  },
  renderRoomSelectors() {
    globalThis.cdFillRoomSelects?.();
  },
  renderCurrentEditor(section2) {
    const tab = globalThis.document?.querySelector?.(".ed-tab.active")?.dataset?.tab;
    const sectionTabs = {
      appliances: "appliances",
      loads: "sez1",
      report: "sez1",
      energy: "sez1",
      cameras: "sezioni",
      rooms: "stanze",
      ev: "sezioni",
      lights: "luci",
      climate: "sezioni",
      covers: "tapp",
      pool: "pool",
      irrigation: "irr"
    };
    const expected = section2 === "rooms" && tab === "sez7" ? "sez7" : sectionTabs[section2];
    const matches = expected === tab || expected === "sezioni" && tab?.startsWith("sez");
    if (!globalThis.document?.getElementById?.("ed-body") || !matches) return;
    const body = globalThis.document.getElementById("ed-body");
    if (tab === "sez7" && section2 === "rooms") {
      renderEditorTab("sez7", body);
      return;
    }
    if (tab === "sez1" && section2 === "energy") {
      if (!energyWriteInFlight()) renderEditorTab("sez1", body);
      return;
    }
    if (tab === "sez1" && section2 === "loads") {
      const panel = body.querySelector('[data-energy-panel="loads"]');
      if (panel) {
        mountLoadsEditor(panel);
        mountCurrentEditor("loads", panel);
        panel.hidden = false;
      }
      return;
    }
    if (tab === "sez1" && section2 === "report") {
      const panel = body.querySelector('[data-energy-panel="report"]');
      if (panel) {
        renderReportEditor(panel);
        mountReportEditor("report", panel);
        panel.hidden = false;
      }
      return;
    }
    if (tab === "appliances") {
      body.innerHTML = globalThis.cdSecToggleHtml("appliances") + globalThis.editorRenderAppliances() + '<button class="ed-btn-add" style="width:100%; margin-top:10px;" onclick="edSecSave()">💾 Salva sezione</button>';
      globalThis.edApplRenderEnts?.();
    } else if (tab === "load") mountLoadsEditor(body);
    else if (tab === "stanze") body.innerHTML = globalThis.editorRenderStanze();
    else if (tab === "luci") body.innerHTML = globalThis.editorRenderLuci();
    else if (tab === "tapp") body.innerHTML = globalThis.cdSecToggleHtml("tapparelle") + globalThis.editorRenderTapparelle();
    else if (tab === "pool") body.innerHTML = globalThis.cdSecToggleHtml("piscina") + globalThis.editorRenderPiscina();
    else if (tab === "irr") body.innerHTML = globalThis.cdSecToggleHtml("irrigazione") + globalThis.editorRenderIrrigazione();
    else if (tab?.startsWith("sez") && tab !== "sezioni" && tab !== "sez1") {
      body.innerHTML = globalThis.editorRenderSezioni();
      globalThis.edFilterSez?.(body, Number(tab.slice(3)));
    }
    mountCurrentEditor(tab, body);
  },
  renderDropdowns() {
    globalThis.cdFillRoomSelects?.();
  },
  renderDashboard() {
    globalThis.render?.();
  }
});
var activeEnergyPanel = "flows";
function renderEnergyEditorTab(target) {
  const model = plantModel(store.getSection("energy"), impiantoAperto());
  renderEnergyEditor(
    globalThis.document,
    target,
    model,
    store.getSection("appliances"),
    globalThis.STATES || {},
    getLocale(),
    {
      onPick: (input) => globalThis.wzPickEntity?.(input),
      renderLoads: (loads) => {
        if (renderLoadsPanel(loads)) return;
        mountLoadsEditor(loads);
        mountCurrentEditor("loads", loads);
      },
      renderReport: (report) => {
        renderReportEditor(report);
        mountReportEditor("report", report);
      },
      renderSettings: (settings) => {
        const entitaPrezzo = String(store.getSection("energy")?.rates?.import_entity ?? "").trim();
        settings.innerHTML = `${globalThis.cdEnViewsHtml?.() || ""}
          <div class="ed-form dm-energy-cost-card" data-dm-import-rate-mode="${entitaPrezzo ? "entity" : "number"}"><div class="ed-sec-title">💶 ${t2("energyCost")}</div>
          <div class="ed-hint">${t2("energyRates")}</div>
          <div class="dm-rate-mode" role="group"><button type="button" class="dm-rate-mode-btn" data-dm-rate-mode="number">${t2("rateNumber")}</button><button type="button" class="dm-rate-mode-btn" data-dm-rate-mode="entity">${t2("rateEntity")}</button></div>
          <div class="ed-form-row"><input id="ed-costo-kwh" class="ed-input" type="number" step="0.001" min="0" placeholder="€/kWh prelevato" value="${esc2(globalThis.cdCfg?.("cd_costo_kwh") || "")}"><input id="ed-prezzo-imm" class="ed-input" type="number" step="0.001" min="0" placeholder="€/kWh immesso" value="${esc2(globalThis.cdCfg?.("cd_prezzo_immissione") || "")}"></div>
          <span data-dm-rate-entity-slot hidden></span><small class="dm-rate-entity-note" data-dm-rate-entity-note hidden></small>
          <button class="ed-save-btn" onclick="edSaveCosti()">💾 ${t2("saveCosts")}</button></div>`;
        const card = settings.querySelector(".dm-energy-cost-card");
        const slot = card.querySelector("[data-dm-rate-entity-slot]");
        const nota = card.querySelector("[data-dm-rate-entity-note]");
        const aggiornaNota = () => {
          if (card.dataset.dmImportRateMode !== "entity") return;
          const id = String(card.querySelector("#ed-costo-kwh-entita")?.value ?? "").trim();
          if (!id) {
            nota.textContent = t2("ratePickHint");
            return;
          }
          const valore = Number((globalThis._RAW_STATES || globalThis.STATES || {})[id]?.state);
          const prezzo = Number.isFinite(valore) ? valore.toLocaleString(getLocale(), { maximumFractionDigits: 4 }) : "—";
          nota.textContent = `${prezzo} €/kWh · ${t2("rateAutoNote")}`;
        };
        const { field } = createEntityPickerField(globalThis.document, {
          id: "ed-costo-kwh-entita",
          value: entitaPrezzo,
          placeholder: "sensor.prezzo_kwh",
          label: t2("entity"),
          locale: getLocale(),
          onPick: (input) => globalThis.wzPickEntity?.(input),
          onChange: aggiornaNota
        });
        slot.append(field);
        const applicaModalita = (modalita) => {
          card.dataset.dmImportRateMode = modalita;
          const numero = card.querySelector("#ed-costo-kwh");
          if (numero) numero.hidden = modalita === "entity";
          slot.hidden = modalita !== "entity";
          nota.hidden = modalita !== "entity";
          card.querySelectorAll("[data-dm-rate-mode]").forEach((bottone) => {
            bottone.dataset.active = bottone.dataset.dmRateMode === modalita ? "true" : "false";
          });
          aggiornaNota();
        };
        card.querySelectorAll("[data-dm-rate-mode]").forEach(
          (bottone) => bottone.addEventListener("click", () => applicaModalita(bottone.dataset.dmRateMode))
        );
        applicaModalita(card.dataset.dmImportRateMode);
        const raffreddamento = globalThis.document.createElement("div");
        raffreddamento.className = "ed-form dm-energy-cooling-card";
        raffreddamento.dataset.energyCooling = "";
        raffreddamento.innerHTML = `<div class="ed-sec-title">🌡️ ${t2("coolingTitle")}</div><div class="ed-hint">${t2("coolingHint")}</div>`;
        const campiRaffreddamento = [
          ["inverter_ac_temperature", t2("coolingAcTemp"), "°C", "sensor.inverter_temp_ac"],
          ["inverter_dc_temperature", t2("coolingDcTemp"), "°C", "sensor.inverter_temp_dc"],
          ["battery_temperature", t2("coolingBatTemp"), "°C", "sensor.batteria_temp"],
          ["fan_power", t2("coolingFanPower"), "W", "sensor.ventola_potenza"],
          ["fan_switch", t2("coolingFanSwitch"), "", "switch.ventola_inverter"]
        ];
        const statiRaffreddamento = globalThis.STATES || {};
        const modelloRaffreddamento = store.getSection("energy")?.cooling || {};
        for (const [campo, etichetta, unita, esempio] of campiRaffreddamento) {
          const slotCampo = globalThis.document.createElement("label");
          slotCampo.className = "ed-slot";
          slotCampo.innerHTML = `<span class="ed-slot-lbl">${etichetta}${unita ? ` <span class="ed-acc-n">${unita}</span>` : ""} <span class="ed-acc-n">${t2("optional")}</span></span><span class="ed-hint">${t2("entity")}: ${esempio}</span>`;
          const valore = String(modelloRaffreddamento[campo] || "").trim();
          const { field: field2 } = createEntityPickerField(globalThis.document, {
            id: `dm-energy-cooling-${campo}`,
            value: valore,
            placeholder: esempio,
            label: etichetta,
            locale: getLocale(),
            state: statiRaffreddamento[valore]?.state,
            unit: unita,
            onPick: (input) => globalThis.wzPickEntity?.(input),
            /* Fuori dagli impianti: qualunque linguetta sia aperta, il
             * campo scrive al primo livello del modello Energia. */
            onChange: (nuovo) => persistEnergyField(store, "cooling", campo, nuovo, "")
          });
          slotCampo.append(field2);
          raffreddamento.append(slotCampo);
        }
        settings.append(raffreddamento);
      },
      /* Ogni campo scrive dove scrivono gli altri.
       * La bozza presa all'apertura rimetteva a posto i valori che i campi
       * aggiunti dopo (contatori totali, SOC) avevano gia' salvato, e le
       * modifiche non ancora salvate sparivano cambiando sezione. */
      onChange: (group, key, value) => persistEnergyField(store, group, key, value, impiantoAperto()),
      /* La spunta del fotovoltaico (#82). La pagina Energia si rifa' da sola
       * al prossimo pacchetto di stati; la maschera si ridisegna qui, perche'
       * quello che la spunta cambia — le caselle spente sotto di lei — sta in
       * questa maschera e non altrove. */
      onFotovoltaico: async (acceso) => {
        await persistIlFotovoltaico(store, acceso);
        await flushEnergyWrites();
        renderEnergyEditorTab(target);
        mountCurrentEditor("energy", target);
      },
      onSignedChange: (group, signed) => persistSignedSource(store, group, signed, impiantoAperto()),
      /* Dichiarare la sorgente unica spegne le caselle dei due versi: la
       * maschera va ridisegnata dal modello appena salvato, non indovinata. */
      onSignedRerender: async () => {
        await flushEnergyWrites();
        renderEnergyEditorTab(target);
        mountCurrentEditor("energy", target);
        globalThis.dispatchEvent?.(new CustomEvent("dashboardmodern:energy-editor-rendered"));
      },
      initialTab: activeEnergyPanel,
      onTabChange: (tab) => {
        activeEnergyPanel = tab;
      },
      onSave: async ({ actions, save, status }) => {
        actions.dataset.state = "loading";
        save.disabled = true;
        status.textContent = t2("saving");
        const barraViva = () => document.querySelector('[data-editor="energy"] [data-energy-actions]') || target.querySelector("[data-energy-actions]") || actions;
        try {
          await flushEnergyWrites();
          const current = barraViva();
          if (current) {
            current.dataset.state = "success";
            current.querySelector("[data-energy-status]").textContent = t2("energySaved");
          }
        } catch (error) {
          const current = barraViva();
          if (current) {
            current.dataset.state = "error";
            current.querySelector("[data-energy-status]").textContent = `${t2("energySaveFailed")}: ${error.message}`;
          }
        }
      }
    }
  );
}
globalThis.addEventListener?.("dashboardmodern:energy-plant-changed", async () => {
  const trovaMaschera = () => {
    const body2 = globalThis.document?.getElementById?.("ed-body");
    return body2 && body2.dataset.editor === "energy" ? body2 : null;
  };
  if (!trovaMaschera()) return;
  if (energyWriteInFlight()) {
    try {
      await flushEnergyWrites();
    } catch (_error) {
    }
  }
  const body = trovaMaschera();
  if (!body) return;
  renderEnergyEditorTab(body);
  mountCurrentEditor("energy", body);
});
var esc2 = (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
function createEntityField({ id, label, value = "", placeholder = "sensor.entity", domain = "", optional = true } = {}) {
  const domainAttr = domain ? ` data-domain="${esc2(domain)}"` : "";
  const opt = optional ? ` <span class="ed-acc-n">${t2("optional")}</span>` : "";
  return `<label class="ed-slot dm-entity-field" data-entity-field><span class="ed-slot-lbl">${esc2(label)}${opt}</span><span class="ed-form-row"><input id="${esc2(id)}" class="ed-input ed-slot-in mono" value="${esc2(value)}" placeholder="${esc2(placeholder)}"${domainAttr}><button type="button" class="dm-entity-picker" data-entity-target="${esc2(id)}" aria-label="${t2("select")} ${esc2(label)}">🔍</button></span></label>`;
}
function createIconField(id, value = "", category = "") {
  const categoryAttr = category ? ` data-icon-category="${esc2(category)}"` : "";
  return `<span class="ed-form-row dm-icon-field" data-icon-field><input id="${esc2(id)}" class="ed-input ed-icon-input" value="${esc2(value)}"${categoryAttr}><button type="button" class="dm-icon-picker" data-icon-target="${esc2(id)}"${categoryAttr} aria-label="${t2("select")} icon">🎨</button></span>`;
}
var entityField = (id, label, value, placeholder) => createEntityField({ id, label, value, placeholder });
function renderTemperatureEditor(target) {
  const allRooms = store.getSection("rooms");
  const configured = allRooms.filter((room) => room.temp || room.hum);
  const rows = configured.map((room) => {
    const label = String(room.name || "").trim() || String(room.id || "").trim() || pick("Stanza", "Room");
    return `<article class="ed-row dm-temperature-card" data-temperature-room data-room-id="${esc2(room.id)}" data-room-name="${esc2(label)}">
    <div class="dm-temperature-card-icon">${globalThis.cdIconMarkup?.(room.icon || "🌡️", 28) || esc2(room.icon || "🌡️")}</div>
    <div class="ed-row-main"><div class="ed-row-new">${esc2(label)}</div><div class="ed-row-old">${room.floor ? `🏢 ${esc2(room.floor)} · ` : ""}<span class="mono">${esc2(room.temp)}</span>${room.hum ? ` · <span class="mono">${esc2(room.hum)}</span>` : ""}</div></div>
    <button type="button" class="ed-del dm-temperature-edit" data-temperature-edit aria-label="${pick("Modifica", "Edit")}">✏️</button>
    <button type="button" class="ed-del" data-temperature-delete aria-label="${t2("remove")}">🗑️</button>
  </article>`;
  }).join("");
  const options = allRooms.map((room) => `<option value="${esc2(room.id)}" ${room.temp || room.hum ? "disabled" : ""}>${esc2(room.name)}${room.temp || room.hum ? pick(" — configurata", " — configured") : ""}</option>`).join("");
  const empty = pick("Configura prima almeno una stanza nella sezione Stanze.", "Configure at least one room first in the Rooms section.");
  target.innerHTML = `<div class="ed-intro" data-temperature-editor>${pick("Temperatura usa le stanze canoniche: aggiunge i sensori senza creare stanze duplicate.", "Temperature uses canonical rooms: it adds sensors without creating duplicate rooms.")}</div><div class="ed-list" data-temperature-list>${rows || `<div class="ed-empty">${t2("empty")}</div>`}</div>
    ${allRooms.length ? `<form class="ed-form dm-temperature-form" data-temperature-form><div class="ed-sec-title" data-temperature-form-title>＋ ${pick("Aggiungi temperatura", "Add temperature")}</div><label class="ed-slot"><span class="ed-slot-lbl">${pick("Stanza", "Room")}</span><select id="dm-temperature-room" class="ed-input" required><option value="">— ${pick("Seleziona stanza", "Select room")} —</option>${options}</select></label><label class="ed-slot"><span class="ed-slot-lbl">${pick("Simbolo", "Icon")}</span>${createIconField("dm-temperature-icon", "mdi:home", "rooms")}</label><output class="ed-row-old dm-temperature-floor" data-temperature-floor></output>${createEntityField({ id: "ed-pl-temp", label: pick("Entità temperatura", "Temperature entity"), optional: false })}${createEntityField({ id: "dm-humidity-new", label: pick("Entità umidità", "Humidity entity") })}<div class="dm-temperature-actions"><button type="submit" class="ed-btn-add" data-temperature-submit>${t2("add")}</button><button type="button" class="ed-btn-secondary" data-temperature-cancel hidden>${pick("Annulla", "Cancel")}</button></div></form>` : `<div class="ed-empty dm-temperature-no-rooms">${empty}<button type="button" class="ed-btn-add" data-temperature-go-rooms>${pick("Configura stanze", "Configure rooms")}</button></div>`}`;
}
function mountTemperatureEditor(_section, target) {
  globalThis.dispatchEvent?.(new CustomEvent("dashboardmodern:temperature-editor-rendered"));
  mountEntityPickers(target);
  const select = target.querySelector("#dm-temperature-room");
  const form = target.querySelector("[data-temperature-form]");
  let editingId = "";
  let selectedRoomId = "";
  const refreshOptions = () => {
    const configuredIds = new Set(
      store.getSection("rooms").filter((room) => room.temp || room.hum).map((room) => room.id)
    );
    [...select?.options || []].forEach((option) => {
      option.disabled = configuredIds.has(option.value) && option.value !== editingId;
    });
  };
  const selectRoomForAdd = (room) => {
    editingId = "";
    selectedRoomId = room?.id || "";
    if (!select) return;
    refreshOptions();
    select.disabled = false;
    select.value = selectedRoomId;
    const iconInput = target.querySelector("#dm-temperature-icon");
    if (!iconInput.value || iconInput.value === "🌡️") iconInput.value = room?.icon || "🌡️";
    target.querySelector("[data-temperature-floor]").textContent = room?.floor ? `🏢 ${room.floor}` : "";
    target.querySelector("[data-temperature-form-title]").textContent = `＋ ${pick("Aggiungi temperatura", "Add temperature")}`;
    target.querySelector("[data-temperature-submit]").textContent = t2("add");
    target.querySelector("[data-temperature-cancel]").hidden = true;
  };
  const populateEdit = (room) => {
    editingId = room?.id || "";
    selectedRoomId = "";
    if (!select) return;
    refreshOptions();
    select.value = editingId;
    select.disabled = true;
    target.querySelector("#dm-temperature-icon").value = room?.icon || "🌡️";
    target.querySelector("#ed-pl-temp").value = room?.temp || "";
    target.querySelector("#dm-humidity-new").value = room?.hum || "";
    target.querySelector("[data-temperature-floor]").textContent = room?.floor ? `🏢 ${room.floor}` : "";
    target.querySelector("[data-temperature-form-title]").textContent = `${pick("Modifica", "Edit")} ${room.name}`;
    target.querySelector("[data-temperature-submit]").textContent = pick("Salva modifiche", "Save changes");
    target.querySelector("[data-temperature-cancel]").hidden = false;
  };
  refreshOptions();
  select?.addEventListener(
    "change",
    () => selectRoomForAdd(store.getSection("rooms").find((room) => room.id === select.value))
  );
  target.querySelectorAll("[data-temperature-edit]").forEach(
    (button) => button.addEventListener(
      "click",
      () => populateEdit(
        store.getSection("rooms").find((room) => room.id === button.closest("[data-room-id]").dataset.roomId)
      )
    )
  );
  target.querySelector("[data-temperature-cancel]")?.addEventListener("click", () => selectRoomForAdd(null));
  target.querySelectorAll("[data-temperature-delete]").forEach((button) => button.addEventListener("click", async () => {
    const id = button.closest("[data-room-id]").dataset.roomId;
    await store.updateItem("rooms", id, { temp: "", hum: "" });
  }));
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const id = editingId || selectedRoomId;
    const temp = target.querySelector("#ed-pl-temp").value.trim();
    if (!id || !temp.includes(".")) return globalThis.alert?.(t2("required"));
    await store.updateItem("rooms", id, { icon: target.querySelector("#dm-temperature-icon").value.trim() || "🌡️", temp, hum: target.querySelector("#dm-humidity-new").value.trim() });
  });
  target.querySelector("[data-temperature-go-rooms]")?.addEventListener("click", () => globalThis.editorSwitch?.("stanze"));
}
function mountEntityPickers(target) {
  if (!target?.querySelectorAll) return;
  const lightAddEntityIds = /^(?:luce|light)-add-ent$/;
  const explicitLegacyIds = /^(?:ed-(?:pl-(?:temp|ph|cl|pump|heat|light)|irr-(?:ent|rain|weather)|tp-ent|luce-ent|cam-ent)|(?:luce|light)-add-ent|appl-ent-new|ed-avv-ent)$/;
  const inputs = new Set(target.querySelectorAll(
    "[data-entity-input], [data-entity-field] input, input.ed-slot-in[data-ref], input[data-domain]"
  ));
  target.querySelectorAll("input").forEach((input) => {
    const next = input.nextElementSibling;
    if (explicitLegacyIds.test(input.id) || next?.matches?.(".dm-entity-picker, button[onclick*='wzPickEntity']")) {
      inputs.add(input);
    }
  });
  inputs.forEach((input) => {
    attributoSeCambia(input, "data-entity-input", "true");
    if (!input.id) input.id = `dm-entity-${[...target.querySelectorAll("input")].indexOf(input)}`;
    if (lightAddEntityIds.test(input.id)) {
      attributoSeCambia(input, "data-light-add-entity", "");
    }
    let button = input.parentElement?.querySelector?.(`.dm-entity-picker[data-entity-target="${CSS.escape(input.id)}"]`);
    const adjacent = input.nextElementSibling;
    if (!button && adjacent?.matches?.(".dm-entity-picker, button[onclick*='wzPickEntity']")) {
      button = adjacent;
      classeSeCambia(button, "dm-entity-picker", true);
    }
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "dm-entity-picker";
      button.textContent = "🔍";
      input.insertAdjacentElement("afterend", button);
    }
    attributoSeCambia(button, "data-entity-target", input.id);
    if (!button.classList.contains("dm-slot-chip"))
      attributoSeCambia(button, "aria-label", `${t2("select")} entity_id`);
    button.onclick = null;
    if (button.dataset.pickerMounted !== "true") {
      button.dataset.pickerMounted = "true";
      button.addEventListener("click", () => globalThis.wzPickEntity?.(input));
    }
  });
  target.querySelectorAll(".dm-icon-picker[data-icon-target]").forEach((button) => {
    if (button.dataset.pickerMounted === "true") return;
    button.dataset.pickerMounted = "true";
    button.addEventListener("click", () => globalThis.dmIconPicker?.(`#${button.dataset.iconTarget}`, button.dataset.iconCategory || void 0));
  });
}
function renderReportRow(item, index) {
  const fieldToken = String(item.id || index).replace(/[^a-zA-Z0-9_-]/g, "-");
  return `<div class="ed-row dm-report-row" data-report-id="${esc2(item.id)}" data-section="${esc2(item.section || "loads")}">
    <label><input type="checkbox" data-report-toggle ${item.show_in_report !== false ? "checked" : ""}> Report</label>
    <input class="ed-input" data-report-label placeholder="${t2("reportLabel")}" value="${esc2(item.report_label || item.name)}">
    ${createIconField(`dm-report-icon-${fieldToken}`, item.report_icon || reportIconForDevice(item))}
    ${createEntityField({ id: `dm-report-entity-${fieldToken}`, label: t2("reportEntity"), value: reportEntityForDevice(item, globalThis.STATES || {}), optional: false })}
    ${item.category === "manual-report" ? createEntityField({ id: `dm-report-history-${fieldToken}`, label: t2("history"), value: item.history_entity }) : ""}
    <span><button type="button" data-report-up aria-label="${t2("moveUp")}">▲</button><button type="button" data-report-down aria-label="${t2("moveDown")}">▼</button>${item.category === "manual-report" ? `<button type="button" data-report-delete aria-label="${t2("remove")}">🗑️</button>` : ""}</span>
    <input type="hidden" data-report-name value="${esc2(item.name)}"><input type="hidden" data-report-category value="${esc2(item.category)}">
  </div>`;
}
function renderReportEditor(target) {
  const items = [...store.getSection("appliances"), ...store.getSection("loads")].filter((item) => item.category !== "manual-report" || item.show_in_dashboard === false).sort((a, b) => (a.report_order ?? a.order ?? 0) - (b.report_order ?? b.order ?? 0));
  target.innerHTML = `<div class="ed-intro">${t2("reportIntro")}</div><div class="ed-list" data-report-list>${items.map(renderReportRow).join("") || `<div class="ed-empty">${t2("empty")}</div>`}</div>
    <button type="button" class="ed-btn-add" data-report-add>＋ ${t2("addManual")}</button>
    <div class="ed-form" data-report-manual hidden><input class="ed-input" data-manual-name placeholder="${t2("name")}">${createIconField("dm-manual-report-icon")}${createEntityField({ id: "dm-manual-report-entity", label: t2("entity"), optional: false })}${createEntityField({ id: "dm-manual-report-history", label: t2("history") })}<button type="button" class="ed-btn-add" data-manual-confirm>${t2("add")}</button></div>
    <div class="ed-action-bar" data-report-actions data-state="clean"><button type="button" class="ed-save-btn" data-report-save disabled>💾 ${t2("saveReport")}</button><output data-report-status>${t2("saved")}</output></div>`;
}
function mountReportRowControls(row, list, dirty) {
  mountEntityPickers(row);
  row.querySelector("[data-report-up]")?.addEventListener("click", () => {
    const sibling = row.previousElementSibling;
    if (sibling?.matches?.("[data-report-id]")) list.insertBefore(row, sibling);
    dirty();
  });
  row.querySelector("[data-report-down]")?.addEventListener("click", () => {
    const sibling = row.nextElementSibling;
    if (sibling?.matches?.("[data-report-id]")) list.insertBefore(sibling, row);
    dirty();
  });
  row.querySelector("[data-report-delete]")?.addEventListener("click", () => {
    row.remove();
    dirty();
  });
}
function mountReportEditor(_tab, target) {
  const list = target.querySelector("[data-report-list]");
  const save = target.querySelector("[data-report-save]");
  const status = target.querySelector("[data-report-status]");
  const actions = target.querySelector("[data-report-actions]");
  const dirty = () => {
    actions.dataset.state = "dirty";
    save.disabled = false;
    status.textContent = t2("dirty");
  };
  target.oninput = dirty;
  target.onchange = dirty;
  target.querySelectorAll("[data-report-id]").forEach(
    (row) => mountReportRowControls(row, list, dirty)
  );
  target.querySelector("[data-report-add]")?.addEventListener("click", () => {
    target.querySelector("[data-report-manual]").hidden = false;
  });
  target.querySelector("[data-manual-confirm]")?.addEventListener("click", () => {
    const name = target.querySelector("[data-manual-name]").value.trim();
    const entity = target.querySelector("#dm-manual-report-entity").value.trim();
    if (!name || !entity.includes(".")) return globalThis.alert?.(t2("required"));
    const id = `load-manual-${Date.now().toString(36)}`;
    const wrapper = globalThis.document.createElement("div");
    wrapper.innerHTML = renderReportRow({ id, section: "loads", category: "manual-report", name, report_entity: entity, history_entity: target.querySelector("#dm-manual-report-history").value.trim(), report_icon: target.querySelector("#dm-manual-report-icon").value.trim(), show_in_dashboard: false }, list.querySelectorAll("[data-report-id]").length);
    const added = wrapper.firstElementChild;
    list.querySelector(".ed-empty")?.remove();
    list.append(added);
    mountReportRowControls(added, list, dirty);
    dirty();
  });
  save?.addEventListener("click", async () => {
    const before = store.getState();
    actions.dataset.state = "loading";
    save.disabled = true;
    status.textContent = t2("saving");
    const draft = [...list.querySelectorAll("[data-report-id]")].map((rowElement, report_order) => ({
      id: rowElement.dataset.reportId,
      section: rowElement.dataset.section,
      category: rowElement.querySelector("[data-report-category]").value,
      name: rowElement.querySelector("[data-report-name]").value,
      show_in_report: rowElement.querySelector("[data-report-toggle]").checked,
      report_label: rowElement.querySelector("[data-report-label]").value.trim(),
      report_icon: rowElement.querySelector("[data-icon-field] input").value.trim(),
      report_entity: rowElement.querySelectorAll("[data-entity-field] input")[0]?.value || "",
      history_entity: rowElement.querySelectorAll("[data-entity-field] input")[1]?.value || "",
      report_order
    }));
    try {
      await store.saveReport(draft);
      const currentActions = target.querySelector("[data-report-actions]");
      currentActions.dataset.state = "success";
      target.querySelector("[data-report-status]").textContent = t2("saved");
    } catch (error) {
      globalThis.console?.error?.("[Report] rollback", error, before);
      renderReportEditor(target);
      mountReportEditor("report", target);
      const rolled = target.querySelector("[data-report-actions]");
      rolled.dataset.state = "error";
      target.querySelector("[data-report-status]").textContent = `Error: ${error.message}`;
    }
  });
  mountEntityPickers(target);
  const entityInputs = target.querySelectorAll("[data-entity-field] input").length;
  const pickers = target.querySelectorAll("[data-entity-field] .dm-entity-picker").length;
  if (entityInputs !== pickers) throw new Error(`Entity picker invariant failed: ${entityInputs} inputs / ${pickers} pickers`);
}
function tempoDiAvvio() {
  try {
    const veloVia = globalThis.__DASHBOARDMODERN_VELO_VIA__;
    const casa = `${import.meta.url.split("/legacy/")[0]}/`;
    const finiteEntro = (fine) => veloVia ? fine <= veloVia : true;
    const fini = performance.getEntriesByType("resource").filter((risorsa) => risorsa.name.startsWith(casa)).map((risorsa) => risorsa.responseEnd || 0).filter(finiteEntro);
    const documento = performance.getEntriesByType("navigation")[0]?.responseEnd || 0;
    if (documento && finiteEntro(documento)) fini.push(documento);
    const s = (v) => `${(v / 1e3).toFixed(1)} s`;
    const ultimo = fini.length ? Math.max(...fini) : 0;
    if (!veloVia) return ultimo ? `ultimo file a ${s(ultimo)} — velo non misurato` : "?";
    return `velo via a ${s(veloVia)} · ultimo file a ${s(ultimo)} · ${s(Math.max(0, veloVia - ultimo))} dopo la rete`;
  } catch (_) {
    return "?";
  }
}
function pesoScaricato() {
  try {
    const casa = `${import.meta.url.split("/legacy/")[0]}/`;
    const nostre = performance.getEntriesByType("resource").filter((risorsa) => risorsa.name.startsWith(casa));
    if (!nostre.length) return "?";
    const somma = (campo) => nostre.reduce((tot, r) => tot + (r[campo] || 0), 0);
    const dalFilo = somma("transferSize");
    const codificato = somma("encodedBodySize");
    const disteso = somma("decodedBodySize");
    if (!disteso) return "?";
    const mb = (v) => `${(v / 1048576).toFixed(1)} MB`;
    const come = !codificato ? "peso codificato non disponibile" : codificato / disteso < 0.9 ? "compressi" : "non compressi";
    return dalFilo ? `${mb(dalFilo)} di ${mb(disteso)} — ${come}` : `${mb(disteso)} dalla cache — ${come}`;
  } catch (_) {
    return "?";
  }
}
async function chiediComeArrivano(target) {
  const nodo = target.querySelector('[data-dm-voce="Transfer"]');
  if (!nodo) return;
  try {
    const casa = `${import.meta.url.split("/legacy/")[0]}/`;
    const risposta = await fetch(`${casa}panel.js`, { cache: "reload" });
    if (!risposta.ok) return;
    const come = risposta.headers.get("content-encoding");
    nodo.textContent = `${nodo.textContent.replace(/ — (compressi|non compressi|peso codificato non disponibile)$/, "")} · servito ${come || "in chiaro"}`;
  } catch (_) {
  }
}
function renderDiagnostics(target) {
  const rows = {
    "Integration version": BUILD_INFO.integrationVersion,
    "Dashboard version": globalThis.DASHBOARD_VERSION || BUILD_INFO.dashboardVersion,
    "Module version": MODULES_VERSION,
    "Schema version": store.getState().schema_version,
    "HTML URL": globalThis.location?.href || "",
    "modules-entry.js URL": import.meta.url,
    "Static asset hash": location.pathname.match(/dashboardmodern_static\/([^/]+)/)?.[1] || BUILD_INFO.assetHash,
    [t2("languageVariant")]: `${document.documentElement.lang || "?"} / ${location.pathname.split("/").pop()}`,
    [t2("activeRenderer")]: document.querySelector(".ed-tab.active")?.dataset?.tab || "diagnostics",
    "Git commit": BUILD_INFO.commit,
    "Build date": BUILD_INFO.date,
    /* Da dove sono arrivate le parti della plancia.
     *
     * Impacchettata sono tre file; sciolta sono centosettantanove, ed e' la
     * differenza che si sente al primo avvio. Il pacchetto ha un ripiego: se
     * manca, la plancia parte lo stesso dai sorgenti — e allora e' bene poterlo
     * vedere a colpo d'occhio invece di indovinarlo dal cronometro. */
    Modules: globalThis.__DASHBOARDMODERN_IMPACCHETTATA__ ? "impacchettati (3 file)" : "sciolti (179 file)",
    Transfer: pesoScaricato(),
    Boot: tempoDiAvvio()
  };
  target.innerHTML = `<div class="ed-sec-title">🩺 ${t2("diagnostics")}</div><div class="ed-list">${Object.entries(rows).map(([key, value]) => `<div class="ed-row"><div class="ed-row-main"><div class="ed-row-new">${esc2(key)}</div><div class="ed-row-old mono" data-dm-voce="${esc2(key)}">${esc2(value)}</div></div></div>`).join("")}</div>`;
  target.dataset.runtimeDiagnostics = "true";
  chiediComeArrivano(target);
}
var EDITOR_TAB_ALIASES = Object.freeze({
  sez0: "home",
  sez1: "energy",
  sez2: "ev",
  sez3: "solar",
  sez4: "security",
  sez6: "server",
  sez7: "temperature",
  sez8: "actions",
  sez9: "climate",
  load: "loads",
  runtime: "diagnostics"
});
var resolveEditorTab = (tab) => EDITOR_TAB_ALIASES[tab] || tab;
var EDITOR_REGISTRY = Object.freeze({
  energy: { render: renderEnergyEditorTab, mount: mountCurrentEditor, visibilityKey: "energy" },
  loads: { render: mountLoadsEditor, mount: mountCurrentEditor, visibilityKey: "energy" },
  report: { render: renderReportEditor, mount: mountReportEditor, visibilityKey: "energy" },
  temperature: { render: renderTemperatureEditor, mount: mountTemperatureEditor, visibilityKey: "temp" },
  diagnostics: { render: renderDiagnostics, mount: mountCurrentEditor, visibilityKey: null },
  /* Le prese. La scheda la disegna il modulo che tiene l'elenco: e' lui che sa
   * cosa c'e' dentro, e un secondo posto che lo disegna sarebbe un secondo
   * padrone del formato. */
  prese: { render: renderPreseEditor, mount: mountCurrentEditor, visibilityKey: "prese" }
});
function dispatchEditorTab(tab, target, registry = EDITOR_REGISTRY) {
  const resolved2 = resolveEditorTab(tab);
  const descriptor = registry[resolved2];
  if (!descriptor || !target) return false;
  globalThis.document?.querySelectorAll?.(".ed-tab").forEach((button) => button.classList.toggle("active", button.dataset.tab === tab));
  descriptor.render(target);
  descriptor.mount?.(resolved2, target);
  target.dataset.renderer = resolved2;
  return true;
}
function renderEditorTab(tab, target = globalThis.document?.getElementById?.("ed-body")) {
  return dispatchEditorTab(tab, target);
}
function registerEditorTabs(root3 = globalThis.document) {
  const tabs = root3?.querySelector?.(".ed-tabs");
  if (!tabs) return;
  if (!tabs.querySelector('[data-tab="prese"]')) {
    const prese = root3.createElement("button");
    prese.type = "button";
    prese.className = "ed-tab";
    prese.dataset.tab = "prese";
    prese.textContent = "🔌 Prese";
    prese.addEventListener("click", () => globalThis.editorSwitch?.("prese"));
    const luci = tabs.querySelector('[data-tab="luci"]');
    if (luci) luci.after(prese);
    else tabs.append(prese);
  }
  if (tabs.querySelector('[data-tab="runtime"]')) return;
  const button = root3.createElement("button");
  button.type = "button";
  button.className = "ed-tab";
  button.dataset.tab = "runtime";
  button.textContent = "🩺 Runtime";
  button.addEventListener("click", () => renderEditorTab("runtime"));
  tabs.append(button);
}
function mountCurrentEditor(section2, target = globalThis.document?.getElementById?.("ed-body")) {
  if (!target) return;
  mountEntityPickers(target);
  globalThis.cdFillRoomSelects?.();
  target.querySelectorAll?.("details.ed-acc").forEach((details) => details.dataset.editorMounted = "true");
  target.dataset.mountedSection = section2 || "";
  globalThis.dispatchEvent?.(new CustomEvent("dashboardmodern:editor-rendered", { detail: { section: section2 } }));
}
function renderLoadsPanel(target) {
  if (globalThis.__DM_20260817B__ !== true) return false;
  if (typeof globalThis.dmRenderEnergyLoadsEditor !== "function") return false;
  return globalThis.dmRenderEnergyLoadsEditor(target) === true;
}
function mountLoadsEditor(target, editId = "") {
  const loads = store.getSection("loads");
  const appliances2 = store.getSection("appliances");
  const current = loads.find((item) => item.id === editId) || {};
  const cards = (items, readOnly = false) => items.map((item) => `<div class="ed-row" data-load-id="${esc2(item.id)}"><div class="ed-row-main"><div class="ed-row-new">${esc2(item.emoji_icon || item.icon || "🔌")} ${esc2(item.name || t2("newLoad"))}</div><div class="ed-row-old">${esc2(item.category || "secondary")}</div></div>${readOnly ? "" : `<button class="ed-del" data-edit-load="${esc2(item.id)}" title="${t2("editLoad")}">✏️</button><button class="ed-del" data-delete-load="${esc2(item.id)}" title="${t2("remove")}">🗑️</button>`}</div>`).join("") || `<div class="ed-empty">${t2("noLoads")}</div>`;
  target.innerHTML = `<div class="ed-intro">${t2("loadsIntro")}</div><details class="ed-acc" open><summary class="ed-acc-head">A. ${t2("appliances")} <span class="ed-acc-n">${appliances2.length}</span></summary><div class="ed-acc-body">${cards(appliances2, true)}</div></details>
    <details class="ed-acc" open><summary class="ed-acc-head">B. ${t2("secondaryLoads")} <span class="ed-acc-n">${loads.filter((x) => x.category !== "manual-report").length}</span></summary><div class="ed-acc-body">${cards(loads.filter((x) => x.category !== "manual-report"))}</div></details>
    <div class="ed-form" data-load-form><div class="ed-sec-title">${editId ? t2("editLoad") : t2("newLoad")}</div><div class="ed-form-row"><input id="dm-load-name" class="ed-input" placeholder="${t2("name")}" value="${esc2(current.name)}"><input id="dm-load-icon" class="ed-input ed-icon-input" placeholder="🔌 / mdi:power-plug" value="${esc2(current.emoji_icon || current.icon)}"></div><div class="ed-form-row"><select id="dm-load-room" class="ed-input">${globalThis.cdRoomOptions?.(current.room_id) || ""}</select></div>${entityField("dm-load-power", t2("powerEntity"), current.power_entity, "sensor.load_power")}${entityField("dm-load-day", t2("dailyEnergy"), current.daily_energy_entity)}${entityField("dm-load-month", t2("monthlyEnergy"), current.monthly_energy_entity)}${entityField("dm-load-total", t2("totalEnergy"), current.total_energy_entity)}${entityField("dm-load-history", t2("history"), current.history_entity)}${entityField("dm-load-state", t2("state"), current.state_entity)}${entityField("dm-load-control", t2("control"), current.control_entity, "switch.load")}<label class="ed-intro"><input id="dm-load-report" type="checkbox" ${current.show_in_report !== false ? "checked" : ""}> ${t2("visibleReport")}</label><label class="ed-intro"><input id="dm-load-dashboard" type="checkbox" ${current.show_in_dashboard !== false ? "checked" : ""}> ${t2("visibleDashboard")}</label><button class="ed-btn-add" data-save-load>💾 ${editId ? t2("saveChanges") : t2("addLoad")}</button></div>`;
  target.querySelectorAll?.("[data-edit-load]").forEach((button) => button.addEventListener("click", () => mountLoadsEditor(target, button.dataset.editLoad)));
  target.querySelectorAll?.("[data-delete-load]").forEach((button) => button.addEventListener("click", async () => {
    try {
      await store.removeItem("loads", button.dataset.deleteLoad);
    } catch (error) {
      globalThis.alert?.(error.message);
    }
  }));
  target.querySelector?.("[data-save-load]")?.addEventListener("click", async () => {
    const value = (id) => target.querySelector(`#${id}`)?.value?.trim() || "";
    const item = { name: value("dm-load-name"), icon: value("dm-load-icon"), category: current.category && current.category !== "manual-report" ? current.category : "secondary", room_id: value("dm-load-room"), power_entity: value("dm-load-power"), daily_energy_entity: value("dm-load-day"), monthly_energy_entity: value("dm-load-month"), total_energy_entity: value("dm-load-total"), history_entity: value("dm-load-history"), state_entity: value("dm-load-state"), control_entity: value("dm-load-control"), show_in_report: !!target.querySelector("#dm-load-report")?.checked, show_in_dashboard: !!target.querySelector("#dm-load-dashboard")?.checked, order: current.order ?? loads.length };
    if (!item.name) return globalThis.alert?.(t2("loadNameRequired"));
    try {
      await (editId ? store.updateItem("loads", editId, item) : store.addItem("loads", item));
    } catch (error) {
      globalThis.alert?.(error.message);
    }
  });
}
var DashboardModernModules = Object.freeze({
  version: MODULES_VERSION,
  /* La porta della chat di assistenza, per chi la vuole aprire da fuori — il
   * widget in Home, una scorciatoia, le fotografie della galleria. Il modulo
   * si installa da se': questa e' la maniglia, non l'interruttore. */
  apriAssistenza: apri,
  data: DATI_DEI_MODULI,
  telecamere: TELECAMERE_DEI_MODULI,
  evcc: EVCC_DEI_MODULI,
  store,
  EDITOR_REGISTRY,
  renderEditorTab,
  dispatchEditorTab,
  resolveEditorTab,
  registerEditorTabs,
  hydrateCanonicalRuntime,
  diagnostics: Object.freeze({ BUILD_INFO, MODULES_VERSION, SCHEMA_VERSION, htmlUrl: globalThis.location?.href, modulesUrl: import.meta.url }),
  render: Object.freeze({ createEnergyReportRows, createRenderCoordinator, createEntityField, loadPopupMetrics, mountCurrentEditor, mountEntityPickers, mountLoadsEditor, mountReportEditor, renderEnergyEditorTab, renderReportEditor, renderDeviceCard, renderEnergyEditor })
});
globalThis.DashboardModernModules = DashboardModernModules;
hydrateCanonicalRuntime();
var modules_entry_default = DashboardModernModules;
export {
  EDITOR_REGISTRY,
  EDITOR_TAB_ALIASES,
  MODULES_VERSION,
  chiediComeArrivano,
  createEntityField,
  modules_entry_default as default,
  dispatchEditorTab,
  hydrateCanonicalRuntime,
  mountCurrentEditor,
  mountEntityPickers,
  mountTemperatureEditor,
  pesoScaricato,
  registerEditorTabs,
  renderEditorTab,
  renderReportRow,
  renderTemperatureEditor,
  resolveEditorTab,
  tempoDiAvvio
};
