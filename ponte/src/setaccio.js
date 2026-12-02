/* Il setaccio degli stati: al pannello a muro solo quello che mostra.
 *
 * Un pannello a muro mostra una trentina di entita', e la casa ne cambia
 * qualche centinaio. Fino a qui ogni `state_changed` di ogni entita' partiva
 * dal ponte, attraversava il Wi-Fi, si decifrava sul pannello — sul filo
 * principale di Android, che e' anche quello dei tocchi — passava nella
 * pagina, e li' il «cancello degli stati» (`state-event-gate.js`) lo buttava.
 * Sul pannello vero: diciotto buste al secondo, a riposo, quasi tutte per
 * entita' che nessuno guardava.
 *
 * Adesso la pagina del pannello dice al ponte cosa mostra (`AL_MURO`: le
 * entita' e i domini), e il ponte, **su quel filo**, fa passare subito solo
 * quelle. Le altre non si buttano: per ogni entita' si tiene l'ultimo evento
 * — uno solo, il piu' nuovo — e si lascia andare
 *
 *  - appena l'entita' entra fra quelle mostrate (si cambia pagina, si apre una
 *    finestra: la pagina lo ridice, e quello che era rimasto qui parte
 *    subito);
 *  - appena il pannello la comanda (un `call_service` che la nomina);
 *  - comunque, dopo `ogni` millisecondi che la si tiene: e' la rete di
 *    sicurezza per chi nella pagina legge uno stato senza averlo detto. Al piu'
 *    cinque minuti indietro, e un'entita' che cambia ogni secondo arriva una
 *    volta ogni cinque minuti invece di trecento. Ognuna parte quando tocca a
 *    lei, non tutte insieme: al banco, «tutto insieme una volta al minuto»
 *    erano cinquecento messaggi in un colpo, cioe' su un pannello lento un
 *    blocco di mezzo secondo al minuto — proprio quello che si voleva togliere;
 *  - quando la pagina dice «tutto» (si esce dal pannello, si torna alla
 *    plancia intera), quando la dichiarazione scade senza essere ridetta, e
 *    quando il setaccio si chiude.
 *
 * Quello che si lascia andare e' sempre l'ultimo evento visto: piu' nuovo di
 * qualunque cosa la pagina abbia gia' avuto per quell'entita'. Niente torna
 * indietro.
 *
 * **Cosa si setaccia, e cosa no.** Solo le sottoscrizioni a `state_changed`
 * che erano vive su questo filo quando la pagina ha parlato — il guscio e il
 * broker della pagina, o quella sola in comune dell'app. Una sottoscrizione
 * nata dopo (la pagina che si ricarica, un'altra presa) riceve tutto finche'
 * la pagina non lo ridice; una disdetta esce dal setaccio, e quello che si
 * teneva per lei si butta, perche' non c'e' piu' nessuno a cui darlo. Gli
 * altri messaggi — le risposte, gli altri eventi — non si guardano nemmeno.
 *
 * **Quando non si sa, passa tutto.** Senza una dichiarazione, con una
 * dichiarazione scaduta, con un messaggio che non si sa leggere: si gira
 * com'e', come prima.
 *
 * **Come si legge un evento.** Il ponte gli eventi non li apre: qui si guarda
 * la testa (tipo ed entita') e la coda (il numero), che Home Assistant scrive
 * sempre nello stesso posto — `{"type":"event","event":{"event_type":
 * "state_changed","data":{"entity_id":"…"` e in fondo `,"id":12}`. Se la
 * forma e' un'altra si legge il JSON intero; se non si legge nemmeno cosi',
 * passa.
 */

/* La domanda della pagina. */
export const AL_MURO = "ponte/stati/al-muro";

/* Quanto vale una dichiarazione se la pagina non dice altro: la pagina la
 * ridice prima che scada, e se smette (ferma, chiusa, rotta) dopo cinque
 * minuti si torna a passare tutto. */
export const DURATA_DI_SERIE = 5 * 60_000;
const DURATA_MINIMA = 30_000;
const DURATA_MASSIMA = 30 * 60_000;

/* Quanto si tiene, al massimo, uno stato che il pannello non mostra; e ogni
 * quanto si guarda se ce n'e' qualcuno che ha aspettato abbastanza. */
export const OGNI_DI_SERIE = 5 * 60_000;
const GUARDA_OGNI = 1_000;

/* Quanto passa subito un'entita' appena comandata dal pannello. */
export const COMANDATA_PER = 30_000;

/* Quanto e' grande una dichiarazione, al massimo: piu' di cosi' non e' un
 * pannello, e si passa tutto. */
const ENTITA_MASSIME = 5000;
const DOMINI_MASSIMI = 100;

const TESTA = 400;
const DELLA_TESTA =
  /"event_type"\s*:\s*"state_changed"\s*,\s*"data"\s*:\s*\{\s*"entity_id"\s*:\s*"([^"\\]+)"/;
const NUMERO_IN_FONDO = /,\s*"id"\s*:\s*(\d+)\s*\}\s*$/;
const NUMERO_IN_TESTA = /^\{\s*"id"\s*:\s*(\d+)\s*,/;

/* Di quale sottoscrizione e di quale entita' e' un evento di stato, o `null`
 * se non lo e' (o non si sa dire). */
export function diChiE(testo) {
  if (typeof testo !== "string" || testo.charCodeAt(0) !== 123 /* { */) return null;
  const testa = testo.slice(0, TESTA);
  if (!testa.includes('"state_changed"') || !testa.includes('"event"')) return null;
  const entita = DELLA_TESTA.exec(testa)?.[1];
  const numero = (NUMERO_IN_TESTA.exec(testa) || NUMERO_IN_FONDO.exec(testo.slice(-40)))?.[1];
  if (
    entita &&
    numero &&
    /^\{\s*("type"\s*:\s*"event"|"id"\s*:\s*\d+\s*,\s*"type"\s*:\s*"event")/.test(testa)
  )
    return { sottoscrizione: Number(numero), entita };
  let detto;
  try {
    detto = JSON.parse(testo);
  } catch (_errore) {
    return null;
  }
  if (detto?.type !== "event" || detto.event?.event_type !== "state_changed") return null;
  const id = detto.event?.data?.entity_id;
  if (!Number.isInteger(detto.id) || typeof id !== "string" || !id) return null;
  return { sottoscrizione: detto.id, entita: id };
}

function leggi(testo) {
  try {
    const detto = JSON.parse(testo);
    return detto && typeof detto === "object" && !Array.isArray(detto) ? detto : null;
  } catch (_errore) {
    return null;
  }
}

/* Le entita' di un comando: nel `target` o nei dati del servizio, come le
 * manda la plancia. */
function entitaDelComando(detto) {
  const ids = [];
  for (const dove of [detto?.target, detto?.service_data]) {
    const id = dove?.entity_id;
    for (const una of Array.isArray(id) ? id : [id]) {
      if (typeof una === "string" && una && una !== "all") ids.push(una);
    }
  }
  return ids;
}

/* Un elenco di nomi buoni, o `null` se non lo e'. */
function nomi(elenco, massimo) {
  if (elenco === undefined || elenco === null) return [];
  if (!Array.isArray(elenco) || elenco.length > massimo) return null;
  const buoni = [];
  for (const uno of elenco) {
    if (typeof uno !== "string" || !uno || uno.length > 255) return null;
    buoni.push(uno);
  }
  return buoni;
}

export class Setaccio {
  /* `manda(testi)`: chi gira al telefono quello che si lascia andare, nello
   * stesso ordine. `orologio` e `adesso` sono finti nelle prove. */
  constructor({
    manda,
    ogni = OGNI_DI_SERIE,
    adesso = () => Date.now(),
    orologio = { setTimeout, clearTimeout, setInterval, clearInterval },
  } = {}) {
    this.manda = manda;
    this.ogni = ogni;
    this.adesso = adesso;
    this.orologio = orologio;
    /* Le sottoscrizioni a `state_changed` vive su questo filo. */
    this.sottoscrizioni = new Set();
    /* Quelle setacciate: le vive quando la pagina ha parlato l'ultima volta. */
    this.setacciate = new Set();
    this.entita = new Set();
    this.domini = new Set();
    this.comandate = new Map();
    /* sottoscrizione → (entita' → l'ultimo evento tenuto) */
    this.tenuti = new Map();
    this.attivo = false;
    this.scade = 0;
    this._scadenza = null;
    this._giro = null;
    this.conti = { passati: 0, tenuti: 0, lasciati: 0, sostituiti: 0, dichiarazioni: 0 };
  }

  /* Quello che il telefono manda a Home Assistant, guardato di sfuggita: le
   * sottoscrizioni agli stati che nascono e muoiono, e i comandi. */
  dalTelefono(testo) {
    if (typeof testo !== "string") return;
    const sottoscrive = testo.includes("subscribe_events");
    const comanda = this.attivo && testo.includes('"call_service"');
    if (!sottoscrive && !comanda) return;
    const detto = leggi(testo);
    if (!detto) return;
    if (detto.type === "subscribe_events") {
      if (detto.event_type === "state_changed" && Number.isInteger(detto.id))
        this.sottoscrizioni.add(detto.id);
      return;
    }
    if (detto.type === "unsubscribe_events") {
      const quale = detto.subscription;
      this.sottoscrizioni.delete(quale);
      this.setacciate.delete(quale);
      this.tenuti.delete(quale);
      return;
    }
    if (comanda && detto.type === "call_service") {
      const fino = this.adesso() + COMANDATA_PER;
      const ids = entitaDelComando(detto);
      for (const id of ids) this.comandate.set(id, fino);
      if (ids.length) this._lascia((entita) => ids.includes(entita));
    }
  }

  /* La pagina dice cosa mostra. Torna la risposta, o solleva se la domanda
   * non e' fatta bene (e allora non cambia niente). */
  dichiara(detto = {}) {
    this.conti.dichiarazioni += 1;
    if (detto.tutto === true) {
      this.spegni();
      return { al_muro: false };
    }
    const entita = nomi(detto.entita, ENTITA_MASSIME);
    const domini = nomi(detto.domini, DOMINI_MASSIMI);
    if (!entita || !domini) throw new Error("dichiarazione storta");
    const dura = Math.min(
      DURATA_MASSIMA,
      Math.max(DURATA_MINIMA, Number(detto.dura) || DURATA_DI_SERIE),
    );
    this.entita = new Set(entita);
    this.domini = new Set(domini);
    this.setacciate = new Set(this.sottoscrizioni);
    for (const quale of [...this.tenuti.keys()]) {
      if (!this.setacciate.has(quale)) this._lasciaTutti(quale);
    }
    this.attivo = true;
    /* Quello che si teneva per le entita' che adesso si mostrano parte
     * adesso: la finestra appena aperta ha bisogno del suo stato. */
    this._lascia((id) => this._passa(id));
    this.scade = this.adesso() + dura;
    if (this._scadenza) this.orologio.clearTimeout(this._scadenza);
    this._scadenza = this.orologio.setTimeout(() => this.spegni(), dura);
    this._scadenza?.unref?.();
    if (!this._giro && this.ogni > 0) {
      this._giro = this.orologio.setInterval(
        () => this._lasciaIVecchi(),
        Math.min(GUARDA_OGNI, this.ogni),
      );
      this._giro?.unref?.();
    }
    return {
      al_muro: true,
      entita: this.entita.size,
      domini: this.domini.size,
      sottoscrizioni: this.setacciate.size,
      dura,
      ogni: this.ogni,
    };
  }

  /* Quello che Home Assistant manda al telefono: `true` se si tiene qui (e
   * allora chi chiama non lo manda), `false` se passa. */
  alTelefono(testo) {
    if (!this.attivo || !this.setacciate.size) return false;
    const chi = diChiE(testo);
    if (!chi || !this.setacciate.has(chi.sottoscrizione) || this._passa(chi.entita)) {
      if (chi) this.conti.passati += 1;
      return false;
    }
    let suoi = this.tenuti.get(chi.sottoscrizione);
    if (!suoi) this.tenuti.set(chi.sottoscrizione, (suoi = new Map()));
    /* L'evento nuovo prende il posto di quello vecchio, ma il posto in fila
     * resta quello di quando si e' cominciato a tenerla: cosi' un'entita' che
     * cambia di continuo parte comunque dopo `ogni`, e non viene scavalcata
     * per sempre. `Map.set` su una chiave che c'e' gia' non la sposta. */
    const gia = suoi.get(chi.entita);
    if (gia) this.conti.sostituiti += 1;
    suoi.set(chi.entita, { testo, dal: gia ? gia.dal : this.adesso() });
    this.conti.tenuti += 1;
    return true;
  }

  /* Quelle che aspettano da `ogni`: sono in testa alla fila, e ci si ferma
   * alla prima piu' giovane. */
  _lasciaIVecchi() {
    const prima = this.adesso() - this.ogni;
    const via = [];
    for (const suoi of this.tenuti.values()) {
      for (const [entita, tenuto] of suoi) {
        if (tenuto.dal > prima) break;
        suoi.delete(entita);
        via.push(tenuto.testo);
      }
    }
    this._manda(via);
  }

  _passa(entita) {
    if (this.entita.has(entita)) return true;
    const punto = entita.indexOf(".");
    if (punto > 0 && this.domini.has(entita.slice(0, punto))) return true;
    const fino = this.comandate.get(entita);
    if (fino === undefined) return false;
    if (fino >= this.adesso()) return true;
    this.comandate.delete(entita);
    return false;
  }

  _lascia(quali) {
    const via = [];
    for (const suoi of this.tenuti.values()) {
      for (const [entita, tenuto] of suoi) {
        if (!quali(entita)) continue;
        suoi.delete(entita);
        via.push(tenuto.testo);
      }
    }
    this._manda(via);
  }

  _lasciaTutti(quale) {
    const suoi = this.tenuti.get(quale);
    this.tenuti.delete(quale);
    if (suoi) this._manda([...suoi.values()].map((tenuto) => tenuto.testo));
  }

  _manda(via) {
    if (!via.length) return;
    this.conti.lasciati += via.length;
    this.manda?.(via);
  }

  /* Si torna a passare tutto, e quello che si teneva parte adesso. */
  spegni() {
    this.attivo = false;
    this.scade = 0;
    if (this._scadenza) this.orologio.clearTimeout(this._scadenza);
    if (this._giro) this.orologio.clearInterval(this._giro);
    this._scadenza = null;
    this._giro = null;
    this.comandate.clear();
    this.setacciate = new Set();
    const via = [];
    for (const suoi of this.tenuti.values()) {
      for (const tenuto of suoi.values()) via.push(tenuto.testo);
    }
    this.tenuti.clear();
    this._manda(via);
  }

  /* Il filo si chiude: niente da mandare a nessuno. */
  chiudi() {
    this.tenuti.clear();
    this.spegni();
  }

  /* Per l'analisi: cosa sta facendo, in numeri. */
  stato() {
    let tenuti = 0;
    for (const suoi of this.tenuti.values()) tenuti += suoi.size;
    return {
      attivo: this.attivo,
      entita: this.entita.size,
      domini: this.domini.size,
      sottoscrizioni: this.setacciate.size,
      tenutiAdesso: tenuti,
      ...this.conti,
    };
  }
}
