/* «Proponimi un miglioramento grafico totale e che ovviamente sia adattato a
 * smartphone anche.»
 *
 * La proposta: la card del meteo prende il colore del cielo, lo stato dei
 * riquadri diventa una pastiglia del loro colore, sul telefono l'energia dice
 * i suoi numeri senza aprire niente e le finestre salgono dal basso come un
 * foglio. Qui il conto del cielo, che è puro, e i patti della pagina letti nel
 * sorgente. Nel browser li prova
 * `e2e/il-colpo-d-occhio-ha-i-flussi-della-plancia.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { cieloDelMeteo } from "../src/core/colpo-d-occhio.js";

const leggi = (percorso) => readFileSync(new URL(`../src/${percorso}`, import.meta.url), "utf8");
const SEZIONE = leggi("sections/colpo-d-occhio-section.js");

const CIELI = ["sole", "notte", "nuvole-sole", "nuvole", "nebbia", "pioggia", "temporale", "neve"];

test("ogni condizione di Home Assistant ha il suo cielo", () => {
  const attesi = {
    sunny: "sole",
    "clear-night": "notte",
    partlycloudy: "nuvole-sole",
    cloudy: "nuvole",
    windy: "nuvole-sole",
    "windy-variant": "nuvole",
    fog: "nebbia",
    rainy: "pioggia",
    pouring: "pioggia",
    hail: "pioggia",
    lightning: "temporale",
    "lightning-rainy": "temporale",
    snowy: "neve",
    "snowy-rainy": "neve",
    exceptional: "nuvole",
  };
  for (const [condizione, cielo] of Object.entries(attesi)) {
    assert.equal(cieloDelMeteo(condizione), cielo, condizione);
    assert.ok(CIELI.includes(cielo));
  }
});

test("quello che non si conosce è un cielo sereno, non una card senza colore", () => {
  for (const strano of ["", null, undefined, "unavailable", "unknown", "qualcosa-di-nuovo"]) {
    assert.equal(cieloDelMeteo(strano), "sole");
  }
  assert.equal(cieloDelMeteo("  SUNNY "), "sole");
});

test("dopo il tramonto il sereno e il poco nuvoloso sono notte; pioggia e neve restano", () => {
  assert.equal(cieloDelMeteo("sunny", "below_horizon"), "notte");
  assert.equal(cieloDelMeteo("partlycloudy", "below_horizon"), "notte");
  assert.equal(cieloDelMeteo("windy", "below_horizon"), "notte");
  assert.equal(cieloDelMeteo("rainy", "below_horizon"), "pioggia");
  assert.equal(cieloDelMeteo("snowy", "below_horizon"), "neve");
  assert.equal(cieloDelMeteo("cloudy", "below_horizon"), "nuvole");
  assert.equal(cieloDelMeteo("sunny", "above_horizon"), "sole");
  /* senza il sole di Home Assistant si crede alla condizione */
  assert.equal(cieloDelMeteo("sunny", undefined), "sole");
  assert.equal(cieloDelMeteo("sunny", "unavailable"), "sole");
});

test("la card del meteo porta il cielo, e ogni cielo ha i suoi colori", () => {
  assert.match(
    SEZIONE,
    /data-cielo="\$\{cieloDelMeteo\(m\.stato\.state, states\["sun\.sun"\]\?\.state\)\}"/,
  );
  for (const cielo of CIELI.filter((c) => c !== "sole")) {
    assert.match(
      SEZIONE,
      new RegExp(`\\.oc-meteo\\[data-cielo="${cielo}"\\]\\{--c1:#[0-9a-f]{6};--c2:#[0-9a-f]{6}`),
      cielo,
    );
  }
});

test("i numeri dell'energia stanno nel riquadro, ma si vedono solo sul telefono", () => {
  assert.match(SEZIONE, /function viviDellEnergia\(occhio, states\) \{/);
  assert.match(SEZIONE, /data-vivi="\$\{Boolean\(vivi\)\}"/);
  /* di serie nascosti: su tablet e pannello il riquadro resta un tasto */
  assert.match(SEZIONE, /\$\{P\} \.oc-riquadro-vivi\{display:none\}/);
  const telefono = SEZIONE.slice(SEZIONE.indexOf("@media(max-width:600px) and (min-height:560px)"));
  assert.match(telefono, /\.oc-riquadro\[data-vivi="true"\]\{grid-column:1\/-1/);
  assert.match(telefono, /\.oc-riquadro\[data-vivi="true"\] \.oc-riquadro-vivi\{display:grid/);
});

test("le finestre salgono dal basso solo su uno schermo stretto e alto", () => {
  /* Un pannello quadrato da quattro pollici è stretto ma non è un telefono:
   * lì la finestra resta al centro. Per questo la regola chiede anche
   * l'altezza. */
  const inizio = SEZIONE.indexOf("@media(max-width:600px) and (min-height:560px)");
  assert.ok(inizio > 0);
  const telefono = SEZIONE.slice(inizio);
  assert.match(telefono, /\.oc-velo\{align-items:flex-end;padding:0\}/);
  assert.match(telefono, /animation:oc-foglio/);
  assert.match(telefono, /env\(safe-area-inset-bottom/);
  assert.match(SEZIONE, /@keyframes oc-foglio\{from\{transform:translateY\(100%\)\}/);
  /* chi ha chiesto meno movimento non vede salire niente */
  assert.match(
    SEZIONE,
    /@media\(prefers-reduced-motion:reduce\)\{\s*\$\{P\} \.oc-finestra\{animation:none\}/,
  );
});

test("un numero lungo nel cerchio si scrive più piccolo, e oltre i mille senza decimo", () => {
  assert.match(SEZIONE, /function valoreMarkup\(scritta\) \{/);
  assert.match(SEZIONE, /\.length >= 5;/);
  assert.match(SEZIONE, /\$\{P\} \.oc-n-val\[data-lungo="true"\]\{font-size:1\.34em\}/);
  assert.match(
    SEZIONE,
    /\.oc-n\[data-nodo="casa"\] \.oc-n-val\[data-lungo="true"\]\{font-size:1\.5em\}/,
  );
  assert.match(SEZIONE, /numero\(v, Math\.abs\(v\) >= 1000 \? 0 : 1\)\} kWh/);
});
