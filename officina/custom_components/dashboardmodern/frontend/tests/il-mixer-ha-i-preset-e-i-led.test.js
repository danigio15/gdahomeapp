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
  chiamateDelPreset,
  ledAccesi,
  livelliDiAdesso,
  muroColPresetSalvato,
  muroPulito,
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
    { entita: "scene.solo_parlato", nome: "", comando: "", livelli: [] },
    { entita: "script.parlato_e_video", nome: "Parlato + video", comando: "", livelli: [] },
    { entita: "remote.processore", nome: "Solo musica", comando: "RICHIAMA 3", livelli: [] },
    { entita: "remote.processore", nome: "", comando: "preset_4", livelli: [] },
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

/* «Ma i preset devi dare anche la possibilita' di configurarlo direttamente»:
 * senza scena, il preset ricorda dove sta ogni cursore e com'e' ogni muto. */
const SALA = {
  modello: "mixer",
  mixer: {
    gruppi: [
      {
        nome: "Microfoni",
        canali: [
          { entita: "number.mic_1", muto: "switch.mic_1_muto" },
          { entita: "number.mic_2", muto: "switch.mic_2_muto" },
          { entita: "sensor.uscita_livello" },
          { entita: "remote.processore" },
        ],
      },
    ],
    master: { entita: "media_player.uscita_sala" },
  },
};
const NUMERO = { min: -60, max: 10, step: 0.5, unit_of_measurement: "dB" };
const STATI = {
  "number.mic_1": { state: "-6", attributes: NUMERO },
  "number.mic_2": { state: "-20", attributes: NUMERO },
  "switch.mic_1_muto": { state: "off", attributes: {} },
  "switch.mic_2_muto": { state: "on", attributes: {} },
  "sensor.uscita_livello": { state: "-12", attributes: { unit_of_measurement: "dB" } },
  "remote.processore": { state: "on", attributes: {} },
  "media_player.uscita_sala": {
    state: "on",
    attributes: { volume_level: 0.62, is_volume_muted: false, supported_features: 4 + 8 },
  },
};

test("i livelli di adesso: i canali che si muovono, col loro muto; il lettore in percento", () => {
  const pagina = paginaPulita(SALA);
  assert.deepEqual(livelliDiAdesso(pagina, STATI), [
    { entita: "number.mic_1", valore: -6, muto: false },
    { entita: "number.mic_2", valore: -20, muto: true },
    { entita: "media_player.uscita_sala", valore: 62, muto: false },
  ]);
  /* Un canale che non risponde non si scrive. */
  const senza = { ...STATI, "number.mic_2": { state: "unavailable", attributes: {} } };
  assert.deepEqual(
    livelliDiAdesso(pagina, senza).map((l) => l.entita),
    ["number.mic_1", "media_player.uscita_sala"],
  );
});

test("un preset scritto a mano resta anche senza entita', e si rilegge uguale", () => {
  const m = mixer([
    {
      nome: "Solo parlato",
      livelli: [
        { entita: "number.mic_1", valore: "-3.5", muto: "no" },
        { entita: "number.mic_1", valore: 0 },
        { entita: "media_player.uscita_sala", valore: 140, muto: "" },
        { entita: "number.mic_2", valore: "", muto: "si" },
        { entita: "number.mic_3", valore: "", muto: "" },
        { entita: "sensor.uscita_livello", valore: 3 },
      ],
    },
    { nome: "Vuoto", livelli: [] },
  ]);
  assert.deepEqual(m.preset, [
    {
      entita: "",
      nome: "Solo parlato",
      comando: "",
      livelli: [
        { entita: "number.mic_1", valore: -3.5, muto: false },
        { entita: "media_player.uscita_sala", valore: 100, muto: null },
        { entita: "number.mic_2", valore: null, muto: true },
      ],
    },
  ]);
  const p = paginaPulita({ modello: "mixer", mixer: { preset: m.preset } });
  assert.deepEqual(paginaPulita(JSON.parse(JSON.stringify(p))), p);
  /* La telecamera non ha livelli: i suoi preset restano com'erano. */
  const tc = paginaPulita({
    modello: "telecamera",
    telecamera: {
      preset: [{ entita: "button.casa", livelli: [{ entita: "number.x", valore: 1 }] }],
    },
  });
  assert.deepEqual(tc.telecamera.preset, [{ entita: "button.casa", nome: "", comando: "" }]);
});

test("il tasto rimette i canali come sono scritti: il muto solo se e' diverso", () => {
  const pagina = paginaPulita({
    ...SALA,
    mixer: {
      ...SALA.mixer,
      preset: [
        {
          entita: "scene.luci_della_sala",
          livelli: [
            { entita: "number.mic_1", valore: -30, muto: true },
            { entita: "number.mic_2", valore: 40, muto: false },
            { entita: "media_player.uscita_sala", valore: 35, muto: false },
            { entita: "number.sparito", valore: 1 },
          ],
        },
      ],
    },
  });
  const chiamate = chiamateDelPreset(pagina.mixer.preset[0], pagina, STATI);
  assert.deepEqual(
    chiamate.map((c) => [`${c.domain}.${c.service}`, c.data]),
    [
      ["scene.turn_on", { entity_id: "scene.luci_della_sala" }],
      /* Mettendo in muto: prima il muto, poi il livello. */
      ["switch.turn_on", { entity_id: "switch.mic_1_muto" }],
      ["number.set_value", { entity_id: "number.mic_1", value: -30 }],
      /* Togliendolo: prima il livello (dentro la scala del canale), poi il muto. */
      ["number.set_value", { entity_id: "number.mic_2", value: 10 }],
      ["switch.turn_off", { entity_id: "switch.mic_2_muto" }],
      /* Il lettore non era in muto: solo il volume. */
      ["media_player.volume_set", { entity_id: "media_player.uscita_sala", volume_level: 0.35 }],
    ],
  );
  /* Un preset di sola entita' preme e basta, come prima. */
  assert.equal(chiamateDelPreset({ entita: "scene.x", livelli: [] }, pagina, STATI).length, 1);
});

/* «Aggiungi anche il salvataggio dal tablet tenendo premuto.» */
test("dal tablet: il preset tenuto premuto ricorda la sala com'e' adesso, e il resto resta", () => {
  const muro = muroPulito({
    attiva: true,
    pagine: [
      { id: "luci", modello: "luci" },
      {
        ...SALA,
        id: "audio",
        mixer: {
          ...SALA.mixer,
          preset: [
            { entita: "scene.luci_della_sala", nome: "Parlato" },
            { nome: "Musica", livelli: [{ entita: "number.mic_1", valore: -40, muto: true }] },
          ],
        },
      },
    ],
  });
  const prima = JSON.stringify(muro);
  const nuovo = muroColPresetSalvato(muro, "audio", 1, STATI);
  /* Quello di prima non si tocca: se si annulla, non e' successo niente. */
  assert.equal(JSON.stringify(muro), prima);
  const [parlato, musica] = nuovo.pagine[1].mixer.preset;
  assert.deepEqual(musica, {
    entita: "",
    nome: "Musica",
    comando: "",
    livelli: [
      { entita: "number.mic_1", valore: -6, muto: false },
      { entita: "number.mic_2", valore: -20, muto: true },
      { entita: "media_player.uscita_sala", valore: 62, muto: false },
    ],
  });
  assert.deepEqual(parlato, muro.pagine[1].mixer.preset[0]);
  /* Un preset che preme una scena tiene la scena, e in piu' i livelli. */
  const colLaScena = muroColPresetSalvato(muro, "audio", 0, STATI).pagine[1].mixer.preset[0];
  assert.equal(colLaScena.entita, "scene.luci_della_sala");
  assert.equal(colLaScena.livelli.length, 3);
  /* Appena salvato, richiamarlo rimette i livelli dove sono gia', e nessun
   * muto si tocca. */
  assert.deepEqual(
    chiamateDelPreset(musica, nuovo.pagine[1], STATI).map((c) => `${c.domain}.${c.service}`),
    ["number.set_value", "number.set_value", "media_player.volume_set"],
  );
  /* Niente da scrivere: il preset non c'e', la pagina non e' un mixer, la
   * sala non risponde. */
  assert.equal(muroColPresetSalvato(muro, "audio", 5, STATI), null);
  assert.equal(muroColPresetSalvato(muro, "luci", 0, STATI), null);
  assert.equal(muroColPresetSalvato(muro, "audio", 1, {}), null);
  assert.equal(muroColPresetSalvato(null, "audio", 0, STATI), null);
});
