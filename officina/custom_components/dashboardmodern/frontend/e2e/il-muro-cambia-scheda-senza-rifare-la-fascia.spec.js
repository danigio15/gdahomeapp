/* Il pannello a muro piccolo che cambia scheda: la fascia in fondo alla prima
 * pagina non si rifa', e la griglia che scorre non resta a meta'.
 *
 * Dal campo, con un video del NSPanel da 4 pollici: «e' lento nel caricamento,
 * se cambio scheda e' sempre lento, e i margini in alto sono sballati».
 *
 * - La prima pagina era la piu' lenta: la scena della sua fascia (i due terzi
 *   di tutto il disegno del pannello) si rifaceva da capo a ogni ritorno, e
 *   con lei ripartivano tutte le sue animazioni. Adesso sulle altre pagine, e
 *   sul riposo, la fascia resta da parte e torna quella che era.
 * - La prima riga di luci tagliata sotto la testa era la griglia che scorre,
 *   rimasta scorsa anche cambiando pagina. Adesso torna in cima, e si ferma
 *   sempre a una riga intera.
 *
 * Il pannello e' quello vero: 480x480, densita' 1, a tocco, con la plancia
 * leggera che l'app del pannello mette sempre. */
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

/* Una sera di dicembre: la fascia c'e' solo nei giorni giusti. */
const ADESSO = new Date("2026-12-12T18:30:00+01:00");

const NOMI = [
  ["Faretti", "Soggiorno"],
  ["Lampada", "Soggiorno"],
  ["Lampadario", "Cucina"],
  ["Luce", "Dispensa"],
  ["Faretti", "Ingresso"],
  ["Corridoio", "Bagno"],
  ["Luce", "Camera"],
  ["Faretti", "Bagno"],
  ["Applique", "Studio"],
];
const STATI = {
  ...STATI_A_MURO,
  "switch.presa_albero": { state: "on", attributes: { friendly_name: "Albero" } },
};
NOMI.forEach(([nome, stanza], i) => {
  STATI[`light.prova_${i}`] = {
    state: i % 3 === 2 ? "off" : "on",
    attributes: {
      friendly_name: `${nome} ${stanza}`,
      brightness: 200,
      supported_color_modes: ["brightness"],
    },
  };
});
const SEME = {
  ...SEME_A_MURO,
  sections: {
    ...SEME_A_MURO.sections,
    lights: NOMI.map(([nome, stanza], i) => ({
      id: `p${i}`,
      name: `${nome} ${stanza}`,
      entity: `light.prova_${i}`,
      room_id: "soggiorno",
      room: "Soggiorno",
    })),
  },
};
const MURO = {
  attiva: true,
  pagine: [
    { id: "luci", modello: "luci" },
    { id: "clima", modello: "clima" },
    { id: "energia", modello: "energia" },
    { id: "auto", modello: "auto" },
  ],
};

const muro = (page) => page.locator("#dm-muro");
const fascia = (page) => muro(page).locator(".mu-luci-fascia");

async function alPannello(page, testInfo) {
  test.setTimeout(150_000);
  await page.clock.install({ time: ADESSO });
  await apriLaCasaAMuro(page, testInfo, {
    muro: MURO,
    stati: STATI,
    seme: SEME,
    caselle: { cd_feste: { luci: [{ entity: "switch.presa_albero", nome: "Albero" }] } },
  });
  /* Il foglio che l'app del pannello mette in fondo alla pagina
   * (`app/lib/plancia/premesse.dart`, `stileLeggero`). */
  await page.evaluate(() => {
    const foglio = document.createElement("style");
    foglio.id = "gdahome-leggera";
    foglio.textContent =
      "*:not(#nessuno):not(#nessuno):not(#nessuno),*:not(#nessuno):not(#nessuno):not(#nessuno)::before,*:not(#nessuno):not(#nessuno):not(#nessuno)::after{animation-iteration-count:1!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}";
    document.body.append(foglio);
  });
  await expect(muro(page).locator(".mu-tit")).toHaveText(/luci/i, { timeout: 20_000 });
  await expect(fascia(page).locator("[data-mu-luci-scena] svg")).toHaveCount(1, {
    timeout: 20_000,
  });
}

async function vaiAllaPagina(page, indice, titolo) {
  await muro(page).locator(`.mu-testa [data-mu-pagina="${indice}"]`).click();
  await expect(muro(page).locator(".mu-tit")).toHaveText(titolo);
}

/* Si segna il disegno della scena: se torna lo stesso, non si e' rifatto. */
const segnaLaScena = (page) =>
  page.evaluate(() => {
    document.querySelector("#dm-muro [data-mu-luci-scena] svg").__dmSegnata = true;
  });
const laScenaESegnata = (page) =>
  page.evaluate(
    () => document.querySelector("#dm-muro [data-mu-luci-scena] svg")?.__dmSegnata === true,
  );

test("tornando sulla prima pagina la fascia e' quella di prima, e sulle altre non si vede", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo);
  await segnaLaScena(page);

  await vaiAllaPagina(page, 3, /auto/i);
  /* C'e', ma da parte: niente disegno, niente tocchi, e la pagina non le fa
   * posto. */
  await expect(fascia(page)).toHaveCount(1);
  await expect(fascia(page)).toHaveClass(/mu-luci-via/);
  await expect(fascia(page)).toHaveAttribute("inert", "");
  expect(
    await fascia(page).evaluate((nodo) => ({
      cv: getComputedStyle(nodo).contentVisibility,
      tocchi: getComputedStyle(nodo).pointerEvents,
      conLuci: nodo.parentElement.classList.contains("mu-con-luci"),
    })),
  ).toEqual({ cv: "hidden", tocchi: "none", conLuci: false });

  await vaiAllaPagina(page, 0, /luci/i);
  await expect(fascia(page)).not.toHaveClass(/mu-luci-via/);
  await expect(fascia(page)).toBeVisible();
  expect(await laScenaESegnata(page)).toBe(true);
  /* E sta in fondo, sotto la griglia, come prima. */
  const sotto = await page.evaluate(() => {
    const m = document.querySelector("#dm-muro");
    const f = m.querySelector(".mu-luci-fascia").getBoundingClientRect();
    const g = m.querySelector(".mu-g6").getBoundingClientRect();
    return f.top >= g.bottom - 1 && f.bottom <= window.innerHeight + 1;
  });
  expect(sotto).toBe(true);

  /* Anche passando dal riposo: svegliandosi la scena e' quella. */
  await page.evaluate(() => window.dmMuro.riposa());
  await expect(muro(page).locator(".mu-riposo").first()).toBeVisible({ timeout: 20_000 });
  await expect(fascia(page)).toHaveClass(/mu-luci-via/);
  await page.evaluate(() => window.dmMuro.torna());
  await expect(muro(page).locator(".mu-tit")).toHaveText(/luci/i, { timeout: 20_000 });
  await expect(fascia(page)).not.toHaveClass(/mu-luci-via/);
  expect(await laScenaESegnata(page)).toBe(true);
});

test("la griglia che scorre si ferma a righe intere e cambiando pagina torna in cima", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo);
  const griglia = muro(page).locator(".mu-g6.mu-scorre");
  await expect(griglia).toHaveCount(1);
  /* Un dito che lascia la griglia a meta' di una riga: si ferma a una riga
   * intera, e la prima riga non resta tagliata sotto la testa. */
  await griglia.evaluate((g) => g.scrollTo({ top: 40, behavior: "instant" }));
  await expect
    .poll(() =>
      griglia.evaluate((g) => {
        const passo = g.children[3].offsetTop - g.children[0].offsetTop;
        const resto = g.scrollTop % passo;
        return Math.min(resto, passo - resto) < 2;
      }),
    )
    .toBe(true);
  await griglia.evaluate((g) => g.scrollTo({ top: g.scrollHeight, behavior: "instant" }));
  await expect.poll(() => griglia.evaluate((g) => g.scrollTop)).toBeGreaterThan(0);

  await vaiAllaPagina(page, 2, /energia/i);
  await vaiAllaPagina(page, 0, /luci/i);
  await expect.poll(() => griglia.evaluate((g) => g.scrollTop)).toBe(0);
  /* E la prima riga intera sotto la testa. */
  const sottoLaTesta = await page.evaluate(() => {
    const m = document.querySelector("#dm-muro");
    const testa = m.querySelector(".mu-testa").getBoundingClientRect();
    const prima = m.querySelector(".mu-g6>*").getBoundingClientRect();
    return prima.top >= testa.bottom;
  });
  expect(sottoLaTesta).toBe(true);
});
