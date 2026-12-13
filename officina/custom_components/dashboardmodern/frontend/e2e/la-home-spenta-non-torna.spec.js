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

/* «Da app con mio profilo clicco su una plancia e vedo una cosa e da HA la
 * vedo corretta.»
 *
 * Nell'app una plancia aperta per la prima volta parte senza configurazione:
 * c'e' la sola Home, e con una voce sola la barra in basso non c'e'
 * (`dm-barra-sola`). Poi la configurazione arriva dal ponte e dice «Home
 * spenta, Sicurezza accesa» — ma le voci di una barra nascosta non hanno
 * riquadri, «la prima voce che si vede» non trovava niente, e la plancia
 * restava sulla Home spenta: i suoi widget, senza barra. In Home Assistant chi
 * amministra ha anche la Config, le voci sono due, la barra resta, e li' andava.
 */
test("la configurazione che arriva con la barra nascosta porta lo stesso via dalla Home", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  /* Nella barra ci sono solo la Home e la Sicurezza: la Config e il navigatore
   * nell'app non ci sono, e questa plancia non ha altro. */
  await page.addInitScript(() => {
    const metti = () => {
      const stile = document.createElement("style");
      stile.textContent =
        'nav.tabs .tab[data-tab]:not([data-tab="home"]):not([data-tab="security"]){display:none!important}';
      (document.head || document.documentElement).appendChild(stile);
    };
    if (document.documentElement) metti();
    else document.addEventListener("readystatechange", metti, { once: true });
  });
  const senzaNiente = seme(true);
  senzaNiente.visibility = { home: true, security: false };
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, senzaNiente);
  const sezioni = (quali) =>
    page.evaluate((quali) => {
      localStorage.setItem("cd_sections", JSON.stringify(quali));
      window.cdApplyNavVis?.();
    }, quali);
  /* Prima che arrivi la configurazione: la sola Home. */
  await sezioni({ home: true, security: false });
  /* La sola Home: la barra non c'e'. */
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains("dm-barra-sola")), {
      timeout: 30000,
    })
    .toBe(true);
  expect(await page.evaluate(() => document.querySelector(".page.active")?.id)).toBe("page-home");
  /* Arriva la configurazione, come la applica `refreshRuntimeAfterRestore`. */
  await sezioni({ home: false, security: true });
  await expect
    .poll(() => page.evaluate(() => document.querySelector(".page.active")?.id), {
      timeout: 20000,
    })
    .toBe("page-security");
});
