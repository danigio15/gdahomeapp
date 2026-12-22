/* «Ho bisogno di attivare su una telecamera anche la possibilità di parlare.»
 *
 * Qui si prova:
 *   · la scelta della telecamera, spenta di serie;
 *   · la risposta di go2rtc letta per sapere se la voce arriva davvero;
 *   · la voce dritta da go2rtc: una connessione di solo audio, nei due versi,
 *     col microfono dentro, che non tocca la strada del video;
 *   · una telecamera che non ascolta (sorgente `ffmpeg:` senza `tapo://`) lo
 *     dice, invece di far finta di parlare;
 *   · il tasto e la casella: cosa dicono, e dove stanno.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  PERCHE_NON_PARLA,
  laRispostaAscolta,
  percheNonParla,
  puoParlare,
} from "../src/core/telecamera-parla.js";

/* Il documento si legge una volta, quando i moduli si caricano: quello finto
 * c'è da subito, e ogni prova gli dice come rispondere. */
let documento = {};
globalThis.document = {
  createElement: (...a) => documento.createElement?.(...a),
  getElementById: (...a) => documento.getElementById?.(...a) ?? null,
  addEventListener() {},
  head: { appendChild() {} },
  querySelector: () => null,
};

const { chiediLeDirette, scordaLeDirette, vaDiretta } =
  await import("../src/sections/telecamera-capacita-section.js");
const { apriLaVoce } = await import("../src/sections/telecamera-webrtc-section.js");
const { tastoMarkup, mettiIlTasto, togliIlTasto, arricchisci, avvolgiIlPopup } =
  await import("../src/sections/telecamera-parla-section.js");

/* La risposta di go2rtc: l'audio dice se riceve la nostra voce. */
const risposta = (audio = "sendrecv") =>
  [
    "v=0",
    "o=- 1 1 IN IP4 0.0.0.0",
    "s=go2rtc",
    "t=0 0",
    "m=audio 9 UDP/TLS/RTP/SAVPF 8",
    "c=IN IP4 0.0.0.0",
    "a=mid:0",
    `a=${audio}`,
    "a=rtpmap:8 PCMA/8000",
    "",
  ].join("\r\n");

test("«Si può parlare» è spento di serie, e si accende solo a parole chiare", () => {
  assert.equal(puoParlare(), false);
  assert.equal(puoParlare({}), false);
  assert.equal(puoParlare({ parla: false }), false);
  assert.equal(puoParlare({ parla: "no" }), false);
  for (const si of [true, "true", 1, "1"]) assert.equal(puoParlare({ parla: si }), true);
});

test("la risposta dice se la voce arriva: chi riceve sì, chi manda soltanto no", () => {
  assert.equal(laRispostaAscolta(risposta("sendrecv")), true);
  assert.equal(laRispostaAscolta(risposta("recvonly")), true);
  /* Senza direzione vale sendrecv. */
  assert.equal(laRispostaAscolta(risposta("mid:x")), true);
  assert.equal(laRispostaAscolta(risposta("sendonly")), false);
  assert.equal(laRispostaAscolta(risposta("inactive")), false);
  assert.equal(laRispostaAscolta(risposta().replace("m=audio 9", "m=audio 0")), false);
  assert.equal(laRispostaAscolta(""), false);
  assert.equal(laRispostaAscolta(undefined), false);
});

test("dall'errore alla frase: microfono negato, assente, telecamera che non ascolta", () => {
  assert.equal(percheNonParla({ name: "NotAllowedError" }), PERCHE_NON_PARLA.MICROFONO_NEGATO);
  assert.equal(percheNonParla({ name: "NotFoundError" }), PERCHE_NON_PARLA.SENZA_MICROFONO);
  assert.equal(
    percheNonParla(new Error(PERCHE_NON_PARLA.NON_ASCOLTA)),
    PERCHE_NON_PARLA.NON_ASCOLTA,
  );
  assert.equal(percheNonParla(new Error("timeout-webrtc")), PERCHE_NON_PARLA.NON_SI_COLLEGA);
});

/* ─── La casa finta ──────────────────────────────────────────────────────── */

function casa(rispondi, telecamere = ["camera.salotto"]) {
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

class Connessione {
  static tutte = [];
  constructor(configurazione) {
    this.configurazione = configurazione;
    this.connectionState = "new";
    this.iceGatheringState = "complete";
    this.versi = [];
    this.chiusa = false;
    this.ascolti = new Map();
    Connessione.tutte.push(this);
  }
  addTransceiver(cosa, opzioni) {
    this.versi.push([typeof cosa === "string" ? cosa : `traccia:${cosa.kind}`, opzioni?.direction]);
  }
  async createOffer() {
    return { type: "offer", sdp: "v=0\r\ns=offerta\r\n" };
  }
  async setLocalDescription(descrizione) {
    this.localDescription = descrizione;
  }
  async setRemoteDescription(descrizione) {
    this.currentRemoteDescription = descrizione;
    setTimeout(() => {
      this.connectionState = "connected";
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

const microfonoFinto = () => {
  const traccia = {
    kind: "audio",
    fermata: false,
    stop() {
      this.fermata = true;
    },
  };
  return { traccia, getAudioTracks: () => [traccia], getTracks: () => [traccia] };
};

const addOn = (audio) => (messaggio) => {
  if (messaggio.type === "ponte/go2rtc/stato")
    return { acceso: true, telecamere: messaggio.entita };
  if (messaggio.type === "ponte/go2rtc/offerta") return { answer: risposta(audio) };
  return { errore: { code: "unknown_command", message: "?" } };
};

test("la voce va dritta a go2rtc: solo audio, nei due versi, col microfono", async () => {
  const spediti = casa(addOn("sendrecv"));
  await chiediLeDirette(Date.now());
  Connessione.tutte.length = 0;
  const microfono = microfonoFinto();
  const sessione = await apriLaVoce("camera.salotto", microfono);
  const pc = Connessione.tutte.at(-1);
  assert.equal(sessione.pc, pc);
  /* Niente video: quello si sta già guardando, su un'altra connessione. */
  assert.deepEqual(pc.versi, [["traccia:audio", "sendrecv"]]);
  const offerta = spediti.at(-1);
  assert.equal(offerta.type, "ponte/go2rtc/offerta");
  assert.equal(offerta.entity_id, "camera.salotto");
  sessione.chiudi();
  assert.equal(pc.chiusa, true);
  /* E la strada del video resta com'era. */
  assert.equal(vaDiretta("camera.salotto"), true);
});

test("una telecamera che non ascolta lo dice, e la voce non resta aperta", async () => {
  casa(addOn("sendonly"));
  await chiediLeDirette(Date.now());
  Connessione.tutte.length = 0;
  await assert.rejects(apriLaVoce("camera.salotto", microfonoFinto()), (errore) => {
    assert.equal(errore.message, PERCHE_NON_PARLA.NON_ASCOLTA);
    return true;
  });
  assert.ok(Connessione.tutte.every((pc) => pc.chiusa));
  /* Non è colpa del video: la diretta per il video non va in pausa. */
  assert.equal(vaDiretta("camera.salotto"), true);
});

/* ─── Il tasto e la casella ──────────────────────────────────────────────── */

test("il tasto dice cosa fa, e sotto perché non è partito", () => {
  const fermo = tastoMarkup();
  assert.match(fermo, /data-stato="fermo"/);
  assert.match(fermo, /aria-pressed="false"/);
  assert.doesNotMatch(fermo, /dm-parla-perche/);
  const parla = tastoMarkup({ stato: "parla" });
  assert.match(parla, /aria-pressed="true"/);
  const apre = tastoMarkup({ stato: "apre" });
  assert.match(apre, / disabled/);
  const nonAscolta = tastoMarkup({ errore: PERCHE_NON_PARLA.NON_ASCOLTA });
  assert.match(nonAscolta, /dm-parla-perche/);
  assert.match(nonAscolta, /tapo:\/\//);
  assert.match(tastoMarkup({ errore: PERCHE_NON_PARLA.SENZA_HTTPS }), /HTTPS/);
});

test("il tasto va solo nel popup, e solo per la telecamera che parla", () => {
  const messi = [];
  const tolti = [];
  const fintoNodo = (id) => ({
    id,
    after(nodo) {
      messi.push(nodo);
    },
  });
  const elementi = new Map();
  documento = {
    createElement: () => {
      const nodo = {
        set id(valore) {
          this._id = valore;
          elementi.set(valore, this);
        },
        get id() {
          return this._id;
        },
        remove() {
          tolti.push(this._id);
          elementi.delete(this._id);
        },
        innerHTML: "",
      };
      return nodo;
    },
    getElementById: (id) => elementi.get(id) || null,
  };
  try {
    /* Il Colpo d'occhio usa lo stesso motore in un suo riquadro: niente tasto. */
    assert.equal(mettiIlTasto({ entity: "camera.salotto", parla: true }, fintoNodo("c3")), false);
    /* Nel popup senza la scelta: niente tasto. */
    assert.equal(mettiIlTasto({ entity: "camera.salotto" }, fintoNodo("details-list")), false);
    assert.equal(messi.length, 0);
    /* Con la scelta sì, e una volta sola. */
    assert.equal(
      mettiIlTasto({ entity: "camera.salotto", parla: true }, fintoNodo("details-list")),
      true,
    );
    assert.equal(messi.length, 1);
    assert.match(messi[0].innerHTML, /data-dm-parla/);
    togliIlTasto();
    assert.deepEqual(tolti, ["dm-cam-parla-tasto"]);
  } finally {
    documento = {};
  }
});

/* Un popup finto: il corpo, il suo contenitore, e i nodi che il documento crea. */
function popupFinto() {
  const messi = [];
  const tolti = [];
  const elementi = new Map();
  const contenitore = {};
  const corpo = {
    id: "details-list",
    parentNode: contenitore,
    after(nodo) {
      nodo.parentNode = contenitore;
      messi.push(nodo);
    },
  };
  documento = {
    createElement: () => ({
      set id(valore) {
        this._id = valore;
        elementi.set(valore, this);
      },
      get id() {
        return this._id;
      },
      remove() {
        tolti.push(this._id);
        elementi.delete(this._id);
        this.parentNode = null;
      },
      innerHTML: "",
    }),
    getElementById: (id) => elementi.get(id) || null,
  };
  return { corpo, messi, tolti };
}

test("la stessa telecamera che ripassa non rifà il tasto; un'altra sì", () => {
  const { corpo, messi, tolti } = popupFinto();
  try {
    const salotto = { entity: "camera.salotto", parla: true };
    assert.equal(mettiIlTasto(salotto, corpo), true);
    /* La seconda passata della stessa apertura (la fila del guscio dopo la
     * scorciatoia): il tasto resta quello, e la voce di chi parla non cade. */
    assert.equal(mettiIlTasto(salotto, corpo), true);
    assert.equal(messi.length, 1);
    assert.deepEqual(tolti, []);
    /* Un'altra telecamera che parla: il tasto si rifà per lei. */
    assert.equal(mettiIlTasto({ entity: "camera.cortile", parla: true }, corpo), true);
    assert.equal(messi.length, 2);
    assert.deepEqual(tolti, ["dm-cam-parla-tasto"]);
    /* E una che non parla lo toglie. */
    assert.equal(mettiIlTasto({ entity: "camera.in_casa" }, corpo), false);
    assert.equal(tolti.length, 2);
  } finally {
    togliIlTasto();
    documento = {};
  }
});

test("«non vedo il Parla»: il tasto c'è anche se chi si avvolge dopo non chiama sotto", async () => {
  const { corpo, messi } = popupFinto();
  const prima = globalThis.dmCamOpen;
  try {
    let guscio = 0;
    globalThis.dmCamOpen = () => {
      guscio += 1;
    };
    avvolgiIlPopup();
    /* La scorciatoia della strada già nota: il video parte subito, e la fila
     * che le sta sotto non viene chiamata. */
    const sotto = globalThis.dmCamOpen;
    const scorciatoia = async () => undefined;
    scorciatoia.__dmPrevious = sotto;
    globalThis.dmCamOpen = scorciatoia;
    const salotto = { entity: "camera.salotto", parla: true };
    await globalThis.dmCamOpen(salotto, "Salotto", corpo);
    assert.equal(messi.length, 0, "appeso sotto la scorciatoia, il tasto non compare");
    /* Richiamata dopo di lei, torna in cima — e una volta sola. */
    avvolgiIlPopup();
    const cima = globalThis.dmCamOpen;
    avvolgiIlPopup();
    assert.equal(globalThis.dmCamOpen, cima);
    await globalThis.dmCamOpen(salotto, "Salotto", corpo);
    assert.equal(messi.length, 1);
    assert.equal(guscio, 0);
  } finally {
    togliIlTasto();
    globalThis.dmCamOpen = prima;
    documento = {};
  }
});

test("la casella entra nel record da salvare, e spento vuol dire spento", () => {
  const campi = {
    "ed-cam-name": { value: "Salotto" },
    "ed-cam-ent": { value: "camera.salotto" },
    "dm-cam-parla": { checked: true },
  };
  documento = { getElementById: (id) => campi[id] || null };
  try {
    const cams = [
      { name: "Salotto", entity: "camera.salotto" },
      { name: "Cortile", entity: "camera.cortile" },
    ];
    const accese = arricchisci(cams);
    assert.equal(accese[0].parla, true);
    assert.equal(accese[1], cams[1]);
    campi["dm-cam-parla"].checked = false;
    const spente = arricchisci([{ name: "Salotto", entity: "camera.salotto", parla: true }]);
    assert.equal(spente[0].parla, false);
  } finally {
    documento = {};
  }
});

test("la scelta sopravvive al salvataggio: il modello della telecamera tiene «parla»", async () => {
  const { normalizeDevice } = await import("../src/core/device-model.js");
  const accesa = normalizeDevice(
    { name: "Salotto", entity: "camera.salotto", parla: true },
    "cameras",
  );
  assert.equal(accesa.parla, true);
  const spenta = normalizeDevice(
    { name: "Salotto", entity: "camera.salotto", parla: false },
    "cameras",
  );
  assert.equal(spenta.parla, false);
  const mai = normalizeDevice({ name: "Cortile", entity: "camera.cortile" }, "cameras");
  assert.equal("parla" in mai, false);
});
