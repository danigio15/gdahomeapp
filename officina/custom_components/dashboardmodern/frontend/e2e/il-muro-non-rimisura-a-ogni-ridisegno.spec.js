/* Il pannello a muro non rifa' le sue misure a ogni ridisegno.
 *
 * «Sono lenti nel cambia scheda, e anche nelle sotto schede tipo clima, da
 * freddo a caldo.» Dalla traccia di un NSPanel, a ogni ridisegno:
 *
 * - la testa perdeva le sue misure (la classe «stretta», il gradino delle
 *   linguette, il minimo del titolo) perche' il rattoppo le toglieva — nel
 *   markup non c'erano — e il giro delle misure le rimetteva subito dopo: fra
 *   il togliere e il rimettere il browser rifaceva stili e impaginazione,
 *   due-quattro volte per tocco. Adesso le misure stanno nel markup;
 * - il chiosco rileggeva la misura della finestra a ogni annuncio della
 *   plancia (gli stati arrivati, i moduli pronti), e leggerla obbliga il
 *   browser a ricalcolare tutto quello che e' cambiato fin li'. Adesso la
 *   rilegge quando la finestra cambia.
 *
 * Il pannello e' quello piccolo, 480x480 a tocco, dove la testa e' stretta
 * davvero. */
import { expect, test } from "@playwright/test";
import { SEME_A_MURO, STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

test.use({
  viewport: { width: 480, height: 480 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  timezoneId: "Europe/Rome",
  locale: "it-IT",
});

const ADESSO = new Date("2026-10-14T18:30:00+02:00");

/* Quattro stanze, ognuna col suo split e il suo termosifone: la pagina del
 * clima ha le sotto schede Freddo e Caldo. */
const STANZE = ["Soggiorno", "Cucina", "Camera", "Studio"];
const STATI = { ...STATI_A_MURO };
const clima = [];
STANZE.forEach((stanza, i) => {
  const id = stanza.toLowerCase();
  STATI[`climate.split_${id}`] = {
    state: i % 2 ? "cool" : "off",
    attributes: {
      friendly_name: `Split ${stanza}`,
      current_temperature: 24 + i,
      temperature: 25,
      hvac_modes: ["off", "cool", "heat", "dry", "fan_only"],
      min_temp: 16,
      max_temp: 30,
    },
  };
  clima.push({
    id: `c${i}`,
    name: `Split ${stanza}`,
    entity: `climate.split_${id}`,
    room_id: id,
    room: stanza,
    type: "clima",
  });
  STATI[`climate.termo_${id}`] = {
    state: i % 2 ? "heat" : "off",
    attributes: {
      friendly_name: `Termo ${stanza}`,
      current_temperature: 19 + i,
      temperature: 21,
      hvac_modes: ["off", "heat"],
      hvac_action: i % 2 ? "heating" : "off",
      min_temp: 7,
      max_temp: 30,
    },
  };
  clima.push({
    id: `t${i}`,
    name: `Termo ${stanza}`,
    entity: `climate.termo_${id}`,
    room_id: id,
    room: stanza,
    type: "termo",
  });
});
const SEME = {
  ...SEME_A_MURO,
  sections: {
    ...SEME_A_MURO.sections,
    rooms: STANZE.map((name) => ({ id: name.toLowerCase(), name })),
    climate: clima,
  },
};
const MURO = {
  attiva: true,
  pagine: [
    { id: "luci", modello: "luci" },
    { id: "clima", modello: "clima" },
    { id: "rapido", modello: "clima", vista: "rapido", titolo: "Rapido" },
    { id: "energia", modello: "energia" },
    { id: "tapparelle", modello: "tapparelle" },
  ],
};

const muro = (page) => page.locator("#dm-muro");

async function alPannello(page, testInfo) {
  test.setTimeout(150_000);
  await page.clock.install({ time: ADESSO });
  await apriLaCasaAMuro(page, testInfo, { muro: MURO, stati: STATI, seme: SEME });
  await expect(muro(page).locator(".mu-tit")).toHaveText(/luci/i, { timeout: 20_000 });
}

async function vaiAllaPagina(page, indice, titolo) {
  await muro(page).locator(`.mu-testa [data-mu-pagina="${indice}"]`).click();
  await expect(muro(page).locator(".mu-tit")).toHaveText(titolo);
}

/* Da qui in poi si contano i cambi di classe e di stile sui pezzi della
 * testa che portano le misure. */
const contaICambiDellaTesta = (page) =>
  page.evaluate(() => {
    window.__cambiDellaTesta = [];
    const guarda = new MutationObserver((cambi) => {
      for (const cambio of cambi)
        window.__cambiDellaTesta.push(
          `${cambio.target.className.split(" ")[0]}@${cambio.attributeName}`,
        );
    });
    for (const pezzo of document.querySelectorAll(
      "#dm-muro .mu-testa, #dm-muro .mu-pagine, #dm-muro .mu-titolo, #dm-muro .mu-tit",
    ))
      guarda.observe(pezzo, { attributes: true, attributeFilter: ["class", "style"] });
  });

const leMisureDellaTesta = (page) =>
  page.evaluate(() => {
    const di = (selettore) => document.querySelector(`#dm-muro ${selettore}`);
    return {
      testa: di(".mu-testa").className,
      fila: di(".mu-pagine").className,
      titolo: di(".mu-titolo").getAttribute("style") || "",
      nome: di(".mu-tit").getAttribute("style") || "",
    };
  });

test("da Freddo a Caldo la testa resta com'e': le misure non si tolgono e non si rimettono", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo);
  await vaiAllaPagina(page, 1, /clima/i);
  const zona = (quale) => muro(page).locator(`[data-mu-zona="${quale}"]`).first();
  await expect(zona("caldo")).toBeVisible();
  /* Un giro per parte, perche' le misure di questa pagina siano prese. */
  await zona("caldo").click();
  await expect(zona("caldo")).toHaveClass(/\bsi\b/);
  await zona("freddo").click();
  await expect(zona("freddo")).toHaveClass(/\bsi\b/);

  const prima = await leMisureDellaTesta(page);
  /* Sul pannello piccolo con cinque pagine la testa e' misurata davvero: se
   * non portasse nessuna misura la prova non guarderebbe niente. */
  expect(`${prima.testa} ${prima.fila} ${prima.titolo}`).toMatch(
    /mu-strett|mu-pagine \S|--mu-tit-min/,
  );

  await contaICambiDellaTesta(page);
  await zona("caldo").click();
  await expect(zona("caldo")).toHaveClass(/\bsi\b/);
  await zona("freddo").click();
  await expect(zona("freddo")).toHaveClass(/\bsi\b/);
  await page.waitForTimeout(300);

  expect(await page.evaluate(() => window.__cambiDellaTesta)).toEqual([]);
  expect(await leMisureDellaTesta(page)).toEqual(prima);
});

test("tornando su una pagina gia' vista la testa arriva gia' misurata", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo);
  await vaiAllaPagina(page, 1, /clima/i);
  await vaiAllaPagina(page, 3, /energia/i);
  await vaiAllaPagina(page, 1, /clima/i);
  await page.waitForTimeout(300);
  const diClima = await leMisureDellaTesta(page);
  await vaiAllaPagina(page, 3, /energia/i);
  await page.waitForTimeout(300);

  await contaICambiDellaTesta(page);
  await vaiAllaPagina(page, 1, /clima/i);
  await page.waitForTimeout(300);
  /* La testa cambia una volta, col ridisegno, e resta quella: nessun pezzo
   * viene scritto due volte (tolto dal rattoppo e rimesso dalla misura). */
  const cambi = await page.evaluate(() => window.__cambiDellaTesta);
  expect(new Set(cambi).size).toBe(cambi.length);
  expect(await leMisureDellaTesta(page)).toEqual(diClima);
});

test("il chiosco rilegge la misura della finestra quando cambia, non a ogni annuncio", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo);
  const altezza = () =>
    page.evaluate(() =>
      document.documentElement.style.getPropertyValue("--dm-ios-kiosk-height").trim(),
    );
  /* Sul pannello il chiosco e' acceso, e la misura e' quella della finestra. */
  expect(await altezza()).toBe("480px");

  await page.evaluate(() => {
    const vera = Object.getOwnPropertyDescriptor(VisualViewport.prototype, "height");
    window.__lettureDellaFinestra = 0;
    Object.defineProperty(VisualViewport.prototype, "height", {
      configurable: true,
      get() {
        window.__lettureDellaFinestra += 1;
        return vera.get.call(this);
      },
    });
  });
  const letture = () => page.evaluate(() => window.__lettureDellaFinestra);

  await page.evaluate(() => {
    for (const annuncio of [
      "dashboardmodern:states-ready",
      "dashboardmodern:runtime-ready",
      "dashboardmodern:legacy-ready",
      "dashboardmodern:states-ready",
    ])
      window.dispatchEvent(new CustomEvent(annuncio, { detail: {} }));
  });
  expect(await letture()).toBe(0);
  expect(await altezza()).toBe("480px");

  /* La finestra cambia misura: si rilegge, e la variabile la segue. */
  await page.setViewportSize({ width: 480, height: 420 });
  await expect.poll(altezza).toBe("420px");
  expect(await letture()).toBeGreaterThan(0);
});
