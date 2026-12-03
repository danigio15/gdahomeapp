import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { muroPulito } from "../src/core/plancia-a-muro.js";

/* «Il cambio di pagina e' lento la prima volta»: la scheda video prepara i
 * suoi strumenti alla prima pagina pesante dopo l'avvio. «Prepara le pagine
 * all'avvio» le disegna una volta di nascosto; spento di serie, si accende
 * solo se l'Analisi hardware dice che conviene. */

test("spento di serie, acceso solo se scelto", () => {
  assert.equal(muroPulito({}).riscalda, false);
  assert.equal(muroPulito({ riscalda: true }).riscalda, true);
});

test("il muro riscalda in un velo quasi trasparente che il dito attraversa, e lo toglie", () => {
  const muro = readFileSync(new URL("../src/sections/plancia-a-muro-section.js", import.meta.url), "utf8");
  const pezzo = muro.slice(muro.indexOf("export function riscaldaLePagine"), muro.indexOf("function programmaIlRiscaldo"));
  assert.match(pezzo, /opacity:\.01;pointer-events:none/);
  assert.match(pezzo, /velo\.remove\(\)/);
  assert.match(muro, /root\.__dmMuroRiscalda = \(\) => riscaldaLePagine\(\);/);
  /* Da solo solo con l'interruttore acceso. */
  assert.match(muro, /if \(riscaldo\.programmato \|\| !state\.muro\?\.riscalda\) return;/);
  const editor = readFileSync(new URL("../src/sections/plancia-a-muro-editor-section.js", import.meta.url), "utf8");
  assert.match(editor, /interruttore\("riscalda", m\.riscalda, "riscalda"\)/);
});
