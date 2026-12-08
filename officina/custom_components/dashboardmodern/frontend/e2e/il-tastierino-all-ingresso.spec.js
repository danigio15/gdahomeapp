/* «Tastierino all'ingresso», sul pannello a muro vero: l'antifurto comincia a
 * contare il tempo per disinserire, e il pannello si sveglia col tastierino
 * aperto. Col codice giusto disinserisce la centrale di quel tastierino;
 * disinserita, il tastierino se ne va da solo. Spento di serie: senza
 * l'interruttore il pannello non apre niente.
 */
import { expect, test } from "@playwright/test";
import { MURO_DI_PROVA, STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

const muro = (page) => page.locator("#dm-muro");
const servizi = (page) => page.evaluate(() => window.__SERVIZI__.slice());

const foto = (testInfo, nome) =>
  process.env.DM_FOTO ? `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` : null;

async function centrale(page, stato, attributi = {}) {
  await page.evaluate(
    ({ stato, attributi }) => {
      const raw = eval("_RAW_STATES");
      const prima = raw["alarm_control_panel.casa"];
      raw["alarm_control_panel.casa"] = {
        ...prima,
        state: stato,
        attributes: { ...prima.attributes, ...attributi },
      };
      window.dispatchEvent(
        new CustomEvent("dashboardmodern:state-changed", {
          detail: { entity_ids: ["alarm_control_panel.casa"] },
        }),
      );
    },
    { stato, attributi },
  );
}

const INSERITA = {
  ...STATI_A_MURO,
  "alarm_control_panel.casa": {
    ...STATI_A_MURO["alarm_control_panel.casa"],
    state: "armed_away",
  },
};

test.describe("il tastierino all'ingresso", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  test("si apre quando l'antifurto conta l'ingresso, e disinserisce col codice", async ({
    page,
  }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, {
      muro: { ...MURO_DI_PROVA, tastierinoAllIngresso: true },
      stati: INSERITA,
    });
    await expect(muro(page)).toBeVisible();
    await centrale(page, "armed_away");
    await expect(muro(page).locator(".mu-fin-codice")).toHaveCount(0);
    await centrale(page, "pending");
    const tastierino = muro(page).locator(".mu-fin-codice");
    await expect(tastierino).toBeVisible();
    await expect(tastierino).toContainText(/Bentornato|Welcome back/);
    const dove = foto(testInfo, "tastierino-all-ingresso");
    if (dove) {
      await page.waitForTimeout(1500);
      await page.screenshot({ path: dove, animations: "disabled" });
    }
    for (const k of ["1", "2", "3", "4", "✓"])
      await muro(page).locator(`[data-mu-cifra="${k}"]`).click();
    expect(await servizi(page)).toEqual([
      {
        domain: "alarm_control_panel",
        service: "alarm_disarm",
        data: { entity_id: "alarm_control_panel.casa", code: "1234" },
      },
    ]);
  });

  test("senza codice c'e' il tasto, e si chiude da solo quando e' disinserito", async ({
    page,
  }, testInfo) => {
    const senzaCodice = {
      ...INSERITA,
      "alarm_control_panel.casa": {
        ...INSERITA["alarm_control_panel.casa"],
        attributes: { friendly_name: "Casa", supported_features: 7, code_format: null },
      },
    };
    await apriLaCasaAMuro(page, testInfo, {
      muro: { ...MURO_DI_PROVA, tastierinoAllIngresso: true },
      stati: senzaCodice,
    });
    await centrale(page, "armed_away");
    await centrale(page, "pending");
    const tasto = muro(page).locator('.mu-finestra [data-mu-fa="allarme"][data-mu-modo="disarm"]');
    await expect(tasto).toBeVisible();
    const dove = foto(testInfo, "ingresso-senza-codice");
    if (dove) {
      await page.waitForTimeout(1500);
      await page.screenshot({ path: dove, animations: "disabled" });
    }
    /* Disinserita da un'altra parte: la finestra se ne va. */
    await centrale(page, "disarmed");
    await expect(muro(page).locator(".mu-finestra")).toHaveCount(0);
  });

  test("spento di serie: l'ingresso non apre niente", async ({ page }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, { muro: MURO_DI_PROVA, stati: INSERITA });
    await centrale(page, "armed_away");
    await centrale(page, "pending");
    await page.waitForTimeout(600);
    await expect(muro(page).locator(".mu-finestra")).toHaveCount(0);
  });
});
