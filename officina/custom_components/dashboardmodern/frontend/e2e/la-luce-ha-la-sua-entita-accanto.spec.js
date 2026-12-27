/* Accanto a una luce si mette l'automazione che la comanda (#664).
 *
 * «Utilizzo nella sezione luci delle entita' per abilitare o meno le
 * automazioni che mi accendono e spengono le luci in automatico (a volte
 * succede che devono stare spente). Sarebbe possibile aggiungere in ogni luce
 * la possibilita' di mappare un'entita'?»
 *
 * La prova fa il giro intero: la sceglie nella scheda della luce, la trova
 * sulla tessera, la tocca e pretende che parta il servizio giusto — e che la
 * luce, intanto, non si muova.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [{ id: "room-sala", name: "Sala", icon: "mdi:sofa", order: 0 }],
    cameras: [],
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
  visibility: { lights: true },
};

const accanto = () => JSON.parse(localStorage.getItem("cd_luci_accanto") || "{}");

test("l'automazione si sceglie nella scheda della luce e si ferma dalla tessera", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60000,
  });

  await page.evaluate(() => {
    const stati = eval("_RAW_STATES");
    const metti = (id, state, nome) =>
      (stati[id] = { entity_id: id, state, attributes: { friendly_name: nome } });
    metti("light.sala", "on", "Lampadario");
    metti("light.lettura", "off", "Lampada da lettura");
    metti("automation.luce_di_prova", "on", "Sala al tramonto");
    metti("script.buonanotte", "off", "Buonanotte");
    metti("sensor.misura_di_prova_1", "21", "Misura");
    window.applyStates?.();
    localStorage.setItem(
      "cd_luci",
      JSON.stringify({ "light.sala": "Lampadario", "light.lettura": "Lampada da lettura" }),
    );
    localStorage.setItem(
      "cd_luci_rooms",
      JSON.stringify({ "light.sala": "room-sala", "light.lettura": "room-sala" }),
    );
    /* I comandi non escono di casa: si contano. */
    window.__comandi = [];
    window.cdCallServiceJson = (dominio, servizio, dati) =>
      window.__comandi.push(`${dominio}.${servizio} ${dati?.entity_id || ""}`);
    document.querySelector('.tab[data-tab="luci"]')?.click();
    window.render?.();
  });
  await page.waitForTimeout(700);

  const sala = page.locator('#page-luci [data-dm-lucip="light.sala"]');
  const lettura = page.locator('#page-luci [data-dm-lucip="light.lettura"]');
  await expect(sala).toBeVisible();
  /* Finche' nessuno sceglie niente, la tessera e' quella di sempre. */
  await expect(page.locator("#page-luci [data-dm-lucip-accanto]")).toHaveCount(0);

  /* ── la scheda della luce ── */
  await page.evaluate(() => window.dmOpenLightEditor("light.sala"));
  const scheda = page.locator("#dm-light-editor-modal");
  await expect(scheda).toBeVisible();
  const campo = scheda.locator('input[name="accanto"]');
  await expect(campo).toHaveValue("");
  /* Il campo e' una riga come tutte le altre del Config: dice il nome di cio'
   * che e' scelto, e l'identificativo sta dietro la matita. Chi lo scrive a
   * mano passa di li'. */
  const riga = scheda.locator('label:has(input[name="accanto"])');
  /* La riga si veste un attimo dopo che la scheda e' comparsa: fra il guardare
   * se la casella si vede e lo scriverci puo' passare proprio quell'attimo. Si
   * riprova finche' il valore non e' quello. */
  const scrivi = (valore) =>
    expect(async () => {
      if (!(await campo.isVisible()))
        await riga.locator(".dm-chip-manual").click({ timeout: 1500 });
      await campo.fill(valore, { timeout: 1500 });
      await expect(campo).toHaveValue(valore, { timeout: 500 });
    }).toPass({ timeout: 20000 });

  /* Un sensore non si comanda: la scheda lo dice e non salva. */
  await scrivi("sensor.misura_di_prova_1");
  await scheda.locator('button[type="submit"]').click();
  await expect(scheda).toBeVisible();
  await expect(scheda.locator("[data-error]")).not.toBeEmpty();
  expect(await page.evaluate(accanto)).toEqual({});

  await scrivi("automation.luce_di_prova");
  await scheda.locator('button[type="submit"]').click();
  await expect(scheda).toHaveCount(0);
  expect(await page.evaluate(accanto)).toEqual({ "light.sala": "automation.luce_di_prova" });

  /* Il salvataggio apre il Config sulle luci: si torna alla pagina. */
  await page.evaluate(() => {
    window.closeEditor?.();
    document.querySelector(".ed-overlay, #ed-overlay")?.classList.remove("open");
    document.querySelector('.tab[data-tab="luci"]')?.click();
    window.render?.();
  });

  /* ── la tessera ── */
  const tasto = sala.locator("[data-dm-lucip-accanto]");
  await expect(tasto).toBeVisible({ timeout: 10000 });
  await expect(tasto).toHaveAttribute("data-dm-lucip-accanto", "automation.luce_di_prova");
  await expect(tasto).toHaveAttribute("aria-pressed", "true");
  await expect(tasto.locator(".dm-lucip-accanto-nome")).toHaveText("Sala al tramonto");
  await expect(tasto.locator("[data-dm-lucip-accanto-stato]")).not.toBeEmpty();
  /* Solo la luce che ce l'ha: l'altra resta com'era. */
  await expect(lettura.locator("[data-dm-lucip-accanto]")).toHaveCount(0);

  /* Il tocco ferma l'automazione, e la luce non si muove. */
  await tasto.click();
  await expect
    .poll(() => page.evaluate(() => window.__comandi))
    .toEqual(["automation.toggle automation.luce_di_prova"]);

  /* Home Assistant conferma: la tessera lo dice senza ridisegnarsi. */
  const primaDelCambio = await tasto.locator("[data-dm-lucip-accanto-stato]").textContent();
  await sala.evaluate((nodo) => (nodo.__laStessa = true));
  await page.evaluate(() => {
    eval("_RAW_STATES")["automation.luce_di_prova"].state = "off";
    window.applyStates?.();
    window.render?.();
  });
  await expect(tasto).toHaveAttribute("aria-pressed", "false", { timeout: 10000 });
  await expect(tasto.locator("[data-dm-lucip-accanto-stato]")).not.toHaveText(primaDelCambio);
  expect(await sala.evaluate((nodo) => nodo.__laStessa === true)).toBe(true);

  /* Un'automazione che non risponde non si tocca. */
  await page.evaluate(() => {
    eval("_RAW_STATES")["automation.luce_di_prova"].state = "unavailable";
    window.applyStates?.();
    window.render?.();
  });
  await expect(tasto).toBeDisabled({ timeout: 10000 });

  /* ── la scheda ricorda la scelta, e la toglie ── */
  await page.evaluate(() => window.dmOpenLightEditor("light.sala"));
  await expect(scheda).toBeVisible();
  await expect(campo).toHaveValue("automation.luce_di_prova");
  /* Uno script e' un tasto: niente acceso e spento. */
  await scrivi("script.buonanotte");
  await scheda.locator('button[type="submit"]').click();
  await expect(scheda).toHaveCount(0);
  await page.evaluate(() => {
    window.closeEditor?.();
    document.querySelector('.tab[data-tab="luci"]')?.click();
    window.render?.();
  });
  await expect(tasto).toHaveAttribute("data-dm-lucip-accanto", "script.buonanotte", {
    timeout: 10000,
  });
  await expect(tasto).toHaveAttribute("data-genere", "tasto");
  await expect(tasto).not.toHaveAttribute("aria-pressed", /.*/);
  await page.evaluate(() => (window.__comandi = []));
  await tasto.click();
  await expect
    .poll(() => page.evaluate(() => window.__comandi))
    .toEqual(["script.turn_on script.buonanotte"]);

  await page.evaluate(() => window.dmOpenLightEditor("light.sala"));
  await expect(scheda).toBeVisible();
  /* Vuoto vuol dire «toglila». */
  await scrivi("");
  await expect(campo).toHaveValue("");
  await scheda.locator('button[type="submit"]').click();
  await expect(scheda).toHaveCount(0);
  expect(await page.evaluate(accanto)).toEqual({});
  await page.evaluate(() => {
    window.closeEditor?.();
    document.querySelector('.tab[data-tab="luci"]')?.click();
    window.render?.();
  });
  await expect(page.locator("#page-luci [data-dm-lucip-accanto]")).toHaveCount(0);
});
