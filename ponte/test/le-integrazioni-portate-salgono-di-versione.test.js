/* Un'integrazione che cambia sale di versione, o nelle case non arriva.
 *
 * «Non esce Hikvision.» La marca era stata aggiunta all'integrazione delle
 * centrali, l'add-on la portava, e nelle case non c'era: il ponte ricopia
 * un'integrazione nostra dentro Home Assistant solo quando il numero di
 * versione del suo `manifest.json` è un altro (`aggiornaSeNostra`,
 * `centrale-tecnoalarm.js`) — e quel numero non era salito. Per la stessa
 * strada erano rimaste a metà anche due correzioni della Tecnoalarm e una
 * dei processori audio: scritte, pubblicate, e mai arrivate.
 *
 * Qui sta scritto, per ogni integrazione nostra, il numero di versione e
 * l'impronta di tutti i suoi file. Chi ne cambia uno senza alzare il numero
 * si ferma qui, con scritto che cosa fare.
 *
 * GdANav non c'è: arriva da un'altra repository e ha già la sua impronta in
 * `ORIGINE.json`, che il ponte guarda insieme al numero. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";

const DOVE = new URL("../integrazioni/", import.meta.url).pathname;

/* Versione e impronta di oggi. A ogni cambio dell'integrazione: si alza
 * `version` nel suo `manifest.json`, e si riscrive qui la riga che la prova
 * suggerisce. */
const REGISTRATE = {
  gdahome_antifurto: ["0.3.0", "88ee5711a0963da1"],
  gdahome_audio: ["0.1.1", "3d4235259dfe3029"],
  tecnoalarm: ["0.3.5", "da339681ba9214ee"],
};

function iFile(cartella, radice = cartella) {
  const trovati = [];
  for (const voce of readdirSync(cartella, { withFileTypes: true })) {
    if (voce.name === "__pycache__" || voce.name.endsWith(".pyc")) continue;
    const intero = join(cartella, voce.name);
    if (voce.isDirectory()) trovati.push(...iFile(intero, radice));
    else trovati.push(relative(radice, intero).split("\\").join("/"));
  }
  return trovati.sort();
}

/* Tutto quello che il ponte copia, tranne il manifest: il numero sta lì, e
 * l'impronta deve dire se è cambiato il resto. */
export function improntaDi(cartella) {
  const conto = createHash("sha256");
  for (const file of iFile(cartella)) {
    if (file === "manifest.json") continue;
    conto
      .update(file)
      .update("\0")
      .update(readFileSync(join(cartella, file)))
      .update("\0");
  }
  return conto.digest("hex").slice(0, 16);
}

const versioneDi = (cartella) =>
  JSON.parse(readFileSync(join(cartella, "manifest.json"), "utf8")).version;

for (const [dominio, [versione, impronta]] of Object.entries(REGISTRATE)) {
  test(`${dominio}: chi la cambia alza la versione`, () => {
    const cartella = join(DOVE, dominio);
    const adesso = versioneDi(cartella);
    const oggi = improntaDi(cartella);
    if (oggi !== impronta)
      assert.notEqual(
        adesso,
        versione,
        `${dominio} è cambiata ma la versione è rimasta ${versione}: così nelle case non arriva. ` +
          `Alza "version" in ponte/integrazioni/${dominio}/manifest.json, poi scrivi qui ` +
          `${dominio}: ["<la versione nuova>", "${oggi}"]`,
      );
    assert.deepEqual(
      [adesso, oggi],
      [versione, impronta],
      `riscrivi la riga di questa prova: ${dominio}: ["${adesso}", "${oggi}"]`,
    );
  });
}

test("ogni integrazione nostra è fra quelle guardate", () => {
  const portate = readdirSync(DOVE, { withFileTypes: true })
    .filter((voce) => voce.isDirectory())
    .map((voce) => voce.name)
    /* Quelle con `ORIGINE.json` arrivano da fuori, con l'impronta loro. */
    .filter((nome) => !iFile(join(DOVE, nome)).includes("ORIGINE.json"))
    .sort();
  assert.deepEqual(portate, Object.keys(REGISTRATE).sort());
});
