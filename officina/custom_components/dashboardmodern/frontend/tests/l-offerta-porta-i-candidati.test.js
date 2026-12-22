/* «Non mi funziona più il WebRTC»: da fuori casa, tutte le telecamere in MJPEG.
 *
 * La trattativa riusciva e il video non arrivava. Gli indirizzi a cui farsi
 * trovare la plancia li mandava dopo l'offerta, uno per uno, e l'integrazione
 * di Frigate quelli li butta: go2rtc non sapeva dove fosse chi guarda, e da
 * fuori casa restava solo la porta 8555 aperta sul router.
 *
 * Qui si prova che l'offerta li porta con sé:
 *   · quali candidati bastano, secondo i server che Home Assistant dà;
 *   · l'offerta parte appena ci sono, senza aspettare la fine della raccolta;
 *   · una raccolta che non dà niente non ferma l'offerta oltre il tetto;
 *   · quelli arrivati dopo si mandano ancora, e nessuno due volte.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  CANDIDATI_ENTRO,
  candidatiCheBastano,
  tipoDelCandidato,
} from "../src/core/telecamera-webrtc.js";

globalThis.document = {
  createElement: () => ({}),
  getElementById: () => null,
  addEventListener() {},
  head: { appendChild() {} },
  querySelector: () => null,
};

const { avviaWebRtcNativo, candidatiNellOfferta } =
  await import("../src/sections/telecamera-webrtc-section.js");

const riga = (tipo, indirizzo = "192.0.2.10") =>
  `candidate:1 1 udp 2113937151 ${indirizzo} 50000 typ ${tipo} generation 0`;

const STUN = [{ urls: "stun:stun.example.org:3478" }];
const TURN = [
  { urls: "stun:stun.example.org:3478" },
  { urls: ["turn:turn.example.org:3478"], username: "u", credential: "c" },
];

test("il tipo di un candidato si legge dalla sua riga", () => {
  assert.equal(tipoDelCandidato(riga("host")), "host");
  assert.equal(tipoDelCandidato(riga("srflx")), "srflx");
  assert.equal(tipoDelCandidato({ candidate: riga("relay") }), "relay");
  assert.equal(tipoDelCandidato(""), "");
  assert.equal(tipoDelCandidato(null), "");
});

test("con un TURN si aspetta il relay, con uno STUN lo srflx, senza server il primo", () => {
  assert.equal(candidatiCheBastano(new Set(["host"]), TURN), false);
  assert.equal(candidatiCheBastano(new Set(["host", "srflx"]), TURN), false);
  assert.equal(candidatiCheBastano(new Set(["host", "srflx", "relay"]), TURN), true);
  assert.equal(candidatiCheBastano(new Set(["host"]), STUN), false);
  assert.equal(candidatiCheBastano(new Set(["host", "srflx"]), STUN), true);
  assert.equal(candidatiCheBastano(new Set(), []), false);
  assert.equal(candidatiCheBastano(new Set(["host"]), []), true);
  assert.equal(candidatiCheBastano(["srflx"], STUN), true);
});

/* ─── La connessione finta: raccoglie i candidati col suo tempo ─────────── */

class Connessione {
  static tutte = [];
  /** `[dopo quanti ms, tipo]`; `null` come tipo e' la raccolta che finisce. */
  static raccolta = [];
  constructor(configurazione) {
    this.configurazione = configurazione;
    this.connectionState = "new";
    this.signalingState = "stable";
    this.iceGatheringState = "new";
    this.raccolti = [];
    this.ascolti = new Map();
    this.onicecandidate = null;
    Connessione.tutte.push(this);
  }
  addTransceiver() {}
  async createOffer() {
    return { type: "offer", sdp: "v=0\r\ns=offerta\r\n" };
  }
  get localDescription() {
    if (!this.offerta) return null;
    return {
      type: "offer",
      sdp: this.offerta.sdp + this.raccolti.map((una) => `a=${una}\r\n`).join(""),
    };
  }
  async setLocalDescription(descrizione) {
    this.offerta = descrizione;
    this.iceGatheringState = "gathering";
    for (const [dopo, tipo] of Connessione.raccolta)
      setTimeout(() => {
        if (this.signalingState === "closed") return;
        if (tipo === null) {
          this.iceGatheringState = "complete";
          this.#di("icegatheringstatechange", {});
          this.#di("icecandidate", { candidate: null });
          return;
        }
        const candidato = { candidate: riga(tipo), sdpMid: "0", sdpMLineIndex: 0 };
        this.raccolti.push(candidato.candidate);
        this.#di("icecandidate", { candidate: candidato });
      }, dopo);
  }
  #di(nome, evento) {
    for (const fn of this.ascolti.get(nome) || []) fn(evento);
    this[`on${nome}`]?.(evento);
  }
  async setRemoteDescription(descrizione) {
    this.currentRemoteDescription = descrizione;
  }
  addEventListener(nome, fn) {
    if (!this.ascolti.has(nome)) this.ascolti.set(nome, new Set());
    this.ascolti.get(nome).add(fn);
  }
  removeEventListener(nome, fn) {
    this.ascolti.get(nome)?.delete(fn);
  }
  close() {
    this.signalingState = "closed";
    this.connectionState = "closed";
  }
}
globalThis.RTCPeerConnection = Connessione;

/* ─── Home Assistant finto: i server ICE, e l'offerta come sottoscrizione ── */

function casa(iceServers) {
  const spediti = [];
  globalThis.msgId = 1;
  globalThis.pendingWsCallbacks = {};
  const torna = (id, messaggio) =>
    setTimeout(() => globalThis.pendingWsCallbacks[id]?.({ id, ...messaggio }), 1);
  globalThis.ws = {
    readyState: 1,
    send(testo) {
      const messaggio = JSON.parse(testo);
      spediti.push({ ...messaggio, quando: Date.now() });
      if (messaggio.type === "camera/webrtc/get_client_config") {
        const gestore = globalThis.pendingWsCallbacks[messaggio.id];
        delete globalThis.pendingWsCallbacks[messaggio.id];
        setTimeout(
          () =>
            gestore?.({
              id: messaggio.id,
              type: "result",
              success: true,
              result: { configuration: { iceServers } },
            }),
          1,
        );
      } else if (messaggio.type === "camera/webrtc/offer") {
        torna(messaggio.id, { type: "result", success: true, result: null });
        torna(messaggio.id, { type: "event", event: { type: "session", session_id: "s1" } });
        torna(messaggio.id, {
          type: "event",
          event: { type: "answer", answer: "v=0\r\ns=risposta\r\n" },
        });
      }
    },
  };
  return spediti;
}

const tipiNellOfferta = (offerta) =>
  [...String(offerta).matchAll(/a=candidate:.* typ ([a-z]+)/g)].map((trovato) => trovato[1]);

test("con un TURN l'offerta parte col relay dentro, senza aspettare la fine della raccolta", async () => {
  const spediti = casa(TURN);
  /* La raccolta non finisce mai: come quando un server non risponde. */
  Connessione.raccolta = [
    [1, "host"],
    [8, "srflx"],
    [25, "relay"],
  ];
  const inizio = Date.now();
  const sessione = await avviaWebRtcNativo("camera.fuori_con_turn", null, { attesa: 3000 });
  const offerta = spediti.find((uno) => uno.type === "camera/webrtc/offer");
  assert.deepEqual(tipiNellOfferta(offerta.offer), ["host", "srflx", "relay"]);
  assert.ok(offerta.quando - inizio < CANDIDATI_ENTRO / 2, "non ha aspettato il tetto");
  /* Quelli dentro l'offerta non si rimandano uno per uno. */
  await new Promise((fatto) => setTimeout(fatto, 20));
  assert.equal(spediti.filter((uno) => uno.type === "camera/webrtc/candidate").length, 0);
  sessione.chiudi();
});

test("con solo uno STUN basta lo srflx", async () => {
  const spediti = casa(STUN);
  Connessione.raccolta = [
    [1, "host"],
    [10, "srflx"],
  ];
  const inizio = Date.now();
  const sessione = await avviaWebRtcNativo("camera.fuori_con_stun", null, { attesa: 3000 });
  const offerta = spediti.find((uno) => uno.type === "camera/webrtc/offer");
  assert.deepEqual(tipiNellOfferta(offerta.offer), ["host", "srflx"]);
  assert.ok(offerta.quando - inizio < CANDIDATI_ENTRO / 2);
  sessione.chiudi();
});

test("i candidati arrivati dopo l'offerta si mandano ancora, uno per uno", async () => {
  const spediti = casa(STUN);
  Connessione.raccolta = [
    [1, "host"],
    [5, "srflx"],
    [60, "relay"],
  ];
  const sessione = await avviaWebRtcNativo("camera.fuori_e_dopo", null, { attesa: 3000 });
  await new Promise((fatto) => setTimeout(fatto, 90));
  const dopo = spediti.filter((uno) => uno.type === "camera/webrtc/candidate");
  assert.equal(dopo.length, 1);
  assert.equal(tipoDelCandidato(dopo[0].candidate), "relay");
  assert.equal(dopo[0].session_id, "s1");
  sessione.chiudi();
});

test("una raccolta che finisce presto non aspetta altro", async () => {
  const spediti = casa(TURN);
  Connessione.raccolta = [
    [1, "host"],
    [6, null],
  ];
  const inizio = Date.now();
  const sessione = await avviaWebRtcNativo("camera.in_casa", null, { attesa: 3000 });
  const offerta = spediti.find((uno) => uno.type === "camera/webrtc/offer");
  assert.deepEqual(tipiNellOfferta(offerta.offer), ["host"]);
  assert.ok(offerta.quando - inizio < CANDIDATI_ENTRO / 2);
  sessione.chiudi();
});

test("una raccolta che non dà niente non ferma l'offerta oltre il tetto", async () => {
  const pc = new Connessione({});
  Connessione.raccolta = [];
  await pc.setLocalDescription({ type: "offer", sdp: "v=0\r\n" });
  const inizio = Date.now();
  await candidatiNellOfferta(pc, TURN, 40);
  const durata = Date.now() - inizio;
  assert.ok(durata >= 30 && durata < 400, `ha aspettato ${durata} ms`);
  /* E non lascia ascolti appesi alla connessione. */
  assert.equal(pc.ascolti.get("icecandidate").size, 0);
  assert.equal(pc.ascolti.get("icegatheringstatechange").size, 0);
});

test("chiusa mentre raccoglie, non tratta più", async () => {
  const spediti = casa(TURN);
  Connessione.raccolta = [[1, "host"]];
  let chiudi = null;
  const attesa = avviaWebRtcNativo("camera.chiusa_presto", null, {
    attesa: 3000,
    quandoSiPuoChiudere: (fn) => {
      chiudi = fn;
    },
  });
  await new Promise((fatto) => setTimeout(fatto, 30));
  const quando = Date.now();
  chiudi();
  await assert.rejects(attesa, /closed/);
  assert.ok(Date.now() - quando < CANDIDATI_ENTRO / 2, "non ha aspettato il tetto per accorgersene");
  assert.equal(spediti.filter((uno) => uno.type === "camera/webrtc/offer").length, 0);
});
