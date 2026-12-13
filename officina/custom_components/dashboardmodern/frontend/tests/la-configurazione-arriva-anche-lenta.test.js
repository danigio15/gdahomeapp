/* «Ho riassociato il mio telefono, non vedo piu' nulla.»
 *
 * La configurazione di una casa vera, con le foto, sono alcuni megabyte; dal
 * telefono passano a qualche centinaio di kilobyte al secondo. La pagina la
 * aspettava otto secondi, poi chiudeva e la richiedeva da capo, per sempre:
 * un telefono appena abbinato restava vuoto. Adesso si aspetta a lungo, e la
 * revisione che si ha gia' si dice al ponte, che risponde «uguale» senza
 * rimandare i valori — ma solo se qui c'e' davvero, al carattere.
 */

import assert from "node:assert/strict";
import test from "node:test";

const modulo = () => import("../src/sections/config-persistence-section.js");

const CONFIGURATA = {
  dm_dashboard_state: JSON.stringify({ schema_version: 4, sections: { rooms: [{ id: "r1", name: "Studio" }] } }),
  cd_stanze: '[{"name":"Studio"}]',
};

test("la configurazione si aspetta ben piu' di otto secondi", async () => {
  const { ATTESA_DELLA_CONFIGURAZIONE } = await modulo();
  /* Quattro megabyte a cinquanta kilobyte al secondo. */
  assert.ok(ATTESA_DELLA_CONFIGURAZIONE >= 80_000);
});

test("l'impronta cambia con ogni carattere, e non con le chiavi che non sono configurazione", async () => {
  const { improntaDeiValori } = await modulo();
  const una = improntaDeiValori(CONFIGURATA);
  assert.equal(improntaDeiValori({ ...CONFIGURATA }), una);
  assert.notEqual(improntaDeiValori({ ...CONFIGURATA, cd_stanze: '[{"name":"Studia"}]' }), una);
  assert.notEqual(improntaDeiValori({ dm_dashboard_state: CONFIGURATA.dm_dashboard_state }), una);
  assert.equal(improntaDeiValori({ ...CONFIGURATA, una_chiave_qualunque: "x" }), una);
});

test("si dice «ce l'ho» solo con la stessa impronta, niente in sospeso e una revisione", async () => {
  const { improntaDeiValori, revisioneGiaInMano } = await modulo();
  const impronta = improntaDeiValori(CONFIGURATA);
  const base = { local: CONFIGURATA, impronta, pendingAt: 0, syncedRevision: 14 };
  assert.equal(revisioneGiaInMano(base), 14);
  /* Un telefono appena abbinato: niente revisione, niente impronta. */
  assert.equal(revisioneGiaInMano({ ...base, syncedRevision: 0 }), 0);
  assert.equal(revisioneGiaInMano({ ...base, impronta: "" }), 0);
  /* Una modifica non ancora salvata. */
  assert.equal(revisioneGiaInMano({ ...base, pendingAt: Date.now() }), 0);
  /* Una chiave cambiata da quando la si e' letta. */
  assert.equal(
    revisioneGiaInMano({ ...base, local: { ...CONFIGURATA, cd_stanze: '[{"name":"Altro"}]' } }),
    0,
  );
  /* Una plancia vuota non ha niente da tenersi. */
  assert.equal(revisioneGiaInMano({ ...base, local: {}, impronta: improntaDeiValori({}) }), 0);
});
