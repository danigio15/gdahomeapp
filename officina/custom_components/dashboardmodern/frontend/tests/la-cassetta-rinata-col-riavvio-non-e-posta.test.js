/* Un riavvio di Home Assistant non e' il postino (#705).
 *
 * «Con il sensore porta/finestra nella buca delle lettere, ad ogni riavvio del
 * sistema da' posta in arrivo.»
 *
 * Al riavvio gli stati di Home Assistant rinascono tutti con l'ora della
 * ripartenza. Un contatto chiuso da ieri torna a dichiararsi chiuso «da
 * stanotte», che letto da solo e' identico a uno sportello aperto e richiuso
 * mentre nessuno guardava — cioe' al segno con cui la plancia annuncia la
 * posta. Qui si prova che i due casi si distinguono guardando il resto della
 * casa, e che una consegna vera continua a contare, anche dopo un riavvio.
 *
 * La casa e' finta: un centinaio di entita' di prova e un contatto sulla
 * cassetta. L'orologio non si tocca: i momenti li passa chi chiama.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  FINESTRA_DEL_RIAVVIO_MS,
  avvioDiHomeAssistant,
  eSoloRinato,
  letturaDellaCassetta,
  rinatoColRiavvio,
} from "../src/core/citofono-e-posta.js";
import { passoDellaPosta } from "../src/core/come-sta-la-casa.js";

const IERI = Date.parse("2026-12-23T10:00:00Z");
const RIAVVIO = Date.parse("2026-12-24T03:00:00Z");
const MINUTO = 60_000;
const ora = (momento) => new Date(momento).toISOString();

/* Una casa dopo un riavvio: quasi tutti fermi sull'ora della ripartenza, a
 * pochi secondi l'uno dall'altro, e qualche sensore che da allora si e' mosso. */
function casaRipartita(avvio = RIAVVIO, extra = {}) {
  const states = {};
  for (let i = 0; i < 90; i += 1)
    states[`switch.presa_di_prova_${i}`] = { state: "off", last_changed: ora(avvio + i * 500) };
  for (let i = 0; i < 10; i += 1)
    states[`sensor.misura_di_prova_${i}`] = {
      state: String(20 + i),
      last_changed: ora(avvio + 5 * 3600_000 + i * 60_000),
    };
  return { ...states, ...extra };
}

test("la ripartenza si legge dagli stati: e' dove sono fermi quasi tutti", () => {
  const avvio = avvioDiHomeAssistant(casaRipartita());
  assert.ok(Math.abs(avvio - RIAVVIO) < MINUTO, "la ripartenza e' quella");
});

test("un'entita' che si porta dietro un'ora vecchia non sposta la ripartenza", () => {
  const states = casaRipartita(RIAVVIO, {
    "sensor.conservato_di_prova": { state: "1", last_changed: ora(IERI) },
  });
  assert.ok(Math.abs(avvioDiHomeAssistant(states) - RIAVVIO) < MINUTO);
});

test("con pochi stati non si giudica", () => {
  assert.equal(
    avvioDiHomeAssistant({
      "binary_sensor.cassetta_di_prova": { state: "off", last_changed: ora(RIAVVIO) },
    }),
    null,
  );
  assert.equal(avvioDiHomeAssistant({}), null);
  assert.equal(avvioDiHomeAssistant(null), null);
});

test("rinato e' chi dichiara un cambio nella ripartenza, non dopo", () => {
  assert.equal(rinatoColRiavvio(RIAVVIO + 20_000, RIAVVIO), true);
  assert.equal(rinatoColRiavvio(RIAVVIO + FINESTRA_DEL_RIAVVIO_MS + MINUTO, RIAVVIO), false);
  assert.equal(rinatoColRiavvio(RIAVVIO - 5 * MINUTO, RIAVVIO), false);
  assert.equal(
    rinatoColRiavvio(RIAVVIO, null),
    false,
    "senza ripartenza nota non si scarta niente",
  );
});

test("chi e' gia' stato riletto dopo la ripartenza non e' piu' «rinato»", () => {
  assert.equal(eSoloRinato(IERI, RIAVVIO + 20_000, RIAVVIO), true);
  /* Ricordato da dopo il riavvio: il cambio a tre minuti dalla ripartenza e'
   * un'apertura vera. */
  assert.equal(eSoloRinato(RIAVVIO + 20_000, RIAVVIO + 3 * MINUTO, RIAVVIO), false);
  assert.equal(eSoloRinato(0, RIAVVIO + 20_000, RIAVVIO), false);
});

/* ── la pastiglia della Home ────────────────────────────────────────────── */

const memoriaDiIeri = { aperto: false, cambiatoIl: IERI, arrivo: 0, vista: 0 };

test("la cassetta chiusa che rinasce col riavvio non annuncia posta", () => {
  const avvio = avvioDiHomeAssistant(casaRipartita());
  const passo = passoDellaPosta(memoriaDiIeri, {
    aperto: false,
    cambiatoIl: RIAVVIO + 20_000,
    avvio,
  });
  assert.equal(passo.arrivata, false, "il riavvio non e' una consegna");
  assert.equal(passo.arrivo, 0);
  /* Ma la memoria prende l'ora nuova: dal giro dopo si confronta con quella. */
  assert.equal(passo.memoria.cambiatoIl, RIAVVIO + 20_000);
  assert.equal(passo.cambiata, true);
});

test("la ripartenza si chiede solo quando serve", () => {
  let chiesta = 0;
  const avvio = () => {
    chiesta += 1;
    return RIAVVIO;
  };
  /* Niente e' cambiato: non c'e' niente da distinguere. */
  passoDellaPosta(memoriaDiIeri, { aperto: false, cambiatoIl: IERI, avvio });
  /* Lo sportello si e' aperto adesso: e' posta e basta. */
  passoDellaPosta(memoriaDiIeri, { aperto: true, cambiatoIl: RIAVVIO + 20_000, avvio });
  assert.equal(chiesta, 0, "si e' scorsa tutta la casa per niente");
  passoDellaPosta(memoriaDiIeri, { aperto: false, cambiatoIl: RIAVVIO + 20_000, avvio });
  assert.equal(chiesta, 1);
});

test("dopo il riavvio la prima consegna vera si annuncia", () => {
  const avvio = avvioDiHomeAssistant(casaRipartita());
  const rinata = passoDellaPosta(memoriaDiIeri, {
    aperto: false,
    cambiatoIl: RIAVVIO + 20_000,
    avvio,
  });
  /* Tre minuti dopo il postino apre e richiude, e nessuno guardava. */
  const consegna = passoDellaPosta(rinata.memoria, {
    aperto: false,
    cambiatoIl: RIAVVIO + 3 * MINUTO,
    avvio,
  });
  assert.equal(consegna.arrivata, true);
  assert.equal(consegna.arrivo, RIAVVIO + 3 * MINUTO);
});

test("aperta e richiusa ore dopo il riavvio, senza nessuno a guardare: e' posta", () => {
  const avvio = avvioDiHomeAssistant(casaRipartita());
  const passo = passoDellaPosta(memoriaDiIeri, {
    aperto: false,
    cambiatoIl: RIAVVIO + 6 * 3600_000,
    avvio,
  });
  assert.equal(passo.arrivata, true);
});

test("senza un riavvio di mezzo resta tutto com'era", () => {
  /* Home Assistant acceso da un mese: la ripartenza e' lontana. */
  const avvio = avvioDiHomeAssistant(casaRipartita(IERI - 30 * 24 * 3600_000));
  const passo = passoDellaPosta(memoriaDiIeri, {
    aperto: false,
    cambiatoIl: IERI + 3600_000,
    avvio,
  });
  assert.equal(passo.arrivata, true);
  /* E chi non dice niente della ripartenza si comporta come ha sempre fatto. */
  assert.equal(
    passoDellaPosta(memoriaDiIeri, { aperto: false, cambiatoIl: IERI + 3600_000 }).arrivata,
    true,
  );
});

test("uno sportello rimasto aperto a cavallo del riavvio non e' un'altra consegna", () => {
  const avvio = avvioDiHomeAssistant(casaRipartita());
  const aperta = { aperto: true, cambiatoIl: IERI, arrivo: IERI, vista: IERI + 1000 };
  const passo = passoDellaPosta(aperta, { aperto: true, cambiatoIl: RIAVVIO + 20_000, avvio });
  assert.equal(passo.arrivata, false, "quella posta era gia' stata vista");
  assert.equal(passo.arrivo, IERI);
});

/* ── la pagina del citofono e della cassetta ────────────────────────────── */

const CASSETTA = { id: "cassetta", posta: "binary_sensor.cassetta_di_prova" };

test("il rilevatore spento che rinasce col riavvio non scavalca «l'ho presa»", () => {
  const states = casaRipartita(RIAVVIO, {
    "binary_sensor.cassetta_di_prova": { state: "off", last_changed: ora(RIAVVIO + 20_000) },
  });
  /* La posta di ieri l'ha presa una persona, e il rilevatore acceso non l'ha
   * mai visto nessuno: non c'e' un arrivo segnato. */
  const lettura = letturaDellaCassetta(CASSETTA, states, { cassetta: IERI }, {});
  assert.equal(lettura.arrivata, null, "l'ora del riavvio non e' un arrivo");
  assert.notEqual(lettura.ce, true, "posta nuova a ogni riavvio");
});

test("lo stesso rilevatore spento da ieri, senza riavvii, dice quello che diceva", () => {
  const states = casaRipartita(IERI - 30 * 24 * 3600_000, {
    "binary_sensor.cassetta_di_prova": { state: "off", last_changed: ora(IERI) },
  });
  const lettura = letturaDellaCassetta(CASSETTA, states, {}, {});
  assert.equal(lettura.arrivata, IERI);
  assert.equal(lettura.ce, true);
});

test("e l'arrivo che si era visto resta, riavvio o no", () => {
  const states = casaRipartita(RIAVVIO, {
    "binary_sensor.cassetta_di_prova": { state: "off", last_changed: ora(RIAVVIO + 20_000) },
  });
  const lettura = letturaDellaCassetta(CASSETTA, states, {}, { cassetta: IERI });
  assert.equal(lettura.arrivata, IERI);
  assert.equal(lettura.ce, true, "la posta di ieri e' ancora li'");
});
