/* «Nella gestione auto prevedi di gestire anche le moto, con i modelli moto.»
 *
 * Il mezzo si sceglieva gia' — Auto o Moto — ma scelta «Moto» le tendine di
 * marca e modello restavano quelle delle automobili. Qui si aggiunge uno
 * scooter col ＋ e si guarda che le tendine seguano la scelta, che il veicolo
 * si salvi con la sua marca, il suo modello e il suo mezzo, e che la scheda
 * abbia le due caselle del mantenitore di carica.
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
    energy: {},
    entityOverrides: { "dm.ev_batteria_auto": "sensor.auto_batteria" },
  },
  visibility: { home: true, ev: true },
};

const UN_AUTO = [
  { name: "Auto di casa", uid: "auto", ov: { "dm.ev_batteria_auto": "sensor.auto_batteria" } },
];

const pannello = (page) => page.locator("#ed-body [data-ev-appearance]");
const marche = (page) =>
  pannello(page)
    .locator("select[data-brand] option")
    .evaluateAll((voci) => voci.map((v) => v.value).filter(Boolean));
const modelli = (page) =>
  pannello(page)
    .locator("select[data-model] option")
    .evaluateAll((voci) => voci.map((v) => v.value).filter(Boolean));

async function foto(page, nome) {
  if (!process.env.DM_FOTO) return;
  await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}.png` });
}

test("scelta «Moto», marche e modelli sono quelli delle moto", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => Boolean(window.cdEvApplyCar?.__dmEvSection), null, {
    timeout: 40_000,
  });
  await page.evaluate((elenco) => {
    localStorage.setItem("cd_ev_cars", JSON.stringify(elenco));
    window.cdEvApplyCar(0);
  }, UN_AUTO);
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    window.apriConfigEntita();
    window.editorSwitch("sez2");
  });
  await expect(page.locator("#ed-body [data-ev-add-new]")).toBeVisible();
  await page.waitForTimeout(1200);
  await page.locator("#ed-body [data-ev-add-new]").click();
  await page.locator("#ed-evcar-name").fill("Scooter");

  /* Finche' e' un'auto, le marche sono quelle delle automobili. */
  await expect(pannello(page)).toHaveAttribute("data-dm-mezzo", "auto");
  const diAuto = await marche(page);
  expect(diAuto.length).toBeGreaterThan(10);
  expect(diAuto).not.toContain("Zontes");

  await page.locator('#ed-body [data-ev-mezzo="moto"]').click();
  await expect(pannello(page)).toHaveAttribute("data-dm-mezzo", "moto");
  await expect(pannello(page).locator(".ed-sec-title")).toContainText("moto");
  const diMoto = await marche(page);
  for (const marca of ["Zontes", "Vespa", "Piaggio"]) expect(diMoto).toContain(marca);
  /* E una marca che fa solo automobili non c'e' piu'. */
  const soloAuto = diAuto.filter((marca) => !diMoto.includes(marca));
  expect(soloAuto.length).toBeGreaterThan(10);

  await pannello(page).locator("select[data-brand]").selectOption("Zontes");
  expect(await modelli(page)).toContain("368G");
  await pannello(page).locator("select[data-model]").selectOption("368G");
  await expect(pannello(page).locator("[data-brand-preview]")).toContainText("368G");

  /* Cambiare idea prima di salvare: tornando ad «Auto» una marca di sole moto
   * se ne va col suo modello, e tornando a «Moto» si sceglie di nuovo. */
  await page.locator('#ed-body [data-ev-mezzo="auto"]').click();
  await expect(pannello(page)).toHaveAttribute("data-dm-mezzo", "auto");
  await expect(pannello(page).locator("select[data-brand]")).toHaveValue("");
  await expect(pannello(page).locator("select[data-model]")).toHaveValue("");
  await page.locator('#ed-body [data-ev-mezzo="moto"]').click();
  await expect(pannello(page)).toHaveAttribute("data-dm-mezzo", "moto");
  await pannello(page).locator("select[data-brand]").selectOption("Zontes");
  await pannello(page).locator("select[data-model]").selectOption("368G");

  /* Le due caselle del mantenitore ci sono, e una moto non ha le portiere. */
  for (const ref of ["dm.ev_mantenitore", "dm.ev_mantenitore_potenza"])
    await expect(page.locator(`#ed-body .ed-slot-in[data-ref="${ref}"]`)).toHaveCount(1);
  await expect(
    page.locator('#ed-body .ed-slot:has(.ed-slot-in[data-ref="dm.ev_portiere"])'),
  ).toBeHidden();
  await pannello(page).scrollIntoViewIfNeeded();
  await foto(page, `moto-config-${testInfo.project.name}`);

  await page.locator("#ed-body [data-ev-save-car]").click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("cd_ev_cars") || "[]").map((uno) => [
          uno.name,
          uno.brand || "",
          uno.model || "",
          uno.mezzo || "",
        ]),
      ),
    )
    .toEqual([
      ["Auto di casa", "", "", ""],
      ["Scooter", "Zontes", "368G", "moto"],
    ]);
});
