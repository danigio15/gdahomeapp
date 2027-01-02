/* «Nella parte iniziale del config metterei una nuova sezione chiamata
 * integrazioni. Dove lì mettere l'auto, che in realtà ha anche le moto,
 * centrali antifurti, e poi struttura anche le integrazioni per inverter,
 * elettrodomestici, per tutto.»
 *
 * «Integrazioni non lo volevo in configura entità, ma fuori»: dalla pagina
 * Configurazione si apre la loro finestra; da una famiglia si arriva alla
 * marca, e dalla marca alla procedura guidata. Il ponte è finto
 * (`helpers/ponte-delle-integrazioni.js`).
 */
import { expect, test } from "@playwright/test";
import { CASA, apriLaConfigurazione } from "./helpers/ponte-delle-integrazioni.js";

const comandi = (page, tipo) =>
  page.evaluate(
    (tipo) => globalThis.__CASA__.comandi.filter((c) => c.type === `ponte/${tipo}`),
    tipo,
  );
const inizio = (page, famiglia) =>
  page.locator(`#dm-int-finestra [data-dm-int-famiglia="${famiglia}"]`);
const entra = async (page) => {
  await page.locator("#dm-int-porta").click();
  await expect(page.locator("#dm-int-finestra")).toBeVisible();
};
const corpo = (page) => page.locator("#dm-int-finestra [data-dm-int-corpo]");

test("le Integrazioni si aprono dalla pagina Configurazione; una famiglia porta alla marca e alla procedura", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await apriLaConfigurazione(page, testInfo);
  await expect(page.locator("#dm-int-porta")).toContainText("collegate");
  await entra(page);
  await expect(inizio(page, "auto")).toContainText("1 collegata");
  await expect(inizio(page, "antifurto")).toContainText("3 marche");
  await expect(inizio(page, "elettrodomestici").locator(".dm-int-punto")).toHaveCount(1);

  await inizio(page, "energia").click();
  await expect(page.locator("#dm-int-finestra .dm-int-testa")).toContainText("Inverter e batterie");
  await expect(corpo(page)).toContainText("Inverter tetto");
  await page.locator('#dm-int-finestra [data-dm-int-marca="vento"]').click();
  await expect.poll(async () => (await comandi(page, "collega/avvia")).length).toBe(1);
  expect((await comandi(page, "collega/avvia"))[0].handler).toBe("vento");
  const foglio = page.locator("#pg-foglio");
  await foglio.locator("[data-pg-modulo] input").fill("casa.esempio.it");
  await foglio.locator("[data-pg-invia]").evaluate((b) => b.click());
  await expect(corpo(page)).toContainText("«Appena collegata» è collegata.");
  /* «Scegli cosa mostrare» porta di là: in Configura Entità, alla sua scheda. */
  await corpo(page).locator('[data-dm-int-scheda="sez1"]').first().click();
  await expect(page.locator("#dm-int-finestra")).toBeHidden();
  await expect(page.locator('#editor-modal .ed-tab[data-tab="sez1"]')).toHaveClass(/active/);
});

const casella = (page, chiave) =>
  page.evaluate((chiave) => JSON.parse(localStorage.getItem(chiave) || "null"), chiave);

/* «Se inserisco un'integrazione dalla nostra gestione, in automatico va anche
 *  nella plancia: mi dice che tipo di dispositivo è, dove va inserito, e in
 *  automatico popola tutto.» */
test("quello che si collega va da solo nella plancia, e la finestra dice cos'è e dove sta", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await apriLaConfigurazione(page, testInfo);
  await entra(page);
  await inizio(page, "luci").click();
  await page.locator('#dm-int-finestra [data-dm-int-flusso="f_trovata01"]').click();
  const foglio = page.locator("#pg-foglio");
  await foglio.locator("[data-pg-modulo] input").fill("casa.esempio.it");
  await foglio.locator("[data-pg-invia]").evaluate((b) => b.click());

  const messo = (nome) => corpo(page).locator(".dm-int-messo", { hasText: nome });
  await expect(messo("Piantana")).toContainText("Sta in «Luci»", { timeout: 20_000 });
  await expect(messo("Presa TV")).toContainText("Sta in «Prese»");
  await expect(messo("Lavatrice")).toContainText("Elettrodomestico");
  await expect(messo("Tenda studio")).toContainText("Sta in «Finestre»");
  await expect(messo("Sonda bagno")).toContainText("2 dati");
  await expect(messo("Porta d'ingresso")).toContainText("Sta in «Varchi»");
  await expect(corpo(page)).toContainText("1 dispositivo di servizio");

  expect(Object.keys(await casella(page, "cd_luci"))).toEqual(["light.piantana"]);
  expect((await casella(page, "cd_prese")).map((p) => p.entity)).toEqual(["switch.presa_tv"]);
  expect((await casella(page, "cd_tapparelle")).map((p) => p.entity)).toEqual([
    "cover.tenda_studio",
  ]);
  const [lavatrice] = await casella(page, "cd_appliances");
  expect(lavatrice.visual_key).toBe("lavatrice");
  expect(lavatrice.power_entity).toBe("sensor.lavatrice_power");
  const bagno = (await casella(page, "cd_stanze")).find((s) => s.name === "Bagno");
  expect([bagno.temp, bagno.hum]).toEqual(["sensor.sonda_bagno_t", "sensor.sonda_bagno_h"]);

  /* Quello che non si riconosce lo sceglie chi ha la casa, da qui. */
  await messo("Manopola").locator("[data-dm-int-dove]").click();
  await expect(page.locator("#dm-dove-lo-metto")).toBeVisible();
  await page.locator('#dm-dove-lo-metto [data-dm-dove-sezione="entita_mie"]').first().click();
  await page.locator("#dm-dove-lo-metto [data-dm-dove-salva]").click();
  await expect(messo("Manopola")).toContainText("Sta in «Le tue entità»");

  /* Rifarlo non raddoppia niente. */
  await corpo(page).locator('[data-dm-int-esito="ancora"]').click();
  await expect(messo("Piantana")).toContainText("C'era già");
  expect((await casella(page, "cd_appliances")).length).toBe(1);

  /* «Apri» porta nella scheda, e tornando l'esito è ancora qui. */
  await messo("Piantana").locator("[data-dm-int-scheda]").click();
  await expect(page.locator('#editor-modal .ed-tab[data-tab="luci"]')).toHaveClass(/active/);
});

test("un inverter già collegato riempie le caselle dell'Energia con «Metti nella plancia»", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await apriLaConfigurazione(page, testInfo);
  await entra(page);
  await inizio(page, "energia").click();
  await page.locator('#dm-int-finestra [data-dm-int-apri="e_solare0001"]').click();
  await page
    .locator('#dm-int-finestra [data-dm-int-voce="e_solare0001"][data-cosa="plancia"]')
    .click();
  await expect(corpo(page)).toContainText("Sta in «Energia»", { timeout: 20_000 });
  const energia = await casella(page, "cd_energy_model");
  expect(energia.solar.power).toBe("sensor.potenza_fotovoltaico");
  expect(energia.solar.daily_energy).toBe("sensor.produzione_solare_oggi");
  expect(energia.battery.soc).toBe("sensor.stato_carica_batteria");
  expect(energia.battery.power).toBe("sensor.potenza_batteria");
});

test("un'auto e una centrale appena collegate nascono nelle loro sezioni", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await apriLaConfigurazione(page, testInfo);
  await entra(page);
  const invia = () => page.locator("#pg-foglio [data-pg-invia]").evaluate((b) => b.click());
  await inizio(page, "auto").click();
  await page.locator('#dm-int-finestra [data-marca="marca_di_prova"]').click();
  await expect(page.locator("#pg-foglio select")).toHaveValue("marca_di_prova");
  await invia();
  await expect(corpo(page)).toContainText("Sta in «Auto elettrica»", { timeout: 20_000 });
  const [auto] = await casella(page, "cd_ev_cars");
  expect(auto.name).toBe("Auto di prova");
  expect(JSON.stringify(auto)).toContain("sensor.auto_di_prova_batteria");
  await corpo(page).locator('[data-dm-int-esito="chiudi"]').click();

  await page.locator("#dm-int-finestra .dm-int-indietro").click();
  await page.locator("#dm-int-finestra [data-dm-int-cerca]").fill("sirena");
  await page.locator('#dm-int-finestra [data-dm-int-marca="sirena"]').click();
  await page.locator("#pg-foglio [data-pg-modulo] input").fill("casa.esempio.it");
  await invia();
  await expect(corpo(page)).toContainText("Sta in «Sicurezza»", { timeout: 20_000 });
  const centrale = JSON.stringify([
    await casella(page, "cd_entity_overrides"),
    await casella(page, "cd_centrali"),
  ]);
  expect(centrale).toContain("alarm_control_panel.casa");
});

test("le nostre: la marca toccata arriva già scritta; quella che manca si aggiunge e chiede il riavvio", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await apriLaConfigurazione(page, testInfo);
  await entra(page);
  await inizio(page, "auto").click();
  await page.locator('#dm-int-finestra [data-marca="moto_di_prova"]').click();
  await expect(page.locator("#pg-foglio select")).toHaveValue("moto_di_prova");
  expect((await comandi(page, "gdaauto/avvia"))[0].handler).toBe("gdaauto");
  await page.locator("#pg-foglio").evaluate((n) => n.parentElement.removeChild(n));
  await page.locator(".ad-velo").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));

  await page.locator("#dm-int-finestra .dm-int-indietro").evaluate((b) => b.click());
  await page.locator('#dm-int-finestra [data-dm-int-famiglia="antifurto"]').click();
  await page.locator('#dm-int-finestra .dm-int-pieno[data-dm-int-nostra="antifurto"]').click();
  await page.locator("#confirm-modal #confirm-ok-btn").click();
  await expect(corpo(page)).toContainText("Riavvia Home Assistant");
  expect((await comandi(page, "antifurto/installa")).length).toBe(1);
});

test("la ricerca trova per marca e per cosa; una voce si apre e si scollega", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await apriLaConfigurazione(page, testInfo);
  await entra(page);
  await expect(corpo(page)).toContainText("Cosa vuoi collegare?");
  const cerca = page.locator("#dm-int-finestra [data-dm-int-cerca]");
  await cerca.fill("lavatrice");
  await expect(page.locator("#dm-int-finestra .dm-int-marca")).toHaveCount(2);
  await cerca.fill("sirena");
  await expect(page.locator("#dm-int-finestra .dm-int-marca")).toHaveCount(1);
  await cerca.fill("");
  /* «Da guardare»: la lavatrice che non risponde. */
  await page.locator('#dm-int-finestra [data-dm-int-apri="e_lava000001"]').click();
  await expect(corpo(page)).toContainText("Nessuna risposta dal dispositivo");
  await page
    .locator('#dm-int-finestra [data-dm-int-voce="e_lava000001"][data-cosa="elimina"]')
    .click();
  await page.locator("#confirm-modal #confirm-ok-btn").click();
  await expect.poll(async () => (await comandi(page, "collega/elimina")).length).toBe(1);
  await expect(page.locator('#dm-int-finestra [data-dm-int-apri="e_lava000001"]')).toHaveCount(0);
});

test("senza Premium le marche di Home Assistant si guardano e basta; senza add-on lo dice", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(200_000);
  const casa = structuredClone(CASA);
  casa.stato.premium = false;
  await apriLaConfigurazione(page, testInfo, { casa });
  await entra(page);
  await inizio(page, "energia").click();
  await expect(page.locator("#dm-int-finestra .dm-int-premium")).toBeVisible();
  await page.locator('#dm-int-finestra [data-dm-int-marca="vento"]').click();
  await expect(corpo(page)).toContainText("serve GdAHome Premium");
  expect((await comandi(page, "collega/avvia")).length).toBe(0);

  const altra = await context.newPage();
  await apriLaConfigurazione(altra, testInfo, { senza: "unknown_command" });
  await entra(altra);
  await expect(corpo(altra)).toContainText("si collegano dall'add-on GdAHome");
});

test("«Configura Entità» non ha più le Integrazioni dentro, e la finestra si chiude", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await apriLaConfigurazione(page, testInfo);
  await entra(page);
  await page.keyboard.press("Escape");
  await expect(page.locator("#dm-int-finestra")).toBeHidden();
  /* Il tasto Indietro di Android la chiude come chiude le altre. */
  await entra(page);
  await page.evaluate(() => window.forceClose("dm-int-finestra"));
  await expect(page.locator("#dm-int-finestra")).toBeHidden();
  await page.locator("#srv-config-card").click();
  await expect(page.locator("#dm-cn-inizio")).toBeVisible();
  await expect(page.locator("#dm-cn-inizio .dm-cn-area").first()).toHaveAttribute(
    "data-dm-cn-area",
    "plancia",
  );
  await expect(page.locator('#editor-modal .ed-tab[data-tab="integrazioni"]')).toHaveCount(0);
});
