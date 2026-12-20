/* I mini video del movimento: cinque secondi prima e cinque dopo.
 *
 * «Per le telecamere si riesce a fare un mini video, tipo cinque secondi prima
 * del rilevamento e cinque secondi dopo?» E «devi ipotizzarlo per tutte, ed
 * eventualmente mettere un'opzione che attiva o meno questa funzione».
 *
 * Per tutte vuol dire senza il flusso video: non tutte le telecamere lo danno,
 * e Home Assistant registra il «prima» solo da quelle che ce l'hanno
 * precaricato. Ogni telecamera invece da' la sua istantanea
 * (`camera_proxy`), e il mini video e' fatto di quelle: per ogni telecamera
 * accesa il ponte ne tiene in memoria gli ultimi cinque secondi, due al
 * secondo, e al movimento ci aggiunge i cinque secondi che vengono dopo. Il
 * telefono li riproduce in fila: e' un video a scatti, ma c'e' su ogni
 * telecamera e non chiede niente a nessuno.
 *
 * **L'opzione** e' nella notifica «Movimento davanti alle telecamere»
 * dell'app, spenta di serie: si tengono in memoria solo le telecamere di chi
 * l'ha accesa (`sorveglia`), e solo quelle che quel telefono puo' vedere.
 * Spenta da tutti, il ponte non chiede piu' niente a nessuna telecamera.
 *
 * **Le regole** (le promesse delle telecamere sono in `commissioni.js`):
 *   - **il ponte non sa aprirli.** Ogni video si chiude (AES-256-GCM) con una
 *     chiave nuova, fatta per lui; la chiave va solo dentro la notifica, che
 *     e' cifrata per il telefono (`spinta.js`), e il ponte la dimentica appena
 *     il video e' scritto. Sul disco, in `/data/filmati`, restano byte che
 *     senza quella notifica nessuno legge — nemmeno il ponte, nemmeno chi
 *     apre la cartella (che e' comunque 0700, i file 0600);
 *   - in memoria resta solo il «prima» che serve, cinque secondi e mezzo, e
 *     solo delle telecamere sorvegliate; niente va nei registri ne' al
 *     centralino;
 *   - li chiede il telefono sul suo filo, con un utente entrato e attivo, col
 *     numero e la chiave della notifica, e il video si da' solo se la
 *     telecamera e' una che quell'utente puo' vedere (`notifiche.js`);
 *   - durano tre giorni, e al piu' se ne tengono duecento: poi si cancellano.
 */

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { rimpicciolisci as rimpicciolisciDiCasa } from "./rimpicciolisci.js";

/** Quanto prima del movimento, quanto dopo, e ogni quanto un fotogramma. */
export const PRIMA = 5000;
export const DOPO = 5000;
export const OGNI = 500;
/* Mentre si aspetta un movimento, uno al secondo. «Dobbiamo capire sbalzi
 * cpu»: dalle 22 alle 6 il ponte chiedeva due istantanee al secondo a ogni
 * telecamera — Home Assistant ne fa una a richiesta, e una 4K va anche
 * rimpicciolita qui — e la CPU del Mini PC saliva di sei punti tutta la
 * notte. Il «prima» resta di cinque secondi, a un fotogramma al secondo; il
 * «dopo», quando qualcuno registra, torna a due al secondo. */
export const OGNI_IN_ATTESA = 1000;
/* Quanto si tiene in memoria, finche' nessuno registra: il «prima» e un
 * margine. «Forse quando rileva più movimenti insieme non ce la fa»: il video
 * di un movimento puo' cominciare qualche secondo dopo il movimento — la foto
 * della notifica, piu' telefoni, piu' movimenti insieme — e con solo cinque
 * secondi in memoria i fotogrammi di quel momento erano gia' stati buttati.
 * Quindici secondi: due istantanee al secondo, al piu' qualche megabyte. */
export const TENUTA = PRIMA + 10_000;
/* La larghezza chiesta: abbastanza per un telefono, leggera per il filo. */
export const LARGHEZZA = 640;
/* L'altezza chiesta, solo alle telecamere di Frigate.
 *
 * «Dalle 22 alle 6 preciso cosa parte?»: il registro di Frigate, tutta la
 * notte, era Home Assistant che chiedeva `latest.jpg` di ogni telecamera piu'
 * volte al secondo, senza misura. L'integrazione di Frigate la larghezza la
 * ignora e passa solo l'altezza: senza, Frigate codificava ogni istantanea a
 * grandezza piena (4K), e qui la si rimpiccioliva di nuovo — CPU di Frigate e
 * di Home Assistant tutta la notte. Con l'altezza Frigate la fa gia' piccola.
 *
 * Solo a Frigate: con larghezza e altezza insieme le telecamere fatte con
 * ffmpeg (ONVIF, ffmpeg) diventano `-s 640x360`, schiacciate se non sono
 * 16:9. Una telecamera di Frigate si riconosce dai suoi attributi
 * (`camera_name` e `client_id`, `custom_components/frigate/camera.py`). */
export const ALTEZZA_DI_FRIGATE = 360;
export function eDiFrigate(stato) {
  const attributi = stato?.attributes;
  return Boolean(
    attributi &&
      typeof attributi.camera_name === "string" &&
      attributi.camera_name.trim() &&
      attributi.client_id !== undefined,
  );
}
/* Il percorso dell'istantanea di una telecamera per il mini video. */
export function istantaneaDi(camera, stato = null) {
  const altezza = eDiFrigate(stato) ? `&height=${ALTEZZA_DI_FRIGATE}` : "";
  return `camera_proxy/${camera}?width=${LARGHEZZA}${altezza}`;
}
/* Un fotogramma piu' pesante di cosi' e' una telecamera che non rimpicciolisce.
 *
 * «Sì ma con una telecamera l'altra no.» La larghezza chiesta a Home Assistant
 * molte integrazioni la ignorano, e una telecamera 4K manda l'istantanea
 * intera, uno o due megabyte, a ogni richiesta: prima quei fotogrammi si
 * saltavano tutti, il video di quella telecamera restava vuoto e non si
 * scriveva — «non c'è». Adesso si rimpiccioliscono qui in casa, come la foto
 * della notifica (`rimpicciolisci.js`); solo se non si riesce si saltano. */
const FOTOGRAMMA_MASSIMO = 400 * 1024;
const LARGHEZZE_DEL_VIDEO = Object.freeze([LARGHEZZA, 480]);
/* Un video intero, in byte prima del base64: sotto i 4 MB del filo. */
const PESO_MASSIMO = 2 * 1024 * 1024;
const VITA = 3 * 24 * 3600 * 1000;
const AL_PIU = 200;
/* Quanto aspetta chi chiede un video che si sta ancora registrando. */
const ASPETTA_AL_PIU = DOPO + 4000;

/* L'id e' l'ora del movimento e un pezzo a caso: «1761121500000-a1b2c3d4e5f6».
 * Dal nome si sa quanto e' vecchio senza aprirlo. */
const ID_BUONO = /^\d{10,16}-[a-z0-9]{4,24}$/;
/* La chiave: 32 byte in base64url. */
const CHIAVE_BUONA = /^[A-Za-z0-9_-]{43}$/;
const CAMERA_BUONA = /^camera\.[a-z0-9_]+$/;

const dorme = (ms) => new Promise((fatto) => setTimeout(fatto, ms));

export function idBuono(id) {
  return typeof id === "string" && ID_BUONO.test(id);
}

export function chiaveBuona(chiave) {
  return typeof chiave === "string" && CHIAVE_BUONA.test(chiave);
}

/* Il video chiuso: «gdaf1» + 12 byte di iv + 16 di sigillo + il resto.
 * L'id e' nei dati autenticati: un file rinominato non si apre. */
const INTESTAZIONE = Buffer.from("gdaf1");

function chiudi(id, chiave, video) {
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", chiave, iv);
  cifra.setAAD(Buffer.from(id));
  const dentro = Buffer.concat([cifra.update(JSON.stringify(video), "utf8"), cifra.final()]);
  return Buffer.concat([INTESTAZIONE, iv, cifra.getAuthTag(), dentro]);
}

function apri(id, chiave, byte) {
  if (!byte.subarray(0, INTESTAZIONE.length).equals(INTESTAZIONE)) return null;
  const da = INTESTAZIONE.length;
  const decifra = createDecipheriv("aes-256-gcm", chiave, byte.subarray(da, da + 12));
  decifra.setAAD(Buffer.from(id));
  decifra.setAuthTag(byte.subarray(da + 12, da + 28));
  const chiaro = Buffer.concat([decifra.update(byte.subarray(da + 28)), decifra.final()]);
  return JSON.parse(chiaro.toString("utf8"));
}

export class Filmati {
  constructor({
    cartella = "/data",
    casa = null,
    registro = null,
    adesso = () => Date.now(),
    aspetta = dorme,
    acaso = () => randomBytes(6).toString("hex"),
    rimpicciolisci = rimpicciolisciDiCasa,
    /* Lo stato di una telecamera, per sapere se e' di Frigate. */
    statoDi = () => null,
  } = {}) {
    this.rimpicciolisci = rimpicciolisci;
    this.statoDi = statoDi;
    this.dove = join(cartella, "filmati");
    this.casa = casa;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {}, debug() {} };
    this.adesso = adesso;
    this.aspetta = aspetta;
    this.acaso = acaso;
    /** camera → { fotogrammi: [{t, byte}], viva, fissa, registrazioni } */
    this._memorie = new Map();
    /** id → Promise che si chiude quando il video e' scritto. */
    this._inCorso = new Map();
    /** id → { camera, perche, il }: i video rimasti senza fotogrammi.
     *
     * «Il video di questo movimento non c'è più», sei minuti dopo il
     * movimento: il video non c'era mai stato, perche' la telecamera non
     * aveva dato immagini. Adesso lo si sa, e lo si dice — al telefono, e nel
     * registro coi numeri — invece di una frase sbagliata. */
    this._vuoti = new Map();
  }

  /** Le telecamere da tenere in memoria. Quelle che escono si fermano. */
  sorveglia(telecamere = []) {
    const volute = new Set([...telecamere].filter((c) => CAMERA_BUONA.test(String(c))));
    for (const [camera, memoria] of this._memorie)
      if (!volute.has(camera) && !memoria.registrazioni) {
        memoria.viva = false;
        this._memorie.delete(camera);
      }
    for (const camera of volute) {
      const memoria = this._memorie.get(camera);
      if (!memoria) this._accendi(camera, true);
      else memoria.fissa = true;
    }
  }

  /** Le telecamere tenute in memoria adesso. */
  sorvegliate() {
    return [...this._memorie.entries()].filter(([, m]) => m.fissa).map(([c]) => c);
  }

  ferma() {
    for (const memoria of this._memorie.values()) memoria.viva = false;
    this._memorie.clear();
  }

  _accendi(camera, fissa) {
    const memoria = {
      fotogrammi: [],
      viva: true,
      fissa,
      registrazioni: 0,
      /* Come vanno le istantanee: per il registro, se un video resta vuoto. */
      conti: { chieste: 0, prese: 0, pesanti: 0, perse: 0 },
    };
    this._memorie.set(camera, memoria);
    void this._giro(camera, memoria);
    return memoria;
  }

  /* Il giro di una telecamera: un'istantanea al secondo in attesa, ogni
   * mezzo secondo mentre registra, mai due insieme. Una telecamera lenta da'
   * meno fotogrammi, non ne accumula. */
  async _giro(camera, memoria) {
    while (memoria.viva) {
      const inizio = this.adesso();
      try {
        const quando = this.adesso();
        memoria.conti.chieste += 1;
        let stato = null;
        try {
          stato = this.statoDi?.(camera) ?? null;
        } catch (_errore) {
          stato = null;
        }
        let byte = await this.casa?.immagine?.(istantaneaDi(camera, stato));
        if (byte?.length > FOTOGRAMMA_MASSIMO)
          byte = await this.rimpicciolisci?.(byte, {
            massimo: FOTOGRAMMA_MASSIMO,
            larghezze: LARGHEZZE_DEL_VIDEO,
          });
        if (byte?.length && byte.length <= FOTOGRAMMA_MASSIMO) {
          memoria.fotogrammi.push({ t: quando, byte });
          memoria.conti.prese += 1;
        } else if (byte?.length) memoria.conti.pesanti += 1;
        else memoria.conti.perse += 1;
      } catch (_errore) {
        /* Una istantanea persa e' un fotogramma in meno. */
        memoria.conti.perse += 1;
      }
      /* Si tiene solo il «prima» che serve, finche' nessuno registra. */
      if (!memoria.registrazioni) {
        const da = this.adesso() - TENUTA - OGNI;
        while (memoria.fotogrammi.length && memoria.fotogrammi[0].t < da)
          memoria.fotogrammi.shift();
      }
      if (!memoria.fissa && !memoria.registrazioni) {
        memoria.viva = false;
        if (this._memorie.get(camera) === memoria) this._memorie.delete(camera);
      }
      const passati = this.adesso() - inizio;
      const ogni = memoria.registrazioni ? OGNI : OGNI_IN_ATTESA;
      if (memoria.viva) await this.aspetta(Math.max(50, ogni - passati));
    }
  }

  /**
   * Comincia il video di un movimento: i fotogrammi gia' in memoria dal
   * secondo `PRIMA` e quelli dei `DOPO` che vengono. Torna subito il numero e
   * la chiave, che vanno nella notifica; il video si scrive chiuso quando i
   * secondi dopo sono passati. Una telecamera che non era in memoria registra
   * solo il dopo.
   */
  registra(camera, quando = this.adesso()) {
    if (!CAMERA_BUONA.test(String(camera))) return null;
    const id = `${Math.floor(quando)}-${this.acaso()}`;
    if (!idBuono(id)) return null;
    let chiave = randomBytes(32);
    const perLaNotifica = chiave.toString("base64url");
    let memoria = this._memorie.get(camera);
    if (!memoria) memoria = this._accendi(camera, false);
    memoria.registrazioni += 1;
    const fatto = (async () => {
      try {
        await this.aspetta(Math.max(0, quando + DOPO - this.adesso()));
        let fotogrammi = memoria.fotogrammi.filter(
          (f) => f.t >= quando - PRIMA && f.t <= quando + DOPO,
        );
        /* Il video passa intero sul filo del telefono: se pesa troppo, si
         * tiene un fotogramma si' e uno no finche' ci sta. */
        const peso = (elenco) => elenco.reduce((somma, f) => somma + f.byte.length, 0);
        while (fotogrammi.length > 1 && peso(fotogrammi) > PESO_MASSIMO)
          fotogrammi = fotogrammi.filter((_f, i) => i % 2 === 0);
        if (!fotogrammi.length) {
          const { chieste, prese, pesanti, perse } = memoria.conti;
          this._vuoti.set(id, {
            camera,
            perche: pesanti > 0 ? "troppo-pesanti" : "nessuna-immagine",
            il: this.adesso(),
          });
          for (const [vecchio, uno] of this._vuoti)
            if (this._vuoti.size > AL_PIU || this.adesso() - uno.il > VITA)
              this._vuoti.delete(vecchio);
          this.registro.attenzione(
            `mini video vuoto (${camera}), dall'accensione: ${prese} istantanee buone su ${chieste}, ` +
              `${pesanti} troppo pesanti, ${perse} non arrivate`,
          );
          return false;
        }
        this._scrivi(id, chiave, {
          v: 1,
          camera,
          quando,
          fotogrammi: fotogrammi.map((f) => ({
            t: f.t - quando,
            jpeg: f.byte.toString("base64"),
          })),
        });
        /* Nel registro i numeri, mai le immagini ne' la chiave. */
        this.registro.info(
          `mini video scritto (${camera}): ${fotogrammi.length} fotogrammi, ` +
            `${Math.round(peso(fotogrammi) / 1024)} KB`,
        );
        return true;
      } catch (errore) {
        this.registro.attenzione(`un mini video non si scrive (${errore?.code || "errore"})`);
        return false;
      } finally {
        /* La chiave il ponte non la tiene: da qui in poi ce l'ha solo la
         * notifica. */
        chiave.fill(0);
        chiave = null;
        memoria.registrazioni -= 1;
        this._inCorso.delete(id);
      }
    })();
    this._inCorso.set(id, fatto);
    return { id, chiave: perLaNotifica };
  }

  _scrivi(id, chiave, video) {
    mkdirSync(this.dove, { recursive: true, mode: 0o700 });
    writeFileSync(join(this.dove, `${id}.gdaf`), chiudi(id, chiave, video), { mode: 0o600 });
    this.pulisci();
  }

  /** Il video, con la chiave della notifica: aspetta quello che si sta
   * ancora registrando. Senza la chiave giusta, niente. */
  async leggi(id, chiave) {
    if (!idBuono(id) || !chiaveBuona(chiave)) return null;
    const inCorso = this._inCorso.get(id);
    if (inCorso) await Promise.race([inCorso, this.aspetta(ASPETTA_AL_PIU)]);
    /* «Se la apri subito va, se aspetti anche poco no»: quando un video
     * chiesto non si trova, il registro dice perche' e da quanto era il
     * movimento — senza numero ne' chiave. */
    const minuti = Math.round((this.adesso() - Number(id.split("-")[0])) / 60000);
    let byte;
    try {
      byte = readFileSync(join(this.dove, `${id}.gdaf`));
    } catch (errore) {
      if (!this._vuoti.has(id))
        this.registro.attenzione(
          `mini video chiesto e non trovato sul disco (${errore?.code || "errore"}), movimento di ${minuti} min fa`,
        );
      return null;
    }
    try {
      const video = apri(id, Buffer.from(chiave, "base64url"), byte);
      return video && CAMERA_BUONA.test(String(video.camera)) ? video : null;
    } catch (_errore) {
      this.registro.attenzione(
        `mini video chiesto: la chiave della notifica non lo apre, movimento di ${minuti} min fa`,
      );
      return null;
    }
  }

  /** Perche' quel video non c'e', se e' rimasto vuoto: `{camera, perche}`,
   * o `null`. Il resto (scaduto, mai esistito) non lo si sa. */
  vuoto(id) {
    if (!idBuono(id)) return null;
    const uno = this._vuoti.get(id);
    return uno ? { camera: uno.camera, perche: uno.perche } : null;
  }

  /** Via quelli piu' vecchi di tre giorni, e oltre i duecento i piu' vecchi. */
  pulisci() {
    let nomi;
    try {
      nomi = readdirSync(this.dove).filter((n) => n.endsWith(".gdaf"));
    } catch (_errore) {
      return;
    }
    const ora = this.adesso();
    const elenco = nomi
      .map((nome) => ({ nome, il: Number(nome.split("-")[0]) || 0 }))
      .sort((a, b) => b.il - a.il);
    elenco.forEach((uno, i) => {
      if (i >= AL_PIU || ora - uno.il > VITA) rmSync(join(this.dove, uno.nome), { force: true });
    });
  }
}
