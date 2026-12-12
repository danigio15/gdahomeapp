/* La Home spenta resta spenta.
 *
 * Dal campo: «ho tolto la Home che non la voglio vedere e compare sempre», e
 * «se ho solo una sezione e ho disabilitato la Home, in alto non deve esserci
 * la freccia con Home». Con la Home spenta la plancia parte dalla prima voce
 * della barra, la freccia «← Home» non c'è, e chi apre la Home lo stesso ci
 * viene riportato via. Con la Home accesa non cambia niente.
 *
 * La casa qui sotto e' finta.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const seme = (home) => ({
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [{ id: "cam-1", name: "Ingresso", entity: "camera.ingresso", stream: "" }],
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
  visibility: { home, security: true },
});

const freccieVisibili = (page) =>
  page.evaluate(
    () =>
      [...document.querySelectorAll(".back-home-btn")].filter(
        (b) => b.offsetParent !== null && getComputedStyle(b).display !== "none",
      ).length,
  );

test("con la Home spenta si parte dalla Sicurezza e la freccia non c'è", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme(false));
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("cd_sections") || "{}");
    c.home = false;
    localStorage.setItem("cd_sections", JSON.stringify(c));
    window.cdApplyNavVis?.();
  });
  /* La prima voce che si VEDE nella barra, e fra le sezioni: non una pagina
   * la cui voce sta nascosta, non il navigatore. */
  await expect
    .poll(() => page.evaluate(() => document.querySelector(".page.active")?.id), {
      timeout: 20000,
    })
    .toBe("page-security");
  await expect.poll(() => freccieVisibili(page), { timeout: 10000 }).toBe(0);

  /* Chi preme la voce nascosta della Home ci viene portato via. */
  await page.evaluate(() => document.querySelector('.tab[data-tab="home"]')?.click());
  await expect
    .poll(() => page.evaluate(() => document.querySelector(".page.active")?.id), {
      timeout: 10000,
    })
    .toBe("page-security");
});

test("con la Home accesa la freccia c'è ancora", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme(true));
  await page.evaluate(() => document.querySelector('.tab[data-tab="security"]')?.click());
  await expect
    .poll(() => page.evaluate(() => document.querySelector(".page.active")?.id), {
      timeout: 10000,
    })
    .toBe("page-security");
  await expect.poll(() => freccieVisibili(page), { timeout: 10000 }).toBeGreaterThan(0);
  expect(
    await page.evaluate(() => document.documentElement.classList.contains("dm-senza-home")),
  ).toBe(false);
});
