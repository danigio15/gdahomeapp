/* Le case che questo quadro segue.
 *
 * Di ognuna si tiene poco: l'ultimo rapporto, il giorno in cui e' arrivata la
 * prima, e **quanti rapporti sono arrivati per ogni giorno** — che e' tutto
 * quello che serve per disegnare la striscia dei quattordici giorni.
 *
 * ─── Il nome sta qui, e ci resta ─────────────────────────────────────────
 *
 * «Rossi — via Verdi 12» dalla casa non arriva: lo scrive l'installatore, e
 * **e' l'unica cosa in tutto questo quadro che parli di una persona**. Sta
 * sulla sua macchina perche' con quella persona il contratto ce l'ha lui, e
 * non passa mai per nessun'altra parte: la casa non lo manda, non lo riceve e
 * non lo saprebbe leggere.
 *
 * ─── Il lavoro chiesto, e perche' sta qui ────────────────────────────────
 *
 * Quando l'installatore preme «Installa» su una casa, quel comando **aspetta
 * qui** finche' la casa non passa a prenderselo. Non si va a bussare a nessuno:
 * verso una casa non c'e' nessuna porta, ed e' il pezzo di questo progetto che
 * vale di piu' — la casa manda il rapporto ogni minuto, e nella risposta trova
 * cosa fare.
 *
 * Uno per casa e non una coda. Due aggiornamenti insieme su un impianto solo
 * vogliono dire non sapere quale dei due non e' tornato, ed e' la stessa regola
 * che il cruscotto scrive a chi lo guarda.
 *
 * ─── Perche' i giorni e non le ore ───────────────────────────────────────
 *
 * Tenere ogni rapporto vorrebbe dire novantasei righe al giorno per casa, e
 * su quaranta case quattromila righe al giorno per una striscia di quattordici
 * caselle. Si tiene un numero per giorno — quante ne sono arrivate — e la
 * striscia si ricava da quello: pieno se ne sono arrivate quasi tutte, a meta'
 * se qualcuna, vuoto se nessuna.
 */

import { join } from "node:path";

import { Archivio } from "./archivio.js";
import { iControlli, lePastiglie, loStato } from "./controlli.js";

const GIORNO = 24 * 60 * 60 * 1000;

/* «Tutte quelle che ci sono, di chiunque siano.» La usa solo chi tiene il
 * quadro, per contarle; non e' un valore di serie da nessuna parte, cosi' una
 * chiamata che vede tutto si riconosce a occhio leggendo. */
export const TUTTE = Symbol("tutte le case, di chiunque");

/** Quanti giorni di storia si tengono. Come la striscia, piu' un po'. */
export const GIORNI_TENUTI = 21;

/** Quanti ne disegna la striscia. */
export const GIORNI_NELLA_STRISCIA = 14;

/* Quale frazione dei rapporti attesi in un giorno basta a chiamarlo pieno.
 * Non il cento per cento: un riavvio di Home Assistant, un aggiornamento, un
 * blackout di dieci minuti sono cose normali, e una striscia che si annerisce
 * a ogni riavvio non si guarda piu'. */
const BASTA_COSI = 0.75;

/* Quanto si tiene da parte un lavoro che nessuno viene a prendere.
 *
 * Una casa che parla manda un rapporto al minuto, quindi se in dieci minuti non
 * e' passata a prenderselo vuol dire che e' spenta, o che non arriva piu' fuori.
 * Tenerglielo li' per giorni vorrebbe dire un aggiornamento che parte da solo
 * la notte che quella casa torna su, quando chi l'ha chiesto se n'e'
 * dimenticato. Scaduto si butta, e se serve ancora si ripreme il tasto. */
export const UN_LAVORO_ASPETTA = 10 * 60 * 1000;

const ilGiorno = (quando) => new Date(quando).toISOString().slice(0, 10);

/** Com'e' fatto il profilo di una plancia. La stessa regola del ponte. */
export const PROFILO_VALIDO = /^[a-z0-9][a-z0-9-]{0,40}$/;

/** Quante plance si tengono per casa. La stessa misura del ponte (`QUANTE_AL_MASSIMO`). */
export const PLANCE_AL_MASSIMO = 30;

/* Il nome del cassetto di una plancia nuova, dal titolo: la stessa regola con
 * cui lo fa il ponte (`nomeDelCassetto` in `plance.js`), rifatta qui perche'
 * i nomi scelti hanno bisogno di una chiave prima ancora che la plancia
 * esista in casa. Minuscole, cifre e trattini; un titolo che non lascia
 * niente diventa «plancia». Un po' piu' corto di quello del ponte, per
 * lasciare posto al numero quando due si chiamano uguali. */
function nomeDelCassetto(titolo, giaPrese) {
  const radice =
    String(titolo || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36) || "plancia";
  let quale = /^[a-z0-9]/.test(radice) ? radice : `p-${radice}`;
  let numero = 2;
  while (giaPrese.has(quale)) {
    quale = `${radice}-${numero}`;
    numero += 1;
  }
  return quale;
}

/* Un nome scelto per una plancia, ripulito per finire in una pagina di casa
 * d'altri: via i segni che li' vogliono dire qualcosa, e quaranta lettere al
 * massimo, che e' quanto un titolo di plancia puo' essere lungo nel ponte. */
const unaVeste = (testo) =>
  String(testo ?? "")
    .replace(/[<>"'&]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);

const testo = (valore, quanto = 120) =>
  String(valore ?? "")
    .trim()
    .slice(0, quanto);

export class CaseSeguite {
  constructor({ cartella = "./dati", adesso = () => Date.now() } = {}) {
    this.adesso = adesso;
    this.archivio = new Archivio(join(cartella, "case.json"), { case: [] });
    /* Chi avvisare quando a una casa viene chiesto qualcosa.
     *
     * Serve al filo tenuto aperto: una casa sta ferma su `/attesa` e il server
     * le risponde **nell'istante** in cui qualcuno preme «Installa», invece di
     * far aspettare il rapporto del minuto dopo. Lo monta il server, che e'
     * l'unico che sa chi sta aspettando; qui dentro non c'e' niente di
     * asincrono e non ci deve essere. */
    this.alLavoro = null;
  }

  get lista() {
    return this.archivio.dati.case;
  }

  quella(casa) {
    return this.lista.find((una) => una.casa === casa) ?? null;
  }

  /**
   * Un rapporto e' arrivata.
   *
   * Una matricola mai vista **nasce qui**, senza nome: e' il momento in cui una
   * casa entra nel quadro, e chi l'ha installata le da' un nome quando la vede
   * comparire.
   */
  deposita(casa, carta, di = null) {
    const ora = this.adesso();
    let una = this.quella(casa);
    const nuova = !una;
    if (!una) {
      una = {
        casa,
        /* Di chi e' questa casa: e' quello che la fa comparire nella pagina di
         * un installatore e non in quella di un altro. Lo dice l'invito con
         * cui e' entrata — e lo **ridice a ogni rapporto**, qui sotto. */
        di,
        nome: "",
        da: ora,
        vistaIl: ora,
        carta: null,
        giorni: {},
        /* Quando si e' mandato l'avviso che questa casa tace. E' il segno di
         * «di questa l'ho gia' detto»: si mette mandando, si toglie quando
         * torna a parlare. Senza, una casa offline da tre giorni sarebbe una
         * notizia a ogni giro invece che una sola volta. */
        avvisataIl: null,
        /* Il lavoro che aspetta di essere consegnato a questa casa, o `null`.
         * Ne sta uno per volta: il perche' e' in cima al file. */
        lavoro: null,
        /* Le vesti delle sue plance: profilo → {titolo, velo}. Vedi `vesti`. */
        vesti: {},
      };
      this.lista.push(una);
    }
    una.vistaIl = ora;
    una.carta = carta;
    this._cambiaPadrone(una, di, ora);
    this._allineaLeVesti(una);

    /* La casa ha risposto di quel lavoro: da qui in poi lo stato lo racconta
     * lei, nel rapporto, e questo non serve piu'. Uno solo dei due lo puo'
     * sapere per davvero, ed e' quella che lo sta facendo. */
    if (una.lavoro && carta?.lavoro?.id === una.lavoro.id) una.lavoro = null;
    /* E quello che nessuno e' venuto a prendere scade: vedi `UN_LAVORO_ASPETTA`. */
    if (una.lavoro && ora - una.lavoro.chiesto > UN_LAVORO_ASPETTA) una.lavoro = null;
    una.giorni[ilGiorno(ora)] = (una.giorni[ilGiorno(ora)] || 0) + 1;

    /* Il giorno in cui «il collaudo si e' chiuso» non si tiene piu': non c'e'
     * piu' un collaudo da chiudere. Si butta dalle case che ce l'hanno scritto,
     * cosi' l'archivio non si porta dietro per anni un campo che non legge
     * nessuno. */
    if ("collaudataIl" in una) delete una.collaudataIl;

    this._potaIGiorni(una, ora);
    /* Fra poco e non adesso: vedi `_salvaFraPoco`. Una casa nuova pero' si
     * scrive subito, perche' e' la cosa che chi installa sta aspettando. */
    if (nuova) this.salva();
    else this._salvaFraPoco();
    return una;
  }

  /* Scrive fra poco invece che adesso: le scritture che arrivano nel
   * frattempo si sommano in una sola.
   *
   * Un rapporto cambia questo archivio ogni minuto per ogni casa, e
   * riscriverlo tutto, sincrono, a ogni rapporto voleva dire che quaranta case
   * facevano quaranta riscritture al minuto dello stesso file — e che chi
   * mandava rapporti a raffica teneva il disco occupato. Se il processo cade
   * in mezzo si perde al massimo il conto di qualche rapporto, non l'archivio,
   * che resta quello scritto per ultimo. Ogni altra modifica — un nome, un
   * lavoro chiesto — si scrive subito, e si porta dietro anche questa. */
  _salvaFraPoco(quanto = 5000) {
    if (this._fraPoco) return;
    this._fraPoco = setTimeout(() => {
      this._fraPoco = null;
      try {
        this.archivio.salva();
      } catch (_errore) {
        /* Al giro dopo si riprova: quello in memoria e' quello buono. */
      }
    }, quanto);
    this._fraPoco.unref?.();
  }

  /** Scrive adesso, e toglie di mezzo quello che doveva scrivere fra poco. */
  salva() {
    if (this._fraPoco) {
      clearTimeout(this._fraPoco);
      this._fraPoco = null;
    }
    this.archivio.salva();
  }

  /** Se c'e' una scrittura in sospeso, la fa adesso: serve spegnendo. */
  salvaSeServe() {
    if (this._fraPoco) this.salva();
  }

  /**
   * Questa casa ha cambiato padrone?
   *
   * Qui sopra c'era scritto che di chi e' una casa «da qui non si muove». Era
   * vero quando riabbinare non si poteva. Da quando si puo' — si incolla in
   * configurazione l'invito di un altro installatore, e la chiave viene
   * **sostituita** (`chiavi.riconosci`) — era un guasto, e di quelli che non
   * si vedono: la chiave passava al nuovo, questa riga restava del vecchio, e
   * siccome e' **questa riga** a decidere chi vede cosa, la casa spariva a
   * tutti e due. Nel cruscotto del nuovo: zero impianti. Nel conto della
   * gestione: un impianto rimasto solo, di una matricola che magari non
   * esiste nemmeno piu' perche' quell'installatore e' stato tolto.
   *
   * `null` non sposta niente: vuol dire «non me l'hanno detto», non «di
   * nessuno». Chi deposita per davvero — `/rapporto`, l'unico — lo dice
   * sempre, perche' l'ha appena verificato contro una chiave.
   *
   * ─── Cosa si porta dietro e cosa no ──────────────────────────────────────
   *
   * L'impianto e' lo stesso: i giorni e la carta restano. Quello
   * che se ne va e' **quello che il vecchio aveva scritto lui**. Il nome per
   * primo: non e' il nome dell'impianto, e' la nota che si e' preso chi lo
   * seguiva, e li' dentro ci finisce il cognome del cliente o la via. I
   * clienti di Rossi non sono affari di Bianchi, e questo vale anche il giorno
   * che una casa passa dall'uno all'altro.
   *
   * E se ne va il lavoro in coda: un aggiornamento chiesto dal vecchio non lo
   * si consegna a una casa che adesso e' di un altro.
   */
  _cambiaPadrone(una, di, ora = this.adesso()) {
    if (di === null || di === undefined || una.di === di) return;
    una.di = di;
    /* Da quando e' di questo installatore. `da` resta il giorno in cui
     * l'impianto e' entrato nel quadro; questo e' il giorno in cui e' entrato
     * fra le case **sue**, che per una casa passata di mano e' un altro. */
    una.suaDal = ora;
    una.nome = "";
    una.lavoro = null;
    una.avvisataIl = null;
    /* E le vesti delle plance: i nomi che il vecchio aveva scelto sono suoi,
     * e la casa se li toglie al rapporto dopo. */
    una.vesti = {};
  }

  /**
   * Le vesti di una plancia di questa casa: il **titolo**, che va nel menu
   * laterale di Home Assistant e in cima alla home, e la parola del **velo**,
   * quella che compare col logo dell'installatore mentre la pagina si apre.
   * Le sceglie lui dal cruscotto, plancia per plancia, e la casa se le porta
   * via con la risposta al rapporto (`leVesti`).
   *
   * Si veste solo una plancia che la casa ha detto di avere nell'ultimo
   * rapporto (`plance.elenco`): un profilo inventato non finirebbe in nessun
   * menu, e resterebbe scritto qui per sempre. Un impianto con l'add-on di
   * ieri l'elenco non lo manda, e allora non si veste niente: lo si dice,
   * cosi' chi installa sa che deve aggiornarlo. Tutte e due vuote tolgono la
   * scelta.
   *
   * `di` e' un lucchetto e non un filtro, come per `rinomina`.
   *
   * Torna `{errore}` — `non_sua`, `senza_elenco`, `non_ce` — o `{vesti}`.
   */
  vesti(casa, profilo, { titolo, velo } = {}, di) {
    const una = this.quella(casa);
    if (!una || (di !== TUTTE && una.di !== di)) return { errore: "non_sua" };
    const elenco = Array.isArray(una.carta?.plance?.elenco) ? una.carta.plance.elenco : null;
    if (!elenco) return { errore: "senza_elenco" };
    const quale = String(profilo || "");
    if (!una.vesti || typeof una.vesti !== "object") una.vesti = {};
    /* Una che la casa deve ancora creare si veste come le altre: e' il modo
     * di correggerle il nome prima che nasca. */
    const inAttesa = una.vesti[quale]?.nuova === true;
    if (!PROFILO_VALIDO.test(quale) || (!inAttesa && !elenco.some((p) => p?.profilo === quale))) {
      return { errore: "non_ce" };
    }
    const pulite = { titolo: unaVeste(titolo), velo: unaVeste(velo) };
    if (!pulite.titolo && !pulite.velo) {
      /* Tutte e due vuote: via la scelta. Per una in attesa vuol dire che la
       * casa non la crea. */
      delete una.vesti[quale];
    } else if (inAttesa && !pulite.titolo) {
      return { errore: "senza_nome" };
    } else {
      una.vesti[quale] = inAttesa ? { ...pulite, nuova: true } : pulite;
    }
    this.salva();
    return { vesti: this.leVesti(una) };
  }

  /**
   * Una plancia in piu', voluta dal cruscotto.
   *
   * Qui nasce solo la **scelta**: il profilo, col titolo e la parola del
   * velo, segnata `nuova`. La casa la crea al rapporto dopo (`Plance.vesti`
   * nel ponte), vuota come una aggiunta dall'app, e dal rapporto successivo
   * compare nell'elenco: a quel punto non e' piu' nuova, ed e' come le altre
   * (`_allineaLeVesti`). Da qui una plancia non si toglie: si toglie da casa.
   *
   * Otto per casa, contando quelle in attesa: la stessa misura del ponte,
   * che se no la nona la rifiuterebbe in silenzio.
   */
  nuovaPlancia(casa, { titolo, velo } = {}, di) {
    const una = this.quella(casa);
    if (!una || (di !== TUTTE && una.di !== di)) return { errore: "non_sua" };
    const elenco = Array.isArray(una.carta?.plance?.elenco) ? una.carta.plance.elenco : null;
    if (!elenco) return { errore: "senza_elenco" };
    const nome = unaVeste(titolo);
    if (!nome) return { errore: "senza_nome" };
    if (!una.vesti || typeof una.vesti !== "object") una.vesti = {};
    const inCasa = elenco.map((p) => String(p?.profilo || ""));
    const inAttesa = Object.entries(una.vesti).filter(
      ([p, v]) => v?.nuova === true && !inCasa.includes(p),
    ).length;
    if (inCasa.length + inAttesa >= PLANCE_AL_MASSIMO) return { errore: "troppe" };
    const profilo = nomeDelCassetto(nome, new Set([...inCasa, ...Object.keys(una.vesti)]));
    una.vesti[profilo] = { titolo: nome, velo: unaVeste(velo), nuova: true };
    this.salva();
    return { profilo, vesti: this.leVesti(una) };
  }

  /* Le vesti seguono la casa. Una plancia voluta dal cruscotto, appena la
   * casa la manda nell'elenco, non e' piu' nuova; le vesti di una plancia che
   * la casa non ha piu' se ne vanno, cosi' se in casa la tolgono non rinasce
   * e qui non resta scritto niente per sempre. Senza elenco — l'add-on di
   * ieri — non si tocca niente. */
  _allineaLeVesti(una) {
    const elenco = Array.isArray(una.carta?.plance?.elenco) ? una.carta.plance.elenco : null;
    if (!elenco || !una.vesti || typeof una.vesti !== "object") return;
    const inCasa = new Set(elenco.map((p) => String(p?.profilo || "")));
    for (const [profilo, veste] of Object.entries(una.vesti)) {
      if (inCasa.has(profilo)) {
        if (veste?.nuova) delete veste.nuova;
      } else if (veste?.nuova !== true) {
        delete una.vesti[profilo];
      }
    }
  }

  /** Le vesti da mandare a una casa, o `null` se non ne ha nessuna. */
  leVesti(una) {
    const sue = una?.vesti;
    return sue && typeof sue === "object" && Object.keys(sue).length ? { ...sue } : null;
  }

  leVestiDi(casa) {
    return this.leVesti(this.quella(casa));
  }

  /* `di` e' un lucchetto, non un filtro: senza, l'installatore che scrivesse a
   * mano la matricola di una casa di un altro potrebbe rinominargliela. */
  rinomina(casa, nome, di) {
    const una = this.quella(casa);
    if (!una || (di !== TUTTE && una.di !== di)) return false;
    una.nome = String(nome ?? "")
      .trim()
      .slice(0, 80);
    this.salva();
    return true;
  }

  togli(casa, di) {
    const prima = this.lista.length;
    this.archivio.dati.case = this.lista.filter(
      (una) => !(una.casa === casa && (di === TUTTE || una.di === di)),
    );
    if (this.lista.length !== prima) this.salva();
    return this.lista.length !== prima;
  }

  /**
   * Quello che la console disegna, gia' deciso.
   *
   * Lo stato e le spunte si calcolano **qui** e non nella pagina: se le regole
   * stessero in tutt'e due i posti, il giorno che una cambia ne cambierebbe una
   * sola, e due schermi direbbero due cose diverse della stessa casa.
   */
  /* `di` non ha un valore di serie **apposta**: chiamarla senza vorrebbe dire
   * l'elenco di tutti, cioe' le case di installatori diversi mescolate in una pagina
   * sola. Chi ne ha davvero bisogno — chi tiene il quadro, per contarle — passa
   * `TUTTE`, e cosi' quella riga si vede leggendo. */
  elenco(di) {
    const ora = this.adesso();
    return this.lista
      .filter((una) => di === TUTTE || una.di === di)
      .map((una) => this.vestita(una, ora))
      .sort((una, altra) => {
        /* Prima quelle che chiedono qualcosa, e fra quelle prima le offline: chi
         * apre questa pagina la mattina vuole trovarsi in cima quello che gli
         * tocca, non l'ordine in cui le ha installate. */
        const peso = { offline: 0, guardare: 1, posto: 2 };
        const differenza = peso[una.stato.chiave] - peso[altra.stato.chiave];
        if (differenza !== 0) return differenza;
        return (una.nome || una.casa).localeCompare(altra.nome || altra.casa);
      });
  }

  /**
   * L'installatore chiede a una casa di installare qualcosa.
   *
   * Si nomina per **nome e salto di versione**, non per entita': nel rapporto
   * l'entita' non c'e' — `update.camera_di_marco_termostato` direbbe chi abita
   * in quella casa e in quale stanza — e quindi qui non c'e' niente da
   * nominare se non quello che si e' visto. Il vantaggio viene gratis: se nel
   * frattempo quella versione e' gia' stata messa, il salto non torna e in casa
   * non si fa niente.
   *
   * `di` e' un lucchetto e non un filtro, come per `rinomina`: senza, chi
   * scrivesse a mano la matricola di una casa di un altro gliela aggiornerebbe.
   *
   * Torna il lavoro messo in attesa, o `null` se non si e' potuto.
   */
  chiediUnLavoro(casa, { cosa = "installa", nome, da, a } = {}, di) {
    const una = this.quella(casa);
    if (!una || (di !== TUTTE && una.di !== di)) return null;
    /* La casa deve aver aperto la manutenzione. E' garbo, non sicurezza: il no
     * che conta lo dice la casa, in `lavori.js`, e lo direbbe lo stesso. Ma
     * mettere in coda un comando che si sa gia' che verra' rifiutato vuol dire
     * far aspettare dieci minuti una risposta che e' gia' scritta. */
    /* Tre verbi, e nessun altro. «Installa» si nomina per nome e salto di
     * versione; «riavvia» — Home Assistant, tutto — non ha niente da nominare:
     * e' quella casa, e basta; «configura» nomina la plancia, col suo profilo,
     * e in `da` porta la revisione su cui l'installatore ha scritto.
     *
     * I primi due passano dalla manutenzione. Il terzo ha la sua casella,
     * `quadro_configurazione`, che la casa dice nel rapporto come dice l'altra:
     * un permesso a parte, perche' lasciar installare e lasciar rimettere mano
     * alla propria plancia non sono la stessa cosa. */
    if (cosa !== "installa" && cosa !== "riavvia" && cosa !== "configura") return null;
    if (cosa === "configura") {
      if (una.carta?.configurazione !== true) return null;
    } else if (una.carta?.manutenzione !== true) return null;
    const quale =
      cosa === "riavvia"
        ? { nome: "", da: "", a: "" }
        : { nome: testo(nome), da: testo(da, 40), a: testo(a, 40) };
    if (cosa === "installa" && (!quale.nome || !quale.a)) return null;
    if (cosa === "configura" && !quale.nome) return null;
    /* Uno per volta. Quello vecchio scaduto pero' non blocca niente: una casa
     * spenta da un'ora non deve impedire di richiedere la stessa cosa. */
    const ora = this.adesso();
    if (una.lavoro && ora - una.lavoro.chiesto <= UN_LAVORO_ASPETTA) return null;
    una.lavoro = {
      /* Un numero che non si ripete, e che serve a una cosa sola: far
       * riconoscere alla casa un comando che ha gia' fatto. La risposta a un
       * rapporto puo' arrivare due volte — la casa riprova, qui non si e' fatto
       * in tempo a segnarselo — e un tasto premuto una volta non deve
       * installare due volte. */
      id: `${ora.toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      cosa,
      ...quale,
      chiesto: ora,
      mandato: null,
    };
    this.salva();
    /* E se quella casa e' li' che aspetta, lo sa adesso. Dopo il salvataggio:
     * chi si sveglia va a rileggere, e deve trovare quello che c'e' scritto. */
    try {
      this.alLavoro?.(casa);
    } catch (_errore) {
      /* Chi ascolta ha sbagliato: non e' un motivo per non aver chiesto il
       * lavoro, che e' gia' scritto. Al rapporto dopo la casa lo trova
       * lo stesso. */
    }
    return { ...una.lavoro };
  }

  /**
   * Cosa dare a questa casa, adesso che e' passata.
   *
   * Si chiama rispondendo a un rapporto. Segna il momento in cui e' stato
   * consegnato: da li' in poi lo stato lo racconta la casa.
   */
  ilLavoroDa(casa) {
    const una = this.quella(casa);
    if (!una?.lavoro) return null;
    /* **Una volta sola**, e non «finche' la casa non conferma».
     *
     * Se una casa se lo porta via e poi non ne parla piu' — un ponte vecchio
     * che quella riga non la manda, un'installazione che porta giu' il
     * processo, e gdahome che aggiorna se stesso fa proprio questo — riofrirlo
     * al rapporto dopo vorrebbe dire rifarlo partire ogni minuto. La casa si
     * difende da sola riconoscendo l'`id`, ma quella memoria muore col
     * processo, ed e' il processo che si sta aggiornando.
     *
     * Il costo, detto: se la risposta si perde per strada, quel comando non
     * arriva e non arrivera'. Chi l'ha chiesto ripreme il tasto, e non succede
     * niente di irreparabile. L'altro verso non e' cosi'. */
    if (una.lavoro.mandato) return null;
    const ora = this.adesso();
    if (ora - una.lavoro.chiesto > UN_LAVORO_ASPETTA) {
      una.lavoro = null;
      this.salva();
      return null;
    }
    una.lavoro.mandato = ora;
    this.salva();
    const { id, cosa, nome, da, a } = una.lavoro;
    return { id, cosa, nome, da, a };
  }

  /** L'installatore ci ripensa, prima che la casa passi a prenderselo. */
  annullaIlLavoro(casa, di) {
    const una = this.quella(casa);
    if (!una || (di !== TUTTE && una.di !== di) || !una.lavoro) return false;
    una.lavoro = null;
    this.salva();
    return true;
  }

  /** Segna che di questa si e' parlato, o che non se ne parla piu'. */
  segnaAvvisata(casa, quando) {
    const una = this.quella(casa);
    if (!una) return false;
    una.avvisataIl = quando;
    this.salva();
    return true;
  }

  /**
   * Via tutte le case di uno.
   *
   * La meta' di «elimina» che si vede: spariscono dall'elenco, dai conti, e
   * con loro se ne va la storia — i giorni, i nomi che gli aveva dato,
   * l'ultimo rapporto. Non c'e' un cestino, e non ci deve essere: «elimina»
   * che tiene una copia da qualche parte e' un «nascondi» che si chiama in un
   * altro modo.
   *
   * Torna quante ne ha buttate.
   */
  toglieTutto(di) {
    if (!di) return 0;
    const prima = this.lista.length;
    this.archivio.dati.case = this.lista.filter((una) => una.di !== di);
    const andate = prima - this.lista.length;
    if (andate) this.salva();
    return andate;
  }

  /** Quante ne segue uno. E' il numero su cui si misura il suo limite. */
  quante(di) {
    return this.lista.filter((una) => una.di === di).length;
  }

  /**
   * Quante entita' in tutto, sommando le sue case.
   *
   * E' il numero che chi tiene il quadro vuole vedere accanto a «quante case»:
   * dodici impianti da ottanta entita' e dodici da trecento sono due lavori
   * diversi, e il conto delle case da solo non lo dice. Una casa che non ha
   * ancora mandato niente conta zero, non manca.
   */
  entita(di) {
    return this.lista
      .filter((una) => una.di === di)
      .reduce((tutte, una) => tutte + (Number(una.carta?.entita?.totali) || 0), 0);
  }

  /**
   * Le case rimaste senza nessuno che le guardi.
   *
   * Quando un installatore si toglie, i suoi impianti **restano**: sono impianti che
   * funzionano in casa di qualcuno, e spegnerne il monitoraggio perche' chi
   * li ha messi ha smesso di pagare punirebbe il cliente per una faccenda che
   * non e' sua. I loro rapporti continuano ad arrivare.
   *
   * Ma restare invisibili sarebbe un'altra cosa: chi tiene il quadro vedrebbe
   * un totale che non torna con la somma degli installatori e non saprebbe perche'.
   * Questo numero e' li' per quello.
   *
   * Non per ritrovarle il giorno che quell'installatore lo si riaggiunge:
   * riaggiungerlo fa una matricola nuova, e queste restano legate a quella di
   * prima. Si recuperano da davanti — un invito di un installatore vivo,
   * incollato in casa — e allora tornano a qualcuno e questo numero cala.
   */
  orfane(conosciuti = []) {
    const chi = new Set(conosciuti);
    return this.lista.filter((una) => !una.di || !chi.has(una.di)).length;
  }

  vestita(una, ora = this.adesso()) {
    const carta = una.carta;
    return {
      casa: una.casa,
      /* Senza nome si mostra la matricola accorciata: un elenco di righe vuote
       * e' peggio di un elenco di numeri. */
      nome: una.nome || `${una.casa.slice(0, 13)}…`,
      senzaNome: !una.nome,
      da: una.da,
      /* Quando e' stata aggiunta alle case di chi la segue adesso: il giorno
       * in cui e' nata, o quello in cui e' passata a lui. */
      suaDal: Number(una.suaDal) || una.da,
      vistaIl: una.vistaIl,
      giorni: this.striscia(una, ora),
      carta,
      stato: loStato(una, ora),
      controlli: carta ? iControlli(carta) : null,
      pastiglie: carta ? lePastiglie(carta) : [],
      /* Quello che e' stato chiesto e che questa casa non e' ancora passata a
       * prendere. Sta **fuori** dalla carta apposta: la carta e' quello che la
       * casa ha detto, e questo e' quello che le si sta per dire. Mescolarli
       * vorrebbe dire una pagina che non distingue piu' fra «l'ho chiesto» e
       * «sta succedendo». */
      chiesto: una.lavoro && !una.lavoro.mandato ? { ...una.lavoro } : null,
      /* I nomi che l'installatore ha scelto per le plance di questa casa,
       * profilo per profilo. Vuoto per quasi tutte. */
      vesti: una.vesti && typeof una.vesti === "object" ? { ...una.vesti } : {},
    };
  }

  /**
   * La striscia dei quattordici giorni, come stringa.
   *
   * `P` giorno pieno, `M` a meta', `V` offline, spazio «non c'era ancora». Una
   * stringa e non un elenco di oggetti perche' cosi' si legge anche nel
   * registro e in una risposta guardata a occhio, e perche' quattordici
   * caratteri sono quattordici caratteri.
   */
  striscia(una, ora = this.adesso()) {
    const ogni = Number(una.carta?.ogni) || 15;
    let fuori = "";
    for (let i = GIORNI_NELLA_STRISCIA - 1; i >= 0; i -= 1) {
      const quando = ora - i * GIORNO;
      const giorno = ilGiorno(quando);
      /* Un giorno in cui questa casa non esisteva non si giudica: era rosso, e
       * una casa accesa ieri sembrava rotta da due settimane. Si confrontano i
       * **giorni**, non gli istanti: una casa accesa ieri alle undici non ha
       * un ieri a meta'. */
      if (giorno < ilGiorno(una.da)) {
        fuori += " ";
        continue;
      }
      /* Quante ne sarebbero potute arrivare **davvero** in questo giorno: non
       * ventiquattro ore sempre, ma il pezzo di giornata in cui questa casa
       * era gia' accesa e non e' ancora finita. Senza, il giorno in cui una
       * casa si accende e quello in corso sono sempre rossi. */
      const inizio = Math.max(Date.parse(`${giorno}T00:00:00Z`), una.da);
      const fine = Math.min(Date.parse(`${giorno}T00:00:00Z`) + GIORNO, ora);
      const attese = Math.max(1, Math.round((fine - inizio) / (ogni * 60 * 1000)));
      const quante = una.giorni[giorno] || 0;
      fuori += quante >= attese * BASTA_COSI ? "P" : quante > 0 ? "M" : "V";
    }
    return fuori;
  }

  _potaIGiorni(una, ora) {
    const limite = ilGiorno(ora - GIORNI_TENUTI * GIORNO);
    for (const giorno of Object.keys(una.giorni)) {
      if (giorno < limite) delete una.giorni[giorno];
    }
  }
}
