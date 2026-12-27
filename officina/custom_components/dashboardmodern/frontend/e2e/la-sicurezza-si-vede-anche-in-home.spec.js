/* «Verifica che le cose legate alla sezione Sicurezza le vedo anche in Home.»
 *
 * Nella scheda della Sicurezza si scrivono quattro cose che promettono di
 * farsi vedere anche in Home: l'interruttore che dice «è scattato», i tasti
 * d'inserimento su misura, i testi dell'impianto (lo stato e le anomalie) e i
 * modi da mostrare. Qui si guarda la Home vera, sul computer e sul telefono:
 * la tessera, la sua finestra e la riga sotto il meteo.
 *
 * Con `FOTO_SICUREZZA=<cartella>` fotografa la Home nei due stati.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const seme = (centrale = true) => ({
  schema_version: 4,
  sections: {
    rooms: [{ id: "r1", name: "Cucina", icon: "🍳", metadata: {} }],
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
    entityOverrides: centrale ? { "dm.security_centrale_allarme": "alarm_control_panel.casa" } : {},
  },
  visibility: { home: true, security: true },
});

const MINUTO = 60000;
const ADESSO_DELLE_FOTO = "2026-10-14T18:22:00";
const adesso = () =>
  process.env.FOTO_SICUREZZA ? new Date(ADESSO_DELLE_FOTO).getTime() : Date.now();

function stati({
  scattato = false,
  centrale = "armed_away",
  anomalia = "Batteria bassa zona 3",
} = {}) {
  const fa = (minuti) => new Date(adesso() - minuti * MINUTO).toISOString();
  const voce = (entity_id, state, attributes, minuti = 30) => [
    entity_id,
    { entity_id, state, attributes, last_changed: fa(minuti), last_updated: fa(minuti) },
  ];
  return Object.fromEntries([
    voce(
      "alarm_control_panel.casa",
      centrale,
      { friendly_name: "Centrale", supported_features: 15, code_format: "number" },
      95,
    ),
    voce(
      "switch.antifurto_scattato",
      scattato ? "on" : "off",
      { friendly_name: "Antifurto scattato" },
      scattato ? 1 : 300,
    ),
    voce(
      "binary_sensor.finestra_cucina",
      scattato ? "on" : "off",
      { friendly_name: "Finestra cucina", device_class: "window" },
      scattato ? 1 : 300,
    ),
    voce("script.attiva_grate", "off", { friendly_name: "Attiva grate" }),
    voce("sensor.stato_impianto", "Inserito perimetrale", { friendly_name: "Stato impianto" }),
    voce("sensor.anomalie_impianto", anomalia, { friendly_name: "Anomalie impianto" }),
    voce("sensor.anomalie_sirena", "OK", { friendly_name: "Anomalie sirena" }),
  ]);
}

async function metti(page, s) {
  await page.evaluate((s) => {
    Object.assign(eval("_RAW_STATES"), s);
    window.applyStates?.();
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  }, s);
}

async function avvia(
  page,
  testInfo,
  { centrale = true, tasti = true, testi = true, modi = null } = {},
) {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 200_000 : 150_000);
  /* Le foto si fanno in un giorno qualunque: senza le luci delle feste. */
  if (process.env.FOTO_SICUREZZA) await page.clock.setFixedTime(new Date(ADESSO_DELLE_FOTO));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme(centrale));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60000,
  });
  await page.evaluate(
    ({ tasti, testi, modi }) => {
      localStorage.setItem(
        "cd_antifurto_scattato",
        JSON.stringify({ entita: "switch.antifurto_scattato", zona: "" }),
      );
      if (tasti)
        localStorage.setItem(
          "cd_antifurto_su_misura",
          JSON.stringify([{ id: "grate", nome: "Grate", entita: "script.attiva_grate" }]),
        );
      if (testi)
        localStorage.setItem(
          "cd_testi_sicurezza",
          JSON.stringify({
            home: testi !== "spenti",
            righe: [
              { entity: "sensor.stato_impianto", tipo: "stato" },
              { entity: "sensor.anomalie_impianto", tipo: "anomalie", etichetta: "Anomalie" },
              { entity: "sensor.anomalie_sirena", tipo: "anomalie", etichetta: "Sirena" },
            ],
          }),
        );
      if (modi) localStorage.setItem("cd_antifurto_modi", JSON.stringify(modi));
    },
    { tasti, testi, modi },
  );
  await metti(page, stati());
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForTimeout(900);
}

const tessera = (page) => page.locator('#dm-widgets .dm-tile[data-dm-widget="sicurezza"]');

async function apri(page) {
  const finestra = page.locator("#dm-widget-popup");
  await expect(tessera(page)).toBeVisible();
  await tessera(page).evaluate((nodo) => nodo.click());
  await expect(finestra).toHaveAttribute("data-dm-popup-of", "sicurezza");
  await expect(finestra.locator(".dm-f-sicurezza")).toBeVisible();
  return finestra;
}

async function fotografa(page, nome, testInfo) {
  const cartella = process.env.FOTO_SICUREZZA;
  if (!cartella) return;
  /* Con l'orologio fermo la schermata d'avvio non se ne va da sola: conta il
   * tempo passato, e qui non passa. Sotto la plancia c'è già tutta. */
  await page.locator("#cd-boot-overlay").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForTimeout(700);
  await page.screenshot({
    path: `${cartella}/${nome}-${testInfo.project.name}.png`,
    animations: "disabled",
  });
}

test("a riposo: la tessera dice lo stato, sotto il meteo c'è solo l'anomalia che parla", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);
  await expect(tessera(page)).toBeVisible({ timeout: 20_000 });
  await expect(tessera(page)).toContainText(/Inserito|Armed/);
  /* Lo stato dell'impianto si legge in Home: nella didascalia della tessera
   * dove la didascalia si vede, altrimenti nella riga sotto il meteo. */
  const righe = page.locator("#page-home .dm-sic-testo");
  await expect(righe.filter({ hasText: "Batteria bassa zona 3" })).toHaveCount(1, {
    timeout: 15_000,
  });
  const didascalia = tessera(page).locator("[data-dm-tile-caption]");
  const siVede = await didascalia.evaluateAll((nodi) =>
    nodi.some((nodo) => nodo.getClientRects().length > 0),
  );
  if (siVede) await expect(didascalia).toContainText("Inserito perimetrale");
  else await expect(righe.filter({ hasText: "Inserito perimetrale" })).toHaveCount(1);
  /* «OK» non dice niente: la sirena non ha una riga. */
  await expect(righe.filter({ hasText: "Sirena" })).toHaveCount(0);
  await fotografa(page, "riposo", testInfo);

  /* Nella finestra della tessera: i modi della centrale e il tasto su misura. */
  const finestra = await apri(page);
  await expect(finestra.locator(".dm-f-sicurezza-modo", { hasText: "Grate" })).toBeVisible();
  await expect(
    finestra.locator('.dm-f-sicurezza-modo[data-dm-w-alarm="alarm_arm_home"]'),
  ).toHaveCount(1);
  await fotografa(page, "finestra", testInfo);
});

test("con un'anomalia la tessera è ambra; passata l'anomalia torna del suo colore", async ({
  page,
}, testInfo) => {
  const AMBRA = /f59e0b|245, ?158, ?11/;
  const stile = () =>
    tessera(page).evaluate((nodo) => (nodo.getAttribute("style") || "").toLowerCase());
  await avvia(page, testInfo);
  await expect(tessera(page)).toContainText(/Inserito|Armed/, { timeout: 20_000 });
  /* «Se c'è qualcosa si colora il widget» (#665): ambra, non rossa, e la
   * tessera chiede attenzione senza dire «Allarme!». */
  await expect(tessera(page)).toHaveAttribute("data-alert", "true");
  await expect.poll(stile).toMatch(AMBRA);
  await expect(tessera(page)).not.toContainText(/Allarme!|Alarm!/);
  await fotografa(page, "anomalia", testInfo);
  /* L'anomalia rientra: la tessera non segnala più niente. */
  await metti(page, stati({ anomalia: "Nessuna anomalia" }));
  await expect(tessera(page)).toHaveAttribute("data-alert", "false", { timeout: 15_000 });
  await expect.poll(stile).not.toMatch(AMBRA);
  /* E torna: ambra di nuovo, senza ricaricare la pagina. */
  await metti(page, stati({ anomalia: "Batteria bassa zona 3" }));
  await expect(tessera(page)).toHaveAttribute("data-alert", "true", { timeout: 15_000 });
  await expect.poll(stile).toMatch(AMBRA);
});

test("«Mostra in Home» spento: la tessera non si colora per un'anomalia che la Home non dice", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, { testi: "spenti" });
  await expect(tessera(page)).toContainText(/Inserito|Armed/, { timeout: 20_000 });
  await expect(tessera(page)).toHaveAttribute("data-alert", "false");
});

test("scattato: la tessera della Home diventa rossa e dice «Allarme!»", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);
  await expect(tessera(page)).toContainText(/Inserito|Armed/, { timeout: 20_000 });
  await metti(page, stati({ scattato: true }));
  await expect(tessera(page)).toContainText(/Allarme!|Alarm!/, { timeout: 15_000 });
  /* Rossa: il colore della tessera e' quello dell'allarme, non il verde. */
  const colore = await tessera(page).evaluate((nodo) => nodo.getAttribute("style") || "");
  expect(colore.toLowerCase()).toMatch(/dc2626|e11d48|220, ?38, ?38|225, ?29, ?72/);
  await fotografa(page, "scattato", testInfo);
  /* E la finestra lo dice in testa. */
  const finestra = await apri(page);
  await expect(finestra.locator(".dm-f-sicurezza-stato")).toHaveText(/Allarme!|Alarm!/);
  await fotografa(page, "scattato-finestra", testInfo);
  /* Tornato a riposo, torna com'era. */
  await page.locator("#dm-widget-popup [data-dm-widget-close]").first().click();
  await metti(page, stati({ scattato: false }));
  await expect(tessera(page)).toContainText(/Inserito|Armed/, { timeout: 15_000 });
});

test("solo l'interruttore dello scattato: la tessera c'è, rossa, finché suona", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, { centrale: false, tasti: false, testi: false });
  /* Senza centrale e senza tasti la `alarm_control_panel.casa` degli stati non
   * e' di nessuno: a riposo la Sicurezza in Home non ha una tessera. */
  await expect(tessera(page)).toHaveCount(0);
  await metti(page, stati({ scattato: true }));
  await expect(tessera(page)).toBeVisible({ timeout: 15_000 });
  await expect(tessera(page)).toContainText(/Allarme!|Alarm!/);
  await fotografa(page, "solo-scattato", testInfo);
  await metti(page, stati({ scattato: false }));
  await expect(tessera(page)).toHaveCount(0, { timeout: 15_000 });
});

test("i modi tolti dalla Sicurezza non ci sono nemmeno nella finestra della Home", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, { modi: ["night"] });
  const finestra = await apri(page);
  await expect(
    finestra.locator('.dm-f-sicurezza-modo[data-dm-w-alarm="alarm_arm_home"]'),
  ).toHaveCount(1);
  await expect(
    finestra.locator('.dm-f-sicurezza-modo[data-dm-w-alarm="alarm_arm_night"]'),
  ).toHaveCount(0);
});

test("«Mostra in Home» spento: i testi restano nella Sicurezza e basta", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, { testi: "spenti" });
  await expect(tessera(page)).toContainText(/Inserito|Armed/, { timeout: 20_000 });
  await page.waitForTimeout(2500);
  await expect(page.locator("#page-home .dm-sic-testo")).toHaveCount(0);
  await expect(tessera(page)).not.toContainText("Inserito perimetrale");
});

test("nella scheda della Sicurezza non c'è più l'interruttore «Nel widget»", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);
  await page.evaluate(() => window.apriConfigEntita());
  await page.locator('.ed-tab[data-tab="sez4"]').first().dispatchEvent("click");
  await expect(page.locator("#dm-antifurto-scattato")).toHaveCount(1, { timeout: 20_000 });
  await page.waitForTimeout(2500);
  await expect(
    page.locator('#ed-body [data-dm-widget-entities][data-dm-widget-tessera="sicurezza"]'),
  ).toHaveCount(0);
  /* E la tessera c'è lo stesso, con quello che la scheda dice. */
  await page.evaluate(() => window.closeEditor?.());
});
