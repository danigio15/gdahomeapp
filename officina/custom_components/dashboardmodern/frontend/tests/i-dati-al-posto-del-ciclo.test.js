/* «Questo cliente ha la Neff e depuratore Grohe. Li ho messi dentro ma
 *  nell'integrazione non ci sono i consumi e rimane sempre a 0. Su Grohe ci
 *  sono altri dati che potrebbero stare lì, tipo la rimanenza del filtro, i
 *  litri consumati…»
 * «Il forno legge la temperatura, sulla cappa solo l'avvio e la durata.»
 *
 * Tre cose da difendere: chi non sceglie niente non cambia niente; chi sceglie
 * vede al massimo quattro dati, nell'ordine scelto; e un apparecchio che il
 * consumo non lo puo' sapere non ha due caselle vuote per sempre.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import {
  CAMPO_DATI_DEL_CICLO,
  datiDelCiclo,
  elencoDatiDelCiclo,
  valoreDelDato,
} from "../src/core/i-dati-al-posto-del-ciclo.js";
import { applianceCardModel } from "../src/core/appliance-card-view-model.js";
import { entitaDellApparecchio } from "../src/core/le-entita-dellapparecchio.js";

const SORGENTE_EDITOR = readFileSync(
  new URL("../src/sections/appliance-editor-section.js", import.meta.url),
  "utf8",
);

const depuratore = {
  id: "depuratore",
  name: "Depuratore",
  entity: "switch.depuratore",
  control_entity: "switch.depuratore",
};

const stati = {
  "switch.depuratore": { state: "off", attributes: { friendly_name: "Depuratore" } },
  "sensor.depuratore_filtro_rimanente": {
    state: "63",
    attributes: { friendly_name: "Depuratore Filtro rimanente", unit_of_measurement: "%" },
  },
  "sensor.depuratore_litri_erogati": {
    state: "1234.56",
    attributes: { friendly_name: "Depuratore Litri erogati", unit_of_measurement: "L" },
  },
  "binary_sensor.depuratore_co2_bassa": {
    state: "on",
    attributes: { friendly_name: "Depuratore CO2 bassa" },
  },
  "sensor.depuratore_ultimo_cambio": {
    state: "unavailable",
    attributes: { friendly_name: "Depuratore Ultimo cambio" },
  },
};

test("l'elenco tiene solo entità, senza ripetizioni, e al massimo quattro", () => {
  assert.deepEqual(elencoDatiDelCiclo(""), []);
  assert.deepEqual(elencoDatiDelCiclo("sensor.a, sensor.a,,niente"), ["sensor.a"]);
  assert.deepEqual(
    elencoDatiDelCiclo(["sensor.a", "sensor.b", "sensor.c", "sensor.d", "sensor.e"]),
    ["sensor.a", "sensor.b", "sensor.c", "sensor.d"],
  );
});

test("il valore si scrive come si legge", () => {
  assert.equal(valoreDelDato(stati["sensor.depuratore_filtro_rimanente"]), "63%");
  assert.equal(valoreDelDato(stati["sensor.depuratore_litri_erogati"]), "1235 L");
  assert.equal(valoreDelDato(stati["binary_sensor.depuratore_co2_bassa"]), "Sì");
  assert.equal(valoreDelDato(stati["sensor.depuratore_ultimo_cambio"]), "—");
  assert.equal(valoreDelDato(undefined), "—");
  assert.equal(valoreDelDato({ state: "eco_mode" }), "Eco mode");
  assert.equal(
    valoreDelDato({ state: "2026-11-27T22:08:00+00:00" }, { quando: () => "27/11 23:08" }),
    "27/11 23:08",
  );
});

test("i dati scelti escono nell'ordine scelto, col nome senza l'apparecchio davanti", () => {
  const scelto = {
    ...depuratore,
    [CAMPO_DATI_DEL_CICLO]: [
      "sensor.depuratore_litri_erogati",
      "sensor.depuratore_filtro_rimanente",
    ],
  };
  assert.deepEqual(datiDelCiclo(scelto, stati), [
    { entity: "sensor.depuratore_litri_erogati", label: "Litri erogati", value: "1235 L" },
    { entity: "sensor.depuratore_filtro_rimanente", label: "Filtro rimanente", value: "63%" },
  ]);
});

test("chi non sceglie niente ha l'ultimo ciclo di sempre", () => {
  const modello = applianceCardModel(depuratore, stati, { now: Date.now() });
  assert.deepEqual(modello.dati, []);
});

test("senza niente che sappia il consumo, la card non promette consumo e costo", () => {
  const senza = applianceCardModel(depuratore, stati, { now: Date.now() });
  assert.equal(senza.cycleEnergy, false);
  const conPotenza = applianceCardModel(
    { ...depuratore, power_entity: "sensor.depuratore_potenza" },
    {
      ...stati,
      "sensor.depuratore_potenza": { state: "0", attributes: { unit_of_measurement: "W" } },
    },
    { now: Date.now() },
  );
  assert.equal(conPotenza.cycleEnergy, true);
});

test("la card si ridisegna quando cambia un dato scelto", () => {
  const voci = entitaDellApparecchio({
    ...depuratore,
    [CAMPO_DATI_DEL_CICLO]: ["sensor.depuratore_filtro_rimanente"],
  });
  assert.ok(voci.includes("sensor.depuratore_filtro_rimanente"));
});

test("la scheda salva la scelta e la toglie quando è vuota", () => {
  assert.match(SORGENTE_EDITOR, /next\[CAMPO_DATI_DEL_CICLO\] = datiDelCiclo/);
  assert.match(SORGENTE_EDITOR, /delete next\[CAMPO_DATI_DEL_CICLO\]/);
  assert.match(SORGENTE_EDITOR, /\$\{datiDelCicloMarkup\(device\)\}/);
});

test("senza sensore di potenza la card non scrive «0 W» per sempre", async () => {
  const { buildCardMarkup } = await import(
    `../src/sections/appliance-showcase-section.js?dati=${Date.now()}`
  );
  const senza = buildCardMarkup(applianceCardModel(depuratore, stati, { now: Date.now() }));
  assert.doesNotMatch(senza, /dm-ap-meter/);
  assert.equal((senza.match(/dm-ap-cycle-cell/g) || []).length, 2);
  const scelto = buildCardMarkup(
    applianceCardModel(
      { ...depuratore, [CAMPO_DATI_DEL_CICLO]: ["sensor.depuratore_filtro_rimanente"] },
      stati,
      { now: Date.now() },
    ),
  );
  assert.match(scelto, /dm-ap-dati/);
  assert.match(scelto, /Filtro rimanente/);
});
