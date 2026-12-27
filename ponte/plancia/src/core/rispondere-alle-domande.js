/* Rispondere alle domande: la casa che parla con quello che sa.
 *
 * `core/capire-le-domande.js` dice cosa si vuole; `core/sapere-della-casa.js`
 * dice cosa la casa sa. Qui si scrive la risposta: corta, con i numeri e le
 * unita', in italiano vero — «In casa ci sono in media 21,4 °C: da 19,8 in
 * Camera a 22,6 in Soggiorno» — e con i tasti che servono subito dopo: «E
 * fuori?», «Spegnile tutte», «Mostrami il cancello».
 *
 * LE AZIONI SI CONFERMANO. Spegnere, accendere, aprire, chiudere: la casa dice
 * cosa farebbe e su cosa, e lo fa solo col tocco su «Sì» (o con un «sì»
 * scritto). Per l'antifurto, le serrature e il cancello la conferma e' sempre
 * esplicita, e se la centrale vuole il codice lo si chiede: la casa non apre e
 * non sblocca niente per un equivoco.
 *
 * LA LINGUA DELLA RISPOSTA e' quella della domanda: chi scrive in italiano
 * legge in italiano, chi scrive in inglese legge in inglese, qualunque sia la
 * lingua della plancia. Per questo qui le frasi si scrivono con `dire()` e non
 * passano dai cataloghi: non sono testi della plancia da tradurre, sono
 * risposte nella lingua in cui si e' chiesto. Una domanda in un'altra lingua
 * non si capisce qui, e va ad Assist — che parla la lingua della casa.
 *
 * LA MEMORIA della conversazione torna con ogni risposta: l'ultimo intento,
 * la stanza, le cose di cui si parlava, l'azione in attesa. «e in camera?»,
 * «e fuori?», «spegnila» si capiscono con quella.
 *
 * Puro: niente DOM, niente Home Assistant. Le azioni tornano come servizi da
 * chiamare; li chiama chi disegna, dopo il tocco.
 */

import { alarmCodeNeeded } from "./alarm-panel.js";
import {
  capisci,
  frase,
  linguaDellaDomanda,
  nomeNellaFrase,
  paroleDelNome,
  stessaStanza,
} from "./capire-le-domande.js";
import { contattiDellaCasa, eUnCancello } from "./sapere-della-casa.js";
import { passoDelClima } from "./scala-clima.js";

const pulito = (valore) => String(valore ?? "").trim();
const elenco = (valore) => (Array.isArray(valore) ? valore.filter(Boolean) : []);
const numero = (valore) => {
  if (valore === null || valore === undefined || valore === "" || typeof valore === "boolean")
    return null;
  const n = Number(valore);
  return Number.isFinite(n) ? n : null;
};

const MINUTO = 60_000;
const ORA = 60 * MINUTO;
const GIORNO = 24 * ORA;

/* ── le parole ───────────────────────────────────────────────────────────── */

/** La frase nella lingua della domanda. */
export function dire(lingua, it, en) {
  return lingua === "en" ? en : it;
}

const LOCALE = (l) => (l === "en" ? "en-GB" : "it-IT");

/** Un numero con la virgola (o il punto) di chi legge. */
export function cifra(valore, decimali, lingua) {
  const n = Number(valore);
  if (!Number.isFinite(n)) return "";
  try {
    return n.toLocaleString(LOCALE(lingua), {
      minimumFractionDigits: decimali,
      maximumFractionDigits: decimali,
    });
  } catch (_errore) {
    return n.toFixed(decimali);
  }
}

/* I gradi con un decimale, ma senza «,0» quando il numero e' tondo. */
function gradi(valore, lingua, unita = "°C") {
  const n = Number(valore);
  const tondo = Math.abs(n - Math.round(n)) < 0.05;
  const testo = cifra(n, tondo ? 0 : 1, lingua);
  return unita === "°" ? `${testo}°` : `${testo} ${unita}`;
}

/** «al 76%», «all'80%», «all'11%»: la preposizione davanti a un numero. */
export function alPercento(valore, lingua) {
  const n = Math.round(Number(valore));
  if (lingua === "en") return `${n}%`;
  const s = String(n);
  const vocale = s.startsWith("8") || s === "11" || s === "1" || /^11\d{3}$/.test(s);
  return `${vocale ? "all'" : "al "}${n}%`;
}

/** Una potenza: «850 W», «1,2 kW». */
export function potenza(watt, lingua) {
  const w = Math.abs(Number(watt));
  if (!Number.isFinite(w)) return "";
  if (w < 1000) return `${cifra(Math.round(w), 0, lingua)} W`;
  return `${cifra(w / 1000, 1, lingua)} kW`;
}

/** Un tempo, corto: «25 min», «2 h 10 min», «3 giorni». */
export function durata(ms, lingua) {
  const minuti = Math.max(1, Math.round(Number(ms) / MINUTO) || 1);
  if (minuti < 60) return `${minuti} min`;
  if (minuti < 48 * 60) {
    const ore = Math.floor(minuti / 60);
    const resto = minuti % 60;
    if (ore >= 6 || !resto) return `${Math.round(minuti / 60)} h`;
    return `${ore} h ${resto} min`;
  }
  const giorni = Math.round(minuti / (24 * 60));
  return `${giorni} ${dire(lingua, "giorni", "days")}`;
}

/** L'ora di un istante, «08:05». */
export function oraDi(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const GIORNI = {
  it: ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

function inizioDelGiorno(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/* Quanti giorni fra oggi e quel giorno: 0 oggi, 1 domani, -1 ieri. */
function giorniDa(adesso, ms) {
  return Math.round((inizioDelGiorno(ms) - inizioDelGiorno(adesso)) / GIORNO);
}

/** Il giorno detto come lo si dice: «oggi», «domani», «giovedì». */
export function giornoDetto(adesso, ms, lingua) {
  const g = giorniDa(adesso, ms);
  if (g === 0) return dire(lingua, "oggi", "today");
  if (g === 1) return dire(lingua, "domani", "tomorrow");
  if (g === 2) return dire(lingua, "dopodomani", "the day after tomorrow");
  if (g === -1) return dire(lingua, "ieri", "yesterday");
  return GIORNI[lingua === "en" ? "en" : "it"][new Date(ms).getDay()];
}

/* Il primo carattere maiuscolo: le frasi cominciano cosi'. */
const maiuscola = (testo) => (testo ? testo[0].toUpperCase() + testo.slice(1) : testo);

/** «A», «A e B», «A, B e C», «A, B, C e altre 2». */
export function elencoNomi(nomi, lingua, quanti = 4) {
  const voci = elenco(nomi).map(pulito).filter(Boolean);
  const e = dire(lingua, " e ", " and ");
  if (voci.length <= quanti) {
    if (voci.length <= 1) return voci.join("");
    return `${voci.slice(0, -1).join(", ")}${e}${voci[voci.length - 1]}`;
  }
  const altre = voci.length - (quanti - 1);
  return `${voci.slice(0, quanti - 1).join(", ")}${e}${dire(lingua, `altre ${altre}`, `${altre} more`)}`;
}

/* «in Cucina»: la stanza con la sua preposizione. */
const inStanza = (stanza, lingua) => (stanza ? dire(lingua, `in ${stanza}`, `in ${stanza}`) : "");

/* Le condizioni del meteo di Home Assistant, a parole. */
const CONDIZIONI = {
  "clear-night": ["sereno", "clear"],
  cloudy: ["nuvoloso", "cloudy"],
  exceptional: ["condizioni eccezionali", "exceptional conditions"],
  fog: ["nebbia", "fog"],
  hail: ["grandine", "hail"],
  lightning: ["temporale", "thunderstorms"],
  "lightning-rainy": ["temporale con pioggia", "thunderstorms and rain"],
  partlycloudy: ["poco nuvoloso", "partly cloudy"],
  pouring: ["pioggia forte", "heavy rain"],
  rainy: ["pioggia", "rain"],
  snowy: ["neve", "snow"],
  "snowy-rainy": ["pioggia e neve", "sleet"],
  sunny: ["sereno", "sunny"],
  windy: ["vento", "windy"],
  "windy-variant": ["vento e nuvole", "windy and cloudy"],
};
const PIOGGIA = new Set([
  "rainy",
  "pouring",
  "lightning-rainy",
  "snowy-rainy",
  "hail",
  "lightning",
]);

export function condizioneDetta(condizione, lingua) {
  const voce = CONDIZIONI[pulito(condizione)];
  return voce ? dire(lingua, voce[0], voce[1]) : pulito(condizione).replace(/[-_]/g, " ");
}

/* ── i tasti sotto la risposta ───────────────────────────────────────────── */

/** Un tasto che fa un'altra domanda. */
const chiedi = (etichetta, testo) => ({ tipo: "chiedi", etichetta, testo: testo || etichetta });
/** Un tasto che fa una cosa: e' la conferma.
 *
 * In [piu] quello che succede dopo il tocco: `poi`, i tasti da mettere sotto
 * «Fatto» (la luce appena accesa si regola, la musica in pausa riparte), o
 * `resta: true`, gli stessi tasti restano li' (il volume, i livelli di una
 * luce: si toccano piu' volte di fila). */
const fai = (etichetta, servizi, fatto, pericolo = false, piu = {}) => ({
  tipo: "fai",
  etichetta,
  servizi,
  fatto,
  pericolo,
  ...piu,
});
const annulla = (lingua) => ({ tipo: "annulla", etichetta: dire(lingua, "Annulla", "Cancel") });
const telecamera = (etichetta, entity) => ({ tipo: "telecamera", etichetta, entity });

/* I servizi raccolti per dominio, servizio e dati uguali: dieci luci da
 * spegnere sono una chiamata sola. */
function servizi(voci) {
  const gruppi = new Map();
  for (const v of voci) {
    if (!v) continue;
    const { entity, ...dati } = v.dati || {};
    const chiave = `${v.dominio}.${v.servizio}:${JSON.stringify(dati)}`;
    if (!gruppi.has(chiave))
      gruppi.set(chiave, { dominio: v.dominio, servizio: v.servizio, dati, entita: [] });
    gruppi.get(chiave).entita.push(entity);
  }
  return [...gruppi.values()].map((g) => ({
    dominio: g.dominio,
    servizio: g.servizio,
    dati: { entity_id: g.entita.length === 1 ? g.entita[0] : g.entita, ...g.dati },
  }));
}

/* ── le domande di esempio ───────────────────────────────────────────────── */

/**
 * Le domande da suggerire, scelte su quello che questa casa sa: chi non ha
 * telecamere non si sente proporre «mostrami il cancello».
 */
export function esempi(sapere = {}, lingua = "it", quanti = 6) {
  const fuori = [];
  const l = lingua;
  const luci = luciDellaCasa(sapere);
  const stanzaConLuci = luci.find((e) => e.area)?.area;
  if (elenco(sapere.dentro).length)
    fuori.push(dire(l, "Che temperatura c'è in casa?", "What's the temperature inside?"));
  if (elenco(sapere.persone).length)
    fuori.push(dire(l, "C'è qualcuno in casa?", "Is anyone home?"));
  if (luci.length) fuori.push(dire(l, "Quante luci sono accese?", "How many lights are on?"));
  if (sapere.fuori?.meteo || elenco(sapere.previsioni?.giorni).length)
    fuori.push(dire(l, "Com'è il tempo domani?", "What's the weather tomorrow?"));
  if (contattiDellaCasa(sapere).length)
    fuori.push(dire(l, "Ci sono finestre aperte?", "Are any windows open?"));
  const e = sapere.energia || {};
  if (e.casa !== null && e.casa !== undefined)
    fuori.push(dire(l, "Quanto consuma la casa?", "How much power is the house using?"));
  else if (e.solare !== null && e.solare !== undefined)
    fuori.push(dire(l, "Quanto produce il fotovoltaico?", "How much is the solar producing?"));
  const cam = elenco(sapere.telecamere)[0];
  if (cam) fuori.push(dire(l, `Mostrami ${cam.nome}`, `Show me ${cam.nome}`));
  if (stanzaConLuci)
    fuori.push(
      dire(l, `Spegni le luci in ${stanzaConLuci}`, `Turn off the lights in ${stanzaConLuci}`),
    );
  if (sapere.antifurto) fuori.push(dire(l, "L'antifurto è inserito?", "Is the alarm armed?"));
  if (elenco(sapere.eventi).length)
    fuori.push(dire(l, "Che impegni ho oggi?", "What's on my calendar today?"));
  if (!fuori.length)
    fuori.push(
      dire(l, "Che tempo fa?", "What's the weather like?"),
      dire(l, "Ci sono aggiornamenti?", "Are there any updates?"),
    );
  return fuori.slice(0, quanti);
}

/**
 * La risposta di chi non ha capito: gentile, e con le domande che si possono
 * fare. La usa anche chi ha chiesto ad Assist e ha avuto un «non conosco
 * nessuna area chiamata…».
 */
export function nonHoCapito(sapere = {}, lingua = "it", { senzaRisposta = false } = {}) {
  return {
    capita: true,
    intento: "non_capito",
    lingua,
    testo: senzaRisposta
      ? dire(
          lingua,
          "Questa non la so, e Home Assistant adesso non risponde. Sulla casa posso dirti molto, prova così:",
          "I don't know that one, and Home Assistant isn't answering right now. I can tell you a lot about the house, try:",
        )
      : dire(
          lingua,
          "Non ho capito bene. Posso dirti la temperatura, chi c'è in casa, le luci accese, il meteo, l'energia… e accendere o spegnere le cose. Prova così:",
          "I didn't quite get that. I can tell you the temperature, who's home, which lights are on, the weather, energy… and turn things on or off. Try:",
        ),
    chips: esempi(sapere, lingua, 4).map((e) => chiedi(e)),
  };
}

/** Cosa dice la casa quando si tocca «Annulla». */
export function rispostaAllAnnullo(lingua = "it") {
  return dire(lingua, "Va bene, lascio stare.", "Okay, never mind.");
}

/* Le risposte di Assist che non rispondono: «Mi dispiace, non conosco nessuna
 * area chiamata è presente in casa», «Sorry, I couldn't understand that». */
const RISPOSTE_VUOTE =
  /(non conosco nessun|non ho capito|non so come|non sono riuscit|non riesco a|non e stato possibile|non capisco|mi dispiace, non|scusa, non|sorry, i (?:couldn'?t|could not|didn'?t|am not|don'?t)|i don'?t (?:know|understand)|no (?:area|device|entity|floor) (?:called|named)|not aware of any|unexpected error|errore imprevisto|non ho trovato|nessun dispositivo|no devices? (?:found|called))/i;

/** Una risposta di Assist che e' in realta' un «non ho capito». */
export function rispostaCheNonRisponde(risposta) {
  if (!risposta) return true;
  if (risposta.errore) return true;
  const testo = pulito(risposta.testo).normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (!testo) return false;
  return RISPOSTE_VUOTE.test(testo);
}

/* ── chi c'e' ────────────────────────────────────────────────────────────── */

function dovePersona(p, l, adesso) {
  const da =
    p.daQuando === null
      ? ""
      : dire(l, ` da ${durata(p.daQuando, l)}`, ` for ${durata(p.daQuando, l)}`);
  if (!p.noto) return dire(l, `Non so dove sia ${p.nome}.`, `I don't know where ${p.nome} is.`);
  if (p.inCasa) return dire(l, `${p.nome} è in casa${da}.`, `${p.nome} is home${da}.`);
  if (p.zona)
    return dire(l, `${p.nome} è in zona ${p.zona}${da}.`, `${p.nome} is at ${p.zona}${da}.`);
  return dire(l, `${p.nome} è fuori casa${da}.`, `${p.nome} is away${da}.`);
}

function quandoPersona(p, l, adesso) {
  if (!p.noto || p.daQuando === null)
    return dire(
      l,
      `Non so da quando ${p.nome} è dov'è.`,
      `I don't know since when ${p.nome} is there.`,
    );
  const il = adesso - p.daQuando;
  const giorno = giorniDa(adesso, il);
  const quando =
    giorno === 0
      ? dire(l, `dalle ${oraDi(il)}`, `since ${oraDi(il)}`)
      : dire(
          l,
          `da ${giornoDetto(adesso, il, l)} alle ${oraDi(il)}`,
          `since ${giornoDetto(adesso, il, l)} at ${oraDi(il)}`,
        );
  const fa = dire(l, `${durata(p.daQuando, l)} fa`, `${durata(p.daQuando, l)} ago`);
  if (p.inCasa)
    return dire(
      l,
      `${p.nome} è in casa ${quando} (${fa}).`,
      `${p.nome} has been home ${quando} (${fa}).`,
    );
  const dove = p.zona ? dire(l, ` (zona ${p.zona})`, ` (at ${p.zona})`) : "";
  return dire(
    l,
    `${p.nome} è fuori casa ${quando}${dove}, ${fa}.`,
    `${p.nome} has been away ${quando}${dove}, ${fa}.`,
  );
}

/* ── le risposte, intento per intento ────────────────────────────────────── */

const RISPOSTE = {};

RISPOSTE.saluto = (c, s) => {
  const l = c.lingua;
  const grazie =
    /\b(grazie|thanks|thank|thx|perfetto|ottimo|bravo|brava|great|nice|ok|okay|bene)\b/.test(
      c.testo,
    );
  return {
    testo: grazie
      ? dire(
          l,
          "Figurati! Se ti serve altro, chiedi pure.",
          "You're welcome! Ask me anything else.",
        )
      : dire(
          l,
          "Ciao! Cosa vuoi sapere della casa?",
          "Hi! What would you like to know about the house?",
        ),
    chips: esempi(s, l, 3).map((e) => chiedi(e)),
  };
};

RISPOSTE.aiuto = (c, s) => ({
  testo: dire(
    c.lingua,
    "Posso dirti la temperatura in casa e fuori, il meteo, chi c'è, le luci accese, le finestre aperte, l'antifurto, l'energia, le macchine, l'auto, l'agenda e i rifiuti. E posso accendere, spegnere, aprire e chiudere, regolare le luci (quanto forte, il colore), il volume e la musica, attivare scene, script e automazioni, far partire il robot — sempre chiedendoti prima conferma. Prova:",
    "I can tell you the temperature inside and outside, the weather, who's home, which lights are on, open windows, the alarm, energy, appliances, the car, your calendar and waste collection. And I can turn things on and off, open and close, dim and colour the lights, change the volume and the music, run scenes, scripts and automations, start the robot — always asking you first. Try:",
  ),
  chips: [...esempi(s, c.lingua, 4).map((e) => chiedi(e)), ...comandiDaProvare(s, c.lingua)].slice(
    0,
    8,
  ),
});

/* I comandi da provare, fra quelli che questa casa sa fare: una luce che si
 * regola, una scena, la musica, il robot. */
function comandiDaProvare(s, l) {
  const fuori = [chiedi(dire(l, "Com'è la casa?", "How's the house?"))];
  const regolabile = luciDellaCasa(s).find((e) => e.comandabile && e.area && siRegola(e));
  if (regolabile)
    fuori.push(
      chiedi(
        dire(l, `Luci al 50% in ${regolabile.area}`, `Lights at 50% in ${regolabile.area}`),
        dire(
          l,
          `metti le luci al 50% in ${regolabile.area}`,
          `set the lights to 50% in ${regolabile.area}`,
        ),
      ),
    );
  if (daAvviare(s, "scene").length)
    fuori.push(chiedi(dire(l, "Attiva una scena", "Activate a scene")));
  if (elenco(s.entita).some((e) => e.dominio === "media_player" && e.comandabile))
    fuori.push(chiedi(dire(l, "Alza il volume", "Turn the volume up")));
  if (daAvviare(s, "vacuum").length)
    fuori.push(chiedi(dire(l, "Avvia il robot", "Start the robot")));
  fuori.push(chiedi(dire(l, "Buonanotte", "Good night")));
  return fuori;
}

RISPOSTE.conferma = (c, s, m) => {
  const attesa = m.inAttesa;
  if (!attesa?.servizi?.length) return null;
  if (attesa.codice)
    return {
      testo: dire(
        c.lingua,
        "Prima mi serve il codice: scrivilo qui sotto.",
        "I need the code first: type it below.",
      ),
      inAttesa: attesa,
      codice: true,
      chips: [annulla(c.lingua)],
    };
  /* Il «sì» scritto vale il tasto: dopo, gli stessi tasti che avrebbe
   * lasciato lui. */
  return {
    testo: attesa.fatto,
    esegui: attesa.servizi,
    inAttesa: null,
    chips: elenco(attesa.poi),
  };
};

RISPOSTE.annulla = (c) => ({ testo: rispostaAllAnnullo(c.lingua), inAttesa: null });

RISPOSTE.codice = (c, s, m) => {
  const attesa = m.inAttesa;
  if (!attesa?.codice) return null;
  return {
    testo: attesa.fatto,
    esegui: attesa.servizi.map((v) => ({ ...v, dati: { ...v.dati, code: c.codice } })),
    inAttesa: null,
    nascondiDomanda: true,
  };
};

/* La temperatura detta con una parola su come si sta, se la si e' chiesta
 * cosi': «fa caldo in sala?». */
function come(t, l) {
  if (t < 18) return dire(l, "fa freschino", "it's chilly");
  if (t > 25.5) return dire(l, "fa caldo", "it's warm");
  return dire(l, "si sta bene", "it's comfortable");
}

function rigaDellaStanza(s, stanza) {
  return elenco(s.dentro).find((r) => stessaStanza(r.stanza, stanza)) || null;
}

/* Il termostato della stanza, quando un termometro non c'e'. */
function termostatoDellaStanza(s, stanza) {
  const clima = elenco(s.entita).find(
    (e) =>
      e.dominio === "climate" &&
      stessaStanza(e.area, stanza) &&
      numero(e.attributi?.current_temperature) !== null,
  );
  return clima
    ? {
        stanza,
        temperatura: numero(clima.attributi.current_temperature),
        umidita: numero(clima.attributi.current_humidity),
      }
    : null;
}

RISPOSTE.temperatura_dentro = (c, s) => {
  const l = c.lingua;
  const u = s.unitaTemperatura || "°C";
  const tutte = elenco(s.dentro).filter((r) => r.temperatura !== null);
  /* La casa sono le stanze di casa: il balcone segnato «All'aperto» (#251)
   * risponde se lo si chiede per nome, ma non entra nella media. */
  const righe = tutte.filter((r) => r.fuori !== true);
  const chiesto = /\b(caldo|calda|freddo|fredda|fresco|fresca|hot|cold|warm|chilly)\b/.test(
    c.testo,
  );
  const fuoriChip =
    s.fuori?.temperatura !== null && s.fuori?.temperatura !== undefined
      ? [chiedi(dire(l, "E fuori?", "And outside?"))]
      : [];
  if (c.stanza) {
    const riga = rigaDellaStanza(s, c.stanza) || termostatoDellaStanza(s, c.stanza);
    if (!riga || riga.temperatura === null) {
      const altre = tutte.slice(0, 4);
      return {
        testo: altre.length
          ? dire(
              l,
              `In ${c.stanza} non ho un termometro. Lo so per ${elencoNomi(
                altre.map((r) => r.stanza),
                l,
              )}.`,
              `I don't have a thermometer in ${c.stanza}. I do for ${elencoNomi(
                altre.map((r) => r.stanza),
                l,
              )}.`,
            )
          : dire(
              l,
              `In ${c.stanza} non ho un termometro.`,
              `I don't have a thermometer in ${c.stanza}.`,
            ),
        chips: altre.map((r) =>
          chiedi(
            `${r.stanza} ${gradi(r.temperatura, l, "°")}`,
            dire(l, `che temperatura c'è in ${r.stanza}`, `temperature in ${r.stanza}`),
          ),
        ),
      };
    }
    const umido =
      riga.umidita !== null && riga.umidita !== undefined
        ? dire(
            l,
            `, umidità ${Math.round(riga.umidita)}%`,
            `, humidity ${Math.round(riga.umidita)}%`,
          )
        : "";
    const giudizio = chiesto ? `: ${come(riga.temperatura, l)}` : "";
    return {
      testo: dire(
        l,
        `In ${riga.stanza} ci sono ${gradi(riga.temperatura, l, u)}${umido}${giudizio}.`,
        `It's ${gradi(riga.temperatura, l, u)} in ${riga.stanza}${umido}${giudizio}.`,
      ),
      chips: [
        ...fuoriChip,
        ...righe
          .filter((r) => !stessaStanza(r.stanza, riga.stanza))
          .slice(0, 2)
          .map((r) =>
            chiedi(
              dire(l, `E in ${r.stanza}?`, `And ${r.stanza}?`),
              dire(l, `e in ${r.stanza}`, `and in ${r.stanza}`),
            ),
          ),
      ],
      stanza: riga.stanza,
    };
  }
  if (!righe.length)
    return {
      testo: dire(
        l,
        "Non trovo termometri in casa: scegline uno per ogni stanza nella pagina delle Stanze e te lo dico.",
        "I can't find any indoor thermometers: pick one per room on the Rooms page and I'll tell you.",
      ),
      chips: fuoriChip,
    };
  const valori = righe.map((r) => r.temperatura);
  const mediaT = valori.reduce((a, b) => a + b, 0) / valori.length;
  const umidi = righe.map((r) => r.umidita).filter((v) => v !== null && v !== undefined);
  const umido = umidi.length
    ? dire(
        l,
        ` Umidità ${Math.round(umidi.reduce((a, b) => a + b, 0) / umidi.length)}%.`,
        ` Humidity ${Math.round(umidi.reduce((a, b) => a + b, 0) / umidi.length)}%.`,
      )
    : "";
  const giudizio = chiesto
    ? dire(l, ` In generale ${come(mediaT, l)}.`, ` Overall ${come(mediaT, l)}.`)
    : "";
  let testo;
  if (righe.length === 1)
    testo = dire(
      l,
      `In casa ci sono ${gradi(mediaT, l, u)} (${righe[0].stanza}).`,
      `It's ${gradi(mediaT, l, u)} inside (${righe[0].stanza}).`,
    );
  else {
    const fredda = righe.reduce((a, b) => (b.temperatura < a.temperatura ? b : a));
    const calda = righe.reduce((a, b) => (b.temperatura > a.temperatura ? b : a));
    testo =
      Math.abs(calda.temperatura - fredda.temperatura) < 0.3
        ? dire(
            l,
            `In casa ci sono ${gradi(mediaT, l, u)}, uguali in tutte le ${righe.length} stanze.`,
            `It's ${gradi(mediaT, l, u)} inside, the same in all ${righe.length} rooms.`,
          )
        : dire(
            l,
            `In casa ci sono in media ${gradi(mediaT, l, u)}: da ${gradi(fredda.temperatura, l, "°")} in ${fredda.stanza} a ${gradi(calda.temperatura, l, "°")} in ${calda.stanza}.`,
            `It's ${gradi(mediaT, l, u)} on average inside: from ${gradi(fredda.temperatura, l, "°")} in ${fredda.stanza} to ${gradi(calda.temperatura, l, "°")} in ${calda.stanza}.`,
          );
  }
  return {
    testo: `${testo}${umido}${giudizio}`,
    chips: [
      ...fuoriChip,
      ...righe
        .slice(0, 3)
        .map((r) =>
          chiedi(
            `${r.stanza} ${gradi(r.temperatura, l, "°")}`,
            dire(l, `che temperatura c'è in ${r.stanza}`, `temperature in ${r.stanza}`),
          ),
        ),
    ],
  };
};

RISPOSTE.umidita = (c, s) => {
  const l = c.lingua;
  if (c.fuori) {
    const u = s.fuori?.umidita;
    if (u === null || u === undefined)
      return { testo: dire(l, "Non so l'umidità di fuori.", "I don't know the outdoor humidity.") };
    return {
      testo: dire(
        l,
        `Fuori l'umidità è ${alPercento(u, l)}.`,
        `Outdoor humidity is ${Math.round(u)}%.`,
      ),
    };
  }
  const tutte = elenco(s.dentro).filter((r) => r.umidita !== null && r.umidita !== undefined);
  /* Come per la temperatura: il balcone «All'aperto» (#251) si legge per
   * nome, ma la media della casa e la stanza piu' umida sono di casa. */
  const righe = tutte.filter((r) => r.fuori !== true);
  if (c.stanza) {
    const riga = tutte.find((r) => stessaStanza(r.stanza, c.stanza));
    if (!riga)
      return {
        testo: dire(
          l,
          `In ${c.stanza} non ho un sensore di umidità.`,
          `I don't have a humidity sensor in ${c.stanza}.`,
        ),
      };
    /* Fuori l'aria non si cambia: sul balcone il numero e basta. */
    const nota =
      riga.fuori === true
        ? ""
        : riga.umidita >= 65
          ? dire(l, ": è alta, arieggia un po'", ": that's high, let some air in")
          : riga.umidita <= 35
            ? dire(l, ": è secca", ": that's dry")
            : "";
    return {
      testo: dire(
        l,
        `In ${riga.stanza} l'umidità è ${alPercento(riga.umidita, l)}${nota}.`,
        `Humidity in ${riga.stanza} is ${Math.round(riga.umidita)}%${nota}.`,
      ),
    };
  }
  if (!righe.length)
    return {
      testo: dire(
        l,
        "Non ho sensori di umidità in casa.",
        "I don't have any indoor humidity sensors.",
      ),
    };
  const media = Math.round(righe.reduce((a, r) => a + r.umidita, 0) / righe.length);
  const alta = righe.reduce((a, b) => (b.umidita > a.umidita ? b : a));
  return {
    testo: dire(
      l,
      `In casa l'umidità media è ${alPercento(media, l)}${righe.length > 1 ? `; la più alta è in ${alta.stanza} (${Math.round(alta.umidita)}%)` : ""}.`,
      `Average indoor humidity is ${media}%${righe.length > 1 ? `; highest in ${alta.stanza} (${Math.round(alta.umidita)}%)` : ""}.`,
    ),
  };
};

/* La previsione di quel giorno: quella con la data giusta, o la n-esima. */
function previsioneDel(s, giorno) {
  const giorni = elenco(s.previsioni?.giorni);
  const adesso = s.adesso;
  const perData = giorni.find((g) => {
    const quando = Date.parse(g?.datetime || "");
    return Number.isFinite(quando) && giorniDa(adesso, quando) === giorno;
  });
  if (perData) return perData;
  /* Una previsione senza date: la prima e' oggi. */
  if (giorni.length && !giorni.some((g) => Number.isFinite(Date.parse(g?.datetime || ""))))
    return giorni[giorno] || null;
  return null;
}

function rigaDellaPrevisione(p, l, u = "°") {
  const max = numero(p.temperature);
  const min = numero(p.templow);
  const pioggia = numero(p.precipitation_probability);
  const pezzi = [condizioneDetta(p.condition, l)];
  if (max !== null && min !== null)
    pezzi.push(
      dire(
        l,
        `tra ${gradi(min, l, u)} e ${gradi(max, l, u)}`,
        `between ${gradi(min, l, u)} and ${gradi(max, l, u)}`,
      ),
    );
  else if (max !== null)
    pezzi.push(dire(l, `massima ${gradi(max, l, u)}`, `high of ${gradi(max, l, u)}`));
  if (pioggia !== null && pioggia >= 20)
    pezzi.push(
      /* «pioggia, pioggia all'80%» si dice una volta sola. */
      PIOGGIA.has(pulito(p.condition))
        ? dire(l, `probabilità ${Math.round(pioggia)}%`, `${Math.round(pioggia)}% chance`)
        : dire(l, `pioggia ${alPercento(pioggia, l)}`, `${Math.round(pioggia)}% chance of rain`),
    );
  return pezzi.filter(Boolean).join(", ");
}

RISPOSTE.temperatura_fuori = (c, s) => {
  const l = c.lingua;
  const f = s.fuori || {};
  const oggi = previsioneDel(s, 0);
  if (f.temperatura === null || f.temperatura === undefined) {
    if (oggi) return RISPOSTE.meteo({ ...c, quando: { ...c.quando, giorno: 0 } }, s);
    return {
      testo: dire(
        l,
        "Non ho un termometro esterno né un meteo da leggere.",
        "I have no outdoor thermometer or weather to read.",
      ),
    };
  }
  const cielo = f.condizione ? `, ${condizioneDetta(f.condizione, l)}` : "";
  const giornata =
    oggi && numero(oggi.temperature) !== null
      ? dire(
          l,
          ` Oggi ${numero(oggi.templow) !== null ? `tra ${gradi(oggi.templow, l, "°")} e ` : "massima "}${gradi(oggi.temperature, l, "°")}.`,
          ` Today ${numero(oggi.templow) !== null ? `between ${gradi(oggi.templow, l, "°")} and ` : "high of "}${gradi(oggi.temperature, l, "°")}.`,
        )
      : "";
  return {
    testo: dire(
      l,
      `Fuori ci sono ${gradi(f.temperatura, l, s.unitaTemperatura || "°C")}${cielo}.${giornata}`,
      `It's ${gradi(f.temperatura, l, s.unitaTemperatura || "°C")} outside${cielo}.${giornata}`,
    ),
    chips: [
      chiedi(
        dire(l, "E domani?", "And tomorrow?"),
        dire(l, "com'è il tempo domani", "weather tomorrow"),
      ),
      ...(elenco(s.dentro).length
        ? [
            chiedi(
              dire(l, "In casa?", "Inside?"),
              dire(l, "che temperatura c'è in casa", "temperature inside"),
            ),
          ]
        : []),
    ],
  };
};

RISPOSTE.meteo = (c, s) => {
  const l = c.lingua;
  const f = s.fuori || {};
  const pioggiaChiesta = /\b(piov\w*|pioggia|ombrello|rain\w*|umbrella)\b/.test(c.testo);
  const nevChiesta = /\b(nev\w*|snow\w*)\b/.test(c.testo);
  const giorno = c.quando?.giorno ?? 0;
  if (c.quando?.settimana) {
    const prossimi = elenco(s.previsioni?.giorni)
      .filter((g) => {
        const q = Date.parse(g?.datetime || "");
        return !Number.isFinite(q) || giorniDa(s.adesso, q) >= 0;
      })
      .slice(0, 5);
    if (!prossimi.length)
      return {
        testo: dire(
          l,
          "Non ho le previsioni dei prossimi giorni.",
          "I don't have the forecast for the next days.",
        ),
      };
    const righe = prossimi.map((g, i) => {
      const q = Date.parse(g?.datetime || "");
      const nome = maiuscola(Number.isFinite(q) ? giornoDetto(s.adesso, q, l) : String(i));
      return `${nome}: ${rigaDellaPrevisione(g, l)}`;
    });
    return { testo: `${righe.join(". ")}.` };
  }
  const adessoSi =
    (c.quando?.adesso || c.quando?.giorno === null || c.quando?.giorno === undefined) &&
    giorno === 0;
  const p = previsioneDel(s, giorno);
  const quale = maiuscola(giornoDetto(s.adesso, s.adesso + giorno * GIORNO, l));
  if (!p && !(adessoSi && f.condizione))
    return {
      testo: f.meteo
        ? dire(
            l,
            `Non ho ancora le previsioni per ${giornoDetto(s.adesso, s.adesso + giorno * GIORNO, l)}.`,
            `I don't have the forecast for ${giornoDetto(s.adesso, s.adesso + giorno * GIORNO, l)} yet.`,
          )
        : dire(l, "Non ho un meteo configurato.", "There's no weather configured."),
    };
  const piove = p
    ? PIOGGIA.has(pulito(p.condition)) || (numero(p.precipitation_probability) ?? 0) >= 50
    : PIOGGIA.has(f.condizione);
  const chips = [];
  if (giorno === 0)
    chips.push(chiedi(dire(l, "E domani?", "And tomorrow?"), dire(l, "e domani", "and tomorrow")));
  else if (giorno === 1)
    chips.push(
      chiedi(
        dire(l, "E dopodomani?", "And the day after?"),
        dire(l, "e dopodomani", "and the day after tomorrow"),
      ),
    );
  chips.push(
    chiedi(
      dire(l, "Prossimi giorni", "Next days"),
      dire(l, "meteo dei prossimi giorni", "weather this week"),
    ),
  );
  let apertura = "";
  if (pioggiaChiesta || nevChiesta) {
    const neve = p ? /snow/.test(pulito(p.condition)) : /snow/.test(f.condizione);
    const si = nevChiesta ? neve : piove;
    const cosa = nevChiesta ? dire(l, "neve", "snow") : dire(l, "pioggia", "rain");
    const prob =
      p && numero(p.precipitation_probability) !== null
        ? ` (${Math.round(p.precipitation_probability)}%)`
        : "";
    const quando = giornoDetto(s.adesso, s.adesso + giorno * GIORNO, l);
    apertura = si
      ? dire(
          l,
          `Sì, ${quando} è prevista ${cosa}${prob}.`,
          `Yes, ${cosa} is expected ${quando}${prob}.`,
        )
      : dire(
          l,
          `No, ${quando} non è prevista ${cosa}${prob}.`,
          `No ${cosa} expected ${quando}${prob}.`,
        );
    if (p && !(adessoSi && f.condizione)) {
      const max = numero(p.temperature);
      const min = numero(p.templow);
      const temp =
        max !== null && min !== null
          ? dire(
              l,
              ` Tra ${gradi(min, l, "°")} e ${gradi(max, l, "°")}.`,
              ` Between ${gradi(min, l, "°")} and ${gradi(max, l, "°")}.`,
            )
          : "";
      const ombrello =
        si && !nevChiesta ? dire(l, " Meglio l'ombrello.", " Take an umbrella.") : "";
      return { testo: `${apertura}${temp}${ombrello}`, chips };
    }
    apertura += " ";
  }
  if (adessoSi && f.condizione) {
    const ora = dire(
      l,
      `Adesso è ${condizioneDetta(f.condizione, l)}${f.temperatura !== null && f.temperatura !== undefined ? `, ${gradi(f.temperatura, l, s.unitaTemperatura || "°C")}` : ""}.`,
      `Right now it's ${condizioneDetta(f.condizione, l)}${f.temperatura !== null && f.temperatura !== undefined ? `, ${gradi(f.temperatura, l, s.unitaTemperatura || "°C")}` : ""}.`,
    );
    const resto = p
      ? dire(l, ` Oggi: ${rigaDellaPrevisione(p, l)}.`, ` Today: ${rigaDellaPrevisione(p, l)}.`)
      : "";
    return { testo: `${apertura}${ora}${resto}`, chips };
  }
  const consiglio =
    piove && !pioggiaChiesta ? dire(l, " Meglio l'ombrello.", " Take an umbrella.") : "";
  return { testo: `${apertura}${quale}: ${rigaDellaPrevisione(p, l)}.${consiglio}`, chips };
};

RISPOSTE.chi_in_casa = (c, s) => {
  const l = c.lingua;
  const persone = elenco(s.persone);
  if (!persone.length)
    return {
      testo: dire(
        l,
        "Non seguo nessuna persona: aggiungile in Config › Persone e te lo dico.",
        "I'm not tracking anyone: add people in Config › People and I'll tell you.",
      ),
    };
  const dentro = persone.filter((p) => p.inCasa);
  const fuori = persone.filter((p) => !p.inCasa);
  const chips = fuori
    .slice(0, 3)
    .map((p) => chiedi(dire(l, `Dov'è ${p.nome}?`, `Where is ${p.nome}?`)));
  if (!dentro.length) {
    const quando = fuori
      .filter((p) => p.daQuando !== null)
      .map((p) =>
        dire(l, `${p.nome} da ${durata(p.daQuando, l)}`, `${p.nome} for ${durata(p.daQuando, l)}`),
      );
    return {
      testo: dire(
        l,
        `Non c'è nessuno in casa.${quando.length ? ` Fuori: ${elencoNomi(quando, l)}.` : ""}`,
        `Nobody is home.${quando.length ? ` Away: ${elencoNomi(quando, l)}.` : ""}`,
      ),
      chips,
    };
  }
  if (!fuori.length)
    return {
      testo:
        dentro.length === 1
          ? dire(l, `Sì, in casa c'è ${dentro[0].nome}.`, `Yes, ${dentro[0].nome} is home.`)
          : dire(
              l,
              `Sì, siete tutti in casa: ${elencoNomi(
                dentro.map((p) => p.nome),
                l,
              )}.`,
              `Yes, everyone is home: ${elencoNomi(
                dentro.map((p) => p.nome),
                l,
              )}.`,
            ),
    };
  const fuoriDetti = fuori.map((p) =>
    p.zona ? dire(l, `${p.nome} (${p.zona})`, `${p.nome} (${p.zona})`) : p.nome,
  );
  return {
    testo: dire(
      l,
      `Sì: in casa ${dentro.length === 1 ? "c'è" : "ci sono"} ${elencoNomi(
        dentro.map((p) => p.nome),
        l,
      )}. Fuori: ${elencoNomi(fuoriDetti, l)}.`,
      `Yes: ${elencoNomi(
        dentro.map((p) => p.nome),
        l,
      )} ${dentro.length === 1 ? "is" : "are"} home. Away: ${elencoNomi(fuoriDetti, l)}.`,
    ),
    chips,
  };
};

RISPOSTE.dove_e = (c, s) => {
  const p = elenco(s.persone).find((x) => x.nome === c.persona?.nome) || c.persona;
  if (!p) return null;
  return {
    testo: dovePersona(p, c.lingua, s.adesso),
    chips: [
      chiedi(
        dire(c.lingua, "Da quando?", "Since when?"),
        dire(c.lingua, `da quando ${p.nome} è lì`, `when did ${p.nome} leave`),
      ),
    ],
  };
};

RISPOSTE.quando_uscito = (c, s) => {
  const p = elenco(s.persone).find((x) => x.nome === c.persona?.nome) || c.persona;
  if (!p) return null;
  return { testo: quandoPersona(p, c.lingua, s.adesso) };
};

/* ── le luci, le aperture, le tapparelle ─────────────────────────────────── */

const ACCESO = (e) => !["off", "unavailable", "unknown", "standby", "idle", ""].includes(e.stato);

/* Le luci sono quelle scelte nella plancia, quando ce ne sono: con i loro
 * nomi, e senza i led dei dispositivi che Home Assistant chiama luci. */
function luciDellaCasa(s) {
  const tutte = elenco(s.entita);
  const scelte = tutte.filter((e) => e.luce);
  return scelte.length ? scelte : tutte.filter((e) => e.dominio === "light" && !e.gruppo);
}

/* Le luci accese dette come le direbbe chi abita la casa. Poche si chiamano
 * per nome; tante si contano per stanza, che e' quello che serve sapere:
 * «2 in Camera da letto, il Lampadario in Cucina e 3 in Soggiorno». Le luci
 * con lo stesso nome nella stessa stanza si contano, non si ripetono. */
function luciDette(accese, l, inUnaStanza) {
  const perStanza = new Map();
  for (const e of accese) {
    const stanza = inUnaStanza ? "" : pulito(e.area);
    if (!perStanza.has(stanza)) perStanza.set(stanza, []);
    perStanza.get(stanza).push(pulito(e.nome) || e.entity);
  }
  const stanze = [...perStanza.keys()].filter(Boolean);
  const perNome = (nomi) => {
    const quanti = new Map();
    for (const n of nomi) quanti.set(n, (quanti.get(n) || 0) + 1);
    return [...quanti].map(([n, q]) => (q > 1 ? `${n} (${q})` : n));
  };
  if (accese.length <= 4 || stanze.length === 0)
    return elencoNomi(perNome(accese.map((e) => pulito(e.nome) || e.entity)), l, 5);
  const pezzi = [];
  for (const [stanza, nomi] of perStanza) {
    if (!stanza) {
      pezzi.push(...perNome(nomi));
      continue;
    }
    const giaDetta = nomi.length === 1 && nomi[0].toLowerCase().includes(stanza.toLowerCase());
    pezzi.push(
      giaDetta
        ? nomi[0]
        : nomi.length === 1
          ? dire(l, `${nomi[0]} in ${stanza}`, `${nomi[0]} in ${stanza}`)
          : dire(l, `${nomi.length} in ${stanza}`, `${nomi.length} in ${stanza}`),
    );
  }
  return elencoNomi(pezzi, l, 6);
}

RISPOSTE.luci = (c, s) => {
  const l = c.lingua;
  let luci = luciDellaCasa(s);
  if (c.stanza) luci = luci.filter((e) => stessaStanza(e.area, c.stanza));
  const dove = c.stanza ? ` ${inStanza(c.stanza, l)}` : "";
  if (!luci.length)
    return {
      testo: c.stanza
        ? dire(
            l,
            `In ${c.stanza} non conosco nessuna luce.`,
            `I don't know any lights in ${c.stanza}.`,
          )
        : dire(l, "Non conosco nessuna luce in casa.", "I don't know any lights in the house."),
    };
  const spente =
    /\b(spent[eaio]|off)\b/.test(c.testo) && !/\b(accese|acceso|accesa|accesi|on)\b/.test(c.testo);
  if (spente) {
    const quali = luci.filter((e) => !ACCESO(e));
    return {
      testo: quali.length
        ? dire(
            l,
            `Sono spente ${quali.length} luci${dove}: ${elencoNomi(
              quali.map((e) => e.nome),
              l,
              5,
            )}.`,
            `${quali.length} lights are off${dove}: ${elencoNomi(
              quali.map((e) => e.nome),
              l,
              5,
            )}.`,
          )
        : dire(l, `Sono tutte accese${dove}.`, `They're all on${dove}.`),
      soggetto: quali.map((e) => e.entity),
    };
  }
  const accese = luci.filter(ACCESO);
  if (!accese.length)
    return {
      testo: c.stanza
        ? dire(l, `In ${c.stanza} le luci sono spente.`, `The lights in ${c.stanza} are off.`)
        : dire(l, "Tutte le luci sono spente.", "All the lights are off."),
      soggetto: luci.map((e) => e.entity),
    };
  const nomi = luciDette(accese, l, Boolean(c.stanza));
  const testo =
    accese.length === 1
      ? dire(
          l,
          `${c.stanza ? `In ${c.stanza} è` : "È"} accesa una luce: ${nomi}.`,
          `One light is on${dove}: ${nomi}.`,
        )
      : dire(
          l,
          `${c.stanza ? `In ${c.stanza} sono` : "Sono"} accese ${accese.length} luci: ${nomi}.`,
          `${accese.length} lights are on${dove}: ${nomi}.`,
        );
  const comandabili = accese.filter((e) => e.comandabile);
  /* Con le luci accese in piu' stanze, si spegne anche una stanza sola. */
  const stanzeAccese = c.stanza
    ? []
    : [...new Set(comandabili.map((e) => pulito(e.area)).filter(Boolean))];
  const perStanza =
    stanzeAccese.length > 1
      ? stanzeAccese.slice(0, 3).map((stanza) => {
          const qui = comandabili.filter((e) => pulito(e.area) === stanza);
          return fai(
            dire(l, `Spegni in ${stanza}`, `Turn off in ${stanza}`),
            servizi(
              qui.map((e) => ({
                dominio: e.dominio,
                servizio: "turn_off",
                dati: { entity: e.entity },
              })),
            ),
            dire(l, `Fatto: luci spente in ${stanza}.`, `Done: lights off in ${stanza}.`),
          );
        })
      : [];
  return {
    testo,
    soggetto: accese.map((e) => e.entity),
    chips: comandabili.length
      ? [
          fai(
            accese.length === 1
              ? dire(l, "Spegnila", "Turn it off")
              : dire(l, "Spegnile tutte", "Turn them all off"),
            servizi(
              comandabili.map((e) => ({
                dominio: e.dominio,
                servizio: "turn_off",
                dati: { entity: e.entity },
              })),
            ),
            accese.length === 1
              ? dire(l, `Fatto: ho spento ${accese[0].nome}.`, `Done: ${accese[0].nome} is off.`)
              : dire(
                  l,
                  `Fatto: ho spento ${comandabili.length} luci.`,
                  `Done: ${comandabili.length} lights off.`,
                ),
          ),
          ...perStanza,
        ]
      : [],
  };
};

/* «2 finestre e 1 porta aperte». */
function contoDelleAperture(finestre, porte, l) {
  const pezzi = [];
  if (finestre)
    pezzi.push(
      dire(
        l,
        `${finestre} ${finestre === 1 ? "finestra" : "finestre"}`,
        `${finestre} ${finestre === 1 ? "window" : "windows"}`,
      ),
    );
  if (porte)
    pezzi.push(
      dire(
        l,
        `${porte} ${porte === 1 ? "porta" : "porte"}`,
        `${porte} ${porte === 1 ? "door" : "doors"}`,
      ),
    );
  const una = finestre + porte === 1;
  return dire(
    l,
    `${pezzi.join(" e ")} ${una ? "aperta" : "aperte"}`,
    `${pezzi.join(" and ")} open`,
  );
}

RISPOSTE.aperture = (c, s) => {
  const l = c.lingua;
  const vuoleFinestre = /\b(finestr\w*|lucernar\w*|velux|windows?)\b/.test(c.testo);
  const vuolePorte = /\b(port[ae]|portone|portoncino|doors?|ingresso)\b/.test(c.testo);
  const vuoleCancello = c.categoria === "cancello";
  let contatti = contattiDellaCasa(s);
  if (c.stanza) contatti = contatti.filter((e) => stessaStanza(e.area, c.stanza));
  const eFinestra = (e) => e.classe === "window" || /(finestr|window|velux|lucernar)/i.test(e.nome);
  if (vuoleFinestre && !vuolePorte) contatti = contatti.filter(eFinestra);
  else if (vuolePorte && !vuoleFinestre) contatti = contatti.filter((e) => !eFinestra(e));
  const cancelli = elenco(s.entita).filter((e) => e.dominio === "cover" && eUnCancello(e));
  const cancelliAperti = cancelli.filter((e) => ["open", "opening"].includes(e.stato));
  const parteCancelli = vuoleCancello || (!vuoleFinestre && !vuolePorte);
  const cancelliDetti = parteCancelli
    ? cancelliAperti.length
      ? dire(
          l,
          ` Aperto anche: ${elencoNomi(
            cancelliAperti.map((e) => e.nome),
            l,
          )}.`,
          ` Also open: ${elencoNomi(
            cancelliAperti.map((e) => e.nome),
            l,
          )}.`,
        )
      : ""
    : "";
  if (vuoleCancello && !vuoleFinestre && !vuolePorte) {
    if (!cancelli.length)
      return {
        testo: dire(
          l,
          "Non conosco un cancello o un garage da guardare.",
          "I don't know any gate or garage.",
        ),
      };
    return {
      testo: cancelliAperti.length
        ? dire(
            l,
            `È aperto: ${elencoNomi(
              cancelliAperti.map((e) => e.nome),
              l,
            )}.`,
            `Open: ${elencoNomi(
              cancelliAperti.map((e) => e.nome),
              l,
            )}.`,
          )
        : dire(
            l,
            `${elencoNomi(
              cancelli.map((e) => e.nome),
              l,
            )}: chiuso.`,
            `${elencoNomi(
              cancelli.map((e) => e.nome),
              l,
            )}: closed.`,
          ),
      soggetto: cancelli.map((e) => e.entity),
      chips: cancelliAperti
        .filter((e) => e.comandabile)
        .slice(0, 2)
        .map((e) => chiedi(dire(l, `Chiudi ${e.nome}`, `Close ${e.nome}`))),
    };
  }
  if (!contatti.length && c.stanza && contattiDellaCasa(s).length)
    return {
      testo: vuoleFinestre
        ? dire(
            l,
            `In ${c.stanza} non conosco finestre col sensore.`,
            `I don't know any window sensor in ${c.stanza}.`,
          )
        : dire(
            l,
            `In ${c.stanza} non conosco porte o finestre col sensore.`,
            `I don't know any door or window sensor in ${c.stanza}.`,
          ),
    };
  if (!contatti.length && !cancelli.length)
    return {
      testo: dire(
        l,
        "Non ho sensori su porte e finestre da guardare.",
        "I have no door or window sensors to check.",
      ),
    };
  const aperti = contatti.filter((e) => e.stato === "on");
  const dove = c.stanza ? ` ${inStanza(c.stanza, l)}` : "";
  if (!aperti.length) {
    const cosa =
      vuoleFinestre && !vuolePorte
        ? dire(l, "Le finestre sono tutte chiuse", "All windows are closed")
        : vuolePorte && !vuoleFinestre
          ? dire(l, "Le porte sono tutte chiuse", "All doors are closed")
          : dire(l, "Porte e finestre sono tutte chiuse", "All doors and windows are closed");
    return { testo: `${cosa}${dove}.${cancelliDetti}` };
  }
  const finestre = aperti.filter(eFinestra).length;
  const porte = aperti.length - finestre;
  const conto = contoDelleAperture(finestre, porte, l);
  const nomi = elencoNomi(
    aperti.map((e) =>
      e.daQuando !== null && e.daQuando >= 10 * MINUTO
        ? `${e.nome} (${durata(e.daQuando, l)})`
        : e.nome,
    ),
    l,
    5,
  );
  const una = aperti.length === 1;
  return {
    testo: dire(
      l,
      `${una ? "C'è" : "Ci sono"} ${conto}${dove}: ${nomi}.${cancelliDetti}`,
      `There ${una ? "is" : "are"} ${conto}${dove}: ${nomi}.${cancelliDetti}`,
    ),
    soggetto: aperti.map((e) => e.entity),
  };
};

RISPOSTE.tapparelle = (c, s) => {
  const l = c.lingua;
  let tapparelle = elenco(s.entita).filter(
    (e) => e.dominio === "cover" && !eUnCancello(e) && !e.gruppo,
  );
  if (c.stanza) tapparelle = tapparelle.filter((e) => stessaStanza(e.area, c.stanza));
  if (!tapparelle.length)
    return {
      testo: dire(
        l,
        "Non conosco tapparelle o tende da guardare.",
        "I don't know any blinds or shades.",
      ),
    };
  const aperte = tapparelle.filter(
    (e) =>
      ["open", "opening"].includes(e.stato) || (numero(e.attributi?.current_position) ?? 0) > 0,
  );
  const dove = c.stanza ? ` ${inStanza(c.stanza, l)}` : "";
  if (!aperte.length)
    return {
      testo: dire(l, `Le tapparelle sono tutte chiuse${dove}.`, `All blinds are closed${dove}.`),
      soggetto: tapparelle.map((e) => e.entity),
    };
  const nomi = elencoNomi(
    aperte.map((e) => {
      const pos = numero(e.attributi?.current_position);
      return pos !== null && pos < 100 ? `${e.nome} (${pos}%)` : e.nome;
    }),
    l,
    5,
  );
  const comandabili = aperte.filter((e) => e.comandabile);
  return {
    testo:
      aperte.length === 1
        ? dire(l, `È aperta ${nomi}${dove}.`, `${nomi} is open${dove}.`)
        : dire(
            l,
            `Sono aperte ${aperte.length} tapparelle${dove}: ${nomi}.`,
            `${aperte.length} blinds are open${dove}: ${nomi}.`,
          ),
    soggetto: aperte.map((e) => e.entity),
    chips: comandabili.length
      ? [
          fai(
            aperte.length === 1
              ? dire(l, "Chiudila", "Close it")
              : dire(l, "Chiudile tutte", "Close them all"),
            servizi(
              comandabili.map((e) => ({
                dominio: "cover",
                servizio: "close_cover",
                dati: { entity: e.entity },
              })),
            ),
            dire(
              l,
              `Fatto: chiudo ${comandabili.length === 1 ? comandabili[0].nome : `${comandabili.length} tapparelle`}.`,
              `Done: closing ${comandabili.length === 1 ? comandabili[0].nome : `${comandabili.length} blinds`}.`,
            ),
          ),
        ]
      : [],
  };
};

/* ── l'antifurto ─────────────────────────────────────────────────────────── */

const STATI_ANTIFURTO = {
  disarmed: ["disinserito", "disarmed"],
  armed_away: ["inserito (fuori casa)", "armed (away)"],
  armed_home: ["inserito (in casa)", "armed (home)"],
  armed_night: ["inserito (notte)", "armed (night)"],
  armed_vacation: ["inserito (vacanza)", "armed (vacation)"],
  armed_custom_bypass: ["inserito (parziale)", "armed (custom)"],
  arming: ["in inserimento", "arming"],
  disarming: ["in disinserimento", "disarming"],
  pending: ["in attesa", "pending"],
  triggered: ["SCATTATO: sta suonando", "TRIGGERED: it's sounding"],
  unavailable: ["non raggiungibile", "unavailable"],
};

RISPOSTE.antifurto_stato = (c, s) => {
  const l = c.lingua;
  const a = s.antifurto;
  if (!a)
    return { testo: dire(l, "Non ho un antifurto collegato.", "There's no alarm connected.") };
  const detto = STATI_ANTIFURTO[a.stato];
  const stato = detto ? dire(l, detto[0], detto[1]) : a.stato;
  const inserito = /^armed|^arming|^pending|^triggered/.test(a.stato);
  return {
    testo: dire(l, `L'antifurto è ${stato}.`, `The alarm is ${stato}.`),
    chips: [
      inserito
        ? chiedi(
            dire(l, "Disinserisci", "Disarm"),
            dire(l, "disinserisci l'antifurto", "disarm the alarm"),
          )
        : chiedi(dire(l, "Inserisci", "Arm"), dire(l, "inserisci l'antifurto", "arm the alarm")),
    ],
  };
};

const MODI = {
  away: ["alarm_arm_away", "fuori casa", "away"],
  home: ["alarm_arm_home", "in casa", "home"],
  night: ["alarm_arm_night", "notte", "night"],
};

RISPOSTE.antifurto_comando = (c, s) => {
  const l = c.lingua;
  const a = s.antifurto;
  if (!a)
    return { testo: dire(l, "Non ho un antifurto collegato.", "There's no alarm connected.") };
  const disarma = c.azione === "disarma";
  if (disarma && a.stato === "disarmed")
    return { testo: dire(l, "L'antifurto è già disinserito.", "The alarm is already disarmed.") };
  if (!disarma && /^armed/.test(a.stato)) {
    const detto = STATI_ANTIFURTO[a.stato];
    return {
      testo: dire(l, `L'antifurto è già ${detto[0]}.`, `The alarm is already ${detto[1]}.`),
    };
  }
  const modo = MODI[c.modo] || MODI.away;
  const servizio = disarma ? "alarm_disarm" : modo[0];
  const chiamata = servizi([
    { dominio: "alarm_control_panel", servizio, dati: { entity: a.entity } },
  ]);
  const fatto = disarma
    ? dire(l, "Mando il comando: disinserisco l'antifurto.", "Sending it: disarming the alarm.")
    : dire(
        l,
        `Mando il comando: inserisco l'antifurto (${modo[1]}).`,
        `Sending it: arming the alarm (${modo[2]}).`,
      );
  const serveCodice = alarmCodeNeeded(a.statoHa || { attributes: a.attributi }, servizio);
  if (serveCodice)
    return {
      testo: disarma
        ? dire(
            l,
            "Per disinserire l'antifurto serve il codice: scrivilo qui sotto.",
            "Disarming needs the code: type it below.",
          )
        : dire(
            l,
            `Per inserire l'antifurto (${modo[1]}) serve il codice: scrivilo qui sotto.`,
            `Arming (${modo[2]}) needs the code: type it below.`,
          ),
      inAttesa: { servizi: chiamata, fatto, codice: true },
      codice: true,
      chips: [annulla(l)],
    };
  return {
    testo: disarma
      ? dire(l, "Disinserisco l'antifurto? Confermalo.", "Disarm the alarm? Please confirm.")
      : dire(
          l,
          `Inserisco l'antifurto in modalità ${modo[1]}? Confermalo.`,
          `Arm the alarm in ${modo[2]} mode? Please confirm.`,
        ),
    inAttesa: { servizi: chiamata, fatto },
    chips: [
      fai(
        disarma ? dire(l, "Sì, disinserisci", "Yes, disarm") : dire(l, "Sì, inserisci", "Yes, arm"),
        chiamata,
        fatto,
        true,
      ),
      annulla(l),
    ],
  };
};

/* ── i bersagli dei comandi ──────────────────────────────────────────────── */

/* Tutte le cose che la frase nomina meglio, a pari merito: «spegni le luci
 * del pensile» con due pensili li spegne tutti e due. */
function perNome(c, voci) {
  const f = frase(c.testo);
  const stanzaParole = c.stanza ? paroleDelNome(c.stanza) : [];
  /* Le parole delle categorie non bastano a nominare una cosa: «luce» non e'
   * il nome della luce della cucina. */
  const generiche = paroleDelNome(
    "luce luci lampada lampadina light lights tapparella tapparelle tenda tende persiana persiane cover blind blinds presa prese plug switch interruttore ventilatore fan clima climatizzatore condizionatore termostato riscaldamento tv televisore porta serratura lock cancello gate garage",
  );
  const giro = (trascurare) => {
    let migliori = [];
    let punti = 0;
    for (const voce of voci) {
      const dove = nomeNellaFrase(voce.nome, f, trascurare);
      if (!dove.tutte || !dove.parole) continue;
      if (c.stanza && voce.area && !stessaStanza(voce.area, c.stanza)) continue;
      if (dove.parole > punti) {
        punti = dove.parole;
        migliori = [voce];
      } else if (dove.parole === punti) migliori.push(voce);
    }
    return migliori;
  };
  /* Prima senza le parole delle categorie; poi, se niente, il nome intero:
   * «apri il cancello» con un cancello che si chiama proprio «Cancello». */
  const primo = giro([...stanzaParole, ...generiche]);
  return primo.length ? primo : giro(stanzaParole);
}

/* «spegni tutto», «chiudi tutto»: senza una categoria, «tutto» sono le luci
 * (e per spegnere anche la tv e i ventilatori), le tapparelle per aprire e
 * chiudere. Mai le prese — dietro una presa puo' esserci il frigo — mai le
 * serrature, mai l'acqua. */
const DOMINI_DI_TUTTO = {
  accendi: ["light"],
  spegni: ["light", "media_player", "fan"],
  inverti: ["light"],
  apri: ["cover"],
  chiudi: ["cover"],
  alza: ["cover"],
  abbassa: ["cover"],
  ferma: ["cover"],
};

/* I domini che un verbo comanda quando la frase non dice la categoria. */
const DOMINI_DEL_VERBO = {
  accendi: ["light", "switch", "fan", "media_player", "input_boolean", "climate", "humidifier"],
  spegni: ["light", "switch", "fan", "media_player", "input_boolean", "climate", "humidifier"],
  inverti: ["light", "switch", "fan", "input_boolean"],
  apri: ["cover", "valve", "lock"],
  chiudi: ["cover", "valve", "lock"],
  alza: ["cover"],
  abbassa: ["cover"],
  ferma: ["cover"],
};

/**
 * Su cosa agisce un comando: per nome, per stanza, «tutte», il «la/le» della
 * domanda di prima, o l'unica che c'e'. Torna `{ bersagli }` o `{ quali }`
 * quando ce ne sono tante e non si sa quale.
 */
function bersagliDel(c, s, m, domini) {
  let candidati = elenco(s.entita).filter(
    (e) => e.comandabile && domini.includes(e.dominio) && !e.gruppo,
  );
  if (c.categoria === "cancello") candidati = candidati.filter(eUnCancello);
  else if (c.categoria === "tapparelle") candidati = candidati.filter((e) => !eUnCancello(e));
  else if (c.categoria === "prese")
    candidati = candidati.filter((e) => ["switch", "input_boolean"].includes(e.dominio));
  const soggetto = new Set(elenco(m?.soggetto));
  if (c.pronome && soggetto.size) {
    const quelli = candidati.filter((e) => soggetto.has(e.entity));
    if (quelli.length) return { bersagli: quelli };
  }
  const nominati = perNome(c, candidati);
  if (nominati.length) return { bersagli: nominati };
  if (c.stanza)
    return { bersagli: candidati.filter((e) => stessaStanza(e.area, c.stanza)), stanza: c.stanza };
  if (c.tutte || c.plurale) {
    /* «spegni le luci» dopo «quali luci sono accese in cucina?» sono quelle. */
    if (c.plurale && !c.tutte && soggetto.size) {
      const quelli = candidati.filter((e) => soggetto.has(e.entity));
      if (quelli.length) return { bersagli: quelli };
    }
    return { bersagli: candidati };
  }
  if (!c.categoria && soggetto.size) {
    const quelli = candidati.filter((e) => soggetto.has(e.entity));
    if (quelli.length) return { bersagli: quelli };
  }
  if (candidati.length === 1) return { bersagli: candidati };
  return { quali: candidati };
}

/* Il servizio di un verbo su un'entita'. `null` se quel verbo non le si
 * addice: le tapparelle non si «accendono». */
function servizioPer(e, azione, numeri = {}) {
  const d = e.dominio;
  const pct = numeri.percento;
  if (d === "cover") {
    if (
      pct !== null &&
      pct !== undefined &&
      ["apri", "alza", "chiudi", "abbassa", "imposta"].includes(azione)
    )
      return {
        dominio: d,
        servizio: "set_cover_position",
        dati: { entity: e.entity, position: Math.max(0, Math.min(100, Math.round(pct))) },
      };
    if (azione === "apri" || azione === "alza")
      return { dominio: d, servizio: "open_cover", dati: { entity: e.entity } };
    if (azione === "chiudi" || azione === "abbassa")
      return { dominio: d, servizio: "close_cover", dati: { entity: e.entity } };
    if (azione === "ferma")
      return { dominio: d, servizio: "stop_cover", dati: { entity: e.entity } };
    if (azione === "inverti") return { dominio: d, servizio: "toggle", dati: { entity: e.entity } };
    return null;
  }
  if (d === "lock") {
    if (azione === "apri" || azione === "sblocca")
      return { dominio: d, servizio: "unlock", dati: { entity: e.entity } };
    if (azione === "chiudi" || azione === "blocca")
      return { dominio: d, servizio: "lock", dati: { entity: e.entity } };
    return null;
  }
  if (d === "valve") {
    if (azione === "apri")
      return { dominio: d, servizio: "open_valve", dati: { entity: e.entity } };
    if (azione === "chiudi")
      return { dominio: d, servizio: "close_valve", dati: { entity: e.entity } };
    return null;
  }
  if (d === "light" && azione === "accendi" && pct !== null && pct !== undefined)
    return {
      dominio: d,
      servizio: "turn_on",
      dati: { entity: e.entity, brightness_pct: Math.max(1, Math.min(100, Math.round(pct))) },
    };
  if (azione === "accendi") return { dominio: d, servizio: "turn_on", dati: { entity: e.entity } };
  if (azione === "spegni") return { dominio: d, servizio: "turn_off", dati: { entity: e.entity } };
  if (azione === "inverti") return { dominio: d, servizio: "toggle", dati: { entity: e.entity } };
  return null;
}

/* Chi e' gia' come lo si vuole non si comanda: «spegni le luci» spegne quelle
 * accese. */
function daCambiare(e, azione, numeri = {}) {
  if (numeri.percento !== null && numeri.percento !== undefined) return true;
  if (azione === "accendi") return !ACCESO(e) || e.stato === "standby";
  if (azione === "spegni") return ACCESO(e);
  if (e.dominio === "cover" && ["apri", "alza"].includes(azione))
    return e.stato !== "open" || (numero(e.attributi?.current_position) ?? 100) < 100;
  if (e.dominio === "cover" && ["chiudi", "abbassa"].includes(azione)) return e.stato !== "closed";
  if (e.dominio === "lock" && azione === "apri") return e.stato !== "unlocked";
  if (e.dominio === "lock" && azione === "chiudi") return e.stato !== "locked";
  return true;
}

/* Per ogni verbo: come si propone, come si conferma, cosa si dice dopo, e lo
 * stato in cui una cosa e' gia' (al femminile e al maschile, singolare e
 * plurale: la luce e' spenta, il ventilatore e' spento). */
const VERBI_DETTI = {
  accendi: [
    ["Accendo", "Sì, accendi", "ho acceso", ["accesa", "accese", "acceso", "accesi"]],
    ["Turn on", "Yes, turn on", "turned on", "on"],
  ],
  spegni: [
    ["Spengo", "Sì, spegni", "ho spento", ["spenta", "spente", "spento", "spenti"]],
    ["Turn off", "Yes, turn off", "turned off", "off"],
  ],
  inverti: [
    [
      "Inverto",
      "Sì, inverti",
      "ho invertito",
      ["invertita", "invertite", "invertito", "invertiti"],
    ],
    ["Toggle", "Yes, toggle", "toggled", "toggled"],
  ],
  apri: [
    ["Apro", "Sì, apri", "sto aprendo", ["aperta", "aperte", "aperto", "aperti"]],
    ["Open", "Yes, open", "opening", "open"],
  ],
  alza: [
    ["Alzo", "Sì, alza", "sto alzando", ["alzata", "alzate", "alzato", "alzati"]],
    ["Raise", "Yes, raise", "raising", "up"],
  ],
  chiudi: [
    ["Chiudo", "Sì, chiudi", "sto chiudendo", ["chiusa", "chiuse", "chiuso", "chiusi"]],
    ["Close", "Yes, close", "closing", "closed"],
  ],
  abbassa: [
    [
      "Abbasso",
      "Sì, abbassa",
      "sto abbassando",
      ["abbassata", "abbassate", "abbassato", "abbassati"],
    ],
    ["Lower", "Yes, lower", "lowering", "down"],
  ],
  ferma: [
    ["Fermo", "Sì, ferma", "ho fermato", ["ferma", "ferme", "fermo", "fermi"]],
    ["Stop", "Yes, stop", "stopped", "stopped"],
  ],
};

/* Le cose femminili: la luce, la tapparella, la presa. */
const FEMMINILI = new Set(["light", "cover", "switch", "input_boolean", "valve"]);

/* Il nome con la sua categoria davanti, quando il nome da solo e' quello di
 * una stanza: «la luce Cucina», non «Cucina». */
function nomeCompleto(e, l) {
  const parole = paroleDelNome(e.nome);
  if (
    e.dominio === "light" &&
    !parole.some((p) => /^(luc|lamp|light|led|faret|plafon|abat|applique|strisc|lum)/.test(p))
  )
    return dire(l, `la luce ${e.nome}`, `the ${e.nome} light`);
  return e.nome;
}

/* I verbi come si scrivono in inglese, per i tasti che rifanno la domanda. */
const VERBI_INGLESI = {
  accendi: "turn on",
  spegni: "turn off",
  inverti: "toggle",
  apri: "open",
  alza: "raise",
  chiudi: "close",
  abbassa: "lower",
  ferma: "stop",
};

/* Come si chiamano, al plurale, le cose di un dominio. */
function quante(n, domini, l) {
  const tutti = new Set(domini);
  const nomi =
    tutti.size === 1 && tutti.has("light")
      ? ["luce", "luci", "light", "lights"]
      : tutti.size === 1 && tutti.has("cover")
        ? ["tapparella", "tapparelle", "cover", "covers"]
        : ["dispositivo", "dispositivi", "device", "devices"];
  return dire(l, `${n} ${n === 1 ? nomi[0] : nomi[1]}`, `${n} ${n === 1 ? nomi[2] : nomi[3]}`);
}

RISPOSTE.comando = (c, s, m) => {
  const l = c.lingua;
  const azione = c.azione;
  if (!VERBI_DETTI[azione]) return null;
  const domini = c.domini?.length
    ? c.domini
    : (c.tutte || c.plurale) && !c.stanza
      ? DOMINI_DI_TUTTO[azione] || []
      : DOMINI_DEL_VERBO[azione] || [];
  let scelta = bersagliDel(c, s, m, domini);
  /* «chiudi tutto» non chiude il cancello: quello si nomina. */
  if (!c.domini?.length && (c.tutte || c.plurale) && scelta.bersagli)
    scelta = { ...scelta, bersagli: scelta.bersagli.filter((e) => !eUnCancello(e)) };
  /* «apri la porta» con una serratura: e' uno sblocco, e si conferma come
   * quelli. */
  if (scelta.bersagli?.length && scelta.bersagli.every((e) => e.dominio === "lock"))
    return RISPOSTE.serratura_comando(
      { ...c, azione: azione === "apri" ? "sblocca" : "blocca" },
      s,
      m,
    );
  if (scelta.quali) {
    if (!scelta.quali.length)
      return {
        testo: dire(
          l,
          "Non trovo niente da comandare con quel nome.",
          "I can't find anything with that name to control.",
        ),
        chips: esempi(s, l, 3).map((e) => chiedi(e)),
      };
    const verbo = dire(l, azione, VERBI_INGLESI[azione] || azione);
    return {
      testo: dire(l, "Quale?", "Which one?"),
      chips: scelta.quali
        .slice(0, 6)
        .map((e) =>
          chiedi(
            `${e.nome}${e.area && !paroleDelNome(e.nome).join(" ").includes(paroleDelNome(e.area).join(" ")) ? ` · ${e.area}` : ""}`,
            `${verbo} ${e.nome}`,
          ),
        ),
    };
  }
  const tutti = scelta.bersagli || [];
  const dove = c.stanza ? ` ${inStanza(c.stanza, l)}` : "";
  if (!tutti.length)
    return {
      testo: c.stanza
        ? dire(
            l,
            `In ${c.stanza} non trovo niente da comandare così.`,
            `I can't find anything to control like that in ${c.stanza}.`,
          )
        : dire(
            l,
            "Non trovo niente da comandare così.",
            "I can't find anything to control like that.",
          ),
    };
  const conServizio = tutti
    .filter((e) => daCambiare(e, azione, c.numeri))
    .map((e) => ({ e, v: servizioPer(e, azione, c.numeri) }))
    .filter((x) => x.v);
  const [it, en] = VERBI_DETTI[azione];
  if (!conServizio.length) {
    const femminile = tutti.every((e) => FEMMINILI.has(e.dominio));
    const stato = it[3][(femminile ? 0 : 2) + (tutti.length === 1 ? 0 : 1)];
    return {
      testo:
        tutti.length === 1
          ? dire(
              l,
              `${maiuscola(nomeCompleto(tutti[0], l))} è già ${stato}.`,
              `${maiuscola(nomeCompleto(tutti[0], l))} is already ${en[3]}.`,
            )
          : dire(
              l,
              `${maiuscola(
                quante(
                  tutti.length,
                  tutti.map((e) => e.dominio),
                  l,
                ),
              )}${dove}: sono già ${stato}.`,
              `${maiuscola(
                quante(
                  tutti.length,
                  tutti.map((e) => e.dominio),
                  l,
                ),
              )}${dove}: already ${en[3]}.`,
            ),
      soggetto: tutti.map((e) => e.entity),
    };
  }
  const voci = conServizio.map((x) => x.e);
  const chiamata = servizi(conServizio.map((x) => x.v));
  const pericolo = voci.some((e) => eUnCancello(e));
  const pct = c.numeri?.percento;
  const alPct =
    pct !== null && pct !== undefined
      ? dire(l, ` ${alPercento(pct, l)}`, ` to ${Math.round(pct)}%`)
      : "";
  const unaSola = voci.length === 1 ? nomeCompleto(voci[0], l) : "";
  const cosa =
    voci.length === 1
      ? `${unaSola}${c.stanza && !stessaStanza(voci[0].nome, c.stanza) && !paroleDelNome(voci[0].nome).some((p) => paroleDelNome(c.stanza).includes(p)) ? ` (${c.stanza})` : ""}`
      : `${quante(
          voci.length,
          voci.map((e) => e.dominio),
          l,
        )}${dove} (${elencoNomi(
          voci.map((e) => e.nome),
          l,
          4,
        )})`;
  const domanda = `${dire(l, `${it[0]} ${cosa}${alPct}?`, `${en[0]} ${cosa}${alPct}?`)}${pericolo ? dire(l, " Confermalo.", " Please confirm.") : ""}`;
  const fatto =
    voci.length === 1
      ? dire(l, `Fatto: ${it[2]} ${unaSola}${alPct}.`, `Done: ${en[2]} ${unaSola}${alPct}.`)
      : dire(
          l,
          `Fatto: ${it[2]} ${quante(
            voci.length,
            voci.map((e) => e.dominio),
            l,
          )}${alPct}.`,
          `Done: ${en[2]} ${quante(
            voci.length,
            voci.map((e) => e.dominio),
            l,
          )}${alPct}.`,
        );
  const poi = dopoIlComando(c.azione, voci, l);
  const conPoi = poi.length ? { poi } : {};
  return {
    testo: domanda,
    soggetto: voci.map((e) => e.entity),
    inAttesa: { servizi: chiamata, fatto, ...conPoi },
    chips: [fai(dire(l, it[1], en[1]), chiamata, fatto, pericolo, conPoi), annulla(l)],
  };
};

/**
 * I tasti che restano sotto «Fatto» dopo un comando: la luce appena accesa si
 * regola, quella spenta per sbaglio si riaccende, la tapparella che scende si
 * ferma. Niente per i cancelli e le serrature: li' un tocco in piu' e' un
 * rischio, non una comodita'.
 */
function dopoIlComando(azione, voci, l) {
  if (!voci.length || voci.some((e) => eUnCancello(e) || e.dominio === "lock")) return [];
  const tutti = (dominio) => voci.every((e) => e.dominio === dominio);
  const nome =
    voci.length === 1
      ? nomeCompleto(voci[0], l)
      : quante(
          voci.length,
          voci.map((e) => e.dominio),
          l,
        );
  if (tutti("light")) {
    if (azione === "accendi") return tastiDellaLuce(voci, l);
    if (azione === "spegni")
      return [
        fai(
          dire(l, "Riaccendi", "Turn back on"),
          servizi(
            voci.map((e) => ({
              dominio: "light",
              servizio: "turn_on",
              dati: { entity: e.entity },
            })),
          ),
          dire(l, `Fatto: ho riacceso ${nome}.`, `Done: turned ${nome} back on.`),
          false,
          { poi: tastiDellaLuce(voci, l) },
        ),
      ];
  }
  if (tutti("cover") && ["apri", "chiudi", "alza", "abbassa"].includes(azione))
    return [
      fai(
        dire(l, "Ferma", "Stop"),
        servizi(
          voci.map((e) => ({
            dominio: "cover",
            servizio: "stop_cover",
            dati: { entity: e.entity },
          })),
        ),
        dire(l, `Fatto: ho fermato ${nome}.`, `Done: stopped ${nome}.`),
      ),
    ];
  if (tutti("media_player") && azione === "accendi") return tastiDelLettore(voci, l);
  return [];
}

RISPOSTE.serratura_comando = (c, s, m) => {
  const l = c.lingua;
  const sblocca = c.azione === "sblocca";
  const scelta = bersagliDel({ ...c, categoria: "serratura" }, s, m, ["lock"]);
  if (scelta.quali) {
    if (!scelta.quali.length)
      return { testo: dire(l, "Non ho serrature da comandare.", "There are no locks to control.") };
    return {
      testo: dire(l, "Quale serratura?", "Which lock?"),
      chips: scelta.quali
        .slice(0, 6)
        .map((e) => chiedi(e.nome, `${sblocca ? "sblocca" : "blocca"} ${e.nome}`)),
    };
  }
  const tutte = scelta.bersagli || [];
  if (!tutte.length)
    return { testo: dire(l, "Non trovo quella serratura.", "I can't find that lock.") };
  const voci = tutte.filter((e) => (sblocca ? e.stato !== "unlocked" : e.stato !== "locked"));
  if (!voci.length)
    return {
      testo: sblocca
        ? dire(
            l,
            `${elencoNomi(
              tutte.map((e) => e.nome),
              l,
            )}: già sbloccata.`,
            `${elencoNomi(
              tutte.map((e) => e.nome),
              l,
            )}: already unlocked.`,
          )
        : dire(
            l,
            `${elencoNomi(
              tutte.map((e) => e.nome),
              l,
            )}: già chiusa a chiave.`,
            `${elencoNomi(
              tutte.map((e) => e.nome),
              l,
            )}: already locked.`,
          ),
    };
  const chiamata = servizi(
    voci.map((e) => ({
      dominio: "lock",
      servizio: sblocca ? "unlock" : "lock",
      dati: { entity: e.entity },
    })),
  );
  const nomi = elencoNomi(
    voci.map((e) => e.nome),
    l,
  );
  const fatto = sblocca
    ? dire(l, `Mando il comando: sblocco ${nomi}.`, `Sending it: unlocking ${nomi}.`)
    : dire(l, `Mando il comando: chiudo a chiave ${nomi}.`, `Sending it: locking ${nomi}.`);
  const codice = voci.some((e) => {
    const formato = pulito(e.attributi?.code_format).toLowerCase();
    return formato && formato !== "none" && formato !== "null";
  });
  if (codice)
    return {
      testo: dire(
        l,
        `Per ${sblocca ? "sbloccare" : "chiudere"} ${nomi} serve il codice: scrivilo qui sotto.`,
        `${sblocca ? "Unlocking" : "Locking"} ${nomi} needs the code: type it below.`,
      ),
      inAttesa: { servizi: chiamata, fatto, codice: true },
      codice: true,
      chips: [annulla(l)],
      soggetto: voci.map((e) => e.entity),
    };
  return {
    testo: sblocca
      ? dire(
          l,
          `Sblocco ${nomi}? Confermalo: la porta resterà aperta.`,
          `Unlock ${nomi}? Please confirm: the door will be open.`,
        )
      : dire(l, `Chiudo a chiave ${nomi}?`, `Lock ${nomi}?`),
    inAttesa: { servizi: chiamata, fatto },
    soggetto: voci.map((e) => e.entity),
    chips: [
      fai(
        sblocca
          ? dire(l, "Sì, sblocca", "Yes, unlock")
          : dire(l, "Sì, chiudi a chiave", "Yes, lock"),
        chiamata,
        fatto,
        sblocca,
      ),
      annulla(l),
    ],
  };
};

RISPOSTE.clima_imposta = (c, s, m) => {
  const l = c.lingua;
  const u = s.unitaTemperatura || "°C";
  const scelta = bersagliDel({ ...c, categoria: "clima", plurale: false, tutte: false }, s, m, [
    "climate",
  ]);
  if (scelta.quali) {
    if (!scelta.quali.length)
      return {
        testo: dire(
          l,
          "Non ho termostati o climatizzatori da regolare.",
          "There are no thermostats to adjust.",
        ),
      };
    return {
      testo: dire(l, "Quale?", "Which one?"),
      chips: scelta.quali
        .slice(0, 6)
        .map((e) =>
          chiedi(
            e.area || e.nome,
            `${c.testo} ${e.area ? dire(l, `in ${e.area}`, `in ${e.area}`) : e.nome}`,
          ),
        ),
    };
  }
  const voci = scelta.bersagli || [];
  if (!voci.length)
    return {
      testo: c.stanza
        ? dire(
            l,
            `In ${c.stanza} non c'è un termostato che posso regolare.`,
            `There's no thermostat I can adjust in ${c.stanza}.`,
          )
        : dire(l, "Non trovo un termostato da regolare.", "I can't find a thermostat to adjust."),
    };
  const e = voci[0];
  const a = e.attributi || {};
  const attuale = numero(a.temperature);
  const passo = passoDelClima(a, u);
  let nuovo = c.gradi ?? null;
  if (nuovo === null && c.direzione) {
    if (attuale === null)
      return {
        testo: dire(
          l,
          `Non riesco a leggere a quanti gradi è ${e.nome}.`,
          `I can't read ${e.nome}'s set temperature.`,
        ),
      };
    nuovo = attuale + c.direzione * (c.passo ?? 1);
  }
  if (nuovo === null)
    return {
      testo: dire(
        l,
        `A quanti gradi metto ${e.nome}?${attuale !== null ? ` Adesso è a ${gradi(attuale, l, u)}.` : ""}`,
        `What temperature for ${e.nome}?${attuale !== null ? ` It's set to ${gradi(attuale, l, u)}.` : ""}`,
      ),
      chips: [20, 21, 22].map((g) =>
        chiedi(
          `${g}°`,
          dire(
            l,
            `metti ${g} gradi ${e.area ? `in ${e.area}` : e.nome}`,
            `set ${g} degrees ${e.area ? `in ${e.area}` : e.nome}`,
          ),
        ),
      ),
    };
  nuovo = Math.round(nuovo / passo) * passo;
  const min = numero(a.min_temp);
  const max = numero(a.max_temp);
  if (min !== null) nuovo = Math.max(min, nuovo);
  if (max !== null) nuovo = Math.min(max, nuovo);
  const chiamata = servizi([
    {
      dominio: "climate",
      servizio: "set_temperature",
      dati: { entity: e.entity, temperature: nuovo },
    },
  ]);
  const spento = e.stato === "off" ? dire(l, " (adesso è spento)", " (it's off right now)") : "";
  const fatto = dire(
    l,
    `Fatto: ${e.nome} a ${gradi(nuovo, l, u)}.`,
    `Done: ${e.nome} set to ${gradi(nuovo, l, u)}.`,
  );
  return {
    testo:
      attuale !== null && attuale !== nuovo
        ? dire(
            l,
            `Porto ${e.nome} da ${gradi(attuale, l, u)} a ${gradi(nuovo, l, u)}${spento}?`,
            `Set ${e.nome} from ${gradi(attuale, l, u)} to ${gradi(nuovo, l, u)}${spento}?`,
          )
        : attuale === nuovo
          ? dire(
              l,
              `${e.nome} è già a ${gradi(nuovo, l, u)}.`,
              `${e.nome} is already set to ${gradi(nuovo, l, u)}.`,
            )
          : dire(
              l,
              `Metto ${e.nome} a ${gradi(nuovo, l, u)}${spento}?`,
              `Set ${e.nome} to ${gradi(nuovo, l, u)}${spento}?`,
            ),
    soggetto: [e.entity],
    inAttesa: attuale === nuovo ? null : { servizi: chiamata, fatto },
    chips:
      attuale === nuovo
        ? []
        : [
            fai(
              dire(l, `Sì, ${gradi(nuovo, l, "°")}`, `Yes, ${gradi(nuovo, l, "°")}`),
              chiamata,
              fatto,
            ),
            annulla(l),
          ],
  };
};

RISPOSTE.stato_dispositivo = (c, s) => {
  const l = c.lingua;
  const e = c.dispositivo;
  if (!e) return null;
  const a = e.attributi || {};
  let stato;
  if (e.dominio === "climate") {
    const t = numero(a.current_temperature);
    const obiettivo = numero(a.temperature);
    const modo =
      e.stato === "off"
        ? dire(l, "spento", "off")
        : dire(l, `acceso (${e.stato})`, `on (${e.stato})`);
    stato = `${modo}${t !== null ? dire(l, `, in stanza ${gradi(t, l)}`, `, room at ${gradi(t, l)}`) : ""}${obiettivo !== null && e.stato !== "off" ? dire(l, `, impostato a ${gradi(obiettivo, l)}`, `, set to ${gradi(obiettivo, l)}`) : ""}`;
  } else if (e.dominio === "cover") {
    const pos = numero(a.current_position);
    stato =
      e.stato === "closed"
        ? dire(l, "chiuso", "closed")
        : pos !== null && pos < 100
          ? dire(l, `aperto ${alPercento(pos, l)}`, `${pos}% open`)
          : dire(l, "aperto", "open");
  } else if (e.dominio === "lock") {
    stato =
      e.stato === "locked"
        ? dire(l, "chiuso a chiave", "locked")
        : dire(l, "sbloccato", "unlocked");
  } else if (e.dominio === "binary_sensor") {
    stato =
      e.stato === "on"
        ? dire(l, "aperto / attivo", "open / active")
        : dire(l, "chiuso / a riposo", "closed / idle");
  } else if (e.stato === "on") stato = dire(l, "acceso", "on");
  else if (e.stato === "off") stato = dire(l, "spento", "off");
  else if (e.stato === "unavailable") stato = dire(l, "non raggiungibile", "unavailable");
  else {
    const unita = pulito(a.unit_of_measurement);
    stato = `${e.stato}${unita ? ` ${unita}` : ""}`;
  }
  const da =
    e.daQuando !== null && e.daQuando >= MINUTO
      ? dire(l, ` (da ${durata(e.daQuando, l)})`, ` (for ${durata(e.daQuando, l)})`)
      : "";
  const chips = [];
  if (
    e.comandabile &&
    ["light", "switch", "fan", "input_boolean", "media_player"].includes(e.dominio)
  ) {
    const accendi = !ACCESO(e);
    const chiamata = servizi([
      {
        dominio: e.dominio,
        servizio: accendi ? "turn_on" : "turn_off",
        dati: { entity: e.entity },
      },
    ]);
    chips.push(
      fai(
        accendi ? dire(l, "Accendi", "Turn on") : dire(l, "Spegni", "Turn off"),
        chiamata,
        accendi
          ? dire(l, `Fatto: ${e.nome} acceso.`, `Done: ${e.nome} on.`)
          : dire(l, `Fatto: ${e.nome} spento.`, `Done: ${e.nome} off.`),
      ),
    );
  }
  return { testo: `${e.nome}: ${stato}${da}.`, soggetto: [e.entity], chips };
};

/* ── l'energia ───────────────────────────────────────────────────────────── */

const kwh = (v, l) => `${cifra(v, v >= 100 ? 0 : 1, l)} kWh`;

RISPOSTE.energia = (c, s) => {
  const l = c.lingua;
  const e = s.energia || {};
  const o = s.energiaOggi || {};
  const vuoleOggi =
    c.quando?.giorno === 0 || /\b(consumato|prodott\w*|oggi|today|so far|finora)\b/.test(c.testo);
  if (vuoleOggi && (o.consumo !== null || o.prelievo !== null || o.produzione !== null)) {
    const pezzi = [];
    if (o.consumo !== null)
      pezzi.push(
        dire(
          l,
          `Oggi la casa ha consumato ${kwh(o.consumo, l)}`,
          `Today the house has used ${kwh(o.consumo, l)}`,
        ),
      );
    if (o.prelievo !== null)
      pezzi.push(
        pezzi.length
          ? dire(l, `${kwh(o.prelievo, l)} presi dalla rete`, `${kwh(o.prelievo, l)} from the grid`)
          : dire(
              l,
              `Oggi hai preso dalla rete ${kwh(o.prelievo, l)}`,
              `Today you've drawn ${kwh(o.prelievo, l)} from the grid`,
            ),
      );
    let testo = `${pezzi.join(": ")}.`;
    if (o.produzione !== null)
      testo += dire(
        l,
        ` Il fotovoltaico ha prodotto ${kwh(o.produzione, l)}.`,
        ` Solar has produced ${kwh(o.produzione, l)}.`,
      );
    if (o.immissione !== null && o.immissione > 0)
      testo += dire(
        l,
        ` Ceduti alla rete: ${kwh(o.immissione, l)}.`,
        ` Exported: ${kwh(o.immissione, l)}.`,
      );
    return {
      testo: testo.replace(/^\./, "").trim(),
      chips: [
        chiedi(
          dire(l, "E adesso?", "And right now?"),
          dire(l, "quanto consuma la casa adesso", "power usage right now"),
        ),
      ],
    };
  }
  if (e.casa === null && e.rete === null && e.solare === null)
    return {
      testo: vuoleOggi
        ? dire(
            l,
            "Non ho i totali di oggi: configura l'Energia e te li dico.",
            "I don't have today's totals: set up Energy and I'll tell you.",
          )
        : dire(
            l,
            "Non ho letture dell'energia: configura la pagina Energia e te lo dico.",
            "I have no energy readings: set up the Energy page and I'll tell you.",
          ),
    };
  const pezzi = [];
  if (vuoleOggi) pezzi.push(dire(l, "Non ho i totali di oggi.", "I don't have today's totals."));
  if (e.casa !== null)
    pezzi.push(
      dire(
        l,
        `Adesso la casa consuma ${potenza(e.casa, l)}.`,
        `The house is using ${potenza(e.casa, l)} right now.`,
      ),
    );
  const fonti = [];
  if (e.solare !== null && e.solare > 20)
    fonti.push(
      dire(l, `${potenza(e.solare, l)} dal fotovoltaico`, `${potenza(e.solare, l)} from solar`),
    );
  if (e.batteria !== null && e.batteria > 20)
    fonti.push(
      dire(
        l,
        `${potenza(e.batteria, l)} dalla batteria`,
        `${potenza(e.batteria, l)} from the battery`,
      ),
    );
  if (e.rete !== null && e.rete > 20)
    fonti.push(dire(l, `${potenza(e.rete, l)} dalla rete`, `${potenza(e.rete, l)} from the grid`));
  if (fonti.length)
    pezzi.push(dire(l, `Arrivano ${elencoNomi(fonti, l)}.`, `Coming in: ${elencoNomi(fonti, l)}.`));
  if (e.rete !== null && e.rete < -20)
    pezzi.push(
      dire(
        l,
        `Stai cedendo ${potenza(e.rete, l)} alla rete.`,
        `You're exporting ${potenza(e.rete, l)} to the grid.`,
      ),
    );
  return {
    testo: pezzi.join(" "),
    chips: [
      ...(o.consumo !== null || o.prelievo !== null
        ? [
            chiedi(
              dire(l, "E oggi in tutto?", "And today in total?"),
              dire(l, "quanto ho consumato oggi", "energy used today"),
            ),
          ]
        : []),
      ...(e.solare !== null
        ? [
            chiedi(
              dire(l, "Fotovoltaico", "Solar"),
              dire(l, "quanto produce il fotovoltaico", "solar production"),
            ),
          ]
        : []),
    ],
  };
};

RISPOSTE.solare = (c, s) => {
  const l = c.lingua;
  const e = s.energia || {};
  const o = s.energiaOggi || {};
  if (e.solare === null && o.produzione === null)
    return {
      testo: dire(l, "Non ho un fotovoltaico configurato.", "There's no solar configured."),
    };
  const oggi =
    o.produzione !== null
      ? dire(
          l,
          ` Oggi ha prodotto ${kwh(o.produzione, l)}.`,
          ` Today it has produced ${kwh(o.produzione, l)}.`,
        )
      : "";
  if (e.solare === null)
    return {
      testo: dire(
        l,
        `Il fotovoltaico oggi ha prodotto ${kwh(o.produzione, l)}.`,
        `Solar has produced ${kwh(o.produzione, l)} today.`,
      ),
    };
  if (e.solare <= 20)
    return {
      testo: `${dire(l, "Il fotovoltaico adesso è fermo.", "Solar isn't producing right now.")}${oggi}`,
    };
  const avanza =
    e.casa !== null && e.solare - e.casa > 100
      ? dire(
          l,
          ` Ne avanzano ${potenza(e.solare - e.casa, l)}: è un buon momento per la lavatrice.`,
          ` ${potenza(e.solare - e.casa, l)} to spare: a good time for the washing machine.`,
        )
      : "";
  return {
    testo: `${dire(l, `Il fotovoltaico sta producendo ${potenza(e.solare, l)}.`, `Solar is producing ${potenza(e.solare, l)}.`)}${oggi}${avanza}`,
  };
};

RISPOSTE.batteria_casa = (c, s) => {
  const l = c.lingua;
  const e = s.energia || {};
  if (e.soc === null && e.batteria === null)
    return {
      testo: dire(
        l,
        "Non ho una batteria di casa configurata.",
        "There's no home battery configured.",
      ),
    };
  const livello = e.soc !== null ? dire(l, alPercento(e.soc, l), `at ${Math.round(e.soc)}%`) : "";
  let flusso = "";
  if (e.batteria !== null && e.batteria < -20)
    flusso = dire(
      l,
      `si sta caricando (${potenza(e.batteria, l)})`,
      `charging (${potenza(e.batteria, l)})`,
    );
  else if (e.batteria !== null && e.batteria > 20)
    flusso = dire(
      l,
      `si sta scaricando (${potenza(e.batteria, l)})`,
      `discharging (${potenza(e.batteria, l)})`,
    );
  else if (e.batteria !== null) flusso = dire(l, "è ferma", "idle");
  const pezzi = [livello, flusso].filter(Boolean).join(dire(l, " e ", " and "));
  return { testo: dire(l, `La batteria di casa è ${pezzi}.`, `The home battery is ${pezzi}.`) };
};

/* ── le macchine, l'auto, le telecamere ──────────────────────────────────── */

RISPOSTE.elettrodomestici = (c, s) => {
  const l = c.lingua;
  const tutti = elenco(s.elettrodomestici);
  if (!tutti.length)
    return {
      testo: dire(l, "Non ho elettrodomestici configurati.", "There are no appliances configured."),
    };
  const f = frase(c.testo);
  /* Quello nominato: per nome, o per tipo («la lavatrice» trova la macchina
   * di tipo lavatrice anche se si chiama «Bosch»). */
  const tipi = {
    lavatrice: /^(lavatric|washer|washing|bucato)/,
    lavastoviglie: /^(lavastovigli|dishwasher|piatti|dishes)/,
    asciugatrice: /^(asciugatric|asciugabianch|dryer)/,
    forno: /^(forn|oven)/,
  };
  const chiesti = tutti.filter((a) => {
    if (nomeNellaFrase(a.nome, f).tutte) return true;
    const re = tipi[a.tipo] || null;
    if (re && f.parole.some((p) => re.test(p))) return true;
    return Object.entries(tipi).some(
      ([tipo, r]) =>
        f.parole.some((p) => r.test(p)) && new RegExp(tipo.slice(0, 6), "i").test(a.nome),
    );
  });
  const detto = (a) => {
    if (a.stato === "running") {
      const resta = a.restano !== null ? a.restano * 1000 : null;
      const fine = resta !== null ? s.adesso + resta : a.prontaAlle;
      const quando =
        resta !== null && resta > 0
          ? dire(
              l,
              `: mancano ${durata(resta, l)}, finisce alle ${oraDi(fine)}`,
              `: ${durata(resta, l)} left, done at ${oraDi(fine)}`,
            )
          : a.prontaAlle
            ? dire(l, `: pronta alle ${oraDi(a.prontaAlle)}`, `: ready at ${oraDi(a.prontaAlle)}`)
            : "";
      const fase = a.fase ? ` (${a.fase})` : "";
      return dire(
        l,
        `${a.nome} sta lavorando${fase}${quando}`,
        `${a.nome} is running${fase}${quando}`,
      );
    }
    return dire(l, `${a.nome} è ferma`, `${a.nome} is idle`);
  };
  if (chiesti.length) return { testo: `${chiesti.map(detto).join(". ")}.` };
  const accesi = tutti.filter((a) => a.stato === "running");
  if (!accesi.length)
    return {
      testo: dire(
        l,
        "Nessun elettrodomestico è in funzione adesso.",
        "No appliance is running right now.",
      ),
    };
  return { testo: `${accesi.map(detto).join(". ")}.` };
};

RISPOSTE.auto = (c, s) => {
  const l = c.lingua;
  const vetture = elenco(s.auto);
  if (!vetture.length)
    return { testo: dire(l, "Non ho un'auto configurata.", "There's no car configured.") };
  const f = frase(c.testo);
  const nominate = vetture.filter((v) => v.nome && nomeNellaFrase(v.nome, f).tutte);
  const quali = nominate.length ? nominate : vetture;
  const righe = quali.map((v) => {
    const nome = v.nome || dire(l, "L'auto", "The car");
    const pezzi = [];
    if (v.percentuale !== null)
      pezzi.push(
        dire(l, `è ${alPercento(v.percentuale, l)}`, `is at ${Math.round(v.percentuale)}%`),
      );
    if (v.km !== null)
      pezzi.push(
        dire(
          l,
          `${cifra(Math.round(v.km), 0, l)} km di autonomia`,
          `${cifra(Math.round(v.km), 0, l)} km range`,
        ),
      );
    let testo = pezzi.length
      ? `${nome} ${pezzi.join(dire(l, ", ", ", "))}`
      : dire(l, `${nome}: non ho letture`, `${nome}: no readings`);
    if (v.inCarica)
      testo += v.fine
        ? dire(l, `, in carica (${v.fine})`, `, charging (${v.fine})`)
        : dire(l, ", in carica", ", charging");
    return testo;
  });
  return { testo: `${righe.join(". ")}.` };
};

RISPOSTE.telecamera = (c, s) => {
  const l = c.lingua;
  const tutte = elenco(s.telecamere);
  if (!tutte.length)
    return { testo: dire(l, "Non ho telecamere configurate.", "There are no cameras configured.") };
  let scelta = c.telecamera;
  if (!scelta && c.stanza)
    scelta =
      tutte.find((t) => stessaStanza(t.area, c.stanza) || stessaStanza(t.nome, c.stanza)) || null;
  if (!scelta && tutte.length === 1) scelta = tutte[0];
  if (!scelta)
    return {
      testo: dire(l, "Quale telecamera?", "Which camera?"),
      chips: tutte.slice(0, 6).map((t) => telecamera(t.nome, t.entity)),
    };
  return {
    testo: dire(l, `Ecco ${scelta.nome}.`, `Here's ${scelta.nome}.`),
    telecamera: scelta.entity,
    chips: tutte
      .filter((t) => t.entity !== scelta.entity)
      .slice(0, 3)
      .map((t) => telecamera(t.nome, t.entity)),
  };
};

/* ── l'agenda e i rifiuti ────────────────────────────────────────────────── */

RISPOSTE.calendario = (c, s) => {
  const l = c.lingua;
  const eventi = elenco(s.eventi);
  if (!eventi.length && !s.eventi)
    return { testo: dire(l, "Non ho un calendario collegato.", "There's no calendar connected.") };
  const giorno = c.quando?.giorno;
  const detto = (e) =>
    e.tuttoIlGiorno
      ? dire(l, `${e.titolo} (tutto il giorno)`, `${e.titolo} (all day)`)
      : dire(l, `alle ${oraDi(e.inizio)} ${e.titolo}`, `${e.titolo} at ${oraDi(e.inizio)}`);
  if (giorno !== null && giorno !== undefined) {
    const quel = eventi.filter(
      (e) =>
        giorniDa(s.adesso, e.inizio) === giorno ||
        (e.tuttoIlGiorno &&
          giorniDa(s.adesso, e.inizio) <= giorno &&
          giorniDa(s.adesso, e.fine - 1) >= giorno),
    );
    const quale = giornoDetto(s.adesso, s.adesso + giorno * GIORNO, l);
    const daOra =
      giorno === 0 ? quel.filter((e) => e.tuttoIlGiorno || (e.fine || e.inizio) >= s.adesso) : quel;
    if (!daOra.length)
      return {
        testo: dire(
          l,
          `${maiuscola(quale)} non hai niente in calendario.`,
          `Nothing on your calendar ${quale}.`,
        ),
        chips:
          giorno === 0
            ? [
                chiedi(
                  dire(l, "E domani?", "And tomorrow?"),
                  dire(l, "che impegni ho domani", "my calendar tomorrow"),
                ),
              ]
            : [],
      };
    return {
      testo: dire(
        l,
        `${maiuscola(quale)} hai ${daOra.length === 1 ? "un impegno" : `${daOra.length} impegni`}: ${elencoNomi(daOra.map(detto), l, 5)}.`,
        `${maiuscola(quale)} you have ${daOra.length === 1 ? "one event" : `${daOra.length} events`}: ${elencoNomi(daOra.map(detto), l, 5)}.`,
      ),
      chips:
        giorno === 0
          ? [
              chiedi(
                dire(l, "E domani?", "And tomorrow?"),
                dire(l, "che impegni ho domani", "my calendar tomorrow"),
              ),
            ]
          : [],
    };
  }
  const prossimi = eventi
    .filter((e) => (e.fine || e.inizio) >= s.adesso && e.inizio - s.adesso <= 7 * GIORNO)
    .slice(0, 3);
  if (!prossimi.length)
    return {
      testo: dire(
        l,
        "Non vedo impegni nei prossimi sette giorni.",
        "Nothing on your calendar for the next seven days.",
      ),
    };
  const righe = prossimi.map((e) => `${giornoDetto(s.adesso, e.inizio, l)} ${detto(e)}`);
  return {
    testo: dire(
      l,
      `I prossimi impegni: ${elencoNomi(righe, l)}.`,
      `Coming up: ${elencoNomi(righe, l)}.`,
    ),
  };
};

RISPOSTE.rifiuti = (c, s) => {
  const l = c.lingua;
  const righe = elenco(s.rifiuti).filter((r) => r.nome);
  if (!righe.length)
    return {
      testo: dire(l, "Non ho il calendario dei rifiuti.", "There's no waste collection schedule."),
    };
  const giorniDi = (r) => r.giorni ?? (r.quando === "oggi" ? 0 : r.quando === "domani" ? 1 : null);
  const giorno = c.quando?.giorno;
  const stasera = c.quando?.sera;
  let quel = null;
  if (giorno === 1 || stasera) quel = 1;
  else if (giorno !== null && giorno !== undefined) quel = giorno;
  /* «quando passa la plastica?»: quella, non il prossimo ritiro qualunque. */
  const f = frase(c.testo);
  const nominati = righe.filter((r) => nomeNellaFrase(r.nome, f).tutte);
  if (nominati.length && quel === null)
    return {
      testo: `${nominati
        .map((r) => {
          const g = giorniDi(r);
          if (g === null || g < 0)
            return dire(l, `${r.nome}: non so quando passa`, `${r.nome}: I don't know when`);
          const quando = giornoDetto(s.adesso, s.adesso + g * GIORNO, l);
          return dire(l, `${r.nome} passa ${quando}`, `${r.nome} is collected ${quando}`);
        })
        .join(
          ". ",
        )}.${nominati.some((r) => giorniDi(r) === 1) ? dire(l, " Stasera portala fuori.", " Put it out tonight.") : ""}`,
    };
  if (quel !== null) {
    const voci = righe.filter((r) => giorniDi(r) === quel);
    const quando = giornoDetto(s.adesso, s.adesso + quel * GIORNO, l);
    if (!voci.length) {
      const prossimo = righe
        .filter((r) => giorniDi(r) !== null && giorniDi(r) >= 0)
        .sort((a, b) => giorniDi(a) - giorniDi(b))[0];
      return {
        testo: dire(
          l,
          `${maiuscola(quando)} non passa niente.${prossimo ? ` Il prossimo ritiro: ${prossimo.nome}, ${giornoDetto(s.adesso, s.adesso + giorniDi(prossimo) * GIORNO, l)}.` : ""}`,
          `No collection ${quando}.${prossimo ? ` Next: ${prossimo.nome}, ${giornoDetto(s.adesso, s.adesso + giorniDi(prossimo) * GIORNO, l)}.` : ""}`,
        ),
      };
    }
    const nomi = elencoNomi(
      voci.map((r) => r.nome),
      l,
    );
    const consiglio = quel === 1 ? dire(l, " Stasera portalo fuori.", " Put it out tonight.") : "";
    return {
      testo: dire(
        l,
        `${maiuscola(quando)} ${voci.length === 1 ? "passa" : "passano"}: ${nomi}.${consiglio}`,
        `${maiuscola(quando)}: ${nomi}.${consiglio}`,
      ),
    };
  }
  const ordinati = righe
    .filter((r) => giorniDi(r) !== null && giorniDi(r) >= 0)
    .sort((a, b) => giorniDi(a) - giorniDi(b));
  if (!ordinati.length)
    return {
      testo: dire(
        l,
        `Prossimi ritiri: ${elencoNomi(
          righe.map((r) => r.nome),
          l,
        )}.`,
        `Next collections: ${elencoNomi(
          righe.map((r) => r.nome),
          l,
        )}.`,
      ),
    };
  const primo = giorniDi(ordinati[0]);
  const stessi = ordinati.filter((r) => giorniDi(r) === primo);
  const quando = giornoDetto(s.adesso, s.adesso + primo * GIORNO, l);
  const poi = ordinati.find((r) => giorniDi(r) > primo);
  return {
    testo: dire(
      l,
      `Il prossimo ritiro è ${quando}: ${elencoNomi(
        stessi.map((r) => r.nome),
        l,
      )}.${poi ? ` Poi ${poi.nome}, ${giornoDetto(s.adesso, s.adesso + giorniDi(poi) * GIORNO, l)}.` : ""}`,
      `Next collection ${quando}: ${elencoNomi(
        stessi.map((r) => r.nome),
        l,
      )}.${poi ? ` Then ${poi.nome}, ${giornoDetto(s.adesso, s.adesso + giorniDi(poi) * GIORNO, l)}.` : ""}`,
    ),
  };
};

/* ── la manutenzione ─────────────────────────────────────────────────────── */

RISPOSTE.batterie_basse = (c, s) => {
  const l = c.lingua;
  const basse = elenco(s.batterieBasse);
  if (!basse.length)
    return { testo: dire(l, "Nessuna batteria è quasi scarica.", "No batteries are running low.") };
  const nomi = elencoNomi(
    basse.map((b) => (b.livello !== null ? `${b.nome} (${Math.round(b.livello)}%)` : b.nome)),
    l,
    5,
  );
  return {
    testo:
      basse.length === 1
        ? dire(l, `Una batteria è quasi scarica: ${nomi}.`, `One battery is low: ${nomi}.`)
        : dire(
            l,
            `${basse.length} batterie sono quasi scariche: ${nomi}.`,
            `${basse.length} batteries are low: ${nomi}.`,
          ),
  };
};

RISPOSTE.non_rispondono = (c, s) => {
  const l = c.lingua;
  const muti = elenco(s.nonRispondono);
  if (!muti.length)
    return { testo: dire(l, "Tutti i dispositivi rispondono.", "All devices are responding.") };
  const nomi = elencoNomi(
    muti.map((m) => m.nome),
    l,
    5,
  );
  return {
    testo:
      muti.length === 1
        ? dire(l, `Un dispositivo non risponde: ${nomi}.`, `One device isn't responding: ${nomi}.`)
        : dire(
            l,
            `${muti.length} dispositivi non rispondono: ${nomi}.`,
            `${muti.length} devices aren't responding: ${nomi}.`,
          ),
  };
};

RISPOSTE.aggiornamenti = (c, s) => {
  const l = c.lingua;
  const voci = elenco(s.aggiornamenti);
  if (!voci.length) return { testo: dire(l, "È tutto aggiornato.", "Everything is up to date.") };
  const nomi = elencoNomi(
    voci.map((u) => (u.versione ? `${u.nome} (${u.versione})` : u.nome)),
    l,
    4,
  );
  return {
    testo:
      voci.length === 1
        ? dire(l, `C'è un aggiornamento: ${nomi}.`, `There's one update: ${nomi}.`)
        : dire(
            l,
            `Ci sono ${voci.length} aggiornamenti: ${nomi}.`,
            `There are ${voci.length} updates: ${nomi}.`,
          ),
  };
};

/* ── la risposta ─────────────────────────────────────────────────────────── */

/* Gli intenti che non cambiano di cosa si parla: dopo un «grazie» o una
 * conferma, «e in camera?» vale ancora per la domanda di prima. */
const DI_PASSAGGIO = new Set(["saluto", "aiuto", "conferma", "annulla", "codice"]);

/* ── i comandi di tutti i giorni ─────────────────────────────────────────── */

/* Quello che una luce sa fare, da come la descrive Home Assistant. Senza la
 * descrizione si prova: una luce che non si regola si accende e basta. */
const modiDellaLuce = (e) => elenco(e.attributi?.supported_color_modes).map(pulito);
const siRegola = (e) => {
  const modi = modiDellaLuce(e);
  return e.dominio === "light" && (!modi.length || modi.some((m) => m !== "onoff"));
};
const haIColori = (e) =>
  modiDellaLuce(e).some((m) => ["hs", "rgb", "rgbw", "rgbww", "xy"].includes(m));
const haIToni = (e) => haIColori(e) || modiDellaLuce(e).includes("color_temp");
/* Quanto e' forte adesso, da 0 a 100; `null` se e' spenta o non lo dice. */
const fortezza = (e) => {
  const b = numero(e.attributi?.brightness);
  return ACCESO(e) && b !== null ? Math.max(1, Math.round((b / 255) * 100)) : null;
};

/* Quanto si alza o si abbassa una luce con «più luce» e «meno luce». */
const PASSO_DELLA_LUCE = 20;

const accendiLuci = (voci, dati) =>
  servizi(
    voci.map((e) => ({
      dominio: "light",
      servizio: "turn_on",
      dati: { entity: e.entity, ...dati },
    })),
  );

/* Come si dicono le luci su cui si agisce: una per nome, tante contate. */
function luciNominate(voci, c, l) {
  if (voci.length === 1) return nomeCompleto(voci[0], l);
  const dove = c.stanza ? ` ${inStanza(c.stanza, l)}` : "";
  return `${quante(voci.length, ["light"], l)}${dove}`;
}

/**
 * I tasti sotto una luce appena accesa o regolata: tre livelli e «Spegni».
 * Restano sotto la risposta dopo ogni tocco, cosi' la luce si aggiusta a
 * colpi di dito senza riscrivere niente.
 */
function tastiDellaLuce(voci, l) {
  const regolabili = voci.filter(siRegola);
  const nome = voci.length === 1 ? nomeCompleto(voci[0], l) : quante(voci.length, ["light"], l);
  const livelli = regolabili.length
    ? [20, 50, 100].map((pct) =>
        fai(
          `${pct}%`,
          accendiLuci(regolabili, { brightness_pct: pct }),
          dire(l, `Fatto: ${nome} ${alPercento(pct, l)}.`, `Done: ${nome} at ${pct}%.`),
          false,
          { resta: true },
        ),
      )
    : [];
  return [
    ...livelli,
    fai(
      dire(l, "Spegni", "Turn off"),
      servizi(
        voci.map((e) => ({ dominio: e.dominio, servizio: "turn_off", dati: { entity: e.entity } })),
      ),
      dire(l, `Fatto: ho spento ${nome}.`, `Done: turned off ${nome}.`),
      false,
      { resta: true },
    ),
  ];
}

RISPOSTE.luce_regola = (c, s, m) => {
  const l = c.lingua;
  const scelta = bersagliDel({ ...c, categoria: "luci" }, s, m, ["light"]);
  if (scelta.quali) {
    if (!scelta.quali.length)
      return {
        testo: dire(l, "Non conosco luci da regolare.", "I don't know any lights to adjust."),
      };
    const coda = c.colore
      ? dire(l, c.colore.it, c.colore.en)
      : c.tono
        ? dire(l, c.tono.it, c.tono.en)
        : c.percento
          ? dire(l, alPercento(c.percento, l), `at ${c.percento}%`)
          : "";
    return {
      testo: dire(l, "Quale luce?", "Which light?"),
      chips: scelta.quali.slice(0, 6).map((e) => {
        const etichetta = `${e.nome}${e.area && !stessaStanza(e.nome, e.area) ? ` · ${e.area}` : ""}`;
        if (coda)
          return chiedi(etichetta, dire(l, `metti ${e.nome} ${coda}`, `set ${e.nome} ${coda}`));
        return chiedi(
          etichetta,
          c.direzione > 0
            ? dire(l, `alza ${e.nome}`, `raise ${e.nome}`)
            : dire(l, `abbassa ${e.nome}`, `lower ${e.nome}`),
        );
      }),
    };
  }
  let voci = scelta.bersagli || [];
  /* «abbassa le luci», senza dire dove: quelle accese. Regolare una luce
   * spenta la accende, e nessuno ha chiesto di accendere tutta la casa. */
  const tante = voci.length > 1 && !c.stanza;
  if (tante) voci = voci.filter(ACCESO);
  if (!voci.length)
    return {
      testo: tante
        ? dire(l, "Non c'è nessuna luce accesa da regolare.", "No lights are on to adjust.")
        : c.stanza
          ? dire(l, `In ${c.stanza} non conosco luci.`, `I don't know any lights in ${c.stanza}.`)
          : dire(l, "Non trovo quella luce.", "I can't find that light."),
    };
  const nome = luciNominate(voci, c, l);
  const soggetto = voci.map((e) => e.entity);

  /* Il colore e la luce calda o fredda. */
  if (c.colore || c.tono) {
    const capaci = voci.filter(c.colore ? haIColori : haIToni);
    const detto = c.colore ? dire(l, c.colore.it, c.colore.en) : dire(l, c.tono.it, c.tono.en);
    if (!capaci.length)
      return {
        testo: c.colore
          ? dire(
              l,
              `${maiuscola(nome)} non cambia colore: posso solo accenderla, spegnerla o regolarla.`,
              `${maiuscola(nome)} can't change colour: I can only turn it on, off or dim it.`,
            )
          : dire(
              l,
              `${maiuscola(nome)} ha una luce sola: non si fa più calda o più fredda.`,
              `${maiuscola(nome)} has one white only: it can't go warmer or cooler.`,
            ),
        soggetto,
        chips: tastiDellaLuce(voci, l),
      };
    const chiamata = accendiLuci(
      capaci,
      c.colore ? { rgb_color: c.colore.rgb } : { color_temp_kelvin: c.tono.kelvin },
    );
    const cosa = luciNominate(capaci, c, l);
    const fatto = c.colore
      ? dire(l, `Fatto: ${cosa} di colore ${detto}.`, `Done: ${cosa} set to ${detto}.`)
      : dire(l, `Fatto: ${cosa} con la luce ${detto}.`, `Done: ${cosa} set to ${detto} white.`);
    const poi = tastiDellaLuce(capaci, l);
    return {
      testo: c.colore
        ? dire(l, `Metto ${cosa} di colore ${detto}?`, `Set ${cosa} to ${detto}?`)
        : dire(l, `Metto ${cosa} con la luce ${detto}?`, `Set ${cosa} to ${detto} white?`),
      soggetto: capaci.map((e) => e.entity),
      inAttesa: { servizi: chiamata, fatto, poi },
      chips: [
        fai(dire(l, `Sì, ${detto}`, `Yes, ${detto}`), chiamata, fatto, false, { poi }),
        annulla(l),
      ],
    };
  }

  /* Quanto forte. */
  const regolabili = voci.filter(siRegola);
  if (!regolabili.length)
    return {
      testo: dire(
        l,
        `${maiuscola(nome)} non si regola: si accende e si spegne soltanto.`,
        `${maiuscola(nome)} can't be dimmed: it only turns on and off.`,
      ),
      soggetto,
      chips: tastiDellaLuce(voci, l),
    };
  const cosa = luciNominate(regolabili, c, l);
  let chiamata = null;
  let domanda = "";
  let fatto = "";
  let si = "";
  if (c.percento) {
    const pct = c.percento;
    chiamata = accendiLuci(regolabili, { brightness_pct: pct });
    domanda = dire(l, `Metto ${cosa} ${alPercento(pct, l)}?`, `Set ${cosa} to ${pct}%?`);
    fatto = dire(l, `Fatto: ${cosa} ${alPercento(pct, l)}.`, `Done: ${cosa} at ${pct}%.`);
    si = dire(l, `Sì, ${alPercento(pct, l)}`, `Yes, ${pct}%`);
  } else {
    const su = c.direzione > 0;
    const adesso = regolabili.length === 1 ? fortezza(regolabili[0]) : null;
    if (!su && regolabili.every((e) => !ACCESO(e)))
      return {
        testo:
          regolabili.length === 1
            ? dire(l, `${maiuscola(cosa)} è già spenta.`, `${maiuscola(cosa)} is already off.`)
            : dire(l, "Sono già spente.", "They're already off."),
        soggetto,
      };
    if (adesso !== null) {
      const meta = Math.max(5, Math.min(100, adesso + (su ? PASSO_DELLA_LUCE : -PASSO_DELLA_LUCE)));
      if (meta === adesso)
        return {
          testo: su
            ? dire(
                l,
                `${maiuscola(cosa)} è già al massimo.`,
                `${maiuscola(cosa)} is already at full.`,
              )
            : dire(
                l,
                `${maiuscola(cosa)} è già al minimo.`,
                `${maiuscola(cosa)} is already at minimum.`,
              ),
          soggetto,
          chips: tastiDellaLuce(regolabili, l),
        };
      chiamata = accendiLuci(regolabili, { brightness_pct: meta });
      domanda = su
        ? dire(
            l,
            `Alzo ${cosa} ${alPercento(meta, l)}? Adesso è ${alPercento(adesso, l)}.`,
            `Raise ${cosa} to ${meta}%? It's at ${adesso}% now.`,
          )
        : dire(
            l,
            `Abbasso ${cosa} ${alPercento(meta, l)}? Adesso è ${alPercento(adesso, l)}.`,
            `Lower ${cosa} to ${meta}%? It's at ${adesso}% now.`,
          );
      fatto = dire(l, `Fatto: ${cosa} ${alPercento(meta, l)}.`, `Done: ${cosa} at ${meta}%.`);
      si = dire(l, `Sì, ${alPercento(meta, l)}`, `Yes, ${meta}%`);
    } else {
      chiamata = accendiLuci(regolabili, {
        brightness_step_pct: su ? PASSO_DELLA_LUCE : -PASSO_DELLA_LUCE,
      });
      domanda = su
        ? dire(l, `Alzo ${cosa} di un po'?`, `Raise ${cosa} a bit?`)
        : dire(l, `Abbasso ${cosa} di un po'?`, `Lower ${cosa} a bit?`);
      fatto = su
        ? dire(l, `Fatto: ho alzato ${cosa}.`, `Done: raised ${cosa}.`)
        : dire(l, `Fatto: ho abbassato ${cosa}.`, `Done: lowered ${cosa}.`);
      si = su ? dire(l, "Sì, alza", "Yes, raise") : dire(l, "Sì, abbassa", "Yes, lower");
    }
  }
  const poi = tastiDellaLuce(regolabili, l);
  return {
    testo: domanda,
    soggetto: regolabili.map((e) => e.entity),
    inAttesa: { servizi: chiamata, fatto, poi },
    chips: [fai(si, chiamata, fatto, false, { poi }), annulla(l)],
  };
};

/* ── la musica e la tv ───────────────────────────────────────────────────── */

const SUONA = (e) => ["playing", "paused", "buffering", "on"].includes(e.stato);

/* I tasti sotto un lettore: il volume a colpi di dito, e pausa o riprendi. */
function tastiDelLettore(voci, l) {
  const nome = elencoNomi(
    voci.map((e) => e.nome),
    l,
    2,
  );
  const su = (servizio) =>
    servizi(voci.map((e) => ({ dominio: "media_player", servizio, dati: { entity: e.entity } })));
  return [
    fai(
      dire(l, "Volume −", "Volume −"),
      su("volume_down"),
      dire(l, `Fatto: volume più basso su ${nome}.`, `Done: volume down on ${nome}.`),
      false,
      { resta: true },
    ),
    fai(
      dire(l, "Volume +", "Volume +"),
      su("volume_up"),
      dire(l, `Fatto: volume più alto su ${nome}.`, `Done: volume up on ${nome}.`),
      false,
      { resta: true },
    ),
    fai(
      dire(l, "Pausa", "Pause"),
      su("media_pause"),
      dire(l, `Fatto: ${nome} in pausa.`, `Done: ${nome} paused.`),
      false,
      { resta: true },
    ),
    fai(
      dire(l, "Riprendi", "Resume"),
      su("media_play"),
      dire(l, `Fatto: ${nome} riparte.`, `Done: ${nome} resumed.`),
      false,
      { resta: true },
    ),
  ];
}

/* Come si riscrive la domanda con il nome del lettore, per «Quale?». */
function domandaDelLettore(c, nome, l) {
  switch (c.azione) {
    case "pausa":
      return dire(l, `metti in pausa ${nome}`, `pause ${nome}`);
    case "riprendi":
      return dire(l, `riprendi la musica su ${nome}`, `resume music on ${nome}`);
    case "successiva":
      return dire(l, `prossima canzone su ${nome}`, `next song on ${nome}`);
    case "precedente":
      return dire(l, `canzone precedente su ${nome}`, `previous song on ${nome}`);
    case "muto":
      return dire(l, `metti in muto ${nome}`, `mute ${nome}`);
    case "smuta":
      return dire(l, `togli il muto a ${nome}`, `unmute ${nome}`);
    default:
      if (c.valore !== null && c.valore !== undefined)
        return dire(
          l,
          `volume di ${nome} al ${Math.round(c.valore)}`,
          `volume of ${nome} to ${Math.round(c.valore)}`,
        );
      return c.direzione < 0
        ? dire(l, `abbassa il volume di ${nome}`, `lower the volume of ${nome}`)
        : dire(l, `alza il volume di ${nome}`, `raise the volume of ${nome}`);
  }
}

RISPOSTE.media = (c, s, m) => {
  const l = c.lingua;
  const lettori = elenco(s.entita).filter(
    (e) => e.dominio === "media_player" && e.comandabile && !e.gruppo,
  );
  if (!lettori.length)
    return {
      testo: dire(
        l,
        "Non conosco tv o casse da comandare.",
        "I don't know any TV or speaker to control.",
      ),
    };
  /* Su quale: quello detto, quello della stanza, quello di cui si parlava,
   * quello che sta suonando, o l'unico che c'e'. */
  let voci = perNome(c, lettori);
  /* «la tv», «la cassa»: la parola dice gia' quale, se ce n'e' una sola. */
  if (!voci.length) {
    const tipo = /\b(tv|tele|televisore|televisione|television)\b/.test(c.testo)
      ? /(tv|tele)/i
      : /\b(cass[ae]|speaker|altoparlant[ei])\b/.test(c.testo)
        ? /(cass[ae]|speaker|altoparlant)/i
        : null;
    const delTipo = tipo ? lettori.filter((e) => tipo.test(`${e.entity} ${e.nome}`)) : [];
    if (delTipo.length === 1) voci = delTipo;
  }
  if (!voci.length && c.stanza) voci = lettori.filter((e) => stessaStanza(e.area, c.stanza));
  if (!voci.length) {
    const soggetto = new Set(elenco(m?.soggetto));
    voci = lettori.filter((e) => soggetto.has(e.entity));
  }
  if (!voci.length) {
    /* Chi sta suonando adesso batte chi e' solo acceso o in pausa. */
    const suonano = lettori.filter((e) => e.stato === "playing");
    const attivi =
      c.azione === "riprendi"
        ? lettori.filter((e) => e.stato === "paused")
        : suonano.length
          ? suonano
          : lettori.filter(SUONA);
    voci = attivi.length === 1 ? attivi : lettori.length === 1 ? lettori : [];
    if (!voci.length)
      return {
        testo: dire(l, "Su quale?", "On which one?"),
        chips: (attivi.length ? attivi : lettori)
          .slice(0, 6)
          .map((e) => chiedi(e.nome, domandaDelLettore(c, e.nome, l))),
      };
  }
  const nome = elencoNomi(
    voci.map((e) => e.nome),
    l,
    3,
  );
  const su = (servizio, dati = {}) =>
    servizi(
      voci.map((e) => ({ dominio: "media_player", servizio, dati: { entity: e.entity, ...dati } })),
    );
  let chiamata = null;
  let domanda = "";
  let fatto = "";
  let si = "";
  if (c.azione === "pausa") {
    chiamata = su("media_pause");
    domanda = dire(l, `Metto in pausa ${nome}?`, `Pause ${nome}?`);
    fatto = dire(l, `Fatto: ${nome} in pausa.`, `Done: ${nome} paused.`);
    si = dire(l, "Sì, pausa", "Yes, pause");
  } else if (c.azione === "riprendi") {
    chiamata = su("media_play");
    domanda = dire(l, `Faccio ripartire ${nome}?`, `Resume ${nome}?`);
    fatto = dire(l, `Fatto: ${nome} riparte.`, `Done: ${nome} resumed.`);
    si = dire(l, "Sì, riprendi", "Yes, resume");
  } else if (c.azione === "successiva" || c.azione === "precedente") {
    const avanti = c.azione === "successiva";
    chiamata = su(avanti ? "media_next_track" : "media_previous_track");
    domanda = avanti
      ? dire(l, `Passo al brano dopo su ${nome}?`, `Skip to the next track on ${nome}?`)
      : dire(l, `Torno al brano di prima su ${nome}?`, `Go back a track on ${nome}?`);
    fatto = avanti
      ? dire(l, `Fatto: brano dopo su ${nome}.`, `Done: next track on ${nome}.`)
      : dire(l, `Fatto: brano di prima su ${nome}.`, `Done: previous track on ${nome}.`);
    si = avanti ? dire(l, "Sì, avanti", "Yes, next") : dire(l, "Sì, indietro", "Yes, back");
  } else if (c.azione === "muto" || c.azione === "smuta") {
    const muto = c.azione === "muto";
    chiamata = su("volume_mute", { is_volume_muted: muto });
    domanda = muto
      ? dire(l, `Tolgo l'audio a ${nome}?`, `Mute ${nome}?`)
      : dire(l, `Rimetto l'audio a ${nome}?`, `Unmute ${nome}?`);
    fatto = muto
      ? dire(l, `Fatto: ${nome} senza audio.`, `Done: ${nome} muted.`)
      : dire(l, `Fatto: ${nome} con l'audio.`, `Done: ${nome} unmuted.`);
    si = muto ? dire(l, "Sì, muto", "Yes, mute") : dire(l, "Sì, rimetti", "Yes, unmute");
  } else {
    const adesso = voci.length === 1 ? numero(voci[0].attributi?.volume_level) : null;
    const detto = numero(c.valore);
    if (detto !== null && detto >= 0 && detto <= 100) {
      const v = Math.round(detto);
      chiamata = su("volume_set", { volume_level: v / 100 });
      domanda = dire(l, `Metto il volume di ${nome} a ${v}?`, `Set the volume of ${nome} to ${v}?`);
      fatto = dire(l, `Fatto: volume di ${nome} a ${v}.`, `Done: ${nome} volume at ${v}.`);
      si = dire(l, `Sì, a ${v}`, `Yes, ${v}`);
    } else if (!c.direzione) {
      /* «il volume», senza dire dove metterlo: lo si dice, e si offre. */
      return {
        testo:
          adesso !== null
            ? dire(
                l,
                `Il volume di ${nome} è a ${Math.round(adesso * 100)}.`,
                `${nome} volume is at ${Math.round(adesso * 100)}.`,
              )
            : dire(
                l,
                `Di quanto cambio il volume di ${nome}?`,
                `How should I change the volume of ${nome}?`,
              ),
        soggetto: voci.map((e) => e.entity),
        chips: tastiDelLettore(voci, l),
      };
    } else {
      const su1 = c.direzione > 0;
      if (adesso !== null) {
        const v = Math.round(Math.max(0, Math.min(1, adesso + (su1 ? 0.1 : -0.1))) * 100);
        chiamata = su("volume_set", { volume_level: v / 100 });
        domanda = su1
          ? dire(
              l,
              `Alzo il volume di ${nome} a ${v}? Adesso è a ${Math.round(adesso * 100)}.`,
              `Raise ${nome} volume to ${v}? It's at ${Math.round(adesso * 100)} now.`,
            )
          : dire(
              l,
              `Abbasso il volume di ${nome} a ${v}? Adesso è a ${Math.round(adesso * 100)}.`,
              `Lower ${nome} volume to ${v}? It's at ${Math.round(adesso * 100)} now.`,
            );
        fatto = dire(l, `Fatto: volume di ${nome} a ${v}.`, `Done: ${nome} volume at ${v}.`);
        si = dire(l, `Sì, a ${v}`, `Yes, ${v}`);
      } else {
        chiamata = su(su1 ? "volume_up" : "volume_down");
        domanda = su1
          ? dire(l, `Alzo il volume di ${nome}?`, `Raise the volume of ${nome}?`)
          : dire(l, `Abbasso il volume di ${nome}?`, `Lower the volume of ${nome}?`);
        fatto = su1
          ? dire(l, `Fatto: volume più alto su ${nome}.`, `Done: volume up on ${nome}.`)
          : dire(l, `Fatto: volume più basso su ${nome}.`, `Done: volume down on ${nome}.`);
        si = su1 ? dire(l, "Sì, alza", "Yes, raise") : dire(l, "Sì, abbassa", "Yes, lower");
      }
    }
  }
  const poi = tastiDelLettore(voci, l);
  return {
    testo: domanda,
    soggetto: voci.map((e) => e.entity),
    inAttesa: { servizi: chiamata, fatto, poi },
    chips: [fai(si, chiamata, fatto, false, { poi }), annulla(l)],
  };
};

/* ── le scene, gli script, le automazioni ────────────────────────────────── */

/* Le cose che si fanno partire, per dominio: quelle che chi abita la casa
 * non ha messo in sola lettura. */
const daAvviare = (s, dominio) =>
  elenco(s.entita)
    .filter((e) => e.dominio === dominio && e.avviabile !== false && e.stato !== "unavailable")
    .sort((a, b) => a.nome.localeCompare(b.nome));

function sceltaDaElenco(voci, l, domanda, comeChiedere) {
  return {
    testo:
      voci.length > 8
        ? `${domanda} ${dire(l, `Ne conosco ${voci.length}: ecco le prime.`, `I know ${voci.length}: here are the first ones.`)}`
        : domanda,
    chips: voci.slice(0, 8).map((e) => chiedi(e.nome, comeChiedere(e))),
  };
}

RISPOSTE.scena = (c, s) => {
  const l = c.lingua;
  const scene = daAvviare(s, "scene");
  if (!scene.length)
    return {
      testo: dire(
        l,
        "Non conosco nessuna scena: si creano in Home Assistant, e poi le attivo da qui.",
        "I don't know any scenes: create them in Home Assistant and I'll activate them from here.",
      ),
    };
  const scena = c.scena && scene.find((e) => e.entity === c.scena.entity);
  if (!scena)
    return sceltaDaElenco(
      scene,
      l,
      dire(l, "Quale scena attivo?", "Which scene should I activate?"),
      (e) => dire(l, `attiva la scena ${e.nome}`, `activate scene ${e.nome}`),
    );
  const chiamata = servizi([
    { dominio: "scene", servizio: "turn_on", dati: { entity: scena.entity } },
  ]);
  const fatto = dire(
    l,
    `Fatto: scena «${scena.nome}» attivata.`,
    `Done: scene “${scena.nome}” activated.`,
  );
  return {
    testo: dire(l, `Attivo la scena «${scena.nome}»?`, `Activate the scene “${scena.nome}”?`),
    inAttesa: { servizi: chiamata, fatto },
    chips: [fai(dire(l, "Sì, attiva", "Yes, activate"), chiamata, fatto), annulla(l)],
  };
};

RISPOSTE.script = (c, s) => {
  const l = c.lingua;
  const script = daAvviare(s, "script");
  if (!script.length)
    return {
      testo: dire(l, "Non conosco nessuno script da avviare.", "I don't know any scripts to run."),
    };
  const scelto = c.script && script.find((e) => e.entity === c.script.entity);
  if (!scelto)
    return sceltaDaElenco(
      script,
      l,
      dire(l, "Quale script avvio?", "Which script should I run?"),
      (e) => dire(l, `avvia lo script ${e.nome}`, `run script ${e.nome}`),
    );
  const chiamata = servizi([
    { dominio: "script", servizio: "turn_on", dati: { entity: scelto.entity } },
  ]);
  const fatto = dire(l, `Fatto: ho avviato «${scelto.nome}».`, `Done: started “${scelto.nome}”.`);
  return {
    testo: dire(l, `Avvio lo script «${scelto.nome}»?`, `Run the script “${scelto.nome}”?`),
    inAttesa: { servizi: chiamata, fatto },
    chips: [fai(dire(l, "Sì, avvia", "Yes, run"), chiamata, fatto), annulla(l)],
  };
};

/* Quando e' partita l'ultima volta: «oggi alle 18:02», «ieri alle 7:30». */
function ultimaVolta(e, s, l) {
  const ms = Date.parse(pulito(e.attributi?.last_triggered));
  if (!Number.isFinite(ms)) return "";
  return dire(
    l,
    ` L'ultima volta è partita ${giornoDetto(s.adesso, ms, l)} alle ${oraDi(ms)}.`,
    ` It last ran ${giornoDetto(s.adesso, ms, l)} at ${oraDi(ms)}.`,
  );
}

RISPOSTE.automazione = (c, s) => {
  const l = c.lingua;
  const tutte = daAvviare(s, "automation");
  if (!tutte.length)
    return { testo: dire(l, "Non conosco nessuna automazione.", "I don't know any automations.") };
  const una = c.automazione && tutte.find((e) => e.entity === c.automazione.entity);
  const spente = tutte.filter((e) => e.stato === "off");
  if (!una) {
    /* Con un verbo ma senza nome: quale? Senza verbo: come stanno. */
    if (c.azione) {
      const candidate =
        c.azione === "accendi"
          ? spente
          : c.azione === "spegni"
            ? tutte.filter((e) => e.stato === "on")
            : tutte;
      const verbo = {
        accendi: ["attiva", "enable"],
        spegni: ["disattiva", "disable"],
        avvia: ["esegui", "run"],
      }[c.azione];
      if (!candidate.length)
        return {
          testo:
            c.azione === "accendi"
              ? dire(
                  l,
                  "Le automazioni sono già tutte attive.",
                  "All automations are already enabled.",
                )
              : dire(
                  l,
                  "Le automazioni sono già tutte disattivate.",
                  "All automations are already disabled.",
                ),
        };
      return sceltaDaElenco(candidate, l, dire(l, "Quale automazione?", "Which automation?"), (e) =>
        dire(l, `${verbo[0]} l'automazione ${e.nome}`, `${verbo[1]} automation ${e.nome}`),
      );
    }
    const attive = tutte.length - spente.length;
    return {
      testo: spente.length
        ? dire(
            l,
            `Hai ${tutte.length} automazioni: ${attive} attiv${attive === 1 ? "a" : "e"} e ${spente.length} disattivat${spente.length === 1 ? "a" : "e"} (${elencoNomi(
              spente.map((e) => e.nome),
              l,
              4,
            )}).`,
            `You have ${tutte.length} automations: ${attive} enabled and ${spente.length} disabled (${elencoNomi(
              spente.map((e) => e.nome),
              l,
              4,
            )}).`,
          )
        : dire(
            l,
            `Hai ${tutte.length} automazioni, tutte attive.`,
            `You have ${tutte.length} automations, all enabled.`,
          ),
      chips: spente
        .slice(0, 3)
        .map((e) =>
          chiedi(
            dire(l, `Attiva ${e.nome}`, `Enable ${e.nome}`),
            dire(l, `attiva l'automazione ${e.nome}`, `enable automation ${e.nome}`),
          ),
        ),
    };
  }
  const attiva = una.stato === "on";
  const su = (servizio) =>
    servizi([{ dominio: "automation", servizio, dati: { entity: una.entity } }]);
  const spegni = () => {
    const chiamata = su("turn_off");
    const fatto = dire(
      l,
      `Fatto: «${una.nome}» è disattivata.`,
      `Done: “${una.nome}” is disabled.`,
    );
    const riattiva = su("turn_on");
    return {
      testo: dire(
        l,
        `Disattivo l'automazione «${una.nome}»? Non partirà più da sola finché non la riattivi.`,
        `Disable the automation “${una.nome}”? It won't run by itself until you enable it again.`,
      ),
      inAttesa: {
        servizi: chiamata,
        fatto,
        poi: [
          fai(
            dire(l, "Riattivala", "Enable it again"),
            riattiva,
            dire(
              l,
              `Fatto: «${una.nome}» è di nuovo attiva.`,
              `Done: “${una.nome}” is enabled again.`,
            ),
          ),
        ],
      },
      chips: [
        fai(dire(l, "Sì, disattiva", "Yes, disable"), chiamata, fatto, false, {
          poi: [
            fai(
              dire(l, "Riattivala", "Enable it again"),
              riattiva,
              dire(
                l,
                `Fatto: «${una.nome}» è di nuovo attiva.`,
                `Done: “${una.nome}” is enabled again.`,
              ),
            ),
          ],
        }),
        annulla(l),
      ],
    };
  };
  if (c.azione === "spegni") {
    if (!attiva)
      return {
        testo: dire(l, `«${una.nome}» è già disattivata.`, `“${una.nome}” is already disabled.`),
      };
    return spegni();
  }
  if (c.azione === "accendi") {
    if (attiva)
      return {
        testo: dire(
          l,
          `«${una.nome}» è già attiva.${ultimaVolta(una, s, l)}`,
          `“${una.nome}” is already enabled.${ultimaVolta(una, s, l)}`,
        ),
      };
    const chiamata = su("turn_on");
    const fatto = dire(l, `Fatto: «${una.nome}» è attiva.`, `Done: “${una.nome}” is enabled.`);
    return {
      testo: dire(l, `Attivo l'automazione «${una.nome}»?`, `Enable the automation “${una.nome}”?`),
      inAttesa: { servizi: chiamata, fatto },
      chips: [fai(dire(l, "Sì, attiva", "Yes, enable"), chiamata, fatto), annulla(l)],
    };
  }
  if (c.azione === "avvia") {
    const chiamata = su("trigger");
    const fatto = dire(l, `Fatto: ho fatto partire «${una.nome}».`, `Done: ran “${una.nome}”.`);
    return {
      testo: dire(l, `Faccio partire adesso «${una.nome}»?`, `Run “${una.nome}” now?`),
      inAttesa: { servizi: chiamata, fatto },
      chips: [fai(dire(l, "Sì, esegui", "Yes, run"), chiamata, fatto), annulla(l)],
    };
  }
  return {
    testo: attiva
      ? dire(
          l,
          `L'automazione «${una.nome}» è attiva.${ultimaVolta(una, s, l)}`,
          `The automation “${una.nome}” is enabled.${ultimaVolta(una, s, l)}`,
        )
      : dire(
          l,
          `L'automazione «${una.nome}» è disattivata: non parte da sola.`,
          `The automation “${una.nome}” is disabled: it won't run by itself.`,
        ),
    chips: [
      attiva
        ? chiedi(
            dire(l, "Disattivala", "Disable it"),
            dire(l, `disattiva l'automazione ${una.nome}`, `disable automation ${una.nome}`),
          )
        : chiedi(
            dire(l, "Attivala", "Enable it"),
            dire(l, `attiva l'automazione ${una.nome}`, `enable automation ${una.nome}`),
          ),
      chiedi(
        dire(l, "Eseguila ora", "Run it now"),
        dire(l, `esegui l'automazione ${una.nome}`, `run automation ${una.nome}`),
      ),
    ],
  };
};

/* ── il robot che pulisce ────────────────────────────────────────────────── */

const STATI_ROBOT = {
  cleaning: ["sta pulendo", "is cleaning"],
  docked: ["è alla base", "is docked"],
  returning: ["sta tornando alla base", "is returning to the dock"],
  paused: ["è in pausa", "is paused"],
  idle: ["è fermo", "is idle"],
  error: ["ha un problema", "has a problem"],
};

RISPOSTE.robot = (c, s) => {
  const l = c.lingua;
  const robot = daAvviare(s, "vacuum");
  if (!robot.length)
    return {
      testo: dire(l, "Non conosco nessun robot aspirapolvere.", "I don't know any robot vacuum."),
    };
  const detti = perNome(c, robot);
  const voci = detti.length
    ? detti
    : c.stanza
      ? robot.filter((e) => stessaStanza(e.area, c.stanza))
      : robot;
  const uno = (voci.length ? voci : robot)[0];
  const su = (servizio) => servizi([{ dominio: "vacuum", servizio, dati: { entity: uno.entity } }]);
  const stato = STATI_ROBOT[uno.stato];
  const carica = numero(uno.attributi?.battery_level);
  const detto = `${uno.nome} ${stato ? dire(l, stato[0], stato[1]) : uno.stato}${carica !== null ? dire(l, `, batteria ${alPercento(carica, l)}`, `, battery at ${Math.round(carica)}%`) : ""}`;
  const pulisce = uno.stato === "cleaning";
  const tasti = [
    pulisce
      ? chiedi(
          dire(l, "Ferma", "Pause"),
          dire(l, `ferma il robot ${uno.nome}`, `pause the robot ${uno.nome}`),
        )
      : chiedi(
          dire(l, "Avvia la pulizia", "Start cleaning"),
          dire(l, `avvia il robot ${uno.nome}`, `start the robot ${uno.nome}`),
        ),
    ...(uno.stato === "docked"
      ? []
      : [
          chiedi(
            dire(l, "Alla base", "Back to dock"),
            dire(l, `manda il robot ${uno.nome} alla base`, `send the robot ${uno.nome} to dock`),
          ),
        ]),
  ];
  if (!c.azione) return { testo: `${maiuscola(detto)}.`, soggetto: [uno.entity], chips: tasti };
  if (c.azione === "avvia" && pulisce)
    return {
      testo: dire(l, `${uno.nome} sta già pulendo.`, `${uno.nome} is already cleaning.`),
      chips: tasti,
    };
  if (c.azione === "base" && uno.stato === "docked")
    return {
      testo: dire(l, `${uno.nome} è già alla base.`, `${uno.nome} is already docked.`),
      chips: tasti,
    };
  if (c.azione === "ferma" && !pulisce && uno.stato !== "returning")
    return { testo: `${maiuscola(detto)}.`, chips: tasti };
  const [servizio, domanda, fatto, si] = {
    avvia: [
      "start",
      dire(l, `Faccio partire ${uno.nome}?`, `Start ${uno.nome}?`),
      dire(l, `Fatto: ${uno.nome} comincia a pulire.`, `Done: ${uno.nome} is starting to clean.`),
      dire(l, "Sì, avvia", "Yes, start"),
    ],
    ferma: [
      "pause",
      dire(l, `Fermo ${uno.nome}?`, `Pause ${uno.nome}?`),
      dire(l, `Fatto: ${uno.nome} è in pausa.`, `Done: ${uno.nome} is paused.`),
      dire(l, "Sì, ferma", "Yes, pause"),
    ],
    base: [
      "return_to_base",
      dire(l, `Mando ${uno.nome} alla base?`, `Send ${uno.nome} back to the dock?`),
      dire(l, `Fatto: ${uno.nome} torna alla base.`, `Done: ${uno.nome} is heading to the dock.`),
      dire(l, "Sì, alla base", "Yes, to dock"),
    ],
  }[c.azione];
  const chiamata = su(servizio);
  const poi =
    c.azione === "avvia"
      ? [
          fai(
            dire(l, "Ferma", "Pause"),
            su("pause"),
            dire(l, `Fatto: ${uno.nome} è in pausa.`, `Done: ${uno.nome} is paused.`),
          ),
          fai(
            dire(l, "Alla base", "Back to dock"),
            su("return_to_base"),
            dire(
              l,
              `Fatto: ${uno.nome} torna alla base.`,
              `Done: ${uno.nome} is heading to the dock.`,
            ),
          ),
        ]
      : c.azione === "ferma"
        ? [
            fai(
              dire(l, "Riprendi", "Resume"),
              su("start"),
              dire(l, `Fatto: ${uno.nome} riprende.`, `Done: ${uno.nome} resumed.`),
            ),
            fai(
              dire(l, "Alla base", "Back to dock"),
              su("return_to_base"),
              dire(
                l,
                `Fatto: ${uno.nome} torna alla base.`,
                `Done: ${uno.nome} is heading to the dock.`,
              ),
            ),
          ]
        : [];
  return {
    testo: domanda,
    soggetto: [uno.entity],
    inAttesa: { servizi: chiamata, fatto, poi },
    chips: [fai(si, chiamata, fatto, false, { poi }), annulla(l)],
  };
};

/* ── il colpo d'occhio, e le frasi di quando si va a dormire o si esce ───── */

const spegniTutte = (voci) =>
  servizi(
    voci.map((e) => ({ dominio: e.dominio, servizio: "turn_off", dati: { entity: e.entity } })),
  );

/* Quello che la casa ha da dire tutto insieme: le luci accese, le finestre e
 * le porte aperte, le tapparelle alzate, la tv accesa, l'antifurto. Lo usano
 * «Com'è la casa?», «Buonanotte» e «Esco». */
function statoDellaCasa(s) {
  const luci = luciDellaCasa(s).filter((e) => ACCESO(e));
  const aperti = contattiDellaCasa(s).filter((e) => e.stato === "on");
  const eFinestra = (e) => e.classe === "window" || /(finestr|window|velux|lucernar)/i.test(e.nome);
  const tapparelle = elenco(s.entita).filter(
    (e) =>
      e.dominio === "cover" &&
      !eUnCancello(e) &&
      !e.gruppo &&
      (["open", "opening"].includes(e.stato) || (numero(e.attributi?.current_position) ?? 0) > 0),
  );
  const cancelli = elenco(s.entita).filter(
    (e) => e.dominio === "cover" && eUnCancello(e) && ["open", "opening"].includes(e.stato),
  );
  const media = elenco(s.entita).filter(
    (e) =>
      e.dominio === "media_player" && !e.gruppo && ["playing", "on", "buffering"].includes(e.stato),
  );
  const serrature = elenco(s.entita).filter((e) => e.dominio === "lock" && e.stato === "unlocked");
  return {
    luci,
    finestre: aperti.filter(eFinestra),
    porte: aperti.filter((e) => !eFinestra(e)),
    tapparelle,
    cancelli,
    media,
    serrature,
  };
}

/* I tasti che sistemano quello che [statoDellaCasa] ha trovato. Le luci, la
 * tv e le tapparelle si fanno col tocco; l'antifurto e le serrature passano
 * dalla loro domanda, con la conferma e il codice. */
function tastiPerSistemare(casa, s, l, { tapparelle = true, antifurto = "" } = {}) {
  const tasti = [];
  const luci = casa.luci.filter((e) => e.comandabile);
  if (luci.length)
    tasti.push(
      fai(
        luci.length === 1
          ? dire(l, "Spegni la luce", "Turn off the light")
          : dire(l, `Spegni ${luci.length} luci`, `Turn off ${luci.length} lights`),
        spegniTutte(luci),
        luci.length === 1
          ? dire(l, `Fatto: ho spento ${luci[0].nome}.`, `Done: ${luci[0].nome} is off.`)
          : dire(l, `Fatto: ho spento ${luci.length} luci.`, `Done: ${luci.length} lights off.`),
      ),
    );
  const media = casa.media.filter((e) => e.comandabile);
  if (media.length)
    tasti.push(
      fai(
        dire(
          l,
          `Spegni ${elencoNomi(
            media.map((e) => e.nome),
            l,
            2,
          )}`,
          `Turn off ${elencoNomi(
            media.map((e) => e.nome),
            l,
            2,
          )}`,
        ),
        spegniTutte(media),
        dire(
          l,
          `Fatto: ho spento ${elencoNomi(
            media.map((e) => e.nome),
            l,
            2,
          )}.`,
          `Done: turned off ${elencoNomi(
            media.map((e) => e.nome),
            l,
            2,
          )}.`,
        ),
      ),
    );
  const giu = casa.tapparelle.filter((e) => e.comandabile);
  if (tapparelle && giu.length)
    tasti.push(
      fai(
        giu.length === 1
          ? dire(l, "Chiudi la tapparella", "Close the blind")
          : dire(l, `Chiudi ${giu.length} tapparelle`, `Close ${giu.length} blinds`),
        servizi(
          giu.map((e) => ({
            dominio: "cover",
            servizio: "close_cover",
            dati: { entity: e.entity },
          })),
        ),
        dire(
          l,
          `Fatto: chiudo ${giu.length === 1 ? giu[0].nome : `${giu.length} tapparelle`}.`,
          `Done: closing ${giu.length === 1 ? giu[0].nome : `${giu.length} blinds`}.`,
        ),
      ),
    );
  const serrature = casa.serrature.filter((e) => e.comandabile);
  if (serrature.length)
    tasti.push(
      chiedi(
        dire(l, "Chiudi a chiave", "Lock up"),
        dire(l, `chiudi a chiave ${serrature[0].nome}`, `lock ${serrature[0].nome}`),
      ),
    );
  if (antifurto && s.antifurto && s.antifurto.stato === "disarmed")
    tasti.push(
      antifurto === "night"
        ? chiedi(
            dire(l, "Antifurto notte", "Arm night"),
            dire(l, "inserisci l'antifurto notte", "arm the alarm night"),
          )
        : chiedi(
            dire(l, "Inserisci l'antifurto", "Arm the alarm"),
            dire(l, "inserisci l'antifurto", "arm the alarm"),
          ),
    );
  return tasti;
}

/* Le cose aperte e accese, in una frase per tipo. Vuoto se e' tutto a posto. */
function coseDaDire(casa, l, { tapparelle = true } = {}) {
  const pezzi = [];
  const nomi = (voci, quanti = 3) =>
    elencoNomi(
      voci.map((e) => e.nome),
      l,
      quanti,
    );
  if (casa.luci.length)
    pezzi.push(
      casa.luci.length === 1
        ? dire(l, `una luce accesa (${nomi(casa.luci)})`, `one light on (${nomi(casa.luci)})`)
        : dire(
            l,
            `${casa.luci.length} luci accese (${luciDette(casa.luci, l, false)})`,
            `${casa.luci.length} lights on (${luciDette(casa.luci, l, false)})`,
          ),
    );
  if (casa.finestre.length)
    pezzi.push(
      casa.finestre.length === 1
        ? dire(
            l,
            `una finestra aperta (${nomi(casa.finestre)})`,
            `one window open (${nomi(casa.finestre)})`,
          )
        : dire(
            l,
            `${casa.finestre.length} finestre aperte (${nomi(casa.finestre)})`,
            `${casa.finestre.length} windows open (${nomi(casa.finestre)})`,
          ),
    );
  if (casa.porte.length)
    pezzi.push(
      casa.porte.length === 1
        ? dire(l, `una porta aperta (${nomi(casa.porte)})`, `one door open (${nomi(casa.porte)})`)
        : dire(
            l,
            `${casa.porte.length} porte aperte (${nomi(casa.porte)})`,
            `${casa.porte.length} doors open (${nomi(casa.porte)})`,
          ),
    );
  if (casa.cancelli.length)
    pezzi.push(dire(l, `aperto ${nomi(casa.cancelli)}`, `${nomi(casa.cancelli)} open`));
  if (casa.serrature.length)
    pezzi.push(
      dire(l, `non chiusa a chiave ${nomi(casa.serrature)}`, `${nomi(casa.serrature)} unlocked`),
    );
  if (tapparelle && casa.tapparelle.length)
    pezzi.push(
      casa.tapparelle.length === 1
        ? dire(
            l,
            `una tapparella alzata (${nomi(casa.tapparelle)})`,
            `one blind up (${nomi(casa.tapparelle)})`,
          )
        : dire(
            l,
            `${casa.tapparelle.length} tapparelle alzate`,
            `${casa.tapparelle.length} blinds up`,
          ),
    );
  if (casa.media.length)
    pezzi.push(dire(l, `${nomi(casa.media, 2)} in funzione`, `${nomi(casa.media, 2)} on`));
  return pezzi;
}

RISPOSTE.riepilogo = (c, s) => {
  const l = c.lingua;
  const u = s.unitaTemperatura || "°C";
  const casa = statoDellaCasa(s);
  const frasi = [];
  /* Chi c'e'. */
  const persone = elenco(s.persone);
  if (persone.length) {
    const dentro = persone.filter((p) => p.inCasa);
    frasi.push(
      !dentro.length
        ? dire(l, "In casa non c'è nessuno.", "Nobody is home.")
        : dentro.length === persone.length && persone.length > 1
          ? dire(l, "Siete tutti in casa.", "Everyone is home.")
          : dire(
              l,
              `In casa c'è ${elencoNomi(
                dentro.map((p) => p.nome),
                l,
                3,
              )}.`,
              `${elencoNomi(
                dentro.map((p) => p.nome),
                l,
                3,
              )} ${dentro.length === 1 ? "is" : "are"} home.`,
            ),
    );
  }
  /* Che temperatura fa, dentro e fuori. */
  const dentro = elenco(s.dentro).filter((r) => r.temperatura !== null && r.fuori !== true);
  if (dentro.length) {
    const media = dentro.reduce((somma, r) => somma + r.temperatura, 0) / dentro.length;
    const fuori = numero(s.fuori?.temperatura);
    frasi.push(
      fuori !== null
        ? dire(
            l,
            `Dentro ci sono ${gradi(media, l, u)}, fuori ${gradi(fuori, l, u)}.`,
            `It's ${gradi(media, l, u)} inside and ${gradi(fuori, l, u)} outside.`,
          )
        : dire(l, `Dentro ci sono ${gradi(media, l, u)}.`, `It's ${gradi(media, l, u)} inside.`),
    );
  }
  /* Quello che e' acceso o aperto. */
  const cose = coseDaDire(casa, l, { tapparelle: false });
  frasi.push(
    cose.length
      ? `${maiuscola(elencoNomi(cose, l, 6))}.`
      : dire(l, "Luci spente, porte e finestre chiuse.", "Lights off, doors and windows closed."),
  );
  /* L'antifurto, e quanto consuma la casa. */
  if (s.antifurto) {
    const detto = STATI_ANTIFURTO[s.antifurto.stato];
    frasi.push(
      dire(
        l,
        `Antifurto ${detto ? detto[0] : s.antifurto.stato}.`,
        `Alarm ${detto ? detto[1] : s.antifurto.stato}.`,
      ),
    );
  }
  const watt = numero(s.energia?.casa);
  if (watt !== null)
    frasi.push(
      dire(l, `La casa consuma ${potenza(watt, l)}.`, `The house is using ${potenza(watt, l)}.`),
    );
  if (elenco(s.nonRispondono).length)
    frasi.push(
      dire(
        l,
        `${elenco(s.nonRispondono).length === 1 ? "Un dispositivo non risponde" : `${elenco(s.nonRispondono).length} dispositivi non rispondono`}.`,
        `${elenco(s.nonRispondono).length === 1 ? "One device isn't" : `${elenco(s.nonRispondono).length} devices aren't`} responding.`,
      ),
    );
  const tasti = tastiPerSistemare(casa, s, l, { tapparelle: false });
  if (casa.finestre.length + casa.porte.length)
    tasti.push(
      chiedi(
        dire(l, "Cosa è aperto?", "What's open?"),
        dire(l, "ci sono finestre o porte aperte?", "are any windows or doors open?"),
      ),
    );
  if (elenco(s.nonRispondono).length)
    tasti.push(
      chiedi(
        dire(l, "Chi non risponde?", "Which devices?"),
        dire(l, "quali dispositivi non rispondono?", "which devices are not responding?"),
      ),
    );
  return {
    testo: frasi.join(" "),
    soggetto: casa.luci.map((e) => e.entity),
    chips: tasti.slice(0, 5),
  };
};

RISPOSTE.cosa_acceso = (c, s) => {
  const l = c.lingua;
  const qui = (e) => !c.stanza || stessaStanza(e.area, c.stanza);
  const luci = luciDellaCasa(s).filter((e) => ACCESO(e) && qui(e));
  const giaLuci = new Set(luci.map((e) => e.entity));
  /* Le prese non si contano: dietro ce n'e' sempre una accesa, il frigo. */
  const altro = elenco(s.entita).filter(
    (e) =>
      !e.gruppo &&
      qui(e) &&
      !giaLuci.has(e.entity) &&
      ((e.dominio === "media_player" && ["playing", "on", "buffering"].includes(e.stato)) ||
        (e.dominio === "fan" && e.stato === "on") ||
        (e.dominio === "climate" && !["off", "unavailable", "unknown", ""].includes(e.stato))),
  );
  const dove = c.stanza ? ` ${inStanza(c.stanza, l)}` : "";
  if (!luci.length && !altro.length)
    return {
      testo: dire(l, `Non c'è niente di acceso${dove}.`, `Nothing is on${dove}.`),
    };
  const pezzi = [];
  if (luci.length)
    pezzi.push(
      luci.length === 1
        ? dire(l, `una luce (${luci[0].nome})`, `one light (${luci[0].nome})`)
        : dire(
            l,
            `${luci.length} luci (${luciDette(luci, l, Boolean(c.stanza))})`,
            `${luci.length} lights (${luciDette(luci, l, Boolean(c.stanza))})`,
          ),
    );
  for (const e of altro.slice(0, 5)) pezzi.push(e.nome);
  const tasti = [];
  const spegnibili = luci.filter((e) => e.comandabile);
  if (spegnibili.length)
    tasti.push(
      fai(
        spegnibili.length === 1
          ? dire(l, "Spegni la luce", "Turn off the light")
          : dire(l, `Spegni ${spegnibili.length} luci`, `Turn off ${spegnibili.length} lights`),
        spegniTutte(spegnibili),
        spegnibili.length === 1
          ? dire(
              l,
              `Fatto: ho spento ${spegnibili[0].nome}.`,
              `Done: ${spegnibili[0].nome} is off.`,
            )
          : dire(
              l,
              `Fatto: ho spento ${spegnibili.length} luci.`,
              `Done: ${spegnibili.length} lights off.`,
            ),
      ),
    );
  /* Il riscaldamento si dice, ma non si spegne con un tocco dato per sbaglio. */
  for (const e of altro.filter((x) => x.comandabile && x.dominio !== "climate").slice(0, 3))
    tasti.push(
      fai(
        dire(l, `Spegni ${e.nome}`, `Turn off ${e.nome}`),
        spegniTutte([e]),
        dire(l, `Fatto: ho spento ${e.nome}.`, `Done: turned off ${e.nome}.`),
      ),
    );
  return {
    testo: dire(
      l,
      `Adesso${dove} è acceso: ${elencoNomi(pezzi, l, 6)}.`,
      `On right now${dove}: ${elencoNomi(pezzi, l, 6)}.`,
    ),
    soggetto: [...luci, ...altro].map((e) => e.entity),
    chips: tasti,
  };
};

RISPOSTE.routine = (c, s) => {
  const l = c.lingua;
  const notte = c.quale === "notte";
  const casa = statoDellaCasa(s);
  const cose = coseDaDire(casa, l, { tapparelle: notte });
  const saluto = notte
    ? dire(l, "Buonanotte!", "Good night!")
    : dire(l, "Buona uscita!", "See you later!");
  const antifurto = s.antifurto
    ? s.antifurto.stato === "disarmed"
      ? dire(l, " L'antifurto è disinserito.", " The alarm is disarmed.")
      : ""
    : "";
  const tasti = tastiPerSistemare(casa, s, l, {
    tapparelle: notte,
    antifurto: notte ? "night" : "away",
  });
  /* Chi ha gia' la sua scena o il suo script per questo momento lo trova qui. */
  const nomi = notte
    ? /(buona\s?notte|notte|dormi|night|sleep)/i
    : /(esco|uscita|fuori casa|via di casa|away|leav)/i;
  const pronto = [...daAvviare(s, "scene"), ...daAvviare(s, "script")].find((e) =>
    nomi.test(e.nome),
  );
  if (pronto)
    tasti.unshift(
      chiedi(
        dire(l, `Avvia «${pronto.nome}»`, `Run “${pronto.nome}”`),
        pronto.dominio === "scene"
          ? dire(l, `attiva la scena ${pronto.nome}`, `activate scene ${pronto.nome}`)
          : dire(l, `avvia lo script ${pronto.nome}`, `run script ${pronto.nome}`),
      ),
    );
  if (!cose.length)
    return {
      testo: `${saluto} ${dire(l, "È tutto a posto: luci spente, porte e finestre chiuse.", "All set: lights off, doors and windows closed.")}${antifurto}`,
      chips: tasti,
    };
  return {
    testo: `${saluto} ${dire(l, "Prima guarda qui:", "Before you go, have a look:")} ${elencoNomi(cose, l, 6)}.${antifurto}`,
    soggetto: casa.luci.map((e) => e.entity),
    chips: tasti.slice(0, 5),
  };
};

/* ── i comandi rapidi ────────────────────────────────────────────────────── */

/**
 * I comandi da avere sotto il dito, scelti guardando la casa adesso: di sera
 * «Buonanotte», con le luci accese «Spegni le luci», con la musica che suona
 * «Pausa». Sono frasi: toccarne una e' come scriverla.
 */
export function comandiRapidi(sapere = {}, lingua = "it", quanti = 6) {
  const l = lingua;
  const s = sapere;
  const fuori = [chiedi(dire(l, "Com'è la casa?", "How's the house?"))];
  const ora = new Date(numero(s.adesso) ?? Date.now()).getHours();
  const casa = statoDellaCasa(s);
  if (ora >= 21 || ora < 5) fuori.push(chiedi(dire(l, "Buonanotte", "Good night")));
  if (casa.luci.some((e) => e.comandabile))
    fuori.push(
      chiedi(
        dire(l, "Spegni le luci", "Turn off the lights"),
        dire(l, "spegni tutte le luci", "turn off all the lights"),
      ),
    );
  if (casa.media.some((e) => e.comandabile && e.stato === "playing"))
    fuori.push(
      chiedi(dire(l, "Pausa", "Pause"), dire(l, "metti in pausa la musica", "pause the music")),
    );
  if (elenco(s.persone).some((p) => p.inCasa) && ora >= 6 && ora < 21)
    fuori.push(chiedi(dire(l, "Esco", "I'm leaving")));
  if (daAvviare(s, "scene").length)
    fuori.push(chiedi(dire(l, "Scene", "Scenes"), dire(l, "attiva una scena", "activate a scene")));
  if (casa.tapparelle.some((e) => e.comandabile) && (ora >= 18 || ora < 5))
    fuori.push(
      chiedi(
        dire(l, "Chiudi le tapparelle", "Close the blinds"),
        dire(l, "chiudi tutte le tapparelle", "close all the blinds"),
      ),
    );
  const robot = daAvviare(s, "vacuum")[0];
  if (robot)
    fuori.push(
      robot.stato === "cleaning"
        ? chiedi(
            dire(l, "Ferma il robot", "Pause the robot"),
            dire(l, "ferma il robot", "pause the robot"),
          )
        : chiedi(
            dire(l, "Avvia il robot", "Start the robot"),
            dire(l, "avvia il robot", "start the robot"),
          ),
    );
  if (
    casa.luci.length === 0 &&
    luciDellaCasa(s).some((e) => e.comandabile) &&
    fuori.length < quanti
  )
    fuori.push(
      chiedi(
        dire(l, "Cosa è acceso?", "What's on?"),
        dire(l, "cosa c'è acceso?", "what is turned on?"),
      ),
    );
  return fuori.slice(0, quanti);
}

/**
 * La risposta della casa, se la casa sa rispondere.
 *
 * Torna `{ capita: false }` quando la frase non e' una di quelle che si
 * capiscono qui: e' il segno per chiedere ad Assist. Altrimenti:
 *
 *   testo       la risposta;
 *   chips       i tasti sotto: `chiedi` (un'altra domanda), `fai` (i servizi
 *               da chiamare: e' la conferma), `annulla`, `telecamera`;
 *   esegui      servizi da chiamare subito (dopo un «sì» o un codice);
 *   telecamera  l'entita' da aprire subito;
 *   codice      la prossima frase e' un codice: la casella lo nasconda;
 *   memoria     la conversazione, da ridare alla domanda dopo.
 */
export function rispondiDaCasa(testo, sapere = {}, memoria = {}, opzioni = {}) {
  const m = memoria && typeof memoria === "object" ? memoria : {};
  const adesso = numero(sapere.adesso) ?? Date.now();
  const s = { ...sapere, adesso };
  const capito = capisci(testo, s, m, { lingua: opzioni.lingua || s.lingua, adesso });
  if (!capito)
    return { capita: false, lingua: linguaDellaDomanda(testo, opzioni.lingua || s.lingua) };
  const rispondi = RISPOSTE[capito.intento];
  let r = null;
  try {
    r = rispondi ? rispondi(capito, s, m) : null;
  } catch (_errore) {
    r = null;
  }
  if (!r) return { capita: false, lingua: capito.lingua, intento: capito.intento };
  const passaggio = DI_PASSAGGIO.has(capito.intento);
  return {
    capita: true,
    intento: capito.intento,
    lingua: capito.lingua,
    testo: r.testo,
    chips: elenco(r.chips),
    esegui: elenco(r.esegui),
    telecamera: r.telecamera || "",
    codice: Boolean(r.codice),
    nascondiDomanda: Boolean(r.nascondiDomanda),
    memoria: {
      intento: passaggio ? m.intento || "" : capito.intento,
      stanza: passaggio ? m.stanza || "" : r.stanza || capito.stanza || "",
      categoria: passaggio ? m.categoria || "" : capito.categoria || "",
      domini: passaggio ? elenco(m.domini) : elenco(capito.domini),
      azione: passaggio ? m.azione || "" : capito.azione || "",
      soggetto: elenco(r.soggetto ?? (passaggio || !capito.seguito ? m.soggetto : [])),
      inAttesa: Object.hasOwn(r, "inAttesa") ? r.inAttesa : null,
      lingua: capito.lingua,
      il: adesso,
    },
  };
}
