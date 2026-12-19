/* «I dati della sicurezza sono presenti nel config della sezione Home in
 * maniera errata: quelli sono solo su Sicurezza.»
 *
 * Nel Config, la scheda Home ripeteva la casella della centrale dell'allarme,
 * e sotto quella casella si attaccavano tutti i blocchi dell'antifurto: dove
 * si legge se è scattato, i tasti su misura, i testi dell'impianto, i modi
 * della casa. Qui si apre il Config vero e si passa da una scheda all'altra,
 * sul computer e sul telefono: in Sicurezza ci sono tutti, in Home nessuno.
 *
 * Con `FOTO_CONFIG=<cartella>` fotografa le due schede.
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
const adesso = () => (process.env.FOTO_CONFIG ? new Date(ADESSO_DELLE_FOTO).getTime() : Date.now());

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
  if (process.env.FOTO_CONFIG) await page.clock.setFixedTime(new Date(ADESSO_DELLE_FOTO));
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

const BLOCCHI = [
  "dm-alarm-modes",
  "dm-antifurto-su-misura",
  "dm-antifurto-scattato",
  "dm-testi-sicurezza",
  "dm-modi-casa",
  "dm-notte-auto",
];

const leggi = (page) =>
  page.evaluate(() => {
    const corpo = document.getElementById("ed-body");
    return {
      scheda: document.querySelector(".ed-tab.active")?.dataset.tab || "",
      caselle: [...corpo.querySelectorAll(".ed-slot-in[data-ref]")]
        .map((campo) => campo.getAttribute("data-ref"))
        .filter((ref) => ref.startsWith("dm.security_")),
      meteo: corpo.querySelectorAll('.ed-slot-in[data-ref="dm.home_meteo"]').length,
      blocchi: [...corpo.querySelectorAll("[id]")].map((nodo) => nodo.id),
      testo: corpo.textContent,
    };
  });

async function vaiA(page, scheda) {
  await page
    .locator(`.ed-tab[data-tab="${scheda}"]`)
    .first()
    .evaluate((nodo) => nodo.click());
  await expect(page.locator(`.ed-tab[data-tab="${scheda}"]`).first()).toHaveClass(/active/);
}

async function fotografa(page, nome, testInfo) {
  const cartella = process.env.FOTO_CONFIG;
  if (!cartella) return;
  await page.locator("#cd-boot-overlay").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForTimeout(500);
  await page.screenshot({
    path: `${cartella}/${nome}-${testInfo.project.name}.png`,
    animations: "disabled",
  });
}

test("nel Config l'antifurto sta nella scheda Sicurezza, e in Home non c'è", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, { modi: null });
  await page.evaluate(() => apriConfigEntita());
  await expect(page.locator("#editor-modal")).toBeVisible();

  /* In Sicurezza: la casella della centrale e, sotto, tutti i blocchi. */
  await vaiA(page, "sez4");
  await expect
    .poll(async () => {
      const s = await leggi(page);
      return BLOCCHI.filter((id) => !s.blocchi.includes(id));
    })
    .toEqual([]);
  let s = await leggi(page);
  expect(s.caselle).toContain("dm.security_centrale_allarme");
  expect(s.testo).toMatch(/Dove si legge se è scattato|Where to read whether it has gone off/);
  await page
    .locator("#dm-antifurto-su-misura")
    .evaluate((nodo) => nodo.scrollIntoView({ block: "start" }));
  await fotografa(page, "sicurezza", testInfo);

  /* In Home: il meteo c'è ancora, la centrale e i blocchi no — e non
   * arrivano nemmeno dopo, quando la scheda ha finito di disegnarsi. */
  await vaiA(page, "sez0");
  await expect.poll(async () => (await leggi(page)).meteo).toBe(1);
  await page.waitForTimeout(1500);
  s = await leggi(page);
  expect(s.caselle).toEqual([]);
  expect(BLOCCHI.filter((id) => s.blocchi.includes(id))).toEqual([]);
  expect(s.testo).not.toMatch(/Dove si legge se è scattato|Where to read whether it has gone off/);
  expect(s.testo).not.toMatch(/Tasti d'inserimento su misura|Custom arming buttons/);
  await page
    .locator('#ed-body .ed-slot-in[data-ref="dm.home_meteo"]')
    .evaluate((nodo) => nodo.closest("details").scrollIntoView({ block: "start" }));
  await fotografa(page, "home", testInfo);

  /* Tornando in Sicurezza si ritrovano: toglierli dalla Home non li ha persi. */
  await vaiA(page, "sez4");
  await expect
    .poll(async () => {
      const dopo = await leggi(page);
      return BLOCCHI.filter((id) => !dopo.blocchi.includes(id));
    })
    .toEqual([]);
  /* E quello che era scritto resta scritto. */
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("cd_antifurto_scattato")).entita),
  ).toBe("switch.antifurto_scattato");
  /* Una casella sola, quella della Sicurezza, con dentro la centrale. */
  const caselle = page.locator('#ed-body .ed-slot-in[data-ref="dm.security_centrale_allarme"]');
  await expect(caselle).toHaveCount(1);
  await expect(caselle).toHaveValue("alarm_control_panel.casa");
  expect(
    await caselle.evaluate(
      (campo) => campo.closest("details").querySelector("summary").textContent,
    ),
  ).toMatch(/Sicurezza|Security/);
});
