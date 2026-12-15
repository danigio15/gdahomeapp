/* Chi risponde in rete: la casa guarda un indirizzo e dice se c'e' qualcuno.
 *
 * «Riesci a fornire la connessione del dispositivo da IP? Non ho entità che
 * mi dicono la connessione. Ho entità che dicono acceso, non connesso.
 * Connesso lo devi vedere da IP.» La presa dice se lo switch ha corrente;
 * se e' in rete lo dice il suo indirizzo (`src/chi-risponde.js`).
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";

import {
  ChiRisponde,
  INDIRIZZI_MAX,
  bussaAllePorte,
  indirizzoDaGuardare,
  pingUnaVolta,
} from "../src/chi-risponde.js";
import { InternetCaduto } from "../src/internet-caduto.js";
import { impostazioniPulite, indirizziDaGuardare } from "../plancia/src/core/internet-caduto.js";

/* Un programma finto: finisce col codice dato, o non parte nemmeno. */
function programmaFinto(codice, chiamate = []) {
  return (nome, argomenti) => {
    chiamate.push([nome, ...argomenti]);
    const programma = new EventEmitter();
    programma.kill = () => {};
    queueMicrotask(() =>
      codice instanceof Error ? programma.emit("error", codice) : programma.emit("close", codice),
    );
    return programma;
  };
}

test("il ping: ha risposto, non ha risposto, non si puo' sapere", async () => {
  const chiamate = [];
  assert.equal(await pingUnaVolta("192.0.2.2", { avvia: programmaFinto(0, chiamate) }), true);
  assert.equal(await pingUnaVolta("192.0.2.2", { avvia: programmaFinto(1) }), false);
  /* il programma non ha potuto provare, o non c'e' proprio: non e' un «no» */
  assert.equal(await pingUnaVolta("192.0.2.2", { avvia: programmaFinto(2) }), null);
  const manca = Object.assign(new Error("spawn ping ENOENT"), { code: "ENOENT" });
  assert.equal(await pingUnaVolta("192.0.2.2", { avvia: programmaFinto(manca) }), null);
  assert.equal(
    await pingUnaVolta("192.0.2.2", {
      avvia: () => {
        throw manca;
      },
    }),
    null,
  );
  /* un pacchetto solo, due secondi d'attesa, e l'indirizzo come argomento a se' */
  assert.deepEqual(chiamate[0], ["ping", "-c", "1", "-W", "2", "192.0.2.2"]);
  const sei = [];
  await pingUnaVolta("2001:db8::2", { avvia: programmaFinto(0, sei) });
  assert.deepEqual(sei[0], ["ping", "-6", "-c", "1", "-W", "2", "2001:db8::2"]);
});

test("al programma non arriva niente che non sia un indirizzo", async () => {
  const chiamate = [];
  const avvia = programmaFinto(0, chiamate);
  for (const storto of ["-c 9 192.0.2.2", "192.0.2.2; reboot", "$(reboot)", "", "a b", null, 7])
    assert.equal(await pingUnaVolta(storto, { avvia }), null, String(storto));
  assert.equal(chiamate.length, 0);
  assert.equal(indirizzoDaGuardare("192.0.2.2"), true);
  assert.equal(indirizzoDaGuardare("switch-studio.lan"), true);
  assert.equal(indirizzoDaGuardare("-f"), false);
});

/* Una presa finta: si collega, viene rifiutata, o tace. */
function presaFinta(comeVa, bussate = []) {
  return ({ host, port }) => {
    bussate.push([host, port]);
    const presa = new EventEmitter();
    presa.destroy = () => {};
    const esito = comeVa(port);
    queueMicrotask(() => {
      if (esito === "aperta") presa.emit("connect");
      else if (esito) presa.emit("error", Object.assign(new Error(esito), { code: esito }));
    });
    return presa;
  };
}

test("le porte: chi apre c'e', e c'e' anche chi risponde «qui e' chiuso»", async () => {
  const bussate = [];
  const apre = presaFinta((porta) => (porta === 80 ? "aperta" : "ETIMEDOUT"), bussate);
  assert.equal(await bussaAllePorte("192.0.2.2", { collega: apre, attesa: 50 }), true);
  assert.deepEqual(
    bussate.map(([, porta]) => porta),
    [80, 443, 22, 53],
  );
  const rifiuta = presaFinta(() => "ECONNREFUSED");
  assert.equal(await bussaAllePorte("192.0.2.2", { collega: rifiuta, attesa: 50 }), true);
  /* nessuno a quell'indirizzo: la rete lo dice, o non dice niente */
  const nessuno = presaFinta(() => "EHOSTUNREACH");
  assert.equal(await bussaAllePorte("192.0.2.2", { collega: nessuno, attesa: 50 }), false);
  const tace = presaFinta(() => null);
  assert.equal(await bussaAllePorte("192.0.2.2", { collega: tace, attesa: 20 }), false);
  assert.equal(await bussaAllePorte("non va", { collega: apre }), false);
});

function guardiano({ ping = async () => false, bussa = async () => false } = {}) {
  let ora = 1_800_000_000_000;
  const chiesti = [];
  const chi = new ChiRisponde({
    ping: (indirizzo) => {
      chiesti.push(indirizzo);
      return ping(indirizzo);
    },
    bussa,
    adesso: () => ora,
  });
  return { chi, chiesti, avanti: (ms) => (ora += ms) };
}

test("basta che uno dei due senta qualcosa", async () => {
  const soloPing = guardiano({ ping: async () => true });
  assert.deepEqual(await soloPing.chi.guarda(["192.0.2.2"]), { "192.0.2.2": true });
  /* non risponde al ping per scelta, ma la sua pagina c'e' */
  const soloPorte = guardiano({ ping: async () => false, bussa: async () => true });
  assert.deepEqual(await soloPorte.chi.guarda(["192.0.2.2"]), { "192.0.2.2": true });
  /* il programma del ping non c'e': decidono le porte */
  const senzaPing = guardiano({ ping: async () => null, bussa: async () => true });
  assert.deepEqual(await senzaPing.chi.guarda(["192.0.2.2"]), { "192.0.2.2": true });
  const nessuno = guardiano({ ping: async () => null, bussa: async () => false });
  assert.deepEqual(await nessuno.chi.guarda(["192.0.2.2"]), { "192.0.2.2": false });
  /* una domanda che si rompe non rompe la risposta */
  const rotto = guardiano({
    ping: async () => {
      throw new Error("rotto");
    },
    bussa: async () => true,
  });
  assert.deepEqual(await rotto.chi.guarda(["192.0.2.2"]), { "192.0.2.2": true });
});

test("una risposta vale tre quarti di minuto, poi si richiede", async () => {
  const vivi = new Set(["192.0.2.2"]);
  const { chi, chiesti, avanti } = guardiano({ ping: async (indirizzo) => vivi.has(indirizzo) });
  assert.deepEqual(await chi.guarda(["192.0.2.2", "192.0.2.3", "192.0.2.2"]), {
    "192.0.2.2": true,
    "192.0.2.3": false,
  });
  assert.deepEqual(chiesti, ["192.0.2.2", "192.0.2.3"]);
  /* subito dopo non si richiede niente */
  avanti(20_000);
  await chi.guarda(["192.0.2.2", "192.0.2.3"]);
  assert.equal(chiesti.length, 2);
  assert.equal(chi.noto("192.0.2.2"), true);
  /* lo switch si stacca: dopo un minuto lo si sa */
  vivi.delete("192.0.2.2");
  avanti(40_000);
  assert.deepEqual(await chi.guarda(["192.0.2.2", "192.0.2.3"]), {
    "192.0.2.2": false,
    "192.0.2.3": false,
  });
  assert.equal(chiesti.length, 4);
  /* chi non e' piu' nel Config non resta in memoria */
  await chi.guarda(["192.0.2.3"]);
  assert.equal(chi.noto("192.0.2.2"), null);
  /* e chi non e' mai stato guardato non si sa */
  assert.equal(chi.noto("192.0.2.99"), null);
});

test("chi tarda non tiene ferma la risposta, e due richieste insieme ne fanno una", async () => {
  let sblocca = null;
  const { chi, chiesti } = guardiano({
    ping: (indirizzo) =>
      indirizzo === "192.0.2.9" ? new Promise((risolvi) => (sblocca = risolvi)) : true,
    bussa: () => new Promise(() => {}),
  });
  const prima = chi.guarda(["192.0.2.2", "192.0.2.9"], { entro: 30 });
  const seconda = chi.guarda(["192.0.2.2", "192.0.2.9"], { entro: 30 });
  assert.deepEqual(await prima, { "192.0.2.2": true, "192.0.2.9": null });
  assert.deepEqual(await seconda, { "192.0.2.2": true, "192.0.2.9": null });
  assert.deepEqual(chiesti, ["192.0.2.2", "192.0.2.9"]);
  /* quando arriva, la risposta si tiene per la volta dopo */
  sblocca(true);
  await new Promise((risolvi) => setTimeout(risolvi, 5));
  assert.equal(chi.noto("192.0.2.9"), true);
});

test("non si guardano cento indirizzi, e non quelli scritti male", async () => {
  const { chi, chiesti } = guardiano({ ping: async () => true });
  const tanti = Array.from({ length: INDIRIZZI_MAX + 20 }, (_, i) => `192.0.2.${i + 1}`);
  const esito = await chi.guarda([...tanti, "non va", "-f", 7, null]);
  assert.equal(Object.keys(esito).length, INDIRIZZI_MAX);
  assert.equal(chiesti.length, INDIRIZZI_MAX);
  assert.deepEqual(await chi.guarda("192.0.2.1"), {});
});

const CASA = {
  attiva: true,
  modem: "switch.presa_modem",
  dispositivi: ["switch.presa_switch_studio", "button.router_riavvia"],
  indirizzi: {
    "switch.presa_modem": "192.0.2.1",
    "switch.presa_switch_studio": "192.0.2.2",
  },
  rami: [
    {
      id: "ramo_1",
      nome: "AP del soggiorno",
      sotto: "switch.presa_switch_studio",
      ip: "192.0.2.21",
    },
    /* senza indirizzo scritto: lo porta l'entita' */
    { id: "ramo_2", nome: "AP della mansarda", sotto: "", entita: "device_tracker.ap_mansarda" },
    /* senza indirizzo e senza entita': non c'e' niente da guardare */
    { id: "ramo_3", nome: "Switch della cantina", sotto: "" },
  ],
};

test("gli indirizzi da guardare: quelli scritti e quelli che le entità portano con sé", () => {
  const impostazioni = impostazioniPulite(CASA);
  assert.deepEqual(indirizziDaGuardare(impostazioni), ["192.0.2.1", "192.0.2.2", "192.0.2.21"]);
  const attributi = { "device_tracker.ap_mansarda": { ip: "192.0.2.31" } };
  assert.deepEqual(
    indirizziDaGuardare(impostazioni, (id) => attributi[id]),
    ["192.0.2.1", "192.0.2.2", "192.0.2.21", "192.0.2.31"],
  );
  /* lo stesso indirizzo scritto due volte si guarda una volta */
  const doppio = impostazioniPulite({
    ...CASA,
    rami: [{ id: "ramo_1", nome: "Lo stesso", ip: "192.0.2.2" }],
  });
  assert.deepEqual(indirizziDaGuardare(doppio), ["192.0.2.1", "192.0.2.2"]);
  assert.deepEqual(indirizziDaGuardare(impostazioniPulite({})), []);
  assert.deepEqual(indirizziDaGuardare(null), []);
});

function ponteFinto(regole, vivi) {
  const stati = new Map([
    ["binary_sensor.internet", { state: "on" }],
    ["switch.presa_modem", { state: "on" }],
    ["device_tracker.ap_mansarda", { state: "home", attributes: { ip: "192.0.2.31" } }],
  ]);
  const chiesti = [];
  const chiRisponde = new ChiRisponde({
    ping: async (indirizzo) => {
      chiesti.push(indirizzo);
      return vivi.has(indirizzo);
    },
    bussa: async () => false,
  });
  const rete = new InternetCaduto({
    configurazione: {
      leggi: () => ({
        snapshot: {
          values: {
            cd_internet_caduto: JSON.stringify(regole),
            cd_entity_overrides: JSON.stringify({
              "dm.server_raggiungibilita_google": "binary_sensor.internet",
            }),
          },
        },
      }),
    },
    stati: (id) => stati.get(id) ?? null,
    chiRisponde,
  });
  return { rete, chiesti };
}

test("lo stato dice alla plancia chi risponde, indirizzo per indirizzo", async () => {
  const { rete, chiesti } = ponteFinto(CASA, new Set(["192.0.2.1", "192.0.2.2", "192.0.2.31"]));
  /* prima che qualcuno chieda non si sa niente, e non si guarda niente */
  assert.deepEqual(rete.stato().raggiungibili, {});
  assert.equal(chiesti.length, 0);
  const risposta = await rete.rispondi(
    { id: 4, type: "ponte/internet-caduto/stato" },
    { utente: "u1" },
  );
  assert.equal(risposta.success, true);
  assert.deepEqual(risposta.result.raggiungibili, {
    "192.0.2.1": true,
    "192.0.2.2": true,
    "192.0.2.21": false,
    "192.0.2.31": true,
  });
  assert.deepEqual(chiesti.sort(), ["192.0.2.1", "192.0.2.2", "192.0.2.21", "192.0.2.31"]);
  /* il resto dello stato e' quello di sempre */
  assert.equal(risposta.result.internet, true);
  assert.equal(risposta.result.fase, "calma");
  /* chi non e' entrato non fa guardare niente */
  chiesti.length = 0;
  const anonimo = await rete.rispondi({ id: 5, type: "ponte/internet-caduto/stato" }, {});
  assert.equal(anonimo.error.code, "unauthorized");
  assert.equal(chiesti.length, 0);
});

test("senza indirizzi scritti non si guarda niente, e il giro che riavvia non guarda mai", async () => {
  const { rete, chiesti } = ponteFinto(
    { attiva: true, modem: "switch.presa_modem", dispositivi: ["switch.presa_switch_studio"] },
    new Set(),
  );
  const risposta = await rete.rispondi(
    { id: 6, type: "ponte/internet-caduto/stato" },
    { utente: "u1" },
  );
  assert.deepEqual(risposta.result.raggiungibili, {});
  assert.equal(chiesti.length, 0);
  const conIndirizzi = ponteFinto(CASA, new Set());
  await conIndirizzi.rete.battito();
  await conIndirizzi.rete.battito();
  assert.equal(conIndirizzi.chiesti.length, 0);
});
