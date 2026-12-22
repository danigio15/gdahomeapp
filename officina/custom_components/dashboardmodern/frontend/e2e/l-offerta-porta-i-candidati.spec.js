/* L'offerta WebRTC porta con sé i candidati di chi guarda.
 *
 * «Non mi funziona più il WebRTC»: da fuori casa, tutte le telecamere in MJPEG.
 * La plancia i candidati li mandava dopo l'offerta, e l'integrazione di
 * Frigate quelli li butta: go2rtc non sapeva dove fosse chi guarda. Qui un
 * browser vero fa la sua offerta e si guarda che dentro ci siano, e che non si
 * resti ad aspettare una raccolta che non finisce.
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

test("l'offerta parte coi candidati dentro, entro il tetto", async ({ page }, testInfo) => {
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
        if (messaggio.type === "camera/webrtc/offer")
          window.__OFFERTA__ = { sdp: messaggio.offer, quando: Date.now() };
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
  const inizio = await page.evaluate(() => {
    const video = document.createElement("video");
    document.body.append(video);
    window.dmStartWebRTCNative("camera.cam_seminterrato_live_view", video).catch(() => {});
    return Date.now();
  });
  await expect.poll(() => page.evaluate(() => Boolean(window.__OFFERTA__))).toBe(true);
  const offerta = await page.evaluate(() => window.__OFFERTA__);
  /* I candidati di questo browser sono dentro l'offerta… */
  expect(offerta.sdp).toMatch(/^a=candidate:/m);
  /* …e non si è rimasti ad aspettare lo STUN, che qui non risponde. */
  expect(offerta.quando - inizio).toBeLessThan(3_000);
  await page.evaluate(() => window.dmCamCleanup?.());
});
