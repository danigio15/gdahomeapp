import { expect, test } from "@playwright/test";
import { nellaCasaDemo } from "./helpers/casa-demo.js";

/* Il Config nuovo e' l'unico Config: cambia la veste, non quello che si salva.
 *
 * «Deve partire in automatico il Config nuovo, togli il flag: il Config
 *  vecchio non si deve vedere più.» Niente interruttore: si apre il Config e
 * c'e' la pagina iniziale, senza la colonna delle linguette di una volta.
 *
 * Poi la casa demo, scheda per scheda, come una persona: un clic sulla
 * linguetta (nascosta: la carta della pagina iniziale fa lo stesso clic), si
 * scrivono dei valori nei campi a cui il Config nuovo mette un nome sopra — i
 * numeri di Piscina e Irrigazione, l'orario di partenza — e la stanza di una
 * luce, e si preme il «Salva» della scheda. Alla fine:
 *
 *  - ogni scheda e' passata dalla veste nuova e ha i suoi campi;
 *  - riaprendo le schede, i campi riportano quello che si e' scritto: e'
 *    arrivato al ponte ed e' tornato indietro dalla strada di sempre;
 *  - l'orario scritto e' nel salvataggio.
 *
 * Se un domani la veste toccasse un campo nel modo sbagliato (un nome messo
 * dove il guscio cerca il vicino, una parte nascosta che non si salva), qui
 * si vede. */

/* Campi che il «Salva» della scheda non salva, e quindi non si rileggono: i
 * minuti della zona d'irrigazione NUOVA vanno con «Aggiungi zona», e il
 * modulo torna ai suoi 10 a ogni disegno. */
const DI_UN_ALTRO_TASTO = ["ed-irr-min"];

const FUORI_DAL_MODULO = "#dm-cn-inizio,#dm-cn-binario,.dm-cn-testa,.dm-cn-scelta,.dm-cn-nome";

async function apriIlConfig(page) {
  await page.evaluate(() => {
    if (!document.getElementById("editor-modal")?.classList.contains("show"))
      window.apriConfigEntita();
  });
  await expect(page.locator("#editor-modal .ed-tab[data-tab]").first()).toBeAttached({
    timeout: 30_000,
  });
}

async function giroDelConfig(page) {
  page.on("dialog", (d) => d.accept().catch(() => {}));
  await nellaCasaDemo(page);
  await apriIlConfig(page);
  /* Parte da solo, dalla pagina iniziale, senza le linguette di una volta. */
  await expect(page.locator("#editor-modal[data-dm-cn]")).toHaveCount(1);
  await expect(page.locator("#dm-cn-inizio")).toBeVisible();
  await expect(page.locator("#editor-modal .ed-shell > .ed-tabs")).toBeHidden();
  await expect(page.locator("[data-dm-cn-scelta],[data-dm-cn-spegni]")).toHaveCount(0);
  const schede = await page.evaluate(() =>
    [...document.querySelectorAll("#editor-modal .ed-tab[data-tab]")].map((n) => n.dataset.tab),
  );
  const campi = {};
  const vesti = {};
  const scritti = {};
  for (const scheda of schede) {
    await apriIlConfig(page);
    /* Come una persona: un clic sulla linguetta (nel Config nuovo e' nascosta,
     * e la carta della pagina iniziale fa lo stesso clic). */
    await page.evaluate(
      (s) => document.querySelector(`#editor-modal .ed-tab[data-tab="${s}"]`)?.click(),
      scheda,
    );
    /* Il Config nuovo ripassa la scheda fino a un secondo dopo. */
    await page.waitForTimeout(1200);
    vesti[scheda] = await page.locator("#editor-modal[data-dm-cn]").count();
    const fotografa = () =>
      page.evaluate((fuori) => {
        const body = document.getElementById("ed-body");
        if (!body) return [];
        return [...body.querySelectorAll("input,select,textarea")]
          .filter((n) => !n.closest(fuori))
          .map((n) => [
            n.tagName,
            /* Alcuni campi hanno in coda al nome cinque lettere a caso, nuove
             * a ogni disegno della scheda. */
            (n.id || n.name || "").replace(/-\d+-[a-z0-9]{5}$/, "-#"),
            n.type || "",
            n.type === "file" ? "" : String(n.value ?? ""),
            n.checked ? 1 : 0,
            n.disabled ? 1 : 0,
            n.parentElement?.tagName || "",
            [...(n.parentElement?.children || [])].filter((x) => !x.matches(fuori)).indexOf(n),
          ]);
      }, FUORI_DAL_MODULO);
    /* Qualche campo lo aggiunge un aiutante un istante dopo (il «Nome
     * umidita'» delle Temperature): si guarda quando la scheda e' ferma. */
    let foto = await fotografa();
    for (let giro = 0; giro < 8; giro += 1) {
      await page.waitForTimeout(400);
      const ancora = await fotografa();
      if (JSON.stringify(ancora) === JSON.stringify(foto)) break;
      foto = ancora;
    }
    campi[scheda] = foto;
    scritti[scheda] = await page.evaluate((saltati) => {
      const body = document.getElementById("ed-body");
      if (!body) return [];
      const n = [];
      const scrivi = (campo, valore) => {
        campo.value = valore;
        campo.dispatchEvent(new Event("input", { bubbles: true }));
        campo.dispatchEvent(new Event("change", { bubbles: true }));
        if (campo.id) n.push([campo.id, valore]);
      };
      for (const campo of body.querySelectorAll(
        'div[style*="display:flex"] > :is(input[title],#ed-irr-time,#ed-pl-time)',
      )) {
        if (saltati.includes(campo.id)) continue;
        if (campo.type === "number") scrivi(campo, "7");
        else if (campo.type === "time") scrivi(campo, "06:45");
      }
      for (const stanza of body.querySelectorAll("select.dm-light-room")) {
        if (stanza.options.length > 1) {
          stanza.selectedIndex = stanza.options.length - 1;
          stanza.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
      return n;
    }, DI_UN_ALTRO_TASTO);
    const salva = page.locator("#ed-body [data-dm-save-all]");
    if (await salva.count()) {
      await salva.first().evaluate((b) => b.click());
      await page.waitForTimeout(700);
    }
  }
  /* Di nuovo nelle schede dove si e' scritto: i campi lo riportano. */
  const riletti = {};
  for (const [scheda, valori] of Object.entries(scritti)) {
    if (!valori.length) continue;
    await apriIlConfig(page);
    await page.evaluate(
      (s) => document.querySelector(`#editor-modal .ed-tab[data-tab="${s}"]`)?.click(),
      scheda,
    );
    await page.waitForTimeout(1200);
    riletti[scheda] = await page.evaluate(
      (ids) => ids.map(([id]) => [id, document.getElementById(id)?.value ?? null]),
      valori,
    );
  }
  await page.waitForTimeout(1500);
  const salvato = await page.evaluate(() => {
    const valori = window.__CASA_IN_PAGINA__?.scatto?.()?.values || {};
    const leggi = (v) => {
      try {
        return JSON.parse(v);
      } catch (_e) {
        return v;
      }
    };
    return Object.fromEntries(Object.entries(valori).map(([k, v]) => [k, leggi(v)]));
  });
  return { schede, campi, vesti, scritti, riletti, salvato };
}

test("ogni scheda col Config nuovo, e quello che si scrive si salva", async ({ page }) => {
  test.setTimeout(300_000);
  const giro = await giroDelConfig(page);
  expect(giro.schede.length).toBeGreaterThan(20);
  /* Il giro e' passato davvero dalla veste nuova, scheda per scheda. */
  expect(giro.schede.filter((scheda) => giro.vesti[scheda] !== 1)).toEqual([]);
  expect(giro.schede.filter((scheda) => !giro.campi[scheda]?.length).length).toBeLessThan(
    giro.schede.length / 2,
  );
  const scritti = Object.values(giro.scritti).flat();
  expect(scritti.length).toBeGreaterThan(3);
  /* Tutte le differenze in una volta, non solo la prima. */
  const differenze = [];
  for (const [scheda, valori] of Object.entries(giro.scritti))
    for (const [id, valore] of valori) {
      const riletto = (giro.riletti[scheda] || []).find(([una]) => una === id)?.[1];
      if (riletto !== valore) differenze.push({ scheda, id, scritto: valore, riletto });
    }
  if (process.env.DM_PARITA)
    (await import("node:fs")).writeFileSync(
      process.env.DM_PARITA,
      JSON.stringify({ differenze, scritti: giro.scritti }, null, 1),
    );
  expect(differenze).toEqual([]);
  if (scritti.some(([, valore]) => valore === "06:45"))
    expect(JSON.stringify(giro.salvato)).toContain("06:45");
});
