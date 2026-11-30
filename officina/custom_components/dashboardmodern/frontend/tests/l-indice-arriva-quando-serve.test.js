/* L'indice delle parole arriva quando serve.
 *
 * `i18n/source-index.js` e' il file piu' grande della plancia — piu' di mezzo
 * megabyte — e serve solo a tradurre l'italiano del guscio in un'altra
 * lingua. La plancia intera lo registra subito (`core/l-indice-subito.js`,
 * primo import di `section-runtime.js`); il pannello a muro no: in italiano
 * non lo scarica mai, in un'altra lingua lo chiede la prima volta che serve.
 *
 * Questo file NON importa `l-indice-subito.js`: e' il pannello. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { registerCatalog, resetCatalogs, resetLocale, setLocale } from "../src/core/i18n.js";
import { chiediLIndice, translateSource, translateTree } from "../src/core/i18n-dom.js";

const leggi = (percorso) => readFileSync(new URL(percorso, import.meta.url), "utf8");

test.afterEach(() => {
  resetLocale();
  resetCatalogs();
});

test("la plancia intera registra l'indice prima di ogni altro modulo", () => {
  const runtime = leggi("../src/sections/section-runtime.js");
  const primo = runtime.match(/^import [^;]*;/m)?.[0] || "";
  assert.match(primo, /l-indice-subito\.js/);
  /* Il pannello no, e l'indice non e' importato fermo da nessun altro. */
  assert.doesNotMatch(leggi("../src/sections/muro-runtime.js"), /source-index|l-indice-subito/);
  assert.doesNotMatch(leggi("../src/core/i18n-dom.js"), /^import [^;]*source-index/m);
});

test("in un'altra lingua l'indice si chiede, e poi si traduce", async () => {
  registerCatalog("de", { Appliances: "Geräte" });
  await setLocale("de", { persist: false, apply: false });
  /* La prima domanda parte senza indice: il testo resta com'e', e intanto
   * l'indice e' in arrivo. */
  assert.equal(translateSource("Elettrodomestici"), "Elettrodomestici");
  assert.equal(await chiediLIndice(), true);
  assert.equal(translateSource("Elettrodomestici"), "Geräte");
});

test("in italiano una pagina mai tradotta non si percorre nemmeno", async () => {
  await setLocale("it", { persist: false, apply: false });
  let chiesto = false;
  const radice = {
    nodeType: 1,
    get ownerDocument() {
      chiesto = true;
      return null;
    },
  };
  assert.equal(translateTree(radice, "it"), 0);
  assert.equal(chiesto, false, "la passata in italiano ha percorso la pagina");
});
