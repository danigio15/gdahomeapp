/* Una zona che si muove a centrale disinserita non e' un allarme.
 *
 * «Se non e' inserito l'antifurto non scrivere in allarme, che non e'
 * coerente: se c'e' movimento davanti a un sensore cambia nome. Inoltre nel
 * Config mostra tutti i rivelatori trovati e dai la possibilita' di cambiare
 * nome, e lo stesso nome cambiato poi lo inserisci nella sezione.»
 *
 * Con la centrale inserita una zona attiva resta «In allarme», in rosso. Con
 * la centrale disinserita e' «Movimento», in azzurro, e non entra nel numero
 * delle cose da guardare. I nomi scelti nel Config si leggono nelle tessere.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  CHIAVE_NOMI_RIVELATORI,
  conIlNome,
  conINomiScelti,
  nomiDeiRivelatori,
} from "../src/core/i-nomi-dei-rivelatori.js";
import { CONFIG_KEYS } from "../src/core/chiavi-di-configurazione.js";
import { riquadroDelleZone } from "../src/sections/security-showcase-section.js";

const PAROLE = {
  zoneTitolo: "Zone e ingressi",
  zone: "Zone",
  ingressi: "Ingressi",
  zoneSommario: (attive, libere, mute, movimento = 0) =>
    `a${attive} l${libere} m${mute} mo${movimento}`,
  ingressiSommario: () => "",
};

const ZONE = [
  { entity: "binary_sensor.ir_soggiorno", name: "IR soggiorno", stato: "attivo", glifo: "motion" },
  { entity: "binary_sensor.ir_corridoio", name: "IR corridoio", stato: "libero", glifo: "motion" },
  {
    entity: "binary_sensor.porta_ingresso",
    name: "Porta ingresso",
    stato: "attivo",
    glifo: "door",
  },
];
const INGRESSI = [
  {
    entity: "binary_sensor.finestra_cucina",
    name: "Finestra cucina",
    stato: "chiuso",
    glifo: "window",
  },
];

const statoDi = (markup, entity) =>
  new RegExp(
    `class="dm-sec-zona" data-stato="([a-z]+)"[^>]*title="${entity.replace(".", "\\.")}`,
  ).exec(markup)?.[1];

test("centrale inserita: la zona attiva e' in allarme, come prima", () => {
  const markup = riquadroDelleZone(ZONE, INGRESSI, PAROLE, { inserita: true });
  assert.equal(statoDi(markup, "binary_sensor.ir_soggiorno"), "allarme");
  assert.match(markup, /In allarme/);
  assert.match(markup, /class="dm-sec-zone-head" data-stato="allarme"/);
  assert.match(markup, /2 da guardare/);
  assert.match(markup, /a2 l1 m0 mo0/);
});

test("centrale disinserita: movimento, non allarme, e niente rosso", () => {
  const markup = riquadroDelleZone(ZONE, INGRESSI, PAROLE, { inserita: false });
  assert.equal(statoDi(markup, "binary_sensor.ir_soggiorno"), "movimento");
  assert.equal(statoDi(markup, "binary_sensor.porta_ingresso"), "movimento");
  assert.doesNotMatch(markup, /In allarme/);
  assert.doesNotMatch(markup, /da guardare/);
  assert.doesNotMatch(markup, /dm-sec-zona-led/);
  assert.match(markup, /<strong>Movimento<\/strong>/);
  /* Una zona che e' una porta non «si muove»: e' aperta. */
  assert.match(markup, /<strong>Aperta<\/strong>/);
  assert.match(markup, /class="dm-sec-zone-head" data-stato="movimento"/);
  assert.match(markup, /2 in movimento/);
  assert.match(markup, /a0 l1 m0 mo2/);
});

test("centrale disinserita con una finestra aperta: quella resta da guardare", () => {
  const aperta = [{ ...INGRESSI[0], stato: "aperto" }];
  const markup = riquadroDelleZone(ZONE, aperta, PAROLE, { inserita: false });
  assert.match(markup, /1 da guardare/);
  assert.equal(statoDi(markup, "binary_sensor.finestra_cucina"), "allarme");
  assert.equal(statoDi(markup, "binary_sensor.ir_soggiorno"), "movimento");
});

test("chi non dice com'e' la centrale resta alle parole di prima", () => {
  const markup = riquadroDelleZone(ZONE, INGRESSI, PAROLE);
  assert.equal(statoDi(markup, "binary_sensor.ir_soggiorno"), "allarme");
});

test("la sezione legge se la centrale sorveglia, col tempo d'uscita che non conta", () => {
  const sorgente = readFileSync(
    new URL("../src/sections/security-showcase-section.js", import.meta.url),
    "utf8",
  );
  const insieme =
    /const STATI_CHE_SORVEGLIANO = new Set\(\[([\s\S]*?)\]\)/.exec(sorgente)?.[1] || "";
  for (const stato of ["armed_away", "armed_home", "armed_night", "pending", "triggered"])
    assert.ok(insieme.includes(`"${stato}"`), stato);
  assert.ok(!insieme.includes('"arming"'));
  assert.ok(!insieme.includes('"disarmed"'));
});

test("i nomi scelti: si scrivono, si tolgono col vuoto, si leggono nelle righe", () => {
  let nomi = conIlNome({}, "binary_sensor.ir_soggiorno", "  Soggiorno grande  ");
  nomi = conIlNome(nomi, "binary_sensor.ir_corridoio", "Corridoio");
  nomi = conIlNome(nomi, "binary_sensor.ir_corridoio", "");
  nomi = conIlNome(nomi, "non-una-entita", "x");
  assert.deepEqual(nomi, { "binary_sensor.ir_soggiorno": "Soggiorno grande" });
  assert.deepEqual(nomiDeiRivelatori({ "a.b": "", "c.d": "Ok", e: "No" }), { "c.d": "Ok" });
  const righe = conINomiScelti(ZONE, nomi);
  assert.equal(righe[0].name, "Soggiorno grande");
  assert.equal(righe[1].name, "IR corridoio");
  assert.equal(ZONE[0].name, "IR soggiorno", "l'originale non si tocca");
  const markup = riquadroDelleZone(righe, INGRESSI, PAROLE, { inserita: false });
  assert.match(markup, /<b>Soggiorno grande<\/b>/);
});

test("i nomi viaggiano fra i dispositivi e la sezione li legge", () => {
  assert.equal(CHIAVE_NOMI_RIVELATORI, "cd_nomi_rivelatori");
  assert.ok(CONFIG_KEYS.includes(CHIAVE_NOMI_RIVELATORI));
  const sezione = readFileSync(
    new URL("../src/sections/security-showcase-section.js", import.meta.url),
    "utf8",
  );
  assert.match(sezione, /conINomiScelti\(accorciate\(zoneDiHA\)/);
  assert.match(sezione, /conINomiScelti\(accorciate\(ingressiDiHA\)/);
  const config = readFileSync(
    new URL("../src/sections/centrali-allarme-editor-section.js", import.meta.url),
    "utf8",
  );
  assert.match(config, /data-nome-rivelatore=/);
  assert.match(config, /salvaINomi\(riga\);/);
});
