/* «Se clicco 2026 mi deve far vedere gli importi del 2026»: i quattro riquadri
 * delle ricevute contano l'anno scelto, non sempre quello in corso. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pagina = readFileSync(new URL("../gestore/index.html", import.meta.url), "utf8");
const testo = /function iContiDelleRicevute[\s\S]*?\n {6}\}\n/.exec(pagina)?.[0];
const conta = new Function(`${testo}; return iContiDelleRicevute;`)();

const RICEVUTE = [
  { del: "2027-01-02", lordo: 100, netto: 80, trattenuta: 20, pagataIl: "" },
  { del: "2026-12-09", lordo: 200, netto: 160, trattenuta: 40, pagataIl: "2026-12-30" },
  { del: "2026-09-23", lordo: 50, netto: 40, trattenuta: 10, pagataIl: "" },
];

test("l'anno scelto conta solo le sue ricevute, anche quelle da incassare", () => {
  assert.deepEqual(conta(RICEVUTE, "2026"), {
    emesse: 2,
    lordo: 250,
    pagate: 1,
    incassato: 160,
    aperte: 1,
    daIncassare: 40,
    ritenute: 50,
  });
  assert.equal(conta(RICEVUTE, "2027").daIncassare, 80);
});

test("«Ogni anno» le conta tutte", () => {
  const tutte = conta(RICEVUTE, "");
  assert.equal(tutte.emesse, 3);
  assert.equal(tutte.lordo, 350);
  assert.equal(tutte.daIncassare, 120);
});

test("i riquadri usano l'anno delle pastiglie", () => {
  assert.match(pagina, /const conti = iContiDelleRicevute\(tutte, anno\);/);
  assert.match(pagina, /ANNO_RICEVUTE \|\|/);
});
