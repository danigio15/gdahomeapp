/* Il mixer del pannello a muro: i preset della sala e i led del segnale.
 *
 * «Qualche tasto di alcuni preset che la sala ha preimpostati», e «il meter,
 * per capire se quando parli va il segnale: con tutti i ledini verdi, gialli
 * e rossi». Qui si tiene fermo quello che il tablet non puo' sbagliare: un
 * preset preme un'entita' che si puo' premere, sono al massimo otto, un
 * config di prima non ne ha; e i led si accendono interi. */
import assert from "node:assert/strict";
import test from "node:test";
import {
  LED_DEL_LIVELLO,
  PRESET_AL_MASSIMO,
  ledAccesi,
  paginaPulita,
  servizioDellaTelecamera,
} from "../src/core/plancia-a-muro.js";

const mixer = (preset) => paginaPulita({ modello: "mixer", mixer: { preset } }).mixer;

test("i preset del mixer tengono solo quello che si puo' premere", () => {
  const m = mixer([
    { entita: "scene.solo_parlato" },
    { entita: "script.parlato_e_video", nome: "Parlato + video" },
    { entita: "sensor.sala_livello", nome: "Non si preme" },
    { entita: "" },
    "x",
    { entita: "remote.processore", comando: "RICHIAMA 3", nome: "Solo musica" },
    { entita: "remote.processore" },
  ]);
  assert.deepEqual(m.preset, [
    { entita: "scene.solo_parlato", nome: "", comando: "" },
    { entita: "script.parlato_e_video", nome: "Parlato + video", comando: "" },
    { entita: "remote.processore", nome: "Solo musica", comando: "RICHIAMA 3" },
    { entita: "remote.processore", nome: "", comando: "preset_4" },
  ]);
  assert.deepEqual(servizioDellaTelecamera(m.preset[0], "entita"), {
    domain: "scene",
    service: "turn_on",
    data: { entity_id: "scene.solo_parlato" },
  });
  assert.deepEqual(servizioDellaTelecamera(m.preset[2], "entita"), {
    domain: "remote",
    service: "send_command",
    data: { entity_id: "remote.processore", command: "RICHIAMA 3" },
  });
});

test("i preset sono al massimo otto, e un mixer di prima non ne ha", () => {
  const tanti = Array.from({ length: 12 }, (_, k) => ({ entita: `scene.preset_${k}` }));
  assert.equal(mixer(tanti).preset.length, PRESET_AL_MASSIMO);
  assert.deepEqual(mixer(undefined).preset, []);
  assert.deepEqual(paginaPulita({ modello: "stanza" }).mixer.preset, []);
  const p = paginaPulita({ modello: "mixer", mixer: { preset: tanti.slice(0, 2) } });
  assert.deepEqual(paginaPulita(JSON.parse(JSON.stringify(p))), p, "si rilegge uguale");
});

test("i led si accendono interi: nessuno senza segnale, uno appena c'e', tutti in cima", () => {
  assert.equal(LED_DEL_LIVELLO, 16);
  assert.equal(ledAccesi(0), 0);
  assert.equal(ledAccesi(-1), 0);
  assert.equal(ledAccesi(NaN), 0);
  assert.equal(ledAccesi(0.001), 1);
  assert.equal(ledAccesi(0.5), 8);
  assert.equal(ledAccesi(0.62), 10, "l'ultimo verde");
  assert.equal(ledAccesi(0.7), 11, "il primo giallo");
  assert.equal(ledAccesi(0.9), 14);
  assert.equal(ledAccesi(0.95), 15, "il primo rosso");
  assert.equal(ledAccesi(1), 16);
  assert.equal(ledAccesi(3), 16);
});
