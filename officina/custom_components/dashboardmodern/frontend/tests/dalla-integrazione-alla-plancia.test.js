import assert from "node:assert/strict";
import test from "node:test";
import {
  GENERI,
  comeEAndata,
  giaMessaAMano,
  ilPiano,
} from "../src/core/dalla-integrazione-alla-plancia.js";
import { nomeDellaSezione } from "../src/core/lelenco-delle-sezioni.js";

/* Una voce in breve: `[id, nome, area, { entità: [stato, attributi, altro] }]`. */
function casaCon(dispositivi, altro = {}) {
  const states = {};
  const entita = [];
  for (const [id, , , sue] of dispositivi)
    for (const [entity_id, [state, attributes = {}, campi = {}]] of Object.entries(sue)) {
      states[entity_id] = { entity_id, state, attributes };
      entita.push({
        entity_id,
        device_id: id,
        platform: "prova",
        name: "",
        device_class: attributes.device_class || "",
        category: "",
        disabled: false,
        hidden: false,
        ...campi,
      });
    }
  return ilPiano({
    dispositivi: dispositivi
      .filter(([id]) => id)
      .map(([id, name, area]) => ({ id, name, area, integration: "prova" })),
    entita,
    integrazione: { domain: "prova", name: "Prova" },
    states,
    adesso: 1,
    ...altro,
  });
}
const generi = (piano) => piano.righe.map((r) => r.posti.map((p) => p.genere).join("+"));
const W = { device_class: "power", unit_of_measurement: "W" };

test("ogni cosa al suo posto, e quello che non si riconosce resta da scegliere", () => {
  const piano = casaCon(
    [
      ["a", "Lampada", "Sala", { "light.a": ["on"] }],
      ["b", "Presa", "", { "switch.b": ["on"], "sensor.b": ["3", W] }],
      ["c", "Lavatrice", "", { "switch.c": ["on"], "sensor.c_power": ["3", W] }],
      ["d", "Testina", "Sala", { "climate.d": ["heat", { hvac_modes: ["off", "heat"] }] }],
      ["e", "Portone", "", { "lock.e": ["locked"] }],
      ["f", "Basculante", "", { "cover.f": ["closed", { device_class: "garage" }] }],
      ["g", "Cosa", "", { "sensor.g": ["boh"] }],
      ["h", "Ponte", "", { "update.h": ["off", {}, { category: "config" }] }],
    ],
    { famiglia: "luci", casa: { cd_stanze: [{ id: "room-sala", name: "Sala" }] } },
  );
  assert.deepEqual(generi(piano), [
    "luce",
    "presa",
    "elettrodomestico",
    "clima",
    "apertura",
    "apertura",
    "",
    "",
  ]);
  assert.deepEqual(comeEAndata(piano.righe), { messi: 6, nuovi: 6, daScegliere: 1, muti: 1 });
  assert.equal(piano.scritture.cd_luci_rooms["light.a"], "room-sala");
  assert.deepEqual(piano.scritture.cd_clima_units, [
    { name: "Sala", entity: "climate.d", type: "termo" },
  ]);
  assert.equal(piano.scritture.cd_appliances[0].icon, "lavatrice");
  assert.equal(piano.scritture.cd_security_doors.length, 2);
});

test("quello che c'è già non si tocca e non si raddoppia", () => {
  const dispositivi = [
    ["a", "Lampada", "Sala", { "light.a": ["on"] }],
    ["b", "Robottino", "", { "vacuum.b": ["docked"] }],
    ["c", "Lavatrice", "", { "sensor.c_power": ["3", W] }],
  ];
  const prima = casaCon(dispositivi, { famiglia: "elettrodomestici" });
  const casa = { ...prima.scritture, cd_luci: { "light.a": "Il mio nome" } };
  const dopo = casaCon(dispositivi, { famiglia: "elettrodomestici", casa });
  assert.deepEqual(dopo.scritture, {});
  assert.deepEqual(comeEAndata(dopo.righe), { messi: 3, nuovi: 0, daScegliere: 0, muti: 0 });
});

test("una sonda sta addosso alla sua stanza, e se la stanza manca nasce", () => {
  const sonda = [
    [
      "s",
      "Sonda",
      "Bagno",
      {
        "sensor.t": ["20", { device_class: "temperature" }],
        "sensor.h": ["50", { device_class: "humidity" }],
      },
    ],
  ];
  const piano = casaCon(sonda, {
    famiglia: "luci",
    casa: { cd_stanze: [{ id: "room-sala", name: "Sala" }] },
  });
  const [, bagno] = piano.scritture.cd_stanze;
  assert.deepEqual([bagno.name, bagno.temp, bagno.hum], ["Bagno", "sensor.t", "sensor.h"]);
  /* Il termometro dentro un server non è quello della stanza. */
  assert.deepEqual(generi(casaCon(sonda, { famiglia: "rete" })), [""]);
});

test("una plancia senza stanze le prende dalle aree; una che le ha non ne riceve altre", () => {
  const luce = [["a", "Lampada", "Studio", { "light.a": ["on"] }]];
  assert.equal(casaCon(luce).scritture.cd_stanze[0].name, "Studio");
  const con = casaCon(luce, { casa: { cd_stanze: [{ id: "room-sala", name: "Sala" }] } });
  assert.equal(con.scritture.cd_stanze, undefined);
});

test("porte e movimento si leggono da sé, e si scrivono solo dove l'elenco è dichiarato", () => {
  const porta = [["p", "Porta", "", { "binary_sensor.p": ["off", { device_class: "door" }] }]];
  const libera = casaCon(porta, { famiglia: "luci" });
  assert.deepEqual(generi(libera), ["varco"]);
  assert.deepEqual(libera.scritture, {});
  const dichiarata = casaCon(porta, {
    famiglia: "luci",
    casa: { cd_varchi: { righe: [{ entity: "binary_sensor.altra", name: "Altra" }] } },
  });
  assert.deepEqual(
    dichiarata.scritture.cd_varchi.righe.map((r) => r.entity),
    ["binary_sensor.altra", "binary_sensor.p"],
  );
});

test("di una telecamera si mette un flusso solo, quello grande", () => {
  const piano = casaCon([
    ["c", "Giardino", "", { "camera.giardino_sub": ["idle"], "camera.giardino_main": ["idle"] }],
  ]);
  assert.deepEqual(
    piano.scritture.cd_cameras.map((c) => c.entity),
    ["camera.giardino_main"],
  );
});

test("antifurto, auto e colonnina passano dalla loro sezione", () => {
  const centrale = casaCon([["z", "Centrale", "", { "alarm_control_panel.z": ["disarmed"] }]], {
    famiglia: "antifurto",
  });
  assert.equal(centrale.daFare[0].cosa, "antifurto");
  assert.equal(centrale.daFare[0].entita, "alarm_control_panel.z");
  const auto = casaCon(
    [
      [
        "v",
        "Auto",
        "",
        { "sensor.auto_soc": ["60", { device_class: "battery", unit_of_measurement: "%" }] },
      ],
    ],
    { famiglia: "auto" },
  );
  assert.deepEqual(
    auto.daFare.map((d) => d.cosa),
    ["auto"],
  );
  assert.deepEqual(auto.scritture, {});
});

test("l'inverter conta le caselle dell'Energia riconosciute; l'UPS riempie le sue", () => {
  const inverter = casaCon([["i", "Inverter", "", { "sensor.fv": ["100", W] }]], {
    famiglia: "energia",
    energia: [{ ref: "dm.energy_potenza_fotovoltaico", id: "sensor.fv" }],
  });
  assert.deepEqual(generi(inverter), ["energia"]);
  const ups = casaCon(
    [
      [
        "u",
        "UPS",
        "",
        {
          "sensor.ups_battery_charge": ["100", { unit_of_measurement: "%" }],
          "sensor.ups_load": ["12", { unit_of_measurement: "%" }],
          "sensor.ups_status": ["OL"],
        },
      ],
    ],
    { famiglia: "rete", integrazione: { domain: "nut", name: "NUT" } },
  );
  const [gruppo] = ups.scritture.cd_ups;
  assert.deepEqual(
    [gruppo.batteria, gruppo.carico, gruppo.stato],
    ["sensor.ups_battery_charge", "sensor.ups_load", "sensor.ups_status"],
  );
});

test("quello messo a mano da «Scegli dove» si ritrova; ogni genere ha un posto col suo nome", () => {
  const messa = giaMessaAMano([{ entity: "sensor.g" }], {
    cd_entita_mie: [{ entity: "sensor.g" }],
  });
  assert.equal(messa.genere, "tua");
  assert.equal(giaMessaAMano([{ entity: "sensor.g" }], { cd_luci: { "sensor.ga": "x" } }), null);
  for (const [nome, uno] of Object.entries(GENERI)) {
    assert.ok(uno.scheda, nome);
    if (uno.sezione) assert.ok(nomeDellaSezione(uno.sezione), nome);
  }
});
