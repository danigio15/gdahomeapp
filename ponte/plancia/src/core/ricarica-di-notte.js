/* La ricarica di notte: l'auto carica nella fascia che costa meno.
 *
 * «Ho una fascia oraria F3 dalle 23 alle 5 dove la corrente la pago 0,13:
 * quando l'auto e' collegata a quell'ora deve attivarsi la modalita' fast e
 * dopo tale orario si deve fermare. Una cosa semplice da gestire sulla
 * plancia.»
 *
 * La fa la casa, non la plancia. Una plancia chiusa — il telefono in tasca,
 * il tablet spento — non puo' accorgersi che sono le undici: per questo la
 * regola gira nell'add-on (`ponte/src/ricarica-di-notte.js`), che e' sempre
 * acceso, e la plancia la configura e la racconta e basta. Le due meta' si
 * parlano attraverso questo file, che importano tutte e due: la regola scritta
 * due volte sarebbe due regole il giorno che una delle due cambia.
 *
 * Qui non c'e' DOM, non c'e' un filo e non c'e' un orologio: entrano le
 * impostazioni, quello che la casa sa dell'auto e l'istante; escono la
 * decisione e la memoria della notte. E' tutto quello che serve per provarla
 * senza un'auto in garage.
 *
 * ── Le regole, come le ha chieste chi la usa ─────────────────────────────
 *
 *  - all'inizio della fascia, o quando l'auto si collega dentro la fascia, o
 *    quando l'add-on si accende dentro la fascia: se quel giorno e' fra quelli
 *    scelti, l'auto e' collegata e la batteria e' sotto la soglia scelta (al
 *    100% parte sempre; una batteria che non si sa leggere non ferma niente),
 *    evcc passa alla modalita' della fascia e si ricorda quella di prima;
 *  - si ferma alla prima delle due: la batteria arriva al limite che evcc ha
 *    impostato, oppure finisce la fascia. Allora evcc va su «Poi» — spento,
 *    com'era prima, o solare;
 *  - se durante la notte qualcuno cambia modalita' a mano, ha ragione lui: la
 *    notte si chiude li', e alla fine non si tocca niente;
 *  - se l'auto si stacca, la notte finisce e si rimette «Poi».
 *
 * Il giorno che conta e' quello in cui la fascia COMINCIA: «il venerdi'» vuol
 * dire la notte fra venerdi' e sabato, che e' come lo dice chiunque.
 */

import { codiceDellaRicarica } from "./stato-della-ricarica.js";
import {
  fasciaDelleOre,
  minutiDellOra,
  nomeDellaFascia,
  normalizzaLeFasce,
  oraDeiMinuti,
} from "./fasce-della-tariffa.js";

const pulito = (valore) => String(valore ?? "").trim();

const MINUTO = 60_000;
const ORA = 60 * MINUTO;

/* Dove stanno le impostazioni: nella configurazione della plancia, che viaggia
 * fra i dispositivi e che il ponte legge dalla plancia principale. */
export const CHIAVE_RICARICA_NOTTE = "cd_ricarica_notte";

/* Le due modalita' che si possono chiedere alla fascia, e le tre che si
 * possono lasciare dopo. «pv» e' il nome storico del solare: evcc oggi lo
 * chiama «smart», e quale dei due esista lo dice evcc (`modoPerEvcc`). */
/* In fascia si carica in Fast, e basta. C'era anche il Min+Sole, ma evcc
 * l'ha tolto (evcc-io/evcc#32490): «minisolar non esiste piu'». Chi l'aveva
 * scelto torna alla veloce. */
export const MODI_IN_FASCIA = Object.freeze(["now"]);
export const MODI_DOPO = Object.freeze(["off", "prima", "pv"]);

export const IMPOSTAZIONI_DI_SERIE = Object.freeze({
  attiva: false,
  da: "23:00",
  a: "05:00",
  inFascia: "now",
  poi: "off",
  giorni: Object.freeze([true, true, true, true, true, true, true]),
  sotto: 100,
  /* La potenza della wallbox in kW, per dire se ci si arriva: 0 = quella vista
   * mentre carica. */
  kw: 0,
});

/* Quanto si aspetta che evcc dica di aver cambiato modalita', prima di
 * pensare che l'abbia cambiata qualcun altro. Il comando parte, Home Assistant
 * lo gira a evcc, evcc lo applica e lo ripubblica: qualche secondo, a volte
 * un minuto con un evcc lento a ripubblicare. */
export const GRAZIA_DEL_COMANDO = 3 * MINUTO;

/* Quanto vale l'esito di una notte per chi guarda: il racconto di stanotte si
 * legge stamattina, non la settimana dopo. */
export const ESITO_VALE = 18 * ORA;

/* «Quando la ricarica parte e per qualche motivo si interrompe, se si e'
 * ancora nella fascia la devi far ripartire, e finire all'orario stabilito.»
 *
 * Dentro la fascia la notte si difende: se evcc cambia modalita' si rimette
 * quella della notte, al piu' ogni RIPRESA_OGNI e al piu' RIPRESE_MAX volte
 * (un evcc che si rimette da solo su un'altra modalita' non diventa una lite
 * di tutta la notte); se l'auto resta collegata e ferma, con la batteria sotto
 * il limite, per FERMA_DA si sveglia — modalita' spenta e subito di nuovo
 * quella della notte — al piu' SVEGLIE_MAX volte. */
export const RIPRESA_OGNI = 2 * MINUTO;
export const RIPRESE_MAX = 6;
export const FERMA_DA = 5 * MINUTO;
export const SVEGLIE_MAX = 2;

const ORA_BUONA = /^([01]\d|2[0-3]):[0-5]\d$/;

function leggiJson(valore) {
  if (valore && typeof valore === "object") return valore;
  if (typeof valore !== "string") return null;
  try {
    return JSON.parse(valore);
  } catch (_errore) {
    return null;
  }
}

/**
 * Le impostazioni, ripulite. Entra quello che c'e' scritto nella casella —
 * l'oggetto o il suo JSON — ed esce sempre un oggetto intero: quello che manca
 * o non sta in piedi prende il valore di serie.
 */
export function impostazioniPulite(dato) {
  const letto = leggiJson(dato);
  const d = letto && typeof letto === "object" && !Array.isArray(letto) ? letto : {};
  const ora = (valore, ripiego) => {
    const testo = pulito(valore);
    if (ORA_BUONA.test(testo)) return testo;
    const minuti = minutiDellOra(testo);
    return minuti === null ? ripiego : oraDeiMinuti(minuti);
  };
  const poi = pulito(d.poi).toLowerCase() === "smart" ? "pv" : pulito(d.poi).toLowerCase();
  const giorni =
    Array.isArray(d.giorni) && d.giorni.length === 7
      ? d.giorni.map((g) => g === true)
      : [...IMPOSTAZIONI_DI_SERIE.giorni];
  const sotto = Math.round(Number(d.sotto));
  return {
    attiva: d.attiva === true,
    da: ora(d.da, IMPOSTAZIONI_DI_SERIE.da),
    a: ora(d.a, IMPOSTAZIONI_DI_SERIE.a),
    inFascia: MODI_IN_FASCIA.includes(d.inFascia) ? d.inFascia : IMPOSTAZIONI_DI_SERIE.inFascia,
    poi: MODI_DOPO.includes(poi) ? poi : IMPOSTAZIONI_DI_SERIE.poi,
    giorni,
    /* Fra il 5 e il 100: sotto il 5% non c'e' niente da decidere, e il 100
     * vuol dire «parte sempre». */
    sotto: Number.isFinite(sotto) ? Math.max(5, Math.min(100, sotto)) : IMPOSTAZIONI_DI_SERIE.sotto,
    kw: (() => {
      const k = Number(pulito(d.kw).replace(",", "."));
      return Number.isFinite(k) && k >= 1 && k <= 50 ? Math.round(k * 10) / 10 : 0;
    })(),
  };
}

/* ── l'orologio della fascia ─────────────────────────────────────────────── */

/** Lunedi' 0, domenica 6: l'ordine dei tasti L M M G V S D. */
export const giornoDellaSettimana = (istante) => (new Date(istante).getDay() + 6) % 7;

/** «2026-10-16»: la notte si chiama col giorno in cui comincia. */
export function chiaveDelGiorno(istante) {
  const d = new Date(istante);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* Le ore si contano sul calendario e non a millisecondi: la notte del cambio
 * dell'ora dura sette ore o cinque, e «alle 5» resta alle 5. */
function alleOreDel(istante, piuGiorni, ora) {
  const [h, m] = ora.split(":").map(Number);
  const d = new Date(istante);
  d.setDate(d.getDate() + piuGiorni);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

/** Dove comincia e finisce la fascia che comincia nel giorno di `istante`. */
function fasciaCheComincia(imp, istante, piuGiorni) {
  const inizio = alleOreDel(istante, piuGiorni, imp.da);
  /* Dalle 23 alle 5 attraversa la mezzanotte; dalle 13 alle 16 no. Due ore
   * uguali sono un giorno intero, non una fascia vuota. */
  const daMin = minutiDellOra(imp.da);
  const aMin = minutiDellOra(imp.a);
  const fine = alleOreDel(inizio, aMin <= daMin ? 1 : 0, imp.a);
  return {
    inizio,
    fine,
    notte: chiaveDelGiorno(inizio),
    giorno: giornoDellaSettimana(inizio),
  };
}

/**
 * La fascia di adesso: `dentro` se si e' nella fascia, con il suo inizio, la
 * sua fine e la notte a cui appartiene. Fuori, gli stessi numeri dell'ultima
 * cominciata.
 */
export function fasciaDi(dato, adesso) {
  const imp = impostazioniPulite(dato);
  const oggi = fasciaCheComincia(imp, adesso, 0);
  const ieri = fasciaCheComincia(imp, adesso, -1);
  for (const una of [oggi, ieri])
    if (una.inizio <= adesso && adesso < una.fine) return { ...una, dentro: true };
  return { ...(oggi.inizio <= adesso ? oggi : ieri), dentro: false };
}

/** La prossima fascia che comincia, in un giorno scelto: `null` se nessuno lo e'. */
export function prossimaFascia(dato, adesso) {
  const imp = impostazioniPulite(dato);
  for (let i = 0; i <= 8; i += 1) {
    const una = fasciaCheComincia(imp, adesso, i);
    if (una.inizio > adesso && imp.giorni[una.giorno]) return una;
  }
  return null;
}

/* ── le modalita' di evcc ────────────────────────────────────────────────── */

/* Gli stessi nomi detti in due modi: evcc ha rinominato `pv` in `smart`, e la
 * veloce la scrive `now` nell'API e `fast` nella tendina di Home Assistant. */
const SINONIMI = Object.freeze({ pv: "smart", smart: "smart", now: "now", fast: "now" });
const canonico = (modo) => {
  const minuscolo = pulito(modo).toLowerCase();
  return SINONIMI[minuscolo] || minuscolo;
};

/** Se due modalita' sono la stessa, comunque siano scritte. */
export function stessoModo(uno, altro) {
  const a = canonico(uno);
  return Boolean(a) && a === canonico(altro);
}

/**
 * Il nome da mandare a evcc per la modalita' voluta.
 *
 * Si manda il nome che l'entita' ha DICHIARATO nelle sue `options`, con le sue
 * maiuscole: «Fast» e non «now», se la tendina dice «Fast». Chi non dichiara
 * niente riceve il nome dell'API. Il «Min+Sole» che un evcc di oggi non ha piu'
 * diventa la veloce: di notte, senza sole, e' quello che faceva comunque.
 */
export function modoPerEvcc(voluto, opzioni = []) {
  const dichiarate = (Array.isArray(opzioni) ? opzioni : []).map(pulito).filter(Boolean);
  const cerca = (nome) => dichiarate.find((voce) => stessoModo(voce, nome));
  const chiesto = pulito(voluto);
  if (!chiesto) return "";
  if (!dichiarate.length) return chiesto.toLowerCase() === "smart" ? "pv" : chiesto;
  if (chiesto === "minpv") return cerca("minpv") || cerca("now") || "";
  if (chiesto === "pv" || chiesto === "smart") return cerca("smart") || "";
  return cerca(chiesto) || "";
}

/** Se questo evcc sa fare il «Min+Sole»: un evcc di oggi non lo dichiara piu'. */
export function saFareMinPiuSole(opzioni = []) {
  const dichiarate = (Array.isArray(opzioni) ? opzioni : []).map(pulito).filter(Boolean);
  return !dichiarate.length || dichiarate.some((voce) => voce.toLowerCase() === "minpv");
}

/* ── le entita' che servono ──────────────────────────────────────────────── */

/* Le caselle della plancia da cui si parte: le stesse della pagina Auto. */
export const RIFERIMENTI = Object.freeze({
  modo: "dm.ev_modalita_ricarica_evcc",
  soc: Object.freeze(["dm.ev_batteria_auto", "dm.ev_battery", "dm.ev_soc"]),
  limite: "dm.ev_target_soc",
  cavo: "dm.ev_cavo_collegato",
  stato: "dm.ev_stato_ricarica",
  energia: "dm.ev_energia_sessione",
});

const ENTITA = /^[a-z_]+\.[a-z0-9_]+$/;

/**
 * Il prefisso delle entita' di evcc di questo punto di ricarica, ricavato
 * dalla modalita': `select.evcc_garage_mode` → `evcc_garage_`. Vuoto se la
 * modalita' non e' di evcc: allora non si indovina niente.
 */
export function prefissoDiEvcc(modo) {
  const id = pulito(modo);
  const pezzi = /^(?:select|input_select)\.(evcc_[a-z0-9_]*?)(?:charge_)?mode$/.exec(id);
  return pezzi ? pezzi[1] : "";
}

/**
 * Le entita' della ricarica, in ordine di fiducia.
 *
 * Prima quello che chi configura ha scritto nella pagina Auto, poi i fratelli
 * che evcc pubblica accanto alla modalita' — il limite del punto di ricarica,
 * la batteria dell'auto collegata, il cavo, l'energia della sessione — cosi'
 * chi ha collegato solo la modalita' ha lo stesso tutto. Per il limite viene
 * prima quello di evcc: e' evcc che sa quale limite sta usando davvero.
 *
 * La batteria no. «Perche' dice dal 60 se ho la batteria al 19%?» evcc, con
 * un'auto che non ha il suo collegamento, la batteria non la sa: la stima, o
 * tiene l'ultima che ha visto, e quel 60% copriva il 19% vero che la pagina
 * Auto mostrava due righe sopra. Allora viene prima il sensore dell'auto —
 * `batteria`, quello dell'auto in uso, lo stesso della pagina Auto — poi le
 * caselle della batteria, e quella di evcc solo se l'auto non dice niente.
 *
 * `risolvi(rif)` torna l'entita' scritta in quella casella, o vuoto.
 */
export function entitaDellaRicarica(risolvi, { batteria = "" } = {}) {
  const leggi = (rif) => {
    let detto = "";
    try {
      detto = pulito(risolvi?.(rif));
    } catch (_errore) {
      detto = "";
    }
    return detto && detto !== rif && ENTITA.test(detto) && !detto.startsWith("dm.") ? detto : "";
  };
  const modo = leggi(RIFERIMENTI.modo);
  const p = prefissoDiEvcc(modo);
  const diEvcc = (...nomi) => (p ? nomi.map((nome) => nome.replace("@", p)) : []);
  const limiteScritto = leggi(RIFERIMENTI.limite);
  const soc = [pulito(batteria), ...RIFERIMENTI.soc.map(leggi), ...diEvcc("sensor.@vehicle_soc")];
  const limite = [
    ...(limiteScritto.includes("evcc") ? [limiteScritto] : []),
    ...diEvcc("sensor.@effective_limit_soc", "number.@limit_soc", "select.@limit_soc"),
    limiteScritto,
  ];
  const unici = (elenco) =>
    elenco.filter((id, i, tutti) => id && ENTITA.test(id) && tutti.indexOf(id) === i);
  return {
    modo,
    soc: unici(soc),
    limite: unici(limite),
    cavo: unici([leggi(RIFERIMENTI.cavo), ...diEvcc("binary_sensor.@connected")]),
    stato: unici([leggi(RIFERIMENTI.stato)]),
    /* Se sta caricando adesso: quello di evcc. Senza, la notte non sa
     * distinguere «ferma» da «in carica», e non sveglia l'auto. */
    carica: unici(diEvcc("binary_sensor.@charging")),
    energia: unici([
      leggi(RIFERIMENTI.energia),
      ...diEvcc("sensor.@charged_energy", "sensor.@session_energy"),
    ]),
  };
}

/**
 * Il sensore della batteria di un'auto della plancia: quello scritto nel suo
 * profilo, la stessa casella che la pagina Auto legge per l'auto in uso. Vuoto
 * se il profilo non lo dice.
 */
export function batteriaDellAuto(auto) {
  const sue = auto?.ov || auto?.overrides;
  const id = pulito(sue && typeof sue === "object" ? sue[RIFERIMENTI.soc[0]] : "");
  return ENTITA.test(id) && !id.startsWith("dm.") ? id : "";
}

/** Tutte le entita' che la regola guarda, in un elenco. */
export function entitaGuardate(entita) {
  if (!entita) return [];
  return [
    entita.modo,
    ...entita.soc,
    ...entita.limite,
    ...entita.cavo,
    ...entita.stato,
    ...entita.energia,
  ].filter(Boolean);
}

const MUTO = /^(unavailable|unknown|none|)$/i;

function percentuale(stato) {
  const testo = pulito(stato?.state).replace("%", "").replace(",", ".");
  if (MUTO.test(testo)) return null;
  const n = Number(testo);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

function kilowattora(stato) {
  const testo = pulito(stato?.state).replace(",", ".");
  if (MUTO.test(testo)) return null;
  const n = Number(testo);
  if (!Number.isFinite(n) || n < 0) return null;
  const unita = pulito(stato?.attributes?.unit_of_measurement).toLowerCase();
  if (unita === "wh") return n / 1000;
  if (unita === "mwh") return n * 1000;
  return n;
}

const ACCESO = /^(on|true|1|home|connected|plugged|collegat[ao]|attaccat[ao]|yes)$/i;
const SPENTO = /^(off|false|0|not_home|disconnected|unplugged|scollegat[ao]|staccat[ao]|no)$/i;

/**
 * Quello che la casa sa dell'auto adesso.
 *
 * `stati(id)` torna lo stato di un'entita' — `{ state, attributes }` — o
 * niente. Esce: la modalita' di evcc e le sue `options`, la batteria, il
 * limite, se l'auto e' collegata e i kWh della sessione. Quello che non si
 * sa e' `null`.
 *
 * «Collegata» vale `true` anche quando nessuna entita' lo puo' dire: chi non ha
 * un sensore del cavo non deve restare senza ricarica, ed evcc senza un'auto
 * attaccata non carica comunque. Se invece le entita' ci sono e tacciono —
 * una wallbox che si sta riconnettendo — e' `null`, e si aspetta.
 */
export function letturaDellAuto(entita, stati) {
  const di = (id) => {
    try {
      return id ? (typeof stati === "function" ? stati(id) : stati?.[id]) || null : null;
    } catch (_errore) {
      return null;
    }
  };
  const primo = (elenco, leggi) => {
    for (const id of elenco || []) {
      const valore = leggi(di(id));
      if (valore !== null && valore !== undefined) return valore;
    }
    return null;
  };
  /* La prima batteria che si legge, nell'ordine di `entitaDellaRicarica`:
   * l'auto, poi evcc. «Come fa a dire di no se ora sta al 46%?» evcc, quando
   * non sa quanto e' carica l'auto (un'auto senza collegamento), dice 0%: uno
   * zero non vale se un altro sensore della batteria dice di piu'. */
  const laBatteria = (elenco) => {
    const valori = (elenco || [])
      .map((id) => percentuale(di(id)))
      .filter((v) => v !== null && v !== undefined);
    if (!valori.length) return null;
    return valori[0] === 0 ? (valori.find((v) => v > 0) ?? 0) : valori[0];
  };
  const modoStato = di(entita?.modo);
  const modo = modoStato && !MUTO.test(pulito(modoStato.state)) ? pulito(modoStato.state) : "";
  const opzioni = Array.isArray(modoStato?.attributes?.options)
    ? modoStato.attributes.options.map(pulito).filter(Boolean)
    : [];
  let collegata = primo(entita?.cavo, (stato) => {
    const s = pulito(stato?.state);
    if (ACCESO.test(s)) return true;
    if (SPENTO.test(s)) return false;
    return null;
  });
  if (collegata === null)
    collegata = primo(entita?.stato, (stato) => {
      const codice = codiceDellaRicarica({ stato: stato?.state });
      if (codice === "A") return false;
      if (codice === "B" || codice === "C") return true;
      return null;
    });
  if (collegata === null) {
    const qualcunoLoDice = [...(entita?.cavo || []), ...(entita?.stato || [])].some((id) => di(id));
    collegata = qualcunoLoDice ? null : true;
  }
  /* In carica (C), collegata e ferma (B), o non si sa: serve a capire se la
   * ricarica della notte si e' fermata con l'auto ancora attaccata. */
  const inCarica = primo([...(entita?.stato || []), ...(entita?.carica || [])], (stato) => {
    /* Un'entita' che non c'e' non dice niente: senza, il cavo collegato da
     * solo diventerebbe «ferma», e si sveglierebbe un'auto che carica. */
    if (!stato || MUTO.test(pulito(stato.state))) return null;
    const codice = codiceDellaRicarica({ stato: stato.state, collegata });
    if (codice === "C") return true;
    if (codice === "B") return false;
    return null;
  });
  return {
    modo,
    opzioni,
    soc: laBatteria(entita?.soc),
    limite: primo(entita?.limite, percentuale),
    collegata,
    inCarica,
    kwh: primo(entita?.energia, kilowattora),
  };
}

/* ── la potenza della wallbox, da evcc ───────────────────────────────────── */

/**
 * «Non mi deve far impostare a me il valore: deve considerare il massimo
 * impostato su evcc; se non c'e' evcc, allora si mette a mano.»
 *
 * La potenza piu' alta con cui evcc carica su questo punto di ricarica: la
 * corrente massima (`number.evcc_<punto>_max_current`, o come la chiama
 * l'integrazione) per le fasi (quelle attive, o quelle impostate, o una) per
 * 230 V. Torna `{ kw, ampere, fasi }`, o `null` se evcc non c'e' o non lo
 * dice.
 */
export function potenzaMassimaDiEvcc(modo, stati, { volt = 230 } = {}) {
  const p = prefissoDiEvcc(modo);
  if (!p) return null;
  const tutti =
    typeof stati === "function"
      ? null
      : Object.keys(stati || {}).filter((id) => id.split(".")[1]?.startsWith(p));
  if (!tutti || !tutti.length) return null;
  const valore = (id) => {
    const n = Number(String(stati[id]?.state ?? "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  const coda = (id) => id.split(".")[1].slice(p.length);
  const trova = (forma) => tutti.filter((id) => forma.test(coda(id)));
  const ampere = trova(/^max_?current$/)
    .map(valore)
    .find((n) => n !== null && n > 0);
  if (!ampere) return null;
  const attive = trova(/^phases_?active$/)
    .map(valore)
    .find((n) => n === 1 || n === 2 || n === 3);
  const impostate = trova(/^phases(_?configured)?$/)
    .map(valore)
    .find((n) => n === 1 || n === 3);
  const fasi = attive || impostate || 1;
  return { kw: Math.round((ampere * volt * fasi) / 100) / 10, ampere, fasi };
}

/* ── il prezzo ───────────────────────────────────────────────────────────── */

const prezzoBuono = (valore) => {
  const n = Number(pulito(valore).replace(",", "."));
  return Number.isFinite(n) && n > 0 && n < 100 ? n : null;
};

/**
 * Il prezzo del kWh nella fascia, e da dove viene.
 *
 * «Il prezzo lo devi recuperare in automatico dal costo impostato in
 * impostazioni nella fascia F3; se non impostato prendi quello della fascia
 * singola; in alternativa dici di inserirlo.»
 *
 * Con tre fasce e' quello della F3, la fascia della notte. Con due, quello
 * della fascia in cui la ricarica comincia. Poi la tariffa unica — un numero,
 * o l'entita' che la dice. Altrimenti `fonte: "nessuno"`, e la plancia chiede
 * di scriverlo.
 */
export function prezzoDellaNotte({
  fasce,
  costo,
  stati = null,
  da = IMPOSTAZIONI_DI_SERIE.da,
} = {}) {
  const config = normalizzaLeFasce(leggiJson(fasce) || {});
  if (config.quante === 3) {
    const f3 = config.voci[2]?.prezzo;
    if (f3) return { prezzo: f3, fonte: "fascia", fascia: nomeDellaFascia(2) };
  } else if (config.quante === 2) {
    const quale = fasciaDelleOre(config, minutiDellOra(da) ?? 0);
    const suo = config.voci[quale]?.prezzo;
    if (suo) return { prezzo: suo, fonte: "fascia", fascia: nomeDellaFascia(quale) };
  }
  const letto = leggiJson(costo);
  const scritto = letto === null ? pulito(costo) : letto;
  let unica = null;
  if (typeof scritto === "number") unica = prezzoBuono(scritto);
  else if (typeof scritto === "string" && ENTITA.test(scritto)) {
    const stato = typeof stati === "function" ? stati(scritto) : stati?.[scritto];
    unica = prezzoBuono(stato?.state);
  } else if (typeof scritto === "string") unica = prezzoBuono(scritto);
  if (unica) return { prezzo: unica, fonte: "unica", fascia: "" };
  return { prezzo: null, fonte: "nessuno", fascia: "" };
}

/* ── la notte ────────────────────────────────────────────────────────────── */

/** La memoria della regola, ripulita: quella sul disco puo' essere di ieri. */
export function memoriaPulita(dato) {
  const d = dato && typeof dato === "object" && !Array.isArray(dato) ? dato : {};
  const s = d.sessione && typeof d.sessione === "object" ? d.sessione : null;
  const numero = (valore) =>
    Number.isFinite(Number(valore)) && valore !== null ? Number(valore) : null;
  return {
    sessione:
      s &&
      Number.isFinite(Number(s.inizio)) &&
      Number.isFinite(Number(s.fine)) &&
      pulito(s.modoMesso)
        ? {
            notte: pulito(s.notte),
            inizio: Number(s.inizio),
            fine: Number(s.fine),
            modoPrima: pulito(s.modoPrima),
            modoMesso: pulito(s.modoMesso),
            messoIl: numero(s.messoIl) ?? Number(s.inizio),
            confermato: s.confermato === true,
            socInizio: numero(s.socInizio),
            kwhLetti: numero(s.kwhLetti),
            caricati: numero(s.caricati) ?? 0,
            kwhNoti: s.kwhNoti === true,
            adottata: s.adottata === true,
            riprese: numero(s.riprese) ?? 0,
            ripresoIl: numero(s.ripresoIl),
            fermaDal: numero(s.fermaDal),
            sveglie: numero(s.sveglie) ?? 0,
            svegliaIl: numero(s.svegliaIl),
          }
        : null,
    chiusa: pulito(d.chiusa),
    esito: d.esito && typeof d.esito === "object" ? { ...d.esito } : null,
  };
}

const arrotonda = (n, cifre = 2) =>
  n === null || n === undefined ? null : Math.round(n * 10 ** cifre) / 10 ** cifre;

/* I kWh si sommano a pezzi: il contatore della sessione di evcc riparte da
 * zero quando l'auto si stacca, e un conto fatto come «adesso meno all'inizio»
 * diventerebbe negativo proprio nell'ultimo giro. */
function contaIKwh(sessione, kwh) {
  if (kwh === null || kwh === undefined) return sessione;
  const prima = sessione.kwhLetti;
  const piu = prima === null ? 0 : kwh >= prima ? kwh - prima : kwh;
  return { ...sessione, kwhLetti: kwh, caricati: sessione.caricati + piu, kwhNoti: true };
}

/**
 * Cosa fare adesso. Puro: entrano le impostazioni, la memoria della notte,
 * quello che si sa dell'auto, l'istante e il prezzo; escono la memoria nuova
 * e — se c'e' da cambiare modalita' — il comando `{ modo }`, col nome che evcc
 * ha dichiarato.
 *
 * Il ponte scrive la memoria solo se il comando va a buon fine: un comando
 * che Home Assistant rifiuta lascia tutto com'era, e si riprova.
 */
export function laNotte({ impostazioni, memoria, auto = {}, adesso, prezzo = null }) {
  const imp = impostazioniPulite(impostazioni);
  const prima = memoriaPulita(memoria);
  const fascia = fasciaDi(imp, adesso);
  const lettura = {
    modo: pulito(auto.modo),
    opzioni: Array.isArray(auto.opzioni) ? auto.opzioni : [],
    soc: Number.isFinite(auto.soc) ? auto.soc : null,
    limite: Number.isFinite(auto.limite) ? auto.limite : null,
    collegata: auto.collegata === true ? true : auto.collegata === false ? false : null,
    inCarica: auto.inCarica === true ? true : auto.inCarica === false ? false : null,
    kwh: Number.isFinite(auto.kwh) ? auto.kwh : null,
  };
  const euro = Number.isFinite(prezzo) && prezzo > 0 ? prezzo : null;
  const niente = (perche, nuova = prima) => ({ memoria: nuova, comando: null, perche });

  /* ── una notte gia' cominciata ── */
  if (prima.sessione) {
    const s = contaIKwh(prima.sessione, lettura.kwh);
    const conti = (piu) => ({
      notte: s.notte,
      inizio: s.inizio,
      alle: adesso,
      soc: lettura.soc,
      socInizio: s.socInizio,
      limite: lettura.limite,
      kwh: s.kwhNoti ? arrotonda(s.caricati) : null,
      prezzo: euro,
      costo: s.kwhNoti && euro ? arrotonda(s.caricati * euro) : null,
      ...piu,
    });
    const pieno = lettura.soc !== null && lettura.limite !== null && lettura.soc >= lettura.limite;
    const motivo = adesso >= s.fine ? "orario" : pieno ? "limite" : !imp.attiva ? "spenta" : "";
    if (motivo) {
      const voluto = imp.poi === "prima" ? s.modoPrima || "off" : imp.poi;
      const modo = modoPerEvcc(voluto, lettura.opzioni);
      const comando = modo && !stessoModo(modo, lettura.modo) ? { modo } : null;
      return {
        memoria: {
          sessione: null,
          chiusa: s.notte,
          esito: conti({ tipo: "finita", motivo, poi: modo || lettura.modo }),
        },
        comando,
        perche: motivo,
      };
    }
    /* Staccata, dentro la fascia: la notte non si chiude. Si aspetta che
     * torni la spina, e allora si riparte (sotto). */
    if (lettura.collegata === false)
      return niente("staccata-aspetto", { ...prima, sessione: { ...s, fermaDal: null } });
    /* La modalita' non e' piu' quella della notte. Nei primi istanti e'
     * evcc che non ha ancora ripubblicato la nostra; dopo una sveglia e'
     * la nostra modalita' spenta, e si riaccende subito; se no la ricarica
     * si e' interrotta, e si rimette — senza litigare. */
    if (lettura.modo && !stessoModo(lettura.modo, s.modoMesso)) {
      const inRitardo =
        !s.confermato &&
        adesso - s.messoIl < GRAZIA_DEL_COMANDO &&
        stessoModo(lettura.modo, s.modoPrima);
      if (inRitardo) return niente("aspetto-evcc", { ...prima, sessione: s });
      const dopoLaSveglia = s.svegliaIl !== null && adesso - s.svegliaIl < GRAZIA_DEL_COMANDO;
      if (!dopoLaSveglia) {
        if (s.riprese >= RIPRESE_MAX) return niente("non-insisto", { ...prima, sessione: s });
        if (s.ripresoIl !== null && adesso - s.ripresoIl < RIPRESA_OGNI)
          return niente("riprovo-tra-poco", { ...prima, sessione: s });
      }
      return {
        memoria: {
          ...prima,
          sessione: {
            ...s,
            messoIl: adesso,
            confermato: false,
            modoPrima: s.modoPrima,
            riprese: dopoLaSveglia ? s.riprese : s.riprese + 1,
            ripresoIl: dopoLaSveglia ? s.ripresoIl : adesso,
            svegliaIl: null,
            fermaDal: null,
          },
        },
        comando: { modo: s.modoMesso },
        perche: dopoLaSveglia ? "sveglia" : "riparte",
      };
    }
    const confermata = lettura.modo ? { ...s, confermato: true } : s;
    /* Collegata, nella modalita' della notte, ma ferma (evcc dice «collegata»
     * e non «in carica») con la batteria sotto il limite: dopo FERMA_DA la si
     * sveglia. Con la batteria che non si legge non si sveglia niente: piena
     * o no, non si sa. */
    const ferma =
      lettura.collegata === true &&
      lettura.inCarica === false &&
      lettura.soc !== null &&
      lettura.limite !== null &&
      lettura.soc < lettura.limite;
    if (!ferma)
      return niente("in-corso", { ...prima, sessione: { ...confermata, fermaDal: null } });
    const fermaDal = confermata.fermaDal ?? adesso;
    const spento = modoPerEvcc("off", lettura.opzioni);
    if (adesso - fermaDal < FERMA_DA || confermata.sveglie >= SVEGLIE_MAX || !spento)
      return niente("ferma", { ...prima, sessione: { ...confermata, fermaDal } });
    return {
      memoria: {
        ...prima,
        sessione: {
          ...confermata,
          fermaDal: null,
          sveglie: confermata.sveglie + 1,
          svegliaIl: adesso,
        },
      },
      comando: { modo: spento },
      perche: "sveglio-l-auto",
    };
  }

  /* ── nessuna notte in corso: si comincia? ── */
  if (!imp.attiva) return niente("spenta");
  if (!fascia.dentro) return niente("fuori-fascia");
  if (!imp.giorni[fascia.giorno]) return niente("giorno-spento");
  if (!lettura.modo) return niente("evcc-muto");
  /* Avviata a mano dentro la fascia, a notte gia' chiusa (sopra la soglia,
   * piena, finita prima): la si prende in carico, cosi' all'ora stabilita si
   * ferma come le altre. */
  const deiNotte = modoPerEvcc(imp.inFascia, lettura.opzioni);
  if (prima.chiusa === fascia.notte) {
    if (lettura.collegata === true && deiNotte && stessoModo(lettura.modo, deiNotte))
      return {
        memoria: {
          sessione: {
            notte: fascia.notte,
            inizio: adesso,
            fine: fascia.fine,
            modoPrima: "",
            modoMesso: deiNotte,
            messoIl: adesso,
            confermato: true,
            socInizio: lettura.soc,
            kwhLetti: lettura.kwh,
            caricati: 0,
            kwhNoti: lettura.kwh !== null,
            adottata: true,
            riprese: RIPRESE_MAX,
            ripresoIl: null,
            fermaDal: null,
            sveglie: SVEGLIE_MAX,
            svegliaIl: null,
          },
          chiusa: prima.chiusa,
          esito: prima.esito,
        },
        comando: null,
        perche: "adottata",
      };
    return niente("notte-chiusa");
  }
  if (lettura.collegata !== true) return niente("aspetto-l-auto");
  const chiudi = (esito) =>
    niente(esito.tipo, {
      sessione: null,
      chiusa: fascia.notte,
      esito: { notte: fascia.notte, alle: adesso, ...esito },
    });
  if (imp.sotto < 100 && lettura.soc !== null && lettura.soc >= imp.sotto)
    return chiudi({ tipo: "non-parte", soc: lettura.soc, sotto: imp.sotto });
  if (lettura.soc !== null && lettura.limite !== null && lettura.soc >= lettura.limite)
    return chiudi({ tipo: "piena", soc: lettura.soc, limite: lettura.limite });
  const modo = modoPerEvcc(imp.inFascia, lettura.opzioni);
  if (!modo) return niente("evcc-non-sa");
  return {
    memoria: {
      sessione: {
        notte: fascia.notte,
        inizio: adesso,
        fine: fascia.fine,
        modoPrima: lettura.modo,
        modoMesso: modo,
        messoIl: adesso,
        confermato: stessoModo(modo, lettura.modo),
        socInizio: lettura.soc,
        kwhLetti: lettura.kwh,
        caricati: 0,
        kwhNoti: lettura.kwh !== null,
        adottata: false,
        riprese: 0,
        ripresoIl: null,
        fermaDal: null,
        sveglie: 0,
        svegliaIl: null,
      },
      chiusa: prima.chiusa,
      esito: prima.esito,
    },
    comando: stessoModo(modo, lettura.modo) ? null : { modo },
    perche: "parte",
  };
}

/* ── ci arriva? ──────────────────────────────────────────────────────────── */

/**
 * «Se attivo la ricarica notturna mi devi dire se la vettura riesce ad
 * arrivare alla percentuale che ho impostato.»
 *
 * Entrano la batteria adesso e il limite (in %), la capacita' della batteria
 * (kWh), la potenza della ricarica (kW) e la finestra (`inizio`, `fine`, in
 * millisecondi; se la ricarica e' gia' cominciata `inizio` e' adesso). Si
 * conta un rendimento del 90%: dalla presa alla batteria qualcosa si perde.
 *
 * Torna `{ esito, alle, percentuale, minuti }`:
 *   - "gia"     la batteria e' gia' al limite;
 *   - "si"      ci arriva, `alle` e' quando;
 *   - "no"      non ci arriva: alla fine sara' a `percentuale`, e per il
 *               limite servirebbero `minuti`;
 *   - "nonso"   manca qualcosa per dirlo (batteria, limite, potenza o capacita').
 */
export function ciArriva({ soc, limite, capacita, kw, inizio, fine, rendimento = 0.9 } = {}) {
  const n = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
  const s = n(soc),
    l = n(limite),
    c = n(capacita),
    p = n(kw),
    a = n(inizio),
    b = n(fine);
  if (![s, l].every(Number.isFinite)) return { esito: "nonso" };
  if (s >= l - 0.5) return { esito: "gia", percentuale: s };
  if (![c, p, a, b].every(Number.isFinite) || c <= 0 || p <= 0 || b <= a) return { esito: "nonso" };
  const kwhServono = ((l - s) / 100) * c;
  const minuti = Math.ceil((kwhServono / (p * rendimento)) * 60);
  const disponibili = (b - a) / 60000;
  if (minuti <= disponibili) return { esito: "si", alle: a + minuti * 60000, minuti };
  const arrivati = (p * rendimento * (disponibili / 60) * 100) / c;
  return {
    esito: "no",
    percentuale: Math.min(l, Math.floor(s + arrivati)),
    minuti,
    alle: b,
  };
}
