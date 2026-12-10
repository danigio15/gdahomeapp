/* Il diario del custode di GdAHome Muro nella diagnosi del pannello.
 *
 * Dal campo, una notte: la rete di casa se ne va alle 4:27, e quando torna i
 * pannelli restano fermi finche' non si stacca la corrente. Il registro di
 * Android si perde con la corrente; il diario del custode (`custode.txt`,
 * `app/android/app/src/muro/.../IlCustode.kt`) no, e la diagnosi lo legge.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";

import { Installatore } from "../src/installatore-pannelli.js";

test("la diagnosi legge il diario del custode di GdAHome Muro", async () => {
  const comandi = [];
  const adb = {
    async connetti() {
      return true;
    },
    async stacca() {},
    async root() {
      return "";
    },
    async shell(_i, c) {
      comandi.push(c);
      if (c.includes("custode.txt"))
        return "12-08 04:29:10 (acceso da 86400 s) GdAHome Muro: custode: la casa non risponde da 90 s, ribusso\n";
      return "";
    },
  };
  const inst = new Installatore({ adb, cartellaDeiPezzi: tmpdir() });
  const rapporto = await inst.analisi({ indirizzo: "10.0.0.5" });
  assert.match(rapporto, /== Il custode di GdAHome Muro ==/);
  assert.match(rapporto, /la casa non risponde da 90 s, ribusso/);
  const quello = comandi.find((c) => c.includes("custode.txt"));
  assert.match(quello, /\/sdcard\/Android\/data\/[a-z.]+\/files\/custode\.txt/);
  /* Senza diario si dice, invece di lasciare un vuoto. */
  assert.match(quello, /\|\| echo 'niente: il custode non ha mai dovuto fare niente'/);
});
