/* La cucitura: la plancia dentro Home Assistant, cucita sul ponte.
 *
 * Fino a oggi la plancia, fuori dal pannello dell'integrazione, si apriva in
 * un posto solo: dentro l'app. Li' c'e' un servitore — `app/lib/plancia/` —
 * che le serve la pagina e le fa da Home Assistant: la plancia crede di
 * parlare con la casa, e parla con lui.
 *
 * Ma l'integrazione va dismessa, e chi ha solo l'add-on la plancia dentro Home
 * Assistant non ce l'avrebbe piu'. Quindi quel mestiere lo fa anche il ponte,
 * dalla sua parte: la pagina la serve lui (`premesse.js`), e il WebSocket che
 * quella pagina apre finisce qui.
 *
 * **Non c'e' niente da autenticare, e non e' una dimenticanza.** Questa presa
 * sta sulla porta dell'ingress, e sull'ingress arriva solo chi e' gia' entrato
 * in Home Assistant: il Supervisor non lascia passare nessun altro, e il
 * server non accetta niente che non arrivi dal Supervisor (`server.js`). Chi
 * bussa qui e' quindi qualcuno che in quella casa e' gia' dentro, e
 * chiedergli un secondo segno sarebbe chiedergli di autenticarsi due volte per
 * la stessa stanza. La porta dell'app e' un'altra cosa — e' esposta, e li' il
 * segno serve.
 *
 * **Ma essere dentro non vuol dire amministrare.** Il filo verso Home
 * Assistant e' aperto col segno del Supervisor, e chi apre la plancia puo'
 * essere un utente qualunque della casa: quello che manda passa dalla dogana
 * (`dogana.js`), con le regole di chi e'.
 *
 * **Niente rinumerazione.** Ogni pagina si prende un filo suo verso Home
 * Assistant, come ogni telefono (`ponte.js`): i numeri dei messaggi sono i
 * suoi e passano com'e'. Due contatori su un filo solo sarebbero il motivo per
 * cui nell'app esiste una rinumerazione; qui il filo e' uno per pagina e non
 * serve.
 *
 * Quello che non passa a Home Assistant sono i comandi che il ponte fa da se'
 * — `dashboardmodern/config/*`, il catalogo, le foto, la chat, le plance — che
 * nella dashboard li faceva l'integrazione. Li riconosce `commissioni.js`, ed
 * e' la stessa lista che vale per l'app: una sola, se no la plancia si
 * comporterebbe in due modi a seconda di dove e' aperta.
 */

import { CasaIrraggiungibile } from "./casa.js";
import { eUnaCommissione, no } from "./commissioni.js";
import { passaLaDogana, senzaIGettoniDelleTelecamere } from "./dogana.js";
import { NOME } from "./marchio.js";

/* Quanti messaggi una pagina puo' mandare: gli stessi di un telefono
 * (`ponte.js`). Una plancia vera ne manda qualche decina all'avvio e poi
 * pochi; una che ne manda migliaia al secondo non e' una plancia, e ogni suo
 * messaggio e' lavoro per Home Assistant. */
const MESSAGGI_AL_SECONDO = 50;
const RAFFICA = 600;
/* Quanti messaggi si tengono da parte mentre il filo con la casa si apre: un
 * comando o due toccati in quell'attimo, e qualche lettura. */
const IN_ATTESA_AL_MASSIMO = 50;

function leggi(testo) {
  try {
    const detto = JSON.parse(testo);
    return detto && typeof detto === "object" ? detto : null;
  } catch (_errore) {
    return null;
  }
}

export class Cucitura {
  constructor({
    presa,
    casa,
    commissioni = null,
    registro,
    da = "?",
    quale = null,
    /* Chi sta guardando, e chi lo sa dire. L'ingress di Home Assistant scrive
     * l'utente in testa alla richiesta che ha aperto questo filo; `utenti`
     * (`utenti.js`) sa dire se quell'utente amministra. Servono alle plance
     * riservate: senza, il selettore dentro la pagina mostrerebbe anche
     * quelle degli altri. Vuoto vuol dire «non si sa», e chi non si sa vede
     * tutto. */
    chiGuarda = "",
    utenti = null,
  } = {}) {
    this.presa = presa;
    this.casa = casa;
    this.commissioni = commissioni;
    this.chiGuarda = chiGuarda;
    this.utenti = utenti;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {} };
    this.da = da;
    /* Quale plancia sta guardando: serve solo a dirlo nel registro, cosi' chi
     * legge sa se e' quella di sempre o la seconda. */
    this.quale = quale;
    this.filo = null;
    this.chiusa = false;
    /* Se chi guarda amministra, chiesto a Home Assistant quando il filo si
     * alza: vedi `_amministra`. */
    this._amministraAllaStretta = false;
    this._gettoni = RAFFICA;
    this._ultimoGettone = Date.now();
    /* I messaggi arrivati prima che il filo con la casa ci fosse: vedi
     * `_dallaPagina`. */
    this._inAttesa = [];
    /* Se `auth_ok` e' stato detto prima di aprire il filo, e il filo che si
     * sta aprendo: vedi `avvia`. */
    this._quandoServe = false;
    this._alzando = null;
    presa.onMessaggio = (testo) => this._dallaPagina(testo);
    presa.onChiusa = () => this._laPaginaSeNEAndata();
    /* Un utente tolto o spento in Home Assistant non resta dentro: come i
     * telefoni (`ponte.js`, `_fuoriChiNonCE`). Prima la plancia aperta da lui
     * restava cucita e riceveva ancora tutta la casa. */
    this._smettiDiGuardare = chiGuarda
      ? (utenti?.quandoCambia?.((elenco) => this._seNonCEPiu(elenco)) ?? null)
      : null;
  }

  /* Un elenco vuoto e' una risposta strana, non una sentenza: si lascia. */
  _seNonCEPiu(elenco) {
    if (this.chiusa || !Array.isArray(elenco) || elenco.length === 0) return;
    const vivo = elenco.some((uno) => uno.id === this.chiGuarda && uno.attivo !== false);
    if (vivo) return;
    this.registro.attenzione("la plancia era aperta da un utente che non c'e' piu': chiusa");
    this.chiudi(1008, "l'utente non c'e' piu'");
  }

  /* Si dice alla pagina che e' dentro, e si apre il filo verso Home
   * Assistant.
   *
   * `auth_ok` e basta, e senza aspettare un `auth`: la plancia ospitata non ne
   * manda nessuno — glielo dice `__DASHBOARDMODERN_HOSTED__` — e resterebbe
   * ad aspettare per sempre.
   *
   * **Il filo si apre quando serve.** «Controlla da dove arrivano quelle
   * riconnessioni continue.» Una plancia non apre una presa sola: ogni
   * lettura e ogni scrittura della configurazione, l'elenco delle plance, le
   * foto, la licenza se ne aprono una loro, fanno una domanda e chiudono
   * (`bridgeRequest`, nella pagina). Sono tutte domande a cui risponde il
   * ponte (`commissioni.js`): Home Assistant non le vede. Ma per ognuna qui
   * si apriva lo stesso un filo verso Home Assistant, attraverso il
   * Supervisor, con la sua stretta di mano — per buttarlo un attimo dopo
   * senza averci scritto niente. Una plancia lasciata aperta in una scheda ne
   * faceva decine al minuto, e nel registro erano una fila di «si e' aperta»
   * e «si e' chiusa dopo 0 s».
   *
   * Adesso, se il ponte con la casa ci sta gia' parlando (`casa.eViva`), alla
   * pagina si dice subito che e' dentro e il filo si apre al primo messaggio
   * che a Home Assistant deve arrivare davvero; quelli arrivati nel frattempo
   * aspettano in fila, come hanno sempre fatto (`_dallaPagina`). Una presa
   * che fa solo commissioni non lo apre mai.
   *
   * Se invece il ponte con la casa non sta parlando — Home Assistant che si
   * riavvia, il ponte appena partito — si fa come prima: prima il filo, poi
   * `auth_ok`. Li' la pagina deve sentirsi dire `auth_invalid`, col perche',
   * e non «sei dentro» seguito da una porta chiusa. */
  async avvia() {
    if (this.chiGuarda && this.utenti?.amministratore) {
      try {
        this._amministraAllaStretta = (await this.utenti.amministratore(this.chiGuarda)) === true;
      } catch (_errore) {
        this._amministraAllaStretta = false;
      }
    }
    if (this.chiusa) return;
    let viva = false;
    try {
      viva = this.casa?.eViva?.() === true;
    } catch (_errore) {
      viva = false;
    }
    if (viva) {
      this._quandoServe = true;
      this._manda({ type: "auth_ok", ha_version: NOME });
      /* Quello che la pagina ha mandato mentre si chiedeva chi e'. */
      if (this._inAttesa.length > 0) await this._alzaIlFilo();
      return;
    }
    await this._alzaIlFilo();
  }

  /* Il filo verso Home Assistant, una volta sola. `_quandoServe` dice che
   * alla pagina `auth_ok` e' gia' stato detto. */
  _alzaIlFilo() {
    this._alzando ||= this._alzaIlFiloDavvero();
    return this._alzando;
  }

  async _alzaIlFiloDavvero() {
    const giaDentro = this._quandoServe === true;
    try {
      this.filo = await this.casa.apriIlFilo({
        onMessaggio: (dallaCasa) => this._allaPagina(dallaCasa),
        onChiusa: (perche = "") => {
          const dopo = this._daQuanto();
          /* Se se n'e' andata la pagina (ricaricata, chiusa) non e' un guasto:
           * si dice e basta. Se ha chiuso Home Assistant, si'. Con quanto e'
           * durata: una plancia che si riapre e si richiude ogni pochi
           * secondi non riceve le risposte lente, come quelle dello sport. */
          if (this.chiusa) this.registro.info(`la plancia si e' chiusa dopo ${dopo}`);
          else
            this.registro.attenzione(
              `Home Assistant ha chiuso il filo della plancia dopo ${dopo}${perche}`,
            );
          this.chiudi(1011, "Home Assistant ha chiuso");
        },
      });
    } catch (errore) {
      const perche =
        errore instanceof CasaIrraggiungibile ? errore.message : "non riesco a parlare con la casa";
      this.registro.errore(`la plancia non si e' cucita: ${perche}`);
      /* `auth_invalid` e non un silenzio: la pagina lo sa leggere, e dice che
       * la casa non risponde invece di restare a girare. A chi `auth_ok` l'ha
       * gia' sentito non si dice: per lui e' un filo caduto, e si chiude. */
      if (!giaDentro) this._manda({ type: "auth_invalid", message: perche });
      this.chiudi(1011, perche);
      return;
    }
    if (this.chiusa) {
      this.filo.chiudi();
      this.filo = null;
      return;
    }
    this._apertaIl = Date.now();
    this.registro.info(
      `la plancia${this.quale?.titolo ? ` «${this.quale.titolo}»` : ""} si e' aperta da ${this.da}`,
    );
    if (!giaDentro) this._manda({ type: "auth_ok", ha_version: NOME });
    /* Quello che la pagina ha mandato mentre il filo si apriva. */
    const tenuti = this._inAttesa.splice(0);
    for (const uno of tenuti) {
      if (!this.filo?.manda(uno)) {
        this.chiudi(1011, "il filo con la casa e' caduto");
        return;
      }
    }
  }

  _daQuanto() {
    const secondi = Math.round((Date.now() - (this._apertaIl || Date.now())) / 1000);
    return secondi < 120 ? `${secondi} s` : `${Math.round(secondi / 60)} min`;
  }

  _cePosto() {
    const ora = Date.now();
    this._gettoni = Math.min(
      RAFFICA,
      this._gettoni + ((ora - this._ultimoGettone) / 1000) * MESSAGGI_AL_SECONDO,
    );
    this._ultimoGettone = ora;
    if (this._gettoni < 1) return false;
    this._gettoni -= 1;
    return true;
  }

  _dallaPagina(testo) {
    if (this.chiusa) return;
    if (!this._cePosto()) {
      this.registro.attenzione("la plancia ha mandato troppi messaggi: chiusa");
      this.chiudi(1008, "troppi messaggi");
      return;
    }
    /* Un `auth` che arriva lo stesso si lascia cadere: qui non c'e' niente da
     * autenticare, e rispondergli «no» chiuderebbe una pagina che va bene. */
    if (eUnaCommissione(testo)) {
      const detto = leggi(testo);
      if (detto && this._eSua(detto)) {
        this._commissione(detto);
        return;
      }
    }
    /* Le telecamere delle plance riservate a un altro restano chiuse anche
     * qui, come sul filo di un telefono (`ponte.js`): prima dentro Home
     * Assistant la dogana non le guardava, e chi non vede una plancia ne
     * chiedeva il flusso o la firma lo stesso. */
    const amministra = this._amministra();
    const telecamereChiuse =
      !amministra && (testo.includes("camera") || testo.includes("image"))
        ? (this.commissioni?.telecamereChiuse?.(
            this.chiGuarda || "",
            this.utenti?.amministratoreSubito?.(this.chiGuarda || "") ?? null,
          ) ?? null)
        : null;
    const { passa, rifiuti, risposte } = passaLaDogana(testo, { amministra, telecamereChiuse });
    for (const no of rifiuti) this._manda(no);
    for (const detta of risposte) this._manda(detta);
    /* Il filo verso Home Assistant non c'e' ancora: la pagina ha la presa
     * aperta, ma `auth_ok` non gliel'abbiamo detto. Succede quando la plancia
     * si ricollega e chi guarda tocca una luce in quell'attimo — il runtime
     * guarda solo che la presa sia aperta (`dmCallHaService`). Prima qui si
     * chiudeva tutto («il filo con la casa e' caduto»): il comando si perdeva
     * e la plancia ripartiva da capo, e su una casa lenta quell'attimo dura
     * secondi. Adesso si tiene da parte, poco e in ordine, e parte appena il
     * filo c'e' (`avvia`). */
    if (!this.filo && !this._apertaIl) {
      for (const uno of passa) {
        if (this._inAttesa.length >= IN_ATTESA_AL_MASSIMO) {
          this.chiudi(1008, "troppi messaggi prima della casa");
          return;
        }
        this._inAttesa.push(uno);
      }
      /* Il filo che si apre quando serve: adesso serve. */
      if (this._quandoServe && passa.length > 0) void this._alzaIlFilo();
      return;
    }
    for (const uno of passa) {
      if (!this.filo?.manda(uno)) {
        this.chiudi(1011, "il filo con la casa e' caduto");
        return;
      }
    }
  }

  /* Se chi guarda amministra la casa. Chi non si sa chi sia — l'ingress che
   * non ha detto niente — non amministra: una porta che si apre quando non si
   * sa niente non e' una porta. Si preferisce la risposta fresca di
   * `utenti.js`, se c'e', a quella avuta quando il filo si e' alzato. */
  _amministra() {
    const chi = this.chiGuarda || "";
    if (!chi) return false;
    const subito = this.utenti?.amministratoreSubito?.(chi);
    if (subito === true || subito === false) return subito;
    return this._amministraAllaStretta === true;
  }

  /* Quali comandi fa il ponte invece di girarli. E' la stessa domanda che fa
   * il ponte per un telefono, e la fa lo stesso oggetto: due elenchi
   * vorrebbero dire una plancia che nell'app sa fare una cosa e in Home
   * Assistant no. */
  _eSua(detto) {
    if (this.commissioni) return this.commissioni.riconosce(detto);
    return typeof detto.type === "string" && detto.type.startsWith("ponte/");
  }

  _commissione(detto) {
    /* Chi chiede: qui non c'e' un telefono, c'e' una persona dentro Home
     * Assistant — e chi sia lo dice l'ingress a chi ha aperto questo filo
     * (`server.js`), che lo passa qui. Serve al selettore delle plance dentro
     * la pagina: senza, chi apre una plancia che gli e' permessa vedrebbe
     * comunque in elenco quelle degli altri. */
    const risposta = this.commissioni
      ? this.commissioni.rispondi(detto, {
          chiChiede: this.chiGuarda || "",
          amministra: this.utenti?.amministratoreSubito?.(this.chiGuarda || "") ?? null,
          puoAmministrare: this._amministra(),
        })
      : Promise.resolve(no(detto.id ?? null, "unknown_command", "questo ponte non lo sa fare"));
    risposta
      .catch((errore) => {
        this.registro.errore(
          `commissione della plancia andata storta: ${errore?.message || errore}`,
        );
        return no(detto.id ?? null, "ponte_plancia", "non ha funzionato");
      })
      .then((detta) => {
        if (!this.chiusa) {
          this.presa.manda(JSON.stringify(detta));
          return;
        }
        /* La risposta e' pronta ma la pagina non c'e' piu': per lei questa
         * domanda non ha mai risposto. */
        if (String(detto.type || "").startsWith("ponte/sport/"))
          this.registro.attenzione(`${detto.type}: pronta, ma la plancia si era gia' chiusa`);
      });
  }

  /* Anche qui i gettoni delle telecamere che chi guarda non vede non
   * arrivano alla pagina (`dogana.js`). Chi amministra le vede tutte. */
  _allaPagina(testo) {
    if (this.chiusa) return;
    if (typeof testo === "string" && testo.includes("token") && !this._amministra()) {
      const chiuse = this.commissioni?.telecamereChiuse?.(
        this.chiGuarda || "",
        this.utenti?.amministratoreSubito?.(this.chiGuarda || "") ?? null,
      );
      this.presa.manda(senzaIGettoniDelleTelecamere(testo, chiuse));
      return;
    }
    this.presa.manda(testo);
  }

  _manda(cosa) {
    if (this.chiusa) return;
    this.presa.manda(JSON.stringify(cosa));
  }

  _laPaginaSeNEAndata() {
    /* La pagina se n'e' andata — ricaricata, chiusa, cambiata sezione — e il
     * suo filo verso Home Assistant non serve piu' a nessuno. Lasciarlo
     * aperto vorrebbe dire un filo per ogni ricarica, e una plancia si
     * ricarica tutto il giorno. */
    this.chiusa = true;
    this.filo?.chiudi();
    this.filo = null;
  }

  chiudi(codice = 1000, perche = "") {
    this._smettiDiGuardare?.();
    this._smettiDiGuardare = null;
    if (this.chiusa) {
      this.filo?.chiudi();
      this.filo = null;
      return;
    }
    this.chiusa = true;
    try {
      this.presa.chiudi(codice, perche);
    } catch (_errore) {
      /* Gia' chiusa. */
    }
    this.filo?.chiudi();
    this.filo = null;
  }
}
