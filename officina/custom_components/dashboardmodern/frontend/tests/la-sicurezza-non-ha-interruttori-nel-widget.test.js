/* «Verifica che le cose legate alla sezione Sicurezza le vedo anche in Home.»
 *
 * Accanto alla centrale, all'interruttore dello scattato e ai tasti su misura
 * c'era l'interruttore «Nel widget», e spegnerlo non cambiava niente: la
 * tessera della Sicurezza legge l'antifurto com'e' scritto nella sua scheda e
 * l'elenco delle escluse non lo guarda. Un comando che non comanda si toglie.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import {
  TESSERE_PER_BLOCCO,
  TESSERE_SENZA_SCELTA,
  tesseraDelBlocco,
  tesseraSenzaScelta,
} from "../src/core/fuori-dai-widget.js";

const leggi = (percorso) => readFileSync(new URL(percorso, import.meta.url), "utf8");

test("la Sicurezza e' una tessera dove le entita' non si scelgono una a una", () => {
  assert.deepEqual([...TESSERE_SENZA_SCELTA], ["sicurezza"]);
  assert.equal(tesseraSenzaScelta("sicurezza"), true);
  /* Il blocco della Sicurezza nella configurazione porta li'. */
  assert.equal(TESSERE_PER_BLOCCO[4], "sicurezza");
  assert.equal(tesseraSenzaScelta(tesseraDelBlocco(4)), true);
  /* Le altre restano com'erano: li' l'interruttore toglie davvero. */
  for (const tessera of ["porte", "luci", "telecamere", "clima", "varchi", "", "custom-0"])
    assert.equal(tesseraSenzaScelta(tessera), false, tessera);
});

test("la tessera in Home non guarda le escluse: l'interruttore non comandava niente", () => {
  const home = leggi("../src/sections/home-widgets-section.js");
  const modello = home.slice(
    home.indexOf("function securityModel(states)"),
    home.indexOf("function didascaliaDelloScattato"),
  );
  assert.ok(modello.length > 500);
  assert.doesNotMatch(modello, /widgetExcludedEntities/);
  /* Se un giorno la tessera le guardasse, l'interruttore torna: e questa
   * prova lo ricorda a chi lo fa. */
  assert.doesNotMatch(home, /widgetExcludedEntities\("sicurezza"\)/);
});

test("l'interruttore non si mette ne' sulle caselle ne' sulle righe di quella tessera", () => {
  const sorgente = leggi("../src/sections/widget-entity-choice-section.js");
  const volte = sorgente.match(/if \(tesseraSenzaScelta\(tessera\)\) \{/g) || [];
  assert.equal(volte.length, 2, "una volta per le caselle, una per le righe");
  /* E quello che c'era gia' si toglie: una scheda ridisegnata non lo tiene. */
  assert.match(
    sorgente,
    /if \(tesseraSenzaScelta\(tessera\)\) \{\s+slot\.querySelector\(`:scope \[\$\{CHOICE_ATTRIBUTE\}\]`\)\?\.remove\(\);/,
  );
  assert.match(
    sorgente,
    /if \(tesseraSenzaScelta\(tessera\)\) \{\s+row\.querySelector\(`\[\$\{CHOICE_ATTRIBUTE\}\]`\)\?\.remove\(\);/,
  );
});
