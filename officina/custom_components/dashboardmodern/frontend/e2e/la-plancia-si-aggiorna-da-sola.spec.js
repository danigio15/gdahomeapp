/* «Prepara la ricarica automatica del pannello.»
 *
 * La plancia gira sotto `/dashboardmodern_static/<impronta>/`, come la servono
 * il ponte e l'app. Il ponte, quando il filo torna, dice un'impronta nuova:
 * la plancia passa allo stesso indirizzo con l'impronta nuova — ma solo a
 * schermo libero. Qui la si fa girare davvero sotto un indirizzo con
 * l'impronta, e il ponte e' finto: risponde solo alla domanda della plancia.
 */
import { expect, test } from "@playwright/test";

import { SEME_A_MURO } from "./helpers/casa-a-muro.js";

const VECCHIA = "0123456789abcdef";
const NUOVA = "fedcba9876543210";
const STATO = "__DASHBOARDMODERN_LA_PLANCIA_SI_AGGIORNA__";

/* Gli indirizzi con l'impronta li serve lo stesso server delle prove, senza. */
async function serviConLImpronta(page) {
  await page.route(/\/dashboardmodern_static\/[0-9a-f]{16}\//, (route) => {
    const qui = new URL(route.request().url());
    qui.pathname = qui.pathname.replace(/^\/dashboardmodern_static\/[0-9a-f]{16}\//, "/");
    return route.continue({ url: qui.href });
  });
}

async function apriConLImpronta(page, testInfo) {
  const istanza = `e2e-${testInfo.project.name}-aggiorna-${Math.random().toString(36).slice(2)}`;
  await serviConLImpronta(page);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(
    ({ seme, istanza }) => {
      const prefisso = `cd_${istanza}_`;
      const metti = (chiave, valore) => {
        if (localStorage.getItem(`${prefisso}${chiave}`) === null)
          localStorage.setItem(`${prefisso}${chiave}`, valore);
      };
      metti("dm_dashboard_state", JSON.stringify(seme));
      metti(
        "cd_connection",
        JSON.stringify({ token: "e2e-token", ws_url: "ws://home-assistant.test/api/websocket" }),
      );
    },
    { seme: SEME_A_MURO, istanza },
  );
  await page.goto(
    `/dashboardmodern_static/${VECCHIA}/legacy/dashboard.html?dmi=${encodeURIComponent(istanza)}`,
  );
  await page.waitForFunction(
    () => window.__DASHBOARDMODERN_LEGACY_READY__ && window.DashboardModernModules,
  );
  await page.waitForFunction((chiave) => window[chiave]?.installed === true, STATO);
}

/* Il ponte finto: una presa che dice `auth_ok` e risponde alla sola domanda
 * `ponte/plancia` con l'impronta scelta. Poi il filo «torna». */
async function ilPonteDice(page, impronta) {
  await page.evaluate((impronta) => {
    class PresaFinta {
      constructor() {
        this.readyState = 1;
        setTimeout(() => this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) }), 0);
      }
      send(testo) {
        const chiesto = JSON.parse(testo);
        if (chiesto.type !== "ponte/plancia") return;
        setTimeout(
          () =>
            this.onmessage?.({
              data: JSON.stringify({
                id: chiesto.id,
                type: "result",
                success: true,
                result: { impronta, base: `/dashboardmodern_static/${impronta}` },
              }),
            }),
          0,
        );
      }
      close() {
        this.readyState = 3;
      }
    }
    window.__DASHBOARDMODERN_HOSTED__ = true;
    window.__DASHBOARDMODERN_BRIDGE_WS__ = PresaFinta;
    window.dispatchEvent(new CustomEvent("gdahome:filo"));
  }, impronta);
}

const conosceLaNuova = (page) =>
  expect.poll(() => page.evaluate((chiave) => window[chiave].nuova, STATO)).toBe(NUOVA);

/* Lo schermo non lo tocca nessuno da tre minuti. */
const nessunoTocca = (page) =>
  page.evaluate((chiave) => {
    window[chiave].ultimoTocco = Date.now() - 3 * 60_000;
  }, STATO);

const riprova = (page) =>
  page.evaluate(async (chiave) => {
    const sezione = await import("../src/sections/la-plancia-si-aggiorna-section.js");
    sezione.prova();
    return window[chiave].nuova;
  }, STATO);

test.describe("la plancia si aggiorna da sola", () => {
  test("appena toccata aspetta; a schermo libero va alla plancia nuova, con gli stessi parametri", async ({
    page,
  }, testInfo) => {
    await apriConLImpronta(page, testInfo);
    const prima = new URL(page.url());
    await ilPonteDice(page, NUOVA);
    await conosceLaNuova(page);
    /* Appena aperta e' come appena toccata: resta. */
    await page.waitForTimeout(600);
    expect(page.url()).toContain(`/dashboardmodern_static/${VECCHIA}/`);

    await nessunoTocca(page);
    await riprova(page);
    await page.waitForURL(new RegExp(`/dashboardmodern_static/${NUOVA}/legacy/dashboard\\.html`));
    expect(new URL(page.url()).search).toBe(prima.search);
    /* E la plancia nuova si apre davvero. */
    await page.waitForFunction(
      () => window.__DASHBOARDMODERN_LEGACY_READY__ && window.DashboardModernModules,
    );
  });

  test("con una finestra aperta non ricarica; chiusa, si", async ({ page }, testInfo) => {
    await apriConLImpronta(page, testInfo);
    await ilPonteDice(page, NUOVA);
    await conosceLaNuova(page);
    await nessunoTocca(page);
    await page.evaluate(() => {
      const finestra = document.createElement("div");
      finestra.id = "e2e-finestra";
      finestra.setAttribute("role", "dialog");
      finestra.textContent = "Cancello";
      finestra.style.cssText = "position:fixed;inset:20%;background:#fff;z-index:99999";
      document.body.append(finestra);
    });
    await riprova(page);
    await page.waitForTimeout(600);
    expect(page.url()).toContain(`/dashboardmodern_static/${VECCHIA}/`);

    await page.evaluate(() => document.getElementById("e2e-finestra")?.remove());
    await riprova(page);
    await page.waitForURL(new RegExp(`/dashboardmodern_static/${NUOVA}/`));
  });

  test("il pannello a riposo ricarica anche se lo si e' appena lasciato", async ({
    page,
  }, testInfo) => {
    await apriConLImpronta(page, testInfo);
    await page.evaluate(() => document.documentElement.classList.add("dm-muro-riposo"));
    await ilPonteDice(page, NUOVA);
    await page.waitForURL(new RegExp(`/dashboardmodern_static/${NUOVA}/`));
  });

  test("se il ponte dice la stessa impronta, non succede niente", async ({ page }, testInfo) => {
    await apriConLImpronta(page, testInfo);
    await nessunoTocca(page);
    await ilPonteDice(page, VECCHIA);
    await page.waitForTimeout(800);
    expect(page.url()).toContain(`/dashboardmodern_static/${VECCHIA}/`);
    expect(await page.evaluate((chiave) => window[chiave].nuova, STATO)).toBe("");
  });
});
