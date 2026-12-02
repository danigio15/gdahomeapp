/* «Il tablet e' lento a rispondere ai tocchi»: al pannello a muro arrivavano
 * tutti i cambi di stato della casa, e la pagina ne buttava quasi tutti. Il
 * pannello adesso dice al ponte cosa mostra (`ponte/src/setaccio.js`). Qui:
 * che quello che dice comprenda anche quello che deve sentire senza
 * disegnarlo, e che la domanda passi dalla presa che c'e' gia'. */
import assert from "node:assert/strict";
import test from "node:test";
import {
  AL_MURO,
  chiediSullaPresa,
  cosaDireAlPonte,
} from "../src/sections/plancia-a-muro-section.js";

test("al ponte si dice cosa si vede, e cosa si deve sentire anche senza vederlo", () => {
  const detto = cosaDireAlPonte({
    vista: { ids: new Set(["light.cucina", "sensor.potenza", ""]), domini: new Set(["weather"]) },
    sveglia: { ids: new Set(["climate.sala"]), domini: new Set(["binary_sensor"]) },
    fonte: {
      centrali: ["alarm_control_panel.casa"],
      avvisi: [{ entita: ["binary_sensor.perdita_acqua", "binary_sensor.fumo"] }],
      antifurto: { scattato: { entita: "input_boolean.scattato" } },
    },
    muro: { risveglio: { attivo: true, entita: "binary_sensor.presenza" }, pagine: [] },
    campanelli: [{ id: "event.campanello" }],
  });
  assert.deepEqual(detto.entita, [
    "alarm_control_panel.casa",
    "binary_sensor.fumo",
    "binary_sensor.perdita_acqua",
    "binary_sensor.presenza",
    "climate.sala",
    "event.campanello",
    "input_boolean.scattato",
    "light.cucina",
    "sensor.potenza",
  ]);
  assert.deepEqual(detto.domini, ["binary_sensor", "weather"]);
  /* Il sensore di risveglio spento non si dice; niente di niente e' vuoto. */
  assert.deepEqual(
    cosaDireAlPonte({ muro: { risveglio: { attivo: false, entita: "binary_sensor.x" } } }),
    { entita: [], domini: [] },
  );
});

test("la domanda passa dalla presa del guscio, e la risposta torna a chi l'ha fatta", async () => {
  const mandati = [];
  globalThis.ws = { readyState: 1, send: (testo) => mandati.push(JSON.parse(testo)) };
  globalThis.pendingWsCallbacks = {};
  globalThis.msgId = 41;
  try {
    const domanda = chiediSullaPresa(AL_MURO, { entita: ["light.cucina"], domini: [] });
    assert.ok(domanda, "con la presa aperta si chiede");
    assert.equal(mandati.length, 1);
    assert.deepEqual(mandati[0], { id: 41, type: AL_MURO, entita: ["light.cucina"], domini: [] });
    assert.equal(globalThis.msgId, 42, "il numero viene dal contatore del guscio");
    /* Il guscio consegna la risposta a chi aspetta quel numero. */
    globalThis.pendingWsCallbacks[41]({ id: 41, type: "result", success: true, result: { al_muro: true } });
    assert.deepEqual(await domanda, { al_muro: true });

    const rifiutata = chiediSullaPresa(AL_MURO, { tutto: true });
    globalThis.pendingWsCallbacks[42]({
      id: 42,
      type: "result",
      success: false,
      error: { code: "setaccio_spento", message: "spento" },
    });
    await assert.rejects(rifiutata, (errore) => errore.code === "setaccio_spento");

    /* Senza la presa aperta non si chiede niente: chi chiede fa senza. */
    globalThis.ws = { readyState: 3, send: () => assert.fail("non si scrive su una presa chiusa") };
    assert.equal(chiediSullaPresa(AL_MURO, {}), null);
  } finally {
    delete globalThis.ws;
    delete globalThis.pendingWsCallbacks;
    delete globalThis.msgId;
  }
});
