/* Il video vero di una telecamera: WebRTC e HLS, come li parla Home Assistant.
 *
 * «Continuano a non funzionare in live streaming, e nemmeno se metto nome
 * webrtc parte.» Una telecamera in cloud — Arlo, Ring, Nest — non ha un
 * flusso MJPEG da dare: il proxy di Home Assistant ripete l'ultima istantanea,
 * e il video «dal vivo» e' una foto ferma con scritto LIVE sopra. Il video
 * vero passa da un'altra porta: Home Assistant dichiara, su ogni telecamera,
 * `frontend_stream_type` — `web_rtc` quando negozia via `camera/webrtc/offer`
 * (go2rtc e' dentro Home Assistant dal 2024.12), `hls` quando serve una
 * playlist da `camera/stream`. E' un dato, e questo modulo lo legge.
 *
 * Il modulo e' puro: niente socket, niente DOM. Decide che strada prendere,
 * traduce la risposta dei server ICE, e tiene la regola delle pause — un
 * video che non e' partito non si richiede ogni quattro secondi.
 */

import { tipiDiFlusso } from "./strategie-telecamera.js";

const pulito = (valore) => String(valore ?? "").trim();

/**
 * La strada che Home Assistant dichiara per questa telecamera.
 *
 * Leggeva il solo `frontend_stream_type`, che Home Assistant ha tolto dagli
 * attributi nella 2025.6 (#164): da allora la tessera «dal vivo» non trovava
 * mai una strada, e restava sul fotogramma — che per una Ring senza
 * abbonamento non arriva nemmeno. Adesso la risposta e' la stessa del popup:
 * le capacita' chieste a Home Assistant, poi l'attributo vecchio per chi ce
 * l'ha ancora, poi il bit dei flussi. WebRTC prima, perche' dove c'e' e' la
 * strada che Home Assistant stesso sceglie.
 */
export function tipoDiFlusso(stato = {}, capacita = null) {
  const vecchio = pulito(stato?.attributes?.frontend_stream_type).toLowerCase();
  if (!capacita && vecchio === "webrtc") return "web_rtc";
  const tipi = tipiDiFlusso(stato || {}, capacita);
  if (tipi.has("web_rtc")) return "web_rtc";
  if (tipi.has("hls")) return "hls";
  return "";
}

/* I server ICE di casa.
 *
 * `camera/webrtc/get_client_config` risponde con la configurazione che Home
 * Assistant vuole per quella telecamera: gli STUN di go2rtc e, per chi ha
 * Home Assistant Cloud, i TURN di Nabu Casa — che sono la differenza fra un
 * video che parte da fuori casa e uno che resta nero. Senza risposta si
 * ripiega su uno STUN pubblico, che in casa basta. */
export const STUN_DI_RIPIEGO = Object.freeze([{ urls: "stun:stun.l.google.com:19302" }]);

export function serverIce(risposta) {
  const configurazione = risposta?.configuration || risposta || {};
  const elenco = Array.isArray(configurazione.iceServers) ? configurazione.iceServers : [];
  const validi = elenco.filter(
    (voce) => voce && (typeof voce.urls === "string" || Array.isArray(voce.urls)),
  );
  return {
    iceServers: validi.length ? validi : [...STUN_DI_RIPIEGO],
    /* `getCandidatesUpfront`: alcuni server vogliono l'offerta gia' completa
     * dei candidati, senza trickle. Lo dice Home Assistant. */
    tuttiPrima: Boolean(risposta?.getCandidatesUpfront ?? configurazione.getCandidatesUpfront),
    /* `dataChannel`: il canale dati che alcune integrazioni vogliono trovare
     * nell'offerta (#164). Il lettore di Home Assistant lo apre quando c'e', e
     * un'offerta senza e' un'offerta diversa da quella che l'integrazione ha
     * provato. */
    canaleDati: pulito(risposta?.dataChannel ?? configurazione.dataChannel),
  };
}

/** Un candidato ICE come lo vuole il socket: solo i tre campi che contano. */
export function candidatoInJson(candidato) {
  if (!candidato) return null;
  const dato = typeof candidato.toJSON === "function" ? candidato.toJSON() : candidato;
  const testo = pulito(dato?.candidate);
  if (!testo) return null;
  return {
    candidate: testo,
    sdpMid: dato.sdpMid ?? null,
    sdpMLineIndex: Number.isFinite(dato.sdpMLineIndex) ? dato.sdpMLineIndex : null,
  };
}

/** Il candidato che arriva da Home Assistant: a volte e' una stringa nuda. */
export function candidatoDaEvento(evento) {
  const grezzo = evento?.candidate;
  if (!grezzo) return null;
  if (typeof grezzo === "string") return { candidate: grezzo, sdpMid: null, sdpMLineIndex: 0 };
  return candidatoInJson(grezzo);
}

/* ── i candidati dentro l'offerta ─────────────────────────────────────── */

/* «Non mi funziona più il WebRTC»: da fuori casa, tutte le telecamere in
 * MJPEG. La trattativa riusciva — Home Assistant portava l'offerta al go2rtc
 * di Frigate e riportava la risposta — e poi il video non arrivava mai.
 *
 * Gli indirizzi a cui farsi trovare la plancia li mandava DOPO l'offerta, uno
 * per uno (`camera/webrtc/candidate`), che è il modo svelto. Ma non tutte le
 * integrazioni li portano a destinazione: quella di Frigate li butta («Ignore
 * WebRTC candidates for Frigate cameras»), perché col suo go2rtc la trattativa
 * è una domanda e una risposta sole. Così go2rtc non sapeva dove fosse chi
 * guarda, e l'unico verso possibile restava l'altro: chi guarda che arriva a
 * go2rtc. In casa c'è l'indirizzo di casa; da fuori serve la porta 8555 aperta
 * sul router, e chi non l'ha — o l'ha persa — restava senza video.
 *
 * Con gli indirizzi DENTRO l'offerta go2rtc sa dove bussare, e bussa lui: da
 * dentro casa verso fuori si esce sempre. Li si aspetta poco: appena c'è
 * quello che serve per farsi trovare da fuori (il relay di chi ha un TURN, lo
 * srflx di chi ha solo uno STUN) l'offerta parte, e comunque entro il tetto.
 * Quelli che arrivano dopo si mandano come prima, per chi li ascolta. */
export const CANDIDATI_ENTRO = 1000;

/** Il tipo di un candidato ICE: `host`, `srflx`, `relay`, `prflx`; `""` se non si legge. */
export function tipoDelCandidato(candidato) {
  const testo = typeof candidato === "string" ? candidato : candidato?.candidate;
  const trovato = /\styp\s+([a-z]+)/i.exec(String(testo ?? ""));
  return trovato ? trovato[1].toLowerCase() : "";
}

function hannoIlProtocollo(iceServers, protocollo) {
  for (const voce of Array.isArray(iceServers) ? iceServers : []) {
    const indirizzi = Array.isArray(voce?.urls) ? voce.urls : [voce?.urls];
    if (indirizzi.some((uno) => protocollo.test(String(uno ?? "")))) return true;
  }
  return false;
}

/**
 * Se i candidati raccolti finora bastano per far partire l'offerta.
 *
 * `tipi` sono i tipi già arrivati. Con un TURN si aspetta il relay, che passa
 * da qualunque rete; con solo uno STUN lo srflx, l'indirizzo con cui chi
 * guarda si vede da fuori; senza server non c'è niente da aspettare oltre il
 * primo candidato di casa.
 */
export function candidatiCheBastano(tipi, iceServers) {
  const arrivati = tipi instanceof Set ? tipi : new Set(tipi || []);
  if (hannoIlProtocollo(iceServers, /^turns?:/i)) return arrivati.has("relay");
  if (hannoIlProtocollo(iceServers, /^stuns?:/i)) return arrivati.has("srflx");
  return arrivati.size > 0;
}

/* ── le pause ─────────────────────────────────────────────────────────── */

/* Un video che non e' partito si riprova fra un minuto, non fra quattro
 * secondi: una telecamera che dorme ci mette dieci secondi a svegliarsi e
 * richiederla di continuo la tiene sveglia per niente. Il segno sta
 * sull'immagine della tessera, dove sta anche quello del flusso MJPEG. */
export const PAUSA_VIDEO_MS = 60_000;

export function videoInPausa(immagine, adesso = Date.now()) {
  const fino = Number(immagine?.dataset?.dmCameraVideoPausa);
  return Number.isFinite(fino) && fino > adesso;
}

export function mettiInPausaIlVideo(immagine, adesso = Date.now(), durata = PAUSA_VIDEO_MS) {
  if (!immagine?.dataset) return 0;
  const fino = adesso + Math.max(0, Number(durata) || 0);
  immagine.dataset.dmCameraVideoPausa = String(fino);
  return fino;
}

/* ── un video che non dipinge ─────────────────────────────────────────────
 *
 * «Solo su queste tre telecamere: non si riescono a vedere. L'immagine va e
 * viene.» Nella griglia dal vivo tre riquadri restavano blu scuro mentre gli
 * altri nove si vedevano: il fondo del video, sopra un'istantanea che c'era.
 *
 * La tessera dava il video per partito all'evento `playing` del lettore. Ma
 * il lettore suona anche quando di immagini non ne arrivano: una trattativa
 * che porta solo l'audio, un flusso in un formato che quel browser non sa
 * decodificare (l'H.265 di molte telecamere). Il video saliva sopra la foto,
 * nero. Poi la connessione cadeva, tornava la foto, dopo un minuto si
 * riprovava, e di nuovo nero: va e viene.
 *
 * Tre regole, e stanno qui perche' si provano senza un browser:
 *   · il video sale sopra la foto solo quando dipinge davvero — ha una
 *     larghezza e, dove il browser lo dice, almeno un fotogramma decodificato;
 *   · una telecamera che si collega e non dipinge non si riprova fra un
 *     minuto: per dieci minuti vive di istantanee, che si vedono;
 *   · un video partito che smette di dipingere (collegato, ma fermo) scende
 *     e lascia la foto, e si riprova dopo cinque minuti.
 */

/** Se quel video sta mostrando un'immagine vera. */
export function ilVideoDipinge(video) {
  if (!video || !(Number(video.videoWidth) > 0)) return false;
  try {
    const qualita = video.getVideoPlaybackQuality?.();
    if (qualita && Number.isFinite(qualita.totalVideoFrames) && qualita.totalVideoFrames === 0)
      return false;
  } catch (_errore) {}
  return true;
}

/** Quanti fotogrammi ha contato finora, o `null` dove il browser non lo dice. */
export function fotogrammiDelVideo(video) {
  try {
    const n = video?.getVideoPlaybackQuality?.()?.totalVideoFrames;
    return Number.isFinite(n) ? n : null;
  } catch (_errore) {
    return null;
  }
}

export const PAUSA_SENZA_IMMAGINE_MS = 10 * 60_000;
export const PAUSA_VIDEO_FERMO_MS = 5 * 60_000;
export const VIDEO_FERMO_DOPO_MS = 12_000;

/**
 * Il video si e' fermato? `memoria` e' della sessione (`{ fotogrammi,
 * fermoDa }`) e si aggiorna qui. Chi non si vede — la scheda dietro, la
 * tessera fuori dallo schermo — non si giudica: un browser puo' smettere di
 * dipingere quello che nessuno guarda. E dove il conto dei fotogrammi non
 * c'e', non si sa: non e' fermo.
 */
export function ilVideoSiEFermato(memoria, fotogrammi, adesso, { siVede = true } = {}) {
  if (!memoria) return false;
  if (!siVede || fotogrammi === null || fotogrammi === undefined) {
    memoria.fermoDa = 0;
    return false;
  }
  if (fotogrammi !== memoria.fotogrammi) {
    memoria.fotogrammi = fotogrammi;
    memoria.fermoDa = 0;
    return false;
  }
  memoria.fermoDa ||= adesso;
  return adesso - memoria.fermoDa >= VIDEO_FERMO_DOPO_MS;
}

/* Le telecamere che non dipingono, per entita': il segno sull'immagine se ne
 * va quando la griglia si ridisegna, e a ogni apertura si rifarebbe l'attesa
 * intera. `registro` e' una `Map`. */
export function senzaImmagineFinoA(registro, entity, adesso = Date.now()) {
  const fino = Number(registro?.get?.(pulito(entity)));
  return Number.isFinite(fino) && fino > adesso ? fino : 0;
}

export function segnaSenzaImmagine(registro, entity, adesso = Date.now(), durata) {
  const chi = pulito(entity);
  if (!registro?.set || !chi) return 0;
  const fino = adesso + (Number(durata) > 0 ? Number(durata) : PAUSA_SENZA_IMMAGINE_MS);
  registro.set(chi, fino);
  return fino;
}

/** Quanto aspettare il primo fotogramma: chi dorme ha bisogno di piu' tempo. */
export const ATTESA_VIDEO = Object.freeze({ SVEGLIA: 25_000, LOCALE: 12_000 });

export function attesaDelVideo(stato = {}) {
  const acceso = pulito(stato?.state).toLowerCase() === "streaming";
  return acceso ? ATTESA_VIDEO.LOCALE : ATTESA_VIDEO.SVEGLIA;
}
