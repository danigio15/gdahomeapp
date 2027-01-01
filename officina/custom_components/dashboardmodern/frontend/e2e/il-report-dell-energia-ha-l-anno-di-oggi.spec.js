/* Il Report dell'Energia a Capodanno.
 *
 * «Report energia non compare 2027.»
 *
 * La tendina dell'anno nasce nella pagina con gli anni scritti a mano, fino
 * al 2026. Il primo gennaio la plancia le chiedeva il 2027, che fra le voci
 * non c'era: la tendina restava vuota, e il Report senza anno. Adesso gli
 * anni che mancano fino a oggi si aggiungono da soli.
 *
 * `DM_FOTO=<cartella>` lascia la foto della testata del Report. */
import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const FOTO = process.env.DM_FOTO || "";
if (FOTO) test.use({ deviceScaleFactor: 2 });

const seme = {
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
  visibility: { home: true, energy: true },
};

async function apriIlReport(page, testInfo, adesso) {
  test.setTimeout(150_000);
  await page.clock.install({ time: adesso });
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme);
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.evaluate(() => document.querySelector('[data-tab="energy"]')?.click());
  await page.locator("#page-energy .sub-tab-btn", { hasText: "Report" }).click();
}

test("il primo gennaio la tendina dell'anno dice l'anno nuovo", async ({ page }, testInfo) => {
  await apriIlReport(page, testInfo, new Date("2027-01-01T12:51:00"));

  const anno = page.locator("#ed-sel-year");
  await expect(anno).toHaveValue("2027");
  await expect(anno.locator("option")).toHaveText(["2024", "2025", "2026", "2027"]);
  await expect(page.locator("#ed-sel-month")).toHaveValue("1");

  // E si torna all'anno prima, per guardare dicembre.
  await anno.selectOption("2026");
  await expect(anno).toHaveValue("2026");

  if (FOTO) {
    mkdirSync(FOTO, { recursive: true });
    await anno.selectOption("2027");
    await expect(page.locator("#cd-boot-overlay")).toHaveCount(0);
    await page
      .locator("#page-energy .ed-header-period")
      .locator("xpath=..")
      .screenshot({ path: `${FOTO}/report-anno-2027-${testInfo.project.name}.png` });
  }
});

test("fra qualche anno ci sono tutti gli anni in mezzo", async ({ page }, testInfo) => {
  await apriIlReport(page, testInfo, new Date("2029-03-10T09:00:00"));

  const anno = page.locator("#ed-sel-year");
  await expect(anno).toHaveValue("2029");
  await expect(anno.locator("option")).toHaveText(["2024", "2025", "2026", "2027", "2028", "2029"]);
});
