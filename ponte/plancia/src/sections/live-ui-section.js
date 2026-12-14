import {
  LATO_IMPRONTA,
  OGNI_SGUARDO_MS,
  creaSorveglianza,
  improntaDeiPixel,
} from "../core/flusso-fermo.js";
import {
  flussoDaIstantanea,
  flussoInPausa,
  mettiInPausaIlFlusso,
  percorsoDelFlusso,
  percorsoDellIstantanea,
  stessoFlusso,
  vuoleIlVivo,
} from "../core/telecamera-dal-vivo.js";
import {
  allStates,
  chiediAHomeAssistant,
  clean,
  doc,
  gettoneDiAccesso,
  planciaVisibile,
  readJson,
  root,
  section,
  senzaCadere,
} from "./shared.js";
import {
  fermaIVideo,
  fermaIVideoFuoriVista,
  provaIlVideo,
  sorvegliaIVideo,
} from "./telecamera-webrtc-section.js";
import { doveStaLaTessera, vaChiestoIlFotogramma } from "../core/tessera-in-vista.js";
import { videoInPausa } from "../core/telecamera-webrtc.js";
import { chiediLeCapacitaDiTutte } from "./telecamera-capacita-section.js";
import { normalizePeople } from "../core/person-model.js";
import { CHIAVE_RISERVATE, telecamereVisibili } from "../core/telecamere-riservate.js";

/* L'immagine ha mostrato almeno un fotogramma: da qui in poi un flusso che
 * cade non la fa sparire — resta l'ultimo fotogramma, non un lampo di nero. */
function segnaFotogramma(image) {
  if (!image?.dataset) return;
  image.dataset.dmCameraState = "ready";
  image.dataset.dmCameraFrame = "1";
}

const KEY = "__DASHBOARDMODERN_LIVE_UI_SECTION__";
const state = (root[KEY] ||= {
  installed: false,
  frame: 0,
  previousCameraRefresh: null,
  cameraUrls: new Map(),
  firme: new Map(),
  cameraTimer: 0,
  building: false,
  /* La sorveglianza dei flussi fermi (#294): la memoria delle impronte, la
   * tela su cui si misurano, e l'ora dell'ultimo sguardo. */
  sorveglianza: null,
  tela: null,
  ultimoSguardo: 0,
  sorveglianzaNegata: false,
});

function unique(values) {
  return [...new Set(values.map(clean).filter(Boolean))];
}

export function configuredLightIds() {
  const named = Object.keys(readJson("cd_luci", {}));
  const extra = readJson("cd_gruppi_extra", {});
  const removed = new Set(readJson("cd_gruppi_removed", {})?.luci || []);
  return unique([...(extra?.luci || []), ...named]).filter((id) => !removed.has(id));
}

export function lightIsOn(entityId, states = allStates()) {
  const value = clean(states?.[entityId]?.state).toLowerCase();
  return ["on", "open", "opening", "home", "active"].includes(value);
}

export function activeLightIds(states = allStates()) {
  return configuredLightIds().filter((id) => lightIsOn(id, states));
}

function configuredCameras() {
  const canonical = section("cameras", []);
  const legacy = readJson("cd_cameras", []);
  const values = Array.isArray(canonical) && canonical.length ? canonical : legacy;
  return (Array.isArray(values) ? values : [])
    .map((camera, index) => ({
      ...camera,
      index,
      entity: clean(camera?.entity || camera?.camera_entity || camera?.cam),
    }))
    .filter((camera) => camera.entity);
}

/* Quelle da cui si va davvero a prendere un fotogramma.
 *
 * Una telecamera riservata — «si vede solo se a casa non c'e' nessuno» (#81) —
 * mentre qualcuno e' in casa non si disegna, e quindi non si scarica nemmeno:
 * chiederne il fotogramma sarebbe chiederlo per buttarlo, e su una interna
 * vorrebbe dire tirare giu' proprio l'immagine che si e' chiesto di non
 * vedere. Il filtro sta in `telecamere-riservate.js` e lo condividono tutti e
 * tre i posti che disegnano telecamere. */
function telecamereVive(states = allStates()) {
  return telecamereVisibili(configuredCameras(), {
    config: readJson(CHIAVE_RISERVATE, {}),
    persone: normalizePeople(readJson("cd_people", [])),
    states,
  });
}

function eventEntityIds(event) {
  const values = event?.detail?.entity_ids || [event?.detail?.entity_id];
  return new Set((Array.isArray(values) ? values : [values]).map(clean).filter(Boolean));
}

/* Cosa, di questo mazzetto, riguarda l'interfaccia viva.
 *
 * Le telecamere non ci sono piu': non si disegnano dal loro stato, e leggere
 * la configurazione delle telecamere a ogni mazzetto — il negozio piu' il
 * deposito, due volte al secondo — era lavoro per una risposta che adesso
 * nessuno usa. */
export function liveUiEventTargets(event) {
  const changed = eventEntityIds(event);
  if (!changed.size) return Object.freeze({ lights: false });
  return Object.freeze({ lights: configuredLightIds().some((id) => changed.has(id)) });
}

export function syncLightsAlert() {
  if (!doc) return 0;
  const active = activeLightIds();
  const card = doc.getElementById("glance-luci");
  const value = doc.getElementById("g-val-luci");
  if (value) value.textContent = String(active.length);
  if (card) {
    card.style.display = active.length ? "" : "none";
    card.hidden = active.length === 0;
    card.dataset.dmLiveCount = String(active.length);
  }
  return active.length;
}

function syncOpenLightsPopup() {
  try {
    root.updateGestioneLuci?.();
  } catch (error) {
    root.console?.warn?.("[DashboardModern] live lights popup update", error);
  }
}

function cameraSlug(camera) {
  const suffix = camera.entity.includes(".") ? camera.entity.split(".")[1] : `x${camera.index}`;
  return `cam-${suffix}`;
}

function cacheBusted(path) {
  const raw = clean(path);
  if (!raw) return "";
  try {
    const url = new URL(
      raw,
      doc?.baseURI || root.location?.href || "http://dashboardmodern.invalid/",
    );
    url.searchParams.set("dm_t", String(Date.now()));
    return url.href;
  } catch (_error) {
    const separator = raw.includes("?") ? "&" : "?";
    return `${raw}${separator}dm_t=${Date.now()}`;
  }
}

function replaceCameraObjectUrl(chiave, nextUrl, registry = state.cameraUrls) {
  const previous = registry.get(chiave);
  if (previous && previous !== nextUrl && previous.startsWith("blob:")) {
    try {
      root.URL?.revokeObjectURL?.(previous);
    } catch (_error) {}
  }
  registry.set(chiave, nextUrl);
}

/* Il registro degli URL si tiene per IMMAGINE, non per telecamera.
 *
 * La stessa inquadratura sta a schermo in due posti nello stesso momento: la
 * miniatura nella tessera della Home e quella grande dentro il popup che ci si
 * apre sopra. Con un registro per telecamera le due si davano il cambio sulla
 * stessa casella: la seconda che finiva di scaricare revocava il blob della
 * prima — che pero' era ancora appeso al suo <img> — e quel riquadro diventava
 * nero. Al giro dopo toccava all'altra, e cosi' via: e' il «refresh continuo e
 * schermo nero» che si vedeva solo da quando il dettaglio e' passato nel
 * popup, cioe' da quando le immagini sono diventate due.
 *
 * Ogni <img> si porta la sua chiave, e revoca soltanto quello che stava
 * mostrando lei. */
let contatoreImmagini = 0;

/* Le chiavi di immagini che non ci sono piu' si restituiscono.
 *
 * Tenere il registro per immagine risolve il fotogramma nero, ma sposta un
 * problema: quando un muro di telecamere si rifa' da capo — una telecamera
 * aggiunta, una tolta — i vecchi elementi spariscono e i nuovi prendono chiavi
 * nuove. Le voci vecchie non venivano piu' toccate da nessuno, e i loro blob
 * restavano in memoria per tutta la vita della pagina. Prima di scrivere la
 * chiave nuova si fa un giro: quello che non e' piu' nel documento si revoca. */
/* La spazzata costa un `querySelector` per voce, e girava per OGNI immagine:
 * con sei telecamere erano trentasei interrogazioni del documento a ogni
 * giro. Le voci morte non nascono a raffica — nascono quando il muro si rifa'
 * — quindi basta passare ogni tanto. */
let ultimaSpazzata = 0;
const SPAZZATA_OGNI_MS = 5000;

function ripulisciChiaviMorte(registry, adesso = Date.now()) {
  if (adesso - ultimaSpazzata < SPAZZATA_OGNI_MS) return false;
  ultimaSpazzata = adesso;
  for (const [chiave, url] of [...registry.entries()]) {
    if (!chiave.includes("#")) continue;
    if (doc?.querySelector?.(`[data-dm-camera-key="${CSS.escape(chiave)}"]`)) continue;
    if (typeof url === "string" && url.startsWith("blob:")) {
      try {
        root.URL?.revokeObjectURL?.(url);
      } catch (_error) {}
    }
    registry.delete(chiave);
  }
  return true;
}

function chiaveImmagine(image, entity) {
  if (!image.dataset.dmCameraKey) {
    contatoreImmagini += 1;
    image.dataset.dmCameraKey = `${entity}#${contatoreImmagini}`;
  }
  return image.dataset.dmCameraKey;
}

/* Un fotogramma su UNA immagine, di chiunque sia l'immagine.
 *
 * Il muro della Sicurezza e la tessera delle telecamere in Home mostrano le
 * stesse inquadrature: l'autenticazione, il cache-busting e la contabilita'
 * degli object URL stanno qui una volta sola. Ogni chiamante porta il SUO
 * registro degli URL: revocare il blob dell'altro mentre e' ancora sullo
 * schermo lo farebbe diventare un rettangolo grigio. */
/* Il percorso del flusso firmato dal socket, per chi non ha `entity_picture`.
 *
 * Un `<img>` non puo' portare un'intestazione `Authorization`, quindi il
 * gettone deve stare nell'indirizzo: o e' quello che la foto si porta gia'
 * dietro, o lo mette Home Assistant firmando il percorso. Le firme si tengono
 * per un po': rifarle a ogni giro del cronometro sarebbe un messaggio sul
 * socket ogni quattro secondi per telecamera.
 *
 * Un po', non quattro ore. Un indirizzo firmato apre quella telecamera a
 * chiunque lo abbia in mano, finche' la firma vale: si chiede per dieci
 * minuti — piu' di cosi' il ponte non la lascia fare (`FIRMA_MASSIMA_S`,
 * `dogana.js`) — e la si rifa' dopo otto, prima che scada. Un flusso gia'
 * partito non si ferma quando la firma scade: Home Assistant la guarda solo
 * all'inizio. */
const FIRMA_CHIESTA_S = 10 * 60;
const FIRMA_DURA_MS = 8 * 60 * 1000;

async function percorsoFirmato(chiave, percorso) {
  if (!percorso) return "";
  state.firme ||= new Map();
  const avuta = state.firme.get(chiave);
  if (avuta && avuta.quando > Date.now() - FIRMA_DURA_MS) return avuta.url;
  try {
    const risposta = await chiediAHomeAssistant({
      type: "auth/sign_path",
      path: percorso,
      expires: FIRMA_CHIESTA_S,
    });
    const url = clean(risposta?.path);
    if (url) state.firme.set(chiave, { url, quando: Date.now() });
    return url;
  } catch (_error) {
    /* Presa chiusa o comando rifiutato: non si tiene niente, cosi' il prossimo
     * giro del cronometro riprova invece di ricordarsi un fallimento. */
    return "";
  }
}

function flussoFirmato(entity) {
  return percorsoFirmato(`flusso:${entity}`, percorsoDelFlusso(entity));
}

/* Il fotogramma di chi non pubblica `entity_picture` (#516).
 *
 * «Entrando nella sezione sicurezza e aprendo il popup della telecamera la live
 * funziona, mentre nella visuale a 4 camere non mi visualizza la live ma solo
 * un'immagine ferma» — e poi, piu' avanti, «nessun segnale».
 *
 * Il popup funziona perche' passa dal video, che l'entita' la chiama per nome.
 * Il muro no: leggeva soltanto `entity_picture`, e per una telecamera in cloud
 * quel campo e' vuoto finche' l'integrazione un'immagine non ce l'ha in mano.
 * Senza quel campo il muro non chiedeva NIENTE: nessun fotogramma, e la
 * tessera restava il suo fondo scuro.
 *
 * La porta pero' e' la stessa che si usa con la foto — `camera_proxy` — e
 * accetta il nome dell'entita'. Manca solo il gettone, e nel pannello dentro
 * Home Assistant un gettone da mettere in un'intestazione non ce l'abbiamo:
 * lo mette Home Assistant firmando il percorso, come gia' si fa per il flusso. */
function istantaneaFirmata(entity) {
  return percorsoFirmato(`istantanea:${entity}`, percorsoDellIstantanea(entity));
}

/* Una telecamera «dal vivo»: il flusso continuo, appeso all'immagine una volta
 * sola.
 *
 * Un MJPEG e' una risposta che non finisce: riassegnare `src` la chiude e la
 * riapre, e il cronometro del muro passa ogni quattro secondi. Percio' qui si
 * guarda prima se quel flusso e' gia' quello appeso, e in quel caso non si
 * tocca niente — l'immagine si sta gia' muovendo da sola. */
async function avviaIlFlusso(camera, image, picture, registry = state.cameraUrls) {
  const indirizzo = flussoDaIstantanea(picture) || (await flussoFirmato(camera.entity));
  if (!indirizzo) return false;
  if (stessoFlusso(image, indirizzo)) return true;
  image.dataset.dmCameraStream = indirizzo;
  image.dataset.dmCameraEntity = camera.entity;
  if (image.dataset.dmCameraState !== "ready") image.dataset.dmCameraState = "loading";
  image.onload = () => segnaFotogramma(image);
  image.onerror = () => {
    /* Il flusso non e' partito (#294).
     *
     * Qui si toglieva solo il segno e si lasciava l'immagine com'era: con
     * dentro un indirizzo che non ha risposto — cioe' un'immagine rotta, che
     * su iPhone e' «un quadratino azzurro» — e al giro dopo la si richiedeva
     * uguale, ogni quattro secondi. Una telecamera in cloud che dorme non
     * risponde al primo colpo, e cosi' non rispondeva mai.
     *
     * Adesso il flusso si mette in pausa per un minuto e al suo posto torna
     * l'istantanea, che per quelle telecamere arriva quasi sempre. Allo
     * scadere si riprova: nel frattempo la telecamera puo' essersi svegliata. */
    delete image.dataset.dmCameraStream;
    mettiInPausaIlFlusso(image);
    image.dataset.dmCameraState = "unavailable";
    ripiegaSullIstantanea(camera, image, registry);
  };
  image.src = indirizzo;
  return true;
}

/* L'indirizzo da cui prendere un fotogramma di questa telecamera.
 *
 * La foto pubblicata da Home Assistant quando c'e'; altrimenti la stessa porta
 * chiamata per nome e firmata dal socket (#516). Chi non ha ne' l'una ne'
 * l'altra — la presa e' chiusa, o l'entita' non esiste — torna vuoto, e chi
 * chiama lo dichiara. */
async function indirizzoDelFotogramma(camera, picture) {
  return picture || (await istantaneaFirmata(camera.entity));
}

/* L'istantanea al posto del flusso, quando il flusso non c'e' piu'. */
function ripiegaSullIstantanea(camera, image, registry = state.cameraUrls) {
  const picture = clean(allStates()?.[camera.entity]?.attributes?.entity_picture);
  if (picture) {
    caricaIstantanea(camera, image, registry, picture).catch(() => {});
    return true;
  }
  indirizzoDelFotogramma(camera, "")
    .then((indirizzo) => indirizzo && caricaIstantanea(camera, image, registry, indirizzo))
    .catch(() => {});
  return true;
}

export async function loadCameraFrame(camera, image, registry = state.cameraUrls) {
  if (!image) return false;
  const current = allStates()?.[camera.entity];
  const picture = clean(current?.attributes?.entity_picture);
  const istantanea = await indirizzoDelFotogramma(camera, picture);
  /* Chi e' stato messo dal vivo prende il flusso, e da li' in poi si muove da
   * solo: il resto di questa funzione e' il mestiere dei fotogrammi. Un flusso
   * appena caduto pero' resta in pausa (#294): per un minuto la tessera vive
   * di istantanee, e poi ci si riprova. */
  if (vuoleIlVivo(camera)) {
    /* L'istantanea prima, come rete sotto: il flusso di una telecamera che
     * dorme arriva dopo dieci secondi, e fino ad allora la tessera resterebbe
     * un rettangolo nero. Il browser tiene a schermo la foto finche' il
     * primo fotogramma del flusso non e' arrivato davvero. */
    if (istantanea && image.dataset.dmCameraState !== "ready" && !image.dataset.dmCameraStream)
      await caricaIstantanea(camera, image, registry, istantanea);
    /* Il video vero, quando Home Assistant dichiara una strada — WebRTC o
     * HLS: per una telecamera in cloud il MJPEG e' una foto ferma. */
    if (await provaIlVideo(camera, image)) return true;
    /* Al flusso si passa la foto VERA, non quella che ci siamo firmati: una
     * firma vale per il percorso che e' stato firmato, e il percorso del
     * flusso e' un altro. Senza foto ci pensa `flussoFirmato`. */
    if (!flussoInPausa(image) && (await avviaIlFlusso(camera, image, picture, registry))) return true;
  } else if (
    image.dataset.dmSoloVideo ||
    !istantanea ||
    (image.dataset.dmCameraState === "unavailable" && !image.dataset.dmCameraFrame)
  ) {
    /* Una telecamera che la foto non la da' (#164): la Ring `…_live_view` sa
     * solo il WebRTC, il proxy risponde con un errore e la tessera restava su
     * «in attesa del fotogramma» per sempre, mentre il popup — che la strada
     * la chiede a Home Assistant — si vedeva. Quando la foto non arriva si
     * prova la stessa strada, muta. Chi le foto le da' non arriva mai qui; e
     * un video caduto va in pausa, e intanto si torna alle foto. */
    if (await provaIlVideo(camera, image)) {
      image.dataset.dmSoloVideo = "1";
      return true;
    }
    /* Il segno si toglie a chi una strada per il video non ce l'ha, non a chi
     * e' solo in pausa. Lo si toglieva sempre: e una telecamera di solo video
     * caduta una volta — basta un attimo di rete — non ci riprovava mai piu'.
     * Il fotogramma mostrato la lasciava «pronta», la foto continuava a non
     * arrivare, e nessuna delle tre condizioni qui sopra tornava vera: la
     * tessera restava nera fino a ricaricare la pagina. Adesso, finita la
     * pausa, il segno e' ancora li' e il video riparte. */
    if (!videoInPausa(image)) delete image.dataset.dmSoloVideo;
  }
  if (image.dataset.dmCameraStream) delete image.dataset.dmCameraStream;
  if (!istantanea) {
    image.dataset.dmCameraState = "unavailable";
    return false;
  }
  return caricaIstantanea(camera, image, registry, istantanea);
}

/* Le istantanee in viaggio, una per immagine (le telecamere nere nell'app).
 *
 * «Nell'app le telecamere sono tutte nere, a casa e fuori.» La finestra delle
 * telecamere chiede i fotogrammi a ogni ridisegno della Home, e la Home si
 * ridisegna a ogni cambio di stato: in una casa vera, piu' volte al secondo.
 * Ogni richiesta metteva nell'immagine un indirizzo nuovo (`dm_t`), e un
 * indirizzo nuovo **interrompe** quello che l'immagine stava scaricando.
 * Dentro Home Assistant una foto arriva in qualche decimo e il gioco non si
 * vedeva; nell'app passa dal ponte, dal Supervisor e dal filo — secondi, per
 * una telecamera RTSP — e non ne arrivava nessuna: settantaquattro richieste
 * in dodici secondi, quattro risposte, nessun fotogramma a schermo. Il nero
 * e' l'immagine «non pronta», a opacita' zero.
 *
 * Adesso un'istantanea che sta viaggiando non si interrompe: chi la richiede
 * nel frattempo trova il viaggio in corso e aspetta quello. Oltre mezzo
 * minuto un viaggio si da' per perso e se ne parte un altro. */
const inViaggio = new WeakMap();
const VIAGGIO_MASSIMO_MS = 30_000;

/** Se per quell'immagine c'e' gia' un'istantanea in viaggio. */
export function istantaneaInViaggio(image, adesso = Date.now()) {
  const viaggio = image ? inViaggio.get(image) : null;
  return Boolean(viaggio && adesso - viaggio.dal < VIAGGIO_MASSIMO_MS);
}

/* Un fotogramma, preso dal proxy di Home Assistant e messo nell'immagine. */
async function caricaIstantanea(camera, image, registry, picture) {
  const adesso = Date.now();
  const gia = inViaggio.get(image);
  if (gia && gia.entity === camera.entity && adesso - gia.dal < VIAGGIO_MASSIMO_MS) return true;
  const url = cacheBusted(picture);
  const chiave = chiaveImmagine(image, camera.entity);
  ripulisciChiaviMorte(registry);
  const stessaTelecamera = image.dataset.dmCameraEntity === camera.entity;
  image.dataset.dmCameraEntity = camera.entity;
  /* Il fotogramma di prima resta a schermo finche' non arriva quello nuovo.
   *
   * Qui si dichiarava «loading» a ogni giro, e il foglio di stile porta a zero
   * l'opacita' di un'immagine che non e' pronta: sopra un fondo quasi nero,
   * ogni aggiornamento diventava un lampo di buio e poi l'immagine — «va in
   * continuo refresh nero e poi immagine». Una telecamera che sta gia'
   * mostrando qualcosa continua a mostrarlo mentre si scarica il seguito. */
  if (!stessaTelecamera || image.dataset.dmCameraState !== "ready")
    image.dataset.dmCameraState = "loading";

  const viaggio = { entity: camera.entity, dal: adesso };
  inViaggio.set(image, viaggio);
  const arrivato = () => {
    if (inViaggio.get(image) === viaggio) inViaggio.delete(image);
  };

  /* La foto si scarica a parte e si posa solo quando e' arrivata tutta: il
   * fotogramma di prima resta a schermo, e un altro giro non la interrompe.
   *
   * Con un gettone vero lo si mette nell'intestazione; senza — la plancia
   * ospitata, dentro Home Assistant o dentro l'app — la domanda parte com'e',
   * dallo stesso indirizzo della pagina: `entity_picture` ha gia' il suo
   * gettone, e un percorso firmato la sua firma. Mandare il gettone finto
   * come `Bearer` vorrebbe dire farsi rispondere 401. */
  const token = gettoneDiAccesso();
  if (typeof root.fetch === "function") {
    try {
      const response = await root.fetch(url, {
        ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
        cache: "no-store",
        credentials: "same-origin",
      });
      if (response.ok) {
        const blob = await response.blob();
        const objectUrl = root.URL?.createObjectURL?.(blob);
        if (objectUrl) {
          arrivato();
          /* Nel frattempo e' partito un flusso: la foto non gli passa sopra. */
          if (image.dataset.dmCameraStream) {
            try {
              root.URL?.revokeObjectURL?.(objectUrl);
            } catch (_error) {}
            return true;
          }
          replaceCameraObjectUrl(chiave, objectUrl, registry);
          image.onload = null;
          image.onerror = null;
          image.src = objectUrl;
          segnaFotogramma(image);
          return true;
        }
      } else {
        /* La casa ha detto no (una telecamera che non e' tua, un gettone
         * scaduto) o non ha risposto: l'immagine non ci riproverebbe meglio,
         * e la prossima domanda arriva col prossimo giro. */
        arrivato();
        if (image.dataset.dmCameraState !== "ready") image.dataset.dmCameraState = "unavailable";
        return false;
      }
    } catch (_error) {
      /* Una domanda che il browser non lascia fare (un'altra origine): resta
       * la strada dell'immagine, qui sotto. */
    }
  }

  image.onload = () => {
    arrivato();
    segnaFotogramma(image);
  };
  image.onerror = () => {
    arrivato();
    image.dataset.dmCameraState = "unavailable";
  };
  replaceCameraObjectUrl(chiave, url, registry);
  image.src = url;
  return true;
}

function loadCameraImage(camera) {
  return loadCameraFrame(camera, doc?.getElementById(cameraSlug(camera)));
}

/* I flussi che si sono fermati (#294).
 *
 * «Si blocca la visione.» Un MJPEG che smette di spingere fotogrammi non da'
 * nessun errore: l'immagine resta sull'ultimo, con LIVE acceso sopra. Ogni
 * dieci secondi si guarda se i pixel di ogni flusso cambiano; se un flusso e'
 * uguale a se stesso da mezzo minuto lo si molla, si torna alle istantanee e
 * fra un minuto si riprova. La regola sta in `core/flusso-fermo.js`; qui c'e'
 * solo la tela su cui misurare. */
export function sorvegliaIFlussi(adesso = Date.now()) {
  /* I video delle tessere, allo stesso passo: uno che non dipinge non resta
   * sopra la foto. Sta prima dei freni dei flussi MJPEG, che sono altri. */
  try {
    sorvegliaIVideo(adesso);
  } catch (_error) {}
  if (!doc || state.sorveglianzaNegata) return 0;
  if (adesso - state.ultimoSguardo < OGNI_SGUARDO_MS) return 0;
  state.ultimoSguardo = adesso;
  const vive = [...(doc.querySelectorAll?.("img[data-dm-camera-stream]") || [])].filter(
    (image) => image.dataset.dmCameraState === "ready",
  );
  if (!vive.length) return 0;
  state.sorveglianza ||= creaSorveglianza();
  let fermate = 0;
  for (const image of vive) {
    const chiave = chiaveImmagine(image, clean(image.dataset.dmCameraEntity));
    let impronta = "";
    try {
      state.tela ||= doc.createElement("canvas");
      state.tela.width = LATO_IMPRONTA;
      state.tela.height = LATO_IMPRONTA;
      const tela = state.tela.getContext("2d", { willReadFrequently: true });
      tela.drawImage(image, 0, 0, LATO_IMPRONTA, LATO_IMPRONTA);
      impronta = improntaDeiPixel(tela.getImageData(0, 0, LATO_IMPRONTA, LATO_IMPRONTA).data);
    } catch (_error) {
      /* Una tela che non si lascia leggere — un'immagine di un'altra origine
       * la sporca — non si legge piu': la sorveglianza si spegne e i flussi
       * restano come sono, che e' esattamente com'era prima. */
      state.sorveglianzaNegata = true;
      return fermate;
    }
    if (state.sorveglianza.osserva(chiave, impronta, adesso) !== "fermo") continue;
    state.sorveglianza.dimentica(chiave);
    delete image.dataset.dmCameraStream;
    mettiInPausaIlFlusso(image, adesso);
    const entity = clean(image.dataset.dmCameraEntity);
    const camera = telecamereVive().find((voce) => voce.entity === entity) || { entity };
    ripiegaSullIstantanea(camera, image, state.cameraUrls);
    fermate += 1;
  }
  return fermate;
}

function securityVisible() {
  return Boolean(doc?.getElementById("page-security")?.classList.contains("active"));
}

/* Dove sta la tessera di una telecamera, adesso (`core/tessera-in-vista.js`).
 * Un'immagine che non sa dire dov'e' — una prova senza browser — sta dentro. */
function doveSta(image) {
  if (typeof image?.getBoundingClientRect !== "function") return "dentro";
  let rettangolo = null;
  try {
    rettangolo = image.getBoundingClientRect();
  } catch (_error) {
    return "dentro";
  }
  return doveStaLaTessera(rettangolo, {
    alto: root.innerHeight || doc?.documentElement?.clientHeight,
    largo: root.innerWidth || doc?.documentElement?.clientWidth,
  });
}

/* Quando e' stato chiesto l'ultimo fotogramma di ogni immagine: chi scorre
 * non fa ripartire una domanda appena fatta. */
const chiestaIl = new WeakMap();

/* Le telecamere a cui chiedere un fotogramma in questo giro.
 *
 * `force` le chiede tutte: e' il primo giro di un muro appena costruito, o di
 * una pagina appena aperta. Il cronometro chiede solo quelle che si vedono; e
 * chi ha appena finito di scorrere (`soloNuove`) solo quelle che si vedono e
 * che non sono state chieste da un giro intero. */
function telecamereDaChiedere(
  cameras,
  { force = false, soloNuove = false } = {},
  adesso = Date.now(),
) {
  if (force) return cameras;
  return cameras.filter((camera) => {
    const image = doc?.getElementById(cameraSlug(camera));
    if (!image) return true;
    if (!vaChiestoIlFotogramma(doveSta(image), Boolean(image.dataset.dmCameraFrame))) return false;
    return !soloNuove || adesso - (chiestaIl.get(image) || 0) >= CAMERA_REFRESH_MS;
  });
}

export async function refreshCameraThumbnails({ force = false, soloNuove = false } = {}) {
  if (!doc || (!force && !securityVisible())) return false;
  const cameras = telecamereVive();
  if (!cameras.length) return false;
  const grid = doc.getElementById("cam-grid");
  if (grid && !grid.querySelector(".cam-card") && typeof root.buildCamCards === "function") {
    // Reentrancy guard: the wall owner calls back here as soon as it has built
    // its cards, and building them from inside that call would loop.
    if (!state.building) {
      state.building = true;
      try {
        root.buildCamCards();
      } finally {
        state.building = false;
      }
    }
  }
  /* Le capacita' delle telecamere, richieste col muro aperto (#164). Quelle
   * dell'avvio possono essere cadute — il filo con Home Assistant non era
   * ancora pronto — e nessuno le richiedeva piu': senza, la Ring del muro
   * non provava mai il video dal vivo e restava su «In attesa del
   * fotogramma», mentre nel dettaglio, che le richiede sempre, si vedeva.
   * La pausa di mezzo minuto fra una domanda e l'altra la tiene
   * `chiediLeCapacita`, e le tessere da sole continuano a non chiederne. */
  chiediLeCapacitaDiTutte();
  /* Solo le tessere che si vedono (la CPU del server di casa): ogni
   * fotogramma e' Home Assistant che lo tira fuori dal flusso, e quello di una
   * tessera sotto lo schermo non lo guarda nessuno. Lo stesso per i video:
   * fuori vista da un po', si fermano sull'ultimo fotogramma. */
  const adesso = Date.now();
  const daChiedere = telecamereDaChiedere(cameras, { force, soloNuove }, adesso);
  for (const camera of daChiedere) {
    const image = doc.getElementById(cameraSlug(camera));
    if (image) chiestaIl.set(image, adesso);
  }
  if (!force) fermaIVideoFuoriVista((image) => doveSta(image) === "dentro", adesso);
  await Promise.all(daChiedere.map(loadCameraImage));
  // However the page was reached — a tab, a card, a restored session — asking
  // for frames is also what arms the timer that keeps them coming.
  syncCameraTimer();
  return true;
}

/* A camera frame is a still picture fetched over and over: nothing in Home
 * Assistant pushes a new one, and the entity state stays "idle" while the view
 * changes completely. Losing the legacy 4s timer therefore left the wall on
 * whatever frame happened to load first — and on a wall rebuilt right after
 * that first load, on no frame at all, which is a grid of black rectangles.
 *
 * The timer is back, but only while the Sicurezza page is actually on screen:
 * off it, and on a hidden tab, and on a parked plancia, nothing is fetched.
 *
 * Quattro secondi, e non meno: ogni fotogramma e' Home Assistant che tira
 * un'immagine dal flusso della telecamera: e' lavoro del server di casa — il
 * mini PC — moltiplicato per quante telecamere ci sono sul muro. Quattro
 * secondi e' il passo del guscio storico, abbastanza fitto perche' un muro di
 * istantanee si muova e abbastanza largo da non tenere il server occupato a
 * decodificare video per una pagina che si guarda qualche minuto. Chi ha
 * WebRTC o HLS non paga niente di tutto questo: quella telecamera il video ce
 * l'ha davvero (`loadCameraFrame` torna dal video vivo prima di chiedere
 * qualunque istantanea), e il cronometro le passa accanto senza toccarla. */
const CAMERA_REFRESH_MS = 4000;

function stopCameraTimer() {
  /* Via dalla pagina, i video si spengono: una connessione WebRTC per
   * telecamera che nessuno guarda e' banda buttata. */
  fermaIVideo();
  if (!state.cameraTimer) return;
  root.clearInterval?.(state.cameraTimer);
  state.cameraTimer = 0;
}

export function syncCameraTimer() {
  const wanted = securityVisible() && planciaVisibile() && telecamereVive().length > 0;
  if (!wanted) {
    stopCameraTimer();
    return false;
  }
  if (state.cameraTimer) return true;
  state.cameraTimer =
    root.setInterval?.(() => {
      if (!securityVisible() || !planciaVisibile()) {
        stopCameraTimer();
        return;
      }
      sorvegliaIFlussi();
      refreshCameraThumbnails();
    }, CAMERA_REFRESH_MS) || 0;
  return Boolean(state.cameraTimer);
}

function installCameraOwner() {
  // The legacy timer refreshed every camera every 4s whatever page was open and
  // whatever the tab was doing. Ours is armed by visibility instead.
  if (root.camInterval) {
    root.clearInterval?.(root.camInterval);
    root.camInterval = null;
  }
  const current = root.refreshCameras;
  if (typeof current === "function" && !current.__dmLiveUiCameraOwner) {
    state.previousCameraRefresh ||= current;
    function refreshCamerasCanonical() {
      return refreshCameraThumbnails({ force: true });
    }
    refreshCamerasCanonical.__dmLiveUiCameraOwner = true;
    refreshCamerasCanonical.__dmPrevious = current;
    root.refreshCameras = refreshCamerasCanonical;
  }
  return typeof root.refreshCameras === "function";
}

function syncVisibleLiveUi() {
  state.frame = 0;
  syncLightsAlert();
  syncOpenLightsPopup();
  syncCameraTimer();
  if (securityVisible()) refreshCameraThumbnails();
}

export function scheduleLiveUiSync() {
  if (state.frame) return;
  const run = () => syncVisibleLiveUi();
  state.frame = root.requestAnimationFrame?.(run) || root.setTimeout?.(run, 0) || 0;
}

export function installLiveUiSection() {
  if (!doc) return;
  installCameraOwner();
  scheduleLiveUiSync();
  if (state.installed) return;
  state.installed = true;

  for (const eventName of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "pageshow",
  ]) {
    root.addEventListener?.(eventName, () => {
      installCameraOwner();
      scheduleLiveUiSync();
    });
  }

  /* Le luci si', le telecamere no.
   *
   * Un cambio di stato di una telecamera — il movimento rilevato, un attributo
   * che si aggiorna — non porta con se' nessun fotogramma nuovo: chiederne uno
   * li' voleva dire far tirare a Home Assistant un'immagine dal flusso a ogni
   * notifica, in piu' del cronometro che gia' lo fa. Su una telecamera che
   * vede passare qualcuno erano decine di richieste al minuto al server di
   * casa per un muro che si aggiorna comunque ogni quattro secondi. Il
   * cronometro basta; qui restano le luci, che dal loro stato si disegnano
   * davvero. */
  root.addEventListener?.("dashboardmodern:state-changed", (event) => {
    if (!liveUiEventTargets(event).lights) return;
    syncLightsAlert();
    syncOpenLightsPopup();
  });

  doc.addEventListener("visibilitychange", () => {
    syncCameraTimer();
    if (planciaVisibile() && securityVisible()) refreshCameraThumbnails();
  });

  /* Chi scorre il muro porta in vista tessere che il cronometro stava
   * saltando: appena il dito si ferma si chiedono, senza aspettare il giro
   * dopo. Lo scorrimento non risale la pagina — a scorrere e' il corpo — e
   * percio' lo si ascolta in discesa, dal documento. */
  doc.addEventListener(
    "scroll",
    () => {
      if (!state.cameraTimer) return;
      root.clearTimeout?.(state.dopoLoScorrimento);
      state.dopoLoScorrimento = root.setTimeout?.(() => {
        state.dopoLoScorrimento = 0;
        if (state.cameraTimer && securityVisible() && planciaVisibile())
          refreshCameraThumbnails({ soloNuove: true });
      }, 250);
    },
    { capture: true, passive: true },
  );

  doc.addEventListener(
    "click",
    (event) => {
      if (event.target?.closest?.('[data-tab="security"]')) {
        // The wall owner rebuilds its cards on the same click, and a frame
        // written into an <img> that is about to be replaced is a frame lost —
        // which is what left every camera black. The refresh is scheduled after
        // that rebuild, and the wall asks for one itself whenever it rebuilds.
        root.setTimeout?.(() => {
          installCameraOwner();
          syncCameraTimer();
          refreshCameraThumbnails({ force: true });
        }, 0);
      }
      if (event.target?.closest?.('[data-tab="home"]')) root.queueMicrotask?.(syncLightsAlert);
    },
    true,
  );
}

if (doc?.readyState === "loading") {
  doc.addEventListener("DOMContentLoaded", installLiveUiSection, { once: true });
} else {
  senzaCadere(installLiveUiSection);
}
