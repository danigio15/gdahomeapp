/* La Home spenta non compare mai, nemmeno la prima volta.
 *
 * Dal campo: «se quell'utente deve vedere solo quella sezione non deve mai
 * comparire la Home se disabilitata». Su un telefono che apre la plancia per
 * la prima volta la configurazione non c'e': arriva da casa dopo che la pagina
 * e' in piedi, e fino a quel momento si vedeva la Home di serie.
 *
 * Chi serve la pagina dice se questa plancia ha una configurazione
 * (`__GDAHOME_CONFIGURATA__`). Se c'e', e qui non e' ancora arrivata, la Home
 * — la pagina e la sua fascia in cima — resta coperta finche' non si sa se e'
 * spenta. Qui si guarda lo schermo quattro volte al secondo, dall'avvio alla
 * fine: la Home non deve essersi vista in nessuna di quelle.
 *
 * La casa qui sotto e' finta.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const NUOVO = { schema_version: 4, sections: {}, visibility: {} };

/* Quello che si vede, quattro volte al secondo: se la Home (pagina o fascia)
 * e' aperta e non e' coperta, e non c'e' piu' il velo d'avvio sopra. */
async function guardaLoSchermo(page, detto) {
  await page.addInitScript((detto) => {
    if (detto !== undefined) window.__GDAHOME_CONFIGURATA__ = detto;
    window.__viste = [];
    const siVede = (nodo) => {
      if (!nodo) return false;
      const stile = getComputedStyle(nodo);
      return stile.display !== "none" && stile.visibility !== "hidden" && stile.opacity !== "0";
    };
    setInterval(() => {
      const home = document.getElementById("page-home");
      if (!home) return;
      window.__viste.push({
        velo: Boolean(document.getElementById("cd-boot-overlay")),
        pagina: home.classList.contains("active") && siVede(home),
        fascia: siVede(document.querySelector("body>header:not(.dm-page-mast)")),
        voce: siVede(document.querySelector('nav.tabs .tab[data-tab="home"]')),
      });
    }, 250);
  }, detto);
}

const senzaVelo = (page) =>
  page.waitForFunction(() => !document.getElementById("cd-boot-overlay"), null, {
    timeout: 30000,
  });

const laHomeSiEVista = (page) =>
  page.evaluate(
    () =>
      window.__viste.filter((una) => !una.velo && (una.pagina || una.fascia || una.voce)).length,
  );

const arrivaLaConfigurazione = (page, home) =>
  page.evaluate((home) => {
    const sezioni = JSON.parse(localStorage.getItem("cd_sections") || "{}");
    localStorage.setItem("cd_sections", JSON.stringify({ ...sezioni, home, security: true }));
    window.dispatchEvent(new CustomEvent("dashboardmodern:persistence-restored", { detail: {} }));
    window.dispatchEvent(new CustomEvent("dashboardmodern:persistence-hydrated", { detail: {} }));
  }, home);

test("telefono nuovo, Home spenta: la Home non si vede ne' prima ne' dopo", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await guardaLoSchermo(page, true);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, NUOVO);
  await senzaVelo(page);
  /* La configurazione ci mette: i controlli dei primi secondi sono passati. */
  await page.waitForTimeout(8000);
  expect(
    await page.evaluate(() => document.documentElement.classList.contains("dm-home-coperta")),
    "in attesa della configurazione la Home non e' coperta",
  ).toBe(true);

  await arrivaLaConfigurazione(page, false);
  await expect
    .poll(() => page.evaluate(() => document.querySelector(".page.active")?.id), { timeout: 15000 })
    .not.toBe("page-home");
  await page.waitForTimeout(2000);
  expect(await laHomeSiEVista(page), "la Home spenta si e' vista").toBe(0);
});

test("telefono nuovo, Home accesa: compare appena la configurazione arriva", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await guardaLoSchermo(page, true);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, NUOVO);
  await senzaVelo(page);
  await page.waitForTimeout(1500);
  expect(await laHomeSiEVista(page)).toBe(0);

  await arrivaLaConfigurazione(page, true);
  await expect(page.locator("#page-home")).toHaveCSS("opacity", "1");
  await expect(page.locator("body>header:not(.dm-page-mast)")).toHaveCSS("opacity", "1");
  await expect(page.locator('nav.tabs .tab[data-tab="home"]')).toHaveCSS("opacity", "1");
  expect(await page.evaluate(() => document.querySelector(".page.active")?.id)).toBe("page-home");
  expect(await page.evaluate(() => document.getElementById("page-home").inert)).toBe(false);
});

test("dove nessuno dice che una configurazione c'e', la Home parte come sempre", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await guardaLoSchermo(page, undefined);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, NUOVO);
  await senzaVelo(page);
  await page.waitForTimeout(1000);
  await expect(page.locator("#page-home")).toHaveCSS("opacity", "1");
  expect(
    await page.evaluate(() => document.documentElement.classList.contains("dm-home-coperta")),
  ).toBe(false);
});
