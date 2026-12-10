/* Il «Colpo d'occhio» messo in una stanza, sulla plancia vera.
 *
 * Dal campo: «se a colpo d'occhio lo metti in una stanza… si potrebbe
 * scegliere delle 4 azioni rapide anche con qualcos'altro… o se ci fosse un 7
 * o 8 pollici i tasti diventano 6, con luci o termostato della stanza».
 *
 * La casa qui sotto e' finta e coi nomi generici: una cucina col termostato,
 * tre luci, la tapparella e la presa del forno.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const ADESSO = Date.parse("2026-12-08T17:40:00Z");

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [
      { name: "Cucina", icon: "🍳", temp: "sensor.t_cucina", hum: "sensor.h_cucina" },
      { name: "Salone", icon: "🛋️" },
    ],
    cameras: [],
    appliances: [],
    loads: [],
    lights: [],
    climate: [{ name: "Termostato", entity: "climate.cucina", room: "Cucina" }],
    ev: [],
    covers: [{ name: "Tapparella", entity: "cover.cucina", room: "Cucina" }],
    prese: [{ name: "Forno", entity: "switch.forno", room: "Cucina" }],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {},
  },
  visibility: { home: true, stanze: true },
};

const LUCI = {
  "light.lampadario": "Lampadario",
  "light.sottopensile": "Sottopensile",
  "switch.isola": "Isola",
  "light.divano": "Divano",
};
const STANZE_LUCI = {
  "light.lampadario": "Cucina",
  "light.sottopensile": "Cucina",
  "switch.isola": "Cucina",
  "light.divano": "Salone",
};

const s = (state, attributes = {}) => ({ state: String(state), attributes });
function stati() {
  const fuori = {
    "weather.casa": s("cloudy", { temperature: 9.4, humidity: 81, friendly_name: "Casa" }),
    "sensor.t_cucina": s(21.3, { unit_of_measurement: "°C" }),
    "sensor.h_cucina": s(48, { unit_of_measurement: "%" }),
    "climate.cucina": s("heat", {
      current_temperature: 20.5,
      temperature: 21.5,
      target_temp_step: 0.5,
      min_temp: 7,
      max_temp: 30,
      hvac_modes: ["off", "heat", "auto"],
      hvac_action: "heating",
      friendly_name: "Termostato",
    }),
    "light.lampadario": s("on", { brightness: 204, friendly_name: "Lampadario" }),
    "light.sottopensile": s("off", { friendly_name: "Sottopensile" }),
    "switch.isola": s("on", { friendly_name: "Isola" }),
    "light.divano": s("off", { friendly_name: "Divano" }),
    "cover.cucina": s("open", { current_position: 60, friendly_name: "Tapparella" }),
    "switch.forno": s("off", { friendly_name: "Forno" }),
  };
  return Object.fromEntries(Object.entries(fuori).map(([id, v]) => [id, { entity_id: id, ...v }]));
}

const SEI = [
  { id: "c1", tipo: "clima", nome: "Termostato", entita: "climate.cucina" },
  { id: "c2", tipo: "luce", nome: "Lampadario", entita: "light.lampadario" },
  { id: "c3", tipo: "luce", nome: "Sottopensile", entita: "light.sottopensile" },
  { id: "c4", tipo: "luce", nome: "Isola", entita: "switch.isola" },
  { id: "c5", tipo: "tapparella", nome: "Tapparella", entita: "cover.cucina" },
  { id: "c6", tipo: "presa", nome: "Forno", entita: "switch.forno" },
];

/* I tasti di tutta la casa, e quelli scritti per la cucina. La stanza del
 * pannello non sta qui: sta sull'apparecchio (`dm_occhio_stanza`). */
const CASA = [
  { id: "r1", tipo: "energia" },
  { id: "r2", tipo: "telecamere" },
  { id: "r3", tipo: "antifurto" },
  { id: "r4", tipo: "apri" },
];
const occhio = (cucina) => ({
  attiva: true,
  meteo: "weather.casa",
  riquadri: CASA,
  perStanza: { "room-cucina": cucina },
});

async function boot(
  page,
  testInfo,
  { tema = "light", config = occhio(SEI), qui = "room-cucina", tasti = null } = {},
) {
  test.setTimeout(150_000);
  await page.addInitScript(() => {
    window.__GDAHOME_PREMIUM__ = true;
  });
  await page.clock.install({ time: ADESSO });
  await page.addInitScript(() => {
    window.__CHIAMATE = [];
    class MockSocket extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      onopen = null;
      onmessage = null;
      constructor() {
        super();
        queueMicrotask(() => {
          this.onopen?.({});
          this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) });
        });
      }
      send(raw) {
        const m = JSON.parse(raw);
        if (m.type === "auth") return;
        let result = null;
        if (m.type === "get_states") result = [];
        else if (m.type === "frontend/get_user_data") result = { value: null };
        else if (m.type === "call_service" && m.service === "get_forecasts")
          result = { response: {} };
        else if (m.type === "call_service") {
          const { entity_id: id, ...resto } = m.service_data || {};
          window.__CHIAMATE.push([m.domain, m.service, id || m.target?.entity_id, resto]);
          result = {};
        }
        setTimeout(
          () =>
            this.onmessage?.({
              data: JSON.stringify({ id: m.id, type: "result", success: true, result }),
            }),
          10,
        );
      }
      close() {}
    }
    window.__DASHBOARDMODERN_BRIDGE_WS__ = MockSocket;
    window.WebSocket = MockSocket;
  });
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60_000,
  });
  await expect(page.locator("#cd-boot-overlay")).toHaveCount(0, { timeout: 30_000 });
  await page.evaluate(
    ({ stati, config, tema, luci, stanze, qui }) => {
      document.documentElement.setAttribute("data-theme", tema);
      Object.assign(_RAW_STATES, stati);
      window.__HASS__ = { states: { ...(window.__HASS__?.states || {}), ...stati } };
      localStorage.setItem("cd_luci", JSON.stringify(luci));
      localStorage.setItem("cd_luci_rooms", JSON.stringify(stanze));
      if (qui) localStorage.setItem("dm_occhio_stanza", qui);
      else localStorage.removeItem("dm_occhio_stanza");
      localStorage.setItem("cd_occhio", JSON.stringify(config));
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready"));
    },
    { stati: stati(), config, tema, luci: LUCI, stanze: STANZE_LUCI, qui },
  );
  const quanti = tasti ?? (qui ? config.perStanza?.[qui] : config.riquadri)?.length ?? 0;
  await expect(page.locator("#dm-occhio .oc-riquadro")).toHaveCount(quanti, {
    timeout: 20_000,
  });
}

const foto = (testInfo, nome) =>
  process.env.DM_FOTO ? `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` : null;

async function scatta(page, testInfo, nome) {
  const dove = foto(testInfo, nome);
  if (!dove) return;
  await page.waitForTimeout(450);
  await page.screenshot({ path: dove, animations: "disabled" });
}

/* I pannelli: il 4 pollici quadrato, il 7 e l'8 pollici. Le misure di un
 * pannello non c'entrano col telefono: si provano una volta, sul desktop. */
const PANNELLI = [
  { nome: "4-pollici", viewport: { width: 480, height: 480 }, tasti: 4, colonne: 2 },
  { nome: "7-pollici", viewport: { width: 1024, height: 600 }, tasti: 6, colonne: 3 },
  { nome: "8-pollici", viewport: { width: 1280, height: 800 }, tasti: 6, colonne: 3 },
];

for (const p of PANNELLI)
  test(`la cucina su un pannello da ${p.nome}: ${p.tasti} tasti in ${p.colonne} colonne`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "le misure del pannello si provano una volta");
    await page.setViewportSize(p.viewport);
    await boot(page, testInfo, { config: occhio(SEI.slice(0, p.tasti)) });
    const tela = page.locator("#dm-occhio");
    /* In cima la stanza, la sua temperatura e la sua umidita'. */
    await expect(tela.locator(".oc-testa h1")).toHaveText("Cucina");
    await expect(tela.locator(".oc-testa p")).toContainText(/21[,.]3°/);
    await expect(tela.locator(".oc-testa p")).toContainText("48%");
    const colonne = await tela
      .locator(".oc-riquadri")
      .evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(" ").length);
    expect(colonne).toBe(p.colonne);
    await expect(tela.locator('.oc-riquadro[data-tipo="clima"]')).toContainText(
      /20[,.]5° → 21[,.]5°/,
    );
    await expect(tela.locator('.oc-riquadro[data-oc-id="c2"]')).toContainText(/80%/);
    await expect(tela.locator('.oc-riquadro[data-oc-id="c2"]')).toHaveAttribute(
      "data-acceso",
      "true",
    );
    await expect(tela.locator('.oc-riquadro[data-oc-id="c3"]')).toHaveAttribute(
      "data-acceso",
      "false",
    );
    /* Su un pannello i tasti si vedono tutti senza scorrere. */
    const fondo = await tela
      .locator(".oc-riquadro")
      .last()
      .evaluate((r) => r.getBoundingClientRect().bottom);
    expect(fondo).toBeLessThanOrEqual(p.viewport.height);
    await scatta(page, testInfo, `stanza-pannello-${p.nome}`);
  });

for (const tema of ["light", "dark"])
  test(`i tasti della cucina si toccano, e il clima e la tapparella aprono i loro (${tema})`, async ({
    page,
  }, testInfo) => {
    await boot(page, testInfo, { tema });
    const tela = page.locator("#dm-occhio");
    await expect(tela.locator(".oc-testa h1")).toHaveText("Cucina");
    await scatta(page, testInfo, `stanza-home-${tema}`);

    /* La tapparella: dov'e', e i tre tasti. */
    await tela.locator('.oc-riquadro[data-tipo="tapparella"]').click();
    await expect(tela.locator(".oc-tapparella-lato b")).toHaveText("60%");
    await scatta(page, testInfo, `stanza-tapparella-${tema}`);
    await tela.locator('[data-oc-gesto="giu"]').click();
    expect(await page.evaluate(() => window.__CHIAMATE.at(-1))).toEqual([
      "cover",
      "close_cover",
      "cover.cucina",
      {},
    ]);
    await tela.locator('[data-oc="chiudi"]').click();

    /* Il clima: quanto fa, quanto si vuole, e il + che alza di mezzo grado. */
    await tela.locator('.oc-riquadro[data-tipo="clima"]').click();
    await expect(tela.locator(".oc-clima-voluta b")).toHaveText(/21[,.]5°/);
    await expect(tela.locator(".oc-clima-ora b")).toHaveText(/20[,.]5°/);
    await expect(tela.locator('.oc-clima-modo[data-acceso="true"]')).toContainText(/Caldo|Heat/);
    /* La scritta della tapparella se n'e' andata da sola. */
    await expect(tela.locator(".oc-avviso")).not.toHaveClass(/visto/, { timeout: 5_000 });
    await scatta(page, testInfo, `stanza-clima-${tema}`);
    await tela.locator('[data-oc="clima-su"]').click();
    expect(await page.evaluate(() => window.__CHIAMATE.at(-1))).toEqual([
      "climate",
      "set_temperature",
      "climate.cucina",
      { temperature: 22 },
    ]);
    await tela.locator('[data-oc-modo-clima="off"]').click();
    expect(await page.evaluate(() => window.__CHIAMATE.at(-1))).toEqual([
      "climate",
      "set_hvac_mode",
      "climate.cucina",
      { hvac_mode: "off" },
    ]);
    await tela.locator('[data-oc="chiudi"]').click();

    /* Una luce: un tocco, e si accende o si spegne. */
    await tela.locator('.oc-riquadro[data-oc-id="c3"]').click();
    expect(await page.evaluate(() => window.__CHIAMATE.at(-1))).toEqual([
      "light",
      "toggle",
      "light.sottopensile",
      {},
    ]);
    await tela.locator('.oc-riquadro[data-oc-id="c6"]').click();
    expect(await page.evaluate(() => window.__CHIAMATE.at(-1))).toEqual([
      "switch",
      "toggle",
      "switch.forno",
      {},
    ]);
  });

/* «Fai che ogni pannello abbia la sua stanza»: la stanza sta
 * sull'apparecchio, i tasti di ogni stanza nel config di tutti. */
test("ogni pannello ha la sua stanza, e la stanza ha i suoi tasti", async ({
  browser,
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "due pannelli si provano una volta");
  await page.setViewportSize({ width: 1024, height: 600 });
  await boot(page, testInfo);
  await expect(page.locator("#dm-occhio .oc-testa h1")).toHaveText("Cucina");

  /* Un altro pannello, un altro apparecchio: sta in salone. Il salone non ha
   * tasti scritti, e mostra quelli che propone da solo — la sua luce. */
  const altro = await browser.newContext({ viewport: { width: 1024, height: 600 } });
  const salone = await altro.newPage();
  await boot(salone, testInfo, { qui: "room-salone", tasti: 1 });
  await expect(salone.locator("#dm-occhio .oc-testa h1")).toHaveText("Salone");
  await expect(salone.locator('#dm-occhio .oc-riquadro[data-tipo="luce"]')).toContainText("Divano");
  /* Senza sensori, sotto il nome della stanza c'e' quello della casa. */
  await expect(salone.locator("#dm-occhio .oc-testa p")).not.toHaveText(/colpo d'occhio/i);
  await scatta(salone, testInfo, "stanza-pannello-salone");
  await salone.locator('#dm-occhio .oc-riquadro[data-tipo="luce"]').click();
  expect(await salone.evaluate(() => window.__CHIAMATE.at(-1))).toEqual([
    "light",
    "toggle",
    "light.divano",
    {},
  ]);
  await altro.close();

  /* Il primo pannello non se n'e' accorto: e' ancora in cucina. */
  await expect(page.locator("#dm-occhio .oc-testa h1")).toHaveText("Cucina");
  await expect(page.locator("#dm-occhio .oc-riquadro")).toHaveCount(6);
  /* Un pannello senza stanza e' di tutta la casa, coi tasti di sempre. */
  await page.evaluate(() => {
    localStorage.removeItem("dm_occhio_stanza");
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed"));
  });
  await expect(page.locator("#dm-occhio .oc-riquadro")).toHaveCount(4);
  await expect(page.locator("#dm-occhio .oc-testa p")).toHaveText(/Casa a colpo d'occhio/i);
});

test("nel Config il pannello sceglie la sua stanza, e i tasti della stanza si cambiano", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo, {
    config: { attiva: true, meteo: "weather.casa", riquadri: CASA },
    qui: "",
  });
  /* Senza stanza la testata e' quella di sempre. */
  await expect(page.locator("#dm-occhio .oc-testa p")).toHaveText(/Casa a colpo d'occhio/i);
  await page.locator('#dm-occhio [data-oc="config"]').click();
  const corpo = page.locator("#ed-body .dm-oc-ed");
  await expect(corpo).toBeVisible({ timeout: 20_000 });
  const qui = corpo.locator("[data-dm-oc-qui]");
  await expect(qui.locator("option")).toHaveCount(3);
  await qui.selectOption("room-cucina");
  /* La stanza va sull'apparecchio, e il config resta di tutti. */
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("dm_occhio_stanza")))
    .toBe("room-cucina");
  expect(await page.evaluate(() => "stanza" in JSON.parse(localStorage.getItem("cd_occhio")))).toBe(
    false,
  );
  const testata = corpo.locator('[data-dm-oc-gruppo="testata"]');
  await testata.scrollIntoViewIfNeeded();
  await scatta(page, testInfo, "stanza-config-testata");

  /* I tasti da cambiare sono quelli della cucina: i proposti, sei. */
  const riquadri = corpo.locator('[data-dm-oc-gruppo="riquadri"]');
  await expect(riquadri.locator("[data-dm-oc-insieme]")).toHaveValue("room-cucina");
  await expect(riquadri.locator(".dm-oc-ed-voce")).toHaveCount(6);
  await expect(riquadri).toContainText(/proposti/);
  await expect(riquadri.locator("[data-dm-oc-aggiungi]")).toHaveCount(9);
  await riquadri.locator(".dm-oc-ed-stanza").scrollIntoViewIfNeeded();
  await scatta(page, testInfo, "stanza-config-riquadri");
  /* Cambiato un nome, i sei diventano della cucina. */
  const nome = riquadri.locator('[data-dm-oc-campo="perStanza.room-cucina.0.nome"]');
  await nome.fill("Caldaia");
  await nome.blur();
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("cd_occhio")).perStanza["room-cucina"].map(
          (r) => `${r.tipo}:${r.entita}:${r.nome}`,
        ),
      ),
    )
    .toEqual([
      "clima:climate.cucina:Caldaia",
      "luce:light.lampadario:Lampadario",
      "luce:light.sottopensile:Sottopensile",
      "luce:switch.isola:Isola",
      "tapparella:cover.cucina:Tapparella",
      "presa:switch.forno:Forno",
    ]);
  /* Tolto il forno, restano cinque. */
  await riquadri.locator('[data-dm-oc-togli="perStanza.room-cucina:5"]').click();
  await expect(riquadri.locator(".dm-oc-ed-voce")).toHaveCount(5);
  /* I tasti di tutta la casa sono rimasti quelli di prima. */
  await riquadri.locator("[data-dm-oc-insieme]").selectOption("");
  await expect(riquadri.locator(".dm-oc-ed-voce")).toHaveCount(4);
  /* Chiuso il Config, la pagina e' quella della cucina, coi suoi cinque. */
  await page.locator("#editor-modal .ed-head-close").click();
  await expect(page.locator("#dm-occhio")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("#dm-occhio .oc-testa h1")).toHaveText("Cucina", { timeout: 10_000 });
  await expect(page.locator("#dm-occhio .oc-riquadro")).toHaveCount(5);
  await expect(page.locator('#dm-occhio .oc-riquadro[data-tipo="clima"]')).toContainText("Caldaia");
});
