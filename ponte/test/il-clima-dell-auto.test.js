import { test } from "node:test";
import assert from "node:assert/strict";

import { comandiDelClimaDellAuto, inizioComune } from "../plancia/src/core/il-clima-dell-auto.js";

const stato = (nome) => ({ state: "off", attributes: { friendly_name: nome } });

const STATI = {
  "sensor.kia_ev6_batteria": stato("EV6 batteria"),
  "sensor.kia_ev6_autonomia": stato("EV6 autonomia"),
  "climate.kia_ev6_clima": stato("EV6 clima"),
  "switch.kia_ev6_sbrinamento": stato("EV6 sbrinamento"),
  "button.kia_ev6_avvia_clima": stato("EV6 avvia clima"),
  "climate.salotto": stato("Condizionatore salotto"),
  "switch.lavatrice": stato("Presa lavatrice"),
  "input_boolean.ospiti": stato("Ospiti"),
};

test("il clima dell'auto: solo le entita' della vettura, non quelle della casa", () => {
  const voci = comandiDelClimaDellAuto({
    dellAuto: ["sensor.kia_ev6_batteria", "sensor.kia_ev6_autonomia"],
    stati: STATI,
  });
  assert.deepEqual(voci, [
    "climate.kia_ev6_clima",
    "button.kia_ev6_avvia_clima",
    "switch.kia_ev6_sbrinamento",
  ]);
});

test("il clima dell'auto: col dispositivo di Home Assistant, quello conta", () => {
  const voci = comandiDelClimaDellAuto({
    dellAuto: ["sensor.kia_ev6_batteria"],
    stati: { ...STATI, "switch.ev_riscalda": stato("Riscalda abitacolo") },
    di: {
      "sensor.kia_ev6_batteria": "auto",
      "switch.ev_riscalda": "auto",
      "climate.kia_ev6_clima": "altro",
      "switch.lavatrice": "casa",
    },
  });
  assert.deepEqual(voci, ["switch.ev_riscalda"]);
});

test("il clima dell'auto: prima i comandi mappati, e la scelta del viaggio resta", () => {
  const voci = comandiDelClimaDellAuto({
    dellAuto: ["sensor.kia_ev6_batteria", "sensor.kia_ev6_autonomia"],
    comandi: ["switch.kia_ev6_sbrinamento", "sensor.kia_ev6_batteria", "switch.non_ce"],
    stati: STATI,
    scelta: "climate.salotto",
  });
  assert.equal(voci[0], "switch.kia_ev6_sbrinamento");
  assert.ok(!voci.includes("sensor.kia_ev6_batteria"), "un sensore non accende il clima");
  assert.ok(!voci.includes("switch.non_ce"));
  assert.equal(voci.at(-1), "climate.salotto");
  assert.ok(!voci.includes("switch.lavatrice"));
});

test("il clima dell'auto: senza auto, niente della casa", () => {
  assert.deepEqual(comandiDelClimaDellAuto({ stati: STATI }), []);
});

test("l'inizio comune dei nomi, tagliato a «_»", () => {
  assert.equal(inizioComune(["sensor.kia_ev6_batteria", "sensor.kia_ev6_autonomia"]), "kia_ev6_");
  assert.equal(inizioComune(["sensor.kia_ev6_batteria"]), "kia_ev6_");
  assert.equal(inizioComune(["sensor.ev_a", "sensor.xy_b"]), "");
  assert.equal(inizioComune([]), "");
});
