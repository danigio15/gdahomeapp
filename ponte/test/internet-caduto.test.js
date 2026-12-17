/* Internet caduto: la casa riavvia la rete da sola.
 *
 * «Quando c'è una disconnessione internet devi riavviare tutta una serie di
 * dispositivi e mettere un ciclo che se il modem principale non si è
 * riavviato oppure non si è riacceso lo devi riaccendere.» Le regole stanno
 * nella plancia (`core/internet-caduto.js`), il ponte le esegue guardando la
 * casella Internet del Mini PC (`src/internet-caduto.js`).
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CASELLA_DI_RETE,
  MINUTO,
  RIPROVA_DOPO_RESA,
  SECONDO,
  ilGiro,
  impostazioniPulite,
  letturaDellaRete,
  memoriaPulita,
  riavvioAMano,
} from "../plancia/src/core/internet-caduto.js";
import { InternetCaduto } from "../src/internet-caduto.js";
import { Commissioni } from "../src/commissioni.js";

const REGOLE = {
  attiva: true,
  modem: "switch.presa_modem",
  dispositivi: ["switch.presa_ripetitore", "button.router_riavvia", "switch.presa_nas"],
  attesa: 3,
  spento: 30,
  prova: 5,
  tentativi: 2,
};

test("le impostazioni: il modem e' una presa, i dispositivi prese o pulsanti", () => {
  const r = impostazioniPulite(
    JSON.stringify({
      attiva: "si",
      modem: "light.modem",
      dispositivi: ["switch.a", "switch.a", "light.b", "button.c", "niente", 4],
      attesa: 7,
      spento: 30,
      tentativi: 99,
    }),
  );
  assert.equal(r.attiva, false, "solo true accende");
  assert.equal(r.modem, "", "una luce non e' la presa del modem");
  assert.deepEqual(r.dispositivi, ["switch.a", "button.c"]);
  assert.equal(r.attesa, 3, "una scelta che non c'e' torna quella di serie");
  assert.equal(r.spento, 30);
  assert.equal(r.tentativi, 3);
  /* Il modem non si ripete fra gli altri. */
  const due = impostazioniPulite({ modem: "switch.m", dispositivi: ["switch.m", "switch.r"] });
  assert.deepEqual(due.dispositivi, ["switch.r"]);
});

test("la lettura di internet: «non lo dice» non e' «no»", () => {
  assert.equal(letturaDellaRete("on"), true);
  assert.equal(letturaDellaRete("off"), false);
  assert.equal(letturaDellaRete("12.4"), true, "i millisecondi del Ping");
  for (const muto of ["", "unavailable", "unknown", null, undefined, "boh"])
    assert.equal(letturaDellaRete(muto), null, String(muto));
});

/* Un giro dopo l'altro, con l'orologio in mano. */
function percorso(regole = REGOLE) {
  let memoria = memoriaPulita(null);
  let ora = Date.UTC(2026, 11, 10, 3, 0, 0);
  const giro = (internet, modem) => {
    const deciso = ilGiro({ impostazioni: regole, memoria, internet, modem, adesso: ora });
    memoria = deciso.memoria;
    return deciso;
  };
  return {
    giro,
    avanti: (ms) => (ora += ms),
    get memoria() {
      return memoria;
    },
  };
}

const servizi = (deciso) =>
  deciso.comandi.map((c) => `${c.domain}.${c.service} ${c.entity_id.join(",")}`);

test("un buco breve non tocca niente", () => {
  const p = percorso();
  assert.equal(p.giro(false, "on").perche, "aspetta");
  p.avanti(2 * MINUTO);
  assert.equal(p.giro(false, "on").comandi.length, 0);
  assert.equal(p.giro(true, "on").perche, "c-e");
  assert.equal(p.memoria.giuDa, 0, "tornato prima dell'attesa: si ricomincia a contare");
  /* Un sensore che non sa niente non fa staccare niente. */
  p.avanti(10 * MINUTO);
  assert.equal(p.giro(null, "on").perche, "non-si-sa");
  assert.equal(p.memoria.fase, "calma");
});

test("internet caduto: stacca tutto, aspetta, riaccende, e internet torna", () => {
  const p = percorso();
  p.giro(false, "on");
  p.avanti(3 * MINUTO);
  const spegne = p.giro(false, "on");
  assert.equal(spegne.perche, "spegne");
  assert.deepEqual(servizi(spegne), [
    "switch.turn_off switch.presa_modem,switch.presa_ripetitore,switch.presa_nas",
    "button.press button.router_riavvia",
  ]);
  p.avanti(15 * SECONDO);
  assert.equal(p.giro(false, "off").comandi.length, 0, "a meta' attesa non si tocca niente");
  p.avanti(15 * SECONDO);
  const riaccende = p.giro(false, "off");
  assert.deepEqual(servizi(riaccende), [
    "switch.turn_on switch.presa_modem,switch.presa_ripetitore,switch.presa_nas",
  ]);
  p.avanti(15 * SECONDO);
  assert.equal(p.giro(false, "on").perche, "aspetta-internet");
  p.avanti(2 * MINUTO);
  const tornato = p.giro(true, "on");
  assert.equal(tornato.perche, "tornato");
  assert.equal(p.memoria.fase, "calma");
  assert.equal(p.memoria.esito.tornato, true);
  assert.equal(p.memoria.esito.giri, 1);
});

test("il modem che non si riaccende: glielo si ridice finche' non e' acceso", () => {
  const p = percorso();
  p.giro(false, "on");
  p.avanti(3 * MINUTO);
  p.giro(false, "on");
  p.avanti(30 * SECONDO);
  p.giro(false, "off");
  /* La presa in Wi-Fi col modem spento non sente: resta «unavailable». */
  p.avanti(10 * SECONDO);
  assert.equal(p.giro(false, "unavailable").comandi.length, 0, "non prima di mezzo minuto");
  p.avanti(20 * SECONDO);
  assert.deepEqual(servizi(p.giro(false, "unavailable")), ["switch.turn_on switch.presa_modem"]);
  p.avanti(30 * SECONDO);
  assert.deepEqual(servizi(p.giro(false, "off")), ["switch.turn_on switch.presa_modem"]);
  /* Dopo dieci minuti si ridice ogni cinque, ma non si smette. */
  for (let i = 0; i < 20; i++) {
    p.avanti(30 * SECONDO);
    p.giro(false, "off");
  }
  const prima = p.memoria.riaccensioni;
  p.avanti(60 * SECONDO);
  assert.equal(p.giro(false, "off").comandi.length, 0);
  p.avanti(5 * MINUTO);
  assert.deepEqual(servizi(p.giro(false, "off")), ["switch.turn_on switch.presa_modem"]);
  assert.equal(p.memoria.riaccensioni, prima + 1);
  /* Acceso, finalmente: da qui si aspetta internet. */
  p.avanti(15 * SECONDO);
  assert.equal(p.giro(false, "on").perche, "aspetta-internet");
  assert.equal(p.memoria.fase, "riacceso");
});

test("il modem che non si e' spento: si rispegne prima di riaccendere", () => {
  const p = percorso();
  p.giro(false, "on");
  p.avanti(3 * MINUTO);
  p.giro(false, "on");
  /* La presa non ha preso il comando: e' sempre «on». */
  p.avanti(30 * SECONDO);
  const rispegne = p.giro(false, "on");
  assert.equal(rispegne.perche, "rispegne");
  assert.deepEqual(servizi(rispegne), ["switch.turn_off switch.presa_modem"]);
  p.avanti(10 * SECONDO);
  p.giro(false, "off");
  p.avanti(20 * SECONDO);
  const riaccende = p.giro(false, "off");
  assert.equal(riaccende.perche, "riaccende");
  /* Si riaccendono anche le prese del primo giro. */
  assert.deepEqual(servizi(riaccende), [
    "switch.turn_on switch.presa_modem,switch.presa_ripetitore,switch.presa_nas",
  ]);
});

test("internet che non torna: il solo modem, fino ai tentativi, poi ci si ferma e si riprova dopo un'ora", () => {
  const p = percorso();
  p.giro(false, "on");
  p.avanti(3 * MINUTO);
  p.giro(false, "on");
  p.avanti(30 * SECONDO);
  p.giro(false, "off");
  p.avanti(15 * SECONDO);
  p.giro(false, "on");
  p.avanti(5 * MINUTO);
  const riprova = p.giro(false, "on");
  assert.equal(riprova.perche, "riprova");
  assert.deepEqual(servizi(riprova), ["switch.turn_off switch.presa_modem"]);
  p.avanti(30 * SECONDO);
  assert.deepEqual(servizi(p.giro(false, "off")), ["switch.turn_on switch.presa_modem"]);
  p.avanti(15 * SECONDO);
  p.giro(false, "on");
  p.avanti(5 * MINUTO);
  const resa = p.giro(false, "on");
  assert.equal(resa.perche, "resa");
  assert.equal(p.memoria.esito.tornato, false);
  assert.equal(p.memoria.esito.giri, 2);
  /* Arresi, ma col modem acceso: se si spegne lo si riaccende. */
  p.avanti(MINUTO);
  assert.deepEqual(servizi(p.giro(false, "off")), ["switch.turn_on switch.presa_modem"]);
  p.avanti(MINUTO);
  assert.equal(p.giro(false, "on").perche, "arreso");
  p.avanti(RIPROVA_DOPO_RESA);
  assert.equal(p.giro(false, "on").perche, "riprova-da-capo");
  /* E internet che torna chiude tutto, a qualunque punto. */
  p.avanti(30 * SECONDO);
  p.giro(false, "off");
  p.avanti(15 * SECONDO);
  assert.equal(p.giro(true, "on").perche, "tornato");
});

test("spenta a meta' strada: quello che era spento si riaccende", () => {
  const p = percorso();
  p.giro(false, "on");
  p.avanti(3 * MINUTO);
  p.giro(false, "on");
  p.avanti(10 * SECONDO);
  const spenta = ilGiro({
    impostazioni: { ...REGOLE, attiva: false },
    memoria: p.memoria,
    internet: false,
    modem: "off",
    adesso: Date.now(),
  });
  assert.deepEqual(servizi(spenta), [
    "switch.turn_on switch.presa_modem,switch.presa_ripetitore,switch.presa_nas",
  ]);
  assert.equal(spenta.memoria.fase, "calma");
});

/* ── il ponte ──────────────────────────────────────────────────────────── */

function ponteFinto(regole = REGOLE, cartella = "") {
  const stati = new Map([
    ["binary_sensor.internet", { state: "on" }],
    ["switch.presa_modem", { state: "on" }],
  ]);
  const chiamate = [];
  let ora = Date.UTC(2026, 11, 10, 3, 0, 0);
  const crea = () =>
    new InternetCaduto({
      cartella,
      casa: { chiedi: async (m) => chiamate.push(m) },
      configurazione: {
        leggi: () => ({
          snapshot: {
            values: {
              cd_internet_caduto: JSON.stringify(regole),
              cd_entity_overrides: JSON.stringify({ [CASELLA_DI_RETE]: "binary_sensor.internet" }),
            },
          },
        }),
      },
      stati: (id) => stati.get(id) ?? null,
      adesso: () => ora,
    });
  return { rete: crea(), crea, stati, chiamate, avanti: (ms) => (ora += ms) };
}

test("il ponte: legge la casella Internet del Mini PC e manda i comandi a Home Assistant", async () => {
  const { rete, stati, chiamate, avanti } = ponteFinto();
  assert.equal((await rete.battito()).perche, "c-e");
  stati.set("binary_sensor.internet", { state: "off" });
  await rete.battito();
  avanti(3 * MINUTO);
  await rete.battito();
  assert.deepEqual(
    chiamate.map((c) => [c.type, c.domain, c.service, c.service_data.entity_id.length]),
    [
      ["call_service", "switch", "turn_off", 3],
      ["call_service", "button", "press", 1],
    ],
  );
  const stato = rete.stato();
  assert.equal(stato.attiva, true);
  assert.equal(stato.fase, "spento");
  assert.equal(stato.sensore, "binary_sensor.internet");
});

test("il ponte, spento: senza regole non guarda niente", async () => {
  const { rete, stati, chiamate, avanti } = ponteFinto({ ...REGOLE, attiva: false });
  stati.set("binary_sensor.internet", { state: "off" });
  avanti(30 * MINUTO);
  assert.equal(await rete.battito(), null);
  assert.equal(chiamate.length, 0);
});

test("il ponte riavviato col modem spento lo riaccende", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const cartella = mkdtempSync(join(tmpdir(), "internet-caduto-"));
  try {
    const { rete, crea, stati, chiamate, avanti } = ponteFinto(REGOLE, cartella);
    stati.set("binary_sensor.internet", { state: "off" });
    await rete.battito();
    avanti(3 * MINUTO);
    await rete.battito();
    stati.set("switch.presa_modem", { state: "off" });
    chiamate.length = 0;
    /* L'add-on riparte: la memoria sul disco dice «spento». */
    const dopo = crea();
    avanti(40 * SECONDO);
    await dopo.battito();
    assert.deepEqual(
      chiamate.map((c) => `${c.domain}.${c.service}`),
      ["switch.turn_on"],
    );
    assert.ok(chiamate[0].service_data.entity_id.includes("switch.presa_modem"));
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("il comando dello stato: solo chi e' entrato, anche dalle commissioni", async () => {
  const { rete } = ponteFinto();
  const anonimo = await rete.rispondi({ id: 1, type: "ponte/internet-caduto/stato" }, {});
  assert.equal(anonimo.error.code, "unauthorized");
  const commissioni = new Commissioni({
    casa: {},
    registro: { info() {}, attenzione() {}, errore() {} },
  });
  assert.ok(commissioni.riconosce({ type: "ponte/internet-caduto/stato" }));
  const senza = await commissioni.rispondi(
    { id: 2, type: "ponte/internet-caduto/stato" },
    { chiChiede: "u1" },
  );
  assert.equal(senza.error.code, "unknown_command");
  commissioni.internetCaduto = rete;
  const con = await commissioni.rispondi(
    { id: 3, type: "ponte/internet-caduto/stato" },
    { chiChiede: "u1" },
  );
  assert.equal(con.success, true);
  assert.equal(con.result.fase, "calma");
});

/* «Prevedi un tasto per far partire automazione su riavvio modem.» */

test("riavvia ora: lo stesso giro, partito subito anche con internet che c'e'", () => {
  const p = percorso();
  assert.equal(p.giro(true, "on").perche, "c-e");
  const parte = riavvioAMano({
    impostazioni: REGOLE,
    memoria: p.memoria,
    modem: "on",
    adesso: Date.UTC(2026, 11, 10, 3, 0, 0),
  });
  assert.equal(parte.perche, "a-mano");
  assert.deepEqual(servizi(parte), [
    "switch.turn_off switch.presa_modem,switch.presa_ripetitore,switch.presa_nas",
    "button.press button.router_riavvia",
  ]);
  assert.equal(parte.memoria.fase, "spento");
  assert.equal(parte.memoria.aMano, true);
  /* Da qui lo porta avanti il giro di sempre. */
  let memoria = parte.memoria;
  let ora = Date.UTC(2026, 11, 10, 3, 0, 0);
  const giro = (internet, modem) => {
    const deciso = ilGiro({ impostazioni: REGOLE, memoria, internet, modem, adesso: ora });
    memoria = deciso.memoria;
    return deciso;
  };
  ora += 15 * SECONDO;
  assert.equal(giro(true, "off").comandi.length, 0, "internet che c'e' non ferma lo spento");
  ora += 15 * SECONDO;
  assert.deepEqual(servizi(giro(true, "off")), [
    "switch.turn_on switch.presa_modem,switch.presa_ripetitore,switch.presa_nas",
  ]);
  /* La presa non ha ancora detto «acceso»: internet (letto da prima) non
   * chiude il giro, e al modem si ridice di accendersi. */
  ora += 15 * SECONDO;
  assert.equal(giro(true, "off").perche, "aspetta-il-modem");
  ora += 15 * SECONDO;
  assert.deepEqual(servizi(giro(true, "off")), ["switch.turn_on switch.presa_modem"]);
  ora += 15 * SECONDO;
  const chiuso = giro(true, "on");
  assert.equal(chiuso.perche, "tornato");
  assert.equal(memoria.fase, "calma");
  assert.equal(memoria.aMano, false);
  assert.equal(memoria.esito.aMano, true);
  assert.equal(memoria.esito.tornato, true);
});

test("riavvia ora: senza sensore di internet si chiude col modem riacceso", () => {
  let memoria = riavvioAMano({
    impostazioni: REGOLE,
    memoria: null,
    modem: "on",
    adesso: 0 + 1,
  }).memoria;
  let ora = 1;
  const giro = (internet, modem) => {
    const deciso = ilGiro({ impostazioni: REGOLE, memoria, internet, modem, adesso: ora });
    memoria = deciso.memoria;
    return deciso;
  };
  ora += 30 * SECONDO;
  assert.equal(giro(null, "off").perche, "riaccende");
  ora += 15 * SECONDO;
  assert.equal(giro(null, "on").perche, "tornato");
  assert.equal(memoria.fase, "calma");
});

test("riavvia ora: internet che manca davvero dopo il riavvio fa andare avanti i tentativi", () => {
  let memoria = riavvioAMano({
    impostazioni: REGOLE,
    memoria: null,
    modem: "on",
    adesso: 1,
  }).memoria;
  let ora = 1;
  const giro = (internet, modem) => {
    const deciso = ilGiro({ impostazioni: REGOLE, memoria, internet, modem, adesso: ora });
    memoria = deciso.memoria;
    return deciso;
  };
  ora += 30 * SECONDO;
  giro(false, "off");
  ora += 15 * SECONDO;
  assert.equal(giro(false, "on").perche, "aspetta-internet");
  ora += 5 * MINUTO;
  assert.equal(giro(false, "on").perche, "riprova");
  assert.equal(memoria.giri, 2);
});

test("riavvia ora: non con la regola spenta, non sopra un giro in corso", () => {
  assert.equal(
    riavvioAMano({ impostazioni: { ...REGOLE, attiva: false }, memoria: null, adesso: 1 }).no,
    "spenta",
  );
  assert.equal(riavvioAMano({ impostazioni: { ...REGOLE, modem: "" }, adesso: 1 }).no, "spenta");
  const inCorso = riavvioAMano({ impostazioni: REGOLE, memoria: null, modem: "on", adesso: 1 });
  assert.equal(
    riavvioAMano({ impostazioni: REGOLE, memoria: inCorso.memoria, adesso: 2 }).no,
    "in-corso",
  );
});

test("il ponte: «Riavvia ora» manda i comandi, scrive la memoria, e solo chi amministra", async () => {
  const { rete, chiamate } = ponteFinto();
  const fatto = await rete.rispondi(
    { id: 1, type: "ponte/internet-caduto/riavvia" },
    { utente: "u1" },
  );
  assert.equal(fatto.success, true);
  assert.equal(fatto.result.fase, "spento");
  assert.equal(fatto.result.aMano, true);
  assert.deepEqual(
    chiamate.map((c) => `${c.domain}.${c.service}`),
    ["switch.turn_off", "button.press"],
  );
  const ancora = await rete.rispondi(
    { id: 2, type: "ponte/internet-caduto/riavvia" },
    { utente: "u1" },
  );
  assert.equal(ancora.error.code, "busy");

  const commissioni = new Commissioni({
    casa: {},
    registro: { info() {}, attenzione() {}, errore() {} },
  });
  commissioni.internetCaduto = ponteFinto().rete;
  const ospite = await commissioni.rispondi(
    { id: 3, type: "ponte/internet-caduto/riavvia" },
    { chiChiede: "u1" },
  );
  assert.equal(ospite.error.code, "unauthorized");
  const capo = await commissioni.rispondi(
    { id: 4, type: "ponte/internet-caduto/riavvia" },
    { chiChiede: "u1", puoAmministrare: true },
  );
  assert.equal(capo.success, true);
});

test("il ponte: «Riavvia ora» con la regola spenta non tocca niente", async () => {
  const { rete, chiamate } = ponteFinto({ ...REGOLE, attiva: false });
  const no = await rete.rispondi(
    { id: 1, type: "ponte/internet-caduto/riavvia" },
    { utente: "u1" },
  );
  assert.equal(no.error.code, "not_allowed");
  assert.equal(chiamate.length, 0);
});
