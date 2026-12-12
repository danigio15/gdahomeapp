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
 */

import { PROFILO_PRINCIPALE } from "./configurazione.js";
import {
  CHIAVE_MODI_DELLA_CASA,
  centraliDaGuardare,
  chiamateDelModo,
  impostazioniPulite,
  laRegolaFaQualcosa,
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
    adesso = () => Date.now(),
    ogni = (quanto, cosa) => setInterval(cosa, quanto),
    smetti = (segno) => clearInterval(segno),
  } = {}) {
    this.casa = casa;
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

  /** Quello che la plancia mostra: se la casa c'e', e l'ultima volta. */
  stato() {
    const esito = this.esito;
    const regole = impostazioniPulite(this._valori()[CHIAVE_MODI_DELLA_CASA]);
    const arrivo = { ...regole.arrivo, attivo: regole.attivi && regole.arrivo.attivo };
    return {
      guarda: Boolean(this._battito),
      /* Per l'app: se e quanto prima dire alla casa che si sta arrivando. */
      arrivo,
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
  rispondi(detto, { utente = "" } = {}) {
    const id = detto?.id ?? null;
    if (!String(utente || "").trim())
      return {
        id,
        type: "result",
        success: false,
        error: { code: "unauthorized", message: "i modi della casa li vede chi e' entrato" },
      };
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
