/**
 * La valigia: backup e trasloco di GdAHome.
 *
 * Home Assistant fa gia' i suoi backup, e dentro c'e' tutta la cartella
 * dell'add-on. Quello che non c'era e' un pezzo **di GdAHome**, da tenere in
 * mano: le plance, le automazioni facili, gli storici dell'energia e del
 * clima, le foto delle stanze. Lo si fa dall'app, lo si tiene dove si vuole,
 * e lo si apre su un Home Assistant nuovo — il trasloco — o su questo, dopo
 * un guaio.
 *
 * ─── Cosa NON va in valigia ───────────────────────────────────────────────
 *
 * Le chiavi e tutto quello che e' legato a **questa** macchina:
 *   * `casa.json` — chi e' la casa per il centralino. Due case con la stessa
 *     identita' si litigano il posto (`chiamata.js`);
 *   * `dispositivi.json`, `notifiche.json`, `il-corpo.json` — i telefoni
 *     abbinati, le loro chiavi, i loro gettoni, le loro misure: su una casa
 *     nuova i telefoni si riabbinano, ed e' giusto cosi';
 *   * `fornitori.json`, `quadro.json`, `chat.json`, `licenze.json` — chiavi di
 *     altri, e gettoni che si richiedono;
 *   * `pannelli.json`, `adb/` — i pannelli a muro e la chiave con cui li si
 *     comanda: un pannello autorizza **una** chiave;
 *   * gli inviti, la casa di prova, i filmati, le cache.
 * Una valigia che si perde non deve aprire niente. Ed e' **chiusa con una
 * parola** che sceglie chi la fa (scrypt + AES-256-GCM): dentro ci sono gli
 * orari di casa, i consumi, le foto delle stanze.
 *
 * ─── Come si apre ─────────────────────────────────────────────────────────
 *
 * Non sotto il ponte che gira: i suoi archivi stanno in memoria, e uno che
 * salva un minuto dopo riscriverebbe sopra quello appena aperto. Si
 * **disfa** in una cartella a parte (`valigia-da-aprire/`), si chiede al
 * Supervisor di riavviare l'add-on, e all'avvio — prima che nasca qualunque
 * archivio — i file vanno al loro posto (`disfaLaValigia`). Quello che c'era
 * prima resta in `prima-della-valigia/`, una copia sola: se la valigia era
 * quella sbagliata, si torna indietro.
 */

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

/** I file che vanno in valigia: quello che la casa ha imparato e scritto. */
export const FILE_IN_VALIGIA = Object.freeze([
  "plancia.json",
  "plance.json",
  "automazioni.json",
  "capire-la-casa.json",
  "viaggi.json",
  "luci-di-natale.json",
  "ricarica-notte.json",
  "zigbee.json",
  "clima-storico.json",
  "energia-di-casa.json",
  "giornata-di-casa.json",
]);

/** Le cartelle di foto che vanno in valigia, se c'e' posto. */
export const CARTELLE_IN_VALIGIA = Object.freeze(["www", "riposo-foto"]);

/** Quello che in valigia non va mai. Scritto anche qui perche' una prova
 * controlli che le due liste non si tocchino. */
export const MAI_IN_VALIGIA = Object.freeze([
  "options.json",
  "casa.json",
  "dispositivi.json",
  "notifiche.json",
  "il-corpo.json",
  "fornitori.json",
  "quadro.json",
  "chat.json",
  "licenze.json",
  "casa-di-prova.json",
  "ospiti.json",
  "pannelli.json",
  "adb",
  "filmati",
]);

export const COMANDI_DELLA_VALIGIA = Object.freeze([
  "ponte/valigia/fai",
  "ponte/valigia/pezzo",
  "ponte/valigia/porta",
  "ponte/valigia/guarda",
  "ponte/valigia/apri",
]);

/** Quanto e' grande un pezzo della valigia sul filo: il filo del ponte non
 * prende messaggi oltre un mega (`presa.js`), e un pezzo in base64 cresce di
 * un terzo. */
export const PEZZO = 512 * 1024;

/** Quanto possono pesare le foto in valigia, insieme. La valigia passa dal
 * filo del telefono, e da fuori casa dal centralino: venti mega sono tante
 * stanze, e un messaggio che arriva. */
export const FOTO_AL_MASSIMO = 20 * 1024 * 1024;

/** Quanto puo' pesare una valigia che arriva, gia' chiusa. */
export const VALIGIA_AL_MASSIMO = 40 * 1024 * 1024;

/** La parola piu' corta che si accetta. */
export const PAROLA_MINIMA = 8;

const FIRMA = Buffer.from("GDAV");
const VERSIONE = 1;
const FORMATO = "gdahome-valigia";
const DA_APRIRE = "valigia-da-aprire";
const PRIMA = "prima-della-valigia";
/* scrypt: N=2^15 vuole 32 MB, che Node di serie rifiuta per un soffio. */
const SCRYPT = Object.freeze({ N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
const ESTENSIONI_DELLE_FOTO = /\.(jpe?g|png|webp|gif|heic|avif)$/i;

export class ParolaSbagliata extends Error {}
export class ValigiaIllegibile extends Error {}
export class ParolaCorta extends Error {}

function laChiave(parola, sale) {
  return scryptSync(String(parola).normalize("NFC"), sale, 32, SCRYPT);
}

/** Chiude un contenuto in valigia: firma, versione, sale, iv, sigillo, e il
 * contenuto compresso e cifrato. */
export function chiudi(contenuto, parola) {
  if (String(parola ?? "").length < PAROLA_MINIMA) {
    throw new ParolaCorta(`la parola deve avere almeno ${PAROLA_MINIMA} caratteri`);
  }
  const sale = randomBytes(16);
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", laChiave(parola, sale), iv);
  const testa = Buffer.concat([FIRMA, Buffer.from([VERSIONE])]);
  cifra.setAAD(testa);
  const dentro = Buffer.concat([
    cifra.update(gzipSync(Buffer.from(JSON.stringify(contenuto)))),
    cifra.final(),
  ]);
  return Buffer.concat([testa, sale, iv, cifra.getAuthTag(), dentro]);
}

/** Apre una valigia. Una parola sbagliata e una valigia rovinata sono la
 * stessa cosa per AES-GCM; si dice «parola sbagliata», che e' il caso vero
 * quasi sempre. */
export function apri(valigia, parola) {
  const tutta = Buffer.isBuffer(valigia) ? valigia : Buffer.from(valigia ?? "");
  if (tutta.length < 49 || !tutta.subarray(0, 4).equals(FIRMA)) {
    throw new ValigiaIllegibile("questo non e' un backup di GdAHome");
  }
  if (tutta[4] !== VERSIONE) {
    throw new ValigiaIllegibile("questo backup e' di una versione di GdAHome piu' nuova");
  }
  const sale = tutta.subarray(5, 21);
  const iv = tutta.subarray(21, 33);
  const sigillo = tutta.subarray(33, 49);
  let chiaro;
  try {
    const decifra = createDecipheriv("aes-256-gcm", laChiave(parola, sale), iv);
    decifra.setAAD(tutta.subarray(0, 5));
    decifra.setAuthTag(sigillo);
    chiaro = Buffer.concat([decifra.update(tutta.subarray(49)), decifra.final()]);
  } catch (_errore) {
    throw new ParolaSbagliata("la parola non e' quella giusta");
  }
  let contenuto;
  try {
    contenuto = JSON.parse(gunzipSync(chiaro).toString("utf8"));
  } catch (_errore) {
    throw new ValigiaIllegibile("il backup e' rovinato");
  }
  if (contenuto?.formato !== FORMATO || typeof contenuto.file !== "object") {
    throw new ValigiaIllegibile("questo non e' un backup di GdAHome");
  }
  return contenuto;
}

/* Un nome di file che puo' stare dove lo si mette: niente cartelle, niente
 * punti davanti. Quello che arriva da una valigia si guarda due volte. */
function nomeSicuro(nome) {
  const pulito = String(nome ?? "");
  return pulito && basename(pulito) === pulito && !pulito.startsWith(".") ? pulito : "";
}

/** Le foto di una cartella, le piu' recenti per prime, finche' ci stanno. */
function leFoto(cartella) {
  if (!existsSync(cartella)) return [];
  return readdirSync(cartella)
    .filter((nome) => nomeSicuro(nome) && ESTENSIONI_DELLE_FOTO.test(nome))
    .map((nome) => {
      const dove = join(cartella, nome);
      const come = statSync(dove);
      return come.isFile() ? { nome, dove, byte: come.size, quando: come.mtimeMs } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.quando - a.quando);
}

/** Cosa c'e' in un contenuto, detto per chi decide se aprirlo. */
export function riassuntoDi(contenuto) {
  const file = Object.keys(contenuto?.file ?? {}).filter((nome) => FILE_IN_VALIGIA.includes(nome));
  let plance = 0;
  try {
    plance = Object.keys(JSON.parse(contenuto.file["plancia.json"] ?? "{}")?.profiles ?? {}).length;
  } catch (_errore) {
    plance = 0;
  }
  return {
    fattaIl: Number(contenuto?.fattaIl) || 0,
    versione: String(contenuto?.versione ?? ""),
    casa: String(contenuto?.casa ?? ""),
    file,
    plance,
    foto: Object.keys(contenuto?.foto ?? {}).length,
  };
}

/**
 * All'avvio, prima di tutto il resto: se c'e' una valigia disfatta che
 * aspetta, i suoi file vanno al loro posto. Quello che c'era va in
 * `prima-della-valigia/`. Restituisce quanti file ha messo a posto.
 */
export function disfaLaValigia(cartella, registro = null) {
  const pronta = join(cartella, DA_APRIRE);
  if (!existsSync(pronta)) return 0;
  const prima = join(cartella, PRIMA);
  rmSync(prima, { recursive: true, force: true });
  mkdirSync(prima, { recursive: true });
  let messi = 0;
  for (const nome of FILE_IN_VALIGIA) {
    const nuovo = join(pronta, nome);
    if (!existsSync(nuovo)) continue;
    const vecchio = join(cartella, nome);
    if (existsSync(vecchio)) cpSync(vecchio, join(prima, nome));
    renameSync(nuovo, vecchio);
    messi += 1;
  }
  for (const sotto of CARTELLE_IN_VALIGIA) {
    const nuove = join(pronta, sotto);
    if (!existsSync(nuove)) continue;
    const dove = join(cartella, sotto);
    mkdirSync(dove, { recursive: true });
    for (const nome of readdirSync(nuove)) {
      if (!nomeSicuro(nome)) continue;
      /* Le foto si aggiungono, non si cancella quella che c'e': una foto in
       * piu' non fa male a nessuno, una tolta si'. */
      if (existsSync(join(dove, nome))) {
        mkdirSync(join(prima, sotto), { recursive: true });
        cpSync(join(dove, nome), join(prima, sotto, nome));
      }
      renameSync(join(nuove, nome), join(dove, nome));
      messi += 1;
    }
  }
  rmSync(pronta, { recursive: true, force: true });
  registro?.info?.(`backup aperto: ${messi} file al loro posto, quelli di prima in ${PRIMA}/`);
  return messi;
}

export class LaValigia {
  constructor({
    cartella = "/data",
    adesso = () => Date.now(),
    versione = "",
    /* Il nome della casa, scritto in valigia per riconoscerla. */
    nomeDellaCasa = async () => "",
    /* Riavvia l'add-on: il Supervisor (`/addons/self/restart`). */
    riavvia = async () => false,
    registro = null,
  } = {}) {
    Object.assign(this, { cartella, adesso, versione, nomeDellaCasa, riavvia });
    /* La valigia appena fatta, da portare via a pezzi; e quella che arriva. */
    this._fatta = null;
    this._arrivata = null;
    this.registro = registro ?? { info() {}, attenzione() {} };
  }

  riconosce(tipo) {
    return COMANDI_DELLA_VALIGIA.includes(tipo);
  }

  /** Il contenuto della valigia, ancora aperto. */
  async contenuto({ conLeFoto = true } = {}) {
    const file = {};
    for (const nome of FILE_IN_VALIGIA) {
      const dove = join(this.cartella, nome);
      if (existsSync(dove)) file[nome] = readFileSync(dove, "utf8");
    }
    const foto = {};
    const lasciate = [];
    let peso = 0;
    if (conLeFoto) {
      for (const sotto of CARTELLE_IN_VALIGIA) {
        for (const una of leFoto(join(this.cartella, sotto))) {
          const chiave = `${sotto}/${una.nome}`;
          if (peso + una.byte > FOTO_AL_MASSIMO) {
            lasciate.push(chiave);
            continue;
          }
          foto[chiave] = readFileSync(una.dove).toString("base64");
          peso += una.byte;
        }
      }
    }
    let casa = "";
    try {
      casa = String((await this.nomeDellaCasa()) ?? "").slice(0, 80);
    } catch (_errore) {
      casa = "";
    }
    return {
      contenuto: {
        formato: FORMATO,
        fattaIl: this.adesso(),
        versione: this.versione,
        casa,
        file,
        foto,
      },
      lasciate,
    };
  }

  /** Fa la valigia e la tiene sul tavolo, pronta da portare via a pezzi
   * (`pezzo`). Una sola alla volta: quella di prima si butta. */
  async fai({ parola, conLeFoto = true } = {}) {
    const { contenuto, lasciate } = await this.contenuto({ conLeFoto });
    const chiusa = chiudi(contenuto, parola);
    this._fatta = chiusa;
    this.registro.info?.(
      `backup fatto: ${Object.keys(contenuto.file).length} file, ${
        Object.keys(contenuto.foto).length
      } foto, ${chiusa.length} byte`,
    );
    return {
      riassunto: riassuntoDi(contenuto),
      lasciate,
      byte: chiusa.length,
      pezzi: Math.max(1, Math.ceil(chiusa.length / PEZZO)),
    };
  }

  /** Un pezzo della valigia appena fatta, in base64. */
  pezzo(quale) {
    const fatta = this._fatta;
    const n = Number(quale);
    if (!fatta) throw new ValigiaIllegibile("non c'e' nessun backup da portare via");
    if (!Number.isInteger(n) || n < 0 || n * PEZZO >= Math.max(fatta.length, 1)) {
      throw new ValigiaIllegibile("questo pezzo non c'e'");
    }
    return { quale: n, dati: fatta.subarray(n * PEZZO, (n + 1) * PEZZO).toString("base64") };
  }

  /** Un pezzo di una valigia che arriva. Il pezzo 0 ricomincia da capo. */
  porta({ quale, di, dati } = {}) {
    const n = Number(quale);
    const tutti = Number(di);
    if (
      !Number.isInteger(n) ||
      !Number.isInteger(tutti) ||
      tutti < 1 ||
      n < 0 ||
      n >= tutti ||
      tutti * PEZZO > VALIGIA_AL_MASSIMO + PEZZO
    ) {
      throw new ValigiaIllegibile("il backup e' troppo grande");
    }
    if (typeof dati !== "string" || !dati) throw new ValigiaIllegibile("manca il pezzo");
    if (n === 0) this._arrivata = { di: tutti, pezzi: [] };
    const arrivata = this._arrivata;
    if (!arrivata || arrivata.di !== tutti || arrivata.pezzi.length !== n) {
      throw new ValigiaIllegibile("i pezzi del backup sono arrivati fuori ordine");
    }
    const pezzo = Buffer.from(dati, "base64");
    if (pezzo.length > PEZZO) throw new ValigiaIllegibile("pezzo troppo grande");
    arrivata.pezzi.push(pezzo);
    return { arrivati: arrivata.pezzi.length, di: tutti };
  }

  _laArrivata() {
    const arrivata = this._arrivata;
    if (!arrivata || arrivata.pezzi.length !== arrivata.di) {
      throw new ValigiaIllegibile("il backup non e' arrivato tutto");
    }
    return Buffer.concat(arrivata.pezzi);
  }

  /** Guarda dentro la valigia arrivata senza aprirla. */
  guarda({ parola } = {}) {
    return riassuntoDi(apri(this._laArrivata(), parola));
  }

  /** Disfa la valigia arrivata accanto agli archivi, e chiede di riavviare: i
   * file vanno al loro posto all'avvio (`disfaLaValigia`). */
  async disfa({ parola } = {}) {
    const contenuto = apri(this._laArrivata(), parola);
    const pronta = join(this.cartella, DA_APRIRE);
    rmSync(pronta, { recursive: true, force: true });
    mkdirSync(pronta, { recursive: true });
    for (const nome of FILE_IN_VALIGIA) {
      const testo = contenuto.file[nome];
      if (typeof testo !== "string") continue;
      /* Un file che non si legge non va al posto di uno che si legge. */
      try {
        JSON.parse(testo);
      } catch (_errore) {
        continue;
      }
      writeFileSync(join(pronta, nome), testo);
    }
    for (const [chiave, base64] of Object.entries(contenuto.foto ?? {})) {
      const [sotto, nome, ...resto] = String(chiave).split("/");
      if (resto.length || !CARTELLE_IN_VALIGIA.includes(sotto)) continue;
      if (!nomeSicuro(nome) || !ESTENSIONI_DELLE_FOTO.test(nome)) continue;
      if (typeof base64 !== "string") continue;
      mkdirSync(join(pronta, sotto), { recursive: true });
      writeFileSync(join(pronta, sotto, nome), Buffer.from(base64, "base64"));
    }
    this._arrivata = null;
    const riavviato = await this.riavvia().catch(() => false);
    this.registro.info?.(
      `backup pronto da aprire: ${riavviato ? "il ponte si riavvia" : "si apre al prossimo avvio"}`,
    );
    return { riassunto: riassuntoDi(contenuto), riavvio: Boolean(riavviato) };
  }

  async rispondi(detto, { amministra = false } = {}) {
    const id = detto?.id ?? null;
    const no = (codice, messaggio) => ({
      id,
      type: "result",
      success: false,
      error: { code: codice, message: messaggio },
    });
    const si = (risultato) => ({ id, type: "result", success: true, result: risultato });
    if (amministra !== true) return no("unauthorized", "il backup e' di chi amministra la casa");
    try {
      switch (detto.type) {
        case "ponte/valigia/fai":
          return si(await this.fai({ parola: detto.parola, conLeFoto: detto.foto !== false }));
        case "ponte/valigia/pezzo":
          return si(this.pezzo(detto.quale));
        case "ponte/valigia/porta":
          return si(this.porta(detto));
        case "ponte/valigia/guarda":
          return si(this.guarda({ parola: detto.parola }));
        case "ponte/valigia/apri":
          return si(await this.disfa({ parola: detto.parola }));
      }
    } catch (errore) {
      if (errore instanceof ParolaCorta) return no("parola_corta", errore.message);
      if (errore instanceof ParolaSbagliata) return no("parola_sbagliata", errore.message);
      if (errore instanceof ValigiaIllegibile) return no("valigia_illegibile", errore.message);
      this.registro.attenzione?.(`backup: ${errore?.message || errore}`);
      return no("ponte_valigia", "non ha funzionato");
    }
    return no("unknown_command", `non conosco ${detto.type}`);
  }
}

/** Il riavvio dell'add-on chiesto al Supervisor: una via `/addons/self/…`,
 * che il ruolo di serie apre (vedi `config.yaml`). */
export function riavvioDalSupervisor({
  segno = process.env.SUPERVISOR_TOKEN,
  supervisor = process.env.PONTE_SUPERVISOR || "http://supervisor",
  prendi = globalThis.fetch,
} = {}) {
  return async () => {
    if (!segno || typeof prendi !== "function") return false;
    /* Il Supervisor ferma questo processo mentre risponde: la risposta
     * spesso non arriva, e va bene lo stesso. Si aspetta un attimo, per dare
     * all'app il tempo di leggere il «fatto». */
    setTimeout(() => {
      prendi(`${supervisor}/addons/self/restart`, {
        method: "POST",
        headers: { authorization: `Bearer ${segno}` },
      }).catch(() => {});
    }, 1500).unref?.();
    return true;
  };
}
