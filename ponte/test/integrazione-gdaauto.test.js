/* L'integrazione GdAAuto portata dall'add-on.
 *
 * «Pensa di integrare GdAAuto direttamente in GdAHome, come abbiamo fatto
 * con l'antifurto e il resto.» La copia in `integrazioni/gdaauto` e' quella
 * della repository di GdAAuto al commit scritto in `ORIGINE.json`; il ponte
 * la mette in casa dal Config di «Auto e viaggi», e una volta in casa la
 * tiene al passo con l'add-on. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  COMANDI_GDAAUTO,
  DA_RIAVVIARE,
  FOGLIETTO,
  integrazioneGdaauto,
} from "../src/centrale-tecnoalarm.js";
import { Commissioni } from "../src/commissioni.js";
import { impronta } from "../../strumenti/porta-l-integrazione-gdanav.mjs";
import { origineScritta } from "../../strumenti/porta-l-integrazione-gdaauto.mjs";

const QUI = dirname(fileURLToPath(import.meta.url));
const SORGENTE = join(QUI, "..", "integrazioni", "gdaauto");
const ZITTO = { info() {}, attenzione() {}, errore() {} };
const origine = () => origineScritta(SORGENTE);
const manifest = () => JSON.parse(readFileSync(join(SORGENTE, "manifest.json"), "utf8"));

function unaCasa({ caricata = "", voci = [] } = {}) {
  const chieste = [];
  return {
    chieste,
    async chiedi(c) {
      chieste.push(c);
      if (c.type === "manifest/get") {
        if (!caricata) throw new Error("Integration not found");
        return { domain: "gdaauto", version: caricata };
      }
      if (c.type === "config_entries/get") return voci;
      if (c.type === "config/entity_registry/list") return [];
      if (c.type === "call_service") return null;
      throw new Error(`domanda inattesa ${c.type}`);
    },
  };
}

function unaCartella() {
  const casa = mkdtempSync(join(tmpdir(), "gdaauto-"));
  return { casa, destinazione: join(casa, "custom_components", "gdaauto") };
}

test("la copia dell'add-on e' quella scritta nell'origine, e nessuno l'ha toccata qui", () => {
  /* Chi vuole un GdAAuto piu' nuovo rilancia
   * `node strumenti/porta-l-integrazione-gdaauto.mjs`: i file non si
   * correggono a mano in questa cartella, si correggono nella sua
   * repository. */
  const o = origine();
  assert.match(o.commit, /^[0-9a-f]{40}$/);
  assert.equal(o.repository, "https://github.com/danigio15/GdAAuto");
  assert.equal(impronta(SORGENTE), o.impronta);
  assert.equal(manifest().domain, "gdaauto");
  assert.equal(manifest().version, o.versione);
});

test("non chiede niente da scaricare: Home Assistant la carica cosi' com'e'", () => {
  /* Il ponte copia una cartella: non installa pacchetti di Python. Se un
   * giorno GdAAuto ne volesse uno, ci penserebbe Home Assistant al suo
   * avvio — ma va saputo, perche' in una casa senza rete non partirebbe. */
  assert.deepEqual(manifest().requirements, []);
  assert.equal(manifest().config_flow, true);
  /* Niente cache di Python nella copia portata. */
  const sporchi = [];
  const guarda = (cartella) => {
    for (const voce of readdirSync(cartella, { withFileTypes: true })) {
      if (voce.name === "__pycache__" || voce.name.endsWith(".pyc")) sporchi.push(voce.name);
      else if (voce.isDirectory()) guarda(join(cartella, voce.name));
    }
  };
  guarda(SORGENTE);
  assert.deepEqual(sporchi, []);
});

test("si porta, si installa nella sua cartella col foglietto, e la prima volta serve un riavvio", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    const chieste = unaCasa();
    const gdaauto = integrazioneGdaauto({
      casa: chieste,
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    assert.equal(gdaauto.riconosce("ponte/gdaauto/stato"), true);
    assert.equal(gdaauto.riconosce("ponte/gdanav/stato"), false);

    let r = await gdaauto.rispondi({ id: 1, type: "ponte/gdaauto/stato" });
    assert.equal(r.result.portata, true);
    assert.equal(r.result.installata, false);
    assert.equal(r.result.versione, origine().versione);

    r = await gdaauto.rispondi({ id: 2, type: "ponte/gdaauto/installa" });
    assert.equal(r.result.installata, true);
    assert.equal(r.result.nostra, true);
    assert.equal(r.result.serveRiavvio, true);
    for (const file of [
      "manifest.json",
      "__init__.py",
      "config_flow.py",
      "marche/__init__.py",
      "translations/it.json",
      "ORIGINE.json",
      FOGLIETTO,
    ])
      assert.ok(existsSync(join(destinazione, file)), file);
    assert.match(readFileSync(join(destinazione, FOGLIETTO), "utf8"), /GdAAuto/);
    assert.ok(
      chieste.chieste
        .filter((c) => c.type === "manifest/get")
        .every((c) => c.integration === "gdaauto"),
    );

    r = await gdaauto.rispondi({ id: 3, type: "ponte/gdaauto/avvia" });
    assert.equal(r.error.code, "non-caricata");
    assert.match(r.error.message, /GdAAuto/);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("una GdAAuto messa da HACS non si tocca", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    mkdirSync(destinazione, { recursive: true });
    writeFileSync(join(destinazione, "manifest.json"), '{"version":"0.6.0"}');
    const gdaauto = integrazioneGdaauto({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    const r = await gdaauto.rispondi({ id: 1, type: "ponte/gdaauto/installa" });
    assert.equal(r.error.code, "occupata");
    assert.match(r.error.message, /GdAAuto/);
    assert.equal(gdaauto.aggiornaSeNostra(), false);
    assert.equal(readFileSync(join(destinazione, "manifest.json"), "utf8"), '{"version":"0.6.0"}');
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

/* «Deve viaggiare nell'add-on, non aggiornamento separato.» */
const VOCE = { entry_id: "e1", domain: "gdaauto", title: "Saetta", state: "loaded" };

function diHacs(destinazione, versione = "0.7.1") {
  mkdirSync(destinazione, { recursive: true });
  writeFileSync(join(destinazione, "manifest.json"), JSON.stringify({ version: versione }));
  writeFileSync(join(destinazione, "vecchio.py"), "# un file che la copia nuova non ha\n");
}

test("una GdAAuto di HACS si prende in carico con un tasto: diventa nostra, le voci restano, serve un riavvio", async () => {
  const { casa, destinazione } = unaCartella();
  const ricordo = join(casa, "dati", "in-carico");
  try {
    diHacs(destinazione);
    const ha = unaCasa({ caricata: "0.7.1", voci: [VOCE] });
    const gdaauto = integrazioneGdaauto({
      casa: ha,
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
      ricordo,
    });
    assert.equal(gdaauto.riconosce("ponte/gdaauto/prendi"), true);
    let r = await gdaauto.rispondi({ id: 1, type: "ponte/gdaauto/stato" });
    assert.equal(r.result.nostra, false);
    assert.equal(r.result.siPrende, true);
    assert.equal(r.result.inCarico, false);
    assert.equal(r.result.versioneInstallata, "0.7.1");

    r = await gdaauto.rispondi({ id: 2, type: "ponte/gdaauto/prendi" });
    assert.equal(r.success, true);
    assert.equal(r.result.nostra, true);
    assert.equal(r.result.inCarico, true);
    assert.equal(r.result.versioneInstallata, manifest().version);
    assert.equal(r.result.serveRiavvio, true);
    /* Le voci non si toccano: il veicolo resta collegato. */
    assert.deepEqual(
      r.result.voci.map((v) => v.titolo),
      ["Saetta"],
    );
    assert.equal(existsSync(join(destinazione, FOGLIETTO)), true);
    assert.equal(existsSync(join(destinazione, "vecchio.py")), false);
    assert.equal(existsSync(ricordo), true);
    /* A Home Assistant non si e' chiesto di cambiare niente. */
    assert.deepEqual(
      ha.chieste.filter(
        (c) =>
          !["manifest/get", "config_entries/get", "config/entity_registry/list"].includes(c.type),
      ),
      [],
    );
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("presa in carico: se HACS la riscrive la si riprende, da sola", async () => {
  const { casa, destinazione } = unaCartella();
  const ricordo = join(casa, "dati", "in-carico");
  try {
    diHacs(destinazione);
    const gdaauto = integrazioneGdaauto({
      casa: unaCasa({ caricata: "0.7.1", voci: [VOCE] }),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
      ricordo,
    });
    gdaauto.prendi();
    /* Niente da fare finche' e' la nostra. */
    assert.equal(await gdaauto.riprendiSeInCarico(), false);
    /* HACS, «Aggiorna»: cartella rifatta, il foglietto non c'e' piu'. Una
     * piu' nuova di quella dell'add-on pero' non si riporta indietro
     * (`le-integrazioni-seguono-l-add-on.test.js`). */
    rmSync(destinazione, { recursive: true, force: true });
    diHacs(destinazione, "0.7.9");
    assert.equal(gdaauto.nostra, false);
    assert.equal(await gdaauto.riprendiSeInCarico(), true);
    assert.equal(gdaauto.nostra, true);
    assert.equal(
      JSON.parse(readFileSync(join(destinazione, "manifest.json"), "utf8")).version,
      manifest().version,
    );
    assert.equal(existsSync(join(destinazione, DA_RIAVVIARE)), true);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("presa in carico e poi tolta da HACS: con le voci si rimette, senza voci si dimentica", async () => {
  const { casa, destinazione } = unaCartella();
  const ricordo = join(casa, "dati", "in-carico");
  try {
    diHacs(destinazione);
    const ha = unaCasa({ caricata: "0.7.1", voci: [VOCE] });
    const gdaauto = integrazioneGdaauto({
      casa: ha,
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
      ricordo,
    });
    gdaauto.prendi();
    rmSync(destinazione, { recursive: true, force: true });
    assert.equal(await gdaauto.riprendiSeInCarico(), true);
    assert.equal(gdaauto.nostra, true);

    /* Chi la toglie davvero: via le voci, via la cartella. Non torna. */
    const senza = integrazioneGdaauto({
      casa: unaCasa({ caricata: "", voci: [] }),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
      ricordo,
    });
    rmSync(destinazione, { recursive: true, force: true });
    assert.equal(await senza.riprendiSeInCarico(), false);
    assert.equal(senza.installata, false);
    assert.equal(senza.inCarico, false);
    /* E da li' in poi una di HACS torna a non toccarsi. */
    diHacs(destinazione);
    assert.equal(await senza.riprendiSeInCarico(), false);
    assert.equal(senza.nostra, false);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("presa in carico e sparita mentre Home Assistant non risponde: non si decide niente", async () => {
  const { casa, destinazione } = unaCartella();
  const ricordo = join(casa, "dati", "in-carico");
  try {
    diHacs(destinazione);
    const muta = {
      async chiedi() {
        throw new Error("il filo e' giu'");
      },
    };
    const gdaauto = integrazioneGdaauto({
      casa: muta,
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
      ricordo,
    });
    gdaauto.prendi();
    rmSync(destinazione, { recursive: true, force: true });
    assert.equal(await gdaauto.riprendiSeInCarico(), false);
    assert.equal(gdaauto.installata, false);
    assert.equal(gdaauto.inCarico, true);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("la nostra segue l'add-on: un GdAAuto nuovo si ricopia, anche a pari numero", async () => {
  const { casa, destinazione } = unaCartella();
  const altra = mkdtempSync(join(tmpdir(), "gdaauto-sorgente-"));
  try {
    const gdaauto = integrazioneGdaauto({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    gdaauto.installa();
    assert.equal(gdaauto.aggiornaSeNostra(), false);
    cpSync(SORGENTE, altra, { recursive: true });
    writeFileSync(join(altra, "marche", "nuova.py"), "# una marca in piu'\n");
    writeFileSync(
      join(altra, "ORIGINE.json"),
      JSON.stringify({ ...origine(), impronta: impronta(altra) }),
    );
    const nuovo = integrazioneGdaauto({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: altra,
      destinazione,
    });
    assert.equal(nuovo.aggiornaSeNostra(), true);
    assert.ok(existsSync(join(destinazione, "marche", "nuova.py")));
    assert.ok(existsSync(join(destinazione, FOGLIETTO)));
    assert.ok(existsSync(join(destinazione, DA_RIAVVIARE)));
    assert.equal(nuovo.aggiornaSeNostra(), false);
  } finally {
    rmSync(casa, { recursive: true, force: true });
    rmSync(altra, { recursive: true, force: true });
  }
});

test("dalle commissioni: chi amministra si', un ospite no, e senza di lei non si conosce", async () => {
  const commissioni = new Commissioni({ casa: unaCasa(), registro: ZITTO });
  const chiedi = (chi) => commissioni.rispondi({ id: 9, type: "ponte/gdaauto/stato" }, chi);
  let r = await chiedi({ chiChiede: "u1", puoAmministrare: true });
  assert.equal(r.error.code, "unknown_command");
  commissioni.gdaauto = integrazioneGdaauto({
    casa: unaCasa(),
    registro: ZITTO,
    sorgente: SORGENTE,
    destinazione: join(tmpdir(), "non-c-e", "gdaauto"),
  });
  r = await chiedi({ chiChiede: "u1", puoAmministrare: false });
  assert.equal(r.error.code, "unauthorized");
  r = await chiedi({ chiChiede: "u1", puoAmministrare: true, ospite: { nome: "Zio" } });
  assert.equal(r.error.code, "unauthorized");
  r = await chiedi({ chiChiede: "u1", puoAmministrare: true, dalTelefono: false });
  assert.equal(r.success, true);
  assert.equal(r.result.portata, true);
  assert.equal(COMANDI_GDAAUTO.length, 8);
});
