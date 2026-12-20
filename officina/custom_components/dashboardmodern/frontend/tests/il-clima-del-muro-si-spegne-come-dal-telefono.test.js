import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* «Ho attivato i termosifoni, poi li ho disattivati dallo smartphone, e sul
 * pannello risultavano ancora attivi.» Il muro legge acceso e spento con le
 * regole della plancia: l'antigelo di chi lo spento non ce l'ha
 * (`climateIsOff`) e i watt della presa (`accesoPerIlConsumo`). La prova dal
 * vivo e' in e2e/il-clima-del-muro-si-spegne-come-dal-telefono.spec.js. */

const muro = readFileSync(
  new URL("../src/sections/plancia-a-muro-section.js", import.meta.url),
  "utf8",
);

const corpo = (nome) => {
  const inizio = muro.indexOf(`function ${nome}(`);
  assert.ok(inizio >= 0, `${nome} c'e'`);
  return muro.slice(inizio, muro.indexOf("\n}\n", inizio));
};

test("il muro usa le regole della plancia per acceso e spento del clima", () => {
  assert.match(
    muro,
    /import \{ climateIsOff, climatePowerCall \} from "\.\.\/core\/climate-power\.js";/,
  );
  const regola = corpo("climaAccesoAlMuro");
  assert.match(regola, /accesoPerIlConsumo\(unita/);
  assert.match(regola, /climateIsOff\(stato\(id\)\)/);
  /* Il sensore dei watt va detto al ponte, o il suo cambio resta li'. */
  assert.match(regola, /segna\(clean\(unita\.consumo\)\)/);
});

test("le card del clima e del termostato non guardano piu' solo la modalita'", () => {
  for (const nome of ["cardClima", "cardTermostato"]) {
    const c = corpo(nome);
    assert.match(c, /climaAccesoAlMuro\(id\)/, nome);
    assert.doesNotMatch(c, /s !== "off" && s !== "unavailable"/, nome);
  }
});

test("chi non ha lo spento si spegne in antigelo, anche dal tasto rapido", () => {
  assert.match(corpo("comeSiSpegneIlClima"), /climatePowerCall\(st, false\)/);
  assert.match(corpo("toccaIlClimaRapido"), /comeSiSpegneIlClima\(id\)/);
});

/* Il popup «Clima rapido» del telefono e i tasti rapidi del muro hanno lo
 * stesso nucleo: un termostato in antigelo e' spento anche li'. */
test("clima rapido: il termostato senza spento, in antigelo, e' spento", async () => {
  const { tastoDelClimaRapido } = await import("../src/core/clima-rapido.js");
  const netatmo = (preset) => ({
    state: "heat",
    attributes: {
      hvac_modes: ["auto", "heat"],
      preset_modes: ["away", "frost_guard", "schedule"],
      preset_mode: preset,
      temperature: 21,
      current_temperature: 19.5,
    },
  });
  assert.equal(tastoDelClimaRapido(netatmo("schedule"), { modo: "caldo" }).acceso, true);
  assert.equal(tastoDelClimaRapido(netatmo("frost_guard"), { modo: "caldo" }).acceso, false);
  /* Chi lo spento ce l'ha resta com'era: «away» non e' spento. */
  const conSpento = netatmo("away");
  conSpento.attributes.hvac_modes = ["off", "heat"];
  assert.equal(tastoDelClimaRapido(conSpento, { modo: "caldo" }).acceso, true);
});
