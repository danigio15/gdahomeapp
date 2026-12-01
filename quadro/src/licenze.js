/* Le licenze: chi e' Premium, da quando, fino a quando, e perche'.
 *
 * Il contratto sta in `docs/LICENZE.md`, e chi tocca questo file lo legge
 * prima. Qui si tengono quattro cose, in un archivio solo:
 *
 *  - le **licenze**: una riga per ogni «questa casa (o questo telefono) e'
 *    Premium», con da dove viene — il negozio, un regalo del gestore, il
 *    pacchetto di un installatore — e quando finisce;
 *  - i **codici regalo**, `GDA-XXXX-XXXX-XXXX`, che diventano una licenza la
 *    volta che qualcuno li riscatta, e poi non valgono piu';
 *  - i **soggetti**: la prima volta che una `casa_…` o un `tel_…` si
 *    presenta, qui resta l'impronta del suo segreto, e da li' in poi entra
 *    solo quel segreto. E' la stessa regola del centralino: nessuno si
 *    iscrive, e nessuno puo' farsi passare per un altro dopo;
 *  - i **pacchetti** degli installatori: quante licenze gdahome e quante
 *    gdanav il gestore gli ha dato da regalare, e di che durata.
 *
 * ─── Il gettone ──────────────────────────────────────────────────────────
 *
 * Il quadro firma, tutti gli altri verificano con la pubblica scritta nel
 * loro codice. La privata sta **solo** qui, in `QUADRO_LICENZE_CHIAVE`: il `d`
 * di una JWK Ed25519, trentadue byte in base64url. Senza, questo file non
 * firma niente e le vie delle licenze rispondono 503: meglio un no chiaro che
 * un gettone che nessuno sa verificare.
 *
 * Un gettone vale al massimo **otto giorni** dalla firma, e mai oltre la
 * scadenza della licenza. La casa lo rinnova ogni sei ore: una licenza tolta
 * smette di valere entro otto giorni anche su una casa che non risponde, e una
 * casa senza internet resta Premium per otto giorni. Una casa collegata invece
 * la perde subito: il centralino chiede qui le licenze tolte ogni minuto («Le
 * licenze tolte, per il centralino»), chiude il fuori casa e dice alla casa di
 * ricontrollare, e qui la casa non trova piu' il gettone
 * (`test/la-revoca-arriva-subito-alla-casa.test.js`).
 *
 * ─── Il pacchetto ────────────────────────────────────────────────────────
 *
 * Come la soglia delle case: e' il server che dice di no. Una licenza data a
 * una casa e un codice generato e non ancora riscattato **consumano** un posto
 * del pacchetto; un codice riscattato diventa una licenza e continua a
 * consumare lo stesso posto, non due. Togliere una licenza, o annullare un
 * codice non ancora usato, lo rimette nel pacchetto.
 *
 * Una licenza a tempo che scade **resta** contata: il posto e' stato usato. Se
 * l'installatore la toglie torna nel pacchetto, ed e' una scelta sua.
 *
 * La durata la decide il gestore, non l'installatore: il pacchetto e', app per
 * app, un conto per ogni durata — `{gdahome: {"1": 10, "12": 5}, gdanav:
 * {"sempre": 2}}`, mesi scritti come stringa oppure "sempre". Ogni «mucchio»
 * (app + durata) si consuma e si riempie da se': la licenza e il codice
 * tengono il loro in `taglio`, e togliendoli il posto torna in quello. La
 * durata comincia quando la licenza si da', o quando il codice si riscatta.
 *
 * Un pacchetto scritto come prima, un numero per app (`gdahome: 5`), si legge
 * come cinque licenze di dodici mesi; una licenza o un codice di un
 * installatore senza `taglio` si conta nei dodici mesi anche lui (il codice,
 * se ha i suoi `mesi`, in quelli).
 *
 * ─── I rinnovi ───────────────────────────────────────────────────────────
 *
 * Una licenza del negozio scade quando finisce il periodo pagato (o la prova
 * gratuita), e un abbonamento si rinnova da se' senza che l'app lo dica a
 * nessuno. Percio' il quadro richiede al negozio (`rinnova`) le licenze che
 * stanno per scadere o sono scadute da poco: quando la casa o il telefono
 * chiedono i gettoni, e ogni ora per tutte. Una volta l'ora al massimo per
 * licenza; se il negozio non risponde si tiene quello che si sapeva, e se dice
 * che e' finito (scaduto, rimborsato) la licenza scade da se'.
 *
 * Il rinnovo pero' il negozio lo fa a periodo finito, o quasi: Google alla
 * scadenza, Apple nel giorno prima. Fra il rinnovo, il quadro che lo scopre
 * (entro un'ora) e la casa che richiede i gettoni (ogni sei ore) passano delle
 * ore, e con il gettone fermo alla fine del periodo pagato chi paga
 * resterebbe Base per tutto quel tempo, a ogni rinnovo. Percio' una licenza
 * del negozio vale ancora **tre giorni** dopo la fine del periodo pagato
 * (`MARGINE_DEL_RINNOVO`): bastano per un rinnovo in ritardo, per un quadro
 * fermo un fine settimana, per una casa senza rete in quei giorni. Nel
 * gettone `scade` e' la fine del periodo piu' il margine, e la fine vera sta
 * in `pagato`: e' quella che si scrive a schermo. Chi paga non lo perde per
 * un ritardo. Chi ha spento il rinnovo automatico, o e' stato rimborsato,
 * il margine non ce l'ha: nessun rinnovo sta arrivando, e il centralino lo
 * chiude entro un minuto con l'elenco delle licenze tolte.
 *
 * ─── Gli abbonamenti ─────────────────────────────────────────────────────
 *
 * La Gestione ha una schermata «Abbonamenti»: quanti pagano, quanti sono in
 * prova gratuita, quanti sono finiti — ognuno in un posto solo — e di questi
 * quanti non rinnovano, mensili e annuali, per App Store e per Google Play,
 * e uno per riga (`abbonamenti`). Per questo una licenza del negozio tiene
 * anche com'e' fatto l'abbonamento (`negozio.abbonamento`: piano, prezzo,
 * rinnovo automatico, acquisto di prova, da quando, paese — `negozi.js`), e
 * due cose della sua storia: se e' stata in prova gratuita (`fuInProva`) e se
 * dopo la prova ha pagato (`pagatoDopoLaProva`).
 *
 * Il rinnovo automatico si spegne quando il cliente disdice, e il negozio non
 * lo dice a nessuno. Chi aspettasse la scadenza per saperlo vedrebbe un
 * annuale disdetto a gennaio solo a dicembre. Percio' ogni ora il quadro
 * richiede al negozio **ogni** abbonamento, non solo quelli vicini alla
 * scadenza (`aggiorna`, nel giro di ogni ora): chi disdice si vede entro
 * un'ora, non il giorno dopo. E quando il negozio avvisa da se' — Apple con le
 * App Store Server Notifications, Google con le Real-time developer
 * notifications — l'abbonamento si richiede subito (`avvisoDelNegozio`). Una
 * richiesta all'ora per abbonamento: i limiti dei negozi sono lontanissimi.
 *
 * Niente di questo cambia chi e' Premium: lo decide la scadenza, come prima.
 */

import {
  createHash,
  createPrivateKey,
  createPublicKey,
  randomBytes,
  randomInt,
  sign,
  verify,
} from "node:crypto";
import { join } from "node:path";

import { Archivio } from "./archivio.js";
import { impronta, stessoSegreto } from "./segreti.js";

/** Le due app che si pagano. */
export const APP = ["gdahome", "gdanav"];

/** Le tre strade da cui arriva una licenza. */
export const ORIGINI = ["negozio", "regalo", "installatore"];

export const CASA = /^casa_[0-9a-f]{32}$/;
export const TELEFONO = /^tel_[0-9a-f]{32}$/;
export const LICENZA = /^lic_[0-9a-f]{16}$/;
export const CODICE =
  /^GDA-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;

/* L'alfabeto dei codici regalo, quello del contratto: niente 0/O, niente
 * 1/I/L. Un codice si legge da un biglietto e si batte su un telefono. */
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Quanto vale un gettone, al massimo, da quando e' firmato. */
export const OTTO_GIORNI = 8 * 24 * 60 * 60 * 1000;
const UN_ORA_DEL_NEGOZIO = 60 * 60 * 1000;

/** Quanti codici si fanno in una volta, al massimo. */
export const CODICI_AL_MASSIMO = 200;

/** Da quanto prima della scadenza una licenza del negozio si richiede al negozio. */
export const PRIMA_DI_SCADERE = 24 * 60 * 60 * 1000;

/** Fino a quanto dopo la scadenza la si richiede ancora: poi e' finita. */
export const DOPO_SCADUTA = 35 * 24 * 60 * 60 * 1000;

/** Una licenza si richiede al negozio al massimo una volta in questo tempo. */
export const UNA_VOLTA_OGNI = 60 * 60 * 1000;

/** Quanto vale ancora una licenza del negozio dopo il periodo pagato: il tempo
 * che il rinnovo arrivi fino alla casa («I rinnovi», in cima). */
export const MARGINE_DEL_RINNOVO = 3 * 24 * 60 * 60 * 1000;

/* Un abbonamento che non si rinnova piu': il cliente ha spento il rinnovo
 * automatico (lo dice il negozio nel giro di ogni giorno), oppure e' stato
 * rimborsato. Per lui il margine dei tre giorni non serve — nessun rinnovo
 * sta arrivando — e la licenza chiude alla fine del periodo pagato, o al
 * rimborso. Un abbonamento col rinnovo acceso tiene il margine: Google
 * rinnova a periodo finito e per qualche ora dice «scaduto» anche a chi paga. */
const rimborsata = (una) => una.negozio?.finito === "acquisto-rimborsato";
const finitaDavvero = (una) => rimborsata(una) || una.negozio?.abbonamento?.rinnovo === false;

/* Tolta dal gestore o da un installatore negli ultimi otto giorni: prima,
 * ogni suo gettone e' gia' scaduto da se'. */
/* Per quanto una licenza appena data resta nell'elenco del centralino: il
 * centralino lo chiede ogni minuto, e dieci minuti bastano anche se ne salta
 * qualcuno. */
export const DATE_DA_POCO = 10 * 60 * 1000;

const tolta = (una, ora) => Boolean(una.revocata) && ora - una.revocata < OTTO_GIORNI;

/** Quanto si aspetta il negozio mentre qualcuno aspetta i suoi gettoni. */
export const ATTESA_DEL_NEGOZIO = 5000;

/** Ogni quanto si richiede al negozio un abbonamento, anche lontano dalla
 * scadenza: un po' meno di un'ora, perche' il giro e' di un'ora e non deve
 * saltarne uno per qualche secondo. */
export const OGNI_QUANTO_SI_AGGIORNA = 50 * 60 * 1000;

/** Quanto si aspetta, dopo un avviso del negozio, prima di richiedere di nuovo
 * lo stesso abbonamento: Apple e Google ne mandano spesso due o tre insieme. */
export const DOPO_UN_AVVISO = 10 * 1000;

/** Quanti abbonamenti si mandano alla Gestione, al massimo, uno per riga. */
export const ABBONAMENTI_IN_ELENCO = 500;

/** Quanti mesi al massimo per un regalo a tempo: dieci anni. Oltre, «per sempre». */
export const MESI_AL_MASSIMO = 120;

/* I due pezzi fissi che trasformano i trentadue byte grezzi in una chiave che
 * Node sa leggere: l'intestazione DER di una PKCS8 Ed25519 (per la privata) e
 * quella di una SPKI (per la pubblica). Dopo, ci vanno i byte e basta. */
const TESTA_PRIVATA = Buffer.from("302e020100300506032b657004220420", "hex");
const TESTA_PUBBLICA = Buffer.from("302a300506032b6570032100", "hex");

export const base64url = (byte) => Buffer.from(byte).toString("base64url");

/** Un errore con dentro lo stato HTTP e la parola che il contratto dice. */
/**
 * Il «conto» di una casa nei negozi: quello che l'app mette nell'acquisto
 * (`appAccountToken` su Apple, `obfuscatedAccountId` su Google), e che il
 * negozio poi ridice. E' un'impronta dell'id della casa a forma di UUID,
 * perche' Apple vuole un UUID: dall'impronta non si risale alla casa, e la
 * stessa casa da' sempre lo stesso conto. L'app la calcola allo stesso modo
 * (`app/lib/licenza/conto_della_casa.dart`).
 */
export function contoDellaCasa(sog) {
  const h = createHash("sha256")
    .update(`gdahome-conto:${String(sog ?? "")}`)
    .digest();
  h[6] = (h[6] & 0x0f) | 0x40;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

/* Una casa che non si fa vedere da trenta giorni e' una casa che non c'e'
 * piu' (rifatta, venduta, spenta): il suo acquisto puo' andare su un'altra. */
export const CASA_SPARITA = 30 * 24 * 60 * 60 * 1000;
const RICORDA_LA_VISTA_OGNI = 60 * 60 * 1000;

/* Quanti soggetti nuovi possono nascere in un'ora, in tutto. Un soggetto
 * nasce una volta nella vita — una casa che si installa, un telefono che
 * compra — e nasce gratis: senza un tetto, chi se li fabbrica a raffica
 * gonfia `licenze.json` finche' ogni scrittura costa secondi. Oltre il tetto
 * si risponde 429, che il ponte legge come «riprova piu' tardi». La regola
 * della prima volta resta la stessa: chi arriva primo si tiene l'impronta. */
export const SOGGETTI_NUOVI_ALL_ORA = 1000;
const UN_ORA = 60 * 60 * 1000;

/* Quanto al piu' spesso finiscono sul disco i soggetti nuovi e le loro
 * visite. L'archivio riscrive il file intero, fermando tutto il resto: come
 * in `case.js`, la prima scrittura parte subito e quelle che arrivano subito
 * dopo aspettano insieme il giro successivo. Le licenze, i codici e i
 * pacchetti invece si scrivono subito, come sempre, e si portano dietro anche
 * i soggetti che aspettavano. Spegnendo si scrive tutto (`chiudi`). */
const SOGGETTI_SUL_DISCO_AL_PIU_OGNI = 2_000;

export class NoLicenza extends Error {
  constructor(stato, errore) {
    super(errore);
    this.stato = stato;
    this.errore = errore;
  }
}

/**
 * La privata dai suoi trentadue byte in base64url, o `null` se non c'e' o non
 * e' buona. Non solleva: un quadro con una chiave storta si accende lo stesso,
 * e dice nel registro che le licenze sono spente.
 */
export function chiavePrivataDa(d) {
  const grezza = Buffer.from(String(d ?? "").trim(), "base64url");
  if (grezza.length !== 32) return null;
  try {
    return createPrivateKey({
      key: Buffer.concat([TESTA_PRIVATA, grezza]),
      format: "der",
      type: "pkcs8",
    });
  } catch (_errore) {
    return null;
  }
}

/** La pubblica grezza (l'`x`) di una privata, in base64url. */
export function laPubblicaDi(privata) {
  const der = createPublicKey(privata).export({ type: "spki", format: "der" });
  return base64url(der.subarray(der.length - 32));
}

/** La pubblica dai suoi trentadue byte, per verificare. */
export function chiavePubblicaDa(x) {
  const grezza = Buffer.from(String(x ?? "").trim(), "base64url");
  if (grezza.length !== 32) return null;
  return createPublicKey({
    key: Buffer.concat([TESTA_PUBBLICA, grezza]),
    format: "der",
    type: "spki",
  });
}

/**
 * Firma un gettone, esattamente come dice il contratto:
 * base64url(payload JSON) + "." + base64url(firma Ed25519 dei byte ASCII del
 * primo pezzo).
 */
export function firmaIlGettone(privata, payload) {
  const primo = base64url(Buffer.from(JSON.stringify(payload), "utf8"));
  const firma = sign(null, Buffer.from(primo, "ascii"), privata);
  return `${primo}.${base64url(firma)}`;
}

/**
 * La verifica, con le regole del contratto: le stesse del ponte, del
 * centralino e delle app. Qui serve alle prove, e a chi volesse controllare un
 * gettone dal terminale. Torna il payload se vale, `null` se no.
 */
export function verificaIlGettone(gettone, pubblicaX, { sog, adesso = Date.now() } = {}) {
  try {
    const [primo, seconda, avanzo] = String(gettone ?? "").split(".");
    if (!primo || !seconda || avanzo !== undefined) return null;
    const pubblica = chiavePubblicaDa(pubblicaX);
    if (!pubblica) return null;
    if (!verify(null, Buffer.from(primo, "ascii"), pubblica, Buffer.from(seconda, "base64url")))
      return null;
    const detto = JSON.parse(Buffer.from(primo, "base64url").toString("utf8"));
    if (detto?.v !== 1) return null;
    if (sog !== undefined && detto.sog !== sog) return null;
    if (!(Number(detto.fino) > adesso)) return null;
    if (!(detto.scade === null || Number(detto.scade) > adesso)) return null;
    return detto;
  } catch (_errore) {
    return null;
  }
}

/** Un codice regalo nuovo, nella forma del contratto. */
export function codiceRegaloNuovo() {
  const gruppo = () => {
    let fuori = "";
    for (let i = 0; i < 4; i += 1) fuori += ALFABETO[randomInt(ALFABETO.length)];
    return fuori;
  };
  return `GDA-${gruppo()}-${gruppo()}-${gruppo()}`;
}

/**
 * Un codice come l'ha battuto qualcuno — minuscolo, con gli spazi, senza
 * trattini, col «GDA» o senza — nella forma in cui e' scritto qui.
 * Una O battuta al posto di uno zero non c'e': lo zero nell'alfabeto non c'e'.
 */
export function codiceRegaloPulito(scritto) {
  let tutto = String(scritto ?? "")
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "");
  if (tutto.length === 15 && tutto.startsWith("GDA")) tutto = tutto.slice(3);
  if (tutto.length !== 12) return "";
  const fatto = `GDA-${tutto.slice(0, 4)}-${tutto.slice(4, 8)}-${tutto.slice(8, 12)}`;
  return CODICE.test(fatto) ? fatto : "";
}

/**
 * Quanti mesi, come li ha detti chi chiede: un intero da 1 a 120, oppure
 * `null` — per sempre. Tutto il resto e' un no.
 */
export function iMesi(detti) {
  if (detti === null || detti === undefined || detti === "" || detti === "sempre") return null;
  const n = Number(detti);
  if (!Number.isInteger(n) || n < 1 || n > MESI_AL_MASSIMO)
    throw new NoLicenza(400, "mesi-non-validi");
  return n;
}

/** Tanti mesi dopo `da`, nel calendario e non a trenta giorni l'uno. */
export function mesiDopo(da, mesi) {
  if (mesi === null) return null;
  const data = new Date(da);
  const giorno = data.getUTCDate();
  data.setUTCDate(1);
  data.setUTCMonth(data.getUTCMonth() + mesi);
  /* Il trentuno gennaio piu' un mese e' il ventotto febbraio, non il tre marzo. */
  const ultimo = new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth() + 1, 0)).getUTCDate();
  data.setUTCDate(Math.min(giorno, ultimo));
  return data.getTime();
}

const unaApp = (app) => {
  if (!APP.includes(app)) throw new NoLicenza(400, "app-non-valida");
  return app;
};

const pulisciNota = (nota) =>
  String(nota ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);

const numeroNelPacchetto = (quante) =>
  Math.max(0, Math.min(99999, Math.floor(Number(quante) || 0)));

/** Il taglio di chi non l'ha detto: il pacchetto di prima era di dodici mesi. */
export const TAGLIO_DI_PRIMA = "12";

/**
 * Una durata del pacchetto nella sua forma: i mesi come stringa ("12"), da 1 a
 * 120, oppure "sempre". Si accetta anche il numero, e `null` per «per
 * sempre». Tutto il resto e' un 400 `durata-non-valida`.
 */
export function unaDurata(detta) {
  if (detta === null || detta === "sempre") return "sempre";
  const n =
    typeof detta === "string" && detta.trim() !== ""
      ? Number(detta)
      : typeof detta === "number"
        ? detta
        : NaN;
  if (!Number.isInteger(n) || n < 1 || n > MESI_AL_MASSIMO)
    throw new NoLicenza(400, "durata-non-valida");
  return String(n);
}

/** I mesi di una durata: `null` per sempre. */
export const iMesiDelTaglio = (taglio) => (taglio === "sempre" ? null : Number(taglio));

/* Le durate in ordine: la piu' corta prima, «per sempre» in fondo. */
const inOrdine = (a, b) =>
  (a === "sempre" ? Infinity : Number(a)) - (b === "sempre" ? Infinity : Number(b));

/**
 * I conti di una app come li ha scritti chi chiede, nella forma che si tiene:
 * `{"12": 5}`. Si legge un numero (la forma di prima: tanti di dodici mesi),
 * un oggetto `{durata: quante}`, o un elenco `[{durata, totali}]` (quello che
 * torna il GET, rimandato indietro). Le durate ripetute si sommano, gli zeri
 * se ne vanno.
 */
function iContiDetti(detti) {
  const fuori = {};
  const aggiungi = (durata, quante) => {
    const taglio = unaDurata(durata);
    const n = numeroNelPacchetto(quante);
    if (n) fuori[taglio] = numeroNelPacchetto((fuori[taglio] || 0) + n);
  };
  if (detti === null || detti === undefined) return fuori;
  if (typeof detti === "number" || typeof detti === "string") aggiungi(TAGLIO_DI_PRIMA, detti);
  else if (Array.isArray(detti))
    for (const riga of detti) aggiungi(riga?.durata, riga?.totali ?? riga?.quante);
  else if (typeof detti === "object")
    for (const [durata, quante] of Object.entries(detti)) aggiungi(durata, quante);
  else throw new NoLicenza(400, "pacchetto-non-valido");
  return fuori;
}

/**
 * Un pacchetto detto dal gestore, controllato e messo in forma: solo le app
 * che nomina, ognuna con i suoi conti. Solleva 400 se qualcosa non va, prima
 * che si tocchi niente.
 */
export function ilPacchettoDetto(detto) {
  if (!detto || typeof detto !== "object" || Array.isArray(detto))
    throw new NoLicenza(400, "pacchetto-non-valido");
  const fuori = {};
  for (const app of APP) if (detto[app] !== undefined) fuori[app] = iContiDetti(detto[app]);
  return fuori;
}

/**
 * Lo stato di un abbonamento, uno solo: `scaduto` (non vale piu'), `disdetto`
 * (vale ancora ma non si rinnova), `prova` (prova gratuita che si rinnova),
 * `attivo` (pagato, e si rinnova). Lo legge la scheda della casa, che dice
 * in una frase cosa succede dopo; i conti e l'elenco degli abbonamenti si
 * fanno per gruppo (`ilGruppoDellAbbonamento`).
 */
export function loStatoDellAbbonamento({ vale, rinnovo, prova }) {
  return !vale ? "scaduto" : rinnovo === false ? "disdetto" : prova ? "prova" : "attivo";
}

/**
 * Il gruppo di un abbonamento, uno solo: `paganti` (il periodo in corso e'
 * pagato), `prova` (prova gratuita in corso), `finiti` (non vale piu').
 *
 * «Vedo che paganti hai ancora 0»: chi ha finito la prova, ha pagato il mese
 * e poi ha disdetto stava fra i «disdetti», e i paganti restavano a zero con
 * 4,99 € incassati. Disdire non toglie quello che si e' pagato: e' un
 * pagante che **non rinnova**. Il rinnovo spento e' un segno sulla riga
 * (`nonRinnova`), non un gruppo: un pagante resta pagante fino alla
 * scadenza, una prova resta prova e finisce senza pagare.
 */
export function ilGruppoDellAbbonamento({ vale, prova }) {
  return !vale ? "finiti" : prova ? "prova" : "paganti";
}

/** Vale ancora, ma col rinnovo spento: finisce alla scadenza. */
export function nonRinnova({ vale, rinnovo }) {
  return Boolean(vale) && rinnovo === false;
}

/**
 * I conti degli abbonamenti, dalle righe di `Licenze.abbonamenti`.
 *
 * Ogni abbonamento sta in **un** gruppo solo (`ilGruppoDellAbbonamento`), e
 * i gruppi sommano a `tutti`: `paganti + inProva + finiti + test`.
 *
 * - `paganti`: il periodo in corso l'hanno pagato e sono Premium, che
 *   rinnovino o no; `pagantiRinnovano` e `pagantiNonRinnovano` (`nonRinnova`)
 *   li dividono, `primaFinePagantiNonRinnovano` e' il primo che finisce;
 *   `pagantiMensili` e `pagantiAnnuali` li dividono per piano;
 * - `inProva`: in prova gratuita, non hanno ancora pagato; `proveNonRinnovano`
 *   sono quelle col rinnovo spento, che finiscono senza pagare;
 *   `primaFineProva` e' la prima delle altre che finisce, cioe' il primo
 *   incasso possibile da una prova;
 * - `nonRinnovano`: quelli che valgono e non rinnovano, paganti e prove
 *   insieme: non e' un gruppo, e' un «di cui»;
 * - `finiti`: non valgono piu';
 * - `test`: gli acquisti di prova (TestFlight, tester di Google). Stanno qui
 *   e in nessun altro numero, nemmeno in quelli che seguono.
 *
 * I nomi di prima restano per chi li legge ancora: `disdetti` (=
 * `nonRinnovano`), `disdettiInProva` (= `proveNonRinnovano`),
 * `pagatiDisdetti` (= `pagantiNonRinnovano`), `primaFinePagatiDisdetti`.
 *
 * E quelli che legge anche la Panoramica:
 *
 * - `attivi`: quelli che valgono adesso (`paganti + inProva`); `mensili` e
 *   `annuali` sono gli stessi divisi per piano, `prova` e' il «di cui» in
 *   prova gratuita;
 * - `rinnovi7`: quelli che si rinnovano — o passano a pagamento — entro
 *   sette giorni;
 * - `finiti30`: quelli finiti negli ultimi trenta giorni;
 * - `prove`: le prove gratuite finite, e quante sono passate a pagamento;
 * - `alMese`: il **ricorrente**, quello che pagano al mese i paganti che
 *   rinnovano, valuta per valuta, IVA compresa e prima della commissione del
 *   negozio — un annuale conta un dodicesimo. La prova non paga, e chi non
 *   rinnova non paghera' piu'.
 *
 * E quello che e' **gia' incassato**, che col ricorrente non c'entra:
 *
 * - `hannoPagato`: quelli che hanno pagato almeno un periodo, di qualunque
 *   gruppo (`haPagato`);
 * - `incassato`: i pagamenti del mese, valuta per valuta, IVA compresa e
 *   prima della commissione; `pagamenti` quanti sono (anche quelli di cui il
 *   negozio non ha detto il prezzo), `inizioDelMese` da quando si conta, a
 *   mezzanotte del primo del mese a Roma. Il quadro non tiene le ricevute di
 *   ogni periodo: tiene l'ultima. L'importo e' il prezzo dell'ultima
 *   transazione su App Store, quello del piano su Google Play; il giorno e'
 *   quello della transazione su App Store, e su Google Play la scadenza meno
 *   un mese (o un anno). Per un mensile o un annuale il periodo del mese e'
 *   al piu' uno, ed e' l'ultimo: il conto del mese si fa;
 * - `prossimoIncasso`: il primo incasso che arriva, `{quando, perche}`, col
 *   perche' «rinnovo» (un pagante che si rinnova) o «fine-prova» (una prova
 *   che finisce col rinnovo acceso), o `null`.
 */
/* Quanti mesi dura un periodo del piano: `null` se il piano non e' detto. */
const MESI_DEL_PIANO = { mensile: 1, annuale: 12 };

/**
 * Quando e' cominciato il periodo in corso (o l'ultimo, se e' finito), cioe'
 * quando il negozio l'ha incassato: il giorno della transazione se il negozio
 * lo dice (App Store), se no la fine del periodo meno la durata del piano.
 * `null` se non si sa.
 */
export function lInizioDelPeriodo(riga) {
  if (typeof riga?.periodo === "number" && riga.periodo > 0) return riga.periodo;
  const mesi = MESI_DEL_PIANO[riga?.piano];
  if (!mesi || typeof riga?.pagato !== "number") return null;
  /* `mesiDopo` all'indietro: il 31 marzo meno un mese e' il 28 febbraio. */
  return mesiDopo(riga.pagato, -mesi);
}

/**
 * Il periodo in corso (o l'ultimo) e' stato pagato? Si', se non era una prova
 * gratuita e non e' stato rimborsato. Gli acquisti di test non pagano.
 */
export function haPagatoIlPeriodo(riga) {
  return !riga.sandbox && !riga.prova && riga.finito !== "acquisto-rimborsato";
}

/**
 * Il giorno dell'ultimo pagamento, come lo conta «Incassato»: l'inizio del
 * periodo pagato (`lInizioDelPeriodo`), mai dopo adesso. `null` se il periodo
 * non e' stato pagato (prova, rimborso, test) o se non si sa. La Gestione lo
 * scrive nella colonna «Importo reale» («pagato il 9 nov»): e' lo stesso
 * giorno che decide se un pagamento e' del mese.
 */
export function ilGiornoDelPagamento(riga, ora = Date.now()) {
  if (!haPagatoIlPeriodo(riga)) return null;
  const quando = lInizioDelPeriodo(riga);
  return quando === null ? null : Math.min(quando, ora);
}

/** Ha pagato almeno un periodo: questo, o uno dopo la prova. */
export function haPagato(riga) {
  if (riga.sandbox || riga.finito === "acquisto-rimborsato") return false;
  return !riga.prova || Boolean(riga.pagatoDopoLaProva);
}

/**
 * La mezzanotte del primo del mese di `ora`, a Roma: da li' si contano gli
 * incassi del mese. Lo scarto dell'ora legale si prende a quella mezzanotte,
 * non adesso: a fine marzo i due sono diversi.
 */
export function lInizioDelMese(ora, fuso = "Europe/Rome") {
  const parti = (quando) =>
    Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: fuso,
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        second: "numeric",
        hourCycle: "h23",
      })
        .formatToParts(quando)
        .filter((una) => una.type !== "literal")
        .map((una) => [una.type, Number(una.value)]),
    );
  const scarto = (quando) => {
    const p = parti(quando);
    const comeSeFosseUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    return comeSeFosseUtc - (quando - (((quando % 1000) + 1000) % 1000));
  };
  const qui = parti(ora);
  const mezzanotte = Date.UTC(qui.year, qui.month - 1, 1);
  const prima = mezzanotte - scarto(ora);
  return mezzanotte - scarto(prima);
}

/**
 * I pagamenti di un abbonamento, ricostruiti dai suoi periodi: dall'ultimo
 * periodo pagato (`ilGiornoDelPagamento`) all'indietro, un periodo del piano
 * alla volta, fino all'inizio dell'abbonamento (dopo la prova gratuita, se
 * c'e' stata). In ordine, dal piu' recente.
 *
 * «E' cambiato il mese e non so quanto devo incassare nel mese precedente e
 * quelli passati»: il quadro tiene l'ultima ricevuta di ogni abbonamento, e
 * «Incassato» il primo del mese tornava a zero senza lasciare traccia del
 * mese finito. I periodi pero' si sanno: un mensile cominciato il 9
 * settembre e pagato l'ultima volta il 9 novembre ha pagato il 9 settembre,
 * il 9 ottobre e il 9 novembre. E' una ricostruzione: suppone che si sia
 * rinnovato ogni volta, allo stesso prezzo di adesso — un abbonamento
 * fermato e ripreso conta anche i mesi di mezzo.
 *
 * Un piano che non si sa ha solo l'ultimo pagamento; una prova in corso, un
 * rimborso e gli acquisti di prova nessuno.
 */
export function iPagamentiDellAbbonamento(riga, ora = Date.now()) {
  const GIORNO = 24 * 60 * 60 * 1000;
  const ultimo = ilGiornoDelPagamento(riga, ora);
  if (ultimo === null) return [];
  const mesi = MESI_DEL_PIANO[riga?.piano];
  if (!mesi || typeof riga?.inizio !== "number") return [ultimo];
  /* Il primo pagamento: all'inizio, o dopo i quattordici giorni della prova.
   * Un giorno di margine per le ore diverse dei due negozi. */
  const dal = riga.inizio + (riga.fuInProva ? 12 * GIORNO : -GIORNO);
  const pagamenti = [];
  for (let k = 0; k < 240; k++) {
    const quando = k ? mesiDopo(ultimo, -mesi * k) : ultimo;
    if (quando < dal) break;
    pagamenti.push(quando);
  }
  return pagamenti.length ? pagamenti : [ultimo];
}

/**
 * Gli incassi mese per mese, gli ultimi [quanti] mesi fino a quello di
 * [ora] compreso, dal piu' recente: `{inizio, incassato, pagamenti}` come
 * l'«Incassato» del mese (valuta per valuta, IVA compresa e prima della
 * commissione del negozio), coi pagamenti ricostruiti dai periodi
 * (`iPagamentiDellAbbonamento`). Il mese in corso coincide con l'«Incassato».
 */
export function gliIncassiDeiMesi(righe, ora = Date.now(), quanti = 12) {
  const mesi = [];
  let inizio = lInizioDelMese(ora);
  for (let k = 0; k < quanti; k++) {
    mesi.push({ inizio, incassato: {}, pagamenti: 0 });
    inizio = lInizioDelMese(inizio - 1);
  }
  const ilPiuVecchio = mesi[mesi.length - 1].inizio;
  for (const riga of righe) {
    if (riga?.sandbox) continue;
    for (const quando of iPagamentiDellAbbonamento(riga, ora)) {
      if (quando < ilPiuVecchio) break;
      const mese = mesi.find((uno) => quando >= uno.inizio);
      if (!mese) continue;
      mese.pagamenti += 1;
      if (!(riga.prezzo > 0) || !riga.valuta) continue;
      mese.incassato[riga.valuta] =
        Math.round(((mese.incassato[riga.valuta] || 0) + riga.prezzo) * 100) / 100;
    }
  }
  return mesi;
}

export function contaGliAbbonamenti(tutte, ora = Date.now()) {
  const GIORNO = 24 * 60 * 60 * 1000;
  const righe = tutte.filter((riga) => !riga.sandbox);
  const valide = righe.filter((riga) => riga.vale);
  const quante = (filtro) => valide.filter(filtro).length;
  const delGruppo = (gruppo) => righe.filter((riga) => ilGruppoDellAbbonamento(riga) === gruppo);
  const laPrima = (quali) => {
    const date = quali.map((riga) => riga.pagato).filter((quando) => typeof quando === "number");
    return date.length ? Math.min(...date) : null;
  };
  const paganti = delGruppo("paganti");
  const pagantiRinnovano = paganti.filter((riga) => !nonRinnova(riga));
  const pagantiNonRinnovano = paganti.filter(nonRinnova);
  const inProva = delGruppo("prova");
  const proveRinnovano = inProva.filter((riga) => !nonRinnova(riga));
  const proveNonRinnovano = inProva.filter(nonRinnova);
  /* Il ricorrente si somma intero e si arrotonda alla fine: due annuali da
   * 49,99 € sono 8,33 € al mese, non 4,17 + 4,17. La Gestione somma la
   * colonna «Importo previsto» allo stesso modo, e i due numeri coincidono. */
  const alMeseIntero = {};
  for (const riga of pagantiRinnovano) {
    if (!(riga.prezzo > 0) || !riga.valuta) continue;
    const alMeseSuo =
      riga.piano === "annuale" ? riga.prezzo / 12 : riga.piano === "mensile" ? riga.prezzo : null;
    if (alMeseSuo === null) continue;
    alMeseIntero[riga.valuta] = (alMeseIntero[riga.valuta] || 0) + alMeseSuo;
  }
  const alMese = Object.fromEntries(
    Object.entries(alMeseIntero).map(([valuta, valore]) => [
      valuta,
      Math.round(valore * 100) / 100,
    ]),
  );

  /* Gli incassi del mese: l'ultimo periodo pagato, se e' cominciato da
   * mezzanotte del primo del mese. Un periodo che non e' di prova e' gia'
   * pagato: se il giorno ricavato dalla scadenza cade dopo adesso (la prova
   * finita stamattina, con la scadenza a un'ora diversa), l'incasso c'e'
   * stato lo stesso, e si conta adesso. */
  const inizioDelMese = lInizioDelMese(ora);
  const pagatiNelMese = righe.filter((riga) => {
    const quando = ilGiornoDelPagamento(riga, ora);
    return quando !== null && quando >= inizioDelMese;
  });
  const incassato = {};
  for (const riga of pagatiNelMese) {
    if (!(riga.prezzo > 0) || !riga.valuta) continue;
    incassato[riga.valuta] = Math.round(((incassato[riga.valuta] || 0) + riga.prezzo) * 100) / 100;
  }

  /* Il prossimo incasso: un pagante che si rinnova, o una prova che finisce
   * col rinnovo acceso. */
  const inArrivo = [
    ...pagantiRinnovano.map((riga) => ({ quando: riga.pagato, perche: "rinnovo" })),
    ...proveRinnovano.map((riga) => ({ quando: riga.pagato, perche: "fine-prova" })),
  ]
    .filter((uno) => typeof uno.quando === "number" && uno.quando >= ora)
    .sort((a, b) => a.quando - b.quando);

  const primaFinePagantiNonRinnovano = laPrima(pagantiNonRinnovano);
  return {
    tutti: tutte.length,
    paganti: paganti.length,
    pagantiRinnovano: pagantiRinnovano.length,
    pagantiNonRinnovano: pagantiNonRinnovano.length,
    primaFinePagantiNonRinnovano,
    pagantiMensili: paganti.filter((riga) => riga.piano === "mensile").length,
    pagantiAnnuali: paganti.filter((riga) => riga.piano === "annuale").length,
    inProva: inProva.length,
    proveNonRinnovano: proveNonRinnovano.length,
    primaFineProva: laPrima(proveRinnovano),
    nonRinnovano: pagantiNonRinnovano.length + proveNonRinnovano.length,
    finiti: delGruppo("finiti").length,
    test: tutte.length - righe.length,
    /* I nomi di prima. */
    disdetti: pagantiNonRinnovano.length + proveNonRinnovano.length,
    disdettiInProva: proveNonRinnovano.length,
    pagatiDisdetti: pagantiNonRinnovano.length,
    primaFinePagatiDisdetti: primaFinePagantiNonRinnovano,
    attivi: valide.length,
    mensili: quante((riga) => riga.piano === "mensile"),
    annuali: quante((riga) => riga.piano === "annuale"),
    prova: quante((riga) => riga.prova),
    rinnovi7: quante(
      (riga) =>
        riga.rinnovo !== false &&
        riga.pagato !== null &&
        riga.pagato >= ora &&
        riga.pagato - ora <= 7 * GIORNO,
    ),
    finiti30: righe.filter(
      (riga) =>
        !riga.vale &&
        riga.pagato !== null &&
        riga.pagato <= ora &&
        ora - riga.pagato <= 30 * GIORNO,
    ).length,
    prove: {
      finite: righe.filter((riga) => riga.fuInProva && !(riga.vale && riga.prova)).length,
      pagate: righe.filter((riga) => riga.fuInProva && riga.pagatoDopoLaProva).length,
    },
    alMese,
    hannoPagato: righe.filter(haPagato).length,
    incassato,
    pagamenti: pagatiNelMese.length,
    inizioDelMese,
    /* I mesi passati, ricostruiti dai periodi: vedi `gliIncassiDeiMesi`. */
    mesi: gliIncassiDeiMesi(righe, ora),
    prossimoIncasso: inArrivo[0] ?? null,
  };
}

export class Licenze {
  /**
   * @param {object} opzioni
   * @param {string} opzioni.cartella dove sta l'archivio
   * @param {string} opzioni.chiave il `d` della privata, in base64url; vuoto spegne tutto
   */
  constructor({
    cartella = "./dati",
    chiave = "",
    adesso = () => Date.now(),
    soggettiNuoviAllOra = SOGGETTI_NUOVI_ALL_ORA,
    scritturaAlPiuOgni = SOGGETTI_SUL_DISCO_AL_PIU_OGNI,
  } = {}) {
    this.adesso = adesso;
    this.soggettiNuoviAllOra = soggettiNuoviAllOra;
    this.scritturaAlPiuOgni = scritturaAlPiuOgni;
    /* Quando sono nati i soggetti dell'ultima ora: in memoria e basta, un
     * riavvio lo azzera ed e' giusto — e' un limite di velocita'. */
    this._nuovi = [];
    this._scrittaIl = 0;
    this._daScrivere = null;
    this.privata = chiavePrivataDa(chiave);
    this.pubblica = this.privata ? laPubblicaDi(this.privata) : "";
    this.archivio = new Archivio(join(cartella, "licenze.json"), {
      licenze: [],
      codici: [],
      soggetti: {},
      pacchetti: {},
    });
  }

  /** Se questo quadro sa firmare. Senza, le vie rispondono 503. */
  get accese() {
    return Boolean(this.privata);
  }

  get licenze() {
    return this.archivio.dati.licenze;
  }

  get codici() {
    return this.archivio.dati.codici;
  }

  quella(lic) {
    return this.licenze.find((una) => una.lic === lic) ?? null;
  }

  /* ─── Chi bussa ────────────────────────────────────────────────────── */

  /**
   * La prima volta si tiene l'impronta del segreto; dopo, entra solo quel
   * segreto. Torna il soggetto, o solleva: 400 per una forma sbagliata, 403
   * per un segreto che non e' quello della prima volta.
   *
   * Il confronto si fa sempre sulle impronte e con `stessoSegreto`, mai con
   * `===`: il tempo di un confronto che si ferma alla prima lettera diversa
   * dice quante lettere erano giuste.
   */
  riconosci(sog, segreto, forma = null) {
    const chi = String(sog ?? "");
    const buona = forma ? forma.test(chi) : CASA.test(chi) || TELEFONO.test(chi);
    if (!buona) throw new NoLicenza(400, "soggetto-non-valido");
    const detto = String(segreto ?? "");
    if (detto.length < 16 || detto.length > 512) throw new NoLicenza(400, "segreto-non-valido");
    const suo = this.archivio.dati.soggetti[chi];
    const segno = impronta(detto);
    if (!suo) {
      const ora = this.adesso();
      while (this._nuovi.length && ora - this._nuovi[0] >= UN_ORA) this._nuovi.shift();
      if (this._nuovi.length >= this.soggettiNuoviAllOra)
        throw new NoLicenza(429, "troppi-soggetti-nuovi");
      this._nuovi.push(ora);
      this.archivio.dati.soggetti[chi] = {
        impronta: segno,
        da: ora,
        visto: ora,
      };
      this._salvaPresto();
      return chi;
    }
    if (!stessoSegreto(suo.impronta, segno)) throw new NoLicenza(403, "segreto-sbagliato");
    /* Quando si e' fatta vedere l'ultima volta (`dalNegozio`): si scrive al
     * piu' una volta l'ora, le case bussano spesso. */
    const ora = this.adesso();
    if (!(ora - (Number(suo.visto) || 0) < RICORDA_LA_VISTA_OGNI)) {
      suo.visto = ora;
      this._salvaPresto();
    }
    return chi;
  }

  /* Subito, se l'ultima scrittura dei soggetti e' abbastanza lontana; se no,
   * una sola al giro dopo per tutti quelli arrivati nel frattempo. Il tempo
   * e' quello vero e non `adesso`: e' un'attesa, non una data. La scrittura
   * e' quella dell'archivio, di fianco e poi rinominata: un file a meta' non
   * c'e' mai. */
  _salvaPresto() {
    if (this._daScrivere) return;
    const passato = Date.now() - this._scrittaIl;
    if (passato >= this.scritturaAlPiuOgni) {
      this._salvaISoggetti();
      return;
    }
    this._daScrivere = setTimeout(() => {
      try {
        this._salvaISoggetti();
      } catch (_errore) {
        /* Un disco che dice no dentro un'attesa non deve far cadere il
         * quadro: i soggetti restano in memoria, e la prossima scrittura li
         * porta tutti. */
      }
    }, this.scritturaAlPiuOgni - passato);
    this._daScrivere.unref?.();
  }

  _salvaISoggetti() {
    clearTimeout(this._daScrivere);
    this._daScrivere = null;
    this._scrittaIl = Date.now();
    this.archivio.salva();
  }

  /* Quello che aspetta di essere scritto si scrive adesso: chi spegne il
   * quadro non deve perdere i soggetti nati nell'ultimo secondo. */
  chiudi() {
    if (this._daScrivere) this._salvaISoggetti();
  }

  /* Se una casa si e' fatta vedere negli ultimi trenta giorni. Una casa di
   * cui non si sa (nata prima che lo si scrivesse) non trattiene niente. */
  _casaViva(sog, ora = this.adesso()) {
    const visto = Number(this.archivio.dati.soggetti?.[sog]?.visto) || 0;
    return visto > 0 && ora - visto < CASA_SPARITA;
  }

  /* ─── Quello che si risponde a chi chiede ────────────────────────────── */

  /** Se una licenza vale adesso: non tolta, e non finita. */
  vale(una, ora = this.adesso()) {
    if (!una || una.revocata) return false;
    const fine = this.fineDi(una);
    return fine === null || fine > ora;
  }

  /**
   * Fino a quando vale una licenza: la sua scadenza, e per una del negozio
   * tre giorni dopo, il tempo che il rinnovo arrivi (`MARGINE_DEL_RINNOVO`).
   * `null`: per sempre.
   */
  fineDi(una) {
    if (una.scade === null) return null;
    if (una.origine !== "negozio") return una.scade;
    if (!finitaDavvero(una)) return una.scade + MARGINE_DEL_RINNOVO;
    /* Un rimborso chiude da quando il negozio l'ha detto, anche a periodo
     * pagato non ancora finito. */
    const detto = Number(una.negozio.finitoIl);
    return rimborsata(una) && detto > 0 ? Math.min(una.scade, detto) : una.scade;
  }

  /**
   * La risposta del contratto per un soggetto: i gettoni e le licenze che
   * valgono adesso.
   *
   * Per ogni app si firma **una** licenza, quella che dura di piu' — «per
   * sempre» batte qualunque data. Una casa con gdahome ha il gettone gdahome
   * e basta: gdanav lo capisce da se' (un gettone gdahome vale anche per
   * gdanav), e un secondo gettone uguale sarebbe una cosa in piu' da tenere
   * allineata.
   */
  perIlSoggetto(sog) {
    if (!this.accese) throw new NoLicenza(503, "licenze-non-configurate");
    const ora = this.adesso();
    const sue = this.licenze.filter((una) => una.sog === sog && this.vale(una, ora));
    const gettoni = {};
    for (const app of APP) {
      const migliore = sue
        .filter((una) => una.app === app)
        .sort((a, b) => (this.fineDi(a) ?? Infinity) - (this.fineDi(b) ?? Infinity))
        .at(-1);
      if (migliore) gettoni[app] = this.gettone(migliore, ora);
    }
    return {
      gettoni,
      licenze: sue.map((una) => ({
        lic: una.lic,
        app: una.app,
        origine: una.origine,
        scade: una.scade,
        prova: Boolean(una.prova),
      })),
    };
  }

  /**
   * Il gettone di una licenza, firmato adesso. `scade` e' fino a quando la
   * licenza vale (`fineDi`); `pagato` c'e' quando la fine del periodo pagato
   * e' un'altra — le licenze del negozio — ed e' quella da scrivere a
   * schermo. `pagato` e `prova` ci sono solo quando servono: chi verifica i
   * campi che non conosce li lascia stare.
   */
  gettone(una, ora = this.adesso()) {
    const fine = this.fineDi(una);
    const fino = fine === null ? ora + OTTO_GIORNI : Math.min(ora + OTTO_GIORNI, fine);
    return firmaIlGettone(this.privata, {
      v: 1,
      app: una.app,
      sog: una.sog,
      lic: una.lic,
      origine: una.origine,
      scade: fine,
      fino,
      emesso: ora,
      ...(fine !== una.scade ? { pagato: una.scade } : {}),
      ...(una.prova ? { prova: true } : {}),
    });
  }

  /* ─── Le licenze tolte, per il centralino ────────────────────────────
   *
   * Un gettone vale otto giorni, e una licenza tolta continua ad aprire il
   * fuori casa finche' il gettone che la casa ha in mano non scade. Il
   * gettone non si accorcia — tiene Premium in casa anche a una casa senza
   * internet — e allora il centralino, in piu', chiede qui quali licenze sono
   * state tolte (`centralino/src/revoche.js`), e chiude prima.
   *
   * Nell'elenco va una licenza di una casa, app per app:
   *
   *  - tolta (`revocata`) negli ultimi otto giorni: prima, ogni suo gettone e'
   *    gia' scaduto da se';
   *  - di una casa che **non** ha un'altra licenza buona **della stessa app**.
   *    Chi ne ha due e se ne vede togliere una non deve restare fuori nelle
   *    ore che gli servono a farsi dare il gettone dell'altra.
   *
   * E ci va un abbonamento che non si rinnova piu' (rinnovo automatico spento,
   * o rimborsato: `finitaDavvero`) a periodo pagato finito, finche' il gettone
   * che la casa ha in mano — col margine dei tre giorni — vale ancora: «se
   * scade una licenza non deve aspettare». Se il cliente lo riaccende e il
   * negozio lo rinnova, la scadenza va avanti e dall'elenco esce da se'. Le licenze a tempo
   * dei regali e degli installatori non ci vanno: il loro gettone porta gia'
   * la scadenza vera, e il centralino chiude all'ora giusta.
   *
   * Le gdahome stanno in `lic`, com'e' sempre stato: sono quelle che chiudono
   * il fuori casa. Le gdanav di una casa stanno a parte, in `gdanav`: al
   * centralino servono solo per dire alla casa di ricontrollare
   * (`ricontrolla-licenza`), e non chiudono niente. Tenerle fuori da `lic` e'
   * quello che fa andare d'accordo i centralini di prima e quelli di adesso:
   * uno di prima legge `lic` e basta, e chiude quello che chiudeva; uno di
   * adesso che legge un elenco di prima non trova `gdanav`, e non ricontrolla
   * nessuno in piu'. E una gdahome tolta non porta via la gdanav buona della
   * stessa casa, ne' il contrario: ognuna si guarda con le sue.
   *
   * Le gdanav dei telefoni non ci vanno: GdANav le richiede qui da se', ogni
   * quarto d'ora e ogni volta che torna aperta. */
  tolte(ora = this.adesso(), app = "gdahome") {
    const conAltre = new Set(
      this.licenze.filter((una) => una.app === app && this.vale(una, ora)).map((una) => una.sog),
    );
    return this.licenze
      .filter(
        (una) =>
          una.app === app &&
          CASA.test(String(una.sog)) &&
          (tolta(una, ora) || this._finitaNelMargine(una, ora)) &&
          !conAltre.has(una.sog),
      )
      .map((una) => una.lic);
  }

  /* Un abbonamento che non si rinnova piu' (`finitaDavvero`), a periodo
   * finito, mentre un gettone firmato prima — col margine — potrebbe ancora
   * valere sul telefono di qualcuno. */
  _finitaNelMargine(una, ora) {
    if (una.origine !== "negozio" || una.scade === null || !finitaDavvero(una)) return false;
    return this.fineDi(una) <= ora && ora < una.scade + MARGINE_DEL_RINNOVO;
  }

  /** L'elenco delle licenze tolte, firmato come un gettone (`tipo: "revoche"`):
   * le gdahome in `lic`, le gdanav delle case in `gdanav`. */
  elencoDelleTolte(ora = this.adesso()) {
    if (!this.accese) throw new NoLicenza(503, "licenze-non-configurate");
    return firmaIlGettone(this.privata, {
      v: 1,
      tipo: "revoche",
      emesso: ora,
      lic: this.tolte(ora, "gdahome"),
      gdanav: this.tolte(ora, "gdanav"),
      date: this.dateDaPoco(ora),
    });
  }

  /* ─── Le licenze appena date, per il centralino ────────────────────────
   *
   * «Ho revocato una licenza, poi l'ho regalata di nuovo, ma non si collega
   * Premium». Togliere arrivava alla casa in un minuto (l'elenco qui sopra);
   * dare no: la casa se ne accorgeva al suo giro delle sei ore, e fino ad
   * allora restava Base. Nello stesso elenco vanno allora le case che hanno
   * avuto una licenza buona negli ultimi [DATE_DA_POCO] minuti: il centralino
   * dice a quelle collegate di ricontrollare (`ricontrolla-licenza`), e la
   * casa si prende il gettone nuovo subito. Ci va solo l'identita' della
   * casa, come per le tolte: niente di piu'. */
  dateDaPoco(ora = this.adesso()) {
    const case_ = new Set();
    for (const una of this.licenze) {
      if (!CASA.test(String(una.sog)) || !Number.isFinite(una.creata)) continue;
      if (ora - una.creata > DATE_DA_POCO || una.creata > ora) continue;
      if (this.vale(una, ora)) case_.add(una.sog);
    }
    return [...case_];
  }

  /* ─── Fare, e togliere ──────────────────────────────────────────────── */

  _nuova({ app, sog, origine, installatore = null, scade, nota = "", ...altro }) {
    const una = {
      lic: `lic_${randomBytes(8).toString("hex")}`,
      app,
      sog,
      origine,
      ...(installatore ? { installatore } : {}),
      scade,
      creata: this.adesso(),
      revocata: null,
      nota: pulisciNota(nota),
      ...altro,
    };
    this.licenze.push(una);
    return una;
  }

  /**
   * Un regalo a una casa, dal gestore o da un installatore.
   *
   * Il pacchetto lo guarda chi chiama con `installatore`: qui dentro, perche'
   * il conto e il posto preso devono essere la stessa operazione — due
   * richieste insieme non devono passare tutte e due sull'ultimo posto.
   */
  regala({ app, casa, mesi = null, durata, nota = "", installatore = null }) {
    unaApp(app);
    if (!CASA.test(String(casa ?? ""))) throw new NoLicenza(400, "casa-non-valida");
    /* L'installatore non sceglie i mesi: sceglie una durata del suo pacchetto. */
    const taglio = installatore ? this._durataChiesta(durata) : null;
    const quanti = installatore ? iMesiDelTaglio(taglio) : iMesi(mesi);
    if (installatore) this._cePosto(installatore, app, taglio);
    const una = this._nuova({
      app,
      sog: casa,
      origine: installatore ? "installatore" : "regalo",
      installatore,
      scade: mesiDopo(this.adesso(), quanti),
      nota,
      ...(taglio ? { taglio } : {}),
    });
    this.archivio.salva();
    return una;
  }

  /**
   * Toglie una licenza. Con `installatore`, solo se e' sua: «non e' tua» e
   * «non c'e'» si dicono uguale. Se veniva da un pacchetto, il posto torna.
   */
  togli(lic, { installatore = null } = {}) {
    const una = this.quella(lic);
    if (!una || una.revocata) return null;
    if (installatore && una.installatore !== installatore) return null;
    una.revocata = this.adesso();
    this.archivio.salva();
    return una;
  }

  /* ─── I codici regalo ───────────────────────────────────────────────── */

  /** Uno o piu' codici. Con `installatore`, uno per posto libero. */
  generaCodici({ app, quanti = 1, mesi = null, durata, nota = "", installatore = null }) {
    unaApp(app);
    const taglio = installatore ? this._durataChiesta(durata) : null;
    const mesiBuoni = installatore ? iMesiDelTaglio(taglio) : iMesi(mesi);
    const n = Math.floor(Number(quanti));
    if (!Number.isInteger(n) || n < 1 || n > CODICI_AL_MASSIMO)
      throw new NoLicenza(400, "quanti-non-valido");
    if (installatore) this._cePosto(installatore, app, taglio, n);
    const fatti = [];
    const gia = new Set(this.codici.map((uno) => uno.codice));
    while (fatti.length < n) {
      const codice = codiceRegaloNuovo();
      if (gia.has(codice)) continue;
      gia.add(codice);
      const uno = {
        codice,
        app,
        mesi: mesiBuoni,
        origine: installatore ? "installatore" : "regalo",
        ...(installatore ? { installatore, taglio } : {}),
        nota: pulisciNota(nota),
        creato: this.adesso(),
        usatoDa: null,
        usatoIl: null,
        lic: null,
        annullato: null,
      };
      this.codici.push(uno);
      fatti.push(uno);
    }
    this.archivio.salva();
    return fatti;
  }

  /** Annulla un codice non ancora usato. Il posto, se era di un pacchetto, torna. */
  annullaCodice(codice, { installatore = null } = {}) {
    const pulito = codiceRegaloPulito(codice);
    const uno = this.codici.find((altro) => altro.codice === pulito);
    if (!uno || uno.usatoDa || uno.annullato) return null;
    if (installatore && uno.installatore !== installatore) return null;
    uno.annullato = this.adesso();
    this.archivio.salva();
    return uno;
  }

  /**
   * Riscatta un codice per un soggetto gia' riconosciuto.
   *
   * Una volta sola: 404 un codice che non c'e' (o annullato), 409 uno gia'
   * usato. Se lo ripresenta **lo stesso** soggetto che l'ha usato, pero', non
   * e' un errore: e' un'app che ha perso la risposta e riprova, e le si
   * risponde come la prima volta.
   *
   * Un codice gdahome e' della casa, un codice gdanav del telefono: dall'app
   * sbagliata si dice di no prima di bruciarlo.
   */
  riscatta(codice, sog) {
    const pulito = codiceRegaloPulito(codice);
    const uno = pulito ? this.codici.find((altro) => altro.codice === pulito) : null;
    if (!uno || uno.annullato) throw new NoLicenza(404, "codice-inesistente");
    if (uno.usatoDa) {
      if (uno.usatoDa === sog) return this.quella(uno.lic);
      throw new NoLicenza(409, "codice-gia-usato");
    }
    if (uno.app === "gdahome" && !CASA.test(sog)) throw new NoLicenza(400, "codice-per-la-casa");
    if (uno.app === "gdanav" && !TELEFONO.test(sog))
      throw new NoLicenza(400, "codice-per-il-telefono");
    const una = this._nuova({
      app: uno.app,
      sog,
      origine: uno.origine,
      installatore: uno.installatore || null,
      scade: mesiDopo(this.adesso(), uno.mesi ?? null),
      nota: uno.nota,
      codice: uno.codice,
      /* Il posto preso dal codice resta quello: la licenza lo eredita. */
      ...(uno.installatore ? { taglio: this._taglioDi(uno) } : {}),
    });
    uno.usatoDa = sog;
    uno.usatoIl = this.adesso();
    uno.lic = una.lic;
    this.archivio.salva();
    return una;
  }

  /* ─── Il negozio ────────────────────────────────────────────────────── */

  /**
   * Una ricevuta controllata con Google o Apple diventa (o aggiorna) una
   * licenza.
   *
   * Un acquisto e' **una** licenza, riconosciuta dall'impronta del suo
   * identificativo (il token di Google, la transazione originale di Apple):
   * rinnovi e ripristini aggiornano la stessa riga invece di farne una
   * nuova. Se lo stesso acquisto arriva da un'altra casa, la licenza si
   * **sposta** li': un abbonamento vale per una casa alla volta, e chi cambia
   * casa se lo porta dietro.
   *
   * `prima` e' l'identificativo dell'acquisto che questo ha sostituito
   * (`linkedPurchaseToken` di Google, per un cambio di piano): la riga e'
   * quella, e passa al nuovo.
   *
   * `ricevuta` e' quello che serve per richiederlo al negozio piu' avanti
   * (`Negozi.ricontrolla`): resta in `negozio.ricevuta`.
   */
  dalNegozio({
    app,
    sog,
    scade,
    acquisto,
    prima = null,
    piattaforma,
    prodotto,
    prova = false,
    ricevuta = null,
    abbonamento = null,
    conto = null,
  }) {
    unaApp(app);
    const chiave = createHash("sha256").update(`${piattaforma}:${acquisto}`).digest("hex");
    const vecchia = prima
      ? createHash("sha256").update(`${piattaforma}:${prima}`).digest("hex")
      : null;
    let una =
      this.licenze.find((altra) => altra.negozio?.chiave === chiave) ??
      (vecchia ? this.licenze.find((altra) => altra.negozio?.chiave === vecchia) : null) ??
      null;
    if (!una) {
      una = this._nuova({
        app,
        sog,
        origine: "negozio",
        scade,
        nota: `${piattaforma} · ${prodotto}`,
        negozio: { chiave, piattaforma, prodotto, ...(ricevuta ? { ricevuta } : {}) },
      });
    } else {
      /* Com'e' fatto l'abbonamento resta: lo stesso acquisto, visto ancora. */
      const { abbonamento: suo, aggiornata } = una.negozio || {};
      if (una.sog !== sog) {
        /* L'acquisto e' stato fatto per una casa (il conto che il negozio
         * ridice): finche' quella casa c'e', non lo si porta via da un'altra.
         * Senza, chi conosceva il numero di un acquisto altrui — sono quasi in
         * fila, su Apple — se lo prendeva. Uno fatto per questa casa, uno
         * senza conto (un'app di prima) o uno di una casa sparita si sposta
         * come sempre. */
        const fattoPer = typeof conto === "string" && conto ? conto.toLowerCase() : "";
        if (
          fattoPer &&
          fattoPer !== contoDellaCasa(sog) &&
          fattoPer === contoDellaCasa(una.sog) &&
          this._casaViva(una.sog)
        )
          throw new NoLicenza(409, "acquisto-di-un-altra-casa");
        this._spostata(una);
      }
      una.sog = sog;
      una.app = app;
      una.scade = scade;
      una.negozio = {
        chiave,
        piattaforma,
        prodotto,
        ...(ricevuta ? { ricevuta } : {}),
        ...(suo ? { abbonamento: suo } : {}),
        ...(aggiornata ? { aggiornata } : {}),
      };
      una.visto = this.adesso();
    }
    this._laProva(una, prova);
    this._lAbbonamento(una, abbonamento);
    una.ricontrollata = this.adesso();
    this.archivio.salva();
    return una;
  }

  /* Lo stesso acquisto portato su un'altra casa («ripristina acquisti»
   * dall'app di un'altra casa, o una casa nuova).
   *
   * La licenza segue l'acquisto, e la casa di prima non deve tenerla: prima il
   * suo gettone valeva ancora fino a otto giorni, e rifacendo il giro ogni
   * settimana un abbonamento solo teneva Premium piu' case insieme. Adesso la
   * licenza prende un numero nuovo per la casa nuova, e quello vecchio resta
   * come tolto: entra nell'elenco del centralino (`tolte`), che chiude i
   * telefoni da fuori della casa di prima, e la casa di prima al prossimo
   * giro non riceve piu' il gettone. Il segno non e' una licenza: non vale,
   * non si conta e non si richiede al negozio. */
  _spostata(una) {
    const ora = this.adesso();
    this.licenze.push({
      lic: una.lic,
      app: una.app,
      sog: una.sog,
      origine: "spostata",
      scade: una.scade,
      creata: una.creata ?? ora,
      revocata: ora,
      nota: "spostata su un'altra casa",
    });
    una.lic = `lic_${randomBytes(8).toString("hex")}`;
    una.spostataIl = ora;
  }

  /* La prova gratuita, e la sua storia: se c'e' stata, e se dopo si e'
   * pagato. Una licenza che era in prova e adesso non lo e' piu', e il
   * negozio la da' ancora buona, e' passata a pagamento. */
  _laProva(una, prova) {
    una.prova = Boolean(prova);
    if (una.prova) una.fuInProva = true;
    else if (una.fuInProva) una.pagatoDopoLaProva = true;
  }

  /* Com'e' fatto l'abbonamento, da quello che il negozio ha appena detto e da
   * quello che si sapeva. Quello che il negozio stavolta non dice — il
   * rinnovo, che Apple dice solo a volte, o il prezzo, che durante la prova
   * non dice — resta com'era. */
  _lAbbonamento(una, detto) {
    if (!detto || typeof detto !== "object") return;
    const prima = una.negozio.abbonamento || {};
    una.negozio.abbonamento = {
      piano: detto.piano || prima.piano || "",
      prezzo: detto.prezzo ?? prima.prezzo ?? null,
      valuta:
        (detto.prezzo ?? null) !== null ? detto.valuta || "" : prima.valuta || detto.valuta || "",
      rinnovo: typeof detto.rinnovo === "boolean" ? detto.rinnovo : (prima.rinnovo ?? null),
      sandbox: Boolean(detto.sandbox),
      inizio: detto.inizio ?? prima.inizio ?? null,
      paese: detto.paese || prima.paese || "",
      periodo: detto.periodo ?? prima.periodo ?? null,
    };
    /* Col rinnovo detto, la richiesta di ogni giorno puo' aspettare domani. */
    if (typeof detto.rinnovo === "boolean") una.negozio.aggiornata = this.adesso();
    delete una.negozio.finito;
    delete una.negozio.finitoIl;
  }

  /* ─── I rinnovi ─────────────────────────────────────────────────────── */

  /**
   * Le licenze del negozio da richiedere adesso: con quello che serve per
   * chiederle, non tolte, che scadono entro un giorno o sono scadute da meno
   * di trentacinque, e non richieste nell'ultima ora. Con `sog`, solo le sue.
   */
  daRicontrollare({ sog = null, ora = this.adesso() } = {}) {
    return this.licenze.filter(
      (una) =>
        una.origine === "negozio" &&
        !una.revocata &&
        una.negozio?.ricevuta &&
        una.scade !== null &&
        (sog === null || una.sog === sog) &&
        una.scade - ora <= PRIMA_DI_SCADERE &&
        ora - una.scade < DOPO_SCADUTA &&
        !(una.ricontrollata && ora - una.ricontrollata < UNA_VOLTA_OGNI),
    );
  }

  /**
   * Richiede al negozio le licenze di `daRicontrollare`. Non solleva mai:
   * chi chiede i gettoni li riceve comunque, con quello che si sapeva.
   *
   * - una risposta buona sposta la scadenza **avanti** (mai indietro) e
   *   aggiorna la prova gratuita;
   * - `RicevutaNonValida` (scaduto, rimborsato): si lascia com'e', e scade
   *   da se';
   * - `NegozioGiu`, o piu' di `attesa` ms: si tiene quello che c'era, e si
   *   riprova fra un'ora. Una risposta che arriva dopo l'attesa vale lo
   *   stesso.
   *
   * Con `sog` le sue, tutte insieme; senza, tutte, una dopo l'altra (il giro
   * di ogni ora, che non ha fretta e non deve bussare a raffica). Torna quante
   * sono state allungate.
   */
  async rinnova(negozi, { sog = null, attesa = ATTESA_DEL_NEGOZIO, registro = null } = {}) {
    const ora = this.adesso();
    const quali = this.daRicontrollare({ sog, ora }).filter((una) =>
      negozi?.configurato?.(una.negozio.piattaforma),
    );
    if (!quali.length) return 0;
    let allungate = 0;
    const richiedi = async (una) => {
      /* Segnata prima di chiedere: due richieste insieme non bussano due volte. */
      una.ricontrollata = ora;
      const lavoro = negozi
        .ricontrolla({ piattaforma: una.negozio.piattaforma, ricevuta: una.negozio.ricevuta })
        .then((esito) => {
          if (this._dalRicontrollo(una, esito)) allungate += 1;
        })
        .catch((errore) => {
          /* Rimborsato: niente margine, e la licenza chiude adesso (`tolte`). */
          if (this._interrotta(una, errore) === "acquisto-rimborsato")
            this._finitaDalNegozio(una, errore, this.adesso());
          const detto = errore?.errore || errore?.message || String(errore);
          registro?.[errore?.errore ? "info" : "attenzione"]?.(
            `il rinnovo di ${una.lic} non si e' potuto controllare: ${detto}`,
          );
        });
      let timer;
      const scaduto = new Promise((ok) => {
        timer = setTimeout(ok, attesa);
        timer.unref?.();
      });
      await Promise.race([lavoro, scaduto]);
      clearTimeout(timer);
    };
    if (sog !== null) await Promise.all(quali.map(richiedi));
    else for (const una of quali) await richiedi(una);
    this.archivio.salva();
    return allungate;
  }

  /* Perche' il negozio dice che una licenza e' finita.
   *
   * Google, a un abbonamento rimborsato con revoca o stornato, risponde
   * «scaduto» come a uno arrivato in fondo — ma con una fine che viene prima
   * di quella pagata. Quella e' un'interruzione, e vale come un rimborso: la
   * licenza chiude da li', non dopo il periodo e i tre giorni di margine
   * (prima restava Premium fino all'ultimo giorno pagato, anche per un
   * annuale rimborsato il giorno dopo). Un'ora di tolleranza: le due fini
   * non arrivano mai al millisecondo. */
  _interrotta(una, errore) {
    const perche = errore?.errore;
    if (perche !== "abbonamento-scaduto") return perche;
    const detta = Number(errore.scade) || 0;
    const sapeva = Number(una.scade) || 0;
    return detta > 0 && sapeva > 0 && detta < sapeva - UN_ORA_DEL_NEGOZIO
      ? "acquisto-rimborsato"
      : perche;
  }

  _finitaDalNegozio(una, errore, ora) {
    const perche = this._interrotta(una, errore);
    una.negozio.finito = perche;
    if (perche === "acquisto-rimborsato") {
      const detta = Number(errore?.scade) || 0;
      const quando = detta > 0 ? Math.min(detta, ora) : ora;
      una.negozio.finitoIl = Math.min(Number(una.negozio.finitoIl) || quando, quando);
    } else {
      una.negozio.finitoIl ??= ora;
    }
    una.negozio.aggiornata = ora;
  }

  /* Quello che il negozio ha detto di una licenza gia' sua. La casa resta
   * quella: un rinnovo non sposta niente. */
  _dalRicontrollo(una, esito) {
    if (!esito || esito.app !== una.app) return false;
    this._laProva(una, esito.prova);
    if (esito.prodotto) una.negozio.prodotto = esito.prodotto;
    if (esito.ricevuta) una.negozio.ricevuta = esito.ricevuta;
    this._lAbbonamento(una, esito.abbonamento);
    una.negozio.aggiornata = this.adesso();
    const allungata = Number(esito.scade) > (una.scade ?? Infinity);
    if (allungata) una.scade = Number(esito.scade);
    this.archivio.salva();
    return allungata;
  }

  /**
   * Gli abbonamenti da richiedere al negozio oggi, anche lontani dalla
   * scadenza: per sapere chi ha disdetto, e com'e' fatto l'abbonamento. Non
   * tolti, con quello che serve per chiederli, non finiti (il negozio ha gia'
   * detto che sono scaduti o rimborsati), non richiesti nell'ultimo giorno e
   * nemmeno nell'ultima ora per il rinnovo.
   */
  daAggiornare({ ora = this.adesso() } = {}) {
    return this.licenze.filter(
      (una) =>
        una.origine === "negozio" &&
        !una.revocata &&
        una.negozio?.ricevuta &&
        !una.negozio.finito &&
        una.scade !== null &&
        ora - una.scade < DOPO_SCADUTA &&
        !(una.negozio.aggiornata && ora - una.negozio.aggiornata < OGNI_QUANTO_SI_AGGIORNA) &&
        !(una.ricontrollata && ora - una.ricontrollata < OGNI_QUANTO_SI_AGGIORNA),
    );
  }

  /**
   * Richiede al negozio gli abbonamenti di `daAggiornare`, uno alla volta.
   * Non solleva mai. Un abbonamento che il negozio dice finito (scaduto,
   * rimborsato) resta com'e' — scade da se', come per i rinnovi — e si segna
   * `finito`, cosi' non si richiede piu'. Se il negozio non risponde si
   * riprova al giro dopo. Torna quanti ne ha aggiornati.
   */
  async aggiorna(negozi, { attesa = ATTESA_DEL_NEGOZIO, registro = null } = {}) {
    const ora = this.adesso();
    const quali = this.daAggiornare({ ora }).filter((una) =>
      negozi?.configurato?.(una.negozio.piattaforma),
    );
    let aggiornati = 0;
    for (const una of quali)
      if (await this._aggiornaUna(negozi, una, { ora, attesa, registro })) aggiornati += 1;
    if (quali.length) this.archivio.salva();
    return aggiornati;
  }

  /* Un abbonamento richiesto al negozio adesso: `true` se il negozio ha
   * risposto. Uno che il negozio dice finito si segna `finito`; se il negozio
   * non risponde in `attesa`, si riprova al giro dopo (la risposta che arriva
   * tardi vale lo stesso). */
  async _aggiornaUna(negozi, una, { ora = this.adesso(), attesa = ATTESA_DEL_NEGOZIO, registro }) {
    una.ricontrollata = ora;
    let rispose = false;
    const lavoro = negozi
      .ricontrolla({ piattaforma: una.negozio.piattaforma, ricevuta: una.negozio.ricevuta })
      .then((esito) => {
        this._dalRicontrollo(una, esito);
        rispose = true;
      })
      .catch((errore) => {
        if (errore?.errore) this._finitaDalNegozio(una, errore, ora);
        registro?.[errore?.errore ? "info" : "attenzione"]?.(
          `l'abbonamento di ${una.lic} non si e' potuto aggiornare: ${errore?.errore || errore?.message || errore}`,
        );
      });
    let timer;
    const scaduto = new Promise((ok) => {
      timer = setTimeout(ok, attesa);
      timer.unref?.();
    });
    await Promise.race([lavoro, scaduto]);
    clearTimeout(timer);
    return rispose;
  }

  /**
   * Il negozio ha avvisato che un abbonamento e' cambiato: comprato, rinnovato,
   * disdetto, rimborsato. L'avviso dice **quale** — il token di Google, la
   * transazione originale di Apple — e nient'altro conta: l'abbonamento si
   * richiede al negozio adesso, come al giro di ogni ora, e vale quello che
   * risponde lui. Anche uno che si credeva finito: chi si riabbona su Apple
   * torna con la stessa transazione originale. Torna quanti ne ha richiesti;
   * zero se non e' di nessuno (un acquisto la cui ricevuta non e' ancora
   * arrivata dall'app) o se e' stato richiesto pochi secondi fa.
   */
  async avvisoDelNegozio(
    negozi,
    { piattaforma, chiave, attesa = ATTESA_DEL_NEGOZIO, registro = null } = {},
  ) {
    const detta = String(chiave ?? "");
    if (!detta || !negozi?.configurato?.(piattaforma)) return 0;
    const ora = this.adesso();
    const quali = this.licenze.filter(
      (una) =>
        una.origine === "negozio" &&
        !una.revocata &&
        una.negozio?.piattaforma === piattaforma &&
        (piattaforma === "ios"
          ? una.negozio.ricevuta?.originale === detta
          : una.negozio.ricevuta?.token === detta) &&
        !(una.ricontrollata && ora - una.ricontrollata < DOPO_UN_AVVISO),
    );
    for (const una of quali) await this._aggiornaUna(negozi, una, { ora, attesa, registro });
    if (quali.length) this.archivio.salva();
    return quali.length;
  }

  /* ─── Gli abbonamenti, per la Gestione ──────────────────────────────── */

  /* Un abbonamento del negozio, come lo legge la schermata «Abbonamenti».
   * `pagato` e' la fine del periodo pagato, o della prova: quella che si
   * scrive. Lo stato e' uno solo: scaduto, disdetto (vale ancora ma non si
   * rinnova), in prova, attivo; il gruppo anche: paganti, prova, finiti, e
   * `nonRinnova` dice il rinnovo spento. Gli acquisti di prova hanno lo
   * stato vero come gli altri, e in piu' `sandbox`: si vedono, e non si
   * contano. */
  _rigaDellAbbonamento(una, ora) {
    const suo = una.negozio.abbonamento || {};
    const vale = this.vale(una, ora);
    const rinnovo = typeof suo.rinnovo === "boolean" ? suo.rinnovo : null;
    return {
      lic: una.lic,
      app: una.app,
      sog: una.sog,
      piattaforma: una.negozio.piattaforma,
      prodotto: una.negozio.prodotto || "",
      piano: suo.piano || "",
      prezzo: suo.prezzo ?? null,
      valuta: suo.valuta || "",
      rinnovo,
      sandbox: Boolean(suo.sandbox),
      paese: suo.paese || "",
      inizio: suo.inizio ?? una.creata ?? null,
      /* Quando e' cominciato il periodo in corso, se il negozio lo dice. */
      periodo: suo.periodo ?? null,
      pagato: una.scade,
      vale,
      stato: loStatoDellAbbonamento({ vale, rinnovo, prova: una.prova }),
      gruppo: ilGruppoDellAbbonamento({ vale, prova: una.prova }),
      nonRinnova: nonRinnova({ vale, rinnovo }),
      prova: Boolean(una.prova),
      fuInProva: Boolean(una.fuInProva),
      pagatoDopoLaProva: Boolean(una.pagatoDopoLaProva),
      finito: una.negozio.finito || null,
      aggiornata: una.negozio.aggiornata || null,
      /* Il giorno dell'ultimo pagamento, quello che conta «Incassato». */
      pagatoIl: ilGiornoDelPagamento(
        {
          sandbox: Boolean(suo.sandbox),
          prova: Boolean(una.prova),
          finito: una.negozio.finito || null,
          periodo: suo.periodo ?? null,
          piano: suo.piano || "",
          pagato: una.scade,
        },
        ora,
      ),
    };
  }

  /**
   * La schermata «Abbonamenti»: i conti di tutti, quelli di App Store e di
   * Google Play, e uno per riga. Gli acquisti di prova stanno nell'elenco e
   * fuori dai conti.
   */
  abbonamenti(ora = this.adesso()) {
    /* Prima i paganti, poi le prove, poi i finiti, e i test in fondo. Fra
     * quelli che valgono prima chi scade prima (e' li' che succede
     * qualcosa); fra i finiti prima chi e' finito da poco. */
    const ORDINE = { paganti: 0, prova: 1, finiti: 2 };
    const righe = this.licenze
      .filter((una) => una.origine === "negozio" && una.negozio)
      .map((una) => this._rigaDellAbbonamento(una, ora))
      .sort(
        (a, b) =>
          Number(a.sandbox) - Number(b.sandbox) ||
          ORDINE[a.gruppo] - ORDINE[b.gruppo] ||
          (a.vale
            ? (a.pagato ?? Infinity) - (b.pagato ?? Infinity)
            : (b.pagato ?? 0) - (a.pagato ?? 0)) ||
          (b.inizio ?? 0) - (a.inizio ?? 0),
      );
    /* I conti si fanno qui, su tutte: l'elenco puo' essere tagliato. Gli
     * acquisti di prova li mette da parte `contaGliAbbonamenti` (`test`). */
    const conti = contaGliAbbonamenti(righe, ora);
    return {
      accese: this.accese,
      conti,
      negozi: {
        ios: contaGliAbbonamenti(
          righe.filter((riga) => riga.piattaforma === "ios"),
          ora,
        ),
        android: contaGliAbbonamenti(
          righe.filter((riga) => riga.piattaforma === "android"),
          ora,
        ),
      },
      prove: conti.test,
      elenco: righe.slice(0, ABBONAMENTI_IN_ELENCO),
    };
  }

  /* ─── Il pacchetto degli installatori ───────────────────────────────── */

  /**
   * I conti dati a un installatore, nella forma che si tiene:
   * `{gdahome: {"12": 5}, gdanav: {}}`. Un numero (la forma di prima) si legge
   * come tante licenze di dodici mesi.
   */
  pacchettoDato(chi) {
    const suo = this.archivio.dati.pacchetti[chi] || {};
    return Object.fromEntries(
      APP.map((app) => {
        try {
          return [app, iContiDetti(suo[app])];
        } catch (_errore) {
          return [app, {}];
        }
      }),
    );
  }

  /**
   * Cambia il pacchetto. Una app che si nomina prende i conti detti **tutti
   * interi** (una durata che non c'e' piu' e' tolta); quella che non si
   * nomina resta com'era. Solleva 400 se il detto non va, senza toccare
   * niente.
   */
  mettiIlPacchetto(chi, detto = {}) {
    const nuovo = ilPacchettoDetto(detto);
    this.archivio.dati.pacchetti[chi] = { ...this.pacchettoDato(chi), ...nuovo };
    this.archivio.salva();
    return this.pacchetto(chi);
  }

  /** Il mucchio da cui viene una licenza o un codice di un installatore. */
  _taglioDi(uno) {
    if (uno.taglio) return String(uno.taglio);
    if (uno.mesi !== undefined) return uno.mesi === null ? "sempre" : String(uno.mesi);
    return TAGLIO_DI_PRIMA;
  }

  /** Le durate chieste dall'installatore: una, detta bene, e non «nessuna». */
  _durataChiesta(durata) {
    if (durata === undefined || durata === "") throw new NoLicenza(400, "durata-mancante");
    return unaDurata(durata);
  }

  /**
   * Quanti posti ha preso, per app e durata: licenze non tolte e codici in
   * giro. Torna `{gdahome: {"12": 2}, gdanav: {}}`.
   */
  usatePerTaglio(chi) {
    const fuori = Object.fromEntries(APP.map((app) => [app, {}]));
    const conta = (uno) => {
      if (!fuori[uno.app]) return;
      const taglio = this._taglioDi(uno);
      fuori[uno.app][taglio] = (fuori[uno.app][taglio] || 0) + 1;
    };
    for (const una of this.licenze) if (una.installatore === chi && !una.revocata) conta(una);
    for (const uno of this.codici)
      if (uno.installatore === chi && !uno.usatoDa && !uno.annullato) conta(uno);
    return fuori;
  }

  /**
   * Il pacchetto nella forma del contratto: per ogni app un elenco di mucchi,
   * dal piu' corto a «per sempre», `{gdahome: [{durata: "1", totali: 10,
   * usate: 0}, {durata: "12", totali: 5, usate: 2}], gdanav: []}`. Ci sono le
   * durate date, e anche quelle tolte dal gestore ma con licenze ancora in
   * giro (`totali: 0`): chi le ha date le vede, e sa perche'.
   */
  pacchetto(chi) {
    const dato = this.pacchettoDato(chi);
    const usate = this.usatePerTaglio(chi);
    return Object.fromEntries(
      APP.map((app) => {
        const durate = [...new Set([...Object.keys(dato[app]), ...Object.keys(usate[app])])].sort(
          inOrdine,
        );
        return [
          app,
          durate.map((durata) => ({
            durata,
            totali: dato[app][durata] || 0,
            usate: usate[app][durata] || 0,
          })),
        ];
      }),
    );
  }

  /**
   * C'e' posto in quel mucchio? Una durata che il pacchetto non ha e' un 400
   * `durata-non-nel-pacchetto` (la richiesta e' sbagliata); una che c'e' ma
   * e' finita e' un 409 `pacchetto-esaurito`. Un installatore che non ha
   * niente per quella app e' esaurito anche lui, qualunque durata chieda.
   */
  _cePosto(chi, app, taglio, quanti = 1) {
    const mucchi = this.pacchetto(chi)[app];
    if (!mucchi.some((uno) => uno.totali > 0)) throw new NoLicenza(409, "pacchetto-esaurito");
    const mucchio = mucchi.find((uno) => uno.durata === taglio);
    if (!mucchio || !mucchio.totali) throw new NoLicenza(400, "durata-non-nel-pacchetto");
    if (mucchio.usate + quanti > mucchio.totali) throw new NoLicenza(409, "pacchetto-esaurito");
  }

  /** Un installatore eliminato: il suo pacchetto se ne va, le licenze date restano. */
  dimenticaIlPacchetto(chi) {
    if (!(chi in this.archivio.dati.pacchetti)) return;
    delete this.archivio.dati.pacchetti[chi];
    this.archivio.salva();
  }

  /* ─── Gli elenchi ───────────────────────────────────────────────────── */

  _riga(una, ora = this.adesso()) {
    return {
      lic: una.lic,
      app: una.app,
      sog: una.sog,
      origine: una.origine,
      installatore: una.installatore || null,
      scade: una.scade,
      creata: una.creata,
      revocata: una.revocata || null,
      nota: una.nota || "",
      codice: una.codice || null,
      ...(una.installatore ? { taglio: this._taglioDi(una) } : {}),
      prova: Boolean(una.prova),
      vale: this.vale(una, ora),
    };
  }

  _rigaDelCodice(uno) {
    return {
      codice: uno.codice,
      app: uno.app,
      mesi: uno.mesi ?? null,
      origine: uno.origine,
      installatore: uno.installatore || null,
      ...(uno.installatore ? { taglio: this._taglioDi(uno) } : {}),
      nota: uno.nota || "",
      creato: uno.creato,
      usatoDa: uno.usatoDa || null,
      usatoIl: uno.usatoIl || null,
      lic: uno.lic || null,
      annullato: uno.annullato || null,
    };
  }

  /**
   * Le case e la loro gdahome, una riga per casa: per la vista «per casa»
   * della Gestione (`telefoni-per-casa.js`).
   *
   * Ci sono le case che hanno chiesto le licenze almeno una volta (i
   * soggetti `casa_…`) e quelle che una licenza ce l'hanno o l'hanno avuta.
   * Di ognuna: quando ha chiesto i gettoni l'ultima volta (`chiesto`, scritto
   * al piu' una volta l'ora) e da quando la si conosce (`da`); la licenza che
   * vale adesso, quella che dura di piu' — la stessa che finisce nel gettone
   * (`perIlSoggetto`) — con da dove viene; e quante ne ha avute che non
   * valgono piu' (`finite`). Le righe «spostata» non sono licenze e non si
   * contano. Niente segreti: l'impronta resta qui.
   */
  perLeCase(ora = this.adesso()) {
    const righe = new Map();
    const fini = new Map();
    const di = (sog) => {
      if (!righe.has(sog))
        righe.set(sog, { casa: sog, chiesto: null, da: null, gdahome: null, finite: 0 });
      return righe.get(sog);
    };
    for (const [sog, suo] of Object.entries(this.archivio.dati.soggetti || {})) {
      if (!CASA.test(sog)) continue;
      const riga = di(sog);
      riga.chiesto = Number(suo?.visto) || null;
      riga.da = Number(suo?.da) || null;
    }
    for (const una of this.licenze) {
      if (una.app !== "gdahome" || !CASA.test(String(una.sog)) || una.origine === "spostata")
        continue;
      const riga = di(una.sog);
      if (!this.vale(una, ora)) {
        riga.finite += 1;
        continue;
      }
      const fine = this.fineDi(una) ?? Infinity;
      if (riga.gdahome && fini.get(una.sog) >= fine) continue;
      fini.set(una.sog, fine);
      riga.gdahome = {
        lic: una.lic,
        origine: una.origine,
        prova: Boolean(una.prova),
        sandbox: Boolean(una.negozio?.abbonamento?.sandbox),
        codice: Boolean(una.codice),
        installatore: una.installatore || null,
        piattaforma: una.negozio?.piattaforma || null,
        scade: una.scade,
      };
    }
    return [...righe.values()];
  }

  /** Tutto, per il gestore: le piu' nuove prima. */
  elenco() {
    const ora = this.adesso();
    return {
      accese: this.accese,
      licenze: this.licenze.map((una) => this._riga(una, ora)).sort((a, b) => b.creata - a.creata),
      codici: this.codici
        .map((uno) => this._rigaDelCodice(uno))
        .sort((a, b) => b.creato - a.creato),
    };
  }

  /** Quello di un installatore: il pacchetto, le licenze che ha dato, i suoi codici. */
  elencoDi(chi) {
    const ora = this.adesso();
    return {
      accese: this.accese,
      pacchetto: this.pacchetto(chi),
      licenze: this.licenze
        .filter((una) => una.installatore === chi && !una.revocata)
        .map((una) => this._riga(una, ora))
        .sort((a, b) => b.creata - a.creata),
      codici: this.codici
        .filter((uno) => uno.installatore === chi && !uno.usatoDa && !uno.annullato)
        .map((uno) => this._rigaDelCodice(uno))
        .sort((a, b) => b.creato - a.creato),
    };
  }
}
