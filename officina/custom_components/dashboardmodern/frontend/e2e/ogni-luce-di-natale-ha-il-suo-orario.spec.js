/* Ogni luce di Natale col suo orario.
 *
 * Dal campo: «mi pare che le impostazioni orari siano comuni e non si possano
 * separare in questa scheda». Nella riga di una luce, «✏️» apre anche
 * l'orario: «Come le altre» (di serie), «Orario suo» con accensione,
 * spegnimento e giorni, o «Solo a mano». Si scrive con «Salva luce», e la
 * riga lo dice sotto il nome.
 *
 * La casa qui sotto e' finta: un albero su una presa e le lucine del balcone.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

test.use({ timezoneId: "Europe/Rome", locale: "it-IT" });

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
    entityOverrides: {},
  },
  visibility: { home: true },
};

const FESTE = {
  luci: [
    { entity: "switch.albero", nome: "Albero", tipo: "albero" },
    { entity: "switch.balcone", nome: "Balcone", tipo: "balcone" },
    { entity: "light.presepe", nome: "Presepe", tipo: "presepe" },
  ],
  accendi: { tipo: "tramonto", scarto: 0 },
  spegni: { ora: "23:30" },
};

async function apriLaScheda(page, testInfo) {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.clock.install({ time: Date.parse("2026-11-20T17:00:00Z") });
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60_000,
  });
  await page.evaluate((feste) => {
    const stati = eval("_RAW_STATES");
    for (const [id, nome] of [
      ["switch.albero", "Albero"],
      ["switch.balcone", "Balcone"],
      ["light.presepe", "Presepe"],
    ])
      stati[id] = { entity_id: id, state: "off", attributes: { friendly_name: nome } };
    localStorage.setItem("cd_feste", JSON.stringify(feste));
    window.applyStates?.();
  }, FESTE);
  await page.evaluate(() => window.apriConfigEntita());
  await page.locator('.ed-tab[data-tab="feste"]').dispatchEvent("click");
  const scheda = page.locator("#ed-body .fe-ed");
  await expect(scheda).toBeVisible({ timeout: 20_000 });
  return scheda;
}

const salvate = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("cd_feste")));

async function scatta(page, testInfo, nome, dove) {
  if (!process.env.DM_FOTO) return;
  /* Tutta la finestra, con la parte che conta al centro: la testata della
   * configurazione resta ferma in alto e coprirebbe il ritaglio. */
  await dove.evaluate((nodo) => nodo.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(400);
  await page.screenshot({
    path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png`,
    animations: "disabled",
  });
}

test("il balcone ha il suo orario e il presepe si accende solo a mano", async ({
  page,
}, testInfo) => {
  const scheda = await apriLaScheda(page, testInfo);
  /* Di serie nessuna luce ha un orario suo, e la nota sotto l'orario non c'e'. */
  await expect(scheda.locator("[data-fe-suo]")).toHaveCount(0);
  await expect(scheda.locator("[data-fe-nota-orari]")).toHaveCount(0);

  await scheda.locator('[data-fe-modifica="1"]').click();
  const riga = scheda.locator('[data-fe-scrivi="1"]');
  await expect(riga.locator('[data-fe-modo="comune"]')).toHaveAttribute("aria-pressed", "true");
  /* Chiuso finche' non si sceglie «Orario suo». */
  await expect(riga.locator(".fe-ed-orario-luce")).toBeHidden();
  await riga.locator('[data-fe-modo="suo"]').click();
  await expect(riga.locator(".fe-ed-orario-luce")).toBeVisible();
  /* Si parte dall'orario di tutte: al tramonto, spente alle 23:30. */
  await expect(riga.locator('[data-fe-campo="spegniOra"]')).toHaveValue("23:30");
  await riga.locator('[data-fe-luce-accendi="ora"]').click();
  await riga.locator('[data-fe-campo="accendiOra"]').fill("18:00");
  await riga.locator('[data-fe-campo="spegniOra"]').fill("22:00");
  for (const giorno of [1, 2, 3, 4, 5])
    await riga.locator(`[data-fe-luce-giorno="${giorno}"]`).click();
  await scatta(page, testInfo, "luci-natale-orario-suo-modifica", riga);
  await riga.locator("[data-fe-salva]").click();

  await expect
    .poll(async () => (await salvate(page)).luci[1].orario)
    .toEqual({
      modo: "suo",
      accendi: { tipo: "ora", ora: "18:00", scarto: 0 },
      spegni: { ora: "22:00" },
      giorni: [0, 6],
    });
  const balcone = scheda.locator('[data-fe-riga="1"] [data-fe-suo]');
  await expect(balcone).toContainText("18:00–22:00");
  await expect(balcone).toContainText("S D");

  await scheda.locator('[data-fe-modifica="2"]').click();
  const presepe = scheda.locator('[data-fe-scrivi="2"]');
  await presepe.locator('[data-fe-modo="mano"]').click();
  await presepe.locator("[data-fe-salva]").click();
  await expect.poll(async () => (await salvate(page)).luci[2].orario).toEqual({ modo: "mano" });
  await expect(scheda.locator('[data-fe-riga="2"] [data-fe-suo]')).toContainText("Solo a mano");

  /* L'albero resta com'era, e l'orario di tutte dice per chi vale. */
  const config = await salvate(page);
  expect(config.luci[0].orario).toBeUndefined();
  expect(config.spegni.ora).toBe("23:30");
  await expect(scheda.locator("[data-fe-nota-orari]")).toBeVisible();
  await scatta(page, testInfo, "luci-natale-orari-righe", scheda.locator(".fe-ed-righe"));

  /* E si torna indietro: «Come le altre» toglie l'orario della luce. */
  await scheda.locator('[data-fe-modifica="1"]').click();
  const ancora = scheda.locator('[data-fe-scrivi="1"]');
  await expect(ancora.locator('[data-fe-modo="suo"]')).toHaveAttribute("aria-pressed", "true");
  await expect(ancora.locator('[data-fe-campo="accendiOra"]')).toHaveValue("18:00");
  await ancora.locator('[data-fe-modo="comune"]').click();
  await ancora.locator("[data-fe-salva]").click();
  await expect.poll(async () => (await salvate(page)).luci[1].orario).toBeUndefined();
});
