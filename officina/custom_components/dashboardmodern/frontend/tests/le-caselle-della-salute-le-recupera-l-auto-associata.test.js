/* Un'auto associata prima raccoglie da se' le caselle della salute nate dopo.
 *
 * «Wa e mi hai rotto il cazzo continui a non popolare i dati ormai il veicolo
 * è già associato. Non vedo il blocco nuovo.» L'aggancio scrive la mappa una
 * volta sola, all'associazione, e la tensione del pacco e' arrivata con la
 * 2.0.55: un'auto agganciata prima non ce l'ha, e aggiornare l'add-on non rifa'
 * l'aggancio, quindi il blocco «Salute batteria» non si vedeva. `caselleDaRecuperare`
 * guarda le entita' del dispositivo e torna SOLO le caselle della salute che la
 * mappa non ha, senza toccare il resto e senza pescare dall'auto di un altro.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  CASELLE_RECUPERABILI,
  caselleDaRecuperare,
  mancanoDelleStime,
} from "../src/core/auto-device-binding.js";

/* Un dispositivo GdAAuto finto: la temperatura era gia' mappata all'associazione
 * (non diagnostica), la tensione e le stime sono arrivate dopo. */
const DISPOSITIVO = [
  {
    entity_id: "sensor.la_mia_auto_temperatura_batteria",
    platform: "gdaauto",
    translation_key: "temperatura_batteria",
  },
  {
    entity_id: "sensor.la_mia_auto_tensione_batteria",
    platform: "gdaauto",
    translation_key: "tensione_batteria",
  },
  {
    entity_id: "sensor.la_mia_auto_capacita_stimata",
    platform: "gdaauto",
    translation_key: "capacita_stimata",
  },
  {
    entity_id: "sensor.la_mia_auto_salute_batteria",
    platform: "gdaauto",
    translation_key: "salute_batteria",
  },
  {
    entity_id: "sensor.la_mia_auto_resistenza_batteria",
    platform: "gdaauto",
    translation_key: "resistenza_batteria",
  },
  {
    entity_id: "sensor.la_mia_auto_potenza_recupero",
    platform: "gdaauto",
    translation_key: "potenza_recupero",
  },
  {
    entity_id: "sensor.la_mia_auto_odometro",
    platform: "gdaauto",
    translation_key: "odometro",
  },
];

/* La mappa di un'auto associata prima: la temperatura c'e', la salute no. */
const OV_VECCHIA = {
  "dm.ev_temperatura_batteria": "sensor.la_mia_auto_temperatura_batteria",
  "dm.ev_odometro": "sensor.la_mia_auto_odometro",
};

test("recupera la tensione e le tre stime di un'auto gia' associata", () => {
  const nuove = caselleDaRecuperare(OV_VECCHIA, DISPOSITIVO);
  assert.equal(nuove["dm.ev_tensione_batteria"], "sensor.la_mia_auto_tensione_batteria");
  assert.equal(nuove["dm.ev_capacita_stimata"], "sensor.la_mia_auto_capacita_stimata");
  assert.equal(nuove["dm.ev_salute_batteria"], "sensor.la_mia_auto_salute_batteria");
  assert.equal(nuove["dm.ev_resistenza_batteria"], "sensor.la_mia_auto_resistenza_batteria");
});

test("non tocca una casella gia' scritta, nemmeno a mano", () => {
  const ov = {
    ...OV_VECCHIA,
    "dm.ev_tensione_batteria": "sensor.scelta_a_mano",
  };
  const nuove = caselleDaRecuperare(ov, DISPOSITIVO);
  assert.ok(!("dm.ev_tensione_batteria" in nuove), "la scelta a mano resta");
});

test("recupera solo le caselle della salute, non l'odometro o altro", () => {
  const nuove = caselleDaRecuperare(OV_VECCHIA, DISPOSITIVO);
  for (const ref of Object.keys(nuove))
    assert.ok(CASELLE_RECUPERABILI.includes(ref), `${ref} non e' una casella da recuperare`);
});

test("non pesca dall'auto del vicino: senza un'entita' gia' in mappa, niente", () => {
  /* Le entita' di un ALTRO dispositivo GdAAuto, di cui la mappa non ha niente. */
  const altroDispositivo = DISPOSITIVO.map((voce) => ({
    ...voce,
    entity_id: voce.entity_id.replace("la_mia_auto", "auto_del_vicino"),
  }));
  const nuove = caselleDaRecuperare(OV_VECCHIA, altroDispositivo);
  assert.deepEqual(nuove, {});
});

test("un'entita' spenta non si recupera", () => {
  const dispositivo = DISPOSITIVO.map((voce) =>
    voce.translation_key === "tensione_batteria" ? { ...voce, disabled: true } : voce,
  );
  const nuove = caselleDaRecuperare(OV_VECCHIA, dispositivo);
  assert.ok(!("dm.ev_tensione_batteria" in nuove), "la tensione spenta non entra");
});

test("senza niente in mappa non c'e' un'auto da riconoscere", () => {
  assert.deepEqual(caselleDaRecuperare({}, DISPOSITIVO), {});
});

test("entita' di un'altra integrazione non sono di GdAAuto", () => {
  const nonGdaauto = DISPOSITIVO.map((voce) => ({ ...voce, platform: "altra" }));
  assert.deepEqual(caselleDaRecuperare(OV_VECCHIA, nonGdaauto), {});
});

test("coi volt del pacco ma senza le stime l'elenco e' vecchio, e si rilegge", () => {
  assert.equal(mancanoDelleStime(DISPOSITIVO), false);
  assert.equal(mancanoDelleStime(DISPOSITIVO.slice(0, 2)), true);
  /* Un'auto che i volt non li manda le stime non le avra' mai: non si insiste. */
  assert.equal(mancanoDelleStime(DISPOSITIVO.slice(0, 1)), false);
  assert.equal(mancanoDelleStime(null), false);
});
