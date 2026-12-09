/* Il ponte: quello che succede quando un telefono si collega.
 *
 * L'idea sta tutta in una riga: **al telefono il ponte si presenta come Home
 * Assistant**. Stessa stretta di mano — `auth_required`, `auth`, `auth_ok` —
 * stessi messaggi, stessi numeri di richiesta. Il telefono non sa di parlare
 * con un ponte, e quindi qualunque codice che sa parlare con Home Assistant
 * funziona di qui senza cambiare una virgola.
 *
 * L'unica differenza sta nel segno: dove Home Assistant vuole un suo segno,
 * qui ci va quello del ponte, che il telefono ha ricevuto abbinandosi. Il
 * ponte lo riconosce, apre *lui* il filo con Home Assistant col segno del
 * Supervisor, e da quel momento passa i messaggi da una parte all'altra senza
 * guardarci dentro.
 *
 * Cosa vuol dire questo per la sicurezza, detto chiaro: il filo verso Home
 * Assistant e' aperto col segno del Supervisor, che la' e' un amministratore.
 * Per questo quello che il telefono manda passa dalla dogana (`dogana.js`):
 * chi amministra la casa passa con quasi tutto, chi non la amministra con
 * quello che serve a guardarla e usarla, e le credenziali e il Supervisor non
 * passano per nessuno. E per questo un codice di abbinamento nasce solo dietro
 * l'autenticazione di Home Assistant, dura cinque minuti, si usa una volta, e
 * ogni telefono si stacca da solo dalla console.
 */

import { CasaIrraggiungibile } from "./casa.js";
import { Chiacchieroni } from "./chiacchieroni.js";
import { TUTTE_CHIUSE, eUnaCommissione, no } from "./commissioni.js";
import { passaLaDogana, senzaIGettoniDelleTelecamere } from "./dogana.js";
import { NOME } from "./marchio.js";
import { AL_MURO, OGNI_DI_SERIE, Setaccio } from "./setaccio.js";

/* Il telefono riabbinato che stacca quello che era prima: vedi
 * `sostituisci` in `dispositivi.js`. */
export const SOSTITUISCI = "ponte/telefono/sostituisci";

/* Il telefono che dice chi e': marca, modello, versioni e di chi e' (vedi
 * `presentati` in `dispositivi.js`). Solo per se stesso. */
export const CHI_SONO = "ponte/telefono/chi-sono";

/* Il pannello a muro che chiede qualcosa di se' alla casa: riavviarsi, lo
 * Zigbee (vedi `dalPannello` in `pannelli.js`). Solo per se stesso. */
export const PANNELLO = "ponte/pannello";

/* Quanti messaggi al secondo puo' mandare un telefono.
 *
 * Una plancia che si apre ne manda una raffica — le sottoscrizioni, i
 * registri, lo storico — e poi quasi niente. Il limite serve contro un
 * telefono impazzito o un cliente scritto male, non contro l'uso normale:
 * qualunque cosa sotto questa soglia passa senza accorgersene. */
const MESSAGGI_AL_SECONDO = 50;
/* La raffica e' larga per la plancia vera: aprendola a freddo il telefono
 * chiede al ponte trecento file in pochi secondi — i moduli, i caratteri, i
 * ritratti — e sono tutti messaggi su questo filo. Dopo la prima volta li
 * tiene sul disco e non li chiede piu'. */
const RAFFICA = 600;

/* Ogni quanto il ponte controlla che il telefono ci sia ancora.
 *
 * Un telefono che esce dal Wi-Fi non chiude niente: il socket resta li',
 * apparentemente aperto, finche' qualcuno non prova a scriverci. Senza questo
 * giro il ponte terrebbe in piedi un filo con Home Assistant per ogni telefono
 * che se n'e' andato.
 *
 * Dal centralino vale lo stesso, con una differenza: li' il colpetto non
 * arriva al telefono (`canale.js`) e nessun pong torna indietro, quindi il
 * segno di vita sono soltanto i messaggi veri — e l'app ne manda almeno uno
 * ogni mezzo minuto, il suo `ping`. Un telefono morto dietro il centralino
 * esce dopo lo stesso minuto e mezzo di uno morto in casa, invece di restare
 * «collegato adesso» nella console finche' non se ne accorge il centralino. */
const BATTITO = 30_000;
const SILENZIO_MASSIMO = 90_000;

/* Quanto si aspetta che un telefono si presenti. Un telefono vero lo fa nel
 * primo mezzo secondo; chi apre il filo e poi tace sta solo occupando un
 * posto. */
export const ATTESA_DEL_SEGNO = 15_000;

/* ─── Il mucchio: perche' esiste ──────────────────────────────────────────
 *
 * Un evento di Home Assistant, verso il telefono, era un messaggio. Dentro
 * casa non costa niente — e' un socket sulla rete locale — ma **da fuori** si
 * passa dal centralino. Quando il centralino stava su Cloudflare ogni
 * messaggio era una richiesta contata: il piano gratuito ne dava centomila al
 * giorno, e una casa vera ne manda cinque al secondo. Facevano quarantamila
 * all'ora: due ore e mezza di plancia aperta e il centralino si spegneva per
 * tutti fino a mezzanotte.
 *
 * Il rimedio non e' mandare meno cose: e' **mandarle insieme**. Gli eventi si
 * raccolgono per una finestra breve e partono in un messaggio solo. Cinque al
 * secondo diventano uno al secondo, e la casa a schermo e' la stessa: nessuno
 * legge cinque cambiamenti al secondo, e la plancia li disegna quando li
 * riceve.
 *
 * Cosa **non** si raggruppa: le risposte. Chi accende una luce aspetta, e un
 * secondo di attesa su un tocco si sente. Va nel mucchio solo quello che
 * arriva da se'.
 *
 * E si raggruppa **solo** passando dal centralino: in casa la finestra
 * sarebbe un ritardo pagato per risparmiare niente. */
const FINESTRA_DEL_MUCCHIO = 1000;
/* Piu' di cosi' non si aspetta: una raffica — la casa che si riavvia, cento
 * entita' che cambiano insieme — parte subito invece di gonfiare un messaggio
 * che poi va spezzato in pezzi da mezzo megabyte. */
const MUCCHIO_MASSIMO = 60;
/* E un mucchio fatto dal setaccio non passa questi caratteri: uno stato con
 * le previsioni di una settimana dentro e' gia' un mucchio da solo. */
const MUCCHIO_IN_BYTE = 256 * 1024;
/* Il segno del mucchio. Non e' JSON apposta: un JSON non contiene mai un
 * ritorno a capo vero — dentro una stringa e' `\n`, due caratteri — quindi
 * spezzare su quello e' esatto, e non costa ne' una lettura ne' una
 * riscrittura dei messaggi che stanno dentro. Un messaggio di Home Assistant
 * comincia per `{`, quindi questo segno non si confonde con niente. */
export const SEGNO_DEL_MUCCHIO = "mucchio\n";

/* E' un evento, cioe' roba che arriva da se' e che si puo' far aspettare?
 *
 * Si guarda in testa e non si apre il resto: un `get_states` da un megabyte
 * letto per sapere che tipo e' costa piu' di quanto valga. Sbagliare non rompe
 * niente — il telefono spacchetta il mucchio e tratta ogni pezzo come se
 * fosse arrivato da solo — ma sbagliare dalla parte di «non e' un evento»
 * costa una richiesta, e dall'altra parte costa un secondo di attesa a una
 * risposta. Quindi si e' prudenti: nel mucchio ci va solo chi lo dice in
 * chiaro nei primi caratteri. */
const eUnEvento = (testo) => /"type"\s*:\s*"event"/.test(testo.slice(0, 200));

export class Ponte {
  constructor({ casa, dispositivi, registro, commissioni = null, utenti = null, setaccio = {} }) {
    this.casa = casa;
    this.dispositivi = dispositivi;
    this.registro = registro;
    /* Chi amministra questa casa (`utenti.js`). Serve a una riga sola: una
     * plancia riservata a chi amministra non si apre a un telefono intestato a
     * chi non amministra. Si guarda solo quello che c'e' gia' in mano — un
     * messaggio sul filo si risponde subito, non si tiene un telefono appeso
     * mentre si chiede a Home Assistant. */
    this.utenti = utenti;
    /* Quello che il ponte fa da se' per il telefono, senza passare da Home
     * Assistant: vedi `commissioni.js`. Senza, un `ponte/…` riceve un rifiuto
     * invece di finire in Home Assistant, che non saprebbe cosa farsene. */
    this.commissioni = commissioni;
    /* Le notifiche dei telefoni (`notifiche.js`): le mette `index.js`. */
    this.notifiche = null;
    /* Gli orologi che si abbinano da se' (`il-polso.js`): il portiere
     * consegna a lui, e non al ponte, le prese degli Amazfit. Li mette
     * `index.js`; senza, un orologio resta fuori. */
    this.polso = null;
    this.collegamenti = new Set();
    /* Chi parla di piu' in questa casa. Serve a una domanda sola, e non c'e'
     * altro posto da cui rispondere: un telefono che riceve seicento eventi
     * al minuto vede il numero e non i nomi, e i nomi sono tutto il rimedio.
     * Vedi `chiacchieroni.js`. */
    this.chiacchieroni = new Chiacchieroni();
    /* Il setaccio degli stati dei pannelli a muro (`setaccio.js`): uno per
     * filo, e solo se la scheda dell'add-on non l'ha spento. Spento, la
     * domanda della pagina riceve un no e il pannello riceve tutto, come
     * prima. */
    this.setaccio = {
      acceso: setaccio?.acceso !== false,
      ogni: Number(setaccio?.ogni) > 0 ? Number(setaccio.ogni) : OGNI_DI_SERIE,
    };
    /* Ogni volta che l'elenco degli utenti si rinfresca, i telefoni di chi in
     * Home Assistant non c'e' piu' — o c'e' ma e' stato spento — si staccano
     * dal filo: vedi `_fuoriChiNonCE`. */
    this._smettiDiGuardare = this.utenti?.quandoCambia?.((elenco) => this._fuoriChiNonCE(elenco));
  }

  /* I fili aperti dai telefoni di un utente tolto o spento.
   *
   * Il telefono resta abbinato: se l'utente torna attivo, il telefono rientra
   * da se'. Ma finche' non c'e', non entra — e quello che era gia' dentro non
   * resta dentro. Un elenco vuoto non vuol dire «non c'e' piu' nessuno»: in
   * una casa c'e' sempre almeno chi l'ha fatta, e un elenco vuoto e' una
   * risposta strana, non una sentenza. */
  _fuoriChiNonCE(elenco) {
    if (!Array.isArray(elenco) || elenco.length === 0) return;
    const vivi = new Set(elenco.filter((uno) => uno.attivo !== false).map((uno) => uno.id));
    for (const uno of [...this.collegamenti]) {
      const utente = uno.dispositivo?.utente;
      if (!utente || vivi.has(utente)) continue;
      this.registro?.attenzione?.(
        `${uno.dispositivo.nome}: l'utente di Home Assistant a cui e' intestato non c'e' piu'`,
      );
      uno.chiudi(1008, "l'utente di questo telefono non c'e' piu'");
    }
  }

  /* Un telefono ha appena aperto una presa. */
  /* `chi` e' il telefono con cui la stretta di mano ha fatto la chiave di
   * questo filo (`portiere.js`): da li' in poi su questo filo entra solo lui. */
  /* `daCasa` e' quello che il portiere ha saputo alla stretta di mano
   * (`da-casa.js`): serve a `chiudiQuelliDaFuori`. Di serie si', come per chi
   * entrava prima che lo si dicesse. */
  accogli(presa, { da = "?", mucchio = false, chi = null, daCasa = true } = {}) {
    const collegamento = new Collegamento(this, presa, da, { mucchio, chi, daCasa });
    this.collegamenti.add(collegamento);
    collegamento.avvia();
    return collegamento;
  }

  quantiCollegati() {
    return this.collegamenti.size;
  }

  collegatiPerDispositivo() {
    const conto = new Map();
    for (const uno of this.collegamenti) {
      if (!uno.dispositivo) continue;
      conto.set(uno.dispositivo.id, (conto.get(uno.dispositivo.id) || 0) + 1);
    }
    /* E gli orologi, che non passano da qui ma sono collegati lo stesso. */
    for (const [id, quanti] of this.polso?.collegatiPerDispositivo?.() ?? []) {
      conto.set(id, (conto.get(id) || 0) + quanti);
    }
    return conto;
  }

  /* Da dove e' collegato un dispositivo adesso: un elemento per filo, con
   * l'indirizzo da cui arriva («192.168.1.100», o «centralino…» se passa da
   * fuori) e da quanti secondi. Serve all'analisi di un pannello: un comando
   * che tarda e' spesso un filo che fa il giro da internet. */
  comeECollegato(idDelDispositivo) {
    const adesso = Date.now();
    return [...this.collegamenti]
      .filter((uno) => uno.dispositivo?.id === idDelDispositivo)
      .map((uno) => ({
        da: String(uno.da || "?"),
        daCasa: uno.daCasa === true,
        vistoSecondiFa: Math.round((adesso - (uno.vistoIl || adesso)) / 1000),
        /* Quando e' entrato davvero (`auth_ok`): un pannello che si riavvia
         * e' tornato quando un suo filo entra dopo l'accensione (vedi
         * `il-riavvio-del-pannello.js`). Un filo vecchio, rimasto appeso dal
         * prima, ha un'ora di prima. */
        entratoIl: uno.entratoIl ?? null,
        /* Il setaccio degli stati di quel filo, se il pannello l'ha chiesto. */
        setaccio: uno.setaccio?.attivo ? uno.setaccio.stato() : null,
      }));
  }

  /* Butta giu' i fili di un telefono staccato dalla console. Senza questo, un
   * telefono revocato resterebbe dentro finche' non chiude lui. */
  scollega(idDelDispositivo, perche = "") {
    let quanti = 0;
    for (const uno of [...this.collegamenti]) {
      if (uno.dispositivo?.id !== idDelDispositivo) continue;
      /* Col perche', quando c'e' (`limite-telefoni-base`): il telefono
       * ribussa, e il portiere glielo dice cifrato (`auth_invalid`). */
      uno.chiudi(1008, perche || "questo dispositivo e' stato staccato");
      quanti += 1;
    }
    return quanti + (this.polso?.scollega?.(idDelDispositivo, perche) ?? 0);
  }

  /* Butta giu' i fili arrivati da fuori casa: la casa e' appena tornata
   * gdahome Base (un gettone scaduto, un abbonamento finito), e chi era
   * entrato da fuori con Premium non resta dentro fino a quando chiude lui.
   * Col numero e la parola del centralino (`4402 premium-richiesto`), che
   * l'app sa leggere. */
  chiudiQuelliDaFuori(codice = 4402, motivo = "premium-richiesto") {
    let quanti = 0;
    for (const uno of [...this.collegamenti]) {
      if (uno.daCasa) continue;
      uno.chiudi(codice, motivo);
      quanti += 1;
    }
    return quanti + (this.polso?.chiudiQuelliDaFuori?.(codice, motivo) ?? 0);
  }

  chiudiTutto() {
    for (const uno of [...this.collegamenti]) uno.chiudi(1001, "il ponte si sta spegnendo");
    this.polso?.chiudiTutto?.();
  }
}

function leggi(testo) {
  try {
    const detto = JSON.parse(testo);
    return detto && typeof detto === "object" ? detto : null;
  } catch (_errore) {
    return null;
  }
}

class Collegamento {
  constructor(ponte, presa, da, { mucchio = false, chi = null, daCasa = true } = {}) {
    this.ponte = ponte;
    this.presa = presa;
    this.da = da;
    this.daCasa = daCasa !== false;
    this.chi = typeof chi === "string" && chi ? chi : null;
    this.dispositivo = null;
    this.filo = null;
    this.chiuso = false;
    this.gettoni = RAFFICA;
    this.ultimoGettone = Date.now();
    this.vistoIl = Date.now();
    /* Quando il telefono e' entrato davvero (`auth_ok`): serve alla riga
     * d'uscita, che dice quanto e' rimasto. */
    this.entratoIl = null;
    this.battito = null;
    this._presentati = null;
    /* Se chi sta dall'altra parte amministra la casa, deciso alla stretta di
     * mano: vedi `_amministra`. */
    this._amministraAllaStretta = false;
    /* Se un `auth` sta gia' aspettando la casa: vedi `_dalTelefono`. */
    this._autenticando = false;
    /* Gli eventi si raggruppano solo se tutte e due le cose sono vere: il
     * telefono sa spacchettare un mucchio (l'ha detto nella stretta di mano)
     * e questo filo passa dal centralino, dove ogni messaggio e' una
     * richiesta contata. In casa non c'e' niente da risparmiare, e un ritardo
     * pagato per niente e' solo un ritardo. */
    this.faIlMucchio = mucchio === true && String(da).startsWith("centralino");
    /* Se dall'altra parte un mucchio lo si sa aprire: serve al setaccio, che
     * quello che ha tenuto lo lascia andare tutto insieme. */
    this.saIlMucchio = mucchio === true;
    this._mucchio = [];
    this._svuota = null;
    /* Il setaccio degli stati: guarda nascere le sottoscrizioni fin da
     * subito, e setaccia solo quando la pagina del pannello lo chiede. */
    this.setaccio = ponte.setaccio?.acceso
      ? new Setaccio({ manda: (testi) => this._lasciaAndare(testi), ogni: ponte.setaccio.ogni })
      : null;
  }

  avvia() {
    this.presa.onMessaggio = (testo) => this._dalTelefono(testo);
    this.presa.onChiusa = (motivo = "") => this._finito(motivo);
    /* Un telefono che riceve e non chiede — l'app ferma sulla home — non manda
     * niente per minuti, ed e' vivo lo stesso. Il pong e' il suo modo di dire
     * che c'e'. In casa: dal centralino il pong non c'e', e lo dicono i suoi
     * `ping` (vedi `BATTITO`). */
    this.presa.onPong = () => {
      this.vistoIl = Date.now();
    };
    /* Come Home Assistant: la prima parola la dice il server. */
    this.presa.manda(JSON.stringify({ type: "auth_required", ha_version: NOME }));
    this.battito = setInterval(() => this._controlla(), BATTITO);
    this._presentati = setTimeout(() => {
      if (!this.dispositivo) this.chiudi(1008, "troppo tempo senza presentarsi");
    }, ATTESA_DEL_SEGNO);
    this._presentati.unref?.();
  }

  /* Se chi sta su questo filo amministra la casa.
   *
   * Un telefono senza nessun utente addosso e' stato abbinato prima che i
   * telefoni si intestassero a qualcuno. Fino a qui passava per uno che
   * amministra («allora il codice lo fabbricava solo chi amministra»), ma
   * quel si' non e' legato a nessuna persona di adesso: un utente tolto o
   * spento in Home Assistant non lo spegneva. Dall'audit di sicurezza: non
   * amministra. Usa la casa come chi non amministra; per amministrare si
   * riabbina con un codice fatto da chi amministra, e il telefono si intesta
   * a lui. Per gli altri si guarda la risposta fresca di `utenti.js`, se
   * c'e', e se no quella avuta alla stretta di mano. «Non si sa» non e' un
   * si'. */
  _amministra() {
    const utente = this.dispositivo?.utente || "";
    if (!this.dispositivo || !utente) return false;
    /* Un ospite non amministra mai, qualunque utente abbia addosso
     * (`ospiti.js`). */
    if (this.dispositivo.ospite) return false;
    const subito = this.ponte.utenti?.amministratoreSubito?.(utente);
    if (subito === true || subito === false) return subito;
    return this._amministraAllaStretta === true;
  }

  /* Un ospite a cui l'invito non apre le telecamere. */
  _ospiteSenzaTelecamere() {
    const ospite = this.dispositivo?.ospite;
    return Boolean(ospite) && ospite.permessi?.telecamere !== true;
  }

  _controlla() {
    if (this.chiuso) return;
    if (Date.now() - this.vistoIl > SILENZIO_MASSIMO) {
      this.chiudi(1001, "nessun segno di vita");
      return;
    }
    this.presa.ping();
  }

  _dalTelefono(testo) {
    if (this.chiuso) return;
    this.vistoIl = Date.now();
    if (!this._cePosto()) {
      this.chiudi(1008, "troppi messaggi");
      return;
    }

    /* Dopo la stretta il ponte non guarda piu' dentro: quello che arriva e'
     * roba fra il telefono e Home Assistant, e leggerla sarebbe soltanto un
     * modo per sbagliarla. Con un'eccezione: i messaggi `ponte/…`, che sono
     * per il ponte e in Home Assistant non devono arrivare. Si riconoscono
     * senza aprire il JSON, e si aprono solo quelli. */
    if (this.dispositivo) {
      if (eUnaCommissione(testo)) {
        const detto = leggi(testo);
        if (detto && this._eUnaCommissione(detto)) {
          this._commissione(detto);
          return;
        }
      }
      /* Tutto il resto va a Home Assistant, passando dalla dogana. */
      const amministra = this._amministra();
      /* Le telecamere delle plance riservate a un altro (`commissioni.js`):
       * si chiedono solo se il messaggio parla di telecamere, e solo per chi
       * non amministra. */
      const telecamereChiuse =
        !amministra && (testo.includes("camera") || testo.includes("image"))
          ? (this.ponte.commissioni?.telecamereChiuse?.(
              this.dispositivo.utente || "",
              this.ponte.utenti?.amministratoreSubito?.(this.dispositivo.utente || "") ?? null,
            ) ?? null)
          : null;
      /* `firmaIlPonte`: le vie delle telecamere dal telefono non si fanno
       * firmare da Home Assistant (il perche' sta in `dogana.js`). */
      const { passa, rifiuti, risposte } = passaLaDogana(testo, {
        amministra,
        telecamereChiuse,
        firmaIlPonte: true,
        /* Senza un utente addosso, nessuna telecamera (`dogana.js`); e
         * nessuna all'ospite che l'invito non lascia guardare. */
        senzaTelecamere: !this.dispositivo.utente || this._ospiteSenzaTelecamere(),
        /* L'antifurto e le serrature dell'ospite (`dogana.js`). */
        ospite: this.dispositivo.ospite || null,
      });
      for (const no of rifiuti) this.presa.manda(JSON.stringify(no));
      for (const detta of risposte) this.presa.manda(JSON.stringify(detta));
      for (const uno of passa) {
        this.setaccio?.dalTelefono(uno);
        if (!this.filo?.manda(uno)) {
          this.chiudi(1011, "il filo con la casa e' caduto");
          return;
        }
      }
      return;
    }

    let detto;
    try {
      detto = JSON.parse(testo);
    } catch (_errore) {
      this._rifiuta("non ho capito");
      return;
    }
    if (detto?.type !== "auth") {
      this._rifiuta("prima bisogna autenticarsi");
      return;
    }
    /* Un'autenticazione alla volta. Mentre la prima aspetta Home Assistant,
     * un secondo `auth` apriva un secondo filo verso la casa, e il primo
     * restava aperto senza nessuno: cento `auth` di fila, cento fili. Quelli
     * che arrivano nel frattempo si lasciano cadere, come si lasciano cadere
     * dopo (`passaLaDogana`). */
    if (this._autenticando) return;
    this._autenticando = true;
    this._autentica(String(detto.access_token || "")).finally(() => {
      this._autenticando = false;
    });
  }

  /* Le commissioni le riconosce chi le fa; un ponte senza commissioni
   * riconosce solo i `ponte/…`, per dire di no invece di girarli a Home
   * Assistant, che non saprebbe cosa farsene. */
  _eUnaCommissione(detto) {
    /* La disdetta dell'ascolto del citofono: e' del ponte, non di Home
     * Assistant, che quel numero non l'ha mai visto. */
    if (this.ponte.citofono?.eLaSuaDisdetta?.(this, detto)) return true;
    const commissioni = this.ponte.commissioni;
    if (commissioni) return commissioni.riconosce(detto);
    return typeof detto.type === "string" && detto.type.startsWith("ponte/");
  }

  _commissione(detto) {
    /* Il telefono riabbinato che dice chi era prima (`dispositivi.js`,
     * `sostituisci`): col vecchio segno, che ha solo lui, il vecchio si
     * stacca e i suoi fili si chiudono. Solo per se stesso: il nuovo e' il
     * telefono di questo filo, nessun altro. */
    if (detto.type === SOSTITUISCI) {
      const dispositivi = this.ponte.dispositivi;
      const vecchio = String(detto.vecchio ?? "");
      /* Di chi era il vecchio, finche' c'e': staccato non lo si sa piu'. */
      const diChiEra = dispositivi?.utenteDi?.(vecchio) || "";
      const staccato =
        dispositivi?.sostituisci?.({
          nuovo: this.dispositivo?.id,
          vecchio: detto.vecchio,
          segno: detto.segno,
        }) === true;
      if (staccato) {
        this.ponte.scollega(vecchio);
        /* Se il nuovo ha preso la persona del vecchio, il filo lo sa da
         * subito: la Salute la manda solo un telefono intestato. */
        const utente = dispositivi?.utenteDi?.(this.dispositivo?.id) || "";
        if (utente && this.dispositivo && !this.dispositivo.utente) {
          this.dispositivo = { ...this.dispositivo, utente };
        }
        /* E la serie della Salute passa al nuovo, senza buchi
         * (`il-corpo-dal-telefono.js`, «Dopo un riabbinamento»). */
        this.ponte.ilCorpo
          ?.passaIlTelefono?.(vecchio, this.dispositivo?.id, { utente: diChiEra })
          ?.catch?.(() => {});
      }
      this.presa.manda(
        JSON.stringify({
          id: detto.id ?? null,
          type: "result",
          success: true,
          result: { staccato },
        }),
      );
      return;
    }
    /* Il telefono che dice che telefono e', e di chi: vale per il telefono di
     * questo filo e nessun altro, l'identificativo lo mette il ponte. */
    if (detto.type === CHI_SONO) {
      const cambiato =
        this.dispositivo?.id && this.ponte.dispositivi?.presentati
          ? this.ponte.dispositivi.presentati(this.dispositivo.id, detto) === true
          : false;
      this.presa.manda(
        JSON.stringify({
          id: detto.id ?? null,
          type: "result",
          success: true,
          result: { cambiato },
        }),
      );
      return;
    }
    /* La pagina del pannello a muro che dice cosa mostra (`setaccio.js`):
     * vale per questo filo e nessun altro. */
    if (detto.type === AL_MURO) {
      let detta;
      if (!this.setaccio) {
        detta = no(
          detto.id ?? null,
          "setaccio_spento",
          "il setaccio degli stati e' spento nelle opzioni dell'add-on",
        );
      } else {
        try {
          detta = {
            id: detto.id ?? null,
            type: "result",
            success: true,
            result: this.setaccio.dichiara(detto),
          };
        } catch (errore) {
          detta = no(detto.id ?? null, "setaccio_storto", errore?.message || "non va");
        }
      }
      this.presa.manda(JSON.stringify(detta));
      return;
    }
    /* Il pannello a muro che chiede qualcosa di se' alla casa (`pannelli.js`,
     * `dalPannello`): riavviarsi, lo Zigbee. Vale solo per il pannello di
     * questo filo: lo dice il segno, e la casa guarda che sia un pannello. */
    if (detto.type === PANNELLO) {
      const fai = this.ponte.alPannello;
      if (typeof fai !== "function" || !this.dispositivo?.id) {
        this.presa.manda(
          JSON.stringify(no(detto.id ?? null, "ponte_pannello", "non e' un pannello")),
        );
        return;
      }
      Promise.resolve()
        .then(() => fai(this.dispositivo.id, detto))
        .then(
          (result) => ({ id: detto.id ?? null, type: "result", success: true, result }),
          (e) => no(detto.id ?? null, "ponte_pannello", e?.message || "non ha funzionato"),
        )
        .then((detta) => {
          if (!this.chiuso) this.presa.manda(JSON.stringify(detta));
        });
      return;
    }
    /* Il citofono fra i pannelli (`il-citofono.js`): chi si mette in ascolto
     * resta in ascolto su questo filo, e le chiamate gli arrivano qui sopra.
     * Per questo passa di qui e non dalle commissioni: serve il filo. */
    const citofono = this.ponte.citofono;
    if (citofono?.riconosce?.(detto.type) || citofono?.eLaSuaDisdetta?.(this, detto)) {
      const detta = citofono.rispondi(detto, {
        filo: this,
        dispositivo: this.dispositivo,
        manda: (messaggio) => {
          if (!this.chiuso) this.presa.manda(JSON.stringify(messaggio));
        },
      });
      if (!this.chiuso) this.presa.manda(JSON.stringify(detta));
      return;
    }
    /* Backup e trasloco (`valigia.js`): solo chi amministra. */
    const valigia = this.ponte.valigia;
    if (valigia?.riconosce?.(detto.type)) {
      valigia
        .rispondi(detto, { amministra: this._amministra() })
        .catch(() => no(detto.id ?? null, "ponte_valigia", "non ha funzionato"))
        .then((detta) => {
          if (!this.chiuso) this.presa.manda(JSON.stringify(detta));
        });
      return;
    }
    /* Persone e permessi (`le-persone.js`): chi amministra lo dice questo
     * filo, e per staccare un telefono serve sapere qual e' il proprio. */
    const persone = this.ponte.persone;
    if (persone?.riconosce?.(detto.type)) {
      persone
        .rispondi(detto, { dispositivo: this.dispositivo, amministra: this._amministra() })
        .catch(() => no(detto.id ?? null, "ponte_persone", "non ha funzionato"))
        .then((detta) => {
          if (!this.chiuso) this.presa.manda(JSON.stringify(detta));
        });
      return;
    }
    /* Le notifiche di questo telefono (`notifiche.js`): le sue impostazioni,
     * il suo gettone, i tasti sotto le sue notifiche. Chi chiede e' il
     * telefono di questo filo, e nessun altro: il segno l'ha gia' detto. */
    const notifiche = this.ponte.notifiche;
    if (notifiche?.riconosce?.(detto.type)) {
      notifiche
        .rispondi(detto, { dispositivo: this.dispositivo, amministra: this._amministra() })
        .catch(() => no(detto.id ?? null, "ponte_notifiche", "non ha funzionato"))
        .then((detta) => {
          if (!this.chiuso) this.presa.manda(JSON.stringify(detta));
        });
      return;
    }
    /* La Salute di questo telefono (`il-corpo-dal-telefono.js`): solo da qui,
     * dal filo di un telefono, mai dalla plancia. Chi manda e' il telefono di
     * questo filo, intestato a un utente: lo dice il segno, non il messaggio. */
    const ilCorpo = this.ponte.ilCorpo;
    if (ilCorpo?.riconosce?.(detto.type)) {
      ilCorpo
        .rispondi(detto, { dispositivo: this.dispositivo })
        .catch(() => no(detto.id ?? null, "ponte_salute", "non ha funzionato"))
        .then((detta) => {
          if (!this.chiuso) this.presa.manda(JSON.stringify(detta));
        });
      return;
    }
    const commissioni = this.ponte.commissioni;
    /* Chi chiede: il telefono che ha aperto questo filo, cioe' l'utente di
     * Home Assistant a cui e' intestato. Serve alle plance riservate — senza,
     * un telefono chiederebbe l'elenco e se lo prenderebbe tutto. Un telefono
     * abbinato prima che i telefoni si intestassero non ha nessun utente
     * addosso: vede le plance aperte a tutti e nessuna riservata, e niente
     * telecamere ne' notifiche (`commissioni.js`, `notifiche.js`). */
    const chiChiede = this.dispositivo?.utente || "";
    const risposta = commissioni
      ? commissioni.rispondi(detto, {
          chiChiede,
          amministra: this.ponte.utenti?.amministratoreSubito?.(chiChiede) ?? null,
          puoAmministrare: this._amministra(),
          /* Chi sta su questo filo e' l'app: con gdahome Base le si serve la
           * plancia principale e basta (`commissioni.js`). */
          dalTelefono: true,
          /* Un telefono entrato col codice della casa di prova: la licenza
           * glielo dice, e l'app gli lascia in vista gli abbonamenti. */
          diProva: this.ponte.dispositivi?.diProva?.(this.dispositivo?.id) === true,
          ospite: this.dispositivo?.ospite
            ? { ...this.dispositivo.ospite, finoA: this.dispositivo.finoA }
            : null,
        })
      : Promise.resolve(no(detto.id ?? null, "unknown_command", "questo ponte non lo sa fare"));
    risposta
      .catch((errore) => {
        this.ponte.registro?.errore?.(`commissione andata storta: ${errore?.message || errore}`);
        return no(detto.id ?? null, "ponte_http", "non ha funzionato");
      })
      .then((detta) => {
        if (!this.chiuso) this.presa.manda(JSON.stringify(detta));
      });
  }

  async _autentica(segno) {
    const dispositivo = this.ponte.dispositivi.riconosci(segno);
    if (!dispositivo) {
      this.ponte.registro?.attenzione?.(`abbinamento rifiutato da ${this.da}`);
      this._rifiuta("segno non valido");
      return;
    }
    /* Il segno deve essere dello stesso telefono che ha stretto la mano.
     *
     * La chiave del filo nasce dal segreto di un telefono (`chi`), il segno
     * che entra qui e' di un telefono: senza questa riga potevano essere due
     * telefoni diversi, e chi avesse avuto in mano la chiave di uno e il segno
     * di un altro entrava coi permessi del secondo — e staccare il primo non
     * lo buttava fuori. Un'app vera i due li ha sempre dello stesso
     * abbinamento: per lei non cambia niente. */
    if (this.chi && dispositivo.id !== this.chi) {
      this.ponte.registro?.attenzione?.(
        `abbinamento rifiutato da ${this.da}: il segno non e' del telefono della stretta di mano`,
      );
      this._rifiuta("segno non valido");
      return;
    }
    /* Il telefono di un utente che in Home Assistant non c'e' piu', o e'
     * stato spento, non entra. Se Home Assistant non sa rispondere si entra
     * come prima: un singhiozzo della casa non chiude fuori nessuno, e il
     * giro di `utenti.js` lo butta fuori comunque appena l'elenco torna. */
    if (dispositivo.utente && this.ponte.utenti?.eVivo) {
      let vivo = true;
      try {
        vivo = await this.ponte.utenti.eVivo(dispositivo.utente);
      } catch (_errore) {
        vivo = true;
      }
      if (!vivo) {
        this.ponte.registro?.attenzione?.(
          `${dispositivo.nome}: l'utente di Home Assistant a cui e' intestato non c'e' piu'`,
        );
        this._rifiuta("segno non valido");
        return;
      }
    }

    try {
      this.filo = await this.ponte.casa.apriIlFilo({
        onMessaggio: (dallaCasa) => this._alTelefono(dallaCasa),
        onChiusa: (perche = "") => {
          this.ponte.registro?.attenzione?.(`il filo con Home Assistant si e' chiuso${perche}`);
          this.chiudi(1011, "Home Assistant ha chiuso");
        },
      });
    } catch (errore) {
      const perche =
        errore instanceof CasaIrraggiungibile ? errore.message : "non riesco a parlare con la casa";
      this.ponte.registro?.errore?.(`filo non aperto per ${dispositivo.nome}: ${perche}`);
      /* Il segno del telefono era buono: e' Home Assistant che adesso non
       * risponde — si riavvia, si aggiorna. Con `auth_invalid` il telefono
       * leggeva «sei stato staccato», smetteva di riprovare e chiedeva di
       * riabbinarsi, a ogni riavvio di Home Assistant. Si chiude e basta, con
       * «riprova piu' tardi» (1013): l'app ribussa da se', con le sue attese,
       * e `auth_invalid` resta di chi ha un segno che non vale. */
      this.chiudi(1013, perche);
      return;
    }

    /* Chi amministra, chiesto una volta adesso: dopo, sul filo, si risponde
     * subito e si guarda la memoria (`_amministra`). Se Home Assistant non lo
     * sa dire, qui vale no. */
    if (dispositivo.utente) {
      try {
        this._amministraAllaStretta =
          (await this.ponte.utenti?.amministratore?.(dispositivo.utente)) === true;
      } catch (_errore) {
        this._amministraAllaStretta = false;
      }
    }

    /* Fra l'`await` e qui il telefono puo' essersene andato. */
    if (this.chiuso) {
      this.filo.chiudi();
      return;
    }
    /* O puo' essere stato staccato dalla console mentre il ponte aspettava
     * Home Assistant: `scollega` guarda solo i fili che hanno gia' un
     * telefono addosso, e questo non l'aveva ancora. */
    if (!this.ponte.dispositivi.riconosci(segno)) {
      this.filo.chiudi();
      this._rifiuta("segno non valido");
      return;
    }

    this.dispositivo = dispositivo;
    if (this._presentati) clearTimeout(this._presentati);
    /* La presa vera, sotto quella cifrata, sa che adesso e' di qualcuno: chi
     * conta i fili ancora senza nome (`presa.js`) smette di contarla. */
    for (let presa = this.presa; presa; presa = presa.sotto) presa.presentata?.();
    this.entratoIl = Date.now();
    this.ponte.registro?.info?.(`${dispositivo.nome} e' entrato da ${this.da}`);
    this.presa.manda(JSON.stringify({ type: "auth_ok", ha_version: NOME }));
  }

  /* Quello che va al telefono. Da qui passa **solo** cio' che arriva da Home
   * Assistant: le risposte del ponte se ne vanno per conto loro, e sono poche.
   */
  _alTelefono(arrivato) {
    if (this.chiuso) return;
    const testo = this._senzaIGettoni(arrivato);
    /* Prima di tutto il resto, e costa un'espressione regolare sui primi
     * quattrocento caratteri: il ponte gli eventi non li apre, e questo non
     * comincia adesso. */
    this.ponte.chiacchieroni.segna(testo);
    /* Il setaccio del pannello a muro: un cambio di stato che il pannello
     * non mostra si tiene li', e parte dopo (`setaccio.js`). */
    if (this.setaccio?.alTelefono(testo)) return;
    if (!this.faIlMucchio || !eUnEvento(testo)) {
      /* Prima quello che aspetta, poi questo: l'ordine con cui Home Assistant
       * ha parlato non si cambia. Una risposta che scavalca l'evento che l'ha
       * preceduta e' una tessera che si disegna col valore di prima. */
      this._svuotaIlMucchio();
      this.presa.manda(testo);
      return;
    }
    this._mucchio.push(testo);
    if (this._mucchio.length >= MUCCHIO_MASSIMO) {
      this._svuotaIlMucchio();
      return;
    }
    if (this._svuota) return;
    this._svuota = setTimeout(() => this._svuotaIlMucchio(), FINESTRA_DEL_MUCCHIO);
    this._svuota.unref?.();
  }

  /* I gettoni delle telecamere che questo telefono non vede non gli arrivano
   * (`dogana.js`): senza un utente addosso nessuna, per chi non amministra
   * quelle delle plance riservate agli altri. Si guarda solo un messaggio
   * che porta un gettone. */
  _senzaIGettoni(testo) {
    if (typeof testo !== "string" || !testo.includes("token")) return testo;
    const utente = this.dispositivo?.utente || "";
    if (!utente || this._ospiteSenzaTelecamere())
      return senzaIGettoniDelleTelecamere(testo, TUTTE_CHIUSE);
    if (this._amministra()) return testo;
    const chiuse = this.ponte.commissioni?.telecamereChiuse?.(
      utente,
      this.ponte.utenti?.amministratoreSubito?.(utente) ?? null,
    );
    return senzaIGettoniDelleTelecamere(testo, chiuse);
  }

  _svuotaIlMucchio() {
    if (this._svuota) {
      clearTimeout(this._svuota);
      this._svuota = null;
    }
    if (!this._mucchio.length) return;
    const insieme = this._mucchio;
    this._mucchio = [];
    if (this.chiuso) return;
    /* Uno solo non e' un mucchio: si manda com'e', cosi' un telefono vecchio
     * — o un pezzo di codice che non conosce il segno — non ci si trova
     * davanti senza motivo. */
    if (insieme.length === 1) {
      this.presa.manda(insieme[0]);
      return;
    }
    this.presa.manda(SEGNO_DEL_MUCCHIO + insieme.join("\n"));
  }

  /* Quello che il setaccio lascia andare: dopo quello che sta gia' nel
   * mucchio, e — se il telefono li sa aprire — in mucchi, cosi' cento stati
   * tenuti sono due buste e non cento. */
  _lasciaAndare(testi) {
    if (this.chiuso || !testi.length) return;
    this._svuotaIlMucchio();
    if (!this.saIlMucchio || testi.length === 1) {
      for (const testo of testi) this.presa.manda(testo);
      return;
    }
    let insieme = [];
    let quanto = 0;
    const parti = () => {
      if (!insieme.length) return;
      this.presa.manda(insieme.length === 1 ? insieme[0] : SEGNO_DEL_MUCCHIO + insieme.join("\n"));
      insieme = [];
      quanto = 0;
    };
    for (const testo of testi) {
      if (insieme.length >= MUCCHIO_MASSIMO || quanto + testo.length > MUCCHIO_IN_BYTE) parti();
      insieme.push(testo);
      quanto += testo.length;
    }
    parti();
  }

  _rifiuta(perche) {
    this.presa.manda(JSON.stringify({ type: "auth_invalid", message: perche }));
    this.chiudi(1008, perche);
  }

  /* Un secchio che si riempie da solo: cinquanta gettoni al secondo, trecento
   * al massimo. Chi sta sotto non se ne accorge mai. */
  _cePosto() {
    const ora = Date.now();
    this.gettoni = Math.min(
      RAFFICA,
      this.gettoni + ((ora - this.ultimoGettone) / 1000) * MESSAGGI_AL_SECONDO,
    );
    this.ultimoGettone = ora;
    if (this.gettoni < 1) return false;
    this.gettoni -= 1;
    return true;
  }

  chiudi(codice = 1000, motivo = "") {
    if (this.chiuso) return;
    /* Quello che era nel mucchio parte adesso: un evento raccolto e mai
     * mandato e' una tessera che resta col valore di prima. Prima di alzare
     * `chiuso`, che ferma la scrittura. */
    this._svuotaIlMucchio();
    this.chiuso = true;
    if (this.battito) clearInterval(this.battito);
    if (this._presentati) clearTimeout(this._presentati);
    /* Chiudendo noi, la presa ci richiama in `_finito`, che trova `chiuso`
     * e non scrive niente: la riga d'uscita si scrive qui. */
    this._scriviLUscita(motivo);
    this.setaccio?.chiudi();
    this.ponte.citofono?.lascia?.(this);
    this.filo?.chiudi();
    this.presa.chiudi(codice, motivo);
    this.ponte.collegamenti.delete(this);
  }

  _finito(motivo = "") {
    if (this.chiuso) return;
    this.chiuso = true;
    if (this.battito) clearInterval(this.battito);
    /* La presa non c'e' piu': il mucchio si butta, e il suo timer con lui. */
    this._mucchio = [];
    if (this._svuota) {
      clearTimeout(this._svuota);
      this._svuota = null;
    }
    this._scriviLUscita(motivo);
    this.setaccio?.chiudi();
    this.ponte.citofono?.lascia?.(this);
    this.filo?.chiudi();
    this.ponte.collegamenti.delete(this);
  }

  /* Una riga d'uscita per ogni riga d'entrata: chi, da dove, dopo quanto, e
   * perche' — o che un perche' non c'era.
   *
   * Prima si scriveva solo quando un motivo c'era, e solo se a chiudere era
   * stato il telefono. Un'uscita per battito («nessun segno di vita»), che
   * chiude il ponte, non lasciava niente; una caduta silenziosa nemmeno. Il
   * registro di una mattina con tredici riavvii diceva tredici volte «e'
   * entrato» e mai «e' uscito»: guardandolo, il telefono era sempre li'. Una
   * riga per uscita e' una riga per entrata: il registro non cresce di piu'
   * di quanto gia' crescesse per le entrate, e si legge come una storia.
   *
   * Solo per chi era entrato: chi apre e non si presenta non ha una riga
   * d'entrata, e la sua uscita non direbbe niente a nessuno. */
  _scriviLUscita(motivo = "") {
    if (!this.dispositivo) return;
    const quanto = durataDetta(Date.now() - (this.entratoIl ?? Date.now()));
    const riga = `${this.dispositivo.nome} e' uscito da ${this.da} dopo ${quanto}`;
    if (motivo) {
      this.ponte.registro?.attenzione?.(`${riga}: ${motivo}`);
      return;
    }
    this.ponte.registro?.info?.(`${riga}, senza un perche'`);
  }
}

/* Quanto e' durato, come si dice a voce: «40 s», «12 min», «3 h 5 min». */
export function durataDetta(millesimi) {
  const secondi = Math.max(0, Math.round(millesimi / 1000));
  if (secondi < 60) return `${secondi} s`;
  const minuti = Math.floor(secondi / 60);
  if (minuti < 60) return `${minuti} min`;
  const ore = Math.floor(minuti / 60);
  const resto = minuti % 60;
  return resto ? `${ore} h ${resto} min` : `${ore} h`;
}
