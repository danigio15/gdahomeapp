/* «Prepara le pagine all'avvio» si accende solo se l'Analisi hardware dice
 * che conviene: qui la causa e il verdetto che ne fanno le righe. La prima
 * misura (12/2026) ha detto che riavviare l'app non rifa' la prima volta
 * lenta: ora si prova anche con la cache dei disegni svuotata, come dopo un
 * aggiornamento. */
import { test } from "node:test";
import assert from "node:assert/strict";

import { righeDelRiscaldamento } from "../src/installatore-pannelli.js";

const giro = (tempi, altro = {}) => ({
  misure: Object.entries(tempi).map(([nome, fine]) => ({ nome, misura: { fine } })),
  ...altro,
});

test("la cache svuotata rifa' la lentezza e il riscaldamento la toglie: conviene", () => {
  const righe = righeDelRiscaldamento({
    solito: giro({ Clima: 1028, Energia: 999, Luci: 873 }),
    svuotata: giro({ Clima: 6516, Energia: 1108, Luci: 892 }, { kb: 1840 }),
    riscaldata: giro(
      { Clima: 1050, Energia: 900, Luci: 900 },
      { riscaldo: { pagine: 3, ms: 9200 } },
    ),
  });
  assert.match(
    righe[0],
    /come di solito \(app riavviata\): Clima 1028 ms · Energia 999 ms · Luci 873 ms · in tutto 2900 ms/,
  );
  assert.match(
    righe[1],
    /cache dei disegni svuotata\): Clima 6516 ms .* \(la cache era di 1840 KB\)/,
  );
  assert.match(
    righe[2],
    /col riscaldamento: .* in tutto 2850 ms \(prima, di nascosto: 3 pagine in 9200 ms\)/,
  );
  assert.match(righe[3], /^la causa: la cache dei disegni della scheda video/);
  assert.match(
    righe[4],
    /^verdetto: conviene riscaldare dopo un aggiornamento \(la pagina piu' lenta da 6516 a 1050 ms\)/,
  );
});

test("se svuotare la cache non rifa' la lentezza, la causa e' un'altra e non conviene", () => {
  const righe = righeDelRiscaldamento({
    solito: giro({ Clima: 1028 }),
    svuotata: giro({ Clima: 1100 }),
    riscaldata: giro({ Clima: 900 }),
  });
  assert.match(righe.at(-2), /^la causa non e' la cache dei disegni/);
  assert.match(righe.at(-1), /^verdetto: non conviene/);
});

test("il riscaldamento che non aiuta dopo un aggiornamento: non conviene", () => {
  const righe = righeDelRiscaldamento({
    solito: giro({ Clima: 1028 }),
    svuotata: giro({ Clima: 6500 }),
    riscaldata: giro({ Clima: 6200 }),
  });
  assert.match(righe.at(-2), /^la causa: la cache dei disegni/);
  assert.match(righe.at(-1), /^verdetto: non conviene/);
});

test("senza root la cache non si svuota: lo dice, senza causa ne' verdetto", () => {
  const righe = righeDelRiscaldamento({
    solito: giro({ Clima: 1028 }),
    svuotata: { errore: "la cache non si svuota (serve root)" },
  });
  assert.equal(righe.length, 2);
  assert.match(righe[1], /la cache non si svuota \(serve root\)/);
});

test("una plancia che non sa riscaldare lo dice, con la causa ma senza verdetto", () => {
  const righe = righeDelRiscaldamento({
    solito: giro({ Clima: 1028 }),
    svuotata: giro({ Clima: 6500 }),
    riscaldata: { errore: "questa plancia non sa ancora riscaldare" },
  });
  assert.equal(righe.length, 4);
  assert.match(righe[2], /questa plancia non sa ancora riscaldare/);
  assert.doesNotMatch(righe.join("\n"), /verdetto/);
});
