/* «Su Grohe ci sono altri dati che potrebbero stare lì, tipo la rimanenza del
 *  filtro, i litri consumati…» — «Il forno legge la temperatura, sulla cappa
 *  solo l'avvio e la durata.»
 *
 * Il gesto intero, sulla plancia vera: si apre il depuratore, si toccano due
 * dati, si salva, e la card li mostra al posto dell'«Ultimo ciclo». La cappa,
 * che i watt non li dichiara, tiene avvio e durata e smette di promettere
 * consumo e costo che non arriveranno mai.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";
import { clickBottomTab } from "./helpers/navigation.js";

const STATI = [
  { entity_id: "switch.depuratore", state: "off", attributes: { friendly_name: "Depuratore" } },
  {
    entity_id: "sensor.depuratore_filtro_rimanente",
    state: "63",
    attributes: { friendly_name: "Depuratore Filtro rimanente", unit_of_measurement: "%" },
  },
  {
    entity_id: "sensor.depuratore_litri_erogati",
    state: "1234.5",
    attributes: { friendly_name: "Depuratore Litri erogati", unit_of_measurement: "L" },
  },
  { entity_id: "switch.cappa", state: "off", attributes: { friendly_name: "Cappa" } },
];

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [{ id: "room-cucina", name: "Cucina", icon: "mdi:stove" }],
    appliances: [
      {
        id: "appliance-depuratore",
        name: "Depuratore",
        device_type: "generico",
        visual_key: "generico",
        room_id: "room-cucina",
        control_entity: "switch.depuratore",
        /* Come quello del tester: arriva dall'integrazione, che gli porta
         * dietro le sue entita'. */
        device_id: "dev-depuratore",
        device_entities: [
          "switch.depuratore",
          "sensor.depuratore_filtro_rimanente",
          "sensor.depuratore_litri_erogati",
        ],
        entities: [
          "switch.depuratore",
          "sensor.depuratore_filtro_rimanente",
          "sensor.depuratore_litri_erogati",
        ],
      },
      {
        id: "appliance-cappa",
        name: "Cappa",
        device_type: "cappa",
        visual_key: "cappa",
        room_id: "room-cucina",
        control_entity: "switch.cappa",
        entities: ["switch.cappa"],
      },
    ],
    loads: [],
  },
  visibility: { appliances: true },
};

async function avvia(page, testInfo) {
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60_000,
  });
  await page.evaluate((stati) => {
    for (const voce of stati) {
      eval("_RAW_STATES")[voce.entity_id] = structuredClone(voce);
      if (typeof STATES !== "undefined") STATES[voce.entity_id] = structuredClone(voce);
    }
    window.applyStates?.();
  }, STATI);
}

test("i dati scelti prendono il posto dell'ultimo ciclo", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await avvia(page, testInfo);

  await page.evaluate(() => {
    window.apriConfigEntita();
    window.editorSwitch("appliances");
    window.edApplEdit(0);
  });
  const modulo = page.locator("#dm-appliance-editor-modal");
  await expect(modulo).toBeVisible({ timeout: 20_000 });
  const blocco = modulo.locator("[data-appl-dati]");
  await expect(blocco).toHaveCount(1);

  /* L'ordine e' quello dei tocchi: prima i litri, poi il filtro. */
  await blocco.locator('[data-appl-dato="sensor.depuratore_litri_erogati"]').click();
  await blocco.locator('[data-appl-dato="sensor.depuratore_filtro_rimanente"]').click();
  await expect(blocco.locator('[data-appl-dato="sensor.depuratore_litri_erogati"] i')).toHaveText(
    "1",
  );
  await expect(
    blocco.locator('[data-appl-dato="sensor.depuratore_filtro_rimanente"] i'),
  ).toHaveText("2");
  if (process.env.DM_FOTO)
    await blocco.screenshot({
      path: `${process.env.DM_FOTO}/dati-scheda-${testInfo.project.name}.png`,
    });

  await modulo.locator("button[type=submit]").click();
  await expect(modulo).toHaveCount(0, { timeout: 20_000 });
  const salvato = await page.evaluate(() => {
    const stato = JSON.parse(window.localStorage.getItem("dm_dashboard_state") || "{}");
    return stato?.sections?.appliances?.[0]?.dati_ciclo || null;
  });
  expect(salvato).toEqual([
    "sensor.depuratore_litri_erogati",
    "sensor.depuratore_filtro_rimanente",
  ]);

  /* La scheda di configurazione si chiude: e' una finestra sopra la plancia. */
  await page.evaluate(() => document.getElementById("editor-modal")?.remove());
  await clickBottomTab(page, "appliances", testInfo);

  const depuratore = page.locator('.dm-ap-card[data-appliance-id="appliance-depuratore"]');
  await expect(depuratore.locator(".dm-ap-dati")).toBeVisible({ timeout: 20_000 });
  await expect(depuratore.locator(".dm-ap-dati")).toContainText("Litri erogati");
  await expect(depuratore.locator(".dm-ap-dati")).toContainText("1235 L");
  await expect(depuratore.locator(".dm-ap-dati")).toContainText("63%");

  /* La cappa: avvio e durata, e basta. */
  const cappa = page.locator('.dm-ap-card[data-appliance-id="appliance-cappa"]');
  await expect(cappa.locator(".dm-ap-cycle-cell")).toHaveCount(2);
  /* E niente «Potenza attuale 0 W» per sempre: senza sensore non e' una misura. */
  await expect(cappa.locator(".dm-ap-meter")).toHaveCount(0);

  if (process.env.DM_FOTO) {
    await page.waitForTimeout(800);
    await depuratore.scrollIntoViewIfNeeded();
    await depuratore.screenshot({
      path: `${process.env.DM_FOTO}/dati-depuratore-${testInfo.project.name}.png`,
    });
    await cappa.scrollIntoViewIfNeeded();
    await cappa.screenshot({
      path: `${process.env.DM_FOTO}/dati-cappa-${testInfo.project.name}.png`,
    });
  }
});
