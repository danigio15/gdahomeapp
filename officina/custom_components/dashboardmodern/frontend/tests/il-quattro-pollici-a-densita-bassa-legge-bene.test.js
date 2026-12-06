import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { eCompatto, scala } from "../src/core/plancia-a-muro.js";

/* «Su questo dispositivo devi aggiustare i caratteri, sono piccoli»: un
 * 4 pollici quadrato (480x480) con la densita' bassa. La WebView da' alla
 * pagina 640 pixel per lato (un pixel della pagina vale 0,75 dello schermo):
 * il pannello passava alla forma da tablet, con la scala a 0,5. */

const dimensioneDelTesto = (lato, pixel) => scala("orizzontale", lato, lato, pixel) * pixel;

test("il 4 pollici a densita' bassa e' compatto, come l'NSPanel da 4 pollici", () => {
  assert.equal(eCompatto(640, 640, 0.75), true);
  assert.equal(eCompatto(480, 480, 1), true);
});

test("i testi, sullo schermo, hanno la stessa misura del 4 pollici a densita' normale", () => {
  const nsPanel = dimensioneDelTesto(480, 1);
  const basso = dimensioneDelTesto(640, 0.75);
  assert.ok(Math.abs(basso - nsPanel) < 0.01, `${basso} contro ${nsPanel}`);
  /* Il disegno compatto e' largo 420 in tutti e due. */
  assert.ok(Math.abs(640 / scala("orizzontale", 640, 640, 0.75) - 420) < 1);
});

test("sopra un pixel non cambia niente: tablet e 7 pollici restano come prima", () => {
  assert.equal(eCompatto(1280, 800, 2), false);
  assert.equal(eCompatto(1280, 800), false);
  assert.equal(eCompatto(960, 540, 2), true);
  assert.equal(scala("orizzontale", 1280, 800, 2), scala("orizzontale", 1280, 800));
  assert.equal(scala("orizzontale", 480, 480, 1.5), scala("orizzontale", 480, 480));
  /* Un tablet vero a densita' bassa (1280x800 nella pagina, 960x600 sullo
   * schermo) non diventa compatto. */
  assert.equal(eCompatto(1280, 800, 0.75), false);
});

test("la plancia a muro passa il pixel dello schermo alla misura", () => {
  const muro = readFileSync(new URL("../src/sections/plancia-a-muro-section.js", import.meta.url), "utf8");
  assert.match(muro, /eCompatto\(larghezza, altezza, pixel\)/);
  assert.match(muro, /scala\(v, larghezza, altezza, pixel\)/);
});

test("sullo schermo rado i nomi delle schede vanno a capo invece di finire coi puntini", () => {
  const muro = readFileSync(new URL("../src/sections/plancia-a-muro-section.js", import.meta.url), "utf8");
  assert.match(muro, /attributoSeCambia\(nodo, "data-radi", pixel < 1 \? "1" : ""\)/);
  assert.match(muro, /\[data-radi="1"\] \.mu-osw\{letter-spacing:\.03em\}/);
  assert.match(muro, /\[data-radi="1"\] \.mu-card\.mu-fam:not\(\.mu-tapparella\) \.mu-fam-nome\.mu-osw\{[^}]*-webkit-line-clamp:3;[^}]*white-space:normal/);
});
