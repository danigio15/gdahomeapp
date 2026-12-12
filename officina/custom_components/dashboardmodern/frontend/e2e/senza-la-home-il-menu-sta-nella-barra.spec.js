/* «Se c'e' solo una sezione oppure manca Home devi mettere l'hamburger per
 * aprire la barra laterale o il menu dell'app.»
 *
 * Il ☰ sta nella testata della Home. Con la Home spenta — una plancia con la
 * sola Sicurezza — non c'era piu' modo di aprire il menu: ora il ☰ sta in testa
 * alla barra in basso, e fa quello che fa il ☰ della testata. */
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

const menu = (page) => page.locator("nav.tabs.bottom-nav-bar > .dm-nav-menu");

test("senza la Home il ☰ sta nella barra e apre il menu", async ({ page }, testInfo) => {
  await avvia(page, testInfo, { home: false, security: true, config: false });
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll("nav.tabs .tab[data-tab]")]
          .filter((n) => n.getBoundingClientRect().width > 0)
          .map((n) => n.dataset.tab),
      ),
    )
    .not.toContain("home");
  await expect(menu(page)).toBeAttached();
  await expect(menu(page)).not.toHaveAttribute("hidden", "");
  await expect(menu(page)).toHaveClass(/ha-menu-btn/);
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

test("con la Home nella barra il ☰ resta solo nella testata", async ({ page }, testInfo) => {
  await avvia(page, testInfo, { home: true, security: true });
  await expect(page.locator('nav.tabs .tab[data-tab="home"]')).toBeVisible();
  await expect
    .poll(async () => (await menu(page).count()) === 0 || (await menu(page).isHidden()))
    .toBe(true);
});
