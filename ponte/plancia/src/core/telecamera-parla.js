/* «Parla» nel popup della telecamera: le regole, senza DOM e senza rete.
 *
 * «Ho bisogno di attivare su una telecamera anche la possibilità di parlare»:
 * nell'app della marca si parla, nella plancia no. Il tasto «Parla» c'era solo
 * sul pannello a muro, per la telecamera dell'ingresso.
 *
 * Dallo stato di Home Assistant non si sa chi l'audio di ritorno ce l'ha: lo sa
 * go2rtc, e solo quando la sorgente del flusso è una che parla (per le Tapo la
 * riga `tapo://`, per le ONVIF «Profile T» l'RTSP stesso, mai una sorgente
 * `ffmpeg:`). Perciò il tasto è una scelta della telecamera, spenta di serie,
 * come «dal vivo». E quando la telecamera non ascolta, lo si capisce dalla
 * risposta di go2rtc: l'audio che noi mandiamo lui non lo riceve. */

const pulito = (valore) => String(valore ?? "").trim();

/** Se su questa telecamera si è acceso «Si può parlare». */
export function puoParlare(cam = {}) {
  const scelta = cam?.parla;
  return scelta === true || scelta === "true" || scelta === 1 || scelta === "1";
}

/**
 * Se nella risposta all'offerta c'è chi ascolta la nostra voce.
 *
 * La sezione audio della risposta deve essere accesa (porta diversa da 0) e
 * dire che riceve: `recvonly` o `sendrecv` — che è anche quello che vale quando
 * non dice niente. `sendonly` o `inactive` vogliono dire che go2rtc non ha una
 * sorgente a cui passarla: la voce partirebbe e non arriverebbe a nessuno.
 */
export function laRispostaAscolta(sdp) {
  const sezioni = pulito(sdp)
    .split(/\r?\n(?=m=)/)
    .slice(1);
  return sezioni.some((sezione) => {
    const righe = sezione.split(/\r?\n/);
    const testa = /^m=audio\s+(\d+)\s/.exec(righe[0] || "");
    if (!testa || Number(testa[1]) === 0) return false;
    return !righe.some((riga) => /^a=(inactive|sendonly)\s*$/.test(riga.trim()));
  });
}

/* Perché la voce non è partita, in una parola che il tasto sa dire. */
export const PERCHE_NON_PARLA = Object.freeze({
  SENZA_HTTPS: "senza-https",
  SENZA_MICROFONO: "senza-microfono",
  MICROFONO_NEGATO: "microfono-negato",
  NON_ASCOLTA: "non-ascolta",
  NON_SI_COLLEGA: "non-si-collega",
});

/** Dall'errore alla parola: quello che il tasto dice sotto di sé. */
export function percheNonParla(errore) {
  const nome = pulito(errore?.name);
  const detto = pulito(errore?.message);
  if (Object.values(PERCHE_NON_PARLA).includes(detto)) return detto;
  if (nome === "NotAllowedError" || nome === "SecurityError")
    return PERCHE_NON_PARLA.MICROFONO_NEGATO;
  if (nome === "NotFoundError" || nome === "NotReadableError")
    return PERCHE_NON_PARLA.SENZA_MICROFONO;
  return PERCHE_NON_PARLA.NON_SI_COLLEGA;
}
