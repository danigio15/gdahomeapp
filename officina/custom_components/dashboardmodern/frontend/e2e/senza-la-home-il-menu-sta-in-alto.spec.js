/* «Se c'e' solo una sezione oppure manca Home devi mettere l'hamburger per
 * aprire la barra laterale o il menu dell'app.» E poi: «Hamburger deve essere
 * in alto e se non ci sono altre sezioni la navbar scompare.»
 *
 * Il ☰ sta nella testata della Home. Con la Home spenta — una plancia con la
 * sola Sicurezza — un ☰ sta in alto a sinistra su ogni pagina e fa quello che
 * fa il ☰ della testata; e con una voce sola la barra in basso non c'e'. */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const seme = (visibility) => ({
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [{ id: "k1", name: "Cancello", entity: "camera.cancello" }],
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
  visibility,
});

async function avvia(page, testInfo, visibility) {
  test.setTimeout(120_000);
  await page.route("https://**", (r) => r.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme(visibility));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
  await page.locator("#setup-wizard").evaluateAll((n) => n.forEach((x) => x.remove()));
}

const menu = (page) => page.locator("body > .dm-menu-in-alto");
const barra = (page) => page.locator("nav.tabs.bottom-nav-bar");
const voci = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("nav.tabs .tab[data-tab]")]
      .filter((n) => getComputedStyle(n).display !== "none")
      .map((n) => n.dataset.tab),
  );

test("senza la Home e con una voce sola: il ☰ in alto, e la barra in basso non c'e'", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, { home: false, security: true, gdanav: false });
  /* La Config a chi non la amministra non si apre, e la sua voce non c'e':
   * e' la plancia della segnalazione, la sola Sicurezza. */
  await page.addStyleTag({ content: 'nav.tabs .tab[data-tab="config"]{display:none!important}' });
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent("dashboardmodern:voci-della-barra")),
  );
  await expect.poll(() => voci(page)).toEqual(["security"]);
  await expect(menu(page)).toBeVisible();
  await expect(menu(page)).toHaveClass(/ha-menu-btn/);
  /* In alto: sopra la meta' dello schermo, e a sinistra. */
  const dove = await menu(page).boundingBox();
  const schermo = page.viewportSize();
  expect(dove.y).toBeLessThan(schermo.height / 4);
  expect(dove.x).toBeLessThan(schermo.width / 4);
  /* Nella barra non c'e' piu' nessun ☰, e la barra non si vede. */
  await expect(page.locator("nav.tabs .dm-nav-menu")).toHaveCount(0);
  await expect(barra(page)).toBeHidden();
  /* E non resta su da un giro all'altro: la barra nascosta non conta come
   * «nessuna voce» e non torna. */
  await page.waitForTimeout(3500);
  await expect(barra(page)).toBeHidden();
  /* Il tocco fa quello che fa il ☰ della testata. */
  await page.evaluate(() => {
    window.__menuAperto = 0;
    window.apriMenuLaterale = () => {
      window.__menuAperto += 1;
    };
  });
  await menu(page).evaluate((n) => n.click());
  expect(await page.evaluate(() => window.__menuAperto)).toBe(1);
});

test("senza la Home ma con due voci: il ☰ in alto, e la barra resta", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, { home: false, security: true, config: true });
  await expect.poll(async () => (await voci(page)).length).toBeGreaterThan(1);
  await expect(menu(page)).toBeVisible();
  await expect(barra(page)).toBeVisible();
});

test("con la Home nella barra il ☰ resta solo nella testata", async ({ page }, testInfo) => {
  await avvia(page, testInfo, { home: true, security: true });
  await expect(page.locator('nav.tabs .tab[data-tab="home"]')).toBeVisible();
  await expect
    .poll(async () => (await menu(page).count()) === 0 || (await menu(page).isHidden()))
    .toBe(true);
  await expect(barra(page)).toBeVisible();
});
