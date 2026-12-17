/* Le righe della Diagnostica dicono come sta la plancia, non nominano entita'.
 *
 * «Lingua / variante» vale «it / dashboard.html»: «dashboard.html» ha la forma
 * di un entity_id (dominio, punto, nome), e la riga riceveva «🧩 Nel widget»
 * e la tendina «— Nessuna stanza —», come se fosse un sensore da mettere in
 * una stanza. Le righe della Diagnostica si riconoscono da `data-dm-voce`.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { entitiesOfRow } from "../src/sections/widget-entity-choice-section.js";

function riga(testo, attributi = []) {
  const sotto = {
    textContent: testo,
    hasAttribute: (nome) => attributi.includes(nome),
  };
  return { querySelector: (selettore) => (selettore === ".ed-row-old" ? sotto : null) };
}

test("una riga della Diagnostica non nomina entita', anche se ne ha la forma", () => {
  assert.deepEqual(entitiesOfRow(riga("it / dashboard.html", ["data-dm-voce"])), []);
});

test("una riga d'elenco qualunque continua a nominare le sue", () => {
  assert.deepEqual(entitiesOfRow(riga("light.striscia")), ["light.striscia"]);
  assert.deepEqual(entitiesOfRow(riga("sensor.uno, sensor.due")), ["sensor.uno", "sensor.due"]);
});
