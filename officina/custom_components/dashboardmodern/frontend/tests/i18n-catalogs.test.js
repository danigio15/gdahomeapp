import assert from "node:assert/strict";
import test from "node:test";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { MESSAGE_KEYS } from "./i18n-message-keys.js";
import { SOURCE_INDEX } from "../src/i18n/source-index.js";
import {
  BUILT_IN_LOCALES,
  LOCALE_REGISTRY,
  loadCatalog,
  localeBridge,
  registerCatalog,
  resetCatalogs,
  resetLocale,
  supportedLocales,
  translate,
} from "../src/core/i18n.js";

const I18N_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/i18n");
const KEYS = new Set(MESSAGE_KEYS);
const PLACEHOLDER = /\$\{[^}]*\}/g;

async function catalogFiles() {
  const names = await readdir(I18N_DIR);
  return names.filter((name) => name.endsWith(".js") && name !== "source-index.js").sort();
}

async function loadCatalogModule(name) {
  const module = await import(`../src/i18n/${name}`);
  return module.default;
}

test.afterEach(() => {
  resetLocale();
  resetCatalogs();
});

test("every catalog file names a locale the registry knows", async () => {
  for (const name of await catalogFiles()) {
    const code = name.replace(/\.js$/, "");
    assert.ok(LOCALE_REGISTRY[code], `src/i18n/${name} is not a registered locale`);
    assert.ok(
      !BUILT_IN_LOCALES.includes(code),
      `${code} needs no catalog: English is the pivot and Italian is the source`,
    );
  }
});

test("every offered locale reaches a catalog, its own or a bridged one", async () => {
  const shipped = new Set((await catalogFiles()).map((name) => name.replace(/\.js$/, "")));
  /* The picker offers every registered locale. A locale with neither a catalog
   * nor a bridge to one would be offered and then render entirely in English,
   * which is worse than not offering it: the user thinks they picked wrong. */
  const stranded = supportedLocales().filter((code) => {
    if (BUILT_IN_LOCALES.includes(code) || shipped.has(code)) return false;
    const bridge = localeBridge(code);
    return !bridge || !shipped.has(bridge);
  });
  assert.deepEqual(
    stranded,
    [],
    `locales offered with no reachable catalog: ${stranded.join(", ")}`,
  );
});

test("catalogs answer the whole corpus", async () => {
  for (const name of await catalogFiles()) {
    const catalog = await loadCatalogModule(name);
    const missing = MESSAGE_KEYS.filter((key) => !catalog[key]);
    assert.deepEqual(
      missing,
      [],
      `${name} is missing ${missing.length} keys, starting with: ${missing.slice(0, 5).join(" | ")}`,
    );
  }
});

test("catalogs invent no keys of their own", async () => {
  for (const name of await catalogFiles()) {
    const catalog = await loadCatalogModule(name);
    const unknown = Object.keys(catalog).filter((key) => !KEYS.has(key));
    /* A key that is no longer in the corpus is dead weight the loader still
     * ships, and usually means a `t()` call site was reworded without the
     * catalogs following. */
    assert.deepEqual(
      unknown,
      [],
      `${name} has keys outside the corpus: ${unknown.slice(0, 5).join(" | ")}`,
    );
  }
});

test("a translation keeps every placeholder its key declares", async () => {
  for (const name of await catalogFiles()) {
    const catalog = await loadCatalogModule(name);
    for (const [key, value] of Object.entries(catalog)) {
      const expected = (key.match(PLACEHOLDER) || []).slice().sort();
      const actual = (value.match(PLACEHOLDER) || []).slice().sort();
      /* Order may change — languages put the number in different places — but
       * a dropped placeholder would render "unidades" with no number at all. */
      assert.deepEqual(
        actual,
        expected,
        `${name}: "${key}" -> "${value}" changed its placeholders`,
      );
    }
  }
});

test("no translation is left as its English source", async () => {
  for (const name of await catalogFiles()) {
    const catalog = await loadCatalogModule(name);
    const untouched = Object.entries(catalog)
      .filter(([key, value]) => key === value)
      /* Proper nouns, units and symbols are the same word everywhere. They are
       * listed rather than pattern-matched so a lazy copy cannot hide here. */
      .filter(([key]) => !SHARED_ACROSS_LANGUAGES.has(key))
      /* …and a few words genuinely coincide with English in one language but
       * not in the next, so those exceptions are declared per locale. */
      .filter(([key]) => !(LOCALE_IDENTITIES[name.replace(/\.js$/, "")] || new Set()).has(key))
      .map(([key]) => key);
    assert.deepEqual(
      untouched,
      [],
      `${name} left untranslated: ${untouched.slice(0, 8).join(" | ")}`,
    );
  }
});

/* Strings that legitimately read the same in every language we ship. */
const SHARED_ACROSS_LANGUAGES = new Set([
  "Alexa",
  /* Il Raspberry Pi e il Mini PC: nomi di prodotto, uguali in ogni lingua
   * (anche nelle frasi gia' tradotte, «Mini PC y servidor»). */
  "Raspberry",
  "Mini PC",
  ".",
  /* «Wallbox» si dice cosi' in tedesco, spagnolo, polacco, portoghese. */
  "Wallbox",
  /* La musica sugli Echo: «Echo» e' il nome dell'altoparlante, gli esempi
   * del campo di ricerca sono nomi propri, «Radio» si scrive cosi' in mezza
   * Europa e TuneIn e' un marchio. */
  "1 Echo",
  "BBC Radio 2",
  "Coldplay, Yellow, Today's Top Hits…",
  "Radio (TuneIn)",
  /* La radio della pagina Musica: «Radio» si scrive cosi' in mezza Europa. */
  "Radio",
  /* «Telefono / Tablet / Computer» in testa all'anteprima del Config (#379):
   * «Tablet» si scrive cosi' in tedesco, olandese, portoghese, polacco, turco. */
  "Tablet",
  /* Lo sport: «Sprint» e' il nome della gara corta, in F1 e in MotoGP, e si
   * dice cosi' in tutte le lingue che ce l'hanno. */
  "Sprint",
  /* La console di evcc nella pagina Auto: due nomi propri. */
  "Wallbox · evcc",
  /* Il suono «Ding» del campanello a muro: e' il suono, non una parola. */
  "Ding",
  /* L'interruttore fatto a mano (#406): «Service» e' il servizio di Home
   * Assistant, e in francese si scrive cosi'. */
  "Service",
  "24 h",
  /* I minuti e le ore della Cottura (#71): «min» e «h» sono i simboli delle
   * unita', e mezza Europa li scrive cosi'. Dove non e' vero — tedesco, russo,
   * turco, e gli alfabeti che non sono il nostro — il catalogo li traduce. */
  "+1 min",
  "${minuti} min",
  "${ore} h",
  "${ore} h ${resto} min",
  /* «Humidex» e' il nome dell'indice, non una parola: lo scrivono cosi' anche
   * i servizi meteo che non parlano inglese, e tradurlo vorrebbe dire
   * inventarne uno che nessuno cerca. */
  "Humidex",
  "Humidex (optional)",
  /* La pagina Meteo (#206): le sigle della rosa dei venti, «Min» e «max»
   * accanto ai gradi, e «Radar». Dove la lingua ha lettere sue — l'est che in
   * tedesco e' «O», il sud russo «Ю» — il catalogo le traduce; dove sono le
   * stesse, sono le stesse. */
  "N",
  "NE",
  "E",
  "SE",
  "S",
  "SW",
  "W",
  "NW",
  "Min",
  "max",
  "Radar",
  "Auto",
  /* La velocita' «Turbo» del condizionatore: e' il nome che le danno i
   * telecomandi, e in mezza Europa non si traduce. */
  "Turbo",
  "Boost",
  "Config",
  "Home Assistant entity",
  "N/A",
  "Radiators",
  "Turbo",
  /* Il nome della scheda del ponte: mezza Europa lo chiama cosi'. */
  "Widgets",
  /* Il nome della rete di casa: dove non si scrive in un altro alfabeto si
   * scrive cosi' e basta. */
  "Wi-Fi",
  /* Il nome del navigatore: e' un marchio, si scrive cosi' in ogni lingua. */
  "GdANav",
  /* Le due parole della rete: mezza Europa le scrive cosi', e dove non e' vero
   * — russo, turco, arabo, hindi, giapponese, coreano, cinese — il catalogo di
   * quella lingua le traduce lo stesso: questa riga permette, non impone. */
  "ONLINE",
  "OFFLINE",
  /* Le sigle del MiniPC: si scrivono cosi' in mezzo mondo, e dove non e' vero
   * — russo, giapponese, arabo — il catalogo di quella lingua le traduce. */
  "CPU",
  "RAM",
  "Ping",
  "Internet",
  "MiniPC",
  /* «Se cade internet»: il modem si chiama cosi' in tedesco, francese,
   * olandese, polacco, portoghese e turco. */
  "Modem",
  /* La stella della rete di casa: «NAS» e' una sigla, «Router» si dice cosi'
   * in tedesco, spagnolo, olandese, polacco, portoghese e turco, «Repeater»
   * in tedesco e olandese. */
  "NAS",
  "Router",
  "Repeater",
  /* Il gruppo di continuita' (#390): «perche' non rinominare il widget
   * "Continuita'" in "UPS"?». Nessuno cerca «Continuita'», e la sigla e' la
   * stessa dappertutto — e' l'unico nome che non ha bisogno di traduzione. */
  "UPS",
  /* Il programma della lavatrice: sull'oblo' c'e' scritto «Eco» ovunque. */
  "Eco",
  "kWh/day",
  "☀️ Solar",
  "📊 Report",
  "Solar",
  "Solar ΔT",
  "Recirc.",
  "Med",
  "Med-",
  "Med+",
  "Target SoC",
  "System OK",
  "of",
  "pH",
  /* Le due misure del tempo sulle letture del robot (#468): «min» e «h» sono
     i simboli internazionali del minuto e dell'ora, e in alfabeto latino si
     scrivono cosi' dappertutto. Dove non e' vero — russo, giapponese,
     coreano, cinese, arabo, hindi — il catalogo di quella lingua li traduce
     lo stesso: questa riga permette, non impone. */
  "min",
  "h",
  "🔥 Boiler",
]);

/*
 * Words that coincide with English in one language but not the next.
 * Kept per locale so an untranslated string cannot hide behind another
 * language's legitimate coincidence.
 */
const LOCALE_IDENTITIES = {
  es: new Set([
    "General",
    /* Lo sport: parole che in questa lingua si scrivono come in inglese
     * («d» per i giorni, «Pts» per i punti in classifica). */
    "Pts",
    "d",
    "{n} pts",
    /* Le pagine Dispositivi, Aiutanti e il Pianificatore: parole che in
     * questa lingua sono le stesse, e sono quelle di Home Assistant. */
    "error",
    /* La regia a muro: «audio» e «zoom» sono la stessa parola, e sopra un
     * cursore o accanto a una telecamera nessuno ne usa un'altra. */
    "Audio",
    "Zoom",
    /* In spagnolo il no e' «no», uguale all'inglese. Il sì invece e' «sí»,
     * quindi la coppia non e' sospetta: e' una parola sola che coincide. */
    "no",
    "Gas",
    "Natural",
    "Polo",
    "Robot",
    "Robots",
    "Color",
    "Error",
    "ideal",
    /* Il plurale spagnolo di «idea» si scrive come in inglese. */
    "Ideas",
    "Magenta",
    "Pickup",
    "Script",
    "Total",
    /* «Animal» in spagnolo e in francese si scrive come in inglese: e' la
     * stessa parola latina arrivata in tre lingue senza cambiare. Inventarne
     * un'altra per non farla somigliare sarebbe tradurre male apposta. */
    "Animal",
  ]),
  fr: new Set([
    "Sections",
    /* La zona della centrale Tecnoalarm: «Zone» e' la stessa parola. */
    "Zone",
    /* Strava: le calorie di un'attivita', in francese si scrive uguale. */
    "Calories",
    /* La scheda delle notifiche di Alexa: in francese si dice uguale. */
    "Notifications",
    /* La card della Home per scrivere a casa. */
    "Message",
    /* Lo sport: parole che in questa lingua si scrivono come in inglese
     * («d» per i giorni, «Pts» per i punti in classifica). */
    "Football",
    "Pts",
    "{n} pts",
    /* Le pagine Dispositivi, Aiutanti e il Pianificatore: parole che in
     * questa lingua sono le stesse, e sono quelle di Home Assistant. */
    "cloud",
    "Diagnostic",
    "Options",
    "Types",
    "1 active",
    "Routine",
    "Routines",
    /* Il foglio di un dispositivo: «Version» e' la parola del firmware. */
    "Version",
    /* La regia a muro: «audio» e «zoom» sono la stessa parola, e sopra un
     * cursore o accanto a una telecamera nessuno ne usa un'altra. */
    "Audio",
    "Zoom",
    /* Il blocco «Immagine» dei riquadri: in francese l'immagine e' «image». */
    "Image",
    /* La terza linguetta del Clima: il termostato si scrive come in inglese. */
    "Thermostat",
    "Thermostats",
    /* L'aquarium et ses litres (#127) s'écrivent pareil des deux côtés. */
    "Aquarium",
    /* Le terrarium aussi, et les pluriels : le même mot latin. */
    "Aquariums",
    "Terrarium",
    "Terrariums",
    "Litres",
    /* Le compte d'un groupe fermé d'actions rapides (#139): «1 action»,
     * «3 actions», le même mot en français et en anglais. */
    "1 action",
    "${quante} actions",
    "Animal",
    /* «Machines» s'écrit pareil des deux côtés: c'est le même mot, pas une
     * traduction oubliée. */
    "machines",
    /* La modulation d'une chaudière se dit comme en anglais. */
    "Modulation (%)",
    /* Le train, sa destination: les mêmes mots des deux côtés de la Manche. */
    "Train",
    "Trains",
    "Destination",
    /* L'air, en français, c'est l'air. */
    "Air",
    /* Les minutes se comptent avec le même mot des deux côtés. */
    "minutes",
    "Polo",
    "Robot",
    "Robots",
    "Action",
    "Batteries",
    "CCTV ACTIVE",
    "Configuration",
    "CONFIGURATION",
    "Console",
    "Cyan",
    "Description",
    "Direction",
    "Filtration",
    "Garage",
    "Indigo",
    "Information",
    "Intrusion",
    "Magenta",
    "Mode",
    "Orange",
    "Page",
    "Pause",
    "PAUSE",
    "Photo",
    "Production",
    "Recirculation",
    "Saturation",
    "Script",
    /* Une section reste une section: e' la stessa parola in tutte e due, e
       «rubrique» qui direbbe un'altra cosa. */
    "Section",
    /* Le coordinate: si scrivono cosi' in francese da prima che ci fosse
       l'inglese. */
    "Latitude",
    "Longitude",
    /* Le volume d'un haut-parleur et la source d'entrée: les deux mots
       français s'écrivent comme en anglais, et «niveau sonore» sous un
       curseur dirait la même chose en plus long. */
    "Volume",
    "Source",
    "Session",
    "Sessions",
    "Total",
    "Type",
    "Violet",
    "WC",
    "Zone",
  ]),
  de: new Set([
    /* I prezzi dei distributori (#621): il carburante si chiama cosi' anche
     * qui, ed e' quello che sta scritto sul cartello della pompa. */
    "Diesel",
    /* La zona della centrale Tecnoalarm: «Zone» e' la stessa parola. */
    "Zone",
    /* La Salute: la pressione «ottimale» in tedesco si dice uguale. */
    "Optimal",
    /* Lo sport: parole che in questa lingua si scrivono come in inglese
     * («d» per i giorni, «Pts» per i punti in classifica). */
    "Form",
    "in {n}",
    "Qualifying",
    "Team",
    /* «Ingresso · live» sopra il video del citofono: la parola e' quella. */
    "live",
    /* Il foglio di un dispositivo: «Integration» e «Version» sono le parole
     * di Home Assistant in tedesco. */
    "Integration",
    "Version",
    /* «Routine» del Pianificatore: in tedesco e' la stessa parola. */
    "Routine",
    /* La regia a muro: «audio» e «zoom» sono la stessa parola, e sopra un
     * cursore o accanto a una telecamera nessuno ne usa un'altra. */
    "Audio",
    "Zoom",
    /* La terza linguetta del Clima: il termostato si scrive come in inglese. */
    "Thermostat",
    /* L'acquario (#127) in tedesco si chiama Aquarium: la stessa parola
     * latina, non una traduzione dimenticata. */
    "Aquarium",
    /* Und das Terrarium ebenso. */
    "Terrarium",
    /* «optional» e' la parola tedesca corrente: tradurla peggiorerebbe.
     */
    "Name (optional)",
    /* E il raggio si scrive cosi' anche in tedesco. */
    "Radius (km)",
    /* La modulazione di una caldaia si chiama Modulation anche in tedesco. */
    "Modulation (%)",
    /* Un lettore multimediale in tedesco e' un «Player»: la parola inglese e'
       quella che si usa, e «Abspielgerät» sarebbe piu' lungo e meno chiaro. */
    "Player",
    /* E un nodo di un cluster e' un «Node»: chi amministra Proxmox in tedesco
       lo chiama cosi', e «Knoten» in quel contesto non lo dice nessuno. */
    "Node",
    "Polo",
    "💨 Wind",
    "${value} offline",
    "April",
    "August",
    "Boiler",
    "Browser",
    "Computer",
    /* Lo schermo dell'anteprima del Config (#379), con la sua figura. */
    "🖥️ Computer",
    "Cyan",
    "DETAILS",
    "DIMMER",
    "Download",
    "Garage",
    "Gas",
    "Grill",
    "ideal",
    "Indigo",
    "Information",
    "Magenta",
    "Name",
    "Name (A–Z)",
    "Wind",
    "NNW",
    "November",
    "Optional",
    "Orange",
    "Pause",
    "PAUSE",
    "Person",
    "Pool",
    "Pools",
    "September",
    "Server",
    "Server / NAS",
    "SSW",
    "STANDBY",
    "Start",
    "Timer",
    "Toaster",
    /* «Update» e' la parola che si usa in tedesco per un aggiornamento di
       programma: il plurale si scrive come in inglese, e «Aktualisierungen»
       lo dice nessuno davanti a una pastiglia. */
    "Updates",
    "Upload",
    "WNW",
    "WSW",
    "Zone",
  ]),
  pt: new Set([
    /* I prezzi dei distributori (#621): il carburante si chiama cosi' anche
     * qui, ed e' quello che sta scritto sul cartello della pompa. */
    "self-service",
    /* Lo sport: parole che in questa lingua si scrivono come in inglese
     * («d» per i giorni, «Pts» per i punti in classifica). */
    "Pts",
    "d",
    "{n} pts",
    /* La regia a muro: «audio» e «zoom» sono la stessa parola, e sopra un
     * cursore o accanto a una telecamera nessuno ne usa un'altra. */
    "Zoom",
    /* Le coordinate si scrivono cosi' anche in portoghese. */
    "Latitude",
    "Longitude",
    /* E «Animal», come in spagnolo e in francese. */
    "Animal",
    "Casual",
    "Natural",
    "Polo",
    "${value} offline",
    "CCTV offline",
    "ideal",
    "Magenta",
    "Script",
    "Total",
    /* O volume de uma coluna escreve-se assim tambem em portugues. */
    "Volume",
  ]),
  nl: new Set([
    /* I prezzi dei distributori (#621): il carburante si chiama cosi' anche
     * qui, ed e' quello che sta scritto sul cartello della pompa. */
    "Diesel",
    "LPG",
    "CNG",
    /* La zona della centrale Tecnoalarm: «Zone» e' la stessa parola (e «open» il contatto aperto). */
    "Zone",
    "open",
    /* Il contatore (luce, acqua, gas) collegato da «Integrazioni». */
    "Meter",
    /* Lo sport: parole che in questa lingua si scrivono come in inglese
     * («d» per i giorni, «Pts» per i punti in classifica). */
    "Team",
    "Race",
    "d",
    /* Le pagine Dispositivi, Aiutanti e il Pianificatore: parole che in
     * questa lingua sono le stesse, e sono quelle di Home Assistant. */
    "cloud",
    "Helpers",
    "Types",
    "Planner",
    "Routine",
    "Routines",
    /* «Ingresso · live» sopra il video del citofono: la parola e' quella. */
    "live",
    /* La regia a muro: «audio» e «zoom» sono la stessa parola, e sopra un
     * cursore o accanto a una telecamera nessuno ne usa un'altra. */
    "Audio",
    "Zoom",
    /* Een aquarium (#127) heet in het Nederlands ook zo. */
    "Aquarium",
    /* En een terrarium ook. */
    "Terrarium",
    /* «Machines» is in het Nederlands hetzelfde woord: geen vergeten
     * vertaling, maar een toevallige samenval. */
    "machines",
    /* Een node van een cluster heet in het Nederlands ook gewoon node — wie
     * Proxmox beheert zegt geen «knooppunt» — enkelvoud en meervoud gelijk aan
     * het Engels. */
    "Node",
    "node",
    "nodes",
    /* Een printer heet in het Nederlands ook gewoon printer, in het enkelvoud
     * en in het meervoud: er is geen ander woord voor. */
    "Printers",
    "1 printer",
    "${riassunto.quante} printers",
    /* Het volume van een speaker heet in het Nederlands ook zo. */
    "Volume",
    /* Het dashboard heet in het Nederlands ook gewoon dashboard. */
    "Dashboard",
    /* Een station is in het Nederlands ook een station. */
    "Station",
    "Casual",
    "Polo",
    "Robot",
    "Robots",
    "♨️ Oven",
    "⚠️ Camera offline",
    "💨 Wind",
    "🔥 Radiator",
    "🚪 Opening",
    "🛡️ ALARM",
    "${open} open",
    "${value} offline",
    "${value} units",
    "1 open",
    "1 unit",
    "Alarm",
    "Amber",
    "April",
    "Boiler",
    "Browser",
    "Camera",
    "Computer",
    /* Lo schermo dell'anteprima del Config (#379), con la sua figura. */
    "🖥️ Computer",
    "Console",
    "December",
    "DETAILS",
    "DIMMER",
    "Effect",
    "Garage",
    "Gas",
    "Grill",
    "Hatchback",
    "Indigo",
    "Label",
    "Lift",
    "Magenta",
    "Media",
    "NNW",
    "November",
    "Open",
    "OPEN",
    "Oven",
    "Printer",
    "Script",
    "September",
    "Server",
    "Server / NAS",
    "Start",
    "Timer",
    "Type",
    /* Ook in het Nederlands heet een programma-update gewoon een update:
       het meervoud is hetzelfde woord als in het Engels. */
    "Updates",
    "Violet",
    "Warm",
    "Water",
    "Wind",
    "WNW",
    "Zone",
  ]),
  pl: new Set([
    /* I prezzi dei distributori (#621): il carburante si chiama cosi' anche
     * qui, ed e' quello che sta scritto sul cartello della pompa. */
    "LPG",
    "CNG",
    /* Lo sport: parole che in questa lingua si scrivono come in inglese
     * («d» per i giorni, «Pts» per i punti in classifica). */
    "d",
    /* La regia a muro: «audio» e «zoom» sono la stessa parola, e sopra un
     * cursore o accanto a una telecamera nessuno ne usa un'altra. */
    "Audio",
    "Zoom",
    /* Terrarium po polsku pisze się tak samo. */
    "Terrarium",
    "Polo",
    "Robot",
    "🛡️ ALARM",
    "${value} offline",
    "Alarm",
    "Alert",
    "Grill",
    "Hatchback",
    "Magenta",
    "Pickup",
    "Program",
    "Start",
  ]),
  tr: new Set([
    /* I prezzi dei distributori (#621): il carburante si chiama cosi' anche
     * qui, ed e' quello che sta scritto sul cartello della pompa. */
    "LPG",
    "CNG",
    /* Lo sport: parole che in questa lingua si scrivono come in inglese
     * («d» per i giorni, «Pts» per i punti in classifica). */
    "Form",
    "Polo",
    "Robot",
    "🛡️ ALARM",
    "Alarm",
    "Disk",
    "Fan",
    "Hatchback",
    "ideal",
    "Program",
  ]),
  ko: new Set(["TV"]),
  /* ar, hi, ja and zh-Hans share no word with English: nothing to declare. */
};

test("the source index points at keys the catalogs answer", () => {
  const dangling = Object.entries(SOURCE_INDEX)
    .filter(([, english]) => !KEYS.has(english))
    .map(([italian]) => italian);
  assert.deepEqual(
    dangling,
    [],
    `source index entries with no corpus key: ${dangling.slice(0, 5).join(" | ")}`,
  );
});

test("the source index maps Italian onto English, not onto itself", () => {
  const identity = Object.entries(SOURCE_INDEX).filter(([italian, english]) => italian === english);
  assert.deepEqual(identity, [], "an identity mapping earns nothing and hides a missing pair");
});

test("the vendored shells paint nothing the index cannot place", async () => {
  /*
   * Both shells are vendored and re-generated from upstream, so neither can be
   * fixed in place — the English one is still half-translated ("⚡ Energy
   * Erogata (da HA)"). What can be fixed is the mapping: every visible string
   * either is a key, or maps to one. Units, acronyms and product names are
   * listed as the things that legitimately stay put.
   */
  const shells = ["dashboard.html", "dashboard-en.html"];
  for (const shell of shells) {
    const html = (await readFile(path.join(I18N_DIR, "../../legacy", shell), "utf8"))
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "");
    const unreachable = new Set();
    for (const match of html.matchAll(/>([^<>]+)</g)) {
      const value = match[1].replace(/\s+/g, " ").trim();
      if (!value || value.length > 80 || !/[A-Za-zÀ-ÿ]/.test(value)) continue;
      if (KEYS.has(value) || SOURCE_INDEX[value] || UNTRANSLATED_SHELL_TEXT.has(value)) continue;
      unreachable.add(value);
    }
    assert.deepEqual(
      [...unreachable].sort(),
      [],
      `${shell} paints text nothing can translate: ${[...unreachable].slice(0, 8).join(" | ")}`,
    );
  }
});

/*
 * Shell text that stays as it is in every language: units and symbols, hardware
 * acronyms, product and protocol names, and the boot string the page shows
 * before any script has run.
 */
const UNTRANSLATED_SHELL_TEXT = new Set([
  "--°C",
  "°C",
  "CONNECTING...",
  "CPU",
  // Il nome del prodotto sul velo d'avvio: uguale in ogni lingua.
  "GDAHOME",
  "DEL",
  "Download",
  "EV",
  "EV Smart",
  "Fast",
  "Inverter AC",
  "Inverter DC",
  "Min+Sol",
  "OK",
  "ONLINE",
  "Package ID 0 · N100 MiniPC",
  "RAM",
  "Smart Home",
  "Smart Home Dashboard",
  "Speedtest downlink",
  "Speedtest uplink",
  "Upload",
  "W",
  "Wallbox",
  "kWh",
  "— kWh",
  "— kWh &nbsp;|&nbsp; — €",
  "⚡ Wallbox",
  "⚡ Wallbox &amp; Ricarica EV",
]);

test("a catalog is fetched on demand and answers through the engine", async () => {
  const code = await loadCatalog("es-MX");
  /* The regional tag resolves to `es`, which is the file that gets fetched. */
  assert.equal(code, "es");
  assert.equal(translate("Close", "es-MX"), "Cerrar");
  assert.equal(translate("Close", "es"), "Cerrar");
});

test("an unknown locale fails soft instead of throwing", async () => {
  const code = await loadCatalog("xx");
  assert.equal(code, "en");
  assert.equal(translate("Close", "xx"), "Close");
});

test("a locale needing no catalog resolves without a fetch", async () => {
  assert.equal(await loadCatalog("en"), "en");
  assert.equal(await loadCatalog("it-IT"), "it");
});

test("registering a catalog twice merges rather than replaces", () => {
  registerCatalog("fr", { Close: "Fermer" });
  registerCatalog("fr", { Save: "Enregistrer" });
  assert.equal(translate("Close", "fr"), "Fermer");
  assert.equal(translate("Save", "fr"), "Enregistrer");
});
