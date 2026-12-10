/* Persone e permessi, dall'app di chi amministra.
 *
 * «Chi entra in casa, e cosa puo' fare.» Finora i telefoni si vedevano e si
 * staccavano solo dalla console dell'add-on, e un ospite non c'era. Qui, dal
 * telefono di chi amministra:
 *
 *  - `ponte/persone/elenco`: i telefoni e i pannelli abbinati, ognuno col suo
 *    ruolo — amministratore, famiglia, ospite fino a quando —, gli inviti
 *    aperti, e gli utenti di Home Assistant che possono stare dietro a un
 *    ospite (quelli attivi che non amministrano);
 *  - `ponte/persone/invita`: un invito per un ospite (`ospiti.js`), col testo
 *    del QR code e il QR code gia' disegnato;
 *  - `ponte/persone/togli-invito`: via l'invito, e fuori subito i telefoni
 *    entrati con lui;
 *  - `ponte/persone/stacca`: fuori un telefono, come «Stacca» nella console.
 *
 * Tutto e' solo per chi amministra: lo dice il filo (`ponte.js`), che sa di
 * chi e' il telefono. Il ruolo «famiglia» e' l'utente di Home Assistant che
 * non amministra: il ponte non ne inventa altri, li prende da li'.
 */

import { no, si } from "./commissioni.js";
import {
  INVITI_AL_MASSIMO,
  ORE_PROPOSTE,
  PERMESSI,
  SenzaUtente,
  TELEFONI_PER_INVITO,
  TroppiInviti,
} from "./ospiti.js";
import { qrInPng } from "./qr.js";

export const COMANDI_DELLE_PERSONE = Object.freeze([
  "ponte/persone/elenco",
  "ponte/persone/invita",
  "ponte/persone/togli-invito",
  "ponte/persone/stacca",
]);

const RICONOSCIUTI = new Set(COMANDI_DELLE_PERSONE);

/** Il ruolo di un telefono: ospite se e' entrato con un invito, se no quello
 * del suo utente in Home Assistant. */
export function ruoloDi(dispositivo, utenti = []) {
  if (dispositivo?.ospite) return "ospite";
  const utente = utenti.find((uno) => uno.id === dispositivo?.utente);
  if (!utente) return dispositivo?.utente ? "sconosciuto" : "senza-utente";
  return utente.amministratore ? "amministratore" : "famiglia";
}

export class LePersone {
  constructor({
    ospiti,
    dispositivi,
    utenti,
    /* Chiude i fili di un telefono staccato (`ponte.scollega`). */
    scollega = () => {},
    /* Il testo del QR code per un codice: con il centralino e gli indirizzi
     * di casa (`unInvito` in `server.js`). */
    invitoPer = async (codice) => codice,
    registro = null,
  } = {}) {
    Object.assign(this, { ospiti, dispositivi, utenti, scollega, invitoPer });
    this.registro = registro ?? { info() {}, attenzione() {} };
  }

  riconosce(tipo) {
    return RICONOSCIUTI.has(tipo);
  }

  async rispondi(detto, { dispositivo = null, amministra = false } = {}) {
    const id = detto?.id ?? null;
    if (amministra !== true)
      return no(id, "unauthorized", "persone e permessi sono di chi amministra la casa");
    try {
      if (detto.type === "ponte/persone/elenco") return si(id, await this._elenco(dispositivo));
      if (detto.type === "ponte/persone/invita") return await this._invita(id, detto, dispositivo);
      if (detto.type === "ponte/persone/togli-invito") return this._togliInvito(id, detto);
      if (detto.type === "ponte/persone/stacca") return this._stacca(id, detto, dispositivo);
    } catch (errore) {
      this.registro.attenzione?.(`persone e permessi: ${errore?.message || errore}`);
      return no(id, "ponte_persone", "non ha funzionato");
    }
    return no(id, "unknown_command", `non conosco ${detto.type}`);
  }

  async _gliUtenti() {
    try {
      return (await this.utenti?.elenco?.()) ?? [];
    } catch (_errore) {
      return [];
    }
  }

  async _elenco(dispositivo) {
    const utenti = await this._gliUtenti();
    const nomeDi = (chi) => utenti.find((uno) => uno.id === chi)?.nome || "";
    const persone = (this.dispositivi?.elenco?.() ?? []).map((uno) => ({
      id: uno.id,
      nome: uno.nome,
      sistema: uno.sistema,
      ...(uno.modello ? { modello: uno.modello } : {}),
      ...(uno.proprietario ? { proprietario: uno.proprietario } : {}),
      natoIl: uno.natoIl,
      vistoIl: uno.vistoIl,
      ruolo: ruoloDi(uno, utenti),
      utente: nomeDi(uno.utente),
      ...(Number.isFinite(uno.finoA) ? { finoA: uno.finoA } : {}),
      ...(uno.ospite ? { ospite: uno.ospite } : {}),
      ...(uno.id === dispositivo?.id ? { questo: true } : {}),
    }));
    const inviti = (this.ospiti?.vivi?.() ?? []).map((uno) => ({
      id: uno.id,
      nome: uno.nome,
      natoIl: uno.natoIl,
      scadeIl: uno.scadeIl,
      permessi: uno.permessi,
      utente: nomeDi(uno.utente),
      telefoni: this.dispositivi?.quantiDellInvito?.(uno.id) ?? 0,
    }));
    return {
      persone,
      inviti,
      /* I posti per i telefoni, ospiti compresi (`Dispositivi.quantiDiCasa`):
       * `massimi` e' null quando il limite non c'e' (Premium). */
      posti: this._posti(),
      /* Chi puo' stare dietro a un ospite: attivo, e non amministra. */
      utenti: utenti
        .filter((uno) => uno.attivo && !uno.amministratore)
        .map((uno) => ({ id: uno.id, nome: uno.nome })),
      ore: ORE_PROPOSTE,
      permessi: PERMESSI,
      invitiAlMassimo: INVITI_AL_MASSIMO,
      telefoniPerInvito: TELEFONI_PER_INVITO,
    };
  }

  _posti() {
    const massimi = this.dispositivi?.massimi;
    const presi = this.dispositivi?.postiPresi?.() ?? 0;
    return {
      presi,
      massimi: Number.isFinite(massimi) ? massimi : null,
      liberi: Number.isFinite(massimi) ? Math.max(0, massimi - presi) : null,
    };
  }

  async _invita(id, detto, dispositivo) {
    /* Un invito che non puo' far entrare nessuno non si fa: l'ospite
     * inquadrerebbe il QR e si sentirebbe dire di no sulla porta. */
    if (this._posti().liberi === 0)
      return no(
        id,
        "posti_finiti",
        "non ci sono posti per altri telefoni: gli ospiti contano come gli altri",
      );
    const utenti = await this._gliUtenti();
    const scelto = utenti.find((uno) => uno.id === String(detto.utente || ""));
    if (!scelto || !scelto.attivo)
      return no(id, "utente_sconosciuto", "scegli un utente di Home Assistant per l'ospite");
    /* Un ospite non si mette mai dietro a chi amministra: vedrebbe e
     * potrebbe tutto quello che puo' lui. */
    if (scelto.amministratore)
      return no(
        id,
        "utente_amministratore",
        "per un ospite scegli un utente che non amministra la casa",
      );
    let invito;
    try {
      invito = this.ospiti.invita({
        nome: detto.nome,
        ore: detto.ore,
        utente: scelto.id,
        permessi: detto.permessi,
        da: dispositivo?.nome || "",
      });
    } catch (errore) {
      if (errore instanceof TroppiInviti) return no(id, "troppi_inviti", errore.message);
      if (errore instanceof SenzaUtente) return no(id, "utente_sconosciuto", errore.message);
      throw errore;
    }
    const testo = await this.invitoPer(invito.codice);
    this.registro.info?.(`invito per un ospite, fino a ${new Date(invito.scadeIl).toISOString()}`);
    return si(id, {
      invito: {
        id: invito.id,
        nome: invito.nome,
        natoIl: invito.natoIl,
        scadeIl: invito.scadeIl,
        permessi: invito.permessi,
        utente: scelto.nome,
      },
      testo,
      png: qrInPng(testo, { scala: 8 }).toString("base64"),
    });
  }

  _togliInvito(id, detto) {
    const quale = String(detto.invito || "");
    const cera = this.ospiti.togli(quale);
    const usciti = this.dispositivi?.viaGliOspiti?.(quale) ?? [];
    for (const uno of usciti) this.scollega(uno);
    if (!cera && !usciti.length) return no(id, "non_trovato", "questo invito non c'e' piu'");
    return si(id, { tolto: cera, usciti: usciti.length });
  }

  _stacca(id, detto, dispositivo) {
    const quale = String(detto.dispositivo || "");
    if (!quale) return no(id, "non_trovato", "quale telefono?");
    /* Il proprio telefono non si stacca da qui: sarebbe chiudersi fuori. */
    if (quale === dispositivo?.id)
      return no(id, "e_questo", "questo telefono non si stacca da se': usa un altro telefono");
    if (!this.dispositivi?.stacca?.(quale))
      return no(id, "non_trovato", "questo telefono non c'e' piu'");
    this.scollega(quale);
    return si(id, { staccato: quale });
  }
}
