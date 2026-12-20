/* «Anche le finestre, che le vede porte, non riesco a rinominarle. Le
 * aggiungo su "altre letture" della stanza "ingresso" della plancia a muro, ma
 * mi mette l'entita' e non il nome.»
 *
 * Ogni lettura dell'Ingresso si tiene il suo nome e, per un contatto, se e'
 * una porta o una finestra. Vuoti, valgono quelli della scheda Varchi della
 * plancia di origine. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { lettureDellIngresso, muroPulito } from "../src/core/plancia-a-muro.js";
import { nomiETipiDeiVarchi } from "../src/core/varchi-di-casa.js";

const ingresso = (dentro) =>
  muroPulito({ pagine: [{ modello: "ingresso", ingresso: dentro }] }).pagine[0].ingresso;

test("il nome e il tipo di una lettura si salvano, solo per le letture che ci sono", () => {
  const ing = ingresso({
    letture: ["binary_sensor.contatto_1", "sensor.temperatura_ingresso"],
    nomiLetture: {
      "binary_sensor.contatto_1": "  Finestra   cucina ",
      "binary_sensor.tolta": "Non c'e' piu'",
    },
    tipiLetture: {
      "binary_sensor.contatto_1": "finestra",
      "sensor.temperatura_ingresso": "porta",
      "binary_sensor.tolta": "porta",
    },
  });
  assert.deepEqual(ing.nomiLetture, { "binary_sensor.contatto_1": "Finestra cucina" });
  /* Il tipo vale solo per un contatto. */
  assert.deepEqual(ing.tipiLetture, { "binary_sensor.contatto_1": "finestra" });
});

test("un tipo che non e' porta o finestra non si tiene", () => {
  const ing = ingresso({
    letture: ["binary_sensor.contatto_1"],
    tipiLetture: { "binary_sensor.contatto_1": "lucernario" },
  });
  assert.deepEqual(ing.tipiLetture, {});
});

test("una pagina di prima, senza nomi ne' tipi, resta com'era", () => {
  const ing = ingresso({ letture: ["binary_sensor.contatto_1"] });
  assert.deepEqual(ing.nomiLetture, {});
  assert.deepEqual(ing.tipiLetture, {});
});

const stati = {
  "binary_sensor.contatto_1": { state: "on", attributes: { device_class: "door" } },
  "binary_sensor.contatto_2": { state: "off", attributes: { device_class: "door" } },
};

test("finestre dichiarate door: col tipo scritto il conto dice finestre", () => {
  const letture = ["binary_sensor.contatto_1", "binary_sensor.contatto_2"];
  assert.equal(lettureDellIngresso(letture, stati).gruppo.tipo, "porte");
  const { gruppo } = lettureDellIngresso(letture, stati, {
    "binary_sensor.contatto_1": "finestra",
    "binary_sensor.contatto_2": "finestra",
  });
  assert.equal(gruppo.tipo, "finestre");
  assert.deepEqual(gruppo.aperte, ["binary_sensor.contatto_1"]);
});

test("un contatto senza classe col tipo scritto entra nel conto", () => {
  const { gruppo, singole } = lettureDellIngresso(
    ["binary_sensor.contatto_1", "binary_sensor.contatto_3"],
    { ...stati, "binary_sensor.contatto_3": { state: "off", attributes: {} } },
    { "binary_sensor.contatto_3": "porta" },
  );
  assert.equal(gruppo.tipo, "porte");
  assert.deepEqual(gruppo.tutte, ["binary_sensor.contatto_1", "binary_sensor.contatto_3"]);
  assert.deepEqual(singole, []);
});

test("la scheda Varchi da' i suoi nomi e i tipi scritti", () => {
  assert.deepEqual(
    nomiETipiDeiVarchi({
      nomi: { "binary_sensor.vecchio": "Basculante" },
      righe: [
        { entity: "binary_sensor.contatto_1", name: "Finestra cucina", tipo: "finestra" },
        { entity: "binary_sensor.contatto_2", name: "", tipo: "" },
        { entity: "", name: "Riga a meta'" },
      ],
    }),
    {
      nomi: {
        "binary_sensor.vecchio": "Basculante",
        "binary_sensor.contatto_1": "Finestra cucina",
      },
      tipi: { "binary_sensor.contatto_1": "finestra" },
    },
  );
  assert.deepEqual(nomiETipiDeiVarchi(undefined), { nomi: {}, tipi: {} });
});

test("il muro mostra il nome scritto, poi quello dei Varchi, e conta col tipo scritto", () => {
  const sorgente = readFileSync(
    new URL("../src/sections/plancia-a-muro-section.js", import.meta.url),
    "utf8",
  );
  assert.match(sorgente, /nomi: \{ \.\.\.varchi\.nomi, \.\.\.\(ing\?\.nomiLetture \|\| \{\}\) \}/);
  assert.match(sorgente, /tipi: \{ \.\.\.varchi\.tipi, \.\.\.\(ing\?\.tipiLetture \|\| \{\}\) \}/);
  assert.doesNotMatch(sorgente, /lettureDellIngresso\(ing\.letture, allStates\(\) \|\| \{\}\)/);
});
