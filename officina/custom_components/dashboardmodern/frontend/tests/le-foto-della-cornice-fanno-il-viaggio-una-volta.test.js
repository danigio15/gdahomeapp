/* Le foto della cornice fanno il viaggio dal ponte una volta sola.
 *
 * «Devi velocizzare il piu' possibile questi NSPanel, sono ancora lenti anche
 * nel togliersi dallo standby.» Dalla diagnosi di un NSPanel a riposo sulla
 * cornice: settanta kilobyte al secondo dalla casa e risposte del ponte
 * aspettate piu' di quattro secondi. In memoria stanno quattro foto: con piu'
 * di quattro, ogni cambio era un altro viaggio di mezzo megabyte in base64.
 *
 * Qui si difende che: la foto intera, letta una volta, resti sul dispositivo
 * e non si richieda; le miniature no; una foto tolta dalla casa sparisca
 * anche dal dispositivo; senza deposito (o con un deposito rotto) tutto vada
 * come prima.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { elencoDelleFoto, indirizzoDellaFoto } from "../src/sections/le-foto-del-riposo.js";

const A = "abcdefghijklmnop";
const B = "qrstuvwxyz012345";
const STATO = "__DASHBOARDMODERN_FOTO_DEL_RIPOSO__";

/* Un `indexedDB` di prova: uno scaffale solo, in memoria, con le risposte
 * che arrivano dopo, come quello vero. */
function depositoFinto() {
  const scaffale = new Map();
  const domanda = (calcola) => {
    const d = { result: undefined };
    d.calcola = () => {
      d.result = calcola();
    };
    return d;
  };
  const db = {
    objectStoreNames: { contains: () => true },
    createObjectStore() {},
    transaction() {
      const fatte = [];
      const giro = {
        objectStore: () => ({
          get: (k) => {
            const d = domanda(() => scaffale.get(k));
            fatte.push(d);
            return d;
          },
          put: (v, k) => {
            const d = domanda(() => {
              scaffale.set(k, v);
              return k;
            });
            fatte.push(d);
            return d;
          },
          delete: (k) => {
            const d = domanda(() => {
              scaffale.delete(k);
            });
            fatte.push(d);
            return d;
          },
          getAllKeys: () => {
            const d = domanda(() => [...scaffale.keys()]);
            fatte.push(d);
            return d;
          },
        }),
      };
      setTimeout(() => {
        for (const d of fatte) d.calcola();
        giro.oncomplete?.();
      }, 0);
      return giro;
    },
  };
  return {
    scaffale,
    indexedDB: {
      open() {
        const d = { result: db };
        setTimeout(() => d.onsuccess?.(), 0);
        return d;
      },
    },
  };
}

/* Il filo dell'app, finto. */
function prestaIlFilo(rispondi) {
  const mandati = [];
  globalThis.__DASHBOARDMODERN_HOSTED__ = true;
  globalThis.__DASHBOARDMODERN_BRIDGE_WS__ = class {
    constructor() {
      this.readyState = 1;
      queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) }));
    }
    send(testo) {
      const detto = JSON.parse(testo);
      mandati.push(detto);
      const risposta = rispondi(detto);
      if (risposta)
        queueMicrotask(() =>
          this.onmessage?.({ data: JSON.stringify({ id: detto.id, ...risposta }) }),
        );
    }
    close() {}
  };
  return mandati;
}

const BYTE = [255, 216, 255, 224, 1, 2, 3, 4];
const IN_BASE64 = Buffer.from(BYTE).toString("base64");
const casa = (elenco) => (detto) => {
  if (detto.type === "ponte/riposo/foto/leggi")
    return {
      type: "result",
      success: true,
      result: { foto: detto.foto, tipo: "image/jpeg", data: IN_BASE64 },
    };
  if (detto.type === "ponte/riposo/foto/elenco")
    return {
      type: "result",
      success: true,
      result: { foto: elenco.map((id) => ({ id, tipo: "image/jpeg", mini: true })) },
    };
  return null;
};
const letture = (mandati) => mandati.filter((m) => m.type === "ponte/riposo/foto/leggi");
const unAttimo = () => new Promise((fatto) => setTimeout(fatto, 20));
/* Il pannello che si riaccende: la memoria della pagina e' vuota. */
function comeDopoUnRiavvio({ deposito = null } = {}) {
  const stato = globalThis[STATO];
  stato.foto.clear();
  stato.miniature.clear();
  stato.inArrivo.clear();
  stato.deposito = deposito;
}

globalThis.localStorage = { getItem: () => null, setItem() {} };

test("la foto intera fa il viaggio una volta, e poi si legge dal dispositivo", async () => {
  const finto = depositoFinto();
  globalThis.indexedDB = finto.indexedDB;
  comeDopoUnRiavvio();
  const mandati = prestaIlFilo(casa([A]));

  const prima = await indirizzoDellaFoto(A);
  assert.match(prima, /^blob:/);
  assert.equal(letture(mandati).length, 1);
  await unAttimo();
  assert.deepEqual([...finto.scaffale.keys()], [A]);
  assert.deepEqual([...finto.scaffale.get(A).byte], BYTE);
  assert.equal(finto.scaffale.get(A).tipo, "image/jpeg");

  /* Il pannello si riavvia: la foto c'e' gia', il ponte non si disturba. */
  comeDopoUnRiavvio();
  const dopo = await indirizzoDellaFoto(A);
  assert.match(dopo, /^blob:/);
  assert.equal(letture(mandati).length, 1, "nessun altro viaggio");
  const byte = new Uint8Array(await (await fetch(dopo)).arrayBuffer());
  assert.deepEqual([...byte], BYTE, "e' la stessa foto");
});

test("le miniature non si tengono sul dispositivo", async () => {
  const finto = depositoFinto();
  globalThis.indexedDB = finto.indexedDB;
  comeDopoUnRiavvio();
  const mandati = prestaIlFilo(casa([A]));
  assert.match(await indirizzoDellaFoto(A, { mini: true }), /^blob:/);
  await unAttimo();
  assert.equal(letture(mandati).length, 1);
  assert.equal(finto.scaffale.size, 0);
});

test("una foto tolta dalla casa sparisce anche dal dispositivo", async () => {
  const finto = depositoFinto();
  globalThis.indexedDB = finto.indexedDB;
  comeDopoUnRiavvio();
  prestaIlFilo(casa([A, B]));
  await indirizzoDellaFoto(A);
  await indirizzoDellaFoto(B);
  await unAttimo();
  assert.deepEqual([...finto.scaffale.keys()].sort(), [A, B]);

  /* In casa adesso c'e' solo la seconda. */
  prestaIlFilo(casa([B]));
  await elencoDelleFoto({ forza: true });
  await unAttimo();
  assert.deepEqual([...finto.scaffale.keys()], [B]);
});

test("senza deposito, o con un deposito rotto, si chiede al ponte come prima", async () => {
  delete globalThis.indexedDB;
  comeDopoUnRiavvio();
  let mandati = prestaIlFilo(casa([A]));
  assert.match(await indirizzoDellaFoto(A), /^blob:/);
  assert.equal(letture(mandati).length, 1);
  comeDopoUnRiavvio();
  assert.match(await indirizzoDellaFoto(A), /^blob:/);
  assert.equal(letture(mandati).length, 2, "senza deposito ogni volta e' un viaggio");

  globalThis.indexedDB = {
    open() {
      throw new Error("niente spazio");
    },
  };
  comeDopoUnRiavvio();
  mandati = prestaIlFilo(casa([A]));
  assert.match(await indirizzoDellaFoto(A), /^blob:/);
  assert.equal(letture(mandati).length, 1);

  /* Un deposito che si apre ma non risponde bene: lo scaffale che lancia. */
  globalThis.indexedDB = {
    open() {
      const d = {
        result: {
          transaction() {
            throw new Error("rotto");
          },
        },
      };
      setTimeout(() => d.onsuccess?.(), 0);
      return d;
    },
  };
  comeDopoUnRiavvio();
  mandati = prestaIlFilo(casa([A]));
  assert.match(await indirizzoDellaFoto(A), /^blob:/);
  assert.equal(letture(mandati).length, 1);
  delete globalThis.indexedDB;
});

test("una foto che il ponte non ha non si ricorda", async () => {
  const finto = depositoFinto();
  globalThis.indexedDB = finto.indexedDB;
  comeDopoUnRiavvio();
  prestaIlFilo((detto) =>
    detto.type === "ponte/riposo/foto/leggi"
      ? { type: "result", success: false, error: { code: "not_found", message: "non c'e'" } }
      : null,
  );
  assert.equal(await indirizzoDellaFoto(A), "");
  await unAttimo();
  assert.equal(finto.scaffale.size, 0);
  delete globalThis.indexedDB;
});
