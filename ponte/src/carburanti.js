/* I prezzi dei distributori vicino a casa (#621).
 *
 * Dal campo: «Vorrei avere una panoramica dei prezzi dei distributori nelle
 * mie zone».
 *
 * In Italia i prezzi li pubblica il Ministero: i gestori glieli comunicano a
 * ogni cambio, e ogni mattina escono due elenchi di tutta Italia, uguali per
 * tutti —
 *
 *   https://www.mimit.gov.it/images/exportCSV/anagrafica_impianti_attivi.csv
 *   https://www.mimit.gov.it/images/exportCSV/prezzo_alle_8.csv
 *
 * — uno con gli impianti (dove sono, di che marca) e uno con i prezzi. La
 * casa li scarica al piu' due volte al giorno, e solo se qualcuno ha acceso i
 * distributori nella plancia: chi non li usa non scarica niente. Li tiene in
 * `/data`, che sopravvive agli aggiornamenti dell'add-on.
 *
 * Si scarica tutta l'Italia e si cerca in casa, come per le colonnine
 * (`colonnine.js`): a nessuno si dice dove sta la casa. Il Ministero ha anche
 * una ricerca «intorno a un punto», ed e' proprio quella che qui non si usa.
 *
 * Gli elenchi sono grandi (otto megabyte in due) e servono di rado: non si
 * tengono in memoria. A ogni domanda nuova si rileggono dal disco una riga
 * alla volta, tenendo solo gli impianti dentro il raggio, e la risposta si
 * ricorda fino al prossimo scarico.
 *
 * IL FORMATO, com'e' oggi (e com'era: il separatore e' stato `;`, ora e' `|`,
 * e qui si legge dall'intestazione):
 *
 *   Estrazione del 2026-12-27
 *   idImpianto|Gestore|Bandiera|Tipo Impianto|Nome Impianto|Indirizzo|Comune|Provincia|Latitudine|Longitudine
 *   1234|ROSSI SRL|Pompe Bianche|Stradale|ROSSI|VIA ROMA 1|PAESE|XX|41.9|12.5
 *
 *   Estrazione del 2026-12-27
 *   idImpianto|descCarburante|prezzo|isSelf|dtComu
 *   1234|Benzina|1.799|1|24/12/2026 19:30:10
 *
 * Un indirizzo puo' contenere il separatore: le coordinate si prendono dal
 * fondo della riga, non dalla nona colonna.
 *
 * LA FONTE. I dati sono del Ministero delle Imprese e del Made in Italy
 * (IODL 2.0) e vanno citati dove si vedono: la pagina lo fa con
 * `FONTE_DEI_PREZZI`.
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const INDIRIZZO_DEGLI_IMPIANTI =
  "https://www.mimit.gov.it/images/exportCSV/anagrafica_impianti_attivi.csv";
export const INDIRIZZO_DEI_PREZZI = "https://www.mimit.gov.it/images/exportCSV/prezzo_alle_8.csv";

export const FONTE_DEI_PREZZI = Object.freeze({
  nome: "Ministero delle Imprese e del Made in Italy",
  licenza: "IODL 2.0",
  indirizzo:
    "https://www.mimit.gov.it/it/open-data/elenco-dataset/carburanti-prezzi-praticati-e-anagrafica-degli-impianti",
});

const MINUTO = 60_000;
const ORA = 60 * MINUTO;
const GIORNO = 24 * ORA;

/* Ogni quanto si riscarica, e dopo quanto si riprova se non e' andata. Il
 * Ministero pubblica una volta al giorno: due scarichi bastano a non perdere
 * l'elenco del mattino, a qualunque ora lo si chieda. */
export const OGNI_QUANTO = 12 * ORA;
export const RIPROVA_DOPO = ORA;

/* Quanto puo' pesare un elenco: quelli veri sono quattro megabyte. */
export const PESO_MASSIMO = 40 * 1024 * 1024;

/* Quanto lontano si cerca, quanti posti alla volta, quanti impianti si dicono
 * per ogni posto. */
export const RAGGIO_MASSIMO_KM = 30;
export const RAGGIO_DI_SERIE_KM = 5;
export const PUNTI_AL_PIU = 6;
export const IMPIANTI_AL_PIU = 60;

/* Un prezzo comunicato da piu' di un mese non e' un prezzo: e' un impianto
 * che ha smesso di comunicare. */
export const PREZZO_VECCHIO = 30 * GIORNO;

/* Quante risposte si ricordano fra uno scarico e l'altro. */
const RISPOSTE_AL_PIU = 24;

const FILE_DEGLI_IMPIANTI = "impianti.csv";
const FILE_DEI_PREZZI = "prezzi.csv";
const FILE_DEL_SEGNO = "segno.json";

export const CARBURANTI = Object.freeze(["benzina", "gasolio", "gpl", "metano"]);

const numero = (valore) => {
  const n = typeof valore === "number" ? valore : Number(String(valore ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

const pulito = (valore, massimo = 120) =>
  String(valore ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, massimo);

/** «VIA ROMA 1» → «Via Roma 1»; quello che e' gia' scritto bene resta. */
export function leggibile(testo) {
  const t = pulito(testo);
  if (!t || (t !== t.toUpperCase() && t !== t.toLowerCase())) return t;
  return t.toLowerCase().replace(/(^|[\s\-/('.])([a-zà-ÿ])/g, (_tutto, prima, lettera) => {
    return `${prima}${lettera.toUpperCase()}`;
  });
}

/* ── leggere gli elenchi ─────────────────────────────────────────────────── */

/**
 * Di che carburante parla una riga dei prezzi: `{ tipo, speciale }`, o `null`
 * se non e' uno dei quattro che si mostrano. `speciale` e' la versione piu'
 * cara dello stesso carburante («Blue Diesel», «Benzina 100 ottani»): si
 * tiene, ma non e' il prezzo con cui si confrontano due distributori.
 *
 * L'HVO e il GNL restano fuori: il primo non e' gasolio, il secondo e' per i
 * camion.
 */
export function carburanteDi(descrizione) {
  const nome = pulito(descrizione, 60).toLowerCase();
  if (!nome) return null;
  if (/hvo/.test(nome)) return null;
  if (nome === "gpl") return { tipo: "gpl", speciale: false };
  if (nome === "gnl" || nome === "lng") return null;
  if (/metano|gnc/.test(nome)) return { tipo: "metano", speciale: false };
  if (/gasolio|diesel/.test(nome)) return { tipo: "gasolio", speciale: nome !== "gasolio" };
  if (/benzina|super|verde|ottani|perform|v-power|f-?101/.test(nome))
    return { tipo: "benzina", speciale: nome !== "benzina" };
  return null;
}

/** «24/12/2026 19:30:10» → millisecondi (l'ora e' quella d'Italia), o `null`. */
export function quandoComunicato(testo) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(
    pulito(testo, 24),
  );
  if (!m) return null;
  const [, giorno, mese, anno, ore = "00", minuti = "00", secondi = "00"] = m;
  /* Un'ora d'errore fra estate e inverno non cambia niente: qui si contano
   * i giorni. */
  const ms = Date.UTC(+anno, +mese - 1, +giorno, +ore - 1, +minuti, +secondi);
  return Number.isFinite(ms) ? ms : null;
}

/* L'intestazione di un elenco: la data dell'estrazione, il separatore e da
 * dove partono le righe. */
function testa(testo) {
  const primaRiga = testo.indexOf("\n");
  if (primaRiga < 0) return null;
  const prima = testo.slice(0, primaRiga).trim();
  const secondaRiga = testo.indexOf("\n", primaRiga + 1);
  if (secondaRiga < 0) return null;
  const intestazione = testo.slice(primaRiga + 1, secondaRiga).trim();
  if (!/^idImpianto/i.test(intestazione)) return null;
  const separatore = intestazione.includes("|") ? "|" : ";";
  const estratto = /(\d{4}-\d{2}-\d{2})/.exec(prima)?.[1] ?? "";
  return {
    estratto,
    separatore,
    colonne: intestazione.split(separatore).length,
    da: secondaRiga + 1,
  };
}

/* Le righe di un elenco, una alla volta, senza farne un vettore. */
function* righe(testo, da) {
  let inizio = da;
  while (inizio < testo.length) {
    let fine = testo.indexOf("\n", inizio);
    if (fine < 0) fine = testo.length;
    const riga =
      testo.charCodeAt(fine - 1) === 13 ? testo.slice(inizio, fine - 1) : testo.slice(inizio, fine);
    inizio = fine + 1;
    if (riga) yield riga;
  }
}

const RAGGIO_TERRA_KM = 6371;
const inRadianti = (gradi) => (gradi * Math.PI) / 180;

export function distanzaKm(a, b) {
  const dLat = inRadianti(b.lat - a.lat);
  const dLon = inRadianti(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(inRadianti(a.lat)) * Math.cos(inRadianti(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * RAGGIO_TERRA_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** I punti chiesti, ripuliti: al piu' sei, con coordinate vere. */
export function puntiPuliti(punti) {
  const buoni = [];
  for (const punto of Array.isArray(punti) ? punti : []) {
    const lat = numero(punto?.lat);
    const lon = numero(punto?.lon);
    if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    if (lat === 0 && lon === 0) continue;
    buoni.push({ lat, lon });
    if (buoni.length >= PUNTI_AL_PIU) break;
  }
  return buoni;
}

export function raggioPulito(km) {
  const n = numero(km);
  if (n === null || n <= 0) return RAGGIO_DI_SERIE_KM;
  return Math.min(RAGGIO_MASSIMO_KM, Math.max(1, n));
}

/**
 * Gli impianti entro `km` da uno dei `punti`: `{ estratto, impianti }`, dove
 * `impianti` e' una mappa per numero d'impianto, o `null` se l'elenco non e'
 * quello che deve essere. Ogni impianto dice quanto dista dal punto piu'
 * vicino (`km`) e quale punto e' (`punto`, il suo posto nell'elenco).
 */
export function impiantiVicini(testo, punti, km) {
  const capo = typeof testo === "string" ? testa(testo) : null;
  if (!capo || capo.colonne < 10) return null;
  const impianti = new Map();
  /* Un riquadro intorno a ogni punto, per non fare il conto della distanza
   * su ventimila righe. */
  const riquadri = punti.map((p) => {
    const dLat = km / 110.574;
    const dLon = km / (111.32 * Math.max(0.2, Math.cos(inRadianti(p.lat))));
    return { p, latDa: p.lat - dLat, latA: p.lat + dLat, lonDa: p.lon - dLon, lonA: p.lon + dLon };
  });
  let lette = 0;
  for (const riga of righe(testo, capo.da)) {
    const campi = riga.split(capo.separatore);
    const quanti = campi.length;
    if (quanti < 10) continue;
    lette += 1;
    const lat = numero(campi[quanti - 2]);
    const lon = numero(campi[quanti - 1]);
    if (lat === null || lon === null || (lat === 0 && lon === 0)) continue;
    let vicino = -1;
    let quanto = Infinity;
    for (let i = 0; i < riquadri.length; i += 1) {
      const r = riquadri[i];
      if (lat < r.latDa || lat > r.latA || lon < r.lonDa || lon > r.lonA) continue;
      const d = distanzaKm(r.p, { lat, lon });
      if (d <= km && d < quanto) {
        quanto = d;
        vicino = i;
      }
    }
    if (vicino < 0) continue;
    const id = pulito(campi[0], 16);
    if (!/^\d+$/.test(id)) continue;
    const marca = pulito(campi[2], 40);
    const senzaMarca = !marca || /^pompe?\s*bianc/i.test(marca);
    const nome = leggibile(campi[4]);
    impianti.set(id, {
      id,
      nome: senzaMarca ? nome || "Distributore" : marca,
      marca: senzaMarca ? "" : marca,
      indirizzo: leggibile(campi.slice(5, quanti - 4).join(" ")),
      comune: leggibile(campi[quanti - 4]),
      provincia: pulito(campi[quanti - 3], 4).toUpperCase(),
      autostrada: /autostrad/i.test(campi[3]),
      lat,
      lon,
      km: Math.round(quanto * 10) / 10,
      punto: vicino,
      prezzi: [],
    });
  }
  if (!lette) return null;
  return { estratto: capo.estratto, impianti };
}

/**
 * Mette i prezzi sugli impianti gia' trovati. Rende `{ estratto, quanti }`, o
 * `null` se l'elenco non e' buono. Di ogni carburante resta, per impianto, il
 * prezzo piu' basso del self e quello del servito, normale e speciale.
 */
export function mettiIPrezzi(testo, impianti, { adesso = Date.now() } = {}) {
  const capo = typeof testo === "string" ? testa(testo) : null;
  if (!capo || capo.colonne < 5) return null;
  let quanti = 0;
  let lette = 0;
  for (const riga of righe(testo, capo.da)) {
    const taglio = riga.indexOf(capo.separatore);
    if (taglio <= 0) continue;
    lette += 1;
    const impianto = impianti.get(riga.slice(0, taglio));
    if (!impianto) continue;
    const campi = riga.split(capo.separatore);
    if (campi.length < 5) continue;
    const cosa = carburanteDi(campi[1]);
    const euro = numero(campi[2]);
    /* Prezzi assurdi (zero, o un refuso da 17 euro) non si mostrano. */
    if (!cosa || euro === null || euro < 0.3 || euro > 5) continue;
    const quando = quandoComunicato(campi[4]);
    if (quando !== null && adesso - quando > PREZZO_VECCHIO) continue;
    const self = campi[3].trim() === "1";
    const gia = impianto.prezzi.find(
      (p) => p.carburante === cosa.tipo && p.self === self && p.speciale === cosa.speciale,
    );
    if (gia) {
      if (euro >= gia.euro) continue;
      Object.assign(gia, { euro, nome: pulito(campi[1], 40), quando });
      continue;
    }
    impianto.prezzi.push({
      carburante: cosa.tipo,
      nome: pulito(campi[1], 40),
      euro,
      self,
      speciale: cosa.speciale,
      quando,
    });
    quanti += 1;
  }
  if (!lette) return null;
  return { estratto: capo.estratto, quanti };
}

/**
 * Dai due elenchi alla risposta: gli impianti con almeno un prezzo, dal piu'
 * vicino, al piu' `IMPIANTI_AL_PIU` per posto. `null` se un elenco non e' buono.
 */
export function distributoriVicini(
  elencoImpianti,
  elencoPrezzi,
  punti,
  km,
  { adesso = Date.now() } = {},
) {
  const trovati = impiantiVicini(elencoImpianti, punti, km);
  if (!trovati) return null;
  const prezzi = mettiIPrezzi(elencoPrezzi, trovati.impianti, { adesso });
  if (!prezzi) return null;
  /* Dal piu' vicino, e non piu' di tanti per posto: una citta' piena di
   * distributori non toglie il posto a quelli dell'altra zona. */
  const perPosto = new Map();
  const distributori = [...trovati.impianti.values()]
    .filter((impianto) => impianto.prezzi.length)
    .sort((a, b) => a.km - b.km || a.id.localeCompare(b.id))
    .filter((impianto) => {
      const gia = perPosto.get(impianto.punto) ?? 0;
      perPosto.set(impianto.punto, gia + 1);
      return gia < IMPIANTI_AL_PIU;
    });
  return { estratto: prezzi.estratto || trovati.estratto, distributori };
}

/* ── scaricare ───────────────────────────────────────────────────────────── */

async function leggiAlPiu(risposta, tetto) {
  const lettore = risposta.body?.getReader?.();
  if (!lettore) {
    const tutto = Buffer.from(await risposta.arrayBuffer());
    return tutto.length > tetto ? null : tutto;
  }
  const pezzi = [];
  let letti = 0;
  for (;;) {
    const { done, value } = await lettore.read();
    if (done) break;
    letti += value.length;
    if (letti > tetto) {
      await lettore.cancel().catch(() => {});
      return null;
    }
    pezzi.push(value);
  }
  return Buffer.concat(pezzi);
}

export class Carburanti {
  constructor({
    cartella = "",
    scarica = (indirizzo, opzioni) => fetch(indirizzo, opzioni),
    adesso = () => Date.now(),
    registro = null,
  } = {}) {
    this.cartella = cartella;
    this.scarica = scarica;
    this.adesso = adesso;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {} };
    this._scaricatoIl = null;
    this._tentatoIl = 0;
    this._inCorso = null;
    this._risposte = new Map();
  }

  _percorso(file) {
    return join(this.cartella, file);
  }

  _leggi(file) {
    try {
      return readFileSync(this._percorso(file), "utf8");
    } catch (_errore) {
      return "";
    }
  }

  /* Quando si e' scaricato l'ultima volta: sta scritto accanto agli elenchi. */
  _ultimoScarico() {
    if (this._scaricatoIl !== null) return this._scaricatoIl;
    let quando = 0;
    try {
      quando = Number(JSON.parse(this._leggi(FILE_DEL_SEGNO) || "{}").scaricatoIl);
    } catch (_errore) {
      quando = 0;
    }
    this._scaricatoIl = Number.isFinite(quando) ? quando : 0;
    return this._scaricatoIl;
  }

  async _unElenco(indirizzo) {
    const risposta = await this.scarica(indirizzo, {
      headers: { "user-agent": "gdahome (Home Assistant add-on)" },
      signal: AbortSignal.timeout(90_000),
    });
    if (!risposta?.ok) throw new Error(`ha risposto ${risposta?.status}`);
    const byte = await leggiAlPiu(risposta, PESO_MASSIMO);
    if (!byte) throw new Error("e' troppo grande");
    return byte.toString("utf8");
  }

  async _scaricaOra() {
    this._tentatoIl = this.adesso();
    try {
      const [impianti, prezzi] = await Promise.all([
        this._unElenco(INDIRIZZO_DEGLI_IMPIANTI),
        this._unElenco(INDIRIZZO_DEI_PREZZI),
      ]);
      /* Un elenco rotto non sostituisce mai uno buono: si prova a leggerlo
       * prima di scriverlo. */
      const capoImpianti = testa(impianti);
      const capoPrezzi = testa(prezzi);
      if (!capoImpianti || capoImpianti.colonne < 10 || !capoPrezzi || capoPrezzi.colonne < 5) {
        this.registro.attenzione(
          "carburanti: gli elenchi scaricati non sono buoni, tengo quelli di prima",
        );
        return;
      }
      mkdirSync(this.cartella, { recursive: true });
      for (const [file, testo] of [
        [FILE_DEGLI_IMPIANTI, impianti],
        [FILE_DEI_PREZZI, prezzi],
      ]) {
        const diFianco = this._percorso(`.${Date.now()}.${file}.parziale`);
        writeFileSync(diFianco, testo);
        renameSync(diFianco, this._percorso(file));
      }
      this._scaricatoIl = this.adesso();
      writeFileSync(
        this._percorso(FILE_DEL_SEGNO),
        JSON.stringify({ scaricatoIl: this._scaricatoIl, estratto: capoPrezzi.estratto }),
      );
      this._risposte.clear();
      this.registro.info(`carburanti: prezzi del ${capoPrezzi.estratto || "giorno"}`);
    } catch (errore) {
      this.registro.attenzione(
        `carburanti: gli elenchi non si scaricano (${errore?.message || errore})`,
      );
    }
  }

  /** Se e' ora di riscaricare: mai scaricato, o piu' vecchio di mezza giornata. */
  daRifare() {
    const ora = this.adesso();
    if (this._inCorso || !this.cartella) return false;
    if (this._tentatoIl && ora - this._tentatoIl < RIPROVA_DOPO) return false;
    const ultimo = this._ultimoScarico();
    return !ultimo || ora - ultimo >= OGNI_QUANTO;
  }

  /**
   * I distributori entro `km` dai `punti`, coi prezzi: `{ estratto,
   * scaricatoIl, distributori, fonte }`. `null` se gli elenchi non ci sono e
   * non si scaricano. Non solleva mai.
   *
   * Se gli elenchi ci sono ma sono vecchi, si risponde subito con quelli e
   * intanto si scaricano i nuovi: la prossima domanda li trova.
   */
  async vicino({ punti, km } = {}) {
    const dove = puntiPuliti(punti);
    if (!dove.length)
      return { estratto: "", scaricatoIl: 0, distributori: [], fonte: FONTE_DEI_PREZZI };
    const raggio = raggioPulito(km);
    if (this.daRifare()) {
      this._inCorso = this._scaricaOra().finally(() => {
        this._inCorso = null;
      });
    }
    if (this._inCorso && !this._ultimoScarico()) await this._inCorso;
    const chiave = `${raggio}|${dove.map((p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`).join(";")}`;
    const gia = this._risposte.get(chiave);
    if (gia) return gia;
    let trovati = null;
    try {
      const impianti = this._leggi(FILE_DEGLI_IMPIANTI);
      const prezzi = this._leggi(FILE_DEI_PREZZI);
      if (impianti && prezzi)
        trovati = distributoriVicini(impianti, prezzi, dove, raggio, { adesso: this.adesso() });
    } catch (errore) {
      this.registro.attenzione(
        `carburanti: gli elenchi non si leggono (${errore?.message || errore})`,
      );
    }
    if (!trovati) return null;
    const risposta = {
      estratto: trovati.estratto,
      scaricatoIl: this._ultimoScarico(),
      distributori: trovati.distributori,
      fonte: FONTE_DEI_PREZZI,
    };
    if (this._risposte.size >= RISPOSTE_AL_PIU)
      this._risposte.delete(this._risposte.keys().next().value);
    this._risposte.set(chiave, risposta);
    return risposta;
  }
}
