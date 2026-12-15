/* La centrale Tecnoalarm dal Config della Sicurezza.
 *
 * «Inserisci la possibilita' di aggiungere l'integrazione direttamente dal
 * config della sicurezza: aggiungi centrale Tecnoalarm.» Qui una casa finta
 * che risponde come Home Assistant, una cartella `custom_components` finta, e
 * l'integrazione vera che l'add-on porta con se'. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  CentraleTecnoalarm,
  COMANDI_ANTIFURTO,
  FOGLIETTO,
  centraleAntifurto,
} from "../src/centrale-tecnoalarm.js";
import { Commissioni } from "../src/commissioni.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const SORGENTE = join(QUI, "..", "integrazioni", "tecnoalarm");
const ZITTO = { info() {}, attenzione() {}, errore() {} };
const VOCE = "01JTECNOALARM0000000000000";
const FLUSSO = "f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6";

function unaCasa({ caricata = "", voci = [], entita = [] } = {}) {
  const chieste = [];
  const api = [];
  return {
    chieste,
    apiChieste: api,
    caricata,
    async chiedi(c) {
      chieste.push(c);
      if (c.type === "manifest/get") {
        if (!this.caricata) throw new Error("Integration not found");
        return { domain: "tecnoalarm", version: this.caricata };
      }
      if (c.type === "config_entries/get") return voci;
      if (c.type === "config/entity_registry/list") return entita;
      if (c.type === "frontend/get_translations")
        return {
          resources: { "component.tecnoalarm.config.step.user.title": "Collega la centrale" },
        };
      if (c.type === "call_service") return null;
      throw new Error(`domanda inattesa ${c.type}`);
    },
    async api(metodo, percorso, corpo) {
      api.push({ metodo, percorso, corpo });
      if (metodo === "POST" && percorso === "config/config_entries/flow")
        return {
          type: "form",
          flow_id: FLUSSO,
          handler: "tecnoalarm",
          step_id: "user",
          data_schema: [],
        };
      if (metodo === "POST" && percorso === `config/config_entries/flow/${FLUSSO}`)
        return {
          type: "create_entry",
          flow_id: FLUSSO,
          handler: "tecnoalarm",
          title: "Tecnoalarm TP42",
          result: { entry_id: VOCE },
        };
      if (metodo === "DELETE") return null;
      throw new Error(`api inattesa ${metodo} ${percorso}`);
    },
  };
}

function unaCartella() {
  const casa = mkdtempSync(join(tmpdir(), "tecnoalarm-"));
  return { casa, destinazione: join(casa, "custom_components", "tecnoalarm") };
}

const versioneDellAddOn = () =>
  JSON.parse(readFileSync(join(SORGENTE, "manifest.json"), "utf8")).version;

test("l'add-on porta l'integrazione, ma in casa non c'e' finche' non la si chiede", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    const centrale = new CentraleTecnoalarm({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    assert.equal(centrale.aggiornaSeNostra(), false);
    assert.equal(existsSync(destinazione), false);
    const stato = await centrale.stato();
    assert.equal(stato.portata, true);
    assert.equal(stato.versione, versioneDellAddOn());
    /* La Tecnoalarm e' una marca sola: non ha un elenco da dire. */
    assert.deepEqual(stato.marche, []);
    assert.equal(stato.installata, false);
    assert.equal(stato.caricata, false);
    assert.equal(stato.serveRiavvio, false);
    assert.deepEqual(stato.voci, []);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("installarla la copia col foglietto, e la prima volta serve un riavvio", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    const centrale = new CentraleTecnoalarm({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    const r = await centrale.rispondi({ id: 1, type: "ponte/tecnoalarm/installa" });
    assert.equal(r.success, true);
    assert.equal(r.result.installata, true);
    assert.equal(r.result.nostra, true);
    assert.equal(r.result.serveRiavvio, true);
    for (const file of [
      "manifest.json",
      "__init__.py",
      "protocollo.py",
      "translations/it.json",
      FOGLIETTO,
    ])
      assert.ok(existsSync(join(destinazione, file)), file);
    assert.equal(existsSync(join(destinazione, "__pycache__")), false);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("una cartella tecnoalarm che non e' nostra non si tocca", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    mkdirSync(destinazione, { recursive: true });
    writeFileSync(join(destinazione, "manifest.json"), '{"domain":"tecnoalarm","version":"9.9.9"}');
    const centrale = new CentraleTecnoalarm({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    const r = await centrale.rispondi({ id: 2, type: "ponte/tecnoalarm/installa" });
    assert.equal(r.success, false);
    assert.equal(r.error.code, "occupata");
    assert.match(r.error.message, /un'altra integrazione Tecnoalarm/);
    assert.equal(centrale.aggiornaSeNostra(), false);
    assert.equal(
      JSON.parse(readFileSync(join(destinazione, "manifest.json"), "utf8")).version,
      "9.9.9",
    );
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("la nostra si tiene al passo con l'add-on", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    const centrale = new CentraleTecnoalarm({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    centrale.installa();
    writeFileSync(join(destinazione, "manifest.json"), '{"domain":"tecnoalarm","version":"0.0.1"}');
    writeFileSync(join(destinazione, "vecchio.py"), "# tolto da una versione nuova\n");
    assert.equal(centrale.aggiornaSeNostra(), true);
    assert.equal(
      JSON.parse(readFileSync(join(destinazione, "manifest.json"), "utf8")).version,
      versioneDellAddOn(),
    );
    assert.equal(existsSync(join(destinazione, "vecchio.py")), false);
    assert.equal(centrale.aggiornaSeNostra(), false);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("la procedura parte solo se Home Assistant l'ha caricata, e solo per tecnoalarm", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    const finta = unaCasa();
    const centrale = new CentraleTecnoalarm({
      casa: finta,
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    centrale.installa();
    let r = await centrale.rispondi({ id: 3, type: "ponte/tecnoalarm/avvia", handler: "shelly" });
    assert.equal(r.success, false);
    assert.equal(r.error.code, "non-caricata");

    finta.caricata = versioneDellAddOn();
    r = await centrale.rispondi({
      id: 4,
      type: "ponte/tecnoalarm/avvia",
      handler: "shelly",
      lingua: "it",
    });
    assert.equal(r.success, true);
    assert.equal(r.result.tipo, "form");
    assert.equal(r.result.parole["step.user.title"], "Collega la centrale");
    /* Il gestore lo decide il ponte, non chi chiede. */
    assert.deepEqual(finta.apiChieste[0], {
      metodo: "POST",
      percorso: "config/config_entries/flow",
      corpo: { handler: "tecnoalarm", show_advanced_options: false },
    });

    r = await centrale.rispondi({
      id: 5,
      type: "ponte/tecnoalarm/passo",
      flow_id: "a1b2c3d4e5f6",
      dati: {},
    });
    assert.equal(r.error.code, "not_found");

    const dati = { host: "192.168.1.50", port: 10001, passphrase: "x", codice: "123456" };
    r = await centrale.rispondi({ id: 6, type: "ponte/tecnoalarm/passo", flow_id: FLUSSO, dati });
    assert.equal(r.success, true);
    assert.equal(r.result.tipo, "create_entry");
    assert.equal(r.result.voce, VOCE);
    assert.deepEqual(finta.apiChieste[1].corpo, dati);
    /* Finita, non si risponde piu'. */
    r = await centrale.rispondi({ id: 7, type: "ponte/tecnoalarm/passo", flow_id: FLUSSO, dati });
    assert.equal(r.error.code, "not_found");
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("lo stato dice le centrali collegate, il loro pannello e le zone col loro genere", async () => {
  const finta = unaCasa({
    caricata: "0.1.0",
    voci: [
      { entry_id: VOCE, domain: "tecnoalarm", title: "Tecnoalarm TP42", state: "loaded" },
      { entry_id: "altra000000", domain: "met", title: "Meteo", state: "loaded" },
    ],
    entita: [
      {
        entity_id: "alarm_control_panel.tecnoalarm_tp42",
        platform: "tecnoalarm",
        config_entry_id: VOCE,
        unique_id: `${VOCE}_centrale`,
      },
      {
        entity_id: "alarm_control_panel.tecnoalarm_tp42_totale",
        platform: "tecnoalarm",
        config_entry_id: VOCE,
        unique_id: `${VOCE}_programma_0`,
      },
      {
        entity_id: "binary_sensor.tecnoalarm_tp42_porta_ingresso",
        platform: "tecnoalarm",
        config_entry_id: VOCE,
        unique_id: `${VOCE}_zona_0`,
        original_device_class: "door",
      },
      {
        entity_id: "binary_sensor.tecnoalarm_tp42_ir_soggiorno",
        platform: "tecnoalarm",
        config_entry_id: VOCE,
        unique_id: `${VOCE}_zona_2`,
        original_device_class: "motion",
      },
      {
        entity_id: "binary_sensor.tecnoalarm_tp42_cantina",
        platform: "tecnoalarm",
        config_entry_id: VOCE,
        unique_id: `${VOCE}_zona_9`,
        original_device_class: null,
        device_class: "window",
      },
      {
        entity_id: "binary_sensor.tecnoalarm_tp42_zona_7",
        platform: "tecnoalarm",
        config_entry_id: VOCE,
        unique_id: `${VOCE}_zona_6`,
        disabled_by: "integration",
      },
      {
        entity_id: "binary_sensor.tecnoalarm_tp42_fumo",
        platform: "tecnoalarm",
        config_entry_id: VOCE,
        unique_id: `${VOCE}_zona_4`,
        original_device_class: "smoke",
      },
      {
        entity_id: "binary_sensor.tecnoalarm_tp42_ufficio",
        platform: "tecnoalarm",
        config_entry_id: VOCE,
        unique_id: `${VOCE}_zona_11`,
        original_device_class: null,
      },
    ],
  });
  const centrale = new CentraleTecnoalarm({
    casa: finta,
    registro: ZITTO,
    sorgente: SORGENTE,
    destinazione: "/non/esiste",
  });
  const stato = await centrale.stato();
  assert.deepEqual(stato.voci, [
    { id: VOCE, titolo: "Tecnoalarm TP42", stato: "loaded", disattivata: false },
  ]);
  assert.deepEqual(stato.centrali, [
    { voce: VOCE, entity_id: "alarm_control_panel.tecnoalarm_tp42" },
  ]);
  assert.deepEqual(
    stato.zone.map((z) => [z.entity_id, z.genere]),
    [
      ["binary_sensor.tecnoalarm_tp42_porta_ingresso", "ingresso"],
      ["binary_sensor.tecnoalarm_tp42_ir_soggiorno", "zona"],
      /* Il «Mostra come» di chi abita vince su quello che ha indovinato l'integrazione. */
      ["binary_sensor.tecnoalarm_tp42_cantina", "ingresso"],
      /* Ogni altra zona della centrale e' una zona: anche il fumo, anche
       * quella che dal nome non si capisce cosa sia. */
      ["binary_sensor.tecnoalarm_tp42_fumo", "zona"],
      ["binary_sensor.tecnoalarm_tp42_ufficio", "zona"],
    ],
  );
});

test("dalle commissioni: chi amministra, anche dalla plancia e senza Premium; un ospite no", async () => {
  const { casa, destinazione } = unaCartella();
  try {
    const commissioni = new Commissioni({ casa: unaCasa(), registro: ZITTO });
    commissioni.tecnoalarm = new CentraleTecnoalarm({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE,
      destinazione,
    });
    const chiedi = (chi) => commissioni.rispondi({ id: 9, type: "ponte/tecnoalarm/stato" }, chi);

    let r = await chiedi({ chiChiede: "u1", puoAmministrare: false });
    assert.equal(r.error.code, "unauthorized");
    r = await chiedi({ chiChiede: "u1", puoAmministrare: true, ospite: { nome: "Zio" } });
    assert.equal(r.error.code, "unauthorized");
    r = await chiedi({ chiChiede: "", puoAmministrare: true });
    assert.equal(r.success, false);
    r = await chiedi({ chiChiede: "u1", puoAmministrare: true, dalTelefono: false });
    assert.equal(r.success, true);
    assert.equal(r.result.portata, true);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("riavviare passa dagli aggiornamenti, come il tasto di Home Assistant", async () => {
  let riavviata = false;
  const centrale = new CentraleTecnoalarm({
    casa: unaCasa(),
    registro: ZITTO,
    sorgente: SORGENTE,
    aggiornamenti: {
      async riavvia() {
        riavviata = true;
        return { avviato: true };
      },
    },
  });
  const r = await centrale.rispondi({ id: 10, type: "ponte/tecnoalarm/riavvia" });
  assert.deepEqual(r.result, { avviato: true });
  assert.equal(riavviata, true);
});

/* ─── Le centrali delle altre marche ───────────────────────────────────────
 *
 * «Fai integrazioni nostre.» La seconda integrazione nostra
 * (`integrazioni/gdahome_antifurto`) arriva in casa per la stessa strada, con
 * le sue porte (`ponte/antifurto/*`) e la sua cartella. */
const SORGENTE_ANTIFURTO = join(QUI, "..", "integrazioni", "gdahome_antifurto");
const VOCE_ELMAX = "01JELMAX000000000000000000";

function unaCartellaAntifurto() {
  const casa = mkdtempSync(join(tmpdir(), "antifurto-"));
  return { casa, destinazione: join(casa, "custom_components", "gdahome_antifurto") };
}

test("le altre marche: si porta, si installa nella sua cartella e non tocca la Tecnoalarm", async () => {
  const { casa, destinazione } = unaCartellaAntifurto();
  try {
    const chieste = unaCasa();
    const centrale = centraleAntifurto({
      casa: chieste,
      registro: ZITTO,
      sorgente: SORGENTE_ANTIFURTO,
      destinazione,
    });
    /* Le sue porte, e solo quelle. */
    assert.equal(centrale.riconosce("ponte/antifurto/stato"), true);
    assert.equal(centrale.riconosce("ponte/tecnoalarm/stato"), false);
    let r = await centrale.rispondi({ id: 1, type: "ponte/tecnoalarm/stato" });
    assert.equal(r.error.code, "unknown_command");

    r = await centrale.rispondi({ id: 2, type: "ponte/antifurto/stato" });
    assert.equal(r.result.portata, true);
    assert.equal(r.result.installata, false);
    assert.equal(
      r.result.versione,
      JSON.parse(readFileSync(join(SORGENTE_ANTIFURTO, "manifest.json"), "utf8")).version,
    );

    /* Le marche che porta, nella lingua di chi guarda. */
    assert.ok(r.result.marche.some((nome) => /^Elmax \(in rete di casa/.test(nome)));
    const inInglese = await centrale.rispondi({
      id: 2,
      type: "ponte/antifurto/stato",
      lingua: "en",
    });
    assert.ok(inInglese.result.marche.some((nome) => /^Elmax \(local network/.test(nome)));
    /* Una lingua che l'integrazione non ha: in inglese. */
    const inTedesco = await centrale.rispondi({
      id: 2,
      type: "ponte/antifurto/stato",
      lingua: "de",
    });
    assert.deepEqual(inTedesco.result.marche, inInglese.result.marche);

    r = await centrale.rispondi({ id: 3, type: "ponte/antifurto/installa" });
    assert.equal(r.result.installata, true);
    assert.equal(r.result.nostra, true);
    assert.equal(r.result.serveRiavvio, true);
    for (const file of [
      "manifest.json",
      "__init__.py",
      "modello.py",
      "marche/__init__.py",
      "marche/elmax.py",
      "translations/it.json",
      "LICENZE-DI-RIFERIMENTO.txt",
      FOGLIETTO,
    ])
      assert.ok(existsSync(join(destinazione, file)), file);
    assert.equal(existsSync(join(destinazione, "__pycache__")), false);
    assert.equal(existsSync(join(casa, "custom_components", "tecnoalarm")), false);
    /* A Home Assistant si chiede della sua integrazione, non della Tecnoalarm. */
    assert.ok(
      chieste.chieste
        .filter((c) => c.type === "manifest/get")
        .every((c) => c.integration === "gdahome_antifurto"),
    );

    /* Finche' Home Assistant non l'ha caricata la procedura non parte, e lo
     * dice col suo nome. */
    r = await centrale.rispondi({ id: 4, type: "ponte/antifurto/avvia" });
    assert.equal(r.error.code, "non-caricata");
    assert.match(r.error.message, /GdAHome Antifurto/);
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("le altre marche: una cartella che non e' nostra non si tocca", async () => {
  const { casa, destinazione } = unaCartellaAntifurto();
  try {
    mkdirSync(destinazione, { recursive: true });
    writeFileSync(join(destinazione, "manifest.json"), '{"version":"9.9.9"}');
    const centrale = centraleAntifurto({
      casa: unaCasa(),
      registro: ZITTO,
      sorgente: SORGENTE_ANTIFURTO,
      destinazione,
    });
    assert.equal(centrale.aggiornaSeNostra(), false);
    const r = await centrale.rispondi({ id: 1, type: "ponte/antifurto/installa" });
    assert.equal(r.error.code, "occupata");
    assert.match(r.error.message, /custom_components\/gdahome_antifurto/);
    assert.equal(readFileSync(join(destinazione, "manifest.json"), "utf8"), '{"version":"9.9.9"}');
  } finally {
    rmSync(casa, { recursive: true, force: true });
  }
});

test("le altre marche: lo stato dice il pannello della centrale e le zone col loro genere", async () => {
  const entita = [
    {
      entity_id: "alarm_control_panel.centrale_di_prova",
      platform: "gdahome_antifurto",
      config_entry_id: VOCE_ELMAX,
      unique_id: `${VOCE_ELMAX}_centrale`,
    },
    {
      entity_id: "binary_sensor.centrale_di_prova_finestra_cucina",
      platform: "gdahome_antifurto",
      config_entry_id: VOCE_ELMAX,
      unique_id: `${VOCE_ELMAX}_zona_1`,
      original_device_class: "window",
    },
    {
      entity_id: "binary_sensor.centrale_di_prova_ir_soggiorno",
      platform: "gdahome_antifurto",
      config_entry_id: VOCE_ELMAX,
      unique_id: `${VOCE_ELMAX}_zona_2`,
      original_device_class: "motion",
    },
    /* Una Tecnoalarm nella stessa casa: non e' sua. */
    {
      entity_id: "alarm_control_panel.tecnoalarm_tp42",
      platform: "tecnoalarm",
      config_entry_id: VOCE,
      unique_id: `${VOCE}_centrale`,
    },
  ];
  const voci = [
    {
      entry_id: VOCE_ELMAX,
      domain: "gdahome_antifurto",
      title: "Elmax Video Box",
      state: "loaded",
    },
    { entry_id: VOCE, domain: "tecnoalarm", title: "Tecnoalarm TP42", state: "loaded" },
  ];
  const centrale = centraleAntifurto({
    casa: unaCasa({ caricata: "0.1.0", voci, entita }),
    registro: ZITTO,
    sorgente: SORGENTE_ANTIFURTO,
    destinazione: join(tmpdir(), "non-c-e", "gdahome_antifurto"),
  });
  const stato = await centrale.stato();
  assert.deepEqual(stato.voci, [
    { id: VOCE_ELMAX, titolo: "Elmax Video Box", stato: "loaded", disattivata: false },
  ]);
  assert.deepEqual(stato.centrali, [
    { voce: VOCE_ELMAX, entity_id: "alarm_control_panel.centrale_di_prova" },
  ]);
  assert.deepEqual(
    stato.zone.map((z) => [z.entity_id, z.genere]),
    [
      ["binary_sensor.centrale_di_prova_finestra_cucina", "ingresso"],
      ["binary_sensor.centrale_di_prova_ir_soggiorno", "zona"],
    ],
  );
});

test("le altre marche dalle commissioni: chi amministra si', un ospite no, e senza di lei non si conosce", async () => {
  const commissioni = new Commissioni({ casa: unaCasa(), registro: ZITTO });
  const chiedi = (chi) => commissioni.rispondi({ id: 9, type: "ponte/antifurto/stato" }, chi);
  /* Un ponte che non l'ha: la porta non c'e'. */
  let r = await chiedi({ chiChiede: "u1", puoAmministrare: true });
  assert.equal(r.error.code, "unknown_command");
  commissioni.antifurto = centraleAntifurto({
    casa: unaCasa(),
    registro: ZITTO,
    sorgente: SORGENTE_ANTIFURTO,
    destinazione: join(tmpdir(), "non-c-e", "gdahome_antifurto"),
  });
  r = await chiedi({ chiChiede: "u1", puoAmministrare: false });
  assert.equal(r.error.code, "unauthorized");
  r = await chiedi({ chiChiede: "u1", puoAmministrare: true, ospite: { nome: "Zio" } });
  assert.equal(r.error.code, "unauthorized");
  r = await chiedi({ chiChiede: "u1", puoAmministrare: true, dalTelefono: false });
  assert.equal(r.success, true);
  assert.equal(r.result.portata, true);
  assert.equal(COMANDI_ANTIFURTO.length, 7);
});
