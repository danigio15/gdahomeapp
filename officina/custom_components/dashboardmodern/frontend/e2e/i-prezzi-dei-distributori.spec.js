/* I prezzi dei distributori vicino a casa, nella pagina Auto (#621).
 *
 * «Vorrei avere una panoramica dei prezzi dei distributori nelle mie zone.»
 *
 * Quello che si guarda nel browser: finche' non lo si accende non c'e'
 * niente e al ponte non si chiede niente; acceso dal Config, la pagina Auto
 * mostra i distributori di ogni zona dal meno caro; cambiare carburante non
 * richiede i prezzi un'altra volta.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [],
    appliances: [],
    loads: [],
    lights: [],
    climate: [],
    ev: [{ id: "ev-uno", name: "Prima", icon: "mdi:car" }],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {},
  },
  visibility: { home: true, ev: true },
};

/* Quello che risponde il ponte: due zone, la seconda con un solo impianto. */
const RISPOSTA = {
  estratto: "2026-12-27",
  scaricatoIl: 0,
  fonte: { nome: "Ministero", licenza: "IODL 2.0" },
  distributori: [
    {
      id: "101",
      nome: "Marca Uno",
      marca: "Marca Uno",
      indirizzo: "Via Della Prova 1",
      comune: "Colle Est",
      provincia: "XX",
      autostrada: false,
      lat: 45.001,
      lon: 9.001,
      km: 0.1,
      punto: 0,
      prezzi: [
        { carburante: "benzina", nome: "Benzina", euro: 1.899, self: false, speciale: false },
        { carburante: "benzina", nome: "Benzina", euro: 1.749, self: true, speciale: false },
        { carburante: "gasolio", nome: "Gasolio", euro: 1.699, self: true, speciale: false },
      ],
    },
    {
      id: "102",
      nome: "Carburanti Due",
      marca: "",
      indirizzo: "Via Nord 4",
      comune: "Colle Est",
      provincia: "XX",
      autostrada: false,
      lat: 45.02,
      lon: 9.0,
      km: 2.2,
      punto: 0,
      prezzi: [
        { carburante: "benzina", nome: "Benzina", euro: 1.689, self: true, speciale: false },
        { carburante: "gasolio", nome: "Gasolio", euro: 1.759, self: false, speciale: false },
      ],
    },
    {
      id: "103",
      nome: "Marca Tre",
      marca: "Marca Tre",
      indirizzo: "Autostrada Km 12",
      comune: "Nord",
      provincia: "XX",
      autostrada: true,
      lat: 45.21,
      lon: 9.31,
      km: 1.4,
      punto: 1,
      prezzi: [
        { carburante: "benzina", nome: "Benzina", euro: 2.099, self: true, speciale: false },
      ],
    },
  ],
};

async function boot(page, testInfo, { tema = "light" } = {}) {
  test.setTimeout(100_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript((risposta) => {
    window.__carburanti = { chieste: [] };
    window.__DASHBOARDMODERN_HOSTED__ = true;
    class PresaFinta extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      onopen = null;
      onmessage = null;
      constructor() {
        super();
        queueMicrotask(() => {
          this.onopen?.({});
          this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) });
        });
      }
      send(raw) {
        const messaggio = JSON.parse(raw);
        if (messaggio.type === "auth") return;
        let result = null;
        if (messaggio.type === "get_states") result = [];
        else if (messaggio.type === "frontend/get_user_data") result = { value: null };
        else if (messaggio.type === "ponte/carburanti/vicino") {
          window.__carburanti.chieste.push({ punti: messaggio.punti, km: messaggio.km });
          result = risposta;
        }
        setTimeout(() => {
          this.onmessage?.({
            data: JSON.stringify({ id: messaggio.id, type: "result", success: true, result }),
          });
        }, 10);
      }
      close() {}
    }
    window.__DASHBOARDMODERN_BRIDGE_WS__ = PresaFinta;
    window.WebSocket = PresaFinta;
  }, RISPOSTA);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await expect(page.locator("#cd-boot-overlay")).toHaveCount(0, { timeout: 30_000 });
  await page.evaluate((tema) => {
    document.documentElement.setAttribute("data-theme", tema);
    _RAW_STATES["zone.home"] = {
      entity_id: "zone.home",
      state: "1",
      attributes: { friendly_name: "Casa", latitude: 45.0, longitude: 9.0 },
    };
    _RAW_STATES["zone.lavoro"] = {
      entity_id: "zone.lavoro",
      state: "0",
      attributes: { friendly_name: "Ufficio", latitude: 45.2, longitude: 9.3 },
    };
  }, tema);
}

const chieste = (page) => page.evaluate(() => window.__carburanti.chieste);

async function apriLAuto(page) {
  await page.locator('.tab[data-tab="ev"]').evaluate((n) => n.click());
  await expect(page.locator("#page-ev")).toHaveClass(/active/);
}

async function apriIlConfigDellAuto(page) {
  await page.evaluate(() => {
    window.apriConfigEntita();
    window.editorSwitch("sez2");
  });
  await expect(page.locator("#dm-distributori-config")).toBeVisible();
}

test.describe("i prezzi dei distributori", () => {
  test("spenti di serie: niente carta, e al ponte non si chiede niente", async ({
    page,
  }, testInfo) => {
    await boot(page, testInfo);
    await apriLAuto(page);
    await expect(page.locator("#dm-distributori")).toHaveCount(0);
    expect(await chieste(page)).toEqual([]);
    /* Il blocco nel Config c'e', con l'interruttore spento e le scelte chiuse. */
    await apriIlConfigDellAuto(page);
    await expect(page.locator("[data-dm-distributori-acceso]")).not.toBeChecked();
    await expect(page.locator("#dm-distributori-config .dm-distributori-scelte")).toBeHidden();
  });

  test("accesi dal Config, la pagina Auto li mostra dal meno caro", async ({ page }, testInfo) => {
    await boot(page, testInfo);
    await apriIlConfigDellAuto(page);
    await page.locator("[data-dm-distributori-acceso]").check();
    const scelte = page.locator("#dm-distributori-config .dm-distributori-scelte");
    await expect(scelte).toBeVisible();
    /* Casa e' gia' scelta; si aggiunge l'ufficio. */
    await expect(page.locator('[data-dm-distributori-zona="zone.home"]')).toBeChecked();
    await page.locator('[data-dm-distributori-zona="zone.lavoro"]').check();
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem("cd_carburanti") || "null")),
    ).toEqual({ acceso: true, carburante: "benzina", km: 5, zone: ["zone.home", "zone.lavoro"] });
    await page.locator("#editor-modal .ed-head-close").last().click();
    await expect(page.locator("#editor-modal")).toHaveCount(0);

    await apriLAuto(page);
    const carta = page.locator("#dm-distributori");
    await expect(carta).toBeVisible();
    const righe = carta.locator(".dm-distributori-riga");
    await expect(righe).toHaveCount(3);
    /* Al ponte: i due posti e il raggio, una volta sola. */
    expect(await chieste(page)).toEqual([
      {
        punti: [
          { lat: 45.0, lon: 9.0 },
          { lat: 45.2, lon: 9.3 },
        ],
        km: 5,
      },
    ]);
    /* Casa: prima la pompa bianca a 1,689, poi la marca a 1,749 (il self). */
    await expect(carta.locator(".dm-distributori-zona-nome")).toHaveText(["Casa", "Ufficio"]);
    await expect(righe.nth(0)).toHaveAttribute("data-primo", "true");
    await expect(righe.nth(0)).toContainText("Carburanti Due");
    await expect(righe.nth(0)).toContainText("1,689");
    await expect(righe.nth(0)).toContainText("Via Nord 4, Colle Est");
    await expect(righe.nth(1)).toContainText("Marca Uno");
    await expect(righe.nth(1)).toContainText("1,749");
    await expect(righe.nth(1)).toContainText("self");
    await expect(righe.nth(2)).toContainText("in autostrada");
    await expect(righe.nth(0)).toHaveAttribute("href", /query=45\.020000,9\.000000$/);
    await expect(carta.locator(".dm-distributori-fonte")).toContainText("27/12");

    /* Il gasolio: stessi prezzi gia' arrivati, un'altra classifica. */
    await carta.locator('[data-dm-distributori-carburante="gasolio"]').click();
    await expect(carta.locator('[data-dm-distributori-carburante="gasolio"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(righe.nth(0)).toContainText("Marca Uno");
    await expect(righe.nth(0)).toContainText("1,699");
    await expect(righe.nth(1)).toContainText("servito");
    /* All'ufficio il gasolio non c'e', e lo si dice. */
    await expect(carta.locator(".dm-distributori-vuoto")).toHaveCount(1);
    expect((await chieste(page)).length).toBe(1);

    /* La carta sta dentro la pagina, senza uscire di lato. */
    const fuori = await carta.evaluate((nodo) => {
      const r = nodo.getBoundingClientRect();
      return r.left < 0 || r.right > document.documentElement.clientWidth + 1;
    });
    expect(fuori).toBe(false);
  });
});
