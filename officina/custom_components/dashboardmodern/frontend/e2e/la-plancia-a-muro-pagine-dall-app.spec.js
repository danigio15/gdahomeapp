/* Dal menu dell'app, «Automazioni» su un tablet a muro apre le automazioni.
 *
 * Dal video di un tester: l'app su un tablet da 10 pollici, con la plancia
 * scelta che e' un pannello a muro. Menu, «Automazioni»: il menu si chiudeva
 * e restava il pannello. La plancia apriva la pagina, ma sotto il pannello a
 * tutto schermo, dove nessuno la vede. Lo stesso per «Dispositivi» e
 * «Aiutanti», le altre pagine dell'app a schermo pieno.
 *
 * Adesso il pannello si fa da parte finche' la pagina e' aperta, e torna
 * appena la si lascia: con la maniglia «torna» dell'app, col messaggio del
 * riquadro nel browser, o da dentro la pagina («← Home»).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { MURO_DI_PROVA, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const PREMESSE = join(QUI, "../../../../../app/lib/plancia/premesse.dart");

/* Lo script dell'app com'e' scritto nel suo sorgente: le stringhe Dart una
 * dopo l'altra, senza i commenti che ci stanno in mezzo. */
function loScriptDellApp() {
  const dart = readFileSync(PREMESSE, "utf8");
  const da = dart.indexOf("static const String laConfigFuoriDallaPlancia =");
  const a = dart.indexOf("'})();</script>';", da) + 17;
  const pezzo = dart.slice(da, a).replace(/\/\*[\s\S]*?\*\//g, "");
  const testo = [...pezzo.matchAll(/'((?:\\.|[^'\\])*)'/g)]
    .map((m) => m[1].replace(/\\(.)/g, "$1"))
    .join("");
  const stile = testo.slice(testo.indexOf("<style"), testo.indexOf("</style>") + 8);
  const script = testo.slice(testo.indexOf("<script>") + 8, testo.lastIndexOf("</script>"));
  return { stile, script };
}

async function conLApp(page) {
  const { stile, script } = loScriptDellApp();
  await page.addInitScript(
    ({ stile, script }) => {
      /* Il canale del telefono: quello che la pagina dice all'app. */
      window.__DETTI__ = [];
      window.gdahomeDice = { postMessage: (m) => window.__DETTI__.push(m) };
      document.addEventListener("DOMContentLoaded", () =>
        document.head.insertAdjacentHTML("beforeend", stile),
      );
      new Function(script)();
    },
    { stile, script },
  );
}

const muro = (page) => page.locator("#dm-muro");
const detti = (page) => page.evaluate(() => window.__DETTI__.slice());

const PAGINE = [
  ["automazioni", "gdahomeApriLeAutomazioni", "gdahomeTornaDalleAutomazioni"],
  ["dispositivi", "gdahomeApriIDispositivi", "gdahomeTornaDaiDispositivi"],
  ["aiutanti", "gdahomeApriGliAiutanti", "gdahomeTornaDagliAiutanti"],
];

async function siVedeLaPagina(page, nome) {
  await expect(muro(page)).toHaveCount(0);
  await expect(page.locator(`#page-${nome}`)).toHaveClass(/active/);
  await expect(page.locator(`#page-${nome}`)).toBeVisible();
  await expect.poll(() => detti(page)).toContain(nome);
}

test.describe("la plancia a muro: le pagine dell'app a schermo pieno", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  for (const [nome, apri, torna] of PAGINE) {
    test(`dal telefono: «${nome}» si vede, e «Plancia» riporta al pannello`, async ({
      page,
    }, testInfo) => {
      await conLApp(page);
      await apriLaCasaAMuro(page, testInfo, { muro: MURO_DI_PROVA });
      await expect(muro(page)).toBeVisible();
      /* Quello che fa `riquadro/sul_telefono.dart` dal menu. */
      await page.evaluate((m) => window[m] && window[m](), apri);
      await siVedeLaPagina(page, nome);
      /* E il tasto «Plancia» del menu. */
      await page.evaluate((m) => window[m] && window[m](), torna);
      await expect(muro(page)).toBeVisible();
      await expect(page.locator(`#page-${nome}.active`)).toHaveCount(0);
    });
  }

  test("dal browser: il messaggio del riquadro", async ({ page }, testInfo) => {
    await conLApp(page);
    await apriLaCasaAMuro(page, testInfo, { muro: MURO_DI_PROVA });
    await expect(muro(page)).toBeVisible();
    await page.evaluate(() => window.postMessage({ gdahome: "apri-le-automazioni" }, "*"));
    await siVedeLaPagina(page, "automazioni");
    await page.evaluate(() => window.postMessage({ gdahome: "torna-dalle-automazioni" }, "*"));
    await expect(muro(page)).toBeVisible();
  });

  test("da dentro la pagina: «← Home» riporta al pannello", async ({ page }, testInfo) => {
    await conLApp(page);
    await apriLaCasaAMuro(page, testInfo, { muro: MURO_DI_PROVA });
    await page.evaluate(() => window.gdahomeApriLeAutomazioni());
    await siVedeLaPagina(page, "automazioni");
    await page.locator("#page-automazioni .back-home-btn").first().click();
    await expect(muro(page)).toBeVisible();
  });

  test("da una pagina all'altra il pannello resta da parte", async ({ page }, testInfo) => {
    await conLApp(page);
    await apriLaCasaAMuro(page, testInfo, { muro: MURO_DI_PROVA });
    await page.evaluate(() => window.gdahomeApriLeAutomazioni());
    await siVedeLaPagina(page, "automazioni");
    await page.evaluate(() => window.gdahomeApriIDispositivi());
    await siVedeLaPagina(page, "dispositivi");
    await page.evaluate(() => window.gdahomeTornaDaiDispositivi());
    await expect(muro(page)).toBeVisible();
  });
  test("col config del muro aperto, la pagina si apre e il pannello non torna sopra", async ({
    page,
  }, testInfo) => {
    await conLApp(page);
    await apriLaCasaAMuro(page, testInfo, { muro: MURO_DI_PROVA });
    await page.evaluate(() => window.gdahomeApriLaConfig());
    await expect(page.locator("#editor-modal")).toBeVisible();
    await page.evaluate(() => window.gdahomeApriLeAutomazioni());
    await siVedeLaPagina(page, "automazioni");
    await expect(page.locator("#editor-modal")).toHaveCount(0);
    /* Il config si chiude da se' e lo si guarda un fotogramma alla volta:
     * passato quel giro, il pannello resta da parte e all'app non si e' detto
     * «home». */
    await page.waitForTimeout(800);
    await expect(muro(page)).toHaveCount(0);
    await expect(page.locator("#page-automazioni")).toHaveClass(/active/);
    expect((await detti(page)).at(-1)).toBe("automazioni");
    await page.evaluate(() => window.gdahomeTornaDalleAutomazioni());
    await expect(muro(page)).toBeVisible();
  });
});
