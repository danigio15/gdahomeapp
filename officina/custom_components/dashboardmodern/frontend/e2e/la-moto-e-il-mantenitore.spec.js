/* La pagina di una moto, e il mantenitore di carica sulla presa.
 *
 * «Nella gestione auto prevedi di gestire anche le moto. Inoltre ho una presa
 * smart dove ho collegato il mantenitore di carica della batteria: quindi
 * on/off e potenza.»
 *
 * In garage ci sono un'auto e uno scooter a benzina. Scelto lo scooter la
 * pagina deve parlare di una moto — titolo, linguetta, disegno in testata — e
 * mostrare la carta del mantenitore: cosa sta facendo (dai watt della presa),
 * la potenza, la 12 V, e un tasto che accende e spegne DAVVERO la presa.
 * Tornati all'auto, che un mantenitore non ce l'ha, la carta non c'e'.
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

const stati = (presa, watt) => [
  s("sensor.auto_batteria", 68, "%", { friendly_name: "Auto di casa batteria" }),
  s("sensor.auto_autonomia", 262, "km", { friendly_name: "Auto di casa autonomia" }),
  s("sensor.scooter_carburante", 62, "%", { friendly_name: "Scooter carburante" }),
  s("sensor.scooter_autonomia", 240, "km", { friendly_name: "Scooter autonomia" }),
  s("sensor.scooter_odometro", 3480, "km", { friendly_name: "Scooter contachilometri" }),
  s("sensor.scooter_batteria", 13.4, "V", { friendly_name: "Scooter batteria" }),
  s("switch.presa_garage", presa, "", { friendly_name: "Presa garage" }),
  s("sensor.presa_garage_potenza", watt, "W", { friendly_name: "Presa garage potenza" }),
];

const DI_AUTO = {
  "dm.ev_batteria_auto": "sensor.auto_batteria",
  "dm.ev_autonomia": "sensor.auto_autonomia",
};

const GARAGE = [
  { uid: "auto-1", name: "Auto di casa", kwh: "60", ov: DI_AUTO },
  {
    uid: "auto-2",
    name: "Scooter",
    brand: "Zontes",
    model: "368G",
    tipo: "termica",
    mezzo: "moto",
    ov: {
      "dm.ev_carburante": "sensor.scooter_carburante",
      "dm.ev_autonomia": "sensor.scooter_autonomia",
      "dm.ev_odometro": "sensor.scooter_odometro",
      "dm.ev_batteria_servizio": "sensor.scooter_batteria",
      "dm.ev_mantenitore": "switch.presa_garage",
      "dm.ev_mantenitore_potenza": "sensor.presa_garage_potenza",
    },
  },
];

/* Lo scooter come lo aggiunge chi non tocca la tendina del motore: «Moto»,
 * marca, modello, la presa del mantenitore. Niente contachilometri. */
const GARAGE_CHE_TACE = [
  GARAGE[0],
  {
    uid: "auto-2",
    name: "Scooter",
    brand: "Zontes",
    model: "368G",
    mezzo: "moto",
    ov: {
      "dm.ev_mantenitore": "switch.presa_garage",
      "dm.ev_mantenitore_potenza": "sensor.presa_garage_potenza",
    },
  },
];

async function avvia(page, testInfo, { presa = "on", watt = "11.6", garage = GARAGE } = {}) {
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date("2026-10-20T21:40:00+02:00"));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(
    (elenco) => {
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
          else if (messaggio.type === "call_service") {
            window.__chiamate = [...(window.__chiamate || []), messaggio];
            risultato = {};
          } else if (messaggio.type.startsWith("history/")) risultato = {};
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
    },
    stati(presa, watt),
  );
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.waitForFunction(() => Boolean(eval("_RAW_STATES")["switch.presa_garage"]));
  await page.waitForFunction(() => Boolean(window.cdEvApplyCar?.__dmEvSection), null, {
    timeout: 30_000,
  });
  await page.evaluate(
    ({ mappa, garage }) => {
      localStorage.setItem("cd_entity_overrides", JSON.stringify(mappa));
      window.cdApplyCanonicalOverrides?.(mappa);
      localStorage.setItem("cd_ev_cars", JSON.stringify(garage));
      localStorage.setItem("cd_ev_car_active", "0");
      /* La pagina nuova: quella classica e' la riserva, e qui non si guarda. */
      localStorage.removeItem("cd_auto_nuova");
      window.cdEvApplyCar(0);
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
    },
    { mappa: DI_AUTO, garage },
  );
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.locator('.tab[data-tab="ev"]').first().click();
  await expect(page.locator("#page-ev")).toHaveClass(/active/);
}

const pagina = (page) => page.locator("#page-ev .dm-na");
const carta = (page) => pagina(page).locator(".dm-na-mantenitore");
const oggettoInTestata = (page) => page.locator("#page-ev .dm-page-mast > .dm-asp-ogg");

async function scegliLoScooter(page) {
  await pagina(page).locator('[data-na-auto="1"]').click();
  await expect(pagina(page).locator('[data-na-linguetta="stato"]')).toContainText("Stato moto");
  await pagina(page).locator('[data-na-linguetta="stato"]').click();
}

test("lo scooter ha la sua pagina e il mantenitore si comanda", async ({ page }, testInfo) => {
  await avvia(page, testInfo);
  /* L'auto, che un mantenitore non ce l'ha, non ha la carta. */
  await expect(pagina(page).locator("[data-na-auto]")).toHaveCount(2);
  await expect(carta(page)).toHaveCount(0);

  await scegliLoScooter(page);
  await expect(page.locator("#page-ev .dm-page-mast")).toContainText("Moto");
  await expect(oggettoInTestata(page)).toHaveAttribute("data-dm-oggetto", "moto");
  await expect(pagina(page)).toContainText("Zontes 368G");
  await expect(pagina(page)).toContainText("La moto");

  /* 11,6 W: sta ricaricando. */
  await expect(carta(page)).toHaveAttribute("data-fa", "carica");
  await expect(carta(page)).toContainText("Sta ricaricando la batteria");
  await expect(carta(page)).toContainText(/12\s*W/);
  await expect(carta(page)).toContainText("13,4");
  await expect(pagina(page).locator(".dm-na-eroe")).toContainText("Mantenitore: in carica");
  /* La 12 V sta nella carta del mantenitore: sotto non si ripete. */
  await expect(pagina(page).getByText("Batteria 12 V")).toHaveCount(1);

  const tasto = carta(page).locator("[data-na-mantenitore]");
  await expect(tasto).toHaveAttribute("role", "switch");
  await expect(tasto).toHaveAttribute("aria-checked", "true");
  await tasto.click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window.__chiamate || []).map((c) => [c.domain, c.service, c.service_data?.entity_id]),
      ),
    )
    .toEqual([["homeassistant", "turn_off", "switch.presa_garage"]]);

  /* Tornati all'auto, la testata torna un'automobile e la carta se ne va. */
  await pagina(page).locator('[data-na-auto="0"]').click();
  await expect(oggettoInTestata(page)).toHaveAttribute("data-dm-oggetto", "ev");
  await expect(carta(page)).toHaveCount(0);
});

/* «Se la moto non e' elettrica non deve prendere i dati di evcc, e anche i
 * viaggi, se non ci sono, non devono uscire.» Di questo scooter nessuno ha
 * detto il motore: per un'auto il silenzio vuol dire elettrica, per una moto
 * vuol dire benzina. Niente linguetta Ricarica, dunque — col limite di carica
 * e le ricariche di casa di un'altra macchina — e senza contachilometri
 * niente Viaggi: resta lo stato, e una linguetta sola non si disegna. */
test("uno scooter di cui nessuno ha detto il motore non ha ne' Ricarica ne' Viaggi", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, { garage: GARAGE_CHE_TACE });
  /* L'auto, elettrica, ha la sua Ricarica; senza contachilometri non ha Viaggi. */
  await expect(pagina(page).locator('[data-na-linguetta="ricarica"]')).toBeVisible();
  await expect(pagina(page).locator('[data-na-linguetta="viaggi"]')).toHaveCount(0);
  await expect(pagina(page).locator("[data-na-linguetta]")).toHaveCount(2);

  await pagina(page).locator('[data-na-auto="1"]').click();
  await expect(oggettoInTestata(page)).toHaveAttribute("data-dm-oggetto", "moto");
  await expect(pagina(page)).toContainText("Zontes 368G");
  await expect(pagina(page).locator(".dm-na-linguette")).toHaveCount(0);
  await expect(pagina(page).locator('[data-na-pannello="stato"]')).toBeVisible();
  await expect(carta(page)).toContainText("Sta ricaricando la batteria");
  await expect(pagina(page)).not.toContainText("Carica fino a");
  await expect(pagina(page)).not.toContainText("Ricariche a casa");
  await expect(pagina(page)).not.toContainText("serve il contachilometri");
  if (process.env.DM_FOTO) {
    await page.waitForTimeout(300);
    await page.screenshot({
      path: `${process.env.DM_FOTO}/scooter-che-tace-${testInfo.project.name}.png`,
      fullPage: false,
    });
  }

  /* Tornati all'auto le sue linguette ci sono di nuovo. */
  await pagina(page).locator('[data-na-auto="0"]').click();
  await expect(pagina(page).locator("[data-na-linguetta]")).toHaveCount(2);
});

for (const [nome, presa, watt, fa, frase] of [
  ["carica e la tiene", "on", "1.6", "mantiene", "La batteria è carica"],
  ["spenta", "off", "0", "spento", "La presa è spenta"],
  ["accesa ma non assorbe", "on", "0.1", "vuoto", "non assorbe"],
])
  test(`il mantenitore dice cosa fa: ${nome}`, async ({ page }, testInfo) => {
    await avvia(page, testInfo, { presa, watt });
    await scegliLoScooter(page);
    await expect(carta(page)).toHaveAttribute("data-fa", fa);
    await expect(carta(page)).toContainText(frase);
    await expect(carta(page).locator("[data-na-mantenitore]")).toHaveAttribute(
      "aria-checked",
      presa === "on" ? "true" : "false",
    );
  });
