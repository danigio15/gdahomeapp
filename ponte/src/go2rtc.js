/* go2rtc: il video di una telecamera dritto da lui a chi guarda.
 *
 * «Telecamere nella plancia: falle prendere direttamente da go2rtc invece che
 * dalle entita' telecamera di Home Assistant. Cosi' il video non passa ne' da
 * Home Assistant ne' dal Supervisor.»
 *
 * Il video di una telecamera, chiesto a Home Assistant, fa un giro lungo:
 * l'offerta WebRTC entra dal filo, la tratta Home Assistant, e per chi non
 * negozia c'e' il proxy — fotogrammi presi da Home Assistant e rimandati
 * attraverso il Supervisor, uno per uno, per ogni tessera accesa. Chi ha un
 * go2rtc suo in casa quel giro non lo deve fare: go2rtc il video lo da' da
 * solo, a chiunque glielo chieda in WebRTC.
 *
 * Quello che la pagina NON puo' fare e' chiederglielo da se'. go2rtc, com'e'
 * appena installato, alla trattativa risponde solo se arriva dalla sua stessa
 * origine (`api: origin` vuoto: il WebSocket di un'altra pagina lo chiude, e
 * alle chiamate HTTP non mette le intestazioni che un browser vuole per
 * leggerne la risposta). Chiedere a chi installa di aprirlo a tutte le origini
 * vorrebbe dire togliere una protezione per avere un video.
 *
 * Quindi la trattativa la fa il ponte, e SOLO la trattativa: la pagina gli
 * consegna la sua offerta, lui la porta a go2rtc (`POST /api/webrtc?src=…`) e
 * riporta indietro la risposta. Sono due testi di qualche riga. Il video poi
 * viaggia fra chi guarda e go2rtc, senza passare da qui, da Home Assistant o
 * dal Supervisor.
 *
 * Tre cose restano com'erano.
 *
 *   · CHI VEDE COSA. Il flusso lo sceglie il ponte dall'entita', non la
 *     pagina dal nome: una pagina non puo' chiedere un flusso qualunque di
 *     go2rtc, solo quello di una telecamera che a chi guarda si mostra
 *     (`commissioni.js`, le stesse quattro promesse delle altre strade).
 *   · IL PONTE NON TIENE NIENTE. L'offerta e la risposta passano e basta:
 *     non si scrivono, non finiscono nei registri.
 *   · QUANDO NON SI ARRIVA A go2rtc — da fuori casa, o con go2rtc spento —
 *     la pagina torna alla strada di prima, quella di Home Assistant.
 *
 * Dov'e' go2rtc lo dice chi installa, una volta, nella scheda dell'add-on.
 * Vuoto vuol dire spento, ed e' com'era prima di questo file.
 */

/** Per quanto si tiene l'elenco dei flussi: cambia quando chi installa tocca go2rtc. */
export const ELENCO_PER = 60_000;
/** E per quanto si tiene un elenco che non e' arrivato, prima di richiederlo. */
export const SILENZIO_PER = 15_000;
/** Quanto si aspetta go2rtc: deve prima collegarsi alla telecamera. */
export const ATTESA_DELL_ELENCO = 4_000;
export const ATTESA_DELLA_RISPOSTA = 8_000;
/** Un'offerta WebRTC sta in qualche migliaio di caratteri: di piu' non e' un'offerta. */
export const OFFERTA_MASSIMA = 64 * 1024;

export class Go2rtcNo extends Error {
  constructor(codice, messaggio) {
    super(messaggio || codice);
    this.name = "Go2rtcNo";
    this.code = codice;
  }
}

/**
 * L'indirizzo scritto nella scheda, messo in ordine.
 *
 * Chi scrive mette quello che ha davanti: `192.0.2.10:1984`, oppure
 * `http://go2rtc.local:1984/`, oppure con nome e parola se il suo go2rtc li
 * chiede. Torna la base senza barra finale e l'intestazione con cui
 * presentarsi, o `null` se non e' un indirizzo: e allora go2rtc e' spento, che
 * e' meglio di un ponte che chiama un posto a caso.
 */
export function indirizzoDiGo2rtc(scritto) {
  let testo = String(scritto ?? "").trim();
  if (!testo) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(testo)) testo = `http://${testo}`;
  let dove;
  try {
    dove = new URL(testo);
  } catch (_errore) {
    return null;
  }
  if (dove.protocol !== "http:" && dove.protocol !== "https:") return null;
  if (!dove.hostname) return null;
  const intestazioni = {};
  if (dove.username || dove.password) {
    const chi = `${decodeURIComponent(dove.username)}:${decodeURIComponent(dove.password)}`;
    intestazioni.authorization = `Basic ${Buffer.from(chi, "utf8").toString("base64")}`;
  }
  const via = dove.pathname.replace(/\/+$/, "");
  return { base: `${dove.protocol}//${dove.host}${via}`, intestazioni };
}

/**
 * Quale flusso di go2rtc e' questa telecamera.
 *
 * Prima il nome che chi configura ha scritto nella scheda Telecamere («Nome
 * stream go2rtc»), in una plancia che chi chiede vede. Poi il nome
 * dell'entita' — `camera.cancello` che in go2rtc si chiama `cancello`, o
 * proprio `camera.cancello` — che e' come li chiama quasi chiunque. Qui
 * indovinare non costa un'attesa a nessuno: un nome vale solo se go2rtc quel
 * flusso ce l'ha davvero, e l'elenco e' gia' in mano.
 *
 * Un nome indovinato non si usa se una plancia lo ha scritto per UN'ALTRA
 * telecamera (`diChi`, nome → le telecamere per cui e' scritto): `camera.giardino` non deve aprire il flusso
 * «giardino» che qualcuno ha dato a una telecamera riservata.
 *
 * Torna il nome, o `""` se go2rtc questa telecamera non ce l'ha.
 */
export function flussoDellaTelecamera(entita, { flussi, dichiarati = null, diChi = null } = {}) {
  const id = String(entita ?? "")
    .trim()
    .toLowerCase();
  if (!/^camera\.[a-z0-9_]+$/.test(id) || !(flussi instanceof Set) || !flussi.size) return "";
  for (const nome of dichiarati?.get?.(id) || []) if (flussi.has(nome)) return nome;
  for (const nome of [id.slice("camera.".length), id]) {
    if (eDiUnAltra(diChi?.get?.(nome), id)) continue;
    if (flussi.has(nome)) return nome;
  }
  return "";
}

/* Se quel nome qualcuno l'ha scritto per una telecamera che non e' questa. */
function eDiUnAltra(scrittoPer, entita) {
  if (!scrittoPer) return false;
  for (const una of scrittoPer) if (una !== entita) return true;
  return false;
}

/**
 * I nomi dei flussi scritti nelle plance, telecamera per telecamera.
 *
 * `valori` e' la configurazione di una plancia com'e' sul disco: la scheda
 * Telecamere sta in `cd_cameras`, un elenco (o il suo testo JSON). Torna le
 * coppie `[entita', nome]` di chi il nome l'ha scritto.
 */
export function flussiScritti(valori) {
  let elenco = valori?.cd_cameras;
  if (typeof elenco === "string") {
    try {
      elenco = JSON.parse(elenco);
    } catch (_errore) {
      elenco = null;
    }
  }
  if (!Array.isArray(elenco)) return [];
  const coppie = [];
  for (const una of elenco) {
    if (!una || typeof una !== "object") continue;
    const entita = String(una.entity || una.camera_entity || una.cam || "")
      .trim()
      .toLowerCase();
    const nome = String(una.stream || "").trim();
    if (entita && nome) coppie.push([entita, nome]);
  }
  return coppie;
}

export class Go2rtc {
  /**
   * @param {object} dati
   * @param {string} dati.indirizzo quello scritto nella scheda dell'add-on
   * @param {Function} dati.scarica la chiamata HTTP (`scaricaDavvero`)
   */
  constructor({ indirizzo = "", scarica = null, registro = null, adesso = Date.now } = {}) {
    this.dove = indirizzoDiGo2rtc(indirizzo);
    this.scarica = scarica;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {} };
    this.adesso = adesso;
    this._elenco = null;
    this._inArrivo = null;
    /* Uno scritto che non e' un indirizzo si dice una volta, all'avvio: chi
     * l'ha scritto guarda il registro per capire perche' non cambia niente. */
    if (String(indirizzo ?? "").trim() && !this.dove)
      this.registro.attenzione("go2rtc: quello scritto nella scheda non e' un indirizzo");
  }

  get acceso() {
    return Boolean(this.dove && typeof this.scarica === "function");
  }

  /** I nomi dei flussi che go2rtc ha adesso. Non cade mai: senza elenco, nessuno. */
  async flussi() {
    if (!this.acceso) return new Set();
    const ora = this.adesso();
    if (this._elenco && ora < this._elenco.finoA) return this._elenco.nomi;
    this._inArrivo ||= this._chiediLElenco().finally(() => {
      this._inArrivo = null;
    });
    return this._inArrivo;
  }

  async _chiediLElenco() {
    let nomi = new Set();
    let riuscito = false;
    try {
      const { stato, corpo } = await this.scarica({
        url: `${this.dove.base}/api/streams`,
        metodo: "GET",
        intestazioni: { ...this.dove.intestazioni, accept: "application/json" },
        attesa: ATTESA_DELL_ELENCO,
      });
      if (stato === 200) {
        const letto = JSON.parse(Buffer.from(corpo).toString("utf8"));
        if (letto && typeof letto === "object" && !Array.isArray(letto)) {
          nomi = new Set(Object.keys(letto));
          riuscito = true;
        }
      }
      if (!riuscito) this._avvisa(`go2rtc ha risposto ${stato} all'elenco dei flussi`);
    } catch (errore) {
      this._avvisa(`go2rtc non risponde: ${errore?.message || errore}`);
    }
    if (riuscito) this._zitto = false;
    this._elenco = { nomi, finoA: this.adesso() + (riuscito ? ELENCO_PER : SILENZIO_PER) };
    return nomi;
  }

  /* Un go2rtc spento si dice una volta, non a ogni minuto che resta spento. */
  _avvisa(frase) {
    if (this._zitto) return;
    this._zitto = true;
    this.registro.attenzione(frase);
  }

  /**
   * La risposta di go2rtc all'offerta di chi guarda, per il flusso `nome`.
   *
   * `nome` lo ha scelto il ponte dall'elenco (`flussoDellaTelecamera`): go2rtc,
   * a un nome che sembra un indirizzo, il flusso lo crea al volo — e allora
   * qui non entra niente che arrivi dalla pagina.
   */
  async rispondi(nome, offerta) {
    if (!this.acceso) throw new Go2rtcNo("go2rtc-spento", "go2rtc non e' configurato");
    const sdp = typeof offerta === "string" ? offerta : "";
    if (!sdp.startsWith("v=0") || sdp.length > OFFERTA_MASSIMA)
      throw new Go2rtcNo("invalid_format", "quella non e' un'offerta");
    let risposta;
    try {
      risposta = await this.scarica({
        url: `${this.dove.base}/api/webrtc?src=${encodeURIComponent(nome)}`,
        metodo: "POST",
        intestazioni: {
          ...this.dove.intestazioni,
          "content-type": "application/json",
          accept: "application/json",
        },
        corpo: Buffer.from(JSON.stringify({ type: "offer", sdp }), "utf8"),
        massimo: OFFERTA_MASSIMA * 2,
        attesa: ATTESA_DELLA_RISPOSTA,
      });
    } catch (errore) {
      throw new Go2rtcNo("go2rtc-non-risponde", String(errore?.message || "go2rtc non risponde"));
    }
    if (risposta.stato === 404) {
      /* Il flusso non c'e' piu': l'elenco in mano e' vecchio. */
      this._elenco = null;
      throw new Go2rtcNo("not_found", "go2rtc non ha piu' quel flusso");
    }
    let letto = null;
    try {
      letto = JSON.parse(Buffer.from(risposta.corpo).toString("utf8"));
    } catch (_errore) {}
    const answer = typeof letto?.sdp === "string" ? letto.sdp : "";
    if (risposta.stato < 200 || risposta.stato >= 300 || !answer.startsWith("v=0"))
      throw new Go2rtcNo("go2rtc-ha-detto-no", `go2rtc ha risposto ${risposta.stato}`);
    return answer;
  }
}
