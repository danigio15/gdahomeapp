/* «Telecamere nella plancia: falle prendere direttamente da go2rtc invece che
 * dalle entità telecamera di Home Assistant. Così il video non passa né da
 * Home Assistant né dal Supervisor.»
 *
 * Dov'è go2rtc lo sa l'add-on, che porta a lui la trattativa WebRTC; la pagina
 * gli chiede quali telecamere ha (`ponte/go2rtc/stato`) e per quelle negozia
 * da lì (`ponte/go2rtc/offerta`). Il video poi viaggia fra chi guarda e
 * go2rtc. Qui si prova la pagina:
 *
 *   · senza la risposta dell'add-on non cambia niente, per nessuna telecamera;
 *   · la diretta è il modo di percorrere la strada WebRTC, non una strada in
 *     più: se non si collega resta la strada di Home Assistant;
 *   · quello che parte verso l'add-on è l'entità e l'offerta, e basta;
 *   · una diretta che non si collega (da fuori casa) non si riprova a ogni
 *     telecamera aperta.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import {
  ATTESE,
  SA_TRASMETTERE,
  stradaScelta,
  strategieDellaTelecamera,
} from "../src/core/strategie-telecamera.js";

const {
  DIRETTE_OGNI,
  PAUSA_DELLA_RETE,
  PAUSA_DELLA_TELECAMERA,
  chiediLeDirette,
  direttaInArrivo,
  laDirettaNonVa,
  laDirettaVa,
  scordaLeDirette,
  statoDelGo2rtcDiretto,
  vaDiretta,
} = await import("../src/sections/telecamera-capacita-section.js");
const { notaDelDirettoMarkup } = await import("../src/sections/telecamera-rtsp-section.js");
const { DIRETTA_RISPONDE_ENTRO, DIRETTA_SI_COLLEGA_ENTRO, avviaDaGo2rtc } =
  await import("../src/sections/telecamera-webrtc-section.js");

const strada = (strade, nome) => strade.find((voce) => voce.nome === nome);

/* ─── La casa finta: il socket del guscio e l'add-on dall'altra parte ───── */

/* `rispondi(messaggio)` torna quello che l'add-on direbbe: un risultato, o
 * `{errore: {code, message}}`, o `undefined` per non rispondere mai. */
function casa(rispondi, telecamere = ["camera.cancello", "camera.portico"]) {
  const spediti = [];
  globalThis.msgId = 1;
  globalThis.pendingWsCallbacks = {};
  globalThis.ws = {
    readyState: 1,
    send(testo) {
      const messaggio = JSON.parse(testo);
      spediti.push(messaggio);
      const detto = rispondi(messaggio);
      if (detto === undefined) return;
      setTimeout(() => {
        const gestore = globalThis.pendingWsCallbacks[messaggio.id];
        delete globalThis.pendingWsCallbacks[messaggio.id];
        gestore?.(
          detto?.errore
            ? { id: messaggio.id, type: "result", success: false, error: detto.errore }
            : { id: messaggio.id, type: "result", success: true, result: detto },
        );
      }, 1);
    },
  };
  globalThis.getCameras = () => telecamere.map((entity) => ({ entity }));
  scordaLeDirette();
  return spediti;
}

/* Una connessione finta: ricorda cosa le si fa, e si collega se le si dice. */
class Connessione {
  static tutte = [];
  static siCollega = true;
  constructor(configurazione) {
    this.configurazione = configurazione;
    this.connectionState = "new";
    this.iceConnectionState = "new";
    this.iceGatheringState = "complete";
    this.versi = [];
    this.chiusa = false;
    this.ascolti = new Map();
    Connessione.tutte.push(this);
  }
  addTransceiver(tipo, opzioni) {
    this.versi.push([tipo, opzioni?.direction]);
  }
  async createOffer() {
    return { type: "offer", sdp: "v=0\r\ns=offerta\r\n" };
  }
  async setLocalDescription(descrizione) {
    this.localDescription = descrizione;
  }
  async setRemoteDescription(descrizione) {
    this.remota = descrizione;
    if (Connessione.siCollega)
      setTimeout(() => {
        this.connectionState = "connected";
        this.iceConnectionState = "connected";
        for (const fn of this.ascolti.get("connectionstatechange") || []) fn();
      }, 1);
  }
  addEventListener(nome, fn) {
    if (!this.ascolti.has(nome)) this.ascolti.set(nome, new Set());
    this.ascolti.get(nome).add(fn);
  }
  removeEventListener(nome, fn) {
    this.ascolti.get(nome)?.delete(fn);
  }
  close() {
    this.chiusa = true;
    this.connectionState = "closed";
  }
}
globalThis.RTCPeerConnection = Connessione;

const RISPOSTA = "v=0\r\ns=go2rtc\r\n";
const addOnConGo2rtc = (messaggio) => {
  if (messaggio.type === "ponte/go2rtc/stato")
    return {
      acceso: true,
      telecamere: messaggio.entita.filter((una) => una !== "camera.soffitta"),
    };
  if (messaggio.type === "ponte/go2rtc/offerta") return { answer: RISPOSTA };
  return { errore: { code: "unknown_command", message: "?" } };
};

/* ─── La strategia ─────────────────────────────────────────────────────── */

const DI_CASA = {
  entity_id: "camera.cancello",
  state: "idle",
  attributes: { supported_features: SA_TRASMETTERE },
};
const HLS = { frontend_stream_types: ["hls"] };
const TUTTI_E_DUE = { frontend_stream_types: ["hls", "web_rtc"] };

test("senza la diretta le strade sono quelle di prima, identiche", () => {
  for (const capacita of [null, HLS, TUTTI_E_DUE]) {
    const prima = strategieDellaTelecamera({ entity: "camera.cancello" }, DI_CASA, { capacita });
    for (const diretta of [false, undefined, null, "si", 1])
      assert.deepEqual(
        strategieDellaTelecamera({ entity: "camera.cancello" }, DI_CASA, { capacita, diretta }),
        prima,
      );
    assert.equal(
      prima.some((voce) => "diretta" in voce),
      false,
    );
  }
});

test("la diretta è il modo di percorrere la strada WebRTC, non una strada in più", () => {
  const strade = strategieDellaTelecamera({ entity: "camera.cancello" }, DI_CASA, {
    capacita: TUTTI_E_DUE,
    diretta: true,
  });
  assert.deepEqual(
    strade.map((voce) => voce.nome),
    ["WebRTC", "HLS", "MJPEG", "Istantanee"],
  );
  const webrtc = strada(strade, "WebRTC");
  assert.equal(webrtc.diretta, true);
  /* Si negozia per entità sul filo di casa, come la nativa: è quello che il
   * guscio capisce. */
  assert.equal(webrtc.nativa, true);
  assert.equal(webrtc.flusso, undefined);
  /* Il tempo è la somma: se go2rtc non si raggiunge, alla nativa resta il suo. */
  assert.equal(webrtc.attesa, ATTESE.HLS_LOCALE + ATTESE.DIRETTA);
  assert.equal(stradaScelta(strade), webrtc);
});

test("con la diretta ha il video anche chi a Home Assistant dichiara solo HLS, o niente", () => {
  for (const [capacita, stato] of [
    [HLS, DI_CASA],
    [{ frontend_stream_types: [] }, { entity_id: "camera.cancello", attributes: {} }],
  ]) {
    const strade = strategieDellaTelecamera({ entity: "camera.cancello" }, stato, {
      capacita,
      diretta: true,
    });
    const webrtc = strada(strade, "WebRTC");
    assert.equal(webrtc.salta, undefined);
    assert.equal(webrtc.diretta, true);
    /* Solo il tempo della diretta: dopo non c'è una nativa da aspettare. */
    assert.equal(webrtc.attesa, ATTESE.DIRETTA);
    assert.equal(strada(strade, "HLS").salta, "strada-gia-scelta");
  }
});

test("caduta la diretta, la fila non la rifà e torna alla strada di Home Assistant", () => {
  const strade = strategieDellaTelecamera({ entity: "camera.cancello" }, DI_CASA, {
    capacita: HLS,
    diretta: true,
    appenaCaduta: "WebRTC",
  });
  assert.equal(strada(strade, "WebRTC").salta, "appena-caduta");
  assert.equal(stradaScelta(strade).nome, "HLS");
});

test("i tempi della diretta stanno dentro quello che la strategia le ha dato", () => {
  assert.equal(DIRETTA_RISPONDE_ENTRO + DIRETTA_SI_COLLEGA_ENTRO, ATTESE.DIRETTA);
  assert.ok(DIRETTA_SI_COLLEGA_ENTRO <= 3000, "da fuori casa si perde poco");
});

/* ─── Quali telecamere vanno dirette ───────────────────────────────────── */

test("finché l'add-on non ha risposto nessuna telecamera va diretta", () => {
  casa(() => undefined);
  assert.equal(vaDiretta("camera.cancello"), false);
  assert.equal(vaDiretta(""), false);
});

test("una domanda sola per tutte le telecamere, e non più di una al minuto", async () => {
  const spediti = casa(addOnConGo2rtc, ["camera.cancello", "camera.soffitta", "camera.cancello"]);
  const adesso = 1_000_000;
  await Promise.all([chiediLeDirette(adesso), chiediLeDirette(adesso)]);
  assert.equal(spediti.length, 1);
  assert.deepEqual(spediti[0].entita, ["camera.cancello", "camera.soffitta"]);
  assert.equal(vaDiretta("camera.cancello", adesso), true);
  assert.equal(vaDiretta("camera.soffitta", adesso), false);
  assert.equal(vaDiretta("camera.mai_sentita", adesso), false);
  await chiediLeDirette(adesso + DIRETTE_OGNI - 1);
  assert.equal(spediti.length, 1);
  await chiediLeDirette(adesso + DIRETTE_OGNI + 1);
  assert.equal(spediti.length, 2);
});

test("chi il comando non lo conosce non se lo sente richiedere", async () => {
  for (const errore of [
    { code: "unknown_command", message: "Unknown command." },
    { code: "not_allowed", message: "Message type not permitted through the bridge" },
  ]) {
    const spediti = casa(() => ({ errore }));
    await chiediLeDirette(1);
    await chiediLeDirette(1 + DIRETTE_OGNI * 10, { forza: true });
    assert.equal(spediti.length, 1, errore.code);
    assert.equal(vaDiretta("camera.cancello"), false);
    assert.equal(await direttaInArrivo("camera.cancello"), false);
    assert.equal(spediti.length, 1, errore.code);
  }
});

test("con la casella vuota nell'add-on tutto resta com'era, e ogni tanto si richiede", async () => {
  const spediti = casa(() => ({ acceso: false, telecamere: [] }));
  await chiediLeDirette(1);
  assert.equal(vaDiretta("camera.cancello"), false);
  await chiediLeDirette(1 + DIRETTE_OGNI + 1);
  assert.equal(spediti.length, 2);
});

/* «Non trovo l'opzione per abilitare go2rtc.» Si accende nella scheda
 * dell'add-on, e la scheda delle Telecamere adesso lo dice: com'è, e dove. */
test("la pagina sa se nell'add-on go2rtc è acceso, spento, o se l'add-on non c'è", async () => {
  casa(() => undefined);
  assert.deepEqual(statoDelGo2rtcDiretto(), { stato: "ignoto", telecamere: 0, chieste: 0 });

  casa(() => ({ acceso: false, telecamere: [] }));
  await chiediLeDirette(1);
  assert.deepEqual(statoDelGo2rtcDiretto(), { stato: "spento", telecamere: 0, chieste: 2 });

  casa(addOnConGo2rtc, ["camera.cancello", "camera.soffitta"]);
  await chiediLeDirette(1);
  assert.deepEqual(statoDelGo2rtcDiretto(), { stato: "acceso", telecamere: 1, chieste: 2 });

  casa(() => ({ errore: { code: "unknown_command", message: "Unknown command." } }));
  await chiediLeDirette(1);
  assert.equal(statoDelGo2rtcDiretto().stato, "senza");

  /* Cambiata casa, non si sa più niente. */
  scordaLeDirette();
  assert.equal(statoDelGo2rtcDiretto().stato, "ignoto");
});

test("senza telecamere non si chiede niente, tranne che dalla scheda delle Telecamere", async () => {
  const spediti = casa(() => ({ acceso: false, telecamere: [] }), []);
  await chiediLeDirette(1);
  assert.equal(spediti.length, 0);
  assert.equal(statoDelGo2rtcDiretto().stato, "ignoto");
  await chiediLeDirette(2, { forza: true, ancheSenzaTelecamere: true });
  assert.equal(spediti.length, 1);
  assert.deepEqual(spediti[0].entita, []);
  assert.equal(statoDelGo2rtcDiretto().stato, "spento");
});

test("la scheda delle Telecamere dice com'è il video diretto e dove si accende", () => {
  const spento = notaDelDirettoMarkup({ stato: "spento" });
  assert.match(spento, /Video diretto da go2rtc: spento\./);
  assert.match(spento, /add-on GdAHome/);
  assert.match(spento, /«Avanzate» → «Indirizzo di go2rtc»/);
  /* L'esempio è un indirizzo da manuale, non quello di una casa. */
  assert.match(spento, /http:\/\/192\.0\.2\.10:1984/);

  const acceso = notaDelDirettoMarkup({ stato: "acceso", telecamere: 3, chieste: 9 });
  assert.match(acceso, /Video diretto da go2rtc: acceso\./);
  assert.match(acceso, /3 telecamere su 9/);
  const nessuna = notaDelDirettoMarkup({ stato: "acceso", telecamere: 0, chieste: 4 });
  assert.match(nessuna, /non ha ancora nessuna di queste telecamere/);
  /* Acceso e nessuna telecamera scritta: si dice che è acceso, e basta. */
  assert.match(notaDelDirettoMarkup({ stato: "acceso" }), /acceso\./);

  /* Senza add-on, o prima della risposta, non si dice niente. */
  assert.equal(notaDelDirettoMarkup({ stato: "senza" }), "");
  assert.equal(notaDelDirettoMarkup({ stato: "ignoto" }), "");
  assert.equal(notaDelDirettoMarkup(), "");
});

test("la riga sta accanto al nome del flusso, e la nota di prima non dice più il falso", () => {
  const sorgente = readFileSync(
    new URL("../src/sections/telecamera-rtsp-section.js", import.meta.url),
    "utf8",
  );
  /* Si chiede all'add-on anche senza telecamere scritte, e si forza solo la prima volta. */
  assert.match(
    sorgente,
    /chiediLeDirette\(Date\.now\(\), \{ forza: ignoto, ancheSenzaTelecamere: true \}\)/,
  );
  /* «Il nome del flusso vale solo fuori da Home Assistant» non si dice a chi
   * ha il video diretto acceso: lì quel nome serve. */
  assert.match(
    sorgente,
    /const dentro = !go2rtcRaggiungibile\(\) && statoDelGo2rtcDiretto\(\)\.stato !== "acceso";/,
  );
});

test("una telecamera fuori dalla scheda Telecamere si chiede quando serve, una volta", async () => {
  const spediti = casa(addOnConGo2rtc);
  await chiediLeDirette(Date.now());
  assert.equal(spediti.length, 1);
  /* Quelle già chieste non costano una domanda. */
  assert.equal(await direttaInArrivo("camera.cancello"), true);
  assert.equal(spediti.length, 1);
  /* Una del pannello a muro, che fra le configurate non c'è. */
  assert.equal(await direttaInArrivo("camera.citofono"), true);
  assert.equal(spediti.length, 2);
  assert.deepEqual(spediti[1].entita, ["camera.cancello", "camera.portico", "camera.citofono"]);
  assert.equal(await direttaInArrivo("camera.citofono"), true);
  assert.equal(spediti.length, 2);
  /* E niente che non sia una telecamera. */
  assert.equal(await direttaInArrivo("light.sala"), false);
  assert.equal(spediti.length, 2);
});

test("una diretta che non si collega non si riprova subito: per tutte se è la rete, per una se è lei", async () => {
  casa(addOnConGo2rtc);
  const adesso = 5_000_000;
  await chiediLeDirette(adesso);
  laDirettaNonVa("camera.cancello", {}, adesso);
  assert.equal(vaDiretta("camera.cancello", adesso + 1), false);
  assert.equal(vaDiretta("camera.portico", adesso + 1), true);
  assert.equal(vaDiretta("camera.cancello", adesso + PAUSA_DELLA_TELECAMERA + 1), true);

  laDirettaNonVa("camera.cancello", { rete: true }, adesso);
  assert.equal(vaDiretta("camera.portico", adesso + 1), false);
  assert.equal(vaDiretta("camera.portico", adesso + PAUSA_DELLA_RETE - 1), false);
  assert.equal(vaDiretta("camera.portico", adesso + PAUSA_DELLA_RETE + 1), true);
  /* E una che riesce toglie la pausa: la strada c'è. */
  laDirettaNonVa("camera.cancello", { rete: true }, adesso);
  laDirettaVa("camera.cancello");
  assert.equal(vaDiretta("camera.portico", adesso + 1), true);
});

/* ─── La trattativa ────────────────────────────────────────────────────── */

test("all'add-on partono l'entità e l'offerta, e il video arriva collegato", async () => {
  const spediti = casa(addOnConGo2rtc);
  await chiediLeDirette(Date.now());
  Connessione.tutte.length = 0;
  Connessione.siCollega = true;
  const sessione = await avviaDaGo2rtc("camera.cancello", {});
  const pc = Connessione.tutte.at(-1);
  assert.equal(sessione.pc, pc);
  assert.equal(sessione.diretta, true);
  assert.equal(sessione.idSottoscrizione, null);
  /* Senza server ICE: è la strada di chi sta in casa. */
  assert.deepEqual(pc.configurazione.iceServers, []);
  assert.deepEqual(pc.versi, [
    ["audio", "recvonly"],
    ["video", "recvonly"],
  ]);
  const offerta = spediti.at(-1);
  assert.deepEqual(Object.keys(offerta).sort(), ["entity_id", "id", "offer", "type"]);
  assert.equal(offerta.type, "ponte/go2rtc/offerta");
  assert.equal(offerta.entity_id, "camera.cancello");
  assert.equal(offerta.offer, "v=0\r\ns=offerta\r\n");
  assert.deepEqual(pc.remota, { type: "answer", sdp: RISPOSTA });
  assert.equal(pc.chiusa, false);
  sessione.chiudi();
  assert.equal(pc.chiusa, true);
});

test("se il video non si collega la connessione si chiude e per un po' non ci si riprova", async () => {
  casa(addOnConGo2rtc);
  await chiediLeDirette(Date.now());
  Connessione.tutte.length = 0;
  Connessione.siCollega = false;
  const inizio = Date.now();
  await assert.rejects(avviaDaGo2rtc("camera.cancello", {}));
  assert.ok(Date.now() - inizio < DIRETTA_SI_COLLEGA_ENTRO + 1000);
  assert.equal(Connessione.tutte.at(-1).chiusa, true);
  /* È la strada fra chi guarda e go2rtc: vale per tutte le telecamere. */
  assert.equal(vaDiretta("camera.cancello"), false);
  assert.equal(vaDiretta("camera.portico"), false);
  Connessione.siCollega = true;
});

test("se go2rtc dice di no a una telecamera, le altre restano dirette", async () => {
  casa((messaggio) =>
    messaggio.type === "ponte/go2rtc/offerta"
      ? { errore: { code: "go2rtc-ha-detto-no", message: "go2rtc ha risposto 500" } }
      : addOnConGo2rtc(messaggio),
  );
  await chiediLeDirette(Date.now());
  Connessione.tutte.length = 0;
  await assert.rejects(avviaDaGo2rtc("camera.cancello", {}), /go2rtc ha risposto 500/);
  assert.equal(Connessione.tutte.at(-1).chiusa, true);
  assert.equal(vaDiretta("camera.cancello"), false);
  assert.equal(vaDiretta("camera.portico"), true);
});

test("chiusa da chi guarda non è una caduta: non c'è niente da imparare", async () => {
  casa(addOnConGo2rtc);
  await chiediLeDirette(Date.now());
  Connessione.tutte.length = 0;
  let chiudi = null;
  const attesa = avviaDaGo2rtc(
    "camera.cancello",
    {},
    {
      quandoSiPuoChiudere: (fn) => {
        chiudi = fn;
      },
    },
  );
  assert.equal(typeof chiudi, "function");
  chiudi();
  await assert.rejects(attesa);
  assert.equal(vaDiretta("camera.cancello"), true);
});

/* ─── Dove passa ───────────────────────────────────────────────────────── */

const leggi = (percorso) => readFileSync(new URL(percorso, import.meta.url), "utf8");

test("il ponte della pagina lascia passare i due comandi", () => {
  const ponte = leggi("../src/legacy/bridge-socket.js");
  assert.match(ponte, /"ponte\/go2rtc\/stato",/);
  assert.match(ponte, /"ponte\/go2rtc\/offerta",/);
});

test("il popup e le tessere provano la diretta prima, e poi la strada di Home Assistant", () => {
  const sorgente = leggi("../src/sections/telecamera-webrtc-section.js");
  const popup = sorgente.slice(
    sorgente.indexOf("async function avviaPerIlPopup"),
    sorgente.indexOf("/** Il tempo che ha una connessione"),
  );
  assert.ok(popup.indexOf("avviaDaGo2rtc(") > 0);
  assert.ok(popup.indexOf("avviaDaGo2rtc(") < popup.indexOf("avviaWebRtcNativo("));
  /* Il popup chiuso mentre la diretta trattava non apre la strada di riserva. */
  assert.match(popup, /if \(mioGiro !== giroDelPopup\) throw errore;/);
  /* E chi non negozia in nativo lascia la strada alla fila, subito. */
  assert.match(popup, /if \(!nativa\) throw new Error\(NON_SI_COLLEGA\);/);
  const tessera = sorgente.slice(
    sorgente.indexOf("export async function provaIlVideo"),
    sorgente.indexOf("/** Tutti i video si fermano"),
  );
  assert.match(tessera, /const diretta = await direttaInArrivo\(entity\);/);
  assert.match(tessera, /if \(state\.sessioni\.get\(entity\) !== sessione\) throw errore;/);
  assert.match(tessera, /return diCasa\(\);/);
  /* Chi sceglie le strade sa della diretta dappertutto: popup, fila, guscio. */
  assert.match(
    leggi("../src/sections/telecamera-subito-section.js"),
    /diretta: vaDiretta\(clean\(cam\?\.entity\)\),/,
  );
  assert.match(leggi("../legacy/nucleo-dei-moduli.js"), /diretta: vaDiretta\(entity\),/);
});
