/* Le linguette della pagina dell'add-on non escono dal loro riquadro.
 *
 * Su un pieghevole aperto, con «Licenza» e «Installatore» accese, le sette
 * linguette in fila erano piu' larghe della pagina: «Avanzate» finiva fuori e
 * tutta la pagina scorreva di lato, tagliata a sinistra. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const stile = readFileSync(new URL("../console/stile.css", import.meta.url), "utf8");
const pagina = readFileSync(new URL("../console/index.html", import.meta.url), "utf8");

test("dove non ci stanno, le linguette vanno a capo", () => {
  assert.match(stile, /\n\.sezioni \{\n {2}flex-wrap: wrap;\n\}/);
});

test("fra il telefono e il computer stanno in una riga, con l'icona sopra", () => {
  const mezzo = stile.split("@media (min-width: 761px) and (max-width: 1000px) {")[1] ?? "";
  const tasto = mezzo.split(".sezioni button {")[1]?.split("}")[0] ?? "";
  assert.match(tasto, /flex: 1 1 0;/);
  assert.match(tasto, /min-width: min-content;/);
  assert.match(tasto, /flex-direction: column;/);
  assert.match(tasto, /white-space: normal;/);
});

test("ogni linguetta ha l'icona e la parola", () => {
  const barra = pagina.split('<nav class="sezioni"')[1].split("</nav>")[0];
  const tasti = barra.split("<button").slice(1);
  assert.equal(tasti.length, 7);
  for (const tasto of tasti) assert.match(tasto, /<svg class="ic"[\s\S]*<span data-en="/);
});
