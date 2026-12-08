/* «Sul mio robot Dreame con alcune card configurate ho la possibilità di
 * cliccare sulla mappa, scegliere una stanza, la modalità e inviare il comando
 * se aspirare o lavare» (#620).
 *
 * La mappa è quella che pubblica l'integrazione, con le stanze e la taratura
 * negli attributi. Si toccano le stanze — sulla mappa e fra i nomi — si
 * sceglie la modalità e quante volte ripassare, e parte il comando di Dreame. */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

/* Il disegno della casa: un millimetro del robot è un decimo di pixel, con
 * l'origine a (100, 400) e l'asse y in su — la stessa taratura scritta sotto. */
const PIANTA = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
  <rect width="800" height="500" fill="#0f172a"/>
  <rect x="100" y="100" width="400" height="300" fill="#38bdf8" stroke="#e2e8f0" stroke-width="4"/>
  <rect x="500" y="100" width="200" height="300" fill="#a78bfa" stroke="#e2e8f0" stroke-width="4"/>
  <rect x="400" y="100" width="100" height="100" fill="#34d399" stroke="#e2e8f0" stroke-width="4"/>
  <circle cx="660" cy="370" r="10" fill="#f8fafc"/>
</svg>`;

const stati = {
  "vacuum.robot": {
    entity_id: "vacuum.robot",
    state: "docked",
    attributes: {
      friendly_name: "Dreame",
      battery_level: 100,
      fan_speed: "standard",
      fan_speed_list: ["silent", "standard", "strong", "turbo"],
      supported_features: 8192 + 4 + 8 + 16 + 32 + 64 + 512 + 2048,
      cleaning_mode: "sweeping",
      selected_map: "Piano terra",
      rooms: {
        "Piano terra": [
          { id: 1, name: "Soggiorno" },
          { id: 2, name: "Cucina" },
          { id: 3, name: "Bagno" },
        ],
      },
    },
  },
  "camera.robot_map": {
    entity_id: "camera.robot_map",
    state: "idle",
    attributes: {
      friendly_name: "Dreame Mappa",
      entity_picture: "/api/camera_proxy/camera.robot_map?token=abc",
      rooms: {
        1: { room_id: 1, name: "Room 1", x0: 0, y0: 0, x1: 4000, y1: 3000, x: 2000, y: 1200 },
        2: { room_id: 2, name: "Room 2", x0: 4000, y0: 0, x1: 6000, y1: 3000, x: 5000, y: 1500 },
        3: { room_id: 3, name: "Room 3", x0: 3000, y0: 2000, x1: 4000, y1: 3000, x: 3500, y: 2500 },
      },
      calibration_points: [
        { vacuum: { x: 0, y: 0 }, map: { x: 100, y: 400 } },
        { vacuum: { x: 1000, y: 0 }, map: { x: 200, y: 400 } },
        { vacuum: { x: 0, y: 1000 }, map: { x: 100, y: 300 } },
      ],
    },
  },
  "select.robot_cleaning_mode": {
    entity_id: "select.robot_cleaning_mode",
    state: "sweeping",
    attributes: {
      friendly_name: "Dreame Modalità",
      options: ["sweeping", "mopping", "sweeping_and_mopping", "mopping_after_sweeping"],
    },
  },
};

const seme = {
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
    robots: [
      { id: "robot-1", name: "Dreame", entity: "vacuum.robot", mapEntity: "camera.robot_map" },
    ],
    energy: {},
    entityOverrides: {},
  },
  visibility: { home: true, robot: true },
};

for (const tema of ["light", "dark"]) {
  test(`si scelgono le stanze, la modalità, e parte il comando (${tema})`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: tema });
    await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
    await page.route("**/api/camera_proxy/**", (route) =>
      route.fulfill({ status: 200, contentType: "image/svg+xml", body: PIANTA }),
    );
    await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme);
    await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
    await page.evaluate((valori) => {
      window.__HASS__ = { states: { ...(window.__HASS__?.states || {}), ...valori } };
      const raw = window.eval("typeof _RAW_STATES !== 'undefined' ? _RAW_STATES : null");
      if (raw) Object.assign(raw, valori);
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
    }, stati);
    const chiamate = [];
    await page.exposeFunction("registraServizio", (dominio, servizio, dati) =>
      chiamate.push(`${dominio}.${servizio} ${JSON.stringify(dati)}`),
    );
    await page.evaluate(() => {
      window.cdCallServiceJson = (dominio, servizio, dati) =>
        window.registraServizio(dominio, servizio, dati);
    });
    await page.locator('nav.tabs .tab[data-tab="robot"]').dispatchEvent("click");

    const scheda = page.locator("[data-dm-robot='vacuum.robot']");
    const stanze = scheda.locator("[data-dm-robot-stanze]");
    await expect(stanze).toBeVisible({ timeout: 20_000 });
    /* I nomi sono quelli dell'app del robot, non «Room 1». */
    await expect(stanze.locator("[data-dm-robot-stanza]")).toHaveText([
      "Soggiorno",
      "Cucina",
      "Bagno",
    ]);
    const tasto = scheda.locator("[data-dm-robot-pulisci]");
    await expect(tasto).toBeDisabled();

    /* Sulla mappa, i nomi dove stanno le stanze. */
    const mappa = scheda.locator("[data-dm-robot-map]");
    await expect(mappa).toHaveAttribute("data-dm-map-state", "ready");
    const sullaMappa = mappa.locator(".dm-robot-stanza-sulla-mappa");
    await expect(sullaMappa).toHaveCount(3);

    /* Il nome della Cucina sulla mappa la sceglie. */
    await sullaMappa.filter({ hasText: "Cucina" }).click();
    await expect(stanze.locator('[data-dm-robot-stanza="2"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    /* Un punto del soggiorno, lontano dal suo nome, sceglie il soggiorno:
     * (150, 350) nel disegno da 800×500. */
    const riquadro = await mappa.boundingBox();
    const scala = Math.min(riquadro.width / 800, riquadro.height / 500);
    const ox = (riquadro.width - 800 * scala) / 2;
    const oy = (riquadro.height - 500 * scala) / 2;
    await page.mouse.click(riquadro.x + ox + 150 * scala, riquadro.y + oy + 350 * scala);
    await expect(stanze.locator('[data-dm-robot-stanza="1"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    /* E toccare la mappa non l'ha aperta in grande: per quello c'è il suo ⤢. */
    await expect(page.locator("#dm-robot-map-view.show, #dm-robot-map-view[open]")).toHaveCount(0);
    await expect(tasto).toHaveText("Pulisci 2 stanze");

    /* La modalità: aspira e lava. */
    await stanze.locator('[data-dm-robot-modo="sweeping_and_mopping"]').click();
    await expect
      .poll(() => chiamate.at(-1))
      .toBe(
        'select.select_option {"entity_id":"select.robot_cleaning_mode","option":"sweeping_and_mopping"}',
      );
    /* E il tasto resta acceso finché il robot non risponde. */
    await expect(stanze.locator('[data-dm-robot-modo="sweeping_and_mopping"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.waitForTimeout(3500);
    await expect(stanze.locator('[data-dm-robot-modo="sweeping_and_mopping"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await stanze.locator('[data-dm-robot-ripassate="2"]').click();

    await scheda.scrollIntoViewIfNeeded();
    await testInfo.attach(`robot-stanze-${tema}.png`, {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });
    if (process.env.DM_FOTO)
      await page.screenshot({
        path: `${process.env.DM_FOTO}/robot-stanze-${testInfo.project.name}-${tema}.png`,
      });

    await tasto.click();
    await expect
      .poll(() => chiamate.at(-1))
      .toBe(
        'dreame_vacuum.vacuum_clean_segment {"entity_id":"vacuum.robot","segments":[2,1],"repeats":2}',
      );
    /* Mandato, le scelte si azzerano. */
    await expect(tasto).toBeDisabled();
    /* E l'angolo ⤢ apre la mappa in grande, come prima. */
    await mappa.locator(".dm-robot-map-zoom").click();
    await expect(page.locator("#dm-robot-map-view")).toBeVisible();
  });
}
