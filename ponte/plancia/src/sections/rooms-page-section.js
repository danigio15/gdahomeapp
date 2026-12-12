/* La casa letta per stanza, invece che per tipo.
 *
 * «Sarebbe carino avere una sezione dove vedere le entita' raggruppate per
 * stanze, tipo una sezione divisa a pagine dove ogni pagina e' una stanza con
 * tutte le entita' della stessa.»
 *
 * Ogni sezione della plancia legge la casa per tipo: tutte le luci, tutte le
 * tapparelle, tutti gli elettrodomestici. E' il verso giusto quando si cerca
 * una cosa, ed e' quello sbagliato quando si sta in una stanza — perche' allora
 * si vuole sapere com'e' messa QUESTA stanza, non dove sta la sua luce
 * nell'elenco di tutte le luci.
 *
 * La pagina gira il verso. Non sposta niente e non riscrive niente: le
 * assegnazioni esistono gia' — luci, clima, tapparelle, elettrodomestici,
 * telecamere, carichi la stanza ce l'hanno addosso — e qui si leggono
 * dall'altro lato. Chi non ha stanza finisce in coda, sotto una pillola sua:
 * non e' un errore da nascondere, e' la sola occasione di accorgersene.
 *
 * Le card non sono nuove dove non serve che lo siano. La luce e' la card della
 * pagina Luci, la stessa: il suo tocco lo raccoglie il gestore di quella
 * sezione, che ascolta su tutto il documento e quindi funziona anche qui. Fare
 * una seconda card per la stessa luce vorrebbe dire mantenerne due.
 */
import { lightCommand, lightView, lightsSignature } from "../core/light-model.js";
import { canonicalClimateType } from "../core/device-model.js";
import { applianceGlyph } from "../core/appliance-artwork.js";
import { CHIAVE_MEDIA, letturaDelLettore, lettoriConfigurati } from "../core/media-player.js";
import {
  comandoDelDispositivo,
  genereDelComando,
  siPuoScegliere as puoScegliere,
} from "../core/comandi-accanto.js";
import { CHIAVE_ENTITA_MIE, TIPO_INTERRUTTORE, entitaMie } from "../core/entita-mie.js";
import { roomGlyph } from "../core/personalization-catalog.js";
import { normalizePeople } from "../core/person-model.js";
import { CHIAVE_RISERVATE, telecamereVisibili } from "../core/telecamere-riservate.js";
import {
  ROOM_ASSIGN_KEY,
  ROOM_BLOCKS,
  pickRoomPage,
  roomOverviewModel,
  roomSceneEntities,
  roomSceneSummary,
} from "../core/room-overview.js";
import {
  CHIAVE_VERSI,
  apertaSecondoVerso,
  insiemeInvertiti,
  versoInvertito,
} from "../core/verso-aperture.js";
import {
  contactEntity,
  inferriataEntity,
  isWindowOnly,
  windowOpenFromState,
} from "../core/shutter-window.js";
import {
  CHIAVE_VISTA_STANZA,
  VISTA_RIGHE,
  VISTA_TESSERE,
  blocchiDellaTavola,
  climaDellaStanza,
  comeStaLaCopertura,
  tesseraLarga,
  vistaDellaStanza,
} from "../core/la-stanza-a-tessere.js";
import { coverEntries } from "../core/cover-kind.js";
import {
  CHIAVE_VARCHI,
  contattiDichiaratiNelleFinestre,
  eUnContatto,
  tipoDelVarco,
  varchiConLeFinestre,
  varchiDiCasa,
} from "../core/varchi-di-casa.js";
import { eUnVarco } from "../core/varchi-in-configurazione.js";
import { nonRisponde } from "../core/chi-non-risponde.js";
import {
  QUANTO_DURA_LA_DOMANDA,
  QUANTO_DURA_L_ANNULLA,
  acceseNelPiano,
  pastiglieDellaStanza,
  stanzePerPiano,
} from "../core/le-stanze-per-piano.js";
import {
  CHIAVE_PIANI,
  CHIAVE_SEGNI_DEI_PIANI,
  segnoDelPiano,
} from "../core/i-piani-della-casa.js";
import { apriIlMenu } from "./azioni-servizio-giusto-section.js";
import { dipingiLeCardDelClima, laCardDelClima } from "./climate-thermal-section.js";
import { parolaDiStato } from "./le-parole-di-home-assistant.js";
import { pageCardMarkup } from "./lights-page-section.js";
import { comandiMediaMarkup } from "./media-player-section.js";
import { consumoDellaPresa } from "./prese-section.js";
import { azioniDellaPorta } from "../core/security-door-model.js";
import { configuredSecurityDoors, parolaDelGesto } from "./security-doors-section.js";
import { temperatureEntries } from "./beta25-real-device-fixes-section.js";
import {
  allStates,
  chiamaServizio,
  clean,
  formatNumber,
  climaAccesoDaiWatt,
  doc,
  esc,
  iconGlyphHtml,
  installStyle,
  paginaVisibile,
  quandoSiCambiaPagina,
  readJson,
  root,
  scriviSeCambia,
  section,
  siComanda,
  t,
  tieniIlBloccoNellaScheda,
  wrapFunction,
  writeJsonIfChanged,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_ROOMS_PAGE__";
const state = (root[KEY] ||= {
  installed: false,
  frame: 0,
  signature: "",
  room: "",
  /* La domanda aperta su una tessera e l'annulla che resta dopo (#17, parte 3).
   * Stanno nello stato e non nel documento perche' la pagina si ridisegna al
   * primo cambio di stato — cioe' proprio quando la luce si spegne — e un
   * tasto «Annulla» appeso al documento sparirebbe nell'istante in cui serve. */
  chiesta: null,
  annulla: null,
  sveglia: 0,
});

export const ROOMS_PAGE_ID = "page-stanze";
export const ROOMS_TAB = "stanze";

/* ─────────────────────────────── il modello ─────────────────────────────── */

const lista = (nome, chiave) => {
  const canonico = section(nome, null);
  if (Array.isArray(canonico) && canonico.length) return canonico;
  const legacy = readJson(chiave, []);
  return Array.isArray(legacy) ? legacy : [];
};

/* Le sorgenti da cui la pagina Stanze legge la casa. Le usa anche
 * l'assegnatore, per sapere chi la stanza ce l'ha gia' per mestiere. */
export function roomSources() {
  const canoniche = section("lights", null);
  return {
    rooms: lista("rooms", "cd_stanze"),
    lights: Array.isArray(canoniche) && canoniche.length ? canoniche : readJson("cd_luci", {}),
    lightRooms: readJson("cd_luci_rooms", {}),
    prese: lista("prese", "cd_prese"),
    climate: lista("climate", "cd_clima_units"),
    covers: lista("covers", "cd_tapparelle"),
    appliances: lista("appliances", "cd_appliances"),
    /* I lettori (#405): la loro scheda la stanza la chiede gia', e qui si
     * legge dall'altro lato — com'e' per le luci e per le telecamere. */
    media: lettoriConfigurati(readJson(CHIAVE_MEDIA, null)),
    /* Le telecamere che si possono vedere adesso, non tutte quelle
     * configurate: una riservata — «si vede solo se a casa non c'e' nessuno»
     * (#81) — dentro una stanza sarebbe la stessa immagine dello stesso
     * salotto, entrata da un'altra porta. Nascondersi in un posto solo non e'
     * nascondersi. */
    cameras: telecamereVisibili(lista("cameras", "cd_cameras"), {
      config: readJson(CHIAVE_RISERVATE, {}),
      persone: normalizePeople(readJson("cd_people", [])),
      states: allStates(),
    }),
    loads: lista("loads", "cd_loads"),
    robots: lista("robots", "cd_robot"),
    irrigation: section("irrigation", null) || readJson("cd_irrigazione", {}),
    assigned: assignedItems(),
  };
}

export function roomPages() {
  return roomOverviewModel(roomSources());
}

/* Le entita' assegnate a mano a una stanza, da qualunque scheda.
 *
 * La mappa e' `entita' -> stanza` e la scrive l'assegnatore in configurazione.
 * Qui si trasforma in voci con un nome leggibile: quello di Home Assistant se
 * c'e', altrimenti l'entity_id — brutto da leggere ma mai una bugia. */
export const CHIAVE_AZIONI_RAPIDE = "cd_quick_actions";

export function assignedItems(
  mappa = readJson(ROOM_ASSIGN_KEY, {}),
  states = allStates(),
  azioni = readJson(CHIAVE_AZIONI_RAPIDE, []),
) {
  /* Due rubinetti, e ognuno sa una cosa diversa.
   *
   * L'assegnazione a mano e' una mappa entita' → stanza: sa DOVE, e del nome
   * non sa niente. «Le tue entita'» sa dove, come si chiama e con che segno.
   * Prima vinceva la prima arrivata, tutta intera — e siccome la mappa a mano
   * si legge per prima, un'entita' scritta in tutt'e due perdeva il nome che
   * le era stato dato, e nella stanza tornava a chiamarsi come la chiama Home
   * Assistant. Dal campo: «il campo che uso come nome facoltativo potrebbe
   * anche andare scritto sull'entita' che trovi nella stanza? perche' ora quel
   * nome va solo sulla lista delle mie entita'». Una casa con un `select`
   * tedesco in salotto vedeva scritto «Modus».
   *
   * Adesso si decide campo per campo: la STANZA la dice la piu' esplicita
   * delle due — quella scritta a mano, com'era — e il NOME e il SEGNO li dice
   * l'unica delle due che ce li ha. Non si contendono niente, perche' non
   * parlano della stessa cosa. */
  const stanze = new Map();
  const vestito = new Map();
  const dove = (entity, stanza) => {
    const id = clean(entity);
    const room_id = clean(stanza);
    if (id && room_id && !stanze.has(id)) stanze.set(id, room_id);
  };
  if (mappa && typeof mappa === "object")
    for (const [entity, room] of Object.entries(mappa)) dove(entity, room);
  /* Le entita' che uno si aggiunge a mano (#504).
   *
   * «Si potrebbero inserire le entità personalizzate nelle stanze tipo
   * Automazioni?» La scheda «Entità mie» la stanza la chiedeva gia' — c'e' la
   * sua tendina accanto all'entita' — ma quella scelta non arrivava fin qui:
   * la pagina Stanze leggeva solo le assegnazioni a mano, e un'automazione
   * messa in cucina restava scritta in configurazione senza comparire in
   * nessuna stanza. Adesso arriva, col nome e l'icona che le ha dato chi l'ha
   * aggiunta — che sono suoi, e valgono piu' di quelli di Home Assistant.
   *
   * L'assegnazione a mano viene prima: se la stessa entita' e' in tutt'e due,
   * comanda quella scritta dalla tendina della sua riga — e' la piu' esplicita
   * delle due, e comunque una riga sola non diventa due. */
  for (const voce of entitaMie(readJson(CHIAVE_ENTITA_MIE, []))) {
    /* Un interruttore fatto a mano (#406) non e' l'entita' da cui legge lo
     * stato: il suo nome e i suoi servizi sono suoi, e in una stanza quella
     * entita' uscirebbe col nome dell'interruttore e la levetta di un'altra. */
    if (voce.tipo === TIPO_INTERRUTTORE) continue;
    const id = clean(voce.entity);
    if (!id) continue;
    dove(id, voce.room_id);
    if (!vestito.has(id))
      vestito.set(id, { nome: clean(voce.nome), icona: clean(voce.icona) });
  }
  /* E le Azioni rapide: il terzo rubinetto, quello che mancava.
   *
   * Un'azione rapida ha un nome che l'ha scritto chi l'ha fatta — «Scena
   * serata», «Tapparelle giu'» — e comanda un'entita'. Se quella stessa
   * entita' e' assegnata anche a una stanza, nella stanza usciva col nome di
   * Home Assistant: dal campo, «Modus», che e' come si chiama in tedesco il
   * `select` di un termostato. «Leggo ancora modus: sono azioni rapide,
   * scene, queste — non modus.»
   *
   * La prima volta si era guardato solo «Le tue entita'», e li' quel nome non
   * c'era: chi un'azione rapida ce l'ha non ha nessun motivo di riscrivere la
   * stessa entita' anche in un'altra scheda per darle lo stesso nome.
   *
   * Viene dopo «Le tue entita'», che di mestiere fa proprio dare un nome a
   * un'entita'; l'azione rapida il nome ce l'ha per fare un tasto, e vale dove
   * l'altro non c'e'. E non mette niente in nessuna stanza — una stanza
   * un'azione rapida non ce l'ha — percio' qui si tocca solo il vestito. */
  if (Array.isArray(azioni))
    for (const azione of azioni) {
      const id = clean(azione?.entity);
      if (!id || vestito.has(id)) continue;
      vestito.set(id, { nome: clean(azione?.name), icona: clean(azione?.icon) });
    }
  return [...stanze].map(([id, room_id]) => ({
    entity: id,
    name:
      clean(vestito.get(id)?.nome) || clean(states?.[id]?.attributes?.friendly_name) || id,
    /* L'icona si scrive dove la riga la cerca gia': `emojiScelta` guarda
     * `icon`, e accetta solo quello che un glifo lo e' davvero. */
    icon: clean(vestito.get(id)?.icona),
    /* La classe che Home Assistant scrive sull'entita': e' quello che la
     * riga sa dire di se' quando nessuna scheda la descrive. */
    device_class: clean(states?.[id]?.attributes?.device_class),
    room_id,
  }));
}

/* Come si chiama ogni blocco, e con che faccia. Le parole stanno qui e non nel
 * modulo puro, che non sa che lingua si parla. */
const BLOCK_LABELS = Object.freeze({
  clima: ["Clima", "Climate", "❄️"],
  luci: ["Luci", "Lights", "💡"],
  prese: ["Prese", "Plugs", "🔌"],
  coperture: ["Finestre", "Windows", "🪟"],
  elettrodomestici: ["Elettrodomestici", "Appliances", "🧺"],
  media: ["Musica", "Music", "🎵"],
  telecamere: ["Telecamere", "Cameras", "📹"],
  carichi: ["Carichi", "Loads", "⚡"],
  robot: ["Aspirapolvere", "Vacuums", "🤖"],
  irrigazione: ["Irrigazione", "Irrigation", "💧"],
  altro: ["Altro in questa stanza", "Also in this room", "📍"],
});

const nomeBlocco = (blocco) => {
  const voce = BLOCK_LABELS[blocco.key];
  return voce ? t(voce[0], voce[1]) : blocco.key;
};

const iconaBlocco = (blocco) => BLOCK_LABELS[blocco.key]?.[2] || "•";

/* Il fiocco di neve non va bene per tutto quello che si chiama «clima».
 *
 * Sotto quella voce ci stanno il condizionatore, il termosifone e la pompa di
 * calore: nel riepilogo della stanza portavano tutti la stessa icona, e due
 * righe affiancate — «Soggiorno» e «Clima Soggiorno» — diventavano due fiocchi
 * di neve identici sopra due cose che non fanno la stessa cosa. Il tipo la
 * configurazione lo sa gia': lo dice la casella. */
const ICONE_CLIMA = Object.freeze({ termo: "🔥", pompa: "♨️", clima: "❄️" });

/* E il cestello non va bene per tutto quello che si chiama «elettrodomestico».
 *
 * Stessa storia del fiocco di neve, segnalata da capo (#404): «gli
 * elettrodomestici non vengono visualizzati con la loro icona, a prescindere da
 * come li si configuri: appaiono tutti con l'icona del cestello». Il forno, il
 * frigo e la lavastoviglie della cucina erano tre lavatrici in fila.
 *
 * Il tipo lo sa gia' il catalogo dei disegni — e' lo stesso che sceglie il
 * disegno grande nella sezione Elettrodomestici — e da li' arriva il glifo. La
 * riga della stanza e la card della sezione dicono cosi' la stessa cosa, e
 * l'icona scritta a mano, quando c'e', continua a vincere su tutto.
 *
 * Il campo `icon` non e' sempre un'emoji: sugli elettrodomestici ci sta la
 * CHIAVE del catalogo dei disegni — «washer» — e su altre righe una `mdi:`.
 * Nessuna delle due si sa scrivere qui dentro, che e' una riga di testo. Si
 * accetta solo quello che un glifo lo e' davvero: qualcosa fuori dall'ASCII. */
const UN_GLIFO = /[^\u0000-\u007f]/;

export const segnoScelto = (item) => {
  const scritta = clean(item?.emoji_icon) || clean(item?.icon);
  if (UN_GLIFO.test(scritta)) return scritta;
  /* E un token del catalogo, che il motore delle icone sa disegnare.
   *
   * Prima qui passava solo il glifo, e un `mdi:` veniva buttato: l'icona che
   * uno aveva scelto per la sua azione rapida non arrivava mai nella stanza,
   * e la riga si prendeva il segno dedotto dal dominio — su un `select`, la
   * lavagnetta. Dal campo, con la foto: «deve uscire icona dell'azione
   * rapida». Il token si sa disegnare da quando c'e' `iconGlyphHtml`; quello
   * che non si sa ancora scrivere e' la terza forma, la CHIAVE di un disegno
   * del catalogo («washer»), che stampata com'e' sarebbe la parola «washer»
   * sopra il nome. Quella continua a non passare di qui. */
  return /^mdi:/i.test(scritta) ? scritta : "";
};

/* Che faccia ha una cosa assegnata a mano (#426).
 *
 * «Se fosse possibile far visualizzare l'icona corretta delle batterie nelle
 *  stanze: attualmente e' il puntatore generico.»
 *
 * Il puntatore e' l'icona del BLOCCO, «Altro in questa stanza», e per il
 * blocco va bene: e' un raccoglitore, e il puntatore dice «sta qui». Sopra la
 * singola riga no: ripete che quella cosa e' stata assegnata a mano, che e'
 * l'unica cosa che a chi guarda non serve, e sette righe diverse diventano
 * sette puntatori uguali.
 *
 * Quello che una riga sa dire di se' lo scrive gia' Home Assistant: la classe
 * dell'entita' — batteria, porta, movimento — e, quando la classe non c'e', il
 * dominio, che almeno distingue una serratura da un termometro. */
const ICONE_CLASSE = Object.freeze({
  battery: "🔋",
  temperature: "🌡️",
  humidity: "💧",
  moisture: "💦",
  illuminance: "☀️",
  pressure: "🧭",
  power: "⚡",
  energy: "⚡",
  current: "⚡",
  voltage: "⚡",
  gas: "🫧",
  co: "🫧",
  co2: "🫧",
  pm25: "🌫️",
  aqi: "🌫️",
  smoke: "🔥",
  motion: "🏃",
  occupancy: "🏃",
  presence: "🏃",
  door: "🚪",
  garage_door: "🚗",
  window: "🪟",
  opening: "🪟",
  lock: "🔒",
  sound: "🔊",
  vibration: "📳",
  problem: "⚠️",
  connectivity: "📶",
  signal_strength: "📶",
  timestamp: "🕒",
  running: "▶️",
  water: "🚰",
});

const ICONE_DOMINIO = Object.freeze({
  light: "💡",
  switch: "🔌",
  lock: "🔒",
  cover: "🪟",
  climate: "❄️",
  fan: "🌀",
  camera: "📹",
  media_player: "🎵",
  vacuum: "🤖",
  humidifier: "💧",
  water_heater: "🚿",
  valve: "🚰",
  siren: "🚨",
  alarm_control_panel: "🛡️",
  person: "🙋",
  device_tracker: "📡",
  scene: "🎬",
  script: "📜",
  automation: "⚙️",
  button: "🔘",
  number: "🔢",
  select: "📋",
  input_boolean: "🔘",
  binary_sensor: "🔔",
  sensor: "📈",
});

const lower = (valore) => clean(valore).toLowerCase();

export function glifoDellaVoce(item) {
  const classe = lower(item?.device_class);
  if (ICONE_CLASSE[classe]) return ICONE_CLASSE[classe];
  const entita = entitaVoce(item);
  const dominio = lower(entita.split(".")[0]);
  return ICONE_DOMINIO[dominio] || "";
}

export function iconaVoce(item, blocco) {
  const propria = segnoScelto(item);
  if (propria) return propria;
  if (blocco.key === "clima") return ICONE_CLIMA[canonicalClimateType(item?.type)] || "❄️";
  if (blocco.key === "elettrodomestici")
    return (
      applianceGlyph(item?.visual_key) ||
      applianceGlyph(item?.device_type) ||
      applianceGlyph(item?.type) ||
      applianceGlyph(item?.name) ||
      iconaBlocco(blocco)
    );
  if (blocco.key === "altro") return glifoDellaVoce(item) || iconaBlocco(blocco);
  return iconaBlocco(blocco);
}

/* Il segno di una riga, gia' pronto da mettere nel markup.
 *
 * `iconaVoce` torna una parola: un glifo — che si scrive com'e' — oppure un
 * token `mdi:`, che si disegna. Stampare un token vorrebbe dire la scritta
 * «mdi:tune» sopra il nome, ed e' lo sbaglio contro cui `iconGlyphHtml`
 * esiste. Lei la differenza la sa, e scappa con `esc` quello che non e' un
 * token: da qui esce markup, e un simbolo scelto a mano puo' contenere di
 * tutto. */
function segnoDaDisegnare(item, blocco) {
  return iconGlyphHtml(iconaVoce(item, blocco), { size: 22, fallback: iconaBlocco(blocco) });
}

/* Il nome di una voce, comunque sia stata configurata: quello scelto, quello
 * che dice Home Assistant, e in ultima istanza l'entita' stessa — che e' brutta
 * da leggere ma non e' mai una bugia. */
/* L'entita' che identifica una voce.
 *
 * Quasi tutte ne hanno una che comanda. Una finestra che si apre a mano no: ha
 * il solo sensore del contatto, ed e' quello che la identifica — altrimenti
 * resterebbe una riga senza nome e senza stato. */
function entitaVoce(item) {
  return clean(
    item?.entity ||
      item?.entities?.[0] ||
      item?.contact ||
      item?.contact_entity ||
      item?.tenda ||
      item?.tendaSole ||
      item?.id,
  );
}

function nomeVoce(item, states) {
  const entity = entitaVoce(item);
  return clean(item?.name) || clean(states?.[entity]?.attributes?.friendly_name) || entity || "—";
}

/* Cosa sta facendo, in una parola. La pagina di ogni sezione lo racconta per
 * esteso; qui serve il colpo d'occhio, e per il resto c'e' la sua pagina. */
/* I modi del clima si dicono con le parole di tutti: stavano anche qui, e
 * dicevano «Raffredda» dove la pagina Clima dice «Raffresca» — la stessa
 * macchina con due parole a due dita di distanza. Adesso la tabella e' una
 * sola, quella di `le-parole-di-home-assistant.js`. */

/* Cosa sta facendo, in una parola.
 *
 * «Acceso» e' giusto per una presa e sbagliato per una finestra: lo stesso `on`
 * vuol dire due cose diverse, e a distinguerle e' il blocco in cui la voce sta.
 * La pagina di ogni sezione lo racconta per esteso; qui serve il colpo
 * d'occhio, e per il resto c'e' la sua pagina. */
/* Cosa sta suonando, in una riga (#405).
 *
 * «Attualmente appare un Playing generico»: era lo stato grezzo di Home
 * Assistant, che dice che il lettore sta suonando e non dice cosa. Il titolo e
 * l'artista li porta gia' l'entita' — la sezione Musica li scrive — e sono
 * l'unica cosa che uno vuole leggere passando davanti alla stanza.
 *
 * Quando non c'e' un titolo si dice comunque qualcosa di vero: la sorgente
 * («HDMI 1»), o l'applicazione («Spotify»), che su un televisore sono la
 * risposta giusta alla stessa domanda. E quando non c'e' nemmeno quella
 * restano le tre parole dello stato, che non sono granche' ma non mentono. */
function cosaSuona(item, states) {
  const lettura = letturaDelLettore(item, states || {});
  if (lettura.muto) return t("Non disponibile", "Unavailable");
  if (lettura.spento) return t("Spento", "Off");
  const brano = [lettura.titolo, lettura.artista].filter(Boolean).join(" · ");
  if (lettura.suona)
    return brano || lettura.sorgente || lettura.applicazione || t("In riproduzione", "Playing");
  if (lettura.inPausa)
    return brano ? `${t("In pausa", "Paused")} · ${brano}` : t("In pausa", "Paused");
  return lettura.sorgente || lettura.applicazione || t("Acceso", "On");
}

function statoVoce(item, states, blocco = "") {
  const entity = entitaVoce(item);
  let stato = clean(states?.[entity]?.state).toLowerCase();
  if (!entity) return "";
  if (!stato || stato === "unavailable" || stato === "unknown")
    return t("Non disponibile", "Unavailable");
  /* Il contatto girato (#244) sta a ON quando l'anta e' chiusa: la parola
   * segue il verso vero. */
  if (
    entity.startsWith("binary_sensor.") &&
    (stato === "on" || stato === "off") &&
    insiemeInvertiti(readJson(CHIAVE_VERSI, [])).has(entity)
  )
    stato = stato === "on" ? "off" : "on";
  if (blocco === "coperture") {
    if (stato === "on" || stato === "open") return t("Aperta", "Open");
    if (stato === "off" || stato === "closed") return t("Chiusa", "Closed");
    if (stato === "opening") return t("In apertura", "Opening");
    if (stato === "closing") return t("In chiusura", "Closing");
  }
  if (blocco === "clima") {
    const modo = parolaDiStato(stato);
    if (modo !== stato) return modo;
  }
  if (blocco === "media") return cosaSuona(item, states);
  if (stato === "on") return t("Acceso", "On");
  if (stato === "off") return t("Spento", "Off");
  if (stato === "open") return t("Aperta", "Open");
  if (stato === "closed") return t("Chiusa", "Closed");
  return stato;
}

/* ──────────────────────────── la pagina e la voce ───────────────────────── */

function lastPage() {
  const pages = doc?.querySelectorAll?.(".page");
  return pages?.length ? pages[pages.length - 1] : null;
}

export function ensureRoomsPage() {
  if (!doc) return null;
  let page = doc.getElementById(ROOMS_PAGE_ID);
  if (page) return page;
  const sorella = lastPage();
  if (!sorella?.parentElement) return null;
  page = doc.createElement("section");
  page.className = "page";
  page.id = ROOMS_PAGE_ID;
  page.innerHTML = '<div class="dm-stanze-wrap" id="stanze-wrap"></div>';
  sorella.after(page);
  return page;
}

export function ensureRoomsTab() {
  if (!doc) return null;
  let tab = doc.querySelector(`.tab[data-tab="${ROOMS_TAB}"]`);
  if (tab) return tab;
  const nav = doc.querySelector("nav.tabs");
  if (!nav) return null;
  /* La voce nasce accanto a Temperature: e' la sezione che gia' si legge per
   * stanza, ed e' li' che uno la va a cercare. */
  const before =
    nav.querySelector('.tab[data-tab="temp"]') ||
    nav.querySelector('.tab[data-tab="tapparelle"]') ||
    nav.querySelector('.tab[data-tab="config"]');
  tab = doc.createElement("button");
  tab.className = "tab";
  tab.dataset.tab = ROOMS_TAB;
  tab.id = `tab-${ROOMS_TAB}`;
  /* Il divano, non la casa e non la porta: la casa e' Home, e la porta e'
   * delle Aperture — con tutt'e due le voci in barra, due porte affiancate
   * non si distinguono al volo. Il divano e' il segno delle stanze anche in
   * Home Assistant (mdi:sofa), ed e' lo stesso che la scheda porta in
   * configurazione. */
  tab.innerHTML = `<span class="icon">🛋️</span><span class="text">${esc(t("Stanze", "Rooms"))}</span>`;
  /* Il gestore che il runtime lega alle voci lo lega una volta sola, al
   * caricamento: questa arriva dopo, e il suo tocco se lo deve gestire da se'. */
  tab.addEventListener("click", () => {
    for (const node of doc.querySelectorAll(".tab")) node.classList.remove("active");
    for (const node of doc.querySelectorAll(".page")) node.classList.remove("active");
    tab.classList.add("active");
    ensureRoomsPage()?.classList.add("active");
    root.navigator?.vibrate?.(5);
    schedule();
  });
  if (before) before.before(tab);
  else nav.append(tab);
  return tab;
}

/**
 * Apre la pagina delle Stanze su una stanza precisa.
 *
 * La chiama il blocco delle stanze in plancia (#493): li' una card e' una
 * stanza, e toccarla deve portare dove quella stanza si comanda. La scelta e
 * il cambio di pagina stanno qui perche' stanno qui il resto delle due cose —
 * chi tocca una pastiglia dentro la pagina fa esattamente questo.
 *
 * Torna `false` quando la pagina non c'è ancora: succede prima che il guscio
 * abbia finito di alzarsi, e non è un errore da urlare.
 */
export function apriLaStanza(id) {
  if (!doc) return false;
  const voce = ensureRoomsTab();
  const pagina = ensureRoomsPage();
  if (!voce || !pagina) return false;
  const scelta = clean(id);
  if (scelta) {
    state.room = scelta;
    state.signature = "";
  }
  for (const nodo of doc.querySelectorAll(".tab")) nodo.classList.remove("active");
  for (const nodo of doc.querySelectorAll(".page")) nodo.classList.remove("active");
  voce.classList.add("active");
  pagina.classList.add("active");
  root.navigator?.vibrate?.(8);
  root.scrollTo?.({ top: 0, behavior: "instant" });
  schedule();
  return true;
}

function teachNavVisibility() {
  const previous = root.cdNavVisMap;
  if (typeof previous !== "function" || previous.__dmStanze) return;
  const wrapped = function cdNavVisMap(...args) {
    const map = previous.apply(this, args) || {};
    return { ...map, [ROOMS_TAB]: ROOMS_TAB };
  };
  /* I segni di chi ha avvolto prima si portano avanti (vedi `wrapFunction` in
   * shared.js): senza, ognuno riavvolgeva la funzione degli altri a ogni
   * giro, e la catena cresceva finche' la pila non bastava piu'. */
  Object.assign(wrapped, previous);
  wrapped.__dmStanze = true;
  wrapped.__dmPrevious = previous;
  root.cdNavVisMap = wrapped;
}

/* ────────────────────────────────── markup ──────────────────────────────── */

export function pillsMarkup(pagine, scelta) {
  return `<nav class="dm-stanze-tabs" aria-label="${esc(t("Stanze", "Rooms"))}">${pagine
    .map((pagina) => {
      const nome = pagina.senzaStanza ? t("Senza stanza", "No room") : pagina.name;
      /* Le stanze la loro icona la tengono come mdi — «mdi:sofa» — e scritta
       * cosi' finiva nella linguetta come parola, sopra il nome. Qui si
       * traduce nel simbolo, che e' quello che il resto della plancia disegna
       * per la stessa stanza. */
      const icona = pagina.senzaStanza ? "📦" : roomGlyph(pagina.icon) || "🏠";
      return `<button type="button" class="sub-tab-btn dm-stanze-tab${
        pagina.id === scelta ? " active" : ""
      }" data-dm-stanza="${esc(pagina.id)}" aria-selected="${pagina.id === scelta}">
        <span class="dm-stanze-tab-icon">${esc(icona)}</span><span>${esc(nome)}</span><small>${pagina.count}</small>
      </button>`;
    })
    .join("")}</nav>`;
}

/* La scena della stanza: accendi tutto, spegni tutto.
 *
 * «Tutto» qui vuol dire la luce. Non il condizionatore e non la tapparella:
 * quelli hanno un verso loro — freddo o caldo, su o giu' — e decidere al posto
 * di chi guarda quale sia «acceso» sarebbe inventare un significato. La riga
 * sotto dice quante luci tocchera', cosi' non e' un tasto al buio. */
export function sceneMarkup(pagina, states) {
  const { totale, accese } = roomSceneSummary(pagina, states);
  if (!totale) return "";
  const quante = totale === 1 ? t("1 luce", "1 light") : t(`${totale} luci`, `${totale} lights`);
  return `<section class="dm-stanze-scena" role="group" aria-label="${esc(t("Scene della stanza", "Room scenes"))}">
    <div class="dm-stanze-scena-kpi">
      <span>${esc(t("Scene", "Scenes"))}</span>
      <b>${accese}/${totale}</b>
      <small>${esc(quante)}</small>
    </div>
    <div class="dm-stanze-scena-btns">
      <button type="button" data-dm-stanza-scena="on">💡 ${esc(t("Accendi tutto", "Turn everything on"))}</button>
      <span class="dm-stanze-scena-div" aria-hidden="true"></span>
      <button type="button" data-dm-stanza-scena="off">🌙 ${esc(t("Spegni tutto", "Turn everything off"))}</button>
    </div>
  </section>`;
}

/* Il clima della stanza non e' un dispositivo: sono i suoi due sensori, che
 * nella configurazione stanno sulla riga della stanza stessa. Per questo la
 * card sta qui e non fra le voci: quelle sono cose dentro la stanza, questa e'
 * la stanza. */
export function readingMarkup(pagina, states, { daLa = 0 } = {}) {
  /* Una stanza puo' avere piu' di una coppia di sensori.
   *
   * La scheda Temperature lo permette da tempo — «la stessa stanza puo' essere
   * selezionata piu' volte», con un nome per ognuna: il comodino, il termostato
   * a muro, la sonda della veranda. Qui pero' si leggevano solo le due caselle
   * scritte sulla riga della stanza, cioe' la prima coppia: chi ne aveva tre ne
   * vedeva una, e le altre due sembravano non essere mai state configurate.
   *
   * Le associazioni le sa gia' chi le scrive, e si chiedono a lui. */
  const associazioni = temperatureEntries(pagina).filter((voce) => voce.temp || voce.hum);
  if (associazioni.length <= daLa) return "";
  const leggi = (entity, coda) => letturaScritta(states?.[entity]?.state, coda);
  const misura = (entity, etichetta, coda) =>
    entity
      ? `<div><span>${esc(etichetta)}</span><b data-dm-stanza-lettura="${esc(entity)}" data-dm-stanza-coda="${esc(coda)}">${esc(leggi(entity, coda))}</b></div>`
      : "";
  /* `daLa` salta le prime: nella vista a tessere la prima sonda la dice la
   * testata della stanza, e qui restano le altre, col loro nome. */
  return associazioni
    .slice(daLa)
    .map((voce) => {
      /* Col nome suo se ce l'ha: con tre righe uguali non si saprebbe quale
       * sonda sta dicendo cosa.
       *
       * Ma con UNA sonda sola non c'e' niente da distinguere, e quel nome non
       * e' scelto: lo riempie Home Assistant col nome del dispositivo, che e'
       * quello che gli ha dato chi l'ha abbinato — e nel Salone di questa casa
       * si legge «Salown». La card parla della stanza; quando la stanza ha una
       * sonda sola, porta il nome della stanza, che quello lo ha scritto chi
       * usa la plancia. Da due in su tornano i nomi delle sonde, perche' li'
       * servono davvero. */
      const titolo =
        associazioni.length > 1 ? clean(voce.name) || clean(pagina.name) : clean(pagina.name) || clean(voce.name);
      return `<article class="dm-stanze-card dm-stanze-clima">
    <div class="dm-stanze-card-row">
      <span class="dm-stanze-orb">🌡️</span>
      <span class="dm-stanze-title"><b>${esc(titolo)}</b><s>${esc(t("Sensori della stanza", "Room sensors"))}</s></span>
    </div>
    <div class="dm-stanze-readings">
      ${misura(voce.temp, t("Temperatura", "Temperature"), "°")}
      ${misura(voce.hum, t("Umidità", "Humidity"), "%")}
    </div>
  </article>`;
    })
    .join("");
}

/* Una voce che non e' una luce: nome, stato, e il verso per la sua pagina.
 *
 * Non si comanda da qui. Comandare un condizionatore vuol dire scegliere modo e
 * gradi, comandare una tapparella vuol dire una percentuale: rifarli qui
 * sarebbe rifare due sezioni, e tenerne aggiornate due copie. Il tocco porta
 * dove quella cosa si comanda davvero. */
/* Cosa si accende e si spegne con un tocco, e con quale comando.
 *
 * Una luce, una presa, un ventilatore e un interruttore finto di Home Assistant
 * si comandano tutti allo stesso modo. Il clima e le tapparelle no — hanno modi
 * e posizioni — e per quelli il tocco porta ancora nella sezione, che e' il
 * posto dove si comandano per intero. */
const DOMINI_CHE_SI_TOCCANO = Object.freeze(["light", "switch", "fan", "input_boolean"]);

function siPuoAccendere(entity) {
  /* Il dominio dice che l'entita' SAPREBBE accendersi, non che si POSSA
   * comandare: la riga della stanza costruiva la chiamata a mano, senza
   * passare da `lightCommand`, e una presa marcata «si vede ma non si
   * comanda» si accendeva davvero da qui. Il divieto vale in ogni pagina. */
  return DOMINI_CHE_SI_TOCCANO.includes(clean(entity).split(".")[0]) && siComanda(entity);
}

function accesa(entity, states) {
  return clean(states?.[entity]?.state).toLowerCase() === "on";
}

/* Quello che non si accende: si fa partire (#504).
 *
 * «Si potrebbero inserire le entità personalizzate nelle stanze tipo
 * Automazioni?» Inserirle si poteva già — la tendina della stanza sta su ogni
 * riga in cui l'entità è scritta — ma nella stanza l'automazione diventava una
 * riga che diceva «on» e portava in Home, cioè da nessuna parte utile.
 * Un'automazione, uno script, una scena, un tasto: quello che si vuole fare è
 * FARLI PARTIRE, e adesso hanno il loro tasto qui, accanto al nome.
 *
 * Il verbo non si scrive qui: lo sa `core/comandi-accanto.js`, che lo usa già
 * per i comandi accanto a un dispositivo. In particolare un'automazione si fa
 * partire con «trigger» — «turn_on» la riabilita e basta, e sarebbe un tasto
 * che spegne di nascosto un'automazione di casa invece di eseguirla. */
function siPuoAvviare(entity) {
  return genereDelComando(entity) === "tasto" && siComanda(entity);
}

/* E quello che non si accende e non si fa partire: si sceglie.
 *
 * «Dentro la stanza se metto una entita per vedere solo lo stato usando le mie
 * entita, fa uguale, se premo esce dalla finestra.» Un select — la sorgente
 * dell'ampli, il programma della lavatrice, l'attivita' del telecomando — non
 * ha una levetta e non ha un tasto: ha un elenco di voci, e quello che si
 * vuole fare e' sceglierne una.
 *
 * Il verbo e la domanda le sa gia' `core/comandi-accanto.js`, che un select lo
 * chiama «tendina» da sempre; e l'elenco lo disegna gia' il popup delle azioni
 * rapide. Qui non si inventa niente: si mette il tasto che apre quello.
 *
 * Il «si comanda» resta di qua: e' il divieto «si vede ma non si comanda», che
 * sta nel magazzino di questa casa e non nella tabella dei domini. */
function siPuoScegliere(entity) {
  return puoScegliere(entity) && siComanda(entity);
}

/* La riga di una stanza si comanda da qui, non solo da un'altra pagina.
 *
 * «Le cose che compaiono nella sezione Stanze non sono comandabili: se clicco
 * su luce non fa nulla.» Prima il tocco portava nella sezione e basta — utile
 * per il clima, inutile per una luce, che si accende e si spegne e basta. Adesso
 * quello che si accende ha il suo interruttore qui, e la scritta sotto il nome
 * dice com'e' andata; il resto della riga continua a portare nella sezione, per
 * chi vuole fare di piu'. */
/* Le aperture configurate, per entità (#275).
 *
 * «Le aperture assegnate alle stanze: quando si entra nella sezione stanze e si
 * seleziona la stanza mostra la card dell'apertura ma non permette l'apertura —
 * se si clicca ti porta nella home.» Vero: un'entità assegnata a mano finisce
 * nel blocco «Altro», e quel blocco riporta in Home, che è l'unico posto che le
 * contiene tutte. Per un comando che apre un cancello è la risposta sbagliata:
 * non si vuole andare da nessuna parte, si vuole aprire.
 *
 * La riga di un'apertura porta quindi il segno delle aperture, e da lì in poi
 * è la sezione che le disegna a occuparsene — conferma, PIN e attesa comprese.
 * Nessuno reimplementa niente: si dice solo di chi è quel tocco. */
function aperturePerEntita() {
  const per = new Map();
  try {
    for (const porta of configuredSecurityDoors()) {
      const entita = clean(porta?.entity);
      if (entita) per.set(entita, porta);
    }
  } catch (_error) {}
  return per;
}

function rowMarkup(item, blocco, states, aperture = aperturePerEntita(), sotto = "") {
  const entity = entitaVoce(item);
  const porta = aperture.get(entity);
  if (porta) {
    /* La riga si chiama come il gesto che fa davvero. Diceva «Apri» sempre,
     * ma il tocco esegue il primo gesto della porta, e su una serratura coi
     * due gesti quello e' «Sblocca»: la scritta prometteva una cosa e il dito
     * ne otteneva un'altra. */
    const parola = parolaDelGesto(azioniDellaPorta(porta, states?.[porta.entity])[0]?.gesto);
    return `<article class="dm-stanze-card dm-stanze-voce dm-stanze-apertura" data-dm-door="${esc(porta.id)}" role="button" tabindex="0">
    <div class="dm-stanze-card-row">
      <span class="dm-stanze-orb">${segnoDaDisegnare(item, blocco)}</span>
      <span class="dm-stanze-title"><b>${esc(clean(porta.name) || nomeVoce(item, states))}</b><s>${esc(
        porta.pin ? `${parola} — ${t("chiede il PIN", "asks for the PIN")}` : parola,
      )}</s></span>
      <span class="dm-stanze-vai" aria-hidden="true">${porta.pin ? "🔒" : "›"}</span>
    </div>
  </article>`;
  }
  const tocco = siPuoAccendere(entity)
    ? `<button type="button" class="dm-stanze-tocca" data-dm-stanza-tocca="${esc(entity)}" role="switch" aria-checked="${accesa(entity, states) ? "true" : "false"}" aria-label="${esc(nomeVoce(item, states))}"><span class="dm-stanze-tocca-pallino"></span></button>`
    : siPuoAvviare(entity)
      ? /* Il segno è quello che i comandi di un dispositivo portano già altrove:
         * una stella a quattro punte vuol dire «questo si fa partire», e nella
         * plancia vuol dire la stessa cosa dappertutto. */
        `<button type="button" class="dm-stanze-avvia" data-dm-stanza-avvia="${esc(entity)}" aria-label="${esc(
          t("Avvia", "Run"),
        )} ${esc(nomeVoce(item, states))}"><span aria-hidden="true">✦</span></button>`
      : siPuoScegliere(entity)
        ? /* Tre puntini in colonna: e' il segno di «c'e' un elenco», e non la
           * stella di «questo parte adesso». Due gesti diversi non possono
           * portare lo stesso disegno. */
          /* Il tasto si porta dietro nome e segno della riga: il popup e' lo
           * stesso delle Azioni rapide, e quando lo apre il tasto della Home
           * gli arriva l'azione — nome scelto, icona scelta. Da qui non gli
           * arrivava niente, e la finestra ripiegava sul nome di Home
           * Assistant e sulla sua faccia di serie: dal campo, una finestra
           * intitolata «MODUS» aperta da una riga che si chiama «prova».
           * Sono due parole gia' calcolate qui sopra: costano zero, e senza
           * di loro il popup non ha nessun modo di sapere chi lo ha aperto. */
          `<button type="button" class="dm-stanze-avvia dm-stanze-scegli" data-dm-stanza-scegli="${esc(entity)}" data-dm-stanza-nome="${esc(nomeVoce(item, states))}" data-dm-stanza-segno="${esc(segnoScelto(item))}" aria-label="${esc(
            t("Scegli", "Choose"),
          )} ${esc(nomeVoce(item, states))}"><span aria-hidden="true">⋮</span></button>`
        : blocco.tab
          ? `<span class="dm-stanze-vai" aria-hidden="true">›</span>`
          : "";
  /* Una riga che non porta da nessuna parte non si veste da tasto: niente
   * `role`, niente `tabindex`, niente chevron. Un tasto che non fa niente e'
   * peggio di nessun tasto, e con la tastiera e' anche una fermata in piu' in
   * un giro che non porta a niente. */
  const dove = blocco.tab
    ? ` data-dm-stanza-vai="${esc(blocco.tab)}" role="button" tabindex="0"`
    : "";
  return `<article class="dm-stanze-card dm-stanze-voce" data-dm-stanza-entita="${esc(entity)}"${dove}>
    <div class="dm-stanze-card-row">
      <span class="dm-stanze-orb">${segnoDaDisegnare(item, blocco)}</span>
      <span class="dm-stanze-title"><b>${esc(nomeVoce(item, states))}</b><s data-dm-stanza-stato="${esc(entity)}" data-dm-stanza-blocco="${esc(blocco.key)}">${esc(statoVoce(item, states, blocco.key))}</s></span>
      ${tocco}
    </div>
    ${sotto}
  </article>`;
}

/* I comandi veri dentro la card della stanza (#467).
 *
 * «The media player card must have media player functions, the climate card
 * must have climate control functions.» La riga della stanza diceva com'e'
 * messa una cosa e portava alla sua sezione: per una luce basta — c'e'
 * l'interruttore — e per una cassa o un condizionatore no, perche' quello che
 * si vuole fare li' e' mettere in pausa e alzare di un grado, non leggere.
 *
 * Niente comandi nuovi: sono gli stessi della pagina Musica e della finestra
 * del Clima, e i loro gestori stanno sul documento — quindi funzionano anche
 * qui senza che nessuno li riattacchi. La riga resta la riga di tutte le
 * altre: i comandi si aggiungono sotto, non al posto suo. */
function comandiDellaVoce(item, blocco, states) {
  const entity = entitaVoce(item);
  if (!entity) return "";
  if (blocco.key === "media") {
    const riga = letturaDelLettore(
      { entity, nome: nomeVoce(item, states) },
      states,
      root.resolveEntity || ((valore) => valore),
    );
    return riga.muto ? "" : comandiMediaMarkup(riga);
  }
  /* Il clima non passa piu' di qui: nella stanza c'e' la card della pagina
   * Clima (#11), che i comandi ce li ha suoi — il meno, il piu', lo
   * spegnimento e il tasto che apre i modi. Il pannello qui dentro era il modo
   * di dare comandi a una riga che comandi non ne aveva. */
  return "";
}

/* Dove si comanda davvero ogni tipo di cosa. */
const TAB_DI = Object.freeze({
  clima: "clima",
  luci: "luci",
  prese: "prese",
  coperture: "tapparelle",
  elettrodomestici: "appliances-main",
  /* Stessa storia dei lettori (#405): «se cliccato rimanda alla home della
   * dashboard». La pagina Musica ce l'hanno, ed e' li' che si comanda. */
  media: "media",
  /* Le telecamere adesso si aprono da sole, sopra la stanza (#503): questa
   * riga resta come ripiego per quando il guscio non sa aprirne una — una
   * telecamera cancellata dalla configurazione, per dire. La Sicurezza e'
   * comunque meglio della Home, che era dove si finiva prima: li' non c'e'
   * nessuna telecamera. */
  telecamere: "security",
  carichi: "energy",
  robot: "robot",
  irrigazione: "irrigazione",
  /* Un'entita' assegnata a mano non ha una pagina sua, e per un anno il tocco
   * l'ha riportata in Home. «L'unico posto che le contiene tutte» era il modo
   * gentile di dire «da nessuna parte»: chi premeva perdeva la stanza in cui
   * stava e non trovava niente in cambio, perche' in Home quella riga non c'e'.
   *
   * E' lo stesso difetto gia' corretto tre volte — le aperture (#275), i
   * lettori (#405), le telecamere (#503) — e ogni volta la cura e' stata dare
   * una destinazione vera. Qui una destinazione vera non c'e', e allora non ci
   * si va: la riga resta una riga, si legge, e quello che ha da comandare lo
   * comanda con la levetta, la stella o i puntini che ha accanto.
   *
   * Vuoto e non «home»: lo legge `blockMarkup`, e una riga senza dove non si
   * disegna nemmeno come un tasto. */
  altro: "",
});

export function blockMarkup(blocco, states) {
  if (!blocco.voci.length) return "";
  /* Un genere che la tabella non conosce non si manda in Home per ripiego:
   * si lascia senza dove, che e' la verita'. Mandare in Home chi non sa dove
   * andare e' stato per un anno il difetto piu' segnalato di questa pagina. */
  const conTab = { ...blocco, tab: TAB_DI[blocco.key] ?? "" };
  /* Il clima ha la sua card, ed e' quella della pagina Clima (#11): «la tessera
   * del clima nella stanza ha uno stile diverso da quella della pagina Clima».
   * Non una somigliante — la stessa funzione, chiamata da qui — senza la riga
   * della stanza, che dentro la stanza direbbe il nome che c'e' gia' in cima.
   *
   * Un'unita' che la configurazione del clima non conosce non ce l'ha: quella
   * resta una riga come tutte le altre, che e' la verita' su quello che sa la
   * plancia di lei. */
  if (blocco.key === "clima") {
    const aperture = aperturePerEntita();
    const carte = blocco.voci
      .map((item) => {
        const propria = laCardDelClima(entitaVoce(item), { stanza: false });
        return propria || rowMarkup(item, conTab, states, aperture);
      })
      .join("");
    return `<h2 class="dm-stanze-h"><span>${esc(nomeBlocco(blocco))}</span><span class="dm-stanze-n">${blocco.voci.length}</span></h2>
    <div class="dm-stanze-grid dm-stanze-grid-clima">${carte}</div>`;
  }
  const card =
    blocco.key === "luci" || blocco.key === "prese"
      ? blocco.voci
          .map((luce) => {
            const entity = clean(luce.entity || luce.id);
            return pageCardMarkup(
              lightView(entity, {
                name: clean(luce.name),
                state: states?.[entity],
                comandabile: siComanda(entity),
              }),
            );
          })
          .join("")
      : (() => {
          /* La mappa delle aperture si legge una volta per blocco: prima la
           * rifaceva ogni riga, e con dieci righe erano dieci letture della
           * stessa configurazione. */
          const aperture = aperturePerEntita();
          return blocco.voci
            .map((item) =>
              rowMarkup(item, conTab, states, aperture, comandiDellaVoce(item, conTab, states)),
            )
            .join("");
        })();
  return `<h2 class="dm-stanze-h"><span>${esc(nomeBlocco(blocco))}</span><span class="dm-stanze-n">${blocco.voci.length}</span></h2>
    <div class="dm-stanze-grid">${card}</div>`;
}

/* ── la tavola dei comandi (#160) ────────────────────────────────────────── */

/* «Non trovo utile questa sezione così com'è… è l'unica parte che uso ancora
 * della mia plancia vecchia.»
 *
 * La stanza aperta era un elenco diviso per tipo: si leggeva, e per comandare
 * quasi tutto bisognava andarsene. La tapparella era una riga che portava alla
 * pagina Tapparelle, il condizionatore una card larga quanto lo schermo, e la
 * temperatura della stanza stava in una card sua sotto la scena. La plancia
 * vecchia — quella che si usava ancora solo per questo — faceva il contrario:
 * una tavola di tessere, ognuna col suo comando addosso.
 *
 * La tavola non rifa' nessun comando. La luce e la presa sono la card della
 * pagina Luci, con la sua levetta e il suo cursore; il clima e' la card della
 * pagina Clima, col meno, il piu' e lo spegnimento; la tapparella ha i tre
 * tasti della pagina Tapparelle, che chiamano la stessa `cdTappCmd`; la musica
 * ha i tasti della pagina Musica. I loro gestori stanno sul documento, e il
 * lucchetto «si vede ma non si comanda» lo fanno rispettare loro, com'e' in
 * ogni altra pagina. Quello che non ha un comando suo e' la riga di sempre,
 * vestita da tessera: il tocco porta dove portava.
 *
 * Le righe non spariscono: chi le preferisce le rimette dal Config, scheda
 * Stanze. Qui sotto c'e' la tavola, e le decisioni che non chiedono un
 * documento — l'ordine, le tessere larghe, il clima della testata, la
 * posizione della tapparella — stanno in `core/la-stanza-a-tessere.js`. */

/** La vista scelta in configurazione: le tessere, se nessuno ha chiesto le righe. */
export function vistaDellaPagina() {
  return vistaDellaStanza(readJson(CHIAVE_VISTA_STANZA, VISTA_TESSERE));
}

/* Una lettura scritta come si legge (#stanze).
 *
 * «Informazioni in alto: il testo non si adatta, si attacca tutto.» La testata
 * scriveva lo stato grezzo del sensore — «24.03°», «61.77%» — e due numeri da
 * sei caratteri non stavano nelle loro colonne: si accavallavano. I gradi
 * hanno un decimale e la virgola, l'umidita' nessun decimale, come dappertutto
 * nella plancia. Un valore che non e' un numero resta com'e'. */
export function letturaScritta(grezzo, coda) {
  const valore = clean(grezzo);
  if (!valore || valore === "unknown" || valore === "unavailable") return "—";
  const numero = Number(valore);
  if (!Number.isFinite(numero)) return `${valore}${coda}`;
  return `${formatNumber(numero, coda === "%" ? 0 : 1)}${coda}`;
}

function valoreLetto(entity, coda, states) {
  return letturaScritta(states?.[entity]?.state, coda);
}

/* Le unita' del clima della stanza, per la testata. */
function entitaDelClima(pagina) {
  return ((pagina?.blocchi || []).find((blocco) => blocco.key === "clima")?.voci || [])
    .map((voce) => entitaVoce(voce))
    .filter(Boolean);
}

/* Il clima della stanza, dentro la testata: i gradi chiesti e la parola del
 * modo, la stessa della pagina Clima. Il colore lo decide il modo — azzurro
 * per il fresco, arancio per il caldo, grigio da spento — e lo dice un
 * attributo, che il giro veloce riscrive senza rifare la testata. */
function dentroAlClima(clima) {
  const gradi = clima?.obiettivo == null ? "—" : `${clima.obiettivo}°`;
  const modo = clima ? parolaDiStato(clima.modo) : t("Non disponibile", "Unavailable");
  return `<b>${esc(gradi)}</b><small>${esc(modo)}</small>`;
}

function toniDelClima(clima) {
  if (!clima?.acceso) return "spento";
  return clima.modo === "heat" ? "caldo" : "fresco";
}

/* I due tasti della scena, gli stessi della vista a righe: stesso gesto,
 * stesso gestore, stessi disegni. */
function tastiDellaScena() {
  return `<div class="dm-stanze-scena-btns">
      <button type="button" data-dm-stanza-scena="on"><span class="dm-stanze-scena-ic" aria-hidden="true">💡</span> ${esc(t("Accendi tutto", "Turn everything on"))}</button>
      <span class="dm-stanze-scena-div" aria-hidden="true"></span>
      <button type="button" data-dm-stanza-scena="off"><span class="dm-stanze-scena-ic" aria-hidden="true">🌙</span> ${esc(t("Spegni tutto", "Turn everything off"))}</button>
    </div>`;
}

/* Quante luci sono accese, detto come si dice. Una luce sola non ha un «su
 * uno»: e' accesa o spenta. */
function luciAccese(pagina, states) {
  const { totale, accese } = roomSceneSummary(pagina, states);
  if (!totale) return "";
  if (totale === 1)
    return accese ? t("la luce è accesa", "the light is on") : t("la luce è spenta", "the light is off");
  if (accese === 1) return t(`1 luce accesa su ${totale}`, `1 of ${totale} lights on`);
  return t(`${accese} luci accese su ${totale}`, `${accese} of ${totale} lights on`);
}

/**
 * La testata della stanza: chi e', dove sta, com'e' messa, e la scena.
 *
 * Tiene insieme quello che la vista a righe spargeva in tre posti — la scena
 * in cima, la card dei sensori sotto, il clima in fondo — perche' sono le tre
 * cose che si guardano entrando, e si guardano insieme. Le letture portano gli
 * stessi segni della card dei sensori (`data-dm-stanza-lettura`), cosi' il
 * giro veloce le riscrive senza sapere in che vista sta.
 */
export function testaDellaStanza(pagina, states = {}) {
  const nome = pagina.senzaStanza ? t("Senza stanza", "No room") : pagina.name;
  const sotto = [clean(pagina.floor), luciAccese(pagina, states)].filter(Boolean).join(" · ");
  const coppia = temperatureEntries(pagina).find((voce) => voce.temp || voce.hum) || null;
  const misura = (entity, etichetta, coda) =>
    entity
      ? `<div class="dm-stanze-testa-voce"><span>${esc(etichetta)}</span><b data-dm-stanza-lettura="${esc(entity)}" data-dm-stanza-coda="${esc(coda)}">${esc(valoreLetto(entity, coda, states))}</b></div>`
      : "";
  const climi = entitaDelClima(pagina);
  const clima = climi.length ? climaDellaStanza(climi, states) : null;
  const cellaDelClima = climi.length
    ? `<div class="dm-stanze-testa-voce dm-stanze-testa-clima" data-dm-stanza-clima="${esc(climi.join(" "))}" data-tono="${toniDelClima(clima)}"><span>${esc(t("Clima", "Climate"))}</span><span class="dm-stanze-testa-clima-dentro" data-dm-stanza-clima-dentro>${dentroAlClima(clima)}</span></div>`
    : "";
  const misure = `${misura(coppia?.temp, t("Temperatura", "Temperature"), "°")}${misura(coppia?.hum, t("Umidità", "Humidity"), "%")}${cellaDelClima}`;
  const scena = roomSceneSummary(pagina, states).totale
    ? `<div class="dm-stanze-scena dm-stanze-testa-scena" role="group" aria-label="${esc(t("Scene della stanza", "Room scenes"))}">${tastiDellaScena()}</div>`
    : "";
  return `<section class="dm-stanze-testa" aria-label="${esc(nome)}">
    <div class="dm-stanze-testa-su">
      <span class="dm-stanze-orb dm-stanze-testa-orb" aria-hidden="true">${esc(pagina.senzaStanza ? "📦" : roomGlyph(pagina.icon) || "🏠")}</span>
      <span class="dm-stanze-testa-nome"><b>${esc(nome)}</b>${sotto ? `<s>${esc(sotto)}</s>` : ""}</span>
    </div>
    ${misure ? `<div class="dm-stanze-testa-misure">${misure}</div>` : ""}
    ${scena}
  </section>`;
}

/* La parola di una tapparella, dalla lettura del nucleo. */
function parolaDellaCopertura(lettura) {
  switch (lettura?.stato) {
    case "aperta":
      return t("Aperta", "Open");
    case "chiusa":
      return t("Chiusa", "Closed");
    case "sale":
      return t("In apertura", "Opening");
    case "scende":
      return t("In chiusura", "Closing");
    case "socchiusa":
      return t(`Aperta al ${lettura.posizione}%`, `${lettura.posizione}% open`);
    default:
      return t("Non disponibile", "Unavailable");
  }
}

/* La tessera di una tapparella: nome, a che punto e', e i tre tasti.
 *
 * I tasti sono quelli della pagina Tapparelle — `tapp-btn`, `data-svc`,
 * `cdTappCmd(this)` — e la tessera porta `data-tapp` come la sua card: e' da
 * li' che il comando sa a chi parlare, e il rele' al posto del motore (#199) o
 * le tre coperture sulla stessa finestra li sa gia' distinguere lui. Una
 * finestra che si apre a mano non ha tasti da dare: resta la riga, che dice
 * aperta o chiusa. Il resto della tessera porta alla pagina Tapparelle, come
 * la riga di prima. */
function tesseraDellaCopertura(item, conTab, states, aperture) {
  const coperture = coverEntries(item);
  const entity = clean(coperture[0]?.entity);
  if (!entity || isWindowOnly(item) || aperture.get(entity))
    return rowMarkup(item, conTab, states, aperture);
  const girata = versoInvertito(item);
  const lettura = comeStaLaCopertura(states?.[entity], { invertita: girata });
  const nome = nomeVoce(item, states);
  const multiple = coperture.length > 1;
  const tasto = (servizio, segno, parola) =>
    `<button type="button" class="tapp-btn" data-svc="${servizio}" onclick="cdTappCmd(this)" aria-label="${esc(`${parola} ${nome}`)}">${segno}</button>`;
  return `<article class="dm-stanze-card dm-stanze-voce dm-stanze-cop" data-tapp="${esc(entity)}"${
    multiple ? ` data-dm-shutter-card data-dm-covers="${coperture.length}"` : ""
  } data-dm-stanza-entita="${esc(entity)}" data-dm-stanza-vai="${esc(conTab.tab)}" role="button" tabindex="0" data-dm-stanza-copertura="${esc(entity)}" data-dm-stanza-girata="${girata}" data-aperta="${(lettura.posizione ?? 0) > 0}">
    <div class="dm-stanze-card-row">
      <span class="dm-stanze-orb">${segnoDaDisegnare(item, conTab)}</span>
      <span class="dm-stanze-title"><b>${esc(nome)}</b><s data-dm-stanza-cop-stato>${esc(parolaDellaCopertura(lettura))}</s></span>
    </div>
    <span class="dm-stanze-cop-pos" aria-hidden="true"><i data-dm-stanza-cop-pos style="width:${lettura.posizione ?? 0}%"></i></span>
    <div class="dm-stanze-cop-tasti">
      ${tasto("open_cover", "▲", t("Apri", "Open"))}
      ${tasto("stop_cover", "■", t("Ferma", "Stop"))}
      ${tasto("close_cover", "▼", t("Chiudi", "Close"))}
    </div>
    ${multiple ? coperture.map((voce) => `<span hidden data-dm-bar="${esc(voce.entity)}"></span>`).join("") : ""}
  </article>`;
}

/* La card della luce, per una luce o per una presa. La presa porta i suoi
 * watt, gli stessi che scrive la pagina Prese (#465). */
function tesseraDellaLuce(item, states, { presa = false } = {}) {
  const entity = clean(item?.entity || item?.id);
  const vista = lightView(entity, {
    name: clean(item?.name),
    state: states?.[entity],
    comandabile: siComanda(entity),
  });
  const consumo = presa ? consumoDellaPresa(item, states) : "";
  return pageCardMarkup(consumo ? { ...vista, consumo } : vista);
}

function tesseraDellaVoce(item, conTab, states, aperture) {
  if (conTab.key === "luci") return tesseraDellaLuce(item, states);
  if (conTab.key === "prese") return tesseraDellaLuce(item, states, { presa: true });
  if (conTab.key === "coperture") return tesseraDellaCopertura(item, conTab, states, aperture);
  if (conTab.key === "clima")
    return (
      laCardDelClima(entitaVoce(item), { stanza: false }) || rowMarkup(item, conTab, states, aperture)
    );
  return rowMarkup(item, conTab, states, aperture, comandiDellaVoce(item, conTab, states));
}

/**
 * La tavola della stanza: la testata e le tessere.
 *
 * Le tessere stanno in una griglia sola — due per riga sul telefono, quattro
 * sul computer — e non piu' sotto un titolo per tipo: in una tavola il tipo lo
 * dice la tessera stessa. Il titolo resta per chi ascolta invece di guardare,
 * nascosto agli occhi e fuori dalla griglia: per lui la tavola e' ancora
 * divisa in luci, finestre, clima.
 */
export function tavolaMarkup(pagina, states = {}) {
  const aperture = aperturePerEntita();
  const tessere = blocchiDellaTavola(pagina)
    .map((blocco) => {
      const conTab = { ...blocco, tab: TAB_DI[blocco.key] ?? "" };
      const larga = tesseraLarga(blocco.key) ? " data-larga" : "";
      const caselle = blocco.voci
        .map((item) => {
          const dentro = tesseraDellaVoce(item, conTab, states, aperture);
          if (!dentro) return "";
          const watt = blocco.key === "prese" && clean(item?.power) ? ` data-dm-stanza-watt="${esc(clean(item.power))}"` : "";
          return `<div class="dm-stanze-casella" data-dm-stanza-casella="${esc(blocco.key)}"${larga}${watt}>${dentro}</div>`;
        })
        .join("");
      if (!caselle) return "";
      /* Quanto posto prende il gruppo: una colonna per tessera, due per una
       * larga. I gruppi piccoli si affiancano invece di lasciare mezza riga
       * vuota sotto il loro titolo. */
      const posti = blocco.voci.length * (larga ? 2 : 1);
      return `<section class="dm-stanze-gruppo" data-dm-stanza-gruppo="${esc(blocco.key)}" style="--dm-g4:${Math.min(posti, 4)};--dm-g2:${Math.min(posti, 2)}"><h2 class="dm-stanze-a-voce">${esc(nomeBlocco(blocco))}</h2>${caselle}</section>`;
    })
    .join("");
  /* Le sonde oltre la prima: la testata ne dice una, le altre restano card
   * col loro nome, larghe come il clima. */
  const altre = readingMarkup(pagina, states, { daLa: 1 });
  const griglia =
    tessere || altre
      ? `<div class="dm-stanze-grid dm-stanze-tavola" data-dm-stanza-vista="${VISTA_TESSERE}">${tessere}${
          altre
            ? `<section class="dm-stanze-gruppo" data-dm-stanza-gruppo="sonde" style="--dm-g4:4;--dm-g2:2"><h2 class="dm-stanze-a-voce">${esc(t("Sensori", "Sensors"))}</h2>${altre}</section>`
            : ""
        }</div>`
      : "";
  return `${testaDellaStanza(pagina, states)}${griglia}`;
}

/* ── il giro veloce della tavola ─────────────────────────────────────────── */

/* Quello che la tavola scrive e che cambia piu' spesso della sua forma: il
 * clima della testata, la posizione delle tapparelle, i watt delle prese. Si
 * riscrive al suo posto, come le letture dei sensori: rifare la tavola a ogni
 * watt che cambia spegnerebbe il dito posato sul cursore di una luce. */
function aggiornaLaTavola(wrap, states) {
  for (const nodo of wrap.querySelectorAll("[data-dm-stanza-clima]")) {
    const clima = climaDellaStanza(
      clean(nodo.getAttribute("data-dm-stanza-clima")).split(/\s+/),
      states,
    );
    nodo.setAttribute("data-tono", toniDelClima(clima));
    scriviSeCambia(nodo.querySelector("[data-dm-stanza-clima-dentro]"), dentroAlClima(clima));
  }
  for (const nodo of wrap.querySelectorAll("[data-dm-stanza-copertura]")) {
    const lettura = comeStaLaCopertura(states?.[nodo.getAttribute("data-dm-stanza-copertura")], {
      invertita: nodo.getAttribute("data-dm-stanza-girata") === "true",
    });
    nodo.setAttribute("data-aperta", String((lettura.posizione ?? 0) > 0));
    const parola = nodo.querySelector("[data-dm-stanza-cop-stato]");
    const testo = parolaDellaCopertura(lettura);
    if (parola && parola.textContent !== testo) parola.textContent = testo;
    nodo.querySelector("[data-dm-stanza-cop-pos]")?.style?.setProperty("width", `${lettura.posizione ?? 0}%`);
  }
  for (const nodo of wrap.querySelectorAll("[data-dm-stanza-watt]")) {
    const consumo = consumoDellaPresa({ power: nodo.getAttribute("data-dm-stanza-watt") }, states);
    const pastiglia = nodo.querySelector('.dm-lucip-badge[data-kind="consumo"]');
    if (consumo && pastiglia) scriviSeCambia(pastiglia, `⚡ ${esc(consumo)}`);
  }
}

/* ── la scelta della vista, nel Config (#160) ───────────────────────────── */

/* Le righe restano, per chi le preferisce: la scelta sta nella scheda Stanze
 * del Config, sotto i piani, ed e' della casa — viaggia con la configurazione,
 * come tutte le altre scelte di come si presenta la plancia. */
const ID_SCELTA_DELLA_VISTA = "dm-stanze-vista";

export function sceltaDellaVistaMarkup(vista = VISTA_TESSERE) {
  const scelta = vistaDellaStanza(vista);
  const tasto = (valore, nome, spiega) =>
    `<button type="button" role="radio" aria-checked="${scelta === valore}" data-dm-stanze-vista-scegli="${valore}"><b>${esc(nome)}</b><small>${esc(spiega)}</small></button>`;
  return `<div class="dm-stanze-vista-testa">
      <b>${esc(t("Vista della stanza", "Room view"))}</b>
      <small>${esc(t("Come si presenta una stanza aperta nella pagina Stanze.", "How an open room looks on the Rooms page."))}</small>
    </div>
    <div class="dm-stanze-vista-scelta" role="radiogroup" aria-label="${esc(t("Vista della stanza", "Room view"))}">
      ${tasto(VISTA_TESSERE, t("Tessere", "Tiles"), t("Ogni cosa col suo comando, in una griglia", "Everything with its own control, in a grid"))}
      ${tasto(VISTA_RIGHE, t("Righe", "Rows"), t("L'elenco diviso per tipo, come prima", "The list split by type, as before"))}
    </div>`;
}

function disegnaLaSceltaDellaVista() {
  const corpo = doc?.getElementById("ed-body");
  /* Solo nella scheda Stanze: il corpo e' lo stesso per tutte le linguette, e
   * la scheda si riconosce dalla casella del nome di una stanza nuova. */
  if (!corpo || !corpo.querySelector("#ed-room-name")) return false;
  let pannello = doc.getElementById(ID_SCELTA_DELLA_VISTA);
  if (!pannello) {
    pannello = doc.createElement("div");
    pannello.id = ID_SCELTA_DELLA_VISTA;
    pannello.className = "dm-stanze-vista";
  }
  scriviSeCambia(pannello, sceltaDellaVistaMarkup(vistaDellaPagina()));
  /* Dopo il pannello dei piani, se c'e': il piano e' il contenitore e si
   * costruisce per primo; come si guarda una stanza viene dopo. */
  const dopo = doc.getElementById("dm-piani-pannello") || corpo.querySelector(".ed-intro");
  if (dopo) {
    if (dopo.nextElementSibling !== pannello) dopo.after(pannello);
  } else if (!pannello.isConnected) corpo.prepend(pannello);
  return true;
}

function alToccoDellaVista(evento) {
  const tasto = evento.target?.closest?.("[data-dm-stanze-vista-scegli]");
  if (!tasto || !tasto.closest(`#${ID_SCELTA_DELLA_VISTA}`)) return;
  evento.preventDefault();
  writeJsonIfChanged(
    CHIAVE_VISTA_STANZA,
    vistaDellaStanza(tasto.getAttribute("data-dm-stanze-vista-scegli")),
  );
  root.navigator?.vibrate?.(8);
  disegnaLaSceltaDellaVista();
  state.signature = "";
  schedule();
}

/* ── l'indice: le stanze, un piano alla volta (#17) ──────────────────────── */

/* «Rooms must be displayed in groups based on the selected floor, with the
 * room icon and name centered. Small icons should appear on the card to
 * indicate the status or count of lights, climate control, power outlets,
 * alerts, doors, windows, and temperature.»
 *
 * La pagina Stanze si apriva su UNA stanza, con la fila delle linguette in
 * cima. Con cinque stanze funziona; con venti — ed e' il caso che teneva
 * aperta anche la #12, «via il limite di 8 stanze» — la fila diventa uno
 * scorrimento orizzontale in cui si cerca il nome. Adesso la pagina si apre
 * sull'elenco, diviso per piano, e la stanza si apre toccandola.
 *
 * Le pastiglie sulla tessera non sono dati nuovi: e' tutta roba che la pagina
 * sa gia' per ogni stanza, e che prima si poteva leggere solo entrandoci. Qui
 * e' disegno; quali pastiglie merita una stanza lo dice il nucleo. */

/* I piani della casa nell'ordine in cui stanno, quando il guscio lo sa. */
function iPiani() {
  const salvati = readJson(CHIAVE_PIANI, []);
  const dichiarati = Array.isArray(salvati) ? salvati.map(clean).filter(Boolean) : [];
  if (dichiarati.length) return dichiarati;
  /* Chi non ha mai aperto il pannello dei piani non ha niente salvato: il
   * guscio sa comunque quali piani portano addosso le stanze. */
  try {
    const nomi = root.cdFloorNames?.();
    return Array.isArray(nomi) ? nomi.map(clean).filter(Boolean) : [];
  } catch (_error) {
    return [];
  }
}

/* Il segno scelto per ogni piano. Il posto dove tenerlo c'e' da sempre; fino
 * al pannello dei piani nessuna casella lo riempiva, e tutti i titoli
 * portavano la stessa casetta — tre piani con la stessa faccia non aiutano a
 * capire a che piano si sta guardando. */
function iSegniDeiPiani() {
  const mappa = readJson(CHIAVE_SEGNI_DEI_PIANI, {});
  return mappa && typeof mappa === "object" && !Array.isArray(mappa) ? mappa : {};
}

const statoDi = (entity, states) => clean(states?.[clean(entity)]?.state);

const SI_COMANDA_ACCESO = /^(on|playing|cleaning)$/i;
const CLIMA_ACCESO = /^(heat|cool|auto|dry|fan_only|heat_cool)$/i;

/* Un clima acceso, per la stanza: con la presa e la soglia lo dicono i watt
 * (#490) — acceso dal telecomando, per Home Assistant resta «off» —,
 * altrimenti il modo in cui sta. */
const climaAcceso = (entity, stato, states) =>
  climaAccesoDaiWatt(entity, states) ?? CLIMA_ACCESO.test(stato);

/* Quante cose di un blocco sono accese adesso. */
function acceseNelBlocco(pagina, chiave, states, prova) {
  const blocco = (pagina?.blocchi || []).find((voce) => voce.key === chiave);
  if (!blocco) return 0;
  let quante = 0;
  for (const voce of blocco.voci) {
    const entity = entitaVoce(voce);
    if (entity && prova(statoDi(entity, states), entity)) quante += 1;
  }
  return quante;
}

/* Porta o finestra, per ogni contatto che i Varchi conoscono (#162): la
 * stessa risposta che da' la fascia sotto il meteo. Si fa una volta per giro,
 * non una per stanza. */
function tipiDeiVarchi(states) {
  const righeDelleFinestre = root.getTapparelle?.() || readJson("cd_tapparelle", []);
  const tipi = new Map();
  try {
    for (const riga of varchiDiCasa(
      states,
      varchiConLeFinestre(readJson(CHIAVE_VARCHI, {}), righeDelleFinestre),
      insiemeInvertiti(readJson(CHIAVE_VERSI, [])),
      (entity) => entity,
      new Set(contattiDichiaratiNelleFinestre(righeDelleFinestre)),
    ))
      tipi.set(riga.entity, riga.tipo);
  } catch (_error) {}
  return tipi;
}

/* Le finestre e le porte aperte di una stanza (#162).
 *
 * «“Finestre aperte” in realtà conta le tapparelle/covers aperti» e «non
 * includere mai le entità lock.*». Le pastiglie delle stanze facevano lo
 * stesso conto della fascia sotto il meteo, con gli stessi due difetti: la
 * voce delle Finestre si leggeva dalla sua prima entita' — la tapparella,
 * quando c'e', e il contatto dell'anta restava fuori — e le porte erano quelle
 * della sezione Apri porte, serrature sbloccate comprese.
 *
 * Adesso contano i soli contatti, porta o finestra come lo dicono i Varchi.
 * Un contatto scritto nella casella dell'anta e' una finestra; uno che la
 * stanza ha per assegnazione conta se e' un varco. Lo stesso contatto una
 * volta sola.
 *
 * Le tapparelle su non hanno una pastiglia loro: una stanza con la luce del
 * giorno dentro non e' una notizia («sei tapparelle tirate su sono una casa
 * normale», #442), e nella tessera la parola della pastiglia non si vede —
 * due finestrelle uguali con due numeri diversi non si leggerebbero. Chi
 * entra nella stanza le trova nel loro blocco, e la fascia sotto il meteo le
 * conta nella sua pastiglia. */
function apertiNellaStanza(pagina, states, girati, tipi) {
  const conti = { finestre: 0, porte: 0 };
  const visti = new Set();
  const contatto = (valore, dellAnta) => {
    const entity = clean(valore);
    if (!eUnContatto(entity) || visti.has(entity)) return;
    const stato = states?.[entity];
    const suo = tipi.get(entity);
    /* Un contatto che non e' un varco — un pulsante, un rilevatore di
     * presenza — nel conto delle porte non c'entra. */
    if (!suo && !dellAnta && !eUnVarco(entity, stato)) return;
    visti.add(entity);
    if (apertaSecondoVerso(windowOpenFromState(stato?.state), girati.has(entity)) !== true)
      return;
    const tipo =
      suo ||
      (dellAnta
        ? "finestra"
        : tipoDelVarco({ entity, classe: clean(stato?.attributes?.device_class) || "door" }));
    conti[tipo === "finestra" ? "finestre" : "porte"] += 1;
  };
  for (const blocco of pagina?.blocchi || [])
    for (const voce of blocco.voci || []) {
      if (blocco.key !== "coperture") {
        contatto(entitaVoce(voce), false);
        continue;
      }
      /* Un contatto scritto nella casella della tapparella e' un'anta senza
       * motore: e' una finestra, e si conta come le altre. */
      for (const { entity } of coverEntries(voce)) contatto(entity, true);
      contatto(contactEntity(voce), true);
      contatto(inferriataEntity(voce), true);
    }
  return conti;
}

/* Cosa non risponde, in questa stanza. E' lo stesso «non risponde» della
 * tessera di casa (#33) — solo `unavailable`, non `unknown` — perche' due idee
 * di «offline» nella stessa plancia divergono al primo caso strano. */
function muteNellaStanza(pagina, states) {
  let quante = 0;
  for (const blocco of pagina?.blocchi || [])
    for (const voce of blocco.voci) {
      const entity = entitaVoce(voce);
      if (entity && nonRisponde(statoDi(entity, states))) quante += 1;
    }
  return quante;
}

/* I gradi della stanza: la prima sonda configurata, che e' quella che la
 * stanza porta sulla sua riga. Le altre stanno nella stanza aperta, dove c'e'
 * lo spazio per dire quale sonda e'. */
function gradiDellaStanza(pagina, states) {
  const prima = temperatureEntries(pagina).find((voce) => clean(voce.temp));
  const valore = Number.parseFloat(statoDi(prima?.temp, states).replace(",", "."));
  return Number.isFinite(valore) ? valore : null;
}

/* L'umidita' della stanza: la sonda che la porta per prima, come i gradi. */
function umiditaDellaStanza(pagina, states) {
  const prima = temperatureEntries(pagina).find((voce) => clean(voce.hum));
  const valore = Number.parseFloat(statoDi(prima?.hum, states).replace(",", "."));
  return Number.isFinite(valore) ? valore : null;
}

/** Quello che una stanza ha da dire da fuori, gia' contato. */
export function contiDellaStanza(pagina, states, tipi = tipiDeiVarchi(states)) {
  const girati = insiemeInvertiti(readJson(CHIAVE_VERSI, []));
  const aperti = apertiNellaStanza(pagina, states, girati, tipi);
  return {
    luci: roomSceneSummary(pagina, states).accese,
    prese: acceseNelBlocco(pagina, "prese", states, (stato) => SI_COMANDA_ACCESO.test(stato)),
    clima: acceseNelBlocco(pagina, "clima", states, (stato, entity) => climaAcceso(entity, stato, states)),
    finestre: aperti.finestre,
    porte: aperti.porte,
    mute: muteNellaStanza(pagina, states),
    gradi: gradiDellaStanza(pagina, states),
    umidita: umiditaDellaStanza(pagina, states),
  };
}

function tuttiIConti(pagine, states) {
  const tipi = tipiDeiVarchi(states);
  const conti = {};
  for (const pagina of pagine) conti[pagina.id] = contiDellaStanza(pagina, states, tipi);
  return conti;
}

/* La parola di una pastiglia, per chi ascolta invece di guardare. Il numero da
 * solo non dice di cosa: «3» sotto una lampadina si capisce con gli occhi e
 * non con le orecchie. */
function paroleDellaPastiglia(pastiglia) {
  const uno = pastiglia.conto === 1;
  if (pastiglia.chiave === "gradi") return t("temperatura", "temperature");
  if (pastiglia.chiave === "luci")
    return uno ? t("luce accesa", "light on") : t("luci accese", "lights on");
  if (pastiglia.chiave === "prese")
    return uno ? t("presa accesa", "socket on") : t("prese accese", "sockets on");
  if (pastiglia.chiave === "clima")
    return uno ? t("unità accesa", "unit on") : t("unità accese", "units on");
  if (pastiglia.chiave === "finestre")
    return uno ? t("finestra aperta", "window open") : t("finestre aperte", "windows open");
  if (pastiglia.chiave === "porte")
    return uno ? t("porta aperta", "door open") : t("porte aperte", "doors open");
  return uno ? t("non risponde", "not answering") : t("non rispondono", "not answering");
}

/* La parola corta che si legge sul bollino: «2 luci», «1 finestra aperta».
 * Quella intera resta nel titolo e per chi ascolta. */
function parolaBreve(pastiglia) {
  const uno = pastiglia.conto === 1;
  if (pastiglia.chiave === "luci") return uno ? t("luce", "light") : t("luci", "lights");
  if (pastiglia.chiave === "prese") return uno ? t("presa", "socket") : t("prese", "sockets");
  if (pastiglia.chiave === "clima") return t("clima", "climate");
  return paroleDellaPastiglia(pastiglia);
}

function pastigliaMarkup(pastiglia) {
  const testo =
    pastiglia.chiave === "gradi"
      ? `${Math.round(pastiglia.valore)}°`
      : String(pastiglia.conto);
  const parola = paroleDellaPastiglia(pastiglia);
  const dentro = `<i aria-hidden="true">${esc(pastiglia.icona)}</i><b>${esc(testo)}</b><span class="dm-stanze-pill-voce">${esc(parolaBreve(pastiglia))}</span>`;
  const comuni = `class="dm-stanze-pill" data-dm-stanza-pill="${esc(pastiglia.chiave)}"
      data-dm-comanda="${esc(pastiglia.comanda)}"`;
  /* Quella che comanda e' un tasto vero (#17, parte 3): con la tastiera ci si
   * arriva, e chi ascolta sente che e' una cosa che si preme. Le altre sono
   * scritte, e il tocco scivola sulla tessera, che porta dentro. */
  if (pastiglia.comanda !== "spegni")
    return `<span ${comuni} title="${esc(`${testo} ${parola}`)}">${dentro}</span>`;
  return `<button type="button" ${comuni} data-dm-stanza-spegni="${esc(pastiglia.chiave)}"
      title="${esc(`${testo} ${parola}`)}" aria-label="${esc(
        `${t("Spegni", "Turn off")} · ${testo} ${parola}`,
      )}">${dentro}</button>`;
}

/* ── la domanda e l'annulla, sulla tessera ───────────────────────────────── */

/* Cosa si spegne, a parole, per la frase della domanda: «2 luci», «1 presa»,
 * «il clima». La usano la tessera di questa pagina e la card della stanza in
 * Home, perche' la stessa domanda con due parole diverse sarebbero due
 * domande.
 *
 * Il clima non si conta: dentro ci stanno il condizionatore e il termostato
 * dei termosifoni, e «2 condizionatori» per un condizionatore e una caldaia
 * direbbe una cosa falsa. «Il clima» e' giusto per tutti e due, e il numero lo
 * porta gia' il tasto che si e' toccato. */
export function cosaSiSpegneAParole(chiave, quante) {
  const uno = quante === 1;
  if (chiave === "clima") return t("il clima", "Climate");
  if (chiave === "prese") return `${quante} ${uno ? t("presa", "socket") : t("prese", "sockets")}`;
  return `${quante} ${uno ? t("luce", "light") : t("luci", "lights")}`;
}

/* La parola di dopo, accanto ad «Annulla»: «Spente» per le luci e le prese,
 * «Spento» per il clima. Una parola sola per tutti e tre scriveva «Spente»
 * anche sotto un condizionatore. */
export function parolaDelFatto(chiave, quante) {
  if (chiave === "clima") return t("Spento", "Off");
  return quante === 1 ? t("Spenta", "Off") : t("Spente", "Turned off");
}

/* Se la domanda o l'annulla sono ancora in tempo. */
export function vivo(momento) {
  return Boolean(momento) && Number(momento.fino) > Date.now();
}

/* Il velo nero sulla tessera: la domanda, oppure l'annulla dopo il fatto.
 *
 * Uno solo alla volta, e sempre lo stesso posto: due riquadri che si
 * contendono la stessa tessera sarebbero due cose da leggere nello stesso
 * punto. */
function veloDellaTessera(pagina, conti) {
  const chiesta = state.chiesta;
  if (vivo(chiesta) && chiesta.stanza === pagina.id) {
    const quante = Math.max(1, Number(conti?.[chiesta.chiave]) || 0);
    const frase = `${t("Spengo", "Turn off")} ${cosaSiSpegneAParole(chiesta.chiave, quante)}?`;
    return `<div class="dm-stanze-velo" data-dm-stanza-velo="chiesta">
        <span>${esc(frase)}</span>
        <button type="button" data-dm-stanza-conferma="${esc(chiesta.chiave)}">${esc(
          t("Spegni", "Turn off"),
        )}</button>
      </div>`;
  }
  const annulla = state.annulla;
  if (vivo(annulla) && annulla.stanza === pagina.id)
    return `<div class="dm-stanze-velo" data-dm-stanza-velo="annulla">
        <span>${esc(parolaDelFatto(annulla.chiave, annulla.entita?.length || 0))}</span>
        <button type="button" data-dm-stanza-annulla>${esc(t("Annulla", "Undo"))}</button>
      </div>`;
  return "";
}

/* La tessera di una stanza, nell'elenco (2.0).
 *
 * «Non mi piace cosi' come e'»: un disegno grande al centro e una fila di
 * bollini con un numero, che andavano letti uno per uno. Adesso la tessera si
 * legge come una frase: il nome e i gradi in alto, grandi, l'umidita' sotto il
 * nome, e in basso, a parole, quello che c'e' di acceso o di aperto — «2 luci
 * accese», «1 finestra aperta». Le parole sono gli stessi tasti di prima: le
 * luci, le prese e il clima si spengono da qui, con la domanda e l'annulla.
 * Una stanza dove non succede niente lo dice, «Tutto spento», ed e' quieta;
 * quella con qualcosa acceso si accende anche lei, appena. */
function tesseraDellaStanza(pagina, conti) {
  const nome = pagina.senzaStanza ? t("Senza stanza", "No room") : pagina.name;
  const icona = pagina.senzaStanza ? "📦" : roomGlyph(pagina.icon) || "🏠";
  const tutte = pastiglieDellaStanza(conti);
  const gradi = tutte.find((pastiglia) => pastiglia.chiave === "gradi");
  const fatti = tutte.filter((pastiglia) => pastiglia.chiave !== "gradi");
  const accesa = fatti.some((pastiglia) => pastiglia.comanda === "spegni");
  const avviso = fatti.some((pastiglia) => pastiglia.comanda !== "spegni");
  const umidita = Number.isFinite(conti?.umidita) ? conti.umidita : null;
  const quante = Number(pagina.count) || 0;
  const sotto = pagina.senzaStanza
    ? quante
      ? `${quante} ${quante === 1 ? t("cosa da assegnare", "item to assign") : t("cose da assegnare", "items to assign")}`
      : ""
    : umidita === null
      ? ""
      : `${t("Umidità", "Humidity")} ${letturaScritta(String(umidita), "%")}`;
  const giu = fatti.length
    ? `<span class="dm-stanze-pills">${fatti.map(pastigliaMarkup).join("")}</span>`
    : `<span class="dm-stanze-quiete">${esc(pagina.senzaStanza ? t("Tocca per vederle", "Tap to see them") : t("Tutto spento", "All off"))}</span>`;
  return `<article class="dm-stanze-tessera" data-dm-stanza="${esc(pagina.id)}" data-dm-accesa="${accesa}" data-dm-avviso="${avviso}"${pagina.senzaStanza ? " data-dm-senza" : ""} role="button" tabindex="0"
      aria-label="${esc(nome)}">
      <span class="dm-stanze-tessera-su">
        <span class="dm-stanze-tessera-ic" aria-hidden="true">${esc(icona)}</span>
        <span class="dm-stanze-tessera-chi">
          <strong class="dm-stanze-tessera-nome">${esc(nome)}</strong>
          ${sotto ? `<small class="dm-stanze-tessera-sotto">${esc(sotto)}</small>` : ""}
        </span>
        ${gradi ? `<span class="dm-stanze-tessera-gradi" data-dm-stanza-gradi>${esc(letturaScritta(String(gradi.valore), "°"))}</span>` : ""}
      </span>
      <span class="dm-stanze-tessera-giu">${giu}</span>
      ${veloDellaTessera(pagina, conti)}
    </article>`;
}

function gruppoMarkup(gruppo, conti, segni = {}) {
  const accese = acceseNelPiano(gruppo, conti);
  /* Zero non si scrive: «tutto spento» e' la stessa cosa detta bene, ed e' la
   * risposta che uno cerca guardando le scale. */
  const riassunto = accese
    ? `${accese} ${accese === 1 ? t("accesa", "on") : t("accese", "on")}`
    : t("tutto spento", "all off");
  /* Le stanze a cui nessuno ha detto il piano si intitolano anche loro, quando
   * i piani ci sono: un gruppo muto in fondo a un elenco diviso si legge come
   * «queste stanno nel piano qui sopra», che e' il contrario di quello che
   * dice. */
  const nome = gruppo.piano || t("Senza piano", "No floor");
  /* Ogni piano col SUO segno. Le stanze che un piano non ce l'hanno non ne
   * portano nessuno: un segno inventato le farebbe sembrare un piano. */
  const segno = gruppo.piano ? `${segnoDelPiano(segni, gruppo.piano)} ` : "";
  const testa = gruppo.intitolare
    ? `<h2 class="dm-stanze-piano"><span>${esc(segno)}${esc(nome)}</span><small>${esc(riassunto)}</small></h2>`
    : "";
  return `${testa}<div class="dm-stanze-indice-griglia">${gruppo.stanze
    .map((pagina) => tesseraDellaStanza(pagina, conti[pagina.id] || {}))
    .join("")}</div>`;
}

/** L'elenco delle stanze, diviso per piano: e' la pagina quando non c'e' una stanza aperta. */
export function indiceMarkup(pagine, states = {}) {
  const conti = tuttiIConti(pagine, states);
  const gruppi = stanzePerPiano(pagine, { piani: iPiani() });
  const segni = iSegniDeiPiani();
  const quante = pagine.length === 1 ? t("una stanza", "one room") : `${pagine.length} ${t("stanze", "rooms")}`;
  const piani = gruppi.filter((gruppo) => gruppo.intitolare && gruppo.piano).length;
  const sopra = piani > 1 ? `${piani} ${t("piani", "floors")} · ${quante}` : quante;
  return `<header class="dm-stanze-indice-testa">
      <h1>${esc(t("Le stanze", "The rooms"))}</h1><small>${esc(sopra)}</small>
    </header>
    ${gruppi.map((gruppo) => gruppoMarkup(gruppo, conti, segni)).join("")}`;
}

export function roomPageMarkup(pagine, scelta, states = {}) {
  if (!pagine.length)
    return `<div class="ed-empty dm-stanze-empty">${esc(
      t("Nessuna stanza configurata.", "No rooms configured yet."),
    )}</div>`;
  /* Senza una stanza scelta si vede l'elenco (#17): e' il punto di partenza
   * della pagina, e da li' si entra. La fila delle linguette resta dentro la
   * stanza aperta, dove serve a saltare alla successiva senza tornare
   * indietro — sull'elenco direbbe due volte la stessa cosa. */
  if (!clean(scelta)) return indiceMarkup(pagine, states);
  const pagina = pickRoomPage(pagine, scelta);
  /* La tavola dei comandi (#160) e' la vista di serie; le righe restano per
   * chi le ha scelte nel Config. */
  const aTessere = vistaDellaPagina() === VISTA_TESSERE;
  const blocchi = aTessere
    ? pagina.blocchi.some((blocco) => blocco.voci.length)
      ? tavolaMarkup(pagina, states)
      : ""
    : pagina.blocchi.map((blocco) => blockMarkup(blocco, states)).join("");
  const vuota = blocchi
    ? ""
    : `<div class="dm-stanze-empty">${esc(
        t("Questa stanza non ha ancora niente.", "Nothing here yet."),
      )}</div>`;
  const indietro = `<button type="button" class="dm-stanze-indietro" data-dm-stanze-indice>
      <span aria-hidden="true">←</span> ${esc(t("Le stanze", "The rooms"))}</button>`;
  if (aTessere)
    return `${indietro}${pillsMarkup(pagine, pagina.id)}${blocchi || testaDellaStanza(pagina, states)}${vuota}`;
  return `${indietro}${pillsMarkup(pagine, pagina.id)}${sceneMarkup(pagina, states)}${readingMarkup(pagina, states)}${blocchi}${vuota}`;
}

/* ─────────────────────────────────── paint ──────────────────────────────── */

function signature(pagine, scelta, states) {
  return [
    scelta,
    /* La vista scelta nel Config: cambiarla cambia tutta la pagina. */
    vistaDellaPagina(),
    pagine
      .map((pagina) =>
        [
          pagina.id,
          pagina.name,
          pagina.count,
          /* Non solo quante cose ci sono: anche QUALI.
           *
           * Contando soltanto si perdevano i cambi che non cambiano il
           * numero — una tapparella rinominata, un'entita' sostituita, una
           * cosa spostata in un'altra stanza mentre un'altra ne prende il
           * posto: la pagina restava con il nome vecchio, e toccandolo si
           * andava sull'entita' vecchia, fino a un ricaricamento. */
          pagina.blocchi
            .map(
              (blocco) =>
                `${blocco.key}:${blocco.voci
                  .map((voce) => `${clean(voce?.id || voce?.entity || voce?.name)}`)
                  .join("+")}`,
            )
            .join(","),
        ].join("~"),
      )
      .join("|"),
    lightsSignature(
      roomSceneEntities(pickRoomPage(pagine, scelta)).map((entity) =>
        lightView(entity, { state: states?.[entity], comandabile: siComanda(entity) }),
      ),
    ),
    /* Sull'elenco cambia tutto quello che le pastiglie dicono, e non e' niente
     * di quello che sta qui sopra: una luce spenta in un'altra stanza non
     * cambia ne' il conto delle cose ne' le luci della stanza aperta, ma
     * cambia la sua tessera. Si prende l'impronta dei conti, e solo quando
     * l'elenco e' davvero quello che si vede. */
    clean(scelta) ? "" : JSON.stringify(tuttiIConti(pagine, states)),
    /* E il velo aperto su una tessera: la domanda e l'annulla nascono e
     * muoiono senza che cambi nessuno stato della casa. */
    [state.chiesta?.stanza, state.chiesta?.chiave, state.annulla?.stanza, state.annulla?.chiave]
      .map((voce) => voce || "")
      .join("~"),
  ].join("§");
}

export function renderRoomsPage() {
  return paint();
}

function paint() {
  const wrap = doc?.getElementById("stanze-wrap");
  if (!wrap) return;
  /* Questo giro costruisce il modello di ogni stanza, legge gli stati della
   * casa e ne prende l'impronta: con la pagina chiusa e' tutto lavoro per una
   * pagina che nessuno ha davanti, e passava a ogni mazzetto di stati. Al
   * ritorno sulla linguetta si ridipinge (vedi `quandoSiCambiaPagina`). */
  if (!paginaVisibile(ROOMS_PAGE_ID)) return;
  const pagine = roomPages();
  const states = allStates();
  /* La stanza scelta resta scelta solo finche' esiste: una stanza cancellata
   * riporta all'elenco, che e' la verita' su dov'e' finita. Qui prima si
   * prendeva la prima della lista — era l'unico modo di avere una pagina —
   * e adesso l'elenco c'e' (#17). */
  if (state.room && !pagine.some((pagina) => pagina.id === state.room)) state.room = "";
  const firma = signature(pagine, state.room, states);
  if (firma !== state.signature) {
    state.signature = firma;
    wrap.innerHTML = roomPageMarkup(pagine, state.room, states);
    /* Le card del clima nascono spente: il disegno porta i trattini, i numeri
     * li mette chi dipinge. E' lo stesso mestiere e lo stesso codice della
     * pagina Clima (#11), chiamato sul pezzo di documento che questa passata ha
     * appena scritto. */
    dipingiLeCardDelClima(wrap);
    return;
  }
  /* Struttura uguale: si riscrivono solo i valori. Rifare l'HTML a ogni giro
   * spegnerebbe il dito posato su un cursore e farebbe ripartire ogni
   * animazione da capo. */
  for (const node of wrap.querySelectorAll("[data-dm-stanza-lettura]")) {
    const entity = node.getAttribute("data-dm-stanza-lettura");
    const valore = clean(states?.[entity]?.state);
    /* L'unita' la porta la riga che l'ha disegnata. Prima si deduceva
     * confrontando l'entita' con l'umidita' della stanza: con piu' coppie di
     * sensori quel confronto sbagliava tutte le righe tranne la prima, e le
     * umidita' delle altre uscivano in gradi. */
    const coda = node.getAttribute("data-dm-stanza-coda") || "°";
    const testo = letturaScritta(valore, coda);
    if (node.textContent !== testo) node.textContent = testo;
  }
  for (const node of wrap.querySelectorAll("[data-dm-stanza-stato]")) {
    const testo = statoVoce(
      { entity: node.getAttribute("data-dm-stanza-stato") },
      states,
      node.getAttribute("data-dm-stanza-blocco") || "",
    );
    if (node.textContent !== testo) node.textContent = testo;
  }
  /* E i gradi delle card del clima, che non sono un `textContent` ma una barra,
   * una legenda e un colore: li rimette chi li sa mettere. */
  dipingiLeCardDelClima(wrap);
  aggiornaLaTavola(wrap, states);
}

function repaint() {
  state.frame = 0;
  ensureRoomsPage();
  teachNavVisibility();
  ensureRoomsTab();
  paint();
}

function schedule() {
  if (state.frame) return;
  state.frame = root.requestAnimationFrame?.(repaint) || root.setTimeout?.(repaint, 0) || 0;
}

/* ─────────────────────────────────── ascolto ────────────────────────────── */

/* ── spegnere una stanza da fuori (#17, parte 3) ─────────────────────────── */

/* Cosa si spegne, in quella stanza, premendo quella pastiglia. Le luci le
 * conta gia' la scena della stanza — e' la stessa domanda — le prese sono
 * quelle del loro blocco che rispondono e sono accese, e il clima quello che
 * sta scaldando, raffrescando o deumidificando: la stessa parola con cui la
 * pastiglia lo conta, cosi' il numero sul tasto e' quello che si spegne.
 *
 * La usa anche la card della stanza in Home: e' lei a dire quanti ne spegne
 * ogni suo tasto, e un numero diverso da quello che si spegne sarebbe una
 * promessa non mantenuta. */
export function cosaSiSpegne(pagina, chiave, states) {
  if (chiave === "luci")
    return roomSceneEntities(pagina).filter((entity) => {
      /* Il lucchetto vale anche qui. Il comando di una luce chiusa se lo
       * rifiuta gia' `lightCommand`, ma la luce restava nel conto: la domanda
       * diceva «Spengo 2 luci?» e se ne spegneva una. */
      if (!siComanda(entity)) return false;
      const vista = lightView(entity, { state: states[entity], comandabile: true });
      return vista.on && vista.available;
    });
  const acceso =
    chiave === "clima"
      ? (entity) => climaAcceso(entity, statoDi(entity, states), states)
      : (entity) => SI_COMANDA_ACCESO.test(statoDi(entity, states));
  const blocco = (pagina?.blocchi || []).find((voce) => voce.key === chiave);
  return (blocco?.voci || [])
    .map((voce) => entitaVoce(voce))
    .filter((entity) => entity && siComanda(entity) && acceso(entity));
}

/* Accende o spegne un elenco di entita', ognuna col comando che la sua specie
 * capisce: una luce si spegne con `light.turn_off`, una presa con quello del
 * suo dominio. Il lucchetto l'hanno gia' tolto di mezzo i due filtri sopra.
 *
 * Il clima si rimette com'era, non «acceso». `climate.turn_on` accende nel
 * modo che sceglie l'integrazione — spesso l'ultimo, a volte il primo
 * dell'elenco — e un condizionatore spento mentre raffrescava tornerebbe a
 * scaldare. Il modo di prima e' lo stato che aveva quando l'abbiamo spento,
 * `prima` lo porta, e si rimette quello. */
function commuta(entita, acceso, states, prima = {}) {
  for (const entity of entita) {
    if (entity.startsWith("light.")) {
      const vista = lightView(entity, {
        state: states[entity],
        comandabile: siComanda(entity),
      });
      chiamaServizio(lightCommand(vista, { power: acceso }));
      continue;
    }
    const dominio = entity.split(".")[0];
    const modo = clean(prima?.[entity]).toLowerCase();
    if (acceso && dominio === "climate" && CLIMA_ACCESO.test(modo)) {
      chiamaServizio({
        domain: "climate",
        service: "set_hvac_mode",
        data: { entity_id: entity, hvac_mode: modo },
      });
      continue;
    }
    chiamaServizio({
      domain: dominio,
      service: acceso ? "turn_on" : "turn_off",
      data: { entity_id: entity },
    });
  }
}

/* «Spengo 3 luci?»: il tocco chiede, non fa.
 *
 * «Una tessera che finora si toccava per ENTRARE diventa una tessera con sette
 * bersagli dentro, e il tocco sbagliato spegne le luci a chi voleva solo
 * guardare.» La domanda e' la risposta a quel rischio, e costa un tocco in
 * piu' solo a chi voleva spegnere davvero.
 *
 * Le stanze si spengono da fuori in due posti: l'elenco di questa pagina e le
 * card delle stanze in Home. Ognuno ha il suo stato — una domanda aperta in
 * Home non e' una domanda aperta qui — ma chiedere, spegnere e rimettere sono
 * la stessa cosa, e stanno scritti una volta sola: due copie della stessa
 * regola diventano due regole al primo ritocco.
 *
 * `stato` porta `chiesta`, `annulla` e `sveglia`; `ridisegna` e' come quel
 * posto si ridipinge. */
export function spegnereDaFuori(stato, ridisegna) {
  /* Il timer che fa sparire la domanda o l'annulla quando scade. Uno solo: i
   * due veli non convivono, e due timer vorrebbero dire due risvegli a
   * rimuovere ognuno il velo dell'altro. */
  const fraQuanto = (quanto) => {
    root.clearTimeout?.(stato.sveglia);
    stato.sveglia = root.setTimeout?.(() => {
      stato.sveglia = 0;
      ridisegna();
    }, quanto + 40);
  };
  return {
    chiedi(stanza, chiave) {
      stato.annulla = null;
      stato.chiesta = { stanza, chiave, fino: Date.now() + QUANTO_DURA_LA_DOMANDA };
      root.navigator?.vibrate?.(8);
      fraQuanto(QUANTO_DURA_LA_DOMANDA);
      ridisegna();
    },
    /* Il no: la domanda se ne va, e non succede niente. */
    lascia() {
      stato.chiesta = null;
      root.clearTimeout?.(stato.sveglia);
      stato.sveglia = 0;
      ridisegna();
    },
    spegni(stanza, chiave) {
      const states = allStates();
      const pagina = pickRoomPage(roomPages(), stanza);
      const entita = cosaSiSpegne(pagina, chiave, states);
      /* Com'era ognuna prima del comando: al clima serve per tornare nel suo
       * modo, e alle altre non costa niente. */
      const prima = Object.fromEntries(entita.map((entity) => [entity, statoDi(entity, states)]));
      commuta(entita, false, states);
      root.navigator?.vibrate?.(15);
      stato.chiesta = null;
      /* L'annulla si ricorda COSA ha spento, non «rimetti com'era»: rimettere
       * com'era vorrebbe dire uno scatto di tutta la stanza, e in mezzo secondo
       * la casa e' gia' cambiata da sola. Queste sono le entita' che ha toccato
       * lui, e sono le sole che deve rimettere a posto. */
      stato.annulla = { stanza, chiave, entita, prima, fino: Date.now() + QUANTO_DURA_L_ANNULLA };
      fraQuanto(QUANTO_DURA_L_ANNULLA);
      ridisegna();
    },
    rimetti() {
      const annulla = stato.annulla;
      stato.annulla = null;
      root.clearTimeout?.(stato.sveglia);
      stato.sveglia = 0;
      if (annulla?.entita?.length) {
        commuta(annulla.entita, true, allStates(), annulla.prima);
        root.navigator?.vibrate?.(8);
      }
      ridisegna();
    },
  };
}

/* La domanda e l'annulla di questa pagina. */
const velo = spegnereDaFuori(state, () => {
  state.signature = "";
  schedule();
});

function runScene(on) {
  const states = allStates();
  const pagina = pickRoomPage(roomPages(), state.room);
  root.navigator?.vibrate?.(15);
  for (const entity of roomSceneEntities(pagina)) {
    const view = lightView(entity, { state: states[entity], comandabile: siComanda(entity) });
    if (view.on === on || !view.available) continue;
    chiamaServizio(lightCommand(view, { power: on }));
  }
  state.signature = "";
  schedule();
}

/* Portare nella sezione non basta: bisogna arrivare sulla cosa.
 *
 * Il tocco su una riga cambiava pagina e finiva li'. In una casa con dodici
 * condizionatori vuol dire scaricare chi guarda in cima a un elenco e lasciarlo
 * cercare quello che aveva appena toccato — «mi rimanda alla sezione clima ma
 * non all'entita', quindi cosi' non serve a niente». Detto giusto.
 *
 * Dopo il cambio di pagina si apre la cosa: il clima ha il suo popup per
 * entita', e per il resto si cerca la scheda che porta quell'entita' addosso e
 * si tocca quella. Se non si trova niente resta il comportamento di prima —
 * la sezione aperta — che e' comunque meglio di restare dov'eravamo.
 *
 * Il rinvio di un fotogramma non e' pigrizia: la pagina di destinazione si
 * disegna quando diventa attiva, e cercare la scheda un istante prima vuol dire
 * cercarla in una pagina ancora vuota. */
function apriLaVoce(entity) {
  if (!entity || !doc) return false;
  const prova = () => {
    if (typeof root.apriClimaPopup === "function" && entity.startsWith("climate.")) {
      try {
        root.apriClimaPopup(entity);
        return true;
      } catch (_errore) {}
    }
    const scheda = doc.querySelector(
      `.page.active [data-appliance-id="${CSS.escape(entity)}"],` +
        `.page.active [data-dm-lucip="${CSS.escape(entity)}"],` +
        `.page.active [data-entity="${CSS.escape(entity)}"],` +
        `.page.active [data-dm-entita="${CSS.escape(entity)}"]`,
    );
    if (!scheda) return false;
    scheda.scrollIntoView?.({ block: "center", behavior: "smooth" });
    /* «Se tocco l'icona per entrare dentro (tipo la cappa), ci entro ma me
     * l'accende pure.» Per entrare si simulava un tocco sulla scheda, e su
     * quella di un elettrodomestico il tocco e' l'interruttore: la cappa si
     * apriva e si accendeva. Adesso si apre il dettaglio con la sua funzione,
     * senza toccare niente; la luce col suo tasto «apri», non con la scheda
     * (che e' la levetta). Le altre schede, che al tocco si aprono e basta,
     * restano come sono. */
    const indice = Number(scheda.getAttribute?.("data-idx"));
    if (
      scheda.hasAttribute?.("data-appliance-id") &&
      Number.isInteger(indice) &&
      typeof root.apriApplianceDetail === "function"
    ) {
      root.apriApplianceDetail(indice);
      return true;
    }
    const apri = scheda.querySelector?.("[data-dm-lucip-open]");
    if (apri) {
      apri.click?.();
      return true;
    }
    if (scheda.hasAttribute?.("data-dm-lucip")) return true;
    scheda.click?.();
    return true;
  };
  root.requestAnimationFrame?.(() => {
    if (!prova()) root.setTimeout?.(prova, 220);
  }) || root.setTimeout?.(prova, 0);
  return true;
}

/* La telecamera di questa entita' fra quelle configurate (#503).
 *
 * Torna l'indice oltre alla riga perche' il guscio nomina le telecamere con
 * `camSlug(cam, i)`, e quell'`i` e' la posizione nella lista: senza, per una
 * telecamera senza entita' il nome verrebbe fuori diverso da quello che il
 * guscio ha scritto sulla sua scheda, e la finestra si aprirebbe vuota. */
export function telecameraDellEntita(entity, lista) {
  const cercata = clean(entity);
  if (!cercata.startsWith("camera.")) return null;
  const righe = Array.isArray(lista) ? lista : [];
  const indice = righe.findIndex(
    (riga) => clean(riga?.entity || riga?.camera_entity) === cercata,
  );
  return indice < 0 ? null : { indice, riga: righe[indice] };
}

/* Una telecamera della stanza si apre da sola (#503).
 *
 * «Se vado su stanze e c'è una telecamera e ci clicco sopra dovrebbe aprire
 * solo quella e non puntare sulla scheda dove ci sono tutte le telecamere. Se
 * poi torno indietro non torna sulla stanza dov'ero.»
 *
 * Le due metà sono la stessa cosa: portare nella Sicurezza vuol dire uscire
 * dalla stanza, e chi esce poi deve ritrovarla. La finestra della singola
 * telecamera il guscio la apre già dalla scheda Telecamere — qui non se ne
 * disegna una seconda, si chiede la sua — e una finestra sopra la stanza la
 * stanza non la fa sparire: si chiude, e si è ancora lì.
 *
 * Se il guscio non c'è, o la telecamera in configurazione non c'è, non si
 * inventa niente: torna `false` e il tocco riprende la strada di prima. */
function apriLaTelecamera(entity) {
  if (typeof root.apriCamera !== "function" || typeof root.camSlug !== "function") return false;
  let lista = [];
  try {
    lista = root.getCameras?.() || [];
  } catch (_errore) {
    return false;
  }
  const trovata = telecameraDellEntita(entity, lista);
  if (!trovata) return false;
  try {
    const nome = clean(trovata.riga?.name) || clean(entity).split(".")[1];
    root.apriCamera(root.camSlug(trovata.riga, trovata.indice), nome.toUpperCase());
    return true;
  } catch (_errore) {
    return false;
  }
}

function handleClick(event) {
  /* Il tocco su un'apertura è di chi le disegna: qui si sta soltanto in
   * disparte, come già si fa per l'interruttore dentro la riga. Senza questo
   * la riga porterebbe altrove mentre la conferma si apre. */
  if (event.target?.closest?.("[data-dm-door]")) return;
  /* Il tasto che torna all'elenco (#17). Sta prima di tutto: e' dentro la
   * stanza aperta, e da li' in poi nessun'altra regola lo riguarda. */
  if (event.target?.closest?.("[data-dm-stanze-indice]")) {
    state.room = "";
    state.signature = "";
    root.navigator?.vibrate?.(8);
    root.scrollTo?.({ top: 0, behavior: "instant" });
    schedule();
    return;
  }
  /* Le pastiglie che comandano, e i due tasti del velo (#17, parte 3). Stanno
   * PRIMA della tessera che le contiene: senza uscire qui, ogni tocco su una
   * pastiglia aprirebbe anche la stanza. */
  const spegni = event.target?.closest?.("[data-dm-stanza-spegni]");
  if (spegni) {
    event.preventDefault();
    event.stopPropagation();
    velo.chiedi(
      clean(spegni.closest("[data-dm-stanza]")?.dataset.dmStanza),
      clean(spegni.dataset.dmStanzaSpegni),
    );
    return;
  }
  const conferma = event.target?.closest?.("[data-dm-stanza-conferma]");
  if (conferma) {
    event.preventDefault();
    event.stopPropagation();
    velo.spegni(
      clean(conferma.closest("[data-dm-stanza]")?.dataset.dmStanza),
      clean(conferma.dataset.dmStanzaConferma),
    );
    return;
  }
  if (event.target?.closest?.("[data-dm-stanza-annulla]")) {
    event.preventDefault();
    event.stopPropagation();
    velo.rimetti();
    return;
  }
  /* Le altre pastiglie non comandano: il tocco scivola sulla tessera, che
   * porta dentro. E' la stessa regola detta nel nucleo — una pastiglia che a
   * volte comanda e a volte no sarebbe peggio di due disegni diversi. */
  const pillola = event.target?.closest?.("[data-dm-stanza]");
  if (pillola) {
    state.room = pillola.getAttribute("data-dm-stanza") || "";
    state.signature = "";
    root.navigator?.vibrate?.(8);
    schedule();
    return;
  }
  const scena = event.target?.closest?.("[data-dm-stanza-scena]");
  if (scena) {
    runScene(scena.getAttribute("data-dm-stanza-scena") === "on");
    return;
  }
  /* L'interruttore prima della riga: sta dentro la riga, e la riga porta
   * altrove — senza questo, accendere una luce cambiava pagina. */
  const tocca = event.target?.closest?.("[data-dm-stanza-tocca]");
  if (tocca) {
    event.preventDefault();
    event.stopPropagation();
    const entity = clean(tocca.getAttribute("data-dm-stanza-tocca"));
    if (!entity) return;
    const domain = entity.split(".")[0];
    const acceso = accesa(entity, allStates());
    root.navigator?.vibrate?.(8);
    chiamaServizio({
      domain,
      service: acceso ? "turn_off" : "turn_on",
      data: { entity_id: entity },
    });
    /* L'interruttore si muove subito, senza aspettare che Home Assistant
     * ritorni lo stato: chi tocca deve vedere qualcosa muoversi. Non si
     * ridisegna qui — ridisegnare adesso rileggerebbe lo stato vecchio e lo
     * rimetterebbe com'era, che da fuori si legge «non ha fatto niente». Il
     * ridisegno arriva col cambio di stato, e allora o conferma o corregge. */
    tocca.setAttribute("aria-checked", acceso ? "false" : "true");
    return;
  }
  /* Il tasto che fa partire un'automazione, uno script, una scena (#504). Come
   * l'interruttore qui sopra: il tocco e' suo, non della riga — senza, far
   * partire un'automazione cambierebbe pagina. */
  const avvia = event.target?.closest?.("[data-dm-stanza-avvia]");
  if (avvia) {
    event.preventDefault();
    event.stopPropagation();
    const entity = clean(avvia.getAttribute("data-dm-stanza-avvia"));
    const comando = entity && siComanda(entity) ? comandoDelDispositivo({ entity }) : null;
    if (!comando) return;
    root.navigator?.vibrate?.(8);
    chiamaServizio(comando);
    return;
  }
  /* E il tasto che apre l'elenco di un select. Come i due qui sopra: il tocco
   * e' suo, non della riga.
   *
   * L'elenco lo disegna il popup delle azioni rapide, che le voci di un select
   * le sa gia' leggere e scrivere. Chiamarlo da qui vuol dire che la finestra
   * e' una sola: due elenchi della stessa cosa, disegnati in due posti, dopo
   * un po' dicono due cose diverse. */
  const scegli = event.target?.closest?.("[data-dm-stanza-scegli]");
  if (scegli) {
    event.preventDefault();
    event.stopPropagation();
    const entity = clean(scegli.getAttribute("data-dm-stanza-scegli"));
    if (!entity || !siComanda(entity)) return;
    root.navigator?.vibrate?.(8);
    /* Il popup vuole un'azione, e da qui gliene si da' una fatta di due
     * campi: come si chiama questa riga e che segno porta. Sono gli stessi
     * due che il tasto della Home gli passa, ed e' l'unico modo che ha la
     * finestra di intitolarsi come la cosa che uno ha toccato. */
    apriIlMenu(entity, {
      name: clean(scegli.getAttribute("data-dm-stanza-nome")),
      icon: clean(scegli.getAttribute("data-dm-stanza-segno")),
    });
    return;
  }
  /* Un tocco su un comando non e' un tocco sulla card (#467): i tasti del
   * lettore e il pannello del clima stanno DENTRO la riga, e la riga porta
   * altrove. Senza questo, mettere in pausa cambiava pagina. Chi esegue quei
   * comandi e' il gestore della loro sezione, che ascolta sul documento. */
  /* E i tre tasti della tapparella sulla sua tessera (#160): li esegue
   * `cdTappCmd`, e la tessera porta alla pagina Tapparelle. */
  if (event.target?.closest?.("[data-dm-mp],[data-dm-w-panel],.tapp-btn")) return;
  const vai = event.target?.closest?.("[data-dm-stanza-vai]");
  if (vai) {
    const entita = clean(vai.getAttribute("data-dm-stanza-entita"));
    /* La telecamera si apre sopra la stanza, senza cambiare pagina (#503). */
    if (apriLaTelecamera(entita)) return;
    const tab = doc?.querySelector?.(`.tab[data-tab="${vai.getAttribute("data-dm-stanza-vai")}"]`);
    tab?.click?.();
    apriLaVoce(entita);
  }
}

export function installRoomsPageSection() {
  if (!doc || state.installed) return;
  state.installed = true;
  installStyles();
  ensureRoomsPage();
  teachNavVisibility();
  ensureRoomsTab();
  doc.addEventListener("click", handleClick);
  doc.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    /* E la tessera di una stanza sull'elenco (#17): ha `role="button"` e sta
     * nel giro della tastiera, quindi Invio e spazio devono aprirla come il
     * dito. Un bersaglio raggiungibile che non risponde e' una fermata in un
     * giro che non porta a niente. */
    if (event.target?.closest?.("[data-dm-stanza-vai],.dm-stanze-tessera")) handleClick(event);
  });
  for (const name of ["render", "cdApplyNavVis"])
    wrapFunction(name, "__dmRoomsPageSection", schedule);
  quandoSiCambiaPagina(schedule);
  for (const event of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:states-ready",
    "dashboardmodern:state-changed",
    "dashboardmodern:persistence-restored",
    "dashboardmodern:config-reset",
  ])
    root.addEventListener?.(event, schedule);
  /* La scelta fra tessere e righe, nella scheda Stanze del Config (#160). */
  doc.addEventListener("click", alToccoDellaVista, true);
  tieniIlBloccoNellaScheda("__dmStanzeVista", disegnaLaSceltaDellaVista);
  schedule();
}

function installStyles() {
  installStyle(
    "dm-stanze-style",
    `
      #page-stanze .dm-stanze-wrap{box-sizing:border-box;width:100%;max-width:var(--dm-page-room,none);margin:0 auto;padding:0 4px 18px;display:grid;gap:10px}

      /* Le pillole sono quelle di Temperature: stessa forma, stesso font, stesso
       * conteggio. Due modi di disegnare la stessa cosa sarebbero due cose. */
      /* Lo spazio dentro il nastro e la fila che va a capo col mouse non stanno
       * piu' qui: sono la stessa regola dei periodi e degli impianti, e adesso
       * ce l'ha in mano le-strisce-di-linguette-section.js per tutt'e tre. */
      #page-stanze .dm-stanze-tabs{display:flex;align-items:center;gap:10px;width:100%;margin:2px 0 0;padding-left:2px;padding-right:2px;overflow-x:auto;scrollbar-width:none}
      #page-stanze .dm-stanze-tabs::-webkit-scrollbar{display:none}
      #page-stanze .dm-stanze-tab{font-family:inherit;display:inline-flex;align-items:center;gap:8px;flex:0 0 auto;min-height:44px;padding:9px 16px;border:1.5px solid var(--divider-color,#dbe4ee);border-radius:100px;background:var(--card-bg,#fff);color:var(--text-dim,#64748b);font-size:12px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;cursor:pointer;box-shadow:0 8px 20px -12px rgba(15,23,42,.28)}
      #page-stanze .dm-stanze-tab.active{border-color:color-mix(in srgb,var(--primary-color,#0ea5e9) 46%,transparent);background:color-mix(in srgb,var(--primary-color,#0ea5e9) 12%,var(--card-bg,#fff));color:var(--primary-color,#0284c7)}
      #page-stanze .dm-stanze-tab>span:not(.dm-stanze-tab-icon){max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #page-stanze .dm-stanze-tab-icon{display:grid;place-items:center;width:24px;height:24px;font-size:20px;line-height:1}
      #page-stanze .dm-stanze-tab small{display:grid;place-items:center;min-width:19px;height:19px;padding:0 5px;border-radius:999px;background:color-mix(in srgb,currentColor 15%,transparent);font-size:9px;font-weight:900}

      /* La scena, nella forma della fascia di Luci: la lettura a sinistra, i due
       * comandi in un solo controllo segmentato. */
      #page-stanze .dm-stanze-scena{display:flex;align-items:stretch;gap:10px;flex-wrap:wrap;margin:2px 0 4px}
      #page-stanze .dm-stanze-scena-kpi{display:flex;flex-direction:column;justify-content:center;gap:1px;min-width:118px;padding:10px 17px;border:1px solid var(--divider-color,#dbe4ee);border-radius:18px;background:var(--card-bg,#fff);box-shadow:0 12px 28px -22px rgba(15,23,42,.5)}
      #page-stanze .dm-stanze-scena-kpi>span{font-size:9px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;color:var(--secondary-text-color,#64748b)}
      #page-stanze .dm-stanze-scena-kpi>b{font-size:17px;font-weight:900;letter-spacing:-.2px;color:var(--text,#0f172a)}
      #page-stanze .dm-stanze-scena-kpi>small{font-size:10px;font-weight:800;letter-spacing:.5px;color:var(--secondary-text-color,#94a3b8)}
      #page-stanze .dm-stanze-scena-btns{display:flex;align-items:stretch;flex:1 1 260px;border:1px solid var(--divider-color,#dbe4ee);border-radius:18px;background:var(--card-bg,#fff);box-shadow:0 12px 28px -22px rgba(15,23,42,.5);overflow:hidden}
      #page-stanze .dm-stanze-scena-btns button{flex:1 1 0;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 16px;border:0;background:transparent;cursor:pointer;font:inherit;font-size:12px;font-weight:800;letter-spacing:.5px;color:var(--secondary-text-color,#64748b);transition:color .25s ease,background .25s ease}
      #page-stanze .dm-stanze-scena-btns button[data-dm-stanza-scena="on"]:hover{color:#b45309;background:color-mix(in srgb,#f59e0b 14%,transparent)}
      #page-stanze .dm-stanze-scena-btns button[data-dm-stanza-scena="off"]:hover{color:var(--text,#0f172a);background:color-mix(in srgb,#64748b 12%,transparent)}
      #page-stanze .dm-stanze-scena-btns button:active{transform:scale(.97)}
      #page-stanze .dm-stanze-scena-div{width:1px;margin:9px 0;background:var(--divider-color,#dbe4ee)}

      #page-stanze .dm-stanze-h{display:flex;align-items:center;gap:10px;margin:12px 2px 0;color:var(--secondary-text-color,#64748b);font-size:11px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase}
      #page-stanze .dm-stanze-h::after{content:"";flex:1 1 auto;height:1px;background:linear-gradient(90deg,var(--divider-color,#dbe4ee),transparent)}
      #page-stanze .dm-stanze-n{flex:0 0 auto;order:0;padding:2px 9px;border:1px solid var(--divider-color,#dbe4ee);border-radius:999px;font-size:10px;letter-spacing:.6px}

      #page-stanze .dm-stanze-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(258px,100%),1fr))}
      /* L'elenco delle stanze (#17): la testata, i piani, e la tessera con le
         sue pastiglie. La tessera e' grande — si tocca per entrare — e le
         pastiglie sotto sono larghe 44 punti, che e' la misura del pollice:
         dalla #17 in poi alcune comandano, e un bersaglio piccolo su una cosa
         che spegne le luci e' un difetto, non un dettaglio. */
      #page-stanze .dm-stanze-indice-testa{display:flex;align-items:baseline;gap:10px;
        margin:4px 4px 6px;flex-wrap:wrap}
      #page-stanze .dm-stanze-indice-testa h1{margin:0;font-size:20px;font-weight:800;
        letter-spacing:-.3px;color:var(--text,#0f172a)}
      #page-stanze .dm-stanze-indice-testa small{color:var(--secondary-text-color,#64748b);
        font-size:13px;font-weight:600}
      #page-stanze .dm-stanze-piano{display:flex;align-items:center;gap:10px;
        margin:20px 4px 10px;font-size:12px;font-weight:800;letter-spacing:.08em;
        text-transform:uppercase;color:var(--secondary-text-color,#64748b)}
      #page-stanze .dm-stanze-piano>span{flex:0 0 auto}
      #page-stanze .dm-stanze-piano::after{content:"";order:1;flex:1 1 auto;height:1px;
        background:var(--divider-color,#e2e8f0)}
      #page-stanze .dm-stanze-piano small{order:2;flex:0 0 auto;font-size:12px;font-weight:600;
        letter-spacing:0;color:var(--secondary-text-color,#94a3b8);text-transform:none}
      #page-stanze .dm-stanze-indice-griglia{display:grid;gap:12px;
        grid-template-columns:repeat(auto-fill,minmax(min(280px,100%),1fr))}
      /* La tessera della stanza (2.0): il nome e i gradi in alto, quello che
         c'e' di acceso a parole in basso. */
      #page-stanze .dm-stanze-tessera{--dm-st-acc:245,158,11;position:relative;display:grid;
        grid-template-rows:auto 1fr;gap:14px;min-height:132px;box-sizing:border-box;
        padding:16px 16px 14px;cursor:pointer;
        border:1px solid var(--divider-color,#e2e8f0);border-radius:20px;
        background:var(--card-bg,#fff);box-shadow:0 1px 2px rgba(15,23,42,.05);
        transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}
      #page-stanze .dm-stanze-tessera[data-dm-accesa="true"]{
        border-color:rgba(var(--dm-st-acc),.45);
        background:linear-gradient(180deg,rgba(var(--dm-st-acc),.10),rgba(var(--dm-st-acc),.03) 70%),var(--card-bg,#fff)}
      #page-stanze .dm-stanze-tessera:hover{box-shadow:0 10px 24px -18px rgba(15,23,42,.5)}
      #page-stanze .dm-stanze-tessera:active{transform:scale(.985)}
      #page-stanze .dm-stanze-tessera:focus-visible{outline:2px solid var(--primary-color,#0ea5e9);
        outline-offset:3px}
      #page-stanze .dm-stanze-tessera-su{display:grid;grid-template-columns:auto minmax(0,1fr) auto;
        align-items:center;gap:10px;min-width:0}
      #page-stanze .dm-stanze-tessera-ic{display:grid;place-items:center;width:44px;height:44px;
        border-radius:14px;font-size:24px;line-height:1;
        background:color-mix(in srgb,var(--secondary-text-color,#64748b) 9%,transparent)}
      #page-stanze .dm-stanze-tessera[data-dm-accesa="true"] .dm-stanze-tessera-ic{background:rgba(var(--dm-st-acc),.16)}
      #page-stanze .dm-stanze-tessera-chi{display:grid;gap:2px;min-width:0}
      /* Il nome va a capo, al piu' su due righe: «non entrano i nomi nelle
       * card» — «Bagno Gra…», «Camera da…», «Locale Tec…» tagliati dai gradi
       * accanto. Una parola sola troppo lunga si spezza invece di uscire. */
      #page-stanze .dm-stanze-tessera-nome{display:-webkit-box;-webkit-box-orient:vertical;
        -webkit-line-clamp:2;overflow:hidden;font-size:17px;font-weight:800;
        letter-spacing:-.2px;line-height:1.15;white-space:normal;overflow-wrap:anywhere;
        hyphens:auto;color:var(--text,#0f172a)}
      #page-stanze .dm-stanze-tessera-sotto{overflow:hidden;font-size:13px;font-weight:600;
        text-overflow:ellipsis;white-space:nowrap;color:var(--secondary-text-color,#64748b)}
      #page-stanze .dm-stanze-tessera-gradi{font-size:24px;font-weight:800;letter-spacing:-.6px;
        line-height:1;font-variant-numeric:tabular-nums;color:var(--text,#0f172a)}
      #page-stanze .dm-stanze-tessera-giu{display:flex;align-items:flex-end;gap:8px;min-width:0}
      #page-stanze .dm-stanze-quiete{align-self:center;font-size:14px;font-weight:600;
        color:var(--secondary-text-color,#94a3b8)}
      #page-stanze .dm-stanze-tessera[data-dm-senza]{min-height:0;border-style:dashed;
        background:transparent;box-shadow:none}
      #page-stanze .dm-stanze-pills{display:flex;flex:1 1 auto;flex-wrap:wrap;gap:6px;min-width:0}
      /* Le cose accese, a parole. Quelle che si spengono sono tasti larghi
         quanto un pollice (44 punti): dalla #17 spengono, con la domanda. */
      #page-stanze .dm-stanze-pill{display:inline-flex;align-items:center;gap:6px;
        min-height:40px;padding:0 12px;box-sizing:border-box;
        border:1px solid var(--divider-color,#e2e8f0);border-radius:999px;
        background:var(--card-bg,#fff);color:var(--text,#0f172a);
        font:inherit;font-size:13px;font-weight:700;line-height:1;cursor:pointer}
      #page-stanze .dm-stanze-pill i{font-style:normal;font-size:15px}
      #page-stanze .dm-stanze-pill b{font-weight:800}
      #page-stanze .dm-stanze-pill-voce{font-weight:600}
      #page-stanze .dm-stanze-pill[data-dm-comanda="spegni"]{
        border-color:rgba(var(--dm-st-acc),.5);background:rgba(var(--dm-st-acc),.14);
        color:color-mix(in srgb,rgb(var(--dm-st-acc)) 55%,var(--text,#0f172a))}
      #page-stanze .dm-stanze-pill[data-dm-stanza-pill="clima"]{--dm-st-acc:14,165,233}
      #page-stanze .dm-stanze-pill:is([data-dm-stanza-pill="finestre"],[data-dm-stanza-pill="porte"]){
        border-color:rgba(99,102,241,.4);color:color-mix(in srgb,#6366f1 70%,var(--text,#0f172a))}
      #page-stanze .dm-stanze-pill[data-dm-stanza-pill="mute"]{
        border-color:rgba(220,38,38,.35);color:#dc2626}
      #page-stanze span.dm-stanze-pill{cursor:inherit}
      #page-stanze .dm-stanze-pill:active{transform:scale(.96)}
      #page-stanze .dm-stanze-tessera.dm-rq-fondo .dm-stanze-tessera-ic{background:rgba(255,255,255,.18)}
      #page-stanze .dm-stanze-tessera.dm-rq-fondo .dm-stanze-pill{background:rgba(15,23,42,.45);
        border-color:rgba(255,255,255,.3);color:#fff}
      @media(max-width:560px){
        #page-stanze .dm-stanze-indice-griglia{gap:10px}
        #page-stanze .dm-stanze-tessera{min-height:0;padding:14px}
      }
      /* Il velo della domanda e quello dell'annulla (#17, parte 3): nero, sopra
         la tessera, e va via da solo. Uno solo alla volta — due riquadri che si
         contendono lo stesso posto sarebbero due cose da leggere nello stesso
         punto — e il tasto e' largo quanto le pastiglie, per la stessa ragione
         per cui sono larghe cosi'. */
      #page-stanze .dm-stanze-velo{position:absolute;inset:0;z-index:2;
        display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;
        padding:12px;border-radius:20px;text-align:center;
        background:rgba(15,23,42,.96);color:#f8fafc;
        font-size:14px;font-weight:800;letter-spacing:-.1px;
        animation:dm-stanze-velo .16s ease-out}
      @keyframes dm-stanze-velo{from{opacity:0}to{opacity:1}}
      #page-stanze .dm-stanze-velo button{min-height:44px;padding:0 16px;cursor:pointer;
        border:0;border-radius:999px;background:#f8fafc;color:#0f172a;
        font:inherit;font-weight:900;letter-spacing:.2px}
      #page-stanze .dm-stanze-velo button:active{transform:scale(.96)}
      #page-stanze .dm-stanze-velo[data-dm-stanza-velo="annulla"]{background:rgba(15,23,42,.86)}
      @media(prefers-reduced-motion:reduce){
        #page-stanze .dm-stanze-velo{animation:none}
        #page-stanze .dm-stanze-tessera{transition:none}
      }
      #page-stanze .dm-stanze-indietro{display:inline-flex;align-items:center;gap:8px;
        min-height:44px;margin:0 2px 10px;padding:0 14px;cursor:pointer;
        border:1px solid var(--divider-color,#e2e8f0);border-radius:999px;
        background:var(--surface-2,#f8fafc);color:var(--text,#0f172a);
        font-size:13px;font-weight:800;letter-spacing:.3px}
      #page-stanze .dm-stanze-indietro:active{transform:scale(.97)}
      /* Il clima tiene la griglia a tutte le larghezze (#11): sopra i 900px la
         griglia delle stanze diventa una fila flessibile, e le sue misure sono
         scritte per la card delle stanze. Quella del clima e' un'altra card — e'
         quella della pagina Clima — e in quella fila resterebbe senza larghezza,
         stretta quanto il suo contenuto. */
      #page-stanze .dm-stanze-grid-clima{display:grid!important;
        grid-template-columns:repeat(auto-fit,minmax(min(258px,100%),1fr))}
      #page-stanze .dm-stanze-card{position:relative;display:grid;align-content:start;overflow:hidden;border:1px solid var(--divider-color,#dbe4ee);border-radius:22px;background:linear-gradient(180deg,var(--card-bg,#fff) 0%,color-mix(in srgb,#94a3b8 4%,var(--card-bg,#fff)) 100%);box-shadow:0 16px 32px -24px rgba(15,23,42,.45)}
      #page-stanze .dm-stanze-card-row{display:flex;align-items:center;gap:12px;padding:14px}
      #page-stanze .dm-stanze-orb{display:grid;place-items:center;flex:0 0 auto;width:50px;height:50px;border-radius:17px;background:linear-gradient(160deg,var(--secondary-background-color,#eef3f8),color-mix(in srgb,#94a3b8 14%,var(--secondary-background-color,#eef3f8)));font-size:24px;line-height:1}
      #page-stanze .dm-stanze-title{display:grid;gap:2px;min-width:0;flex:1 1 auto}
      #page-stanze .dm-stanze-title b{font-size:15px;font-weight:900;letter-spacing:-.2px;overflow-wrap:anywhere}
      #page-stanze .dm-stanze-title s{text-decoration:none;font-size:9.5px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--secondary-text-color,#94a3b8)}
      #page-stanze .dm-stanze-voce{cursor:pointer}
      #page-stanze .dm-stanze-voce:active{transform:scale(.985)}
      #page-stanze .dm-stanze-vai{flex:0 0 auto;color:var(--secondary-text-color,#cbd5e1);font-size:20px;font-weight:900;line-height:1}
      /* L'interruttore della riga: lo stesso della pagina Luci, cosi' chi lo
         vede qui sa gia' cos'e' e come si tocca. */
      #page-stanze .dm-stanze-tocca{flex:0 0 auto;display:inline-flex;align-items:center;width:50px;height:30px;padding:3px;border:0;border-radius:999px;background:var(--divider-color,#cbd5e1);cursor:pointer;transition:background .18s ease}
      #page-stanze .dm-stanze-tocca[aria-checked="true"]{background:var(--primary-color,#0ea5e9)}
      #page-stanze .dm-stanze-tocca-pallino{width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(15,23,42,.28);transition:transform .18s ease}
      #page-stanze .dm-stanze-tocca[aria-checked="true"] .dm-stanze-tocca-pallino{transform:translateX(20px)}
      #page-stanze .dm-stanze-tocca:focus-visible{outline:2px solid var(--primary-color,#0ea5e9);outline-offset:2px}
      @media (prefers-reduced-motion:reduce){
        #page-stanze .dm-stanze-tocca,#page-stanze .dm-stanze-tocca-pallino{transition:none}
      }
      /* Il tasto che fa partire (#504): un'automazione, uno script, una scena.
         Tondo come l'interruttore accanto e della stessa altezza, cosi' le
         righe di una stanza restano tutte alte uguale — una che si accende e
         una che si fa partire sono due gesti diversi, non due righe diverse. */
      #page-stanze .dm-stanze-avvia{
        flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;
        width:30px;height:30px;padding:0;border:1px solid var(--card-border,#e8edf3);
        border-radius:50%;background:var(--surface-2,#f8fafc);color:var(--primary-color,#0ea5e9);
        font-size:14px;line-height:1;cursor:pointer;transition:background .18s ease,border-color .18s ease}
      #page-stanze .dm-stanze-avvia:hover{
        border-color:var(--primary-color,#0ea5e9);
        background:color-mix(in srgb,var(--primary-color,#0ea5e9) 10%,var(--surface-2,#f8fafc))}
      #page-stanze .dm-stanze-avvia:active{transform:scale(.94)}
      #page-stanze .dm-stanze-avvia:focus-visible{outline:2px solid var(--primary-color,#0ea5e9);outline-offset:2px}
      /* Il tasto che apre l'elenco di un menu a tendina: lo stesso tondo, lo
         stesso posto, perche' una riga alta uguale all'altra e' meta' del
         mestiere. Cambia solo il disegno dentro — tre puntini invece della
         stella — e i tre puntini sono stretti e alti: alla misura della
         stella si vedono come un granello. */
      #page-stanze .dm-stanze-scegli{font-size:19px;font-weight:900;letter-spacing:0}
      @media (prefers-reduced-motion:reduce){
        #page-stanze .dm-stanze-avvia{transition:none}
        #page-stanze .dm-stanze-avvia:active{transform:none}
      }
      /* I comandi veri dentro la card (#467): il pannello del clima e la
         pulsantiera del lettore arrivano gia' vestiti da chi li disegna — sono
         gli stessi della Home e della finestra del Clima — e qui si dice solo
         dove stanno. Stessa rientranza delle letture qui sotto, cosi' i tasti
         si incolonnano col nome della voce invece di attaccarsi al bordo. */
      #page-stanze .dm-stanze-card > .dm-w-panel,
      #page-stanze .dm-stanze-card > .dm-mp-comandi{padding:0 14px 14px}
      #page-stanze .dm-stanze-readings{display:flex;gap:20px;padding:0 14px 14px}
      #page-stanze .dm-stanze-readings div{display:grid;gap:2px}
      #page-stanze .dm-stanze-readings span{font-size:9px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:var(--secondary-text-color,#64748b)}
      #page-stanze .dm-stanze-readings b{font-size:26px;font-weight:900;letter-spacing:-.5px;color:var(--text,#0f172a)}
      #page-stanze .dm-stanze-empty{margin:8px 2px;padding:18px;border:1px dashed var(--divider-color,#cfdae7);border-radius:16px;color:var(--secondary-text-color,#94a3b8);font-size:12.5px;font-weight:700;text-align:center;line-height:1.5}

      @media(min-width:900px){
        #page-stanze .dm-stanze-grid{display:flex;flex-wrap:wrap}
        #page-stanze .dm-stanze-card,#page-stanze .dm-lucip-card{flex:1 1 272px;max-width:384px}
        #page-stanze .dm-stanze-scena-btns{flex:0 1 560px}
      }
      @media(max-width:560px){
        #page-stanze .dm-stanze-grid{grid-template-columns:1fr}
        #page-stanze .dm-stanze-scena-btns button{padding:11px 10px}
      }

      /* ── la tavola dei comandi (#160) ──────────────────────────────────
         La testata: la stanza, le sue misure e la scena in una card sola. */
      #page-stanze .dm-stanze-testa{display:grid;gap:14px;padding:18px;border:1px solid var(--divider-color,#dbe4ee);border-radius:22px;background:linear-gradient(180deg,var(--card-bg,#fff) 0%,color-mix(in srgb,#94a3b8 4%,var(--card-bg,#fff)) 100%);box-shadow:0 16px 32px -24px rgba(15,23,42,.45)}
      #page-stanze .dm-stanze-testa-su{display:flex;align-items:center;gap:12px;min-width:0}
      #page-stanze .dm-stanze-testa-orb{width:56px;height:56px;border-radius:18px;background:linear-gradient(160deg,color-mix(in srgb,var(--primary-color,#0ea5e9) 14%,var(--card-bg,#fff)),var(--secondary-background-color,#f1f5f9))}
      #page-stanze .dm-stanze-testa-nome{display:grid;gap:3px;min-width:0}
      #page-stanze .dm-stanze-testa-nome b{font-size:22px;font-weight:900;letter-spacing:-.3px;line-height:1.1;color:var(--text,#0f172a);overflow-wrap:anywhere}
      #page-stanze .dm-stanze-testa-nome s{text-decoration:none;font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:var(--secondary-text-color,#64748b)}
      #page-stanze .dm-stanze-testa-misure{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
      #page-stanze .dm-stanze-testa-voce{display:grid;align-content:start;gap:3px;min-width:0}
      #page-stanze .dm-stanze-testa-voce>span:first-child{font-size:9.5px;font-weight:900;letter-spacing:1px;text-transform:uppercase;color:var(--secondary-text-color,#64748b)}
      #page-stanze .dm-stanze-testa-voce b{font-size:clamp(22px,2.4vw,32px);font-weight:900;letter-spacing:-.5px;line-height:1;color:var(--text,#0f172a);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #page-stanze .dm-stanze-testa-clima-dentro{display:grid;gap:3px}
      #page-stanze .dm-stanze-testa-clima small{font-size:10.5px;font-weight:900;letter-spacing:.6px;text-transform:uppercase;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #page-stanze .dm-stanze-testa-clima[data-tono="fresco"] b,#page-stanze .dm-stanze-testa-clima[data-tono="fresco"] small{color:#0284c7}
      #page-stanze .dm-stanze-testa-clima[data-tono="caldo"] b,#page-stanze .dm-stanze-testa-clima[data-tono="caldo"] small{color:#ea580c}
      #page-stanze .dm-stanze-testa-clima[data-tono="spento"] b{color:var(--secondary-text-color,#94a3b8)}
      #page-stanze .dm-stanze-testa-clima[data-tono="spento"] small{color:var(--secondary-text-color,#64748b)}
      #page-stanze .dm-stanze-testa-scena{margin:0}
      #page-stanze .dm-stanze-testa-scena .dm-stanze-scena-btns{flex:1 1 100%;border-radius:16px;box-shadow:none;background:var(--surface-2,#f8fafc)}

      /* Le tessere: due per riga sul telefono, quattro sul computer; il clima
         e la musica ne prendono due. La griglia porta anche la classe delle
         righe, e qui si tiene la sua forma contro le regole di quella. */
      #page-stanze .dm-stanze-grid.dm-stanze-tavola{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row dense;gap:18px 10px;margin-top:2px}
      #page-stanze .dm-stanze-gruppo{grid-column:span var(--dm-g2,2);display:grid;grid-template-columns:repeat(var(--dm-g2,2),minmax(0,1fr));gap:10px;align-content:start;min-width:0}
      #page-stanze .dm-stanze-gruppo>.dm-stanze-casella{display:grid;min-width:0}
      #page-stanze .dm-stanze-gruppo>.dm-stanze-casella[data-larga],#page-stanze .dm-stanze-gruppo>.dm-stanze-clima{grid-column:span 2}
      #page-stanze .dm-stanze-tavola .dm-stanze-casella>*{box-sizing:border-box;width:auto;min-width:0;max-width:none;flex:none;margin:0}
      #page-stanze .dm-stanze-gruppo>.dm-stanze-casella:not([data-larga])>*{height:100%;min-height:150px}
      /* Il titolo di ogni gruppo (2.0): Luci, Finestre, Clima, ognuno sulla
         sua riga. Le tessere dello stesso tipo stanno insieme e hanno la stessa
         altezza, invece di mescolarsi con quelle degli altri. */
      #page-stanze .dm-stanze-a-voce{grid-column:1/-1;display:flex;align-items:center;gap:10px;margin:0 4px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--secondary-text-color,#64748b)}
      #page-stanze .dm-stanze-a-voce::after{content:"";flex:1 1 auto;height:1px;background:var(--divider-color,#e2e8f0)}

      /* La card della luce, in piedi: il disegno e la levetta in alto, il
         nome in basso, il cursore sotto. */
      #page-stanze .dm-stanze-tavola .dm-lucip-card{grid-template-rows:1fr auto}
      #page-stanze .dm-stanze-tavola .dm-lucip-main{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto 1fr;align-items:start;gap:10px 8px;padding:13px 13px 6px}
      #page-stanze .dm-stanze-tavola .dm-lucip-orb{width:44px;height:44px;border-radius:15px}
      #page-stanze .dm-stanze-tavola .dm-lucip-orb svg{width:24px;height:24px}
      #page-stanze .dm-stanze-tavola .dm-lucip-title{grid-column:1/-1;grid-row:2;align-self:end;min-width:0}
      #page-stanze .dm-stanze-tavola .dm-lucip-title strong{font-size:14px;line-height:1.18}
      #page-stanze .dm-stanze-tavola .dm-lucip-led{grid-column:2;grid-row:1}
      #page-stanze .dm-stanze-tavola .dm-lucip-badge[data-kind="dim"]{display:none}
      #page-stanze .dm-stanze-tavola .dm-lucip-badge[data-kind="rgb"]{display:none}
      #page-stanze .dm-stanze-tavola .dm-lucip-badge[data-kind="switch"]{display:none}
      #page-stanze .dm-stanze-tavola .dm-lucip-badge[data-kind="white"]{display:none}
      #page-stanze .dm-stanze-tavola .dm-lucip-tools{padding:0 13px 11px;gap:8px}
      #page-stanze .dm-stanze-tavola .dm-lucip-dim-head{display:none}
      #page-stanze .dm-stanze-tavola .dm-lucip-tune{width:32px;height:32px;border-radius:10px}

      /* Le righe che non hanno un comando loro, vestite da tessera: il segno e
         il comando in alto, il nome e lo stato in basso. */
      #page-stanze .dm-stanze-tavola .dm-stanze-casella>.dm-stanze-card{align-content:stretch}
      #page-stanze .dm-stanze-tavola .dm-stanze-casella:not([data-larga]) .dm-stanze-card-row{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto 1fr;align-items:start;gap:10px 8px;height:100%;box-sizing:border-box;padding:13px}
      #page-stanze .dm-stanze-tavola .dm-stanze-casella:not([data-larga]) .dm-stanze-orb{grid-column:1;grid-row:1}
      #page-stanze .dm-stanze-tavola .dm-stanze-casella:not([data-larga]) .dm-stanze-title{grid-column:1/-1;grid-row:2;align-self:end}
      #page-stanze .dm-stanze-tavola .dm-stanze-casella:not([data-larga]) .dm-stanze-card-row>.dm-stanze-tocca{grid-column:2;grid-row:1}
      #page-stanze .dm-stanze-tavola .dm-stanze-casella:not([data-larga]) .dm-stanze-card-row>.dm-stanze-avvia{grid-column:2;grid-row:1}
      #page-stanze .dm-stanze-tavola .dm-stanze-casella:not([data-larga]) .dm-stanze-card-row>.dm-stanze-vai{grid-column:2;grid-row:1}
      #page-stanze .dm-stanze-tavola .dm-stanze-orb{width:44px;height:44px;border-radius:15px}
      #page-stanze .dm-stanze-tavola .dm-stanze-title b{font-size:14px;line-height:1.18}
      #page-stanze .dm-stanze-tavola .dm-stanze-title s{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

      /* La tapparella: a che punto e', e i tre tasti. */
      #page-stanze .dm-stanze-tavola .dm-stanze-cop{grid-template-rows:1fr auto auto;gap:8px;padding:0 0 12px}
      #page-stanze .dm-stanze-tavola .dm-stanze-casella .dm-stanze-cop .dm-stanze-card-row{padding:13px 13px 0}
      #page-stanze .dm-stanze-cop[data-aperta="true"]{border-color:color-mix(in srgb,#6366f1 35%,var(--divider-color,#dbe4ee))}
      #page-stanze .dm-stanze-cop-pos{display:block;height:6px;margin:0 13px;border-radius:999px;background:rgba(148,163,184,.24);overflow:hidden}
      #page-stanze .dm-stanze-cop-pos i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#818cf8,#6366f1);transition:width .3s ease}
      #page-stanze .dm-stanze-cop-tasti{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:0 13px}
      #page-stanze .dm-stanze-cop-tasti .tapp-btn{min-height:40px;padding:0;border:1px solid var(--divider-color,#dbe4ee);border-radius:12px;background:var(--surface-2,#f8fafc);color:var(--text,#0f172a);font:inherit;font-size:13px;font-weight:900;cursor:pointer}
      #page-stanze .dm-stanze-cop-tasti .tapp-btn[data-svc="open_cover"]{background:linear-gradient(140deg,#e0f2fe,#bae6fd);color:#0369a1;border-color:rgba(14,165,233,.35)}
      #page-stanze .dm-stanze-cop-tasti .tapp-btn[data-svc="close_cover"]{background:linear-gradient(140deg,#0ea5e9,#0369a1);color:#fff;border-color:transparent}
      #page-stanze .dm-stanze-cop-tasti .tapp-btn:active{transform:scale(.95)}
      #page-stanze .dm-stanze-cop-tasti .tapp-btn:focus-visible{outline:2px solid var(--primary-color,#0ea5e9);outline-offset:2px}

      /* Il clima: la card della pagina Clima, senza quello che in una tessera
         non ci sta — la barra fra gli estremi, la curva, le pastiglie — e che
         il suo tocco apre comunque, nella finestra del clima. */
      #page-stanze .dm-stanze-tavola .dm-cl-card{height:100%}
      #page-stanze .dm-stanze-tavola .dm-cl-card .dm-cl-rail{display:none!important}
      #page-stanze .dm-stanze-tavola .dm-cl-card .dm-cl-spark{display:none!important}
      #page-stanze .dm-stanze-tavola .dm-cl-card .dm-cl-pills{display:none!important}
      #page-stanze .dm-stanze-tavola .dm-cl-card .dm-cl-valvola{display:none!important}
      #page-stanze .dm-stanze-tavola .dm-cl-card .dm-cl-modes{display:none!important}
      #page-stanze .dm-stanze-tavola .dm-cl-card [data-dm-cl-low]{display:none!important}
      #page-stanze .dm-stanze-tavola .dm-cl-card [data-dm-cl-high]{display:none!important}
      #page-stanze .dm-stanze-tavola .dm-cl-card .dm-cl-legend{justify-content:flex-start}
      #page-stanze .dm-stanze-tavola .dm-cl-card .dm-cl-foot{justify-content:flex-end}

      /* La musica: la riga col brano, e sotto i tasti. */
      #page-stanze .dm-stanze-tavola .dm-stanze-casella[data-larga] .dm-stanze-card{align-content:space-between}
      #page-stanze .dm-stanze-tavola .dm-stanze-casella[data-dm-stanza-casella="media"] .dm-stanze-title s{text-transform:none;letter-spacing:0;font-size:12px}

      /* La scelta della vista, nel Config. */
      .dm-stanze-vista{display:grid;gap:10px;margin:6px 0 18px;padding:15px 16px;border-radius:20px;background:var(--card-background-color,#fff);border:1px solid var(--divider-color,#e2e8f0)}
      .dm-stanze-vista-testa{display:grid;gap:3px}
      .dm-stanze-vista-testa b{font-size:14px;font-weight:900;color:var(--primary-text-color,#0f172a)}
      .dm-stanze-vista-testa small{font-size:11.5px;font-weight:700;line-height:1.45;color:var(--secondary-text-color,#64748b)}
      .dm-stanze-vista-scelta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      .dm-stanze-vista-scelta button{display:grid;gap:3px;justify-items:start;min-height:44px;padding:10px 12px;border:1.5px solid var(--divider-color,#e2e8f0);border-radius:14px;background:var(--secondary-background-color,#f6f8fb);color:var(--primary-text-color,#0f172a);font:inherit;text-align:left;cursor:pointer}
      .dm-stanze-vista-scelta button b{font-size:13px;font-weight:900}
      .dm-stanze-vista-scelta button small{font-size:10.5px;font-weight:700;line-height:1.35;color:var(--secondary-text-color,#64748b)}
      .dm-stanze-vista-scelta button[aria-checked="true"]{border-color:var(--primary-color,#0ea5e9);background:color-mix(in srgb,var(--primary-color,#0ea5e9) 10%,var(--card-background-color,#fff));box-shadow:0 0 0 2px color-mix(in srgb,var(--primary-color,#0ea5e9) 22%,transparent)}
      .dm-stanze-vista-scelta button:focus-visible{outline:2px solid var(--primary-color,#0ea5e9);outline-offset:2px}

      @media(min-width:900px){
        #page-stanze .dm-stanze-testa{grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:24px}
        #page-stanze .dm-stanze-testa-scena .dm-stanze-scena-btns{min-width:340px}
        #page-stanze .dm-stanze-grid.dm-stanze-tavola{grid-template-columns:repeat(4,minmax(0,1fr));gap:22px 12px}
        #page-stanze .dm-stanze-gruppo{grid-column:span var(--dm-g4,4);grid-template-columns:repeat(var(--dm-g4,4),minmax(0,1fr));gap:12px}
        #page-stanze .dm-stanze-gruppo>.dm-stanze-casella:not([data-larga])>*{height:100%;min-height:150px}
        #page-stanze .dm-stanze-tavola .dm-stanze-casella>.dm-lucip-card{max-width:none;flex:none}
      }
      @media(max-width:560px){
        #page-stanze .dm-stanze-grid.dm-stanze-tavola{grid-template-columns:repeat(2,minmax(0,1fr))}
        #page-stanze .dm-stanze-testa{padding:16px}
        #page-stanze .dm-stanze-testa-voce b{font-size:28px}
      }
      @media(prefers-reduced-motion:reduce){
        #page-stanze .dm-stanze-cop-pos i{transition:none}
      }
    `,
  );
}
