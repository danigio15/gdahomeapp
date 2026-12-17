/* Le Automazioni si tolgono dalla barra dall'elenco delle sezioni.
 *
 * Dal campo: «non è presente lo switch per disattivarlo nella navbar». La
 * voce Automazioni compare nella barra quando la casa ha almeno
 * un'automazione, e il suo interruttore stava solo in cima alla sua scheda:
 * nell'elenco unico delle sezioni, in Impostazioni, dove ci sono tutti gli
 * altri, non c'era. Adesso c'e', e spegnerlo la toglie dalla barra anche dopo
 * un salvataggio.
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

const comeSta = (page) =>
  page.evaluate(() => {
    const leggi = (chiave) => {
      try {
        return JSON.parse(localStorage.getItem(chiave) || "{}");
      } catch (_errore) {
        return {};
      }
    };
    const voce = document.querySelector('.tab[data-tab="automazioni"]');
    return {
      sezioni: leggi("cd_sections").automazioni ?? null,
      voce: !voce ? "assente" : getComputedStyle(voce).display === "none" ? "nascosta" : "in vista",
    };
  });

test("l'interruttore delle Automazioni sta nell'elenco e le toglie dalla barra", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60_000,
  });
  await page.evaluate(() => {
    const stati = eval("_RAW_STATES");
    stati["automation.luci_della_sera"] = {
      entity_id: "automation.luci_della_sera",
      state: "on",
      attributes: { friendly_name: "Luci della sera", id: "1" },
    };
    /* Come fa la plancia vera quando arrivano stati nuovi. */
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  });
  await expect.poll(() => comeSta(page).then((s) => s.voce)).toBe("in vista");

  await page.evaluate(() => window.apriConfigEntita?.());
  await page.evaluate(() => {
    [...document.querySelectorAll("#editor-modal .ed-tab")]
      .find((nodo) => nodo.dataset.tab === "visib")
      ?.click();
  });
  /* Nel Config nuovo l'elenco sta nella parte «Sezioni» delle Impostazioni. */
  await page.locator('[data-dm-cn-parte-di="sezioni"]').click();
  const interruttore = page.locator('#dm-elenco-sezioni [data-dm-sezione-int="automazioni"]');
  await expect(interruttore, "l'elenco delle sezioni non offre le Automazioni").toBeVisible();
  if (process.env.DM_FOTO) {
    const riga = page.locator('#dm-elenco-sezioni [data-dm-sezione="automazioni"]');
    await riga.evaluate((nodo) => nodo.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(400);
    await page.screenshot({
      path: `${process.env.DM_FOTO}/automazioni-elenco-${testInfo.project.name}.png`,
      animations: "disabled",
    });
  }

  await interruttore.click();
  await expect.poll(() => comeSta(page)).toEqual({ sezioni: false, voce: "nascosta" });

  /* Un salvataggio qualunque non la rimette su. */
  await page.evaluate(() => {
    document.dispatchEvent(new Event("submit", { bubbles: true }));
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
  });
  await page.waitForTimeout(1200);
  await expect.poll(() => comeSta(page)).toEqual({ sezioni: false, voce: "nascosta" });

  /* E si riaccende dalla stessa porta. */
  await interruttore.click();
  await expect.poll(() => comeSta(page).then((s) => s.voce)).toBe("in vista");
});
