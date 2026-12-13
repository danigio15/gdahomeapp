/* Sul pannello a muro una classe che cambia tocca chi la porta, non tutto
 * quello che ha dentro.
 *
 * Dal campo, con l'analisi di un NSPanel: tornare sulla pagina «Luci» costava
 * sei decimi e mezzo di secondo di soli stili, ogni volta, e il cambio di
 * scheda era «sempre lento». Era una regola del foglio dei riquadri con la
 * foto — il testo bianco «tranne dentro una pillola», scritta guardando gli
 * antenati — che faceva ricalcolare al browser l'intero sottoalbero a ogni
 * classe cambiata, dovunque. Cambiando scheda cambia la classe della pagina:
 * tutta la pagina, e con lei gli ottocento pezzi della fascia delle luci.
 *
 * Qui il browser vero dice due cose:
 * - la regola nuova veste gli stessi elementi di quella di prima, uno per uno;
 * - con la regola nuova una classe cambiata in cima alla pagina tocca solo
 *   la pagina, e con quella di prima toccava tutto quello che ha dentro
 *   (cosi' la prova cade se la misura smette di misurare).
 *
 * Il pannello e' quello dell'analisi: 890x500, a tocco. */
import { expect, test } from "@playwright/test";
import { STILE_DEI_RIQUADRI } from "../src/sections/lo-stile-dei-riquadri.js";
import { SEME_A_MURO, STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

test.use({
  viewport: { width: 890, height: 500 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  timezoneId: "Europe/Rome",
  locale: "it-IT",
});

const ADESSO = new Date("2026-10-14T18:30:00+02:00");

const MURO = {
  attiva: true,
  pagine: [
    { id: "luci", modello: "luci" },
    { id: "clima", modello: "clima" },
    { id: "energia", modello: "energia" },
  ],
};

const muro = (page) => page.locator("#dm-muro");

async function alPannello(page, testInfo) {
  test.setTimeout(150_000);
  await page.clock.install({ time: ADESSO });
  await apriLaCasaAMuro(page, testInfo, { muro: MURO, stati: STATI_A_MURO, seme: SEME_A_MURO });
  await expect(muro(page).locator(".mu-tit")).toHaveText(/luci/i, { timeout: 20_000 });
}

/* Una card con la foto sotto, con dentro tutto quello che la regola nomina:
 * il testo semplice a ogni profondita', i tasti, le pillole, i distintivi, le
 * etichette — e il loro contenuto, che ha un colore suo. */
const CARD_DI_PROVA = `
<div class="dm-rq-fondo" id="prova-card">
  <span data-p="nome">Soggiorno</span>
  <div data-p="riga"><b data-p="numero">21</b><em data-p="unita">°C</em></div>
  <div><div><p data-p="in-fondo">in fondo</p><label data-p="etichetta">Etichetta</label></div></div>
  <h3 data-p="titolo">Titolo</h3><strong data-p="forte">Forte</strong><output data-p="uscita">7</output>
  <button data-p="tasto">Tasto <span data-p="nel-tasto">dentro</span></button>
  <select data-p="scelta"><option>uno</option></select><input data-p="campo" value="x" />
  <span class="x-pill" data-p="pillola">pillola <span data-p="nella-pillola">dentro</span><b data-p="nella-pillola-b">b</b></span>
  <span class="dm-stanze-pill" data-p="pillola-vera"><span><em data-p="due-sotto-la-pillola">giu'</em></span></span>
  <span class="un-badge" data-p="distintivo">distintivo <span data-p="nel-distintivo">dentro</span></span>
  <div class="mu-chip" data-p="gettone">gettone <span data-p="nel-gettone">dentro</span></div>
  <span class="x-flag" data-p="bandierina">bandierina <span data-p="nella-bandierina">dentro</span></span>
  <span class="x-tag" data-p="targhetta">targhetta <b data-p="nella-targhetta">dentro</b></span>
  <i data-p="corsivo">corsivo</i><small data-p="piccolo">piccolo</small>
</div>`;

const COLORI_DI_CASA = `
#prova-card{color:rgb(10,20,30)}
#prova-card :is(span,b,em,p,label,h3,strong,output,div,i,small){color:rgb(40,50,60)}
#prova-card .x-pill,#prova-card .dm-stanze-pill,#prova-card .un-badge,#prova-card .mu-chip{color:rgb(70,80,90)}
#prova-card .x-pill span,#prova-card .un-badge span,#prova-card .mu-chip span{color:rgb(100,110,120)}`;

const comeSonoVestiti = (page) =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll("#prova-card [data-p]")].map((el) => {
        const stile = getComputedStyle(el);
        return [el.dataset.p, `${stile.color} | ${stile.textShadow}`];
      }),
    ),
  );

test("la regola nuova veste gli stessi elementi di quella di prima", async ({ page }, testInfo) => {
  await alPannello(page, testInfo);
  const foglio = page.locator("#dm-riquadri-con-immagine-style");
  await expect(foglio).toHaveCount(1);
  /* Questo browser le domande di stile le capisce: il foglio e' quello nuovo. */
  const nuovo = await foglio.evaluate((nodo) => nodo.textContent);
  expect(nuovo).toContain("@container style(--dm-rq-bianco:1)");
  expect(nuovo).not.toContain('[class*="pill"] *');

  await page.evaluate(
    ({ card, colori }) => {
      const base = document.createElement("style");
      base.id = "prova-colori";
      base.textContent = colori;
      document.head.prepend(base);
      const ospite = document.createElement("div");
      ospite.innerHTML = card;
      document.body.append(ospite);
    },
    { card: CARD_DI_PROVA, colori: COLORI_DI_CASA },
  );
  const colNuovo = await comeSonoVestiti(page);

  await foglio.evaluate((nodo, vecchio) => {
    nodo.textContent = vecchio;
  }, STILE_DEI_RIQUADRI);
  const colVecchio = await comeSonoVestiti(page);

  expect(colNuovo).toEqual(colVecchio);
  /* E la prova guarda davvero qualcosa: il testo e' bianco, quello dentro la
   * pillola, il distintivo e il gettone no, il tasto e il suo contenuto no. */
  const bianco = /^rgb\(255, 255, 255\) \| .*0px 1px 2px/;
  for (const chi of ["nome", "riga", "numero", "unita", "in-fondo", "etichetta", "titolo"])
    expect(colNuovo[chi], chi).toMatch(bianco);
  for (const chi of ["distintivo", "gettone", "nella-bandierina", "nella-targhetta"])
    expect(colNuovo[chi], chi).toMatch(bianco);
  for (const chi of [
    "nella-pillola",
    "nella-pillola-b",
    "due-sotto-la-pillola",
    "nel-distintivo",
    "nel-gettone",
    "nel-tasto",
    "pillola",
    "bandierina",
    "targhetta",
    "corsivo",
    "piccolo",
  ])
    expect(colNuovo[chi], chi).not.toMatch(/^rgb\(255, 255, 255\)/);
});

/* Che cosa fa il browser quando cambia una classe sulla pagina del pannello:
 * lo dice lui, nella sua traccia — «tocca lei» oppure «tocca tutto quello che
 * ha dentro». (Contare gli elementi ricalcolati non basta: sulla plancia delle
 * prove c'e' sempre qualcos'altro che si muove, e il conto lo sporca.) */
const TRACCIA_DEGLI_STILI = "disabled-by-default-devtools.timeline.invalidationTracking";

async function chiToccaUnaClasse(page, browser) {
  await page.evaluate(() => document.body.offsetWidth);
  await browser.startTracing(page, { categories: ["devtools.timeline", TRACCIA_DEGLI_STILI] });
  await page.evaluate(() => {
    const pagina = document.querySelector("#dm-muro .mu-pagina");
    pagina.classList.add("prova-di-una-classe");
    return document.body.offsetWidth;
  });
  const traccia = JSON.parse((await browser.stopTracing()).toString("utf8"));
  await page.evaluate(() => {
    document.querySelector("#dm-muro .mu-pagina").classList.remove("prova-di-una-classe");
    return document.body.offsetWidth;
  });
  return traccia.traceEvents
    .filter((evento) => evento.name === "StyleInvalidatorInvalidationTracking")
    .map((evento) => evento.args?.data || {})
    .filter((dato) => /mu-pagina/.test(dato.nodeName || ""))
    .map((dato) => String(dato.reason || ""));
}

const TUTTO_QUELLO_CHE_HA_DENTRO = /invalidates subtree/i;

test("una classe cambiata sulla pagina non fa ricalcolare tutta la pagina", async ({
  page,
  browser,
}, testInfo) => {
  await alPannello(page, testInfo);
  const dentro = await page.evaluate(
    () => document.querySelectorAll("#dm-muro .mu-pagina *").length,
  );
  expect(dentro).toBeGreaterThan(60);

  const conLaNuova = await chiToccaUnaClasse(page, browser);
  expect(conLaNuova.length).toBeGreaterThan(0);
  expect(conLaNuova.filter((motivo) => TUTTO_QUELLO_CHE_HA_DENTRO.test(motivo))).toEqual([]);

  /* Con la regola di prima toccava tutto: se qui non lo dice, la misura qui
   * sopra non sta misurando niente. */
  await page.locator("#dm-riquadri-con-immagine-style").evaluate((nodo, vecchio) => {
    nodo.textContent = vecchio;
  }, STILE_DEI_RIQUADRI);
  const conLaVecchia = await chiToccaUnaClasse(page, browser);
  expect(conLaVecchia.some((motivo) => TUTTO_QUELLO_CHE_HA_DENTRO.test(motivo))).toBe(true);
});
