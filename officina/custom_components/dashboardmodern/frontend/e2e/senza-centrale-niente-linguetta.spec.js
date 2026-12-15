/* «Se la centrale antifurto non è configurata il tab deve scomparire.»
 *
 * La Sicurezza ha due linguette, «Centrale antifurto» e «Telecamere». Chi una
 * centrale non ce l'ha si trovava la prima aperta su una pagina vuota, e le
 * telecamere dietro la seconda. Qui si pretende la pagina vera: senza
 * centrale niente linguette e il muro delle telecamere subito; con la
 * centrale le linguette ci sono, tutte e due.
 *
 * Con `DM_FOTO=<cartella>` fotografa le due pagine.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const CENTRALE = "alarm_control_panel.centrale_di_prova";
const CAMERE = [
  { id: "cam-corte", name: "Cortile", entity: "camera.cortile" },
  { id: "cam-porta", name: "Ingresso", entity: "camera.ingresso" },
];

const seme = (conCentrale) => ({
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: CAMERE,
    appliances: [],
    loads: [],
    lights: [],
    climate: [],
    ev: [],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: conCentrale ? { "dm.security_centrale_allarme": CENTRALE } : {},
  },
  visibility: { home: true, security: true },
});

const STATI = {
  "camera.cortile": {
    entity_id: "camera.cortile",
    state: "idle",
    attributes: { friendly_name: "Cortile" },
  },
  "camera.ingresso": {
    entity_id: "camera.ingresso",
    state: "idle",
    attributes: { friendly_name: "Ingresso" },
  },
};
const PANNELLO = {
  [CENTRALE]: {
    entity_id: CENTRALE,
    state: "disarmed",
    attributes: { friendly_name: "Centrale di prova", supported_features: 6 },
  },
};

const ADESSO_DELLE_FOTO = "2026-10-14T18:22:00";

async function apriSicurezza(page, testInfo, { conCentrale }) {
  test.setTimeout(180_000);
  if (process.env.DM_FOTO) await page.clock.setFixedTime(new Date(ADESSO_DELLE_FOTO));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme(conCentrale));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
  await page.evaluate(
    ({ stati, camere }) => {
      const raw = window.eval("typeof _RAW_STATES !== 'undefined' ? _RAW_STATES : null");
      if (raw) Object.assign(raw, stati);
      localStorage.setItem("cd_cameras", JSON.stringify(camere));
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
    },
    { stati: conCentrale ? { ...STATI, ...PANNELLO } : STATI, camere: CAMERE },
  );
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.evaluate(() => document.getElementById("editor-modal")?.remove());
  await page
    .locator('.tab[data-tab="security"]')
    .first()
    .evaluate((n) => n.click());
  await page.evaluate(() => {
    try {
      window.eval("render()");
    } catch (_errore) {}
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
  });
  await page.waitForTimeout(800);
}

async function foto(page, testInfo, nome) {
  if (!process.env.DM_FOTO) return;
  /* Qui non c'e' una casa a cui collegarsi: il sipario dell'avvio resta, e
   * nella foto coprirebbe la pagina. */
  await page.evaluate(() => document.getElementById("cd-boot-overlay")?.remove());
  await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` });
}

test("senza centrale non ci sono linguette, e le telecamere si vedono subito", async ({
  page,
}, testInfo) => {
  await apriSicurezza(page, testInfo, { conCentrale: false });

  const muro = page.locator("#page-security .dm-sec-cctv");
  await expect(muro).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("#page-security .dm-sec-cctv .dm-cam")).toHaveCount(2);
  await expect(page.locator("#page-security [data-dm-sec-schede]")).toHaveCount(0);
  await expect(page.locator("#page-security #alarm-stage")).toBeHidden();
  /* Anche se l'ultima volta si era rimasti sulla linguetta della centrale. */
  await page.evaluate(() => {
    localStorage.setItem("cd_sicurezza_vista", "antifurto");
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
  });
  await page.waitForTimeout(300);
  await expect(muro).toBeVisible();
  await expect(page.locator("#page-security [data-dm-sec-schede]")).toHaveCount(0);
  await foto(page, testInfo, "sicurezza-senza-centrale");
});

test("con la centrale le linguette sono due, e ognuna mostra il suo", async ({
  page,
}, testInfo) => {
  await apriSicurezza(page, testInfo, { conCentrale: true });

  const barra = page.locator("#page-security [data-dm-sec-schede]");
  await expect(barra).toBeVisible({ timeout: 20_000 });
  await expect(barra.locator("button[data-dm-sec-scheda]")).toHaveCount(2);
  await expect(page.locator("#page-security #alarm-stage")).toBeVisible();
  await expect(page.locator("#page-security .dm-sec-cctv")).toBeHidden();
  await foto(page, testInfo, "sicurezza-con-centrale");

  await barra.locator('button[data-dm-sec-scheda="telecamere"]').click();
  await expect(page.locator("#page-security .dm-sec-cctv")).toBeVisible();
  await expect(page.locator("#page-security #alarm-stage")).toBeHidden();
  await expect(barra).toBeVisible();
});
