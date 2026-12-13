/* Una presa che fa solo commissioni non apre un filo verso Home Assistant.
 *
 * «Controlla da dove arrivano quelle riconnessioni continue.» La plancia
 * dentro Home Assistant apre una presa per ogni lettura e scrittura della
 * configurazione, per l'elenco delle plance, per le foto: fa una domanda al
 * ponte e chiude. Per ognuna la cucitura apriva lo stesso un filo verso Home
 * Assistant, attraverso il Supervisor, con la sua stretta di mano — e lo
 * buttava senza averci scritto niente.
 *
 * Adesso il filo si apre al primo messaggio che a Home Assistant deve
 * arrivare, purche' il ponte con la casa ci stia gia' parlando. Se non ci sta
 * parlando si fa come prima: la pagina deve sentirsi dire `auth_invalid`. */
import { test } from "node:test";
import assert from "node:assert/strict";

import { CasaIrraggiungibile } from "../src/casa.js";
import { Cucitura } from "../src/cucitura.js";

const giro = () => new Promise((fatto) => setImmediate(fatto));

function preparati({ viva = true, cade = false } = {}) {
  const allaPagina = [];
  const chiusure = [];
  const allaCasa = [];
  const registro = [];
  const fili = [];
  const presa = {
    manda(testo) {
      allaPagina.push(JSON.parse(testo));
    },
    chiudi(codice, perche) {
      chiusure.push({ codice, perche });
    },
  };
  const casa = {
    eViva: () => viva,
    apriIlFilo: ({ onChiusa } = {}) =>
      new Promise((fatto, fallito) => {
        const filo = {
          chiuso: false,
          manda: (testo) => {
            allaCasa.push(JSON.parse(testo));
            return true;
          },
          chiudi() {
            if (filo.chiuso) return;
            filo.chiuso = true;
            onChiusa?.("");
          },
        };
        fili.push({
          filo,
          apri: () => (cade ? fallito(new CasaIrraggiungibile("la casa non c'e'")) : fatto(filo)),
        });
      }),
  };
  const commissioni = {
    riconosce: (detto) => String(detto.type || "").startsWith("ponte/"),
    rispondi: async (detto) => ({
      id: detto.id,
      type: "result",
      success: true,
      result: "dal ponte",
    }),
    telecamereChiuse: () => null,
  };
  const cucitura = new Cucitura({
    presa,
    casa,
    commissioni,
    registro: {
      info: (riga) => registro.push(riga),
      attenzione: (riga) => registro.push(riga),
      errore: (riga) => registro.push(riga),
    },
    chiGuarda: "a".repeat(32),
    utenti: { amministratoreSubito: () => true, amministratore: async () => true },
  });
  return { cucitura, allaPagina, allaCasa, chiusure, fili, registro };
}

const COMMISSIONE = { id: 7, type: "ponte/plance/elenco" };
const STATI = { id: 8, type: "get_states" };
const EVENTI = { id: 9, type: "subscribe_events", event_type: "state_changed" };

test("la presa che fa una commissione e chiude non apre nessun filo", async () => {
  const { cucitura, allaPagina, fili, registro } = preparati();
  await cucitura.avvia();
  assert.deepEqual(
    allaPagina.map((uno) => uno.type),
    ["auth_ok"],
    "e' dentro subito",
  );
  assert.equal(fili.length, 0);

  cucitura._dallaPagina(JSON.stringify(COMMISSIONE));
  await giro();
  assert.equal(allaPagina.at(-1).result, "dal ponte");
  assert.equal(fili.length, 0, "una commissione non e' per Home Assistant");

  cucitura._laPaginaSeNEAndata();
  assert.equal(fili.length, 0);
  assert.deepEqual(registro, [], "e nel registro non c'e' una riga per ogni domanda");
});

test("il primo messaggio per Home Assistant apre il filo, e quelli in fila partono in ordine", async () => {
  const { cucitura, allaPagina, allaCasa, fili, chiusure } = preparati();
  await cucitura.avvia();
  cucitura._dallaPagina(JSON.stringify(EVENTI));
  cucitura._dallaPagina(JSON.stringify(STATI));
  assert.equal(fili.length, 1, "un filo solo, anche con due messaggi");
  assert.deepEqual(allaCasa, [], "finche' non c'e' non parte niente");

  fili[0].apri();
  await giro();
  assert.deepEqual(allaCasa, [EVENTI, STATI]);
  assert.deepEqual(
    allaPagina.map((uno) => uno.type),
    ["auth_ok"],
    "`auth_ok` la pagina l'ha gia' sentito: non due volte",
  );

  cucitura._dallaPagina(JSON.stringify({ ...STATI, id: 10 }));
  assert.equal(allaCasa.at(-1).id, 10, "quelli dopo passano dritti");
  assert.equal(fili.length, 1);
  assert.equal(chiusure.length, 0);
});

test("se il filo non si apre, a chi era gia' dentro non si dice `auth_invalid`: si chiude", async () => {
  const { cucitura, allaPagina, fili, chiusure } = preparati({ cade: true });
  await cucitura.avvia();
  cucitura._dallaPagina(JSON.stringify(STATI));
  fili[0].apri();
  await giro();
  assert.deepEqual(
    allaPagina.map((uno) => uno.type),
    ["auth_ok"],
  );
  assert.equal(chiusure[0].codice, 1011);
  assert.equal(cucitura.chiusa, true);
});

test("se il ponte con la casa non sta parlando si fa come prima: il filo, poi `auth_ok`", async () => {
  const { cucitura, allaPagina, fili } = preparati({ viva: false });
  const avviata = cucitura.avvia();
  await giro();
  assert.deepEqual(allaPagina, [], "niente «sei dentro» sulla fiducia");
  assert.equal(fili.length, 1);
  fili[0].apri();
  await avviata;
  assert.deepEqual(
    allaPagina.map((uno) => uno.type),
    ["auth_ok"],
  );
});

test("e se la casa non risponde, la pagina lo sente dire", async () => {
  const { cucitura, allaPagina, fili, chiusure } = preparati({ viva: false, cade: true });
  const avviata = cucitura.avvia();
  await giro();
  fili[0].apri();
  await avviata;
  assert.equal(allaPagina[0].type, "auth_invalid");
  assert.equal(chiusure[0].codice, 1011);
});

test("la pagina che se ne va mentre il filo si apre non lo lascia aperto", async () => {
  const { cucitura, fili } = preparati();
  await cucitura.avvia();
  cucitura._dallaPagina(JSON.stringify(STATI));
  cucitura._laPaginaSeNEAndata();
  fili[0].apri();
  await giro();
  assert.equal(fili[0].filo.chiuso, true);
  assert.equal(cucitura.filo, null);
});

test("un casa senza `eViva` — una prova, un ponte di ieri — fa come prima", async () => {
  const allaPagina = [];
  let aperti = 0;
  const cucitura = new Cucitura({
    presa: { manda: (testo) => allaPagina.push(JSON.parse(testo)), chiudi() {} },
    casa: {
      apriIlFilo: async () => {
        aperti += 1;
        return { manda: () => true, chiudi() {} };
      },
    },
    registro: { info() {}, attenzione() {}, errore() {} },
  });
  await cucitura.avvia();
  assert.equal(aperti, 1);
  assert.equal(allaPagina[0].type, "auth_ok");
});
