/* I modi della casa: Casa, Notte, Fuori — e il rientro.
 *
 * L'antifurto sa gia' inserirsi in tre modi: con qualcuno in casa (Casa), per
 * la notte (Notte), con la casa vuota (Fuori). Ma inserire la Notte vuol dire
 * anche, quasi sempre, spegnere le luci rimaste accese e chiudere le
 * tapparelle; uscire vuol dire spegnere tutto e abbassare il clima. Qui si
 * scrive, per ogni modo, cosa fa la casa quando l'antifurto ci arriva — e per
 * il rientro, quando lo si disinserisce.
 *
 * Lo fa il ponte, non la pagina: l'antifurto si inserisce dall'app, dal
 * pannello a muro, dalla tastiera della centrale o da un'automazione, e la
 * casa deve rispondere allo stesso modo da qualunque parte arrivi il comando,
 * anche con tutte le plance chiuse. La plancia scrive le regole
 * (`cd_modi_della_casa`, che viaggia gia' fra i dispositivi) e le racconta;
 * il ponte le esegue. Una regola sola, due lettori, come la ricarica di notte.
 *
 * Spento di serie: senza «attivi» il ponte guarda e non fa niente.
 *
 * Il modulo e' puro: dice cosa chiamare, non chiama niente.
 */

/** Dove si scrivono le regole. */
export const CHIAVE_MODI_DELLA_CASA = "cd_modi_della_casa";

/** I modi, nell'ordine in cui si mostrano. */
export const MODI_DELLA_CASA = Object.freeze(["casa", "notte", "fuori", "rientro"]);

/* Quante scene e quante eccezioni al massimo: abbastanza per una casa vera,
 * non tante da fare di una regola un programma. */
const SCENE_AL_MASSIMO = 6;
const ECCEZIONI_AL_MASSIMO = 40;

/* Il clima si porta fra 5 e 30 gradi: fuori da li' e' un errore di battitura. */
const CLIMA_MIN = 5;
const CLIMA_MAX = 30;

/* Le coperture che non sono finestre: il cancello e il garage si chiudono con
 * un gesto apposta, la serranda dell'aria non e' una tapparella. */
const COPERTURE_CHE_NON_SONO_FINESTRE = new Set(["gate", "garage", "door", "damper"]);

/* Cover: le capacita' di Home Assistant (`CoverEntityFeature`). */
const APRE = 1;
const CHIUDE = 2;

/* Climate: «si accende» (`ClimateEntityFeature.TURN_ON`). */
const SI_ACCENDE = 128;

/**
 * L'arrivo col navigatore: quanti minuti prima di arrivare la casa fa il
 * rientro. Pochi valori, quelli che hanno senso in macchina.
 */
export const MINUTI_DELL_ARRIVO = Object.freeze([5, 10, 15, 20, 30]);
const MINUTI_DELL_ARRIVO_DI_SERIE = 10;

const pulito = (valore) => String(valore ?? "").trim();
const oggetto = (valore) =>
  valore && typeof valore === "object" && !Array.isArray(valore) ? valore : {};

function leggiJson(valore) {
  if (typeof valore !== "string") return valore ?? null;
  try {
    return JSON.parse(valore);
  } catch {
    return null;
  }
}

const ID = /^[a-z_]+\.[a-z0-9_]+$/;
const dominioDi = (id) => pulito(id).split(".")[0];

function elencoDiId(valore, domini, quanti) {
  const visti = new Set();
  for (const una of Array.isArray(valore) ? valore : []) {
    const id = pulito(una).toLowerCase();
    if (!ID.test(id) || (domini && !domini.includes(dominioDi(id)))) continue;
    visti.add(id);
    if (visti.size >= quanti) break;
  }
  return [...visti];
}

function climaPulito(valore) {
  if (valore === "spegni") return "spegni";
  if (valore === "" || valore === null || valore === undefined) return "";
  const n = Number(String(valore).replace(",", "."));
  if (!Number.isFinite(n) || n < CLIMA_MIN || n > CLIMA_MAX) return "";
  return Math.round(n * 2) / 2;
}

function regolaPulita(valore, modo) {
  const r = oggetto(valore);
  return {
    luci: r.luci === "spegni" ? "spegni" : "",
    /* Al rientro le tapparelle si possono riaprire; negli altri modi si
     * chiudono. */
    tapparelle:
      r.tapparelle === "chiudi" || (modo === "rientro" && r.tapparelle === "apri")
        ? r.tapparelle
        : "",
    clima: climaPulito(r.clima),
    scene: elencoDiId(r.scene, ["scene", "script"], SCENE_AL_MASSIMO),
  };
}

/* «Prepara il rientro quando arrivi col navigatore»: spento di serie. */
function arrivoPulito(valore) {
  const a = oggetto(valore);
  const minuti = Number(a.minuti);
  return {
    attivo: a.attivo === true,
    minuti: MINUTI_DELL_ARRIVO.includes(minuti) ? minuti : MINUTI_DELL_ARRIVO_DI_SERIE,
  };
}

/* ── La Notte automatica ─────────────────────────────────────────────────
 *
 * «La sera, se l'antifurto e' disinserito, si deve mettere la Notte da solo;
 * se e' inserito il Totale non deve fare niente. La mattina si disinserisce.
 * E se di notte il Totale si toglie, dopo qualche minuto deve tornare la
 * Notte.»
 *
 * Un interruttore suo, spento di serie e indipendente da «Lascia fare alla
 * casa»: una cosa e' cosa fa la casa quando l'antifurto cambia, un'altra e'
 * la casa che cambia l'antifurto. Gli orari sono quelli della casa (il fuso
 * di Home Assistant), la fascia sera→mattina puo' passare la mezzanotte. Il
 * codice della centrale, se serve, non sta qui: questa casella viaggia fra i
 * dispositivi, il codice resta nel ponte. */

/** Dopo quanti minuti dal Totale tolto, di notte, torna la Notte. */
export const MINUTI_DOPO_IL_TOTALE = Object.freeze([5, 10, 15, 20, 30, 45, 60]);

export const NOTTE_AUTOMATICA_DI_SERIE = Object.freeze({
  attiva: false,
  centrale: "",
  sera: "23:30",
  mattina: "07:00",
  minuti: 10,
});

/* AlarmControlPanelEntityFeature.ARM_NIGHT. */
const SA_LA_NOTTE = 4;

const ORA = /^([01]\d|2[0-3]):([0-5]\d)$/;
const CENTRALE = /^alarm_control_panel\.[a-z0-9_]+$/;

/** «23:30» → 1410 minuti dalla mezzanotte; `null` se non e' un'ora. */
export function minutiDellOra(ora) {
  const m = ORA.exec(pulito(ora));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function oraPulita(valore, diSerie) {
  const detta = pulito(valore);
  /* «7:00» e' le 07:00: quello che scrive un campo ora senza lo zero. */
  const conZero = /^\d:\d\d$/.test(detta) ? `0${detta}` : detta;
  return minutiDellOra(conZero) === null ? diSerie : conZero;
}

/** La Notte automatica come si puo' usare: spenta se non e' detto il contrario. */
export function notteAutomaticaPulita(valore) {
  const n = oggetto(valore);
  const centrale = pulito(n.centrale).toLowerCase();
  const minuti = Number(n.minuti);
  return {
    attiva: n.attiva === true,
    centrale: CENTRALE.test(centrale) ? centrale : "",
    sera: oraPulita(n.sera, NOTTE_AUTOMATICA_DI_SERIE.sera),
    mattina: oraPulita(n.mattina, NOTTE_AUTOMATICA_DI_SERIE.mattina),
    minuti: MINUTI_DOPO_IL_TOTALE.includes(minuti) ? minuti : NOTTE_AUTOMATICA_DI_SERIE.minuti,
  };
}

/** I minuti dalla mezzanotte di un istante, con l'orologio della casa. */
export function minutiDelGiorno(istante, fuso = "") {
  const data = new Date(istante);
  if (fuso) {
    try {
      const parti = new Intl.DateTimeFormat("en-GB", {
        timeZone: fuso,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(data);
      const ore = Number(parti.find((p) => p.type === "hour")?.value);
      const minuti = Number(parti.find((p) => p.type === "minute")?.value);
      if (Number.isFinite(ore) && Number.isFinite(minuti)) return (ore % 24) * 60 + minuti;
    } catch {
      /* Un fuso che questo Node non conosce: l'orologio del ponte. */
    }
  }
  return data.getHours() * 60 + data.getMinutes();
}

/**
 * Se il minuto `adesso` sta nella fascia sera→mattina. La fascia puo' passare
 * la mezzanotte (23:30→07:00); sera uguale a mattina non e' una fascia.
 */
export function dentroLaFascia(adesso, sera, mattina) {
  const s = minutiDellOra(sera);
  const m = minutiDellOra(mattina);
  if (s === null || m === null || s === m || !Number.isFinite(adesso)) return false;
  return s < m ? adesso >= s && adesso < m : adesso >= s || adesso < m;
}

/* Fra due sguardi passano pochi secondi: un salto piu' lungo (il ponte fermo,
 * l'orologio spostato) non e' un'ora «appena passata». */
const SALTO_AL_MASSIMO = 15;

/**
 * Se l'ora `ora` e' appena passata fra il minuto `prima` (escluso) e il minuto
 * `adesso` (incluso), anche a cavallo della mezzanotte.
 */
export function eAppenaPassata(prima, adesso, ora) {
  const o = minutiDellOra(ora);
  if (o === null || !Number.isFinite(prima) || !Number.isFinite(adesso)) return false;
  const giro = (n) => (((n - prima) % 1440) + 1440) % 1440;
  const passati = giro(adesso);
  if (passati === 0 || passati > SALTO_AL_MASSIMO) return false;
  const finoAllOra = giro(o);
  return finoAllOra > 0 && finoAllOra <= passati;
}

/** Se la centrale sa inserire la Notte. */
export function centraleSaLaNotte(stato) {
  const capacita = Number(stato?.attributes?.supported_features);
  return Number.isFinite(capacita) && (capacita & SA_LA_NOTTE) === SA_LA_NOTTE;
}

/**
 * Se per questo servizio la centrale vuole il codice: per inserire quando lo
 * dice (`code_arm_required`, come fa Home Assistant), per disinserire quando
 * ha un formato di codice.
 */
export function laCentraleVuoleIlCodice(stato, servizio) {
  const a = stato?.attributes || {};
  if (!a.code_format) return false;
  if (servizio === "alarm_disarm") return true;
  return a.code_arm_required !== false;
}

/** Le regole come si possono usare: quello che non e' una regola sparisce. */
export function impostazioniPulite(valore) {
  const v = oggetto(leggiJson(valore));
  const fuori = { attivi: v.attivi === true };
  for (const modo of MODI_DELLA_CASA) fuori[modo] = regolaPulita(v[modo], modo);
  fuori.tranne = elencoDiId(v.tranne, null, ECCEZIONI_AL_MASSIMO);
  fuori.arrivo = arrivoPulito(v.arrivo);
  fuori.notteAutomatica = notteAutomaticaPulita(v.notteAutomatica);
  return fuori;
}

/** Se la regola di un modo fa qualcosa. */
export function laRegolaFaQualcosa(regola) {
  const r = oggetto(regola);
  return Boolean(r.luci || r.tapparelle || r.clima !== "" || r.scene?.length);
}

/**
 * Il modo in cui la casa entra quando la centrale passa da `prima` a `dopo`,
 * o "" se non e' un cambio che conta. Si guarda il punto d'arrivo: «in
 * inserimento» non e' ancora un modo, e «disinserito» e' un rientro solo se
 * prima l'antifurto era inserito davvero (o stava suonando, o contava
 * l'ingresso) — un inserimento annullato a meta' non e' un ritorno a casa.
 */
export function modoDelCambio(prima, dopo) {
  const a = pulito(prima);
  const b = pulito(dopo);
  if (!b || a === b) return "";
  if (b === "armed_home") return "casa";
  if (b === "armed_night") return "notte";
  if (b === "armed_away" || b === "armed_vacation") return "fuori";
  if (b === "disarmed" && (a.startsWith("armed_") || a === "pending" || a === "triggered"))
    return "rientro";
  return "";
}

/* Le entita' di un dominio, da tutti gli stati, tranne le eccezioni. */
function entitaDel(stati, dominio, tranne) {
  const fuori = [];
  for (const [id, st] of stati) {
    if (dominioDi(id) !== dominio || tranne.has(id)) continue;
    fuori.push([id, st || {}]);
  }
  return fuori.sort(([a], [b]) => a.localeCompare(b));
}

function puo(st, capacita) {
  const n = Number(st?.attributes?.supported_features);
  /* Senza capacita' dichiarate si prova: una tapparella fatta a mano spesso
   * non le dice. */
  return !Number.isFinite(n) || (n & capacita) === capacita;
}

/**
 * Le chiamate a Home Assistant di un modo, in ordine: prima le scene (che
 * possono gia' fare tutto), poi le luci, le tapparelle e il clima. `stati` e'
 * un elenco di coppie `[entita', stato]` (o una Map). Si chiama solo chi ne ha
 * bisogno: le luci accese, le tapparelle non gia' chiuse, il clima acceso.
 *
 * `accendiIlClima`: il clima spento si accende prima di portarlo ai gradi
 * della regola. Lo usa l'arrivo col navigatore — arrivare in una casa gia'
 * calda e' il punto — non il disinserimento, che resta com'era: li' il clima
 * spento resta spento.
 */
export function chiamateDelModo(modo, impostazioni, stati, { accendiIlClima = false } = {}) {
  const tutte = impostazioniPulite(impostazioni);
  if (!MODI_DELLA_CASA.includes(modo)) return [];
  const r = tutte[modo];
  const tranne = new Set(tutte.tranne);
  const elenco = stati instanceof Map ? [...stati.entries()] : Array.isArray(stati) ? stati : [];
  const fuori = [];
  for (const id of r.scene)
    fuori.push({
      domain: dominioDi(id),
      service: "turn_on",
      data: { entity_id: id },
      cosa: "scene",
    });
  if (r.luci === "spegni") {
    const accese = entitaDel(elenco, "light", tranne)
      .filter(([, st]) => st.state === "on")
      .map(([id]) => id);
    if (accese.length)
      fuori.push({
        domain: "light",
        service: "turn_off",
        data: { entity_id: accese },
        cosa: "luci",
      });
  }
  if (r.tapparelle) {
    const chiudi = r.tapparelle === "chiudi";
    const da = entitaDel(elenco, "cover", tranne)
      .filter(([, st]) => !COPERTURE_CHE_NON_SONO_FINESTRE.has(pulito(st.attributes?.device_class)))
      .filter(([, st]) => !["unavailable", "unknown"].includes(st.state))
      .filter(([, st]) => (chiudi ? st.state !== "closed" : st.state !== "open"))
      .filter(([, st]) => puo(st, chiudi ? CHIUDE : APRE))
      .map(([id]) => id);
    if (da.length)
      fuori.push({
        domain: "cover",
        service: chiudi ? "close_cover" : "open_cover",
        data: { entity_id: da },
        cosa: "tapparelle",
      });
  }
  if (r.clima !== "") {
    const accesi = entitaDel(elenco, "climate", tranne).filter(
      ([, st]) => st.state && !["off", "unavailable", "unknown"].includes(st.state),
    );
    if (r.clima === "spegni") {
      if (accesi.length)
        fuori.push({
          domain: "climate",
          service: "turn_off",
          data: { entity_id: accesi.map(([id]) => id) },
          cosa: "clima",
        });
    } else {
      /* Da accendere: solo quelli a un numero, che sanno accendersi da
       * soli (tornano al modo di prima: caldo d'inverno, freddo d'estate). */
      const spenti = accendiIlClima
        ? entitaDel(elenco, "climate", tranne)
            .filter(([, st]) => st.state === "off")
            .filter(([, st]) => st.attributes?.temperature !== undefined)
            .filter(([, st]) => puo(st, SI_ACCENDE))
        : [];
      if (spenti.length)
        fuori.push({
          domain: "climate",
          service: "turn_on",
          data: { entity_id: spenti.map(([id]) => id) },
          cosa: "clima",
        });
      /* Un obiettivo solo: i termostati a due numeri (caldo e freddo
       * insieme) non si toccano, perche' un numero non basta a dirgli cosa
       * fare. */
      const singoli = [...accesi, ...spenti]
        .filter(([, st]) => st.attributes?.temperature !== undefined)
        .filter(([, st]) => Number(st.attributes.temperature) !== r.clima)
        .map(([id]) => id);
      if (singoli.length)
        fuori.push({
          domain: "climate",
          service: "set_temperature",
          data: { entity_id: singoli, temperature: r.clima },
          cosa: "clima",
        });
    }
  }
  return fuori;
}

/**
 * Le centrali da guardare: quelle scelte nella plancia (una sola, o una per
 * area), altrimenti tutte quelle di casa.
 */
export function centraliDaGuardare(valori, tuttiGliId = []) {
  const v = oggetto(valori);
  const stato = oggetto(oggetto(leggiJson(v.dm_dashboard_state)).sections);
  const caselle = {
    ...oggetto(stato.entityOverrides),
    ...oggetto(leggiJson(v.cd_entity_overrides)),
  };
  const scelte = new Set();
  const una = (id) => {
    const p = pulito(id);
    if (p.startsWith("alarm_control_panel.")) scelte.add(p);
  };
  una(caselle["dm.security_centrale_allarme"]);
  const centrali = leggiJson(v.cd_centrali);
  for (const c of Array.isArray(centrali) ? centrali : [])
    una(oggetto(oggetto(c).caselle)["dm.security_centrale_allarme"]);
  if (scelte.size) return [...scelte];
  return [...tuttiGliId].filter((id) => pulito(id).startsWith("alarm_control_panel.")).sort();
}
