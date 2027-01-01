/* Porta nell'add-on l'integrazione GdAAuto per Home Assistant.
 *
 * «Pensa di integrare GdAAuto direttamente in GdAHome, come abbiamo fatto
 * con l'antifurto e il resto.» GdAAuto vive nella sua repository
 * (`custom_components/gdaauto`); l'add-on ne porta una copia in
 * `ponte/integrazioni/gdaauto`, e in casa la mette il ponte quando qualcuno
 * la chiede dal Config di «Auto e viaggi» (`ponte/src/centrale-tecnoalarm.js`).
 * E' la stessa strada di GdANav (`porta-l-integrazione-gdanav.mjs`).
 *
 * **Quale GdAAuto**: quello che si chiede. Senza niente, l'ultimo del ramo
 * principale; con `--commit`, quello. GdANav segue il commit dell'app; GdAAuto
 * non ha un'app a cui stare dietro, e il commit portato resta scritto in
 * `ORIGINE.json` — la prova `ponte/test/integrazione-gdaauto.test.js`
 * controlla che i file siano proprio quelli.
 *
 *     node strumenti/porta-l-integrazione-gdaauto.mjs                    l'ultimo, da GitHub
 *     node strumenti/porta-l-integrazione-gdaauto.mjs --commit <sha>     quel commit
 *     node strumenti/porta-l-integrazione-gdaauto.mjs --da ../gdaauto    da una copia locale
 *     node strumenti/porta-l-integrazione-gdaauto.mjs --dimmi            dice se la copia torna
 *
 * Accanto ai file scrive `ORIGINE.json`: da dove viene e a quale commit. Il
 * ponte lo legge per sapere quando la copia in casa va rifatta anche se il
 * numero di versione del manifest non e' cambiato.
 */

import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { impronta } from "./porta-l-integrazione-gdanav.mjs";

const RADICE = join(dirname(fileURLToPath(import.meta.url)), "..");
export const DESTINAZIONE = join(RADICE, "ponte", "integrazioni", "gdaauto");
const REPOSITORY = "danigio15/GdAAuto";
const PERCORSO = "custom_components/gdaauto";
const RAMO = "main";
const UN_COMMIT = /^[0-9a-f]{40}$/;

const argomenti = process.argv.slice(2);
const dimmi = argomenti.includes("--dimmi");
const dopo = (nome) => {
  const i = argomenti.indexOf(nome);
  return i >= 0 ? argomenti[i + 1] || "" : "";
};
const da = dopo("--da");

export function origineScritta(cartella = DESTINAZIONE) {
  try {
    return JSON.parse(readFileSync(join(cartella, "ORIGINE.json"), "utf8"));
  } catch (_errore) {
    return {};
  }
}

/** Il commit da portare: quello chiesto, o l'ultimo del ramo principale. */
function ilCommit() {
  const chiesto = dopo("--commit");
  if (chiesto) {
    if (!UN_COMMIT.test(chiesto)) throw new Error("--commit vuole i 40 caratteri del commit");
    return chiesto;
  }
  /* «Dimmi» non va a cercare niente di nuovo: guarda la copia che c'e'. */
  if (dimmi) return origineScritta().commit || "";
  if (da) return execFileSync("git", ["-C", da, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const riga = execFileSync(
    "git",
    ["ls-remote", `https://github.com/${REPOSITORY}.git`, `refs/heads/${RAMO}`],
    { encoding: "utf8" },
  );
  const commit = riga.split(/\s+/)[0];
  if (!UN_COMMIT.test(commit)) throw new Error(`non trovo il ramo ${RAMO} di ${REPOSITORY}`);
  return commit;
}

function estrai(commit) {
  const lavoro = mkdtempSync(join(tmpdir(), "gdaauto-"));
  const archivio = join(lavoro, "gdaauto.tar.gz");
  const fuori = join(lavoro, "fuori");
  mkdirSync(fuori);
  if (da) {
    execFileSync("git", ["-C", da, "cat-file", "-e", `${commit}^{commit}`]);
    execFileSync("git", ["-C", da, "archive", "--format=tar.gz", "-o", archivio, commit, PERCORSO]);
    execFileSync("tar", ["-xzf", archivio, "-C", fuori]);
  } else {
    execFileSync("curl", [
      "-fsSL",
      "-o",
      archivio,
      `https://codeload.github.com/${REPOSITORY}/tar.gz/${commit}`,
    ]);
    /* La cartella in cima all'archivio porta il nome della repository, con
     * le sue maiuscole: la si toglie invece di indovinarla. */
    execFileSync("tar", ["-xzf", archivio, "-C", fuori, "--strip-components=1"]);
  }
  return { lavoro, cartella: join(fuori, PERCORSO) };
}

function principale() {
  const commit = ilCommit();
  if (dimmi) {
    const origine = origineScritta();
    const torna =
      Boolean(commit) && existsSync(DESTINAZIONE) && impronta(DESTINAZIONE) === origine.impronta;
    console.log(
      torna
        ? `L'integrazione GdAAuto dell'add-on e' la ${origine.versione} di ${commit.slice(0, 7)}.`
        : "L'integrazione GdAAuto dell'add-on non e' quella scritta in ORIGINE.json: rilancia node strumenti/porta-l-integrazione-gdaauto.mjs",
    );
    process.exitCode = torna ? 0 : 1;
    return;
  }
  const { lavoro, cartella } = estrai(commit);
  try {
    if (!existsSync(join(cartella, "manifest.json")))
      throw new Error(`a ${commit} non c'e' ${PERCORSO}/manifest.json`);
    const versione = JSON.parse(readFileSync(join(cartella, "manifest.json"), "utf8")).version;
    const nuova = impronta(cartella);
    rmSync(DESTINAZIONE, { recursive: true, force: true });
    mkdirSync(DESTINAZIONE, { recursive: true });
    cpSync(cartella, DESTINAZIONE, { recursive: true });
    writeFileSync(
      join(DESTINAZIONE, "ORIGINE.json"),
      `${JSON.stringify(
        {
          cosa: "L'integrazione GdAAuto per Home Assistant, portata dall'add-on",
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
    console.log(`Integrazione GdAAuto ${versione} portata da ${commit.slice(0, 7)}.`);
  } finally {
    rmSync(lavoro, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) principale();
