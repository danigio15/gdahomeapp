/* I varchi di casa: quali contatti guardare, e come stanno (#367, #377).
 *
 * «In verde dovrebbe segnare i sensori contact chiusi e in rosso quelli
 * aperti … almeno a colpo d'occhio so quante finestre sono aperte in questo
 * momento» (#367).
 *
 * «Si potrebbe avere una sezione porte: c'e' gia' Finestre per le tapparelle,
 * ma porte sarebbe utile per notificare lo stato delle porte che hanno sensori,
 * magari che la card principale come per le luci mostri solo il numero di porte
 * aperte» (#377).
 *
 * Sono la stessa domanda, fatta da due persone: dei contatti porta-finestra si
 * vuole sapere quanti sono aperti adesso, e quali. Non e' la sezione Finestre —
 * quella governa le tapparelle, e ha un motore per comandarle — e non e'
 * «Apri porte/cancelli», che manda comandi a serrature e rele'. Qui non si
 * comanda niente: si guarda, ed e' proprio quello che serviva.
 *
 * Non c'e' niente da configurare per cominciare, come per il fumo e per
 * l'aria: un contatto lo dichiara Home Assistant col suo `device_class`, e chi
 * ne ha uno se lo ritrova. La configurazione serve solo a correggere quel
 * rilevamento — togliere il sensore del frigo che qualcuno ha etichettato
 * «door», aggiungere quello che nessuno ha etichettato, dare un nome piu'
 * chiaro di «Contact 4B» — ed e' la stessa forma della scheda dell'aria,
 * perche' e' lo stesso problema.
 *
 * Il verso girato lo dice `verso-aperture.js`, e il giudizio aperto/chiuso lo
 * dice `varchi-in-configurazione.js`: sono gia' scritti, e riscriverli qui
 * vorrebbe dire che prima o poi la pagina e la configurazione si
 * contraddicono.
 */

import { conLaRiga, conLeRighe, righeDichiarate, senzaLaRiga } from "./elenco-dichiarato.js";
import {
  CAMPO_ESCLUSIONE,
  comeStaLEsclusione,
  lInterruttoreDelVarco,
} from "./l-esclusione-del-varco.js";
import { contactEntity, inferriataEntity } from "./shutter-window.js";
import { CLASSI_DEL_VARCO, comeStaIlVarco, eUnVarco } from "./varchi-in-configurazione.js";

const clean = (valore) => String(valore ?? "").trim();

/** Dove si scrive la configurazione dei varchi. */
export const CHIAVE_VARCHI = "cd_varchi";

/* Porta o finestra, scritto da chi abita la casa (#162).
 *
 * «Varchi aperti somma insieme contatti di porte e finestre.» La fascia sotto
 * il meteo adesso li dice separati, e per separarli basterebbe la classe che
 * Home Assistant da' al contatto — `door`, `window`. Ma la classe la mette chi
 * ha fatto l'integrazione, non chi abita la casa: «impianti dove i contatti
 * porta-finestra possono avere classificazioni non uniformi». Una centrale
 * d'allarme dichiara `opening` tutti i suoi ingressi, un modulo economico
 * dichiara `door` anche la finestra del bagno.
 *
 * Quindi la riga si tiene una parola sua: porta o finestra. Vuota vuol dire
 * «come dice Home Assistant», ed e' com'e' ogni riga di prima. */
export const CAMPO_TIPO = "tipo";

/** I due tipi di varco che la fascia sa dire. */
export const TIPI_DEL_VARCO = Object.freeze(["porta", "finestra"]);

/* I campi in piu' che una riga di varco si tiene: l'interruttore che lo
 * esclude dall'antifurto (#136) e se e' una porta o una finestra (#162).
 * Passano per nome dall'elenco dichiarato, come la famiglia delle Macchine,
 * perche' un elenco esplicito e' l'unica forma che dice cosa si salva e cosa
 * e' roba di passaggio. */
export const CAMPI_IN_PIU = Object.freeze([CAMPO_ESCLUSIONE, CAMPO_TIPO]);

/**
 * Porta o finestra: la parola scritta nella riga, poi la casella delle
 * Finestre, poi la classe di Home Assistant.
 *
 * Un contatto scritto nella casella dell'anta di una riga delle Finestre e'
 * una finestra perche' qualcuno l'ha detto, e vale piu' della classe. Tutto
 * quello che Home Assistant non chiama `window` e' una porta: la porta di
 * casa, il portone del garage, l'«opening» generico delle centrali — e chi
 * non e' d'accordo lo scrive nella riga.
 */
export function tipoDelVarco({ entity, classe, tipo } = {}, finestre = null) {
  const scritto = clean(tipo);
  if (TIPI_DEL_VARCO.includes(scritto)) return scritto;
  if (finestre?.has?.(clean(entity))) return "finestra";
  return clean(classe) === "window" ? "finestra" : "porta";
}

/* Solo un contatto dice se un'anta e' aperta (#162).
 *
 * «Usare esclusivamente sensori di contatto (binary_sensor) per lo stato
 * aperto/chiuso.» La scheda dei Varchi accetta anche un `cover.*` — un
 * lucernario motorizzato — e la pagina lo mostra, ma nel conto delle porte e
 * delle finestre aperte entra solo chi ha un sensore sull'anta: una serratura
 * sbloccata non e' una porta aperta, e un motore su non e' un'anta aperta. */
export function eUnContatto(entity) {
  return clean(entity).startsWith("binary_sensor.");
}

/** Le classi che contano come varco: le stesse del rilevamento, non una copia. */
export { CLASSI_DEL_VARCO };

/* Il disegno di serie di un varco, dalla classe che Home Assistant gli ha dato.
 *
 * Erano quattro emoji di sistema — porta, finestra, casa diroccata, cartello
 * di lavori — e «icone sempre quelle del catalogo nostro» (#74). Un'emoji
 * cambia faccia da un telefono all'altro, e la casa diroccata come portone del
 * garage non la riconosceva nessuno. Adesso sono nomi del catalogo di casa, e
 * sono solo il PUNTO DI PARTENZA: il disegno vero lo sceglie chi configura la
 * riga, fra i tredici che la scheda gli mette davanti.
 */
const DISEGNI = Object.freeze({
  door: "door",
  window: "window",
  garage_door: "garage-door",
  opening: "doorway",
});

/** Il disegno di serie di un varco, dalla classe di Home Assistant. */
export function disegnoDelVarco(classe) {
  return DISEGNI[clean(classe)] || "door";
}

/**
 * La configurazione, ripulita.
 *
 * `escluse` e `aggiunte` sono elenchi di entita'; `nomi` e' il nome che si e'
 * voluto dare a un contatto quando quello dell'integrazione non dice niente.
 */
export function normalizzaVarchi(stored) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const elenco = (valori) =>
    (Array.isArray(valori) ? valori : [])
      .map(clean)
      .filter((entity) => entity.includes("."))
      .filter((entity, indice, tutti) => tutti.indexOf(entity) === indice);
  const nomi = {};
  for (const [entity, nome] of Object.entries(
    dato.nomi && typeof dato.nomi === "object" ? dato.nomi : {},
  )) {
    const id = clean(entity);
    const scritto = clean(nome);
    if (id.includes(".") && scritto) nomi[id] = scritto;
  }
  return { escluse: elenco(dato.escluse), aggiunte: elenco(dato.aggiunte), nomi };
}

/* I contatti dichiarati dentro le righe delle Finestre.
 *
 * Un contatto scritto nella casella dell'anta di una riga delle Finestre e'
 * una DICHIARAZIONE — l'ha battuta chi abita la casa, e dice «questa e' una
 * finestra» meglio di qualunque etichetta automatica. Vale quanto uno aggiunto
 * a mano nella scheda dei Varchi, e infatti entra dalla stessa porta.
 */
export function contattiDichiaratiNelleFinestre(righe) {
  const presi = [];
  for (const item of Array.isArray(righe) ? righe : [])
    for (const entity of [contactEntity(item), inferriataEntity(item)]) {
      const id = clean(entity);
      if (id.includes(".")) presi.push(id);
    }
  return [...new Set(presi)];
}

/**
 * La configurazione dei varchi, coi contatti delle Finestre fra gli aggiunti.
 *
 * Perche' sta qui e non in chi disegna la Home (la segnalazione #19).
 *
 * Quei contatti li aggiungeva la tessera della Home, da sola, al momento di
 * disegnarsi. La scheda dei Varchi e la pagina Varchi non ne sapevano niente:
 * nella scheda «nessun contatto trovato», e in Home le finestre li'. E siccome
 * la scheda non li elencava, non si potevano nemmeno togliere — l'esclusione
 * vince su tutto, ma vince solo su quello che si vede.
 *
 * Adesso la lista e' una sola e la leggono tutti e tre dallo stesso posto: chi
 * disegna la Home, la pagina, e la scheda dove si mettono le X. Quello che si
 * vede in Home e' quello che la scheda elenca, e una X lo toglie da tutti e
 * due.
 */
export function varchiConLeFinestre(config, righeDelleFinestre) {
  const dichiarati = contattiDichiaratiNelleFinestre(righeDelleFinestre);
  const base = config && typeof config === "object" && !Array.isArray(config) ? config : {};
  if (!dichiarati.length) return base;
  return {
    ...base,
    aggiunte: [...(Array.isArray(base.aggiunte) ? base.aggiunte : []), ...dichiarati],
  };
}

/* ── L'ELENCO DICHIARATO (#74) ────────────────────────────────────────────
 *
 * «La sezione si autocompila, cosa che avevo detto gia' di eliminare, e sotto
 *  compaiono ancora quelle che ho eliminato da sopra. Va cambiata per tutte
 *  quelle che hanno questa cosa.»
 *
 * La regola — cosa vuol dire dichiarare, e la differenza fra «non lo so» e
 * «non ne voglio nessuno» — sta in `elenco-dichiarato.js`, perche' e' la
 * stessa per tutte e quattro le schede che avevano questo difetto. Qui si
 * riespone com'e', cosi' chi legge i varchi trova tutto da una porta sola.
 */
export { conLaRiga, conLeRighe, righeDichiarate, senzaLaRiga };

/**
 * Le righe che il rilevamento proporrebbe adesso.
 *
 * Serve a due cose, ed e' la stessa risposta: il ripiego di chi non ha mai
 * dichiarato niente, e quello che scrive il tasto «Prendi quelli che Home
 * Assistant ha trovato». Porta dentro tutto quello che la scheda di prima
 * mostrava — i nomi che uno aveva gia' scritto compresi, e senza quelli che
 * aveva gia' escluso — perche' chi aggiorna non deve ritrovarsi a rifare un
 * lavoro che aveva gia' fatto.
 */
export function varchiDaImportare(states = {}, config, nomeDi = (entity) => entity) {
  const scelte = normalizzaVarchi(config);
  const righe = [];
  for (const [entity, stato] of Object.entries(states || {})) {
    if (scelte.escluse.includes(entity)) continue;
    const aggiunto = scelte.aggiunte.includes(entity);
    if (!aggiunto && !eUnVarco(entity, stato)) continue;
    righe.push({
      entity,
      name: scelte.nomi[entity] || clean(nomeDi(entity)) || entity,
      icon: disegnoDelVarco(clean(stato?.attributes?.device_class) || "door"),
    });
  }
  return righe.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Se questa entita' e' un varco di casa.
 *
 * Lo dice la riga che qualcuno ha scritto nella scheda. Finche' nessuno ne ha
 * scritte, lo dice il rilevamento di prima — `device_class` piu' le scelte
 * vecchie — perche' chi non apre mai la configurazione non deve vedersi
 * sparire la pagina per un aggiornamento.
 */
export function eUnVarcoDiCasa(entity, stato, config) {
  const id = clean(entity);
  if (!id) return false;
  const dichiarate = righeDichiarate(config, CAMPI_IN_PIU);
  if (dichiarate) return dichiarate.some((riga) => riga.entity === id);
  const scelte = normalizzaVarchi(config);
  if (scelte.escluse.includes(id)) return false;
  if (scelte.aggiunte.includes(id)) return id.includes(".");
  return eUnVarco(id, stato);
}

/** Se c'e' qualcosa da mostrare: almeno un varco con la sua entita'. */
export function varchiConfigurati(states = {}, config) {
  const dichiarate = righeDichiarate(config, CAMPI_IN_PIU);
  if (dichiarate) return dichiarate.some((riga) => riga.entity);
  return Object.entries(states || {}).some(([entity, stato]) =>
    eUnVarcoDiCasa(entity, stato, config),
  );
}

/* Quando questo varco ha cambiato stato l'ultima volta.
 *
 * `last_changed` e' l'ultimo cambio di STATO, che e' quello che serve:
 * `last_updated` si muove anche quando cambia solo un attributo, e direbbe
 * «aperta da un minuto» di una porta ferma da ieri. Torna `null` quando Home
 * Assistant non lo dice: una porta senza storia non e' una porta appena
 * aperta. */
export function istanteDelCambio(stato) {
  const quando = Date.parse(clean(stato?.last_changed) || clean(stato?.last_updated) || "");
  return Number.isFinite(quando) ? quando : null;
}

/**
 * I varchi di casa, letti: nome, disegno, e come stanno.
 *
 * L'ordine e' quello che serve a chi guarda: prima gli aperti — sono la
 * risposta alla domanda — poi i muti, che sono una sorveglianza che manca, e
 * in fondo i chiusi, che sono la buona notizia. Dentro ogni gruppo, per nome.
 *
 * `glifo` e' il nome di un disegno del catalogo, non un'emoji: chi disegna lo
 * passa a `disegnoDelCatalogo`. Si chiama ancora cosi' perche' e' il campo che
 * quattro pagine leggono, e rinominarlo era un giro di parole in piu' senza
 * niente in cambio.
 *
 * `dispositivi` e' la mappa entita' → dispositivo del registro, quando la
 * plancia se la ricorda: serve a trovare l'interruttore d'esclusione che sta
 * sulla stessa zona della centrale (#136). Senza, lo si cerca per nome.
 */
export function varchiDiCasa(
  states = {},
  config,
  invertiti,
  nomeDi = (entity) => entity,
  finestre = null,
  dispositivi = null,
) {
  const dichiarate = righeDichiarate(config, CAMPI_IN_PIU);
  const scelte = normalizzaVarchi(config);
  const letta = (entity, nome, icona, esclusione, tipoScritto = "") => {
    const stato = states?.[entity];
    const classe = clean(stato?.attributes?.device_class) || "door";
    const { interruttore, trovato } = lInterruttoreDelVarco(
      entity,
      esclusione,
      states,
      dispositivi,
    );
    return {
      entity,
      name: clean(nome) || clean(nomeDi(entity)) || entity,
      classe,
      glifo: clean(icona) || disegnoDelVarco(classe),
      /* Porta o finestra (#162), e se lo ha detto qualcuno o lo si e' dedotto:
       * la scheda mostra la differenza, la fascia sotto il meteo usa il primo. */
      tipo: tipoDelVarco({ entity, classe, tipo: tipoScritto }, finestre),
      tipoScritto: TIPI_DEL_VARCO.includes(clean(tipoScritto)) ? clean(tipoScritto) : "",
      stato: comeStaIlVarco(entity, stato, invertiti),
      /* Escluso dall'antifurto, o no (#136). Sono due campi e non uno perche'
       * sono due domande diverse: `esclusione` dice se questo varco si PUO'
       * escludere — cioe' se c'e' un interruttore, scritto o trovato — e
       * `escluso` come sta adesso. Un varco che si puo' escludere e il cui
       * interruttore non risponde ha il primo e non il secondo, ed e' proprio
       * il caso in cui non si disegna nessun tasto. `esclusioneTrovata` dice
       * se l'ha trovato la plancia: la scheda lo fa vedere. */
      esclusione: interruttore,
      esclusioneTrovata: trovato,
      escluso: comeStaLEsclusione(interruttore, states),
      /* Da quando sta cosi' (#406): «l'ultima apertura o cambio stato». Sotto
       * il nome c'era l'entity_id, che chi guarda la pagina non ha mai
       * chiesto — «volendo il nome del sensore potrebbe essere obsoleto». Qui
       * si porta l'istante grezzo di Home Assistant; a dirlo in parole ci
       * pensa chi disegna, che sa che lingua si parla. */
      da: istanteDelCambio(stato),
    };
  };

  const righe = dichiarate
    ? /* Una riga cominciata e non finita — c'e' il nome, manca l'entita' — sta
       * nella scheda e lo dice, ma sulla pagina non ci va: non c'e' niente da
       * mostrare, e nel conto degli aperti sarebbe un muto inventato. */
      dichiarate
        .filter((riga) => riga.entity)
        .map((riga) =>
          letta(riga.entity, riga.name, riga.icon, riga[CAMPO_ESCLUSIONE], riga[CAMPO_TIPO]),
        )
    : Object.entries(states || {})
        .filter(([entity, stato]) => eUnVarcoDiCasa(entity, stato, config))
        .map(([entity]) => letta(entity, scelte.nomi[entity], ""));

  const peso = (riga) => (riga.stato === "aperto" ? 0 : riga.stato === "" ? 1 : 2);
  return righe.sort((a, b) => peso(a) - peso(b) || a.name.localeCompare(b.name));
}

/**
 * Il nome e il tipo che la scheda dei Varchi da' a ogni contatto, senza
 * guardare gli stati: li legge chi mostra quei contatti altrove — le «Altre
 * letture» del pannello a muro — perche' «Contact 4B» rinominato qui non
 * torni «Contact 4B» la'. Solo quello che qualcuno ha scritto: un tipo dedotto
 * dalla classe lo deduce gia' chi legge.
 */
export function nomiETipiDeiVarchi(config) {
  const nomi = { ...normalizzaVarchi(config).nomi };
  const tipi = {};
  for (const riga of righeDichiarate(config, CAMPI_IN_PIU) || []) {
    if (!riga.entity) continue;
    if (clean(riga.name)) nomi[riga.entity] = clean(riga.name);
    if (TIPI_DEL_VARCO.includes(clean(riga[CAMPO_TIPO])))
      tipi[riga.entity] = clean(riga[CAMPO_TIPO]);
  }
  return { nomi, tipi };
}

/**
 * Il conto: quanti aperti, quanti chiusi, quanti non rispondono.
 *
 * Chi non risponde non conta ne' fra gli aperti ne' fra i chiusi: contarlo
 * chiuso sarebbe una bugia tranquillizzante, ed e' la stessa regola con cui li
 * conta la configurazione.
 */
export function contoDeiVarchi(righe = []) {
  const tutte = Array.isArray(righe) ? righe : [];
  const aperti = tutte.filter((riga) => riga?.stato === "aperto");
  const muti = tutte.filter((riga) => !clean(riga?.stato));
  /* Le porte e le finestre aperte, separate, e solo quelle col contatto
   * (#162). Una riga senza `tipo` — letta da chi non passa per `varchiDiCasa` —
   * si giudica dalla sua classe, con la stessa regola. */
  const aperteDiTipo = (quale) =>
    aperti.filter(
      (riga) => eUnContatto(riga.entity) && (riga.tipo || tipoDelVarco(riga)) === quale,
    );
  return {
    porte: aperteDiTipo("porta"),
    finestre: aperteDiTipo("finestra"),
    aperti: aperti.length,
    chiusi: tutte.length - aperti.length - muti.length,
    muti: muti.length,
    totale: tutte.length,
    nomi: aperti.map((riga) => clean(riga.name)).filter(Boolean),
    /* Le righe aperte, non solo quante sono (#482).
     *
     * La fascia sotto il meteo dice «3 varchi aperti» e mette i nomi nel
     * titolo, e per farlo le serve la stessa lista che la tessera usa per la
     * didascalia. Filtrarla una seconda volta la' vorrebbe dire due regole su
     * cosa conta come aperto, e due regole sulla stessa cosa divergono al
     * primo caso strano: un contatto che non risponde. Qui la regola e' una. */
    aperte: aperti,
  };
}
