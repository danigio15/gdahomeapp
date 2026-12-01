/* Gli incassi mese per mese, ricostruiti dai periodi degli abbonamenti.
 *
 * «E' cambiato il mese e non so quanto devo incassare nel mese precedente e
 * quelli passati»: il primo del mese «Incassato» tornava a zero, e del mese
 * finito non restava niente. */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  contaGliAbbonamenti,
  gliIncassiDeiMesi,
  iPagamentiDellAbbonamento,
  lInizioDelMese,
} from "../src/licenze.js";

const roma = (testo) => Date.parse(testo);
const ORA = roma("2026-12-01T08:46:00+01:00");

const mensile = (piu = {}) => ({
  piano: "mensile",
  prezzo: 4.99,
  valuta: "EUR",
  vale: true,
  prova: false,
  fuInProva: false,
  sandbox: false,
  ...piu,
});

test("un mensile paga ogni mese dall'inizio all'ultimo periodo", () => {
  const riga = mensile({
    inizio: roma("2026-09-09T10:00:00+02:00"),
    periodo: roma("2026-11-09T10:00:00+01:00"),
    pagato: roma("2026-12-09T10:00:00+01:00"),
  });
  const giorni = iPagamentiDellAbbonamento(riga, ORA).map((q) =>
    new Date(q).toISOString().slice(0, 10),
  );
  assert.deepEqual(giorni, ["2026-11-09", "2026-10-09", "2026-09-09"]);
});

test("dopo la prova gratuita il primo pagamento e' alla fine della prova", () => {
  const riga = mensile({
    fuInProva: true,
    pagatoDopoLaProva: true,
    inizio: roma("2026-10-01T10:00:00+02:00"),
    periodo: roma("2026-11-15T10:00:00+01:00"),
    pagato: roma("2026-12-15T10:00:00+01:00"),
  });
  /* Il 15 ottobre e' la fine della prova (14 giorni), il 15 novembre il rinnovo. */
  assert.equal(iPagamentiDellAbbonamento(riga, ORA).length, 2);
});

test("una prova in corso, un rimborso e un acquisto di prova non pagano", () => {
  const base = {
    inizio: roma("2026-11-25T10:00:00+01:00"),
    pagato: roma("2026-12-09T10:00:00+01:00"),
  };
  assert.deepEqual(
    iPagamentiDellAbbonamento(mensile({ ...base, prova: true, fuInProva: true }), ORA),
    [],
  );
  assert.deepEqual(
    iPagamentiDellAbbonamento(mensile({ ...base, finito: "acquisto-rimborsato" }), ORA),
    [],
  );
  assert.deepEqual(iPagamentiDellAbbonamento(mensile({ ...base, sandbox: true }), ORA), []);
});

test("i mesi: il mese finito resta, quello in corso coincide con «Incassato»", () => {
  const righe = [
    mensile({
      inizio: roma("2026-09-09T10:00:00+02:00"),
      periodo: roma("2026-11-09T10:00:00+01:00"),
      pagato: roma("2026-12-09T10:00:00+01:00"),
    }),
    mensile({
      inizio: roma("2026-11-20T10:00:00+01:00"),
      periodo: roma("2026-11-20T10:00:00+01:00"),
      pagato: roma("2026-12-20T10:00:00+01:00"),
    }),
    {
      ...mensile(),
      piano: "annuale",
      prezzo: 49.99,
      inizio: roma("2026-10-03T10:00:00+02:00"),
      periodo: roma("2026-10-03T10:00:00+02:00"),
      pagato: roma("2027-10-03T10:00:00+02:00"),
    },
    {
      ...mensile(),
      valuta: "USD",
      prezzo: 4.58,
      inizio: roma("2026-11-30T23:30:00+01:00"),
      periodo: roma("2026-11-30T23:30:00+01:00"),
      pagato: roma("2026-12-30T23:30:00+01:00"),
    },
  ];
  const mesi = gliIncassiDeiMesi(righe, ORA, 4);
  assert.equal(mesi.length, 4);
  assert.equal(mesi[0].inizio, lInizioDelMese(ORA));
  /* Dicembre: niente ancora. */
  assert.equal(mesi[0].pagamenti, 0);
  /* Novembre: due mensili in euro e uno in dollari. */
  assert.deepEqual(mesi[1].incassato, { EUR: 9.98, USD: 4.58 });
  assert.equal(mesi[1].pagamenti, 3);
  /* Ottobre: un mensile e l'annuale; settembre: il primo mensile. */
  assert.deepEqual(mesi[2].incassato, { EUR: 54.98 });
  assert.deepEqual(mesi[3].incassato, { EUR: 4.99 });
  const conti = contaGliAbbonamenti(righe, ORA);
  assert.deepEqual(conti.mesi[0].incassato, conti.incassato);
  assert.equal(conti.mesi[0].pagamenti, conti.pagamenti);
  assert.equal(conti.mesi.length, 12);
});
