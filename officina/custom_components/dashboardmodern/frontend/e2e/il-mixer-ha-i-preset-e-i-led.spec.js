/* Il mixer del pannello a muro: i preset della sala e i led del segnale.
 *
 * Da chi installa l'audio di una sala: «qualche tasto di alcuni
 * preset che la sala ha preimpostati: se c'e' solo parlato e' un preset,
 * parlato e multimediale un altro, solo musica un altro ancora», e «mi
 * piaceva metterci il meter, per capire se quando parli va il segnale: con
 * tutti i ledini verdi, gialli e rossi».
 *
 * I preset sono tasti sopra i canali che premono un'entita' di Home
 * Assistant. Il meter c'era gia' come striscia sottile («Livello letto»): ora
 * e' una scala di sedici led, e segue il suo sensore a ogni lettura senza
 * ridisegnare la pagina — un sensore di livello parla anche cinque volte al
 * secondo. */
import { expect, test } from "@playwright/test";
import { STATI_DELLA_REGIA, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

const muro = (page) => page.locator("#dm-muro");
const servizi = (page) => page.evaluate(() => window.__SERVIZI__.slice());

const LIVELLO = (nome, db) => ({
  state: String(db),
  attributes: { friendly_name: nome, unit_of_measurement: "dB" },
});
const STATI = {
  ...STATI_DELLA_REGIA,
  "sensor.mic_1_livello": LIVELLO("Mic 1 livello", -24),
  "sensor.mic_2_livello": LIVELLO("Mic 2 livello", -60),
  "sensor.mic_3_livello": LIVELLO("Mic 3 livello", 12),
  "scene.solo_parlato": { state: "unknown", attributes: { friendly_name: "Solo parlato" } },
  "script.parlato_e_video": { state: "off", attributes: { friendly_name: "Parlato e video" } },
  "button.solo_musica": { state: "unknown", attributes: { friendly_name: "Solo musica" } },
};

const MIXER = {
  attiva: true,
  tema: "scuro",
  pagine: [
    {
      id: "audio",
      modello: "mixer",
      mixer: {
        preset: [
          { entita: "scene.solo_parlato" },
          { entita: "script.parlato_e_video", nome: "Parlato + video" },
          { entita: "button.solo_musica" },
        ],
        gruppi: [
          {
            nome: "Microfoni",
            canali: [
              { entita: "number.mic_1", muto: "switch.mic_1_muto", letto: "sensor.mic_1_livello" },
              { entita: "number.mic_2", muto: "switch.mic_2_muto", letto: "sensor.mic_2_livello" },
              { entita: "number.mic_3", muto: "switch.mic_3_muto", letto: "sensor.mic_3_livello" },
              { entita: "number.mic_4", muto: "switch.mic_4_muto" },
            ],
          },
        ],
        master: { entita: "media_player.uscita_sala", nome: "Totale" },
      },
    },
  ],
};

const led = (page, canale) => muro(page).locator(`[data-mu-canale="${canale}"] .mu-fad-letto`);
const accesi = async (page, canale) =>
  Math.round(Number(await led(page, canale).evaluate((n) => n.style.getPropertyValue("--l"))) * 16);
const cambia = (page, id, valore, { avvisa = true } = {}) =>
  page.evaluate(
    ([id, valore, avvisa]) => {
      const raw = eval("_RAW_STATES");
      raw[id] = { ...raw[id], state: String(valore) };
      if (avvisa)
        window.dispatchEvent(
          new CustomEvent("dashboardmodern:state-changed", { detail: { entity_ids: [id] } }),
        );
    },
    [id, valore, avvisa],
  );

test.describe("il mixer ha i preset e i led", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  test("i preset stanno sopra i canali, premono la loro entita' e l'ultimo resta segnato", async ({
    page,
  }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, { muro: MIXER, stati: STATI });
    const tasti = muro(page).locator('.mu-mix-preset [data-mu-fa="mix-preset"]');
    await expect(tasti).toHaveCount(3);
    await expect(tasti).toHaveText(["Solo parlato", "Parlato + video", "Solo musica"]);
    /* Sopra i canali, larghi quanto loro. */
    const posto = await page.evaluate(() => {
      const r = (q) => document.querySelector(`#dm-muro ${q}`).getBoundingClientRect();
      return { preset: r(".mu-mix-preset"), gruppi: r(".mu-mix-gruppi") };
    });
    expect(posto.preset.bottom).toBeLessThanOrEqual(posto.gruppi.top);
    expect(Math.round(posto.preset.width)).toBe(Math.round(posto.gruppi.width));

    await tasti.nth(0).click();
    await tasti.nth(1).click();
    await tasti.nth(2).click();
    await expect.poll(async () => (await servizi(page)).length).toBe(3);
    expect(
      (await servizi(page)).map((s) => `${s.domain}.${s.service} ${s.data.entity_id}`),
    ).toEqual([
      "scene.turn_on scene.solo_parlato",
      "script.turn_on script.parlato_e_video",
      "button.press button.solo_musica",
    ]);
    await expect(tasti.nth(2)).toHaveAttribute("aria-pressed", "true");
    await expect(tasti.nth(0)).toHaveAttribute("aria-pressed", "false");
    await expect(tasti.nth(2)).toHaveClass(/\bsi\b/);
  });

  test("senza preset la pagina e' quella di sempre", async ({ page }, testInfo) => {
    const senza = structuredClone(MIXER);
    delete senza.pagine[0].mixer.preset;
    await apriLaCasaAMuro(page, testInfo, { muro: senza, stati: STATI });
    await expect(muro(page).locator(".mu-mix-gruppi")).toBeVisible();
    await expect(muro(page).locator(".mu-mix-preset")).toHaveCount(0);
    await expect(muro(page).locator(".mu-mixer")).not.toHaveClass(/con-preset/);
  });

  test("il livello letto e' una scala di sedici led, accesi a led interi", async ({
    page,
  }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, { muro: MIXER, stati: STATI });
    /* Da -60 a +12 dB: -24 e' a meta', -60 in fondo, +12 in cima. */
    expect(await accesi(page, "number.mic_1")).toBe(8);
    expect(await accesi(page, "number.mic_2")).toBe(0);
    expect(await accesi(page, "number.mic_3")).toBe(16);
    await expect(led(page, "number.mic_4")).toHaveCount(0);
    /* La parte accesa e' alta quanto i suoi led, e sta accanto al cursore. */
    const misure = await page.evaluate(() => {
      const scala = document.querySelector(
        '#dm-muro [data-mu-canale="number.mic_1"] .mu-fad-letto',
      );
      const traccia = scala.parentElement.querySelector(".mu-fad-traccia");
      const s = scala.getBoundingClientRect();
      return {
        accesa: scala.querySelector("i").getBoundingClientRect().height / s.height,
        larga: s.width,
        aSinistra: s.right <= traccia.getBoundingClientRect().left,
        tagli: getComputedStyle(scala).maskImage || getComputedStyle(scala).webkitMaskImage,
      };
    });
    expect(misure.accesa).toBeCloseTo(0.5, 2);
    expect(misure.larga).toBeGreaterThanOrEqual(9);
    expect(misure.aSinistra).toBe(true);
    expect(misure.tagli).toContain("repeating-linear-gradient");
    await expect(muro(page).locator('[data-mu-canale="number.mic_1"] .mu-can-l')).toHaveText(
      "-24 dB",
    );
  });

  test("i led seguono il sensore a ogni lettura, senza ridisegnare la pagina", async ({
    page,
  }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, { muro: MIXER, stati: STATI });
    expect(await accesi(page, "number.mic_1")).toBe(8);
    const numero = muro(page).locator('[data-mu-canale="number.mic_4"] .mu-can-v');
    const prima = await numero.textContent();
    /* Un cursore cambia senza dirlo: se la pagina si ridisegnasse, si
     * vedrebbe. Poi il sensore parla, tre volte di fila. */
    await cambia(page, "number.mic_4", -3, { avvisa: false });
    for (const db of [-6, 3, -42]) await cambia(page, "sensor.mic_1_livello", db);
    expect(await accesi(page, "number.mic_1")).toBe(4);
    await expect(muro(page).locator('[data-mu-canale="number.mic_1"] .mu-can-l')).toHaveText(
      "-42 dB",
    );
    expect(await numero.textContent()).toBe(prima);
    /* Il disegno intero arriva con calma, e porta il resto. */
    await expect(numero).not.toHaveText(prima, { timeout: 6000 });
    expect(await accesi(page, "number.mic_1")).toBe(4);
    /* E un disegno dopo non rimette i led di prima. */
    await cambia(page, "sensor.mic_1_livello", 12);
    await cambia(page, "switch.mic_1_muto", "on");
    await expect(muro(page).locator('[data-mu-canale="number.mic_1"]')).toHaveClass(/mu-muto/);
    expect(await accesi(page, "number.mic_1")).toBe(16);
  });

  test("nel config i preset del mixer si scrivono come quelli della telecamera", async ({
    page,
  }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, { muro: MIXER, stati: STATI });
    await page.evaluate(() => window.apriConfigEntita());
    await page.locator('.ed-tab[data-tab="muro"]').dispatchEvent("click");
    const body = page.locator("#ed-body");
    const campo = (via) => body.locator(`[data-mu-ed-campo="pagine.0.mixer.preset.${via}"]`);
    await expect(campo("0.entita")).toHaveValue("scene.solo_parlato");
    await expect(campo("1.nome")).toHaveValue("Parlato + video");
    /* In fondo la riga vuota, per il prossimo. */
    await expect(campo("3.entita")).toHaveValue("");
    await expect(campo("3.nome")).toHaveCount(0);
    await expect(body.locator("[data-mu-ed-mix-preset] .mu-ed-posto")).toHaveCount(4);
  });
});
