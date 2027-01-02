/* Le ricevute: quello che chi tiene il quadro ha fatto pagare a un
 * installatore, e per che cosa.
 *
 * A un installatore si fanno pagare tre cose: le **utenze agganciate** (le
 * case che segue), le **licenze Premium assegnate** ai suoi clienti, e le
 * **ore di sviluppo**. Una ricevuta e' un elenco di righe cosi' — piu' una
 * riga libera, per quello che non sta nelle tre — con un numero, un giorno,
 * e se e' stata pagata.
 *
 * ─── Cosa c'e' qui dentro, e cosa no ─────────────────────────────────────
 *
 * I soldi sono **centesimi interi**: 12,50 € e' 1250. Con i decimali, tre
 * righe da 0,10 fanno 0,30000000000000004 e una ricevuta non puo' dirlo.
 *
 * I giorni sono **giorni** («2026-10-03»), non istanti: una ricevuta del 3
 * ottobre e' del 3 ottobre dovunque la si legga, e con un istante bastava
 * aprirla da un altro fuso per vederla del 2.
 *
 * Ogni ricevuta porta con se' **a chi** e' intestata e **chi** la emette,
 * com'erano quel giorno. Se poi uno dei due cambia indirizzo, quelle gia'
 * fatte restano com'erano: sono carte gia' consegnate.
 *
 * Da una ricevuta la gestione **genera la carta**: prestatore, committente,
 * descrizione, compenso lordo, ritenuta d'acconto, netto a pagare, le
 * dichiarazioni e come si paga. Le scritte di serie sono qui sotto
 * (`DI_SERIE`); i dati di chi emette **non stanno nel codice**: li scrive
 * lui nella gestione, e restano nella cartella dei dati del suo quadro.
 *
 * E **restano anche se l'installatore viene eliminato**. Tutto il resto di
 * lui se ne va, queste no: sono i conti di chi tiene il quadro, non roba
 * sua, e un numero che sparisce dalla fila e' un buco che poi qualcuno
 * deve spiegare.
 *
 * Chi le vede: solo la gestione. Al cruscotto dell'installatore non arriva
 * niente di questo file.
 */

import { randomBytes } from "node:crypto";
import { join } from "node:path";

import { Archivio } from "./archivio.js";

/** La matricola di una ricevuta, come se la fabbrica questo file. */
export const RICEVUTA_VALIDA = /^ric_[0-9a-f]{16}$/;

/** Le cose che si fanno pagare. L'ordine e' quello in cui si leggono. */
export const COSE = ["utenze", "licenze", "ore", "altro"];

/** Quante righe al massimo: una ricevuta, non un inventario. */
export const RIGHE_AL_MASSIMO = 20;

const GIORNO_VALIDO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Un no detto bene: lo stato da rispondere, e una parola che la pagina sa leggere. */
export class NoRicevuta extends Error {
  constructor(stato, errore) {
    super(errore);
    this.stato = stato;
    this.errore = errore;
  }
}

/* Una riga di testo: senza a capo, senza spazi doppi, e non piu' lunga di tanto. */
const unaRiga = (detto, lunga) =>
  String(detto ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, lunga);

/* Piu' righe: gli a capo restano (un indirizzo ne ha), il resto si pulisce. */
const piuRighe = (detto, lunghe, quante = 6) =>
  String(detto ?? "")
    .split(/\r?\n/)
    .map((riga) => riga.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, quante)
    .join("\n")
    .slice(0, lunghe);

/** Un giorno detto bene («2026-10-03»), o `null`. Il 31 febbraio non passa. */
export function unGiorno(detto, dal = 2000) {
  const trovato = GIORNO_VALIDO.exec(String(detto ?? ""));
  if (!trovato) return null;
  const [anno, mese, giorno] = trovato.slice(1).map(Number);
  const vero = new Date(Date.UTC(anno, mese - 1, giorno));
  if (
    anno < dal ||
    anno > 2999 ||
    vero.getUTCFullYear() !== anno ||
    vero.getUTCMonth() !== mese - 1 ||
    vero.getUTCDate() !== giorno
  )
    return null;
  return trovato[0];
}

/** Oggi, come giorno, per chi sta in Italia: e' li' che si fanno queste carte. */
export function oggi(adesso = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(adesso));
}

/* Le righe dette, pulite. Una riga con zero nella quantita' si butta: zero
 * vuol dire «niente da far pagare». Una storta e' un 400, non una riga a zero
 * messa di nascosto — e storto e' anche quello che non e' un numero: `null`
 * e' come arriva un `NaN` passato da JSON, e `Number(null)` fa zero. */
function leVoci(dette) {
  if (!Array.isArray(dette)) throw new NoRicevuta(400, "righe-mancanti");
  if (dette.length > RIGHE_AL_MASSIMO) throw new NoRicevuta(400, "troppe-righe");
  const fuori = [];
  for (const detta of dette) {
    const cosa = COSE.includes(detta?.cosa) ? detta.cosa : null;
    if (!cosa) throw new NoRicevuta(400, "riga-sconosciuta");
    const quanti =
      typeof detta.quanti === "number" ? Math.round(detta.quanti * 100) / 100 : Number.NaN;
    const prezzo = typeof detta.prezzo === "number" ? detta.prezzo : Number.NaN;
    if (!Number.isFinite(quanti) || quanti < 0 || quanti > 99999)
      throw new NoRicevuta(400, "quantita-storta");
    if (!Number.isInteger(prezzo) || prezzo < 0 || prezzo > 99999999)
      throw new NoRicevuta(400, "prezzo-storto");
    const descrizione = unaRiga(detta.descrizione, 160);
    if (!quanti) continue;
    fuori.push({ cosa, descrizione, quanti, prezzo });
  }
  if (!fuori.length) throw new NoRicevuta(400, "righe-mancanti");
  return fuori;
}

/** Com'e' fatta la matricola di una casa. */
const CASA = /^casa_[0-9a-f]{32}$/;

/** Quante case, al massimo, in una ricevuta. */
export const CASE_AL_MASSIMO = 200;

/* «Mi devi mettere una spunta vicino alle case agganciate per indicare quali
 * sono state fatturate e con quale ricevuta, idem per le utenze premium.»
 *
 * Una ricevuta ricorda **quali** case fattura — come utenze, e come licenze
 * Premium — oltre a quante. Di ognuna tiene la matricola e il nome che aveva
 * quel giorno: una casa che poi cambia nome, o che se ne va, sulla ricevuta
 * resta quella che era. Una matricola detta due volte conta una. */
function leCase(dette) {
  if (dette === undefined || dette === null) return [];
  if (!Array.isArray(dette) || dette.length > CASE_AL_MASSIMO)
    throw new NoRicevuta(400, "case-storte");
  const fuori = new Map();
  for (const detta of dette) {
    const casa = String(detta?.casa ?? "");
    if (!CASA.test(casa)) throw new NoRicevuta(400, "case-storte");
    if (!fuori.has(casa)) fuori.set(casa, { casa, nome: unaRiga(detta?.nome, 80) });
  }
  return [...fuori.values()];
}

/** Quanto vale una riga, in centesimi. */
export const lImporto = (voce) =>
  Math.round((Number(voce?.quanti) || 0) * (Number(voce?.prezzo) || 0));

/** Quanto si trattiene di serie, in percento: la ritenuta d'acconto. */
export const RITENUTA_DI_SERIE = 20;

/** Sopra questo lordo, in centesimi, sulla carta ci va la riga del bollo. */
export const SOGLIA_DEL_BOLLO = 7747;

/* Le scritte di serie della carta. Sono quelle di una ricevuta per
 * prestazione occasionale, e ognuna si cambia dalla gestione: chi emette in
 * un altro modo le riscrive, e la carta dice quello che ha scritto lui. */
export const DI_SERIE = Object.freeze({
  insegna: "GDA Home",
  titolo: "RICEVUTA PER PRESTAZIONE OCCASIONALE",
  dichiarazioni: [
    "la prestazione è stata svolta in modo del tutto occasionale, senza vincolo di subordinazione né coordinamento, ai sensi dell’art. 2222 c.c.;",
    "l’operazione è esclusa dal campo di applicazione IVA ai sensi dell’art. 5 del D.P.R. 633/1972, per mancanza del requisito di abitualità;",
    "il compenso costituisce reddito diverso ai sensi dell’art. 67, comma 1, lett. l) del TUIR (D.P.R. 917/1986);",
    "nell’anno solare in corso i compensi percepiti per prestazioni occasionali non superano € 5.000,00.",
  ].join("\n"),
  bollo:
    "Imposta di bollo da € 2,00 assolta sull’originale (obbligatoria per importi superiori a € 77,47).",
});

/* Una percentuale detta bene, con due decimali al massimo; se no quella di serie. */
function unaPercentuale(detta, senza = RITENUTA_DI_SERIE) {
  if (detta === undefined || detta === null || detta === "") return senza;
  const numero = Math.round(Number(detta) * 100) / 100;
  if (!Number.isFinite(numero) || numero < 0 || numero > 100)
    throw new NoRicevuta(400, "ritenuta-storta");
  return numero;
}

/* Una scritta della carta: quella detta, o quella di serie se non e' mai
 * stata detta. Vuota **si puo'**: e' il modo di togliere una riga dalla carta. */
const oDiSerie = (detta, diSerie, pulisci) => (detta === undefined ? diSerie : pulisci(detta));

/** Il committente: a chi e' intestata, come va scritto sulla carta. */
function unIntestatario(detto) {
  return {
    nome: unaRiga(detto?.nome, 120),
    indirizzo: unaRiga(detto?.indirizzo, 200),
    codiceFiscale: unaRiga(detto?.codiceFiscale, 32),
    partitaIva: unaRiga(detto?.partitaIva, 32),
  };
}

/** Il prestatore: chi la emette, con le scritte della sua carta. */
function unEmittente(detto) {
  return {
    insegna: oDiSerie(detto?.insegna, DI_SERIE.insegna, (testo) => unaRiga(testo, 60)),
    titolo: oDiSerie(detto?.titolo, DI_SERIE.titolo, (testo) => unaRiga(testo, 120)),
    nome: unaRiga(detto?.nome, 120),
    natoA: unaRiga(detto?.natoA, 80),
    natoIl: unGiorno(detto?.natoIl, 1900) || "",
    residenza: unaRiga(detto?.residenza, 200),
    codiceFiscale: unaRiga(detto?.codiceFiscale, 32),
    partitaIva: unaRiga(detto?.partitaIva, 32),
    luogo: unaRiga(detto?.luogo, 80),
    ritenuta: unaPercentuale(detto?.ritenuta),
    dichiarazioni: oDiSerie(detto?.dichiarazioni, DI_SERIE.dichiarazioni, (testo) =>
      piuRighe(testo, 1500, 8),
    ),
    bollo: oDiSerie(detto?.bollo, DI_SERIE.bollo, (testo) => unaRiga(testo, 300)),
    pagamento: piuRighe(detto?.pagamento, 400, 5),
  };
}

export class Ricevute {
  constructor({ cartella = "./dati", adesso = () => Date.now() } = {}) {
    this.adesso = adesso;
    /* Solo il processo le legge: dentro ci sono partite IVA e conti. */
    this.archivio = new Archivio(
      join(cartella, "ricevute.json"),
      { ricevute: [], emittente: {}, clienti: {} },
      { modo: 0o600 },
    );
  }

  get lista() {
    return this.archivio.dati.ricevute;
  }

  quella(id) {
    return this.lista.find((una) => una.id === id) ?? null;
  }

  /** Chi emette le ricevute: i dati di chi tiene il quadro. */
  get emittente() {
    return unEmittente(this.archivio.dati.emittente);
  }

  mettiLEmittente(detto) {
    this.archivio.dati.emittente = unEmittente(detto);
    this.archivio.salva();
    return this.emittente;
  }

  /** I dati per le ricevute di un installatore, o quelli vuoti. */
  cliente(chi) {
    return unIntestatario(this.archivio.dati.clienti[chi]);
  }

  mettiIlCliente(chi, detto) {
    this.archivio.dati.clienti[chi] = unIntestatario(detto);
    this.archivio.salva();
    return this.cliente(chi);
  }

  /**
   * Il numero che viene dopo, per quell'anno: 4 se l'ultimo era il 3.
   *
   * Ogni anno riparte da 1, come sulla carta («N. 1 del 23/09/2026»). E si
   * guarda il numero piu' alto, non quante sono: con una ricevuta tolta dal
   * mezzo, contarle darebbe due volte lo stesso numero.
   */
  prossimo(anno = oggi(this.adesso()).slice(0, 4)) {
    let ultimo = 0;
    for (const una of this.lista) {
      if (una.del.slice(0, 4) !== String(anno)) continue;
      const trovato = /^\d+/.exec(una.numero);
      if (trovato) ultimo = Math.max(ultimo, Number(trovato[0]));
    }
    return String(ultimo + 1);
  }

  /* Quello che si puo' dire di una ricevuta, pulito. `gia` e' quella che si
   * sta cambiando, e allora cio' che non viene detto resta com'era. */
  _detta(detto, gia = null) {
    const del =
      detto?.del === undefined && gia ? gia.del : unGiorno(detto?.del ?? oggi(this.adesso()));
    if (!del) throw new NoRicevuta(400, "giorno-storto");
    const anno = del.slice(0, 4);
    const numero =
      detto?.numero === undefined && gia
        ? gia.numero
        : unaRiga(detto?.numero, 24) || this.prossimo(anno);
    /* Lo stesso numero due volte nello stesso anno non si puo': sono due
     * carte diverse che dicono di essere la stessa. */
    if (
      this.lista.some(
        (altra) => altra !== gia && altra.numero === numero && altra.del.slice(0, 4) === anno,
      )
    )
      throw new NoRicevuta(409, "numero-gia-usato");
    let pagataIl = gia ? gia.pagataIl : null;
    if (detto?.pagataIl !== undefined) {
      pagataIl = detto.pagataIl === null || detto.pagataIl === "" ? null : unGiorno(detto.pagataIl);
      if (detto.pagataIl && !pagataIl) throw new NoRicevuta(400, "giorno-storto");
    }
    return {
      numero,
      del,
      voci: detto?.voci === undefined && gia ? gia.voci : leVoci(detto?.voci),
      descrizione:
        detto?.descrizione === undefined && gia
          ? gia.descrizione
          : piuRighe(detto?.descrizione, 2000, 20),
      ritenuta:
        detto?.ritenuta === undefined && gia
          ? gia.ritenuta
          : unaPercentuale(detto?.ritenuta, this.emittente.ritenuta),
      nota: detto?.nota === undefined && gia ? gia.nota : piuRighe(detto?.nota, 500, 6),
      case: detto?.case === undefined && gia ? gia.case || [] : leCase(detto?.case),
      premium: detto?.premium === undefined && gia ? gia.premium || [] : leCase(detto?.premium),
      pagataIl,
    };
  }

  /* A chi va intestata oggi: i suoi dati, e se non ha detto una ragione
   * sociale il nome con cui sta nel quadro. */
  _intestata(chi, nome) {
    const cliente = this.cliente(chi);
    return { ...cliente, nome: cliente.nome || unaRiga(nome, 120) };
  }

  /** Una ricevuta nuova per quell'installatore, intestata com'e' lui oggi. */
  fai(chi, detto, { nome = "" } = {}) {
    /* Senza il nome di chi la emette non e' una ricevuta: e' un foglio con
     * dei numeri. Si dice prima, non dopo averle dato un numero. */
    if (!this.emittente.nome) throw new NoRicevuta(409, "mancano-i-tuoi-dati");
    const una = {
      id: `ric_${randomBytes(8).toString("hex")}`,
      di: chi,
      ...this._detta(detto),
      a: this._intestata(chi, nome),
      da: this.emittente,
      fattaIl: this.adesso(),
    };
    this.lista.push(una);
    this.archivio.salva();
    return this.vestita(una);
  }

  /**
   * Si corregge una ricevuta: quello che non viene detto resta com'era.
   *
   * Rifatte le righe, la carta **si rifa'** con i dati di oggi — di chi la
   * emette, e dell'installatore se c'e' ancora (`nome`). Segnarla pagata
   * invece non tocca una virgola di quello che c'e' scritto sopra.
   */
  cambia(id, detto, { nome = null } = {}) {
    const una = this.quella(id);
    if (!una) throw new NoRicevuta(404, "questa ricevuta non c'e'");
    Object.assign(una, this._detta(detto, una));
    if (detto?.voci !== undefined) {
      una.da = this.emittente;
      if (nome !== null) una.a = this._intestata(una.di, nome);
    }
    this.archivio.salva();
    return this.vestita(una);
  }

  togli(id) {
    const dove = this.lista.findIndex((una) => una.id === id);
    if (dove < 0) return false;
    this.lista.splice(dove, 1);
    this.archivio.salva();
    return true;
  }

  /**
   * Un installatore eliminato: i suoi dati per le ricevute se ne vanno, le
   * ricevute **no** — ognuna ha gia' scritto a chi era intestata.
   */
  dimentica(chi) {
    if (!(chi in this.archivio.dati.clienti)) return;
    delete this.archivio.dati.clienti[chi];
    this.archivio.salva();
  }

  /**
   * Una ricevuta come la legge la pagina: con i conti gia' fatti.
   *
   * `lordo` e' la somma delle righe, `trattenuta` la ritenuta d'acconto su
   * quel lordo, `netto` quello che l'installatore paga davvero. Tutto in
   * centesimi, e arrotondato **una volta sola**, qui.
   */
  vestita(una) {
    const voci = una.voci.map((voce) => ({ ...voce, importo: lImporto(voce) }));
    const lordo = voci.reduce((somma, voce) => somma + voce.importo, 0);
    const ritenuta = Number(una.ritenuta) || 0;
    const trattenuta = Math.round((lordo * ritenuta) / 100);
    return {
      id: una.id,
      di: una.di,
      numero: una.numero,
      del: una.del,
      voci,
      descrizione: una.descrizione || "",
      lordo,
      ritenuta,
      trattenuta,
      netto: lordo - trattenuta,
      bollo: lordo > SOGLIA_DEL_BOLLO,
      nota: una.nota || "",
      case: una.case || [],
      premium: una.premium || [],
      pagataIl: una.pagataIl,
      a: unIntestatario(una.a),
      da: unEmittente(una.da ?? this.archivio.dati.emittente),
      fattaIl: una.fattaIl,
    };
  }

  /** Tutto quello che serve alla gestione, in una risposta: dalla piu' recente. */
  quadro() {
    return {
      ricevute: this.lista
        .map((una) => this.vestita(una))
        .sort(
          (a, b) =>
            b.del.localeCompare(a.del) ||
            (Number.parseInt(b.numero, 10) || 0) - (Number.parseInt(a.numero, 10) || 0) ||
            b.fattaIl - a.fattaIl,
        ),
      emittente: this.emittente,
      clienti: Object.fromEntries(
        Object.keys(this.archivio.dati.clienti).map((chi) => [chi, this.cliente(chi)]),
      ),
      prossimo: this.prossimo(),
    };
  }
}
