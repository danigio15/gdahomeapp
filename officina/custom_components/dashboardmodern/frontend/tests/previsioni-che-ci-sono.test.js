/* Si chiedono a un meteo solo le previsioni che da': un «hourly» a chi ha
 * solo i giorni e' un errore nel registro di Home Assistant ogni mezz'ora
 * (visto con la 2026.12.2 e la demo «South»). */
import assert from "node:assert/strict";
import test from "node:test";

import { ilMeteoLeDa } from "../src/core/previsioni-che-ci-sono.js";

const meteo = (supported_features) => ({ state: "sunny", attributes: { supported_features } });

test("solo i giorni: le ore non si chiedono", () => {
  assert.equal(ilMeteoLeDa(meteo(1), "daily"), true);
  assert.equal(ilMeteoLeDa(meteo(1), "hourly"), false);
  assert.equal(ilMeteoLeDa(meteo(1), "twice_daily"), false);
});

test("giorni, ore e mattina e sera: si chiede tutto", () => {
  assert.equal(ilMeteoLeDa(meteo(7), "daily"), true);
  assert.equal(ilMeteoLeDa(meteo(7), "hourly"), true);
  assert.equal(ilMeteoLeDa(meteo(7), "twice_daily"), true);
});

test("solo le ore: i giorni non si chiedono", () => {
  assert.equal(ilMeteoLeDa(meteo(2), "hourly"), true);
  assert.equal(ilMeteoLeDa(meteo(2), "daily"), false);
});

test("nel dubbio si chiede: niente stato, niente funzioni, valori strani", () => {
  assert.equal(ilMeteoLeDa(undefined, "hourly"), true);
  assert.equal(ilMeteoLeDa({ attributes: {} }, "hourly"), true);
  assert.equal(ilMeteoLeDa(meteo("boh"), "hourly"), true);
  assert.equal(ilMeteoLeDa(meteo(-1), "hourly"), true);
  assert.equal(ilMeteoLeDa(meteo("3"), "hourly"), true);
  assert.equal(ilMeteoLeDa(meteo(1), "un tipo che non c'e'"), true);
});

test("un meteo che non da' previsioni non si interroga", () => {
  assert.equal(ilMeteoLeDa(meteo(0), "daily"), false);
  assert.equal(ilMeteoLeDa(meteo(0), "hourly"), false);
});
