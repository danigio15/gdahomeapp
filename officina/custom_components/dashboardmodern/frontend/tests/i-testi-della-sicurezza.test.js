/* «Ho in Home Assistant due sensori che restituiscono una stringa di testo:
 * uno con lo stato del sistema di sicurezza, uno con le anomalie. Vorrei
 * vedere le scritte piccole che scorrono nella Home, e vederle anche nella
 * sezione Sicurezza» (#472).
 *
 * La regola che conta e' una sola: quando una frase DICE qualcosa. In
 * Sicurezza la riga c'e' sempre e si colora quando dice qualcosa; in Home
 * c'e' solo allora. Sbagliare in un verso vuol dire una scritta che scorre per
 * sempre per dire «Nessuna anomalia»; sbagliare nell'altro vuol dire
 * un'anomalia che non si vede, che e' il guasto peggiore dei due.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import {
  CHIAVE_TESTI_SICUREZZA,
  FRASI_NEUTRE,
  QUANTI_TESTI,
  TIPI_DI_TESTO,
  anomaliaInHome,
  ceQualcheTesto,
  didascaliaDeiTesti,
  eNeutro,
  entitaDeiTesti,
  fraseDaConfrontare,
  letturaDeiTesti,
  letturaDelTesto,
  normalizzaTestiDellaSicurezza,
  testiPerLaHome,
} from "../src/core/testi-della-sicurezza.js";
import { CONFIG_KEYS } from "../src/core/chiavi-di-configurazione.js";
import {
  daQuantoECambiato,
  riquadroDeiTesti,
  rigaDelTestoInHome,
  righeDaOffrire,
  schedaDeiTestiMarkup,
} from "../src/sections/testi-della-sicurezza-section.js";

const leggi = (quale) => readFileSync(new URL(quale, import.meta.url), "utf8");

const ADESSO = Date.parse("2026-11-22T10:00:00Z");
const stato = (state, extra = {}) => ({
  state,
  attributes: { friendly_name: "Anomalie centrale" },
  last_changed: "2026-11-22T09:55:00Z",
  last_updated: "2026-11-22T09:59:00Z",
  ...extra,
});

test("la frase si confronta senza maiuscole, accenti e punteggiatura", () => {
  assert.equal(fraseDaConfrontare("  Nessuna   ANOMALIA. "), "nessuna anomalia");
  assert.equal(fraseDaConfrontare("Tutto OK!"), "tutto ok");
  assert.equal(fraseDaConfrontare("tutto-ok"), "tutto ok");
  assert.equal(fraseDaConfrontare("Normalità"), "normalita");
  assert.equal(fraseDaConfrontare("Nessùna anomalìa"), "nessuna anomalia");
  assert.equal(fraseDaConfrontare(null), "");
  assert.equal(fraseDaConfrontare(undefined), "");
});

test("le frasi tranquille sono neutre, comunque siano scritte", () => {
  for (const frase of [
    "",
    "   ",
    "unknown",
    "unavailable",
    "none",
    "None",
    "null",
    "OK",
    "ok.",
    "Nessuna",
    "Nessuna anomalia",
    "NESSUNA ANOMALIA!",
    "Normale",
    "Tutto OK",
    "tutto ok :)",
    "No anomalie",
    "no problems",
    "No Problems.",
    /* Quelle che la scheda in inglese promette di non mostrare. */
    "Normal",
    "No faults",
    "No fault.",
    "No anomalies",
    "All OK",
  ])
    assert.equal(eNeutro(frase), true, `«${frase}» deve essere neutro`);
  /* L'elenco e' scritto gia' ripulito: una voce scritta con una maiuscola o
   * un punto non si incontrerebbe mai col testo confrontato. */
  for (const frase of FRASI_NEUTRE) assert.equal(fraseDaConfrontare(frase), frase);
});

test("quello che non e' nell'elenco e' una notizia", () => {
  for (const frase of [
    "Batteria scarica sirena esterna",
    "Inserito parziale, zona 3 esclusa",
    "Anomalia linea telefonica",
    "Nessuna rete",
    "OK, ma porta garage aperta",
    "No",
    "Guasto",
    "Fault zone 3",
    "Not normal",
  ])
    assert.equal(eNeutro(frase), false, `«${frase}» non deve essere neutro`);
});

test("la configurazione: quattro righe al massimo, entita' vere, senza doppioni", () => {
  assert.equal(CHIAVE_TESTI_SICUREZZA, "cd_testi_sicurezza");
  assert.equal(QUANTI_TESTI, 4);
  assert.deepEqual(TIPI_DI_TESTO, ["stato", "anomalie"]);
  assert.deepEqual(normalizzaTestiDellaSicurezza(null), { righe: [], home: true });
  assert.deepEqual(normalizzaTestiDellaSicurezza("boh"), { righe: [], home: true });
  const config = normalizzaTestiDellaSicurezza({
    righe: [
      { entity: " sensor.stato_allarme ", etichetta: "  Stato allarme " },
      { entity: "sensor.stato_allarme", etichetta: "doppione" },
      { entity: "non un'entita" },
      { entity: "" },
      { entity: "input_text.anomalie" },
      { entity: "sensor.terzo", tipo: "stato" },
      { entity: "sensor.quarto", tipo: "boh" },
      { entity: "sensor.quinto" },
    ],
  });
  assert.deepEqual(config, {
    righe: [
      { entity: "sensor.stato_allarme", etichetta: "Stato allarme", tipo: "anomalie" },
      { entity: "input_text.anomalie", etichetta: "", tipo: "anomalie" },
      { entity: "sensor.terzo", etichetta: "", tipo: "stato" },
      /* Un tipo che non si conosce e' «anomalie»: e' come si comportavano
       * le righe salvate prima che il tipo esistesse. */
      { entity: "sensor.quarto", etichetta: "", tipo: "anomalie" },
    ],
    home: true,
  });
  assert.equal(ceQualcheTesto(config), true);
  assert.equal(ceQualcheTesto(normalizzaTestiDellaSicurezza({})), false);
  assert.deepEqual(entitaDeiTesti(config), [
    "sensor.stato_allarme",
    "input_text.anomalie",
    "sensor.terzo",
    "sensor.quarto",
  ]);
});

test("la Home si spegne solo con un no scritto", () => {
  for (const home of [undefined, null, true, "si", 0])
    assert.equal(normalizzaTestiDellaSicurezza({ home }).home, true, `${home} deve accendere`);
  assert.equal(normalizzaTestiDellaSicurezza({ home: false }).home, false);
});

test("l'etichetta ha un tetto, e un elenco nudo di entita' vale come righe", () => {
  const lunga = "x".repeat(90);
  const config = normalizzaTestiDellaSicurezza({
    righe: [{ entity: "sensor.a", etichetta: lunga }],
  });
  assert.equal(config.righe[0].etichetta.length, 40);
  assert.deepEqual(normalizzaTestiDellaSicurezza(["sensor.a", "sensor.b"]).righe, [
    { entity: "sensor.a", etichetta: "", tipo: "anomalie" },
    { entity: "sensor.b", etichetta: "", tipo: "anomalie" },
  ]);
});

test("la lettura: avviso, neutro, muto, e da quando e' cambiato", () => {
  const riga = { entity: "sensor.anomalie", etichetta: "" };
  const avviso = letturaDelTesto(riga, stato("Batteria scarica sirena"));
  assert.deepEqual(avviso, {
    entity: "sensor.anomalie",
    etichetta: "Anomalie centrale",
    testo: "Batteria scarica sirena",
    tipo: "anomalie",
    stato: "avviso",
    /* `last_changed`, non `last_updated`: un attributo che si muove non
     * cambia la frase. */
    da: Date.parse("2026-11-22T09:55:00Z"),
  });
  assert.equal(letturaDelTesto(riga, stato("Nessuna anomalia")).stato, "neutro");
  assert.equal(letturaDelTesto(riga, stato("")).stato, "neutro");
  assert.equal(letturaDelTesto(riga, stato("none")).stato, "neutro");
  /* Un sensore che non risponde non e' un sensore che dice «tutto ok». */
  assert.equal(letturaDelTesto(riga, stato("unavailable")).stato, "muto");
  assert.equal(letturaDelTesto(riga, stato("unknown")).stato, "muto");
  assert.equal(letturaDelTesto(riga, stato("unknown")).testo, "");
  assert.equal(letturaDelTesto(riga, undefined).stato, "muto");
  /* L'etichetta scritta vince sul nome di Home Assistant, e senza nessuno
   * dei due resta l'entita'. */
  assert.equal(
    letturaDelTesto({ ...riga, etichetta: "Anomalie" }, stato("x")).etichetta,
    "Anomalie",
  );
  assert.equal(letturaDelTesto(riga, undefined).etichetta, "sensor.anomalie");
  assert.equal(letturaDelTesto(riga, { state: "x" }).da, null);
});

test("in Home vanno solo i testi che dicono qualcosa, e solo se la Home li vuole", () => {
  const states = {
    "sensor.stato_allarme": stato("Nessuna anomalia"),
    "sensor.anomalie": stato("Batteria scarica sirena esterna"),
  };
  const config = normalizzaTestiDellaSicurezza({
    righe: [
      { entity: "sensor.stato_allarme" },
      { entity: "sensor.anomalie", etichetta: "Anomalie" },
    ],
  });
  assert.equal(letturaDeiTesti(config, states).length, 2);
  assert.deepEqual(
    testiPerLaHome(config, states).map((lettura) => lettura.entity),
    ["sensor.anomalie"],
  );
  assert.deepEqual(testiPerLaHome({ ...config, home: false }, states), []);
  /* Muto non va in Home: «non disponibile» e' un avviso sul sensore, non
   * sulla casa. */
  assert.deepEqual(testiPerLaHome(config, { "sensor.anomalie": stato("unavailable") }), []);
});

test("lo stato dell'impianto e' una notizia, non un avviso", () => {
  const riga = { entity: "sensor.stato_allarme", etichetta: "Stato", tipo: "stato" };
  assert.equal(letturaDelTesto(riga, stato("Inserito parziale")).stato, "info");
  /* «Normale» detto dalla centrale e' la risposta a «com'e' la casa»: per
   * lo stato non vale l'elenco dei neutri. */
  assert.equal(letturaDelTesto(riga, stato("Normale")).stato, "info");
  assert.equal(letturaDelTesto(riga, stato("")).stato, "neutro");
  assert.equal(letturaDelTesto(riga, stato("none")).stato, "neutro");
  assert.equal(letturaDelTesto(riga, stato("unavailable")).stato, "muto");
  assert.equal(letturaDelTesto(riga, stato("x")).tipo, "stato");
});

test("lo stato va nella tessera, e sotto il meteo solo se la tessera non c'e'", () => {
  const states = {
    "sensor.stato_allarme": stato("Inserito parziale"),
    "sensor.anomalie": stato("Batteria scarica sirena esterna"),
  };
  const config = normalizzaTestiDellaSicurezza({
    righe: [
      { entity: "sensor.stato_allarme", tipo: "stato" },
      { entity: "sensor.anomalie", etichetta: "Anomalie" },
    ],
  });
  assert.deepEqual(
    testiPerLaHome(config, states, { conLaTessera: true }).map((lettura) => lettura.entity),
    ["sensor.anomalie"],
  );
  assert.deepEqual(
    testiPerLaHome(config, states).map((lettura) => lettura.entity),
    ["sensor.stato_allarme", "sensor.anomalie"],
  );
  /* La didascalia della tessera: lo stato com'e', l'anomalia con la sua
   * etichetta davanti. */
  assert.equal(
    didascaliaDeiTesti(config, states),
    "Inserito parziale · Anomalie: Batteria scarica sirena esterna",
  );
  /* Le anomalie tranquille non ci sono, e senza niente da dire e' vuota. */
  assert.equal(
    didascaliaDeiTesti(config, { ...states, "sensor.anomalie": stato("Nessuna anomalia") }),
    "Inserito parziale",
  );
  assert.equal(didascaliaDeiTesti(config, {}), "");
  assert.equal(didascaliaDeiTesti({ ...config, home: false }, states), "");
});

test("un'anomalia che la Home dice colora la tessera; lo stato, un «OK» e un muto no", () => {
  const config = normalizzaTestiDellaSicurezza({
    righe: [
      { entity: "sensor.stato_allarme", tipo: "stato" },
      { entity: "sensor.anomalie", etichetta: "Anomalie" },
    ],
  });
  const con = (anomalie) => ({
    "sensor.stato_allarme": stato("Inserito parziale"),
    "sensor.anomalie": stato(anomalie),
  });
  assert.equal(anomaliaInHome(config, con("Batteria scarica sirena esterna")), true);
  assert.equal(anomaliaInHome(config, con("Nessuna anomalia")), false);
  assert.equal(anomaliaInHome(config, con("OK")), false);
  assert.equal(anomaliaInHome(config, con("unavailable")), false);
  assert.equal(anomaliaInHome(config, {}), false);
  /* «Mostra in Home» spento: in Home non si dice, e allora non si colora. */
  assert.equal(
    anomaliaInHome({ ...config, home: false }, con("Batteria scarica sirena esterna")),
    false,
  );
  /* La tessera: ambra con l'anomalia, rossa solo con l'allarme. */
  const home = leggi("../src/sections/home-widgets-section.js");
  assert.match(home, /accent: triggered \? "#e11d48" : anomalia \? "#f59e0b" : "#10b981",/);
  assert.match(home, /alert: triggered \|\| anomalia,/);
});

test("la tessera Sicurezza dice i testi nella didascalia, e lo scattato li scavalca", () => {
  const home = leggi("../src/sections/home-widgets-section.js");
  assert.match(home, /caption: suona \? didascaliaDelloScattato\(scattato, states\) : testi,/);
  /* Letti una volta sola, per la didascalia e per il colore (#665). */
  assert.match(
    home,
    /const scritti = normalizzaTestiDellaSicurezza\(readJson\(CHIAVE_TESTI_SICUREZZA, \{\}\)\);/,
  );
  assert.match(home, /testi = didascaliaDeiTesti\(scritti, states\);/);
});

test("la scelta viaggia con la configurazione", () => {
  /* Scelte dal computer, le anomalie devono comparire anche sul tablet: e
   * senza stare nell'elenco il cancello degli stati non lascerebbe passare i
   * loro cambi. */
  assert.ok(CONFIG_KEYS.includes(CHIAVE_TESTI_SICUREZZA));
});

test("il riquadro in Sicurezza: tutte le righe, la frase per intero, l'avviso colorato", () => {
  const letture = [
    letturaDelTesto({ entity: "sensor.stato_allarme", etichetta: "Stato" }, stato("Normale")),
    letturaDelTesto(
      { entity: "sensor.anomalie", etichetta: "Anomalie" },
      stato("Batteria scarica <sirena> & co"),
    ),
    letturaDelTesto({ entity: "sensor.muto", etichetta: "Muto" }, stato("unavailable")),
  ];
  const markup = riquadroDeiTesti(letture, ADESSO);
  assert.equal((markup.match(/class="dm-sec-testo"/g) || []).length, 3);
  assert.match(markup, /data-stato="neutro"[\s\S]*Normale/);
  assert.match(markup, /data-stato="avviso"[\s\S]*Batteria scarica &lt;sirena&gt; &amp; co/);
  assert.match(markup, /data-stato="muto"[\s\S]*Non disponibile/);
  assert.match(markup, /Cambiato 5 minuti fa/);
  /* Il testo viene da fuori: niente di quello che scrive un sensore deve
   * poter diventare markup. */
  assert.doesNotMatch(markup, /<sirena>/);
  assert.equal(riquadroDeiTesti([]), "");
});

test("da quanto e' cambiato, in parole", () => {
  assert.equal(daQuantoECambiato(ADESSO - 20_000, ADESSO), "Cambiato appena adesso");
  assert.equal(daQuantoECambiato(ADESSO - 5 * 60_000, ADESSO), "Cambiato 5 minuti fa");
  assert.equal(daQuantoECambiato(ADESSO - 3 * 3_600_000, ADESSO), "Cambiato 3 ore fa");
  assert.equal(daQuantoECambiato(null, ADESSO), "");
});

test("la riga in Home: etichetta, testo su un nastro, e il testo intero nel titolo", () => {
  const lettura = letturaDelTesto(
    { entity: "sensor.anomalie", etichetta: "Anomalie" },
    stato('Batteria scarica "sirena"'),
  );
  const riga = rigaDelTestoInHome(lettura);
  assert.match(
    riga,
    /^<button type="button" class="dm-sic-testo" data-entity="sensor\.anomalie" data-stato="avviso"/,
  );
  assert.match(riga, /<b class="dm-sic-testo-cap">Anomalie<\/b>/);
  assert.match(
    riga,
    /<span class="dm-sic-testo-finestra"><span class="dm-sic-testo-nastro">Batteria scarica &quot;sirena&quot;<\/span><\/span>/,
  );
  assert.match(riga, /title="Anomalie: Batteria scarica &quot;sirena&quot;"/);
});

test("la scheda: due righe da riempire, l'interruttore della Home, il tasto", () => {
  assert.equal(righeDaOffrire(normalizzaTestiDellaSicurezza({})), 2);
  assert.equal(
    righeDaOffrire(normalizzaTestiDellaSicurezza({ righe: ["sensor.a", "sensor.b"] })),
    3,
  );
  assert.equal(
    righeDaOffrire(
      normalizzaTestiDellaSicurezza({ righe: ["sensor.a", "sensor.b", "sensor.c", "sensor.d"] }),
    ),
    4,
  );
  const config = normalizzaTestiDellaSicurezza({
    righe: [{ entity: "sensor.anomalie", etichetta: "Anomalie" }],
    home: false,
  });
  const markup = schedaDeiTestiMarkup(config, { "sensor.anomalie": stato("Guasto sirena") });
  assert.equal((markup.match(/data-tsic-riga=/g) || []).length, 2);
  assert.match(markup, /data-tsic-entity value="sensor\.anomalie"/);
  assert.match(markup, /data-tsic-etichetta maxlength="40" value="Anomalie"/);
  assert.match(markup, /Adesso: «Guasto sirena»/);
  assert.match(markup, /data-tsic-pick="dm-tsic-entity-0"/);
  assert.match(markup, /data-tsic-pick="dm-tsic-entity-1"/);
  assert.match(markup, /<input type="checkbox" data-tsic-home>/);
  assert.match(markup, /data-tsic-salva/);
  /* La riga scritta tiene il suo tipo; quella vuota propone «anomalie»
   * perche' non e' la prima. */
  assert.match(markup, /data-tsic-riga="0"[\s\S]*?<option value="anomalie" selected>/);
  assert.match(
    schedaDeiTestiMarkup(normalizzaTestiDellaSicurezza({}), {}),
    /data-tsic-riga="0"[\s\S]*?<option value="stato" selected>/,
  );
  assert.match(
    schedaDeiTestiMarkup(normalizzaTestiDellaSicurezza({}), {}),
    /<input type="checkbox" data-tsic-home checked>/,
  );
});

test("la Home scorre solo se non ci sta, ed e' ferma per chi chiede meno animazioni", () => {
  const sezione = leggi("../src/sections/testi-della-sicurezza-section.js");
  /* La strada e la durata sono quelle della fascia: tre derive in cima alla
   * Home, una sola velocita'. */
  assert.match(
    sezione,
    /spazioDaPercorrere\(\{\s*scrollWidth: finestra\.scrollWidth,\s*clientWidth: finestra\.clientWidth/,
  );
  assert.match(sezione, /durataDellaDeriva\(strada\)/);
  assert.match(sezione, /if \(!strada\) \{\s*delete finestra\.dataset\.dmDeriva;/);
  assert.match(sezione, /@media \(prefers-reduced-motion:reduce\)\{[\s\S]*?animation:none/);
  /* Il tocco porta in Sicurezza con la voce vera della barra. */
  assert.match(sezione, /\.tab\[data-tab="security"\]/);
});

test("la scheda sta nella Sicurezza e la sezione si installa", () => {
  const runtime = leggi("../src/sections/section-runtime.js");
  assert.match(runtime, /senzaCadere\(installTestiDellaSicurezza\)/);
  /* Dopo i tasti su misura, sotto i quali si mette la scheda. */
  assert.ok(
    runtime.indexOf("senzaCadere(installTestiDellaSicurezza)") >
      runtime.indexOf("senzaCadere(installAntifurtoSuMisuraEditorSection)"),
  );
  const cerca = leggi("../src/sections/cerca-nel-config-section.js");
  assert.match(cerca, /cd_testi_sicurezza: "sez4"/);
});
