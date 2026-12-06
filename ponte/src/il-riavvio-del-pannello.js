/* Il riavvio di un pannello a muro, seguito fino a quando e' tornato.
 *
 * «Metti qualcosa che quando si riavvia fa capire quando si e' riavviato.»
 * Prima il tasto «Riavvia» mandava il comando, aspettava di vedere il pannello
 * spegnersi e diceva «torna fra un paio di minuti»: da li' in poi la console
 * non sapeva piu' niente, e chi guardava il pannello nero non sapeva se
 * aspettare ancora o staccare la corrente. Adesso il riavvio e' un lavoro come
 * gli altri (`pannelli.js`), con tre fasi che seguono il pannello vero:
 *
 *  1. «Si spegne»: il comando parte e si guarda che il pannello vada giu'
 *     davvero — ADB che smette di rispondere, o `/proc/uptime` che riparte da
 *     capo quando ADB non cade abbastanza in fretta da vederlo (lo fa
 *     `Installatore._riavvia`, che qui dice anche come l'ha visto).
 *  2. «Android si accende»: ADB torna e `sys.boot_completed` e' 1. Insieme si
 *     legge da quanto e' acceso: un «1» detto da un pannello acceso da prima
 *     del tasto e' il vecchio avvio, non quello nuovo, e non conta.
 *  3. «GdAHome si apre»: il pannello e' tornato quando la sua app, GdAHome
 *     Muro, si e' **ricollegata alla casa** dopo l'accensione. Questo non lo
 *     chiede al pannello: lo sa il ponte, che vede entrare i fili
 *     (`Ponte.comeECollegato`, con l'ora in cui il filo e' entrato) e i
 *     dispositivi che bussano col loro segno (`dispositivi.elenco()`,
 *     `vistoIl`). Un filo entrato dopo che il pannello si e' acceso non puo'
 *     essere quello di prima: e' l'app che e' ripartita e ha trovato la casa,
 *     cioe' quello che chi riavvia vuole sapere. La riga «GdAHome Muro: la
 *     plancia si vede» del registro del pannello sarebbe piu' vicina a «si
 *     vede», ma esce anche alla scadenza del velo (`plancia_vera.dart`), il
 *     registro gira e si perde, e leggerla vorrebbe dire un `logcat` sul
 *     pannello ogni due secondi: il filo e' gratis e non sbaglia.
 *
 * Ogni fase ha tre minuti. Se non arriva, il lavoro si ferma con una frase
 * che dice dove (Android che non risponde, l'app che non si ricollega) e cosa
 * fare, e la console resta libera. Fra un controllo e l'altro si aspettano un
 * paio di secondi: niente comandi a raffica sul pannello, e nessuna scrittura.
 *
 * Il tempo e il sonno si iniettano (`adesso`, `dorme`): le prove li fanno
 * finti e un riavvio di cinquanta secondi dura un istante. */

/* Quanto ci mette di solito, in secondi dal tasto: spento, Android pronto,
 * GdAHome collegato alla casa. Misurato sul NSPanel Pro 120: Android pronto
 * a ~22 s dall'accensione e la plancia a schermo a ~45-48 s, piu' i secondi
 * che il pannello ci mette a spegnersi. Serve alla barra, che avanza col
 * tempo anche fra un controllo e l'altro; un pannello che ha gia' fatto un
 * riavvio seguito usa i suoi tempi (`stimaDelPannello`). */
export const STIMA_DEL_RIAVVIO = Object.freeze({ spento: 5, android: 27, tornato: 50 });

/* Quanto si aspetta una fase prima di dire che si e' fermata. */
export const SCADENZA_DI_UNA_FASE = 3 * 60_000;

/* Ogni quanto si guarda il pannello. */
export const PAUSA_DEI_CONTROLLI = 2_500;

/* Le fasi, nell'ordine. `tornato` e `fermo` sono la fine. */
export const FASI = Object.freeze(["spegne", "android", "app"]);

/* Le frasi di quando una fase non arriva: dove si e' fermato, e cosa fare.
 * La console le dice nelle sue due lingue; queste vanno nel lavoro, nel
 * registro e a chi chiede dal pannello. */
export const FERMO = Object.freeze({
  spegne:
    "Il pannello non si e' spento: risponde ancora acceso come prima. Riprova, o staccalo un attimo dalla corrente.",
  android:
    "Android non risponde ancora dopo 3 minuti: controlla che il pannello sia acceso e sulla rete di casa. Se lo schermo resta nero, staccalo dalla corrente per qualche secondo.",
  app: "Android e' acceso, ma GdAHome non si e' ricollegato alla casa dopo 3 minuti: guarda il pannello. Se e' fermo sul logo, riavvialo di nuovo; se mostra la plancia, controlla che arrivi a Home Assistant.",
});

/* La stima di un pannello: i suoi tempi dell'ultima volta, se ci sono e
 * hanno senso, se no quelli misurati. */
export function stimaDelPannello(pannello) {
  const ultimo = pannello?.ultimoRiavvio;
  const t = Number(ultimo?.tornato);
  if (!Number.isFinite(t) || t <= 0 || t > 600) return { ...STIMA_DEL_RIAVVIO, suoi: false };
  const giusto = (n, dentro) =>
    Number.isFinite(Number(n)) && Number(n) > 0 && Number(n) < dentro ? Number(n) : null;
  /* Se manca un pezzo, si tiene la stessa proporzione dei tempi misurati. */
  const android = giusto(ultimo.android, t) ?? (t * STIMA_DEL_RIAVVIO.android) / 50;
  const spento =
    giusto(ultimo.spento, android) ?? Math.min(android / 2, (t * STIMA_DEL_RIAVVIO.spento) / 50);
  return { spento, android, tornato: t, suoi: true };
}

/* Lo stato di un riavvio: in che fase e', quando e' cominciata ognuna, e
 * quanto e' durato. `vista()` e' quello che va alla console. */
export class IlRiavvio {
  constructor({ adesso = () => Date.now(), stima = STIMA_DEL_RIAVVIO, passo = null } = {}) {
    this.adesso = adesso;
    this.stima = {
      spento: Number(stima.spento) || STIMA_DEL_RIAVVIO.spento,
      android: Number(stima.android) || STIMA_DEL_RIAVVIO.android,
      tornato: Number(stima.tornato) || STIMA_DEL_RIAVVIO.tornato,
    };
    this.suoi = stima.suoi === true;
    /* In un lavoro con altri passi (l'installazione), quale passo e' il
     * riavvio: la console ci disegna dentro questa barra. */
    this.passo = passo;
    this.iniziatoIl = adesso();
    this.fase = "spegne";
    this.dal = { spegne: this.iniziatoIl };
    this.spentoIl = null;
    this.androidIl = null;
    this.tornatoIl = null;
    /* Come si e' visto spegnersi: "spento" (ADB e' caduto) o "ripartito"
     * (l'uptime e' ripartito da capo). */
    this.come = "";
    /* L'ora in cui il pannello si e' acceso di nuovo, se si sa: da qui in poi
     * un filo che entra e' quello nuovo. */
    this.accesoIl = null;
    this.ferma = "";
    this.errore = "";
    this._percentoAlFermo = 0;
    this.fermoIl = null;
    this.quandoCambia = null;
  }

  get finito() {
    return this.fase === "tornato" || this.fase === "fermo";
  }

  _cambia() {
    this.quandoCambia?.(this);
  }

  /* Il pannello e' andato giu'. `accesoDa`: i secondi che dice l'uptime, se
   * lo si e' visto ripartire invece che cadere. */
  spento({ come = "", accesoDa = null } = {}) {
    if (this.finito || this.fase !== "spegne") return;
    const ora = this.adesso();
    this.spentoIl = ora;
    this.come = come;
    if (Number.isFinite(accesoDa) && accesoDa >= 0) this.accesoIl = ora - accesoDa * 1000;
    this.fase = "android";
    this.dal.android = ora;
    this._cambia();
  }

  /* Android ha finito di partire. */
  android({ accesoDa = null } = {}) {
    if (this.finito || this.fase === "app") return;
    const ora = this.adesso();
    if (this.spentoIl == null) this.spentoIl = ora;
    this.androidIl = ora;
    if (Number.isFinite(accesoDa) && accesoDa >= 0) this.accesoIl = ora - accesoDa * 1000;
    this.fase = "app";
    this.dal.app = ora;
    this._cambia();
  }

  /* GdAHome e' di nuovo nella casa: `il` e' l'ora in cui il filo e' entrato,
   * se la si sa, che e' piu' precisa dell'ora in cui lo si e' guardato. */
  tornato({ il = null } = {}) {
    if (this.finito) return;
    const ora = this.adesso();
    if (this.spentoIl == null) this.spentoIl = ora;
    if (this.androidIl == null) this.androidIl = ora;
    const quando = Number.isFinite(il) && il >= this.androidIl - 60_000 && il <= ora ? il : ora;
    this.tornatoIl = Math.max(quando, this.spentoIl);
    /* L'app entrata fra un controllo e l'altro, prima che si leggesse
     * `boot_completed`: Android era pronto almeno da allora. */
    this.androidIl = Math.min(this.androidIl, this.tornatoIl);
    this.fase = "tornato";
    this._cambia();
  }

  fermo(errore = "") {
    if (this.finito) return;
    this._percentoAlFermo = this._percento();
    this.fermoIl = this.adesso();
    this.ferma = this.fase;
    this.errore = errore || FERMO[this.fase] || "";
    this.fase = "fermo";
    this._cambia();
  }

  /* Le durate misurate, in secondi dal tasto. */
  durate() {
    const s = (il) => (il == null ? null : Math.max(0, Math.round((il - this.iniziatoIl) / 1000)));
    return { spento: s(this.spentoIl), android: s(this.androidIl), tornato: s(this.tornatoIl) };
  }

  /* Dove stanno, nella barra, i confini fra le fasi (percento), dalla stima. */
  confini() {
    const { spento, android, tornato } = this.stima;
    const p = (n) => Math.round((Math.min(n, tornato) / tornato) * 1000) / 10;
    return [0, p(spento), p(android), 100];
  }

  /* La barra avanza col tempo dentro la fase in corso, come dice la stima, e
   * non passa mai il confine della fase dopo finche' quella non arriva: un
   * pannello piu' lento del solito la vede rallentare vicino al confine, non
   * arrivare in fondo e restarci. Una fase che arriva prima la fa saltare
   * avanti. */
  _percento() {
    if (this.fase === "tornato") return 100;
    if (this.fase === "fermo") return this._percentoAlFermo;
    const k = FASI.indexOf(this.fase);
    const limiti = [0, this.stima.spento, this.stima.android, this.stima.tornato];
    const confini = this.confini();
    const durata = Math.max(1, limiti[k + 1] - limiti[k]);
    const p = (this.adesso() - this.dal[this.fase]) / 1000 / durata;
    const piano = p < 0.85 ? Math.max(0, p) : 0.85 + 0.13 * (1 - Math.exp(-(p - 0.85) * 1.5));
    const lo = confini[k];
    const hi = confini[k + 1];
    return Math.round((lo + (hi - lo) * piano) * 10) / 10;
  }

  vista() {
    const ora = this.adesso();
    const fine = this.tornatoIl ?? this.fermoIl ?? ora;
    return {
      fase: this.fase,
      ferma: this.ferma,
      errore: this.errore,
      come: this.come,
      secondi: Math.max(0, Math.round((fine - this.iniziatoIl) / 1000)),
      /* Da quanto e' in corso la fase di adesso. */
      secondiDellaFase:
        this.finito || this.dal[this.fase] == null
          ? null
          : Math.max(0, Math.round((ora - this.dal[this.fase]) / 1000)),
      percento: this._percento(),
      confini: this.confini(),
      stima: {
        spento: Math.round(this.stima.spento),
        android: Math.round(this.stima.android),
        tornato: Math.round(this.stima.tornato),
      },
      stimaDelPannello: this.suoi,
      durate: this.durate(),
      passo: this.passo,
      iniziatoIl: this.iniziatoIl,
    };
  }
}

/* Segue un riavvio dal tasto alla fine.
 *
 *  - `manda({ visto })`: manda il riavvio e torna quando il pannello e'
 *    andato giu' (o lancia, col perche'). `visto({ come, accesoDa })` dice
 *    come l'ha visto. E' `Installatore.riavvia`.
 *  - `tornata(soglia)`: se GdAHome si e' ricollegato alla casa dopo l'ora
 *    `soglia` — l'ora in cui e' entrato il filo, 0 se non ancora, `null` se
 *    non si puo' sapere (un pannello senza dispositivo abbinato).
 *
 * Non lancia: com'e' finita la dice `riavvio`. */
export async function seguiIlRiavvio({
  adb,
  indirizzo,
  riavvio,
  manda,
  tornata = () => null,
  adesso = () => Date.now(),
  dorme = (ms) => new Promise((fatto) => setTimeout(fatto, ms)),
  pausa = PAUSA_DEI_CONTROLLI,
  scadenza = SCADENZA_DI_UNA_FASE,
}) {
  /* 1. Si spegne. */
  try {
    await manda({ visto: (come) => riavvio.spento(come) });
  } catch (errore) {
    riavvio.fermo(String(errore?.message || "").trim() || FERMO.spegne);
    return riavvio;
  }
  /* Chi manda non ha potuto guardare (un pannello che non dice da quanto e'
   * acceso): si passa oltre lo stesso, e la fase dopo non si fa ingannare
   * dal vecchio avvio. */
  if (riavvio.fase === "spegne") riavvio.spento({ come: "mandato" });

  /* 2. Android si accende. */
  const dalAndroid = adesso();
  let vistoGiu = riavvio.come === "spento" || riavvio.come === "ripartito";
  for (;;) {
    const visto = await provaAndroid(adb, indirizzo);
    if (!visto.su) vistoGiu = true;
    if (visto.pronto) {
      const daQuando = (adesso() - riavvio.iniziatoIl) / 1000;
      /* Acceso da piu' di quanto e' passato dal tasto: e' l'avvio di prima,
       * il pannello non e' ancora andato giu'. Senza l'uptime ci si fida solo
       * se lo si e' visto spento, da chi ha mandato il riavvio o da qui. */
      const nuovo = Number.isFinite(visto.accesoDa) ? visto.accesoDa <= daQuando + 5 : vistoGiu;
      if (nuovo) {
        riavvio.android({ accesoDa: visto.accesoDa });
        break;
      }
    }
    if (adesso() - dalAndroid >= scadenza) {
      riavvio.fermo(FERMO.android);
      return riavvio;
    }
    await dorme(pausa);
  }

  /* 3. GdAHome si apre: si guarda il ponte, non il pannello. Un filo entrato
   * dopo l'accensione (o, se non si sa quando si e' acceso, dopo che lo si e'
   * visto spento) e' quello nuovo. */
  const soglia = riavvio.accesoIl ?? riavvio.spentoIl ?? riavvio.iniziatoIl;
  const dallApp = adesso();
  for (;;) {
    const quando = tornata(soglia);
    if (quando === null) {
      /* Nessuna app da guardare: il riavvio finisce con Android. */
      riavvio.tornato({ il: riavvio.androidIl });
      return riavvio;
    }
    if (quando) {
      /* Il filo c'e', ma la plancia puo' essere ancora sotto la barra
       * d'avvio: «dice che si e' riavviato, invece il pannello aveva ancora
       * la barra in caricamento, dopo altri 10 secondi si e' avviato». Si
       * aspetta che l'app dica che la plancia si vede. */
      const vista = await aspettaLaPlancia({ adb, indirizzo, adesso, dorme, pausa });
      riavvio.tornato({ il: vista ?? quando });
      return riavvio;
    }
    if (adesso() - dallApp >= scadenza) {
      riavvio.fermo(FERMO.app);
      return riavvio;
    }
    await dorme(pausa);
  }
}

/* La plancia si vede: GdAHome Muro lo scrive nel registro del pannello
 * («GdAHome Muro: la plancia si vede», `plancia_vera.dart`), quando la pagina
 * lo dice o quando scade il velo. Dopo un'accensione il registro e' tutto di
 * questo avvio, ed e' corto: leggerlo per qualche secondo costa poco. Torna
 * l'ora in cui la si e' vista; `null` se il registro non si legge (si resta
 * col filo, come prima). Non aspetta piu' di `entro`: passato quello, la
 * plancia e' tornata adesso. */
export const ATTESA_DELLA_PLANCIA = 60_000;
async function aspettaLaPlancia({
  adb,
  indirizzo,
  adesso,
  dorme,
  pausa,
  entro = ATTESA_DELLA_PLANCIA,
}) {
  const dal = adesso();
  for (;;) {
    const detto = await adb
      .shell(indirizzo, "logcat -d 2>/dev/null | grep -c 'GdAHome Muro: la plancia si vede'", {
        root: false,
        attesa: 8_000,
        pazienza: 0,
      })
      .catch(() => "");
    const quante = String(detto ?? "").trim();
    if (!/^\d+$/.test(quante)) return null;
    if (Number(quante) > 0) return adesso();
    if (adesso() - dal >= entro) return adesso();
    await dorme(pausa);
  }
}

/* ADB risponde, e Android ha finito di partire? Un comando solo, che legge
 * anche da quanti secondi e' acceso. `connetti` dell'add-on ha i suoi tempi
 * massimi, e la shell si ricollega da sola dopo un «device offline». */
async function provaAndroid(adb, indirizzo) {
  const su = await adb.connetti(indirizzo).catch(() => false);
  if (!su) return { su: false, pronto: false };
  const detto = await adb
    .shell(indirizzo, "getprop sys.boot_completed; cut -d' ' -f1 /proc/uptime", {
      root: false,
      attesa: 8_000,
      /* Si guarda ogni paio di secondi: se adesso non c'e', al prossimo giro. */
      pazienza: 0,
    })
    .catch(() => "");
  const [pronto, acceso] = String(detto).trim().split(/\s+/);
  return { su: true, pronto: pronto === "1", accesoDa: Number.parseFloat(acceso) };
}
