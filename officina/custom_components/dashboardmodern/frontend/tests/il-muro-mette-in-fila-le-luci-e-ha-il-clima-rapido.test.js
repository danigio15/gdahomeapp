/* Il muro mette in fila le luci come si vuole, e ha il Clima rapido del popup.
 *
 * «Nella sezione luci mi devi dare la possibilita' di scegliere ordinamento
 * delle luci e inoltre nella sezione clima dai la possibilita' di utilizzare
 * anche le azioni rapide impostate dalla plancia principale. Uguale a come
 * esce dal popup clima.»
 *
 * Qui si tengono ferme le due cose: l'ordine della pagina «Tutte le luci»
 * (come nella plancia, per stanza, per nome, a mano — con le luci aggiunte
 * dopo in fondo e quelle tolte che spariscono), i campi nuovi che si salvano
 * puliti, e la pagina Clima con le azioni rapide — le stesse unita', gli
 * stessi tasti, gli stessi tocchi e la stessa riga in fondo del popup, scritti
 * una volta sola nel nucleo.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

import {
  LUCI_A_MANO_AL_MASSIMO,
  ORDINI_DELLE_LUCI,
  VISTE_DEL_CLIMA,
  comandiDellaPagina,
  fonteDaiValori,
  fonteDalleSezioni,
  luciInOrdine,
  muroPulito,
  paginaPulita,
} from "../src/core/plancia-a-muro.js";
import {
  PAUSA_FRA_I_PASSI,
  passiDelClimaRapido,
  suggerimentoDelClimaRapido,
  tastoDelClimaRapido,
  toccoDelClimaRapido,
  unitaDelClimaRapido,
} from "../src/core/clima-rapido.js";
import {
  daQuantoTempo,
  rigaTermica,
  vociTermiche,
  vociTermicheDellaFonte,
  vociTermicheVive,
} from "../src/core/voci-termiche.js";
import { vociTermiche as vociDellaSezione } from "../src/sections/termico-del-caldo-section.js";

const leggi = (nome) => readFile(new URL(`../src/${nome}`, import.meta.url), "utf8");
const editor = await leggi("sections/plancia-a-muro-editor-section.js");
const sezione = await leggi("sections/plancia-a-muro-section.js");
const popup = await leggi("sections/climate-thermal-section.js");

/* ── l'ordine delle luci ─────────────────────────────────────────────────── */

const STANZE = [
  { id: "sala", name: "Sala" },
  { id: "bagno", name: "Bagno" },
];
const LUCI = [
  { entity: "light.specchio", name: "Specchio", room: "Bagno" },
  { entity: "light.zeta", name: "zeta", room_id: "sala", room: "sala" },
  { entity: "light.luce_10", name: "Luce 10", room: "Sala" },
  { entity: "light.luce_2", name: "Luce 2", room: "Sala" },
  { entity: "light.orto", name: "Orto", room: "Giardino" },
  { entity: "light.ingresso", name: "Ìngresso" },
];
const ids = (luci) => luci.map((d) => d.entity);

test("gli ordini delle luci sono quattro, e di serie e' quello della plancia", () => {
  assert.deepEqual([...ORDINI_DELLE_LUCI], ["plancia", "stanza", "nome", "mano"]);
  assert.equal(paginaPulita({ modello: "luci" }).ordine, "plancia");
  assert.deepEqual(paginaPulita({ modello: "luci" }).ordineLuci, []);
  assert.equal(paginaPulita({ modello: "luci", ordine: "a caso" }).ordine, "plancia");
  for (const ordine of ORDINI_DELLE_LUCI)
    assert.equal(paginaPulita({ modello: "luci", ordine }).ordine, ordine);
});

test("la fila a mano si salva pulita: entita' vere, una volta sola, e non infinite", () => {
  const p = paginaPulita({
    modello: "luci",
    ordine: "mano",
    ordineLuci: ["Light.Sala", "light.sala", "", "non una entita", 7, null, "switch.presa"],
  });
  assert.deepEqual(p.ordineLuci, ["light.sala", "switch.presa"]);
  const tante = Array.from({ length: LUCI_A_MANO_AL_MASSIMO + 30 }, (_, k) => `light.l${k}`);
  assert.equal(
    paginaPulita({ modello: "luci", ordineLuci: tante }).ordineLuci.length,
    LUCI_A_MANO_AL_MASSIMO,
  );
  assert.deepEqual(paginaPulita({ modello: "luci", ordineLuci: "light.sala" }).ordineLuci, []);
  /* E arrivano salvate: il muro intero le tiene. */
  const muro = muroPulito({
    pagine: [{ id: "p1", modello: "luci", ordine: "mano", ordineLuci: ["light.b", "light.a"] }],
  });
  assert.equal(muro.pagine[0].ordine, "mano");
  assert.deepEqual(muro.pagine[0].ordineLuci, ["light.b", "light.a"]);
  assert.deepEqual(muroPulito(structuredClone(muro)).pagine[0], muro.pagine[0]);
});

test("come nella plancia: l'ordine della plancia di origine, come prima", () => {
  assert.deepEqual(ids(luciInOrdine(LUCI)), ids(LUCI));
  assert.deepEqual(ids(luciInOrdine(LUCI, { ordine: "plancia" })), ids(LUCI));
  const pagina = paginaPulita({ modello: "luci" });
  assert.deepEqual(
    comandiDellaPagina(pagina, { luci: LUCI }).map((c) => c.entita),
    ids(LUCI),
  );
});

test("per nome: dalla A alla Z, senza badare a maiuscole e accenti, e «2» prima di «10»", () => {
  assert.deepEqual(ids(luciInOrdine(LUCI, { ordine: "nome" })), [
    "light.ingresso",
    "light.luce_2",
    "light.luce_10",
    "light.orto",
    "light.specchio",
    "light.zeta",
  ]);
  /* Il nome che il tablet mostra, se chi chiama lo sa: una luce senza nome
   * nella plancia si chiama come in Home Assistant. */
  const senzaNome = [
    { entity: "light.b", name: "" },
    { entity: "light.a", name: "Zucca" },
  ];
  const nomeDi = (id) => ({ "light.b": "Albero" })[id] || "";
  assert.deepEqual(ids(luciInOrdine(senzaNome, { ordine: "nome", nomeDi })), [
    "light.b",
    "light.a",
  ]);
});

test("per stanza: le stanze nell'ordine della plancia, poi le altre, in fondo quelle senza", () => {
  assert.deepEqual(ids(luciInOrdine(LUCI, { ordine: "stanza", stanze: STANZE })), [
    /* Sala, prima stanza della plancia — per id o per nome — per nome. */
    "light.luce_2",
    "light.luce_10",
    "light.zeta",
    /* Bagno. */
    "light.specchio",
    /* Una stanza scritta che la plancia non ha. */
    "light.orto",
    /* Senza stanza. */
    "light.ingresso",
  ]);
  /* La pagina la legge dalla fonte, con le sue stanze. */
  const pagina = paginaPulita({ modello: "luci", ordine: "stanza" });
  assert.deepEqual(
    comandiDellaPagina(pagina, { luci: LUCI, stanze: STANZE }).map((c) => c.entita)[0],
    "light.luce_2",
  );
});

test("a mano: la fila scelta, le luci nuove in fondo, quelle tolte spariscono", () => {
  const fila = ["light.orto", "light.tolta", "light.specchio", "LIGHT.ORTO"];
  assert.deepEqual(ids(luciInOrdine(LUCI, { ordine: "mano", ordineLuci: fila })), [
    "light.orto",
    "light.specchio",
    /* Quelle che la fila non dice — aggiunte dopo — nell'ordine della plancia. */
    "light.zeta",
    "light.luce_10",
    "light.luce_2",
    "light.ingresso",
  ]);
  /* Una luce tolta dalla plancia non compare, e resta scritta: se torna,
   * torna al suo posto. */
  const meno = LUCI.filter((d) => d.entity !== "light.orto");
  assert.equal(ids(luciInOrdine(meno, { ordine: "mano", ordineLuci: fila }))[0], "light.specchio");
  /* Senza fila e' come nella plancia. */
  assert.deepEqual(ids(luciInOrdine(LUCI, { ordine: "mano" })), ids(LUCI));
  const pagina = paginaPulita({ modello: "luci", ordine: "mano", ordineLuci: fila });
  assert.deepEqual(
    comandiDellaPagina(pagina, { luci: LUCI })
      .map((c) => c.entita)
      .slice(0, 2),
    ["light.orto", "light.specchio"],
  );
});

test("l'ordine vale solo per le luci: le tapparelle e il clima restano come sono", () => {
  const fonte = {
    tapparelle: [{ entity: "cover.b" }, { entity: "cover.a" }],
    clima: [
      { entity: "climate.b", tipo: "clima" },
      { entity: "climate.a", tipo: "clima" },
    ],
  };
  assert.deepEqual(
    comandiDellaPagina(paginaPulita({ modello: "tapparelle", ordine: "nome" }), fonte).map(
      (c) => c.entita,
    ),
    ["cover.b", "cover.a"],
  );
  assert.deepEqual(
    comandiDellaPagina(paginaPulita({ modello: "clima", ordine: "nome" }), fonte).map(
      (c) => c.entita,
    ),
    ["climate.b", "climate.a"],
  );
});

test("il tablet mette in fila coi suoi nomi, e il config dice l'ordine e la fila a mano", () => {
  assert.match(sezione, /comandiDellaPagina\(pagina, state\.fonte, zona, \{\s*aCoppia,\s*nomeDi:/);
  const ordine = editor.slice(editor.indexOf("const ORDINI_DELLE_LUCI_IN_PAROLE"));
  assert.match(ordine, /\["plancia", t\("Come nella plancia", "As in the dashboard"\)\]/);
  assert.match(ordine, /\["stanza", t\("Per stanza", "By room"\)\]/);
  assert.match(ordine, /\["nome", t\("Per nome \(A–Z\)", "By name \(A–Z\)"\)\]/);
  assert.match(ordine, /\["mano", t\("A mano", "By hand"\)\]/);
  assert.match(editor, /t\("Ordine delle luci", "Light order"\)/);
  assert.match(
    editor,
    /scelte\(`pagine\.\$\{i\}\.ordine`, p\.ordine, ORDINI_DELLE_LUCI_IN_PAROLE\(\)\)/,
  );
  /* «A mano»: il riordino trascinabile dell'editor, con la maniglia e le
   * frecce, e l'evento che sposta la luce nella fila. */
  assert.match(editor, /data-dm-riordina data-mu-ed-elenco="\$\{i\}\.ordineLuci"/);
  assert.match(editor, /data-dm-riordina-riga="\$\{k\}">\$\{maniglia\(nome\)\}/);
  assert.match(editor, /data-mu-ed-luce="\$\{i\}" data-mu-ed-da="\$\{k\}" data-mu-ed-verso="-1"/);
  assert.match(editor, /elenco\.endsWith\("\.ordineLuci"\)\) spostaLaLuce\(/);
  assert.match(editor, /p\.ordineLuci = sposta\(ids, da, a\);/);
});

/* ── i campi nuovi della pagina Clima ────────────────────────────────────── */

test("una pagina Clima si vede con le schede di serie, o con le azioni rapide", () => {
  assert.deepEqual([...VISTE_DEL_CLIMA], ["schede", "rapido"]);
  assert.equal(paginaPulita({ modello: "clima" }).vista, "schede");
  assert.equal(paginaPulita({ modello: "clima", vista: "rapido" }).vista, "rapido");
  assert.equal(paginaPulita({ modello: "clima", vista: "popup" }).vista, "schede");
  const muro = muroPulito({ pagine: [{ id: "p1", modello: "clima", vista: "rapido" }] });
  assert.equal(muro.pagine[0].vista, "rapido");
  assert.equal(muroPulito(structuredClone(muro)).pagine[0].vista, "rapido");
});

test("il config chiede «Come si vede», e con le azioni rapide si apre su Freddo o Caldo", () => {
  /* «Come si vede» c'e' anche altrove nel config: si parte dalla pagina Clima. */
  const blocco = editor.slice(
    editor.indexOf('const rapido = p.modello === "clima" && p.vista === "rapido";'),
  );
  assert.match(blocco.slice(0, 2400), /t\("Come si vede", "How it looks"\)/);
  assert.match(blocco.slice(0, 2400), /scelte\(`pagine\.\$\{i\}\.vista`, p\.vista, \[/);
  assert.match(blocco.slice(0, 2400), /\["schede", t\("Schede del clima", "Climate cards"\)\]/);
  assert.match(
    blocco.slice(0, 2400),
    /\["rapido", `⚡ \$\{t\("Azioni rapide, come il popup Clima", "Quick actions, like the Climate popup"\)\}`\]/,
  );
  assert.match(editor, /\.filter\(\(\[zona\]\) => !rapido \|\| zona !== "termostato"\)/);
  /* Il ⏻ delle schede non c'entra con le azioni rapide. */
  assert.match(
    editor,
    /p\.modello === "clima" && !rapido\s*\? riga\(\s*t\("Il tasto ⏻ accende con"/,
  );
});

/* ── la fonte: le icone delle stanze e le voci termiche ──────────────────── */

test("la fonte porta l'icona delle stanze e le voci termiche, con le entita' risolte", () => {
  const fonte = fonteDaiValori({
    dm_dashboard_state: JSON.stringify({
      sections: { rooms: [{ id: "sala", name: "Sala", icon: "mdi:sofa" }] },
    }),
    cd_termico_caldo: JSON.stringify([
      { name: "Termocamino", entity: "dm.core_053", icon: "♨️" },
      { name: "Caldaia", entity: "switch.caldaia_vera" },
      { name: "", entity: "switch.senza_nome" },
    ]),
    cd_entity_overrides: JSON.stringify({ "dm.core_053": "switch.termocamino" }),
  });
  assert.equal(fonte.stanze[0].icona, "mdi:sofa");
  assert.deepEqual(fonte.termico, [
    { name: "Termocamino", entity: "switch.termocamino", icon: "♨️" },
    { name: "Caldaia", entity: "switch.caldaia_vera", icon: "🔥" },
  ]);
  /* Svuotate apposta restano vuote; mai scritte, la caldaia storica se c'e'
   * e se la plancia ha il clima configurato. */
  assert.deepEqual(fonteDaiValori({ cd_termico_caldo: "[]" }).termico, []);
  const clima = [{ entity: "climate.sala", type: "termo" }];
  assert.deepEqual(fonteDalleSezioni({}, { climaUnita: clima }).termico, [
    { name: "Caldaia", entity: "switch.caldaia", icon: "🔥", seCe: true },
  ]);
  assert.deepEqual(
    fonteDalleSezioni(
      {},
      { climaUnita: clima, overrides: { "dm.core_047": "switch.aspiratore" } },
    ).termico.map((v) => v.entity),
    ["switch.caldaia", "switch.aspiratore"],
  );
  /* Una plancia senza clima non semina niente: la caldaia di casa non entra
   * da sola in una plancia nuova. */
  assert.deepEqual(fonteDalleSezioni({}, {}).termico, []);
});

test("sul pannello la caldaia storica c'e' solo se Home Assistant la conosce", () => {
  const voci = vociTermicheDellaFonte(null, {});
  assert.deepEqual(vociTermicheVive(voci, {}), []);
  assert.deepEqual(vociTermicheVive(voci, { "switch.caldaia": { state: "on" } }), [
    { name: "Caldaia", entity: "switch.caldaia", icon: "🔥" },
  ]);
  /* E la semina della plancia e' la stessa del nucleo, quando la plancia ha
   * il clima: la sezione lo chiede alla configurazione. */
  const stati = { "switch.caldaia": { state: "on" } };
  assert.deepEqual(vociTermiche(null, stati, {}), [
    { name: "Caldaia", entity: "switch.caldaia", icon: "🔥" },
  ]);
  assert.deepEqual(
    vociDellaSezione(null, stati, {}, { semina: true }),
    vociTermiche(null, stati, {}),
  );
  assert.deepEqual(vociTermiche(null, stati, {}, { semina: false }), []);
});

test("una riga termica dice acceso, noto e da quando", () => {
  const stati = {
    "switch.a": { state: "on", last_changed: "2026-11-30T10:00:00Z" },
    "switch.b": { state: "unavailable" },
  };
  assert.deepEqual(rigaTermica({ entity: "switch.a" }, stati), {
    acceso: true,
    noto: true,
    quando: "2026-11-30T10:00:00Z",
  });
  assert.deepEqual(rigaTermica({ entity: "switch.b" }, stati), {
    acceso: false,
    noto: false,
    quando: "",
  });
  const adesso = Date.parse("2026-11-30T10:25:00Z");
  assert.equal(daQuantoTempo("2026-11-30T10:00:00Z", { adesso }), "25 min");
  assert.equal(daQuantoTempo("2026-11-28T10:00:00Z", { adesso, giorni: "days" }), "2 days");
  assert.equal(daQuantoTempo("", { adesso }), "");
});

/* ── il nucleo del Clima rapido ──────────────────────────────────────────── */

const UNITA = [
  { entity: "climate.salone", name: "Salone", tipo: "pompa" },
  { entity: "climate.camera", name: "Camera", type: "clima" },
  { entity: "input_boolean.termo_bagno", name: "Bagno", tipo: "termo" },
  { entity: "climate.salone", name: "Salone (doppio)", tipo: "pompa" },
  { entity: "humidifier.cantina", name: "Cantina", tipo: "clima" },
];

test("le unita' di ogni linguetta sono quelle del popup, una volta sola", () => {
  assert.deepEqual(
    unitaDelClimaRapido(UNITA, "freddo").map((u) => u.entity),
    ["climate.salone", "climate.camera"],
  );
  assert.deepEqual(
    unitaDelClimaRapido(UNITA, "caldo").map((u) => u.entity),
    ["climate.salone", "input_boolean.termo_bagno"],
  );
  /* Una linguetta che non c'e' e' il Freddo. */
  assert.deepEqual(unitaDelClimaRapido(UNITA, "termostato"), unitaDelClimaRapido(UNITA, ""));
  /* E il popup chiede le sue al nucleo. */
  assert.match(popup, /return unitaDelClimaRapido\(/);
  assert.match(popup, /tastoDelClimaRapido\(stato, \{/);
});

test("il tasto: acceso, i gradi impostati e della stanza in Freddo e in Caldo, e i watt prima di tutto", () => {
  const acceso = { state: "cool", attributes: { temperature: 24, current_temperature: 26.4 } };
  const spento = { state: "off", attributes: { temperature: 24, current_temperature: 22.6 } };
  assert.deepEqual(tastoDelClimaRapido(acceso, { modo: "freddo" }), {
    acceso: true,
    perLEntita: true,
    freddo: true,
    gradi: "24°",
    impostati: "24°",
    ambiente: "26,4°",
    finestra: false,
  });
  assert.equal(tastoDelClimaRapido(spento, { modo: "freddo" }).gradi, "23°");
  /* «Su clima caldo non si vedono i gradi impostati e quelli della stanza»:
   * il termostato del caldo li ha come il condizionatore. */
  assert.equal(tastoDelClimaRapido(acceso, { modo: "caldo" }).gradi, "24°");
  assert.equal(tastoDelClimaRapido(acceso, { modo: "caldo" }).impostati, "24°");
  assert.equal(tastoDelClimaRapido(spento, { modo: "caldo" }).ambiente, "22,6°");
  /* Un termosifone che e' solo un interruttore non ha gradi. */
  const termo = tastoDelClimaRapido({ state: "on", attributes: {} }, { modo: "caldo" });
  assert.deepEqual([termo.gradi, termo.impostati, termo.ambiente], ["", "", ""]);
  assert.equal(tastoDelClimaRapido(acceso, { modo: "caldo" }).freddo, false);
  /* Il termostato coi due obiettivi scrive la coppia, non «null°». */
  const coppia = {
    state: "heat_cool",
    attributes: { temperature: null, target_temp_low: 20, target_temp_high: 26 },
  };
  assert.equal(tastoDelClimaRapido(coppia, { modo: "freddo" }).gradi, "20° – 26°");
  /* Acceso dal telecomando: per Home Assistant e' spento, i watt dicono di no. */
  const daiWatt = tastoDelClimaRapido(spento, { modo: "freddo", accesoDaiWatt: true });
  assert.equal(daiWatt.acceso, true);
  assert.equal(daiWatt.perLEntita, false);
  assert.equal(tastoDelClimaRapido(acceso, { accesoDaiWatt: false }).acceso, false);
  assert.equal(tastoDelClimaRapido(null).acceso, false);
  assert.equal(tastoDelClimaRapido({ state: "unavailable" }).acceso, false);
});

test("i passi: quelli dell'unita', poi quelli della casa, e in Caldo il riscaldamento", () => {
  const perUnita = { "climate.camera": { mode: "cool", temperature: 24, fan: "low" } };
  const globale = { mode: "dry", temperature: 27, fan: "" };
  assert.deepEqual(passiDelClimaRapido("climate.camera", "freddo", { perUnita, globale }), [
    { service: "set_hvac_mode", data: { hvac_mode: "cool" } },
    { service: "set_temperature", data: { temperature: 24 } },
    { service: "set_fan_mode", data: { fan_mode: "low" } },
  ]);
  assert.deepEqual(passiDelClimaRapido("climate.salone", "freddo", { perUnita, globale }), [
    { service: "set_hvac_mode", data: { hvac_mode: "dry" } },
    { service: "set_temperature", data: { temperature: 27 } },
  ]);
  /* In Caldo, senza niente di detto, si scalda e basta; il freddo scelto
   * per un'unita' diventa caldo, come nel popup. */
  assert.deepEqual(passiDelClimaRapido("climate.salone", "caldo", { perUnita, globale }), [
    { service: "set_hvac_mode", data: { hvac_mode: "heat" } },
  ]);
  assert.equal(
    passiDelClimaRapido("climate.camera", "caldo", { perUnita }).at(0).data.hvac_mode,
    "heat",
  );
});

test("il tocco: spegne quello acceso, accende coi passi distanziati, e gli interruttori nel loro dominio", () => {
  assert.deepEqual(toccoDelClimaRapido("climate.camera", { acceso: true }), [
    {
      domain: "climate",
      service: "set_hvac_mode",
      data: { entity_id: "climate.camera", hvac_mode: "off" },
      ritardo: 0,
    },
  ]);
  const passi = passiDelClimaRapido("climate.camera", "freddo", {
    globale: { mode: "cool", temperature: 26, fan: "auto" },
  });
  const chiamate = toccoDelClimaRapido("climate.camera", { acceso: false, passi });
  assert.deepEqual(
    chiamate.map((c) => [c.service, c.ritardo]),
    [
      ["set_hvac_mode", 0],
      ["set_temperature", PAUSA_FRA_I_PASSI],
      ["set_fan_mode", PAUSA_FRA_I_PASSI * 2],
    ],
  );
  assert.ok(chiamate.every((c) => c.data.entity_id === "climate.camera"));
  assert.deepEqual(toccoDelClimaRapido("input_boolean.termo_bagno", { acceso: false }), [
    {
      domain: "input_boolean",
      service: "turn_on",
      data: { entity_id: "input_boolean.termo_bagno" },
      ritardo: 0,
    },
  ]);
  assert.equal(toccoDelClimaRapido("switch.termo", { acceso: true })[0].service, "turn_off");
  assert.deepEqual(toccoDelClimaRapido("", {}), []);
});

test("la riga in fondo: il termosifone in Caldo, i passi di ogni unita' o quelli della casa", () => {
  assert.equal(suggerimentoDelClimaRapido("caldo"), "caldo");
  assert.equal(suggerimentoDelClimaRapido("freddo", { perUnita: {} }), "globale");
  assert.equal(
    suggerimentoDelClimaRapido("freddo", { perUnita: { "climate.a": { mode: "cool" } } }),
    "perUnita",
  );
});

/* ── il disegno sul tablet ──────────────────────────────────────────────── */

const STATI = {
  "climate.salone": {
    state: "cool",
    attributes: { temperature: 24, current_temperature: 26.4, hvac_modes: ["off", "cool", "heat"] },
  },
  "climate.camera": {
    state: "off",
    attributes: { current_temperature: 22.6, hvac_modes: ["off", "cool", "heat"] },
  },
  "input_boolean.termo_bagno": { state: "on", attributes: {} },
  "switch.caldaia": {
    state: "on",
    last_changed: new Date(Date.now() - 25 * 60000).toISOString(),
    attributes: {},
  },
  "switch.termocamino": { state: "off", attributes: {} },
};
globalThis.__HASS__ = {
  states: Object.fromEntries(Object.entries(STATI).map(([id, s]) => [id, { entity_id: id, ...s }])),
};
const { anteprimaDellaPagina } = await import("../src/sections/plancia-a-muro-section.js");

const FONTE = Object.freeze({
  stanze: [
    { id: "salone", name: "Salone", icona: "mdi:sofa" },
    { id: "bagno", name: "Bagno", icona: "mdi:shower" },
  ],
  clima: [
    { entity: "climate.salone", name: "Salone", room: "salone", tipo: "pompa" },
    { entity: "climate.camera", name: "Camera", tipo: "clima" },
    { entity: "input_boolean.termo_bagno", name: "Bagno", room: "Bagno", tipo: "termo" },
  ],
  termico: [
    { name: "Caldaia", entity: "switch.caldaia", icon: "🔥", seCe: true },
    { name: "Termocamino", entity: "switch.termocamino", icon: "♨️" },
    { name: "Aspiratore", entity: "switch.che_non_ce", icon: "💨", seCe: true },
  ],
  rapido: { globale: null, perUnita: {} },
  luci: [],
  azioni: [],
});
const disegnata = (zona, altro = {}) =>
  anteprimaDellaPagina(
    muroPulito({ pagine: [{ id: "p1", modello: "clima", vista: "rapido", zona, ...altro }] }),
    0,
    FONTE,
  );

test("in Freddo: le linguette, un tasto quadrato per unita', i gradi e il colore dell'acceso", () => {
  const html = disegnata("freddo");
  assert.match(html, /<div class="mu-zone" role="tablist">/);
  assert.match(html, /data-mu-zona="freddo" aria-selected="true"/);
  assert.match(html, /data-mu-zona="caldo" aria-selected="false"/);
  assert.doesNotMatch(html, /data-mu-zona="termostato"/);
  const tasti = [...html.matchAll(/<button type="button" class="mu-cr-tasto[^"]*"[^>]*>/g)];
  assert.equal(tasti.length, 2);
  assert.match(
    html,
    /class="mu-cr-tasto on-freddo" data-mu-fa="clima-rapido" data-mu-entita="climate\.salone" data-mu-modo-rapido="freddo" aria-pressed="true"><span class="mu-cr-gradi" aria-label="Impostati 24°">24°<\/span><span class="mu-cr-ambiente" aria-label="Nella stanza 26,4°"><svg class="mu-cr-termometro"[^>]*>(?:(?!<\/svg>)[\s\S])*<\/svg>26,4°<\/span>/,
  );
  assert.match(
    html,
    /class="mu-cr-tasto" data-mu-fa="clima-rapido" data-mu-entita="climate\.camera"[^>]*><span class="mu-cr-ambiente" aria-label="Nella stanza 22,6°">(?:(?!<\/span>)[\s\S])*22,6°<\/span>/,
  );
  /* La stanza disegnata, solo qui sul muro: dall'icona della stanza (il
   * divano del salone), e senza stanza dal nome dell'unita' (la camera);
   * acceso, la stoffa del freddo e la bolla col fiocco. */
  assert.match(
    html,
    /data-mu-entita="climate\.salone"[^>]*>(?:(?!<\/button>)[\s\S])*?data-mu-stanza="soggiorno"[^>]*><svg class="mu-cr-disegno"(?:(?!<\/button>)[\s\S])*?#5cc8f7(?:(?!<\/button>)[\s\S])*?class="mu-cr-bolla"/,
  );
  assert.match(
    html,
    /data-mu-entita="climate\.camera"[^>]*>(?:(?!<\/button>)[\s\S])*?data-mu-stanza="camera"/,
  );
  assert.doesNotMatch(
    html,
    /data-mu-entita="climate\.camera"[^>]*>(?:(?!<\/button>)[\s\S])*?mu-cr-bolla/,
  );
  assert.match(html, /<span class="mu-cr-nome">Salone<\/span>/);
  /* Niente voci termiche in Freddo, e la riga coi passi di tutta la casa. */
  assert.doesNotMatch(html, /mu-cr-termico/);
  assert.match(
    html,
    /<p class="mu-cr-suggerimento">Toccando una stanza · Raffrescamento · 26°C · ventola auto<\/p>/,
  );
  /* Niente schede del clima. */
  assert.doesNotMatch(html, /mu-g6/);
});

test("in Caldo: i termosifoni, le voci termiche col loro ON e OFF, e il suggerimento del popup", () => {
  const html = disegnata("caldo");
  assert.match(html, /data-mu-zona="caldo" aria-selected="true"/);
  assert.match(
    html,
    /class="mu-cr-tasto on-caldo"[^>]*data-mu-entita="input_boolean\.termo_bagno"/,
  );
  assert.match(
    html,
    /data-mu-entita="input_boolean\.termo_bagno"[^>]*>(?:(?!<\/button>)[\s\S])*?data-mu-stanza="bagno"(?:(?!<\/button>)[\s\S])*?#fb923c/,
  );
  /* In Caldo i gradi del termostato, come in Freddo; il termosifone che e'
   * solo un interruttore non ne ha. */
  assert.match(
    html,
    /data-mu-entita="climate\.salone"[^>]*><span class="mu-cr-gradi" aria-label="Impostati 24°">24°<\/span>/,
  );
  assert.doesNotMatch(
    html,
    /data-mu-entita="input_boolean\.termo_bagno"[^>]*>(?:(?!<\/button>)[\s\S])*?mu-cr-(?:gradi|ambiente)/,
  );
  assert.match(html, /<div class="mu-cr-termico">/);
  assert.match(
    html,
    /<button type="button" class="mu-cr-riga on" data-mu-fa="termico" data-mu-entita="switch\.caldaia" aria-pressed="true">[\s\S]*?Caldaia[\s\S]*?ON<small>da 25 min<\/small>/,
  );
  assert.match(
    html,
    /data-mu-entita="switch\.termocamino" aria-pressed="false">[\s\S]*?Termocamino<\/span><span class="mu-cr-tstato"><i aria-hidden="true"><\/i>OFF/,
  );
  /* La caldaia storica che Home Assistant non conosce non c'e'. */
  assert.doesNotMatch(html, /switch\.che_non_ce/);
  assert.match(
    html,
    /<p class="mu-cr-suggerimento">Tocca una stanza per accendere il termosifone<\/p>/,
  );
});

test("con i passi di ogni unita' la riga lo dice, e una pagina sul Termostato si apre in Freddo", () => {
  const html = anteprimaDellaPagina(
    muroPulito({ pagine: [{ id: "p1", modello: "clima", vista: "rapido", zona: "termostato" }] }),
    0,
    { ...FONTE, rapido: { globale: null, perUnita: { "climate.camera": { mode: "cool" } } } },
  );
  assert.match(html, /data-mu-zona="freddo" aria-selected="true"/);
  assert.match(html, /Tocca una stanza: ogni unità accende con i suoi passi/);
});

test("senza unita' lo dice, e le schede di sempre restano quelle di serie", () => {
  const vuota = anteprimaDellaPagina(
    muroPulito({ pagine: [{ id: "p1", modello: "clima", vista: "rapido", zona: "caldo" }] }),
    0,
    { ...FONTE, clima: [] },
  );
  assert.match(vuota, /<p class="mu-cr-vuoto">Nessun termosifone configurato<\/p>/);
  const schede = anteprimaDellaPagina(
    muroPulito({ pagine: [{ id: "p1", modello: "clima", zona: "freddo" }] }),
    0,
    FONTE,
  );
  assert.doesNotMatch(schede, /mu-cr-tasto/);
  assert.match(schede, /mu-g6/);
});

test("il tocco del tablet passa dal nucleo, e il foglio ha i tasti per i due temi", () => {
  assert.match(sezione, /case "clima-rapido":\s*toccaIlClimaRapido\(/);
  assert.match(sezione, /toccoDelClimaRapido\(id, \{ acceso: ora, passi \}\)/);
  assert.match(sezione, /case "termico": \{/);
  /* Quadrati dove i contenitori non ci sono; dove ci sono, la carta prende
   * la misura che la griglia le da' (`il-clima-rapido-al-muro.test.js`). */
  assert.match(sezione, /\.mu-cr-tasto\{position:relative;aspect-ratio:1\/1;/);
  assert.match(
    sezione,
    /\.mu-cr-tasto\.on-freddo\{background:linear-gradient\(135deg,#7dd3fc 0%,#0ea5e9 100%\)/,
  );
  assert.match(
    sezione,
    /\.mu-cr-tasto\.on-caldo\{background:linear-gradient\(135deg,#fca5a5 0%,#ef4444 100%\)/,
  );
  /* Da spento la carta del tema, scuro o chiaro. */
  assert.match(
    sezione,
    /background:var\(--card-bg\);border:2px solid color-mix\(in srgb,var\(--text\) 10%,transparent\)/,
  );
  /* E il pannello legge le voci termiche anche quando legge da se'. */
  assert.match(sezione, /termico: readJson\("cd_termico_caldo", null\),/);
});
