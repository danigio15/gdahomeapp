/* «Aggiungere anche a questa sezione la voce "solo quando succede qualcosa"
 * così da comparire solo quando viene pubblicato un avviso» (#619).
 *
 * Si accende l'opzione dal Config, sulla riga delle Allerte. Con tutto
 * tranquillo la tessera non c'è; appena esce un avviso compare; e spegnendo
 * l'opzione resta sempre, come prima. */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [],
    appliances: [],
    loads: [],
    lights: [{ entity: "light.salotto", name: "Salotto" }],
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

const ENTITA = "sensor.protezione_civile_allerta";

const metti = (page, avviso) =>
  page.evaluate(
    ({ entita, avviso }) => {
      const stati = eval("_RAW_STATES");
      stati[entita] = {
        entity_id: entita,
        state: avviso ? "Allerta gialla" : "Nessuna allerta",
        attributes: avviso
          ? {
              friendly_name: "Allerta Protezione Civile",
              severity: "Moderate",
              event_description: "Temporali forti dal pomeriggio, con raffiche di vento.",
            }
          : { friendly_name: "Allerta Protezione Civile", severity: "None" },
      };
      stati["light.salotto"] = {
        entity_id: "light.salotto",
        state: "on",
        attributes: { friendly_name: "Salotto" },
      };
      window.applyStates?.();
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
    },
    { entita: ENTITA, avviso },
  );

async function apriLeTessere(page) {
  await page.locator(".ha-menu-btn").click();
  await page.locator("#cd-app-menu button", { hasText: /Configurazione|Configuration/ }).click();
  await page.locator('.ed-tab[data-tab="todo"]').dispatchEvent("click");
}

const foto = async (page, testInfo, nome) => {
  await testInfo.attach(`${nome}.png`, {
    body: await page.screenshot({ fullPage: false }),
    contentType: "image/png",
  });
  if (process.env.DM_FOTO)
    await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` });
};

test("la tessera delle Allerte si vede solo quando c'è un avviso", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript((entita) => {
    const originale = Storage.prototype.getItem;
    Storage.prototype.getItem = function (chiave) {
      if (String(chiave).endsWith("cd_allerte") && originale.call(this, chiave) === null)
        return JSON.stringify({ meteo: { entity: entita, nome: "Protezione civile" } });
      return originale.call(this, chiave);
    };
  }, ENTITA);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60_000,
  });
  await metti(page, false);
  const tessera = page.locator('#dm-widgets .dm-tile[data-dm-widget="allerte"]');
  /* Di serie si vede anche con tutto tranquillo. */
  await expect(tessera).toBeVisible({ timeout: 20_000 });

  await apriLeTessere(page);
  const casella = page.locator('#ed-body [data-widget-solo-acceso="allerte"]');
  await expect(casella).toBeVisible({ timeout: 20_000 });
  await expect(casella).not.toBeChecked();
  await expect(casella.locator("xpath=..")).toContainText("Solo quando c'è un'allerta");
  await casella.check();
  await casella.scrollIntoViewIfNeeded();
  await foto(page, testInfo, "allerte-config");
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("cd_widgets")).soloAccese),
  ).toEqual(["allerte"]);
  await page.locator("#editor-modal .ed-head-close").click();

  await expect(tessera).toHaveCount(0, { timeout: 10_000 });
  await foto(page, testInfo, "allerte-tranquillo");
  await metti(page, true);
  await expect(tessera).toBeVisible({ timeout: 10_000 });
  await foto(page, testInfo, "allerte-avviso");
  await metti(page, false);
  await expect(tessera).toHaveCount(0, { timeout: 10_000 });

  /* Spenta l'opzione, la tessera resta anche con tutto tranquillo. */
  await apriLeTessere(page);
  await page.locator('#ed-body [data-widget-solo-acceso="allerte"]').uncheck();
  await page.locator("#editor-modal .ed-head-close").click();
  await expect(tessera).toBeVisible({ timeout: 10_000 });
});
