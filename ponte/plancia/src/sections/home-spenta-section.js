/* La Home spenta.
 *
 * «Ho tolto la Home che non la voglio vedere, e compare sempre.» E poi: «se ho
 * solo una sezione e ho disabilitato la Home, in alto non deve esserci la
 * freccia con Home.»
 *
 * Spegnere la Home dall'elenco del Config toglieva la sua voce dalla barra e
 * basta. La plancia però partiva lo stesso dalla Home — è la pagina accesa di
 * serie nel guscio — e ogni pagina portava in testa «← Home», un tasto che
 * apriva proprio la pagina che si era deciso di non avere. Anche chi chiude una
 * pagina rimasta vuota (le batterie che non ci sono più, la Salute spenta) ci
 * tornava premendo la voce nascosta.
 *
 * Con la Home spenta:
 * - si parte dalla prima voce che si vede nella barra, e lì si torna ogni volta
 *   che qualcosa riaccende la Home;
 * - la freccia «← Home» non c'è, in nessuna pagina.
 *
 * «Spenta» è il `false` scritto in `cd_sections`, come per tutte le altre: non
 * scritto vuol dire accesa, e chi non ha toccato niente non vede differenze.
 */
import { doc, installStyle, quandoSiCambiaPagina, readJson, root } from "./shared.js";

const KEY = "__DASHBOARDMODERN_HOME_SPENTA__";
const state = (root[KEY] ||= { installed: false, timer: 0 });

export const CLASSE_SENZA_HOME = "dm-senza-home";
export const CLASSE_HOME_COPERTA = "dm-home-coperta";

/* Passata questa, la Home si scopre anche senza sapere: una plancia che non
 * riesce a leggere la sua configurazione deve avere una pagina lo stesso. */
export const ATTESA_MASSIMA_DELLA_HOME = 30000;

/** Se la Home è spenta, letto da `cd_sections`. */
export function homeSpenta(sezioni = readJson("cd_sections", {})) {
  return Boolean(sezioni && typeof sezioni === "object" && sezioni.home === false);
}

/* Se la configurazione deve ancora arrivare, e arrivera'.
 *
 * «Se quell'utente deve vedere solo quella sezione non deve mai comparire la
 * Home.» Su un telefono che apre la plancia per la prima volta `cd_sections`
 * non c'e': arriva da casa, sul filo, dopo che la pagina e' in piedi. Fino a
 * quel momento la Home era accesa — e' la pagina di serie — e chi doveva
 * vedere solo la Sicurezza vedeva la Home, coi suoi numeri, finche' la
 * configurazione non arrivava a spegnerla.
 *
 * Non e' una cosa da indovinare con un orologio: chi serve la pagina sa se
 * questa plancia ha una configurazione, e lo scrive (`__GDAHOME_CONFIGURATA__`,
 * in `premesse.js` e nel servitore dell'app). Se dice di si', e qui non c'e'
 * ancora niente, la Home resta coperta finche' non si sa se e' spenta.
 *
 * Chi ha gia' la configurazione in tasca — ogni avvio dopo il primo — non
 * aspetta niente: la legge subito, com'e' sempre stato. E dove nessuno dice
 * niente (dentro Home Assistant, un ponte di ieri) non si copre niente.
 *
 * «In tasca» lo dice il registro dell'allineamento, non `cd_sections`: quella
 * chiave il guscio la scrive da se' all'avvio, coi valori di serie, anche su
 * un telefono che da casa non ha ancora ricevuto niente. Il registro invece
 * si scrive solo quando una configurazione e' arrivata davvero. */
export function siAspettaLaConfigurazione({
  detto = root.__GDAHOME_CONFIGURATA__,
  registro = readJson("dm_persistence_meta", {}),
} = {}) {
  if (detto !== true) return false;
  return !(Number(registro?.synced_revision) > 0 || Number(registro?.synced_at) > 0);
}

/* La Home coperta: non si vede e non si tocca — lei e la sua fascia in cima,
 * che sta fuori dalla pagina, figlia del corpo, e si mostra solo sulla Home
 * (`page-masthead-section.js`). Coperta finche' non si sa se
 * e' spenta, e per tutto il tempo in cui lo e' — anche nell'attimo fra la
 * configurazione che arriva e la pagina che cambia. Se spenta la Home non c'e'
 * nessun'altra pagina dove andare, si scopre: meglio lei che niente. */
function copri() {
  const coperta = Boolean(state.inAttesa) || (homeSpenta() && !state.soloLei);
  doc?.documentElement?.classList?.toggle?.(CLASSE_HOME_COPERTA, coperta);
  const pagina = doc?.getElementById?.("page-home");
  if (pagina && "inert" in pagina) pagina.inert = coperta;
  return coperta;
}

function finitaLAttesa() {
  if (!state.inAttesa) return false;
  state.inAttesa = false;
  root.clearTimeout?.(state.scadenza);
  state.scadenza = 0;
  return true;
}

/* Si vede davvero: non basta che la voce non sia nascosta lei, può stare in
 * un contenitore chiuso (le voci che non stanno nella barra). Una voce senza
 * riquadri sullo schermo non la vede nessuno. */
function visibile(voce) {
  if (!voce || voce.hidden) return false;
  if (voce.style?.display === "none") return false;
  const stile = root.getComputedStyle?.(voce);
  if (stile && (stile.display === "none" || stile.visibility === "hidden")) return false;
  if (typeof voce.getClientRects === "function" && voce.getClientRects().length === 0)
    return nellaBarraDiUnaVoceSola(voce);
  return true;
}

/* Con una voce sola la barra in basso non c'e' (`dm-barra-sola`, in
 * navigation-section), e le sue voci non hanno riquadri: ma quella voce e'
 * proprio la pagina da aprire.
 *
 * «Da app con mio profilo clicco su una plancia e vedo una cosa e da HA la
 * vedo corretta»: una plancia con la sola Sicurezza, nell'app, restava sulla
 * Home spenta — i suoi widget, senza barra. La barra era gia' nascosta quando
 * arrivava la configurazione, «la prima voce che si vede» non trovava niente
 * e dalla Home non si usciva. In Home Assistant chi amministra ha anche la
 * Config: due voci, la barra resta, e li' andava.
 *
 * Vale solo per la barra nascosta per quel motivo, e solo se fra la voce e la
 * barra non c'e' un contenitore chiuso. */
function nellaBarraDiUnaVoceSola(voce) {
  if (!doc?.documentElement?.classList?.contains?.("dm-barra-sola")) return false;
  const barra = voce.closest?.("nav.tabs");
  if (!barra) return false;
  for (let su = voce.parentElement; su && su !== barra; su = su.parentElement) {
    if (su.hidden || root.getComputedStyle?.(su)?.display === "none") return false;
  }
  return true;
}

/* Il navigatore e il Config sono voci della barra ma non sezioni della casa:
 * si arriva lì solo se non c'è altro. */
const IN_FONDO = new Set(["gdanav", "config"]);

/** La prima voce della barra che si vede, Home esclusa, le sezioni prima. */
export function primaVoceVisibile(voci, siVede = visibile) {
  const candidate = Array.from(voci || []).filter(
    (voce) => voce?.dataset?.tab && voce.dataset.tab !== "home" && siVede(voce),
  );
  return candidate.find((voce) => !IN_FONDO.has(voce.dataset.tab)) || candidate[0] || null;
}

function vociDellaBarra() {
  return doc?.querySelectorAll?.(".tab[data-tab]") || [];
}

/* La pagina accesa è una che non si può avere: la Home, o una sezione la cui
 * voce intanto è sparita dalla barra. All'avvio le voci automatiche compaiono
 * e scompaiono mentre arrivano i primi stati, e la prima scelta può cadere su
 * una che un attimo dopo non c'è più: per questo si guarda anche la voce della
 * pagina accesa, non solo la Home. */
function paginaDaLasciare() {
  if (doc?.getElementById?.("page-home")?.classList?.contains("active")) return true;
  const attiva = doc?.querySelector?.(".page.active");
  const tab = attiva?.id?.startsWith("page-") ? attiva.id.slice(5) : "";
  if (!tab) return false;
  const voce = doc.querySelector(`.tab[data-tab="${tab}"]`);
  return Boolean(voce) && !visibile(voce);
}

/* Si va sulla prima voce. Se non se ne vede ancora nessuna si riprova fra
 * poco, senza insistere all'infinito. */
function lasciaLaHome(tentativi = 0) {
  if (!homeSpenta() || !paginaDaLasciare()) return false;
  const voce = primaVoceVisibile(vociDellaBarra());
  if (voce && voce.dataset.tab !== doc.querySelector(".page.active")?.id?.slice(5)) {
    voce.click();
    /* Il tocco non basta: si guarda che la pagina sia cambiata davvero. Una
     * voce toccata mentre il guscio non e' ancora pronto a cambiare pagina
     * non porta da nessuna parte, e dare la cosa per fatta voleva dire
     * restare sulla Home spenta senza riprovarci. */
    if (!paginaDaLasciare()) {
      state.soloLei = false;
      copri();
      return true;
    }
  }
  if (tentativi < 20) {
    root.clearTimeout?.(state.timer);
    state.timer = root.setTimeout?.(() => lasciaLaHome(tentativi + 1), 500);
  } else if (!voce) {
    /* Non c'e' nessun'altra voce: la Home spenta e' l'unica pagina che c'e'. */
    state.soloLei = true;
    copri();
  }
  return false;
}

/* I primi secondi, mentre la barra si assesta: si ricontrolla qualche volta. */
function controllaMentreSiAssesta() {
  for (const ms of [800, 2000, 4000, 7000]) root.setTimeout?.(() => applica(), ms);
}

export function applica() {
  const spenta = homeSpenta();
  doc?.documentElement?.classList?.toggle?.(CLASSE_SENZA_HOME, spenta);
  if (!spenta) state.soloLei = false;
  copri();
  if (spenta) lasciaLaHome();
  return spenta;
}

/* Chi riapre la Home lo fa premendo la sua voce — la barra, la freccia, una
 * sezione che si chiude e ci rimanda — e ogni tocco su una voce passa da qui:
 * nessun MutationObserver in più sulle pagine, basta l'ascolto dei cambi di
 * pagina che le sezioni usano già. */
function ascolta() {
  quandoSiCambiaPagina(() => applica());
}

function installStyles() {
  installStyle(
    "dm-home-spenta",
    `
      html.${CLASSE_SENZA_HOME} .back-home-btn,
      html.${CLASSE_SENZA_HOME} [data-dm-mast-back]{display:none!important}
      html.${CLASSE_HOME_COPERTA} #page-home,
      html.${CLASSE_HOME_COPERTA} body>header:not(.dm-page-mast){opacity:0!important;pointer-events:none!important}
      /* E la sua voce nella barra: finche' non si sa, «Home» non si legge
       * nemmeno li'. Trasparente e non spenta, perche' chi conta le voci
       * della barra guarda \`display\`, e i conti devono restare quelli. */
      html.${CLASSE_HOME_COPERTA} nav.tabs .tab[data-tab="home"]{opacity:0!important;pointer-events:none!important}
    `,
  );
}

/* Il giro della barra (`cdApplyNavVis`, del guscio) porta con se' il
 * controllo. Se quando ci si installa il guscio non l'ha ancora messa,
 * l'aggancio non si fa: si riprova quando il guscio dice di esserci, e non si
 * avvolge due volte. */
function agganciaIlGiro() {
  const giro = root.cdApplyNavVis;
  if (typeof giro !== "function" || giro.__dmHomeSpenta) return false;
  const avvolta = function cdApplyNavVis(...args) {
    const esito = giro.apply(this, args);
    try {
      applica();
    } catch (_errore) {}
    return esito;
  };
  Object.assign(avvolta, giro);
  avvolta.__dmHomeSpenta = true;
  avvolta.__dmPrevious = giro;
  root.cdApplyNavVis = avvolta;
  return true;
}

export function installHomeSpenta() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStyles();
  ascolta();
  state.inAttesa = siAspettaLaConfigurazione();
  if (state.inAttesa)
    state.scadenza = root.setTimeout?.(() => {
      if (finitaLAttesa()) applica();
    }, ATTESA_MASSIMA_DELLA_HOME);
  applica();
  controllaMentreSiAssesta();
  /* `cd_sections` cambia dal Config (anche in un'altra scheda) e dalla
   * sincronizzazione: si rilegge quando la barra viene ridisegnata e quando
   * il guscio annuncia di essere pronto. */
  for (const evento of ["dashboardmodern:legacy-ready", "dashboardmodern:runtime-ready"]) {
    root.addEventListener?.(evento, () => {
      agganciaIlGiro();
      applica();
    });
  }
  root.addEventListener?.("dashboardmodern:sections-changed", () => applica());
  /* La configurazione arrivata da casa.
   *
   * «Continuo a vedere la Home se disattivata», su un telefono che si
   * collegava per la prima volta: li' `cd_sections` non c'e' all'avvio, arriva
   * dopo — e puo' arrivare quando i controlli dei primi secondi sono gia'
   * passati. Fin qui a quel punto ci si arrivava solo di rimbalzo, dal giro
   * della barra: se l'aggancio non c'era, o il primo tocco cadeva nel vuoto,
   * sulla Home si restava. Adesso l'arrivo si ascolta di persona, e per
   * qualche secondo si ricontrolla mentre la barra si assesta. */
  root.addEventListener?.("dashboardmodern:persistence-restored", () => {
    finitaLAttesa();
    applica();
    controllaMentreSiAssesta();
  });
  /* La lettura e' andata, cambiata o no: adesso si sa. */
  root.addEventListener?.("dashboardmodern:persistence-hydrated", () => {
    finitaLAttesa();
    applica();
  });
  root.addEventListener?.("storage", (event) => {
    if (!event?.key || /cd_sections$/.test(event.key)) applica();
  });
  agganciaIlGiro();
  return true;
}
