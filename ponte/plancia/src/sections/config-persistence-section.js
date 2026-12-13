// DM-FIX-20260817A
import { CONFIG_KEYS, CONFIG_KEYS_REVISION } from "../core/chiavi-di-configurazione.js";
import { runSteps, stepReporter } from "../core/runtime-steps.js";
import { normalizeSection } from "../core/migrations.js";
import { reloadDashboard, root, t, senzaCadere } from "./shared.js";

const KEY = "__DASHBOARDMODERN_CONFIG_PERSISTENCE__";
const USER_DATA_VERSION = 1;
/* La revisione dell'elenco delle chiavi sta con l'elenco, in
 * `core/chiavi-di-configurazione.js`: e' quel numero a dire a una plancia
 * vecchia che il salvataggio parla una lingua piu' nuova della sua, e si alza
 * ogni volta che una casella si aggiunge. Da qui si ri-esporta uguale. */
export { CONFIG_KEYS_REVISION };
/* La generazione dello scrittore, nel salvataggio stesso.
 *
 * Le versioni prima di questa marcavano «modifica in sospeso» anche per le
 * riscritture di macchina — il persist d'avvio, i vecchi difetti che
 * riscrivevano `cd_ev_cars` da soli — e una plancia rimasta aperta col
 * runtime vecchio rispinge per sempre i suoi dati stantii, foto comprese.
 * Non possiamo aggiornare il codice che gira di la'; possiamo pero' non
 * credergli: uno scatto senza questa generazione (o con una piu' vecchia)
 * viene da uno di quei runtime, e su un dispositivo gia' configurato non
 * vince — si rispinge la copia propria finche' quella plancia non viene
 * ricaricata con la versione nuova. Fra dispositivi della stessa
 * generazione non cambia niente. */
export const WRITER_GENERATION = 1;
const PERSIST_META_KEY = "dm_persistence_meta";
const REMOTE_REFRESH_MIN_MS = 1200;

// Shared configuration store of the integration. Unlike frontend/*_user_data it
// is one copy for the whole installation instead of one per Home Assistant user,
// and its key does not contain the entry_id, so removing and re-adding the
// integration finds the same configuration again.
const SHARED_GET = "dashboardmodern/config/get";
const SHARED_SET = "dashboardmodern/config/set";
const SHARED_RESTORE = "dashboardmodern/config/restore";
const PRIMARY_PROFILE = "primary";

// A failed read must never promote this device to authoritative: it retries
// instead, because the previous behaviour let a transient socket failure turn an
// unconfigured device into the writer that emptied everybody else's plancia.
const HYDRATE_RETRY_MS = Object.freeze([1500, 3000, 6000, 12000, 30000]);
const PUSH_CONFLICT_RETRIES = 2;

const state = (root[KEY] ||= {
  installed: false,
  dirtyAt: 0,
  dirtyMarkTimer: 0,
  pushTimer: 0,
  pushPromise: null,
  needsPush: false,
  hydrating: false,
  hydrated: false,
  localWasConfigured: false,
  lastPullAt: 0,
  refreshTimer: 0,
  resetOwnerInstalled: false,
  resetting: false,
  mutationBridgeInstalled: false,
  remoteRevision: 0,
  remoteConfigured: false,
  hydrateRetryTimer: 0,
  transportFailures: 0,
});

/* L'istantanea completa della configurazione condivisa: i contatori di
 * macchina e le vere preferenze del dispositivo (le credenziali, il tema, il
 * modo della barra) restano a terra, tutto il resto viaggia.
 *
 * L'elenco sta in `core/chiavi-di-configurazione.js` perche' non lo guarda solo
 * la persistenza: lo guarda anche il cancello degli stati, che se ne teneva una
 * copia a mano rimasta indietro di una ventina di chiavi. Da qui si ri-esporta
 * uguale, cosi' chi lo importava da questo modulo continua a trovarlo dov'era.
 */
export { CONFIG_KEYS };

const LEGACY_SYNC_CONTROL_KEYS = Object.freeze(["cd_sync_ts", "cd_sync_dirty"]);

function instanceId() {
  return String(
    root.__DASHBOARDMODERN_INSTANCE__ || root.__DASHBOARDMODERN_STORAGE_NS__ || "integration",
  );
}

export function integrationUserDataKey({ primary = true, instance = "" } = {}) {
  const suffix =
    primary === false && instance
      ? `__${String(instance)
          .replace(/[^a-zA-Z0-9_-]/g, "")
          .slice(0, 16)}`
      : "";
  return `dashboardmodern_integration_config${suffix}`;
}

/* Se questa plancia sia la principale, e cosa fare quando non lo dice nessuno.
 *
 * Il valore lo dichiara l'integrazione. Quando manca — un pannello vecchio
 * rimasto nella cache del browser — qui si dava per scontato di essere la
 * principale, e una plancia ospitata che non sapeva di non esserlo finiva a
 * leggere e scrivere la configurazione dell'altra: due plance, una
 * configurazione sola.
 *
 * La spia non puo' essere l'istanza. Ne ha una anche la principale — l'ospita
 * la stessa integrazione, con la stessa marcatura — e prenderla per prova di
 * essere secondari mandava proprio la principale a scrivere nella cassetta di
 * un'altra: il difetto di prima, girato dall'altra parte. La spia e' il
 * profilo, che una plancia secondaria si porta dietro (`dmc=`) e la principale
 * no: se il profilo c'e' ed e' di un'altra cassetta, non siamo la principale.
 * Senza ne' dichiarazione ne' profilo si resta come si e' sempre stati. */
export function laPrincipale() {
  const dichiarata = root.__DASHBOARDMODERN_PRIMARY__;
  if (dichiarata !== undefined && dichiarata !== null) return dichiarata !== false;
  const profilo = sanitizeProfile(root.__DASHBOARDMODERN_PROFILE__ || parentProfile() || "");
  return profilo ? profilo === PRIMARY_PROFILE : true;
}

function userDataKey() {
  return integrationUserDataKey({
    primary: laPrincipale(),
    instance: root.__DASHBOARDMODERN_INSTANCE__,
  });
}

function legacyUserDataKey() {
  return `dashboardmodern_v2_config:${instanceId()}`;
}

export async function migrateLegacyUserData(fetchValue, pushValue) {
  const current = await fetchValue(userDataKey());
  if (current) return current;
  const legacy = await fetchValue(legacyUserDataKey());
  if (!legacy) return null;
  await pushValue(userDataKey(), legacy);
  return legacy;
}

export function sanitizeProfile(value) {
  return String(value ?? "")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
}

function parentProfile() {
  try {
    if (root.parent && root.parent !== root) return root.parent.__DASHBOARDMODERN_PROFILE__;
  } catch (_error) {}
  return undefined;
}

/**
 * Resolve the shared storage profile of this plancia.
 *
 * The integration injects it, and it is intentionally not derived from the
 * entry_id. A profile is never invented: an older cached panel that does not
 * provide one keeps the historical per-user transport for a secondary plancia
 * rather than writing a guessed key that the integration would not find again.
 */
export function configProfileFor({ profile = "", primary = true } = {}) {
  const explicit = sanitizeProfile(profile);
  if (explicit) return explicit;
  return primary !== false ? PRIMARY_PROFILE : "";
}

export function currentProfile() {
  return configProfileFor({
    profile: root.__DASHBOARDMODERN_PROFILE__ || parentProfile() || "",
    primary: laPrincipale(),
  });
}

function valuesFromStorage(storage = root.localStorage) {
  const values = {};
  for (const key of CONFIG_KEYS) {
    const value = storage?.getItem?.(key);
    if (value !== null && value !== undefined) values[key] = value;
  }
  return values;
}

function localValues() {
  return valuesFromStorage(root.localStorage);
}

function meaningfulScalar(value) {
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value) && value !== 0;
  if (typeof value === "boolean") return value;
  return false;
}

function meaningfulNested(value, { ignoreMetadata = false } = {}) {
  if (Array.isArray(value)) return value.some((item) => meaningfulNested(item));
  if (value && typeof value === "object")
    return Object.entries(value).some(
      ([key, child]) => !(ignoreMetadata && key === "metadata") && meaningfulNested(child),
    );
  return meaningfulScalar(value);
}

export function meaningfulConfigValues(values = {}) {
  const stateValue = values.dm_dashboard_state;
  if (stateValue) {
    try {
      const parsed = JSON.parse(stateValue);
      const sections = parsed?.sections || {};
      if (
        Object.entries(sections).some(([name, value]) =>
          name === "energy"
            ? meaningfulNested(value, { ignoreMetadata: true })
            : meaningfulNested(value),
        )
      )
        return true;
    } catch (_error) {}
  }
  return Object.entries(values).some(([key, value]) => {
    if (["dm_dashboard_state", "dm_schema_version", "cd_sections"].includes(key)) return false;
    try {
      return meaningfulNested(JSON.parse(value));
    } catch (_error) {
      return String(value || "").trim().length > 0;
    }
  });
}

function meaningfulLocal(values = localValues()) {
  return meaningfulConfigValues(values);
}

export function normalizeRemoteSnapshot(remote) {
  if (!remote || typeof remote !== "object" || Array.isArray(remote)) return null;
  if (
    Number(remote.version) === USER_DATA_VERSION &&
    remote.values &&
    typeof remote.values === "object" &&
    !Array.isArray(remote.values)
  ) {
    return {
      version: USER_DATA_VERSION,
      keys_revision: Number(remote.keys_revision) || 0,
      updated_at: Number(remote.updated_at) || 0,
      values: Object.fromEntries(
        CONFIG_KEYS.flatMap((key) =>
          typeof remote.values[key] === "string" ? [[key, remote.values[key]]] : [],
        ),
      ),
      migrated_from: remote.migrated_from || "",
    };
  }

  // Older releases and the vendored legacy runtime wrote a flat payload to the
  // same user_data key. Accept it once and upgrade it to the canonical envelope.
  const legacyValues = Object.fromEntries(
    CONFIG_KEYS.flatMap((key) => (typeof remote[key] === "string" ? [[key, remote[key]]] : [])),
  );
  if (
    Object.keys(legacyValues).length ||
    Object.prototype.hasOwnProperty.call(remote, "__ts") ||
    Object.prototype.hasOwnProperty.call(remote, "_savedAt")
  ) {
    return {
      version: USER_DATA_VERSION,
      keys_revision: 0,
      updated_at: Number(remote.__ts || remote._savedAt) || 0,
      values: legacyValues,
      migrated_from: "legacy-flat",
    };
  }
  return null;
}

/**
 * Normalize one shared-store snapshot as returned by dashboardmodern/config/get.
 */
export function normalizeSharedSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return null;
  const values = snapshot.values;
  if (!values || typeof values !== "object" || Array.isArray(values)) return null;
  return {
    revision: Number(snapshot.revision) || 0,
    updated_at: Number(snapshot.updated_at) || 0,
    keys_revision: Number(snapshot.keys_revision) || 0,
    writer_generation: Number(snapshot.writer_generation) || 0,
    reset: snapshot.reset === true,
    values: Object.fromEntries(
      CONFIG_KEYS.flatMap((key) => (typeof values[key] === "string" ? [[key, values[key]]] : [])),
    ),
  };
}

/**
 * A snapshot written before the current revision was written by a build that
 * did not know about every key this one syncs, so absence in it cannot mean
 * "deleted". Fill only the missing old fields from the current device once;
 * values actually present remotely still win. At the current revision the
 * payload is complete again, so absence means deletion.
 *
 * Revision 3 adds the second vehicle photo (`cd_ev_image_plugged`).
 * La revisione resta 4: la 5 non aggiunge nessuna chiave — le due foto
 * dell'auto sono state *tolte*, e una chiave tolta non si puo' riempire da
 * qui. Alzarla avrebbe voluto dire mandare ogni salvataggio di revisione 4
 * dentro a questo travaso, cioe' rimettere dentro da questo dispositivo valori
 * che qualcun altro aveva cancellato apposta.
 *
 * Si riempie solo con chiavi che questa versione sincronizza davvero. Prima si
 * riversava dentro tutto quello che il dispositivo aveva sottomano, e una
 * chiave ritirata — le due foto dell'auto — rientrava dalla finestra proprio
 * mentre la si stava togliendo di mezzo: il salvataggio vecchio non ce l'aveva
 * piu', ma il travaso gliela rimetteva. Ritirata vuol dire ritirata.
 */
/* Il travaso pieno e' voluto, e non si stringe senza toccare il ripristino.
 *
 * La revisione dice fin dove lo scatto conosce l'elenco delle chiavi, e per le
 * chiavi che gia' conosceva l'assenza vorrebbe dire «cancellata»: travasarle
 * tutte, in effetti, puo' riportare in vita quello che qualcun altro aveva
 * tolto. Ma `applyRestoredValues` CANCELLA dal dispositivo ogni chiave che il
 * salvataggio non porta: smettere di travasarle, senza cambiare anche quello,
 * non fa tornare indietro dei dati — li butta via. Provato: con il travaso
 * ristretto, un dispositivo che idrata uno scatto piu' vecchio si vedeva
 * sparire le auto che aveva in casa.
 *
 * Fra i due mali, quello che si puo' disfare a mano (una voce ricomparsa) e
 * quello che non si puo' (una configurazione persa), qui si tiene il primo.
 * Stringere il travaso e' un lavoro suo: il ripristino deve prima saper
 * distinguere «non c'e' perche' cancellata» da «non c'e' perche' allora non
 * esisteva», e quella distinzione oggi non ce l'ha. */
export function mergeLegacyMissingConfig(remote, local = {}) {
  if (!remote || Number(remote.keys_revision) >= CONFIG_KEYS_REVISION) return remote;
  const mancanti = Object.fromEntries(
    CONFIG_KEYS.flatMap((key) => (typeof local?.[key] === "string" ? [[key, local[key]]] : [])),
  );
  return {
    ...remote,
    values: { ...mancanti, ...(remote.values || {}) },
  };
}

export function sameConfigValues(left = {}, right = {}) {
  return CONFIG_KEYS.every((key) => {
    const a = Object.prototype.hasOwnProperty.call(left || {}, key) ? String(left[key]) : null;
    const b = Object.prototype.hasOwnProperty.call(right || {}, key) ? String(right[key]) : null;
    return a === b;
  });
}

export function persistenceReconcileAction({
  remote = null,
  localConfigured = false,
  pendingAt = 0,
  local = {},
} = {}) {
  if (!remote) return localConfigured ? "push-local" : "none";
  const normalized = normalizeRemoteSnapshot(remote);
  if (!normalized) return "unsupported";
  if (sameConfigValues(local, normalized.values)) return "in-sync";
  return Number(pendingAt) > Number(normalized.updated_at || 0) ? "push-local" : "restore-remote";
}

/**
 * Decide what to do with the shared snapshot of this plancia.
 *
 * Conflicts are resolved on the store's own monotonic revision, never on a
 * device clock: comparing timestamps let a device whose clock ran ahead push a
 * stale snapshot over a newer one. Local edits therefore only win when they were
 * made on top of the revision this device last saw.
 *
 * - `auto-recover` — the shared plancia is empty although a configured revision
 *   is still kept and the emptying was not an explicit reset. This repairs an
 *   installation that a previous version already emptied, with no user action.
 */
export function sharedReconcileAction({
  snapshot = null,
  recoverable = [],
  local = {},
  localConfigured = false,
  pendingAt = 0,
  syncedRevision = 0,
  chiaviDaTenere = [],
} = {}) {
  const normalized = snapshot ? normalizeSharedSnapshot(snapshot) : null;
  if (!normalized) return localConfigured ? "push-local" : "none";
  if (!meaningfulConfigValues(normalized.values)) {
    if (localConfigured) return "push-local";
    if (!normalized.reset && recoverable.length > 0) return "auto-recover";
    return "none";
  }
  if (sameConfigValues(local, normalized.values)) return "in-sync";
  /* Il recinto di generazione. Uno scatto senza la generazione corrente viene
   * da un runtime vecchio — uno di quelli che marcavano «in sospeso» anche le
   * riscritture di macchina e rispingevano dati stantii per sempre. Su un
   * dispositivo gia' configurato quello scatto non vince: si rispinge la
   * copia propria, finche' la plancia vecchia non viene ricaricata. Fra
   * dispositivi della stessa generazione questa riga non decide mai. */
  if (localConfigured && Number(normalized.writer_generation) < WRITER_GENERATION)
    return "push-local";
  if (
    Number(pendingAt) > 0 &&
    localConfigured &&
    Number(syncedRevision) === Number(normalized.revision)
  )
    return "push-local";
  /* La copia remota e' piu' avanti, ma qui c'e' una modifica appena fatta.
   *
   * «Metto l'entita', faccio salva, e non me la mette nella plancia»: prima si
   * tornava «restore-remote», cioe' la copia remota — che quella modifica non
   * ce l'ha — copriva tutto, in silenzio. E bastava che un'altra plancia della
   * stessa casa avesse spinto qualcosa nel frattempo perche' succedesse: il
   * telefono in mano e il tablet in cucina sono due dispositivi, e chi
   * configura ne ha quasi sempre due aperti.
   *
   * Buttare via una modifica appena fatta e' il modo peggiore di risolvere un
   * conflitto, perche' non lo risolve: lo nasconde. Adesso si fondono, e la
   * regola e' quella che chiunque si aspetta — la copia remota vale per tutto,
   * tranne dove questo dispositivo ha appena scritto. Poi si rispinge, cosi'
   * anche gli altri vedono la modifica.
   *
   * Senza chiavi in sospeso non cambia niente: e' il caso di chi non ha toccato
   * nulla, e li' la copia remota vince come prima. */
  if (Number(pendingAt) > 0 && localConfigured && chiaviDaTenere.length > 0)
    return "merge-local";
  return "restore-remote";
}

/**
 * I valori da tenere: la copia remota, tranne dove questo dispositivo ha
 * appena scritto.
 *
 * Solo le chiavi dichiarate, e solo quelle che qui hanno davvero un valore: una
 * chiave in sospeso che localmente non esiste piu' vuol dire una cancellazione,
 * e una cancellazione si rispetta togliendola anche dalla copia fusa.
 */
export function conLeModificheInSospeso(remoti = {}, locali = {}, daTenere = [], base = {}) {
  const uscita = { ...(remoti && typeof remoti === "object" ? remoti : {}) };
  for (const chiave of Array.isArray(daTenere) ? daTenere : []) {
    const nome = String(chiave || "");
    if (!nome || !CONFIG_KEYS.includes(nome)) continue;
    const mio = locali?.[nome];
    if (CHIAVI_A_CASELLE.includes(nome) && mio !== undefined && mio !== null) {
      uscita[nome] = fondiLeCaselle(uscita[nome], mio, base?.[nome]);
      continue;
    }
    if (mio === undefined || mio === null) delete uscita[nome];
    else uscita[nome] = mio;
  }
  return uscita;
}

/* Le chiavi fatte a caselle: una mappa dove ogni casella e' di qualcuno di
 * diverso. `cd_entity_overrides` tiene insieme le entita' del MiniPC, del
 * meteo, dell'antifurto, del solare, delle auto: scriverla tutta intera vuol
 * dire scrivere anche le caselle che questo dispositivo non ha mai toccato.
 *
 * «Ho configurato il MiniPC dal PC ma sul tablet, pur riavviando, non vedo le
 * modifiche» — e prima era successo col meteo. Il tablet aveva una copia
 * vecchia della mappa; bastava che scrivesse una casella qualsiasi (cambiare
 * area all'antifurto, una linguetta del solare) perche' la sua mappa intera,
 * vecchia, passasse sopra quella del PC. Le caselle del MiniPC tornavano
 * vuote per tutti.
 *
 * Adesso si fonde casella per casella, a tre vie: si guarda com'era la mappa
 * l'ultima volta che questo dispositivo era allineato (`base`). Le caselle che
 * qui sono cambiate da allora sono modifiche di questo dispositivo e vincono;
 * tutte le altre le decide la copia condivisa. Senza base — un dispositivo che
 * non e' mai stato allineato — si tiene la copia condivisa e ci si aggiungono
 * sopra quelle di qui, che e' gia' meglio di buttarla via tutta.
 *
 * `cd_disposizione` e' fatta allo stesso modo: una mappa con un elenco per
 * casella (`auto:…`, `ev@dm-na`, `energia>…`). Riordinare l'Auto dal telefono
 * non deve rimettere com'era la Home sistemata dal PC. */
export const CHIAVI_A_CASELLE = ["cd_entity_overrides", "cd_disposizione", "cd_disegni"];

function mappaDa(testo) {
  if (testo === undefined || testo === null) return null;
  try {
    const valore = typeof testo === "string" ? JSON.parse(testo) : testo;
    return valore && typeof valore === "object" && !Array.isArray(valore) ? valore : null;
  } catch (_error) {
    return null;
  }
}

export function fondiLeCaselle(remoto, locale, base) {
  const loro = mappaDa(remoto);
  const mia = mappaDa(locale);
  if (!mia) return locale;
  if (!loro) return locale;
  const prima = mappaDa(base);
  const fusa = prima ? { ...loro } : { ...loro, ...mia };
  if (prima) {
    const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    for (const casella of new Set([...Object.keys(mia), ...Object.keys(prima)])) {
      if (uguali(mia[casella], prima[casella])) continue;
      if (casella in mia) fusa[casella] = mia[casella];
      else delete fusa[casella];
    }
  }
  return JSON.stringify(fusa);
}

const BASE_KEY = "dm_persistence_base";

function leggiBase(storage = root.localStorage) {
  try {
    const letta = JSON.parse(storage?.getItem?.(BASE_KEY) || "null");
    return letta && typeof letta === "object" && !Array.isArray(letta) ? letta : {};
  } catch (_error) {
    return {};
  }
}

function ricordaBase(values, storage = root.localStorage) {
  if (!values || typeof values !== "object") return;
  try {
    const base = {};
    for (const chiave of CHIAVI_A_CASELLE) if (values[chiave] != null) base[chiave] = values[chiave];
    storage?.setItem?.(BASE_KEY, JSON.stringify(base));
  } catch (_error) {
    /* senza base si fonde lo stesso, solo con meno finezza */
  }
}

function readMeta(storage = root.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem?.(PERSIST_META_KEY) || "null");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (_error) {
    return {};
  }
}

function writeMeta(patch = {}, storage = root.localStorage) {
  const current = readMeta(storage);
  const next = { ...current, ...patch };
  try {
    storage?.setItem?.(PERSIST_META_KEY, JSON.stringify(next));
  } catch (_error) {}
  return next;
}

function legacyPendingTimestamp(storage = root.localStorage) {
  try {
    if (!storage?.getItem?.("cd_sync_dirty")) return 0;
    const value = Number(storage.getItem("cd_sync_ts"));
    return Number.isFinite(value) ? value : 0;
  } catch (_error) {
    return 0;
  }
}

function snapshot() {
  return {
    version: USER_DATA_VERSION,
    keys_revision: CONFIG_KEYS_REVISION,
    writer_generation: WRITER_GENERATION,
    updated_at: Date.now(),
    values: localValues(),
  };
}

function hostedBridge() {
  return Boolean(
    root.__DASHBOARDMODERN_HOSTED__ && (root.__DASHBOARDMODERN_BRIDGE_WS__ || root.WebSocket),
  );
}

function sharedStoreEnabled() {
  return Boolean(hostedBridge() && currentProfile());
}

/* `attesa`: quanto si aspetta la risposta. `rimanda`: per le sole letture —
 * la domanda partita prima dell'`auth_ok` (vedi i 25 ms qui sotto) si rimanda
 * quando l'`auth_ok` arriva. Dentro l'app la cucitura butta quello che le
 * arriva prima di averlo detto (`app/lib/plancia/cucitura.dart`), e su un
 * telefono che si riapre il filo verso casa ci mette piu' di 25 ms a tornare:
 * la domanda andava persa, e la risposta non arrivava mai. Una lettura
 * mandata due volte torna due volte, e la seconda non la ascolta nessuno; una
 * scrittura no, e per quelle resta com'era. */
export function bridgeRequest(type, payload = {}, { attesa = 8000, rimanda = false } = {}) {
  if (!hostedBridge()) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const Socket = root.__DASHBOARDMODERN_BRIDGE_WS__ || root.WebSocket;
    const id = 700000 + Math.floor(Math.random() * 200000);
    let sent = false;
    let socket;
    let finished = false;
    const timer = root.setTimeout?.(() => {
      if (finished) return;
      try {
        socket?.close?.();
      } catch (_error) {}
      finished = true;
      reject(new Error(`${type} timed out`));
    }, attesa);
    const finish = (callback, value) => {
      if (finished) return;
      finished = true;
      if (timer) root.clearTimeout?.(timer);
      try {
        socket?.close?.();
      } catch (_error) {}
      callback(value);
    };
    let primaDellaPorta = false;
    const send = (allaPorta = false) => {
      if (finished) return;
      if (sent && !(allaPorta && primaDellaPorta && rimanda)) return;
      primaDellaPorta = !allaPorta && !sent;
      sent = true;
      try {
        socket.send(JSON.stringify({ id, type, ...payload }));
      } catch (error) {
        finish(reject, error);
      }
    };
    try {
      socket = new Socket("ws://dashboardmodern.invalid/api/websocket");
      socket.onmessage = (event) => {
        let message;
        try {
          message = JSON.parse(event?.data || "{}");
        } catch (_error) {
          return;
        }
        if (message.type === "auth_ok") {
          send(true);
          return;
        }
        if (message.type !== "result" || message.id !== id) return;
        if (message.success === false) {
          /* Il codice viaggia con l'errore: «non conosco» e «non c'e'» sono
           * due risposte diverse, e chi chiede le distingue. */
          const errore = new Error(message.error?.message || `${type} failed`);
          if (message.error?.code) errore.code = String(message.error.code);
          finish(reject, errore);
        } else finish(resolve, message.result);
      };
      socket.onerror = () => finish(reject, new Error(`${type} bridge error`));
      root.setTimeout?.(() => {
        if (!sent && !finished && socket?.readyState === 1 && root.__DASHBOARDMODERN_BRIDGE_WS__)
          send();
      }, 25);
    } catch (error) {
      finish(reject, error);
    }
  });
}
/* Per chi la vuole senza importare questo modulo (vedi i loghi degli
 * aggiornamenti in Home). */
root.dmBridgeRequest = bridgeRequest;

function sharedPayload(extra = {}) {
  const payload = { profile: currentProfile(), ...extra };
  const instance = String(root.__DASHBOARDMODERN_INSTANCE__ || "");
  if (instance) payload.entry_id = instance;
  return payload;
}

/* Una lettura: dentro l'app, partita prima dell'`auth_ok`, si rimanda
 * all'`auth_ok` invece di perdersi (vedi `bridgeRequest`). Persa, la
 * configurazione condivisa arrivava solo al giro dopo, dieci secondi piu'
 * tardi, e su un tablet lento quasi mai al primo. */
/* Quanto si aspetta la configurazione, in lettura e in scrittura.
 *
 * «Ho riassociato il mio telefono, non vedo piu' nulla.» La configurazione di
 * una casa vera, con le foto dentro, sono alcuni megabyte; dal telefono, sul
 * filo cifrato, passano a qualche centinaio di kilobyte al secondo. Otto
 * secondi non bastavano: la pagina chiudeva, la richiedeva da capo, e la
 * scaricava per sempre senza finirla mai. Chi aveva la copia nel telefono non
 * se ne accorgeva — vedeva quella, e la sentiva solo come un'app lenta — chi
 * non l'aveva, un telefono appena abbinato, restava con la plancia vuota.
 * Una lettura aspettata a lungo non fa danni; una scrittura nemmeno, perche'
 * il cassetto la controlla con la revisione attesa. */
export const ATTESA_DELLA_CONFIGURAZIONE = 120_000;

/* `seDiversaDa`: la revisione che questo dispositivo ha gia', identica in
 * ogni chiave. Il ponte, se e' ancora quella, risponde «uguale» senza
 * rimandare i valori (`commissioni.js`, `se_diversa_da`): a ogni ritorno in
 * primo piano la pagina rileggeva tutta la configurazione, foto comprese. Chi
 * non lo conosce — l'integrazione di Home Assistant, un ponte di ieri —
 * risponde come sempre, con tutto. */
function sharedGet({ seDiversaDa = 0 } = {}) {
  return bridgeRequest(
    SHARED_GET,
    sharedPayload(Number(seDiversaDa) > 0 ? { se_diversa_da: Number(seDiversaDa) } : {}),
    { rimanda: true, attesa: ATTESA_DELLA_CONFIGURAZIONE },
  );
}

function sharedSet(value, { expectedRevision = null, reset = false } = {}) {
  return bridgeRequest(
    SHARED_SET,
    sharedPayload({
      snapshot: {
        values: value.values,
        keys_revision: value.keys_revision,
        /* Senza questo campo il backend timbra 0 e il recinto scatta CONTRO
         * ogni scatto remoto: due dispositivi aggiornati si rispingerebbero
         * a vicenda — proprio l'oscillazione che il recinto deve fermare. */
        writer_generation: Number(value.writer_generation) || WRITER_GENERATION,
        updated_at: value.updated_at,
      },
      ...(expectedRevision === null ? {} : { expected_revision: Number(expectedRevision) }),
      ...(reset ? { reset: true } : {}),
    }),
    { attesa: ATTESA_DELLA_CONFIGURAZIONE },
  );
}

function sharedRestoreRevision(revision) {
  return bridgeRequest(SHARED_RESTORE, sharedPayload({ revision: Number(revision) }), {
    attesa: ATTESA_DELLA_CONFIGURAZIONE,
  });
}

/**
 * Record that this device holds edits that are not in the shared store yet.
 *
 * The flag is written even before the first successful read, so an edit made
 * while Home Assistant was unreachable is not silently dropped: it is the
 * revision comparison in `sharedReconcileAction`, not the mere existence of the
 * flag, that decides whether those edits may overwrite the shared copy. Pushing
 * still waits for a successful read.
 */
/* QUALI chiavi sono in sospeso, non solo da quando.
 *
 * «Metto l'entita', faccio salva, e non me la mette nella plancia»: succedeva
 * perche' una modifica locale fatta sopra una revisione che nel frattempo era
 * cambiata perdeva per intero — `restore-remote` — e la copia remota, che
 * quella modifica non ce l'ha, tornava sopra. In silenzio.
 *
 * Sapere quali chiavi ha toccato questo dispositivo permette di non buttarle:
 * si prende la copia remota per tutto il resto e si tiene la propria dove si e'
 * appena scritto. L'insieme e' piccolo per costruzione — sono le chiavi
 * dichiarate — e si azzera appena la copia propria e' arrivata dall'altra
 * parte. */
function chiaviInSospeso(meta = readMeta()) {
  const scritte = Array.isArray(meta.pending_keys) ? meta.pending_keys : [];
  const vive = new Set(scritte.filter((chiave) => CONFIG_KEYS.includes(String(chiave))));
  for (const chiave of state.dirtyKeys || []) vive.add(chiave);
  return [...vive];
}

function markPending({ schedule = true, key = "" } = {}) {
  if (
    state.resetting ||
    state.hydrating ||
    root.__DASHBOARDMODERN_PERSIST_RESTORE__ ||
    root.__DASHBOARDMODERN_CONFIG_RESETTING__
  )
    return state.dirtyAt;
  const now = Date.now();
  state.dirtyAt = now;
  if (!state.dirtyKeys) state.dirtyKeys = new Set();
  const nome = String(key || "");
  if (nome && CONFIG_KEYS.includes(nome)) state.dirtyKeys.add(nome);
  writeMeta({ pending_at: now, pending_keys: chiaviInSospeso() });
  if (schedule && state.hydrated && hostedBridge()) schedulePush();
  return now;
}

function queuePendingFromStorage(key = "") {
  const nome = String(key || "");
  if (nome && CONFIG_KEYS.includes(nome)) {
    if (!state.dirtyKeys) state.dirtyKeys = new Set();
    state.dirtyKeys.add(nome);
  }
  if (state.dirtyMarkTimer) return;
  state.dirtyMarkTimer =
    root.setTimeout?.(() => {
      state.dirtyMarkTimer = 0;
      markPending();
    }, 0) || 0;
  if (!state.dirtyMarkTimer) markPending();
}

/* Dopo una fusione la copia applicata azzera il sospeso: le chiavi tenute si
 * rimettono subito, senza aspettare un giro, cosi' la spinta che segue le
 * porta e un ricaricamento a meta' non le perde. */
function rimettiInSospeso(chiavi = []) {
  if (!chiavi.length) return;
  if (!state.dirtyKeys) state.dirtyKeys = new Set();
  for (const chiave of chiavi) if (CONFIG_KEYS.includes(String(chiave))) state.dirtyKeys.add(String(chiave));
  state.dirtyAt = Date.now();
  writeMeta({ pending_at: state.dirtyAt, pending_keys: chiaviInSospeso() });
}

/* L'impronta dei valori: chiave per chiave, testo esatto. Dice se quello che
 * c'e' qui e' proprio quello che si e' letto (o scritto) alla revisione
 * ricordata — e solo allora si puo' chiedere al ponte «se e' cambiata». */
export function improntaDeiValori(values = {}) {
  let h = 0x811c9dc5;
  let lunghezza = 0;
  for (const chiave of CONFIG_KEYS) {
    const valore = values?.[chiave];
    if (valore === null || valore === undefined) continue;
    const testo = `${chiave}\u0000${String(valore)}\u0001`;
    lunghezza += testo.length;
    for (let i = 0; i < testo.length; i += 1) {
      h ^= testo.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  }
  return `${h.toString(16)}-${lunghezza}`;
}

function rememberSynced(revision, updatedAt, values = null) {
  const sincronizzati = values || localValues();
  ricordaBase(sincronizzati);
  state.dirtyAt = 0;
  state.dirtyKeys = new Set();
  state.remoteRevision = Number(revision) || 0;
  writeMeta({
    synced_impronta: improntaDeiValori(sincronizzati),
    synced_at: Number(updatedAt) || Date.now(),
    synced_revision: state.remoteRevision,
    pending_at: 0,
    pending_keys: [],
  });
}

async function pushShared(attempt = 0) {
  const value = snapshot();
  const configured = meaningfulLocal(value.values);

  // The wipe this integration used to perform: a device with nothing configured
  // writing over a configured plancia. The store refuses it too; refusing here
  // as well means it never even leaves the device.
  if (!state.resetting && !configured && state.remoteConfigured) {
    console.warn("[DashboardModern] empty local configuration not pushed; re-reading shared copy");
    await hydrateRemote({ force: true });
    return false;
  }

  let result;
  try {
    result = await sharedSet(value, {
      expectedRevision: state.remoteRevision,
      reset: state.resetting,
    });
  } catch (error) {
    console.warn("[DashboardModern] shared config sync failed; local copy kept", error);
    return false;
  }

  const status = String(result?.status || "");
  if (status === "saved" || status === "unchanged") {
    state.localWasConfigured = configured;
    state.remoteConfigured = meaningfulConfigValues(result?.snapshot?.values || value.values);
    rememberSynced(result?.snapshot?.revision, result?.snapshot?.updated_at, result?.snapshot?.values || value.values);
    root.dispatchEvent?.(new CustomEvent("dashboardmodern:persistence-saved", { detail: value }));
    return true;
  }

  if (status === "refused-empty") {
    // Nothing was lost: adopt the copy the store protected.
    console.warn("[DashboardModern] shared store refused an empty snapshot; restoring it locally");
    return applySharedSnapshot(result.snapshot);
  }

  if (status === "conflict") {
    state.remoteRevision = Number(result?.snapshot?.revision) || 0;
    state.remoteConfigured = meaningfulConfigValues(result?.snapshot?.values || {});
    if (attempt >= PUSH_CONFLICT_RETRIES) {
      /* Cedere si', ma non a un runtime vecchio: adottare qui lo scatto di
       * una plancia della generazione prima vorrebbe dire perdere il duello
       * proprio con chi il recinto esiste per fermare. Si tiene la copia
       * propria e si riprova al giro dopo, quando quella plancia avra'
       * smesso di scrivere o sara' stata ricaricata. */
      const rimasto = normalizeSharedSnapshot(result?.snapshot);
      if (rimasto && rimasto.writer_generation < WRITER_GENERATION && configured) {
        console.warn("[DashboardModern] conflict against an older writer; keeping local copy");
        scheduleHydrateRetry(0);
        return false;
      }
      console.warn("[DashboardModern] shared config conflict persisted; keeping the stored copy");
      return applySharedSnapshot(result.snapshot);
    }
    /* Prima qui si rispingeva lo stesso scatto locale con la revisione nuova:
     * la copia condivisa — quella che un altro dispositivo aveva appena
     * salvato — veniva coperta per intero da quella di questo. Ora si fonde:
     * la copia condivisa per tutto, questa solo dove ha scritto davvero. */
    const loro = normalizeSharedSnapshot(result?.snapshot);
    if (loro) {
      const daTenere = chiaviInSospeso();
      const fusi = conLeModificheInSospeso(loro.values, localValues(), daTenere, leggiBase());
      applySharedSnapshot({ ...loro, values: fusi });
      rimettiInSospeso(daTenere);
    }
    return pushShared(attempt + 1);
  }

  console.warn("[DashboardModern] unexpected shared config result", result);
  return false;
}

async function pushLegacyUserData() {
  const value = snapshot();
  try {
    await bridgeRequest("frontend/set_user_data", { key: userDataKey(), value });
    state.dirtyAt = 0;
    state.localWasConfigured = meaningfulLocal(value.values);
    writeMeta({ synced_at: value.updated_at, pending_at: 0 });
    root.dispatchEvent?.(new CustomEvent("dashboardmodern:persistence-saved", { detail: value }));
    return true;
  } catch (error) {
    console.warn("[DashboardModern] config sync failed; local copy kept", error);
    return false;
  }
}

async function pushNow() {
  if (!hostedBridge()) return true;
  if (!sharedStoreEnabled()) return pushLegacyUserData();
  if (!state.hydrated && !state.resetting) {
    // Never write before knowing what the installation already holds.
    scheduleHydrateRetry(0);
    return false;
  }
  return pushShared();
}

function schedulePush() {
  state.needsPush = true;
  if (state.pushPromise) return state.pushPromise;
  state.pushPromise = new Promise((resolve) => {
    const run = async () => {
      state.pushTimer = 0;
      let result = true;
      do {
        state.needsPush = false;
        result = (await pushNow()) && result;
      } while (state.needsPush);
      state.pushPromise = null;
      resolve(result);
    };
    state.pushTimer = root.setTimeout?.(run, 140) || 0;
    if (!state.pushTimer) run();
  });
  return state.pushPromise;
}

export function normalizeRestoredValues(values) {
  const restored = { ...values };
  if (typeof restored.cd_stanze === "string") {
    try {
      restored.cd_stanze = JSON.stringify(
        normalizeSection("rooms", JSON.parse(restored.cd_stanze)),
      );
    } catch (_error) {}
  }
  if (typeof restored.dm_dashboard_state === "string") {
    try {
      const restoredSnapshot = JSON.parse(restored.dm_dashboard_state);
      restoredSnapshot.sections ||= {};
      restoredSnapshot.sections.rooms = normalizeSection(
        "rooms",
        restoredSnapshot.sections.rooms || [],
      );
      /* Le auto viaggiano DUE volte — `cd_ev_cars` e questa copia dentro lo
       * stato canonico — e dopo il ripristino il negozio ripersiste dalla
       * copia canonica, sovrascrivendo la lista appena scritta due righe
       * sopra. Quando le due copie divergevano, vinceva in silenzio quella
       * canonica: e' il «c'e' qualche sezione che sovrascrive» segnalato per
       * giorni, applicato alle foto delle auto. La lista legacy e' quella che
       * ogni gesto scrive per prima, quindi e' lei la piu' fresca: la copia
       * canonica le si allinea qui, prima che qualcuno la ripersista. */
      if (typeof restored.cd_ev_cars === "string") {
        try {
          restoredSnapshot.sections.ev = normalizeSection(
            "ev",
            JSON.parse(restored.cd_ev_cars) || [],
          );
        } catch (_error) {}
      }
      restored.dm_dashboard_state = JSON.stringify(restoredSnapshot);
    } catch (_error) {}
  }
  return restored;
}

export function applyRestoredValues(storage, values) {
  if (!storage || !values || typeof values !== "object" || Array.isArray(values)) return false;
  const restored = normalizeRestoredValues(values);
  for (const key of CONFIG_KEYS) {
    const value = restored[key];
    if (typeof value === "string") storage.setItem(key, value);
    else storage.removeItem?.(key);
  }
  return true;
}

function restoreValues(values) {
  root.__DASHBOARDMODERN_PERSIST_RESTORE__ = true;
  try {
    return applyRestoredValues(root.localStorage, values);
  } finally {
    delete root.__DASHBOARDMODERN_PERSIST_RESTORE__;
  }
}

function refreshRuntimeAfterRestore(remote) {
  /* Tutto il giro di rilettura e' ripristino, non gesto: la rimigrazione del
   * negozio riscrive le chiavi appena arrivate nella propria serializzazione,
   * e fuori dalla finestra di idratazione — i rami di conflitto del push
   * passano da qui — quelle riscritture finivano marcate «in sospeso». */
  const eraRipristino = root.__DASHBOARDMODERN_PERSIST_RESTORE__;
  root.__DASHBOARDMODERN_PERSIST_RESTORE__ = true;
  try {
    root.DashboardModernModules?.store?.migrate?.();
  } catch (error) {
    console.warn(
      "[DashboardModern] canonical state reload after persistence restore failed",
      error,
    );
  } finally {
    if (!eraRipristino) delete root.__DASHBOARDMODERN_PERSIST_RESTORE__;
  }
  // La configurazione condivisa arriva quando arriva, e a volte porta con se'
  // un'entita' che qui non c'e' piu'. Se il primo passo inciampa, gli altri
  // devono partire lo stesso: erano proprio la visibilita' delle sezioni e il
  // disegno a restare indietro, e le sezioni configurate sparivano.
  runSteps(
    [
      /* La mappa delle entita' che il guscio tiene in memoria: senza questo
       * passo restava quella di prima — il MiniPC e il meteo continuavano a
       * leggere le caselle vecchie, e il primo salvataggio dall'editor
       * riscriveva la mappa vecchia sopra quella appena arrivata. */
      [
        "cdApplyCanonicalOverrides",
        () =>
          root.cdApplyCanonicalOverrides?.(
            root.DashboardModernModules?.store?.getSection?.("entityOverrides") ||
              mappaDa(root.localStorage?.getItem?.("cd_entity_overrides")) ||
              {},
          ),
      ],
      ["cdEvCarsRefresh", () => root.cdEvCarsRefresh?.()],
      ["buildQuickActions", () => root.buildQuickActions?.()],
      ["cdApplyNavOrder", () => root.cdApplyNavOrder?.()],
      ["cdApplyNavVis", () => root.cdApplyNavVis?.()],
      ["buildTempCards", () => root.buildTempCards?.()],
      ["buildClimaCards", () => root.buildClimaCards?.()],
      /* I Dispositivi della Home: il guscio li disegna solo all'avvio, da
       * quello che il deposito del browser aveva in quel momento. Al primo
       * avvio su un telefono nuovo — o con i dispositivi aggiunti da un altro
       * — il deposito non li aveva, e la Home restava senza «Dispositivi»
       * finche' non si ricaricava la pagina. */
      ["buildDeviceCards", () => root.buildDeviceCards?.()],
      /* Il marchio: la testata la scrive l'avvio, da quello che il deposito
       * del browser aveva in quel momento. Nell'app con piu' case quel
       * deposito puo' essere di un'altra casa, e la configurazione appena
       * arrivata e' l'unica che sa il titolo di questa: senza questo passo
       * restava scritto quello di prima finche' non si riapriva l'app. */
      ["cdApplyBranding", () => root.cdApplyBranding?.()],
      ["render", () => root.render?.()],
    ],
    { onError: stepReporter(root.console, "configurazione ripristinata") },
  );
  root.dispatchEvent?.(new CustomEvent("dashboardmodern:persistence-restored", { detail: remote }));
}

/** Apply one shared snapshot to this device and refresh the runtime. */
function applySharedSnapshot(rawSnapshot) {
  const normalized = normalizeSharedSnapshot(rawSnapshot);
  if (!normalized) return false;
  const merged = mergeLegacyMissingConfig(normalized, localValues());
  if (!restoreValues(merged.values)) return false;
  state.remoteRevision = normalized.revision;
  state.remoteConfigured = meaningfulConfigValues(normalized.values);
  state.localWasConfigured = meaningfulLocal(localValues());
  rememberSynced(normalized.revision, normalized.updated_at, normalized.values);
  refreshRuntimeAfterRestore(merged);
  return true;
}

/** Read the per-user copy written by earlier releases, without writing to it. */
async function readLegacyUserData() {
  try {
    const fetchValue = async (key) =>
      (await bridgeRequest("frontend/get_user_data", { key }))?.value;
    const current = await fetchValue(userDataKey());
    return normalizeRemoteSnapshot(current || (await fetchValue(legacyUserDataKey())));
  } catch (error) {
    console.warn("[DashboardModern] legacy per-user config not readable", error);
    return null;
  }
}

/* La revisione da dire al ponte perche' risponda «uguale» invece di tutto:
 * solo se questo dispositivo ce l'ha davvero — letta, niente in sospeso, e
 * ogni chiave identica, al carattere, a come l'ha letta (`impronta`).
 * Altrimenti 0, e si legge tutto. */
export function revisioneGiaInMano({ local = {}, impronta = "", pendingAt = 0, syncedRevision = 0 } = {}) {
  if (!(Number(syncedRevision) > 0) || Number(pendingAt) > 0 || !impronta) return 0;
  if (!meaningfulConfigValues(local) || improntaDeiValori(local) !== String(impronta)) return 0;
  return Number(syncedRevision);
}

async function hydrateShared() {
  const prima = readMeta();
  const giaInMano = revisioneGiaInMano({
    local: localValues(),
    impronta: prima.synced_impronta,
    pendingAt: Math.max(Number(state.dirtyAt) || 0, Number(prima.pending_at) || 0),
    syncedRevision: Number(prima.synced_revision) || 0,
  });
  const response = await sharedGet({ seDiversaDa: giaInMano });
  state.lastPullAt = Date.now();
  const local = localValues();
  const meta = readMeta();
  const pendingAt = Math.max(Number(state.dirtyAt) || 0, Number(meta.pending_at) || 0);
  const syncedRevision = Number(meta.synced_revision) || 0;
  /* «Uguale a quella che hai»: vale solo se nel frattempo qui non e' cambiato
   * niente. Se e' cambiato, si rilegge tutto. */
  if (response?.unchanged === true) {
    const uguale =
      giaInMano > 0 &&
      Number(response?.snapshot?.revision) === giaInMano &&
      syncedRevision === giaInMano &&
      revisioneGiaInMano({ local, impronta: meta.synced_impronta, pendingAt, syncedRevision }) ===
        giaInMano;
    if (uguale) {
      state.remoteRevision = giaInMano;
      state.remoteConfigured = true;
      state.localWasConfigured = true;
      return false;
    }
    return hydrateSharedTutta();
  }
  return riconcilia(response, { local, meta, pendingAt, syncedRevision });
}

async function hydrateSharedTutta() {
  const response = await sharedGet();
  state.lastPullAt = Date.now();
  const local = localValues();
  const meta = readMeta();
  return riconcilia(response, {
    local,
    meta,
    pendingAt: Math.max(Number(state.dirtyAt) || 0, Number(meta.pending_at) || 0),
    syncedRevision: Number(meta.synced_revision) || 0,
  });
}

async function riconcilia(response, { local, meta, pendingAt, syncedRevision }) {
  let stored = normalizeSharedSnapshot(response?.snapshot);
  const recoverable = Array.isArray(response?.recoverable) ? response.recoverable : [];

  // First run against the shared store: adopt the per-user copy of this device
  // so an existing installation keeps its configuration.
  if (!stored || !meaningfulConfigValues(stored.values)) {
    const legacy = await readLegacyUserData();
    if (legacy && meaningfulConfigValues(legacy.values)) {
      const migrated = await sharedSet(
        {
          values: mergeLegacyMissingConfig(legacy, local).values,
          keys_revision: legacy.keys_revision,
          updated_at: legacy.updated_at || Date.now(),
        },
        { expectedRevision: stored?.revision ?? 0 },
      );
      const adopted = normalizeSharedSnapshot(migrated?.snapshot);
      if (adopted) stored = adopted;
    }
  }

  state.remoteRevision = stored?.revision || 0;
  state.remoteConfigured = Boolean(stored && meaningfulConfigValues(stored.values));
  const localConfigured = state.hydrated ? meaningfulLocal(local) : state.localWasConfigured;
  const daTenere = chiaviInSospeso(meta);
  const action = sharedReconcileAction({
    snapshot: stored,
    recoverable,
    local,
    localConfigured,
    pendingAt,
    syncedRevision,
    chiaviDaTenere: daTenere,
  });

  if (action === "push-local") return await pushShared();
  if (action === "restore-remote") return applySharedSnapshot(stored);
  if (action === "merge-local") {
    /* La copia remota per tutto, la propria dove si e' appena scritto — e poi
     * si rispinge, cosi' la modifica arriva anche agli altri dispositivi
     * invece di restare su questo. */
    const fusi = conLeModificheInSospeso(stored.values, local, daTenere, leggiBase());
    applySharedSnapshot({ ...stored, values: fusi });
    /* L'applicazione azzera le chiavi in sospeso e fissa la base sulla copia
     * fusa: si rimettono le chiavi tenute, cosi' la spinta che segue le porta. */
    rimettiInSospeso(daTenere);
    return await pushShared();
  }
  if (action === "auto-recover") {
    console.warn("[DashboardModern] shared configuration was empty; restoring the kept revision");
    const restored = await sharedRestoreRevision(recoverable[0].revision);
    return applySharedSnapshot(restored?.snapshot);
  }
  if (action === "in-sync") {
    state.localWasConfigured = localConfigured;
    rememberSynced(stored.revision, stored.updated_at, stored.values);
    /* Stessi valori ma busta vecchia: si ristampa, cosi' lo scatto porta la
     * revisione delle chiavi e la generazione correnti. */
    if (
      Number(stored.keys_revision) < CONFIG_KEYS_REVISION ||
      Number(stored.writer_generation) < WRITER_GENERATION
    )
      await pushShared();
    return false;
  }
  return false;
}

async function hydrateLegacyUserData() {
  const rawRemote = await migrateLegacyUserData(
    async (key) => (await bridgeRequest("frontend/get_user_data", { key }))?.value,
    (key, value) => bridgeRequest("frontend/set_user_data", { key, value }),
  );
  state.lastPullAt = Date.now();
  const local = localValues();
  const normalizedRemote = normalizeRemoteSnapshot(rawRemote);
  const remote = mergeLegacyMissingConfig(normalizedRemote, local);
  const meta = readMeta();
  const pendingAt = Math.max(Number(state.dirtyAt) || 0, Number(meta.pending_at) || 0);
  const localConfigured = state.hydrated ? meaningfulLocal(local) : state.localWasConfigured;
  const action = persistenceReconcileAction({ remote, localConfigured, pendingAt, local });

  if (action === "push-local") return await pushLegacyUserData();
  if (action === "restore-remote" && remote) {
    if (!restoreValues(remote.values)) return false;
    state.dirtyAt = 0;
    state.localWasConfigured = meaningfulLocal(localValues());
    writeMeta({ synced_at: Number(remote.updated_at) || Date.now(), pending_at: 0 });
    refreshRuntimeAfterRestore(remote);
    if (
      Number(remote.keys_revision) < CONFIG_KEYS_REVISION ||
      remote.migrated_from === "legacy-flat" ||
      !sameConfigValues(localValues(), remote.values)
    )
      await pushLegacyUserData();
    return true;
  }
  if (action === "in-sync" && remote) {
    state.dirtyAt = 0;
    state.localWasConfigured = localConfigured;
    writeMeta({ synced_at: Number(remote.updated_at) || Date.now(), pending_at: 0 });
    if (
      Number(remote.keys_revision) < CONFIG_KEYS_REVISION ||
      remote.migrated_from === "legacy-flat"
    )
      await pushLegacyUserData();
    return false;
  }
  if (action === "unsupported")
    console.warn("[DashboardModern] unsupported remote config snapshot retained without overwrite");
  return false;
}

function scheduleHydrateRetry(failures = state.transportFailures) {
  if (state.resetting || !hostedBridge() || state.hydrateRetryTimer) return;
  const index = Math.min(Math.max(Number(failures) || 0, 0), HYDRATE_RETRY_MS.length - 1);
  state.hydrateRetryTimer =
    root.setTimeout?.(() => {
      state.hydrateRetryTimer = 0;
      hydrateRemote({ force: true }).catch((error) =>
        root.console?.warn?.("[DashboardModern] config hydration retry failed", error),
      );
    }, HYDRATE_RETRY_MS[index]) || 0;
}

async function hydrateRemote(options = {}) {
  const force = options?.force === true;
  if (state.hydrating || state.resetting || (!force && state.hydrated) || !hostedBridge())
    return false;
  state.hydrating = true;
  const shared = sharedStoreEnabled();
  try {
    const changed = shared ? await hydrateShared() : await hydrateLegacyUserData();
    state.hydrated = true;
    state.transportFailures = 0;
    /* La lettura e' andata, cambiata o no. `persistence-restored` suona solo
     * quando la copia condivisa ha sovrascritto quella di qui: chi deve sapere
     * che adesso il deposito e' allineato — il travaso del nome dell'utente
     * admin (`la-config-e-di-chi-la-amministra-section.js`) — non lo sentiva
     * mai su un vetro gia' in pari. */
    try {
      root.dispatchEvent?.(
        new CustomEvent("dashboardmodern:persistence-hydrated", { detail: { changed } }),
      );
    } catch (_error) {
      /* Chi ascolta non fa fallire la lettura. */
    }
    return changed;
  } catch (error) {
    // A read that never completed says nothing about the stored configuration.
    // Leaving `hydrated` false keeps this device out of the writer role and
    // retries, instead of pushing whatever it happens to hold locally.
    console.warn("[DashboardModern] config restore skipped", error);
    if (shared) {
      state.transportFailures += 1;
      scheduleHydrateRetry();
    } else {
      state.hydrated = true;
    }
    return false;
  } finally {
    state.hydrating = false;
  }
}

/* Una scrittura fatta altrove — un'altra scheda, un'altra cornice — che
 * riguarda la configurazione di QUESTA plancia.
 *
 * «Controlla da dove arrivano quelle riconnessioni continue.» Il browser
 * avvisa ogni documento quando un altro, sullo stesso indirizzo, scrive nella
 * memoria locale; e qui a ogni avviso si rileggeva la configurazione
 * condivisa, su una presa nuova. Serve a chi tiene la stessa plancia aperta
 * in due schede: una la cambia, l'altra la rilegge. Ma l'avviso arriva per
 * QUALUNQUE chiave: il ricordo della strada di una telecamera, l'ultimo
 * numero letto dai cerchi dell'energia, la memoria di un'altra plancia, quella
 * di Home Assistant stesso. Con la plancia delle telecamere in una cornice e
 * un'altra aperta accanto, ognuna faceva rileggere l'altra a ogni sua
 * scrittura — una presa al secondo, e per ogni presa un filo verso Home
 * Assistant.
 *
 * Ci riguarda la scrittura di una chiave che viaggia, o del nostro registro
 * (`PERSIST_META_KEY`, che cambia quando l'altra scheda ha finito di
 * allineare), nel NOSTRO spazio: le chiavi stanno sotto `cd_<istanza>_`
 * (`legacy/storage-namespace.js`). Senza chiave — la memoria svuotata tutta
 * insieme — si rilegge, come prima. */
export function scritturaCheCiRiguarda(chiave, istanza = root.__DASHBOARDMODERN_STORAGE_NS__) {
  if (chiave === null || chiave === undefined) return true;
  let nome = String(chiave);
  const spazio = istanza ? `cd_${istanza}_` : "";
  if (spazio) {
    if (!nome.startsWith(spazio)) return false;
    nome = nome.slice(spazio.length);
  }
  return nome === PERSIST_META_KEY || CONFIG_KEYS.includes(nome);
}

function scheduleRemoteRefresh(delay = 0) {
  if (state.resetting || !hostedBridge()) return;
  if (root.document?.visibilityState === "hidden") return;
  if (state.refreshTimer) return;
  const elapsed = Date.now() - (Number(state.lastPullAt) || 0);
  const wait = Math.max(Number(delay) || 0, REMOTE_REFRESH_MIN_MS - elapsed, 0);
  state.refreshTimer =
    root.setTimeout?.(() => {
      state.refreshTimer = 0;
      hydrateRemote({ force: true }).catch((error) =>
        root.console?.warn?.("[DashboardModern] cross-device refresh failed", error),
      );
    }, wait) || 0;
  if (!state.refreshTimer) hydrateRemote({ force: true });
}

function installStorageMutationBridge() {
  const storage = root.localStorage;
  if (!storage || storage.__dmPersistenceMutationBridge) return false;
  const originalSetItem = storage.setItem?.bind(storage);
  const originalRemoveItem = storage.removeItem?.bind(storage);
  if (!originalSetItem || !originalRemoveItem) return false;

  /* Le scritture di proiezione del negozio non sono gesti.
   *
   * `persist` riscrive TUTTE le chiavi legacy dalla propria serializzazione —
   * all'avvio, dopo un ripristino, a ogni transact — anche quando nessuno ha
   * toccato niente: solo la forma del testo cambia. Prendere quelle
   * riscritture per modifiche dell'utente rendeva scrittore ogni dispositivo
   * acceso: la plancia vecchia rispingeva i suoi dati, quella nuova i propri,
   * e la configurazione — le foto dell'auto per prime — oscillava da sola,
   * un rimbalzo ogni giro di aggiornamento. Un gesto vero o scrive la chiave
   * direttamente (gli editor storici), o passa dal negozio con un transact —
   * che adesso lo annuncia da se'. */
  storage.setItem = function dashboardModernPersistentSetItem(key, value) {
    const managed = CONFIG_KEYS.includes(String(key));
    const before = managed ? storage.getItem(key) : null;
    const result = originalSetItem(key, value);
    if (
      managed &&
      before !== String(value) &&
      !storage.__dashboardStoreProjecting &&
      !state.hydrating &&
      !state.resetting &&
      !root.__DASHBOARDMODERN_PERSIST_RESTORE__ &&
      !root.__DASHBOARDMODERN_CONFIG_RESETTING__
    )
      queuePendingFromStorage(key);
    return result;
  };
  storage.removeItem = function dashboardModernPersistentRemoveItem(key) {
    const managed = CONFIG_KEYS.includes(String(key));
    const before = managed ? storage.getItem(key) : null;
    const result = originalRemoveItem(key);
    if (
      managed &&
      before !== null &&
      !storage.__dashboardStoreProjecting &&
      !state.hydrating &&
      !state.resetting &&
      !root.__DASHBOARDMODERN_PERSIST_RESTORE__ &&
      !root.__DASHBOARDMODERN_CONFIG_RESETTING__
    )
      queuePendingFromStorage(key);
    return result;
  };
  storage.__dmPersistenceMutationBridge = true;
  state.mutationBridgeInstalled = true;
  return true;
}

function resetConfirmation() {
  return t(
    "Eliminare tutta la configurazione GdAHome di questa plancia?",
    "Delete all GdAHome configuration for this dashboard?",
  );
}

/* Svuotare la propria configurazione, non quella di Home Assistant.
 *
 * La plancia ospitata vive in una cornice `srcdoc`, che eredita l'origine della
 * pagina che la contiene: la sua memoria del browser e' la stessa di Home
 * Assistant. Svuotarla tutta — che e' quello che faceva "Elimina tutta la
 * configurazione" — cancellava anche cio' che Home Assistant ci tiene: il tema
 * scelto, la barra laterale, le preferenze. Chi lo faceva si ritrovava tutte le
 * altre plance sbiancate, col tema tornato a quello di partenza e nessuna
 * traccia di dove fosse finita la sua scelta.
 *
 * Si tolgono le chiavi nostre, riconosciute dal prefisso, e nient'altro. */
const OWN_STORAGE_PREFIXES = Object.freeze(["cd_", "dm_", "dashboardmodern"]);

export const isOwnStorageKey = (key) =>
  OWN_STORAGE_PREFIXES.some((prefix) => String(key ?? "").startsWith(prefix));

/* Elencare e togliere devono parlare la stessa lingua.
 *
 * Quando piu' plance vivono sulla stessa origine, `storage-namespace.js`
 * antepone `cd_<istanza>_` a ogni chiave nostra: chi scrive `cd_stanze` la
 * ritrova come `cd_e2e-1_cd_stanze`. Ma il giro sulle chiavi le mostra come
 * sono scritte davvero, mentre `removeItem` vuole il nome corto e ci rimette
 * lui il prefisso. Passargli il nome lungo significa cercare
 * `cd_<istanza>_cd_<istanza>_cd_stanze`, che non esiste: non si cancellava
 * nulla. Si toglie qui il prefisso prima di restituire la chiave, e le chiavi
 * di un'altra plancia restano dove sono. */
const storageNamespacePrefix = () => {
  const istanza = root.__DASHBOARDMODERN_STORAGE_NS__;
  return istanza ? `cd_${istanza}_` : "";
};

export function clearOwnStorage(storage = root.localStorage) {
  if (!storage) return false;
  const prefisso = storageNamespacePrefix();
  const nostre = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!isOwnStorageKey(key)) continue;
    if (!prefisso) {
      nostre.push(key);
      continue;
    }
    // Il prefisso lo prendono solo le chiavi `cd_`/`dm_`: le altre nostre
    // passano com'e'. Con il prefisso attivo sono nostre solo le chiavi della
    // nostra istanza, quelle delle altre plance restano dove sono.
    const nome = String(key);
    if (nome.startsWith(prefisso)) nostre.push(nome.slice(prefisso.length));
    else if (!/^(cd_|dm_)/.test(nome)) nostre.push(nome);
  }
  for (const key of nostre) storage.removeItem(key);
  return true;
}

export async function resetAllConfig({ skipConfirm = false, reload = true } = {}) {
  if (state.resetting) return false;
  if (!skipConfirm && root.confirm && !root.confirm(resetConfirmation())) return false;
  state.resetting = true;
  state.hydrated = true;
  state.localWasConfigured = false;
  root.__DASHBOARDMODERN_CONFIG_RESETTING__ = true;

  try {
    if (state.pushPromise) await state.pushPromise;
    await Promise.resolve();
  } catch (_error) {}

  try {
    clearOwnStorage();
  } catch (error) {
    state.resetting = false;
    delete root.__DASHBOARDMODERN_CONFIG_RESETTING__;
    root.console?.error?.("[DashboardModern] local reset failed", error);
    return false;
  }

  // Storage is empty, memory is not: the canonical store still holds the whole
  // plancia and projects it back onto the legacy keys on the next write, which
  // is why a reset used to leave a stray light and an empty quick action
  // behind. Empty it here, before anything can write again.
  try {
    root.DashboardModernModules?.store?.reset?.();
  } catch (_error) {}

  const empty = snapshot();
  try {
    if (sharedStoreEnabled()) {
      // An explicit reset is the one write allowed to empty the plancia. It is
      // flagged as such so the store keeps the previous revision without ever
      // restoring it behind the user's back.
      await sharedSet(empty, { reset: true });
      state.remoteConfigured = false;
      state.remoteRevision = 0;
    } else if (hostedBridge()) {
      await bridgeRequest("frontend/set_user_data", { key: userDataKey(), value: empty });
    }
  } catch (error) {
    root.console?.warn?.("[DashboardModern] remote reset deferred", error);
    state.dirtyAt = Date.now();
    writeMeta({ pending_at: state.dirtyAt });
    state.needsPush = true;
    schedulePush();
  }

  try {
    clearOwnStorage();
  } catch (_error) {}

  root.dispatchEvent?.(new CustomEvent("dashboardmodern:config-reset", { detail: empty }));
  if (reload) root.setTimeout?.(() => reloadDashboard(), 40);
  else {
    state.resetting = false;
    delete root.__DASHBOARDMODERN_CONFIG_RESETTING__;
  }
  return true;
}

function installResetOwner() {
  if (typeof root.wzResetAll !== "function" || root.wzResetAll.__dmCanonicalReset) return false;
  const canonical = function dashboardModernResetAll() {
    return resetAllConfig();
  };
  canonical.__dmCanonicalReset = true;
  canonical.__dmPrevious = root.wzResetAll;
  root.wzResetAll = canonical;
  state.resetOwnerInstalled = true;
  return true;
}

function disableLegacySyncState() {
  root.__DASHBOARDMODERN_PERSISTENCE_OWNER__ = "modern-v1";
  for (const key of LEGACY_SYNC_CONTROL_KEYS) {
    try {
      root.localStorage?.removeItem?.(key);
    } catch (_error) {}
  }
  try {
    root._cdSyncReqId = -1;
  } catch (_error) {}
}

export function installConfigPersistenceSection() {
  /* L'anteprima del Config (#379) legge la configurazione che la plancia di
   * fuori ha gia' portato a casa, e non ne manda nessuna: quello che si salva
   * li' dentro lo scrive chi la ospita. Due plance che spingono la stessa
   * configurazione sarebbero due padroni dello stesso formato. */
  if (root.__DASHBOARDMODERN_ANTEPRIMA__) {
    state.installed = true;
    disableLegacySyncState();
    root.cdMarkDirty = () => false;
    root.cdSyncPush = () => Promise.resolve(false);
    root.cdSyncPull = () => Promise.resolve(false);
    return;
  }
  if (state.installed) {
    disableLegacySyncState();
    installResetOwner();
    installStorageMutationBridge();
    return;
  }
  state.installed = true;
  state.localWasConfigured = meaningfulLocal();
  const initialMeta = readMeta();
  const legacyPending = legacyPendingTimestamp();
  state.dirtyAt = Math.max(Number(initialMeta.pending_at) || 0, legacyPending);
  state.remoteRevision = Number(initialMeta.synced_revision) || 0;
  if (legacyPending) writeMeta({ pending_at: state.dirtyAt });
  disableLegacySyncState();

  // Intentionally do NOT invoke the legacy cdMarkDirty/cdSyncPush functions.
  // They used a flat payload while this owner uses {version, updated_at, values}
  // and the two writers racing on the same HA key is the root cause of devices
  // showing different configurations.
  root.cdMarkDirty = function dashboardModernMarkDirty() {
    return markPending();
  };

  root.cdSyncPush = function dashboardModernSyncPush() {
    if (!state.hydrated || state.hydrating) {
      return hydrateRemote().then(() => true);
    }
    markPending({ schedule: false });
    return schedulePush();
  };

  root.cdSyncPull = () => hydrateRemote({ force: true });
  root.dmResetAllConfig = resetAllConfig;
  installResetOwner();
  installStorageMutationBridge();

  root.addEventListener?.("dashboardmodern:legacy-ready", () => {
    disableLegacySyncState();
    installResetOwner();
    installStorageMutationBridge();
    root.setTimeout?.(() => hydrateRemote(), 0);
  });
  root.addEventListener?.("dashboardmodern:runtime-ready", () => {
    disableLegacySyncState();
    installResetOwner();
    installStorageMutationBridge();
    root.setTimeout?.(() => hydrateRemote(), 0);
  });

  /* Il gesto annunciato dal negozio: un transact che ha cambiato davvero il
   * contenuto. E' il canale con cui gli editor che passano dal negozio —
   * l'Energia, le Persone — continuano a sincronizzare, ora che le scritture
   * di proiezione tacciono. */
  root.addEventListener?.("dashboardmodern:store-user-write", () => markPending());

  root.addEventListener?.("focus", () => scheduleRemoteRefresh(40));
  root.addEventListener?.("pageshow", () => scheduleRemoteRefresh(40));
  root.addEventListener?.("storage", (evento) => {
    if (scritturaCheCiRiguarda(evento?.key)) scheduleRemoteRefresh(40);
  });
  root.document?.addEventListener?.("visibilitychange", () => {
    if (root.document?.visibilityState === "visible") scheduleRemoteRefresh(40);
  });
}

senzaCadere(installConfigPersistenceSection);
