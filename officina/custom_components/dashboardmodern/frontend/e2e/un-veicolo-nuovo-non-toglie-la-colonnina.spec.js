/* «Ho associato il secondo veicolo e mi sono scomparse le ricariche auto.»
 *
 * La pagina Auto diceva «Per lo storico serve l'energia erogata dalla
 * colonnina»: la casella «Energia wallbox oggi» non c'era piu'. L'aveva
 * tolta il «＋ Nuovo veicolo»: svuotava TUTTI i campi `dm.ev_*` della scheda,
 * anche quelli della colonnina — che sono della casa e non del veicolo — e il
 * salvataggio, che rilegge ogni campo e per quelli vuoti cancella la casella,
 * la toglieva alla casa. Con lei se ne andavano dalla mappa viva anche le
 * caselle dell'auto in uso, finche' qualcuno non la rimetteva in uso.
 *
 * Qui c'e' un'auto con la sua colonnina; si aggiunge uno scooter col ＋, e si
 * guarda che la casa sappia ancora tutto quello che sapeva.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const COLONNINA = {
  "dm.ev_energia_wallbox_oggi": "sensor.colonnina_energia_oggi",
  "dm.ev_potenza_wallbox": "sensor.colonnina_potenza",
  "dm.ev_cavo_collegato": "binary_sensor.colonnina_cavo",
};
const DELL_AUTO = { "dm.ev_batteria_auto": "sensor.suv_batteria" };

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
    energy: {},
    entityOverrides: { ...COLONNINA, ...DELL_AUTO },
  },
  visibility: { home: true, ev: true },
};

const laCasa = (page) =>
  page.evaluate(() => ({
    mappa: JSON.parse(localStorage.getItem("cd_entity_overrides") || "{}"),
    veicoli: JSON.parse(localStorage.getItem("cd_ev_cars") || "[]").map((uno) => ({
      nome: uno.name,
      ov: uno.ov || {},
    })),
    energia: window.resolveEntity("dm.ev_energia_wallbox_oggi"),
  }));

test("aggiungere un secondo veicolo non toglie la colonnina alla casa", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => Boolean(window.cdEvApplyCar?.__dmEvSection), null, {
    timeout: 40_000,
  });
  await page.evaluate((ov) => {
    localStorage.setItem("cd_ev_cars", JSON.stringify([{ name: "SUV", uid: "suv", ov }]));
    window.cdEvApplyCar(0);
  }, DELL_AUTO);
  await page.waitForTimeout(800);
  expect((await laCasa(page)).mappa).toMatchObject({ ...COLONNINA, ...DELL_AUTO });

  await page.evaluate(() => {
    window.apriConfigEntita();
    window.editorSwitch("sez2");
  });
  await expect(page.locator("#ed-body [data-ev-add-new]")).toBeVisible();
  await page.waitForTimeout(1200);
  await page.locator("#ed-body [data-ev-add-new]").click();

  /* La scheda del veicolo nuovo e' vuota — tranne la colonnina, che e' di
   * casa e si vede com'e'. */
  await expect(
    page.locator('#ed-body .ed-slot-in[data-ref="dm.ev_batteria_auto"]').first(),
  ).toHaveValue("");
  await expect(
    page.locator('#ed-body .ed-slot-in[data-ref="dm.ev_energia_wallbox_oggi"]').first(),
  ).toHaveValue(COLONNINA["dm.ev_energia_wallbox_oggi"]);

  await page.locator("#ed-evcar-name").fill("Scooter");
  await page.locator("#ed-body [data-ev-save-car]").click();
  await expect
    .poll(async () => (await laCasa(page)).veicoli.map((uno) => uno.nome))
    .toEqual(["SUV", "Scooter"]);

  const dopo = await laCasa(page);
  /* La colonnina c'e' ancora, e lo storico delle ricariche ha da dove leggere. */
  expect(dopo.mappa).toMatchObject(COLONNINA);
  expect(dopo.energia).toBe(COLONNINA["dm.ev_energia_wallbox_oggi"]);
  /* La mappa viva e' ancora quella dell'auto in uso, non dello scooter nato vuoto. */
  expect(dopo.mappa).toMatchObject(DELL_AUTO);
  /* E lo scooter non si e' preso ne' l'una ne' l'altra. */
  expect(dopo.veicoli[1].ov).toEqual({});
  expect(dopo.veicoli[0].ov).toMatchObject(DELL_AUTO);
});
