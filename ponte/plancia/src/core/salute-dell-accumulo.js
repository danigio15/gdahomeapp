/* La salute e la capacità reale della batteria di accumulo.
 *
 * «Metti anche nella batteria del fotovoltaico la salute e la capacità reale.»
 *
 * Pochi BMS dicono quanto è invecchiata la batteria (SoH), e quasi nessuno
 * quanta energia tiene davvero. Ma la si può misurare: in una scarica dal 90
 * al 30% sono usciti tanti kilowattora, e quei kilowattora sono il 60% di
 * quello che la batteria tiene. Una scarica sola balla; la mediana di tutte
 * quelle degli ultimi due mesi no.
 *
 *  - la salute è quella del BMS, se la pubblica. Altrimenti è la capacità
 *    misurata diviso quella di targa;
 *  - la capacità reale è quella di targa per la salute del BMS, oppure quella
 *    misurata nelle scariche.
 *
 * La misura vale quanto il percento del BMS: chi lo conta a partire dalla
 * capacità scritta nelle sue impostazioni la ritrova qui quasi uguale. Per
 * questo è una stima, e la pagina la chiama così.
 *
 * Le medie sono quelle di ogni ora del Recorder (`medie-di-ogni-ora.js`): ogni
 * punto è il mezzo della sua ora, e l'energia fra due punti è la media delle
 * due potenze per il tempo che le separa.
 *
 * È puro: entrano le righe, gli stati e la risposta del Recorder; escono
 * domande e numeri.
 */
import { domandaDelleMedieDiOgniOra, serieDelleMedieDiOgniOra } from "./medie-di-ogni-ora.js";
import { CAMPI_DEL_PACCO, campoDelBms, entitaScritta, segnoInverso } from "./l-accumulo-di-casa.js";

const H = 3600000;

/** Quanti giorni di storia si guardano. */
export const GIORNI_DELLA_MISURA = 60;
/** Una scarica conta se la carica è scesa almeno di tanto. */
export const PUNTI_ALMENO = 20;
/* Due punti di risalita stanno dentro una scarica: una nuvola che passa. */
const RISALITA = 2;
/* Oltre quest'attesa fra due letture la scarica è spezzata. */
const BUCO = 1.6 * H;

const mediana = (valori) => {
  const fila = [...valori].sort((a, b) => a - b);
  if (!fila.length) return null;
  const mezzo = Math.floor(fila.length / 2);
  return fila.length % 2 ? fila[mezzo] : (fila[mezzo - 1] + fila[mezzo]) / 2;
};

/* ── le entità accanto ────────────────────────────────────────────────── */

const ACCANTO = ["soh", "capacita", "cicli"];

/**
 * La salute, la capacità e i cicli che il BMS pubblica e che nella riga non
 * sono scritti: hanno lo stesso prefisso delle altre entità del pacco.
 */
export function campiAccanto(riga, states = {}) {
  const mancano = ACCANTO.filter((campo) => !String(riga?.[campo] ?? "").trim());
  if (!mancano.length) return {};
  const prefissi = new Set();
  for (const scritta of [riga?.entity, ...CAMPI_DEL_PACCO.map((campo) => riga?.[campo])]) {
    const id = entitaScritta(scritta);
    const trovato = id ? campoDelBms(id, states?.[id]) : null;
    if (trovato?.prefisso) prefissi.add(trovato.prefisso);
  }
  if (!prefissi.size) return {};
  const fuori = {};
  for (const [entity, stato] of Object.entries(states || {})) {
    const trovato = campoDelBms(entity, stato);
    if (!trovato || fuori[trovato.campo] || !mancano.includes(trovato.campo)) continue;
    if (prefissi.has(trovato.prefisso)) fuori[trovato.campo] = entity;
  }
  return fuori;
}

/** La riga con dentro quello che le stava accanto. Quello scritto a mano resta. */
export function rigaCompleta(riga, states = {}) {
  return { ...riga, ...campiAccanto(riga, states) };
}

/* ── la domanda ───────────────────────────────────────────────────────── */

/** La domanda al Recorder per tutte le righe insieme, o `null` se non serve. */
export function domandaDellaMisura(righe, adesso) {
  const entita = [];
  for (const riga of righe || []) {
    const soc = entitaScritta(riga?.entity);
    const potenza = entitaScritta(riga?.potenza);
    const corrente = entitaScritta(riga?.corrente);
    const tensione = entitaScritta(riga?.tensione);
    if (!soc || (!potenza && !(corrente && tensione))) continue;
    entita.push(soc, potenza, corrente, tensione);
  }
  if (!entita.some(Boolean)) return null;
  return {
    ...domandaDelleMedieDiOgniOra(entita, adesso, { giorni: GIORNI_DELLA_MISURA }),
    units: { power: "W", voltage: "V" },
  };
}

/* ── le scariche ──────────────────────────────────────────────────────── */

/* Una scarica, dai suoi punti: quanto è scesa la carica e quanto è uscito.
 *
 * La prima e l'ultima ora non contano: sono quelle in cui la batteria ha
 * cambiato verso, e la loro media tiene insieme un pezzo di carica e uno di
 * scarica. Quelle in mezzo sono scarica e basta. */
function laScarica(punti) {
  const dentro = punti.slice(1, -1);
  if (dentro.length < 2) return null;
  let kwh = 0;
  let ah = 0;
  let conAmpere = true;
  for (let i = 1; i < dentro.length; i += 1) {
    const [a, b] = [dentro[i - 1], dentro[i]];
    const ore = (b.quando - a.quando) / H;
    kwh -= (((a.watt + b.watt) / 2) * ore) / 1000;
    if (a.ampere === null || b.ampere === null) conAmpere = false;
    else ah -= ((a.ampere + b.ampere) / 2) * ore;
  }
  const scesa = dentro[0].soc - dentro[dentro.length - 1].soc;
  if (scesa < PUNTI_ALMENO || kwh <= 0) return null;
  return { punti: scesa, kwh, ah: conAmpere && ah > 0 ? ah : null };
}

/**
 * Le scariche dentro una serie di punti `{ quando, soc, watt, ampere }`, con
 * watt e ampere positivi in carica. Ognuna: di quanti punti è scesa, e i
 * kilowattora e gli amperora usciti.
 */
export function scariche(punti) {
  const fuori = [];
  let tratto = [];
  let fondo = 0;
  const chiudi = () => {
    const una = laScarica(tratto.slice(0, fondo + 1));
    if (una) fuori.push(una);
  };
  for (const punto of punti) {
    const prima = tratto[tratto.length - 1];
    const risale =
      prima && (punto.soc > tratto[fondo].soc + RISALITA || (!fondo && punto.soc >= tratto[0].soc));
    if (!prima || risale || punto.quando - prima.quando > BUCO) {
      if (prima) chiudi();
      tratto = [punto];
      fondo = 0;
      continue;
    }
    tratto.push(punto);
    if (punto.soc <= tratto[fondo].soc) fondo = tratto.length - 1;
  }
  if (tratto.length) chiudi();
  return fuori;
}

/* I punti di un pacco: la carica, e la potenza positiva quando entra. Con
 * tensione e corrente la potenza si fa con quelle: diversi BMS — i JK per
 * primi — la pubblicano sempre positiva, e da sola non dice da che parte va. */
function puntiDelPacco(riga, risposta) {
  const perOra = (entity) =>
    new Map(serieDelleMedieDiOgniOra(risposta, entity).map((p) => [p.quando, p.valore]));
  const soc = serieDelleMedieDiOgniOra(risposta, entitaScritta(riga?.entity));
  const potenza = perOra(entitaScritta(riga?.potenza));
  const corrente = perOra(entitaScritta(riga?.corrente));
  const tensione = perOra(entitaScritta(riga?.tensione));
  const verso = segnoInverso(riga) ? -1 : 1;
  const conSegno = [...potenza.values()].some((w) => w < 0);
  const punti = [];
  let prima = null;
  for (const { quando, valore } of soc) {
    const a = corrente.get(quando);
    const v = tensione.get(quando);
    let watt = null;
    if (a !== undefined && v !== undefined) watt = a * v * verso;
    else if (potenza.has(quando)) {
      const w = potenza.get(quando);
      watt = conSegno ? w * verso : prima !== null && valore < prima ? -w : w;
    }
    prima = valore;
    if (watt === null) continue;
    punti.push({ quando, soc: valore, watt, ampere: a === undefined ? null : a * verso });
  }
  return punti;
}

/**
 * La capacità misurata di un pacco: kilowattora, amperora (solo con la
 * corrente) e su quante scariche. `null` finché non ce n'è nemmeno una.
 */
export function capacitaMisurata(riga, risposta) {
  const tutte = scariche(puntiDelPacco(riga, risposta));
  if (!tutte.length) return null;
  const ah = tutte.filter((s) => s.ah !== null).map((s) => (s.ah / s.punti) * 100);
  return {
    kwh: mediana(tutte.map((s) => (s.kwh / s.punti) * 100)),
    ah: ah.length === tutte.length ? mediana(ah) : null,
    scariche: tutte.length,
  };
}

/* ── il giudizio ──────────────────────────────────────────────────────── */

/* Oltre questi limiti non è una batteria consumata, o in gran forma: è una
 * targa scritta male («15» Ah invece di 15 kWh, un pacco solo di due). Un
 * giudizio su un numero così sarebbe «ottima» a una batteria da buttare. */
const TARGA_AL_PIU = 1.25;
const TARGA_ALMENO = 0.3;

const fraZeroECento = (valore) => Math.max(0, Math.min(100, valore));

/**
 * La salute di un pacco letto (`letturaDelPacco`) con la sua misura.
 *
 *  - `salute`: il percento, o `null`; `saluteDa`: `"bms"` o `"misura"`;
 *  - `kwh` e `ah`: la capacità reale, o `null`; `capacitaDa` come sopra;
 *  - `targaKwh`, `targaAh`: quella scritta nel Config;
 *  - `manca`: `"scariche"` se non c'è ancora una misura, `"targa"` se c'è la
 *    misura ma non con cosa confrontarla, `"non-torna"` se la targa scritta
 *    non può essere quella di questa batteria, `""` se c'è tutto.
 */
export function saluteDelPacco(pacco, misura = null) {
  const targaKwh = pacco?.capacitaKwh > 0 ? pacco.capacitaKwh : null;
  const targaAh = pacco?.capacitaAh > 0 ? pacco.capacitaAh : null;
  const conTarga = targaKwh !== null || targaAh !== null;
  const base = { targaKwh, targaAh, scariche: misura?.scariche || 0 };
  if (pacco?.soh !== null && pacco?.soh !== undefined) {
    const soh = fraZeroECento(pacco.soh);
    if (conTarga)
      return {
        ...base,
        salute: soh,
        saluteDa: "bms",
        kwh: targaKwh === null ? null : (targaKwh * soh) / 100,
        ah: targaAh === null ? null : (targaAh * soh) / 100,
        capacitaDa: "bms",
        manca: "",
      };
    return {
      ...base,
      salute: soh,
      saluteDa: "bms",
      kwh: misura?.kwh ?? null,
      ah: misura?.ah ?? null,
      capacitaDa: misura ? "misura" : "",
      manca: misura ? "" : "scariche",
    };
  }
  if (!misura)
    return {
      ...base,
      salute: null,
      saluteDa: "",
      kwh: null,
      ah: null,
      capacitaDa: "",
      manca: "scariche",
    };
  const rapporto =
    targaAh !== null && misura.ah !== null
      ? misura.ah / targaAh
      : targaKwh !== null
        ? misura.kwh / targaKwh
        : null;
  if (rapporto !== null && (rapporto > TARGA_AL_PIU || rapporto < TARGA_ALMENO))
    return {
      ...base,
      salute: null,
      saluteDa: "",
      kwh: misura.kwh,
      ah: misura.ah,
      capacitaDa: "misura",
      manca: "non-torna",
    };
  return {
    ...base,
    salute: rapporto === null ? null : fraZeroECento(rapporto * 100),
    saluteDa: rapporto === null ? "" : "misura",
    kwh: misura.kwh,
    ah: misura.ah,
    capacitaDa: "misura",
    manca: rapporto === null ? "targa" : "",
  };
}
