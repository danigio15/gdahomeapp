/* L'integrazione dei processori audio portata dall'add-on.
 *
 * «Cerca di fare integrazione direttamente per questi prodotti.» La copia in
 * `integrazioni/gdahome_audio` e' nostra; il ponte la mette in casa dal Config
 * del pannello a muro, una volta in casa la tiene al passo con l'add-on, e nel
 * suo stato dice le entita' dei processori collegati: servono a riempire il
 * mixer con un tasto. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { COMANDI_AUDIO, FOGLIETTO, integrazioneAudio } from "../src/centrale-tecnoalarm.js";
import { Commissioni } from "../src/commissioni.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const SORGENTE = join(QUI, "..", "integrazioni", "gdahome_audio");
const ZITTO = { info() {}, attenzione() {}, errore() {} };
const manifest = () => JSON.parse(readFileSync(join(SORGENTE, "manifest.json"), "utf8"));

function unaCasa({ caricata = "", voci = [], entita = [] } = {}) {
  const chieste = [];
  return {
    chieste,
    async chiedi(c) {
      chieste.push(c);
      if (c.type === "manifest/get") {
        if (!caricata) throw new Error("Integration not found");
        return { domain: "gdahome_audio", version: caricata };
      }
      if (c.type === "config_entries/get") return voci;
      if (c.type === "config/entity_registry/list") return entita;
      if (c.type === "call_service") return null;
      throw new Error(`domanda inattesa ${c.type}`);
    },
  };
}

function unaCartella() {
  const casa = mkdtempSync(join(tmpdir(), "audio-"));
  return { casa, destinazione: join(casa, "custom_components", "gdahome_audio") };
}

test("la copia portata e' un'integrazione intera, con le traduzioni allineate", () => {
  const m = manifest();
  assert.equal(m.domain, "gdahome_audio");
  assert.equal(m.config_flow, true);
  assert.deepEqual(m.requirements, []);
  assert.match(m.version, /^\d+\.\d+\.\d+$/);
  for (const file of [
    "__init__.py",
    "config_flow.py",
    "protocollo.py",
    "processore.py",
    "number.py",
    "switch.py",
    "sensor.py",
    "button.py",
    "select.py",
    "services.yaml",
  ])
    assert.ok(existsSync(join(SORGENTE, file)), file);
  const chiavi = (o, p = "") =>
    Object.entries(o).flatMap(([k, v]) =>
      v && typeof v === "object" ? chiavi(v, `${p}${k}.`) : [`${p}${k}`],
    );
  const leggi = (f) => JSON.parse(readFileSync(join(SORGENTE, f), "utf8"));
  const inglese = chiavi(leggi("strings.json")).sort();
  assert.deepEqual(chiavi(leggi("translations/en.json")).sort(), inglese);
  assert.deepEqual(chiavi(leggi("translations/it.json")).sort(), inglese);
});

test("si porta, si installa nella sua cartella col foglietto, e la prima volta serve un riavvio", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    const chieste = unaCasa();
    const audio = integrazioneAudio({
      casa: chieste,
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    assert.equal(audio.riconosce("ponte/audio/stato"), true);
    assert.equal(audio.riconosce("ponte/gdanav/stato"), false);

    let r = await audio.rispondi({ id: 1, type: "ponte/audio/stato" });
    assert.equal(r.result.portata, true);
    assert.equal(r.result.installata, false);
    assert.equal(r.result.versione, manifest().version);
    assert.deepEqual(r.result.entita, []);

    r = await audio.rispondi({ id: 2, type: "ponte/audio/installa" });
    assert.equal(r.result.installata, true);
    assert.equal(r.result.nostra, true);
    assert.equal(r.result.serveRiavvio, true);
    for (const file of ["manifest.json", "__init__.py", "translations/it.json", FOGLIETTO])
      assert.ok(existsSync(join(destinazione, file)), file);
    assert.equal(existsSync(join(destinazione, "__pycache__")), false);
    assert.match(readFileSync(join(destinazione, FOGLIETTO), "utf8"), /pannello a muro/);
    assert.ok(
      chieste.chieste
        .filter((c) => c.type === "manifest/get")
        .every((c) => c.integration === "gdahome_audio"),
    );

    r = await audio.rispondi({ id: 3, type: "ponte/audio/avvia" });
    assert.equal(r.error.code, "non-caricata");
    assert.match(r.error.message, /GdAHome Audio/);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("una cartella che non e' nostra non si tocca", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    mkdirSync(destinazione, { recursive: true });
    writeFileSync(join(destinazione, "manifest.json"), '{"version":"9.9.9"}');
    const audio = integrazioneAudio({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    const r = await audio.rispondi({ id: 1, type: "ponte/audio/installa" });
    assert.equal(r.error.code, "occupata");
    assert.equal(audio.aggiornaSeNostra(), false);
    assert.equal(readFileSync(join(destinazione, "manifest.json"), "utf8"), '{"version":"9.9.9"}');
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("lo stato dice le entita' dei processori collegati, con la loro chiave", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    const voci = [
      { domain: "gdahome_audio", entry_id: "e1", title: "Processore", state: "loaded" },
      { domain: "altro", entry_id: "x9", title: "Altro", state: "loaded" },
    ];
    const una = (entity_id, unique_id, altro = {}) => ({
      platform: "gdahome_audio",
      config_entry_id: "e1",
      entity_id,
      unique_id,
      original_name: "Ingresso 1",
      ...altro,
    });
    const entita = [
      una("number.processore_ingresso_1", "e1_volume_3_1"),
      una("switch.processore_ingresso_1_muto", "e1_muto_3_1", { name: "Muto del leggio" }),
      una("sensor.processore_ingresso_1_segnale", "e1_segnale_3_1"),
      una("number.processore_uscita_1", "e1_volume_1_1", { disabled_by: "user" }),
      una("number.di_un_altra_voce", "z7_volume_3_1", { config_entry_id: "z7" }),
      {
        platform: "altro",
        config_entry_id: "x9",
        entity_id: "number.altro",
        unique_id: "x9_volume_3_1",
      },
    ];
    const audio = integrazioneAudio({
      casa: unaCasa({ caricata: manifest().version, voci, entita }),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    audio.installa();
    const stato = await audio.stato();
    assert.deepEqual(stato.voci, [
      { id: "e1", titolo: "Processore", stato: "loaded", disattivata: false },
    ]);
    assert.deepEqual(stato.entita, [
      {
        voce: "e1",
        entity_id: "number.processore_ingresso_1",
        chiave: "volume_3_1",
        nome: "Ingresso 1",
      },
      {
        voce: "e1",
        entity_id: "switch.processore_ingresso_1_muto",
        chiave: "muto_3_1",
        nome: "Muto del leggio",
      },
      {
        voce: "e1",
        entity_id: "sensor.processore_ingresso_1_segnale",
        chiave: "segnale_3_1",
        nome: "Ingresso 1",
      },
    ]);
    assert.equal(stato.serveRiavvio, false);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("dalle commissioni: chi amministra si', un ospite no, e senza di lei non si conosce", async () => {
  const commissioni = new Commissioni({ casa: unaCasa(), registro: ZITTO });
  const chiedi = (chi) => commissioni.rispondi({ id: 9, type: "ponte/audio/stato" }, chi);
  let r = await chiedi({ chiChiede: "u1", puoAmministrare: true });
  assert.equal(r.error.code, "unknown_command");
  commissioni.audio = integrazioneAudio({
    casa: unaCasa(),
    registro: ZITTO,
    sorgente: SORGENTE,
    destinazione: join(tmpdir(), "non-c-e", "gdahome_audio"),
  });
  r = await chiedi({ chiChiede: "u1", puoAmministrare: false });
  assert.equal(r.error.code, "unauthorized");
  r = await chiedi({ chiChiede: "u1", puoAmministrare: true, ospite: { nome: "Zio" } });
  assert.equal(r.error.code, "unauthorized");
  r = await chiedi({ chiChiede: "u1", puoAmministrare: true, dalTelefono: false });
  assert.equal(r.success, true);
  assert.equal(r.result.portata, true);
  assert.equal(COMANDI_AUDIO.length, 8);
});
