/* «Tastierino all'ingresso»: quando l'antifurto comincia a contare il tempo
 * per disinserire, il pannello a muro si sveglia col tastierino aperto. Spento
 * di serie, perche' cambia quello che il pannello fa da solo.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { ilTastierinoResta, ilTastierinoSiApre, muroPulito } from "../src/core/plancia-a-muro.js";

const leggi = (quale) => readFileSync(new URL(quale, import.meta.url), "utf8");

test("spento di serie, e si accende dal config del tablet", () => {
  assert.equal(muroPulito(null).tastierinoAllIngresso, false);
  assert.equal(muroPulito({ tastierinoAllIngresso: true }).tastierinoAllIngresso, true);
  assert.match(
    leggi("../src/sections/plancia-a-muro-editor-section.js"),
    /interruttore\("tastierinoAllIngresso", m\.tastierinoAllIngresso/,
  );
});

test("si apre solo quando la centrale entra nel tempo dell'ingresso", () => {
  assert.equal(ilTastierinoSiApre("armed_away", "pending"), true);
  assert.equal(ilTastierinoSiApre("armed_night", "pending"), true);
  /* Gia' in attesa: chi l'ha chiuso non se lo vede riaprire. */
  assert.equal(ilTastierinoSiApre("pending", "pending"), false);
  /* Il primo sguardo non indovina: il pannello acceso a tempo cominciato. */
  assert.equal(ilTastierinoSiApre(undefined, "pending"), false);
  for (const dopo of ["arming", "armed_away", "triggered", "disarmed"])
    assert.equal(ilTastierinoSiApre("armed_away", dopo), false, dopo);
});

test("resta aperto finche' conta o suona, poi si chiude da solo", () => {
  assert.equal(ilTastierinoResta("pending"), true);
  assert.equal(ilTastierinoResta("triggered"), true);
  for (const ora of ["disarmed", "armed_away", "unavailable", ""])
    assert.equal(ilTastierinoResta(ora), false, ora);
});

test("il pannello lo guarda a ogni cambio, e apre il codice o il tasto", () => {
  const muro = leggi("../src/sections/plancia-a-muro-section.js");
  assert.match(muro, /svegliaSeServe\(event\);\n\s+tastierinoAllIngresso\(\);/);
  assert.match(
    muro,
    /tipo: "codice",\s+scopo: "allarme",\s+modo: "disarm",\s+area: id,\s+ingresso: id/,
  );
  assert.match(muro, /else apriFinestra\(\{ tipo: "ingresso", area: id, ingresso: id \}\)/);
});
