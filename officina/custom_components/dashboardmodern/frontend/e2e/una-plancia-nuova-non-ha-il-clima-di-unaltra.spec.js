/* Una plancia nuova non ha il clima di un'altra.
 *
 * Dal campo: «con plancia nuova completamente resettata prende ancora dati da
 * altra plancia». Il popup Clima della Home, senza unita' configurate,
 * lasciava le sei stanze scritte a mano nel guscio (Matrimoniale, Cameretta,
 * Cucina…), e la caldaia di casa — `switch.caldaia` in Home Assistant — si
 * seminava da sola, col suo «Caldaia accesa» in Home. Senza clima configurato
 * il popup dice che non c'e' niente, e la caldaia non entra da sola.
 *
 * La casa qui sotto e' finta.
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
    ev: [],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {},
  },
  visibility: { home: true },
};

test("plancia vuota: niente stanze scritte a mano e niente caldaia seminata", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60_000,
  });
  await page.evaluate(() => {
    const stati = eval("_RAW_STATES");
    stati["switch.caldaia"] = {
      entity_id: "switch.caldaia",
      state: "on",
      last_changed: new Date(Date.now() - 3600e3).toISOString(),
      attributes: { friendly_name: "Caldaia" },
    };
    window.applyStates?.();
  });

  const popup = page.locator("#quick-clima-modal");
  for (const modo of ["freddo", "caldo"]) {
    await page.evaluate((m) => {
      window.apriQuickClima();
      window.setQuickClimaMode(m);
    }, modo);
    await expect(popup.locator(".ns-clima-empty")).toBeVisible();
    for (const stanza of ["Matrimoniale", "Cameretta", "Salone", "Studio"])
      await expect(popup).not.toContainText(stanza);
  }
  await expect(popup).not.toContainText("Caldaia");
  await page.evaluate(() => window.forceClose?.("quick-clima-modal"));
  /* La pillola sotto il meteo: quello che si vede, non i testi di riserva. */
  await expect
    .poll(() => page.evaluate(() => /Caldaia accesa/i.test(document.body.innerText)))
    .toBe(false);
  /* Niente e' stato scritto: la caldaia si aggiunge dalla scheda Clima. */
  expect(await page.evaluate(() => localStorage.getItem("cd_termico_caldo"))).toBeNull();
});
