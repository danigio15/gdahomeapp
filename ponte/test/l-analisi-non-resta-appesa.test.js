/* «Misuro il pannello e la rete… 5407 s»: una parte dell'analisi che non
 * risponde non deve fermare tutte le altre. */
import assert from "node:assert/strict";
import test from "node:test";
import { entro } from "../src/installatore-pannelli.js";

test("una parte che non risponde, passato il tempo, dice che ci ha messo troppo", async () => {
  const mai = new Promise(() => {});
  /* Il tempo di `entro` non tiene acceso il processo (come nell'add-on):
   * qui lo tiene acceso la prova. */
  const acceso = setInterval(() => {}, 10);
  try {
    const detto = await entro(mai, 30);
    assert.match(detto, /ci ha messo troppo/);
  } finally {
    clearInterval(acceso);
  }
});

test("una parte che risponde in tempo dice quello che ha da dire", async () => {
  assert.equal(await entro(Promise.resolve("tutto bene"), 1000), "tutto bene");
});

test("una parte che si rompe non rompe l'analisi: si scrive l'errore", async () => {
  const detto = await entro(Promise.reject(new Error("device offline")), 1000);
  assert.equal(detto, "? device offline");
});
