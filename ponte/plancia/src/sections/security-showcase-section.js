// DM-FIX-20260817C
/* Security section redesign.
 *
 * Rebuilds the Sicurezza page as an operations console: a masthead, one alarm
 * console with a radar-style status orb, and the cameras as light cards that
 * match the rest of the dashboard. Only the video area itself stays dark, which
 * is the letterbox of the frame rather than a panel behind the cards.
 *
 * Contracts preserved on purpose — the legacy runtime keeps owning behaviour:
 * - the alarm console is still `#alarm-stage`, so the legacy render loop keeps
 *   toggling `.armed` / `.triggered`, writing `--al-col` / `--al-rgb` /
 *   `--al-soft` and hiding the block when the alarm is not mapped;
 * - `#alarm-icon-new`, `#alarm-state-text-new` and `#alarm-state-timer` (with
 *   its `.show` class) keep the same ids, and the mode buttons keep the
 *   `.alarm-mode-btn[data-mode]` contract plus their `promptPinAndSet()` calls,
 *   so the PIN keypad flow is untouched;
 * - camera tiles stay `.cam-card` inside `#cam-grid` with `<img id="cam-…">`
 *   and `.cam-time`, which is what `refreshCameras()` / the live-ui camera
 *   owner / `updateCamClocks()` write into;
 * - opening a camera still goes through `apriCamera(slug, title)`, so WebRTC →
 *   HLS → MJPEG → polling, the audio panel and `toggleFullScreenCam()` behave
 *   exactly as before.
 *
 * "Protetto / Intrusione" is rendered from the legacy `.armed` / `.triggered`
 * classes in pure CSS, so no alarm logic is duplicated here. The three words
 * are the only copy this file keeps in a stylesheet, and they are written into
 * it in the active language: text that lives in `content:` produces no text
 * node, so neither the catalog nor the DOM pass can reach it afterwards. The
 * stylesheet is therefore rebuilt when the language changes.
 */
import {
  ALARM_DISARM,
  ALARM_MODES,
  ALARM_MODE_CHOICE_KEY,
  CHIAVE_CENTRALE_SCELTA,
  CHIAVE_CENTRALI,
  RIF_CENTRALE,
  alarmActiveMode,
  alarmCodeNeeded,
  alarmModes,
  alarmVisibleModes,
  centraliAllarme,
  entitaDellaCentrale,
  nomeDellaCentrale,
  overridesPerCentrale,
} from "../core/alarm-panel.js";
import {
  ceQualcosaDaMostrare,
  ingressiDellaCentrale,
  zoneDellaCentrale,
} from "../core/le-zone-della-centrale.js";
import {
  CHIAVE_TELECAMERE_IN_SICUREZZA,
  leTelecamereSiVedono,
} from "../core/le-telecamere-si-vedono.js";
import {
  CHIAVE_PRESENZA,
  contoDellaPresenza,
  istanteDelCambio,
  presenzaDiCasa,
} from "../core/presenza-in-casa.js";
import { prossimoCambioDelDaQuando, quantoTempoInParole } from "../core/da-quanto.js";
import { attributiPerLeUltime } from "./ultime-rilevazioni-section.js";
import { CHIAVE_VARCHI, contoDeiVarchi, varchiDiCasa } from "../core/varchi-di-casa.js";
import { iDispositiviRicordati } from "../core/i-dispositivi-di-home-assistant.js";
import { CHIAVE_NOMI_RIVELATORI, conINomiScelti } from "../core/i-nomi-dei-rivelatori.js";
import {
  CASELLA_DELLO_SCATTATO,
  CHIAVE_ANTIFURTO_SCATTATO,
  CHIAVE_ANTIFURTO_SU_MISURA,
  PREFISSO_SU_MISURA,
  SPEGNI_LA_SIRENA,
  chiamataDelModo,
  eScattatoAdesso,
  ilCodiceApreIlModo,
  modoCheDisinserisce,
  normalizzaScattato,
  sirenaAccesa,
  zonaDelloScattato,
  ilModoChiedeIlCodice,
  modoDalServizio,
  modoSuMisuraAcceso,
  normalizzaModiSuMisura,
  tastiSuMisura,
} from "../core/antifurto-su-misura.js";
import {
  activeLocale,
  allStates,
  chiamaServizio,
  chiediAHomeAssistant,
  clean,
  disegnoDiCasa,
  doc,
  english,
  esc,
  jsArg,
  installStyle,
  lexicalGlobal,
  readJson,
  restyleOnLocaleChange,
  root,
  section,
  stanzaDiHomeAssistant,
  t,
  writeJsonIfChanged,
  senzaCadere,
} from "./shared.js";
import { disegnoDelCatalogo } from "../core/catalogo-disegni.js";
import { comandoCheEsclude, leggiIlRifiuto } from "../core/il-rifiuto-della-centrale.js";
import { normalizePeople } from "../core/person-model.js";
import {
  CHIAVE_RISERVATE,
  telecamereVisibili,
} from "../core/telecamere-riservate.js";
import { iconGlyphMarkup } from "./icon-engine-section.js";

const KEY = "__DASHBOARDMODERN_SECURITY_SHOWCASE__";
const STYLE_ID = "dm-security-showcase-style";
const state = (root[KEY] ||= { installed: false, listeners: false, requestingFrames: false });

const OFFLINE_STATES = new Set(["", "unavailable", "unknown", "none", "null"]);

/* Il disegno del cartellone tondo per ogni stato che il guscio sa raccontare.
 *
 * Gli inserimenti lo portano già scritto — è lo stesso `disegno` che veste il
 * loro tasto, così il tondo e il tasto acceso sotto dicono la stessa cosa con
 * lo stesso segno. Gli altri tre stati un tasto non ce l'hanno, e il loro
 * disegno sta scritto qui. */
export const DISEGNI_DEL_CARTELLONE = Object.freeze({
  ...Object.fromEntries(ALARM_MODES.map((voce) => [voce.state, voce.disegno])),
  [ALARM_DISARM.state]: ALARM_DISARM.disegno,
  triggered: "warning",
  pending: "timer",
  arming: "timer",
});

/**
 * Il disegno del cartellone tondo della pagina Sicurezza.
 *
 * Il guscio ci scriveva un'emoji — 🛡️ 🌙 🏡 ✈️ 🎚️ 🔓 🚨 ⏳ — mentre il tasto
 * sotto porta il disegno del catalogo. Con un tasto scritto a mano diventava la
 * stessa icona scelta in configurazione resa in due modi diversi a tre
 * centimetri di distanza, che è la #547 spostata invece che chiusa.
 *
 * `chiave` è quello che il guscio ha in mano: lo stato della centrale, o
 * l'identificativo del tasto su misura acceso. Torna "" per quello che non si
 * sa disegnare, e allora il guscio scrive l'emoji come ha sempre fatto: un
 * cartellone vuoto sarebbe peggio di un'emoji.
 */
export function disegnoDelCartellone(chiave, miei = []) {
  const nome = clean(chiave);
  if (!nome) return "";
  const mio = (Array.isArray(miei) ? miei : []).find((modo) => modo?.id === nome);
  if (mio) return iconGlyphMarkup("action", mio.icona, { size: 34 });
  const disegno = DISEGNI_DEL_CARTELLONE[nome];
  return disegno ? disegnoDelCatalogo(disegno, 34) : "";
}

const ICONS = Object.freeze({
  shield:
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.2 5 6v5.3c0 4.3 2.9 8.3 7 9.5 4.1-1.2 7-5.2 7-9.5V6l-7-2.8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m9.2 12.1 2 2 3.6-3.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  camera:
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 8.6 17 5.2l1.5 5.2L5 13.8 3.5 8.6Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M18.5 10.4 21.4 9l.9 3.2-2.9.9" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M6.6 13.4 8 18.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="19.4" r="1.6" stroke="currentColor" stroke-width="1.7"/></svg>',
  expand:
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9.5 4.5H4.5V9.5M14.5 4.5h5v5M9.5 19.5h-5v-5M14.5 19.5h5v-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  signal:
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.8 4.8 19.2 19.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 15.6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" fill="currentColor"/><path d="M7.6 12.4a6.2 6.2 0 0 1 3-1.7M16.4 12.4a6.2 6.2 0 0 0-2.3-1.5M4.6 9.2a10.6 10.6 0 0 1 3.6-2.2M19.4 9.2a10.6 10.6 0 0 0-4.6-2.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
});

const copy = () => ({
  title: sectionName(),
  subtitle: t("Antifurto e videosorveglianza", "Alarm system and video surveillance"),
  alarmCap: t("Stato antifurto", "Alarm status"),
  /* Il nome di ripiego di un'area senza nome, e come si dice come sta.
   *
   * Sotto il nome ci va uno STATO, non un comando: «Sblocca» è l'etichetta del
   * tasto che disinserisce, e letta lì diceva a chi guarda di premere invece
   * di dirgli che quell'area è a riposo. */
  area: t("Area", "Area"),
  /* Un trattino non è una parola: chiedere a tredici traduttori come si dice
   * «—» è il modo di avere tredici trattini diversi. */
  areaMuta: "—",
  areaSpenta: t("Disinserita", "Disarmed"),
  areaAccesa: (modo) => t(`Inserita · ${modo}`, `Armed · ${modo}`),
  areeInsieme: (quante) =>
    t(`${quante} aree insieme: i tasti valgono per tutte`, `${quante} areas together: the buttons apply to all`),
  areeAnnulla: t("Annulla", "Cancel"),
  areeSuggerimento: t(
    "Tieni premuta un'area per sceglierne più d'una",
    "Press and hold an area to pick more than one",
  ),
  loading: t("CARICAMENTO", "LOADING"),
  modes: {
    home: { label: t("Casa", "Home"), hint: t("Solo perimetro", "Perimeter only") },
    away: { label: t("Fuori", "Away"), hint: t("Inserimento totale", "Full arm") },
    night: { label: t("Notte", "Night"), hint: t("Perimetro attivo", "Perimeter") },
    vacation: { label: t("Vacanza", "Vacation"), hint: t("Assenza lunga", "Extended away") },
    custom: { label: t("Parziale", "Partial"), hint: t("Con esclusioni", "With bypass") },
    disarm: { label: t("Sblocca", "Disarm"), hint: t("Disinserisci", "Turn off") },
  },
  /* Il vocabolario della centrale (#511): quello che la plancia chiama presenza
   * e varco, sul pannello si chiama zona e ingresso. */
  zoneTitolo: t("Zone e ingressi", "Zones and entry points"),
  zone: t("Zone", "Zones"),
  ingressi: t("Ingressi", "Entry points"),
  /* Chi non risponde non si conta fra quelli a posto.
   *
   * E' la stessa regola delle pastiglie qui sotto — un sensore muto e' smorto,
   * non verde — ma il sommario la tradiva: contava sul TOTALE, e con quattro
   * zone tutte scollegate scriveva «4 in quiete», «4 chiusi». Su una sezione
   * Sicurezza quella non e' un'imprecisione: e' presentare come sorvegliata
   * una centrale che non sta guardando niente. I contatori tengono `liberi`,
   * `chiusi` e `muti` proprio per questo, e qui si usano quelli. */
  zoneSommario: (attive, libere, mute, movimento = 0) =>
    [
      attive ? `${attive} ${t("in allarme", "triggered")}` : "",
      movimento ? `${movimento} ${t("in movimento", "with motion")}` : "",
      libere ? `${libere} ${t("in quiete", "quiet")}` : "",
      mute === 1 ? `1 ${t("non risponde", "not answering")}` : mute ? `${mute} ${t("non rispondono", "not answering")}` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  ingressiSommario: (aperti, chiusi, muti) =>
    [
      aperti === 1 ? `1 ${t("aperto", "open")}` : aperti ? `${aperti} ${t("aperti", "open")}` : "",
      chiusi === 1 ? `1 ${t("chiuso", "closed")}` : chiusi ? `${chiusi} ${t("chiusi", "closed")}` : "",
      muti === 1 ? `1 ${t("non risponde", "not answering")}` : muti ? `${muti} ${t("non rispondono", "not answering")}` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  cctv: t("Videosorveglianza", "Video surveillance"),
  rec: "REC",
  live: "LIVE",
  noSignal: t("Nessun segnale", "No signal"),
  /* La telecamera risponde ma il fotogramma no (#294): la telecamera in cloud
   * che dorme, o il flusso che e' caduto e sta aspettando di riprovare. */
  noFrame: t("In attesa del fotogramma", "Waiting for a frame"),
  channelsOne: t("1 canale", "1 channel"),
  channels: (value) => t(`${value} canali`, `${value} channels`),
  activeCount: (value) => t(`${value} attivi`, `${value} live`),
  offlineCount: (value) => t(`${value} offline`, `${value} offline`),
  cctvOn: t("TVCC attivo", "CCTV live"),
  cctvOff: t("TVCC offline", "CCTV offline"),
  cctvNone: t("TVCC non configurato", "CCTV not configured"),
  /* Senza telecamere si dice e basta: la sezione non rimanda al Config. */
  empty: t("Nessuna telecamera configurata", "No camera configured"),
  openCamera: t("Apri la telecamera", "Open camera"),
});

function sectionName() {
  const names = readJson("cd_section_names", {});
  const custom = clean(names?.security);
  return custom || t("Sicurezza", "Security");
}

/* ── data ─────────────────────────────────────────────────────────────── */

export function securityCameras() {
  if (typeof root.getCameras === "function") {
    try {
      const values = root.getCameras();
      if (Array.isArray(values)) return values;
    } catch (_error) {}
  }
  const canonical = section("cameras", null);
  const values =
    Array.isArray(canonical) && canonical.length ? canonical : readJson("cd_cameras", []);
  return Array.isArray(values) ? values : [];
}

/* Le persone di casa, per sapere se c'e' qualcuno. Sono quelle della sezione
 * Persone: chi non l'ha compilata non ha nessuna telecamera riservata, e
 * questa riga non la legge nessuno. */
function personeDiCasa() {
  return normalizePeople(readJson("cd_people", []));
}

/**
 * Le telecamere **da disegnare adesso**, che non sono sempre quelle configurate.
 *
 * `securityCameras()` resta l'elenco intero, e deve restarlo: e' quello che
 * l'editor mostra, e una telecamera che si nasconde da sola non si potrebbe
 * piu' riconfigurare. Quello che cambia col momento e' questo, e lo chiama
 * chi disegna (#81).
 */
export function telecamereDaMostrare(cameras = securityCameras(), states = allStates()) {
  return telecamereVisibili(cameras, {
    config: readJson(CHIAVE_RISERVATE, {}),
    persone: personeDiCasa(),
    states,
  });
}

export function cameraSlug(camera, index) {
  if (typeof root.camSlug === "function") {
    try {
      const value = clean(root.camSlug(camera, index));
      if (value) return value;
    } catch (_error) {}
  }
  const entity = clean(camera?.entity || camera?.camera_entity || camera?.cam);
  return `cam-${entity.includes(".") ? entity.split(".")[1] : `x${index}`}`;
}

/* «Non c'e' segnale» e «non lo so ancora» non sono la stessa cosa (#516).
 *
 * Il cartello NESSUN SEGNALE lo decide lo stato della telecamera, e un'entita'
 * che nella mappa non c'e' valeva «spenta». Ma la mappa degli stati arriva
 * DOPO il primo disegno — nel pannello dentro Home Assistant arriva dalla
 * presa, e al telefono ci mette un attimo in piu' — e in quell'attimo non
 * manca il segnale alle telecamere: mancano gli stati a noi. Il muro scriveva
 * su tutte una cosa falsa, e ce la lasciava fino al disegno dopo.
 *
 * Quando di stati non ce n'e' nemmeno uno non si giudica nessuno: la tessera
 * aspetta il suo fotogramma, che e' quello che sta davvero succedendo. Quando
 * invece la mappa c'e' ed e' piena, un'entita' che non e' dentro non c'e'
 * davvero, e quella resta spenta.
 *
 * La domanda «la mappa sa qualcosa?» si ferma alla prima chiave: contarle
 * tutte sarebbe migliaia di nomi per ogni tessera, quattro volte al minuto. */
function mappaConosciuta(states) {
  if (!states || typeof states !== "object") return false;
  for (const chiave in states) if (chiave) return true;
  return false;
}

export function cameraOffline(entity, states = allStates()) {
  if (!mappaConosciuta(states)) return false;
  const value = clean(states?.[clean(entity)]?.state).toLowerCase();
  return OFFLINE_STATES.has(value);
}

function cameraModels(cameras = telecamereDaMostrare()) {
  return cameras.map((camera, index) => {
    const entity = clean(camera?.entity || camera?.camera_entity || camera?.cam);
    const name = clean(camera?.name) || entity || `CAM ${index + 1}`;
    const channel = String(index + 1).padStart(2, "0");
    return {
      slug: cameraSlug(camera, index),
      entity,
      name,
      channel,
      // Keep the legacy popup heading so the detail modal title is unchanged.
      title: `CAM ${channel} // ${name.toUpperCase()}`,
    };
  });
}

/* ── markup ───────────────────────────────────────────────────────────── */

/* ── le aree: più di una centrale (#285) ──────────────────────────────── */

/* «Se si hanno 2 aree la pagina ne gestisce una sola. Sarebbe funzionale poter
 * mettere più pannelli, come l'inserimento di telecamere.»
 *
 * Quella che si comanda è sempre quella scritta nella mappatura di sempre:
 * passare a un'altra area vuol dire scriverci la sua, e il tastierino, il
 * servizio che parte e la tessera della Home continuano a leggere l'unico posto
 * che hanno sempre letto. Vale la regola di `piu-di-uno.js`. */
function centraliDiCasa() {
  return centraliAllarme(
    readJson(CHIAVE_CENTRALI, []),
    readJson("cd_entity_overrides", {}),
    clean(root.localStorage?.getItem?.(CHIAVE_CENTRALE_SCELTA)),
  );
}

function passaAllAreaAllarme(id) {
  const lista = centraliDiCasa();
  const scelta = lista.find((riga) => riga.id === clean(id));
  if (!scelta || scelta.corrente) return false;
  /* Quella che esce di scena si porta via la sua mappatura: è quella che sta
   * negli override adesso, e senza rimetterla in elenco andrebbe persa alla
   * prima scrittura di quella che entra.
   *
   * Si riscrive la riga intera meno il segno di «in pagina adesso», non tre
   * campi scelti a mano: qui c'erano `id`, `nome` e `caselle`, e le zone di
   * TUTTE le aree (#511) se ne andavano al primo passaggio da un'area
   * all'altra — lo stesso modo in cui le perdeva la lettura canonica, nello
   * stesso giro. Un campo nuovo domani non deve ricordarsi di passare di qui. */
  writeJsonIfChanged(
    CHIAVE_CENTRALI,
    lista.map(({ corrente: _inPagina, ...riga }) => riga),
  );
  root.localStorage?.setItem?.(CHIAVE_CENTRALE_SCELTA, scelta.id);
  const prossime = overridesPerCentrale(readJson("cd_entity_overrides", {}), scelta);
  writeJsonIfChanged("cd_entity_overrides", prossime);
  try {
    root.cdApplyCanonicalOverrides?.(prossime);
  } catch (_error) {}
  try {
    root.render?.();
  } catch (_error) {}
  return true;
}

/* ── più aree insieme, con un codice solo ─────────────────────────────────
 *
 * «Quando uno ha più partizioni, si potrebbe selezionarne più di una tenendole
 * premute e digitare il codice una volta sola? Nelle app normali il codice lo
 * metti all'inizio e poi le partizioni le inserisci senza.»
 *
 * Un tocco su un'area resta quello di sempre: si passa a lei. Tenerla premuta
 * la mette nel gruppo — insieme a quella in pagina — e da lì ogni tocco ne
 * aggiunge o ne toglie una. Con due o più aree nel gruppo i tasti del
 * quadrante valgono per tutte: il codice si chiede una volta, e parte un
 * comando per ogni area con quel codice. Uno per area e non uno con l'elenco:
 * se un'area un modo non lo conosce, il rifiuto di Home Assistant resta suo e
 * le altre si inseriscono lo stesso.
 *
 * Il gruppo vive solo in questa pagina e solo finché serve: non si salva, e
 * dopo il comando si scioglie. Il tastierino della finestra rapida, in Home,
 * non lo vede — lì si comanda l'area in pagina, come sempre. */
const ATTESA_DELLA_PRESSIONE = 550;
const insieme = new Set();
/* Quando e' scattata l'ultima pressione lunga: il tocco che la chiude non
 * deve anche cambiare area. Un'ora e non un si'/no, perche' dopo il menu del
 * tocco lungo di Android il tocco non sempre arriva, e un si' rimasto appeso
 * si mangerebbe il tocco vero dopo. */
let premutaALungoIl = 0;
let pressione = null;

function areeInsieme() {
  if (insieme.size < 2) return [];
  return centraliDiCasa().filter((riga) => insieme.has(riga.id));
}

function sciogliIlGruppo() {
  if (!insieme.size) return false;
  insieme.clear();
  return true;
}

function nelGruppo(id) {
  if (!insieme.size) {
    const corrente = centraliDiCasa().find((riga) => riga.corrente);
    if (corrente) insieme.add(corrente.id);
  }
  if (insieme.has(id)) insieme.delete(id);
  else insieme.add(id);
  if (insieme.size < 2) insieme.clear();
}

function iniziaLaPressione(event) {
  const area = event.target?.closest?.("[data-dm-area]");
  if (!area) return;
  fermaLaPressione();
  const id = clean(area.dataset.dmArea);
  pressione = {
    x: event.clientX,
    y: event.clientY,
    timer: setTimeout(() => {
      pressione = null;
      pressioneLunga(id);
    }, ATTESA_DELLA_PRESSIONE),
  };
}

function pressioneLunga(id) {
  /* Due strade arrivano qui per lo stesso dito — il nostro orologio e il
   * menu del tocco lungo del telefono —: conta la prima. */
  if (Date.now() - premutaALungoIl < 1000) return;
  premutaALungoIl = Date.now();
  nelGruppo(id);
  root.navigator?.vibrate?.(15);
  try {
    renderSecurity();
  } catch (_error) {}
}

function seSiMuove(event) {
  if (!pressione) return;
  if (Math.hypot(event.clientX - pressione.x, event.clientY - pressione.y) > 10) fermaLaPressione();
}

function fermaLaPressione() {
  if (pressione) clearTimeout(pressione.timer);
  pressione = null;
}

/* La fila delle aree, sopra il quadrante. Ogni area porta il suo nome e come
 * sta adesso: con due aree si vuole sapere se l'altra è inserita senza dover
 * passare di là, e un selettore che dice solo i nomi non lo direbbe. */
function filaDelleAree(lista, labels) {
  if (lista.length < 2) return "";
  const states = allStates();
  return `<div class="dm-sec-aree" role="tablist">${lista
    .map((riga, indice) => {
      const stato = states?.[entitaDellaCentrale(riga)];
      const modo = alarmActiveMode(stato?.state);
      const acceso = clean(stato?.state).toLowerCase().startsWith("armed");
      const testi = labels.modes[modo] || null;
      let come = labels.areaMuta;
      if (acceso) come = testi ? labels.areaAccesa(testi.label) : labels.areaSpenta;
      else if (stato) come = labels.areaSpenta;
      const scelta = insieme.size >= 2 && insieme.has(riga.id);
      return `<button type="button" class="dm-sec-area" data-dm-area="${esc(riga.id)}"
        role="tab" aria-selected="${riga.corrente === true}"${riga.corrente && !insieme.size ? ' data-on="true"' : ""}
        data-armata="${acceso}"${scelta ? ' data-scelta="true"' : ""}>
        <b>${esc(nomeDellaCentrale(riga, indice, labels.area))}</b>
        <small>${esc(come)}</small>
      </button>`;
    })
    .join("")}</div>${
    insieme.size >= 2
      ? `<div class="dm-sec-insieme" data-dm-aree-insieme="${insieme.size}">
          <span>${esc(labels.areeInsieme(insieme.size))}</span>
          <button type="button" data-dm-aree-annulla>${esc(labels.areeAnnulla)}</button>
        </div>`
      : `<p class="dm-sec-aree-aiuto">${esc(labels.areeSuggerimento)}</p>`
  }`;
}

function syncAree(shell, labels) {
  const lista = centraliDiCasa();
  const stage = shell.querySelector("#alarm-stage");
  if (!stage) return false;
  let fila = shell.querySelector("[data-dm-sec-aree]");
  if (lista.length < 2) {
    fila?.remove();
    return false;
  }
  if (!fila) {
    fila = doc.createElement("div");
    fila.dataset.dmSecAree = "true";
    stage.before(fila);
  }
  const markup = filaDelleAree(lista, labels);
  if (fila.innerHTML !== markup) fila.innerHTML = markup;
  return true;
}

/* ── le zone e gli ingressi della centrale (#511) ──────────────────────────
 *
 * «Tutti i miei sensori di presenza sono riferiti alla centrale: magari
 * aprendo Sicurezza, dove leggo zone — sarebbero i sensori di presenza — e dove
 * leggo ingressi — sarebbero i varchi mappati dalla centrale.»
 *
 * E' il vocabolario di chi una centrale ce l'ha davvero: quello che la plancia
 * chiama «presenza» sul pannello si chiama zona, quello che chiama «varco» si
 * chiama ingresso. Le due pagine restano dove sono; qui le stesse righe si
 * rivedono dalla parte della Sicurezza, che e' il posto da cui si guarda prima
 * di inserire l'antifurto.
 *
 * Le righe non si rifanno: sono quelle che la Presenza e i Varchi costruiscono
 * gia', con gli stessi nomi e gli stessi stati. Chi appartiene a questa
 * centrale lo dice `core/le-zone-della-centrale.js`, e la sua regola e' quella
 * che fa funzionare la cosa senza configurare niente: una centrale che non ha
 * dichiarato le sue zone le ha tutte. */
function righeDellaPresenza() {
  return presenzaDiCasa(
    allStates(),
    readJson(CHIAVE_PRESENZA, {}),
    (entity) => clean(allStates()?.[entity]?.attributes?.friendly_name),
    stanzaDiHomeAssistant,
  );
}

function righeDeiVarchi() {
  return varchiDiCasa(
    allStates(),
    readJson(CHIAVE_VARCHI, {}),
    readJson("cd_stati_invertiti", []),
    (entity) => clean(allStates()?.[entity]?.attributes?.friendly_name),
    null,
    /* L'esclusione trovata sulla stessa zona della centrale (#136): la stessa
     * che vede la pagina Varchi, o qui si direbbe sorvegliata una finestra che
     * di la' e' esclusa. */
    iDispositiviRicordati().di,
  );
}

/* Lo stato di una tessera, in una parola sola per i colori: `allarme` per la
 * zona che scatta e l'ingresso aperto, `quiete` per quelli a posto, `muta` per
 * chi non risponde. Uno che non risponde non e' «a posto» — contarlo verde
 * sarebbe la bugia tranquillizzante che le pagine Presenza e Varchi evitano gia'. */
/* «Se non e' inserito l'antifurto non scrivere in allarme, che non e'
 * coerente: se c'e' movimento davanti a un sensore cambia nome.» Una zona
 * attiva e' un allarme solo con la centrale inserita; disinserita e' qualcuno
 * che passa, e si dice cosi', con un colore che non spaventa. */
function comeStaLaZona(riga, inserita = true) {
  if (riga.stato === "attivo") return inserita ? "allarme" : "movimento";
  return riga.stato === "libero" ? "quiete" : "muta";
}

const DISEGNI_DA_INFISSO = new Set(["door", "window", "gate", "garage", "porta", "finestra", "cancello"]);

function comeStaLIngresso(riga) {
  return riga.stato === "aperto" ? "allarme" : riga.stato === "chiuso" ? "quiete" : "muta";
}

/* Le parole sotto il nome: com'e' la zona, com'e' l'infisso. */
function parolaDellaZona(come, riga = {}) {
  if (come === "allarme") return t("In allarme", "Triggered");
  if (come === "movimento")
    return DISEGNI_DA_INFISSO.has(clean(riga.glifo)) ? t("Aperta", "Open") : t("Movimento", "Motion");
  if (come === "quiete") return t("In quiete", "Quiet");
  return t("Non risponde", "Not answering");
}

function parolaDellIngresso(come) {
  if (come === "allarme") return t("Aperto", "Open");
  if (come === "quiete") return t("Chiuso", "Closed");
  return t("Non risponde", "Not answering");
}

/* Il pezzo di nome che tutti hanno in comune.
 *
 * Home Assistant chiama ogni zona col nome del dispositivo davanti: dodici
 * tessere «Tecnoalarm TP42 Volum. sala», «Tecnoalarm TP42 Ufficio»... dicono
 * dodici volte la stessa cosa e tagliano il pezzo che conta. Quello comune si
 * dice una volta sola, sotto il titolo, e nelle tessere resta il resto. Si
 * toglie a parole intere, e solo se a tutti ne resta almeno una. */
export function prefissoComune(nomi = []) {
  const parole = nomi.map((nome) => clean(nome).split(/\s+/).filter(Boolean));
  if (parole.length < 2) return "";
  let quante = 0;
  for (;;) {
    const parola = parole[0][quante];
    if (!parola) break;
    if (!parole.every((p) => p[quante] === parola && p.length > quante + 1)) break;
    quante += 1;
  }
  return parole[0].slice(0, quante).join(" ");
}

function senzaIlPrefisso(nome, prefisso) {
  const pulito = clean(nome);
  return prefisso && pulito.startsWith(`${prefisso} `) ? pulito.slice(prefisso.length + 1) : pulito;
}

/* Da quando sta cosi': lo dice la riga, se l'ha gia', o lo stato. */
function daQuando(riga, states) {
  if (Number.isFinite(riga?.da)) return riga.da;
  return istanteDelCambio(states?.[clean(riga?.entity)]);
}

/* «da 5 minuti», «appena adesso»: il numero fuori dalla frase da tradurre,
 * come vuole `core/da-quanto.js`. */
function daQuantoInParole(da, adesso) {
  if (!Number.isFinite(da) || !Number.isFinite(adesso)) return "";
  const minuti = Math.max(0, (adesso - da) / 60000);
  if (minuti < 1) return quantoTempoInParole(0);
  return t("da {tempo}", "for {tempo}").replace("{tempo}", quantoTempoInParole(minuti));
}

/* Il numero della zona sulla centrale, quando l'integrazione lo dice
 * (l'attributo `zona` delle zone Tecnoalarm): e' quello del tastierino e
 * dell'installatore, «la 7 e' scattata». */
function numeroDellaZona(riga, states) {
  const numero = Number(states?.[clean(riga?.entity)]?.attributes?.zona);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

/* Se la centrale ha escluso questa zona: l'attributo `esclusa` del suo sensore
 * (le zone Tecnoalarm). */
export function zonaEsclusa(riga, states) {
  return states?.[clean(riga?.entity)]?.attributes?.esclusa === true;
}

/* Una tessera: l'icona nel suo tondo colorato, il nome, lo stato in parole e
 * da quanto. Toccata, apre le sue ultime 24 ore come nelle pagine Presenza e
 * Varchi (#269). Chi va guardato prende tutta la riga, con la spia che pulsa.
 *
 * Un ingresso escluso dall'antifurto lo dice anche qui (#136). E' il posto in
 * cui conta piu' che altrove: questo riquadro sta sotto i tasti che inseriscono
 * la centrale, e chi sta per premere «Totale» deve vedere che una finestra e'
 * esclusa PRIMA di premere. La parola resta quella dell'infisso — esclusa o no,
 * aperta e' aperta —, la differenza la fanno le righe ambra e il lucchetto.
 *
 * Anche una zona della centrale si esclude dal tastierino o dall'interruttore
 * dell'integrazione: «ho escluso 2 zone ma qua dice in quiete». La zona non ha
 * `escluso` sulla riga (nella 1.9.0 leggerlo fermava con un ReferenceError la
 * parte a moduli): lo dice l'attributo `esclusa` del suo sensore, quello delle
 * zone Tecnoalarm (`zonaEsclusa`). */
function tessera(riga, genere, { prefisso = "", states = {}, adesso = Date.now(), inserita = true } = {}) {
  const ingresso = genere === "ingresso";
  const come = ingresso ? comeStaLIngresso(riga) : comeStaLaZona(riga, inserita);
  const escluso = ingresso ? riga.escluso === "escluso" : zonaEsclusa(riga, states);
  const parola = ingresso ? parolaDellIngresso(come) : parolaDellaZona(come, riga);
  const quanto = daQuantoInParole(daQuando(riga, states), adesso);
  const numero = numeroDellaZona(riga, states);
  const nome = senzaIlPrefisso(riga.name, prefisso);
  const disegno = disegnoDiCasa(riga.glifo, { misura: 24, ripiego: ingresso ? "door" : "motion" });
  const titolo = escluso ? `${riga.entity} · ${t("Esclusione dall'antifurto", "Alarm bypass")}` : riga.entity;
  return `<span class="dm-sec-zona" data-stato="${esc(come)}" data-genere="${genere}" data-escluso="${escluso}" title="${esc(
    titolo,
  )}"${attributiPerLeUltime({
    entity: riga.entity,
    famiglia: ingresso ? "varco" : "movimento",
    nome,
    glifo: riga.glifo,
    tipo: riga.tipo || "",
  })}>
    <i class="dm-sec-zona-ic">${disegno}${
      numero ? `<u class="dm-sec-zona-num" title="${esc(t("Zona", "Zone"))} ${numero}">${numero}</u>` : ""
    }</i>
    <span class="dm-sec-zona-txt"><b>${esc(nome)}</b><small><strong>${esc(parola)}</strong>${
      quanto ? ` <span>${esc(quanto)}</span>` : ""
    }</small>${
      escluso
        ? `<em class="dm-sec-zona-esclusa"><i aria-hidden="true">🔓</i> ${esc(t("Escluso", "Bypassed"))}</em>`
        : ""
    }</span>${
      come === "allarme" ? `<s class="dm-sec-zona-led" aria-hidden="true"></s>` : ""
    }</span>`;
}

/* Prima quelle da guardare, poi chi non risponde, poi quelle a posto: chi apre
 * la Sicurezza vuole sapere subito che cosa non va. Dentro ogni gruppo resta
 * l'ordine della centrale. */
const PRIMA = { allarme: 0, movimento: 1, muta: 2, quiete: 3 };

function inOrdine(righe, comeSta) {
  return righe
    .map((riga, posto) => ({ riga, posto, peso: PRIMA[comeSta(riga)] ?? 4 }))
    .sort((a, b) => a.peso - b.peso || a.posto - b.posto)
    .map((voce) => voce.riga);
}

/* L'anello: quanti sensori in ogni stato, attorno allo scudo. Fette con un
 * piccolo stacco fra l'una e l'altra; una fetta sola fa il giro intero. */
export function anelloDelleZone(fette = []) {
  const piene = fette.filter((f) => f.quanti > 0);
  const totale = piene.reduce((somma, f) => somma + f.quanti, 0);
  const raggio = 40;
  const giro = 2 * Math.PI * raggio;
  const stacco = piene.length > 1 ? 4 : 0;
  let partenza = 0;
  const archi = piene
    .map((fetta) => {
      const lungo = (fetta.quanti / totale) * giro;
      const arco = `<circle r="${raggio}" cx="50" cy="50" data-stato="${fetta.stato}" stroke-dasharray="${Math.max(
        0.5,
        lungo - stacco,
      ).toFixed(2)} ${giro.toFixed(2)}" stroke-dashoffset="${(-partenza).toFixed(2)}"/>`;
      partenza += lungo;
      return arco;
    })
    .join("");
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle r="${raggio}" cx="50" cy="50" class="dm-sec-anello-fondo"/>${archi}</svg>`;
}

/* La linguetta scelta: Tutti, Zone o Ingressi. Vive finche' vive la pagina. */
let filtroDelleZone = "tutti";

export function scegliIlFiltroDelleZone(filtro) {
  const nuovo = ["tutti", "zone", "ingressi"].includes(filtro) ? filtro : "tutti";
  const cambiato = nuovo !== filtroDelleZone;
  filtroDelleZone = nuovo;
  return cambiato;
}

export function riquadroDelleZone(
  zone,
  ingressi,
  labels,
  { nome = "", nomeScelto = "", filtro = filtroDelleZone, states = {}, adesso = Date.now(), inserita = true } = {},
) {
  const conto = contoDellaPresenza(zone);
  const varchi = contoDeiVarchi(ingressi);
  /* Con la centrale disinserita una zona attiva e' un movimento, non una cosa
   * da guardare: non accende il rosso e non entra nel numero sulla linguetta.
   * Si conta per righe e non per stanze, come le tessere qui sotto. */
  const movimento = inserita ? 0 : zone.filter((riga) => riga.stato === "attivo").length;
  const allarmi = inserita ? conto.attivi : 0;
  const daGuardare = allarmi + varchi.aperti;
  const muti = conto.muti + varchi.muti;
  const aPosto = conto.liberi + varchi.chiusi;
  const esclusi =
    ingressi.filter((riga) => riga.escluso === "escluso").length +
    zone.filter((riga) => zonaEsclusa(riga, states)).length;
  const totale = zone.length + ingressi.length;
  const prefisso = prefissoComune([...zone, ...ingressi].map((riga) => riga.name));
  /* Il nome scritto nel Config, alla voce «Nome» della centrale, vince su
   * quello che Home Assistant mette davanti a tutti i sensori («Tecnoalarm
   * TP42»): chi l'ha scritto vuole leggere quello. */
  const chi = clean(nomeScelto) || prefisso || clean(nome);
  const perLeTessere = { prefisso, states, adesso, inserita };

  /* Il giudizio: rosso se qualcosa scatta o e' aperto, grigio se nessuno
   * risponde, verde solo se e' davvero tutto a posto. */
  const come = daGuardare
    ? "allarme"
    : movimento
      ? "movimento"
      : aPosto
        ? muti
          ? "attenzione"
          : "quiete"
        : "muta";
  const giudizio = daGuardare
    ? t("{n} da guardare", "{n} to check").replace("{n}", String(daGuardare))
    : movimento
      ? t("{n} in movimento", "{n} with motion").replace("{n}", String(movimento))
      : !aPosto
      ? t("Nessuno risponde", "Nothing is answering")
      : t("Tutto tranquillo", "All quiet");

  const bollino = (stato, quanti, parola) =>
    quanti
      ? `<span class="dm-sec-zone-bollino" data-stato="${stato}"><b>${quanti}</b> ${esc(parola)}</span>`
      : "";

  const entrambi = zone.length > 0 && ingressi.length > 0;
  const scelto = entrambi ? filtro : "tutti";
  const linguetta = (chiave, parola, quanti) =>
    `<button type="button" class="dm-sec-zone-tab" data-dm-sec-filtro="${chiave}" aria-pressed="${
      scelto === chiave
    }">${esc(parola)} <span>${quanti}</span></button>`;
  const gruppo = (titolo, sommario, tessere) =>
    tessere
      ? `<div class="dm-sec-zone-fila">
          <div class="dm-sec-zone-cap"><strong>${esc(titolo)}</strong><span>${esc(sommario)}</span></div>
          <div class="dm-sec-zone-righe">${tessere}</div>
        </div>`
      : "";

  return `<div class="dm-sec-zone-head" data-stato="${come}">
      <div class="dm-sec-anello">
        ${anelloDelleZone([
          { stato: "allarme", quanti: daGuardare },
          { stato: "movimento", quanti: movimento },
          { stato: "muta", quanti: muti },
          { stato: "quiete", quanti: aPosto },
        ])}
        <span class="dm-sec-zone-ic" aria-hidden="true">${ICONS.shield}</span>
      </div>
      <div class="dm-sec-zone-tit">
        <h3>${esc(labels.zoneTitolo)}</h3>
        <strong class="dm-sec-zone-giudizio" data-stato="${come}">${esc(giudizio)}</strong>
        <span>${esc(
          [chi, t("{n} sensori", "{n} sensors").replace("{n}", String(totale))].filter(Boolean).join(" · "),
        )}</span>
      </div>
    </div>
    <div class="dm-sec-zone-bollini">
      ${bollino("allarme", daGuardare, t("da guardare", "to check"))}
      ${bollino("movimento", movimento, t("in movimento", "with motion"))}
      ${bollino("quiete", aPosto, t("a posto", "OK"))}
      ${bollino("muta", muti, muti === 1 ? t("non risponde", "not answering") : t("non rispondono", "not answering"))}
      ${bollino("escluso", esclusi, esclusi === 1 ? t("escluso", "bypassed") : t("esclusi", "bypassed"))}
    </div>
    ${
      entrambi
        ? `<div class="dm-sec-zone-tabs" role="group">${linguetta("tutti", t("Tutti", "All"), totale)}${linguetta(
            "zone",
            labels.zone,
            zone.length,
          )}${linguetta("ingressi", labels.ingressi, ingressi.length)}</div>`
        : ""
    }
    ${
      scelto === "ingressi"
        ? ""
        : gruppo(
            labels.zone,
            labels.zoneSommario(allarmi, conto.liberi, conto.muti, movimento),
            inOrdine(zone, (riga) => comeStaLaZona(riga, inserita))
              .map((riga) => tessera(riga, "zona", perLeTessere))
              .join(""),
          )
    }
    ${
      scelto === "zone"
        ? ""
        : gruppo(
            labels.ingressi,
            labels.ingressiSommario(varchi.aperti, varchi.chiusi, varchi.muti),
            inOrdine(ingressi, comeStaLIngresso)
              .map((riga) => tessera(riga, "ingresso", perLeTessere))
              .join(""),
          )
    }`;
}

/* Le zone dichiarate si vedono tutte: quelle che la Presenza e i Varchi non
 * conoscono si leggono dal loro stato (`le-zone-della-centrale.js`). */
function leggiLeZone() {
  const states = allStates();
  return { states, nomeDi: (entity) => clean(states?.[entity]?.attributes?.friendly_name) };
}

function syncZone(shell, labels) {
  const stage = shell.querySelector("#alarm-stage");
  if (!stage) return false;
  const lista = centraliDiCasa();
  const centrale = lista.find((riga) => riga.corrente === true) || lista[0] || {};
  /* I nomi scelti nel Config, sotto le zone della centrale: quelli si vedono
   * qui al posto dei nomi di Home Assistant. */
  const nomiScelti = readJson(CHIAVE_NOMI_RIVELATORI, {});
  const zoneDiHA = zoneDellaCentrale(righeDellaPresenza(), centrale, leggiLeZone());
  const ingressiDiHA = ingressiDellaCentrale(righeDeiVarchi(), centrale, leggiLeZone());
  /* Il pezzo che tutti i nomi di Home Assistant hanno in comune si toglie
   * PRIMA di mettere i nomi scelti: un nome scelto non lo ha, e calcolato
   * dopo il pezzo non sarebbe piu' comune — una zona rinominata riportava
   * «Centrale … » davanti a tutte le altre. */
  const comune = prefissoComune([...zoneDiHA, ...ingressiDiHA].map((riga) => riga.name));
  const accorciate = (righe) =>
    comune ? righe.map((riga) => ({ ...riga, name: senzaIlPrefisso(riga.name, comune) })) : righe;
  const zone = conINomiScelti(accorciate(zoneDiHA), nomiScelti);
  const ingressi = conINomiScelti(accorciate(ingressiDiHA), nomiScelti);
  const inserita = centraleInserita();
  /* Quante da guardare: lo dice anche la linguetta «Centrale antifurto». Un
   * movimento a centrale disinserita non ci entra. */
  state.daGuardare = (inserita ? contoDellaPresenza(zone).attivi : 0) + contoDeiVarchi(ingressi).aperti;
  let riquadro = shell.querySelector("[data-dm-sec-zone]");
  /* Senza niente da dire il riquadro non c'e': un titolo «Zone» sopra il vuoto
   * non dice che non ci sono zone, sembra che la pagina si sia rotta. */
  if (!ceQualcosaDaMostrare(zone, ingressi)) {
    riquadro?.remove();
    return false;
  }
  if (!riquadro) {
    riquadro = doc.createElement("section");
    riquadro.className = "dm-sec-zone";
    riquadro.dataset.dmSecZone = "true";
    stage.after(riquadro);
  }
  const states = allStates();
  const adesso = Date.now();
  const markup = riquadroDelleZone(zone, ingressi, labels, {
    nome: comune || clean(centrale.nome),
    nomeScelto: clean(centrale.nome),
    states,
    adesso,
    inserita,
  });
  if (riquadro.innerHTML !== markup) riquadro.innerHTML = markup;
  svegliaPerIlDaQuanto([...zone, ...ingressi].map((riga) => ({ da: daQuando(riga, states) })), adesso);
  return true;
}

/* «da 5 minuti» lo fa l'orologio, non lo stato: senza una sveglia resterebbe
 * fermo finche' un sensore non si muove. Una sveglia sola, al minuto (o
 * all'ora) in cui la prima scritta cambia davvero. */
let svegliaDelleZone = null;

function svegliaPerIlDaQuanto(righe, adesso) {
  const fra = prossimoCambioDelDaQuando(righe, adesso);
  if (svegliaDelleZone) root.clearTimeout?.(svegliaDelleZone);
  svegliaDelleZone = null;
  if (fra == null) return;
  svegliaDelleZone = root.setTimeout?.(
    () => {
      svegliaDelleZone = null;
      if (!securityVisible()) return;
      try {
        renderSecurity();
      } catch (_error) {}
    },
    Math.max(1000, fra + 250),
  );
}

/* Lo stato della centrale, con l'entita' risolta come la risolve il runtime. */
/* La centrale, se c'e' davvero.
 *
 * Il guscio non risponde mai «non lo so»: per uno slot che nessuno ha mappato
 * restituisce un fantasma — `{ entity_id: 'dm.unmapped', state: 'unavailable' }`
 * — che serve a chi disegna per non inciampare su un `undefined`. Ma un
 * fantasma e' un oggetto, e un oggetto e' vero: chi chiedeva «c'e' una
 * centrale?» si sentiva rispondere di si'.
 *
 * Da li' veniva la #547: chi l'antifurto se l'e' fatto con degli script non ha
 * nessuna centrale, e si ritrovava lo stesso la fila di serie — Totale, Notte,
 * Casa, Sblocca — accanto ai tasti suoi. Tasti che chiamano i servizi di
 * `alarm_control_panel`, cioe' che non fanno niente, e che non si potevano
 * nemmeno togliere: le caselle per nasconderli mostrano solo i modi che una
 * centrale dichiara, e una centrale non c'era.
 *
 * Un'entita' non mappata non e' una centrale che non risponde: e' una centrale
 * che non c'e'. Un `unavailable` vero invece resta una centrale — sta solo
 * dormendo, e chi l'ha configurata vuole ritrovare i suoi tasti al risveglio. */
/* Se la centrale in pagina sta sorvegliando: inserita in un modo qualunque,
 * col tempo d'ingresso che corre, o gia' scattata. Il tempo d'uscita no: chi
 * esce sta ancora passando davanti ai sensori. Senza una centrale da leggere
 * si resta alle parole di prima. */
const STATI_CHE_SORVEGLIANO = new Set([
  "armed_away",
  "armed_home",
  "armed_night",
  "armed_vacation",
  "armed_custom_bypass",
  "pending",
  "triggered",
]);

function centraleInserita(stateObj = alarmStateObject()) {
  const stato = clean(stateObj?.state).toLowerCase();
  if (!stato || stato === "unavailable" || stato === "unknown") return true;
  return STATI_CHE_SORVEGLIANO.has(stato);
}

function alarmStateObject() {
  const riferimento = RIF_CENTRALE;
  let risolto = riferimento;
  try {
    risolto = clean(root.resolveEntity?.(riferimento)) || riferimento;
  } catch (_error) {}
  const states = allStates();
  const stato = states[risolto] || states[riferimento] || null;
  return clean(stato?.entity_id) === "dm.unmapped" ? null : stato;
}

/* La fila dei tasti: uno per ogni inserimento che la centrale accetta davvero,
 * piu' lo sblocco. Un tasto che chiama un servizio che la centrale non ha e'
 * un tasto che non fa niente — e non deve stare li'. */
/* I tasti scelti: quelli che la centrale accetta, meno quelli che si e' detto
 * di non voler vedere. La scelta sta in configurazione, sotto Antifurto. */
/* I tasti scritti a mano, per chi una centrale non ce l'ha (#413). */
function modiSuMisura() {
  return normalizzaModiSuMisura(readJson(CHIAVE_ANTIFURTO_SU_MISURA, []));
}

function modiVisibili(stateObj = alarmStateObject()) {
  return alarmVisibleModes(
    stateObj,
    readJson(ALARM_MODE_CHOICE_KEY, []),
    readJson(CHIAVE_ANTIFURTO_SU_MISURA, []),
  );
}

/* Quale tasto e' acceso: si calcola il ripiego su quello che la centrale
 * ACCETTA, e poi si spegne tutto se quel tasto non e' fra quelli che si
 * vedono. Il perche' sta per esteso su `publishAlarmHelpers`, che chiama
 * questa. */
function modoAcceso(state, stateObj = alarmStateObject()) {
  const acceso = alarmActiveMode(
    state,
    alarmModes(stateObj).map((voce) => voce.mode),
  );
  /* La centrale non ha risposto: puo' essere che non ci sia, e allora la
   * risposta la danno i tasti scritti a mano — ognuno col suo stato, l'elenco
   * che porta il nome della modalita' o l'interruttore acceso. */
  if (!acceso) {
    const mio = modoSuMisuraAcceso(modiSuMisura(), allStates());
    return mio && modiVisibili(stateObj).some((voce) => voce.mode === mio) ? mio : "";
  }
  return modiVisibili(stateObj).some((voce) => voce.mode === acceso) ? acceso : "";
}

/**
 * I tasti dell'antifurto come li disegna questa pagina: gli inserimenti che la
 * centrale accetta, meno quelli tolti in configurazione, ognuno con la sua
 * icona e il suo nome.
 *
 * La tessera Sicurezza della Home la chiama invece di riscriverli: la fila
 * scritta a mano — Fuori, Notte, Sblocca, sempre quelle tre — mostrava tasti
 * che la centrale non accetta e ne nascondeva altri che accetta (#316). Chi
 * decide quali tasti esistono deve essere uno solo.
 *
 * @returns {Array<{mode:string,service:string,icon:string,label:string,hint:string}>}
 */
export function alarmModeButtons(stateObj = alarmStateObject()) {
  const labels = copy();
  return modiVisibili(stateObj).map((voce) => {
    /* Un tasto scritto a mano il nome ce l'ha gia', ed e' quello che gli ha
     * dato chi ha la casa: il catalogo delle modalita' non lo conosce, e
     * cercarcelo dentro finiva sul nome dello sblocco. */
    if (voce.suMisura) return { ...voce };
    const testi = labels.modes[voce.mode] || labels.modes[ALARM_DISARM.mode];
    return { ...voce, label: testi.label, hint: testi.hint };
  });
}

/** Quale di quei tasti e' acceso adesso, dallo stato della centrale. */
export function alarmActiveButton(stateObj = alarmStateObject()) {
  return modoAcceso(stateObj?.state, stateObj);
}

/* ── la finestra rapida del banner in testata ───────────────────────────────
 *
 * Il banner dell'antifurto apre una finestra sua, che sta nel guscio: quattro
 * tasti scritti a mano nell'HTML — Casa, Totale, Notte, Sblocca — e un giro
 * che nasconde quelli che la centrale non dichiara. Nascondere pero' non
 * aggiunge: una centrale che accetta Vacanza o Parziale quei due tasti non li
 * aveva proprio, perche' nella griglia non erano mai stati scritti. E i nomi
 * erano quelli del guscio, che in inglese sono rimasti a meta' («Casa»,
 * «Tutta la casa», «Sblocca»).
 *
 * La griglia la riempie questa, con la stessa fila della pagina: stessi tasti,
 * stesse icone, stessi nomi in tutte le lingue, stesso tasto acceso. Il tasto
 * chiama `promptPinAndSet` come prima, che e' il tastierino di sempre.
 */
function vesteLaFinestraRapida() {
  const griglia = doc?.getElementById?.("qa-alarm-grid");
  if (!griglia) return;
  const stateObj = alarmStateObject();
  const tasti = alarmModeButtons(stateObj);
  const acceso = alarmActiveButton(stateObj);
  /* Quanti sono lo dice al foglio di stile: fino a quattro stanno in fila,
   * di piu' vanno a capo — sei quadrati in una riga sola sono sei francobolli. */
  griglia.dataset.dmTasti = String(tasti.length);
  griglia.innerHTML = tasti
    .map(
      (voce) => `<button class="qa-alarm-btn${voce.mode === acceso ? " active" : ""}"
        data-mode="${esc(voce.mode)}" onclick="promptPinAndSet(${jsArg(voce.service)})">
        <span class="qa-alarm-btn-icon">${disegnoDelTastoAntifurto(voce, 26)}</span>
        <span class="qa-alarm-btn-name">${esc(voce.label)}</span>
        <span class="qa-alarm-btn-sub">${esc(voce.hint)}</span>
      </button>`,
    )
    .join("");
}

/* La plancia storica ridisegna quella finestra a ogni apertura e a ogni
 * cambio di stato della centrale: le si sta dietro rivestendola dopo, come si
 * fa con le altre finestre del guscio. */
/* La finestra rapida dell'antifurto, se e' aperta, segue la centrale.
 *
 * «Se tolgo antifurto da widget si toglie correttamente ma il widget non si
 * aggiorna.» Il guscio la ridisegnava solo quando l'entita' cambiata era
 * `dm.security_centrale_allarme` — il nome nostro della centrale — ma Home
 * Assistant manda quello vero (`alarm_control_panel.…`): non coincidevano
 * mai, e la finestra restava su «CASA» finche' non la si riapriva. Il guscio
 * e' quello del fornitore e non si tocca a mano; qui si ascolta lo stesso
 * cambio di stato che ridisegna la pagina, e la finestra aperta si rifa'.
 * Costa poco: si rifa' solo mentre e' davanti agli occhi. */
export function ridisegnaLaFinestraRapidaAperta() {
  const finestra = doc?.getElementById?.("quick-alarm-modal");
  if (!finestra?.classList?.contains("show")) return false;
  if (typeof root.renderQuickAntifurto !== "function") return false;
  root.renderQuickAntifurto();
  return true;
}

function agganciaLaFinestraRapida() {
  const originale = root.renderQuickAntifurto;
  if (typeof originale !== "function" || originale.__dmTastiVeri) return false;
  function vestita(...resto) {
    const esito = originale.apply(this, resto);
    try {
      vesteLaFinestraRapida();
    } catch (_errore) {}
    return esito;
  }
  Object.assign(vestita, originale);
  vestita.__dmTastiVeri = true;
  vestita.__dmPrevious = originale;
  root.renderQuickAntifurto = vestita;
  return true;
}

/**
 * Il disegno di un tasto della centrale.
 *
 * I modi di serie ce l'hanno scritto in `disegno`; quelli su misura hanno il
 * nome dell'icona che ha scelto chi ha la casa, e quello lo sa risolvere il
 * motore delle icone — lo stesso che veste le azioni rapide, cosi' il tasto
 * «Notte» e l'azione «Notte» non escono con due disegni diversi.
 *
 * Lo chiamano tutte e tre le file — la pagina, la tessera della Home, la
 * finestra rapida del banner — ed e' il motivo per cui e' uscito di qui.
 * «Le icone selezionate in configurazione sono diverse da quelle visualizzate
 * nella sezione Sicurezza» (#547): la finestra rapida passava di qua e
 * disegnava, le altre due scrivevano `voce.icon`, che e' l'emoji di ripiego
 * del catalogo. Chi sceglie un'icona la sceglie da un catalogo di disegni, e
 * un'emoji al suo posto non e' la stessa icona in piccolo: e' un'altra icona.
 *
 * La misura la passa chi disegna, perche' le tre caselle sono diverse: 40px
 * sulla pagina, 26 nella finestra rapida, 28 nella tessera.
 */
export function disegnoDelTastoAntifurto(voce, misura = 26) {
  if (voce?.suMisura) return iconGlyphMarkup("action", voce.icona, { size: misura });
  return disegnoDelCatalogo(voce?.disegno || "security", misura);
}

function modeRow(labels, stateObj = alarmStateObject()) {
  return modiVisibili(stateObj)
    .map((voce) => {
      if (voce.suMisura) return modeButton(voce);
      const testi = labels.modes[voce.mode] || labels.modes[ALARM_DISARM.mode];
      return modeButton({ ...voce, label: testi.label, hint: testi.hint });
    })
    .join("");
}

/* Quali tasti ci sono adesso: si riscrive la fila solo quando cambiano, non a
 * ogni evento di stato — riscriverla sempre spegnerebbe l'animazione del tasto
 * acceso due volte al secondo. */
function modeSignature(stateObj) {
  return modiVisibili(stateObj)
    .map((voce) => voce.mode)
    .join(",");
}

function syncModes(shell, labels) {
  const fila = shell.querySelector("[data-dm-alarm-modes]");
  if (!fila) return false;
  const stateObj = alarmStateObject();
  const firma = modeSignature(stateObj);
  if (fila.dataset.dmModes === firma) return false;
  fila.dataset.dmModes = firma;
  fila.innerHTML = modeRow(labels, stateObj);
  /* Il tasto acceso lo marca il giro di disegno storico, ed era marcato su un
   * tasto che adesso non c'e' piu': rifare la fila lo spegne. Gli si chiede di
   * ripassare — succede solo quando i tasti cambiano davvero, cioe' una volta
   * all'avvio, e il differita evita di rientrare in questo stesso giro. */
  root.setTimeout?.(() => {
    try {
      root.render?.();
    } catch (_error) {}
  }, 0);
  return true;
}

function modeButton(voce) {
  const { mode, service, label, hint } = voce;
  return `<button type="button" class="alarm-mode-btn dm-sec-mode" data-mode="${esc(mode)}" onclick="promptPinAndSet(${jsArg(service)})">
      <span class="dm-sec-mode-ic" aria-hidden="true">${disegnoDelTastoAntifurto(voce, 22)}</span>
      <span class="dm-sec-mode-tx">${esc(label)}</span>
      <span class="dm-sec-mode-hint">${esc(hint)}</span>
    </button>`;
}

function skeletonMarkup(labels) {
  return `<div class="dm-sec-shell" data-dm-lang="${activeLocale()}">
  <div class="dm-sec-mast">
    <span class="dm-sec-mast-ic" aria-hidden="true">${ICONS.shield}</span>
    <div class="dm-sec-mast-copy">
      <h2>${esc(labels.title)}</h2>
      <p>${esc(labels.subtitle)}</p>
    </div>
    <span class="dm-sec-pill" data-dm-cctv-pill data-live="0"><i aria-hidden="true"></i><b>${esc(labels.cctvNone)}</b></span>
  </div>

  <section class="dm-sec-alarm" id="alarm-stage">
    <span class="dm-sec-ridge" aria-hidden="true"></span>
    <span class="dm-sec-mesh" aria-hidden="true"></span>
    <div class="dm-sec-readout">
      <span class="dm-sec-orb" aria-hidden="true">
        <span class="dm-sec-orb-track"></span>
        <span class="dm-sec-orb-sweep"></span>
        <span class="dm-sec-orb-core"><span id="alarm-icon-new">🛡️</span></span>
        <span class="dm-sec-beacon" id="alarm-status-dot"></span>
      </span>
      <div class="dm-sec-readout-copy">
        <span class="dm-sec-cap">${esc(labels.alarmCap)}</span>
        <strong id="alarm-state-text-new">${esc(labels.loading)}</strong>
        <span class="dm-sec-readout-meta">
          <span class="dm-sec-chip"></span>
          <span class="dm-sec-timer" id="alarm-state-timer"></span>
        </span>
      </div>
    </div>
    <div class="dm-sec-modes" data-dm-alarm-modes>${modeRow(labels)}</div>
  </section>

  <section class="dm-sec-cctv">
    <div class="dm-sec-cctv-head">
      <span class="dm-sec-cctv-ic" aria-hidden="true">${ICONS.camera}</span>
      <h3>${esc(labels.cctv)}</h3>
      <span class="dm-sec-rec"><i aria-hidden="true"></i>${esc(labels.rec)}</span>
      <span class="dm-sec-cctv-meta" data-dm-cam-meta></span>
      <span class="dm-sec-clock cam-time">--:--:--</span>
    </div>
    <div class="cam-grid dm-sec-grid" id="cam-grid"></div>
    <div class="dm-sec-empty" data-dm-cam-empty hidden>
      <span class="dm-sec-empty-ic" aria-hidden="true">${ICONS.camera}</span>
      <strong>${esc(labels.empty)}</strong>
    </div>
  </section>
</div>`;
}

function cardMarkup(model, labels) {
  return `<article class="cam-card dm-cam" data-dm-cam="${esc(model.slug)}" data-dm-entity="${esc(model.entity)}" data-dm-title="${esc(model.title)}" role="button" tabindex="0" aria-label="${esc(labels.openCamera)}: ${esc(model.name)}">
      <div class="dm-cam-feed">
        <img id="${esc(model.slug)}" alt="" decoding="async">
        <span class="dm-cam-frame" aria-hidden="true"></span>
        <div class="dm-cam-top">
          <span class="dm-cam-live"><i aria-hidden="true"></i>${esc(labels.live)}</span>
          <span class="dm-cam-ch">CH${esc(model.channel)}</span>
        </div>
        <span class="dm-cam-open" aria-hidden="true">${ICONS.expand}</span>
        <div class="dm-cam-off">
          <span class="dm-cam-off-ic" aria-hidden="true">${ICONS.signal}</span>
          <b>${esc(labels.noSignal)}</b>
        </div>
      </div>
      <footer class="dm-cam-foot">
        <span class="dm-cam-name">${esc(model.name)}</span>
        <span class="dm-cam-time cam-time" id="time-${esc(model.slug.replace(/^cam-/, ""))}">--:--:--</span>
      </footer>
    </article>`;
}

/* ── rendering ────────────────────────────────────────────────────────── */

function ensureSkeleton(host, labels) {
  if (host.querySelector(":scope > .dm-sec-shell")) return false;
  const backButton = host.querySelector(":scope > .back-home-btn");
  host.innerHTML = skeletonMarkup(labels);
  if (backButton) host.insertBefore(backButton, host.firstChild);
  return true;
}

/* The frames belong to the live owner in live-ui-section.js: it holds the
 * object URLs, the auth fallback and the refresh timer. This is the one call
 * that asks it to paint, deferred so the wall is in the document first, and
 * guarded so a wall the owner itself just asked to be built does not ask back. */
function requestCameraFrames() {
  if (state.requestingFrames) return;
  state.requestingFrames = true;
  root.setTimeout?.(() => {
    state.requestingFrames = false;
    try {
      root.refreshCameras?.();
    } catch (error) {
      root.console?.warn?.("[DashboardModern] camera frames", error);
    }
  }, 0);
}

function cardsSignature(models) {
  return JSON.stringify(
    models.map((model) => [model.slug, model.entity, model.name, model.channel]),
  );
}

/**
 * Rebuild the camera wall only when the configured cameras really changed.
 * A blind innerHTML rewrite would drop every `<img>` already holding a live
 * frame, so the wall would flash grey on every Home Assistant state event.
 */
function syncCards(grid, models, labels) {
  const legacyCards = grid.querySelector(":scope > .cam-card:not(.dm-cam)");
  const signature = cardsSignature(models);
  if (!legacyCards && grid._sig === signature) return false;
  grid.innerHTML = models.map((model) => cardMarkup(model, labels)).join("");
  grid._sig = signature;
  return true;
}

/* ─── Quando l'antifurto su misura e' scattato ──────────────────────────
 *
 * Il guscio storico dice gia' «ALLARME!» quando l'interruttore e' acceso. Qui
 * sotto si aggiunge quello che serve in quel momento: che cosa, da quando, se
 * la sirena suona — e i due tasti per farla finita: spegnere la sirena,
 * disinserire col tasto su misura (col suo PIN, se ce l'ha). */
function loScattato() {
  return normalizzaScattato(
    readJson(CHIAVE_ANTIFURTO_SCATTATO, {}),
    clean((readJson("cd_entity_overrides", {}) || {})[CASELLA_DELLO_SCATTATO]),
  );
}

export function striscetteDelloScattato(scattato, states, adesso = Date.now()) {
  if (!eScattatoAdesso(scattato, states)) return "";
  const zona = zonaDelloScattato(scattato, states, { adesso });
  const dal = Date.parse(clean(states?.[scattato.entita]?.last_changed));
  const pillole = [];
  if (zona) pillole.push(`<span class="dm-sec-scat-pill">📍 ${esc(zona)}</span>`);
  if (Number.isFinite(dal)) {
    const ora = new Date(dal).toLocaleTimeString(activeLocale() || undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
    const minuti = Math.max(0, Math.round((adesso - dal) / 60000));
    pillole.push(
      `<span class="dm-sec-scat-pill">🕒 ${esc(t("dalle", "since"))} ${esc(ora)} · ${minuti} min</span>`,
    );
  }
  if (sirenaAccesa(scattato, states))
    pillole.push(`<span class="dm-sec-scat-pill is-sirena">🔊 ${esc(t("Sirena accesa", "Siren on"))}</span>`);
  const tasti = [];
  if (scattato.sirena)
    tasti.push(
      `<button type="button" class="dm-sec-scat-btn is-rosso" data-dm-spegni-sirena>🔇 ${esc(t("Spegni sirena", "Siren off"))}</button>`,
    );
  const spegni = modoCheDisinserisce(modiSuMisura());
  if (spegni)
    tasti.push(
      `<button type="button" class="dm-sec-scat-btn" onclick="promptPinAndSet(${jsArg(`${PREFISSO_SU_MISURA}${spegni.id}`)})">🔓 ${esc(t("Disinserisci", "Disarm"))}</button>`,
    );
  return `<div class="dm-sec-scat-pillole">${pillole.join("")}</div>${
    tasti.length ? `<div class="dm-sec-scat-tasti">${tasti.join("")}</div>` : ""
  }`;
}

function syncScattato(shell) {
  const stage = shell.querySelector("#alarm-stage");
  let fascia = shell.querySelector("[data-dm-sec-scattato]");
  const markup = stage ? striscetteDelloScattato(loScattato(), allStates()) : "";
  if (!markup) {
    fascia?.remove();
    return false;
  }
  if (!fascia) {
    fascia = doc.createElement("div");
    fascia.className = "dm-sec-scat";
    fascia.dataset.dmSecScattato = "true";
    stage.append(fascia);
  }
  if (fascia.innerHTML !== markup) fascia.innerHTML = markup;
  return true;
}

function spegniLaSirena() {
  const sirena = loScattato()?.sirena;
  if (!sirena) return false;
  const dominio = sirena.split(".")[0];
  return chiamaServizio({
    domain: dominio,
    service: SPEGNI_LA_SIRENA[dominio] || "turn_off",
    data: { entity_id: sirena },
  });
}

/* ── le due linguette: Centrale antifurto e Telecamere ────────────────── */

/* «Nella sezione sicurezza prevedi un tab in alto che e' centrale antifurto e
 * li' metti queste cose: non mischiamo tutto con telecamere.»
 *
 * La pagina resta una: le linguette dicono solo che cosa si vede. Sotto
 * «Centrale antifurto» tutto quello che riguarda la centrale — lo stato e i
 * modi, le aree, le zone e gli ingressi, i modi della casa, il fumo —; sotto
 * «Telecamere» il muro delle telecamere. Si nasconde, non si smonta: le zone
 * continuano a contare, e tornando di qua sono gia' giuste.
 *
 * In «Sposta e nascondi» (`html[data-dm-modifica]`) le linguette se ne vanno
 * e si vede tutto, o i pezzi della linguetta chiusa non si potrebbero
 * spostare. E chi le telecamere nella Sicurezza non le vuole (#113) non ha
 * niente da scegliere: niente linguette, solo la centrale. */
const CHIAVE_DELLA_VISTA = "cd_sicurezza_vista";
const VISTE = new Set(["antifurto", "telecamere"]);

export function vistaDellaSicurezza(scelta, { telecamere = true } = {}) {
  if (!telecamere) return "antifurto";
  return VISTE.has(scelta) ? scelta : "antifurto";
}

/* «Se la centrale antifurto non e' configurata il tab deve scomparire.»
 *
 * Una linguetta che apre una pagina vuota non dice «non hai una centrale»:
 * sembra una pagina rotta. Le linguette servono a scegliere fra due cose, e
 * ci sono solo quando le cose sono due. Senza telecamere resta la centrale
 * (com'era); senza niente sotto «Centrale antifurto» restano le telecamere,
 * subito, senza dover premere niente. La scelta ricordata non si tocca: il
 * giorno che la centrale arriva, le linguette tornano dov'erano. */
export function linguetteDaMostrare(scelta, { telecamere = true, centrale = true } = {}) {
  if (!telecamere) return { vista: "antifurto", linguette: false };
  if (!centrale) return { vista: "telecamere", linguette: false };
  return { vista: vistaDellaSicurezza(scelta), linguette: true };
}

/* Un pezzo della pagina si vede? Chi lo nasconde lo fa in uno di questi tre
 * modi: `hidden`, il `display:none` scritto addosso (il guscio, per la
 * centrale non mappata), o «Sposta e nascondi» (`data-dm-nascosto`). Non si
 * chiede lo stile calcolato: sotto la linguetta «Telecamere» direbbe nascosto
 * anche quello che c'e'. */
export function ilPezzoSiVede(pezzo) {
  if (!pezzo) return false;
  if (pezzo.hidden === true || pezzo.style?.display === "none") return false;
  return !pezzo.hasAttribute?.("data-dm-nascosto");
}

const NON_E_DELLA_CENTRALE =
  ".dm-sec-mast,.dm-sec-schede,.dm-sec-cctv,[data-dm-disp-ctrl],[data-dm-disp-titolo],[data-dm-disp-barra],script,style";

/* La centrale non mappata: il guscio toglie il riquadro dell'antifurto al
 * suo giro, che puo' arrivare dopo il primo disegno. Qui si sa gia', e le
 * linguette non fanno in tempo a comparire per poi sparire. Chi ha i tasti
 * scritti a mano una centrale, a modo suo, ce l'ha. */
function lAntifurtoNonCe() {
  const states = allStates();
  const manca = (riferimento) => {
    let risolto = riferimento;
    try {
      risolto = clean(root.resolveEntity?.(riferimento)) || riferimento;
    } catch (_error) {}
    const stato = states[risolto] || states[riferimento] || null;
    return !stato || clean(stato.entity_id) === "dm.unmapped";
  };
  return manca(RIF_CENTRALE) && manca(CASELLA_DELLO_SCATTATO) && !modiSuMisura().length;
}

function laCentraleHaQualcosa(shell) {
  const fantasma = lAntifurtoNonCe();
  for (const pezzo of shell.children) {
    if (pezzo.matches?.(NON_E_DELLA_CENTRALE)) continue;
    if (fantasma && pezzo.id === "alarm-stage") continue;
    if (ilPezzoSiVede(pezzo)) return true;
  }
  return false;
}

function vistaRicordata() {
  try {
    return clean(root.localStorage?.getItem(CHIAVE_DELLA_VISTA));
  } catch (_error) {
    return "";
  }
}

function ricordaLaVista(vista) {
  try {
    root.localStorage?.setItem(CHIAVE_DELLA_VISTA, vista);
  } catch (_error) {}
}

export function linguetteDellaSicurezza({ vista = "antifurto", daGuardare = 0, telecamere = 0, vive = 0 } = {}) {
  const scheda = (chiave, icona, parola, conto) =>
    `<button type="button" role="tab" class="dm-sec-scheda" data-dm-sec-scheda="${chiave}" aria-selected="${
      vista === chiave
    }"><span class="dm-sec-scheda-ic" aria-hidden="true">${icona}</span><b>${esc(parola)}</b>${conto}</button>`;
  const allarme = daGuardare
    ? `<i class="dm-sec-scheda-conto" data-stato="allarme" title="${esc(
        t("{n} da guardare", "{n} to check").replace("{n}", String(daGuardare)),
      )}">${daGuardare}</i>`
    : "";
  const camere = telecamere
    ? `<i class="dm-sec-scheda-conto" data-stato="${vive ? "vive" : "spente"}">${telecamere}</i>`
    : "";
  return `${scheda("antifurto", ICONS.shield, t("Centrale antifurto", "Alarm panel"), allarme)}${scheda(
    "telecamere",
    ICONS.camera,
    t("Telecamere", "Cameras"),
    camere,
  )}`;
}

function syncSchede(shell, { siVedono, telecamere, vive }) {
  const scelta = vistaDellaSicurezza(state.vista || vistaRicordata(), { telecamere: siVedono });
  state.vista = scelta;
  const { vista, linguette } = linguetteDaMostrare(scelta, {
    telecamere: siVedono,
    centrale: laCentraleHaQualcosa(shell),
  });
  let barra = shell.querySelector(":scope > [data-dm-sec-schede]");
  if (!linguette) {
    barra?.remove();
    /* Senza centrale la pagina e' il muro delle telecamere, e i pezzi vuoti
     * della centrale restano dove sono, nascosti come sotto la linguetta. */
    if (siVedono) shell.dataset.dmSecVista = vista;
    else delete shell.dataset.dmSecVista;
    return vista;
  }
  if (!barra) {
    barra = doc.createElement("nav");
    barra.className = "dm-sec-schede sub-tabs";
    barra.dataset.dmSecSchede = "true";
    barra.setAttribute("role", "tablist");
    const mast = shell.querySelector(":scope > .dm-sec-mast");
    if (mast) mast.after(barra);
    else shell.prepend(barra);
  }
  barra.setAttribute("aria-label", sectionName());
  const markup = linguetteDellaSicurezza({ vista, daGuardare: state.daGuardare || 0, telecamere, vive });
  if (barra.innerHTML !== markup) barra.innerHTML = markup;
  shell.dataset.dmSecVista = vista;
  return vista;
}

function scegliLaVista(vista) {
  const nuova = vistaDellaSicurezza(vista);
  if (nuova === state.vista) return false;
  state.vista = nuova;
  ricordaLaVista(nuova);
  return true;
}

export function renderSecurity() {
  const host = doc?.getElementById?.("page-security");
  if (!host) return false;
  const labels = copy();
  ensureSkeleton(host, labels);
  const shell = host.querySelector(":scope > .dm-sec-shell");
  const grid = doc.getElementById("cam-grid");
  if (!shell || !grid) return false;

  /* I tasti seguono la centrale: cambiare integrazione — o mapparla per la
   * prima volta — cambia quello che accetta, e la fila si rifa'. */
  syncModes(shell, labels);
  /* E la fila delle aree, quando ce n'è più d'una. */
  syncAree(shell, labels);
  /* Le zone e gli ingressi della centrale (#511): le stesse righe della
   * Presenza e dei Varchi, chiamate col nome che hanno sul pannello. */
  syncZone(shell, labels);
  /* L'antifurto su misura scattato: che cosa, da quando, la sirena. */
  syncScattato(shell);

  const models = cameraModels();
  // A rebuilt wall is a wall of empty <img> elements: whatever frame the live
  // owner had already written is gone with the markup it lived in, and nothing
  // in a camera's Home Assistant state changes to ask for another one. So the
  // wall asks for it itself, right after it rebuilds.
  if (syncCards(grid, models, labels) && models.length) requestCameraFrames();

  const states = allStates();
  let online = 0;
  for (const card of grid.querySelectorAll(":scope > .dm-cam")) {
    const offline = cameraOffline(card.dataset.dmEntity, states);
    card.classList.toggle("is-off", offline);
    if (!offline) online += 1;
  }

  const total = models.length;
  const empty = shell.querySelector("[data-dm-cam-empty]");
  if (empty) empty.hidden = total > 0;
  grid.hidden = total === 0;
  shell.querySelector(".dm-sec-cctv")?.classList.toggle("is-empty", total === 0);

  /* E il riquadro intero, per chi telecamere non ne vuole (#113).
   *
   * Si nasconde, non si smette di costruire: lo scheletro si scrive una volta
   * sola all'apertura della pagina, e l'interruttore si tocca mentre la pagina
   * e' gia' li'. Costruire meno vorrebbe dire una pagina che si accorge del
   * cambio solo ricaricandola. La pastiglia in cima parla delle stesse
   * telecamere e se ne va con loro. */
  const siVedono = leTelecamereSiVedono(readJson(CHIAVE_TELECAMERE_IN_SICUREZZA, null));
  const cctv = shell.querySelector(".dm-sec-cctv");
  if (cctv) cctv.hidden = !siVedono;
  const pastiglia = shell.querySelector("[data-dm-cctv-pill]");
  if (pastiglia) pastiglia.hidden = !siVedono;

  const meta = shell.querySelector("[data-dm-cam-meta]");
  if (meta) {
    const channels = total === 1 ? labels.channelsOne : labels.channels(total);
    const detail =
      online === total ? labels.activeCount(online) : labels.offlineCount(total - online);
    meta.textContent = total ? `${channels} · ${detail}` : "";
  }

  const pill = shell.querySelector("[data-dm-cctv-pill]");
  if (pill) {
    const live = total > 0 && online > 0;
    pill.dataset.live = live ? "1" : "0";
    const text = pill.querySelector("b");
    if (text)
      text.textContent = total === 0 ? labels.cctvNone : live ? labels.cctvOn : labels.cctvOff;
  }
  syncSchede(shell, { siVedono, telecamere: total, vive: online });
  return true;
}

/* ── wiring ───────────────────────────────────────────────────────────── */

function securityVisible() {
  return Boolean(doc?.getElementById("page-security")?.classList.contains("active"));
}

function openCamera(card) {
  const slug = clean(card?.dataset?.dmCam);
  if (!slug || typeof root.apriCamera !== "function") return;
  root.apriCamera(slug, clean(card.dataset.dmTitle));
}

function onShellClick(event) {
  const target = event.target;
  if (target?.closest?.("[data-dm-spegni-sirena]")) {
    event.preventDefault();
    spegniLaSirena();
    return;
  }
  if (target?.closest?.("[data-dm-aree-annulla]")) {
    event.preventDefault();
    if (sciogliIlGruppo()) renderSecurity();
    return;
  }
  const area = target?.closest?.("[data-dm-area]");
  if (area && Date.now() - premutaALungoIl < 1500) {
    /* Il dito si alza dopo la pressione lunga: quel tocco l'ha gia' fatta lei. */
    premutaALungoIl = 0;
    event.preventDefault();
    return;
  }
  if (area && insieme.size) {
    event.preventDefault();
    nelGruppo(clean(area.dataset.dmArea));
    try {
      renderSecurity();
    } catch (_error) {}
    return;
  }
  if (area) {
    event.preventDefault();
    if (passaAllAreaAllarme(clean(area.dataset.dmArea))) {
      try {
        renderSecurity();
      } catch (_error) {}
    }
    return;
  }
  const linguetta = target?.closest?.("button[data-dm-sec-scheda]");
  if (linguetta) {
    event.preventDefault();
    if (scegliLaVista(clean(linguetta.dataset.dmSecScheda))) {
      try {
        renderSecurity();
      } catch (_error) {}
      /* Il muro nascosto non chiedeva fotogrammi: tornando visibile li chiede. */
      if (state.vista === "telecamere") requestCameraFrames();
    }
    return;
  }
  const filtro = target?.closest?.("[data-dm-sec-filtro]");
  if (filtro) {
    event.preventDefault();
    if (scegliIlFiltroDelleZone(clean(filtro.dataset.dmSecFiltro))) {
      try {
        renderSecurity();
      } catch (_error) {}
    }
    return;
  }
  const card = target?.closest?.(".dm-cam[data-dm-cam]");
  if (card) openCamera(card);
}

function onShellKeydown(event) {
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target?.closest?.(".dm-cam[data-dm-cam]");
  if (!card) return;
  event.preventDefault();
  openCamera(card);
}

/**
 * The legacy `buildCamCards` is still called by `dmSaveCameras`, by the store
 * render coordinator and by the live-ui camera owner. Route all of them to the
 * redesigned wall so no caller can repaint the legacy markup underneath it.
 */
function installOverrides() {
  const current = root.buildCamCards;
  if (typeof current !== "function" || !current.__dmSecurityShowcase) {
    function buildCamCardsShowcase() {
      return renderSecurity();
    }
    buildCamCardsShowcase.__dmSecurityShowcase = true;
    buildCamCardsShowcase.__dmPrevious = current;
    root.buildCamCards = buildCamCardsShowcase;
  }
  const currentRender = root.renderSecurity;
  if (typeof currentRender !== "function" || !currentRender.__dmSecurityShowcase) {
    function renderSecurityShowcase() {
      return renderSecurity();
    }
    renderSecurityShowcase.__dmSecurityShowcase = true;
    renderSecurityShowcase.__dmPrevious = currentRender;
    root.renderSecurity = renderSecurityShowcase;
  }
}

/* Il tasto scritto a mano chiama la sua entita' (#413).
 *
 * I tasti dell'antifurto passano tutti da `promptPinAndSet`, che e' del guscio
 * e sa mandare i servizi di `alarm_control_panel` sulla centrale scritta nella
 * mappatura. Un tasto su misura una centrale non ce l'ha: manda il proprio
 * nome marcato, e qui lo si intercetta prima che il guscio provi a chiamare un
 * servizio che non esiste.
 *
 * Si avvolge quella funzione sola, e non si riscrive nessuna delle tre file di
 * tasti — la pagina, la tessera della Home, la finestra rapida del banner
 * chiamano gia' tutte lei. Chi decide cosa succede quando si preme deve essere
 * uno solo, ed e' la stessa ragione per cui i tasti li disegna un posto solo.
 */
async function premiIlModoSuMisura(id) {
  const modo = modiSuMisura().find((voce) => voce.id === id);
  const chiamata = modo && chiamataDelModo(modo);
  if (!chiamata) return;
  try {
    if (typeof root.dmCallHaService === "function")
      await root.dmCallHaService(chiamata.domain, chiamata.service, { ...chiamata.data });
    else if (typeof root.callService === "function")
      await root.callService(chiamata.domain, chiamata.service, { ...chiamata.data });
    else
      await (root.hass || root._hass)?.callService?.(chiamata.domain, chiamata.service, {
        ...chiamata.data,
      });
  } catch (error) {
    root.console?.error?.("[DashboardModern] antifurto su misura", error);
  }
}

/* Il nome del tasto scritto sul tastierino del guscio.
 *
 * Il guscio la scritta la pesca da una tabella di servizi della centrale, e
 * per un tasto su misura non la trova: scrive «Azione». Il tasto un nome ce
 * l'ha — l'ha battuto chi ha configurato — ed e' l'unica cosa che dice a chi
 * ha il tastierino davanti cosa sta per far partire. */
function nominaIlTastierino(modo) {
  const riquadro = doc?.getElementById?.("keypad-action-name");
  if (riquadro) riquadro.textContent = clean(modo?.nome) || clean(modo?.entita);
}

/* ── prima di inserire, cosa e' ancora aperto (#116) ─────────────────────
 *
 * «Possibilita' di inserire i sensori dell'allarme nella sezione in modo che
 * se provo ad attivare l'allarme e ho una finestra aperta mi segnali quale e'
 * aperta.»
 *
 * I sensori si dichiarano gia': sono gli «Ingressi di quest'area» della
 * centrale, e la pagina li elenca sotto «Ingressi» con lo stesso nome e lo
 * stesso stato che hanno nei Varchi. Quello che mancava e' il momento in cui
 * servono davvero — il tocco sul tasto d'inserimento — perche' una finestra
 * aperta la si scopriva dalla centrale che rifiuta, o peggio da un allarme che
 * suona alle tre di notte.
 *
 * Si aggancia `promptPinAndSet` e non i tasti. Le file di tasti sono tre — la
 * pagina, la tessera della Home, la finestra rapida del banner — e passano
 * tutte di qui: chi decide cosa succede quando si preme deve essere uno solo,
 * ed e' la stessa ragione per cui i tasti li disegna un posto solo.
 *
 * ── Cosa si controlla, e cosa no ────────────────────────────────────────
 *
 * Solo gli inserimenti veri: `alarm_arm_*`. Lo sblocco no — una finestra
 * aperta non e' un motivo per non disinserire, e chiederlo sarebbe una domanda
 * in mezzo a chi sta rientrando. E nemmeno i tasti scritti a mano (#413), che
 * un servizio della centrale non lo chiamano affatto: di quelli non sappiamo
 * se inseriscono, e chiedere «c'e' una finestra aperta» davanti a un tasto che
 * accende il giardino sarebbe rumore.
 *
 * E si controllano gli ingressi che la centrale ha DICHIARATO, non tutti i
 * varchi di casa. E' la regola di `le-zone-della-centrale.js`, decisa dal
 * campo: «in zone sicurezza non devi rilevare tu e mettere tutto». Chi non ne
 * ha dichiarato nessuno non vede nessuna domanda, ed e' voluto — una domanda
 * su porte che non c'entrano con quella centrale la si impara a saltare.
 *
 * ── E non impedisce mai ─────────────────────────────────────────────────
 *
 * Chiede, e se si risponde di si' inserisce. Uno puo' voler inserire con la
 * finestra del bagno aperta apposta; e una plancia che si mette di traverso
 * fra chi esce di casa e il suo antifurto e' peggio del guaio che voleva
 * evitare. Se la conferma del guscio non c'e', si passa: mai bloccare.
 */
const INSERISCE = /^alarm_arm_/i;

/* Gli ingressi della centrale che si sta guardando, aperti adesso. La regola di
 * cosa conti per «aperto» e' quella dei Varchi, e sta in un posto solo. Contano
 * anche gli ingressi che i Varchi non conoscono: un ingresso della centrale
 * aperto e' aperto anche se la pagina Varchi non lo elenca. */
function ingressiApertiAdesso() {
  const lista = centraliDiCasa();
  const centrale = lista.find((riga) => riga.corrente === true) || lista[0] || {};
  return contoDeiVarchi(ingressiDellaCentrale(righeDeiVarchi(), centrale, leggiLeZone())).aperte;
}

function agganciaIlControlloDegliIngressi() {
  const nome = "promptPinAndSet";
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmIngressiAperti) return false;
  function avvolta(...argomenti) {
    if (!INSERISCE.test(clean(argomenti[0]))) return originale.apply(this, argomenti);
    let aperti = [];
    try {
      aperti = ingressiApertiAdesso();
    } catch (_errore) {
      aperti = [];
    }
    if (!aperti.length || typeof root.confermaAzione !== "function")
      return originale.apply(this, argomenti);
    const quali = aperti
      .map((riga) => clean(riga?.name))
      .filter(Boolean)
      .join(", ");
    try {
      root.confermaAzione({
        icon: "\u{1F6AA}",
        title: t("C'è ancora qualcosa di aperto", "Something is still open"),
        message: t(
          `Aperti adesso: ${quali}. Inserisco lo stesso?`,
          `Open right now: ${quali}. Arm anyway?`,
        ),
        onConfirm: () => originale.apply(this, argomenti),
      });
      return undefined;
    } catch (_errore) {
      return originale.apply(this, argomenti);
    }
  }
  avvolta.__dmIngressiAperti = true;
  avvolta.__dmPrecedente = originale;
  root[nome] = avvolta;
  return true;
}

function agganciaIModiSuMisura() {
  const nome = "promptPinAndSet";
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmAntifurtoSuMisura) return false;
  function avvolta(...argomenti) {
    const id = modoDalServizio(argomenti[0]);
    /* Non e' un tasto nostro: il guscio fa quello che ha sempre fatto, il
     * tastierino compreso. Chiamarlo con un nome che non e' un servizio di
     * `alarm_control_panel` sarebbe l'unico modo di romperlo. */
    if (!id) return originale.apply(this, argomenti);
    /* Un tasto col PIN passa dal guscio come tutti gli altri (#336): lui
     * chiede a `dmAlarmCodeNeeded` — che adesso risponde anche per noi —, apre
     * il SUO tastierino e, all'OK, chiama `callAlarmService` col codice
     * digitato. Li' sotto lo riprendiamo. Un secondo tastierino uguale accanto
     * al primo sarebbe due posti dove si scrive un codice e due modi di
     * sbagliarlo. */
    const modo = modiSuMisura().find((voce) => voce.id === id);
    if (ilModoChiedeIlCodice(modo)) {
      const esito = originale.apply(this, argomenti);
      nominaIlTastierino(modo);
      return esito;
    }
    premiIlModoSuMisura(id);
    return undefined;
  }
  Object.assign(avvolta, originale);
  avvolta.__dmAntifurtoSuMisura = true;
  avvolta.__dmPrevious = originale;
  root[nome] = avvolta;
  return true;
}

/* L'OK del tastierino, per un tasto scritto a mano (#336).
 *
 * Premuto OK, il guscio chiama `callAlarmService(servizio, codice)` — che sa
 * mandare solo servizi di `alarm_control_panel` sulla centrale scritta nella
 * mappatura. Per un tasto su misura quella chiamata non esiste: qui si
 * intercetta, si confronta il codice digitato con quello della riga, e solo se
 * combacia parte l'entita'.
 *
 * Il codice sbagliato non fa partire niente e non dice niente da qui: il
 * tastierino del guscio si e' gia' chiuso quando questa viene chiamata, e una
 * finestra d'errore aperta su una finestra appena chiusa e' il modo peggiore
 * di dirlo. Non succedere e' la risposta: chi ha sbagliato riapre e riprova,
 * che e' esattamente quello che fa la centrale vera quando Home Assistant le
 * rifiuta il codice. */
function agganciaIlCodiceDeiModiSuMisura() {
  const nome = "callAlarmService";
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmAntifurtoSuMisura) return false;
  function avvolta(...argomenti) {
    const id = modoDalServizio(argomenti[0]);
    if (!id) return originale.apply(this, argomenti);
    const modo = modiSuMisura().find((voce) => voce.id === id);
    if (modo && ilCodiceApreIlModo(modo, argomenti[1])) premiIlModoSuMisura(id);
    return undefined;
  }
  Object.assign(avvolta, originale);
  avvolta.__dmAntifurtoSuMisura = true;
  avvolta.__dmPrevious = originale;
  root[nome] = avvolta;
  return true;
}

/* Il comando, per tutte le aree del gruppo, col codice battuto una volta.
 *
 * Il guscio chiama `callAlarmService(servizio, codice)` all'OK del
 * tastierino — o subito, se nessuna area vuole il codice — e sa mandarlo solo
 * all'area in pagina. Con un gruppo qui si manda a ognuna; poi il gruppo si
 * scioglie, perché il comando l'ha già usato. */
function agganciaLeAreeInsieme() {
  const nome = "callAlarmService";
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmAreeInsieme) return false;
  function avvolta(...argomenti) {
    const [servizio, codice] = argomenti;
    const gruppo = securityVisible() && !modoDalServizio(servizio) ? areeInsieme() : [];
    if (!gruppo.length) return originale.apply(this, argomenti);
    for (const riga of gruppo) {
      const data = { entity_id: entitaDellaCentrale(riga) };
      if (codice) data.code = codice;
      chiamaServizio({ domain: "alarm_control_panel", service: clean(servizio), data });
    }
    sciogliIlGruppo();
    try {
      renderSecurity();
    } catch (_error) {}
    return undefined;
  }
  Object.assign(avvolta, originale);
  avvolta.__dmAreeInsieme = true;
  avvolta.__dmPrevious = originale;
  root[nome] = avvolta;
  return true;
}

/* Quando la centrale dice di no, si dice perche'.
 *
 * «Se imposto la centrale Tecnoalarm non mi fa inserire l'antifurto.»
 *
 * Il guscio manda il servizio sulla presa e non ascolta la risposta: per una
 * centrale che obbedisce sempre non serve, lo stato che cambia e' la risposta.
 * Una centrale vera pero' sa rifiutare — una zona aperta, un codice che non
 * comanda quel programma, la rete che non arriva — e quel no restava dentro
 * Home Assistant: si premeva «Fuori» e non succedeva niente, senza una parola.
 *
 * Qui il comando parte come domanda (`chiediAHomeAssistant`) e, se torna un
 * no, lo si dice con la finestra di conferma del guscio: cosa ha detto la
 * centrale, e «Riprova». Per le zone aperte di una Tecnoalarm il tasto e'
 * un altro: «Inserisci escludendole», che chiama `tecnoalarm.inserisci` — e
 * lo decide chi ha appena letto quali zone sono, volta per volta.
 *
 * Non passano di qui i tasti scritti a mano (non chiamano la centrale) ne' le
 * aree inserite insieme (il loro giro lo fa `agganciaLeAreeInsieme`). E se la
 * presa non c'e', si lascia fare al guscio come ha sempre fatto. */
const ATTESA_DELLA_CENTRALE = 30000;

function laPresaCe() {
  const presa = lexicalGlobal("ws");
  return Boolean(presa && presa.readyState === 1 && lexicalGlobal("pendingWsCallbacks"));
}

function leParoleDelNo(rifiuto, eraQuelloCheEsclude) {
  if (rifiuto.genere === "codice") return t("Codice sbagliato.", "Wrong code.");
  if (rifiuto.genere === "rifiutato")
    return t(
      `La centrale ha rifiutato il comando: ${rifiuto.dettaglio}`,
      `The panel rejected the command: ${rifiuto.dettaglio}`,
    );
  if (rifiuto.genere === "irraggiungibile")
    return t(
      `Non riesco a parlare con la centrale: ${rifiuto.dettaglio}`,
      `Cannot talk to the panel: ${rifiuto.dettaglio}`,
    );
  if (rifiuto.genere === "muta")
    return t(
      "La centrale non ha risposto. Controlla che sia accesa e in rete, poi riprova.",
      "The panel did not answer. Check that it is on and on the network, then try again.",
    );
  if (rifiuto.genere === "riavvio" && eraQuelloCheEsclude)
    return t(
      "Per inserire escludendo le zone aperte serve riavviare Home Assistant: l'integrazione della centrale è stata aggiornata e parte dal prossimo avvio.",
      "To arm bypassing the open zones Home Assistant has to be restarted: the panel integration was updated and loads at the next start.",
    );
  return rifiuto.testo || t("La centrale ha rifiutato il comando.", "The panel rejected the command.");
}

function diLoIlNo(comando, errore, eraQuelloCheEsclude) {
  if (typeof root.confermaAzione !== "function") return;
  const rifiuto = leggiIlRifiuto(errore);
  const esclude = eraQuelloCheEsclude ? null : comandoCheEsclude({ ...comando, rifiuto });
  try {
    if (rifiuto.genere === "zone_aperte") {
      const zone = rifiuto.zone || "—";
      root.confermaAzione({
        icon: "\u{1F6AA}",
        title: t("Ci sono zone aperte", "Some zones are open"),
        message: esclude
          ? t(
              `Aperte adesso: ${zone}. Le escludo e inserisco lo stesso? Restano escluse finché non disinserisci.`,
              `Open right now: ${zone}. Bypass them and arm anyway? They stay bypassed until you disarm.`,
            )
          : t(
              `Aperte adesso: ${zone}. Chiudile e riprova.`,
              `Open right now: ${zone}. Close them and try again.`,
            ),
        confirmLabel: esclude
          ? t("Inserisci escludendole", "Arm and bypass them")
          : t("Riprova", "Try again"),
        cancelLabel: t("Annulla", "Cancel"),
        onConfirm: () => comandaLaCentrale(comando, esclude),
      });
      return;
    }
    root.confermaAzione({
      icon: "\u26A0\uFE0F",
      iconRgb: "220, 38, 38",
      title: INSERISCE.test(comando.servizio)
        ? t("L'antifurto non si è inserito", "The alarm did not arm")
        : t("L'antifurto non ha preso il comando", "The alarm did not take the command"),
      message: leParoleDelNo(rifiuto, eraQuelloCheEsclude),
      confirmLabel: t("Riprova", "Try again"),
      cancelLabel: t("Chiudi", "Close"),
      onConfirm: () => comandaLaCentrale(comando, eraQuelloCheEsclude ? eraQuelloCheEsclude : null),
    });
  } catch (_errore) {}
}

/* Il comando, ascoltando la risposta. `chiamata` e' quella che esclude le
 * zone aperte, quando e' stata scelta; senza, e' il servizio della centrale. */
async function comandaLaCentrale(comando, chiamata = null) {
  const data = { entity_id: comando.entita };
  if (comando.codice) data.code = comando.codice;
  const richiesta = chiamata
    ? { domain: chiamata.domain, service: chiamata.service, service_data: chiamata.data }
    : { domain: "alarm_control_panel", service: comando.servizio, service_data: data };
  try {
    await chiediAHomeAssistant({ type: "call_service", ...richiesta }, ATTESA_DELLA_CENTRALE);
    return true;
  } catch (errore) {
    diLoIlNo(comando, errore, chiamata);
    return false;
  }
}

function agganciaIlNoDellaCentrale() {
  const nome = "callAlarmService";
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmIlNoDellaCentrale) return false;
  function avvolta(...argomenti) {
    const servizio = clean(argomenti[0]);
    let entita = "";
    let gruppo = [];
    try {
      entita = clean(alarmStateObject()?.entity_id);
      gruppo = securityVisible() ? areeInsieme() : [];
    } catch (_errore) {
      entita = "";
    }
    if (
      !servizio ||
      modoDalServizio(servizio) ||
      gruppo.length ||
      !/^alarm_control_panel\./.test(entita) ||
      !laPresaCe()
    )
      return originale.apply(this, argomenti);
    comandaLaCentrale({ entita, servizio, codice: clean(argomenti[1]) });
    return undefined;
  }
  Object.assign(avvolta, originale);
  avvolta.__dmIlNoDellaCentrale = true;
  avvolta.__dmPrevious = originale;
  root[nome] = avvolta;
  return true;
}

/* Le due domande sulla centrale, per il runtime vecchio.
 *
 * Il tasto acceso e il tastierino li disegna e li apre la plancia storica, che
 * e' uno script normale e non puo' importare un modulo. La regola pero' deve
 * restare una sola: sta in `core/alarm-panel.js`, e qui le si apre una porta.
 * Se questi non ci sono, il runtime si comporta come si e' sempre comportato. */
function publishAlarmHelpers() {
  /* Se prima di questo tasto va chiesto il codice.
   *
   * Per la centrale lo dice la centrale, con `code_format`. Per un tasto
   * scritto a mano lo dice chi l'ha scritto, col PIN nella sua riga (#336):
   * uno script un codice non lo accetta, quindi chiederlo qui e' l'unico modo
   * di averlo. Una domanda sola per tutti e due, perche' il tastierino che si
   * apre e' lo stesso. */
  root.dmAlarmCodeNeeded = (service) => {
    const id = modoDalServizio(service);
    if (id) return ilModoChiedeIlCodice(modiSuMisura().find((voce) => voce.id === id));
    /* Più aree insieme: il codice si chiede se anche una sola lo vuole. */
    const gruppo = securityVisible() ? areeInsieme() : [];
    if (gruppo.length) {
      const states = allStates();
      return gruppo.some((riga) => alarmCodeNeeded(states?.[entitaDellaCentrale(riga)], service));
    }
    return alarmCodeNeeded(alarmStateObject(), service);
  };
  /* Quale tasto e' acceso, con due domande separate.
   *
   * Il ripiego su «Fuori» dentro `alarmActiveMode` serve per le centrali che
   * un inserimento non lo dichiarano: la casa e' inserita, il tasto giusto non
   * esiste, e accendere quello generico e' meglio di non accenderne nessuno.
   * Non serve per un tasto tolto a mano: li' il tasto giusto la centrale ce
   * l'ha, e' chi guarda che ha scelto di non vederlo, e accendere «Fuori»
   * significherebbe dire che la casa e' inserita fuori quando e' inserita in
   * casa. Su un antifurto e' la bugia peggiore che si possa dire.
   *
   * Quindi il ripiego lo si calcola su quello che la centrale ACCETTA, e poi
   * si spegne tutto se quel tasto non e' fra quelli che si vedono. */
  root.dmAlarmActiveMode = (state) => modoAcceso(state);
  root.dmAlarmModes = () => modiVisibili().map((voce) => voce.mode);
  /* L'inserimento scritto a mano che e' acceso adesso, per chi disegna il
   * cartello grande della sezione (#547).
   *
   * «Il widget indica correttamente "Inserito" ma se si entra dentro la
   * sezione Sicurezza da comunque la dicitura DISARMATO.» Il cartello lo
   * scrive il guscio, e lo scriveva guardando la sola centrale: chi inserisce
   * con uno script una centrale non ce l'ha, quindi nessuno dei rami diceva
   * «armato» e restava quello di partenza. Il TASTO invece si accendeva
   * giusto, perche' quello il guscio lo chiede gia' qui — due letture dello
   * stesso fatto, e una sola delle due sapeva la verita'.
   *
   * Qui si risponde alla domanda che mancava, e si risponde con quello che
   * serve a scriverlo: come si chiama questo inserimento e che faccia ha. Il
   * nome e' quello che gli ha dato chi ha la casa, non uno inventato da noi.
   *
   * Non si filtra per «tasti che si vedono»: una casa inserita e' inserita
   * anche se chi guarda ha tolto quel tasto dalla fila, e il cartello dice
   * come sta la casa, non cosa si puo' premere. */
  root.dmAlarmOrbMarkup = (chiave) => disegnoDelCartellone(chiave, modiSuMisura());
  root.dmAlarmSuMisuraAcceso = () => {
    const modi = modiSuMisura();
    const acceso = modi.length ? modoSuMisuraAcceso(modi, allStates()) : "";
    if (!acceso) return null;
    const voce = tastiSuMisura(modi).find((riga) => riga.mode === acceso);
    return voce ? { mode: voce.mode, label: voce.label, icon: voce.icon } : null;
  };
  /* Quelle che la centrale ACCETTA, scelta o non scelta: e' l'elenco che la
   * configurazione deve poter spuntare. */
  root.dmAlarmSupportedModes = () => alarmModes(alarmStateObject()).map((voce) => voce.mode);
}

export function installSecurityShowcaseSection() {
  if (!doc) return;
  installStyle(STYLE_ID, securityCss());
  publishAlarmHelpers();
  installOverrides();
  agganciaIModiSuMisura();
  agganciaIlCodiceDeiModiSuMisura();
  agganciaLeAreeInsieme();
  agganciaIlNoDellaCentrale();
  agganciaIlControlloDegliIngressi();
  agganciaLaFinestraRapida();
  if (!state.listeners) {
    state.listeners = true;
    /* The chip words are baked into the stylesheet, so a language change has to
     * rebuild it — nothing else can reach text inside `content:`. */
    restyleOnLocaleChange(STYLE_ID, securityCss);
    doc.addEventListener("click", onShellClick);
    doc.addEventListener("pointerdown", iniziaLaPressione, { passive: true });
    doc.addEventListener("pointermove", seSiMuove, { passive: true });
    doc.addEventListener("pointerup", fermaLaPressione, { passive: true });
    doc.addEventListener("pointercancel", fermaLaPressione, { passive: true });
    /* Il tocco lungo del telefono: il browser a volte annulla il dito
     * (`pointercancel`) e apre il suo menu. Sull'area il menu non si apre, e
     * quel tocco lungo e' la pressione lunga — anche se il nostro orologio e'
     * stato fermato dall'annullamento. */
    doc.addEventListener("contextmenu", (event) => {
      const area = event.target?.closest?.("[data-dm-area]");
      if (!area) return;
      event.preventDefault();
      fermaLaPressione();
      pressioneLunga(clean(area.dataset.dmArea));
    });
    doc.addEventListener("keydown", onShellKeydown);
    for (const eventName of [
      "dashboardmodern:legacy-ready",
      "dashboardmodern:runtime-ready",
      "pageshow",
    ]) {
      root.addEventListener?.(eventName, () => {
        installOverrides();
        agganciaIModiSuMisura();
        agganciaIlCodiceDeiModiSuMisura();
        agganciaLeAreeInsieme();
        agganciaIlNoDellaCentrale();
        agganciaIlControlloDegliIngressi();
        agganciaLaFinestraRapida();
        renderSecurity();
      });
    }
    // The legacy runtime registered its own `buildCamCards` on DOMContentLoaded
    // with a direct function reference, so the override above cannot intercept
    // that one call. Re-render right after it to reclaim the wall.
    if (doc.readyState === "loading") {
      doc.addEventListener("DOMContentLoaded", () => renderSecurity(), { once: true });
    }
    // Event-driven only: the camera frames keep arriving from the live-ui
    // camera owner and the clock from the legacy `updateCamClocks()` timer.
    root.addEventListener?.("dashboardmodern:state-changed", () => {
      if (securityVisible()) renderSecurity();
      ridisegnaLaFinestraRapidaAperta();
    });
    doc.addEventListener(
      "click",
      (event) => {
        if (event.target?.closest?.('[data-tab="security"]')) {
          root.queueMicrotask?.(() => renderSecurity());
        }
      },
      true,
    );
  }
  state.installed = true;
  renderSecurity();
}

/* ── styles ───────────────────────────────────────────────────────────── */

/* A CSS string literal. The words come from the catalog, so a stray quote or
 * backslash in some language must not be able to end the declaration early. */
function cssString(value) {
  return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function securityCss() {
  return `
    .dm-sec-scat{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding-top:12px;border-top:1px dashed color-mix(in srgb,#dc2626 35%,transparent)}
    .dm-sec-scat-pillole{display:flex;flex-wrap:wrap;gap:8px}
    .dm-sec-scat-pill{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;font-size:12px;font-weight:800;background:color-mix(in srgb,#dc2626 10%,var(--card-bg,#fff));color:#b91c1c;border:1px solid color-mix(in srgb,#dc2626 28%,transparent)}
    html[data-theme="dark"] .dm-sec-scat-pill{color:#fca5a5}
    .dm-sec-scat-pill.is-sirena{animation:dmSecScatBatte 1.2s ease-in-out infinite}
    @keyframes dmSecScatBatte{50%{background:color-mix(in srgb,#dc2626 22%,var(--card-bg,#fff))}}
    @media (prefers-reduced-motion:reduce){.dm-sec-scat-pill.is-sirena{animation:none}}
    .dm-sec-scat-tasti{display:flex;gap:8px;flex-wrap:wrap}
    .dm-sec-scat-btn{border:1px solid color-mix(in srgb,#dc2626 35%,var(--divider-color,#e2e8f0));background:var(--card-bg,#fff);color:inherit;border-radius:999px;padding:9px 16px;font:inherit;font-size:12.5px;font-weight:900;cursor:pointer}
    .dm-sec-scat-btn.is-rosso{background:#dc2626;border-color:#dc2626;color:#fff;box-shadow:0 8px 20px -10px #dc2626}

.dm-sec-shell,.dm-sec-shell *,.dm-sec-shell *::before,.dm-sec-shell *::after{box-sizing:border-box}
.dm-sec-shell{
  --dm-sec-cyan:#22d3ee;--dm-sec-cyan-deep:#0284c7;
  --dm-sec-card:var(--card-bg,#fff);--dm-sec-border:var(--card-border,#e8edf3);
  --dm-sec-text:var(--text,#0f172a);--dm-sec-dim:var(--text-dim,#64748b);
  --dm-sec-mono:'Share Tech Mono','Monaco',ui-monospace,monospace;
  display:flex;flex-direction:column;gap:20px;
  width:100%;max-width:1250px;margin:0 auto;padding:2px;color:var(--dm-sec-text)
}

/* ── masthead (a row, not another box) ───────────────────────────────── */
.dm-sec-mast{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:2px 4px 0}
.dm-sec-mast-ic{
  width:50px;height:50px;flex:0 0 50px;display:grid;place-items:center;border-radius:16px;
  background:linear-gradient(140deg,#ffe4e6,#fee2e2 50%,#e0f2fe);color:#be123c;
  box-shadow:inset 0 0 0 1px rgba(190,18,60,.16)
}
.dm-sec-mast-ic svg{width:27px;height:27px}
.dm-sec-mast-copy{min-width:0;flex:1}
.dm-sec-mast-copy h2{
  margin:0;font-family:'Oswald',sans-serif;font-weight:700;
  font-size:clamp(24px,3.2vw,33px);line-height:1.06;letter-spacing:1.4px;text-transform:uppercase
}
.dm-sec-mast-copy p{margin:2px 0 0;font-size:12.5px;font-weight:600;color:var(--dm-sec-dim)}
.dm-sec-pill{
  display:inline-flex;align-items:center;gap:9px;height:36px;padding:0 15px;border-radius:999px;
  border:1px solid var(--dm-sec-border);background:var(--surface-3,#f1f5f9);color:var(--dm-sec-dim);
  font-family:var(--dm-sec-mono);font-size:11px;letter-spacing:1.4px;text-transform:uppercase;white-space:nowrap
}
.dm-sec-pill i{width:8px;height:8px;border-radius:50%;background:currentColor;flex:0 0 8px}
.dm-sec-pill[data-live="1"]{
  border-color:rgba(6,182,212,.32);background:rgba(6,182,212,.10);color:var(--dm-sec-cyan-deep)
}
.dm-sec-pill[data-live="1"] i{background:#06b6d4;animation:dmSecPing 2s ease-out infinite}

/* ── alarm console ───────────────────────────────────────────────────── */
.dm-sec-alarm{
  --al-col:#059669;--al-rgb:5,150,105;
  position:relative;overflow:hidden;isolation:isolate;
  padding:28px;border-radius:28px;
  border:1px solid rgba(var(--al-rgb),.24);
  background:
    radial-gradient(108% 128% at 92% -18%,rgba(var(--al-rgb),.15),transparent 55%),
    radial-gradient(86% 116% at 2% 116%,rgba(var(--al-rgb),.09),transparent 58%),
    var(--dm-sec-card);
  box-shadow:0 18px 46px rgba(15,23,42,.09);
  transition:border-color .6s ease,box-shadow .6s ease,background .6s ease
}
/* state ridge along the top edge */
.dm-sec-ridge{
  position:absolute;top:0;left:0;right:0;height:3px;z-index:3;overflow:hidden;
  background:linear-gradient(90deg,transparent,rgba(var(--al-rgb),.55) 18%,rgb(var(--al-rgb)) 50%,rgba(var(--al-rgb),.55) 82%,transparent)
}
.dm-sec-ridge::after{
  content:"";position:absolute;top:0;bottom:0;width:22%;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.9),transparent);opacity:0
}
.dm-sec-alarm.armed .dm-sec-ridge::after{opacity:.8;animation:dmSecRidge 3.4s linear infinite}
.dm-sec-alarm.triggered .dm-sec-ridge::after{opacity:.9;animation:dmSecRidge 1.1s linear infinite}
/* faint measurement mesh — the console texture */
.dm-sec-mesh{
  position:absolute;inset:0;z-index:0;pointer-events:none;opacity:0;transition:opacity .6s ease;
  background-image:radial-gradient(rgba(var(--al-rgb),.30) 1px,transparent 1px);
  background-size:17px 17px;
  -webkit-mask-image:linear-gradient(115deg,rgba(0,0,0,.85),transparent 58%);
  mask-image:linear-gradient(115deg,rgba(0,0,0,.85),transparent 58%)
}
.dm-sec-alarm.armed .dm-sec-mesh,.dm-sec-alarm.triggered .dm-sec-mesh{opacity:1}

.dm-sec-readout{position:relative;z-index:1;display:flex;align-items:center;gap:22px}

/* radar orb: dashed perimeter + rotating sweep while the system is armed */
.dm-sec-orb{position:relative;width:106px;height:106px;flex:0 0 106px;display:grid;place-items:center}
.dm-sec-orb-track{
  position:absolute;inset:0;border-radius:50%;
  border:2px dashed rgba(var(--al-rgb),.40);transition:border-color .5s ease
}
.dm-sec-orb-sweep{
  position:absolute;inset:6px;border-radius:50%;opacity:0;transition:opacity .5s ease;
  background:conic-gradient(from 0deg,rgba(var(--al-rgb),.85),rgba(var(--al-rgb),.10) 26%,transparent 44%);
  /* an annulus, so the sweep reads as a radar arm instead of a filled disc */
  -webkit-mask-image:radial-gradient(closest-side,transparent 76%,#000 78%);
  mask-image:radial-gradient(closest-side,transparent 76%,#000 78%)
}
.dm-sec-orb-core{
  position:relative;z-index:2;width:74px;height:74px;border-radius:50%;
  display:grid;place-items:center;font-size:31px;line-height:1;
  background:var(--dm-sec-card);
  box-shadow:0 10px 26px rgba(var(--al-rgb),.26),inset 0 0 0 2px rgba(var(--al-rgb),.34)
}
.dm-sec-orb-core>span{filter:drop-shadow(0 3px 9px rgba(var(--al-rgb),.30))}
.dm-sec-alarm.armed .dm-sec-orb-track{animation:dmSecSpin 22s linear infinite}
.dm-sec-alarm.armed .dm-sec-orb-sweep{opacity:1;animation:dmSecSpin 4.5s linear infinite}
.dm-sec-alarm.triggered .dm-sec-orb-track{border-style:solid;animation:dmSecSpin 4s linear infinite}
.dm-sec-alarm.triggered .dm-sec-orb-sweep{opacity:1;animation:dmSecSpin 1.1s linear infinite}
.dm-sec-alarm.triggered .dm-sec-orb-core{animation:dmSecShout 1.1s ease-in-out infinite}
.dm-sec-beacon{
  position:absolute;top:6px;right:6px;z-index:3;width:15px;height:15px;border-radius:50%;
  background:var(--al-col);border:3px solid var(--dm-sec-card);
  box-shadow:0 0 0 0 rgba(var(--al-rgb),.6);animation:dmSecPing 2s ease-out infinite
}

.dm-sec-readout-copy{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.dm-sec-cap{
  font-family:var(--dm-sec-mono);font-size:11px;letter-spacing:2.2px;
  text-transform:uppercase;color:var(--dm-sec-dim)
}
.dm-sec-readout-copy>strong{
  font-family:'Oswald',sans-serif;font-size:clamp(27px,4.4vw,40px);font-weight:700;
  line-height:1.02;letter-spacing:1px;text-transform:uppercase;color:var(--al-col);
  transition:color .5s ease
}
.dm-sec-readout-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:4px}
.dm-sec-chip{
  display:inline-flex;align-items:center;gap:7px;height:27px;padding:0 13px;border-radius:999px;
  background:rgba(var(--al-rgb),.12);border:1px solid rgba(var(--al-rgb),.26);color:rgb(var(--al-rgb));
  font-family:var(--dm-sec-mono);font-size:10.5px;letter-spacing:1.5px;text-transform:uppercase
}
.dm-sec-chip::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;flex:0 0 6px}
.dm-sec-chip::after{content:${cssString(t("Non protetto", "Unprotected"))}}
.dm-sec-alarm.armed .dm-sec-chip::after{content:${cssString(t("Protetto", "Protected"))}}
.dm-sec-alarm.triggered .dm-sec-chip::after{content:${cssString(t("Intrusione", "Intrusion"))}}
.dm-sec-timer{
  display:none;align-items:center;font-family:var(--dm-sec-mono);font-size:11.5px;letter-spacing:.9px;
  color:var(--dm-sec-dim);text-transform:uppercase
}
.dm-sec-timer.show{display:inline-flex}

/* Le aree (#285): la fila sopra il quadrante, con lo stato di ognuna.
   Con due aree si vuole sapere se l'altra è inserita senza passare di là. */
.dm-sec-aree{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
/* Le due linguette in alto: Centrale antifurto e Telecamere. */
.dm-sec-schede{display:flex;gap:6px;margin:0 0 16px;padding:5px;border-radius:18px;
  background:color-mix(in srgb,#94a3b8 15%,transparent);border:1px solid var(--dm-sec-border,#e8edf3)}
.dm-sec-scheda{flex:1 1 0;min-width:0;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:8px 12px;
  border:0;border-radius:14px;background:transparent;color:var(--dm-sec-dim,#64748b);font:inherit;font-size:14px;font-weight:800;
  cursor:pointer;transition:background .2s ease,color .2s ease,box-shadow .2s ease;-webkit-tap-highlight-color:transparent}
.dm-sec-scheda b{min-width:0;font-weight:inherit;line-height:1.15;text-align:left;overflow-wrap:break-word}
.dm-sec-scheda-ic{flex:0 0 auto;display:inline-flex;width:20px;height:20px}
.dm-sec-scheda-ic svg{width:100%;height:100%}
.dm-sec-scheda[aria-selected="true"]{background:var(--dm-sec-card,#fff);color:var(--dm-sec-text,#0f172a);
  box-shadow:0 4px 14px -6px rgba(15,23,42,.35)}
.dm-sec-scheda[aria-selected="true"] .dm-sec-scheda-ic{color:#0284c7}
.dm-sec-scheda:focus-visible{outline:2px solid #0284c7;outline-offset:2px}
.dm-sec-scheda-conto{flex:0 0 auto;min-width:20px;padding:1px 6px;border-radius:999px;font-style:normal;font-size:11.5px;font-weight:900;
  line-height:18px;text-align:center;color:#475569;background:color-mix(in srgb,#94a3b8 24%,transparent)}
.dm-sec-scheda-conto[data-stato="allarme"]{color:#fff;background:#ef4444;box-shadow:0 0 0 3px color-mix(in srgb,#ef4444 22%,transparent)}
.dm-sec-scheda-conto[data-stato="vive"]{color:#15803d;background:color-mix(in srgb,#16a34a 16%,transparent)}
html[data-theme="dark"] .dm-sec-scheda-conto{color:#cbd5e1}
html[data-theme="dark"] .dm-sec-scheda-conto[data-stato="vive"]{color:#4ade80}
html[data-theme="dark"] .dm-sec-scheda-conto[data-stato="allarme"]{color:#fff}
html[data-theme="dark"] .dm-sec-scheda[aria-selected="true"] .dm-sec-scheda-ic{color:#38bdf8}
/* Si vede una linguetta alla volta; in «Sposta e nascondi» si vede tutto. */
html:not([data-dm-modifica]) #page-security .dm-sec-shell[data-dm-sec-vista="antifurto"]>.dm-sec-cctv,
html:not([data-dm-modifica]) #page-security .dm-sec-shell[data-dm-sec-vista="antifurto"] [data-dm-cctv-pill],
html:not([data-dm-modifica]) #page-security .dm-sec-shell[data-dm-sec-vista="telecamere"]>:not(.dm-sec-mast):not(.dm-sec-schede):not(.dm-sec-cctv){display:none!important}
html[data-dm-modifica] #page-security .dm-sec-schede{display:none!important}
/* Le zone e gli ingressi della centrale (#511): in alto l'anello, il giudizio
   e i bollini, sotto una tessera per sensore col colore del suo stato — lo
   stesso rosso delle aperture, lo stesso verde della quiete. Con le linguette
   una casa con trenta sensori guarda solo le zone o solo gli ingressi. */
.dm-sec-zone{
  --dm-z-rosso:#ef4444;--dm-z-verde:#16a34a;--dm-z-grigio:#94a3b8;--dm-z-ambra:#f59e0b;--dm-z-blu:#0ea5e9;
  --dm-z-inchiostro:var(--text,#0f172a);--dm-z-fioco:var(--text-dim,#64748b);--dm-z-carta:var(--card-bg,#fff);
  position:relative;margin:0 0 16px;padding:18px 16px 16px;border-radius:24px;overflow:hidden;
  border:1px solid var(--card-border,#e2e8f0);background:var(--dm-z-carta);box-shadow:0 14px 34px -26px rgba(15,23,42,.55)
}
/* Un alone del colore del giudizio dietro la testata: si capisce prima di leggere. */
.dm-sec-zone::before{content:"";position:absolute;inset:0 0 auto;height:150px;pointer-events:none;
  background:radial-gradient(120% 100% at 0% 0%,color-mix(in srgb,var(--dm-z-alone,var(--dm-z-verde)) 16%,transparent),transparent 70%)}
.dm-sec-zone:has(.dm-sec-zone-head[data-stato="allarme"]){--dm-z-alone:var(--dm-z-rosso)}
.dm-sec-zone:has(.dm-sec-zone-head[data-stato="movimento"]){--dm-z-alone:var(--dm-z-blu)}
.dm-sec-zone:has(.dm-sec-zone-head[data-stato="muta"]),.dm-sec-zone:has(.dm-sec-zone-head[data-stato="attenzione"]){--dm-z-alone:var(--dm-z-grigio)}
.dm-sec-zone>*{position:relative}
.dm-sec-zone-head{display:flex;align-items:center;gap:16px;margin:0 0 14px}
.dm-sec-anello{position:relative;flex:0 0 92px;width:92px;height:92px}
.dm-sec-anello>svg{width:100%;height:100%;transform:rotate(-90deg)}
.dm-sec-anello>svg circle{fill:none;stroke-width:9;stroke-linecap:round;transition:stroke-dasharray .5s ease,stroke-dashoffset .5s ease}
.dm-sec-anello .dm-sec-anello-fondo{stroke:color-mix(in srgb,var(--dm-z-grigio) 16%,transparent)}
.dm-sec-anello circle[data-stato="allarme"]{stroke:var(--dm-z-rosso)}
.dm-sec-anello circle[data-stato="muta"]{stroke:var(--dm-z-grigio)}
.dm-sec-anello circle[data-stato="movimento"]{stroke:var(--dm-z-blu)}
.dm-sec-anello circle[data-stato="quiete"]{stroke:var(--dm-z-verde)}
.dm-sec-zone-ic{position:absolute;inset:22px;display:flex;align-items:center;justify-content:center;border-radius:50%;
  color:var(--dm-z-verde);background:color-mix(in srgb,var(--dm-z-verde) 13%,var(--dm-z-carta))}
.dm-sec-zone-head[data-stato="allarme"] .dm-sec-zone-ic{color:var(--dm-z-rosso);background:color-mix(in srgb,var(--dm-z-rosso) 13%,var(--dm-z-carta))}
.dm-sec-zone-head[data-stato="movimento"] .dm-sec-zone-ic{color:#0284c7;background:color-mix(in srgb,var(--dm-z-blu) 13%,var(--dm-z-carta))}
.dm-sec-zone-head[data-stato="muta"] .dm-sec-zone-ic,.dm-sec-zone-head[data-stato="attenzione"] .dm-sec-zone-ic{
  color:#64748b;background:color-mix(in srgb,var(--dm-z-grigio) 16%,var(--dm-z-carta))}
.dm-sec-zone-ic svg{width:28px;height:28px}
.dm-sec-zone-tit{flex:1 1 auto;min-width:0;display:grid;gap:2px}
.dm-sec-zone-head h3{margin:0;font-size:11px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:var(--dm-z-fioco)}
.dm-sec-zone-giudizio{font-size:23px;font-weight:900;line-height:1.1;letter-spacing:-.02em;color:#15803d}
.dm-sec-zone-giudizio[data-stato="allarme"]{color:#dc2626}
.dm-sec-zone-giudizio[data-stato="movimento"]{color:#0369a1}
html[data-theme="dark"] .dm-sec-zone-giudizio[data-stato="movimento"]{color:#7dd3fc}
.dm-sec-zone-giudizio[data-stato="muta"],.dm-sec-zone-giudizio[data-stato="attenzione"]{color:#475569}
html[data-theme="dark"] .dm-sec-zone-giudizio[data-stato="allarme"]{color:#f87171}
html[data-theme="dark"] .dm-sec-zone-giudizio[data-stato="quiete"]{color:#4ade80}
html[data-theme="dark"] .dm-sec-zone-giudizio[data-stato="muta"],html[data-theme="dark"] .dm-sec-zone-giudizio[data-stato="attenzione"]{color:#cbd5e1}
.dm-sec-zone-tit>span{font-size:12.5px;font-weight:700;color:var(--dm-z-fioco);overflow-wrap:anywhere}
/* I bollini: i numeri, uno per stato, solo quelli che ci sono. */
.dm-sec-zone-bollini{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px}
.dm-sec-zone-bollino{--dm-z-c:var(--dm-z-verde);display:inline-flex;align-items:center;gap:5px;padding:5px 11px 5px 9px;border-radius:999px;
  font-size:12px;font-weight:800;color:color-mix(in srgb,var(--dm-z-c) 70%,var(--dm-z-inchiostro));
  background:color-mix(in srgb,var(--dm-z-c) 12%,transparent);border:1px solid color-mix(in srgb,var(--dm-z-c) 24%,transparent)}
.dm-sec-zone-bollino::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--dm-z-c)}
.dm-sec-zone-bollino b{font-weight:900}
.dm-sec-zone-bollino[data-stato="allarme"]{--dm-z-c:var(--dm-z-rosso)}
.dm-sec-zone-bollino[data-stato="muta"]{--dm-z-c:var(--dm-z-grigio)}
.dm-sec-zone-bollino[data-stato="movimento"]{--dm-z-c:var(--dm-z-blu)}
.dm-sec-zone-bollino[data-stato="escluso"]{--dm-z-c:var(--dm-z-ambra)}
.dm-sec-zone-tabs{display:flex;gap:4px;padding:4px;margin:0 0 16px;border-radius:14px;background:color-mix(in srgb,var(--dm-z-grigio) 14%,transparent)}
.dm-sec-zone-tab{
  flex:1 1 0;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:6px 8px;
  border:0;border-radius:11px;background:transparent;color:var(--dm-z-fioco);font:inherit;font-size:13px;font-weight:800;cursor:pointer;
  transition:background .2s,color .2s
}
.dm-sec-zone-tab span{font-size:11px;font-weight:900;padding:1px 7px;border-radius:999px;background:color-mix(in srgb,var(--dm-z-grigio) 22%,transparent)}
.dm-sec-zone-tab[aria-pressed="true"]{background:var(--dm-z-carta);color:var(--dm-z-inchiostro);box-shadow:0 2px 10px -4px rgba(15,23,42,.4)}
.dm-sec-zone-fila{display:grid;gap:9px;margin:0 0 16px}
.dm-sec-zone-fila:last-child{margin-bottom:0}
.dm-sec-zone-cap{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:0 2px}
.dm-sec-zone-cap strong{font-size:12px;font-weight:900;letter-spacing:.08em;text-transform:uppercase}
.dm-sec-zone-cap span{font-size:11.5px;font-weight:700;color:var(--dm-z-fioco)}
/* Le tessere: due per riga sul telefono, di piu' dove c'e' posto; chi va
   guardato prende la riga intera. */
.dm-sec-zone-righe{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:9px}
@media (min-width:700px){.dm-sec-zone-righe{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
  .dm-sec-zone-righe .dm-sec-zona[data-stato="allarme"]{grid-column:span 2}}
.dm-sec-zona{
  --dm-z-c:var(--dm-z-verde);position:relative;display:flex;align-items:center;gap:11px;min-width:0;padding:11px 12px 11px 11px;
  border-radius:18px;border:1px solid color-mix(in srgb,var(--dm-z-c) 20%,var(--card-border,#e2e8f0));
  background:linear-gradient(160deg,color-mix(in srgb,var(--dm-z-c) 9%,var(--dm-z-carta)),color-mix(in srgb,var(--dm-z-c) 3%,var(--dm-z-carta)));
  cursor:pointer;transition:transform .15s ease,box-shadow .2s ease;-webkit-tap-highlight-color:transparent
}
.dm-sec-zona:active{transform:scale(.97)}
@media (hover:hover){.dm-sec-zona:hover{box-shadow:0 8px 22px -14px color-mix(in srgb,var(--dm-z-c) 70%,transparent)}}
.dm-sec-zona:focus-visible{outline:2px solid var(--dm-z-c);outline-offset:2px}
.dm-sec-zona[data-stato="allarme"]{--dm-z-c:var(--dm-z-rosso);grid-column:1/-1;padding:14px 14px 14px 13px;
  border-color:color-mix(in srgb,var(--dm-z-rosso) 45%,transparent);
  background:linear-gradient(120deg,color-mix(in srgb,var(--dm-z-rosso) 17%,var(--dm-z-carta)),color-mix(in srgb,var(--dm-z-rosso) 6%,var(--dm-z-carta)));
  box-shadow:0 10px 26px -18px var(--dm-z-rosso)}
.dm-sec-zona[data-stato="muta"]{--dm-z-c:var(--dm-z-grigio)}
.dm-sec-zona[data-stato="movimento"]{--dm-z-c:var(--dm-z-blu);border-color:color-mix(in srgb,var(--dm-z-blu) 38%,transparent)}
.dm-sec-zona-ic{
  flex:0 0 40px;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:13px;
  font-style:normal;line-height:0;background:color-mix(in srgb,var(--dm-z-c) 17%,transparent)
}
.dm-sec-zona[data-stato="allarme"] .dm-sec-zona-ic{flex-basis:46px;width:46px;height:46px;border-radius:15px;
  background:color-mix(in srgb,var(--dm-z-rosso) 22%,transparent)}
.dm-sec-zona[data-stato="muta"] .dm-sec-zona-ic>:not(.dm-sec-zona-num){filter:grayscale(1);opacity:.7}
.dm-sec-zona-ic .dm-catalogo-art{display:inline-flex;line-height:0}
.dm-sec-zona-ic svg{width:22px;height:22px;display:block}
.dm-sec-zona-txt{display:grid;gap:2px;min-width:0}
.dm-sec-zona[data-stato="allarme"] .dm-sec-zona-txt{padding-right:18px}
/* Il nome va a capo invece di perdersi nei puntini: «Volum. ca…» non dice quale stanza. */
.dm-sec-zona-txt b{font-size:13.5px;font-weight:800;line-height:1.2;overflow:hidden;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.dm-sec-zona[data-stato="allarme"] .dm-sec-zona-txt b{font-size:15.5px}
.dm-sec-zona-txt small{display:flex;flex-wrap:wrap;column-gap:5px;font-size:11.5px;font-weight:700;line-height:1.3;color:var(--dm-z-fioco)}
.dm-sec-zona-txt small strong{font-weight:900;color:color-mix(in srgb,var(--dm-z-c) 78%,var(--dm-z-inchiostro))}
.dm-sec-zona[data-stato="muta"] .dm-sec-zona-txt small strong{color:var(--dm-z-fioco)}
.dm-sec-zona[data-stato="muta"] .dm-sec-zona-txt b{opacity:.7}
/* Il numero della zona, come sul tastierino. */
.dm-sec-zona-ic{position:relative}
.dm-sec-zona-num{position:absolute;right:-6px;bottom:-5px;min-width:17px;padding:0 4px;border-radius:7px;text-decoration:none;
  font-size:9.5px;font-weight:900;line-height:15px;text-align:center;font-variant-numeric:tabular-nums;
  color:#fff;background:color-mix(in srgb,var(--dm-z-c) 85%,#0f172a);border:2px solid var(--dm-z-carta)}
.dm-sec-zona[data-stato="muta"] .dm-sec-zona-ic .dm-sec-zona-num{background:#64748b}
/* La spia di chi va guardato: pulsa, se chi guarda non ha chiesto meno movimento. */
.dm-sec-zona-led{position:absolute;top:16px;right:13px;width:9px;height:9px;border-radius:50%;background:var(--dm-z-rosso);
  box-shadow:0 0 0 0 color-mix(in srgb,var(--dm-z-rosso) 60%,transparent);animation:dm-sec-zona-pulsa 1.6s ease-out infinite}
@keyframes dm-sec-zona-pulsa{to{box-shadow:0 0 0 9px transparent}}
@media (prefers-reduced-motion:reduce){.dm-sec-zona-led{animation:none}.dm-sec-zona{transition:none}}
/* Escluso dall'antifurto (#136): le righe ambra, la stessa lingua della carta
   nella pagina Varchi. Sopra il colore dello stato, non al posto suo: com'e' la
   finestra e se la centrale la guarda sono due cose, e si leggono insieme. */
.dm-sec-zona[data-escluso="true"]{border:1px dashed var(--dm-z-ambra);
  background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--dm-z-ambra) 10%,var(--dm-z-carta)) 0 8px,var(--dm-z-carta) 8px 16px)}
.dm-sec-zona-esclusa{display:inline-flex;align-items:center;gap:3px;justify-self:start;margin-top:3px;padding:1px 8px 1px 6px;border-radius:999px;
  font-style:normal;font-size:10.5px;font-weight:900;color:#b45309;background:color-mix(in srgb,var(--dm-z-ambra) 18%,transparent)}
.dm-sec-zona-esclusa i{font-style:normal;font-size:10px}
html[data-theme="dark"] .dm-sec-zona-esclusa{color:#fbbf24}
.dm-sec-area{
  flex:1 1 140px;display:flex;flex-direction:column;gap:2px;align-items:flex-start;
  padding:9px 13px;border-radius:14px;font:inherit;text-align:left;cursor:pointer;
  border:1px solid var(--dm-sec-border);background:var(--surface-2,#f8fafc);color:inherit
}
.dm-sec-area b{font-size:12.5px;font-weight:800;letter-spacing:.01em}
.dm-sec-area small{font-size:11px;font-weight:700;opacity:.68}
.dm-sec-area[data-armata="true"]{border-color:rgba(16,185,129,.55)}
.dm-sec-area[data-armata="true"] small{color:#059669;opacity:1}
.dm-sec-area[data-on="true"]{
  border-color:var(--primary-color,#0ea5e9);
  box-shadow:0 0 0 1px var(--primary-color,#0ea5e9) inset
}
/* Le aree del gruppo: piene del colore, e la spunta in alto. */
.dm-sec-area{position:relative;-webkit-touch-callout:none;user-select:none;touch-action:manipulation}
.dm-sec-area[data-scelta="true"]{
  border-color:var(--primary-color,#0ea5e9);
  background:color-mix(in srgb,var(--primary-color,#0ea5e9) 14%,var(--surface-2,#f8fafc));
  box-shadow:0 0 0 2px var(--primary-color,#0ea5e9) inset
}
.dm-sec-area[data-scelta="true"]::after{
  content:"✓";position:absolute;top:6px;right:9px;font-size:12px;font-weight:900;
  color:var(--primary-color,#0ea5e9)}
.dm-sec-insieme{
  display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
  margin:-6px 0 14px;padding:8px 12px;border-radius:12px;font-size:12px;font-weight:800;
  color:var(--primary-color,#0ea5e9);
  background:color-mix(in srgb,var(--primary-color,#0ea5e9) 10%,transparent)}
.dm-sec-insieme button{
  padding:5px 12px;border-radius:999px;font:inherit;font-size:11.5px;cursor:pointer;
  color:inherit;background:transparent;border:1px solid currentColor}
.dm-sec-aree-aiuto{margin:-8px 0 12px;font-size:11px;font-weight:600;opacity:.6}

/* La griglia della finestra rapida del banner, che sta nel guscio: fino a
   quattro tasti in fila, di piu' a capo. Il guscio la scrive a colonne e basta,
   perche' quando l'ha scritta i tasti erano quattro e fissi; adesso li mette
   la centrale, e sei quadrati in una riga sola sono sei francobolli. E' l'unica
   regola di questo foglio che esce dai nomi dm-sec, e ci esce perche' quella
   griglia adesso la riempiamo noi. */
.qa-alarm-grid[data-dm-tasti="5"],
.qa-alarm-grid[data-dm-tasti="6"]{
  grid-auto-flow:row;grid-template-columns:repeat(3,minmax(0,1fr))}

/* keypad — keeps the legacy .alarm-mode-btn contract */
.dm-sec-modes{
  /* Tante colonne quanti sono i tasti: la centrale decide quanti ce ne sono
     — tre erano quelli di prima, non una legge. Ognuno largo almeno quanto
     serve a leggerlo: con i tasti su misura possono essere otto, e in una
     riga sola i nomi si accavallavano (#346); quelli in piu' vanno a capo. */
  position:relative;z-index:1;display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:6px;
  margin-top:24px;padding:6px;border-radius:20px;
  background:var(--surface-2,#f8fafc);border:1px solid var(--dm-sec-border);
  box-shadow:inset 0 2px 8px rgba(15,23,42,.05)
}
.dm-sec-modes .alarm-mode-btn{
  --btn-rgb:100,116,139;
  display:flex;flex-direction:column;align-items:center;gap:7px;
  padding:15px 8px 13px;border-radius:15px;border:1px solid transparent;background:transparent;
  color:var(--dm-sec-dim);cursor:pointer;transform:none;
  transition:background .28s ease,color .28s ease,border-color .28s ease,box-shadow .28s ease,transform .28s cubic-bezier(.16,1,.3,1)
}
.dm-sec-modes .alarm-mode-btn[data-mode="away"]{--btn-rgb:225,29,72}
.dm-sec-modes .alarm-mode-btn[data-mode="night"]{--btn-rgb:124,58,237}
.dm-sec-modes .alarm-mode-btn[data-mode="disarm"]{--btn-rgb:5,150,105}
.dm-sec-modes .alarm-mode-btn:hover{background:var(--dm-sec-card);color:var(--dm-sec-text)}
.dm-sec-modes .alarm-mode-btn:active{transform:scale(.97)}
.dm-sec-modes .alarm-mode-btn:focus-visible{outline:2px solid rgb(var(--btn-rgb));outline-offset:2px}
.dm-sec-modes .alarm-mode-btn.active{
  background:var(--dm-sec-card);border-color:rgba(var(--btn-rgb),.32);color:rgb(var(--btn-rgb));
  box-shadow:0 10px 24px rgba(var(--btn-rgb),.22);transform:translateY(-2px)
}
.dm-sec-mode-ic{
  width:40px;height:40px;display:grid;place-items:center;border-radius:13px;font-size:20px;line-height:1;
  background:rgba(var(--btn-rgb),.10);filter:grayscale(.5) opacity(.72);transition:.28s ease
}
.dm-sec-modes .alarm-mode-btn.active .dm-sec-mode-ic{
  filter:none;background:rgba(var(--btn-rgb),.17);transform:scale(1.06)
}
.dm-sec-mode-tx{font-size:12.5px;font-weight:900;letter-spacing:.8px;text-transform:uppercase}
.dm-sec-mode-hint{
  font-family:var(--dm-sec-mono);font-size:9.5px;letter-spacing:1px;text-transform:uppercase;
  color:var(--dm-sec-dim);opacity:.85
}
/* Un nome lungo resta dentro il suo tasto e si legge tutto: niente puntini
   (#346). I tasti sono larghi abbastanza per un nome intero; uno che non ci
   sta va a capo fra le parole, mai sopra il tasto accanto. */
.dm-sec-modes .alarm-mode-btn{min-width:0}
.dm-sec-mode-tx{max-width:100%;white-space:normal;overflow-wrap:break-word;line-height:1.15;text-align:center}
/* La spiegazione sotto va a capo, come prima, ma senza uscire. */
.dm-sec-mode-hint{max-width:100%;overflow-wrap:break-word;text-align:center}

/* ── cameras ─────────────────────────────────────────────────────────── */
.dm-sec-cctv{display:flex;flex-direction:column;gap:14px}
/* E quando si toglie, si toglie davvero (#113).
   Una regola nostra col «display» batte l'attributo «hidden» del browser, che
   vale solo finche' nessuno dice il contrario: senza queste due righe il
   riquadro restava esattamente dov'era, con l'attributo addosso. Lo stesso
   inciampo del radar nella finestra del meteo, e si e' rivisto qui perche' la
   prova sul browser vero lo ha guardato. */
.dm-sec-cctv[hidden]{display:none}
.dm-sec-pill[hidden]{display:none}
.dm-sec-cctv-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:0 4px}
.dm-sec-cctv-ic{
  width:32px;height:32px;flex:0 0 32px;display:grid;place-items:center;border-radius:10px;
  background:rgba(6,182,212,.12);color:var(--dm-sec-cyan-deep)
}
.dm-sec-cctv-ic svg{width:19px;height:19px}
.dm-sec-cctv-head h3{
  margin:0;font-family:'Oswald',sans-serif;font-size:17px;font-weight:700;letter-spacing:2px;
  text-transform:uppercase;color:var(--dm-sec-text)
}
.dm-sec-rec{
  display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:7px;
  border:1px solid rgba(225,29,72,.28);background:rgba(225,29,72,.08);color:#be123c;
  font-family:var(--dm-sec-mono);font-size:10px;letter-spacing:1.6px
}
.dm-sec-rec i{width:6px;height:6px;border-radius:50%;background:#e11d48;animation:dmSecBlink 1.6s steps(1) infinite}
.dm-sec-cctv-meta{
  font-family:var(--dm-sec-mono);font-size:11px;letter-spacing:1.4px;text-transform:uppercase;
  color:var(--dm-sec-dim)
}
.dm-sec-clock{
  margin-left:auto;font-family:var(--dm-sec-mono);font-size:12.5px;letter-spacing:1.6px;
  color:var(--dm-sec-dim);padding:4px 11px;border-radius:9px;
  background:var(--surface-3,#f1f5f9);border:1px solid var(--dm-sec-border)
}
.dm-sec-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(288px,100%),1fr));gap:16px}
.dm-sec-grid[hidden]{display:none}
.dm-sec-cctv.is-empty .dm-sec-rec{display:none}

.dm-sec-grid .cam-card.dm-cam{
  position:relative;display:flex;flex-direction:column;overflow:hidden;cursor:pointer;
  border:1px solid var(--dm-sec-border);border-radius:20px;background:var(--dm-sec-card);
  box-shadow:0 12px 30px rgba(15,23,42,.07);
  transition:transform .35s cubic-bezier(.16,1,.3,1),box-shadow .35s ease,border-color .35s ease
}
.dm-sec-grid .cam-card.dm-cam:hover{
  transform:translateY(-4px);border-color:rgba(6,182,212,.38);
  box-shadow:0 22px 44px rgba(15,23,42,.14)
}
.dm-sec-grid .cam-card.dm-cam:focus-visible{outline:3px solid rgba(6,182,212,.55);outline-offset:3px}

/* the feed keeps its own dark letterbox: that is the video, not a panel */
.dm-cam-feed{position:relative;width:100%;padding-top:56.25%;overflow:hidden;background:#0b1220}
.dm-cam-feed>img{
  position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1;
  transition:transform .6s cubic-bezier(.16,1,.3,1),filter .35s ease
}
.dm-cam:hover .dm-cam-feed>img{transform:scale(1.05)}
/* Un fotogramma che non e' arrivato non si mostra (#294): l'immagine rotta
   di Safari e' «un quadratino azzurro» in mezzo alla tessera. Resta il fondo
   scuro del video, e una riga che dice cosa si sta aspettando. */
/* Il video sta SOPRA la foto. L'immagine ha z-index 1 e il video non ne
   aveva: una telecamera «dal vivo» che la foto la da' restava sulla foto di
   quando si era entrati, ferma, col video acceso sotto e coperto. Viene dopo
   l'immagine nella pagina, quindi a pari livello le passa davanti. */
.dm-cam-feed>video.dm-cam-video{
  position:absolute;inset:0;z-index:1;width:100%;height:100%;object-fit:cover;opacity:0;
  pointer-events:none;background:#0b1220;transition:opacity .35s ease}
.dm-cam-feed[data-dm-video="on"]>video.dm-cam-video{opacity:1}
.dm-cam-feed>img[data-dm-camera-state="unavailable"]:not([data-dm-camera-frame]){opacity:0}
.dm-cam-feed:has(>img[data-dm-camera-state="unavailable"]:not([data-dm-camera-frame]))::after{
  content:${cssString(t("In attesa del fotogramma", "Waiting for a frame"))};
  position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;
  font-family:var(--dm-sec-mono);font-size:10.5px;letter-spacing:1.6px;text-transform:uppercase;
  color:rgba(226,238,251,.7);white-space:nowrap;pointer-events:none
}
.dm-cam-frame{position:absolute;inset:9px;z-index:3;pointer-events:none;opacity:.45;transition:opacity .35s ease}
.dm-cam-frame::before,.dm-cam-frame::after{
  content:"";position:absolute;width:15px;height:15px;border:2px solid rgba(226,238,251,.8)
}
.dm-cam-frame::before{bottom:0;left:0;border-right:0;border-top:0}
.dm-cam-frame::after{bottom:0;right:0;border-left:0;border-top:0}
.dm-cam:hover .dm-cam-frame{opacity:.85}
.dm-cam-top{
  position:absolute;top:0;left:0;right:0;z-index:4;display:flex;align-items:center;
  justify-content:space-between;gap:8px;padding:10px 11px;
  background:linear-gradient(180deg,rgba(2,6,15,.72),transparent)
}
.dm-cam-live{
  display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:6px;
  background:rgba(2,6,15,.5);border:1px solid rgba(248,113,113,.5);color:#fecaca;
  font-family:var(--dm-sec-mono);font-size:9.5px;letter-spacing:1.5px;
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)
}
.dm-cam-live i{width:5px;height:5px;flex:0 0 5px;border-radius:50%;background:#f87171;animation:dmSecBlink 1.6s steps(1) infinite}
.dm-cam-ch{
  font-family:var(--dm-sec-mono);font-size:10.5px;letter-spacing:1.4px;color:rgba(226,238,251,.88);
  padding:3px 8px;border-radius:6px;background:rgba(2,6,15,.45);
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)
}
/* labels ride on the frame like a real CCTV overlay instead of a white footer */
.dm-cam-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 15px}
.dm-cam-name{
  min-width:0;font-size:13px;font-weight:900;letter-spacing:.7px;text-transform:uppercase;
  color:var(--dm-sec-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis
}
.dm-cam-time{
  flex:0 0 auto;font-family:var(--dm-sec-mono);font-size:11px;letter-spacing:1.1px;color:var(--dm-sec-dim);
  padding:4px 9px;border-radius:8px;background:var(--surface-3,#f1f5f9);border:1px solid var(--dm-sec-border)
}
.dm-cam-open{
  position:absolute;top:50%;left:50%;z-index:5;width:52px;height:52px;border-radius:15px;
  display:grid;place-items:center;color:#04121a;background:rgba(34,211,238,.94);
  box-shadow:0 14px 30px rgba(8,145,178,.5);opacity:0;
  transform:translate(-50%,-50%) scale(.82);
  transition:opacity .3s ease,transform .3s cubic-bezier(.16,1,.3,1)
}
.dm-cam-open svg{width:22px;height:22px}
.dm-cam:hover .dm-cam-open,.dm-cam:focus-visible .dm-cam-open{opacity:1;transform:translate(-50%,-50%) scale(1)}
.dm-cam-off{
  position:absolute;inset:0;z-index:6;display:none;flex-direction:column;align-items:center;
  justify-content:center;gap:9px;color:#fca5a5;
  background:
    linear-gradient(180deg,rgba(9,14,24,.86),rgba(9,14,24,.94)),
    repeating-linear-gradient(45deg,rgba(248,113,113,.09) 0 10px,transparent 10px 20px)
}
.dm-cam-off svg{width:25px;height:25px}
.dm-cam-off b{font-family:var(--dm-sec-mono);font-size:11px;letter-spacing:2.2px;text-transform:uppercase}
.dm-cam.is-off .dm-cam-off{display:flex}
.dm-cam.is-off .dm-cam-feed>img{filter:grayscale(1) brightness(.35)}
.dm-cam.is-off .dm-cam-live,.dm-cam.is-off .dm-cam-open{display:none}
.dm-cam.is-off .dm-cam-name{color:var(--dm-sec-dim)}

/* empty state */
.dm-sec-empty{
  display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;
  padding:40px 24px;border-radius:22px;border:1.5px dashed var(--dm-sec-border);
  background:var(--surface-2,#f8fafc);color:var(--dm-sec-dim)
}
.dm-sec-empty[hidden]{display:none}
.dm-sec-empty-ic{
  width:52px;height:52px;display:grid;place-items:center;border-radius:15px;
  background:rgba(6,182,212,.10);color:var(--dm-sec-cyan-deep)
}
.dm-sec-empty-ic svg{width:28px;height:28px}
.dm-sec-empty strong{font-size:15.5px;font-weight:900;color:var(--dm-sec-text);letter-spacing:.3px}

/* ── responsive ──────────────────────────────────────────────────────── */
/* Wide screens read better as "state on the left, keypad on the right"
   than as one full-width status line above a very wide keypad. */
@media(min-width:1000px){
  .dm-sec-alarm{
    display:grid;grid-template-columns:minmax(0,1fr) minmax(min(370px,100%),.82fr);
    align-items:center;gap:30px;padding:30px
  }
  .dm-sec-modes{margin-top:0}
}
@media(max-width:900px){
  .dm-sec-grid{grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}
}
@media(max-width:640px){
  .dm-sec-shell{gap:15px}
  .dm-sec-mast-ic{width:44px;height:44px;flex:0 0 44px;border-radius:14px}
  .dm-sec-mast-ic svg{width:23px;height:23px}
  .dm-sec-pill{height:32px;padding:0 12px;font-size:10px;order:3;flex:0 0 auto}
  .dm-sec-alarm{padding:20px 18px 18px;border-radius:24px}
  .dm-sec-readout{gap:15px}
  .dm-sec-orb{width:78px;height:78px;flex:0 0 78px}
  .dm-sec-orb-core{width:56px;height:56px;font-size:24px}
  .dm-sec-beacon{width:13px;height:13px;top:2px;right:2px}
  .dm-sec-modes{margin-top:18px;gap:5px;padding:5px;border-radius:17px;
    grid-template-columns:repeat(auto-fit,minmax(86px,1fr))}
  .dm-sec-modes .alarm-mode-btn{padding:11px 3px 10px;gap:6px}
  .dm-sec-mode-ic{width:34px;height:34px;font-size:17px;border-radius:11px}
  .dm-sec-mode-tx{font-size:11px;letter-spacing:.4px}
  .dm-sec-mode-hint{display:none}
  .dm-sec-cctv-head h3{font-size:15px;letter-spacing:1.6px}
  /* second line: channel count on the left, clock pushed to the right */
  .dm-sec-cctv-meta{order:4;flex:1 1 auto}
  .dm-sec-clock{order:5;font-size:11.5px;padding:3px 9px}
  .dm-sec-grid{grid-template-columns:1fr;gap:12px}
}

/* ── dark theme ──────────────────────────────────────────────────────── */
[data-theme="dark"] .dm-sec-mast-ic{
  background:linear-gradient(140deg,rgba(225,29,72,.24),rgba(14,165,233,.18));color:#fda4af;
  box-shadow:inset 0 0 0 1px rgba(244,63,94,.22)
}
[data-theme="dark"] .dm-sec-alarm{box-shadow:0 20px 48px rgba(0,0,0,.42)}
[data-theme="dark"] .dm-sec-pill[data-live="1"]{background:rgba(6,182,212,.16);color:#7dd3fc;border-color:rgba(6,182,212,.34)}
[data-theme="dark"] .dm-sec-modes{box-shadow:inset 0 2px 10px rgba(0,0,0,.28)}
[data-theme="dark"] .dm-sec-modes .alarm-mode-btn:hover{background:var(--surface-3,#212d4c)}
[data-theme="dark"] .dm-sec-modes .alarm-mode-btn.active{background:var(--surface-3,#212d4c)}
[data-theme="dark"] .dm-sec-grid .cam-card.dm-cam{box-shadow:0 14px 34px rgba(0,0,0,.36)}
[data-theme="dark"] .dm-sec-grid .cam-card.dm-cam:hover{box-shadow:0 24px 50px rgba(0,0,0,.48)}
[data-theme="dark"] .dm-sec-cctv-ic{background:rgba(6,182,212,.18);color:#7dd3fc}
[data-theme="dark"] .dm-sec-rec{border-color:rgba(244,63,94,.34);background:rgba(244,63,94,.12);color:#fda4af}
[data-theme="dark"] .dm-sec-rec i{background:#fb7185}
[data-theme="dark"] .dm-sec-empty-ic{background:rgba(6,182,212,.16);color:#7dd3fc}

/* ── motion ──────────────────────────────────────────────────────────── */
@keyframes dmSecPing{0%{box-shadow:0 0 0 0 rgba(var(--al-rgb,6,182,212),.55)}70%{box-shadow:0 0 0 9px rgba(var(--al-rgb,6,182,212),0)}100%{box-shadow:0 0 0 0 rgba(var(--al-rgb,6,182,212),0)}}
@keyframes dmSecSpin{to{transform:rotate(360deg)}}
@keyframes dmSecShout{0%,100%{box-shadow:0 10px 26px rgba(var(--al-rgb),.26),inset 0 0 0 2px rgba(var(--al-rgb),.34)}50%{box-shadow:0 10px 30px rgba(var(--al-rgb),.5),inset 0 0 0 3px rgba(var(--al-rgb),.7)}}
@keyframes dmSecRidge{0%{transform:translateX(-120%)}100%{transform:translateX(560%)}}
@keyframes dmSecBlink{0%,49%{opacity:1}50%,100%{opacity:.15}}
@media (prefers-reduced-motion:reduce){
  .dm-sec-shell *,.dm-sec-shell *::before,.dm-sec-shell *::after{animation:none!important;transition:none!important}
}
`;
}

if (doc?.readyState === "loading") {
  doc.addEventListener("DOMContentLoaded", installSecurityShowcaseSection, { once: true });
} else {
  senzaCadere(installSecurityShowcaseSection);
}
