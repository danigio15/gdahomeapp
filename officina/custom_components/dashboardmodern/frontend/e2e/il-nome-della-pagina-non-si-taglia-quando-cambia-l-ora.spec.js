/* Il nome della pagina, in testa al pannello a muro, resta intero a ogni ora.
 *
 * «Non entrano i nomi della sezione: esce "AU…", "CLI…".» Dal campo, da un
 * pannello da 890x500 con quattro pagine, i gradi e l'ora in testa.
 *
 * Il carattere dell'ora e dei gradi non ha le cifre larghe uguali: l'«1» e'
 * stretto tre quarti dello «0». La testa si misura una volta e la misura si
 * ricorda contando le cifre tutte uguali; presa alle 11:11 con 11 gradi, il
 * nome aveva il suo posto intero, e con 24 gradi alle 20:38 quel posto non
 * c'era piu': il nome finiva coi puntini, e restava cosi'. In una prova fatta
 * a un'ora sola non si vede mai — e un pannello acceso da giorni ci passa
 * sempre.
 *
 * Qui si misura all'ora stretta, si fa passare il tempo e salire la
 * temperatura, e si guarda che la testa sia larga uguale, che nessun nome sia
 * tagliato e che le linguette abbiano ancora tutte il loro nome.
 */
import { expect, test } from "@playwright/test";
import { SEME_A_MURO, STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

test.use({
  viewport: { width: 890, height: 500 },
  deviceScaleFactor: 1.5,
  isMobile: true,
  hasTouch: true,
  timezoneId: "Europe/Rome",
  locale: "it-IT",
});

const PAGINE = [
  { id: "luci", modello: "luci" },
  { id: "clima", modello: "clima" },
  { id: "energia", modello: "energia" },
  { id: "auto", modello: "auto" },
];
const MURO = { attiva: true, pronte: true, riposo: { attivo: false, minuti: 2 }, pagine: PAGINE };
const NOMI = [/luci/i, /clima/i, /energia/i, /auto/i];

const testa = (page) => page.locator("#dm-muro .mu-strato:not(.mu-via) .mu-testa");

/* Cosa c'e' in testa, adesso: quanto e' largo il blocco dell'ora, se il nome
 * e' tagliato (piu' largo del suo riquadro), e quante linguette hanno il nome
 * scritto. */
const laTesta = (page) =>
  page.evaluate(() => {
    const t = document.querySelector("#dm-muro .mu-strato:not(.mu-via) .mu-testa");
    const nome = t.querySelector(".mu-tit");
    const intervallo = document.createRange();
    intervallo.selectNodeContents(nome);
    const zoom = nome.getBoundingClientRect().width / nome.offsetWidth || 1;
    return {
      nome: nome.textContent,
      tagliato: intervallo.getBoundingClientRect().width / zoom > nome.clientWidth + 1,
      ora: Math.round(t.querySelector(".mu-ora").getBoundingClientRect().width),
      coiNomi: [...t.querySelectorAll(".mu-pagine button span")].filter(
        (s) => s.getBoundingClientRect().width > 0,
      ).length,
      sporge: t.scrollWidth > t.clientWidth + 1,
    };
  });

async function giroDellePagine(page) {
  const viste = [];
  for (const [indice, nome] of NOMI.entries()) {
    await testa(page).locator(`[data-mu-pagina="${indice}"]`).click();
    await expect(testa(page).locator(".mu-tit")).toHaveText(nome);
    viste.push(await laTesta(page));
  }
  return viste;
}

test("l'ora e i gradi cambiano, la testa resta larga uguale e i nomi interi", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  /* Le cifre piu' strette che ci siano: tutti «1». */
  await page.clock.install({ time: new Date("2026-10-14T11:11:00+02:00") });
  await apriLaCasaAMuro(page, testInfo, {
    muro: MURO,
    stati: {
      ...STATI_A_MURO,
      "weather.casa": { state: "partlycloudy", attributes: { temperature: 11 } },
    },
    seme: SEME_A_MURO,
  });
  await expect(testa(page).locator(".mu-tit")).toHaveText(/luci/i, { timeout: 20_000 });
  await expect(testa(page).locator(".mu-h")).toHaveText("11:11");
  await expect(testa(page).locator(".mu-meteo b")).toHaveText("11°");

  const prima = await giroDellePagine(page);
  for (const vista of prima) {
    expect(vista.tagliato, `${vista.nome} tagliato alle 11:11`).toBe(false);
    expect(vista.sporge, `${vista.nome}: la testa sporge`).toBe(false);
    /* Quattro pagine, quattro nomi scritti: non solo quello dell'aperta. */
    expect(vista.coiNomi, `${vista.nome}: linguette senza nome`).toBe(4);
  }

  /* Passano le ore e fa piu' caldo: le stesse cifre, piu' larghe. */
  await page.evaluate(() => {
    const raw = eval("_RAW_STATES");
    raw["weather.casa"] = {
      ...raw["weather.casa"],
      attributes: { ...raw["weather.casa"].attributes, temperature: 24 },
    };
  });
  await page.clock.fastForward("09:27:00");
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} })),
  );
  await expect(testa(page).locator(".mu-h")).toHaveText("20:38");
  await expect(testa(page).locator(".mu-meteo b")).toHaveText("24°");

  const dopo = await giroDellePagine(page);
  for (const [indice, vista] of dopo.entries()) {
    expect(vista.tagliato, `${vista.nome} tagliato alle 20:38`).toBe(false);
    expect(vista.sporge, `${vista.nome}: la testa sporge`).toBe(false);
    expect(vista.coiNomi, `${vista.nome}: linguette senza nome`).toBe(4);
    /* Il blocco dell'ora tiene il posto delle cifre piu' larghe: non cambia. */
    expect(vista.ora, `${vista.nome}: l'ora ha cambiato larghezza`).toBe(prima[indice].ora);
  }
});
