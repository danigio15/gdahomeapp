/* Il «Colpo d'occhio» messo in una stanza.
 *
 * Dal campo: «se a colpo d'occhio lo metti in una stanza… si potrebbe
 * scegliere delle 4 azioni rapide anche con qualcos'altro… o se ci fosse un 7
 * o 8 pollici i tasti diventano 6, con luci o termostato della stanza».
 *
 * Qui il modello puro: la stanza nel config, i tasti nuovi (luce, presa,
 * clima, tapparella, scena), quelli che una stanza propone, le colonne e i
 * comandi. */
import assert from "node:assert/strict";
import test from "node:test";

import {
  CHIAVE_STANZA_QUI,
  TIPI_DI_PARTENZA,
  climaDi,
  colonneDeiRiquadri,
  conEntita,
  idDiStanza,
  occhioDiPartenza,
  occhioPulito,
  riquadriDallaStanza,
  riquadriDelPannello,
  servizioDelClima,
  servizioDelModoDelClima,
  servizioDelRiquadro,
  servizioDellaTapparella,
  statoDelRiquadro,
} from "../src/core/colpo-d-occhio.js";

const s = (state, attributes = {}) => ({ state: String(state), attributes });

test("ogni stanza ha i suoi tasti nel config; la stanza del pannello no", () => {
  const o = occhioPulito({
    stanza: "cucina",
    riquadri: [{ tipo: "energia" }],
    perStanza: {
      "room-cucina": [
        { id: "a", tipo: "luce", entita: "light.lampadario" },
        { id: "a", tipo: "clima", entita: "climate.cucina" },
        { tipo: "astronave" },
      ],
      "room-camera": [],
      "con.punto": [{ tipo: "luce", entita: "light.x" }],
      "room-rotta": "niente",
    },
  });
  /* La stanza del pannello sta sull'apparecchio: nel config non entra. */
  assert.equal("stanza" in o, false);
  assert.equal(CHIAVE_STANZA_QUI.startsWith("dm_"), true);
  assert.deepEqual(Object.keys(o.perStanza), ["room-cucina", "room-camera"]);
  assert.deepEqual(
    o.perStanza["room-cucina"].map((r) => r.tipo),
    ["luce", "clima"],
  );
  assert.equal(new Set(o.perStanza["room-cucina"].map((r) => r.id)).size, 2);
  assert.deepEqual(occhioPulito({}).perStanza, {});
  assert.equal(idDiStanza("room-cucina"), "room-cucina");
  assert.equal(idDiStanza("a.b"), "");
});

test("i tasti di un pannello: i suoi, se no i proposti, se no quelli della casa", () => {
  const o = occhioPulito({
    riquadri: [{ id: "e", tipo: "energia" }],
    perStanza: { "room-cucina": [{ id: "l", tipo: "luce", entita: "light.lampadario" }] },
  });
  const proposti = riquadriDallaStanza(CUCINA);
  assert.deepEqual(
    riquadriDelPannello(o, "").riquadri.map((r) => r.id),
    ["e"],
  );
  assert.equal(riquadriDelPannello(o, "").da, "casa");
  assert.deepEqual(
    riquadriDelPannello(o, "room-cucina", proposti).riquadri.map((r) => r.id),
    ["l"],
  );
  assert.equal(riquadriDelPannello(o, "room-camera", proposti).da, "proposti");
  assert.equal(riquadriDelPannello(o, "room-camera", proposti).riquadri.length, 6);
  assert.equal(riquadriDelPannello(o, "room-vuota", []).da, "casa");
  /* Una stanza a cui si sono tolti tutti i tasti resta senza: e' una scelta. */
  const vuota = occhioPulito({ perStanza: { "room-cucina": [] } });
  assert.equal(riquadriDelPannello(vuota, "room-cucina", proposti).da, "stanza");
  assert.equal(riquadriDelPannello(vuota, "room-cucina", proposti).riquadri.length, 0);
  /* I proposti hanno id fissi: il tocco ritrova il tasto che ha toccato. */
  assert.deepEqual(
    riquadriDallaStanza(CUCINA).map((r) => r.id),
    riquadriDallaStanza(CUCINA).map((r) => r.id),
  );
});

test("i tasti nuovi: ognuno tiene solo un'entita' del suo dominio", () => {
  const o = occhioPulito({
    riquadri: [
      { tipo: "luce", entita: "light.lampadario" },
      { tipo: "luce", entita: "switch.isola" },
      { tipo: "presa", entita: "switch.forno" },
      { tipo: "clima", entita: "climate.cucina" },
      { tipo: "clima", entita: "sensor.temperatura" },
      { tipo: "tapparella", entita: "cover.finestra" },
      { tipo: "scena", entita: "scene.cena" },
      { tipo: "scena", entita: "light.no" },
    ],
  });
  assert.deepEqual(
    o.riquadri.map((r) => [r.tipo, r.entita]),
    [
      ["luce", "light.lampadario"],
      ["luce", "switch.isola"],
      ["presa", "switch.forno"],
      ["clima", "climate.cucina"],
      ["clima", ""],
      ["tapparella", "cover.finestra"],
      ["scena", "scene.cena"],
      ["scena", ""],
    ],
  );
  /* coi loro disegni e colori di serie */
  assert.equal(o.riquadri[0].disegno, "lights");
  assert.equal(o.riquadri[3].disegno, "thermometer");
  assert.equal(o.riquadri[5].disegno, "shutters");
  assert.ok(["luce", "presa", "clima", "tapparella", "scena", "apri"].every(conEntita));
  assert.ok(!["energia", "telecamere", "antifurto"].some(conEntita));
});

test("da zero si nasce ancora coi quattro di sempre", () => {
  assert.deepEqual(TIPI_DI_PARTENZA, ["energia", "telecamere", "antifurto", "apri"]);
  assert.deepEqual(
    occhioDiPartenza(null).riquadri.map((r) => r.tipo),
    ["energia", "telecamere", "antifurto", "apri"],
  );
  assert.deepEqual(
    occhioDiPartenza({}).riquadri.map((r) => r.tipo),
    ["energia", "telecamere", "antifurto", "apri"],
  );
});

const CUCINA = {
  id: "cucina",
  name: "Cucina",
  blocchi: [
    { key: "clima", voci: [{ entity: "climate.cucina", name: "Termostato" }] },
    {
      key: "luci",
      voci: [
        { entity: "light.lampadario", name: "Lampadario" },
        { entity: "light.sottopensile", name: "Sottopensile" },
        { entity: "switch.isola", name: "Isola" },
        { entity: "light.faretti", name: "Faretti" },
      ],
    },
    { key: "prese", voci: [{ entity: "switch.forno", name: "Forno" }] },
    { key: "coperture", voci: [{ entity: "cover.finestra", name: "Finestra" }] },
    { key: "altro", voci: [{ entity: "scene.cena", name: "Cena" }] },
  ],
};

test("una stanza propone fino a sei tasti: il clima, le luci, la finestra, la presa", () => {
  const r = riquadriDallaStanza(CUCINA);
  assert.deepEqual(
    r.map((x) => [x.tipo, x.entita, x.nome]),
    [
      ["clima", "climate.cucina", "Termostato"],
      ["luce", "light.lampadario", "Lampadario"],
      ["luce", "light.sottopensile", "Sottopensile"],
      ["luce", "switch.isola", "Isola"],
      ["tapparella", "cover.finestra", "Finestra"],
      ["presa", "switch.forno", "Forno"],
    ],
  );
  assert.equal(new Set(r.map((x) => x.id)).size, r.length);
  /* Con quattro posti: prima che aria fa, poi la luce. */
  assert.deepEqual(
    riquadriDallaStanza(CUCINA, 4).map((x) => x.tipo),
    ["clima", "luce", "luce", "luce"],
  );
  /* Una stanza piccola ci mette la scena, e avanzato posto altre luci. */
  const bagno = {
    blocchi: [
      { key: "luci", voci: [{ entity: "light.specchio" }] },
      { key: "altro", voci: [{ entity: "script.relax", name: "Relax" }] },
    ],
  };
  assert.deepEqual(
    riquadriDallaStanza(bagno).map((x) => [x.tipo, x.entita]),
    [
      ["luce", "light.specchio"],
      ["scena", "script.relax"],
    ],
  );
  assert.deepEqual(riquadriDallaStanza(null), []);
  /* e passano interi dalla pulizia */
  assert.equal(occhioPulito({ riquadri: r }).riquadri.length, 6);
});

test("sei tasti stanno in righe da tre, quattro in una da quattro", () => {
  assert.equal(colonneDeiRiquadri(4), 4);
  assert.equal(colonneDeiRiquadri(8), 4);
  assert.equal(colonneDeiRiquadri(12), 4);
  assert.equal(colonneDeiRiquadri(6), 3);
  assert.equal(colonneDeiRiquadri(3), 3);
  assert.equal(colonneDeiRiquadri(5), 3);
  assert.equal(colonneDeiRiquadri(9), 3);
});

test("una luce o una presa: accesa o spenta, la luminosita', un tocco la cambia", () => {
  const luce = { tipo: "luce", entita: "light.lampadario" };
  const states = {
    "light.lampadario": s("on", { brightness: 128 }),
    "switch.forno": s("off"),
    "light.rotta": s("unavailable"),
  };
  assert.deepEqual(statoDelRiquadro(luce, states), {
    configurato: true,
    acceso: true,
    percento: 50,
  });
  assert.equal(statoDelRiquadro({ tipo: "presa", entita: "switch.forno" }, states).acceso, false);
  assert.equal(statoDelRiquadro({ tipo: "luce", entita: "light.rotta" }, states).muto, true);
  assert.equal(statoDelRiquadro({ tipo: "luce", entita: "" }, states).configurato, false);
  assert.deepEqual(servizioDelRiquadro(luce), {
    domain: "light",
    service: "toggle",
    data: { entity_id: "light.lampadario" },
  });
  assert.equal(servizioDelRiquadro({ tipo: "presa", entita: "input_boolean.x" }).service, "toggle");
  assert.equal(servizioDelRiquadro({ tipo: "scena", entita: "scene.cena" }).service, "turn_on");
  assert.equal(servizioDelRiquadro({ tipo: "scena", entita: "button.campana" }).service, "press");
  assert.equal(servizioDelRiquadro({ tipo: "clima", entita: "climate.cucina" }), null);
  assert.equal(servizioDelRiquadro({ tipo: "luce", entita: "" }), null);
});

test("il clima: un passo su o giu', dentro i limiti del termostato", () => {
  const states = {
    "climate.cucina": s("heat", {
      current_temperature: 20.5,
      temperature: 21,
      target_temp_step: 0.5,
      min_temp: 16,
      max_temp: 21.5,
      hvac_modes: ["off", "heat"],
      hvac_action: "heating",
    }),
    "climate.senza": s("off", { current_temperature: 18 }),
  };
  const c = climaDi("climate.cucina", states);
  assert.equal(c.attuale, 20.5);
  assert.equal(c.obiettivo, 21);
  assert.deepEqual(c.modi, ["off", "heat"]);
  assert.equal(c.azione, "heating");
  assert.equal(servizioDelClima("climate.cucina", states, 1).data.temperature, 21.5);
  /* al massimo si resta li' */
  states["climate.cucina"].attributes.temperature = 21.5;
  assert.equal(servizioDelClima("climate.cucina", states, 1).data.temperature, 21.5);
  assert.equal(servizioDelClima("climate.cucina", states, -1).data.temperature, 21);
  /* senza temperatura voluta si parte da quella che fa, col passo di serie */
  assert.equal(servizioDelClima("climate.senza", states, 1).data.temperature, 18.5);
  assert.equal(servizioDelClima("climate.niente", states, 1), null);
  assert.deepEqual(servizioDelModoDelClima("climate.cucina", "off"), {
    domain: "climate",
    service: "set_hvac_mode",
    data: { entity_id: "climate.cucina", hvac_mode: "off" },
  });
  assert.equal(servizioDelModoDelClima("climate.cucina", "rm -rf"), null);
  assert.equal(statoDelRiquadro({ tipo: "clima", entita: "climate.senza" }, states).acceso, false);
});

test("la tapparella: dov'e', se si muove, e i suoi tre tasti", () => {
  const states = {
    "cover.finestra": s("open", { current_position: 60 }),
    "cover.giu": s("closing"),
  };
  const st = statoDelRiquadro({ tipo: "tapparella", entita: "cover.finestra" }, states);
  assert.equal(st.posizione, 60);
  assert.equal(st.aperta, true);
  assert.equal(st.inMoto, false);
  assert.equal(statoDelRiquadro({ tipo: "tapparella", entita: "cover.giu" }, states).inMoto, true);
  assert.equal(servizioDellaTapparella("cover.finestra", "su").service, "open_cover");
  assert.equal(servizioDellaTapparella("cover.finestra", "ferma").service, "stop_cover");
  assert.equal(servizioDellaTapparella("cover.finestra", "giu").service, "close_cover");
  assert.equal(servizioDellaTapparella("cover.finestra", "boh"), null);
  assert.equal(servizioDellaTapparella("light.no", "su"), null);
});
