/* Il nuovo aspetto 2.0: i tre stili si accendono solo se scelti. */
import assert from "node:assert/strict";
import test from "node:test";
import {
  CSS,
  STILI,
  applicaLoStile,
  stileValido,
} from "../src/sections/il-nuovo-aspetto-section.js";

test("lo stile vale solo se e' uno dei tre; di serie non c'e'", () => {
  assert.deepEqual([...STILI], ["vetro", "essenziale", "colore"]);
  assert.equal(stileValido("Vetro "), "vetro");
  assert.equal(stileValido("colore"), "colore");
  assert.equal(stileValido(""), "");
  assert.equal(stileValido(null), "");
  assert.equal(stileValido("arcobaleno"), "");
});

test("applicaLoStile mette e toglie l'attributo sulla pagina", () => {
  const attributi = new Map();
  const documento = {
    documentElement: {
      setAttribute: (k, v) => attributi.set(k, v),
      removeAttribute: (k) => attributi.delete(k),
    },
  };
  assert.equal(applicaLoStile("essenziale", documento), "essenziale");
  assert.equal(attributi.get("data-dm-stile"), "essenziale");
  assert.equal(applicaLoStile("boh", documento), "");
  assert.equal(attributi.has("data-dm-stile"), false);
});

test("ogni regola del foglio dipende da uno stile scelto", () => {
  /* Senza `data-dm-stile` la plancia di oggi non cambia di un pixel. */
  const senzaCommenti = CSS.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media[^{]*\{/g, "");
  for (const blocco of senzaCommenti.split("}")) {
    const selettore = blocco.split("{")[0].trim();
    if (!selettore) continue;
    for (const parte of selettore.split(",")) {
      assert.match(parte.trim(), /^html\[data-dm-stile="(vetro|essenziale|colore)"\]/, parte);
    }
  }
});
