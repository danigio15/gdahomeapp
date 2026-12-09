/* Il citofono fra i pannelli, nel browser del pannello: il filo con la casa,
 * il microfono, WebRTC e l'altoparlante per la chiamata di
 * `core/il-citofono-fra-i-pannelli.js`. Le schermate le disegna la plancia a
 * muro (`plancia-a-muro-section.js`).
 *
 * La voce va dritta fra i tablet nella rete di casa: nessun server STUN o
 * TURN fuori casa, le strade sono quelle della rete locale.
 */

import { IlCitofonoDelPannello } from "../core/il-citofono-fra-i-pannelli.js";
import { chiediAHomeAssistant, doc, lexicalGlobal, root } from "./shared.js";

const KEY = "__DASHBOARDMODERN_CITOFONO_FRA_I_PANNELLI__";
const stato = (root[KEY] ||= { citofono: null, socket: null, altoparlante: null, avvisi: [] });

/* Una sottoscrizione sul filo della plancia: piu' messaggi con lo stesso
 * numero. Il guscio la tiene quando il gestore porta `keepAlive`. */
function ascoltaSulFilo(payload, gestore) {
  const socket = lexicalGlobal("ws");
  const pending = lexicalGlobal("pendingWsCallbacks");
  if (!socket || socket.readyState !== 1 || !pending) throw new Error("socket");
  const id = root.eval("msgId++");
  const avvolto = (messaggio) => gestore(messaggio);
  avvolto.keepAlive = true;
  pending[id] = avvolto;
  socket.send(JSON.stringify({ ...payload, id }));
  stato.socket = socket;
  return {
    chiudi() {
      delete pending[id];
      try {
        if (socket.readyState === 1)
          socket.send(
            JSON.stringify({
              id: root.eval("msgId++"),
              type: "unsubscribe_events",
              subscription: id,
            }),
          );
      } catch (_errore) {}
    },
  };
}

/* La voce dell'altro: un `<audio>` nascosto, fuori dal disegno del pannello
 * (un ridisegno non la interrompe). */
function voce(flusso) {
  let audio = stato.altoparlante;
  if (!flusso) {
    if (audio) {
      audio.srcObject = null;
      audio.remove();
    }
    stato.altoparlante = null;
    return;
  }
  if (!audio) {
    audio = doc.createElement("audio");
    audio.autoplay = true;
    audio.setAttribute("playsinline", "");
    audio.hidden = true;
    audio.dataset.muCitofonoVoce = "";
    doc.body.append(audio);
    stato.altoparlante = audio;
  }
  audio.srcObject = flusso;
  audio.play?.()?.catch?.(() => {});
}

function connessione() {
  const Connessione = root.RTCPeerConnection;
  if (typeof Connessione !== "function") throw new Error("webrtc");
  return new Connessione({ iceServers: [] });
}

async function microfono() {
  const media = root.navigator?.mediaDevices;
  if (!media?.getUserMedia) throw new Error("microfono");
  return media.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: false,
  });
}

/** Il citofono di questo pannello, uno solo. `quandoCambia` e' chi ridisegna. */
export function ilCitofonoDelPannello(quandoCambia = () => {}) {
  if (!stato.citofono)
    stato.citofono = new IlCitofonoDelPannello({
      ascolta: ascoltaSulFilo,
      chiedi: (detto) => chiediAHomeAssistant(detto, 8000),
      connessione,
      microfono,
      voce,
      quandoCambia: (citofono) => {
        for (const avvisa of stato.avvisi) avvisa(citofono);
      },
    });
  if (!stato.avvisi.includes(quandoCambia)) stato.avvisi.push(quandoCambia);
  return stato.citofono;
}

/** Acceso o spento, come dice il pannello; e se la plancia ha cambiato filo
 * (si e' ricollegata) ci si rimette in ascolto sul nuovo. */
export function tieniIlCitofono(acceso, nome = "") {
  const citofono = stato.citofono;
  if (!citofono) return;
  if (!acceso) {
    citofono.spegni();
    return;
  }
  if (!citofono.acceso) {
    citofono.accendi(nome);
    return;
  }
  const socket = lexicalGlobal("ws");
  if (socket && socket.readyState === 1 && socket !== stato.socket) citofono.riascolta();
  else if (!citofono.ascolto && socket?.readyState === 1) citofono.riascolta();
}
