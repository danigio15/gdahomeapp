/* Che flussi sa fare ogni telecamera: lo si chiede a Home Assistant.
 *
 * «A seguito del [Bug]: Continuano i problemi con Cam Arlo #418 continuano ad
 * esserci problemi in quanto si vede un'anteprima ma le live non partono da
 * nessuna schermata» (#502).
 *
 * La plancia sceglie la strada del video da quello che Home Assistant dichiara
 * della telecamera, e lo leggeva da un attributo dello stato:
 * `frontend_stream_type`. Quell'attributo Home Assistant l'ha dichiarato
 * superato nel dicembre 2024 e l'ha TOLTO nella 2025.6 — dalla 2025.6 in poi
 * negli attributi non c'è più. Chi lo leggeva concludeva che nessuna
 * telecamera sa trasmettere: né WebRTC né HLS, quindi il proxy dei fotogrammi
 * e poi le istantanee. È per questo che si vedeva l'anteprima e la live non
 * partiva «da nessuna schermata», e su ogni telecamera, non solo sulle Arlo.
 *
 * Al posto dell'attributo Home Assistant ha messo una domanda:
 * `camera/capabilities`, che torna `frontend_stream_types`. È la stessa che fa
 * la sua finestra per decidere che lettore montare, ed è questa che si fa qui.
 *
 * Si chiede una volta per telecamera, e si chiede per TUTTE appena la plancia
 * è in piedi invece che al primo tocco: la risposta deve essere già in mano
 * quando qualcuno apre il popup, o la prima apertura sceglierebbe la strada al
 * buio. È una domanda piccola e sono poche telecamere; si tengono in memoria e
 * non si scrivono da nessuna parte, perché la risposta cambia quando cambia
 * l'impianto — go2rtc che compare, un'integrazione che si aggiorna — e una
 * risposta vecchia salvata varrebbe meno di nessuna risposta.
 *
 * Se la domanda non si può fare — un Home Assistant più vecchio che non la
 * conosce, il ponte che la rifiuta — non si insiste e non si rompe niente:
 * chi sceglie la strada ha altre due fonti, e sono scritte in
 * `core/strategie-telecamera.js`.
 */
import { chiediAHomeAssistant, clean, readJson, root } from "./shared.js";

const KEY = "__DASHBOARDMODERN_TELECAMERA_CAPACITA__";
const state = (root[KEY] ||= {
  installed: false,
  /* entity → { frontend_stream_types: [...] } quando ha risposto, oppure
   * `{ caduta: quando }` quando la domanda è stata fatta e non ha risposto. */
  dette: new Map(),
  /* entity → la domanda che sta viaggiando: chi arriva mentre viaggia la
   * aspetta, invece di rifarla o di andare avanti senza. */
  inCorso: new Map(),
});

/** Quanto si aspetta una risposta: è una domanda piccola, non un flusso. */
const ATTESA = 6000;

/* Quanto si aspetta prima di richiedere a chi non ha risposto.
 *
 * Una risposta mancata non è una risposta definitiva: la prima domanda parte
 * appena la plancia è in piedi, e può correre contro il socket che si sta
 * ancora alzando. Segnata come «non lo so» per sempre, quella telecamera
 * restava sul ripiego fino al ricaricamento della pagina — cioè proprio la
 * situazione che questa sezione esiste per togliere.
 *
 * Ma nemmeno si richiede a ogni giro: un Home Assistant che quella domanda non
 * ce l'ha risponde «no» ogni volta, e chiederglielo ogni due secondi sarebbe
 * rumore sul socket per sempre. Mezzo minuto è la distanza fra le due cose: un
 * socket che torna su si riprende la risposta al primo evento utile, e chi
 * dice no lo dice al massimo due volte al minuto. */
const RIPROVA_DOPO = 30_000;

/** Se a questa telecamera si può richiedere: non ha mai risposto, ed è passato abbastanza. */
function siPuoRichiedere(entity, adesso) {
  const detta = state.dette.get(entity);
  if (detta === undefined) return true;
  if (detta && typeof detta === "object" && Array.isArray(detta.frontend_stream_types))
    return false;
  const quando = Number(detta?.caduta) || 0;
  return adesso - quando >= RIPROVA_DOPO;
}

/** Le telecamere configurate, così come le legge il resto della plancia. */
function telecamereDiCasa() {
  try {
    const lette = root.getCameras?.();
    if (Array.isArray(lette)) return lette;
  } catch (_errore) {}
  const salvate = readJson("cd_cameras", []);
  return Array.isArray(salvate) ? salvate : [];
}

function entitaDelle(righe) {
  const viste = new Set();
  for (const riga of righe) {
    const entity = clean(riga?.entity || riga?.camera_entity);
    if (entity.startsWith("camera.")) viste.add(entity);
  }
  return [...viste];
}

/**
 * Quello che Home Assistant ha detto di questa telecamera, o `null`.
 *
 * `null` vuol dire «non lo so»: o non si è ancora chiesto, o la domanda non ha
 * avuto risposta. Chi sceglie la strada tratta i due casi allo stesso modo — si
 * arrangia con quello che c'è negli attributi — e a tenerli separati è
 * `siPuoRichiedere`, che di una domanda caduta si segna l'ora e la rifà più
 * tardi invece di insistere subito o di non riprovare mai più.
 */
export function capacitaDellaTelecamera(entity) {
  const detta = state.dette.get(clean(entity));
  return Array.isArray(detta?.frontend_stream_types) ? detta : null;
}

/** Se Home Assistant ha risposto davvero: una domanda caduta non conta. */
export function capacitaChieste(entity) {
  return Boolean(capacitaDellaTelecamera(entity));
}

/**
 * Chiede le capacità di una telecamera, una volta sola.
 *
 * `forza` è per chi apre il popup (#164). Il mezzo minuto di pausa dopo una
 * domanda caduta tiene il socket pulito dai giri di fondo, ma chi tocca una
 * telecamera la vuole vedere adesso: se la prima domanda era partita contro un
 * socket ancora in piedi a metà, per trenta secondi il popup sceglieva al buio
 * — e al buio una Ring non ha nessuna strada, perché la sua è il WebRTC che
 * solo questa risposta dichiara.
 *
 * Per lo stesso motivo una domanda già in viaggio si aspetta. La prima parte
 * appena la plancia è in piedi, e chi apre il popup in quei secondi trovava
 * «in corso» e sceglieva senza: la domanda era fatta, la risposta arrivava un
 * attimo dopo, e intanto la Ring era già finita sull'HLS che non ha.
 */
export async function chiediLeCapacita(entity, adesso = Date.now(), { forza = false } = {}) {
  const cercata = clean(entity);
  if (!cercata.startsWith("camera.")) return null;
  const inViaggio = state.inCorso.get(cercata);
  if (inViaggio) return inViaggio;
  if (capacitaChieste(cercata) || (!forza && !siPuoRichiedere(cercata, adesso)))
    return capacitaDellaTelecamera(cercata);
  const domanda = chiedi(cercata).finally(() => state.inCorso.delete(cercata));
  state.inCorso.set(cercata, domanda);
  return domanda;
}

async function chiedi(cercata) {
  try {
    const risposta = await chiediAHomeAssistant(
      { type: "camera/capabilities", entity_id: cercata },
      ATTESA,
    );
    /* La risposta è `{frontend_stream_types: [...]}`. Un Home Assistant che la
     * domanda non ce l'ha risponde con un errore, e finisce nel `catch`; uno
     * che risponde una forma che non ci si aspetta vale come un «non lo so». */
    const tipi = risposta?.frontend_stream_types;
    const elenco = tipi instanceof Set ? [...tipi] : Array.isArray(tipi) ? tipi : null;
    state.dette.set(
      cercata,
      elenco ? { frontend_stream_types: elenco } : { caduta: Date.now() },
    );
  } catch (_errore) {
    /* Chiesto, niente risposta: si segna QUANDO, non solo che è andata male.
     * Fra mezzo minuto si potrà richiedere — un socket che si riprende deve
     * poter dare la risposta che la prima volta non è arrivata — ma non
     * prima, così chi la domanda non ce l'ha non se la sente ripetere in
     * continuazione. */
    state.dette.set(cercata, { caduta: Date.now() });
  }
  return capacitaDellaTelecamera(cercata);
}

/**
 * Quello che si sa di questa telecamera, aspettando la risposta se la domanda
 * è in viaggio — ma senza farne partire una nuova.
 *
 * È per le tessere dal vivo (#164), che si ridisegnano di continuo: una
 * domanda a ogni giro sarebbe rumore sul socket, e a richiedere ci pensano già
 * i giri di fondo. Ma quella partita all'avvio sì, la si aspetta: la tessera
 * arriva spesso proprio in quei secondi, e senza la risposta una Ring prova
 * l'HLS che non ha e resta ferma un minuto prima di riprovare.
 */
export async function capacitaInArrivo(entity) {
  const cercata = clean(entity);
  const inViaggio = state.inCorso.get(cercata);
  if (inViaggio) await inViaggio.catch(() => null);
  return capacitaDellaTelecamera(cercata);
}

/** Le chiede per tutte le telecamere che ancora non l'hanno detto. */
export function chiediLeCapacitaDiTutte(adesso = Date.now()) {
  for (const entity of entitaDelle(telecamereDiCasa())) {
    if (state.inCorso.has(entity) || !siPuoRichiedere(entity, adesso)) continue;
    chiediLeCapacita(entity, adesso).catch(() => {});
  }
}

/* ── il video dritto dal go2rtc di casa ───────────────────────────────── */

/* Quali telecamere il go2rtc di casa le dà dritte.
 *
 * «Telecamere nella plancia: falle prendere direttamente da go2rtc invece che
 * dalle entità telecamera di Home Assistant.» Dov'è go2rtc lo sa l'add-on
 * (una casella nella sua scheda), e quali telecamere ha lo dice lui:
 * `ponte/go2rtc/stato` torna l'elenco, fra quelle che la pagina nomina, di
 * quelle che a chi guarda si possono dare da lì. È un'altra cosa che una
 * telecamera «sa fare», e sta qui con le altre.
 *
 * Tre silenzi, e nessuno è un errore:
 *
 *   · la plancia senza add-on, o un add-on di prima: il comando non lo
 *     conosce nessuno, e non lo si richiede più fino al ricaricamento;
 *   · la casella vuota: `acceso: false`, e si richiede ogni tanto — chi la
 *     riempie deve vedere le telecamere cambiare senza ricaricare;
 *   · il socket che non c'è ancora: si riprova al giro dopo.
 *
 * In tutti e tre l'elenco è vuoto, e le telecamere fanno la strada di sempre. */
state.dirette ||= {
  telecamere: new Set(),
  /* Le telecamere chieste oltre a quelle della scheda Telecamere: il pannello
   * a muro e la Home ne mostrano anche di non configurate. */
  altre: new Set(),
  chieste: new Set(),
  chiestoIl: 0,
  inCorso: null,
  senza: false,
  /* Se nell'add-on l'indirizzo di go2rtc c'è: `null` finché non l'ha detto. */
  acceso: null,
  reteCadutaIl: 0,
  cadute: new Map(),
  /* Le telecamere a cui go2rtc ha risposto senza video, e quando. */
  mute: new Map(),
  /* La telecamera che il popup sta guardando dritta da go2rtc, se ce n'è una. */
  nelPopup: "",
};
state.dirette.mute ||= new Map();

/** Ogni quanto si richiede all'add-on: l'elenco cambia quando chi installa tocca go2rtc. */
export const DIRETTE_OGNI = 60_000;
/* Per quanto non si riprova la diretta dopo che il video non si è collegato.
 *
 * Il video dritto viaggia fra chi guarda e go2rtc: da fuori casa quella strada
 * non c'è, e lo si scopre aspettando. Pagare quell'attesa a ogni telecamera
 * aperta sarebbe peggio di non avere la diretta: la si paga una volta, e per
 * dieci minuti si va dalla strada di Home Assistant. Quando la rete torna
 * (`online`) si riprova subito: è il telefono che è rientrato in casa. */
export const PAUSA_DELLA_RETE = 10 * 60_000;
/** E per quanto non la si riprova su UNA telecamera a cui go2rtc ha detto di no. */
export const PAUSA_DELLA_TELECAMERA = 60_000;
/* E per quanto su una a cui go2rtc ha risposto SENZA video: non è un inciampo
 * che passa da solo, è come trasmette la telecamera (di solito H.265, che
 * questo browser non legge). Riprovarla a ogni apertura sarebbe una trattativa
 * buttata ogni volta; ogni dieci minuti basta a chi nel frattempo ha cambiato
 * il flusso in go2rtc, e chi ricarica la pagina la riprova subito. */
export const PAUSA_SENZA_VIDEO = 10 * 60_000;

/** Se questa telecamera adesso si prende dritta da go2rtc. */
export function vaDiretta(entity, adesso = Date.now()) {
  const dirette = state.dirette;
  const cercata = clean(entity);
  if (!cercata || !dirette.telecamere.has(cercata)) return false;
  if (dirette.reteCadutaIl && adesso - dirette.reteCadutaIl < PAUSA_DELLA_RETE) return false;
  const muta = dirette.mute.get(cercata);
  if (muta && adesso - muta < PAUSA_SENZA_VIDEO) return false;
  const caduta = dirette.cadute.get(cercata);
  return !(caduta && adesso - caduta < PAUSA_DELLA_TELECAMERA);
}

/**
 * La diretta non è andata.
 *
 * `rete: true` quando la trattativa è riuscita ma il video non si è collegato:
 * non è la telecamera, è la strada fra chi guarda e go2rtc, e vale per tutte.
 * Altrimenti è questa telecamera — go2rtc non la raggiunge, o non la conosce
 * più — e le altre restano dirette. `senzaVideo: true` quando go2rtc ha
 * risposto ma di immagini non ne manda: è lei anche qui, e per più tempo
 * (`PAUSA_SENZA_VIDEO`).
 */
export function laDirettaNonVa(
  entity,
  { rete = false, senzaVideo = false } = {},
  adesso = Date.now(),
) {
  if (senzaVideo) state.dirette.mute.set(clean(entity), adesso);
  else if (rete) state.dirette.reteCadutaIl = adesso;
  else state.dirette.cadute.set(clean(entity), adesso);
}

/** La diretta è andata: la strada c'è, e si smette di evitarla. */
export function laDirettaVa(entity) {
  state.dirette.reteCadutaIl = 0;
  state.dirette.cadute.delete(clean(entity));
  state.dirette.mute.delete(clean(entity));
}

/** Il popup sta guardando questa telecamera dritta da go2rtc; `""` per nessuna. */
export function ilPopupGuardaDritta(entity = "") {
  state.dirette.nelPopup = clean(entity);
}

/**
 * Il popup guardava una diretta, collegata, e di immagini non ne ha viste.
 *
 * La risposta di go2rtc il video lo prometteva, e non è arrivato: un flusso
 * che il browser dice di leggere e poi non decodifica, o una telecamera che
 * non manda fotogrammi. Il popup scende da solo alla strada dopo; qui si
 * segna che per questa telecamera la diretta non si riprova a ogni apertura
 * — sarebbero ogni volta gli stessi secondi di nero. Torna `true` se c'era.
 */
export function laDirettaDelPopupNonSiVede(adesso = Date.now()) {
  const entity = state.dirette.nelPopup;
  if (!entity) return false;
  state.dirette.nelPopup = "";
  laDirettaNonVa(entity, { senzaVideo: true }, adesso);
  return true;
}

function telecamereDaChiedere() {
  return [...new Set([...entitaDelle(telecamereDiCasa()), ...state.dirette.altre])];
}

/**
 * Chiede all'add-on quali telecamere go2rtc le dà dritte.
 *
 * Una domanda per tutte, non una per telecamera, e non più di una al minuto:
 * `forza` è per chi sta aprendo adesso una telecamera di cui non si sa ancora.
 */
export function chiediLeDirette(
  adesso = Date.now(),
  { forza = false, ancheSenzaTelecamere = false } = {},
) {
  const dirette = state.dirette;
  if (dirette.inCorso) return dirette.inCorso;
  if (dirette.senza) return Promise.resolve(false);
  if (!forza && dirette.chiestoIl && adesso - dirette.chiestoIl < DIRETTE_OGNI)
    return Promise.resolve(false);
  const entita = telecamereDaChiedere();
  /* Senza telecamere non c'è niente da chiedere — tranne per la scheda delle
   * Telecamere, che deve dire se go2rtc è acceso anche a chi sta scrivendo la
   * prima (`ancheSenzaTelecamere`). */
  if (!entita.length && !ancheSenzaTelecamere) {
    dirette.telecamere = new Set();
    return Promise.resolve(false);
  }
  dirette.chiestoIl = adesso;
  dirette.inCorso = chiediAHomeAssistant({ type: "ponte/go2rtc/stato", entita }, ATTESA)
    .then(
      (risposta) => {
        const elenco = Array.isArray(risposta?.telecamere) ? risposta.telecamere : [];
        dirette.telecamere = new Set(elenco.map((una) => clean(una)).filter(Boolean));
        dirette.chieste = new Set(entita);
        dirette.acceso =
          typeof risposta?.acceso === "boolean" ? risposta.acceso : elenco.length ? true : null;
        return true;
      },
      (errore) => {
        dirette.telecamere = new Set();
        /* Chi il comando non lo conosce non lo conoscerà fra un minuto: Home
         * Assistant senza add-on, un add-on di prima, o il ponte del pannello
         * che non lo lascia passare. */
        const codice = clean(errore?.code);
        if (
          codice === "unknown_command" ||
          codice === "unknown_type" ||
          /not permitted/i.test(clean(errore?.message))
        )
          dirette.senza = true;
        /* Il socket non c'era ancora: non è una risposta, si richiede presto. */
        else if (clean(errore?.message) === "socket") dirette.chiestoIl = 0;
        else dirette.chieste = new Set(entita);
        return false;
      },
    )
    .finally(() => {
      dirette.inCorso = null;
    });
  return dirette.inCorso;
}

/**
 * Se questa telecamera va dritta, aspettando la risposta dell'add-on quando di
 * lei non si sa ancora niente.
 *
 * È per chi sta per aprire un video — una tessera dal vivo, il popup — e deve
 * scegliere la strada adesso: la domanda all'add-on è piccola e la risposta è
 * già pronta da lui, mentre scegliere senza vorrebbe dire far passare da Home
 * Assistant proprio il primo video, quello che si apre appena arrivati.
 */
export async function direttaInArrivo(entity, adesso = Date.now()) {
  const dirette = state.dirette;
  const cercata = clean(entity);
  if (!cercata.startsWith("camera.") || dirette.senza) return false;
  if (dirette.inCorso) await dirette.inCorso.catch(() => false);
  if (!dirette.chieste.has(cercata)) {
    if (!entitaDelle(telecamereDiCasa()).includes(cercata)) dirette.altre.add(cercata);
    await chiediLeDirette(adesso, { forza: true }).catch(() => false);
  }
  return vaDiretta(cercata, adesso);
}

/**
 * Che cosa si sa del video dritto da go2rtc, per dirlo nella scheda delle
 * Telecamere («non trovo l'opzione per abilitare go2rtc»).
 *
 *   · `acceso`  — nell'add-on l'indirizzo c'è; `telecamere` dice quante, fra
 *                 le `chieste`, go2rtc le dà dritte;
 *   · `spento`  — l'add-on c'è e la casella è vuota;
 *   · `senza`   — il comando non lo conosce nessuno: niente add-on, o uno di prima;
 *   · `ignoto`  — non l'ha ancora detto nessuno.
 *
 * `senzaVideo` conta quelle a cui go2rtc ha risposto senza immagini: passano
 * da Home Assistant, e chi configura deve saperlo.
 */
export function statoDelGo2rtcDiretto(adesso = Date.now()) {
  const dirette = state.dirette;
  const stato = dirette.senza
    ? "senza"
    : dirette.acceso === true
      ? "acceso"
      : dirette.acceso === false
        ? "spento"
        : "ignoto";
  /* Quante, fra quelle che go2rtc dà dritte, hanno risposto senza video. */
  let senzaVideo = 0;
  for (const [una, quando] of dirette.mute)
    if (dirette.telecamere.has(una) && adesso - quando < PAUSA_SENZA_VIDEO) senzaVideo += 1;
  return {
    stato,
    telecamere: dirette.telecamere.size,
    chieste: dirette.chieste.size,
    senzaVideo,
  };
}

/** Dimentica quello che si sapeva delle dirette: per le prove, e per chi cambia casa. */
export function scordaLeDirette() {
  const dirette = state.dirette;
  dirette.acceso = null;
  dirette.telecamere = new Set();
  dirette.altre = new Set();
  dirette.chieste = new Set();
  dirette.chiestoIl = 0;
  dirette.inCorso = null;
  dirette.senza = false;
  dirette.reteCadutaIl = 0;
  dirette.cadute = new Map();
  dirette.mute = new Map();
  dirette.nelPopup = "";
}

/** Dimentica quello che si sapeva: l'impianto è cambiato. */
export function scordaLeCapacita() {
  state.dette.clear();
}

export function installTelecameraCapacita() {
  if (state.installed) return false;
  state.installed = true;
  /* Appena il ponte è in piedi, e a ogni ritorno: il socket può essere caduto e
   * tornato, e le telecamere nuove si configurano mentre la plancia gira. */
  for (const evento of [
    "dashboardmodern:runtime-ready",
    "dashboardmodern:states-ready",
    "dashboardmodern:bridge-ready",
  ])
    root.addEventListener?.(evento, () => {
      chiediLeCapacitaDiTutte();
      chiediLeDirette().catch(() => {});
    });
  /* E quando si salva la configurazione: una telecamera appena aggiunta deve
   * poter dire cosa sa fare senza aspettare un ricaricamento. */
  root.addEventListener?.("dashboardmodern:config-saved", () => {
    chiediLeCapacitaDiTutte();
    /* Il nome del flusso appena scritto decide se la telecamera va dritta. */
    chiediLeDirette(Date.now(), { forza: true }).catch(() => {});
  });
  /* La rete è tornata: chi era fuori casa può essere rientrato. */
  root.addEventListener?.("online", () => {
    state.dirette.reteCadutaIl = 0;
  });
  chiediLeCapacitaDiTutte();
  chiediLeDirette().catch(() => {});
  return true;
}
