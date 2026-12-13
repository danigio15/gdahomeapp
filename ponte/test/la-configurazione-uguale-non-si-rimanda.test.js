/* «Ho riassociato il mio telefono, non vedo piu' nulla.»
 *
 * La configurazione di una casa vera, con le foto, sono alcuni megabyte, e la
 * pagina la rileggeva tutta a ogni ritorno in primo piano. Adesso la pagina
 * dice la revisione che ha gia' (`se_diversa_da`): se e' ancora quella, il
 * ponte risponde «uguale» senza i valori; se no, risponde con tutto, come
 * prima. Chi non lo dice riceve tutto, sempre.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Plance } from "../src/plance.js";
import { Configurazione } from "../src/configurazione.js";
import { Commissioni } from "../src/commissioni.js";

const ZITTO = { info() {}, attenzione() {}, errore() {} };
const UNO = "a".repeat(32);

test("la configurazione gia' in mano non si rimanda: si dice «uguale»", async () => {
  const cartella = mkdtempSync(join(tmpdir(), "uguale-"));
  try {
    const plance = new Plance({ cartella, registro: ZITTO });
    const configurazione = new Configurazione({ cartella });
    configurazione.scrivi("primary", { cd_stanze: '[{"name":"Studio"}]' });
    const con = new Commissioni({ registro: ZITTO, plance, configurazione });
    const chiedi = (detto) =>
      con.rispondi(
        { id: 1, type: "dashboardmodern/config/get", ...detto },
        { chiChiede: UNO, amministra: false },
      );

    const tutta = await chiedi({});
    assert.equal(tutta.success, true);
    const revisione = tutta.result.snapshot.revision;
    assert.ok(revisione > 0);
    assert.equal(tutta.result.snapshot.values.cd_stanze, '[{"name":"Studio"}]');
    assert.equal(tutta.result.unchanged, undefined);

    /* La stessa revisione: niente valori, e lo dice. */
    const uguale = await chiedi({ se_diversa_da: revisione });
    assert.equal(uguale.success, true);
    assert.equal(uguale.result.unchanged, true);
    assert.equal(uguale.result.snapshot.revision, revisione);
    assert.equal("values" in uguale.result.snapshot, false);
    assert.deepEqual(uguale.result.profiles, tutta.result.profiles);

    /* Una revisione che non e' piu' quella: tutto, come prima. */
    configurazione.scrivi("primary", { cd_stanze: '[{"name":"Cucina"}]' });
    const cambiata = await chiedi({ se_diversa_da: revisione });
    assert.equal(cambiata.result.unchanged, undefined);
    assert.equal(cambiata.result.snapshot.values.cd_stanze, '[{"name":"Cucina"}]');

    /* Un valore che non e' una revisione non vale niente. */
    for (const strana of [0, -1, "x", 1.5, null]) {
      const risposta = await chiedi({ se_diversa_da: strana });
      assert.equal(risposta.result.unchanged, undefined, `con ${strana}`);
      assert.ok(risposta.result.snapshot.values);
    }
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});
