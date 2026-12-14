import {
  ENERGY_SLOT_MAP,
  NON_SI_COLLEGA,
  POWER_PAIRS,
  SECTION_KEYS,
  SIGNED_GROUPS,
  SIGNED_MEASURES,
  adoptEnergySlots,
  applicaIlVersoDellaBatteria,
  applySignedSources,
  capacitaChieste,
  capacitaDellaTelecamera,
  chiediLeCapacita,
  direttaInArrivo,
  fermaIlNegoziatoDelPopup,
  isStructurallyHostedDashboard,
  migrateState,
  modoDelLettore,
  normalizeSection,
  projectEnergySlots,
  readLegacyState,
  signedSource,
  spentoAMano,
  stradaScelta,
  strategieDellaTelecamera,
  vaDiretta
} from "./chunk-JXNIF2AQ.js";
import {
  IMPIANTO_SCELTO_KEY,
  SCHEMA_VERSION,
  allStates,
  applianceVisualKey,
  clean,
  cloneValue,
  doc,
  esc,
  getDeviceDisplayName,
  getDeviceVisual,
  installStyle,
  normalizeDevice,
  pick,
  plantModel,
  readJson,
  root,
  runtimeMetrics,
  t,
  writeJsonIfChanged
} from "./chunk-23PCENTW.js";

// src/core/appliance-program.js
var clean2 = (value) => String(value ?? "").trim();
var lower = (value) => clean2(value).toLowerCase();
var nudo = (value) => lower(value).replace(/[\s_\-.]+/g, "");
var FASI_DEL_CICLO = Object.freeze([
  { chiave: "washing", it: "Lavaggio", en: "Washing", glifo: "🌀" },
  { chiave: "wash", it: "Lavaggio", en: "Washing", glifo: "🌀" },
  { chiave: "mainwash", it: "Lavaggio", en: "Washing", glifo: "🌀" },
  { chiave: "prewash", it: "Prelavaggio", en: "Pre-wash", glifo: "🫧" },
  { chiave: "soak", it: "Ammollo", en: "Soak", glifo: "🫧" },
  { chiave: "rinse", it: "Risciacquo", en: "Rinse", glifo: "💧" },
  { chiave: "rinsing", it: "Risciacquo", en: "Rinse", glifo: "💧" },
  { chiave: "spin", it: "Centrifuga", en: "Spin", glifo: "💫" },
  { chiave: "spinning", it: "Centrifuga", en: "Spin", glifo: "💫" },
  { chiave: "drainspin", it: "Scarico e centrifuga", en: "Drain and spin", glifo: "💫" },
  { chiave: "drying", it: "Asciugatura", en: "Drying", glifo: "☀️" },
  { chiave: "dry", it: "Asciugatura", en: "Drying", glifo: "☀️" },
  { chiave: "tumbling", it: "Antipiega", en: "Tumbling", glifo: "🔄" },
  { chiave: "refresh", it: "Rinfresco", en: "Refresh", glifo: "🌬️" },
  { chiave: "steam", it: "Vapore", en: "Steam", glifo: "♨️" },
  { chiave: "weighting", it: "Pesatura", en: "Weighing", glifo: "⚖️" },
  { chiave: "weightsensing", it: "Pesatura", en: "Weighing", glifo: "⚖️" },
  { chiave: "sensing", it: "Rilevamento", en: "Sensing", glifo: "⚖️" },
  { chiave: "heating", it: "Riscaldamento", en: "Heating", glifo: "🔥" },
  { chiave: "preheating", it: "Preriscaldamento", en: "Preheating", glifo: "🔥" },
  { chiave: "preheat", it: "Preriscaldamento", en: "Preheating", glifo: "🔥" },
  { chiave: "cooking", it: "Cottura", en: "Cooking", glifo: "🔥" },
  { chiave: "baking", it: "Cottura", en: "Cooking", glifo: "🔥" },
  { chiave: "cooling", it: "Raffreddamento", en: "Cooling", glifo: "❄️" },
  { chiave: "defrosting", it: "Scongelamento", en: "Defrosting", glifo: "❄️" },
  { chiave: "cleaning", it: "Pulizia", en: "Cleaning", glifo: "🧽" },
  { chiave: "autoclean", it: "Autopulizia", en: "Self-clean", glifo: "🧽" },
  /* Lo stato macchina, per chi non ha un sensore di fase a parte. */
  { chiave: "running", it: "In funzione", en: "Running", glifo: "🌀" },
  { chiave: "run", it: "In funzione", en: "Running", glifo: "🌀" },
  { chiave: "inuse", it: "In funzione", en: "Running", glifo: "🌀" },
  { chiave: "ending", it: "Sta finendo", en: "Ending", glifo: "🏁" },
  { chiave: "aborting", it: "Annullamento", en: "Aborting", glifo: "✋" },
  { chiave: "pause", it: "In pausa", en: "Paused", glifo: "⏸️" },
  { chiave: "paused", it: "In pausa", en: "Paused", glifo: "⏸️" },
  { chiave: "rinsehold", it: "Fermo in acqua", en: "Rinse hold", glifo: "⏸️" },
  { chiave: "scheduled", it: "Programmata", en: "Scheduled", glifo: "⏰" },
  { chiave: "programmed", it: "Programmata", en: "Scheduled", glifo: "⏰" },
  { chiave: "delayedstart", it: "Avvio ritardato", en: "Delayed start", glifo: "⏰" },
  { chiave: "waitingtostart", it: "In attesa di partire", en: "Waiting to start", glifo: "⏰" },
  { chiave: "dooropen", it: "Oblò aperto", en: "Door open", glifo: "🚪" },
  { chiave: "error", it: "Errore", en: "Error", glifo: "⚠️" },
  { chiave: "ready", it: "Pronta", en: "Ready", glifo: "✓" },
  { chiave: "readytostart", it: "Pronta", en: "Ready", glifo: "✓" },
  { chiave: "end", it: "Finita", en: "Finished", glifo: "✓" },
  { chiave: "ended", it: "Finita", en: "Finished", glifo: "✓" },
  { chiave: "finished", it: "Finita", en: "Finished", glifo: "✓" },
  { chiave: "programended", it: "Finita", en: "Finished", glifo: "✓" },
  { chiave: "off", it: "Spenta", en: "Switched off", glifo: "○" },
  { chiave: "standby", it: "Ferma", en: "Idle", glifo: "○" },
  { chiave: "idle", it: "Ferma", en: "Idle", glifo: "○" }
]);
var PER_CHIAVE = new Map(FASI_DEL_CICLO.map((riga) => [riga.chiave, riga]));
var MUTI = /* @__PURE__ */ new Set([
  "",
  "unknown",
  "unavailable",
  "none",
  "null",
  "noprogram",
  "nostate",
  "notconnected",
  "nosteam",
  "nan"
]);
var muto = (value) => MUTI.has(nudo(value));
var INDIRIZZO = /^[A-Za-z0-9]+(?:\.[A-Za-z0-9]+){2,}$/;
function ultimoPezzo(valore) {
  const detto = String(valore ?? "").trim();
  if (!INDIRIZZO.test(detto)) return "";
  return detto.slice(detto.lastIndexOf(".") + 1);
}
function inParole(value) {
  const grezzo = ultimoPezzo(value) || clean2(value);
  if (!grezzo) return "";
  if (/[A-Z ]/.test(grezzo) && !grezzo.includes("_")) return grezzo;
  const senzaPrefisso = grezzo.replace(/^(iot_wash_|iot_|wash_|program_)/i, "");
  const parole = senzaPrefisso.replaceAll(/[_\-.]+/g, " ").trim();
  return parole ? parole.charAt(0).toUpperCase() + parole.slice(1) : grezzo;
}
function faseInParole(value, locale = "it") {
  if (muto(value)) return null;
  const detto = ultimoPezzo(value) || value;
  if (muto(detto)) return null;
  const riga = PER_CHIAVE.get(nudo(detto));
  if (riga)
    return { chiave: riga.chiave, label: pick(riga.it, riga.en, locale), glifo: riga.glifo };
  return { chiave: nudo(detto), label: inParole(detto), glifo: "•" };
}
function entitaDiCasa(device = {}) {
  const viste = /* @__PURE__ */ new Set();
  const elenco = [];
  const aggiungi = (voce) => {
    const id = clean2(typeof voce === "string" ? voce : voce?.entity || voce?.entity_id);
    if (!id || !id.includes(".") || viste.has(id)) return;
    viste.add(id);
    elenco.push(id);
  };
  for (const voce of device?.device_entities || []) aggiungi(voce);
  for (const voce of device?.entities || []) aggiungi(voce);
  aggiungi(device?.state_entity);
  return elenco;
}
function indizi(id, states) {
  const coda = lower(id).split(".").slice(1).join(" ");
  const nome = lower(states?.[id]?.attributes?.friendly_name);
  return ` ${`${coda} ${nome}`.replaceAll(/[_\-.]+/g, " ")} `;
}
var numero = (states, id) => {
  const grezzo = clean2(states?.[id]?.state).replace(",", ".");
  const valore = Number.parseFloat(grezzo);
  return Number.isFinite(valore) && /^-?\d+(\.\d+)?$/.test(grezzo) ? valore : null;
};
var CERCATORI = Object.freeze({
  fase: {
    /* `job` e' come SmartThings chiama la fase: `sensor.lavatrice_job_state`
     * dice «rinse» mentre `machine_state` dice soltanto «run». Senza questa
     * parola la card di un elettrodomestico Samsung ripeteva lo stato macchina
     * al posto della fase, e la fase — l'unica cosa che uno guarda sull'oblo' —
     * non si vedeva (#20). */
    serve: (clues) => /\b(fase|phase|job)\b/.test(clues),
    escludi: (clues) => /\b(rimanente|remaining|durata|duration)\b/.test(clues)
  },
  programma: {
    serve: (clues) => /\b(programma|program|programme|ciclo|cycle|modalita|mode)\b/.test(clues),
    escludi: (clues) => /\b(fase|phase|rimanente|remaining|durata|duration|progress|avanzamento|energia|energy|tempo|time)\b/.test(
      clues
    )
  },
  temperatura: {
    serve: (clues) => /\b(temperatura|temperature|temp)\b/.test(clues),
    escludi: (clues) => /\b(ambiente|ambient|esterna|external|target|obiettivo)\b/.test(clues),
    numerico: true
  },
  centrifuga: {
    serve: (clues) => /\b(centrifuga|spin|giri|rpm)\b/.test(clues),
    escludi: (clues) => /\b(livello|level)\b/.test(clues),
    numerico: true
  }
});
function cerca(chiave, ids, states, considerate = null) {
  const cercatore = CERCATORI[chiave];
  const buoni = ids.filter((id) => {
    const clues = indizi(id, states);
    return cercatore.serve(clues) && !cercatore.escludi?.(clues);
  });
  if (considerate) {
    for (const id of buoni) if (id.startsWith("sensor.")) considerate.push(id);
  }
  const ordinati = [
    ...buoni.filter((id) => id.startsWith("sensor.")),
    ...buoni.filter((id) => !id.startsWith("sensor."))
  ];
  for (const id of ordinati) {
    if (cercatore.numerico) {
      const valore = numero(states, id);
      if (valore != null)
        return {
          entity: id,
          valore,
          unita: clean2(states?.[id]?.attributes?.unit_of_measurement)
        };
      continue;
    }
    const grezzo = clean2(states?.[id]?.state);
    if (!muto(grezzo)) return { entity: id, valore: grezzo, unita: "" };
  }
  return null;
}
function programFacts(device = {}, states = {}, { locale = "it", mode = "" } = {}) {
  const ids = entitaDiCasa(device);
  if (!ids.length) return { phase: null, chips: [] };
  const considerate = [];
  const guarda = (chiave) => {
    const trovato = cerca(chiave, ids, states, considerate);
    return trovato;
  };
  const fase = guarda("fase");
  const stato = clean2(states?.[clean2(device?.state_entity)]?.state);
  const parola = fase ? faseInParole(fase.valore, locale) : null;
  const grezza = parola || faseInParole(stato, locale);
  const phase = grezza ? { ...grezza, entity: fase?.entity || clean2(device?.state_entity) } : null;
  const chips = [];
  const gradi = guarda("temperatura");
  if (gradi) {
    const unita = gradi.unita || "°C";
    chips.push({
      key: "temperatura",
      entity: gradi.entity,
      glifo: "🌡️",
      /* Zero gradi su una lavatrice non e' un termometro rotto: e' il
       * lavaggio a freddo, e cosi' c'e' scritto sulla manopola. */
      label: gradi.valore === 0 ? pick("Freddo", "Cold", locale) : `${gradi.valore} ${unita}`
    });
  }
  const giri = guarda("centrifuga");
  if (giri && giri.valore > 0)
    chips.push({
      key: "centrifuga",
      entity: giri.entity,
      glifo: "💫",
      label: `${giri.valore} ${giri.unita || "rpm"}`
    });
  const programma = guarda("programma");
  if (programma)
    chips.push({
      key: "programma",
      entity: programma.entity,
      glifo: "📋",
      label: inParole(programma.valore)
    });
  return {
    phase: mode === "running" || mode === "standby" ? phase : null,
    chips,
    considerate
  };
}

// src/core/quando-e-partito.js
var ORE_DI_STORIA = 24;
var PAUSA_DENTRO_UN_CICLO_MS = 20 * 60 * 1e3;
var numero2 = (valore) => {
  if (valore === "" || valore == null) return null;
  const n = Number(valore);
  return Number.isFinite(n) ? n : null;
};
function finestraDellAvvio(adesso, ore = ORE_DI_STORIA) {
  const a = Number(adesso);
  return { da: a - ore * 36e5, a };
}
function domandaDellAvvio(entity, adesso, ore = ORE_DI_STORIA) {
  const { da, a } = finestraDellAvvio(adesso, ore);
  return {
    type: "history/history_during_period",
    start_time: new Date(da).toISOString(),
    end_time: new Date(a).toISOString(),
    entity_ids: [String(entity)],
    /* Lo stato al bordo serve: senza, una macchina partita prima della
     * finestra non avrebbe nessuna riga accesa e sembrerebbe ferma. */
    include_start_time_state: true,
    /* Tutti i cambi, non solo quelli «significativi»: su un sensore di
     * potenza il significativo salta proprio i passaggi da e verso lo zero,
     * che sono gli unici che qui contano. */
    significant_changes_only: false,
    minimal_response: true,
    no_attributes: true
  };
}
function righeDellaStoria(risposta, entity) {
  const elenco = Array.isArray(risposta?.[entity]) ? risposta[entity] : Array.isArray(risposta) ? risposta.flat() : [];
  return elenco.map((voce) => {
    const stato = String(voce?.s ?? voce?.state ?? "");
    const secondi = numero2(voce?.lu ?? voce?.last_updated_ts ?? voce?.last_changed_ts);
    const quando = secondi != null ? secondi * 1e3 : Date.parse(voce?.last_changed ?? voce?.last_updated ?? "");
    return Number.isFinite(quando) ? { stato, quando } : null;
  }).filter(Boolean);
}
function avvioDallaStoria(righe, { inFunzione, adesso, da = -Infinity, pausaMs = PAUSA_DENTRO_UN_CICLO_MS }) {
  const ordinate = (Array.isArray(righe) ? righe : []).filter((riga) => Number.isFinite(riga?.quando) && riga.quando <= adesso).sort((a, b) => a.quando - b.quando);
  if (!ordinate.length) return null;
  const fineDi = (i2) => i2 + 1 < ordinate.length ? ordinate[i2 + 1].quando : adesso;
  let i = ordinate.length - 1;
  if (!inFunzione(ordinate[i].stato)) return null;
  let avvio = ordinate[i].quando;
  for (i -= 1; i >= 0; i -= 1) {
    const riga = ordinate[i];
    if (inFunzione(riga.stato)) {
      avvio = riga.quando;
      continue;
    }
    if (fineDi(i) - riga.quando <= pausaMs) continue;
    break;
  }
  return { quando: avvio, certo: avvio > da };
}
function dalleParole(letturaDelloStato2) {
  return (stato) => letturaDelloStato2(stato) === "running";
}
function dallInterruttore() {
  return (stato) => String(stato ?? "").trim().toLowerCase() === "on";
}
function daiWatt(soglia, fattore = 1) {
  return (stato) => {
    const watt = numero2(stato);
    return watt != null && watt * fattore >= soglia;
  };
}

// src/core/il-ciclo-di-un-elettrodomestico.js
var MINUTO = 60 * 1e3;
var SOGLIA_IN_FUNZIONE_DI_SERIE = 5;
var SOGLIA_STANDBY_DI_SERIE = 1;
var VALORI_CONSIGLIATI = Object.freeze({
  lavatrice: Object.freeze({ inFunzione: 10, standby: 2, ritardo: 20 }),
  lavastoviglie: Object.freeze({ inFunzione: 10, standby: 2, ritardo: 30 }),
  asciugatrice: Object.freeze({ inFunzione: 10, standby: 2, ritardo: 15 }),
  lavasciuga: Object.freeze({ inFunzione: 10, standby: 2, ritardo: 30 })
});
var SOGLIA_IN_FUNZIONE_MINIMA = 1;
var pulito = (valore) => String(valore ?? "").trim();
function scritto(valore) {
  if (valore === null || valore === void 0 || pulito(valore) === "") return null;
  const n = Number(String(valore).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
var LAVASCIUGA = /lava[\s_-]*sciuga|washer[\s_-]*dryer/i;
function tipoACiclo(device = {}) {
  const parole = [device?.visual_key, device?.device_type, device?.type, device?.icon, device?.name].map(pulito).join(" ");
  if (LAVASCIUGA.test(parole)) return "lavasciuga";
  let chiave = "";
  try {
    chiave = applianceVisualKey(device || {});
  } catch (_errore) {
    chiave = "";
  }
  return VALORI_CONSIGLIATI[chiave] ? chiave : "";
}
function valoriConsigliati(tipo) {
  return VALORI_CONSIGLIATI[pulito(tipo)] || null;
}
function regoleDelLavoro(device = {}) {
  const consigliati = valoriConsigliati(tipoACiclo(device));
  const inFunzione = scritto(device?.threshold_run) ?? scritto(device?.metadata?.threshold_run) ?? consigliati?.inFunzione ?? SOGLIA_IN_FUNZIONE_DI_SERIE;
  const standby = scritto(device?.threshold_standby) ?? scritto(device?.metadata?.threshold_standby) ?? consigliati?.standby ?? SOGLIA_STANDBY_DI_SERIE;
  const ritardo = Math.max(0, scritto(device?.off_delay_minutes) ?? consigliati?.ritardo ?? 0);
  return { inFunzione, standby, ritardo, tipo: consigliati ? tipoACiclo(device) : "" };
}
function trattenutaInMinuti(device = {}, { daiWatt: daiWatt2 = true } = {}) {
  const { ritardo, tipo } = regoleDelLavoro(device);
  if (tipo && daiWatt2) return Math.max(ritardo, PAUSA_DENTRO_UN_CICLO_MS / MINUTO);
  return ritardo;
}
function pausaDentroUnCiclo(device = {}) {
  const { ritardo } = regoleDelLavoro(device);
  return Math.max(PAUSA_DENTRO_UN_CICLO_MS, ritardo * MINUTO);
}
function problemiDelCiclo(tipo, valori = {}) {
  const consigliati = valoriConsigliati(tipo);
  if (!consigliati) return [];
  const problemi = [];
  const ritardo = scritto(valori.off_delay_minutes);
  if (ritardo !== null && ritardo < consigliati.ritardo) problemi.push("ritardo");
  const inFunzione = scritto(valori.threshold_run);
  if (inFunzione !== null && inFunzione < SOGLIA_IN_FUNZIONE_MINIMA) problemi.push("inFunzione");
  const standby = scritto(valori.threshold_standby);
  const sogliaVera = inFunzione ?? consigliati.inFunzione;
  if (standby !== null && standby >= sogliaVera) problemi.push("standby");
  return problemi;
}

// src/core/appliance-view-model.js
var clean3 = (value) => String(value || "").trim();
var entityId = (entry) => clean3(typeof entry === "string" ? entry : entry?.entity || entry?.entity_id);
var explicitCandidates = (device, keys) => keys.map((key) => device?.[key]).map(entityId).filter(Boolean);
var candidates = (device, keys) => [...explicitCandidates(device, keys), ...device?.entities || []].map(entityId).filter(Boolean);
var numeric = (states, entity) => {
  const value = Number(states?.[entity]?.state);
  return Number.isFinite(value) ? value : null;
};
var unit = (states, entity) => clean3(states?.[entity]?.attributes?.unit_of_measurement).toLowerCase();
var isCumulativeEnergy = (states, entity) => {
  const id = clean3(entity);
  if (!id) return false;
  const attributes = states?.[id]?.attributes || {};
  const stateClass = clean3(attributes.state_class).toLowerCase();
  if (stateClass === "total" || stateClass === "total_increasing") return true;
  return /(?:^|[._-])(total|totale|lifetime|meter|contatore)(?:[._-]|$)/i.test(id);
};
var runHolds = /* @__PURE__ */ new Map();
var scadenzaAscoltatori = /* @__PURE__ */ new Set();
var scadenzaTimer = 0;
var scadenzaAt = 0;
function onRunHoldExpiry(callback) {
  if (typeof callback !== "function") return () => {
  };
  scadenzaAscoltatori.add(callback);
  return () => scadenzaAscoltatori.delete(callback);
}
function pianificaScadenza(quando, now) {
  if (typeof globalThis.setTimeout !== "function") return;
  if (scadenzaTimer && scadenzaAt <= quando) return;
  if (scadenzaTimer) globalThis.clearTimeout?.(scadenzaTimer);
  scadenzaAt = quando;
  scadenzaTimer = globalThis.setTimeout(
    () => {
      scadenzaTimer = 0;
      scadenzaAt = 0;
      for (const ascoltatore of scadenzaAscoltatori) {
        try {
          ascoltatore();
        } catch (_error) {
        }
      }
    },
    // Un pelo dopo la scadenza: al risveglio il confronto dev'essere gia'
    // passato, altrimenti si ripianifica per lo stesso istante all'infinito.
    Math.max(0, quando - now) + 250
  );
}
function applyRunHold({ key, mode, delayMinutes, explicitOff, now, holds }) {
  if (!key) return { mode, trattenuto: false, lavoratoIl: null };
  if (mode === "running") {
    holds.set(key, now);
    return { mode, trattenuto: false, lavoratoIl: now };
  }
  if (mode === "unavailable") return { mode, trattenuto: false, lavoratoIl: null };
  const lastRun = holds.get(key);
  if (lastRun == null) return { mode, trattenuto: false, lavoratoIl: null };
  if (explicitOff || !(delayMinutes > 0) || now - lastRun > delayMinutes * 6e4) {
    holds.delete(key);
    return { mode, trattenuto: false, lavoratoIl: lastRun };
  }
  pianificaScadenza(lastRun + delayMinutes * 6e4, now);
  return { mode: "running", trattenuto: true, lavoratoIl: lastRun };
}
var senzaSeparatori = (value) => String(value ?? "").toLowerCase().replace(/[\s_\-.]+/g, "");
var PAROLE_CHE_LAVORANO = Object.freeze([
  // Il modo macchina, come lo dicono le integrazioni.
  "running",
  "run",
  "inuse",
  "active",
  "started",
  "start",
  "inprogress",
  "operating",
  "working",
  "aborting",
  "cancelling",
  /* hOn scrive `ending` negli ultimi minuti, prima di tornare `ready`. Il
   * ciclo non e' finito: l'oblo' e' ancora chiuso e il bucato e' dentro.
   * Meglio dire IN FUNZIONE un minuto di troppo che dire finito un minuto
   * troppo presto a chi sta aspettando per stendere. */
  "ending",
  // Le fasi di un ciclo: lavaggio, risciacquo, centrifuga, asciugatura.
  "washing",
  "wash",
  "mainwash",
  "prewash",
  "rinse",
  "rinsing",
  "spin",
  "spinning",
  "spinrinse",
  "drying",
  "dry",
  "tumbling",
  "tumble",
  "steam",
  "soak",
  "soaking",
  "airwash",
  "refresh",
  "weighting",
  "weightsensing",
  "sensing",
  "detecting",
  // Quelle che scaldano o raffreddano: forno, lavastoviglie, pompa di calore.
  "heating",
  "heat",
  "preheat",
  "preheating",
  "cooking",
  "baking",
  "roasting",
  "grilling",
  "boiling",
  "cooling",
  "cool",
  "freezing",
  "defrosting",
  // Le due che c'erano gia', di altri due mondi: il lettore e l'aspirapolvere.
  "playing",
  "cleaning",
  "opening",
  "open",
  // In italiano, per chi rinomina gli stati o usa un template.
  "infunzione",
  "incorso",
  "avviato",
  "attivo",
  "funzionamento",
  "lavaggio",
  "prelavaggio",
  "risciacquo",
  "centrifuga",
  "asciugatura",
  "ammollo",
  "riscaldamento",
  "cottura",
  "raffreddamento",
  "inlavaggio"
]);
var PAROLE_CHE_ASPETTANO = Object.freeze([
  /* «Standby» dice esattamente STANDBY: la macchina e' accesa e non sta
   * lavorando. Stava fra le parole ferme, e una lavastoviglie che lo dichiara
   * usciva SPENTA. */
  "standby",
  "pause",
  "paused",
  "pausing",
  "hold",
  "onhold",
  "rinsehold",
  "suspended",
  "scheduled",
  "programmed",
  "delayedstart",
  "delayed",
  "waitingtostart",
  "waiting",
  "queued",
  /* Un guasto non e' uno spegnimento. Dire SPENTO a una macchina in errore
   * nasconde il guasto; STANDBY la lascia in vista, e la parola vera si
   * legge nel dettaglio. */
  "error",
  "errore",
  "guasto",
  "dooropen",
  "doorisopen",
  /* Home Connect: la macchina e' accesa e chiede qualcosa — lo sportello, il
   * brillantante, l'acqua. Spento sarebbe una bugia. */
  "actionrequired",
  "setprogram",
  "selected",
  "inpausa",
  "pausa",
  "sospeso",
  "programmato",
  "avvioritardato",
  "inattesa",
  "attesa",
  "portaaperta",
  "differita"
]);
var PAROLE_CHE_STANNO_FERME = Object.freeze([
  "off",
  "poweroff",
  "poweredoff",
  "poweroffed",
  "closed",
  "stopped",
  "stop",
  "idle",
  "ready",
  "readytostart",
  "inactive",
  "initial",
  "sleep",
  "none",
  "nostate",
  "notconnected",
  "disconnected",
  "end",
  "ended",
  "finish",
  "finished",
  "complete",
  "completed",
  "done",
  "programended",
  "endprogrammed",
  "programmeended",
  "drycomplete",
  "abort",
  "aborted",
  "spento",
  "fermo",
  "pronta",
  "pronto",
  "inattivo",
  "finito",
  "terminato",
  "completato",
  "fine",
  "concluso",
  "scollegato"
]);
var insieme = (parole) => new Set(parole.map(senzaSeparatori));
var LAVORANO = insieme(PAROLE_CHE_LAVORANO);
var ASPETTANO = insieme(PAROLE_CHE_ASPETTANO);
var FERME = insieme(PAROLE_CHE_STANNO_FERME);
function letturaDelloStato(value) {
  for (const detto of [value, ultimoPezzo(value)]) {
    const parola = senzaSeparatori(detto);
    if (!parola) continue;
    if (LAVORANO.has(parola)) return "running";
    if (ASPETTANO.has(parola)) return "standby";
    if (FERME.has(parola)) return "off";
  }
  return "";
}
function laRegolaDelLavora({
  stateEntity = "",
  activityBinary = false,
  dettoDalloStato = "",
  powerEntity = "",
  soglia = 5,
  fattore = 1
} = {}) {
  if (activityBinary && stateEntity) return Object.freeze({ entita: stateEntity, come: "acceso" });
  if (stateEntity && dettoDalloStato && !/^media_player\./.test(stateEntity))
    return Object.freeze({ entita: stateEntity, come: "parole" });
  if (powerEntity) return Object.freeze({ entita: powerEntity, come: "watt", soglia, fattore });
  return null;
}
function inferSemanticStateEntity(device = {}, states = {}) {
  const entries = (device?.entities || []).map(entityId).filter(Boolean);
  const semanticSensor = entries.find((id) => {
    if (!/^(sensor|binary_sensor)\./.test(id)) return false;
    if (!/(?:^|[._-])(state|status|phase|fase)(?:[._-]|$)/i.test(id)) return false;
    return Boolean(letturaDelloStato(states?.[id]?.state));
  });
  if (semanticSensor) return semanticSensor;
  return entries.find(
    (id) => /^binary_sensor\./.test(id) && /(?:^|[._-])(running|active|activity|operating|working)(?:[._-]|$)/i.test(id) && ["on", "off"].includes(clean3(states?.[id]?.state).toLowerCase())
  ) || "";
}
function createApplianceViewModel(device = {}, states = {}, rooms = [], locale = "it", options = {}) {
  const powerEntity = candidates(device, ["power_entity", "power", "power_sensor"]).find(
    (id) => /^(w|kw|mw|watt|watts)$/.test(unit(states, id).replaceAll(" ", ""))
  ) || "";
  const controlEntity = candidates(device, ["control_entity", "switch_entity", "switch", "light", "fan"]).find(
    (id) => /^(switch|light|input_boolean|fan|media_player)\./.test(id)
  ) || "";
  const stateEntity = explicitCandidates(device, ["state_entity", "status_entity"]).find(
    (id) => Boolean(states?.[id])
  ) || inferSemanticStateEntity(device, states);
  const inferredEnergy = candidates(device, [
    "total_energy_entity",
    "energy_entity",
    "monthly_energy_entity",
    "daily_energy_entity"
  ]).find((id) => /^(wh|kwh|mwh)$/.test(unit(states, id))) || "";
  const historyEntity = [
    device.history_entity,
    device.total_energy_entity,
    device.report_entity,
    device.energy_entity,
    inferredEnergy
  ].map(entityId).find((id) => isCumulativeEnergy(states, id)) || "";
  const rawPower = numeric(states, powerEntity);
  const fattoreDeiWatt = unit(states, powerEntity) === "kw" ? 1e3 : unit(states, powerEntity) === "mw" ? 1e6 : 1;
  const watts = rawPower == null ? null : rawPower * fattoreDeiWatt;
  const controlState = clean3(states?.[controlEntity]?.state).toLowerCase();
  const configuredState = clean3(states?.[stateEntity]?.state).toLowerCase();
  const unavailable = [powerEntity, controlEntity, stateEntity].filter(Boolean).some((id) => ["unknown", "unavailable"].includes(clean3(states?.[id]?.state).toLowerCase()));
  const regole = regoleDelLavoro(device);
  const run = regole.inFunzione;
  const standby = regole.standby;
  const activityBinary = /^binary_sensor\./.test(stateEntity) && /(?:^|[._-])(running|active|activity|operating|working)(?:[._-]|$)/i.test(stateEntity);
  const dettoDalloStato = !stateEntity ? "" : /^media_player\./.test(stateEntity) ? modoDelLettore(configuredState) : letturaDelloStato(configuredState);
  const dettoDalComando = /^media_player\./.test(controlEntity) ? modoDelLettore(controlState) : "";
  const explicitRunning = dettoDalloStato === "running" || dettoDalComando === "running" || activityBinary && configuredState === "on";
  const explicitWaiting = dettoDalloStato === "standby" || dettoDalComando === "standby";
  const explicitlyOff = Boolean(stateEntity) && (dettoDalloStato === "off" || activityBinary && configuredState === "off");
  const genericOn = configuredState === "on" || controlState === "on";
  const sampledMode = unavailable && watts == null ? "unavailable" : explicitlyOff && !(watts != null && watts >= run) ? "off" : explicitRunning || watts != null && watts >= run ? "running" : (
    /* «Acceso ma fermo» e' una risposta, e senza watt e' l'unica che
     * un ciclo in pausa o con l'avvio ritardato merita. */
    explicitWaiting || genericOn || watts != null && watts >= standby ? "standby" : "off"
  );
  const daiWatt2 = Boolean(powerEntity) && !dettoDalloStato && !activityBinary;
  const trattenuta = applyRunHold({
    key: clean3(device.id) || powerEntity || controlEntity || stateEntity,
    mode: sampledMode,
    delayMinutes: trattenutaInMinuti(device, { daiWatt: daiWatt2 }),
    explicitOff: explicitlyOff || Boolean(controlEntity) && controlState === "off",
    now: Number.isFinite(options.now) ? options.now : Date.now(),
    holds: options.holds instanceof Map ? options.holds : runHolds
  });
  const mode = trattenuta.mode;
  const iniziatoIl = (() => {
    if (mode !== "running" || !activityBinary || configuredState !== "on") return null;
    const quando = Date.parse(states?.[stateEntity]?.last_changed || "");
    return Number.isFinite(quando) ? quando : null;
  })();
  const labels = {
    running: pick("IN FUNZIONE", "RUNNING", locale),
    standby: pick("STANDBY", "STANDBY", locale),
    off: pick("SPENTO", "OFF", locale),
    unavailable: pick("NON DISPONIBILE", "UNAVAILABLE", locale)
  };
  const canControl = Boolean(controlEntity) && device.switch_disabled !== true;
  const controlOn = controlState === "on" || dettoDalComando === "running";
  return Object.freeze({
    id: clean3(device.id),
    device,
    name: getDeviceDisplayName(device, states, locale),
    room: rooms.find((room) => room.id === device.room_id) || null,
    visual: getDeviceVisual(device),
    mode,
    label: labels[mode],
    badge: mode,
    watts,
    /* Da quando, se la casa lo sa dire: lo legge il contatore dei cicli. */
    iniziatoIl,
    /* IN FUNZIONE detto dal ritardo e non dai watt, e l'ultimo istante in cui
     * lavorava davvero: il contatore chiude il ciclo li', non alla fine
     * dell'attesa. */
    trattenuto: trattenuta.trattenuto,
    lavoratoIl: trattenuta.lavoratoIl,
    /* Dove finirebbe il ciclo se non ripartisse piu': l'ultimo lavoro vero
     * piu' il ritardo che chi configura ha SCRITTO — l'asciugatura della sua
     * lavastoviglie e' parte del ciclo — ma non l'attesa in piu' che la card
     * tiene per non spezzare il bucato: quella e' prudenza, non lavaggio. */
    fineProbabile: trattenuta.trattenuto ? trattenuta.lavoratoIl + Math.max(0, scritto(device.off_delay_minutes) ?? 0) * 6e4 : null,
    /* Da quale entita' si legge «sta lavorando», e con quale regola.
     *
     * E' la stessa scala con cui qui sopra si decide IN FUNZIONE, ma scritta
     * come dato invece che come conto: serve a chi quella domanda la fa alla
     * STORIA di quell'entita' invece che al suo stato di adesso (#143) —
     * cioe' a chi va a cercare quando e' partito davvero un ciclo trovato
     * gia' in giro. Se la regola fosse scritta due volte, la storia direbbe
     * un ciclo e la card un altro.
     *
     * I lettori restano fuori: il loro «in funzione» e' una TV accesa, non un
     * programma partito, e di quello un avvio non ha senso. */
    comeSiSaCheLavora: laRegolaDelLavora({
      stateEntity,
      activityBinary,
      dettoDalloStato,
      powerEntity,
      soglia: run,
      fattore: fattoreDeiWatt
    }),
    powerEntity,
    controlEntity,
    stateEntity,
    historyEntity,
    action: Object.freeze({
      visible: canControl,
      entity: controlEntity,
      service: controlOn ? "turn_off" : "turn_on",
      pressed: controlOn,
      label: controlOn ? pick("Spegni", "Turn off", locale) : pick("Accendi", "Turn on", locale)
    }),
    summary: Object.freeze({ mode, label: labels[mode], watts, historyEntity })
  });
}

// src/core/editor-slots.js
var EDITOR_SLOT_SECTIONS = Object.freeze({
  "dm.ev_batteria_auto": "ev",
  "dm.ev_soc": "ev",
  "dm.ev_charge_power": "ev",
  ...Object.fromEntries(Object.values(ENERGY_SLOT_MAP).map((slot) => [slot, "energy"])),
  "dm.server_cpu": "server",
  "dm.server_ram": "server",
  "dm.server_temperature": "server",
  /* Le due che il guscio offre davvero nella scheda MiniPC e che qui
   * mancavano: il disco e la temperatura della CPU col suo nome vero. Senza,
   * finivano nella sezione giusta solo per somiglianza del prefisso. */
  "dm.server_disco": "server",
  "dm.server_temperatura_cpu": "server",
  "dm.boiler_temperatura": "boiler",
  "dm.boiler_potenza": "boiler",
  "dm.security_centrale_allarme": "security",
  "dm.security_camera_principale": "security",
  "dm.home_interruttore_antifurto": "security"
});
var RETIRED_EDITOR_SLOTS = Object.freeze([
  "dm.home_interruttore_antifurto",
  "dm.home_script_apertura_cancello",
  /* Il «Sensore pompa solare»: nessuno lo leggeva in pagina, e accanto al
   * comando e allo stato della pompa era la terza casella uguale — chi
   * configurava ci metteva la stessa entita' tre volte senza sapere perche'. */
  "dm.boiler_sensore_pompa_solare"
]);
var RETIRED = new Set(RETIRED_EDITOR_SLOTS);
var eDiUnAltraSchedaInHome = (slot) => String(slot || "").trim().startsWith("dm.security_");
function staNelModuloDellaHome(riga) {
  const modulo = riga?.closest?.(".ed-acc-body");
  return Boolean(modulo?.querySelector?.('.ed-slot-in[data-ref^="dm.home_meteo"]'));
}
var isRetiredEditorSlot = (slot) => RETIRED.has(String(slot || "").trim());
function sectionForEditorSlot(slot) {
  if (EDITOR_SLOT_SECTIONS[slot]) return EDITOR_SLOT_SECTIONS[slot];
  const family = Object.freeze({
    "dm.ev_": "ev",
    "dm.energy_": "energy",
    "dm.server_": "server",
    "dm.boiler_": "boiler",
    "dm.security_": "security",
    /* Le caselle della lavatrice: programma, fase, tempo rimanente, gli
     * script dei programmi rapidi. Sono la scheda di un elettrodomestico, e
     * finche' questa mappa serviva solo ad accendere una sezione la loro
     * assenza non si vedeva. Adesso che una sezione senza contenuto si spegne
     * anche, la loro assenza vorrebbe dire togliere gli Elettrodomestici a chi
     * la lavatrice l'ha mappata di li'. */
    "dm.lavatrice_": "appliances"
  });
  return Object.entries(family).find(([prefix]) => slot.startsWith(prefix))?.[1] || null;
}

// src/core/dashboard-store.js
function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const entry of Object.values(value)) deepFreeze(entry);
  return value;
}
var VISIBILITY_SECTION = Object.freeze({
  rooms: "temp",
  cameras: "security",
  lights: "home",
  appliances: "appliances",
  loads: "energy",
  climate: "clima",
  ev: "ev",
  energy: "energy",
  energyLoads: "energy",
  entityOverrides: "entityOverrides",
  covers: "tapparelle",
  pool: "piscina",
  irrigation: "irrigazione",
  robots: "robot",
  sockets: "prese"
});
var SEMINE_DA_CONSERVARE = Object.freeze({
  cooling_migrated: ["cooling"]
});
function conservaLeSemineDellaMigrazione(riconciliata, migrata) {
  if (!migrata || typeof migrata !== "object") return riconciliata;
  let fuori = riconciliata && typeof riconciliata === "object" ? riconciliata : {};
  for (const [segno, campi] of Object.entries(SEMINE_DA_CONSERVARE)) {
    if (!migrata.metadata?.[segno]) continue;
    if (fuori.metadata?.[segno]) continue;
    for (const campo of campi)
      if (migrata[campo] !== void 0) fuori = { ...fuori, [campo]: migrata[campo] };
    fuori = { ...fuori, metadata: { ...fuori.metadata || {}, [segno]: migrata.metadata[segno] } };
  }
  return fuori;
}
var configured = (value) => typeof value === "string" ? value.trim().includes(".") : Boolean(value);
var sameValue = (left, right) => JSON.stringify(left) === JSON.stringify(right);
function hasConfiguredData(section, value) {
  if (section === "rooms" && Array.isArray(value))
    return value.some((room) => configured(room?.temp) || configured(room?.hum));
  if (Array.isArray(value))
    return value.some(
      (item) => item?.enabled !== false && (Boolean(String(item?.name || "").trim()) || Object.entries(item || {}).some(
        ([key, entry]) => /entit|entity|entities|profile/.test(key) && (Array.isArray(entry) ? entry.some(configured) : configured(entry))
      ))
    );
  if (!value || typeof value !== "object") return false;
  if (section === "irrigation")
    return (value.zones || []).some((zone) => configured(zone?.entity)) || [value.rainEnt, value.weatherEnt].some(configured);
  if (section === "pool")
    return ["tempEnt", "phEnt", "clEnt", "pumpEnt", "heatEnt", "lightEnt"].some(
      (key) => configured(value[key])
    );
  return Object.entries(value).some(
    ([key, entry]) => key !== "metadata" && (typeof entry === "object" ? hasConfiguredData(section, entry) : /ent|power|energy|soc|camera|alarm/i.test(key) && configured(entry))
  );
}
function legacyLights(value) {
  const entries = Array.isArray(value) ? value : Object.values(value || {});
  const lights = {};
  for (const item of entries) {
    if (!item || typeof item !== "object") continue;
    const entity = String(item.entity || item.entities?.[0] || "").trim();
    if (!entity || !entity.includes(".")) continue;
    lights[entity] = String(item.name || "").trim() || entity;
  }
  return lights;
}
function conLeImmaginiDiPrima(nuovo, prima) {
  if (!Array.isArray(nuovo) || !Array.isArray(prima)) return nuovo;
  const conImmagine = prima.filter(
    (voce) => voce?.immagine || typeof voce?.mostraImmagine === "boolean"
  );
  if (!conImmagine.length) return nuovo;
  return nuovo.map((voce) => {
    if (!voce || typeof voce !== "object") return voce;
    const stessa = conImmagine.find(
      (vecchia) => voce.id && vecchia.id === voce.id || voce.entity && vecchia.entity === voce.entity
    );
    if (!stessa) return voce;
    const fuori = { ...voce };
    if (!fuori.immagine && stessa.immagine) fuori.immagine = stessa.immagine;
    if (typeof fuori.mostraImmagine !== "boolean" && typeof stessa.mostraImmagine === "boolean")
      fuori.mostraImmagine = stessa.mostraImmagine;
    return fuori;
  });
}
var DashboardStore = class {
  constructor({
    storage = globalThis.localStorage,
    sync = async () => {
    },
    onStatus = () => {
    }
  } = {}) {
    this.storage = storage || { getItem: () => null, setItem: () => {
    }, removeItem: () => {
    } };
    this.syncAdapter = sync;
    this.onStatus = onStatus;
    this.listeners = /* @__PURE__ */ new Set();
    this.persistedLegacyDigests = /* @__PURE__ */ new Map();
    this.state = { schema_version: SCHEMA_VERSION, sections: {}, visibility: {} };
    this.revision = 0;
    this.snapshots = /* @__PURE__ */ new Map();
  }
  /* A read-only view of a section, built once per revision.
   *
   * `getSection` hands out a deep copy so nobody can reach into the store by
   * accident, and the sections ask for one constantly — every renderer, several
   * times per pass, a few passes a second. On an idle dashboard that was the
   * single most repeated piece of work in the page, copying the same unchanged
   * lists over and over. This copies once and freezes the result, so the copy
   * can be shared: a caller that means to change something still goes through
   * `getSection` and the setters. */
  peekSection(name) {
    const cached = this.snapshots.get(name);
    if (cached && cached.revision === this.revision) return cached.value;
    const value = deepFreeze(cloneValue(this.state.sections[name] ?? []));
    this.snapshots.set(name, { revision: this.revision, value });
    return value;
  }
  touch() {
    this.revision += 1;
    if (this.snapshots.size) this.snapshots.clear();
  }
  /* Forget the configuration held in memory.
   *
   * The reset clears storage, but this object keeps a complete copy of the
   * plancia in `this.state`, and every legacy write that follows projects that
   * copy straight back onto disk. That is how a reset used to come back with
   * half a configuration — a quick action with nothing behind it, a light with
   * no entity — in the seconds before the dashboard restarted. */
  reset() {
    this.state = { schema_version: SCHEMA_VERSION, sections: {}, visibility: {} };
    this.persistedLegacyDigests.clear();
    return this.state;
  }
  migrate() {
    const saved = this.storage.getItem("dm_dashboard_state");
    const source = saved ? JSON.parse(saved) : readLegacyState(this.storage);
    if (saved && +source.schema_version < 3 && !source.sections?.loads?.length) {
      const legacyLoads = readLegacyState(this.storage).sections.loads;
      source.sections ||= {};
      source.sections.loads = legacyLoads;
    }
    if (+source.schema_version < SCHEMA_VERSION)
      this.storage.setItem(
        `dm_dashboard_backup_v${source.schema_version || 0}`,
        JSON.stringify(source)
      );
    const parse = (key, fallback) => {
      try {
        return JSON.parse(this.storage.getItem(key)) ?? fallback;
      } catch {
        return fallback;
      }
    };
    const result = migrateState(source, {
      entityOverrides: parse("cd_entity_overrides", {}),
      subloads: parse("cd_subloads_extra", {}),
      reportDevices: parse("cd_report_devices", []),
      washerImage: parse("cd_lavatrice_visual", ""),
      batteryDirection: parse("cd_batteria_verso", null)
    });
    this.state = result.state;
    const energiaMigrata = this.state.sections.energy;
    for (const [section, key] of Object.entries(SECTION_KEYS)) {
      if (section === "lights") continue;
      try {
        const raw = this.storage.getItem(key);
        if (raw === null || raw === void 0) continue;
        this.state.sections[section] = conLeImmaginiDiPrima(
          normalizeSection(section, JSON.parse(raw), {
            rooms: this.state.sections.rooms || []
          }),
          this.state.sections[section]
        );
      } catch {
      }
    }
    this.state.sections.energy = conservaLeSemineDellaMigrazione(
      this.state.sections.energy,
      energiaMigrata
    );
    applicaIlVersoDellaBatteria(this.state.sections.energy, parse("cd_batteria_verso", null));
    if (result.changes.length) console.info("[DashboardStore] migration", result.changes);
    this.persist();
    return result;
  }
  getState() {
    return cloneValue(this.state);
  }
  getSection(section) {
    return cloneValue(this.state.sections[section] ?? []);
  }
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  persist() {
    this.touch();
    const legacyKeys = ["cd_sections", ...Object.values(SECTION_KEYS)];
    for (const key of legacyKeys) {
      if (this.canonicalWriteKeys?.has(key)) continue;
      if (!this.persistedLegacyDigests.has(key)) continue;
      const current = this.storage.getItem(key);
      if (current === this.persistedLegacyDigests.get(key)) continue;
      let value;
      try {
        value = JSON.parse(current);
      } catch {
        continue;
      }
      if (key === "cd_sections") {
        if (value && typeof value === "object" && !Array.isArray(value))
          this.state.visibility = { ...value };
        continue;
      }
      const section = Object.entries(SECTION_KEYS).find(
        ([, storageKey]) => storageKey === key
      )?.[0];
      if (section)
        this.state.sections[section] = conLeImmaginiDiPrima(
          normalizeSection(section, value, {
            rooms: this.state.sections.rooms || []
          }),
          this.state.sections[section]
        );
    }
    let impiantoScelto = "";
    try {
      impiantoScelto = String(this.storage.getItem(IMPIANTO_SCELTO_KEY) ?? "").trim();
    } catch (_error) {
      impiantoScelto = "";
    }
    this.state.sections.entityOverrides = projectEnergySlots(
      applySignedSources(plantModel(this.state.sections.energy || {}, impiantoScelto)),
      this.state.sections.entityOverrides || {}
    );
    this.projecting = true;
    this.storage.__dashboardStoreProjecting = (this.storage.__dashboardStoreProjecting || 0) + 1;
    try {
      this.storage.setItem("dm_dashboard_state", JSON.stringify(this.state));
      this.storage.setItem("dm_schema_version", String(SCHEMA_VERSION));
      const writeLegacy = (key, value) => {
        const serialized = JSON.stringify(value);
        this.storage.setItem(key, serialized);
        this.persistedLegacyDigests.set(key, serialized);
      };
      writeLegacy("cd_sections", this.state.visibility);
      for (const [section, key] of Object.entries(SECTION_KEYS)) {
        let value = this.state.sections[section] || [];
        if (section === "lights") value = legacyLights(value);
        writeLegacy(key, value);
      }
    } finally {
      this.storage.__dashboardStoreProjecting--;
      this.projecting = false;
    }
  }
  installLegacyWriteBridge() {
    if (this.storage.__dashboardStoreBridge) return;
    const original = this.storage.setItem.bind(this.storage);
    const store = this;
    this.storage.setItem = function(key, value) {
      const result = original(key, value);
      if (!store.projecting && !store.storage.__dashboardStoreProjecting && !globalThis.__DASHBOARDMODERN_PERSIST_RESTORE__ && (key === "cd_sections" || Object.values(SECTION_KEYS).includes(key)))
        queueMicrotask(() => store.reconcileLegacyWrite(key, value));
      return result;
    };
    this.storage.__dashboardStoreBridge = true;
  }
  reconcileLegacyWrite(key, serialized) {
    let value;
    try {
      value = JSON.parse(serialized);
    } catch {
      return Promise.resolve();
    }
    if (key === "cd_sections") {
      if (sameValue(this.state.visibility, value)) return Promise.resolve(cloneValue(value));
      return this.transact(
        "visibility",
        "legacy-reconcile",
        () => this.state.visibility = { ...value }
      );
    }
    const section = Object.entries(SECTION_KEYS).find(([, storageKey]) => storageKey === key)?.[0];
    if (!section) return Promise.resolve();
    if (section === "entityOverrides") return this.adoptLegacyEntityOverrides(value);
    return this.replaceSection(section, value);
  }
  /* Le mappature a mano che arrivano da fuori passano prima dal modello energia.
   *
   * Chi scrive `cd_entity_overrides` — la procedura guidata alla fine, il
   * rilevamento automatico, gli editor storici del guscio — non sa niente del
   * modello energia: mette tutto li' dentro e se ne va. Se si adotta soltanto
   * la sezione, il `persist` che segue proietta il modello (vuoto) sopra le
   * mappature e cancella ogni `dm.energy_*` appena arrivato. Una casa nuova
   * finiva la procedura guidata con la scheda Energia gia' vuota.
   *
   * Si travasa prima e si adotta dopo, in due gesti distinti perche' ognuno
   * deve possedere la sua chiave mentre scrive. Quando non c'e' niente da
   * travasare — ed e' il caso di ogni scrittura che non riguarda l'energia —
   * `adoptEnergySlots` torna lo stesso oggetto e qui non succede niente. */
  async adoptLegacyEntityOverrides(value) {
    const overrides = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    const corrente = this.state.sections.energy || {};
    const adottato = adoptEnergySlots(corrente, overrides);
    if (adottato !== corrente)
      await this.transact(
        "energy",
        "adopt-legacy-slots",
        () => this.state.sections.energy = adottato
      );
    return this.replaceSection("entityOverrides", value);
  }
  /* Le sezioni su cui la persona si e' espressa di persona.
   *
   * Nella mappa delle visibilita' un `false` puo' voler dire due cose opposte:
   * "non l'ho ancora configurata", che ci scrive la procedura iniziale, oppure
   * "non la voglio vedere", che ci scrive chi preme il pulsante. Questa e'
   * l'unica cosa che le distingue, e senza di essa una sezione nascosta a mano
   * tornava accesa alla prima entita' mappata. */
  manualVisibility() {
    try {
      const raw = this.storage?.getItem?.("cd_sections_manual");
      if (!raw) return {};
      const value = JSON.parse(raw);
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch (_error) {
      return {};
    }
  }
  ensureSectionVisibleForData(section) {
    const manual = this.manualVisibility();
    const shouldShow = (key2) => Boolean(key2) && manual[key2] !== true && this.state.visibility[key2] !== true;
    if (section === "entityOverrides") {
      let changed = false;
      for (const [slot, entity] of Object.entries(this.state.sections.entityOverrides || {})) {
        if (!configured(entity)) continue;
        const mapped = sectionForEditorSlot(slot);
        if (shouldShow(mapped)) {
          this.state.visibility[mapped] = true;
          changed = true;
        }
      }
      return changed;
    }
    const key = VISIBILITY_SECTION[section] || section;
    const value = this.state.sections[section];
    if (hasConfiguredData(section, value) && shouldShow(key)) {
      this.state.visibility[key] = true;
      return true;
    }
    return false;
  }
  async transact(section, operation, mutate) {
    const before = this.getState();
    let visibilityChanged = false;
    this.onStatus({ section, operation, status: "loading" });
    try {
      const detail = mutate();
      visibilityChanged = this.ensureSectionVisibleForData(section);
      this.canonicalWriteKeys = new Set(
        [
          section === "visibility" ? "cd_sections" : SECTION_KEYS[section],
          ...visibilityChanged ? ["cd_sections"] : []
        ].filter(Boolean)
      );
      try {
        this.persist();
      } finally {
        this.canonicalWriteKeys = null;
      }
      const cambiato = visibilityChanged || (section === "visibility" ? !sameValue(before.visibility, this.state.visibility) : !sameValue(before.sections?.[section], this.state.sections?.[section]));
      if (cambiato) {
        try {
          globalThis.dispatchEvent?.(
            new CustomEvent("dashboardmodern:store-user-write", {
              detail: { section, operation }
            })
          );
        } catch (_error) {
        }
      }
      const change = {
        section,
        operation,
        detail: cloneValue(detail),
        visibilityChanged,
        state: this.getState(),
        status: "optimistic"
      };
      this.listeners.forEach((listener) => listener(change));
      await this.syncAdapter(this.getState(), { section, operation, detail });
      const success = { ...change, status: "success", state: this.getState() };
      this.listeners.forEach((listener) => listener(success));
      this.onStatus(success);
      return detail;
    } catch (error) {
      this.state = before;
      this.persist();
      const rollback = {
        section,
        operation,
        status: "rollback",
        error,
        visibilityChanged,
        state: this.getState()
      };
      this.listeners.forEach((listener) => listener(rollback));
      this.onStatus({ ...rollback, status: "error" });
      console.error(`[DashboardStore] ${operation} ${section} failed; rolled back`, error);
      throw error;
    }
  }
  _normalizeItem(section, item, index) {
    if (section === "rooms")
      return normalizeSection("rooms", [item], {
        rooms: this.state.sections.rooms || []
      })[0];
    return normalizeDevice(item, section, {
      rooms: this.state.sections.rooms || [],
      index
    });
  }
  addItem(section, item) {
    return this.transact(section, "add", () => {
      const value = this._normalizeItem(section, item, (this.state.sections[section] || []).length);
      (this.state.sections[section] ||= []).push(value);
      return cloneValue(value);
    });
  }
  updateItem(section, id, patch) {
    const list = this.state.sections[section] || [];
    const index = list.findIndex((item) => item.id === id);
    if (index < 0) return Promise.reject(new Error(`Unknown ${section} item: ${id}`));
    const next = this._normalizeItem(section, { ...list[index], ...patch, id }, index);
    if (sameValue(list[index], next)) return Promise.resolve(cloneValue(next));
    return this.transact(section, "update", () => {
      list[index] = next;
      return cloneValue(next);
    });
  }
  removeItem(section, id) {
    return this.transact(section, "remove", () => {
      const list = this.state.sections[section] || [];
      const index = list.findIndex((item) => item.id === id);
      if (index < 0) throw new Error(`Unknown ${section} item: ${id}`);
      return cloneValue(list.splice(index, 1)[0]);
    });
  }
  replaceSection(section, value) {
    const normalized = normalizeSection(section, value, {
      rooms: this.state.sections.rooms || []
    });
    if (sameValue(this.state.sections[section] ?? [], normalized)) {
      return Promise.resolve(cloneValue(normalized));
    }
    return this.transact(section, "replace", () => this.state.sections[section] = normalized);
  }
  saveReport(items) {
    return this.transact("report", "save", () => {
      const bySection = {
        appliances: this.state.sections.appliances || [],
        loads: this.state.sections.loads || []
      };
      const wantedManual = new Set(
        items.filter((item) => item.category === "manual-report").map((item) => item.id)
      );
      bySection.loads = bySection.loads.filter(
        (item) => item.category !== "manual-report" || wantedManual.has(item.id)
      );
      for (const draft of items) {
        const section = draft.category === "manual-report" ? "loads" : draft.section;
        const list = bySection[section];
        const index = list.findIndex((item) => item.id === draft.id);
        const existing = index >= 0 ? list[index] : {};
        const patch = {
          ...draft,
          report_order: Number(draft.report_order) || 0,
          show_in_dashboard: draft.category === "manual-report" ? false : existing.show_in_dashboard !== false
        };
        if (index < 0)
          list.push(
            normalizeDevice(patch, section, {
              rooms: this.state.sections.rooms || [],
              index: list.length
            })
          );
        else
          list[index] = normalizeDevice({ ...list[index], ...patch }, section, {
            rooms: this.state.sections.rooms || [],
            index
          });
      }
      this.state.sections.appliances = bySection.appliances;
      this.state.sections.loads = bySection.loads;
      return cloneValue(items);
    });
  }
  applySnapshot(serialized) {
    const input = typeof serialized === "string" ? JSON.parse(serialized) : serialized;
    const result = migrateState(input);
    this.state = result.state;
    this.persist();
    const change = {
      section: "snapshot",
      operation: "sync-apply",
      status: "optimistic",
      state: this.getState()
    };
    this.listeners.forEach((listener) => listener(change));
    return this.getState();
  }
  sync() {
    return this.syncAdapter(this.getState(), { operation: "sync" });
  }
};

// src/core/apertura-telecamera.js
var pulito2 = (valore) => String(valore ?? "").trim();
var CHIAVE_STRADE_TELECAMERE = "cd_cam_strade";
var VALIDITA_DEL_RICORDO_MS = 7 * 24 * 60 * 60 * 1e3;
var MARGINE_DEL_RICORDO_MS = 4e3;
var ATTESA_MASSIMA_DEL_RICORDO_MS = 2e4;
var STRADE_NOTE = Object.freeze(["WebRTC", "HLS", "MJPEG", "Istantanee"]);
var numero3 = (valore) => {
  const n = Number(valore);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
function normalizzaMemoria(stored) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const memoria2 = {};
  for (const [entity, ricordo] of Object.entries(dato)) {
    const id = pulito2(entity);
    const strada = pulito2(ricordo?.strada);
    const quando = numero3(ricordo?.quando);
    if (!id.includes(".") || !STRADE_NOTE.includes(strada) || quando === null) continue;
    memoria2[id] = Object.freeze({ strada, quando, ms: numero3(ricordo?.ms) ?? 0 });
  }
  return memoria2;
}
function ricordoScaduto(ricordo, adesso = 0, validita = VALIDITA_DEL_RICORDO_MS) {
  const quando = numero3(ricordo?.quando);
  if (quando === null) return true;
  return adesso - quando > validita;
}
function ricordoDellaTelecamera(memoria2, entity, adesso = 0) {
  const ricordo = normalizzaMemoria(memoria2)[pulito2(entity)];
  if (!ricordo || ricordoScaduto(ricordo, adesso)) return null;
  return ricordo;
}
function conIlRicordo(memoria2, entity, strada, ms, adesso = 0) {
  const pulita = normalizzaMemoria(memoria2);
  const id = pulito2(entity);
  const nome = pulito2(strada);
  if (!id.includes(".") || !STRADE_NOTE.includes(nome)) return pulita;
  return Object.freeze({
    ...pulita,
    [id]: Object.freeze({ strada: nome, quando: adesso, ms: numero3(ms) ?? 0 })
  });
}
function senzaIlRicordo(memoria2, entity) {
  const pulita = { ...normalizzaMemoria(memoria2) };
  delete pulita[pulito2(entity)];
  return Object.freeze(pulita);
}
function attesaDelRicordo(ricordo) {
  const speso = numero3(ricordo?.ms) ?? 0;
  return Math.min(ATTESA_MASSIMA_DEL_RICORDO_MS, speso + MARGINE_DEL_RICORDO_MS);
}
var STRADE_SENZA_SCORCIATOIA = Object.freeze(/* @__PURE__ */ new Set(["Istantanee"]));
function scorciatoia(ricordo, strade = [], adesso = 0) {
  if (!ricordo || ricordoScaduto(ricordo, adesso)) return null;
  if (STRADE_SENZA_SCORCIATOIA.has(ricordo.strada)) return null;
  const voce = (Array.isArray(strade) ? strade : []).find(
    (strada) => pulito2(strada?.nome) === ricordo.strada && !pulito2(strada?.salta)
  );
  if (!voce) return null;
  return Object.freeze({ ...voce, attesa: attesaDelRicordo(ricordo), scorciatoia: true });
}

// src/sections/telecamera-subito-section.js
var KEY = "__DASHBOARDMODERN_TELECAMERA_SUBITO__";
var STYLE_ID = "dm-cam-subito-style";
var state = root[KEY] ||= { installed: false, caduta: null };
function go2rtcRaggiungibile() {
  try {
    return !isStructurallyHostedDashboard();
  } catch (_errore) {
    return true;
  }
}
var APPENA = 15e3;
function stradaAppenaCaduta(entity, adesso = Date.now()) {
  const caduta = state.caduta;
  if (!caduta || caduta.entity !== clean(entity) || adesso - caduta.quando > APPENA) return "";
  return caduta.nome;
}
var SEGNI = Object.freeze([
  ["cam-video", "WebRTC"],
  ["cam-hls", "HLS"],
  ["cam-mjpeg", "MJPEG"],
  ["cam-polling", "Istantanee"]
]);
function stradaMostrata(documento = doc) {
  for (const [id, nome] of SEGNI) if (documento?.getElementById?.(id)) return nome;
  return "";
}
function memoria() {
  return readJson(CHIAVE_STRADE_TELECAMERE, {});
}
function scriviLaMemoria(prossima) {
  writeJsonIfChanged(CHIAVE_STRADE_TELECAMERE, prossima);
}
function istantaneaDi(entity, states = allStates()) {
  return clean(states?.[clean(entity)]?.attributes?.entity_picture);
}
function anteprimaMarkup(foto, nome = "") {
  return `<div class="cam-popup-body"><div class="cam-zoom-container dm-cam-attesa"
      style="position:relative; padding-top:56.25%;">
      ${foto ? `<img class="dm-cam-anteprima" src="${esc(foto)}" alt="${esc(nome)}">` : ""}
      <div class="cam-video-loader-overlay"><div class="cam-popup-spinner"></div>
        <div>${esc(t("Il video sta arrivando…", "The video is on its way…"))}</div></div>
    </div></div>`;
}
function vestiIlPopup(cam, content, states = allStates()) {
  if (!content?.style) return false;
  const foto = istantaneaDi(cam?.entity, states);
  if (!foto) {
    content.classList?.remove?.("dm-cam-con-fermo");
    content.style.removeProperty("--dm-cam-fermo");
    return false;
  }
  content.style.setProperty("--dm-cam-fermo", `url("${String(foto).replaceAll('"', "%22")}")`);
  content.classList?.add?.("dm-cam-con-fermo");
  return true;
}
function spogliaIlPopup(content) {
  if (!content?.classList?.contains?.("dm-cam-con-fermo")) return false;
  content.classList.remove("dm-cam-con-fermo");
  content.style?.removeProperty?.("--dm-cam-fermo");
  return true;
}
var PRONTO = Object.freeze({
  VIDEO: ["loadeddata", "playing"],
  IMG: ["load"],
  IFRAME: ["load"]
});
var POSTER_TRASPARENTE = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
function quandoDipinge(content) {
  if (!content?.querySelectorAll) return;
  for (const nodo of content.querySelectorAll("video,img,iframe")) {
    if (nodo.dataset?.dmCamAtteso === "1") continue;
    if (nodo.classList?.contains?.("dm-cam-anteprima")) continue;
    if (nodo.dataset) nodo.dataset.dmCamAtteso = "1";
    if (nodo.tagName === "VIDEO" && !nodo.getAttribute?.("poster"))
      nodo.setAttribute?.("poster", POSTER_TRASPARENTE);
    for (const evento of PRONTO[nodo.tagName] || [])
      nodo.addEventListener(evento, () => spogliaIlPopup(content), { once: true });
    if (nodo.tagName === "IMG" && nodo.complete && nodo.naturalWidth) spogliaIlPopup(content);
    if (nodo.tagName === "VIDEO" && nodo.readyState >= 2) spogliaIlPopup(content);
  }
}
function guardaIlPopup(content) {
  if (!content || content.__dmCamGuardia) return;
  const Osservatore = root.MutationObserver;
  if (typeof Osservatore !== "function") return;
  const guardia = new Osservatore(() => quandoDipinge(content));
  guardia.observe(content, { childList: true, subtree: true });
  content.__dmCamGuardia = guardia;
  quandoDipinge(content);
}
function mostraSubito(cam, content) {
  if (!content) return false;
  const foto = istantaneaDi(cam?.entity);
  content.innerHTML = anteprimaMarkup(foto, clean(cam?.name) || clean(cam?.entity));
  vestiIlPopup(cam, content);
  guardaIlPopup(content);
  return Boolean(foto);
}
function stradeDiAdesso(cam) {
  const states = allStates();
  const stato = states[clean(cam?.entity)] || { entity_id: clean(cam?.entity) };
  let hlsNelBrowser = true;
  try {
    hlsNelBrowser = typeof root.Hls !== "undefined" || typeof root.__DM_CARICA_HLS__ === "function" || doc?.createElement?.("video")?.canPlayType?.("application/vnd.apple.mpegurl") !== "";
  } catch (_error) {
  }
  return strategieDellaTelecamera(cam || {}, stato, {
    webrtcNelBrowser: typeof root.RTCPeerConnection !== "undefined",
    hlsNelBrowser,
    /* Che flussi sa fare, chiesto a Home Assistant (#502). Quando non l'ha
     * ancora detto vale `null`, e chi sceglie la strada si arrangia con quello
     * che trova negli attributi. */
    capacita: capacitaDellaTelecamera(clean(cam?.entity)),
    go2rtcRaggiungibile: go2rtcRaggiungibile(),
    /* E se il go2rtc di casa questa telecamera la da' dritta. */
    diretta: vaDiretta(clean(cam?.entity))
  });
}
function nuovaApertura(content) {
  try {
    return typeof root.dmCamNuovaApertura === "function" ? root.dmCamNuovaApertura(content) : 0;
  } catch (_errore) {
    return 0;
  }
}
function ancoraAperta(content, apertura) {
  if (!apertura || typeof root.dmCamAncoraAperta !== "function") return true;
  try {
    return Boolean(root.dmCamAncoraAperta(content, apertura));
  } catch (_errore) {
    return true;
  }
}
function corpoDellApertura(content, apertura) {
  if (!apertura || typeof root.dmCamCorpo !== "function") return content;
  return root.dmCamCorpo(content, apertura);
}
function corsaDelGuscio(strada, cam, content) {
  const nome = clean(strada?.nome);
  if (nome === "WebRTC") return root.dmCamWebRTC?.(cam, strada, content, strada.attesa);
  if (nome === "HLS") return root.dmCamHLS?.(cam, content, strada.attesa);
  if (nome === "MJPEG") return root.dmCamMJPEG?.(cam, content, strada.attesa);
  if (nome === "Istantanee") return Promise.resolve(root.dmCamPolling?.(cam, content));
  return Promise.reject(new Error(`strada sconosciuta: ${nome}`));
}
function ripulisci() {
  try {
    fermaIlNegoziatoDelPopup();
    root.dmCleanupWebRTC?.();
    root.dmCleanupHLS?.();
  } catch (_error) {
  }
}
function imparaLaStrada(entity, strada, ms, adesso = Date.now()) {
  const nome = clean(strada);
  if (!nome) return false;
  scriviLaMemoria(conIlRicordo(memoria(), entity, nome, ms, adesso));
  return true;
}
function installTelecameraSubito() {
  if (state.installed) return false;
  const precedente = root.dmCamOpen;
  if (typeof precedente !== "function" || precedente.__dmTelecameraSubito) return false;
  installStyle(STYLE_ID, css());
  async function avvolta(cam, title, content, giaAperta) {
    const entity = clean(cam?.entity);
    const apertura = giaAperta || nuovaApertura(content);
    const ancora = () => ancoraAperta(content, apertura);
    const corpo = corpoDellApertura(content, apertura);
    mostraSubito(cam, content);
    state.caduta = null;
    if (!entity) return precedente.call(this, cam, title, content, apertura);
    if (!capacitaChieste(entity)) {
      try {
        await chiediLeCapacita(entity, Date.now(), { forza: true });
      } catch (_errore) {
      }
      if (!ancora()) return void 0;
    }
    try {
      await direttaInArrivo(entity);
    } catch (_errore) {
    }
    if (!ancora()) return void 0;
    const ricordo = ricordoDellaTelecamera(memoria(), entity, Date.now());
    const strade = stradeDiAdesso(cam);
    const corta = scorciatoia(ricordo, strade, Date.now()) || (capacitaChieste(entity) ? stradaScelta(strade) : null);
    if (corta) {
      const inizio = Date.now();
      try {
        root.dmCamCleanup?.();
        await corsaDelGuscio(corta, cam, corpo);
        if (!ancora()) return void 0;
        imparaLaStrada(entity, corta.nome, Date.now() - inizio);
        return void 0;
      } catch (errore) {
        if (!ancora()) return void 0;
        const intera = strade.find((strada) => strada.nome === corta.nome && !strada.salta);
        const nonSiCollega = clean(errore?.message) === NON_SI_COLLEGA;
        if (nonSiCollega || Number(corta.attesa) >= Number(intera?.attesa || 0))
          state.caduta = { entity, nome: clean(corta.nome), quando: Date.now() };
        ripulisci();
        scriviLaMemoria(senzaIlRicordo(memoria(), entity));
        mostraSubito(cam, content);
      }
    }
    if (!ancora()) return void 0;
    const esito = await precedente.call(this, cam, title, content, apertura);
    if (!ancora()) return esito;
    const vincitrice = clean(stradaMostrata());
    const suo = strade.find((strada) => clean(strada?.nome) === vincitrice);
    if (vincitrice) imparaLaStrada(entity, vincitrice, Number(suo?.attesa) || 0);
    return esito;
  }
  avvolta.__dmTelecameraSubito = true;
  avvolta.__dmPrevious = precedente;
  root.dmCamOpen = avvolta;
  state.installed = true;
  return true;
}
function css() {
  return `
  .dm-cam-attesa{overflow:hidden;border-radius:14px;background:#0b1220}
  .dm-cam-anteprima{
    position:absolute;inset:0;width:100%;height:100%;
    object-fit:cover;display:block;filter:saturate(.85) brightness(.72)}
  .dm-cam-attesa .cam-video-loader-overlay{background:transparent}
  /* Il fermo immagine come fondo del riquadro del video.
     La regola parte dal contenuto del popup — l'elemento che il guscio non
     rifa', ne riscrive i figli — e arriva al contenitore che ci scrive
     dentro: cosi' vale anche dopo che ha riscritto tutto, che e' il momento in
     cui l'istantanea spariva.
     Spenta e smorzata, perche' e' un fotogramma vecchio e non deve sembrare
     il video: appena arriva quello vero, opaco, la copre da se'. */
  .dm-cam-con-fermo .cam-zoom-container,
  .dm-cam-con-fermo #video-iframe-container{
    background-image:var(--dm-cam-fermo);background-size:cover;
    background-position:center;background-repeat:no-repeat}
  .dm-cam-con-fermo .cam-zoom-container::after,
  .dm-cam-con-fermo #video-iframe-container::after{
    content:"";position:absolute;inset:0;pointer-events:none;
    background:rgba(11,18,32,.34)}
  /* Il velo del guscio sta sopra il fermo, e il video sopra tutto: un video
     senza fotogrammi e' trasparente, quindi il fermo si vede attraverso.
     L'ordine lo danno gia' i piani del guscio — il video e l'immagine stanno a
     2, il velo a 4, la pastiglia dell'audio a 6 — e il velo scuro qui sopra e'
     un pseudo-elemento senza piano, quindi sta sotto tutti e tre: e'
     esattamente il posto che gli serve. Qui non si tocca la posizione di
     nessun figlio: vedi la prova «il riquadro del video non si sfonda col
     fermo dietro». */
  .dm-cam-con-fermo video{background:transparent}
  /* Col fermo dietro il velo non sfoca: si vede la telecamera com'era un
     attimo fa, appena smorzata, con sopra la scritta (#63). */
  .dm-cam-con-fermo .cam-video-loader-overlay{
    -webkit-backdrop-filter:none;backdrop-filter:none;background:rgba(15,23,42,.28)}
  `;
}

// src/core/le-modalita-di-evcc.js
var pulito3 = (valore) => String(valore ?? "").trim();
var RAPIDA = Object.freeze({
  /* «Fast» e non «Subito»: e' la parola che l'integrazione scrive nella tendina
   * di Home Assistant, e chiamarla in due modi vuol dire due modalita' per chi
   * legge. Il nome nell'API e' `now`, quello mostrato e' `fast`: sono la stessa,
   * e stanno qui tutte e due perche' quale delle due arrivi lo decide
   * l'integrazione, non noi. */
  it: "Fast",
  en: "Fast",
  icona: "🚀",
  colore: "#0284c7",
  sfondo: "#f0f9ff"
});
var SOLE = Object.freeze({ icona: "☀️", colore: "#059669", sfondo: "#f0fdf4" });
var MODI = Object.freeze({
  off: { it: "Spento", en: "Off", icona: "🛑", colore: "#e11d48", sfondo: "#fff1f2" },
  pv: { it: "Solar", en: "Solar", ...SOLE },
  smart: { it: "Intelligente", en: "Smart", ...SOLE },
  minpv: { it: "Min+Sol", en: "Min+Sol", icona: "⛅", colore: "#d97706", sfondo: "#fffbeb" },
  now: RAPIDA,
  fast: RAPIDA
});
var MODI_STORICI = Object.freeze(["off", "pv", "minpv", "now"]);
var LO_STESSO = Object.freeze({ pv: "smart", smart: "pv" });
var sonoLoStesso = (uno, altro) => uno === altro || LO_STESSO[uno] === altro;
function iModiDiEvcc(stato) {
  const dichiarate = stato?.attributes?.options;
  const elenco = (Array.isArray(dichiarate) ? dichiarate : []).map(pulito3).filter(Boolean).filter((voce, indice, tutte) => tutte.indexOf(voce) === indice);
  const quali = elenco.length ? elenco : MODI_STORICI;
  return quali.map((id) => {
    const noto = MODI[id.toLowerCase()];
    return {
      id,
      it: noto?.it || id,
      en: noto?.en || id,
      icona: noto?.icona || "⚡",
      colore: noto?.colore || "#64748b",
      sfondo: noto?.sfondo || "#f1f5f9",
      /* Vero quando il nome non lo conosciamo: chi disegna puo' decidere di
       * scriverlo com'e' invece di fingere di saperlo tradurre. */
      ignoto: !noto
    };
  });
}
function ilModoAcceso(stato, disegnati = iModiDiEvcc(stato)) {
  const adesso = pulito3(stato?.state).toLowerCase();
  if (!adesso || adesso === "unavailable" || adesso === "unknown" || adesso === "—") return "";
  const esatto = disegnati.find((modo) => modo.id.toLowerCase() === adesso);
  if (esatto) return esatto.id;
  const equivalente = disegnati.find((modo) => sonoLoStesso(modo.id.toLowerCase(), adesso));
  return equivalente?.id || "";
}
function eIlModoIntelligente(id) {
  const quale = pulito3(id).toLowerCase();
  return quale === "smart" || quale === "pv";
}
var IL_SEMPRE = Object.freeze({
  off: { it: "Mai", en: "Never" },
  on: { it: "Sempre", en: "Always" },
  once: { it: "Solo stavolta", en: "Just this time" }
});
function iValoriDelSempre(stato) {
  const dichiarate = stato?.attributes?.options;
  const elenco = (Array.isArray(dichiarate) ? dichiarate : []).map(pulito3).filter(Boolean).filter((voce, indice, tutte) => tutte.indexOf(voce) === indice);
  return elenco.map((id) => {
    const noto = IL_SEMPRE[id.toLowerCase()];
    return { id, it: noto?.it || id, en: noto?.en || id, ignoto: !noto };
  });
}
function ilValoreDelSempreAcceso(stato, disegnati = iValoriDelSempre(stato)) {
  const adesso = pulito3(stato?.state).toLowerCase();
  if (!adesso || adesso === "unavailable" || adesso === "unknown" || adesso === "—") return "";
  return disegnati.find((voce) => voce.id.toLowerCase() === adesso)?.id || "";
}
function laFilaDelSempreServe(statoDelSempre) {
  return iValoriDelSempre(statoDelSempre).length > 0;
}
function ilSempreEInVigore(modoAcceso) {
  return eIlModoIntelligente(modoAcceso);
}

// src/core/renderers.js
function metric(states, entity, expectedUnit) {
  const state2 = entity && states[entity];
  const value = Number(state2?.state);
  return {
    entity: entity || "",
    value: Number.isFinite(value) ? value : null,
    unit: state2?.attributes?.unit_of_measurement || expectedUnit
  };
}
function createEnergyReportRows(appliances = [], states = {}, rooms = [], costPerKwh = 0, locale = "it") {
  return appliances.map((device) => {
    const daily = metric(states, device.daily_energy_entity, "kWh");
    const monthly = metric(states, device.monthly_energy_entity, "kWh");
    return {
      id: device.id,
      name: getDeviceDisplayName(device, states, locale),
      visual: getDeviceVisual(device),
      category: device.device_type || pick("Elettrodomestico", "Appliance", locale),
      room: rooms.find((room) => room.id === device.room_id) || null,
      power: metric(states, device.power_entity, "W"),
      daily,
      monthly,
      total: metric(states, device.total_energy_entity || device.energy_entity, "kWh"),
      cost: monthly.value == null ? null : monthly.value * Number(costPerKwh || 0),
      state: metric(states, device.control_entity, "").value ?? states[device.control_entity]?.state ?? "unknown",
      historyEntity: device.history_entity || device.energy_entity || device.power_entity || ""
    };
  });
}
function createRenderCoordinator(store, renderers = {}) {
  const call = (name, ...args) => typeof renderers[name] === "function" && renderers[name](...args);
  return store.subscribe((change) => {
    if (change.status !== "optimistic" && change.status !== "rollback") return;
    call("renderSection", change.section, change);
    const names = {
      appliances: "renderAppliances",
      cameras: "renderCameras",
      lights: "renderLights",
      climate: "renderClimate",
      covers: "renderCovers",
      pool: "renderPool",
      irrigation: "renderIrrigation",
      rooms: "renderRooms",
      ev: "renderEvProfiles",
      energy: "renderEnergy"
    };
    call(names[change.section], change);
    if (["appliances", "loads", "energy", "report"].includes(change.section))
      call("renderEnergyReport", change);
    if (change.section === "rooms") {
      call("renderRoomSelectors", change);
      call("renderLights", change);
      call("renderAppliances", change);
    }
    call("renderCurrentEditor", change.section, change);
    call("renderDropdowns", change.section, change);
    runtimeMetrics.increment("globalRenders");
    call("renderDashboard", change.section, change);
    if (change.visibilityChanged) call("renderNavbar", change);
  });
}
function renderDeviceCard(document, target, device, states = {}, rooms = [], locale = "it") {
  const root2 = typeof target === "string" ? document.querySelector(target) : target;
  if (!root2) return null;
  const visual = getDeviceVisual(device);
  const card = document.createElement("article");
  card.className = "ed-row";
  card.dataset.deviceId = device.id;
  const room = rooms.find((value) => value.id === device.room_id);
  const media = document.createElement(visual.kind === "image" ? "img" : "span");
  media.className = "appl-ic";
  if (visual.kind === "image") {
    media.src = visual.value;
    media.alt = "";
  } else if (visual.kind === "asset") {
    media.dataset.asset = visual.value;
    media.innerHTML = globalThis.cdApplianceIcon?.(visual.value, 28) || visual.value;
  } else media.dataset.icon = visual.value;
  const title = document.createElement("strong");
  title.textContent = getDeviceDisplayName(device, states, locale);
  const category = document.createElement("small");
  category.textContent = device.device_type || device.section;
  const roomLabel = document.createElement("small");
  roomLabel.textContent = room?.name || "";
  card.append(media, title, category, roomLabel);
  root2.append(card);
  return card;
}
var ENERGY_GROUPS = [
  [
    "house",
    "Casa",
    [
      ["power", "Potenza istantanea", "W", "sensor.casa_power"],
      ["daily_energy", "Energia giornaliera", "kWh", "sensor.casa_oggi"],
      ["monthly_energy", "Energia mensile", "kWh", "sensor.casa_mese"],
      ["annual_energy", "Energia annuale", "kWh", "sensor.casa_anno"],
      ["total_energy", "Contatore energia totale", "kWh", "sensor.casa_totale"]
    ]
  ],
  [
    "grid",
    "Rete · prelievo",
    [
      ["power", "Potenza rete", "W", "sensor.rete_power"],
      ["daily_import_energy", "Energia prelevata giornaliera", "kWh", "sensor.rete_prelievo_oggi"],
      ["monthly_import_energy", "Energia prelevata mensile", "kWh", "sensor.rete_prelievo_mese"],
      ["annual_import_energy", "Energia prelevata annuale", "kWh", "sensor.rete_prelievo_anno"],
      ["total_import_energy", "Contatore energia totale", "kWh", "sensor.rete_prelievo_totale"]
    ]
  ],
  [
    "grid",
    "Rete · immissione",
    [
      ["power", "Potenza", "W", "sensor.rete_power"],
      /* Chi ha due sensori di potenza separati — prelievo e immissione, sempre
       * positivi — dichiara qui il secondo: il numero col segno si ricava da
       * solo. Con la sorgente unica con segno questa casella si spegne. */
      ["power_export", "Potenza immessa", "W", "sensor.rete_immissione_w"],
      ["daily_export_energy", "Energia immessa giornaliera", "kWh", "sensor.rete_immissione_oggi"],
      ["monthly_export_energy", "Energia immessa mensile", "kWh", "sensor.rete_immissione_mese"],
      ["annual_export_energy", "Energia immessa annuale", "kWh", "sensor.rete_immissione_anno"],
      ["total_export_energy", "Contatore energia totale", "kWh", "sensor.rete_immissione_totale"]
    ]
  ],
  [
    "solar",
    "Fotovoltaico",
    [
      ["power", "Potenza", "W", "sensor.fv_power"],
      ["daily_energy", "Energia giornaliera", "kWh", "sensor.fv_oggi"],
      ["monthly_energy", "Energia mensile", "kWh", "sensor.fv_mese"],
      ["annual_energy", "Energia annuale", "kWh", "sensor.fv_anno"],
      ["total_energy", "Contatore energia totale", "kWh", "sensor.fv_totale"]
    ]
  ],
  [
    "battery",
    "Batteria · carica",
    [
      ["power", "Potenza", "W", "sensor.batteria_power"],
      ["soc", "Stato di carica", "%", "sensor.batteria_soc"],
      ["daily_charged_energy", "Caricata oggi", "kWh", "sensor.batteria_caricata_oggi"],
      ["monthly_charged_energy", "Caricata questo mese", "kWh", "sensor.batteria_caricata_mese"],
      ["annual_charged_energy", "Caricata questo anno", "kWh", "sensor.batteria_caricata_anno"],
      [
        "total_charged_energy",
        "Contatore energia totale",
        "kWh",
        "sensor.batteria_caricata_totale"
      ]
    ]
  ],
  [
    "battery",
    "Batteria · scarica",
    [
      ["power", "Potenza", "W", "sensor.batteria_power"],
      // Il secondo sensore di chi ha carica e scarica separate, sempre positive.
      ["power_discharge", "Potenza scaricata", "W", "sensor.batteria_scarica_w"],
      ["daily_discharged_energy", "Scaricata oggi", "kWh", "sensor.batteria_scaricata_oggi"],
      [
        "monthly_discharged_energy",
        "Scaricata questo mese",
        "kWh",
        "sensor.batteria_scaricata_mese"
      ],
      [
        "annual_discharged_energy",
        "Scaricata questo anno",
        "kWh",
        "sensor.batteria_scaricata_anno"
      ],
      [
        "total_discharged_energy",
        "Contatore energia totale",
        "kWh",
        "sensor.batteria_scaricata_totale"
      ]
    ]
  ]
];
var ENERGY_ICONS = { house: "🏠", grid: "🔌", solar: "☀️", battery: "🔋" };
var ENERGY_EN = Object.freeze({
  // Il collante del rimando: il nome del campo e quello del riquadro arrivano
  // gia' tradotti, questa e' l'unica parte che va detta anche in inglese.
  "è una sola, si imposta in": "there is only one, set it under",
  Casa: "Home",
  Rete: "Grid",
  "Rete · prelievo": "Grid · import",
  "Rete · immissione": "Grid · export",
  Fotovoltaico: "Solar",
  Batteria: "Battery",
  "Batteria · carica": "Battery · charge",
  "Batteria · scarica": "Battery · discharge",
  "Potenza istantanea": "Instant power",
  "Energia giornaliera": "Daily energy",
  "Energia mensile": "Monthly energy",
  "Energia annuale": "Annual energy",
  "Energia totale": "Total energy",
  "Contatore energia totale": "Total energy meter",
  "Energia prelevata annuale": "Annual imported energy",
  "Energia immessa annuale": "Annual exported energy",
  "Caricata oggi": "Charged today",
  "Caricata questo mese": "Charged this month",
  "Caricata questo anno": "Charged this year",
  "Scaricata oggi": "Discharged today",
  "Scaricata questo mese": "Discharged this month",
  "Scaricata questo anno": "Discharged this year",
  "Potenza rete": "Grid power",
  "Potenza prelevata": "Import power",
  "Potenza immessa": "Export power",
  "Potenza scaricata": "Discharge power",
  "Energia prelevata giornaliera": "Daily imported energy",
  "Energia immessa giornaliera": "Daily exported energy",
  "Energia prelevata mensile": "Monthly imported energy",
  "Energia immessa mensile": "Monthly exported energy",
  "Energia totale prelevata": "Total imported energy",
  "Energia totale immessa": "Total exported energy",
  Potenza: "Power",
  SOC: "State of charge",
  "Stato di carica": "State of charge",
  "Energia caricata": "Charged energy",
  "Energia scaricata": "Discharged energy"
});
var ENERGY_UI_SOURCE = Object.freeze({
  select: ["Seleziona", "Select"],
  optional: ["Facoltativo", "Optional"],
  entityHint: ["Entità Home Assistant, es.", "Home Assistant entity, e.g."],
  configured: ["configurati", "configured"],
  save: ["💾 Salva Energia", "💾 Save Energy"],
  clean: ["Nessuna modifica non salvata", "No unsaved changes"],
  dirty: ["Modifiche non salvate", "Unsaved changes"]
});
function energyCopy(locale) {
  const copy = {};
  for (const [key, [it, en]] of Object.entries(ENERGY_UI_SOURCE)) copy[key] = pick(it, en, locale);
  return copy;
}
function energyLabel(italian, locale) {
  return pick(italian, ENERGY_EN[italian] || italian, locale);
}
function createEntityPickerField(document, {
  id = "dm-energy-entity",
  value = "",
  placeholder = "",
  label = "Entità",
  locale = "it",
  state: state2,
  unit: unit2 = "",
  onPick,
  onChange
} = {}) {
  const copy = energyCopy(locale);
  const field = document.createElement("span");
  field.className = "dm-entity-field";
  field.dataset.entityField = "";
  const row = document.createElement("span");
  row.className = "ed-form-row";
  const input = document.createElement("input");
  input.id = id;
  input.className = "ed-input ed-slot-in mono";
  input.dataset.entityInput = "true";
  input.value = value;
  input.placeholder = placeholder;
  const picker = document.createElement("button");
  picker.type = "button";
  picker.className = "dm-entity-picker";
  picker.dataset.entityTarget = input.id;
  picker.dataset.pickerMounted = "true";
  picker.textContent = "🔍";
  picker.setAttribute("aria-label", `${copy.select} ${label}`);
  picker.addEventListener("click", () => onPick?.(input));
  input.addEventListener("change", () => onChange?.(input.value, input));
  row.append(input, picker);
  field.append(row);
  if (value && state2 != null) {
    const preview = document.createElement("output");
    preview.className = "ed-row-old dm-entity-preview";
    preview.textContent = `${state2}${unit2 ? ` ${unit2}` : ""}`;
    field.append(preview);
  }
  return { field, input, picker };
}
var SIGNED_UI = Object.freeze({
  it: {
    grid: {
      title: "🔀 Una sola entità con segno",
      hint: "Se il tuo inverter pubblica un solo sensore che diventa negativo quando il verso si inverte, dichiaralo qui: prelievo e immissione vengono ricavati dal segno e le caselle dei due versi si spengono.",
      toggle: "Ho una sola entità con segno per la rete",
      positive: "I valori positivi sono",
      directions: { import: "Prelievo dalla rete", export: "Immissione in rete" },
      versoHint: "Come scrive il tuo sensore della potenza di rete, qualunque casella tu abbia usato. Se sulla mappa le frecce della rete vanno al contrario di quello che sta succedendo, cambia questa.",
      measures: {
        power: ["Potenza rete con segno", "W", "sensor.rete_potenza"],
        daily: ["Energia rete di oggi con segno", "kWh", "sensor.rete_oggi"],
        monthly: ["Energia rete del mese con segno", "kWh", "sensor.rete_mese"],
        annual: ["Energia rete dell'anno con segno", "kWh", "sensor.rete_anno"]
      },
      managed: "Ricavato dalla sorgente unica con segno."
    },
    battery: {
      title: "🔀 Una sola entità con segno",
      hint: "Se la batteria pubblica un solo sensore che diventa negativo quando passa da carica a scarica, dichiaralo qui: carica e scarica vengono ricavate dal segno e le caselle dei due versi si spengono.",
      toggle: "Ho una sola entità con segno per la batteria",
      positive: "I valori positivi sono",
      directions: { discharge: "Scarica (batteria → casa)", charge: "Carica (→ batteria)" },
      versoHint: "Come scrive il tuo sensore della potenza della batteria, qualunque casella tu abbia usato. Se sulla mappa le frecce della batteria vanno al contrario di quello che sta facendo davvero, cambia questa.",
      measures: {
        power: ["Potenza batteria con segno", "W", "sensor.batteria_potenza"],
        daily: ["Energia batteria di oggi con segno", "kWh", "sensor.batteria_oggi"],
        monthly: ["Energia batteria del mese con segno", "kWh", "sensor.batteria_mese"],
        annual: ["Energia batteria dell'anno con segno", "kWh", "sensor.batteria_anno"]
      },
      managed: "Ricavato dalla sorgente unica con segno."
    }
  },
  en: {
    grid: {
      title: "🔀 A single signed entity",
      hint: "If your inverter publishes one sensor that goes negative when the direction flips, declare it here: import and export are derived from the sign and the per-direction fields switch off.",
      toggle: "I have a single signed entity for the grid",
      positive: "Positive values mean",
      directions: { import: "Import from grid", export: "Export to grid" },
      versoHint: "How your grid power sensor writes, whichever field you typed it into. If the grid arrows on the map point the opposite way to what is happening, change this.",
      measures: {
        power: ["Signed grid power", "W", "sensor.grid_power"],
        daily: ["Signed grid energy today", "kWh", "sensor.grid_today"],
        monthly: ["Signed grid energy this month", "kWh", "sensor.grid_month"],
        annual: ["Signed grid energy this year", "kWh", "sensor.grid_year"]
      },
      managed: "Derived from the single signed entity."
    },
    battery: {
      title: "🔀 A single signed entity",
      hint: "If the battery publishes one sensor that goes negative when it switches between charge and discharge, declare it here: charge and discharge are derived from the sign and the per-direction fields switch off.",
      toggle: "I have a single signed entity for the battery",
      positive: "Positive values mean",
      directions: { discharge: "Discharge (battery → home)", charge: "Charge (→ battery)" },
      versoHint: "How your battery power sensor writes, whichever field you typed it into. If the battery arrows on the map point the opposite way to what it is really doing, change this.",
      measures: {
        power: ["Signed battery power", "W", "sensor.battery_power"],
        daily: ["Signed battery energy today", "kWh", "sensor.battery_today"],
        monthly: ["Signed battery energy this month", "kWh", "sensor.battery_month"],
        annual: ["Signed battery energy this year", "kWh", "sensor.battery_year"]
      },
      managed: "Derived from the single signed entity."
    }
  }
});
function signedManagedFields(model = {}, group = "") {
  const definition = SIGNED_GROUPS[group];
  const source = signedSource(model, group);
  if (!definition || !source) return /* @__PURE__ */ new Set();
  const fields = /* @__PURE__ */ new Set();
  if (source.entities.power) {
    fields.add(definition.powerField);
    const pair = POWER_PAIRS[group];
    if (pair) fields.add(pair.opposite);
  }
  for (const period of definition.periods) {
    if (!source.entities[period.key]) continue;
    fields.add(period.positive);
    fields.add(period.negative);
  }
  return fields;
}
function createDirectionField(document, group, model, locale, handlers) {
  const definition = SIGNED_GROUPS[group];
  const copy = (SIGNED_UI[locale] || SIGNED_UI.it)[group];
  const source = signedSource(model, group);
  const positive = source?.positive || definition.positiveDefault;
  const field = document.createElement("div");
  field.className = "ed-slot dm-energy-verso";
  field.dataset.energyDirection = group;
  field.innerHTML = `<span class="ed-slot-lbl">${copy.positive}</span><span class="ed-hint">${copy.versoHint}</span>`;
  const direction = document.createElement("div");
  direction.className = "dm-energy-signed-direction";
  const name = `dm-energy-signed-${group}-positive`;
  for (const value of definition.directions) {
    const option = document.createElement("label");
    option.className = "dm-energy-signed-option";
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = name;
    radio.value = value;
    radio.checked = positive === value;
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      handlers.onSignedChange?.(group, { ...model?.[group]?.signed || {}, positive: value });
      handlers.onSignedRerender?.(group);
    });
    const text = document.createElement("span");
    text.textContent = copy.directions[value];
    option.append(radio, text);
    direction.append(option);
  }
  field.append(direction);
  return field;
}
function createSignedCard(document, group, model, states, locale, handlers) {
  const definition = SIGNED_GROUPS[group];
  const copy = (SIGNED_UI[locale] || SIGNED_UI.it)[group];
  const source = signedSource(model, group);
  const declared = { ...model?.[group]?.signed || {} };
  const positive = source?.positive || definition.positiveDefault;
  const dichiarate = Boolean(source && Object.keys(source.entities).length);
  const card = document.createElement("div");
  card.className = "dm-energy-signed";
  card.dataset.energySigned = group;
  card.dataset.state = dichiarate ? "on" : "off";
  const head = document.createElement("label");
  head.className = "dm-energy-signed-head";
  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  toggle.checked = dichiarate;
  toggle.dataset.energySignedToggle = group;
  const title = document.createElement("span");
  title.innerHTML = `<strong>${copy.title}</strong><small>${copy.toggle}</small>`;
  head.append(toggle, title);
  const body = document.createElement("div");
  body.className = "dm-energy-signed-body";
  body.hidden = !source;
  const hint = document.createElement("p");
  hint.className = "ed-hint dm-energy-signed-hint";
  hint.textContent = copy.hint;
  body.append(hint);
  const emit = () => handlers.onSignedChange?.(group, { ...declared, positive });
  for (const measure of SIGNED_MEASURES) {
    const [label, unit2, example] = copy.measures[measure];
    const field = document.createElement("label");
    field.className = "ed-slot dm-energy-signed-field";
    field.dataset.energySignedMeasure = measure;
    field.innerHTML = `<span class="ed-slot-lbl">${label} <span class="ed-acc-n">${unit2}</span></span>`;
    const value = String(declared[measure] || "").trim();
    const { field: entity, input } = createEntityPickerField(document, {
      id: `dm-energy-signed-${group}-${measure}`,
      value,
      placeholder: example,
      label,
      locale,
      state: states?.[value]?.state,
      unit: unit2,
      onPick: handlers.onPick,
      onChange: (next) => {
        declared[measure] = String(next || "").trim();
        emit();
        handlers.onSignedRerender?.(group);
      }
    });
    input.name = `${group}.signed.${measure}`;
    field.append(entity);
    body.append(field);
  }
  toggle.addEventListener("change", () => {
    card.dataset.state = toggle.checked ? "on" : "off";
    body.hidden = !toggle.checked;
    if (toggle.checked) {
      handlers.onSignedChange?.(group, { ...declared, positive });
      return;
    }
    for (const measure of SIGNED_MEASURES) delete declared[measure];
    handlers.onSignedChange?.(group, { positive });
    handlers.onSignedRerender?.(group);
  });
  card.append(head, body);
  return card;
}
function createSolarPresenceField(document, model = {}, locale = "it", handlers = {}) {
  const acceso = !spentoAMano(model);
  const riga = document.createElement("label");
  riga.className = "ed-slot dm-energy-fv-presenza";
  riga.dataset.energySolarPresence = String(acceso);
  const testo = document.createElement("span");
  testo.className = "ed-slot-lbl";
  testo.textContent = pick("Impianto fotovoltaico", "Photovoltaic system", locale);
  const nota = document.createElement("span");
  nota.className = "ed-hint";
  nota.textContent = pick(
    "Spegnilo se questa casa non ha pannelli: la pagina Energia smette di mostrare produzione e autosufficienza, e tiene consumo, costi e fasce. Le entità scritte qui sotto restano dove sono.",
    "Turn it off if this house has no panels: the Energy page stops showing production and self-sufficiency, and keeps consumption, costs and time bands. The entities written below stay where they are.",
    locale
  );
  const interruttore = document.createElement("input");
  interruttore.type = "checkbox";
  interruttore.className = "dm-energy-fv-interruttore";
  interruttore.checked = acceso;
  interruttore.addEventListener(
    "change",
    () => handlers.onFotovoltaico?.(interruttore.checked === true)
  );
  riga.append(testo, nota, interruttore);
  return riga;
}
function renderEnergyEditor(document, target, model = {}, appliances = [], states = {}, locale = "it", handlers = {}) {
  const copy = energyCopy(locale);
  const root2 = typeof target === "string" ? document.querySelector(target) : target;
  if (!root2) return;
  const precedente = root2.querySelector?.("[data-energy-actions]");
  const ricordo = precedente?.dataset?.state === "success" ? String(precedente.querySelector?.("[data-energy-status]")?.textContent ?? "").trim() || null : null;
  root2.replaceChildren();
  root2.classList.add("ed-list");
  root2.dataset.editor = "energy";
  const tabs = document.createElement("div");
  tabs.className = "ed-inner-tabs";
  const flowsButton = document.createElement("button");
  flowsButton.className = "ed-inner-tab active";
  flowsButton.type = "button";
  flowsButton.textContent = pick("FLUSSI ED ENTITÀ", "FLOWS & ENTITIES", locale);
  const settingsButton = document.createElement("button");
  settingsButton.className = "ed-inner-tab";
  settingsButton.type = "button";
  settingsButton.textContent = pick("IMPOSTAZIONI", "SETTINGS", locale);
  const loadsButton = document.createElement("button");
  loadsButton.className = "ed-inner-tab";
  loadsButton.type = "button";
  loadsButton.textContent = pick("CARICHI E DISPOSITIVI", "LOADS & DEVICES", locale);
  const reportButton = document.createElement("button");
  reportButton.className = "ed-inner-tab";
  reportButton.type = "button";
  reportButton.textContent = "REPORT";
  const flows = document.createElement("section");
  flows.dataset.energyPanel = "flows";
  const intro = document.createElement("p");
  intro.className = "ed-intro dm-energy-recorder-explanation";
  intro.textContent = pick(
    "Per ogni sorgente, Contatore energia totale è il sensore cumulativo Recorder (normalmente state_class: total_increasing). Non è un valore di periodo: giorno, mese e anno sono calcolati come somma Recorder finale meno somma Recorder iniziale, preservando i reset. I sensori di periodo sono override facoltativi del periodo corrente.",
    "For every source, Total energy meter is the cumulative Recorder source (normally state_class: total_increasing). It is not a period value: day, month and year are calculated as final Recorder sum minus initial Recorder sum, so meter resets are preserved. Period sensors are optional current-period overrides.",
    locale
  );
  flows.append(intro);
  const settings = document.createElement("section");
  settings.dataset.energyPanel = "settings";
  settings.hidden = true;
  const loads = document.createElement("section");
  loads.dataset.energyPanel = "loads";
  loads.hidden = true;
  const report = document.createElement("section");
  report.dataset.energyPanel = "report";
  report.hidden = true;
  const selectTab = (name) => {
    flows.hidden = name !== "flows";
    settings.hidden = name !== "settings";
    loads.hidden = name !== "loads";
    report.hidden = name !== "report";
    flowsButton.classList.toggle("active", name === "flows");
    settingsButton.classList.toggle("active", name === "settings");
    loadsButton.classList.toggle("active", name === "loads");
    reportButton.classList.toggle("active", name === "report");
    handlers.onTabChange?.(name);
  };
  flowsButton.dataset.energyTab = "flows";
  settingsButton.dataset.energyTab = "settings";
  loadsButton.dataset.energyTab = "loads";
  reportButton.dataset.energyTab = "report";
  flowsButton.addEventListener("click", () => selectTab("flows"));
  settingsButton.addEventListener("click", () => selectTab("settings"));
  loadsButton.addEventListener("click", () => selectTab("loads"));
  reportButton.addEventListener("click", () => selectTab("report"));
  tabs.append(flowsButton, loadsButton, reportButton, settingsButton);
  root2.append(tabs, flows, loads, report, settings);
  const signedHome = /* @__PURE__ */ new Map();
  ENERGY_GROUPS.forEach(([group], groupIndex) => {
    if (SIGNED_GROUPS[group] && !signedHome.has(group)) signedHome.set(group, groupIndex);
  });
  const gia = /* @__PURE__ */ new Set();
  const casaDelCampo = /* @__PURE__ */ new Map();
  ENERGY_GROUPS.forEach(([group, title, fields]) => {
    for (const [key] of fields) {
      const chiave = `${group}.${key}`;
      if (!casaDelCampo.has(chiave)) casaDelCampo.set(chiave, title);
    }
  });
  ENERGY_GROUPS.forEach(([group, title, fields], groupIndex) => {
    const block = document.createElement("details");
    block.className = "ed-acc";
    block.open = groupIndex === 0;
    const heading = document.createElement("summary");
    heading.className = "ed-acc-head";
    const configured2 = fields.filter(([key]) => Boolean(model[group]?.[key])).length;
    heading.innerHTML = `<span>${ENERGY_ICONS[group]} ${energyLabel(title, locale)}</span><small>${configured2}/${fields.length} ${copy.configured}</small>`;
    block.append(heading);
    block.dataset.energyGroup = group;
    const body = document.createElement("div");
    body.className = "ed-acc-body";
    if (group === "solar") body.append(createSolarPresenceField(document, model, locale, handlers));
    if (signedHome.get(group) === groupIndex) {
      body.append(createDirectionField(document, group, model, locale, handlers));
      body.append(createSignedCard(document, group, model, states, locale, handlers));
    }
    const managed = signedManagedFields(model, group);
    for (const [key, sourceLabel, unit2, example] of fields) {
      const chiave = `${group}.${key}`;
      if (gia.has(chiave)) {
        const rimando = document.createElement("p");
        rimando.className = "ed-hint dm-energy-elsewhere";
        rimando.dataset.energyElsewhere = chiave;
        rimando.textContent = `${energyLabel(sourceLabel, locale)}: ${energyLabel(
          "è una sola, si imposta in",
          locale
        )} «${energyLabel(casaDelCampo.get(chiave), locale)}».`;
        body.append(rimando);
        continue;
      }
      gia.add(chiave);
      const label = energyLabel(sourceLabel, locale);
      const field = document.createElement("label");
      field.className = "ed-slot";
      field.innerHTML = `<span class="ed-slot-lbl">${label} <span class="ed-acc-n">${unit2}</span> <span class="ed-acc-n">${copy.optional}</span></span><span class="ed-hint">${copy.entityHint} ${example}</span>`;
      if (key.startsWith("total_") || key === "total_energy")
        field.dataset.energyTotalField = "true";
      const { field: entity, input } = createEntityPickerField(document, {
        /* Un campo, una casella, un identificativo: la scappatoia che dava un
         * suffisso alla potenza del secondo riquadro serviva solo finche' la
         * stessa casella veniva disegnata due volte. */
        id: `dm-energy-${group}-${key}`,
        value: model[group]?.[key] || "",
        placeholder: example,
        label,
        locale,
        state: states[model[group]?.[key] || ""]?.state,
        unit: unit2,
        onPick: handlers.onPick,
        onChange: (value) => handlers.onChange?.(group, key, value)
      });
      input.name = `${group}.${key}`;
      input.dataset.validation = !input.value || states[input.value] ? "valid" : "invalid";
      if (managed.has(key)) {
        field.dataset.energySignedManaged = "true";
        input.disabled = true;
        input.value = "";
        input.placeholder = (SIGNED_UI[locale] || SIGNED_UI.it)[group].managed;
        const note = document.createElement("small");
        note.className = "dm-energy-signed-note";
        note.textContent = (SIGNED_UI[locale] || SIGNED_UI.it)[group].managed;
        field.append(entity, note);
        body.append(field);
        continue;
      }
      field.append(entity);
      body.append(field);
    }
    block.append(body);
    flows.append(block);
  });
  const actions = document.createElement("div");
  actions.className = "ed-action-bar";
  actions.dataset.energyActions = "";
  actions.dataset.state = ricordo ? "success" : "clean";
  const save = document.createElement("button");
  save.type = "button";
  save.className = "ed-save-btn";
  save.dataset.energySave = "";
  save.disabled = true;
  save.textContent = copy.save;
  const status = document.createElement("output");
  status.dataset.energyStatus = "";
  status.textContent = ricordo || copy.clean;
  actions.append(save, status);
  flows.append(actions);
  const dirty = () => {
    actions.dataset.state = "dirty";
    save.disabled = false;
    status.textContent = copy.dirty;
  };
  flows.addEventListener("input", dirty);
  flows.addEventListener("change", dirty);
  save.addEventListener("click", () => handlers.onSave?.({ actions, save, status }));
  handlers.renderLoads?.(loads);
  handlers.renderReport?.(report);
  handlers.renderSettings?.(settings);
  selectTab(handlers.initialTab || "flows");
}
function loadPopupMetrics(load, states = {}, costPerKwh = 0) {
  const definitions = [
    ["power", load.power_entity, "W"],
    ["daily", load.daily_energy_entity, "kWh"],
    ["monthly", load.monthly_energy_entity, "kWh"],
    ["total", load.total_energy_entity, "kWh"]
  ];
  const values = definitions.filter(([, entity]) => entity).map(([key, entity, unit2]) => ({ key, ...metric(states, entity, unit2) }));
  const monthly = values.find((value) => value.key === "monthly")?.value;
  if (monthly != null)
    values.push({ key: "cost", entity: "", value: monthly * Number(costPerKwh || 0), unit: "€" });
  return values;
}

export {
  faseInParole,
  programFacts,
  PAUSA_DENTRO_UN_CICLO_MS,
  finestraDellAvvio,
  domandaDellAvvio,
  righeDellaStoria,
  avvioDallaStoria,
  dalleParole,
  dallInterruttore,
  daiWatt,
  SOGLIA_IN_FUNZIONE_DI_SERIE,
  SOGLIA_STANDBY_DI_SERIE,
  scritto,
  tipoACiclo,
  valoriConsigliati,
  pausaDentroUnCiclo,
  problemiDelCiclo,
  onRunHoldExpiry,
  letturaDelloStato,
  createApplianceViewModel,
  eDiUnAltraSchedaInHome,
  staNelModuloDellaHome,
  isRetiredEditorSlot,
  sectionForEditorSlot,
  VISIBILITY_SECTION,
  hasConfiguredData,
  DashboardStore,
  go2rtcRaggiungibile,
  stradaAppenaCaduta,
  installTelecameraSubito,
  iModiDiEvcc,
  ilModoAcceso,
  eIlModoIntelligente,
  iValoriDelSempre,
  ilValoreDelSempreAcceso,
  laFilaDelSempreServe,
  ilSempreEInVigore,
  createEnergyReportRows,
  createRenderCoordinator,
  renderDeviceCard,
  ENERGY_GROUPS,
  createEntityPickerField,
  renderEnergyEditor,
  loadPopupMetrics
};
