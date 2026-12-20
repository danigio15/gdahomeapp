import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { finestraDelClima, tastoDelClimaRapido } from "../src/core/clima-rapido.js";

/* «Metti anche se la finestra e' aperta; e se con la finestra aperta tocco,
 * deve diventare rosso, non grigio: ci pensa Versatile Thermostat a chiudere
 * la valvola». Con la finestra aperta VTherm mette il termostato su «off» ma
 * tiene in requested_state quello che gli si e' chiesto: il tasto segue la
 * richiesta, non lo spento della finestra. */

const vtherm = (state, { finestra = "on", chiesto = "heat", scavalcata = false } = {}) => ({
  state,
  attributes: {
    current_temperature: 19.5,
    temperature: 7,
    window_manager: { window_state: finestra, is_window_bypass: scavalcata },
    specific_states: { hvac_off_reason: finestra === "on" ? "hvac_off_window_detection" : null },
    requested_state: { hvac_mode: chiesto, target_temperature: 21 },
  },
});

test("VTherm con la finestra aperta e il caldo chiesto: tasto acceso, finestra aperta", () => {
  const tasto = tastoDelClimaRapido(vtherm("off"), { modo: "caldo" });
  assert.equal(tasto.finestra, true);
  assert.equal(tasto.acceso, true);
});

test("VTherm con la finestra aperta e lo spento chiesto: tasto spento", () => {
  const tasto = tastoDelClimaRapido(vtherm("off", { chiesto: "off" }), { modo: "caldo" });
  assert.equal(tasto.finestra, true);
  assert.equal(tasto.acceso, false);
});

test("con la finestra aperta i gradi impostati sono quelli chiesti, non quelli della finestra", () => {
  const tasto = tastoDelClimaRapido(vtherm("off"), { modo: "caldo" });
  assert.match(String(tasto.impostati), /21/);
});

test("finestra chiusa o scavalcata: il tasto torna quello di sempre", () => {
  const chiusa = tastoDelClimaRapido(vtherm("heat", { finestra: "off" }), { modo: "caldo" });
  assert.equal(chiusa.finestra, false);
  assert.equal(chiusa.acceso, true);
  const scavalcata = tastoDelClimaRapido(vtherm("heat", { scavalcata: true }), { modo: "caldo" });
  assert.equal(scavalcata.finestra, false);
});

test("le versioni vecchie di VTherm: window_state e saved_hvac_mode in cima", () => {
  const vecchio = {
    state: "off",
    attributes: { window_state: "on", hvac_off_reason: "window_detection", saved_hvac_mode: "heat" },
  };
  assert.deepEqual(finestraDelClima(vecchio.attributes), { aperta: true, voluto: "heat" });
  assert.equal(tastoDelClimaRapido(vecchio, { modo: "caldo" }).acceso, true);
});

test("un termostato qualunque, senza attributi della finestra, non cambia", () => {
  assert.deepEqual(finestraDelClima({ temperature: 20 }), { aperta: false, voluto: "" });
  assert.deepEqual(finestraDelClima(null), { aperta: false, voluto: "" });
  assert.equal(tastoDelClimaRapido({ state: "off", attributes: {} }, { modo: "caldo" }).acceso, false);
});

test("telefono e muro: la barra della valvola resta, con la finestra davanti", () => {
  const telefono = readFileSync(new URL("../src/sections/climate-thermal-section.js", import.meta.url), "utf8");
  const muro = readFileSync(new URL("../src/sections/plancia-a-muro-section.js", import.meta.url), "utf8");
  assert.match(telefono, /rigaDellaValvolaRapida\(unita, stato, finestra\)/);
  assert.match(telefono, /if \(!valvola\) return finestra \? rigaDellaFinestraRapida\(\) : "";/);
  assert.match(muro, /\$\{rigaDellaValvola\(valvola, finestra\)\}/);
  assert.match(muro, /if \(!valvola\) return finestra \? rigaDellaFinestra\(\) : "";/);
  /* Il tocco del Caldo decide acceso/spento come il tasto: rosso tocca e spegne. */
  const tocco = telefono.slice(telefono.indexOf("function toccoCaldoTermostato"));
  assert.match(tocco.slice(0, 1500), /tastoDelClimaRapido\(stato,/);
});

test("muro, vista a schede: con la finestra aperta conta quello che si e' chiesto", () => {
  const muro = readFileSync(new URL("../src/sections/plancia-a-muro-section.js", import.meta.url), "utf8");
  /* Acceso, modalita' e gradi dal requested_state; il tasto ⏻ decide con la stessa regola. */
  assert.match(muro, /return finestra\.aperta && finestra\.voluto \? finestra\.voluto : grezzo;/);
  assert.match(muro, /obiettiviDelClima\(attributiDelClima\(id\), statoDelClima\(id\)\)/);
  const card = muro.slice(muro.indexOf("function cardClima("), muro.indexOf("function cardClimaComeLaPlancia("));
  assert.match(card, /const s = statoDelClima\(id\);/);
  assert.match(card, /finestraPiccola\(\)/);
  const tocco = muro.slice(muro.indexOf('case "clima-acceso": {'));
  assert.match(tocco.slice(0, 400), /if \(climaAccesoAlMuro\(id\)\)/);
  /* E la regola, con la finestra aperta, guarda quello che si e' chiesto. */
  const regola = muro.slice(muro.indexOf("function climaAccesoAlMuro("));
  assert.match(regola.slice(0, 300), /const s = statoDelClima\(id\);\n  if \(finestraDi\(id\)\.aperta\)/);
});
