/* L'avviso dello storico si scrive solo dove i numeri mancano.
 *
 * «Un'altra volta sto messaggio»: l'avviso giallo del Recorder sopra la
 * Mensile, coi suoi kWh tutti al loro posto. Bastava che cadesse UNA delle
 * domande dell'Energia — l'anno, che e' la piu' pesante — perche' l'avviso
 * comparisse su tutte e tre le pagine, anche su quelle i cui numeri erano
 * appena arrivati.
 *
 * Qui Home Assistant risponde al giorno e al mese e lascia cadere i mesi
 * chiusi dell'anno: la Giornaliera e la Mensile hanno i loro numeri e niente
 * sopra, e lo si dice soltanto nella Panoramica, che l'anno lo mostra.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const stato = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes });
const KWH = { unit_of_measurement: "kWh", device_class: "energy", state_class: "total_increasing" };
const STATI = [
  stato("sensor.casa_w", "2060", { unit_of_measurement: "W", device_class: "power" }),
  stato("sensor.fv_w", "2880", { unit_of_measurement: "W", device_class: "power" }),
  stato("sensor.rete_w", "0", { unit_of_measurement: "W", device_class: "power" }),
  stato("sensor.casa_tot", "1234.5", KWH),
  stato("sensor.fv_tot", "5678.9", KWH),
  stato("sensor.rete_imp_tot", "300.1", KWH),
  stato("sensor.rete_exp_tot", "200.2", KWH),
];
const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [],
    appliances: [],
    loads: [],
    lights: [],
    climate: [],
    ev: [],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {
      house: { power: "sensor.casa_w", total_energy: "sensor.casa_tot" },
      solar: { power: "sensor.fv_w", total_energy: "sensor.fv_tot" },
      grid: {
        power: "sensor.rete_w",
        total_import_energy: "sensor.rete_imp_tot",
        total_export_energy: "sensor.rete_exp_tot",
      },
    },
    entityOverrides: {},
  },
  visibility: { home: true, energy: true },
};

test("l'anno che non arriva non scrive l'avviso sopra la Giornaliera e la Mensile", async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript((haStates) => {
    window.__cadute = 0;
    class PonteFinto extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      onopen = null;
      onmessage = null;
      onclose = null;
      constructor() {
        super();
        queueMicrotask(() => {
          this.onopen?.({});
          this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) });
        });
      }
      send(grezzo) {
        const m = JSON.parse(grezzo);
        if (m.type === "auth") return;
        let risposta = { id: m.id, type: "result", success: true, result: {} };
        if (m.type === "get_states") risposta.result = haStates;
        else if (m.type === "frontend/get_user_data") risposta.result = { value: null };
        else if (m.type === "recorder/statistics_during_period") {
          /* I mesi chiusi dell'anno — l'arco intero e i suoi spicchi —
           * finiscono tutti entro l'inizio del mese in corso: cadono. Il
           * giorno e il mese finiscono adesso, e rispondono. */
          const adesso = new Date();
          const inizioDelMese = new Date(adesso.getFullYear(), adesso.getMonth(), 1).getTime();
          if (Date.parse(m.end_time) <= inizioDelMese) {
            window.__cadute += 1;
            risposta = {
              id: m.id,
              type: "result",
              success: false,
              error: { code: "timeout", message: "Home Assistant response timeout" },
            };
          } else {
            const passo = m.period === "5minute" ? 300e3 : m.period === "hour" ? 3600e3 : 86400e3;
            const inizio = Date.parse(m.start_time);
            const fine = Math.max(Math.min(Date.parse(m.end_time), Date.now()), inizio + 2 * passo);
            for (const id of m.statistic_ids) {
              const righe = [];
              let somma = 1000;
              for (let t = inizio; t < fine; t += passo) {
                somma += 0.5;
                righe.push({ start: t, end: t + passo, sum: somma });
              }
              risposta.result[id] = righe;
            }
          }
        }
        setTimeout(() => this.onmessage?.({ data: JSON.stringify(risposta) }), 20);
      }
      close() {
        this.readyState = 3;
        this.onclose?.({});
      }
    }
    window.__DASHBOARDMODERN_BRIDGE_WS__ = PonteFinto;
    window.WebSocket = PonteFinto;
  }, STATI);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForTimeout(3000);
  await page.evaluate((haStates) => {
    for (const voce of haStates) {
      _RAW_STATES[voce.entity_id] = structuredClone(voce);
      STATES[voce.entity_id] = structuredClone(voce);
    }
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
    document.querySelector('[data-tab="energy"]')?.click();
  }, STATI);

  const giorno = page.locator("#view-day");
  const mese = page.locator("#view-month");
  const panoramica = page.locator("#view-panoramica");
  await expect(giorno).toHaveAttribute("data-dm-energy-bundle", /\d/, { timeout: 40_000 });
  /* L'anno e' caduto davvero, e il pacchetto lo sa. */
  expect(await page.evaluate(() => window.__cadute)).toBeGreaterThan(0);
  const pacchetto = await page.evaluate(() => {
    const { caduta, senzaNumeri, letti } = window.__DASHBOARDMODERN_RUNTIME_0150__.bundle;
    return { caduta, senzaNumeri: { ...senzaNumeri }, letti: { ...letti } };
  });
  expect(pacchetto.caduta).toMatch(/timeout/);
  expect(pacchetto.senzaNumeri).toEqual({ day: false, month: false, year: true });

  /* I numeri del giorno e del mese ci sono, e sopra non c'e' scritto niente. */
  await expect(page.locator("#v-home-day")).toHaveText(/\d+,\d kWh/);
  await expect(giorno).not.toHaveAttribute("data-dm-energy-ragione", /.+/);
  await expect(mese).not.toHaveAttribute("data-dm-energy-ragione", /.+/);
  /* Lo si dice dove l'anno si mostra, con parole corte. */
  await expect(panoramica).toHaveAttribute(
    "data-dm-energy-ragione",
    /non ha ancora dato lo storico di questo periodo/,
  );
});
