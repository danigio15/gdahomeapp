/* Le stanze del robot (#620): «cliccare sulla mappa, scegliere una stanza, la
 * modalità e inviare il comando». */
import assert from "node:assert/strict";
import test from "node:test";

import {
  comandoDelleStanze,
  dalLImmagine,
  dialettoDelRobot,
  pixelDalRiquadro,
  posizioneNelRiquadro,
  stanzaAlPunto,
  stanzeDelRobot,
  sullImmagine,
  taraturaDellaMappa,
  tendinaDellaModalita,
} from "../src/core/stanze-del-robot.js";

/* La mappa come la pubblica Dreame: le stanze per numero, coi rettangoli nelle
 * coordinate del robot, e i tre punti della taratura. Qui un millimetro del
 * robot è un decimo di pixel, con l'origine spostata e l'asse y rovesciato. */
const MAPPA = {
  rooms: {
    1: {
      room_id: 1,
      name: "Soggiorno",
      x0: 0,
      y0: 0,
      x1: 4000,
      y1: 3000,
      x: 2000,
      y: 1500,
      icon: "mdi:sofa",
    },
    2: { room_id: 2, name: "Cucina", x0: 4000, y0: 0, x1: 6000, y1: 3000, x: 5000, y: 1500 },
    3: { room_id: 3, name: "Bagno", x0: 3000, y0: 2000, x1: 4000, y1: 3000 },
  },
  calibration_points: [
    { vacuum: { x: 0, y: 0 }, map: { x: 100, y: 400 } },
    { vacuum: { x: 1000, y: 0 }, map: { x: 200, y: 400 } },
    { vacuum: { x: 0, y: 1000 }, map: { x: 100, y: 300 } },
  ],
};

const ROBOT = {
  cleaning_mode: "sweeping",
  selected_map: "Piano terra",
  rooms: {
    "Piano terra": [
      { id: 1, name: "Salotto" },
      { id: 2, name: "Cucina" },
    ],
    "Primo piano": [{ id: 7, name: "Camera" }],
  },
};

test("le stanze vengono dalla mappa, coi nomi scelti nell'app del robot", () => {
  const stanze = stanzeDelRobot(ROBOT, MAPPA);
  assert.deepEqual(
    stanze.map((stanza) => [stanza.id, stanza.nome]),
    [
      [1, "Salotto"],
      [2, "Cucina"],
      [3, "Bagno"],
    ],
  );
  assert.deepEqual(stanze[0].area, { x0: 0, y0: 0, x1: 4000, y1: 3000 });
  assert.deepEqual(stanze[2].centro, { x: 3500, y: 2500 });
  assert.equal(stanze[0].icona, "mdi:sofa");
});

test("senza mappa, le stanze della mappa di adesso del robot", () => {
  assert.deepEqual(
    stanzeDelRobot(ROBOT, {}).map((stanza) => stanza.nome),
    ["Salotto", "Cucina"],
  );
  assert.deepEqual(
    stanzeDelRobot({ ...ROBOT, selected_map: "Primo piano" }, {}).map((stanza) => stanza.id),
    [7],
  );
  /* Un robot che non pubblica stanze non ne ha. */
  assert.deepEqual(stanzeDelRobot({ battery_level: 80 }, {}), []);
  assert.deepEqual(stanzeDelRobot(undefined, undefined), []);
});

test("il comando: Dreame col suo servizio, gli altri con app_segment_clean", () => {
  assert.equal(dialettoDelRobot(ROBOT), "dreame");
  assert.equal(dialettoDelRobot({ rooms: { "Piano terra": [] } }), "dreame");
  assert.equal(dialettoDelRobot({ fan_speed: "Turbo" }), "miio");
  assert.deepEqual(
    comandoDelleStanze("vacuum.robot", [2, 1, 2], { dialetto: "dreame", ripassate: 2 }),
    {
      domain: "dreame_vacuum",
      service: "vacuum_clean_segment",
      data: { entity_id: "vacuum.robot", segments: [2, 1], repeats: 2 },
    },
  );
  assert.deepEqual(comandoDelleStanze("vacuum.robot", [16], { ripassate: 9 }), {
    domain: "vacuum",
    service: "send_command",
    data: {
      entity_id: "vacuum.robot",
      command: "app_segment_clean",
      params: [{ segments: [16], repeat: 1 }],
    },
  });
  /* Niente da pulire, o non un aspirapolvere: niente comando. */
  assert.equal(comandoDelleStanze("vacuum.robot", []), null);
  assert.equal(comandoDelleStanze("lawn_mower.prato", [1]), null);
});

test("un tocco sulla mappa trova la stanza che c'è sotto, la più piccola", () => {
  const taratura = taraturaDellaMappa(MAPPA);
  assert.ok(taratura);
  const stanze = stanzeDelRobot(ROBOT, MAPPA);
  /* Andata e ritorno fra robot e immagine. */
  assert.deepEqual(sullImmagine(taratura, { x: 2000, y: 1500 }), { x: 300, y: 250 });
  const indietro = dalLImmagine(taratura, { x: 300, y: 250 });
  assert.ok(Math.abs(indietro.x - 2000) < 1e-6 && Math.abs(indietro.y - 1500) < 1e-6);
  assert.equal(stanzaAlPunto(stanze, taratura, { x: 300, y: 250 })?.nome, "Salotto");
  assert.equal(stanzaAlPunto(stanze, taratura, { x: 600, y: 250 })?.nome, "Cucina");
  /* Il bagno sta dentro il rettangolo del salotto: vince lui. */
  assert.equal(stanzaAlPunto(stanze, taratura, { x: 450, y: 160 })?.nome, "Bagno");
  assert.equal(stanzaAlPunto(stanze, taratura, { x: 900, y: 900 }), null);
  assert.equal(taraturaDellaMappa({ calibration_points: [{}] }), null);
});

test("il riquadro conta le bande vuote dell'immagine messa contain", () => {
  /* Immagine 800×400 in un riquadro 400×400: scala 0,5, bande di 100 sopra e sotto. */
  const immagine = { larghezza: 800, altezza: 400 };
  const riquadro = { larghezza: 400, altezza: 400 };
  const taratura = taraturaDellaMappa(MAPPA);
  assert.deepEqual(posizioneNelRiquadro(taratura, { x: 2000, y: 1500 }, immagine, riquadro), {
    x: 37.5,
    y: 56.3,
  });
  assert.deepEqual(pixelDalRiquadro({ x: 150, y: 225 }, immagine, riquadro), { x: 300, y: 250 });
  assert.equal(posizioneNelRiquadro(null, { x: 0, y: 0 }, immagine, riquadro), null);
});

test("la tendina della modalità: fra i comandi del robot, o col nome di Dreame", () => {
  const states = {
    "select.robot_cleaning_mode": {
      state: "sweeping",
      attributes: { options: ["sweeping", "mopping", "sweeping_and_mopping"] },
    },
    "select.robot_suction_level": { state: "quiet", attributes: { options: ["quiet", "turbo"] } },
  };
  assert.deepEqual(tendinaDellaModalita("vacuum.robot", states), {
    entity: "select.robot_cleaning_mode",
    scelta: "sweeping",
    opzioni: ["sweeping", "mopping", "sweeping_and_mopping"],
  });
  /* Una tendina qualunque non è la modalità. */
  assert.equal(
    tendinaDellaModalita("vacuum.altro", states, [{ entity: "select.robot_suction_level" }]),
    null,
  );
  assert.equal(
    tendinaDellaModalita("vacuum.altro", states, [{ entity: "select.robot_cleaning_mode" }])
      ?.entity,
    "select.robot_cleaning_mode",
  );
});
