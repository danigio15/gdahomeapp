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
  assert.deepEqual([...STILI], ["ghiaccio", "fume", "sabbia"]);
  assert.equal(stileValido("Sabbia "), "sabbia");
  assert.equal(stileValido("fume"), "fume");
  assert.equal(stileValido("vetro"), "");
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
  assert.equal(applicaLoStile("ghiaccio", documento), "ghiaccio");
  assert.equal(attributi.get("data-dm-stile"), "ghiaccio");
  assert.equal(applicaLoStile("boh", documento), "");
  assert.equal(attributi.has("data-dm-stile"), false);
});

/* Le virgole che separano i selettori, non quelle dentro `:is(…)`. */
function fuoriDalleParentesi(selettore) {
  const parti = [];
  let profondita = 0;
  let parte = "";
  for (const c of selettore) {
    if (c === "(") profondita += 1;
    if (c === ")") profondita -= 1;
    if (c === "," && profondita === 0) {
      parti.push(parte);
      parte = "";
    } else parte += c;
  }
  parti.push(parte);
  return parti;
}

test("ogni regola del foglio dipende da uno stile scelto", () => {
  /* Senza `data-dm-stile` la plancia di oggi non cambia di un pixel. */
  const senzaCommenti = CSS.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media[^{]*\{/g, "");
  for (const blocco of senzaCommenti.split("}")) {
    const selettore = blocco.split("{")[0].trim();
    if (!selettore) continue;
    for (const parte of fuoriDalleParentesi(selettore)) {
      assert.match(parte.trim(), /^html\[data-dm-stile(="(ghiaccio|fume|sabbia)")?\]/, parte);
    }
  }
});
