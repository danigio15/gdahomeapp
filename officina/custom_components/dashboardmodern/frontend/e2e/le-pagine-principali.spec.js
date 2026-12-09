/* Le pagine principali in una casa d'esempio: Home, Luci, Clima ed Energia,
 * sul computer e sul telefono, chiaro e scuro. Controlla che nessuna si
 * rompa e, con DM_FOTO, le fotografa: i render dell'aspetto di oggi. La casa
 * e' finta e coi nomi generici. */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const STANZE = [
  { id: "salone", nome: "Salone", icona: "mdi:sofa", t: 21.4, h: 48 },
  { id: "cucina", nome: "Cucina", icona: "mdi:stove", t: 22.1, h: 55 },
  { id: "camera", nome: "Camera", icona: "mdi:bed-king-outline", t: 19.8, h: 51 },
  { id: "bagno", nome: "Bagno", icona: "mdi:shower", t: 23.0, h: 62 },
];
const LUCI = [
  { id: "lampadario", nome: "Lampadario", stanza: "salone", on: true, b: 200 },
  { id: "led_tv", nome: "Led TV", stanza: "salone", on: true, b: 90 },
  { id: "cucina", nome: "Cucina", stanza: "cucina", on: true, b: 255 },
  { id: "comodino", nome: "Comodino", stanza: "camera", on: false },
  { id: "specchio", nome: "Specchio", stanza: "bagno", on: false },
  { id: "ingresso", nome: "Ingresso", stanza: "salone", on: false },
];

const s = (entity_id, state, attributes = {}) => ({ entity_id, state: String(state), attributes });
const W = { unit_of_measurement: "W", device_class: "power", state_class: "measurement" };

const STATI = [
  ...STANZE.flatMap((r) => [
    s(`sensor.${r.id}_temperatura`, r.t, {
      unit_of_measurement: "°C",
      device_class: "temperature",
    }),
    s(`sensor.${r.id}_umidita`, r.h, { unit_of_measurement: "%", device_class: "humidity" }),
  ]),
  ...LUCI.map((l) =>
    s(`light.${l.id}`, l.on ? "on" : "off", {
      friendly_name: l.nome,
      supported_color_modes: ["brightness"],
      color_mode: l.on ? "brightness" : null,
      brightness: l.on ? l.b : null,
    }),
  ),
  s("climate.salone", "heat", {
    friendly_name: "Salone",
    hvac_modes: ["off", "heat", "cool", "auto"],
    hvac_action: "heating",
    current_temperature: 21.4,
    temperature: 22,
    min_temp: 7,
    max_temp: 30,
  }),
  s("climate.camera", "off", {
    friendly_name: "Camera",
    hvac_modes: ["off", "heat", "cool", "auto"],
    hvac_action: "off",
    current_temperature: 19.8,
    temperature: 20,
    min_temp: 7,
    max_temp: 30,
  }),
  s("cover.salone", "open", { friendly_name: "Tapparella Salone", current_position: 100 }),
  s("cover.camera", "closed", { friendly_name: "Tapparella Camera", current_position: 0 }),
  s("sensor.casa_potenza", 1840, W),
  s("switch.lavatrice", "on", { friendly_name: "Lavatrice" }),
  s("sensor.lavatrice_potenza", 410, W),
  s("switch.forno", "off", { friendly_name: "Forno" }),
  s("alarm_control_panel.casa", "disarmed", {
    friendly_name: "Centrale",
    supported_features: 7,
    code_format: "number",
  }),
  s("binary_sensor.porta_ingresso", "off", {
    friendly_name: "Porta ingresso",
    device_class: "door",
  }),
  s("sensor.fv_potenza", 2650, W),
  s("sensor.rete_potenza", -810, W),
  /* «weather.home» e' quello che la plancia cerca da sola: il meteo
   * nella testata della Home, come in una casa vera. */
  s("weather.home", "partlycloudy", {
    friendly_name: "Casa",
    temperature: 14,
    humidity: 60,
    wind_speed: 12,
    temperature_unit: "°C",
  }),
];

const SEME = {
  schema_version: 4,
  sections: {
    rooms: STANZE.map((r) => ({
      id: `room-${r.id}`,
      name: r.nome,
      icon: r.icona,
      temp: `sensor.${r.id}_temperatura`,
      hum: `sensor.${r.id}_umidita`,
    })),
    cameras: [],
    appliances: [
      {
        id: "appliance-lavatrice",
        name: "Lavatrice",
        device_type: "lavatrice",
        visual_key: "lavatrice",
        room_id: "room-bagno",
        control_entity: "switch.lavatrice",
        power_entity: "sensor.lavatrice_potenza",
        entities: ["switch.lavatrice", "sensor.lavatrice_potenza"],
      },
      {
        id: "appliance-forno",
        name: "Forno",
        device_type: "forno",
        visual_key: "forno",
        room_id: "room-cucina",
        control_entity: "switch.forno",
        entities: ["switch.forno"],
      },
    ],
    loads: [],
    lights: LUCI.map((l) => ({
      id: `light-${l.id}`,
      name: l.nome,
      entities: [`light.${l.id}`],
      room_id: `room-${l.stanza}`,
    })),
    climate: [
      { id: "c1", name: "Salone", entity: "climate.salone", room: "room-salone", type: "clima" },
      { id: "c2", name: "Camera", entity: "climate.camera", room: "room-camera", type: "clima" },
    ],
    ev: [],
    covers: [
      { id: "cv1", name: "Tapparella Salone", entity: "cover.salone", room_id: "room-salone" },
      { id: "cv2", name: "Tapparella Camera", entity: "cover.camera", room_id: "room-camera" },
    ],
    pool: {},
    irrigation: { zones: [] },
    energy: {
      house: { power: "sensor.casa_potenza" },
      solar: { power: "sensor.fv_potenza" },
      grid: { power: "sensor.rete_potenza" },
    },
    entityOverrides: { "dm.security_centrale_allarme": "alarm_control_panel.casa" },
  },
  visibility: {
    home: true,
    luci: true,
    clima: true,
    energy: true,
    tapparelle: true,
    appliances: true,
    security: true,
  },
};

const PAGINE = [
  { tab: "home", nome: "home" },
  { tab: "luci", nome: "luci" },
  { tab: "clima", nome: "clima" },
  { tab: "energy", nome: "energia" },
  { tab: "stanze", nome: "stanze" },
  { tab: "temp", nome: "temperatura" },
  { tab: "tapparelle", nome: "finestre" },
  { tab: "appliances-main", nome: "elettrodomestici" },
  { tab: "security", nome: "sicurezza" },
  { tab: "config", nome: "impostazioni" },
];
/* L'aspetto da provare (vuoto: quello di serie, «tenue»; «classico»: la
 * plancia di prima). */
const ASPETTO = process.env.DM_ASPETTO || "";

for (const tema of ["light", "dark"]) {
  test(`il nuovo aspetto: le pagine principali (${tema})`, async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: tema });
    await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
    await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
    await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
    await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
    await page.evaluate(
      ({ stati, tema, aspetto }) => {
        document.documentElement.setAttribute("data-theme", tema);
        if (aspetto)
          window.dispatchEvent(new CustomEvent("dashboardmodern:aspetto", { detail: { aspetto } }));
        const raw = window.eval("typeof _RAW_STATES !== 'undefined' ? _RAW_STATES : null");
        const st = window.eval("typeof STATES !== 'undefined' ? STATES : null");
        for (const v of stati) {
          if (raw) raw[v.entity_id] = structuredClone(v);
          if (st) st[v.entity_id] = structuredClone(v);
        }
        window.__HASS__ = {
          states: Object.fromEntries(stati.map((v) => [v.entity_id, v])),
        };
        window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
      },
      { stati: STATI, tema, aspetto: ASPETTO },
    );
    for (const pagina of PAGINE) {
      const linguetta = page.locator(`nav.tabs .tab[data-tab="${pagina.tab}"]`).first();
      if (!(await linguetta.count())) continue;
      await linguetta.dispatchEvent("click");
      await page.waitForTimeout(1500);
      await expect(page.locator("body")).toBeVisible();
      if (process.env.DM_FOTO)
        await page.screenshot({
          path: `${process.env.DM_FOTO}/${ASPETTO || "oggi"}-${pagina.nome}-${testInfo.project.name}-${tema}.png`,
        });
    }
  });
}
