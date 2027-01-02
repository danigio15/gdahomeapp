/* Il Config nuovo: le aree, le sezioni e le parti di ogni sezione.
 *
 * «Voglio rivedere completamente tutta la sezione config. È diventata troppo
 *  grande con tantissime cose e non la vedo organizzata bene, troppo
 *  confusionale: le cose non si capiscono cosa fanno e a cosa servono, e i
 *  campi sono sempre differenti.»
 *
 * Il Config vecchio è una colonna di cinquantatré linguette. Questo elenco le
 * mette in otto aree e le raccoglie in poco più di trenta sezioni: le
 * linguette che parlano della stessa cosa — Musica, Radio, Sport — diventano
 * una sezione sola con le sue parti in cima.
 *
 * Non sposta niente e non rinomina niente: le linguette restano quelle che
 * sono, con i loro identificativi. Una sezione è solo un modo di raggrupparle,
 * e una linguetta che qui non c'è — perché nata dopo — finisce da sola nella
 * sua area, col nome che porta. Nessuna scheda può sparire per colpa di
 * questo elenco.
 *
 * I testi (nomi e a cosa serve ogni sezione) stanno con chi li disegna, in
 * `sections/config-nuovo-section.js`, perché passano da `t()`. Qui ci sono
 * solo la forma e l'ordine.
 *
 * È puro: nessun DOM, nessuna memoria, nessun orologio.
 */

import { famigliaDellaScheda, schedaDellaVoce } from "./alberatura-del-config.js";

const pulito = (valore) => String(valore ?? "").trim();

/** Le aree, nell'ordine della pagina iniziale. */
export const AREE = Object.freeze([
  /* Davanti a tutte: prima si collega una cosa, poi si sceglie cosa mostrare. */
  Object.freeze({ chiave: "integrazioni", glifo: "🔗" }),
  Object.freeze({ chiave: "plancia", glifo: "🏠" }),
  Object.freeze({ chiave: "energia", glifo: "⚡" }),
  Object.freeze({ chiave: "clima", glifo: "🌡️" }),
  Object.freeze({ chiave: "casa", glifo: "🛋️" }),
  Object.freeze({ chiave: "sicurezza", glifo: "🛡️" }),
  Object.freeze({ chiave: "avvisi", glifo: "🔔" }),
  Object.freeze({ chiave: "macchine", glifo: "🖥️" }),
  Object.freeze({ chiave: "sistema", glifo: "🧰" }),
]);

/* Le sezioni. `schede` sono voci del Config: una linguetta («sez9») o una
 * voce di una linguetta («sez4:telecamere»), nell'ordine delle parti. */
const voce = (chiave, area, glifo, schede) =>
  Object.freeze({ chiave, area, glifo, schede: Object.freeze(schede) });

export const VOCI = Object.freeze([
  voce("integrazioni", "integrazioni", "🔗", ["integrazioni"]),

  voce("home", "plancia", "🏠", ["sez0", "todo", "sez8"]),
  voce("automazioni", "plancia", "⏰", ["automazioni"]),
  voce("schermi", "plancia", "📟", ["muro", "occhio"]),
  voce("mie", "plancia", "⭐", ["entita", "mie"]),

  voce("energia", "energia", "⚡", ["sez1", "accumulo"]),
  voce("auto", "energia", "🚗", ["sez2", "gdanav"]),
  voce("ups", "energia", "🔌", ["ups"]),

  voce("clima", "clima", "❄️", ["sez9"]),
  voce("temperature", "clima", "🌡️", ["sez7", "meteo"]),
  voce("acqua-calda", "clima", "☀️", ["sez3"]),
  voce("giardino", "clima", "💧", ["irr", "piante", "pool", "contatori"]),

  voce("stanze", "casa", "🛋️", ["stanze"]),
  voce("luci", "casa", "💡", ["luci", "feste"]),
  voce("tapparelle", "casa", "🪟", ["tapp"]),
  voce("elettrodomestici", "casa", "🧺", ["appliances", "prese"]),
  voce("media", "casa", "🎵", ["media", "media_radio", "sport"]),
  voce("robot", "casa", "🤖", ["robot", "stampanti"]),
  voce("persone", "casa", "👪", ["people", "animali", "salute"]),
  voce("batterie", "casa", "🔋", ["batterie"]),

  voce("antifurto", "sicurezza", "🛡️", ["sez4"]),
  voce("telecamere", "sicurezza", "📹", ["sez4:telecamere"]),
  voce("porte", "sicurezza", "🚪", ["varchi", "presenza"]),
  voce("cancelli", "sicurezza", "🔑", ["doors", "citofono"]),

  voce("allerte", "avvisi", "⚠️", ["allerte", "avvisi"]),
  voce("agenda", "avvisi", "📅", ["agenda", "rifiuti"]),
  voce("alexa", "avvisi", "🔊", ["alexa", "alexa_avvisi", "alexa_musica"]),

  voce("server", "macchine", "🖥️", ["sez6"]),
  voce("macchine", "macchine", "🗄️", ["sez6:macchine"]),
  voce("internet", "macchine", "🌐", ["sez6:internet"]),
  voce("scollegati", "macchine", "🔌", ["scollegati"]),

  voce("impostazioni", "sistema", "⚙️", ["visib"]),
  voce("backup", "sistema", "💾", ["backup"]),
  voce("diagnostica", "sistema", "🩺", ["runtime"]),
]);

/* Le famiglie dell'alberatura che non hanno un'area con lo stesso nome. */
const AREA_DELLA_FAMIGLIA = Object.freeze({ alexa: "avvisi" });

/** L'area di una famiglia dell'alberatura. */
export function areaDellaFamiglia(famiglia) {
  const chiave = pulito(famiglia);
  if (AREA_DELLA_FAMIGLIA[chiave]) return AREA_DELLA_FAMIGLIA[chiave];
  return AREE.some((area) => area.chiave === chiave) ? chiave : "casa";
}

/**
 * Le sezioni che ci sono davvero, date le voci del Config a video.
 *
 * Una sezione tiene solo le sue voci che esistono, e senza nessuna non
 * compare. Una voce che nessuna sezione nomina diventa una sezione da sola,
 * nell'area della sua famiglia: `sola: true` dice a chi disegna che il nome è
 * quello della linguetta.
 */
export function vociPresenti(presenti = []) {
  const ci = new Set(presenti.map(pulito).filter(Boolean));
  const usate = new Set();
  const risultato = [];
  for (const una of VOCI) {
    const schede = una.schede.filter((id) => ci.has(id));
    if (!schede.length) continue;
    schede.forEach((id) => usate.add(id));
    risultato.push({ ...una, schede });
  }
  for (const id of ci) {
    if (usate.has(id)) continue;
    const { scheda } = schedaDellaVoce(id);
    risultato.push({
      chiave: `sola:${id}`,
      area: areaDellaFamiglia(famigliaDellaScheda(scheda)),
      glifo: "",
      schede: [id],
      sola: true,
    });
  }
  return risultato;
}

/** Le sezioni presenti, raccolte per area nell'ordine delle aree. */
export function areeConVoci(presenti = []) {
  const voci = vociPresenti(presenti);
  return AREE.map((area) => ({
    ...area,
    voci: voci.filter((una) => una.area === area.chiave),
  })).filter((area) => area.voci.length);
}

/** La sezione che contiene una voce del Config, o `null`. */
export function voceDellaScheda(id, presenti = []) {
  const cercata = pulito(id);
  if (!cercata) return null;
  return vociPresenti(presenti).find((una) => una.schede.includes(cercata)) || null;
}

/**
 * Come sta una sezione, dalle chiavi di `cd_sections` delle sue schede.
 *
 * - `vede`: almeno una parte si vede nella plancia e ha qualcosa da mostrare;
 * - `vuota`: è accesa, ma non c'è ancora niente da mostrare;
 * - `spenta`: tutte le parti sono nascoste;
 * - `""`: nessuna parte si accende o si spegne (Impostazioni, Backup…).
 *
 * `accesa(chiave)` e `piena(chiave)` le passa chi chiama: è lui che sa leggere
 * le preferenze. `piena` risponde `false` solo quando sa che è vuota.
 */
export function statoDellaVoce(chiavi = [], accesa = () => true, piena = () => true) {
  const vere = chiavi.map(pulito).filter(Boolean);
  if (!vere.length) return "";
  if (vere.some((chiave) => accesa(chiave) && piena(chiave) !== false)) return "vede";
  if (vere.some((chiave) => accesa(chiave))) return "vuota";
  return "spenta";
}

/* Le parti di una linguetta troppo lunga per leggerla tutta d'un fiato.
 *
 * Impostazioni è alta più di cinquemila pixel: dentro ci sono i generali, le
 * sezioni accese, l'ordine della barra e la manutenzione. Qui si dice dove
 * comincia ogni parte; quello che c'è prima della seconda è della prima.
 * `primaDi: true` vuol dire che la parte comincia dal blocco che sta subito
 * sopra quello trovato (la riga di spiegazione che lo introduce). */
export const PARTI = Object.freeze({
  visib: Object.freeze([
    Object.freeze({ chiave: "generali", inizia: "" }),
    Object.freeze({ chiave: "sezioni", inizia: "#dm-elenco-sezioni" }),
    Object.freeze({ chiave: "manutenzione", inizia: ".ed-intro.mono", primaDi: true }),
  ]),
});

/** Le parti di una linguetta, o un elenco vuoto. */
export function partiDellaScheda(id) {
  return PARTI[pulito(id)] || [];
}

/**
 * A quale parte appartiene ogni blocco del corpo, in ordine.
 *
 * `blocchi` sono i figli del corpo; `trova(blocco, selettore)` dice se un
 * blocco è (o contiene) quello che il selettore cerca. Restituisce un elenco
 * lungo quanto `blocchi`, con la chiave della parte di ciascuno.
 */
export function partiDeiBlocchi(id, blocchi = [], trova = () => false) {
  const parti = partiDellaScheda(id);
  if (!parti.length) return blocchi.map(() => "");
  const inizi = parti.map((parte, indice) => {
    if (!indice || !parte.inizia) return indice ? Infinity : 0;
    const dove = blocchi.findIndex((blocco) => trova(blocco, parte.inizia));
    if (dove < 0) return Infinity;
    return parte.primaDi && dove > 0 ? dove - 1 : dove;
  });
  return blocchi.map((_blocco, posto) => {
    let scelta = parti[0].chiave;
    parti.forEach((parte, indice) => {
      if (posto >= inizi[indice]) scelta = parte.chiave;
    });
    return scelta;
  });
}
