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
    /* Com'e' andata l'ultima volta, per chi lo chiede. */
    this.esito = null;
  }

  _valori() {
    try {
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
        this._ultimo = { modo, alle: adesso };
        fatto = await this._esegui(modo, impostazioni, stati, id);
      }
      return fatto;
    } finally {
      this._inCorso = false;
    }
  }

  async _esegui(modo, impostazioni, stati, centrale) {
    const chiamate = chiamateDelModo(modo, impostazioni, stati);
    const esito = { modo, centrale, alle: this.adesso(), fatto: {}, errori: 0 };
    for (const { domain, service, data, cosa } of chiamate) {
      try {
        await this.casa?.chiedi?.({ type: "call_service", domain, service, service_data: data });
        const quante = Array.isArray(data.entity_id) ? data.entity_id.length : 1;
        esito.fatto[cosa] = (esito.fatto[cosa] || 0) + quante;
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

  /** Quello che la plancia mostra: se la casa c'e', e l'ultima volta. */
  stato() {
    const esito = this.esito;
    return {
      guarda: Boolean(this._battito),
      ultimo: esito
        ? {
            modo: esito.modo,
            alle: esito.alle,
            fatto: { ...esito.fatto },
            errori: esito.errori,
          }
        : null,
    };
  }

  /** La risposta al comando dello stato, nella forma di Home Assistant. Solo
   * chi e' entrato: a che ora la casa e' stata messa in Notte non e' cosa da
   * dire a chiunque. */
  rispondi(detto, { utente = "" } = {}) {
    const id = detto?.id ?? null;
    if (!String(utente || "").trim())
      return {
        id,
        type: "result",
        success: false,
        error: { code: "unauthorized", message: "i modi della casa li vede chi e' entrato" },
      };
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
