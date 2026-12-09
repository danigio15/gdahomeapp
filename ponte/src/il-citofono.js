/* Il citofono fra i pannelli.
 *
 * «Dal pannello della cucina chiamo quello della camera dei ragazzi: a
 * tavola!» Due pannelli a muro si parlano a voce, come un interfono. La voce
 * va dritta da un tablet all'altro, nella rete di casa (WebRTC, nella
 * plancia a muro: `plancia/src/sections/il-citofono-fra-i-pannelli.js`); qui
 * c'e' solo il centralino che passa i biglietti: «ti chiamo», «rispondo»,
 * «riaggancio», con dentro come si collega la voce (l'SDP). Niente esce di
 * casa e niente si registra: il ponte non sente la voce, e dei biglietti non
 * tiene niente.
 *
 * Chi vuole ricevere chiamate si mette in ascolto (`ponte/citofono/ascolta`)
 * e resta in ascolto finche' il suo filo e' aperto: gli arrivano gli eventi
 * con lo stesso numero della richiesta, come una sottoscrizione di Home
 * Assistant. Ognuno e' un nome (quello del telefono abbinato: un pannello si
 * chiama come la sua stanza, «Salone») e un segno a caso che vale solo
 * finche' resta in ascolto: chi chiama non sa niente del dispositivo
 * dell'altro, solo come raggiungerlo.
 *
 * Solo chi e' entrato con un utente, e solo verso chi e' in ascolto. Un
 * biglietto non si inventa niente: tre cose sole, con un SDP di misura
 * ragionevole, e non piu' di qualche decina in pochi secondi.
 */

import { randomBytes } from "node:crypto";

export const COMANDO_DELL_ASCOLTO = "ponte/citofono/ascolta";
export const COMANDO_DEL_BIGLIETTO = "ponte/citofono/manda";

/* Il nome degli eventi, nella forma di Home Assistant. */
export const EVENTO_DEL_CITOFONO = "gdahome_citofono";

/* I biglietti: chiamo, rispondo, chiudo (riaggancio, rifiuto, sono occupato,
 * non ha risposto nessuno). */
export const BIGLIETTI = Object.freeze(["chiama", "risponde", "chiude"]);
export const PERCHE_SI_CHIUDE = Object.freeze([
  "riaggancia",
  "rifiutata",
  "occupato",
  "nessuna-risposta",
  "errore",
]);

/* Un SDP di una chiamata a voce sta in pochi kB; trenta bastano anche con
 * tanti candidati. */
const SDP_AL_MASSIMO = 30_000;
const NOME_AL_MASSIMO = 60;
const CHIAMATA = /^[A-Za-z0-9_-]{6,64}$/;
/* Quanti biglietti in una finestra: una chiamata ne usa tre o quattro. */
const BIGLIETTI_PER_FINESTRA = 30;
const FINESTRA = 10_000;

const no = (id, code, message) => ({
  id,
  type: "result",
  success: false,
  error: { code, message },
});
const si = (id, result) => ({ id, type: "result", success: true, result });

export class IlCitofono {
  constructor({ segno = () => randomBytes(9).toString("hex"), adesso = () => Date.now() } = {}) {
    this._segno = segno;
    this._adesso = adesso;
    /* Chi e' in ascolto: segno → { filo, id, nome, manda, biglietti } */
    this._orecchi = new Map();
  }

  riconosce(tipo) {
    return tipo === COMANDO_DELL_ASCOLTO || tipo === COMANDO_DEL_BIGLIETTO;
  }

  /** Se `detto` e' la disdetta dell'ascolto di questo filo
   * (`unsubscribe_events` col numero dell'ascolto): la pagina che se ne va. */
  eLaSuaDisdetta(filo, detto) {
    if (detto?.type !== "unsubscribe_events") return false;
    const mio = this._orecchioDi(filo);
    return Boolean(mio) && mio.orecchio.id === detto.subscription;
  }

  /** Quanti sono in ascolto adesso. */
  get inAscolto() {
    return this._orecchi.size;
  }

  _orecchioDi(filo) {
    for (const [chi, orecchio] of this._orecchi)
      if (orecchio.filo === filo) return { chi, orecchio };
    return null;
  }

  _elenco(tranne = "") {
    return [...this._orecchi]
      .filter(([chi]) => chi !== tranne)
      .map(([chi, { nome }]) => ({ chi, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "it"));
  }

  _evento(orecchio, data) {
    try {
      orecchio.manda({
        id: orecchio.id,
        type: "event",
        event: { event_type: EVENTO_DEL_CITOFONO, data },
      });
    } catch (_errore) {
      /* Un filo che non scrive piu' se ne andra' da solo. */
    }
  }

  /* A tutti gli altri: chi c'e' adesso. */
  _diciChiCE() {
    for (const [chi, orecchio] of this._orecchi)
      this._evento(orecchio, { cosa: "elenco", altri: this._elenco(chi) });
  }

  /**
   * Un comando dal filo di un telefono o di un pannello. `manda` scrive su
   * quel filo; `filo` e' il filo stesso, per sapere chi e' chi e per
   * lasciarlo andare quando si chiude.
   */
  rispondi(detto, { filo, dispositivo, manda } = {}) {
    const id = detto?.id ?? null;
    if (!filo || typeof manda !== "function" || !String(dispositivo?.utente || "").trim())
      return no(id, "unauthorized", "il citofono lo usa chi e' entrato");
    if (detto?.type === COMANDO_DELL_ASCOLTO)
      return this._ascolta(id, detto, filo, dispositivo, manda);
    if (detto?.type === COMANDO_DEL_BIGLIETTO) return this._manda(id, detto, filo);
    if (this.eLaSuaDisdetta(filo, detto)) {
      this.lascia(filo);
      return si(id, null);
    }
    return no(id, "unknown_command", `non conosco ${detto?.type}`);
  }

  _ascolta(id, detto, filo, dispositivo, manda) {
    const gia = this._orecchioDi(filo);
    /* Lo stesso filo che si rimette in ascolto (la pagina ricaricata): vale
     * l'ultimo numero, il segno resta. */
    const chi = gia?.chi ?? this._segno();
    const nome =
      String(dispositivo?.nome || detto?.nome || "")
        .trim()
        .slice(0, NOME_AL_MASSIMO) || "Pannello";
    this._orecchi.set(chi, {
      filo,
      id,
      nome,
      manda,
      biglietti: gia?.orecchio.biglietti ?? [],
    });
    const risposta = si(id, { io: chi, nome, altri: this._elenco(chi) });
    /* Prima la risposta, poi l'elenco a tutti. Anche a chi entra: dentro la
     * cornice di Home Assistant una sottoscrizione risponde solo «fatto», e
     * chi c'e' lo sa dall'evento. */
    queueMicrotask(() => {
      for (const [altro, orecchio] of this._orecchi)
        this._evento(orecchio, { cosa: "elenco", altri: this._elenco(altro) });
    });
    return risposta;
  }

  _manda(id, detto, filo) {
    const mio = this._orecchioDi(filo);
    if (!mio) return no(id, "not_listening", "prima ci si mette in ascolto");
    const cosa = String(detto?.cosa || "");
    if (!BIGLIETTI.includes(cosa)) return no(id, "invalid_format", "biglietto sconosciuto");
    const chiamata = String(detto?.chiamata || "");
    if (!CHIAMATA.test(chiamata)) return no(id, "invalid_format", "chiamata senza un segno buono");
    const sdp = detto?.sdp;
    if (cosa !== "chiude" && (typeof sdp !== "string" || !sdp || sdp.length > SDP_AL_MASSIMO))
      return no(id, "invalid_format", "manca come collegare la voce");
    const altro = this._orecchi.get(String(detto?.a || ""));
    if (!altro || altro.filo === filo) return no(id, "not_found", "non e' in ascolto");
    /* Non piu' di tanti biglietti in pochi secondi. */
    const adesso = this._adesso();
    const biglietti = mio.orecchio.biglietti.filter((quando) => adesso - quando < FINESTRA);
    if (biglietti.length >= BIGLIETTI_PER_FINESTRA)
      return no(id, "too_many", "troppi biglietti, piano");
    biglietti.push(adesso);
    mio.orecchio.biglietti = biglietti;
    const perche = String(detto?.perche || "");
    this._evento(altro, {
      cosa,
      chiamata,
      dal: { chi: mio.chi, nome: mio.orecchio.nome },
      ...(cosa === "chiude"
        ? { perche: PERCHE_SI_CHIUDE.includes(perche) ? perche : "riaggancia" }
        : { sdp }),
    });
    return si(id, { consegnato: true });
  }

  /** Il filo si e' chiuso: chi era in ascolto non c'e' piu', e gli altri lo
   * sanno (una chiamata con lui finisce li'). */
  lascia(filo) {
    const mio = this._orecchioDi(filo);
    if (!mio) return false;
    this._orecchi.delete(mio.chi);
    this._diciChiCE();
    return true;
  }
}
