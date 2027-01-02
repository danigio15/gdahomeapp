/* «Per cortesia mi organizzi le sezioni del config con criterio, vedo cose
 * mischiate in sezioni che non c'entrano nulla.»
 *
 * Qui si guarda il Config vero: le linguette in ordine di famiglia, l'insegna
 * davanti a ogni gruppo. Le linguette restano nella pagina — sono loro che
 * aprono le schede — ma da quando il Config nuovo è l'unico Config non si
 * vedono più: «il config vecchio non si deve vedere più». Al loro posto ci
 * sono l'indice delle aree e, su uno schermo largo, la colonna a sinistra.
 * E la cosa che non deve succedere resta la stessa: nessuna scheda si perde,
 * perché una scheda che non si raggiunge è una scheda che non si può aprire.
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
    lights: [{ entity: "light.salotto", name: "Salotto" }],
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

async function avvia(page, testInfo) {
  test.setTimeout(120_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.evaluate(() => window.apriConfigEntita?.());
  /* Le quattordici linguette dei moduli arrivano dopo il primo disegno: si
   * aspetta che ci siano tutte, non un numero fisso di millisecondi. */
  await expect(page.locator('#editor-modal .ed-tab[data-tab="rifiuti"]')).toHaveCount(1);
  await expect(page.locator("#dm-cn-inizio .dm-cn-carta").first()).toBeVisible();
}

/** La colonna a sinistra c'è solo su uno schermo largo. */
async function colonna(page) {
  return page.locator("#dm-cn-binario").isVisible();
}

/** Le linguette come stanno adesso, nell'ordine del documento. Una scheda
 * divisa in voci ha una linguetta per voce: la prima porta il nome della
 * scheda, le altre «scheda:voce». */
function linguette(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("#editor-modal .ed-tabs > .ed-tab")].map((n) =>
      n.dataset.dmVista ? `${n.dataset.tab}:${n.dataset.dmVista}` : n.dataset.tab,
    ),
  );
}

/** La linguetta di una scheda, o di una sua voce. */
function linguetta(page, id) {
  const [scheda, voce] = id.split(":");
  const quale = voce ? `[data-dm-vista="${voce}"]` : ":not([data-dm-vista])";
  return page.locator(`#editor-modal .ed-tab[data-tab="${scheda}"]${quale}`);
}

test("le linguette stanno in ordine di famiglia, e nessuna si perde", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);

  const ordine = await linguette(page);
  /* Nessun doppione e niente di vuoto: riordinare non è duplicare. */
  expect(new Set(ordine).size).toBe(ordine.length);
  expect(ordine.filter(Boolean).length).toBe(ordine.length);

  /* Le tre che stavano peggio, adesso ognuna coi suoi. La prova non elenca
   * tutte e trentadue — quello lo fa la prova del modello — ma controlla che
   * il gruppo si veda dove deve. */
  const posto = (id) => ordine.indexOf(id);
  expect(ordine.slice(0, 2)).toEqual(["integrazioni", "visib"]);
  /* Energia sta fra la plancia e il clima. */
  expect(posto("sez1")).toBeGreaterThan(posto("runtime"));
  expect(posto("sez1")).toBeLessThan(posto("sez9"));
  /* Rifiuti non sta più fra il backup e i varchi: sta con gli avvisi. */
  expect(posto("rifiuti")).toBeGreaterThan(posto("avvisi"));
  expect(posto("rifiuti")).toBeLessThan(posto("sez6"));
  /* E le macchine chiudono la fila: il server, e dietro i dispositivi che non
   * rispondono, che stanno con lui perché la ragione è quasi sempre la rete. */
  expect(ordine.slice(posto("sez6"))).toEqual([
    "sez6",
    "sez6:macchine",
    "sez6:internet",
    "scollegati",
  ]);
  /* E la Sicurezza si apre con la centrale, e subito dopo le telecamere. */
  expect(ordine.slice(posto("sez4"), posto("sez4") + 2)).toEqual(["sez4", "sez4:telecamere"]);
});

test("ogni famiglia ha la sua insegna, davanti al suo gruppo", async ({ page }, testInfo) => {
  await avvia(page, testInfo);

  const insegne = await page.evaluate(() =>
    [...document.querySelectorAll("#editor-modal .ed-tabs > .dm-alberatura-insegna")].map(
      (n) => n.dataset.famiglia,
    ),
  );
  expect(insegne).toEqual([
    "integrazioni",
    "plancia",
    "energia",
    "clima",
    "casa",
    "sicurezza",
    "avvisi",
    /* Gli Echo: le notifiche dette ad alta voce, gli avvisi su misura e la
     * musica, una famiglia loro da quando sono tre schede. */
    "alexa",
    "macchine",
  ]);
  /* L'insegna non è una linguetta: non ha `data-tab`, quindi chi cerca una
   * scheda per identificativo non la trova. */
  await expect(page.locator("#editor-modal .dm-alberatura-insegna[data-tab]")).toHaveCount(0);
});

test("nessuna scheda si perde: ognuna si raggiunge dall'indice del Config", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);
  const ordine = await linguette(page);
  /* Ogni carta dell'indice apre la sua sezione; dentro, i tasti delle parti
   * portano alle altre schede della stessa sezione. Messe insieme devono dare
   * tutte le linguette, nessuna esclusa. */
  const carte = await page
    .locator("#dm-cn-inizio .dm-cn-carta")
    .evaluateAll((nodi) => nodi.map((n) => n.dataset.dmCnVoce));
  expect(carte.length).toBeGreaterThan(10);
  /* Le Integrazioni hanno le famiglie al posto della carta, e «Tutte». */
  await page.locator('#dm-cn-inizio [data-dm-int-famiglia=""]').click();
  await expect(linguetta(page, "integrazioni")).toHaveClass(/active/);
  const raggiunte = new Set(["integrazioni"]);
  for (const carta of carte) {
    await page.locator("[data-dm-cn-inizio]").first().dispatchEvent("click");
    await expect(page.locator("#dm-cn-inizio")).toBeVisible();
    await page.locator(`#dm-cn-inizio [data-dm-cn-voce="${carta}"]`).click();
    await expect(page.locator("#editor-modal")).toHaveAttribute("data-dm-cn", "scheda");
    const accesa = await page.evaluate(() => {
      const accese = [...document.querySelectorAll("#editor-modal .ed-tabs > .ed-tab.active")];
      const n = accese.find((x) => x.dataset.dmVista) || accese[0];
      return n ? (n.dataset.dmVista ? `${n.dataset.tab}:${n.dataset.dmVista}` : n.dataset.tab) : "";
    });
    raggiunte.add(accesa);
    for (const parte of await page
      .locator("#ed-body [data-dm-cn-parte]")
      .evaluateAll((nodi) => nodi.map((n) => n.dataset.dmCnParte)))
      raggiunte.add(parte);
  }
  expect(ordine.filter((id) => !raggiunte.has(id))).toEqual([]);
});

test("il Config vecchio non si vede più: né le linguette né la fila delle famiglie", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);
  await expect(page.locator("#editor-modal .ed-shell > .ed-tabs")).toBeHidden();
  await expect(page.locator("#dm-alberatura-famiglie")).toBeHidden();
  /* E non c'è nessun interruttore per tornarci. */
  await expect(page.locator("[data-dm-cn-spegni], [data-dm-cn-scelta]")).toHaveCount(0);
  await page.locator('#dm-cn-inizio [data-dm-cn-voce="luci"]').click();
  await expect(page.locator("#editor-modal .ed-shell > .ed-tabs")).toBeHidden();
  await expect(page.locator("#dm-alberatura-famiglie")).toBeHidden();
});

test("un'altra area porta alla sua prima scheda, e la colonna mostra le sue", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);
  await page.locator('#dm-cn-inizio [data-dm-cn-voce="luci"]').click();
  await expect(linguetta(page, "luci")).toHaveClass(/active/);
  if (await colonna(page)) {
    /* Nella colonna le sezioni della Casa, e le altre aree in fondo. */
    await expect(page.locator('#dm-cn-binario [data-dm-cn-voce="luci"]')).toHaveClass(/active/);
    await expect(page.locator('#dm-cn-binario [data-dm-cn-voce="agenda"]')).toHaveCount(0);
    await page.locator('#dm-cn-binario [data-dm-cn-area-vai="sicurezza"]').click();
  } else {
    /* Sul telefono la colonna non c'è: si torna all'indice. */
    await page.locator("[data-dm-cn-inizio]:visible").first().click();
    await page.locator('#dm-cn-inizio [data-dm-cn-voce="antifurto"]').click();
  }
  await expect(linguetta(page, "sez4")).toHaveClass(/active/);
  if (await colonna(page)) {
    await expect(page.locator('#dm-cn-binario [data-dm-cn-voce="antifurto"]')).toHaveClass(
      /active/,
    );
    await expect(page.locator('#dm-cn-binario [data-dm-cn-voce="telecamere"]')).toBeVisible();
    await expect(page.locator('#dm-cn-binario [data-dm-cn-voce="luci"]')).toHaveCount(0);
  }
});

test("la colonna segue la scheda che si guarda, da qualunque parte ci si arrivi", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);
  await page.locator('#dm-cn-inizio [data-dm-cn-voce="antifurto"]').click();
  await expect(linguetta(page, "sez4")).toHaveClass(/active/);

  /* Si finisce su una scheda di un'altra area — da un collegamento, dalla
   * ricerca, dal tasto «Configura» dell'elenco delle sezioni. La colonna ci
   * va dietro, invece di restare sull'area di prima. */
  await page.evaluate(() => window.editorSwitch?.("luci"));
  await expect(linguetta(page, "luci")).toHaveClass(/active/);
  await expect(page.locator("#editor-modal")).toHaveAttribute("data-dm-cn", "scheda");
  if (await colonna(page)) {
    await expect(page.locator('#dm-cn-binario [data-dm-cn-voce="luci"]')).toHaveClass(/active/);
    await expect(page.locator('#dm-cn-binario [data-dm-cn-voce="antifurto"]')).toHaveCount(0);
  }
  /* E «Tutte le sezioni» riporta all'indice. */
  await page.locator("[data-dm-cn-inizio]:visible").first().click();
  await expect(page.locator("#dm-cn-inizio")).toBeVisible();
  await expect(page.locator("#editor-modal")).toHaveAttribute("data-dm-cn", "inizio");
});
