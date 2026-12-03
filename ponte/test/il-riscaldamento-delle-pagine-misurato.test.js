/* «Prepara le pagine all'avvio» si accende solo se l'Analisi hardware dice
 * che conviene: qui il verdetto che ne fa le righe. */
import { test } from "node:test";
import assert from "node:assert/strict";

import { righeDelRiscaldamento } from "../src/installatore-pannelli.js";

const giro = (tempi) => ({
  misure: Object.entries(tempi).map(([nome, fine]) => ({ nome, misura: { fine } })),
});

test("conviene se la pagina piu' lenta scende di almeno un secondo e il totale non cresce", () => {
  const righe = righeDelRiscaldamento(giro({ Clima: 7489, Energia: 1127, Luci: 907 }), {
    ...giro({ Clima: 1100, Energia: 800, Luci: 900 }),
    riscaldo: { pagine: 3, ms: 9200 },
  });
  assert.match(
    righe[0],
    /senza riscaldamento: Clima 7489 ms · Energia 1127 ms · Luci 907 ms · in tutto 9523 ms/,
  );
  assert.match(
    righe[1],
    /con il riscaldamento: .* in tutto 2800 ms \(prima, di nascosto: 3 pagine in 9200 ms\)/,
  );
  assert.match(righe[2], /^verdetto: conviene \(la pagina piu' lenta da 7489 a 1100 ms\)/);
});

test("non conviene se la pagina piu' lenta resta lenta", () => {
  const righe = righeDelRiscaldamento(giro({ Clima: 7489 }), giro({ Clima: 7000 }));
  assert.match(righe.at(-1), /^verdetto: non conviene/);
});

test("una plancia che non sa riscaldare lo dice, senza verdetto", () => {
  const righe = righeDelRiscaldamento(giro({ Clima: 7489 }), {
    errore: "questa plancia non sa ancora riscaldare",
  });
  assert.equal(righe.length, 2);
  assert.match(righe[1], /questa plancia non sa ancora riscaldare/);
});
