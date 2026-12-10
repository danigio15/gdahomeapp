/* Lo storico dell'energia per la plancia (Energia 2.0).
 *
 * Quello che deve restare vero: il giorno messo da parte tiene anche la rete
 * presa e ceduta, le fasce, la casa ora per ora e tutti i carichi, oltre ai
 * campi di sempre; il taccuino risponde coi giorni fra due date e con oggi;
 * e il ponte lo dice solo a chi ha un nome sul filo, in sola lettura. */

import assert from "node:assert/strict";
import { test } from "node:test";

import { Commissioni, STORICO_DELL_ENERGIA } from "../src/commissioni.js";
import { giornoDaTenere, TaccuinoDellEnergia } from "../src/l-energia-di-casa.js";

const ZITTO = { info() {}, attenzione() {}, errore() {} };

function unaGiornata(orologio, taccuino) {
  const prezzo = (istante) => {
    const ora = new Date(istante).getHours();
    return ora >= 8 && ora < 19 ? { prezzo: 0.3, indice: 0 } : { prezzo: 0.2, indice: 1 };
  };
  /* Dall'una di notte alle dieci di sera, mezzo minuto alla volta: di notte
   * 200 W dalla rete; di giorno il sole che ne fa 3000 e la lavatrice. */
  for (let minuti = 0; minuti < 21 * 60; minuti += 0.5) {
    orologio.ora += 30_000;
    const ora = new Date(orologio.ora).getHours();
    const giorno = ora >= 10 && ora < 16;
    const lavatrice = ora === 20 ? 2000 : 0;
    taccuino.campiona(
      {
        sole: giorno ? 3000 : 0,
        casa: 200 + lavatrice,
        rete: giorno ? -2800 : 200 + lavatrice,
        carichi: { "sensor.lavatrice_w": lavatrice, "sensor.frigo_w": 80 },
      },
      prezzo,
    );
  }
}

test("il giorno messo da parte tiene rete, fasce, ore e tutti i carichi", () => {
  const orologio = { ora: new Date(2026, 10, 3, 1, 0).getTime() };
  const taccuino = new TaccuinoDellEnergia({ adesso: () => orologio.ora });
  unaGiornata(orologio, taccuino);
  /* Il giorno dopo: il 3 novembre finisce fra i giorni passati. */
  orologio.ora = new Date(2026, 10, 4, 0, 30).getTime();
  taccuino.campiona({ casa: 200, rete: 200 }, () => ({ prezzo: 0.2, indice: 1 }));
  const [giorno] = taccuino.giorniPassati();
  assert.equal(giorno.d, "2026-11-03");
  /* I campi di sempre. */
  assert.equal(giorno.pk, 18);
  assert.ok(giorno.casa > 5 && giorno.casa < 7, `casa ${giorno.casa}`);
  assert.ok(Array.isArray(giorno.top));
  /* Quelli dell'Energia 2.0. */
  assert.ok(giorno.rete > 4.5 && giorno.rete < 5.5, `rete ${giorno.rete}`);
  assert.ok(giorno.ced > 15 && giorno.ced < 17, `ceduti ${giorno.ced}`);
  assert.equal(giorno.cp, true);
  assert.ok(giorno.fasce[1] > 2, "la rete di sera sta nella seconda fascia");
  assert.equal(giorno.c.length, 24);
  assert.equal(giorno.c[3], 2, "alle tre di notte 200 W: due decimi di kWh");
  assert.deepEqual(
    giorno.car.map((c) => c[0]),
    ["sensor.lavatrice_w", "sensor.frigo_w"],
  );
});

test("un giorno senza prezzi lo dice, invece di sembrare gratis", () => {
  const giorno = giornoDaTenere({
    d: "2026-11-05",
    sole: 0,
    casa: 4000,
    presi: 4000,
    ceduti: 0,
    euroRete: 0,
    risparmio: 0,
    conPrezzo: false,
    perFascia: {},
    c: Array(24).fill(0),
    perCarico: {},
  });
  assert.equal(giorno.cp, false);
  assert.equal(giorno.rete, 4);
});

test("lo storico: i giorni fra due date, e oggi com'e' fin qui", () => {
  const orologio = { ora: new Date(2026, 10, 3, 1, 0).getTime() };
  const taccuino = new TaccuinoDellEnergia({ adesso: () => orologio.ora });
  unaGiornata(orologio, taccuino);
  orologio.ora = new Date(2026, 10, 4, 9, 0).getTime();
  taccuino.campiona({ casa: 300, rete: 300 }, () => ({ prezzo: 0.2, indice: 1 }));
  const tutto = taccuino.storico("2026-11-01", "2026-11-30");
  assert.deepEqual(
    tutto.giorni.map((g) => g.d),
    ["2026-11-03"],
  );
  assert.equal(tutto.oggi.d, "2026-11-04");
  assert.equal(tutto.primo, "2026-11-03");
  const prima = taccuino.storico("2026-10-01", "2026-10-31");
  assert.deepEqual(prima.giorni, []);
  assert.equal(prima.oggi, null);
});

test("il ponte lo dice solo a chi e' entrato, coi giorni scritti bene", async () => {
  const orologio = { ora: new Date(2026, 10, 3, 1, 0).getTime() };
  const taccuino = new TaccuinoDellEnergia({ adesso: () => orologio.ora });
  unaGiornata(orologio, taccuino);
  const commissioni = new Commissioni({ casa: null, registro: ZITTO });
  commissioni.notifiche = { sentinella: { taccuino } };

  const senzaNome = await commissioni.rispondi(
    { id: 1, type: STORICO_DELL_ENERGIA, da: "2026-11-01", a: "2026-11-30" },
    { chiChiede: "" },
  );
  assert.equal(senzaNome.success, false);
  assert.equal(senzaNome.error.code, "unauthorized");

  const storto = await commissioni.rispondi(
    { id: 2, type: STORICO_DELL_ENERGIA, da: "1 novembre" },
    { chiChiede: "c0ffee" },
  );
  assert.equal(storto.error.code, "invalid_format");

  const bene = await commissioni.rispondi(
    { id: 3, type: STORICO_DELL_ENERGIA, da: "2026-11-01", a: "2026-11-30" },
    { chiChiede: "c0ffee" },
  );
  assert.equal(bene.success, true);
  assert.equal(bene.result.oggi.d, "2026-11-03");

  /* Un ponte senza taccuino non lo conosce, e la plancia lo dice. */
  const senza = new Commissioni({ casa: null, registro: ZITTO });
  const risposta = await senza.rispondi(
    { id: 4, type: STORICO_DELL_ENERGIA },
    { chiChiede: "c0ffee" },
  );
  assert.equal(risposta.error.code, "unknown_command");
});
