import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { muroPulito } from "../src/core/plancia-a-muro.js";

/* «Il cambio di pagina e' lento la prima volta»: l'Analisi hardware ha
 * trovato perche'. Android butta la cache dei disegni della scheda video a
 * ogni aggiornamento dell'app: Clima passa da 1,3 a 6,2 s, e disegnare le
 * pagine una volta di nascosto la riporta a 2,5 s. Un avvio qualunque non ci
 * guadagna. Quindi: acceso di serie, ma solo quando l'app dice che la cache
 * era vuota. */

test("acceso di serie, spento se scelto", () => {
  assert.equal(muroPulito({}).riscalda, true);
  assert.equal(muroPulito({ riscalda: false }).riscalda, false);
});

test("si riscalda solo se l'app dice che la cache dei disegni era vuota", () => {
  const muro = readFileSync(new URL("../src/sections/plancia-a-muro-section.js", import.meta.url), "utf8");
  const pezzo = muro.slice(muro.indexOf("function disegniFreddi()"), muro.indexOf("/* ── le finestre"));
  assert.match(pezzo, /capacita\.disegniFreddi === true/);
  assert.match(pezzo, /root\.gdahomeSchermo\?\.postMessage\?\.\("capacita\?"\)/);
  assert.match(pezzo, /if \(disegniFreddi\(\)\) riscaldaLePagine\(\)/);
  /* L'app la guarda appena l'activity nasce, e la passa con le capacita'. */
  const kotlin = readFileSync(
    new URL("../../../../../app/android/app/src/main/kotlin/com/gdahome/gdahome/MainActivity.kt", import.meta.url),
    "utf8",
  );
  assert.match(kotlin, /LaCacheDeiDisegni\.guarda\(this\)/);
  assert.match(kotlin, /"disegniFreddi" to LaCacheDeiDisegni\.freddaAllAvvio/);
  const dart = readFileSync(new URL("../../../../../app/lib/casa/lo_schermo.dart", import.meta.url), "utf8");
  assert.match(dart, /'disegniFreddi': disegniFreddi,/);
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
