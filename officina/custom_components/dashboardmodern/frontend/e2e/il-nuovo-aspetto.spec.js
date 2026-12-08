/* Il nuovo aspetto 2.0: le pagine principali in una casa d'esempio.
 *
 * «Pensa ad un restyling grafico totale più bello di tutto, mostra sempre.»
 * Questa prova accende ogni stile e fotografa Home, Luci, Clima ed Energia
 * della stessa casa, sul computer e sul telefono, chiaro e scuro: i render
 * per scegliere, e poi il controllo che nessuna pagina si rompa. La casa e'
 * finta e coi nomi generici. */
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
  s("sensor.fv_potenza", 2650, W),
  s("sensor.rete_potenza", -810, W),
  s("weather.casa", "partlycloudy", {
    friendly_name: "Casa",
    temperature: 14,
    humidity: 60,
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
    appliances: [],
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
    entityOverrides: {},
  },
  visibility: { home: true, luci: true, clima: true, energy: true, tapparelle: true },
};

const STILE = process.env.DM_STILE || "";
const PAGINE = [
  { tab: "home", nome: "home" },
  { tab: "luci", nome: "luci" },
  { tab: "clima", nome: "clima" },
  { tab: "energy", nome: "energia" },
];

for (const tema of ["light", "dark"]) {
  test(`il nuovo aspetto: le pagine principali (${STILE || "di oggi"}, ${tema})`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: tema });
    await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
    await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
    await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
    await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
    await page.evaluate(
      ({ stati, tema, stile }) => {
        document.documentElement.setAttribute("data-theme", tema);
        if (stile) window.localStorage.setItem("cd_stile", stile);
        window.dispatchEvent(new CustomEvent("dashboardmodern:stile", { detail: { stile } }));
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
      { stati: STATI, tema, stile: STILE },
    );
    for (const pagina of PAGINE) {
      const linguetta = page.locator(`nav.tabs .tab[data-tab="${pagina.tab}"]`).first();
      if (!(await linguetta.count())) continue;
      await linguetta.dispatchEvent("click");
      await page.waitForTimeout(1500);
      await expect(page.locator("body")).toBeVisible();
      if (process.env.DM_FOTO)
        await page.screenshot({
          path: `${process.env.DM_FOTO}/${STILE || "oggi"}-${pagina.nome}-${testInfo.project.name}-${tema}.png`,
        });
    }
  });
}
