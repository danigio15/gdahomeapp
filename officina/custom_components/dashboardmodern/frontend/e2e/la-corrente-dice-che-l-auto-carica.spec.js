/* «Nella scheda energia, quando clicco sull'auto mi dice che è scollegata
 * anche se in realtà è collegata e sta ricaricando, come si vede dalle altre 2
 * schede» (#524).
 *
 * La colonnina pubblica la lettera della norma, e la sua entità era rimasta su
 * «A» (presa libera) mentre nel cavo passavano 4,66 kW. Una lettera può
 * restare indietro; la corrente che passa no: la pastiglia dice «In carica». */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const stato = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes });

const STATI = [
  stato("sensor.wb_status", "A", { friendly_name: "Wallbox Status" }),
  stato("sensor.wb_power", "4660", { friendly_name: "Wallbox Power", unit_of_measurement: "W" }),
  stato("sensor.car_soc", "35", { friendly_name: "Model Y Battery", unit_of_measurement: "%" }),
  stato("sensor.car_range", "182", { friendly_name: "Model Y Range", unit_of_measurement: "km" }),
];

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [],
    appliances: [],
    loads: [],
    lights: [],
    climate: [],
    ev: [
      { id: "ev-y", name: "Model Y", brand: "Tesla", model: "Model Y", icon: "mdi:car-electric" },
    ],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {
      "dm.ev_stato_ricarica": "sensor.wb_status",
      "dm.ev_potenza_wallbox": "sensor.wb_power",
      "dm.ev_batteria_auto": "sensor.car_soc",
      "dm.ev_autonomia": "sensor.car_range",
    },
  },
  visibility: { home: true, ev: true },
};

async function boot(page, testInfo) {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 150_000 : 90_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  /* Un socket finto che risponde agli stati e SI RICORDA i comandi: e' il modo
   * di vedere cosa la tendina manda davvero. */
  await page.addInitScript((haStates) => {
    class PonteFinto extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      onopen = null;
      onmessage = null;
      onclose = null;
      constructor() {
        super();
        queueMicrotask(() => {
          this.onopen?.({});
          this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) });
        });
      }
      send(grezzo) {
        const messaggio = JSON.parse(grezzo);
        if (messaggio.type === "auth") return;
        let risultato = null;
        if (messaggio.type === "get_states") risultato = haStates;
        else if (messaggio.type === "frontend/get_user_data") risultato = { value: null };
        else if (messaggio.type === "call_service") {
          (window.__comandi ||= []).push(messaggio);
          risultato = {};
        }
        queueMicrotask(() =>
          this.onmessage?.({
            data: JSON.stringify({
              id: messaggio.id,
              type: "result",
              success: true,
              result: risultato,
            }),
          }),
        );
      }
      close() {
        this.readyState = 3;
        this.onclose?.({});
      }
    }
    window.__DASHBOARDMODERN_BRIDGE_WS__ = PonteFinto;
    window.WebSocket = PonteFinto;
  }, STATI);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
  await page.evaluate((haStates) => {
    for (const voce of haStates) {
      _RAW_STATES[voce.entity_id] = structuredClone(voce);
      STATES[voce.entity_id] = structuredClone(voce);
    }
    document.querySelectorAll(".page").forEach((node) => node.classList.remove("active"));
    document.getElementById("page-ev")?.classList.add("active");
    window.render?.();
  }, STATI);
}

/* Un cambio di stato come lo manda Home Assistant: si scrive e si ridisegna. */
async function cambia(page, entity, state) {
  await page.evaluate(
    ({ entity, state }) => {
      for (const registro of [_RAW_STATES, STATES])
        if (registro[entity]) registro[entity].state = state;
      window.render?.();
      window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
    },
    { entity, state },
  );
}

for (const tema of ["light", "dark"]) {
  test(`con 4,66 kW nel cavo la pastiglia dice «In carica», non «Non connessa» (${tema})`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: tema });
    await boot(page, testInfo);
    const scatola = page.locator("#lm-charge-badge");
    const pastiglia = page.locator("#lm-charge-badge #lm-stato-txt");
    await expect(pastiglia).toHaveText(/In carica|Charging/, { timeout: 15_000 });
    await expect(scatola).toHaveAttribute("data-dm-stato", "C");
    await scatola.scrollIntoViewIfNeeded();
    await testInfo.attach(`auto-in-carica-${tema}.png`, {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });
    if (process.env.DM_FOTO)
      await page.screenshot({
        path: `${process.env.DM_FOTO}/auto-in-carica-${testInfo.project.name}-${tema}.png`,
      });

    /* Finita la carica, la corrente cala e la lettera torna a valere. */
    await cambia(page, "sensor.wb_power", "0");
    await expect(pastiglia).toHaveText(/Non connessa|Not connected/i, { timeout: 15_000 });
  });
}
