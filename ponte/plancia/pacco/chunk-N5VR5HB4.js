import {
  DashboardStore,
  createApplianceViewModel,
  eIlModoIntelligente,
  go2rtcRaggiungibile,
  iModiDiEvcc,
  iValoriDelSempre,
  ilModoAcceso,
  ilSempreEInVigore,
  ilValoreDelSempreAcceso,
  laFilaDelSempreServe,
  stradaAppenaCaduta
} from "./chunk-EXX3R7GY.js";
import {
  canonicalReportDevices,
  capacitaDellaTelecamera,
  daProvare,
  diagnosi,
  runSteps,
  siSveglia,
  stepReporter,
  strategieDellaTelecamera,
  vaDiretta
} from "./chunk-XAI5XV4G.js";
import {
  IMPIANTO_SCELTO_KEY,
  getDeviceDisplayName,
  getDeviceVisual,
  normalizeDevice,
  plantAt
} from "./chunk-JWLDS76N.js";

// src/legacy/dashboard-data.js
function stableRoomId(room, index = 0) {
  if (room?.id || room?.room_id) return String(room.id || room.room_id);
  const slug = String(room?.name || `room-${index + 1}`).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `room-${slug || index + 1}`;
}
function normalizeRooms(input = []) {
  const used = /* @__PURE__ */ new Set();
  return (Array.isArray(input) ? input : []).filter(Boolean).map((room, index) => {
    let id = stableRoomId(room, index);
    while (used.has(id)) id = `${id}-${index + 1}`;
    used.add(id);
    return { ...room, id };
  });
}
function isConfiguredRoom(room) {
  const name = String(room?.name || "").trim();
  if (!name || /^(other|altro|generic|generico|undefined)$/i.test(name)) return false;
  return !/^room[_-][a-z0-9]{5,}$/i.test(name);
}
function applianceRoomId(appliance, rooms) {
  const explicit = appliance?.room_id || appliance?.roomId;
  if (explicit && rooms.some((room) => room.id === String(explicit))) return String(explicit);
  const legacy = String(appliance?.room || "");
  return rooms.find((room) => room.name === legacy)?.id || "";
}
function applianceGroups(appliances = [], roomInput = []) {
  const rooms = normalizeRooms(roomInput);
  const groups = rooms.map((room) => ({
    room,
    appliances: appliances.filter((item) => applianceRoomId(item, rooms) === room.id)
  })).filter((group) => group.appliances.length);
  const unassigned = appliances.filter((item) => !applianceRoomId(item, rooms));
  return { rooms, all: appliances.slice(), groups, unassigned };
}
function applianceName(appliance = {}, states = {}, fallback = "Appliance") {
  const name = getDeviceDisplayName(
    appliance,
    states,
    fallback === "Elettrodomestico" ? "it" : "en"
  );
  return /^(Device|Dispositivo)$/.test(name) ? fallback : name;
}
function applianceMedia(appliance = {}) {
  if (appliance.visual_type && appliance.visual_key)
    return { kind: appliance.visual_type, value: appliance.visual_key };
  return getDeviceVisual({ section: "appliances", ...appliance });
}
function applianceEnergyReport(appliances = [], states = {}, rooms = []) {
  const normalizedRooms = normalizeRooms(rooms);
  return appliances.map((appliance) => {
    const view = createApplianceViewModel(appliance, states, normalizedRooms);
    const entries = [
      appliance.power,
      appliance.power_entity,
      appliance.energy,
      appliance.energy_today
    ].concat(appliance.entities || []).map((entry) => typeof entry === "string" ? entry : entry?.entity).filter(Boolean);
    let power = null;
    let energy = null;
    for (const entity of entries) {
      const state = states[entity];
      const value = Number(state?.state);
      const unit = String(state?.attributes?.unit_of_measurement || "").toLowerCase();
      if (!Number.isFinite(value)) continue;
      if (unit === "w" || unit === "kw")
        power = { entity, value: unit === "kw" ? value * 1e3 : value, unit: "W" };
      if (unit === "wh" || unit === "kwh")
        energy = { entity, value: unit === "wh" ? value / 1e3 : value, unit: "kWh" };
    }
    const roomId = applianceRoomId(appliance, normalizedRooms);
    return {
      appliance,
      name: view.name,
      room: view.room || normalizedRooms.find((room) => room.id === roomId) || null,
      power,
      energy,
      state: { state: view.mode, watts: view.watts, label: view.label },
      badge: view.badge,
      action: view.action,
      historyEntity: view.historyEntity
    };
  });
}
function applianceEntities(appliance, keys = []) {
  return [
    ...keys.map((key) => appliance?.[key]),
    ...Array.isArray(appliance?.entities) ? appliance.entities : []
  ].map((entry) => typeof entry === "string" ? entry : entry?.entity).filter(Boolean);
}
function controllableEntity(appliance) {
  const candidates = applianceEntities(appliance, [
    "control_entity",
    "switch_entity",
    "switch",
    "light",
    "fan"
  ]);
  return candidates.find((entity) => /^(switch|light|input_boolean|fan)\.[a-z0-9_]+$/i.test(entity)) || "";
}
function applianceState(appliance, states = {}) {
  const model = createApplianceViewModel(appliance, states);
  return { state: model.mode, watts: model.watts };
}
function normalizeCamera(camera = {}, index = 0) {
  const entity = String(camera.entity || camera.camera_entity || camera.cam || "").trim();
  const stream = String(camera.stream || camera.stream_url || camera.url || "").trim();
  return {
    ...camera,
    id: String(camera.id || `camera-${index + 1}`),
    name: String(camera.name || entity || `camera-${index + 1}`),
    entity,
    stream,
    room_id: String(camera.room_id || camera.roomId || "")
  };
}
function normalizeCameras(input = []) {
  return (Array.isArray(input) ? input : []).map(normalizeCamera);
}
function saveCamera(input, camera, editIndex = null) {
  const cameras = normalizeCameras(input);
  const normalized = normalizeCamera(camera, editIndex ?? cameras.length);
  if (editIndex == null) cameras.push(normalized);
  else if (editIndex >= 0 && editIndex < cameras.length)
    cameras[editIndex] = { ...normalized, id: camera.id || cameras[editIndex].id };
  return cameras;
}
function removeCamera(input, index) {
  return normalizeCameras(input).filter((_camera, cameraIndex) => cameraIndex !== index);
}

// legacy/nucleo-dei-moduli.js
var store = new DashboardStore({
  sync: async () => {
    globalThis.cdMarkDirty?.();
    return globalThis.cdSyncPush?.();
  },
  onStatus: (status) => globalThis.dispatchEvent?.(new CustomEvent("dashboardmodern:status", { detail: status }))
});
try {
  store.migrate();
} catch (error) {
  globalThis.console?.error?.("[DashboardModern] migrazione dello stato non riuscita", error);
}
store.installLegacyWriteBridge();
var applyRuntimeProjection = () => globalThis.cdApplyCanonicalOverrides?.(store.getSection("entityOverrides"));
applyRuntimeProjection();
store.subscribe((change) => {
  if (change.status === "optimistic" || change.status === "rollback") applyRuntimeProjection();
});
var impiantoAperto = () => String(globalThis.localStorage?.getItem(IMPIANTO_SCELTO_KEY) ?? "").trim();
var reportDelPiano = (appliances, loads, states) => canonicalReportDevices(
  appliances,
  loads,
  states,
  {
    ...plantAt(store.getSection("energy") || {}, impiantoAperto()),
    stanze: store.getSection("rooms") || []
  }
);
function strategieDellaTelecameraDiCasa(cam = {}, stato = {}, opzioni = {}) {
  const entity = String(cam?.entity ?? "").trim();
  return strategieDellaTelecamera(cam, stato, {
    capacita: capacitaDellaTelecamera(entity),
    go2rtcRaggiungibile: go2rtcRaggiungibile(),
    diretta: vaDiretta(entity),
    appenaCaduta: stradaAppenaCaduta(entity),
    ...opzioni
  });
}
var DATI_DEI_MODULI = Object.freeze({
  canonicalReportDevices: reportDelPiano,
  getDeviceDisplayName,
  getDeviceVisual,
  normalizeDevice,
  stableRoomId,
  normalizeRooms,
  isConfiguredRoom,
  applianceRoomId,
  applianceGroups,
  applianceEnergyReport,
  applianceMedia,
  applianceName,
  applianceState,
  controllableEntity,
  normalizeCamera,
  normalizeCameras,
  saveCamera,
  removeCamera
});
var TELECAMERE_DEI_MODULI = Object.freeze({
  strategieDellaTelecamera: strategieDellaTelecameraDiCasa,
  daProvare,
  diagnosi,
  siSveglia
});
var EVCC_DEI_MODULI = Object.freeze({
  iModiDiEvcc,
  ilModoAcceso,
  eIlModoIntelligente,
  iValoriDelSempre,
  ilSempreEInVigore,
  ilValoreDelSempreAcceso,
  laFilaDelSempreServe
});
var canonicalRuntimeHydrated = false;
function hydrateCanonicalRuntime() {
  if (canonicalRuntimeHydrated) return false;
  if (!globalThis.__DASHBOARDMODERN_LEGACY_READY__ || globalThis.document?.readyState === "loading") {
    globalThis.addEventListener?.("dashboardmodern:legacy-ready", hydrateCanonicalRuntime, {
      once: true
    });
    return false;
  }
  canonicalRuntimeHydrated = true;
  runSteps(
    [
      ["applyRuntimeProjection", () => applyRuntimeProjection()],
      ["cdRebuildReportDevices", () => globalThis.cdRebuildReportDevices?.()],
      ["buildReportSelect", () => globalThis.buildReportSelect?.()],
      ["cdApplyNavVis", () => globalThis.cdApplyNavVis?.()],
      ["renderAppliances", () => globalThis.renderAppliances?.()],
      ["renderApplianceSection", () => globalThis.renderApplianceSection?.(true)],
      ["buildDeviceCards", () => globalThis.buildDeviceCards?.()],
      ["render", () => globalThis.render?.()]
    ],
    { onError: stepReporter(globalThis.console, "avvio") }
  );
  return true;
}

export {
  store,
  impiantoAperto,
  DATI_DEI_MODULI,
  TELECAMERE_DEI_MODULI,
  EVCC_DEI_MODULI,
  hydrateCanonicalRuntime
};
