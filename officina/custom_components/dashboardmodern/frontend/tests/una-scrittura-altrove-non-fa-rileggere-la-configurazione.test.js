/* Una scrittura fatta in un'altra scheda fa rileggere la configurazione solo
 * se e' la configurazione di questa plancia.
 *
 * «Controlla da dove arrivano quelle riconnessioni continue.» Il browser
 * avvisa ogni documento quando un altro, sullo stesso indirizzo, scrive nella
 * memoria locale. La plancia a ogni avviso rileggeva la configurazione
 * condivisa su una presa nuova — e dentro Home Assistant ogni presa era un
 * filo nuovo verso la casa. Con due plance aperte, ognuna faceva rileggere
 * l'altra a ogni sua scrittura, qualunque fosse.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const modulo = () => import("../src/sections/config-persistence-section.js");

test("ci riguarda una chiave che viaggia, o il nostro registro, nel nostro spazio", async () => {
  const { CONFIG_KEYS, scritturaCheCiRiguarda } = await modulo();
  assert.ok(CONFIG_KEYS.includes("cd_cameras"));
  assert.equal(scritturaCheCiRiguarda("cd_cucina_cd_cameras", "cucina"), true);
  assert.equal(scritturaCheCiRiguarda("cd_cucina_dm_dashboard_state", "cucina"), true);
  assert.equal(scritturaCheCiRiguarda("cd_cucina_dm_persistence_meta", "cucina"), true);
});

test("non ci riguarda quello che non e' configurazione, anche se e' nostro", async () => {
  const { scritturaCheCiRiguarda } = await modulo();
  /* Il ricordo della strada di una telecamera, i numeri dei cerchi
   * dell'energia, il tema: si scrivono spesso e non viaggiano. */
  for (const chiave of ["cd_cam_strade", "dm_flusso_ultimi_numeri", "cd_theme", "dm_muro_ricordo"])
    assert.equal(scritturaCheCiRiguarda(`cd_cucina_${chiave}`, "cucina"), false, chiave);
});

test("non ci riguarda la configurazione di un'altra plancia, ne' la memoria di qualcun altro", async () => {
  const { scritturaCheCiRiguarda } = await modulo();
  assert.equal(scritturaCheCiRiguarda("cd_telecamere_cd_cameras", "cucina"), false);
  /* Un'istanza il cui nome comincia come il nostro non e' la nostra. */
  assert.equal(scritturaCheCiRiguarda("cd_cucina_2_cd_cameras", "cucina"), false);
  assert.equal(scritturaCheCiRiguarda("cd_cameras", "cucina"), false);
  /* Home Assistant, sullo stesso indirizzo, scrive le sue. */
  assert.equal(scritturaCheCiRiguarda("hassTokens", "cucina"), false);
  assert.equal(scritturaCheCiRiguarda("selectedTheme", "cucina"), false);
});

test("senza uno spazio suo le chiavi sono quelle nude", async () => {
  const { scritturaCheCiRiguarda } = await modulo();
  assert.equal(scritturaCheCiRiguarda("cd_cameras", ""), true);
  assert.equal(scritturaCheCiRiguarda("cd_cam_strade", ""), false);
  assert.equal(scritturaCheCiRiguarda("hassTokens", ""), false);
});

test("la memoria svuotata tutta insieme fa rileggere, come prima", async () => {
  const { scritturaCheCiRiguarda } = await modulo();
  assert.equal(scritturaCheCiRiguarda(null, "cucina"), true);
  assert.equal(scritturaCheCiRiguarda(undefined, "cucina"), true);
});

test("l'avviso del browser passa dal filtro prima di far rileggere", async () => {
  const sorgente = await readFile(
    new URL("../src/sections/config-persistence-section.js", import.meta.url),
    "utf8",
  );
  const ascolto = sorgente.slice(sorgente.indexOf('addEventListener?.("storage"'));
  assert.match(
    ascolto.slice(0, 200),
    /scritturaCheCiRiguarda\(evento\?\.key\)\)\s*scheduleRemoteRefresh/,
  );
  /* Lo spazio e' quello che il primo pezzo della pagina si e' dato. */
  const spazi = await readFile(
    new URL("../../../../../ponte/plancia/legacy/storage-namespace.js", import.meta.url),
    "utf8",
  );
  assert.match(spazi, /var PREFIX = "cd_" \+ INSTANCE \+ "_";/);
  assert.match(spazi, /__DASHBOARDMODERN_STORAGE_NS__ = INSTANCE/);
});
