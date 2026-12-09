/* Gli ospiti: chi entra in casa per qualche ora o qualche giorno.
 *
 * «La babysitter stasera, i nonni per il fine settimana, chi affitta la casa
 * al mare.» Chi amministra fa un invito dall'app — un nome, quanto dura, cosa
 * puo' fare — e mostra il QR code; l'ospite lo inquadra col telefono sul
 * Wi-Fi di casa ed entra. Alla scadenza esce da solo, e chi amministra lo puo'
 * mandare fuori prima con un tocco.
 *
 * ─── Dietro un utente che non amministra ──────────────────────────────────
 *
 * Come la casa di prova (`casa-di-prova.js`), l'invito porta un utente di
 * Home Assistant che non amministra: il telefono dell'ospite si intesta a
 * lui, e da quel momento ogni regola del ponte che guarda l'utente — le
 * plance riservate, le telecamere delle plance degli altri, i servizi che
 * sono solo di chi amministra — vale anche per l'ospite, senza che nessuna
 * debba saperlo. Che l'utente non amministri lo controlla chi chiama
 * (`le-persone.js`), che sa chiederlo a Home Assistant.
 *
 * ─── E qualche porta in piu' chiusa ───────────────────────────────────────
 *
 * Sopra quello che non puo' l'utente, l'ospite ha i suoi limiti: l'antifurto,
 * le serrature e le telecamere restano chiusi, a meno che l'invito li apra
 * (`permessi`). Li fa rispettare il filo (`ponte.js`, `dogana.js`).
 *
 * ─── Il codice ────────────────────────────────────────────────────────────
 *
 * Vale per piu' telefoni — la coppia dei nonni sono due — ma non per tutti:
 * al massimo `TELEFONI_PER_INVITO`. Gli inviti vivi sono al massimo
 * `INVITI_AL_MASSIMO`: ogni invito e' una porta aperta, e porte da ricordarsi
 * di chiudere ne bastano poche. Il centralino non li conosce (ne tiene uno
 * solo, quello di tutti i giorni): si entra stando in casa, ed e' giusto
 * cosi' per un ospite.
 */

import { join } from "node:path";

import { Archivio } from "./archivio.js";
import { codiceNuovo, impronta, stessoSegreto, segnoNuovo } from "./segreti.js";

const ORA = 60 * 60 * 1000;

/* Le durate che l'app propone, in ore: fino a stasera, un giorno, un fine
 * settimana, una settimana. Un numero qualunque fra una e 168 vale. */
export const ORE_PROPOSTE = Object.freeze([4, 24, 72, 168]);
export const ORE_AL_MASSIMO = 168;
export const INVITI_AL_MASSIMO = 5;
export const TELEFONI_PER_INVITO = 4;

/* Le porte che l'invito puo' aprire, tutte chiuse di serie. */
export const PERMESSI = Object.freeze(["antifurto", "serrature", "telecamere"]);

function utentePulito(chi) {
  const detto = String(chi || "").trim();
  return /^[a-f0-9]{32}$/i.test(detto) ? detto : "";
}

function nomePulito(nome) {
  return (
    String(nome ?? "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40) || "Ospite"
  );
}

/** I permessi di un invito, puliti: solo quelli conosciuti, e solo `true`. */
export function permessiPuliti(detti) {
  const dentro = detti && typeof detti === "object" ? detti : {};
  return Object.fromEntries(PERMESSI.map((uno) => [uno, dentro[uno] === true]));
}

export class SenzaUtente extends Error {}

export class TroppiInviti extends Error {}

export class Ospiti {
  constructor({ cartella = "/data", adesso = () => Date.now() } = {}) {
    this.adesso = adesso;
    this.archivio = new Archivio(join(cartella, "ospiti.json"), { inviti: [] });
  }

  /* Quelli scritti e leggibili, vivi o scaduti. */
  get _scritti() {
    const inviti = this.archivio.dati?.inviti;
    if (!Array.isArray(inviti)) return [];
    return inviti.filter(
      (uno) =>
        uno &&
        typeof uno === "object" &&
        typeof uno.id === "string" &&
        typeof uno.codice === "string" &&
        uno.codice &&
        Number.isFinite(uno.scadeIl) &&
        utentePulito(uno.utente),
    );
  }

  _pubblico(uno) {
    return {
      id: uno.id,
      codice: uno.codice,
      nome: nomePulito(uno.nome),
      natoIl: uno.natoIl,
      scadeIl: uno.scadeIl,
      utente: utentePulito(uno.utente),
      permessi: permessiPuliti(uno.permessi),
      ...(uno.da ? { da: String(uno.da) } : {}),
    };
  }

  /** Gli inviti che valgono adesso, il piu' nuovo per primo. */
  vivi() {
    const ora = this.adesso();
    return this._scritti
      .filter((uno) => uno.scadeIl > ora)
      .sort((a, b) => b.natoIl - a.natoIl)
      .map((uno) => this._pubblico(uno));
  }

  /** L'invito vivo con questo identificativo, o `null`. */
  invito(id) {
    return this.vivi().find((uno) => uno.id === id) ?? null;
  }

  /** L'invito vivo di questo codice, o `null`. Il confronto non dice per
   * quante lettere ci si e' avvicinati. */
  diQuestoCodice(codice) {
    const sua = impronta(String(codice ?? ""));
    return this.vivi().find((uno) => stessoSegreto(impronta(uno.codice), sua)) ?? null;
  }

  /**
   * Un invito nuovo. `ore` fra una e 168 (un numero che non e' un numero vale
   * un giorno); `utente` obbligatorio; `da` chi l'ha fatto, per l'elenco.
   */
  invita({ nome, ore = 24, utente, permessi = {}, da = "" } = {}) {
    const chi = utentePulito(utente);
    if (!chi) throw new SenzaUtente("l'invito vuole un utente di Home Assistant");
    if (this.vivi().length >= INVITI_AL_MASSIMO)
      throw new TroppiInviti(
        `ci sono gia' ${INVITI_AL_MASSIMO} inviti aperti: togline uno prima di farne un altro`,
      );
    const dette = Math.round(Number(ore));
    const quante = dette >= 1 ? Math.min(ORE_AL_MASSIMO, dette) : 24;
    const ora = this.adesso();
    const nuovo = {
      id: `osp_${segnoNuovo().slice(0, 12)}`,
      codice: codiceNuovo(),
      nome: nomePulito(nome),
      natoIl: ora,
      scadeIl: ora + quante * ORA,
      utente: chi,
      permessi: permessiPuliti(permessi),
      ...(String(da || "").trim() ? { da: String(da).trim().slice(0, 60) } : {}),
    };
    /* Gli scaduti si tolgono qui, se lo spazzino non e' ancora passato. */
    this.archivio.dati.inviti = [...this._scritti.filter((uno) => uno.scadeIl > ora), nuovo];
    this.archivio.salva();
    return this._pubblico(nuovo);
  }

  /** Via un invito, vivo o scaduto. Torna se c'era. I telefoni entrati con
   * lui li toglie chi chiama, che ha in mano i fili da chiudere. */
  togli(id) {
    const prima = this._scritti;
    const dopo = prima.filter((uno) => uno.id !== id);
    if (dopo.length === prima.length) return false;
    this.archivio.dati.inviti = dopo;
    this.archivio.salva();
    return true;
  }

  /** Lo spazzino: via dal disco gli inviti scaduti, e quelli illeggibili.
   * Torna quanti ne ha tolti. */
  spazza() {
    const tutti = Array.isArray(this.archivio.dati?.inviti) ? this.archivio.dati.inviti : [];
    const ora = this.adesso();
    const restano = this._scritti.filter((uno) => uno.scadeIl > ora);
    if (restano.length === tutti.length) return 0;
    this.archivio.dati.inviti = restano;
    this.archivio.salva();
    return tutti.length - restano.length;
  }
}
