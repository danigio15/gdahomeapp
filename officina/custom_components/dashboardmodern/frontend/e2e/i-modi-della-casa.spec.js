/* «Quando inserisco la Notte la casa deve spegnere le luci e chiudere le
 * tapparelle da sola.»
 *
 * Nella configurazione della Sicurezza c'e' la scheda «Cosa fa la casa»: si
 * scelgono le regole, si accende l'interruttore, si salva. Da li' la pagina
 * Sicurezza mostra cosa fara' la casa a ogni modo. Si prova sulla scheda vera,
 * col salvataggio vero; a fare e' il ponte, provato a parte.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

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
    entityOverrides: { "dm.security_centrale_allarme": "alarm_control_panel.casa" },
  },
  visibility: { home: true, security: true },
};

const adesso = () => new Date().toISOString();
const stato = (entity_id, state, attributes = {}) => ({
  entity_id,
  state,
  last_changed: adesso(),
  attributes,
});

const STATI = {
  "alarm_control_panel.casa": stato("alarm_control_panel.casa", "disarmed", {
    friendly_name: "Antifurto",
    supported_features: 63,
  }),
  "light.soggiorno": stato("light.soggiorno", "on", { friendly_name: "Soggiorno" }),
  "light.cucina": stato("light.cucina", "on", { friendly_name: "Cucina" }),
  "light.lumino": stato("light.lumino", "on", { friendly_name: "Lumino" }),
  "cover.soggiorno": stato("cover.soggiorno", "open", {
    friendly_name: "Tapparella soggiorno",
    device_class: "shutter",
  }),
  "cover.camera": stato("cover.camera", "open", {
    friendly_name: "Tapparella camera",
    device_class: "shutter",
  }),
  "cover.garage": stato("cover.garage", "open", {
    friendly_name: "Garage",
    device_class: "garage",
  }),
  "climate.casa": stato("climate.casa", "heat", { friendly_name: "Casa", temperature: 21 }),
  "scene.buonanotte": stato("scene.buonanotte", "unknown", { friendly_name: "Buonanotte" }),
};

async function metti(page, stati) {
  await page.evaluate((stati) => {
    window.__HASS__ = { states: { ...(window.__HASS__?.states || {}), ...stati } };
    const raw = window.eval("typeof _RAW_STATES !== 'undefined' ? _RAW_STATES : null");
    if (raw) Object.assign(raw, stati);
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  }, stati);
}

async function avvia(page, testInfo) {
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await metti(page, STATI);
}

const foto = (testInfo, nome) =>
  process.env.DM_FOTO ? `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` : null;

test("la scheda «Cosa fa la casa»: spenta di serie, si scrive, si salva", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await avvia(page, testInfo);
  await page.evaluate(() => window.apriConfigEntita());
  await page.locator('.ed-tab[data-tab="sez4"]').first().dispatchEvent("click");

  const scheda = page.locator("#dm-modi-casa");
  await expect(scheda).toHaveCount(1, { timeout: 20_000 });
  await expect(scheda.locator("[data-mc-modo]")).toHaveCount(4);
  await expect(scheda.locator("[data-mc-attivi]")).not.toBeChecked();

  const notte = scheda.locator('[data-mc-modo="notte"]');
  await notte.locator("[data-mc-luci]").selectOption("spegni");
  await notte.locator("[data-mc-tapparelle]").selectOption("chiudi");
  await notte.locator("[data-mc-clima]").selectOption("temperatura");
  await expect(notte.locator("[data-mc-gradi]")).toBeVisible();
  await notte.locator("[data-mc-gradi]").fill("18");
  await notte.locator("[data-mc-scene]").fill("scene.buonanotte");
  const fuori = scheda.locator('[data-mc-modo="fuori"]');
  await fuori.locator("[data-mc-luci]").selectOption("spegni");
  await fuori.locator("[data-mc-tapparelle]").selectOption("chiudi");
  await fuori.locator("[data-mc-clima]").selectOption("spegni");
  const rientro = scheda.locator('[data-mc-modo="rientro"]');
  await rientro.locator("[data-mc-tapparelle]").selectOption("apri");
  /* L'arrivo col navigatore: sotto il rientro, spento di serie. */
  await expect(rientro.locator("[data-mc-arrivo]")).not.toBeChecked();
  await rientro.locator("[data-mc-arrivo]").check();
  await rientro.locator("[data-mc-arrivo-minuti]").selectOption("15");
  await scheda.locator("[data-mc-tranne]").fill("light.lumino");
  await scheda.locator("[data-mc-tranne]").dispatchEvent("change");
  /* Cosa farebbe adesso: due luci (il lumino e' fra le eccezioni), le due
   * tapparelle vere (il garage non si tocca), la scena e il clima. */
  await expect(notte.locator("[data-mc-adesso]")).toContainText(
    /1 scena, 2 luci, 2 tapparelle, 1 clima|1 scene, 2 lights, 2 shutters, 1 climate unit/,
  );
  await scheda.locator("[data-mc-attivi]").check();
  /* Si salva dal tasto in fondo alla scheda, come fa chi usa la plancia. */
  await page.locator("#ed-body [data-dm-save-all]").click();

  const salvato = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem("cd_modi_della_casa") || "{}"),
  );
  expect(salvato).toMatchObject({
    attivi: true,
    notte: { luci: "spegni", tapparelle: "chiudi", clima: 18, scene: ["scene.buonanotte"] },
    fuori: { luci: "spegni", tapparelle: "chiudi", clima: "spegni", scene: [] },
    rientro: { tapparelle: "apri" },
    tranne: ["light.lumino"],
    arrivo: { attivo: true, minuti: 15 },
  });

  const dove = foto(testInfo, "modi-della-casa-config");
  if (dove) {
    await scheda.scrollIntoViewIfNeeded();
    await scheda.screenshot({ path: dove, animations: "disabled" });
    /* Il «Sezione salvata» che passa non deve coprire la scelta dei minuti. */
    await expect(page.locator("#ed-toast")).not.toHaveClass(/show/, { timeout: 5_000 });
    await rientro.scrollIntoViewIfNeeded();
    await rientro.screenshot({
      path: foto(testInfo, "modi-della-casa-arrivo"),
      animations: "disabled",
    });
  }
});

test("la Sicurezza dice cosa fa la casa, e l'ultima volta", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await avvia(page, testInfo);
  await page.evaluate(() => {
    window.localStorage.setItem(
      "cd_modi_della_casa",
      JSON.stringify({
        attivi: true,
        notte: { luci: "spegni", tapparelle: "chiudi", clima: 18, scene: ["scene.buonanotte"] },
        fuori: { luci: "spegni", tapparelle: "chiudi", clima: "spegni" },
        rientro: { tapparelle: "apri" },
        arrivo: { attivo: true, minuti: 10 },
      }),
    );
    const ieri = new Date();
    ieri.setHours(23, 12, 0, 0);
    window.__DASHBOARDMODERN_MODI_DELLA_CASA__.ponte = {
      guarda: true,
      ultimo: {
        modo: "rientro",
        da: "navigatore",
        alle: ieri.getTime(),
        fatto: { tapparelle: 4, clima: 2 },
        errori: 0,
      },
    };
  });
  await page.evaluate(() => document.querySelector('.tab[data-tab="security"]')?.click());
  await page.evaluate(() => window.renderSecurity?.());
  const riquadro = page.locator("[data-dm-modi-casa]");
  await expect(riquadro).toHaveCount(1, { timeout: 20_000 });
  await expect(riquadro.locator(".dm-mc-riga")).toHaveCount(3);
  await expect(riquadro).toContainText(
    /Rientro col navigatore alle 23:12 · 4 tapparelle, 2 clima|Coming home by navigator at 23:12 · 4 shutters, 2 climate units/,
  );
  await expect(riquadro.locator('[data-modo="rientro"]')).toContainText(
    /anche 10 min prima, col navigatore|also 10 min before, by navigator/,
  );
  await expect(riquadro.locator('[data-modo="notte"]')).toContainText(/clima a 18°|climate at 18°/);

  const dove = foto(testInfo, "modi-della-casa-sicurezza");
  if (dove) {
    await riquadro.scrollIntoViewIfNeeded();
    await page.screenshot({ path: dove, animations: "disabled" });
  }

  /* Spenti, il riquadro se ne va. */
  await page.evaluate(() => {
    const regole = JSON.parse(window.localStorage.getItem("cd_modi_della_casa"));
    window.localStorage.setItem("cd_modi_della_casa", JSON.stringify({ ...regole, attivi: false }));
    window.renderSecurity?.();
  });
  await expect(page.locator("[data-dm-modi-casa]")).toHaveCount(0, { timeout: 10_000 });
});
