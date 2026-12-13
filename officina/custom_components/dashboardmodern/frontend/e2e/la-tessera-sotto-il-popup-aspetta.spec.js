/* Sotto il popup aperto la tessera della stessa telecamera non apre un
 * secondo video.
 *
 * Il muro ripassa le tessere ogni quattro secondi. Quella sotto il popup
 * risultava senza video — l'aveva dato al popup, o le era stato spento perché
 * nessuno la guarda — e ne negoziava uno nuovo: due collegamenti e due
 * decodifiche per la stessa telecamera, uno dei quali sotto un velo. Su un
 * pannello a muro è lavoro buttato; per una telecamera che regge un flusso
 * solo, quello della tessera lo toglieva al popup.
 *
 * Adesso finché il popup la mostra la tessera aspetta, e chiuso il popup
 * riparte da sola.
 *
 * Il ponte qui sotto è finto e la telecamera pure.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [{ id: "c1", name: "Seminterrato", entity: "camera.cam_seminterrato_live_view" }],
    appliances: [],
    loads: [],
    climate: [],
    ev: [],
    covers: [],
    lights: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
  },
  visibility: { security: true },
};

test("col popup aperto la tessera non negozia un secondo video, e chiuso riparte", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(() => {
    window.__DOMANDE__ = [];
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
        const messaggio = JSON.parse(grezzo);
        if (messaggio.type === "auth") return;
        window.__DOMANDE__.push(messaggio.type);
        let risultato = null;
        if (messaggio.type === "get_states") risultato = [];
        else if (messaggio.type === "frontend/get_user_data") risultato = { value: null };
        else if (messaggio.type === "camera/capabilities")
          risultato = { frontend_stream_types: ["web_rtc"] };
        else if (messaggio.type === "camera/webrtc/get_client_config")
          risultato = { configuration: { iceServers: [] } };
        else if (messaggio.type === "call_service") risultato = {};
        queueMicrotask(() =>
          this.onmessage?.({
            data: JSON.stringify({
              id: messaggio.id,
              type: "result",
              success: true,
              result: risultato,
            }),
          }),
        );
      }
      close() {
        this.readyState = 3;
        this.onclose?.({});
      }
    }
    window.__DASHBOARDMODERN_BRIDGE_WS__ = PonteFinto;
    window.WebSocket = PonteFinto;
  });

  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60_000,
  });
  const offerte = () =>
    page.evaluate(
      () =>
        window.__DOMANDE__.filter((tipo) => /^camera\/(webrtc\/offer|web_rtc_offer)$/.test(tipo))
          .length,
    );
  await page.evaluate(() => {
    const stati = eval("_RAW_STATES");
    stati["camera.cam_seminterrato_live_view"] = {
      entity_id: "camera.cam_seminterrato_live_view",
      state: "idle",
      attributes: { friendly_name: "Seminterrato", supported_features: 2 },
    };
    window.applyStates?.();
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  });
  /* La tessera comincia la sua trattativa, come sempre. */
  await expect
    .poll(
      async () => {
        await page.evaluate(() => document.querySelector('.tab[data-tab="security"]')?.click());
        return offerte();
      },
      { timeout: 30_000, intervals: [500, 1_000] },
    )
    .toBeGreaterThan(0);
  /* La pagina appena aperta si ridisegna ancora, e una tessera ridisegnata
   * ricomincia: si aspetta che abbia finito, per contare da fermi. */
  await page.waitForTimeout(2_000);
  const dellaTessera = await offerte();
  /* Si apre il popup della stessa telecamera: la tessera si spegne e parte la
   * trattativa del popup, una. */
  await page.evaluate(() => {
    const video = document.createElement("video");
    video.id = "video-del-popup";
    document.body.append(video);
    window.dmStartWebRTCNative("camera.cam_seminterrato_live_view", video).catch(() => {});
  });
  await expect.poll(offerte, { timeout: 30_000 }).toBe(dellaTessera + 1);
  /* Il muro ripassa le tessere ogni quattro secondi: ne passano due giri, e
   * sotto il popup non parte nessuna trattativa nuova. */
  await page.waitForTimeout(9_000);
  expect(await offerte()).toBe(dellaTessera + 1);
  /* Chiuso il popup, la tessera riparte da sola. */
  await page.evaluate(() => {
    window.dmCamCleanup?.();
    document.getElementById("video-del-popup")?.remove();
  });
  await expect.poll(offerte, { timeout: 15_000 }).toBe(dellaTessera + 2);
});
