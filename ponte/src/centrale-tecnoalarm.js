/* La centrale Tecnoalarm, aggiunta dal Config della Sicurezza.
 *
 * «Inserisci la possibilita' di aggiungere l'integrazione direttamente dal
 * config della sicurezza: aggiungi centrale Tecnoalarm.»
 *
 * L'integrazione e' nostra e viaggia dentro l'add-on
 * (`ponte/integrazioni/tecnoalarm`): parla con la centrale in rete di casa,
 * come l'app myTecnoalarm in locale, e da' a Home Assistant un pannello
 * d'allarme per la centrale e per ogni programma, un sensore per ogni zona, lo
 * stato della centrale e i telecomandi. Qui si fa quello che serve per
 * arrivarci da un tasto solo:
 *
 *  - `ponte/tecnoalarm/stato`: se l'integrazione e' in casa, se e' la nostra,
 *    se Home Assistant l'ha gia' caricata, le centrali collegate e le loro
 *    entita' (il pannello della centrale, le zone col loro tipo);
 *  - `…/installa`: la copia in `custom_components/tecnoalarm`. Home Assistant
 *    le integrazioni nuove le vede solo all'avvio, quindi la prima volta serve
 *    un riavvio — e lo si dice;
 *  - `…/prendi`: una cartella che c'e' gia', messa da HACS o a mano, diventa
 *    la nostra e da li' segue l'add-on (piu' sotto, «Deve viaggiare
 *    nell'add-on»);
 *  - `…/riavvia`: il riavvio di Home Assistant, lo stesso di Impostazioni;
 *  - `…/avvia`, `…/passo`, `…/leggi`, `…/annulla`: la procedura guidata di
 *    Home Assistant (indirizzo, passphrase, codice), per QUESTA integrazione
 *    e basta. Sono le stesse porte di `integrazioni.js`, con una regola piu'
 *    stretta sul cosa e piu' larga sul dove: solo `tecnoalarm`, ma anche dalla
 *    plancia dentro Home Assistant e senza Premium — la centrale d'allarme si
 *    aggiunge da dove si configura la Sicurezza.
 *
 * ── Chi puo' ─────────────────────────────────────────────────────────────
 *
 * Solo chi amministra Home Assistant, e nessun ospite: e' una cosa che cambia
 * la casa intera (lo controlla `commissioni.js` prima di passare di qui).
 * Passphrase e codice vanno a Home Assistant e basta: qui non si tengono e
 * non finiscono nei registri.
 *
 * ── Una cartella che non e' nostra non si tocca ──────────────────────────
 *
 * Se in `custom_components/tecnoalarm` c'e' gia' qualcosa che non abbiamo
 * messo noi — un'altra integrazione Tecnoalarm presa da HACS — non la si
 * sovrascrive: lo si dice, e chi la tiene decide. La nostra si riconosce dal
 * foglietto che le lasciamo accanto (`FOGLIETTO`). Quella nostra invece si
 * tiene al passo con l'add-on: a ogni avvio, se la versione portata e' un'altra,
 * la si ricopia (vale dal prossimo riavvio di Home Assistant).
 *
 * ── Le altre marche ──────────────────────────────────────────────────────
 *
 * «Fai integrazioni nostre.» Le centrali delle altre marche stanno in una
 * seconda integrazione nostra, `ponte/integrazioni/gdahome_antifurto`: una
 * sola, con le marche dentro, e la marca si sceglie al primo passo della
 * procedura guidata. Arriva in casa per la stessa strada, con le stesse
 * regole e le stesse porte sotto un altro nome (`ponte/antifurto/*`): e' la
 * stessa classe, costruita con un altro dominio (`centraleAntifurto`). Le sue
 * entita' portano gli stessi identificativi (`…_centrale`, `…_zona_N`), cosi'
 * quello che legge lo stato di una Tecnoalarm legge anche il loro.
 *
 * ── GdANav ──────────────────────────────────────────────────────────────
 *
 * «Adeguiamo l'add-on incorporando anche l'integrazione GdANav: deve
 * camminare sempre tutto insieme.» La terza integrazione che l'add-on porta
 * e' quella di GdANav (`ponte/integrazioni/gdanav`), che non nasce qui: e' la
 * copia di `custom_components/gdanav` della repository di GdANav allo stesso
 * commit che l'app usa per il navigatore (`strumenti/porta-l-integrazione-
 * gdanav.mjs`). Arriva in casa per la stessa strada, dal Config di «Auto e
 * viaggi», sulle porte `ponte/gdanav/*` (`integrazioneGdanav`). Il suo numero
 * di versione non sale a ogni commit: per sapere quando la copia in casa va
 * rifatta conta anche l'impronta scritta in `ORIGINE.json`.
 *
 * ── GdAHome Audio ─────────────────────────────────────────────────
 *
 * «Cerca di fare integrazione direttamente per questi prodotti.» La quarta
 * e' quella dei processori audio (`ponte/integrazioni/gdahome_audio`):
 * cursori, muti e strumenti degli ingressi e delle uscite, da usare nel mixer
 * del pannello a muro. Arriva in casa per la stessa strada, dal Config del
 * pannello a muro, sulle porte `ponte/audio/*` (`integrazioneAudio`). Il suo
 * stato dice anche le entita' dei processori collegati (`entita`), cosi' il
 * mixer si riempie con un tasto invece che un canale alla volta.
 *
 * ── GdAAuto ─────────────────────────────────────────────────────────
 *
 * «Pensa di integrare GdAAuto direttamente in GdAHome, come abbiamo fatto
 * con l'antifurto e il resto.» La quinta e' GdAAuto
 * (`ponte/integrazioni/gdaauto`): legge l'auto dall'account del costruttore
 * e la fa diventare un dispositivo sempre uguale, che la plancia riconosce
 * da sola. Come GdANav non nasce qui: e' la copia di
 * `custom_components/gdaauto` della sua repository, al commit scritto in
 * `ORIGINE.json` (`strumenti/porta-l-integrazione-gdaauto.mjs`). Arriva in
 * casa per la stessa strada, dal Config di «Auto e viaggi», sulle porte
 * `ponte/gdaauto/*` (`integrazioneGdaauto`).
 */

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

import { Integrazioni } from "./integrazioni.js";

export const DOMINIO_TECNOALARM = "tecnoalarm";

export const DOMINIO_ANTIFURTO = "gdahome_antifurto";

export const DOMINIO_GDANAV = "gdanav";

export const DOMINIO_AUDIO = "gdahome_audio";

export const DOMINIO_GDAAUTO = "gdaauto";

const PREFISSO_TECNOALARM = "ponte/tecnoalarm";
const PREFISSO_ANTIFURTO = "ponte/antifurto";
const PREFISSO_GDANAV = "ponte/gdanav";
const PREFISSO_AUDIO = "ponte/audio";
const PREFISSO_GDAAUTO = "ponte/gdaauto";

const comandiDi = (prefisso) =>
  Object.freeze(
    ["stato", "installa", "prendi", "riavvia", "avvia", "passo", "leggi", "annulla"].map(
      (cosa) => `${prefisso}/${cosa}`,
    ),
  );

export const COMANDI_TECNOALARM = comandiDi(PREFISSO_TECNOALARM);
export const COMANDI_ANTIFURTO = comandiDi(PREFISSO_ANTIFURTO);
export const COMANDI_GDANAV = comandiDi(PREFISSO_GDANAV);
export const COMANDI_AUDIO = comandiDi(PREFISSO_AUDIO);
export const COMANDI_GDAAUTO = comandiDi(PREFISSO_GDAAUTO);

export const FOGLIETTO = "GDAHOME.txt";

/* ── «Deve viaggiare nell'add-on, non aggiornamento separato» ────────────
 *
 * Un'integrazione messa da HACS non la si toccava, e restava ferma alla
 * versione di HACS mentre l'add-on ne portava una piu' nuova: due posti da
 * aggiornare, e le marche nuove non si vedevano. Ora chi amministra puo'
 * dirlo con un tasto (`…/prendi`): la cartella diventa la nostra, col
 * foglietto, e da li' segue l'add-on come quella messa da noi.
 *
 * Solo che HACS non lo sa. Se li' si preme «Aggiorna» riscrive la cartella, e
 * se la si toglie da HACS la cancella. Per questo la scelta si ricorda FUORI
 * dalla cartella (`RICORDO`, nei dati dell'add-on): finche' c'e', una
 * cartella riscritta da altri si riprende, e una sparita si rimette se in
 * Home Assistant ci sono ancora le sue voci — cioe' se qualcuno la usa. Una
 * cartella sparita senza piu' voci e' qualcuno che l'ha tolta davvero: li' il
 * ricordo si butta e non si rimette niente. */
const ricordoDi = (dominio) =>
  join(process.env.PONTE_RICORDI || "/data", `integrazione-${dominio}-in-carico`);

/* Una copia nuova con lo stesso numero di versione (GdANav cambia anche
 * senza cambiare numero): Home Assistant dice la versione di prima, che e'
 * uguale, e non si capirebbe che va riavviato. Questo segno lo ricorda fino
 * a quando Python ricompila l'integrazione (la sua `__pycache__` e' piu'
 * nuova del segno, quindi Home Assistant l'ha ricaricata) o fino al riavvio
 * chiesto da qui. */
export const DA_RIAVVIARE = ".gdahome-da-riavviare";

const TESTO_DEL_FOGLIETTO =
  "Questa integrazione l'ha messa qui l'add-on «GdAHome», dal Config della\n" +
  "Sicurezza («Aggiungi centrale»). L'add-on la tiene aggiornata:\n" +
  "a ogni suo avvio, se ne porta una versione nuova, la ricopia qui.\n" +
  "Se vuoi toglierla, elimina prima la centrale da Impostazioni → Dispositivi e\n" +
  "servizi, poi cancella questa cartella e riavvia Home Assistant.\n";

const FOGLIETTO_DI_GDANAV =
  "Questa integrazione l'ha messa qui l'add-on «GdAHome», dal Config di «Auto e\n" +
  "viaggi» («Aggiungi l'integrazione GdANav»). E' la stessa GdANav dell'app\n" +
  "GdAHome, e l'add-on la tiene aggiornata: a ogni suo avvio, se ne porta una\n" +
  "versione nuova, la ricopia qui.\n" +
  "Se vuoi toglierla, elimina prima GdANav da Impostazioni → Dispositivi e\n" +
  "servizi, poi cancella questa cartella e riavvia Home Assistant.\n";

const FOGLIETTO_DELL_AUDIO =
  "Questa integrazione l'ha messa qui l'add-on «GdAHome», dal Config del\n" +
  "pannello a muro («Aggiungi il processore audio»). L'add-on la tiene\n" +
  "aggiornata: a ogni suo avvio, se ne porta una versione nuova, la ricopia qui.\n" +
  "Se vuoi toglierla, elimina prima il processore da Impostazioni → Dispositivi\n" +
  "e servizi, poi cancella questa cartella e riavvia Home Assistant.\n";

const FOGLIETTO_DI_GDAAUTO =
  "Questa integrazione l'ha messa qui l'add-on «GdAHome», dal Config di «Auto e\n" +
  "viaggi» («Aggiungi l'integrazione GdAAuto»). L'add-on la tiene aggiornata:\n" +
  "a ogni suo avvio, se ne porta una versione nuova, la ricopia qui.\n" +
  "Se vuoi toglierla, elimina prima GdAAuto da Impostazioni → Dispositivi e\n" +
  "servizi, poi cancella questa cartella e riavvia Home Assistant.\n";

/* Le classi di Home Assistant che fanno di una zona un «ingresso» (un
 * contatto: porta, finestra, basculante). Tutte le altre zone della centrale
 * sono «zone»: per una centrale d'allarme ogni suo ingresso d'allarme e' una
 * zona, anche quando dal nome scritto dall'installatore non si capisce se e'
 * un volumetrico, un rilevatore di fumo o altro. Prima restavano fuori, e la
 * Sicurezza non mostrava la centrale intera. */
const CLASSI_INGRESSO = new Set(["door", "window", "garage_door", "opening"]);

const NUMERO_BUONO = /^[A-Za-z0-9_-]{6,64}$/;
const RISPOSTA_AL_PIU = 32 * 1024;

const no = (id, code, message) => ({
  id,
  type: "result",
  success: false,
  error: { code, message },
});
const si = (id, result) => ({ id, type: "result", success: true, result });
const pulito = (v) => String(v ?? "").trim();

function versioneDi(cartella) {
  try {
    return pulito(JSON.parse(readFileSync(join(cartella, "manifest.json"), "utf8"))?.version);
  } catch (_errore) {
    return "";
  }
}

/* Quale copia e': la versione del manifest e, quando c'e', l'impronta di
 * `ORIGINE.json`. Un'integrazione che arriva da un'altra repository (GdANav)
 * cambia anche senza cambiare numero; per le nostre resta la versione. */
function firmaDi(cartella) {
  const versione = versioneDi(cartella);
  try {
    const origine = JSON.parse(readFileSync(join(cartella, "ORIGINE.json"), "utf8"));
    const impronta = pulito(origine?.impronta);
    return impronta ? `${versione}@${impronta}` : versione;
  } catch (_errore) {
    return versione;
  }
}

/* Se la versione `a` non e' piu' vecchia della `b`: numeri separati da punti,
 * confrontati uno a uno. Serve a non mettere mai una copia piu' vecchia sopra
 * una piu' nuova che qualcuno ha portato in casa per conto suo. */
export function nonPiuVecchia(a, b) {
  const numeri = (v) =>
    pulito(v)
      .split(/[.+-]/)
      .map((n) => Number.parseInt(n, 10))
      .map((n) => (Number.isFinite(n) ? n : 0));
  const [x, y] = [numeri(a), numeri(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d > 0;
  }
  return true;
}

/* Le marche che l'integrazione portata sa parlare, coi nomi nella lingua di
 * chi guarda: sono le voci della scelta «marca» della sua procedura guidata
 * (`selector.marca.options` nelle sue traduzioni). La Tecnoalarm non ne ha. */
function marcheDi(cartella, lingua) {
  const corta = pulito(lingua).split("-")[0];
  for (const file of [`translations/${corta}.json`, "translations/en.json", "strings.json"]) {
    try {
      const voci = JSON.parse(readFileSync(join(cartella, file), "utf8"))?.selector?.marca?.options;
      const nomi = Object.values(voci || {})
        .map(pulito)
        .filter(Boolean);
      if (nomi.length) return nomi;
    } catch (_errore) {
      /* Quel file non c'e': si prova il prossimo. */
    }
  }
  return [];
}

/* Le marche per la pagina «Integrazioni» (`collega.js`): il nome corto, da che
 * parte passano (`casa` o `internet`) e se sono in prova. La scelta si chiama
 * `marca` nelle centrali e `marchio` nelle auto; quello che sta fra parentesi
 * — «in rete di casa, in prova» — e' scritto per chi legge, e da li' si prende
 * il resto: dall'italiano, che e' la lingua in cui lo si scrive. */
function marchePerNome(cartella, lingua) {
  const leggi = (file) => {
    try {
      const s = JSON.parse(readFileSync(join(cartella, file), "utf8"))?.selector;
      return s?.marca?.options || s?.marchio?.options || null;
    } catch (_errore) {
      return null;
    }
  };
  const corta = pulito(lingua).split("-")[0];
  const italiano = leggi("translations/it.json") || {};
  const scritte =
    leggi(`translations/${corta}.json`) || leggi("translations/en.json") || italiano || {};
  return Object.entries(scritte)
    .filter(([id]) => id !== "altro")
    .map(([id, nome]) => {
      const nota = pulito(italiano[id]).replace(/^[^(]*/, "");
      return {
        id,
        nome: pulito(nome).replace(/\s*\(.*$/, ""),
        via: /internet|cloud/i.test(nota) ? "internet" : /in rete/i.test(nota) ? "casa" : "",
        prova: /in prova/i.test(nota),
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

/* Niente cache di Python: quella la rifa' Home Assistant. */
const daCopiare = (percorso) => basename(percorso) !== "__pycache__" && !percorso.endsWith(".pyc");

export class CentraleTecnoalarm {
  constructor({
    casa,
    registro = null,
    aggiornamenti = null,
    dominio = DOMINIO_TECNOALARM,
    prefisso = PREFISSO_TECNOALARM,
    nome = "Tecnoalarm",
    foglietto = TESTO_DEL_FOGLIETTO,
    conLeEntita = false,
    sorgente = process.env.PONTE_TECNOALARM || "/app/integrazioni/tecnoalarm",
    destinazione = join(
      process.env.PONTE_COMPONENTI_CASA || "/homeassistant/custom_components",
      dominio,
    ),
    ricordo = ricordoDi(dominio),
  } = {}) {
    /* Quale integrazione: il suo dominio in Home Assistant, il nome delle sue
     * porte e come la si chiama a chi legge. Di serie la Tecnoalarm. */
    this.dominio = dominio;
    this.prefisso = prefisso;
    this.nome = nome;
    this.foglietto = foglietto;
    /* Se lo stato dice anche tutte le entita' delle voci collegate (i
     * processori audio: servono a riempire il mixer). */
    this.conLeEntita = conLeEntita;
    this.comandi = comandiDi(prefisso);
    this.sigla = prefisso.split("/").pop();
    this.casa = casa;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {} };
    this.aggiornamenti = aggiornamenti;
    this.sorgente = sorgente;
    this.destinazione = destinazione;
    /* Dove si ricorda che questa integrazione l'ha presa in carico l'add-on. */
    this.ricordo = ricordo;
    /* Se c'e' da guardare se Home Assistant va riavviato: all'avvio del ponte
     * e dopo ogni copia. Si spegne quando la risposta e' certa. */
    this.daGuardare = true;
    /* Le procedure guidate passano dalle stesse porte delle integrazioni, ma
     * con un suo elenco: una procedura cominciata altrove qui non si muove. */
    this.procedure = new Integrazioni({ casa, registro: this.registro });
  }

  riconosce(tipo) {
    return this.comandi.includes(tipo);
  }

  get portata() {
    return Boolean(versioneDi(this.sorgente));
  }

  get installata() {
    return existsSync(join(this.destinazione, "manifest.json"));
  }

  get nostra() {
    return existsSync(join(this.destinazione, FOGLIETTO));
  }

  /** Se chi amministra ha detto che deve viaggiare con l'add-on. */
  get inCarico() {
    return existsSync(this.ricordo);
  }

  /** Se Home Assistant l'ha caricata, e quale versione: `""` se non la conosce.
   * Un'integrazione copiata dopo l'avvio Home Assistant non la vede finche'
   * non riparte. */
  async versioneCaricata() {
    try {
      const m = await this.casa.chiedi({ type: "manifest/get", integration: this.dominio });
      return pulito(m?.version) || "?";
    } catch (_errore) {
      return "";
    }
  }

  /** Se una copia a pari versione aspetta ancora il riavvio. */
  _riavvioInSospeso() {
    const segno = join(this.destinazione, DA_RIAVVIARE);
    let quando;
    try {
      quando = statSync(segno).mtimeMs;
    } catch (_errore) {
      return false;
    }
    try {
      const cache = join(this.destinazione, "__pycache__");
      if (readdirSync(cache).some((f) => statSync(join(cache, f)).mtimeMs > quando)) {
        rmSync(segno, { force: true });
        return false;
      }
    } catch (_errore) {
      /* Niente cache: Home Assistant non l'ha ancora ricaricata. */
    }
    return true;
  }

  _serveIlRiavvio(caricata, quanteVoci) {
    return (
      this.installata &&
      (!caricata ||
        (this.nostra && caricata !== "?" && caricata !== versioneDi(this.destinazione)) ||
        (this.nostra && quanteVoci > 0 && this._riavvioInSospeso()))
    );
  }

  /** Come sta, in breve, per la pagina «Integrazioni»: niente registro delle
   * entita'. Quante voci ha lo sa gia' chi chiede. */
  async inBreve(quanteVoci = 0, lingua = "it") {
    const caricata = await this.versioneCaricata();
    const installata = this.installata;
    return {
      nome: this.nome,
      dominio: this.dominio,
      portata: this.portata,
      versione: versioneDi(this.sorgente),
      marche: marchePerNome(this.sorgente, lingua),
      installata,
      nostra: installata && this.nostra,
      siPrende: true,
      inCarico: this.inCarico,
      caricata: Boolean(caricata),
      serveRiavvio: this._serveIlRiavvio(caricata, quanteVoci),
    };
  }

  async stato(lingua = "it") {
    await this.riprendiSeInCarico();
    const disponibile = versioneDi(this.sorgente);
    const installata = this.installata;
    const caricata = await this.versioneCaricata();
    const voci = ((await this.casa.chiedi({ type: "config_entries/get" }).catch(() => [])) || [])
      .filter((v) => v?.domain === this.dominio)
      .map((v) => ({
        id: pulito(v.entry_id),
        titolo: pulito(v.title) || this.nome,
        stato: pulito(v.state),
        disattivata: Boolean(v.disabled_by),
      }));
    let centrali = [];
    let zone = [];
    let tutte = [];
    if (voci.length) {
      const sue = new Set(voci.map((v) => v.id));
      const entita = (
        (await this.casa.chiedi({ type: "config/entity_registry/list" }).catch(() => [])) || []
      ).filter((e) => e?.platform === this.dominio && sue.has(e.config_entry_id));
      /* Ogni entita' con la sua chiave: quello che viene dopo l'id della
       * voce nel suo identificativo (`volume_3_1`, `muto_3_1`…). */
      if (this.conLeEntita)
        tutte = entita
          .filter((e) => !e.disabled_by && pulito(e.unique_id).startsWith(`${e.config_entry_id}_`))
          .map((e) => ({
            voce: e.config_entry_id,
            entity_id: pulito(e.entity_id),
            chiave: pulito(e.unique_id).slice(pulito(e.config_entry_id).length + 1),
            nome: pulito(e.name) || pulito(e.original_name),
          }));
      centrali = entita
        .filter((e) => pulito(e.unique_id) === `${e.config_entry_id}_centrale`)
        .map((e) => ({ voce: e.config_entry_id, entity_id: e.entity_id }));
      zone = entita
        .filter((e) => /_zona_\d+$/.test(pulito(e.unique_id)) && !e.disabled_by)
        .map((e) => {
          const classe = pulito(e.device_class) || pulito(e.original_device_class);
          return {
            voce: e.config_entry_id,
            entity_id: e.entity_id,
            classe,
            genere: CLASSI_INGRESSO.has(classe) ? "ingresso" : "zona",
          };
        });
    }
    return {
      portata: Boolean(disponibile),
      versione: disponibile,
      marche: marcheDi(this.sorgente, lingua),
      installata,
      nostra: installata && this.nostra,
      /* Questo ponte la sa prendere in carico (`…/prendi`): una plancia
       * davanti a un ponte di prima il tasto non lo mostra. */
      siPrende: true,
      inCarico: this.inCarico,
      versioneInstallata: installata ? versioneDi(this.destinazione) : "",
      caricata: Boolean(caricata),
      versioneCaricata: caricata,
      /* Serve un riavvio: c'e' in casa, ma Home Assistant non la conosce
       * ancora, o conosce una versione che non e' piu' quella su disco, o
       * gira con una copia di pari versione ma vecchia (solo se ha voci:
       * senza, Home Assistant la carichera' nuova quando servira'). */
      serveRiavvio: this._serveIlRiavvio(caricata, voci.length),
      voci,
      centrali,
      zone,
      ...(this.conLeEntita ? { entita: tutte } : {}),
    };
  }

  /** Copia l'integrazione in casa, se la cartella e' libera o e' gia' nostra. */
  installa() {
    if (!this.portata) {
      const errore = new Error(`questo add-on non porta l'integrazione ${this.nome}`);
      errore.code = "non-portata";
      throw errore;
    }
    if (this.installata && !this.nostra) {
      const errore = new Error(
        `in Home Assistant c'e' gia' un'altra integrazione ${this.nome} (custom_components/${this.dominio}): toglila prima, oppure usa quella`,
      );
      errore.code = "occupata";
      throw errore;
    }
    this._copia();
    this.registro.info(`${this.sigla}: integrazione ${versioneDi(this.sorgente)} copiata in casa`);
  }

  /** «Deve viaggiare nell'add-on»: la cartella che c'e', di chiunque sia,
   * diventa la nostra e da qui segue l'add-on. Le voci in Home Assistant non
   * si toccano: il dominio e' lo stesso, i veicoli restano collegati. */
  prendi() {
    if (!this.portata) {
      const errore = new Error(`questo add-on non porta l'integrazione ${this.nome}`);
      errore.code = "non-portata";
      throw errore;
    }
    const cera = this.installata;
    this._copia();
    /* C'era gia', e Home Assistant la sta usando: la copia nuova vale dal
     * riavvio, anche a pari numero di versione. */
    if (cera) writeFileSync(join(this.destinazione, DA_RIAVVIARE), "", "utf8");
    try {
      mkdirSync(dirname(this.ricordo), { recursive: true });
      writeFileSync(this.ricordo, `${new Date().toISOString()}\n`, "utf8");
    } catch (errore) {
      this.registro.attenzione(
        `${this.sigla}: presa in carico, ma non ho potuto ricordarlo: ${errore?.message || errore}`,
      );
    }
    this.registro.info(
      `${this.sigla}: integrazione presa in carico, ${versioneDi(this.sorgente)} copiata in casa`,
    );
  }

  /** Quella presa in carico resta nostra: se qualcun altro ha riscritto la
   * cartella (HACS, «Aggiorna») la si riprende, e se e' sparita (tolta da
   * HACS) la si rimette — ma solo se in Home Assistant ci sono ancora le sue
   * voci. Senza voci e' stata tolta davvero: si dimentica. */
  async riprendiSeInCarico() {
    try {
      if (!this.inCarico || !this.portata) return false;
      if (this.installata && this.nostra) return false;
      /* Qualcuno ne ha messa una piu' nuova di quella che porta l'add-on: non
       * la si riporta indietro. La si riprende quando l'add-on la raggiunge. */
      if (
        this.installata &&
        !nonPiuVecchia(versioneDi(this.sorgente), versioneDi(this.destinazione))
      )
        return false;
      if (!this.installata) {
        let voci;
        try {
          voci = await this.casa.chiedi({ type: "config_entries/get" });
        } catch (_errore) {
          /* Home Assistant non risponde (si sta riavviando): si riprova dopo. */
          return false;
        }
        if (!(voci || []).some((v) => v?.domain === this.dominio)) {
          rmSync(this.ricordo, { force: true });
          this.registro.info(
            `${this.sigla}: tolta da casa e senza voci, non la tengo piu' in carico`,
          );
          return false;
        }
      }
      this._copia();
      writeFileSync(join(this.destinazione, DA_RIAVVIARE), "", "utf8");
      this.registro.info(
        `${this.sigla}: la cartella non era piu' la nostra, rimessa la ${versioneDi(this.sorgente)}: vale dal prossimo riavvio di Home Assistant`,
      );
      return true;
    } catch (errore) {
      this.registro.attenzione(`${this.sigla}: non l'ho ripresa: ${errore?.message || errore}`);
      return false;
    }
  }

  /** All'avvio del ponte: la nostra si tiene al passo con l'add-on. Una
   * cartella che non c'e' resta che non c'e' — la si porta solo a chi la
   * chiede — e una che non e' nostra non si tocca. */
  aggiornaSeNostra() {
    try {
      if (!this.portata || !this.installata || !this.nostra) return false;
      if (firmaDi(this.destinazione) === firmaDi(this.sorgente)) return false;
      const pariVersione = versioneDi(this.destinazione) === versioneDi(this.sorgente);
      this._copia();
      if (pariVersione) writeFileSync(join(this.destinazione, DA_RIAVVIARE), "", "utf8");
      this.registro.info(
        `${this.sigla}: integrazione aggiornata alla ${versioneDi(this.sorgente)}, vale dal prossimo riavvio di Home Assistant`,
      );
      return true;
    } catch (errore) {
      this.registro.attenzione(
        `${this.sigla}: aggiornamento non riuscito: ${errore?.message || errore}`,
      );
      return false;
    }
  }

  /** «Quando si aggiorna l'add-on devono aggiornarsi anche tutte le
   * integrazioni, automaticamente.» All'avvio del ponte: quella che c'e' in
   * casa segue l'add-on, di chiunque sia. Una messa da HACS o a mano si prende
   * in carico da sola, senza tasto — ma solo se l'add-on ne porta una uguale o
   * piu' nuova: una piu' nuova di quella dell'add-on resta dov'e'. Una
   * cartella che non c'e' resta che non c'e'. */
  seguiLAddon() {
    try {
      if (!this.portata || !this.installata) return false;
      if (this.nostra) return this.aggiornaSeNostra();
      const [nostra, sua] = [versioneDi(this.sorgente), versioneDi(this.destinazione)];
      if (!nonPiuVecchia(nostra, sua)) {
        this.registro.info(
          `${this.sigla}: in casa c'e' la ${sua}, piu' nuova della ${nostra} dell'add-on: resta com'e'`,
        );
        return false;
      }
      this.prendi();
      return true;
    } catch (errore) {
      this.registro.attenzione(
        `${this.sigla}: non l'ho presa in carico: ${errore?.message || errore}`,
      );
      return false;
    }
  }

  /** Se Home Assistant va riavviato perche' gira con una copia che non e'
   * piu' quella su disco: `true`, `false`, o `null` quando non si puo' dire
   * (Home Assistant non risponde). Solo per la nostra, e solo se ha voci:
   * senza, nessuno la usa e Home Assistant la carichera' nuova quando serve. */
  async vuoleIlRiavvio() {
    if (!this.installata || !this.nostra) return false;
    let voci;
    try {
      voci = await this.casa.chiedi({ type: "config_entries/get" });
    } catch (_errore) {
      return null;
    }
    if (!(voci || []).some((v) => v?.domain === this.dominio)) return false;
    const caricata = await this.versioneCaricata();
    if (!caricata) return true;
    if (caricata !== "?" && caricata !== versioneDi(this.destinazione)) return true;
    return this._riavvioInSospeso();
  }

  /** Quale copia aspetta il riavvio: serve a non chiederlo due volte per la
   * stessa. */
  improntaDelRiavvio() {
    let segno = 0;
    try {
      segno = Math.round(statSync(join(this.destinazione, DA_RIAVVIARE)).mtimeMs);
    } catch (_errore) {
      /* Nessun segno: basta la versione. */
    }
    return `${this.dominio}:${firmaDi(this.destinazione)}:${segno}`;
  }

  _copia() {
    /* Prima via la vecchia: un file tolto da una versione non deve restare a
     * farsi importare da Home Assistant. */
    if (this.installata) rmSync(this.destinazione, { recursive: true, force: true });
    mkdirSync(this.destinazione, { recursive: true });
    cpSync(this.sorgente, this.destinazione, { recursive: true, filter: daCopiare });
    writeFileSync(join(this.destinazione, FOGLIETTO), this.foglietto, "utf8");
    this.daGuardare = true;
  }

  async riavvia() {
    rmSync(join(this.destinazione, DA_RIAVVIARE), { force: true });
    if (this.aggiornamenti?.riavvia) return this.aggiornamenti.riavvia();
    try {
      await this.casa.chiedi({ type: "call_service", domain: "homeassistant", service: "restart" });
    } catch (_errore) {
      /* Il filo cade perche' Home Assistant si spegne: e' la risposta. */
    }
    return { avviato: true };
  }

  async rispondi(detto) {
    const id = detto?.id ?? null;
    const tipo = detto?.type;
    if (!this.riconosce(tipo)) return no(id, "unknown_command", `non conosco ${tipo}`);
    const cosa = tipo.slice(this.prefisso.length + 1);
    const lingua = /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(pulito(detto.lingua))
      ? pulito(detto.lingua)
      : "it";
    try {
      if (cosa === "stato") return si(id, await this.stato(lingua));
      if (cosa === "installa") {
        this.installa();
        return si(id, await this.stato(lingua));
      }
      if (cosa === "prendi") {
        this.prendi();
        return si(id, await this.stato(lingua));
      }
      if (cosa === "riavvia") return si(id, await this.riavvia());
      if (cosa === "avvia") {
        if (!(await this.versioneCaricata()))
          return no(
            id,
            "non-caricata",
            this.installata
              ? `Home Assistant non ha ancora caricato l'integrazione ${this.nome}: riavvialo`
              : `l'integrazione ${this.nome} non e' ancora in casa`,
          );
        return si(id, await this.procedure.avvia({ handler: this.dominio, lingua }));
      }
      const flow = pulito(detto.flow_id);
      if (!NUMERO_BUONO.test(flow) || !this.procedure.conosce(flow))
        return no(id, "not_found", "questa procedura non c'e' piu': ricomincia");
      if (cosa === "annulla") return si(id, await this.procedure.annulla({ flow_id: flow }));
      if (cosa === "leggi") return si(id, await this.procedure.leggi({ flow_id: flow, lingua }));
      const dati =
        detto.dati && typeof detto.dati === "object" && !Array.isArray(detto.dati)
          ? detto.dati
          : {};
      if (Buffer.byteLength(JSON.stringify(dati)) > RISPOSTA_AL_PIU)
        return no(id, "invalid_format", "risposta troppo lunga");
      return si(id, await this.procedure.passo({ flow_id: flow, dati, lingua }));
    } catch (errore) {
      /* Il messaggio e basta: mai i dati della domanda, che portano passphrase
       * e codice. */
      this.registro.errore(`${this.sigla}: ${errore?.code || ""} ${errore?.message || errore}`);
      const messaggio =
        ["non-portata", "occupata"].includes(errore?.code) ||
        String(errore?.code || "").startsWith("http_")
          ? String(errore.message)
          : "non ha funzionato";
      return no(id, errore?.code === "occupata" ? "occupata" : `ponte_${this.sigla}`, messaggio);
    }
  }
}

/** Le centrali delle altre marche: la stessa strada, per l'integrazione
 * `gdahome_antifurto` (`ponte/antifurto/*`). */
/* ── Il riavvio di Home Assistant, da solo ───────────────────────────────
 *
 * Una copia nuova su disco non basta: Home Assistant tiene in memoria quella
 * di prima finche' non riparte. Finora lo diceva la plancia, con un tasto; ma
 * chi aggiorna l'add-on si aspetta di avere finito. Qui, quando una delle
 * integrazioni portate e in uso e' cambiata, Home Assistant si riavvia da
 * solo — una volta.
 *
 * Le cautele:
 *  - solo se Home Assistant e' su e ha finito di partire (`RUNNING`): mentre
 *    parte la copia nuova la sta gia' caricando;
 *  - solo per le integrazioni con delle voci, cioe' che qualcuno usa;
 *  - una volta per copia: quello per cui si e' gia' chiesto si ricorda nei
 *    dati dell'add-on, e se dopo il riavvio la copia non e' ancora quella
 *    (un'integrazione che non si carica) non si riprova all'infinito;
 *  - il riavvio e' quello di Impostazioni, che prima controlla la
 *    configurazione: se Home Assistant dice di no, resta il tasto. */
export class RiavvioPerLeIntegrazioni {
  constructor({
    casa,
    integrazioni = [],
    riavvia,
    registro = null,
    ricordo = join(process.env.PONTE_RICORDI || "/data", "integrazioni-riavvio-chiesto"),
  } = {}) {
    this.casa = casa;
    this.integrazioni = integrazioni;
    this.riavvia = riavvia;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {} };
    this.ricordo = ricordo;
    this.inCorso = false;
  }

  _gia() {
    try {
      return readFileSync(this.ricordo, "utf8").trim();
    } catch (_errore) {
      return "";
    }
  }

  /** Guarda, e se serve riavvia. Dice cosa ha fatto: `niente`, `aspetta`
   * (Home Assistant non c'e' o sta partendo), `gia-chiesto`, `riavviato`,
   * `rifiutato`. */
  async guarda() {
    const sospese = this.integrazioni.filter((una) => una.daGuardare);
    if (!sospese.length || this.inCorso) return "niente";
    this.inCorso = true;
    try {
      let stato;
      try {
        stato = (await this.casa.chiedi({ type: "get_config" }))?.state;
      } catch (_errore) {
        return "aspetta";
      }
      if (stato !== "RUNNING") return "aspetta";
      const vogliono = [];
      for (const una of sospese) {
        const risposta = await una.vuoleIlRiavvio();
        if (risposta === null) return "aspetta";
        if (risposta) vogliono.push(una);
        else una.daGuardare = false;
      }
      if (!vogliono.length) return "niente";
      for (const una of vogliono) una.daGuardare = false;
      const impronta = vogliono
        .map((una) => una.improntaDelRiavvio())
        .sort()
        .join(" ");
      const nomi = vogliono.map((una) => una.nome).join(", ");
      if (this._gia() === impronta) {
        this.registro.attenzione(
          `integrazioni: ${nomi} aspetta ancora il riavvio di Home Assistant, ma l'ho gia' chiesto una volta: resta il tasto nella plancia`,
        );
        return "gia-chiesto";
      }
      try {
        mkdirSync(dirname(this.ricordo), { recursive: true });
        writeFileSync(this.ricordo, `${impronta}\n`, "utf8");
      } catch (errore) {
        /* Senza poterlo ricordare non si riavvia: meglio un tasto da premere
         * che una casa che riparte a ogni minuto. */
        this.registro.attenzione(
          `integrazioni: non riavvio Home Assistant da solo, non posso ricordarlo: ${errore?.message || errore}`,
        );
        return "rifiutato";
      }
      this.registro.info(
        `integrazioni: ${nomi} aggiornata con l'add-on, riavvio Home Assistant per caricarla`,
      );
      try {
        await this.riavvia();
      } catch (errore) {
        this.registro.attenzione(
          `integrazioni: Home Assistant non si e' riavviato (${errore?.message || errore}): resta il tasto nella plancia`,
        );
        return "rifiutato";
      }
      return "riavviato";
    } finally {
      this.inCorso = false;
    }
  }
}

export function centraleAntifurto({
  casa,
  registro = null,
  aggiornamenti = null,
  sorgente = process.env.PONTE_ANTIFURTO || "/app/integrazioni/gdahome_antifurto",
  destinazione,
} = {}) {
  return new CentraleTecnoalarm({
    casa,
    registro,
    aggiornamenti,
    dominio: DOMINIO_ANTIFURTO,
    prefisso: PREFISSO_ANTIFURTO,
    nome: "GdAHome Antifurto",
    sorgente,
    ...(destinazione ? { destinazione } : {}),
  });
}

/** L'integrazione GdANav: la stessa strada, dal Config di «Auto e viaggi»
 * (`ponte/gdanav/*`). E' la copia della repository di GdANav allo stesso
 * commit dell'app (`strumenti/porta-l-integrazione-gdanav.mjs`). */
export function integrazioneGdanav({
  casa,
  registro = null,
  aggiornamenti = null,
  sorgente = process.env.PONTE_GDANAV || "/app/integrazioni/gdanav",
  destinazione,
  ricordo,
} = {}) {
  return new CentraleTecnoalarm({
    casa,
    registro,
    aggiornamenti,
    dominio: DOMINIO_GDANAV,
    prefisso: PREFISSO_GDANAV,
    nome: "GdANav",
    foglietto: FOGLIETTO_DI_GDANAV,
    sorgente,
    ...(destinazione ? { destinazione } : {}),
    ...(ricordo ? { ricordo } : {}),
  });
}

/** I processori audio: la stessa strada, dal Config del pannello a muro
 * (`ponte/audio/*`), per l'integrazione `gdahome_audio`. */
export function integrazioneAudio({
  casa,
  registro = null,
  aggiornamenti = null,
  sorgente = process.env.PONTE_AUDIO || "/app/integrazioni/gdahome_audio",
  destinazione,
} = {}) {
  return new CentraleTecnoalarm({
    casa,
    registro,
    aggiornamenti,
    dominio: DOMINIO_AUDIO,
    prefisso: PREFISSO_AUDIO,
    nome: "GdAHome Audio",
    foglietto: FOGLIETTO_DELL_AUDIO,
    conLeEntita: true,
    sorgente,
    ...(destinazione ? { destinazione } : {}),
  });
}

/** GdAAuto, l'auto letta dall'account del costruttore: la stessa strada, dal
 * Config di «Auto e viaggi» (`ponte/gdaauto/*`). E' la copia della sua
 * repository al commit di `ORIGINE.json`
 * (`strumenti/porta-l-integrazione-gdaauto.mjs`). */
export function integrazioneGdaauto({
  casa,
  registro = null,
  aggiornamenti = null,
  sorgente = process.env.PONTE_GDAAUTO || "/app/integrazioni/gdaauto",
  destinazione,
  ricordo,
} = {}) {
  return new CentraleTecnoalarm({
    casa,
    registro,
    aggiornamenti,
    dominio: DOMINIO_GDAAUTO,
    prefisso: PREFISSO_GDAAUTO,
    nome: "GdAAuto",
    foglietto: FOGLIETTO_DI_GDAAUTO,
    sorgente,
    ...(destinazione ? { destinazione } : {}),
    ...(ricordo ? { ricordo } : {}),
  });
}
