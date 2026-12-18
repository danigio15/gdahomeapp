/* L'integrazione GdANav portata dall'add-on.
 *
 * «Adeguiamo l'add-on GdAHome incorporando anche l'integrazione GdANav: deve
 * camminare sempre tutto insieme.» La copia in `integrazioni/gdanav` e' quella
 * della repository di GdANav allo stesso commit che l'app usa per il
 * navigatore; il ponte la mette in casa dal Config di «Auto e viaggi», e una
 * volta in casa la tiene al passo con l'add-on. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  COMANDI_GDANAV,
  DA_RIAVVIARE,
  FOGLIETTO,
  integrazioneGdanav,
} from "../src/centrale-tecnoalarm.js";
import { Commissioni } from "../src/commissioni.js";
import { commitDellApp, impronta } from "../../strumenti/porta-l-integrazione-gdanav.mjs";

const QUI = dirname(fileURLToPath(import.meta.url));
const SORGENTE = join(QUI, "..", "integrazioni", "gdanav");
const ZITTO = { info() {}, attenzione() {}, errore() {} };
const origine = () => JSON.parse(readFileSync(join(SORGENTE, "ORIGINE.json"), "utf8"));

function unaCasa({ caricata = "", voci = [] } = {}) {
  const chieste = [];
  return {
    chieste,
    async chiedi(c) {
      chieste.push(c);
      if (c.type === "manifest/get") {
        if (!caricata) throw new Error("Integration not found");
        return { domain: "gdanav", version: caricata };
      }
      if (c.type === "config_entries/get") return voci;
      if (c.type === "config/entity_registry/list") return [];
      if (c.type === "call_service") return null;
      throw new Error(`domanda inattesa ${c.type}`);
    },
  };
}

function unaCartella() {
  const casa = mkdtempSync(join(tmpdir(), "gdanav-"));
  return { casa, destinazione: join(casa, "custom_components", "gdanav") };
}

test("l'integrazione dell'add-on e' lo stesso GdANav dell'app", () => {
  /* Chi aggiorna gdanav nell'app (app/pubspec.lock) rilancia
   * `node strumenti/porta-l-integrazione-gdanav.mjs`: finche' non lo fa, qui
   * ci si ferma. */
  assert.equal(origine().commit, commitDellApp());
  /* E i file sono quelli scritti nell'origine: nessuno li ha toccati qui. */
  assert.equal(impronta(SORGENTE), origine().impronta);
  const manifest = JSON.parse(readFileSync(join(SORGENTE, "manifest.json"), "utf8"));
  assert.equal(manifest.domain, "gdanav");
  assert.equal(manifest.version, origine().versione);
});

test("il commit dell'app si legge da pubspec.lock, e senza gdanav_app non si indovina", () => {
  const lock = `packages:
  gdanav_app:
    dependency: "direct main"
    description:
      path: "packages/gdanav_app"
      ref: main
      resolved-ref: "${"a".repeat(40)}"
      url: "https://github.com/danigio15/gdanav.git"
    source: git
  gdanav_core:
    dependency: transitive
    description:
      resolved-ref: "${"b".repeat(40)}"
`;
  assert.equal(commitDellApp(lock), "a".repeat(40));
  assert.throws(() => commitDellApp("packages:\n  altro:\n    x: 1\n"), /gdanav_app/);
});

test("si porta, si installa nella sua cartella col foglietto, e la prima volta serve un riavvio", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    const chieste = unaCasa();
    const gdanav = integrazioneGdanav({
      casa: chieste,
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    assert.equal(gdanav.riconosce("ponte/gdanav/stato"), true);
    assert.equal(gdanav.riconosce("ponte/antifurto/stato"), false);

    let r = await gdanav.rispondi({ id: 1, type: "ponte/gdanav/stato" });
    assert.equal(r.result.portata, true);
    assert.equal(r.result.installata, false);
    assert.equal(r.result.versione, origine().versione);
    assert.deepEqual(r.result.marche, []);

    r = await gdanav.rispondi({ id: 2, type: "ponte/gdanav/installa" });
    assert.equal(r.result.installata, true);
    assert.equal(r.result.nostra, true);
    assert.equal(r.result.serveRiavvio, true);
    for (const file of [
      "manifest.json",
      "__init__.py",
      "config_flow.py",
      "ORIGINE.json",
      FOGLIETTO,
    ])
      assert.ok(existsSync(join(destinazione, file)), file);
    assert.match(readFileSync(join(destinazione, FOGLIETTO), "utf8"), /Auto e\s+viaggi/);
    assert.ok(
      chieste.chieste
        .filter((c) => c.type === "manifest/get")
        .every((c) => c.integration === "gdanav"),
    );

    r = await gdanav.rispondi({ id: 3, type: "ponte/gdanav/avvia" });
    assert.equal(r.error.code, "non-caricata");
    assert.match(r.error.message, /GdANav/);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("una GdANav messa da HACS non si tocca", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    mkdirSync(destinazione, { recursive: true });
    writeFileSync(join(destinazione, "manifest.json"), '{"version":"0.3.0"}');
    const gdanav = integrazioneGdanav({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    const r = await gdanav.rispondi({ id: 1, type: "ponte/gdanav/installa" });
    assert.equal(r.error.code, "occupata");
    assert.match(r.error.message, /GdANav/);
    assert.equal(gdanav.aggiornaSeNostra(), false);
    assert.equal(readFileSync(join(destinazione, "manifest.json"), "utf8"), '{"version":"0.3.0"}');
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("la nostra si ricopia anche quando GdANav cambia senza cambiare numero", async () => {
  const { casa, destinazione } = unaCartella();
  const altra = mkdtempSync(join(tmpdir(), "gdanav-sorgente-"));
  try {
    const gdanav = integrazioneGdanav({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    gdanav.installa();
    assert.equal(gdanav.aggiornaSeNostra(), false);
    /* Un add-on nuovo, con un GdANav di un altro commit ma lo stesso
     * numero di versione nel manifest. */
    cpSync(SORGENTE, altra, { recursive: true });
    writeFileSync(join(altra, "nuovo.py"), "# un file in piu'\n");
    const o = origine();
    writeFileSync(join(altra, "ORIGINE.json"), JSON.stringify({ ...o, impronta: impronta(altra) }));
    const nuovo = integrazioneGdanav({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: altra,
      destinazione,
    });
    assert.equal(nuovo.aggiornaSeNostra(), true);
    assert.ok(existsSync(join(destinazione, "nuovo.py")));
    assert.ok(existsSync(join(destinazione, FOGLIETTO)));
    assert.equal(nuovo.aggiornaSeNostra(), false);

    /* Home Assistant gira ancora con quella di prima, che ha lo stesso
     * numero: il riavvio va chiesto lo stesso. */
    const segno = join(destinazione, DA_RIAVVIARE);
    assert.ok(existsSync(segno));
    const voci = [{ domain: "gdanav", entry_id: "e1", title: "Auto di prova", state: "loaded" }];
    const conAuto = integrazioneGdanav({
      casa: unaCasa({ caricata: o.versione, voci }),
      registro: ZITTO,
      sorgente: altra,
      destinazione,
    });
    assert.equal((await conAuto.stato()).serveRiavvio, true);
    /* Senza auto collegate Home Assistant non l'ha caricata: niente riavvio. */
    const senzaAuto = integrazioneGdanav({
      casa: unaCasa({ caricata: o.versione }),
      registro: ZITTO,
      sorgente: altra,
      destinazione,
    });
    assert.equal((await senzaAuto.stato()).serveRiavvio, false);
    /* Dopo il riavvio Python ricompila: la cache e' piu' nuova del segno. */
    const prima = new Date(Date.now() - 60_000);
    utimesSync(segno, prima, prima);
    mkdirSync(join(destinazione, "__pycache__"));
    writeFileSync(join(destinazione, "__pycache__", "__init__.cpython-313.pyc"), "");
    assert.equal((await conAuto.stato()).serveRiavvio, false);
    assert.equal(existsSync(segno), false);

    /* Una cache vecchia non basta; il riavvio chiesto da qui si'. */
    writeFileSync(join(altra, "altro.py"), "# ancora uno\n");
    writeFileSync(join(altra, "ORIGINE.json"), JSON.stringify({ ...o, impronta: impronta(altra) }));
    assert.equal(conAuto.aggiornaSeNostra(), true);
    mkdirSync(join(destinazione, "__pycache__"));
    const vecchia = join(destinazione, "__pycache__", "hub.cpython-313.pyc");
    writeFileSync(vecchia, "");
    utimesSync(vecchia, prima, prima);
    assert.equal((await conAuto.stato()).serveRiavvio, true);
    await conAuto.riavvia();
    assert.equal(existsSync(segno), false);
    assert.equal((await conAuto.stato()).serveRiavvio, false);
  } finally {
    rmSync(casa, { recursive: true, force: true });
    rmSync(altra, { recursive: true, force: true });
  }
});

test("dalle commissioni: chi amministra si', un ospite no, e senza di lei non si conosce", async () => {
  const commissioni = new Commissioni({ casa: unaCasa(), registro: ZITTO });
  const chiedi = (chi) => commissioni.rispondi({ id: 9, type: "ponte/gdanav/stato" }, chi);
  let r = await chiedi({ chiChiede: "u1", puoAmministrare: true });
  assert.equal(r.error.code, "unknown_command");
  commissioni.gdanav = integrazioneGdanav({
    casa: unaCasa(),
    registro: ZITTO,
    sorgente: SORGENTE,
    destinazione: join(tmpdir(), "non-c-e", "gdanav"),
  });
  r = await chiedi({ chiChiede: "u1", puoAmministrare: false });
  assert.equal(r.error.code, "unauthorized");
  r = await chiedi({ chiChiede: "u1", puoAmministrare: true, ospite: { nome: "Zio" } });
  assert.equal(r.error.code, "unauthorized");
  r = await chiedi({ chiChiede: "u1", puoAmministrare: true, dalTelefono: false });
  assert.equal(r.success, true);
  assert.equal(r.result.portata, true);
  assert.equal(COMANDI_GDANAV.length, 7);
});
