import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

/* Il Config nuovo parte dalla pagina iniziale, ma chi chiede un posto preciso
 * ci arriva.
 *
 *  - Chi apre il Config chiedendo una scheda la vede, anche quando e' proprio
 *    quella da cui il Config partirebbe: in una plancia con poche sezioni e'
 *    Impostazioni, e «Impostazioni» deve aprire Impostazioni, non l'indice.
 *  - La ricerca e la guida portano a un campo: se sta in una parte di
 *    Impostazioni che non si vede, si apre quella parte. */
const seme = {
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

async function apriLaPlancia(page, testInfo) {
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme);
}

test("aperto da solo parte dall'indice, aperto su una scheda va nella scheda", async ({
  page,
}, testInfo) => {
  await apriLaPlancia(page, testInfo);
  await page.evaluate(() => window.apriConfigEntita());
  await expect(page.locator("#editor-modal")).toHaveAttribute("data-dm-cn", "inizio");
  await expect(page.locator("#dm-cn-inizio")).toBeVisible();
  const partenza = await page.evaluate(
    () => document.querySelector("#editor-modal .ed-tab.active")?.dataset.tab,
  );
  expect(partenza).toBeTruthy();

  await page.evaluate(() => window.forceClose("editor-modal"));
  await page.evaluate((scheda) => {
    window.apriConfigEntita();
    window.editorSwitch(scheda);
  }, partenza);
  await expect(page.locator("#editor-modal")).toHaveAttribute("data-dm-cn", "scheda");
  await expect(page.locator("#dm-cn-inizio")).toHaveCount(0);
  await expect(page.locator("#ed-body .dm-cn-testa")).toBeVisible();
});

test("la ricerca porta un campo nascosto nella sua parte", async ({ page }, testInfo) => {
  await apriLaPlancia(page, testInfo);
  await page.evaluate(() => {
    window.apriConfigEntita();
    window.editorSwitch("visib");
  });
  await expect(page.locator('[data-dm-cn-parte-di="generali"]')).toHaveClass(/active/);
  const elenco = page.locator("#dm-elenco-sezioni");
  await expect(elenco).toBeAttached();
  await expect(elenco).toBeHidden();

  /* Lo stesso aggancio che usano la ricerca e la guida prima di accendere un
   * campo. */
  expect(
    await page.evaluate(() =>
      window.dmMostraLaVoceDi(document.getElementById("dm-elenco-sezioni")),
    ),
  ).toBe(true);
  await expect(page.locator('[data-dm-cn-parte-di="sezioni"]')).toHaveClass(/active/);
  await expect(elenco).toBeVisible();
});
