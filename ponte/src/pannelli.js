/* I pannelli a muro, dall'add-on.
 *
 * «Un inject semplice che puo' fare qualsiasi utente»: un Sonoff NSPanel Pro
 * (o un altro pannello Android) diventa un pannello GdAHome dalla pagina
 * dell'add-on, senza computer. L'utente scrive — o fa trovare — l'indirizzo,
 * e l'add-on fa tutto lui via ADB: guarda il pannello, ne salva una copia,
 * installa GdAHome OS e l'app GdAHome Muro, e lo fa entrare nella casa come
 * un telefono abbinato. Piu' d'uno per casa.
 *
 * Qui c'e' l'orchestrazione e lo stato: l'elenco (in `/data/pannelli.json`),
 * i lavori coi loro passi che la console segue, la scansione della rete, la
 * verifica. Il «come si parla» col pannello sta in `adb.js`; il lavoro grezzo
 * di installazione sta in un `Installatore` iniettabile, cosi' le prove gli
 * danno un finto e non serve un pannello vero.
 *
 * La plancia a muro e' Premium: un'installazione con la casa Base viene
 * rifiutata qui, dove la licenza si sa (`licenze.js`), non nell'app.
 */
import { Archivio } from "./archivio.js";
import { Adb, adbCE } from "./adb.js";
import { Installatore, RITOCCO } from "./installatore-pannelli.js";
import {
  IlRiavvio,
  seguiIlRiavvio,
  stimaDelPannello,
  PAUSA_DEI_CONTROLLI,
  SCADENZA_DI_UNA_FASE,
} from "./il-riavvio-del-pannello.js";
import { indirizzoPulito as indirizzoDelFilo } from "./da-casa.js";
import { join } from "node:path";
import { isIP } from "node:net";

/* Il tempo massimo di un'analisi intera, prima di dire che non ha finito.
 * Venti minuti: il cambio di pagina misurato (fino a nove) e il
 * riscaldamento delle pagine, che riavvia l'app tre volte (fino a otto e
 * mezzo). */
const ANALISI_AL_MASSIMO = 20 * 60_000;
/* Dopo ogni esito del guardiano dell'accensione, quanto si aspetta prima di
 * riguardare lo stesso pannello (`guardaLeAccensioni`). */
const PAUSA_DEL_GUARDIANO = Object.freeze({
  "non-shelly": 6 * 60 * 60_000,
  basta: 5 * 60_000,
  davanti: 2 * 60_000,
  irraggiungibile: 60_000,
});
/* Com'e' il logo dell'accensione, a parole. */
const PAROLE_DEL_LOGO = Object.freeze({
  diritto: "c'e' il logo GdAHome",
  capovolto: "c'e' il logo GdAHome (girato)",
  sonoff: "c'e' il logo SONOFF",
  animazione: "c'e' l'animazione d'avvio GdAHome",
});

/* Riconosce il modello dal numero dei punti dello schermo. */
export function modelloDalloSchermo(schermo) {
  const s = String(schermo || "").replace(/[x×]/i, "x");
  if (s === "480x480") return "86";
  if (s === "750x1334" || s === "1334x750") return "120";
  return "";
}

function idNuovo() {
  let s = "pm_";
  for (let i = 0; i < 12; i += 1) s += "0123456789abcdef"[Math.floor(Math.random() * 16)];
  return s;
}

/* Gli indirizzi di una rete /24, dal .1 al .254, a partire dall'indirizzo
 * della macchina (se e' 192.168.1.x, cerca 192.168.1.1..254). */
export function indirizziDellaRete(mio) {
  const m = /^(\d+\.\d+\.\d+)\.\d+$/.exec(String(mio || ""));
  if (!m) return [];
  const indirizzi = [];
  for (let n = 1; n <= 254; n += 1) indirizzi.push(`${m[1]}.${n}`);
  return indirizzi;
}

export class Pannelli {
  constructor({
    cartella = "/data",
    adb = null,
    installatore = null,
    licenze = null,
    reteDiCasa = null,
    dispositivi = null,
    abbinaPannello = null,
    plance = null,
    cartellaDeiPezzi = "/app/muro",
    avvia = undefined,
    adesso = () => Date.now(),
    /* Il sonno fra un controllo e l'altro di un riavvio seguito: finto nelle
     * prove, insieme ad `adesso`. Non tiene sveglio il processo. */
    dorme = (ms) =>
      new Promise((fatto) => {
        setTimeout(fatto, ms).unref?.();
      }),
    /* Ogni quanto si guarda un pannello che si riavvia, e quanto si aspetta
     * ogni fase prima di dire che si e' fermata. */
    riavvio = { pausa: PAUSA_DEI_CONTROLLI, scadenza: SCADENZA_DI_UNA_FASE },
    riprovaDelRifiuto = { volte: 3, pausa: 3_000 },
    collegamenti = null,
  } = {}) {
    this.archivio = new Archivio(join(cartella, "pannelli.json"), { pannelli: [] });
    this.adb = adb || new Adb(avvia ? { avvia } : {});
    this.installatore =
      installatore ||
      new Installatore({
        adb: this.adb,
        cartellaDeiPezzi,
        abbinaPannello,
        dispositivi,
        /* Per la copia diretta: dove il pannello manda i dati. */
        indirizzoDiCasa: () => reteDiCasa?.indirizzo?.() || "",
      });
    this.licenze = licenze;
    this.reteDiCasa = reteDiCasa;
    this.dispositivi = dispositivi;
    this.plance = plance;
    this.adesso = adesso;
    this.dorme = dorme;
    this.riavvio = riavvio;
    /* I lavori in corso, per pannello: non si salvano su disco, vivono quanto
     * dura il lavoro. La console li segue. */
    this.lavori = new Map();
    /* Quante volte, e ogni quanto, si riprova un pannello che rifiuta. */
    this.riprovaDelRifiuto = riprovaDelRifiuto;
    /* Da dove e' collegato un dispositivo (`Ponte.comeECollegato`). */
    this.collegamenti = collegamenti;
  }

  _premium() {
    /* Senza `licenze` (sul banco) si fa come se fosse Premium: le prove
     * dell'orchestrazione non passano dalla licenza. In casa, `licenze`
     * c'e' sempre. */
    if (!this.licenze) return true;
    try {
      const stato = this.licenze.stato?.();
      return Boolean(stato?.gdahome?.attiva);
    } catch (_e) {
      return false;
    }
  }

  _trova(id) {
    return this.archivio.dati.pannelli.find((uno) => uno.id === id) || null;
  }

  _salva() {
    this.archivio.salva();
  }

  /* Cosa mostra la console: l'elenco coi lavori in corso attaccati, se e'
   * Premium, e se `adb` c'e'. */
  async elenco() {
    let spostati = false;
    for (const uno of this.archivio.dati.pannelli)
      spostati = this._seguiLIndirizzo(uno) || spostati;
    if (spostati) this._salva();
    const adb = await adbCE(this.adb);
    const pannelli = this.archivio.dati.pannelli.map((uno) => {
      const lavoro = this.lavori.get(uno.id) || null;
      return {
        ...uno,
        ...this._accesoAdesso(uno),
        lavoro: lavoro
          ? {
              ...lavoro,
              passi: lavoro.passi.map((p) => ({ ...p })),
              /* Un riavvio seguito: le sue fasi, la barra e i secondi, fatti
               * adesso (la barra avanza col tempo, non solo coi controlli). */
              riavvio: lavoro.seguito ? lavoro.seguito.vista() : null,
            }
          : null,
        viaggio: this._inViaggio?.get(uno.id)?.viaggio || null,
      };
    });
    return { pannelli, premium: this._premium(), adb };
  }

  /* «Ho staccato il cavo e aspetto il rosso: sulla pagina "telefoni" ci va
   * quasi subito.» «Acceso adesso» lo scriveva solo il giro degli
   * aggiornamenti, ogni sei ore: un pannello staccato restava verde per ore.
   * Ma un pannello abbinato e' collegato alla casa come un telefono, e la
   * casa sa adesso se c'e' (`collegamenti`): quello vale piu' di una prova
   * di sei ore fa. Senza abbinamento, o se non si sa, resta quello di prima.
   * Non si salva apposta: `vistoIl` va sul disco col prossimo salvataggio. */
  _accesoAdesso(pannello) {
    if (pannello?.stato !== "pronto" || !pannello.dispositivo) return {};
    if (typeof this.collegamenti !== "function") return {};
    let fili;
    try {
      fili = this.collegamenti(pannello.dispositivo);
    } catch (_e) {
      return {};
    }
    if (!Array.isArray(fili)) return {};
    if (!fili.length) return { acceso: false };
    /* Collegato adesso: anche «visto» e' adesso, cosi' quando si stacca la
     * console dice «Visto 1 min fa», non l'ora di sei ore prima. */
    pannello.vistoIl = this.adesso();
    return { acceso: true, vistoIl: pannello.vistoIl };
  }

  /* «Ho riacceso l'NSPanel: avendo cambiato l'IP, nel "pannello a muro" non
   * lo ritrova.» L'indirizzo di un pannello si scriveva all'installazione e
   * poi non cambiava piu': il router gliene da' un altro, e l'add-on bussa
   * alla porta vecchia. Ma l'app del pannello si collega alla casa come un
   * telefono abbinato, e la casa sa da dove: se un suo filo e' entrato da
   * casa da un altro indirizzo (il piu' recente), l'indirizzo del pannello
   * diventa quello. Non durante un lavoro, e non sopra un altro pannello.
   * Dice se l'ha cambiato. */
  _seguiLIndirizzo(pannello) {
    if (!pannello?.dispositivo || typeof this.collegamenti !== "function") return false;
    if (this._occupato?.(pannello.id) || this._inViaggio?.has(pannello.id)) return false;
    let fili = [];
    try {
      fili = this.collegamenti(pannello.dispositivo) || [];
    } catch (_e) {
      return false;
    }
    const nuovo = fili
      .filter((filo) => filo.daCasa === true)
      .sort((a, b) => (Number(b.entratoIl) || 0) - (Number(a.entratoIl) || 0))
      .map((filo) => indirizzoDelFilo(filo.da))
      .find((ip) => isIP(ip) === 4);
    if (!nuovo || nuovo === pannello.indirizzo) return false;
    if (
      this.archivio.dati.pannelli.some((altro) => altro !== pannello && altro.indirizzo === nuovo)
    )
      return false;
    const vecchio = pannello.indirizzo;
    this.adb.stacca?.(vecchio)?.catch?.(() => {});
    pannello.indirizzo = nuovo;
    pannello.indirizzoDiPrima = vecchio;
    return true;
  }

  /* ─── La scansione della rete ─── */

  /* Cerca i pannelli con ADB acceso sulla rete di casa. Prova a collegarsi a
   * ogni indirizzo; quelli che rispondono e hanno l'aria di un pannello
   * tornano nell'elenco. Pochi alla volta, per non riempire la rete.
   *
   * Torna anche `contattati` e `rete`, che servono a capire «perche' niente»:
   *  - `contattati`: quanti indirizzi hanno dato una risposta TCP — collegati,
   *    o che hanno rifiutato la 5555. Se e' > 0 l'add-on arriva alla rete, e
   *    un pannello non trovato ha solo l'ADB di rete spento (o sta altrove);
   *    se e' 0 su una /24 intera, l'add-on non arriva a quella rete.
   *  - `rete`: la /24 guardata (es. "192.168.1"), per dirlo all'utente: se il
   *    pannello sta su un'altra sottorete, si vede subito. */
  rete(opzioni = {}) {
    /* Una ricerca alla volta: chi chiede mentre una e' in corso riceve quella.
     * Prima la console ne faceva partire una ogni 4 secondi, e una dura fino a
     * un minuto: dieci ricerche insieme, centinaia di connessioni sullo stesso
     * adb che intanto copiava un pannello («500 di 254»). */
    if (this._ricercaInCorso) return this._ricercaInCorso;
    /* E nessuna ricerca mentre si lavora su un pannello: adb serve a lui. Un
     * lavoro coi suoi passi, ma anche un'analisi o il logo (`_presi`): la
     * ricerca stacca ogni pannello che trova, e staccato a meta' un'analisi
     * rispondeva «device not found» a ogni domanda. */
    if ([...this.lavori.values()].some((l) => !l.finito) || this._presi?.size)
      return Promise.resolve({ trovati: [], adb: true, occupato: true });
    this._ricercaInCorso = this._cercaInRete(opzioni).finally(() => {
      this._ricercaInCorso = null;
    });
    return this._ricercaInCorso;
  }

  async _cercaInRete({ concorrenti = 24 } = {}) {
    if (!(await adbCE(this.adb))) return { trovati: [], adb: false };
    /* Il server di adb, una volta, prima di tutto: se non parte, la ricerca
     * non ha senso e la ragione va detta (prima diceva «nessun dispositivo»). */
    const rotto = await this._serverDiAdb();
    if (rotto) return { trovati: [], adb: true, adbRotto: true, perche: rotto };
    const mio = this.reteDiCasa?.indirizzo?.() || this.reteDiCasa?.mio || "";
    const indirizzi = indirizziDellaRete(mio);
    if (!indirizzi.length) return { trovati: [], adb: true, senzaRete: true };
    const rete = /^(\d+\.\d+\.\d+)\.\d+$/.exec(mio)?.[1] || "";
    const gia = new Set(this.archivio.dati.pannelli.map((u) => u.indirizzo));
    const trovati = [];
    let contattati = 0;
    let i = 0;
    /* A che punto e': la console lo chiede mentre la ricerca va avanti
     * (`statoDellaRicerca`), cosi' si vede che sta cercando davvero. */
    /* Il suo stato, di questa ricerca e basta. */
    const stato = { fatti: 0, totale: indirizzi.length, trovati, rete, inCorso: true };
    this.ricerca = stato;
    const lavoratore = async () => {
      while (i < indirizzi.length) {
        const indirizzo = indirizzi[i++];
        try {
          const prova = await this.adb.provaCollegamento(indirizzo);
          /* Una risposta — collegato, «rifiutato» o «da autorizzare» — dice
           * che l'add-on arriva a quell'indirizzo: la rete e' raggiungibile. */
          if (prova.ok || prova.causa === "rifiutato" || prova.causa === "non_autorizzato")
            contattati += 1;
          /* L'ADB di rete e' acceso ma il pannello aspetta il permesso: non si
           * sa ancora che modello e', ma e' quasi certamente lui. Si mostra,
           * e il collegamento resta aperto perche' l'avviso resti a schermo. */
          if (prova.causa === "non_autorizzato") {
            trovati.push({ indirizzo, modello: "", daAutorizzare: true, gia: gia.has(indirizzo) });
            continue;
          }
          if (!prova.ok) continue;
          const modello = await this._modelloDi(indirizzo);
          if (modello.pannello)
            trovati.push({ indirizzo, modello: modello.modello, gia: gia.has(indirizzo) });
          await this.adb.stacca(indirizzo);
        } catch (_e) {
          /* Un indirizzo che non risponde non ferma la scansione. */
        } finally {
          stato.fatti += 1;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concorrenti, indirizzi.length) }, lavoratore));
    trovati.sort((a, b) => a.indirizzo.localeCompare(b.indirizzo, undefined, { numeric: true }));
    stato.inCorso = false;
    return { trovati, adb: true, contattati, rete };
  }

  /* A che punto e' la ricerca in corso: { inCorso, fatti, totale, trovati, rete }. */
  statoDellaRicerca() {
    const r = this.ricerca;
    if (!r) return { inCorso: false, fatti: 0, totale: 0, trovati: 0, rete: "" };
    return {
      inCorso: r.inCorso,
      fatti: Math.min(r.fatti, r.totale),
      totale: r.totale,
      trovati: r.trovati.length,
      rete: r.rete,
    };
  }

  /* Fa partire il server di adb. Torna "" se e' su, o la frase da mostrare se
   * non parte. Un adb finto (le prove) senza `avviaServer` e' sempre su. */
  async _serverDiAdb() {
    if (typeof this.adb.avviaServer !== "function") return "";
    try {
      await this.adb.avviaServer();
      return "";
    } catch (errore) {
      return messaggioDelDemone(errore);
    }
  }

  async _modelloDi(indirizzo) {
    const marca =
      (await this.adb.getprop(indirizzo, "ro.product.manufacturer").catch(() => "")) || "";
    const schermo = await this._schermo(indirizzo).catch(() => "");
    const modello = modelloDalloSchermo(schermo);
    /* Un pannello: un NSPanel riconosciuto, o comunque un Android con lo
     * schermo piccolo che risponde ad ADB. */
    const pannello = Boolean(modello) || /sonoff|smatek|eachen|coolkit/i.test(marca);
    return { pannello, modello, schermo, marca };
  }

  async _schermo(indirizzo) {
    const detto = await this.adb.shell(indirizzo, "wm size", { root: false });
    const m = /(\d+)x(\d+)/.exec(String(detto).replace(/.*:/, ""));
    return m ? `${m[1]}x${m[2]}` : "";
  }

  /* ─── La verifica ─── */

  /* Guarda un pannello: che modello e', se e' sbloccato, se c'e' spazio per la
   * copia, com'e' la WebView. Dice se si puo' installare (`adatto`). */
  /* Un indirizzo fuori dalla rete di casa e' quasi sempre una cifra sbagliata
   * («192.198.1.120» per «192.168.1.120»): lo si dice, col probabile giusto
   * — la rete di casa con l'ultimo numero scritto. `""` se e' nella rete, o
   * se la rete non si sa. */
  _fuoriDallaRete(indirizzo) {
    const casa = this.reteDiCasa?.indirizzo?.() || "";
    const rete = casa.split(".").slice(0, 3).join(".");
    const scritto = String(indirizzo).split(":")[0].split(".");
    if (!rete || scritto.length !== 4 || scritto.slice(0, 3).join(".") === rete) return "";
    return `${scritto.join(".")} non e' nella rete di casa (${rete}.x): forse volevi ${rete}.${scritto[3]}? Controlla le cifre e riprova.`;
  }

  async verifica(indirizzo) {
    if (!(await adbCE(this.adb)))
      return {
        indirizzo,
        adatto: false,
        verifiche: [{ esito: "male", detto: "adb non e' in questo add-on" }],
      };
    const pulito = indirizzoPulito(indirizzo);
    if (!pulito) {
      const e = new Error("L'indirizzo non va bene: scrivi per esempio 192.168.1.50.");
      e.perUtente = true;
      throw e;
    }
    /* Un indirizzo che e' gia' un pannello GdAHome non si installa di nuovo:
     * lo si dice, invece di farlo ricominciare da capo. Uno la cui
     * installazione e' andata male si', invece: e' «Riprova l'installazione»,
     * e prima restava bloccato li', senza un tasto per riprovare. */
    const gia = this.archivio.dati.pannelli.find(
      (uno) => uno.indirizzo === pulito && uno.stato !== "sonoff" && uno.stato !== "errore",
    );
    if (gia) {
      const e = new Error(
        `${pulito} e' gia' «${gia.nome || "un pannello"}», con GdAHome OS: lo trovi nell'elenco dei pannelli, coi suoi aggiornamenti.`,
      );
      e.perUtente = true;
      e.causa = "gia_gdahome";
      throw e;
    }
    const rotto = await this._serverDiAdb();
    if (rotto) {
      const e = new Error(rotto);
      e.perUtente = true;
      e.causa = "adb_rotto";
      throw e;
    }
    let collegamento;
    try {
      collegamento = await this.adb.provaCollegamento(pulito);
      /* Un rifiuto puo' essere di un attimo — il pannello che riapre le sue
       * app, adb che si riavvia — e una volta sola non basta per dire
       * «spento»: si riprova per qualche secondo. */
      for (
        let k = 0;
        k < this.riprovaDelRifiuto.volte && collegamento.causa === "rifiutato";
        k += 1
      ) {
        await new Promise((fatto) => setTimeout(fatto, this.riprovaDelRifiuto.pausa));
        collegamento = await this.adb.provaCollegamento(pulito);
      }
    } catch (errore) {
      const e = new Error(messaggioDelDemone(errore));
      e.perUtente = true;
      e.causa = "adb_rotto";
      throw e;
    }
    if (collegamento.causa === "non_autorizzato") {
      const e = new Error(
        "Il pannello ha risposto e chiede il permesso: sul suo schermo c'e' «Consentire il debug USB?». Tocca «Consenti» (spunta «Consenti sempre da questo computer»), poi premi di nuovo «Controlla il pannello».",
      );
      e.perUtente = true;
      e.causa = "non_autorizzato";
      throw e;
    }
    if (!collegamento.ok) {
      const e = new Error(
        collegamento.causa === "rifiutato"
          ? `A ${pulito} risponde qualcosa che non accetta l'ADB (porta 5555 chiusa). Prima guarda l'indirizzo: il router puo' aver dato al pannello un indirizzo nuovo, e qui adesso c'e' un altro apparecchio. Lo trovi in eWeLink, nella pagina del pannello, o con «Cerca in rete». Se l'indirizzo e' giusto, e' l'ADB di rete del pannello a essere spento: vedi qui sotto.`
          : this._fuoriDallaRete(pulito) ||
              "Il pannello non risponde a questo indirizzo. Controlla che sia quello giusto, che il pannello sia acceso e sulla stessa rete.",
      );
      e.perUtente = true;
      e.causa = collegamento.causa;
      throw e;
    }
    /* Che pannello e': un NSPanel va per la strada completa (root, sistema,
     * copia di sicurezza); uno Shelly o un altro display Android per quella
     * leggera, che non tocca il sistema. */
    const chi =
      typeof this.installatore.riconosci === "function"
        ? await this.installatore.riconosci(pulito).catch(() => null)
        : null;
    if (chi?.percorso === "leggero") return this._verificaLeggera(pulito, chi);
    const android =
      (await this.adb.getprop(pulito, "ro.build.version.release").catch(() => "")) || "";
    const schermo = await this._schermo(pulito).catch(() => "");
    const modello = modelloDalloSchermo(schermo);
    const root = await this.adb.root(pulito);
    const verifiche = [];
    let adatto = true;

    if (root === "0") verifiche.push({ esito: "bene", detto: "ADB acceso, accesso root" });
    else {
      verifiche.push({
        esito: "male",
        detto: "Manca l'accesso root: GdAHome OS non si puo' installare",
      });
      adatto = false;
    }

    const sistema = await this._sistemaModificabile(pulito);
    if (sistema.ok) verifiche.push({ esito: "bene", detto: "Partizione di sistema modificabile" });
    else {
      verifiche.push({
        esito: "male",
        detto: sistema.detto || "La partizione di sistema non e' modificabile",
      });
      adatto = false;
    }

    const spazio = await this._spazio(pulito);
    if (spazio.ok) verifiche.push({ esito: "bene", detto: spazio.detto });
    else verifiche.push({ esito: spazio.grave ? "male" : "giallo", detto: spazio.detto });
    if (spazio.grave) adatto = false;
    verifiche.push(this._spazioPerLaCopia());

    const webview = await this._webview(pulito);
    verifiche.push(webview);
    const viaCosa = await this._cosaAndrebbeVia(pulito, chi);
    if (viaCosa) verifiche.push(viaCosa);

    await this.adb.stacca(pulito);
    return {
      indirizzo: pulito,
      modello,
      schermo,
      android,
      adatto,
      nome: "",
      verifiche,
      famiglia: "nspanel",
      percorso: "completo",
      nomeDelModello: modello ? `NSPanel Pro ${modello}` : "NSPanel Pro",
    };
  }

  /* Su un apparecchio che non si conosce (ne' NSPanel ne' Shelly) la pulizia
   * «si tiene solo quello che serve» decide da sola cosa va via, dai nomi dei
   * pacchetti: prima di installare lo si fa vedere, provandola senza toccare
   * niente (`Installatore.cosaToglierebbe`). E' una riga della verifica, in
   * giallo: chi installa legge i nomi, e se ce n'e' uno che a quel pannello
   * serve si ferma li'. `null` se non c'e' niente da dire. */
  async _cosaAndrebbeVia(indirizzo, chi) {
    if (chi?.famiglia !== "android") return null;
    if (typeof this.installatore.cosaToglierebbe !== "function") return null;
    const prova = await this.installatore
      .cosaToglierebbe({ indirizzo, famiglia: chi.famiglia })
      .catch(() => null);
    if (!prova)
      return {
        esito: "giallo",
        detto:
          "Non sono riuscito a provare la pulizia su questo pannello: non so dirti prima quali app del produttore andrebbero via",
      };
    const nomi = prova.toglie.map((p) => p.pkg);
    if (!nomi.length) return null;
    const elenco = `${nomi.slice(0, 12).join(", ")}${nomi.length > 12 ? ` e altre ${nomi.length - 12}` : ""}`;
    return {
      esito: "giallo",
      detto:
        prova.percorso === "completo"
          ? `Questo pannello non lo conosco: l'installazione mettera' da parte ${nomi.length} app che non riconosco come necessarie (${elenco}). Guarda che non ce ne sia una che gli serve per accendersi o per la rete: «Rimetti e togli» le rimette, ma solo se il pannello si raggiunge ancora`
          : `Questo pannello non lo conosco: l'installazione spegnera' ${nomi.length} app del produttore (${elenco}). Guarda che non ce ne sia una che gli serve per accendersi o per la rete: «Rimetti e togli» le riaccende, ma solo se il pannello si raggiunge ancora`,
      app: nomi,
    };
  }

  /* La verifica di un pannello leggero (Shelly, display Android): ADB basta,
   * root non serve; Android 7 o piu' nuovo (l'app GdAHome Muro), un po' di
   * posto per le due app, una WebView recente. Niente copia di sicurezza. */
  async _verificaLeggera(pulito, chi) {
    const verifiche = [{ esito: "bene", detto: "ADB acceso: per questo pannello non serve root" }];
    let adatto = true;
    if (Number.parseInt(chi.android, 10) >= 7)
      verifiche.push({ esito: "bene", detto: `Android ${chi.android}` });
    else {
      verifiche.push({
        esito: "male",
        detto: `Android ${chi.android || "?"}: GdAHome Muro chiede Android 7 o piu' nuovo`,
      });
      adatto = false;
    }
    const spazio = await this._spazio(pulito, { root: false });
    verifiche.push({
      esito: spazio.ok ? "bene" : spazio.grave ? "male" : "giallo",
      detto: spazio.detto,
    });
    if (spazio.grave) adatto = false;
    const webview = await this._webview(pulito);
    verifiche.push(webview);
    if (webview.troppoVecchia) adatto = false;
    verifiche.push({
      esito: "bene",
      detto:
        chi.famiglia === "shelly"
          ? "Senza root: le app del produttore che non servono si copiano su Home Assistant e si spengono. Per tornare indietro si riaccendono"
          : "Senza root: il software del produttore si copia su Home Assistant e si spegne, e gira solo GdAHome. Per tornare indietro si riaccende",
    });
    verifiche.push(this._spazioPerLaCopia());
    const viaCosa = await this._cosaAndrebbeVia(pulito, chi);
    if (viaCosa) verifiche.push(viaCosa);
    if (chi.famiglia === "shelly")
      verifiche.push({
        esito: "giallo",
        detto:
          "Sullo Shelly l'app Shelly resta accesa: e' lei che comanda i rele' e legge i sensori, e senza root non la sostituisce nessuno",
      });
    await this.adb.stacca(pulito);
    return {
      indirizzo: pulito,
      modello: "",
      schermo: chi.schermo || "",
      android: chi.android || "",
      adatto,
      nome: "",
      verifiche,
      famiglia: chi.famiglia,
      percorso: "leggero",
      nomeDelModello: chi.nome || "Pannello Android",
    };
  }

  async _sistemaModificabile(indirizzo) {
    try {
      const detto = await this.adb.shell(indirizzo, "mount | grep -E ' /system | / ' | head -n1", {
        root: true,
      });
      if (/\/dev\/block\/dm-/.test(detto))
        return { ok: false, detto: "dm-verity attivo: /system non si puo' modificare" };
      return { ok: true };
    } catch (_e) {
      return { ok: false, detto: "Non riesco a leggere le partizioni" };
    }
  }

  async _spazio(indirizzo, { root = true } = {}) {
    try {
      const detto = await this.adb.shell(indirizzo, "df /data | tail -n1", { root });
      const col = detto.trim().split(/\s+/);
      /* df: … Avail … ; o in blocchi, o con la G/M. Si prende il penultimo o
       * terz'ultimo numero come «disponibile». */
      /* df: Filesystem  blocchi  usato  disponibile  uso%  montato.
       * Tolti il filesystem, l'uso% e il punto di montaggio restano tre
       * numeri — blocchi, usato, disponibile — e il disponibile e' l'ultimo. */
      const liberi = col.map((c) => leggiByte(c)).filter((n) => n != null);
      const gb = liberi.length ? liberi[liberi.length - 1] : null;
      if (gb == null) return { ok: true, detto: "Spazio: non misurato" };
      /* Sul pannello vanno solo i pezzi (una ventina di MB) e le app Sonoff
       * messe da parte: la copia di sicurezza va su Home Assistant. Prima qui
       * si chiedevano 2 GB, che sul pannello non servono. */
      const servono = 200 * 1024 * 1024;
      if (gb < servono)
        return {
          ok: false,
          grave: true,
          detto: `Poco spazio sul pannello: servono 200 MB, liberi ${mostraByte(gb)}`,
        };
      /* Con un paio di GB la copia di sicurezza si fa sul pannello in un
       * minuto, e va su Home Assistant dopo; senza, va per la rete subito. */
      if (gb < 2.2 * 1024 ** 3)
        return {
          ok: true,
          detto: `Spazio sul pannello: liberi ${mostraByte(gb)} (la copia di sicurezza andra' per la rete: piu' lenta)`,
        };
      return {
        ok: true,
        detto: `Spazio sul pannello: liberi ${mostraByte(gb)} (la copia di sicurezza si fa sul pannello, in un minuto)`,
      };
    } catch (_e) {
      return { ok: true, detto: "Spazio sul pannello: non misurato" };
    }
  }

  /* Il posto per la copia di sicurezza, su Home Assistant (/share). Quanto
   * serve davvero si sa solo leggendo le partizioni, all'installazione: qui
   * si avvisa se e' chiaramente poco. */
  _spazioPerLaCopia() {
    const liberi = this.installatore.spazioLibero?.(this.installatore.copie);
    if (liberi == null)
      return { esito: "giallo", detto: "Spazio per la copia su Home Assistant: non misurato" };
    /* Si salvano solo system e oem (`DA_SALVARE`), compresse: finita la copia
     * restano poche centinaia di MB. Mentre si copia, per stare larghi, si
     * chiede il posto delle partizioni intere: su un NSPanel fino a ~2 GB.
     * Prima qui c'era «ne servono 2-4 GB», di quando si copiava tutto. */
    if (liberi < 2 * 1024 ** 3)
      return {
        esito: "giallo",
        detto: `Spazio per la copia su Home Assistant: liberi ${mostraByte(liberi)}; durante la copia ne servono fino a ~2 GB (poi, compressa, poche centinaia di MB)`,
      };
    return {
      esito: "bene",
      detto: `Spazio per la copia su Home Assistant: liberi ${mostraByte(liberi)} (la copia, compressa, ne occupa poche centinaia di MB)`,
    };
  }

  /* La WebView che disegnera' la plancia, e la sua versione. Prima quella che
   * dice Android (`dumpsys webviewupdate`); se non la dice — su Android 7 non
   * sempre — la versione dei pacchetti che possono fare da WebView. La plancia
   * chiede la 108 o piu' nuova: una piu' vecchia si aggiorna solo se l'add-on
   * porta la WebView (`webview.apk`), se no il pannello non va. */
  async _webview(indirizzo) {
    const PACCHETTI = ["com.google.android.webview", "com.android.webview", "com.android.chrome"];
    let detto = "";
    try {
      detto = String(
        await this.adb.shell(
          indirizzo,
          /* I pacchetti: i soliti, e quelli che sul pannello si chiamano
           * «webview» o «chrome» (un produttore puo' averla chiamata a modo
           * suo). `versionName` arriva rientrato: si toglie lo spazio. */
          `dumpsys webviewupdate 2>/dev/null; echo "scelta: $(settings get global webview_provider 2>/dev/null)"; for p in ${PACCHETTI.join(" ")} $(pm list packages 2>/dev/null | sed -n 's/^package://p' | grep -iE 'webview|chrome'); do v=$(dumpsys package $p 2>/dev/null | grep -m1 versionName | tr -d ' '); [ -n "$v" ] && echo "pacchetto: $p $v"; done`,
          { root: false },
        ),
      );
    } catch (_e) {
      return { esito: "giallo", detto: "Versione della WebView non letta" };
    }
    let nome = "";
    let grande = 0;
    const m = /(?:current|preferred) webview package[^\n]*?\(([\w.]+),\s*(\d+)\./i.exec(detto);
    if (m) {
      nome = m[1];
      grande = Number(m[2]);
    } else {
      const pacchetti = [...detto.matchAll(/^pacchetto: (\S+)\s+versionName=(\d+)\./gm)].map(
        (x) => ({
          nome: x[1],
          grande: Number(x[2]),
        }),
      );
      const scelta = /^scelta: (\S+)/m.exec(detto)?.[1] || "";
      const uno =
        pacchetti.find((p) => p.nome === scelta) ||
        pacchetti.find((p) => p.nome !== "com.android.chrome") ||
        pacchetti[0];
      if (uno) ({ nome, grande } = uno);
    }
    if (!grande) {
      /* Cosa ha detto il pannello, in breve: per capire perche' non si legge. */
      const indizio = String(detto)
        .split("\n")
        .map((r) => r.trim())
        .filter((r) => r && !/^scelta: (null)?$/.test(r))
        .slice(0, 2)
        .join(" / ")
        .slice(0, 160);
      return {
        esito: "giallo",
        detto: `Versione della WebView non letta${indizio ? ` (il pannello dice: ${indizio})` : " (il pannello non dice niente)"}`,
      };
    }
    const chi = nome ? ` (${nome})` : "";
    if (grande < 108) {
      if (this.installatore.webviewDaMettere?.())
        return {
          esito: "giallo",
          detto: `WebView ${grande}${chi}: si aggiorna durante l'installazione`,
          webviewVecchia: true,
        };
      return {
        esito: "male",
        detto: `WebView ${grande}${chi}: la plancia chiede la 108 o piu' nuova. Metti l'APK di una WebView recente (per Android 7 la 119) in /share/gdahome-os/webview.apk e ricontrolla: l'installazione la mette`,
        webviewVecchia: true,
        troppoVecchia: true,
      };
    }
    return { esito: "bene", detto: `WebView ${grande}${chi}` };
  }

  /* ─── I lavori ─── */

  _lavoro(id, titolo, nomiDeiPassi) {
    const lavoro = {
      titolo,
      passi: nomiDeiPassi.map((p) => ({
        nome: typeof p === "string" ? p : p.nome,
        dettaglio: typeof p === "string" ? "" : p.dettaglio || "",
        stato: "dopo",
      })),
      finito: false,
      errore: "",
      iniziatoIl: this.adesso(),
    };
    this.lavori.set(id, lavoro);
    /* Un lavoro sul pannello ha la precedenza sulla copia di sicurezza che
     * viaggia in sottofondo: sul Wi-Fi lento dell'86 si dividevano la linea,
     * e l'app da installare andava a 0,1 MB/s. La copia si ferma, e riparte
     * da sola a lavoro finito. */
    this._mettiInPausaLaCopia(id);
    return {
      /* Segna il passo `i` «in corso», con un eventuale dettaglio e percento. */
      passo: (i, dettaglio, percento) => {
        for (let k = 0; k < i; k += 1) lavoro.passi[k].stato = "fatto";
        if (lavoro.passi[i]) {
          lavoro.passi[i].stato = "adesso";
          if (dettaglio != null) lavoro.passi[i].dettaglio = dettaglio;
          if (percento != null) lavoro.passi[i].percento = percento;
        }
      },
      finito: () => {
        lavoro.passi.forEach((p) => {
          if (p.stato !== "male") p.stato = "fatto";
        });
        lavoro.finito = true;
        this._presi?.get(id)?.lascia?.();
      },
      male: (i, messaggio) => {
        if (lavoro.passi[i]) lavoro.passi[i].stato = "male";
        lavoro.errore = messaggio;
        lavoro.finito = true;
        this._presi?.get(id)?.lascia?.();
      },
      oggetto: lavoro,
    };
  }

  /* Installa GdAHome OS su un pannello nuovo. Torna subito con l'id del
   * pannello creato; il lavoro va avanti per conto suo e la console lo segue. */
  async installa({ indirizzo, nome = "", plancia = "", utente = "" }) {
    if (!this._premium()) {
      const e = new Error("La plancia a muro fa parte di GdAHome Premium.");
      e.perUtente = true;
      throw e;
    }
    const pulito = indirizzoPulito(indirizzo);
    if (!pulito) {
      const e = new Error("L'indirizzo non va bene.");
      e.perUtente = true;
      throw e;
    }
    /* Un pannello gia' in elenco a questo indirizzo si riusa; se no, nuovo. */
    let pannello = this.archivio.dati.pannelli.find((u) => u.indirizzo === pulito);
    const nuovo = !pannello;
    if (nuovo)
      pannello = { id: idNuovo(), indirizzo: pulito, nome, stato: "sonoff", natoIl: this.adesso() };
    /* Da qui il pannello e' di questa installazione, fino alla fine: se ci
     * si sta gia' lavorando lo si dice prima di cambiargli qualcosa. */
    const lascia = this._prendi(pannello.id, "l'installazione");
    if (nuovo) this.archivio.dati.pannelli.push(pannello);
    if (nome) pannello.nome = nome;
    if (plancia) pannello.plancia = this._nomeDellaPlancia(plancia);
    if (utente) pannello.utente = utente;
    pannello.planciaId = plancia || pannello.planciaId;
    /* La strada: completa (NSPanel) o leggera (Shelly, display Android). Si
     * guarda il pannello, non quello che dice la console. */
    let chi = null;
    try {
      chi =
        typeof this.installatore.riconosci === "function" &&
        (await this.adb.connetti?.(pulito).catch(() => false))
          ? await this.installatore.riconosci(pulito).catch(() => null)
          : null;
    } catch (errore) {
      lascia();
      throw errore;
    }
    if (chi) {
      pannello.percorso = chi.percorso;
      pannello.famiglia = chi.famiglia;
      pannello.nomeDelModello = chi.nome;
    }
    this._salva();

    const leggero = pannello.percorso === "leggero";
    const passi = leggero
      ? this._lavoro(pannello.id, "Installazione in corso…", [
          { nome: "Verifica", dettaglio: "" },
          { nome: "Copia del software", dettaglio: "le app del produttore, su Home Assistant" },
          { nome: "Installazione", dettaglio: "GdAHome, e il software del produttore spento" },
          { nome: "Abbinamento", dettaglio: "con la casa" },
          { nome: "Avvio", dettaglio: "il pannello apre GdAHome" },
        ])
      : this._lavoro(pannello.id, "Copia di sicurezza in corso…", [
          { nome: "Verifica", dettaglio: "" },
          { nome: "Copia di sicurezza", dettaglio: "" },
          { nome: "Installazione", dettaglio: "GdAHome OS, app GdAHome Muro, animazione d'avvio" },
          { nome: "Abbinamento", dettaglio: "con la casa" },
          { nome: "Riavvio", dettaglio: "il pannello si accende con GdAHome" },
        ]);

    /* Il lavoro gira da solo: non si aspetta che finisca per rispondere alla
     * console. Gli errori finiscono nel lavoro, che la console mostra. */
    this._esegui(pannello, passi)
      .catch((errore) => {
        passi.oggetto.errore = messaggioDi(errore);
        passi.oggetto.finito = true;
      })
      .finally(lascia);
    return { id: pannello.id };
  }

  async _esegui(pannello, passi) {
    const leggero = pannello.percorso === "leggero";
    /* Il riavvio alla fine dell'installazione («Riavvio: il pannello si
     * accende con GdAHome») si vede con la stessa barra del tasto «Riavvia»,
     * dentro il suo passo (il quinto). Le fasi le dice l'installatore, che
     * quel riavvio lo fa e lo aspetta per conto suo. */
    const segui = (fase, dati = {}) => this._faseDelRiavvio(pannello, passi.oggetto, fase, dati, 4);
    const esito = await this.installatore[leggero ? "installaLeggero" : "installa"]({
      indirizzo: pannello.indirizzo,
      planciaId: pannello.planciaId,
      utente: pannello.utente,
      nome: pannello.nome,
      avanti: ({ passo, dettaglio, percento }) => passi.passo(passo, dettaglio, percento),
      /* Un nuovo tentativo riusa la copia di sicurezza di quello prima. */
      fotoDiPrima: pannello.copiaDaPortare || null,
      copiaDiPrima: leggero ? "" : pannello.copia || "",
      segui,
    });
    /* Un riavvio rimasto a meta' (un errore inatteso dell'installatore) non
     * resta a girare nella barra. */
    if (esito.errore || esito.avviso) passi.oggetto.seguito?.fermo(esito.errore || esito.avviso);
    if (esito.errore) {
      passi.male(esito.passoRotto ?? 0, esito.errore);
      /* Anche a meta' strada: cosa e' stato spento e dove sta la copia, per
       * poter tornare indietro. */
      if (esito.casaDiPrima) pannello.casaDiPrima = esito.casaDiPrima;
      if (esito.spente) pannello.spente = esito.spente;
      if (esito.copia) pannello.copia = esito.copia;
      if (esito.copiaDaPortare) pannello.copiaDaPortare = esito.copiaDaPortare;
      pannello.stato = "errore";
      pannello.errore = esito.errore;
      this._salva();
      this._portaLaCopia(pannello);
      return;
    }
    pannello.stato = "pronto";
    pannello.acceso = true;
    pannello.os = esito.os || pannello.os;
    pannello.app = esito.app || pannello.app;
    pannello.modello = esito.modello || pannello.modello;
    if (esito.versioni) pannello.versioni = esito.versioni;
    pannello.schermo = esito.schermo || pannello.schermo;
    pannello.dispositivo = esito.dispositivo || pannello.dispositivo;
    pannello.ritocco = esito.ritocco ?? pannello.ritocco;
    if (esito.casaDiPrima) pannello.casaDiPrima = esito.casaDiPrima;
    if (esito.spente) pannello.spente = esito.spente;
    if (esito.copia) pannello.copia = esito.copia;
    if (esito.copiaDaPortare) pannello.copiaDaPortare = esito.copiaDaPortare;
    if (esito.nomeDelModello) pannello.nomeDelModello = esito.nomeDelModello;
    if (esito.abbinatoIl) pannello.abbinatoIl = esito.abbinatoIl;
    pannello.errore = "";
    pannello.vistoIl = this.adesso();
    this._nomeAlDispositivo(pannello);
    /* Installato, ma non entrato nella casa: si dice, e il giro degli
     * aggiornamenti riprova l'abbinamento da solo. */
    pannello.avviso = esito.avviso || "";
    if (esito.avviso) pannello.aggiornabile = true;
    this._salva();
    if (esito.avviso) {
      /* GdAHome OS e' a posto: i passi sono fatti, tranne l'abbinamento,
       * che dice cosa succede adesso. */
      const rotto = esito.passoRotto ?? 3;
      passi.oggetto.passi.forEach((p) => (p.stato = "fatto"));
      if (passi.oggetto.passi[rotto])
        passi.oggetto.passi[rotto].dettaglio = "non e' entrato nella casa: riprovo da solo";
      passi.male(rotto, esito.avviso);
      this._portaLaCopia(pannello);
      return;
    }
    passi.finito();
    /* La copia di sicurezza e' sul pannello: ora, a GdAHome acceso, va su
     * Home Assistant per conto suo. */
    this._portaLaCopia(pannello);
    /* E il logo GdAHome all'accensione al posto di quello SONOFF. */
    this._ilLogoGdAHome(pannello);
    /* Il lavoro finito resta un attimo a schermo, poi sparisce dal prossimo
     * elenco: la riga torna quella normale, accesa. */
    setTimeout(() => {
      const l = this.lavori.get(pannello.id);
      if (l && l.finito && !l.errore) this.lavori.delete(pannello.id);
    }, 8000).unref?.();
  }

  /* La copia di sicurezza fotografata sul pannello (`copiaDaPortare`) va su
   * Home Assistant in sottofondo: chi installa non la aspetta. La console ne
   * vede l'avanzamento (`viaggio`). Se il pannello si riavvia o si spegne a
   * meta', si riprova fra qualche minuto, e poi a ogni giro. Una sola per
   * pannello alla volta. */
  _mettiInPausaLaCopia(id) {
    if (!this._inViaggio?.has(id)) return;
    const pannello = this._trova(id);
    this._inPausa ??= new Set();
    this._inPausa.add(id);
    if (pannello && typeof this.installatore.fermaLaCopia === "function")
      this.installatore.fermaLaCopia(pannello.indirizzo).catch(() => {});
  }

  _alLavoro(id) {
    const l = this.lavori.get(id);
    return Boolean(l && !l.finito);
  }

  /* Sul pannello si sta lavorando: un lavoro coi suoi passi non finito, o
   * un'analisi o il logo (`_presi`). Un lavoro **finito** resta a schermo per
   * chi guarda — «tornato in 47 s», o un aggiornamento fermo col suo perche'
   * — ma non tiene fermo niente. Prima un aggiornamento andato male restava
   * «occupato» fino al riavvio dell'add-on: il giro dopo saltava quel
   * pannello per sempre, e al tasto «Aggiorna» del pannello si rispondeva
   * «gia' avviato» senza fare niente. */
  _occupato(id) {
    if (this._presi?.has(id)) return true;
    const l = this.lavori.get(id);
    return Boolean(l && !l.finito);
  }

  /* ─── Un lavoro alla volta per pannello ───
   *
   * Aggiornare, riavviare, analizzare, cambiare il logo, rimettere Sonoff:
   * sullo stesso pannello non se ne fanno due insieme. Non e' una cortesia:
   * un'analisi finisce staccando il collegamento di adb, e staccato a meta'
   * di una copia la copia cade; un riavvio mentre si scrive il logo
   * dell'accensione lascia la partizione a meta'. Prima lo sapevano solo i
   * lavori coi passi (`lavori`), e solo il riavvio guardava: l'analisi e il
   * logo non erano «lavori», e un secondo «Aggiorna» prendeva il posto del
   * primo, che continuava a girare.
   *
   * `_prendi(id, cosa)` torna la funzione che lo lascia (una volta sola), o
   * lancia la frase per chi ha premuto: cosa c'e' in corso. */
  _prendi(id, cosa) {
    this._presi ??= new Map();
    const gia = this._presi.get(id);
    if (gia) {
      const e = new Error(
        `Sul pannello c'e' gia' un lavoro in corso (${gia.cosa}): aspetta che finisca.`,
      );
      e.perUtente = true;
      e.causa = "occupato";
      throw e;
    }
    const mio = { cosa, dal: this.adesso(), attese: [] };
    this._presi.set(id, mio);
    /* `lascia` sta anche sul pannello preso: un lavoro coi passi lo lascia
     * nell'istante in cui si segna finito (`_lavoro`), cosi' chi lo vede
     * finito a schermo puo' subito farne partire un altro. */
    mio.lascia = () => {
      if (this._presi.get(id) !== mio) return;
      this._presi.delete(id);
      for (const fatto of mio.attese) fatto();
    };
    return mio.lascia;
  }

  /* Quando il pannello e' libero: subito, se lo e' gia'. Per i lavori che
   * l'add-on fa da solo dopo un altro (il logo dopo un'installazione), che
   * aspettano il loro turno invece di sentirsi dire di no. */
  _quandoLibero(id) {
    const preso = this._presi?.get(id);
    if (!preso) return Promise.resolve();
    return new Promise((fatto) => {
      preso.attese.push(fatto);
    }).then(() => this._quandoLibero(id));
  }

  _portaLaCopia(pannello, { riprova = 10 * 60_000, attesa = 60_000 } = {}) {
    if (!pannello?.copiaDaPortare || typeof this.installatore.portaLaCopia !== "function")
      return null;
    this._inViaggio ??= new Map();
    const gia = this._inViaggio.get(pannello.id);
    if (gia) return gia.lavoro;
    /* Mentre sul pannello si lavora, la copia aspetta il suo turno. */
    if (this._alLavoro(pannello.id)) {
      if (attesa)
        setTimeout(() => this._portaLaCopia(pannello, { riprova, attesa }), attesa).unref?.();
      return null;
    }
    const viaggio = { percento: 0, detto: "", errore: "" };
    const lavoro = this.installatore
      .portaLaCopia({
        indirizzo: pannello.indirizzo,
        nome: pannello.nome || pannello.indirizzo,
        foto: pannello.copiaDaPortare,
        avanti: (detto, percento) => {
          viaggio.detto = detto || "";
          if (percento != null) viaggio.percento = percento;
        },
      })
      .catch((e) => ({ errore: messaggioDi(e) }))
      .then((esito) => {
        if (esito.dir) {
          pannello.copia = esito.dir;
          delete pannello.copiaDaPortare;
          delete pannello.copiaNonArrivata;
        } else if (esito.persa) {
          delete pannello.copiaDaPortare;
          pannello.copiaNonArrivata = esito.errore;
        } else {
          pannello.copiaNonArrivata = esito.errore || "non arrivata";
        }
        this._salva();
        return esito;
      })
      .finally(() => {
        this._inViaggio.delete(pannello.id);
        /* Fermata per far posto a un lavoro: riparte quando quello finisce,
         * senza contare come un tentativo andato male. */
        if (this._inPausa?.delete(pannello.id)) {
          if (pannello.copiaDaPortare) {
            delete pannello.copiaNonArrivata;
            this._salva();
            this._portaLaCopia(pannello, { riprova, attesa });
          }
          return;
        }
        /* Non arrivata: si riprova presto, poche volte; poi ci pensa il giro. */
        if (pannello.copiaDaPortare && riprova) {
          this._riprove ??= new Map();
          const volte = (this._riprove.get(pannello.id) || 0) + 1;
          this._riprove.set(pannello.id, volte);
          if (volte <= 6)
            setTimeout(() => this._portaLaCopia(pannello, { riprova }), riprova).unref?.();
        }
      });
    this._inViaggio.set(pannello.id, { viaggio, lavoro });
    return lavoro;
  }

  _nomeDellaPlancia(id) {
    /* L'elenco delle plance le chiama per `profilo` e le mostra col `titolo`. */
    const una = this.plance?.elenco?.()?.find?.((p) => p.profilo === id);
    return una ? una.titolo || una.profilo : id;
  }

  /* ─── Le azioni su un pannello gia' GdAHome ─── */

  async azione(id, cosa) {
    const pannello = this._trova(id);
    if (!pannello) {
      const e = new Error("Pannello non trovato.");
      e.perUtente = true;
      throw e;
    }
    if (cosa === "aggiorna") return this._aggiorna(pannello);
    if (cosa === "riavvia") return this._riavvia(pannello);
    if (cosa === "analisi") {
      const lascia = this._prendi(pannello.id, "l'analisi");
      return this._analisi(pannello).finally(lascia);
    }
    /* L'analisi in sottofondo: con la misura della rete dura un paio di
     * minuti, e una richiesta tenuta aperta tanto cade per strada («Failed
     * to fetch»). «analizza» la fa partire, «rapporto» dice a che punto e'. */
    if (cosa === "analizza") return this._analizza(pannello);
    if (cosa === "rapporto") return this._rapporto(pannello);
    if (cosa === "sonoff") return this._sonoff(pannello);
    /* Il logo dell'accensione: metterlo, capovolgerlo, rimettere SONOFF. In
     * sottofondo come l'analisi — copia, scrittura e rilettura su un Wi-Fi
     * lento sono minuti — e «logostato» dice a che punto e'. */
    const delLogo = { logo: "gdahome", logogira: "gira", logovia: "sonoff" }[cosa];
    if (delLogo) return this._ilLogo(pannello, delLogo);
    if (cosa === "logostato") return this._statoDelLogo(pannello);
    const e = new Error("Azione sconosciuta.");
    e.perUtente = true;
    throw e;
  }

  /* Da che strada parla con la casa: dentro casa, o dal centralino (da
   * internet, che allunga ogni comando). Detto in chiaro per l'analisi. */
  _comeECollegato(pannello) {
    if (!pannello.dispositivo) return "nessun dispositivo abbinato";
    if (typeof this.collegamenti !== "function") return "(non si sa)";
    const fili = this.collegamenti(pannello.dispositivo) || [];
    if (!fili.length) return "non collegato adesso";
    return fili
      .map(
        (f) =>
          `${f.daCasa ? "dentro casa" : "da fuori (centralino)"} · da ${f.da} · ultimo segno ${f.vistoSecondiFa} s fa` +
          /* Il setaccio degli stati (`setaccio.js`), se il pannello l'ha
           * chiesto: quante entita' mostra, e quanti cambi sono passati, si
           * sono tenuti e sono partiti dopo. Spento o mai chiesto: niente. */
          (f.setaccio
            ? ` · stati al muro: ${f.setaccio.entita} entita' e ${f.setaccio.domini} domini, ` +
              `${f.setaccio.passati} passati subito, ${f.setaccio.tenuti} tenuti ` +
              `(${f.setaccio.lasciati} partiti dopo, ${f.setaccio.tenutiAdesso} in attesa)`
            : ""),
      )
      .join("\n");
  }

  /* Il pannello e' entrato nella casa? Il suo dispositivo si e' fatto vedere
   * dopo l'abbinamento. `null` se non si puo' sapere: senza casa da guardare,
   * o un dispositivo che non c'e' piu' — tolto a mano dalla console, e allora
   * non lo si rimette dentro di nascosto. */
  _abbinato(pannello) {
    if (!pannello.dispositivo || typeof this.dispositivi?.elenco !== "function") return null;
    const uno = this.dispositivi.elenco().find((d) => d.id === pannello.dispositivo);
    if (!uno) return null;
    const dal = Number(pannello.abbinatoIl) || Number(uno.natoIl) || 0;
    return Number(uno.vistoIl) > dal;
  }

  /* C'e' da fare qualcosa sul pannello? Pezzi piu' nuovi, il ritocco di
   * Sonoff da rifare, o un abbinamento mai arrivato. */
  _daSistemare(pannello, sul, pezzi) {
    return (
      this.installatore.daAggiornare(sul, pezzi).length > 0 ||
      (pannello.percorso !== "leggero" && (Number(pannello.ritocco) || 0) < RITOCCO) ||
      this._abbinato(pannello) === false
    );
  }

  async _aggiorna(pannello) {
    const lascia = this._prendi(pannello.id, "l'aggiornamento");
    const riabbina = this._abbinato(pannello) === false;
    const leggero = pannello.percorso === "leggero";
    /* A che passo si e' arrivati: un errore si segna li', non sempre sul
     * primo («App GdAHome Muro» in rosso per una pulizia andata male). */
    let ultimo = 0;
    const passi = this._lavoro(pannello.id, "Aggiornamento…", [
      "App GdAHome Muro",
      "GdAHome OS",
      leggero
        ? { nome: "Impostazioni", dettaglio: "schermata home e schermo acceso" }
        : { nome: "Pulizia", dettaglio: "quello che resta di Sonoff" },
      ...(riabbina ? [{ nome: "Abbinamento", dettaglio: "con la casa" }] : []),
    ]);
    const finito = this.installatore
      .aggiorna({
        indirizzo: pannello.indirizzo,
        percorso: pannello.percorso || "completo",
        avanti: ({ passo, dettaglio, percento }) => {
          if (Number.isInteger(passo)) ultimo = passo;
          passi.passo(passo, dettaglio, percento);
        },
        abbina: riabbina
          ? {
              dispositivo: pannello.dispositivo,
              nome: pannello.nome,
              utente: pannello.utente,
              planciaId: pannello.planciaId,
            }
          : null,
      })
      .then((esito) => {
        if (esito.errore) return passi.male(ultimo, esito.errore);
        pannello.app = esito.app || pannello.app;
        pannello.os = esito.os || pannello.os;
        if (esito.versioni) pannello.versioni = esito.versioni;
        if (esito.ritocco) pannello.ritocco = esito.ritocco;
        if (esito.dispositivo) pannello.dispositivo = esito.dispositivo;
        if (esito.abbinatoIl) pannello.abbinatoIl = esito.abbinatoIl;
        pannello.avviso = esito.avviso || "";
        pannello.aggiornabile = Boolean(esito.avviso) || !esito.ritocco;
        pannello.aggiornatoIl = this.adesso();
        this._salva();
        if (esito.avviso) return void passi.male(3, esito.avviso);
        passi.finito();
        /* Solo se a schermo c'e' ancora questo lavoro: non uno partito dopo. */
        setTimeout(() => {
          if (this.lavori.get(pannello.id) === passi.oggetto) this.lavori.delete(pannello.id);
        }, 5000).unref?.();
        /* Anche dopo un aggiornamento: e' il modo in cui il logo arriva sui
         * pannelli installati prima che ci fosse. A pannello lasciato. */
        lascia();
        this._ilLogoGdAHome(pannello);
      })
      .catch((e) => passi.male(ultimo, messaggioDi(e)))
      .finally(lascia);
    return { avviato: true, finito };
  }

  /* ─── Gli aggiornamenti che arrivano da soli ───
   *
   * Un add-on nuovo porta con se' GdAHome OS e l'app GdAHome Muro piu' nuovi
   * (`/app/muro`, con `versioni.json`). Questo giro chiede a ogni pannello
   * gia' GdAHome che versioni ha, e quelli indietro li aggiorna installando
   * sopra: stessa firma, quindi restano dati, abbinamento e impostazioni.
   * Un pannello spento o fuori casa non e' un errore: si riprova al giro dopo,
   * e intanto la console lo mostra con «aggiornamento pronto». */
  async controllaGliAggiornamenti({ installaDaSolo = true } = {}) {
    const pezzi = this.installatore.versioniDeiPezzi?.();
    if (!pezzi) return { controllati: 0, aggiornati: 0 };
    let controllati = 0;
    let aggiornati = 0;
    for (const pannello of this.archivio.dati.pannelli) {
      this._nomeAlDispositivo(pannello);
      if (pannello.stato !== "pronto" || this._occupato(pannello.id)) {
        /* Anche un'installazione andata male puo' aver lasciato la copia. */
        if (pannello.copiaDaPortare && !this._occupato(pannello.id)) this._portaLaCopia(pannello);
        continue;
      }
      /* Se il router gli ha dato un altro indirizzo, si bussa a quello. */
      this._seguiLIndirizzo(pannello);
      const prova = await this.adb.provaCollegamento(pannello.indirizzo).catch(() => null);
      pannello.acceso = Boolean(prova?.ok);
      if (!prova?.ok) continue;
      controllati += 1;
      pannello.vistoIl = this.adesso();
      /* Una copia di sicurezza rimasta sul pannello riparte da qui. */
      if (pannello.copiaDaPortare) {
        this._riprove?.delete(pannello.id);
        this._portaLaCopia(pannello);
      }
      const sul = await this.installatore.versioniSulPannello(pannello.indirizzo);
      pannello.versioni = sul;
      if (sul.os?.nome) pannello.os = sul.os.nome;
      if (sul.muro?.nome) pannello.app = sul.muro.nome;
      pannello.aggiornabile = this._daSistemare(pannello, sul, pezzi);
      if (pannello.aggiornabile && installaDaSolo) {
        let lavoro = null;
        try {
          lavoro = await this._aggiorna(pannello);
        } catch (_e) {
          /* Mentre lo si guardava qualcuno ci ha messo le mani (un riavvio,
           * un'analisi): l'aggiornamento resta «pronto», al giro dopo. */
          continue;
        }
        await lavoro.finito;
        /* Contato solo se e' andato: uno fermo a meta' non e' «aggiornato». */
        if (!this.lavori.get(pannello.id)?.errore) aggiornati += 1;
      }
      /* E il logo dell'accensione, se non e' ancora il nostro. */
      if (installaDaSolo) await this._ilLogoGdAHome(pannello);
      await this._staccaSeLibero(pannello);
    }
    this._salva();
    return { controllati, aggiornati };
  }

  /* Finito di guardare un pannello, il collegamento di adb si chiude — se
   * nessun altro lo sta usando (un lavoro, la copia di sicurezza in viaggio).
   * Il giro lo lasciava aperto, per ore: al primo inciampo del Wi-Fi il
   * server di adb lo segnava «offline» e se lo teneva, e il primo lavoro
   * chiesto dopo trovava quello invece di un collegamento nuovo (vedi
   * `Adb.provaCollegamento`). Chiuso qui, ogni lavoro parte da capo. */
  async _staccaSeLibero(pannello) {
    if (this._occupato(pannello.id) || this._inViaggio?.has(pannello.id)) return;
    await this.adb.stacca?.(pannello.indirizzo)?.catch?.(() => {});
  }

  /* Il giro: poco dopo l'avvio — un add-on appena aggiornato porta pezzi
   * nuovi — e poi ogni tante ore. Non tiene sveglio il processo. */
  avviaIlGiro({ primaDopo = 2 * 60_000, ogni = 6 * 60 * 60_000, guardia = 30_000 } = {}) {
    const giro = () =>
      this.controllaGliAggiornamenti().catch(() => {
        /* Un giro andato male non ferma i successivi. */
      });
    setTimeout(giro, primaDopo).unref?.();
    setInterval(giro, ogni).unref?.();
    /* E il guardiano dell'accensione dello Shelly, ogni mezzo minuto. */
    setInterval(() => this.guardaLeAccensioni().catch(() => {}), guardia).unref?.();
  }

  /* ─── Il guardiano dell'accensione dello Shelly ───
   *
   * Lo Shelly Wall Display, all'accensione, ferma GdAHome
   * (`Installatore.riportaDopoLAccensione`): qui si guardano i pannelli
   * leggeri abbinati che non sono collegati alla casa, e a quelli col
   * software dello Shelly si riapre GdAHome. Uno alla volta, mai durante un
   * lavoro. Per ogni pannello si ricorda l'accensione (`boot_id`), quante
   * volte la si e' riaperta, e se poi GdAHome si e' collegata: da li', per
   * quell'accensione, non si tocca piu' niente — chi apre lo Shelly apposta
   * non viene riportato indietro. */
  async guardaLeAccensioni() {
    if (this._guardando) return [];
    this._guardando = true;
    this._accensioni ??= new Map();
    const fatti = [];
    try {
      for (const pannello of this.archivio.dati.pannelli) {
        if (pannello.percorso !== "leggero" || pannello.stato !== "pronto" || !pannello.dispositivo)
          continue;
        if (this._occupato(pannello.id) || this._inViaggio?.has(pannello.id)) continue;
        const ricordo = this._accensioni.get(pannello.id);
        const { acceso } = this._accesoAdesso(pannello);
        if (acceso !== false) {
          /* Collegato: per questa accensione il lavoro e' fatto. */
          if (acceso === true && ricordo) ricordo.collegato = true;
          continue;
        }
        if (typeof this.installatore?.riportaDopoLAccensione !== "function") continue;
        /* Non si bussa al pannello ogni mezzo minuto per niente: dopo un
         * «non e' uno Shelly» o un «basta» si riguarda piu' in la'. */
        this._guardaDopo ??= new Map();
        if (this.adesso() < (this._guardaDopo.get(pannello.id) || 0)) continue;
        const { esito, avvio } = await this.installatore.riportaDopoLAccensione(
          pannello.indirizzo,
          {
            volteGia: (quale) =>
              ricordo && ricordo.avvio === quale
                ? ricordo.collegato
                  ? Infinity
                  : ricordo.volte
                : 0,
          },
        );
        if (esito === "riportata") {
          const stesso = ricordo && ricordo.avvio === avvio;
          this._accensioni.set(pannello.id, {
            avvio,
            volte: stesso ? ricordo.volte + 1 : 1,
            collegato: false,
          });
          console.info(
            `[pannelli] ${pannello.nome || pannello.id}: lo Shelly si era ripreso lo schermo all'accensione, riaperta GdAHome`,
          );
          fatti.push(pannello.id);
        }
        this._guardaDopo.set(pannello.id, this.adesso() + (PAUSA_DEL_GUARDIANO[esito] || 0));
        if (esito !== "irraggiungibile") await this._staccaSeLibero(pannello);
      }
    } finally {
      this._guardando = false;
    }
    return fatti;
  }

  /* ─── Il riavvio seguito ───
   *
   * «Riavvia» non e' piu' un comando e via: e' un lavoro, con le sue fasi e la
   * sua barra (`il-riavvio-del-pannello.js`), che gira qui nell'add-on e non
   * nella console — chi la chiude e la riapre trova il punto giusto — e che
   * dice alla fine «il pannello e' tornato in 47 s». Uno per pannello: chi lo
   * chiede di nuovo mentre gira riceve quello in corso. Torna subito; la fine
   * e' in `finito` (non va alla console) e il momento in cui il pannello e'
   * andato giu' in `giu`. */
  _riavvia(pannello) {
    const gia = this.lavori.get(pannello.id);
    if (gia && !gia.finito) {
      if (gia.tipo === "riavvio")
        return conLeAttese({ avviato: true, gia: true }, gia.seguito?.attese);
      const e = new Error("Sul pannello c'e' gia' un lavoro in corso: aspetta che finisca.");
      e.perUtente = true;
      throw e;
    }
    /* E nemmeno durante un'analisi o mentre si scrive il logo dell'accensione
     * (che non sono lavori coi passi): un riavvio a meta' di quella scrittura
     * lascerebbe la partizione del logo a meta'. */
    const lascia = this._prendi(pannello.id, "il riavvio");
    const passi = this._lavoro(pannello.id, "Riavvio…", [
      { nome: "Si spegne", dettaglio: "" },
      { nome: "Android si accende", dettaglio: "" },
      { nome: "GdAHome si apre", dettaglio: "" },
    ]);
    passi.oggetto.tipo = "riavvio";
    const seguito = this._nuovoRiavvio(pannello, passi.oggetto, null);
    passi.passo(0, "mando il riavvio e aspetto che si spenga");
    let giu;
    const andatoGiu = new Promise((fatto) => (giu = fatto));
    const prima = seguito.quandoCambia;
    seguito.quandoCambia = (r) => {
      prima(r);
      if (r.fase !== "spegne") giu(r.fase === "fermo" ? { errore: r.errore } : { fatto: true });
    };
    const finito = seguiIlRiavvio({
      adb: this.adb,
      indirizzo: pannello.indirizzo,
      riavvio: seguito,
      manda: ({ visto }) => this.installatore.riavvia({ indirizzo: pannello.indirizzo, visto }),
      tornata: (soglia) => this._rientratoDopo(pannello, soglia),
      adesso: this.adesso,
      dorme: this.dorme,
      pausa: this.riavvio?.pausa ?? PAUSA_DEI_CONTROLLI,
      scadenza: this.riavvio?.scadenza ?? SCADENZA_DI_UNA_FASE,
    })
      .catch((errore) => seguito.fermo(messaggioDi(errore)))
      .then(() => seguito.vista())
      .finally(async () => {
        /* Il collegamento con cui lo si e' guardato tornare non resta aperto. */
        if (!this._inViaggio?.has(pannello.id))
          await this.adb.stacca?.(pannello.indirizzo)?.catch?.(() => {});
        lascia();
      });
    seguito.attese = { finito, giu: andatoGiu };
    return conLeAttese({ avviato: true }, seguito.attese);
  }

  /* Un riavvio seguito nuovo, attaccato al lavoro (non si vede nel lavoro
   * cosi' com'e': all'elenco va la sua `vista()`). I passi del lavoro gli
   * vanno dietro, cosi' anche chi guarda solo i passi — la mattonella della
   * Casa — sa a che punto e'. `passo`: in quale passo del lavoro sta, se il
   * lavoro e' piu' grande del riavvio (l'installazione). */
  _nuovoRiavvio(pannello, lavoro, passo) {
    const seguito = new IlRiavvio({
      adesso: this.adesso,
      stima: stimaDelPannello(pannello),
      passo,
    });
    Object.defineProperty(lavoro, "seguito", {
      value: seguito,
      enumerable: false,
      writable: true,
      configurable: true,
    });
    seguito.quandoCambia = (r) => this._passiDelRiavvio(pannello, lavoro, r);
    return seguito;
  }

  _passiDelRiavvio(pannello, lavoro, r) {
    const d = r.durate();
    const di = (n) => (n == null ? "" : `${n} s`);
    if (lavoro.tipo === "riavvio") {
      const [spegne, android, app] = lavoro.passi;
      if (d.spento != null)
        spegne.dettaglio =
          r.come === "ripartito"
            ? `ripartito da capo, ${di(d.spento)}`
            : `spento in ${di(d.spento)}`;
      if (d.android != null) android.dettaglio = `pronto in ${di(d.android)}`;
      const k = { spegne: 0, android: 1, app: 2 };
      if (r.fase in k) {
        lavoro.passi.forEach((p, i) => {
          p.stato = i < k[r.fase] ? "fatto" : i === k[r.fase] ? "adesso" : "dopo";
        });
      } else if (r.fase === "tornato") {
        app.dettaglio = `GdAHome nella casa in ${di(d.tornato)}`;
        lavoro.passi.forEach((p) => (p.stato = "fatto"));
        lavoro.titolo = `Il pannello e' tornato in ${di(d.tornato)}`;
        lavoro.finito = true;
      } else if (r.fase === "fermo") {
        const i = k[r.ferma] ?? 0;
        lavoro.passi.forEach((p, j) => {
          if (j < i) p.stato = "fatto";
        });
        lavoro.passi[i].stato = "male";
        lavoro.errore = r.errore;
        lavoro.finito = true;
      }
    }
    if (!r.finito) return;
    if (r.fase === "tornato" && lavoro.tipo === "riavvio") {
      /* Com'e' andato, per la stima della prossima volta: solo un riavvio
       * del tasto, che e' un riavvio e basta (quello dell'installazione e' il
       * primo con GdAHome OS, piu' lento). */
      pannello.ultimoRiavvio = { ...d, il: this.adesso() };
      pannello.acceso = true;
      pannello.vistoIl = this.adesso();
      this._salva();
    }
    if (lavoro.tipo !== "riavvio") return;
    /* «Tornato in 47 s» resta a schermo un po', poi la scheda torna quella
     * di sempre. Un riavvio fermo resta di piu', col suo perche': la console
     * pero' e' libera, e un altro «Riavvia» lo sostituisce. */
    const quanto = r.fase === "tornato" ? 20_000 : 10 * 60_000;
    setTimeout(() => {
      if (this.lavori.get(pannello.id) === lavoro) this.lavori.delete(pannello.id);
    }, quanto).unref?.();
  }

  /* Le fasi del riavvio dell'installazione, dette dall'installatore. */
  _faseDelRiavvio(pannello, lavoro, fase, dati, passo) {
    if (fase === "spegne") {
      this._nuovoRiavvio(pannello, lavoro, passo);
      return;
    }
    const r = lavoro.seguito;
    if (!r) return;
    if (fase === "spento") r.spento(dati);
    else if (fase === "android") r.android(dati);
    else if (fase === "tornato") r.tornato(dati);
    else if (fase === "fermo") r.fermo(dati.errore);
  }

  /* GdAHome Muro del pannello e' rientrato nella casa dopo `soglia`? L'ora
   * in cui e' entrato il suo filo (`Ponte.comeECollegato`), o in cui ha
   * bussato col suo segno (`dispositivi`, `vistoIl`); 0 se non ancora; `null`
   * se non si puo' sapere: nessun dispositivo abbinato, o tolto dalla casa. */
  _rientratoDopo(pannello, soglia) {
    if (!pannello.dispositivo) return null;
    const elenco =
      typeof this.dispositivi?.elenco === "function" ? this.dispositivi.elenco() : null;
    const uno = elenco ? elenco.find((d) => d.id === pannello.dispositivo) : null;
    if (elenco && !uno) return null;
    if (!elenco && typeof this.collegamenti !== "function") return null;
    let quando = 0;
    if (typeof this.collegamenti === "function")
      for (const filo of this.collegamenti(pannello.dispositivo) || []) {
        const il = Number(filo.entratoIl);
        if (Number.isFinite(il) && il >= soglia && (!quando || il < quando)) quando = il;
      }
    if (!quando && uno && Number(uno.vistoIl) >= soglia) quando = Number(uno.vistoIl);
    return quando;
  }

  /* Il pannello a muro che chiede qualcosa di se' (`ponte/pannello`, dal
   * menu del pannello): riavviarsi, lo Zigbee. Lo fa l'add-on, che il
   * pannello lo tiene con l'ADB. Chi chiede e' il dispositivo del filo: si
   * cerca il pannello che e' lui. */
  async dalPannello(dispositivo, detto = {}) {
    const pannello = this.archivio.dati.pannelli.find((uno) => uno.dispositivo === dispositivo);
    if (!pannello) {
      const e = new Error("Questo non e' un pannello a muro della casa.");
      e.perUtente = true;
      throw e;
    }
    /* Il riavvio chiesto dal pannello si segue come quello del tasto: la
     * console lo vede tornare. Al pannello si risponde quando e' andato giu',
     * come prima (o col perche', se non ci va). */
    if (detto.cosa === "riavvia") {
      const { giu } = this._riavvia(pannello);
      const com = await giu;
      if (com?.errore) {
        const e = new Error(com.errore);
        e.perUtente = true;
        throw e;
      }
      return { fatto: true };
    }
    /* «Perche' non metti un tasto aggiorna sulla plancia?» Dal menu del
     * pannello: l'aggiornamento parte come dalla console, e la risposta torna
     * subito — l'app che lo chiede e' una di quelle che si reinstallano. */
    if (detto.cosa === "aggiorna") {
      /* Due tocchi non fanno due aggiornamenti: ne' mentre gira, ne' nei
       * secondi in cui quello appena riuscito e' ancora a schermo. Uno
       * andato male, invece, si puo' rifare. */
      const aSchermo = this.lavori.get(pannello.id);
      const appenaFatto = aSchermo?.finito && !aSchermo.errore && aSchermo.tipo !== "riavvio";
      if (this._occupato(pannello.id) || appenaFatto) return { avviato: true, gia: true };
      /* «L'app se ha un aggiornamento non mi aggiorna dal menu pannello.»
       * L'aggiornamento passa dall'ADB di rete: chiuso (lo Shelly lo chiude
       * quando si riaccende), il pannello sentiva «partito» e poi niente.
       * Prima si prova ad arrivarci, e il perche' torna al pannello. Una
       * prova lunga non tiene fermo il menu: dopo un po' si parte come prima,
       * e l'esito lo dice la console. Dodici secondi: il pannello aspetta
       * la risposta venti. */
      if (typeof this.installatore.percheNonCiArrivo === "function") {
        let attesa;
        const chiuso = await Promise.race([
          Promise.resolve(this.installatore.percheNonCiArrivo(pannello.indirizzo)).catch(() => ""),
          new Promise((fatto) => {
            attesa = setTimeout(() => fatto(""), this.pazienzaDelPannello ?? 12_000);
          }),
        ]).finally(() => clearTimeout(attesa));
        if (chiuso) {
          const e = new Error(chiuso);
          e.perUtente = true;
          throw e;
        }
      }
      this._aggiorna(pannello).catch(() => {
        /* Preso da un altro lavoro in questo istante: come sopra. */
      });
      return { avviato: true };
    }
    if (detto.cosa === "zigbee") {
      if (typeof this.installatore.zigbee !== "function") return { attivo: false };
      return this.installatore.zigbee({
        indirizzo: pannello.indirizzo,
        attivo: typeof detto.attivo === "boolean" ? detto.attivo : null,
      });
    }
    const e = new Error("Non so cosa fare.");
    e.perUtente = true;
    throw e;
  }

  _analizza(pannello) {
    this._analisiInCorso ??= new Map();
    const gia = this._analisiInCorso.get(pannello.id);
    if (gia && !gia.fatto) return { avviata: true, dal: gia.dal };
    /* Non mentre sul pannello si fa altro: l'analisi misura la rete (e la
     * occupa), e alla fine stacca il collegamento. Il pannello resta suo
     * finche' non ha finito davvero, non solo finche' qualcuno la guarda. */
    const lascia = this._prendi(pannello.id, "l'analisi");
    const una = { fatto: false, dal: this.adesso(), rapporto: "", errore: "" };
    this._analisiInCorso.set(pannello.id, una);
    /* Un tetto a tutta l'analisi: anche se una parte restasse appesa senza
     * il suo limite, dopo dieci minuti si dice e si puo' rifare. E da quel
     * momento le domande che restano non si fanno piu' (`smetti`): prima
     * l'analisi continuava a girare da sola, a interrogare il pannello per
     * altri minuti, con la console che la dava per finita. */
    let scaduta = false;
    const tetto = setTimeout(() => {
      scaduta = true;
      if (una.fatto) return;
      una.errore = "L'analisi ci ha messo troppo: il pannello non ha risposto a tutto. Riprova.";
      una.fatto = true;
    }, this.analisiAlMassimo ?? ANALISI_AL_MASSIMO);
    tetto.unref?.();
    this._analisi(pannello, { smetti: () => scaduta })
      .then(({ rapporto }) => {
        if (!una.fatto) una.rapporto = rapporto;
      })
      .catch((e) => {
        if (!una.fatto) una.errore = messaggioDi(e);
      })
      .finally(() => {
        clearTimeout(tetto);
        una.fatto = true;
        lascia();
      });
    return { avviata: true, dal: una.dal };
  }

  _ilLogo(pannello, cosa) {
    if (typeof this.installatore.logoDellAccensione !== "function") {
      const e = new Error("Questo add-on non sa cambiare il logo.");
      e.perUtente = true;
      throw e;
    }
    this._loghiInCorso ??= new Map();
    const gia = this._loghiInCorso.get(pannello.id);
    if (gia && !gia.fatto) return { avviato: true, dal: gia.dal };
    /* Mentre si scrive il logo il pannello non si riavvia e non si aggiorna:
     * e' la partizione da cui parte. */
    const lascia = this._prendi(pannello.id, "il logo dell'accensione");
    const uno = { fatto: false, dal: this.adesso(), esito: null, errore: "" };
    this._loghiInCorso.set(pannello.id, uno);
    const lavoro = this.installatore
      .logoDellAccensione({ indirizzo: pannello.indirizzo, cosa })
      .then((esito) => {
        uno.esito = esito;
        /* Com'e' rimasto, per la riga del pannello e per il giro dopo. */
        if (esito?.logo) pannello.logo = esito.logo;
        pannello.logoErrore = "";
        pannello.logoIl = this.adesso();
        /* I loghi lasciati com'erano, col perche': nell'analisi. */
        pannello.logoSaltati = (esito?.saltati || []).map((x) => `${x.nome}: ${x.perche}`);
      })
      .catch((e) => {
        /* Qui il perche' vero, anche quando non e' scritto per l'utente:
         * «Qualcosa non ha funzionato» sul logo non dice dove guardare. */
        uno.errore = e?.perUtente
          ? e.message
          : `Il logo non e' andato: ${String(e?.message || e).split("\n")[0]}`;
        pannello.logoErrore = uno.errore;
        pannello.logoIl = this.adesso();
      })
      .finally(async () => {
        uno.fatto = true;
        this._salva();
        /* Il logo non chiude il suo collegamento: lo si chiude qui, prima di
         * lasciare il pannello (dopo, staccherebbe chi arriva). */
        if (!this._inViaggio?.has(pannello.id))
          await this.adb.stacca?.(pannello.indirizzo)?.catch?.(() => {});
        lascia();
      });
    /* Chi lo fa partire da dentro (il giro, l'installazione) puo' aspettarlo;
     * fuori dalla risposta, che e' JSON. */
    Object.defineProperty(uno, "lavoro", { value: lavoro, enumerable: false });
    return { avviato: true, dal: uno.dal };
  }

  /* Il logo GdAHome all'accensione non e' una scelta: c'e' su ogni pannello
   * con GdAHome OS. Lo mettono l'installazione, l'aggiornamento e il giro
   * degli aggiornamenti; se c'e' gia' (diritto o girato) non si riscrive. Non
   * sui pannelli leggeri: li' c'e' l'animazione d'avvio, se il pannello da'
   * il root (`_lAnimazioneDelLeggero`). */
  async _ilLogoGdAHome(pannello) {
    if (pannello.percorso === "leggero") return this._lAnimazioneDelLeggero(pannello);
    if (typeof this.installatore.logoDellAccensione !== "function") return;
    if (this._loghiInCorso?.get(pannello.id)?.fatto === false) return;
    try {
      /* Dopo un'installazione o un aggiornamento, o mentre qualcuno riavvia:
       * il logo aspetta il suo turno. */
      await this._quandoLibero(pannello.id);
      if (this._loghiInCorso?.get(pannello.id)?.fatto === false) return;
      this._ilLogo(pannello, "gdahome");
      await this._loghiInCorso.get(pannello.id).lavoro;
    } catch (_e) {
      /* Il logo non ferma niente: l'errore resta sul pannello. */
    }
  }

  /* «Il logo GdAHome non compare all'avvio», sul 4 pollici leggero. Una volta
   * per pannello: quando e' andata, o quando il pannello ha detto perche' no
   * (niente root, la parte di sistema che non si apre), il giro non ci torna
   * — la prima volta puo' voler dire un riavvio. Un errore di strada (il
   * pannello che non risponde) si riprova al giro dopo. */
  async _lAnimazioneDelLeggero(pannello) {
    if (typeof this.installatore.animazioneSulLeggero !== "function") return;
    if (pannello.animazioneDelLeggero) return;
    this._loghiInCorso ??= new Map();
    if (this._loghiInCorso.get(pannello.id)?.fatto === false) return;
    let lascia = null;
    const uno = { fatto: false, dal: this.adesso(), esito: null, errore: "" };
    try {
      await this._quandoLibero(pannello.id);
      if (pannello.animazioneDelLeggero) return;
      if (this._loghiInCorso.get(pannello.id)?.fatto === false) return;
      lascia = this._prendi(pannello.id, "l'animazione d'avvio");
      this._loghiInCorso.set(pannello.id, uno);
      const esito = await this.installatore.animazioneSulLeggero({ indirizzo: pannello.indirizzo });
      uno.esito = esito;
      pannello.logo = "animazione";
      pannello.logoErrore = "";
      pannello.animazioneDelLeggero = { fatto: true, dove: esito?.dove || "" };
    } catch (e) {
      uno.errore = e?.perUtente
        ? e.message
        : `L'animazione d'avvio non e' andata: ${String(e?.message || e).split("\n")[0]}`;
      pannello.logoErrore = uno.errore;
      if (e?.perUtente && e?.causa !== "occupato")
        pannello.animazioneDelLeggero = { fatto: false, perche: e.message };
    } finally {
      pannello.logoIl = this.adesso();
      uno.fatto = true;
      this._salva();
      if (lascia) {
        if (!this._inViaggio?.has(pannello.id))
          await this.adb.stacca?.(pannello.indirizzo)?.catch?.(() => {});
        lascia();
      }
    }
  }

  /* Prima di rimettere Sonoff, il suo logo: dalla copia, se c'e'. Senza copia
   * il logo non e' mai stato cambiato, e non c'e' niente da rimettere. */
  async _rimettiIlLogoSonoff(pannello) {
    if (pannello.percorso === "leggero") return;
    if (typeof this.installatore.logoDellAccensione !== "function") return;
    await this.installatore
      .logoDellAccensione({ indirizzo: pannello.indirizzo, cosa: "sonoff", soloConLaCopia: true })
      .catch(() => {});
  }

  _statoDelLogo(pannello) {
    const uno = this._loghiInCorso?.get(pannello.id);
    if (!uno) return { fatto: true, errore: "Nessun lavoro sul logo in corso." };
    return { ...uno, secondi: Math.round((this.adesso() - uno.dal) / 1000) };
  }

  _rapporto(pannello) {
    const una = this._analisiInCorso?.get(pannello.id);
    if (!una) return { fatto: true, errore: "Nessuna analisi in corso." };
    return { ...una, secondi: Math.round((this.adesso() - una.dal) / 1000) };
  }

  /* L'ultimo lavoro sul logo dell'accensione, com'e' andato: quello che il
   * giro degli aggiornamenti fa da solo, senza che nessuno guardi. */
  _comEAndatoIlLogo(pannello) {
    if (pannello.percorso === "leggero") {
      const a = pannello.animazioneDelLeggero;
      const uno = this._loghiInCorso?.get(pannello.id);
      if (uno && !uno.fatto)
        return `animazione d'avvio: in corso da ${Math.round((this.adesso() - uno.dal) / 1000)} s`;
      if (a?.fatto) return `pannello leggero: c'e' l'animazione d'avvio GdAHome (${a.dove})`;
      if (a) return `pannello leggero: l'animazione d'avvio resta quella di prima: ${a.perche}`;
      if (pannello.logoErrore)
        return `pannello leggero: ultimo tentativo andato male: ${pannello.logoErrore}`;
      return "pannello leggero: l'animazione d'avvio non e' ancora stata provata";
    }
    const uno = this._loghiInCorso?.get(pannello.id);
    const righe = [];
    if (uno && !uno.fatto)
      righe.push(`in corso da ${Math.round((this.adesso() - uno.dal) / 1000)} s`);
    const quando = pannello.logoIl ? ` (${new Date(pannello.logoIl).toISOString()})` : "";
    if (pannello.logoErrore)
      righe.push(`ultimo tentativo andato male${quando}: ${pannello.logoErrore}`);
    else if (pannello.logo)
      righe.push(`${PAROLE_DEL_LOGO[pannello.logo] || pannello.logo}${quando}`);
    else righe.push("nessun tentativo ancora");
    for (const s of pannello.logoSaltati || []) righe.push(`lasciato com'era: ${s}`);
    return righe.join("\n");
  }

  async _analisi(pannello, { smetti = () => false } = {}) {
    let rapporto = await this.installatore.analisi({
      indirizzo: pannello.indirizzo,
      smetti,
      /* La copia di sicurezza che viaggia in sottofondo usa lo stesso
       * collegamento: alla fine dell'analisi non glielo si stacca. */
      lasciaCollegato: Boolean(this._inViaggio?.has(pannello.id)),
    });
    rapporto += `\n\n== Il logo GdAHome, detto dall'add-on ==\n${this._comEAndatoIlLogo(pannello)}`;
    rapporto += `\n\n== Collegamento con la casa ==\n${this._comeECollegato(pannello)}`;
    pannello.analisi = { quando: this.adesso() };
    this._salva();
    return { rapporto };
  }

  async _sonoff(pannello) {
    if (pannello.percorso === "leggero") return this._togliGdAHome(pannello);
    const lascia = this._prendi(pannello.id, "il ripristino");
    const passi = this._lavoro(pannello.id, "Rimetto il software Sonoff…", [
      "Ripristino",
      "Riavvio",
    ]);
    /* Prima il logo di Sonoff, finche' GdAHome OS e il root ci sono. */
    this._rimettiIlLogoSonoff(pannello)
      .then(() =>
        this.installatore.sonoff({
          indirizzo: pannello.indirizzo,
          avanti: ({ passo }) => passi.passo(passo),
        }),
      )
      .then((esito) => {
        if (esito.errore) return passi.male(0, esito.errore);
        /* Rimesso Sonoff, il pannello esce dalla casa come un telefono tolto. */
        if (pannello.dispositivo) this.dispositivi?.stacca?.(pannello.dispositivo);
        this._rimuovi(pannello.id);
        passi.finito();
      })
      .catch((e) => passi.male(0, messaggioDi(e)))
      .finally(lascia);
    return { avviato: true };
  }

  /* Un pannello leggero torna com'era: la home di prima e le due app tolte.
   * Poi esce dalla casa come un telefono tolto. */
  async _togliGdAHome(pannello) {
    const lascia = this._prendi(pannello.id, "il ripristino");
    const passi = this._lavoro(pannello.id, "Rimetto il software del produttore…", [
      "Software del produttore",
      "App di GdAHome",
    ]);
    this.installatore
      .togliGdAHome({
        indirizzo: pannello.indirizzo,
        casaDiPrima: pannello.casaDiPrima || "",
        spente: pannello.spente || [],
        copia: pannello.copia || "",
        avanti: ({ passo, dettaglio }) => passi.passo(passo, dettaglio),
      })
      .then((esito) => {
        if (esito.errore) return passi.male(0, esito.errore);
        if (pannello.dispositivo) this.dispositivi?.stacca?.(pannello.dispositivo);
        this._rimuovi(pannello.id);
        passi.finito();
      })
      .catch((e) => passi.male(0, messaggioDi(e)))
      .finally(lascia);
    return { avviato: true };
  }

  /* ─── Rinomina e togli ─── */

  rinomina(id, nome) {
    const pannello = this._trova(id);
    if (!pannello) {
      const e = new Error("Pannello non trovato.");
      e.perUtente = true;
      throw e;
    }
    pannello.nome = String(nome || "").slice(0, 40);
    this._salva();
    this._nomeAlDispositivo(pannello);
    return { nome: pannello.nome };
  }

  /* Fra i telefoni collegati il pannello si chiama come qui («Salone»,
   * «Corridoio»), non col modello della sua scheda («px30_evb»), che l'app
   * dice di se' a ogni collegamento. Rinominato come da una persona, il
   * modello non lo rifa' piu'. */
  _nomeAlDispositivo(pannello) {
    if (!pannello?.dispositivo || !pannello.nome) return;
    if (typeof this.dispositivi?.rinomina !== "function") return;
    const uno = this.dispositivi.elenco?.().find?.((d) => d.id === pannello.dispositivo);
    if (!uno || (uno.nome === pannello.nome && uno.rinominato)) return;
    this.dispositivi.rinomina(pannello.dispositivo, pannello.nome);
  }

  /* Togliere un pannello dall'elenco. Uno che ha GdAHome sopra non si toglie
   * e basta: resterebbe un pannello col nostro software e nessuno che lo
   * aggiorna o lo riporta indietro. Prima si rimette il software originale
   * («sonoff», che a lavoro finito lo toglie da solo). `forza` e' per un
   * pannello perso — rotto, buttato, mai piu' in rete — e lo dice la console. */
  togli(id, { forza = false } = {}) {
    const pannello = this._trova(id);
    if (pannello && pannello.stato !== "sonoff" && !forza) {
      const e = new Error(
        "Prima va rimesso il software originale del pannello: usa «Rimetti e togli», che lo fa e poi lo toglie.",
      );
      e.perUtente = true;
      e.causa = "prima_il_software";
      throw e;
    }
    if (pannello?.dispositivo) this.dispositivi?.stacca?.(pannello.dispositivo);
    this._rimuovi(id);
    return { tolto: true };
  }

  _rimuovi(id) {
    this.archivio.dati.pannelli = this.archivio.dati.pannelli.filter((u) => u.id !== id);
    this.lavori.delete(id);
    this._salva();
  }
}

/* ─── Aiutanti ─── */

export function indirizzoPulito(testo) {
  const t = String(testo || "").trim();
  if (!/^[0-9a-zA-Z.:-]{3,64}$/.test(t)) return "";
  /* Niente di piu' di cifre, punti, due punti, lettere e trattini: non ci
   * finisce dentro un comando. */
  return t;
}

/* La frase per quando il programma adb dell'add-on non parte: con la riga che
 * dice perche', se adb l'ha scritta (per esempio «Cannot mkdir …»). */
function messaggioDelDemone(errore) {
  const righe = `${errore?.uscita || ""}\n${errore?.message || ""}`
    .split("\n")
    .map((r) => r.trim());
  /* La riga piu' utile per prima: «Cannot mkdir …» dice il perche', «didn't
   * ACK» dice solo che non e' partito. */
  const riga = [/cannot mkdir|permission denied/i, /failed to start|didn't ack/i]
    .map((cerca) => righe.find((r) => cerca.test(r)))
    .find(Boolean);
  const dettaglio = riga ? ` (${riga.replace(/^.*?adb\s*:\s*\S+\s*/i, "").slice(0, 160)})` : "";
  return `Il programma adb dentro l'add-on non parte${dettaglio}. Riavvia l'add-on; se si ripete, mandaci il registro dell'add-on.`;
}

/* Le attese di un lavoro (`finito`, `giu`) attaccate alla risposta ma fuori
 * dal JSON: la console riceve `{ avviato }`, chi chiama da qui le aspetta. */
function conLeAttese(risposta, attese = {}) {
  for (const [nome, valore] of Object.entries(attese || {}))
    Object.defineProperty(risposta, nome, { value: valore, enumerable: false });
  return risposta;
}

function messaggioDi(errore) {
  return errore?.perUtente ? errore.message : "Qualcosa non ha funzionato. Riprova.";
}

/* Legge "1.9G", "500M", "1024" in byte. `null` se non e' un numero. */
export function leggiByte(testo) {
  const m = /^([\d.]+)\s*([kmgt])?i?b?$/i.exec(String(testo).trim());
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  const scala = { k: 1024, m: 1024 ** 2, g: 1024 ** 3, t: 1024 ** 4 }[(m[2] || "").toLowerCase()];
  /* Senza unita', df lo da' in blocchi da 1 KB. */
  return Math.round(n * (scala || 1024));
}

function mostraByte(n) {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1).replace(".", ",")} GB`;
  if (n >= 1024 ** 2) return `${Math.round(n / 1024 ** 2)} MB`;
  return `${Math.round(n / 1024)} KB`;
}
