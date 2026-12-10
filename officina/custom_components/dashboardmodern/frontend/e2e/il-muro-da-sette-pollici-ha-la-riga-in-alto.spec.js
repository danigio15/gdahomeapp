/* Il pannello da 7" largo (lo Shelly Wall Display X2) ha la riga in alto
 * nella testa, e l'azione che alterna un'automazione dice se e' attiva.
 *
 * «Consideraci con un 7 pollici gia' di poter metterci la riga in alto,
 * perche' gli spazi ci sono» e «la scena "auto luce ingresso" se la premi
 * attiva e disattiva l'automazione, ma quel rettangolo non cambia allo stato
 * se e' on o off».
 */
import { expect, test } from "@playwright/test";
import {
  AZIONI_A_MURO,
  MURO_DI_PROVA,
  STATI_A_MURO,
  apriLaCasaAMuro,
} from "./helpers/casa-a-muro.js";

const muro = (page) => page.locator("#dm-muro");

const AUTOMAZIONE = "automation.auto_luce_ingresso";
const STATI = {
  ...STATI_A_MURO,
  [AUTOMAZIONE]: { state: "off", attributes: { friendly_name: "Auto luce ingresso" } },
};
const AZIONI = [
  ...AZIONI_A_MURO,
  { name: "Auto luce ingresso", type: "entity", entity: AUTOMAZIONE },
];
const MURO = {
  attiva: true,
  pagine: [
    MURO_DI_PROVA.pagine[0],
    { id: "p2", modello: "scene", scene: [{ azione: "Auto luce ingresso" }, { azione: "Cena" }] },
  ],
};

test("sul 7 pollici largo la riga in alto sta nella testa; sul 4 pollici no", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await apriLaCasaAMuro(page, testInfo, { stati: STATI, azioni: AZIONI, muro: MURO });
  await expect(muro(page)).toHaveAttribute("data-compatto", "1");
  await expect(muro(page)).toHaveAttribute("data-largo", "1");
  const riga = muro(page).locator(".mu-testa .mu-riga-testa");
  await expect(riga).toBeVisible();
  await expect(riga.locator(".mu-pill").first()).toBeVisible();
  /* La fotografia, dopo il saluto d'apertura. */
  await page.waitForTimeout(3000);
  await page.screenshot({ path: testInfo.outputPath("sette-pollici.png") });

  await page.setViewportSize({ width: 480, height: 480 });
  await expect(muro(page)).toHaveAttribute("data-largo", "");
  await expect(muro(page).locator(".mu-testa .mu-riga-testa")).toBeHidden();
});

test("l'azione che alterna un'automazione dice se e' attiva, e cambia al tocco", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await apriLaCasaAMuro(page, testInfo, { stati: STATI, azioni: AZIONI, muro: MURO });
  await muro(page).locator('[data-mu-pagina="1"]').first().click();
  const carta = muro(page).locator('[data-mu-azione="Auto luce ingresso"]').first();
  await expect(carta).toContainText("Disattivata");
  await expect(carta).not.toHaveClass(/mu-accesa/);
  await carta.click();
  await expect(carta).toContainText(/\bAttiva\b/);
  await expect(carta).toHaveClass(/mu-accesa/);
  expect(await page.evaluate(() => window.__SERVIZI__)).toContainEqual({
    domain: "homeassistant",
    service: "toggle",
    data: { entity_id: "automation.auto_luce_ingresso" },
  });
  await page.screenshot({ path: testInfo.outputPath("automazione.png") });
});

test("il 4x2 scelto sta in quattro colonne sul 7 pollici largo, in tre sul 4 pollici", async ({
  page,
}, testInfo) => {
  /* «Ho selezionato il 4x2, che a video pc lo vedo, ma su di lui no: non mi ci
   * va con 8 rettangoli.» */
  const scene = Array.from({ length: 8 }, (_, i) => ({
    name: `Scena ${i + 1}`,
    type: "scene",
    entity: `scene.s${i + 1}`,
  }));
  const otto = {
    attiva: true,
    pagine: [
      { id: "p1", modello: "scene", griglia: 8, scene: scene.map((a) => ({ azione: a.name })) },
    ],
  };
  await page.setViewportSize({ width: 960, height: 540 });
  await apriLaCasaAMuro(page, testInfo, { stati: STATI, azioni: scene, muro: otto });
  const griglia = muro(page).locator(".mu-g6").first();
  const colonne = () =>
    griglia.evaluate((n) => getComputedStyle(n).getPropertyValue("--mu-col").trim());
  await expect.poll(colonne).toBe("4");
  await expect(griglia).not.toHaveClass(/mu-scorre/);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: testInfo.outputPath("quattro-per-due.png") });
  /* «Sull'8 pollici mi rimane a 3 in orizzontale e scende in basso»: un
   * 1280x800 a densita' 1,5. */
  await page.setViewportSize({ width: 853, height: 533 });
  await expect.poll(colonne).toBe("4");
  await expect(griglia).not.toHaveClass(/mu-scorre/);
  await page.waitForTimeout(1500);
  if (process.env.DM_FOTO)
    await page.screenshot({ path: `${process.env.DM_FOTO}/otto-pollici-4x2.png` });
  await page.setViewportSize({ width: 480, height: 480 });
  await expect.poll(colonne).toBe("3");
  await expect(griglia).toHaveClass(/mu-scorre/);
});
