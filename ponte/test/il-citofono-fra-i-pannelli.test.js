/* Il citofono fra i pannelli, da un pannello all'altro: la chiamata della
 * plancia a muro (`plancia/src/core/il-citofono-fra-i-pannelli.js`) e il
 * centralino del ponte (`src/il-citofono.js`), insieme. La voce e' finta —
 * una connessione WebRTC che dice di si' — e il resto e' quello vero. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { IlCitofono } from "../src/il-citofono.js";
import {
  IlCitofonoDelPannello,
  SQUILLA_AL_MASSIMO,
  durataDellaChiamata,
} from "../plancia/src/core/il-citofono-fra-i-pannelli.js";

const riposa = () => new Promise((fatto) => setImmediate(fatto));
const unPo = async () => {
  for (let i = 0; i < 10; i++) await riposa();
};

/* Una connessione WebRTC finta: fa l'offerta, la risposta, e si ricorda
 * tutto. */
class ConnessioneFinta {
  constructor() {
    this.tracce = [];
    this.iceGatheringState = "complete";
    this.connectionState = "new";
    this.chiusa = false;
  }
  addTrack(traccia) {
    this.tracce.push(traccia);
  }
  async createOffer() {
    return { type: "offer", sdp: "v=0 offerta" };
  }
  async createAnswer() {
    return { type: "answer", sdp: "v=0 risposta" };
  }
  async setLocalDescription(d) {
    this.localDescription = d;
  }
  async setRemoteDescription(d) {
    this.remoteDescription = d;
  }
  close() {
    this.chiusa = true;
  }
}

function microfonoFinto() {
  const traccia = {
    enabled: true,
    fermata: false,
    stop() {
      this.fermata = true;
    },
  };
  return { traccia, getTracks: () => [traccia], getAudioTracks: () => [traccia] };
}

/* Un pannello: la sua chiamata, sul suo filo col centralino. */
function pannello(centralino, nome, orologi) {
  const filo = { nome };
  const dispositivo = { nome, utente: "u1" };
  const p = { connessioni: [], microfoni: [], voci: [], cambi: 0 };
  let gestore = null;
  let numero = 0;
  const manda = (messaggio) => gestore?.(messaggio);
  p.citofono = new IlCitofonoDelPannello({
    ascolta: (detto, chi) => {
      gestore = chi;
      const id = ++numero;
      const risposta = centralino.rispondi({ ...detto, id }, { filo, dispositivo, manda });
      queueMicrotask(() => chi(risposta));
      return { chiudi: () => centralino.lascia(filo) };
    },
    chiedi: async (detto) => {
      const risposta = centralino.rispondi(
        { ...detto, id: ++numero },
        { filo, dispositivo, manda },
      );
      if (!risposta.success) throw new Error(risposta.error.code);
      return risposta.result;
    },
    connessione: () => {
      const pc = new ConnessioneFinta();
      p.connessioni.push(pc);
      return pc;
    },
    microfono: async () => {
      const m = microfonoFinto();
      p.microfoni.push(m);
      return m;
    },
    voce: (flusso) => p.voci.push(flusso),
    quandoCambia: () => (p.cambi += 1),
    aspetta: (cosa, quanto) => orologi.metti(cosa, quanto),
    smettiDiAspettare: (segno) => orologi.togli(segno),
  });
  p.chiude = () => centralino.lascia(filo);
  return p;
}

/* Gli orologi a mano: passa il tempo quando lo dice la prova. */
function orologiAMano() {
  let ora = 0;
  let prossimo = 0;
  const attese = new Map();
  return {
    metti(cosa, quanto) {
      const segno = ++prossimo;
      attese.set(segno, { quando: ora + quanto, cosa });
      return segno;
    },
    togli(segno) {
      attese.delete(segno);
    },
    avanti(quanto) {
      ora += quanto;
      for (const [segno, a] of [...attese])
        if (a.quando <= ora) {
          attese.delete(segno);
          a.cosa();
        }
    },
  };
}

async function casaConDuePannelli() {
  const centralino = new IlCitofono();
  const orologi = orologiAMano();
  const cucina = pannello(centralino, "Cucina", orologi);
  const camera = pannello(centralino, "Camera", orologi);
  cucina.citofono.accendi();
  camera.citofono.accendi();
  await unPo();
  return { centralino, orologi, cucina, camera };
}

test("ci si vede: ognuno sa chi altro e' in ascolto", async () => {
  const { cucina, camera } = await casaConDuePannelli();
  assert.deepEqual(
    cucina.citofono.altri.map((uno) => uno.nome),
    ["Camera"],
  );
  assert.deepEqual(
    camera.citofono.altri.map((uno) => uno.nome),
    ["Cucina"],
  );
});

test("la cucina chiama, la camera risponde: la voce va, e chi riaggancia chiude tutte e due", async () => {
  const { cucina, camera } = await casaConDuePannelli();
  const chi = cucina.citofono.altri[0].chi;
  assert.equal(await cucina.citofono.chiama(chi), true);
  assert.equal(cucina.citofono.chiamata.stato, "chiamo");
  await unPo();
  /* Alla camera squilla, e il microfono non si e' ancora aperto. */
  assert.equal(camera.citofono.chiamata.stato, "squilla");
  assert.equal(camera.citofono.chiamata.con.nome, "Cucina");
  assert.equal(camera.microfoni.length, 0);
  assert.equal(await camera.citofono.rispondi(), true);
  await unPo();
  assert.equal(camera.citofono.chiamata.stato, "in-linea");
  assert.equal(cucina.citofono.chiamata.stato, "in-linea");
  assert.equal(camera.connessioni[0].remoteDescription.sdp, "v=0 offerta");
  assert.equal(cucina.connessioni[0].remoteDescription.sdp, "v=0 risposta");
  /* Muto: il microfono resta, ma non manda. */
  cucina.citofono.muto();
  assert.equal(cucina.microfoni[0].traccia.enabled, false);
  cucina.citofono.riaggancia();
  await unPo();
  assert.equal(cucina.citofono.chiamata.stato, "finita");
  assert.equal(camera.citofono.chiamata.stato, "finita");
  assert.equal(camera.citofono.chiamata.perche, "riaggancia");
  /* Tutto chiuso: le connessioni, i microfoni, la voce. */
  assert.ok(cucina.connessioni[0].chiusa && camera.connessioni[0].chiusa);
  assert.ok(cucina.microfoni[0].traccia.fermata && camera.microfoni[0].traccia.fermata);
  assert.equal(camera.voci.at(-1), null);
});

test("chi non risponde: dopo trenta secondi si chiude da sola", async () => {
  const { cucina, camera, orologi } = await casaConDuePannelli();
  await cucina.citofono.chiama(cucina.citofono.altri[0].chi);
  await unPo();
  orologi.avanti(SQUILLA_AL_MASSIMO);
  await unPo();
  assert.equal(cucina.citofono.chiamata.perche, "nessuna-risposta");
  assert.equal(camera.citofono.chiamata.stato, "finita");
  /* E poco dopo lo schermo torna libero. */
  orologi.avanti(3_000);
  assert.equal(cucina.citofono.chiamata, null);
  assert.equal(camera.citofono.chiamata, null);
});

test("rifiutata, e occupato", async () => {
  const { centralino, orologi, cucina, camera } = await casaConDuePannelli();
  await cucina.citofono.chiama(cucina.citofono.altri[0].chi);
  await unPo();
  camera.citofono.rifiuta();
  await unPo();
  assert.equal(cucina.citofono.chiamata.perche, "rifiutata");
  orologi.avanti(3_000);
  /* Un terzo pannello chiama la camera mentre e' al telefono con la cucina. */
  const bagno = pannello(centralino, "Bagno", orologi);
  bagno.citofono.accendi();
  await unPo();
  await cucina.citofono.chiama(cucina.citofono.altri.find((uno) => uno.nome === "Camera").chi);
  await unPo();
  await camera.citofono.rispondi();
  await unPo();
  await bagno.citofono.chiama(bagno.citofono.altri.find((uno) => uno.nome === "Camera").chi);
  await unPo();
  assert.equal(bagno.citofono.chiamata.perche, "occupato");
  assert.equal(camera.citofono.chiamata.stato, "in-linea");
});

test("se l'altro pannello se ne va, la chiamata finisce", async () => {
  const { cucina, camera } = await casaConDuePannelli();
  await cucina.citofono.chiama(cucina.citofono.altri[0].chi);
  await unPo();
  await camera.citofono.rispondi();
  await unPo();
  camera.chiude();
  await unPo();
  assert.equal(cucina.citofono.chiamata.stato, "finita");
  assert.deepEqual(cucina.citofono.altri, []);
});

test("quanto dura, a parole", () => {
  assert.equal(durataDellaChiamata(8_400), "0:08");
  assert.equal(durataDellaChiamata(760_000), "12:40");
  assert.equal(durataDellaChiamata(3_725_000), "1:02:05");
  assert.equal(durataDellaChiamata(-5), "0:00");
});
