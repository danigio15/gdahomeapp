/* «Integrazioni», la prima pagina del Config.
 *
 * «Struttura anche le integrazioni per inverter, elettrodomestici, per tutto.»
 * Qui una casa finta che risponde come Home Assistant, coi suoi gruppi di
 * marche dentro marche, e il ponte che le mette per famiglia. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { COMANDI_COLLEGA, Collega } from "../src/collega.js";
import { Commissioni } from "../src/commissioni.js";
import { Integrazioni } from "../src/integrazioni.js";
import { centraleAntifurto, integrazioneGdaauto } from "../src/centrale-tecnoalarm.js";
import {
  ALTRO,
  FAMIGLIE,
  NOSTRE,
  ORDINE,
  SERVIZI,
  famigliaDelDominio,
  tutteLeIntegrazioni,
} from "../src/famiglie-delle-integrazioni.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const VOCE_INVERTER = "01JAB3C4D5E6F7G8H9J0K1M2N3";
const VOCE_NOSTRA = "0f1e2d3c4b5a69788796a5b4c3d2e1f0";
const cosa = (name, iot_class = "local_polling", altro = {}) => ({
  name,
  iot_class,
  integration_type: "hub",
  config_flow: true,
  ...altro,
});
const DESCRIZIONI = {
  core: {
    integration: {
      inverter_finto: cosa("Inverter finto"),
      solax: cosa("SolaX Power"),
      philips: { name: "Philips", integrations: { hue: cosa("Philips Hue", "local_push") } },
      bosch: {
        name: "Bosch",
        integrations: { home_connect: cosa("Home Connect", "cloud_push") },
      },
      siemens: { name: "Siemens", integration_type: "virtual", supported_by: "home_connect" },
      solo_yaml: cosa("Solo YAML", "local_polling", { config_flow: false }),
      met: cosa("Meteo", "cloud_polling", { integration_type: "service" }),
    },
    helper: { group: cosa("Gruppo") },
  },
  custom: { integration: { huawei_solar: cosa("Huawei Solar") }, helper: {} },
};

function unaCasa() {
  const chieste = [];
  const chiamate = [];
  return {
    chieste,
    chiamate,
    async chiedi(c) {
      chieste.push(c);
      if (c.type === "integration/descriptions") return structuredClone(DESCRIZIONI);
      if (c.type === "config_entries/get")
        return [
          { entry_id: VOCE_INVERTER, domain: "solax", title: "Tetto", state: "setup_retry" },
          { entry_id: VOCE_NOSTRA, domain: "gdahome_antifurto", title: "Casa", state: "loaded" },
          { entry_id: "aaaabbbbcccc", domain: "group", title: "Luci giorno", state: "loaded" },
        ];
      if (c.type === "config_entries/flow/progress")
        return [
          { flow_id: "f_trovata01", handler: "hue", context: { source: "zeroconf" } },
          {
            flow_id: "f_ripara001",
            handler: "gdahome_antifurto",
            context: { source: "reauth", entry_id: VOCE_NOSTRA },
          },
        ];
      if (c.type === "manifest/get") throw new Error("Integration not found");
      if (c.type === "frontend/get_translations") return { resources: {} };
      return [];
    },
    async api(metodo, percorso, corpo) {
      chiamate.push({ metodo, percorso, corpo });
      if (metodo === "DELETE") return {};
      if (/reload$/.test(percorso)) return { require_restart: false };
      if (metodo === "POST" && /flow$/.test(percorso))
        return { type: "form", flow_id: "f_nuova0001", handler: corpo.handler, step_id: "user" };
      if (metodo === "GET")
        return { type: "form", flow_id: percorso.split("/").pop(), step_id: "user" };
      return { type: "create_entry", flow_id: "f_nuova0001", result: { entry_id: "x" } };
    },
  };
}

function unCollega({ premium = true } = {}) {
  const casa = unaCasa();
  const licenze = { attive: true, premium };
  const integrazioni = new Integrazioni({ casa, licenze });
  const dove = (d) => ({ sorgente: join(QUI, "..", "integrazioni", d), destinazione: "/non/c-e" });
  const nostre = {
    antifurto: centraleAntifurto({ casa, ...dove("gdahome_antifurto") }),
    gdaauto: integrazioneGdaauto({ casa, ...dove("gdaauto") }),
  };
  return { casa, collega: new Collega({ casa, integrazioni, nostre }) };
}
const chiedi = (collega, tipo, altro = {}) =>
  collega.rispondi({ id: 1, type: `ponte/collega/${tipo}`, ...altro });

test("ogni dominio sta in una famiglia sola, e le famiglie hanno tutte un posto", () => {
  const visti = new Map();
  for (const f of FAMIGLIE)
    for (const d of f.domini) {
      assert.match(d, /^[a-z0-9_]+$/);
      assert.ok(!visti.has(d), `${d}: ${visti.get(d)} e ${f.chiave}`);
      visti.set(d, f.chiave);
    }
  assert.deepEqual(ORDINE.slice(-2), [ALTRO, SERVIZI]);
  for (const una of NOSTRE) assert.ok(ORDINE.includes(una.famiglia));
  assert.equal(famigliaDelDominio("solax"), "energia");
  assert.equal(famigliaDelDominio("home_connect"), "elettrodomestici");
  assert.equal(famigliaDelDominio("gdahome_antifurto"), "antifurto");
  assert.equal(famigliaDelDominio("mai_vista"), ALTRO);
  assert.equal(famigliaDelDominio("mai_vista", "service"), SERVIZI);
  /* Le marche dei veicoli le dice la nostra integrazione. */
  assert.equal(famigliaDelDominio("marca_connect", "", ["marca"]), "auto");
  assert.equal(famigliaDelDominio("marcata", "", ["marca"]), ALTRO);
});

test("si vedono anche le marche dentro un'altra marca, e i nomi che rimandano a un'altra", () => {
  const tutte = tutteLeIntegrazioni(DESCRIZIONI);
  const per = (d) => tutte.find((i) => i.dominio === d && !i.alias);
  assert.equal(per("hue").marca, "Philips");
  assert.equal(per("home_connect").via, "internet");
  assert.equal(per("huawei_solar").personalizzata, true);
  assert.equal(per("solo_yaml"), undefined);
  const siemens = tutte.find((i) => i.alias === "siemens");
  assert.equal(siemens.dominio, "home_connect");
  assert.equal(siemens.con, "Home Connect");
});

test("lo stato: ogni cosa collegata nella sua famiglia, gli aiutanti no", async () => {
  const { collega } = unCollega();
  const r = (await chiedi(collega, "stato")).result;
  assert.deepEqual(
    r.voci.map((v) => [v.dominio, v.famiglia, v.nostra, v.stato]),
    [
      ["solax", "energia", false, "non-risponde"],
      ["gdahome_antifurto", "antifurto", true, "ok"],
    ],
  );
  assert.equal(r.trovate[0].famiglia, "luci");
  assert.equal(r.riparazioni[0].nostra, true);
  assert.equal(r.premium, true);
  assert.equal(r.famiglie.find((f) => f.chiave === "energia").marche, 2);

  const antifurto = r.nostre.find((n) => n.chiave === "antifurto");
  assert.equal(antifurto.portata, true);
  assert.equal(antifurto.installata, false);
  const elmax = antifurto.marche.find((m) => m.id === "elmax");
  assert.deepEqual(elmax, { id: "elmax", nome: "Elmax", via: "casa", prova: true });
  assert.equal(antifurto.marche.find((m) => m.id === "ajax").via, "internet");
  const auto = r.nostre.find((n) => n.chiave === "gdaauto");
  assert.ok(auto.marche.length > 40);
  assert.ok(!auto.marche.some((m) => m.id === "altro"));
});

test("il catalogo: tutte le marche con la loro famiglia, e Home Assistant si chiede una volta", async () => {
  const { casa, collega } = unCollega();
  const { marche } = (await chiedi(collega, "catalogo")).result;
  await chiedi(collega, "catalogo");
  assert.equal(casa.chieste.filter((c) => c.type === "integration/descriptions").length, 1);
  assert.equal(marche.find((m) => m.nome === "Siemens").famiglia, "elettrodomestici");
  assert.equal(marche.find((m) => m.dominio === "met").famiglia, SERVIZI);
});

test("collegare: la procedura di Home Assistant, dall'inizio alla fine", async () => {
  const { casa, collega } = unCollega();
  const prima = (await chiedi(collega, "avvia", { handler: "solax" })).result;
  assert.equal(prima.flow_id, "f_nuova0001");
  const fine = await chiedi(collega, "passo", { flow_id: prima.flow_id, dati: { host: "x" } });
  assert.equal(fine.result.tipo, "create_entry");
  /* Finita: non si riusa. */
  assert.equal(
    (await chiedi(collega, "passo", { flow_id: prima.flow_id })).error.code,
    "not_found",
  );
  assert.equal((await chiedi(collega, "avvia", { handler: "mai_vista" })).error.code, "not_found");
  /* Le nostre hanno la loro porta. */
  assert.equal(
    (await chiedi(collega, "avvia", { handler: "gdahome_antifurto" })).error.code,
    "not_found",
  );
  assert.equal(
    (await chiedi(collega, "leggi", { flow_id: "f_daltrove1" })).error.code,
    "not_found",
  );
  assert.ok(casa.chiamate.length >= 2);
});

test("senza Premium si guarda e si cerca; le nostre restano libere", async () => {
  const { casa, collega } = unCollega({ premium: false });
  assert.equal((await chiedi(collega, "stato")).result.premium, false);
  assert.ok((await chiedi(collega, "catalogo")).result.marche.length);
  for (const [tipo, altro] of [
    ["avvia", { handler: "solax" }],
    ["avvia", { handler: VOCE_INVERTER, genere: "opzioni" }],
    ["ricarica", { voce: VOCE_INVERTER }],
    ["elimina", { voce: VOCE_INVERTER, conferma: true }],
    ["leggi", { flow_id: "f_trovata01" }],
  ])
    assert.equal((await chiedi(collega, tipo, altro)).error.code, "premium-richiesto", tipo);
  assert.equal(casa.chiamate.length, 0);
  /* Una nostra si ricarica, si ripara e si toglie. */
  assert.equal((await chiedi(collega, "ricarica", { voce: VOCE_NOSTRA })).success, true);
  assert.equal((await chiedi(collega, "leggi", { flow_id: "f_ripara001" })).success, true);
  assert.equal(
    (await chiedi(collega, "elimina", { voce: VOCE_NOSTRA })).error.code,
    "invalid_format",
  );
  assert.equal(
    (await chiedi(collega, "elimina", { voce: VOCE_NOSTRA, conferma: true })).success,
    true,
  );
});

test("solo chi amministra, mai un ospite — anche dalla plancia dentro Home Assistant", async () => {
  const commissioni = new Commissioni({ casa: unaCasa() });
  const chiedi = (type, chi) => commissioni.rispondi({ id: 1, type }, { chiChiede: "u1", ...chi });
  const capo = { puoAmministrare: true, dalTelefono: false };
  assert.equal((await chiedi("ponte/collega/stato", capo)).error.code, "unknown_command");
  const passate = [];
  commissioni.collega = { rispondi: async (d) => passate.push(d.type) && { success: true } };
  for (const type of COMANDI_COLLEGA) {
    const senza = await chiedi(type, { puoAmministrare: false });
    assert.equal(senza.error.code, "unauthorized", type);
    const ospite = await chiedi(type, { ...capo, ospite: { nome: "Zio" } });
    assert.equal(ospite.error.code, "unauthorized", type);
  }
  await chiedi("ponte/collega/stato", capo);
  assert.deepEqual(passate, ["ponte/collega/stato"]);
});

test("cosa ha portato una voce: i suoi dispositivi, riletti adesso, e le entita' sciolte", async () => {
  const { casa, collega } = unCollega({ premium: false });
  let giri = 0;
  const prima = casa.chiedi;
  casa.chiedi = async (c) => {
    if (c.type === "config/device_registry/list") {
      giri += 1;
      return [
        { id: "d1", name: "Inverter", area_id: "a1", config_entries: [VOCE_INVERTER] },
        { id: "d2", name: "Lampada", config_entries: ["altra"] },
        { id: "d3", name: "Senza entita'", config_entries: [VOCE_INVERTER] },
      ];
    }
    if (c.type === "config/entity_registry/list")
      return [
        {
          entity_id: "sensor.inverter_potenza",
          device_id: "d1",
          platform: "solax",
          config_entry_id: VOCE_INVERTER,
          original_name: "Potenza",
        },
        { entity_id: "light.lampada", device_id: "d2", platform: "hue", config_entry_id: "altra" },
        { entity_id: "sensor.sciolta", platform: "solax", config_entry_id: VOCE_INVERTER },
      ];
    if (c.type === "config/area_registry/list") return [{ area_id: "a1", name: "Garage" }];
    if (c.type === "get_states")
      return [
        {
          entity_id: "sensor.inverter_potenza",
          state: "1200",
          attributes: { device_class: "power", unit_of_measurement: "W" },
        },
      ];
    return prima(c);
  };
  const r = await chiedi(collega, "dispositivi", { voce: VOCE_INVERTER });
  assert.equal(r.success, true, JSON.stringify(r.error));
  const { result } = r;
  assert.equal(result.dominio, "solax");
  assert.equal(result.famiglia, "energia");
  assert.deepEqual(
    result.dispositivi.map((d) => [d.id, d.area, d.integration]),
    [["d1", "Garage", "solax"]],
  );
  assert.deepEqual(
    result.entita.map((e) => [e.entity_id, e.device_id, e.device_class, e.unit]),
    [["sensor.inverter_potenza", "d1", "power", "W"]],
  );
  assert.deepEqual(
    result.sciolte.map((e) => e.entity_id),
    ["sensor.sciolta"],
  );
  /* Mai i registri di prima: la voce e' nata adesso. */
  await chiedi(collega, "dispositivi", { voce: VOCE_INVERTER });
  assert.equal(giri, 2);
  assert.equal(
    (await chiedi(collega, "dispositivi", { voce: "non-c-e-0001" })).error.code,
    "not_found",
  );
  assert.equal((await chiedi(collega, "dispositivi", {})).error.code, "invalid_format");
});
