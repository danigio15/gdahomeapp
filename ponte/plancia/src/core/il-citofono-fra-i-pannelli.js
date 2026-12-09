/* Il citofono fra i pannelli, dal lato del pannello.
 *
 * «Dalla cucina chiamo la camera dei ragazzi: a tavola!» Un pannello a muro
 * chiama un altro pannello di casa e ci si parla a voce, come un interfono.
 * La voce va dritta da un tablet all'altro, nella rete di casa (WebRTC); il
 * ponte fa solo da centralino e passa i biglietti — «ti chiamo», «rispondo»,
 * «riaggancio» — fra chi e' in ascolto (`ponte/src/il-citofono.js`).
 *
 * Qui c'e' la chiamata, senza DOM: chi la usa da' il modo di ascoltare e di
 * chiedere al ponte, il microfono, la connessione WebRTC e dove far sentire
 * la voce dell'altro, e viene avvisato a ogni cambio (`quandoCambia`). Le
 * parole e lo schermo li mette la plancia a muro.
 *
 * Una chiamata alla volta: chi chiama un pannello gia' al telefono si sente
 * dire «occupato». Nessuno risponde in trenta secondi: si chiude da sola. La
 * voce passa solo dopo «Rispondi»: un pannello non apre mai il microfono da
 * solo.
 */

export const COMANDO_DELL_ASCOLTO = "ponte/citofono/ascolta";
export const COMANDO_DEL_BIGLIETTO = "ponte/citofono/manda";
export const EVENTO_DEL_CITOFONO = "gdahome_citofono";

/** Quanto squilla una chiamata senza risposta. */
export const SQUILLA_AL_MASSIMO = 30_000;
/** Quanto resta a schermo «Non risponde», «Occupato», «Chiamata finita». */
export const FINITA_SI_VEDE = 2_500;
/* Quanto si aspetta che il tablet trovi le sue strade (i candidati ICE): in
 * casa bastano pochi decimi di secondo. */
const ATTESA_DELLE_STRADE = 2_500;
/* Una connessione «disconnessa» puo' tornare da sola (il Wi-Fi che
 * singhiozza): la si aspetta un poco prima di chiudere. */
const ATTESA_DELLA_VOCE = 6_000;

/** Un segno nuovo per una chiamata. */
export function segnoDellaChiamata(caso = Math.random) {
  const lettere = "abcdefghijklmnopqrstuvwxyz0123456789";
  let segno = "";
  for (let i = 0; i < 16; i++) segno += lettere[Math.floor(caso() * lettere.length)];
  return segno;
}

/** Quanto dura la chiamata, a parole: «0:08», «12:40», «1:02:05». */
export function durataDellaChiamata(ms) {
  const secondi = Math.max(0, Math.floor(Number(ms) / 1000) || 0);
  const ore = Math.floor(secondi / 3600);
  const minuti = Math.floor((secondi % 3600) / 60);
  const resto = String(secondi % 60).padStart(2, "0");
  return ore ? `${ore}:${String(minuti).padStart(2, "0")}:${resto}` : `${minuti}:${resto}`;
}

/* Aspetta che la connessione abbia raccolto le sue strade, o che passi
 * l'attesa: l'SDP parte intero, senza mandare i candidati uno per uno. */
function stradeRaccolte(pc, attesa, aspetta, smetti) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((fatto) => {
    let finito = false;
    const fine = () => {
      if (finito) return;
      finito = true;
      smetti(orologio);
      pc.removeEventListener?.("icegatheringstatechange", controlla);
      fatto();
    };
    const controlla = () => {
      if (pc.iceGatheringState === "complete") fine();
    };
    const orologio = aspetta(fine, attesa);
    pc.addEventListener?.("icegatheringstatechange", controlla);
  });
}

export class IlCitofonoDelPannello {
  constructor({
    ascolta,
    chiedi,
    connessione,
    microfono,
    voce = () => {},
    quandoCambia = () => {},
    adesso = () => Date.now(),
    aspetta = (cosa, quanto) => setTimeout(cosa, quanto),
    smettiDiAspettare = (segno) => clearTimeout(segno),
    nuovoSegno = () => segnoDellaChiamata(),
  } = {}) {
    Object.assign(this, { ascolta, chiedi, connessione, microfono, voce, quandoCambia, adesso });
    this._aspetta = aspetta;
    this._smetti = smettiDiAspettare;
    this._nuovoSegno = nuovoSegno;
    this.acceso = false;
    this.nome = "";
    /* Chi sono io per il centralino, e chi altro e' in ascolto. */
    this.io = null;
    this.altri = [];
    this.ascolto = null;
    /* La chiamata: `null`, o { stato, con, segno, dal, muto, perche }.
     * stato: chiamo · squilla · collego · in-linea · finita. */
    this.chiamata = null;
  }

  _cambia() {
    try {
      this.quandoCambia(this);
    } catch (_errore) {}
  }

  /** In ascolto, col nome che si vuole dare (il ponte usa quello del
   * pannello abbinato, se lo sa). Una volta sola: per rifarlo, `riascolta`. */
  accendi(nome = "") {
    this.nome = String(nome || "");
    if (this.acceso) return;
    this.acceso = true;
    this._ascolta();
  }

  _ascolta() {
    try {
      this.ascolto = this.ascolta(
        { type: COMANDO_DELL_ASCOLTO, ...(this.nome ? { nome: this.nome } : {}) },
        (messaggio) => this.gestisci(messaggio),
      );
    } catch (_errore) {
      this.ascolto = null;
    }
  }

  /** Il filo e' cambiato (la plancia si e' ricollegata): ci si rimette in
   * ascolto sul nuovo. */
  riascolta() {
    if (!this.acceso) return;
    try {
      this.ascolto?.chiudi?.();
    } catch (_errore) {}
    this._ascolta();
  }

  spegni() {
    if (!this.acceso) return;
    this.riaggancia();
    this.acceso = false;
    try {
      this.ascolto?.chiudi?.();
    } catch (_errore) {}
    this.ascolto = null;
    this.io = null;
    this.altri = [];
    this.chiamata = null;
    this._cambia();
  }

  /** Se e' in corso qualcosa: una chiamata che squilla, che parte o in linea. */
  get occupato() {
    return Boolean(this.chiamata && this.chiamata.stato !== "finita");
  }

  /** Quello che arriva dal ponte: la risposta all'ascolto, poi gli eventi. */
  gestisci(messaggio) {
    if (messaggio?.type === "result") {
      if (messaggio.success && messaggio.result) {
        this.io = messaggio.result.io ?? null;
        this.altri = Array.isArray(messaggio.result.altri) ? messaggio.result.altri : [];
        this._cambia();
      }
      return;
    }
    if (messaggio?.type !== "event") return;
    if (messaggio.event?.event_type !== EVENTO_DEL_CITOFONO) return;
    const d = messaggio.event.data || {};
    if (d.cosa === "elenco") {
      this.altri = Array.isArray(d.altri) ? d.altri : [];
      /* Quello con cui si parlava non c'e' piu': la chiamata e' finita. */
      const c = this.chiamata;
      if (c && c.stato !== "finita" && !this.altri.some((uno) => uno.chi === c.con.chi))
        this._finisci("riaggancia");
      this._cambia();
      return;
    }
    const c = this.chiamata;
    if (d.cosa === "chiama") {
      this._squilla(d);
      return;
    }
    if (!c || c.segno !== d.chiamata) return;
    if (d.cosa === "risponde" && c.stato === "chiamo") {
      this._risposto(c, d.sdp);
      return;
    }
    if (d.cosa === "chiude") this._finisci(d.perche || "riaggancia");
  }

  _biglietto(a, cosa, segno, dati = {}) {
    return Promise.resolve().then(() =>
      this.chiedi({ type: COMANDO_DEL_BIGLIETTO, a, cosa, chiamata: segno, ...dati }),
    );
  }

  /* La connessione della voce, col microfono gia' dentro. */
  async _laVoce(c) {
    const microfono = await this.microfono();
    if (this.chiamata !== c) {
      for (const traccia of microfono?.getTracks?.() || []) traccia.stop();
      throw new Error("chiusa");
    }
    c.microfono = microfono;
    const pc = this.connessione();
    c.pc = pc;
    for (const traccia of microfono?.getTracks?.() || []) pc.addTrack(traccia, microfono);
    pc.ontrack = (evento) => {
      if (this.chiamata === c) this.voce(evento.streams?.[0] || null);
    };
    pc.onconnectionstatechange = () => this._comeVa(c);
    return pc;
  }

  _comeVa(c) {
    if (this.chiamata !== c) return;
    const stato = c.pc?.connectionState;
    if (stato === "failed") {
      this._finisci("errore", { manda: true });
      return;
    }
    if (stato === "disconnected") {
      this._smetti(c.attesaDellaVoce);
      c.attesaDellaVoce = this._aspetta(() => {
        if (this.chiamata === c && c.pc?.connectionState !== "connected")
          this._finisci("errore", { manda: true });
      }, ATTESA_DELLA_VOCE);
    }
  }

  async _sdpPronto(pc) {
    await stradeRaccolte(pc, ATTESA_DELLE_STRADE, this._aspetta, this._smetti);
    return pc.localDescription?.sdp || "";
  }

  /** Chiama un altro pannello. `false` se non si puo' (gia' al telefono, o
   * quello non e' in ascolto). */
  async chiama(chi) {
    if (!this.acceso || this.occupato) return false;
    const con = this.altri.find((uno) => uno.chi === chi);
    if (!con) return false;
    const c = { stato: "chiamo", con, segno: this._nuovoSegno(), dal: this.adesso(), muto: false };
    this.chiamata = c;
    this._cambia();
    try {
      const pc = await this._laVoce(c);
      await pc.setLocalDescription(await pc.createOffer());
      const sdp = await this._sdpPronto(pc);
      if (this.chiamata !== c) return false;
      await this._biglietto(con.chi, "chiama", c.segno, { sdp });
      if (this.chiamata !== c) return false;
      c.orologio = this._aspetta(() => {
        if (this.chiamata === c && c.stato === "chiamo")
          this._finisci("nessuna-risposta", { manda: true });
      }, SQUILLA_AL_MASSIMO);
      return true;
    } catch (_errore) {
      if (this.chiamata === c) this._finisci("errore", { manda: true });
      return false;
    }
  }

  async _risposto(c, sdp) {
    this._smetti(c.orologio);
    c.stato = "collego";
    this._cambia();
    try {
      await c.pc.setRemoteDescription({ type: "answer", sdp: String(sdp || "") });
      if (this.chiamata !== c) return;
      c.stato = "in-linea";
      c.dal = this.adesso();
      this._cambia();
    } catch (_errore) {
      if (this.chiamata === c) this._finisci("errore", { manda: true });
    }
  }

  _squilla(d) {
    const dal = d.dal || {};
    if (!dal.chi || !d.chiamata) return;
    if (this.occupato) {
      this._biglietto(dal.chi, "chiude", d.chiamata, { perche: "occupato" }).catch(() => {});
      return;
    }
    const c = {
      stato: "squilla",
      entrante: true,
      con: { chi: dal.chi, nome: String(dal.nome || "") },
      segno: d.chiamata,
      offerta: String(d.sdp || ""),
      dal: this.adesso(),
      muto: false,
    };
    this.chiamata = c;
    c.orologio = this._aspetta(() => {
      if (this.chiamata === c && c.stato === "squilla") this._finisci("nessuna-risposta");
    }, SQUILLA_AL_MASSIMO);
    this._cambia();
  }

  /** Risponde alla chiamata che squilla: solo adesso si apre il microfono. */
  async rispondi() {
    const c = this.chiamata;
    if (c?.stato !== "squilla") return false;
    this._smetti(c.orologio);
    c.stato = "collego";
    this._cambia();
    try {
      const pc = await this._laVoce(c);
      await pc.setRemoteDescription({ type: "offer", sdp: c.offerta });
      await pc.setLocalDescription(await pc.createAnswer());
      const sdp = await this._sdpPronto(pc);
      if (this.chiamata !== c) return false;
      await this._biglietto(c.con.chi, "risponde", c.segno, { sdp });
      if (this.chiamata !== c) return false;
      c.stato = "in-linea";
      c.dal = this.adesso();
      this._cambia();
      return true;
    } catch (_errore) {
      if (this.chiamata === c) this._finisci("errore", { manda: true });
      return false;
    }
  }

  /** Non rispondo. */
  rifiuta() {
    if (this.chiamata?.stato !== "squilla") return;
    this._finisci("rifiutata", { manda: true });
  }

  /** Chiudo io: in uscita, in linea, o mentre squilla. */
  riaggancia() {
    if (!this.occupato) return;
    this._finisci(this.chiamata.stato === "squilla" ? "rifiutata" : "riaggancia", {
      manda: true,
    });
  }

  /** Il microfono spento o acceso, senza chiudere. */
  muto() {
    const c = this.chiamata;
    if (c?.stato !== "in-linea") return;
    c.muto = !c.muto;
    for (const traccia of c.microfono?.getAudioTracks?.() || c.microfono?.getTracks?.() || [])
      traccia.enabled = !c.muto;
    this._cambia();
  }

  _finisci(perche, { manda = false } = {}) {
    const c = this.chiamata;
    if (!c || c.stato === "finita") return;
    if (manda) this._biglietto(c.con.chi, "chiude", c.segno, { perche }).catch(() => {});
    this._smetti(c.orologio);
    this._smetti(c.attesaDellaVoce);
    try {
      c.pc?.close?.();
    } catch (_errore) {}
    for (const traccia of c.microfono?.getTracks?.() || []) traccia.stop();
    this.voce(null);
    const finita = {
      stato: "finita",
      entrante: Boolean(c.entrante),
      con: c.con,
      segno: c.segno,
      perche,
      dal: this.adesso(),
    };
    this.chiamata = finita;
    this._aspetta(() => {
      if (this.chiamata === finita) {
        this.chiamata = null;
        this._cambia();
      }
    }, FINITA_SI_VEDE);
    this._cambia();
  }
}
