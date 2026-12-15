/* La matita di una telecamera ha il suo «Salva».
 *
 * Dal campo: «sezione telecamere: se entro in modifica non c'è un salva, ma
 * devo salvare l'intera sezione ogni volta». Dopo la matita il pulsante dice
 * «Salva telecamera» e riscrive quella riga, senza doppioni; «Annulla
 * modifica» svuota il form e il pulsante dopo torna ad aggiungere, senza
 * scrivere sopra la telecamera aperta prima.
 *
 * Le telecamere qui sotto sono finte.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [
      { id: "cam-1", name: "Ingresso", entity: "camera.ingresso", stream: "" },
      { id: "cam-2", name: "Retro", entity: "camera.retro", stream: "" },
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

async function apriLeTelecamere(page) {
  await page.evaluate(() => window.apriConfigEntita());
  /* Le telecamere hanno la loro voce nel menu, sotto la Sicurezza. */
  await page.evaluate(() =>
    document.querySelector('.ed-tab[data-tab="sez4"][data-dm-vista="telecamere"]')?.click(),
  );
  await expect(page.locator("#ed-cam-ent")).toHaveCount(1, { timeout: 15000 });
  await page.evaluate(() => {
    const acc = document.getElementById("ed-cam-ent")?.closest("details.ed-acc");
    if (acc) acc.open = true;
  });
}

const telecamere = (page) =>
  page.evaluate(() => (window.getCameras?.() || []).map((c) => `${c.name}|${c.entity}`));

const matita = (page, indice) =>
  page.evaluate((i) => document.querySelectorAll('[onclick^="edEditCamera("]')[i]?.click(), indice);

const pulsante = (page) => page.locator('#ed-body .ed-btn-add[onclick*="edAddCamera"]');

test("la matita trasforma il pulsante in «Salva telecamera» e salva quella riga", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.evaluate(() => {
    window.alert = () => {};
  });
  await apriLeTelecamere(page);
  await expect(pulsante(page)).toContainText("Aggiungi telecamera");

  await matita(page, 1);
  await expect(page.locator("#ed-cam-ent")).toHaveValue("camera.retro");
  await expect(pulsante(page)).toContainText("Salva telecamera");
  await expect(page.locator("#dm-cam-annulla")).toBeVisible();

  await page.locator("#ed-cam-name").fill("Retro casa");
  await pulsante(page).click();
  await expect
    .poll(() => telecamere(page), { timeout: 10000 })
    .toEqual(["Ingresso|camera.ingresso", "Retro casa|camera.retro"]);
  await expect(pulsante(page)).toContainText("Aggiungi telecamera", { timeout: 10000 });
});

test("«Annulla modifica» fa tornare il pulsante ad aggiungere", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.evaluate(() => {
    window.alert = () => {};
  });
  await apriLeTelecamere(page);

  await matita(page, 0);
  await expect(pulsante(page)).toContainText("Salva telecamera");
  await page.locator("#dm-cam-annulla").click();
  await expect(page.locator("#ed-cam-ent")).toHaveValue("");
  await expect(page.locator("#dm-cam-annulla")).toHaveCount(0);
  await expect(pulsante(page)).toContainText("Aggiungi telecamera");

  await page.locator("#ed-cam-name").fill("Garage");
  /* Il campo dell'entità è vestito da chip: il valore si scrive come lo
   * scrive il selettore, e si annuncia il cambio. */
  await page.evaluate(() => {
    const campo = document.getElementById("ed-cam-ent");
    campo.value = "camera.garage";
    campo.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await pulsante(page).click();
  /* La prima resta com'era: la nuova si accoda. */
  await expect
    .poll(() => telecamere(page), { timeout: 10000 })
    .toEqual(["Ingresso|camera.ingresso", "Retro|camera.retro", "Garage|camera.garage"]);
});
