/* La tessera di una sezione spenta non sta in Home.
 *
 * Dal campo: «Batterie e Salute non le ho configurate, eppure in Home ci
 * sono». La voce nella barra spariva, la tessera restava. Conta solo il
 * `false` scritto in `cd_sections`; le tessere che una sezione non ce l'hanno
 * restano dove sono.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { tesseraDiSezioneAccesa } from "../src/sections/home-widgets-section.js";

test("batterie e salute spente: le loro tessere non passano", () => {
  const sezioni = { batterie: false, salute: false, security: true };
  assert.equal(tesseraDiSezioneAccesa({ key: "batterie" }, sezioni), false);
  assert.equal(tesseraDiSezioneAccesa({ key: "salute" }, sezioni), false);
  assert.equal(tesseraDiSezioneAccesa({ key: "telecamere" }, sezioni), true);
});

test("non scritto vuol dire acceso, come per la barra", () => {
  assert.equal(tesseraDiSezioneAccesa({ key: "batterie" }, {}), true);
  assert.equal(tesseraDiSezioneAccesa({ key: "varchi" }, { varchi: true }), true);
});

test("le tessere senza sezione restano: aggiornamenti, messaggio", () => {
  const tutteSpente = { home: false, batterie: false, salute: false };
  assert.equal(tesseraDiSezioneAccesa({ key: "aggiornamenti" }, tutteSpente), true);
  assert.equal(tesseraDiSezioneAccesa({ key: "messaggio" }, tutteSpente), true);
  assert.equal(tesseraDiSezioneAccesa({}, tutteSpente), true);
});

test("le telecamere seguono la Sicurezza, che è la loro sezione", () => {
  assert.equal(tesseraDiSezioneAccesa({ key: "telecamere" }, { security: false }), false);
});
