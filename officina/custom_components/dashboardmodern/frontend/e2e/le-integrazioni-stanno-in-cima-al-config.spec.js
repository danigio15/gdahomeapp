/* «Nella parte iniziale del config metterei una nuova sezione chiamata
 * integrazioni. Dove lì mettere l'auto, che in realtà ha anche le moto,
 * centrali antifurti, e poi struttura anche le integrazioni per inverter,
 * elettrodomestici, per tutto.»
 *
 * Il Config si apre sulle famiglie; da una famiglia si arriva alla marca, e
 * dalla marca alla procedura guidata. Il ponte è finto
 * (`helpers/ponte-delle-integrazioni.js`).
 */
import { expect, test } from "@playwright/test";
import { CASA, apriIlConfig } from "./helpers/ponte-delle-integrazioni.js";

const comandi = (page, tipo) =>
  page.evaluate(
    (tipo) => globalThis.__CASA__.comandi.filter((c) => c.type === `ponte/${tipo}`),
    tipo,
  );
const inizio = (page, famiglia) =>
  page.locator(`#dm-cn-inizio [data-dm-int-famiglia="${famiglia}"]`);
const corpo = (page) => page.locator("#ed-body [data-dm-int-corpo]");

test("il Config si apre con le Integrazioni davanti; una famiglia porta alla marca e alla procedura", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await apriIlConfig(page, testInfo);
  await expect(page.locator("#dm-cn-inizio .dm-cn-area").first()).toHaveAttribute(
    "data-dm-cn-area",
    "integrazioni",
  );
  await expect(inizio(page, "auto")).toContainText("1 collegata");
  await expect(inizio(page, "antifurto")).toContainText("3 marche");
  await expect(inizio(page, "elettrodomestici").locator(".dm-int-punto")).toHaveCount(1);

  await inizio(page, "energia").click();
  await expect(page.locator("#ed-body .dm-int-testa")).toContainText("Inverter e batterie");
  /* Un titolo solo. */
  await expect(page.locator("#ed-body > .dm-cn-testa")).toBeHidden();
  await expect(corpo(page)).toContainText("Inverter tetto");
  await page.locator('#ed-body [data-dm-int-marca="vento"]').click();
  await expect.poll(async () => (await comandi(page, "collega/avvia")).length).toBe(1);
  expect((await comandi(page, "collega/avvia"))[0].handler).toBe("vento");
  const foglio = page.locator("#pg-foglio");
  await foglio.locator("[data-pg-modulo] input").fill("casa.esempio.it");
  await foglio.locator("[data-pg-invia]").evaluate((b) => b.click());
  await expect(corpo(page)).toContainText("«Appena collegata» è collegata.");
  await expect(corpo(page).locator('[data-dm-int-scheda="sez1"]').first()).toBeAttached();
});

test("le nostre: la marca toccata arriva già scritta; quella che manca si aggiunge e chiede il riavvio", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await apriIlConfig(page, testInfo);
  await inizio(page, "auto").click();
  await page.locator('#ed-body [data-marca="moto_di_prova"]').click();
  await expect(page.locator("#pg-foglio select")).toHaveValue("moto_di_prova");
  expect((await comandi(page, "gdaauto/avvia"))[0].handler).toBe("gdaauto");
  await page.locator("#pg-foglio").evaluate((n) => n.parentElement.removeChild(n));
  await page.locator(".ad-velo").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));

  await page.locator("#ed-body .dm-int-indietro").evaluate((b) => b.click());
  await page.locator('#ed-body [data-dm-int-famiglia="antifurto"]').click();
  await page.locator('#ed-body .dm-int-pieno[data-dm-int-nostra="antifurto"]').click();
  await page.locator("#confirm-modal #confirm-ok-btn").click();
  await expect(corpo(page)).toContainText("Riavvia Home Assistant");
  expect((await comandi(page, "antifurto/installa")).length).toBe(1);
});

test("la ricerca trova per marca e per cosa; una voce si apre e si scollega", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await apriIlConfig(page, testInfo);
  await inizio(page, "").click();
  await expect(corpo(page)).toContainText("Cosa vuoi collegare?");
  const cerca = page.locator("#ed-body [data-dm-int-cerca]");
  await cerca.fill("lavatrice");
  await expect(page.locator("#ed-body .dm-int-marca")).toHaveCount(2);
  await cerca.fill("sirena");
  await expect(page.locator("#ed-body .dm-int-marca")).toHaveCount(1);
  await cerca.fill("");
  /* «Da guardare»: la lavatrice che non risponde. */
  await page.locator('#ed-body [data-dm-int-apri="e_lava000001"]').click();
  await expect(corpo(page)).toContainText("Nessuna risposta dal dispositivo");
  await page.locator('#ed-body [data-dm-int-voce="e_lava000001"][data-cosa="elimina"]').click();
  await page.locator("#confirm-modal #confirm-ok-btn").click();
  await expect.poll(async () => (await comandi(page, "collega/elimina")).length).toBe(1);
  await expect(page.locator('#ed-body [data-dm-int-apri="e_lava000001"]')).toHaveCount(0);
});

test("senza Premium le marche di Home Assistant si guardano e basta; senza add-on lo dice", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(200_000);
  const casa = structuredClone(CASA);
  casa.stato.premium = false;
  await apriIlConfig(page, testInfo, { casa });
  await inizio(page, "energia").click();
  await expect(page.locator("#ed-body .dm-int-premium")).toBeVisible();
  await page.locator('#ed-body [data-dm-int-marca="vento"]').click();
  await expect(corpo(page)).toContainText("serve GdAHome Premium");
  expect((await comandi(page, "collega/avvia")).length).toBe(0);

  const altra = await context.newPage();
  await apriIlConfig(altra, testInfo, { senza: "unknown_command" });
  await inizio(altra, "").click();
  await expect(corpo(altra)).toContainText("si collegano dall'add-on GdAHome");
});
