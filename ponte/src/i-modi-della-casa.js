/* I modi della casa, fatti dalla casa.
 *
 * «Casa, Notte, Fuori»: quando l'antifurto si inserisce in uno di questi modi
 * (o si disinserisce, al rientro) la casa fa quello che la plancia ha scritto
 * in `cd_modi_della_casa` — spegne le luci, chiude le tapparelle, porta il
 * clima a una temperatura, lancia le scene. Le regole stanno in
 * `plancia/src/core/i-modi-della-casa.js`; qui c'e' quello che la plancia non
 * puo' fare: guardare la centrale anche a pagine chiuse, e chiamare Home
 * Assistant.
 *
 * Gli stati non si chiedono a Home Assistant: li tiene gia' lo specchio della
 * casa delle notifiche (`sentinella.js`). Si guarda ogni pochi secondi: un
 * antifurto inserito tre secondi fa e' ancora un antifurto appena inserito.
 *
 * Al primo sguardo dopo l'avvio non si fa niente: si impara com'e' la
 * centrale. Un add-on che riparte di notte non deve rispegnere la casa.
 *
 * L'arrivo col navigatore: a pochi minuti da casa l'app (GdANav dentro
 * GdAHome, sul telefono, su Android Auto o su CarPlay) lo dice al ponte
 * (`ponte/modi-della-casa/arrivo`), e la casa fa il rientro prima che si
 * arrivi: il clima (acceso, se era spento), le tapparelle, le scene. Il
 * cancello no — quello si apre col tasto, come sempre — e l'antifurto
 * nemmeno: resta com'e', si disinserisce arrivando. Se in casa c'e' gia'
 * qualcuno non si fa niente: la casa e' gia' viva.
 *
 * La Notte automatica: qui la casa cambia l'antifurto, invece di rispondergli.
 * All'ora della sera, con la centrale disinserita, mette la Notte (il Totale
 * non si tocca mai); all'ora del mattino toglie la Notte; e se nella fascia
 * della notte il Totale si toglie e la centrale resta disinserita per i
 * minuti scelti, rimette la Notte. Un minuto dopo ogni inserimento si guarda
 * se la Notte c'e' davvero: una finestra aperta la ferma, e i telefoni lo
 * sanno. Gli orari li conta l'orologio di Home Assistant.
 *
 * Il codice della centrale, per chi lo vuole, sta solo qui: in un file del
 * ponte (`/data`, letto solo dal processo), scritto solo da chi amministra
 * (`ponte/modi-della-casa/codice`), mai rimandato indietro. La plancia sa
 * soltanto se c'e'. Senza codice, dove serve, la Notte automatica non parte
 * e lo dice.
 */

import { join } from "node:path";

import { Archivio } from "./archivio.js";

import { PROFILO_PRINCIPALE } from "./configurazione.js";
import {
  CHIAVE_MODI_DELLA_CASA,
  centraleSaLaNotte,
  centraliDaGuardare,
  chiamateDelModo,
  dentroLaFascia,
  eAppenaPassata,
  impostazioniPulite,
  laCentraleVuoleIlCodice,
  laRegolaFaQualcosa,
  minutiDelGiorno,
  modoDelCambio,
} from "../plancia/src/core/i-modi-della-casa.js";

/* Ogni quanto si guarda la centrale. */
const BATTITO = 4_000;

/* Due aree che si inseriscono insieme fanno un modo solo: lo stesso modo, a
 * meno di un minuto, non si ripete. */
const STESSO_MODO = 60_000;

/* La domanda della plancia: com'e' andata l'ultima volta. Sola lettura. */
export const COMANDO_DELLO_STATO = "ponte/modi-della-casa/stato";

/* Il navigatore sta arrivando a casa. */
export const COMANDO_DELL_ARRIVO = "ponte/modi-della-casa/arrivo";

/* Un arrivo per viaggio: dopo un rientro fatto dal navigatore, per un'ora e
 * mezza non se ne fa un altro — ne' da un altro telefono della stessa
 * macchina, ne' al disinserimento, arrivati. */
const ARRIVO_VALE = 90 * 60_000;

/* La destinazione e' casa se e' a meno di tanto dal centro della zona di
 * casa di Home Assistant (o dentro il suo raggio, se e' piu' grande). */
const CASA_ENTRO_METRI = 300;

/* Quanto si puo' arrivare prima di quanto scritto nella regola: il telefono
 * conta i minuti in un modo, la regola in un altro. */
const UN_MINUTO_DI_MARGINE = 1;

/* Il codice della centrale per la Notte automatica: lo scrive solo chi
 * amministra la casa, e non torna mai indietro. */
export const COMANDO_DEL_CODICE = "ponte/modi-della-casa/codice";

/* Dopo quanto si guarda se la Notte inserita c'e' davvero: le centrali ci
 * mettono qualche secondo, e chi ha il tempo d'uscita anche di piu'. */
const CONTROLLO_DOPO = 60_000;
/* Con un tempo d'uscita lungo la centrale resta «arming» oltre il minuto: si
 * aspetta, ma non per sempre. */
const USCITA_AL_MASSIMO = 4 * 60_000;

/* Gli stati di passaggio: non dicono com'e' la centrale, ma dove sta andando. */
const DI_PASSAGGIO = new Set(["arming", "disarming", "pending"]);

/* Il fuso di Home Assistant: dopo un no, quando lo si richiede. */
const FUSO_RIPROVA = 5 * 60_000;

/* Un codice: quello che si batte su una tastiera, senza spazi. */
const CODICE_BUONO = /^[^\s]{1,32}$/;
const CENTRALE_BUONA = /^alarm_control_panel\.[a-z0-9_]+$/;

/* La distanza fra due punti, in metri. */
function metriFra(lat1, lon1, lat2, lon2) {
  const r = 6_371_000;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
}

const numero = (valore) => (typeof valore === "number" && Number.isFinite(valore) ? valore : null);

export class ModiDellaCasa {
  constructor({
    casa = null,
    configurazione = null,
    /* Lo specchio della casa: una Map `entita' → stato`. */
    tutti = () => new Map(),
    registro = null,
    /* Dove tenere il codice della centrale (`/data`); senza, solo in memoria. */
    cartella = null,
    /* Le notifiche del ponte, per dire ai telefoni che la Notte non c'e'. */
    notifiche = null,
    /* Il fuso della casa; senza, lo si chiede a Home Assistant. */
    fuso = "",
    adesso = () => Date.now(),
    ogni = (quanto, cosa) => setInterval(cosa, quanto),
    smetti = (segno) => clearInterval(segno),
  } = {}) {
    this.casa = casa;
    this.notifiche = notifiche;
    this.codici = cartella
      ? new Archivio(join(cartella, "notte-automatica.json"), { codici: {} }, { modo: 0o600 })
      : { dati: { codici: {} }, salva() {} };
    this._fuso = String(fuso || "");
    this._fusoChiesto = 0;
    /* La Notte automatica: il minuto dell'ultimo sguardo, l'ultimo stato
     * fermo di ogni centrale, il Totale tolto di notte, il controllo dopo
     * l'inserimento, e com'e' andata l'ultima volta. */
    this._notte = {
      minuto: null,
      fermo: new Map(),
      totaleTolto: null,
      controllo: null,
      ultimo: null,
    };
    this.configurazione = configurazione;
    this.tutti = tutti;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {} };
    this.adesso = adesso;
    this._ogni = ogni;
    this._smetti = smetti;
    this._battito = null;
    this._inCorso = false;
    /* Lo stato di ogni centrale all'ultimo sguardo. */
    this._visti = new Map();
    /* L'ultimo modo fatto, e quando: per non farlo due volte. */
    this._ultimo = { modo: "", alle: 0 };
    /* Quando il navigatore ha fatto l'ultimo rientro. */
    this._arrivoAlle = null;
    /* Com'e' andata l'ultima volta, per chi lo chiede. */
    this.esito = null;
  }

  _valori() {
    try {
      if (this.configurazione?.valori) return this.configurazione.valori(PROFILO_PRINCIPALE);
      return this.configurazione?.leggi?.(PROFILO_PRINCIPALE)?.snapshot?.values || {};
    } catch (_errore) {
      return {};
    }
  }

  parti() {
    if (this._battito) return;
    this._battito = this._ogni(BATTITO, () => {
      this.battito().catch((errore) =>
        this.registro.attenzione(`modi della casa: ${errore?.message || errore}`),
      );
    });
    this._battito?.unref?.();
  }

  ferma() {
    if (this._battito) this._smetti(this._battito);
    this._battito = null;
  }

  /**
   * Un giro: si guarda ogni centrale, e se una e' arrivata in un modo che ha
   * una regola, la si esegue. Le centrali si guardano anche con le regole
   * spente, cosi' accenderle non fa scattare un cambio di ore fa.
   */
  async battito() {
    if (this._inCorso) return null;
    this._inCorso = true;
    try {
      const stati = this.tutti() || new Map();
      const valori = this._valori();
      const impostazioni = impostazioniPulite(valori[CHIAVE_MODI_DELLA_CASA]);
      let fatto = null;
      for (const id of centraliDaGuardare(valori, stati.keys())) {
        const ora = String(stati.get(id)?.state || "");
        if (!ora || ora === "unavailable" || ora === "unknown") continue;
        const prima = this._visti.get(id);
        this._visti.set(id, ora);
        if (prima === undefined) continue;
        const modo = modoDelCambio(prima, ora);
        if (!modo || !impostazioni.attivi || !laRegolaFaQualcosa(impostazioni[modo])) continue;
        const adesso = this.adesso();
        if (this._ultimo.modo === modo && adesso - this._ultimo.alle < STESSO_MODO) continue;
        /* Il rientro l'ha gia' fatto il navigatore, a qualche minuto da
         * casa: disinserire arrivando non lo rifa'. */
        if (modo === "rientro" && this._arrivoRecente(adesso)) continue;
        this._ultimo = { modo, alle: adesso };
        fatto = await this._esegui(modo, impostazioni, stati, id);
      }
      try {
        await this._laNotteAutomatica(stati, valori, impostazioni.notteAutomatica);
      } catch (errore) {
        this.registro.attenzione(`notte automatica: ${errore?.message || errore}`);
      }
      return fatto;
    } finally {
      this._inCorso = false;
    }
  }

  _arrivoRecente(adesso) {
    return this._arrivoAlle !== null && adesso - this._arrivoAlle < ARRIVO_VALE;
  }

  async _esegui(modo, impostazioni, stati, centrale, { da = "", accendiIlClima = false } = {}) {
    const chiamate = chiamateDelModo(modo, impostazioni, stati, { accendiIlClima });
    const esito = { modo, centrale, alle: this.adesso(), fatto: {}, errori: 0 };
    if (da) esito.da = da;
    /* Le entita' toccate, una volta sola ciascuna: il clima che si accende e
     * poi si porta ai gradi e' un clima solo. */
    const toccate = {};
    for (const { domain, service, data, cosa } of chiamate) {
      try {
        await this.casa?.chiedi?.({ type: "call_service", domain, service, service_data: data });
        toccate[cosa] ??= new Set();
        for (const id of [data.entity_id].flat()) toccate[cosa].add(id);
        esito.fatto[cosa] = toccate[cosa].size;
      } catch (errore) {
        /* Una chiamata che non va non ferma le altre: le luci spente valgono
         * anche se una tapparella non risponde. */
        esito.errori += 1;
        this.registro.attenzione(
          `modi della casa: ${domain}.${service} non e' andato (${errore?.message || errore})`,
        );
      }
    }
    const detto = Object.entries(esito.fatto)
      .map(([cosa, quante]) => `${cosa} ${quante}`)
      .join(", ");
    this.registro.info(`modi della casa: «${modo}» da ${centrale}${detto ? ` — ${detto}` : ""}`);
    this.esito = esito;
    return esito;
  }

  /**
   * Il navigatore sta arrivando: `lat`/`lon` la destinazione, `minuti` quanti
   * ne mancano. Si fa il rientro se l'arrivo e' acceso nella plancia (con
   * «Lascia fare alla casa»), la
   * destinazione e' casa, mancano al massimo i minuti scritti, la regola del
   * rientro fa qualcosa, in casa non c'e' nessuno e non l'ha gia' fatto un
   * altro arrivo. Torna `{ fatto, perche, esito? }`; `perche` dice cosa ha
   * fermato la casa, per chi vuole spiegarlo.
   */
  async arrivo({ lat, lon, minuti } = {}) {
    const impostazioni = impostazioniPulite(this._valori()[CHIAVE_MODI_DELLA_CASA]);
    const no = (perche) => ({ fatto: false, perche });
    /* «Lascia fare alla casa» spento: la casa non tocca niente, nemmeno
     * arrivando. */
    if (!impostazioni.attivi || !impostazioni.arrivo.attivo) return no("spento");
    if (!laRegolaFaQualcosa(impostazioni.rientro)) return no("niente");
    const mancano = numero(minuti);
    if (mancano === null || mancano < 0) return no("minuti");
    if (mancano > impostazioni.arrivo.minuti + UN_MINUTO_DI_MARGINE) return no("presto");
    const stati = this.tutti() || new Map();
    const zona = stati.get("zone.home")?.attributes || {};
    const casaLat = numero(zona.latitude);
    const casaLon = numero(zona.longitude);
    const doveLat = numero(lat);
    const doveLon = numero(lon);
    if (casaLat === null || casaLon === null || doveLat === null || doveLon === null)
      return no("lontano");
    const raggio = Math.max(CASA_ENTRO_METRI, numero(zona.radius) ?? 0);
    if (metriFra(casaLat, casaLon, doveLat, doveLon) > raggio) return no("lontano");
    const adesso = this.adesso();
    if (this._arrivoRecente(adesso)) return no("gia");
    for (const [id, st] of stati)
      if (id.startsWith("person.") && st?.state === "home") return no("in-casa");
    if (this._inCorso) return no("occupata");
    this._inCorso = true;
    try {
      this._arrivoAlle = adesso;
      this._ultimo = { modo: "rientro", alle: adesso };
      const esito = await this._esegui("rientro", impostazioni, stati, "", {
        da: "navigatore",
        accendiIlClima: true,
      });
      return { fatto: true, perche: "fatto", esito };
    } finally {
      this._inCorso = false;
    }
  }

  /* ── la Notte automatica ─────────────────────────────────────────── */

  /* Il fuso di Home Assistant, chiesto una volta e solo da chi usa la Notte
   * automatica. Finche' non c'e', l'orologio del ponte (che nell'add-on ha
   * gia' il fuso della casa). */
  _fusoDellaCasa() {
    if (this._fuso) return this._fuso;
    const adesso = this.adesso();
    if (this.casa?.chiedi && adesso - this._fusoChiesto >= FUSO_RIPROVA) {
      this._fusoChiesto = adesso;
      Promise.resolve()
        .then(() => this.casa.chiedi({ type: "get_config" }))
        .then((config) => {
          const fuso = String(config?.time_zone || "").trim();
          if (/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(fuso) && fuso.length <= 64) this._fuso = fuso;
        })
        .catch(() => {});
    }
    return "";
  }

  /* La centrale della Notte automatica: quella scelta, se sa la Notte;
   * senza scelta, la prima di quelle che la plancia guarda che la sa. */
  _centraleDellaNotte(notte, valori, stati) {
    if (notte.centrale) return centraleSaLaNotte(stati.get(notte.centrale)) ? notte.centrale : "";
    return (
      centraliDaGuardare(valori, stati.keys()).find((id) => centraleSaLaNotte(stati.get(id))) || ""
    );
  }

  _codiceDi(centrale) {
    const codice = this.codici.dati?.codici?.[centrale];
    return typeof codice === "string" && CODICE_BUONO.test(codice) ? codice : "";
  }

  _haIlCodice(centrale) {
    return Boolean(centrale && this._codiceDi(centrale));
  }

  /**
   * Un giro della Notte automatica. Si guarda anche spenta, cosi' accenderla
   * alle 23:31 non fa scattare la sera di un minuto fa; al primo sguardo
   * dopo l'avvio si impara e basta.
   */
  async _laNotteAutomatica(stati, valori, notte) {
    const adesso = this.adesso();
    const minuto = minutiDelGiorno(adesso, notte.attiva ? this._fusoDellaCasa() : this._fuso);
    const prima = this._notte.minuto;
    this._notte.minuto = minuto;
    const id = this._centraleDellaNotte(notte, valori, stati);
    if (!id) return null;
    const stato = stati.get(id);
    const ora = String(stato?.state || "");
    if (!ora || ora === "unavailable" || ora === "unknown") return null;
    const fermoPrima = this._notte.fermo.get(id);
    if (!DI_PASSAGGIO.has(ora)) this._notte.fermo.set(id, ora);
    if (!notte.attiva) {
      this._notte.totaleTolto = null;
      this._notte.controllo = null;
      return null;
    }
    if (prima === null) return null;

    /* Un minuto dopo l'inserimento: la Notte c'e'? */
    const controllo = this._notte.controllo;
    if (controllo && adesso - controllo.alle >= CONTROLLO_DOPO) {
      const adessoE = String(stati.get(controllo.centrale)?.state || "");
      /* Il tempo d'uscita ancora in corso: si aspetta ancora un po'. */
      const staUscendo = adessoE === "arming" && adesso - controllo.alle < USCITA_AL_MASSIMO;
      if (!staUscendo) {
        this._notte.controllo = null;
        if (adessoE !== "armed_night") await this._nonSiEInserita(controllo.centrale, adessoE);
      }
    }

    const nellaFascia = dentroLaFascia(minuto, notte.sera, notte.mattina);
    /* Il Totale tolto di notte: si comincia a contare. */
    if (fermoPrima === "armed_away" && ora === "disarmed" && nellaFascia) {
      this._notte.totaleTolto = { centrale: id, alle: adesso };
      this.registro.info(
        `notte automatica: Totale tolto su ${id}, la Notte fra ${notte.minuti} minuti se resta disinserito`,
      );
    }
    const tolto = this._notte.totaleTolto;
    if (tolto) {
      if (tolto.centrale !== id || !nellaFascia || (ora !== "disarmed" && !DI_PASSAGGIO.has(ora)))
        this._notte.totaleTolto = null;
      else if (ora === "disarmed" && adesso - tolto.alle >= notte.minuti * 60_000) {
        this._notte.totaleTolto = null;
        return this._inserisciLaNotte(id, stato, "dopo-il-totale");
      }
    }

    if (eAppenaPassata(prima, minuto, notte.mattina)) {
      this._notte.totaleTolto = null;
      /* La mattina la Notte si toglie apposta: il controllo di un
       * inserimento di pochi secondi fa non deve gridare «non c'e'». */
      this._notte.controllo = null;
      if (ora === "armed_night") return this._togliLaNotte(id, stato);
      this.registro.info(`notte automatica: mattina, ${id} e' «${ora}», non si tocca`);
      return null;
    }
    if (eAppenaPassata(prima, minuto, notte.sera)) {
      this._notte.totaleTolto = null;
      if (ora === "disarmed") return this._inserisciLaNotte(id, stato, "sera");
      /* Il Totale, o la Notte gia' messa: non si tocca. */
      this.registro.info(`notte automatica: sera, ${id} e' «${ora}», non si tocca`);
      return null;
    }
    return null;
  }

  /* Il servizio, col codice se la centrale lo vuole. Senza codice non si
   * chiama niente: si dice perche'. */
  async _chiamaLaCentrale(id, stato, servizio) {
    const data = { entity_id: id };
    if (laCentraleVuoleIlCodice(stato, servizio)) {
      const codice = this._codiceDi(id);
      if (!codice) return "senza-codice";
      data.code = codice;
    }
    try {
      await this.casa?.chiedi?.({
        type: "call_service",
        domain: "alarm_control_panel",
        service: servizio,
        service_data: data,
      });
      return "fatto";
    } catch (errore) {
      /* Il messaggio dell'errore non porta mai il codice: lo si scrive cosi'. */
      this.registro.attenzione(
        `notte automatica: ${servizio} su ${id} non e' andato (${String(errore?.message || errore).slice(0, 160)})`,
      );
      return "errore";
    }
  }

  async _inserisciLaNotte(id, stato, perche) {
    const adesso = this.adesso();
    /* Se per togliere la Notte la mattina serve il codice e il codice non
     * c'e', la Notte non si mette: resterebbe inserita tutto il giorno. */
    const come =
      laCentraleVuoleIlCodice(stato, "alarm_disarm") && !this._haIlCodice(id)
        ? "senza-codice"
        : await this._chiamaLaCentrale(id, stato, "alarm_arm_night");
    if (come === "senza-codice") {
      this._notte.ultimo = { cosa: "senza-codice", perche, centrale: id, alle: adesso };
      this.registro.attenzione(
        `notte automatica: ${id} vuole il codice e il codice non c'e': la Notte non si mette`,
      );
      await this._avvisa(id, "senza-codice");
      return this._notte.ultimo;
    }
    /* Anche se la chiamata non e' andata si guarda fra un minuto: e' la
     * centrale a dire com'e'. */
    this._notte.controllo = { centrale: id, alle: adesso };
    this._notte.ultimo = { cosa: "notte", perche, centrale: id, alle: adesso };
    this.registro.info(
      `notte automatica: Notte su ${id} (${perche === "sera" ? "la sera" : "dopo il Totale tolto"})`,
    );
    return this._notte.ultimo;
  }

  async _togliLaNotte(id, stato) {
    const adesso = this.adesso();
    const come = await this._chiamaLaCentrale(id, stato, "alarm_disarm");
    if (come === "senza-codice") {
      this._notte.ultimo = { cosa: "senza-codice", perche: "mattina", centrale: id, alle: adesso };
      this.registro.attenzione(
        `notte automatica: ${id} vuole il codice per disinserire e il codice non c'e'`,
      );
      await this._avvisa(id, "senza-codice");
      return this._notte.ultimo;
    }
    this._notte.ultimo = { cosa: "mattina", perche: "mattina", centrale: id, alle: adesso };
    this.registro.info(`notte automatica: mattina, Notte tolta su ${id}`);
    return this._notte.ultimo;
  }

  async _nonSiEInserita(id, comE) {
    this._notte.ultimo = {
      cosa: "non-inserita",
      perche: this._notte.ultimo?.perche || "",
      centrale: id,
      alle: this.adesso(),
    };
    this.registro.attenzione(
      `notte automatica: dopo un minuto ${id} e' «${comE || "?"}», non in Notte`,
    );
    await this._avvisa(id, "non-inserita");
  }

  /* Ai telefoni, con la busta delle notifiche: e' un avviso dell'antifurto,
   * quindi arriva anche in Base. */
  async _avvisa(id, cosa) {
    if (!this.notifiche?.consegna) return false;
    const nome = String(this.tutti()?.get?.(id)?.attributes?.friendly_name || id).slice(0, 60);
    const parole =
      cosa === "senza-codice"
        ? {
            it: {
              titolo: "Notte automatica ferma",
              testo: `${nome} vuole il codice: salvalo nel Config della Sicurezza.`,
            },
            en: {
              titolo: "Automatic Night stopped",
              testo: `${nome} needs the code: save it in the Security settings.`,
            },
          }
        : {
            it: {
              titolo: "La Notte non si è inserita",
              testo: `${nome} non è in Notte: controlla porte e finestre aperte.`,
            },
            en: {
              titolo: "Night mode did not arm",
              testo: `${nome} is not in Night mode: check for open doors and windows.`,
            },
          };
    try {
      await this.notifiche.consegna({
        tipo: "antifurto",
        urgenza: "urgente",
        chiave: `notte-automatica:${id}`,
        entita: id,
        quando: this.adesso(),
        parole,
      });
      return true;
    } catch (errore) {
      this.registro.attenzione(
        `notte automatica: l'avviso non parte (${errore?.message || errore})`,
      );
      return false;
    }
  }

  /** Il codice della centrale: lo salva (o, vuoto, lo toglie). Non torna mai
   * indietro: si risponde solo se c'e'. */
  salvaIlCodice({ centrale, codice } = {}) {
    const id = String(centrale || "")
      .trim()
      .toLowerCase();
    if (!CENTRALE_BUONA.test(id)) throw new Error("centrale non valida");
    const detto = typeof codice === "string" ? codice.trim() : "";
    if (detto && !CODICE_BUONO.test(detto)) throw new Error("codice non valido");
    const codici = { ...(this.codici.dati?.codici || {}) };
    if (detto) codici[id] = detto;
    else delete codici[id];
    this.codici.dati = { ...this.codici.dati, codici };
    this.codici.salva();
    this.registro.info(
      `notte automatica: codice di ${id} ${detto ? "salvato" : "tolto"} da chi amministra`,
    );
    return { centrale: id, codiceSalvato: Boolean(detto) };
  }

  /** La Notte automatica per la plancia: niente codici, solo se ci sono. */
  _statoDellaNotte(regole) {
    const notte = regole.notteAutomatica;
    const stati = this.tutti() || new Map();
    const centrale = this._centraleDellaNotte(notte, this._valori(), stati);
    const conCodice = Object.keys(this.codici.dati?.codici || {}).filter((id) =>
      this._haIlCodice(id),
    );
    const ultimo = this._notte.ultimo;
    return {
      attiva: notte.attiva,
      centrale,
      codiceSalvato: this._haIlCodice(centrale),
      conCodice,
      ultimo: ultimo ? { ...ultimo } : null,
    };
  }

  /** Quello che la plancia mostra: se la casa c'e', e l'ultima volta. */
  stato() {
    const esito = this.esito;
    const regole = impostazioniPulite(this._valori()[CHIAVE_MODI_DELLA_CASA]);
    const arrivo = { ...regole.arrivo, attivo: regole.attivi && regole.arrivo.attivo };
    return {
      guarda: Boolean(this._battito),
      /* Per l'app: se e quanto prima dire alla casa che si sta arrivando. */
      arrivo,
      notteAutomatica: this._statoDellaNotte(regole),
      ultimo: esito
        ? {
            modo: esito.modo,
            alle: esito.alle,
            fatto: { ...esito.fatto },
            errori: esito.errori,
            ...(esito.da ? { da: esito.da } : {}),
          }
        : null,
    };
  }

  /** La risposta ai comandi (lo stato, l'arrivo), nella forma di Home
   * Assistant. Solo chi e' entrato: a che ora la casa e' stata messa in Notte
   * non e' cosa da dire a chiunque, e la casa la prepara solo chi ci abita. */
  rispondi(detto, { utente = "", puoAmministrare = false } = {}) {
    const id = detto?.id ?? null;
    if (!String(utente || "").trim())
      return {
        id,
        type: "result",
        success: false,
        error: { code: "unauthorized", message: "i modi della casa li vede chi e' entrato" },
      };
    /* Il codice della centrale lo scrive solo chi amministra la casa. */
    if (detto?.type === COMANDO_DEL_CODICE) {
      if (puoAmministrare !== true)
        return {
          id,
          type: "result",
          success: false,
          error: {
            code: "unauthorized",
            message: "il codice lo salva solo chi amministra la casa",
          },
        };
      try {
        return { id, type: "result", success: true, result: this.salvaIlCodice(detto) };
      } catch (errore) {
        return {
          id,
          type: "result",
          success: false,
          error: { code: "invalid_format", message: String(errore?.message || errore) },
        };
      }
    }
    if (detto?.type === COMANDO_DELL_ARRIVO)
      return this.arrivo(detto).then(
        (result) => ({ id, type: "result", success: true, result }),
        (errore) => ({
          id,
          type: "result",
          success: false,
          error: { code: "unknown_error", message: String(errore?.message || errore) },
        }),
      );
    if (detto?.type !== COMANDO_DELLO_STATO)
      return {
        id,
        type: "result",
        success: false,
        error: { code: "unknown_command", message: `non conosco ${detto?.type}` },
      };
    return { id, type: "result", success: true, result: this.stato() };
  }
}
