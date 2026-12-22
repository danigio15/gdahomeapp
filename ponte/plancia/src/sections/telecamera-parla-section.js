/* «Parla» nel popup della telecamera.
 *
 * «Ho bisogno di attivare su una telecamera anche la possibilità di parlare»:
 * nell'app della marca si parla, nella plancia c'era solo il «Parla» del
 * citofono sul pannello a muro. Qui ci sono le due metà che mancavano:
 *
 *   · nella scheda delle telecamere, la casella «Si può parlare», spenta di
 *     serie, accanto a «dal vivo» — entra nel record passando da
 *     `dmSaveCameras`, come le altre;
 *   · nel popup, per le telecamere che ce l'hanno accesa, il tasto 🎤 «Parla»:
 *     apre il microfono e manda la voce su una connessione sua, accanto al
 *     video che si sta già guardando (`apriLaVoce`). Un secondo tocco chiude.
 *
 * Il tasto sta sotto il riquadro del video, fuori dal corpo che le strade del
 * guscio riscrivono a ogni tentativo (WebRTC, HLS, MJPEG, istantanee): la voce
 * non dipende da quale strada ha vinto, e non cade quando il video cambia
 * strada. Chiudere il popup, o aprirci un'altra telecamera, chiude la voce. */
import { PERCHE_NON_PARLA, percheNonParla, puoParlare } from "../core/telecamera-parla.js";
import { clean, doc, esc, installStyle, onEditorRedraw, root, t, wrapFunction } from "./shared.js";
import { apriLaVoce } from "./telecamera-webrtc-section.js";

const KEY = "__DASHBOARDMODERN_TELECAMERA_PARLA__";
const state = (root[KEY] ||= { installed: false, voce: null, errore: "", entity: "" });

const CAMPO = "dm-cam-parla";
const TASTO = "dm-cam-parla-tasto";

const valoreDi = (id) => clean(doc?.getElementById?.(id)?.value);

/* ── la casella nella scheda ─────────────────────────────────────────────── */

function ancora() {
  return (
    doc?.getElementById?.("dm-cam-vivo")?.closest?.(".dm-vivo-casella") ||
    doc?.getElementById?.("dm-cam-rtsp")?.closest?.(".dm-rtsp-casella") ||
    doc?.getElementById?.("ed-cam-stream") ||
    null
  );
}

function telecameraDelForm() {
  const nome = valoreDi("ed-cam-name");
  const entita = valoreDi("ed-cam-ent");
  if (!nome && !entita) return null;
  return (
    (root.getCameras?.() || []).find(
      (cam) => clean(cam?.name) === nome && clean(cam?.entity) === entita,
    ) || null
  );
}

function campoMarkup(acceso) {
  return `<label class="dm-vivo-riga dm-parla-riga">
    <input type="checkbox" id="${CAMPO}"${acceso ? " checked" : ""}>
    <span class="dm-vivo-testo">
      <b>${esc(t("Si può parlare (audio di ritorno)", "Two-way audio (you can talk)"))}</b>
      <small>${esc(
        t(
          "Nel popup compare il tasto «Parla»: la tua voce arriva all'altoparlante della telecamera. Serve una telecamera con l'audio di ritorno e una sorgente go2rtc che lo sappia usare — per le Tapo la riga tapo:// sotto il flusso, per le ONVIF «Profile T» l'indirizzo rtsp:// senza ffmpeg. Il microfono si apre solo in HTTPS o dall'app.",
          "The popup gets a “Talk” button: your voice reaches the camera's speaker. It needs a camera with two-way audio and a go2rtc source that can use it — for Tapo the tapo:// line under the stream, for ONVIF “Profile T” the rtsp:// address without ffmpeg. The microphone only opens over HTTPS or in the app.",
        ),
      )}</small>
    </span>
  </label>`;
}

function metti() {
  const dove = ancora();
  if (!dove) return false;
  if (doc?.getElementById?.(CAMPO)) return false;
  const casella = doc.createElement("div");
  casella.className = "dm-vivo-casella dm-parla-casella";
  casella.innerHTML = campoMarkup(puoParlare(telecameraDelForm() || {}));
  dove.after(casella);
  return true;
}

/* Un'altra telecamera aperta con la matita: la spunta dice di lei. */
function rileggi() {
  const casella = doc?.getElementById?.(CAMPO);
  if (!casella) return false;
  casella.checked = puoParlare(telecameraDelForm() || {});
  return true;
}

function arricchisci(cams) {
  const casella = doc?.getElementById?.(CAMPO);
  if (!Array.isArray(cams) || !casella) return cams;
  const acceso = casella.checked === true;
  const nome = valoreDi("ed-cam-name");
  const entita = valoreDi("ed-cam-ent");
  return cams.map((cam) => {
    if (clean(cam?.name) !== nome || clean(cam?.entity) !== entita) return cam;
    if (puoParlare(cam) === acceso) return cam;
    return { ...cam, parla: acceso };
  });
}

function intercettaIlSalvataggio() {
  const originale = root.dmSaveCameras;
  if (typeof originale !== "function" || originale.__dmParla) return false;
  function nostro(cams, ...resto) {
    return originale.call(this, arricchisci(cams), ...resto);
  }
  Object.assign(nostro, originale);
  nostro.__dmParla = true;
  nostro.__dmPrevious = originale;
  root.dmSaveCameras = nostro;
  return true;
}

/* ── il tasto nel popup ──────────────────────────────────────────────────── */

const ICONA = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>`;

function frase(perche) {
  switch (perche) {
    case PERCHE_NON_PARLA.SENZA_HTTPS:
      return t(
        "Il microfono si apre solo in HTTPS: apri la plancia da Nabu Casa, da un indirizzo https o dall'app.",
        "The microphone only opens over HTTPS: open the dashboard through Nabu Casa, an https address or the app.",
      );
    case PERCHE_NON_PARLA.MICROFONO_NEGATO:
      return t(
        "Il microfono non è permesso: consentilo a questa pagina (o all'app) e riprova.",
        "The microphone is not allowed: allow it for this page (or the app) and try again.",
      );
    case PERCHE_NON_PARLA.SENZA_MICROFONO:
      return t("Questo dispositivo non ha un microfono libero.", "This device has no microphone available.");
    case PERCHE_NON_PARLA.NON_ASCOLTA:
      return t(
        "La telecamera non riceve la voce: in go2rtc il suo flusso non ha una sorgente che parla. Per una Tapo aggiungi sotto il flusso la riga tapo://; una sorgente ffmpeg: da sola non porta la voce.",
        "The camera does not receive the voice: in go2rtc its stream has no source that can talk. For a Tapo add the tapo:// line under the stream; an ffmpeg: source alone does not carry the voice.",
      );
    default:
      return t(
        "La voce non si collega alla telecamera. Riprova; da fuori casa serve la strada WebRTC di Home Assistant.",
        "The voice cannot reach the camera. Try again; from outside the home it needs Home Assistant's WebRTC path.",
      );
  }
}

export function tastoMarkup({ stato = "fermo", errore = "" } = {}) {
  const parla = stato === "parla";
  const apre = stato === "apre";
  const scritta = parla
    ? t("Stai parlando · tocca per chiudere", "Talking · tap to stop")
    : apre
      ? t("Apro il microfono…", "Opening the microphone…")
      : t("Parla", "Talk");
  return `<button type="button" class="dm-parla-tasto" data-stato="${esc(stato)}" data-dm-parla
      aria-pressed="${parla ? "true" : "false"}"${apre ? " disabled" : ""}>
      <span class="dm-parla-icona">${ICONA}</span><span>${esc(scritta)}</span>
    </button>${
      errore ? `<small class="dm-parla-perche" role="status">${esc(frase(errore))}</small>` : ""
    }`;
}

function disegna() {
  const tasto = doc?.getElementById?.(TASTO);
  if (!tasto) return;
  const stato = state.voce?.pronta ? "parla" : state.voce ? "apre" : "fermo";
  tasto.innerHTML = tastoMarkup({ stato, errore: state.errore });
}

function smetti() {
  const voce = state.voce;
  state.voce = null;
  if (!voce) return;
  try {
    voce.chiudi?.();
  } catch (_error) {}
  for (const traccia of voce.microfono?.getTracks?.() || []) {
    try {
      traccia.stop();
    } catch (_error) {}
  }
}

function togliIlTasto() {
  smetti();
  state.errore = "";
  state.entity = "";
  doc?.getElementById?.(TASTO)?.remove?.();
}

async function parla() {
  if (state.voce) {
    smetti();
    disegna();
    return;
  }
  const entity = state.entity;
  if (!entity) return;
  state.errore = "";
  if (root.isSecureContext === false) {
    state.errore = PERCHE_NON_PARLA.SENZA_HTTPS;
    disegna();
    return;
  }
  if (!root.navigator?.mediaDevices?.getUserMedia) {
    state.errore =
      root.isSecureContext === false ? PERCHE_NON_PARLA.SENZA_HTTPS : PERCHE_NON_PARLA.SENZA_MICROFONO;
    disegna();
    return;
  }
  const voce = { pronta: false, chiudi: null, microfono: null };
  state.voce = voce;
  disegna();
  try {
    const microfono = await root.navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    voce.microfono = microfono;
    if (state.voce !== voce) throw new Error("closed");
    const sessione = await apriLaVoce(entity, microfono, {
      quandoSiPuoChiudere: (chiudi) => {
        voce.chiudi = chiudi;
      },
    });
    voce.chiudi = sessione.chiudi;
    if (state.voce !== voce) throw new Error("closed");
    voce.pronta = true;
    /* La connessione che cade da sola (la telecamera spenta, la rete) chiude
     * la voce: il tasto non deve dire «stai parlando» a nessuno. */
    sessione.pc?.addEventListener?.("connectionstatechange", () => {
      if (state.voce === voce && ["failed", "closed", "disconnected"].includes(sessione.pc.connectionState)) {
        smetti();
        state.errore = PERCHE_NON_PARLA.NON_SI_COLLEGA;
        disegna();
      }
    });
    disegna();
  } catch (errore) {
    const mia = state.voce === voce;
    if (mia) state.voce = null;
    try {
      voce.chiudi?.();
    } catch (_error) {}
    for (const traccia of voce.microfono?.getTracks?.() || []) {
      try {
        traccia.stop();
      } catch (_error) {}
    }
    if (!mia || clean(errore?.message) === "closed") return;
    state.errore = percheNonParla(errore);
    disegna();
  }
}

/* Il tasto va solo nel popup delle telecamere (`details-list`): il Colpo
 * d'occhio e la casa in 3D usano lo stesso motore dentro un loro riquadro, e
 * li' un tasto in piu' non ha un posto pensato per lui. */
function mettiIlTasto(cam, content) {
  if (!content || content.id !== "details-list") return false;
  const entity = clean(cam?.entity);
  /* Gia' al suo posto per questa telecamera: resta com'e'. Il popup puo'
   * passare di qui due volte nella stessa apertura, e la seconda non deve
   * chiudere la voce di chi sta gia' parlando. */
  const gia = doc?.getElementById?.(TASTO);
  if (gia && entity && state.entity === entity && puoParlare(cam) && gia.parentNode === content.parentNode)
    return true;
  togliIlTasto();
  if (!puoParlare(cam)) return false;
  if (!entity) return false;
  state.entity = entity;
  const tasto = doc.createElement("div");
  tasto.id = TASTO;
  tasto.className = "dm-parla";
  content.after(tasto);
  disegna();
  return true;
}

/* Il tasto si mette dal piu' esterno degli involucri di `dmCamOpen`.
 *
 * «Ora e' collegato in WebRTC ma non vedo il Parla»: chi si avvolge dopo di
 * noi (la scorciatoia della strada gia' nota) quando il video parte subito non
 * chiama piu' chi sta sotto, e il tasto appeso li' sotto non compariva proprio
 * quando il video andava bene. Percio' ci si riavvolge ogni volta che in cima
 * non ci siamo noi, e chi installa un involucro dopo richiama questa. */
function avvolgiIlPopup() {
  const apri = root.dmCamOpen;
  if (typeof apri === "function" && !apri.__dmParla) {
    function avvolta(cam, title, content, ...resto) {
      try {
        mettiIlTasto(cam, content);
      } catch (_error) {}
      return apri.call(this, cam, title, content, ...resto);
    }
    Object.assign(avvolta, apri);
    avvolta.__dmParla = true;
    avvolta.__dmPrevious = apri;
    root.dmCamOpen = avvolta;
  }
  const chiudi = root.dmCamChiudi;
  if (typeof chiudi === "function" && !chiudi.__dmParla) {
    function chiusa(...argomenti) {
      try {
        togliIlTasto();
      } catch (_error) {}
      return chiudi.apply(this, argomenti);
    }
    Object.assign(chiusa, chiudi);
    chiusa.__dmParla = true;
    chiusa.__dmPrevious = chiudi;
    root.dmCamChiudi = chiusa;
  }
}

function onClick(event) {
  const tasto = event.target?.closest?.("[data-dm-parla]");
  if (!tasto) return;
  event.preventDefault();
  parla().catch(() => {});
}

function installStyles() {
  installStyle(
    "dm-telecamera-parla",
    `
      .dm-parla{display:flex;flex-direction:column;align-items:center;gap:6px;margin:10px 0 2px}
      .dm-parla-tasto{
        display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 18px;
        border-radius:999px;border:1px solid var(--card-border,#e2e8f0);
        background:var(--card-background-color,#fff);color:var(--text,#0f172a);
        font:inherit;font-size:14px;font-weight:800;cursor:pointer}
      .dm-parla-tasto:disabled{opacity:.7;cursor:progress}
      .dm-parla-icona{display:inline-flex;width:20px;height:20px}
      .dm-parla-icona svg{width:100%;height:100%}
      .dm-parla-tasto[data-stato="parla"]{
        background:#dc2626;border-color:#dc2626;color:#fff;
        box-shadow:0 0 0 4px rgba(220,38,38,.18)}
      .dm-parla-perche{
        max-width:440px;text-align:center;font-size:12px;line-height:1.45;
        color:var(--text-dim,#64748b)}
    `,
  );
}

export function installTelecameraParla() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStyles();
  doc.addEventListener("click", onClick);
  onEditorRedraw("__dmTelecameraParla", () => {
    metti();
    intercettaIlSalvataggio();
    wrapFunction("edEditCamera", "__dmParlaRilegge", rileggi);
  });
  metti();
  intercettaIlSalvataggio();
  wrapFunction("edEditCamera", "__dmParlaRilegge", rileggi);
  avvolgiIlPopup();
  for (const evento of ["dashboardmodern:legacy-ready", "pageshow"])
    root.addEventListener?.(evento, avvolgiIlPopup);
  return true;
}

export { arricchisci, avvolgiIlPopup, metti, mettiIlTasto, rileggi, togliIlTasto };
