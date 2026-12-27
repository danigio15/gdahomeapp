/* La casa fa le cose di tutti i giorni.
 *
 * «Devi rendere più intelligente e intuitivo e con più comandi interattivi
 * l'assistente.» Fin qui capiva le domande e accendeva, spegneva, apriva,
 * chiudeva. Mancava quello che in casa si fa di continuo: una luce più bassa
 * o di un colore, il volume, la pausa, una scena, uno script, un'automazione,
 * il robot. E mancava il colpo d'occhio: «com'è la casa?», «buonanotte»,
 * «esco».
 *
 * Qui si tiene fermo:
 *  - le frasi, come le dice chi abita la casa, e cosa parte;
 *  - che niente parte senza conferma, come sempre: il tasto «Sì» porta i
 *    servizi, e il «sì» scritto fa la stessa cosa;
 *  - i tasti del dopo: sotto «Fatto» la luce si regola a colpi di dito, e i
 *    tasti che restano (`resta`) non spariscono al primo tocco;
 *  - che le frasi di prima non hanno cambiato strada («accendi la luce»,
 *    «alza la temperatura», «abbassa la tapparella»).
 */

import assert from "node:assert/strict";
import test from "node:test";
import { capisci } from "../src/core/capire-le-domande.js";
import { comandiRapidi, rispondiDaCasa } from "../src/core/rispondere-alle-domande.js";
import { sapereDellaCasa } from "../src/core/sapere-della-casa.js";
import { ADESSO, fontiDiProva, fontiDiTuttiIGiorni } from "./fixtures/casa-che-risponde.js";

const casa = (cambia) => sapereDellaCasa(fontiDiTuttiIGiorni(cambia));
const casaDiSempre = () => sapereDellaCasa(fontiDiProva());

function conversazione(frasi, s = casa()) {
  let memoria = {};
  return frasi.map((testo) => {
    const r = rispondiDaCasa(testo, s, memoria);
    if (r.capita) memoria = r.memoria;
    return r;
  });
}

const si = (r) => r.chips.find((c) => c.tipo === "fai");
const chiamata = (r) => si(r)?.servizi?.[0];

/* ── le frasi ───────────────────────────────────────────────────────────── */

/* La frase, l'intento, un pezzo della domanda di conferma, e la chiamata che
 * il «Sì» fa partire: dominio.servizio e i dati oltre all'entita'. */
const FRASI = [
  /* Le luci: quanto forte. */
  [
    "luce del divano al 30%",
    "luce_regola",
    "Metto Lampada divano al 30%?",
    "light.turn_on",
    { brightness_pct: 30 },
  ],
  ["lampada divano al 30", "luce_regola", "al 30%", "light.turn_on", { brightness_pct: 30 }],
  [
    "metti le luci del soggiorno al 50%",
    "luce_regola",
    "2 luci in Soggiorno al 50%",
    "light.turn_on",
    { brightness_pct: 50 },
  ],
  [
    "luci al massimo in soggiorno",
    "luce_regola",
    "al 100%",
    "light.turn_on",
    { brightness_pct: 100 },
  ],
  [
    "luce del soggiorno al minimo",
    "luce_regola",
    "al 10%",
    "light.turn_on",
    { brightness_pct: 10 },
  ],
  [
    "set the living room lights to 40%",
    "luce_regola",
    "to 40%",
    "light.turn_on",
    { brightness_pct: 40 },
  ],
  /* Una luce di cui si sa quanto e' forte: il passo e' un numero che si legge. */
  [
    "abbassa la lampada divano",
    "luce_regola",
    "Abbasso Lampada divano all'80%? Adesso è al 100%.",
    "light.turn_on",
    { brightness_pct: 80 },
  ],
  [
    "alza la luce soggiorno",
    "luce_regola",
    "Alzo 2 luci in Soggiorno di un po'?",
    "light.turn_on",
    { brightness_step_pct: 20 },
  ],
  ["più luce in cucina", "luce_regola", "Alzo", "light.turn_on", { brightness_step_pct: 20 }],
  ["meno luce in cucina", "luce_regola", "Abbasso", "light.turn_on", { brightness_step_pct: -20 }],
  /* Senza dire dove: solo quelle accese. */
  [
    "abbassa le luci",
    "luce_regola",
    "Abbasso 3 luci",
    "light.turn_on",
    { brightness_step_pct: -20 },
  ],
  /* Il colore e la luce calda. */
  [
    "metti la lampada divano rossa",
    "luce_regola",
    "di colore rosso?",
    "light.turn_on",
    { rgb_color: [255, 0, 0] },
  ],
  [
    "lampada divano blu",
    "luce_regola",
    "di colore blu?",
    "light.turn_on",
    { rgb_color: [0, 60, 255] },
  ],
  [
    "make the lampada divano green",
    "luce_regola",
    "to green?",
    "light.turn_on",
    { rgb_color: [0, 200, 0] },
  ],
  [
    "luce calda in soggiorno",
    "luce_regola",
    "Lampada divano con la luce calda?",
    "light.turn_on",
    { color_temp_kelvin: 2700 },
  ],
  [
    "luce fredda sulla lampada divano",
    "luce_regola",
    "fredda",
    "light.turn_on",
    { color_temp_kelvin: 6000 },
  ],
  /* La musica e la tv: chi suona adesso, senza chiedere quale. */
  ["pausa", "media", "Metto in pausa TV Sala?", "media_player.media_pause", {}],
  ["metti in pausa la tv", "media", "Metto in pausa TV Sala?", "media_player.media_pause", {}],
  ["pause the music", "media", "Pause TV Sala?", "media_player.media_pause", {}],
  [
    "alza il volume",
    "media",
    "Alzo il volume di TV Sala a 40? Adesso è a 30.",
    "media_player.volume_set",
    { volume_level: 0.4 },
  ],
  ["abbassa il volume", "media", "a 20?", "media_player.volume_set", { volume_level: 0.2 }],
  [
    "volume al 20",
    "media",
    "Metto il volume di TV Sala a 20?",
    "media_player.volume_set",
    { volume_level: 0.2 },
  ],
  [
    "volume della cassa cucina al 35",
    "media",
    "Cassa cucina a 35?",
    "media_player.volume_set",
    { volume_level: 0.35 },
  ],
  ["prossima canzone", "media", "brano dopo", "media_player.media_next_track", {}],
  ["canzone precedente", "media", "brano di prima", "media_player.media_previous_track", {}],
  [
    "metti in muto la tv",
    "media",
    "Tolgo l'audio a TV Sala?",
    "media_player.volume_mute",
    { is_volume_muted: true },
  ],
  ["riprendi la musica", "media", "Faccio ripartire Cassa cucina?", "media_player.media_play", {}],
  /* Le scene e gli script, con la loro parola o solo per nome. */
  ["attiva la scena cena", "scena", "Attivo la scena «Cena»?", "scene.turn_on", {}],
  ["scena serata film", "scena", "«Serata film»", "scene.turn_on", {}],
  ["attiva cena", "scena", "«Cena»", "scene.turn_on", {}],
  ["avvia lo script buonanotte", "script", "Avvio lo script «Buonanotte»?", "script.turn_on", {}],
  ["esegui luce di cortesia", "script", "«Luce di cortesia»", "script.turn_on", {}],
  /* Le automazioni. */
  [
    "disattiva l'automazione sala al tramonto",
    "automazione",
    "Non partirà più da sola",
    "automation.turn_off",
    {},
  ],
  [
    "attiva l'automazione cucina con presenza",
    "automazione",
    "Attivo l'automazione «Cucina con presenza»?",
    "automation.turn_on",
    {},
  ],
  [
    "esegui l'automazione sala al tramonto",
    "automazione",
    "Faccio partire adesso",
    "automation.trigger",
    {},
  ],
  /* Il robot. */
  ["avvia il robot", "robot", "Faccio partire Robot?", "vacuum.start", {}],
  ["fai partire l'aspirapolvere", "robot", "Faccio partire Robot?", "vacuum.start", {}],
  ["start the vacuum", "robot", "Start Robot?", "vacuum.start", {}],
];

test("le frasi di tutti i giorni: cosa si capisce, cosa si chiede, cosa parte col «Sì»", () => {
  const s = casa();
  const sbagliate = [];
  for (const [testo, intento, dice, servizio, dati] of FRASI) {
    const r = rispondiDaCasa(testo, s, {});
    if (!r.capita || r.intento !== intento) {
      sbagliate.push(
        `«${testo}»: capito ${r.capita ? r.intento : null}, atteso ${intento} — ${r.testo || ""}`,
      );
      continue;
    }
    if (!String(r.testo).includes(dice))
      sbagliate.push(`«${testo}»: «${r.testo}» non dice «${dice}»`);
    const c = chiamata(r);
    if (!c) {
      sbagliate.push(`«${testo}»: manca il tasto «Sì»`);
      continue;
    }
    if (`${c.dominio}.${c.servizio}` !== servizio)
      sbagliate.push(`«${testo}»: parte ${c.dominio}.${c.servizio}, atteso ${servizio}`);
    for (const [k, v] of Object.entries(dati)) {
      try {
        assert.deepEqual(c.dati[k], v);
      } catch {
        sbagliate.push(
          `«${testo}»: ${k} = ${JSON.stringify(c.dati[k])}, atteso ${JSON.stringify(v)}`,
        );
      }
    }
  }
  assert.deepEqual(sbagliate, []);
});

test("niente parte senza conferma: la risposta non esegue, il «Sì» porta i servizi e c'è «Annulla»", () => {
  const s = casa();
  for (const [testo] of FRASI) {
    const r = rispondiDaCasa(testo, s, {});
    assert.deepEqual(r.esegui, [], testo);
    assert.ok(
      r.chips.some((c) => c.tipo === "annulla"),
      `${testo}: manca «Annulla»`,
    );
    assert.deepEqual(r.memoria.inAttesa.servizi, si(r).servizi, testo);
  }
});

test("il «sì» scritto fa quello che fa il tasto, e lascia gli stessi tasti del dopo", () => {
  const [domanda, fatto] = conversazione(["luce del divano al 30%", "sì"]);
  assert.equal(fatto.intento, "conferma");
  assert.deepEqual(fatto.esegui, si(domanda).servizi);
  assert.equal(fatto.testo, "Fatto: Lampada divano al 30%.");
  assert.deepEqual(
    fatto.chips.map((c) => c.etichetta),
    ["20%", "50%", "100%", "Spegni"],
  );
  assert.deepEqual(fatto.chips, si(domanda).poi, "gli stessi del tasto");
  assert.equal(fatto.memoria.inAttesa, null, "niente resta in attesa");
});

test("«no» lascia tutto com'è", () => {
  const [, no] = conversazione(["metti la lampada divano rossa", "no"]);
  assert.equal(no.intento, "annulla");
  assert.deepEqual(no.esegui, []);
  assert.deepEqual(no.chips, []);
});

/* ── i tasti del dopo ───────────────────────────────────────────────────── */

test("sotto una luce regolata restano i livelli e «Spegni», da toccare più volte", () => {
  const r = rispondiDaCasa("luci al massimo in soggiorno", casa(), {});
  const poi = si(r).poi;
  assert.deepEqual(
    poi.map((c) => [c.etichetta, c.resta, c.servizi[0].servizio]),
    [
      ["20%", true, "turn_on"],
      ["50%", true, "turn_on"],
      ["100%", true, "turn_on"],
      ["Spegni", true, "turn_off"],
    ],
  );
  assert.deepEqual(poi[0].servizi[0].dati, {
    entity_id: ["light.soggiorno", "light.lampada_divano"],
    brightness_pct: 20,
  });
  for (const c of poi) assert.match(c.fatto, /^Fatto: /);
});

test("una luce che si accende e si spegne soltanto non si regola: lo dice, e non manda la luminosità", () => {
  const r = rispondiDaCasa("pensile al 40%", casa(), {});
  assert.equal(r.intento, "luce_regola");
  assert.match(r.testo, /non si regola/);
  assert.deepEqual(r.esegui, []);
  assert.deepEqual(
    r.chips.map((c) => c.etichetta),
    ["Spegni"],
  );
});

test("una luce senza colori: lo dice, e offre quello che sa fare", () => {
  const r = rispondiDaCasa("luce del soggiorno rossa", casa(), {});
  assert.equal(r.intento, "luce_regola");
  /* In soggiorno una ha i colori: va solo lei. */
  assert.match(r.testo, /Metto Lampada divano di colore rosso\?/);
  const sola = rispondiDaCasa("luce della cucina verde", casaDiSempre(), {});
  assert.equal(sola.intento, "luce_regola");
  assert.match(sola.testo, /non cambia colore/);
  assert.equal(si(sola)?.servizi[0].dati.rgb_color, undefined);
});

test("al massimo e al minimo non si chiede di andare oltre", () => {
  const r = rispondiDaCasa("alza la lampada divano", casa(), {});
  assert.match(r.testo, /già al massimo/);
  assert.deepEqual(r.esegui, []);
  assert.equal(r.memoria.inAttesa, null);
});

test("«abbassa le luci» con tutte le luci spente non ne accende nessuna", () => {
  const fonti = fontiDiTuttiIGiorni();
  for (const [id, st] of Object.entries(fonti.states))
    if (id.startsWith("light.") && st.state === "on") fonti.states[id] = { ...st, state: "off" };
  const r = rispondiDaCasa("abbassa le luci", sapereDellaCasa(fonti), {});
  assert.equal(r.intento, "luce_regola");
  assert.match(r.testo, /nessuna luce accesa/);
  assert.deepEqual(r.chips, []);
});

test("dopo «accendi» la luce si regola; dopo «spegni» si riaccende; la tapparella si ferma", () => {
  const s = casa();
  const accendi = rispondiDaCasa("accendi la luce in camera", s, {});
  assert.deepEqual(
    si(accendi).poi.map((c) => c.etichetta),
    ["20%", "50%", "100%", "Spegni"],
  );
  const spegni = rispondiDaCasa("spegni le luci in soggiorno", s, {});
  const riaccendi = si(spegni).poi;
  assert.deepEqual(
    riaccendi.map((c) => [c.etichetta, c.servizi[0].servizio]),
    [["Riaccendi", "turn_on"]],
  );
  assert.deepEqual(spegni.memoria.inAttesa.poi, riaccendi, "anche col «sì» scritto");
  const tapparella = rispondiDaCasa("chiudi la tapparella in soggiorno", s, {});
  assert.deepEqual(
    si(tapparella).poi.map((c) => [c.etichetta, c.servizi[0].servizio]),
    [["Ferma", "stop_cover"]],
  );
});

test("il cancello e la serratura non hanno tasti del dopo: un tocco in più è un rischio", () => {
  const s = casa();
  for (const frase of ["apri il cancello", "apri il garage"]) {
    const r = rispondiDaCasa(frase, s, {});
    assert.equal(r.intento, "comando", frase);
    assert.equal(si(r).poi, undefined, frase);
    assert.equal(r.memoria.inAttesa.poi, undefined, frase);
  }
});

test("sotto la musica restano il volume, la pausa e il riprendi", () => {
  const r = rispondiDaCasa("alza il volume", casa(), {});
  assert.deepEqual(
    si(r).poi.map((c) => [c.etichetta, c.resta, c.servizi[0].servizio]),
    [
      ["Volume −", true, "volume_down"],
      ["Volume +", true, "volume_up"],
      ["Pausa", true, "media_pause"],
      ["Riprendi", true, "media_play"],
    ],
  );
});

/* ── quale, quando non si sa ────────────────────────────────────────────── */

test("con due cose che suonano chiede su quale, e il tasto riscrive la frase", () => {
  const fonti = fontiDiTuttiIGiorni();
  fonti.states["media_player.cassa_cucina"] = {
    ...fonti.states["media_player.cassa_cucina"],
    state: "playing",
  };
  const s = sapereDellaCasa(fonti);
  const [quale, scelta] = conversazione(["pausa", "metti in pausa Cassa cucina"], s);
  assert.equal(quale.testo, "Su quale?");
  assert.deepEqual(
    quale.chips.map((c) => [c.tipo, c.etichetta, c.testo]),
    [
      ["chiedi", "TV Sala", "metti in pausa TV Sala"],
      ["chiedi", "Cassa cucina", "metti in pausa Cassa cucina"],
    ],
  );
  assert.equal(scelta.testo, "Metto in pausa Cassa cucina?");
});

test("«scene», «script», senza nome: l'elenco da toccare", () => {
  const s = casa();
  const scene = rispondiDaCasa("scene", s, {});
  assert.equal(scene.intento, "scena");
  assert.deepEqual(
    scene.chips.map((c) => [c.etichetta, c.testo]),
    [
      ["Cena", "attiva la scena Cena"],
      ["Serata film", "attiva la scena Serata film"],
    ],
  );
  /* Il tasto dell'elenco porta alla conferma di quella scena. */
  assert.match(rispondiDaCasa(scene.chips[1].testo, s, {}).testo, /«Serata film»\?/);
  const script = rispondiDaCasa("avvia uno script", s, {});
  assert.equal(script.intento, "script");
  assert.deepEqual(
    script.chips.map((c) => c.etichetta),
    ["Buonanotte", "Luce di cortesia"],
  );
});

test("una casa senza scene, script, automazioni e robot lo dice, senza inventare", () => {
  const s = casaDiSempre();
  for (const [frase, intento, dice] of [
    ["attiva la scena cena", "scena", "Non conosco nessuna scena"],
    ["avvia lo script buonanotte", "script", "Non conosco nessuno script"],
    ["automazioni", "automazione", "Non conosco nessuna automazione"],
    ["avvia il robot", "robot", "Non conosco nessun robot"],
  ]) {
    const r = rispondiDaCasa(frase, s, {});
    assert.equal(r.intento, intento, frase);
    assert.match(r.testo, new RegExp(dice), frase);
    assert.deepEqual(r.chips, [], frase);
    assert.deepEqual(r.esegui, [], frase);
  }
});

/* ── le automazioni e il robot ──────────────────────────────────────────── */

test("le automazioni: come stanno, quando è partita l'ultima volta, e i tasti", () => {
  const s = casa();
  const tutte = rispondiDaCasa("automazioni", s, {});
  assert.equal(tutte.testo, "Hai 2 automazioni: 1 attiva e 1 disattivata (Cucina con presenza).");
  assert.deepEqual(
    tutte.chips.map((c) => c.testo),
    ["attiva l'automazione Cucina con presenza"],
  );
  const una = rispondiDaCasa("automazione sala al tramonto", s, {});
  assert.match(
    una.testo,
    /«Sala al tramonto» è attiva\. L'ultima volta è partita ieri alle 18:02\./,
  );
  assert.deepEqual(
    una.chips.map((c) => c.etichetta),
    ["Disattivala", "Eseguila ora"],
  );
  const gia = rispondiDaCasa("attiva l'automazione sala al tramonto", s, {});
  assert.match(gia.testo, /già attiva/);
  assert.deepEqual(gia.chips, []);
  /* Disattivata per sbaglio: sotto «Fatto» c'è «Riattivala». */
  const spegni = rispondiDaCasa("disattiva l'automazione sala al tramonto", s, {});
  assert.deepEqual(
    si(spegni).poi.map((c) => [c.etichetta, c.servizi[0].servizio]),
    [["Riattivala", "turn_on"]],
  );
});

test("il robot: dov'è, e i comandi secondo quello che sta facendo", () => {
  const fermo = rispondiDaCasa("robot", casa(), {});
  assert.equal(fermo.testo, "Robot è alla base, batteria al 100%.");
  assert.deepEqual(
    fermo.chips.map((c) => c.etichetta),
    ["Avvia la pulizia"],
  );
  assert.match(rispondiDaCasa("manda il robot alla base", casa(), {}).testo, /già alla base/);
  const fonti = fontiDiTuttiIGiorni();
  fonti.states["vacuum.robot"] = { ...fonti.states["vacuum.robot"], state: "cleaning" };
  const s = sapereDellaCasa(fonti);
  assert.match(rispondiDaCasa("avvia il robot", s, {}).testo, /sta già pulendo/);
  const ferma = rispondiDaCasa("ferma il robot", s, {});
  assert.equal(chiamata(ferma).servizio, "pause");
  assert.deepEqual(
    si(ferma).poi.map((c) => c.etichetta),
    ["Riprendi", "Alla base"],
  );
  const base = rispondiDaCasa("manda il robot alla base", s, {});
  assert.equal(chiamata(base).servizio, "return_to_base");
});

/* ── il colpo d'occhio ──────────────────────────────────────────────────── */

test("«com'è la casa?»: chi c'è, i gradi, quello che è acceso e aperto, e i tasti per sistemare", () => {
  const r = rispondiDaCasa("com'è la casa?", casa(), {});
  assert.equal(r.intento, "riepilogo");
  for (const pezzo of [
    /Dentro ci sono 21,4 °C, fuori 14,2 °C\./,
    /3 luci accese \(Soggiorno, Lampada divano e Cucina\)/,
    /una finestra aperta \(Finestra camera\)/,
    /TV Sala in funzione/,
    /Antifurto disinserito\./,
  ])
    assert.match(r.testo, pezzo);
  assert.deepEqual(r.esegui, []);
  const spegni = r.chips.find((c) => c.etichetta === "Spegni 3 luci");
  assert.equal(spegni.tipo, "fai");
  assert.deepEqual(spegni.servizi, [
    {
      dominio: "light",
      servizio: "turn_off",
      dati: { entity_id: ["light.soggiorno", "light.lampada_divano", "light.cucina"] },
    },
  ]);
  for (const frase of ["riepilogo", "situazione della casa", "tutto a posto?", "how's the house?"])
    assert.equal(rispondiDaCasa(frase, casa(), {}).intento, "riepilogo", frase);
});

test("«cosa c'è acceso?»: le luci e il resto; il riscaldamento si dice ma non ha il tasto", () => {
  const r = rispondiDaCasa("cosa c'è acceso?", casa(), {});
  assert.equal(r.intento, "cosa_acceso");
  assert.match(r.testo, /3 luci \(Soggiorno, Lampada divano e Cucina\)/);
  assert.match(r.testo, /TV Sala/);
  assert.deepEqual(
    r.chips.map((c) => c.etichetta),
    ["Spegni 3 luci", "Spegni TV Sala"],
  );
  const cucina = rispondiDaCasa("cosa c'è acceso in cucina?", casa(), {});
  assert.match(cucina.testo, /in Cucina è acceso: una luce \(Cucina\)/);
});

test("«buonanotte» e «esco»: guarda cosa resta acceso o aperto e propone, senza fare niente", () => {
  const s = casa();
  const notte = rispondiDaCasa("buonanotte", s, {});
  assert.equal(notte.intento, "routine");
  assert.match(notte.testo, /^Buonanotte! Prima guarda qui: 3 luci accese/);
  assert.match(notte.testo, /una tapparella alzata \(Tapparella soggiorno\)/);
  assert.match(notte.testo, /L'antifurto è disinserito\./);
  assert.deepEqual(notte.esegui, []);
  assert.deepEqual(
    notte.chips.map((c) => [c.tipo, c.etichetta]),
    [
      /* Chi ha gia' il suo script per la notte lo trova per primo. */
      ["chiedi", "Avvia «Buonanotte»"],
      ["fai", "Spegni 3 luci"],
      ["fai", "Spegni TV Sala"],
      ["fai", "Chiudi la tapparella"],
      /* L'antifurto passa dalla sua domanda: la conferma e il codice. */
      ["chiedi", "Antifurto notte"],
    ],
  );
  const esco = rispondiDaCasa("sto uscendo", s, {});
  assert.equal(esco.intento, "routine");
  assert.match(esco.testo, /^Buona uscita!/);
  /* Uscendo le tapparelle non si toccano. */
  assert.ok(!esco.chips.some((c) => /tapparell/i.test(c.etichetta)));
  assert.ok(esco.chips.some((c) => c.etichetta === "Inserisci l'antifurto"));
  /* Il tasto dell'antifurto porta alla domanda col codice, non lo inserisce. */
  const antifurto = rispondiDaCasa(notte.chips.at(-1).testo, s, {});
  assert.equal(antifurto.intento, "antifurto_comando");
  assert.equal(antifurto.codice, true);
  assert.deepEqual(antifurto.esegui, []);
});

test("i comandi rapidi cambiano con la casa e con l'ora", () => {
  const giorno = comandiRapidi(casa(), "it").map((c) => c.etichetta);
  assert.deepEqual(giorno, [
    "Com'è la casa?",
    "Spegni le luci",
    "Pausa",
    "Esco",
    "Scene",
    "Avvia il robot",
  ]);
  const sera = new Date(ADESSO);
  sera.setHours(22, 30);
  const diSera = comandiRapidi({ ...casa(), adesso: sera.getTime() }, "it").map((c) => c.etichetta);
  assert.equal(diSera[1], "Buonanotte");
  assert.ok(!diSera.includes("Esco"));
  /* Ogni comando rapido e' una frase che la casa capisce. */
  const s = casa();
  for (const c of [...comandiRapidi(s, "it"), ...comandiRapidi(s, "en")])
    assert.ok(rispondiDaCasa(c.testo, s, {}).capita, c.testo);
  /* Una casa vuota ha almeno il colpo d'occhio. L'ora e' quella della casa di
   * prova: senza, contava l'orologio vero, e di sera la prova cadeva per un
   * «Buonanotte» in piu'. */
  assert.deepEqual(
    comandiRapidi({ adesso: ADESSO }, "it").map((c) => c.etichetta),
    ["Com'è la casa?"],
  );
});

/* ── le frasi di prima non hanno cambiato strada ────────────────────────── */

test("le frasi di sempre restano quelle di sempre", () => {
  const s = casa();
  for (const [frase, intento] of [
    ["accendi la luce in camera", "comando"],
    ["spegni le luci", "comando"],
    ["quante luci sono accese", "luci"],
    ["le luci sono accese?", "luci"],
    ["alza la temperatura in camera di 1 grado", "clima_imposta"],
    ["metti 21 gradi in sala", "clima_imposta"],
    ["abbassa la tapparella in soggiorno", "comando"],
    ["alza le tapparelle", "comando"],
    ["accendi la tv", "comando"],
    ["spegni la tv", "comando"],
    ["inserisci l'antifurto", "antifurto_comando"],
    ["attiva l'antifurto", "antifurto_comando"],
    ["buongiorno", "saluto"],
    ["che temperatura c'è in casa", "temperatura_dentro"],
    ["fa caldo in sala?", "temperatura_dentro"],
    ["l'antifurto è inserito?", "antifurto_stato"],
    ["quando esce Persona 1", null],
  ]) {
    const c = capisci(frase, s, {});
    if (intento) assert.equal(c?.intento, intento, frase);
    else assert.notEqual(c?.intento, "routine", frase);
  }
});

test("«metti» non è una stanza: «metti in pausa la tv» non va in camera da letto", () => {
  const c = capisci("metti in pausa la tv", casa(), {});
  assert.equal(c.stanza, "");
  assert.equal(
    capisci("metti la luce in camera da letto al 30%", casa(), {}).stanza,
    "Camera da letto",
  );
});
