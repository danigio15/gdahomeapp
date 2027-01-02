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
};

export async function apriIlConfig(page, testInfo, { casa = CASA, tema = "", senza = "" } = {}) {
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(
    ({ casa, tema, senza }) => {
      if (tema) localStorage.setItem("cd_theme", tema);
      const qui = { comandi: [], ...structuredClone(casa) };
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
          return modulo(m.flow_id || "f_nuova0001", m.handler, marca?.nome || "Collega");
        }
        if (cosa === "passo")
          return { flow_id: m.flow_id, tipo: "create_entry", titolo: "Appena collegata" };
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
            if (message.type === "get_states") result = [];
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
  await page.evaluate(() => window.apriConfigEntita?.());
  await expect(page.locator('.dm-cn-area[data-dm-cn-area="integrazioni"]')).toBeVisible({
    timeout: 20_000,
  });
}
