/* Il rapporto: quello che questa casa dice di se' al quadro di chi l'ha
 * installata.
 *
 * Un installatore mette gdahome in quaranta case e poi non ci torna piu'. Il
 * Wi-Fi che cambia, la presa Zigbee che sparisce, Home Assistant fermo a sei
 * mesi fa, il backup che non gira dal giorno dell'installazione: se ne accorge
 * quando squilla il telefono, cioe' quando il cliente e' gia' arrabbiato. Il
 * rapporto e' poche righe di numeri che partono da sole, e gli fanno sapere
 * prima.
 *
 * **E' spenta.** Senza un codice nelle opzioni dell'add-on qui non parte
 * niente e non si apre nessuna connessione: questo file, in una casa
 * qualunque, e' codice che non gira.
 *
 * ─── Cosa c'e' dentro, e cosa non ci deve andare ─────────────────────────
 *
 * Numeri, versioni e nomi di processi. La regola si dice cosi': **cosa c'e'
 * nella scatola, non chi ci abita.** «Mosquitto broker» ed `eth0` sono nomi di
 * prodotti e di schede e non dicono niente di nessuno.
 *
 * Con un'eccezione sola, e dichiarata: **il nome dei dispositivi che in questo
 * momento non rispondono**. Il perche' sta in cima a `salute.js` — una spia
 * che dice «dodici cose sono giu'» e non quali non serve a ripararle, serve a
 * far telefonare — e il prezzo e' scritto nella casella dell'add-on prima che
 * qualcuno incolli il codice: «Luce cucina» dice anche in che stanza sta.
 * Quelli che **funzionano** non escono: di una casa con duecento dispositivi a
 * posto e due giu', il quadro sa due nomi.
 *
 * Fuori restano, e vanno lasciati fuori: i nomi di tutto il resto, i nomi
 * delle stanze, i nomi delle persone, gli stati dei sensori, l'SSID del
 * Wi-Fi, l'indirizzo pubblico, la posizione, le foto, la configurazione della
 * plancia, il contenuto delle segnalazioni.
 *
 * L'indirizzo **sulla rete di casa** invece c'e': `192.168.1.50` non
 * identifica nessuno, e a chi ripara queste macchine serve tutti i giorni —
 * «la scatola ha cambiato indirizzo» e' meta' delle telefonate.
 *
 * ─── Il verso ────────────────────────────────────────────────────────────
 *
 * La casa chiama il quadro, sempre. Il quadro non bussa mai e non potrebbe:
 * una casa di gdahome un indirizzo pubblico non ce l'ha, ed e' tutto il punto
 * del ponte. Nessuna porta da aprire, nessun servizio in ascolto: la stessa
 * forma che ha gia' il filo verso il centralino.
 *
 * ─── Dove non passa ──────────────────────────────────────────────────────
 *
 * Non passa dal centralino di gdahome. Quello instrada e non capisce, e c'e'
 * una prova che controlla che non ci sia niente di leggibile in quello che lo
 * attraversa: farci passare un cruscotto renderebbe falsa quella riga, e
 * farebbe di chi mantiene l'app il custode dei dati di case di altri.
 */

import { randomBytes } from "node:crypto";
import { join } from "node:path";

import {
  gliAddon,
  gliApparati,
  iNodiDelCluster,
  laMacchina,
  laRete,
  leCaselleDelMiniPc,
} from "./ferro.js";
import { ilSegnoDi } from "./segni.js";
import { ilBackup, leBatterie, leEntita } from "./salute.js";
import { PROFILI_AL_MASSIMO, profiloBuono, senzaFlussi } from "./plancia-da-lontano.js";
import { eConfigurata } from "./configurazione.js";
import { Archivio } from "./archivio.js";
import { Registri } from "./registri.js";

/* Dove sta il quadro.
 *
 * **Scritto qui, e non in una casella dell'add-on.** E' la stessa scelta gia'
 * fatta per il centralino (`opzioni.js`, `CENTRALINO_DI_DIFETTO`), e per lo
 * stesso motivo: una casella che non va toccata e' una casella che prima o poi
 * qualcuno tocca — scrivendoci qualcosa di storto, o congelando per quella casa
 * un indirizzo che il giorno che cambia non cambia piu'.
 *
 * Il quadro e' uno solo e sta su una macchina di gdahome. Chi installa non
 * accende niente, non compra nessun dominio e non tiene su nessun server: gli
 * si da' un codice, lo incolla, e ha finito.
 *
 * ─── Questo nome deve risolvere prima del rilascio ───────────────────────
 *
 * Una volta uscita una versione dell'add-on, questa riga sta **in ogni casa**:
 * cambiarla dopo vuol dire un'altra versione e aspettare che tutte si
 * aggiornino, e nel frattempo le case vecchie parlano a un indirizzo morto.
 *
 * Non e' una catastrofe — una casa che non trova il quadro non si rompe, rallenta
 * i tentativi e scrive nella sua console **perche'** non ci riesce — ma e' un
 * giro di telefonate che si evita controllando un nome.
 */
export const QUADRO_DI_DIFETTO = "https://quadro.gdahome.org";

/* Quanto e' lunga la chiave con cui un installatore apre il suo cruscotto.
 *
 * Sta qui per riconoscerla quando finisce nella casella sbagliata, e non per
 * usarla: il ponte con quella chiave non ci fa niente. E' `CHIAVE_LUNGA` di
 * `quadro/src/installatori.js`, e una prova tiene che i due numeri non si
 * scollino — se si scollassero, questo controllo smetterebbe di riconoscere
 * proprio la cosa per cui esiste, in silenzio. */
export const CHIAVE_DI_UN_CRUSCOTTO = 32;

/** Ogni quanto parte un rapporto, in minuti, quando non si dice altro. */
export const OGNI_DI_SERIE = 15;

/* Quanto aspetta la casa prima di rimandare al quadro lo **stesso** scatto di
 * una plancia, se il quadro lo richiede ancora.
 *
 * Il quadro chiede le plance di cui non ha lo scatto o ne ha uno di un'altra
 * revisione; se non riesce a tenerlo (una casa oltre il suo spazio, una
 * plancia piena di immagini) lo richiede al giro dopo, e quello dopo ancora:
 * la casa rimandava la plancia intera, e con lei l'inventario — tutti gli
 * stati di Home Assistant — a ogni rapporto. «Togli lo scatto della plancia
 * telecamere dal rapporto»: la stessa revisione si rimanda al piu' una volta
 * l'ora; una revisione nuova parte subito. */
export const STESSO_SCATTO_OGNI = 60 * 60 * 1000;

/* Il pavimento e' un minuto, e prima erano cinque.
 *
 * Il ragionamento di allora era che una casa che parla spesso scalda una
 * macchina per niente. Regge sul traffico e non regge su quello che il quadro
 * serve a fare: un impianto che si ferma alle 9:02 con quindici minuti di
 * passo si sa alle 9:15, e in quel quarto d'ora il cliente ha gia' telefonato
 * — cioe' e' successo esattamente quello che il quadro doveva evitare.
 *
 * Il conto del traffico, fatto: un rapporto e' qualche riga di numeri, e
 * quaranta case al minuto sono quaranta richieste al minuto. Una macchina da
 * due lire le regge senza accorgersene; quello che non reggerebbe sarebbe un
 * rapporto che porta dietro mezza casa, e questo non lo fa.
 *
 * Sotto il minuto non si scende lo stesso: la finestra piu' corta che serva a
 * qualcuno e' il minuto, e trenta secondi raddoppierebbero tutto per una
 * differenza che nessuno userebbe. */
const OGNI_AL_MINIMO = 1;
const OGNI_AL_MASSIMO = 24 * 60;

/** Quanto si aspetta il quadro prima di lasciar perdere. */
const ATTESA = 10_000;

/* Quanto si tiene aperto il filo verso il quadro prima di riaprirlo.
 *
 * Un po' piu' di quanto il quadro lo tiene (cinquanta secondi): a chiudere
 * dev'essere lui, con una risposta. Se scadesse prima questa parte, ogni giro
 * finirebbe con una richiesta annullata — che nel registro si legge come un
 * errore, e non lo e'. */
const IL_FILO_DURA = 70_000;

/* Quanto si aspetta dopo un filo caduto, e fin dove si rallenta.
 *
 * Il filo e' un **di piu'**: se cade non si perde niente, perche' il rapporto
 * al minuto porta il lavoro come ha sempre fatto. Quindi si riprova piano —
 * un quadro spento non deve trovarsi una casa che bussa ogni secondo — e si
 * riparte da capo appena una risposta torna. */
const IL_FILO_RIPROVA = 5_000;
const IL_FILO_RALLENTA_FINO_A = 12;

/* Quanto passa **almeno** fra l'inizio di un giro di filo e l'inizio del
 * successivo.
 *
 * E' un paracadute, e serve: a tenere aperta la richiesta e' il quadro, e
 * questa casa non ha modo di sapere se davvero lo sta facendo. Un quadro che
 * rispondesse nell'istante — uno vecchio, uno dietro un proxy che chiude le
 * richieste ferme, uno che riconsegna sempre lo stesso lavoro — farebbe girare
 * questa casa a vuoto quanto ne e' capace il processore.
 *
 * Sta **all'ingresso** del giro e non in uno dei rami di uscita, e la
 * differenza non e' di stile: i modi di rientrare sono tre — a mani vuote, col
 * rapporto che parte dopo un lavoro, e la riapertura dopo una caduta — e un
 * pavimento messo su due di quei tre lascia aperta la strada che gira. C'era,
 * e girava: con un quadro che riconsegnava lo stesso lavoro, lavoro → rapporto
 * → filo → lavoro senza mai fermarsi un istante.
 *
 * Con un secondo, il caso peggiore e' una richiesta al secondo: si nota nel
 * registro e non fa male a nessuno. Quando il quadro fa il suo mestiere questa
 * riga non si accorge nemmeno di esistere. */
const IL_FILO_ALMENO = 1_000;

/* Quanto si aspetta prima del primo rapporto.
 *
 * Erano trenta secondi, ed erano dimensionati su un passo da un quarto d'ora:
 * li' un primo rapporto incompleto restava sullo schermo quindici minuti, e
 * valeva la pena aspettare che Home Assistant finisse di partire.
 *
 * Adesso il passo e' un minuto, e quei trenta secondi costano piu' di quello
 * che comprano. Il momento in cui contano davvero e' l'unico in cui qualcuno
 * sta guardando: si incolla il codice, si salva, l'add-on riparte — e per
 * mezzo minuto non succede niente. Chi guarda non vede «sto aspettando», vede
 * che non funziona, e va a rifare il giro da capo.
 *
 * Il rischio che restava lo copre gia' `compila`: quello che non si sa resta
 * **fuori** dal foglio invece di diventare uno zero. Un rapporto mandato
 * troppo presto ha meno righe, non righe sbagliate — e un minuto dopo ne ha
 * tutte. Due secondi bastano a non correre dietro alla propria accensione. */
const PRIMA_ASPETTA = 2_000;

/* Quando il quadro non risponde si rallenta invece di insistere: un quadro
 * spento per un giorno non deve prendersi una richiesta ogni quindici minuti
 * da quaranta case. Si raddoppia fino a un tetto, e al primo «va bene» si
 * torna al passo normale. */
const RALLENTA_FINO_A = 8;

export class CodiceIllegibile extends Error {}

/**
 * Il codice del quadro, come si incolla nella scheda dell'add-on.
 *
 *     K7M2-9XQF-3BHT-R4VN
 *
 * Venti caratteri, e basta. Prima era una riga lunga che portava dentro anche
 * l'indirizzo del quadro e un numero di versione; adesso l'indirizzo sta nel
 * programma, e la versione non serve piu' a nessuno perche' il quadro che fa il
 * codice e quello che risponde sono **la stessa macchina**.
 *
 * Quello che resta e' il codice che il quadro ha generato: si detta al
 * telefono, si copia senza sbagliare, e chi lo incolla non deve sapere niente
 * di indirizzi.
 *
 * I trattini si tengono o si tolgono, e qui non si toccano: a confrontarlo e'
 * il quadro, che li toglie da tutt'e due le parti. Chi ricopia a mano un codice
 * a gruppi di quattro sbaglia meno, e chi lo incolla da un messaggio se li
 * porta dietro.
 */
export function leggiIlCodice(scritto) {
  const testo = String(scritto ?? "").trim();
  if (!testo) return null;

  /* Chi ha in mano la riga vecchia — `quadro|2|https://…|CHIAVE` — non merita
   * un «codice non valido»: merita di sapere che adesso ci va solo il pezzo
   * finale. */
  if (testo.includes("|")) {
    throw new CodiceIllegibile(
      "qui adesso ci va solo il codice, senza indirizzo: e' l'ultimo pezzo di quella riga",
    );
  }
  if (/^https?:/i.test(testo)) {
    throw new CodiceIllegibile("qui ci va il codice del quadro, non un indirizzo");
  }

  const nudo = testo.replace(/-/g, "").toUpperCase();
  if (nudo.length < 8) {
    throw new CodiceIllegibile("questo codice e' troppo corto per essere un codice del quadro");
  }
  if (!/^[A-Z0-9]+$/.test(nudo)) {
    throw new CodiceIllegibile(
      "in questo codice ci sono caratteri che un codice del quadro non ha",
    );
  }
  /* La chiave di un cruscotto, finita nella casella sbagliata.
   *
   * Nella scheda dell'add-on ci sono due caselle che vogliono una stringa a
   * caso, e da fuori si somigliano: il codice di abbinamento che da'
   * l'installatore, e la chiave con cui l'installatore apre il proprio
   * cruscotto. Scambiarle e' successo alla prima persona che ci ha provato.
   *
   * Prima di questo controllo lo scambio dava un `403 questa chiave non apre
   * niente`, a ogni giro, per sempre — perche' quella stringa un invito non lo
   * sara' mai. Un guasto che non dice niente di utile e non smette e' il
   * peggiore da riconoscere: sembra rotto il quadro, non la casella.
   *
   * I due pero' si distinguono: un invito e' `codiceNuovo(16)`, una chiave di
   * installatore e' `codiceNuovo(32)`. Sedici contro trentadue, e la macchina
   * il conto lo sa fare. */
  if (nudo.length === CHIAVE_DI_UN_CRUSCOTTO) {
    throw new CodiceIllegibile(
      "questa e' lunga come la chiave di un cruscotto, non come un codice di " +
        "abbinamento: la chiave va nella casella «Il codice che apre il tuo " +
        "cruscotto», e qui ci va il codice a gruppi di quattro che ti ha dato " +
        "chi ti ha fatto l'impianto",
    );
  }

  /* L'indirizzo si puo' spostare da fuori, e qui non c'e' niente da difendere:
   * il quadro e' di gdahome, e una casa che ne guardasse un altro semplicemente
   * non comparirebbe nel suo — come una casa senza codice. Serve alle prove, e
   * a chi si rifa' gdahome per se'. */
  const dove = String(process.env.PONTE_QUADRO_DOVE || QUADRO_DI_DIFETTO).replace(/\/+$/, "");

  return { dove, chiave: testo };
}

/** Ogni quanto, tenuto dentro i limiti. */
export function ogniQuanto(detto, difetto = OGNI_DI_SERIE) {
  const quanti = Number(detto);
  if (!Number.isFinite(quanti)) return difetto;
  return Math.min(OGNI_AL_MASSIMO, Math.max(OGNI_AL_MINIMO, Math.round(quanti)));
}

/**
 * Il foglio, da quello che il ponte sa gia'.
 *
 * Nessuna rete qui dentro, e nessun orologio che non sia quello che gli si
 * passa: si prova tutto senza Home Assistant, senza Supervisor e senza nessun
 * quadro acceso, che e' il motivo per cui questa funzione sta da sola.
 *
 * Quello che arriva `null` o mancante resta fuori dal foglio invece di
 * diventare uno zero: **zero e' un'informazione, e dirla quando non si sa e'
 * una bugia.** Una casa senza System Monitor non ha la CPU allo zero per
 * cento; non ce l'ha, e il quadro lo dice con quelle parole.
 */
export function compila({
  casa,
  ogni = OGNI_DI_SERIE,
  versioni = {},
  macchina = null,
  /* Le altre macchine di casa: un cluster Proxmox, un NAS, un secondo mini PC.
   * Fuori da `macchina` e non dentro, perche' non vengono dal Supervisor: una
   * casa il cui Supervisor non ha risposto ha ancora i suoi nodi, e
   * nasconderli insieme alla macchina vorrebbe dire perdere proprio quello
   * che in quel momento serve guardare. */
  nodi = null,
  rete = null,
  apparati = null,
  addon = null,
  aggiornamenti = null,
  manutenzione = false,
  configurazione = false,
  marchio = false,
  lavoro = null,
  plance = null,
  telefoni = null,
  fuori = null,
  entita = null,
  batterie = null,
  backup = null,
  registro = null,
  adesso = () => Date.now(),
} = {}) {
  const foglio = {
    casa: String(casa ?? ""),
    quando: new Date(adesso()).toISOString(),
    ogni: ogniQuanto(ogni),
    ponte: String(versioni.ponte ?? ""),
    plancia: String(versioni.plancia ?? ""),
    ha: String(versioni.ha ?? ""),
    supervisor: String(versioni.supervisor ?? ""),
    sistema: String(versioni.sistema ?? ""),
    /* Sempre, anche quando e' `false`: e' il secondo interruttore, e il quadro
     * deve poter scrivere «questa casa non ha aperto la manutenzione». Una
     * chiave che manca vorrebbe dire «non lo dice», che e' un'altra cosa. */
    manutenzione: manutenzione === true,
    /* Il terzo interruttore: la plancia si lascia configurare da lontano. Come
     * il secondo, sempre presente — il quadro deve poter scrivere «questa casa
     * non l'ha permesso» — e come il secondo e' garbo, non sicurezza: il no
     * vero lo dice `lavori.js`. */
    configurazione: configurazione === true,
    /* E se le sue plance si vestono come dice chi la segue — il marchio, i
     * nomi scelti dal cruscotto, una plancia in piu'. Sempre presente, per la
     * stessa ragione degli altri due: «spento» e «non lo dice» sono due cose. */
    marchio: marchio === true,
  };
  /* Le parti che possono mancare si aggiungono solo se ci sono. Un Supervisor
   * che non ha risposto lascia il rapporto senza `macchina`, e il quadro lo
   * sa leggere: «questa casa non lo dice» e' una risposta, `0` no. */
  const forse = {
    macchina,
    nodi,
    rete,
    addon,
    aggiornamenti,
    lavoro,
    plance,
    telefoni,
    fuori,
    entita,
    batterie,
    backup,
    registro,
  };
  for (const [nome, cosa] of Object.entries(forse)) {
    if (cosa !== null && cosa !== undefined) foglio[nome] = cosa;
  }
  /* Gli apparati di rete stanno dentro `rete`, dove li cerca chi legge: sono
   * la stessa domanda — «questa casa e' collegata?» — vista da un'altra
   * parte. */
  if (foglio.rete && apparati) foglio.rete = { ...foglio.rete, sorvegliate: apparati };
  return foglio;
}

/**
 * Da dove viene ogni numero.
 *
 * E' l'unico posto che lo sa, ed e' fatto apposta: `compila` non conosce
 * nessuno, `salute.js` e `ferro.js` leggono e basta, e il postino porta senza
 * guardare dentro. Qui si mettono insieme, e se un giorno un numero cambia
 * sorgente si cambia una riga sola.
 *
 * Torna **una funzione**, non un foglio: il postino la chiama a ogni giro, e
 * cosi' ogni rapporto e' di adesso invece che di quando il ponte si e'
 * acceso.
 *
 * Quello che non risponde non ferma niente. Una casa senza Supervisor manda
 * un rapporto senza la macchina; una con Home Assistant giu' la manda senza
 * le entita'. **Mezza rapporto e' un'informazione — anzi, quel giorno e' la
 * piu' importante che ci sia.**
 */
export function fabbricaIlRapporto({
  identita,
  casa,
  ferro,
  aggiornamenti = null,
  /* Chi sa prendere l'icona vera di un aggiornamento e le sue note intere.
   * Senza, il rapporto esce come prima: un marchio e basta. */
  segni = null,
  /* Quali segni il quadro ha detto di non avere, l'ultima volta che ha
   * risposto. Una funzione e non un elenco: il valore cambia a ogni giro, e
   * chi fabbrica il rapporto si costruisce una volta sola. */
  segniChiesti = () => [],
  lavori = null,
  manutenzione = false,
  /* Se questa casa lascia configurare la plancia da lontano. Una funzione, come
   * `segniChiesti`: si legge a ogni giro. */
  configurazionePlancia = () => false,
  /* Se questa casa lascia che le sue plance si vestano come dice chi la segue
   * — il marchio, i nomi scelti dal cruscotto, una plancia in piu'. Il quadro
   * lo legge per dire a chi installa perche' una scelta non arriva, invece di
   * lasciarlo aspettare una plancia che in casa non nascera'. */
  marchioDellInstallatore = false,
  plance = null,
  configurazione = null,
  dispositivi = null,
  /* Com'e' messa la licenza, per come la vede la casa: «premium», «base»
   * o «spente» (`index.js`). Va coi telefoni: e' quello che decide quanti
   * se ne abbinano. Di serie non si dice. */
  licenza = () => null,
  /* L'anagrafe della casa, condivisa con chi risponde alla plancia. Vedi
   * `registri.js`. */
  registri = null,
  chiamata = null,
  versioni = {},
  ogni = OGNI_DI_SERIE,
  apparatiScelti = () => [],
  registro,
  adesso = () => Date.now(),
}) {
  const zitto = registro ?? { debug() {}, info() {}, attenzione() {}, errore() {} };

  /* Ognuna di queste va per conto suo: una che cade lascia fuori il suo pezzo
   * e non porta via le altre. */
  const forse = async (che, cosa) => {
    try {
      return await cosa();
    } catch (errore) {
      zitto.debug(`il rapporto resta senza ${che}: ${errore?.message || errore}`);
      return null;
    }
  };

  /* I due registri li tiene `registri.js`, tenuti da parte cinque minuti, e li
   * tiene **per tutti**: il rapporto ogni minuto, e la plancia a ogni
   * caricamento. Due copie vorrebbero dire due letture pesanti invece di una,
   * e due momenti diversi in cui la casa si e' guardata.
   *
   * Senza — un ponte vecchio, una prova che non lo passa — il rapporto se li
   * legge da se', come ha sempre fatto: e' l'unico pezzo che li usa, e restare
   * senza vorrebbe dire nomi di entita' al posto dei nomi di dispositivo. */
  const anagrafe = registri ?? new Registri({ casa, registro, adesso });
  const iRegistri = () => anagrafe.chiedi();

  return async () => {
    const [detto, stati, daFare, registriOra] = await Promise.all([
      forse("il ferro", () => ferro.chiedi()),
      forse("le entita'", () => casa.chiedi({ type: "get_states" })),
      aggiornamenti ? forse("gli aggiornamenti", () => aggiornamenti.elenco()) : null,
      forse("i registri", iRegistri),
    ]);
    const quelli = Array.isArray(stati) ? stati : null;

    /* I marchi si chiedono **dopo** l'elenco, perche' e' l'elenco che dice di
     * quali. Uno per aggiornamento che aspetta, e in una casa normale sono
     * due o tre; la risposta se la tiene `Aggiornamenti` finche' l'elenco non
     * si muove, quindi il minuto dopo non si richiede niente.
     *
     * Uno che non risponde lascia il suo senza marchio e non porta via gli
     * altri: `Promise.all` su `forse` non solleva mai. */
    const marchi = new Map(
      daFare
        ? await Promise.all(
            daFare.map(async (uno) => [
              uno.entita,
              (await forse("un marchio", () => aggiornamenti.marchioDi(uno.entita))) ?? "",
            ]),
          )
        : [],
    );

    /* E le icone e le note che il quadro ha detto di non avere. Solo quelle:
     * il perche' sta in cima a `segni.js`. Uno che non arriva lascia il suo
     * senza icona e non porta via gli altri. */
    const iSegni =
      segni && daFare
        ? ((await forse("i segni", () => segni.quelliCheMancano(segniChiesti(), daFare))) ??
          new Map())
        : new Map();

    /* Lo scatto della plancia si apre una volta per rapporto: lo leggono le
     * caselle del MiniPC e i nodi, ed e' la stessa risposta. */
    const scattoDellaPlancia = (() => {
      let letto;
      return () => {
        if (letto === undefined) letto = configurazione?.leggi?.()?.snapshot?.values ?? null;
        return letto;
      };
    })();

    return compila({
      casa: identita.casa,
      ogni,
      adesso,
      versioni: {
        ...versioni,
        ha: detto?.core?.version ?? versioni.ha ?? "",
        supervisor: detto?.supervisor?.version ?? "",
        sistema: detto?.os?.version
          ? `Home Assistant OS ${detto.os.version}`
          : (detto?.host?.operating_system ?? ""),
      },
      macchina: detto
        ? laMacchina({
            os: detto.os,
            host: detto.host,
            stati: quelli ?? [],
            /* Quali sensori legge la plancia per CPU, RAM e temperatura.
             *
             * Chi ha compilato a mano la sezione MiniPC li vedeva sulla
             * plancia e non nel cruscotto: il ponte cercava solo i nomi di
             * serie di System Monitor, che in quella casa non ci sono. La
             * mappatura sta nello scatto della plancia, e il ponte lo tiene
             * gia' — non si chiede niente a nessuno, si guarda dove e' scritto.
             *
             * Vale lo scatto del profilo principale: e' la plancia di casa.
             * Non c'entra l'interruttore della configurazione, che decide se
             * lo scatto VIAGGIA al quadro; qui si legge in casa, e fuori va
             * il numero come e' sempre andato. */
            mappate: leCaselleDelMiniPc(scattoDellaPlancia()),
            adesso,
          })
        : null,
      /* E le altre macchine, dichiarate nella stessa sezione: la fascia
       * «Altri nodi» della pagina Server. Chi installa vedeva la macchina di
       * Home Assistant e non le altre — che sono quelle che si guastano senza
       * che nessuno se ne accorga. Una casa senza cluster manda un elenco
       * vuoto, e il cruscotto non disegna niente. */
      nodi: quelli ? iNodiDelCluster(scattoDellaPlancia(), quelli) : null,
      rete: detto?.network
        ? laRete({ network: detto.network, filoSu: chiamata?.accesa === true })
        : null,
      apparati: quelli ? gliApparati(quelli, { scelte: apparatiScelti() }) : null,
      addon: detto ? gliAddon({ addons: detto.addons }) : null,
      aggiornamenti: daFare ? iConti(daFare, marchi, iSegni) : null,
      /* Il secondo interruttore, detto al quadro.
       *
       * Serve a lui per sapere se il tasto lo puo' far vedere: chi guarda una
       * casa chiusa deve leggere «questa casa non ha aperto la manutenzione»
       * invece di premere un tasto che non fa niente. Il **no** vero pero' non
       * sta qui — sta in `lavori.js`, in casa: un quadro che mandasse il
       * comando lo stesso si sentirebbe rispondere di no da questa parte. */
      manutenzione: manutenzione === true,
      configurazione: configurazionePlancia() === true,
      marchio: marchioDellInstallatore === true,
      /* L'ultimo lavoro chiesto dal quadro, e com'e' andata. `null` quando non
       * ne e' mai stato chiesto nessuno. */
      lavoro: lavori ? lavori.stato(daFare) : null,
      /* Le plance: quante, e quante configurate. Con la casella accesa anche
       * quali — profilo, titolo, revisione — perche' e' da li' che il quadro
       * capisce di quali gli manca lo scatto. */
      plance: plance
        ? lePlance(plance, configurazione, { conRevisione: configurazionePlancia() === true })
        : null,
      telefoni: dispositivi ? iTelefoni(dispositivi, adesso, { licenza }) : null,
      fuori: chiamata ? { acceso: Boolean(chiamata.dove), filo: chiamata.accesa === true } : null,
      entita: quelli ? leEntita(quelli, { registri: registriOra }) : null,
      batterie: quelli ? leBatterie(quelli) : null,
      backup: quelli ? ilBackup(quelli, { adesso }) : null,
    });
  };
}

/* Quanto e' lungo l'indirizzo delle note che si accetta. Non e' una misura
 * di sicurezza, e' un tetto: un `release_url` di diecimila caratteri e' un
 * rapporto che diventa grande per niente. */
const INDIRIZZO_MASSIMO = 300;

/* L'indirizzo delle note lunghe, se e' un indirizzo da far vedere.
 *
 * Arriva da un attributo dell'entita', cioe' da fuori, e nel quadro diventa un
 * collegamento su cui chi ha montato l'impianto clicca. Percio' passa solo
 * `https://`: `javascript:` in un `href` e' un programma, e `http://` e'
 * l'unica cosa che nel 2026 non si manda a cliccare a nessuno. Quello che non
 * passa diventa stringa vuota, e nel quadro il collegamento non c'e' — le note
 * brevi si leggono lo stesso. */
function lIndirizzoDelleNote(dove) {
  const quale = String(dove ?? "").trim();
  if (quale.length > INDIRIZZO_MASSIMO) return "";
  return /^https:\/\/[^\s"'<>]+$/i.test(quale) ? quale : "";
}

/* Quanti aggiornamenti aspettano, e di che razza. Le voci arrivano gia' fatte
 * da `aggiornamentiDaFare`, che e' lo stesso elenco che vede chi apre l'app:
 * chi guarda il quadro e chi guarda la casa non devono contare due numeri
 * diversi.
 *
 * `marchi` e' entita' → parola, e l'entita' si usa **qui** per pescare il
 * marchio giusto: nel foglio che parte non ci va, e non e' una dimenticanza.
 * `update.camera_di_marco_firmware` direbbe cosa c'e' in questa casa e in
 * quale stanza, e non e' quello che il quadro deve sapere per far vedere che
 * c'e' una versione nuova. */
function iConti(daFare, marchi = new Map(), segni = new Map()) {
  const elenco = Array.isArray(daFare) ? daFare : [];
  const suo = (uno) => /home.?assistant/i.test(String(uno.nome ?? ""));
  return {
    quanti: elenco.length,
    ha: elenco.some(suo),
    gdahome: elenco.some((uno) => uno.nostra === true),
    /* Quello che non si installa da se' e' un firmware: si porta col
     * cacciavite, e vederlo contato a parte dice all'installatore se gli
     * conviene mettersi in macchina. */
    firmware: elenco.filter((uno) => uno.installabile !== true).length,
    addon: elenco.filter((uno) => uno.installabile === true && !uno.nostra && !suo(uno)).length,
    elenco: elenco.map((uno) => {
      /* Il segno di questo aggiornamento: l'impronta di quello che nella riga
       * c'e' gia' — il nome e la versione — e nient'altro. Serve al quadro per
       * due cose: chiedere l'icona e le note che non ha, e ritrovarle quando
       * arrivano. L'entita' non passa di qui, e il perche' sta in cima a
       * `segni.js`.
       *
       * Questa riga mancava, ed e' quella che teneva spenta tutta la
       * faccenda: `iConti` prendeva i segni come terzo argomento — glieli
       * passavamo — ma la firma ne dichiarava due e la riga non ne emetteva
       * nessuno. Il quadro non vedeva mai un segno, quindi non ne chiedeva
       * mai uno, quindi non arrivava mai un'icona. Tutto il lavoro girava a
       * vuoto, e le prove guardavano i pezzi invece del giro intero. */
      const segno = ilSegnoDi(uno.nome, uno.a);
      return {
        nome: String(uno.nome ?? ""),
        da: String(uno.da ?? ""),
        a: String(uno.a ?? ""),
        nostra: uno.nostra === true,
        installabile: uno.installabile === true,
        stacca: uno.stacca === true,
        segno,
        /* E, se il quadro l'aveva chiesta, l'icona o le note — o il fatto che
         * non esistono. */
        ...(segni.get(segno) ?? {}),
        /* Il marchio: una parola, non un indirizzo. Il perche' sta su
         * `marchioDi`, in `aggiornamenti.js`. */
        marchio: String(marchi.get(uno.entita) ?? ""),
        /* Cosa cambia, con le parole di chi l'ha scritto: e' il
         * `release_summary` dell'entita', che Home Assistant taglia gia' a 255
         * caratteri. Sono le stesse righe che l'app fa leggere prima di premere
         * «Installa», e sono la differenza fra un tasto premuto sapendo cosa fa
         * e uno premuto al buio. Quelle lunghe stanno all'indirizzo qui sotto,
         * e per leggerle serve il filo con la casa — che il quadro non ha. */
        cosaCambia: String(uno.dettagli ?? ""),
        note: lIndirizzoDelleNote(uno.note),
      };
    }),
  };
}

/* Quante plance ci sono, e quante hanno qualcosa dentro. Una plancia vuota e'
 * un impianto lasciato a meta', ed e' uno dei dieci controlli del quadro.
 *
 * E **quali sono**: profilo e titolo di ognuna. E' l'elenco da cui, nel
 * cruscotto, chi installa sceglie il nome che ogni plancia porta nel menu
 * laterale e sul velo d'avvio — il profilo perche' e' la chiave con cui la
 * scelta torna indietro, il titolo perche' senza non si saprebbe quale e'
 * quale. Di quello che una plancia ha **dentro** da qui non parte niente:
 * com'e' fatta viaggia a parte, su `/plancia`, e solo se la casa lo permette
 * (`configurazione`). In quel caso l'elenco porta anche la **revisione** di
 * ognuna — il numero con cui il quadro sa se lo scatto che tiene e' ancora
 * quello — che e' un numero, non un contenuto. */
function lePlance(plance, configurazione, { conRevisione = false } = {}) {
  const elenco = typeof plance.elenco === "function" ? plance.elenco() : [];
  const scatto = (profilo) => {
    try {
      return configurazione ? (configurazione.leggi(profilo)?.snapshot ?? null) : null;
    } catch (_errore) {
      return null;
    }
  };
  const nomi = elenco.map((una) => ({
    profilo: String(una.profilo || ""),
    titolo: String(una.titolo || ""),
    ...(conRevisione ? { revisione: Number(scatto(una.profilo)?.revision) || 0 } : {}),
  }));
  if (!configurazione) return { quante: elenco.length, configurate: 0, elenco: nomi };
  /* Configurata vuol dire con dentro qualcosa: `leggi` risponde sempre un
   * oggetto, e contare le sue chiavi contava tutte le plance come
   * configurate. */
  const configurate = elenco.filter((una) =>
    eConfigurata(scatto(una.profilo)?.values || {}),
  ).length;
  return { quante: elenco.length, configurate, elenco: nomi };
}

/* Quanti telefoni sono abbinati, e quanti si sono fatti vedere in una
 * settimana. Il secondo numero conta piu' del primo: e' quello che dice se
 * l'app in quella casa la usa qualcuno o se e' stata provata una volta e
 * basta.
 *
 * E con quale versione dell'app, quelli della settimana: «nella sezione
 * abbonamenti mi metti anche una parte per verificare le versioni installate
 * delle app», «per singolo negozio, Apple e Google». Solo quanti per negozio
 * e versione — niente nomi, modelli o di chi e':
 * al quadro serve sapere chi e' rimasto indietro, non chi e'. Un telefono che
 * non l'ha mai detta conta sotto una versione vuota. */
export function iTelefoni(dispositivi, adesso, { licenza = null } = {}) {
  const elenco = typeof dispositivi.elenco === "function" ? dispositivi.elenco() : [];
  const settimana = adesso() - 7 * 24 * 60 * 60 * 1000;
  const visti = elenco.filter((uno) => Number(uno.vistoIl || 0) >= settimana);
  /* Quanti dei telefoni sono della casa di prova, e quanti se ne possono
   * abbinare (`null`: senza limite, Premium), con la licenza come la vede la
   * casa. Sono i tre numeri con cui il quadro dice, casa per casa, se una
   * casa Base ha piu' telefoni di quanti dovrebbe — e perche': abbinati
   * prima del limite, o della casa di prova. Solo numeri, come il resto. */
  const diProva = elenco.filter((uno) => Number.isFinite(uno.finoA)).length;
  let massimi;
  try {
    massimi = dispositivi.massimi;
  } catch (_errore) {
    massimi = undefined;
  }
  let detta = null;
  try {
    detta = typeof licenza === "function" ? licenza() : null;
  } catch (_errore) {
    detta = null;
  }
  return {
    abbinati: elenco.length,
    visti7gg: visti.length,
    versioni: leVersioniDellApp(visti),
    diProva,
    ...(typeof massimi === "number" ? { massimi: Number.isFinite(massimi) ? massimi : null } : {}),
    ...(["premium", "base", "spente"].includes(detta) ? { licenza: detta } : {}),
  };
}

/* Da quale negozio viene l'app di un telefono: l'App Store per iPhone e
 * iPad, Google Play per Android, niente per il browser e per chi non l'ha
 * detto. */
function ilNegozioDi(sistema) {
  const detto = String(sistema || "").toLowerCase();
  if (detto === "ios") return "apple";
  if (detto === "android") return "google";
  return "";
}

/* Quanti telefoni per negozio e versione dell'app, dalla piu' nuova. */
export function leVersioniDellApp(telefoni) {
  const conti = new Map();
  for (const uno of telefoni) {
    const negozio = ilNegozioDi(uno.sistema);
    const versione = String(uno.app || "").slice(0, 40);
    const costruzione = /^\d{1,10}$/.test(String(uno.costruzione || ""))
      ? Number(uno.costruzione)
      : 0;
    const chiave = `${negozio}|${versione}|${costruzione}`;
    const gia = conti.get(chiave);
    if (gia) gia.quanti += 1;
    else conti.set(chiave, { negozio, versione, costruzione, quanti: 1 });
  }
  return [...conti.values()]
    .sort(
      (una, altra) =>
        una.negozio.localeCompare(altra.negozio) ||
        altra.costruzione - una.costruzione ||
        altra.versione.localeCompare(una.versione, "it", { numeric: true }),
    )
    .slice(0, 30);
}

/**
 * Il postino: l'orologio, e un tentativo che se fallisce rallenta.
 *
 * Non sa cosa ci sia in un rapporto: gliela fabbrica `fabbrica`, e lui la
 * porta. Cosi' questa classe si prova con una funzione che torna `{}` e una
 * `fetch` finta, senza montare mezzo ponte.
 */
/**
 * Perche' non e' arrivata, detto a qualcuno.
 *
 * `fetch` di Node, quando qualcosa va storto sotto, alza sempre lo stesso
 * «fetch failed» e mette la ragione vera in `cause`. Quel messaggio finisce
 * nella scheda che legge **chi abita la casa**, e «fetch failed» non gli dice
 * niente e non gli fa fare niente: non sa se e' rotta la sua rete, se il quadro
 * e' spento, o se ha incollato un codice sbagliato.
 *
 * Qui si traducono i pochi casi che capitano davvero. Gli altri passano come
 * sono — inventare una frase per un errore che non si conosce vuol dire mandare
 * qualcuno a cercare la cosa sbagliata.
 */
export function perchePreciso(errore) {
  const codice = errore?.cause?.code || "";
  const sotto = errore?.cause?.message || "";

  if (codice === "ENOTFOUND" || codice === "EAI_AGAIN") {
    return "l'indirizzo del quadro non si trova: o non c'e' rete, o quel quadro non e' ancora acceso";
  }
  if (codice === "ECONNREFUSED") return "il quadro c'e' ma non risponde su quella porta";
  if (codice === "ECONNRESET") return "la connessione col quadro e' caduta a meta'";
  if (codice === "CERT_HAS_EXPIRED") return "il certificato del quadro e' scaduto";
  if (codice === "DEPTH_ZERO_SELF_SIGNED_CERT" || codice === "UNABLE_TO_VERIFY_LEAF_SIGNATURE") {
    return "il certificato del quadro non e' firmato da nessuno di conosciuto";
  }
  if (errore?.name === "TimeoutError" || codice === "UND_ERR_CONNECT_TIMEOUT") {
    return "il quadro non ha risposto in tempo";
  }

  /* Meglio la ragione sotto che il «fetch failed» che la nasconde. */
  return sotto || String(errore?.message || errore);
}

/* Quanto aspettare quando il quadro dice «piano» (`429`): i secondi di
 * `retry-after`, dentro un tetto. Senza un numero leggibile, un minuto. */
const FRENO_MASSIMO = 60 * 60;
export function secondiDiFreno(detto) {
  const secondi = Number.parseInt(String(detto ?? "").trim(), 10);
  if (!Number.isFinite(secondi) || secondi <= 0) return 60;
  return Math.min(secondi, FRENO_MASSIMO);
}

export class Postino {
  constructor({
    dove = "",
    chiave = "",
    casa = "",
    /* Dove tenere il segreto della casa per il quadro, e l'ultima chiave che
     * ha funzionato: vedi `_intestazioni`. Senza — nelle prove — si tengono in
     * memoria. */
    cartella = "",
    ogni = OGNI_DI_SERIE,
    fabbrica,
    fai = null,
    installatore = null,
    /* Chi sa com'e' fatta una plancia di questa casa: `attiva()` se la casella
     * e' accesa, `scatta(profilo)` per averne titolo, revisione e valori. Senza,
     * al quadro non parte nessuno scatto, chieda quello che vuole. */
    plancia = null,
    fetch: prendi = globalThis.fetch,
    registro,
    adesso = () => Date.now(),
    primaAspetta = PRIMA_ASPETTA,
  } = {}) {
    this.dove = String(dove || "").replace(/\/+$/, "");
    this.chiave = String(chiave || "");
    this.casa = String(casa || "");
    this.ogni = ogniQuanto(ogni);
    this.fabbrica = fabbrica;
    /* Cosa fare quando il quadro, rispondendo, chiede qualcosa.
     *
     * E' l'unica strada per cui un comando entra in questa casa, e passa
     * **dentro una risposta**: la casa bussa, e qualche volta chi apre le dice
     * qualcosa. Non c'e' nessuna porta aperta verso il quadro, nessun buco nel
     * router, niente da difendere. Chi non bussa non riceve niente.
     *
     * Vuoto e' il caso normale finche' la manutenzione non e' aperta: il
     * postino allora quella riga della risposta non la guarda nemmeno. */
    this.fai = fai;
    /* Chi tiene il nome e il marchio di chi segue questa casa. Il quadro li
     * dice rispondendo, e da li' la plancia prende la sua faccia. */
    this.installatore = installatore;
    this.plancia = plancia;
    /** profilo → { revisione, il }: l'ultimo scatto mandato al quadro. */
    this._scattiMandati = new Map();
    this.prendi = prendi;
    this.registro = registro ?? { debug() {}, info() {}, attenzione() {}, errore() {} };
    this.adesso = adesso;
    this.primaAspetta = primaAspetta;

    this._orologio = null;
    this._quanteVoltePerNiente = 0;
    /* L'ultimo rapporto spedito, in chiaro, e com'e' andata. Sono le due cose
     * che la console dell'add-on fa leggere a chi ci abita: non «manda dei
     * dati», ma **questi** dati, parola per parola. */
    this._ultima = null;
    this._ultimoEsito = null;
    /* Il nome dell'installatore, come lo dice il quadro rispondendo. In memoria e
     * basta: dopo un riavvio si riempie al primo rapporto. */
    this._chi = "";

    /* ─── Il filo tenuto aperto ────────────────────────────────────────
     *
     * Dopo ogni rapporto questa casa lascia una richiesta al quadro che **non
     * si chiude**: se qualcuno preme «Installa» lo sente nell'istante, invece
     * di aspettare il rapporto del minuto dopo. Fra il tasto e
     * l'installazione che parte passa un giro di rete.
     *
     * Non sostituisce niente: il rapporto al minuto continua, e porta il
     * lavoro come ha sempre fatto. Se il filo non si puo' tenere — un proxy
     * che taglia le richieste lunghe, il quadro spento — si perde la fretta e
     * non si perde il comando.
     *
     * E resta una casa che **bussa**: qui non si apre nessuna porta, non c'e'
     * niente in ascolto e niente da difendere. E' la stessa regola del
     * rapporto, tenuta piu' a lungo. */
    this._filo = null;
    this._quanteVolteIlFiloCade = 0;
    this._fermato = false;
    /* Quando e' cominciato l'ultimo giro, e l'orologio che ne aspetta uno
     * nuovo: insieme sono il pavimento di `IL_FILO_ALMENO`. */
    this._filoDa = 0;
    this._filoDopo = null;
    /* Quali icone e quali note il quadro ha detto di non avere, l'ultima volta
     * che ha risposto. Chi fabbrica il rapporto lo legge al giro dopo. Vive
     * col processo: un ponte che si riavvia non manda niente finche' il quadro
     * non ridice cosa gli manca, che e' quello che si vuole. */
    this._segniChiesti = [];

    /* ─── Chi e' questa casa, per il quadro ───────────────────────────────
     *
     * Il codice incollato nella scheda dice **a quale installatore** va la
     * casa; da solo non dice **quale casa** e': chi avesse in mano il codice
     * potrebbe presentarsi col nome di un'altra e portarsela via. Allora la
     * casa ha un segreto suo, fatto dal caso la prima volta e tenuto in
     * `/data`, che viaggia con ogni richiesta (`x-casa-segreto`): il quadro lo
     * impara la prima volta e poi lo pretende.
     *
     * E quando il codice cambia — la casa passa a un altro installatore — si
     * manda anche quello di prima (`x-chiave-prima`), finche' il nuovo non ha
     * avuto una risposta buona: e' la prova che chi sposta la casa e' chi la
     * aveva. */
    this._memoria = cartella
      ? new Archivio(join(String(cartella), "quadro.json"), {})
      : { dati: {}, salva() {} };
    if (typeof this._memoria.dati?.segreto !== "string" || this._memoria.dati.segreto.length < 32) {
      this._memoria.dati = {
        ...(this._memoria.dati || {}),
        segreto: randomBytes(32).toString("hex"),
      };
      this._salvaLaMemoria();
    }
    /* Quando il quadro ha detto «piano», e fino a quando. */
    this._frenoFinoA = 0;
  }

  _salvaLaMemoria() {
    try {
      this._memoria.salva();
    } catch (errore) {
      this.registro.attenzione(
        `il segreto della casa per il quadro non si scrive: ${errore?.message || errore}`,
      );
    }
  }

  /* Le intestazioni di ogni richiesta al quadro: la chiave, il nome della
   * casa, il suo segreto, e — se la chiave e' cambiata e la nuova non ha
   * ancora avuto risposta — quella di prima. */
  _intestazioni(altre = {}) {
    const prima = String(this._memoria.dati?.chiaveBuona || "");
    return {
      ...altre,
      /* La chiave in testa e non nel corpo: cosi' non finisce dentro quello
       * che la console fa leggere a chi ci abita. */
      authorization: `Bearer ${this.chiave}`,
      "x-casa": this.casa,
      "x-casa-segreto": String(this._memoria.dati.segreto),
      ...(prima && prima !== this.chiave ? { "x-chiave-prima": prima } : {}),
    };
  }

  /* La chiave di adesso ha avuto una risposta buona: da qui in avanti e'
   * quella «di prima» per un eventuale cambio. */
  _chiaveBuona() {
    if (this._memoria.dati?.chiaveBuona === this.chiave) return;
    this._memoria.dati = { ...this._memoria.dati, chiaveBuona: this.chiave };
    this._salvaLaMemoria();
  }

  /* Il quadro ha detto «piano»: si aspetta quanto ha detto, senza contarlo
   * come un giro andato a vuoto — non e' spento, e' pieno. */
  _frena(risposta) {
    const secondi = secondiDiFreno(risposta?.headers?.get?.("retry-after"));
    this._frenoFinoA = this.adesso() + secondi * 1000;
    this._ultimoEsito = {
      andata: false,
      quando: this.adesso(),
      perche: `il quadro chiede di aspettare ${secondi} secondi`,
    };
    this.registro.info(`il quadro chiede di aspettare ${secondi} secondi`);
    return secondi;
  }

  /** I segni che il quadro ha detto di non avere. Lo legge chi fabbrica. */
  get segniChiesti() {
    return this._segniChiesti;
  }

  /** Se questa casa manda qualcosa a qualcuno. */
  get acceso() {
    return Boolean(this.dove && this.chiave && this.casa);
  }

  get ultima() {
    return this._ultima;
  }

  /** Il nome dell'installatore che riceve, come l'ha detto il quadro. */
  get chi() {
    return this._chi || "";
  }

  get ultimoEsito() {
    return this._ultimoEsito;
  }

  /* Il segreto di questa casa per il quadro, quello di `x-casa-segreto`.
   *
   * Lo legge anche chi chiede le licenze (`licenze.js`): il quadro e' uno, e
   * una casa gli si presenta con un segreto solo. Se le licenze ne usassero
   * un altro, una casa col rapporto acceso sarebbe due case per il quadro — e
   * dare il segreto del centralino a una macchina che non e' il centralino
   * vorrebbe dire dargli di che spacciarsi per questa casa. Quello del
   * quadro al quadro lo si da' gia'. */
  get segretoDellaCasa() {
    return String(this._memoria.dati?.segreto || "");
  }

  parti() {
    if (!this.acceso || this._orologio) return;
    this._fermato = false;
    this.registro.info(`il rapporto va a ${this.dove}, ogni ${this.ogni} minuti`);
    const giro = () => {
      void this.manda();
      this._riarma();
    };
    this._orologio = setTimeout(giro, this.primaAspetta);
    this._orologio.unref?.();
  }

  ferma() {
    if (this._orologio) clearTimeout(this._orologio);
    this._orologio = null;
    this._fermato = true;
    if (this._filoDopo) clearTimeout(this._filoDopo);
    this._filoDopo = null;
    /* Il filo si taglia da qui: una richiesta tenuta aperta non finisce da
     * sola, e senza questo il ponte non si spegnerebbe piu'. */
    if (this._filo) {
      const quello = this._filo;
      this._filo = null;
      try {
        quello.abort();
      } catch (_errore) {
        /* Gia' chiuso: e' quello che si voleva. */
      }
    }
  }

  /**
   * Manda al quadro com'e' fatta ogni plancia che lui dice di non avere.
   *
   * Solo con la casella accesa, e solo i profili che questa casa ha davvero:
   * un quadro che chiedesse «primary» a una casa che non lo permette riceve
   * niente, senza nemmeno una riga di registro — e' lui che sbaglia. Passa dal
   * setaccio: un flusso, se mai ce ne fosse uno, esce vuoto.
   */
  async _mandaLePlance(profili) {
    if (!this.plancia || this.plancia.attiva?.() !== true) return 0;
    let mandate = 0;
    /* L'inventario di casa — cosa c'e', senza i dati (`inventario.js`) —
     * viaggia **col primo** scatto del giro e basta: e' lo stesso per tutte
     * le plance, e l'editor del cruscotto ne vuole uno per casa. Se non si
     * riesce a compilarlo, lo scatto parte lo stesso: senza inventario
     * l'editor apre con l'elenco vuoto, e lo dice. */
    let inventario = null;
    let inventarioProvato = false;
    for (const profilo of profili.slice(0, PROFILI_AL_MASSIMO)) {
      if (!profiloBuono(profilo)) continue;
      const scatto = this.plancia.scatta(profilo);
      if (!scatto || !scatto.valori || typeof scatto.valori !== "object") continue;
      const revisione = Number(scatto.revisione) || 0;
      const mandato = this._scattiMandati.get(profilo);
      if (
        mandato &&
        mandato.revisione === revisione &&
        this.adesso() - mandato.il < STESSO_SCATTO_OGNI
      )
        continue;
      if (!inventarioProvato && typeof this.plancia.inventario === "function") {
        inventarioProvato = true;
        try {
          inventario = await this.plancia.inventario();
        } catch (errore) {
          inventario = null;
          this.registro.attenzione(
            `l'inventario per il cruscotto non si e' potuto compilare: ${errore?.message || errore}`,
          );
        }
      }
      const risposta = await this.prendi(`${this.dove}/plancia`, {
        method: "POST",
        headers: this._intestazioni({ "content-type": "application/json" }),
        body: JSON.stringify({
          profilo,
          titolo: String(scatto.titolo ?? "").slice(0, 40),
          revisione: Number(scatto.revisione) || 0,
          chiavi: Number(scatto.chiavi) || 0,
          generazione: Number(scatto.generazione) || 0,
          aggiornataIl: Number(scatto.aggiornataIl) || 0,
          valori: senzaFlussi(scatto.valori),
          ...(inventario ? { inventario } : {}),
        }),
        signal: AbortSignal.timeout(ATTESA * 3),
      });
      if (!risposta.ok)
        throw new Error(`il quadro ha risposto ${risposta.status} allo scatto di «${profilo}»`);
      /* Arrivato una volta, non si rimanda con gli scatti dopo. */
      inventario = null;
      this._scattiMandati.set(profilo, { revisione, il: this.adesso() });
      mandate += 1;
      this.registro.info(`lo scatto della plancia «${profilo}» e' arrivato al quadro`);
    }
    return mandate;
  }

  /**
   * Ritira dal quadro la configurazione che l'installatore ha scritto per una
   * plancia: e' il pezzo grosso di un lavoro «configura», che nella risposta
   * al rapporto non ci sta. Sempre a iniziativa di questa casa, con la sua
   * chiave, e solo per il lavoro con quell'`id`.
   */
  async prendiLaPlanciaChiesta(profilo, id) {
    if (!profiloBuono(profilo) || !id) return null;
    const risposta = await this.prendi(
      `${this.dove}/plancia/${encodeURIComponent(profilo)}?id=${encodeURIComponent(String(id))}`,
      {
        method: "GET",
        headers: this._intestazioni(),
        signal: AbortSignal.timeout(ATTESA * 3),
      },
    );
    if (risposta.status === 404) return null;
    if (!risposta.ok) throw new Error(`il quadro ha risposto ${risposta.status}`);
    return await risposta.json();
  }

  _riarma() {
    if (!this._orologio) return;
    const quanto = Math.max(
      this.ogni * 60 * 1000 * Math.min(RALLENTA_FINO_A, 2 ** this._quanteVoltePerNiente),
      this._frenoFinoA - this.adesso(),
    );
    this._orologio = setTimeout(() => {
      void this.manda();
      this._riarma();
    }, quanto);
    this._orologio.unref?.();
  }

  /** Un rapporto, adesso. Torna `true` se e' arrivata. */
  async manda() {
    if (!this.acceso) return false;
    /* Il quadro ha chiesto di aspettare: non si bussa prima. */
    if (this.adesso() < this._frenoFinoA) return false;
    let foglio;
    try {
      foglio = await this.fabbrica();
    } catch (errore) {
      /* Un rapporto che non si riesce a compilare non e' un guasto del
       * quadro: si dice e si riprova al giro dopo, senza rallentare. */
      this._ultimoEsito = {
        andata: false,
        quando: this.adesso(),
        perche: String(errore?.message || errore),
      };
      this.registro.attenzione(
        `il rapporto non si e' potuta compilare: ${errore?.message || errore}`,
      );
      return false;
    }
    this._ultima = foglio;

    try {
      const risposta = await this.prendi(`${this.dove}/rapporto`, {
        method: "POST",
        headers: this._intestazioni({ "content-type": "application/json" }),
        body: JSON.stringify(foglio),
        signal: AbortSignal.timeout(ATTESA),
      });
      if (risposta.status === 429) {
        this._frena(risposta);
        return false;
      }
      if (!risposta.ok) {
        this._perNiente(`il quadro ha risposto ${risposta.status}`);
        return false;
      }
      if (this._quanteVoltePerNiente) {
        this.registro.info("il quadro risponde di nuovo");
        this._quanteVoltePerNiente = 0;
      }
      this._chiaveBuona();

      /* Di chi e' il quadro che ha ricevuto.
       *
       * Arriva **nella risposta** e non nel codice incollato, perche' nel
       * codice c'e' solo un codice: la casa non ha altro modo di saperlo. Serve
       * a una cosa sola — la scheda in questa console, dove chi ci abita legge
       * a chi vanno i suoi numeri. «Impianti Rossi» gli dice qualcosa, un
       * indirizzo no.
       *
       * Sta in memoria e non su disco: dopo un riavvio la scheda mostra
       * l'indirizzo finche' non parte il primo rapporto, che e' un quarto
       * d'ora. Scriverlo in `/data` per un quarto d'ora di comodo vorrebbe dire
       * un file in piu' da tenere buono per sempre. */
      let detto = null;
      try {
        detto = await risposta.json();
        if (typeof detto?.di === "string") this._chi = detto.di.slice(0, 80);
        /* Quali icone e quali note gli mancano. Al giro dopo partono quelle, e
         * nessun'altra: il perche' sta in cima a `segni.js`.
         *
         * E se **non** ne chiede piu' — cioe' se `manca` non c'e' — l'elenco si
         * svuota. Prima si teneva quello di prima, e voleva dire rimandare le
         * stesse icone ogni minuto per sempre: arrivate, salvate, e rimandate
         * al giro dopo perche' nessuno aveva detto «basta». Una risposta buona
         * che non chiede niente **e'** quel «basta». */
        this._segniChiesti = Array.isArray(detto?.manca)
          ? detto.manca
              .filter((uno) => typeof uno === "string" && /^[0-9a-f]{16}$/.test(uno))
              .slice(0, 40)
          : [];
      } catch (_errore) {
        /* Una risposta che non e' JSON non e' un guasto: il rapporto e'
         * arrivata, ed e' quello che conta. Il nome resta quello di prima. */
      }

      this._ultimoEsito = { andata: true, quando: this.adesso(), perche: "" };

      /* E qui, se c'e', quello che il quadro ha chiesto.
       *
       * Dopo aver segnato che il rapporto e' arrivata, e non prima: un lavoro
       * che non parte non deve far sembrare caduto un rapporto che invece e'
       * arrivata. Si aspetta che finisca perche' quello che fa — far partire
       * un'installazione — ci mette poco: chi installa non aspetta la fine, e
       * `installa` torna appena Home Assistant ha preso il comando.
       *
       * Quello che va storto lo scrive `Lavori` nel suo stato, e si legge nel
       * rapporto del minuto dopo. Qui non si rompe niente. */
      /* Chi segue questa casa, e con che segno. Prima del lavoro: e' roba da
       * disegnare, non da far succedere, e un'installazione che parte non deve
       * lasciare la plancia vestita di ieri. */
      if (this.installatore && detto) {
        try {
          await this.installatore.dice(detto);
        } catch (errore) {
          this.registro.debug(`il marchio di chi segue questa casa: ${errore?.message || errore}`);
        }
      }
      /* Le plance di cui il quadro non ha lo scatto, o ne ha uno vecchio: si
       * mandano adesso, su una porta loro, e solo quelle. Prima del lavoro,
       * per la stessa ragione del marchio. */
      if (Array.isArray(detto?.vuoleLaPlancia)) {
        try {
          await this._mandaLePlance(detto.vuoleLaPlancia);
        } catch (errore) {
          this.registro.attenzione(
            `lo scatto della plancia non e' partito: ${errore?.message || errore}`,
          );
        }
      }

      if (this.fai && detto?.fai) {
        try {
          await this.fai(detto.fai);
        } catch (errore) {
          this.registro.attenzione(`il lavoro chiesto dal quadro non e' partito: ${errore}`);
        }
      }
      /* E si torna in linea. Non si aspetta: il filo dura un minuto, e questa
       * funzione deve tornare a chi l'ha chiamata. */
      void this._restaInLinea();
      return true;
    } catch (errore) {
      this._perNiente(perchePreciso(errore));
      return false;
    }
  }

  /**
   * Resta in linea col quadro, e riparti appena ti risponde.
   *
   * Una richiesta per volta: se ce n'e' gia' una aperta non se ne apre una
   * seconda. Chi chiama non aspetta — questo giro vive per conto suo, accanto
   * all'orologio del rapporto.
   *
   * Il giro e' sempre lo stesso: si chiede, si aspetta. Se torna un lavoro lo
   * si fa e si manda **subito** un rapporto — se no chi ha premuto il tasto
   * vedrebbe partire l'installazione e poi un minuto di niente — e quel
   * rapporto riapre il filo da se'. Se torna a mani vuote si riapre e basta.
   */
  async _restaInLinea() {
    if (!this.acceso || this._fermato || this._filo || this._filoDopo) return;
    /* Il pavimento, all'ingresso: vedi `IL_FILO_ALMENO`. */
    const passato = this.adesso() - this._filoDa;
    if (passato < IL_FILO_ALMENO) {
      this._filoDopo = setTimeout(() => {
        this._filoDopo = null;
        void this._restaInLinea();
      }, IL_FILO_ALMENO - passato);
      this._filoDopo.unref?.();
      return;
    }
    this._filoDa = this.adesso();
    const taglia = new AbortController();
    this._filo = taglia;
    /* Un orologio nostro, e non solo `AbortSignal.timeout`: serve poterlo
     * fermare quando la risposta arriva prima, se no resterebbe acceso a
     * tenere in piedi il processo. */
    const orologio = setTimeout(() => taglia.abort(), IL_FILO_DURA);
    orologio.unref?.();
    let detto = null;
    try {
      const risposta = await this.prendi(`${this.dove}/attesa`, {
        headers: this._intestazioni(),
        signal: taglia.signal,
      });
      if (risposta.status === 429) {
        /* «Piano» anche sul filo: si riapre quando ha detto, non prima e non
         * al doppio. */
        const secondi = this._frena(risposta);
        clearTimeout(orologio);
        this._filo = null;
        if (!this._fermato) {
          this._filoDopo = setTimeout(() => {
            this._filoDopo = null;
            void this._restaInLinea();
          }, secondi * 1000);
          this._filoDopo.unref?.();
        }
        return;
      }
      if (!risposta.ok) throw new Error(`il quadro ha risposto ${risposta.status}`);
      detto = await risposta.json().catch(() => ({}));
      this._quanteVolteIlFiloCade = 0;
    } catch (errore) {
      /* Il filo e' un di piu': se cade non si dice niente ad alta voce — il
       * rapporto al minuto continua a funzionare — e si riprova piano. */
      this.registro.debug(`il filo col quadro: ${errore?.message || errore}`);
      clearTimeout(orologio);
      this._filo = null;
      this._riapriIlFilo();
      return;
    }
    clearTimeout(orologio);
    this._filo = null;
    if (this._fermato) return;

    if (this.fai && detto?.fai) {
      try {
        await this.fai(detto.fai);
      } catch (errore) {
        this.registro.attenzione(`il lavoro chiesto dal quadro non e' partito: ${errore}`);
      }
      /* Un rapporto adesso, che dice com'e' andata **e** riapre il filo. Senza,
       * chi ha premuto il tasto resterebbe a guardare uno schermo fermo per un
       * minuto buono, con l'installazione gia' partita. */
      void this.manda();
      return;
    }
    /* «Un rapporto, adesso»: il quadro non ha un lavoro da dare, ha qualcosa
     * da far leggere nella **risposta** al rapporto — i nomi che chi installa
     * ha appena scelto per le plance, una plancia in piu' da far nascere, lo
     * scatto di una plancia che vuole vedere adesso. Sono cose che viaggiano
     * solo in quella risposta, e aspettare il giro del minuto vorrebbe dire
     * un installatore che guarda «arriva col prossimo rapporto» per un minuto
     * buono, e legge che la casa deve fare qualcosa. Non deve fare niente:
     * e' gia' fatto, appena passa. */
    if (detto?.rapporto === true) {
      void this.manda();
      return;
    }
    void this._restaInLinea();
  }

  _riapriIlFilo() {
    if (!this.acceso || this._fermato) return;
    this._quanteVolteIlFiloCade = Math.min(
      IL_FILO_RALLENTA_FINO_A,
      this._quanteVolteIlFiloCade + 1,
    );
    const quanto = IL_FILO_RIPROVA * 2 ** (this._quanteVolteIlFiloCade - 1);
    const orologio = setTimeout(() => void this._restaInLinea(), quanto);
    orologio.unref?.();
  }

  _perNiente(perche) {
    this._ultimoEsito = { andata: false, quando: this.adesso(), perche };
    /* Detto una volta, non a ogni giro: un quadro spento per un giorno
     * riempirebbe il registro dell'add-on di novantasei righe uguali, e un
     * registro che si ripete e' un registro che non si legge piu'. */
    if (!this._quanteVoltePerNiente) this.registro.attenzione(`il rapporto non arriva: ${perche}`);
    this._quanteVoltePerNiente += 1;
  }
}
