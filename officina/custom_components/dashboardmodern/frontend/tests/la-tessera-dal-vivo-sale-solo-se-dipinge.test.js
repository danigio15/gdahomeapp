/* «Sto avendo problema solo su queste tre telecamere: non si riescono a
 * vedere. L'immagine va e viene.»
 *
 * Nella griglia dal vivo tre riquadri restavano blu scuro: il fondo del video
 * sopra un'istantanea che c'era. La tessera dava il video per partito
 * all'evento `playing`, che suona anche senza immagini (solo audio, un flusso
 * che il browser non decodifica). Poi la connessione cadeva, tornava la foto,
 * dopo un minuto si riprovava: va e viene.
 *
 * Le regole stanno in `core/telecamera-webrtc.js` e si provano qui senza un
 * browser; con una connessione vera le prova
 * `e2e/la-tessera-dal-vivo-sale-solo-se-dipinge.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import {
  PAUSA_SENZA_IMMAGINE_MS,
  PAUSA_VIDEO_FERMO_MS,
  PAUSA_VIDEO_MS,
  VIDEO_FERMO_DOPO_MS,
  fotogrammiDelVideo,
  ilVideoDipinge,
  ilVideoSiEFermato,
  segnaSenzaImmagine,
  senzaImmagineFinoA,
} from "../src/core/telecamera-webrtc.js";

const leggi = (percorso) => readFileSync(new URL(`../src/${percorso}`, import.meta.url), "utf8");

const video = (largo, fotogrammi) => ({
  videoWidth: largo,
  ...(fotogrammi === undefined
    ? {}
    : { getVideoPlaybackQuality: () => ({ totalVideoFrames: fotogrammi }) }),
});

test("un video dipinge quando ha una misura e almeno un fotogramma", () => {
  assert.equal(ilVideoDipinge(null), false);
  /* Solo audio: il lettore suona, ma non ha una larghezza. */
  assert.equal(ilVideoDipinge(video(0, 0)), false);
  /* La misura c'e' (l'ha detta la trattativa), i fotogrammi no. */
  assert.equal(ilVideoDipinge(video(1280, 0)), false);
  assert.equal(ilVideoDipinge(video(1280, 3)), true);
  /* Dove il browser i fotogrammi non li conta, basta la misura. */
  assert.equal(ilVideoDipinge(video(640)), true);
  assert.equal(
    ilVideoDipinge({
      videoWidth: 640,
      getVideoPlaybackQuality() {
        throw new Error("no");
      },
    }),
    true,
  );
});

test("i fotogrammi si contano dove il browser li dice", () => {
  assert.equal(fotogrammiDelVideo(video(640, 42)), 42);
  assert.equal(fotogrammiDelVideo(video(640)), null);
  assert.equal(fotogrammiDelVideo(null), null);
});

test("un video che non conta piu' fotogrammi si e' fermato, dopo dodici secondi", () => {
  const memoria = { fotogrammi: 10, fermoDa: 0 };
  assert.equal(ilVideoSiEFermato(memoria, 20, 1000), false);
  assert.equal(memoria.fotogrammi, 20);
  /* Fermo: da adesso si conta. */
  assert.equal(ilVideoSiEFermato(memoria, 20, 2000), false);
  assert.equal(memoria.fermoDa, 2000);
  assert.equal(ilVideoSiEFermato(memoria, 20, 2000 + VIDEO_FERMO_DOPO_MS - 1), false);
  assert.equal(ilVideoSiEFermato(memoria, 20, 2000 + VIDEO_FERMO_DOPO_MS), true);
  /* Riparte: il conto si azzera. */
  assert.equal(ilVideoSiEFermato(memoria, 21, 2000 + VIDEO_FERMO_DOPO_MS + 1), false);
  assert.equal(memoria.fermoDa, 0);
});

test("chi non si vede non si giudica, e dove il conto manca non si sa", () => {
  const memoria = { fotogrammi: 5, fermoDa: 0 };
  ilVideoSiEFermato(memoria, 5, 1000);
  /* La scheda va dietro: il browser smette di dipingere, non la telecamera. */
  assert.equal(
    ilVideoSiEFermato(memoria, 5, 1000 + VIDEO_FERMO_DOPO_MS * 3, { siVede: false }),
    false,
  );
  assert.equal(memoria.fermoDa, 0);
  /* Tornata in vista ha di nuovo tutti i suoi dodici secondi. */
  assert.equal(ilVideoSiEFermato(memoria, 5, 100_000), false);
  assert.equal(ilVideoSiEFermato(memoria, null, 100_000 + VIDEO_FERMO_DOPO_MS * 2), false);
  assert.equal(ilVideoSiEFermato(null, 5, 0), false);
});

test("una telecamera che non dipinge resta alle istantanee, per entita' e a tempo", () => {
  const registro = new Map();
  assert.equal(senzaImmagineFinoA(registro, "camera.giardino", 1000), 0);
  const fino = segnaSenzaImmagine(registro, "camera.giardino", 1000);
  assert.equal(fino, 1000 + PAUSA_SENZA_IMMAGINE_MS);
  assert.equal(senzaImmagineFinoA(registro, " camera.giardino ", 2000), fino);
  /* Le altre no. */
  assert.equal(senzaImmagineFinoA(registro, "camera.garage", 2000), 0);
  /* E finito il tempo si riprova. */
  assert.equal(senzaImmagineFinoA(registro, "camera.giardino", fino), 0);
  assert.equal(
    segnaSenzaImmagine(registro, "camera.garage", 0, PAUSA_VIDEO_FERMO_MS),
    PAUSA_VIDEO_FERMO_MS,
  );
  assert.equal(segnaSenzaImmagine(registro, "", 0), 0);
  assert.equal(segnaSenzaImmagine(null, "camera.x", 0), 0);
  /* Piu' lunghe della pausa di una caduta: senno' e' di nuovo «va e viene». */
  assert.ok(PAUSA_SENZA_IMMAGINE_MS > PAUSA_VIDEO_MS);
  assert.ok(PAUSA_VIDEO_FERMO_MS > PAUSA_VIDEO_MS);
});

test("la tessera accende il video solo quando dipinge, e non per il solo `playing`", () => {
  const sezione = leggi("sections/telecamera-webrtc-section.js");
  const prova = sezione.slice(sezione.indexOf("export async function provaIlVideo"));
  const primo = prova.slice(
    prova.indexOf("const primoFotogramma = () => {"),
    prova.indexOf("sessione.guardaSeDipinge"),
  );
  const guardia = primo.indexOf("if (!ilVideoDipinge(video)) return;");
  const acceso = primo.indexOf('cornice.dataset.dmVideo = "on"');
  assert.ok(guardia > 0 && acceso > guardia, "prima si guarda se dipinge, poi si accende");
  assert.ok(primo.indexOf("sessione.partito = true") < guardia);
  /* Ci si ripassa quando arriva la misura e mentre suona. */
  for (const evento of ["playing", "loadeddata", "resize", "timeupdate"])
    assert.ok(prova.includes(`video.addEventListener("${evento}", primoFotogramma)`), evento);
  /* Chi poco fa si e' collegato senza dipingere non si rinegozia. */
  assert.match(prova, /if \(senzaImmagineFinoA\(state\.senzaImmagine, entity\)\) return false;/);
  /* E a tempo scaduto, partito ma senza immagini, va alle istantanee a lungo. */
  assert.match(
    prova,
    /caduta\(\{ senzaImmagine: sessione\.partito \? PAUSA_SENZA_IMMAGINE_MS : 0 \}\)/,
  );
});

test("lo sguardo ai video lo da' chi tiene la griglia: nessun orologio nuovo", () => {
  const sezione = leggi("sections/telecamera-webrtc-section.js");
  assert.doesNotMatch(sezione, /setInterval\(/);
  const sguardo = sezione.slice(
    sezione.indexOf("export function sorvegliaIVideo"),
    sezione.indexOf("export function scordaLeSenzaImmagine"),
  );
  assert.match(sguardo, /if \(sessione\.partito\) sessione\.guardaSeDipinge\?\.\(\);/);
  assert.match(sguardo, /sessione\.cade\?\.\(\{ senzaImmagine: PAUSA_VIDEO_FERMO_MS \}\)/);
  const live = leggi("sections/live-ui-section.js");
  const flussi = live.slice(live.indexOf("export function sorvegliaIFlussi"));
  assert.match(flussi.slice(0, 900), /sorvegliaIVideo\(adesso\)/);
});

test("la risposta del dialetto vecchio torna col suo a capo in fondo", () => {
  /* `clean` lo toglie, e senza quello il browser rifiuta l'ultima riga
   * («Invalid SDP line»): la telecamera non si collegava mai. */
  const sezione = leggi("sections/telecamera-webrtc-section.js");
  const vecchia = sezione.slice(
    sezione.indexOf("function offertaVecchia"),
    sezione.indexOf("export async function avviaWebRtcNativo"),
  );
  assert.match(vecchia, /sdp: `\$\{answer\}\\r\\n`/);
});
