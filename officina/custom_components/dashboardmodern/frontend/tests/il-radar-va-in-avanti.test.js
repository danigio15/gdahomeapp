/* «Il radar continua a fermarsi all'ora attuale e non mostra in avanti
 * almeno 2 ore.»
 *
 * RainViewer la previsione non la pubblica piu' (`nowcast` vuoto): i
 * fotogrammi in avanti si fanno con la previsione di Open-Meteo chiesta per
 * una griglia di punti sopra la zona del radar. Le prove tengono ferme:
 * 1. la griglia copre tutto il riquadro e sta su multipli fissi di grado,
 *    cosi' un riquadro che cambia di pochi pixel non fa una richiesta nuova;
 * 2. una richiesta sola per tutti i punti, a quarti d'ora fino a tre ore;
 * 3. sei fotogrammi, uno ogni mezz'ora dopo il quarto in corso, in mm/h;
 * 4. i colori sono quelli della scala del radar, e sotto la soglia non c'e'
 *    colore;
 * 5. nella sezione, dopo l'adesso, e l'ora dice «previsione».
 */

import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import {
  PASSI_IN_AVANTI,
  QUARTI_PER_PASSO,
  coloreDellaPioggia,
  finestraDiTessere,
  fotogrammiInAvanti,
  grigliaInAvanti,
  indirizzoMappaInAvanti,
  pixelInAvanti,
} from "../src/core/radar-mappa.js";

const sorgente = readFileSync(
  new URL("../src/sections/radar-meteo-section.js", import.meta.url),
  "utf8",
);

const QUARTO = 15 * 60;
const ADESSO = 1_792_053_000;
const finestra = (latoPx = 640, altoPx = 400) =>
  finestraDiTessere(41.9, 12.5, { latoPx, altoPx, raggioKm: 30 });

test("la griglia copre il riquadro e sta su multipli fissi di grado", () => {
  const f = finestra();
  const g = grigliaInAvanti(41.9, 12.5, f);
  assert.ok(g.colonne >= 3 && g.righe >= 3);
  assert.equal(g.punti.length, g.colonne * g.righe);
  /* Tutto il riquadro sotto l'immagine: nessun bordo scoperto. */
  assert.ok(g.sx <= 0 && g.sy <= 0);
  assert.ok(g.sx + g.larga >= f.lato && g.sy + g.alta >= f.alto);
  /* Gli angoli sono multipli di cinque centesimi di grado. */
  for (const p of [g.punti[0], g.punti.at(-1)]) {
    assert.equal(Math.round(p.lat * 100) % 5, 0);
    assert.equal(Math.round(p.lon * 100) % 5, 0);
  }
  /* Da nord-ovest a sud-est, riga per riga. */
  assert.ok(g.punti[0].lat > g.punti.at(-1).lat);
  assert.ok(g.punti[0].lon < g.punti.at(-1).lon);
  /* Qualche pixel in piu' o in meno: stessi punti, stessa richiesta. */
  assert.equal(
    indirizzoMappaInAvanti(grigliaInAvanti(41.9, 12.5, finestra(642, 401))),
    indirizzoMappaInAvanti(g),
  );
  assert.equal(grigliaInAvanti(null, 12.5, f), null);
  assert.equal(grigliaInAvanti(41.9, 12.5, null), null);
});

test("una richiesta sola per tutti i punti, a quarti d'ora fino a tre ore", () => {
  const g = grigliaInAvanti(41.9, 12.5, finestra());
  const indirizzo = new URL(indirizzoMappaInAvanti(g));
  assert.equal(indirizzo.hostname, "api.open-meteo.com");
  assert.equal(indirizzo.searchParams.get("latitude").split(",").length, g.punti.length);
  assert.equal(indirizzo.searchParams.get("longitude").split(",").length, g.punti.length);
  assert.equal(indirizzo.searchParams.get("minutely_15"), "precipitation");
  assert.equal(
    Number(indirizzo.searchParams.get("forecast_minutely_15")),
    PASSI_IN_AVANTI * QUARTI_PER_PASSO + 1,
  );
  assert.equal(indirizzoMappaInAvanti(null), "");
});

test("sei fotogrammi, uno ogni mezz'ora dopo l'adesso, in millimetri all'ora", () => {
  const griglia = { colonne: 2, righe: 2, punti: [{}, {}, {}, {}] };
  const quarti = 13;
  const punto = (mm) => ({
    minutely_15: {
      time: Array.from({ length: quarti }, (_, i) => ADESSO + i * QUARTO),
      precipitation: Array.from({ length: quarti }, (_, i) => mm * i),
    },
  });
  const risposta = [punto(0), punto(0.1), punto(0.2), punto(0)];
  const fila = fotogrammiInAvanti(risposta, griglia, ADESSO * 1000);
  assert.equal(fila.length, PASSI_IN_AVANTI);
  assert.deepEqual(
    fila.map((f) => f.time - ADESSO),
    [1, 2, 3, 4, 5, 6].map((n) => n * 30 * 60),
  );
  /* Il secondo punto a +1 ora: 0,1 × 4 quarti = 0,4 mm in un quarto → 1,6 mm/h. */
  assert.equal(fila[1].valori[1], 1.6);
  assert.equal(fila[1].valori[0], 0);
  /* Una risposta che non torna con la griglia non diventa una mappa. */
  assert.deepEqual(fotogrammiInAvanti(risposta.slice(1), griglia, ADESSO * 1000), []);
  assert.deepEqual(fotogrammiInAvanti(null, griglia, ADESSO * 1000), []);
});

test("i colori sono la scala del radar, e sotto la soglia non c'e' colore", () => {
  assert.equal(coloreDellaPioggia(0)[3], 0);
  assert.equal(coloreDellaPioggia(0.1)[3], 0);
  /* Appena sopra la soglia sfuma, non scatta. */
  const sfuma = coloreDellaPioggia(0.3)[3];
  assert.ok(sfuma > 0 && sfuma < coloreDellaPioggia(1)[3]);
  assert.deepEqual(coloreDellaPioggia(1).slice(0, 3), [59, 139, 255]);
  assert.deepEqual(coloreDellaPioggia(40).slice(0, 3), [220, 38, 38]);
  assert.match(
    sorgente,
    /linear-gradient\(90deg,#a1d7ff,#3b8bff,#1d4ed8,#facc15,#f97316,#dc2626\)/,
  );
});

test("l'immagine sfuma la pioggia fra un punto e l'altro, poi la colora", () => {
  const griglia = { colonne: 3, righe: 3 };
  const valori = [0, 0, 0, 0, 10, 0, 0, 0, 0];
  const pixel = pixelInAvanti({ valori }, griglia, 4);
  assert.equal(pixel.larga, 9);
  assert.equal(pixel.alta, 9);
  assert.equal(pixel.dati.length, 9 * 9 * 4);
  const alfa = (x, y) => pixel.dati[(y * pixel.larga + x) * 4 + 3];
  /* Al centro piove forte, all'angolo niente. */
  assert.ok(alfa(4, 4) > 0);
  assert.equal(alfa(0, 0), 0);
  assert.equal(pixelInAvanti({ valori: [1] }, griglia), null);
});

test("nella sezione: dopo l'adesso, l'ora dice previsione, e da fermo si resta sull'adesso", () => {
  assert.match(sorgente, /strato\.dataset\.dmPrevisto = "si";/);
  assert.match(sorgente, /`\$\{ora\} · \$\{t\("previsione", "forecast"\)\}`/);
  assert.match(sorgente, /function indiceDellAdesso\(fila\)/);
  /* Gli strati in avanti si appendono dopo i misurati, mai in mezzo. */
  assert.match(sorgente, /dove\.append\(\.\.\.strati\);/);
  /* Una richiesta al piu' ogni mezz'ora, e solo col radar in vista. */
  assert.match(sorgente, /adesso - tenuta\.il < MAPPA_IN_AVANTI_OGNI/);
});
