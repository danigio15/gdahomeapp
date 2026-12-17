/* «Non trovo l'opzione per abilitare go2rtc.»
 *
 * Il video dritto da go2rtc si accende nella scheda dell'add-on. Chi lo cerca
 * lo cerca nella scheda delle Telecamere della plancia, accanto al «nome
 * stream go2rtc»: lì adesso c'è una riga che dice com'è — acceso, e per quante
 * telecamere, o spento e dove si accende. Senza add-on non dice niente.
 *
 * Con `FOTO_GO2RTC=<cartella>` fotografa il form nei due stati.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [{ id: "r1", name: "Giardino", icon: "🌳", metadata: {} }],
    cameras: [
      { id: "cam1", name: "Giardino", entity: "camera.giardino" },
      { id: "cam2", name: "Ingresso", entity: "camera.ingresso" },
      { id: "cam3", name: "Box auto", entity: "camera.box" },
    ],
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
  visibility: { home: true, security: true },
};

/* L'add-on finto: risponde alla sola domanda `ponte/go2rtc/stato`. */
async function avvia(page, testInfo, risposta) {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 200_000 : 150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60000,
  });
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.evaluate((risposta) => {
    window.__chiesti = [];
    const finto = {
      readyState: 1,
      send(testo) {
        const messaggio = JSON.parse(testo);
        window.__chiesti.push(messaggio);
        if (messaggio.type !== "ponte/go2rtc/stato") return;
        setTimeout(() => {
          const attese = eval("pendingWsCallbacks");
          const gestore = attese[messaggio.id];
          delete attese[messaggio.id];
          const detto =
            risposta === "senza"
              ? {
                  id: messaggio.id,
                  type: "result",
                  success: false,
                  error: { code: "unknown_command", message: "Unknown command." },
                }
              : {
                  id: messaggio.id,
                  type: "result",
                  success: true,
                  result: {
                    acceso: risposta.acceso,
                    telecamere: (messaggio.entita || []).filter((una) =>
                      (risposta.telecamere || []).includes(una),
                    ),
                  },
                };
          gestore?.(detto);
        }, 5);
      },
      close() {},
      addEventListener() {},
      removeEventListener() {},
    };
    window.__socketFinto = finto;
    eval(
      "ws = window.__socketFinto; if (typeof pendingWsCallbacks !== 'object' || !pendingWsCallbacks) pendingWsCallbacks = {};",
    );
  }, risposta);
  await page.evaluate(() => window.apriConfigEntita());
  /* Le telecamere hanno la loro voce nel menu, sotto la Sicurezza. */
  await page.locator('.ed-tab[data-tab="sez4"][data-dm-vista="telecamere"]').dispatchEvent("click");
  const campo = page.locator("#ed-cam-stream");
  await expect(campo).toHaveCount(1, { timeout: 20_000 });
  await campo.evaluate((nodo) => {
    const fisarmonica = nodo.closest("details");
    if (fisarmonica) fisarmonica.open = true;
    nodo.scrollIntoView({ block: "center" });
  });
  return page.locator("#dm-cam-go2rtc-diretto");
}

async function fotografa(page, nome, testInfo) {
  const cartella = process.env.FOTO_GO2RTC;
  if (!cartella) return;
  await page.waitForTimeout(500);
  await page
    .locator("#ed-cam-stream")
    .locator("xpath=ancestor::div[contains(@class,'ed-form')][1]")
    .screenshot({
      path: `${cartella}/${nome}-${testInfo.project.name}.png`,
      animations: "disabled",
    });
}

test("go2rtc spento: la scheda dice dove si accende", async ({ page }, testInfo) => {
  const riga = await avvia(page, testInfo, { acceso: false });
  await expect(riga).toBeVisible({ timeout: 20_000 });
  await expect(riga).toContainText(/Video diretto da go2rtc: spento|Direct video from go2rtc: off/);
  await expect(riga).toContainText(/Indirizzo di go2rtc|go2rtc address/);
  await expect(riga).toContainText("http://192.0.2.10:1984");
  await fotografa(page, "go2rtc-spento", testInfo);
});

test("go2rtc acceso: la scheda dice per quante telecamere", async ({ page }, testInfo) => {
  const riga = await avvia(page, testInfo, {
    acceso: true,
    telecamere: ["camera.giardino", "camera.ingresso"],
  });
  await expect(riga).toBeVisible({ timeout: 20_000 });
  await expect(riga).toContainText(/Video diretto da go2rtc: acceso|Direct video from go2rtc: on/);
  await expect(riga).toContainText(/2 telecamere su 3|2 of 3 cameras/);
  await fotografa(page, "go2rtc-acceso", testInfo);
});

test("senza add-on la scheda non promette niente", async ({ page }, testInfo) => {
  const riga = await avvia(page, testInfo, "senza");
  await expect
    .poll(
      () => page.evaluate(() => window.__chiesti.some((uno) => uno.type === "ponte/go2rtc/stato")),
      {
        timeout: 20_000,
      },
    )
    .toBe(true);
  await page.waitForTimeout(1500);
  await expect(riga).toBeHidden();
});
