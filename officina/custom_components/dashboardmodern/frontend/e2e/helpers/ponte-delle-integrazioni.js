/* Un ponte finto che risponde a «Integrazioni» (`ponte/collega/*`) come quello
 * vero (`ponte/src/collega.js`): una casa con qualche cosa collegata, le nostre
 * integrazioni e un pezzo del catalogo. Quello che gli si chiede resta in
 * `globalThis.__CASA__.comandi`. */
import { expect } from "@playwright/test";
import { bootNamespacedDashboard } from "./namespaced-dashboard.js";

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

const voce = (id, dominio, famiglia, titolo, integrazione, altro = {}) => ({
  id,
  dominio,
  famiglia,
  titolo,
  integrazione,
  stato: "ok",
  nostra: false,
  opzioni: true,
  ricaricabile: true,
  disattivata: false,
  dispositivi: 1,
  entita: 8,
  ...altro,
});

const marca = (dominio, nome, famiglia, via = "casa", altro = {}) => ({
  dominio,
  nome,
  famiglia,
  via,
  ...altro,
});

/* Quello che una voce porta, scritto corto: un dispositivo con le sue entità,
 * e per ognuna lo stato che Home Assistant direbbe. */
const COSE = [];
const porta = (dominio, nome, famiglia, dispositivi) => ({
  dominio,
  titolo: nome,
  stato: "ok",
  famiglia,
  integrazione: { domain: dominio, name: nome, custom: false },
  dispositivi: dispositivi.map(([id, name, area, model]) => ({
    id,
    name,
    area,
    manufacturer: "Prova",
    model,
    integration: dominio,
    integrations: [dominio],
    disabled: false,
  })),
  entita: dispositivi.flatMap(([id, , , , entita]) =>
    entita.map(([entity_id, name, state, attributes = {}, altro = {}]) => {
      COSE.push({
        entity_id,
        state,
        attributes: { friendly_name: name, ...attributes },
        last_changed: "2027-01-01T10:00:00Z",
        last_updated: "2027-01-01T10:00:00Z",
      });
      return {
        entity_id,
        device_id: id,
        platform: dominio,
        name,
        translation_key: "",
        device_class: attributes.device_class || "",
        unit: attributes.unit_of_measurement || "",
        state_class: attributes.state_class || "",
        category: "",
        disabled: false,
        hidden: false,
        ...altro,
      };
    }),
  ),
  sciolte: [],
});
const misura = (device_class, unit_of_measurement, state_class = "measurement") => ({
  device_class,
  unit_of_measurement,
  state_class,
});
const conta = (unita = "kWh") => misura("energy", unita, "total_increasing");

/* Cosa arriva collegando una marca: per dominio. */
export const PORTATI = {
  luci_finte: porta("luci_finte", "Ponte luci", "luci", [
    [
      "d_lampada",
      "Piantana",
      "Salotto",
      "Lampada",
      [["light.piantana", "Piantana", "on", { brightness: 180 }]],
    ],
    [
      "d_presa",
      "Presa TV",
      "Salotto",
      "Presa",
      [
        ["switch.presa_tv", "Presa TV", "on", { device_class: "outlet" }],
        ["sensor.presa_tv_potenza", "Presa TV potenza", "42", misura("power", "W")],
      ],
    ],
    [
      "d_lavatrice",
      "Lavatrice",
      "Bagno",
      "Presa",
      [
        ["switch.lavatrice", "Lavatrice", "on", { device_class: "outlet" }],
        ["sensor.lavatrice_power", "Lavatrice power", "3", misura("power", "W")],
        ["sensor.lavatrice_energy", "Lavatrice energy", "120", conta()],
      ],
    ],
    [
      "d_tenda",
      "Tenda studio",
      "Studio",
      "Motore",
      [["cover.tenda_studio", "Tenda studio", "open", { device_class: "curtain" }]],
    ],
    [
      "d_sonda",
      "Sonda bagno",
      "Bagno",
      "Sonda",
      [
        ["sensor.sonda_bagno_t", "Sonda bagno temperatura", "21.4", misura("temperature", "°C")],
        ["sensor.sonda_bagno_h", "Sonda bagno umidità", "56", misura("humidity", "%")],
        [
          "sensor.sonda_bagno_b",
          "Sonda bagno batteria",
          "90",
          misura("battery", "%"),
          { category: "diagnostic" },
        ],
      ],
    ],
    [
      "d_porta",
      "Porta d'ingresso",
      "",
      "Contatto",
      [["binary_sensor.porta_ingresso", "Porta d'ingresso", "off", { device_class: "door" }]],
    ],
    [
      "d_bottone",
      "Manopola",
      "",
      "Manopola",
      [["sensor.manopola_azione", "Manopola azione", "ferma"]],
    ],
    [
      "d_ponte",
      "Ponte",
      "",
      "Ponte",
      [["update.ponte", "Ponte", "off", {}, { category: "config" }]],
    ],
  ]),
  sirena: porta("sirena", "Centrale di casa", "antifurto", [
    [
      "d_centrale",
      "Centrale di casa",
      "",
      "Centrale",
      [
        ["alarm_control_panel.casa", "Centrale di casa", "disarmed"],
        ["binary_sensor.zona_ingresso", "Zona ingresso", "off", { device_class: "door" }],
      ],
    ],
  ]),
  gdaauto: porta("gdaauto", "Auto di prova", "auto", [
    [
      "d_auto",
      "Auto di prova",
      "",
      "Berlina",
      [
        [
          "sensor.auto_di_prova_batteria",
          "Batteria",
          "64",
          misura("battery", "%"),
          { translation_key: "batteria" },
        ],
        [
          "sensor.auto_di_prova_autonomia",
          "Autonomia",
          "310",
          misura("distance", "km"),
          { translation_key: "autonomia" },
        ],
      ],
    ],
  ]),
  sole: porta("sole", "Inverter tetto", "energia", [
    [
      "d_inverter",
      "Inverter tetto",
      "",
      "Inverter",
      [
        ["sensor.potenza_fotovoltaico", "Potenza fotovoltaico", "2400", misura("power", "W")],
        ["sensor.produzione_solare_oggi", "Produzione solare oggi", "11.2", conta()],
        ["sensor.produzione_solare_mese", "Produzione solare mese", "143", conta()],
        ["sensor.stato_carica_batteria", "Stato carica batteria", "78", misura("battery", "%")],
        ["sensor.potenza_batteria", "Potenza batteria", "-600", misura("power", "W")],
      ],
    ],
  ]),
};

export const CASA = {
  stato: {
    premium: true,
    famiglie: [
      { chiave: "auto", marche: 0 },
      { chiave: "antifurto", marche: 1 },
      { chiave: "energia", marche: 2 },
      { chiave: "elettrodomestici", marche: 2 },
      { chiave: "luci", marche: 1 },
      { chiave: "servizi", marche: 1 },
    ],
    nostre: [
      {
        chiave: "gdaauto",
        famiglia: "auto",
        nome: "GdAAuto",
        dominio: "gdaauto",
        portata: true,
        versione: "0.9.0",
        marche: [
          { id: "marca_di_prova", nome: "Marca di prova", via: "", prova: false },
          { id: "moto_di_prova", nome: "Moto di prova", via: "", prova: false },
        ],
        installata: true,
        nostra: true,
        siPrende: true,
        caricata: true,
        serveRiavvio: false,
      },
      {
        chiave: "antifurto",
        famiglia: "antifurto",
        nome: "GdAHome Antifurto",
        dominio: "gdahome_antifurto",
        portata: true,
        versione: "0.3.0",
        marche: [
          { id: "centrale_uno", nome: "Centrale Uno", via: "casa", prova: false },
          { id: "centrale_due", nome: "Centrale Due", via: "internet", prova: true },
        ],
        installata: false,
        nostra: false,
        siPrende: true,
        caricata: false,
        serveRiavvio: false,
      },
    ],
    voci: [
      voce("e_auto000001", "gdaauto", "auto", "Auto di casa", "GdAAuto", { nostra: true }),
      voce("e_solare0001", "sole", "energia", "Inverter tetto", "Inverter Sole"),
      voce("e_lava000001", "lava", "elettrodomestici", "Cucina", "Lava e Asciuga", {
        stato: "non-risponde",
        perche: "Nessuna risposta dal dispositivo",
      }),
      voce("e_meteo00001", "meteo", "servizi", "Casa", "Meteo"),
    ],
    trovate: [
      {
        flow_id: "f_trovata01",
        dominio: "luci_finte",
        integrazione: "Ponte luci",
        titolo: "Luci del salotto",
        famiglia: "luci",
        nostra: false,
      },
    ],
    riparazioni: [],
  },
  catalogo: {
    marche: [
      marca("sole", "Inverter Sole", "energia"),
      marca("vento", "Inverter Vento", "energia", "internet"),
      marca("lava", "Lava e Asciuga", "elettrodomestici", "internet"),
      marca("lava", "Lucida", "elettrodomestici", "internet", {
        alias: "lucida",
        con: "Lava e Asciuga",
      }),
      marca("sirena", "Sirena", "antifurto"),
      marca("luci_finte", "Ponte luci", "luci"),
      marca("meteo", "Meteo", "servizi", "internet"),
    ],
  },
  loghi: {},
  portati: PORTATI,
  cose: COSE,
};

export async function apriLaConfigurazione(
  page,
  testInfo,
  { casa = CASA, tema = "", senza = "" } = {},
) {
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(
    ({ casa, tema, senza }) => {
      if (tema) localStorage.setItem("cd_theme", tema);
      const qui = { comandi: [], flussi: {}, ...structuredClone(casa) };
      globalThis.__CASA__ = qui;
      const modulo = (flow_id, handler, nome) => ({
        flow_id,
        handler,
        tipo: "form",
        step_id: "user",
        errori: {},
        segnaposti: {},
        ultimo: true,
        genere: "integrazione",
        parole: {
          "step.user.title": nome,
          "step.user.data.host": "Indirizzo in rete",
          "step.user.data.marca": "Marca",
          "step.user.data.marchio_scelto": "Marca",
        },
        schema:
          handler === "gdaauto"
            ? [
                {
                  name: "marchio_scelto",
                  required: true,
                  selector: {
                    select: {
                      options: (qui.stato.nostre[0]?.marche || []).map((m) => ({
                        value: m.id,
                        label: m.nome,
                      })),
                    },
                  },
                },
              ]
            : [{ name: "host", required: true, selector: { text: {} } }],
      });
      const rispondi = (m) => {
        const [, porta, cosa] = m.type.split("/");
        if (senza) throw { code: senza, message: senza };
        if (porta === "collega" && cosa === "logo") {
          const corpo = qui.loghi?.[m.dominio];
          return corpo ? { stato: 200, tipo: "image/png", corpo } : { stato: 404 };
        }
        qui.comandi.push(m);
        if (porta === "collega" && cosa === "stato") return qui.stato;
        if (porta === "collega" && cosa === "catalogo") return qui.catalogo;
        if (cosa === "avvia" || cosa === "leggi") {
          const marca = qui.catalogo.marche.find((x) => x.dominio === m.handler);
          const flusso = m.flow_id || "f_nuova0001";
          const trovata = qui.stato.trovate.find((f) => f.flow_id === flusso);
          qui.flussi[flusso] = m.handler || trovata?.dominio;
          return modulo(flusso, m.handler, marca?.nome || "Collega");
        }
        if (cosa === "passo") {
          const dominio = qui.flussi[m.flow_id];
          const sua = qui.portati?.[dominio];
          const voce = `e_nuova_${dominio}`;
          if (sua)
            qui.stato.voci.push({
              ...qui.stato.voci[1],
              id: voce,
              dominio,
              famiglia: sua.famiglia,
              titolo: sua.titolo,
              integrazione: sua.integrazione.name,
              dispositivi: sua.dispositivi.length,
            });
          return {
            flow_id: m.flow_id,
            tipo: "create_entry",
            titolo: sua?.titolo || "Appena collegata",
            voce: sua ? voce : "",
          };
        }
        if (cosa === "dispositivi") {
          const voce = qui.stato.voci.find((v) => v.id === m.voce);
          const sua = qui.portati?.[voce?.dominio];
          if (!sua) throw { code: "not_found", message: "Questa integrazione non c'è più." };
          return { voce: m.voce, ...sua };
        }
        if (cosa === "installa") {
          const sua = qui.stato.nostre.find((n) => n.chiave === porta);
          Object.assign(sua, { installata: true, nostra: true, serveRiavvio: true });
          return sua;
        }
        if (cosa === "elimina") qui.stato.voci = qui.stato.voci.filter((v) => v.id !== m.voce);
        return { fatto: true };
      };
      class MockBridgeSocket extends EventTarget {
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
        send(raw) {
          const message = JSON.parse(raw);
          if (message.type === "auth") return;
          let result = null;
          let error = null;
          try {
            if (message.type === "get_states") result = qui.cose || [];
            else if (message.type === "frontend/get_user_data") result = { value: null };
            else if (
              /^ponte\/(collega|gdaauto|gdanav|tecnoalarm|antifurto|audio)\//.test(message.type)
            )
              result = rispondi(message);
          } catch (errore) {
            error = errore;
          }
          queueMicrotask(() =>
            this.onmessage?.({
              data: JSON.stringify(
                error
                  ? { id: message.id, type: "result", success: false, error }
                  : { id: message.id, type: "result", success: true, result },
              ),
            }),
          );
        }
        close() {}
      }
      window.WebSocket = MockBridgeSocket;
    },
    { casa, tema, senza },
  );
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60_000,
  });
  await page.evaluate(() => document.getElementById("cd-boot-overlay")?.remove());
  await page.evaluate(() => document.querySelector('[data-tab="config"]').click());
  await expect(page.locator("#dm-int-porta")).toBeVisible({ timeout: 20_000 });
}
