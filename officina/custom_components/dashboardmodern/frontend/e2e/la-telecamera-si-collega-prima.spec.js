/* I server ICE di una telecamera si chiedono una volta, e prima del tocco.
 *
 * «Cerca di velocizzare il collegamento alle telecamere.» Ogni apertura del
 * popup cominciava chiedendo a Home Assistant i server ICE, e solo dopo
 * partiva l'offerta. Adesso la risposta si chiede quando si apre la pagina
 * con le telecamere, e l'apertura la trova già: parte subito l'offerta.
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

test("i server ICE arrivano prima del tocco e non si richiedono", async ({ page }, testInfo) => {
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
  const configurazioni = () =>
    page.evaluate(
      () => window.__DOMANDE__.filter((tipo) => tipo === "camera/webrtc/get_client_config").length,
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
  /* Le capacità arrivano e si va sulla pagina: i server ICE si chiedono adesso. */
  await expect
    .poll(
      async () => {
        await page.evaluate(() => document.querySelector('.tab[data-tab="security"]')?.click());
        return configurazioni();
      },
      { timeout: 30_000, intervals: [1_000, 2_000] },
    )
    .toBeGreaterThan(0);
  const prima = await configurazioni();

  /* Il popup apre: l'offerta parte senza una domanda nuova sui server ICE. */
  await page.evaluate(() => {
    const video = document.createElement("video");
    document.body.append(video);
    window.dmStartWebRTCNative("camera.cam_seminterrato_live_view", video).catch(() => {});
  });
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.__DOMANDE__.some((tipo) => /^camera\/(webrtc\/offer|web_rtc_offer)$/.test(tipo)),
      ),
    )
    .toBe(true);
  expect(await configurazioni()).toBe(prima);
  await page.evaluate(() => window.dmCamCleanup?.());
});
