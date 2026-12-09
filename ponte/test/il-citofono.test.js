/* Il citofono fra i pannelli: «dalla cucina chiamo la camera dei ragazzi».
 * Il ponte passa i biglietti fra chi e' in ascolto; la voce va dritta fra i
 * tablet (`src/il-citofono.js`). */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  COMANDO_DEL_BIGLIETTO,
  COMANDO_DELL_ASCOLTO,
  EVENTO_DEL_CITOFONO,
  IlCitofono,
} from "../src/il-citofono.js";

function pannello(nome, utente = "u1") {
  const arrivati = [];
  return {
    filo: { nome },
    dispositivo: { nome, utente },
    manda: (m) => arrivati.push(m),
    arrivati,
    eventi: () => arrivati.filter((m) => m.type === "event").map((m) => m.event.data),
  };
}

const lasciaCorrere = () => new Promise((fatto) => setImmediate(fatto));

function citofono() {
  let n = 0;
  return new IlCitofono({ segno: () => `segno${++n}`, adesso: () => 1_000 });
}

const ascolta = (c, p, id = 7) => c.rispondi({ id, type: COMANDO_DELL_ASCOLTO }, p);

const SDP = "v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n";

test("ci si mette in ascolto: ognuno sa chi altro c'e'", async () => {
  const c = citofono();
  const cucina = pannello("Cucina");
  const camera = pannello("Camera");
  const primo = ascolta(c, cucina, 7);
  assert.equal(primo.success, true);
  assert.deepEqual(primo.result, { io: "segno1", nome: "Cucina", altri: [] });
  const secondo = ascolta(c, camera, 3);
  assert.deepEqual(secondo.result.altri, [{ chi: "segno1", nome: "Cucina" }]);
  await lasciaCorrere();
  /* La cucina lo sa con un evento, col numero della sua richiesta. */
  const evento = cucina.arrivati.at(-1);
  assert.equal(evento.id, 7);
  assert.equal(evento.event.event_type, EVENTO_DEL_CITOFONO);
  assert.deepEqual(evento.event.data, {
    cosa: "elenco",
    altri: [{ chi: "segno2", nome: "Camera" }],
  });
  assert.equal(c.inAscolto, 2);
});

test("una chiamata: chiama, risponde, chiude — i biglietti arrivano all'altro", async () => {
  const c = citofono();
  const cucina = pannello("Cucina");
  const camera = pannello("Camera");
  ascolta(c, cucina, 7);
  ascolta(c, camera, 3);
  await lasciaCorrere();
  const chiama = c.rispondi(
    {
      id: 8,
      type: COMANDO_DEL_BIGLIETTO,
      a: "segno2",
      cosa: "chiama",
      chiamata: "abc123",
      sdp: SDP,
    },
    cucina,
  );
  assert.deepEqual(chiama.result, { consegnato: true });
  assert.deepEqual(camera.eventi().at(-1), {
    cosa: "chiama",
    chiamata: "abc123",
    dal: { chi: "segno1", nome: "Cucina" },
    sdp: SDP,
  });
  assert.equal(camera.arrivati.at(-1).id, 3);
  c.rispondi(
    {
      id: 4,
      type: COMANDO_DEL_BIGLIETTO,
      a: "segno1",
      cosa: "risponde",
      chiamata: "abc123",
      sdp: SDP,
    },
    camera,
  );
  assert.equal(cucina.eventi().at(-1).cosa, "risponde");
  c.rispondi(
    {
      id: 9,
      type: COMANDO_DEL_BIGLIETTO,
      a: "segno2",
      cosa: "chiude",
      chiamata: "abc123",
      sdp: SDP,
      perche: "boh",
    },
    cucina,
  );
  /* Chiudere non si porta dietro l'SDP, e un perche' strano diventa «riaggancia». */
  assert.deepEqual(camera.eventi().at(-1), {
    cosa: "chiude",
    chiamata: "abc123",
    dal: { chi: "segno1", nome: "Cucina" },
    perche: "riaggancia",
  });
});

test("cosa non passa", async () => {
  const c = citofono();
  const cucina = pannello("Cucina");
  const camera = pannello("Camera");
  const anonimo = pannello("Ospite", "");
  assert.equal(ascolta(c, anonimo).error.code, "unauthorized");
  const biglietto = (chi, dati) =>
    c.rispondi(
      {
        id: 1,
        type: COMANDO_DEL_BIGLIETTO,
        a: "segno2",
        cosa: "chiama",
        chiamata: "abc123",
        sdp: SDP,
        ...dati,
      },
      chi,
    );
  /* Senza essere in ascolto non si chiama nessuno. */
  assert.equal(biglietto(cucina, {}).error.code, "not_listening");
  ascolta(c, cucina);
  assert.equal(biglietto(cucina, {}).error.code, "not_found");
  ascolta(c, camera);
  assert.equal(biglietto(cucina, { cosa: "apri" }).error.code, "invalid_format");
  assert.equal(biglietto(cucina, { chiamata: "x" }).error.code, "invalid_format");
  assert.equal(biglietto(cucina, { sdp: "" }).error.code, "invalid_format");
  assert.equal(biglietto(cucina, { sdp: "x".repeat(40_000) }).error.code, "invalid_format");
  /* Se stessi no. */
  assert.equal(biglietto(cucina, { a: "segno1" }).error.code, "not_found");
  /* Non piu' di trenta biglietti in dieci secondi. */
  let ultimo;
  for (let i = 0; i < 31; i++) ultimo = biglietto(cucina, {});
  assert.equal(ultimo.error.code, "too_many");
});

test("chi chiude il filo se ne va, e gli altri lo sanno", async () => {
  const c = citofono();
  const cucina = pannello("Cucina");
  const camera = pannello("Camera");
  ascolta(c, cucina);
  ascolta(c, camera);
  await lasciaCorrere();
  assert.equal(c.lascia(camera.filo), true);
  assert.equal(c.lascia(camera.filo), false);
  assert.deepEqual(cucina.eventi().at(-1), { cosa: "elenco", altri: [] });
  /* Lo stesso filo che si rimette in ascolto tiene il suo segno. */
  const di_nuovo = ascolta(c, cucina, 12);
  assert.equal(di_nuovo.result.io, "segno1");
  assert.equal(c.inAscolto, 1);
});

test("la pagina che se ne va disdice l'ascolto col suo numero", async () => {
  const c = citofono();
  const cucina = pannello("Cucina");
  ascolta(c, cucina, 21);
  assert.equal(
    c.eLaSuaDisdetta(cucina.filo, { type: "unsubscribe_events", subscription: 20 }),
    false,
  );
  const disdetta = { id: 22, type: "unsubscribe_events", subscription: 21 };
  assert.equal(c.eLaSuaDisdetta(cucina.filo, disdetta), true);
  assert.equal(c.rispondi(disdetta, cucina).success, true);
  assert.equal(c.inAscolto, 0);
});
