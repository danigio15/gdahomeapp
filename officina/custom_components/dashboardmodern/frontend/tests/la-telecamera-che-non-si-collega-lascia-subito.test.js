/* «Caricamento telecamera ancora lento.»
 *
 * Il negoziato WebRTC del popup finiva quando arrivava la risposta di Home
 * Assistant, e da li' in poi nessuno guardava se la connessione si faceva:
 * fuori casa, senza un server che faccia da ponte, non si fa mai, e il guscio
 * aspettava il primo fotogramma fino in fondo al suo tempo — dieci o
 * venticinque secondi — su una connessione gia' fallita. Poi la fila rifaceva
 * la stessa strada. E intanto, sul telefono Android, al posto del fermo
 * immagine si vedeva il triangolo «play» del video vuoto, sfocato dal velo.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const { siCollega, NON_SI_COLLEGA, COLLEGAMENTO_ENTRO } = await import(
  "../src/sections/telecamera-webrtc-section.js"
);

function pcFinta(stato = "new", ice = "new") {
  const ascolti = new Map();
  return {
    connectionState: stato,
    iceConnectionState: ice,
    addEventListener(nome, fn) {
      if (!ascolti.has(nome)) ascolti.set(nome, new Set());
      ascolti.get(nome).add(fn);
    },
    removeEventListener(nome, fn) {
      ascolti.get(nome)?.delete(fn);
    },
    cambia(stato, ice = this.iceConnectionState) {
      this.connectionState = stato;
      this.iceConnectionState = ice;
      for (const fn of ascolti.get("connectionstatechange") || []) fn();
      for (const fn of ascolti.get("iceconnectionstatechange") || []) fn();
    },
    ascoltatori: () => [...ascolti.values()].reduce((n, s) => n + s.size, 0),
  };
}

test("una connessione che si collega passa subito", async () => {
  const pc = pcFinta("connecting", "checking");
  const attesa = siCollega(pc, 1000);
  pc.cambia("connected", "connected");
  assert.equal(await attesa, pc);
  assert.equal(pc.ascoltatori(), 0);
});

test("una gia' collegata non aspetta niente", async () => {
  const pc = pcFinta("connected", "connected");
  assert.equal(await siCollega(pc, 1000), pc);
});

test("una connessione che fallisce cade subito, non al tempo del guscio", async () => {
  const pc = pcFinta("connecting", "checking");
  const inizio = Date.now();
  const attesa = siCollega(pc, 5000);
  setTimeout(() => pc.cambia("failed", "failed"), 20);
  await assert.rejects(attesa, new RegExp(NON_SI_COLLEGA));
  assert.ok(Date.now() - inizio < 1000);
  assert.equal(pc.ascoltatori(), 0);
});

test("una connessione che non si collega entro il suo tempo cade", async () => {
  const pc = pcFinta("connecting", "checking");
  const inizio = Date.now();
  await assert.rejects(siCollega(pc, 60), new RegExp(NON_SI_COLLEGA));
  assert.ok(Date.now() - inizio < 1000);
  assert.equal(pc.ascoltatori(), 0);
});

test("il tempo per collegarsi e' corto: chi si collega lo fa in un secondo o due", () => {
  assert.ok(COLLEGAMENTO_ENTRO >= 4000 && COLLEGAMENTO_ENTRO <= 8000);
});

const WEBRTC = readFileSync(
  new URL("../src/sections/telecamera-webrtc-section.js", import.meta.url),
  "utf8",
);
const SUBITO = readFileSync(
  new URL("../src/sections/telecamera-subito-section.js", import.meta.url),
  "utf8",
);

test("il popup aspetta che la connessione si colleghi, e se no la chiude", () => {
  const popup = WEBRTC.slice(
    WEBRTC.indexOf("async function avviaPerIlPopup"),
    WEBRTC.indexOf("export function fermaIlNegoziatoDelPopup"),
  );
  assert.match(popup, /await siCollega\(sessione\.pc\);/);
  assert.match(popup, /sessione\.chiudi\?\.\(\);\s*\} catch \(_error\) \{\}\s*throw errore;/);
  /* Il video passato dalla tessera e' gia' collegato: torna prima. */
  assert.ok(popup.indexOf("if (passato) return passato;") < popup.indexOf("await siCollega("));
});

test("una strada che non si collega la fila non la rifa'", () => {
  assert.match(SUBITO, /const nonSiCollega = clean\(errore\?\.message\) === NON_SI_COLLEGA;/);
  assert.match(SUBITO, /if \(nonSiCollega \|\| Number\(corta\.attesa\)/);
});

test("il video vuoto non copre il fermo col suo triangolo, e il velo non sfoca", () => {
  assert.match(SUBITO, /nodo\.setAttribute\?\.\("poster", POSTER_TRASPARENTE\)/);
  assert.match(SUBITO, /POSTER_TRASPARENTE =\s*"data:image\/gif;base64,/);
  assert.match(
    SUBITO,
    /\.dm-cam-con-fermo \.cam-video-loader-overlay\{\s*-webkit-backdrop-filter:none;backdrop-filter:none;/,
  );
});
