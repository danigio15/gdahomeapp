/* Home Assistant 2026.12: i «dispositivi figli».
 *
 * Una presa multipla, un apparecchio Matter con piu' parti, un pulsante ZHA a
 * piu' tasti diventano un padre con dei figli (`parent_device_id`). Un figlio
 * senza stanza sta nella stanza del padre: Home Assistant lo mostra li', e
 * cosi' deve fare il ponte e la plancia, se no le sue entita' finiscono in
 * «senza stanza». Il figlio con una stanza sua tiene la sua. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { conLAreaDelPadre } from "../src/aree-dei-dispositivi.js";
import { areeDeiDispositivi } from "../plancia/src/core/le-stanze-di-home-assistant.js";

const DISPOSITIVI = [
  { id: "presa", area_id: "cucina" },
  { id: "presa-1", area_id: null, parent_device_id: "presa" },
  { id: "presa-2", area_id: "sala", parent_device_id: "presa" },
  { id: "orfano", area_id: null, parent_device_id: "che-non-c-e" },
  { id: "solo", area_id: null },
];

test("il ponte: il figlio senza stanza prende quella del padre", () => {
  const aree = Object.fromEntries(conLAreaDelPadre(DISPOSITIVI).map((d) => [d.id, d.area_id]));
  assert.deepEqual(aree, {
    presa: "cucina",
    "presa-1": "cucina",
    "presa-2": "sala",
    orfano: null,
    solo: null,
  });
  /* Non tocca quello che riceve. */
  assert.equal(DISPOSITIVI[1].area_id, null);
  /* Un Home Assistant di prima: niente `parent_device_id`, niente cambia. */
  const prima = [{ id: "a", area_id: "x" }, { id: "b" }];
  assert.deepEqual(conLAreaDelPadre(prima), prima);
  assert.deepEqual(conLAreaDelPadre(undefined), []);
});

test("la plancia: la stessa regola, nella mappa dispositivo → stanza", () => {
  const aree = areeDeiDispositivi(DISPOSITIVI);
  assert.equal(aree.get("presa"), "cucina");
  assert.equal(aree.get("presa-1"), "cucina");
  assert.equal(aree.get("presa-2"), "sala");
  assert.equal(aree.has("orfano"), false);
  assert.equal(aree.has("solo"), false);
  assert.equal(areeDeiDispositivi(null).size, 0);
});
