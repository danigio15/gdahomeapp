/* Le linguette del muro restano uguali su ogni pagina.
 *
 * «Se clicco su Energia si tolgono i nomi delle altre card e cambia il
 * layout.» Il titolo grande teneva tutto il suo nome, e «ENERGIA» e' piu'
 * largo di «LUCI»: sul pannello compatto bastava per far passare le linguette
 * dai nomi al solo nome dell'aperta. Adesso il posto del titolo e' lo stesso
 * su tutte le pagine, e il nome lungo rimpicciolisce per starci.
 *
 * E sul pannello compatto i trattini del flusso dell'Energia corrono (a
 * scatti): fermi non dicevano da dove va l'energia. */
import { expect, test } from "@playwright/test";
import { STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

const MURO = {
  attiva: true,
  pagine: [
    { id: "p1", modello: "luci" },
    { id: "p2", modello: "clima" },
    { id: "p3", modello: "energia" },
    { id: "p4", modello: "auto" },
  ],
};

const comeSonoLeLinguette = (page) =>
  page.evaluate(() => {
    const testa = document.querySelector("#dm-muro .mu-testa");
    const fila = testa.querySelector(".mu-pagine");
    return {
      gradino: fila.className,
      nomi: [...fila.querySelectorAll("button span")].filter((n) => n.offsetWidth > 0).length,
      dentro: testa.scrollWidth <= testa.clientWidth + 1,
    };
  });

for (const [w, h] of [
  [960, 540],
  [1280, 800],
  [800, 480],
]) {
  test(`${w}x${h}: le linguette sono le stesse su ogni pagina`, async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: w, height: h });
    await apriLaCasaAMuro(page, testInfo, { muro: MURO, stati: STATI_A_MURO });
    await expect(page.locator("#dm-muro .mu-testa .mu-pagine")).toBeVisible();
    await page.waitForTimeout(600);
    const prima = await comeSonoLeLinguette(page);
    expect(prima.dentro).toBe(true);
    for (const i of [2, 1, 3, 0, 2]) {
      await page.locator(`#dm-muro [data-mu-pagina="${i}"]`).click();
      await expect.poll(() => comeSonoLeLinguette(page)).toEqual(prima);
    }
  });
}

const STATI_DELL_ENERGIA = {
  ...STATI_A_MURO,
  "sensor.casa_w": { state: "330", attributes: { unit_of_measurement: "W" } },
  "sensor.fv_w": { state: "238", attributes: { unit_of_measurement: "W" } },
  "sensor.rete_prelievo": { state: "92", attributes: { unit_of_measurement: "W" } },
  "sensor.rete_immissione": { state: "0", attributes: { unit_of_measurement: "W" } },
};

test("sul pannello compatto i trattini del flusso corrono", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 960, height: 540 });
  const muro = {
    attiva: true,
    pagine: [
      {
        id: "p1",
        modello: "energia",
        energia: {
          casa: "sensor.casa_w",
          solare: "sensor.fv_w",
          prelievo: "sensor.rete_prelievo",
          immissione: "sensor.rete_immissione",
        },
      },
    ],
  };
  await apriLaCasaAMuro(page, testInfo, { muro, stati: STATI_DELL_ENERGIA });
  await expect(page.locator("#dm-muro")).toHaveAttribute("data-leggero", "1");
  const corrono = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("#dm-muro .mu-fl-scia")]
        .filter((n) => getComputedStyle(n).display !== "none")
        .map((n) => {
          const stile = getComputedStyle(n);
          return `${stile.animationName}|${stile.animationTimingFunction}|${stile.animationPlayState}`;
        }),
    );
  await expect.poll(async () => (await corrono()).length).toBeGreaterThan(0);
  for (const scia of await corrono())
    expect(scia).toMatch(/^mu-fl-corre\|steps\(6(, end)?\)\|running$/);
});
