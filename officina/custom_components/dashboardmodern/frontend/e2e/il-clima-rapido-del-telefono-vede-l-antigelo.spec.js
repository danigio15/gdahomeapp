/* Il popup «Clima rapido» vede l'antigelo come spento.
 *
 * «Verifica anche la funzione come popup con i comandi rapidi.» Un
 * termostato senza lo spento (un Netatmo, certe valvole) la plancia lo spegne
 * in antigelo, e la sua modalita' resta «heat». Il tasto del popup lo diceva
 * acceso, e toccandolo lo rimetteva in antigelo invece di accenderlo.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [{ id: "camera", name: "Camera", icon: "mdi:bed" }],
    cameras: [],
    appliances: [],
    loads: [],
    lights: [],
    climate: [
      { name: "Termosifone camera", entity: "climate.termo_camera", type: "termo", room: "camera" },
    ],
    ev: [],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {},
  },
  visibility: { home: true, clima: true },
};

test("in antigelo il tasto e' spento, e il tocco lo accende", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(() => {
    window.__DM_CHIAMATE__ = [];
    class MockBridgeSocket {
      static CONNECTING = 0;
      static OPEN = 1;
      static CLOSING = 2;
      static CLOSED = 3;
      readyState = 1;
      onopen = null;
      onmessage = null;
      onclose = null;
      onerror = null;

      constructor() {
        queueMicrotask(() => {
          this.onopen?.({});
          this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) });
        });
      }

      send(raw) {
        const message = JSON.parse(raw);
        if (message.type === "auth") return;
        if (message.type === "call_service") window.__DM_CHIAMATE__.push(message);
        let result = null;
        if (message.type === "get_states") result = [];
        if (message.type === "frontend/get_user_data") result = { value: null };
        queueMicrotask(() =>
          this.onmessage?.({
            data: JSON.stringify({ id: message.id, type: "result", success: true, result }),
          }),
        );
      }

      close() {
        this.readyState = 3;
        this.onclose?.({});
      }
    }
    window.__DASHBOARDMODERN_HOSTED__ = true;
    window.__DASHBOARDMODERN_BRIDGE_WS__ = MockBridgeSocket;
    window.WebSocket = MockBridgeSocket;
  });
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.evaluate(() => {
    const stati = eval("_RAW_STATES");
    stati["climate.termo_camera"] = {
      entity_id: "climate.termo_camera",
      state: "heat",
      attributes: {
        friendly_name: "Termosifone camera",
        current_temperature: 19.5,
        temperature: 7,
        hvac_modes: ["auto", "heat"],
        preset_modes: ["away", "frost_guard", "schedule"],
        preset_mode: "frost_guard",
        hvac_action: "idle",
      },
    };
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    if (typeof window.apriQuickClimaCaldo === "function") window.apriQuickClimaCaldo();
    else {
      window.apriQuickClima?.();
      window.setClimaMode?.("caldo");
    }
  });
  const tasto = page.locator('#quick-clima-grid .ns-clima-btn[data-entity="climate.termo_camera"]');
  await expect(tasto).toBeVisible({ timeout: 15000 });
  if (process.env.DM_FOTO) await page.waitForTimeout(900);
  if (process.env.DM_FOTO)
    await page.screenshot({ path: `${process.env.DM_FOTO}/popup-${testInfo.project.name}.png` });
  await expect(tasto).toHaveAttribute("aria-pressed", "false");
  await tasto.click();
  /* Si accende col riscaldamento, non si rimanda l'antigelo. */
  await expect
    .poll(() =>
      page.evaluate(() => (window.__DM_CHIAMATE__ || []).map((m) => `${m.domain}.${m.service}`)),
    )
    .toContain("climate.set_hvac_mode");
  const chiamate = await page.evaluate(() =>
    (window.__DM_CHIAMATE__ || []).map((m) => JSON.stringify(m.service_data)),
  );
  expect(chiamate.join(" ")).not.toContain("frost_guard");
});
