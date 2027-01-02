/* «Colpo d'occhio»: la plancia di una pagina sola.
 *
 * Dal campo: «una pagina unica, senza sezioni, ma con popup diretti per
 * vedere i dati». In cima il nome della casa, l'ora e se e' collegata; sotto
 * il meteo, che toccato apre le previsioni dei sette giorni e di ogni ora; poi
 * i riquadri grandi. Ognuno fa una cosa sola: il fotovoltaico apre il flusso
 * dell'energia (adesso, oggi, questo mese), le telecamere aprono la griglia e
 * da li' il video dal vivo, l'antifurto apre i suoi tasti, il cancello si apre
 * con un tocco.
 *
 * E alla creazione si sceglie da dove parte: «seguire il config della plancia
 * principale oppure partire da zero». Dalla principale prende le misure
 * dell'energia, le telecamere, l'antifurto, il meteo e i tasti che aprono
 * qualcosa; da zero nasce coi riquadri vuoti, da riempire nel Config.
 *
 * Il modulo e' puro: pulisce il config e lo propone, non chiama niente.
 */

import { vuoleIlVivo } from "./telecamera-dal-vivo.js";
import { normalizzaIlCodice } from "./codice-a-tastierino.js";
import { consumiDallaRisposta, domandaDeiConsumi } from "./contatori-di-casa.js";
import {
  domandaDellaStoria,
  inizioDelPeriodo,
  kwhDallaStoriaDelContatore,
  righeDellaStoria,
} from "./kwh-dalla-potenza.js";

export const CHIAVE_OCCHIO = "cd_occhio";

/* I riquadri che la plancia sa disegnare, e cosa apre ognuno.
 *
 * I primi quattro sono quelli con cui la pagina e' nata. Gli altri vengono
 * dal campo: «se a colpo d'occhio lo metti in una stanza… si potrebbe
 * scegliere delle 4 azioni rapide anche con qualcos'altro… con luci o
 * termostato della stanza». Una luce o una presa si accende e si spegne col
 * tocco, il clima apre i suoi + e −, la tapparella i suoi tre tasti, una
 * scena parte. */
export const TIPI_DI_RIQUADRO = Object.freeze([
  "energia",
  "telecamere",
  "antifurto",
  "apri",
  "luce",
  "presa",
  "clima",
  "tapparella",
  "scena",
]);
/* Quelli di una pagina appena nata da zero. */
export const TIPI_DI_PARTENZA = Object.freeze(["energia", "telecamere", "antifurto", "apri"]);
/* I domini che ogni riquadro con un'entita' accetta; «apri» li prende tutti
 * quelli che si possono premere, come prima. */
export const DOMINI_DEI_RIQUADRI = Object.freeze({
  luce: ["light", "switch", "fan", "input_boolean"],
  presa: ["switch", "input_boolean"],
  clima: ["climate"],
  tapparella: ["cover"],
  scena: ["scene", "script", "button", "input_button", "automation"],
});
export const RIQUADRI_AL_MASSIMO = 12;
export const TELECAMERE_AL_MASSIMO = 24;
export const MODI_AL_MASSIMO = 6;

/* Il disegno e il colore di serie di ogni riquadro: quelli della dashboard da
 * cui nasce l'idea, gli stessi della plancia per le stesse cose. */
export const SERIE_DEI_RIQUADRI = Object.freeze({
  energia: { disegno: "solar", colore: "#f59e0b" },
  telecamere: { disegno: "camera", colore: "#06b6d4" },
  antifurto: { disegno: "security", colore: "#7c3aed" },
  apri: { disegno: "gate", colore: "#059669" },
  luce: { disegno: "lights", colore: "#eab308" },
  presa: { disegno: "socket", colore: "#22c55e" },
  clima: { disegno: "thermometer", colore: "#ef4444" },
  tapparella: { disegno: "shutters", colore: "#0ea5e9" },
  scena: { disegno: "scene", colore: "#ec4899" },
});

/* I colori di serie dei modi dell'antifurto, nell'ordine. */
const COLORI_DEI_MODI = ["#7c3aed", "#f59e0b", "#06b6d4", "#e11d48", "#10b981", "#2563eb"];

const clean = (valore) => String(valore ?? "").trim();
const testo = (valore, quanto = 60) => clean(valore).slice(0, quanto);
const elenco = (valore) => (Array.isArray(valore) ? valore : []);
const vero = (valore, ripiego) => (typeof valore === "boolean" ? valore : ripiego);

/** Un entity_id, o "" se non lo e'. */
export function entita(valore) {
  const id = clean(valore);
  return /^[a-z_]+\.[a-z0-9_]+$/i.test(id) && id.length <= 255 ? id : "";
}

const dominio = (id) => entita(id).split(".")[0] || "";

const colore = (valore, ripiego) => {
  const c = clean(valore);
  return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : ripiego;
};

/* Il nome di un disegno del catalogo: lettere, cifre e trattini. */
const disegno = (valore, ripiego) => {
  const d = clean(valore);
  return /^[a-z0-9_-]{1,32}$/i.test(d) ? d : ripiego;
};

let contatore = 0;
const nuovoId = () => `r${Date.now().toString(36)}${(contatore++).toString(36)}`.slice(0, 24);

/** Le misure dell'energia: adesso (potenze), oggi e questo mese (kWh). */
export function energiaPulita(grezza = {}) {
  const e = grezza && typeof grezza === "object" ? grezza : {};
  const periodo = (p = {}) => ({
    solare: entita(p?.solare),
    casa: entita(p?.casa),
    comprata: entita(p?.comprata),
    venduta: entita(p?.venduta),
    carica: entita(p?.carica),
    scarica: entita(p?.scarica),
  });
  return {
    solare: entita(e.solare),
    casa: entita(e.casa),
    /* La rete con segno — positiva quando si preleva — o due misure, una per
     * verso. Lo stesso per la batteria: positiva quando scarica. */
    rete: entita(e.rete),
    reteGirata: vero(e.reteGirata, false),
    prelievo: entita(e.prelievo),
    immissione: entita(e.immissione),
    batteria: entita(e.batteria),
    batteriaGirata: vero(e.batteriaGirata, false),
    carica: entita(e.carica),
    scarica: entita(e.scarica),
    soc: entita(e.soc),
    giorno: periodo(e.giorno),
    mese: periodo(e.mese),
    /* I contatori che crescono sempre: da loro il giorno e il mese si
     * ricavano (vedi `kwhDaiTotali`). */
    totale: periodo(e.totale),
  };
}

/** Un modo dell'antifurto: un tasto grande che inserisce o disinserisce. */
export function modoPulito(grezzo = {}, indice = 0) {
  const m = grezzo && typeof grezzo === "object" ? grezzo : {};
  const id = entita(m.entita);
  if (!id) return null;
  return {
    entita: id,
    /* Dove si legge se e' inserito: di serie l'entita' stessa. */
    stato: entita(m.stato) || id,
    nome: testo(m.nome, 40),
    disegno: disegno(m.disegno, "security"),
    colore: colore(m.colore, COLORI_DEI_MODI[indice % COLORI_DEI_MODI.length]),
    /* Come nella plancia principale (antifurto-su-misura.js): la voce da
     * scegliere per un select, il valore dello stato che vuol dire
     * «inserito» (di serie l'opzione), il codice da chiedere prima. Senza,
     * due modi che leggono la stessa entita' si accendevano insieme e un
     * tasto su un select non mandava niente. */
    opzione: testo(m.opzione, 80),
    valore: testo(m.valore, 80) || testo(m.opzione, 80),
    pin: normalizzaIlCodice(m.pin),
  };
}

/** Un riquadro della pagina. */
export function riquadroPulito(grezzo = {}, indice = 0) {
  const r = grezzo && typeof grezzo === "object" ? grezzo : {};
  const tipo = TIPI_DI_RIQUADRO.includes(r.tipo) ? r.tipo : "";
  if (!tipo) return null;
  const serie = SERIE_DEI_RIQUADRI[tipo];
  const domini = DOMINI_DEI_RIQUADRI[tipo];
  const id = entita(r.entita);
  return {
    id: /^[a-z0-9_-]{1,24}$/i.test(clean(r.id)) ? clean(r.id) : `r${indice + 1}`,
    tipo,
    nome: testo(r.nome, 30),
    disegno: disegno(r.disegno, serie.disegno),
    colore: colore(r.colore, serie.colore),
    /* Per «apri» cosa si apre, e se chiede prima; per gli altri con
     * un'entita' quella che comandano, del dominio giusto. */
    entita: tipo === "apri" ? id : domini && domini.includes(dominio(id)) ? id : "",
    conferma: tipo === "apri" ? vero(r.conferma, false) : false,
  };
}

export const OCCHIO_VUOTO = Object.freeze({
  attiva: false,
  titolo: "",
  sottotitolo: "",
  meteo: "",
  riquadri: [],
  perStanza: {},
  energia: energiaPulita({}),
  telecamere: [],
  antifurto: { centrale: "", modi: [] },
});

/* Le stanze che tengono tasti loro, al massimo. */
export const STANZE_AL_MASSIMO = 60;

/* L'id di una stanza come lo scrive la sezione Stanze: lettere, cifre,
 * trattini. Il punto no: nei percorsi del Config separa i pezzi. */
export function idDiStanza(valore) {
  const id = clean(valore);
  return /^[a-z0-9_-]{1,80}$/i.test(id) ? id : "";
}

/* Una lista di riquadri pulita: al massimo dodici, gli id tutti diversi. */
function riquadriPuliti(lista) {
  const visti = new Set();
  return elenco(lista)
    .slice(0, RIQUADRI_AL_MASSIMO)
    .map((r, i) => riquadroPulito(r, i))
    .filter(Boolean)
    .map((r, i) => {
      const fuori = visti.has(r.id) ? { ...r, id: `r${i + 1}${nuovoId()}`.slice(0, 24) } : r;
      visti.add(fuori.id);
      return fuori;
    });
}

/**
 * La stanza di questo pannello: si tiene sull'apparecchio e non viaggia col
 * config, come il tema e il chiosco. Vuota, il pannello e' di tutta la casa.
 */
export const CHIAVE_STANZA_QUI = "dm_occhio_stanza";

/**
 * I tasti di un pannello messo in una stanza.
 *
 * Quelli scritti per quella stanza nel Config, se ci sono; se no quelli che
 * la stanza propone da sola (`proposti`, da `riquadriDallaStanza`), cosi' un
 * pannello appena messo in camera mostra subito le luci della camera; se la
 * stanza non ha niente da comandare, quelli di tutta la casa.
 */
export function riquadriDelPannello(occhio, stanza = "", proposti = []) {
  const id = idDiStanza(stanza);
  if (!id) return { riquadri: elenco(occhio?.riquadri), da: "casa" };
  const suoi = occhio?.perStanza?.[id];
  if (Array.isArray(suoi)) return { riquadri: suoi, da: "stanza" };
  if (elenco(proposti).length) return { riquadri: proposti, da: "proposti" };
  return { riquadri: elenco(occhio?.riquadri), da: "casa" };
}

/** Il config pulito, da qualunque cosa ci sia in memoria. */
export function occhioPulito(input) {
  let dentro = input;
  if (typeof dentro === "string") {
    try {
      dentro = JSON.parse(dentro);
    } catch {
      dentro = null;
    }
  }
  if (!dentro || typeof dentro !== "object" || Array.isArray(dentro)) dentro = {};
  const riquadri = riquadriPuliti(dentro.riquadri);
  /* I tasti di ogni stanza: il pannello in cucina mostra quelli della
   * cucina, quello in camera i suoi. Quale stanza sia un pannello lo dice il
   * pannello stesso (vedi `CHIAVE_STANZA_QUI`): il config dice solo che tasti
   * ha ogni stanza, e si scrive una volta per tutti. */
  const perStanza = {};
  const grezzi =
    dentro.perStanza && typeof dentro.perStanza === "object" && !Array.isArray(dentro.perStanza)
      ? dentro.perStanza
      : {};
  for (const [id, lista] of Object.entries(grezzi).slice(0, STANZE_AL_MASSIMO))
    if (idDiStanza(id) && Array.isArray(lista)) perStanza[idDiStanza(id)] = riquadriPuliti(lista);
  const telecamereViste = new Set();
  const telecamere = elenco(dentro.telecamere)
    .map((c) => ({
      entity: entita(c?.entity),
      nome: testo(c?.nome, 40),
      /* Il nome dello stream di go2rtc, per il video WebRTC: facoltativo. */
      stream: /^[a-z0-9_.-]{1,64}$/i.test(clean(c?.stream)) ? clean(c.stream) : "",
      /* «Dal vivo» come nella plancia principale: il flusso continuo al posto
       * delle istantanee ogni quattro secondi. */
      vivo: vero(c?.vivo, false),
    }))
    /* Una telecamera ripetuta conta una volta sola, la prima. */
    .filter((c) => {
      if (dominio(c.entity) !== "camera" || telecamereViste.has(c.entity)) return false;
      telecamereViste.add(c.entity);
      return true;
    })
    .slice(0, TELECAMERE_AL_MASSIMO);
  const antifurto =
    dentro.antifurto && typeof dentro.antifurto === "object" ? dentro.antifurto : {};
  const centrale = entita(antifurto.centrale);
  return {
    attiva: vero(dentro.attiva, false),
    titolo: testo(dentro.titolo, 40),
    sottotitolo: testo(dentro.sottotitolo, 60),
    meteo: dominio(dentro.meteo) === "weather" ? entita(dentro.meteo) : "",
    riquadri,
    perStanza,
    energia: energiaPulita(dentro.energia),
    telecamere,
    antifurto: {
      centrale: dominio(centrale) === "alarm_control_panel" ? centrale : "",
      modi: elenco(antifurto.modi)
        .map((m, i) => modoPulito(m, i))
        .filter(Boolean)
        .slice(0, MODI_AL_MASSIMO),
    },
  };
}

/** Un riquadro nuovo del tipo scelto, coi suoi colori di serie. */
export function nuovoRiquadro(tipo, campi = {}) {
  return riquadroPulito({ id: nuovoId(), tipo, ...campi });
}

/* I tasti della plancia principale che aprono qualcosa: un cancello, un
 * portone, il garage. Si riconoscono dal dominio — si premono, si aprono — e
 * dal nome, perche' «Scena cena» e' un tasto anche lei e non apre niente. */
const DOMINI_CHE_APRONO = new Set(["button", "input_button", "switch", "lock", "cover", "script"]);
const NOMI_CHE_APRONO =
  /cancell|portone|portoncino|porta|garage|basculante|sbarra|varco|gate|door|apri/i;

function tastiCheAprono(azioni = []) {
  return elenco(azioni)
    .map((a) => ({ nome: testo(a?.name, 30), entita: entita(a?.entity) }))
    .filter(
      (a) => a.entita && DOMINI_CHE_APRONO.has(dominio(a.entita)) && NOMI_CHE_APRONO.test(a.nome),
    );
}

/* I modi dell'antifurto dalla plancia principale: quelli su misura se ci sono
 * (un interruttore per modalita', come nella dashboard da cui nasce l'idea),
 * se no la centrale vera, coi suoi inserimenti. */
function antifurtoDallaFonte(fonte = {}) {
  const suMisura = elenco(fonte.antifurto?.suMisura)
    .map((m, i) =>
      modoPulito(
        {
          entita: m?.entita,
          stato: m?.stato,
          nome: m?.nome,
          disegno: /^[a-z0-9_-]+$/i.test(clean(m?.icona)) ? m.icona : "",
          opzione: m?.opzione,
          valore: m?.valore,
          pin: m?.pin,
        },
        i,
      ),
    )
    .filter(Boolean)
    .slice(0, MODI_AL_MASSIMO);
  const centrali = elenco(fonte.centrali);
  return { centrale: suMisura.length ? "" : centrali[0] || "", modi: suMisura };
}

/**
 * La plancia appena nata.
 *
 * `fonte` e' quella della plancia principale (vedi `fonteDaiValori` della
 * plancia a muro): con lei i riquadri nascono gia' pieni di quello che la
 * principale sa. Senza — «partire da zero» — nasce accesa e coi quattro
 * riquadri da riempire.
 */
export function occhioDiPartenza(fonte = null) {
  if (!fonte) {
    return occhioPulito({
      attiva: true,
      riquadri: TIPI_DI_PARTENZA.map((tipo) => nuovoRiquadro(tipo)),
    });
  }
  const e = fonte.energia || {};
  const energia = energiaPulita({
    solare: e.solare,
    casa: e.casa,
    rete: e.rete,
    reteGirata: e.reteGirata,
    prelievo: e.prelievo,
    immissione: e.immissione,
    batteria: e.potenzaBatteria,
    batteriaGirata: e.batteriaGirata,
    carica: e.carica,
    scarica: e.scarica,
    soc: e.batteria,
  });
  const telecamere = elenco(fonte.telecamere).map((c) => ({
    entity: c?.entity,
    nome: c?.name,
    stream: c?.stream,
    vivo: vuoleIlVivo(c),
  }));
  const antifurto = antifurtoDallaFonte(fonte);
  const aprono = tastiCheAprono(fonte.azioni);
  const riquadri = [];
  if (energia.solare || energia.casa || energia.rete || energia.prelievo)
    riquadri.push(nuovoRiquadro("energia"));
  if (telecamere.length) riquadri.push(nuovoRiquadro("telecamere"));
  if (antifurto.centrale || antifurto.modi.length) riquadri.push(nuovoRiquadro("antifurto"));
  for (const tasto of aprono.slice(0, 4))
    riquadri.push(nuovoRiquadro("apri", { nome: tasto.nome, entita: tasto.entita }));
  /* Una principale vuota da' una plancia vuota: meglio i quattro riquadri da
   * riempire che una pagina col solo meteo. */
  if (!riquadri.length) for (const tipo of TIPI_DI_PARTENZA) riquadri.push(nuovoRiquadro(tipo));
  return occhioPulito({
    attiva: true,
    meteo: fonte.meteo,
    riquadri,
    energia,
    telecamere,
    antifurto,
  });
}

/* ── le letture ─────────────────────────────────────────────────────────── */

const MUTI = new Set(["unavailable", "unknown", "none", ""]);

/** Il numero di un'entita', o `null` se non ne ha uno. */
export function numeroDi(states, id) {
  const s = states?.[entita(id)];
  const v = clean(s?.state);
  if (!s || MUTI.has(v.toLowerCase())) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* Watt da qualunque unita' di potenza Home Assistant dichiari. */
function watt(states, id) {
  const n = numeroDi(states, id);
  if (n === null) return null;
  const unita = clean(states?.[id]?.attributes?.unit_of_measurement).toLowerCase();
  return unita === "kw" ? n * 1000 : unita === "mw" ? n * 1_000_000 : n;
}

/* Kilowattora da Wh, kWh o MWh. */
function kwh(states, id) {
  const n = numeroDi(states, id);
  if (n === null) return null;
  const unita = clean(states?.[id]?.attributes?.unit_of_measurement).toLowerCase();
  return unita === "wh" ? n / 1000 : unita === "mwh" ? n * 1000 : n;
}

/* Una misura con segno divisa nei suoi due versi, o due misure gia' divise. */
function dueVersi(states, conSegno, girata, unaParte, altraParte) {
  if (entita(unaParte) || entita(altraParte)) {
    return {
      uno: Math.max(0, watt(states, unaParte) ?? 0),
      altro: Math.max(0, watt(states, altraParte) ?? 0),
      noto: watt(states, unaParte) !== null || watt(states, altraParte) !== null,
    };
  }
  const v = watt(states, conSegno);
  if (v === null) return { uno: 0, altro: 0, noto: false };
  const s = girata ? -v : v;
  return { uno: Math.max(0, s), altro: Math.max(0, -s), noto: true };
}

/* Sotto queste soglie il flusso non c'e': un inverter di notte dice 3 W. */
const SOGLIA_W = 30;
const SOGLIA_KWH = 0.05;

/**
 * Il flusso dell'energia per un periodo: `adesso` (W), `giorno` o `mese` (kWh).
 *
 * Ogni nodo ha il suo numero (o `null` quando non si sa), e le linee dicono
 * dove passa energia: dal sole alla casa, alla rete, alla batteria; dalla rete
 * alla casa; dalla batteria alla casa.
 */
export function flussoDellEnergia(config, states = {}, periodo = "adesso", totali = null) {
  const e = energiaPulita(config?.energia || config || {});
  const soc = numeroDi(states, e.soc);
  if (periodo === "giorno" || periodo === "mese") {
    const p = e[periodo];
    /* La misura del periodo quando c'e'; altrimenti quello che si ricava dal
     * contatore totale. `attesa` dice che un totale c'e' ma il suo conto non
     * e' ancora arrivato: li' si aspetta, non si scrive un trattino. */
    let attesa = false;
    const leggi = (misura) => {
      if (entita(p[misura])) return kwh(states, p[misura]);
      if (!entita(e.totale[misura])) return null;
      const v = totali?.[periodo]?.[misura];
      if (totali == null) attesa = true;
      return Number.isFinite(v) ? Math.max(0, v) : null;
    };
    const n = {
      solare: leggi("solare"),
      casa: leggi("casa"),
      comprata: leggi("comprata"),
      venduta: leggi("venduta"),
      carica: leggi("carica"),
      scarica: leggi("scarica"),
    };
    const c = (v) => (v ?? 0) > SOGLIA_KWH;
    /* L'entita' da aprire nello storico di ogni cerchio: la misura del periodo
     * quando c'e', altrimenti il contatore totale da cui il periodo si ricava.
     * Rete e batteria hanno due versi: si apre quello che si legge per primo —
     * la prelevata e la caricata — come fanno i cerchi della sezione Energia. */
    const entStorico = (misura) => p[misura] || e.totale[misura] || null;
    const storico = {
      solare: entStorico("solare"),
      casa: entStorico("casa"),
      rete: entStorico("comprata"),
      batteria: entStorico("carica"),
    };
    return {
      periodo,
      unita: "kWh",
      soc,
      nodi: n,
      attesa,
      storico,
      linee: {
        soleCasa: c(n.solare) && c(n.casa),
        soleRete: c(n.solare) && c(n.venduta),
        soleBatteria: c(n.solare) && c(n.carica),
        reteCasa: c(n.comprata),
        batteriaCasa: c(n.scarica),
      },
      configurato: Object.values(p).some(Boolean) || Object.values(e.totale).some(Boolean),
    };
  }
  const solare = watt(states, e.solare);
  const casa = watt(states, e.casa);
  const rete = dueVersi(states, e.rete, e.reteGirata, e.prelievo, e.immissione);
  /* La batteria: positiva quando scarica, come la rete quando preleva. */
  const batt = dueVersi(states, e.batteria, e.batteriaGirata, e.scarica, e.carica);
  const n = {
    solare: solare === null ? null : Math.max(0, solare),
    casa: casa === null ? null : Math.max(0, casa),
    comprata: rete.noto ? rete.uno : null,
    venduta: rete.noto ? rete.altro : null,
    scarica: batt.noto ? batt.uno : null,
    carica: batt.noto ? batt.altro : null,
  };
  const c = (v, soglia = SOGLIA_W) => (v ?? 0) > soglia;
  /* Adesso: la potenza viva di quel cerchio. Rete e batteria col loro segno
   * (la misura unica), o la prima delle due misure — prelievo, scarica —
   * quando il verso lo danno due entita' separate. */
  const storico = {
    solare: e.solare || null,
    casa: e.casa || null,
    rete: e.rete || e.prelievo || null,
    batteria: e.batteria || e.scarica || e.carica || null,
  };
  return {
    periodo: "adesso",
    unita: "W",
    soc,
    nodi: n,
    attesa: false,
    storico,
    linee: {
      soleCasa: c(n.solare) && c(n.casa),
      soleRete: c(n.solare) && c(n.venduta, 50),
      soleBatteria: c(n.solare) && c(n.carica),
      reteCasa: c(n.comprata, 50),
      batteriaCasa: c(n.scarica),
    },
    configurato: Boolean(e.solare || e.casa || e.rete || e.prelievo || e.batteria || e.scarica),
  };
}

/** I periodi che hanno qualcosa da dire, nell'ordine delle linguette. */
export function periodiDellEnergia(config) {
  const e = energiaPulita(config?.energia || {});
  const fuori = [];
  if (e.solare || e.casa || e.rete || e.prelievo || e.batteria || e.scarica) fuori.push("adesso");
  /* Un contatore totale basta per tutti e due: il giorno e il mese li ricava
   * la plancia. */
  const totale = Object.values(e.totale).some(Boolean);
  if (totale || Object.values(e.giorno).some(Boolean)) fuori.push("giorno");
  if (totale || Object.values(e.mese).some(Boolean)) fuori.push("mese");
  return fuori;
}

/* ── i contatori totali ─────────────────────────────────────────────────
 *
 * «Non c'è la possibilità di inserire l'entità totale e da lì ricavare i dati
 * giornalieri e mensili.» Chi ha un inverter che dà solo il contatore che
 * cresce sempre — «energia prodotta, totale» — non aveva niente da scrivere
 * nelle misure di oggi e del mese. Qui il giorno e il mese si ricavano da
 * quel contatore: Home Assistant tiene, per ogni contatore, quanto è
 * cresciuto giorno per giorno (le statistiche del Recorder), e quello che è
 * cresciuto dall'ultima ora chiusa lo dice il contatore stesso, adesso.
 *
 * È puro: entra il config e l'adesso, esce la domanda; entra la risposta,
 * escono i kilowattora. */

const MISURE = Object.freeze(["solare", "casa", "comprata", "venduta", "carica", "scarica"]);

/** I contatori totali che servono davvero: quelli senza la misura del periodo. */
export function contatoriTotali(config) {
  const e = energiaPulita(config?.energia || config || {});
  const fuori = new Set();
  for (const misura of MISURE) {
    const id = e.totale[misura];
    if (id && (!e.giorno[misura] || !e.mese[misura])) fuori.add(id);
  }
  return [...fuori];
}

/** La domanda al Recorder: quanto e' cresciuto ogni contatore, giorno per giorno. */
export function domandaDeiTotali(config, adesso) {
  const ids = contatoriTotali(config);
  if (!ids.length) return null;
  /* `state` e' dove stava il contatore all'ultima ora chiusa: da li' ad
   * adesso lo dice lo stato di adesso. */
  return { ...domandaDeiConsumi(ids, adesso), types: ["change", "state"] };
}

/* Quanti kilowattora vale un'unita' del contatore. */
function kwhPerUnita(states, id) {
  const unita = clean(states?.[id]?.attributes?.unit_of_measurement).toLowerCase();
  return unita === "wh" ? 0.001 : unita === "mwh" ? 1000 : 1;
}

/* Dove stava il contatore all'ultima ora che il Recorder ha chiuso. */
function ultimoStato(risposta, id) {
  const elenco = Array.isArray(risposta?.[id]) ? risposta[id] : [];
  for (let i = elenco.length - 1; i >= 0; i -= 1) {
    const v = elenco[i]?.state;
    if (v === null || v === undefined || v === "") continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/**
 * I kilowattora di oggi e del mese, misura per misura, dai contatori totali.
 *
 * `{ giorno: { solare, casa, … }, mese: { … }, senzaStatistiche: [id, …] }`:
 * un numero dove il Recorder ha risposto, `null` dove quel contatore non ha
 * statistiche (gli manca `state_class`) — quelli tornano in
 * `senzaStatistiche`, e chi chiama li cerca nella storia.
 */
export function kwhDaiTotali(risposta, config, states = {}, adesso = Date.now()) {
  const e = energiaPulita(config?.energia || config || {});
  const fuori = { giorno: {}, mese: {}, senzaStatistiche: [] };
  for (const misura of MISURE) {
    const id = e.totale[misura];
    fuori.giorno[misura] = null;
    fuori.mese[misura] = null;
    if (!id) continue;
    const conto = consumiDallaRisposta(risposta, id, adesso);
    if (conto.oggi === null && conto.mese === null) {
      if (!fuori.senzaStatistiche.includes(id)) fuori.senzaStatistiche.push(id);
      continue;
    }
    /* Da quell'ora chiusa ad adesso: il contatore e' andato avanti. Se e'
     * tornato indietro e' stato azzerato o corretto, e li' non si aggiunge. */
    const prima = ultimoStato(risposta, id);
    const ora = numeroDi(states, id);
    const coda = prima !== null && ora !== null && ora >= prima ? ora - prima : 0;
    const k = kwhPerUnita(states, id);
    if (conto.oggi !== null) fuori.giorno[misura] = Math.max(0, conto.oggi + coda) * k;
    if (conto.mese !== null) fuori.mese[misura] = Math.max(0, conto.mese + coda) * k;
  }
  return fuori;
}

/** La domanda della storia per i contatori senza statistiche. */
export function domandaDellaStoriaDeiTotali(ids, periodo, adesso) {
  return domandaDellaStoria(ids, periodo === "mese" ? "month" : "day", adesso);
}

/**
 * Lo stesso conto dalla storia degli stati, per un contatore che il Recorder
 * registra ma di cui non compila le statistiche. Riempie `conti` (quello di
 * `kwhDaiTotali`) dove era rimasto `null`.
 *
 * Il giorno c'e' sempre; il mese solo se la storia arriva davvero al primo
 * del mese — il Recorder di solito tiene dieci giorni, e un mese contato da
 * meta' sarebbe un numero sbagliato scritto come giusto.
 */
export function aggiungiDallaStoria(conti, risposta, config, states, periodo, adesso) {
  const e = energiaPulita(config?.energia || config || {});
  const inizio = inizioDelPeriodo(periodo === "mese" ? "month" : "day", adesso).getTime();
  for (const misura of MISURE) {
    const id = e.totale[misura];
    if (!id || conti[periodo][misura] !== null) continue;
    const righe = righeDellaStoria(risposta, id);
    if (!righe.length) continue;
    /* Un minuto di margine: lo stato «all'inizio» Home Assistant lo timbra
     * con l'inizio stesso. */
    if (periodo === "mese" && righe[0].quando > inizio + 60_000) continue;
    const unita = clean(states?.[id]?.attributes?.unit_of_measurement) || "kWh";
    conti[periodo][misura] = kwhDallaStoriaDelContatore(risposta, id, unita);
  }
  return conti;
}

/** Il servizio che apre: un tasto si preme, una serratura si sblocca. */
export function servizioPerAprire(id) {
  const d = dominio(id);
  if (d === "button" || d === "input_button") return { domain: d, service: "press" };
  if (d === "lock") return { domain: d, service: "unlock" };
  if (d === "cover") return { domain: d, service: "open_cover" };
  if (d === "script" || d === "scene") return { domain: d, service: "turn_on" };
  if (d === "switch" || d === "input_boolean") return { domain: d, service: "turn_on" };
  return null;
}

/**
 * Il servizio che inserisce o disinserisce un modo su misura, coi suoi dati.
 *
 * Gli stessi della plancia principale (antifurto-su-misura.js): un select
 * sceglie la sua voce, una centrale si inserisce. Un interruttore acceso si
 * spegne, come prima: e' l'unico modo di disinserire un modo che e' solo un
 * interruttore.
 */
export function servizioDelModo(modo, acceso) {
  const id = entita(modo?.entita);
  const d = dominio(id);
  const data = { entity_id: id };
  if (d === "switch" || d === "input_boolean" || d === "light")
    return { domain: d, service: acceso ? "turn_off" : "turn_on", data };
  if (d === "button" || d === "input_button") return { domain: d, service: "press", data };
  if (d === "script" || d === "scene") return { domain: d, service: "turn_on", data };
  if (d === "automation") return { domain: d, service: "trigger", data };
  if (d === "select" || d === "input_select") {
    const opzione = clean(modo?.opzione);
    return opzione
      ? { domain: d, service: "select_option", data: { ...data, option: opzione } }
      : null;
  }
  if (d === "alarm_control_panel") return { domain: d, service: "alarm_arm_away", data };
  return null;
}

const MUTI_DELL_ANTIFURTO = new Set(["", "unavailable", "unknown", "none"]);

/* Se lo stato di un modo, da solo, dice «inserito»: col valore scritto quello,
 * senza la regola di Home Assistant. */
function dettoInserito(modo, states) {
  const v = clean(states?.[modo?.stato || modo?.entita]?.state).toLowerCase();
  if (MUTI_DELL_ANTIFURTO.has(v)) return false;
  const atteso = clean(modo?.valore).toLowerCase();
  if (atteso) return v === atteso;
  return v === "on" || v === "armed" || v.startsWith("armed_");
}

/**
 * Se un modo e' inserito adesso.
 *
 * Con `modi` (tutti quelli del riquadro) ne e' acceso uno solo, il primo che
 * dice di si': due modi che leggono la stessa centrale o lo stesso select non
 * si accendono insieme — e' la regola della plancia principale.
 */
export function modoInserito(modo, states = {}, modi = null) {
  if (!dettoInserito(modo, states)) return false;
  if (!Array.isArray(modi)) return true;
  const primo = modi.find((m) => dettoInserito(m, states));
  return !primo || primo === modo;
}

/* ── la stanza e i suoi tasti ───────────────────────────────────────────── */

/** Se un riquadro comanda un'entita' sua (e quindi la chiede nel Config). */
export const conEntita = (tipo) => tipo === "apri" || Boolean(DOMINI_DEI_RIQUADRI[tipo]);

/* I tasti al massimo che una stanza propone: sei, quanti ne stanno in due
 * righe su un pannello da sette o otto pollici. */
export const TASTI_DELLA_STANZA = 6;

const vociDelBlocco = (pagina, chiave) =>
  elenco(elenco(pagina?.blocchi).find((b) => b?.key === chiave)?.voci);

const entitaDellaVoce = (voce) =>
  entita(voce?.entity || voce?.entities?.[0] || voce?.entity_id || voce?.id);

/**
 * I riquadri che una stanza propone, da quello che ci sta dentro.
 *
 * `pagina` e' una pagina della sezione Stanze (vedi `roomOverviewModel`): i
 * blocchi con le voci. L'ordine e' quello con cui si entra in una stanza —
 * prima che aria fa, poi la luce, poi la finestra — e poi le prese e le
 * scene, fino a sei. Le scene sono quelle assegnate a mano alla stanza (il
 * blocco «altro»): una `scene.*` o uno `script.*` messi li'.
 */
export function riquadriDallaStanza(pagina, quanti = TASTI_DELLA_STANZA) {
  const proposti = [];
  const viste = new Set();
  const metti = (tipo, voce, quante = quanti) => {
    let messe = 0;
    for (const v of voce) {
      if (proposti.length >= quanti || messe >= quante) return;
      const id = entitaDellaVoce(v);
      if (!id || viste.has(id) || !DOMINI_DEI_RIQUADRI[tipo].includes(dominio(id))) continue;
      viste.add(id);
      /* Gli id sono fissi: i tasti proposti si ridisegnano a ogni stato, e
       * il tocco deve ritrovare il tasto che ha toccato. */
      proposti.push(
        nuovoRiquadro(tipo, {
          id: `p${proposti.length + 1}`,
          entita: id,
          nome: testo(v?.name || v?.nome, 30),
        }),
      );
      messe += 1;
    }
  };
  metti("clima", vociDelBlocco(pagina, "clima"), 1);
  metti("luce", vociDelBlocco(pagina, "luci"), 3);
  metti("tapparella", vociDelBlocco(pagina, "coperture"), 1);
  metti("presa", vociDelBlocco(pagina, "prese"), 1);
  metti("scena", vociDelBlocco(pagina, "altro"), 1);
  /* Avanza posto: altre luci, poi altre tapparelle e prese. */
  metti("luce", vociDelBlocco(pagina, "luci"));
  metti("tapparella", vociDelBlocco(pagina, "coperture"));
  metti("presa", vociDelBlocco(pagina, "prese"));
  return proposti;
}

/* ── il cielo della card del meteo ──────────────────────────────────────
 *
 * La card del meteo prende il colore del cielo che c'e': azzurro col sole,
 * grigio con le nuvole, blu notte dopo il tramonto. Qui c'e' solo il nome
 * del cielo; i colori li mette il foglio. */
const CIELI = Object.freeze({
  sunny: "sole",
  "clear-night": "notte",
  partlycloudy: "nuvole-sole",
  cloudy: "nuvole",
  windy: "nuvole-sole",
  "windy-variant": "nuvole",
  fog: "nebbia",
  rainy: "pioggia",
  pouring: "pioggia",
  hail: "pioggia",
  lightning: "temporale",
  "lightning-rainy": "temporale",
  snowy: "neve",
  "snowy-rainy": "neve",
  exceptional: "nuvole",
});

/**
 * Il cielo di una condizione di Home Assistant. `sole` e' lo stato di
 * `sun.sun` quando c'e': col sole sotto l'orizzonte il sereno e il poco
 * nuvoloso sono notte; la pioggia e la neve restano quello che sono.
 */
export function cieloDelMeteo(condizione, sole = "") {
  const cielo = CIELI[clean(condizione).toLowerCase()] || "sole";
  const notte = clean(sole).toLowerCase() === "below_horizon";
  return notte && (cielo === "sole" || cielo === "nuvole-sole") ? "notte" : cielo;
}

/**
 * Quante colonne fanno i riquadri su uno schermo largo.
 *
 * Quattro, come prima; ma sei riquadri in quattro colonne lasciano una riga
 * a meta', e su un pannello da sette o otto pollici i sei tasti stanno meglio
 * in due righe da tre. Lo stesso per tre, cinque e nove.
 */
export function colonneDeiRiquadri(quanti) {
  return [3, 5, 6, 9].includes(Number(quanti)) ? 3 : 4;
}

/**
 * Come stanno i riquadri sulla pagina, che non ha barre ne' sezioni: e' tutto
 * lo schermo, e i riquadri lo riempiono.
 *
 *   · `colonne`, `righe`: impilati su uno schermo largo (tre o quattro per riga);
 *   · `righeInDue`: le righe quando stanno in due colonne (schermo stretto);
 *   · `codaSola`: sul telefono, in due colonne, l'ultimo resterebbe solo con
 *     un buco di fianco: prende tutta la riga. Con `vivo` il riquadro
 *     dell'energia ha gia' una riga sua e non entra nel conto;
 *   · `accanto`: quante colonne quando i riquadri stanno di fianco al meteo
 *     (schermo largo e basso: tablet sdraiato, pannello a muro);
 *   · `primoLargo`: tre, cinque, sette riquadri lascerebbero un buco in
 *     fondo: il primo ne prende due e la griglia torna piena.
 */
export function grigliaDeiRiquadri(quanti, { vivo = false } = {}) {
  const n = Math.max(0, Math.floor(Number(quanti) || 0));
  const colonne = colonneDeiRiquadri(n);
  const accanto = n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 || n === 9 ? 3 : 4;
  return {
    colonne,
    righe: Math.max(1, Math.ceil(n / colonne)),
    righeInDue: Math.max(1, Math.ceil(n / 2)),
    codaSola: (n - (vivo && n > 0 ? 1 : 0)) % 2 === 1,
    accanto,
    primoLargo: n === 3 || n === 5 || n === 7,
  };
}

const acceso = (s) => {
  const v = clean(s?.state).toLowerCase();
  if (MUTI.has(v)) return null;
  return v === "on" || v === "open" || v === "opening" || v === "heat" || v === "cool";
};

/**
 * Lo stato di un riquadro che comanda qualcosa, in numeri e non in parole:
 * le parole le mette la sezione, nella sua lingua.
 */
export function statoDelRiquadro(r, states = {}) {
  const id = entita(r?.entita);
  const s = states?.[id];
  if (!id) return { configurato: false };
  if (!s || MUTI.has(clean(s.state).toLowerCase())) return { configurato: true, muto: true };
  const a = s.attributes || {};
  if (r.tipo === "luce" || r.tipo === "presa") {
    const su = acceso(s);
    const luminosita = Number(a.brightness);
    return {
      configurato: true,
      acceso: Boolean(su),
      percento:
        su && Number.isFinite(luminosita) && dominio(id) === "light"
          ? Math.max(1, Math.round((luminosita / 255) * 100))
          : null,
    };
  }
  if (r.tipo === "clima") {
    const c = climaDi(id, states);
    return { configurato: true, acceso: c.modo !== "off", ...c };
  }
  if (r.tipo === "tapparella") {
    const posizione = Number(a.current_position);
    return {
      configurato: true,
      acceso: false,
      aperta: clean(s.state) === "open" || clean(s.state) === "opening",
      inMoto: clean(s.state) === "opening" || clean(s.state) === "closing",
      posizione: Number.isFinite(posizione) ? Math.round(posizione) : null,
    };
  }
  return { configurato: true, acceso: false };
}

const finito = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
const numeroFinito = (v) => (Number.isFinite(finito(v)) ? finito(v) : null);

/** Il clima di un termostato: quanto fa, quanto si vuole, il passo e i limiti. */
export function climaDi(id, states = {}) {
  const s = states?.[entita(id)];
  const a = s?.attributes || {};
  const passo = numeroFinito(a.target_temp_step) || (a.temperature_unit === "°F" ? 1 : 0.5);
  return {
    attuale: numeroFinito(a.current_temperature),
    obiettivo: numeroFinito(a.temperature),
    minimo: numeroFinito(a.min_temp) ?? 7,
    massimo: numeroFinito(a.max_temp) ?? 35,
    passo,
    modo: clean(s?.state).toLowerCase(),
    modi: elenco(a.hvac_modes)
      .map((m) => clean(m).toLowerCase())
      .filter(Boolean),
    azione: clean(a.hvac_action).toLowerCase(),
    umidita: numeroFinito(a.current_humidity),
  };
}

/**
 * Il comando di un tocco sul riquadro: la luce e la presa si accendono o si
 * spengono, la scena parte. Il clima e la tapparella aprono la loro finestra
 * e non hanno un comando di un tocco solo: per loro `null`.
 */
export function servizioDelRiquadro(r) {
  const id = entita(r?.entita);
  const d = dominio(id);
  if (!id) return null;
  const data = { entity_id: id };
  if (r.tipo === "luce" || r.tipo === "presa") {
    if (d === "input_boolean") return { domain: d, service: "toggle", data };
    if (["light", "switch", "fan"].includes(d)) return { domain: d, service: "toggle", data };
    return null;
  }
  if (r.tipo === "scena") {
    if (d === "button" || d === "input_button") return { domain: d, service: "press", data };
    if (d === "automation") return { domain: d, service: "trigger", data };
    if (d === "scene" || d === "script") return { domain: d, service: "turn_on", data };
  }
  return null;
}

/* ── la luce che si regola ──────────────────────────────────────────────
 *
 * «Una lampada RGB sulla plancia a colpo d'occhio: si può inserire il
 * controllo del cambio colore e intensità?» Il tocco sul riquadro accende e
 * spegne come prima; una luce che si regola ha in piu' il suo segno, che
 * apre la finestra con l'intensita' e, se la luce li sa fare, i colori e i
 * bianchi. */

const MODI_A_COLORI = new Set(["hs", "rgb", "rgbw", "rgbww", "xy"]);

/** I colori pronti della finestra della luce. */
export const COLORI_DELLA_LUCE = Object.freeze([
  [255, 59, 48],
  [255, 149, 0],
  [255, 214, 10],
  [52, 199, 89],
  [0, 199, 190],
  [10, 132, 255],
  [94, 92, 230],
  [255, 55, 175],
]);

/** I bianchi pronti: caldo, neutro, freddo (in kelvin). */
export const BIANCHI_DELLA_LUCE = Object.freeze([2700, 4000, 6000]);

/**
 * Cosa sa fare la luce di un riquadro: l'intensita', i colori, i bianchi
 * (coi kelvin che regge). `null` se non e' una luce o non si regola (solo
 * accesa e spenta).
 */
export function regolazioniDellaLuce(id, states = {}) {
  const e = entita(id);
  if (dominio(e) !== "light") return null;
  const s = states?.[e];
  if (!s) return null;
  const a = s.attributes || {};
  const modi = elenco(a.supported_color_modes).map((m) => clean(m).toLowerCase());
  const luminosita = Number(a.brightness);
  const intensita = modi.length ? modi.some((m) => m !== "onoff") : Number.isFinite(luminosita);
  if (!intensita) return null;
  const minimo = numeroFinito(a.min_color_temp_kelvin);
  const massimo = numeroFinito(a.max_color_temp_kelvin);
  const su = clean(s.state).toLowerCase() === "on";
  const rgb = elenco(a.rgb_color).map(Number);
  return {
    acceso: su,
    percento:
      su && Number.isFinite(luminosita)
        ? Math.max(1, Math.round((luminosita / 255) * 100))
        : su
          ? 100
          : 0,
    colori: modi.some((m) => MODI_A_COLORI.has(m)),
    bianchi: modi.includes("color_temp"),
    minimoK: minimo ?? 2000,
    massimoK: massimo ?? 6500,
    rgb: su && rgb.length === 3 && rgb.every(Number.isFinite) ? rgb : null,
  };
}

const unByte = (v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0)));

/** Un colore «#rrggbb» in tre numeri; `null` se non lo e'. */
export function rgbDaEsadecimale(testo) {
  const m = /^#?([0-9a-f]{6})$/i.exec(clean(testo));
  if (!m) return null;
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Tre numeri in «#rrggbb», per il selettore del colore. */
export function esadecimaleDaRgb(rgb) {
  return `#${elenco(rgb)
    .slice(0, 3)
    .map((v) => unByte(v).toString(16).padStart(2, "0"))
    .join("")}`;
}

/**
 * Il comando della finestra della luce: `{ percento }` (1-100),
 * `{ rgb: [r, g, b] }`, `{ kelvin }` (stretto nei limiti della luce) o
 * `{ spegni: true }`. `null` se non c'e' niente da mandare.
 */
export function servizioDellaLuce(id, voluto = {}, states = {}) {
  const e = entita(id);
  if (dominio(e) !== "light") return null;
  const data = { entity_id: e };
  if (voluto.spegni) return { domain: "light", service: "turn_off", data };
  if (voluto.percento !== undefined) {
    const p = Math.round(Number(voluto.percento));
    if (!Number.isFinite(p)) return null;
    if (p <= 0) return { domain: "light", service: "turn_off", data };
    return {
      domain: "light",
      service: "turn_on",
      data: { ...data, brightness_pct: Math.min(100, p) },
    };
  }
  if (voluto.rgb) {
    const rgb = elenco(voluto.rgb).slice(0, 3).map(unByte);
    if (rgb.length !== 3) return null;
    return { domain: "light", service: "turn_on", data: { ...data, rgb_color: rgb } };
  }
  if (voluto.kelvin !== undefined) {
    const k = Number(voluto.kelvin);
    if (!Number.isFinite(k)) return null;
    const l = regolazioniDellaLuce(e, states);
    const kelvin = Math.round(l ? Math.min(l.massimoK, Math.max(l.minimoK, k)) : k);
    return { domain: "light", service: "turn_on", data: { ...data, color_temp_kelvin: kelvin } };
  }
  return null;
}

/**
 * La temperatura voluta un passo piu' su (`verso` = 1) o piu' giu' (-1),
 * dentro i limiti del termostato. Senza una temperatura voluta si parte da
 * quella che fa.
 */
export function servizioDelClima(id, states = {}, verso = 1) {
  const c = climaDi(id, states);
  const da = c.obiettivo ?? c.attuale;
  if (da === null || !entita(id)) return null;
  const grezza = da + Math.sign(verso) * c.passo;
  const tonda = Math.round(grezza / c.passo) * c.passo;
  const temperatura = Math.min(c.massimo, Math.max(c.minimo, Number(tonda.toFixed(2))));
  return {
    domain: "climate",
    service: "set_temperature",
    data: { entity_id: entita(id), temperature: temperatura },
    temperatura,
  };
}

/** Un modo del clima scelto: spento, caldo, freddo, automatico. */
export function servizioDelModoDelClima(id, modo) {
  const m = clean(modo).toLowerCase();
  if (!entita(id) || !/^[a-z_]{2,20}$/.test(m)) return null;
  return {
    domain: "climate",
    service: "set_hvac_mode",
    data: { entity_id: entita(id), hvac_mode: m },
  };
}

/** I tre tasti di una tapparella: su, ferma, giu'. */
export function servizioDellaTapparella(id, gesto) {
  const servizio = { su: "open_cover", ferma: "stop_cover", giu: "close_cover" }[gesto];
  if (!entita(id) || !servizio || dominio(id) !== "cover") return null;
  return { domain: "cover", service: servizio, data: { entity_id: entita(id) } };
}
