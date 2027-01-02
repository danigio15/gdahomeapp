/* La nuova pagina Auto, accesa dall'interruttore di prova.
 *
 * «Mi piace la suddivisione dei dati come c ma falla più bella», con i tre modi
 * di evcc piu' il «sempre», la ricarica di notte, la percentuale scelta
 * libera, il logo e il modello, piu' auto, lo storico di un mese o di un
 * periodo, il tema chiaro. Qui la casa ha tre auto — due elettriche e una a
 * benzina — e un mese di ricariche nelle statistiche del Recorder.
 *
 * Senza l'interruttore la pagina e' quella di sempre: anche questo si prova.
 */
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

test.use({ timezoneId: "Europe/Rome", locale: "it-IT" });

/* Un SUV di profilo, disegnato: nessuna foto vera, nessuna targa. */
/* Per le foto da far vedere si puo' passare una fotografia vera
 * (DM_FOTO_AUTO=percorso di un .jpg); le prove usano il disegno. */
const FOTO = process.env.DM_FOTO_AUTO
  ? `data:image/jpeg;base64,${readFileSync(process.env.DM_FOTO_AUTO).toString("base64")}`
  : "data:image/svg+xml;base64," +
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="560" viewBox="0 0 1200 560">
      <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8edf3"/><stop offset="1" stop-color="#9aa7b8"/></linearGradient>
      <linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f2a3a"/><stop offset="1" stop-color="#3b4a60"/></linearGradient></defs>
      <path d="M140 400 C140 330 170 300 250 290 L380 210 C420 186 470 178 540 178 L760 178 C830 178 880 196 930 236 L1000 290 C1060 300 1080 330 1080 400 L1080 420 L140 420 Z" fill="url(#c)"/>
      <path d="M400 222 C430 204 470 198 540 198 L640 198 L640 290 L320 290 Z" fill="url(#v)"/>
      <path d="M660 198 L760 198 C820 198 860 214 900 246 L940 290 L660 290 Z" fill="url(#v)"/>
      <rect x="150" y="380" width="920" height="16" rx="8" fill="#6b7686"/>
      <circle cx="320" cy="420" r="70" fill="#1d232c"/><circle cx="320" cy="420" r="40" fill="#8d97a5"/>
      <circle cx="900" cy="420" r="70" fill="#1d232c"/><circle cx="900" cy="420" r="40" fill="#8d97a5"/>
    </svg>`,
    ).toString("base64");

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

const s = (entity_id, state, unit = "", extra = {}) => ({
  entity_id,
  state: String(state),
  attributes: {
    friendly_name: entity_id.split(".")[1].replace(/_/g, " "),
    ...(unit ? { unit_of_measurement: unit, state_class: "measurement" } : {}),
    ...extra,
  },
});

const STATI = [
  /* la BYD, in carica */
  s("sensor.byd_batteria", "68", "%", { device_class: "battery" }),
  s("sensor.byd_autonomia", "262", "km", { device_class: "distance" }),
  s("sensor.byd_consumo_medio", "16", "kWh/100 km"),
  s("sensor.byd_temperatura_batteria", "21", "°C", { device_class: "temperature" }),
  s("sensor.byd_temperatura_interna", "24", "°C", { device_class: "temperature" }),
  s("sensor.byd_energia_oggi_guida", "4.2", "kWh"),
  s("sensor.byd_energia_oggi_clima", "0.8", "kWh"),
  s("sensor.byd_energia_oggi_altro", "0.3", "kWh"),
  s("sensor.byd_km_7_giorni", "411", "km"),
  s("sensor.byd_energia_7_giorni", "57", "kWh"),
  s("sensor.byd_marcia", "parcheggio"),
  s("binary_sensor.byd_freno", "on"),
  s("sensor.byd_aggiornata", "2026-10-20T19:28:00+00:00", "", { device_class: "timestamp" }),
  s("sensor.byd_gomma_as", "2.3", "bar"),
  s("sensor.byd_gomma_ad", "2.3", "bar"),
  s("sensor.byd_gomma_ps", "2.3", "bar"),
  s("sensor.byd_gomma_pd", "2.0", "bar"),
  s("lock.byd_serratura", "locked"),
  s("binary_sensor.byd_finestrini", "off", "", { device_class: "window" }),
  s("binary_sensor.byd_bagagliaio", "off", "", { device_class: "opening" }),
  s("device_tracker.byd", "home"),
  s("sensor.byd_odometro", "18240", "km", { state_class: "total_increasing" }),
  s("sensor.byd_energia_residua", "40.8", "kWh"),
  s("binary_sensor.byd_in_sonno", "on"),
  s("number.byd_limite", "80", "%", { min: 20, max: 100, step: 1 }),
  /* la wallbox e evcc */
  s("sensor.wallbox_potenza", "3700", "W", { device_class: "power" }),
  s("sensor.wallbox_stato", "C"),
  s("sensor.wallbox_sessione", "3.4", "kWh"),
  s("sensor.wallbox_sole_sessione", "42", "%"),
  s("sensor.wallbox_energia_oggi", "6.1", "kWh", { state_class: "total_increasing" }),
  s("sensor.wallbox_tensione", "231", "V", { device_class: "voltage" }),
  s("sensor.wallbox_temperatura", "34.5", "°C", { device_class: "temperature" }),
  s("sensor.rete_prelevata_oggi", "9.2", "kWh", { state_class: "total_increasing" }),
  s("select.evcc_modo", "smart", "", { options: ["off", "smart", "now"] }),
  s("select.evcc_sempre", "on", "", { options: ["off", "on", "once"] }),
  /* la Tesla, collegata e piena */
  s("sensor.tesla_batteria", "91", "%", { device_class: "battery" }),
  s("sensor.tesla_autonomia", "402", "km"),
  s("binary_sensor.tesla_cavo", "on", "", { device_class: "plug" }),
  /* la Panda a benzina */
  s("sensor.panda_carburante", "40", "%"),
  s("sensor.panda_autonomia", "310", "km"),
  s("sensor.panda_odometro", "48210", "km"),
  s("lock.panda_portiere", "locked"),
  s("binary_sensor.panda_motore", "off"),
  s("sensor.panda_gomma_as", "2.2", "bar"),
  s("sensor.panda_gomma_ad", "2.2", "bar"),
  s("sensor.panda_gomma_ps", "2.1", "bar"),
  s("sensor.panda_gomma_pd", "2.1", "bar"),
];

const BYD = {
  "dm.ev_batteria_auto": "sensor.byd_batteria",
  "dm.ev_autonomia": "sensor.byd_autonomia",
  "dm.ev_consumo_medio": "sensor.byd_consumo_medio",
  "dm.ev_temperatura_batteria": "sensor.byd_temperatura_batteria",
  "dm.ev_temperatura_interna": "sensor.byd_temperatura_interna",
  "dm.ev_energia_oggi_guida": "sensor.byd_energia_oggi_guida",
  "dm.ev_energia_oggi_clima": "sensor.byd_energia_oggi_clima",
  "dm.ev_energia_oggi_altro": "sensor.byd_energia_oggi_altro",
  "dm.ev_km_7_giorni": "sensor.byd_km_7_giorni",
  "dm.ev_energia_7_giorni": "sensor.byd_energia_7_giorni",
  "dm.ev_marcia": "sensor.byd_marcia",
  "dm.ev_freno_stazionamento": "binary_sensor.byd_freno",
  "dm.ev_ultimo_aggiornamento": "sensor.byd_aggiornata",
  "dm.ev_pneumatico_ant_sx": "sensor.byd_gomma_as",
  "dm.ev_pneumatico_ant_dx": "sensor.byd_gomma_ad",
  "dm.ev_pneumatico_post_sx": "sensor.byd_gomma_ps",
  "dm.ev_pneumatico_post_dx": "sensor.byd_gomma_pd",
  "dm.ev_portiere": "lock.byd_serratura",
  "dm.ev_finestrini": "binary_sensor.byd_finestrini",
  "dm.ev_bagagliaio": "binary_sensor.byd_bagagliaio",
  "dm.ev_posizione": "device_tracker.byd",
  "dm.ev_odometro": "sensor.byd_odometro",
  "dm.ev_energia_residua": "sensor.byd_energia_residua",
  "dm.ev_in_sonno": "binary_sensor.byd_in_sonno",
  "dm.ev_target_soc": "number.byd_limite",
  "dm.ev_potenza_wallbox": "sensor.wallbox_potenza",
  "dm.ev_stato_ricarica": "sensor.wallbox_stato",
  "dm.ev_energia_sessione": "sensor.wallbox_sessione",
  "dm.ev_percentuale_solare_sessione": "sensor.wallbox_sole_sessione",
  "dm.ev_energia_wallbox_oggi": "sensor.wallbox_energia_oggi",
  "dm.ev_tensione_wallbox": "sensor.wallbox_tensione",
  "dm.ev_temperatura_wallbox": "sensor.wallbox_temperatura",
  "dm.ev_modalita_ricarica_evcc": "select.evcc_modo",
  "dm.ev_ricarica_sempre_evcc": "select.evcc_sempre",
};
const CASA = { "dm.energy_energia_prelevata_oggi": "sensor.rete_prelevata_oggi" };

const AUTO = [
  {
    uid: "auto-1",
    name: "SUV di casa",
    brand: "BYD",
    /* Il modello scelto dall'elenco porta gia' la marca: si scrive una volta. */
    model: "BYD Atto 3",
    tipo: "",
    kwh: "60",
    img: FOTO,
    ov: BYD,
  },
  {
    uid: "auto-2",
    name: "Seconda",
    brand: "Tesla",
    model: "Model Y",
    tipo: "",
    img: FOTO,
    ov: {
      "dm.ev_batteria_auto": "sensor.tesla_batteria",
      "dm.ev_autonomia": "sensor.tesla_autonomia",
      "dm.ev_cavo_collegato": "binary_sensor.tesla_cavo",
    },
  },
  {
    uid: "auto-3",
    name: "Utilitaria",
    brand: "Fiat",
    model: "Panda",
    tipo: "termica",
    img: FOTO,
    ov: {
      "dm.ev_carburante": "sensor.panda_carburante",
      "dm.ev_autonomia": "sensor.panda_autonomia",
      "dm.ev_odometro": "sensor.panda_odometro",
      "dm.ev_portiere": "lock.panda_portiere",
      "dm.ev_motore": "binary_sensor.panda_motore",
      "dm.ev_pneumatico_ant_sx": "sensor.panda_gomma_as",
      "dm.ev_pneumatico_ant_dx": "sensor.panda_gomma_ad",
      "dm.ev_pneumatico_post_sx": "sensor.panda_gomma_ps",
      "dm.ev_pneumatico_post_dx": "sensor.panda_gomma_pd",
    },
  },
];

/* Le ricariche del mese, ora per ora: di giorno col sole, di notte dalla rete. */
function storicoFinto() {
  /* [giorno, ora d'inizio, ore, kWh l'ora, sole?] */
  return [
    [2, 11, 3, 2.4, true],
    [4, 23, 5, 3.6, false],
    [7, 12, 4, 2.6, true],
    [8, 10, 2, 3.2, true],
    [11, 22, 6, 3.7, false],
    [13, 11, 4, 2.2, true],
    [15, 23, 6, 3.6, false],
    [17, 12, 3, 3.1, true],
    [19, 11, 5, 3.2, true],
    [20, 13, 2, 3.0, true],
    [20, 19, 1, 0.6, false],
  ];
}

async function avvia(page, testInfo, { tema = "dark", nuova = true, attiva = "0" } = {}) {
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date("2026-10-20T21:40:00+02:00"));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(
    ({ elenco, ricariche }) => {
      const ORA = 3_600_000;
      /* kWh dell'auto e della rete nell'ora che comincia a `t`. */
      const auto = new Map();
      const rete = new Map();
      for (const [giorno, ora, quante, kwh, sole] of ricariche)
        for (let i = 0; i < quante; i += 1) {
          const t = new Date(2026, 9, giorno, ora + i).getTime();
          auto.set(t, kwh);
          rete.set(t, sole ? Math.max(0, kwh * 0.25 - 0.2) : kwh + 0.3);
        }
      function righe(id, inizio, fine, passo) {
        const fuori = [];
        let somma = 1000;
        const dt = passo === "day" ? 24 * ORA : ORA;
        for (let t = inizio; t < fine; t += dt) {
          if (id.includes("wallbox")) somma += auto.get(t) || 0;
          else if (id.includes("rete")) somma += (rete.get(t) || 0) + 0.25;
          else if (id.includes("odometro"))
            somma += [0, 42, 18, 0, 63, 12, 7, 0, 120, 31][new Date(t).getDate() % 10];
          fuori.push({ start: t, end: t + dt, sum: somma, state: somma });
        }
        return fuori;
      }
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
          else if (messaggio.type === "ponte/indirizzo") {
            window.__indirizziChiesti = [...(window.__indirizziChiesti || []), messaggio];
            risultato = { indirizzo: "Via Roma 12, Milano" };
          } else if (messaggio.type === "call_service") {
            window.__chiamate = [...(window.__chiamate || []), messaggio];
            risultato = {};
          } else if (messaggio.type === "history/history_during_period") {
            /* Un giorno di letture, una ogni mezz'ora, che sale e scende. */
            const da = new Date(messaggio.start_time).getTime();
            const a = new Date(messaggio.end_time).getTime();
            const passo = Math.max((a - da) / 48, 60000);
            risultato = Object.fromEntries(
              messaggio.entity_ids.map((id) => {
                const base = Number(elenco.find((uno) => uno.entity_id === id)?.state) || 0;
                /* Il contachilometri sale: a mezzanotte segnava 57 km in meno. */
                if (id.includes("odometro"))
                  return [
                    id,
                    [
                      { s: String(base - 57), lu: da / 1000 },
                      { s: String(base), lu: a / 1000 - 60 },
                    ],
                  ];
                const righe = [];
                for (let t = da, i = 0; t <= a; t += passo, i += 1)
                  righe.push({
                    s: String((base * (1 + 0.08 * Math.sin(i / 5))).toFixed(1)),
                    lu: t / 1000,
                  });
                return [id, righe];
              }),
            );
          } else if (messaggio.type === "recorder/statistics_during_period") {
            const inizio = Math.floor(new Date(messaggio.start_time).getTime() / ORA) * ORA;
            const fine = new Date(messaggio.end_time).getTime();
            const inizioGiusto =
              messaggio.period === "day"
                ? new Date(new Date(inizio).setHours(0, 0, 0, 0)).getTime()
                : inizio;
            risultato = Object.fromEntries(
              messaggio.statistic_ids.map((id) => [
                id,
                righe(id, inizioGiusto, fine, messaggio.period),
              ]),
            );
          }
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
    { elenco: STATI, ricariche: storicoFinto() },
  );
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.waitForFunction((primo) => Boolean(eval("_RAW_STATES")[primo]), STATI[0].entity_id);
  await page.waitForFunction(() => Boolean(window.cdEvApplyCar?.__dmEvSection), null, {
    timeout: 30_000,
  });
  await page.evaluate(
    ({ mappa, auto, tema, nuova, attiva }) => {
      document.documentElement.setAttribute("data-theme", tema);
      localStorage.setItem("cd_entity_overrides", JSON.stringify(mappa));
      window.cdApplyCanonicalOverrides?.(mappa);
      localStorage.setItem("cd_ev_cars", JSON.stringify(auto));
      localStorage.setItem("cd_ev_car_active", attiva);
      localStorage.setItem("cd_costo_kwh", "0.24");
      localStorage.setItem(
        "cd_fasce_kwh",
        JSON.stringify({
          quante: 3,
          voci: [
            { dalle: "08:00", prezzo: 0.29 },
            { dalle: "19:00", prezzo: 0.24 },
            { dalle: "23:00", prezzo: 0.13 },
          ],
          festivi: 2,
        }),
      );
      localStorage.setItem(
        "cd_ricarica_notte",
        JSON.stringify({
          attiva: true,
          da: "23:00",
          a: "05:00",
          poi: "prima",
          giorni: [true, true, true, true, true, false, false],
          sotto: 80,
        }),
      );
      localStorage.setItem("dm_rn_aperta", "1");
      /* Senza scritto niente la pagina e' la nuova; «0» torna alla classica. */
      if (nuova) localStorage.removeItem("cd_auto_nuova");
      else localStorage.setItem("cd_auto_nuova", "0");
      window.cdEvApplyCar(Number(attiva));
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
    },
    { mappa: { ...BYD, ...CASA }, auto: AUTO, tema, nuova, attiva },
  );
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.locator('.tab[data-tab="ev"]').first().click();
  await expect(page.locator("#page-ev")).toHaveClass(/active/);
  await page.waitForTimeout(900);
}

async function foto(page, nome) {
  if (!process.env.DM_FOTO) return;
  await page.evaluate(() => {
    for (const nodo of document.body.querySelectorAll("*")) {
      if (nodo.closest("#page-ev")) continue;
      if (getComputedStyle(nodo).position === "fixed") nodo.style.visibility = "hidden";
    }
    window.scrollTo(0, 0);
    /* Anche il contenitore che scorre sul telefono torna in cima. */
    for (const nodo of document.querySelectorAll("*")) if (nodo.scrollTop) nodo.scrollTop = 0;
  });
  await page.waitForTimeout(500);
  /* Sul telefono la pagina scorre in un contenitore suo, e una foto «intera»
   * del documento ne vede solo il primo schermo: lo schermo si allunga quanto
   * la pagina Auto, il tempo della foto. */
  const prima = page.viewportSize();
  const alta = await page.evaluate(() => {
    const pagina = document.getElementById("page-ev");
    return Math.ceil(
      pagina.getBoundingClientRect().top + window.scrollY + pagina.scrollHeight + 40,
    );
  });
  if (alta > prima.height) await page.setViewportSize({ width: prima.width, height: alta });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}.png`, fullPage: true });
  await page.setViewportSize(prima);
}

async function nienteSborda(page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))
    .toBe(true);
  const fuori = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "#dm-na :is(.dm-na-carta,.dm-na-tessera,.dm-na-ricarica,.dm-na-modo,.dm-na-linguetta)",
      ),
    ]
      .filter((nodo) => nodo.offsetParent !== null)
      .filter((nodo) => nodo.scrollWidth > nodo.clientWidth + 1)
      .map(
        (nodo) => `${nodo.className} ${nodo.textContent.replace(/\s+/g, " ").trim().slice(0, 40)}`,
      ),
  );
  expect(fuori).toEqual([]);
}

const na = (page) => page.locator("#dm-na");

for (const tema of ["dark", "light"])
  test(`la ricarica, col garage e lo storico dei 7 giorni (${tema})`, async ({
    page,
  }, testInfo) => {
    await avvia(page, testInfo, { tema });
    const pagina = na(page);
    await expect(pagina).toBeVisible();
    /* La pagina di oggi non si vede, la testata si'. */
    await expect(page.locator("#page-ev .dm-page-mast")).toBeVisible();
    await expect(page.locator("#page-ev .dm-evv-power")).toBeHidden();
    /* Il garage: tre auto, la BYD scelta. */
    await expect(pagina.locator(".dm-na-garage-auto")).toHaveCount(3);
    await expect(pagina.locator('.dm-na-garage-auto[aria-pressed="true"]')).toContainText(
      "BYD Atto 3",
    );
    await expect(pagina.locator(".dm-na-garage-auto").nth(2)).toContainText("40%");
    /* L'eroe: logo, modello, autonomia, batteria, in carica. */
    await expect(pagina.locator(".dm-na-eroe-nome b")).toHaveText("BYD Atto 3");
    await expect(pagina.locator(".dm-na-eroe-nome")).toContainText("SUV di casa");
    await expect(pagina.locator(".dm-na-autonomia")).toContainText("262");
    await expect(pagina.locator(".dm-na-stato")).toContainText("In carica · 3,70 kW");
    /* evcc: tre modi, Intelligente acceso, e il «sempre» su Sempre. */
    await expect(pagina.locator(".dm-na-modo")).toHaveText([/Spento/, /Intelligente/, /Fast/]);
    await expect(pagina.locator('.dm-na-modo[aria-pressed="true"]')).toContainText("Intelligente");
    await expect(pagina.locator('[data-na-sempre][aria-pressed="true"]')).toHaveText("Sempre");
    /* E sotto, la tensione e la temperatura della wallbox. */
    await expect(pagina.locator(".dm-na-wallbox .dm-na-tessera")).toHaveText([
      /Tensione\s*231\s*V/,
      /Temperatura\s*34,5\s*°C/,
    ]);
    /* Toccata, la temperatura apre il suo storico. */
    await pagina.locator('.dm-na-wallbox [data-dm-storico="sensor.wallbox_temperatura"]').click();
    await expect(page.locator("#history-modal")).toBeVisible();
    await expect(page.locator("#history-modal")).toContainText("Temperatura");
    await expect(page.locator("#history-modal")).toHaveAttribute(
      "data-dm-history-entity",
      "sensor.wallbox_temperatura",
    );
    await expect(page.locator("#history-modal")).toHaveAttribute("data-dm-history-loaded", "true");
    await page.evaluate(() => window.forceClose("history-modal"));
    /* La notte e' la carta di sempre, spostata qui. */
    await expect(pagina.locator('[data-na-posto="notte"] #dm-rn')).toBeVisible();
    /* Lo storico si apre sull'ultima ricarica: quando, i suoi numeri, le ore. */
    await expect(pagina.locator('[data-na-vista="ultima"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(pagina.locator(".dm-na-ultima-quando")).toContainText("–");
    await expect(pagina.locator(".dm-na-storico .dm-na-tessera")).toHaveCount(4);
    await expect(pagina.locator(".dm-na-storico .dm-na-colonna").first()).toBeVisible();
    await nienteSborda(page);
    await foto(page, `ricarica-ultima-${tema}-${testInfo.project.name}`);
    /* Poi la settimana: sette colonne, e le ricariche dal Recorder. */
    await pagina.locator('[data-na-vista="7"][data-na-gruppo="storico"]').click();
    await expect(pagina.locator(".dm-na-storico .dm-na-colonna")).toHaveCount(7);
    await expect(pagina.locator(".dm-na-ricarica").first()).toContainText("kWh");
    await nienteSborda(page);
    await foto(page, `ricarica-7-${tema}-${testInfo.project.name}`);
  });

/* «Quando uso zfold 8 aperto la foto della macchina non entra tutta devi
 * adattare tutto alle dimensioni schermo.» */
for (const [schermo, misura] of [
  ["fold-aperto", { width: 884, height: 720 }],
  ["fold-aperto-verticale", { width: 720, height: 884 }],
  ["tablet-orizzontale", { width: 1180, height: 760 }],
])
  test(`la card dell'auto sta nello schermo: ${schermo}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "una misura sola basta");
    await page.setViewportSize(misura);
    await avvia(page, testInfo);
    const eroe = na(page).locator(".dm-na-eroe");
    await expect(eroe).toBeVisible();
    const conti = await eroe.evaluate((nodo) => {
      const img = nodo.querySelector("img.dm-na-auto");
      return {
        alta: nodo.getBoundingClientRect().height,
        adatta: img ? getComputedStyle(img).objectFit : "",
      };
    });
    /* La foto si vede intera, e la card non e' piu' alta dello schermo. */
    expect(conti.adatta).toBe("contain");
    expect(conti.alta).toBeLessThanOrEqual(misura.height);
    await nienteSborda(page);
    if (process.env.DM_FOTO) {
      await eroe.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${process.env.DM_FOTO}/card-${schermo}.png` });
    }
  });

test("la percentuale si sceglie libera e va all'entita'", async ({ page }, testInfo) => {
  await avvia(page, testInfo);
  const pagina = na(page);
  /* Niente − e +: dal 60% in su i tasti, sotto la tendina. */
  await expect(pagina.locator("[data-na-passo]")).toHaveCount(0);
  await expect(pagina.locator("[data-na-pct-scelta]")).toHaveText([
    "60%",
    "70%",
    "80%",
    "90%",
    "100%",
  ]);
  await pagina.locator("[data-na-pct-bassa]").selectOption("50");
  await expect(pagina.locator("[data-na-pct]")).toHaveText("50");
  await expect(pagina.locator("[data-na-pct-bassa]")).toHaveAttribute("data-scelta", "1");
  if (process.env.DM_FOTO)
    await pagina
      .locator(".dm-na-adesso-carta")
      .screenshot({ path: `${process.env.DM_FOTO}/auto-tendina-${testInfo.project.name}.png` });
  await pagina.locator('[data-na-pct-scelta="90"]').click();
  await expect(pagina.locator("[data-na-pct]")).toHaveText("90");
  /* «Faceva scorrere per errore»: niente cursore da trascinare. La barra dice
   * solo fin dove si carica, e si cambia coi tasti. */
  await expect(pagina.locator('.dm-na-obiettivo input[type="range"]')).toHaveCount(0);
  await expect(pagina.locator(".dm-na-cursore")).toHaveAttribute("style", /--na-fino:\s*90%/);
  if (process.env.DM_FOTO)
    await pagina
      .locator(".dm-na-adesso-carta")
      .screenshot({ path: `${process.env.DM_FOTO}/auto-barra-${testInfo.project.name}.png` });
  const chiamate = await page.evaluate(() =>
    (window.__chiamate || [])
      .filter((c) => c.service_data?.entity_id === "number.byd_limite")
      .map((c) => c.service_data.value),
  );
  expect(chiamate).toEqual([50, 90]);
  /* E il modo di evcc va alla sua entita'. */
  await pagina.locator('[data-na-modo="now"]').click();
  await expect
    .poll(() =>
      page.evaluate(() => (window.__chiamate || []).some((c) => c.service_data?.option === "now")),
    )
    .toBe(true);
});

test("il mese e il periodo dallo storico", async ({ page }, testInfo) => {
  await avvia(page, testInfo);
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  const pagina = na(page);
  await pagina.locator('[data-na-vista="mese"][data-na-gruppo="storico"]').click();
  await expect(pagina.locator(".dm-na-mese b")).toContainText(/ottobre 2026/i);
  await expect(pagina.locator(".dm-na-storico .dm-na-colonna")).toHaveCount(31);
  /* Dieci ricariche in ottobre fino a oggi (le due di stasera sono una sola? no: un'ora ferma le unisce). */
  await expect(pagina.locator(".dm-na-tutte")).toContainText("(");
  await nienteSborda(page);
  await foto(page, `ricarica-mese-dark-${testInfo.project.name}`);
  await pagina.locator(".dm-na-tutte").click();
  await expect(pagina.locator(".dm-na-ricarica").nth(5)).toBeVisible();
  await pagina.locator('[data-na-mese="-1"]').click();
  await expect(pagina.locator(".dm-na-mese b")).toContainText(/settembre 2026/i);
  await expect(pagina.locator(".dm-na-storico .dm-na-colonna")).toHaveCount(30);
  /* Il periodo si guarda col tema chiaro. */
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  await pagina.locator('[data-na-vista="periodo"]').click();
  await pagina.locator("[data-na-dal]").fill("2026-10-05");
  await pagina.locator("[data-na-dal]").dispatchEvent("change");
  await pagina.locator("[data-na-al]").fill("2026-10-18");
  await pagina.locator("[data-na-al]").dispatchEvent("change");
  await expect(pagina.locator(".dm-na-storico .dm-na-colonna")).toHaveCount(14);
  await nienteSborda(page);
  await foto(page, `ricarica-periodo-light-${testInfo.project.name}`);
});

test("viaggi e stato dell'auto", async ({ page }, testInfo) => {
  await avvia(page, testInfo);
  const pagina = na(page);
  await pagina.locator('[data-na-linguetta="viaggi"]').click();
  await expect(pagina.locator(".dm-na-storico .dm-na-colonna")).toHaveCount(7);
  await expect(pagina).toContainText("Energia di oggi");
  /* «In Energia di oggi deve mettere anche i km effettuati» */
  await expect(pagina.locator(".dm-na-oggi-km")).toContainText("Percorsi oggi");
  await expect(pagina.locator(".dm-na-oggi-km")).toContainText("57");
  await nienteSborda(page);
  await foto(page, `viaggi-dark-${testInfo.project.name}`);
  await pagina.locator('[data-na-linguetta="stato"]').click();
  await expect(pagina.locator(".dm-na-ruota")).toHaveCount(4);
  /* La posteriore destra sta 0,3 bar sotto le altre: da controllare. */
  await expect(pagina.locator('.dm-na-ruota[data-tono="bassa"]')).toHaveCount(1);
  await expect(pagina.locator('[data-na-linguetta="stato"] em')).toHaveText("attenzione");
  /* Quello che la pagina classica diceva in piu' c'e' ancora: l'auto che dorme
   * e, fra gli altri dati, l'energia che resta. */
  await expect(pagina.locator(".dm-na-extra .dm-termica-pillola").first()).toBeVisible();
  await pagina.locator(".dm-na-extra .dm-auto-altri > summary").click();
  await expect(pagina.locator(".dm-na-extra .dm-auto-altri")).toContainText("40,8");
  await nienteSborda(page);
  await foto(page, `stato-dark-${testInfo.project.name}`);
});

/* «Non vedo il blocco nuovo»: la casella della tensione era piena e salvata, e
 * la carta «Salute batteria» non usciva lo stesso — la disegnava solo la pagina
 * classica, e questa la perdeva. */
const SALUTE = {
  "dm.ev_tensione_batteria": ["sensor.byd_tensione", "401", "V"],
  "dm.ev_capacita_stimata": ["sensor.byd_capacita_stimata", "58.4", "kWh"],
  "dm.ev_salute_batteria": ["sensor.byd_salute", "96", "%"],
  "dm.ev_resistenza_batteria": ["sensor.byd_resistenza", "41", "mΩ"],
};
/* Le due che aspettano la ricarica, come le pubblica l'integrazione. */
const IN_MISURA = {
  ...SALUTE,
  "dm.ev_capacita_stimata": ["sensor.byd_capacita_stimata", "unknown", "kWh", [12, 30]],
  "dm.ev_salute_batteria": ["sensor.byd_salute", "unknown", "%", [12, 30]],
};
async function conLaSalute(page, caselle, salute = SALUTE) {
  await page.evaluate(
    (voci) => {
      const auto = JSON.parse(localStorage.getItem("cd_ev_cars"));
      for (const [ref, [id, stato, unita, misura]] of voci) {
        auto[0].ov[ref] = id;
        eval("_RAW_STATES")[id] = {
          entity_id: id,
          state: stato,
          attributes: {
            unit_of_measurement: unita,
            ...(misura && { misurati: misura[0], necessari: misura[1] }),
          },
        };
      }
      localStorage.setItem("cd_ev_cars", JSON.stringify(auto));
      window.cdEvApplyCar(0);
      window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
    },
    caselle.map((ref) => [ref, salute[ref]]),
  );
}

test("la salute della batteria sta in Stato auto", async ({ page }, testInfo) => {
  await avvia(page, testInfo, { tema: "light" });
  const pagina = na(page);
  await pagina.locator('[data-na-linguetta="stato"]').click();
  const carta = pagina.locator('[data-na-carta="salute"]');
  /* Un'auto che non manda i volt non la potra' mai stimare: niente carta. */
  await expect(carta).toHaveCount(0);
  /* I volt ci sono, le ricariche ancora no: la carta c'e' e dice di aspettare. */
  await conLaSalute(page, ["dm.ev_tensione_batteria"]);
  await expect(carta).toBeVisible();
  await expect(carta).toContainText("Salute batteria");
  await expect(carta).toContainText("La stima parte dopo qualche ricarica.");
  await nienteSborda(page);
  await foto(page, `salute-attesa-light-${testInfo.project.name}`);
  /* La resistenza arriva per prima: le altre due restano li' e dicono quanto manca. */
  await conLaSalute(page, Object.keys(SALUTE), IN_MISURA);
  await expect(carta.locator(".dm-na-tessera")).toHaveCount(3);
  await expect(carta).toContainText("Capacità");
  await expect(carta).toContainText("41");
  await expect(carta.locator(".dm-na-misura")).toHaveCount(1);
  await expect(carta.locator(".dm-na-misura")).toContainText("12% / 30%");
  await nienteSborda(page);
  await foto(page, `salute-misura-light-${testInfo.project.name}`);
  /* E quando i numeri arrivano, si leggono. */
  await conLaSalute(page, Object.keys(SALUTE));
  await expect(carta).toContainText("58,4");
  await expect(carta).toContainText("96");
  await expect(carta).toContainText("41");
  await expect(carta).not.toContainText("La stima parte");
  await expect(carta.locator(".dm-na-misura")).toHaveCount(0);
  await expect(carta.locator("[data-dm-storico]")).toHaveCount(3);
  await nienteSborda(page);
  await foto(page, `salute-piena-light-${testInfo.project.name}`);
});

/* «Devi distinguere la potenza normale di consumo e la rigenerazione in frenata
 * da quando è in carica»: i kW che entrano in marcia non sono una ricarica. */
test("la frenata che recupera non è una ricarica", async ({ page }, testInfo) => {
  await avvia(page, testInfo, { tema: "light" });
  const pagina = na(page);
  const metti = (marcia, velocita, ricarica, recupero) =>
    page.evaluate(
      (voci) => {
        const auto = JSON.parse(localStorage.getItem("cd_ev_cars"));
        /* La colonnina tace: a parlare di ricarica resta solo l'auto. */
        for (const id of ["sensor.wallbox_potenza", "sensor.wallbox_stato"])
          eval("_RAW_STATES")[id] = { entity_id: id, state: "unavailable", attributes: {} };
        for (const [ref, id, stato, unita] of voci) {
          auto[0].ov[ref] = id;
          eval("_RAW_STATES")[id] = {
            entity_id: id,
            state: stato,
            attributes: unita ? { unit_of_measurement: unita } : {},
          };
        }
        localStorage.setItem("cd_ev_cars", JSON.stringify(auto));
        window.cdEvApplyCar(0);
        window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
      },
      [
        ["dm.ev_marcia", "sensor.byd_marcia", marcia, ""],
        ["dm.ev_velocita", "sensor.byd_velocita", velocita, "km/h"],
        ["dm.ev_potenza_ricarica", "sensor.byd_potenza_ricarica", ricarica, "kW"],
        ["dm.ev_potenza_recupero", "sensor.byd_potenza_recupero", recupero, "kW"],
      ],
    );
  await metti("D", "62", "24.5", "24.5");
  await expect(pagina).toContainText("In marcia");
  await expect(pagina).not.toContainText(/in carica/i);
  await pagina.locator('[data-na-linguetta="stato"]').click();
  await pagina.locator(".dm-na-extra .dm-auto-altri > summary").click();
  await expect(pagina.locator(".dm-na-extra .dm-auto-altri")).toContainText("Recupero in frenata");
  await nienteSborda(page);
  await foto(page, `recupero-light-${testInfo.project.name}`);
  /* Ferma in P, gli stessi kW sono una ricarica. */
  await metti("P", "0", "24.5", "0");
  await expect(pagina).toContainText("In carica · 24,50 kW");
});

test("l'auto a benzina non ha la ricarica", async ({ page }, testInfo) => {
  await avvia(page, testInfo, { tema: "light" });
  const pagina = na(page);
  await pagina.locator('[data-na-auto="2"]').click();
  await expect(pagina.locator(".dm-na-eroe-nome")).toContainText("Fiat Panda");
  await expect(pagina.locator('[data-na-linguetta="ricarica"]')).toHaveCount(0);
  await expect(pagina.locator(".dm-na-dato[data-tipo='carburante']")).toContainText("40");
  await nienteSborda(page);
  await foto(page, `panda-light-${testInfo.project.name}`);
});

test("con la riserva accesa torna la pagina classica", async ({ page }, testInfo) => {
  await avvia(page, testInfo, { nuova: false });
  await expect(page.locator("#dm-na")).toHaveCount(0);
  await expect(page.locator("#page-ev .dm-evv-power")).toBeVisible();
});

/* «Mi recuperi la posizione attuale del veicolo e non fuori casa: voglio la
 * posizione esatta.» Il tracker fuori casa porta le sue coordinate: la
 * pastiglia le dice, e il tocco apre la mappa. */
test("fuori casa si vede l'indirizzo, mai le coordinate, e si apre la mappa", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo);
  await page.evaluate(() => {
    /* La plancia servita dal ponte: e' lui che sa chiedere la via. */
    window.__DASHBOARDMODERN_HOSTED__ = true;
    Object.assign(eval("_RAW_STATES"), {
      "device_tracker.byd": {
        entity_id: "device_tracker.byd",
        state: "not_home",
        attributes: {
          latitude: 45.464211,
          longitude: 9.190123,
          gps_accuracy: 8,
          source_type: "gps",
        },
        last_changed: new Date().toISOString(),
      },
    });
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed"));
  });
  const pagina = na(page);
  const mappa = pagina.locator("a.dm-na-pill-mappa");
  await expect(mappa).toHaveCount(1, { timeout: 10_000 });
  await expect(mappa).toContainText("Via Roma 12, Milano");
  await expect(pagina).not.toContainText("45.46");
  /* Al ponte e' arrivato solo il punto. */
  const chiesti = await page.evaluate(() => window.__indirizziChiesti || []);
  expect(chiesti.length).toBe(1);
  expect(Object.keys(chiesti[0]).sort()).toEqual(["id", "lat", "lon", "type"]);
  await expect(mappa).toHaveAttribute(
    "href",
    "https://www.google.com/maps/search/?api=1&query=45.464211,9.190123",
  );
  await expect(pagina).not.toContainText("Fuori casa");
  await nienteSborda(page);
  if (process.env.DM_FOTO) {
    await pagina.locator(".dm-na-eroe").scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await pagina
      .locator(".dm-na-eroe")
      .screenshot({ path: `${process.env.DM_FOTO}/posizione-esatta-${testInfo.project.name}.png` });
  }
});
