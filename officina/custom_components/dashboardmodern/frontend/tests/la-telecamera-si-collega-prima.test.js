/* «Cerca di velocizzare il collegamento alle telecamere.»
 *
 * Due giri in meno fra il tocco e il video:
 * - il video della tessera che sta già trasmettendo in WebRTC passa al popup
 *   così com'è, invece di essere buttato e rinegoziato da capo;
 * - i server ICE si tengono per qualche minuto e si chiedono in anticipo
 *   (lo prova la e2e `la-telecamera-si-collega-prima.spec.js`).
 */
import assert from "node:assert/strict";
import test from "node:test";

const KEY = "__DASHBOARDMODERN_TELECAMERA_WEBRTC__";
const { passaIlVideoDellaTessera, DURATA_DEI_SERVER_ICE } = await import(
  "../src/sections/telecamera-webrtc-section.js"
);

const videoFinto = () => ({
  srcObject: null,
  muted: false,
  parentElement: { dataset: { dmVideo: "on" } },
  setAttribute() {},
  removeAttribute() {},
  play: async () => {},
});

test("il WebRTC vivo della tessera passa al popup senza un negoziato nuovo", () => {
  const flusso = { id: "flusso" };
  const pc = { connectionState: "connected" };
  const tessera = videoFinto();
  tessera.srcObject = flusso;
  let chiusa = false;
  globalThis[KEY].sessioni.set("camera.ingresso", {
    entity: "camera.ingresso",
    video: tessera,
    viva: true,
    pc,
    idSottoscrizione: 41,
    chiudi: () => {
      chiusa = true;
    },
    timer: 0,
  });
  const popup = videoFinto();
  assert.equal(passaIlVideoDellaTessera("camera.ingresso", popup), pc);
  assert.equal(popup.srcObject, flusso);
  assert.equal(tessera.srcObject, null);
  assert.equal(globalThis[KEY].sessioni.has("camera.ingresso"), false);
  /* La connessione adesso è del popup: la chiude la sua pulizia. */
  assert.equal(globalThis._dmNativeSubId, 41);
  assert.equal(chiusa, false);
});

test("una tessera che non trasmette, o non è collegata, non passa niente", () => {
  const popup = videoFinto();
  assert.equal(passaIlVideoDellaTessera("camera.nessuna", popup), null);
  const tessera = videoFinto();
  tessera.srcObject = { id: "flusso" };
  globalThis[KEY].sessioni.set("camera.retro", {
    video: tessera,
    viva: true,
    pc: { connectionState: "connecting" },
    timer: 0,
  });
  assert.equal(passaIlVideoDellaTessera("camera.retro", popup), null);
  assert.equal(popup.srcObject, null);
  /* E la tessera resta sua. */
  assert.equal(globalThis[KEY].sessioni.has("camera.retro"), true);
  globalThis[KEY].sessioni.delete("camera.retro");
});

test("i server ICE si tengono qualche minuto, non di più", () => {
  assert.ok(DURATA_DEI_SERVER_ICE >= 60_000);
  assert.ok(DURATA_DEI_SERVER_ICE <= 10 * 60_000);
});
