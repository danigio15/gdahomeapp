/* La plancia a muro: un tablet fisso, una schermata sola, comandi grandi.
 *
 * «Creami una plancia prettamente per dispositivi a muro: minimal, con comandi
 * ben precisi.» Non e' un'altra plancia da riempire da capo: e' una plancia
 * della casa che si accende «a muro» dal suo config, e che le cose — stanze,
 * luci, clima, tapparelle, azioni, antifurto — le prende da un'altra plancia,
 * di solito la principale. Qui si scrive solo COSA mostrare e COME si
 * comporta: quali pagine, con quale modello, quali sei comandi.
 *
 * Questo file non tocca la pagina: legge e pulisce. Tutto quello che qui si
 * decide si prova senza browser.
 *
 * ── Perche' i comandi puntano e non copiano ─────────────────────────────────
 *
 * Un comando a muro dice «la luce `light.tavolo`», non «la luce Tavolo con la
 * sua icona e la sua stanza». Il nome, il disegno e lo stato si leggono ogni
 * volta dalla plancia di origine e da Home Assistant: rinominare la luce nella
 * principale la rinomina anche sul tablet, e una luce tolta lascia il suo
 * posto vuoto invece di comandare un'entita' che non c'e' piu'. */

import { opzioniDelCampanello } from "./il-campanello-a-muro.js";
import { alarmHiddenModes, centraliAllarme, entitaDellaCentrale } from "./alarm-panel.js";
import {
  CASELLA_DELLO_SCATTATO,
  eScattatoAdesso,
  ilModoChiedeIlCodice,
  normalizzaScattato,
} from "./antifurto-su-misura.js";
import { canonicalClimateType } from "./device-model.js";
import { seminaLeVociStoriche, vociTermicheDellaFonte } from "./voci-termiche.js";
import { ingressiScritti } from "./le-zone-della-centrale.js";
import { spicchioDelVento, vistaDelMeteoDa } from "./la-pagina-meteo.js";
import { genereDelComando, partiDelComando } from "./comandi-accanto.js";
import { immaginePulita } from "./immagine-del-riquadro.js";
import { immagineDellaStanza } from "./disegno-automatico-della-stanza.js";
import { lettoriConfigurati } from "./media-player.js";
import { STILI_DEL_RIPOSO, secondiPerFoto } from "./il-riposo-vivo.js";
import { isDerivedEntity, powerPairSource, signedSource } from "./signed-energy.js";
import { allocateSourceFlows } from "./energy-flow-truth.js";
import { isCharging, nomeDellaPersona, personViewModel } from "./person-model.js";
import { stanzaAllAperto, temperatureEntries } from "./room-overview.js";
import { autoDallaPlancia, autoPulita, fotoDelleAuto } from "./la-ricarica-al-muro.js";

export const CHIAVE_MURO = "cd_muro";

/* «Dare la possibilita' di fare sezioni personalizzate, tipo luci con tutte le
 * luci di casa, clima freddo e caldo.» Oltre alle tre di partenza:
 * - `personale`: sei posti scelti a mano, di qualunque cosa, senza stanza;
 * - `luci`: tutte le luci della casa;
 * - `freddo` e `caldo`: le unita' del clima che raffrescano o che scaldano
 *   (la pompa di calore sta in tutte e due, come nella pagina Clima). */
/* «Come sezioni da gestire e vedere riusciamo a fare meglio?» Le pagine da
 * guardare, oltre a quelle da comandare:
 * - `tapparelle`: tutte le tapparelle della casa, come `luci`;
 * - `ambienti`: una tessera per stanza, con temperatura, umidita' e luci
 *   accese, che cambia mentre cambia la casa;
 * - `telecamere`: le telecamere della plancia di origine, tutte insieme;
 * - `energia`: quanto consuma la casa adesso, quanto fa il solare, la rete e
 *   la batteria;
 * - `musica`: il lettore che suona, grande, con la copertina, i tasti, il
 *   volume e le sorgenti; accanto gli altri lettori della casa;
 * - `meteo`: «la sezione meteo della plancia su un tablet grande e' bella,
 *   la vorrei a muro come pagina intera». Com'e' adesso in grande, ora per
 *   ora e i prossimi giorni, dallo stesso meteo che il tablet mostra gia' in
 *   alto e sul riposo: niente da configurare in piu'. */
export const MODELLI = Object.freeze([
  "stanza",
  "scene",
  "ingresso",
  "personale",
  "luci",
  "clima",
  "tapparelle",
  "ambienti",
  "telecamere",
  "energia",
  "musica",
  "meteo",
  /* «Crea anche una sezione Auto dove poter gestire la ricarica auto
   * elettrica»: la batteria dell'auto, lo stato del cavo, la potenza e quando
   * finisce, e i tasti per avviare, fermare, cambiare la corrente, la
   * modalita' e il limite. Vedi `la-ricarica-al-muro.js`. */
  "auto",
  /* «Cerca di creare una cosa del genere per wall»: le pagine di una regia —
   * un pannello da sala riunioni, da auditorium, da chiesa — dove a muro non
   * si accendono le luci ma si alzano i microfoni, si gira la telecamera e si
   * avvia la sala. Vedi «la regia» piu' sotto. */
  "mixer",
  "telecamera",
  "comandi",
]);

/** Le pagine che si riempiono da sole con un intero gruppo della casa. */
export const MODELLI_ELENCO = Object.freeze(["luci", "clima", "tapparelle"]);

/* «Clima caldo e freddo non devono essere due sezioni ma una che si chiama
 * clima e dentro due tab caldo freddo, come la sezione clima.» Le pagine
 * nate come «freddo» o «caldo» diventano una pagina Clima che si apre su
 * quella linguetta. */
const PAGINE_CLIMA_DI_UNA_VOLTA = Object.freeze(["freddo", "caldo"]);
/* Le linguette su cui una pagina Clima si puo' aprire. La terza,
 * «Termostato», e' quella dei termostati col caldo e il freddo (i due
 * numeri), come nella sezione Clima: «mettici anche termostato come scelta,
 * manca». Chi non l'ha mai scelta — `zona` assente, «freddo» o «caldo» —
 * resta com'era. */
export const ZONE_DEL_CLIMA = Object.freeze(["freddo", "caldo", "termostato"]);
/* Come si mette in fila la pagina «Tutte le luci». «Nella sezione luci mi
 * devi dare la possibilita' di scegliere l'ordinamento delle luci»:
 * - `plancia`: come stanno nella plancia di origine (di serie, come prima);
 * - `stanza`: insieme quelle della stessa stanza, le stanze nell'ordine della
 *   plancia, e dentro la stanza per nome;
 * - `nome`: per nome, dalla A alla Z;
 * - `mano`: come le ha messe in fila chi configura (`ordineLuci`). */
export const ORDINI_DELLE_LUCI = Object.freeze(["plancia", "stanza", "nome", "mano"]);
/* Le luci messe in fila a mano che una pagina ricorda: piu' di quante ne ha
 * una casa vera. */
export const LUCI_A_MANO_AL_MASSIMO = 200;
/* Come si vede la pagina Clima: le schede del clima di sempre, o le azioni
 * rapide «uguale a come esce dal popup clima» della plancia principale — le
 * linguette Freddo e Caldo, una griglia di tasti quadrati, e il tocco che
 * accende coi passi rapidi di ogni unita'. */
export const VISTE_DEL_CLIMA = Object.freeze(["schede", "rapido"]);
/* Otto pagine: quattro bastavano per una stanza, non per la cucina che e'
 * anche l'ingresso e il posto da cui si guarda il giardino. Con piu' di
 * quattro, le linguette mostrano solo il disegno e il nome di quella aperta. */
export const PAGINE_AL_MASSIMO = 8;
/** I posti di una pagina, se nessuno ha scelto un'altra griglia. */
export const POSTI = 6;

/* La griglia di una pagina: quanti posti, e come stanno in orizzontale. In
 * verticale colonne e righe si scambiano. Quattro posti grandi per chi guarda
 * da lontano, dodici piccoli per chi ha tanto da comandare. */
export const GRIGLIE = Object.freeze({
  4: Object.freeze({ colonne: 2, righe: 2 }),
  6: Object.freeze({ colonne: 3, righe: 2 }),
  8: Object.freeze({ colonne: 4, righe: 2 }),
  9: Object.freeze({ colonne: 3, righe: 3 }),
  12: Object.freeze({ colonne: 4, righe: 3 }),
  /* «Se riempio le 12 caselle solo di dati tecnici della casa c'e' molto
   * spazio inutilizzato e se ne potrebbero mettere di piu'.» Le letture hanno
   * la loro tessera compatta, e su un tablet grande ne stanno sedici, venti,
   * ventiquattro. */
  16: Object.freeze({ colonne: 4, righe: 4 }),
  20: Object.freeze({ colonne: 5, righe: 4 }),
  24: Object.freeze({ colonne: 6, righe: 4 }),
});
export const POSTI_AL_MASSIMO = 24;

/* La griglia che una pagina nuova sceglie da se': le telecamere stanno meglio
 * in quattro, l'energia ha le sue quattro tessere. */
const GRIGLIA_DI_SERIE = Object.freeze({ telecamere: 4, energia: 4, ambienti: 6 });

/** Quanti posti ha questa pagina. */
export function postiDellaPagina(pagina) {
  const n = Number(pagina?.griglia);
  return GRIGLIE[n] ? n : POSTI;
}

/** Colonne e righe della pagina, per come e' girato il tablet. */
export function grigliaDellaPagina(pagina, versoScelto = "orizzontale") {
  const g = GRIGLIE[postiDellaPagina(pagina)];
  return versoScelto === "verticale"
    ? { colonne: g.righe, righe: g.colonne }
    : { colonne: g.colonne, righe: g.righe };
}

/* Le forme della griglia quando i riquadri sono meno dei posti, in
 * orizzontale e dalla piu' piccola: uno prende tutto, due a meta', tre e
 * quattro in quattro, e cosi' via fino alla griglia piu' grande. In verticale
 * colonne e righe si scambiano. */
const FORME_PER_QUANTI = Object.freeze([
  [1, 1],
  [2, 1],
  [2, 2],
  [3, 2],
  [4, 2],
  [3, 3],
  [4, 3],
  [4, 4],
  [5, 4],
  [6, 4],
]);

/**
 * La griglia per quanti riquadri ci sono davvero.
 *
 * «In questa paginetta ho lasciato solo il predefinito dell'antifurto, ma pur
 * togliendo tutto rimane piccolo e non si espande pur essendoci spazio.» La
 * griglia scelta nel config — sei, otto, dodici posti — era la misura di ogni
 * casella: un riquadro solo restava un sesto della pagina, e il resto vuoto.
 * Adesso la griglia scelta e' il tetto: con meno riquadri la pagina prende la
 * forma piu' piccola che li contiene, senza mai superare le colonne e le righe
 * scelte. Un riquadro prende tutta la pagina, due la dividono a meta', tre e
 * quattro stanno in quattro caselle.
 *
 * Se l'ultima riga resta corta, l'ultimo riquadro si allarga fin dove finisce
 * (`larga`, quante colonne prende): tre riquadri sono due sopra e uno largo
 * sotto, non tre e un buco.
 *
 * `griglia` sono le colonne e le righe di adesso (gia' girate per il verso del
 * tablet). Con tanti riquadri quanti i posti, o piu', o nessuno, la griglia
 * resta quella scelta (`adatta` falso).
 */
export function grigliaPerQuanti(quanti, griglia) {
  const colonne = Math.max(1, Math.floor(Number(griglia?.colonne)) || 1);
  const righe = Math.max(1, Math.floor(Number(griglia?.righe)) || 1);
  const n = Math.floor(Number(quanti));
  const scelta = { colonne, righe, larga: 1, adatta: false };
  if (!(n >= 1) || n >= colonne * righe) return scelta;
  const verticale = righe > colonne;
  for (const [orizzontali, verticali] of FORME_PER_QUANTI) {
    const c = verticale ? verticali : orizzontali;
    const r = verticale ? orizzontali : verticali;
    if (c * r < n || c > colonne || r > righe) continue;
    return { colonne: c, righe: r, larga: Math.min(c, c * r - n + 1), adatta: true };
  }
  return scelta;
}

/* Il colore della pagina: quello del suo tipo, o uno di questi. */
export const COLORI_DELLE_PAGINE = Object.freeze([
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#64748b",
]);
export const TIPI_DI_COMANDO = Object.freeze([
  "luce",
  "clima",
  "tapparella",
  "entita",
  "azione",
  "vuoto",
  /* «Se ci fosse un on e off di uno switch che sono due entita' separate, si
   * potrebbe nei riquadri smezzarlo e fare in uno unico on e off? Unico nome,
   * ma con ON e OFF uno a destra e uno a sinistra.» Il riquadro dei due tasti:
   * un nome solo, e in alto, al posto dell'interruttore, ON a sinistra e OFF a
   * destra, ognuno con la sua entita'. Vedi `servizioDelTasto` piu' sotto. */
  "duetasti",
]);

/* Le entita' che hanno una card loro: la luce col cursore, il clima col meno e
 * il piu', la tapparella coi tre tasti. Tutto il resto — una presa, una
 * serratura, un sensore, uno script — e' una card «entita'» che fa la cosa
 * giusta per il suo dominio. */
const CARTE_DEDICATE = Object.freeze({ light: "luce", climate: "clima", cover: "tapparella" });

/** Che card fa questa entita' sul tablet. */
export function tipoDellEntita(id) {
  return CARTE_DEDICATE[String(id || "").split(".")[0]] || "entita";
}

/* I tasti di una tapparella, sulla sua card e nella sua finestra.
 *
 * «Sulla personalizzata la modifica che hai fatto del clima serve anche sulle
 * tapparelle, per far comparire i pulsanti diretti senza entrarci dentro.» I
 * tasti ▲ ■ ▼ ora stanno sempre sulla card; ma non tutte le coperture sanno
 * fare tutto: una tenda che si apre e si chiude soltanto non ha il «ferma», e
 * un tasto che manda un servizio che Home Assistant rifiuta e' peggio di un
 * tasto che non c'e'. Lo dicono i `supported_features` della cover: 1 apre,
 * 2 chiude, 8 ferma (4 e' la posizione, che vive nella finestra). Senza il
 * numero — un'entita' vecchia, o finta — i tasti sono tutti e tre, come prima.
 * Restituisce le chiavi dei tasti nell'ordine in cui si vedono: «su» (▲),
 * «ferma» (■), «giu» (▼). */
const APRE = 1;
const CHIUDE = 2;
const FERMA = 8;
export function tastiDellaTapparella(attributi = {}) {
  const f = Number(attributi?.supported_features);
  if (
    attributi?.supported_features === undefined ||
    attributi?.supported_features === null ||
    !Number.isFinite(f)
  )
    return ["su", "ferma", "giu"];
  return [
    ...(f & APRE ? ["su"] : []),
    ...(f & FERMA ? ["ferma"] : []),
    ...(f & CHIUDE ? ["giu"] : []),
  ];
}

/* Quale temperatura il tablet mostra dove c'e' il meteo — in alto accanto
 * all'ora e sul riposo. «Il meteo lo possiamo scegliere, ma la temperatura no,
 * perche' e' quella geolocalizzata del weather: potresti mettere la scelta di
 * un sensore interno, come la barra della Home.»
 * - `meteo`: quella di fuori, dell'entita' meteo (com'era sempre);
 * - `casa`: quella del sensore «in casa» — lo stesso campo che il riposo usava
 *   gia' (`riposo.sensore`), vuoto vuol dire la stanza della prima pagina. Un
 *   sensore solo per le due cose: due caselle che potevano dire due numeri
 *   diversi per la stessa «temperatura in casa» avrebbero solo confuso. */
export const TEMPERATURE_MOSTRATE = Object.freeze(["meteo", "casa"]);
/* Dove sta il sensore della temperatura: «In casa» o «Fuori». */
export const DOVE_STA_IL_SENSORE = Object.freeze(["casa", "fuori"]);

/* Un posto lasciato vuoto apposta in mezzo agli altri: «il quinto lo voglio
 * libero». Senza, i posti dopo scivolerebbero avanti. */
const POSTO_VUOTO = Object.freeze({ tipo: "vuoto" });

/* Toglie i posti vuoti in coda: in mezzo contano, in fondo no. */
function senzaVuotiInCoda(posti) {
  const fuori = [...posti];
  while (fuori.length && fuori[fuori.length - 1].tipo === "vuoto") fuori.pop();
  return fuori;
}
export const ORIENTAMENTI = Object.freeze(["auto", "orizzontale", "verticale"]);
/* Come si disegna la card del clima: quella del muro, raccolta, o quella
 * della plancia principale, col numero della stanza grande e la riga della
 * temperatura. */
export const CARTE_DEL_CLIMA = Object.freeze(["muro", "plancia"]);
export const TEMI = Object.freeze(["plancia", "scuro", "chiaro", "orario"]);
export const MINUTI_DI_RIPOSO = Object.freeze([1, 2, 5, 10, 30]);
export const PROFILO_DI_ORIGINE = "primary";

const testo = (valore, massimo = 80) =>
  String(valore ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, massimo);
const entita = (valore) => {
  const pulita = testo(valore, 255).toLowerCase();
  return /^[a-z_]+\.[a-z0-9_]+$/.test(pulita) ? pulita : "";
};
const ora = (valore, ripiego) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(testo(valore, 5));
  if (!m) return ripiego;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return ripiego;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
};
const scelta = (valore, ammesse, ripiego) => (ammesse.includes(valore) ? valore : ripiego);
const vero = (valore, ripiego) => (typeof valore === "boolean" ? valore : ripiego);
const profilo = (valore) => {
  const pulito = testo(valore, 64).toLowerCase();
  return /^[a-z0-9][a-z0-9-]{0,63}$/.test(pulito) ? pulito : PROFILO_DI_ORIGINE;
};

/* Il PIN per uscire: da quattro a otto cifre, o niente. Un PIN piu' corto si
 * indovina guardando le ditate sul vetro. */
export function pinPulito(valore) {
  const cifre = String(valore ?? "").replace(/\D/g, "");
  return cifre.length >= 4 && cifre.length <= 8 ? cifre : "";
}

/**
 * Un comando di un posto: cosa comanda, e come si presenta sul tablet.
 *
 * «Devi dare la possibilita' di personalizzare le 6 card e scegliere a
 * piacimento cosa inserire»: un posto prende qualunque entita' di Home
 * Assistant o qualunque azione della plancia, e ognuno ha il suo nome, la sua
 * riga sotto e il suo disegno. Il tipo lo decide l'entita' — una luce scelta
 * a mano fa la card della luce — e non chi l'ha scritto.
 */
export function comandoPulito(input) {
  if (!input || typeof input !== "object") return null;
  const tipo = scelta(input.tipo, TIPI_DI_COMANDO, "");
  if (!tipo) return null;
  if (tipo === "vuoto") return { ...POSTO_VUOTO };
  /* «Riquadri con l'immagine»: una foto di casa o un disegno da riquadro che
   * riempie il posto (`immagine-del-riquadro.js`). Si tiene solo se e' una
   * di casa — un indirizzo del ponte o di Home Assistant, o un disegno del
   * catalogo — coi numeri dentro i loro confini; altrimenti il posto resta
   * col suo disegno, come se non ci fosse. */
  const immagine = immaginePulita(input.immagine);
  const aspetto = {
    nome: testo(input.nome, 40),
    sotto: testo(input.sotto, 80),
    disegno: testo(input.disegno, 32),
    ...(immagine ? { immagine } : {}),
  };
  if (tipo === "azione") {
    const azione = testo(input.azione, 80);
    if (!azione) return null;
    return { tipo, azione, ...aspetto };
  }
  const id = entita(input.entita);
  if (!id) return null;
  if (tipo === "duetasti") {
    /* Qui il tipo lo decide chi l'ha scritto, non l'entita': due tasti di
     * una luce restano due tasti, non la card della luce col cursore. Senza
     * il tasto OFF non e' un riquadro dei due tasti, e il posto resta vuoto
     * piuttosto che mostrare un OFF che non spegne niente. Lo stato e'
     * facoltativo: un'entita' scritta male vale come non scritta. */
    const spegne = entita(input.entitaOff);
    if (!spegne) return null;
    return { tipo, entita: id, entitaOff: spegne, stato: entita(input.stato), ...aspetto };
  }
  return { tipo: tipoDellEntita(id), entita: id, ...aspetto };
}

/* ── Il riquadro dei due tasti ────────────────────────────────────────────
 *
 * Ogni tasto «attiva» la sua entita' e basta: non e' un interruttore che va e
 * viene, e premere ON due volte lascia acceso. Un pulsante si preme, uno
 * script o una scena partono, un'automazione scatta, e tutto il resto — un
 * interruttore, un input_boolean, una luce — si accende. Chi ha due entita'
 * separate per accendere e spegnere (il relè a impulsi, il telecomando
 * imparato, i due pulsanti del led) le ha cosi' tutte e due sotto un nome. */
const DOMINI_CHE_SI_PREMONO = Object.freeze(["button", "input_button"]);
const DOMINI_CHE_PARTONO = Object.freeze(["script", "scene"]);
/* Le entita' del tasto ON che dicono da sole se la cosa e' accesa: quando lo
 * stato non e' scritto, il riquadro guarda loro. Un pulsante o uno script no:
 * dopo la pressione tornano come prima, e non dicono niente. */
const DOMINI_CHE_DICONO_LO_STATO = Object.freeze(["switch", "input_boolean", "light"]);

/** Il servizio che manda il tocco su un tasto dei due: `{ domain, service, data }`. */
export function servizioDelTasto(id) {
  const pulita = entita(id);
  if (!pulita) return null;
  const d = dominioDi(pulita);
  const data = { entity_id: pulita };
  if (DOMINI_CHE_SI_PREMONO.includes(d)) return { domain: d, service: "press", data };
  if (DOMINI_CHE_PARTONO.includes(d)) return { domain: d, service: "turn_on", data };
  if (d === "automation") return { domain: d, service: "trigger", data };
  if (DOMINI_CHE_DICONO_LO_STATO.includes(d)) return { domain: d, service: "turn_on", data };
  /* Il resto (una ventola, un telecomando, una valvola) lo accende Home
   * Assistant col servizio di tutti: ogni dominio ha il suo «accendi». */
  return { domain: "homeassistant", service: "turn_on", data };
}

/** Da quale entita' il riquadro dei due tasti legge se e' acceso: quella
 * scritta come stato, o il tasto ON quando e' un interruttore, una luce, un
 * input_boolean. Vuoto: il riquadro non sa lo stato e dice «Comando». */
export function statoDeiDueTasti(comando) {
  if (!comando || comando.tipo !== "duetasti") return "";
  const scritto = entita(comando.stato);
  if (scritto) return scritto;
  const on = entita(comando.entita);
  return DOMINI_CHE_DICONO_LO_STATO.includes(dominioDi(on)) ? on : "";
}

/* Una scena: un'azione della plancia di origine o un'entita' qualunque — una
 * scena, uno script, un tasto — col nome, la riga sotto e il disegno. */
function scenaPulita(input) {
  if (!input || typeof input !== "object") return null;
  const tipo = input.tipo || (input.entita && !input.azione ? "entita" : "azione");
  const comando = comandoPulito({ ...input, tipo });
  if (!comando) return null;
  /* Nelle scene un'entita' e' sempre una tessera grande: anche una luce qui
   * e' «accendi», non il cursore. E i due tasti, che le Scene non hanno,
   * diventano la tessera del solo tasto ON. */
  if (!comando.entita) return comando;
  const { entitaOff: _off, stato: _stato, ...tessera } = comando;
  return { ...tessera, tipo: "entita" };
}

const INGRESSO_VUOTO = Object.freeze({
  centrale: "",
  telecamera: "",
  apri: "",
  apri2: "",
  nomeApri: "",
  nomeApri2: "",
  esco: "",
  rientro: "",
  campanello: "",
  /* Le scelte del campanello (`il-campanello-a-muro.js`). */
  suono: "dindon",
  volume: 70,
  accendiSchermo: true,
  tieniAcceso: true,
  parla: false,
  persone: true,
  finestre: true,
  /* La tessera del citofono nella pagina Ingresso: «mi compare la
   * telecamera anche se non ne ho da impostare» (#337). Si puo' togliere; e
   * senza telecamera e senza tasti per aprire non c'e' comunque. */
  citofono: true,
  aree: [],
  /* Le aree della sezione Sicurezza tolte dal muro con la loro spunta: tutte
   * le altre ci sono, anche quelle aggiunte dopo in Sicurezza. */
  areeNascoste: [],
  letture: [],
  /* Il nome e il tipo che chi configura da' a una lettura: «le finestre, che
   * le vede porte, non riesco a rinominarle». Vuoti, quelli della scheda
   * Varchi della plancia di origine, poi quelli di Home Assistant. */
  nomiLetture: {},
  tipiLetture: {},
  comandi: [],
});

/* «L'antifurto non gestisce piu' partizioni come abbiamo fatto sul telefono»:
 * sul telefono la sezione Sicurezza ha le sue aree (`cd_centrali`), e
 * l'Ingresso del tablet ne mostrava una sola. Qui si scrive quali aree e in
 * che ordine; vuoto, tutte quelle della plancia di origine. Sei al massimo:
 * oltre, un pannello a muro non e' piu' un colpo d'occhio. */
export const AREE_AL_MASSIMO = 6;
/* Quante aree della Sicurezza si possono togliere dal muro con la spunta:
 * piu' di quante una casa ne abbia mai. */
const AREE_NASCOSTE_AL_MASSIMO = 24;

/* «Dentro la pagina dell'antifurto ci metterei la possibilita' di riprendere
 * altri dati, tipo se ci sono finestre aperte. Magari allo stesso modo come
 * sull'audio.» Come le «Altre letture» e gli «Altri comandi» della Musica:
 * un elenco di entita' da guardare — sensori, porte e finestre, serrature,
 * tapparelle — e uno da toccare. */
export const LETTURE_DELL_INGRESSO_AL_MASSIMO = 12;
export const COMANDI_DELL_INGRESSO_AL_MASSIMO = 8;
const DOMINI_DA_LEGGERE = Object.freeze([
  "binary_sensor",
  "sensor",
  "lock",
  "cover",
  "number",
  "input_number",
  "input_text",
  "input_select",
  "select",
  "input_boolean",
  "switch",
  "valve",
  "device_tracker",
  "person",
]);
/* I comandi: quelli che la Musica gia' accetta (`comandi-accanto.js`), piu'
 * la serratura e la tapparella, che accanto all'antifurto sono di casa. Un
 * telecomando col suo comando si scrive `remote.nome:comando`. */
const DOMINI_DA_TOCCARE = Object.freeze(["lock", "cover"]);

/** Se quell'entita' si puo' guardare fra le «Altre letture» dell'ingresso. */
/** Se la pagina Ingresso mostra la tessera del citofono (#337). */
export function ciEIlCitofono(ingresso = {}) {
  if (ingresso?.citofono === false) return false;
  return Boolean(ingresso?.telecamera || ingresso?.apri || ingresso?.apri2);
}

export function eLetturaDellIngresso(id) {
  return DOMINI_DA_LEGGERE.includes(dominioDi(entita(id)));
}

/** Se quella voce si puo' toccare fra gli «Altri comandi» dell'ingresso. */
export function eComandoDellIngresso(voce) {
  const { entity, comando } = partiDelComando(voce);
  if (!entita(entity)) return false;
  if (comando) return true;
  /* Una tendina si sceglie, non si tocca: fra le letture si guarda. */
  const genere = genereDelComando(entity);
  return (genere && genere !== "tendina") || DOMINI_DA_TOCCARE.includes(dominioDi(entity));
}

const unici = (voci) => [...new Set(voci.filter(Boolean))];
const voci = (valore) => (Array.isArray(valore) ? valore : []);

/* Le letture, e per ognuna il nome e il tipo scritti nel Config del muro: si
 * tengono solo quelli delle letture che ci sono ancora. Il tipo vale solo per
 * un contatto (`binary_sensor`), l'unico che sia una porta o una finestra. */
const TIPI_DELLA_LETTURA = Object.freeze(["porta", "finestra"]);

function lettureScritte(dentro) {
  const letture = unici(voci(dentro.letture).map(entita).filter(eLetturaDellIngresso)).slice(
    0,
    LETTURE_DELL_INGRESSO_AL_MASSIMO,
  );
  const mappa = (valore) =>
    valore && typeof valore === "object" && !Array.isArray(valore) ? valore : {};
  const nomi = {};
  const tipi = {};
  for (const id of letture) {
    const nome = testo(mappa(dentro.nomiLetture)[id], 40);
    if (nome) nomi[id] = nome;
    const tipo = testo(mappa(dentro.tipiLetture)[id], 10);
    if (dominioDi(id) === "binary_sensor" && TIPI_DELLA_LETTURA.includes(tipo)) tipi[id] = tipo;
  }
  return { letture, nomiLetture: nomi, tipiLetture: tipi };
}

function ingressoPulito(input = {}) {
  const dentro = input && typeof input === "object" ? input : {};
  return {
    centrale: entita(dentro.centrale),
    telecamera: entita(dentro.telecamera),
    apri: entita(dentro.apri),
    apri2: entita(dentro.apri2),
    /* I nomi dei due tasti sul tablet: «Cancello», «Portoncino». Vuoti, il
     * nome dell'entita'. */
    nomeApri: testo(dentro.nomeApri, 32),
    nomeApri2: testo(dentro.nomeApri2, 32),
    esco: testo(dentro.esco, 80),
    rientro: testo(dentro.rientro, 80),
    /* Il campanello: quando suona, il pannello si sveglia e apre il citofono
     * da solo, col video e i tasti per aprire. Un sensore che si accende, o
     * un evento di Home Assistant che scatta. */
    campanello: entita(dentro.campanello),
    /* E come suona: il suono e il suo volume, se lo schermo si accende quando
     * suona, se resta acceso (di notte al minimo) e se c'e' «Parla». */
    ...opzioniDelCampanello(dentro),
    persone: vero(dentro.persone, INGRESSO_VUOTO.persone),
    finestre: vero(dentro.finestre, INGRESSO_VUOTO.finestre),
    citofono: vero(dentro.citofono, INGRESSO_VUOTO.citofono),
    aree: unici(
      voci(dentro.aree)
        .map(entita)
        .filter((id) => id.startsWith("alarm_control_panel.")),
    ).slice(0, AREE_AL_MASSIMO),
    areeNascoste: unici(
      voci(dentro.areeNascoste)
        .map(entita)
        .filter((id) => id.startsWith("alarm_control_panel.")),
    ).slice(0, AREE_NASCOSTE_AL_MASSIMO),
    ...lettureScritte(dentro),
    comandi: unici(
      voci(dentro.comandi)
        .map((voce) => {
          const { entity, comando } = partiDelComando(testo(voce, 160));
          const id = entita(entity);
          return id && comando ? `${id}:${comando}` : id;
        })
        .filter(eComandoDellIngresso),
    ).slice(0, COMANDI_DELL_INGRESSO_AL_MASSIMO),
  };
}

/**
 * Le aree dell'antifurto dell'Ingresso, ognuna col suo nome.
 *
 * Quelle scelte nella pagina, nel loro ordine (com'era prima delle spunte);
 * senza scelta, la centrale scritta come si faceva prima (una sola, come
 * prima); senza nemmeno quella, le aree della plancia di origine, nel loro
 * ordine, tranne quelle tolte con la spunta (`areeNascoste`): una nuova
 * aggiunta in Sicurezza arriva sul muro da sola. Il nome e' quello che l'area ha
 * nella sezione Sicurezza della plancia di origine o, se li' non ne ha, in
 * quella del pannello stesso (`qui`); vuoto se non ne ha uno.
 */
export function areeDellIngresso(pagina, fonte = {}, qui = {}) {
  const ing = pagina?.ingresso || {};
  /* Prima il nome della plancia di origine, poi quello della Sicurezza del
   * pannello stesso.
   *
   * Prima era al contrario, e il muro restava coi nomi vecchi anche dopo
   * averli cambiati nel Config della plancia di origine. I nomi di qui
   * sono quelli che il tablet si tiene in memoria, e la pagina leggera del
   * muro non li riscarica mai: restano quelli dell'ultima volta che sul
   * tablet girava la plancia intera. Quelli della plancia di origine invece
   * li manda il ponte, freschi, a ogni cambio di configurazione. Quelli di qui
   * restano per le aree a cui l'origine non da' un nome. */
  const nomi = new Map();
  for (const a of [...elenco(fonte.aree), ...elenco(qui.aree)]) {
    const id = entita(a?.entita);
    const nome = testo(a?.nome, 40);
    if (id && nome && !nomi.has(id)) nomi.set(id, nome);
  }
  const scelte = elenco(ing.aree).map(entita).filter(Boolean);
  const vecchia = entita(ing.centrale);
  const ids = scelte.length
    ? scelte
    : vecchia
      ? [vecchia]
      : elenco(fonte.centrali)
          .map(entita)
          .filter((id) => id && !elenco(ing.areeNascoste).map(entita).includes(id));
  return unici(ids)
    .slice(0, AREE_AL_MASSIMO)
    .map((id) => ({ entita: id, nome: nomi.get(id) || "" }));
}

/* Le porte e le finestre si contano insieme: «Finestre aperte: 2» dice di
 * piu' di due etichette «Aperta». */
const CLASSI_DELLE_APERTURE = Object.freeze({
  window: "finestre",
  door: "porte",
  garage_door: "porte",
  opening: "aperture",
});

/**
 * Le «Altre letture» dell'ingresso, come si mostrano: i sensori di porte e
 * finestre messi insieme in un conto — quando sono almeno due — e le altre
 * una per una.
 *
 * `tipi` e' porta o finestra per entita', come l'ha scritto chi configura.
 *
 * `gruppo` e' `null` o `{ tipo, tutte, aperte }`: `tipo` dice come chiamarlo
 * («finestre» se sono tutte finestre, «porte» se sono tutte porte,
 * «aperture» se sono di piu' tipi), `aperte` sono quelle aperte adesso.
 */
export function lettureDellIngresso(letture = [], stati = {}, tipi = {}) {
  const ids = elenco(letture).map(entita).filter(Boolean);
  /* Porta o finestra scritto da chi configura vale piu' della classe: un
   * modulo economico, o una centrale, dichiara `door` anche le finestre. */
  const scritto = (id) => ({ porta: "porte", finestra: "finestre" })[tipi?.[id]] || "";
  const classe = (id) =>
    dominioDi(id) === "binary_sensor"
      ? scritto(id) ||
        CLASSI_DELLE_APERTURE[String(stati?.[id]?.attributes?.device_class || "")] ||
        ""
      : "";
  const aperture = ids.filter((id) => classe(id));
  if (aperture.length < 2) return { gruppo: null, singole: ids };
  const generi = unici(aperture.map(classe));
  return {
    gruppo: {
      tipo: generi.length === 1 ? generi[0] : "aperture",
      tutte: aperture,
      aperte: aperture.filter((id) => String(stati?.[id]?.state) === "on"),
    },
    singole: ids.filter((id) => !aperture.includes(id)),
  };
}

const RIGA_PIENA = Object.freeze({ clima: true, antifurto: true, persone: true, meteo: true });

let contatore = 0;
const nuovoId = () => `p${Date.now().toString(36)}${(contatore++).toString(36)}`;

/** Una pagina del tablet. */
export function paginaPulita(input, indice = 0) {
  const dentro = input && typeof input === "object" ? input : {};
  const vecchia = PAGINE_CLIMA_DI_UNA_VOLTA.includes(dentro.modello) ? dentro.modello : "";
  const modello = vecchia ? "clima" : scelta(dentro.modello, MODELLI, "stanza");
  const id = /^[a-z0-9-]{1,24}$/.test(String(dentro.id || "")) ? dentro.id : `p${indice + 1}`;
  /* `posti` e' come la chiamavano le plance della 1.11.1: vale lo stesso. */
  const scritta = Number(dentro.griglia ?? dentro.posti);
  const griglia = GRIGLIE[scritta] ? scritta : GRIGLIA_DI_SERIE[modello] || POSTI;
  const comandi = senzaVuotiInCoda(
    (Array.isArray(dentro.comandi) ? dentro.comandi : [])
      .slice(0, griglia)
      .map((c) => comandoPulito(c) || { ...POSTO_VUOTO }),
  );
  const scene = senzaVuotiInCoda(
    (Array.isArray(dentro.scene) ? dentro.scene : [])
      .slice(0, griglia)
      .map((c) =>
        c?.tipo === "vuoto" ? { ...POSTO_VUOTO } : scenaPulita(c) || { ...POSTO_VUOTO },
      ),
  );
  const riga = { ...RIGA_PIENA };
  if (dentro.riga && typeof dentro.riga === "object")
    for (const chiave of Object.keys(RIGA_PIENA))
      riga[chiave] = vero(dentro.riga[chiave], RIGA_PIENA[chiave]);
  return {
    id,
    modello,
    titolo: testo(dentro.titolo, 32),
    /* Il disegno della linguetta: vuoto, quello del tipo di pagina. */
    disegno: testo(dentro.disegno, 32),
    /* Il colore della linguetta e del titolo: vuoto, quello del tipo. */
    colore: COLORI_DELLE_PAGINE.includes(String(dentro.colore || "").toLowerCase())
      ? String(dentro.colore).toLowerCase()
      : "",
    griglia,
    /* Su quale linguetta si apre la pagina Clima. */
    zona: scelta(vecchia || dentro.zona, ZONE_DEL_CLIMA, "freddo"),
    /* Con cosa accende il ⏻ di una pagina Clima: il comando rapido della
     * plancia — modalita', gradi e ventola di quella stanza — o la prima
     * modalita' che il condizionatore dichiara, come prima. */
    accensione: scelta(dentro.accensione, ["rapido", "ultima"], "rapido"),
    /* Come si vede una pagina Clima: le schede, o le azioni rapide del
     * popup Clima della plancia principale. */
    vista: scelta(dentro.vista, VISTE_DEL_CLIMA, "schede"),
    /* La griglia del Clima rapido: quanti posti, come le altre pagine
     * (`GRIGLIE`), o 0 per la disposizione automatica di sempre, che sceglie
     * colonne e righe dalla forma dello schermo. «Devi dare la possibilita' di
     * scegliere organizzazione tipo 3x3, 4x3, 2x2 come per tutte le altre
     * cose.» E' un campo suo, non `griglia`: quella c'e' sempre (sei, di
     * serie) e cambierebbe la pagina di chi non ha mai scelto niente. */
    grigliaRapida: GRIGLIE[Number(dentro.grigliaRapida)] ? Number(dentro.grigliaRapida) : 0,
    /* In che ordine stanno le luci della pagina «Tutte le luci», e — con
     * «A mano» — la fila scelta. Le luci che la plancia di origine non ha
     * piu' si lasciano a chi la legge (`luciInOrdine`): tornano al loro
     * posto se tornano. */
    ordine: scelta(dentro.ordine, ORDINI_DELLE_LUCI, "plancia"),
    ordineLuci: unici(voci(dentro.ordineLuci).map(entita)).slice(0, LUCI_A_MANO_AL_MASSIMO),
    stanza: testo(dentro.stanza, 80),
    /* `scelti` dice se i comandi li ha scelti qualcuno. Finche' e' falso la
     * pagina segue la stanza: una luce aggiunta nella principale compare da
     * sola sul tablet. */
    scelti: vero(dentro.scelti, comandi.length > 0),
    comandi,
    scene,
    riga,
    ingresso: ingressoPulito(dentro.ingresso),
    energia: energiaPulita(dentro.energia),
    /* Le entita' della pagina Auto: vuote, quelle della plancia di origine. */
    auto: autoPulita(dentro.auto),
    /* I lettori della pagina Musica: vuoto, quelli della plancia di origine. */
    lettori: [...new Set((Array.isArray(dentro.lettori) ? dentro.lettori : []).map(entita))]
      .filter((id) => id.startsWith("media_player."))
      .slice(0, LETTORI_AL_MASSIMO),
    confermaUscita: vero(dentro.confermaUscita, false),
    /* Le tre pagine della regia: ognuna legge solo il suo pezzo. */
    mixer: mixerPulito(dentro.mixer),
    telecamera: telecameraPulita(dentro.telecamera),
    pulsanti: (Array.isArray(dentro.pulsanti) ? dentro.pulsanti : [])
      .slice(0, PULSANTI_AL_MASSIMO)
      .map(pulsantePulito)
      .filter(Boolean),
    fermaTutto: fermaTuttoPulito(dentro.fermaTutto),
    /* Le immagini delle tessere che non sono posti (l'energia, la musica, il
     * meteo, l'ingresso, i preset): la chiave di casa la sa chi la disegna.
     * Solo se ce n'e' qualcuna. */
    ...immaginiDelleTessere(dentro.immagini),
  };
}

/* Le chiavi delle tessere: una parola, o «lettore:media_player.sala». */
const CHIAVE_DELLA_TESSERA = /^[a-z0-9_]+(?::[a-z0-9_.-]+)?$/;
export const TESSERE_CON_IMMAGINE_AL_MASSIMO = 40;
function immaginiDelleTessere(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const fuori = {};
  for (const [chiave, valore] of Object.entries(input).slice(0, TESSERE_CON_IMMAGINE_AL_MASSIMO)) {
    const pulita = CHIAVE_DELLA_TESSERA.test(chiave) ? immaginePulita(valore) : null;
    if (pulita) fuori[chiave] = pulita;
  }
  return Object.keys(fuori).length ? { immagini: fuori } : {};
}

/* ── la regia: mixer, telecamera, comandi ────────────────────────────────
 *
 * «Cerca di creare una cosa del genere per wall»: un tablet da dieci pollici,
 * scuro, coi tasti grandi a sinistra e tre pagine — l'audio coi suoi cursori
 * in piedi, la telecamera con le frecce e i preset, i comandi d'avvio della
 * sala. Niente di tutto questo viene dalla plancia di origine: una regia non
 * ha stanze. Si scrive qui, entita' per entita'.
 *
 * Il mixer. Un canale e' un'entita' che ha un livello: un lettore
 * (`media_player`, il suo volume da 0 a 1) o un numero (`number`,
 * `input_number`, coi suoi min, max e passo — i dB di un mixer digitale). Il
 * muto e' quello del lettore, se lo sa fare, o un interruttore scelto a
 * parte, acceso vuol dire muto. Un canale senza ne' l'uno ne' l'altro non ha
 * il tasto: un tasto che non fa niente e' peggio di un tasto che non c'e'.
 *
 * «Perche' non prende i sensor. e i remote.?»: chi installa l'audio di una
 * sala ha anche questi. Un `sensor` col livello (dB, %) e' un canale da
 * guardare: lo stesso cursore in piedi, senza manopola, come un VU. Un
 * `remote` non ha un livello: si comanda con `remote.send_command`, e il
 * canale diventa ▲ / ▼ e il muto, ognuno col suo comando scritto nel config.
 * Un canale che si muove (un numero, un lettore, un telecomando) puo' avere
 * anche un sensore a parte che legge il livello vero («Livello letto»). Il
 * muto, oltre all'interruttore, puo' essere un telecomando (il suo comando) o
 * un tasto o uno script da premere: questi non dicono se e' muto.
 *
 * La telecamera. Le frecce, lo stop, lo zoom e i preset sono entita' da
 * premere — un `button`, uno `script`, una `scene` — che chi installa ha gia'
 * in Home Assistant: le telecamere PTZ le espongono cosi', e dove non lo
 * fanno uno script con `onvif.ptz` dentro fa lo stesso. Lo zoom puo' essere
 * anche un numero, e allora e' un cursore. Ogni tasto puo' essere anche un
 * `remote`, col comando da mandare scritto accanto.
 *
 * I comandi. Ognuno ha un tasto d'avvio e, se vuole, uno di stop: «AVVIO» e
 * «SPEGNIMENTO» sono due comandi di un tasto solo, le cinque sale sono cinque
 * comandi coi due tasti. Acceso lo dice l'entita' di stato scelta, o quella
 * dell'avvio quando sa dirlo (un interruttore, uno script che sta girando).
 * Un telecomando (`remote`) col comando scritto lo manda; senza comando si
 * accende e si spegne, come un interruttore. */
export const GRUPPI_AL_MASSIMO = 4;
export const CANALI_PER_GRUPPO = 8;
export const PRESET_AL_MASSIMO = 8;
export const PULSANTI_AL_MASSIMO = 8;
/* Il colore di un gruppo che nessuno ha scelto: il primo giallo, poi
 * l'azzurro e il verde, come sui banchi. */
export const COLORI_DEI_GRUPPI = Object.freeze(["#f59e0b", "#0ea5e9", "#10b981", "#ec4899"]);
/* I canali che si trascinano. */
export const DOMINI_DEL_FADER = Object.freeze(["media_player", "number", "input_number"]);
/* Tutti i canali: quelli che si trascinano, quelli da guardare (`sensor`) e
 * quelli coi tasti ▲ / ▼ (`remote`). */
export const DOMINI_DEL_CANALE = Object.freeze([...DOMINI_DEL_FADER, "sensor", "remote"]);
/* Il muto: un interruttore (acceso vuol dire muto), un telecomando col suo
 * comando, o qualcosa da premere. */
export const DOMINI_DEL_MUTO = Object.freeze([
  "switch",
  "input_boolean",
  "remote",
  "button",
  "input_button",
  "script",
]);
/* I comandi di un telecomando che nessuno ha scritto: i nomi piu' comuni. */
export const COMANDI_DEL_CANALE = Object.freeze({
  su: "volume_up",
  giu: "volume_down",
  muto: "mute",
});
export const COMANDI_DELLA_TELECAMERA = Object.freeze({
  su: "up",
  giu: "down",
  sinistra: "left",
  destra: "right",
  stop: "stop",
  zoomPiu: "zoom_in",
  zoomMeno: "zoom_out",
});
export const DOMINI_DA_PREMERE = Object.freeze([
  "button",
  "input_button",
  "script",
  "scene",
  "switch",
  "input_boolean",
  "automation",
  "light",
  "fan",
  "remote",
]);
/* Chi si accende e si spegne: per loro «stop» vuol dire spegnere. Un
 * telecomando lo e' solo senza un comando da mandare. */
const SI_SPENGONO = new Set(["switch", "input_boolean", "light", "fan", "automation"]);
const siSpegne = (id, comando = "") =>
  SI_SPENGONO.has(dominioDi(id)) || (dominioDi(id) === "remote" && !comando);
const DIREZIONI = Object.freeze(["su", "giu", "sinistra", "destra", "stop"]);

const dominioDi = (id) => String(id || "").split(".")[0];
function entitaDi(valore, domini) {
  const id = entita(valore);
  return id && domini.includes(dominioDi(id)) ? id : "";
}
const colorePulito = (valore) =>
  COLORI_DELLE_PAGINE.includes(String(valore || "").toLowerCase())
    ? String(valore).toLowerCase()
    : "";
/* Il comando di un telecomando, come Home Assistant lo vuole: una parola. */
const parolaDelComando = (valore) => testo(valore, 64);
/* Un numero scritto, o niente: la scala di un sensore. */
const numeroOVuoto = (valore) =>
  valore === null ||
  valore === undefined ||
  String(valore).trim() === "" ||
  !Number.isFinite(Number(valore))
    ? null
    : Number(valore);

/**
 * Un canale del mixer: l'entita' col livello, il nome, il muto; per un
 * telecomando i suoi comandi, per un sensore la sua scala, e il sensore che
 * legge il livello vero di un canale che si muove.
 */
export function canalePulito(input) {
  const dentro = typeof input === "string" ? { entita: input } : input;
  if (!dentro || typeof dentro !== "object") return null;
  const id = entitaDi(dentro.entita, DOMINI_DEL_CANALE);
  if (!id) return null;
  const d = dominioDi(id);
  const muto = entitaDi(dentro.muto, DOMINI_DEL_MUTO);
  const letto = d === "sensor" ? "" : entitaDi(dentro.letto, ["sensor"]);
  const telecomando = d === "remote";
  const mutoDaComando = telecomando || dominioDi(muto) === "remote";
  const conScala = d === "sensor" || Boolean(letto);
  return {
    entita: id,
    nome: testo(dentro.nome, 24),
    muto,
    letto,
    suComando: telecomando ? parolaDelComando(dentro.suComando) || COMANDI_DEL_CANALE.su : "",
    giuComando: telecomando ? parolaDelComando(dentro.giuComando) || COMANDI_DEL_CANALE.giu : "",
    mutoComando: mutoDaComando
      ? parolaDelComando(dentro.mutoComando) || COMANDI_DEL_CANALE.muto
      : "",
    dispositivo: mutoDaComando ? testo(dentro.dispositivo, 64) : "",
    min: conScala ? numeroOVuoto(dentro.min) : null,
    max: conScala ? numeroOVuoto(dentro.max) : null,
    ...conImmagine(dentro),
  };
}

/* «Lo devi aggiungere a tutti»: ogni voce che sul tablet e' una card — un
 * posto, un canale, un comando della regia, la telecamera — puo' portare la
 * sua immagine. Solo se e' di casa; senza, la chiave non c'e'. */
function conImmagine(dentro) {
  const immagine = immaginePulita(dentro?.immagine);
  return immagine ? { immagine } : {};
}

/** Il canale vuoto: il volume totale che nessuno ha scelto. */
export const CANALE_VUOTO = Object.freeze({
  entita: "",
  nome: "",
  muto: "",
  letto: "",
  suComando: "",
  giuComando: "",
  mutoComando: "",
  dispositivo: "",
  min: null,
  max: null,
});

/** Quanti canali ricorda un preset del mixer. */
export const LIVELLI_AL_MASSIMO = 40;

/* I livelli scritti dentro un preset del mixer: per ogni canale che si
 * muove, dove va il cursore e com'e' il muto. Il lettore si scrive in
 * percento, come si legge sul tablet; un numero, nella sua unita'. */
function livelliPuliti(lista) {
  const visti = new Set();
  return (Array.isArray(lista) ? lista : [])
    .map((l) => (l && typeof l === "object" ? l : {}))
    .map((l) => {
      const scritto = l.valore === "" || l.valore === null || l.valore === undefined;
      const valore = scritto ? NaN : Number(l.valore);
      const entita = entitaDi(l.entita, DOMINI_DEL_FADER);
      return {
        entita,
        valore: !Number.isFinite(valore)
          ? null
          : dominioDi(entita) === "media_player"
            ? tra(valore, 0, 100)
            : valore,
        muto:
          l.muto === true || l.muto === "si"
            ? true
            : l.muto === false || l.muto === "no"
              ? false
              : null,
      };
    })
    .filter((l) => l.entita && (l.valore !== null || l.muto !== null))
    .filter((l) => !visti.has(l.entita) && visti.add(l.entita))
    .slice(0, LIVELLI_AL_MASSIMO);
}

/* I preset: tasti che premono un'entita' — una scena, uno script, un tasto,
 * o un telecomando col suo comando. Della telecamera (le posizioni) e del
 * mixer (la sala gia' impostata: solo parlato, parlato e video, musica).
 * «Ma i preset devi dare anche la possibilita' di configurarlo direttamente»:
 * quello del mixer puo' anche non premere niente e avere i suoi livelli. */
function presetPuliti(lista, { coiLivelli = false } = {}) {
  const fuori = (Array.isArray(lista) ? lista : [])
    .map((p) => (p && typeof p === "object" ? p : {}))
    .map((p) => {
      const id = entitaDi(p.entita, DOMINI_DA_PREMERE);
      const preset = {
        entita: id,
        nome: testo(p.nome, 24),
        comando: dominioDi(id) === "remote" ? parolaDelComando(p.comando) : "",
      };
      if (coiLivelli) preset.livelli = livelliPuliti(p.livelli);
      return preset;
    })
    .filter((p) => p.entita || p.livelli?.length)
    .slice(0, PRESET_AL_MASSIMO);
  /* Il preset di un telecomando senza comando: il suo numero. */
  fuori.forEach((p, k) => {
    if (dominioDi(p.entita) === "remote" && !p.comando) p.comando = `preset_${k + 1}`;
  });
  return fuori;
}

function mixerPulito(input) {
  const dentro = input && typeof input === "object" ? input : {};
  /* Un gruppo resta anche vuoto: e' appena nato nel config, e i canali
   * arrivano dopo. Sul tablet un gruppo senza canali non si disegna. */
  const gruppi = (Array.isArray(dentro.gruppi) ? dentro.gruppi : [])
    .slice(0, GRUPPI_AL_MASSIMO)
    .map((g) => (g && typeof g === "object" ? g : {}))
    .map((g) => ({
      nome: testo(g.nome, 24),
      colore: colorePulito(g.colore),
      canali: (Array.isArray(g.canali) ? g.canali : [])
        .map(canalePulito)
        .filter(Boolean)
        .slice(0, CANALI_PER_GRUPPO),
    }));
  const master = canalePulito(dentro.master) || { ...CANALE_VUOTO };
  return { gruppi, master, preset: presetPuliti(dentro.preset, { coiLivelli: true }) };
}

/** Il colore di un gruppo: quello scelto, o quello del suo posto. */
export function coloreDelGruppo(gruppo, indice = 0) {
  return gruppo?.colore || COLORI_DEI_GRUPPI[indice % COLORI_DEI_GRUPPI.length];
}

function telecameraPulita(input) {
  const dentro = input && typeof input === "object" ? input : {};
  const fuori = { entita: entitaDi(dentro.entita, ["camera"]) };
  /* Un tasto che e' un telecomando porta il suo comando accanto
   * (`suComando`, `zoomPiuComando`…): vuoto, il nome piu' comune. */
  const tasto = (chiave) => {
    fuori[chiave] = entitaDi(dentro[chiave], DOMINI_DA_PREMERE);
    fuori[`${chiave}Comando`] =
      dominioDi(fuori[chiave]) === "remote"
        ? parolaDelComando(dentro[`${chiave}Comando`]) || COMANDI_DELLA_TELECAMERA[chiave]
        : "";
  };
  for (const d of DIREZIONI) tasto(d);
  fuori.zoom = entitaDi(dentro.zoom, ["number", "input_number"]);
  tasto("zoomPiu");
  tasto("zoomMeno");
  fuori.preset = presetPuliti(dentro.preset);
  fuori.dispositivo = telecomandiDellaTelecamera(fuori) ? testo(dentro.dispositivo, 64) : "";
  /* L'immagine della telecamera: il fondo del video quando il video non c'e'
   * (la telecamera spenta, o non ancora scelta). */
  Object.assign(fuori, conImmagine(dentro));
  return fuori;
}

const telecomandiDellaTelecamera = (tc) =>
  [...DIREZIONI, "zoomPiu", "zoomMeno"].some((k) => dominioDi(tc[k]) === "remote") ||
  tc.preset.some((p) => dominioDi(p.entita) === "remote");

/* Un comando della pagina Comandi. Resta anche col solo nome: nel config si
 * scrive prima il nome e poi si sceglie l'entita'. Sul tablet uno senza
 * entita' non si disegna. */
function pulsantePulito(input) {
  if (!input || typeof input !== "object") return null;
  const fuori = {
    nome: testo(input.nome, 32),
    disegno: testo(input.disegno, 32),
    colore: colorePulito(input.colore),
    avvio: entitaDi(input.avvio, DOMINI_DA_PREMERE),
    stop: entitaDi(input.stop, DOMINI_DA_PREMERE),
    stato: entita(input.stato),
  };
  /* Un telecomando manda il comando scritto; senza, si accende e si spegne. */
  fuori.avvioComando =
    dominioDi(fuori.avvio) === "remote" ? parolaDelComando(input.avvioComando) : "";
  fuori.stopComando = dominioDi(fuori.stop) === "remote" ? parolaDelComando(input.stopComando) : "";
  fuori.dispositivo =
    dominioDi(fuori.avvio) === "remote" || dominioDi(fuori.stop) === "remote"
      ? testo(input.dispositivo, 64)
      : "";
  Object.assign(fuori, conImmagine(input));
  return fuori.nome || fuori.avvio || fuori.stop ? fuori : null;
}

/* «Ferma tutto»: un'entita' sola, o lo stop di ogni comando. Un telecomando
 * manda il suo comando, o senza si spegne. */
function fermaTuttoPulito(input) {
  const dentro = input && typeof input === "object" ? input : {};
  const id = entitaDi(dentro.entita, DOMINI_DA_PREMERE);
  const telecomando = dominioDi(id) === "remote";
  return {
    attivo: vero(dentro.attivo, false),
    entita: id,
    comando: telecomando ? parolaDelComando(dentro.comando) : "",
    dispositivo: telecomando ? testo(dentro.dispositivo, 64) : "",
  };
}

/** I comandi che il tablet sa davvero premere. */
export function pulsantiDellaPagina(pagina) {
  return (pagina?.pulsanti || []).filter((p) => p.avvio || p.stop);
}

/** I gruppi del mixer che hanno almeno un canale. */
export function gruppiDelMixer(pagina) {
  return (pagina?.mixer?.gruppi || [])
    .map((g, i) => ({ ...g, colore: coloreDelGruppo(g, i) }))
    .filter((g) => g.canali.length);
}

const IGNOTO = new Set(["", "unavailable", "unknown"]);
const VOLUME_SET = 4;
const VOLUME_MUTE = 8;
const arrotonda = (n) => Number(Number(n).toFixed(6));
const tra = (n, min, max) => Math.min(max, Math.max(min, n));

/** La posizione di un valore fra min e max, da 0 (in fondo) a 1 (in cima). */
export function posizioneDelValore(valore, min = 0, max = 1) {
  const v = Number(valore);
  if (!Number.isFinite(v) || !(Number(max) > Number(min))) return 0;
  return tra((v - min) / (max - min), 0, 1);
}

/** I led dello strumento accanto al cursore: dieci verdi, quattro gialli,
 * due rossi, come sui banchi. */
export const LED_DEL_LIVELLO = 16;

/** Quanti led sono accesi a questa posizione (da 0 a 1): uno appena c'e'
 * segnale, tutti in cima. */
export function ledAccesi(posizione, quanti = LED_DEL_LIVELLO) {
  const p = Number(posizione);
  if (!Number.isFinite(p) || p <= 0) return 0;
  return Math.max(1, Math.min(quanti, Math.round(p * quanti)));
}

/* La scala di un sensore: quella scritta nel config, quella che dichiara, o
 * quella del canale che legge (un numero in dB letto in dB); se no dalla sua
 * unita': da 0 a 100 per i %, da -60 a +12 per i dB, come sui banchi. */
function scalaDellaMisura(canale, a, unita, accanto = null) {
  const dichiarata = (k) =>
    Number.isFinite(Number(a?.[k])) && a?.[k] !== "" && a?.[k] !== null ? Number(a[k]) : null;
  let min = numeroOVuoto(canale?.min) ?? dichiarata("min");
  let max = numeroOVuoto(canale?.max) ?? dichiarata("max");
  if (min === null && max === null && accanto && accanto.unita === unita) {
    min = accanto.min;
    max = accanto.max;
  }
  const db = /db/i.test(unita);
  if (min === null) min = db ? -60 : 0;
  if (max === null) max = db ? 12 : 100;
  if (!(max > min)) max = min + 100;
  return { min, max };
}

/* Quello che dice un sensore di livello: il numero, la sua unita', dove sta. */
function misuraDelSensore(id, canale, stati, accanto = null) {
  const s = stati?.[id];
  if (!s || IGNOTO.has(String(s.state ?? ""))) return null;
  const valore = Number(s.state);
  if (String(s.state).trim() === "" || !Number.isFinite(valore)) return null;
  const a = s.attributes || {};
  const unita = testo(a.unit_of_measurement, 12);
  const { min, max } = scalaDellaMisura(canale, a, unita, accanto);
  return { entita: id, valore, unita, min, max, posizione: posizioneDelValore(valore, min, max) };
}

/**
 * Quello che si sa di un canale adesso, per il cursore e il muto.
 *
 * `posizione` va da 0 a 1 ed e' dove sta il cursore; `valore` e' il numero
 * vero (il volume da 0 a 1 di un lettore, i dB di un numero), con `unita`.
 * `muove` dice se il cursore si puo' toccare, `puoMuto` se c'e' il tasto,
 * `mutoSaDire` se il muto dice com'e' (un interruttore, il muto del lettore:
 * un tasto da premere o un comando del telecomando non lo dicono).
 *
 * `tipo` e' «volume» (un lettore), «numero», «misura» (un sensore: si guarda
 * e basta) o «telecomando» (i tasti ▲ / ▼, `passi`). `misura` e' quello che
 * legge il sensore «Livello letto» di un canale che si muove, o `null`.
 */
export function letturaDelCanale(canale, stati = {}) {
  const id = canale?.entita || "";
  const d = dominioDi(id);
  const s = stati?.[id];
  const a = s?.attributes || {};
  const muto = canale?.muto || "";
  const mutoInterruttore = ["switch", "input_boolean"].includes(dominioDi(muto));
  const statoMuto = muto ? String(stati?.[muto]?.state ?? "") : "";
  const tipo =
    d === "media_player"
      ? "volume"
      : d === "sensor"
        ? "misura"
        : d === "remote"
          ? "telecomando"
          : "numero";
  const base = {
    entita: id,
    tipo,
    disponibile: Boolean(s) && !IGNOTO.has(String(s.state ?? "")),
    valore: null,
    min: 0,
    max: 1,
    passo: 0.01,
    unita: "",
    posizione: 0,
    muove: false,
    passi: false,
    misura: null,
    puoMuto: Boolean(muto),
    mutoSaDire: mutoInterruttore,
    mutato: mutoInterruttore ? statoMuto === "on" : false,
  };
  if (!base.disponibile) return { ...base, puoMuto: false };
  if (tipo === "misura") {
    const m = misuraDelSensore(id, canale, stati);
    return {
      ...base,
      valore: m ? m.valore : null,
      min: m ? m.min : 0,
      max: m ? m.max : 100,
      passo: 0,
      unita: m ? m.unita : testo(a.unit_of_measurement, 12),
      posizione: m ? m.posizione : 0,
    };
  }
  if (tipo === "telecomando") {
    /* Un telecomando non dice il livello: se c'e', lo legge il sensore. */
    const m = canale?.letto ? misuraDelSensore(canale.letto, canale, stati) : null;
    return {
      ...base,
      valore: m ? m.valore : null,
      min: m ? m.min : 0,
      max: m ? m.max : 100,
      passo: 0,
      unita: m ? m.unita : "",
      posizione: m ? m.posizione : 0,
      passi: true,
      misura: m,
      puoMuto: true,
    };
  }
  if (tipo === "volume") {
    const f = Number(a.supported_features);
    const tutto = a.supported_features === undefined || !Number.isFinite(f);
    const volume = Number(a.volume_level);
    const ce = a.volume_level !== undefined && a.volume_level !== null && Number.isFinite(volume);
    const proprio = !muto && (tutto || Boolean(f & VOLUME_MUTE));
    const lettura = {
      ...base,
      valore: ce ? tra(volume, 0, 1) : null,
      unita: "%",
      posizione: ce ? tra(volume, 0, 1) : 0,
      muove: ce && (tutto || Boolean(f & VOLUME_SET)),
      puoMuto: Boolean(muto) || tutto || Boolean(f & VOLUME_MUTE),
      mutoSaDire: mutoInterruttore || proprio,
      mutato: muto ? base.mutato : a.is_volume_muted === true,
    };
    lettura.misura = canale?.letto ? misuraDelSensore(canale.letto, canale, stati) : null;
    return lettura;
  }
  const min = Number.isFinite(Number(a.min)) ? Number(a.min) : 0;
  const max = Number.isFinite(Number(a.max)) && Number(a.max) > min ? Number(a.max) : min + 100;
  const passo = Number(a.step) > 0 ? Number(a.step) : 1;
  const valore = Number(s.state);
  const ce = String(s.state).trim() !== "" && Number.isFinite(valore);
  const lettura = {
    ...base,
    valore: ce ? valore : null,
    min,
    max,
    passo,
    unita: testo(a.unit_of_measurement, 12),
    posizione: ce ? posizioneDelValore(valore, min, max) : 0,
    muove: ce,
  };
  /* Il sensore che legge un numero: nella sua stessa unita' ha la sua scala. */
  lettura.misura = canale?.letto
    ? misuraDelSensore(canale.letto, canale, stati, { unita: lettura.unita, min, max })
    : null;
  return lettura;
}

/** Il valore che vuol dire una posizione del cursore, sul passo del canale. */
export function valoreDallaPosizione(posizione, lettura) {
  const p = tra(Number(posizione) || 0, 0, 1);
  if (lettura?.tipo === "volume") return arrotonda(Math.round(p * 100) / 100);
  const min = Number(lettura?.min) || 0;
  const max = Number(lettura?.max) > min ? Number(lettura.max) : min + 100;
  const passo = Number(lettura?.passo) > 0 ? Number(lettura.passo) : 1;
  const grezzo = min + p * (max - min);
  return arrotonda(tra(min + Math.round((grezzo - min) / passo) * passo, min, max));
}

/** Il servizio che porta il canale a quella posizione. */
export function servizioDelFader(canale, posizione, lettura) {
  const id = canale?.entita || lettura?.entita || "";
  const d = dominioDi(id);
  if (!id || !DOMINI_DEL_FADER.includes(d)) return null;
  const valore = valoreDallaPosizione(posizione, lettura);
  if (d === "media_player")
    return { domain: d, service: "volume_set", data: { entity_id: id, volume_level: valore } };
  return { domain: d, service: "set_value", data: { entity_id: id, value: valore } };
}

/** Un comando a un telecomando: `remote.send_command`, col dispositivo se c'e'. */
export function comandoAlTelecomando(id, comando, dispositivo = "") {
  if (dominioDi(id) !== "remote" || !comando) return null;
  const data = { entity_id: id, command: comando };
  if (dispositivo) data.device = dispositivo;
  return { domain: "remote", service: "send_command", data };
}

/** Il servizio del tasto muto: l'interruttore scelto, il comando del
 * telecomando, il tasto da premere, o il muto del lettore. */
export function servizioDelMuto(canale, lettura) {
  if (!lettura?.puoMuto) return null;
  const muto = canale?.muto || "";
  if (muto) {
    const d = dominioDi(muto);
    if (d === "switch" || d === "input_boolean")
      return {
        domain: d,
        service: lettura.mutato ? "turn_off" : "turn_on",
        data: { entity_id: muto },
      };
    if (d === "remote")
      return comandoAlTelecomando(
        muto,
        canale.mutoComando || COMANDI_DEL_CANALE.muto,
        canale.dispositivo,
      );
    return servizioDaPremere(muto);
  }
  if (dominioDi(canale?.entita) === "remote")
    return comandoAlTelecomando(
      canale.entita,
      canale.mutoComando || COMANDI_DEL_CANALE.muto,
      canale.dispositivo,
    );
  if (dominioDi(canale?.entita) !== "media_player") return null;
  return {
    domain: "media_player",
    service: "volume_mute",
    data: { entity_id: canale.entita, is_volume_muted: !lettura.mutato },
  };
}

/** I tasti ▲ / ▼ di un canale telecomando: il comando del verso. */
export function servizioDelPasso(canale, verso = "su") {
  if (dominioDi(canale?.entita) !== "remote") return null;
  const comando =
    verso === "giu"
      ? canale.giuComando || COMANDI_DEL_CANALE.giu
      : canale.suComando || COMANDI_DEL_CANALE.su;
  return comandoAlTelecomando(canale.entita, comando, canale.dispositivo);
}

/** Premere un'entita': il tasto, lo script, la scena, l'interruttore, il
 * comando di un telecomando (senza comando, il telecomando si accende). */
export function servizioDaPremere(id, comando = "", dispositivo = "") {
  const d = dominioDi(id);
  if (!id || !DOMINI_DA_PREMERE.includes(d)) return null;
  if (d === "remote" && comando) return comandoAlTelecomando(id, comando, dispositivo);
  if (d === "button" || d === "input_button")
    return { domain: d, service: "press", data: { entity_id: id } };
  if (d === "automation") return { domain: d, service: "trigger", data: { entity_id: id } };
  return { domain: d, service: "turn_on", data: { entity_id: id } };
}

/** Il servizio di una freccia, dello stop, di un tasto dello zoom o di un
 * preset (`tasto` «entita'» su una voce dei preset). */
export function servizioDellaTelecamera(telecamera, tasto, dispositivo = "") {
  const comando = tasto === "entita" ? telecamera?.comando : telecamera?.[`${tasto}Comando`];
  return servizioDaPremere(
    telecamera?.[tasto] || "",
    comando || "",
    dispositivo || telecamera?.dispositivo || "",
  );
}

/* I canali della pagina del mixer, il volume totale per ultimo. */
function canaliDelMixer(pagina) {
  return [...gruppiDelMixer(pagina).flatMap((g) => g.canali), pagina?.mixer?.master].filter(
    (c) => c?.entita,
  );
}

/* ── i processori audio (`gdahome_audio`) ─────────────────────────────
 *
 * «Cerca di fare integrazione direttamente per questi prodotti.» L'integrazione
 * dei processori audio da' un cursore, un muto e uno strumento per ogni
 * ingresso e ogni uscita. Il ponte dice le sue entita' con una chiave
 * (`volume_3_1`, `muto_3_1`, `segnale_3_1`: posto e canale in esadecimale;
 * `modulo_<nome>_livello`, `gruppo_<n>_livello`, `scena_<n>`), e da li' il
 * mixer si riempie da solo: niente tre entita' da cercare per ogni canale. */

/* I posti delle uscite e degli ingressi analogici dei processori. */
const POSTI_DELLE_USCITE = new Set([1, 2]);
const POSTI_DEGLI_INGRESSI = new Set([3, 4, 5]);

/** Le entita' di un processore, messe in gruppi pronti per il mixer: gli
 * ingressi, le uscite, e il resto (moduli, gruppi, canali in piu'), ognuno col
 * suo muto e il suo strumento; e i tasti dei preset. */
export function gruppiDelProcessore(entita = [], nomi = {}) {
  const per = new Map();
  for (const e of Array.isArray(entita) ? entita : []) {
    const id = testo(e?.entity_id, 120);
    const chiave = testo(e?.chiave, 120);
    if (id && chiave) per.set(`${testo(e?.voce, 80)}|${chiave}`, { ...e, entity_id: id, chiave });
  }
  const di = (e, chiave) => per.get(`${testo(e?.voce, 80)}|${chiave}`)?.entity_id || "";
  const ingressi = [];
  const uscite = [];
  const altri = [];
  const preset = [];
  for (const e of per.values()) {
    const nome = testo(e.nome, 40);
    let m = /^volume_([0-9a-f]+)_([0-9a-f]+)$/.exec(e.chiave);
    if (m) {
      const posto = Number.parseInt(m[1], 16);
      const canale = {
        entita: e.entity_id,
        nome,
        muto: di(e, `muto_${m[1]}_${m[2]}`),
        letto: di(e, `segnale_${m[1]}_${m[2]}`),
        ordine: posto * 1000 + Number.parseInt(m[2], 16),
      };
      (POSTI_DEGLI_INGRESSI.has(posto)
        ? ingressi
        : POSTI_DELLE_USCITE.has(posto)
          ? uscite
          : altri
      ).push(canale);
      continue;
    }
    m = /^(modulo_.+|gruppo_\d+)_livello$/.exec(e.chiave);
    if (m) {
      altri.push({
        entita: e.entity_id,
        nome,
        muto: di(e, `${m[1]}_muto`),
        letto: "",
        ordine: 1e9,
      });
      continue;
    }
    if (/^scena_\d+$/.test(e.chiave)) preset.push({ entita: e.entity_id, nome });
  }
  const gruppi = [];
  for (const [nome, canali] of [
    [testo(nomi.ingressi, 30) || "Ingressi", ingressi],
    [testo(nomi.uscite, 30) || "Uscite", uscite],
    [testo(nomi.altri, 30) || "Altri", altri],
  ]) {
    canali.sort((a, b) => a.ordine - b.ordine);
    for (let da = 0; da < canali.length; da += CANALI_PER_GRUPPO)
      gruppi.push({
        nome: da ? `${nome} ${da / CANALI_PER_GRUPPO + 1}` : nome,
        canali: canali.slice(da, da + CANALI_PER_GRUPPO).map(({ ordine: _ordine, ...c }) => c),
      });
  }
  return { gruppi, preset };
}

/** Il mixer con dentro i canali del processore: in fondo, senza toccare
 * quello che c'e' gia' e senza doppioni. Dice quanti ne ha aggiunti e quanti
 * non ci stavano. */
export function mixerColProcessore(mixer, entita = [], nomi = {}) {
  const nuovo = {
    ...(mixer || {}),
    gruppi: [...(mixer?.gruppi || [])],
    preset: [...(mixer?.preset || [])],
  };
  const gia = new Set(
    [...nuovo.gruppi.flatMap((g) => g?.canali || []), nuovo.master]
      .map((c) => c?.entita)
      .filter(Boolean),
  );
  const { gruppi, preset } = gruppiDelProcessore(entita, nomi);
  let aggiunti = 0;
  let fuori = 0;
  for (const g of gruppi) {
    const canali = g.canali.filter((c) => !gia.has(c.entita));
    if (!canali.length) continue;
    if (nuovo.gruppi.length >= GRUPPI_AL_MASSIMO) {
      fuori += canali.length;
      continue;
    }
    nuovo.gruppi.push({ nome: g.nome, colore: "", canali });
    aggiunti += canali.length;
  }
  const premuti = new Set(nuovo.preset.map((p) => p?.entita).filter(Boolean));
  let tasti = 0;
  for (const p of preset) {
    if (premuti.has(p.entita) || nuovo.preset.length >= PRESET_AL_MASSIMO) continue;
    nuovo.preset.push({ entita: p.entita, nome: p.nome });
    tasti += 1;
  }
  return { mixer: nuovo, aggiunti, fuori, preset: tasti };
}

/** I livelli della pagina com'e' adesso, da scrivere in un preset: per ogni
 * canale che si muove, dove sta il cursore e — se il muto lo sa dire — com'e'. */
export function livelliDiAdesso(pagina, stati = {}) {
  return livelliPuliti(
    canaliDelMixer(pagina)
      .filter((c) => DOMINI_DEL_FADER.includes(dominioDi(c.entita)))
      .map((c) => {
        const l = letturaDelCanale(c, stati);
        if (!l.disponibile) return null;
        return {
          entita: c.entita,
          valore:
            l.valore === null ? null : l.tipo === "volume" ? Math.round(l.valore * 100) : l.valore,
          muto: l.puoMuto && l.mutoSaDire ? l.mutato : null,
        };
      }),
  );
}

/** Quello che fa il tasto di un preset del mixer: preme la sua entita', se
 * c'e', e rimette i canali come sono scritti. Un canale che in pagina non
 * c'e' piu', o che non risponde, si salta; il muto si tocca solo se dice
 * com'e' ed e' diverso. Mettendo in muto, prima il muto e poi il livello;
 * togliendolo, prima il livello. */
/* «Aggiungi anche il salvataggio dal tablet tenendo premuto»: il config del
 * muro, col preset che ricorda la sala com'e' adesso. Il resto del preset —
 * il nome, l'entita' che preme — resta. `null` quando non c'e' niente da
 * scrivere: la pagina o il preset non ci sono, o nessun canale risponde. */
export function muroColPresetSalvato(muro, idPagina, indice, stati = {}) {
  const nuovo = muroPulito(JSON.parse(JSON.stringify(muro || {})));
  const pagina = nuovo.pagine.find((p) => p.id === idPagina);
  const preset = pagina?.modello === "mixer" ? pagina.mixer.preset?.[indice] : null;
  if (!preset) return null;
  const livelli = livelliDiAdesso(pagina, stati);
  if (!livelli.length) return null;
  preset.livelli = livelli;
  return muroPulito(nuovo);
}

export function chiamateDelPreset(preset, pagina, stati = {}) {
  const chiamate = [];
  if (preset?.entita) chiamate.push(servizioDellaTelecamera(preset, "entita"));
  const canali = canaliDelMixer(pagina);
  for (const l of preset?.livelli || []) {
    const canale = canali.find((c) => c.entita === l.entita);
    const lettura = canale ? letturaDelCanale(canale, stati) : null;
    if (!lettura?.disponibile) continue;
    const d = dominioDi(l.entita);
    const livello =
      l.valore === null
        ? null
        : d === "media_player"
          ? {
              domain: d,
              service: "volume_set",
              data: { entity_id: l.entita, volume_level: tra(l.valore / 100, 0, 1) },
            }
          : {
              domain: d,
              service: "set_value",
              data: { entity_id: l.entita, value: tra(l.valore, lettura.min, lettura.max) },
            };
    const muto =
      l.muto !== null && lettura.puoMuto && lettura.mutoSaDire && lettura.mutato !== l.muto
        ? servizioDelMuto(canale, lettura)
        : null;
    chiamate.push(...(l.muto ? [muto, livello] : [livello, muto]));
  }
  return chiamate.filter(Boolean);
}

const ACCESI_DEI_PULSANTI = new Set(["on", "playing", "open", "home", "true"]);

/** Il comando e' acceso? Lo dice l'entita' di stato, o quella dell'avvio. */
export function pulsanteAcceso(pulsante, stati = {}) {
  const id = pulsante?.stato || pulsante?.avvio || "";
  if (!id) return false;
  const d = dominioDi(id);
  if (["button", "input_button", "scene"].includes(d)) return false;
  /* Un telecomando che manda un comando non dice se quel comando e' acceso. */
  if (!pulsante?.stato && d === "remote" && pulsante?.avvioComando) return false;
  return ACCESI_DEI_PULSANTI.has(String(stati?.[id]?.state ?? "").toLowerCase());
}

/** Chi dice se un comando e' acceso: l'entita' di stato, o un avvio che si
 * accende e si spegne. */
export function pulsanteDiceLoStato(pulsante) {
  return Boolean(pulsante?.stato) || siSpegne(pulsante?.avvio, pulsante?.avvioComando);
}

/**
 * Il servizio di un tasto di un comando: «avvio» o «stop».
 *
 * Un interruttore senza tasto di stop e' un tasto solo che accende e spegne;
 * con lo stop scritto uguale all'avvio, lo stop lo spegne. Tutto il resto si
 * preme: lo script d'avvio, quello di spegnimento, il comando del telecomando.
 */
export function servizioDelPulsante(pulsante, verso = "avvio", stati = {}) {
  const avvio = pulsante?.avvio || "";
  const stop = pulsante?.stop || "";
  const dispositivo = pulsante?.dispositivo || "";
  const spegni = (id) => ({
    domain: dominioDi(id),
    service: "turn_off",
    data: { entity_id: id },
  });
  if (verso === "stop") {
    /* Lo stop che e' un telecomando manda il suo comando, o lo spegne. */
    if (dominioDi(stop) === "remote")
      return pulsante?.stopComando
        ? comandoAlTelecomando(stop, pulsante.stopComando, dispositivo)
        : spegni(stop);
    if (stop && stop !== avvio) return servizioDaPremere(stop);
    if (avvio && siSpegne(avvio, pulsante?.avvioComando)) return spegni(avvio);
    return null;
  }
  if (!avvio) return null;
  if (!stop && siSpegne(avvio, pulsante?.avvioComando) && pulsanteAcceso({ avvio }, stati))
    return spegni(avvio);
  return servizioDaPremere(avvio, pulsante?.avvioComando, dispositivo);
}

/** «Ferma tutto»: l'entita' scelta, o lo stop di ogni comando che ne ha uno. */
export function chiamateDelFermaTutto(pagina, stati = {}) {
  const ferma = pagina?.fermaTutto;
  if (!ferma?.attivo) return [];
  if (ferma.entita) {
    /* Un telecomando senza comando, per fermare tutto, si spegne. */
    if (dominioDi(ferma.entita) === "remote" && !ferma.comando)
      return [{ domain: "remote", service: "turn_off", data: { entity_id: ferma.entita } }];
    return [servizioDaPremere(ferma.entita, ferma.comando, ferma.dispositivo)];
  }
  return pulsantiDellaPagina(pagina)
    .filter((p) => p.stop || siSpegne(p.avvio, p.avvioComando))
    .map((p) => servizioDelPulsante(p, "stop", stati))
    .filter(Boolean);
}

/** Il menu di lato si vede solo in orizzontale e sul tablet vero. */
export function menuDiLato(muro, versoScelto = "orizzontale", compatto = false) {
  return Boolean(muro?.menuDiLato) && versoScelto === "orizzontale" && !compatto;
}

export const LETTORI_AL_MASSIMO = 8;

/** I lettori della pagina Musica: quelli scelti, o quelli della plancia. */
export function lettoriDellaPagina(pagina, fonte = {}) {
  if (pagina?.lettori?.length) return pagina.lettori.map((id) => ({ entita: id, nome: "" }));
  return elenco(fonte.lettori)
    .slice(0, LETTORI_AL_MASSIMO)
    .map((l) => ({ entita: l.entity, nome: l.nome || "" }));
}

/* La pagina Energia: quattro misure, ognuna un'entita'. Vuote, le prende la
 * plancia di origine dalla sua sezione Energia.
 *
 * «Preleva dalla rete» quando cedeva: dal campo, con un FoxESS. La rete e la
 * batteria si misurano in due modi — un sensore col segno, o due sensori
 * sempre positivi (prelievo e immissione, carica e scarica) — e il segno non
 * e' uguale per tutti gli inverter. La plancia lo sa gia' dalla sua scheda
 * Energia: il tablet adesso lo legge da li', e chi vuole lo cambia qui.
 *
 * - `rete`: col segno, positivo si preleva; oppure `prelievo` e `immissione`;
 * - `batteria`: la carica in %; `potenzaBatteria` col segno, positivo si
 *   scarica; oppure `carica` e `scarica`;
 * - `invertiRete`, `invertiBatteria`: per i sensori che scrivono al contrario. */
const ENERGIA_VUOTA = Object.freeze({
  casa: "",
  solare: "",
  rete: "",
  prelievo: "",
  immissione: "",
  batteria: "",
  potenzaBatteria: "",
  carica: "",
  scarica: "",
});
const VERSI_DELL_ENERGIA = Object.freeze(["invertiRete", "invertiBatteria"]);

/* «L'Energia propone quattro scelte soltanto: darei modo di aumentare le
 * entità a scelta.» Oltre alle quattro misure fisse, altre a piacere — una
 * presa, la pompa di calore, l'auto in carica, i kWh di oggi — fino a
 * dodici tessere in tutto. */
export const ALTRE_MISURE_AL_MASSIMO = 8;

function energiaPulita(input) {
  const dentro = input && typeof input === "object" ? input : {};
  const fisse = Object.fromEntries(Object.keys(ENERGIA_VUOTA).map((k) => [k, entita(dentro[k])]));
  const viste = new Set();
  const altre = (Array.isArray(dentro.altre) ? dentro.altre : [])
    .map(entita)
    .filter((e) => e && !viste.has(e) && viste.add(e))
    .slice(0, ALTRE_MISURE_AL_MASSIMO);
  const versi = Object.fromEntries(VERSI_DELL_ENERGIA.map((k) => [k, dentro[k] === true]));
  return { ...fisse, ...versi, altre };
}

/** Le misure in più della pagina Energia, nell'ordine scelto. */
export function altreMisureDellaPagina(pagina) {
  return Array.isArray(pagina?.energia?.altre) ? pagina.energia.altre.filter(Boolean) : [];
}

/** La griglia piu' piccola in cui stanno [quante] tessere. */
export function grigliaPer(quante) {
  const misure = Object.keys(GRIGLIE)
    .map(Number)
    .sort((a, b) => a - b);
  return misure.find((n) => n >= quante) || misure.at(-1);
}

/** Le misure dell'energia: quelle scelte, e le altre dalla plancia di origine. */
export function energiaDellaPagina(pagina, fonte = {}) {
  const scelte = pagina?.energia || {};
  const sue = fonte?.energia || {};
  const una = (k) => scelte[k] || sue[k] || "";
  /* La rete e la potenza della batteria vanno a gruppi: chi ne sceglie una
   * parte qui sceglie tutto il gruppo, e la plancia non ci mette del suo —
   * un prelievo scritto qui con un'immissione presa da li' sarebbe un conto
   * fatto con due misure di due persone diverse. */
  const gruppo = (chiavi, girataDiLa, inverti) => {
    const qui = chiavi.some((k) => scelte[k]);
    const da = qui ? scelte : sue;
    return {
      ...Object.fromEntries(chiavi.map((k) => [k, entita(da[k])])),
      girata: (qui ? false : sue[girataDiLa] === true) !== (scelte[inverti] === true),
    };
  };
  const rete = gruppo(["rete", "prelievo", "immissione"], "reteGirata", "invertiRete");
  const batteria = gruppo(
    ["potenzaBatteria", "carica", "scarica"],
    "batteriaGirata",
    "invertiBatteria",
  );
  return {
    casa: una("casa"),
    solare: una("solare"),
    batteria: una("batteria"),
    rete: rete.rete,
    prelievo: rete.prelievo,
    immissione: rete.immissione,
    reteGirata: rete.girata,
    potenzaBatteria: batteria.potenzaBatteria,
    carica: batteria.carica,
    scarica: batteria.scarica,
    batteriaGirata: batteria.girata,
  };
}

/**
 * Un numero di watt col segno da una misura: positivo si preleva dalla rete
 * (o si scarica la batteria). Con due sensori e' la differenza; con uno solo
 * e' lui, girato se scrive al contrario. `null` se non si sa.
 *
 * `watt(id)` legge un'entita' in watt (o `null`).
 */
export function potenzaConIlSegno({ segno, positivo, negativo, girata }, watt) {
  if (positivo || negativo) {
    const piu = positivo ? watt(positivo) : 0;
    const meno = negativo ? watt(negativo) : 0;
    if (piu === null && meno === null) return null;
    return (piu ?? 0) - (meno ?? 0);
  }
  if (!segno) return null;
  const v = watt(segno);
  return v === null ? null : girata ? -v : v;
}

/* ── il flusso dell'energia sul muro ─────────────────────────────────────
 *
 * «Cerca di creare qualcosa di più bello, non card statiche: immagina un
 * Flow. Però deve essere veloce e fluido, non perdiamo mai la fluidità del
 * NSPanel.» La pagina Energia del pannello era quattro tessere con un numero
 * grande. Adesso e' il flusso: il sole, la rete, la batteria e la casa,
 * collegati da strade su cui l'energia corre nel suo verso, piu' svelta e
 * piu' grossa quanto piu' ne passa.
 *
 * Qui c'e' la parte che decide, senza DOM: quali nodi ci sono, quali strade e
 * in che verso, a che gradino corre ognuna, e dove sta ogni cosa. I conti
 * sono quelli dell'Energia della plancia (`allocateSourceFlows`), coi versi di
 * `potenzaConIlSegno`: rete positiva si preleva, batteria positiva si scarica.
 *
 * Sul pannello il flusso e' solo CSS: la sezione disegna una volta e poi
 * cambia testi e classi. La velocita' non e' un numero che si riscrive a ogni
 * stato — ogni durata nuova sposterebbe i trattini — ma un gradino su cinque,
 * che cambia solo quando la potenza cambia davvero. */

/* Sotto i 30 W non corre niente: e' la soglia sotto cui la batteria e'
 * «Ferma» (l'inverter che la tiene in pari non e' una carica) e il sole di
 * notte, coi suoi 2 W di rumore, non produce. */
export const SOGLIA_DEL_FLUSSO_AL_MURO = 30;
/* Dove comincia ogni gradino: fermo, piano, andante, svelto, di corsa. */
export const GRADINI_DEL_FLUSSO = Object.freeze([SOGLIA_DEL_FLUSSO_AL_MURO, 500, 1500, 3500]);

/**
 * Il gradino di una strada, da 0 (ferma) a 4, per i watt che ci passano.
 *
 * `prima` e' il gradino che la strada aveva: per scendere bisogna passare la
 * soglia di un dieci per cento, cosi' un consumo che balla intorno ai 500 W
 * non fa cambiare passo ai trattini a ogni stato.
 */
export function gradinoDelFlusso(watt, prima = 0) {
  const w = Math.abs(Number(watt));
  if (!Number.isFinite(w)) return 0;
  const g = GRADINI_DEL_FLUSSO.filter((soglia) => w >= soglia).length;
  const p = Number.isInteger(prima) ? prima : 0;
  if (p > 0 && g === p - 1 && w >= GRADINI_DEL_FLUSSO[p - 1] * 0.9) return p;
  return g;
}

/* I nodi del flusso, nell'ordine in cui si leggono. */
export const NODI_DEL_FLUSSO_AL_MURO = Object.freeze(["solare", "rete", "casa", "batteria"]);

const wattDelFlusso = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/* Che cosa sta facendo un nodo, in una parola che la sezione traduce. */
function cosaFaIlNodo(k, watt) {
  if (watt === null) return "";
  const fermo = Math.abs(watt) < SOGLIA_DEL_FLUSSO_AL_MURO;
  if (k === "solare") return fermo ? "fermo" : "produce";
  if (k === "rete") return fermo ? "pari" : watt > 0 ? "preleva" : "cede";
  if (k === "batteria") return fermo ? "ferma" : watt > 0 ? "scarica" : "carica";
  return fermo ? "fermo" : "consuma";
}

/**
 * I nodi e le strade del flusso.
 *
 * `letture`: `solare`, `rete`, `batteria`, `casa` in watt e `soc` in percento.
 * Una lettura `undefined` vuol dire che il sensore non c'e' — e il nodo non
 * si disegna: senza fotovoltaico niente sole. `null` vuol dire che c'e' ma
 * non si sa adesso: il nodo resta, col suo «—». La casa c'e' sempre quando
 * c'e' qualcosa che la alimenta; senza il suo sensore il suo consumo e'
 * quello che entra (sole, rete, batteria).
 *
 * `prima`: i gradini di prima, per strada (`{ "casa-solare": 2 }`).
 *
 * Le strade sono sempre le stesse per gli stessi nodi — sei al massimo, con
 * lo stesso `id` qualunque sia il verso — cosi' chi disegna tiene i suoi
 * pezzi e cambia solo le classi. Rete e batteria hanno una strada sola,
 * percorsa nel verso in cui passa qualcosa.
 */
export function ilFlussoDelMuro(letture = {}, prima = {}) {
  const l = letture && typeof letture === "object" ? letture : {};
  const ce = {
    solare: l.solare !== undefined,
    rete: l.rete !== undefined,
    batteria: l.batteria !== undefined || l.soc !== undefined,
  };
  const solare = wattDelFlusso(l.solare);
  const rete = wattDelFlusso(l.rete);
  const batteria = wattDelFlusso(l.batteria);
  const soc = wattDelFlusso(l.soc);
  const fonti = ce.solare || ce.rete || ce.batteria;
  ce.casa = l.casa !== undefined || fonti;
  let casa = wattDelFlusso(l.casa);
  if (l.casa === undefined && fonti && [solare, rete, batteria].some((v) => v !== null))
    casa = Math.max(0, solare ?? 0) + (rete ?? 0) + (batteria ?? 0);
  const watt = { solare, rete, batteria, casa };
  const nodi = NODI_DEL_FLUSSO_AL_MURO.filter((k) => ce[k]).map((k) => ({
    k,
    watt: watt[k],
    soc: k === "batteria" && soc !== null ? Math.max(0, Math.min(100, soc)) : null,
    verso: cosaFaIlNodo(k, watt[k]),
  }));
  const f = allocateSourceFlows({
    solar: Math.max(0, solare ?? 0),
    grid: rete ?? 0,
    battery: batteria ?? 0,
  });
  const strade = [
    ["solare", "casa", f.solarToHome],
    ["rete", "casa", f.gridToHome],
    ["batteria", "casa", f.batteryToHome],
    ["solare", "rete", f.solarToGrid],
    ["solare", "batteria", f.solarToBattery],
    f.batteryToGrid > f.gridToBattery
      ? ["batteria", "rete", f.batteryToGrid]
      : ["rete", "batteria", f.gridToBattery],
  ];
  const vecchi = prima && typeof prima === "object" ? prima : {};
  const archi = strade
    .filter(([da, a]) => ce[da] && ce[a])
    .map(([da, a, w]) => {
      const id = [da, a].sort().join("-");
      const quanto = Math.max(0, Math.round(w || 0));
      return { id, da, a, watt: quanto, gradino: gradinoDelFlusso(quanto, vecchi[id]) };
    });
  return { nodi, archi, vuoto: !nodi.length };
}

/**
 * Dove sta ogni nodo, nel palco largo `larghezza` e alto `altezza`.
 *
 * Un rombo: il sole in alto, la batteria in basso, la rete a sinistra e la
 * casa a destra, come nel flusso di Home Assistant. Le file che non ci sono
 * non lasciano un buco — senza batteria il sole sta sopra e rete e casa
 * sotto — e una casa senza rete sta a destra, col sole e la batteria nella
 * colonna di sinistra. Ogni nodo e' una pillola: `{x, y, w, h}` in unita' del
 * palco, con la stessa misura per tutti.
 */
export function disposizioneDelFlusso(chiavi = [], { larghezza = 1200, altezza = 600 } = {}) {
  const W = Math.max(200, Number(larghezza) || 0);
  const H = Math.max(120, Number(altezza) || 0);
  const c = new Set(Array.isArray(chiavi) ? chiavi : []);
  const sopra = c.has("solare");
  const sotto = c.has("batteria");
  const mezzo = ["rete", "casa"].filter((k) => c.has(k));
  const file = 1 + Number(sopra) + Number(sotto);
  /* L'altezza di una pillola: le file, e fra una fila e l'altra almeno lo
   * spazio per una strada che si vede. */
  const perFila = file === 3 ? 4.1 : file === 2 ? 2.8 : 1.7;
  /* Con meno file le pillole crescono: il numero si legge da piu' lontano. */
  let h = Math.min(H / perFila, file === 3 ? 150 : file === 2 ? 175 : 200);
  /* Due pillole affiancate in mezzo, e fra loro una strada: al massimo il
   * 40% del palco ciascuna. Una pillola resta larga (non una torre). */
  const w = Math.min(h * 2.6, W * (mezzo.length > 1 ? 0.4 : 0.46));
  h = Math.min(h, w / 1.8);
  /* Il rombo non si stira: su un palco molto largo o molto alto si stringe
   * nel mezzo, con le strade abbastanza lunghe da vedersi. */
  const largo = Math.min(W, Math.max(w * 3.1, (file > 1 ? H : h) * 2.7));
  const vuoto = file > 1 ? Math.min((H - file * h) / (file - 1), h * 1.6) : 0;
  const alto = file * h + (file - 1) * vuoto;
  const x0 = (W - largo) / 2;
  const y0 = (H - alto) / 2;
  const fila = (n) => y0 + n * (h + vuoto);
  const yMezzo = fila(sopra ? 1 : 0);
  const posti = {};
  const metti = (k, x, y) => {
    posti[k] = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, w, h };
  };
  const conDueInMezzo = mezzo.length > 1 || !c.has("casa");
  const xColonna = conDueInMezzo ? (W - w) / 2 : x0;
  if (c.has("rete")) metti("rete", x0, yMezzo);
  if (c.has("casa"))
    metti("casa", mezzo.length > 1 || sopra || sotto ? x0 + largo - w : (W - w) / 2, yMezzo);
  if (sopra) metti("solare", xColonna, fila(0));
  if (sotto) metti("batteria", xColonna, fila(file - 1));
  return { posti, larghezza: W, altezza: H, pillola: { w, h } };
}

const centro = (p) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });
const decimo = (v) => Math.round(v * 10) / 10;

/**
 * La strada fra due nodi, da `da` verso `a`: il tracciato SVG e dove mettere
 * la freccia ferma (per chi ha chiesto di ridurre le animazioni).
 *
 * Fra due nodi della stessa fila o colonna una linea diritta, da bordo a
 * bordo. Fra il sole (o la batteria) e un nodo di mezzo un gomito
 * arrotondato: esce di fianco, in orizzontale, e scende (o sale) dritto nel
 * nodo. Se i due si sovrappongono in larghezza, una linea diritta in giu'.
 */
export function stradaDelFlusso(posti, da, a, { raggio = 28 } = {}) {
  const A = posti?.[da];
  const B = posti?.[a];
  if (!A || !B) return null;
  const ca = centro(A);
  const cb = centro(B);
  let punti;
  if (Math.abs(ca.y - cb.y) < 1) {
    const y = ca.y;
    punti =
      ca.x < cb.x
        ? [
            { x: A.x + A.w, y },
            { x: B.x, y },
          ]
        : [
            { x: A.x, y },
            { x: B.x + B.w, y },
          ];
  } else {
    /* Chi sta nella fila di mezzo riceve la strada dall'alto o dal basso. */
    const inMezzo = (k) => k === "rete" || k === "casa";
    const [R, M, rovescia] = inMezzo(da) && !inMezzo(a) ? [B, A, true] : [A, B, false];
    const cr = centro(R);
    const cm = centro(M);
    const giu = cm.y > cr.y;
    const yR = giu ? R.y + R.h : R.y;
    const yM = giu ? M.y : M.y + M.h;
    if (inMezzo(da) === inMezzo(a) || (cm.x > R.x - 1 && cm.x < R.x + R.w + 1)) {
      /* Stessa colonna (il sole sopra la batteria), o il nodo di mezzo
       * proprio sotto: diritta. */
      const x = inMezzo(da) === inMezzo(a) ? cr.x : cm.x;
      punti = [
        { x, y: yR },
        { x, y: yM },
      ];
    } else {
      const xR = cm.x > cr.x ? R.x + R.w : R.x;
      punti = [
        { x: xR, y: cr.y },
        { x: cm.x, y: cr.y },
        { x: cm.x, y: yM },
      ];
    }
    if (rovescia) punti.reverse();
  }
  return { d: tracciato(punti, raggio), freccia: frecciaDelTratto(punti) };
}

/* Il tracciato di una spezzata, con l'angolo arrotondato. */
function tracciato(punti, raggio) {
  const [p0, p1, p2] = punti;
  if (!p2) return `M${decimo(p0.x)} ${decimo(p0.y)}L${decimo(p1.x)} ${decimo(p1.y)}`;
  const l1 = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
  const l2 = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
  const r = Math.max(0, Math.min(raggio, l1 * 0.9, l2 * 0.9));
  const a = { x: p1.x - ((p1.x - p0.x) / l1) * r, y: p1.y - ((p1.y - p0.y) / l1) * r };
  const b = { x: p1.x + ((p2.x - p1.x) / l2) * r, y: p1.y + ((p2.y - p1.y) / l2) * r };
  return (
    `M${decimo(p0.x)} ${decimo(p0.y)}L${decimo(a.x)} ${decimo(a.y)}` +
    `Q${decimo(p1.x)} ${decimo(p1.y)} ${decimo(b.x)} ${decimo(b.y)}L${decimo(p2.x)} ${decimo(p2.y)}`
  );
}

/* La freccia sta sul tratto piu' lungo, girata nel verso della strada: a
 * meta' del gomito, e un po' prima della meta' su una diritta — la strada
 * fra il sole e la batteria incrocia quella fra la rete e la casa proprio a
 * meta', e due frecce li' si coprirebbero. */
function frecciaDelTratto(punti) {
  let meglio = null;
  for (let i = 0; i < punti.length - 1; i++) {
    const p = punti[i];
    const q = punti[i + 1];
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    if (!meglio || l > meglio.l) meglio = { p, q, l };
  }
  const { p, q } = meglio;
  const t = punti.length > 2 ? 0.5 : 0.36;
  return {
    x: decimo(p.x + (q.x - p.x) * t),
    y: decimo(p.y + (q.y - p.y) * t),
    angolo: Math.round((Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI),
  };
}

/* Come la plancia legge rete e batteria dalla sua scheda Energia: il sensore
 * col segno e il suo verso, o la coppia di sensori. Le letture ricavate
 * (`dm_derived.*`) sul tablet non ci sono: si risale ai sensori veri. */
function versiDellaPlancia(energy) {
  const modello = energy && typeof energy === "object" ? energy : {};
  const fuori = {};
  const rete = powerPairSource(modello, "grid");
  if (rete) {
    fuori.prelievo = entita(rete.main);
    fuori.immissione = entita(rete.opposite);
  } else {
    const fonte = signedSource(modello, "grid");
    fuori.rete = entita(fonte?.entities?.power || modello.grid?.power);
    fuori.reteGirata = fonte?.inverted === true;
  }
  const batteria = powerPairSource(modello, "battery");
  if (batteria) {
    fuori.carica = entita(batteria.main);
    fuori.scarica = entita(batteria.opposite);
  } else {
    const fonte = signedSource(modello, "battery");
    fuori.potenzaBatteria = entita(fonte?.entities?.power || modello.battery?.power);
    fuori.batteriaGirata = fonte?.inverted === true;
  }
  for (const [k, v] of Object.entries(fuori))
    if (typeof v === "string" && isDerivedEntity(v)) fuori[k] = "";
  return fuori;
}

/* ── la luminosita' dello schermo (#224) ────────────────────────────────────
 *
 * «Il pannello decide la luminosita' del tablet su cui gira: piena quando
 * qualcuno si avvicina, bassa a riposo, quasi spenta di notte.» Tre livelli in
 * percentuale, il tempo dopo cui si abbassa, e da dove si sa se e' notte: il
 * sole di casa (`sun.sun`), la luce della stanza letta dal tablet, o l'orario
 * della notte che c'era gia'. Lo applica l'app (`lo_schermo.dart`): in un
 * browser lo schermo non e' della pagina. */
export const SECONDI_PER_ABBASSARE = Object.freeze([15, 30, 45, 60, 120, 300]);
export const GIORNO_E_NOTTE_DA = Object.freeze(["sole", "stanza", "orario"]);
export const LUCE_SPENTA = Object.freeze({
  attiva: false,
  vicino: 90,
  riposo: 20,
  notte: 3,
  dopo: 45,
  giorno: "sole",
  prossimita: false,
});
/* Col sole la notte comincia mezz'ora dopo il tramonto: al tramonto in casa
 * si vede ancora, e lo schermo al minimo sembrerebbe spento troppo presto. */
export const DOPO_IL_TRAMONTO_MS = 30 * 60 * 1000;

const percentoDellaLuce = (valore, ripiego, minimo = 0) => {
  const n = Math.round(Number(valore));
  if (valore === "" || valore === null || !Number.isFinite(n)) return ripiego;
  return Math.max(minimo, Math.min(100, n));
};

/** La luminosita' scritta nel config, pulita. */
export function lucePulita(input) {
  const dentro = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const dopo = Number(dentro.dopo);
  return {
    attiva: vero(dentro.attiva, false),
    /* «Quando qualcuno e' vicino» non scende sotto il 10%: un tocco che non
     * accende niente sembra un tablet rotto. */
    vicino: percentoDellaLuce(dentro.vicino, LUCE_SPENTA.vicino, 10),
    riposo: percentoDellaLuce(dentro.riposo, LUCE_SPENTA.riposo),
    /* Di notte lo 0% vuol dire schermo nero, come «Di notte schermo nero». */
    notte: percentoDellaLuce(dentro.notte, LUCE_SPENTA.notte),
    dopo: SECONDI_PER_ABBASSARE.includes(dopo) ? dopo : LUCE_SPENTA.dopo,
    giorno: scelta(dentro.giorno, GIORNO_E_NOTTE_DA, LUCE_SPENTA.giorno),
    prossimita: vero(dentro.prossimita, false),
  };
}

export const MURO_VUOTO = Object.freeze({
  attiva: false,
  fonte: PROFILO_DI_ORIGINE,
  orientamento: "auto",
  tema: "plancia",
  meteo: "",
  temperatura: "meteo",
  menuDiLato: false,
  riposo: {
    attivo: true,
    minuti: 2,
    torna: true,
    sensore: "",
    dove: "casa",
    stile: "orologio",
    ogni: 60,
    notteAlMinimo: false,
  },
  notte: { attiva: false, da: "23:00", a: "06:30" },
  avvisi: true,
  avvisiGrandi: true,
  tastierinoAllIngresso: false,
  citofonoFraIPannelli: false,
  risveglio: { attivo: false, entita: "" },
  luce: LUCE_SPENTA,
  blocco: { attivo: false, pin: "" },
  batteria: { attiva: false, livello: "", carica: "" },
  pagine: [],
});

/**
 * La licenza quando il ponte non ha risposto: quello che si sapeva.
 *
 * `saputo` e' la risposta che questa pagina ha gia' avuto (`true`, `false`, o
 * `null` se non ne ha ancora avuta una); `ricordato` quello che il tablet ha
 * saputo l'ultima volta che il ponte ha risposto, scritto nel suo ricordo. Una
 * risposta di questa pagina vale piu' del ricordo; senza, vale il ricordo. Un
 * «non lo so» non e' mai un «no»: il «no» lo dice solo il ponte.
 */
export function premiumSenzaRisposta(saputo, ricordato) {
  if (saputo === true || saputo === false) return saputo;
  return ricordato === true;
}

/** Il config a muro pulito, da qualunque cosa ci sia in memoria. */
export function muroPulito(input) {
  let dentro = input;
  if (typeof dentro === "string") {
    try {
      dentro = JSON.parse(dentro);
    } catch {
      dentro = null;
    }
  }
  if (!dentro || typeof dentro !== "object" || Array.isArray(dentro)) dentro = {};
  const riposo = dentro.riposo && typeof dentro.riposo === "object" ? dentro.riposo : {};
  const notte = dentro.notte && typeof dentro.notte === "object" ? dentro.notte : {};
  const risveglio =
    dentro.risveglio && typeof dentro.risveglio === "object" ? dentro.risveglio : {};
  const blocco = dentro.blocco && typeof dentro.blocco === "object" ? dentro.blocco : {};
  const batteria = dentro.batteria && typeof dentro.batteria === "object" ? dentro.batteria : {};
  const minuti = Number(riposo.minuti);
  const pin = pinPulito(blocco.pin);
  const visti = new Set();
  const pagine = (Array.isArray(dentro.pagine) ? dentro.pagine : [])
    .slice(0, PAGINE_AL_MASSIMO)
    .map((pagina, i) => paginaPulita(pagina, i))
    .map((pagina, i) => {
      if (visti.has(pagina.id)) pagina = { ...pagina, id: `p${i + 1}${nuovoId()}`.slice(0, 24) };
      visti.add(pagina.id);
      return pagina;
    });
  return {
    attiva: vero(dentro.attiva, false),
    fonte: profilo(dentro.fonte),
    orientamento: scelta(dentro.orientamento, ORIENTAMENTI, "auto"),
    tema: scelta(dentro.tema, TEMI, "plancia"),
    /* Il meteo in alto e sul riposo: vuoto, il primo che Home Assistant ha. */
    meteo: entita(dentro.meteo),
    /* La temperatura accanto al disegno del meteo: quella del meteo o quella
     * del sensore in casa (`riposo.sensore`). */
    temperatura: scelta(dentro.temperatura, TEMPERATURE_MOSTRATE, "meteo"),
    /* «Menu di lato»: le pagine in una colonna di tasti grandi a sinistra,
     * come sui pannelli di regia, invece che nelle linguette in alto. Vale
     * solo in orizzontale sul tablet vero (`menuDiLato()`): in verticale e sul
     * pannello piccolo restano le linguette. */
    menuDiLato: vero(dentro.menuDiLato, false),
    /* «Perche' nel clima del muro non vedo la stessa cosa? La linea della
     * temperatura e i numeri in quel modo.» Di serie quella del muro, che e'
     * quella che chi ha gia' il tablet conosce. */
    cartaClima: scelta(dentro.cartaClima, CARTE_DEL_CLIMA, "muro"),
    /* «Il cambio di pagina e' lento la prima volta»: dopo che l'app parte, la
     * scheda video prepara i suoi strumenti di disegno alla prima pagina
     * pesante che si apre (sul NSPanel Pro 6 secondi per Clima, poi meno di
     * uno). Acceso, il pannello disegna le pagine una volta di nascosto poco
     * dopo l'avvio, quando nessuno guarda. Spento di serie: si accende solo
     * se l'Analisi hardware dice che la prima apertura scende davvero. */
    riscalda: vero(dentro.riscalda, true),
    /* «Pagine tenute pronte»: ogni pagina aperta resta nel suo strato, messa
     * via ma gia' impaginata, e tornarci (dal riposo, da un'altra scheda, da
     * caldo a freddo) non la rifa'. Spento di serie: cambia come il pannello
     * tiene le pagine, e si accende un pannello alla volta. */
    pronte: vero(dentro.pronte, false),
    riposo: {
      attivo: vero(riposo.attivo, true),
      minuti: MINUTI_DI_RIPOSO.includes(minuti) ? minuti : 2,
      /* Al riposo il tablet torna alla prima pagina, o resta dov'era. */
      torna: vero(riposo.torna, true),
      /* La temperatura «in casa» del riposo, e quella in alto quando si
       * sceglie `temperatura: "casa"`: vuoto, quella della prima stanza. */
      sensore: entita(riposo.sensore),
      /* Dove sta quel sensore: lo dice chi configura, «In casa» o «Fuori».
       * Di serie in casa, come e' sempre stato. */
      dove: scelta(riposo.dove, DOVE_STA_IL_SENSORE, "casa"),
      /* Lo stile del riposo (`core/il-riposo-vivo.js`): l'orologio di sempre,
       * il cielo di casa o la cornice delle foto. Di serie l'orologio: chi
       * aveva gia' il tablet non vede cambiare niente. */
      stile: scelta(riposo.stile, STILI_DEL_RIPOSO, "orologio"),
      /* Ogni quanti secondi cambia la foto della cornice. */
      ogni: secondiPerFoto(riposo.ogni),
      /* «Anche di notte, al minimo»: nella fascia della notte il riposo resta
       * acceso, appena visibile, invece dello schermo nero. */
      notteAlMinimo: vero(riposo.notteAlMinimo, false),
    },
    notte: {
      attiva: vero(notte.attiva, false),
      da: ora(notte.da, "23:00"),
      a: ora(notte.a, "06:30"),
    },
    avvisi: vero(dentro.avvisi, true),
    /* Un avviso che si accende — l'allagamento, il fumo, l'antifurto che
     * suona — prende tutto lo schermo finche' qualcuno tocca «Ho visto». */
    avvisiGrandi: vero(dentro.avvisiGrandi, true),
    /* «Tastierino all'ingresso»: quando l'antifurto conta il tempo
     * dell'ingresso, il pannello si sveglia col tastierino gia' aperto per
     * disinserire. Spento di serie: cambia quello che il pannello fa da solo. */
    tastierinoAllIngresso: vero(dentro.tastierinoAllIngresso, false),
    /* «Citofono fra i pannelli»: il tasto in testa per chiamare un altro
     * pannello di casa, e la chiamata in arrivo che suona. Spento di serie:
     * accende il microfono del tablet. */
    citofonoFraIPannelli: vero(dentro.citofonoFraIPannelli, false),
    /* «Si sveglia da solo»: il sensore di presenza di casa. Dal #224 e' la
     * prima fonte di «Chi c'e' vicino» sotto «Luminosita' dello schermo», ma
     * resta scritto qui com'era: i tablet con la plancia di prima continuano
     * a svegliarsi col sensore di sempre, e nessun config va riscritto. */
    risveglio: {
      attivo: vero(risveglio.attivo, false) && Boolean(entita(risveglio.entita)),
      entita: entita(risveglio.entita),
    },
    /* La luminosita' dello schermo (#224): spenta finche' qualcuno non la
     * accende, cosi' chi aveva gia' il tablet a muro non vede cambiare
     * niente. */
    luce: lucePulita(dentro.luce),
    /* Senza PIN il blocco non c'e': un tablet bloccato senza la chiave per
     * uscire e' un tablet da smontare dal muro. */
    blocco: { attivo: vero(blocco.attivo, false) && Boolean(pin), pin },
    /* La batteria del tablet sul riposo: spenta finche' qualcuno non la
     * accende. Le due entita' sono facoltative: vuote, la dice il browser. */
    batteria: {
      attiva: vero(batteria.attiva, false),
      livello: entita(batteria.livello),
      carica: entita(batteria.carica),
    },
    pagine,
  };
}

/**
 * La plancia a muro appena nata, gia' accesa e gia' riempita.
 *
 * «Gestiscila tu la creazione: per default parte a muro.» Chi aggiunge una
 * plancia «a muro» dalla console non deve poi aprirne il config per vedere
 * qualcosa sul tablet: nasce con le pagine che la fonte permette. Una Stanza
 * sempre — la prima della casa, coi suoi comandi che la seguono — le Scene se
 * fra le Azioni ce n'e' almeno una, l'Ingresso se c'e' una centrale o una
 * telecamera. Le stesse proposte di chi aggiunge le pagine a mano.
 */
export function muroDiPartenza(fonte = {}) {
  const pagine = [nuovaPagina("stanza", fonte, 0)];
  if (scenePropose(fonte).length) pagine.push(nuovaPagina("scene", fonte, pagine.length));
  if (elenco(fonte.centrali).length || elenco(fonte.telecamere).length)
    pagine.push(nuovaPagina("ingresso", fonte, pagine.length));
  return muroPulito({ ...MURO_VUOTO, attiva: true, fonte: PROFILO_DI_ORIGINE, pagine });
}

/** Una pagina nuova del modello scelto, gia' pronta a mostrare qualcosa. */
export function nuovaPagina(modello, fonte = {}, indice = 0) {
  const pagina = paginaPulita({ id: nuovoId().slice(0, 24), modello }, indice);
  if (pagina.modello === "stanza") pagina.stanza = fonte.stanze?.[0]?.name || "";
  if (pagina.modello === "scene") pagina.scene = scenePropose(fonte, pagina.griglia);
  if (pagina.modello === "ingresso") pagina.ingresso = ingressoProposto(fonte);
  /* La pagina personale nasce coi sei posti vuoti: li riempie chi la fa. */
  if (pagina.modello === "personale") pagina.scelti = true;
  /* Il mixer nasce con un gruppo da riempire, la telecamera con la prima
   * della plancia di origine. */
  if (pagina.modello === "mixer") pagina.mixer.gruppi = [{ nome: "", colore: "", canali: [] }];
  if (pagina.modello === "telecamera")
    pagina.telecamera.entita = entitaDi(elenco(fonte.telecamere)[0]?.entity, ["camera"]);
  return pagina;
}

/* ── la fonte: le cose della plancia da cui si legge ─────────────────────── */

const json = (valore, ripiego) => {
  if (valore && typeof valore === "object") return valore;
  try {
    const letto = JSON.parse(String(valore ?? ""));
    return letto ?? ripiego;
  } catch {
    return ripiego;
  }
};
const elenco = (valore) => (Array.isArray(valore) ? valore : []);

/**
 * La domanda al ponte per l'origine del pannello, quando la plancia di
 * origine e' riservata ad altri utenti.
 *
 * «Il 4 pollici e' collegato come rustico e non vedo la plancia come sul pc»:
 * il pannello leggeva l'origine con `dashboardmodern/config/get`, e il ponte
 * — giustamente — non da' la configurazione di una plancia riservata a chi
 * non la vede. Il pannello restava coi posti vuoti.
 *
 * Con questa domanda il ponte risponde SOLO a chi e' entrato e vede il
 * pannello, e SOLO con quello che il pannello mostra (`fonteDaiValori`, gia'
 * ripulita), senza i tasti dell'antifurto che chiedono un codice: vedi
 * `fonteSenzaCodici`. La configurazione della plancia di origine resta sua.
 */
export const MURO_FONTE = "ponte/muro/fonte";

/** La domanda al ponte: il codice scritto sul pannello apre quel tasto? */
export const MURO_CODICE = "ponte/muro/codice";

/**
 * L'origine senza nessun codice dentro.
 *
 * I tasti dell'antifurto su misura col codice, sulla plancia, lo controllano
 * sul tablet, quindi il codice viaggerebbe con loro: a chi la plancia di
 * origine non la vede non si manda. Il tasto c'e' lo stesso, col segno
 * `codiceAlPonte` al posto del codice: il tastierino esce, e quello che si
 * scrive lo controlla il ponte (`MURO_CODICE`). Il segno lo mette solo il
 * ponte, e solo a un tasto che il codice ce l'ha davvero.
 */
export function fonteSenzaCodici(fonte = {}) {
  const antifurto = fonte?.antifurto && typeof fonte.antifurto === "object" ? fonte.antifurto : {};
  return {
    ...fonte,
    antifurto: {
      ...antifurto,
      suMisura: elenco(antifurto.suMisura)
        .filter((modo) => modo && typeof modo === "object")
        .map((modo) => {
          const { pin: _pin, codiceAlPonte: _segno, ...resto } = modo;
          return ilModoChiedeIlCodice({ pin: _pin }) ? { ...resto, codiceAlPonte: true } : resto;
        }),
    },
  };
}

/**
 * Le cose che servono al tablet, dai valori del config di un'altra plancia —
 * quelli che il ponte rimanda con `dashboardmodern/config/get`.
 *
 * Si leggono le sezioni dallo stato della plancia (`dm_dashboard_state`,
 * schema 4), che sono gia' pulite; le azioni, le persone e le centrali dalle
 * loro caselle.
 */
export function fonteDaiValori(valori = {}) {
  const stato = json(valori.dm_dashboard_state, {});
  const sezioni = stato?.sections && typeof stato.sections === "object" ? stato.sections : {};
  return fonteDalleSezioni(sezioni, {
    azioni: json(valori.cd_quick_actions, []),
    persone: json(valori.cd_people, []),
    centrali: json(valori.cd_centrali, []),
    centraleScelta: testo(valori.cd_centrale_scelta),
    overrides: json(valori.cd_entity_overrides, {}),
    avvisi: json(valori.cd_avvisi_custom, []),
    climaUnita: json(valori.cd_clima_units, []),
    lettori: json(valori.cd_media_player, []),
    antifurtoModi: json(valori.cd_antifurto_modi, []),
    antifurtoSuMisura: json(valori.cd_antifurto_su_misura, []),
    antifurtoScattato: json(valori.cd_antifurto_scattato, {}),
    varchi: json(valori.cd_varchi, {}),
    invertiti: json(valori.cd_stati_invertiti, []),
    rapidoGlobale: json(valori.cd_clima_rapido, null),
    rapidoPerUnita: json(valori.cd_clima_rapido_unita, {}),
    termico: json(valori.cd_termico_caldo, null),
    feste: json(valori.cd_feste, null),
    autoElenco: json(valori.cd_ev_cars, []),
    autoAttiva: testo(valori.cd_ev_car_active),
  });
}

/* Il clima con il suo tipo: `clima` raffresca, `termo` scalda, `pompa` fa
 * tutte e due. Il tipo sta sull'unita' della sezione, o — nelle plance che le
 * tengono a parte — nell'elenco `cd_clima_units`; quelle che ci sono solo li'
 * si aggiungono. */
function climaColTipo(sezione, unita) {
  const altre = elenco(unita).filter((u) => u && entita(u.entity || u.entity_id));
  const tipoDi = (id, proprio) =>
    canonicalClimateType(
      proprio || altre.find((u) => entita(u.entity || u.entity_id) === id)?.type,
    );
  const visti = new Set();
  const fuori = sezione.map((d) => {
    visti.add(d.entity);
    return { ...d, tipo: tipoDi(d.entity, d.type) };
  });
  for (const u of altre) {
    const id = entita(u.entity || u.entity_id);
    if (visti.has(id) || u.enabled === false) continue;
    visti.add(id);
    fuori.push({ ...u, entity: id, tipo: canonicalClimateType(u.type) });
  }
  return fuori;
}

/** In quali pagine del clima sta un'unita' di questo tipo. */
export function zoneDelClima(tipo) {
  if (tipo === "termo") return ["caldo"];
  if (tipo === "pompa") return ["freddo", "caldo"];
  return ["freddo"];
}

/**
 * I nomi senza il pezzo che tutti hanno in comune davanti.
 *
 * Home Assistant chiama le aree col nome del dispositivo davanti: «Direct
 * Panel https://… M. FINESTRE», «Direct Panel https://… M. VOLUMETRICI».
 * Sul muro il nome si taglia, e tre aree si leggevano tutte uguali. Si toglie
 * a parole intere, e solo se a tutti ne resta almeno una (come
 * `prefissoComune` della pagina Sicurezza).
 */
export function senzaIlNomeComune(nomi = []) {
  const parole = elenco(nomi).map((nome) =>
    String(nome ?? "")
      .trim()
      .split(/\s+/)
      .filter(Boolean),
  );
  if (parole.length < 2) return parole.map((p) => p.join(" "));
  let quante = 0;
  for (;;) {
    const parola = parole[0][quante];
    if (!parola) break;
    if (!parole.every((p) => p[quante] === parola && p.length > quante + 1)) break;
    quante += 1;
  }
  return parole.map((p) => p.slice(quante).join(" "));
}

/**
 * Il nome di ogni area d'allarme della sezione Sicurezza, per entita'.
 *
 * Ogni riga dell'elenco col nome della sua entita'. L'area «in pagina
 * adesso» (`centraliAllarme`, come la legge la pagina Sicurezza) puo' avere
 * la riga senza entita', perche' la sua sta nella mappatura: allora il suo
 * nome va a quella. Letta solo dalla riga, il nome si perdeva e il muro
 * scriveva quello di Home Assistant.
 */
export function nomiDelleAreeDi(centrali, overrides = {}, scelta = "") {
  const nomi = new Map();
  const righe = elenco(centrali);
  const metti = (id, voce) => {
    const nome = testo(voce?.nome || voce?.name, 40);
    if (id && nome && !nomi.has(id)) nomi.set(id, nome);
  };
  for (const c of righe) metti(entita(entitaDellaCentrale(c)), c);
  const mappature = overrides && typeof overrides === "object" ? overrides : {};
  const lista = centraliAllarme(righe, mappature, testo(scelta));
  const accesa = lista.findIndex((c) => c?.corrente);
  if (accesa >= 0 && !entita(entitaDellaCentrale(righe[accesa])))
    metti(entita(entitaDellaCentrale(lista[accesa])), lista[accesa]);
  return nomi;
}

/** La stessa fonte, quando le sezioni sono gia' in mano (la plancia stessa). */
export function fonteDalleSezioni(sezioni = {}, altro = {}) {
  const dispositivi = (nome) =>
    elenco(sezioni[nome]).filter((d) => d && d.enabled !== false && entita(d.entity));
  const overrides = altro.overrides && typeof altro.overrides === "object" ? altro.overrides : {};
  const centrali = elenco(altro.centrali)
    .map((c) => entita(c?.caselle?.["dm.security_centrale_allarme"]))
    .filter(Boolean);
  const centraleSola = entita(overrides["dm.security_centrale_allarme"]);
  if (centraleSola && !centrali.includes(centraleSola)) centrali.unshift(centraleSola);
  /* Il nome di ogni area, come l'ha scritto chi ha configurato l'antifurto:
   * con piu' aree il riposo dice quali sono inserite. */
  /* L'area «in pagina adesso» tiene la sua entita' nella mappatura e non
   * sempre nella riga dell'elenco (`centraliAllarme`, come la legge la
   * pagina Sicurezza): letta solo dalla riga, il suo nome si perdeva e il
   * muro scriveva quello di Home Assistant. */
  const nomiDelleAree = nomiDelleAreeDi(altro.centrali, overrides, altro.centraleScelta);
  const misura = (chiave) => {
    const id = entita(overrides[`dm.energy_${chiave}`]);
    return isDerivedEntity(id) ? "" : id;
  };
  const versi = versiDellaPlancia(sezioni.energy);
  const conVersi = Object.values(versi).some((v) => typeof v === "string" && v);
  return {
    /* Le luci di Natale della plancia di origine (`cd_feste`): la scena delle
     * feste sul riposo dice fino a quando restano accese. Come sono scritte:
     * le ripulisce chi le legge (`festePulite`). */
    feste: altro.feste && typeof altro.feste === "object" ? altro.feste : null,
    /* Le misure dell'energia che la plancia di origine ha gia' scelto: rete
     * e batteria col verso della sua scheda Energia. Una plancia senza il
     * modello (le piu' vecchie) dice solo gli alias. */
    energia: {
      casa: misura("potenza_consumo_casa"),
      solare: misura("potenza_fotovoltaico"),
      batteria: misura("stato_carica_batteria"),
      ...(conVersi
        ? versi
        : {
            rete: misura("potenza_scambio_rete"),
            potenzaBatteria: misura("potenza_batteria"),
          }),
    },
    /* I lettori della sezione Musica, per la pagina Musica. */
    lettori: lettoriConfigurati(elenco(altro.lettori))
      .filter((l) => entita(l.entity))
      /* Con gli «altri comandi» scelti accanto al lettore: «quelli che ho
       * abilitato nella plancia li vedo, nel pannello no». E con le «altre
       * letture» e il «telecomando»: «i remote. e i sensor. li aggiungi nel
       * config, ma non compaiono» — qui si tenevano solo i comandi, e una
       * lettura o un telecomando non arrivavano mai al tablet. I comandi
       * restano come li pulisce la sezione Musica: `remote.sala:volume_up`
       * non e' un'entita' sola, e un filtro da entita' lo buttava. */
      .map((l) => ({
        entity: entita(l.entity),
        nome: testo(l.nome),
        comandi: l.comandi,
        letture: l.letture.map(entita).filter(Boolean),
        telecomando: entita(l.telecomando),
      })),
    stanze: elenco(sezioni.rooms)
      .filter((s) => s && testo(s.name))
      .map((s) => ({
        id: testo(s.id, 80),
        name: testo(s.name),
        temp: entita(s.temp),
        hum: entita(s.hum),
        /* All'aperto (#251): la sua temperatura e' quella di fuori, e il
         * tablet non la scrive «in casa» (`temperaturaDelMuro`). Con lei le
         * altre sonde della stanza, oltre alla prima. */
        outdoor: stanzaAllAperto(s),
        sonde: unici(temperatureEntries(s).map((e) => entita(e.temp))),
        /* Come nella plancia: col suo interruttore «Immagine» acceso, la sua
         * immagine o il disegno che il nome dice; spento, niente. */
        ...conImmagine({ immagine: immagineDellaStanza(s) }),
        /* L'icona della stanza, quella scelta nella plancia: il Clima rapido
         * del tablet la mette sul tasto dell'unita', come il popup. */
        icona: testo(s.icon, 64),
      })),
    luci: dispositivi("lights"),
    clima: climaColTipo(dispositivi("climate"), altro.climaUnita),
    tapparelle: dispositivi("covers"),
    telecamere: dispositivi("cameras"),
    azioni: elenco(altro.azioni)
      .filter((a) => a && testo(a.name))
      .map((a) => ({
        name: testo(a.name),
        icon: testo(a.icon, 32),
        type: testo(a.type, 16),
        entity: testo(a.entity, 255),
        builtin: testo(a.builtin, 16),
        confirm: a.confirm === true,
        option: testo(a.option, 80),
      })),
    /* Il meteo scelto nella config della plancia (la casella della Home),
     * come lo legge la plancia: «il meteo non ridice con quello che e' messo
     * nella config». Vuoto, il tablet fa come la plancia senza scelta. */
    meteo: entita(overrides["dm.home_meteo"]) || entita(overrides["dm.core_055"]),
    /* La pagina Auto della plancia di origine: la vettura in uso e la sua
     * colonnina, come le ha mappate lei. */
    auto: autoDallaPlancia(overrides),
    /* E le foto delle sue auto, quelle della sezione Auto: la pagina Auto
     * del muro mostra la foto dell'auto al posto del disegno. */
    autoFoto: fotoDelleAuto(
      elenco(altro.autoElenco).length ? altro.autoElenco : elenco(sezioni.ev),
      altro.autoAttiva,
    ),
    /* Anche quelle spente in Home: non si contano fra chi e' in casa, ma il
     * loro nome di casa serve lo stesso a una card del tablet che le mostra. */
    persone: elenco(altro.persone)
      .filter((p) => p && entita(p.entity))
      .map((p) => ({
        entity: entita(p.entity),
        name: testo(p.name),
        ...(p.nascosta === true ? { nascosta: true } : {}),
      })),
    centrali,
    aree: centrali.map((id) => ({ entita: id, nome: nomiDelleAree.get(id) || "" })),
    /* L'antifurto come lo ha messo a posto la plancia di origine: «stato e
     * modalita' antifurto devono seguire quelle della plancia». I tasti tolti
     * in configurazione, quelli scritti a mano, e gli ingressi che ogni
     * centrale ha dichiarato — sono quelli, non ogni sensore con la classe
     * «finestra», a dire cosa e' rimasto aperto. */
    antifurto: {
      tolte: alarmHiddenModes(altro.antifurtoModi),
      suMisura: elenco(altro.antifurtoSuMisura),
      /* Quando l'antifurto su misura e' scattato (l'interruttore che lo dice):
       * il muro diventa rosso come per una centrale che suona. */
      scattato: normalizzaScattato(
        altro.antifurtoScattato,
        String(overrides?.[CASELLA_DELLO_SCATTATO] || ""),
      ),
      ingressi: Object.fromEntries(
        centraliAllarme(elenco(altro.centrali), overrides)
          .map((c) => [entitaDellaCentrale(c), ingressiScritti(c)])
          .filter(([id]) => id),
      ),
    },
    varchi: altro.varchi && typeof altro.varchi === "object" ? altro.varchi : {},
    /* I Comandi Rapidi del clima della plancia di origine: quello di tutta la
     * casa e quelli di ogni unita'. Il tablet accende come accende lei. */
    rapido: {
      globale:
        altro.rapidoGlobale && typeof altro.rapidoGlobale === "object" ? altro.rapidoGlobale : null,
      perUnita:
        altro.rapidoPerUnita &&
        typeof altro.rapidoPerUnita === "object" &&
        !Array.isArray(altro.rapidoPerUnita)
          ? altro.rapidoPerUnita
          : {},
    },
    invertiti: elenco(altro.invertiti),
    /* Le voci termiche della parte Caldo (la caldaia, il termocamino…), con
     * le entita' gia' risolte: il Clima rapido del tablet le mette sotto la
     * griglia, come il popup. */
    termico: vociTermicheDellaFonte(
      Array.isArray(altro.termico) ? altro.termico : null,
      overrides,
      {
        semina: seminaLeVociStoriche(altro.climaUnita),
      },
    ),
    avvisi: elenco(altro.avvisi)
      .map((a) => ({
        name: testo(a?.name, 60),
        icon: testo(a?.icon, 16),
        entita: elenco(a?.entities?.length ? a.entities : [a?.entity])
          .map(entita)
          .filter(Boolean),
        cond: scelta(a?.cond, ["on", "off", "eq", "neq", "gt", "lt"], "on"),
        value: testo(a?.value, 40),
      }))
      .filter((a) => a.entita.length),
  };
}

/**
 * Chi e' in casa, per la riga in alto, l'ingresso e il riposo del tablet.
 *
 * Le persone sono quelle della scheda Persone della plancia di origine, coi
 * loro nomi di casa; senza nessuna in elenco, tutte le `person.*` che Home
 * Assistant conosce. Il nome e la presenza si decidono come nella card della
 * Home (`personViewModel`): il tablet non chiama nessuno in un altro modo.
 */
export function personeDelMuro(fonte = {}, stati = {}) {
  const configurate = elenco(fonte?.persone).filter((p) => p && entita(p.entity));
  /* Chi e' spento in Home non conta nemmeno qui; ma una scheda Persone fatta
   * solo di persone spente resta una scelta, non un elenco vuoto da riempire
   * con tutte le `person.*`. */
  const elencoDelMuro = configurate.length
    ? configurate.filter((p) => p.nascosta !== true)
    : Object.keys(stati || {})
        .filter((id) => id.startsWith("person."))
        .map((entity) => ({ entity, name: "" }));
  const inCasa = elencoDelMuro
    .map((p) => personViewModel(p, stati, 0))
    .filter((vista) => vista.presence === "home");
  return {
    entita: elencoDelMuro.map((p) => p.entity),
    tutte: elencoDelMuro.length,
    inCasa: inCasa.length,
    nomi: inCasa.map((vista) => vista.name),
  };
}

/**
 * Il nome di casa di una persona della plancia di origine, se e' in elenco.
 *
 * La scheda Persone puo' tenere la persona per la `person.*` o per il
 * `device_tracker.*` del suo telefono, e il tablet puo' mostrarla per l'altra
 * delle due: si riconosce dai `device_trackers` che Home Assistant scrive
 * sulla persona. Senza, una card della `person.*` diceva il nome dell'account
 * e la Home quello di casa.
 */
export function nomeDellaPersonaDelMuro(id, fonte = {}, stati = {}) {
  const chi = entita(id);
  if (!chi) return "";
  const persone = elenco(fonte?.persone).filter((p) => p && p.entity);
  const tracciati = (persona) => elenco(stati?.[persona]?.attributes?.device_trackers);
  const persona =
    persone.find((p) => p.entity === chi) ||
    persone.find((p) => tracciati(chi).includes(p.entity)) ||
    persone.find((p) => tracciati(p.entity).includes(chi));
  return persona ? nomeDellaPersona(persona, stati) : "";
}

const ACCESI = new Set(["on", "open", "opening", "unlocked", "detected", "wet", "home", "true"]);

/* Un avviso personalizzato della plancia di origine e' acceso? La stessa
 * regola del Quadro Avvisi: basta un'entita' che la rispetti. */
function avvisoAcceso(avviso, stati = {}) {
  return avviso.entita.some((id) => {
    const stato = String(stati[id]?.state ?? "").toLowerCase();
    if (!stato || stato === "unavailable" || stato === "unknown") return false;
    const numero = Number(stato);
    const soglia = Number(avviso.value);
    if (avviso.cond === "on") return ACCESI.has(stato);
    if (avviso.cond === "off") return !ACCESI.has(stato);
    if (avviso.cond === "eq") return stato === avviso.value.toLowerCase();
    if (avviso.cond === "neq") return stato !== avviso.value.toLowerCase();
    if (!Number.isFinite(numero) || !Number.isFinite(soglia)) return false;
    return avviso.cond === "gt" ? numero > soglia : numero < soglia;
  });
}

/**
 * Dove sta il riposo in questo minuto: uno spostamento fra -1 e 1, su x e y.
 *
 * «Orario e le altre info si muovono nello schermo per non restare sempre
 * allo stesso punto»: un tablet acceso tutto il giorno si stampa addosso
 * quello che non si muove mai. Ogni minuto il blocco va altrove, seguendo una
 * sequenza a bassa discrepanza (R2): posti sempre diversi, sparsi su tutto il
 * riquadro, e due minuti di fila non cadono mai vicini.
 */
export function derivaDelRiposo(adesso = Date.now()) {
  const n = Math.floor(Number(adesso) / 60000);
  const parte = (v) => v - Math.floor(v);
  return {
    x: parte(0.5 + n * 0.7548776662466927) * 2 - 1,
    y: parte(0.5 + n * 0.5698402909980532) * 2 - 1,
  };
}

/**
 * Se il pannello deve aprire il tastierino: la centrale e' appena entrata nel
 * tempo dell'ingresso (`pending`). Solo all'entrata: chi l'ha chiuso non se lo
 * vede riaprire a ogni stato che passa, e un pannello che si accende a tempo
 * gia' cominciato non indovina chi c'e' davanti.
 */
export function ilTastierinoSiApre(prima, dopo) {
  return (
    String(dopo || "") === "pending" && prima !== undefined && String(prima || "") !== "pending"
  );
}

/** Se il tastierino aperto all'ingresso ha ancora senso: finche' la centrale
 * conta l'ingresso, o suona. Disinserita o inserita, si chiude da solo. */
export function ilTastierinoResta(valore) {
  return ["pending", "triggered"].includes(String(valore || ""));
}

/** Gli avvisi da mostrare sul riposo: quelli accesi, e l'antifurto che suona. */
export function avvisiAccesi(fonte = {}, stati = {}, centrale = "") {
  const accesi = elenco(fonte.avvisi)
    .filter((a) => avvisoAcceso(a, stati))
    .map((a) => ({
      chiave: a.entita[0],
      testo: a.name || a.entita[0],
      icon: a.icon,
      grave: false,
    }));
  /* Suona una qualunque area, non solo la prima: con piu' partizioni quella
   * che scatta puo' essere la terza. */
  const tutte = [...new Set([entita(centrale), ...elenco(fonte.centrali)].filter(Boolean))];
  const suMisura = fonte.antifurto?.scattato;
  const allarme =
    tutte.find((id) => String(stati[id]?.state) === "triggered") ||
    (eScattatoAdesso(suMisura, stati) ? suMisura.entita : "");
  if (allarme) accesi.unshift({ chiave: allarme, testo: "", icon: "", grave: true });
  return accesi;
}

const diStanza = (dispositivo, stanza) =>
  Boolean(stanza) &&
  (dispositivo.room === stanza.name ||
    dispositivo.room === stanza.id ||
    (stanza.id && dispositivo.room_id === stanza.id));

/* Le azioni che sembrano della stanza: il nome della stanza nel nome
 * dell'azione («Cinema soggiorno»), o le scene in generale se di quelle della
 * stanza non ce n'e'. */
function azioniDellaStanza(fonte, stanza) {
  const azioni = elenco(fonte.azioni).filter((a) => eUnaScena(a));
  const nome = String(stanza?.name || "").toLowerCase();
  const sue = nome ? azioni.filter((a) => a.name.toLowerCase().includes(nome)) : [];
  return sue.length ? sue : azioni.filter((a) => a.type === "scene" || a.type === "script");
}

/**
 * I comandi che una stanza propone da sola: prima le luci, poi il clima e le
 * tapparelle, poi le sue azioni. Sei posti, come la griglia.
 */
export function comandiProposti(fonte = {}, nomeStanza = "", posti = POSTI) {
  const stanza =
    elenco(fonte.stanze).find((s) => s.name === nomeStanza || s.id === nomeStanza) || null;
  if (!stanza) return [];
  const proposti = [
    ...elenco(fonte.luci)
      .filter((d) => diStanza(d, stanza))
      .map((d) => ({ tipo: "luce", entita: d.entity, nome: "" })),
    ...elenco(fonte.clima)
      .filter((d) => diStanza(d, stanza))
      .map((d) => ({ tipo: "clima", entita: d.entity, nome: "" })),
    ...elenco(fonte.tapparelle)
      .filter((d) => diStanza(d, stanza))
      .map((d) => ({ tipo: "tapparella", entita: d.entity, nome: "" })),
  ];
  /* Le azioni riempiono i posti che restano, almeno due se ci stanno. */
  const liberi = Math.max(posti - proposti.length, Math.min(2, posti));
  const azioni = azioniDellaStanza(fonte, stanza)
    .slice(0, liberi)
    .map((a) => ({ tipo: "azione", azione: a.name, nome: "", sotto: "" }));
  return [...proposti.slice(0, posti - azioni.length), ...azioni]
    .map(comandoPulito)
    .filter(Boolean)
    .slice(0, posti);
}

/**
 * La temperatura che il tablet scrive accanto al meteo e sul riposo: da quale
 * sensore, e se e' di dentro o di fuori. `{ sonda, fuori }`, `sonda` vuota se
 * non ce n'e' una.
 *
 * «Il muro scrive "X° in casa", ma quel sensore e' esterno.» Nella 1.14.4 lo
 * indovinava dalla stanza all'aperto (#251), e non bastava: «la stanza non va
 * bene, devi far decidere se e' esterno o interno». Adesso lo decide chi
 * configura (`riposo.dove`, «Il sensore sta: In casa / Fuori»), e la stanza
 * non conta. Il sensore e' quello scelto, o la sonda della stanza della prima
 * pagina.
 */
export function temperaturaDelMuro(muro, fonte = {}) {
  const fuori = muro?.riposo?.dove === "fuori";
  const scelta = entita(muro?.riposo?.sensore);
  if (scelta) return { sonda: scelta, fuori };
  const nome = muro?.pagine?.[0]?.stanza;
  const stanza = nome ? elenco(fonte?.stanze).find((s) => s?.name === nome) || null : null;
  const sua = entita(stanza?.temp);
  return { sonda: sua, fuori: Boolean(sua) && fuori };
}

/* ── la pagina Meteo ─────────────────────────────────────────────────────── */

/**
 * Quale meteo guarda il tablet: quello scelto per il muro («Altre
 * impostazioni › Meteo»), poi quello della config della plancia di origine,
 * poi `weather.home` come fa la plancia, e solo alla fine il primo che Home
 * Assistant ha. Vuoto se non ce n'e' nessuno. E' lo stesso in alto accanto
 * all'ora, sul riposo e nella pagina Meteo: tre posti che dicessero tre tempi
 * diversi non direbbero niente.
 */
export function entitaDelMeteoDelMuro(muro, fonte = {}, stati = {}) {
  const tutti = stati && typeof stati === "object" ? stati : {};
  const fisso = entita(muro?.meteo) || entita(fonte?.meteo);
  if (fisso && tutti[fisso]) return fisso;
  if (tutti["weather.home"]) return "weather.home";
  return Object.keys(tutti).find((k) => k.startsWith("weather.")) || "";
}

/** Quante ore e quanti giorni mostra la pagina Meteo del tablet. */
export const ORE_DEL_METEO = 12;
export const GIORNI_DEL_METEO = 7;

/**
 * Cosa dice la pagina Meteo: com'e' adesso, le prossime ore e i prossimi
 * giorni (`weather.get_forecasts`, le stesse previsioni che chiede la pagina
 * Meteo della plancia) e le tessere della stazione. E' la vista della pagina
 * Meteo della plancia (`vistaDelMeteoDa`): con una stazione nella sua
 * configurazione le misure di adesso sono le sue, e il tablet non dice i 18°
 * dell'entita' weather mentre la stazione ne misura 19,6. Senza stazione
 * (`stazione` vuota) le misure sono quelle dell'entita' weather e le tessere
 * non ci sono. `null` senza entita'.
 */
export function meteoDelMuro(
  statoMeteo,
  {
    orarie = [],
    giornaliere = [],
    stazione = {},
    sole = null,
    adesso = Date.now(),
    ore = ORE_DEL_METEO,
    giorni = GIORNI_DEL_METEO,
    entita: id = "",
  } = {},
) {
  if (!statoMeteo || typeof statoMeteo !== "object") return null;
  const vista = vistaDelMeteoDa({
    entita: id || testo(statoMeteo.entity_id, 120),
    meteo: statoMeteo,
    stazione,
    orarie,
    giornaliere,
    sole,
    adesso,
    ore,
    giorni,
  });
  const condizione = testo(statoMeteo.state, 32).toLowerCase();
  const misure = vista.misure;
  return {
    ...vista,
    condizione,
    disponibile: !["", "unavailable", "unknown"].includes(condizione),
    spicchio: misure.direzione ? spicchioDelVento(misure.direzione.valore) : null,
  };
}

/* Due nomi a confronto come li confronta chi legge: senza badare alle
 * maiuscole e agli accenti, e «Luce 2» prima di «Luce 10». */
const confrontaINomi = (a, b) =>
  String(a).localeCompare(String(b), "it", { sensitivity: "base", numeric: true });

/**
 * Le luci della plancia di origine nell'ordine scelto per la pagina «Tutte le
 * luci» (vedi `ORDINI_DELLE_LUCI`).
 *
 * `nomeDi(entita, luce)` e' il nome con cui la luce si vede sul tablet, se chi
 * chiama lo sa meglio di qui (il nome di Home Assistant di una luce senza nome
 * nella plancia); senza, il nome della plancia o l'entita'.
 *
 * «A mano»: prima quelle della fila scelta, nel suo ordine; quelle aggiunte
 * dopo nella plancia di origine vanno in fondo, nell'ordine della plancia;
 * quelle che la plancia non ha piu' non ci sono. Per stanza: le stanze
 * nell'ordine della plancia, poi quelle che la plancia non conosce, per nome,
 * e in fondo le luci senza stanza; dentro ogni stanza, per nome.
 */
export function luciInOrdine(
  luci,
  { ordine = "plancia", ordineLuci = [], stanze = [], nomeDi = null } = {},
) {
  const tutte = elenco(luci).filter((d) => d && entita(d.entity));
  const nome = (d) =>
    testo((typeof nomeDi === "function" && nomeDi(entita(d.entity), d)) || d.name, 120) ||
    entita(d.entity);
  const perNome = (a, b) =>
    confrontaINomi(nome(a), nome(b)) || confrontaINomi(entita(a.entity), entita(b.entity));
  if (ordine === "nome") return tutte.slice().sort(perNome);
  if (ordine === "mano") {
    const perId = new Map();
    for (const d of tutte) if (!perId.has(entita(d.entity))) perId.set(entita(d.entity), d);
    const scelte = unici(elenco(ordineLuci).map(entita)).filter((id) => perId.has(id));
    const messe = new Set(scelte);
    return [
      ...scelte.map((id) => perId.get(id)),
      ...tutte.filter((d) => !messe.has(entita(d.entity))),
    ];
  }
  if (ordine === "stanza") {
    const casa = elenco(stanze).filter((s) => s && testo(s.name));
    const dove = (d) => {
      const indice = casa.findIndex((s) => diStanza(d, s));
      if (indice >= 0) return { rango: indice, stanza: "" };
      const scritta = testo(d.room);
      return { rango: scritta ? casa.length : casa.length + 1, stanza: scritta };
    };
    return tutte
      .map((d) => ({ d, ...dove(d) }))
      .sort((a, b) => a.rango - b.rango || confrontaINomi(a.stanza, b.stanza) || perNome(a.d, b.d))
      .map(({ d }) => d);
  }
  return tutte;
}

/** I comandi che la pagina mostra adesso: quelli scelti, o quelli proposti.
 *
 * `aCoppia` dice, per entita', se e' un termostato a coppia (il caldo e il
 * freddo coi loro due numeri): nella pagina Clima quelli vanno nella
 * linguetta «Termostato» e in nessun'altra. Lo sa chi ha in mano gli stati —
 * la sezione — e non questo modulo, che di stati non ne vede; chi non lo dice
 * riceve le due linguette di sempre. */
export function comandiDellaPagina(
  pagina,
  fonte = {},
  zona = "",
  { aCoppia = null, nomeDi = null } = {},
) {
  if (!pagina) return [];
  if (pagina.modello === "personale") return pagina.comandi;
  if (pagina.modello === "clima")
    return comandiDellElenco(zona || pagina.zona || "freddo", fonte, { aCoppia });
  if (MODELLI_ELENCO.includes(pagina.modello))
    return comandiDellElenco(pagina.modello, fonte, {
      ordine: pagina.ordine,
      ordineLuci: pagina.ordineLuci,
      nomeDi,
    });
  return pagina.scelti
    ? pagina.comandi
    : comandiProposti(fonte, pagina.stanza, postiDellaPagina(pagina));
}

/* Le pagine elenco: tutte le luci, il clima che raffresca, quello che scalda.
 * Non hanno tetto di sei: sul tablet la griglia scorre. */
export function comandiDellElenco(
  modello,
  fonte = {},
  { aCoppia = null, ordine = "plancia", ordineLuci = [], nomeDi = null } = {},
) {
  /* Tutto quello che la plancia chiama luce fa la card della luce, anche una
   * presa o un interruttore (`switch.*`): «nel wall le luci si vedono
   * diverse». Come nelle stanze, dove le luci proposte sono gia' tutte uguali. */
  /* L'immagine viene con la cosa: quella scelta per la luce, la tapparella o
   * il clima nella plancia di origine (`immagine` sul dispositivo) si vede
   * anche qui. */
  /* Nell'ordine scelto nella pagina: di serie quello della plancia. */
  if (modello === "luci")
    return luciInOrdine(fonte.luci, { ordine, ordineLuci, stanze: fonte.stanze, nomeDi }).map(
      (d) => {
        const comando = comandoPulito({ tipo: "luce", entita: d.entity, immagine: d.immagine });
        return comando && { ...comando, tipo: "luce" };
      },
    );
  if (modello === "tapparelle")
    return elenco(fonte.tapparelle).map((d) =>
      comandoPulito({ tipo: "tapparella", entita: d.entity, immagine: d.immagine }),
    );
  /* Il termostato a coppia sta nella sua linguetta e fuori dalle altre due:
   * una card sola, coi due numeri insieme, invece di una in Caldo che muove
   * il caldo e una in Freddo che muove il freddo. */
  const doppio = (d) => typeof aCoppia === "function" && Boolean(aCoppia(d.entity));
  if (modello === "termostato")
    return elenco(fonte.clima)
      .filter(doppio)
      .map((d) => comandoPulito({ tipo: "clima", entita: d.entity, immagine: d.immagine }));
  if (modello === "freddo" || modello === "caldo")
    return elenco(fonte.clima)
      .filter((d) => !doppio(d) && zoneDelClima(d.tipo).includes(modello))
      .map((d) => comandoPulito({ tipo: "clima", entita: d.entity, immagine: d.immagine }));
  return [];
}

/* Un'azione che il tablet sa far partire da solo: le scene, gli script, i
 * tasti e gli interruttori. I pannelli gia' pronti della plancia (le luci, il
 * clima…) e i gruppi di luci aprono una finestra della plancia, e a muro non
 * ci sono. */
export function eUnaScena(azione) {
  return (
    Boolean(azione) && !["builtin", "luci_group"].includes(azione.type) && Boolean(azione.entity)
  );
}

/* Le scene proposte: le azioni che il tablet sa far partire. */
export function scenePropose(fonte = {}, posti = POSTI) {
  return elenco(fonte.azioni)
    .filter(eUnaScena)
    .slice(0, posti)
    .map((a) => scenaPulita({ azione: a.name }))
    .filter(Boolean);
}

const cercaAzione = (fonte, ...parole) =>
  elenco(fonte.azioni).find((a) => parole.some((p) => a.name.toLowerCase().includes(p)))?.name ||
  "";

/* La pagina Ambienti: una tessera per stanza, con quello che si sa di lei. Le
 * stanze senza sonde e senza luci non dicono niente, e non si mostrano. */
export function ambientiDellaFonte(fonte = {}) {
  return elenco(fonte.stanze)
    .map((stanza) => ({
      stanza,
      luci: elenco(fonte.luci)
        .filter((d) => diStanza(d, stanza))
        .map((d) => d.entity),
    }))
    .filter((a) => a.stanza.temp || a.stanza.hum || a.luci.length);
}

/** Le telecamere della pagina: tutte quelle della plancia di origine. */
export function telecamereDellaFonte(fonte = {}) {
  return elenco(fonte.telecamere).map((d) => ({
    entita: d.entity,
    nome: testo(d.name),
    ...conImmagine(d),
  }));
}

export function ingressoProposto(fonte = {}) {
  /* Con piu' aree la pagina nuova non ne sceglie una: le mostra tutte, e
   * un'area aggiunta poi nella sezione Sicurezza compare da sola. */
  const centrali = elenco(fonte.centrali);
  return ingressoPulito({
    centrale: centrali.length === 1 ? centrali[0] : "",
    telecamera: elenco(fonte.telecamere)[0]?.entity || "",
    esco: cercaAzione(fonte, "esco", "uscita", "leave", "away"),
    rientro: cercaAzione(fonte, "rientro", "arrivo", "torno", "home"),
  });
}

/* ── il tempo: riposo, notte, tema ───────────────────────────────────────── */

const minutiDa = (hhmm) => {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
};

/** Se adesso e' notte per il tablet. La fascia puo' scavalcare la mezzanotte. */
export function eNotte(muro, adesso = new Date()) {
  if (!muro?.notte?.attiva) return false;
  const da = minutiDa(muro.notte.da);
  const a = minutiDa(muro.notte.a);
  const qui = adesso.getHours() * 60 + adesso.getMinutes();
  if (da === a) return false;
  return da < a ? qui >= da && qui < a : qui >= da || qui < a;
}

/**
 * Cosa fa il sensore di «Si sveglia da solo» a ogni battito del pannello.
 *
 * «Il sensore che si mette per riattivare lo standby del tablet a volte non
 * risponde e non riattiva lo schermo. Lo fa un po' come gli pare.» Il
 * pannello si svegliava solo all'evento del sensore che diventa «on». Ma un
 * sensore di presenza resta «on» finche' qualcuno c'e' — un radar anche dei
 * minuti — e il riposo arrivava lo stesso, a sensore ancora acceso: chi
 * tornava davanti al tablet non faceva nessun «on» nuovo, e lo schermo
 * restava spento finche' il sensore non si spegneva e riaccendeva. Ogni
 * tanto si', ogni tanto no, a seconda di quanto il sensore restava acceso.
 *
 * Adesso, come fa gia' la luminosita' dello schermo con chi e' vicino:
 * - `"resta"`: il sensore dice che c'e' qualcuno e il pannello e' sveglio, il
 *   riposo non arriva;
 * - `"sveglia"`: il pannello e' a riposo e il sensore e' acceso con un cambio
 *   diverso da quello che aveva quando e' andato a riposo — l'evento c'e'
 *   stato e qui non e' arrivato, o e' arrivato mentre il pannello faceva
 *   altro: ci si sveglia al battito;
 * - `""`: niente.
 *
 * Il confronto e' col `last_changed` ricordato, non con l'orologio: quello
 * del tablet e quello di Home Assistant non vanno d'accordo per forza. Un
 * riposo chiesto a mano a sensore acceso ricorda quel cambio, e non si
 * sveglia finche' il sensore non cambia davvero.
 */
export function cosaFaIlRisveglio(muro, stati, { riposo = false, cambioAlRiposo = "" } = {}) {
  const id = muro?.risveglio?.attivo ? muro.risveglio.entita : "";
  const letto = id ? stati?.[id] : null;
  if (String(letto?.state) !== "on") return "";
  if (!riposo) return "resta";
  return String(letto.last_changed || "") !== String(cambioAlRiposo || "") ? "sveglia" : "";
}

/** Il cambio del sensore di risveglio da ricordare quando si va a riposo. */
export function cambioDelRisveglio(muro, stati) {
  const id = muro?.risveglio?.attivo ? muro.risveglio.entita : "";
  return String((id && stati?.[id]?.last_changed) || "");
}

/* La fascia della notte scritta in «Di notte schermo nero», anche spenta:
 * «Giorno e notte da: Orario» usa quelle due ore. */
function dentroLaFascia(muro, adesso) {
  const da = minutiDa(muro?.notte?.da || MURO_VUOTO.notte.da);
  const a = minutiDa(muro?.notte?.a || MURO_VUOTO.notte.a);
  const qui = adesso.getHours() * 60 + adesso.getMinutes();
  if (da === a) return false;
  return da < a ? qui >= da && qui < a : qui >= da || qui < a;
}

/**
 * Se e' notte per il sole di casa: da mezz'ora dopo il tramonto all'alba.
 *
 * `sun.sun` dice se il sole e' sopra o sotto l'orizzonte e quando sara' il
 * prossimo tramonto: col sole gia' sotto, il prossimo e' quello di domani, e
 * quello di stasera e' un giorno prima (a pochi minuti, che qui non contano).
 * Torna `null` se il sole non c'e' o non dice niente: decide l'orario.
 */
export function notteDalSole(sole, adesso = new Date()) {
  const dove = String(sole?.state || "");
  if (dove === "above_horizon") return false;
  if (dove !== "below_horizon") return null;
  const prossimo = Date.parse(sole?.attributes?.next_setting || "");
  if (!Number.isFinite(prossimo)) return true;
  const tramonto = prossimo - 24 * 60 * 60 * 1000;
  return adesso.getTime() >= tramonto + DOPO_IL_TRAMONTO_MS;
}

/**
 * Se e' notte per la luminosita' dello schermo.
 *
 * - `sole`: lo stato di `sun.sun`; senza, vale l'orario.
 * - `stanza`: quello che dice il sensore di luce del tablet («buio»,
 *   «penombra», «chiaro»). E' Premium, e c'e' solo nell'app su Android: senza
 *   una lettura vale il sole, e senza sole l'orario.
 * - `orario`: la fascia di «Di notte schermo nero», anche con l'interruttore
 *   spento.
 */
export function eNotteDellaLuce(
  muro,
  { sole = null, stanza = "", premium = false, adesso = new Date() } = {},
) {
  const giorno = muro?.luce?.giorno || "sole";
  if (giorno === "stanza" && premium && ["buio", "penombra", "chiaro"].includes(stanza))
    return stanza === "buio";
  if (giorno !== "orario") {
    const dalSole = notteDalSole(sole, adesso);
    if (dalSole !== null) return dalSole;
  }
  return dentroLaFascia(muro, adesso);
}

/**
 * Chi c'e' vicino, adesso: basta una fonte. Un tocco vale sempre; il sensore
 * di presenza di casa e quello di prossimita' del tablet sono Premium.
 * Torna la fonte che l'ha detto per prima — e' quella che la pillola nomina.
 */
export function chiCeVicino(
  muro,
  { presenza = false, prossimita = false, toccato = 0, premium = false, adesso = Date.now() } = {},
) {
  if (premium && muro?.risveglio?.attivo && presenza) return "presenza";
  if (premium && muro?.luce?.prossimita && prossimita) return "prossimita";
  const dopo = (muro?.luce?.dopo || LUCE_SPENTA.dopo) * 1000;
  if (adesso - Number(toccato || 0) < dopo) return "tocco";
  return "";
}

/**
 * La luminosita' da chiedere allo schermo, da 0 a 100; `null` se la
 * luminosita' non e' accesa e lo schermo resta del sistema.
 */
export function livelloDellaLuce(muro, { vicino = false, notte = false } = {}) {
  const luce = muro?.luce;
  if (!luce?.attiva) return null;
  if (vicino) return luce.vicino;
  return notte ? luce.notte : luce.riposo;
}

/* La luce del tablet in tre parole, dal numero di lux. Le soglie non sono le
 * stesse in salita e in discesa: una stanza a 6 lux che balla di uno non fa
 * lampeggiare lo schermo fra notte e giorno. La stessa regola sta nell'app
 * (`lo_schermo.dart`), che manda alla pagina solo la parola. */
export function luceDellaStanza(lux, prima = "") {
  const n = Number(lux);
  if (!Number.isFinite(n) || n < 0) return prima;
  if (prima === "buio" && n < 12) return "buio";
  if (prima === "chiaro" && n > 50) return "chiaro";
  if (n < 6) return "buio";
  if (n > 80) return "chiaro";
  return "penombra";
}

/**
 * Una giornata di esempio, per l'anteprima del config: la luminosita' ora per
 * ora con la notte data e qualcuno che passa la mattina, a pranzo e la sera.
 * `notte` dice se un'ora del giorno (0–24, con i decimali) e' notte.
 */
export const PASSAGGI_DI_ESEMPIO = Object.freeze([
  [7, 7.5],
  [13, 13.4],
  [19.5, 20.3],
]);
export function giornataDellaLuce(muro, notte, passi = 96) {
  const luce = lucePulita(muro?.luce);
  const punti = [];
  for (let i = 0; i <= passi; i += 1) {
    const quando = (i / passi) * 24;
    const vicino = PASSAGGI_DI_ESEMPIO.some(([da, a]) => quando >= da && quando <= a);
    punti.push([quando, vicino ? luce.vicino : notte(quando) ? luce.notte : luce.riposo]);
  }
  return punti;
}

const oreDelGiorno = (data) => data.getHours() + data.getMinutes() / 60;

/**
 * Le ore della notte per l'anteprima: `{ da, a, dalSole }`, in ore del giorno
 * (0–24) dell'orologio di chi guarda. Col sole, da mezz'ora dopo il tramonto
 * all'alba di `sun.sun`; con l'orario, o senza un sole che si possa leggere,
 * la fascia di «Di notte schermo nero».
 *
 * Una notte che comincia prima di finire nello stesso giorno — il tramonto
 * prima dell'alba, come la mattina presto con certe letture — col sole non e'
 * una notte: la notte del sole scavalca sempre la mezzanotte. In quel caso si
 * torna all'orario, che almeno sta ai bordi della giornata.
 */
export function notteDellaGiornata(muro, sole = null) {
  if (muro?.luce?.giorno !== "orario") {
    const tramonto = Date.parse(sole?.attributes?.next_setting || "");
    const alba = Date.parse(sole?.attributes?.next_rising || "");
    if (Number.isFinite(tramonto) && Number.isFinite(alba)) {
      const da = oreDelGiorno(new Date(tramonto + DOPO_IL_TRAMONTO_MS));
      const a = oreDelGiorno(new Date(alba));
      if (da > a) return { da, a, dalSole: true };
    }
  }
  return {
    da: minutiDa(muro?.notte?.da || MURO_VUOTO.notte.da) / 60,
    a: minutiDa(muro?.notte?.a || MURO_VUOTO.notte.a) / 60,
    dalSole: false,
  };
}

/** Se un'ora del giorno (0–24) sta nella notte `{ da, a }`. */
export function eNotteAllOra({ da, a }, ora) {
  return da > a ? ora >= da || ora < a : ora >= da && ora < a;
}

/**
 * Il tema da usare: quello della plancia, uno fisso, o «con l'orario» —
 * chiaro dalle sette alle diciannove, scuro il resto.
 */
export function temaDelMomento(muro, adesso = new Date(), temaDellaPlancia = "dark") {
  const tema = muro?.tema || "plancia";
  if (tema === "scuro") return "dark";
  if (tema === "chiaro") return "light";
  if (tema === "orario") {
    const h = adesso.getHours();
    return h >= 7 && h < 19 ? "light" : "dark";
  }
  return temaDellaPlancia === "light" ? "light" : "dark";
}

/** Orizzontale o verticale, per questo schermo e questa scelta. */
export function verso(muro, larghezza, altezza) {
  if (muro?.orientamento === "orizzontale") return "orizzontale";
  if (muro?.orientamento === "verticale") return "verticale";
  return Number(larghezza) >= Number(altezza) ? "orizzontale" : "verticale";
}

/* La misura su cui sono disegnate le pagine. Lo schermo vero si riempie
 * tutto: la griglia si allunga o si allarga, e i testi crescono col lato
 * corto, cosi' un 7" resta leggibile e un 15" non diventa un cartellone. */
export const MISURA = Object.freeze({
  orizzontale: { larghezza: 1280, altezza: 800 },
  verticale: { larghezza: 800, altezza: 1280 },
});

/* Gli schermi piccoli — un NSPanel Pro da 4,7" o quello quadrato da 4" —
 * non sono un tablet rimpicciolito: la griglia da tablet ci entrerebbe solo
 * con le scritte a cinque pixel. Sotto i seicento pixel sul lato corto il
 * pannello passa alla forma compatta: tessere grandi con un tocco solo, e il
 * resto nella finestra che si apre. */
export const LATO_COMPATTO = 600;
/* «Su questo dispositivo i caratteri sono piccoli»: un 4 pollici quadrato
 * (YC-SM41P, 480x480) con la densita' bassa da' alla pagina piu' pixel di
 * quanti ne abbia lo schermo — 640 invece di 480 — e il pannello passava
 * alla forma da tablet, rimpicciolita a meta'. Il lato corto si conta nei
 * pixel veri quando un pixel della pagina e' piu' piccolo di uno dello
 * schermo (`pixel` < 1); sopra uno, come prima. */
const latoVero = (larghezza, altezza, pixel = 1) =>
  Math.min(Number(larghezza) || 0, Number(altezza) || 0) *
  Math.min(1, Number(pixel) > 0 ? Number(pixel) : 1);
export function eCompatto(larghezza, altezza, pixel = 1) {
  return latoVero(larghezza, altezza, pixel) < LATO_COMPATTO;
}

/* Il pannello compatto largo (un 7 pollici come lo Shelly Wall Display X2,
 * di traverso): la testa, nei pixel del disegno ([larghezzaDentro]), ha
 * posto per la riga in alto e il meteo fra il titolo e l'ora. Un 4 pollici
 * quadrato ne ha 420, e li' la testa resta col titolo e l'ora. */
export const TESTA_LARGA = 640;
export function largoNellaTesta(larghezzaDentro) {
  return Number(larghezzaDentro) >= TESTA_LARGA;
}

/* «Ho selezionato il 4x2, che a video pc lo vedo, ma su di lui no: non mi ci
 * va con 8 rettangoli.» Il pannello compatto teneva al massimo tre colonne,
 * la misura del 4 pollici quadrato. Le colonne adesso le decide la larghezza,
 * nei pixel del disegno: una casella ne vuole almeno 160, e il 7 pollici
 * largo (circa 750) ne tiene quattro. Mai meno di tre, mai piu' di quattro.
 *
 * «Sul 7 Shelly mi impagina bene, mentre sull'8 pollici mi rimane a 3 in
 * orizzontale e scende in basso.» Ogni schermo 16:10 (un 8 pollici da
 * 1280x800, a qualunque densita') nel disegno compatto e' largo 672: con 170
 * a casella ne stavano tre e il 4x2 scorreva. A 160 ne stanno quattro da
 * 168, appena meno delle 179 del 7 pollici; il 4 pollici quadrato (420)
 * resta a tre. */
export const CASELLA_COMPATTA = 160;
export function colonneCompatte(larghezzaDentro) {
  const n = Math.floor((Number(larghezzaDentro) || 0) / CASELLA_COMPATTA);
  return Math.max(3, Math.min(4, n));
}

export function scala(versoScelto, larghezza, altezza, pixel = 1) {
  if (eCompatto(larghezza, altezza, pixel)) {
    /* Il disegno compatto e' largo 420: sullo schermo a densita' bassa la
     * pagina ha piu' pixel, e la scala sale con loro (fino a 1,4 diviso il
     * pixel), cosi' i testi tornano alla misura di un NSPanel da 4". */
    const s = Math.min(Number(larghezza), Number(altezza)) / 420;
    const fino = 1.4 / Math.min(1, Number(pixel) > 0 ? Number(pixel) : 1);
    return Number.isFinite(s) && s > 0 ? Math.max(0.75, Math.min(s, fino)) : 1;
  }
  const base = MISURA[versoScelto] || MISURA.orizzontale;
  const s = Math.min(Number(larghezza) / base.larghezza, Number(altezza) / base.altezza);
  return Number.isFinite(s) && s > 0 ? Math.max(0.45, Math.min(s, 1.6)) : 1;
}

/* ── la batteria del tablet ──────────────────────────────────────────────
 *
 * «Nella schermata idle della plancia a muro mettere la possibilita' di
 * visualizzare la % di carica della batteria e/o se e' sotto carica o no.»
 * Un tablet a muro vive attaccato al caricatore, e quando il caricatore si
 * stacca lo si scopre a tablet spento. Il riposo lo dice, piccolo, accanto
 * alla data.
 *
 * Da dove si legge, in ordine:
 * - le entita' scelte nel config — il `sensor.<tablet>_battery_level` e il
 *   `binary_sensor.<tablet>_is_charging` (o il `sensor.<tablet>_battery_state`)
 *   della Companion App: sono quelle che chi ha scelto vuole vedere;
 * - il browser del tablet (`navigator.getBattery`), che la WebView di Android
 *   e Chrome danno da soli, senza configurare niente.
 * Senza un numero non si mostra niente: un'icona vuota non dice nulla. */

/* Gli stati che vogliono dire «staccato»: la Companion App li scrive cosi' su
 * Android, con lo spazio su iOS. */
const SCARICA = new Set(["discharging", "not_charging", "unplugged", "off", "false"]);
const IGNOTI = new Set(["", "unknown", "unavailable", "none"]);
export const BATTERIA_BASSA = 20;

/** In carica? `true`, `false`, o `null` quando lo stato non lo dice. */
export function inCaricaDaStato(valore) {
  const s = String(valore ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  if (IGNOTI.has(s)) return null;
  if (s === "on" || s === "true" || isCharging(s)) return true;
  if (SCARICA.has(s)) return false;
  return null;
}

const percento = (valore) => {
  if (valore === null || valore === undefined || String(valore).trim() === "") return null;
  const n = Number(valore);
  return Number.isFinite(n) ? Math.round(Math.max(0, Math.min(100, n))) : null;
};

/** Quello che dice il browser (`BatteryManager`): livello da 0 a 1. */
export function batteriaDalBrowser(manager) {
  if (!manager || typeof manager !== "object") return null;
  const livello = Number(manager.level);
  if (!Number.isFinite(livello)) return null;
  return {
    livello: percento(livello * 100),
    inCarica: typeof manager.charging === "boolean" ? manager.charging : null,
  };
}

/**
 * La batteria da mostrare sul riposo, o `null` se non c'e' niente da dire.
 *
 * `browser` e' quello che `batteriaDalBrowser` ha letto (o `null`). Se
 * l'entita' scelta ha un numero vince lei; la carica viene dall'entita' della
 * carica, poi dagli attributi del sensore del livello, e — solo se anche il
 * livello e' del browser — dal browser: mescolare il livello di un tablet con
 * la spina di un altro schermo che fa l'anteprima sarebbe peggio di niente.
 */
export function batteriaDelTablet(muro, stati = {}, browser = null) {
  const scelta = muro?.batteria;
  if (!scelta?.attiva) return null;
  const sensore = scelta.livello ? stati?.[scelta.livello] : null;
  const daEntita = percento(sensore?.state);
  const caricaScelta = scelta.carica ? inCaricaDaStato(stati?.[scelta.carica]?.state) : null;
  if (daEntita !== null) {
    const attr = sensore?.attributes || {};
    const daAttributi =
      typeof attr.is_charging === "boolean"
        ? attr.is_charging
        : typeof attr.charging === "boolean"
          ? attr.charging
          : null;
    const inCarica = caricaScelta ?? daAttributi;
    return {
      livello: daEntita,
      inCarica,
      bassa: daEntita <= BATTERIA_BASSA && inCarica !== true,
      fonte: "entita",
    };
  }
  if (browser && browser.livello !== null && browser.livello !== undefined) {
    const inCarica = caricaScelta ?? browser.inCarica ?? null;
    return {
      livello: browser.livello,
      inCarica,
      bassa: browser.livello <= BATTERIA_BASSA && inCarica !== true,
      fonte: "browser",
    };
  }
  return null;
}

/** Il PIN scritto e' quello giusto? Un muro senza blocco si apre sempre. */
export function pinGiusto(muro, scritto) {
  if (!muro?.blocco?.attivo) return true;
  return String(scritto ?? "") === muro.blocco.pin;
}
