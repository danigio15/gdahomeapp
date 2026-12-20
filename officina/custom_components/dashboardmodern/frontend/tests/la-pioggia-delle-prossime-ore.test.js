/* «Aggiusta sto radar che praticamente da info un ora indietro fino ad ora:
 * deve dare info in avanti, non indietro.»
 *
 * Il radar misura: i suoi fotogrammi sono le due ore passate, e RainViewer
 * le previsioni non le da' piu' (`nowcast` vuoto). Per sapere se piove fra
 * un'ora serve una previsione vera, e la da' Open-Meteo: un quarto d'ora per
 * volta, per il punto di casa, senza chiavi. Sotto la mappa una striscia
 * dice «Prossime 3 ore» con una frase e dodici colonne.
 *
 * Le prove tengono ferme quattro cose:
 * 1. la domanda: il punto arrotondato a un chilometro (casa non esce precisa),
 *    i quarti d'ora in avanti, l'ora in secondi;
 * 2. i quarti gia' finiti non si contano, e se ne tengono dodici;
 * 3. la forza a parole con le soglie di chi fa le previsioni;
 * 4. la frase: asciutto, arriva, smette, continua.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import {
  PIOGGIA_OGNI,
  QUARTI_IN_AVANTI,
  forzaDellaPioggia,
  indirizzoPioggiaInArrivo,
  previsioneDellaPioggia,
  quartiDiPioggia,
} from "../src/core/radar-mappa.js";
import { fraseDellaPioggiaInArrivo } from "../src/sections/radar-meteo-section.js";

const QUARTO = 15 * 60;
const ADESSO = 1_792_053_000; // un'ora qualunque, in secondi

function risposta(mm, inizio = ADESSO) {
  return {
    minutely_15: {
      time: mm.map((_, i) => inizio + i * QUARTO),
      precipitation: mm,
    },
  };
}

test("si chiede a Open-Meteo il punto di casa arrotondato, a quarti d'ora in avanti", () => {
  const indirizzo = new URL(indirizzoPioggiaInArrivo(40.123456, 14.987654));
  assert.equal(indirizzo.hostname, "api.open-meteo.com");
  assert.equal(indirizzo.searchParams.get("latitude"), "40.12");
  assert.equal(indirizzo.searchParams.get("longitude"), "14.99");
  assert.equal(indirizzo.searchParams.get("minutely_15"), "precipitation");
  assert.equal(indirizzo.searchParams.get("timeformat"), "unixtime");
  assert.ok(Number(indirizzo.searchParams.get("forecast_minutely_15")) > QUARTI_IN_AVANTI);
  assert.equal(indirizzoPioggiaInArrivo(Number.NaN, 14), "");
  assert.equal(indirizzoPioggiaInArrivo(95, 14), "");
  assert.equal(PIOGGIA_OGNI, 15 * 60 * 1000);
});

test("i quarti gia' finiti non contano, e se ne tengono dodici", () => {
  const dati = risposta([1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], ADESSO - QUARTO);
  const quarti = quartiDiPioggia(dati, (ADESSO + 60) * 1000);
  assert.equal(quarti.length, QUARTI_IN_AVANTI);
  /* Il quarto delle 10:00-10:15 e' in corso alle 10:01: si tiene. Quello
   * prima e' finito: via. */
  assert.deepEqual(quarti[0], { t: ADESSO, mm: 2 });
  assert.deepEqual(quartiDiPioggia(null), []);
  assert.deepEqual(quartiDiPioggia({ minutely_15: { time: [1], precipitation: [] } }), []);
});

test("la forza a parole: debole, moderata, forte", () => {
  assert.equal(forzaDellaPioggia(0), "");
  assert.equal(forzaDellaPioggia(0.05), "");
  assert.equal(forzaDellaPioggia(0.2), "debole"); // 0,8 mm/h
  assert.equal(forzaDellaPioggia(1), "moderata"); // 4 mm/h
  assert.equal(forzaDellaPioggia(3), "forte"); // 12 mm/h
  assert.equal(forzaDellaPioggia("x"), "");
});

test("la frase: asciutto, arriva, smette, continua", () => {
  const quarti = (mm) => mm.map((v, i) => ({ t: ADESSO + i * QUARTO, mm: v }));
  const asciutto = previsioneDellaPioggia(quarti(Array(12).fill(0)));
  assert.equal(asciutto.caso, "asciutto");

  const arriva = previsioneDellaPioggia(quarti([0, 0, 0, 0.3, 1.2, 0.4, 0, 0, 0, 0, 0, 0]));
  assert.equal(arriva.caso, "arriva");
  assert.equal(arriva.forza, "moderata");
  assert.equal(arriva.da, ADESSO + 3 * QUARTO);
  assert.equal(arriva.a, ADESSO + 6 * QUARTO);

  const smette = previsioneDellaPioggia(quarti([0.3, 0.2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
  assert.equal(smette.caso, "smette");
  assert.equal(smette.forza, "debole");
  assert.equal(smette.a, ADESSO + 2 * QUARTO);

  const continua = previsioneDellaPioggia(quarti(Array(12).fill(3)));
  assert.equal(continua.caso, "continua");
  assert.equal(continua.forza, "forte");
  assert.equal(previsioneDellaPioggia([]), null);
});

test("la frase scritta comincia con la maiuscola e dice quando", () => {
  assert.match(fraseDellaPioggiaInArrivo({ caso: "asciutto" }), /^(Niente pioggia|No rain)/);
  const arriva = fraseDellaPioggiaInArrivo({
    caso: "arriva",
    forza: "debole",
    da: ADESSO,
    a: ADESSO + 2 * QUARTO,
  });
  assert.match(arriva, /^[A-Z]/);
  assert.match(arriva, /\d{1,2}[:.]\d{2}/);
  assert.equal(fraseDellaPioggiaInArrivo(null), "");
});

test("la striscia vive nel blocco del radar, senza orologi nuovi", () => {
  const sorgente = readFileSync(
    new URL("../src/sections/radar-meteo-section.js", import.meta.url),
    "utf8",
  );
  assert.match(sorgente, /data-dm-radar-prossime/);
  /* Si chiede di nuovo solo dopo un quarto d'ora, dal giro che c'e' gia'. */
  assert.match(sorgente, /adesso - tenuta\.il < PIOGGIA_OGNI/);
  assert.equal((sorgente.match(/setInterval\?\.\(/g) || []).length, 1);
});
