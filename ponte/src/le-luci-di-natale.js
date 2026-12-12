/* Le luci di Natale, accese e spente dalla casa.
 *
 * L'albero su una presa smart deve accendersi al tramonto e spegnersi alle
 * undici e mezza anche quando nessuno ha la plancia aperta: a quell'ora la
 * plancia e' chiusa in tasca, o non c'e' proprio. Per questo l'orario sta
 * qui, nel ponte, che gira finche' gira Home Assistant — come la ricarica di
 * notte (`ricarica-di-notte.js`), di cui questo file ricalca la forma.
 *
 * Le regole non stanno qui: stanno in `plancia/src/core/feste.js`, che la
 * plancia legge per raccontarle («si spengono alle 23:30») e il ponte per
 * eseguirle — una regola sola, due lettori. Qui ci sono le tre cose che la
 * plancia non puo' fare:
 *
 *  - **guardare l'orologio** ogni mezzo minuto, a pagine chiuse;
 *  - **accendere e spegnere** con `light.turn_on`, `switch.turn_on`,
 *    `input_boolean.turn_on` (e i loro `turn_off`), sul filo del ponte;
 *  - **ricordarsi l'intervallo sul disco** (`/data/luci-di-natale.json`):
 *    se le ha gia' accese stasera, o se qualcuno le ha spente a mano. Un
 *    riavvio dell'add-on alle nove di sera non deve riaccendere un albero che
 *    uno aveva spento apposta.
 *
 * ── Quando lavora ─────────────────────────────────────────────────────────
 *
 * Tutto l'anno, finche' ci sono luci e l'orario e' acceso (`automatico`
 * nella scheda): l'albero si monta prima delle feste, e si accende da solo
 * da quando lo si sceglie. Con l'orario spento non fa niente — nessuna
 * accensione, nemmeno la lettura degli stati — tranne chiudere un intervallo
 * che aveva aperto lui: e' chiudere la porta che si era aperta.
 *
 * Le impostazioni le legge dalla configurazione della plancia principale
 * (`cd_feste`), che viaggia gia' fra i dispositivi; gli stati dallo specchio
 * della casa che tengono le notifiche (`sentinella.js`): chiedere `get_states`
 * ogni trenta secondi vorrebbe dire scaricare tutta la casa ogni trenta
 * secondi. Non risponde a nessun comando: non c'e' niente da chiedergli.
 */

import { join } from "node:path";

import { Archivio } from "./archivio.js";
import { PROFILO_PRINCIPALE } from "./configurazione.js";
import {
  CHIAVE_FESTE,
  chiamateDelleLuci,
  decidiLeLuci,
  festePulite,
  gruppiDelleLuci,
  luciAccese,
  memoriaPulita,
} from "../plancia/src/core/feste.js";

/* Le luci col loro orario (`gruppiDelleLuci`) hanno ciascuna la sua memoria,
 * sotto `perLuce`; quelle che seguono l'orario di tutte la tengono dov'era,
 * in cima al file: una memoria scritta prima si legge uguale. */
function memoriaDelPonte(dati) {
  const d = dati && typeof dati === "object" ? dati : {};
  const perLuce = {};
  for (const [entita, m] of Object.entries(
    d.perLuce && typeof d.perLuce === "object" ? d.perLuce : {},
  )) {
    const pulita = memoriaPulita(m);
    if (pulita.giorno) perLuce[entita] = pulita;
  }
  return { comune: memoriaPulita(d), perLuce };
}

const apertaLa = (m) => Boolean(m?.giorno) && m.stato !== "chiuso";

/* Ogni quanto si guarda l'orologio. Mezzo minuto di ritardo su un albero che
 * si accende al tramonto non si vede. */
const BATTITO = 30_000;

/* Dopo un comando che Home Assistant non ha preso si riprova, ma non a ogni
 * battito: una presa staccata dal muro riempirebbe il registro. */
const RIPROVA_DOPO = 2 * 60_000;

export class LuciDiNatale {
  constructor({
    cartella = "",
    casa = null,
    configurazione = null,
    /* Lo stato di un'entita', dallo specchio della casa: `(id) => { state,
     * attributes }`. */
    stati = () => null,
    registro = null,
    adesso = () => Date.now(),
    ogni = (quanto, cosa) => setInterval(cosa, quanto),
    smetti = (segno) => clearInterval(segno),
  } = {}) {
    this._suDisco = Boolean(cartella);
    this.archivio = new Archivio(cartella ? join(cartella, "luci-di-natale.json") : "", {});
    this.casa = casa;
    this.configurazione = configurazione;
    this.stati = stati;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {} };
    this.adesso = adesso;
    this._ogni = ogni;
    this._smetti = smetti;
    this._battito = null;
    this._inCorso = false;
    this._riprovaDopo = 0;
  }

  /** La memoria dell'orario di tutte (com'era prima). */
  get memoria() {
    return memoriaDelPonte(this.archivio.dati).comune;
  }

  /** La memoria di una luce col suo orario. */
  memoriaDi(entita) {
    return memoriaDelPonte(this.archivio.dati).perLuce[entita] ?? {};
  }

  _impostazioni() {
    try {
      const valori = this.configurazione?.leggi?.(PROFILO_PRINCIPALE)?.snapshot?.values || {};
      return festePulite(valori[CHIAVE_FESTE]);
    } catch (_errore) {
      return festePulite(null);
    }
  }

  _salva(memoria) {
    this.archivio.dati = memoria;
    if (!this._suDisco) return;
    try {
      this.archivio.salva();
    } catch (errore) {
      this.registro.attenzione(`luci di Natale: memoria non scritta: ${errore?.message || errore}`);
    }
  }

  /* ── l'orologio ───────────────────────────────────────────────────── */

  parti() {
    if (this._battito) return;
    this._battito = this._ogni(BATTITO, () => {
      this.battito().catch((errore) =>
        this.registro.attenzione(`luci di Natale: ${errore?.message || errore}`),
      );
    });
    this._battito?.unref?.();
  }

  ferma() {
    if (this._battito) this._smetti(this._battito);
    this._battito = null;
  }

  /**
   * Un giro: si legge, si decide (`decidiLeLuci`) gruppo per gruppo — le luci
   * dell'orario di tutte, e ognuna di quelle col suo — e se c'e' da accendere o
   * spegnere lo si fa. La memoria di un gruppo cambia solo se il suo comando
   * e' andato: altrimenti al giro dopo si ridecide da capo. Torna la decisione
   * dell'orario di tutte (`null` se non c'era niente da guardare).
   */
  async battito() {
    if (this._inCorso) return null;
    const ora = this.adesso();
    if (ora < this._riprovaDopo) return null;
    const prima = memoriaDelPonte(this.archivio.dati);
    /* Con l'orario spento (o senza luci), e senza un intervallo aperto da
     * chiudere, non si guardano nemmeno gli stati. */
    const aperto = apertaLa(prima.comune) || Object.values(prima.perLuce).some(apertaLa);
    const config = this._impostazioni();
    if ((!config.automatico || !config.luci.length) && !aperto) return null;
    this._inCorso = true;
    try {
      const tramonto = this.stati("sun.sun")?.attributes?.next_setting ?? null;
      const dopo = { comune: prima.comune, perLuce: {} };
      let delComune = null;
      for (const gruppo of gruppiDelleLuci(config)) {
        const comune = gruppo.chiave === "comune";
        const memoria = comune ? prima.comune : (prima.perLuce[gruppo.chiave] ?? {});
        const deciso = await this._decidiIlGruppo(gruppo.config, memoria, ora, tramonto, comune);
        if (comune) {
          delComune = deciso;
          dopo.comune = deciso.memoria;
        } else if (deciso.memoria.giorno) dopo.perLuce[gruppo.chiave] = deciso.memoria;
        if (deciso.fallito) break;
      }
      /* Una luce che non ha piu' il suo orario (tolta, tornata all'orario di
       * tutte o a mano) lascia la sua memoria e basta: non si spegne niente,
       * come quando si toglie una luce dall'orario di tutte. */
      const scritta = {
        ...dopo.comune,
        ...(Object.keys(dopo.perLuce).length ? { perLuce: dopo.perLuce } : {}),
      };
      if (JSON.stringify(scritta) !== JSON.stringify(this.archivio.dati ?? {}))
        this._salva(scritta);
      return delComune;
    } finally {
      this._inCorso = false;
    }
  }

  /* Un gruppo: decide e, se serve, comanda. `fallito` se Home Assistant non
   * ha preso il comando: la memoria resta quella di prima. */
  async _decidiIlGruppo(config, memoria, ora, tramonto, comune) {
    const conto = luciAccese(config, (id) => this.stati(id));
    const accese = conto.accese > 0 ? true : conto.note === conto.totale ? false : null;
    const deciso = decidiLeLuci({ config, adesso: ora, tramonto, accese, memoria });
    const chi = comune ? "" : ` (${config.luci[0]?.entity})`;
    if (deciso.azione) {
      const accendi = deciso.azione === "accendi";
      if (!(await this._chiama(config, accendi, ora)))
        return { ...deciso, memoria: memoriaPulita(memoria), fallito: true };
      this.registro.info(
        `luci di Natale${chi}: ${accendi ? "accese" : "spente"} (${deciso.perche}, ${config.luci.length} luci)`,
      );
    } else if (deciso.perche === "a-mano" && memoriaPulita(memoria).stato !== "a-mano") {
      this.registro.info(`luci di Natale${chi}: spente a mano, stasera non si riaccendono da sole`);
    }
    return deciso;
  }

  async _chiama(config, accendi, ora) {
    try {
      for (const chiamata of chiamateDelleLuci(config, accendi))
        await this.casa?.chiedi?.({
          type: "call_service",
          domain: chiamata.domain,
          service: chiamata.service,
          service_data: chiamata.data,
        });
      return true;
    } catch (errore) {
      this._riprovaDopo = ora + RIPROVA_DOPO;
      this.registro.attenzione(
        `luci di Natale: non si ${accendi ? "accendono" : "spengono"} (${errore?.message || errore})`,
      );
      return false;
    }
  }
}
