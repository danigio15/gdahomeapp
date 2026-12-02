/* Il setaccio degli stati: al pannello a muro solo quello che mostra.
 *
 * Quello che queste prove tengono fermo e' soprattutto quello che il setaccio
 * NON deve fare: tenere qualcosa senza che la pagina l'abbia chiesto, tenere
 * per sempre, tenere un evento vecchio al posto di uno nuovo, setacciare una
 * sottoscrizione che non era della pagina, lasciar indietro un'entita' appena
 * comandata. E, alla fine, che dentro il ponte vero la domanda arrivi, la
 * casella dell'add-on lo spenga, e quello che si lascia andare parta in mucchi.
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import { AL_MURO, COMANDATA_PER, DURATA_DI_SERIE, Setaccio, diChiE } from "../src/setaccio.js";
import { Ponte, SEGNO_DEL_MUCCHIO } from "../src/ponte.js";

/* Un evento come lo scrive Home Assistant: il numero in fondo. */
const evento = (numero, entita, valore = "1") =>
  `${JSON.stringify({
    type: "event",
    event: {
      event_type: "state_changed",
      data: {
        entity_id: entita,
        old_state: { entity_id: entita, state: "0" },
        new_state: { entity_id: entita, state: valore },
      },
      origin: "LOCAL",
      time_fired: "2026-12-02T10:00:00.000000+00:00",
      context: { id: "01JPROVA", parent_id: null, user_id: null },
    },
  }).slice(0, -1)},"id":${numero}}`;

const sottoscrivi = (id, tipo = "state_changed") =>
  JSON.stringify({ id, type: "subscribe_events", event_type: tipo });

/* Un orologio finto: i timer partono quando lo si dice. */
function orologioFinto() {
  let adesso = 1_000_000;
  let prossimo = 1;
  const timer = new Map();
  return {
    adesso: () => adesso,
    orologio: {
      setTimeout: (f, ms) => {
        const id = prossimo++;
        timer.set(id, { f, quando: adesso + ms });
        return id;
      },
      clearTimeout: (id) => timer.delete(id),
      setInterval: (f, ms) => {
        const id = prossimo++;
        timer.set(id, { f, quando: adesso + ms, ogni: ms });
        return id;
      },
      clearInterval: (id) => timer.delete(id),
    },
    avanti(ms) {
      const fino = adesso + ms;
      for (;;) {
        const pronti = [...timer.entries()]
          .filter(([, t]) => t.quando <= fino)
          .sort((a, b) => a[1].quando - b[1].quando);
        if (!pronti.length) break;
        const [id, t] = pronti[0];
        adesso = t.quando;
        if (t.ogni) t.quando += t.ogni;
        else timer.delete(id);
        t.f();
      }
      adesso = fino;
    },
  };
}

function setaccio(opzioni = {}) {
  const tempo = orologioFinto();
  const mandati = [];
  const s = new Setaccio({
    manda: (testi) => mandati.push(...testi),
    adesso: tempo.adesso,
    orologio: tempo.orologio,
    ...opzioni,
  });
  return { s, mandati, tempo };
}

test("legge sottoscrizione ed entita' nelle due forme, e niente d'altro", () => {
  assert.deepEqual(diChiE(evento(12, "light.cucina")), {
    sottoscrizione: 12,
    entita: "light.cucina",
  });
  const vecchia = JSON.stringify({
    id: 7,
    type: "event",
    event: { event_type: "state_changed", data: { entity_id: "sensor.uno", new_state: null } },
  });
  assert.deepEqual(diChiE(vecchia), { sottoscrizione: 7, entita: "sensor.uno" });
  /* Con gli spazi: la testa non torna, ma il JSON si'. */
  const larga = JSON.stringify(JSON.parse(vecchia), null, 1);
  assert.deepEqual(diChiE(larga), { sottoscrizione: 7, entita: "sensor.uno" });
  /* Un altro evento, una risposta, un mucchio di risposte, roba rotta. */
  assert.equal(diChiE('{"type":"event","event":{"event_type":"call_service"},"id":3}'), null);
  assert.equal(
    diChiE(
      JSON.stringify({ id: 4, type: "result", success: true, result: [{ x: "state_changed" }] }),
    ),
    null,
  );
  assert.equal(diChiE(`[${evento(1, "a.b")}]`), null);
  assert.equal(diChiE('{"type":"event","state_changed'), null);
  assert.equal(diChiE(null), null);
});

test("senza una dichiarazione passa tutto", () => {
  const { s, mandati } = setaccio();
  s.dalTelefono(sottoscrivi(5));
  assert.equal(s.alTelefono(evento(5, "sensor.potenza")), false);
  assert.equal(mandati.length, 0);
});

test("dichiarato: passa quello che si mostra, il resto si tiene, l'ultimo e basta", () => {
  const { s, mandati } = setaccio();
  s.dalTelefono(sottoscrivi(5));
  s.dalTelefono(sottoscrivi(6));
  const detto = s.dichiara({ entita: ["light.cucina"], domini: ["weather"] });
  assert.equal(detto.al_muro, true);
  assert.equal(detto.sottoscrizioni, 2);
  assert.equal(detto.dura, DURATA_DI_SERIE);

  assert.equal(s.alTelefono(evento(5, "light.cucina")), false, "mostrata: passa");
  assert.equal(s.alTelefono(evento(6, "weather.casa")), false, "il dominio intero: passa");
  assert.equal(s.alTelefono(evento(5, "sensor.potenza", "10")), true, "non mostrata: si tiene");
  assert.equal(s.alTelefono(evento(5, "sensor.potenza", "11")), true);
  assert.equal(s.alTelefono(evento(6, "sensor.potenza", "11")), true);
  assert.equal(s.stato().tenutiAdesso, 2, "una per sottoscrizione, l'ultima");
  /* Le risposte e gli altri eventi non si guardano. */
  assert.equal(s.alTelefono(JSON.stringify({ id: 5, type: "result", success: true })), false);
  assert.equal(mandati.length, 0);

  /* Il pannello cambia pagina: il sensore adesso si mostra, e parte subito
   * l'ultimo stato tenuto, per tutte e due le sottoscrizioni. */
  s.dichiara({ entita: ["light.cucina", "sensor.potenza"], domini: [] });
  assert.equal(mandati.length, 2);
  assert.deepEqual(
    mandati.map((t) => JSON.parse(t).event.data.new_state.state),
    ["11", "11"],
  );
  assert.equal(s.stato().tenutiAdesso, 0);
  assert.equal(s.alTelefono(evento(5, "sensor.potenza", "12")), false);
});

test("quello che si tiene parte dopo `ogni`, l'ultimo stato, ognuno quando tocca a lui", () => {
  const { s, mandati, tempo } = setaccio({ ogni: 60_000 });
  s.dalTelefono(sottoscrivi(5));
  s.dichiara({ entita: ["light.cucina"], dura: 30 * 60_000 });
  /* Dieci entita' che cambiano di continuo: tenute dal primo secondo. */
  for (let i = 0; i < 50; i += 1) s.alTelefono(evento(5, `sensor.rumore_${i % 10}`, String(i)));
  /* Un'altra che si comincia a tenere mezzo minuto dopo. */
  tempo.avanti(30_000);
  s.alTelefono(evento(5, "sensor.tarda", "t"));
  /* Le dieci continuano a cambiare: non per questo si fanno scavalcare. */
  for (let i = 50; i < 60; i += 1) s.alTelefono(evento(5, `sensor.rumore_${i % 10}`, String(i)));
  tempo.avanti(29_000);
  assert.equal(mandati.length, 0);
  tempo.avanti(6_000);
  assert.equal(mandati.length, 10, "le dieci, un evento ciascuna: la tarda aspetta il suo turno");
  assert.deepEqual(
    mandati.map((t) => JSON.parse(t).event.data.new_state.state).sort((a, b) => a - b),
    ["50", "51", "52", "53", "54", "55", "56", "57", "58", "59"],
  );
  tempo.avanti(30_000);
  assert.equal(mandati.length, 11);
  assert.equal(JSON.parse(mandati.at(-1)).event.data.entity_id, "sensor.tarda");
  tempo.avanti(120_000);
  assert.equal(mandati.length, 11, "niente di nuovo, niente da mandare");
});

test("«tutto», la scadenza e la chiusura lasciano andare e tornano a far passare tutto", () => {
  const { s, mandati, tempo } = setaccio();
  s.dalTelefono(sottoscrivi(5));
  s.dichiara({ entita: [], domini: [], dura: 60_000 });
  s.alTelefono(evento(5, "sensor.a"));
  assert.deepEqual(s.dichiara({ tutto: true }), { al_muro: false });
  assert.equal(mandati.length, 1);
  assert.equal(s.alTelefono(evento(5, "sensor.a")), false, "spento: passa");

  s.dichiara({ entita: [], dura: 60_000 });
  s.alTelefono(evento(5, "sensor.b"));
  tempo.avanti(60_000);
  assert.equal(mandati.length, 2, "scaduta senza essere ridetta: parte tutto");
  assert.equal(s.attivo, false);
  assert.equal(s.alTelefono(evento(5, "sensor.b")), false);

  s.dichiara({ entita: [] });
  s.alTelefono(evento(5, "sensor.c"));
  s.chiudi();
  assert.equal(mandati.length, 2, "il filo e' chiuso: non c'e' nessuno a cui mandarlo");
});

test("si setacciano solo le sottoscrizioni agli stati vive quando la pagina ha parlato", () => {
  const { s, mandati } = setaccio();
  s.dalTelefono(sottoscrivi(5));
  s.dalTelefono(sottoscrivi(8, "dashboardmodern_config"));
  s.dichiara({ entita: [] });
  /* Nata dopo (una pagina ricaricata): riceve tutto finche' non lo si ridice. */
  s.dalTelefono(sottoscrivi(9));
  assert.equal(s.alTelefono(evento(9, "sensor.a")), false);
  assert.equal(s.alTelefono(evento(8, "sensor.a")), false, "non e' una sottoscrizione agli stati");
  assert.equal(s.alTelefono(evento(5, "sensor.a")), true);
  /* Disdetta: quello che si teneva per lei si butta. */
  s.dalTelefono(JSON.stringify({ id: 30, type: "unsubscribe_events", subscription: 5 }));
  assert.equal(s.stato().tenutiAdesso, 0);
  assert.equal(s.alTelefono(evento(5, "sensor.a")), false);
  /* Ridetta: adesso c'e' anche la nuova. */
  assert.equal(s.dichiara({ entita: [] }).sottoscrizioni, 1);
  assert.equal(s.alTelefono(evento(9, "sensor.a")), true);
  assert.equal(mandati.length, 0);
});

test("un'entita' comandata dal pannello parte subito, e passa per un po'", () => {
  const { s, mandati, tempo } = setaccio();
  s.dalTelefono(sottoscrivi(5));
  s.dichiara({ entita: [] });
  s.alTelefono(evento(5, "light.studio", "off"));
  s.dalTelefono(
    JSON.stringify({
      id: 40,
      type: "call_service",
      domain: "light",
      service: "turn_on",
      target: { entity_id: ["light.studio"] },
    }),
  );
  assert.equal(mandati.length, 1);
  assert.equal(s.alTelefono(evento(5, "light.studio", "on")), false);
  tempo.avanti(COMANDATA_PER + 1);
  assert.equal(s.alTelefono(evento(5, "light.studio", "on")), true);
});

test("una dichiarazione storta non cambia niente", () => {
  const { s } = setaccio();
  s.dalTelefono(sottoscrivi(5));
  assert.throws(() => s.dichiara({ entita: "light.cucina" }));
  assert.throws(() => s.dichiara({ entita: [3] }));
  assert.throws(() => s.dichiara({ domini: Array.from({ length: 101 }, (_, i) => `d${i}`) }));
  assert.equal(s.attivo, false);
  assert.equal(s.alTelefono(evento(5, "sensor.a")), false);
});

/* ─── Dentro il ponte ──────────────────────────────────────────────────── */

function filoNelPonte({ setaccio: opzioni, mucchio = false } = {}) {
  const alTelefono = [];
  const allaCasa = [];
  let dallaCasa = null;
  const casa = {
    apriIlFilo: async ({ onMessaggio }) => {
      dallaCasa = onMessaggio;
      return {
        manda: (t) => {
          allaCasa.push(t);
          return true;
        },
        chiudi: () => {},
      };
    },
  };
  const dispositivi = { riconosci: () => ({ id: "pannello-1", nome: "Pannello di prova" }) };
  const ponte = new Ponte({
    casa,
    dispositivi,
    registro: { info() {}, attenzione() {}, errore() {} },
    setaccio: opzioni,
  });
  const presa = { manda: (t) => alTelefono.push(t), chiudi() {}, ping() {} };
  const collegamento = ponte.accogli(presa, { da: "192.0.2.10", mucchio });
  return {
    collegamento,
    ponte,
    alTelefono,
    allaCasa,
    dalTelefono: (t) => presa.onMessaggio(t),
    dallaCasa: (t) => dallaCasa(t),
    async entra() {
      presa.onMessaggio(JSON.stringify({ type: "auth", access_token: "x" }));
      await new Promise((ok) => setImmediate(ok));
      await new Promise((ok) => setImmediate(ok));
    },
    chiudi: () => collegamento.chiudi(),
  };
}

test("nel ponte: la pagina chiede, il ponte setaccia, e il tenuto parte in mucchi", async () => {
  const f = filoNelPonte({ mucchio: true });
  await f.entra();
  f.dalTelefono(sottoscrivi(5));
  assert.deepEqual(JSON.parse(f.allaCasa.at(-1)), JSON.parse(sottoscrivi(5)));
  f.dalTelefono(JSON.stringify({ id: 6, type: AL_MURO, entita: ["light.cucina"], domini: [] }));
  const risposta = JSON.parse(f.alTelefono.at(-1));
  assert.equal(risposta.id, 6);
  assert.equal(risposta.success, true);
  assert.equal(risposta.result.al_muro, true);
  assert.equal(f.allaCasa.length, 1, "la domanda non va a Home Assistant");

  const prima = f.alTelefono.length;
  f.dallaCasa(evento(5, "light.cucina"));
  for (let i = 0; i < 70; i += 1) f.dallaCasa(evento(5, `sensor.rumore_${i}`));
  assert.equal(f.alTelefono.length, prima + 1, "al telefono solo la luce");
  assert.equal(f.collegamento.setaccio.stato().tenutiAdesso, 70);
  /* L'analisi del pannello lo vede, da `comeECollegato`. */
  const visto = f.ponte.comeECollegato("pannello-1")[0].setaccio;
  assert.equal(visto.attivo, true);
  assert.equal(visto.entita, 1);
  assert.equal(visto.passati, 1);
  assert.equal(visto.tenuti, 70);

  /* La pagina esce dal pannello: tutto quello che si teneva parte, in due
   * mucchi (al massimo sessanta per mucchio). */
  f.dalTelefono(JSON.stringify({ id: 7, type: AL_MURO, tutto: true }));
  const nuovi = f.alTelefono.slice(prima + 1);
  const mucchi = nuovi.filter((t) => t.startsWith(SEGNO_DEL_MUCCHIO));
  assert.equal(mucchi.length, 2);
  assert.equal(
    mucchi.reduce((n, m) => n + m.slice(SEGNO_DEL_MUCCHIO.length).split("\n").length, 0),
    70,
  );
  assert.equal(JSON.parse(nuovi.at(-1)).result.al_muro, false);
  f.chiudi();
});

test("nel ponte: spento dalla scheda dell'add-on, la pagina riceve un no e passa tutto", async () => {
  const f = filoNelPonte({ setaccio: { acceso: false } });
  await f.entra();
  f.dalTelefono(sottoscrivi(5));
  f.dalTelefono(JSON.stringify({ id: 6, type: AL_MURO, entita: [], domini: [] }));
  const risposta = JSON.parse(f.alTelefono.at(-1));
  assert.equal(risposta.success, false);
  assert.equal(risposta.error.code, "setaccio_spento");
  const prima = f.alTelefono.length;
  f.dallaCasa(evento(5, "sensor.rumore"));
  assert.equal(f.alTelefono.length, prima + 1);
  f.chiudi();
});
