/* La casa: il filo fra il ponte e Home Assistant.
 *
 * Un add-on non bussa a Home Assistant dalla porta di casa: passa dal
 * Supervisor, che gli mette davanti `http://supervisor/core` e gli da' un
 * segno — `SUPERVISOR_TOKEN` — che vale finche' l'add-on gira.
 *
 * Quel segno e' l'unica cosa davvero potente che questo add-on tiene in mano,
 * e non esce da questo file. L'app non lo vede, non lo riceve e non lo puo'
 * chiedere: e' esattamente il motivo per cui il ponte esiste invece di far
 * arrivare il telefono dritto a Home Assistant con un segno lungo incollato a
 * mano.
 */

import { Chiamante } from "./chiamante.js";

const CASA_DI_DIFETTO = "http://supervisor/core";
const SUPERVISOR_DI_DIFETTO = "http://supervisor";

/* Dove stanno i file della plancia quando il Supervisor non lo dice: e' il
 * nome che il contenitore di Home Assistant ha sulla rete fra gli add-on. */
const PLANCIA_DI_DIFETTO = "http://homeassistant:8123";

/* Ogni quanto si torna a chiedere al Supervisor dove sta Home Assistant. Non
 * si sposta mai, ma un riavvio puo' cambiargli la porta. */
const QUANTO_DURA_LA_PLANCIA = 5 * 60 * 1000;

/* Quanto puo' essere grande un messaggio che arriva da Home Assistant.
 *
 * Il difetto della presa e' un megabyte, e per un telefono che manda comandi
 * e' larghissimo. Da questa parte no: la prima cosa che il telefono chiede e'
 * `get_states`, cioe' **tutta la casa in un messaggio solo**, e su una casa
 * vera sono facilmente due o tre megabyte. Con il limite di prima quel
 * messaggio faceva chiudere il filo, e quello che si vedeva era «il filo si e'
 * interrotto» ogni tre secondi, senza nessuna spiegazione da nessuna parte.
 *
 * Qui dall'altra parte c'e' Home Assistant, non uno sconosciuto: il limite
 * serve a non finire la memoria, non a difendersi. */
const DA_HOME_ASSISTANT = 32 * 1024 * 1024;

/* Quanto si aspetta che Home Assistant risponda alla stretta di mano. Oltre,
 * il telefono ha una risposta invece di restare appeso. */
const ATTESA_DELLA_STRETTA = 15_000;

export class Casa {
  constructor({
    indirizzo = process.env.PONTE_CASA || CASA_DI_DIFETTO,
    segno = process.env.SUPERVISOR_TOKEN || "",
    supervisor = process.env.PONTE_SUPERVISOR || SUPERVISOR_DI_DIFETTO,
    /* Dove stanno i file della plancia, detto a mano. Serve fuori dal
     * Supervisor — sul banco, o su un computer di prova — e nelle prove. */
    plancia = process.env.PONTE_PLANCIA || "",
    Presa = Chiamante,
    fetch: prendi = globalThis.fetch,
    adesso = () => Date.now(),
  } = {}) {
    this.indirizzo = String(indirizzo).replace(/\/+$/, "");
    this.segno = String(segno);
    this.supervisor = String(supervisor).replace(/\/+$/, "");
    this.plancia = String(plancia).replace(/\/+$/, "");
    this.Presa = Presa;
    this.prendi = prendi;
    this.adesso = adesso;
    this._plancia = "";
    this._planciaChiestaIl = 0;
  }

  get indirizzoDelFilo() {
    return `${this.indirizzo.replace(/^http/, "ws")}/websocket`;
  }

  /* Home Assistant c'e' e risponde? Serve alla console, per dire all'utente
   * se il ponte e' davvero in piedi o solo acceso. */
  async saluta() {
    try {
      const risposta = await this.prendi(`${this.indirizzo}/api/`, {
        headers: { authorization: `Bearer ${this.segno}` },
      });
      if (!risposta.ok)
        return { viva: false, perche: `Home Assistant risponde ${risposta.status}` };
      return { viva: true };
    } catch (errore) {
      return { viva: false, perche: String(errore?.message || errore) };
    }
  }

  /* Una domanda all'API REST di Home Assistant, col segno dell'add-on.
   *
   * Serve a una cosa che il filo non sa fare: salvare e togliere le
   * automazioni (`config/automation/config/<id>`), che Home Assistant scrive
   * solo da qui — e' la stessa porta che usa la sua pagina delle automazioni.
   * La chiama solo `automazioni.js`, e solo per chi amministra la casa. Torna
   * la risposta letta, o solleva `RispostaNegativa` col codice `http_<n>`. */
  async api(metodo, percorso, corpo = undefined) {
    const conCorpo = corpo !== undefined;
    const risposta = await this.prendi(`${this.indirizzo}/api/${percorso}`, {
      method: metodo,
      headers: {
        authorization: `Bearer ${this.segno}`,
        ...(conCorpo ? { "content-type": "application/json" } : {}),
      },
      ...(conCorpo ? { body: JSON.stringify(corpo) } : {}),
      signal: AbortSignal.timeout(15_000),
    });
    const testo = await risposta.text();
    let dati = null;
    try {
      dati = testo ? JSON.parse(testo) : null;
    } catch (_errore) {
      dati = null;
    }
    if (!risposta.ok) {
      const errore = new RispostaNegativa(
        `http_${risposta.status}`,
        String(dati?.message || `Home Assistant risponde ${risposta.status}`),
      );
      errore.status = risposta.status;
      throw errore;
    }
    return dati;
  }

  /* I byte di un'immagine dall'API di Home Assistant, col segno dell'add-on:
   * l'istantanea di una telecamera (`camera_proxy/<entita'>?width=…`) per la
   * notifica di un movimento o dell'antifurto scattato. La chiama solo
   * `notifiche.js`, e la foto esce di casa solo chiusa per il telefono che
   * l'ha scelta (`spinta.js`). `null` se non e' un'immagine. */
  async immagine(percorso) {
    const risposta = await this.prendi(`${this.indirizzo}/api/${percorso}`, {
      headers: { authorization: `Bearer ${this.segno}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!risposta.ok) return null;
    const tipo = String(risposta.headers?.get?.("content-type") || "");
    if (tipo && !tipo.startsWith("image/")) return null;
    return Buffer.from(await risposta.arrayBuffer());
  }

  /* Dove stanno i file della plancia.
   *
   * Il Supervisor inoltra soltanto `/api/`: i file statici — quelli di
   * DashboardModern sotto `/dashboardmodern_static/` — vanno chiesti a Home
   * Assistant direttamente, sulla rete fra i contenitori. L'indirizzo lo dice
   * il Supervisor stesso, in `/core/info`: l'indirizzo, la porta e se c'e' il
   * TLS. Se non risponde si prova col nome che il contenitore di Home
   * Assistant ha su quella rete. Un guasto qui non blocca niente: al peggio la
   * plancia non arriva, e il filo continua a funzionare. */
  async doveStaLaPlancia() {
    if (this.plancia) return this.plancia;
    const ora = this.adesso();
    if (this._plancia && ora - this._planciaChiestaIl < QUANTO_DURA_LA_PLANCIA) {
      return this._plancia;
    }
    let trovata = "";
    if (this.segno && typeof this.prendi === "function") {
      try {
        const risposta = await this.prendi(`${this.supervisor}/core/info`, {
          headers: { authorization: `Bearer ${this.segno}` },
          signal: AbortSignal.timeout(5000),
        });
        if (risposta.ok) {
          const dati = (await risposta.json())?.data;
          const indirizzo = String(dati?.ip_address || "").trim();
          const porta = Number(dati?.port);
          if (indirizzo && Number.isInteger(porta) && porta > 0) {
            trovata = `${dati?.ssl ? "https" : "http"}://${indirizzo}:${porta}`;
          }
        }
      } catch (_errore) {
        /* Si va col nome. */
      }
    }
    this._plancia = trovata || PLANCIA_DI_DIFETTO;
    this._planciaChiestaIl = ora;
    return this._plancia;
  }

  /* Apre un filo e lo restituisce gia' autenticato.
   *
   * La promessa si scioglie quando Home Assistant ha detto `auth_ok`, non
   * quando il socket si e' aperto: fra le due cose c'e' la stretta di mano, e
   * un filo aperto ma non autenticato non serve a niente. */
  apriIlFilo({ onMessaggio, onChiusa } = {}) {
    return new Promise((riuscito, fallito) => {
      let presa;
      try {
        presa = new this.Presa(this.indirizzoDelFilo, {
          messaggioMassimo: DA_HOME_ASSISTANT,
        });
      } catch (errore) {
        fallito(new CasaIrraggiungibile(String(errore?.message || errore)));
        return;
      }

      let autenticato = false;
      const scadenza = setTimeout(() => {
        if (autenticato) return;
        try {
          presa.close();
        } catch (_errore) {
          /* Gia' chiusa. */
        }
        fallito(new CasaIrraggiungibile("Home Assistant non ha risposto in tempo"));
      }, ATTESA_DELLA_STRETTA);

      const filo = new Filo(presa);

      presa.addEventListener("message", (evento) => {
        const testo = typeof evento.data === "string" ? evento.data : String(evento.data);
        if (autenticato) {
          onMessaggio?.(testo);
          return;
        }
        let detto;
        try {
          detto = JSON.parse(testo);
        } catch (_errore) {
          return;
        }
        if (detto?.type === "auth_required") {
          presa.send(JSON.stringify({ type: "auth", access_token: this.segno }));
          return;
        }
        if (detto?.type === "auth_ok") {
          autenticato = true;
          clearTimeout(scadenza);
          riuscito(filo);
          return;
        }
        if (detto?.type === "auth_invalid") {
          clearTimeout(scadenza);
          try {
            presa.close();
          } catch (_errore) {
            /* Gia' chiusa. */
          }
          /* Se succede, e' un guasto dell'add-on, non del telefono: vuol dire
           * che il segno del Supervisor non vale piu'. Il telefono si vedra'
           * arrivare un rifiuto, ma nel registro ci finisce la verita'. */
          fallito(new CasaIrraggiungibile("Home Assistant ha rifiutato il segno del ponte"));
        }
      });

      presa.addEventListener("close", (evento) => {
        clearTimeout(scadenza);
        filo.viva = false;
        /* Il perche', quando si sa. Senza, chi legge il registro vede un filo
         * caduto e non ha modo di distinguere la rete da un messaggio troppo
         * grande — e sono due guasti che si aggiustano in modi opposti. */
        const perche = evento?.motivo ? `: ${evento.motivo}` : "";
        if (!autenticato)
          fallito(new CasaIrraggiungibile(`il filo si e' chiuso durante la stretta${perche}`));
        else onChiusa?.(perche);
      });

      presa.addEventListener("error", () => {
        /* `error` arriva sempre insieme a `close`, che e' dove si decide. */
      });
    });
  }
}

/* Quanto si aspetta la risposta a una domanda del ponte. */
const ATTESA_DELLA_RISPOSTA = 20_000;

/* Home Assistant ha detto di no a una domanda del ponte: il codice e il
 * messaggio sono i suoi. */
export class RispostaNegativa extends Error {
  constructor(code, message) {
    super(message || code || "Home Assistant ha detto di no");
    this.code = code || "unknown_error";
  }
}

/* Le domande che il ponte fa a Home Assistant per conto suo.
 *
 * Il filo di ogni telefono e' del telefono: quello che ci passa torna al
 * telefono senza che il ponte lo guardi. Quando e' il ponte ad avere una
 * domanda — i registri dei dispositivi per il catalogo delle integrazioni —
 * gli serve un filo suo, con i suoi numeri. E' uno solo per tutto il ponte,
 * si apre alla prima domanda e si riapre da solo se cade. */
Object.assign(Casa.prototype, {
  async chiedi(comando, { entro = ATTESA_DELLA_RISPOSTA } = {}) {
    const filo = await this._filoMio();
    this._domande ??= new Map();
    this._prossimaDomanda ??= 1;
    const id = this._prossimaDomanda++;
    return new Promise((riuscito, fallito) => {
      const scadenza = setTimeout(() => {
        this._domande.delete(id);
        fallito(new CasaIrraggiungibile("Home Assistant non ha risposto in tempo"));
      }, entro);
      this._domande.set(id, { riuscito, fallito, scadenza });
      if (!filo.manda(JSON.stringify({ ...comando, id }))) {
        clearTimeout(scadenza);
        this._domande.delete(id);
        fallito(new CasaIrraggiungibile("il filo del ponte e' caduto"));
      }
    });
  },

  /* Se il ponte con la casa ci sta parlando adesso: il suo filo e' su.
   *
   * Lo chiede chi deve decidere se fidarsi che Home Assistant risponda senza
   * provarlo ogni volta (`cucitura.js`, il filo che si apre quando serve).
   * Il ponte un filo suo lo tiene sempre — ci ascolta i cambi di stato per le
   * notifiche — e se e' su, la casa c'e'. */
  eViva() {
    return this._mio?.viva === true;
  },

  _filoMio() {
    if (this._mio?.viva) return Promise.resolve(this._mio);
    if (this._aperturaMia) return this._aperturaMia;
    this._aperturaMia = this.apriIlFilo({
      onMessaggio: (testo) => this._rispostaMia(testo),
      onChiusa: () => {
        this._mio = null;
        this._faFallireLeDomande("il filo del ponte si e' chiuso");
      },
    }).then(
      (filo) => {
        this._mio = filo;
        this._aperturaMia = null;
        return filo;
      },
      (errore) => {
        this._aperturaMia = null;
        throw errore;
      },
    );
    return this._aperturaMia;
  },

  /* Un abbonamento agli eventi di Home Assistant, sul filo del ponte.
   *
   * Serve a chi ha bisogno di sapere quando qualcosa cambia senza che un
   * telefono glielo dica: il timer del clima, che si toglie da solo quando
   * l'unita' viene spenta a mano. Torna la funzione che disdice. Se il filo
   * cade l'abbonamento cade con lui — Home Assistant non se lo ricorda — e
   * chi ascolta se ne accorge dalla chiamata a `onCaduto`, se l'ha passata. */
  ascolta(eventType, onEvento, { onCaduto = null } = {}) {
    return this.ascoltaIl({ type: "subscribe_events", event_type: eventType }, onEvento, {
      onCaduto,
    });
  },

  /**
   * Lo stesso abbonamento, ma con la domanda scritta da chi chiama.
   *
   * Non tutto quello che Home Assistant manda a rate e' un evento del bus:
   * `mqtt/subscribe` porta i messaggi di un argomento, e serve a scoprire come
   * si chiama la cassetta di Zigbee2MQTT, che non e' sempre «zigbee2mqtt».
   * Sotto e' la stessa identica cosa — un `id` che resta aperto e sulla quale
   * arrivano dei `type: "event"` — e infatti `ascolta` adesso passa di qui:
   * scritte due volte, il giorno che il filo cade in modo nuovo lo imparerebbe
   * una sola delle due.
   */
  async ascoltaIl(comando, onEvento, { onCaduto = null } = {}) {
    const filo = await this._filoMio();
    this._domande ??= new Map();
    this._ascolti ??= new Map();
    this._prossimaDomanda ??= 1;
    const id = this._prossimaDomanda++;
    await new Promise((riuscito, fallito) => {
      const scadenza = setTimeout(() => {
        this._domande.delete(id);
        fallito(new CasaIrraggiungibile("Home Assistant non ha risposto in tempo"));
      }, ATTESA_DELLA_RISPOSTA);
      this._domande.set(id, { riuscito, fallito, scadenza });
      if (!filo.manda(JSON.stringify({ ...comando, id }))) {
        clearTimeout(scadenza);
        this._domande.delete(id);
        fallito(new CasaIrraggiungibile("il filo del ponte e' caduto"));
      }
    });
    this._ascolti.set(id, { onEvento, onCaduto });
    return async () => {
      if (!this._ascolti?.delete(id)) return;
      try {
        await this.chiedi({ type: "unsubscribe_events", subscription: id });
      } catch (_errore) {
        /* Il filo e' caduto: l'abbonamento e' gia' morto con lui. */
      }
    };
  },

  _rispostaMia(testo) {
    let detto;
    try {
      detto = JSON.parse(testo);
    } catch (_errore) {
      return;
    }
    if (detto?.type === "event") {
      const ascolto = this._ascolti?.get(detto.id);
      if (ascolto) {
        try {
          ascolto.onEvento(detto.event);
        } catch (_errore) {
          /* Chi ascolta si tiene i suoi errori. */
        }
      }
      return;
    }
    if (detto?.type !== "result") return;
    const domanda = this._domande?.get(detto.id);
    if (!domanda) return;
    this._domande.delete(detto.id);
    clearTimeout(domanda.scadenza);
    if (detto.success === false) {
      const errore = new RispostaNegativa(detto.error?.code, detto.error?.message);
      /* La chiave del messaggio, quando Home Assistant la dice: vale in ogni
       * lingua, e il Marketplace la usa per «accetta prima l'avviso». */
      if (detto.error?.translation_key) errore.chiave = String(detto.error.translation_key);
      domanda.fallito(errore);
      return;
    }
    domanda.riuscito(detto.result);
  },

  _faFallireLeDomande(perche) {
    const appese = [...(this._domande?.values() ?? [])];
    this._domande?.clear();
    for (const domanda of appese) {
      clearTimeout(domanda.scadenza);
      domanda.fallito(new CasaIrraggiungibile(perche));
    }
    /* Gli abbonamenti muoiono col filo: chi li aveva lo viene a sapere. */
    const ascolti = [...(this._ascolti?.values() ?? [])];
    this._ascolti?.clear();
    for (const ascolto of ascolti) {
      try {
        ascolto.onCaduto?.(perche);
      } catch (_errore) {
        /* Idem. */
      }
    }
  },

  /* Chiude il filo del ponte, se e' aperto: serve a spegnere per bene. */
  chiudiIlFiloMio() {
    const filo = this._mio;
    this._mio = null;
    filo?.chiudi();
    this._faFallireLeDomande("il ponte si sta spegnendo");
  },
});

export class Filo {
  constructor(presa) {
    this.presa = presa;
    this.viva = true;
  }

  manda(testo) {
    if (!this.viva) return false;
    try {
      this.presa.send(testo);
      return true;
    } catch (_errore) {
      this.viva = false;
      return false;
    }
  }

  chiudi() {
    this.viva = false;
    try {
      this.presa.close();
    } catch (_errore) {
      /* Gia' chiusa. */
    }
  }
}

export class CasaIrraggiungibile extends Error {}
