/* Le prove del ponte, da un capo all'altro.
 *
 * Qui non si finge niente di quello che conta. C'e' una Home Assistant finta —
 * finta nel comportamento, vera nel protocollo: fa la stretta di mano che fa
 * Home Assistant, rifiuta i segni sbagliati, e risponde. E c'e' un telefono
 * finto, che e' il WebSocket cliente di Node. In mezzo, il ponte vero.
 *
 * Cosa si sta provando davvero: che il telefono non riceve mai il segno della
 * casa, e che senza abbinamento non passa niente.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { accetta } from "../src/presa.js";
import { Casa } from "../src/casa.js";
import { Dispositivi } from "../src/dispositivi.js";
import { ATTESA_DEL_SEGNO, Ponte, SEGNO_DEL_MUCCHIO } from "../src/ponte.js";
import { Plance } from "../src/plance.js";
import { Commissioni, NIENTE_PER_TE } from "../src/commissioni.js";
import { IlCitofono } from "../src/il-citofono.js";

const SEGNO_DEL_SUPERVISOR = "questo-e-il-segno-che-non-deve-uscire";

/* ─── La casa finta ──────────────────────────────────────────────────────── */

async function casaFinta({ rifiutaIlSegno = false, muta = false } = {}) {
  const arrivati = [];
  const prese = [];
  const server = createServer((_richiesta, risposta) => {
    risposta.writeHead(200, { "content-type": "application/json" });
    risposta.end(JSON.stringify({ message: "API running." }));
  });

  server.on("upgrade", (richiesta, socket) => {
    const presa = accetta(richiesta, socket, {
      onMessaggio: (testo) => {
        const detto = JSON.parse(testo);
        if (detto.type === "auth") {
          if (rifiutaIlSegno || detto.access_token !== SEGNO_DEL_SUPERVISOR) {
            presa.manda(JSON.stringify({ type: "auth_invalid", message: "no" }));
            presa.chiudi();
            return;
          }
          presa.manda(JSON.stringify({ type: "auth_ok", ha_version: "2025.1.0" }));
          return;
        }
        arrivati.push(detto);
        presa.manda(JSON.stringify({ id: detto.id, type: "result", success: true }));
      },
    });
    if (!presa) return;
    prese.push(presa);
    if (!muta) presa.manda(JSON.stringify({ type: "auth_required", ha_version: "2025.1.0" }));
  });

  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return {
    indirizzo: `http://127.0.0.1:${server.address().port}`,
    arrivati,
    prese,
    spegni: async () => {
      for (const presa of prese) presa.chiudi();
      await new Promise((ok) => server.close(ok));
    },
  };
}

/* ─── Il banco: casa finta + ponte + cartella temporanea ─────────────────── */

async function banco(
  opzioniDellaCasa = {},
  {
    da = "prova",
    mucchio = false,
    conLePlance = false,
    utenti = null,
    licenze = null,
    chi = () => null,
  } = {},
) {
  const cartella = mkdtempSync(join(tmpdir(), "ponte-prova-"));
  const ha = await casaFinta(opzioniDellaCasa);
  const casa = new Casa({ indirizzo: ha.indirizzo, segno: SEGNO_DEL_SUPERVISOR });
  const dispositivi = new Dispositivi({ cartella });
  const registro = { info: () => {}, attenzione: () => {}, errore: () => {} };
  /* Le plance e le licenze servono solo a chi le prova: gli altri banchi
   * restano come erano, senza commissioni, e per loro non cambia niente. */
  const plance = conLePlance ? new Plance({ cartella, registro }) : null;
  const commissioni =
    plance || licenze
      ? new Commissioni({
          ...(plance
            ? {
                plance,
                plancia: { cE: true, descrizione: () => ({ base: "/dashboardmodern_static/x" }) },
              }
            : {}),
          ...(licenze ? { licenze } : {}),
          registro,
        })
      : undefined;
  const ponte = new Ponte({ casa, dispositivi, registro, commissioni, utenti });

  const server = createServer((_r, risposta) => risposta.end());
  server.on("upgrade", (richiesta, socket) => {
    const presa = accetta(richiesta, socket, {});
    if (presa) ponte.accogli(presa, { da, mucchio, chi: chi() });
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));

  return {
    ha,
    ponte,
    dispositivi,
    plance,
    indirizzo: `ws://127.0.0.1:${server.address().port}`,
    spegni: async () => {
      ponte.chiudiTutto();
      await new Promise((ok) => server.close(ok));
      await ha.spegni();
      rmSync(cartella, { recursive: true, force: true });
    },
  };
}

/* Un telefono: apre, raccoglie quello che gli dicono, e sa autenticarsi. */
function telefono(indirizzo) {
  const presa = new WebSocket(indirizzo);
  const detti = [];
  /* Anche il testo com'e' arrivato: un mucchio di eventi non e' JSON — e'
   * il suo segno e poi un messaggio per riga — e contarli e' l'unico modo di
   * sapere quante richieste sono passate dal centralino. */
  const grezzi = [];
  presa.addEventListener("message", (evento) => {
    const testo = String(evento.data);
    grezzi.push(testo);
    /* Un mucchio si spacchetta, come fa l'app: `detti` sono i messaggi,
     * `grezzi` le buste. La differenza fra i due conti e' esattamente quello
     * che il centralino non fa piu' pagare. */
    if (testo.startsWith(SEGNO_DEL_MUCCHIO)) {
      for (const pezzo of testo.slice(SEGNO_DEL_MUCCHIO.length).split("\n")) {
        if (pezzo) detti.push(JSON.parse(pezzo));
      }
      return;
    }
    if (!testo.startsWith("{")) return;
    detti.push(JSON.parse(testo));
  });
  const aperta = new Promise((ok, no) => {
    presa.addEventListener("open", ok);
    presa.addEventListener("error", () => no(new Error("il telefono non e' entrato")));
  });
  const chiusa = new Promise((ok) => presa.addEventListener("close", ok));
  return {
    presa,
    detti,
    grezzi,
    aperta,
    chiusa,
    manda: (oggetto) => presa.send(JSON.stringify(oggetto)),
    aspetta: (tipo) =>
      attendi(() => detti.some((uno) => uno.type === tipo)).then(() =>
        detti.find((uno) => uno.type === tipo),
      ),
    chiudi: () => presa.close(),
  };
}

/* ─── Le prove ───────────────────────────────────────────────────────────── */

test("il ponte si presenta come Home Assistant", async () => {
  const b = await banco();
  try {
    const t = telefono(b.indirizzo);
    await t.aperta;
    assert.equal((await t.aspetta("auth_required")).type, "auth_required");
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("un telefono abbinato passa, e i messaggi vanno in tutte e due le direzioni", async () => {
  const b = await banco();
  try {
    const { segno } = b.dispositivi.abbina({ nome: "iPhone di prova", sistema: "ios" });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    assert.equal((await t.aspetta("auth_ok")).type, "auth_ok");

    t.manda({ id: 7, type: "get_states" });
    await attendi(() => b.ha.arrivati.length === 1);
    assert.equal(b.ha.arrivati[0].type, "get_states");

    const risposta = await attendi(() => t.detti.find((uno) => uno.id === 7)).then(() =>
      t.detti.find((uno) => uno.id === 7),
    );
    assert.equal(risposta.success, true);
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("il segno della casa non arriva mai al telefono", async () => {
  const b = await banco();
  try {
    const { segno } = b.dispositivi.abbina({ nome: "curioso" });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    await t.aspetta("auth_ok");
    t.manda({ id: 1, type: "get_config" });
    await attendi(() => b.ha.arrivati.length === 1);

    const tutto = JSON.stringify(t.detti);
    assert.equal(tutto.includes(SEGNO_DEL_SUPERVISOR), false);
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("un segno inventato viene rifiutato e il filo con la casa non si apre nemmeno", async () => {
  const b = await banco();
  try {
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: "me lo sono inventato" });
    assert.equal((await t.aspetta("auth_invalid")).type, "auth_invalid");
    await t.chiusa;
    assert.equal(b.ha.prese.length, 0, "la casa non e' stata nemmeno disturbata");
  } finally {
    await b.spegni();
  }
});

test("senza autenticarsi non passa niente", async () => {
  const b = await banco();
  try {
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ id: 1, type: "get_states" });
    await t.aspetta("auth_invalid");
    await t.chiusa;
    assert.deepEqual(b.ha.arrivati, []);
  } finally {
    await b.spegni();
  }
});

test("una parola che non e' JSON non fa cadere il ponte", async () => {
  const b = await banco();
  try {
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.presa.send("questo non e' json");
    await t.aspetta("auth_invalid");
    await t.chiusa;
    assert.equal(b.ponte.quantiCollegati(), 0);
  } finally {
    await b.spegni();
  }
});

test("se la casa rifiuta il ponte, il telefono lo viene a sapere invece di restare appeso", async () => {
  const b = await banco({ rifiutaIlSegno: true });
  try {
    const { segno } = b.dispositivi.abbina({ nome: "sfortunato" });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    /* Lo viene a sapere dalla chiusura, «riprova piu' tardi». Non da
     * `auth_invalid`: il segno del telefono e' buono, e l'app che legge
     * `auth_invalid` si crede staccata e smette di riprovare. */
    assert.equal((await t.chiusa).code, 1013);
    assert.equal(
      t.detti.some((uno) => uno.type === "auth_invalid"),
      false,
    );
  } finally {
    await b.spegni();
  }
});

test("Home Assistant spenta non stacca il telefono: si chiude con «riprova piu' tardi»", async () => {
  /* E' il riavvio di Home Assistant, o un suo aggiornamento: il ponte resta
   * su, la casa no. Il telefono abbinato bussa col suo segno buono. */
  const b = await banco();
  try {
    await b.ha.spegni();
    const { segno } = b.dispositivi.abbina({ nome: "di casa" });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    assert.equal((await t.chiusa).code, 1013);
    assert.equal(
      t.detti.some((uno) => uno.type === "auth_invalid"),
      false,
    );
    assert.equal(b.ponte.quantiCollegati(), 0);
  } finally {
    await b.spegni();
  }
});

test("staccare un telefono dalla console butta giu' il suo filo", async () => {
  const b = await banco();
  try {
    const { segno, dispositivo } = b.dispositivi.abbina({ nome: "da staccare" });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    await t.aspetta("auth_ok");
    assert.equal(b.ponte.quantiCollegati(), 1);

    b.dispositivi.stacca(dispositivo.id);
    assert.equal(b.ponte.scollega(dispositivo.id), 1);
    await t.chiusa;
    assert.equal(b.ponte.quantiCollegati(), 0);
  } finally {
    await b.spegni();
  }
});

test("il telefono riabbinato stacca se stesso di prima, e il suo vecchio filo si chiude", async () => {
  const b = await banco();
  try {
    const prima = b.dispositivi.abbina({ nome: "Telefono Android" });
    const dopo = b.dispositivi.abbina({ nome: "Telefono Android" });
    const vecchio = telefono(b.indirizzo);
    await vecchio.aperta;
    await vecchio.aspetta("auth_required");
    vecchio.manda({ type: "auth", access_token: prima.segno });
    await vecchio.aspetta("auth_ok");
    const nuovo = telefono(b.indirizzo);
    await nuovo.aperta;
    await nuovo.aspetta("auth_required");
    nuovo.manda({ type: "auth", access_token: dopo.segno });
    await nuovo.aspetta("auth_ok");

    /* Un segno sbagliato: non stacca niente. */
    nuovo.manda({
      id: 7,
      type: "ponte/telefono/sostituisci",
      vecchio: prima.dispositivo.id,
      segno: "no",
    });
    await attendi(() => nuovo.detti.some((uno) => uno.id === 7));
    assert.deepEqual(nuovo.detti.find((uno) => uno.id === 7).result, { staccato: false });
    assert.equal(b.dispositivi.quantiDiCasa(), 2);

    nuovo.manda({
      id: 8,
      type: "ponte/telefono/sostituisci",
      vecchio: prima.dispositivo.id,
      segno: prima.segno,
    });
    await attendi(() => nuovo.detti.some((uno) => uno.id === 8));
    assert.deepEqual(nuovo.detti.find((uno) => uno.id === 8).result, { staccato: true });
    await vecchio.chiusa;
    assert.equal(b.dispositivi.quantiDiCasa(), 1);
    assert.equal(b.ponte.quantiCollegati(), 1);
    nuovo.chiudi();
  } finally {
    await b.spegni();
  }
});

test("sostituito il vecchio, il nuovo ne prende la persona e la Salute passa a lui", async () => {
  const b = await banco();
  try {
    const utente = "0a1b2c3d4e5f60718293a4b5c6d7e8f9";
    const prima = b.dispositivi.abbina({ nome: "iPhone", utente });
    /* Un codice di prima, senza «per chi». */
    const dopo = b.dispositivi.abbina({ nome: "iPhone" });
    const passati = [];
    const visti = [];
    b.ponte.ilCorpo = {
      riconosce: (tipo) => String(tipo).startsWith("ponte/salute/"),
      async rispondi(detto, { dispositivo }) {
        visti.push(dispositivo?.utente || "");
        return { id: detto.id, type: "result", success: true, result: {} };
      },
      async passaIlTelefono(vecchio, nuovo, { utente: diChi }) {
        passati.push({ vecchio, nuovo, diChi });
        return true;
      },
    };
    const nuovo = telefono(b.indirizzo);
    await nuovo.aperta;
    await nuovo.aspetta("auth_required");
    nuovo.manda({ type: "auth", access_token: dopo.segno });
    await nuovo.aspetta("auth_ok");
    nuovo.manda({
      id: 8,
      type: "ponte/telefono/sostituisci",
      vecchio: prima.dispositivo.id,
      segno: prima.segno,
    });
    await attendi(() => nuovo.detti.some((uno) => uno.id === 8));
    assert.deepEqual(passati, [
      { vecchio: prima.dispositivo.id, nuovo: dopo.dispositivo.id, diChi: utente },
    ]);
    /* Il filo lo sa da subito, senza ricollegarsi. */
    nuovo.manda({ id: 9, type: "ponte/salute/stato" });
    await attendi(() => nuovo.detti.some((uno) => uno.id === 9));
    assert.deepEqual(visti, [utente]);
    nuovo.chiudi();
  } finally {
    await b.spegni();
  }
});

test("il telefono dice chi e': cambia solo la sua riga, e il nome segue il modello", async () => {
  const b = await banco();
  try {
    const mio = b.dispositivi.abbina({ nome: "Telefono Android", sistema: "android" });
    const altro = b.dispositivi.abbina({ nome: "Telefono Android", sistema: "android" });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: mio.segno });
    await t.aspetta("auth_ok");

    /* Un identificativo nel messaggio non conta: vale il telefono del filo. */
    t.manda({
      id: 9,
      type: "ponte/telefono/chi-sono",
      id_telefono: altro.dispositivo.id,
      marca: "Samsung",
      modello: "Galaxy S24 Ultra",
      proprietario: "Persona 1",
    });
    await attendi(() => t.detti.some((uno) => uno.id === 9));
    assert.deepEqual(t.detti.find((uno) => uno.id === 9).result, { cambiato: true });
    const righe = b.dispositivi.elenco();
    assert.equal(
      righe.find((uno) => uno.id === mio.dispositivo.id).nome,
      "Galaxy S24 Ultra di Persona 1",
    );
    assert.equal(righe.find((uno) => uno.id === altro.dispositivo.id).nome, "Telefono Android");
    /* E a Home Assistant non arriva. */
    assert.equal(
      b.ha.arrivati.some((uno) => uno.type === "ponte/telefono/chi-sono"),
      false,
    );
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("quando il telefono se ne va, il filo con la casa si chiude", async () => {
  const b = await banco();
  try {
    const { segno } = b.dispositivi.abbina({ nome: "passeggero" });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    await t.aspetta("auth_ok");
    assert.equal(b.ha.prese.length, 1);

    t.chiudi();
    await attendi(() => b.ponte.quantiCollegati() === 0);
    await attendi(() => b.ha.prese[0].viva === false);
  } finally {
    await b.spegni();
  }
});

test("due telefoni hanno due fili distinti", async () => {
  const b = await banco();
  try {
    const uno = b.dispositivi.abbina({ nome: "uno" });
    const due = b.dispositivi.abbina({ nome: "due" });
    const ta = telefono(b.indirizzo);
    const tb = telefono(b.indirizzo);
    await Promise.all([ta.aperta, tb.aperta]);
    await Promise.all([ta.aspetta("auth_required"), tb.aspetta("auth_required")]);
    ta.manda({ type: "auth", access_token: uno.segno });
    tb.manda({ type: "auth", access_token: due.segno });
    await Promise.all([ta.aspetta("auth_ok"), tb.aspetta("auth_ok")]);

    assert.equal(b.ponte.quantiCollegati(), 2);
    assert.equal(b.ha.prese.length, 2);
    assert.equal(b.ponte.collegatiPerDispositivo().size, 2);
    ta.chiudi();
    tb.chiudi();
  } finally {
    await b.spegni();
  }
});

test("una raffica oltre il limite chiude il collegamento invece di girarla alla casa", async () => {
  const b = await banco();
  try {
    const { segno } = b.dispositivi.abbina({ nome: "impazzito" });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    await t.aspetta("auth_ok");

    for (let i = 0; i < 800; i += 1) t.manda({ id: i + 1, type: "ping" });
    await t.chiusa;
    assert.ok(b.ha.arrivati.length < 800, `la casa ne ha visti ${b.ha.arrivati.length}, non tutti`);
  } finally {
    await b.spegni();
  }
});

test("il saluto alla casa dice se e' viva", async () => {
  const b = await banco();
  try {
    const casa = new Casa({ indirizzo: b.ha.indirizzo, segno: SEGNO_DEL_SUPERVISOR });
    assert.deepEqual(await casa.saluta(), { viva: true });
    const morta = new Casa({ indirizzo: "http://127.0.0.1:1", segno: "x" });
    assert.equal((await morta.saluta()).viva, false);
  } finally {
    await b.spegni();
  }
});

/* ─── Attese ─────────────────────────────────────────────────────────────── */

const nuovoGiro = (millesimi = 5) => new Promise((ok) => setTimeout(ok, millesimi));

async function attendi(condizione, entro = 5000) {
  const fine = Date.now() + entro;
  let ultimo;
  while (Date.now() < fine) {
    ultimo = condizione();
    if (ultimo) return ultimo;
    await nuovoGiro();
  }
  throw new Error("l'attesa e' scaduta");
}

/* ─── Il mucchio: gli eventi da fuori casa ───────────────────────────────── */

/* Perche' questa prova esiste, e cos'era il difetto.
 *
 * Dentro casa un evento verso il telefono e' un messaggio su un socket della
 * rete locale, e non costa niente. Da fuori si passa dal centralino, e quando
 * stava su Cloudflare **ogni messaggio era una richiesta contata**: il piano
 * gratuito ne dava centomila al giorno, e una casa vera manda cinque eventi al
 * secondo. Facevano quarantamila all'ora — due ore e mezza di plancia aperta,
 * e il centralino si spegneva per tutti fino a mezzanotte. E' arrivato
 * l'avviso di Cloudflare al novanta per cento.
 *
 * Quindi da fuori gli eventi partono **insieme**, e quello che si prova qui e'
 * che il raggruppamento non cambi niente di quello che conta: l'ordine in cui
 * Home Assistant ha parlato, e il fatto che una risposta non aspetti. */

/* Un evento come lo manda Home Assistant, con dentro il numero della
 * sottoscrizione. */
const unEvento = (numero, entita) =>
  JSON.stringify({
    id: numero,
    type: "event",
    event: {
      event_type: "state_changed",
      data: { entity_id: entita, new_state: { state: "on" } },
    },
  });

async function dalCentralino(b) {
  const { segno } = b.dispositivi.abbina({ nome: "telefono di fuori" });
  const t = telefono(b.indirizzo);
  await t.aperta;
  await t.aspetta("auth_required");
  t.manda({ type: "auth", access_token: segno });
  await t.aspetta("auth_ok");
  /* Il filo con Home Assistant: e' quello che la casa finta ha appena
   * accettato, e da li' si spingono gli eventi. */
  await attendi(() => b.ha.prese.length >= 1);
  return { t, ha: b.ha.prese[b.ha.prese.length - 1] };
}

test("da fuori casa gli eventi arrivano in un mucchio, non uno per uno", async () => {
  const b = await banco({}, { da: "centralino 1.2.3.4", mucchio: true });
  try {
    const { t, ha } = await dalCentralino(b);
    const prima = t.grezzi.length;

    ha.manda(unEvento(1, "light.cucina"));
    ha.manda(unEvento(1, "light.salotto"));
    ha.manda(unEvento(1, "sensor.frigo"));

    /* Una busta sola, dopo la finestra. Tre messaggi, una richiesta. */
    await attendi(() => t.grezzi.length > prima, 4000);
    await attendi(() => t.detti.filter((uno) => uno.type === "event").length === 3, 4000);
    const nuove = t.grezzi.slice(prima);
    assert.equal(nuove.length, 1, `buste: ${nuove.length}`);
    assert.ok(nuove[0].startsWith(SEGNO_DEL_MUCCHIO));
    /* E dentro, nell'ordine in cui la casa ha parlato. */
    const dentro = nuove[0]
      .slice(SEGNO_DEL_MUCCHIO.length)
      .split("\n")
      .map((uno) => JSON.parse(uno));
    assert.deepEqual(
      dentro.map((uno) => uno.event.data.entity_id),
      ["light.cucina", "light.salotto", "sensor.frigo"],
    );
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("una risposta non aspetta il mucchio, e non scavalca gli eventi di prima", async () => {
  const b = await banco({}, { da: "centralino 1.2.3.4", mucchio: true });
  try {
    const { t, ha } = await dalCentralino(b);
    const prima = t.grezzi.length;

    /* Un evento entra nel mucchio; la risposta che arriva subito dopo lo fa
     * partire e parte anche lei. Chi accende una luce non aspetta un secondo,
     * e la tessera non si disegna col valore di prima. */
    ha.manda(unEvento(1, "light.cucina"));
    ha.manda(JSON.stringify({ id: 9, type: "result", success: true, result: null }));

    await attendi(() => t.detti.some((uno) => uno.id === 9), 2000);
    const nuove = t.grezzi.slice(prima);
    /* Due buste: l'evento da solo — uno non e' un mucchio — e la risposta. */
    assert.equal(nuove.length, 2, `buste: ${JSON.stringify(nuove)}`);
    assert.equal(JSON.parse(nuove[0]).type, "event");
    assert.equal(JSON.parse(nuove[1]).id, 9);
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("in casa non si raggruppa niente: la finestra sarebbe un ritardo per niente", async () => {
  const b = await banco({}, { da: "192.168.1.9", mucchio: true });
  try {
    const { t, ha } = await dalCentralino(b);
    const prima = t.grezzi.length;
    ha.manda(unEvento(1, "light.cucina"));
    ha.manda(unEvento(1, "light.salotto"));
    await attendi(() => t.grezzi.length - prima === 2, 2000);
    for (const una of t.grezzi.slice(prima)) {
      assert.equal(una.startsWith(SEGNO_DEL_MUCCHIO), false);
    }
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("un telefono che non sa spacchettare riceve un messaggio per evento", async () => {
  const b = await banco({}, { da: "centralino 1.2.3.4", mucchio: false });
  try {
    const { t, ha } = await dalCentralino(b);
    const prima = t.grezzi.length;
    ha.manda(unEvento(1, "light.cucina"));
    ha.manda(unEvento(1, "light.salotto"));
    await attendi(() => t.grezzi.length - prima === 2, 2000);
    for (const una of t.grezzi.slice(prima)) {
      assert.equal(una.startsWith(SEGNO_DEL_MUCCHIO), false);
    }
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("quello che era nel mucchio parte prima che il filo si chiuda", async () => {
  const b = await banco({}, { da: "centralino 1.2.3.4", mucchio: true });
  try {
    const { t, ha } = await dalCentralino(b);
    const prima = t.grezzi.length;
    const collegamento = [...b.ponte.collegamenti][0];
    ha.manda(unEvento(1, "light.cucina"));
    ha.manda(unEvento(1, "light.salotto"));
    /* Si aspetta che siano **nel mucchio** — mandarli e' un giro di socket, e
     * chiudere prima proverebbe un'altra cosa — e poi si chiude dentro la
     * finestra: due eventi raccolti e mai mandati sarebbero due tessere col
     * valore di prima. */
    await attendi(() => collegamento._mucchio.length === 2);
    collegamento.chiudi(1000, "");
    await attendi(() => t.grezzi.length > prima, 2000);
    const nuove = t.grezzi.slice(prima);
    assert.ok(nuove[0].startsWith(SEGNO_DEL_MUCCHIO), `arrivato: ${nuove[0]}`);
    assert.equal(nuove[0].slice(SEGNO_DEL_MUCCHIO.length).split("\n").length, 2);
  } finally {
    await b.spegni();
  }
});

test("un telefono intestato a uno non vede la plancia riservata a un altro", async () => {
  /* La prova che mancava, e che e' mancata dove si sente: in casa.
   *
   * Le altre passavano `chiChiede` a mano alle commissioni. Provavano la
   * **regola**, che era giusta, e non il **collegamento**, che era rotto: il
   * ponte l'utente lo chiede a quello che torna da `riconosci`, e la' veniva
   * buttato via. La risposta era sempre «non si sa», e «non si sa» vuol dire
   * «vede tutto». Qui si passa dal filo vero, con un telefono che si
   * autentica col suo segno, percio' se quel passo si rompe di nuovo questa
   * prova diventa rossa. */
  const LEI = "a".repeat(32);
  const LUI = "b".repeat(32);
  const b = await banco({}, { conLePlance: true });
  try {
    b.plance.chiLaVede("primary", [LEI]);
    const { segno } = b.dispositivi.abbina({
      nome: "il telefono di lui",
      sistema: "android",
      utente: LUI,
    });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    await t.aspetta("auth_ok");

    t.manda({ id: 3, type: "ponte/plancia" });
    await attendi(() => t.detti.find((uno) => uno.id === 3));
    const risposta = t.detti.find((uno) => uno.id === 3);
    assert.equal(risposta.success, false, "la plancia di lei non si apre a lui");
    assert.equal(risposta.error.code, NIENTE_PER_TE);
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("e un telefono intestato a chi la vede la apre", async () => {
  /* L'altra meta': un cancello che non si apre mai e' rotto anche lui. */
  const LEI = "a".repeat(32);
  const b = await banco({}, { conLePlance: true });
  try {
    b.plance.chiLaVede("primary", [LEI]);
    const { segno } = b.dispositivi.abbina({
      nome: "il telefono di lei",
      sistema: "ios",
      utente: LEI,
    });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    await t.aspetta("auth_ok");

    t.manda({ id: 4, type: "ponte/plancia" });
    await attendi(() => t.detti.find((uno) => uno.id === 4));
    const risposta = t.detti.find((uno) => uno.id === 4);
    assert.equal(risposta.success, true);
    assert.equal(risposta.result.plance.length, 1);
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

/* ─── La dogana, sul filo vero ───────────────────────────────────────────── */

/* Chi amministra, per un `utenti.js` finto: lui si', lei no. */
const AMMINISTRA = "c".repeat(32);
const NON_AMMINISTRA = "d".repeat(32);
const utentiFinti = {
  amministratore: async (chi) => chi === AMMINISTRA,
  amministratoreSubito: (chi) => chi === AMMINISTRA,
};

async function dentroCome(b, utente) {
  const { segno } = b.dispositivi.abbina({ nome: "telefono", sistema: "ios", utente });
  const t = telefono(b.indirizzo);
  await t.aperta;
  await t.aspetta("auth_required");
  t.manda({ type: "auth", access_token: segno });
  await t.aspetta("auth_ok");
  return t;
}

const laRisposta = async (t, id) => {
  await attendi(() => t.detti.find((uno) => uno.id === id));
  return t.detti.find((uno) => uno.id === id);
};

test("un telefono di chi non amministra non si fa un gettone, e non tocca gli utenti", async () => {
  const b = await banco({}, { utenti: utentiFinti });
  try {
    const t = await dentroCome(b, NON_AMMINISTRA);
    t.manda({ id: 1, type: "auth/long_lived_access_token", client_name: "x", lifespan: 3650 });
    t.manda({ id: 2, type: "config/auth/list" });
    t.manda({ id: 3, type: "call_service", domain: "homeassistant", service: "restart" });
    t.manda({ id: 4, type: "subscribe_events" });
    t.manda({ id: 5, type: "get_states" });
    t.manda({ id: 6, type: "call_service", domain: "light", service: "turn_on" });
    for (const id of [1, 2, 3, 4]) {
      const no = await laRisposta(t, id);
      assert.deepEqual(
        { type: no.type, success: no.success, code: no.error.code },
        { type: "result", success: false, code: "unauthorized" },
        `il ${id} doveva essere rifiutato`,
      );
    }
    /* Quello che serve a guardare e usare la casa passa com'era. */
    assert.equal((await laRisposta(t, 5)).success, true);
    assert.equal((await laRisposta(t, 6)).success, true);
    assert.deepEqual(
      b.ha.arrivati.map((detto) => detto.type).sort(),
      ["call_service", "get_states"],
      "a Home Assistant e' arrivato solo quello che passa",
    );
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("chi amministra passa quasi con tutto, ma le credenziali e il Supervisor no", async () => {
  const b = await banco({}, { utenti: utentiFinti });
  try {
    const t = await dentroCome(b, AMMINISTRA);
    t.manda({ id: 1, type: "config/entity_registry/update", entity_id: "light.x" });
    t.manda({ id: 2, type: "auth/long_lived_access_token", client_name: "x", lifespan: 1 });
    t.manda({ id: 3, type: "supervisor/api", endpoint: "/addons/self/info", method: "get" });
    t.manda({ id: 4, type: "call_service", domain: "hassio", service: "addon_stdin" });
    t.manda({ id: 5, type: "call_service", domain: "shell_command", service: "qualunque" });
    assert.equal((await laRisposta(t, 1)).success, true);
    for (const id of [2, 3, 4, 5]) {
      assert.equal((await laRisposta(t, id)).error.code, "unauthorized", `il ${id}`);
    }
    assert.deepEqual(
      b.ha.arrivati.map((detto) => detto.type),
      ["config/entity_registry/update"],
    );
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("chi amministra non mette programmi in Home Assistant, e non la spegne", async () => {
  /* I giri che una revisione ha trovato, sul filo vero: una risorsa delle
   * dashboard che punta a un programma messo fuori — girerebbe nel browser di
   * chi amministra davvero, con tutti i suoi poteri — una configurazione di
   * dashboard, un pacchetto di HACS, un backup intero, e lo spegnimento di
   * Home Assistant. Accanto, quello che l'app e la plancia mandano davvero da
   * chi amministra, che deve continuare ad arrivare. Vale per un telefono
   * intestato a chi amministra; uno di prima, senza nessuno addosso, non
   * amministra piu' (la prova dell'audit, qui sotto). */
  for (const chi of [AMMINISTRA]) {
    const b = await banco({}, { utenti: utentiFinti });
    try {
      const t = await dentroCome(b, chi);
      t.manda({
        id: 1,
        type: "lovelace/resources/create",
        res_type: "module",
        url: "https://altrove.example/x.js",
      });
      t.manda({ id: 2, type: "lovelace/config/save", config: { views: [] } });
      t.manda({ id: 3, type: "hacs/repository/download", repository: "123" });
      t.manda({ id: 4, type: "call_service", domain: "hassio", service: "backup_full" });
      t.manda({ id: 5, type: "call_service", domain: "homeassistant", service: "stop" });
      t.manda({
        id: 6,
        type: "call_service",
        domain: "update",
        service: "install",
        target: { entity_id: "update.gdahome_update" },
      });
      t.manda({ id: 7, type: "call_service", domain: "homeassistant", service: "restart" });
      t.manda({ id: 8, type: "lovelace/resources" });
      t.manda({ id: 9, type: "frontend/set_user_data", key: "x", value: 1 });
      /* Il Marketplace, che e' HACS dentro Home Assistant: e il suo avviso,
       * che e' un consenso e si da' solo da `ponte/marketplace/accetta`. */
      t.manda({ id: 10, type: "marketplace/warning/accept" });
      t.manda({ id: 11, type: "marketplace/repository/install", repository: "123" });
      for (const id of [1, 2, 3, 4, 5, 10, 11]) {
        assert.equal((await laRisposta(t, id)).error.code, "unauthorized", `${chi}: il ${id}`);
      }
      for (const id of [6, 7, 8, 9]) {
        assert.equal((await laRisposta(t, id)).success, true, `${chi}: il ${id}`);
      }
      assert.deepEqual(
        b.ha.arrivati.map((detto) =>
          detto.type === "call_service" ? `${detto.domain}.${detto.service}` : detto.type,
        ),
        ["update.install", "homeassistant.restart", "lovelace/resources", "frontend/set_user_data"],
        "a Home Assistant e' arrivato solo quello che passa",
      );
      t.chiudi();
    } finally {
      await b.spegni();
    }
  }
});

test("un telefono di prima, senza nessuno addosso, non amministra e non vede telecamere", async () => {
  /* Dall'audit di sicurezza: un telefono abbinato prima che i telefoni si
   * intestassero a un utente passava per uno che amministra, e alla dogana
   * passava tutto — anche le telecamere. Adesso usa la casa come chi non
   * amministra, e le telecamere non le vede proprio: «non si sa» non e' un
   * si'. */
  const b = await banco({}, { utenti: utentiFinti, conLePlance: true });
  try {
    b.plance.chiLaVede("primary", [AMMINISTRA]);
    const t = await dentroCome(b, "");
    t.manda({ id: 1, type: "config/entity_registry/update", entity_id: "light.x" });
    t.manda({ id: 2, type: "config/auth/list" });
    t.manda({ id: 3, type: "camera/stream", entity_id: "camera.cancello" });
    t.manda({ id: 4, type: "auth/sign_path", path: "/api/camera_proxy/camera.cancello" });
    t.manda({ id: 5, type: "call_service", domain: "camera", service: "snapshot" });
    t.manda({ id: 6, type: "ponte/plance/elenco" });
    t.manda({ id: 7, type: "ponte/plancia" });
    /* Quello che chi non amministra usa per guardare la casa passa ancora. */
    t.manda({ id: 8, type: "get_states" });
    assert.equal((await laRisposta(t, 1)).error.code, "unauthorized");
    assert.equal((await laRisposta(t, 2)).error.code, "unauthorized");
    for (const id of [3, 4]) {
      const detta = await laRisposta(t, id);
      assert.equal(detta.success, false, `il ${id} doveva essere rifiutato`);
      assert.match(detta.error.message, /telecamer/);
    }
    assert.equal((await laRisposta(t, 5)).success, false);
    assert.deepEqual((await laRisposta(t, 6)).result.plance, []);
    assert.equal((await laRisposta(t, 7)).error.code, NIENTE_PER_TE);
    assert.equal((await laRisposta(t, 8)).success, true);
    assert.deepEqual(
      b.ha.arrivati.map((detto) => detto.type),
      ["get_states"],
      "a Home Assistant arriva solo la lettura degli stati",
    );
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("chi amministra davvero, intestato, passa ancora come prima", async () => {
  const b = await banco({}, { utenti: utentiFinti });
  try {
    const t = await dentroCome(b, AMMINISTRA);
    t.manda({ id: 1, type: "config/entity_registry/update", entity_id: "light.x" });
    t.manda({ id: 2, type: "camera/stream", entity_id: "camera.cancello" });
    assert.equal((await laRisposta(t, 1)).success, true);
    assert.equal((await laRisposta(t, 2)).success, true);
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("chi non si sa se amministra non amministra: senza `utenti` un telefono intestato non passa", async () => {
  const b = await banco();
  try {
    const t = await dentroCome(b, NON_AMMINISTRA);
    t.manda({ id: 1, type: "config/entity_registry/update", entity_id: "light.x" });
    assert.equal((await laRisposta(t, 1)).error.code, "unauthorized");
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("chi apre il filo e non si presenta viene chiuso", async (contesto) => {
  contesto.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const presa = {
    manda() {},
    ping() {},
    chiusaCon: null,
    chiudi(codice, motivo) {
      this.chiusaCon = { codice, motivo };
    },
  };
  const ponte = new Ponte({ casa: {}, dispositivi: {}, registro: null });
  ponte.accogli(presa);
  contesto.mock.timers.tick(ATTESA_DEL_SEGNO - 1);
  assert.equal(presa.chiusaCon, null);
  contesto.mock.timers.tick(2);
  assert.equal(presa.chiusaCon?.codice, 1008);
  assert.equal(ponte.quantiCollegati(), 0);
});

test("un elenco di comandi non porta a Home Assistant quelli della plancia", async () => {
  /* Un elenco non passa dalle commissioni, che le riconoscono uno per uno:
   * senza questa regola un `dashboardmodern/config/set` dentro un elenco
   * finiva a Home Assistant, dove l'integrazione lo avrebbe eseguito come se
   * l'avesse chiesto il Supervisor. */
  const b = await banco({}, { utenti: utentiFinti, conLePlance: true });
  try {
    const t = await dentroCome(b, NON_AMMINISTRA);
    t.presa.send(
      JSON.stringify([
        { id: 1, type: "dashboardmodern/config/set", snapshot: { values: {} } },
        { id: 2, type: "ponte/plance/togli", profilo: "primary" },
        { id: 3, type: "get_states" },
      ]),
    );
    assert.equal((await laRisposta(t, 1)).error.code, "unauthorized");
    assert.equal((await laRisposta(t, 2)).error.code, "unauthorized");
    assert.equal((await laRisposta(t, 3)).success, true);
    assert.deepEqual(
      b.ha.arrivati.map((detto) => detto.type),
      ["get_states"],
    );
    assert.equal(b.plance.elenco().length, 1, "e la plancia e' ancora li'");
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("la licenza dice «telefono di prova» al telefono della casa di prova, e a nessun altro", async () => {
  /* Chi rivede l'app per i negozi entra col codice della casa di prova, e la
   * casa di prova e' Premium: l'app, solo su quel telefono, lascia in vista
   * gli abbonamenti. Lo sa perche' glielo dice la casa, qui. */
  const licenze = {
    limitata: false,
    stato: () => ({
      attive: true,
      gdahome: { attiva: true, origine: "regalo" },
      gettoni: { gdahome: "gettone" },
    }),
  };
  const b = await banco({}, { licenze });
  try {
    const comeRisponde = async ({ segno }) => {
      const t = telefono(b.indirizzo);
      await t.aperta;
      await t.aspetta("auth_required");
      t.manda({ type: "auth", access_token: segno });
      await t.aspetta("auth_ok");
      t.manda({ id: 1, type: "ponte/licenza/stato" });
      const detto = await laRisposta(t, 1);
      t.chiudi();
      return detto;
    };

    const diProva = await comeRisponde(
      b.dispositivi.abbina({ nome: "Revisione", sistema: "ios", finoA: Date.now() + 60_000 }),
    );
    assert.equal(diProva.success, true);
    assert.equal(diProva.result.telefonoDiProva, true);
    assert.equal(diProva.result.gdahome.attiva, true, "e la casa resta Premium");

    const diCasa = await comeRisponde(
      b.dispositivi.abbina({ nome: "Di casa", sistema: "android" }),
    );
    assert.equal(diCasa.success, true);
    assert.equal("telefonoDiProva" in diCasa.result, false);
    assert.equal(diCasa.result.gdahome.attiva, true);
  } finally {
    await b.spegni();
  }
});

/* ─── Chi entra, dopo la verifica di sicurezza ───────────────────────────── */

test("su un filo fatto con la chiave di un telefono non entra il segno di un altro", async () => {
  let delFilo = null;
  const b = await banco({}, { chi: () => delFilo });
  try {
    const uno = b.dispositivi.abbina({ nome: "uno", sistema: "ios" });
    const due = b.dispositivi.abbina({ nome: "due", sistema: "ios" });
    /* La stretta di mano l'ha fatta «uno»; il segno e' di «due». */
    delFilo = uno.dispositivo.id;
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: due.segno });
    await t.aspetta("auth_invalid");
    await t.chiusa;
    assert.equal(b.ha.prese.length, 0, "il filo con la casa non si apre nemmeno");

    /* E il suo segno, sul suo filo, passa com'e' sempre passato. */
    const giusto = telefono(b.indirizzo);
    await giusto.aperta;
    await giusto.aspetta("auth_required");
    giusto.manda({ type: "auth", access_token: uno.segno });
    await giusto.aspetta("auth_ok");
    giusto.chiudi();
  } finally {
    await b.spegni();
  }
});

/* Un `utenti.js` finto che si puo' cambiare a meta' prova. */
function utentiCheCambiano(vivi) {
  const chiAscolta = new Set();
  return {
    vivi,
    amministratore: async () => false,
    amministratoreSubito: () => false,
    eVivo: async (chi) => vivi.has(chi),
    quandoCambia(ascolta) {
      chiAscolta.add(ascolta);
      return () => chiAscolta.delete(ascolta);
    },
    rinfresca() {
      const elenco = [...vivi].map((id) => ({ id, attivo: true }));
      elenco.push({ id: "f".repeat(32), attivo: true });
      for (const ascolta of chiAscolta) ascolta(elenco);
    },
  };
}

test("il telefono di un utente tolto da Home Assistant non entra, e se era dentro esce", async () => {
  const LEI = "a".repeat(32);
  const LUI = "b".repeat(32);
  const utenti = utentiCheCambiano(new Set([LEI]));
  const b = await banco({}, { utenti });
  try {
    /* Lui non c'e' piu': non entra. */
    const suo = b.dispositivi.abbina({ nome: "di lui", sistema: "ios", utente: LUI });
    const fuori = telefono(b.indirizzo);
    await fuori.aperta;
    await fuori.aspetta("auth_required");
    fuori.manda({ type: "auth", access_token: suo.segno });
    await fuori.aspetta("auth_invalid");
    await fuori.chiusa;

    /* Lei entra; poi la si toglie, e al giro dopo dell'elenco il suo filo cade. */
    const t = await dentroCome(b, LEI);
    utenti.vivi.delete(LEI);
    utenti.rinfresca();
    await t.chiusa;
    assert.equal(t.presa.readyState, WebSocket.CLOSED);
  } finally {
    await b.spegni();
  }
});

test("un telefono staccato mentre entra non riceve il suo «auth_ok»", async () => {
  const LEI = "a".repeat(32);
  let lascia;
  const fermo = new Promise((ok) => {
    lascia = ok;
  });
  const utenti = {
    amministratore: async () => {
      await fermo;
      return false;
    },
    amministratoreSubito: () => false,
  };
  const b = await banco({}, { utenti });
  try {
    const { dispositivo, segno } = b.dispositivi.abbina({
      nome: "lei",
      sistema: "ios",
      utente: LEI,
    });
    const id = dispositivo.id;
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    /* Il ponte sta chiedendo a Home Assistant chi e': intanto lo si stacca. */
    await attendi(() => b.ha.prese.length > 0);
    b.dispositivi.stacca(id);
    b.ponte.scollega(id);
    lascia();
    await t.chiusa;
    assert.equal(
      t.detti.some((uno) => uno.type === "auth_ok"),
      false,
    );
  } finally {
    await b.spegni();
  }
});

test("dal telefono la firma di una telecamera non la fa Home Assistant: torna il percorso nudo", async () => {
  /* Il perche' sta in `dogana.js` (`firmaIlPonte`): nell'app ogni fotogramma
   * ripassa da `ponte/http`, e un indirizzo firmato col segno del ponte
   * sarebbe un lasciapassare che vale anche senza il ponte. */
  const b = await banco();
  try {
    const { segno } = b.dispositivi.abbina({ nome: "telefono di prova", utente: "a".repeat(32) });
    const t = telefono(b.indirizzo);
    await t.aperta;
    await t.aspetta("auth_required");
    t.manda({ type: "auth", access_token: segno });
    await t.aspetta("auth_ok");

    t.manda({
      id: 11,
      type: "auth/sign_path",
      path: "/api/camera_proxy/camera.cancello",
      expires: 4 * 60 * 60,
    });
    const firmata = await attendi(() => t.detti.find((uno) => uno.id === 11));
    assert.deepEqual(firmata, {
      id: 11,
      type: "result",
      success: true,
      result: { path: "/api/camera_proxy/camera.cancello" },
    });

    /* Il calendario si firma come prima, da Home Assistant. */
    t.manda({ id: 12, type: "auth/sign_path", path: "/api/calendars/calendar.casa", expires: 30 });
    await attendi(() => b.ha.arrivati.length === 1);
    assert.deepEqual(
      b.ha.arrivati.map((detto) => [detto.id, detto.path]),
      [[12, "/api/calendars/calendar.casa"]],
      "la firma della telecamera a Home Assistant non e' arrivata",
    );
    t.chiudi();
  } finally {
    await b.spegni();
  }
});

test("il citofono fra i pannelli: dal filo di uno al filo dell'altro, e chi chiude se ne va", async () => {
  const b = await banco({}, { conLePlance: true });
  try {
    b.ponte.citofono = new IlCitofono();
    const entra = async (nome) => {
      const { segno } = b.dispositivi.abbina({ nome, sistema: "android", utente: "c".repeat(32) });
      const t = telefono(b.indirizzo);
      await t.aperta;
      await t.aspetta("auth_required");
      t.manda({ type: "auth", access_token: segno });
      await t.aspetta("auth_ok");
      return t;
    };
    const cucina = await entra("Cucina");
    const camera = await entra("Camera");
    cucina.manda({ id: 5, type: "ponte/citofono/ascolta" });
    await attendi(() => cucina.detti.find((uno) => uno.id === 5));
    camera.manda({ id: 9, type: "ponte/citofono/ascolta" });
    await attendi(() => camera.detti.find((uno) => uno.id === 9 && uno.type === "result"));
    const io = camera.detti.find((uno) => uno.id === 9).result;
    assert.deepEqual(
      io.altri.map((uno) => uno.nome),
      ["Cucina"],
    );
    const cucinaE = io.altri[0].chi;
    /* La cucina sa che c'e' la camera: un evento col suo numero. */
    await attendi(() => cucina.detti.some((uno) => uno.id === 5 && uno.type === "event"));
    camera.manda({
      id: 10,
      type: "ponte/citofono/manda",
      a: cucinaE,
      cosa: "chiama",
      chiamata: "chiamata1",
      sdp: "v=0",
    });
    await attendi(() =>
      cucina.detti.some((uno) => uno.id === 5 && uno.event?.data?.cosa === "chiama"),
    );
    const squillo = cucina.detti.find((uno) => uno.event?.data?.cosa === "chiama").event.data;
    assert.equal(squillo.dal.nome, "Camera");
    assert.equal(squillo.sdp, "v=0");
    /* Niente di questo e' andato a Home Assistant. */
    assert.equal(
      b.ha.arrivati.some((uno) => String(uno.type).startsWith("ponte/")),
      false,
    );
    const primaDiChiudere = cucina.detti.length;
    camera.chiudi();
    await attendi(() =>
      cucina.detti
        .slice(primaDiChiudere)
        .some((uno) => uno.event?.data?.cosa === "elenco" && uno.event.data.altri.length === 0),
    );
    assert.equal(b.ponte.citofono.inAscolto, 1);
    cucina.chiudi();
  } finally {
    await b.spegni();
  }
});
