/* «E' scomparsa la foto.» Il pannello a muro con la «Cornice foto» mostrava
 * il cielo: dopo un aggiornamento o un riavvio il filo verso il ponte ci
 * mette un po' a tornare, la prima domanda dell'elenco andava a vuoto, e il
 * riposo per dieci minuti credeva che di foto non ce ne fossero.
 *
 * Qui si difende che: l'elenco arrivato resti ricordato (solo i nomi, mai le
 * foto) e si usi subito al caricamento dopo; una domanda andata a vuoto non
 * cancelli quello che si sapeva e si ripeta presto; un ponte che risponde
 * «no» valga invece un elenco vuoto.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { elencoDelleFoto, fotoConosciute } from "../src/sections/le-foto-del-riposo.js";

const A = "abcdefghijklmnop";
const B = "qrstuvwxyz012345";

function deposito() {
  const dentro = new Map();
  return {
    dentro,
    getItem: (chiave) => (dentro.has(chiave) ? dentro.get(chiave) : null),
    setItem: (chiave, valore) => dentro.set(chiave, String(valore)),
  };
}

/* Il filo dell'app, finto: `rispondi` decide cosa torna (o niente). */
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

test("la cornice: l'elenco si ricorda, e una domanda a vuoto non lo cancella", async () => {
  const disco = deposito();
  globalThis.localStorage = disco;

  /* Il ponte risponde: l'elenco arriva e resta scritto, solo coi nomi. */
  prestaIlFilo(() => ({
    type: "result",
    success: true,
    result: { foto: [{ id: A, tipo: "image/jpeg", peso: 1234, mini: true }] },
  }));
  const primo = await elencoDelleFoto({ forza: true });
  assert.deepEqual(
    primo.map((f) => f.id),
    [A],
  );
  assert.deepEqual(JSON.parse(disco.getItem("dm_riposo_foto_elenco")), [
    { id: A, tipo: "image/jpeg" },
  ]);

  /* Il filo non risponde (il pannello appena acceso): l'elenco resta. */
  const vecchioSetTimeout = globalThis.setTimeout;
  const rimandati = [];
  globalThis.setTimeout = (fn, ms) => {
    if (ms === 10_000) return vecchioSetTimeout(fn, 5);
    rimandati.push(ms);
    return 0;
  };
  try {
    prestaIlFilo(() => null);
    const dopo = await elencoDelleFoto({ forza: true });
    assert.deepEqual(
      dopo.map((f) => f.id),
      [A],
      "una domanda a vuoto non cancella le foto che si sapevano",
    );
    assert.ok(
      rimandati.some((ms) => ms > 0 && ms < 60_000),
      "e si richiede presto, non fra dieci minuti",
    );
  } finally {
    globalThis.setTimeout = vecchioSetTimeout;
  }

  /* Il ponte risponde «no»: e' una risposta, l'elenco e' vuoto. */
  prestaIlFilo(() => ({
    type: "result",
    success: false,
    error: { code: "unauthorized", message: "no" },
  }));
  const vuoto = await elencoDelleFoto({ forza: true });
  assert.deepEqual(vuoto, []);
  assert.deepEqual(fotoConosciute(), []);

  /* E di nuovo una foto: ricordata, nomi storti scartati. */
  prestaIlFilo(() => ({
    type: "result",
    success: true,
    result: { foto: [{ id: B }, { id: "../../etc/passwd" }] },
  }));
  await elencoDelleFoto({ forza: true });
  assert.deepEqual(JSON.parse(disco.getItem("dm_riposo_foto_elenco")), [{ id: B }]);

  delete globalThis.localStorage;
  delete globalThis.__DASHBOARDMODERN_HOSTED__;
  delete globalThis.__DASHBOARDMODERN_BRIDGE_WS__;
});
