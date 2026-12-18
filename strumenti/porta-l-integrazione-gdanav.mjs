/* Porta nell'add-on l'integrazione GdANav per Home Assistant.
 *
 * «Adeguiamo l'add-on GdAHome incorporando anche l'integrazione GdANav: deve
 * camminare sempre tutto insieme.» L'integrazione vive nella repository di
 * GdANav (`custom_components/gdanav`); l'add-on ne porta una copia in
 * `ponte/integrazioni/gdanav`, e la copia in casa la mette il ponte quando
 * qualcuno la chiede dal Config (`ponte/src/centrale-tecnoalarm.js`).
 *
 * **Quale GdANav** non lo sceglie questo programma: e' lo stesso commit che
 * l'app usa per il navigatore, quello scritto in `app/pubspec.lock`
 * (`gdanav_app`, `resolved-ref`). Cosi' l'app, l'add-on e l'integrazione
 * sono sempre lo stesso GdANav: chi aggiorna gdanav nell'app rilancia questo
 * programma, e una prova (`ponte/test/integrazione-gdanav.test.js`) ferma le
 * Prove finche' i due commit non tornano.
 *
 *     node strumenti/porta-l-integrazione-gdanav.mjs                 da GitHub
 *     node strumenti/porta-l-integrazione-gdanav.mjs --da ../gdanav  da una copia locale
 *     node strumenti/porta-l-integrazione-gdanav.mjs --dimmi         dice se tornerebbe
 *
 * Accanto ai file dell'integrazione scrive `ORIGINE.json`: da dove viene e a
 * quale commit. Il ponte lo legge per sapere quando la copia in casa va
 * rifatta anche se il numero di versione del manifest non e' cambiato.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const RADICE = join(dirname(fileURLToPath(import.meta.url)), "..");
const DESTINAZIONE = join(RADICE, "ponte", "integrazioni", "gdanav");
const REPOSITORY = "danigio15/gdanav";
const PERCORSO = "custom_components/gdanav";

const argomenti = process.argv.slice(2);
const dimmi = argomenti.includes("--dimmi");
const da = (() => {
  const i = argomenti.indexOf("--da");
  return i >= 0 ? argomenti[i + 1] : "";
})();

/** Il commit di gdanav che l'app usa: `gdanav_app` in app/pubspec.lock. */
export function commitDellApp(lock = readFileSync(join(RADICE, "app", "pubspec.lock"), "utf8")) {
  const blocco = lock.split(/\n(?=  [a-z_]+:\n)/).find((b) => b.startsWith("  gdanav_app:"));
  const commit = blocco?.match(/resolved-ref:\s*"?([0-9a-f]{40})"?/)?.[1];
  if (!commit) throw new Error("app/pubspec.lock non dice a quale commit e' gdanav_app");
  return commit;
}

function tuttiIFile(cartella) {
  const fuori = [];
  for (const nome of readdirSync(cartella).sort()) {
    if (nome === "__pycache__" || nome.endsWith(".pyc")) continue;
    const via = join(cartella, nome);
    if (statSync(via).isDirectory()) fuori.push(...tuttiIFile(via));
    else fuori.push(via);
  }
  return fuori;
}

/** L'impronta dei file dell'integrazione: nomi e contenuti, ORIGINE esclusa. */
export function impronta(cartella) {
  const h = createHash("sha256");
  for (const via of tuttiIFile(cartella)) {
    const nome = relative(cartella, via).split("\\").join("/");
    if (nome === "ORIGINE.json") continue;
    h.update(`${nome}\0`);
    h.update(readFileSync(via));
    h.update("\0");
  }
  return h.digest("hex");
}

function estrai(commit) {
  const lavoro = mkdtempSync(join(tmpdir(), "gdanav-"));
  const archivio = join(lavoro, "gdanav.tar.gz");
  if (da) {
    execFileSync("git", ["-C", da, "cat-file", "-e", `${commit}^{commit}`]);
    execFileSync("git", ["-C", da, "archive", "--format=tar.gz", "-o", archivio, commit, PERCORSO]);
    execFileSync("tar", ["-xzf", archivio, "-C", lavoro]);
    return { lavoro, cartella: join(lavoro, PERCORSO) };
  }
  execFileSync("curl", [
    "-fsSL",
    "-o",
    archivio,
    `https://codeload.github.com/${REPOSITORY}/tar.gz/${commit}`,
  ]);
  execFileSync("tar", ["-xzf", archivio, "-C", lavoro, `gdanav-${commit}/${PERCORSO}`]);
  return { lavoro, cartella: join(lavoro, `gdanav-${commit}`, PERCORSO) };
}

function principale() {
  const commit = commitDellApp();
  const { lavoro, cartella } = estrai(commit);
  try {
    if (!existsSync(join(cartella, "manifest.json")))
      throw new Error(`a ${commit} non c'e' ${PERCORSO}/manifest.json`);
    const versione = JSON.parse(readFileSync(join(cartella, "manifest.json"), "utf8")).version;
    const nuova = impronta(cartella);
    const vecchia = existsSync(DESTINAZIONE) ? impronta(DESTINAZIONE) : "";
    const origine = (() => {
      try {
        return JSON.parse(readFileSync(join(DESTINAZIONE, "ORIGINE.json"), "utf8"));
      } catch (_errore) {
        return {};
      }
    })();
    const torna = nuova === vecchia && origine.commit === commit;
    if (dimmi) {
      console.log(
        torna
          ? `L'integrazione GdANav dell'add-on e' quella di ${commit.slice(0, 7)}, come l'app.`
          : `L'integrazione GdANav dell'add-on non e' quella di ${commit.slice(0, 7)}: rilancia node strumenti/porta-l-integrazione-gdanav.mjs`,
      );
      process.exitCode = torna ? 0 : 1;
      return;
    }
    rmSync(DESTINAZIONE, { recursive: true, force: true });
    mkdirSync(DESTINAZIONE, { recursive: true });
    cpSync(cartella, DESTINAZIONE, { recursive: true });
    writeFileSync(
      join(DESTINAZIONE, "ORIGINE.json"),
      `${JSON.stringify(
        {
          cosa: "L'integrazione GdANav per Home Assistant, portata dall'add-on",
          repository: `https://github.com/${REPOSITORY}`,
          percorso: PERCORSO,
          commit,
          versione,
          impronta: nuova,
        },
        null,
        2,
      )}\n`,
    );
    console.log(`Integrazione GdANav ${versione} portata da ${commit.slice(0, 7)}.`);
  } finally {
    rmSync(lavoro, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) principale();
