import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

/* La versione e' quella di gdahome (`ponte/config.yaml`), non quella
 * vecchia della plancia: la scheda Runtime la mostra. */
const manifest = {
  /* Dalla 1.19.72 il numero che si rilascia sta in `ponte/VERSIONE`: il
   * manifesto dice quello che il negozio offre, e la CI lo porta avanti a
   * immagini pubblicate. */
  version: readFileSync("../ponte/VERSIONE", "utf8").trim(),
};

test("build info is generated from HEAD and exposes one canonical release version", () => {
  const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const output = join(mkdtempSync(join(tmpdir(), "dm-build-")), "build-info.js");
  execFileSync("python", [
    "scripts/generate_build_info.py",
    "--expected-commit",
    head,
    "--output",
    output,
  ]);
  const source = readFileSync(output, "utf8");
  assert.match(source, new RegExp(head));
  assert.match(source, new RegExp(`"integrationVersion":"${manifest.version}"`));
  assert.match(source, new RegExp(`"dashboardVersion":"${manifest.version}"`));
  assert.doesNotMatch(source, /"dashboardVersion":"0\.14\.0"/);
  assert.match(source, /"moduleVersion":14/);
  assert.match(source, /"schemaVersion":4/);
  assert.match(source, /"assetHash":"[a-f0-9]{16}"/);
  /* Solo il numero: lo importa anche chi vuole sapere la versione e basta —
   * la sezione Energia, e con lei il pannello a muro — e un import qui si
   * tirerebbe dietro la plancia del telefono. I ritocchi stanno in
   * `legacy/ritocchi-del-telefono.js`, e li importa `modules-entry.js`. */
  assert.doesNotMatch(source, /^import /m);
});

test("i ritocchi del telefono li importa la plancia intera, e il pannello no", () => {
  const entry = readFileSync(new URL("../legacy/modules-entry.js", import.meta.url), "utf8");
  const ritocchi = entry.indexOf('import "./ritocchi-del-telefono.js";');
  assert.ok(ritocchi > 0, "modules-entry.js non importa piu' i ritocchi del telefono");
  /* Dove prima li portava `build-info.js`: subito prima di lui. */
  assert.ok(ritocchi < entry.indexOf('import { BUILD_INFO } from "./build-info.js";'));
  const muro = readFileSync(new URL("../legacy/modules-entry-muro.js", import.meta.url), "utf8");
  assert.doesNotMatch(muro, /ritocchi-del-telefono|assistenza-section|segnalazioni-section/);
  const sorgente = readFileSync(new URL("../legacy/build-info.js", import.meta.url), "utf8");
  assert.doesNotMatch(sorgente, /^import /m);
});

test("build generation rejects a different expected commit", () => {
  const result = spawnSync(
    "python",
    ["scripts/generate_build_info.py", "--expected-commit", "0".repeat(40)],
    { encoding: "utf8" },
  );
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /build commit mismatch/);
});
