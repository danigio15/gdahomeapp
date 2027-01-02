/* «Continua a non popolare i campi»: nel Config, Capacita' stimata, Salute e
 * Resistenza restavano su «Scegli entita'».
 *
 * L'auto qui e' associata da prima: nel suo profilo ci sono la batteria e i
 * volt del pacco, e le tre stime no. GdAAuto le pubblica «sconosciute» finche'
 * le ricariche non bastano, e i campi si devono riempire lo stesso — senza
 * riassociare l'auto e senza nemmeno aprire la sua pagina. */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const ent = (chiave, unit, state) => ({
  entity_id: `sensor.auto_di_prova_${chiave}`,
  device_id: "auto-1",
  platform: "gdaauto",
  name: chiave,
  translation_key: chiave,
  device_class: "",
  unit,
  state_class: "measurement",
  category: "",
  disabled: false,
  state,
});

const ENTITA = [
  ent("batteria", "%", "78"),
  ent("tensione_batteria", "V", "401"),
  ent("capacita_stimata", "kWh", "unknown"),
  ent("salute_batteria", "%", "unknown"),
  ent("resistenza_batteria", "mΩ", "unknown"),
];

const STIME = {
  "dm.ev_capacita_stimata": "sensor.auto_di_prova_capacita_stimata",
  "dm.ev_salute_batteria": "sensor.auto_di_prova_salute_batteria",
  "dm.ev_resistenza_batteria": "sensor.auto_di_prova_resistenza_batteria",
};

const DI_PRIMA = {
  "dm.ev_batteria_auto": "sensor.auto_di_prova_batteria",
  "dm.ev_tensione_batteria": "sensor.auto_di_prova_tensione_batteria",
};

const CATALOGO = {
  integrations: [{ domain: "gdaauto", name: "GdAAuto", custom: true, devices: 1, entries: [] }],
  devices: [
    {
      id: "auto-1",
      name: "Auto di prova",
      integration: "gdaauto",
      integrations: ["gdaauto"],
      entities: ENTITA.length,
      disabled: false,
    },
  ],
  entities: ENTITA,
};

const STATI = ENTITA.map((voce) => ({
  entity_id: voce.entity_id,
  state: voce.state,
  attributes: { friendly_name: voce.name, unit_of_measurement: voce.unit },
}));

const ALTRA = {
  uid: "altra",
  name: "Seconda auto",
  ov: { "dm.ev_batteria_auto": "sensor.altra_batteria" },
};

async function boot(page, testInfo, auto) {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 150_000 : 90_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(
    ({ haStates, catalogo }) => {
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
          let result = null;
          if (messaggio.type === "get_states") result = haStates;
          else if (messaggio.type === "frontend/get_user_data") result = { value: null };
          else if (messaggio.type === "dashboardmodern/integrations/catalog") {
            const volute = Array.isArray(messaggio.device_ids) ? messaggio.device_ids : [];
            result = {
              ...catalogo,
              entities: catalogo.entities.filter((voce) => volute.includes(voce.device_id)),
            };
          } else if (messaggio.type === "call_service") result = {};
          queueMicrotask(() =>
            this.onmessage?.({
              data: JSON.stringify({ id: messaggio.id, type: "result", success: true, result }),
            }),
          );
        }
        close() {
          this.readyState = 3;
          this.onclose?.({});
        }
      }
      window.__DASHBOARDMODERN_BRIDGE_WS__ = PonteFinto;
      window.WebSocket = PonteFinto;
    },
    { haStates: STATI, catalogo: CATALOGO },
  );
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, {
    schema_version: 4,
    sections: {
      rooms: [],
      cameras: [],
      appliances: [],
      loads: [],
      lights: [],
      climate: [],
      ev: auto,
      covers: [],
      pool: {},
      irrigation: { zones: [] },
      energy: {},
      entityOverrides: DI_PRIMA,
    },
    visibility: { ev: true },
  });
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
  await page.evaluate((haStates) => {
    for (const voce of haStates) {
      _RAW_STATES[voce.entity_id] = structuredClone(voce);
      STATES[voce.entity_id] = structuredClone(voce);
    }
  }, STATI);
}

const profilo = (page) =>
  page.evaluate(() => {
    const auto = JSON.parse(localStorage.getItem("cd_ev_cars") || "[]");
    return auto.map(({ ov }) => ov);
  });

test("le tre stime si agganciano da sole all'auto gia' associata", async ({ page }, testInfo) => {
  await boot(page, testInfo, [{ uid: "prova", name: "Auto di prova", ov: DI_PRIMA }]);
  await expect.poll(async () => (await profilo(page))[0]).toMatchObject({ ...DI_PRIMA, ...STIME });

  await page.evaluate(() => {
    window.apriConfigEntita();
    window.editorSwitch("sez2");
  });
  const matita = page.locator("#ed-body [data-ev-edit]").first();
  await expect(matita).toBeVisible();
  await page.waitForTimeout(1000);
  await matita.click();
  const campo = (ref) => page.locator(`#ed-body .ed-slot-in[data-ref="${ref}"]`);
  for (const [ref, id] of Object.entries(STIME)) await expect(campo(ref)).toHaveValue(id);

  if (process.env.DM_FOTO) {
    await page.waitForTimeout(1500);
    await campo("dm.ev_salute_batteria").evaluate((nodo) => {
      nodo.closest("details").open = true;
      nodo.closest(".ed-slot").scrollIntoView({ block: "center" });
    });
    await page.waitForTimeout(600);
    await page.screenshot({
      path: `${process.env.DM_FOTO}/config-stime-${testInfo.project.name}.png`,
    });
  }

  /* Il salvataggio rilegge i campi: se uno fosse vuoto, la casella sparirebbe. */
  await page.locator("#ed-body [data-ev-save-car]").click();
  await page.waitForTimeout(800);
  expect((await profilo(page))[0]).toMatchObject({ ...DI_PRIMA, ...STIME });
});

test("con due auto le stime vanno alla loro, e l'altra non si tocca", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo, [ALTRA, { uid: "prova", name: "Auto di prova", ov: DI_PRIMA }]);
  await expect.poll(async () => (await profilo(page))[1]).toMatchObject(STIME);
  expect((await profilo(page))[0]).toEqual(ALTRA.ov);
});
