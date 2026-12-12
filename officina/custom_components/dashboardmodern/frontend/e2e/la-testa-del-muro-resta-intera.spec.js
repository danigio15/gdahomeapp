/* La testa del NSPanel resta intera, uguale su ogni pagina.
 *
 * Dal campo: «le card in alto quando cambio sezione si sballano, non
 * mantengono le scritte reali». Sul 480x480, con quattro pagine e un nome
 * lungo («Soggiorno»), anche con le sole icone la testa non ci stava: l'ora
 * usciva tagliata («18:3») e la testa, piu' larga di se', scorreva di lato al
 * tocco su una linguetta, portandosi via il ☰ e il titolo. Ora l'ultimo
 * gradino stringe le linguette e, se serve, fa scorrere solo loro. */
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

const MURO = {
  attiva: true,
  pagine: [
    { id: "luci", modello: "luci" },
    { id: "p1", modello: "stanza", stanza: "Soggiorno" },
    { id: "clima", modello: "clima" },
    { id: "energia", modello: "energia" },
  ],
};

const muro = (page) => page.locator("#dm-muro");

const comeStaLaTesta = (page) =>
  page.evaluate(() => {
    const testa = document.querySelector("#dm-muro .mu-testa");
    const b = testa.getBoundingClientRect();
    const ora = testa.querySelector(".mu-h");
    const menu = testa.querySelector(".mu-menu").getBoundingClientRect();
    const r = document.createRange();
    r.selectNodeContents(ora);
    const cifre = r.getBoundingClientRect();
    return {
      scorsa: testa.scrollLeft,
      menuDentro: menu.left >= b.left - 0.5,
      oraDentro: cifre.right <= b.right + 0.5,
      ora: ora.textContent,
      misuraOra: getComputedStyle(ora).fontSize,
      titoloIntero: (() => {
        const tit = testa.querySelector(".mu-tit");
        return tit.scrollWidth <= tit.clientWidth + 1;
      })(),
    };
  });

test("cambiando pagina la testa non scorre e l'ora resta intera", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.clock.install({ time: new Date("2026-10-14T18:30:00+02:00") });
  await apriLaCasaAMuro(page, testInfo, { muro: MURO, stati: STATI_A_MURO, seme: SEME_A_MURO });
  await expect(muro(page).locator(".mu-tit")).toHaveText(/luci/i, { timeout: 20_000 });

  const misure = new Set();
  for (const giro of [0, 1, 2, 3, 2, 1, 0]) {
    await muro(page).locator(`.mu-testa [data-mu-pagina="${giro}"]`).click();
    await expect(muro(page).locator(`.mu-testa [data-mu-pagina="${giro}"]`)).toHaveClass(/si/);
    await expect
      .poll(() => comeStaLaTesta(page))
      .toMatchObject({
        scorsa: 0,
        menuDentro: true,
        oraDentro: true,
        ora: "18:30",
        titoloIntero: true,
      });
    misure.add((await comeStaLaTesta(page)).misuraOra);
  }
  /* E l'ora e' della stessa misura su ogni pagina: niente sobbalzi. */
  expect(misure.size).toBe(1);
});
