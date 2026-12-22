/* Il video vero nelle tessere e nel popup: WebRTC nativo e HLS.
 *
 * «Continuano a non funzionare in live streaming, e nemmeno se metto nome
 * webrtc parte.» Due cose non tornavano.
 *
 * La prima: dentro il pannello di Home Assistant — e quindi da Nabu Casa — il
 * ponte verso il socket non lasciava passare `camera/webrtc/offer`, e il
 * WebRTC nativo del popup moriva prima di cominciare. Il campo «nome del
 * flusso» e' un'altra cosa: e' per chi ha l'estensione go2rtc con un nome
 * suo, e scriverci «webrtc» non accende niente. Il ponte adesso lascia
 * passare l'offerta e i suoi eventi, e questo modulo la negozia con i server
 * ICE che Home Assistant dichiara per la telecamera — i TURN di Nabu Casa
 * compresi, che da fuori casa sono la differenza fra il video e il nero.
 *
 * La seconda: le tessere «dal vivo» usavano il MJPEG del proxy, che per una
 * telecamera in cloud e' l'ultima istantanea ripetuta. Quando Home Assistant
 * dichiara `web_rtc` o `hls`, la tessera monta un video e lo guarda da li';
 * il MJPEG e le istantanee restano come rete sotto, per chi non dichiara
 * niente e per quando il video non parte. La regola sta in
 * `core/telecamera-webrtc.js`; qui ci sono il socket e il DOM.
 */
import { ATTESE, attesaDelFlusso } from "../core/strategie-telecamera.js";
import { laRispostaAscolta, PERCHE_NON_PARLA } from "../core/telecamera-parla.js";
import {
  attesaDelVideo,
  CANDIDATI_ENTRO,
  candidatiCheBastano,
  candidatoDaEvento,
  candidatoInJson,
  fotogrammiDelVideo,
  ilVideoDipinge,
  ilVideoSiEFermato,
  mettiInPausaIlVideo,
  PAUSA_SENZA_IMMAGINE_MS,
  PAUSA_VIDEO_FERMO_MS,
  segnaSenzaImmagine,
  senzaImmagineFinoA,
  serverIce,
  tipoDelCandidato,
  tipoDiFlusso,
  videoInPausa,
} from "../core/telecamera-webrtc.js";
import {
  allStates,
  chiediAHomeAssistant,
  clean,
  doc,
  lexicalGlobal,
  quandoSiCambiaPagina,
  root,
  senzaCadere,
} from "./shared.js";
import {
  capacitaDellaTelecamera,
  capacitaInArrivo,
  chiediLeCapacita,
  direttaInArrivo,
  ilPopupGuardaDritta,
  laDirettaNonVa,
  laDirettaVa,
  vaDiretta,
} from "./telecamera-capacita-section.js";

const KEY = "__DASHBOARDMODERN_TELECAMERA_WEBRTC__";
const state = (root[KEY] ||= { installed: false, sessioni: new Map() });
state.ice ||= new Map();
/* Le telecamere che si collegano e non dipingono, e fino a quando lasciarle
 * alle istantanee (vedi `core/telecamera-webrtc.js`). */
state.senzaImmagine ||= new Map();

/* ── far partire il video ─────────────────────────────────────────────── */

/**
 * Far partire un video, e se il browser non lo lascia partire con l'audio,
 * farlo partire muto.
 *
 * «Telecamere nemmeno va»: il popup restava su «Connessione WebRTC…» con
 * l'istantanea dietro e, in mezzo, il triangolo di play che disegna il
 * browser. Non era il negoziato: quello era andato a buon fine. Era l'ultimo
 * passo.
 *
 * Nessun browser di telefono lascia partire da solo un video con l'audio
 * acceso — e' la regola dell'autoplay, e vale per tutti. Il popup del guscio
 * accende l'audio prima ancora che il flusso arrivi (`videoEl.muted = false`),
 * e poi si aspetta l'evento `playing` per togliere il velo. Chiedendo `play()`
 * con l'audio acceso si riceve un rifiuto, `playing` non arriva mai, e il velo
 * resta li' per sempre sopra un fotogramma fermo.
 *
 * Il guscio quel rifiuto lo sapeva gestire — `dmTryPlayUnmuted` riprova muto e
 * accende la scritta «Tap per audio» — ma quella riga sta dentro la sua
 * versione del negoziato, e questo modulo la sostituisce (per portarci i TURN
 * di casa, che da fuori sono la differenza fra il video e il nero). Nel
 * cambio, la riprova muta si era persa: il rifiuto veniva ingoiato e basta.
 *
 * L'ordine e' quello: prima con l'audio, perche' chi apre un popup di solito
 * lo vuole; poi muto, e lo si dice — la pastiglia «Tap per audio» e' il modo
 * di riaverlo con un dito. Le tessere del muro non ci provano nemmeno: una
 * parete di telecamere che parlano tutte insieme non la vuole nessuno.
 */
export async function faiPartireIlVideo(video, { conAudio = false } = {}) {
  if (!video || typeof video.play !== "function") return "";
  const prova = async (muto) => {
    video.muted = muto;
    if (muto) video.setAttribute("muted", "");
    else {
      video.removeAttribute("muted");
      try {
        video.volume = 1;
      } catch (_errore) {}
    }
    await video.play();
  };
  if (conAudio) {
    try {
      await prova(false);
      try {
        root.dmHideAudioMini?.();
      } catch (_errore) {}
      return "audio";
    } catch (_errore) {}
  }
  try {
    await prova(true);
    if (conAudio) {
      try {
        root.dmShowAudioMini?.();
      } catch (_errore) {}
    }
    return "muto";
  } catch (_errore) {}
  return "fermo";
}

/* ── il socket ────────────────────────────────────────────────────────── */

function presa() {
  const socket = lexicalGlobal("ws");
  const pending = lexicalGlobal("pendingWsCallbacks");
  if (!socket || socket.readyState !== 1 || !pending) throw new Error("socket");
  return { socket, pending };
}

function prossimoId() {
  return root.eval("msgId++");
}

/* Una sottoscrizione: piu' messaggi con lo stesso id. Il guscio la rispetta
 * quando il gestore porta `keepAlive`, e il ponte del pannello consegna gli
 * eventi con lo stesso id della richiesta. */
function sottoscrivi(payload, gestore) {
  const { socket, pending } = presa();
  const id = prossimoId();
  const avvolto = (messaggio) => gestore(messaggio);
  avvolto.keepAlive = true;
  pending[id] = avvolto;
  socket.send(JSON.stringify({ ...payload, id }));
  return {
    id,
    chiudi() {
      delete pending[id];
      /* E si chiude anche di la'. Togliere il gestore di qua lasciava la
       * sottoscrizione viva nel ponte del pannello — e con lei la sessione —
       * finche' non cadeva l'intero socket: una in piu' a ogni visita della
       * pagina. Il socket puo' essere gia' chiuso: allora se n'e' andata con
       * lui. */
      try {
        if (socket.readyState === 1)
          socket.send(
            JSON.stringify({ id: prossimoId(), type: "unsubscribe_events", subscription: id }),
          );
      } catch (_error) {}
    },
  };
}

function spedisci(payload) {
  const { socket } = presa();
  socket.send(JSON.stringify({ ...payload, id: prossimoId() }));
}

/* I server ICE di una telecamera, tenuti in mano per un po'.
 *
 * «Cerca di velocizzare il collegamento alle telecamere.» Ogni apertura del
 * popup cominciava con una domanda a Home Assistant — quali server ICE usare —
 * e solo dopo la risposta partiva l'offerta: un giro intero sul socket prima
 * ancora di cominciare, ogni volta, per una risposta che non cambia da un
 * minuto all'altro. Adesso la risposta si tiene cinque minuti (le credenziali
 * TURN di Nabu Casa durano molto di più) e la si chiede in anticipo, quando si
 * apre la pagina con le telecamere: al tocco c'è già.
 *
 * Due domande insieme per la stessa telecamera ne fanno partire una sola. Una
 * domanda andata male non si tiene: la volta dopo si richiede. */
export const DURATA_DEI_SERVER_ICE = 5 * 60_000;

export function serverIceDiCasa(entity, adesso = Date.now()) {
  const tenuta = state.ice.get(entity);
  if (tenuta && adesso - tenuta.quando < DURATA_DEI_SERVER_ICE) return tenuta.promessa;
  const promessa = chiediAHomeAssistant(
    { type: "camera/webrtc/get_client_config", entity_id: entity },
    4000,
  ).then(serverIce, () => {
    if (state.ice.get(entity)?.promessa === promessa) state.ice.delete(entity);
    return serverIce(null);
  });
  state.ice.set(entity, { quando: adesso, promessa });
  return promessa;
}

/* In anticipo, per le telecamere che negoziano: quelle che Home Assistant dice
 * `web_rtc`. Le altre la domanda non la capirebbero. */
export function preparaLeTelecamere() {
  let preparate = 0;
  try {
    presa();
  } catch (_error) {
    return 0;
  }
  const stati = allStates() || {};
  for (const cam of root.getCameras?.() || []) {
    const entity = clean(cam?.entity);
    if (!entity || tipoDiFlusso(stati[entity], capacitaDellaTelecamera(entity)) !== "web_rtc")
      continue;
    serverIceDiCasa(entity);
    preparate += 1;
  }
  return preparate;
}

function raccoltaIceFinita(pc, attesa = 2500) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const fine = () => {
      pc.removeEventListener("icegatheringstatechange", controlla);
      resolve();
    };
    const controlla = () => {
      if (pc.iceGatheringState === "complete") fine();
    };
    pc.addEventListener("icegatheringstatechange", controlla);
    root.setTimeout?.(fine, attesa);
  });
}

/* I candidati di chi guarda dentro l'offerta, per chi quelli mandati dopo non
 * li ascolta (`CANDIDATI_ENTRO` dice perché). Finisce appena c'è quello che
 * serve, quando la raccolta è finita, o al tetto: non cade mai. */
export function candidatiNellOfferta(
  pc,
  iceServers,
  tetto = CANDIDATI_ENTRO,
  quandoSiPuoSmettere = null,
) {
  if (pc?.iceGatheringState === "complete" || typeof pc?.addEventListener !== "function")
    return Promise.resolve();
  return new Promise((resolve) => {
    const tipi = new Set();
    let timer = 0;
    const fine = () => {
      pc.removeEventListener?.("icecandidate", arrivato);
      pc.removeEventListener?.("icegatheringstatechange", controlla);
      root.clearTimeout?.(timer);
      resolve();
    };
    function arrivato(evento) {
      /* Il candidato vuoto è la raccolta che dice di aver finito. */
      if (!evento?.candidate) return fine();
      const tipo = tipoDelCandidato(evento.candidate);
      if (tipo) tipi.add(tipo);
      if (candidatiCheBastano(tipi, iceServers)) fine();
    }
    function controlla() {
      if (pc.iceGatheringState === "complete") fine();
    }
    pc.addEventListener("icecandidate", arrivato);
    pc.addEventListener("icegatheringstatechange", controlla);
    timer = root.setTimeout?.(fine, tetto) || 0;
    /* Chi chiude la connessione non aspetta il tetto per saperlo. */
    quandoSiPuoSmettere?.(fine);
  });
}

/* Il dialetto vecchio: una domanda, una risposta con la answer intera. */
function offertaVecchia(entity, pc, sdp) {
  return chiediAHomeAssistant(
    { type: "camera/web_rtc_offer", entity_id: entity, offer: sdp },
    12000,
  ).then((risposta) => {
    const answer = clean(risposta?.answer);
    if (!answer) throw new Error("web_rtc_offer");
    /* `clean` toglie l'a capo in fondo, e senza quello il browser rifiuta
     * l'ultima riga della risposta («Invalid SDP line»). */
    return pc.setRemoteDescription({ type: "answer", sdp: `${answer}\r\n` });
  });
}

/**
 * Il WebRTC come lo parla Home Assistant.
 *
 * L'offerta parte con `camera/webrtc/offer`; le risposte arrivano come
 * eventi sulla stessa sottoscrizione — session, answer, candidate, error — e
 * i candidati locali si spediscono con `camera/webrtc/candidate` appena la
 * sessione ha un nome. Torna la sessione, con la connessione e il modo di
 * chiuderla; il video si riempie da solo quando arriva la traccia.
 */
export async function avviaWebRtcNativo(
  entity,
  video,
  {
    attesa = 15000,
    conAudio = false,
    quandoSiPuoChiudere = null,
    microfono = null,
    soloVoce = false,
  } = {},
) {
  if (typeof root.RTCPeerConnection !== "function") throw new Error("browser-senza-webrtc");
  presa();
  const ice = await serverIceDiCasa(entity);
  const pc = new root.RTCPeerConnection({ iceServers: ice.iceServers, bundlePolicy: "max-bundle" });
  /* Il modo di chiuderlo esiste da subito, non solo a negoziato finito.
   *
   * «Vedi che parte doppia connessione insieme.» Un negoziato dura secondi, e
   * in quei secondi chi ha aperto il popup puo' aprirlo di nuovo — o la strada
   * ricordata puo' scadere e far ripartire la fila intera. Finche' l'unico modo
   * di chiudere arrivava insieme alla sessione RIUSCITA, un negoziato ancora in
   * volo non si poteva fermare: restava li' a trattare con la telecamera mentre
   * il secondo faceva lo stesso. Due connessioni sulla stessa telecamera, e
   * nessuna delle due che arriva in fondo.
   *
   * Adesso chi chiama puo' tenersi il modo di chiuderlo appena c'e' qualcosa da
   * chiudere. Chiuderlo due volte non fa niente: `chiusa` lo sa gia'. */
  let smettiDiRaccogliere = null;
  let chiudiPresto = () => {
    try {
      pc.close();
    } catch (_error) {}
    smettiDiRaccogliere?.();
  };
  quandoSiPuoChiudere?.((...argomenti) => chiudiPresto(...argomenti));
  pc.ontrack = (evento) => {
    const flusso = evento.streams?.[0];
    if (flusso && video && video.srcObject !== flusso) {
      video.srcObject = flusso;
      faiPartireIlVideo(video, { conAudio }).catch(() => {});
    }
  };
  /* L'offerta com'e' quella del lettore di Home Assistant (#164): il canale
   * dati quando l'integrazione lo chiede, poi l'audio, poi il video. Era video
   * e poi audio, senza canale. Per go2rtc l'ordine non conta, ma una Ring o
   * una Nest il video lo aprono dal servizio della marca, che si vede
   * arrivare l'offerta di Home Assistant tutti i giorni: una diversa e' una
   * variabile in piu' fra il tocco e il video, e toglierla non costa niente. */
  if (ice.canaleDati) {
    try {
      pc.createDataChannel(ice.canaleDati);
    } catch (_error) {}
  }
  /* «Parla» del citofono a muro: con un microfono l'audio va nei due versi.
   * Lo accetta chi sa l'audio di ritorno — go2rtc, molti citofoni — e chi non
   * lo sa risponde lo stesso col suo video: la voce semplicemente non arriva. */
  const voce = microfono?.getAudioTracks?.()?.[0];
  if (voce) pc.addTransceiver(voce, { direction: "sendrecv", streams: [microfono] });
  else pc.addTransceiver("audio", { direction: "recvonly" });
  /* «Parla» del popup: la voce viaggia su una connessione sua, accanto a
   * quella del video che si sta gia' guardando. Senza il video: la telecamera
   * lo manderebbe due volte. */
  if (!soloVoce) pc.addTransceiver("video", { direction: "recvonly" });
  const offerta = await pc.createOffer();
  await pc.setLocalDescription(offerta);
  /* Chi li vuole tutti li aspetta tutti. Gli altri aspettano quelli che
   * servono per farsi trovare, e l'offerta li porta con se': c'e' chi i
   * candidati mandati dopo non li ascolta (Frigate), e senza questi da fuori
   * casa il video non arriva. */
  if (ice.tuttiPrima) await raccoltaIceFinita(pc);
  else
    await candidatiNellOfferta(pc, ice.iceServers, CANDIDATI_ENTRO, (fine) => {
      smettiDiRaccogliere = fine;
    });
  /* Chiusa mentre si raccoglieva: non c'e' piu' niente da trattare. */
  if (pc.signalingState === "closed") throw new Error("closed");
  const sdp = pc.localDescription?.sdp || offerta.sdp;

  return new Promise((resolve, reject) => {
    let chiusa = false;
    let sessione = "";
    let sottoscrizione = null;
    const inAttesa = [];
    const timer = root.setTimeout?.(() => fallisci(new Error("timeout-webrtc")), attesa);
    const chiudi = () => {
      if (chiusa) return;
      chiusa = true;
      root.clearTimeout?.(timer);
      sottoscrizione?.chiudi();
      try {
        pc.close();
      } catch (_error) {}
    };
    const fallisci = (errore) => {
      if (chiusa) return;
      chiudi();
      reject(errore);
    };
    chiudiPresto = chiudi;
    const riuscita = () => {
      if (chiusa) return;
      root.clearTimeout?.(timer);
      resolve({ pc, chiudi, idSottoscrizione: sottoscrizione?.id ?? null });
    };
    const mandaCandidato = (candidato) => {
      try {
        spedisci({
          type: "camera/webrtc/candidate",
          entity_id: entity,
          session_id: sessione,
          candidate: candidato,
        });
      } catch (_error) {}
    };
    pc.onicecandidate = (evento) => {
      const candidato = candidatoInJson(evento.candidate);
      if (!candidato || ice.tuttiPrima) return;
      if (sessione) mandaCandidato(candidato);
      else inAttesa.push(candidato);
    };
    pc.onconnectionstatechange = () => {
      if (["failed", "closed"].includes(pc.connectionState) && !chiusa)
        fallisci(new Error(pc.connectionState));
    };
    const gestore = async (messaggio) => {
      if (messaggio?.type === "result") {
        if (messaggio.success === false) {
          const codice = clean(messaggio.error?.code);
          if (codice === "unknown_command" || codice === "unknown_type") {
            sottoscrizione?.chiudi();
            offertaVecchia(entity, pc, sdp).then(riuscita, fallisci);
            return;
          }
          fallisci(new Error(clean(messaggio.error?.message) || "camera/webrtc/offer"));
        }
        return;
      }
      const evento = messaggio?.event || {};
      if (evento.type === "session") {
        sessione = clean(evento.session_id);
        while (sessione && inAttesa.length) mandaCandidato(inAttesa.shift());
      } else if (evento.type === "answer") {
        try {
          await pc.setRemoteDescription({ type: "answer", sdp: evento.answer });
          riuscita();
        } catch (errore) {
          fallisci(errore);
        }
      } else if (evento.type === "candidate") {
        const candidato = candidatoDaEvento(evento);
        if (candidato) {
          try {
            await pc.addIceCandidate(candidato);
          } catch (_error) {}
        }
      } else if (evento.type === "error") {
        fallisci(new Error(clean(evento.message) || clean(evento.code) || "webrtc"));
      }
    };
    try {
      sottoscrizione = sottoscrivi(
        { type: "camera/webrtc/offer", entity_id: entity, offer: sdp },
        gestore,
      );
    } catch (errore) {
      fallisci(errore);
    }
  });
}

/* ── il video dritto dal go2rtc di casa ───────────────────────────────── */

/* Quanto ha l'add-on per riportare la risposta di go2rtc, e quanto ha poi il
 * video per collegarsi. La prima attesa è go2rtc che si collega alla
 * telecamera; la seconda è la strada fra chi guarda e go2rtc, che in casa c'è
 * in un attimo e da fuori casa non c'è. Insieme stanno dentro `ATTESE.DIRETTA`,
 * che è il tempo che la strategia ha messo in conto per questa strada. */
export const DIRETTA_SI_COLLEGA_ENTRO = 2500;
export const DIRETTA_RISPONDE_ENTRO = ATTESE.DIRETTA - DIRETTA_SI_COLLEGA_ENTRO;
/* I candidati di chi guarda stanno dentro l'offerta, perché la trattativa è
 * una domanda e una risposta sole. Senza server ICE da interrogare sono quelli
 * di casa, e si raccolgono subito: questo è il tetto, non l'attesa. */
const RACCOLTA_DELLA_DIRETTA = 400;
/** go2rtc ha risposto, ma di immagini non ne manda: solo l'audio, o niente. */
export const GO2RTC_SENZA_VIDEO = "go2rtc-senza-video";

/**
 * Se nella risposta di go2rtc c'è un video che arriverà davvero.
 *
 * «Ho messo l'indirizzo di go2rtc ma vedo nero.» go2rtc dà a chi guarda solo
 * quello che il suo browser sa leggere. Una telecamera che trasmette in H.265
 * a un browser che non lo legge resta senza video, e se l'audio invece si
 * capisce la risposta arriva lo stesso: una trattativa riuscita, una
 * connessione che si collega, e dentro solo il suono. Il popup toglieva il
 * velo — per lui un flusso che suona è un flusso partito — e restava nero,
 * senza provare la strada di Home Assistant.
 *
 * Il video c'è quando la sua sezione non è rifiutata (porta 0) e go2rtc dice
 * di mandarlo: `sendonly` o `sendrecv`, che è anche quello che vale quando non
 * dice niente.
 */
export function laRispostaMandaVideo(sdp) {
  const sezioni = String(sdp ?? "")
    .split(/\r?\n(?=m=)/)
    .slice(1);
  return sezioni.some((sezione) => {
    const righe = sezione.split(/\r?\n/);
    const testa = /^m=video\s+(\d+)\s/.exec(righe[0] || "");
    if (!testa || Number(testa[1]) === 0) return false;
    return !righe.some((riga) => /^a=(inactive|recvonly)\s*$/.test(riga));
  });
}

/* Se in quel flusso un video c'è. Un flusso di solo audio non si mette nel
 * video: lo farebbe «partire» senza niente da vedere. */
function portaImmagini(flusso) {
  return typeof flusso?.getVideoTracks !== "function" || flusso.getVideoTracks().length > 0;
}

/**
 * Il video di una telecamera dritto dal go2rtc di casa.
 *
 * La trattativa la porta l'add-on (`ponte/go2rtc/offerta`): la pagina gli dà
 * l'entità e la sua offerta, lui sceglie il flusso, lo chiede a go2rtc e
 * riporta la risposta. Da lì in poi il video viaggia fra questo browser e
 * go2rtc: non passa da Home Assistant, dal Supervisor o dall'add-on.
 *
 * Senza server ICE apposta: questa è la strada di chi sta in casa, sulla
 * stessa rete di go2rtc. Chi è fuori non si collega, lo si vede entro
 * `DIRETTA_SI_COLLEGA_ENTRO`, e chi chiama torna alla strada di Home
 * Assistant, che i server per uscire di casa li ha.
 *
 * Torna la sessione come `avviaWebRtcNativo`, già COLLEGATA; cade se la
 * trattativa o il collegamento non riescono, o se go2rtc risponde senza video
 * (`laRispostaMandaVideo`), e dice alla plancia di non riprovarci subito
 * (`laDirettaNonVa`).
 */
export async function avviaDaGo2rtc(
  entity,
  video,
  { conAudio = false, quandoSiPuoChiudere = null, microfono = null, soloVoce = false } = {},
) {
  if (typeof root.RTCPeerConnection !== "function") throw new Error("browser-senza-webrtc");
  presa();
  const pc = new root.RTCPeerConnection({ iceServers: [], bundlePolicy: "max-bundle" });
  let chiusa = false;
  const chiudi = () => {
    if (chiusa) return;
    chiusa = true;
    try {
      pc.close();
    } catch (_error) {}
  };
  quandoSiPuoChiudere?.(chiudi);
  pc.ontrack = (evento) => {
    const flusso = evento.streams?.[0];
    if (flusso && video && video.srcObject !== flusso && portaImmagini(flusso)) {
      video.srcObject = flusso;
      faiPartireIlVideo(video, { conAudio }).catch(() => {});
    }
  };
  /* Con un microfono l'audio va nei due versi: go2rtc lo passa alla sorgente
   * del flusso che sa riceverlo (per le Tapo la riga `tapo://`). */
  const voce = microfono?.getAudioTracks?.()?.[0];
  if (voce) pc.addTransceiver(voce, { direction: "sendrecv", streams: [microfono] });
  else pc.addTransceiver("audio", { direction: "recvonly" });
  if (!soloVoce) pc.addTransceiver("video", { direction: "recvonly" });
  let trattata = false;
  let senzaVideo = false;
  try {
    const offerta = await pc.createOffer();
    await pc.setLocalDescription(offerta);
    await raccoltaIceFinita(pc, RACCOLTA_DELLA_DIRETTA);
    const risposta = await chiediAHomeAssistant(
      {
        type: "ponte/go2rtc/offerta",
        entity_id: entity,
        offer: pc.localDescription?.sdp || offerta.sdp,
      },
      DIRETTA_RISPONDE_ENTRO,
    );
    const answer = typeof risposta?.answer === "string" ? risposta.answer : "";
    if (!answer) throw new Error("go2rtc-senza-risposta");
    if (chiusa) throw new Error("closed");
    /* Solo audio: non serve nemmeno collegarsi. Si lascia subito la strada a
     * Home Assistant, e questa telecamera non si riprova dritta per un pezzo.
     * Per la voce il video non c'e' di proposito. */
    if (!soloVoce && !laRispostaMandaVideo(answer)) {
      senzaVideo = true;
      throw new Error(GO2RTC_SENZA_VIDEO);
    }
    await pc.setRemoteDescription({ type: "answer", sdp: answer });
    trattata = true;
    await siCollega(pc, DIRETTA_SI_COLLEGA_ENTRO);
  } catch (errore) {
    /* Chiusa da chi guarda non è una caduta: non c'è niente da imparare. E
     * una voce che non parte non dice niente del video: la strada del video
     * resta com'era. */
    if (!chiusa && !soloVoce)
      laDirettaNonVa(entity, senzaVideo ? { senzaVideo } : { rete: trattata });
    chiudi();
    throw errore;
  }
  if (!soloVoce) laDirettaVa(entity);
  return { pc, chiudi, idSottoscrizione: null, diretta: true };
}

/**
 * La voce verso la telecamera: «Parla» del popup.
 *
 * Una connessione di solo audio, nei due versi, accanto a quella del video:
 * il video che si sta guardando non si tocca, e chiudere la voce non lo
 * ferma. Prima dritta dal go2rtc di casa, se la telecamera ce l'ha; se non
 * si collega, dalla strada WebRTC di Home Assistant, per chi ce l'ha.
 *
 * Collegata non basta: go2rtc risponde anche quando la sorgente del flusso
 * non sa ricevere la voce, e allora la manderebbe nel vuoto. Lo si legge
 * dalla sua risposta (`laRispostaAscolta`) e si dice `non-ascolta`, che e'
 * quasi sempre una sorgente `ffmpeg:` senza la riga che parla.
 */
export async function apriLaVoce(entity, microfono, { quandoSiPuoChiudere = null } = {}) {
  const id = clean(entity);
  const ascolta = (sessione) => {
    if (laRispostaAscolta(sessione?.pc?.currentRemoteDescription?.sdp)) return sessione;
    try {
      sessione?.chiudi?.();
    } catch (_error) {}
    throw new Error(PERCHE_NON_PARLA.NON_ASCOLTA);
  };
  let nonAscolta = false;
  let diretta = false;
  try {
    diretta = await direttaInArrivo(id);
  } catch (_errore) {}
  if (diretta) {
    try {
      return ascolta(
        await avviaDaGo2rtc(id, null, { microfono, soloVoce: true, quandoSiPuoChiudere }),
      );
    } catch (errore) {
      if (clean(errore?.message) === "closed") throw errore;
      nonAscolta = clean(errore?.message) === PERCHE_NON_PARLA.NON_ASCOLTA;
    }
  }
  /* Il tasto c'e' gia' prima che la domanda delle capacita' torni: chi tocca
   * «Parla» sul popup appena aperto la aspetta (o la fa partire), come il
   * popup stesso, invece di scegliere al buio. */
  try {
    await chiediLeCapacita(id, Date.now(), { forza: true });
  } catch (_errore) {}
  const nativa = tipoDiFlusso(allStates()?.[id], capacitaDellaTelecamera(id)) === "web_rtc";
  if (!nativa) throw new Error(nonAscolta ? PERCHE_NON_PARLA.NON_ASCOLTA : PERCHE_NON_PARLA.NON_SI_COLLEGA);
  const sessione = await avviaWebRtcNativo(id, null, {
    attesa: attesaDelFlusso(allStates()?.[id], capacitaDellaTelecamera(id)),
    microfono,
    soloVoce: true,
    quandoSiPuoChiudere,
  });
  try {
    await siCollega(sessione.pc);
  } catch (_errore) {
    try {
      sessione.chiudi?.();
    } catch (_error) {}
    throw new Error(PERCHE_NON_PARLA.NON_SI_COLLEGA);
  }
  return ascolta(sessione);
}

/* HLS: la playlist da `camera/stream`, nel video. Safari la legge da solo;
 * gli altri passano da hls.js, che il guscio prende quando serve. */
export async function avviaHls(entity, video) {
  const risposta = await chiediAHomeAssistant(
    { type: "camera/stream", entity_id: entity, format: "hls" },
    15000,
  );
  const url = clean(risposta?.url);
  if (!url) throw new Error("hls-senza-url");
  const nativo =
    typeof video?.canPlayType === "function" &&
    video.canPlayType("application/vnd.apple.mpegurl") !== "";
  if (nativo) {
    video.src = url;
    return {
      chiudi() {
        try {
          video.removeAttribute("src");
          video.load?.();
        } catch (_error) {}
      },
    };
  }
  /* hls.js non parte con la plancia: si prende adesso, la prima volta. */
  const Hls =
    root.Hls ||
    (typeof root.__DM_CARICA_HLS__ === "function" ? await root.__DM_CARICA_HLS__() : null);
  if (!Hls || typeof Hls.isSupported !== "function" || !Hls.isSupported())
    throw new Error("hls-non-supportato");
  const lettore = new Hls({ lowLatencyMode: true, backBufferLength: 10, maxBufferLength: 8 });
  lettore.loadSource(url);
  lettore.attachMedia(video);
  return {
    chiudi() {
      try {
        lettore.destroy();
      } catch (_error) {}
    },
  };
}

/* ── le tessere ───────────────────────────────────────────────────────── */

function videoDellaTessera(image) {
  const cornice = image?.parentElement;
  if (!cornice) return null;
  let video = cornice.querySelector(":scope > video.dm-cam-video");
  if (!video) {
    video = doc.createElement("video");
    video.className = "dm-cam-video";
    video.muted = true;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("autoplay", "");
    video.setAttribute("playsinline", "");
    image.after(video);
  }
  return video;
}

/* L'ultimo fotogramma del video resta nella tessera.
 *
 * «Sistema le telecamere nere entrando e uscendo dalla sezione.» Lasciando la
 * pagina i video si spengono, ed e' giusto: una connessione per telecamera che
 * nessuno guarda e' banda buttata. Ma col video se ne andava anche quello che
 * la tessera mostrava. Sotto restava l'immagine com'era prima che il video
 * partisse: la foto di quando si era entrati la prima volta, vecchia di
 * minuti — o niente, per una telecamera che di foto non ne da'. E rientrando
 * si ripartiva da li': il fondo scuro della tessera finche' il video non si
 * ricollegava, cioe' per secondi, a ogni rientro.
 *
 * Adesso, prima di spegnere, l'ultimo fotogramma si copia nell'immagine della
 * tessera: resta li' mentre si e' via, ed e' quello che si trova rientrando,
 * finche' il video nuovo non gli passa sopra. Un fotogramma di un flusso che
 * il browser non lascia leggere (un HLS di un'altra origine) non si copia, e
 * la tessera resta com'era prima di questa funzione.
 *
 * Se sotto il video girava ancora un MJPEG — il video era caduto, il flusso
 * aveva preso il suo posto, e poi il video e' tornato — il fermo immagine lo
 * chiude: due flussi per la stessa tessera, di cui uno coperto, erano lavoro
 * per Home Assistant e per chi guarda senza che nessuno li vedesse. */
export const LATO_DEL_FERMO = 640;

export function tieniLUltimoFotogramma(video, image) {
  if (!doc || !video || !image) return false;
  const largo = Number(video.videoWidth) || 0;
  const alto = Number(video.videoHeight) || 0;
  if (!largo || !alto || Number(video.readyState) < 2) return false;
  try {
    const scala = Math.min(1, LATO_DEL_FERMO / Math.max(largo, alto));
    const tela = doc.createElement("canvas");
    tela.width = Math.max(1, Math.round(largo * scala));
    tela.height = Math.max(1, Math.round(alto * scala));
    tela.getContext("2d").drawImage(video, 0, 0, tela.width, tela.height);
    const fermo = tela.toDataURL("image/jpeg", 0.78);
    if (!String(fermo).startsWith("data:image/jpeg")) return false;
    image.onload = null;
    image.onerror = null;
    delete image.dataset.dmCameraStream;
    image.src = fermo;
    image.dataset.dmCameraFrame = "1";
    image.dataset.dmCameraState = "ready";
    return true;
  } catch (_error) {
    return false;
  }
}

/* Se quel video sta dentro lo schermo: di una tessera scorsa via non si
 * giudica se dipinge. */
function staNelloSchermo(video) {
  try {
    const r = video.getBoundingClientRect?.();
    if (!r || !r.width || !r.height) return false;
    const alto = Number(root.innerHeight) || 0;
    const largo = Number(root.innerWidth) || 0;
    return r.bottom > 0 && r.right > 0 && (!alto || r.top < alto) && (!largo || r.left < largo);
  } catch (_errore) {
    return true;
  }
}

/**
 * Uno sguardo ai video delle tessere, al passo di chi tiene la griglia (il
 * muro, il colpo d'occhio): chi e' partito senza immagini e adesso dipinge
 * sale sopra la foto; chi dipingeva e si e' fermato — collegato, ma senza piu'
 * fotogrammi — scende e lascia la foto. Non ha un orologio suo.
 */
export function sorvegliaIVideo(adesso = Date.now()) {
  let caduti = 0;
  for (const sessione of [...state.sessioni.values()]) {
    if (!sessione.viva) {
      if (sessione.partito) sessione.guardaSeDipinge?.();
      continue;
    }
    const fermo = ilVideoSiEFermato(sessione, fotogrammiDelVideo(sessione.video), adesso, {
      siVede: !doc?.hidden && !sessione.fuoriDal && staNelloSchermo(sessione.video),
    });
    if (!fermo) continue;
    sessione.cade?.({ senzaImmagine: PAUSA_VIDEO_FERMO_MS });
    caduti += 1;
  }
  return caduti;
}

/** Le telecamere lasciate alle istantanee si riprovano: per le prove, e per chi cambia flusso. */
export function scordaLeSenzaImmagine() {
  state.senzaImmagine.clear();
}

function spegniSessione(entity, { pausa = true } = {}) {
  const sessione = state.sessioni.get(entity);
  if (!sessione) return false;
  state.sessioni.delete(entity);
  root.clearTimeout?.(sessione.timer);
  const { video, image } = sessione;
  /* Prima il fermo immagine, poi si chiude: a connessione chiusa il video non
   * ha piu' niente da copiare. */
  if (sessione.viva) tieniLUltimoFotogramma(video, image);
  try {
    sessione.chiudi?.();
  } catch (_error) {}
  if (video) {
    try {
      video.srcObject = null;
      video.removeAttribute("src");
      video.load?.();
    } catch (_error) {}
    const cornice = video.parentElement;
    if (cornice) delete cornice.dataset.dmVideo;
  }
  if (pausa && image) mettiInPausaIlVideo(image);
  return true;
}

/**
 * Il video nella tessera, se Home Assistant dichiara una strada.
 *
 * Torna `true` quando il video e' in mano sua — in volo o gia' vivo — e chi
 * chiama non deve fare altro; `false` quando non c'e' strada, o e' in pausa
 * dopo una caduta, e allora tocca al MJPEG e alle istantanee.
 */
export async function provaIlVideo(camera, image) {
  const entity = clean(camera?.entity);
  if (!entity || !image || !doc) return false;
  const stato = allStates()?.[entity];
  /* Le capacita' chieste a Home Assistant, come nel popup (#164): senza, la
   * tessera leggeva un attributo che non c'e' piu' e il video non partiva. */
  const tipo = tipoDiFlusso(stato, await capacitaInArrivo(entity));
  /* E se il go2rtc di casa la da' dritta: allora il video c'e' anche per una
   * telecamera che a Home Assistant non dichiara nessun flusso. */
  const diretta = await direttaInArrivo(entity);
  /* Mentre si aspettava la risposta la tessera puo' essere stata ridisegnata:
   * un video per un'immagine che non c'e' piu' non lo guarderebbe nessuno. */
  if ((!tipo && !diretta) || image.isConnected === false) return false;
  /* Il popup sta mostrando proprio questa: la tessera sotto aspetta. */
  if (ilPopupMostra(entity)) {
    nelPopup.tessera = { camera: { entity }, image };
    return true;
  }
  const viva = state.sessioni.get(entity);
  if (viva) {
    if (viva.image === image) return true;
    spegniSessione(entity, { pausa: false });
  }
  if (videoInPausa(image)) return false;
  /* Si e' collegata e non ha dipinto, poco fa: resta alle istantanee. */
  if (senzaImmagineFinoA(state.senzaImmagine, entity)) return false;
  const video = videoDellaTessera(image);
  if (!video) return false;
  const sessione = {
    entity,
    image,
    video,
    tipo,
    chiudi: null,
    timer: 0,
    viva: false,
    /* Il lettore e' partito (`playing`), con o senza immagini. */
    partito: false,
    fotogrammi: null,
    fermoDa: 0,
  };
  state.sessioni.set(entity, sessione);
  const cornice = video.parentElement;
  const caduta = ({ senzaImmagine = 0 } = {}) => {
    if (state.sessioni.get(entity) !== sessione) return;
    if (senzaImmagine) segnaSenzaImmagine(state.senzaImmagine, entity, Date.now(), senzaImmagine);
    spegniSessione(entity);
  };
  /* Il video sale sopra la foto solo quando dipinge davvero: `playing` suona
   * anche per il solo audio e per un flusso che il browser non decodifica, e
   * la tessera restava col fondo scuro del video sopra una foto che c'era. */
  const primoFotogramma = () => {
    if (state.sessioni.get(entity) !== sessione || sessione.viva) return;
    sessione.partito = true;
    /* Senza immagini si aspetta: ci ripassano gli eventi del lettore
     * (`resize` quando arriva la misura, `timeupdate` mentre suona) e lo
     * sguardo di chi tiene la griglia (`sorvegliaIVideo`). */
    if (!ilVideoDipinge(video)) return;
    sessione.viva = true;
    root.clearTimeout?.(sessione.timer);
    if (cornice) cornice.dataset.dmVideo = "on";
    image.dataset.dmCameraFrame = "1";
    image.dataset.dmCameraState = "ready";
    /* Sotto c'era un MJPEG: il video lo copre, e non serve piu'. */
    if (image.dataset.dmCameraStream) tieniLUltimoFotogramma(video, image);
    sessione.fotogrammi = fotogrammiDelVideo(video);
  };
  sessione.guardaSeDipinge = primoFotogramma;
  sessione.cade = caduta;
  video.addEventListener("playing", primoFotogramma);
  video.addEventListener("loadeddata", primoFotogramma);
  video.addEventListener("resize", primoFotogramma);
  video.addEventListener("timeupdate", primoFotogramma);
  video.addEventListener("error", () => caduta(), { once: true });
  /* Con la diretta davanti il tempo e' la somma dei due: se go2rtc non si
   * raggiunge, alla strada di Home Assistant deve restare tutto il suo. */
  sessione.timer = root.setTimeout?.(
    () => {
      /* Partito ma senza immagini: non e' una telecamera che dorme, e' una
       * che cosi' non si vede. Dieci minuti di istantanee, non uno. */
      if (!sessione.viva) caduta({ senzaImmagine: sessione.partito ? PAUSA_SENZA_IMMAGINE_MS : 0 });
    },
    (tipo ? attesaDelVideo(stato) : 0) + (diretta ? ATTESE.DIRETTA : 0),
  );
  const diCasa = () =>
    tipo === "web_rtc"
      ? avviaWebRtcNativo(entity, video, { attesa: attesaDelVideo(stato) })
      : tipo
        ? avviaHls(entity, video)
        : Promise.reject(new Error("senza-flusso"));
  /* Prima dritta da go2rtc; se non si collega, la strada di Home Assistant —
   * ma solo se la tessera e' ancora questa: una spenta nel frattempo non
   * deve far partire un secondo negoziato per nessuno. */
  const avvio = diretta
    ? avviaDaGo2rtc(entity, video, {
        quandoSiPuoChiudere: (chiudi) => {
          sessione.chiudi = chiudi;
        },
      }).catch((errore) => {
        if (state.sessioni.get(entity) !== sessione) throw errore;
        sessione.chiudi = null;
        return diCasa();
      })
    : diCasa();
  avvio
    .then((esito) => {
      if (state.sessioni.get(entity) !== sessione) {
        esito?.chiudi?.();
        return;
      }
      sessione.chiudi = esito?.chiudi || null;
      const pc = esito?.pc;
      sessione.pc = pc || null;
      sessione.idSottoscrizione = esito?.idSottoscrizione ?? null;
      if (pc)
        pc.addEventListener("connectionstatechange", () => {
          if (["failed", "disconnected", "closed"].includes(pc.connectionState)) caduta();
        });
      faiPartireIlVideo(video, { conAudio: false }).catch(() => {});
    })
    .catch(() => caduta());
  return true;
}

/** Tutti i video si fermano: si e' lasciata la pagina, o la scheda e' nascosta. */
export function fermaIVideo() {
  let fermati = 0;
  for (const entity of [...state.sessioni.keys()])
    if (spegniSessione(entity, { pausa: false })) fermati += 1;
  return fermati;
}

/* I video delle tessere che non si vedono si fermano.
 *
 * «Cerca di migliorare il discorso CPU.» Un muro di nove telecamere su un
 * telefono ne mostra tre: le altre sei stanno sotto, fuori dallo schermo, e
 * il loro video correva lo stesso — sei connessioni, sei decodifiche, per
 * nessuno. Una tessera rimasta fuori vista per un quarto di minuto si ferma
 * sul suo ultimo fotogramma; quando torna in vista il muro la richiede e il
 * video riparte. Il quarto di minuto e' per chi scorre su e giu': fermare e
 * rinegoziare a ogni passaggio costerebbe piu' del video stesso.
 *
 * `seSiVede` lo porta chi chiama (il muro sa dov'e' ogni tessera). */
export const FUORI_VISTA_PER = 15_000;

export function fermaIVideoFuoriVista(seSiVede, adesso = Date.now()) {
  if (typeof seSiVede !== "function") return 0;
  let fermati = 0;
  for (const [entity, sessione] of [...state.sessioni.entries()]) {
    let siVede = true;
    try {
      siVede = seSiVede(sessione.image) !== false;
    } catch (_error) {}
    if (siVede) {
      sessione.fuoriDal = 0;
      continue;
    }
    sessione.fuoriDal ||= adesso;
    if (adesso - sessione.fuoriDal < FUORI_VISTA_PER) continue;
    if (spegniSessione(entity, { pausa: false })) fermati += 1;
  }
  return fermati;
}

/* ── il popup del guscio ──────────────────────────────────────────────── */

/* Il popup della telecamera negozia il WebRTC nativo con la funzione del
 * guscio, che tiene lo STUN pubblico scritto a mano e non sa dei TURN di
 * casa. La si sostituisce con la nostra, rispettando il suo contratto: torna
 * la connessione, e lascia in `_dmPc` e `_dmNativeSubId` quello che la sua
 * pulizia chiude. `_dmPc` e' un `let` del guscio: ci si arriva con l'eval
 * indiretto, passando per una variabile di appoggio. */
/* Un negoziato per volta, per il popup: quello di prima si chiude prima che
 * cominci questo.
 *
 * «Telecamere continua a dare problema, vedi che parte doppia connessione
 * insieme.» Il popup puo' chiedere di aprire due volte per la stessa
 * telecamera senza che nessuno abbia sbagliato: la strada ricordata ha un
 * permesso di tempo corto, e quando scade la plancia riparte con la fila
 * intera del guscio — che rifa' lo stesso negoziato. Il primo pero' non si era
 * fermato: nessuno lo aveva fermato, perche' finche' non riesce non c'e'
 * niente da chiudere in mano a nessuno.
 *
 * Risultato: due trattative aperte sulla stessa telecamera, due `<video>` di
 * cui uno gia' staccato dalla pagina, e il velo «Connessione WebRTC…» agganciato
 * a quello staccato che nessuno togliera' mai piu'.
 *
 * Qui si tiene il modo di chiudere quello in corso, e la prima cosa che fa
 * un'apertura nuova e' chiudere la vecchia. */
let chiudiIlNegoziatoDelPopup = null;
/* Il numero dell'apertura in corso nel popup: cambia a ogni apertura e a ogni
 * chiusura. Serve alla diretta, che quando cade deve sapere se passare alla
 * strada di Home Assistant o se intanto il popup e' stato chiuso — e allora
 * non deve aprire niente. */
let giroDelPopup = 0;

/* La telecamera che il popup sta mostrando, e la tessera che le sta sotto.
 *
 * Mentre il popup e' aperto la tessera della stessa telecamera non riapre il
 * suo video. Lo riapriva: il muro ripassa le tessere ogni pochi secondi, quella
 * sotto il popup risultava senza video — l'aveva appena dato al popup, o le era
 * stato spento — e se ne negoziava uno nuovo. Due video della stessa
 * telecamera, di cui uno sotto un velo dove nessuno lo guarda: un secondo
 * collegamento e una seconda decodifica su un pannello che ne ha gia' poche, e
 * per una telecamera che regge un flusso solo quello della tessera lo toglieva
 * al popup.
 *
 * Il popup si riconosce dal suo video ancora nella pagina: una strada che
 * cade viene sostituita dalla successiva, e il suo video esce con lei. Alla
 * chiusura la tessera riparte da sola, senza aspettare il giro del muro. */
let nelPopup = null;
export const LA_TESSERA_RIPARTE_DOPO = 400;

export function ilPopupMostra(entity) {
  return Boolean(
    nelPopup && nelPopup.entity === entity && nelPopup.video && nelPopup.video.isConnected !== false,
  );
}

function ridaiLaTesseraAlMuro() {
  const era = nelPopup;
  nelPopup = null;
  const tessera = era?.tessera;
  if (!tessera?.image) return false;
  root.setTimeout?.(() => {
    /* Riaperto nel frattempo, o la pagina delle telecamere non si vede piu':
     * allora no, ci pensa il muro quando torna. */
    if (ilPopupMostra(era.entity)) return;
    const { image } = tessera;
    if (image.isConnected === false) return;
    if (typeof image.getClientRects === "function" && !image.getClientRects().length) return;
    provaIlVideo(tessera.camera, image).catch(() => {});
  }, LA_TESSERA_RIPARTE_DOPO);
  return true;
}

/* Il passaggio del video dalla tessera al popup. Torna la connessione, che da
 * qui in avanti è del popup: la chiude la sua pulizia, come una negoziata da
 * lui. `null` se la tessera non ha un WebRTC vivo e collegato. */
export function passaIlVideoDellaTessera(entity, videoEl) {
  const tessera = state.sessioni.get(entity);
  const flusso = tessera?.viva && tessera.pc && tessera.video?.srcObject;
  if (!flusso || !videoEl || tessera.pc.connectionState !== "connected") return null;
  state.sessioni.delete(entity);
  root.clearTimeout?.(tessera.timer);
  /* La tessera resta sotto il popup con l'ultimo fotogramma, non col buio: e'
   * quello che si rivede chiudendolo, finche' il suo video non riparte. */
  tieniLUltimoFotogramma(tessera.video, tessera.image);
  try {
    tessera.video.srcObject = null;
    const cornice = tessera.video.parentElement;
    if (cornice) delete cornice.dataset.dmVideo;
  } catch (_error) {}
  videoEl.srcObject = flusso;
  faiPartireIlVideo(videoEl, { conAudio: true }).catch(() => {});
  chiudiIlNegoziatoDelPopup = tessera.chiudi || null;
  root.__dmWebRtcPc = tessera.pc;
  try {
    root.eval('typeof _dmPc !== "undefined" && (_dmPc = __dmWebRtcPc)');
  } catch (_error) {}
  root._dmNativeSubId = tessera.idSottoscrizione ?? null;
  return tessera.pc;
}

async function avviaPerIlPopup(entityId, videoEl) {
  const entity = clean(entityId);
  try {
    chiudiIlNegoziatoDelPopup?.();
  } catch (_error) {}
  chiudiIlNegoziatoDelPopup = null;
  giroDelPopup += 1;
  const mioGiro = giroDelPopup;
  ilPopupGuardaDritta("");
  const sotto = state.sessioni.get(entity);
  nelPopup = {
    entity,
    video: videoEl,
    tessera: sotto?.image ? { camera: { entity }, image: sotto.image } : null,
  };
  /* La tessera della stessa telecamera stava già trasmettendo in WebRTC: il
   * suo video passa al popup così com'è, senza un negoziato nuovo. È il caso
   * più veloce che ci sia — il video c'è già — e prima lo si buttava via per
   * rifarlo da capo, con la telecamera che ne regge uno solo alla volta. */
  const passato = passaIlVideoDellaTessera(entity, videoEl);
  if (passato) return passato;
  /* Altrimenti la tessera si spegne: il popup si apre sopra di lei, quindi
   * nessuno la sta guardando — e per una telecamera che regge un flusso solo,
   * due sono uno di troppo. */
  spegniSessione(entity, { pausa: false });
  /* Prima dritta dal go2rtc di casa, se l'add-on ha detto che questa
   * telecamera ce l'ha: il video non passa da Home Assistant. Torna gia'
   * collegata. Se non si collega — da fuori casa, o go2rtc spento — si
   * continua qui sotto con la strada di Home Assistant, per chi ce l'ha; chi
   * non negozia in nativo lascia la strada alla fila, che ha HLS e proxy. E
   * se intanto il popup e' stato chiuso non si apre piu' niente. */
  if (vaDiretta(entity)) {
    try {
      const diretta = await avviaDaGo2rtc(entity, videoEl, {
        conAudio: true,
        quandoSiPuoChiudere: (chiudi) => {
          chiudiIlNegoziatoDelPopup = chiudi;
        },
      });
      root.__dmWebRtcPc = diretta.pc;
      try {
        root.eval('typeof _dmPc !== "undefined" && (_dmPc = __dmWebRtcPc)');
      } catch (_error) {}
      root._dmNativeSubId = null;
      /* Chi guarda se il video dipinge (`installWebRtcDipinge`) deve sapere
       * che questa era la diretta: se resta nera, non si riprova a ogni
       * apertura. */
      ilPopupGuardaDritta(entity);
      return diretta.pc;
    } catch (errore) {
      if (mioGiro !== giroDelPopup) throw errore;
      chiudiIlNegoziatoDelPopup = null;
      const nativa =
        tipoDiFlusso(allStates()?.[entity], capacitaDellaTelecamera(entity)) === "web_rtc";
      if (!nativa) throw new Error(NON_SI_COLLEGA);
    }
  }
  /* Il tempo e' quello che la strategia ha dato a QUESTA strada, non un numero
   * scritto qui.
   *
   * Qui c'erano quindici secondi fissi, e il guscio intanto ne concedeva
   * dieci a una telecamera di casa e venticinque a una in cloud: il negoziato
   * e il velo «Connessione WebRTC…» andavano ognuno per conto suo. Da una
   * parte cinque secondi di velo in piu' prima che la fila passasse alla
   * strada dopo — il guscio aspetta che questa funzione torni PRIMA di
   * guardare il suo cronometro, quindi quei secondi li paga chi guarda. Dall
   * altra, peggio: a un'Arlo o a una Ring la trattativa veniva interrotta al
   * quindicesimo secondo, dieci prima della fine del tempo che il guscio le
   * aveva dato — cioe' proprio alle telecamere che di tempo hanno bisogno si
   * toglieva la strada che avrebbe funzionato.
   *
   * `attesaDelFlusso` e' lo stesso conto che fa la strategia per la strada
   * nativa: un tempo solo, e questa funzione lo rispetta invece di averne
   * uno suo. */
  const sessione = await avviaWebRtcNativo(entity, videoEl, {
    attesa: attesaDelFlusso(allStates()?.[entity], capacitaDellaTelecamera(entity)),
    conAudio: true,
    quandoSiPuoChiudere: (chiudi) => {
      chiudiIlNegoziatoDelPopup = chiudi;
    },
  });
  root.__dmWebRtcPc = sessione.pc;
  try {
    root.eval('typeof _dmPc !== "undefined" && (_dmPc = __dmWebRtcPc)');
  } catch (_error) {}
  root._dmNativeSubId = sessione.idSottoscrizione;
  /* «Caricamento telecamera ancora lento.» Il negoziato finisce quando arriva
   * la risposta di Home Assistant, ma il video passa solo se poi la
   * connessione si fa davvero. Fuori casa, senza un server che faccia da
   * ponte, non si fa mai: e il guscio aspettava il primo fotogramma fino in
   * fondo al suo tempo, dieci o venticinque secondi, su una connessione gia'
   * fallita. Adesso si aspetta che si colleghi, per poco: chi si collega lo fa
   * in un secondo o due, e chi non si collega lascia subito la strada a HLS o
   * MJPEG (#63). */
  try {
    await siCollega(sessione.pc);
  } catch (errore) {
    try {
      sessione.chiudi?.();
    } catch (_error) {}
    throw errore;
  }
  return sessione.pc;
}

/** Il tempo che ha una connessione, dopo la risposta, per collegarsi. */
export const COLLEGAMENTO_ENTRO = 6000;
export const NON_SI_COLLEGA = "webrtc-non-si-collega";

/**
 * Si risolve quando la connessione e' collegata, cade se fallisce o se entro
 * `entro` millisecondi non si e' collegata. Il primo fotogramma puo' arrivare
 * dopo (la telecamera aspetta il suo fotogramma intero): quello lo aspetta il
 * guscio, col suo tempo. Qui si guarda solo che la strada ci sia.
 */
export function siCollega(pc, entro = COLLEGAMENTO_ENTRO) {
  const collegata = () =>
    pc?.connectionState === "connected" ||
    ["connected", "completed"].includes(pc?.iceConnectionState);
  const caduta = () =>
    ["failed", "closed"].includes(pc?.connectionState) || pc?.iceConnectionState === "failed";
  if (!pc || collegata()) return Promise.resolve(pc);
  if (caduta()) return Promise.reject(new Error(NON_SI_COLLEGA));
  return new Promise((resolve, reject) => {
    let finito = false;
    const fine = (errore) => {
      if (finito) return;
      finito = true;
      root.clearTimeout?.(timer);
      pc.removeEventListener?.("connectionstatechange", guarda);
      pc.removeEventListener?.("iceconnectionstatechange", guarda);
      if (errore) reject(errore);
      else resolve(pc);
    };
    const guarda = () => {
      if (collegata()) fine();
      else if (caduta()) fine(new Error(NON_SI_COLLEGA));
    };
    const timer = root.setTimeout?.(() => fine(new Error(NON_SI_COLLEGA)), entro);
    pc.addEventListener?.("connectionstatechange", guarda);
    pc.addEventListener?.("iceconnectionstatechange", guarda);
  });
}

/** Ferma il negoziato del popup, se ce n'e' uno in volo. */
export function fermaIlNegoziatoDelPopup() {
  giroDelPopup += 1;
  ilPopupGuardaDritta("");
  ridaiLaTesseraAlMuro();
  if (!chiudiIlNegoziatoDelPopup) return false;
  try {
    chiudiIlNegoziatoDelPopup();
  } catch (_error) {}
  chiudiIlNegoziatoDelPopup = null;
  return true;
}

function installaNelPopup() {
  if (
    typeof root.dmStartWebRTCNative !== "function" ||
    root.dmStartWebRTCNative.__dmTelecameraWebRtc
  )
    return false;
  avviaPerIlPopup.__dmTelecameraWebRtc = true;
  avviaPerIlPopup.__dmPrevious = root.dmStartWebRTCNative;
  root.dmStartWebRTCNative = avviaPerIlPopup;
  /* Chiudere il popup ferma anche il negoziato che stava ancora trattando.
   *
   * La pulizia del guscio chiude quello che trova in `_dmPc`, e li' dentro una
   * connessione ci arriva solo a negoziato RIUSCITO: una trattativa ancora in
   * volo la pulizia non la vedeva, e restava aperta sulla telecamera dopo che
   * il popup era gia' chiuso. */
  const pulizia = root.dmCamCleanup;
  if (typeof pulizia === "function" && !pulizia.__dmTelecameraWebRtc) {
    const nostra = (...argomenti) => {
      fermaIlNegoziatoDelPopup();
      return pulizia.apply(root, argomenti);
    };
    nostra.__dmTelecameraWebRtc = true;
    nostra.__dmPrevious = pulizia;
    root.dmCamCleanup = nostra;
  }
  return true;
}

export function installTelecameraWebRtc() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installaNelPopup();
  for (const evento of ["dashboardmodern:legacy-ready", "pageshow"])
    root.addEventListener?.(evento, installaNelPopup);
  /* I server ICE in anticipo: quando il socket è pronto, e a ogni cambio di
   * pagina (chi va sulle telecamere le apre di lì a poco). Dopo che le
   * capacità sono arrivate, che dicono chi negozia. */
  const prepara = () => root.setTimeout?.(() => senzaCadere(preparaLeTelecamere), 1500);
  for (const evento of ["dashboardmodern:runtime-ready", "dashboardmodern:legacy-ready"])
    root.addEventListener?.(evento, prepara);
  quandoSiCambiaPagina(() => senzaCadere(preparaLeTelecamere));
  return true;
}

senzaCadere(installTelecameraWebRtc);
