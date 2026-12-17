/* Quando cade internet, la casa riavvia la rete: il lato dell'add-on.
 *
 * Le regole stanno in `plancia/src/core/internet-caduto.js`, che la plancia
 * importa per raccontarle e il ponte per eseguirle. Qui ci sono le cose che
 * la plancia non puo' fare:
 *
 *  - **guardare** ogni quindici secondi se c'e' internet e com'e' la presa
 *    del modem, anche a pagine chiuse. Gli stati non si chiedono a Home
 *    Assistant: li tiene gia' lo specchio della sentinella (`sentinella.js`);
 *  - **staccare e riattaccare** le prese e premere i pulsanti scelti, sul filo
 *    del ponte (`switch.turn_off`, `switch.turn_on`, `button.press`). Tutto
 *    resta in casa: e' Home Assistant a parlare con le prese, e Home Assistant
 *    internet non lo usa per farlo;
 *  - **ricordarsi a che punto e'** sul disco (`/data/internet-caduto.json`):
 *    un riavvio dell'add-on con il modem spento non deve lasciarlo spento. Al
 *    giro dopo il riavvio la memoria dice «spento da 40 secondi», e il modem
 *    si riaccende.
 *
 * Le impostazioni le legge dalla configurazione della plancia principale
 * (`cd_internet_caduto`), che viaggia gia' fra i dispositivi: niente comandi
 * per scriverle. Alla plancia si risponde `ponte/internet-caduto/stato`: cosa
 * sta facendo, e com'e' andata l'ultima volta. E c'e' un comando solo,
 * `ponte/internet-caduto/riavvia`, il tasto «Riavvia ora»: lo stesso giro di
 * quando cade internet, partito subito (solo chi amministra la casa, lo
 * decidono le commissioni).
 *
 * E **chi risponde in rete** (`chi-risponde.js`): la presa dice se lo switch
 * ha corrente, non se e' connesso. Quando la plancia chiede lo stato, la casa
 * guarda gli indirizzi scritti nel Config e dice per ognuno se c'e' qualcuno.
 * E' solo da mostrare: le regole che riavviano la rete non lo guardano.
 */

import { join } from "node:path";

import { Archivio } from "./archivio.js";
import { ChiRisponde } from "./chi-risponde.js";
import { PROFILO_PRINCIPALE } from "./configurazione.js";
import { risolutoreDalla } from "./ricarica-di-notte.js";
import {
  CHIAVE_INTERNET_CADUTO,
  ESITO_VALE,
  ilGiro,
  impostazioniPulite,
  indirizziDaGuardare,
  letturaDellaRete,
  memoriaPulita,
  riavvioAMano,
  sensoreDellaRete,
  siPuoFare,
} from "../plancia/src/core/internet-caduto.js";

/* Ogni quanto si guarda: le attese delle regole vanno a mezzo minuto, e
 * quindici secondi di ritardo su un modem che riparte non si vedono. */
const BATTITO = 15_000;

export const COMANDO_DELLO_STATO = "ponte/internet-caduto/stato";
export const COMANDO_DEL_RIAVVIO = "ponte/internet-caduto/riavvia";

export class InternetCaduto {
  constructor({
    cartella = "",
    casa = null,
    configurazione = null,
    /* Lo stato di un'entita', dallo specchio della casa: `(id) => { state }`. */
    stati = () => null,
    registro = null,
    /* Chi dice se un indirizzo risponde: nelle prove uno finto. */
    chiRisponde = null,
    adesso = () => Date.now(),
    ogni = (quanto, cosa) => setInterval(cosa, quanto),
    smetti = (segno) => clearInterval(segno),
  } = {}) {
    this._suDisco = Boolean(cartella);
    this.archivio = new Archivio(cartella ? join(cartella, "internet-caduto.json") : "", {});
    this.casa = casa;
    this.configurazione = configurazione;
    this.stati = stati;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {} };
    this.adesso = adesso;
    this.chiRisponde = chiRisponde ?? new ChiRisponde({ adesso });
    this._ogni = ogni;
    this._smetti = smetti;
    this._battito = null;
    this._inCorso = false;
  }

  get memoria() {
    return memoriaPulita(this.archivio.dati);
  }

  _valori() {
    try {
      return this.configurazione?.leggi?.(PROFILO_PRINCIPALE)?.snapshot?.values || {};
    } catch (_errore) {
      return {};
    }
  }

  _stato(id) {
    if (!id) return null;
    try {
      return this.stati(id)?.state ?? null;
    } catch (_errore) {
      return null;
    }
  }

  /** Tutto quello che serve per decidere, letto adesso. */
  situazione() {
    const valori = this._valori();
    const impostazioni = impostazioniPulite(valori[CHIAVE_INTERNET_CADUTO]);
    const sensore = sensoreDellaRete(risolutoreDalla(valori));
    const modem = this._stato(impostazioni.modem);
    return {
      impostazioni,
      sensore,
      internet: letturaDellaRete(this._stato(sensore)),
      modem,
    };
  }

  _salva(memoria) {
    this.archivio.dati = memoria;
    if (!this._suDisco) return;
    try {
      this.archivio.salva();
    } catch (errore) {
      this.registro.attenzione(
        `internet caduto: memoria non scritta (${errore?.message || errore})`,
      );
    }
  }

  parti() {
    if (this._battito) return;
    this._battito = this._ogni(BATTITO, () => {
      this.battito().catch((errore) =>
        this.registro.attenzione(`internet caduto: ${errore?.message || errore}`),
      );
    });
    this._battito?.unref?.();
  }

  ferma() {
    if (this._battito) this._smetti(this._battito);
    this._battito = null;
  }

  /* Un giro. La memoria nuova si scrive anche se un comando non passa: il
   * modem da riaccendere lo ridice la regola stessa al giro dopo, e una presa
   * che non risponde non deve bloccare il resto. */
  async battito() {
    if (this._inCorso) return null;
    this._inCorso = true;
    try {
      const { impostazioni, sensore, internet, modem } = this.situazione();
      const prima = this.memoria;
      if (!siPuoFare(impostazioni) && prima.fase === "calma" && !prima.giuDa) return null;
      /* Senza un sensore di internet la casa non sa niente: non si stacca. */
      const deciso = ilGiro({
        impostazioni,
        memoria: prima,
        internet: sensore ? internet : null,
        modem,
        adesso: this.adesso(),
      });
      await this._manda(deciso.comandi);
      if (deciso.comandi.length || deciso.perche === "resa" || deciso.perche === "tornato")
        this.registro.info(`internet caduto: ${deciso.perche}`);
      if (JSON.stringify(deciso.memoria) !== JSON.stringify(prima)) this._salva(deciso.memoria);
      return deciso;
    } finally {
      this._inCorso = false;
    }
  }

  async _manda(comandi) {
    for (const comando of comandi) {
      try {
        await this.casa?.chiedi?.({
          type: "call_service",
          domain: comando.domain,
          service: comando.service,
          service_data: { entity_id: comando.entity_id },
        });
      } catch (errore) {
        this.registro.attenzione(
          `internet caduto: ${comando.domain}.${comando.service} su ${comando.entity_id.join(", ")} non e' passato (${errore?.message || errore})`,
        );
      }
    }
  }

  /** Il tasto «Riavvia ora»: il giro parte adesso, e da qui lo porta avanti
   * il battito come uno vero. Torna `null` se e' partito, o il perche' no. */
  async riavviaOra() {
    if (this._inCorso) return "in-corso";
    this._inCorso = true;
    try {
      const { impostazioni, modem } = this.situazione();
      const deciso = riavvioAMano({
        impostazioni,
        memoria: this.memoria,
        modem,
        adesso: this.adesso(),
      });
      if (deciso.no) return deciso.no;
      /* Prima la memoria, poi i comandi: un add-on che si ferma a meta' deve
       * sapere, ripartendo, che il modem e' da riaccendere. */
      this._salva(deciso.memoria);
      await this._manda(deciso.comandi);
      this.registro.info("internet caduto: riavvio a mano");
      return null;
    } finally {
      this._inCorso = false;
    }
  }

  /* ── quello che si dice alla plancia ──────────────────────────────── */

  /* Gli indirizzi da guardare: quelli scritti nel Config e, per le
   * diramazioni che non ne hanno uno scritto, quello che la loro entita'
   * porta con se'. */
  _indirizzi(impostazioni) {
    return indirizziDaGuardare(impostazioni, (id) => {
      try {
        return this.stati(id)?.attributes ?? null;
      } catch (_errore) {
        return null;
      }
    });
  }

  stato() {
    const ora = this.adesso();
    const { impostazioni, sensore, internet, modem } = this.situazione();
    const memoria = this.memoria;
    const esito = memoria.esito && ora - memoria.esito.alle < ESITO_VALE ? memoria.esito : null;
    /* Di ogni indirizzo l'ultima cosa saputa: chi non e' stato ancora
     * guardato non c'e', e la plancia non dice niente. */
    const raggiungibili = {};
    for (const indirizzo of this._indirizzi(impostazioni)) {
      const risponde = this.chiRisponde.noto(indirizzo);
      if (risponde !== null) raggiungibili[indirizzo] = risponde;
    }
    return {
      raggiungibili,
      attiva: siPuoFare(impostazioni),
      sensore,
      internet,
      modem,
      fase: memoria.fase,
      alle: memoria.alle || null,
      giuDa: memoria.giuDa || null,
      giri: memoria.giri,
      riaccensioni: memoria.riaccensioni,
      aMano: memoria.aMano,
      esito,
      adesso: ora,
    };
  }

  riconosce(tipo) {
    return tipo === COMANDO_DELLO_STATO || tipo === COMANDO_DEL_RIAVVIO;
  }

  /** Lo stato, dopo aver guardato chi risponde in rete. */
  async statoGuardato() {
    const { impostazioni } = this.situazione();
    try {
      await this.chiRisponde.guarda(this._indirizzi(impostazioni));
    } catch (errore) {
      this.registro.attenzione(`internet caduto: chi risponde (${errore?.message || errore})`);
    }
    return this.stato();
  }

  async rispondi(detto, { utente = "" } = {}) {
    const id = detto?.id ?? null;
    if (!String(utente || "").trim())
      return {
        id,
        type: "result",
        success: false,
        error: { code: "unauthorized", message: "la rete di casa la vede chi e' entrato" },
      };
    if (detto?.type === COMANDO_DEL_RIAVVIO) return this._rispondiAlRiavvio(id);
    if (detto?.type !== COMANDO_DELLO_STATO)
      return {
        id,
        type: "result",
        success: false,
        error: { code: "unknown_command", message: `non conosco ${detto?.type}` },
      };
    try {
      return { id, type: "result", success: true, result: await this.statoGuardato() };
    } catch (errore) {
      this.registro.errore(`internet caduto: ${errore?.message || errore}`);
      return {
        id,
        type: "result",
        success: false,
        error: { code: "ponte_internet", message: "non ha funzionato" },
      };
    }
  }

  async _rispondiAlRiavvio(id) {
    const perche = {
      spenta: "la regola «Se cade internet» è spenta o senza modem",
      "in-corso": "la casa sta già riavviando la rete",
    };
    try {
      const no = await this.riavviaOra();
      if (no)
        return {
          id,
          type: "result",
          success: false,
          error: { code: no === "spenta" ? "not_allowed" : "busy", message: perche[no] || no },
        };
      return { id, type: "result", success: true, result: this.stato() };
    } catch (errore) {
      this.registro.errore(`internet caduto: ${errore?.message || errore}`);
      return {
        id,
        type: "result",
        success: false,
        error: { code: "ponte_internet", message: "non ha funzionato" },
      };
    }
  }
}
