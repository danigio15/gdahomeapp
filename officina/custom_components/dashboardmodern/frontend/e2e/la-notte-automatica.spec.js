/* «La sera, se l'antifurto è disinserito, deve mettere la Notte da solo; se
 * è inserito il Totale non deve fare niente. La mattina si disinserisce. E
 * deve esserci la possibilità di scegliere orari e tempi.»
 *
 * Nel Config della Sicurezza, sotto «Cosa fa la casa», c'è la scheda «Notte
 * automatica»: l'interruttore, la centrale, l'ora della sera e della mattina,
 * i minuti dopo il Totale tolto, il codice se la centrale lo vuole, e il
 * racconto di cosa farà la casa. Si prova sulla scheda vera, col salvataggio
 * vero; a fare è il ponte, provato a parte (`ponte/test/i-modi-della-casa.test.js`).
 *
 * Con `DM_FOTO=<cartella>` fotografa la scheda spenta e accesa.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const CENTRALE = "alarm_control_panel.centrale_di_prova";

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
    entityOverrides: { "dm.security_centrale_allarme": CENTRALE },
  },
  visibility: { home: true, security: true },
};

const stato = (entity_id, state, attributes = {}) => ({
  entity_id,
  state,
  last_changed: "2026-10-15T08:00:00.000Z",
  attributes,
});

const STATI = {
  [CENTRALE]: stato(CENTRALE, "disarmed", {
    friendly_name: "Centrale di prova",
    supported_features: 7,
    code_format: "number",
    code_arm_required: true,
  }),
  /* Una centrale che la Notte non la sa: non deve comparire fra le scelte. */
  "alarm_control_panel.solo_totale": stato("alarm_control_panel.solo_totale", "disarmed", {
    friendly_name: "Solo Totale",
    supported_features: 2,
  }),
};

async function metti(page, stati) {
  await page.evaluate((stati) => {
    window.__HASS__ = { states: { ...(window.__HASS__?.states || {}), ...stati } };
    const raw = window.eval("typeof _RAW_STATES !== 'undefined' ? _RAW_STATES : null");
    if (raw) Object.assign(raw, stati);
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  }, stati);
}

async function apri(page, testInfo) {
  test.setTimeout(150_000);
  await page.clock.setFixedTime(new Date("2026-10-15T10:30:00+02:00"));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await metti(page, STATI);
  await expect(page.locator("#cd-boot-overlay")).toHaveCount(0, { timeout: 60_000 });
  await page.evaluate(() => window.apriConfigEntita());
  await page
    .locator('.ed-tab[data-tab="sez4"]:not([data-dm-vista])')
    .first()
    .dispatchEvent("click");
  const scheda = page.locator("#dm-notte-auto");
  await expect(scheda).toHaveCount(1, { timeout: 20_000 });
  return scheda;
}

/* Le foto si guardano: a due punti per pixel anche sul computer, in
 * italiano e col fuso di casa. */
if (process.env.DM_FOTO)
  test.use({ deviceScaleFactor: 2, locale: "it-IT", timezoneId: "Europe/Rome" });

const foto = (testInfo, nome) =>
  process.env.DM_FOTO ? `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` : null;

async function fotografa(page, scheda, testInfo, nome) {
  const dove = foto(testInfo, nome);
  if (!dove) return;
  await expect(page.locator("#ed-toast.show")).toHaveCount(0, { timeout: 6_000 });
  if (testInfo.project.name !== "mobile") {
    await scheda.scrollIntoViewIfNeeded();
    await scheda.screenshot({ path: dove, animations: "disabled" });
    return;
  }
  /* Sul telefono la scheda e' piu' alta dello schermo: due foto dello
   * schermo vero, con la testata e il piede che ci sono davvero. */
  await scheda.evaluate((nodo) => nodo.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: dove.replace(/\.png$/, "-1.png"), animations: "disabled" });
  await scheda
    .locator("[data-na-racconto]")
    .evaluate((nodo) => nodo.scrollIntoView({ block: "center" }));
  await page.screenshot({ path: dove.replace(/\.png$/, "-2.png"), animations: "disabled" });
}

test("la Notte automatica: spenta di serie, orari e minuti si scelgono e si salvano", async ({
  page,
}, testInfo) => {
  const scheda = await apri(page, testInfo);
  /* Sotto «Cosa fa la casa», nella stessa fila. */
  expect(
    await page.evaluate(() => document.getElementById("dm-notte-auto").previousElementSibling?.id),
  ).toBe("dm-modi-casa");

  /* Spenta, con gli orari di serie e solo la centrale che sa la Notte. */
  await expect(scheda.locator("[data-na-attiva]")).not.toBeChecked();
  await expect(scheda.locator("[data-na-centrale] option")).toHaveCount(1);
  await expect(scheda.locator("[data-na-centrale]")).toHaveValue(CENTRALE);
  await expect(scheda.locator("[data-na-sera]")).toHaveValue("23:30");
  await expect(scheda.locator("[data-na-mattina]")).toHaveValue("07:00");
  await expect(scheda.locator("[data-na-minuti]")).toHaveValue("10");
  await expect(scheda.locator("[data-na-racconto]")).toContainText(
    /Se la accendi, la casa fa così|If you turn it on, the home does this/,
  );
  /* La centrale vuole il codice: il campo c'è, vuoto, e dice dove va. */
  await expect(scheda.locator("[data-na-codice]")).toBeVisible();
  await expect(scheda.locator("[data-na-codice-campo]")).toHaveValue("");
  await fotografa(page, scheda, testInfo, "notte-automatica-spenta");

  /* Si scelgono gli orari e i minuti, e si accende. */
  await scheda.locator("[data-na-sera]").fill("23:00");
  await scheda.locator("[data-na-mattina]").fill("06:30");
  await scheda.locator("[data-na-minuti]").selectOption("15");
  await expect(scheda.locator("[data-na-racconto]")).toContainText(
    /Ogni sera alle 23:00|Every evening at 23:00/,
  );
  await scheda.locator("[data-na-attiva]").check();

  const salvata = await page.evaluate(
    () => JSON.parse(window.localStorage.getItem("cd_modi_della_casa") || "{}").notteAutomatica,
  );
  expect(salvata).toEqual({
    attiva: true,
    centrale: CENTRALE,
    sera: "23:00",
    mattina: "06:30",
    minuti: 15,
  });
  /* Il racconto dice cosa farà, accesa. */
  const racconto = scheda.locator("[data-na-racconto]");
  await expect(racconto).toContainText(/Accesa, la casa fa così|On, the home does this/);
  await expect(racconto).toContainText(/per 15 minuti|for 15 minutes/);
  await expect(racconto).toContainText(/Alle 06:30 toglie la Notte|At 06:30 it turns Night/);

  /* Il codice lo sa solo il ponte: qui arriva solo «c'è». */
  await page.evaluate((centrale) => {
    const stato = window.__DASHBOARDMODERN_MODI_DELLA_CASA__;
    stato.ponte = { notteAutomatica: { attiva: true, centrale, conCodice: [centrale] } };
    stato.chiestoIl = Date.now();
    /* Come quando la risposta della casa arriva: la scheda si ridice. */
    document
      .querySelector("#dm-notte-auto [data-na-minuti]")
      .dispatchEvent(new Event("change", { bubbles: true }));
  }, CENTRALE);
  await expect(scheda.locator("[data-na-codice-stato]")).toContainText(
    /Codice salvato nell'add-on|Code saved in the add-on/,
    { timeout: 10_000 },
  );
  /* Un codice salvato si può anche togliere. */
  await expect(scheda.locator("[data-na-codice-togli]")).toBeVisible();
  /* E nessun codice nelle caselle che viaggiano. */
  expect(await page.evaluate(() => window.localStorage.getItem("cd_modi_della_casa"))).not.toMatch(
    /code|codice/i,
  );
  await fotografa(page, scheda, testInfo, "notte-automatica-accesa");

  /* Sera e mattina alla stessa ora non si salvano. */
  await scheda.locator("[data-na-mattina]").fill("23:00");
  await scheda.locator("[data-na-salva]").evaluate((bottone) => bottone.click());
  await expect(scheda.locator("[data-na-error]")).toContainText(/ore diverse|different times/);
});

test("la Notte automatica senza codice salvato lo dice prima di partire", async ({
  page,
}, testInfo) => {
  const scheda = await apri(page, testInfo);
  await page.evaluate((centrale) => {
    const stato = window.__DASHBOARDMODERN_MODI_DELLA_CASA__;
    stato.ponte = { notteAutomatica: { attiva: false, centrale, conCodice: [] } };
    stato.chiestoIl = Date.now();
  }, CENTRALE);
  await scheda.locator("[data-na-attiva]").check();
  await expect(scheda.locator("[data-na-racconto]")).toContainText(
    /Manca il codice della centrale|The panel code is missing/,
    { timeout: 10_000 },
  );
  await expect(scheda.locator("[data-na-codice-stato]")).toContainText(
    /Nessun codice salvato|No code saved/,
  );
  await expect(scheda.locator("[data-na-codice-togli]")).toBeHidden();
  await fotografa(page, scheda, testInfo, "notte-automatica-senza-codice");
});
