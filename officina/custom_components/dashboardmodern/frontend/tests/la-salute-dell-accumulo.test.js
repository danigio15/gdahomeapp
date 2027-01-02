/* «Metti anche nella batteria del fotovoltaico la salute e la capacità reale.»
 *
 * La salute è quella del BMS se la pubblica; altrimenti si misura: i
 * kilowattora usciti in una scarica, divisi per di quanto è scesa la carica.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  campiAccanto,
  capacitaMisurata,
  domandaDellaMisura,
  saluteDelPacco,
  scariche,
} from "../src/core/salute-dell-accumulo.js";
import { letturaDelPacco } from "../src/core/l-accumulo-di-casa.js";

const H = 3600000;
const T0 = Date.UTC(2026, 9, 1);
const stato = (valore, unita = "") => ({
  state: String(valore),
  attributes: { unit_of_measurement: unita },
});

/* Una batteria da 10 kWh veri: si scarica a 1 kW dal 90 al 20% e si ricarica
 * a 2 kW, minuto per minuto. Le medie sono quelle del Recorder, ora per ora. */
function casaFinta({ giorni = 6, inverso = false, senzaSegno = false } = {}) {
  const serie = { soc: [], power: [], current: [], voltage: [] };
  let carica = 90;
  let kw = -1;
  for (let i = 0; i < giorni * 24; i += 1) {
    let soc = 0;
    let watt = 0;
    for (let m = 0; m < 60; m += 1) {
      soc += carica / 60;
      watt += (kw * 1000) / 60;
      carica += (kw / 60) * 10;
      if (carica <= 20) kw = 2;
      if (carica >= 90) kw = -1;
    }
    const start = T0 + i * H;
    const segno = inverso ? -1 : 1;
    serie.soc.push({ start, mean: soc });
    serie.power.push({ start, mean: senzaSegno ? Math.abs(watt) : watt * segno });
    serie.current.push({ start, mean: (watt / 50) * segno });
    serie.voltage.push({ start, mean: 50 });
  }
  return Object.fromEntries(Object.entries(serie).map(([k, v]) => [`sensor.b_${k}`, v]));
}
const RIGA = {
  entity: "sensor.b_soc",
  potenza: "sensor.b_power",
  corrente: "sensor.b_current",
  tensione: "sensor.b_voltage",
};
const circa = (valore, atteso, scarto) =>
  assert.ok(Math.abs(valore - atteso) <= scarto, `${valore} non è circa ${atteso}`);

test("la capacità reale esce dalle scariche, in kWh e in Ah", () => {
  const m = capacitaMisurata(RIGA, casaFinta());
  assert.ok(m.scariche >= 4);
  circa(m.kwh, 10, 0.2);
  circa(m.ah, 200, 4);
});

test("la corrente scritta al contrario, e la potenza senza segno, danno lo stesso numero", () => {
  circa(capacitaMisurata({ ...RIGA, segno: "inverso" }, casaFinta({ inverso: true })).kwh, 10, 0.2);
  circa(capacitaMisurata(RIGA, casaFinta({ senzaSegno: true })).kwh, 10, 0.2);
  /* E con la sola potenza, anche senza segno: decide la carica che scende. */
  const sola = { entity: RIGA.entity, potenza: RIGA.potenza };
  const m = capacitaMisurata(sola, casaFinta({ senzaSegno: true }));
  circa(m.kwh, 10, 0.2);
  assert.equal(m.ah, null);
});

test("una scarica corta, o spezzata da un buco, non è una misura", () => {
  const punto = (ora, soc, watt = -1000) => ({ quando: T0 + ora * H, soc, watt, ampere: null });
  assert.deepEqual(scariche([punto(0, 50), punto(1, 40), punto(2, 30)]), []);
  assert.deepEqual(scariche([punto(0, 90), punto(1, 80), punto(9, 30), punto(10, 20)]), []);
  /* Due punti di risalita stanno dentro la scarica. */
  const una = scariche([
    punto(0, 90),
    punto(1, 75),
    punto(2, 76.5, 200),
    punto(3, 50),
    punto(4, 40),
  ]);
  assert.equal(una.length, 1);
  /* La prima e l'ultima ora, dove la batteria ha cambiato verso, non contano. */
  assert.equal(una[0].punti, 25);
  assert.equal(capacitaMisurata(RIGA, {}), null);
});

test("la domanda chiede solo quello che serve, e niente se manca la potenza", () => {
  const d = domandaDellaMisura([RIGA], T0);
  assert.equal(d.type, "recorder/statistics_during_period");
  assert.equal(d.period, "hour");
  assert.equal(d.statistic_ids.length, 4);
  assert.equal(domandaDellaMisura([{ entity: "sensor.b_soc" }], T0), null);
  assert.equal(
    domandaDellaMisura([{ entity: "sensor.b_soc", corrente: "sensor.b_current" }], T0),
    null,
  );
});

test("salute e capacità pubblicate dal BMS si trovano da sole, senza toccare quelle scritte", () => {
  const states = {
    "sensor.jk_bms_state_of_charge": stato(20, "%"),
    "sensor.jk_bms_state_of_health": stato(97, "%"),
    "sensor.jk_bms_total_battery_capacity_setting": stato(280, "Ah"),
    "sensor.altro_state_of_health": stato(50, "%"),
  };
  const riga = { entity: "sensor.jk_bms_state_of_charge" };
  assert.deepEqual(campiAccanto(riga, states), {
    soh: "sensor.jk_bms_state_of_health",
    capacita: "sensor.jk_bms_total_battery_capacity_setting",
  });
  assert.equal(campiAccanto({ ...riga, capacita: "300" }, states).capacita, undefined);
});

test("il giudizio: prima il BMS, poi la misura, e dice cosa manca", () => {
  const states = {
    "sensor.b_soc": stato(20, "%"),
    "sensor.b_soh": stato(95, "%"),
    "sensor.b_voltage": stato(50, "V"),
  };
  const conBms = letturaDelPacco(
    { entity: "sensor.b_soc", soh: "sensor.b_soh", capacita: "10", unita: "kWh" },
    states,
  );
  const a = saluteDelPacco(conBms, { kwh: 8, ah: null, scariche: 3 });
  assert.equal(a.salute, 95);
  assert.equal(a.kwh, 9.5);
  assert.equal(a.capacitaDa, "bms");

  const senzaBms = letturaDelPacco(
    { entity: "sensor.b_soc", tensione: "sensor.b_voltage", capacita: "200", unita: "Ah" },
    states,
  );
  const b = saluteDelPacco(senzaBms, { kwh: 9.2, ah: 184, scariche: 3 });
  assert.equal(Math.round(b.salute), 92);
  assert.equal(b.saluteDa, "misura");
  assert.equal(saluteDelPacco(senzaBms, null).manca, "scariche");

  const senzaTarga = letturaDelPacco({ entity: "sensor.b_soc" }, states);
  const c = saluteDelPacco(senzaTarga, { kwh: 9.2, ah: 184, scariche: 3 });
  assert.equal(c.salute, null);
  assert.equal(c.manca, "targa");
  assert.equal(c.kwh, 9.2);
  /* «15» Ah invece di 15 kWh: non è una batteria al 100%, è una targa storta. */
  const storta = saluteDelPacco(senzaBms, { kwh: 50, ah: 1000, scariche: 9 });
  assert.equal(storta.salute, null);
  assert.equal(storta.manca, "non-torna");
  assert.equal(saluteDelPacco(senzaBms, { kwh: 1, ah: 20, scariche: 9 }).manca, "non-torna");
  /* Una misura un poco sopra la targa non fa una batteria al 103%. */
  assert.equal(saluteDelPacco(senzaBms, { kwh: 10.3, ah: 206, scariche: 1 }).salute, 100);
});
