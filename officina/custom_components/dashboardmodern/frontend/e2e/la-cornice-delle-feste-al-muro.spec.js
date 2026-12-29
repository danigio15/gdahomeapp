/* La cornice foto del tablet a muro nei giorni di festa.
 *
 * Dal campo, l'8 dicembre, su due pannelli: «la foto in alto ha una linea» e
 * «l'animazione di Natale non si muove, i fiocchi di neve sono fissi». L'app
 * del pannello apre la plancia sempre «leggera», e la neve con la plancia
 * leggera restava un fotogramma solo.
 *
 * Le foto sono paesaggi dipinti su una tela: nessuna foto vera.
 */
import { expect, test } from "@playwright/test";
import { MURO_DI_PROVA, STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";
import { ilPonteDelleFoto } from "./helpers/il-ponte-delle-foto.js";

test.use({ timezoneId: "Europe/Rome", locale: "it-IT" });

const muro = (page) => page.locator("#dm-muro");
const ADESSO = new Date("2026-12-08T10:30:00+01:00");

const MURO = {
  ...MURO_DI_PROVA,
  meteo: "weather.casa",
  riposo: { attivo: true, minuti: 2, stile: "foto", ogni: 60 },
};
const STATI = {
  ...STATI_A_MURO,
  "weather.casa": { state: "sunny", attributes: { temperature: 7 } },
};
/* Nessuna luce di Natale: con delle luci il riposo e' la loro scena, non le foto. */
const FESTE = {};

/* I pannelli come li monta la gente: il dieci pollici e l'otto. */
const PANNELLI = [
  { nome: "10-pollici", viewport: { width: 1280, height: 800 } },
  { nome: "8-pollici", viewport: { width: 1024, height: 600 } },
];

const foto = (testInfo, nome) =>
  process.env.DM_FOTO ? `${process.env.DM_FOTO}/${nome}.png` : null;

async function allaCornice(page, testInfo, { leggera = true } = {}) {
  test.setTimeout(150_000);
  await page.clock.install({ time: ADESSO });
  await apriLaCasaAMuro(page, testInfo, { muro: MURO, stati: STATI, caselle: { cd_feste: FESTE } });
  await ilPonteDelleFoto(page, { quante: 3 });
  if (leggera)
    /* Il foglio che l'app del pannello mette in fondo alla pagina
     * (`app/lib/plancia/premesse.dart`, `stileLeggero`). */
    await page.evaluate(() => {
      const foglio = document.createElement("style");
      foglio.id = "gdahome-leggera";
      foglio.textContent =
        "*:not(#nessuno):not(#nessuno):not(#nessuno),*:not(#nessuno):not(#nessuno):not(#nessuno)::before,*:not(#nessuno):not(#nessuno):not(#nessuno)::after{animation-iteration-count:1!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}";
      document.body.append(foglio);
    });
  await page.evaluate(() => window.dmMuro.riposa());
  const cornice = muro(page).locator(".mu-riposo.mu-cornice");
  await expect(cornice).toBeVisible({ timeout: 20_000 });
  await expect(cornice.locator(".mu-cornice-foto .mu-foto").first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(cornice.locator(".mu-cornice-feste")).toBeVisible();
  await page.clock.runFor(2500);
  return cornice;
}

/* La neve: quanti pixel accesi ha la tela, e dove. */
const impronta = (page) =>
  page.locator('#dm-muro canvas[data-mu-feste="neve"]').evaluate((tela) => {
    const x = tela.getContext("2d");
    const d = x.getImageData(0, 0, tela.width, tela.height).data;
    let somma = 0;
    let pesi = 0;
    for (let i = 3; i < d.length; i += 4 * 7) {
      if (!d[i]) continue;
      const p = (i - 3) / 4;
      somma += Math.floor(p / tela.width) * d[i];
      pesi += d[i];
    }
    return { pesi, centro: pesi ? somma / pesi : 0 };
  });

for (const p of PANNELLI)
  test(`sul pannello da ${p.nome} la neve cade anche con la plancia leggera`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "il pannello e' uno");
    await page.setViewportSize(p.viewport);
    await allaCornice(page, testInfo);
    const prima = await impronta(page);
    expect(prima.pesi).toBeGreaterThan(0);
    await page.clock.runFor(1500);
    const dopo = await impronta(page);
    /* I fiocchi sono scesi: il baricentro della neve e' cambiato. */
    expect(Math.abs(dopo.centro - prima.centro)).toBeGreaterThan(0.5);
    const dove = foto(testInfo, `cornice-feste-${p.nome}`);
    if (dove) await page.screenshot({ path: dove });
  });

/* «Devi velocizzare il piu' possibile questi NSPanel, sono ancora lenti anche
 * nel togliersi dallo standby.» A riposo, ogni fotogramma della neve e' un
 * giro intero di pagina, app e schermo: con la plancia leggera sono otto al
 * secondo e non quindici, e sotto il pannello non resta la tela della neve
 * della plancia, che vuota e grande quanto lo schermo veniva ricopiata a
 * ogni fotogramma. */
const contaIDisegni = (page) =>
  page.evaluate(() => {
    const tela = document.querySelector('#dm-muro canvas[data-mu-feste="neve"]');
    const x = tela.getContext("2d");
    window.__disegni = 0;
    const pulisci = x.clearRect.bind(x);
    x.clearRect = (...a) => {
      window.__disegni += 1;
      return pulisci(...a);
    };
  });

test("con la plancia leggera la neve del riposo chiede otto fotogrammi al secondo", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "il pannello e' uno");
  await page.setViewportSize(PANNELLI[0].viewport);
  await allaCornice(page, testInfo);
  await contaIDisegni(page);
  await page.clock.runFor(2000);
  const disegni = await page.evaluate(() => window.__disegni);
  expect(disegni).toBeGreaterThanOrEqual(12);
  expect(disegni).toBeLessThanOrEqual(17);
});

test("senza la plancia leggera la neve del riposo resta a trenta fotogrammi", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "il pannello e' uno");
  await page.setViewportSize(PANNELLI[0].viewport);
  await allaCornice(page, testInfo, { leggera: false });
  await contaIDisegni(page);
  await page.clock.runFor(2000);
  const disegni = await page.evaluate(() => window.__disegni);
  /* Con l'orologio in mano il giro a trenta ne disegna una ventina al
   * secondo: quello che conta e' che siano ben piu' dei sedici di sopra. */
  expect(disegni).toBeGreaterThanOrEqual(35);
});

test("sotto il pannello a muro la tela della neve della plancia non c'e'", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "il pannello e' uno");
  await page.setViewportSize(PANNELLI[0].viewport);
  await allaCornice(page, testInfo);
  /* La tela come la lascia la plancia quando la sua neve era partita prima
   * che il pannello la coprisse: ferma, vuota, grande quanto lo schermo. */
  await page.evaluate(() => {
    if (document.getElementById("dm-feste-neve")) return;
    const tela = document.createElement("canvas");
    tela.id = "dm-feste-neve";
    tela.width = innerWidth;
    tela.height = innerHeight;
    document.body.append(tela);
  });
  const sotto = page.locator("#dm-feste-neve");
  await expect(sotto).toHaveCount(1);
  expect(await sotto.evaluate((tela) => tela.getClientRects().length)).toBe(0);
  /* E quando il pannello si sveglia resta via: lo copre ancora. */
  await muro(page).locator(".mu-riposo").click();
  await expect(muro(page).locator(".mu-riposo")).toHaveCount(0);
  expect(await sotto.evaluate((tela) => tela.getClientRects().length)).toBe(0);
});

for (const p of PANNELLI)
  test(`sul pannello da ${p.nome} la foto arriva fino al bordo in alto`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "il pannello e' uno");
    await page.setViewportSize(p.viewport);
    const cornice = await allaCornice(page, testInfo);
    const misure = await cornice.evaluate((c) => {
      const r = c.getBoundingClientRect();
      const f = c.querySelector(".mu-cornice-foto").getBoundingClientRect();
      const m = document.getElementById("dm-muro").getBoundingClientRect();
      return { cornice: r.top, foto: f.top, muro: m.top, alto: innerHeight, basso: r.bottom };
    });
    expect(misure.muro).toBeLessThanOrEqual(0);
    expect(misure.cornice).toBeLessThanOrEqual(0);
    expect(misure.foto).toBeLessThanOrEqual(0);
    expect(misure.basso).toBeGreaterThanOrEqual(misure.alto);
    const dove = foto(testInfo, `cornice-bordo-${p.nome}`);
    if (dove)
      await page.screenshot({
        path: dove,
        clip: { x: 0, y: 0, width: p.viewport.width, height: 60 },
      });
  });
