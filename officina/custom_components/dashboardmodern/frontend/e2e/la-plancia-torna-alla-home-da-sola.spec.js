/* «Un timer selezionabile: se uno è in una sezione e non torna in Home, la
 * plancia lo fa in automatico dopo un tot di tempo» (#654).
 *
 * Con un browser vero e l'orologio in mano: spenta di serie non si muove;
 * scelta dalle ⚙️ Impostazioni, a tempo scaduto apre la Home; un tocco fa
 * ripartire il conto; col Config o una finestra aperta aspetta.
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
    energy: { house: { power: "sensor.casa_w" } },
    entityOverrides: {},
  },
  visibility: { home: true, energy: true },
};

/* Un mercoledì di ottobre, di pomeriggio. */
const ADESSO = new Date(2026, 9, 14, 15, 0);

async function avvia(page, testInfo) {
  test.setTimeout(120_000);
  await page.clock.install({ time: ADESSO });
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
  const mago = page.locator("#setup-wizard");
  await mago.waitFor({ state: "attached", timeout: 15_000 }).catch(() => {});
  await mago.evaluateAll((nodi) => nodi.forEach((nodo) => nodo.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_TORNA_ALLA_HOME__?.installed === true);
}

const paginaAperta = (page) =>
  page.evaluate(() => document.querySelector(".page.active")?.id || "");

/* Si va su Energia come ci va chi tocca la barra: la voce, col suo gestore. */
async function vaiSuEnergia(page) {
  await page.evaluate(() => {
    document.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    document.querySelector('.tab[data-tab="energy"]').click();
  });
  await expect.poll(() => paginaAperta(page)).toBe("page-energy");
}

const tocca = (page) =>
  page.evaluate(() => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));

async function scegliDalleImpostazioni(page, minuti) {
  await page.evaluate(() => {
    if (!document.getElementById("editor-modal")?.classList.contains("show")) apriConfigEntita();
  });
  await page.locator('.ed-tab[data-tab="visib"]').first().dispatchEvent("click");
  const tendina = page.locator("#dm-torna-home [data-dm-torna-scelta]");
  await expect(tendina).toBeVisible();
  await tendina.selectOption(String(minuti));
  return tendina;
}

test("spenta di serie: resta sulla pagina dov'è, anche dopo un'ora", async ({ page }, testInfo) => {
  await avvia(page, testInfo);
  expect(await page.evaluate(() => localStorage.getItem("dm_torna_alla_home"))).toBeNull();
  await vaiSuEnergia(page);
  await page.clock.fastForward("01:00:00");
  await page.waitForTimeout(300);
  expect(await paginaAperta(page)).toBe("page-energy");
});

test("scelta dalle Impostazioni, a tempo scaduto apre la Home; un tocco fa ripartire il conto", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);

  /* Il comando: sotto l'intestazione fissa, nasce su «Mai», e scrive su
   * questo apparecchio. */
  await page.evaluate(() => apriConfigEntita());
  await page.locator('.ed-tab[data-tab="visib"]').first().dispatchEvent("click");
  const tendina = page.locator("#dm-torna-home [data-dm-torna-scelta]");
  await expect(tendina).toBeVisible();
  await expect(tendina).toHaveValue("0");
  expect(await tendina.locator("option").allTextContents()).toEqual([
    "Mai",
    "Dopo 1 minuto",
    "Dopo 2 minuti",
    "Dopo 5 minuti",
    "Dopo 10 minuti",
    "Dopo 15 minuti",
    "Dopo 30 minuti",
  ]);
  expect(
    await page.evaluate(() => {
      const blocchi = [...document.querySelectorAll("#ed-body > [data-dm-ordine]")].map(
        (n) => n.id,
      );
      return blocchi.indexOf("dm-torna-home") - blocchi.indexOf("dm-testa-fissa");
    }),
    "sta subito sotto l'intestazione fissa",
  ).toBe(1);
  await tendina.selectOption("5");
  expect(await page.evaluate(() => localStorage.getItem("dm_torna_alla_home"))).toBe("5");
  /* La scelta non viaggia: non è fra le caselle della configurazione. */
  expect(
    await page.evaluate(() =>
      Object.keys(DashboardModernModules.store.getState() || {}).some((k) => /torna/i.test(k)),
    ),
  ).toBe(false);

  /* Col Config aperto il tempo passa e non succede niente. */
  await page.evaluate(() => document.querySelector('.tab[data-tab="energy"]').click());
  await page.clock.fastForward("06:00");
  await page.waitForTimeout(200);
  expect(await paginaAperta(page), "col Config aperto non torna").toBe("page-energy");

  /* Chiuso il Config senza toccare altro, al giro dopo torna. */
  await page.evaluate(() => window.forceClose("editor-modal"));
  await page.clock.fastForward("00:31");
  await expect.poll(() => paginaAperta(page), "chiuso il Config torna").toBe("page-home");

  /* Di nuovo su Energia: a quattro minuti resta, un tocco sposta la
   * scadenza, e cinque minuti dopo quel tocco torna. */
  await vaiSuEnergia(page);
  await page.clock.fastForward("04:00");
  await page.waitForTimeout(200);
  expect(await paginaAperta(page), "prima del tempo resta").toBe("page-energy");
  await tocca(page);
  await page.clock.fastForward("04:00");
  await page.waitForTimeout(200);
  expect(await paginaAperta(page), "il tocco ha fatto ripartire il conto").toBe("page-energy");
  await page.clock.fastForward("01:05");
  await expect
    .poll(() => paginaAperta(page), "cinque minuti dopo l'ultimo tocco")
    .toBe("page-home");

  /* E si rimette su «Mai»: da lì in poi non torna più. */
  await scegliDalleImpostazioni(page, 0);
  expect(await page.evaluate(() => localStorage.getItem("dm_torna_alla_home"))).toBe("0");
  await page.evaluate(() => window.forceClose("editor-modal"));
  await vaiSuEnergia(page);
  await page.clock.fastForward("45:00");
  await page.waitForTimeout(200);
  expect(await paginaAperta(page), "rimessa su «Mai» non torna").toBe("page-energy");
});

test("con una finestra aperta aspetta, e torna quando si chiude", async ({ page }, testInfo) => {
  await avvia(page, testInfo);
  await scegliDalleImpostazioni(page, 1);
  await page.evaluate(() => window.forceClose("editor-modal"));
  await vaiSuEnergia(page);

  /* La finestra del meteo, aperta come la apre il guscio. */
  await page.evaluate(() => document.getElementById("weather-modal").classList.add("show"));
  await expect(page.locator("#weather-modal")).toBeVisible();
  await page.clock.fastForward("03:00");
  await page.waitForTimeout(200);
  expect(await paginaAperta(page), "con la finestra aperta non torna").toBe("page-energy");

  /* Si chiude da sola — nessun tocco — e al giro dopo la plancia torna. */
  await page.evaluate(() => document.getElementById("weather-modal").classList.remove("show"));
  await expect(page.locator("#weather-modal")).toBeHidden();
  await page.clock.fastForward("00:31");
  await expect.poll(() => paginaAperta(page), "chiusa la finestra torna").toBe("page-home");
});

test("la scelta resta dopo aver ricaricato, e torna alla Home in cima alla pagina", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);
  await scegliDalleImpostazioni(page, 2);
  await page.evaluate(() => window.forceClose("editor-modal"));
  await page.reload();
  await page.waitForFunction(() => window.__DASHBOARDMODERN_TORNA_ALLA_HOME__?.installed === true);
  expect(await page.evaluate(() => window.__DASHBOARDMODERN_TORNA_ALLA_HOME__.minuti)).toBe(2);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await vaiSuEnergia(page);
  await page.evaluate(() => {
    const lungo = document.createElement("div");
    lungo.style.height = "3000px";
    document.getElementById("page-energy").append(lungo);
    window.scrollTo(0, 1200);
  });
  await page.clock.fastForward("02:05");
  await expect.poll(() => paginaAperta(page)).toBe("page-home");
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(0);
});
