/* «Ho aggiunto qualche entità e sulla plancia principale non riesco a
 * metterla dentro le stanze. Ho fatto l'autorilevamento e non me le vede.»
 *
 * Su una plancia già configurata l'autorilevamento non tocca luci, stanze,
 * clima e telecamere, e le entità aggiunte dopo non arrivavano in nessuna
 * stanza. Adesso le trova: solo quelle nuove, solo se la loro area di Home
 * Assistant ha il nome di una stanza della plancia, e solo se chi guarda il
 * riepilogo lo sceglie (la casella nasce spenta). */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  entitaNuoveNelleStanze,
  nascosteDaiRegistri,
  vaNellaStanza,
} from "../src/core/entita-nuove-nelle-stanze.js";

const stato = (device_class = "") => ({ state: "on", attributes: device_class ? { device_class } : {} });

const STANZE = [
  { id: "r-cucina", name: "Cucina", icon: "🍳" },
  { id: "r-salone", name: "Salone" },
  { name: "Studio" },
  { id: "r-bagno-1", name: "Bagno" },
  { id: "r-bagno-2", name: "Bagno" },
];

const STATI = {
  "light.cucina_nuova": stato(),
  "switch.macchina_caffe": stato(),
  "light.salone_gia_messa": stato(),
  "sensor.salone_temperatura": stato("temperature"),
  "sensor.salone_batteria": stato("battery"),
  "cover.studio": stato(),
  "light.bagno": stato(),
  "light.garage": stato(),
  "switch.nascosto": stato(),
};

const AREE = new Map([
  ["light.cucina_nuova", "Cucina"],
  ["switch.macchina_caffe", "cucina "],
  ["light.salone_gia_messa", "Salone"],
  ["sensor.salone_temperatura", "Salone"],
  ["sensor.salone_batteria", "Salone"],
  ["cover.studio", "Studio"],
  ["light.bagno", "Bagno"],
  ["light.garage", "Garage"],
  ["switch.nascosto", "Cucina"],
  ["light.che_non_esiste_piu", "Cucina"],
]);

test("le entità nuove vanno nella stanza che ha il nome della loro area", () => {
  const trovate = entitaNuoveNelleStanze({
    aree: AREE,
    stati: STATI,
    stanze: STANZE,
    giaMesse: new Set(["light.salone_gia_messa"]),
    nascoste: new Set(["switch.nascosto"]),
  });
  assert.deepEqual(
    trovate.map(({ entity, room }) => [entity, room]),
    [
      ["light.cucina_nuova", "r-cucina"],
      ["switch.macchina_caffe", "r-cucina"],
      ["sensor.salone_temperatura", "r-salone"],
      /* Una stanza senza id si scrive col nome, come fa la tendina. */
      ["cover.studio", "Studio"],
    ],
  );
});

test("restano fuori: già messe, nascoste, sparite, di servizio, senza stanza, stanze col nome ripetuto", () => {
  const trovate = new Set(
    entitaNuoveNelleStanze({ aree: AREE, stati: STATI, stanze: STANZE, giaMesse: new Set(["light.salone_gia_messa"]), nascoste: new Set(["switch.nascosto"]) }).map(
      (voce) => voce.entity,
    ),
  );
  for (const fuori of ["light.salone_gia_messa", "switch.nascosto", "light.che_non_esiste_piu", "sensor.salone_batteria", "light.garage", "light.bagno"])
    assert.equal(trovate.has(fuori), false, fuori);
});

test("che cosa va in una stanza, e cosa Home Assistant tiene da parte", () => {
  assert.equal(vaNellaStanza("light.x", stato()), true);
  assert.equal(vaNellaStanza("binary_sensor.porta", stato("door")), true);
  assert.equal(vaNellaStanza("sensor.segnale", stato("signal_strength")), false);
  assert.equal(vaNellaStanza("update.firmware", stato()), false);
  const nascoste = nascosteDaiRegistri({
    ents: [
      { entity_id: "switch.a", hidden_by: "user" },
      { entity_id: "switch.b", disabled_by: "integration" },
      { entity_id: "sensor.c", entity_category: "diagnostic" },
      { entity_id: "light.d" },
    ],
  });
  assert.deepEqual([...nascoste].sort(), ["sensor.c", "switch.a", "switch.b"]);
});

test("nel riepilogo la casella nasce spenta, e si scrive solo se accesa, senza togliere niente", () => {
  const sorgente = readFileSync(new URL("../src/sections/entity-autodetect-section.js", import.meta.url), "utf8");
  assert.match(sorgente, /proposta\.nelleStanzeScelte = false;/);
  assert.match(sorgente, /if \(proposal\.nelleStanzeScelte && proposal\.nelleStanze\?\.length\)/);
  assert.match(sorgente, /if \(!clean\(nuova\[voce\.entity\]\)\) nuova\[voce\.entity\] = voce\.room;/);
});
