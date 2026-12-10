/* Il resoconto del mese dell'energia (Energia 2.0).
 *
 * «Un resoconto mensile, il confronto col mese prima e i consigli («la
 * lavatrice costa meno dopo le 19»).» I giorni li tiene il ponte; qui si
 * controllano i conti: i totali, le barre, il confronto sugli stessi giorni,
 * chi consuma di piu' e i consigli, che si danno solo quando i numeri ci sono
 * e pesano. */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  consigliDelMese,
  giorniDaChiedere,
  giorniDellaRisposta,
  giorniDelMese,
  resocontoDelMese,
  spostaIlMese,
} from "../src/core/il-resoconto-dell-energia.js";

/* Un giorno com'e' sul disco del ponte. */
const giorno = (d, { casa = 10, rete = 8, eur = 2, pk = 0, ced = 0, notte = 1, fasce, car } = {}) => {
  const c = Array(24).fill(4);
  for (const h of [1, 2, 3, 4]) c[h] = notte;
  return {
    d,
    casa,
    pk,
    eur,
    ris: 0,
    top: [],
    rete,
    ced,
    cp: true,
    fasce: fasce || { 0: rete * 0.7, 1: rete * 0.3 },
    c,
    car: car || [
      ["sensor.pdc_w", casa * 0.4, eur * 0.4, 0],
      ["sensor.lavatrice_w", 1, 0.25, 0],
    ],
  };
};

const mese = (m, giorni, opzioni = {}) =>
  Array.from({ length: giorni }, (_, i) =>
    giorno(`${m}-${String(i + 1).padStart(2, "0")}`, opzioni),
  );

const FASCE = { quante: 2, voci: [{ dalle: "08:00", prezzo: 0.3 }, { dalle: "19:00", prezzo: 0.18 }] };

test("i mesi: quanti giorni, quello prima, cosa chiedere al ponte", () => {
  assert.equal(giorniDelMese("2026-02"), 28);
  assert.equal(giorniDelMese("2028-02"), 29);
  assert.equal(spostaIlMese("2026-01", -1), "2025-12");
  assert.deepEqual(giorniDaChiedere("2026-12"), { da: "2026-11-01", a: "2026-12-31" });
});

test("la risposta del ponte: i giorni e oggi, in ordine e senza doppioni", () => {
  const giorni = giorniDellaRisposta({
    giorni: [giorno("2026-12-02"), giorno("2026-12-01"), { d: "storto" }],
    oggi: giorno("2026-12-03"),
  });
  assert.deepEqual(
    giorni.map((g) => g.d),
    ["2026-12-01", "2026-12-02", "2026-12-03"],
  );
  assert.equal(giorni.at(-1).inCorso, true);
});

test("un mese finito: totali, barre, chi consuma di piu' e il confronto", () => {
  const giorni = [...mese("2026-10", 31, { casa: 12, eur: 2.5 }), ...mese("2026-11", 30)];
  const r = resocontoDelMese(giorni, "2026-11", { oggi: "2026-12-08", fasce: FASCE });
  assert.equal(r.finito, true);
  assert.equal(r.kwh, 300);
  assert.equal(r.eur, 60);
  assert.equal(r.barre.length, 30);
  assert.ok(r.barre.every((b) => b.kwh === 10 && !b.futuro));
  /* Novembre intero contro ottobre intero. */
  assert.equal(r.confronto.mese, "2026-10");
  assert.equal(r.confronto.pct, Math.round(((300 - 372) / 372) * 100));
  assert.equal(r.confronto.stessiGiorni, false);
  assert.deepEqual(
    r.carichi.map((c) => c.id),
    ["sensor.pdc_w", "sensor.lavatrice_w"],
  );
  assert.equal(r.carichi[0].kwh, 120);
  assert.equal(r.carichi[0].quota, 0.4);
});

test("a mese in corso si confronta con gli stessi giorni del mese prima", () => {
  const giorni = [
    ...mese("2026-11", 30, { casa: 10 }),
    ...mese("2026-12", 8, { casa: 12 }),
  ];
  const r = resocontoDelMese(giorni, "2026-12", { oggi: "2026-12-08" });
  assert.equal(r.finito, false);
  assert.equal(r.confronto.stessiGiorni, true);
  assert.equal(r.confronto.pct, 20, "96 kWh contro gli 80 dell'1-8 novembre");
  assert.equal(r.barre[7].oggi, true);
  assert.equal(r.barre[8].futuro, true);
  assert.equal(r.barre[8].kwh, null);
});

test("senza giorni del mese, niente resoconto; senza prezzi, niente euro", () => {
  assert.equal(resocontoDelMese(mese("2026-11", 3), "2026-12", { oggi: "2026-12-08" }), null);
  const senzaPrezzo = mese("2026-12", 3).map((g) => ({ ...g, cp: false, eur: 0 }));
  const r = resocontoDelMese(senzaPrezzo, "2026-12", { oggi: "2026-12-04" });
  assert.equal(r.eur, null);
  /* Un giorno di prima dell'Energia 2.0, senza `cp`, con gli euro scritti. */
  const vecchio = [{ d: "2026-12-01", casa: 9, pk: 0, eur: 1.8, ris: 0, top: [] }];
  assert.equal(resocontoDelMese(vecchio, "2026-12", { oggi: "2026-12-02" }).eur, 1.8);
});

test("il consiglio delle fasce: quanta rete nella cara, e quanto si risparmia a spostarne un terzo", () => {
  const r = resocontoDelMese(mese("2026-11", 30), "2026-11", { oggi: "2026-12-08", fasce: FASCE });
  const fascia = r.consigli.find((c) => c.tipo === "fascia");
  assert.ok(fascia, "c'e'");
  assert.equal(fascia.cara, "F1");
  assert.equal(fascia.economica, "F2");
  assert.equal(fascia.dalle, "19:00");
  assert.equal(fascia.quota, 0.7);
  /* 8 kWh × 0,7 × 30 giorni = 168 kWh in F1; un terzo a 12 centesimi in meno. */
  assert.equal(fascia.eur, Math.round(168 * (1 / 3) * 0.12 * 100) / 100);
  /* Con una fascia sola, o senza prezzi, non c'e'. */
  const senza = resocontoDelMese(mese("2026-11", 30), "2026-11", { oggi: "2026-12-08" });
  assert.equal(senza.consigli.find((c) => c.tipo === "fascia"), undefined);
});

test("quello che resta acceso di notte, quando pesa", () => {
  /* Di notte 3 decimi di kWh l'ora: 300 W sempre. */
  const r = resocontoDelMese(mese("2026-11", 30, { notte: 3 }), "2026-11", {
    oggi: "2026-12-08",
  });
  const notte = r.consigli.find((c) => c.tipo === "notte");
  assert.equal(notte.watt, 300);
  assert.equal(notte.kwh, 216);
  /* Il prezzo medio della rete del mese: 60 € per 240 kWh. */
  assert.equal(notte.eur, 54);
  /* Sotto i 120 W non si dice. */
  const poco = resocontoDelMese(mese("2026-11", 30, { notte: 1 }), "2026-11", {
    oggi: "2026-12-08",
  });
  assert.equal(poco.consigli.find((c) => c.tipo === "notte"), undefined);
});

test("il sole regalato alla rete, e il carico che pesa piu' di un quarto", () => {
  const giorni = mese("2026-06", 30, { casa: 10, rete: 3, pk: 20, ced: 12 });
  const r = resocontoDelMese(giorni, "2026-06", { oggi: "2026-07-02" });
  const sole = r.consigli.find((c) => c.tipo === "sole");
  assert.equal(sole.kwh, 360);
  assert.equal(sole.quota, 0.6);
  assert.equal(r.sole, 210, "la casa meno la rete");
  const carico = r.consigli.find((c) => c.tipo === "carico");
  assert.equal(carico.id, "sensor.pdc_w");
  assert.equal(carico.quota, 0.4);
  assert.ok(r.consigli.length <= 3);
});

test("i consigli si danno solo coi numeri: un mese vuoto non ne ha", () => {
  assert.deepEqual(consigliDelMese(null), []);
  const r = resocontoDelMese(
    [{ d: "2026-12-01", casa: 9, pk: 0, eur: 1.8, ris: 0, top: [] }],
    "2026-12",
    { oggi: "2026-12-02" },
  );
  assert.deepEqual(r.consigli, []);
});
