/* Il resoconto del mese nel Report dell'Energia (Energia 2.0).
 *
 * «Lo storico salvato dall'add-on invece che chiesto ogni volta a Home
 * Assistant, quindi veloce e senza timeout. In più un resoconto mensile, il
 * confronto col mese prima e i consigli.»
 *
 * Il ponte risponde con i giorni del suo taccuino (`ponte/energia/storico`):
 * qui li finge, un mese prima e quello prima ancora. La linguetta
 * «Resoconto» del Report li mostra: il consumato, il confronto, le barre dei
 * giorni, chi consuma di piu' coi nomi di casa, e i consigli. Senza il ponte
 * lo dice, invece di girare. */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const CARICHI = [
  { id: "pdc", nome: "Pompa di calore", kwh: 4.2 },
  { id: "lavatrice", nome: "Lavatrice", kwh: 0.9 },
  { id: "forno", nome: "Forno", kwh: 0.7 },
  { id: "frigo", nome: "Frigorifero", kwh: 0.6 },
  { id: "lavastoviglie", nome: "Lavastoviglie", kwh: 0.5 },
];

const seme = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [],
    appliances: CARICHI.map((c) => ({
      id: `app-${c.id}`,
      name: c.nome,
      type: "generic",
      power_entity: `sensor.${c.id}_w`,
    })),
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
  visibility: { home: true, energy: true },
};

/* Il mese scorso e quello prima, qualunque sia il giorno della prova. */
const ADESSO = new Date();
const SCORSO = new Date(ADESSO.getFullYear(), ADESSO.getMonth() - 1, 1);
const PRIMA = new Date(ADESSO.getFullYear(), ADESSO.getMonth() - 2, 1);
const chiave = (d, giorno) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(giorno).padStart(2, "0")}`;
const giorniDi = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();

/* Un giorno del taccuino: un po' di caso, sempre lo stesso. */
function giorno(d, n, piu = 0) {
  const caso = (s) => {
    const x = Math.sin(n * 12.9898 + s * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const fine = new Date(d.getFullYear(), d.getMonth(), n).getDay() % 6 === 0;
  const car = CARICHI.map((c, i) => {
    const kwh = Math.round(c.kwh * (0.6 + caso(i + 1) * 0.8 + piu) * 100) / 100;
    return [`sensor.${c.id}_w`, kwh, Math.round(kwh * 0.26 * 100) / 100, 0.1];
  });
  const casa = Math.round((car.reduce((s, c) => s + c[1], 0) + 4.6 + caso(9) * 2) * 10) / 10;
  const pk = Math.round((2 + caso(7) * 3) * 10) / 10;
  const ced = Math.round(pk * 0.2 * 10) / 10;
  const rete = Math.round((casa - pk + ced) * 10) / 10;
  const c = Array.from({ length: 24 }, (_, h) => (h >= 1 && h <= 4 ? 2 : 5));
  return {
    d: chiave(d, n),
    casa,
    pk,
    eur: Math.round(rete * 0.27 * 100) / 100,
    ris: Math.round((pk - ced) * 0.27 * 100) / 100,
    top: car.slice(0, 5),
    rete,
    ced,
    cp: true,
    fasce: fine ? { 1: rete } : { 0: rete * 0.72, 1: rete * 0.28 },
    c,
    car,
  };
}

const GIORNI = [
  ...Array.from({ length: giorniDi(PRIMA) }, (_, i) => giorno(PRIMA, i + 1, 0.25)),
  ...Array.from({ length: giorniDi(SCORSO) }, (_, i) => giorno(SCORSO, i + 1)),
];

async function avvia(page, testInfo, { tema = "light", ponte = true } = {}) {
  test.setTimeout(150_000);
  await page.emulateMedia({ colorScheme: tema });
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme);
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.evaluate(
    ({ tema, ponte, GIORNI }) => {
      document.documentElement.setAttribute("data-theme", tema);
      window.localStorage.setItem(
        "cd_fasce_kwh",
        JSON.stringify({
          quante: 2,
          voci: [
            { dalle: "08:00", prezzo: 0.31 },
            { dalle: "19:00", prezzo: 0.19 },
          ],
          festivi: 1,
        }),
      );
      window.__domandeAlPonte = [];
      const broker = window.DashboardModernEnergyService.broker;
      const prima = broker.request.bind(broker);
      broker.request = async (domanda, ...resto) => {
        if (domanda?.type === "ponte/energia/storico") {
          window.__domandeAlPonte.push(domanda);
          if (!ponte) throw new Error("unknown_command");
          return {
            giorni: GIORNI.filter((g) => g.d >= domanda.da && g.d <= domanda.a),
            oggi: null,
            primo: GIORNI[0].d,
          };
        }
        return prima(domanda, ...resto);
      };
      document.querySelector('[data-tab="energy"]')?.click();
    },
    { tema, ponte, GIORNI },
  );
  /* Il Report, e il mese scorso in testa. */
  await page.locator("#page-energy .sub-tab-btn", { hasText: "Report" }).click();
  await page.evaluate(
    ({ mese, anno }) => {
      const anni = document.getElementById("ed-sel-year");
      if (![...anni.options].some((o) => o.value === String(anno)))
        anni.add(new Option(String(anno), String(anno)));
      document.getElementById("ed-sel-month").value = String(mese);
      anni.value = String(anno);
    },
    { mese: SCORSO.getMonth() + 1, anno: SCORSO.getFullYear() },
  );
}

for (const tema of ["light", "dark"]) {
  test(`il resoconto del mese: consumato, confronto, chi consuma, consigli (${tema})`, async ({
    page,
  }, testInfo) => {
    await avvia(page, testInfo, { tema });
    const linguetta = page.locator("#ed-tab-res");
    await expect(linguetta).toBeVisible({ timeout: 20_000 });
    await linguetta.click();
    const pannello = page.locator("#ed-pane-resoconto");
    await expect(pannello).toHaveAttribute("data-dm-res-stato", "pronto", { timeout: 20_000 });
    /* Le altre due linguette si fanno da parte. */
    await expect(page.locator("#ed-pane-panoramica")).toBeHidden();
    await expect(page.locator("#ed-pane-analisi")).toBeHidden();
    await expect(linguetta).toHaveClass(/active/);

    const nomeMese = SCORSO.toLocaleDateString("it-IT", { month: "long" });
    await expect(pannello.locator(".dm-res-etichetta")).toHaveText(
      new RegExp(`Consumato a ${nomeMese}`, "i"),
    );
    /* Il mese prima consumava di piu': la freccia scende. */
    await expect(pannello.locator('.dm-res-chip[data-dm-res-verso="giu"]')).toBeVisible();
    await expect(pannello.locator(".dm-res-col")).toHaveCount(giorniDi(SCORSO));
    /* Chi consuma di piu', coi nomi di casa. */
    await expect(pannello.locator(".dm-res-carico b").first()).toHaveText("Pompa di calore");
    await expect(pannello.locator(".dm-res-carico")).toHaveCount(5);
    /* I consigli: le fasce (dopo le 19 e nel fine settimana), e cosa resta acceso. */
    const fascia = pannello.locator('[data-dm-res-consiglio="fascia"]');
    await expect(fascia).toContainText("dopo le 19:00 e nel fine settimana");
    await expect(pannello.locator('[data-dm-res-consiglio="notte"]')).toContainText("200 W");
    /* Una domanda sola al ponte, per i due mesi. */
    await expect.poll(() => page.evaluate(() => window.__domandeAlPonte.length)).toBe(1);

    await pannello.scrollIntoViewIfNeeded();
    await page.locator("#page-energy .ed-inner-tabs").scrollIntoViewIfNeeded();
    if (process.env.DM_FOTO) {
      await page.screenshot({
        path: `${process.env.DM_FOTO}/resoconto-${testInfo.project.name}-${tema}.png`,
      });
      await pannello.screenshot({
        path: `${process.env.DM_FOTO}/resoconto-intero-${testInfo.project.name}-${tema}.png`,
      });
      /* I consigli, senza la barra in basso che ci passa sopra. */
      await pannello.locator(".dm-res-consigli").screenshot({
        path: `${process.env.DM_FOTO}/resoconto-consigli-${testInfo.project.name}-${tema}.png`,
        style: "nav.tabs, nav.tabs * { visibility: hidden !important; }",
      });
    }

    /* Tornare a Panoramica chiude il resoconto. */
    await page.locator("#ed-tab-pan").click();
    await expect(pannello).toBeHidden();
    await expect(page.locator("#ed-pane-panoramica")).toBeVisible();
  });
}

test("senza l'add-on lo dice, invece di girare", async ({ page }, testInfo) => {
  await avvia(page, testInfo, { ponte: false });
  await page.locator("#ed-tab-res").click();
  const pannello = page.locator("#ed-pane-resoconto");
  await expect(pannello).toHaveAttribute("data-dm-res-stato", "senza-ponte", { timeout: 20_000 });
  await expect(pannello).toContainText("Il resoconto lo prepara l'add-on GdAHome");
  if (process.env.DM_FOTO)
    await pannello.screenshot({
      path: `${process.env.DM_FOTO}/resoconto-senza-ponte-${testInfo.project.name}.png`,
    });
});
