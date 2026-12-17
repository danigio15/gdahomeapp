import { expect, test } from "@playwright/test";
import { nellaCasaDemo } from "./helpers/casa-demo.js";

/* Il Config nuovo cambia la veste, non quello che si salva.
 *
 * La stessa casa demo, la stessa sequenza di gesti, due volte: col Config di
 * prima e col Config nuovo. Si passa ogni scheda, si scrivono gli stessi
 * valori negli stessi campi — i numeri di Piscina e Irrigazione, a cui il
 * Config nuovo mette un nome sopra, e la stanza di una luce — e si preme il
 * «Salva» della scheda. Alla fine:
 *
 *  - in ogni scheda ci sono gli stessi campi, con gli stessi valori: il Config
 *    nuovo non ne toglie, non ne aggiunge e non ne sposta fuori dal modulo;
 *  - quello che arriva al ponte e' identico, voce per voce.
 *
 * Se un domani la veste nuova toccasse un campo nel modo sbagliato (un nome
 * messo dove il guscio cerca il vicino, una parte nascosta che non si salva),
 * qui si vede la differenza. */

test.describe.configure({ mode: "serial" });

const esiti = {};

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

async function giroDelConfig(page, nuovo) {
  page.on("dialog", (d) => d.accept().catch(() => {}));
  await nellaCasaDemo(page);
  await apriIlConfig(page);
  if (nuovo) {
    /* Come lo accende una persona: l'interruttore in Impostazioni. */
    await page.evaluate(() => window.editorSwitch("visib"));
    await page.locator("[data-dm-cn-scelta]").click();
    await expect(page.locator("#editor-modal[data-dm-cn]")).toHaveCount(1);
  }
  const schede = await page.evaluate(() =>
    [...document.querySelectorAll("#editor-modal .ed-tab[data-tab]")].map((n) => n.dataset.tab),
  );
  const campi = {};
  const vesti = {};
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
    const scritti = await page.evaluate(() => {
      const body = document.getElementById("ed-body");
      if (!body) return 0;
      let n = 0;
      const scrivi = (campo, valore) => {
        campo.value = valore;
        campo.dispatchEvent(new Event("input", { bubbles: true }));
        campo.dispatchEvent(new Event("change", { bubbles: true }));
        n += 1;
      };
      for (const campo of body.querySelectorAll(
        'div[style*="display:flex"] > :is(input[title],#ed-irr-time,#ed-pl-time)',
      )) {
        if (campo.type === "number") scrivi(campo, "7");
        else if (campo.type === "time") scrivi(campo, "06:45");
      }
      for (const stanza of body.querySelectorAll("select.dm-light-room")) {
        if (stanza.options.length > 1) {
          stanza.selectedIndex = stanza.options.length - 1;
          stanza.dispatchEvent(new Event("change", { bubbles: true }));
          n += 1;
        }
      }
      return n;
    });
    const salva = page.locator("#ed-body [data-dm-save-all]");
    if (scritti || (await salva.count())) {
      if (await salva.count()) {
        await salva.first().evaluate((b) => b.click());
        await page.waitForTimeout(700);
      }
    }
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
  return { schede, campi, vesti, salvato };
}

/* Quello che cambia da sola a ogni salvataggio: orari e contatori. */
function senzaOrologi(valore) {
  if (Array.isArray(valore)) return valore.map(senzaOrologi);
  if (!valore || typeof valore !== "object") return valore;
  return Object.fromEntries(
    Object.entries(valore)
      .filter(
        ([k]) =>
          !/^(updated_at|updatedAt|saved_at|savedAt|touched_at|revision|writer_generation)$/.test(
            k,
          ),
      )
      .map(([k, v]) => [
        k,
        /* L'id di una luce si rifa' nuovo a ogni salvataggio delle Luci. */
        k === "id" && /^lights-[0-9a-f-]{36}$/.test(String(v)) ? "lights-#" : senzaOrologi(v),
      ]),
  );
}

test("col Config di prima", async ({ page }) => {
  test.setTimeout(300_000);
  esiti.prima = await giroDelConfig(page, false);
  expect(esiti.prima.schede.length).toBeGreaterThan(20);
  for (const scheda of esiti.prima.schede) expect(esiti.prima.vesti[scheda], scheda).toBe(0);
});

test("col Config nuovo", async ({ page }) => {
  test.setTimeout(300_000);
  esiti.nuovo = await giroDelConfig(page, true);
  /* Il giro e' passato davvero dalla veste nuova, scheda per scheda. */
  expect(esiti.nuovo.schede.filter((scheda) => esiti.nuovo.vesti[scheda] !== 1)).toEqual([]);
});

test("stessi campi e stesso salvataggio", async () => {
  test.skip(!esiti.prima || !esiti.nuovo, "manca uno dei due giri");
  expect(esiti.nuovo.schede).toEqual(esiti.prima.schede);
  /* Tutte le differenze in una volta, non solo la prima. */
  const differenze = [];
  const riga = (c) => JSON.stringify(c);
  for (const scheda of esiti.prima.schede) {
    const a = (esiti.prima.campi[scheda] || []).map(riga);
    const b = (esiti.nuovo.campi[scheda] || []).map(riga);
    const soloPrima = a.filter((x) => !b.includes(x));
    const soloNuovo = b.filter((x) => !a.includes(x));
    if (soloPrima.length || soloNuovo.length) differenze.push({ scheda, soloPrima, soloNuovo });
  }
  const prima = senzaOrologi(esiti.prima.salvato);
  const nuovo = senzaOrologi(esiti.nuovo.salvato);
  for (const chiave of new Set([...Object.keys(prima), ...Object.keys(nuovo)]))
    if (JSON.stringify(prima[chiave]) !== JSON.stringify(nuovo[chiave]))
      differenze.push({ salvato: chiave, prima: prima[chiave], nuovo: nuovo[chiave] });
  if (process.env.DM_PARITA)
    (await import("node:fs")).writeFileSync(
      process.env.DM_PARITA,
      JSON.stringify(differenze, null, 1),
    );
  expect(differenze).toEqual([]);
});
