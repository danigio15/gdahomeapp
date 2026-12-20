/* «Anche le finestre, che le vede porte, non riesco a rinominarle. Le
 * aggiungo su "altre letture" della stanza "ingresso" della plancia a muro, ma
 * mi mette l'entita' e non il nome.»
 *
 * Due contatti che l'integrazione chiama `door` e a cui non da' un nome: nel
 * Config del muro ognuno ha il suo nome e «Porta / Finestra», il muro li
 * chiama come scritto e li conta come finestre. Senza scriverli, valgono il
 * nome e il tipo della scheda Varchi della plancia.
 */
import { expect, test } from "@playwright/test";
import { STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

const muro = (page) => page.locator("#dm-muro");

const STATI = {
  ...STATI_A_MURO,
  "binary_sensor.zona_7": { state: "on", attributes: { device_class: "door" } },
  "binary_sensor.zona_8": { state: "off", attributes: { device_class: "door" } },
  "lock.serratura_1": { state: "locked", attributes: {} },
};
const LETTURE = ["binary_sensor.zona_7", "binary_sensor.zona_8"];

const apri = (page, testInfo, ingresso = {}, caselle = {}) =>
  apriLaCasaAMuro(page, testInfo, {
    muro: {
      attiva: true,
      pagine: [{ id: "ing", modello: "ingresso", ingresso: { letture: LETTURE, ...ingresso } }],
    },
    stati: STATI,
    caselle,
  });

test.describe("le altre letture del muro si rinominano", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  test("nel Config ogni lettura ha il suo nome e porta o finestra, e si salva", async ({
    page,
  }, testInfo) => {
    await apri(page, testInfo);
    await page.evaluate(() => window.apriConfigEntita());
    await page.locator('.ed-tab[data-tab="muro"]').dispatchEvent("click");
    const body = page.locator("#ed-body");
    const apriPagina = body.locator('[data-mu-ed-apri="0"]');
    if ((await apriPagina.getAttribute("aria-expanded")) !== "true") await apriPagina.click();
    const campo = (via) => body.locator(`[data-mu-ed-campo="${via}"]`);
    const via = "pagine.0.ingresso.letture";
    /* Il nome vuoto mostra quello di adesso; il tipo vuoto, quello di Home
     * Assistant. */
    await expect(campo(`${via}.0.nome`)).toHaveValue("");
    await expect(campo(`${via}.0.nome`)).toHaveAttribute("placeholder", "Nome sul muro");
    await expect(campo(`${via}.0.tipo`).locator("option").first()).toHaveText(/Porta · di serie/);
    /* Con il muro acceso la pagina sotto l'editor e' nascosta, e Playwright
     * non scrive nei campi: si scrive come fa chi digita, valore ed evento. */
    const scrivi = (dove, valore, evento = "input") =>
      campo(dove).evaluate(
        (casella, [scritto, tipo]) => {
          casella.value = scritto;
          casella.dispatchEvent(new Event(tipo, { bubbles: true }));
        },
        [valore, evento],
      );
    await scrivi(`${via}.0.nome`, "Finestra cucina");
    await scrivi(`${via}.1.nome`, "Finestra bagno");
    await scrivi(`${via}.0.tipo`, "finestra", "change");
    await scrivi(`${via}.1.tipo`, "finestra", "change");
    /* Spostata con le frecce, la lettura si porta dietro il suo nome. */
    await body
      .locator(`[data-mu-ed-sposta="${via}"][data-mu-ed-da="1"][data-mu-ed-verso="-1"]`)
      .dispatchEvent("click");
    await expect(campo(`${via}.0`)).toHaveValue("binary_sensor.zona_8");
    await expect(campo(`${via}.0.nome`)).toHaveValue("Finestra bagno");
    await expect(campo(`${via}.0.tipo`)).toHaveValue("finestra");
    await body.locator("[data-dm-save-all]").dispatchEvent("click");
    await expect
      .poll(() =>
        page.evaluate(() => JSON.parse(localStorage.getItem("cd_muro")).pagine[0].ingresso),
      )
      .toMatchObject({
        letture: ["binary_sensor.zona_8", "binary_sensor.zona_7"],
        nomiLetture: {
          "binary_sensor.zona_7": "Finestra cucina",
          "binary_sensor.zona_8": "Finestra bagno",
        },
        tipiLetture: { "binary_sensor.zona_7": "finestra", "binary_sensor.zona_8": "finestra" },
      });
  });

  test("sul muro: il nome scritto e il conto delle finestre", async ({ page }, testInfo) => {
    await apri(page, testInfo, {
      nomiLetture: {
        "binary_sensor.zona_7": "Finestra cucina",
        "binary_sensor.zona_8": "Finestra bagno",
      },
      tipiLetture: { "binary_sensor.zona_7": "finestra", "binary_sensor.zona_8": "finestra" },
    });
    const conto = muro(page).locator(".mu-ing-conto");
    await expect(conto).toHaveText(/Finestre aperte:\s*1/);
    await conto.click();
    await expect(muro(page).locator(".mu-ing-riga .mu-n")).toHaveText([
      "Finestra cucina",
      "Finestra bagno",
    ]);
    await expect(muro(page).locator(".mu-fin-clima")).not.toContainText("binary_sensor.");
  });

  test("senza scriverli, il nome e il tipo della scheda Varchi", async ({ page }, testInfo) => {
    await apri(
      page,
      testInfo,
      {},
      {
        cd_varchi: {
          righe: [
            { entity: "binary_sensor.zona_7", name: "Finestra cucina", icon: "", tipo: "finestra" },
            { entity: "binary_sensor.zona_8", name: "Finestra bagno", icon: "", tipo: "finestra" },
          ],
        },
      },
    );
    const conto = muro(page).locator(".mu-ing-conto");
    await expect(conto).toHaveText(/Finestre aperte:\s*1/);
    await conto.click();
    await expect(muro(page).locator(".mu-ing-riga .mu-n")).toHaveText([
      "Finestra cucina",
      "Finestra bagno",
    ]);
  });

  test("una serratura fra le letture e i comandi: il tasto porta il nome scritto", async ({
    page,
  }, testInfo) => {
    await apri(page, testInfo, {
      letture: [...LETTURE, "lock.serratura_1"],
      comandi: ["lock.serratura_1"],
      nomiLetture: { "lock.serratura_1": "Portoncino" },
    });
    const tasto = muro(page).locator('.mu-ing-comando[data-mu-voce="lock.serratura_1"]');
    await expect(tasto).toContainText("Portoncino");
    await expect(tasto).not.toContainText("lock.");
  });
});
