/* «Continuo a vedere la Home se disattivata», su un telefono che si collegava
 * per la prima volta.
 *
 * Su un telefono nuovo la plancia parte senza configurazione: la Home e'
 * accesa, perche' nessuno ha ancora detto di spegnerla. La configurazione
 * arriva da casa dopo, e solo allora si sa che la Home e' spenta. Qui si
 * provano i tre modi in cui a quel punto si restava sulla Home:
 *
 * - l'arrivo non lo ascoltava nessuno: ci si accorgeva solo di rimbalzo, dal
 *   giro della barra;
 * - il giro della barra si agganciava una volta sola, all'installazione, e se
 *   il guscio non l'aveva ancora messo non si agganciava piu';
 * - il tocco sulla voce si dava per riuscito senza guardare la pagina.
 *
 * Senza uno schermo: una pagina finta, con una barra, due pagine e un guscio
 * che cambia pagina al tocco. Che succeda davvero nel browser lo guarda
 * `e2e/la-home-spenta-non-torna.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";

/* Una plancia finta, quanto basta al modulo. */
function plancia({ altreVoci = true } = {}) {
  const ascolti = new EventTarget();
  const magazzino = new Map();
  const classi = new Set();
  const pagine = { home: { id: "page-home", attiva: true }, security: { id: "page-security" } };
  const classListDi = (pagina) => ({ contains: (nome) => nome === "active" && pagina.attiva });
  for (const pagina of Object.values(pagine)) pagina.classList = classListDi(pagina);
  const guscio = { pronto: true, tocchi: 0 };
  const barra = { hidden: false, parentElement: null };
  const voce = (tab, visibile) => ({
    dataset: { tab },
    hidden: false,
    style: { display: visibile ? "" : "none" },
    parentElement: barra,
    closest: (selettore) => (selettore === "nav.tabs" ? barra : null),
    getClientRects: () => (visibile ? [{}] : []),
    click() {
      guscio.tocchi += 1;
      if (!guscio.pronto) return;
      for (const pagina of Object.values(pagine)) pagina.attiva = false;
      pagine[tab].attiva = true;
    },
  });
  const voci = { home: voce("home", false), security: voce("security", altreVoci) };
  return { ascolti, magazzino, classi, pagine, voci, guscio, stili: new Map() };
}

/* Il documento lo legge `shared.js` una volta sola, quando lo si carica: e'
 * uno per tutte le prove, e guarda la plancia della prova in corso. */
let inCorso = null;
const documento = {
  head: { append: (nodo) => inCorso.stili.set(nodo.id, nodo) },
  documentElement: {
    classList: {
      toggle: (nome, acceso) => (acceso ? inCorso.classi.add(nome) : inCorso.classi.delete(nome)),
      contains: (nome) => inCorso.classi.has(nome),
    },
  },
  createElement: () => ({}),
  getElementById: (id) =>
    inCorso.stili.get(id) ||
    Object.values(inCorso.pagine).find((pagina) => pagina.id === id) ||
    null,
  querySelectorAll: (selettore) =>
    selettore === ".tab[data-tab]" ? Object.values(inCorso.voci) : [],
  querySelector(selettore) {
    if (selettore === ".page.active")
      return Object.values(inCorso.pagine).find((pagina) => pagina.attiva) || null;
    const tab = /^\.tab\[data-tab="(.+)"\]$/.exec(selettore)?.[1];
    return tab ? inCorso.voci[tab] || null : null;
  },
  addEventListener: () => {},
};

/* Il modulo legge `document` e `window` quando lo si carica: si mette la
 * plancia finta al loro posto e lo si carica fresco, una volta per prova. */
let giro = 0;
async function accendi(finta, { conIlGiro = true, detto } = {}) {
  const orologio = [];
  inCorso = finta;
  Object.assign(globalThis, {
    document: documento,
    localStorage: {
      getItem: (chiave) => (finta.magazzino.has(chiave) ? finta.magazzino.get(chiave) : null),
    },
    getComputedStyle: (nodo) => ({ display: nodo.style?.display || "", visibility: "visible" }),
    addEventListener: (nome, ascolto) => finta.ascolti.addEventListener(nome, ascolto),
    dispatchEvent: (evento) => finta.ascolti.dispatchEvent(evento),
  });
  globalThis.setTimeout = (ascolto, attesa) =>
    orologio.push({ ascolto, attesa }) && orologio.length;
  globalThis.clearTimeout = () => {};
  delete globalThis.__DASHBOARDMODERN_HOME_SPENTA__;
  if (detto === undefined) delete globalThis.__GDAHOME_CONFIGURATA__;
  else globalThis.__GDAHOME_CONFIGURATA__ = detto;
  if (conIlGiro) globalThis.cdApplyNavVis = () => "fatto";
  else delete globalThis.cdApplyNavVis;
  giro += 1;
  const modulo = await import(`../src/sections/home-spenta-section.js?giro=${giro}`);
  modulo.installHomeSpenta();
  /* Fa scadere le attese in coda, e quelle che ne nascono: tutte, o solo
   * quelle piu' corte di `finoA`. */
  const passaIlTempo = ({ finoA = Infinity } = {}) => {
    for (let n = 0; n < 400; n += 1) {
      const quale = orologio.findIndex((una) => una.attesa <= finoA);
      if (quale < 0) return;
      orologio.splice(quale, 1)[0].ascolto();
    }
  };
  return { modulo, passaIlTempo };
}

const arrivaLaConfigurazione = (finta) =>
  finta.magazzino.set("cd_sections", JSON.stringify({ home: false, security: true }));

const vero = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
test.afterEach(() => Object.assign(globalThis, vero));

test("la configurazione arriva tardi: l'arrivo da solo fa lasciare la Home", async () => {
  const finta = plancia();
  const { passaIlTempo } = await accendi(finta);
  passaIlTempo();
  assert.equal(finta.pagine.home.attiva, true, "senza configurazione la Home e' accesa");

  /* I controlli dei primi secondi sono passati. Arriva la configurazione, e
   * nessuno fa girare la barra: resta solo l'annuncio. */
  arrivaLaConfigurazione(finta);
  globalThis.dispatchEvent(new Event("dashboardmodern:persistence-restored"));

  assert.equal(finta.pagine.security.attiva, true, "si resta sulla Home spenta");
  assert.equal(finta.classi.has("dm-senza-home"), true);
});

test("anche la lettura che non cambia niente fa ricontrollare", async () => {
  const finta = plancia();
  const { passaIlTempo } = await accendi(finta);
  passaIlTempo();
  arrivaLaConfigurazione(finta);
  globalThis.dispatchEvent(new Event("dashboardmodern:persistence-hydrated"));
  assert.equal(finta.pagine.security.attiva, true);
});

test("il guscio mette il giro della barra dopo: l'aggancio si fa quando arriva", async () => {
  const finta = plancia();
  await accendi(finta, { conIlGiro: false });
  assert.equal(globalThis.cdApplyNavVis, undefined);

  globalThis.cdApplyNavVis = () => "fatto";
  globalThis.dispatchEvent(new Event("dashboardmodern:legacy-ready"));
  assert.equal(globalThis.cdApplyNavVis.__dmHomeSpenta, true, "il giro non porta il controllo");
  const avvolta = globalThis.cdApplyNavVis;
  globalThis.dispatchEvent(new Event("dashboardmodern:runtime-ready"));
  assert.equal(globalThis.cdApplyNavVis, avvolta, "avvolto due volte");

  arrivaLaConfigurazione(finta);
  assert.equal(globalThis.cdApplyNavVis(), "fatto");
  assert.equal(finta.pagine.security.attiva, true);
});

test("il tocco che non cambia pagina non si da' per riuscito: si riprova", async () => {
  const finta = plancia();
  const { passaIlTempo } = await accendi(finta);
  passaIlTempo();
  finta.guscio.pronto = false;
  arrivaLaConfigurazione(finta);
  globalThis.dispatchEvent(new Event("dashboardmodern:persistence-restored"));
  assert.equal(finta.pagine.home.attiva, true);
  assert.ok(finta.guscio.tocchi >= 1);

  /* Il guscio si sveglia: al prossimo tentativo la pagina cambia. */
  finta.guscio.pronto = true;
  passaIlTempo();
  assert.equal(finta.pagine.security.attiva, true, "non ci ha riprovato");
});

test("con la Home accesa non si tocca niente", async () => {
  const finta = plancia();
  const { passaIlTempo } = await accendi(finta);
  finta.magazzino.set("cd_sections", JSON.stringify({ home: true, security: true }));
  globalThis.dispatchEvent(new Event("dashboardmodern:persistence-restored"));
  passaIlTempo();
  assert.equal(finta.pagine.home.attiva, true);
  assert.equal(finta.guscio.tocchi, 0);
  assert.equal(finta.classi.has("dm-senza-home"), false);
});

/* ── «non deve mai comparire» ─────────────────────────────────────────────
 *
 * Chi serve la pagina dice se questa plancia ha una configurazione
 * (`__GDAHOME_CONFIGURATA__`). Su un telefono nuovo, se c'e', la Home resta
 * coperta finche' non si sa se e' spenta. */

const coperta = (finta) => finta.classi.has("dm-home-coperta");
const POCO = 10_000;

test("si aspetta solo se una configurazione c'e' e qui non e' ancora arrivata", async () => {
  const { modulo } = await accendi(plancia());
  const aspetta = modulo.siAspettaLaConfigurazione;
  assert.equal(aspetta({ detto: true, registro: {} }), true, "telefono nuovo, casa configurata");
  assert.equal(aspetta({ detto: false, registro: {} }), false, "non c'e' niente da aspettare");
  assert.equal(aspetta({ detto: undefined, registro: {} }), false, "nessuno l'ha detto");
  assert.equal(aspetta({ detto: "true", registro: {} }), false);
  assert.equal(aspetta({ detto: true, registro: { synced_revision: 7 } }), false, "gia' allineato");
  assert.equal(aspetta({ detto: true, registro: { synced_at: 1700000000000 } }), false);
  assert.equal(aspetta({ detto: true, registro: { pending_at: 5 } }), true);
});

test("le sezioni di serie che il guscio scrive da se' non contano come arrivate", async () => {
  /* Su un telefono nuovo `cd_sections` c'e' gia' all'avvio: la scrive il
   * guscio, coi valori di serie. Non e' la configurazione di casa. */
  const finta = plancia();
  finta.magazzino.set("cd_sections", JSON.stringify({ energy: false, security: false }));
  await accendi(finta, { detto: true });
  assert.equal(coperta(finta), true, "la Home di serie e' in vista");
});

test("telefono nuovo, Home spenta: la Home non si vede ne' prima ne' dopo", async () => {
  const finta = plancia();
  const { passaIlTempo } = await accendi(finta, { detto: true });
  assert.equal(coperta(finta), true, "all'avvio la Home e' in vista");
  passaIlTempo({ finoA: POCO });
  assert.equal(coperta(finta), true, "i primi secondi l'hanno scoperta");
  assert.equal(finta.pagine.home.attiva, true);

  arrivaLaConfigurazione(finta);
  globalThis.dispatchEvent(new Event("dashboardmodern:persistence-restored"));
  assert.equal(finta.pagine.security.attiva, true);
  assert.equal(coperta(finta), true, "la Home spenta si e' scoperta");
  passaIlTempo();
  assert.equal(coperta(finta), true);
});

test("telefono nuovo, Home accesa: si scopre appena la configurazione arriva", async () => {
  const finta = plancia();
  const { passaIlTempo } = await accendi(finta, { detto: true });
  assert.equal(coperta(finta), true);
  finta.magazzino.set("cd_sections", JSON.stringify({ home: true, security: true }));
  globalThis.dispatchEvent(new Event("dashboardmodern:persistence-hydrated"));
  assert.equal(coperta(finta), false, "la Home accesa e' rimasta coperta");
  assert.equal(finta.pagine.home.attiva, true);
  passaIlTempo();
  assert.equal(finta.guscio.tocchi, 0);
});

test("la configurazione non arriva: dopo l'attesa massima la Home si scopre", async () => {
  const finta = plancia();
  const { modulo, passaIlTempo } = await accendi(finta, { detto: true });
  passaIlTempo({ finoA: modulo.ATTESA_MASSIMA_DELLA_HOME - 1 });
  assert.equal(coperta(finta), true);
  passaIlTempo();
  assert.equal(coperta(finta), false, "una plancia senza pagina per sempre");
});

test("nessuno dice niente, o la casa e' vuota: non si copre niente", async () => {
  for (const detto of [undefined, false]) {
    const finta = plancia();
    await accendi(finta, { detto });
    assert.equal(coperta(finta), false, `coperta con ${detto}`);
  }
});

test("telefono che la configurazione ce l'ha gia': coperta e lasciata subito", async () => {
  const finta = plancia();
  arrivaLaConfigurazione(finta);
  finta.magazzino.set("dm_persistence_meta", JSON.stringify({ synced_revision: 3 }));
  await accendi(finta, { detto: true });
  assert.equal(finta.pagine.security.attiva, true);
  assert.equal(coperta(finta), true);
});

test("Home spenta e nessun'altra pagina: alla fine si scopre, meglio lei che niente", async () => {
  const finta = plancia({ altreVoci: false });
  arrivaLaConfigurazione(finta);
  const { passaIlTempo } = await accendi(finta);
  assert.equal(coperta(finta), true);
  passaIlTempo();
  assert.equal(finta.pagine.home.attiva, true);
  assert.equal(coperta(finta), false, "pagina vuota per sempre");
});
