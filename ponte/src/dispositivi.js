/* I telefoni abbinati.
 *
 * Un telefono si abbina una volta e riceve **due cose**, e sono diverse
 * apposta:
 *
 *   - il **segno**, che serve a entrare. Qui ne resta solo l'impronta, quindi
 *     chi legge `/data/dispositivi.json` non entra in casa di nessuno — e
 *     nemmeno chi ne fa un backup e se lo dimentica in giro.
 *   - la **chiave del filo**, che serve a cifrare quello che passa dal
 *     centralino. Quella resta com'e', perche' per cifrare serve la chiave e
 *     non la sua impronta.
 *
 * Chi rubasse questo file avrebbe la seconda e non la prima: potrebbe leggere
 * del traffico che avesse gia' registrato per conto suo, ma non potrebbe
 * entrare in casa. Sono due danni diversi, e tenerli separati e' il motivo per
 * cui sono due cose invece di una.
 *
 * Il segno non e' un segno di Home Assistant, ed e' il punto di tutto
 * l'add-on: vale solo per questo ponte, si stacca da qui senza toccare gli
 * utenti di Home Assistant, e se un telefono viene perso si spegne quello
 * senza cambiare niente a nessun altro.
 */

import { join } from "node:path";

import { Archivio } from "./archivio.js";
import { chiaveDelFiloNuova } from "./cifra.js";
import { impronta, segnoNuovo, stessoSegreto } from "./segreti.js";

const GIORNO = 24 * 60 * 60 * 1000;

/* Ogni quanto l'ora dell'ultima visita puo' finire sul disco.
 *
 * Un telefono collegato fa passare messaggi in continuazione, e scrivere il
 * file a ogni messaggio vorrebbe dire scrivere sulla scheda SD di un Raspberry
 * qualche volta al secondo. L'ora esatta dell'ultima visita non serve a
 * nessuno: serve sapere se un telefono e' sparito da tre mesi. */
const VISITA_SUL_DISCO = 5 * 60 * 1000;

/* ─── I telefoni staccati ────────────────────────────────────────────────
 *
 * Un telefono staccato — dalla console, o perche' sparito da troppo tempo —
 * non entra piu'. Ma se ribussa, qualcuno glielo deve dire, e dirglielo in
 * chiaro vuol dire che chiunque stia in mezzo puo' dirlo al posto nostro: un
 * «non ti conosco, riabbinati» falso e' un modo di far riabbinare un telefono
 * dove vuole lui. Allora della chiave del filo di un telefono staccato si
 * tiene memoria per un po': il portiere la usa per dirgli di no **cifrato**,
 * con la sua chiave, cosi' il no e' vero.
 *
 * Si tiene la chiave e basta: il segno, che serve a entrare, se ne va col
 * telefono. E non per sempre, e non senza tetto. */
const GIORNI_DEI_REVOCATI = 180;
const REVOCATI_AL_MASSIMO = 100;

/* ─── I telefoni di prova ─────────────────────────────────────────────────
 *
 * Un telefono entrato col codice della casa di prova (`casa-di-prova.js`) ha
 * una scadenza sua, `finoA`: quella del codice con cui e' entrato. Dopo
 * quell'ora per questa casa non c'e' piu' — non si riconosce, non ha una
 * chiave del filo, non si conta — anche prima che lo spazzino passi a
 * toglierlo dal file (`viaQuelliDiProva`). Lo spazzino gira ogni minuto, ma
 * un minuto di troppo e' proprio quello che non si deve regalare a chi la
 * casa non la abita. */

const nomePulito = (scritto) =>
  String(scritto ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);

/* ─── Gli ospiti ──────────────────────────────────────────────────────────
 *
 * Un telefono entrato con l'invito di un ospite (`ospiti.js`) ha anche lui il
 * suo `finoA`, e accanto `ospite`: di quale invito e', a che nome, e quali
 * porte in piu' gli apre (`permessi`). Esce alla scadenza come quelli di
 * prova, ma non e' uno di loro: la casa di prova che si revoca o si allunga
 * non lo tocca, e la licenza non lo tratta da telefono di chi rivede l'app. */

/* L'ospite come si tiene: solo i campi conosciuti, i permessi solo `true`. */
function ospitePulito(detto) {
  if (!detto || typeof detto !== "object") return null;
  const invito = String(detto.invito || "").trim();
  if (!invito) return null;
  const permessi = detto.permessi && typeof detto.permessi === "object" ? detto.permessi : {};
  return {
    invito,
    nome: nomePulito(detto.nome) || "Ospite",
    permessi: {
      antifurto: permessi.antifurto === true,
      serrature: permessi.serrature === true,
      telecamere: permessi.telecamere === true,
    },
  };
}

/* Un telefono della casa di prova: ha una scadenza, e non e' un ospite. */
const eDiProva = (uno) => Number.isFinite(uno?.finoA) && !uno?.ospite;

/* Marca, modello e versioni che il telefono dice di se'
 * (`ponte/telefono/chi-sono`, o all'abbinamento). Arrivano dalla porta
 * esposta: parole corte, senza caratteri di controllo. */
const campoCorto = (scritto) =>
  String(scritto ?? "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);

/* Cosa dice di se' un telefono: solo i campi che conosciamo, ripuliti. Il
 * proprietario e' il nome che ha scritto chi lo usa nell'app («Di chi e'
 * questo telefono?»), non l'utente di Home Assistant: al piu' 30 caratteri. */
export function chiE(detto = {}) {
  const fuori = {};
  for (const campo of ["marca", "modello", "versione", "app", "proprietario"]) {
    const pulito = campoCorto(detto?.[campo])
      .slice(0, campo === "proprietario" ? 30 : 40)
      .trim();
    if (pulito) fuori[campo] = pulito;
  }
  /* Il numero di costruzione dell'app (`costruzioneDiQuestApp`): «1.18.7» da
   * solo non distingue la 1180712 dalla 1180714. Solo cifre, o niente. */
  const costruzione = campoCorto(detto?.costruzione);
  if (/^\d{1,10}$/.test(costruzione)) fuori.costruzione = costruzione;
  return fuori;
}

/* Il nome che la casa da' da sola a un telefono: il modello, e di chi e' se
 * l'ha detto. «Galaxy S24 Ultra di Persona 1». Senza modello, niente. */
export function nomeDalModello({ modello, proprietario } = {}) {
  if (!modello) return "";
  return nomePulito(proprietario ? `${modello} di ${proprietario}` : modello);
}

/* I nomi che un telefono si dava da solo prima del modello: questi si
 * possono sostituire col modello. Uno scritto da una persona no. */
const NOMI_DA_SOLI = new Set([
  "telefono",
  "telefono android",
  "android phone",
  "iphone",
  "ipad",
  "dispositivo",
  "localhost",
  "localhost.localdomain",
  "android",
  "sconosciuto",
]);

/* Il nome si puo' rifare col modello: nessuno l'ha scelto a mano, ed e' uno
 * di quelli che il telefono si dava da solo — o quello fatto qui col modello
 * di prima. */
function nomeRifacibile(dispositivo) {
  if (dispositivo.rinominato === true) return false;
  const nome = String(dispositivo.nome || "")
    .trim()
    .toLowerCase();
  if (!nome || NOMI_DA_SOLI.has(nome)) return true;
  return nome === nomeDalModello(dispositivo).toLowerCase();
}

/* L'identificativo di un utente di Home Assistant: trentadue cifre
 * esadecimali. Quello che non ha quella forma diventa «non si sa di chi e'» —
 * cioe' vede tutto, come prima — invece di un fantasma che non apre niente. */
function utentePulito(chi) {
  const detto = String(chi || "").trim();
  return /^[a-f0-9]{32}$/i.test(detto) ? detto : "";
}

export class Dispositivi {
  constructor({
    cartella = "/data",
    massimi = 10,
    giorniDiSilenzio = 90,
    /* Se i telefoni della casa di prova stanno nei massimi anche loro: un
     * si' o un no, o una funzione che lo dice adesso. Di serie no, come
     * sempre. Con gdahome Base si' (`index.js`): vedi «I telefoni di prova
     * con Base». */
    provaNeiMassimi = false,
    adesso = () => Date.now(),
  } = {}) {
    /* Un numero, o una funzione che lo dice adesso: con le licenze il
     * massimo cambia mentre il ponte gira (`Licenze.telefoniMassimi`). */
    this.massimi = massimi;
    this.provaNeiMassimi = provaNeiMassimi;
    this.giorniDiSilenzio = giorniDiSilenzio;
    this.adesso = adesso;
    this.archivio = new Archivio(join(cartella, "dispositivi.json"), { dispositivi: [] });
    /* Si parte come se si fosse appena scritto: altrimenti il primo telefono
     * che si fa vivo dopo l'accensione scrive sul disco comunque, e un ponte
     * che si riavvia spesso scriverebbe a ogni riavvio. L'ora dell'ultima
     * visita serve a sapere se un telefono e' sparito da tre mesi, e a quella
     * domanda cinque minuti di approssimazione non cambiano niente. */
    this._visitaSalvataIl = this.adesso();
    this.potatura();
    this.viaQuelliDiProva();
  }

  get lista() {
    return this.archivio.dati.dispositivi;
  }

  /* Un telefono di prova la cui ora e' passata. Gli altri non scadono. */
  _scaduto(uno) {
    return Number.isFinite(uno?.finoA) && uno.finoA <= this.adesso();
  }

  /* I telefoni che valgono adesso: tutti, meno quelli di prova scaduti. */
  get _vivi() {
    return this.lista.filter((uno) => !this._scaduto(uno));
  }

  get _revocati() {
    if (!Array.isArray(this.archivio.dati.revocati)) this.archivio.dati.revocati = [];
    return this.archivio.dati.revocati;
  }

  /* La chiave del filo di un telefono staccato, se lo si ricorda ancora: vedi
   * «I telefoni staccati». `null` se non c'e', o se e' passato troppo tempo. */
  chiaveRevocataDi(id) {
    /* Un telefono di prova scaduto e' gia' staccato, anche se lo spazzino
     * non e' ancora passato: gli si dice cifrato, come agli altri. */
    const scaduto = this.lista.find((uno) => uno.id === id && this._scaduto(uno));
    if (scaduto) {
      return typeof scaduto.chiave === "string" && scaduto.chiave.length === 64
        ? scaduto.chiave
        : null;
    }
    const limite = this.adesso() - GIORNI_DEI_REVOCATI * GIORNO;
    const trovato = this._revocati.find((uno) => uno.id === id && (uno.staccatoIl || 0) >= limite);
    const chiave = trovato?.chiave;
    return typeof chiave === "string" && chiave.length === 64 ? chiave : null;
  }

  /* Perche' un telefono staccato e' stato staccato: `""` se non lo si sa, o
   * se non lo si ricorda piu' (vedi `chiaveRevocataDi`). */
  perCheEStaccato(id) {
    const limite = this.adesso() - GIORNI_DEI_REVOCATI * GIORNO;
    const trovato = this._revocati.find((uno) => uno.id === id && (uno.staccatoIl || 0) >= limite);
    return typeof trovato?.perche === "string" ? trovato.perche : "";
  }

  /* Si ricorda la chiave di questi telefoni, e dimentica quelle troppo
   * vecchie o di troppo. Non salva: lo fa chi chiama, una volta sola. */
  _ricordaStaccati(andati, { perche = "" } = {}) {
    const ora = this.adesso();
    const limite = ora - GIORNI_DEI_REVOCATI * GIORNO;
    const nuovi = andati
      .filter((uno) => typeof uno?.chiave === "string" && uno.chiave.length === 64)
      .map((uno) => ({
        id: uno.id,
        chiave: uno.chiave,
        staccatoIl: ora,
        /* Perche' e' stato staccato, quando lo si sa dire: il portiere lo
         * dice al telefono dentro il cifrato (`limite-telefoni-base`). */
        ...(perche ? { perche } : {}),
      }));
    const tenuti = [
      ...this._revocati.filter(
        (uno) => (uno.staccatoIl || 0) >= limite && !nuovi.some((nuovo) => nuovo.id === uno.id),
      ),
      ...nuovi,
    ];
    this.archivio.dati.revocati = tenuti.slice(-REVOCATI_AL_MASSIMO);
  }

  /* Quello che si puo' far vedere: l'impronta resta dentro. */
  elenco() {
    return this._vivi.map((uno) => ({
      ...this._chiE(uno),
      ...this._vistoInElenco(uno),
    }));
  }

  /* Marca, modello, versioni, di chi e', e se il nome l'ha scelto una
   * persona: quello che la console scrive sotto il nome. */
  _chiE(uno) {
    return { ...chiE(uno), rinominato: uno.rinominato === true };
  }

  _vistoInElenco({ id, nome, sistema, natoIl, vistoIl, utente, finoA, polso, ospite }) {
    return {
      id,
      nome,
      sistema,
      natoIl,
      vistoIl,
      /* Un orologio che si e' abbinato da se' (`il-polso.js`): la console lo
       * scrive accanto al nome, perche' quella riga non e' un telefono e puo'
       * chiedere solo la fotografia e un comando. */
      ...(polso === POLSO_ZEPP ? { polso } : {}),
      /* Di chi e'. Va detto a schermo: un telefono senza padrone vede tutte
       * le plance, ed e' esattamente quello di cui bisogna accorgersi. */
      utente: utentePulito(utente),
      /* Fino a quando, per un telefono della casa di prova: la console lo
       * scrive accanto al nome. Gli altri non ce l'hanno. */
      ...(Number.isFinite(finoA) ? { finoA } : {}),
      /* Un ospite: di quale invito, a che nome, cosa puo'. */
      ...(ospitePulito(ospite) ? { ospite: ospitePulito(ospite) } : {}),
    };
  }

  /* Il telefono dice di se' marca, modello, versioni e di chi e'
   * (`ponte/telefono/chi-sono`): si scrive, e se il nome non l'ha scelto una
   * persona si rifa' col modello — «Telefono Android» diventa «Galaxy S24
   * Ultra di Persona 1». Vale solo per il telefono di quel filo: lo decide
   * chi chiama. Torna `true` se e' cambiato qualcosa. */
  presentati(id, detto = {}) {
    const dispositivo = this.lista.find((uno) => uno.id === id);
    if (!dispositivo) return false;
    const chi = chiE(detto);
    if (!Object.keys(chi).length) return false;
    const rifacibile = nomeRifacibile(dispositivo);
    let cambiato = false;
    for (const [campo, valore] of Object.entries(chi)) {
      if (dispositivo[campo] !== valore) {
        dispositivo[campo] = valore;
        cambiato = true;
      }
    }
    const nuovo = nomeDalModello(dispositivo);
    if (rifacibile && nuovo && dispositivo.nome !== nuovo) {
      dispositivo.nome = nuovo;
      cambiato = true;
    }
    if (cambiato) this.archivio.salva();
    return cambiato;
  }

  /* Di chi e' questo telefono. `""` per uno che non c'e' e per uno abbinato
   * prima di oggi — e in tutti e due i casi vuol dire «vede tutto». */
  utenteDi(id) {
    return utentePulito(this._vivi.find((uno) => uno.id === id)?.utente);
  }

  /* Se questo telefono e' entrato col codice della casa di prova, e vale
   * ancora (vedi «I telefoni di prova»). Lo chiede il filo per le licenze:
   * a un telefono di prova l'app lascia in vista gli abbonamenti anche con la
   * casa Premium (`commissioni.js`). */
  diProva(id) {
    return eDiProva(this._vivi.find((uno) => uno.id === id));
  }

  quanti() {
    return this._vivi.length;
  }

  get massimi() {
    const detto = typeof this._massimi === "function" ? this._massimi() : this._massimi;
    return typeof detto === "number" && !Number.isNaN(detto) ? detto : 10;
  }

  set massimi(quanti) {
    this._massimi = quanti;
  }

  /* Quelli della casa, senza i telefoni di prova: sono loro a stare nei
   * massimi (`dispositivi_massimi`, e con le licenze `telefoniMassimi`). Chi
   * rivede l'app per i negozi non toglie il posto a chi in casa ci abita.
   *
   * **Gli ospiti si'**: «discorso telefonico e ospite sempre in base alle
   * regole premium». Il telefono di un ospite e' un telefono abbinato come
   * gli altri, e prende un posto: con Base due in tutto, ospiti compresi; con
   * Premium quanti se ne vuole; a licenze spente quelli delle opzioni. */
  quantiDiCasa() {
    return this._vivi.filter((uno) => !eDiProva(uno)).length;
  }

  /* Quanti posti restano per un telefono che entra adesso: `Infinity` se non
   * c'e' limite. */
  postiLiberi() {
    return Math.max(0, this.massimi - this.postiPresi());
  }

  /* Quanti telefoni sono entrati con la casa di prova, e valgono ancora. */
  quantiDiProva() {
    return this._vivi.filter(eDiProva).length;
  }

  /* Quanti telefoni sono entrati con questo invito, e valgono ancora. */
  quantiDellInvito(invito) {
    return this._vivi.filter((uno) => uno.ospite?.invito === invito).length;
  }

  /* ─── I telefoni di prova con Base ────────────────────────────────────
   *
   * Fuori dai massimi i telefoni di prova ci stanno perche' la casa di prova
   * e' una sola — quella di chi tiene la Gestione — e la rivedono Apple e
   * Google. Ma il «sei la casa del gestore» il ponte lo sa solo dalla
   * casella `chiave_della_gestione` delle opzioni, che nessuno controlla:
   * chiunque ci scrivesse una parola qualsiasi poteva fare una casa di prova,
   * allungarla ogni settimana, e abbinare quanti telefoni voleva a una casa
   * Base, oltre i due. Con Base, allora, contano anche loro: i telefoni sono
   * due in tutto, di casa o di prova. Con Premium e a licenze spente resta
   * come prima. */
  get _provaNeiMassimi() {
    try {
      const detto =
        typeof this.provaNeiMassimi === "function" ? this.provaNeiMassimi() : this.provaNeiMassimi;
      return detto === true;
    } catch (_errore) {
      return false;
    }
  }

  /* Quanti posti sono presi, per un telefono che entra adesso: quelli di
   * casa, o con Base tutti quanti. */
  postiPresi() {
    return this._provaNeiMassimi ? this.quanti() : this.quantiDiCasa();
  }

  /* Abbina un telefono e restituisce il segno.
   *
   * Il segno esce da qui una volta sola, adesso. Chi lo perde riabbina: non
   * c'e' nessuna strada per rileggerlo, ed e' voluto. */
  abbina({
    nome,
    sistema,
    utente = "",
    finoA = null,
    lega = false,
    sostituisce = "",
    polso = "",
    ospite = null,
    ...detto
  } = {}) {
    /* Il QR per riabbinare un telefono gia' abbinato (l'app cancellata e
     * rimessa): quel telefono riprende il suo posto. */
    const diPrima = sostituisce ? this.lista.find((uno) => uno.id === sostituisce) : null;
    if (diPrima) return this._riabbina(diPrima, { nome, sistema, utente, lega, polso, ...detto });
    const massimi = this.massimi;
    /* Un ospite ha una scadenza come la casa di prova, ma il posto lo prende
     * come i telefoni di casa. */
    const diProva = Number.isFinite(finoA) && !ospite;
    if ((!diProva || this._provaNeiMassimi) && this.postiPresi() >= massimi) {
      throw new TroppiDispositivi(`sono gia' abbinati ${massimi} dispositivi`);
    }
    const segno = segnoNuovo();
    const chiave = chiaveDelFiloNuova();
    /* Marca, modello, versioni e di chi e', se l'app li dice: il nome lo fa
     * il modello. Un'app di prima non li manda, e resta il nome che dice. */
    const chi = chiE(detto);
    const dispositivo = {
      id: `dm_${segnoNuovo().slice(0, 16)}`,
      nome: nomeDalModello(chi) || nomePulito(nome) || "Telefono",
      sistema: nomePulito(sistema) || "sconosciuto",
      ...chi,
      rinominato: false,
      impronta: impronta(segno),
      chiave,
      natoIl: this.adesso(),
      vistoIl: this.adesso(),
      /* Di chi e' questo telefono, secondo l'utente di Home Assistant che ha
       * fabbricato il codice.
       *
       * Serve a «chi vede quale plancia»: il QR abbina un telefono e non un
       * utente, e senza questa riga quel telefono chiede le plance al filo e
       * se le prende **tutte** — comprese quelle riservate a qualcun altro.
       * Cosi' invece eredita un utente, e vede quello che vede lui.
       *
       * Vuoto vuol dire «non si sa di chi e'», e chi non si sa vede tutto: e'
       * come sono i telefoni abbinati prima di oggi, e non si spengono a
       * tradimento il giorno dell'aggiornamento. */
      utente: utentePulito(utente),
      /* Un telefono della casa di prova scade col codice con cui e' entrato:
       * vedi «I telefoni di prova». */
      ...(Number.isFinite(finoA) ? { finoA } : {}),
      /* Che si e' abbinato con la chiave legata alle due righe in chiaro, e
       * la conferma si e' aperta: da subito una stretta senza legame di
       * questo telefono non passa (vedi «Il legame» qui sotto). */
      ...(lega === true ? { lega: true } : {}),
      /* Un orologio Zepp (`il-polso.js`): con la sua chiave si chiede solo la
       * fotografia e un comando, mai il filo di Home Assistant. Lo decide
       * quello che sta scritto qui, non quello che l'orologio dira' dopo. */
      ...(polso === POLSO_ZEPP ? { polso: POLSO_ZEPP } : {}),
      /* Un ospite (`ospiti.js`): solo con la sua scadenza. */
      ...(Number.isFinite(finoA) && ospitePulito(ospite) ? { ospite: ospitePulito(ospite) } : {}),
    };
    this.lista.push(dispositivo);
    this.archivio.salva();
    /* Chi vuole sapere che un telefono e' entrato (`index.js`: con Base si
     * riguarda il tetto dei due). Un guasto suo non disfa l'abbinamento. */
    try {
      this.dopoLAbbinamento?.();
    } catch (_errore) {
      /* Si rifa' al giro della sentinella. */
    }
    return { dispositivo: this._pulito(dispositivo), segno, chiave };
  }

  /* Lo stesso telefono, rientrato.
   *
   * «Dai la possibilita' di rigenerare il QR vicino al dispositivo, nel caso
   * si cancella e reinstalla l'app.» Un'app rimessa ha perso il suo segno: per
   * la casa era un telefono nuovo, con un nome nuovo, un posto in piu' fra
   * quelli contati, e i sensori della Salute che ripartivano da zero. Col QR
   * di quel telefono resta lui: stesso identificativo, stesso nome (se lo si
   * era rinominato), stessa persona; cambiano solo il segno e la chiave del
   * filo, che il telefono di prima non ha piu'. Non occupa un posto: lo aveva
   * gia'. */
  _riabbina(quello, { nome, sistema, utente = "", lega = false, polso = "", ...detto } = {}) {
    const segno = segnoNuovo();
    const chiave = chiaveDelFiloNuova();
    const chi = chiE(detto);
    Object.assign(quello, chi, {
      nome: quello.rinominato
        ? quello.nome
        : nomeDalModello(chi) || nomePulito(nome) || quello.nome,
      sistema: nomePulito(sistema) || quello.sistema,
      impronta: impronta(segno),
      chiave,
      vistoIl: this.adesso(),
      utente: utentePulito(utente) || quello.utente,
    });
    delete quello.lega;
    if (lega === true) quello.lega = true;
    /* Chi riprende il posto con questo codice e' quello che si abbina adesso:
     * un orologio che prende il posto di un telefono diventa un orologio, e
     * un telefono che riprende il suo smette di esserlo. */
    delete quello.polso;
    if (polso === POLSO_ZEPP) quello.polso = POLSO_ZEPP;
    this.archivio.salva();
    try {
      this.dopoLAbbinamento?.();
    } catch (_errore) {
      /* Si rifa' al giro della sentinella. */
    }
    return { dispositivo: this._pulito(quello), segno, chiave, riabbinato: true };
  }

  /* ─── Con Base, due telefoni e non di piu' ────────────────────────────
   *
   * «Con Base i telefoni abbinati prima del limite non restano: massimo 2,
   * sempre.» Una casa che e' Base e ha piu' telefoni di `massimi` tiene i
   * piu' recenti — quelli che si sono fatti vedere per ultimi, `vistoIl`, e a
   * parita' quelli abbinati per ultimi — e gli altri si staccano davvero: il
   * segno se ne va, della chiave del filo si tiene memoria per dirgli di no
   * cifrato, e col perche' (`limite-telefoni-base`), che l'app legge per
   * portare alla pagina Premium. Contano tutti i telefoni abbinati, anche
   * quelli della casa di prova e il tablet a muro con l'app: ognuno e' un
   * telefono abbinato. L'Apple Watch e Wear OS no: non si abbinano, passano
   * dal telefono. Un Amazfit invece si abbina da se' (`il-polso.js`), e
   * conta come gli altri. Torna gli identificativi staccati, cosi' chi
   * chiama chiude i loro fili. */
  tieniIPiuRecenti(massimi, { perche = PERCHE_LIMITE_DI_BASE } = {}) {
    if (typeof massimi !== "number" || !Number.isFinite(massimi) || massimi < 0) return [];
    const vivi = this._vivi;
    if (vivi.length <= massimi) return [];
    const via = [...vivi]
      .sort(
        (uno, altro) =>
          (Number(altro.vistoIl) || 0) - (Number(uno.vistoIl) || 0) ||
          (Number(altro.natoIl) || 0) - (Number(uno.natoIl) || 0),
      )
      .slice(Math.floor(massimi));
    const ids = new Set(via.map((uno) => uno.id));
    this.archivio.dati.dispositivi = this.lista.filter((uno) => !ids.has(uno.id));
    this._ricordaStaccati(via, { perche });
    this.archivio.salva();
    return [...ids];
  }

  /* La chiave del filo di un telefono, per cifrare quello che gli si manda.
   *
   * Torna `null` per un telefono che non c'e', e anche per uno abbinato prima
   * che le chiavi esistessero: quello si riabbina, e finche' non lo fa parla
   * in chiaro come faceva prima. */
  chiaveDi(id) {
    const dispositivo = this._vivi.find((uno) => uno.id === id);
    const chiave = dispositivo?.chiave;
    return typeof chiave === "string" && chiave.length === 64 ? chiave : null;
  }

  /* ─── Il legame ──────────────────────────────────────────────────────
   *
   * Un telefono che ha legato una volta la chiave del filo alle due righe in
   * chiaro della stretta di mano (`lega`, vedi `cifra.js`) e' un'app che lo
   * sa fare: non lo dimentica da sola. Una sua stretta senza `lega` vuol dire
   * che qualcuno l'ha tolto per strada, per tornare alle righe che si possono
   * ritoccare, e il portiere la rifiuta (`portiere.js`).
   *
   * Si segna solo quando una busta del telefono si e' aperta con la chiave
   * legata: il `lega` lo puo' aggiungere anche chi sta in mezzo alla riga di
   * un'app di prima, e segnarlo prima vorrebbe dire chiudere fuori per
   * sempre un telefono che non lo sa fare. Sta nell'archivio, e resta fra un
   * riavvio e l'altro. Si spegne solo riabbinando: un telefono nuovo. */
  segnaIlLegame(id) {
    const dispositivo = this.lista.find((uno) => uno.id === id);
    if (!dispositivo || dispositivo.lega === true) return false;
    dispositivo.lega = true;
    this.archivio.salva();
    return true;
  }

  legaSempre(id) {
    return this._vivi.find((uno) => uno.id === id)?.lega === true;
  }

  /* ─── Gli orologi ────────────────────────────────────────────────────
   *
   * Un Amazfit non passa dall'app del telefono come l'Apple Watch e Wear OS:
   * si abbina da se', con lo stesso codice, e prende un posto fra i telefoni
   * (`il-polso.js`). `polsoDi` dice se questo e' uno di quelli: `"zepp"`, o
   * `""` per un telefono. */
  polsoDi(id) {
    const uno = this._vivi.find((dispositivo) => dispositivo.id === id);
    return uno?.polso === POLSO_ZEPP ? POLSO_ZEPP : "";
  }

  /* L'orologio non bussa col segno, e `riconosci` non lo vede mai: si fa
   * vedere a ogni domanda, e la console lo scrive «visto adesso». */
  visto(id) {
    const uno = this._vivi.find((dispositivo) => dispositivo.id === id);
    if (!uno) return false;
    uno.vistoIl = this.adesso();
    this._forseSalva();
    return true;
  }

  /* Chi bussa con un segno: `null` se non e' nessuno. */
  riconosci(segno) {
    const cercata = impronta(segno);
    /* Il confronto passa da tutti quanti anche dopo aver trovato: uscire al
     * primo che coincide direbbe, col tempo, in che posizione dell'elenco sta
     * il telefono, e con abbastanza tentativi si ricostruisce chi c'e'. */
    let trovato = null;
    for (const dispositivo of this.lista) {
      if (stessoSegreto(dispositivo.impronta, cercata)) trovato = dispositivo;
    }
    if (!trovato || this._scaduto(trovato)) return null;
    trovato.vistoIl = this.adesso();
    this._forseSalva();
    return this._pulito(trovato);
  }

  stacca(id) {
    const andati = this.lista.filter((uno) => uno.id === id);
    if (!andati.length) return false;
    this.archivio.dati.dispositivi = this.lista.filter((uno) => uno.id !== id);
    this._ricordaStaccati(andati);
    this.archivio.salva();
    return true;
  }

  /* Un telefono riabbinato stacca se stesso di prima.
   *
   * «Nei telefoni abbinati lo stesso telefono compare due volte.» Ogni
   * abbinamento fa un telefono nuovo, e quello di prima restava finche' non
   * stava zitto per i giorni di silenzio. Adesso il telefono appena entrato
   * (`nuovo`, quello del filo) puo' dire chi era: il vecchio identificativo e
   * il vecchio **segno**, che ha solo lui. Se il segno torna con l'impronta
   * di quel telefono, quel telefono era lui, e si stacca. Senza il segno
   * giusto non si stacca niente: nessuno puo' mandar via il telefono di un
   * altro sapendone soltanto l'identificativo, che non e' un segreto. */
  sostituisci({ nuovo, vecchio, segno } = {}) {
    if (typeof vecchio !== "string" || typeof segno !== "string" || !segno) return false;
    if (!nuovo || vecchio === nuovo) return false;
    if (!this.lista.some((uno) => uno.id === nuovo)) return false;
    const quello = this.lista.find((uno) => uno.id === vecchio);
    if (!quello || !stessoSegreto(quello.impronta, impronta(segno))) return false;
    /* Il nuovo che non e' di nessuno (un codice di prima, senza «per chi»)
     * prende la persona del vecchio: ha appena dimostrato di essere lo stesso
     * telefono, col segno che ha solo lui. Senza, perdeva la Salute — che
     * vuole un telefono intestato — e vedeva tutte le plance. Uno gia'
     * intestato resta di chi e': la scelta fatta nella console vale di piu'. */
    const lui = this.lista.find((uno) => uno.id === nuovo);
    if (!utentePulito(lui.utente) && utentePulito(quello.utente)) lui.utente = quello.utente;
    return this.stacca(vecchio);
  }

  staccaTutti() {
    const andati = [...this.lista];
    this.archivio.dati.dispositivi = [];
    this._ricordaStaccati(andati);
    this.archivio.salva();
    return andati.length;
  }

  /* Via i telefoni della casa di prova: quelli scaduti, oppure — con
   * `tutti` — anche quelli ancora nel loro tempo, perche' il codice e' stato
   * revocato. Della loro chiave la casa si ricorda, come di ogni telefono
   * staccato: a chi ribussa dice di no cifrato. Torna gli identificativi,
   * cosi' chi chiama chiude i loro fili ancora aperti. */
  viaQuelliDiProva({ tutti = false } = {}) {
    /* Scaduti tutti, ospiti compresi; «tutti», con la casa di prova
     * revocata, solo i suoi. */
    const andati = this.lista.filter((uno) =>
      tutti ? eDiProva(uno) : Number.isFinite(uno.finoA) && this._scaduto(uno),
    );
    if (!andati.length) return [];
    const via = new Set(andati.map((uno) => uno.id));
    this.archivio.dati.dispositivi = this.lista.filter((uno) => !via.has(uno.id));
    this._ricordaStaccati(andati);
    this.archivio.salva();
    return [...via];
  }

  /* I telefoni della casa di prova restano dentro fino a `finoA`, la nuova
   * scadenza di un codice allungato (`allunga` in `casa-di-prova.js`). Solo
   * quelli ancora nel loro tempo: uno scaduto e' gia' fuori, e rientra col
   * codice come tutti. Torna quanti ne ha toccati. */
  allungaQuelliDiProva(finoA) {
    if (!Number.isFinite(finoA)) return 0;
    const dentro = this.lista.filter((uno) => eDiProva(uno) && !this._scaduto(uno));
    for (const uno of dentro) uno.finoA = Math.max(uno.finoA, finoA);
    if (dentro.length) this.archivio.salva();
    return dentro.length;
  }

  /* Via i telefoni entrati con un invito, quando chi amministra lo toglie.
   * Torna gli identificativi, per chiudere i loro fili. */
  viaGliOspiti(invito) {
    const andati = this.lista.filter((uno) => uno.ospite?.invito === invito);
    if (!andati.length) return [];
    const via = new Set(andati.map((uno) => uno.id));
    this.archivio.dati.dispositivi = this.lista.filter((uno) => !via.has(uno.id));
    this._ricordaStaccati(andati);
    this.archivio.salva();
    return [...via];
  }

  rinomina(id, nome) {
    const dispositivo = this.lista.find((uno) => uno.id === id);
    if (!dispositivo) return false;
    const scelto = nomePulito(nome);
    if (scelto) {
      dispositivo.nome = scelto;
      /* Scelto da una persona: il modello non lo rifa' piu'. */
      dispositivo.rinominato = true;
    }
    this.archivio.salva();
    return true;
  }

  /* Via i telefoni spariti da troppo tempo. Zero giorni vuol dire mai. */
  potatura() {
    if (!this.giorniDiSilenzio) return 0;
    const limite = this.adesso() - this.giorniDiSilenzio * GIORNO;
    const andati = this.lista.filter((uno) => (uno.vistoIl || 0) < limite);
    if (!andati.length) return 0;
    this.archivio.dati.dispositivi = this.lista.filter((uno) => (uno.vistoIl || 0) >= limite);
    this._ricordaStaccati(andati);
    this.archivio.salva();
    return andati.length;
  }

  /* Il dispositivo come lo vede chi sta fuori da qui.
   *
   * `utente` c'e' dentro, e non e' un dettaglio: da questa funzione passa
   * anche `riconosci`, e quello che `riconosci` non dice il filo non lo sa.
   * Senza questo campo il ponte chiedeva «di chi e' questo telefono?» a un
   * oggetto che non ce l'aveva — e la risposta era sempre «non si sa» —
   * mentre «non si sa» vuol dire «vede tutto». Cosi' il cancello delle plance
   * riservate non si chiudeva per nessuno: il dato era giusto nell'archivio,
   * la regola era giusta, e il valore si perdeva nel passo in mezzo. Nella
   * console si vedeva «di Persona 1», perche' l'elenco legge l'archivio; sul
   * filo no. */
  _pulito({ id, nome, sistema, natoIl, vistoIl, utente, finoA, ospite }) {
    const suo = ospitePulito(ospite);
    return {
      id,
      nome,
      sistema,
      natoIl,
      vistoIl,
      utente: utentePulito(utente),
      /* L'ospite lo deve sapere il filo: i suoi limiti li fa rispettare lui
       * (`ponte.js`). */
      ...(suo && Number.isFinite(finoA) ? { ospite: suo, finoA } : {}),
    };
  }

  _forseSalva() {
    const ora = this.adesso();
    if (ora - this._visitaSalvataIl < VISITA_SUL_DISCO) return;
    this._visitaSalvataIl = ora;
    this.archivio.salva();
  }
}

export class TroppiDispositivi extends Error {}

/* Il solo orologio che si abbina da se', per ora: Zepp OS, cioe' gli Amazfit. */
export const POLSO_ZEPP = "zepp";

/** Il perche' di un telefono staccato perche' con Base i telefoni sono due. */
export const PERCHE_LIMITE_DI_BASE = "limite-telefoni-base";

/**
 * La regola dei due telefoni di Base, fatta valere adesso: con le licenze
 * accese, la casa non Premium, e il quadro gia' chiesto almeno una volta da
 * quando il ponte e' acceso (`Licenze.chiesta`), chi e' oltre i massimi si
 * stacca (`tieniIPiuRecenti`) e i suoi fili aperti si chiudono col perche'.
 * Con Premium, a licenze spente, o prima della prima domanda: niente. Torna
 * gli identificativi staccati.
 */
export function telefoniOltreBase({ licenze, dispositivi, ponte = null }) {
  if (!licenze?.attive || licenze.premium || licenze.chiesta !== true) return [];
  const via = dispositivi.tieniIPiuRecenti(dispositivi.massimi);
  for (const id of via) ponte?.scollega?.(id, PERCHE_LIMITE_DI_BASE);
  return via;
}
