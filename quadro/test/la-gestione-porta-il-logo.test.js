/* «Mi fai piu' bella la mia gestione, con logo GdAHome.»
 *
 * La gestione e' di chi tiene il quadro, e in cima porta il logo dell'app. Il
 * cruscotto degli installatori no: li' il marchio e' il loro (`marchi.js`), e
 * uno nostro accanto sarebbe il marchio di un altro in casa loro. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const leggi = (quale) => readFileSync(new URL(`../${quale}/index.html`, import.meta.url), "utf8");
const laTestata = (pagina) => /<header>[\s\S]*?<\/header>/.exec(pagina)?.[0] ?? "";

test("la gestione ha il logo di GdAHome in testata, servito dal quadro", () => {
  assert.match(
    laTestata(leggi("gestore")),
    /<img class="insegna-logo" src="\.\.\/marchio\/gdahome\.png"/,
  );
});

test("il cruscotto degli installatori no", () => {
  assert.doesNotMatch(laTestata(leggi("console")), /marchio\/gdahome\.png/);
});

test("il vestito nuovo vale a schermo, e la ricevuta stampata non cambia", () => {
  const stile = /<style>([\s\S]*?)<\/style>/.exec(leggi("gestore"))[1];
  const nuovo = stile.slice(stile.indexOf("IL VESTITO DI GDAHOME"));
  assert.ok(nuovo.length > 1000);
  for (const [intera] of nuovo.matchAll(/@media[^{]*/g))
    assert.match(intera, /^@media screen/, `«${intera.trim()}» vale anche in stampa`);
});
