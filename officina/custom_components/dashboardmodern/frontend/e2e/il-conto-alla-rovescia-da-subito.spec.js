/* Il conto alla rovescia a Capodanno, da subito.
 *
 * Dal campo, l'8 dicembre: «si e' attivata l'animazione di Natale ma perche'
 * non c'e' il countdown 2027». Di serie il conto nella testata parte a Santo
 * Stefano; chi lo vuole insieme alle feste lo accende nella scheda «Luci di
 * Natale», dove l'interruttore compare solo nei giorni di festa.
 *
 * La casa qui sotto e' finta: un albero su una presa smart.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

/* L'8 dicembre alle 18:43 a Roma: al 2027 mancano 23 giorni, 5 ore e 17 minuti. */
const ADESSO = Date.parse("2026-12-08T17:43:00Z");

test.use({ timezoneId: "Europe/Rome", locale: "it-IT" });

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
  visibility: { home: true },
};

const FESTE = { luci: [{ entity: "switch.albero", nome: "Albero", tipo: "albero" }] };

async function boot(page, testInfo, { tema = "light", feste = FESTE } = {}) {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.clock.install({ time: ADESSO });
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60_000,
  });
  await expect(page.locator("#cd-boot-overlay")).toHaveCount(0, { timeout: 30_000 });
  await page.evaluate(
    ({ tema, feste }) => {
      document.documentElement.setAttribute("data-theme", tema);
      const stati = eval("_RAW_STATES");
      stati["switch.albero"] = {
        entity_id: "switch.albero",
        state: "on",
        attributes: { friendly_name: "Albero" },
      };
      localStorage.setItem("cd_feste", JSON.stringify(feste));
      window.applyStates?.();
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
      window.dispatchEvent(
        new CustomEvent("dashboardmodern:store-user-write", { detail: { key: "cd_feste" } }),
      );
    },
    { tema, feste },
  );
  /* Le feste ci sono: la ghirlanda e' nella testata. */
  await expect(page.locator("html.dm-feste")).toHaveCount(1, { timeout: 20_000 });
}

const foto = (testInfo, nome) =>
  process.env.DM_FOTO ? `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` : null;

async function scatta(page, testInfo, nome) {
  const dove = foto(testInfo, nome);
  if (!dove) return;
  await page.waitForTimeout(450);
  await page.screenshot({ path: dove, animations: "disabled" });
}

const pillola = (page) => page.locator("#dm-feste-conto");

test("di serie l'8 dicembre il conto non c'e': aspetta Santo Stefano", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo);
  await page.waitForTimeout(800);
  await expect(pillola(page)).toHaveCount(0);
  await scatta(page, testInfo, "conto-spento-8-dicembre");
});

for (const tema of ["light", "dark"])
  test(`acceso, l'8 dicembre la testata conta i giorni al 2027 (${tema})`, async ({
    page,
  }, testInfo) => {
    await boot(page, testInfo, { tema, feste: { ...FESTE, contoPresto: true } });
    await expect(pillola(page)).toBeVisible({ timeout: 20_000 });
    await expect(pillola(page)).toContainText("Al 2027");
    /* Mentre la plancia parte l'orologio corre: un minuto o due. */
    await expect(pillola(page)).toContainText(/23g 05:1\d/);
    /* Sta dentro lo schermo, anche sul telefono. */
    const box = await pillola(page).boundingBox();
    const vista = page.viewportSize();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vista.width);
    await scatta(page, testInfo, `conto-acceso-8-dicembre-${tema}`);
  });

test("nella scheda «Luci di Natale» l'interruttore lo accende e lo spegne", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo);
  await page.evaluate(() => window.apriConfigEntita());
  await page.locator('.ed-tab[data-tab="feste"]').dispatchEvent("click");
  const scheda = page.locator("#ed-body .fe-ed");
  await expect(scheda).toBeVisible({ timeout: 20_000 });
  const interruttore = scheda.locator('[data-fe-interruttore="contoPresto"]');
  await expect(interruttore).toHaveCount(1);
  await expect(interruttore).not.toBeChecked();
  const riga = scheda.locator('.fe-ed-interruttore:has([data-fe-interruttore="contoPresto"])');
  await expect(riga).toContainText("Conto alla rovescia da subito");
  await riga.click();
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("cd_feste")).contoPresto))
    .toBe(true);
  await expect(scheda.locator('[data-fe-interruttore="contoPresto"]')).toBeChecked();
  await riga.scrollIntoViewIfNeeded();
  await scatta(page, testInfo, "conto-interruttore-config");
  /* Chiuso il Config, il conto e' nella testata. */
  await page.locator("#editor-modal .ed-head-close").click();
  await expect(pillola(page)).toContainText(/23g 05:1\d/, { timeout: 20_000 });
  /* E rispento, se ne va. */
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("cd_feste"));
    localStorage.setItem("cd_feste", JSON.stringify({ ...c, contoPresto: false }));
    window.dispatchEvent(
      new CustomEvent("dashboardmodern:store-user-write", { detail: { key: "cd_feste" } }),
    );
  });
  await expect(pillola(page)).toHaveCount(0, { timeout: 20_000 });
});

test("fuori dalle feste l'interruttore non c'e'", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "basta una volta");
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.clock.install({ time: Date.parse("2026-11-20T10:00:00Z") });
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60_000,
  });
  await page.evaluate(() => window.apriConfigEntita());
  await page.locator('.ed-tab[data-tab="feste"]').dispatchEvent("click");
  const scheda = page.locator("#ed-body .fe-ed");
  await expect(scheda).toBeVisible({ timeout: 20_000 });
  await expect(scheda.locator('[data-fe-interruttore="automatico"]')).toHaveCount(1);
  await expect(scheda.locator('[data-fe-interruttore="contoPresto"]')).toHaveCount(0);
});

/* Sul telefono la pillola stava appesa al bordo basso della testata, meta'
 * dentro e meta' fuori, sopra il riquadro che segue. Li' il conto e' un
 * tabellone: una riga sua in fondo alla testata, tutta dentro, con una
 * casella per i giorni, una per le ore e una per i minuti. Sul computer resta
 * la pillola accanto al pallino. */
test("sul telefono il conto e' un tabellone dentro la testata; sul computer resta la pillola", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo, { tema: "dark", feste: { ...FESTE, contoPresto: true } });
  await expect(pillola(page)).toBeVisible({ timeout: 20_000 });
  const misure = await page.evaluate(() => {
    const conto = document.getElementById("dm-feste-conto");
    const testata = conto.parentElement;
    const suo = conto.getBoundingClientRect();
    const sua = testata.getBoundingClientRect();
    const altri = [...testata.children].filter(
      (nodo) =>
        nodo !== conto &&
        nodo.getBoundingClientRect().width > 0 &&
        getComputedStyle(nodo).position !== "absolute",
    );
    const siVede = (quale) => (conto.querySelector(quale)?.getBoundingClientRect().width || 0) > 0;
    return {
      stretto: window.innerWidth <= 700,
      dentro:
        suo.top >= sua.top - 1 &&
        suo.bottom <= sua.bottom + 1 &&
        suo.left >= sua.left - 1 &&
        suo.right <= sua.right + 1,
      sottoGliAltri: altri.every((nodo) => nodo.getBoundingClientRect().bottom <= suo.top + 1),
      tabellone: siVede(".dm-feste-conto-t"),
      pillola: siVede(".dm-feste-conto-n"),
      anno: conto.querySelector(".dm-feste-conto-chi b")?.textContent,
      caselle: [...conto.querySelectorAll(".dm-feste-conto-c")].map((casella) =>
        casella.textContent.replace(/\s+/g, " ").trim(),
      ),
    };
  });
  expect(misure.dentro).toBe(true);
  expect(misure.anno).toBe("2027");
  expect(misure.caselle).toHaveLength(3);
  expect(misure.caselle[0]).toBe("23giorni");
  expect(misure.caselle[1]).toBe("05ore");
  expect(misure.caselle[2]).toMatch(/^1\dmin$/);
  if (misure.stretto) {
    expect(misure.tabellone).toBe(true);
    expect(misure.pillola).toBe(false);
    expect(misure.sottoGliAltri).toBe(true);
  } else {
    expect(misure.tabellone).toBe(false);
    expect(misure.pillola).toBe(true);
  }
  await scatta(page, testInfo, "conto-tabellone");
});
