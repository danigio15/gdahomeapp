import {
  HomeAssistantBroker,
  PERIOD_SOURCES,
  archiDelPeriodo,
  baselineRange,
  chiaveDellArco,
  giorniPerLaMedia,
  ilGiornoDelPicco,
  periodConsumption,
  periodRange,
  recorderBucketConsumptions,
  rowTimestamp,
  sorgenteDichiarata,
  smistaIPiani,
  sourcePlans,
  isCumulativeEnergyEntity,
  mesiDaiGiorni,
} from "../core/period-service.js";
import { quotaSolareDelDispositivo } from "../core/quota-solare-del-dispositivo.js";
import {
  cEIlFotovoltaico,
  siPuoDireLAutosufficienza,
} from "../core/il-fotovoltaico-di-questa-casa.js";
import {
  CHIAVE_FASCE,
  normalizzaLeFasce,
  prezzoMedioDelleFasce,
} from "../core/fasce-della-tariffa.js";
import { reconcileEnergyBundle } from "./energy-calculations-section.js";
import {
  DEFAULT_EXPORT_RATE,
  DEFAULT_IMPORT_RATE,
  importRateEntity,
  resolveRate,
} from "../core/energy-calculations.js";
import {
  allStates,
  clean,
  dashboardStore,
  doc,
  english,
  esc,
  finite,
  formatNumber,
  ilContoEsattoDelleFasce,
  installStyle,
  lexicalGlobal,
  onEditorRedraw,
  readJson,
  root,
  scriviSeCambia,
  scriviTestoSeCambia,
  section,
  selectedPeriod,
  t,
  wrapFunction,
  senzaCadere,
} from "./shared.js";
import {
  isHostedDashboard,
  sanitizeHostedCredentials,
  waitForHostedBridge,
} from "../transport/hosted-bridge-guard.js";
import {
  IMPIANTO_SCELTO_KEY,
  PLANT_GROUPS,
  pickPlant,
  plantList,
  plantModel,
} from "../core/energy-plants.js";
import { persistEnergyField as writeEnergyField } from "../core/energy-writer.js";
import { runtimeMetrics } from "../core/runtime-metrics.js";
import { BUILD_INFO } from "../../legacy/build-info.js";
import { lEnergiaInParole, laPotenzaInParole } from "../core/le-unita-della-corrente.js";

root.__DM_20260815C__ = true;
const KEY = "__DASHBOARDMODERN_RUNTIME_ROOT__";
const VERSION = BUILD_INFO.dashboardVersion || BUILD_INFO.integrationVersion || "UNBUILT";
const state = (root[KEY] ||= {});
Object.assign(state, {
  installed: true,
  version: VERSION,
  ready: Boolean(state.ready),
  generation: Number(state.generation) || 0,
  bundle: state.bundle || null,
  selected: state.selected || null,
  lastRefreshAt: Number(state.lastRefreshAt) || 0,
  refreshTimer: state.refreshTimer || 0,
  retryCount: Number(state.retryCount) || 0,
  projectionFrame: state.projectionFrame || 0,
  applying: false,
  brokerStarted: Boolean(state.brokerStarted),
  observer: state.observer || null,
  listeners: Boolean(state.listeners),
  wrappers: state.wrappers || new Set(),
  storeUnsubscribe: state.storeUnsubscribe || null,
  lastError: "",
  /* Il carico in corso — la sua chiave, la promessa, quante delle sue domande
   * hanno risposto: una seconda richiesta con la stessa chiave si accoda a lui. */
  caricoInCorso: null,
  /* Quante volte la configurazione dell'Energia e' cambiata. Entra nella
   * chiave del carico: un pacchetto letto sulla configurazione di prima si
   * riconosce a risposta arrivata e si butta via. */
  configurazione: Number(state.configurazione) || 0,
  /* Le quote di sole misurate, per apparecchio e per periodo. La chiave e'
   * `entita|anno-mese`; il valore sono le due spartizioni, quella del mese e
   * quella dell'anno. Una volta misurate non si rimisurano: sono ore di
   * statistiche, e il numero di un periodo chiuso non cambia piu'. */
  quote: state.quote instanceof Map ? state.quote : new Map(),
  /* Le misure in volo, per non chiedere due volte la stessa cosa mentre la
   * prima sta ancora tornando. */
  quoteInCorso: state.quoteInCorso instanceof Set ? state.quoteInCorso : new Set(),
});
root.__DASHBOARDMODERN_RUNTIME_0150__ = state;

/* La chiave di un carico: il periodo, l'impianto e la configurazione che
 * legge. Sono le tre cose che rendono vecchio un pacchetto — non il fatto che
 * nel frattempo qualcuno abbia chiesto di nuovo. */
function chiaveDelCarico(period) {
  const mese = `${Number(period?.year) || 0}-${Number(period?.month) || 0}`;
  return `${mese}|${impiantoScelto()}|${state.configurazione}`;
}

const PLACEHOLDER = "__dashboardmodern_hosted__";

class SafeHomeAssistantBroker extends HomeAssistantBroker {
  token() {
    const token = clean(super.token());
    return token === PLACEHOLDER ? "" : token;
  }

  async connect() {
    if (isHostedDashboard()) {
      sanitizeHostedCredentials();
      await waitForHostedBridge({ timeout: 5000, interval: 25 });
    }
    return super.connect();
  }

  handleMessage(event, resolveConnection, rejectConnection) {
    let message = null;
    try {
      message = JSON.parse(event?.data || event);
    } catch (_error) {}
    if (message?.type === "auth_required" && isHostedDashboard()) {
      const error = new Error("Hosted DashboardModern transport requested native authentication");
      try {
        this.socket?.close?.();
      } catch (_error) {}
      rejectConnection(error);
      return;
    }
    return super.handleMessage(event, resolveConnection, rejectConnection);
  }
}

/* Quanto vale una risposta del Recorder lo decide il broker, e solo lui.
 *
 * Qui c'erano dieci secondi scritti a mano sopra i suoi — che portano
 * scritta accanto la ragione: le statistiche si compilano ogni cinque
 * minuti, e richiederle piu' spesso e' lavoro sul server in cambio di
 * niente. Due padroni sullo stesso numero, e a comandare era quello senza
 * la ragione. */
const broker = new SafeHomeAssistantBroker({ timeout: 12000 });
root.DashboardModernEnergyService = Object.freeze({
  statistics: (ids, start, end, period) => broker.statistics(ids, start, end, period),
  /* Un mese non si chiede al Recorder: si conta sommando i suoi giorni.
   *
   * «I dati della wallbox sono ancora sbagliati: il totale consumato da inizio
   *  anno e' 1440,76 kWh.» La plancia ne diceva 546, e il conto dell'anno e'
   * fatto sommando i mesi.
   *
   * Chiedendo al Recorder gli intervalli mensili, il consumo di un mese esce
   * dalla differenza fra il contatore di fine mese e quello del mese prima.
   * Su un contatore di sempre e' esatto. Su uno che si azzera ogni mese — e il
   * contatore mensile di una wallbox e' proprio quello — quei due numeri non
   * stanno sulla stessa scala: la sottrazione da il divario fra due mesi
   * invece del consumo di uno, e con lo zero come pavimento l'anno esce una
   * frazione di quello vero. Il grafico dei giorni, sulla stessa entita', era
   * giusto: e' la prova che i giorni si possono sommare e i mesi no.
   *
   * Quindi i mesi si chiedono a giorni e si sommano. Costa una domanda piu'
   * grossa — trecentosessantacinque righe invece di dodici, una volta, e la
   * risposta si tiene in cache — e non sbaglia in nessuno dei due casi: su un
   * contatore di sempre da lo stesso identico numero di prima.
   *
   * Sta qui e non nel guscio perche' i mesi li chiedono in tre — il bilancio
   * dell'anno, il riepilogo del dispositivo, lo storico dei mesi passati — e
   * questa e' la porta da cui passano tutti e tre. */
  async statisticsWithGrowth(ids, start, end, period = "day") {
    const boundary = new Date(start);
    const aGiorni = period === "month";
    const passo = aGiorni ? "day" : period;
    const baselineStart = new Date(boundary);
    if (passo === "hour") baselineStart.setHours(baselineStart.getHours() - 2);
    else baselineStart.setDate(baselineStart.getDate() - 2);
    const result = await broker.statistics(ids, baselineStart, end, passo);
    return Object.fromEntries(
      ids.map((id) => {
        const ordered = (result[id] || [])
          .slice()
          .sort((a, b) => new Date(a.start) - new Date(b.start));
        const before = ordered.filter((row) => new Date(row.start) < boundary);
        const within = ordered.filter(
          (row) => new Date(row.start) >= boundary && new Date(row.start) < new Date(end),
        );
        const crescite = recorderBucketConsumptions(within, before.at(-1) || null);
        return [id, aGiorni ? mesiDaiGiorni(crescite) : crescite];
      }),
    );
  },
  consumption: periodConsumption,
  buckets: recorderBucketConsumptions,
  broker,
  /* La porta di tutti i giorni e' gentile: con un pacchetto fresco in mano non
   * si chiede niente al Recorder, si ridisegna quello che c'e'.
   *
   * Era una forzatura, e la usavano i giri del guscio — `cdTotalsRun` due
   * secondi e mezzo dopo l'accesso, `cdRefreshPeriodDeltas` a ogni ridisegno
   * del Report — cioe' proprio chi non ha idea di cosa sia gia' stato letto.
   * Il guscio si tiene in mano quei nomi da prima che i moduli esistano
   * (`setTimeout(cdTotalsRun, 2500)` prende la funzione di allora), quindi
   * riscriverli non basta: e' la porta a dover essere gentile.
   *
   * La decisione di cosa sia fresco sta qui e in nessun altro posto — e' la
   * stessa cadenza con cui l'Energia si aggiorna da sola — cosi' chi chiede
   * da fuori non ne tiene una copia che un giorno diverge. */
  refresh: () => refreshEnergyIfStale(),
  /* E chi ha ragione di insistere ha la sua porta: si sono appena cambiati i
   * prezzi, e il pacchetto va rifatto anche se e' di un secondo fa. */
  refreshNow: () => scheduleEnergyRefresh(true),
});

const ENERGY_KEYS = PERIOD_SOURCES.map((item) => item.key);
const FLOW_IDS = Object.freeze([
  "v-solar-day",
  "v-home-day",
  "v-grid-day",
  "v-battery-day",
  "v-solar-month",
  "v-home-month",
  "v-grid-month",
  "v-battery-month",
  "ed-kpi-prod",
  "ed-kpi-cons",
]);
const ENTITY_ID = /^[a-z_][a-z0-9_]*\.[a-z0-9_]+$/i;

/* Dove si tiene l'impianto che si sta guardando: la casella la nomina il core,
 * qui si ri-espone per chi la conosceva da questo indirizzo. */
export { IMPIANTO_SCELTO_KEY };

/* La casa che si sta guardando.
 *
 * «Io ho una casa che e' l'unione di due appartamenti, quindi ho 2 misuratori
 * di consumo»: da qui in giu' tutta la sezione legge i quattro gruppi di UN
 * impianto, non del documento intero. Con un impianto solo — che e' il caso di
 * chiunque non abbia chiesto il contrario — l'impianto e' il primo, i suoi
 * gruppi sono quelli scritti al primo livello, e da qui esce esattamente
 * l'oggetto che usciva prima. */
/** L'impianto aperto adesso, se ce n'e' piu' d'uno. */
export const impiantoScelto = () => clean(root.localStorage?.getItem(IMPIANTO_SCELTO_KEY));

function energyModel() {
  return plantModel(section("energy", {}), impiantoScelto());
}

/* La configurazione com'e' stata scritta, per la maschera che la mostra.
 *
 * Il modello che leggono le pagine esce filtrato: con un contatore totale
 * valido i campi di periodo ne restano fuori, perche' i periodi si ricavano dal
 * totale. La maschera di configurazione pero' deve mostrare cio' che c'e'
 * scritto: leggendo il modello filtrato mostrerebbe quei campi vuoti, e il
 * primo salvataggio riscriverebbe quel vuoto sopra le entita' che la persona
 * aveva messo — cancellandole per sempre. */
function configuredEnergyModel() {
  const store = dashboardStore();
  const value = store?.getSection?.("energy");
  const grezzo = value && typeof value === "object" && !Array.isArray(value) ? value : null;
  if (!grezzo) return energyModel();
  /* E la maschera mostra l'impianto che si sta configurando, non sempre il
   * primo: con due misuratori sotto lo stesso tetto, aprire la scheda del
   * secondo e vedere le entita' del primo vorrebbe dire riscriverle addosso al
   * primo salvataggio. */
  const impianto = pickPlant(plantList(grezzo), impiantoScelto());
  if (!impianto) return grezzo;
  return {
    ...grezzo,
    ...Object.fromEntries(PLANT_GROUPS.map((gruppo) => [gruppo, impianto[gruppo]])),
  };
}

function entityOverrides() {
  const current = section("entityOverrides", null);
  return current && typeof current === "object"
    ? current
    : readJson("cd_entity_overrides", root.ENTITY_OVERRIDES || {});
}

function hasConfiguredEnergy() {
  const energy = energyModel();
  return PERIOD_SOURCES.some((definition) => {
    const group = energy?.[definition.group] || {};
    return Boolean(
      clean(group[definition.totalKey]) ||
      Object.values(definition.periodKeys).some((key) => clean(group[key])),
    );
  });
}

function collectEntityIds(value, output, depth = 0) {
  if (depth > 10 || value == null) return;
  if (typeof value === "string") {
    const id = clean(value);
    if (ENTITY_ID.test(id)) output.add(id);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry) => collectEntityIds(entry, output, depth + 1));
    return;
  }
  if (typeof value === "object")
    Object.values(value).forEach((entry) => collectEntityIds(entry, output, depth + 1));
}

function eventEntityIds(event) {
  const values = event?.detail?.entity_ids || [event?.detail?.entity_id];
  return new Set((Array.isArray(values) ? values : [values]).map(clean).filter(Boolean));
}

function energyRefreshEntityIds() {
  const ids = new Set();
  collectEntityIds(energyModel(), ids);
  canonicalDevices().forEach((device) => {
    for (const value of [device.entity, device.history, device.total_energy_entity]) {
      const id = clean(value);
      if (ENTITY_ID.test(id)) ids.add(id);
    }
  });
  return ids;
}

export function stateChangeAffectsEnergy(event) {
  const changed = eventEntityIds(event);
  if (!changed.size) return false;
  const configured = energyRefreshEntityIds();
  return [...changed].some((id) => configured.has(id));
}

function selectedDate(period = selectedPeriod()) {
  return new Date(period.year, period.month - 1, 1);
}

function emptyPeriod() {
  return Object.freeze(Object.fromEntries(ENERGY_KEYS.map((key) => [key, 0])));
}

function buildPeriodRecord(plans, values) {
  const byKey = new Map(plans.map((plan) => [plan.key, plan]));
  const missing = plans.filter((plan) => !values.has(plan.key));
  const data = {};
  ENERGY_KEYS.forEach((key) => {
    data[key] = byKey.has(key) ? finite(values.get(key)) : 0;
  });
  return {
    data: Object.freeze(data),
    plans,
    values,
    complete: missing.length === 0,
    missing,
  };
}

/* I piani delle fonti — casa, rete, sole, batteria — per un periodo.
 *
 * Prima ogni periodo si portava dietro anche la sua domanda al Recorder. I
 * piani e le domande adesso sono due cose separate: qui si dice COSA serve, e
 * chi legge mette insieme tutto quello che condivide lo stesso arco di tempo
 * in una domanda sola (vedi `loadAtomicEnergyBundle`). */
export function pianiDelleFonti(kind) {
  return sourcePlans(
    energyModel(),
    kind,
    allStates(),
    entityOverrides(),
    root.resolveEntity || ((value) => value),
  );
}

function canonicalDevices() {
  const build = root.DashboardModernModules?.data?.canonicalReportDevices;
  if (typeof build === "function") {
    return build(section("appliances", []), section("loads", []), allStates());
  }
  return [...section("appliances", []), ...section("loads", [])]
    .filter((item) => item?.show_in_report !== false)
    .map((item) => ({
      ...item,
      entity:
        clean(item.total_energy_entity) ||
        clean(item.report_entity) ||
        clean(item.history_entity) ||
        clean(item.energy_entity) ||
        clean(item.monthly_energy_entity),
    }))
    .filter((item) => item.entity);
}

/* I piani dei carichi: quanto ha consumato oggi ognuno. */
function pianiDeiCarichi() {
  return section("energyLoads", []).flatMap((load) => {
    const entity = clean(load.energy_entity);
    return entity ? [{ key: load.id, entity, source: entity, kind: "day", direct: false }] : [];
  });
}

function pianiPerIDispositivi(elenco, kind, prefisso = "report-device") {
  const states = allStates();
  /* Ogni piano si porta dietro l'entita' da cui la sua e' fatta, se lo
   * dichiara. Serve quando le statistiche dell'aiutante sono piu' corte
   * dell'apparecchio: la testa che manca ce l'ha la sorgente (vedi
   * `sorgenteDichiarata`). */
  const sorgente = (entity) => sorgenteDichiarata(entity, states);
  return elenco.flatMap((item, index) => {
    const history = clean(item.history);
    const entity = clean(item.entity);
    const key = clean(item.key) ? `${prefisso}:${clean(item.key)}` : `${prefisso}-${index}`;
    if (history && item.cumulative !== false) {
      return [
        {
          key,
          entity: history,
          source: history,
          kind,
          direct: false,
          sorgente: sorgente(history),
        },
      ];
    }
    // A period helper (for example sensor.energy_mese_microonde) is useful only
    // for the current month. HomeAssistantBroker.valuesForPlans intentionally
    // refuses direct values for past months, and annual history requires a real
    // cumulative meter instead of reusing a monthly measurement.
    if (kind === "month" && entity) {
      return [{ key, entity, source: entity, kind, direct: true, sorgente: sorgente(entity) }];
    }
    return [];
  });
}

/* Gli apparecchi che il Report non mostra, ma un cerchio del flusso puo'
 * contenere (segnalato in revisione).
 *
 * `show_in_report: false` dice «non voglio vederlo nel Report», e per il
 * Report va benissimo. Ma un apparecchio nascosto li' puo' stare lo stesso
 * dentro un cerchio di gruppo del flusso, e se il suo unico strumento e' un
 * contatore di vita il periodo glielo puo' dare solo il Recorder: senza questi
 * piani, quell'apparecchio al suo cerchio non porta niente.
 *
 * Il Report resta esattamente com'era. Quello che si allarga sono i **valori**,
 * che il paniere indicizza per entita'; l'elenco `devices` — quello che il
 * Report disegna — non li vede passare. Erano due domande diverse infilate in
 * una risposta sola, e tenerle separate costa una passata in piu' del Recorder
 * soltanto a chi ha davvero apparecchi nascosti.
 *
 * Si passa dalla stessa `canonicalReportDevices`, con il permesso forzato: la
 * risoluzione dell'entita' e del contatore di vita e' delicata, e riscriverla
 * qui accanto vorrebbe dire due regole che un giorno divergono. */
function dispositiviFuoriDalReport(devices) {
  const build = root.DashboardModernModules?.data?.canonicalReportDevices;
  if (typeof build !== "function") return [];
  const nascosti = section("appliances", []).filter((item) => item?.show_in_report === false);
  if (!nascosti.length) return [];
  const gia = new Set(devices.map((item) => clean(item.entity)).filter(Boolean));
  return build(
    nascosti.map((item) => ({ ...item, show_in_report: true })),
    [],
    allStates(),
  ).filter((item) => clean(item.entity) && !gia.has(clean(item.entity)));
}

/* I piani dei dispositivi del Report, piu' quelli che il Report non mostra ma
 * un cerchio del flusso puo' contenere. */
function pianiDeiDispositivi(kind) {
  const devices = canonicalDevices();
  return {
    devices,
    plans: [
      ...pianiPerIDispositivi(devices, kind),
      ...pianiPerIDispositivi(dispositiviFuoriDalReport(devices), kind, "flow-hidden"),
    ],
  };
}

/* Il paniere dei dispositivi e' indicizzato per entita', non per piano: e' con
 * quella che lo cercano il Report e i cerchi del flusso. */
/* I giorni per entita', come `valoriPerEntita` fa coi totali.
 *
 * Le chiavi del paniere sono prefissate — «disp:month:» — perche' nello stesso
 * paniere finiscono il giorno, il mese e l'anno; qui si torna al nome
 * dell'entita', che e' quello che chi disegna ha in mano. */
function giorniPerEntita(plans, giorni, prefisso) {
  const perEntita = new Map();
  if (!(giorni instanceof Map) || giorni.size === 0) return perEntita;
  plans.forEach((plan) => {
    const serie = giorni.get(`${prefisso}${plan.key}`);
    if (!Array.isArray(serie) || !serie.length) return;
    perEntita.set(plan.entity, serie);
    perEntita.set(plan.source, serie);
  });
  return perEntita;
}

/* Le teste dei contatori per entita', come `giorniPerEntita` fa con le serie.
 *
 * Ogni voce e' quella che torna da `testaDellArco`: quanta ne ha e se e' stata
 * contata nel totale. */
function ammanchiPerEntita(plans, ammanchi, prefisso) {
  const perEntita = new Map();
  if (!(ammanchi instanceof Map) || ammanchi.size === 0) return perEntita;
  plans.forEach((plan) => {
    const testa = ammanchi.get(`${prefisso}${plan.key}`);
    if (!Number.isFinite(testa?.quanta) || testa.quanta <= 0) return;
    perEntita.set(plan.entity, testa);
    perEntita.set(plan.source, testa);
  });
  return perEntita;
}

function valoriPerEntita(plans, valori) {
  const values = new Map();
  plans.forEach((plan) => {
    const value = valori.get(plan.key);
    if (!Number.isFinite(value)) return;
    values.set(plan.entity, value);
    values.set(plan.source, value);
  });
  return values;
}

function letturaDelGuscio(key) {
  const configured = root.cdCfg?.(key);
  if (configured !== undefined && configured !== null && configured !== "") return configured;
  return root.localStorage?.getItem(key);
}

/**
 * Il prezzo di un kWh comprato, PRIMA che le fasce ci mettano bocca.
 *
 * I default del guscio vivono in `resolveRate`, e solo la': il modulo partiva
 * da zero, il guscio dai suoi numeri, e nel Report gli euro si alternavano tra
 * calcolati e «0,00». Chi salva un costo suo lo vince comunque; lo zero
 * esplicito il salvataggio non lo scrive. Il prezzo di acquisto puo' anche
 * essere un'entita' scelta nel modello canonico: in quel caso si legge il suo
 * stato, che si aggiorna da solo.
 *
 * Questo numero ha tre lettori — questa sezione, il Report e il blocco delle
 * fasce — e ognuno ci fa una cosa diversa: chi lo pesa sulle ore, chi lo usa
 * come ripiego per una fascia senza numero, chi lo confronta con la spesa
 * vera. La lettura pero' e' una sola: scritta tre volte, il giorno che il
 * prezzo cambia casa lo imparerebbe uno solo dei tre.
 */
export function prezzoUnicoDiAcquisto() {
  const entita = importRateEntity(section("energy", {}));
  let sorgente = letturaDelGuscio("cd_costo_kwh");
  if (entita) {
    try {
      sorgente = clean(root.resolveEntity?.(entita) || entita);
    } catch (_error) {
      sorgente = entita;
    }
  }
  return resolveRate(sorgente, allStates(), DEFAULT_IMPORT_RATE);
}

function rates() {
  const read = letturaDelGuscio;
  const states = allStates();
  /* Le fasce orarie, quando ci sono (#72).
   *
   * Qui il prezzo serve per un PERIODO — il giorno, il mese, l'anno del
   * Report — e per un periodo le fasce non danno un conto ma una stima: la
   * plancia sa quanti kWh sono passati, non in che ore. Si prende la media
   * pesata sulle ore che ogni fascia copre, che e' la stima che non favorisce
   * nessuna ipotesi. Il prezzo di ADESSO, che invece e' esatto, e' quello che
   * usa il costo di un ciclo (`appliance-showcase-section`).
   *
   * Il prezzo unico resta il ripiego, e non e' una formalita': una fascia
   * senza il suo numero vale quello, e chi le fasce non le ha non si accorge
   * di niente. */
  const unico = prezzoUnicoDiAcquisto();
  return {
    importPrice: prezzoMedioDelleFasce(normalizzaLeFasce(readJson(CHIAVE_FASCE, {})), unico),
    exportPrice: resolveRate(read("cd_prezzo_immissione"), states, DEFAULT_EXPORT_RATE),
  };
}

/* Il messaggio tecnico che dice quali caselle sono rimaste vuote: lo legge
 * `spiegazioneDellErrore`, che lo trasforma nella riga che si vede. */
function incompleteMessage(mancanti) {
  return mancanti
    .map(({ kind, plan }) => `${kind}:${plan.group}.${plan.key}:${plan.entity}`)
    .join(", ");
}

/* L'anno si chiede in due pezzi: i mesi chiusi e il mese aperto.
 *
 * Un mese chiuso non cambia mai piu': la sua risposta si tiene, e a ogni giro
 * si rilegge soltanto il mese in corso — che e' l'arco che si stava gia'
 * chiedendo per la Mensile, quindi non costa nemmeno una domanda in piu'. Il
 * conto dell'anno e' la somma delle due crescite.
 *
 * Si puo' spezzare solo quando i due archi finiscono nello stesso istante,
 * cioe' quando si guarda il mese in corso dell'anno in corso: su un mese
 * passato l'anno contiene anche i mesi che vengono dopo, e la somma dei due
 * pezzi non sarebbe l'anno. Li' l'anno resta una domanda sola — ma chiusa, e
 * quindi tenuta a lungo. */
export function archiDellAnno(monthDate, now = new Date()) {
  const anno = periodRange("year", monthDate, now);
  const mese = periodRange("month", monthDate, now);
  if (mese.end.getTime() !== anno.end.getTime()) return [anno];
  /* A gennaio i mesi chiusi non ci sono: l'arco esce vuoto e chi legge lo
   * salta da solo. */
  return [{ ...anno, end: mese.start, next: mese.start }, mese];
}

/* Una famiglia di piani che si legge insieme, e su quali archi.
 *
 * Le chiavi dei piani si prefissano perche' finiscono tutte nello stesso
 * paniere: «casa» del giorno e «casa» del mese sono due cose diverse, e senza
 * il prefisso la seconda si sommerebbe alla prima. */
function letturaDi(plans, date, states, prefisso, archi) {
  const { valori, daRicavare } = smistaIPiani(plans, date, states);
  return {
    plans,
    valori,
    prefisso,
    archi,
    daRicavare: daRicavare.map((plan) => ({ ...plan, key: `${prefisso}${plan.key}` })),
  };
}

/* Le caselle che il Recorder non ha saputo riempire, con il nome dell'entita'
 * che le riguarda: e' quello che chi guarda deve poter leggere. */
function mancantiDi(kind, record) {
  return record.missing.map((plan) => ({ kind, plan }));
}

/* Il pacchetto dei periodi, in tre archi di tempo invece che in sette domande.
 *
 * Erano sette letture delle statistiche a ogni aggiornamento — giorno, mese,
 * anno, i dispositivi per ognuno dei tre, i carichi — e due di quelle
 * coprivano tredici mesi. Su un Recorder che sta su un disco lento sono
 * minuti di database per numeri che si muovono di un'unghia: dal campo
 * (la 333) «quando seleziono report ricevo l'avviso che Home Assistant non ha
 * risposto in tempo alle statistiche, tutti i valori rimangono a zero».
 *
 * Fonti, dispositivi e carichi dello stesso arco chiedono le stesse righe
 * allo stesso pezzo di database: messi insieme sono UNA domanda con piu'
 * entita' dentro. Restano tre archi — il giorno (spezzato fra le ore chiuse e
 * l'ora aperta, che e' l'unica che si muove), il mese scelto, e i mesi chiusi
 * dell'anno — e di quei quattro pezzi tre sono chiusi, cioe' quasi sempre
 * gia' in mano.
 *
 * E il pacchetto arriva anche a meta'. Prima bastava una casella vuota — un
 * contatore senza statistiche a lungo termine, una domanda scaduta — perche'
 * TUTTO venisse buttato via e si ricominciasse da capo quaranta volte: e' la
 * ragione dei valori a zero. Adesso si tiene quello che e' arrivato, si dice
 * sopra ai numeri cosa manca e chi lo riguarda, e quello che non e' arrivato
 * non si ridomanda subito: un contatore senza statistiche non ne mette su
 * perche' glielo si richiede quattro volte al secondo. */

/* Per quanto i numeri di prima reggono in silenzio una domanda caduta: oltre,
 * sono numeri fermi e lo si dice (vedi `senzaNumeri`). Mezz'ora sono sei
 * riprove andate male, con le riprove a cinque minuti dopo una scadenza. */
export const NUMERI_VECCHI_MS = 30 * 60000;

export async function loadAtomicEnergyBundle(
  period = selectedPeriod(),
  alPasso = () => {},
  /* L'istante da cui si tagliano gli archi.
   *
   * Era `new Date()` scritto qui dentro, e da fuori non c'era modo di dirgli
   * che ora fosse. Gli archi dipendono dall'ora — il giorno in corso si chiede
   * in due pezzi, le ore chiuse e l'ora aperta, e nella PRIMA ora del giorno le
   * ore chiuse non esistono ancora — quindi una prova sugli archi diceva cose
   * diverse a seconda di quando girava, e a mezzanotte diventava rossa da sola.
   *
   * Il valore di serie e' lo stesso di prima: in esercizio non cambia niente. */
  adesso = new Date(),
) {
  runtimeMetrics.increment("energyRefreshes");
  const generation = ++state.generation;
  const chiave = chiaveDelCarico(period);
  const monthDate = selectedDate(period);
  const today = adesso;
  const states = allStates();

  const fonti = {
    day: pianiDelleFonti("day"),
    month: pianiDelleFonti("month"),
    year: pianiDelleFonti("year"),
  };
  const dispositivi = {
    day: pianiDeiDispositivi("day"),
    month: pianiDeiDispositivi("month"),
    year: pianiDeiDispositivi("year"),
  };
  const carichi = pianiDeiCarichi();

  /* Tutti gli archi si tagliano sullo STESSO istante.
   *
   * Ognuno di questi finisce «adesso», e chiedendo l'ora tre volte si
   * ottengono tre «adesso» diversi di qualche millesimo: l'arco del mese
   * calcolato qui e quello calcolato dentro l'anno diventavano due archi
   * diversi, cioe' due domande al Recorder invece di una — e nessuna delle
   * due poteva servirsi della risposta dell'altra. */
  const archiGiorno = archiDelPeriodo("day", today, today);
  const archiMese = [periodRange("month", monthDate, today)];
  const archiAnno = archiDellAnno(monthDate, today);
  const letture = {
    fonteDay: letturaDi(fonti.day, today, states, "fonte:day:", archiGiorno),
    fonteMonth: letturaDi(fonti.month, monthDate, states, "fonte:month:", archiMese),
    fonteYear: letturaDi(fonti.year, monthDate, states, "fonte:year:", archiAnno),
    dispDay: letturaDi(dispositivi.day.plans, today, states, "disp:day:", archiGiorno),
    dispMonth: letturaDi(dispositivi.month.plans, monthDate, states, "disp:month:", archiMese),
    dispYear: letturaDi(dispositivi.year.plans, monthDate, states, "disp:year:", archiAnno),
    carichi: letturaDi(carichi, today, states, "carico:", archiGiorno),
  };

  /* Del mese dei dispositivi si tengono anche i giorni: il picco del mese e'
   * il massimo della loro serie, e quella serie arriva insieme al totale —
   * la domanda al Recorder e' a giorni comunque. Chiederla due volte per
   * leggere due numeri dalla stessa risposta sarebbe un giro regalato. */
  const richieste = Object.values(letture).flatMap((lettura) =>
    lettura.archi.map((range) => ({
      plans: lettura.daRicavare,
      range,
      conIGiorni: lettura === letture.dispMonth,
    })),
  );
  const giorniDeiDispositivi = new Map();
  const ammanchiDeiDispositivi = new Map();
  const {
    valori: ricavati,
    caduti,
    giorni: giorniRicavati,
    ammanchi: ammanchiRicavati,
  } = await broker.valoriPerArchi(
    richieste,
    new Map(),
    alPasso,
    giorniDeiDispositivi,
    ammanchiDeiDispositivi,
  );
  /* Gli archi che non hanno risposto. Serve saperlo per famiglia: l'anno
   * senza il suo mese aperto sarebbe un anno piu' corto — un numero
   * sbagliato, non un numero mancante — e un numero sbagliato non si
   * dipinge. */
  const archiCaduti = new Set(caduti.map((caduto) => caduto.chiave));
  const cadutaLa = (lettura) =>
    lettura.daRicavare.length > 0 &&
    lettura.archi.some((arco) => archiCaduti.has(chiaveDellArco(arco)));
  for (const lettura of Object.values(letture)) {
    for (const plan of lettura.daRicavare) {
      const valore = ricavati.get(plan.key);
      if (Number.isFinite(valore))
        lettura.valori.set(plan.key.slice(lettura.prefisso.length), valore);
    }
  }

  /* Un pacchetto si butta via solo se nel frattempo e' cambiato cio' che
   * legge: un altro impianto, una configurazione nuova. Il mese scelto sulla
   * pagina lo guarda chi l'ha chiesto (`eseguiIlRefresh`): da qui si puo'
   * chiedere anche un mese che non e' quello sullo schermo.
   * Prima bastava che PARTISSE una richiesta nuova — e ne partono di
   * continuo: il guscio a ogni giro, gli stati che cambiano, la pagina che si
   * apre — perche' quella in corso, a risposta arrivata, venisse scartata.
   * Con le domande al Recorder in fila il giro dura di piu', e non arrivava
   * mai in fondo prima che qualcuno lo scavalcasse: «i dati non si
   * aggiornano», per sempre, senza nemmeno una riga che lo dicesse. */
  if (chiave !== chiaveDelCarico(period)) return null;

  const record = {
    day: buildPeriodRecord(fonti.day, letture.fonteDay.valori),
    month: buildPeriodRecord(fonti.month, letture.fonteMonth.valori),
    year: buildPeriodRecord(fonti.year, letture.fonteYear.valori),
  };
  /* Mancano le statistiche solo dove il Recorder ha RISPOSTO, e senza righe.
   * Una domanda caduta non e' un contatore senza statistiche a lungo termine:
   * contandola qui, dopo due giri andati male l'avviso diceva di andare a
   * controllare la `state_class` di sensori che non avevano niente. */
  const mancanti = Object.freeze([
    ...(cadutaLa(letture.fonteDay) ? [] : mancantiDi("day", record.day)),
    ...(cadutaLa(letture.fonteMonth) ? [] : mancantiDi("month", record.month)),
    ...(cadutaLa(letture.fonteYear) ? [] : mancantiDi("year", record.year)),
  ]);

  /* Quello che non e' arrivato non si dipinge: sotto restano i numeri che
   * c'erano, non degli zeri. Uno zero scritto al posto di un numero che non
   * si e' potuto leggere e' una bugia, ed e' esattamente cio' che si vedeva
   * aprendo il Report con il Recorder lento. */
  const letti = {};
  const sources = {};
  const intero = {
    day: !cadutaLa(letture.fonteDay),
    month: !cadutaLa(letture.fonteMonth),
    year: !cadutaLa(letture.fonteYear),
  };
  for (const kind of ["day", "month", "year"]) {
    const arrivato = intero[kind] && (record[kind].values.size > 0 || !record[kind].plans.length);
    const precedente = state.bundle?.sources?.[kind];
    letti[kind] = arrivato || Boolean(precedente);
    sources[kind] = arrivato || !precedente ? record[kind] : precedente;
  }
  /* Se non e' arrivato NIENTE e la colpa e' di una domanda caduta, e non c'e'
   * nemmeno un pacchetto vecchio da tenere in piedi, allora e' un errore vero
   * e si riprova (il velo, la ripresa). Una configurazione senza statistiche
   * invece non e' un errore: e' un fatto, e si dice. */
  if (!Object.values(letti).some(Boolean) && caduti.length && !state.bundle) throw caduti[0].errore;

  /* «Se seleziono 2025 o mesi precedenti non effettua il calcolo.»
   *
   * Non e' che non calcolava: teneva i numeri del periodo PRIMA. Qui si
   * tornavano i valori vecchi ogni volta che i nuovi erano vuoti, e vuoto vuol
   * dire due cose diverse:
   *
   * — la domanda al Recorder e' CADUTA: allora i numeri di prima sono vecchi
   *   ma veri, e tenerli e' meglio di scrivere zero, che sarebbe una bugia;
   * — il Recorder ha risposto «per questo periodo non ho niente»: e questa e'
   *   una risposta, non un silenzio. Tenendo i numeri di prima si scrivevano i
   *   kWh di settembre sotto l'etichetta di agosto, e da fuori sono due cose
   *   indistinguibili — «non calcola» e «calcola sbagliato».
   *
   * La differenza la sapeva gia' `cadutaLa`, e non la si chiedeva. */
  /* E dentro un arco che ha risposto, il singolo contatore che per un giro
   * torna senza righe.
   *
   * «Ho impostato un sensore totale ma all'improvviso il valore sparisce.»
   * Il paniere teneva i numeri di prima solo se cadeva TUTTO l'arco; bastava
   * che il Recorder non avesse righe per un solo contatore — l'add-on che
   * riparte, l'integrazione che si ricarica — e quell'elettrodomestico
   * perdeva il suo numero nella Giornaliera e nella Mensile fino al giro
   * dopo. Nello STESSO periodo un consumo gia' letto resta vero: si tiene
   * finche' non ne arriva uno nuovo, e solo per chi c'e' ancora nell'elenco.
   * Su un periodo diverso no, per la ragione scritta qui sopra. */
  const stessoPeriodo = (kind) => {
    const prima = state.bundle;
    if (!prima?.period) return false;
    if (Number(prima.period.year) !== Number(period?.year)) return false;
    if (Number(prima.period.month) !== Number(period?.month)) return false;
    return kind !== "day" || prima.giorno === today.toDateString();
  };
  const paniere = (chiaveDelPaniere, lettura, piani, kind) => {
    const caduta = cadutaLa(lettura);
    const values = caduta ? new Map() : valoriPerEntita(piani.plans, lettura.valori);
    const precedente = state.bundle?.[chiaveDelPaniere];
    if (caduta && precedente?.values?.size) return precedente;
    if (precedente?.values?.size && stessoPeriodo(kind)) {
      const ancoraQui = new Set(
        [
          ...piani.plans.flatMap((plan) => [plan.entity, plan.source]),
          ...piani.devices.flatMap((device) => [device.entity, device.history]),
        ]
          .map(clean)
          .filter(Boolean),
      );
      for (const entita of ancoraQui) {
        if (!values.has(entita) && precedente.values.has(entita))
          values.set(entita, precedente.values.get(entita));
      }
    }
    return { devices: piani.devices, values };
  };

  /* Per quali periodi la domanda caduta lascia davvero senza numeri.
   *
   * «Un'altra volta sto messaggio», sopra la Mensile coi suoi kWh al loro
   * posto. Bastava che cadesse UNA delle domande — l'anno, di solito — perche'
   * l'avviso del Recorder comparisse su tutte le pagine dell'Energia, anche
   * su quelle i cui numeri erano appena arrivati, o erano quelli di un
   * minuto prima dello stesso periodo. Una domanda che si riprova da sola,
   * con dei numeri buoni a schermo, non e' una cosa da dire a chi guarda.
   *
   * Si dice solo dove i numeri mancano: il periodo e' caduto e sotto non
   * c'e' niente dello STESSO periodo da tenere (niente del tutto, o i numeri
   * di un altro mese — e quelli vanno detti, perche' stanno sotto
   * un'etichetta che non e' la loro). E si dice quando i numeri tenuti sono
   * diventati vecchi ([NUMERI_VECCHI_MS]): tacere per un giro che si riprova
   * e' giusto, tacere per un pomeriggio sarebbe far passare per di adesso
   * dei numeri fermi. */
  const cadutoIl = {
    day: cadutaLa(letture.fonteDay) || cadutaLa(letture.dispDay) || cadutaLa(letture.carichi),
    month: cadutaLa(letture.fonteMonth) || cadutaLa(letture.dispMonth),
    year: cadutaLa(letture.fonteYear) || cadutaLa(letture.dispYear),
  };
  const ora = today.getTime();
  const lettoAlle = {};
  const senzaNumeri = {};
  for (const kind of ["day", "month", "year"]) {
    const prima = stessoPeriodo(kind) ? state.bundle : null;
    /* Da quando sono letti i numeri che restano sotto: zero se non ce ne
     * sono di questo periodo — e zero resta, giro dopo giro, finche' la
     * domanda non risponde. */
    const daQuando = (prima?.letti?.[kind] && Number(prima.lettoAlle?.[kind])) || 0;
    lettoAlle[kind] = cadutoIl[kind] ? daQuando : ora;
    senzaNumeri[kind] = cadutoIl[kind] && (!daQuando || ora - daQuando > NUMERI_VECCHI_MS);
  }

  return reconcileEnergyBundle(
    Object.freeze({
      generation,
      period: Object.freeze({ ...period }),
      day: sources.day.data,
      month: sources.month.data,
      year: sources.year.data,
      sources: Object.freeze(sources),
      letti: Object.freeze(letti),
      mancanti,
      caduta: caduti.length ? clean(caduti[0]?.errore?.message || caduti[0]?.errore) : "",
      senzaNumeri: Object.freeze(senzaNumeri),
      lettoAlle: Object.freeze(lettoAlle),
      /* Il giorno su cui sono stati tagliati gli archi: il paniere del giorno
       * si tiene solo dentro lo stesso giorno. */
      giorno: today.toDateString(),
      deviceDay: paniere("deviceDay", letture.dispDay, dispositivi.day, "day"),
      deviceMonth: paniere("deviceMonth", letture.dispMonth, dispositivi.month, "month"),
      deviceMonthDays: giorniPerEntita(
        dispositivi.month.plans,
        giorniRicavati,
        letture.dispMonth.prefisso,
      ),
      deviceYear: paniere("deviceYear", letture.dispYear, dispositivi.year, "year"),
      /* Quanto manca all'anno di ogni dispositivo perche' le sue statistiche
       * cominciano dopo il contatore: la card lo scrive, invece di lasciare un
       * numero corto senza una parola. */
      deviceYearAmmanco: ammanchiPerEntita(
        dispositivi.year.plans,
        ammanchiRicavati,
        letture.dispYear.prefisso,
      ),
      energyLoadsDay: letture.carichi.valori,
      rates: Object.freeze(rates()),
    }),
  );
}

/* Le caselle vuote viste DUE volte di fila, e solo quelle.
 *
 * «Statistiche a lungo termine mancanti» e' una frase che manda qualcuno a
 * controllare la configurazione dei sensori, e per questo non si dice alla
 * prima lettura. Una casella torna vuota anche quando il Recorder, in quel
 * momento, non ha risposto — succede appena l'add-on riparte, col database
 * ancora freddo — e la lettura dopo la riempie. Dal campo: «poi si toglie quel
 * messaggio e mostra i dati corretti», cioe' l'avviso mandava a cercare un
 * guasto che non c'era.
 *
 * Un contatore che le statistiche non ce le ha davvero resta vuoto anche al
 * giro successivo, e quello arriva comunque entro un minuto
 * (`RIPOSO_ENERGIA_MS`): si dice allora, con un minuto di ritardo e la
 * certezza di dire una cosa vera. */
function laChiaveDelMancante({ kind, plan }) {
  return `${kind}:${plan.group}.${plan.key}:${plan.entity}`;
}

export function confermaIMancanti(mancanti, primaErano) {
  const elenco = mancanti || [];
  return {
    confermati: elenco.filter((uno) => primaErano?.has?.(laChiaveDelMancante(uno))),
    adesso: new Set(elenco.map(laChiaveDelMancante)),
  };
}

/* La ragione che va scritta sopra i numeri per QUESTO pacchetto: prima la
 * domanda caduta, che si riprova da sola; poi le caselle che il Recorder non
 * puo' riempire, che invece vanno configurate.
 *
 * Con una `vista` la domanda caduta si dice solo se a quella pagina toglie
 * dei numeri (`senzaNumeri`, nel pacchetto): la Mensile non porta l'avviso
 * per un anno che non e' arrivato. Un pacchetto che non lo sa — di prima —
 * lo dice ovunque, com'era. */
const PERIODI_DELLA_VISTA = Object.freeze({
  "view-day": ["day"],
  "view-month": ["month"],
  "view-panoramica": ["day", "month", "year"],
});

export function laCadutaToccaLaVista(bundle, vista) {
  const senza = bundle?.senzaNumeri;
  const periodi = PERIODI_DELLA_VISTA[vista];
  if (!senza || !periodi) return true;
  return periodi.some((kind) => senza[kind]);
}

export function ragioneDelPacchetto(bundle, vista = "") {
  if (!bundle) return "";
  if (bundle.caduta && (!vista || laCadutaToccaLaVista(bundle, vista))) return bundle.caduta;
  if (bundle.mancanti?.length)
    return `Incomplete Home Assistant statistics: ${incompleteMessage(bundle.mancanti)}`;
  return "";
}

function writeDerived(plan, value, kind, date) {
  if (!Number.isFinite(value) || !plan?.slot) return;
  const rounded = Math.round(Math.max(0, value) * 1000) / 1000;
  root.CD_PERIOD ||= {};
  root.CD_PERIOD[plan.slot] = rounded;
  broker.ingestState({
    entity_id: plan.slot,
    state: String(rounded),
    attributes: {
      unit_of_measurement: "kWh",
      device_class: "energy",
      state_class: "measurement",
      dashboardmodern_derived: true,
      dashboardmodern_period: kind,
      dashboardmodern_source: plan.entity,
      dashboardmodern_version: VERSION,
    },
    last_changed: date.toISOString(),
    last_updated: new Date().toISOString(),
  });
}

function commitDerived(bundle) {
  const dates = {
    day: new Date(),
    month: selectedDate(bundle.period),
    year: new Date(bundle.period.year, 0, 1),
  };
  for (const kind of ["day", "month", "year"]) {
    const result = bundle.sources[kind];
    result.plans.forEach((plan) =>
      writeDerived(plan, result.values.get(plan.key), kind, dates[kind]),
    );
  }
}

function setText(id, value) {
  return scriviTestoSeCambia(doc?.getElementById(id), value);
}

function setHtml(id, value) {
  return scriviSeCambia(doc?.getElementById(id), value);
}

/* I chilowattora, con la scala giusta: sopra i mille diventano megawattora.
 * La regola e' quella di `core/le-unita-della-corrente.js`, come dappertutto. */
function kwh(value, digits = 1) {
  return lEnergiaInParole(value, { decimali: digits });
}

function dual(imported, exported, battery = false) {
  const down = battery ? "var(--success-color,#10b981)" : "var(--error-color,#e11d48)";
  const up = battery ? "var(--error-color,#e11d48)" : "var(--success-color,#10b981)";
  return `<span style="color:${down}">↓ ${formatNumber(imported, 1)} kWh</span><br><span style="color:${up}">↑ ${formatNumber(exported, 1)} kWh</span>`;
}

function applyFlow(kind, data) {
  const suffix = kind === "day" ? "day" : "month";
  setText(`v-solar-${suffix}`, kwh(data.solar));
  setText(`v-home-${suffix}`, kwh(data.house));
  setHtml(`v-grid-${suffix}`, dual(data.gridImport, data.gridExport));
  setHtml(`v-battery-${suffix}`, dual(data.batteryCharged, data.batteryDischarged, true));
  for (const key of ["solar", "home", "grid", "battery"]) {
    const node = doc?.getElementById(`n-${key}-${suffix}`);
    if (node) node.dataset.dmPeriodOwner = VERSION;
  }
}

function autonomy(data) {
  if (data.house <= 0) return 0;
  return Math.max(
    0,
    Math.min(100, Math.round(((data.house - data.gridImport) / data.house) * 100)),
  );
}

function financial(data, bundle) {
  const importCost = data.gridImport * bundle.rates.importPrice;
  const exportIncome = data.gridExport * bundle.rates.exportPrice;
  const withoutSolar = data.house * bundle.rates.importPrice;
  const realCost = importCost;
  return {
    importCost,
    exportIncome,
    withoutSolar,
    realCost,
    saved: Math.max(0, withoutSolar - importCost),
  };
}

/* Quello che si vede e quello che si nasconde (#82).
 *
 * Una casa senza pannelli leggeva «Produzione FV 0,0 kWh» — che non e'
 * produzione zero, e' che i pannelli non ci sono — e «Autosufficienza 100 %»,
 * che e' il numero sbagliato vero: `(consumo − prelievo) / consumo` con il
 * prelievo a zero perche' nemmeno il contatore di rete e' configurato. Una
 * casa che prende tutto dalla rete leggeva di essere autosufficiente, e il
 * consumo — l'unica cosa che misurava davvero — si perdeva in mezzo.
 *
 * Nascondere si dice con una classe, mai togliendo il nodo: il guscio e gli
 * altri moduli scrivono dentro queste caselle a ogni pacchetto, e un nodo che
 * non c'e' piu' li farebbe scrivere nel vuoto. */
function mostra(nodo, si) {
  if (!nodo) return;
  nodo.classList?.toggle?.("dm-senza-fv", !si);
}

const ilRiquadroDi = (id) => doc?.getElementById(id)?.closest?.(".ed-kpi-item");

function applyReportOverview(bundle) {
  const data = bundle.month;
  const auto = autonomy(data);
  const impianto = energyModel();
  const ilSole = cEIlFotovoltaico(impianto);
  /* L'autosufficienza vuole tutte e tre le misure, e non basta la spunta: il
   * 100 % e' sbagliato anche in una casa CHE HA i pannelli, se le manca il
   * contatore di rete. */
  const lAutosufficienza = siPuoDireLAutosufficienza(impianto);
  mostra(ilRiquadroDi("ed-kpi-prod"), ilSole);
  mostra(ilRiquadroDi("ed-kpi-auto"), lAutosufficienza);
  mostra(doc?.querySelector?.(".ed-auto-row"), lAutosufficienza);
  setHtml("ed-kpi-prod", `${formatNumber(data.solar)} <small>kWh</small>`);
  setHtml("ed-kpi-cons", `${formatNumber(data.house)} <small>kWh</small>`);
  setHtml("ed-kpi-auto", `${auto} <small>%</small>`);
  const chips = doc?.getElementById("ed-yoy-chips");
  if (chips) {
    const value = [
      ilSole ? `<span class="ed-yoy-chip">☀️ ${kwh(data.solar)}</span>` : "",
      `<span class="ed-yoy-chip">🏠 ${kwh(data.house)}</span>`,
      `<span class="ed-yoy-chip">⚡ ${kwh(data.gridImport)} ${t("da Rete", "from Grid")}</span>`,
    ].join("");
    scriviSeCambia(chips, value);
  }
  /* Senza pannelli, quattro delle cinque caselle dei soldi sono tautologie:
   * «Senza FV» e' esattamente quello che si paga, il risparmio e' zero per
   * definizione, l'immesso non esiste e la CO2 evitata nemmeno. Resta il costo
   * reale, che e' l'unico numero vero — ed e' quello che la segnalazione
   * chiedeva di lasciare in piedi insieme al consumo e alle fasce. */
  for (const id of ["ed-fin-pagato", "ed-fin-risp", "ed-fin-imm", "ed-fin-co2"])
    mostra(doc?.getElementById(id)?.closest?.(".ed-fin-card"), ilSole);
  /* La griglia e' scritta a cinque colonne dentro l'attributo `style`: con una
   * casella sola resterebbe schiacciata nel primo quinto, con quattro buchi
   * accanto. Il conto delle colonne lo rifa' il foglio, che sull'attributo
   * vince con `!important`. */
  doc?.querySelector?.(".ed-fin-grid")?.classList?.toggle?.("dm-solo-il-costo", !ilSole);
  const money = financial(data, bundle);
  /* Il conto esatto batte la stima, quando c'e'.
   *
   * «Gli importi dei costi energia non coincidono con il riquadro sotto.» Qui
   * «Costo Reale» era i kilowattora del mese per la MEDIA PESATA delle fasce —
   * una stima, perche' di un mese si sa quanta energia e' passata ma non in
   * che ore. Il blocco attaccato subito sotto le ore le ha chieste al Recorder
   * e fa il conto vero: due numeri diversi per la stessa spesa, a tre
   * centimetri di distanza.
   *
   * A scrivere questa casella siamo in due — anche la rifinitura del Report — e
   * lei il conto esatto lo chiedeva gia'. Vinceva chi passava per ultima, e
   * passava per ultima la stima. Adesso lo chiedono tutte e due, allo stesso
   * registro. E il risparmio segue il costo: se no diceva di aver risparmiato
   * meno di quanto il conto vero dice. */
  const aFasce = ilContoEsattoDelleFasce();
  const costoDiRete = aFasce ? Math.max(0, Number(aFasce.euro) || 0) : money.realCost;
  const risparmiato = Math.max(0, money.withoutSolar - costoDiRete);
  setText("ed-fin-pagato", `${formatNumber(money.withoutSolar, 2)} €`);
  setText("ed-fin-pagato-sub", kwh(data.house));
  setText("ed-fin-costo", `${formatNumber(costoDiRete, 2)} €`);
  setText("ed-fin-costo-sub", `${kwh(data.gridImport)} ${t("dalla rete", "from grid")}`);
  setText("ed-fin-risp", `${formatNumber(risparmiato, 2)} €`);
  setText("ed-fin-imm", `${formatNumber(money.exportIncome, 2)} €`);
  setText("ed-auto-big", `${auto}%`);
  setText("ed-auto-ring-val", `${auto}%`);
  /* L'anello e' lo stesso numero disegnato: se lo riempie il guscio col SUO
   * calcolo, la geometria dice 81 mentre il testo dice 84. Lo scrive chi
   * scrive il testo, col cartello che ferma la mano del guscio. */
  const cerchio = doc?.getElementById("ed-auto-circle");
  if (cerchio) {
    if (cerchio.dataset && cerchio.dataset.dmPadrone !== "moduli")
      cerchio.dataset.dmPadrone = "moduli";
    const giro = 2 * Math.PI * 32;
    cerchio.setAttribute(
      "stroke-dasharray",
      `${((auto / 100) * giro).toFixed(1)} ${giro.toFixed(1)}`,
    );
  }
  const circle = doc?.getElementById("ed-auto-circle");
  if (circle) circle.setAttribute("stroke-dasharray", `${(201 * auto) / 100} 201`);
}

function applyAnnual(bundle) {
  const data = bundle.year;
  const money = financial(data, bundle);
  setText("ed-year-summary-year", String(bundle.period.year));
  setText("ed-year-pagato", `${formatNumber(money.importCost, 2)} €`);
  setText("ed-year-pagato-sub", `${kwh(data.gridImport)} ${t("dalla rete", "from grid")}`);
  setText("ed-year-risparmio", `${formatNumber(money.saved, 2)} €`);
  setText("ed-year-risparmio-sub", `${t("su", "on")} ${kwh(data.house)}`);
  setText("ed-dkpi-year-lbl", String(bundle.period.year));
}

function applyDeviceRows(bundle) {
  const list = doc?.getElementById("ed-device-list");
  if (!list) return;
  if (bundle.letti?.month !== false) togliLAvvisoDelGuscio(list, bundle.month);
  const { devices, values } = bundle.deviceMonth;
  const available = devices
    .map((device) => values.get(device.history || device.entity))
    .filter((value) => Number.isFinite(value));
  const maximum = Math.max(0.001, ...available);
  let total = 0;
  list.querySelectorAll(".ed-device-row").forEach((row) => {
    const direct = clean(row.dataset.entity || row.dataset.sensor);
    const name = clean(row.querySelector(".ed-dev-name")?.childNodes?.[0]?.textContent);
    const device = devices.find(
      (item) => clean(item.name) === name || clean(item.entity) === direct,
    );
    const entity = clean(device?.history || device?.entity || direct);
    const value = values.get(entity) ?? values.get(root.resolveEntity?.(entity) || entity);
    if (!Number.isFinite(value)) return;
    total += value;
    row.dataset.entity = entity;
    row.dataset.dmPeriodOwner = VERSION;
    const valueNode = row.querySelector(".ed-dev-kwh");
    if (valueNode) valueNode.innerHTML = `${formatNumber(value)} <small>kWh</small>`;
    const eur = row.querySelector(".ed-dev-eur");
    if (eur) eur.textContent = `${formatNumber(value * bundle.rates.importPrice, 2)} €`;
    const fill = row.querySelector(".ed-dev-bar-fill,.ed-dev-bar");
    if (fill) fill.style.width = `${Math.min(100, (value / maximum) * 100)}%`;
    scriviLaQuota(row, quotaDaScrivere(bundle, entity, "month", value));
    row.querySelectorAll(".ed-dev-live,.ed-dev-total-live,.ed-dev-name small").forEach((node) => {
      node.hidden = true;
    });
  });
  setText("ed-dev-total", kwh(total));
}

/* «Che significa sto messaggio»: in un mese passato il guscio prova a
 * leggere produzione e consumi da se'; quando non ci riesce mette sopra i
 * dispositivi l'avviso «Produzione e consumi principali non disponibili per
 * questo mese...». Ma i numeri di quella pagina li scrivono i moduli, dal
 * Recorder, e li hanno: l'avviso restava li' a contraddire la pagina (la
 * ripartizione ☀️/🔌 delle righe, fatta proprio con quei consumi). Se il mese
 * ha i suoi numeri, l'avviso del guscio se ne va. */
export function togliLAvvisoDelGuscio(list, mese) {
  const casa = Number(mese?.house),
    sole = Number(mese?.solar);
  if (!(casa > 0 || sole > 0)) return;
  for (const figlio of [...(list?.children || [])]) {
    if (figlio.classList?.contains("ed-device-row")) continue;
    if (/^\s*⚠️/.test(figlio.textContent || "")) figlio.remove();
  }
}

/* La riga di sotto — «☀️ tot kWh 🔌 tot kWh» — parla dello stesso numero.
 *
 * «Valori wallbox nel report sballati»: sulla riga della Wallbox c'era scritto
 * «☀️ 1188.7 kWh 🔌 184.0 kWh» e, tre centimetri a destra, «0,0 kWh». Due
 * numeri sulla stessa riga che si contraddicono, e uno dei due era il
 * contatore di vita della colonnina.
 *
 * La ragione e' che questa funzione si prendeva meta' riga. Il guscio disegna
 * il numero a destra e la quota qui sotto dallo stesso valore, e finche' li
 * scrive lui sono d'accordo; poi si passa di qui e si riscrive il numero a
 * destra col valore del Recorder — che e' quello giusto, perche' il guscio nel
 * mese corrente si perde il delta quando la sua chiamata allo storico
 * fallisce. La quota pero' restava quella di prima, cioe' calcolata sul
 * contatore intero.
 *
 * Chi possiede il numero possiede la riga: la quota si rifa' con la stessa
 * spartizione che usa la scheda del dispositivo, sullo stesso valore. */
export function scriviLaQuota(row, quota) {
  const riga = row.querySelector(".ed-dev-name div");
  if (!riga) return;
  const pezzi = riga.querySelectorAll("span");
  if (pezzi.length < 2) return;
  pezzi[0].textContent = `☀️ ${lEnergiaInParole(quota.solar)}`;
  pezzi[1].textContent = `🔌 ${lEnergiaInParole(quota.grid)}`;
  riga.dataset.dmQuota = VERSION;
}

function valueFrom(values, entity) {
  const value = values instanceof Map ? values.get(entity) : values?.[entity];
  return Number.isFinite(Number(value)) ? Number(value) : null;
}

/* La stima di ripiego: la quota di rete della CASA incollata sui kWh
 * dell'apparecchio.
 *
 * E' quello che la card faceva sempre, ed e' il difetto della segnalazione
 * «wallbox sempre sbagliato»: 18,7 / 68,1 e' esattamente la quota di rete
 * della casa nel mese, cioe' un numero copiato da un'altra domanda invece che
 * misurato. Per un frigorifero e' quasi giusto; per un'auto, che si attacca la
 * sera e stacca la mattina, e' quasi sempre il rovescio del vero.
 *
 * Resta qui perche' quando le ore non ci sono — un Recorder senza statistiche
 * orarie, una domanda caduta — e' l'unica cosa che si puo' ancora dire, e non
 * scrivere niente sarebbe peggio. Ma non comanda piu': comanda
 * `quotaSolareDelDispositivo`, che le ore le guarda. */
export function splitFor(period, value) {
  const house = finite(period?.house);
  const grid = finite(period?.gridImport);
  const gridShare = house > 0 ? Math.max(0, Math.min(1, grid / house)) : 1;
  return { grid: value * gridShare, solar: value * (1 - gridShare) };
}

/* Chi e' la casa e chi e' la rete, fra i piani delle fonti.
 *
 * Per misurare la quota di sole servono tre serie con lo stesso passo: quella
 * dell'apparecchio, il consumo di casa e il prelievo dalla rete. Le prime due
 * le sceglie questa riga.
 *
 * Si preferisce il contatore di sempre — `direct: false` — a un aiutante del
 * periodo: le statistiche a ore si misurano per crescita, e un contatore che
 * non si azzera e' quello su cui la crescita si legge meglio. Se c'e' solo
 * l'aiutante si usa quello: `recorderBucketConsumptions` gli azzeramenti li
 * sa vedere. */
export function entitaDelleFonti(plans = []) {
  const scegli = (chiave) => {
    const suoi = (Array.isArray(plans) ? plans : []).filter(
      (plan) => plan?.key === chiave && clean(plan.entity),
    );
    const storico = suoi.find((plan) => plan.direct === false);
    return clean((storico || suoi[0])?.entity);
  };
  return { casa: scegli("house"), rete: scegli("gridImport") };
}

/* I secchielli di un'entita' dentro un arco, gia' con la loro crescita.
 *
 * L'ultima riga PRIMA del confine fa da partenza, ed e' per questo che si
 * chiede sempre un pezzo di tempo in piu' davanti. Quando quella riga non c'e'
 * il primo secchiello non si puo' misurare e si butta: a grana oraria
 * prenderlo per buono vorrebbe dire scrivere il contatore di vita come consumo
 * di un'ora. */
export function secchielliNellArco(righe = [], range) {
  if (!range?.start || !range?.end) return [];
  const inizio = range.start.getTime();
  const fine = range.end.getTime();
  const ordinate = (Array.isArray(righe) ? righe : [])
    .slice()
    .sort((sinistra, destra) => rowTimestamp(sinistra) - rowTimestamp(destra));
  const prima = ordinate.filter((riga) => rowTimestamp(riga) < inizio);
  const dentro = ordinate.filter(
    (riga) => rowTimestamp(riga) >= inizio && rowTimestamp(riga) < fine,
  );
  const partenza = prima.at(-1) || null;
  /* Senza una riga davanti, la prima riga di dentro diventa la partenza — e il
   * suo secchiello esce dal conto, perche' di lui non si sa la crescita. */
  if (partenza) return recorderBucketConsumptions(dentro, partenza);
  return dentro.length < 2 ? [] : recorderBucketConsumptions(dentro.slice(1), dentro[0]);
}

/* Un arco lungo, spezzato nei suoi mesi di calendario.
 *
 * L'anno si chiedeva in un colpo solo: da gennaio a oggi, a ORE, per tre
 * entita' insieme. Sono seimila righe per entita', diciottomila in una
 * risposta, e il Recorder che ci arranca sopra e' lo stesso della 333. Ma il
 * guaio non era la lentezza: era che se quella domanda cadeva, cadeva l'anno
 * intero, e la card tornava alla media della casa senza dirlo. Dal campo,
 * sulla stessa scheda della Wallbox: il mese misurato dava il 59% dalla rete
 * — una macchina si attacca la sera — e l'anno, ripiegato sulla casa, il 23%.
 * Due numeri dello stesso apparecchio che si contraddicono.
 *
 * A mesi sono nove domande da settecento righe. Ognuna cade per conto suo e si
 * porta via solo le proprie ore; quel che manca lo vede il guardiano della
 * copertura, che sul totale del periodo sa dire se quel che resta basta
 * ancora. E ognuna si porta la propria partenza — la linea di base di un mese
 * guarda due giorni indietro — quindi il primo secchiello di ogni mese si
 * misura invece di essere buttato.
 *
 * I mesi chiusi non cambiano piu', e infatti si tengono da parte: il giro del
 * quarto d'ora rilegge il mese aperto e basta (vedi `oreDeiMesiChiusi`). */
export function mesiDellArco(range) {
  if (!range?.start || !range?.end || range.end <= range.start) return [];
  const pezzi = [];
  let inizio = new Date(range.start);
  while (inizio < range.end) {
    const dopo = new Date(inizio.getFullYear(), inizio.getMonth() + 1, 1);
    const fine = dopo < range.end ? dopo : new Date(range.end);
    pezzi.push({ ...range, kind: "month", period: "hour", start: inizio, end: fine, next: fine });
    inizio = fine;
  }
  return pezzi;
}

/* La spartizione misurata di un apparecchio su uno o piu' archi.
 *
 * Le ore si chiedono una volta per mese e per tutte e tre le entita' insieme:
 * e' la stessa fetta di database, e chiederla tre volte sarebbe tre giri
 * regalati al Recorder.
 *
 * Un mese caduto costa le sue ore, non l'anno. Le ore che mancano non entrano
 * nel conto — ne' fra quelle spiegate ne' fra quelle scoperte — ma il totale
 * del periodo, che arriva da un'altra strada, le contiene lo stesso: e' su
 * quello che `quotaSolareDelDispositivo` misura la copertura, e quindi un anno
 * mezzo caduto si dichiara non misurato da solo, invece di spacciare per
 * misurata la meta' che e' arrivata.
 *
 * Chi va a leggerle si puo' sostituire: e' l'unico pezzo di questa funzione
 * che tocca la rete, e senza poterlo sostituire la regola del mese caduto —
 * che e' il motivo per cui questa funzione e' stata riscritta — si potrebbe
 * soltanto affermare, non provare. */

/* Le ore dei mesi CHIUSI, tenute da parte.
 *
 * L'anno in corso si rimisura ogni quarto d'ora finche' la scheda resta
 * aperta, e a mesi quel giro erano dodici domande al Recorder invece di una.
 * Un mese chiuso pero' non cambia piu': rileggerlo e' lavoro per riavere lo
 * stesso numero. La memoria del broker non basta — tiene le statistiche
 * storiche dieci minuti, e il giro torna dopo quindici, cioe' sempre a
 * vuoto — quindi la tiene questa mappa, che di scadenza non ne ha bisogno: un
 * dicembre finito e' finito.
 *
 * Il tetto e' a due anni di mesi. Chi apre venti schede di seguito non si
 * porta dietro venti anni di secchielli orari: le piu' vecchie se ne vanno,
 * e al massimo si ripaga una domanda. Quando la configurazione cambia — quale
 * entita' sia la casa, quale la rete — si butta tutto insieme alle quote, che
 * e' lo stesso momento e la stessa ragione.
 *
 * Il mese e' chiuso quando finisce entro il primo del mese in corso: e' la
 * domanda che si sta facendo davvero, e non dipende da dove l'arco taglia. */
const TETTO_DEI_MESI_TENUTI = 24;
const oreDeiMesiChiusi = new Map();

export function dimenticaLeOreTenute() {
  oreDeiMesiChiusi.clear();
}

function meseGiaChiuso(pezzo, adesso) {
  const primoDelMese = new Date(adesso.getFullYear(), adesso.getMonth(), 1);
  return pezzo?.end instanceof Date && pezzo.end <= primoDelMese;
}

export async function leOreDalRecorder(entita, pezzo, unita, adesso = new Date()) {
  const baseline = baselineRange(pezzo.kind, pezzo.start);
  const chiave = meseGiaChiuso(pezzo, adesso)
    ? `${entita.join("|")}~${baseline.start.getTime()}~${pezzo.end.getTime()}`
    : "";
  if (chiave && oreDeiMesiChiusi.has(chiave)) return oreDeiMesiChiusi.get(chiave);
  const righe = await broker.statistics(entita, baseline.start, pezzo.end, "hour", unita);
  if (chiave) {
    /* La piu' vecchia esce per prima: una Map ricorda l'ordine in cui le
     * chiavi ci sono entrate, e non serve altro per farne una coda. */
    if (oreDeiMesiChiusi.size >= TETTO_DEI_MESI_TENUTI)
      oreDeiMesiChiusi.delete(oreDeiMesiChiusi.keys().next().value);
    oreDeiMesiChiusi.set(chiave, righe);
  }
  return righe;
}

export async function quotaSuArchi(
  archi,
  dispositivo,
  casa,
  rete,
  unita,
  totale,
  leggiLeOre = leOreDalRecorder,
) {
  const serie = { dispositivo: [], casa: [], rete: [] };
  const caduti = [];
  for (const range of archi) {
    for (const pezzo of mesiDellArco(range)) {
      let righe;
      try {
        righe = await leggiLeOre([dispositivo, casa, rete], pezzo, unita);
      } catch (_errore) {
        caduti.push(`${pezzo.start.getFullYear()}-${pezzo.start.getMonth() + 1}`);
        continue;
      }
      serie.dispositivo.push(...secchielliNellArco(righe[dispositivo], pezzo));
      serie.casa.push(...secchielliNellArco(righe[casa], pezzo));
      serie.rete.push(...secchielliNellArco(righe[rete], pezzo));
    }
  }
  /* I mesi che non sono arrivati si dicono una volta sola, con i loro nomi:
   * nove righe di registro uguali non sono una diagnosi. */
  if (caduti.length) {
    try {
      root.console?.warn?.(
        `[dashboardmodern] ore non lette per la quota di sole: ${caduti.join(", ")}`,
      );
    } catch (_errore) {}
  }
  return quotaSolareDelDispositivo({ ...serie, totale });
}

/* La scheda del dispositivo si sta guardando davvero?
 *
 * Il Report si aggiorna anche a sezione chiusa — la tessera dell'Energia in
 * Home legge lo stesso pacchetto — e una domanda a ore per un anno intero
 * fatta a nessuno e' esattamente il carico sul Recorder che questo modulo si
 * e' impegnato a non rifare. La si misura quando c'e' qualcuno che la guarda.
 *
 * `checkVisibility` e' la domanda giusta e la sanno i browser di oggi; dove non
 * c'e' basta `offsetParent`, che su una vista nascosta — `display: none`, che
 * e' come Home Assistant nasconde le viste — e' vuoto. */
function schedaDelDispositivoAperta(nodo) {
  if (!nodo) return false;
  if (typeof nodo.checkVisibility === "function") return Boolean(nodo.checkVisibility());
  return Boolean(nodo.offsetParent);
}

/* La chiave con cui una quota misurata si tiene da parte. */
export function chiaveDellaQuota(entity, period) {
  return `${entity}|${Number(period?.year) || 0}-${Number(period?.month) || 0}`;
}

/* Quanto vale una misura del periodo in corso.
 *
 * Un mese chiuso non cambia piu': la sua spartizione e' scritta una volta e
 * resta. Quello in corso continua a riempirsi — ogni notte di ricarica sposta
 * la proporzione — e una misura di stamattina, tenuta per sempre, racconterebbe
 * una giornata che non c'e' piu'. La frazione regge il totale che cresce; il
 * MIX no, e va rifatto ogni tanto. */
export const SCADENZA_DELLA_QUOTA_MS = 15 * 60_000;

/** Se il periodo guardato è quello che si sta ancora riempiendo. */
export function periodoInCorso(period, adesso = new Date()) {
  return (
    Number(period?.year) === adesso.getFullYear() && Number(period?.month) === adesso.getMonth() + 1
  );
}

/** Se una quota già misurata va rimisurata. */
export function quotaDaRifare(quota, period, adesso = new Date()) {
  if (!quota) return true;
  if (!periodoInCorso(period, adesso)) return false;
  const quando = Number(quota.quando);
  if (!Number.isFinite(quando)) return true;
  return adesso.getTime() - quando > SCADENZA_DELLA_QUOTA_MS;
}

/* Misura la quota di sole dell'apparecchio aperto nella scheda, e ridisegna.
 *
 * Si fa solo a scheda aperta e solo per l'apparecchio scelto: sono ore di
 * statistiche — settecento secchielli per il mese — e chiederle per ogni riga
 * del Report a ogni giro vorrebbe dire mettere in ginocchio il Recorder per
 * dei numeri che quasi nessuno sta guardando.
 *
 * Il mese si misura per primo e si dipinge subito; l'anno arriva dopo, perche'
 * e' la domanda grossa. Cosi' il numero che chi guarda sta controllando c'e'
 * quasi subito, e quello lento non lo fa aspettare. */
export async function misuraLaQuotaDelDispositivo(bundle = state.bundle, adesso = new Date()) {
  if (!bundle?.deviceMonth || !doc) return null;
  const selettore = doc.getElementById("ed-dev-selector");
  const entity = clean(selettore?.value);
  if (!entity || !schedaDelDispositivoAperta(selettore)) return null;
  const device = bundle.deviceMonth.devices.find(
    (item) => item.entity === entity || item.history === entity,
  );
  const dispositivo = clean(device?.history || entity);
  const chiave = chiaveDellaQuota(dispositivo, bundle.period);
  if (state.quoteInCorso.has(chiave)) return state.quote.get(chiave);
  const gia = state.quote.get(chiave);
  if (gia && !quotaDaRifare(gia, bundle.period, adesso)) return gia;

  const fonti = pianiDelleFonti("month");
  const { casa, rete } = entitaDelleFonti(fonti);
  if (!dispositivo || !casa || !rete) return null;
  const unita = Object.fromEntries(
    fonti.filter((plan) => plan.entity).map((plan) => [plan.entity, plan.unita || ""]),
  );

  state.quoteInCorso.add(chiave);
  const monthDate = selectedDate(bundle.period);
  const misurate = {};
  try {
    const mese = await quotaSuArchi(
      [periodRange("month", monthDate, adesso)],
      dispositivo,
      casa,
      rete,
      unita,
      valueFrom(bundle.deviceMonth.values, dispositivo),
    );
    if (mese?.fonte === "secchielli") {
      misurate.month = mese;
      state.quote.set(chiave, { ...gia, ...misurate, quando: adesso.getTime() });
      applyAtomicEnergyBundle(state.bundle);
    }
    const anno = await quotaSuArchi(
      archiDellAnno(monthDate, adesso),
      dispositivo,
      casa,
      rete,
      unita,
      valueFrom(bundle.deviceYear?.values, dispositivo),
    );
    if (anno?.fonte === "secchielli") misurate.year = anno;
  } catch (errore) {
    /* Le ore non si sono potute leggere: la card resta sulla stima di casa,
     * che e' quello che faceva prima, e la ragione si dice al registro invece
     * di sparire. */
    try {
      root.console?.warn?.(
        `[dashboardmodern] quota di sole non misurata: ${errore?.message || errore}`,
      );
    } catch (_errore) {}
  } finally {
    state.quoteInCorso.delete(chiave);
  }
  if (!misurate.month && !misurate.year) return null;
  /* Quello che si e' misurato adesso si scrive SOPRA quello di prima, non al
   * suo posto.
   *
   * Da quando un mese caduto non fa piu' cadere tutto — che e' il punto della
   * riscrittura — un giro puo' tornare con l'anno e senza il mese. Scritto al
   * posto del vecchio, quel giro buttava via la misura del mese che c'era gia'
   * e la card tornava a dire «stimata sulla media della casa» per un numero
   * che era stato misurato dieci minuti prima. Della misura si tiene la
   * frazione, non i kWh: quella di prima resta buona finche' non se ne ha una
   * nuova. */
  const unite = { ...gia, ...misurate, quando: adesso.getTime() };
  state.quote.set(chiave, unite);
  applyAtomicEnergyBundle(state.bundle);
  return unite;
}

/* La spartizione da scrivere: misurata se c'e', stimata sulla casa altrimenti.
 *
 * Della misura si tiene la FRAZIONE, non i kWh. Il totale di un mese in corso
 * cresce tutto il giorno, e dei kWh misurati stamattina resterebbero quelli di
 * stamattina: la riga sotto smetterebbe di sommare al numero grande scritto
 * sopra — due numeri sulla stessa riga che si contraddicono, che e' esattamente
 * il difetto che `scriviLaQuota` esiste per non rifare. La frazione invece si
 * rimoltiplica per il numero che si sta scrivendo, e la somma torna sempre. */
function quotaDaScrivere(bundle, dispositivo, quale, valore) {
  const misurata = state.quote.get(chiaveDellaQuota(dispositivo, bundle?.period))?.[quale];
  if (misurata && Number.isFinite(misurata.quotaRete)) {
    const rete = Math.max(0, Math.min(1, misurata.quotaRete));
    return { grid: valore * rete, solar: valore * (1 - rete), misurata: true };
  }
  return { ...splitFor(bundle?.[quale], valore), misurata: false };
}

/* Da dove viene la spartizione che si sta leggendo.
 *
 * `quota-solare-del-dispositivo.js` lo scrive in testa a se stesso: «una
 * percentuale inventata scritta come se fosse misurata e' il difetto che
 * questo modulo esiste per non rifare», e a chi chiama lascia il compito di
 * ripiegare sulla vecchia stima DICENDO che e' una stima. Chi chiama non lo
 * diceva.
 *
 * Cosi' sulla stessa scheda della Wallbox il mese usciva misurato ora per ora
 * — il 59% dalla rete, che e' quello che fa una macchina attaccata la sera — e
 * l'anno usciva copiato dalla media della casa — il 23% — scritti uguali, con
 * lo stesso carattere, senza un segno che li distinguesse. Chi guarda vede due
 * numeri dello stesso apparecchio che non possono essere veri insieme, e ha
 * ragione: uno dei due non e' una misura.
 *
 * La riga sta sotto le due tessere di cui parla, ed e' la stessa per il mese e
 * per l'anno: due blocchi che dicono la stessa cosa si strutturano uguali. */
function scriviLaStrada(ancora, misurata) {
  const tessere = doc?.getElementById(ancora)?.closest?.(".ed-dev-cost-row");
  if (!tessere) return false;
  let riga = tessere.nextElementSibling;
  if (!riga?.classList?.contains("dm-ed-strada")) {
    riga = doc.createElement("div");
    riga.className = "dm-ed-strada";
    tessere.after(riga);
  }
  /* E le copie che si erano accumulate se ne vanno.
   *
   * Questa riga si ritrova guardando subito sotto le sue tessere. Quando li'
   * in mezzo ci finiva qualcun altro — il blocco delle fasce, che per un po'
   * si e' appeso nello stesso posto — non la si trovava piu' e se ne creava
   * una nuova a ogni ridisegno: sullo schermo di casa se ne sono viste tre in
   * fila, tutte uguali. Adesso il posto e' di nuovo uno solo, e quelle
   * rimaste in piedi si tolgono di mezzo qui, senza aspettare un
   * ricaricamento della pagina. */
  while (riga.nextElementSibling?.classList?.contains("dm-ed-strada"))
    riga.nextElementSibling.remove();
  riga.classList.toggle("dm-ed-strada-stimata", !misurata);
  scriviTestoSeCambia(
    riga,
    misurata
      ? t("Spartizione misurata ora per ora", "Split measured hour by hour")
      : t("Spartizione stimata sulla media della casa", "Split estimated from the house average"),
  );
  return true;
}

/* Via le righe della provenienza: non c'e' piu' un numero di cui parlino.
 *
 * Toglierle e non svuotarle: una riga vuota lascerebbe il suo spazio sotto le
 * tessere, e uno spazio che compare e sparisce fa ballare la card. */
function dimenticaLaStrada() {
  for (const riga of doc?.querySelectorAll?.(".dm-ed-strada,.dm-ed-ammanco") || []) riga.remove();
}

/* La testa del contatore, detta sulla card.
 *
 * «Il sensore restituisce 1440,76 kWh per 2026» e la plancia ne diceva 546. La
 * differenza non e' un errore di somma: e' energia che il contatore aveva gia'
 * fatto prima che Home Assistant cominciasse a tenerne le statistiche.
 *
 * Adesso, quando quell'energia sta nel passo dell'apparecchio — il conto lo fa
 * `testaDellArco` — e' DENTRO il totale, e questa riga dice da dove viene: un
 * numero che non torna con nessun secchiello merita la sua spiegazione tanto
 * quanto un numero corto. Quando invece non ci sta — un contatore con anni di
 * vita dietro a cui hanno ripulito il database — il totale resta corto, e
 * questa riga dice quanto e perche'. */
function scriviLAmmanco(bundle, source) {
  /* Sotto il titolo dell'anno, non in fondo al pannello.
   *
   * Appesa in fondo finiva sotto il grafico, cioe' fuori schermo: «NIENTE»,
   * con la foto della card che l'avviso non ce l'aveva. Un avviso che bisogna
   * scorrere per trovare non e' un avviso. Sta attaccata alla riga che
   * riguarda — il totale dell'anno — e la si vede insieme al numero di cui
   * parla. */
  const titolo = doc?.getElementById("ed-dkpi-year-lbl");
  const blocco = titolo?.parentElement;
  const panel = blocco || doc?.querySelector(".ed-device-detail,#ed-device-detail");
  if (!panel) return false;
  let riga = (blocco ? panel.parentElement : panel)?.querySelector?.(".dm-ed-ammanco");
  const testa = bundle?.deviceYearAmmanco?.get(source);
  if (!Number.isFinite(testa?.quanta) || testa.quanta <= 0) {
    riga?.remove?.();
    return false;
  }
  if (!riga) {
    riga = doc.createElement("div");
    riga.className = "dm-ed-ammanco";
    if (blocco) blocco.after(riga);
    else panel.append(riga);
  }
  riga.classList.toggle("dm-ed-ammanco-contato", Boolean(testa.contata));
  /* Il numero sta FUORI dalla frase tradotta: una chiave con dentro un valore
   * non e' una chiave, e in tredici lingue diventa tredici chiavi che non si
   * ritrovano piu'. */
  scriviTestoSeCambia(
    riga,
    testa.contata
      ? `✅ ${formatNumber(testa.quanta, 1)} kWh ${t(
          "compresi qui: il contatore li aveva già fatti prima che ne cominciassero le statistiche",
          "included here: the counter had already made them before its statistics began",
        )}`
      : `⚠️ ${formatNumber(testa.quanta, 1)} kWh ${t(
          "non contati: il contatore li aveva già fatti prima che ne cominciassero le statistiche, e sono troppi per essere di questo periodo",
          "not counted: the counter had already made them before its statistics began, and they are too many to belong to this period",
        )}`,
  );
  return true;
}

/* Il conto MISURATO di un apparecchio, quando qualcuno lo sa.
 *
 * La scheda del dispositivo scrive due euro — «risparmiato grazie al FV» e
 * «speso dalla rete» — e li faceva con un prezzo solo: la media delle fasce
 * pesata sulle ore della settimana. E' una stima onesta finche' non si sa in
 * che ore quell'apparecchio ha consumato: la plancia sa quanti kilowattora
 * sono passati, non quando.
 *
 * Il blocco delle fasce, pero', quelle ore le chiede davvero al Recorder, e
 * per lo stesso apparecchio e lo stesso mese sa il conto vero, fascia per
 * fascia. Su una wallbox che carica di notte le due cose non si somigliano
 * nemmeno: 20,19 € stimati contro 12,58 € veri, sugli stessi kilowattora. Uno
 * dei due numeri era sbagliato, e stavano sulla stessa scheda a dieci
 * centimetri uno dall'altro — dal campo: «il costo riportato in alto non si
 * trova con quello riportato sotto dalle fasce».
 *
 * Adesso, quando la misura c'e', comanda lei. La scheda resta l'unica a
 * scrivere quei numeri — chi misura non tocca il documento, passa il conto e
 * basta — e senza misura non cambia niente: chi le fasce non le ha continua a
 * leggere la stima di sempre.
 */
function chiaveDelContoMisurato(entita, periodo) {
  return `${clean(entita)}~${Number(periodo?.year) || 0}-${Number(periodo?.month) || 0}`;
}

export function segnaIlContoMisurato(entita, periodo, conto) {
  if (!clean(entita) || !conto) return false;
  const conti = (state.contiMisurati ||= new Map());
  const chiave = chiaveDelContoMisurato(entita, periodo);
  const prima = conti.get(chiave);
  const adesso = {
    euro: finite(conto.euro),
    valoreDelSole: finite(conto.valoreDelSole),
  };
  if (prima && prima.euro === adesso.euro && prima.valoreDelSole === adesso.valoreDelSole)
    return false;
  conti.set(chiave, adesso);
  /* La scheda e' gia' dipinta con la stima: si ridipinge adesso che si sa. */
  return applyDeviceDetail(state.bundle);
}

/** Il conto misurato di questo apparecchio in questo mese, se qualcuno l'ha fatto. */
function ilContoMisurato(entita, periodo) {
  return state.contiMisurati?.get(chiaveDelContoMisurato(entita, periodo)) || null;
}

function applyDeviceDetail(bundle) {
  const selector = doc?.getElementById("ed-dev-selector");
  const entity = clean(selector?.value);
  if (!entity || !bundle?.deviceMonth || !bundle?.deviceYear) return false;
  const device = bundle.deviceMonth.devices.find(
    (item) => item.entity === entity || item.history === entity,
  );
  const source = clean(device?.history || entity);
  const monthValue = valueFrom(bundle.deviceMonth.values, source);
  const yearValue = valueFrom(bundle.deviceYear.values, source);
  /* Un periodo senza numeri lo si DICE, invece di lasciare quelli di prima.
   *
   * Qui si usciva senza scrivere niente, e sullo schermo restavano i kWh del
   * periodo precedente sotto l'etichetta di quello scelto: la card sembrava
   * non aggiornarsi, o peggio sembrava sbagliare il conto. Un trattino non e'
   * un numero: e' l'unica cosa vera da scrivere quando il Recorder dice che
   * per quel mese non ha statistiche. */
  if (monthValue == null || yearValue == null) {
    for (const id of [
      "ed-dkpi-mese",
      "ed-dkpi-mese-eur",
      "ed-dkpi-media",
      "ed-dkpi-picco",
      "ed-dkpi-risp-eur",
      "ed-dkpi-risp-kwh",
      "ed-dkpi-costo-eur",
      "ed-dkpi-costo-kwh",
      "ed-dkpi-anno-risp-eur",
      "ed-dkpi-anno-risp-kwh",
      "ed-dkpi-anno-costo-eur",
      "ed-dkpi-anno-costo-kwh",
    ])
      setText(id, "—");
    setText("ed-dkpi-picco-sub", t("Nessun dato per questo periodo", "No data for this period"));
    setText("ed-dkpi-year-lbl", String(Number(bundle.period?.year) || new Date().getFullYear()));
    /* E con i numeri se ne va anche da dove venivano.
     *
     * Le due righe della provenienza — «misurata ora per ora» / «stimata» — e
     * quella della testa del contatore restavano appese dove le aveva messe
     * l'apparecchio di prima: sotto i trattini si leggeva ancora com'era stato
     * misurato QUELL'altro. E' esattamente il difetto per cui quelle righe
     * esistono, rifatto un passo piu' in la': una provenienza scritta sotto un
     * numero che non le appartiene. */
    dimenticaLaStrada();
    return false;
  }
  const selectedMonth = Number(bundle.period?.month) || new Date().getMonth() + 1;
  const selectedYear = Number(bundle.period?.year) || new Date().getFullYear();
  const days = giorniPerLaMedia(selectedYear, selectedMonth);
  const importPrice = finite(bundle.rates?.importPrice);
  const monthSplit = quotaDaScrivere(bundle, source, "month", monthValue);
  const yearSplit = quotaDaScrivere(bundle, source, "year", yearValue);

  /* Il conto del mese: misurato se qualcuno l'ha misurato, stimato se no.
   *
   * I tre euro del mese sono lo stesso conto diviso in due — quello che il
   * sole ha risparmiato e quello che la rete ha preso — e la somma sta in
   * cima. Vengono dalla stessa fonte tutti e tre, o non tornerebbero fra
   * loro: e' esattamente il difetto che questa riga chiude. */
  const misurato = ilContoMisurato(entity, bundle.period);
  const risparmioMese = misurato ? misurato.valoreDelSole : monthSplit.solar * importPrice;
  const spesaMese = misurato ? misurato.euro : monthSplit.grid * importPrice;

  setText("ed-dkpi-mese", lEnergiaInParole(monthValue));
  setText("ed-dkpi-mese-eur", `€ ${formatNumber(risparmioMese + spesaMese, 2)}`);
  setText("ed-dkpi-media", days ? lEnergiaInParole(monthValue / days, { decimali: 2 }) : "—");
  /* Il picco, con la virgola come tutto il resto della card.
   *
   * Lo scriveva il guscio storico, e lo scriveva dopo di noi: la sua passata
   * finisce con la storia del giorno, cioe' dopo un giro in rete. Ma il nostro
   * risveglio e' agganciato al `finally` della sua promessa, quindi la nostra
   * scrittura viene DOPO la sua — e' un ordine, non una corsa. */
  const picco = ilGiornoDelPicco(bundle.deviceMonthDays?.get(source));
  if (picco) {
    setText("ed-dkpi-picco", lEnergiaInParole(picco.quanto, { decimali: 2 }));
    if (picco.quando)
      setText(
        "ed-dkpi-picco-sub",
        `${t("Giorno", "Day")} ${picco.quando.getDate()}/${picco.quando.getMonth() + 1}`,
      );
  }
  setText("ed-dkpi-media-sub", t("Media/giorno", "Daily average"));
  setText("ed-dkpi-risp-eur", `+ ${formatNumber(risparmioMese, 2)} €`);
  setText(
    "ed-dkpi-risp-kwh",
    `${formatNumber(monthSplit.solar, 1)} kWh ${t("da FV", "from solar")}`,
  );
  setText("ed-dkpi-costo-eur", `- ${formatNumber(spesaMese, 2)} €`);
  setText(
    "ed-dkpi-costo-kwh",
    `${formatNumber(monthSplit.grid, 1)} kWh ${t("dalla rete", "from grid")}`,
  );
  setText("ed-dkpi-year-lbl", String(selectedYear));
  setText("ed-dkpi-anno-risp-eur", `+ ${formatNumber(yearSplit.solar * importPrice, 2)} €`);
  setText(
    "ed-dkpi-anno-risp-kwh",
    `${formatNumber(yearSplit.solar, 1)} kWh ${t("da FV", "from solar")}`,
  );
  setText("ed-dkpi-anno-costo-eur", `- ${formatNumber(yearSplit.grid * importPrice, 2)} €`);
  setText(
    "ed-dkpi-anno-costo-kwh",
    `${formatNumber(yearSplit.grid, 1)} kWh ${t("dalla rete", "from grid")}`,
  );

  scriviLaStrada("ed-dkpi-risp-eur", monthSplit.misurata);
  scriviLaStrada("ed-dkpi-anno-risp-eur", yearSplit.misurata);
  scriviLAmmanco(bundle, source);

  const panel = doc?.querySelector(".ed-device-detail,#ed-device-detail");
  if (panel)
    panel.dataset.dmCanonicalDevicePeriod = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}|${monthValue}`;
  return true;
}

export function applyAtomicEnergyBundle(bundle = state.bundle) {
  if (!bundle || !doc || state.applying) return false;
  state.applying = true;
  try {
    /* Un periodo che non si e' potuto leggere non si dipinge: sotto restano i
     * numeri del guscio, che sono vecchi ma veri, invece di uno zero che non
     * lo e' (dal campo: aprendo il Report «tutti i valori rimangono a zero»,
     * ed era il pacchetto buttato via per intero). */
    const letti = bundle.letti || { day: true, month: true, year: true };
    if (letti.day) applyFlow("day", bundle.day);
    if (letti.month) {
      applyFlow("month", bundle.month);
      applyReportOverview(bundle);
    }
    if (letti.year) applyAnnual(bundle);
    applyDeviceRows(bundle);
    applyDeviceDetail(bundle);
    doc.querySelectorAll("#view-day,#view-month,#view-panoramica").forEach((node) => {
      node.dataset.dmEnergyBundle = String(bundle.generation);
      node.classList.remove("dm-energy-awaiting");
      node.removeAttribute("aria-busy");
    });
    return true;
  } finally {
    state.applying = false;
    /* La quota di sole si misura dopo aver dipinto, e solo se la scheda del
     * dispositivo e' aperta: e' una domanda a ore, e chi guarda non deve
     * aspettarla per vedere i kWh. */
    misuraLaQuotaDelDispositivo(bundle)?.catch?.(() => {});
  }
}

/* Il velo «Caricamento dati Energia…» si tiene per i primi tentativi e basta.
 *
 * Se le statistiche non arrivano — un sensore senza statistiche a lungo
 * termine, un Recorder che non risponde in tempo — ogni giro di aggiornamento
 * rimetteva il velo per dodici secondi e lo toglieva senza dire niente, e con
 * un aggiornamento ogni quindici secondi la pagina stava sotto il velo quasi
 * sempre: «la sezione energia non carica», e nessuna riga che spiegasse
 * perche'. Adesso il velo copre i primi due tentativi; dal terzo si vedono i
 * numeri del guscio e sopra una riga con la ragione. */
export const TENTATIVI_COL_VELO = 2;

/* E ha una scadenza, non solo un numero di tentativi.
 *
 * «Energia giornaliera e mensile: resta il velo Caricamento dati Energia.»
 * Contare i tentativi bastava finche' un tentativo durava poco. Da quando il
 * tempo concesso cresce con l'arco chiesto — fino a un minuto per un anno di
 * secchielli — due tentativi sono due minuti, e due minuti di velo sono una
 * pagina che sembra rotta. Peggio: se la risposta non arriva MAI e la promessa
 * non si chiude ne', il contatore dei tentativi non sale nemmeno, e il velo
 * resta li' per sempre.
 *
 * Dopo questo tempo il velo se ne va comunque: sotto ci sono i numeri del
 * guscio e sopra la riga che dice perche', che e' sempre meglio di un velo che
 * non dice niente. Il conto parte dal primo velo e si azzera quando arriva un
 * pacchetto buono, non a ogni tentativo — altrimenti ogni riprova si
 * ricomprerebbe la sua attesa. */
export const ATTESA_COL_VELO = 12_000;

function setEnergyLoading(active) {
  const adesso = Date.now();
  if (active && !state.veloDalle) state.veloDalle = adesso;
  const atteso = state.veloDalle ? adesso - state.veloDalle : 0;
  const velo =
    active &&
    !state.bundle &&
    hasConfiguredEnergy() &&
    state.retryCount < TENTATIVI_COL_VELO &&
    atteso < ATTESA_COL_VELO;
  doc?.querySelectorAll("#view-day,#view-month,#view-panoramica").forEach((node) => {
    node.toggleAttribute("aria-busy", active);
    node.classList.toggle("dm-energy-loading", active);
    node.classList.toggle("dm-energy-awaiting", velo);
  });
  /* Velo andato e pacchetto non ancora arrivato: si dice a che punto si e'. */
  if (active && !velo && !state.bundle && state.caricoInCorso) segnaLAttesa();
  /* La scadenza se la guarda da sola: nessuno richiama questa funzione mentre
   * si aspetta una risposta che non arriva. */
  if (state.veloScadenza) {
    root.clearTimeout?.(state.veloScadenza);
    state.veloScadenza = 0;
  }
  if (velo)
    state.veloScadenza = root.setTimeout?.(
      () => setEnergyLoading(true),
      ATTESA_COL_VELO - atteso + 50,
    );
}

/* La ragione, in parole. Il messaggio tecnico dice
 * «Incomplete Home Assistant statistics: day:house.total_energy:sensor.x»;
 * chi guarda vuole sapere QUALE sensore e cosa fare. */
/* Cosa si vede DAVVERO di quel sensore, in una riga.
 *
 * «Ho controllato che l'entità abbia lo state class su total, ma la sezione mi
 * scrive in giallo che devo verificare l'entità che deve avere il total»
 * (#485). Il messaggio elencava le due condizioni — state_class e unità — e
 * lasciava a chi legge il compito di indovinare QUALE delle due mancasse. Chi
 * ne controlla una, la trova giusta, e conclude che il messaggio ha torto: e
 * quasi sempre a mancare era l'altra.
 *
 * La plancia quel sensore ce l'ha in mano: la sua `state_class` e la sua unità
 * le legge dagli stati. Dirle invece di ripetere la regola costa una riga e
 * chiude la domanda da sola. Quando invece tornano tutt'e due, la regola non
 * c'entra: le statistiche di quel sensore non coprono ancora il periodo — un
 * sensore nato ieri non ha un mese — e va detto quello, non «controlla la
 * state_class» a chi l'ha appena controllata. */
function comEMessoIlSensore(entity, states) {
  /* Le parole si traducono intere, e i pezzi che cambiano si attaccano fuori:
   * una frase con dentro il nome di un'entita' non e' una frase che si possa
   * mettere in un catalogo di traduzioni. */
  if (!states?.[entity])
    return `${entity} (${t("Home Assistant non ha questa entità", "Home Assistant does not have this entity")})`;
  const attributi = states[entity]?.attributes || {};
  const classe = clean(attributi.state_class).toLowerCase();
  const unita = clean(attributi.unit_of_measurement);
  const classeOk = classe === "total" || classe === "total_increasing";
  const unitaOk = /^(k|m)?wh$/i.test(unita);
  if (classeOk && unitaOk)
    return `${entity} (state_class ${classe}, ${unita} — ${t(
      "vanno bene: le statistiche non coprono ancora il periodo chiesto",
      "both fine: statistics do not cover the requested period yet",
    )})`;
  const vuota = t("vuota", "empty");
  const detto = [
    classeOk
      ? ""
      : `${t("state_class è", "state_class is")} «${classe || vuota}», ${t(
          "serve total o total_increasing",
          "it needs total or total_increasing",
        )}`,
    unitaOk
      ? ""
      : `${t("l'unità è", "the unit is")} «${unita || vuota}», ${t("serve kWh", "it needs kWh")}`,
  ].filter(Boolean);
  return `${entity} (${detto.join("; ")})`;
}

export function spiegazioneDellErrore(testo, states = allStates()) {
  const grezzo = clean(testo);
  if (!grezzo) return "";
  const incompleto = /Incomplete Home Assistant statistics:\s*(.+)$/i.exec(grezzo);
  if (incompleto) {
    const entita = [
      ...new Set(
        incompleto[1]
          .split(",")
          .map((pezzo) => clean(pezzo).split(":").pop())
          .filter(Boolean),
      ),
    ];
    const dettagli = entita.map((entity) => comEMessoIlSensore(entity, states)).join(" · ");
    return `${t("Statistiche a lungo termine mancanti.", "Long-term statistics missing.")} ${dettagli}. ${t(
      "Nel frattempo si mostrano i valori istantanei.",
      "Instant values are shown meanwhile.",
    )}`;
  }
  /* «La connessione è occupata» non voleva dire niente: era una parola messa
   * li' per non lasciare la frase a meta'. Chi legge vuole sapere cosa fare, e
   * la cosa da fare e' una sola — il Recorder ci mette troppo a rileggere lo
   * storico, e lo si alleggerisce. */
  /* La presa morta dopo che il telefono ha dormito non e' colpa del
   * Recorder: la plancia se ne apre un'altra da sola. */
  /* «Che significa la casa non risponde se il pallino è verde?»: tornando
   * dal background la presa della pagina si riapre prima del filo dell'app,
   * e per qualche secondo la casa non si raggiunge. Si dice cosa succede,
   * non la parola grezza, e intanto si riprova (vedi `presaDaRifare`). */
  if (/casa non risponde|home is not answering/i.test(grezzo))
    return t(
      "Mi sto ricollegando alla casa: i numeri arrivano appena risponde.",
      "Reconnecting to your home: the numbers arrive as soon as it answers.",
    );
  if (/connection (lost|timeout|unavailable)/i.test(grezzo))
    return t(
      "La connessione con Home Assistant si è interrotta: mi ricollego da solo.",
      "The connection to Home Assistant dropped: reconnecting on my own.",
    );
  if (/timeout/i.test(grezzo))
    return t(
      "Home Assistant non ha ancora dato lo storico di questo periodo: ci riprovo da solo fra qualche minuto.",
      "Home Assistant has not returned this period's history yet: I will retry on my own in a few minutes.",
    );
  return grezzo;
}

/* A che punto e' la lettura, quando il velo se n'e' andato e il pacchetto non
 * c'e' ancora: «Sto ancora leggendo le statistiche del Recorder · 3/7». Senza
 * questa riga i numeri del guscio — «—», «0 kWh» — sembravano il risultato,
 * e invece era un'attesa. */
function segnaLAttesa() {
  if (state.bundle || !state.caricoInCorso || !doc) return;
  const { fatte, totali } = state.caricoInCorso.avanzamento;
  const testo = `${t(
    "Sto ancora leggendo le statistiche del Recorder",
    "Still reading the Recorder statistics",
  )} · ${fatte}/${totali}`;
  doc.querySelectorAll("#view-day,#view-month,#view-panoramica").forEach((node) => {
    if (node.classList.contains("dm-energy-awaiting")) return;
    if (node.dataset.dmEnergyRagione !== testo) node.dataset.dmEnergyRagione = testo;
  });
}

/* La riga con la ragione, sopra i numeri. Si scrive come attributo e la
 * disegna il foglio.
 *
 * `ancheColPacchetto` distingue le due ragioni per cui c'e' qualcosa da dire.
 * Un errore passeggero con dei numeri buoni sotto non si scrive: si riprova e
 * nessuno se ne accorge. Ma un pacchetto arrivato a meta' — un contatore
 * senza statistiche a lungo termine — ha bisogno di dirlo PROPRIO mentre i
 * numeri si vedono: sono quelli, meno una casella, e chi guarda deve sapere
 * quale e perche'. */
function segnaLaRagione(testo, ancheColPacchetto = false) {
  /* `testo` puo' essere una funzione della vista: la domanda caduta si dice
   * solo sulla pagina a cui toglie dei numeri (`ragioneDelPacchetto`). */
  const perVista = typeof testo === "function" ? testo : () => testo;
  doc?.querySelectorAll("#view-day,#view-month,#view-panoramica").forEach((node) => {
    const spiegazione = spiegazioneDellErrore(perVista(node.id));
    if (spiegazione && (ancheColPacchetto || !state.bundle))
      node.dataset.dmEnergyRagione = spiegazione;
    else delete node.dataset.dmEnergyRagione;
  });
}

/* Una richiesta per volta per la stessa chiave.
 *
 * Chi chiede un aggiornamento mentre uno e' gia' in corso con la stessa
 * chiave — stesso periodo, stesso impianto, stessa configurazione — riceve
 * quello: i numeri che sta portando sono freschi quanto basta, e una seconda
 * lettura delle stesse statistiche costerebbe al Recorder senza dire niente di
 * nuovo. Con una chiave diversa parte un carico nuovo, e quello vecchio a
 * risposta arrivata si riconosce e si scarta (`loadAtomicEnergyBundle`).
 *
 * L'avanzamento e' del singolo carico: con due letture in corso — il mese
 * cambiato a meta' strada — non si contano a vicenda, e la riga dice il conto
 * di quella che si sta guardando. */
export function refreshEnergy(period = selectedPeriod()) {
  const chiave = chiaveDelCarico(period);
  if (state.caricoInCorso?.chiave === chiave) return state.caricoInCorso.promessa;
  const carico = { chiave, avanzamento: { fatte: 0, totali: 0 }, promessa: null };
  state.caricoInCorso = carico;
  setEnergyLoading(true);
  carico.promessa = eseguiIlRefresh(period, carico).finally(() => {
    /* Un carico scavalcato non spegne l'attesa di chi l'ha scavalcato. */
    if (state.caricoInCorso !== carico) return;
    state.caricoInCorso = null;
    setEnergyLoading(false);
  });
  return carico.promessa;
}

async function eseguiIlRefresh(period, carico) {
  try {
    const bundle = await loadAtomicEnergyBundle(period, (fatte, totali) => {
      carico.avanzamento = { fatte, totali };
      if (state.caricoInCorso === carico) segnaLAttesa();
    });
    if (!bundle) return false;
    /* Un pacchetto chiesto per un mese che nel frattempo non e' piu' quello
     * scelto non si dipinge sopra la vista di adesso. La chiave e' quella del
     * carico che l'ha chiesto: qui dentro non ce n'e' un'altra, e il nome
     * `chiave` da solo faceva cadere ogni aggiornamento dell'Energia. */
    if (carico.chiave !== chiaveDelCarico(selectedPeriod())) return false;
    commitDerived(bundle);
    state.bundle = bundle;
    state.selected = bundle.period;
    state.lastRefreshAt = Date.now();
    state.retryCount = 0;
    /* Il pacchetto buono chiude l'attesa: il velo riparte da zero se un giorno
     * ricominciasse a mancare. */
    state.veloDalle = 0;
    state.lastError = "";
    state.ready = true;
    applyAtomicEnergyBundle(bundle);
    /* Un pacchetto arrivato a meta' e' comunque arrivato: si tiene, si
     * dipinge quello che c'e' e sopra si dice cosa manca. Prima si buttava
     * via tutto e si ricominciava — quaranta volte, poi ogni minuto per
     * sempre — a chiedere al Recorder una cosa che non dipende dal Recorder:
     * un contatore senza statistiche a lungo termine non ne mette su perche'
     * glielo si richiede. */
    /* Non alla prima lettura: vedi `confermaIMancanti`. */
    const { confermati, adesso } = confermaIMancanti(bundle.mancanti, state.mancantiDiPrima);
    state.mancantiDiPrima = adesso;
    segnaLaRagione(
      (vista) =>
        ragioneDelPacchetto(
          { caduta: bundle.caduta, senzaNumeri: bundle.senzaNumeri, mancanti: confermati },
          vista,
        ),
      true,
    );
    root.dispatchEvent?.(new CustomEvent("dashboardmodern:period-bundle", { detail: bundle }));
    root.dispatchEvent?.(new CustomEvent("dashboardmodern:energy-stable", { detail: bundle }));
    return true;
  } catch (error) {
    state.lastError = clean(error?.message || error);
    root.console?.warn?.(
      "[DashboardModern] atomic energy refresh retained the last good bundle",
      error,
    );
    segnaLaRagione(state.lastError);
    /* Dal campo: «poi non si aggiorna, devo chiudere e riaprire l'app». Con
     * dei numeri in mano non si riprovava affatto — si aspettava un evento
     * di stato, che da una presa morta non arriva — e senza, dopo quaranta
     * tentativi ci si fermava per sempre. Adesso si riprova sempre: subito
     * se la presa e' caduta (la prossima domanda ne apre una nuova), al
     * passo di sempre negli altri casi. */
    const presaCaduta = presaDaRifare(state.lastError);
    /* Una presa da rifare si rifà presto anche senza numeri in mano: prima,
     * dopo i primi tentativi, si aspettavano venti secondi con la casa gia'
     * tornata, e sopra restava «la casa non risponde» col pallino verde. */
    if (presaCaduta) {
      scheduleEnergyRefresh(true, RIPRESA_DOPO_LA_PRESA_MS);
    } else if (state.bundle || state.retryCount >= 40) {
      scheduleEnergyRefresh(true, riposoDeiPeriodi());
    } else {
      state.retryCount += 1;
      /* Dopo i primi tentativi si rallenta: un Recorder che non risponde non
       * risponde meglio se lo si chiama quattro volte al secondo, e ogni giro
       * costa una domanda pesante attraverso il tunnel. */
      /* E se il Recorder ha appena fatto scadere la domanda si aspetta il
       * suo riposo anche qui, a freddo: riprovare dopo venti secondi era
       * proprio il giro che lo teneva in affanno (osservazione della review). */
      const inAffanno = Boolean(broker?.recorderInAffanno?.());
      scheduleEnergyRefresh(
        true,
        inAffanno
          ? RIPOSO_ENERGIA_DI_SPALLE_MS
          : state.retryCount <= TENTATIVI_COL_VELO
            ? 250
            : 20_000,
      );
    }
    return false;
  }
}

function scheduleProjection() {
  if (!state.bundle || state.projectionFrame) return;
  const callback = () => {
    state.projectionFrame = 0;
    applyAtomicEnergyBundle(state.bundle);
  };
  state.projectionFrame = root.requestAnimationFrame?.(callback) || root.setTimeout?.(callback, 0);
}

/* Chiedere il ricalcolo dei periodi, da fuori.
 *
 * Serve a chi cambia la CONFIGURAZIONE dell'Energia senza che nessuna entita'
 * cambi stato — cambiare impianto e' il caso vero — perche' il giro che
 * ascolta gli stati chiede l'entita' cambiata, e li' non ce n'e' nessuna. */
/* Quanto riposa il ricalcolo dei periodi fra un evento di stato e l'altro.
 *
 * Erano quindici secondi, e i sensori di potenza cambiano di continuo: cinque
 * domande al Recorder — giorno, mese, anno, e i dispositivi — ogni quindici
 * secondi, per sempre, con una che copre l'anno intero. Le statistiche di Home
 * Assistant si compilano ogni cinque minuti: rileggerle quattro volte al minuto
 * non trova niente di nuovo, e sul server pesa (dal campo: la CPU del mini PC).
 * I numeri vivi — i watt che scorrono — non passano di qui: arrivano dagli
 * eventi di stato e si proiettano sul pacchetto che c'e'. */
export const RIPOSO_ENERGIA_MS = 60_000;

/* E quanto riposa quando quei numeri non li guarda nessuno.
 *
 * Un minuto e' il passo di chi sta sulla pagina dell'Energia: li' i totali si
 * leggono, e vale la pena richiederli spesso. Ma il giro andava avanti uguale
 * con la pagina chiusa — cinque letture del Recorder al minuto, per sempre,
 * mentre la plancia stava sulla Home — e ognuna e' lavoro sul server, cioe'
 * proprio la CPU del mini PC che si scalda.
 *
 * Chiusa la pagina, di quei totali resta solo la tessera dell'Energia in
 * Home: i kWh di oggi e del mese, che si muovono piano. E si muovono piano
 * per forza — le statistiche di Home Assistant si compilano ogni cinque
 * minuti — quindi chiedere piu' spesso di cosi' non trova niente di nuovo.
 * Cinque minuti non e' un compromesso: e' la frequenza con cui il dato esiste.
 *
 * I watt che scorrono non passano di qui: arrivano dagli eventi di stato e si
 * proiettano sul pacchetto che c'e' (`scheduleProjection`), quindi la tessera
 * resta viva comunque. E chi apre l'Energia non aspetta il suo turno: il
 * tocco sulla linguetta chiede subito (vedi `bindEvents`). */
export const RIPOSO_ENERGIA_DI_SPALLE_MS = 5 * 60_000;

/* Dopo una presa caduta si richiede presto: il Recorder non c'entra, e la
 * nuova presa si apre in un attimo. */
export const RIPRESA_DOPO_LA_PRESA_MS = 3000;

/* Gli errori che vogliono dire «la presa non c'e'», non «il Recorder arranca».
 *
 * Oltre alla presa caduta del browser c'e' quella dell'app: tornando dal
 * background il filo verso casa si riapre, e se non e' pronto in tempo l'app
 * risponde «la casa non risponde» e chiude. Non e' un Recorder lento, e'
 * una presa da rifare: si riprova presto, non dopo cinque minuti. */
export function presaDaRifare(errore) {
  return /connection (lost|timeout|unavailable)|casa non risponde|home is not answering/i.test(
    String(errore || ""),
  );
}

/* E dopo un timeout si riposa comunque a lungo.
 *
 * «Energia mensile: il Recorder ci ha messo troppo, 0 kWh.» Con un pacchetto
 * buono in mano la pagina riprovava dopo un minuto, come sempre: cioe' a un
 * Recorder che aveva appena fatto scadere la domanda se ne rifaceva un'altra
 * uguale, e poi un'altra. Cinque minuti sono il passo con cui le statistiche
 * si compilano: prima non c'e' niente di nuovo, e il Recorder respira. */
export function riposoDeiPeriodi(documento = doc, inAffanno = broker?.recorderInAffanno?.()) {
  if (documento?.visibilityState === "hidden") return RIPOSO_ENERGIA_DI_SPALLE_MS;
  if (inAffanno) return RIPOSO_ENERGIA_DI_SPALLE_MS;
  return documento?.getElementById?.("page-energy")?.classList?.contains("active")
    ? RIPOSO_ENERGIA_MS
    : RIPOSO_ENERGIA_DI_SPALLE_MS;
}

/* Se quello che si ha in mano e' abbastanza vecchio da valere una domanda.
 *
 * E' il minuto con cui l'Energia si aggiorna da sola a pagina aperta: prima
 * di allora una lettura nuova troverebbe le stesse righe. */
export function pacchettoDaRileggere(adesso = Date.now()) {
  if (!state.bundle || !state.lastRefreshAt) return true;
  return adesso - state.lastRefreshAt >= RIPOSO_ENERGIA_MS;
}

/* Chiedere solo se serve: e' quello che vuole chi cambia linguetta.
 *
 * Aprire l'Energia, passare da Giornaliera a Mensile, toccare il Report: ogni
 * clic dentro quelle pagine faceva partire un aggiornamento intero — sette
 * letture del Recorder, oggi tre — anche subito dopo il precedente. Ma
 * cambiare linguetta non cambia i numeri: cambia quali si guardano, e quelli
 * sono gia' nel pacchetto. Se il pacchetto e' fresco si ridisegna e basta; se
 * e' vecchio, allora si, il tocco vale una domanda. */
export function refreshEnergyIfStale() {
  if (pacchettoDaRileggere()) {
    scheduleEnergyRefresh(true);
    return true;
  }
  scheduleProjection();
  return false;
}

export function scheduleEnergyRefresh(force = false, explicitDelay = null) {
  root.clearTimeout?.(state.refreshTimer);
  const elapsed = Date.now() - state.lastRefreshAt;
  const delay = explicitDelay ?? (force ? 0 : Math.max(250, riposoDeiPeriodi() - elapsed));
  state.refreshTimer = root.setTimeout?.(() => {
    state.refreshTimer = 0;
    refreshEnergy();
  }, delay);
}

const TOTAL_FIELDS = Object.freeze([
  [
    "house",
    "total_energy",
    "annual_energy",
    "Energia totale",
    "Total energy",
    "sensor.casa_totale",
  ],
  ["solar", "total_energy", "annual_energy", "Energia totale", "Total energy", "sensor.fv_totale"],
  [
    "grid",
    "total_import_energy",
    "monthly_import_energy",
    "Energia totale prelevata",
    "Total imported energy",
    "sensor.rete_prelievo_totale",
  ],
  [
    "grid",
    "total_export_energy",
    "monthly_export_energy",
    "Energia totale immessa",
    "Total exported energy",
    "sensor.rete_immissione_totale",
  ],
  [
    "battery",
    "daily_discharged_energy",
    "daily_charged_energy",
    "Scaricata oggi",
    "Discharged today",
    "sensor.batteria_scaricata_oggi",
  ],
  [
    "battery",
    "monthly_discharged_energy",
    "monthly_charged_energy",
    "Scaricata questo mese",
    "Discharged this month",
    "sensor.batteria_scaricata_mese",
  ],
  [
    "battery",
    "total_charged_energy",
    "monthly_charged_energy",
    "Energia totale caricata",
    "Total charged energy",
    "sensor.batteria_caricata_totale",
  ],
  [
    "battery",
    "total_discharged_energy",
    "monthly_discharged_energy",
    "Energia totale scaricata",
    "Total discharged energy",
    "sensor.batteria_scaricata_totale",
  ],
]);

function createTotalField(definition, value) {
  const [group, key, _after, italian, englishLabel, example] = definition;
  const label = t(italian, englishLabel);
  const wrap = doc.createElement("label");
  wrap.className = "ed-slot dm-energy-total-field";
  wrap.dataset.dmInjectedEnergyTotal = "true";
  wrap.dataset.energyGroup = group;
  wrap.dataset.energyKey = key;
  wrap.innerHTML = `<span class="ed-slot-lbl">${esc(label)} <span class="ed-acc-n">kWh</span> <span class="ed-acc-n">${t("Facoltativo", "Optional")}</span></span><span class="ed-hint">${t("Entità Home Assistant, es.", "Home Assistant entity, e.g.")} ${esc(example)}</span>`;
  const field = doc.createElement("span");
  field.className = "dm-entity-field";
  field.dataset.entityField = "";
  const row = doc.createElement("span");
  row.className = "ed-form-row";
  const input = doc.createElement("input");
  input.id = `dm-energy-${group}-${key}`;
  input.name = `${group}.${key}`;
  input.className = "ed-input ed-slot-in mono";
  input.dataset.entityInput = "true";
  input.value = clean(value);
  input.placeholder = example;
  const picker = doc.createElement("button");
  picker.type = "button";
  picker.className = "dm-entity-picker";
  picker.dataset.entityTarget = input.id;
  picker.textContent = "🔍";
  picker.setAttribute("aria-label", `${t("Seleziona", "Select")} ${label}`);
  picker.addEventListener("click", () => root.wzPickEntity?.(input));
  row.append(input, picker);
  field.append(row);
  const stateValue = allStates()[input.value];
  if (input.value && stateValue) {
    const preview = doc.createElement("output");
    preview.className = "ed-row-old dm-entity-preview";
    preview.textContent = `${stateValue.state} kWh`;
    field.append(preview);
  }
  const note = doc.createElement("small");
  note.className = "dm-energy-total-note dm-energy-total-help";
  note.textContent = t(
    "Contatore cumulativo kWh con state_class total o total_increasing.",
    "Cumulative kWh meter with state_class total or total_increasing.",
  );
  wrap.append(field, note);
  return { wrap, input };
}

/* Un campo alla volta, in fila, nella stessa coda di tutti gli altri.
 *
 * Ogni scrittura legge il modello, ci mette dentro il suo campo e lo riscrive
 * per intero. Due campi cambiati a poca distanza — cosa che succede appena si
 * compila la maschera scendendo — leggevano tutti e due lo stesso modello di
 * partenza, e l'ultimo a scrivere riportava indietro il campo dell'altro. La
 * coda vive in `energy-writer.js` perche' anche la maschera stampata dal
 * programma passa di li': due code separate sarebbero di nuovo due padroni. */
/* Si scrive nell'impianto aperto, non sempre nel primo.
 *
 * E' il gemello della lettura: la maschera mostra i campi dell'impianto scelto,
 * e senza questo il salvataggio li poserebbe sul primo — cancellando le entita'
 * di una casa con quelle di un'altra. */
const persistEnergyField = (group, key, value) =>
  writeEnergyField(dashboardStore(), group, key, value, impiantoScelto());

function entityField(label, key, value, placeholder) {
  const wrap = doc.createElement("label");
  wrap.className = "ed-slot dm-energy-load-field";
  wrap.innerHTML = `<span class="ed-slot-lbl">${esc(label)}</span>`;
  const row = doc.createElement("span");
  row.className = "ed-form-row";
  const input = doc.createElement("input");
  input.className = "ed-input ed-slot-in mono";
  input.name = key;
  input.value = clean(value);
  input.placeholder = placeholder;
  input.dataset.entityInput = "true";
  input.id = `dm-energy-${key}-${Math.random().toString(36).slice(2)}`;
  const picker = doc.createElement("button");
  picker.type = "button";
  picker.className = "dm-entity-picker";
  picker.textContent = "🔍";
  picker.addEventListener("click", () => root.wzPickEntity?.(input));
  row.append(input, picker);
  wrap.append(row);
  return { wrap, input };
}

function validSocEntity(entity) {
  if (!entity) return true;
  const attrs = allStates()[entity]?.attributes || {};
  return attrs.device_class === "battery" || attrs.unit_of_measurement === "%";
}

function installBatterySocField(editor, model) {
  if (editor.querySelector("#dm-energy-battery-soc")) return;
  const anchor = editor.querySelector("#dm-energy-battery-daily_discharged_energy");
  const body = anchor?.closest(".ed-acc-body");
  if (!body) return;
  const { wrap, input } = entityField(
    t("Entità SOC batteria", "Battery SOC entity"),
    "battery-soc",
    model.battery?.battery_soc_entity || model.battery?.battery_soc,
    "sensor.batteria_soc",
  );
  input.id = "dm-energy-battery-soc";
  input.addEventListener("change", async () => {
    const valid = validSocEntity(clean(input.value));
    input.dataset.validation = valid ? "valid" : "invalid";
    if (!valid) return;
    await persistEnergyField("battery", "battery_soc_entity", input.value);
    scheduleProjection();
  });
  body.prepend(wrap);
}

/* I carichi li disegna la sezione «Carichi e dispositivi», e nessun altro.
 *
 * Qui c'era un secondo editor dei carichi, con lo stesso nome di funzione di
 * quello vero. Cercava il pannello dei flussi e, se non lo trovava — cioe'
 * ogni volta che la configurazione era aperta su un'altra linguetta —
 * ripiegava sulla scheda intera. Cosi' quel blocco finiva appeso al corpo
 * della configurazione e ti seguiva ovunque: sotto Elettrodomestici, sotto
 * Aperture, sotto Backup compariva un «CARICHI / + Aggiungi carico» spoglio,
 * che li' non vuol dire niente. Segnalato esattamente cosi', ed era
 * esattamente questo: un padrone in piu' per una cosa che ne aveva gia' uno.
 *
 * Con lui se ne vanno il suo salvataggio e la sua maschera: la sezione
 * energy-loads-editor-section.js fa tutto, con le schede, gli impianti e il
 * tasto Salva. */

function updateConfiguredCount(body) {
  const counter = body?.closest("details.ed-acc")?.querySelector("summary small");
  if (!counter) return;
  const inputs = [...body.querySelectorAll("input[name]")];
  counter.textContent = `${inputs.filter((input) => clean(input.value)).length}/${inputs.length} ${t("configurati", "configured")}`;
}

function installEnergyEditorContracts() {
  const editor = doc?.querySelector(
    '#ed-body[data-editor="energy"],#editor-modal [data-editor="energy"]',
  );
  if (!editor) return false;
  editor
    .querySelectorAll(
      ".dm-energy-total-overview:not(.dm-energy-help-compact),.dm-energy-total-help:not(.dm-energy-total-note)",
    )
    .forEach((node) => node.remove());
  const flows = editor.querySelector('[data-energy-panel="flows"]') || editor;
  let overview = flows.querySelector(".dm-energy-help-compact");
  if (!overview) {
    overview = doc.createElement("div");
    overview.className = "dm-energy-help-compact dm-energy-total-overview";
    overview.innerHTML = t(
      "<strong>Storico Energia</strong><span>Per calcolare giorno, mese, anno e mesi precedenti usa un contatore cumulativo in kWh. I sensori giornalieri, mensili e annuali restano facoltativi.</span>",
      "<strong>Energy history</strong><span>Use a cumulative kWh meter to calculate day, month, year and previous months. Daily, monthly and annual sensors remain optional.</span>",
    );
    flows.prepend(overview);
  }

  const model = configuredEnergyModel();
  installBatterySocField(editor, model);
  TOTAL_FIELDS.forEach((definition) => {
    const [group, key, afterKey] = definition;
    /* Il campo puo' esserci gia': lo stampa il runtime, e in quel caso e' la
     * maschera canonica a possederlo — raccoglie il valore nella sua bozza e lo
     * scrive quando si preme Salva. Qui si costruisce solo cio' che manca:
     * aggiungere un secondo salvataggio su un campo che ne ha gia' uno vuol
     * dire due padroni sullo stesso dato, ed e' proprio cio' che rompe. */
    if (editor.querySelector(`#dm-energy-${group}-${key}`)) return;
    const anchor = editor.querySelector(`#dm-energy-${group}-${afterKey}`);
    const body = anchor?.closest(".ed-acc-body");
    if (!body) return;
    const { wrap, input } = createTotalField(definition, model[group]?.[key]);
    const anchorField = anchor.closest("label.ed-slot");
    if (anchorField?.parentElement === body) anchorField.after(wrap);
    else body.append(wrap);
    input.addEventListener("input", () => {
      const actions = editor.querySelector("[data-energy-actions]");
      const save = actions?.querySelector("[data-energy-save]");
      if (actions) actions.dataset.state = "dirty";
      if (save) save.disabled = false;
      updateConfiguredCount(body);
    });
    input.addEventListener("change", async () => {
      input.dataset.validation = !input.value || allStates()[input.value] ? "valid" : "invalid";
      try {
        await persistEnergyField(group, key, input.value);
        scheduleEnergyRefresh(true);
      } catch (error) {
        input.dataset.validation = "invalid";
        root.console?.error?.("[DashboardModern] total energy field", error);
      }
    });
    updateConfiguredCount(body);
  });
  return true;
}

function installObserver() {
  if (!doc || state.observer || typeof root.MutationObserver !== "function") return;
  const nodes = FLOW_IDS.map((id) => doc.getElementById(id)).filter(Boolean);
  if (!nodes.length) return;
  state.observer = new root.MutationObserver(() => {
    if (!state.applying && state.bundle) scheduleProjection();
  });
  nodes.forEach((node) =>
    state.observer.observe(node, { childList: true, characterData: true, subtree: true }),
  );
}

function installStyles() {
  /* Quello che in questa casa non esiste non si vede (#82).
   *
   * Si spegne con una classe e non togliendo il nodo: il guscio e gli altri
   * moduli scrivono dentro queste caselle a ogni pacchetto, e un nodo sparito
   * li manderebbe a scrivere nel vuoto — che e' il modo silenzioso di rompere
   * una pagina. */
  installStyle(
    "dm-senza-fotovoltaico-style",
    `
      #page-energia .dm-senza-fv{display:none!important}
      #page-energia .ed-fin-grid.dm-solo-il-costo{grid-template-columns:1fr!important}
    `,
  );
  installStyle(
    "dm-energy-section-style",
    `
      .dm-energy-awaiting{position:relative!important}
      .dm-energy-awaiting #n-solar-day,.dm-energy-awaiting #n-home-day,.dm-energy-awaiting #n-grid-day,.dm-energy-awaiting #n-battery-day,
      .dm-energy-awaiting #n-solar-month,.dm-energy-awaiting #n-home-month,.dm-energy-awaiting #n-grid-month,.dm-energy-awaiting #n-battery-month{visibility:hidden!important}
      .dm-energy-awaiting::after{content:"${t("Caricamento dati Energia…", "Loading Energy data…")}";position:absolute;inset:0;display:grid;place-items:center;color:var(--secondary-text-color,#64748b);font-weight:800;letter-spacing:.04em;background:color-mix(in srgb,var(--card-bg,#fff) 88%,transparent);z-index:3}
      .dm-energy-loading:not(.dm-energy-awaiting){opacity:.92;transition:opacity .15s ease}
      /* La ragione per cui i dati non arrivano, sopra i numeri del guscio. */
      #page-energy [data-dm-energy-ragione]:not(.dm-energy-awaiting)::before{content:attr(data-dm-energy-ragione);display:block;margin:0 0 12px;padding:10px 14px;border-radius:14px;font-size:12px;font-weight:700;line-height:1.45;color:#92400e;background:#fef3c7;border:1px solid #fcd34d}
      .dm-energy-help-compact{display:grid;gap:4px;margin:0 0 14px;padding:12px 14px;border:1px solid var(--divider-color,rgba(15,23,42,.12));border-radius:14px;background:var(--secondary-background-color,rgba(14,165,233,.08));color:var(--text,#0f172a);font-size:13px;line-height:1.45}
      .dm-energy-help-compact strong{font-size:14px}
      .dm-energy-total-note{display:block;margin-top:6px;color:var(--secondary-text-color,#64748b);font-size:11px;line-height:1.35}
      /* Il pezzo di storia che al totale manca per forza: si dice, invece di
         lasciare un numero corto senza una parola. */
      .dm-ed-ammanco{margin:10px 0 0;padding:9px 13px;border-radius:12px;font-size:12px;font-weight:600;line-height:1.45;color:#92400e;background:#fef3c7;border:1px solid #fcd34d}
      /* Contata vuol dire che il totale sopra e' giusto: e' una spiegazione,
       * non un allarme, e il giallo di un avviso direbbe il contrario. */
      .dm-ed-ammanco-contato{color:#065f46;background:#d1fae5;border-color:#6ee7b7}
      /* La riga che dice da dove viene la spartizione: piccola e spenta
       * quando e' una misura, perche' misurato e' il caso normale e non
       * deve gridare; un filo piu' marcata quando e' una stima, che e'
       * l'informazione che manca a chi confronta due numeri diversi. */
      .dm-ed-strada{margin:6px 0 0;padding:0 4px;font-size:11px;font-weight:700;letter-spacing:.2px;line-height:1.4;color:var(--text-dim,#94a3b8)}
      .dm-ed-strada-stimata{color:#b45309}
      /* Sul fondo scuro l'ambra di giorno diventa illeggibile: la stessa
       * tinta schiarita, che e' la convenzione del guscio. */
      html[data-theme="dark"] .dm-ed-strada-stimata{color:#fbbf24}
      .dm-energy-signed{margin:0 0 14px;padding:12px 14px;border:1px solid var(--divider-color,rgba(15,23,42,.14));border-radius:14px;background:color-mix(in srgb,var(--secondary-background-color,#f1f5f9) 70%,transparent)}
      .dm-energy-signed-head{display:flex;align-items:flex-start;gap:10px;cursor:pointer}
      .dm-energy-signed-head input{margin-top:3px;flex:0 0 auto;width:17px;height:17px}
      .dm-energy-signed-head span{display:grid;gap:2px}
      .dm-energy-signed-head strong{font-size:13.5px}
      .dm-energy-signed-head small{color:var(--secondary-text-color,#64748b);font-size:11.5px;line-height:1.35}
      .dm-energy-signed-body{display:grid;gap:10px;margin-top:12px}
      .dm-energy-signed-body[hidden]{display:none!important}
      .dm-energy-signed-hint{margin:0;font-size:11.5px;line-height:1.4}
      .dm-energy-verso{display:grid;gap:6px;margin:0 0 14px}
      .dm-energy-signed-direction{display:grid;gap:6px}
      .dm-energy-signed-option{display:flex;align-items:center;gap:8px;font-size:12.5px}
      .dm-energy-signed-option input{width:16px;height:16px}
      .dm-energy-signed-note{display:block;margin-top:4px;color:var(--secondary-text-color,#64748b);font-size:11px;line-height:1.35}
      .ed-slot[data-dm-energy-signed-managed],.ed-slot[data-energy-signed-managed]{opacity:.62}
      .ed-slot[data-energy-signed-managed] input{pointer-events:none}
      .ed-slot[data-energy-signed-managed] .dm-entity-picker{display:none!important}
      #editor-modal[data-dm-editor-theme="dark"] .dm-energy-signed{background:var(--dm-editor-panel,#1b2540);border-color:var(--dm-editor-border,#263453);color:var(--dm-editor-text,#e6edf7)}
      #editor-modal[data-dm-editor-theme="dark"] .dm-energy-signed-head small,
      #editor-modal[data-dm-editor-theme="dark"] .dm-energy-signed-note{color:var(--dm-editor-muted,#92a4c2)}
      #editor-modal[data-dm-editor-theme="dark"] .dm-energy-help-compact{background:var(--dm-editor-panel,#1b2540);border-color:var(--dm-editor-border,#263453);color:var(--dm-editor-text,#e6edf7)}
      #editor-modal[data-dm-editor-theme="dark"] .dm-energy-total-note{color:var(--dm-editor-muted,#92a4c2)}
    `,
  );
}

/* I quattro riquadri del TOTALE ANNO hanno un padrone solo.
 *
 * Ne avevano due, e vinceva quello sbagliato. Il guscio storico ha una sua
 * `edCalcolaTotaliAnnoDispositivo`: chiede al Recorder gli intervalli MENSILI
 * e ne somma i `change`. E' il conto che su un contatore che si azzera ogni
 * mese — quello mensile di una wallbox e' esattamente questo — da' il divario
 * fra due mesi al posto del consumo di uno. Correggerlo e' stato il lavoro
 * della 1.4.15: si chiedono i GIORNI e si sommano (`mesiDaiGiorni`).
 *
 * Solo che quella funzione non e' stata spenta, e non e' attesa da nessuno:
 * il guscio la lancia e tira avanti. Lei scrive «⏳ —», parte con la sua
 * domanda mensile, e quando la risposta arriva — dopo un giro in rete, quindi
 * dopo di noi — riscrive i quattro riquadri col numero vecchio. Vinceva
 * sempre, perche' scriveva per ultima.
 *
 * Ecco perche' la correzione era nel codice e sullo schermo il totale restava
 * quello di prima: «i dati della wallbox sono ancora sbagliati, il totale
 * consumato da inizio anno e' 1440,76 kWh» — e la plancia ne diceva 546 sulla
 * 1.4.14, e 546 anche sulla 1.4.15.
 *
 * Qui si sostituisce, non si affianca: `wrapFunction` chiama sempre
 * l'originale e non servirebbe a niente. Della vecchia resta il solo gesto che
 * vale, mettere i riquadri in attesa — senza quello, cambiando dispositivo
 * resterebbero i numeri di quello di prima, che e' peggio di un trattino — e
 * la domanda mensile non si fa piu': era anche un giro di Recorder buttato a
 * ogni apertura.
 */
const RIQUADRI_DELL_ANNO = Object.freeze([
  "ed-dkpi-anno-risp-eur",
  "ed-dkpi-anno-risp-kwh",
  "ed-dkpi-anno-costo-eur",
  "ed-dkpi-anno-costo-kwh",
]);

function iRiquadriDellAnnoAspettano(selYear) {
  setText("ed-dkpi-year-lbl", String(selYear ?? ""));
  for (const id of RIQUADRI_DELL_ANNO) setText(id, "⏳ —");
}

function spegniIlTotaleAnnoDelGuscio() {
  const precedente = root.edCalcolaTotaliAnnoDispositivo;
  if (typeof precedente !== "function" || precedente.__dmTotaleAnno) return false;
  function nostra(_sensor, selYear) {
    iRiquadriDellAnnoAspettano(selYear);
    scheduleProjection();
    /* Niente promessa da attendere: chi la chiamava non l'attendeva comunque. */
    return undefined;
  }
  nostra.__dmTotaleAnno = true;
  nostra.__dmPrevious = precedente;
  root.edCalcolaTotaliAnnoDispositivo = nostra;
  return true;
}

function installWrappers() {
  for (const name of ["render", "renderEnergyDashboard", "renderEdDeviceList"]) {
    wrapFunction(name, "__dmEnergySection", scheduleProjection);
  }
  wrapFunction("edCaricaDettaglio", "__dmEnergyDetailSection", scheduleProjection);
  spegniIlTotaleAnnoDelGuscio();
  onEditorRedraw("__dmEnergyEditorSection", installEnergyEditorContracts);
}

function bindEvents() {
  if (!doc || state.listeners) return;
  state.listeners = true;
  doc.addEventListener("change", (event) => {
    if (event.target?.matches?.("#ed-sel-month,#ed-sel-year")) scheduleEnergyRefresh(true);
  });
  doc.addEventListener(
    "click",
    (event) => {
      if (
        event.target?.closest?.(
          "[data-tab='energy'],.sub-tab-btn,.ed-tab[data-tab='sez1'],[data-energy-tab]",
        )
      ) {
        root.queueMicrotask?.(() => {
          installEnergyEditorContracts();
          scheduleProjection();
        });
      }
      /* Aprire l'Energia vuol dire volerla adesso — se quella che c'e' e'
       * vecchia.
       *
       * Con la pagina chiusa i periodi si riposano cinque minuti (vedi
       * `riposoDeiPeriodi`): senza questa riga chi entra troverebbe i totali
       * dell'ultimo giro, vecchi fino a cinque minuti, e dovrebbe aspettare
       * fermo davanti allo schermo. Il tocco che apre la pagina e' anche la
       * domanda, e la risposta arriva mentre la pagina sale. Ma se il
       * pacchetto e' di venti secondi fa, la domanda non c'e': entrare e
       * uscire dall'Energia non deve costare una lettura del Recorder per
       * ogni tocco. */
      if (event.target?.closest?.("[data-tab='energy']")) refreshEnergyIfStale();
    },
    true,
  );
  root.addEventListener?.("dashboardmodern:state-changed", (event) => {
    if (stateChangeAffectsEnergy(event)) scheduleEnergyRefresh(false);
  });
  root.addEventListener?.("dashboardmodern:legacy-ready", () => {
    installWrappers();
    installObserver();
    installEnergyEditorContracts();
    /* Il guscio che si annuncia vuol dire «i miei nodi ci sono adesso»: quello
     * che serve e' ridisegnarci sopra il pacchetto, non rileggerlo. Qui si
     * chiedeva comunque — e siccome adesso il primo giro finisce prima che il
     * guscio si annunci, quella era una seconda lettura intera per ogni
     * avvio, con le stesse risposte. */
    refreshEnergyIfStale();
    risvegliaReportDelGuscio();
  });
  root.addEventListener?.("dashboardmodern:runtime-ready", risvegliaReportDelGuscio);
  /* La maschera Energia si ridisegna anche da sola — dichiarare una sorgente
   * unica con segno spegne le caselle dei due versi — e i campi aggiunti qui
   * vanno rimessi sul nuovo albero. */
  root.addEventListener?.("dashboardmodern:energy-editor-rendered", () => {
    installEnergyEditorContracts();
  });
  root.addEventListener?.("pageshow", () => {
    installWrappers();
    installObserver();
    if (state.bundle) scheduleProjection();
    else scheduleEnergyRefresh(true);
  });
  /* Tornando nell'app dopo che il telefono ha dormito: i totali vecchi si
   * rileggono, e la riga d'errore rimasta da prima si toglie appena arrivano. */
  doc.addEventListener?.("visibilitychange", () => {
    if (doc.visibilityState !== "hidden" && hasConfiguredEnergy()) refreshEnergyIfStale();
  });
}

/* Il Report del guscio parte a freddo: la sua lista (ED_DEVICES) nasce da
 * UNA chiamata all'avvio del runtime, e se quella corre prima che i moduli
 * esistano la lista resta vuota fino a un timer di cortesia di due secondi
 * e mezzo — sul campo un Report senza dispositivi, e sulla macchina lenta
 * della CI un rosso che va e viene. Il guscio pero' lascia un segno quando
 * fallisce (__DM_REPORT_RUNTIME_ERROR__): appena i moduli annunciano di
 * esserci, se il segno e' acceso si ricostruisce; quando il guscio ce
 * l'aveva gia' fatta, qui non si tocca niente. */
function risvegliaReportDelGuscio() {
  /* Le voci del selettore del Report sono NOMI dati dalla persona, piu'
   * un'emoji: il passaggio di traduzione del DOM non deve toccarle — un
   * «Forno» chiamato cosi' dal suo padrone resta «Forno» in ogni lingua. */
  doc?.getElementById?.("ed-dev-selector")?.setAttribute("data-dm-no-i18n", "");
  if (!root.__DM_REPORT_RUNTIME_ERROR__) return;
  if (typeof root.cdRebuildReportDevices !== "function") return;
  try {
    root.cdRebuildReportDevices();
    root.buildReportSelect?.();
  } catch (_error) {}
}

function subscribeStore() {
  if (state.storeUnsubscribe || !dashboardStore()?.subscribe) return;
  state.storeUnsubscribe = dashboardStore().subscribe((change) => {
    if (!["energy", "appliances", "loads", "entityOverrides"].includes(change.section)) return;
    /* La configurazione e' cambiata: un carico partito prima legge quella
     * vecchia, e il suo pacchetto — anche se arriva — non vale piu'. */
    state.configurazione += 1;
    /* E le quote misurate riguardavano le entita' di prima: quale sia la casa
     * e quale la rete e' appena cambiato, quindi si rimisurano. */
    state.quote.clear();
    dimenticaLeOreTenute();
    scheduleEnergyRefresh(true);
  });
}

/* Gli stati sono arrivati: lo si dice a chi disegna.
 *
 * E se l'Energia era rimasta su un errore, la casa che rimanda gli stati e'
 * la prova che adesso risponde: i totali si richiedono subito, invece di
 * aspettare il prossimo giro (dal campo: l'app tornata davanti dopo il
 * background, «la casa non risponde» e i numeri fermi). */
function annunciaGliStati() {
  state.statiArrivatiAlle = Date.now();
  if (state.lastError && hasConfiguredEnergy()) scheduleEnergyRefresh(true);
  root.dispatchEvent?.(
    new CustomEvent("dashboardmodern:states-ready", {
      detail: { count: Object.keys(allStates()).length },
    }),
  );
}

/* Il flusso degli stati.
 *
 * L'istantanea di tutta la casa la porta il guscio: chiede `get_states` sulla
 * sua presa, riempie `STATES` e chiama `cdBootStatiArrivati` — a ogni avvio e
 * a ogni riconnessione. Qui non se ne chiede una seconda: ci si aggancia a
 * quella chiamata per annunciare gli stati, e al broker si chiede solo di
 * tenere viva la sottoscrizione agli eventi, che e' quella che fa muovere le
 * tessere. Prima il broker chiedeva un'altra istantanea intera con dodici
 * secondi di tempo, e sul telefono scadeva: niente annuncio, niente eventi,
 * la Home ferma sui numeri dell'avvio — «sezione aperta ma i dati non si
 * caricano». Senza guscio (le prove in Node) l'istantanea la chiede lui. */
function startBroker() {
  if (state.brokerStarted) return;
  state.brokerStarted = true;
  const delGuscio = typeof root.cdBootStatiArrivati === "function";
  broker.keepStateFeedAlive({
    snapshot: !delGuscio,
    onReady: () => {
      if (!delGuscio) annunciaGliStati();
    },
    onError: (error) => {
      state.lastError = clean(error?.message || error);
    },
  });
  if (!delGuscio) return;
  if (lexicalGlobal("_cdStatiArrivati") === true) annunciaGliStati();
  wrapFunction("cdBootStatiArrivati", "__dmStatiDelGuscio", annunciaGliStati);
  vegliaSugliStati();
}

/* La veglia sugli stati.
 *
 * «Lampadario Cucina è accesa e me la dà spenta, e i comandi sono lenti»:
 * nelle Luci «0 accese su 16». A ogni collegamento il guscio chiede
 * `get_states` una volta sola, e intanto tiene gli stati di prima; se quella
 * risposta — un megabyte e mezzo, tornando dal background, magari da fuori
 * casa — si perde, nessuno la richiede: le luci restano com'erano prima e si
 * muovono solo quelle che cambiano dopo. Il pallino resta verde.
 *
 * Adesso, collegati da [ATTESA_DEGLI_STATI_MS] senza che gli stati siano
 * arrivati, si richiedono; dopo [TENTATIVI_DEGLI_STATI] tentativi a vuoto si
 * chiude la presa, e il guscio la riapre da capo come sa fare. */
export const ATTESA_DEGLI_STATI_MS = 15_000;
export const TENTATIVI_DEGLI_STATI = 3;

export function cosaFareSugliStati({ connesso, arrivati, tentativi }) {
  if (!connesso || arrivati) return "niente";
  return tentativi < TENTATIVI_DEGLI_STATI ? "richiedi" : "riapri";
}

function vegliaSugliStati() {
  const punto = doc?.getElementById?.("live-dot");
  if (!punto || typeof root.MutationObserver !== "function" || state.vegliaSugliStati) return;
  state.vegliaSugliStati = true;
  let collegatoAlle = Date.now();
  let tentativi = 0;
  let timer = 0;
  const controlla = () => {
    timer = 0;
    const fare = cosaFareSugliStati({
      connesso: punto.classList.contains("connected"),
      arrivati: (state.statiArrivatiAlle || 0) >= collegatoAlle,
      tentativi,
    });
    if (fare === "niente") return;
    try {
      if (fare === "riapri") {
        tentativi = 0;
        root.eval?.("typeof ws !== 'undefined' && ws && ws.close()");
        return;
      }
      tentativi += 1;
      root.eval?.(
        "typeof ws !== 'undefined' && ws && ws.readyState === 1 && ws.send(JSON.stringify({ id: msgId++, type: 'get_states' }))",
      );
    } catch (_error) {}
    timer = root.setTimeout?.(controlla, ATTESA_DEGLI_STATI_MS);
  };
  const daCapo = () => {
    collegatoAlle = Date.now();
    tentativi = 0;
    root.clearTimeout?.(timer);
    timer = root.setTimeout?.(controlla, ATTESA_DEGLI_STATI_MS);
  };
  let era = punto.classList.contains("connected");
  /* Gia' collegati e gli stati non ancora arrivati: si veglia da adesso. */
  if (era && lexicalGlobal("_cdStatiArrivati") !== true) daCapo();
  new root.MutationObserver(() => {
    const ora = punto.classList.contains("connected");
    if (ora && !era) daCapo();
    era = ora;
  }).observe(punto, { attributes: true, attributeFilter: ["class"] });
}

export function installEnergySection() {
  if (!doc) return;
  sanitizeHostedCredentials();
  installStyles();
  installWrappers();
  bindEvents();
  subscribeStore();
  installObserver();
  installEnergyEditorContracts();
  startBroker();
  if (hasConfiguredEnergy()) {
    if (state.bundle) applyAtomicEnergyBundle(state.bundle);
    else scheduleEnergyRefresh(true);
  } else {
    state.ready = true;
  }
}

if (doc?.readyState === "loading")
  doc.addEventListener("DOMContentLoaded", installEnergySection, { once: true });
else senzaCadere(installEnergySection);
