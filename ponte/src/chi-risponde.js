/* Chi risponde, in rete: la casa guarda un indirizzo e dice se c'e' qualcuno.
 *
 * «Riesci a fornire la connessione del dispositivo da IP? Non ho entità che
 * mi dicono la connessione. Ho entità che dicono acceso, non connesso.»
 * Una presa dice se da' corrente allo switch, non se lo switch e' in rete; e
 * un access point dietro a uno switch spesso non ha nessuna entita'. Ma un
 * indirizzo ce l'hanno tutti, e l'add-on sta sulla rete di casa: basta
 * chiedere.
 *
 * Si chiede in due modi insieme, e basta che uno dei due senta qualcosa:
 *
 *  - **un ping** (`ping -c 1`), che e' la domanda giusta e la capiscono quasi
 *    tutti;
 *  - **una bussata alle porte** piu' comuni (la pagina di configurazione, la
 *    console): chi apre c'e', e c'e' anche chi risponde «qui e' chiuso». Serve
 *    per quelli che al ping non rispondono per scelta, e dove il programma
 *    `ping` non c'e'.
 *
 * Non si guarda a pagine chiuse: lo chiede la plancia quando qualcuno ha la
 * pagina Mini PC davanti, al piu' una volta al minuto, e una risposta vale
 * tre quarti di minuto. Gli indirizzi sono quelli scritti nel Config, pochi
 * e gia' puliti (`core/internet-caduto.js`): al programma arrivano come
 * argomento, mai dentro una riga di comando.
 *
 * I programmi si iniettano (`avvia`, `collega`): le prove non mandano niente
 * in rete.
 */

import { spawn } from "node:child_process";
import { connect } from "node:net";

/* Quanto vale una risposta: la plancia richiede ogni minuto. */
export const RISPOSTA_VALE = 45_000;
/* Al piu' quanti indirizzi per volta: il modem, dodici dispositivi, dodici
 * diramazioni. */
export const INDIRIZZI_MAX = 30;
/* Secondi che il ping aspetta una risposta. In casa arriva in millesimi. */
const ATTESA_DEL_PING = 2;
const ATTESA_DELLA_PORTA = 1500;
/* La pagina di configurazione (80, 443), la console (22), i nomi (53). */
export const PORTE = Object.freeze([80, 443, 22, 53]);

const INDIRIZZO = /^[0-9a-z][0-9a-z.:-]{0,44}$/i;
export const indirizzoDaGuardare = (valore) =>
  typeof valore === "string" && INDIRIZZO.test(valore.trim());

/**
 * Un ping. `true` se ha risposto, `false` se no, `null` se non si puo'
 * sapere: il programma non c'e', o non ha potuto nemmeno provare.
 */
export function pingUnaVolta(indirizzo, { avvia = spawn, attesa = ATTESA_DEL_PING } = {}) {
  return new Promise((risolvi) => {
    if (!indirizzoDaGuardare(indirizzo)) {
      risolvi(null);
      return;
    }
    let finito = false;
    let programma = null;
    const fine = (valore) => {
      if (finito) return;
      finito = true;
      clearTimeout(scade);
      try {
        programma?.kill?.();
      } catch (_errore) {
        /* Gia' finito. */
      }
      risolvi(valore);
    };
    /* Se il programma si incanta, non lo si aspetta: «non ha risposto». */
    const scade = setTimeout(() => fine(false), (attesa + 2) * 1000);
    try {
      const sei = indirizzo.includes(":") ? ["-6"] : [];
      programma = avvia("ping", [...sei, "-c", "1", "-W", String(attesa), indirizzo.trim()], {
        stdio: "ignore",
      });
    } catch (_errore) {
      fine(null);
      return;
    }
    programma.on("error", () => fine(null));
    /* 0: ha risposto. 1: nessuna risposta. Altro: non ha potuto provare. */
    programma.on("close", (codice) => fine(codice === 0 ? true : codice === 1 ? false : null));
  });
}

/* Una porta: aperta, o chiusa da qualcuno che c'e' («connessione rifiutata»),
 * vuol dire che l'indirizzo e' vivo. Il silenzio no. */
function bussaAUnaPorta(indirizzo, porta, { collega, attesa }) {
  return new Promise((risolvi) => {
    let finito = false;
    let presa = null;
    const fine = (valore) => {
      if (finito) return;
      finito = true;
      clearTimeout(scade);
      try {
        presa?.destroy?.();
      } catch (_errore) {
        /* Gia' chiusa. */
      }
      risolvi(valore);
    };
    const scade = setTimeout(() => fine(false), attesa);
    try {
      presa = collega({ host: indirizzo.trim(), port: porta });
    } catch (_errore) {
      fine(false);
      return;
    }
    presa.on("connect", () => fine(true));
    presa.on("error", (errore) => fine(errore?.code === "ECONNREFUSED"));
  });
}

/** Si bussa a tutte le porte insieme: basta una che risponda. */
export async function bussaAllePorte(
  indirizzo,
  { collega = connect, porte = PORTE, attesa = ATTESA_DELLA_PORTA } = {},
) {
  if (!indirizzoDaGuardare(indirizzo)) return false;
  const esiti = await Promise.all(
    porte.map((porta) => bussaAUnaPorta(indirizzo, porta, { collega, attesa })),
  );
  return esiti.some(Boolean);
}

export class ChiRisponde {
  constructor({
    ping = pingUnaVolta,
    bussa = bussaAllePorte,
    adesso = () => Date.now(),
    vale = RISPOSTA_VALE,
  } = {}) {
    this._ping = ping;
    this._bussa = bussa;
    this.adesso = adesso;
    this.vale = vale;
    /* indirizzo → { risponde, alle } */
    this._saputo = new Map();
    /* indirizzo → la domanda in corso: due richieste insieme ne fanno una. */
    this._inCorso = new Map();
  }

  /** L'ultima cosa saputa di un indirizzo: `true`, `false`, o `null`. */
  noto(indirizzo) {
    return this._saputo.get(indirizzo)?.risponde ?? null;
  }

  _fresco(indirizzo) {
    const saputo = this._saputo.get(indirizzo);
    return Boolean(saputo) && this.adesso() - saputo.alle < this.vale;
  }

  async _chiedi(indirizzo) {
    /* Le due domande insieme: un indirizzo vivo risponde subito a una delle
     * due, e non si aspetta l'altra per dirlo. */
    const ping = Promise.resolve(this._ping(indirizzo)).catch(() => null);
    const porte = Promise.resolve(this._bussa(indirizzo)).catch(() => false);
    const risponde = await new Promise((risolvi) => {
      let mancano = 2;
      const sentito = (valore) => {
        if (valore === true) risolvi(true);
        else if (--mancano === 0) risolvi(false);
      };
      ping.then(sentito);
      porte.then(sentito);
    });
    this._saputo.set(indirizzo, { risponde, alle: this.adesso() });
    return risponde;
  }

  /**
   * Guarda gli indirizzi che non si sanno, o che si sanno da troppo, e
   * aspetta al piu' `entro` millesimi. Torna quello che si sa di ognuno.
   */
  async guarda(indirizzi, { entro = 4000 } = {}) {
    const buoni = [
      ...new Set((Array.isArray(indirizzi) ? indirizzi : []).filter(indirizzoDaGuardare)),
    ].slice(0, INDIRIZZI_MAX);
    /* Chi non e' piu' nel Config non resta in memoria. */
    for (const indirizzo of [...this._saputo.keys()])
      if (!buoni.includes(indirizzo)) this._saputo.delete(indirizzo);
    const domande = [];
    for (const indirizzo of buoni) {
      if (this._fresco(indirizzo)) continue;
      let domanda = this._inCorso.get(indirizzo);
      if (!domanda) {
        domanda = this._chiedi(indirizzo).finally(() => this._inCorso.delete(indirizzo));
        this._inCorso.set(indirizzo, domanda);
      }
      domande.push(domanda);
    }
    if (domande.length) {
      let sveglia = null;
      const tempo = new Promise((risolvi) => {
        sveglia = setTimeout(risolvi, entro);
      });
      await Promise.race([Promise.allSettled(domande), tempo]);
      clearTimeout(sveglia);
    }
    return Object.fromEntries(buoni.map((indirizzo) => [indirizzo, this.noto(indirizzo)]));
  }
}
