/* «Continuo a non vedere i dati di ricarica.»
 *
 * La casella «Energia wallbox oggi» era andata persa aggiungendo il secondo
 * veicolo. La pagina Auto lo diceva — «si sceglie nel Config, in Auto e
 * viaggi, alla riga Energia wallbox oggi» — ma con due veicoli la scheda e'
 * chiusa: la riga sta dietro la matita di un veicolo, in fondo a una lista
 * lunga, e non la si trovava.
 *
 * Adesso sotto la frase ci sono due tasti. Se in casa c'e' un sensore solo che
 * puo' essere quel contatore — un'energia, che parla della colonnina e di
 * oggi — «Usa …» lo mette con un tocco. E «Scegli il contatore» apre il
 * Config davanti a quella riga, con la scheda del veicolo gia' aperta.
 *
 * Con `DM_FOTO=<cartella>` fotografa i passi.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

test.use({ timezoneId: "Europe/Rome", locale: "it-IT" });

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
  visibility: { home: true, ev: true },
};

const s = (entity_id, state, unita = "", altro = {}) => ({
  entity_id,
  state: String(state),
  attributes: { ...(unita ? { unit_of_measurement: unita } : {}), ...altro },
  last_changed: "2026-10-20T19:00:00+00:00",
  last_updated: "2026-10-20T19:00:00+00:00",
});

const CONTATORE = s("sensor.colonnina_energia_oggi", 7.4, "kWh", {
  friendly_name: "Colonnina energia oggi",
  device_class: "energy",
});

const stati = (conIlContatore) => [
  s("sensor.auto_batteria", 68, "%", { friendly_name: "Auto di casa batteria" }),
  s("sensor.auto_autonomia", 262, "km", { friendly_name: "Auto di casa autonomia" }),
  s("sensor.colonnina_tensione", 227, "V", { friendly_name: "Colonnina tensione" }),
  s("sensor.colonnina_temperatura", 21.2, "°C", { friendly_name: "Colonnina temperatura" }),
  /* Un'energia che NON e' lei: il mese, e la casa. */
  s("sensor.colonnina_energia_mese", 84, "kWh", {
    friendly_name: "Colonnina energia mese",
    device_class: "energy",
  }),
  s("sensor.casa_energia_oggi", 12, "kWh", {
    friendly_name: "Casa energia oggi",
    device_class: "energy",
  }),
  ...(conIlContatore ? [CONTATORE] : []),
];

const DI_AUTO = {
  "dm.ev_batteria_auto": "sensor.auto_batteria",
  "dm.ev_autonomia": "sensor.auto_autonomia",
};
/* Quello che la casa sa ancora della colonnina: tutto tranne l'energia. */
const DI_CASA = {
  ...DI_AUTO,
  "dm.ev_tensione_wallbox": "sensor.colonnina_tensione",
  "dm.ev_temperatura_wallbox": "sensor.colonnina_temperatura",
};

const GARAGE = [
  { uid: "auto-1", name: "Auto di casa", kwh: "60", ov: DI_AUTO },
  { uid: "auto-2", name: "Scooter", tipo: "termica", mezzo: "moto", ov: {} },
];

async function avvia(page, testInfo, { conIlContatore = true } = {}) {
  test.setTimeout(150_000);
  await page.clock.setFixedTime(new Date("2026-10-20T21:40:00+02:00"));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript((elenco) => {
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
        let risultato = null;
        if (messaggio.type === "get_states") risultato = elenco;
        else if (messaggio.type === "frontend/get_user_data") risultato = { value: null };
        else if (messaggio.type.startsWith("history/")) risultato = {};
        else if (messaggio.type.startsWith("recorder/")) risultato = {};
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
      close() {}
    }
    window.__DASHBOARDMODERN_BRIDGE_WS__ = PonteFinto;
    window.WebSocket = PonteFinto;
  }, stati(conIlContatore));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.waitForFunction(() => Boolean(eval("_RAW_STATES")["sensor.colonnina_tensione"]));
  await page.waitForFunction(() => Boolean(window.cdEvApplyCar?.__dmEvSection), null, {
    timeout: 30_000,
  });
  await page.evaluate(
    ({ mappa, garage }) => {
      localStorage.setItem("cd_entity_overrides", JSON.stringify(mappa));
      window.cdApplyCanonicalOverrides?.(mappa);
      localStorage.setItem("cd_ev_cars", JSON.stringify(garage));
      localStorage.setItem("cd_ev_car_active", "0");
      localStorage.removeItem("cd_auto_nuova");
      window.cdEvApplyCar(0);
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
    },
    { mappa: DI_CASA, garage: GARAGE },
  );
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.locator('.tab[data-tab="ev"]').first().click();
  await expect(page.locator("#page-ev")).toHaveClass(/active/);
}

const pagina = (page) => page.locator("#page-ev .dm-na");
const laCasa = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("cd_entity_overrides") || "{}"));

async function foto(page, testInfo, nome) {
  if (!process.env.DM_FOTO) return;
  await page
    .locator("#page-ev .dm-na-rimedi, #page-ev .dm-na-storico, #ed-body [data-dm-cercata]")
    .first()
    .evaluate((nodo) => nodo.scrollIntoView({ block: "center" }), null, { timeout: 2000 })
    .catch(() => null);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` });
}

test("manca il contatore, e in casa ce n'e' uno solo che puo' essere lui: un tocco e le ricariche tornano", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);
  await expect(pagina(page)).toContainText(
    "Per lo storico serve l'energia erogata dalla colonnina",
  );
  const usa = pagina(page).locator("[data-na-usa-contatore]");
  /* Quello di oggi, non il mese e non la casa. */
  await expect(usa).toHaveAttribute("data-na-usa-contatore", "sensor.colonnina_energia_oggi");
  await expect(usa).toContainText("Usa «Colonnina energia oggi»");
  await expect(pagina(page).locator("[data-na-scegli-contatore]")).toContainText(
    "Scegli il contatore",
  );
  await foto(page, testInfo, "contatore-1-manca");

  await usa.click();
  await expect
    .poll(async () => (await laCasa(page))["dm.ev_energia_wallbox_oggi"])
    .toBe("sensor.colonnina_energia_oggi");
  /* Il resto della casa e dell'auto e' rimasto com'era. */
  expect(await laCasa(page)).toMatchObject(DI_CASA);
  await expect(pagina(page)).not.toContainText("Per lo storico serve l'energia erogata");
  await expect(pagina(page).locator("[data-na-usa-contatore]")).toHaveCount(0);
  await foto(page, testInfo, "contatore-2-rimesso");
});

test("senza un candidato solo non si propone niente: resta il tasto che porta davanti alla riga", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, { conIlContatore: false });
  await expect(pagina(page).locator("[data-na-usa-contatore]")).toHaveCount(0);
  const scegli = pagina(page).locator("[data-na-scegli-contatore]");
  await expect(scegli).toBeVisible();
  await scegli.click();

  /* Il Config e' su «Auto e viaggi», la scheda del veicolo in uso e' aperta,
   * e la riga dell'energia e' li' davanti, segnata. */
  const riga = page.locator('#ed-body .ed-slot[data-dm-cercata="true"]');
  await expect(riga).toBeVisible({ timeout: 20_000 });
  await expect(riga.locator('.ed-slot-in[data-ref="dm.ev_energia_wallbox_oggi"]')).toHaveCount(1);
  await expect(riga).toBeInViewport();
  await foto(page, testInfo, "contatore-3-la-riga");
});
