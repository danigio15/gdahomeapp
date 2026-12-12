/* «Ho configurato temperatura CPU ma non esce nella sezione.»
 *
 * L'auto-nascondi toglie le card con la casella vuota, e il suo giro di un
 * minuto e' potato: la card della temperatura, nascosta quando la casella era
 * ancora vuota, restava nascosta anche dopo averla compilata. Qui la casella
 * si compila DOPO che l'auto-nascondi e' gia' passato, per le due strade
 * vere: la mappa che arriva dal ponte e il campo salvato da solo nell'editor.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SENZA = {
  "dm.server_cpu": "sensor.minipc_cpu",
  "dm.server_ram": "sensor.minipc_ram",
  "dm.server_disco": "sensor.minipc_disco",
};
const TEMPERATURA = "sensor.minipc_package_id_0_temperature";
const STATI = {
  "sensor.minipc_cpu": { state: "27.9", attributes: { unit_of_measurement: "%" } },
  "sensor.minipc_ram": { state: "45", attributes: { unit_of_measurement: "%" } },
  "sensor.minipc_disco": { state: "47", attributes: { unit_of_measurement: "%" } },
  [TEMPERATURA]: { state: "48", attributes: { unit_of_measurement: "°C" } },
};
const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [],
    appliances: [],
    loads: [],
    lights: [],
    climate: [],
    ev: [],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {},
  },
  visibility: { home: true, server: true },
};

const card = (page) => page.locator("#page-server .srv-temp-card");

async function avvia(page, testInfo) {
  test.setTimeout(120_000);
  await page.route("https://**", (r) => r.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
  await page.evaluate((s) => {
    Object.assign(eval("_RAW_STATES"), s);
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  }, STATI);
  await page.evaluate((m) => window.cdApplyCanonicalOverrides?.(m), SENZA);
  await page.locator("#setup-wizard").evaluateAll((n) => n.forEach((x) => x.remove()));
  await page.locator('.tab[data-tab="server"]').evaluate((n) => n.click());
  await expect(page.locator("#page-server")).toHaveClass(/active/);
  /* L'auto-nascondi passa con la casella ancora vuota: la card se ne va. */
  await page.evaluate(() => window.cdAutoHide?.());
  await expect(card(page)).toBeHidden();
}

test("la mappa che arriva dopo rimette la card della temperatura", async ({ page }, testInfo) => {
  await avvia(page, testInfo);
  await page.evaluate(
    ([m, t]) => window.cdApplyCanonicalOverrides?.({ ...m, "dm.server_temperatura_cpu": t }),
    [SENZA, TEMPERATURA],
  );
  await expect(card(page)).toBeVisible();
  await expect(page.locator("#v-srv-cputemp")).toHaveText("48");
});

test("il campo salvato da solo rimette la card della temperatura", async ({ page }, testInfo) => {
  await avvia(page, testInfo);
  await page.evaluate((t) => {
    const campo = document.createElement("input");
    campo.dataset.ref = "dm.server_temperatura_cpu";
    campo.value = t;
    window.edSetSlot(campo);
  }, TEMPERATURA);
  await expect(card(page)).toBeVisible();
});
