import { expect, test } from "@playwright/test";
import { nellaCasaDemo } from "./helpers/casa-demo.js";

/* Nell'app Android la plancia gira in una webview: li' `env(safe-area-
 * inset-bottom)` vale zero e la barra dei tasti di Android sta sopra la
 * pagina. L'app scrive l'altezza vera in `--dm-fondo-di-sistema`: il piede
 * con «Salva sezione» deve salire di quanto vale, non finirci sotto.
 * E nell'elenco «Immagini dei riquadri» ogni voce mostra il segno della sua
 * famiglia (o il disegno della stanza), non la cornice 🖼️ uguale al tasto. */

const BARRA = 48;

async function apriLaVoce(page, voce) {
  page.on("dialog", (d) => d.accept().catch(() => {}));
  await nellaCasaDemo(page);
  await expect(page.locator("#cd-boot-overlay")).toHaveCount(0, { timeout: 60_000 });
  /* Come fa l'app (premesse.dart): scrive la sua misura e la riscrive ogni
   * volta che la plancia rifa' il conto. */
  await page.evaluate((h) => {
    const radice = document.documentElement;
    const scrivi = () => {
      if (radice.style.getPropertyValue("--dm-fondo-di-sistema") !== `${h}px`)
        radice.style.setProperty("--dm-fondo-di-sistema", `${h}px`);
    };
    scrivi();
    new MutationObserver(scrivi).observe(radice, { attributes: true, attributeFilter: ["style"] });
  }, BARRA);
  await page.evaluate(() => window.apriConfigEntita());
  await expect(page.locator("#dm-cn-inizio .dm-cn-carta").first()).toBeVisible({ timeout: 30_000 });
  await page.locator(`#dm-cn-inizio [data-dm-cn-voce="${voce}"]`).click();
}

test("il piede del Config lascia libero il posto della barra di Android", async ({ page }) => {
  await apriLaVoce(page, "home");
  const piede = page.locator("#ed-body > .dm-save-footer");
  await expect(piede).toBeVisible({ timeout: 20_000 });
  const spazio = await piede.evaluate((n) => parseFloat(getComputedStyle(n).paddingBottom));
  expect(spazio).toBeGreaterThanOrEqual(BARRA + 12);
});

test("le voci dei riquadri mostrano il loro segno, non la cornice", async ({ page }) => {
  await apriLaVoce(page, "home");
  const luce = page.locator('[data-dm-rq-card^="card:luci"] .dm-rq-pollicino').first();
  await expect(luce).toBeAttached({ timeout: 20_000 });
  await expect(luce).toHaveText("💡");
  const stanza = page.locator('[data-dm-rq-card^="card:stanze"] .dm-rq-pollicino').first();
  await expect(stanza).toBeAttached();
  /* Il disegno della stanza e' fatto da noi: niente `<ha-icon>`, che
   * nell'app non esiste e lascia il quadratino vuoto. */
  await expect(stanza.locator("ha-icon")).toHaveCount(0);
  await expect(stanza.locator("svg, .dm-icon-engine-glyph").first()).toBeAttached();
  const testi = await page
    .locator(".dm-rq-riga .dm-rq-pollicino")
    .evaluateAll((ns) => ns.map((n) => n.textContent.trim()));
  expect(testi.length).toBeGreaterThan(0);
  expect(testi.filter((t) => t === "🖼️")).toEqual([]);
  expect(testi.filter((t) => /^mdi:/i.test(t))).toEqual([]);
});
