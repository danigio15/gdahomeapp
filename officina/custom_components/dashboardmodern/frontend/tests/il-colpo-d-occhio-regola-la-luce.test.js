/* «Una lampada RGB sulla plancia a colpo d'occhio: si può inserire il
 * controllo del cambio colore e intensità?» Il tocco sul riquadro accende e
 * spegne come prima; una luce che si regola apre la sua finestra con
 * l'intensita' e, se li sa fare, i colori e i bianchi. Qui il modello puro. */
import assert from "node:assert/strict";
import test from "node:test";

import {
  BIANCHI_DELLA_LUCE,
  COLORI_DELLA_LUCE,
  esadecimaleDaRgb,
  regolazioniDellaLuce,
  rgbDaEsadecimale,
  servizioDellaLuce,
} from "../src/core/colpo-d-occhio.js";

const luce = (state, attributes = {}) => ({ state, attributes });

test("una luce a colori dice intensita', colori e bianchi; una solo accesa e spenta non si regola", () => {
  const states = {
    "light.striscia": luce("on", {
      supported_color_modes: ["rgb", "color_temp"],
      brightness: 128,
      rgb_color: [255, 0, 0],
      min_color_temp_kelvin: 2200,
      max_color_temp_kelvin: 6500,
    }),
    "light.faretto": luce("off", { supported_color_modes: ["brightness"] }),
    "light.lampadina": luce("on", { supported_color_modes: ["onoff"] }),
    "light.vecchia": luce("on", { brightness: 255 }),
    "switch.presa": luce("on"),
  };
  assert.deepEqual(regolazioniDellaLuce("light.striscia", states), {
    acceso: true,
    percento: 50,
    colori: true,
    bianchi: true,
    minimoK: 2200,
    massimoK: 6500,
    rgb: [255, 0, 0],
  });
  const faretto = regolazioniDellaLuce("light.faretto", states);
  assert.equal(faretto.acceso, false);
  assert.equal(faretto.percento, 0);
  assert.equal(faretto.colori, false);
  assert.equal(faretto.bianchi, false);
  assert.equal(faretto.rgb, null);
  // Senza i modi (integrazioni vecchie) basta la luminosita'.
  assert.equal(regolazioniDellaLuce("light.vecchia", states).percento, 100);
  assert.equal(regolazioniDellaLuce("light.lampadina", states), null);
  assert.equal(regolazioniDellaLuce("switch.presa", states), null);
  assert.equal(regolazioniDellaLuce("light.che_non_ce", states), null);
  assert.equal(regolazioniDellaLuce("", states), null);
});

test("i comandi della finestra: intensita', colore, bianco nei limiti della luce, spegni", () => {
  const states = {
    "light.striscia": luce("on", {
      supported_color_modes: ["hs", "color_temp"],
      min_color_temp_kelvin: 2700,
      max_color_temp_kelvin: 5000,
    }),
  };
  const id = "light.striscia";
  assert.deepEqual(servizioDellaLuce(id, { percento: 42.4 }, states), {
    domain: "light",
    service: "turn_on",
    data: { entity_id: id, brightness_pct: 42 },
  });
  assert.deepEqual(servizioDellaLuce(id, { percento: 140 }, states).data.brightness_pct, 100);
  assert.equal(servizioDellaLuce(id, { percento: 0 }, states).service, "turn_off");
  assert.deepEqual(servizioDellaLuce(id, { rgb: [300, -4, 12.6] }, states).data, {
    entity_id: id,
    rgb_color: [255, 0, 13],
  });
  // Il bianco freddo pronto (6000 K) si ferma dove arriva la luce.
  assert.deepEqual(servizioDellaLuce(id, { kelvin: 6000 }, states).data, {
    entity_id: id,
    color_temp_kelvin: 5000,
  });
  assert.equal(servizioDellaLuce(id, { kelvin: 2000 }, states).data.color_temp_kelvin, 2700);
  assert.deepEqual(servizioDellaLuce(id, { spegni: true }, states), {
    domain: "light",
    service: "turn_off",
    data: { entity_id: id },
  });
  assert.equal(servizioDellaLuce(id, {}, states), null);
  assert.equal(servizioDellaLuce(id, { percento: "boh" }, states), null);
  assert.equal(servizioDellaLuce("switch.presa", { percento: 50 }, states), null);
});

test("il selettore del colore parla «#rrggbb»; i colori e i bianchi pronti sono validi", () => {
  assert.deepEqual(rgbDaEsadecimale("#ff8000"), [255, 128, 0]);
  assert.deepEqual(rgbDaEsadecimale("0A84FF"), [10, 132, 255]);
  assert.equal(rgbDaEsadecimale("rosso"), null);
  assert.equal(rgbDaEsadecimale("#fff"), null);
  assert.equal(esadecimaleDaRgb([255, 128, 0]), "#ff8000");
  for (const c of COLORI_DELLA_LUCE) assert.deepEqual(rgbDaEsadecimale(esadecimaleDaRgb(c)), c);
  assert.deepEqual([...BIANCHI_DELLA_LUCE], [2700, 4000, 6000]);
});
