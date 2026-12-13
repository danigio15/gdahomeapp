/* «Sistema le telecamere nere entrando e uscendo dalla sezione e cerca di
 * migliorare il discorso CPU.»
 *
 * Tre cose sul muro delle telecamere, e la regola che le tiene insieme:
 *
 *   · il video di una tessera che si spegne lascia nell'immagine il suo
 *     ultimo fotogramma — uscendo e rientrando non si riparte dal buio;
 *   · il video sta sopra la foto, non sotto;
 *   · il fotogramma si chiede solo alle tessere che si vedono, e il video di
 *     una tessera fuori vista si ferma.
 *
 * La geometria si prova qui; il resto, col video vero, in
 * `e2e/le-telecamere-non-diventano-nere-cambiando-sezione.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import {
  MARGINE_IN_VISTA,
  doveStaLaTessera,
  vaChiestoIlFotogramma,
} from "../src/core/tessera-in-vista.js";

const leggi = (nome) => readFileSync(new URL(`../src/${nome}`, import.meta.url), "utf8");
const WEBRTC = leggi("sections/telecamera-webrtc-section.js");
const LIVE = leggi("sections/live-ui-section.js");
const SICUREZZA = leggi("sections/security-showcase-section.js");

const TELEFONO = { alto: 800, largo: 390 };
const tessera = (top, { left = 0, width = 390, height = 220 } = {}) => ({
  top,
  left,
  width,
  height,
});

test("una tessera sullo schermo sta dentro, anche solo per un pezzo", () => {
  assert.equal(doveStaLaTessera(tessera(100), TELEFONO), "dentro");
  assert.equal(doveStaLaTessera(tessera(-200), TELEFONO), "dentro");
  assert.equal(doveStaLaTessera(tessera(790), TELEFONO), "dentro");
});

test("quella che sta per entrare conta gia': il margine", () => {
  assert.equal(doveStaLaTessera(tessera(800 + MARGINE_IN_VISTA - 1), TELEFONO), "dentro");
  assert.equal(doveStaLaTessera(tessera(800 + MARGINE_IN_VISTA + 1), TELEFONO), "fuori");
  assert.equal(doveStaLaTessera(tessera(-220 - MARGINE_IN_VISTA + 1), TELEFONO), "dentro");
  assert.equal(doveStaLaTessera(tessera(-220 - MARGINE_IN_VISTA - 1), TELEFONO), "fuori");
});

test("sotto e sopra lo schermo sta fuori, e anche di lato", () => {
  assert.equal(doveStaLaTessera(tessera(2000), TELEFONO), "fuori");
  assert.equal(doveStaLaTessera(tessera(-2000), TELEFONO), "fuori");
  assert.equal(doveStaLaTessera(tessera(100, { left: 900 }), TELEFONO), "fuori");
  assert.equal(doveStaLaTessera(tessera(100, { left: -900 }), TELEFONO), "fuori");
});

test("una tessera che non occupa spazio e' nascosta", () => {
  assert.equal(doveStaLaTessera(tessera(0, { width: 0, height: 0 }), TELEFONO), "nascosta");
});

test("senza misure non si nasconde niente a nessuno", () => {
  assert.equal(doveStaLaTessera(null, TELEFONO), "dentro");
  assert.equal(doveStaLaTessera(tessera(5000), {}), "dentro");
  assert.equal(doveStaLaTessera(tessera(5000), { alto: 0, largo: 0 }), "dentro");
});

test("il fotogramma: sempre a chi si vede, una volta sola a chi sta fuori, mai a chi e' nascosto", () => {
  assert.equal(vaChiestoIlFotogramma("dentro", true), true);
  assert.equal(vaChiestoIlFotogramma("dentro", false), true);
  assert.equal(vaChiestoIlFotogramma("fuori", false), true);
  assert.equal(vaChiestoIlFotogramma("fuori", true), false);
  assert.equal(vaChiestoIlFotogramma("nascosta", false), false);
  assert.equal(vaChiestoIlFotogramma("nascosta", true), false);
});

test("il muro usa quella regola, e chi forza le chiede tutte", () => {
  assert.match(
    LIVE,
    /import \{ doveStaLaTessera, vaChiestoIlFotogramma \} from "\.\.\/core\/tessera-in-vista\.js";/,
  );
  assert.match(LIVE, /function telecamereDaChiedere\([\s\S]{0,200}if \(force\) return cameras;/);
  assert.match(LIVE, /await Promise\.all\(daChiedere\.map\(loadCameraImage\)\);/);
  /* Chi scorre non aspetta il giro dopo, e non fa ripartire una domanda fresca. */
  assert.match(LIVE, /refreshCameraThumbnails\(\{ soloNuove: true \}\)/);
  assert.match(LIVE, /adesso - \(chiestaIl\.get\(image\) \|\| 0\) >= CAMERA_REFRESH_MS/);
});

test("i video fuori vista si fermano dopo un po', non a ogni passaggio", () => {
  assert.match(WEBRTC, /export const FUORI_VISTA_PER = 15_000;/);
  assert.match(WEBRTC, /export function fermaIVideoFuoriVista\(seSiVede, adesso = Date\.now\(\)\)/);
  assert.match(WEBRTC, /if \(adesso - sessione\.fuoriDal < FUORI_VISTA_PER\) continue;/);
  assert.match(
    LIVE,
    /if \(!force\) fermaIVideoFuoriVista\(\(image\) => doveSta\(image\) === "dentro", adesso\);/,
  );
});

test("spegnendo il video l'ultimo fotogramma resta nella tessera", () => {
  const spegni = WEBRTC.slice(
    WEBRTC.indexOf("function spegniSessione"),
    WEBRTC.indexOf("export async function provaIlVideo"),
  );
  /* Prima il fermo immagine, poi si chiude la connessione. */
  const fermo = spegni.indexOf("if (sessione.viva) tieniLUltimoFotogramma(video, image);");
  assert.ok(fermo > 0);
  assert.ok(fermo < spegni.indexOf("sessione.chiudi?.();"));
  /* E anche quando il video passa al popup. */
  assert.match(WEBRTC, /tieniLUltimoFotogramma\(tessera\.video, tessera\.image\);/);
  /* Il fermo immagine chiude un MJPEG rimasto sotto. */
  assert.match(WEBRTC, /delete image\.dataset\.dmCameraStream;\s*image\.src = fermo;/);
});

test("il video sta sopra la foto", () => {
  assert.match(
    SICUREZZA,
    /\.dm-cam-feed>video\.dm-cam-video\{\s*position:absolute;inset:0;z-index:1;/,
  );
});

test("una telecamera di solo video in pausa tiene il suo segno, e riprova", () => {
  assert.match(LIVE, /if \(!videoInPausa\(image\)\) delete image\.dataset\.dmSoloVideo;/);
});
