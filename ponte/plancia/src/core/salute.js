/* La Salute (#227): il corpo di chi abita la casa, e Strava (#344).
 *
 * «Una sezione salute che importa i dati da una app della persona: peso,
 * passi, frequenza cardiaca, pressione, sonno.» In Home Assistant questi dati
 * arrivano gia' da soli, da chi li misura:
 *
 * - l'app Home Assistant sul telefono Android, da Health Connect: «Steps»,
 *   «Heart rate», «Resting heart rate», «Weight», «Blood pressure systolic»,
 *   «Sleep duration», «Oxygen saturation»…;
 * - l'app sull'iPhone, dal contapassi: «Steps»;
 * - Withings (bilancia, misuratore di pressione, tappetino del sonno): «Weight»,
 *   «Fat ratio», «Heart pulse», «Systolic blood pressure», «Total sleep time»…;
 * - Garmin Connect e Fitbit (HACS): «Total steps», «Resting heart rate»,
 *   «Sleep duration»…
 *
 * Le misure si riconoscono dal nome e dall'unita' — «bpm», «mmHg», «kg» —
 * senza che nessuno le scelga; chi vuole un sensore diverso, o nessuno, lo
 * dice nella scheda Salute del Config (`cd_salute`). Le misure si raccolgono
 * per persona: «Pixel 8 Steps» e «Pixel 8 Heart rate» sono dello stesso
 * telefono, «Mario Weight» e' della bilancia di Mario.
 *
 * I sensori di Strava (`core/strava.js`) non sono il corpo: il battito di
 * una corsa e' della corsa. Restano fuori, e Strava ha la sua linguetta.
 *
 * Qui solo la lettura: da `states` alla forma che la pagina disegna.
 */
import { eDiStrava } from "./strava.js";

export const CHIAVE_SALUTE = "cd_salute";
export const OBIETTIVO_PASSI = 10_000;

const clean = (v) => String(v ?? "").trim();
const numero = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/* Le misure, nell'ordine in cui la pagina le mostra. Il battito a riposo
 * viene prima del battito: le sue parole contengono anche quelle dell'altro,
 * e chi arriva prima si prende il sensore. */
const MISURE = Object.freeze([
  {
    chiave: "passi",
    parole: /\b(steps?|passi|step count)\b/,
    unita: /^(steps?|passi|)$/,
    /* Le valvole termostatiche contano i passi del motorino («Closing steps»,
     * «Idle steps»), senza unita': non sono passi di nessuno. */
    escludi:
      /goal|obiettiv|cadence|cadenza|floors|piani|length|lunghezza|clos|open|apertur|chiusur|idle|valv|trv|termostat|thermostat|motor|stepper/,
  },
  {
    chiave: "battitoRiposo",
    parole: /resting heart|heart rate resting|resting hr|a riposo|riposo/,
    unita: /^bpm$/,
  },
  {
    chiave: "battito",
    parole: /heart ?rate|heart pulse|battito|\bpulse\b|frequenza cardiaca|\bhr\b/,
    unita: /^bpm$/,
    escludi: /\bmax|\bmin|average|\bavg|media|resting|riposo|variab|hrv/,
  },
  {
    chiave: "peso",
    parole: /\b(weight|peso|body mass)\b/,
    unita: /^(kg|lb|lbs|st)$/,
    escludi:
      /goal|obiettiv|bone|ossa|muscle|muscol|water|acqua|lean|magra|fat|grass|target|pellet|hive|arnia|tank|serbatoio|cisterna|bin|bidone|silo|scale load|carico|gas|bombola/,
  },
  {
    chiave: "grasso",
    parole: /fat ratio|body fat|fat percentage|massa grassa|grasso/,
    unita: /^%$/,
  },
  { chiave: "sistolica", parole: /systolic|sistolica|massima/, unita: /^mmhg$/ },
  { chiave: "diastolica", parole: /diastolic|diastolica|minima/, unita: /^mmhg$/ },
  {
    chiave: "ossigeno",
    parole: /spo2|oxygen saturation|blood oxygen|ossigeno|saturazione/,
    unita: /^%$/,
  },
  {
    chiave: "sonno",
    parole: /sleep|sonno|dormito/,
    unita: /^(h|hr|hrs|hours?|ore|min|mins|minutes?|minuti|s|sec|seconds?)$/,
    escludi:
      /deep|profondo|light|leggero|\brem\b|awake|sveglio|score|punteggio|goal|obiettiv|latency|wake|start|end|inizio|fine/,
  },
  /* Le calorie a riposo prima delle attive: «Basal energy burned» ha anche
   * le parole delle altre. */
  {
    chiave: "calorieRiposo",
    parole:
      /basal energy|resting energy|resting calories|basal calories|calorie a riposo|calorie basali/,
    unita: /^(kcal|cal)$/,
    escludi: /goal|obiettiv|rate|metabolic|metabolismo/,
  },
  {
    chiave: "calorie",
    parole: /calorie|calories|kcal|energy burned|energia bruciata/,
    unita: /^(kcal|cal)$/,
    escludi: /goal|obiettiv|bmr|basal|basale|intake|resting|riposo/,
  },
  /* L'anello Attivita' e quello che Salute mostra accanto ai passi. Parole
   * strette: «distance» da sola e' anche la distanza da casa (proximity),
   * quella del viaggio in auto, quella dell'aspirapolvere. */
  {
    chiave: "distanza",
    parole:
      /walking running distance|walking distance|distance walked|walking \+ running|distanza (a piedi|camminata|percorsa a piedi)/,
    unita: /^(km|m|mi)$/,
    escludi: /goal|obiettiv|cycling|bici|swim|nuoto/,
  },
  {
    chiave: "piani",
    parole: /flights climbed|floors climbed|floors ascended|piani saliti/,
    unita: /^(floors?|flights?|piani|)$/,
    escludi: /goal|obiettiv|descended|scesi/,
  },
  {
    chiave: "esercizio",
    parole: /exercise time|exercise minutes|minuti di esercizio|tempo di esercizio/,
    unita: /^(min|mins|minutes?|minuti)$/,
    escludi: /goal|obiettiv/,
  },
  {
    chiave: "inPiedi",
    parole: /stand hours?|ore in piedi/,
    unita: /^(h|hr|hrs|hours?|ore)$/,
    escludi: /goal|obiettiv/,
  },
]);

/** Le chiavi delle misure, nell'ordine della pagina. */
export const MISURE_SALUTE = Object.freeze(MISURE.map((m) => m.chiave));

/* Le parole che dicono la misura, o da dove viene: tolte dal nome, resta chi.
 * «Pixel 8 Resting heart rate» → «Pixel 8»; «Withings Mario Weight» → «Mario». */
const PAROLE_DELLE_MISURE =
  /\b(health connect|apple health|healthkit|health|withings|garmin connect|garmin|fitbit|walking running distance|walking distance|distance walked|flights climbed|floors climbed|floors ascended|exercise time|exercise minutes|stand hours|stand hour|basal energy burned|basal energy|resting energy|resting calories|resting heart rate|heart rate|heart pulse|resting|blood pressure|systolic|diastolic|blood oxygen|oxygen saturation|spo2|body fat|fat ratio|fat percentage|total sleep time|sleep duration|sleep time|sleep|total steps|daily steps|steps today|steps|step count|weight|body mass|calories burned|active calories|total calories|calories|energy burned|today|daily|oggi|giornalieri|passi|peso|battito cardiaco|battito|frequenza cardiaca|pressione|sistolica|diastolica|sonno|ossigeno|saturazione|calorie|massa grassa|grasso|burned|bruciate|active|attive|sensor)\b/gi;

function chiDalNome(nome) {
  return clean(
    String(nome)
      .replace(PAROLE_DELLE_MISURE, " ")
      .replace(/[_·:()-]+/g, " ")
      .replace(/\s+/g, " "),
  );
}

function testo(entity, nome) {
  return `${clean(entity)
    .replace(/^sensor\./, "")
    .replace(/_/g, " ")} ${clean(nome)}`.toLowerCase();
}

/** La misura di un sensore, o "" se non e' del corpo. */
export function misuraDelSensore(entity, stato) {
  if (!/^sensor\./.test(clean(entity))) return "";
  if (eDiStrava(stato)) return "";
  const a = stato?.attributes || {};
  const nome = clean(a.friendly_name) || clean(entity);
  if (/strava/i.test(nome)) return "";
  const parole = testo(entity, nome);
  const unita = clean(a.unit_of_measurement).toLowerCase();
  for (const m of MISURE) {
    if (!m.parole.test(parole)) continue;
    if (m.escludi?.test(parole)) continue;
    if (!m.unita.test(unita)) continue;
    return m.chiave;
  }
  return "";
}

/** La configurazione della Salute, sempre intera. */
export function configurazioneSalute(grezza) {
  const c = grezza && typeof grezza === "object" ? grezza : {};
  const obiettivo = Math.round(numero(c.obiettivoPassi) ?? OBIETTIVO_PASSI);
  const scelte = {};
  for (const chiave of MISURE_SALUTE) {
    const v = clean(c.scelte?.[chiave]);
    if (v === "-" || /^sensor\.[a-z0-9_]+$/.test(v)) scelte[chiave] = v;
  }
  /* I nomi delle persone: «Pixel 8» e' il telefono, la persona e' Marco. */
  const nomi = {};
  for (const [chi, nome] of Object.entries(c.nomi && typeof c.nomi === "object" ? c.nomi : {})) {
    const n = clean(nome).slice(0, 40);
    if (clean(chi) && n) nomi[clean(chi)] = n;
  }
  return {
    obiettivoPassi: obiettivo >= 1000 && obiettivo <= 100_000 ? obiettivo : OBIETTIVO_PASSI,
    scelte,
    nomi,
  };
}

/** I sensori che potrebbero essere ogni misura: per le scelte del Config. */
export function candidatiSalute(states = {}) {
  const fuori = Object.fromEntries(MISURE_SALUTE.map((k) => [k, []]));
  for (const [entity, stato] of Object.entries(states || {})) {
    const chiave = misuraDelSensore(entity, stato);
    if (!chiave) continue;
    fuori[chiave].push({
      entity,
      nome: clean(stato?.attributes?.friendly_name) || entity,
    });
  }
  for (const k of MISURE_SALUTE) fuori[k].sort((a, b) => a.nome.localeCompare(b.nome));
  return fuori;
}

function letturaDi(entity, stato, chiave) {
  const a = stato?.attributes || {};
  const s = clean(stato?.state);
  const valore = numero(s);
  if (valore === null) return null;
  let unita = clean(a.unit_of_measurement);
  let v = valore;
  /* La distanza si legge in chilometri. */
  if (chiave === "distanza") {
    const u = unita.toLowerCase();
    if (u === "m") v = valore / 1000;
    else if (u === "mi") v = valore * 1.609344;
    unita = "km";
  }
  /* Il sonno si legge in minuti, da qualunque unita' arrivi. */
  if (chiave === "sonno") {
    const u = unita.toLowerCase();
    if (/^(h|hr|hrs|hours?|ore)$/.test(u)) v = valore * 60;
    else if (/^(s|sec|seconds?)$/.test(u)) v = valore / 60;
    unita = "min";
  }
  return {
    entity,
    nome: clean(a.friendly_name) || entity,
    valore: v,
    unita,
    /* I sensori che scrive il ponte dal telefono (`il-corpo-dal-telefono.js`)
     * dicono quando la misura e' stata presa: vale piu' di quando e' arrivata. */
    quando: clean(a.misurato_il || stato?.last_updated || stato?.last_changed),
    statistiche: Boolean(a.state_class),
    classe: clean(a.state_class),
  };
}

/**
 * Le persone e le loro misure: `[{chi, nome, misure: {passi, battito, …}}]` —
 * `chi` e' come lo dicono i sensori, `nome` come lo chiama la casa —, ogni
 * misura `{entity, nome, valore, unita, quando, statistiche, classe}`. Chi ha
 * piu' misure viene prima. Le scelte del Config vincono sul riconoscimento:
 * un sensore scelto entra anche se il nome non lo direbbe, «-» toglie la
 * misura a tutti.
 */
export function personeDellaSalute(states = {}, config = {}) {
  const { scelte, nomi } = configurazioneSalute(config);
  const persone = new Map();
  const metti = (entity, stato, chiave) => {
    const lettura = letturaDi(entity, stato, chiave);
    if (!lettura) return;
    /* Dal telefono, con GdAHome: la persona la dice il sensore. */
    const chi = clean(stato?.attributes?.gdahome_persona) || chiDalNome(lettura.nome);
    const persona = persone.get(chi) || { chi, misure: {} };
    /* Due sensori della stessa misura per la stessa persona — due telefoni
     * suoi, o quello di prima di un riabbinamento ancora in casa —: vince
     * quello scritto piu' di recente, e l'altro le sta dietro (`altre`) per i
     * giorni passati, invece di sparire col suo storico. */
    const gia = persona.misure[chiave];
    if (!gia) persona.misure[chiave] = lettura;
    else if ((Date.parse(lettura.quando) || 0) > (Date.parse(gia.quando) || 0)) {
      const { altre = [], ...battuto } = gia;
      persona.misure[chiave] = { ...lettura, altre: [battuto, ...altre] };
    } else gia.altre = [...(gia.altre || []), lettura];
    persone.set(chi, persona);
  };
  for (const [entity, stato] of Object.entries(states || {})) {
    const chiave = misuraDelSensore(entity, stato);
    if (!chiave || scelte[chiave]) continue;
    metti(entity, stato, chiave);
  }
  for (const [chiave, entity] of Object.entries(scelte)) {
    if (entity === "-" || !states?.[entity]) continue;
    metti(entity, states[entity], chiave);
  }
  unisciITelefoni(persone, states);
  return unisciGliStessiNomi(
    [...persone.values()].map(({ eraChi, ...p }) => ({
      ...p,
      nome: nomi[p.chi] || (eraChi && nomi[eraChi]) || p.chi,
    })),
    states,
  )
    .filter((p) => Object.keys(p.misure).length)
    .sort(
      (a, b) =>
        Object.keys(b.misure).length - Object.keys(a.misure).length || a.chi.localeCompare(b.chi),
    );
}

/* ── lo stesso telefono, una persona sola ─────────────────────────────────
 *
 * «Però non vanno nella plancia» (Marco, iPhone): l'app GdAHome manda le
 * misure di Apple Salute e il ponte le scrive come «Marco Steps», «Marco
 * Heart rate»…; ma sullo stesso iPhone c'e' anche l'app di Home Assistant,
 * che scrive «iPhone di marco Steps» dal contapassi. La pagina ne faceva due
 * persone — «Marco» e «iPhone di marco», e una terza per i sensori con
 * «Health» nel nome — e quella che si vedeva per prima non era la sua.
 *
 * Una persona che ha le misure di GdAHome (`gdahome_persona`) si prende
 * quelle di un telefono che porta il suo nome: «iPhone di Marco», «Pixel 8 di
 * Marco», «Marco's iPhone». Per ogni misura vince quella di GdAHome — i passi
 * di Apple Salute contano anche l'orologio, il contapassi del telefono no —
 * e quelle del telefono restano dietro (`altre`) per lo storico: un sensore
 * appena nato non ha ancora i giorni passati, il contapassi si'. Le misure che
 * GdAHome non manda arrivano dal telefono. */
const minuscolo = (v) => clean(v).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Di chi e' un telefono, dal suo nome: «iPhone di Marco» → «marco». */
export function padroneDelTelefono(nome) {
  const n = minuscolo(nome);
  const di = n.match(/^.+?\s+(?:di|de|del|della|von|van|of)\s+(.+)$/);
  if (di) return di[1].trim();
  const s = n.match(/^(.+?)['’]s\s+\S/);
  return s ? s[1].trim() : "";
}

function stessaPersona(padrone, chi) {
  const p = minuscolo(padrone);
  const c = minuscolo(chi);
  if (!p || !c) return false;
  return p === c || p.startsWith(`${c} `) || c.startsWith(`${p} `);
}

/* Le misure di `altra` passano a `sua`: per ogni misura vince quella che
 * `sua` ha gia', l'altra le sta dietro per lo storico. */
function passaLeMisure(sua, altra) {
  for (const [chiave, lettura] of Object.entries(altra.misure)) {
    const gia = sua.misure[chiave];
    const { altre = [], ...sola } = lettura;
    if (!gia) sua.misure[chiave] = lettura;
    else gia.altre = [...(gia.altre || []), sola, ...altre];
  }
}

/* «2 persone» (iPhone, la stessa persona): quando il nome del telefono non
 * porta quello della persona — «iPhone 17 Pro», o le misure di GdAHome col
 * nome «GdAHome» — il legame lo da' Home Assistant. Il ponte scrive l'utente
 * del telefono (`gdahome_utente`); la sua `person.*` ha quell'utente
 * (`user_id`) e i suoi telefoni (`device_trackers`), e i sensori dell'app di
 * Home Assistant di un telefono si chiamano come il suo tracker:
 * `device_tracker.iphone_17_pro` → `sensor.iphone_17_pro_steps`. */
function laSuaPersona(p, states) {
  const utente = Object.values(p.misure)
    .map((m) => clean(states?.[m.entity]?.attributes?.gdahome_utente))
    .find(Boolean);
  if (!utente) return null;
  for (const [entity, stato] of Object.entries(states || {})) {
    if (entity.startsWith("person.") && clean(stato?.attributes?.user_id) === utente) return stato;
  }
  return null;
}

function iSuoiTelefoni(persona) {
  const tracker = persona?.attributes?.device_trackers;
  return (Array.isArray(tracker) ? tracker : [])
    .map((t) => clean(t))
    .filter((t) => t.startsWith("device_tracker."))
    .map((t) => `sensor.${t.slice("device_tracker.".length)}_`);
}

function unisciITelefoni(persone, states) {
  const diGdahome = [...persone.values()].filter((p) =>
    Object.values(p.misure).some((m) => clean(states?.[m.entity]?.attributes?.gdahome_persona)),
  );
  if (!diGdahome.length) return;
  const telefoniDi = new Map();
  for (const p of diGdahome) {
    const persona = laSuaPersona(p, states);
    telefoniDi.set(p, iSuoiTelefoni(persona));
    /* «GdAHome» e' il nome di riserva del ponte: quello vero e' della sua
     * persona in Home Assistant. */
    const nome = clean(persona?.attributes?.friendly_name);
    if (p.chi === "GdAHome" && nome && !persone.has(nome)) {
      persone.delete(p.chi);
      p.eraChi = p.chi;
      p.chi = nome;
      persone.set(nome, p);
    }
  }
  const delSuoTelefono = (p, altra) =>
    Object.values(altra.misure).some((m) =>
      (telefoniDi.get(p) || []).some((inizio) => clean(m.entity).startsWith(inizio)),
    );
  for (const [chi, altra] of [...persone]) {
    if (diGdahome.includes(altra)) continue;
    const padrone = padroneDelTelefono(chi);
    const sua =
      diGdahome.find((p) => stessaPersona(padrone, p.chi)) ||
      diGdahome.find((p) => delSuoTelefono(p, altra));
    if (!sua) continue;
    passaLeMisure(sua, altra);
    persone.delete(chi);
  }
}

/* Due persone che nel Config hanno lo stesso nome sono la stessa: e' il modo
 * di unirle a mano, quando niente in Home Assistant le lega. Resta la prima
 * (quella di GdAHome, se c'e'), le misure dell'altra le stanno dietro. */
function unisciGliStessiNomi(elenco, states) {
  const fuori = [];
  const perNome = new Map();
  const diGdahome = (p) =>
    Object.values(p.misure).some((m) => clean(states?.[m.entity]?.attributes?.gdahome_persona));
  const ordinate = [...elenco].sort((a, b) => Number(diGdahome(b)) - Number(diGdahome(a)));
  for (const p of ordinate) {
    const chiave = minuscolo(p.nome);
    const gia = chiave ? perNome.get(chiave) : null;
    if (gia) passaLeMisure(gia, p);
    else {
      if (chiave) perNome.set(chiave, p);
      fuori.push(p);
    }
  }
  return fuori;
}

/**
 * I giorni di una misura con quelli dei sensori che le stanno dietro
 * (`altre`): per un contatore (i passi) il piu' alto del giorno — Apple
 * Salute conta piu' del contapassi —, per una misura (il peso) quella del
 * sensore principale, e gli altri solo nei giorni in cui lui non c'e'.
 */
export function giorniUniti(principali = [], altri = [], classe = "") {
  const somma = /^total/.test(clean(classe));
  const perGiorno = new Map(principali.map((g) => [g.inizio, { ...g }]));
  for (const lista of altri) {
    for (const g of lista || []) {
      const gia = perGiorno.get(g.inizio);
      if (!gia) perGiorno.set(g.inizio, { ...g });
      else if (somma && g.valore > gia.valore) gia.valore = g.valore;
    }
  }
  return [...perGiorno.values()].sort((a, b) => a.inizio - b.inizio);
}

/** «7 h 32» da minuti. */
export function durataSonno(minuti) {
  const m = numero(minuti);
  if (m === null || m < 0) return "";
  const ore = Math.floor(m / 60);
  const resto = Math.round(m % 60);
  return ore ? `${ore} h ${String(resto).padStart(2, "0")}` : `${resto} min`;
}

/** Come sta la pressione, dalle linee guida europee (ESC/ESH 2018). */
export function fasciaPressione(sistolica, diastolica) {
  const s = numero(sistolica);
  const d = numero(diastolica);
  if (s === null || d === null) return "";
  if (s >= 140 || d >= 90) return "alta";
  if (s >= 130 || d >= 85) return "normale-alta";
  if (s < 90 || d < 60) return "bassa";
  return "ottimale";
}

/* Un istante delle statistiche: millisecondi, secondi o una data ISO. */
function istante(v) {
  if (typeof v === "number") return v < 1e12 ? v * 1000 : v;
  const t = Date.parse(String(v ?? ""));
  return Number.isFinite(t) ? t : null;
}

/**
 * I giorni dalle statistiche a lungo termine: `[{inizio, valore}]` dal piu'
 * vecchio. Un contatore che cresce sempre (`total_increasing`) vale quanto e'
 * cresciuto quel giorno; uno che riparte da zero ogni mattina vale il suo
 * massimo; una misura (il peso) vale la sua media.
 */
export function giorniDalleStatistiche(righe = [], classe = "") {
  const somma = /^total/.test(clean(classe));
  return (Array.isArray(righe) ? righe : [])
    .map((r) => {
      const inizio = istante(r?.start);
      if (inizio === null) return null;
      const cambio = numero(r?.change);
      const massimo = numero(r?.max) ?? numero(r?.state);
      const media = numero(r?.mean);
      let valore;
      if (somma)
        valore =
          cambio !== null && cambio >= 0 && cambio <= (massimo ?? Infinity) ? cambio : massimo;
      else valore = media ?? massimo;
      return valore === null ? null : { inizio, valore };
    })
    .filter(Boolean)
    .sort((a, b) => a.inizio - b.inizio);
}

/**
 * Il riassunto di una serie di giorni (o di ore): `{media, minimo, massimo,
 * totale, quanti}`, sui soli punti con un valore. Per una misura che si somma
 * (passi, calorie, distanza) il totale ha senso; per le altre no, e vale
 * `null`.
 */
export function riassuntoDeiGiorni(giorni = [], classe = "") {
  const valori = (Array.isArray(giorni) ? giorni : [])
    .map((g) => numero(g?.valore))
    .filter((v) => v !== null);
  if (!valori.length) return { media: null, minimo: null, massimo: null, totale: null, quanti: 0 };
  const somma = valori.reduce((a, b) => a + b, 0);
  return {
    media: somma / valori.length,
    minimo: Math.min(...valori),
    massimo: Math.max(...valori),
    totale: /^total/.test(clean(classe)) ? somma : null,
    quanti: valori.length,
  };
}

/** I punti delle statistiche con anche il minimo e il massimo del periodo (per la fascia del battito). */
export function puntiConFascia(righe = [], classe = "") {
  const somma = /^total/.test(clean(classe));
  const conFascia = new Map(
    (Array.isArray(righe) ? righe : []).map((r) => [
      istante(r?.start),
      { minimo: numero(r?.min), massimo: numero(r?.max) },
    ]),
  );
  return giorniDalleStatistiche(righe, classe).map((g) => {
    const f = somma ? null : conFascia.get(g.inizio);
    return f && f.minimo !== null && f.massimo !== null
      ? { ...g, minimo: f.minimo, massimo: f.massimo }
      : g;
  });
}
