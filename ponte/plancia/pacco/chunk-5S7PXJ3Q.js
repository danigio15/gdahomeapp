import {
  ACCENTO,
  CALDO,
  FRONTALE,
  PANNELLO,
  SCOCCA,
  SPENTO,
  TRATTO,
  TRATTO_ACCENTO,
  TRATTO_CHIARO,
  VERDE,
  VETRO,
  guscio,
  immaginePulita
} from "./chunk-WXPJNU7Q.js";

// src/core/i18n.js
var LOCALE_REGISTRY = Object.freeze({
  en: Object.freeze({
    code: "en",
    name: "English",
    nativeName: "English",
    dir: "ltr",
    intl: "en-US",
    legacy: "dashboard-en.html"
  }),
  it: Object.freeze({
    code: "it",
    name: "Italian",
    nativeName: "Italiano",
    dir: "ltr",
    intl: "it-IT",
    legacy: "dashboard.html"
  }),
  es: Object.freeze({
    code: "es",
    name: "Spanish",
    nativeName: "Español",
    dir: "ltr",
    intl: "es-ES",
    legacy: "dashboard-en.html"
  }),
  fr: Object.freeze({
    code: "fr",
    name: "French",
    nativeName: "Français",
    dir: "ltr",
    intl: "fr-FR",
    legacy: "dashboard-en.html"
  }),
  de: Object.freeze({
    code: "de",
    name: "German",
    nativeName: "Deutsch",
    dir: "ltr",
    intl: "de-DE",
    legacy: "dashboard-en.html"
  }),
  pt: Object.freeze({
    code: "pt",
    name: "Portuguese",
    nativeName: "Português",
    dir: "ltr",
    intl: "pt-PT",
    legacy: "dashboard-en.html"
  }),
  nl: Object.freeze({
    code: "nl",
    name: "Dutch",
    nativeName: "Nederlands",
    dir: "ltr",
    intl: "nl-NL",
    legacy: "dashboard-en.html"
  }),
  pl: Object.freeze({
    code: "pl",
    name: "Polish",
    nativeName: "Polski",
    dir: "ltr",
    intl: "pl-PL",
    legacy: "dashboard-en.html"
  }),
  ru: Object.freeze({
    code: "ru",
    name: "Russian",
    nativeName: "Русский",
    dir: "ltr",
    intl: "ru-RU",
    legacy: "dashboard-en.html"
  }),
  tr: Object.freeze({
    code: "tr",
    name: "Turkish",
    nativeName: "Türkçe",
    dir: "ltr",
    intl: "tr-TR",
    legacy: "dashboard-en.html"
  }),
  ar: Object.freeze({
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    dir: "rtl",
    intl: "ar",
    legacy: "dashboard-en.html"
  }),
  hi: Object.freeze({
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    dir: "ltr",
    intl: "hi-IN",
    legacy: "dashboard-en.html"
  }),
  ja: Object.freeze({
    code: "ja",
    name: "Japanese",
    nativeName: "日本語",
    dir: "ltr",
    intl: "ja-JP",
    legacy: "dashboard-en.html"
  }),
  ko: Object.freeze({
    code: "ko",
    name: "Korean",
    nativeName: "한국어",
    dir: "ltr",
    intl: "ko-KR",
    legacy: "dashboard-en.html"
  }),
  "zh-Hans": Object.freeze({
    code: "zh-Hans",
    name: "Chinese (Simplified)",
    nativeName: "简体中文",
    dir: "ltr",
    intl: "zh-Hans",
    legacy: "dashboard-en.html"
  }),
  "zh-Hant": Object.freeze({
    code: "zh-Hant",
    name: "Chinese (Traditional)",
    nativeName: "繁體中文",
    dir: "ltr",
    intl: "zh-Hant",
    legacy: "dashboard-en.html"
  })
});
var DEFAULT_LOCALE = "en";
var SOURCE_LOCALE = "it";
var BUILT_IN_LOCALES = Object.freeze([DEFAULT_LOCALE, SOURCE_LOCALE]);
var LOCALE_ALIASES = Object.freeze({
  zh: "zh-Hans",
  "zh-cn": "zh-Hans",
  "zh-sg": "zh-Hans",
  "zh-my": "zh-Hans",
  "zh-hans": "zh-Hans",
  "zh-tw": "zh-Hant",
  "zh-hk": "zh-Hant",
  "zh-mo": "zh-Hant",
  "zh-hant": "zh-Hant",
  cmn: "zh-Hans",
  yue: "zh-Hant",
  in: "id",
  iw: "he",
  ji: "yi",
  no: "nb",
  mo: "ro",
  tl: "fil",
  "pt-br": "pt",
  "es-419": "es"
});
var LOCALE_FALLBACKS = Object.freeze({ "zh-Hant": "zh-Hans" });
var LOWER_TO_CODE = new Map(
  Object.keys(LOCALE_REGISTRY).map((code) => [code.toLowerCase(), code])
);
function supportedLocales() {
  return Object.keys(LOCALE_REGISTRY);
}
function localeInfo(code) {
  return LOCALE_REGISTRY[resolveLocale(code)];
}
function normalizeLocaleTag(tag) {
  if (typeof tag !== "string") return "";
  const raw = tag.trim().replace(/_/g, "-");
  if (!raw) return "";
  const parts = raw.split("-").filter(Boolean);
  if (!parts.length || !/^[A-Za-z]{2,8}$/.test(parts[0])) return "";
  const out = [parts[0].toLowerCase()];
  for (const part of parts.slice(1)) {
    if (part.length === 4 && /^[A-Za-z]+$/.test(part))
      out.push(part[0].toUpperCase() + part.slice(1).toLowerCase());
    else if (part.length === 2 && /^[A-Za-z]+$/.test(part)) out.push(part.toUpperCase());
    else out.push(part.toLowerCase());
  }
  return out.join("-");
}
function resolveLocale(tag) {
  const normalized = normalizeLocaleTag(tag);
  if (!normalized) return DEFAULT_LOCALE;
  let candidate = normalized;
  const seen = /* @__PURE__ */ new Set();
  while (candidate && !seen.has(candidate)) {
    seen.add(candidate);
    const lower = candidate.toLowerCase();
    if (LOWER_TO_CODE.has(lower)) return LOWER_TO_CODE.get(lower);
    if (LOCALE_ALIASES[lower]) {
      candidate = LOCALE_ALIASES[lower];
      continue;
    }
    const cut = candidate.lastIndexOf("-");
    if (cut <= 0) break;
    candidate = candidate.slice(0, cut);
  }
  return DEFAULT_LOCALE;
}
function isSupportedLocale(tag) {
  const normalized = normalizeLocaleTag(tag);
  if (!normalized) return false;
  return resolveLocale(normalized) !== DEFAULT_LOCALE || normalized.toLowerCase().split("-")[0] === "en";
}
function localeChain(code) {
  const resolved = resolveLocale(code);
  const chain = [resolved];
  let bridge = LOCALE_FALLBACKS[resolved];
  while (bridge && !chain.includes(bridge)) {
    chain.push(bridge);
    bridge = LOCALE_FALLBACKS[bridge];
  }
  if (!chain.includes(DEFAULT_LOCALE)) chain.push(DEFAULT_LOCALE);
  return chain;
}
var catalogs = /* @__PURE__ */ new Map();
var pendingLoads = /* @__PURE__ */ new Map();
function compilePattern(key, value) {
  const placeholders = [];
  let source = "^";
  const re = /\$\{[^}]*\}/g;
  let last = 0;
  let match;
  while (match = re.exec(key)) {
    source += escapeRegex(key.slice(last, match.index));
    source += "([\\s\\S]+?)";
    placeholders.push(match[0]);
    last = match.index + match[0].length;
  }
  source += `${escapeRegex(key.slice(last))}$`;
  return {
    re: new RegExp(source),
    template: value,
    placeholders,
    literal: key.replace(re, "").length
  };
}
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function registerCatalog(code, entries) {
  const resolved = normalizeLocaleTag(code);
  const target = LOWER_TO_CODE.get(resolved.toLowerCase()) || resolved;
  if (!target || !entries || typeof entries !== "object") return;
  let catalog = catalogs.get(target);
  if (!catalog) {
    catalog = { exact: /* @__PURE__ */ new Map(), patterns: [] };
    catalogs.set(target, catalog);
  }
  for (const [key, value] of Object.entries(entries)) {
    if (typeof value !== "string" || !value) continue;
    if (key.includes("${")) catalog.patterns.push(compilePattern(key, value));
    else catalog.exact.set(key, value);
  }
  catalog.patterns.sort((a, b) => b.literal - a.literal);
  notify();
}
var reverseIndex = /* @__PURE__ */ new Map();
function reverseLookup(text, locale2 = getLocale()) {
  const source = typeof text === "string" ? text.trim() : "";
  if (!source) return null;
  for (const code of localeChain(locale2)) {
    if (code === DEFAULT_LOCALE) break;
    const catalog = catalogs.get(code);
    if (!catalog) continue;
    let index = reverseIndex.get(code);
    if (!index || index.size !== catalog.exact.size) {
      const map = /* @__PURE__ */ new Map();
      for (const [key, value] of catalog.exact) if (!map.has(value)) map.set(value, key);
      index = { size: catalog.exact.size, map };
      reverseIndex.set(code, index);
    }
    const hit = index.map.get(source);
    if (hit) return hit;
  }
  return null;
}
function lookup(code, text) {
  const catalog = catalogs.get(code);
  if (!catalog) return null;
  const exact = catalog.exact.get(text);
  if (exact) return exact;
  for (const pattern of catalog.patterns) {
    const match = pattern.re.exec(text);
    if (!match) continue;
    let index = 0;
    return pattern.template.replace(/\$\{[^}]*\}/g, () => match[++index] ?? "");
  }
  return null;
}
function translate(text, locale2 = getLocale()) {
  const source = typeof text === "string" ? text : String(text ?? "");
  if (!source) return source;
  for (const code of localeChain(locale2)) {
    if (code === DEFAULT_LOCALE) break;
    const hit = lookup(code, source);
    if (hit) return hit;
  }
  return source;
}
function pick(it, en, locale2 = getLocale()) {
  const code = resolveLocale(locale2);
  if (code === SOURCE_LOCALE) return it;
  if (typeof en !== "string" || !en) return it;
  return translate(en, code);
}
function cartellaDeiCataloghi() {
  const dichiarata = String(root.__DASHBOARDMODERN_CATALOGHI__ || "");
  return dichiarata || "../i18n/";
}
function loadCatalog(code) {
  const target = resolveLocale(code);
  if (BUILT_IN_LOCALES.includes(target) || catalogs.has(target)) return Promise.resolve(target);
  const pending = pendingLoads.get(target);
  if (pending) return pending;
  const promise = import(`${cartellaDeiCataloghi()}${target}.js`).then((module) => {
    registerCatalog(target, module.default || module.catalog || {});
    return target;
  }).catch((error) => {
    pendingLoads.delete(target);
    console.warn(`[dashboardmodern] no i18n catalog for "${target}"`, error);
    return DEFAULT_LOCALE;
  });
  pendingLoads.set(target, promise);
  return promise;
}
var root = globalThis;
var LOCALE_STORAGE_KEY = "cd_lingua";
var LOCALE_LEGACY_KEY = "dashboardmodern_locale";
var LOCALE_EVENT = "dashboardmodern:locale-changed";
var LOCALE_OVERRIDE_GLOBAL = "__DASHBOARDMODERN_LOCALE__";
var explicit = null;
var detected = null;
var detectedSignature = null;
var listeners = /* @__PURE__ */ new Set();
function localeSignature() {
  return `${root[LOCALE_OVERRIDE_GLOBAL] ?? ""}|${root.document?.documentElement?.lang ?? ""}`;
}
function readStoredLocale() {
  try {
    const scritta = root.localStorage?.getItem?.(LOCALE_STORAGE_KEY) || "";
    if (scritta) return scritta;
    const vecchia = root.localStorage?.getItem?.(LOCALE_LEGACY_KEY) || "";
    if (!vecchia) return "";
    try {
      root.localStorage?.setItem?.(LOCALE_STORAGE_KEY, vecchia);
      root.localStorage?.removeItem?.(LOCALE_LEGACY_KEY);
    } catch (_errore) {
    }
    return vecchia;
  } catch (_error) {
    return "";
  }
}
function readQueryLocale() {
  try {
    const search = root.location?.search;
    if (!search) return "";
    return new URLSearchParams(search).get("lang") || new URLSearchParams(search).get("locale") || "";
  } catch (_error) {
    return "";
  }
}
var LINGUA_DI_PARTENZA = (() => {
  try {
    return normalizeLocaleTag(root.document?.documentElement?.lang);
  } catch (_error) {
    return "";
  }
})();
function hostLocale() {
  for (const candidato of [root[LOCALE_OVERRIDE_GLOBAL], LINGUA_DI_PARTENZA]) {
    const normalizzata = normalizeLocaleTag(candidato);
    if (normalizzata && isSupportedLocale(normalizzata)) return resolveLocale(normalizzata);
  }
  return "";
}
function detectLocale() {
  const candidates = [
    readStoredLocale(),
    root[LOCALE_OVERRIDE_GLOBAL],
    readQueryLocale(),
    root.document?.documentElement?.lang,
    /dashboard-en\.html$/i.test(String(root.location?.pathname || "")) ? "en" : "",
    /dashboard\.html$/i.test(String(root.location?.pathname || "")) ? "it" : ""
  ];
  for (const candidate of candidates) {
    const normalized = normalizeLocaleTag(candidate);
    if (normalized && isSupportedLocale(normalized)) return resolveLocale(normalized);
  }
  return SOURCE_LOCALE;
}
function getLocale() {
  if (explicit !== null) return explicit;
  const signature = localeSignature();
  if (detected === null || signature !== detectedSignature) {
    detected = detectLocale();
    detectedSignature = signature;
  }
  return detected;
}
function intlLocale(code = getLocale()) {
  return LOCALE_REGISTRY[resolveLocale(code)].intl;
}
function textDirection(code = getLocale()) {
  return LOCALE_REGISTRY[resolveLocale(code)].dir;
}
function isRtl(code = getLocale()) {
  return textDirection(code) === "rtl";
}
function notify() {
  const code = getLocale();
  for (const listener of [...listeners]) {
    try {
      listener(code);
    } catch (_error) {
    }
  }
  try {
    root.dispatchEvent?.(new CustomEvent(LOCALE_EVENT, { detail: { locale: code } }));
  } catch (_error) {
  }
}
function applyDocumentLocale(code = getLocale(), document = root.document) {
  const info = LOCALE_REGISTRY[resolveLocale(code)];
  const element = document?.documentElement;
  if (!element) return;
  if (element.lang !== info.code) element.lang = info.code;
  if (element.dir !== info.dir) element.dir = info.dir;
  element.setAttribute?.("data-dm-locale", info.code);
}
function setLocale(code, { persist = true, apply = true } = {}) {
  const target = resolveLocale(code);
  const changed = target !== getLocale();
  explicit = target;
  if (persist) {
    try {
      root.localStorage?.setItem?.(LOCALE_STORAGE_KEY, target);
      root.localStorage?.removeItem?.(LOCALE_LEGACY_KEY);
    } catch (_error) {
    }
  }
  if (apply) applyDocumentLocale(target);
  if (changed) notify();
  return loadCatalog(target).then(() => {
    notify();
    return target;
  });
}
function initLocale(preferred) {
  const target = preferred ? resolveLocale(preferred) : detectLocale();
  explicit = target;
  applyDocumentLocale(target);
  return loadCatalog(target).then(() => {
    notify();
    return target;
  });
}
function onLocaleChange(listener) {
  if (typeof listener !== "function") return () => {
  };
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function resetLocale() {
  explicit = null;
  detected = null;
  detectedSignature = null;
}

// src/core/segno-progressivo.js
var testo = (valore) => String(valore ?? "").trim();
var oggetto = (valore) => valore && typeof valore === "object" && !Array.isArray(valore) ? valore : {};
function segnoPiuAlto({
  elenco: elenco2 = [],
  metadata = {},
  prefisso = "",
  identificativo = (voce) => voce?.id,
  campoSegno = "seq",
  minimo = 0
} = {}) {
  const numeroDi = (valore) => {
    const trovato = new RegExp(`^${prefisso}-(\\d+)$`).exec(testo(valore));
    return trovato ? Number(trovato[1]) : minimo;
  };
  const daiVivi = (Array.isArray(elenco2) ? elenco2.filter(Boolean) : []).reduce(
    (massimo, voce) => Math.max(massimo, numeroDi(identificativo(voce))),
    minimo
  );
  const scritto = Number(oggetto(metadata)[campoSegno]);
  return Math.max(daiVivi, Number.isFinite(scritto) ? scritto : minimo, minimo);
}
function prossimoIdentificativo(richiesta = {}) {
  return `${richiesta.prefisso}-${segnoPiuAlto(richiesta) + 1}`;
}

// src/core/energy-plants.js
var clean = (value) => String(value ?? "").trim();
var PRIMO_IMPIANTO = "impianto";
var PLANT_GROUPS = Object.freeze(["house", "grid", "solar", "battery"]);
var PLANT_IDENTITY_FIELDS = Object.freeze(["id", "name", "metadata"]);
var oggetto2 = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : {};
function normalizzato(source = {}, index = 0) {
  const base = oggetto2(source);
  const impianto = {
    /* L'id non si inventa qui a partire dal nome: se manca, il primo prende
     * quello di sempre e gli altri il loro numero d'ordine — ma un impianto
     * nato da `nuovoImpiantoId` un id ce l'ha gia', e quello resta. */
    id: clean(base.id) || (index === 0 ? PRIMO_IMPIANTO : `${PRIMO_IMPIANTO}-${index + 1}`),
    name: clean(base.name),
    metadata: { ...oggetto2(base.metadata) }
  };
  for (const gruppo of PLANT_GROUPS) impianto[gruppo] = { ...oggetto2(base[gruppo]) };
  return impianto;
}
function plantIsConfigured(plant = {}) {
  return PLANT_GROUPS.some(
    (gruppo) => Object.values(oggetto2(plant[gruppo])).some((valore) => clean(valore))
  );
}
function plantList(stored = {}) {
  if (Array.isArray(stored)) return stored.map((item, index) => normalizzato(item, index));
  const source = oggetto2(stored);
  const extra = Array.isArray(source.plants) ? source.plants : [];
  return [normalizzato(source, 0), ...extra.map((item, index) => normalizzato(item, index + 1))];
}
function storedPlants(list = [], previous = {}) {
  const impianti = (Array.isArray(list) ? list : []).map(
    (item, index) => normalizzato(item, index)
  );
  const base = oggetto2(previous);
  const risultato = { ...base };
  delete risultato.plants;
  for (const gruppo of PLANT_GROUPS) delete risultato[gruppo];
  const [primo, ...altri] = impianti;
  if (primo) {
    for (const campo of PLANT_IDENTITY_FIELDS) risultato[campo] = primo[campo];
    for (const gruppo of PLANT_GROUPS) risultato[gruppo] = primo[gruppo];
  }
  if (altri.length) risultato.plants = altri;
  risultato.metadata = {
    ...oggetto2(risultato.metadata),
    [SEQ_FIELD]: altoSegnoImpianti(impianti, {
      ...oggetto2(base.metadata),
      ...oggetto2(primo?.metadata)
    })
  };
  return risultato;
}
var SEQ_FIELD = "plant_seq";
var richiestaDelSegno = (list, metadata) => ({
  elenco: list,
  metadata,
  prefisso: PRIMO_IMPIANTO,
  identificativo: (plant) => plant?.id,
  campoSegno: SEQ_FIELD,
  minimo: 1
});
function altoSegnoImpianti(list = [], metadata = {}) {
  return segnoPiuAlto(richiestaDelSegno(list, metadata));
}
function nuovoImpiantoId(list = [], metadata = {}) {
  return prossimoIdentificativo(richiestaDelSegno(list, metadata));
}
function nuovoImpianto(list = [], nome = "", metadata = {}) {
  return normalizzato({ id: nuovoImpiantoId(list, metadata), name: clean(nome) }, 1);
}
function plantLabel(plant = {}, index = 0, fallback = "Impianto") {
  return clean(plant.name) || (index === 0 ? fallback : `${fallback} ${index + 1}`);
}
function plantKey(base, plant = {}, index = 0) {
  const id = clean(plant?.id);
  if (index === 0 || !id || id === PRIMO_IMPIANTO) return base;
  return `${base}_${id}`;
}
function pickPlant(list = [], scelto = "") {
  const id = clean(scelto);
  return list.find((plant) => plant.id === id) || list[0] || null;
}
var IMPIANTO_SCELTO_KEY = "cd_energy_plant";
function plantAt(stored = {}, scelto = "") {
  const lista = plantList(stored);
  const impianto = pickPlant(lista, scelto);
  if (!impianto) return { list: lista, plant: null, index: 0 };
  const posto = lista.findIndex((voce) => clean(voce?.id) === clean(impianto.id));
  return { list: lista, plant: impianto, index: posto < 0 ? 0 : posto };
}
function plantModel(stored = {}, scelto = "") {
  const impianto = pickPlant(plantList(stored), scelto);
  if (!impianto) return stored;
  return {
    ...stored,
    ...Object.fromEntries(PLANT_GROUPS.map((gruppo) => [gruppo, impianto[gruppo]]))
  };
}
var LOAD_PLANT_FIELD = "plant";
function loadBelongsToPlant(load = {}, plant = {}, index = 0) {
  const scritto = clean(load?.[LOAD_PLANT_FIELD]);
  if (!scritto) return index === 0 || clean(plant?.id) === PRIMO_IMPIANTO;
  return scritto === clean(plant?.id);
}
function plantLoads(loads = [], plant = {}, index = 0) {
  return (Array.isArray(loads) ? loads : []).filter(
    (load) => loadBelongsToPlant(load, plant, index)
  );
}
function dropPlantLoads(loads = [], plantId) {
  const id = clean(plantId);
  if (!id || id === PRIMO_IMPIANTO) return Array.isArray(loads) ? [...loads] : [];
  return (Array.isArray(loads) ? loads : []).filter(
    (load) => clean(load?.[LOAD_PLANT_FIELD]) !== id
  );
}
var PIANI_FIELD = "piani";
var CERCHI_DALLE_STANZE_FIELD = "cerchi_dalle_stanze";
var PIANI_NEL_FLUSSO_FIELD = "piani_nel_flusso";
var DA_SCRITTO = "scritto";
var DA_CARICO = "carico";
var DA_PIANO = "piano";
var DA_UNICO = "unico";
function pianiDellImpianto(plant = {}) {
  const scritti = oggetto2(plant?.metadata)[PIANI_FIELD];
  return [...new Set((Array.isArray(scritti) ? scritti : []).map(clean).filter(Boolean))];
}
function cerchiDalleStanzeAccesi(plant = {}) {
  return oggetto2(plant?.metadata)[CERCHI_DALLE_STANZE_FIELD] !== false;
}
function pianiNelFlusso(plant = {}) {
  return oggetto2(plant?.metadata)[PIANI_NEL_FLUSSO_FIELD] === true;
}
var potenzaDellaVoce = (voce) => clean(voce?.power_entity) || clean(voce?.power);
function stanzaDellaVoce(voce, stanze = []) {
  const scritte = [voce?.room_id, voce?.roomId, voce?.room].map(clean).filter(Boolean);
  for (const scritta of scritte) {
    const minuscola = scritta.toLowerCase();
    const trovata = (Array.isArray(stanze) ? stanze : []).find(
      (stanza) => clean(stanza?.id) === scritta || clean(stanza?.name).toLowerCase() === minuscola
    );
    if (trovata) return trovata;
  }
  return null;
}
function impiantoDellElettrodomestico(apparecchio = {}, { impianti = [], carichi = [], stanze = [] } = {}) {
  const lista = Array.isArray(impianti) ? impianti : [];
  if (lista.length <= 1) return { id: clean(lista[0]?.id) || PRIMO_IMPIANTO, da: DA_UNICO };
  const esiste = (id) => lista.some((impianto) => clean(impianto?.id) === id);
  const scritto = clean(apparecchio?.[LOAD_PLANT_FIELD]);
  if (scritto && esiste(scritto)) return { id: scritto, da: DA_SCRITTO };
  const potenza = potenzaDellaVoce(apparecchio);
  if (potenza) {
    const carico = (Array.isArray(carichi) ? carichi : []).find(
      (voce) => potenzaDellaVoce(voce) === potenza
    );
    if (carico) {
      const suo = clean(carico?.[LOAD_PLANT_FIELD]) || PRIMO_IMPIANTO;
      if (esiste(suo)) return { id: suo, da: DA_CARICO };
    }
  }
  const piano = clean(stanzaDellaVoce(apparecchio, stanze)?.floor).toLowerCase();
  if (piano) {
    const coperto = lista.find(
      (impianto) => pianiDellImpianto(impianto).some((voce) => voce.toLowerCase() === piano)
    );
    if (coperto) return { id: clean(coperto.id), da: DA_PIANO };
  }
  return { id: "", da: "" };
}
function elettrodomesticiDellImpianto(apparecchi = [], plant = {}, contesto = {}) {
  const id = clean(plant?.id);
  return (Array.isArray(apparecchi) ? apparecchi : []).filter(
    (voce) => voce && impiantoDellElettrodomestico(voce, contesto).id === id
  );
}
function elettrodomesticiDaAssegnare(apparecchi = [], contesto = {}) {
  if ((contesto.impianti || []).length <= 1) return [];
  return (Array.isArray(apparecchi) ? apparecchi : []).map((device, index) => ({ device, index, ...impiantoDellElettrodomestico(device, contesto) })).filter(({ device, da }) => device && clean(device.name) && da !== DA_SCRITTO);
}
function assegnaElettrodomestico(apparecchi = [], index, plantId) {
  return (Array.isArray(apparecchi) ? apparecchi : []).map(
    (voce, at) => at === index ? { ...voce, [LOAD_PLANT_FIELD]: clean(plantId) } : voce
  );
}
var TESSERE_IMPIANTI_KEY = "cd_energia_tessere";
var TESSERA_SOMMA = "somma";
var TESSERA_PER_IMPIANTO = "una-per-impianto";
function comeSiVedeLEnergia(stored) {
  return clean(stored) === TESSERA_PER_IMPIANTO ? TESSERA_PER_IMPIANTO : TESSERA_SOMMA;
}
function sommaLetture(letture = []) {
  const per = /* @__PURE__ */ new Map();
  for (const riga of letture.flat()) {
    if (!riga || !riga.group) continue;
    const voce = per.get(riga.group) || { group: riga.group, watts: null, soc: null, quante: 0 };
    if (typeof riga.watts === "number" && Number.isFinite(riga.watts))
      voce.watts = (voce.watts ?? 0) + riga.watts;
    if (typeof riga.soc === "number" && Number.isFinite(riga.soc)) {
      voce.soc = (voce.soc ?? 0) + riga.soc;
      voce.quante += 1;
    }
    per.set(riga.group, voce);
  }
  return [...per.values()].map(({ group, watts, soc, quante }) => {
    const riga = { group, watts };
    if (quante > 0) riga.soc = soc / quante;
    return riga;
  }).filter((riga) => riga.watts != null || riga.soc != null);
}
function sommaOggi(mappe = []) {
  const totale = {};
  for (const mappa of mappe) {
    if (!mappa || typeof mappa !== "object") continue;
    for (const [chiave, valore] of Object.entries(mappa)) {
      if (typeof valore !== "number" || !Number.isFinite(valore)) continue;
      totale[chiave] = (totale[chiave] ?? 0) + valore;
    }
  }
  return totale;
}
function sommaNumeri(valori = []) {
  const veri = valori.filter((valore) => typeof valore === "number" && Number.isFinite(valore));
  return veri.length ? veri.reduce((totale, valore) => totale + valore, 0) : null;
}

// src/core/verso-aperture.js
var clean2 = (value) => String(value ?? "").trim();
var CHIAVE_VERSI = "cd_stati_invertiti";
function insiemeInvertiti(raw) {
  return new Set((Array.isArray(raw) ? raw : []).map(clean2).filter(Boolean));
}
function apertaSecondoVerso(aperta, invertita) {
  if (aperta == null) return aperta;
  return invertita ? !aperta : Boolean(aperta);
}
function posizioneSecondoVerso(posizione, invertita) {
  const numero = Number(posizione);
  if (posizione == null || !Number.isFinite(numero)) return null;
  const dentro = Math.max(0, Math.min(100, numero));
  return invertita ? 100 - dentro : dentro;
}
var GIRATI = Object.freeze({
  open: "closed",
  closed: "open",
  opening: "closing",
  closing: "opening"
});
function statoSecondoVerso(stato, invertita) {
  const testo2 = clean2(stato).toLowerCase();
  if (!invertita) return testo2;
  return GIRATI[testo2] || testo2;
}
function versoInvertito(item) {
  return item?.invertita === true || item?.invertita === "on" || item?.inverted === true;
}

// src/core/cover-kind.js
var clean3 = (value) => String(value ?? "").trim().toLowerCase();
var COVER_KINDS = Object.freeze(["tapparella", "tenda", "tenda_sole"]);
var COVER_KIND_LABELS = Object.freeze({
  tapparella: ["Tapparella", "Roller shutter"],
  tenda: ["Tenda", "Curtain"],
  tenda_sole: ["Tenda da sole", "Awning"]
});
var DA_DEVICE_CLASS = Object.freeze({
  shutter: "tapparella",
  blind: "tapparella",
  shade: "tapparella",
  curtain: "tenda",
  awning: "tenda_sole"
});
function declaredCoverKind(item = {}) {
  const declared = clean3(item.kind || item.cover_kind || item.type);
  return COVER_KINDS.includes(declared) ? declared : "";
}
function coverKind(item = {}, state = null) {
  const declared = declaredCoverKind(item);
  if (declared) return declared;
  const deviceClass = clean3(state?.attributes?.device_class);
  return DA_DEVICE_CLASS[deviceClass] || "tapparella";
}
function coverKindLabel(kind, locale2 = getLocale()) {
  const labels = COVER_KIND_LABELS[kind] || COVER_KIND_LABELS.tapparella;
  const code = locale2 === true ? "en" : locale2 === false ? SOURCE_LOCALE : locale2;
  return pick(labels[0], labels[1], code);
}
function paroleDelloStato(quale, code) {
  if (quale === "tenda_sole")
    return {
      open: pick("Tenda dispiegata", "Awning out", code),
      closed: pick("Tenda ritratta", "Awning in", code),
      opening: pick("Tenda che si dispiega", "Awning going out", code),
      closing: pick("Tenda che si ritrae", "Awning going in", code)
    };
  if (quale === "tenda")
    return {
      open: pick("Tenda aperta", "Curtain open", code),
      closed: pick("Tenda chiusa", "Curtain closed", code),
      opening: pick("Tenda in apertura", "Curtain opening", code),
      closing: pick("Tenda in chiusura", "Curtain closing", code)
    };
  if (quale === "finestra")
    return {
      open: pick("Finestra aperta", "Window open", code),
      closed: pick("Finestra chiusa", "Window closed", code)
    };
  return {
    open: pick("Tapparella aperta", "Shutter open", code),
    closed: pick("Tapparella chiusa", "Shutter closed", code),
    opening: pick("Tapparella in apertura", "Shutter opening", code),
    closing: pick("Tapparella in chiusura", "Shutter closing", code)
  };
}
var INFISSO = "finestra";
function coverStateLabel(kind, stato, locale2 = getLocale()) {
  const code = locale2 === true ? "en" : locale2 === false ? SOURCE_LOCALE : locale2;
  const chiesto = clean3(kind);
  const quale = chiesto === INFISSO || COVER_KINDS.includes(chiesto) ? chiesto : COVER_KINDS[0];
  return paroleDelloStato(quale, code)[clean3(stato)] || "";
}
var coverIsSideways = (kind) => kind === "tenda";
var coverIsAwning = (kind) => kind === "tenda_sole";
var COVER_SLOTS = Object.freeze([
  { campo: "entity", kind: "", giu: "down" },
  { campo: "tenda", kind: "tenda", giu: "tendaDown" },
  { campo: "tendaSole", kind: "tenda_sole", giu: "tendaSoleDown" }
]);
function coverEntries(item = {}) {
  const uscite = [];
  const viste = /* @__PURE__ */ new Set();
  for (const { campo, kind, giu } of COVER_SLOTS) {
    const entity = clean3(item?.[campo]);
    if (!entity || viste.has(entity)) continue;
    if (entity.toLowerCase().startsWith("binary_sensor.")) continue;
    viste.add(entity);
    uscite.push({
      entity,
      kind: kind || declaredCoverKind(item),
      down: coverDownRelay({ entity, down: item?.[giu] })
    });
  }
  return uscite;
}
function contoDelleAperture(righe = []) {
  const elenco2 = Array.isArray(righe) ? righe : [];
  const coperture = elenco2.filter((riga) => riga && !riga.soloSensore);
  const contatti = elenco2.filter((riga) => riga && riga.soloSensore);
  const alzate = coperture.filter((riga) => riga.open);
  const aperte = contatti.filter((riga) => riga.open);
  const soloMotori = coperture.length > 0 && contatti.length === 0;
  const miste = coperture.length > 0 && contatti.length > 0;
  const insieme = soloMotori ? coperture : contatti;
  return {
    coperture,
    contatti,
    alzate,
    aperte,
    soloMotori,
    miste,
    insieme,
    /* Quello che la tessera conta ed elenca: tutto cio' che e' aperto o su. */
    tutte: soloMotori ? alzate : miste ? [...aperte, ...alzate] : aperte,
    /* Quello che fa notizia: le ante aperte, o i motori se contatti non ce ne
     * sono. E' il conto che legge la pastiglia sotto il meteo. */
    contate: soloMotori ? alzate : aperte
  };
}
var SWITCH_RE = /^switch\.[a-z0-9_]+$/i;
var isRelayEntity = (entity) => SWITCH_RE.test(clean3(entity));
function coverDownRelay(item = {}) {
  const primo = clean3(item?.entity || item?.entities?.[0]);
  if (!isRelayEntity(primo)) return "";
  const giu = clean3(item?.down ?? item?.down_entity ?? item?.rele_giu);
  return isRelayEntity(giu) && giu !== primo ? giu : "";
}
var CHIAVE_SOGLIA_CHIUSA = "cd_tapparelle_soglia";
var SOGLIA_CHIUSA_MASSIMA = 50;
function coverClosedThreshold(raw) {
  if (raw === null || raw === void 0 || String(raw).trim() === "") return 0;
  const value = Number(raw);
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.max(0, Math.min(SOGLIA_CHIUSA_MASSIMA, value)));
}
function sogliaDellaCopertura(item, globale = 0) {
  const propria = item?.soglia;
  if (propria !== null && propria !== void 0 && String(propria).trim() !== "") {
    const valore = Number(propria);
    if (Number.isFinite(valore)) return coverClosedThreshold(valore);
  }
  return coverClosedThreshold(globale);
}
function coperturaAlzata(item, stato, sogliaDiCasa = 0) {
  const girata = versoInvertito(item);
  const parola = statoSecondoVerso(stato?.state, girata);
  if (parola === "opening") return true;
  const posizione = posizioneSecondoVerso(Number(stato?.attributes?.current_position), girata);
  return Number.isFinite(posizione) ? posizione > sogliaDellaCopertura(item, sogliaDiCasa) : parola === "open";
}
function coverClosedPercent(position) {
  const value = Number(position);
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, 100 - value));
}
function coverPresetPosition(item = {}) {
  const raw = item?.preset ?? item?.preset_position;
  if (raw === null || raw === void 0 || String(raw).trim() === "") return null;
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  return Math.round(Math.max(0, Math.min(100, value)));
}
var COVER_POSITION_STEP = 5;
function coverPositionChoices(preferred = null) {
  const values = [];
  for (let value = 100; value >= 0; value -= COVER_POSITION_STEP) values.push(value);
  if (preferred == null || values.includes(preferred)) return values;
  values.push(preferred);
  return values.sort((a, b) => b - a);
}
function relayCoverCommands(service, up, down = "") {
  const salita = clean3(up);
  if (!isRelayEntity(salita)) return [];
  const discesa = isRelayEntity(down) && clean3(down) !== salita ? clean3(down) : "";
  if (!discesa) {
    if (service === "stop_cover") return [];
    return [{ entity: salita, service: service === "open_cover" ? "turn_on" : "turn_off" }];
  }
  if (service === "stop_cover")
    return [
      { entity: salita, service: "turn_off" },
      { entity: discesa, service: "turn_off" }
    ];
  const sale = service === "open_cover";
  return [
    { entity: sale ? discesa : salita, service: "turn_off" },
    { entity: sale ? salita : discesa, service: "turn_on" }
  ];
}

// src/core/shutter-window.js
var clean4 = (value) => String(value ?? "").trim();
var CONTACT_KEYS = Object.freeze([
  "contact",
  "contact_entity",
  "window_entity",
  "opening_entity"
]);
function contactEntity(cover = {}) {
  for (const key of CONTACT_KEYS) {
    const value = clean4(cover[key]);
    if (value) return value;
  }
  const nellaTapparella = clean4(cover.entity);
  if (nellaTapparella.toLowerCase().startsWith("binary_sensor.")) return nellaTapparella;
  return "";
}
var INFERRIATA_KEYS = Object.freeze([
  "inferriata",
  "inferriata_entity",
  "grate_entity",
  "outer_contact"
]);
function inferriataEntity(cover = {}) {
  for (const key of INFERRIATA_KEYS) {
    const value = clean4(cover[key]);
    if (value) return value;
  }
  return "";
}
var APERTO = /^(on|open|opening|aperto|aperta|true|detected)$/i;
var CHIUSO = /^(off|closed|closing|chiuso|chiusa|false|clear)$/i;
function windowOpenFromState(state) {
  const value = clean4(state);
  if (APERTO.test(value)) return true;
  if (CHIUSO.test(value)) return false;
  return null;
}
function letturaContatto(reference, states, resolve) {
  if (!reference) return { entity: "", open: null, configured: false };
  let entity = reference;
  try {
    entity = clean4(resolve(reference)) || reference;
  } catch (_error) {
    entity = reference;
  }
  const snapshot = states?.[entity] || states?.[reference] || null;
  return { entity, open: windowOpenFromState(snapshot?.state), configured: true };
}
var STATI_SERRAMENTO = Object.freeze(["chiuso", "grata", "infisso", "aperto", "ignoto"]);
function statoDelSerramento(inferriata, infisso) {
  if (inferriata == null && infisso == null) return "ignoto";
  if (inferriata == null) return infisso ? "infisso" : "chiuso";
  if (infisso == null) return inferriata ? "grata" : "chiuso";
  if (inferriata && infisso) return "aperto";
  if (inferriata) return "grata";
  if (infisso) return "infisso";
  return "chiuso";
}
function serramentoModel(cover = {}, states = {}, resolve = (value) => value, invertiti) {
  const giraSe = (entity, aperta) => {
    if (!invertiti || aperta == null) return aperta;
    return invertiti.has(clean4(entity)) ? !aperta : aperta;
  };
  const infisso = letturaContatto(contactEntity(cover), states, resolve);
  const inferriata = letturaContatto(inferriataEntity(cover), states, resolve);
  infisso.open = giraSe(infisso.entity, infisso.open);
  inferriata.open = giraSe(inferriata.entity, inferriata.open);
  return {
    infisso,
    inferriata,
    /* Con la sola grata configurata lo stato lo dice lei; con la sola finestra
     * lo dice la finestra. Chiedere entrambe sarebbe pretendere una casella
     * che meta' delle case non ha. */
    stato: statoDelSerramento(
      inferriata.configured ? inferriata.open : null,
      infisso.configured ? infisso.open : null
    )
  };
}
function isWindowOnly(cover = {}) {
  return Boolean(contactEntity(cover) || inferriataEntity(cover)) && coverEntries(cover).length === 0;
}

// src/core/device-model.js
var SCHEMA_VERSION = 4;
var CLIMATE_HEAT_TOKENS = Object.freeze([
  "termo",
  "termostato",
  "thermostat",
  "heat",
  "heating",
  "caldo"
]);
var CLIMATE_PUMP_TOKENS = Object.freeze([
  "pompa",
  "pompa_di_calore",
  "heat_pump",
  "heatpump",
  "heat_cool",
  "both",
  "entrambi",
  "dual"
]);
function climaScalda({ stato = "", azione = "", tipo = "clima", zona = "" } = {}) {
  const fa = String(azione || "").toLowerCase();
  if (fa === "heating" || fa === "preheating") return true;
  if (fa === "cooling" || fa === "drying" || fa === "fan") return false;
  const modo = String(stato || "").toLowerCase();
  if (modo === "heat") return true;
  if (modo === "cool" || modo === "dry" || modo === "fan_only") return false;
  if (zona === "caldo") return true;
  if (zona === "freddo") return false;
  return canonicalClimateType(tipo) === "termo";
}
function canonicalClimateType(value) {
  const token = String(value ?? "").trim().toLowerCase();
  if (CLIMATE_HEAT_TOKENS.includes(token)) return "termo";
  if (CLIMATE_PUMP_TOKENS.includes(token)) return "pompa";
  return "clima";
}
var APPLIANCE_CATALOG = Object.freeze([
  { key: "lavatrice", it: "Lavatrice", en: "Washing machine" },
  { key: "lavastoviglie", it: "Lavastoviglie", en: "Dishwasher" },
  { key: "asciugatrice", it: "Asciugatrice", en: "Dryer" },
  { key: "forno", it: "Forno", en: "Oven" },
  { key: "microonde", it: "Microonde", en: "Microwave" },
  { key: "frigo", it: "Frigorifero", en: "Refrigerator" },
  { key: "congelatore", it: "Congelatore", en: "Freezer" },
  { key: "piano_cottura", it: "Piano cottura", en: "Cooktop" },
  { key: "cappa", it: "Cappa", en: "Hood" },
  { key: "ferro", it: "Ferro da stiro", en: "Iron" },
  { key: "aspirapolvere", it: "Aspirapolvere", en: "Vacuum cleaner" },
  { key: "robot", it: "Robot aspirapolvere", en: "Robot vacuum" },
  { key: "condizionatore", it: "Condizionatore", en: "Air conditioner" },
  { key: "ventilatore", it: "Ventilatore", en: "Fan" },
  { key: "scaldabagno", it: "Scaldabagno", en: "Water heater" },
  /* Il boiler d'accumulo NON e' lo scaldabagno a muro: e' il cilindrone a
   * pavimento del solare termico, e mancava proprio come voce. La chiave e'
   * «accumulo» perche' «boiler» da sola e' da sempre l'alias dello
   * scaldabagno; l'etichetta dice Boiler, come lo chiama chi ce l'ha. */
  { key: "accumulo", it: "Boiler", en: "Storage boiler" },
  { key: "tv", it: "TV", en: "TV" },
  { key: "caffe", it: "Caffettiera", en: "Coffee maker" },
  { key: "tostapane", it: "Tostapane", en: "Toaster" },
  { key: "bollitore", it: "Bollitore", en: "Kettle" },
  { key: "friggitrice", it: "Friggitrice ad aria", en: "Air fryer" },
  { key: "generico", it: "Altro", en: "Other" }
]);
var APPLIANCE_VISUAL_KEYS = Object.freeze(APPLIANCE_CATALOG.map((item) => item.key));
function cloneValue(value) {
  if (typeof globalThis.structuredClone === "function") return globalThis.structuredClone(value);
  if (value === void 0) return void 0;
  return JSON.parse(JSON.stringify(value));
}
var TYPE_ICONS = Object.freeze({
  appliance: "mdi:power-plug",
  forno: "mdi:stove",
  microwave: "mdi:microwave",
  microonde: "mdi:microwave",
  washer: "mdi:washing-machine",
  lavatrice: "mdi:washing-machine",
  washing_machine: "mdi:washing-machine",
  dryer: "mdi:tumble-dryer",
  asciugatrice: "mdi:tumble-dryer",
  dishwasher: "mdi:dishwasher",
  lavastoviglie: "mdi:dishwasher",
  oven: "mdi:stove",
  fridge: "mdi:fridge-outline",
  refrigerator: "mdi:fridge-outline",
  frigorifero: "mdi:fridge-outline",
  frigo: "mdi:fridge-outline",
  freezer: "mdi:snowflake",
  congelatore: "mdi:snowflake",
  cooktop: "mdi:stove",
  piano_cottura: "mdi:stove",
  hood: "mdi:air-filter",
  cappa: "mdi:air-filter",
  iron: "mdi:iron",
  ferro: "mdi:iron",
  vacuum: "mdi:vacuum",
  aspirapolvere: "mdi:vacuum",
  robot_vacuum: "mdi:robot-vacuum",
  robot: "mdi:robot-vacuum",
  boiler: "mdi:water-boiler",
  water_heater: "mdi:water-boiler",
  scaldabagno: "mdi:water-boiler",
  toaster: "mdi:toaster",
  tostapane: "mdi:toaster",
  /* I fornelli da banco (#71). I nomi in due lingue perche' questa tabella
   * legge il nome che l'apparecchio ha in Home Assistant, e quello lo scrive
   * chi abita la casa: «Friggitrice cucina» e «Air fryer» sono la stessa
   * macchina. */
  air_fryer: "mdi:air-fryer",
  airfryer: "mdi:air-fryer",
  friggitrice: "mdi:air-fryer",
  coffee_machine: "mdi:coffee-maker",
  coffee_maker: "mdi:coffee-maker",
  caffe: "mdi:coffee-maker",
  kettle: "mdi:kettle",
  bollitore: "mdi:kettle",
  television: "mdi:television",
  televisore: "mdi:television",
  tv: "mdi:television",
  air_conditioner: "mdi:air-conditioner",
  climatizzatore: "mdi:air-conditioner",
  condizionatore: "mdi:air-conditioner",
  fan: "mdi:fan",
  ventilatore: "mdi:fan",
  camera: "mdi:cctv",
  light: "mdi:lightbulb",
  climate: "mdi:thermostat",
  cover: "mdi:window-shutter",
  ev: "mdi:car-electric"
});
var LEGACY_NAMES = /^(generico|generic|other|altro|appliance)$/i;
var VISUAL_ALIASES = Object.freeze({
  oven: "forno",
  stove: "forno",
  washer: "lavatrice",
  washing_machine: "lavatrice",
  dishwasher: "lavastoviglie",
  dryer: "asciugatrice",
  fridge: "frigo",
  refrigerator: "frigo",
  frigorifero: "frigo",
  microwave: "microonde",
  freezer: "congelatore",
  cooktop: "piano_cottura",
  hob: "piano_cottura",
  hood: "cappa",
  iron: "ferro",
  vacuum: "aspirapolvere",
  vacuum_cleaner: "aspirapolvere",
  robot_vacuum: "robot",
  robot_aspirapolvere: "robot",
  air_conditioner: "condizionatore",
  climatizzatore: "condizionatore",
  fan: "ventilatore",
  boiler: "scaldabagno",
  water_heater: "scaldabagno",
  television: "tv",
  televisore: "tv",
  coffee: "caffe",
  coffee_machine: "caffe",
  coffee_maker: "caffe",
  caffettiera: "caffe",
  toaster: "tostapane",
  kettle: "bollitore",
  generic: "generico",
  other: "generico",
  altro: "generico",
  appliance: "generico"
});
function normalizedToken(value = "") {
  return String(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
function tokenContains(token, candidate) {
  return token === candidate || token.startsWith(`${candidate}_`) || token.endsWith(`_${candidate}`) || token.includes(`_${candidate}_`);
}
function applianceVisualKey(device = {}) {
  const dichiarati = [device?.visual_key, device?.device_type, device?.icon, device?.type].map((value) => canonicalApplianceVisualKey(value) || "").filter(Boolean);
  const preciso = dichiarati.find((key) => key !== "generico");
  if (preciso) return preciso;
  const dalNome = canonicalApplianceVisualKey(device?.name) || "";
  return dalNome || dichiarati[0] || "generico";
}
function canonicalApplianceVisualKey(value = "") {
  const token = normalizedToken(value);
  if (!token) return "";
  const direct = VISUAL_ALIASES[token] || token;
  if (APPLIANCE_VISUAL_KEYS.includes(direct)) return direct;
  const candidates = [
    ...Object.entries(VISUAL_ALIASES),
    ...APPLIANCE_VISUAL_KEYS.map((key) => [key, key])
  ].sort((a, b) => b[0].length - a[0].length);
  for (const [alias, key] of candidates) {
    if (key !== "generico" && tokenContains(token, alias)) return key;
  }
  return "";
}
function applianceCatalogLabel(value = "", locale2 = "it") {
  const key = canonicalApplianceVisualKey(value) || "generico";
  const item = APPLIANCE_CATALOG.find((entry) => entry.key === key);
  return pick(item?.it, item?.en, locale2) || item?.it || key;
}
function legacyVisualKey(input = {}, rawIcon = "", type = "") {
  const candidates = [input.visual_key, rawIcon, type, input.device_type, input.type, input.name].map(normalizedToken).filter(Boolean);
  let generic = "";
  for (const candidate of candidates) {
    const key = canonicalApplianceVisualKey(candidate);
    if (!key) continue;
    if (key !== "generico") return key;
    generic ||= key;
  }
  return generic;
}
function entityLabel(entityId = "") {
  return String(entityId).split(".").pop().replace(/[_-]+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase());
}
var APPLIANCE_BINDING_FIELDS = Object.freeze([
  "device_id",
  "integration",
  "integration_name",
  "device_name",
  "device_manufacturer",
  "device_model"
]);
var CAMPI_DECISI = new Map([
  /* Le coperture: le decide il ramo `covers`, slot per slot. */
  ["contact", ["covers"]],
  ["contact_entity", ["covers"]],
  ["inferriata", ["covers"]],
  ["kind", ["covers"]],
  ["preset", ["covers"]],
  ["soglia", ["covers"]],
  ...COVER_SLOTS.flatMap(
    ({ campo, giu }) => [campo, giu].filter(Boolean).map((nome) => [nome, ["covers"]])
  ),
  /* Le telecamere. */
  ["rtsp", ["cameras"]],
  /* Il flusso lo legge il ramo comune, per ogni sezione. */
  ["stream", true],
  ["stream_url", true],
  ["url", true],
  /* Il clima. */
  ["valvola", ["climate"]],
  /* E i nomi vecchi delle caselle di sempre.
   *
   * Il modello li legge e li versa nel nome canonico: `power` diventa
   * `power_entity`, `switch` diventa `control_entity`. Se li tenessimo anche
   * com'erano, una casella svuotata apposta risorgerebbe dal suo alias al giro
   * dopo — e' quello che era gia' successo alle foto delle auto, «si mescolano
   * da sole», per giorni. Il nome canonico c'e' sempre: questi hanno finito il
   * loro lavoro nel momento in cui sono stati letti. Valgono dove il ramo che
   * li versa gira davvero: gli apparecchi e i carichi. */
  ...[
    "power",
    "energy",
    "daily_energy",
    "energy_today",
    "monthly_energy",
    "total_energy",
    "history",
    "switch",
    "switch_entity",
    "light",
    "state",
    "temp_entity",
    "temp_entity_2",
    "remaining_time_entity",
    "problem_entity",
    "start_time_entity"
  ].map((nome) => [nome, ["appliances", "loads"]]),
  /* La foto dell'auto: il ramo `ev` la versa in `image` e `image_url`. */
  ["img", ["ev"]],
  /* E i nomi vecchi delle caselle del robot, per la stessa ragione delle altre.
   *
   * `normalizeRobot` li legge e li versa nei suoi: `map_entity` diventa
   * `mapEntity`, `commands` diventa `comandi`. Tenendoli anche com'erano, una
   * casella svuotata apposta risorgeva dal suo alias al giro dopo — la mappa
   * tolta tornava, e non c'era modo di levarla. Hanno finito il loro lavoro
   * nel momento in cui sono stati letti. */
  ...["map_entity", "battery_entity", "batteryEntity", "room_id", "commands", "entities"].map(
    (nome) => [nome, ["robots"]]
  )
]);
function ilModelloDecide(campo, sezione) {
  const dove = CAMPI_DECISI.get(campo);
  if (!dove) return false;
  return dove === true || dove.includes(sezione);
}
function valoreDaTenere(valore) {
  if (typeof valore === "string") return valore.trim() ? valore.trim() : void 0;
  if (typeof valore === "number") return Number.isFinite(valore) ? valore : void 0;
  if (typeof valore === "boolean") return valore;
  if (Array.isArray(valore)) return valore.length ? cloneValue(valore) : void 0;
  if (valore && typeof valore === "object" && Object.keys(valore).length) return cloneValue(valore);
  return void 0;
}
function conservaIlConfigurato(uscita = {}, ingresso = {}, sezione = "") {
  if (!ingresso || typeof ingresso !== "object" || Array.isArray(ingresso)) return uscita;
  for (const [campo, valore] of Object.entries(ingresso)) {
    if (campo in uscita || ilModelloDecide(campo, sezione)) continue;
    const tenuto = valoreDaTenere(valore);
    if (tenuto !== void 0) uscita[campo] = tenuto;
  }
  return uscita;
}
function deviceEntities(device = {}) {
  const explicit2 = [
    device.control_entity,
    device.power_entity,
    device.energy_entity,
    device.daily_energy_entity,
    device.monthly_energy_entity,
    device.total_energy_entity,
    device.history_entity,
    device.entity
  ];
  return [
    ...new Set(
      explicit2.concat(device.entities || []).map((value) => typeof value === "string" ? value : value?.entity).filter(Boolean)
    )
  ];
}
function getDeviceDisplayName(device = {}, states = {}, locale2 = "it") {
  const configured = String(device.name || "").trim();
  if (configured && !LEGACY_NAMES.test(configured)) return configured;
  for (const entity of deviceEntities(device)) {
    const friendly = String(states[entity]?.attributes?.friendly_name || "").trim();
    if (friendly) return friendly;
  }
  const derived = entityLabel(deviceEntities(device)[0]);
  return derived || pick("Dispositivo", "Device", locale2);
}
function getDeviceVisual(device = {}) {
  const image = String(device.image || device.image_url || "").trim();
  if (image) return { kind: "image", value: image };
  if (device.visual_type && device.visual_key)
    return { kind: device.visual_type, value: device.visual_key };
  const icon = String(device.icon || "").trim();
  if (/^mdi:[a-z0-9-]+$/i.test(icon)) return { kind: "icon", value: icon };
  const type = String(device.device_type || device.type || "").toLowerCase().trim();
  return { kind: "icon", value: TYPE_ICONS[type] || TYPE_ICONS[device.section] || "mdi:devices" };
}
function createId(section2 = "device", random = globalThis.crypto?.randomUUID?.()) {
  return `${section2}-${random || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;
}
function assignFiniteNumber(target, key, ...values) {
  for (const value of values) {
    if (value === "" || value == null) continue;
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
      target[key] = numeric;
      return;
    }
  }
}
function normalizeDevice(input = {}, section2, context = {}) {
  const entities = deviceEntities(input);
  const explicitRoomId = input.room_id || input.roomId || "";
  const legacyRoomRef = input.room || "";
  const matchedRoom = context.rooms?.find(
    (room) => room.id === legacyRoomRef || room.name === legacyRoomRef
  );
  const roomId = explicitRoomId || matchedRoom?.id || "";
  const stanzaDellId = context.rooms?.find((room) => room.id === roomId || room.name === roomId);
  const riferimentoLegacy = roomId && stanzaDellId && stanzaDellId.name !== legacyRoomRef && stanzaDellId.id !== legacyRoomRef ? stanzaDellId.name : roomId && !stanzaDellId && explicitRoomId && explicitRoomId !== legacyRoomRef ? "" : legacyRoomRef;
  const rawIcon = String(input.icon || "");
  const emoji = !rawIcon.startsWith("mdi:") && /[^\x00-\x7f]/.test(rawIcon) ? rawIcon : String(input.emoji_icon || "");
  const type = input.device_type || input.type || (!rawIcon.startsWith("mdi:") && !emoji ? rawIcon : "");
  const visualKey = legacyVisualKey(input, rawIcon, type);
  const name = LEGACY_NAMES.test(String(input.name || "").trim()) ? "" : String(input.name || "").trim();
  const image = String(input.image || input.image_url || "");
  const base = {
    id: String(input.id || createId(section2)),
    section: section2,
    name,
    icon: /^mdi:/i.test(rawIcon) ? rawIcon : "",
    image,
    image_url: image,
    visual_type: String(input.visual_type || (visualKey ? "asset" : "")),
    visual_key: String(visualKey || input.visual_key || ""),
    emoji_icon: emoji,
    room_id: String(roomId),
    /* Quello che l'utente ha scritto, non quello a cui siamo riusciti a
     * risolverlo.
     *
     * `room_id` viene dall'id della stanza trovata, e una stanza senza id — una
     * configurazione scritta a mano, o un salvataggio piu' vecchio dell'id —
     * lasciava `room_id` vuoto: l'assegnazione spariva senza che nessuno lo
     * dicesse, e il dispositivo finiva senza stanza pur avendone una scritta
     * accanto. Mezza dozzina di sezioni infatti leggono gia' `item.room ||
     * item.room_id`, aspettandosi che il riferimento originale ci sia ancora.
     * Adesso c'e'. Non sostituisce l'id: gli sta accanto, e serve solo a chi
     * l'id non lo trova. */
    room: String(riferimentoLegacy || ""),
    entities,
    enabled: input.enabled !== false,
    order: Number.isFinite(+input.order) ? +input.order : context.index || 0,
    metadata: { ...input.metadata || {} }
  };
  if (input.entity || entities[0]) base.entity = String(input.entity || entities[0]);
  const immagine = immaginePulita(input.immagine);
  if (immagine) base.immagine = immagine;
  if (section2 === "climate") {
    base.type = canonicalClimateType(input.type);
    if (input.valvola) base.valvola = String(input.valvola);
  }
  if (input.stream || input.stream_url || input.url)
    base.stream = String(input.stream || input.stream_url || input.url);
  if (section2 === "cameras") {
    const rtsp = String(input.rtsp || "").trim();
    if (rtsp) base.rtsp = rtsp;
    if (input.vivo !== void 0 && input.vivo !== null && input.vivo !== "")
      base.vivo = input.vivo === true || input.vivo === "true" || input.vivo === 1 || input.vivo === "1";
  }
  if (section2 === "covers") {
    const contact = contactEntity(input);
    if (contact) base.contact = contact;
    const inferriata = inferriataEntity(input);
    if (inferriata) base.inferriata = inferriata;
    const kind = declaredCoverKind(input);
    if (kind) base.kind = kind;
    for (const { campo, giu } of COVER_SLOTS) {
      if (campo !== "entity") {
        const entity = String(input?.[campo] ?? "").trim();
        if (entity) base[campo] = entity;
      }
      if (!giu || giu === "down") continue;
      const discesa = String(input?.[giu] ?? "").trim();
      if (discesa) base[giu] = discesa;
    }
    const preset = coverPresetPosition(input);
    if (preset != null) base.preset = preset;
    const down = coverDownRelay(input);
    if (down) base.down = down;
    const sogliaScritta = input?.soglia;
    if (sogliaScritta !== null && sogliaScritta !== void 0 && String(sogliaScritta).trim()) {
      const quota = Number(sogliaScritta);
      if (Number.isFinite(quota)) base.soglia = coverClosedThreshold(quota);
    }
  }
  if (input.threshold_run != null) base.metadata.threshold_run = +input.threshold_run;
  if (input.threshold_standby != null) base.metadata.threshold_standby = +input.threshold_standby;
  if (section2 === "ev") {
    const legacy = cloneValue(input) || {};
    const overrideSource = input.ov && typeof input.ov === "object" && !Array.isArray(input.ov) ? input.ov : input.overrides && typeof input.overrides === "object" && !Array.isArray(input.overrides) ? input.overrides : {};
    const evImage = input.img !== void 0 && input.img !== null ? String(input.img) : String(input.image || input.image_url || "");
    return {
      ...legacy,
      ...base,
      name: base.name || String(input.name || "").trim(),
      icon: base.icon || String(input.icon || ""),
      image: evImage,
      image_url: evImage,
      img: evImage,
      brand: String(input.brand || ""),
      ov: cloneValue(overrideSource),
      overrides: cloneValue(overrideSource)
    };
  }
  if (section2 === "appliances" || section2 === "loads") {
    Object.assign(base, {
      power_entity: input.power_entity || input.power || "",
      energy_entity: input.energy_entity || input.energy || "",
      daily_energy_entity: input.daily_energy_entity || input.daily_energy || input.energy_today || "",
      monthly_energy_entity: input.monthly_energy_entity || input.monthly_energy || "",
      total_energy_entity: input.total_energy_entity || input.total_energy || "",
      history_entity: input.history_entity || input.history || "",
      control_entity: input.control_entity || input.switch_entity || input.switch || input.light || "",
      state_entity: input.state_entity || input.state || "",
      show_in_report: input.show_in_report !== false,
      show_in_dashboard: input.show_in_dashboard !== false,
      /* Il tasto acceso/spento della card si puo' togliere per apparecchio:
       * «aggiungere la possibilita' di disabilitare lo switch on/off» — c'e'
       * chi mappa l'interruttore per leggere lo stato ma non vuole che il
       * frigo si spenga da una card. Il campo passa di qui o sparisce alla
       * prima normalizzazione, come e' gia' successo tre volte. */
      switch_disabled: input.switch_disabled === true,
      report_label: String(input.report_label || ""),
      report_icon: String(input.report_icon || emoji),
      report_entity: String(input.report_entity || ""),
      report_order: Number.isFinite(+input.report_order) ? +input.report_order : context.index || 0,
      category: String(input.category || type || (section2 === "loads" ? "secondary" : "appliance")),
      device_type: String(type || (section2 === "loads" ? "secondary" : "appliance")).toLowerCase(),
      // Appliance card (showcase) contract: countdown, temperature, alarm and
      // last-cycle sources are first-class persisted fields, so the section
      // renderer and the config editor share one canonical schema.
      remaining_entity: input.remaining_entity || input.remaining_time_entity || "",
      cycle_duration_entity: input.cycle_duration_entity || "",
      temperature_entity: input.temperature_entity || input.temp_entity || "",
      /* Un frigorifero smart ne pubblica cinque, di temperature: ambiente,
       * obiettivo e attuale del frigo, obiettivo e attuale del congelatore.
       * Due sono quelle che si guardano, e con una casella sola se ne poteva
       * dire una. */
      temperature_entity_2: input.temperature_entity_2 || input.temp_entity_2 || "",
      alert_entity: input.alert_entity || input.problem_entity || "",
      last_start_entity: input.last_start_entity || input.start_time_entity || "",
      last_duration_entity: input.last_duration_entity || "",
      last_energy_entity: input.last_energy_entity || "",
      last_cost_entity: input.last_cost_entity || ""
    });
    const impianto = String(input[LOAD_PLANT_FIELD] ?? "").trim();
    if (impianto) base[LOAD_PLANT_FIELD] = impianto;
    assignFiniteNumber(base, "threshold_run", input.threshold_run, input.metadata?.threshold_run);
    assignFiniteNumber(
      base,
      "threshold_standby",
      input.threshold_standby,
      input.metadata?.threshold_standby
    );
    assignFiniteNumber(base, "cycle_minutes", input.cycle_minutes);
    assignFiniteNumber(base, "off_delay_minutes", input.off_delay_minutes);
    assignFiniteNumber(base, "temp_min", input.temp_min);
    assignFiniteNumber(base, "temp_max", input.temp_max);
    assignFiniteNumber(base, "max_power", input.max_power);
    assignFiniteNumber(base, "price_kwh", input.price_kwh);
    for (const key of APPLIANCE_BINDING_FIELDS) {
      const value = String(input[key] ?? "").trim();
      if (value) base[key] = value;
    }
    const deviceEntityIds = [
      ...new Set(
        (Array.isArray(input.device_entities) ? input.device_entities : []).map((value) => String(typeof value === "string" ? value : value?.entity_id || "").trim()).filter((value) => value.includes("."))
      )
    ];
    if (deviceEntityIds.length) base.device_entities = deviceEntityIds;
  }
  const { immagine: _grezza, ...resto } = input;
  return conservaIlConfigurato(base, resto, section2);
}

// src/core/scrivere-se-cambia.js
function attributoSeCambia(nodo, nome, valore) {
  if (!nodo?.getAttribute) return false;
  const testo2 = String(valore ?? "");
  if (nodo.getAttribute(nome) === testo2) return false;
  nodo.setAttribute(nome, testo2);
  return true;
}
function classeSeCambia(nodo, classe, acceso) {
  const lista = nodo?.classList;
  if (!lista) return false;
  if (lista.contains(classe) === Boolean(acceso)) return false;
  if (acceso) lista.add(classe);
  else lista.remove(classe);
  return true;
}

// src/core/catalogo-disegni.js
var CORPI = Object.freeze({
  home: `${PANNELLO}<path ${SCOCCA} d="M48 12 14 41v39a6 6 0 0 0 6 6h56a6 6 0 0 0 6-6V41z"/><path ${FRONTALE} d="M40 56h16v30H40z"/><rect ${VETRO} x="24" y="48" width="12" height="12" rx="3"/><rect ${VETRO} x="60" y="48" width="12" height="12" rx="3"/><circle ${ACCENTO} cx="52" cy="71" r="2.6"/>`,
  lights: `${PANNELLO}<path ${CALDO} d="M48 12c14 0 23 10 23 22 0 9-5 13-8 19H33c-3-6-8-10-8-19 0-12 9-22 23-22Z"/><path ${SCOCCA} d="M33 58h30v8H33z" rx="3"/><rect ${SCOCCA} x="35" y="68" width="26" height="7" rx="3"/><rect ${SCOCCA} x="38" y="77" width="20" height="7" rx="3"/><path ${TRATTO_CHIARO} d="M41 30c3-4 8-6 13-5"/>`,
  "lights-group": `${PANNELLO}<path ${CALDO} d="M31 15c10 0 16 7 16 15 0 6-3 9-5 13H20c-2-4-5-7-5-13 0-8 6-15 16-15Z"/><rect ${SCOCCA} x="21" y="45" width="20" height="6" rx="3"/><rect ${SCOCCA} x="24" y="53" width="14" height="5" rx="2.5"/><path ${CALDO} d="M67 34c10 0 16 7 16 15 0 6-3 9-5 13H56c-2-4-5-7-5-13 0-8 6-15 16-15Z"/><rect ${SCOCCA} x="57" y="64" width="20" height="6" rx="3"/><rect ${SCOCCA} x="60" y="72" width="14" height="5" rx="2.5"/>`,
  radiator: `${PANNELLO}<rect ${SCOCCA} x="14" y="22" width="68" height="52" rx="10"/><rect ${FRONTALE} x="22" y="29" width="7" height="38" rx="3.5"/><rect ${FRONTALE} x="34" y="29" width="7" height="38" rx="3.5"/><rect ${FRONTALE} x="46" y="29" width="7" height="38" rx="3.5"/><rect ${FRONTALE} x="58" y="29" width="7" height="38" rx="3.5"/><rect ${ACCENTO} x="70" y="29" width="7" height="38" rx="3.5"/><path ${TRATTO} d="M26 80h44"/>`,
  security: `${PANNELLO}<path ${SCOCCA} d="M48 10 18 22v24c0 18 12 32 30 40 18-8 30-22 30-40V22z"/><path ${TRATTO_CHIARO} d="M34 47l10 11 19-21"/>`,
  /* La porta, che non c'era.
   *
   * C'era solo il cancello, e teneva per se' anche l'emoji della porta: chi
   * configurava una porta si ritrovava le stecche del cancello. */
  door: `${PANNELLO}<rect ${SCOCCA} x="24" y="12" width="48" height="72" rx="8"/><rect ${FRONTALE} x="31" y="19" width="34" height="58" rx="5"/><circle ${ACCENTO} cx="58" cy="50" r="3.6"/><path ${TRATTO_CHIARO} d="M38 26h20M38 34h20"/>`,
  gate: `${PANNELLO}<rect ${SCOCCA} x="12" y="24" width="8" height="56" rx="4"/><rect ${SCOCCA} x="76" y="24" width="8" height="56" rx="4"/><rect ${FRONTALE} x="24" y="34" width="48" height="38" rx="6"/><path ${TRATTO} d="M32 34v38M42 34v38M52 34v38M62 34v38M24 53h48"/>`,
  shutters: `${PANNELLO}<rect ${SCOCCA} x="14" y="14" width="68" height="66" rx="10"/><rect ${FRONTALE} x="21" y="21" width="54" height="52" rx="6"/><path ${TRATTO} d="M25 31h46M25 41h46M25 51h46M25 61h46"/><rect ${ACCENTO} x="38" y="76" width="20" height="6" rx="3"/>`,
  scene: `${PANNELLO}<rect ${SCOCCA} x="12" y="30" width="72" height="50" rx="9"/><path ${FRONTALE} d="M12 30l14-14h12L24 30zM40 30l14-14h12L52 30zM68 30l14-14h2v14z"/><path ${ACCENTO} d="M42 46l20 11-20 11z"/>`,
  script: `${PANNELLO}<rect ${SCOCCA} x="18" y="12" width="52" height="72" rx="10"/><rect ${FRONTALE} x="25" y="19" width="38" height="58" rx="6"/><path ${TRATTO} d="M32 30h24M32 40h24M32 50h14"/><circle ${ACCENTO} cx="66" cy="66" r="15"/><path ${TRATTO_CHIARO} d="M62 60l10 6-10 6z"/>`,
  toggle: `${PANNELLO}<rect ${SCOCCA} x="12" y="32" width="72" height="34" rx="17"/><circle ${FRONTALE} cx="66" cy="49" r="12"/><circle ${ACCENTO} cx="66" cy="49" r="5"/><path ${TRATTO_CHIARO} d="M26 43v12"/>`,
  power: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="50" r="32"/><path ${TRATTO_CHIARO} stroke-width="7" d="M48 28v20"/><path ${TRATTO_ACCENTO} stroke-width="7" d="M33 39a19 19 0 1 0 30 0"/>`,
  ev: `${PANNELLO}<path ${SCOCCA} d="M20 56l6-16a8 8 0 0 1 7-5h26a8 8 0 0 1 7 5l6 16v14a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5v-3H34v3a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z"/><path ${FRONTALE} d="M30 42h36l4 11H26z"/><circle ${VETRO} cx="32" cy="62" r="4"/><circle ${VETRO} cx="64" cy="62" r="4"/><path ${CALDO} d="M50 14l-9 14h7l-3 11 11-15h-7z"/>`,
  /* La moto (#75): di profilo, perche' una moto vista di fronte non la
   * riconosce nessuno. Tutto a masse piene e niente tratti sottili — a
   * trentaquattro pixel, che e' la misura vera nella riga della scheda, un
   * tratto da tre si perde e resta una bicicletta. */
  moto: `${PANNELLO}<circle ${SCOCCA} cx="30" cy="68" r="16"/><circle ${SPENTO} cx="30" cy="68" r="6.5"/><circle ${SCOCCA} cx="68" cy="68" r="16"/><circle ${SPENTO} cx="68" cy="68" r="6.5"/><path ${SCOCCA} d="M30 68 46 44h14l10 24H56l-7-10H40z"/><path ${SCOCCA} d="M36 41h26a5 5 0 0 1 5 5v8H36a5 5 0 0 1-5-5v-3a5 5 0 0 1 5-5z"/><rect ${ACCENTO} x="28" y="32" width="22" height="9" rx="4.5"/><path ${SCOCCA} d="M64 30h18a3.5 3.5 0 0 1 0 7h-7l-4 29h-7l5-33a3.5 3.5 0 0 1 3.5-3z"/>`,
  water: `${PANNELLO}<path ${VETRO} d="M48 12c14 18 22 29 22 38a22 22 0 0 1-44 0c0-9 8-20 22-38Z"/><path ${TRATTO_CHIARO} d="M37 52c0 8 5 13 11 14"/>`,
  camera: `${PANNELLO}<rect ${SCOCCA} x="12" y="28" width="56" height="40" rx="9"/><path ${SCOCCA} d="M68 42l16-9v30l-16-9z"/><circle ${FRONTALE} cx="34" cy="48" r="12"/><circle ${VETRO} cx="34" cy="48" r="6"/><circle ${ACCENTO} cx="57" cy="37" r="3.2"/>`,
  bell: `${PANNELLO}<path ${SCOCCA} d="M48 14a20 20 0 0 1 20 20v18l6 10H22l6-10V34a20 20 0 0 1 20-20Z"/><rect ${FRONTALE} x="34" y="36" width="28" height="10" rx="5"/><path ${ACCENTO} d="M40 68h16a8 8 0 0 1-16 0Z"/><circle ${ACCENTO} cx="48" cy="12" r="4"/>`,
  star: `${PANNELLO}<path ${CALDO} d="M48 14l10 21 23 3-17 16 4 23-20-11-20 11 4-23-17-16 23-3z"/><path ${TRATTO_CHIARO} d="M42 34l6-12 6 12"/>`,
  "heat-pump": `${PANNELLO}<rect ${SCOCCA} x="12" y="22" width="72" height="52" rx="10"/><circle ${FRONTALE} cx="48" cy="48" r="19"/><path ${ACCENTO} d="M48 34c8-2 12 4 10 9-2 4-7 3-10-1zM60 52c2 8-4 12-9 10-4-2-3-7 1-10zM36 52c-4 6-1 12 4 12 4 0 6-4 5-9z"/><circle ${SCOCCA} cx="48" cy="48" r="4"/><path ${TRATTO} d="M22 80h52"/>`,
  "floor-heating": `${PANNELLO}<rect ${SCOCCA} x="12" y="46" width="72" height="34" rx="8"/><path ${TRATTO_CHIARO} d="M22 72c0-8 8-8 8-16s8-8 8 0 8 8 8 16"/><path ${TRATTO_ACCENTO} d="M54 72c0-8 8-8 8-16s8-8 8 0"/><path ${CALDO} d="M40 14c6 6 8 11 5 16 5-1 8-5 8-10 6 6 8 13 4 19H33c-4-8-1-19 7-25Z"/>`,
  grill: `${PANNELLO}<path ${SCOCCA} d="M16 42h64a32 32 0 0 1-64 0Z"/><path ${TRATTO} d="M28 68l6-14M68 68l-6-14M48 72V56"/><path ${CALDO} d="M48 10c5 5 6 10 4 14 4-1 6-4 6-8 5 5 6 11 3 16H37c-3-7-1-16 11-22Z"/><path ${TRATTO_CHIARO} d="M26 42h44"/>`,
  dehumidifier: `${PANNELLO}<rect ${SCOCCA} x="20" y="12" width="56" height="72" rx="12"/><rect ${FRONTALE} x="27" y="19" width="42" height="28" rx="7"/><path ${VETRO} d="M48 24c7 9 11 14 11 19a11 11 0 0 1-22 0c0-5 4-10 11-19Z"/><path ${TRATTO_CHIARO} d="M31 58h34M31 68h34"/><circle ${ACCENTO} cx="65" cy="76" r="3.2"/>`,
  computer: `${PANNELLO}<rect ${SCOCCA} x="10" y="18" width="76" height="50" rx="9"/><rect ${VETRO} x="17" y="25" width="62" height="36" rx="5"/><path ${SCOCCA} d="M40 68h16v8H40z"/><rect ${SCOCCA} x="28" y="76" width="40" height="7" rx="3.5"/><path ${TRATTO_ACCENTO} d="M27 35h20M27 44h30"/>`,
  server: `${PANNELLO}<rect ${SCOCCA} x="14" y="14" width="68" height="22" rx="7"/><rect ${SCOCCA} x="14" y="42" width="68" height="22" rx="7"/><rect ${SCOCCA} x="14" y="70" width="68" height="16" rx="7"/><circle ${VERDE} cx="26" cy="25" r="3.4"/><circle ${VERDE} cx="26" cy="53" r="3.4"/><circle ${ACCENTO} cx="26" cy="78" r="3.4"/><path ${TRATTO_CHIARO} d="M40 25h30M40 53h30M40 78h22"/>`,
  router: `${PANNELLO}<rect ${SCOCCA} x="14" y="52" width="68" height="26" rx="9"/><circle ${VERDE} cx="27" cy="65" r="3.4"/><circle ${ACCENTO} cx="39" cy="65" r="3.4"/><path ${TRATTO} d="M62 52V34M74 52V38"/><path ${TRATTO_ACCENTO} d="M30 40c5-6 12-10 20-10M24 30c8-9 18-14 30-14"/>`,
  printer: `${PANNELLO}<rect ${FRONTALE} x="28" y="12" width="40" height="20" rx="4"/><rect ${SCOCCA} x="14" y="30" width="68" height="34" rx="9"/><circle ${ACCENTO} cx="26" cy="42" r="3.4"/><path ${TRATTO_CHIARO} d="M40 42h30"/><rect ${FRONTALE} x="28" y="60" width="40" height="24" rx="4"/><path ${TRATTO} d="M36 68h24M36 76h16"/>`,
  solar: `${PANNELLO}<circle ${CALDO} cx="70" cy="24" r="11"/><path ${SCOCCA} d="M22 76l14-38h38l-8 38z"/><path ${TRATTO_CHIARO} d="M34 57h40M45 38l-8 38M60 38l-6 38"/><path ${TRATTO} d="M30 84h44"/>`,
  battery: `${PANNELLO}<rect ${SCOCCA} x="18" y="20" width="60" height="60" rx="11"/><rect ${SCOCCA} x="38" y="12" width="20" height="9" rx="4"/><rect ${VERDE} x="25" y="45" width="46" height="28" rx="6"/><path ${CALDO} d="M52 28l-13 20h9l-3 14 14-20h-9z"/>`,
  /* L'addolcitore (#570): il bidone del sale, con la sua finestrella.
   *
   * «Ho un sensore che mi controlla lo stato in % e in cm del livello del sale
   * addolcitore. Sarebbe possibile integrarlo da qualche parte?» Una tessera
   * ce l'ha gia' — «In evidenza» — ma un disegno suo no, e senza disegno
   * l'unica scelta era un'emoji di sistema in mezzo alle scocche. La finestra
   * con dentro il livello e' esattamente la cosa che quel sensore misura. */
  softener: `${PANNELLO}<rect ${SCOCCA} x="26" y="20" width="44" height="64" rx="12"/><rect ${SCOCCA} x="32" y="12" width="32" height="12" rx="6"/><rect ${FRONTALE} x="35" y="32" width="26" height="44" rx="7"/><rect ${VETRO} x="35" y="54" width="26" height="22" rx="7"/><circle ${ACCENTO} cx="42" cy="50" r="3"/><circle ${ACCENTO} cx="50" cy="45" r="2.4"/><circle ${ACCENTO} cx="56" cy="51" r="2.6"/><path ${TRATTO_CHIARO} d="M40 66h16"/>`,
  pump: `${PANNELLO}<circle ${SCOCCA} cx="44" cy="50" r="27"/><circle ${FRONTALE} cx="44" cy="50" r="16"/><path ${ACCENTO} d="M44 38c7 0 11 5 10 10l-10 2zM56 56c-3 6-9 8-13 5l6-9zM32 56c-4-5-3-11 2-13l4 9z"/><circle ${SCOCCA} cx="44" cy="50" r="4"/><rect ${SCOCCA} x="66" y="34" width="14" height="14" rx="4"/><path ${TRATTO} d="M20 82h56"/>`,
  /* I contatori di casa (#115, #135, #137): il contatore con la sua finestra
   * delle cifre, il manometro della pressione, la fiamma del gas. Il gas aveva
   * solo il rilevatore di fughe — «gas» porta al fumo, ed è giusto lì — e un
   * contatore da cui si legge la bolletta non è un allarme. */
  meter: `${PANNELLO}<rect ${SCOCCA} x="8" y="42" width="14" height="14" rx="4"/><rect ${SCOCCA} x="74" y="42" width="14" height="14" rx="4"/><circle ${SCOCCA} cx="48" cy="49" r="30"/><circle ${FRONTALE} cx="48" cy="49" r="22"/><rect ${SCOCCA} x="33.5" y="34" width="29" height="11" rx="3"/><rect ${FRONTALE} x="35.5" y="36" width="5.5" height="7" rx="1.5"/><rect ${FRONTALE} x="42.5" y="36" width="5.5" height="7" rx="1.5"/><rect ${FRONTALE} x="49.5" y="36" width="5.5" height="7" rx="1.5"/><rect ${ACCENTO} x="56.5" y="36" width="4.5" height="7" rx="1.5"/><path ${ACCENTO} d="M48 51c4 5 6.5 8 6.5 11a6.5 6.5 0 0 1-13 0c0-3 2.5-6 6.5-11Z"/>`,
  gauge: `${PANNELLO}<rect ${SCOCCA} x="42" y="70" width="12" height="14" rx="3"/><rect ${SCOCCA} x="34" y="80" width="28" height="7" rx="3.5"/><circle ${SCOCCA} cx="48" cy="44" r="30"/><circle ${FRONTALE} cx="48" cy="44" r="23"/><path ${TRATTO} d="M35 57a18 18 0 1 1 26 0"/><path ${TRATTO_ACCENTO} d="M48 44 60 32"/><circle ${SCOCCA} cx="48" cy="44" r="4.5"/>`,
  /* Il boiler dell'acqua calda: il serbatoio alto e tondo, il termometro a
   * quadrante in cima, la goccia calda sul frontale, i due tubi e i piedini.
   *
   * «Icona boiler: che c'entra con il bidone?» La finestra del solare termico
   * metteva il boiler come 🛢️, il fusto del petrolio — l'unica cosa che un
   * accumulo d'acqua calda non e'. Qui c'e' il serbatoio vero, nella scocca
   * blu notte come il termosifone e il manometro accanto. */
  boiler: `${PANNELLO}<path ${TRATTO} d="M66 34h14M66 64h14"/><rect ${SCOCCA} x="26" y="9" width="44" height="74" rx="21"/><circle ${FRONTALE} cx="48" cy="25" r="8.5"/><path ${TRATTO_ACCENTO} d="M48 25l4.5-4.5"/><circle ${SCOCCA} cx="48" cy="25" r="2"/><rect ${FRONTALE} x="33" y="39" width="30" height="36" rx="13"/><path ${CALDO} d="M48 44c6.5 7.5 9.5 12 9.5 16.5a9.5 9.5 0 0 1-19 0c0-4.5 3-9 9.5-16.5Z"/><path ${TRATTO_CHIARO} stroke-width="2.4" d="M44.5 61.5a4 4 0 0 0 3 3.6"/><path ${TRATTO} d="M35 83v6M61 83v6"/>`,
  flame: `${PANNELLO}<rect ${SCOCCA} x="22" y="70" width="52" height="10" rx="5"/><rect ${SCOCCA} x="30" y="80" width="36" height="6" rx="3"/><path ${ACCENTO} d="M48 12c10 12 18 22 18 34 0 11-8 20-18 20s-18-9-18-20c0-8 5-14 9-19 1 6 4 9 7 10-2-9 0-17 2-25Z"/><path ${VETRO} d="M48 36c5 6 8 11 8 16a8 8 0 0 1-16 0c0-5 3-10 8-16Z"/>`,
  /* La pianta in vaso (#159): tre foglie e il vaso. Il catalogo aveva il fiore
   * e il giardino, ma un ficus in salotto non è né l'uno né l'altro. */
  plant: `${PANNELLO}<path fill="none" stroke="#22c55e" stroke-width="3" stroke-linecap="round" d="M48 56V34"/><path ${VERDE} d="M47 52C44 40 36 34 24 34c2 11 10 18 23 18Z"/><path ${VERDE} d="M49 46c2-13 11-21 24-22-1 13-10 21-24 22Z"/><path ${VERDE} d="M48 36c-6-8-6-18 0-24 6 6 6 16 0 24Z"/><rect ${SCOCCA} x="28" y="56" width="40" height="9" rx="4"/><path ${SCOCCA} d="M32 63h32l-4 21H36Z"/><path ${TRATTO_CHIARO} d="M39 69l1.6 10"/>`,
  /* L'acquario (#127): la vasca con l'acqua, la sabbia, due foglie e il pesce.
   * Non è l'acqua di casa — quella è la goccia — ma la vasca che si guarda. */
  aquarium: `${PANNELLO}<rect ${SCOCCA} x="12" y="20" width="72" height="56" rx="9"/><rect ${VETRO} x="18" y="30" width="60" height="40" rx="4"/><path ${TRATTO_CHIARO} d="M23 35h50"/><path ${SPENTO} d="M18 64h60v2a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4Z"/><path ${VERDE} d="M27 65c-1-9 1-17 6-23-1 8-1 15 0 23Z"/><path ${VERDE} d="M33 65c1-7 4-12 9-15-3 5-4 10-4 15Z"/><path ${CALDO} d="M44 50c5-6 14-6 19 0-5 6-14 6-19 0Z"/><path ${CALDO} d="M63 50l7-5v10Z"/><circle ${SCOCCA} cx="49" cy="49" r="1.7"/><circle ${FRONTALE} cx="70" cy="43" r="2.2"/><circle ${FRONTALE} cx="66" cy="38.5" r="1.5"/><rect ${SCOCCA} x="20" y="76" width="56" height="8" rx="4"/>`,
  irrigation: `${PANNELLO}<rect ${SCOCCA} x="42" y="44" width="12" height="38" rx="5"/><rect ${SCOCCA} x="28" y="76" width="40" height="8" rx="4"/><path ${TRATTO_ACCENTO} d="M30 42c4-10 12-16 18-16s14 6 18 16"/><path ${VETRO} d="M24 30c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8Z"/><path ${VETRO} d="M72 30c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8Z"/><path ${VETRO} d="M48 14c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8Z"/>`,
  sauna: `${PANNELLO}<rect ${SCOCCA} x="20" y="44" width="56" height="40" rx="10"/><circle ${SPENTO} cx="36" cy="56" r="6"/><circle ${SPENTO} cx="50" cy="53" r="7"/><circle ${SPENTO} cx="63" cy="57" r="6"/><rect ${ACCENTO} x="28" y="68" width="40" height="8" rx="4"/><path ${CALDO} d="M38 34c5-5 6-10 4-14 6 3 9 9 8 14 3-2 4-5 4-8 4 4 6 9 4 14H36z"/>`,
  lift: `${PANNELLO}<rect ${SCOCCA} x="16" y="12" width="64" height="72" rx="10"/><rect ${FRONTALE} x="24" y="20" width="22" height="56" rx="5"/><rect ${FRONTALE} x="50" y="20" width="22" height="56" rx="5"/><path ${TRATTO_ACCENTO} d="M35 44l-6 8h12zM61 52l6-8H55z"/>`,
  /* ── le stanze ──────────────────────────────────────────────────────── */
  "room-living": `${PANNELLO}<path ${SCOCCA} d="M16 46c0-7 5-12 12-12h40c7 0 12 5 12 12v6H16z"/><rect ${SCOCCA} x="10" y="50" width="76" height="24" rx="8"/><rect ${FRONTALE} x="24" y="38" width="20" height="12" rx="4"/><rect ${FRONTALE} x="52" y="38" width="20" height="12" rx="4"/><path ${TRATTO} d="M22 74v8M74 74v8"/>`,
  "room-bedroom": `${PANNELLO}<path ${SCOCCA} d="M12 74V32a4 4 0 0 1 8 0v10h48c9 0 16 7 16 16v16z"/><rect ${FRONTALE} x="24" y="30" width="26" height="14" rx="6"/><rect ${VETRO} x="20" y="48" width="56" height="12" rx="5"/><path ${TRATTO} d="M16 74v8M80 74v8"/>`,
  "room-kids": `${PANNELLO}<circle ${SCOCCA} cx="48" cy="38" r="18"/><circle ${SCOCCA} cx="30" cy="24" r="8"/><circle ${SCOCCA} cx="66" cy="24" r="8"/><circle ${FRONTALE} cx="41" cy="36" r="3.4"/><circle ${FRONTALE} cx="55" cy="36" r="3.4"/><path ${TRATTO_CHIARO} d="M42 46c4 3 8 3 12 0"/><path ${SCOCCA} d="M30 60h36a10 10 0 0 1 10 10v14H20V70a10 10 0 0 1 10-10Z"/>`,
  "room-nursery": `${PANNELLO}<circle ${SCOCCA} cx="48" cy="44" r="26"/><circle ${FRONTALE} cx="39" cy="42" r="3.6"/><circle ${FRONTALE} cx="57" cy="42" r="3.6"/><path ${TRATTO_CHIARO} d="M39 54c5 4 13 4 18 0"/><path ${CALDO} d="M48 12c4 0 7 3 7 6h-14c0-3 3-6 7-6Z"/><path ${TRATTO} d="M26 78h44"/>`,
  "room-bathroom": `${PANNELLO}<path ${TRATTO} d="M48 14v18"/><path ${SCOCCA} d="M30 30h36a6 6 0 0 1 0 12H30a6 6 0 0 1 0-12Z"/><circle ${VETRO} cx="34" cy="54" r="3.4"/><circle ${VETRO} cx="48" cy="60" r="3.4"/><circle ${VETRO} cx="62" cy="54" r="3.4"/><circle ${VETRO} cx="41" cy="70" r="3.4"/><circle ${VETRO} cx="55" cy="70" r="3.4"/><path ${TRATTO_ACCENTO} d="M26 82h44"/>`,
  "room-wc": `${PANNELLO}<rect ${SCOCCA} x="26" y="14" width="44" height="20" rx="6"/><circle ${ACCENTO} cx="60" cy="24" r="4"/><path ${SCOCCA} d="M24 38h48v10a24 24 0 0 1-24 24 24 24 0 0 1-24-24z"/><path ${FRONTALE} d="M31 44h34v4a17 17 0 0 1-34 0z"/><rect ${SCOCCA} x="34" y="74" width="28" height="9" rx="4"/>`,
  "room-dining": `${PANNELLO}<rect ${SCOCCA} x="12" y="42" width="72" height="10" rx="5"/><path ${TRATTO} d="M22 52v26M74 52v26"/><path ${SCOCCA} d="M28 14h8v28h-8z"/><path ${SCOCCA} d="M60 14h8v28h-8z"/><circle ${FRONTALE} cx="48" cy="30" r="10"/><path ${TRATTO_ACCENTO} d="M30 62h36"/>`,
  "room-office": `${PANNELLO}<rect ${SCOCCA} x="10" y="46" width="76" height="10" rx="5"/><path ${TRATTO} d="M20 56v24M76 56v24"/><rect ${SCOCCA} x="30" y="20" width="38" height="26" rx="6"/><rect ${VETRO} x="35" y="25" width="28" height="16" rx="3"/><rect ${ACCENTO} x="24" y="62" width="26" height="14" rx="4"/>`,
  "room-guest": `${PANNELLO}<circle ${SCOCCA} cx="36" cy="34" r="13"/><circle ${SCOCCA} cx="63" cy="38" r="10"/><path ${SCOCCA} d="M14 82c0-13 10-22 22-22s22 9 22 22z"/><path ${ACCENTO} d="M56 82c0-10 5-17 13-17s13 7 13 17z"/>`,
  "room-entrance": `${PANNELLO}<path ${SCOCCA} d="M20 14h34a6 6 0 0 1 6 6v62a6 6 0 0 1-6 6H20z"/><path ${FRONTALE} d="M26 22h26v52H26z"/><circle ${ACCENTO} cx="46" cy="48" r="3.6"/><path ${TRATTO_ACCENTO} d="M70 48H84M78 40l8 8-8 8"/>`,
  "room-hallway": `${PANNELLO}<rect ${SCOCCA} x="26" y="12" width="44" height="72" rx="8"/><rect ${FRONTALE} x="33" y="19" width="30" height="58" rx="5"/><circle ${ACCENTO} cx="56" cy="48" r="3.6"/><path ${TRATTO} d="M20 84h56"/>`,
  "room-pantry": `${PANNELLO}<rect ${SCOCCA} x="16" y="14" width="64" height="70" rx="10"/><rect ${FRONTALE} x="23" y="22" width="50" height="18" rx="5"/><rect ${FRONTALE} x="23" y="46" width="50" height="18" rx="5"/><rect ${ACCENTO} x="29" y="26" width="10" height="10" rx="3"/><rect ${VETRO} x="45" y="26" width="10" height="10" rx="3"/><rect ${VETRO} x="29" y="50" width="10" height="10" rx="3"/><rect ${ACCENTO} x="45" y="50" width="10" height="10" rx="3"/><path ${TRATTO_CHIARO} d="M30 74h36"/>`,
  "room-wardrobe": `${PANNELLO}<path ${TRATTO} stroke-width="4" d="M20 40h56"/><path ${SCOCCA} d="M48 20a7 7 0 0 1 7 7c0 4-3 5-5 7l-2 6-2-6c-2-2-5-3-5-7a7 7 0 0 1 7-7Z"/><path ${SCOCCA} d="M48 40 24 68c-3 4-1 10 5 10h38c6 0 8-6 5-10z"/><path ${TRATTO_CHIARO} d="M36 66h24"/>`,
  "room-storage": `${PANNELLO}<rect ${SCOCCA} x="14" y="24" width="68" height="16" rx="6"/><rect ${SCOCCA} x="18" y="44" width="60" height="38" rx="8"/><rect ${FRONTALE} x="38" y="52" width="20" height="8" rx="4"/><path ${TRATTO_CHIARO} d="M28 70h40"/><rect ${ACCENTO} x="38" y="28" width="20" height="8" rx="4"/>`,
  "room-balcony": `${PANNELLO}<path ${SCOCCA} d="M14 44h68v8H14z"/><path ${TRATTO} d="M22 52v26M38 52v26M54 52v26M70 52v26"/><rect ${SCOCCA} x="14" y="76" width="68" height="8" rx="4"/><path ${VETRO} d="M26 20h44v20H26z"/><path ${TRATTO_ACCENTO} d="M48 12v8"/>`,
  "room-terrace": `${PANNELLO}<path ${SCOCCA} d="M48 12c16 0 28 11 30 24H18c2-13 14-24 30-24Z"/><path ${TRATTO} stroke-width="4" d="M48 36v42"/><rect ${SCOCCA} x="34" y="78" width="28" height="8" rx="4"/><path ${TRATTO_CHIARO} d="M32 30c4-8 10-12 16-12s12 4 16 12"/>`,
  "room-garage": `${PANNELLO}<path ${SCOCCA} d="M48 12 12 34v50h72V34z"/><rect ${FRONTALE} x="26" y="46" width="44" height="38" rx="5"/><path ${TRATTO} d="M30 56h36M30 65h36M30 74h36"/>`,
  "room-cellar": `${PANNELLO}<path ${SCOCCA} d="M34 14h28v20a14 14 0 0 1-28 0z"/><path ${ACCENTO} d="M36 22h24v11a12 12 0 0 1-24 0z"/><path ${TRATTO} stroke-width="4" d="M48 48v24"/><rect ${SCOCCA} x="32" y="72" width="32" height="8" rx="4"/>`,
  "room-attic": `${PANNELLO}<path ${SCOCCA} d="M48 12 10 44l6 8 32-27 32 27 6-8z"/><path ${SCOCCA} d="M24 52h48v32H24z"/><rect ${VETRO} x="38" y="60" width="20" height="16" rx="4"/><path ${TRATTO_CHIARO} d="M48 60v16M38 68h20"/>`,
  "room-utility": `${PANNELLO}<path ${SCOCCA} d="M63 16a18 18 0 0 0-17 24L20 66a8 8 0 0 0 11 11l26-26a18 18 0 0 0 21-24l-11 11-9-2-2-9z"/><path ${TRATTO_ACCENTO} d="M28 68h1"/><circle ${ACCENTO} cx="28" cy="69" r="3.4"/>`,
  "room-gym": `${PANNELLO}<rect ${SCOCCA} x="14" y="36" width="12" height="26" rx="5"/><rect ${SCOCCA} x="70" y="36" width="12" height="26" rx="5"/><rect ${ACCENTO} x="28" y="42" width="10" height="14" rx="4"/><rect ${ACCENTO} x="58" y="42" width="10" height="14" rx="4"/><rect ${SCOCCA} x="38" y="45" width="20" height="8" rx="4"/>`,
  "room-media": `${PANNELLO}<rect ${SCOCCA} x="12" y="24" width="72" height="48" rx="10"/><rect ${VETRO} x="19" y="31" width="58" height="34" rx="5"/><path ${ACCENTO} d="M41 40l16 8-16 8z"/><path ${TRATTO} d="M36 80h24"/>`,
  "room-garden": `${PANNELLO}<circle ${CALDO} cx="48" cy="34" r="9"/><path ${ACCENTO} d="M48 16c6 0 9 5 9 9s-4 9-9 9-9-4-9-9 3-9 9-9ZM66 34c4 5 2 11-2 14s-9 1-11-4 1-9 5-11 6-1 8 1ZM30 34c-4 5-2 11 2 14s9 1 11-4-1-9-5-11-6-1-8 1Z"/><path ${TRATTO} stroke-width="4" d="M48 46v30"/><path ${TRATTO_ACCENTO} d="M48 60c-6-2-10-6-11-11M48 68c6-2 10-6 11-11"/>`,
  "room-pool": `${PANNELLO}<path ${TRATTO} stroke-width="4" d="M32 58V32a10 10 0 0 1 20 0v26M32 40h20M32 50h20"/><path ${VETRO} d="M10 54c8 0 8 6 16 6s8-6 16-6 8 6 16 6 8-6 16-6 8 6 8 6v18a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z"/><path ${TRATTO_CHIARO} d="M18 70c8 0 8 5 16 5s8-5 16-5 8 5 16 5 8-5 12-5"/>`,
  /* ── e le due che restavano fuori ───────────────────────────────────── */
  /* La rete di casa, per la stella di «Se cade internet»: ognuno si riconosce
   * dalla forma, non dalla scritta. Il modem ha il filo della linea che entra,
   * lo switch le porte in fila, l'access point e' il disco al soffitto, il
   * ripetitore sta nella presa con le antenne, il NAS ha i dischi. */
  modem: `${PANNELLO}<rect ${ACCENTO} x="39" y="12" width="18" height="13" rx="4"/><path ${TRATTO} d="M48 25v15"/><rect ${SCOCCA} x="14" y="40" width="68" height="32" rx="10"/><circle ${VERDE} cx="27" cy="56" r="3.4"/><circle ${VERDE} cx="38" cy="56" r="3.4"/><circle ${ACCENTO} cx="49" cy="56" r="3.4"/><path ${TRATTO_CHIARO} d="M60 56h12"/><path ${TRATTO} d="M26 72v8M70 72v8"/>`,
  "network-switch": `${PANNELLO}<rect ${SCOCCA} x="8" y="30" width="80" height="34" rx="9"/><rect ${FRONTALE} x="15" y="45" width="10" height="11" rx="2.5"/><rect ${FRONTALE} x="29" y="45" width="10" height="11" rx="2.5"/><rect ${FRONTALE} x="43" y="45" width="10" height="11" rx="2.5"/><rect ${FRONTALE} x="57" y="45" width="10" height="11" rx="2.5"/><rect ${FRONTALE} x="71" y="45" width="10" height="11" rx="2.5"/><circle ${VERDE} cx="20" cy="38" r="2.4"/><circle ${VERDE} cx="34" cy="38" r="2.4"/><circle ${ACCENTO} cx="48" cy="38" r="2.4"/><circle ${VERDE} cx="62" cy="38" r="2.4"/><path ${TRATTO_ACCENTO} d="M20 64v10c0 5 4 8 9 8h10M76 64v14"/>`,
  "access-point": `${PANNELLO}<circle ${SCOCCA} cx="48" cy="58" r="26"/><circle ${FRONTALE} cx="48" cy="58" r="15"/><circle ${VERDE} cx="48" cy="58" r="5"/><path ${TRATTO_ACCENTO} d="M33 25c9-8 21-8 30 0M24 16c14-12 34-12 48 0"/>`,
  repeater: `${PANNELLO}<path ${TRATTO} d="M37 38V18M59 38V18"/><rect ${SCOCCA} x="27" y="36" width="42" height="40" rx="10"/><circle ${VERDE} cx="48" cy="50" r="4"/><path ${TRATTO_CHIARO} d="M38 63h20"/><rect ${SCOCCA} x="38" y="76" width="5" height="10" rx="2"/><rect ${SCOCCA} x="53" y="76" width="5" height="10" rx="2"/><path ${TRATTO_ACCENTO} d="M43 24c3-3 7-3 10 0M70 30c5 5 5 13 0 18M26 30c-5 5-5 13 0 18"/>`,
  nas: `${PANNELLO}<rect ${SCOCCA} x="20" y="12" width="56" height="72" rx="11"/><rect ${FRONTALE} x="28" y="20" width="40" height="17" rx="4"/><rect ${FRONTALE} x="28" y="42" width="40" height="17" rx="4"/><path ${TRATTO} d="M35 28.5h14M35 50.5h14"/><circle ${VERDE} cx="34" cy="71" r="3.4"/><circle ${ACCENTO} cx="45" cy="71" r="3.4"/><path ${TRATTO_CHIARO} d="M56 71h8"/>`,
  socket: `${PANNELLO}<rect ${SCOCCA} x="18" y="18" width="60" height="60" rx="16"/><circle ${FRONTALE} cx="48" cy="48" r="21"/><circle ${SCOCCA} cx="39" cy="44" r="4"/><circle ${SCOCCA} cx="57" cy="44" r="4"/><rect ${SCOCCA} x="44" y="56" width="8" height="6" rx="3"/>`,
  fireplace: `${PANNELLO}<rect ${SCOCCA} x="16" y="16" width="64" height="68" rx="10"/><rect ${FRONTALE} x="24" y="24" width="48" height="40" rx="7"/><path ${CALDO} d="M48 32c5 6 6 11 4 15 4-1 6-5 6-9 5 6 6 13 2 19H38c-4-9-2-19 10-25Z"/><path ${TRATTO_CHIARO} d="M30 74h36"/>`,
  /* ── Le forme che mancavano al catalogo unico ─────────────────────────
   *
   * «Rivedi completamente il catalogo nostro delle icone, fallo piu' ampio e
   * a qualsiasi parte viene richiesta una icona deve puntare sempre ed
   * esclusivamente al nostro catalogo»: le voci nuove non potevano restare
   * emoji di sistema accanto alle scocche blu notte. Stessa famiglia: il
   * riquadro, la scocca, il frontale, un accento. */
  info: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="48" r="32"/><circle ${FRONTALE} cx="48" cy="33" r="4.6"/><rect ${FRONTALE} x="43.4" y="42" width="9.2" height="24" rx="4.6"/>`,
  check: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="48" r="32"/><path ${TRATTO_CHIARO} d="M33 49l11 12 21-25"/>`,
  error: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="48" r="32"/><path ${TRATTO_CHIARO} d="M36 36l24 24M60 36 36 60"/>`,
  lock: `${PANNELLO}<path ${TRATTO} d="M34 44V34a14 14 0 0 1 28 0v10"/><rect ${SCOCCA} x="24" y="44" width="48" height="38" rx="10"/><circle ${VETRO} cx="48" cy="59" r="6"/><rect ${VETRO} x="45" y="59" width="6" height="12" rx="3"/>`,
  motion: `${PANNELLO}<circle ${SCOCCA} cx="52" cy="22" r="8"/><path ${SCOCCA} d="M44 34h10l9 18-8 4-5-9-3 15 11 12v13h-9V78l-13-13 5-24-9 6-6-8z"/><path ${TRATTO_ACCENTO} d="M74 30c5 6 5 14 0 20M20 30c-5 6-5 14 0 20"/>`,
  smoke: `${PANNELLO}<rect ${SCOCCA} x="18" y="56" width="60" height="26" rx="10"/><rect ${ACCENTO} x="27" y="65" width="10" height="8" rx="4"/><path ${TRATTO} d="M36 46c0-8 10-8 10-16s-8-8-8-14M56 46c0-6 8-7 8-14"/>`,
  /* Il terrario (le vasche dentro gli Animali): la teca di vetro con la
   * lampada sopra, la sabbia, il ramo, il sasso e il geco. È la vasca
   * dell'acquario vista da chi ci tiene un rettile: stessa scocca, dentro la
   * terra calda invece dell'acqua. */
  terrarium: `${PANNELLO}<rect ${SCOCCA} x="32" y="12" width="32" height="10" rx="5"/><path ${CALDO} d="M36 22h24l-4 7H40Z"/><rect ${SCOCCA} x="12" y="26" width="72" height="50" rx="9"/><rect ${FRONTALE} x="18" y="33" width="60" height="36" rx="4"/><path ${CALDO} d="M18 60h60v5a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4Z"/><ellipse ${SPENTO} cx="66" cy="60" rx="8" ry="4.6"/><path ${TRATTO} d="M22 58c9-6 17-9 28-18"/><path ${VERDE} d="M28 52c5-5 12-6 18-4 3 1 3 3 0 4-6 3-12 3-18 0Z"/><path fill="none" stroke="#22c55e" stroke-width="3" stroke-linecap="round" d="M45 50c5 0 9 3 11 7"/><circle ${SCOCCA} cx="31.5" cy="51" r="1.4"/><rect ${SCOCCA} x="20" y="76" width="56" height="8" rx="4"/>`,
  /* La lampada calda del terrario: la cupola, il bulbo acceso e il caldo che
   * scende. Non è la fiamma — quella è il gas — né la lampadina delle luci. */
  "heat-lamp": `${PANNELLO}<rect ${SCOCCA} x="44" y="10" width="8" height="14" rx="3"/><path ${SCOCCA} d="M22 46a26 26 0 0 1 52 0Z"/><path ${FRONTALE} d="M30 46a18 18 0 0 1 36 0Z" opacity=".35"/><circle ${CALDO} cx="48" cy="48" r="10"/><path fill="none" stroke="#fbbf24" stroke-width="3.4" stroke-linecap="round" d="M34 64c3 4 0 8 3 12M48 64c3 4 0 8 3 12M62 64c3 4 0 8 3 12"/>`,
  /* L'UVB: il tubo con la luce viola e i raggi. */
  uvb: `${PANNELLO}<rect ${SCOCCA} x="10" y="22" width="76" height="18" rx="9"/><rect ${FRONTALE} x="17" y="26.5" width="62" height="9" rx="4.5"/><rect ${SCOCCA} x="20" y="16" width="8" height="8" rx="2"/><rect ${SCOCCA} x="68" y="16" width="8" height="8" rx="2"/><path fill="none" stroke="#0ea5e9" stroke-width="3.4" stroke-linecap="round" d="M28 50l-5 14M48 50v18M68 50l5 14M38 50l-2 16M58 50l2 16"/>`,
  /* Il nebulizzatore: l'ugello e la nuvola di goccioline. */
  mist: `${PANNELLO}<rect ${SCOCCA} x="40" y="10" width="16" height="22" rx="5"/><path ${SCOCCA} d="M34 32h28l-5 9H39Z"/><path fill="none" stroke="#0ea5e9" stroke-width="3" stroke-linecap="round" d="M42 46l-12 16M48 46v20M54 46l12 16"/><circle ${VETRO} cx="26" cy="70" r="4"/><circle ${VETRO} cx="38" cy="76" r="3.4"/><circle ${VETRO} cx="48" cy="80" r="4"/><circle ${VETRO} cx="58" cy="76" r="3.4"/><circle ${VETRO} cx="70" cy="70" r="4"/><circle ${VETRO} cx="33" cy="60" r="2.6"/><circle ${VETRO} cx="63" cy="60" r="2.6"/>`,
  /* L'umidità: la goccia col segno del percento. */
  humidity: `${PANNELLO}<path ${VETRO} d="M48 10c15 19 24 31 24 41a24 24 0 0 1-48 0c0-10 9-22 24-41Z"/><circle ${SCOCCA} cx="40" cy="50" r="4.6"/><circle ${SCOCCA} cx="57" cy="67" r="4.6"/><path ${TRATTO} stroke-width="4" d="M59 46 38 71"/>`,
  thermometer: `${PANNELLO}<rect ${SCOCCA} x="40" y="12" width="16" height="46" rx="8"/><circle ${SCOCCA} cx="48" cy="68" r="16"/><circle ${ACCENTO} cx="48" cy="68" r="9"/><rect ${ACCENTO} x="45" y="32" width="6" height="30" rx="3"/><path ${TRATTO} d="M62 26h8M62 36h8M62 46h8"/>`,
  sun: `${PANNELLO}<circle ${CALDO} cx="48" cy="48" r="19"/><path ${TRATTO} d="M48 12v9M48 75v9M12 48h9M75 48h9M23 23l6 6M67 67l6 6M73 23l-6 6M29 67l-6 6"/>`,
  moon: `${PANNELLO}<path ${SCOCCA} d="M60 14a34 34 0 1 0 22 44 27 27 0 0 1-22-44Z"/><circle ${CALDO} cx="70" cy="30" r="4"/><circle ${VETRO} cx="42" cy="60" r="5"/>`,
  speaker: `${PANNELLO}<rect ${SCOCCA} x="26" y="10" width="44" height="76" rx="12"/><circle ${VETRO} cx="48" cy="58" r="14"/><circle ${ACCENTO} cx="48" cy="58" r="6"/><circle ${FRONTALE} cx="48" cy="28" r="7"/>`,
  person: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="32" r="15"/><path ${SCOCCA} d="M18 84c0-17 13-27 30-27s30 10 30 27z"/><path ${TRATTO_CHIARO} d="M40 30c2-3 6-4 9-3"/>`,
  pet: `${PANNELLO}<ellipse ${SCOCCA} cx="48" cy="62" rx="17" ry="14"/><ellipse ${SCOCCA} cx="27" cy="42" rx="8" ry="11"/><ellipse ${SCOCCA} cx="69" cy="42" rx="8" ry="11"/><ellipse ${SCOCCA} cx="38" cy="26" rx="8" ry="11"/><ellipse ${SCOCCA} cx="58" cy="26" rx="8" ry="11"/><circle ${ACCENTO} cx="48" cy="60" r="5"/>`,
  package: `${PANNELLO}<path ${SCOCCA} d="M48 10 82 28v40L48 86 14 68V28z"/><path ${FRONTALE} d="M48 30 68 41v22L48 74 28 63V41z"/><path ${TRATTO} d="M28 41 48 52l20-11M48 52v22"/>`,
  mail: `${PANNELLO}<rect ${SCOCCA} x="12" y="26" width="72" height="46" rx="10"/><path ${TRATTO_CHIARO} d="m16 32 32 22 32-22"/><rect ${ACCENTO} x="62" y="16" width="16" height="16" rx="8"/>`,
  phone: `${PANNELLO}<rect ${SCOCCA} x="27" y="8" width="42" height="80" rx="12"/><rect ${VETRO} x="33" y="20" width="30" height="50" rx="6"/><rect ${FRONTALE} x="42" y="76" width="12" height="4" rx="2"/>`,
  /* Il calendario da parete: gli anelli, la testata e i giorni. Prima
   * `calendar` rispondeva col cronometro, che e' un'altra cosa: chi chiedeva
   * un calendario si vedeva un orologio, e nei rifiuti restava l'emoji. */
  calendar: `${PANNELLO}<rect ${SCOCCA} x="30" y="10" width="6" height="16" rx="3"/><rect ${SCOCCA} x="60" y="10" width="6" height="16" rx="3"/><rect ${SCOCCA} x="14" y="18" width="68" height="64" rx="11"/><rect ${ACCENTO} x="14" y="18" width="68" height="14" rx="7"/><rect ${FRONTALE} x="21" y="38" width="54" height="37" rx="6"/><rect ${SCOCCA} x="27" y="45" width="9" height="8" rx="2.5" opacity=".55"/><rect ${SCOCCA} x="43" y="45" width="9" height="8" rx="2.5" opacity=".55"/><rect ${ACCENTO} x="59" y="45" width="9" height="8" rx="2.5"/><rect ${SCOCCA} x="27" y="59" width="9" height="8" rx="2.5" opacity=".55"/><rect ${SCOCCA} x="43" y="59" width="9" height="8" rx="2.5" opacity=".55"/><rect ${SCOCCA} x="59" y="59" width="9" height="8" rx="2.5" opacity=".55"/>`,
  timer: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="54" r="30"/><circle ${FRONTALE} cx="48" cy="54" r="22"/><path ${TRATTO} d="M48 40v14l10 7"/><rect ${SCOCCA} x="38" y="10" width="20" height="9" rx="4.5"/>`,
  cart: `${PANNELLO}<path ${TRATTO} d="M14 20h10l10 38h34l9-26H30"/><circle ${SCOCCA} cx="38" cy="76" r="8"/><circle ${SCOCCA} cx="66" cy="76" r="8"/><rect ${ACCENTO} x="44" y="36" width="26" height="6" rx="3"/>`,
  list: `${PANNELLO}<rect ${SCOCCA} x="18" y="12" width="60" height="72" rx="12"/><rect ${FRONTALE} x="26" y="22" width="44" height="52" rx="8"/><path ${TRATTO_ACCENTO} d="m33 38 5 5 9-10M33 58l5 5 9-10"/><path ${TRATTO} d="M53 40h12M53 60h12"/>`,
  key: `${PANNELLO}<circle ${SCOCCA} cx="34" cy="38" r="18"/><circle ${VETRO} cx="34" cy="38" r="7"/><path ${SCOCCA} d="M45 48 78 81l-9 9-8-8-6 6-7-7 6-6-9-9z"/>`,
  tools: `${PANNELLO}<path ${SCOCCA} d="M22 68 52 38l-6-6a16 16 0 0 1 20-20l-9 9 8 8 9-9a16 16 0 0 1-20 20l-6-6-30 30z"/><circle ${ACCENTO} cx="26" cy="72" r="6"/>`,
  heart: `${PANNELLO}<path ${ACCENTO} d="M48 82 20 55a17 17 0 0 1 24-24l4 4 4-4a17 17 0 0 1 24 24z"/><path ${TRATTO_CHIARO} d="M28 50h12l4-8 6 16 5-8h13"/>`,
  wind: `${PANNELLO}<path ${TRATTO} d="M14 34h34a10 10 0 1 0-10-10"/><path ${TRATTO} d="M14 50h46a10 10 0 1 1-10 10"/><path ${TRATTO_ACCENTO} d="M14 66h26a8 8 0 1 1-8 8"/>`,
  broom: `${PANNELLO}<path ${TRATTO} d="M62 14 40 44"/><path ${SCOCCA} d="M30 44h26l10 26a6 6 0 0 1-6 8H26a6 6 0 0 1-6-8z"/><path ${TRATTO_CHIARO} d="M30 58v18M40 58v18M50 58v18"/>`,
  refresh: `${PANNELLO}<path ${TRATTO} d="M76 48a28 28 0 1 1-9-20"/><path ${SCOCCA} d="M72 6h8v22H58z"/>`,
  /* ── i programmi della lavatrice ───────────────────────────────────────
   *
   * «Crea anche nel nostro catalogo delle icone che possono essere utilizzate
   * per i programmi della lavatrice»: i tasti del popup si battezzano uno per
   * uno, e finora l'unico disegno pertinente era il cesto. Questi sono i
   * programmi che una lavatrice ha davvero, nella stessa famiglia di tutto il
   * resto: stesso riquadro, stessa scocca, stesso accento. */
  /* Cotone: la maglietta, che e' il capo che tutti riconoscono. */
  "wash-cotton": `${PANNELLO}<path ${SCOCCA} d="M38 20h20l18 10-8 14-8-4v34a4 4 0 0 1-4 4H40a4 4 0 0 1-4-4V40l-8 4-8-14z"/><path ${TRATTO_CHIARO} d="M40 21c2 6 14 6 16 0"/><circle ${ACCENTO} cx="48" cy="62" r="4"/>`,
  /* Sintetici: la camicia col collo aperto e i bottoni. */
  "wash-synthetic": `${PANNELLO}<path ${SCOCCA} d="M36 18h24l16 12-9 12-5-3v37a4 4 0 0 1-4 4H38a4 4 0 0 1-4-4V39l-5 3-9-12z"/><path ${TRATTO_CHIARO} d="M40 19l8 12 8-12M48 40v34"/><circle ${ACCENTO} cx="48" cy="50" r="2.6"/><circle ${ACCENTO} cx="48" cy="64" r="2.6"/>`,
  /* Lana: il gomitolo con il filo che scappa. */
  "wash-wool": `${PANNELLO}<circle ${SCOCCA} cx="46" cy="52" r="26"/><path ${TRATTO_CHIARO} d="M28 36c14 4 26 16 30 30M36 28c12 6 24 20 26 34M24 50c10 2 20 10 24 22"/><path ${TRATTO_ACCENTO} d="M70 40c8-4 12-10 10-18"/>`,
  /* Rapido: l'oblo' con la lancetta corta, e la scia. */
  "wash-quick": `${PANNELLO}<circle ${SCOCCA} cx="48" cy="50" r="28"/><circle ${FRONTALE} cx="48" cy="50" r="20"/><path ${TRATTO} d="M48 36v14l10 6"/><path ${TRATTO_ACCENTO} d="M14 32h16M10 46h12"/>`,
  /* Eco: la foglia dentro l'oblo'. */
  "wash-eco": `${PANNELLO}<circle ${SCOCCA} cx="48" cy="50" r="28"/><circle ${FRONTALE} cx="48" cy="50" r="20"/><path ${VERDE} d="M60 36c2 16-6 26-20 26 0-16 8-24 20-26z"/><path ${TRATTO} d="M38 64c6-8 12-14 20-18"/>`,
  /* Centrifuga: il cestello e le frecce che girano forte. */
  "wash-spin": `${PANNELLO}<circle ${SCOCCA} cx="48" cy="50" r="28"/><circle ${FRONTALE} cx="48" cy="50" r="19"/><path ${TRATTO_ACCENTO} d="M48 36a14 14 0 0 1 13 9"/><path ${ACCENTO} d="M64 40l-2 10-8-6z"/><path ${TRATTO_ACCENTO} d="M48 64a14 14 0 0 1-13-9"/><path ${ACCENTO} d="M32 60l2-10 8 6z"/>`,
  /* Risciacquo: l'acqua che scende dentro il cestello. */
  "wash-rinse": `${PANNELLO}<circle ${SCOCCA} cx="48" cy="54" r="26"/><circle ${FRONTALE} cx="48" cy="54" r="18"/><path ${VETRO} d="M48 12c7 9 11 14 11 19a11 11 0 0 1-22 0c0-5 4-10 11-19z"/><path ${TRATTO_CHIARO} d="M40 58c5 5 11 5 16 0"/>`,
  /* Igienizzante: il caldo alto, col termometro e il vapore. */
  "wash-hot": `${PANNELLO}<circle ${SCOCCA} cx="52" cy="56" r="24"/><circle ${FRONTALE} cx="52" cy="56" r="16"/><path ${CALDO} d="M30 20a6 6 0 0 1 12 0v28a10 10 0 1 1-12 0z"/><circle ${CALDO} cx="36" cy="60" r="9"/><path ${TRATTO_CHIARO} d="M46 50c4-4 4-8 0-12"/>`,
  /* Delicati: la piuma, che dice «piano» senza scriverlo. */
  "wash-delicate": `${PANNELLO}<path ${SCOCCA} d="M74 18c4 22-6 40-24 46l-10 4 4-10c8-18 18-30 30-40z"/><path ${TRATTO_CHIARO} d="M62 30 40 60M56 32l2 12M48 42l2 12"/><path ${TRATTO_ACCENTO} d="M24 78c6-6 12-10 18-12"/>`,
  /* Piumoni: il capo grande, con le sue cuciture. */
  "wash-duvet": `${PANNELLO}<rect ${SCOCCA} x="16" y="26" width="64" height="46" rx="10"/><path ${TRATTO_CHIARO} d="M16 42h64M16 58h64M38 26v46M60 26v46"/><circle ${ACCENTO} cx="27" cy="34" r="3"/>`,
  /* ── quello che restava a emoji ────────────────────────────────────────
   *
   * «Non voglio vedere icone che non sono nostre.» Dopo i bidoni erano questi
   * gli ultimi posti dove si vedeva davvero una faccina di sistema: le
   * categorie delle allerte, le specie degli animali, i modi dell'antifurto,
   * i tasti del robot, gli stati di una segnalazione. Il disegno che c'era
   * gia' si riusa — la campanella, la casa, la luna, la chiave inglese, la
   * spunta, la stella — e qui ci sono solo le cose che il catalogo non sapeva
   * ancora disegnare. */
  /* L'avviso: il triangolo, che e' l'unica forma che dice «attenzione» senza
   * bisogno di parole. `error` non lo copriva: quello e' una croce, e dice
   * un'altra cosa. */
  warning: `${PANNELLO}<path fill="#fbbf24" stroke="#fbbf24" stroke-width="9" stroke-linejoin="round" d="M48 22 79 74H17Z"/><rect ${SCOCCA} x="43.5" y="40" width="9" height="20" rx="4.5"/><circle ${SCOCCA} cx="48" cy="67" r="4.6"/>`,
  /* Il mondo: le allerte che arrivano da fuori casa — la protezione civile, il
   * terremoto, la cosa che riguarda un posto e non una stanza. */
  globe: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="48" r="32"/><ellipse fill="none" stroke="#8be2ff" stroke-width="3" cx="48" cy="48" rx="14" ry="32"/><path fill="none" stroke="#8be2ff" stroke-width="3" stroke-linecap="round" d="M17 40h62M17 56h62M48 16v64"/>`,
  /* Il temporale: la nuvola e il fulmine. */
  storm: `${PANNELLO}<circle ${SCOCCA} cx="35" cy="40" r="14"/><circle ${SCOCCA} cx="57" cy="35" r="17"/><rect ${SCOCCA} x="21" y="40" width="52" height="18" rx="9"/><path ${CALDO} d="M50 54 34 82h11l-3 8 18-24H49l5-12Z"/>`,
  /* Il fiore: i pollini, che sono l'allerta di chi ha il naso che cola a
   * marzo. */
  flower: `${PANNELLO}<path fill="none" stroke="#22c55e" stroke-width="5" stroke-linecap="round" d="M48 54v28"/><path fill="#22c55e" d="M48 72c-10-2-15-9-15-9s10-5 15 4Z"/><ellipse ${SCOCCA} cx="48" cy="24" rx="9" ry="13"/><ellipse ${SCOCCA} cx="48" cy="52" rx="9" ry="13"/><ellipse ${SCOCCA} cx="34" cy="38" rx="13" ry="9"/><ellipse ${SCOCCA} cx="62" cy="38" rx="13" ry="9"/><ellipse ${SCOCCA} cx="38" cy="28" rx="11" ry="9" transform="rotate(-45 38 28)"/><ellipse ${SCOCCA} cx="58" cy="48" rx="11" ry="9" transform="rotate(-45 58 48)"/><circle ${CALDO} cx="48" cy="38" r="11"/>`,
  /* L'aereo: i voli in ritardo, e la vacanza dell'antifurto. */
  plane: `${PANNELLO}<path ${SCOCCA} d="M48 10c4.4 0 8 6.7 8 15v7l26 15v9l-26-7.5V64l9 7.5V78l-17-4.6L31 78v-6.5l9-7.5V48.5L14 56v-9l26-15v-7c0-8.3 3.6-15 8-15Z"/><circle ${ACCENTO} cx="48" cy="30" r="4"/>`,
  /* Il treno: gli scioperi e i ritardi di chi viaggia in ferrovia. */
  train: `${PANNELLO}<rect ${SCOCCA} x="22" y="12" width="52" height="58" rx="14"/><rect ${VETRO} x="30" y="22" width="36" height="20" rx="6"/><rect ${FRONTALE} x="30" y="50" width="13" height="9" rx="4"/><rect ${FRONTALE} x="53" y="50" width="13" height="9" rx="4"/><rect ${SCOCCA} x="34" y="68" width="28" height="7" rx="3.5"/><path ${TRATTO} d="M30 76 20 88M66 76l10 12"/>`,
  /* Il cartello: lo sciopero. Un cartello alzato lo si riconosce anche a
   * ventidue pixel, una folla no. */
  strike: `${PANNELLO}<rect ${SCOCCA} x="44" y="44" width="8" height="40" rx="4"/><rect ${SCOCCA} x="16" y="14" width="64" height="38" rx="8"/><path ${TRATTO_CHIARO} d="M26 27h44M26 39h26"/><circle ${ACCENTO} cx="64" cy="39" r="5"/>`,
  /* Il gatto: orecchie a punta, baffi, e gli occhi che restano aperti. */
  cat: `${PANNELLO}<path ${SCOCCA} d="M24 44 20 16l20 10a34 34 0 0 1 16 0l20-10-4 28Z"/><circle ${SCOCCA} cx="48" cy="54" r="26"/><ellipse ${VETRO} cx="38" cy="50" rx="4.5" ry="6"/><ellipse ${VETRO} cx="58" cy="50" rx="4.5" ry="6"/><path ${ACCENTO} d="M48 60c3 0 5 2 5 4s-2 4-5 4-5-2-5-4 2-4 5-4Z"/><path ${TRATTO_CHIARO} d="M28 62h-9M28 69h-8M68 62h9M68 69h8"/>`,
  /* Il cane: orecchie che cadono e il tartufo. */
  dog: `${PANNELLO}<ellipse ${SCOCCA} cx="23" cy="48" rx="9" ry="16"/><ellipse ${SCOCCA} cx="73" cy="48" rx="9" ry="16"/><circle ${SCOCCA} cx="48" cy="44" r="24"/><ellipse ${FRONTALE} cx="48" cy="60" rx="15" ry="12"/><circle ${VETRO} cx="39" cy="38" r="4.5"/><circle ${VETRO} cx="57" cy="38" r="4.5"/><ellipse ${SCOCCA} cx="48" cy="54" rx="6.5" ry="5"/><path fill="none" stroke="#0f2942" stroke-width="3" stroke-linecap="round" d="M48 59v4M48 63c-2.5 3-6 3-8 1M48 63c2.5 3 6 3 8 1"/>`,
  /* La spirale: la pulizia di un punto solo, che il robot chiama «spot». */
  spiral: `${PANNELLO}<path fill="none" stroke="#0f2942" stroke-width="6.5" stroke-linecap="round" d="M76 48A28 28 0 0 1 20 48 22 22 0 0 1 64 48 16 16 0 0 1 32 48 10 10 0 0 1 52 48"/><circle ${ACCENTO} cx="52" cy="48" r="4.5"/>`,
  /* La coccinella: una segnalazione aperta. */
  bug: `${PANNELLO}<path ${TRATTO} d="M22 34 32 42M74 34 64 42M18 58h12M78 58H66M24 80l10-10M72 80 62 70"/><ellipse ${SCOCCA} cx="48" cy="54" rx="22" ry="26"/><circle ${SCOCCA} cx="48" cy="26" r="11"/><path ${TRATTO_CHIARO} d="M48 32v48"/><circle ${FRONTALE} cx="37" cy="46" r="4"/><circle ${FRONTALE} cx="59" cy="46" r="4"/><circle ${FRONTALE} cx="37" cy="64" r="4"/><circle ${FRONTALE} cx="59" cy="64" r="4"/>`,
  /* La nuvoletta: qualcuno ha risposto. */
  chat: `${PANNELLO}<path ${SCOCCA} d="M20 16h56a10 10 0 0 1 10 10v30a10 10 0 0 1-10 10H46L26 84V66h-6a10 10 0 0 1-10-10V26a10 10 0 0 1 10-10Z"/><circle ${FRONTALE} cx="33" cy="41" r="4.5"/><circle ${FRONTALE} cx="48" cy="41" r="4.5"/><circle ${ACCENTO} cx="63" cy="41" r="4.5"/>`,
  /* La cassetta della posta in arrivo: quello che e' appena entrato. */
  inbox: `${PANNELLO}<path ${TRATTO_ACCENTO} d="M48 10v28m-10-10 10 10 10-10"/><path ${SCOCCA} d="M14 48h20l7 11h14l7-11h20v24a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10Z"/>`,
  /* Il lucchetto aperto: disarmato. E' il compagno di `lock`, con l'arco
   * scostato — la differenza si vede anche piccola, che e' il punto. */
  unlock: `${PANNELLO}<path ${TRATTO} d="M62 44V34a14 14 0 0 0-28 0"/><rect ${SCOCCA} x="24" y="44" width="48" height="38" rx="10"/><circle ${VETRO} cx="48" cy="59" r="6"/><rect ${VETRO} x="45" y="59" width="6" height="12" rx="3"/>`,
  /* I tasti del robot: avvia, pausa, ferma. Erano tre segni da tastiera in
   * mezzo a tre emoji — sei tasti e tre stili. Nella famiglia del cerchio,
   * come `check` e `error`, sono sei tasti soli. */
  play: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="48" r="32"/><path ${FRONTALE} d="M41 33.5 66 48 41 62.5Z"/>`,
  pause: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="48" r="32"/><rect ${FRONTALE} x="36" y="33" width="9" height="30" rx="4.5"/><rect ${FRONTALE} x="51" y="33" width="9" height="30" rx="4.5"/>`,
  stop: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="48" r="32"/><rect ${FRONTALE} x="36" y="36" width="24" height="24" rx="5"/>`,
  /* L'aspirapolvere visto dall'alto: il paraurti chiaro davanti e la torretta
   * che gira. */
  robot: `${PANNELLO}<circle ${SCOCCA} cx="48" cy="50" r="31"/><path ${FRONTALE} d="M18.7 40a31 31 0 0 1 58.6 0Z"/><circle ${VETRO} cx="48" cy="54" r="13"/><circle ${ACCENTO} cx="48" cy="54" r="6"/><rect ${SCOCCA} x="22" y="72" width="13" height="7" rx="3.5"/><rect ${SCOCCA} x="61" y="72" width="13" height="7" rx="3.5"/>`,
  /* Il tagliaerba: la scocca, la lama e l'erba che taglia. */
  mower: `${PANNELLO}<path fill="#22c55e" d="M12 76h72v8H12ZM20 76c0-8 4-12 4-12s4 4 4 12ZM68 76c0-8 4-12 4-12s4 4 4 12Z"/><path ${SCOCCA} d="M22 44h30a16 16 0 0 1 16 16v10H22a6 6 0 0 1-6-6V50a6 6 0 0 1 6-6Z"/><path ${TRATTO} d="M52 44 70 26h10"/><circle ${SCOCCA} cx="30" cy="72" r="8"/><circle ${SCOCCA} cx="62" cy="72" r="8"/><circle ${ACCENTO} cx="34" cy="56" r="6"/>`,
  /* I cursori: l'antifurto su misura, quello che uno si e' scritto da se'. */
  sliders: `${PANNELLO}<path ${TRATTO} d="M18 28h60M18 48h60M18 68h60"/><circle ${SCOCCA} cx="34" cy="28" r="9"/><circle ${SCOCCA} cx="62" cy="48" r="9"/><circle ${ACCENTO} cx="42" cy="68" r="9"/>`,
  /* ── I VARCHI (#74) ──────────────────────────────────────────────────────
   *
   * «Icone sempre quelle del catalogo nostro, se non presenti queste creale.»
   *
   * La scheda dei varchi metteva addosso a ogni contatto un'emoji di sistema —
   * porta, finestra, casa diroccata, cartello di lavori — scelta dalla classe
   * che Home Assistant aveva dato al sensore. Erano quattro segni per tutte le
   * aperture di una casa, cambiavano faccia da un telefono all'altro, e la
   * casa diroccata come portone del garage non la riconosceva nessuno.
   *
   * Qui ce ne sono dieci, fatti con la stessa tavolozza di tutti gli altri, e
   * chi configura un varco se li sceglie invece di subirli. */
  /* La finestra: due ante vetrate, la maniglia in mezzo e il davanzale. */
  window: `${PANNELLO}<rect ${SCOCCA} x="14" y="12" width="68" height="62" rx="9"/><rect ${VETRO} x="22" y="20" width="24" height="46" rx="4"/><rect ${VETRO} x="50" y="20" width="24" height="46" rx="4"/><path ${TRATTO_CHIARO} d="M27 31h14M55 31h14"/><rect ${ACCENTO} x="44" y="38" width="8" height="12" rx="3"/><rect ${SCOCCA} x="12" y="78" width="72" height="7" rx="3.5"/>`,
  /* La porta-finestra: come la finestra, ma arriva a terra. */
  "french-window": `${PANNELLO}<rect ${SCOCCA} x="19" y="8" width="58" height="80" rx="8"/><rect ${VETRO} x="26" y="15" width="20" height="66" rx="4"/><rect ${VETRO} x="50" y="15" width="20" height="66" rx="4"/><path ${TRATTO_CHIARO} d="M30 30h12M54 30h12M30 50h12M54 50h12"/><rect ${ACCENTO} x="44" y="42" width="8" height="13" rx="3"/>`,
  /* Il portone: due ante a pannelli, il sopraluce e i due pomoli. */
  "front-door": `${PANNELLO}<rect ${SCOCCA} x="15" y="8" width="66" height="80" rx="9"/><rect ${VETRO} x="22" y="15" width="52" height="11" rx="4"/><rect ${FRONTALE} x="22" y="30" width="25" height="51" rx="5"/><rect ${FRONTALE} x="49" y="30" width="25" height="51" rx="5"/><path ${TRATTO} d="M28 39h13M55 39h13M28 51h13M55 51h13"/><circle ${ACCENTO} cx="43" cy="62" r="3.2"/><circle ${ACCENTO} cx="53" cy="62" r="3.2"/>`,
  /* Il basculante del garage: il tetto a spiovente e le sezioni. */
  "garage-door": `${PANNELLO}<path ${SCOCCA} d="M8 42 48 15l40 27v40a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z"/><rect ${FRONTALE} x="19" y="48" width="58" height="34" rx="4"/><path ${TRATTO} d="M19 57h58M19 65h58M19 73h58"/><rect ${ACCENTO} x="41" y="36" width="14" height="6" rx="3"/>`,
  /* Il lucernario: la finestra inclinata sulla falda, con la luce che entra.
   * Il vetro segue la pendenza del tetto — e' quello che lo distingue da una
   * finestra qualunque, e a trenta pixel e' l'unica cosa che si legge. */
  skylight: `${PANNELLO}<path ${SCOCCA} d="M48 28 86 84H10z"/><path ${FRONTALE} d="M59 45 75 68 61 78 45 54z"/><path ${VETRO} d="M61 50 71 65 61 72 50 56z"/><path ${TRATTO} d="M67 56 53 66"/><path ${TRATTO_ACCENTO} d="M48 17v-7M30 26l-5-6M66 26l5-6"/>`,
  /* La botola: il coperchio alzato sopra il vano, con l'anello per tirarlo. */
  hatch: `${PANNELLO}<path ${SCOCCA} d="M9 46h78v32a7 7 0 0 1-7 7H16a7 7 0 0 1-7-7z"/><rect ${SPENTO} x="18" y="54" width="60" height="23" rx="4"/><path ${TRATTO_CHIARO} d="M28 62h40"/><path ${FRONTALE} d="M22 41 55 11l24 9-33 21z"/><path ${TRATTO} d="M22 41 55 11l24 9-33 21z"/><circle ${ACCENTO} cx="64" cy="27" r="4.5"/>`,
  /* La porta scorrevole: l'anta che scorre sul binario, e da che parte va. */
  "sliding-door": `${PANNELLO}<rect ${SCOCCA} x="9" y="12" width="78" height="9" rx="4.5"/><rect ${SCOCCA} x="11" y="26" width="38" height="58" rx="6"/><rect ${FRONTALE} x="17" y="32" width="26" height="46" rx="4"/><rect ${SCOCCA} x="45" y="26" width="38" height="58" rx="6"/><rect ${VETRO} x="51" y="32" width="26" height="46" rx="4"/><path ${TRATTO_ACCENTO} d="M23 55h14m0 0-5-5m5 5-5 5"/>`,
  /* La sbarra del passo carraio: il palo e l'asta a bande, alzata. */
  barrier: `${PANNELLO}<rect ${SCOCCA} x="14" y="42" width="19" height="42" rx="5"/><rect ${ACCENTO} x="18" y="49" width="11" height="9" rx="3"/><g transform="rotate(-24 23.5 44)"><rect ${SCOCCA} x="30" y="37" width="52" height="13" rx="6.5"/><rect ${FRONTALE} x="37" y="40" width="10" height="7" rx="2.5"/><rect ${FRONTALE} x="53" y="40" width="10" height="7" rx="2.5"/><rect ${FRONTALE} x="69" y="40" width="9" height="7" rx="2.5"/></g>`,
  /* Il varco e basta: l'arco vuoto, per quello che un nome preciso non ce l'ha.
   * E' il ripiego della classe `opening`, che in Home Assistant vuol dire
   * «un'apertura, e non ti dico quale». */
  doorway: `${PANNELLO}<path ${SCOCCA} d="M15 86V46a33 33 0 0 1 66 0v40H66V46a18 18 0 0 0-36 0v40z"/><path ${VETRO} d="M30 46a18 18 0 0 1 36 0v40H30z"/><path ${TRATTO} d="M40 64h15m0 0-6-6m6 6-6 6"/>`,
  /* Il radar di presenza: il sensore a muro e le onde che manda.
   * Non e' un varco, ma arriva con loro: la scheda Presenza aveva lo stesso
   * problema, e un mmWave disegnato come un occhio non lo riconosce nessuno. */
  radar: `${PANNELLO}<rect ${SCOCCA} x="26" y="12" width="44" height="26" rx="8"/><circle ${VETRO} cx="48" cy="25" r="7"/><path ${TRATTO_ACCENTO} d="M30 52a26 26 0 0 1 36 0"/><path ${TRATTO_ACCENTO} d="M24 66a38 38 0 0 1 48 0"/><path ${TRATTO_ACCENTO} d="M18 80a50 50 0 0 1 60 0"/>`
});
var ALIAS = Object.freeze({
  /* La moto, chiamata come la chiama chi la cerca. */
  motorcycle: "moto",
  motorbike: "moto",
  motorino: "moto",
  scooter: "moto",
  auto: "ev",
  car: "ev",
  /* I programmi della lavatrice, chiamati come li chiama chi li usa. */
  cotone: "wash-cotton",
  cotton: "wash-cotton",
  sintetici: "wash-synthetic",
  synthetic: "wash-synthetic",
  lana: "wash-wool",
  wool: "wash-wool",
  rapido: "wash-quick",
  quick: "wash-quick",
  eco: "wash-eco",
  centrifuga: "wash-spin",
  spin: "wash-spin",
  risciacquo: "wash-rinse",
  rinse: "wash-rinse",
  igienizzante: "wash-hot",
  sanitize: "wash-hot",
  delicati: "wash-delicate",
  delicate: "wash-delicate",
  piumoni: "wash-duvet",
  duvet: "wash-duvet",
  light: "lights",
  luce: "lights",
  luci: "lights",
  "gruppo-luci": "lights-group",
  heat: "radiator",
  riscaldamento: "radiator",
  termosifone: "radiator",
  "pompa-di-calore": "heat-pump",
  sicurezza: "security",
  cancello: "gate",
  porta: "door",
  "door-closed": "door",
  "door-open": "door",
  portoncino: "door",
  ingresso: "door",
  tapparelle: "shutters",
  scena: "scene",
  interruttore: "toggle",
  potenza: "power",
  presa: "power",
  auto: "ev",
  acqua: "water",
  telecamera: "camera",
  campanello: "bell",
  stella: "star",
  "riscaldamento-a-pavimento": "floor-heating",
  barbecue: "grill",
  deumidificatore: "dehumidifier",
  pc: "computer",
  computer: "computer",
  stampante: "printer",
  fotovoltaico: "solar",
  solare: "solar",
  batteria: "battery",
  pompa: "pump",
  /* I contatori di casa: il contatore, il manometro, la fiamma del gas. */
  contatore: "meter",
  manometro: "gauge",
  pressione: "gauge",
  /* Il boiler dell'acqua calda, come lo chiama chi ce l'ha. */
  accumulo: "boiler",
  "acqua-calda": "boiler",
  fiamma: "flame",
  metano: "flame",
  /* La pianta in vaso, come la chiama chi la cerca. */
  pianta: "plant",
  piante: "plant",
  vaso: "plant",
  /* Il terrario e le sue lampade, come li chiama chi li cerca. */
  terrario: "terrarium",
  terrari: "terrarium",
  rettile: "terrarium",
  rettili: "terrarium",
  geco: "terrarium",
  "lampada-calda": "heat-lamp",
  nebulizzatore: "mist",
  /* L'acquario, come lo chiama chi lo cerca. */
  acquario: "aquarium",
  pesci: "aquarium",
  pesce: "aquarium",
  irrigazione: "irrigation",
  ascensore: "lift",
  casa: "home",
  /* Le voci nuove del catalogo unico: ognuna al suo disegno di famiglia. */
  alarm: "security",
  allarme: "security",
  warning: "bell",
  attenzione: "bell",
  informazione: "info",
  risolto: "check",
  errore: "error",
  bloccato: "lock",
  unlock: "lock",
  sbloccato: "lock",
  serratura: "lock",
  window: "shutters",
  finestra: "shutters",
  garage: "room-garage",
  movimento: "motion",
  presence: "motion",
  presenza: "motion",
  fire: "fireplace",
  incendio: "fireplace",
  fumo: "smoke",
  gas: "smoke",
  leak: "water",
  perdita: "water",
  flood: "water",
  allagamento: "water",
  temperatura: "thermometer",
  umidita: "humidity",
  sole: "sun",
  notte: "moon",
  vento: "wind",
  rain: "water",
  pioggia: "water",
  "battery-low": "battery",
  plug: "socket",
  vacuum: "robot-vacuum",
  aspirapolvere: "robot-vacuum",
  pool: "room-pool",
  piscina: "room-pool",
  tv: "television",
  casse: "speaker",
  musica: "speaker",
  music: "speaker",
  wifi: "router",
  rete: "router",
  persona: "person",
  animale: "pet",
  pacco: "package",
  posta: "mail",
  telefono: "phone",
  scadenza: "timer",
  shopping: "cart",
  spesa: "cart",
  todo: "list",
  chiave: "key",
  bed: "room-bedroom",
  letto: "room-bedroom",
  away: "door",
  party: "scene",
  festa: "scene",
  movie: "scene",
  film: "scene",
  clean: "broom",
  pulizie: "broom",
  manutenzione: "tools",
  salute: "heart",
  aggiorna: "refresh",
  restart: "refresh",
  riavvia: "refresh",
  /* I varchi (#74). Le quattro classi con cui Home Assistant dichiara
   * un'apertura entrano da qui: sono i nomi che arrivano dal rilevamento,
   * e senza di loro una casa appena importata resterebbe senza disegni. */
  garage_door: "garage-door",
  garage: "garage-door",
  opening: "doorway",
  varco: "doorway",
  finestra: "window",
  porta: "door",
  portone: "front-door",
  "porta-finestra": "french-window",
  portafinestra: "french-window",
  scorrevole: "sliding-door",
  basculante: "garage-door",
  sezionale: "garage-door",
  lucernario: "skylight",
  velux: "skylight",
  botola: "hatch",
  sbarra: "barrier",
  cancello: "gate",
  tapparella: "shutters",
  presenza: "radar",
  mmwave: "radar"
});
var pulito = (valore) => String(valore ?? "").trim().toLowerCase().replace(/^mdi:/, "").replace(/[\s_]+/g, "-");
function chiaveDelDisegno(valore) {
  const token = pulito(valore);
  if (!token) return "";
  if (CORPI[token]) return token;
  const alias = ALIAS[token];
  return alias && CORPI[alias] ? alias : "";
}
function disegnoDelCatalogo(valore, misura = 96) {
  const chiave = chiaveDelDisegno(valore);
  return chiave ? guscio(chiave, CORPI[chiave], misura) : "";
}
function chiaviDaProvare(kind, token, voce = null) {
  const nomi = [];
  const aggiungi = (valore) => {
    const nome = pulito(valore);
    if (nome && !nomi.includes(nome)) nomi.push(nome);
  };
  if (kind === "room" && voce?.id) aggiungi(`room-${voce.id}`);
  aggiungi(token);
  if (voce?.id) {
    aggiungi(voce.id);
    aggiungi(voce.mdi);
  }
  return nomi;
}

// src/core/consumo-del-clima.js
var clean5 = (valore) => String(valore ?? "").trim();
var MILLE = Object.freeze({ kw: 1e3, kilowatt: 1e3 });
var ENERGIA = /^(m|k|g)?wh$/i;
function entitaDelConsumo(unita) {
  return clean5(unita?.consumo);
}
function sogliaDelConsumo(unita) {
  const scritto = unita?.soglia_consumo;
  if (scritto === null || scritto === void 0 || clean5(scritto) === "") return null;
  const valore = Number(String(scritto).replace(",", "."));
  return Number.isFinite(valore) && valore >= 0 ? valore : null;
}
function wattDellUnita(unita, states = {}) {
  const entity = entitaDelConsumo(unita);
  if (!entity) return null;
  const stato = states?.[entity];
  if (!stato) return null;
  const grezzo = clean5(stato.state).toLowerCase();
  if (["unavailable", "unknown", "none", ""].includes(grezzo)) return null;
  const valore = Number(grezzo.replace(",", "."));
  if (!Number.isFinite(valore)) return null;
  const unitaDiMisura = clean5(stato.attributes?.unit_of_measurement).toLowerCase();
  if (ENERGIA.test(unitaDiMisura) || clean5(stato.attributes?.device_class) === "energy")
    return null;
  return valore * (MILLE[unitaDiMisura] || 1);
}
function accesoPerIlConsumo(unita, states = {}) {
  const soglia = sogliaDelConsumo(unita);
  if (soglia === null) return null;
  const watt = wattDellUnita(unita, states);
  if (watt === null) return null;
  return watt >= soglia;
}

// src/core/runtime-metrics.js
function createRuntimeMetrics() {
  const values = { recorderRequests: 0, energyRefreshes: 0, applianceRenders: 0, globalRenders: 0 };
  return Object.freeze({
    increment(key) {
      if (Object.hasOwn(values, key)) values[key] += 1;
    },
    snapshot() {
      return Object.freeze({ ...values });
    },
    reset() {
      Object.keys(values).forEach((key) => {
        values[key] = 0;
      });
    }
  });
}
var runtimeMetrics = createRuntimeMetrics();

// src/core/statistiche-tenute.js
var DURATA_DELLE_STATISTICHE_TENUTE_MS = 14 * 864e5;
var SPAZIO_DELLE_STATISTICHE_TENUTE = 15e5;
var RICORDO_DEL_RECORDER_LENTO_MS = 180 * 864e5;
var CHIAVE_DELLE_RIGHE = "dm_statistiche_tenute_v1";
var CHIAVE_DEL_RECORDER_LENTO = "dm_recorder_a_spicchi_v1";
function spicchiDellArco(start, end) {
  const da = new Date(start);
  const a = new Date(end);
  if (!(da < a)) return [];
  const spicchi = [];
  let inizio = da;
  while (inizio < a) {
    const prossimo = new Date(inizio.getFullYear(), inizio.getMonth() + 1, 1);
    const fine = prossimo < a ? prossimo : a;
    spicchi.push({ start: inizio, end: fine });
    inizio = fine;
  }
  return spicchi;
}
function unisciLeRighe(risposte = []) {
  const perEntita = /* @__PURE__ */ new Map();
  for (const risposta of risposte) {
    for (const [id, righe] of Object.entries(risposta || {})) {
      if (!Array.isArray(righe)) continue;
      const viste = perEntita.get(id) || /* @__PURE__ */ new Map();
      for (const riga of righe) {
        const quando = Date.parse(riga?.start) || Number(riga?.start) || 0;
        if (!viste.has(quando)) viste.set(quando, riga);
      }
      perEntita.set(id, viste);
    }
  }
  return Object.fromEntries(
    [...perEntita].map(([id, viste]) => [
      id,
      [...viste.entries()].sort((x, y) => x[0] - y[0]).map(([, riga]) => riga)
    ])
  );
}
function improntaDellaCasa(root3 = globalThis) {
  try {
    const casa = root3.STATES?.["zone.home"]?.attributes || root3._RAW_STATES?.["zone.home"]?.attributes;
    const lat = Number(casa?.latitude);
    const lon = Number(casa?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return "";
    const testo2 = [
      lat.toFixed(4),
      lon.toFixed(4),
      root3.location?.host || "",
      root3.__DASHBOARDMODERN_INSTANCE__ || ""
    ].join("|");
    let h = 2166136261;
    for (let i = 0; i < testo2.length; i += 1) {
      h ^= testo2.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(36);
  } catch (_errore) {
    return "";
  }
}
var aperti = /* @__PURE__ */ new Map();
function leggi(storage, chiave) {
  try {
    const testo2 = storage?.getItem?.(chiave);
    if (!testo2) return null;
    const gia = aperti.get(chiave);
    if (gia && gia.storage === storage && gia.testo === testo2) return gia.valore;
    const aperto = JSON.parse(testo2);
    const valore = aperto && typeof aperto === "object" ? aperto : null;
    aperti.set(chiave, { storage, testo: testo2, valore });
    return valore;
  } catch (_errore) {
    return null;
  }
}
function scrivi(storage, chiave, valore) {
  try {
    storage?.setItem?.(chiave, JSON.stringify(valore));
    return true;
  } catch (_errore) {
    return false;
  }
}
var StatisticheTenute = class {
  constructor({
    storage = globalThis.localStorage,
    impronta = () => improntaDellaCasa(),
    adesso: adesso3 = () => Date.now(),
    durata = DURATA_DELLE_STATISTICHE_TENUTE_MS,
    spazio = SPAZIO_DELLE_STATISTICHE_TENUTE
  } = {}) {
    this.storage = storage;
    this.impronta = impronta;
    this.adesso = adesso3;
    this.durata = durata;
    this.spazio = spazio;
  }
  chiaveDi(chiave) {
    const casa = this.impronta();
    return casa ? `${casa}|${chiave}` : "";
  }
  prendi(chiave) {
    const completa = this.chiaveDi(chiave);
    if (!completa) return null;
    const voce = leggi(this.storage, CHIAVE_DELLE_RIGHE)?.[completa];
    if (!voce || !(Number(voce.fino) > this.adesso())) return null;
    return voce.righe ?? null;
  }
  metti(chiave, righe) {
    const completa = this.chiaveDi(chiave);
    if (!completa || righe == null) return false;
    const tutte = leggi(this.storage, CHIAVE_DELLE_RIGHE) || {};
    const ora = this.adesso();
    const tenute2 = Object.entries(tutte).filter(
      ([nome, voce]) => nome !== completa && Number(voce?.fino) > ora
    );
    tenute2.push([completa, { fino: ora + this.durata, righe }]);
    while (tenute2.length) {
      const testo2 = JSON.stringify(Object.fromEntries(tenute2));
      if (testo2.length <= this.spazio && scrivi(this.storage, CHIAVE_DELLE_RIGHE, Object.fromEntries(tenute2)))
        return true;
      if (tenute2.length === 1) break;
      tenute2.shift();
    }
    return false;
  }
  /* Se di recente un arco lungo e' scaduto: allora si va a spicchi subito. */
  recorderLento() {
    const casa = this.impronta();
    const da = Number(leggi(this.storage, CHIAVE_DEL_RECORDER_LENTO)?.[casa || "_"]);
    return Number.isFinite(da) && this.adesso() - da < RICORDO_DEL_RECORDER_LENTO_MS;
  }
  segnaIlRecorderLento() {
    const casa = this.impronta() || "_";
    const tutte = { ...leggi(this.storage, CHIAVE_DEL_RECORDER_LENTO) };
    tutte[casa] = this.adesso();
    scrivi(this.storage, CHIAVE_DEL_RECORDER_LENTO, tutte);
  }
};

// src/core/period-service.js
var PERIOD_SOURCES = Object.freeze([
  {
    key: "house",
    group: "house",
    totalKey: "total_energy",
    periodKeys: { day: "daily_energy", month: "monthly_energy", year: "annual_energy" },
    slots: {
      day: "dm.energy_consumo_casa_oggi",
      month: "dm.energy_consumo_casa_mese",
      year: "dm.energy_consumo_casa_anno"
    }
  },
  {
    key: "gridImport",
    group: "grid",
    totalKey: "total_import_energy",
    periodKeys: {
      day: "daily_import_energy",
      month: "monthly_import_energy",
      year: "annual_import_energy"
    },
    slots: {
      day: "dm.energy_energia_prelevata_oggi",
      month: "dm.energy_rete_acquistata_mese",
      year: "dm.energy_rete_acquistata_anno"
    }
  },
  {
    key: "gridExport",
    group: "grid",
    totalKey: "total_export_energy",
    periodKeys: {
      day: "daily_export_energy",
      month: "monthly_export_energy",
      year: "annual_export_energy"
    },
    slots: {
      day: "dm.energy_energia_immessa_oggi",
      month: "dm.energy_rete_venduta_mese",
      year: "dm.energy_rete_venduta_anno"
    }
  },
  {
    key: "solar",
    group: "solar",
    totalKey: "total_energy",
    periodKeys: { day: "daily_energy", month: "monthly_energy", year: "annual_energy" },
    slots: {
      day: "dm.energy_produzione_solare_oggi",
      month: "dm.energy_produzione_solare_mese",
      year: "dm.energy_produzione_solare_anno"
    }
  },
  {
    key: "batteryCharged",
    group: "battery",
    totalKey: "total_charged_energy",
    periodKeys: {
      day: "daily_charged_energy",
      month: "monthly_charged_energy",
      year: "annual_charged_energy"
    },
    slots: {
      day: "dm.energy_batteria_caricata_oggi",
      month: "dm.energy_batteria_caricata_mese",
      year: "dm.energy_batteria_caricata_anno"
    }
  },
  {
    key: "batteryDischarged",
    group: "battery",
    totalKey: "total_discharged_energy",
    periodKeys: {
      day: "daily_discharged_energy",
      month: "monthly_discharged_energy",
      year: "annual_discharged_energy"
    },
    slots: {
      day: "dm.energy_batteria_scaricata_oggi",
      month: "dm.energy_batteria_usata_mese",
      year: "dm.energy_batteria_usata_anno"
    }
  }
]);
var finite = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
function rowTimestamp(row) {
  const raw = row?.start ?? row?.end ?? row?.last_updated ?? row?.timestamp ?? 0;
  const value = typeof raw === "number" ? raw : Date.parse(raw);
  return Number.isFinite(value) ? value : 0;
}
function cumulativeValue(row) {
  return finite(row?.sum);
}
function letturaDelContatore(row) {
  return finite(row?.state);
}
function righeInKilowattora(righe, unita) {
  const elenco2 = Array.isArray(righe) ? righe : [];
  if (inKilowattora(1, unita) === 1) return elenco2;
  return elenco2.map((riga) => {
    const somma = inKilowattora(riga?.sum, unita);
    const lettura = inKilowattora(riga?.state, unita);
    if (somma == null && lettura == null) return riga;
    const copia = { ...riga };
    if (somma != null) copia.sum = somma;
    if (lettura != null) copia.state = lettura;
    return copia;
  });
}
function periodConsumption(rows = [], baseline = null) {
  const ordered = (Array.isArray(rows) ? rows : []).filter(Boolean).slice().sort((left, right) => rowTimestamp(left) - rowTimestamp(right));
  const values = ordered.map(cumulativeValue).filter((value) => value != null);
  const first = cumulativeValue(baseline);
  if (first != null && values.length) values.unshift(first);
  if (values.length < 2) return null;
  return Math.max(0, values.at(-1) - values[0]);
}
var LIMATURA_DEL_RECORDER = 0.02;
function recorderBucketConsumptions(rows = [], baseline = null) {
  const partenza = baseline && cumulativeValue(baseline) != null ? baseline : null;
  const ordered = [partenza, ...Array.isArray(rows) ? rows : []].filter((row) => row && cumulativeValue(row) != null).sort((left, right) => rowTimestamp(left) - rowTimestamp(right));
  const intervalli = partenza ? ordered.slice(1) : ordered;
  let riferimento = partenza ? cumulativeValue(partenza) : null;
  return intervalli.map((row) => {
    const adesso3 = cumulativeValue(row);
    if (riferimento === null) {
      riferimento = adesso3;
      return Object.freeze({ ...row, change: Math.max(0, adesso3) });
    }
    const cresciuto = adesso3 - riferimento;
    if (cresciuto >= 0) {
      riferimento = adesso3;
      return Object.freeze({ ...row, change: cresciuto });
    }
    if (riferimento - adesso3 > riferimento * LIMATURA_DEL_RECORDER) {
      riferimento = adesso3;
      return Object.freeze({ ...row, change: Math.max(0, adesso3) });
    }
    return Object.freeze({ ...row, change: 0 });
  });
}
function mesiDaiGiorni(righe = []) {
  const perMese = /* @__PURE__ */ new Map();
  for (const riga of Array.isArray(righe) ? righe : []) {
    const istante = rowTimestamp(riga);
    if (!istante) continue;
    const quando = new Date(istante);
    const chiave = `${quando.getFullYear()}-${quando.getMonth()}`;
    const crescita = finite(riga?.change) || 0;
    const gia = perMese.get(chiave);
    if (!gia) {
      perMese.set(chiave, {
        start: new Date(quando.getFullYear(), quando.getMonth(), 1).toISOString(),
        change: Math.max(0, crescita),
        sum: cumulativeValue(riga),
        ultimo: istante
      });
      continue;
    }
    gia.change += Math.max(0, crescita);
    if (istante >= gia.ultimo) {
      gia.ultimo = istante;
      const contatore = cumulativeValue(riga);
      if (contatore != null) gia.sum = contatore;
    }
  }
  return [...perMese.values()].sort((sinistra, destra) => Date.parse(sinistra.start) - Date.parse(destra.start)).map(({ ultimo: _ultimo, ...mese }) => Object.freeze(mese));
}
function endOfClosedRange(nextBoundary, now) {
  if (nextBoundary > now) return new Date(now);
  return new Date(nextBoundary);
}
function ilGiornoDelPicco(giorni = []) {
  let picco = null;
  for (const giorno of Array.isArray(giorni) ? giorni : []) {
    const quanto = Number(giorno?.change);
    if (!Number.isFinite(quanto) || quanto <= 0) continue;
    if (picco && quanto <= picco.quanto) continue;
    const quando = new Date(rowTimestamp(giorno));
    picco = { quanto, quando: Number.isFinite(quando.getTime()) ? quando : null };
  }
  return picco;
}
function giorniPerLaMedia(anno, mese, adesso3 = /* @__PURE__ */ new Date()) {
  const anni = Number(anno);
  const mesi = Number(mese);
  if (!Number.isFinite(anni) || !Number.isFinite(mesi)) return 0;
  const oggi = new Date(adesso3);
  const nelMeseInCorso = anni === oggi.getFullYear() && mesi === oggi.getMonth() + 1;
  if (nelMeseInCorso) return oggi.getDate();
  const ultimo = new Date(anni, mesi, 0);
  if (ultimo.getTime() > oggi.getTime()) return 0;
  return ultimo.getDate();
}
function periodRange(kind, selected = /* @__PURE__ */ new Date(), now = /* @__PURE__ */ new Date()) {
  const date = new Date(selected);
  const current = new Date(now);
  let start;
  let next;
  let period;
  if (kind === "day") {
    start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    next = new Date(start);
    next.setDate(next.getDate() + 1);
    period = "hour";
  } else if (kind === "year") {
    start = new Date(date.getFullYear(), 0, 1);
    next = new Date(date.getFullYear() + 1, 0, 1);
    period = "day";
  } else {
    start = new Date(date.getFullYear(), date.getMonth(), 1);
    next = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    period = "day";
  }
  return {
    start,
    end: endOfClosedRange(next, current),
    next,
    period,
    kind
  };
}
function archiDelPeriodo(kind, selected = /* @__PURE__ */ new Date(), now = /* @__PURE__ */ new Date()) {
  const range = periodRange(kind, selected, now);
  if (kind !== "day" || range.end <= range.start) return [range];
  const oraAperta = new Date(range.end);
  oraAperta.setMinutes(0, 0, 0);
  if (oraAperta <= range.start) return [{ ...range, period: "5minute" }];
  if (oraAperta >= range.end) return [range];
  return [
    { ...range, end: oraAperta, next: oraAperta },
    { ...range, start: oraAperta, period: "5minute" }
  ];
}
function baselineRange(kind, start) {
  const baselineStart = new Date(start);
  if (kind === "day") baselineStart.setHours(baselineStart.getHours() - 2);
  else if (kind === "year") baselineStart.setMonth(baselineStart.getMonth() - 1);
  else baselineStart.setDate(baselineStart.getDate() - 2);
  return { start: baselineStart, end: new Date(start) };
}
function resolveEntity(reference, resolver = globalThis.resolveEntity) {
  const original = String(reference || "").trim();
  if (!original) return "";
  try {
    return String(resolver?.(original) || original).trim();
  } catch (_error) {
    return original;
  }
}
function inKilowattora(valore, unita) {
  const numero = Number(valore);
  if (!Number.isFinite(numero)) return null;
  const nome = String(unita || "").trim().toLowerCase();
  if (nome === "wh") return numero / 1e3;
  if (nome === "mwh") return numero * 1e3;
  return numero;
}
function sorgenteDichiarata(entity, states = {}) {
  const id = String(entity ?? "").trim();
  if (!id) return "";
  const dichiarata = states?.[id]?.attributes?.entity_id;
  const nome = typeof dichiarata === "string" ? dichiarata.trim() : Array.isArray(dichiarata) && dichiarata.length === 1 ? String(dichiarata[0] ?? "").trim() : "";
  if (!nome || !nome.includes(".") || nome === id) return "";
  return nome;
}
function unitaDellEntita(entity, states = {}) {
  return String(states?.[entity]?.attributes?.unit_of_measurement || "").trim().toLowerCase();
}
var UNITA_DI_POTENZA = /^(w|kw|mw)$/;
var UNITA_DI_ENERGIA = /^(wh|kwh|mwh)$/;
var PAROLE_DA_CONTATORE = /(^|[\s._-])(total|totale|lifetime|counter|contatore|meter)([\s._-]|$)/;
function isCumulativeEnergyEntity(entityId, states = {}, resolver = (value) => value) {
  const original = String(entityId || "").trim();
  if (!original) return false;
  const resolved = resolveEntity(original, resolver);
  const state = states?.[resolved] || states?.[original] || null;
  const attributes = state?.attributes || {};
  const unita = String(attributes.unit_of_measurement || "").trim().toLowerCase();
  if (UNITA_DI_POTENZA.test(unita)) return false;
  const classe = String(attributes.device_class || "").trim().toLowerCase();
  if (Object.keys(attributes).length && !UNITA_DI_ENERGIA.test(unita) && classe !== "energy")
    return false;
  const stateClass = String(attributes.state_class || "").toLowerCase();
  if (stateClass === "total" || stateClass === "total_increasing") return true;
  const testo2 = `${original} ${resolved} ${attributes.friendly_name || ""}`.toLowerCase();
  return PAROLE_DA_CONTATORE.test(testo2);
}
var STATI_SENZA_LETTURA = /* @__PURE__ */ new Set(["unavailable", "unknown", ""]);
function contatoreCheNonSiLegge(entityId, states = {}, resolver = (value) => value) {
  const original = String(entityId || "").trim();
  if (!original) return false;
  const resolved = resolveEntity(original, resolver);
  const state = states?.[resolved] || states?.[original] || null;
  if (!state) return true;
  const lettura = String(state.state ?? "").trim().toLowerCase();
  if (!STATI_SENZA_LETTURA.has(lettura)) return false;
  const attributes = state.attributes || {};
  const unita = String(attributes.unit_of_measurement || "").trim().toLowerCase();
  if (unita && !UNITA_DI_ENERGIA.test(unita)) return false;
  const stateClass = String(attributes.state_class || "").trim().toLowerCase();
  if (stateClass && stateClass !== "total" && stateClass !== "total_increasing") return false;
  return true;
}
function sourcePlans(energy = {}, kind = "month", states = {}, overrides = {}, resolver = (value) => value) {
  return PERIOD_SOURCES.flatMap((definition) => {
    const group = energy?.[definition.group] || {};
    const explicitKey = definition.periodKeys[kind];
    const explicit2 = String(group?.[explicitKey] || "").trim();
    const total = String(group?.[definition.totalKey] || "").trim();
    const legacy = String(overrides?.[definition.slots[kind]] || "").trim();
    const resolvedExplicit = resolveEntity(explicit2, resolver);
    const resolvedTotal = resolveEntity(total, resolver);
    const explicitAliasesTotal = Boolean(
      explicit2 && total && resolvedExplicit && resolvedExplicit === resolvedTotal
    );
    if (explicit2 && !explicitAliasesTotal) {
      const plans = [
        {
          ...definition,
          kind,
          slot: definition.slots[kind],
          entity: resolvedExplicit,
          source: explicit2,
          direct: true,
          reason: "explicit-period"
        }
      ];
      const historicalSource = total || (isCumulativeEnergyEntity(explicit2, states, resolver) ? explicit2 : "");
      if (historicalSource) {
        plans.push({
          ...definition,
          kind,
          slot: definition.slots[kind],
          entity: resolveEntity(historicalSource, resolver),
          source: historicalSource,
          direct: false,
          fallback: true,
          reason: total ? "canonical-total-fallback" : "explicit-cumulative-fallback"
        });
      }
      return plans;
    }
    const source = total || explicit2 || legacy;
    if (!source) return [];
    if (!total && !explicit2 && !isCumulativeEnergyEntity(legacy, states, resolver)) return [];
    return [
      {
        ...definition,
        kind,
        slot: definition.slots[kind],
        entity: resolveEntity(source, resolver),
        source,
        direct: false,
        reason: explicitAliasesTotal ? "period-aliases-total" : total ? "canonical-total" : "legacy-cumulative"
      }
    ];
  }).map((plan) => ({
    ...plan,
    unita: unitaDellEntita(plan.entity, states),
    sorgente: sorgenteDichiarata(plan.entity, states)
  }));
}
function smistaIPiani(plans = [], selected, states = {}) {
  const valori = /* @__PURE__ */ new Map();
  const direct = plans.filter((plan) => plan.direct);
  const selectedDate = new Date(selected);
  const today = /* @__PURE__ */ new Date();
  const directIsCurrent = (kind) => kind === "day" ? selectedDate.toDateString() === today.toDateString() : kind === "year" ? selectedDate.getFullYear() === today.getFullYear() : selectedDate.getFullYear() === today.getFullYear() && selectedDate.getMonth() === today.getMonth();
  direct.filter((plan) => directIsCurrent(plan.kind)).forEach((plan) => {
    const value = readDirectState(plan.entity, states);
    if (value != null) valori.set(plan.key, value);
  });
  const currentDirectKeys = new Set(
    direct.filter((plan) => directIsCurrent(plan.kind)).map((plan) => plan.key)
  );
  const daRicavare = plans.filter(
    (plan) => !plan.direct && !(plan.fallback && currentDirectKeys.has(plan.key))
  );
  return { valori, daRicavare };
}
function chiaveDellArco(range) {
  return `${range.kind}|${range.period}|${range.start.getTime()}|${range.end.getTime()}`;
}
function crescitaNellArco(righe = [], range, { continuazione = false } = {}) {
  const inizio = range.start.getTime();
  const fine = range.end.getTime();
  const ordinate = (Array.isArray(righe) ? righe : []).slice().sort((sinistra, destra) => rowTimestamp(sinistra) - rowTimestamp(destra));
  const prima = ordinate.filter((riga) => rowTimestamp(riga) < inizio);
  const dentro = ordinate.filter(
    (riga) => rowTimestamp(riga) >= inizio && rowTimestamp(riga) < fine
  );
  const partenza = prima.at(-1) || (continuazione ? null : contatoreNatoDentro(prima, dentro, inizio));
  if (!dentro.length) return null;
  if (!partenza && dentro.length < 2) return null;
  const base = partenza || dentro[0];
  const secchielli = partenza ? dentro : dentro.slice(1);
  return recorderBucketConsumptions(secchielli, base).reduce(
    (totale, riga) => totale + Math.max(0, Number(riga.change) || 0),
    0
  );
}
function energiaPrimaDelleStatistiche(righe = [], range) {
  if (!range?.start || !range?.end) return 0;
  const inizio = range.start.getTime();
  const fine = range.end.getTime();
  const ordinate = (Array.isArray(righe) ? righe : []).slice().sort((sinistra, destra) => rowTimestamp(sinistra) - rowTimestamp(destra));
  if (ordinate.some((riga) => rowTimestamp(riga) < inizio)) return 0;
  const prima = ordinate.find((riga) => rowTimestamp(riga) >= inizio && rowTimestamp(riga) < fine);
  if (!prima) return 0;
  const lettura = letturaDelContatore(prima);
  const somma = cumulativeValue(prima);
  if (lettura == null || somma == null) return 0;
  return Math.max(0, lettura - somma);
}
var GIORNO_MS = 864e5;
var QUANTO_SI_ALLUNGA = 4;
var QUANTO_PUO_SFORARE = 3;
function testaDellArco(righe = [], range, cresciuta = null) {
  const quanta = energiaPrimaDelleStatistiche(righe, range);
  if (!(quanta > 0)) return { quanta: 0, contata: false };
  const corta = { quanta, contata: false };
  const inizio = range.start.getTime();
  const fine = range.end.getTime();
  const dentro = (Array.isArray(righe) ? righe : []).map(rowTimestamp).filter((quando) => Number.isFinite(quando) && quando >= inizio && quando < fine).sort((sinistra, destra) => sinistra - destra);
  if (!dentro.length) return corta;
  if (dentro[0] <= inizio) return corta;
  const misurato = Number(cresciuta);
  if (!Number.isFinite(misurato) || misurato <= 0) return corta;
  const giorniMisurati = (fine - dentro[0]) / GIORNO_MS;
  const giorniDiVuoto = (dentro[0] - inizio) / GIORNO_MS;
  if (giorniMisurati <= 0 || giorniDiVuoto <= 0) return corta;
  if (giorniDiVuoto > giorniMisurati * QUANTO_SI_ALLUNGA) return corta;
  const passo = misurato / giorniMisurati;
  return { quanta, contata: quanta <= passo * giorniDiVuoto * QUANTO_PUO_SFORARE };
}
function contatoreNatoDentro(prima, dentro, inizio) {
  if (prima.length || !dentro.length) return null;
  if (rowTimestamp(dentro[0]) <= inizio) return null;
  return { start: new Date(inizio).toISOString(), sum: 0 };
}
function readDirectState(entity, states = {}) {
  const state = states?.[entity];
  const value = finite(state?.state);
  if (value == null) return null;
  const inKwh = inKilowattora(value, state?.attributes?.unit_of_measurement);
  return inKwh == null ? null : Math.max(0, inKwh);
}
var TEMPO_MASSIMO_STATISTICHE = 6e4;
function chiaveDelleStatistiche(period, startIso, endIso, ids) {
  return `statistics|${period}|${startIso}|${fineDaChiave(endIso)}|${(ids || []).join(",")}`;
}
var CORSIE_DEL_RECORDER = 2;
var PESANTI_PER_IL_RECORDER = Object.freeze(
  /* @__PURE__ */ new Set(["recorder/statistics_during_period", "history/history_during_period"])
);
var PASSO_DELLE_STATISTICHE_MS = 5 * 6e4;
var AFFANNO_DEL_RECORDER_MS = PASSO_DELLE_STATISTICHE_MS;
var VERIFICA_DELLA_PRESA_MS = 5e3;
var VOCI_TENUTE_IN_CACHE = 64;
function arcoChiuso(fine, adesso3 = Date.now()) {
  const a = momentoDi(fine);
  return a != null && a <= adesso3 - PASSO_DELLE_STATISTICHE_MS;
}
function momentoDi(valore) {
  if (valore instanceof Date) return valore.getTime();
  const numero = typeof valore === "number" ? valore : Date.parse(valore);
  return Number.isFinite(numero) ? numero : null;
}
function fineDaChiave(fine, adesso3 = Date.now()) {
  const a = momentoDi(fine);
  if (a == null) return String(fine);
  if (arcoChiuso(a, adesso3)) return new Date(a).toISOString();
  return new Date(
    Math.floor(a / PASSO_DELLE_STATISTICHE_MS) * PASSO_DELLE_STATISTICHE_MS
  ).toISOString();
}
var TEMPO_PER_L_ISTANTANEA = 6e4;
var RIPRESA_DEL_FLUSSO_MS = 1e3;
var RIPRESA_DEL_FLUSSO_MASSIMA_MS = 3e4;
function tempoPerLeStatistiche(start, end, base = 12e3) {
  const da = Date.parse(start);
  const a = Date.parse(end);
  if (!Number.isFinite(da) || !Number.isFinite(a) || a <= da) return base;
  const giorni = (a - da) / 864e5;
  const cresciuto = giorni <= 2 ? base : base + Math.round((giorni - 2) * 500);
  return Math.min(TEMPO_MASSIMO_STATISTICHE, Math.max(base, cresciuto));
}
function eUnErroreDiCompatibilita(errore) {
  const testo2 = String(errore?.message || errore || "").toLowerCase();
  if (!testo2) return false;
  if (/timeout|socket|connection|closed|network|abort/.test(testo2)) return false;
  return /unit|unknown|invalid|unsupported|not a valid|extra keys|required key/.test(testo2);
}
var HomeAssistantBroker = class {
  /* La risposta del periodo corrente vale quanto dura il dato: cinque minuti.
   *
   * Era un minuto, ed era gia' un compromesso; ma il minuto non lo vedeva
   * nessuno, perche' la chiave della cache portava la fine dell'arco al
   * millisecondo — cioe' «adesso» — e ogni giro nasceva una chiave nuova:
   * nessuna risposta e' mai stata riusata, e ogni aggiornamento tornava sul
   * Recorder (dal campo: la CPU del mini PC). Adesso la chiave e' arrotondata
   * al passo con cui le statistiche si compilano, e il tempo che si tiene e'
   * lo stesso passo: prima di allora la stessa domanda porta le stesse righe. */
  constructor({
    timeout = 12e3,
    cacheCurrentMs = PASSO_DELLE_STATISTICHE_MS,
    cacheHistoricalMs = 6e5,
    ripresaDelFlussoMs = RIPRESA_DEL_FLUSSO_MS,
    tenute: tenute2 = new StatisticheTenute()
  } = {}) {
    this.timeout = timeout;
    this.tenute = tenute2;
    this.cacheCurrentMs = cacheCurrentMs;
    this.cacheHistoricalMs = cacheHistoricalMs;
    this.ripresaDelFlussoMs = ripresaDelFlussoMs;
    this.flussoVoluto = null;
    this.ripresaDelFlusso = 0;
    this.tentativiDelFlusso = 0;
    this.inFilaAlRecorder = [];
    this.inCorsoAlRecorder = 0;
    this.recorderLentoDa = 0;
    this.ultimoSegno = 0;
    this.verificaInCorso = null;
    this.socket = null;
    this.connection = null;
    this.authenticated = false;
    this.nextId = 15e4;
    this.pending = /* @__PURE__ */ new Map();
    this.inflight = /* @__PURE__ */ new Map();
    this.cache = /* @__PURE__ */ new Map();
    this.subscription = 0;
    this.statesStarted = false;
    this.avvioDelFlusso = null;
    this.ripresaInCorso = null;
  }
  /* Il flusso degli stati si tiene vivo da solo.
   *
   * Prima si partiva una volta, all'avvio, e se quell'unico tentativo andava
   * male — l'istantanea scaduta, la presa non ancora aperta — nessuno
   * riprovava: niente sottoscrizione, niente eventi, la Home ferma sui numeri
   * dell'avvio finche' non si ricaricava la pagina. Qui si riprova finche'
   * non riesce, con una pausa che si allarga, e si riparte da capo ogni volta
   * che la presa cade (`reset`): e' quello che fa una presa vera. */
  keepStateFeedAlive({ snapshot = true, onReady = () => {
  }, onError = () => {
  } } = {}) {
    this.flussoVoluto = { snapshot, onReady, onError };
    this.tentativiDelFlusso = 0;
    this.ascoltaIlRisveglio();
    return this.riprendiIlFlusso();
  }
  /* La presa dopo che il telefono ha dormito.
   *
   * Dal campo: «Il Recorder di Home Assistant ci ha messo troppo a
   * rispondere… poi non si aggiorna, devo chiudere e riaprire l'app». Con
   * l'app in tasca il sistema congela la pagina, e la rete cambia (5G,
   * Wi-Fi): la presa resta «aperta» per il browser, ma dall'altra parte non
   * c'e' piu' nessuno. Ogni domanda scadeva, la colpa andava al Recorder, e
   * gli eventi che muovono le tessere non arrivavano piu'. Tornando davanti
   * si chiede un «ping» con poco tempo: se non torna, la presa si butta e se
   * ne apre una nuova, col flusso degli stati. */
  ascoltaIlRisveglio() {
    if (this.risveglioInAscolto) return;
    this.risveglioInAscolto = true;
    const doc2 = globalThis.document;
    const sveglia = () => {
      if (doc2?.visibilityState === "hidden") return;
      void this.verificaLaPresa();
    };
    doc2?.addEventListener?.("visibilitychange", sveglia);
    globalThis.addEventListener?.("pageshow", sveglia);
    globalThis.addEventListener?.("online", sveglia);
  }
  /** Se la presa aperta risponde ancora; se no si rifa'. */
  verificaLaPresa(attesa = VERIFICA_DELLA_PRESA_MS) {
    if (this.verificaInCorso) return this.verificaInCorso;
    if (!this.socket || !this.authenticated) {
      if (this.flussoVoluto) void this.riprendiIlFlusso();
      return Promise.resolve(false);
    }
    this.verificaInCorso = this.spedisci({ type: "ping" }, attesa).then(() => true).catch(() => false).finally(() => {
      this.verificaInCorso = null;
    });
    return this.verificaInCorso;
  }
  /* Una ripresa alla volta: quella gia' in corso si aspetta, non se ne
   * parte un'altra (vedi `startStateFeed`). */
  riprendiIlFlusso() {
    if (this.ripresaInCorso) return this.ripresaInCorso;
    const ripresa = this.riprendiIlFlussoUnaVolta().finally(() => {
      if (this.ripresaInCorso === ripresa) this.ripresaInCorso = null;
    });
    this.ripresaInCorso = ripresa;
    return ripresa;
  }
  async riprendiIlFlussoUnaVolta() {
    const voluto = this.flussoVoluto;
    if (!voluto || this.ripresaDelFlusso) return false;
    if (this.statesStarted && this.subscription) return true;
    try {
      await this.startStateFeed({ snapshot: voluto.snapshot });
      this.tentativiDelFlusso = 0;
      voluto.onReady();
      return true;
    } catch (error) {
      voluto.onError(error);
      this.tentativiDelFlusso += 1;
      const attesa = Math.min(
        RIPRESA_DEL_FLUSSO_MASSIMA_MS,
        this.ripresaDelFlussoMs * 2 ** Math.min(10, this.tentativiDelFlusso - 1)
      );
      this.programmaLaRipresa(attesa);
      return false;
    }
  }
  programmaLaRipresa(attesa) {
    if (!this.flussoVoluto || this.ripresaDelFlusso) return;
    this.ripresaDelFlusso = globalThis.setTimeout?.(() => {
      this.ripresaDelFlusso = 0;
      this.riprendiIlFlusso();
    }, attesa) || 0;
  }
  token() {
    if (globalThis.__DASHBOARDMODERN_HOSTED__ === true) return "";
    const values = [
      globalThis.DASHBOARDMODERN_AUTH_TOKEN,
      globalThis.__DASHBOARDMODERN_REAL_TOKEN__,
      globalThis.LONG_LIVED_TOKEN,
      globalThis.HA_TOKEN
    ];
    try {
      const config = JSON.parse(globalThis.localStorage?.getItem("cd_connection") || "{}");
      values.push(config.token, config.access_token);
    } catch (_error) {
    }
    return values.map((value) => String(value || "").trim()).find(Boolean) || "";
  }
  url() {
    const protocol = globalThis.location?.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${globalThis.location?.host || "dashboardmodern-bridge"}/api/websocket`;
  }
  reset(error = null) {
    const socket = this.socket;
    this.socket = null;
    this.connection = null;
    this.authenticated = false;
    this.subscription = 0;
    this.statesStarted = false;
    this.avvioDelFlusso = null;
    this.ripresaInCorso = null;
    if (this.flussoVoluto) this.programmaLaRipresa(this.ripresaDelFlussoMs);
    if (error) {
      this.pending.forEach(({ reject, timer }) => {
        globalThis.clearTimeout?.(timer);
        reject(error);
      });
      this.pending.clear();
      this.inflight.clear();
    }
    try {
      if (socket?.readyState === 1) socket.close();
    } catch (_error) {
    }
  }
  ingestState(state, { emitEvent = true } = {}) {
    const id = String(state?.entity_id || "").trim();
    if (!id) return false;
    const copy = { ...state, attributes: { ...state.attributes || {} } };
    const registries = [];
    try {
      if (typeof _RAW_STATES !== "undefined" && _RAW_STATES) registries.push(_RAW_STATES);
    } catch (_error) {
    }
    try {
      if (typeof STATES !== "undefined" && STATES) registries.push(STATES);
    } catch (_error) {
    }
    globalThis._RAW_STATES ||= {};
    globalThis.STATES ||= {};
    registries.push(globalThis._RAW_STATES, globalThis.STATES);
    [...new Set(registries)].forEach((registry) => {
      registry[id] = copy;
    });
    if (emitEvent && !copy.attributes?.dashboardmodern_derived && typeof globalThis.CustomEvent === "function") {
      globalThis.dispatchEvent?.(
        new globalThis.CustomEvent("dashboardmodern:state-changed", {
          detail: { entity_id: id, state: copy }
        })
      );
    }
    return true;
  }
  handleMessage(event, resolveConnection, rejectConnection) {
    let message;
    try {
      message = JSON.parse(event?.data || event);
    } catch (_error) {
      return;
    }
    this.ultimoSegno = Date.now();
    if (message.type === "auth_required") {
      const token = this.token();
      if (!token) {
        rejectConnection(new Error("Home Assistant token missing"));
        return;
      }
      this.socket?.send(JSON.stringify({ type: "auth", access_token: token }));
      return;
    }
    if (message.type === "auth_ok") {
      this.authenticated = true;
      resolveConnection(this.socket);
      return;
    }
    if (message.type === "auth_invalid") {
      rejectConnection(new Error(message.message || "Invalid Home Assistant authentication"));
      return;
    }
    if (message.type === "event" && message.id === this.subscription) {
      this.ingestState(message.event?.data?.new_state);
      return;
    }
    if (message.type !== "result" && message.type !== "pong" || message.id == null) return;
    const pending = this.pending.get(message.id);
    if (!pending) return;
    this.pending.delete(message.id);
    globalThis.clearTimeout?.(pending.timer);
    if (message.success === false)
      pending.reject(new Error(message.error?.message || "HA request failed"));
    else pending.resolve(message.result ?? null);
  }
  connect() {
    if (this.authenticated && this.socket?.readyState === 1) return Promise.resolve(this.socket);
    if (this.connection) return this.connection;
    if (typeof globalThis.WebSocket !== "function") {
      return Promise.reject(new Error("WebSocket unavailable"));
    }
    this.connection = new Promise((resolve, reject) => {
      let settled = false;
      let timer = 0;
      const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout?.(timer);
        callback(value);
      };
      timer = globalThis.setTimeout?.(() => {
        try {
          if (this.socket) this.socket.close();
        } catch (_error) {
        }
        finish(reject, new Error("Home Assistant connection timeout"));
      }, this.timeout);
      try {
        const socket = new globalThis.WebSocket(this.url());
        this.socket = socket;
        socket.onmessage = (event) => this.handleMessage(
          event,
          (value) => finish(resolve, value),
          (error) => finish(reject, error)
        );
        socket.onerror = () => finish(reject, new Error("Home Assistant connection unavailable"));
        socket.onclose = () => {
          if (this.socket === socket) this.reset();
        };
      } catch (error) {
        finish(reject, error);
      }
    }).catch((error) => {
      this.reset(error);
      throw error;
    }).finally(() => {
      this.connection = null;
    });
    return this.connection;
  }
  /* `timeout` e' per le domande che si sa che pesano — un mese di storico da
   * un Recorder lento, attraverso Nabu Casa — e non deve cambiare il tempo di
   * tutte le altre. Senza, e' quello del broker. */
  /* Al Recorder si chiedono al massimo due cose per volta.
   *
   * Un aggiornamento dell'Energia lancia sette domande insieme — giorno,
   * mese, anno, i dispositivi per ognuno, i carichi — e ognuna e' una lettura
   * delle statistiche sul database. Su un server piccolo si contendono il
   * disco a vicenda: tutte rallentano, qualcuna scade, e la pagina resta sul
   * velo o su «0 kWh · timeout» (dal campo: il mini PC). In fila nessuna
   * domanda aspetta le altre mentre il suo cronometro corre: il tempo concesso
   * parte quando la domanda parte davvero, non quando si mette in fila.
   *
   * Una per volta (1.4.11) era troppo poco: sette domande in fila su un
   * Recorder da due secondi sono quattordici secondi prima del primo numero,
   * «devi velocizzare il caricamento dei dati energia». Due corsie dimezzano
   * l'attesa e restano lontane dalle sette di prima. */
  async request(payload, timeout = this.timeout) {
    if (!PESANTI_PER_IL_RECORDER.has(payload?.type)) return this.spedisci(payload, timeout);
    return new Promise((resolve, reject) => {
      this.inFilaAlRecorder.push(
        () => this.spedisci(payload, timeout).then(resolve, reject).finally(() => {
          this.inCorsoAlRecorder -= 1;
          this.avanzaLaFila();
        })
      );
      this.avanzaLaFila();
    });
  }
  /* La fila va avanti anche quando una domanda cade: chi viene dopo non
   * eredita il fallimento di chi lo precedeva. */
  avanzaLaFila() {
    while (this.inCorsoAlRecorder < CORSIE_DEL_RECORDER && this.inFilaAlRecorder.length) {
      this.inCorsoAlRecorder += 1;
      this.inFilaAlRecorder.shift()();
    }
  }
  /** Se il Recorder ha appena fatto scadere una domanda: chi aggiorna rallenta. */
  recorderInAffanno(adesso3 = Date.now()) {
    return this.recorderLentoDa > 0 && adesso3 - this.recorderLentoDa < AFFANNO_DEL_RECORDER_MS;
  }
  async spedisci(payload, timeout = this.timeout) {
    const socket = await this.connect();
    const id = ++this.nextId;
    const perIlRecorder = payload?.type === "recorder/statistics_during_period";
    if (perIlRecorder) runtimeMetrics.increment("recorderRequests");
    const attesa = Number.isFinite(Number(timeout)) && Number(timeout) > 0 ? Number(timeout) : this.timeout;
    const partita = Date.now();
    return new Promise((resolve, reject) => {
      const timer = globalThis.setTimeout?.(() => {
        this.pending.delete(id);
        const zitta = socket === this.socket && this.ultimoSegno < partita;
        if (zitta && payload?.type === "ping") {
          const persa = new Error("Home Assistant connection lost");
          reject(persa);
          this.reset(persa);
          return;
        }
        if (zitta) void this.verificaLaPresa(Math.min(VERIFICA_DELLA_PRESA_MS, this.timeout));
        else if (perIlRecorder) this.recorderLentoDa = Date.now();
        reject(new Error("Home Assistant response timeout"));
      }, attesa);
      this.pending.set(id, { resolve, reject, timer });
      try {
        socket.send(JSON.stringify({ id, ...payload }));
      } catch (error) {
        globalThis.clearTimeout?.(timer);
        this.pending.delete(id);
        reject(error);
      }
    });
  }
  async cachedRequest(payload, cacheKey, maxAge = 0, timeout = 0) {
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.at < maxAge) {
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, cached);
      return cached.value;
    }
    if (this.inflight.has(cacheKey)) return this.inflight.get(cacheKey);
    const promise = this.request(payload, timeout).then((value) => {
      if (maxAge > 0) {
        this.cache.set(cacheKey, { at: Date.now(), fino: Date.now() + maxAge, value });
        this.potaLaCache();
      }
      return value;
    }).finally(() => this.inflight.delete(cacheKey));
    this.inflight.set(cacheKey, promise);
    return promise;
  }
  /* La cache non cresce per sempre.
   *
   * Prima nessuna voce ne usciva mai: su una plancia accesa giorno e notte —
   * il tablet appeso al muro — la memoria del browser saliva e basta. Escono
   * le scadute, che non risponderebbero piu' a nessuno, e poi le piu' vecchie
   * finche' non si sta dentro il numero di voci che si tengono. */
  potaLaCache(adesso3 = Date.now(), tenute2 = VOCI_TENUTE_IN_CACHE) {
    for (const [chiave, voce] of this.cache) {
      if (Number(voce?.fino) > adesso3) continue;
      this.cache.delete(chiave);
    }
    for (const chiave of this.cache.keys()) {
      if (this.cache.size <= tenute2) break;
      this.cache.delete(chiave);
    }
    return this.cache.size;
  }
  async statistics(ids, start, end, period = "day", unita = {}) {
    const originals = [...new Set((ids || []).map(String).filter(Boolean))];
    if (!originals.length) return {};
    const mapped = new Map(originals.map((id) => [id, resolveEntity(id)]));
    const statisticIds = [...new Set([...mapped.values()].filter(Boolean))];
    const startIso = new Date(start).toISOString();
    const endIso = new Date(end).toISOString();
    const key = chiaveDelleStatistiche(period, startIso, endIso, statisticIds);
    const payload = {
      type: "recorder/statistics_during_period",
      start_time: startIso,
      end_time: endIso,
      statistic_ids: statisticIds,
      period,
      /* Anche `state`, che costa una colonna in piu' sulle stesse righe.
       *
       * E' la lettura del contatore, e serve quando la `sum` del Recorder e'
       * piu' corta della vita dell'apparecchio (vedi `crescitaNellArco`). */
      types: ["sum", "state"],
      units: { energy: "kWh" }
    };
    const { result, grezze } = await this.righeDelRecorder(payload, key, startIso, endIso);
    return Object.fromEntries(
      originals.map((id) => {
        const righe = result?.[mapped.get(id)] || result?.[id] || [];
        if (!grezze) return [id, righe];
        return [id, righeInKilowattora(righe, unita?.[id] || unita?.[mapped.get(id)] || "")];
      })
    );
  }
  /* Le righe di un arco: intero, o un mese alla volta se intero non ci sta.
   *
   * Vedi `statistiche-tenute.js`: l'anno in una domanda sola, su una casa con
   * lo storico grande, scadeva sempre, e scadendo non si teneva mai. Un arco
   * piu' lungo di un mese che scade si rifa' a spicchi — le stesse righe — e
   * da li' in poi quella casa si chiede direttamente a spicchi
   * (`RICORDO_DEL_RECORDER_LENTO_MS`), senza buttare ogni volta il minuto
   * della domanda intera. */
  async righeDelRecorder(payload, key, startIso, endIso) {
    const spicchi = spicchiDellArco(startIso, endIso);
    if (spicchi.length > 1 && this.tenute.recorderLento())
      return this.righeASpicchi(payload, spicchi);
    try {
      return await this.righeDiUnArco(payload, key, startIso, endIso);
    } catch (errore) {
      if (spicchi.length < 2 || !/timeout/i.test(String(errore?.message || errore))) throw errore;
      this.tenute.segnaIlRecorderLento();
      return this.righeASpicchi(payload, spicchi);
    }
  }
  /* Ogni spicchio si tiene per conto suo, non sotto l'arco da cui viene.
   *
   * La chiave portava dentro quella dell'arco intero: il primo del mese
   * l'arco dell'anno si allunga di un mese, la sua chiave cambia, e undici
   * mesi gia' in mano tornavano tutti da chiedere. Uno spicchio e' una
   * domanda come le altre — queste entita', da qui a li' — e chi la rifa'
   * dentro un altro arco trova la stessa risposta. */
  async righeASpicchi(payload, spicchi) {
    const risposte = await Promise.all(
      spicchi.map(({ start, end }) => {
        const da = start.toISOString();
        const a = end.toISOString();
        return this.righeDiUnArco(
          { ...payload, start_time: da, end_time: a },
          chiaveDelleStatistiche(payload.period, da, a, payload.statistic_ids),
          da,
          a
        );
      })
    );
    return {
      result: unisciLeRighe(risposte.map((risposta) => risposta.result)),
      grezze: risposte.some((risposta) => risposta.grezze)
    };
  }
  /* Una domanda sola al Recorder. Se l'arco e' chiuso, la risposta si tiene
   * anche sul dispositivo (`StatisticheTenute`), e da li' si riprende. */
  async righeDiUnArco(payload, key, startIso, endIso) {
    const historical = arcoChiuso(endIso);
    if (historical) {
      const tenuta2 = this.tenute.prendi(key);
      if (tenuta2?.result) return tenuta2;
    }
    const eta = this.cacheHistoricalMs;
    const attesa = tempoPerLeStatistiche(startIso, endIso, this.timeout);
    let result;
    let grezze = false;
    try {
      result = await this.cachedRequest(
        payload,
        key,
        historical ? eta : this.cacheCurrentMs,
        attesa
      );
    } catch (error) {
      if (!eUnErroreDiCompatibilita(error)) throw error;
      const compatiblePayload = { ...payload };
      delete compatiblePayload.units;
      const compatibleKey = `${key}|compat`;
      result = await this.cachedRequest(
        compatiblePayload,
        compatibleKey,
        historical ? eta : this.cacheCurrentMs,
        attesa
      );
      grezze = true;
    }
    if (historical && result && Object.values(result).some((righe) => righe?.length))
      this.tenute.metti(key, { result, grezze });
    return { result, grezze };
  }
  /* Chi si legge dallo stato e chi lo deve ricavare il Recorder.
   *
   * La scelta e' la stessa per chiunque chieda dei valori — l'Energia, gli
   * elettrodomestici, i carichi — e per questo sta scritta una volta sola. */
  async valuesForPlans(plans, selected, states = globalThis.STATES || {}) {
    const { valori, daRicavare } = smistaIPiani(plans, selected, states);
    if (!daRicavare.length) return valori;
    const kind = daRicavare[0].kind;
    const { caduti } = await this.valoriPerArchi(
      archiDelPeriodo(kind, selected).map((range) => ({ plans: daRicavare, range })),
      valori
    );
    if (caduti.length && !valori.size) throw caduti[0].errore;
    return valori;
  }
  /* Piu' archi in una volta: UNA domanda al Recorder per arco.
   *
   * Un aggiornamento dell'Energia erano sette letture delle statistiche —
   * giorno, mese, anno, i dispositivi per ognuno, i carichi — e due di quelle
   * coprivano tredici mesi. Le fonti, i dispositivi e i carichi dello stesso
   * arco chiedono le stesse righe allo stesso pezzo di database: messi
   * insieme sono una domanda sola con piu' entita' dentro, che per il
   * Recorder e' quasi lo stesso lavoro di una (dal campo, la #333: aprendo
   * il Report «il Recorder e' lento» e tutti i valori a zero).
   *
   * E un piano che compare in DUE archi vale la somma delle sue crescite: e'
   * cosi' che l'anno costa poco — i mesi chiusi non cambiano piu', la loro
   * risposta si tiene, e del mese aperto si rilegge solo quello, che e'
   * l'arco che si stava gia' chiedendo per la Mensile.
   *
   * Un arco che cade non porta giu' gli altri: quello che e' arrivato si
   * tiene, e chi ha chiesto decide (vedi il pacchetto parziale dell'Energia). */
  /* I giorni, per chi li chiede.
   *
   * La domanda al Recorder torna GIA' a giorni — `period` di un arco mensile
   * e' `day` — e qui si riducevano a un totale, buttando la serie. Il picco
   * del mese e' il massimo di quella serie: senza tenerla si doveva chiedere
   * di nuovo, e una seconda domanda per un dato che era gia' arrivato e' un
   * giro di Recorder regalato.
   *
   * Si tiene solo per chi mette `conIGiorni` nella richiesta: tenerla per
   * tutte vorrebbe dire portarsi dietro trecento righe per ogni misura di
   * ogni periodo, e a novantanove di quelle non serve nessuno.
   */
  async valoriPerArchi(richieste = [], valori = /* @__PURE__ */ new Map(), alPasso = () => {
  }, giorni = /* @__PURE__ */ new Map(), ammanchi = /* @__PURE__ */ new Map()) {
    const perArco = /* @__PURE__ */ new Map();
    const primoArco = /* @__PURE__ */ new Map();
    for (const { plans = [], range, conIGiorni = false } of richieste) {
      if (!range || !plans.length || range.end <= range.start) continue;
      const chiave = chiaveDellArco(range);
      const gruppo = perArco.get(chiave) || { range, chiave, plans: [], conIGiorni: false };
      gruppo.plans.push(...plans);
      if (conIGiorni) gruppo.conIGiorni = true;
      perArco.set(chiave, gruppo);
      const quando = range.start.getTime();
      for (const plan of plans) {
        if (!plan?.key) continue;
        const visto = primoArco.get(plan.key);
        if (visto == null || quando < visto) primoArco.set(plan.key, quando);
      }
    }
    const caduti = [];
    const gruppi = [...perArco.values()];
    let fatte = 0;
    alPasso(fatte, gruppi.length);
    await Promise.all(
      gruppi.map(async ({ range, chiave, plans, conIGiorni }) => {
        try {
          const ids = [...new Set(plans.map((plan) => plan.entity).filter(Boolean))];
          if (!ids.length) return;
          const baseline = baselineRange(range.kind, range.start);
          const unita = Object.fromEntries(
            plans.filter((plan) => plan.entity).map((plan) => [plan.entity, plan.unita || ""])
          );
          const righe = await this.statistics(ids, baseline.start, range.end, range.period, unita);
          const conLaTestaCorta = plans.filter((plan) => {
            const sorgente = String(plan?.sorgente ?? "").trim();
            if (!sorgente || sorgente === plan.entity) return false;
            const continuazione = (primoArco.get(plan.key) ?? range.start.getTime()) < range.start.getTime();
            if (continuazione) return false;
            return energiaPrimaDelleStatistiche(righe[plan.entity], range) > 0;
          });
          const dalleSorgenti = conLaTestaCorta.length ? await this.statistics(
            [...new Set(conLaTestaCorta.map((plan) => plan.sorgente))],
            baseline.start,
            range.end,
            range.period,
            Object.fromEntries(
              conLaTestaCorta.map((plan) => [plan.sorgente, plan.unita || ""])
            )
          ) : {};
          const piuLunga = new Map(
            conLaTestaCorta.flatMap((plan) => {
              const sue = righe[plan.entity] || [];
              const della = dalleSorgenti[plan.sorgente] || [];
              const primaSua = sue.map(rowTimestamp).filter(Boolean).sort()[0] ?? Infinity;
              const primaDella = della.map(rowTimestamp).filter(Boolean).sort()[0] ?? Infinity;
              if (!della.length || primaDella >= primaSua) return [];
              return [[plan.key, della]];
            })
          );
          for (const plan of plans) {
            const continuazione = (primoArco.get(plan.key) ?? range.start.getTime()) < range.start.getTime();
            const prestate = piuLunga.get(plan.key);
            const mie = prestate || righe[plan.entity];
            const crescita = crescitaNellArco(mie, range, { continuazione });
            const testa = continuazione ? { quanta: 0, contata: false } : testaDellArco(mie, range, crescita);
            if (testa.quanta > 0) ammanchi.set(plan.key, testa);
            if (crescita == null) continue;
            const totale = crescita + (testa.contata ? testa.quanta : 0);
            const arrotondata = Math.round(totale * 1e3) / 1e3;
            valori.set(plan.key, (valori.get(plan.key) ?? 0) + arrotondata);
            if (conIGiorni) {
              const dentro = (mie || []).filter((riga) => {
                const quando = rowTimestamp(riga);
                return quando >= range.start.getTime() && quando < range.end.getTime();
              });
              const prima = (mie || []).filter(
                (riga) => rowTimestamp(riga) < range.start.getTime()
              );
              giorni.set(plan.key, recorderBucketConsumptions(dentro, prima.at(-1) || null));
            }
          }
        } catch (errore) {
          caduti.push({ chiave, errore });
        } finally {
          fatte += 1;
          alPasso(fatte, gruppi.length);
        }
      })
    );
    return { valori, caduti, giorni, ammanchi };
  }
  async valuesForEntities(ids, kind, selected) {
    const plans = [...new Set((ids || []).map(String).filter(Boolean))].map((entity) => ({
      key: entity,
      entity: resolveEntity(entity),
      source: entity,
      kind,
      direct: false
    }));
    return this.valuesForPlans(plans, selected);
  }
  /* Il flusso degli stati: prima la sottoscrizione, poi l'istantanea.
   *
   * Prima era il contrario, e l'istantanea era anche una domanda in piu':
   * il guscio della plancia chiede gia' `get_states` sulla sua presa e
   * riempie i registri che leggono tutti (`STATES`, `_RAW_STATES`), e qui se
   * ne chiedeva un'altra uguale — due volte tutta la casa a ogni avvio,
   * sulla stessa connessione — con dodici secondi di tempo. Sul telefono
   * scadeva, e con lei moriva la sottoscrizione che veniva dopo. Adesso la
   * sottoscrizione parte subito, che e' leggera e non dipende da niente, e
   * l'istantanea si chiede solo a chi non ha un guscio che la porta
   * (`snapshot: false` quando c'e'). */
  /* Un avvio alla volta, come per la ripresa. Dall'Analisi hardware del
   * pannello a muro (12/2026): ogni cambio di stato arrivava alla pagina tre
   * volte. All'avvio il flusso partiva, e mentre la presa si apriva arrivava
   * `pageshow`: la verifica trovava la presa non ancora pronta e riprendeva
   * il flusso una seconda volta. Il «gia' abbonato?» qui sotto guardava solo
   * la sottoscrizione finita, non quella in corso, e sulla stessa presa ne
   * nascevano due — due copie di ogni cambio, piu' quella del guscio. */
  startStateFeed({ snapshot = true } = {}) {
    if (this.statesStarted && this.subscription) return Promise.resolve(true);
    if (this.avvioDelFlusso) return this.avvioDelFlusso;
    this.statesStarted = true;
    const avvio = (async () => {
      try {
        await this.subscribeToStates();
        if (snapshot) await this.snapshotStates();
        return true;
      } catch (error) {
        if (this.avvioDelFlusso === avvio) this.statesStarted = false;
        throw error;
      } finally {
        if (this.avvioDelFlusso === avvio) this.avvioDelFlusso = null;
      }
    })();
    this.avvioDelFlusso = avvio;
    return avvio;
  }
  async subscribeToStates() {
    const socket = await this.connect();
    if (this.subscription && this.socket === socket) return this.subscription;
    const id = ++this.nextId;
    await new Promise((resolve, reject) => {
      const timer = globalThis.setTimeout?.(() => {
        this.pending.delete(id);
        reject(new Error("State subscription timeout"));
      }, this.timeout);
      this.pending.set(id, { resolve, reject, timer });
      socket.send(JSON.stringify({ id, type: "subscribe_events", event_type: "state_changed" }));
    });
    this.subscription = id;
    return id;
  }
  /* Tutti gli stati in una volta, nei registri, senza un evento per ognuno. */
  async snapshotStates() {
    const states = await this.cachedRequest(
      { type: "get_states" },
      "get_states",
      5e3,
      TEMPO_PER_L_ISTANTANEA
    );
    (Array.isArray(states) ? states : []).forEach(
      (state) => this.ingestState(state, { emitEvent: false })
    );
    return Array.isArray(states) ? states.length : 0;
  }
};

// src/core/i-dispositivi-di-home-assistant.js
var CHIAVE_DEI_DISPOSITIVI = "dm_dispositivi_di_home_assistant";
var FRESCHEZZA = 1500;
var pulito2 = (valore) => typeof valore === "string" ? valore.trim() : "";
function nonSiSaNiente(mappe) {
  return !mappe || !mappe.di || !Object.keys(mappe.di).length;
}
function dispositiviDalGuscio(wiz) {
  const registro = wiz?.entReg;
  if (!registro || typeof registro !== "object") return { di: {}, nomi: {} };
  const di = {};
  for (const [entita, riga] of Object.entries(registro)) {
    const id = pulito2(entita);
    const suo = pulito2(riga?.d);
    if (id && suo) di[id] = suo;
  }
  const nomi = {};
  const scritti = wiz?.devNames;
  if (scritti && typeof scritti === "object")
    for (const [suo, nome] of Object.entries(scritti)) {
      const id = pulito2(suo);
      const scritto = pulito2(nome);
      if (id && scritto) nomi[id] = scritto;
    }
  return { di, nomi };
}
var tenute = null;
var letteA = 0;
function adesso() {
  return Date.now();
}
function ricordaIDispositivi(mappe, storage = globalThis.localStorage) {
  if (nonSiSaNiente(mappe)) return false;
  let modelli = mappe.modelli && typeof mappe.modelli === "object" ? mappe.modelli : {};
  if (!Object.keys(modelli).length) modelli = iDispositiviRicordati(storage).modelli || {};
  let scritta = "";
  try {
    scritta = JSON.stringify({ di: mappe.di, nomi: mappe.nomi || {}, modelli });
  } catch (_errore) {
    return false;
  }
  try {
    if (storage?.getItem?.(CHIAVE_DEI_DISPOSITIVI) === scritta) return false;
    storage?.setItem?.(CHIAVE_DEI_DISPOSITIVI, scritta);
  } catch (_errore) {
    return false;
  }
  tenute = { di: mappe.di, nomi: mappe.nomi || {}, modelli };
  letteA = adesso();
  return true;
}
function iDispositiviRicordati(storage = globalThis.localStorage) {
  if (tenute && adesso() - letteA < FRESCHEZZA) return tenute;
  let lette = { di: {}, nomi: {}, modelli: {} };
  try {
    const scritta = storage?.getItem?.(CHIAVE_DEI_DISPOSITIVI);
    const uscita = scritta ? JSON.parse(scritta) : null;
    if (uscita && typeof uscita === "object" && !Array.isArray(uscita))
      lette = {
        di: uscita.di && typeof uscita.di === "object" ? uscita.di : {},
        nomi: uscita.nomi && typeof uscita.nomi === "object" ? uscita.nomi : {},
        modelli: uscita.modelli && typeof uscita.modelli === "object" ? uscita.modelli : {}
      };
  } catch (_errore) {
    lette = { di: {}, nomi: {}, modelli: {} };
  }
  tenute = lette;
  letteA = adesso();
  return lette;
}

// src/core/le-stanze-di-home-assistant.js
var CHIAVE_DELLE_STANZE = "dm_stanze_di_home_assistant";
var FRESCHEZZA2 = 1500;
var pulito3 = (valore) => typeof valore === "string" ? valore.trim() : "";
function elenco(valore) {
  if (Array.isArray(valore)) return valore;
  if (valore && typeof valore === "object") return Object.values(valore);
  return [];
}
function areeDeiDispositivi(dispositivi) {
  const coppie = dispositivi && typeof dispositivi === "object" && !Array.isArray(dispositivi) ? Object.entries(dispositivi).map(([chiave, d]) => [pulito3(d?.id) || pulito3(chiave), d]) : elenco(dispositivi).map((d) => [pulito3(d?.id) || pulito3(d?.device_id), d]);
  const area = /* @__PURE__ */ new Map();
  for (const [id, dispositivo] of coppie) {
    const sua = pulito3(dispositivo?.area_id);
    if (id && sua) area.set(id, sua);
  }
  for (const [id, dispositivo] of coppie) {
    const padre = pulito3(dispositivo?.parent_device_id);
    if (id && padre && !area.has(id) && area.has(padre)) area.set(id, area.get(padre));
  }
  return area;
}
function stanzeDalGuscio(wiz) {
  const registro = wiz?.entReg;
  if (!registro || typeof registro !== "object") return {};
  const mappa = {};
  for (const [entita, riga] of Object.entries(registro)) {
    const id = pulito3(entita);
    if (!id) continue;
    const area = pulito3(riga?.a) || pulito3(wiz?.devArea?.[pulito3(riga?.d)]) || "";
    const nome = area ? pulito3(wiz?.areaNames?.[area]) : "";
    if (nome) mappa[id] = nome;
  }
  return mappa;
}
var tenuta = null;
var letteA2 = 0;
function adesso2() {
  return Date.now();
}
function ricordaLeStanze(mappa, storage = globalThis.localStorage) {
  if (!mappa || typeof mappa !== "object" || !Object.keys(mappa).length) return false;
  let scritta = "";
  try {
    scritta = JSON.stringify(mappa);
  } catch (_errore) {
    return false;
  }
  try {
    if (storage?.getItem?.(CHIAVE_DELLE_STANZE) === scritta) return false;
    storage?.setItem?.(CHIAVE_DELLE_STANZE, scritta);
  } catch (_errore) {
    return false;
  }
  tenuta = mappa;
  letteA2 = adesso2();
  return true;
}
function leStanzeRicordate(storage = globalThis.localStorage) {
  if (tenuta && adesso2() - letteA2 < FRESCHEZZA2) return tenuta;
  let letta = {};
  try {
    const scritta = storage?.getItem?.(CHIAVE_DELLE_STANZE);
    const uscita = scritta ? JSON.parse(scritta) : null;
    if (uscita && typeof uscita === "object" && !Array.isArray(uscita)) letta = uscita;
  } catch (_errore) {
    letta = {};
  }
  tenuta = letta;
  letteA2 = adesso2();
  return letta;
}
function stanzaRicordata(entita, storage = globalThis.localStorage) {
  const id = pulito3(entita);
  if (!id) return "";
  return pulito3(leStanzeRicordate(storage)[id]);
}

// src/sections/shared.js
var root2 = globalThis;
var doc = root2.document;
function segnaLaCaduta(nome, errore) {
  const cadute = globalThis.__DASHBOARDMODERN_PEZZI_CADUTI__ ||= [];
  cadute.push({ pezzo: String(nome || "?"), errore: String(errore?.message || errore) });
  globalThis.console?.error?.(`[DashboardModern] ${nome || "un pezzo"} non e' partito`, errore);
}
function senzaCadere(installa, nome = installa?.name) {
  try {
    return installa();
  } catch (errore) {
    segnaLaCaduta(nome, errore);
    return void 0;
  }
}
var clean6 = (value) => String(value ?? "").trim();
var finite2 = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
var finiteOrNull = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
var activeLocale = () => getLocale();
var english = () => getLocale() === "en";
var locale = () => intlLocale();
var t = (it, en) => {
  const code = getLocale();
  if (code === SOURCE_LOCALE) return it;
  if (code === DEFAULT_LOCALE) return en;
  return translate(en, code);
};
var tr = (en) => translate(en, getLocale());
var esc = (value) => clean6(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
var jsArg = (value) => esc(JSON.stringify(String(value ?? "")));
function readClimateUnits() {
  let values;
  try {
    const raw = root2.localStorage?.getItem?.("cd_clima_units");
    if (raw !== null && raw !== void 0) values = JSON.parse(raw);
  } catch (_error) {
    values = [];
  }
  if (!Array.isArray(values)) values = root2.getClimaUnits?.().slice?.() || [];
  return values.map((item) => ({ ...item, type: canonicalClimateType(item?.type) }));
}
function climaAccesoDaiWatt(entity, states = allStates()) {
  const cercata = clean6(entity);
  if (!cercata) return null;
  const risolta = clean6(root2.resolveEntity?.(cercata) || cercata);
  let unita = null;
  try {
    unita = readClimateUnits().find((voce) => {
      const sua = clean6(voce?.entity || voce?.entity_id || voce?.entities?.[0]);
      return Boolean(sua) && (sua === cercata || sua === risolta);
    }) || null;
  } catch (_errore) {
    return null;
  }
  return accesoPerIlConsumo(unita, states);
}
var ENERGY_RUNTIME_SOURCES = Object.freeze([
  {
    group: "house",
    totalKey: "total_energy",
    periodKeys: ["annual_energy", "monthly_energy", "daily_energy"],
    fallbackKeys: ["annual_energy", "daily_energy"]
  },
  {
    group: "solar",
    totalKey: "total_energy",
    periodKeys: ["annual_energy", "monthly_energy", "daily_energy"],
    fallbackKeys: ["annual_energy", "daily_energy"]
  },
  {
    group: "grid",
    totalKey: "total_import_energy",
    periodKeys: ["annual_import_energy", "monthly_import_energy", "daily_import_energy"],
    fallbackKeys: ["annual_import_energy", "daily_import_energy"]
  },
  {
    group: "grid",
    totalKey: "total_export_energy",
    periodKeys: ["annual_export_energy", "monthly_export_energy", "daily_export_energy"],
    fallbackKeys: ["annual_export_energy", "daily_export_energy"]
  },
  {
    group: "battery",
    totalKey: "total_charged_energy",
    periodKeys: ["annual_charged_energy", "monthly_charged_energy", "daily_charged_energy"],
    fallbackKeys: ["annual_charged_energy", "daily_charged_energy"]
  },
  {
    group: "battery",
    totalKey: "total_discharged_energy",
    periodKeys: [
      "annual_discharged_energy",
      "monthly_discharged_energy",
      "daily_discharged_energy"
    ],
    fallbackKeys: ["annual_discharged_energy", "daily_discharged_energy"]
  }
]);
var ENERGY_RUNTIME_FIELDS = Object.freeze(
  Object.fromEntries(
    ["house", "solar", "grid", "battery"].map((group) => [
      group,
      [
        ...new Set(
          ENERGY_RUNTIME_SOURCES.filter((source) => source.group === group).flatMap((source) => [
            source.totalKey,
            ...source.periodKeys
          ])
        )
      ]
    ])
  )
);
function resolveConfiguredEntity(reference, resolver = root2.resolveEntity) {
  const original = clean6(reference);
  if (!original) return "";
  try {
    return clean6(resolver?.(original) || original);
  } catch (_error) {
    return original;
  }
}
function entityExists(reference, states = {}, resolver = root2.resolveEntity) {
  const original = clean6(reference);
  if (!original) return false;
  if (original.startsWith("dm.")) return true;
  const resolved = resolveConfiguredEntity(original, resolver);
  return Boolean(states?.[original] || states?.[resolved]);
}
function cumulativeEntity(reference, states = {}, resolver = root2.resolveEntity) {
  const original = clean6(reference);
  if (!original) return false;
  const resolved = resolveConfiguredEntity(original, resolver);
  const current = states?.[resolved] || states?.[original];
  const stateClass = clean6(current?.attributes?.state_class).toLowerCase();
  return stateClass === "total" || stateClass === "total_increasing";
}
function sanitizeEnergyModel(value = {}, states = allStates(), resolver = root2.resolveEntity) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const snapshot = states && typeof states === "object" ? states : {};
  if (!Object.keys(snapshot).length) return value;
  let result = value;
  let changed = false;
  const ensureGroup = (group) => {
    if (!changed) {
      result = { ...value };
      changed = true;
    }
    if (result[group] === value[group]) result[group] = { ...value[group] || {} };
    else if (!result[group]) result[group] = {};
    return result[group];
  };
  for (const [group, keys] of Object.entries(ENERGY_RUNTIME_FIELDS)) {
    for (const key of keys) {
      const reference = clean6(value[group]?.[key]);
      if (!reference || entityExists(reference, snapshot, resolver)) continue;
      ensureGroup(group)[key] = "";
    }
  }
  for (const source of ENERGY_RUNTIME_SOURCES) {
    const group = result[source.group] || value[source.group] || {};
    const total = clean6(group[source.totalKey]);
    if (!total || !entityExists(total, snapshot, resolver)) continue;
    for (const key of source.periodKeys) {
      if (!clean6(group[key])) continue;
      ensureGroup(source.group)[key] = "";
    }
  }
  for (const source of ENERGY_RUNTIME_SOURCES) {
    const group = result[source.group] || value[source.group] || {};
    const total = clean6(group[source.totalKey]);
    if (total && entityExists(total, snapshot, resolver)) continue;
    const fallback = source.fallbackKeys.map((key) => clean6(group[key])).find(
      (reference) => entityExists(reference, snapshot, resolver) && cumulativeEntity(reference, snapshot, resolver)
    );
    if (fallback) ensureGroup(source.group)[source.totalKey] = fallback;
  }
  return result;
}
function energyPeriodConflicts(value = {}, states = allStates(), resolver = root2.resolveEntity) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const snapshot = states && typeof states === "object" ? states : {};
  const conflicts = [];
  for (const source of ENERGY_RUNTIME_SOURCES) {
    const group = value[source.group] || {};
    const total = clean6(group[source.totalKey]);
    if (!total || !entityExists(total, snapshot, resolver)) continue;
    const resolvedTotal = resolveConfiguredEntity(total, resolver);
    const ignored = source.periodKeys.map((key) => ({ key, entity: clean6(group[key]) })).filter(
      ({ entity }) => entity && entity !== total && resolveConfiguredEntity(entity, resolver) !== resolvedTotal && entityExists(entity, snapshot, resolver)
    );
    if (ignored.length)
      conflicts.push({ group: source.group, totalKey: source.totalKey, total, ignored });
  }
  return conflicts;
}
function dashboardStore() {
  return root2.DashboardModernModules?.store || null;
}
function section(name, fallback) {
  try {
    const store = dashboardStore();
    const value = (store?.peekSection ? store.peekSection(name) : store?.getSection?.(name)) ?? fallback;
    return name === "energy" ? sanitizeEnergyModel(value, allStates(), root2.resolveEntity) : value;
  } catch (_error) {
    return fallback;
  }
}
function roomLabel(reference) {
  const cercato = String(reference ?? "").trim();
  if (!cercato) return "";
  try {
    const stanze = section("rooms", readJson("cd_stanze", [])) || [];
    for (const room of Array.isArray(stanze) ? stanze : []) {
      const id = String(room?.id ?? "").trim();
      const nome = String(room?.name ?? "").trim();
      if (id && id === cercato || nome && nome === cercato) return nome || cercato;
    }
  } catch (_error) {
  }
  return cercato;
}
function roomOptionsMarkup(selected = "", vuoto = "") {
  const stanze = section("rooms", readJson("cd_stanze", [])) || [];
  const scelto = String(selected ?? "").trim();
  const righe = (Array.isArray(stanze) ? stanze : []).map((room) => {
    const valore = String(room?.id || room?.name || "").trim();
    if (!valore) return "";
    const attiva = [room?.id, room?.name].map((voce) => String(voce ?? "").trim()).includes(scelto);
    const simbolo = String(room?.icon || "").trim();
    const glifo = simbolo && !simbolo.startsWith("mdi:") ? `${esc(simbolo)} ` : "";
    return `<option value="${esc(valore)}"${attiva ? " selected" : ""}>${glifo}${esc(room?.name || valore)}</option>`;
  });
  return [`<option value="">— ${esc(vuoto)} —</option>`, ...righe.filter(Boolean)].join("");
}
function gettoneDiAccesso() {
  if (root2.__DASHBOARDMODERN_HOSTED__ === true) return "";
  const valori = [
    root2.DASHBOARDMODERN_AUTH_TOKEN,
    root2.__DASHBOARDMODERN_REAL_TOKEN__,
    root2.LONG_LIVED_TOKEN,
    root2.HA_TOKEN
  ];
  try {
    const collegamento = readJson("cd_connection", {});
    valori.push(collegamento.token, collegamento.access_token);
  } catch (_error) {
  }
  return valori.map(clean6).find((valore) => valore && valore !== "__dashboardmodern_hosted__") || "";
}
function chiediAHomeAssistant(payload, timeout = 8e3) {
  return new Promise((resolve, reject) => {
    const socket = lexicalGlobal("ws");
    const pending = lexicalGlobal("pendingWsCallbacks");
    if (!socket || socket.readyState !== 1 || !pending) {
      reject(new Error("socket"));
      return;
    }
    let id = 0;
    try {
      id = root2.eval("msgId++");
    } catch (_error) {
      reject(new Error("msgId"));
      return;
    }
    const timer = root2.setTimeout?.(() => {
      delete pending[id];
      reject(new Error("timeout"));
    }, timeout);
    pending[id] = (message) => {
      root2.clearTimeout?.(timer);
      if (message?.success === false) {
        const errore = new Error(clean6(message?.error?.message) || "home assistant");
        const codice = clean6(message?.error?.code);
        if (codice) errore.code = codice;
        const motivo = clean6(message?.error?.motivo);
        if (motivo) errore.motivo = motivo;
        const chiave = clean6(message?.error?.translation_key);
        if (chiave) {
          errore.chiave = chiave;
          errore.dominio = clean6(message?.error?.translation_domain);
          const pezzi = message?.error?.translation_placeholders;
          errore.segnaposto = pezzi && typeof pezzi === "object" ? { ...pezzi } : {};
        }
        reject(errore);
      } else resolve(message?.result);
    };
    try {
      socket.send(JSON.stringify({ ...payload, id }));
    } catch (error) {
      root2.clearTimeout?.(timer);
      delete pending[id];
      reject(error);
    }
  });
}
var LENTE_SELECTOR = ".dm-entity-picker,.dm-animale-pick,.dm-robot-pick:not(.dm-robot-aggiungi),button[onclick*='wzPickEntity']";
function lexicalGlobal(name) {
  try {
    const value = root2.eval?.(`typeof ${name} !== "undefined" && ${name} ? ${name} : null`);
    if (value) return value;
  } catch (_error) {
  }
  return root2[name] ?? null;
}
var stanzeGiaRicordate = false;
var dispositiviGiaRicordati = false;
function stanzaDiHomeAssistant(entity) {
  const id = clean6(entity);
  if (!id) return "";
  const wiz = lexicalGlobal("WIZ");
  const riga = wiz?.entReg?.[id];
  if (riga) {
    if (!stanzeGiaRicordate) {
      stanzeGiaRicordate = true;
      ricordaLeStanze(stanzeDalGuscio(wiz));
    }
    if (!dispositiviGiaRicordati) {
      dispositiviGiaRicordati = true;
      ricordaIDispositivi(dispositiviDalGuscio(wiz));
    }
    const area = riga.a || (riga.d ? wiz?.devArea?.[riga.d] : "");
    const nome = area ? clean6(wiz?.areaNames?.[area]) : "";
    if (nome) return nome;
  }
  return stanzaRicordata(id);
}
function setLexicalGlobal(name, value) {
  if (!/^[A-Za-z_$][\w$]*$/.test(String(name || ""))) return false;
  try {
    root2.eval?.(`typeof ${name} !== "undefined" && (${name} = ${JSON.stringify(value)})`);
    return true;
  } catch (_error) {
    return false;
  }
}
function nomeDellEntita(entity, scelto, states) {
  const suo = clean6(scelto);
  if (suo) return suo;
  const id = clean6(entity);
  if (!id) return "";
  const mappa = states && typeof states === "object" ? states : allStates();
  const amichevole = clean6(mappa?.[id]?.attributes?.friendly_name);
  if (amichevole) return amichevole;
  const coda = id.split(".").slice(1).join(".").replaceAll("_", " ").trim();
  if (!coda) return id;
  return coda.charAt(0).toUpperCase() + coda.slice(1);
}
function allStates() {
  const raw = lexicalGlobal("_RAW_STATES");
  const registry = raw && typeof raw === "object" ? raw : lexicalGlobal("STATES");
  const hosted = [root2.__HASS__?.states, root2.hass?.states].filter(
    (value) => value && typeof value === "object"
  );
  if (!hosted.length && !globalThis.__DM_SLOW_STATES__)
    return registry && typeof registry === "object" ? registry : {};
  const values = hosted.length ? Object.assign({}, ...hosted) : {};
  for (const name of ["_RAW_STATES", "STATES"]) {
    const lexical = lexicalGlobal(name);
    if (!lexical || typeof lexical !== "object") continue;
    Object.defineProperties(values, Object.getOwnPropertyDescriptors(lexical));
  }
  return values;
}
function isLifetimeMeter(entity) {
  return isCumulativeEnergyEntity(entity, allStates());
}
var SEZIONI_PIENE = "__DASHBOARDMODERN_SEZIONI_PIENE__";
function segnaContenuto(chiave, piena) {
  const mappa = root2[SEZIONI_PIENE] ||= {};
  mappa[String(chiave)] = Boolean(piena);
  return Boolean(piena);
}
function contenutoNoto(chiave) {
  return root2[SEZIONI_PIENE]?.[String(chiave)];
}
function readJson(key, fallback) {
  try {
    return JSON.parse(root2.localStorage?.getItem(key) || "") ?? fallback;
  } catch (_error) {
    return fallback;
  }
}
function quandoSiCambiaPagina(callback) {
  doc?.addEventListener?.(
    "click",
    (event) => {
      if (event.target?.closest?.("[data-tab],[data-page],.bottom-nav-btn,.back-home-btn"))
        root2.setTimeout?.(callback, 0);
    },
    true
  );
  root2.addEventListener?.("pageshow", callback);
  return true;
}
var SEGNO_DEL_PARCHEGGIO = "__DASHBOARDMODERN_PARCHEGGIATA__";
var MURO_ACCESO = "dm-muro-acceso";
function sulPannelloAMuro() {
  return root2.__GDAHOME_MURO__ === true;
}
function planciaVisibile(documento = doc) {
  if (root2[SEGNO_DEL_PARCHEGGIO] === true) return false;
  if (documento?.documentElement?.classList?.contains?.(MURO_ACCESO)) return false;
  return documento?.visibilityState !== "hidden";
}
function paginaVisibile(pageId, documento = doc) {
  if (!planciaVisibile(documento)) return false;
  const pagina = documento?.getElementById?.(pageId);
  return !pagina || pagina.classList.contains("active");
}
function ilCambioTocca(event, ids) {
  const elenco2 = ids instanceof Set ? ids : new Set((Array.isArray(ids) ? ids : [ids]).map(clean6).filter(Boolean));
  if (!elenco2.size) return true;
  const detail = event?.detail;
  const cambiate = detail?.entity_ids || (detail?.entity_id ? [detail.entity_id] : null);
  if (!Array.isArray(cambiate) && !cambiate) return true;
  for (const id of Array.isArray(cambiate) ? cambiate : [cambiate]) {
    if (elenco2.has(clean6(id))) return true;
  }
  return false;
}
var CHIAVE_SOLO_LETTURA = "cd_solo_lettura";
function entitaSoloLettura() {
  const mappa = readJson(CHIAVE_SOLO_LETTURA, {});
  return mappa && typeof mappa === "object" ? mappa : {};
}
function siComanda(entity, bloccate = entitaSoloLettura()) {
  const id = String(entity ?? "").trim();
  if (!id) return true;
  return bloccate[id] !== true;
}
function segnaSoloLettura(entity, bloccata) {
  const id = String(entity ?? "").trim();
  if (!id) return false;
  const mappa = entitaSoloLettura();
  if (bloccata) {
    if (mappa[id] === true) return false;
    mappa[id] = true;
  } else {
    if (!(id in mappa)) return false;
    delete mappa[id];
  }
  return writeJsonIfChanged(CHIAVE_SOLO_LETTURA, mappa, { sync: false });
}
function righeDelDocumento(body, attributo, lista, leggi2, tieni) {
  const next = Array.isArray(lista) ? lista.slice() : [];
  for (const riga of body?.querySelectorAll?.(`[${attributo}]`) || []) {
    const posizione = Number(riga.getAttribute(attributo));
    if (!Number.isFinite(posizione) || !next[posizione]) continue;
    const bozza = leggi2(riga, next[posizione], posizione);
    if (!tieni || tieni(bozza, next[posizione], posizione)) next[posizione] = bozza;
  }
  return next;
}
var NOTA_DI_SCHEDA = "font-size:11.5px;line-height:1.45;color:var(--text-dim,#64748b)";
var ORDINE_IMPOSTAZIONI = Object.freeze({
  lingua: 10,
  chiosco: 15,
  testaFissa: 17,
  tornaAllaHome: 18,
  assist: 20,
  sezioni: 30
});
var dopoIGenerali = (corpo) => corpo?.querySelector?.('[onclick*="edSaveGeneral"]') || null;
var ATTRIBUTO_ORDINE = "data-dm-ordine";
function inserisciInOrdine(dentro, riga, ordine, ancora) {
  if (!dentro || !riga) return null;
  const posto = finite2(ordine, 0);
  riga.setAttribute(ATTRIBUTO_ORDINE, String(posto));
  const sorelle = [...dentro.querySelectorAll?.(`[${ATTRIBUTO_ORDINE}]`) || []].filter(
    (nodo) => nodo !== riga && nodo.parentElement === dentro
  );
  const dopo = sorelle.find((nodo) => finite2(nodo.getAttribute(ATTRIBUTO_ORDINE), 0) > posto);
  if (dopo) dentro.insertBefore(riga, dopo);
  else if (sorelle.length) sorelle[sorelle.length - 1].after(riga);
  else {
    const partenza = ancora?.(dentro);
    if (partenza) partenza.after(riga);
    else dentro.prepend(riga);
  }
  return riga;
}
var SCRITTE_DALL_ANTEPRIMA = Object.freeze(["cd_disposizione", "cd_disegni", "cd_navbar_order"]);
function writeJsonIfChanged(key, value, { sync = true } = {}) {
  const serialized = JSON.stringify(value);
  if (root2.__DASHBOARDMODERN_ANTEPRIMA__ && SCRITTE_DALL_ANTEPRIMA.includes(key)) {
    try {
      root2.parent?.dmScriviDallAnteprima?.(key, value);
    } catch (_error) {
    }
  }
  if (root2.localStorage?.getItem(key) === serialized) return false;
  root2.localStorage?.setItem(key, serialized);
  if (sync) {
    root2.cdMarkDirty?.();
    root2.cdSyncPush?.();
  }
  return true;
}
function reloadDashboard() {
  try {
    if (root2.__DASHBOARDMODERN_RELOAD__?.()) return true;
  } catch (_error) {
  }
  try {
    root2.location?.reload?.();
    return true;
  } catch (_error) {
    return false;
  }
}
function installStyle(id, css) {
  if (!doc?.head || doc.getElementById(id)) return false;
  const style = doc.createElement("style");
  style.id = id;
  style.textContent = css;
  doc.head.append(style);
  return true;
}
function restyleOnLocaleChange(id, build) {
  return onLocaleChange(() => {
    const style = doc?.getElementById(id);
    if (!style) return;
    const css = build();
    if (style.textContent !== css) style.textContent = css;
  });
}
function applyTemperatureReading(card, temperature, humidity) {
  if (!card?.style) return false;
  const hasReading = Number.isFinite(temperature);
  if (hasReading) {
    const position = Math.min(100, Math.max(0, (temperature - 10) / 22 * 100));
    card.style.setProperty("--dm-temp-pos", position.toFixed(1));
  } else {
    card.style.removeProperty("--dm-temp-pos");
  }
  if (Number.isFinite(humidity))
    card.style.setProperty("--dm-hum", Math.min(100, Math.max(0, humidity)).toFixed(0));
  else card.style.removeProperty("--dm-hum");
  card.dataset.dmReading = hasReading ? "on" : "off";
  card.dataset.dmHumidity = Number.isFinite(humidity) ? "on" : "off";
  return true;
}
function temperatureCardLabels(room = {}, entry = {}) {
  const id = clean6(entry.id);
  const primary = !id || id === "primary";
  const temperature = primary ? clean6(room.temp_name || room.temperature_name) : clean6(entry.name);
  const humidity = primary ? clean6(room.hum_name || room.humidity_name) : "";
  return {
    temperature: temperature || t("Temperatura", "Temperature"),
    humidity: humidity || t("Umidità", "Humidity")
  };
}
function comfortBadgeText(label) {
  const value = clean6(label);
  if (/^(non disponibile|unavailable)$/i.test(value)) return t("N/D", "N/A");
  return value;
}
function writeIconGlyph(target, icon, { size = 26, fallback = "🔌", kind = "action" } = {}) {
  if (!target) return false;
  const token = clean6(icon) || fallback;
  if (!/^mdi:/i.test(token)) {
    if (target.textContent !== token) target.textContent = token;
    return true;
  }
  try {
    if (root2.DashboardModernIconEngine?.render?.(target, kind, token, { size })) return true;
  } catch (_error) {
  }
  target.innerHTML = iconGlyphHtml(token, { size, fallback, kind });
  return true;
}
function iconGlyphHtml(icon, { size = 26, fallback = "🔌", kind = "action" } = {}) {
  const token = clean6(icon) || fallback;
  if (!/^mdi:/i.test(token)) return esc(token);
  try {
    const markup = root2.DashboardModernIconEngine?.markup?.(kind, token, { size });
    if (markup) return markup;
  } catch (_error) {
  }
  try {
    const legacy = root2.cdIconMarkup?.(token, size);
    if (legacy && legacy !== token) return legacy;
  } catch (_error) {
  }
  return esc(fallback);
}
function disegnoDiCasa(token, { misura = 26, ripiego = "" } = {}) {
  const nostro = disegnoDelCatalogo(token, misura);
  if (nostro) return nostro;
  const scorta = ripiego ? disegnoDelCatalogo(ripiego, misura) : "";
  if (!clean6(token)) return scorta;
  return iconGlyphHtml(token, { size: misura, fallback: "" }) || scorta;
}
function afterResult(result, callback) {
  if (result && typeof result.finally === "function") return result.finally(callback);
  callback();
  return result;
}
function wrapFunction(name, marker, callback) {
  const current = root2[name];
  if (typeof current !== "function" || current[marker]) return false;
  function wrapped(...args) {
    return afterResult(current.apply(this, args), () => root2.queueMicrotask?.(callback));
  }
  Object.assign(wrapped, current);
  wrapped[marker] = true;
  wrapped.__dmPrevious = current;
  root2[name] = wrapped;
  return true;
}
function onEditorRedraw(marker, callback) {
  const avvolto = wrapFunction("editorSwitch", marker, callback);
  const gia = root2.__dmEditorRedrawMarkers ||= /* @__PURE__ */ new Set();
  if (!gia.has(marker)) {
    gia.add(marker);
    root2.addEventListener?.("dashboardmodern:editor-rendered", () => {
      try {
        callback();
      } catch (_error) {
      }
    });
  }
  return avvolto;
}
function riquadroDelleTelecamere() {
  const campo = doc?.querySelector?.("#ed-body #ed-cam-ent");
  return campo?.closest?.("details.ed-acc") || null;
}
function tieniIlBloccoNellaScheda(marker, disegna) {
  const registro = root2.__dmBlocchiDellaScheda ||= /* @__PURE__ */ new Map();
  const richiama = () => {
    try {
      disegna();
    } catch (_errore) {
    }
  };
  const aggancia = () => {
    onEditorRedraw(marker, richiama);
    const corpo = doc?.getElementById?.("ed-body");
    const suo = registro.get(marker);
    if (!corpo || suo?.corpo === corpo) return;
    suo?.osservatore?.disconnect?.();
    if (typeof root2.MutationObserver !== "function") {
      registro.set(marker, { corpo, osservatore: null });
      return;
    }
    const osservatore = new root2.MutationObserver(() => root2.queueMicrotask?.(richiama));
    osservatore.observe(corpo, { childList: true });
    registro.set(marker, { corpo, osservatore });
  };
  if (!registro.has(marker)) {
    registro.set(marker, { corpo: null, osservatore: null });
    doc?.addEventListener?.(
      "click",
      () => root2.queueMicrotask?.(() => {
        aggancia();
        richiama();
      }),
      true
    );
  }
  aggancia();
  richiama();
  return aggancia;
}
function selectedPeriod() {
  const now = /* @__PURE__ */ new Date();
  const month = Number(doc?.getElementById("ed-sel-month")?.value);
  const year = Number(doc?.getElementById("ed-sel-year")?.value);
  return {
    month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : now.getMonth() + 1,
    year: Number.isInteger(year) && year >= 2e3 ? year : now.getFullYear()
  };
}
function formatNumber(value, digits = 1) {
  return finite2(value).toLocaleString(locale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
}
function scriviSeCambia(nodo, markup) {
  if (!nodo) return false;
  const testo2 = String(markup ?? "");
  rivendica(nodo);
  if (nodo.dataset?.dmScritto === testo2 && nodo.textContent === nodo.dataset.dmTesto) return false;
  nodo.innerHTML = testo2;
  if (nodo.dataset) {
    nodo.dataset.dmScritto = testo2;
    nodo.dataset.dmTesto = nodo.textContent;
  }
  return true;
}
function rattoppaSeCambia(nodo, markup, { tieni } = {}) {
  if (!nodo) return false;
  const testo2 = String(markup ?? "");
  rivendica(nodo);
  if (nodo.dataset?.dmScritto === testo2 && nodo.textContent === nodo.dataset.dmTesto) return false;
  const stampo = nodo.ownerDocument?.createElement?.("template");
  if (!stampo?.content || nodo.dataset?.dmScritto === void 0) {
    nodo.innerHTML = testo2;
  } else {
    stampo.innerHTML = testo2;
    rattoppaIFigli(nodo, stampo.content, tieni);
  }
  if (nodo.dataset) {
    nodo.dataset.dmScritto = testo2;
    nodo.dataset.dmTesto = nodo.textContent;
  }
  return true;
}
function stessoPezzo(a, b) {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType !== 1) return true;
  if (a.nodeName !== b.nodeName) return false;
  return a.nodeName !== "INPUT" || a.getAttribute("type") === b.getAttribute("type");
}
function rattoppaIFigli(vecchio, nuovo, tieni) {
  let a = vecchio.firstChild;
  let b = nuovo.firstChild;
  while (b) {
    const prossimo = b.nextSibling;
    if (!a) {
      vecchio.appendChild(b);
    } else {
      const dopo = a.nextSibling;
      if (stessoPezzo(a, b)) rattoppaIlPezzo(a, b, tieni);
      else vecchio.replaceChild(b, a);
      a = dopo;
    }
    b = prossimo;
  }
  while (a) {
    const dopo = a.nextSibling;
    a.remove();
    a = dopo;
  }
}
function rattoppaIlPezzo(a, b, tieni) {
  if (a.nodeType !== 1) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    return;
  }
  if (tieni?.(a, b)) return;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value, namespaceURI } of b.attributes) {
    if (a.getAttribute(name) === value) continue;
    if (namespaceURI) a.setAttributeNS(namespaceURI, name, value);
    else a.setAttribute(name, value);
  }
  rattoppaIFigli(a, b, tieni);
  if (a.nodeName === "INPUT") {
    if (a.value !== b.value) a.value = b.value;
    if (a.checked !== b.checked) a.checked = b.checked;
  } else if (a.nodeName === "TEXTAREA") {
    if (a.value !== b.value) a.value = b.value;
  } else if (a.nodeName === "SELECT") {
    if (a.selectedIndex !== b.selectedIndex) a.selectedIndex = b.selectedIndex;
  }
}
var IL_CONTO = "__dmContoDelleFasce";
function registraIlContoDelleFasce(lettore) {
  root2[IL_CONTO] = typeof lettore === "function" ? lettore : null;
  return true;
}
function ilContoEsattoDelleFasce(periodo) {
  try {
    const lettore = root2[IL_CONTO];
    if (typeof lettore !== "function") return null;
    const conto = periodo === void 0 ? lettore() : lettore(periodo);
    return conto && Number.isFinite(Number(conto.euro)) ? conto : null;
  } catch (_error) {
    return null;
  }
}
function scriviTestoSeCambia(nodo, testo2) {
  if (!nodo) return false;
  const valore = String(testo2 ?? "");
  rivendica(nodo);
  if (nodo.textContent === valore) return false;
  nodo.textContent = valore;
  return true;
}
function rivendica(nodo) {
  if (nodo.dataset && nodo.dataset.dmPadrone !== "moduli") nodo.dataset.dmPadrone = "moduli";
}
function chiamaServizio(comando) {
  if (!comando) return false;
  const nomi = ["cdCallServiceJson", "dmCallHaService", "callService"];
  for (const nome of nomi) {
    if (typeof root2[nome] !== "function") continue;
    try {
      root2[nome](comando.domain, comando.service, comando.data)?.catch?.(() => {
      });
    } catch (_errore) {
      return false;
    }
    return true;
  }
  return false;
}

export {
  DEFAULT_LOCALE,
  SOURCE_LOCALE,
  supportedLocales,
  localeInfo,
  resolveLocale,
  reverseLookup,
  translate,
  pick,
  LOCALE_STORAGE_KEY,
  LOCALE_LEGACY_KEY,
  LOCALE_EVENT,
  readStoredLocale,
  hostLocale,
  detectLocale,
  getLocale,
  intlLocale,
  isRtl,
  applyDocumentLocale,
  setLocale,
  initLocale,
  onLocaleChange,
  resetLocale,
  segnoPiuAlto,
  prossimoIdentificativo,
  PRIMO_IMPIANTO,
  PLANT_GROUPS,
  plantIsConfigured,
  plantList,
  storedPlants,
  nuovoImpianto,
  plantLabel,
  plantKey,
  pickPlant,
  IMPIANTO_SCELTO_KEY,
  plantAt,
  plantModel,
  LOAD_PLANT_FIELD,
  loadBelongsToPlant,
  plantLoads,
  dropPlantLoads,
  PIANI_FIELD,
  CERCHI_DALLE_STANZE_FIELD,
  PIANI_NEL_FLUSSO_FIELD,
  DA_CARICO,
  DA_PIANO,
  pianiDellImpianto,
  cerchiDalleStanzeAccesi,
  pianiNelFlusso,
  impiantoDellElettrodomestico,
  elettrodomesticiDellImpianto,
  elettrodomesticiDaAssegnare,
  assegnaElettrodomestico,
  TESSERE_IMPIANTI_KEY,
  TESSERA_SOMMA,
  TESSERA_PER_IMPIANTO,
  comeSiVedeLEnergia,
  sommaLetture,
  sommaOggi,
  sommaNumeri,
  CHIAVE_VERSI,
  insiemeInvertiti,
  apertaSecondoVerso,
  posizioneSecondoVerso,
  statoSecondoVerso,
  versoInvertito,
  coverKind,
  coverKindLabel,
  INFISSO,
  coverStateLabel,
  coverIsSideways,
  coverIsAwning,
  coverEntries,
  contoDelleAperture,
  isRelayEntity,
  coverDownRelay,
  CHIAVE_SOGLIA_CHIUSA,
  SOGLIA_CHIUSA_MASSIMA,
  coverClosedThreshold,
  sogliaDellaCopertura,
  coperturaAlzata,
  coverClosedPercent,
  coverPresetPosition,
  coverPositionChoices,
  relayCoverCommands,
  contactEntity,
  inferriataEntity,
  windowOpenFromState,
  serramentoModel,
  isWindowOnly,
  SCHEMA_VERSION,
  climaScalda,
  canonicalClimateType,
  APPLIANCE_CATALOG,
  cloneValue,
  applianceVisualKey,
  canonicalApplianceVisualKey,
  applianceCatalogLabel,
  APPLIANCE_BINDING_FIELDS,
  conservaIlConfigurato,
  getDeviceDisplayName,
  getDeviceVisual,
  normalizeDevice,
  attributoSeCambia,
  classeSeCambia,
  runtimeMetrics,
  PERIOD_SOURCES,
  rowTimestamp,
  periodConsumption,
  recorderBucketConsumptions,
  mesiDaiGiorni,
  ilGiornoDelPicco,
  giorniPerLaMedia,
  periodRange,
  archiDelPeriodo,
  baselineRange,
  resolveEntity,
  inKilowattora,
  sorgenteDichiarata,
  isCumulativeEnergyEntity,
  contatoreCheNonSiLegge,
  sourcePlans,
  smistaIPiani,
  chiaveDellArco,
  HomeAssistantBroker,
  disegnoDelCatalogo,
  chiaviDaProvare,
  wattDellUnita,
  accesoPerIlConsumo,
  nonSiSaNiente,
  ricordaIDispositivi,
  iDispositiviRicordati,
  areeDeiDispositivi,
  ricordaLeStanze,
  leStanzeRicordate,
  root2 as root,
  doc,
  senzaCadere,
  clean6 as clean,
  finite2 as finite,
  finiteOrNull,
  activeLocale,
  english,
  locale,
  t,
  tr,
  esc,
  jsArg,
  readClimateUnits,
  climaAccesoDaiWatt,
  energyPeriodConflicts,
  dashboardStore,
  section,
  roomLabel,
  roomOptionsMarkup,
  gettoneDiAccesso,
  chiediAHomeAssistant,
  LENTE_SELECTOR,
  lexicalGlobal,
  stanzaDiHomeAssistant,
  setLexicalGlobal,
  nomeDellEntita,
  allStates,
  isLifetimeMeter,
  segnaContenuto,
  contenutoNoto,
  readJson,
  quandoSiCambiaPagina,
  MURO_ACCESO,
  sulPannelloAMuro,
  planciaVisibile,
  paginaVisibile,
  ilCambioTocca,
  entitaSoloLettura,
  siComanda,
  segnaSoloLettura,
  righeDelDocumento,
  NOTA_DI_SCHEDA,
  ORDINE_IMPOSTAZIONI,
  dopoIGenerali,
  inserisciInOrdine,
  SCRITTE_DALL_ANTEPRIMA,
  writeJsonIfChanged,
  reloadDashboard,
  installStyle,
  restyleOnLocaleChange,
  applyTemperatureReading,
  temperatureCardLabels,
  comfortBadgeText,
  writeIconGlyph,
  iconGlyphHtml,
  disegnoDiCasa,
  wrapFunction,
  onEditorRedraw,
  riquadroDelleTelecamere,
  tieniIlBloccoNellaScheda,
  selectedPeriod,
  formatNumber,
  scriviSeCambia,
  rattoppaSeCambia,
  registraIlContoDelleFasce,
  ilContoEsattoDelleFasce,
  scriviTestoSeCambia,
  chiamaServizio
};
