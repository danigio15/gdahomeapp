/* Il blocco «Salute batteria» aspetta i volt, non il valore vivo.
 *
 * Due difetti dal campo, su un'auto elettrica con la tensione del pacco appena
 * mappata a mano e una moto come seconda vettura:
 *
 *  1. il blocco «Salute batteria» non compariva mai. `saluteStimabile`
 *     pretendeva un NUMERO vivo della tensione, ma un'auto parcheggiata e
 *     scollegata lascia il sensore dei volt «non disponibile»: bastava che la
 *     casella fosse MAPPATA, non che desse un valore proprio in quell'istante.
 *
 *  2. salvare l'auto in uso dal Config cancellava l'EVCC e la «Ricarica
 *     notturna». Il salvataggio riscrive la mappa viva coi campi della scheda
 *     (che la colonnina non ha) e il ramo dell'auto IN USO non rimetteva la
 *     colonnina: va rimessa sempre, non solo per l'auto nuova.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  letturaTermica,
  misureDellaSalute,
  saluteStimabile,
  saluteDellaBatteria,
} from "../src/core/auto-termica.js";

const leggi = (rel) => readFile(new URL(rel, import.meta.url), "utf8");

test("la tensione mappata ma muta basta a far nascere il blocco in attesa", () => {
  const lettura = letturaTermica(
    { "dm.ev_tensione_batteria": "sensor.volt_pacco" },
    { "sensor.volt_pacco": { state: "unavailable" } },
  );
  assert.equal(saluteStimabile(lettura), true);
  assert.equal(saluteDellaBatteria(lettura).length, 0);
});

test("senza la tensione mappata il blocco non nasce", () => {
  const lettura = letturaTermica(
    { "dm.ev_batteria_auto": "sensor.soc" },
    { "sensor.soc": { state: "78" } },
  );
  assert.equal(saluteStimabile(lettura), false);
});

test("con le tre stime il blocco si riempie", () => {
  const lettura = letturaTermica(
    {
      "dm.ev_tensione_batteria": "sensor.volt_pacco",
      "dm.ev_capacita_stimata": "sensor.capacita",
      "dm.ev_salute_batteria": "sensor.salute",
      "dm.ev_resistenza_batteria": "sensor.resistenza",
    },
    {
      "sensor.volt_pacco": { state: "393.5" },
      "sensor.capacita": { state: "58.4" },
      "sensor.salute": { state: "94" },
      "sensor.resistenza": { state: "112" },
    },
  );
  assert.equal(saluteStimabile(lettura), true);
  assert.equal(saluteDellaBatteria(lettura).length, 3);
});

/* «Continua a non uscire tutto il blocco»: con la resistenza gia' misurata le
 * altre due caselle sparivano, invece di dire a che punto erano. */
test("con la sola resistenza le altre due dicono a che punto sono", () => {
  const mappa = {
    "dm.ev_tensione_batteria": "sensor.volt_pacco",
    "dm.ev_capacita_stimata": "sensor.capacita",
    "dm.ev_salute_batteria": "sensor.salute",
    "dm.ev_resistenza_batteria": "sensor.resistenza",
  };
  const inMisura = { state: "unknown", attributes: { misurati: 12, necessari: 30 } };
  const misure = misureDellaSalute(
    letturaTermica(mappa, {
      "sensor.volt_pacco": { state: "401" },
      "sensor.capacita": inMisura,
      "sensor.salute": inMisura,
      "sensor.resistenza": { state: "41", attributes: { unit_of_measurement: "mΩ" } },
    }),
  );
  assert.deepEqual(
    misure.map(({ chi, valore, misura }) => [chi, valore, misura]),
    [
      ["capacita", null, { misurati: 12, necessari: 30 }],
      ["salute", null, { misurati: 12, necessari: 30 }],
      ["resistenza", 41, null],
    ],
  );
  /* Un'auto che da' la salute e non ha la resistenza non la promette. */
  const sola = letturaTermica(
    { "dm.ev_salute_batteria": "sensor.salute" },
    { "sensor.salute": { state: "96" } },
  );
  assert.deepEqual(misureDellaSalute(sola).map(({ chi }) => chi), ["salute"]);
  /* Senza niente, niente carta; coi soli volt, le tre caselle che aspettano. */
  assert.deepEqual(misureDellaSalute(letturaTermica({}, {})), []);
  const volt = letturaTermica(
    { "dm.ev_tensione_batteria": "sensor.volt_pacco" },
    { "sensor.volt_pacco": { state: "401" } },
  );
  assert.equal(misureDellaSalute(volt).length, 3);
});

test("salvare l'auto in uso non porta via la colonnina (EVCC e ricarica notturna)", async () => {
  const sorgente = await leggi("../src/sections/ev-section.js");
  /* Dopo il riallineo della mappa viva all'auto in uso, il salvataggio rimette
   * sempre la colonnina — anche quando si salva l'auto IN USO, dove il ramo del
   * bersaglio non la rimetteva e l'EVCC spariva al «Salva». */
  assert.match(
    sorgente,
    /applicaLaMappaDellAuto\(ancoraInUso\);[\s\S]*?rimettiLaColonnina\(soloLaColonnina\(diCasaPrima\)\);[\s\S]*?Scheda salvata/,
  );
});
