/* I modi della casa: Casa, Notte, Fuori e il rientro.
 *
 * «Quando inserisco la Notte la casa deve spegnere le luci e chiudere le
 * tapparelle da sola, anche se l'antifurto lo inserisco dal pannello.» Le
 * regole stanno nella plancia (`core/i-modi-della-casa.js`), il ponte le
 * esegue guardando la centrale (`src/i-modi-della-casa.js`).
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  centraliDaGuardare,
  chiamateDelModo,
  impostazioniPulite,
  laRegolaFaQualcosa,
  modoDelCambio,
} from "../plancia/src/core/i-modi-della-casa.js";
import { ModiDellaCasa } from "../src/i-modi-della-casa.js";
import { Commissioni } from "../src/commissioni.js";

const CASA = () =>
  new Map([
    ["alarm_control_panel.casa", { state: "disarmed", attributes: {} }],
    ["light.soggiorno", { state: "on", attributes: {} }],
    ["light.cucina", { state: "on", attributes: {} }],
    ["light.lumino", { state: "on", attributes: {} }],
    ["light.camera", { state: "off", attributes: {} }],
    [
      "cover.soggiorno",
      { state: "open", attributes: { device_class: "shutter", supported_features: 15 } },
    ],
    ["cover.camera", { state: "closed", attributes: { device_class: "shutter" } }],
    ["cover.cancello", { state: "open", attributes: { device_class: "gate" } }],
    ["cover.garage", { state: "open", attributes: { device_class: "garage" } }],
    ["cover.tenda", { state: "open", attributes: { supported_features: 1 } }],
    ["climate.soggiorno", { state: "heat", attributes: { temperature: 21 } }],
    ["climate.camera", { state: "off", attributes: { temperature: 20 } }],
    [
      "climate.studio",
      { state: "heat_cool", attributes: { target_temp_low: 20, target_temp_high: 25 } },
    ],
  ]);

const NOTTE = {
  attivi: true,
  notte: { luci: "spegni", tapparelle: "chiudi", clima: 18, scene: ["scene.buonanotte"] },
  fuori: { luci: "spegni", clima: "spegni" },
  rientro: { tapparelle: "apri", scene: ["script.bentornati"] },
  tranne: ["light.lumino"],
};

test("le regole: si tiene solo quello che e' una regola", () => {
  const r = impostazioniPulite(
    JSON.stringify({
      attivi: "si",
      notte: {
        luci: "accendi",
        tapparelle: "apri",
        clima: "99",
        scene: ["scene.ok", "light.no", "x"],
      },
      fuori: { clima: "17,5" },
      tranne: ["light.lumino", "non un id"],
    }),
  );
  assert.equal(r.attivi, false, "acceso solo con true");
  assert.deepEqual(r.notte, { luci: "", tapparelle: "", clima: "", scene: ["scene.ok"] });
  assert.equal(r.fuori.clima, 17.5);
  assert.deepEqual(r.tranne, ["light.lumino"]);
  assert.equal(laRegolaFaQualcosa(r.notte), true);
  assert.equal(laRegolaFaQualcosa(r.casa), false);
  assert.deepEqual(impostazioniPulite(null).rientro, {
    luci: "",
    tapparelle: "",
    clima: "",
    scene: [],
  });
});

test("il modo: si guarda dove arriva la centrale", () => {
  assert.equal(modoDelCambio("disarmed", "armed_night"), "notte");
  assert.equal(modoDelCambio("arming", "armed_away"), "fuori");
  assert.equal(modoDelCambio("disarmed", "armed_vacation"), "fuori");
  assert.equal(modoDelCambio("disarmed", "armed_home"), "casa");
  assert.equal(modoDelCambio("armed_away", "disarmed"), "rientro");
  assert.equal(modoDelCambio("pending", "disarmed"), "rientro");
  assert.equal(
    modoDelCambio("arming", "disarmed"),
    "",
    "un inserimento annullato non e' un rientro",
  );
  assert.equal(modoDelCambio("disarmed", "arming"), "");
  assert.equal(modoDelCambio("armed_night", "armed_night"), "");
  assert.equal(modoDelCambio("disarmed", "armed_custom_bypass"), "");
});

test("la Notte: le scene, le luci accese tranne le eccezioni, le tapparelle vere, il clima acceso", () => {
  const chiamate = chiamateDelModo("notte", NOTTE, CASA());
  assert.deepEqual(chiamate, [
    { domain: "scene", service: "turn_on", data: { entity_id: "scene.buonanotte" }, cosa: "scene" },
    {
      domain: "light",
      service: "turn_off",
      data: { entity_id: ["light.cucina", "light.soggiorno"] },
      cosa: "luci",
    },
    /* Ne' il cancello, ne' il garage, ne' quella gia' chiusa, ne' la tenda che
     * sa solo aprirsi. */
    {
      domain: "cover",
      service: "close_cover",
      data: { entity_id: ["cover.soggiorno"] },
      cosa: "tapparelle",
    },
    /* Il termostato a due numeri non si tocca, quello spento nemmeno. */
    {
      domain: "climate",
      service: "set_temperature",
      data: { entity_id: ["climate.soggiorno"], temperature: 18 },
      cosa: "clima",
    },
  ]);
});

test("Fuori spegne il clima acceso; il rientro riapre e lancia il suo script", () => {
  const fuori = chiamateDelModo("fuori", NOTTE, CASA());
  assert.deepEqual(
    fuori.find((c) => c.cosa === "clima"),
    {
      domain: "climate",
      service: "turn_off",
      data: { entity_id: ["climate.soggiorno", "climate.studio"] },
      cosa: "clima",
    },
  );
  const rientro = chiamateDelModo("rientro", NOTTE, CASA());
  assert.deepEqual(
    rientro.map((c) => [c.domain, c.service, c.data.entity_id]),
    [
      ["script", "turn_on", "script.bentornati"],
      ["cover", "open_cover", ["cover.camera"]],
    ],
  );
  assert.deepEqual(chiamateDelModo("casa", NOTTE, CASA()), [], "Casa senza regola non fa niente");
});

test("le centrali: quelle scelte in plancia, altrimenti tutte", () => {
  const tutte = ["light.x", "alarm_control_panel.b", "alarm_control_panel.a"];
  assert.deepEqual(centraliDaGuardare({}, tutte), [
    "alarm_control_panel.a",
    "alarm_control_panel.b",
  ]);
  assert.deepEqual(
    centraliDaGuardare(
      {
        cd_entity_overrides: JSON.stringify({
          "dm.security_centrale_allarme": "alarm_control_panel.b",
        }),
        cd_centrali: JSON.stringify([
          { caselle: { "dm.security_centrale_allarme": "alarm_control_panel.c" } },
        ]),
      },
      tutte,
    ),
    ["alarm_control_panel.b", "alarm_control_panel.c"],
  );
});

function ponteFinto(regole) {
  const stati = CASA();
  const chiamate = [];
  let ora = Date.UTC(2026, 11, 8, 23, 0, 0);
  const modi = new ModiDellaCasa({
    casa: { chiedi: async (m) => chiamate.push(m) },
    configurazione: {
      leggi: () => ({ snapshot: { values: { cd_modi_della_casa: JSON.stringify(regole) } } }),
    },
    tutti: () => stati,
    adesso: () => ora,
  });
  return { modi, stati, chiamate, avanti: (ms) => (ora += ms) };
}

test("il ponte: al primo sguardo impara, poi alla Notte spegne e chiude", async () => {
  const { modi, stati, chiamate, avanti } = ponteFinto(NOTTE);
  stati.set("alarm_control_panel.casa", { state: "armed_night" });
  assert.equal(await modi.battito(), null, "dopo l'avvio non si rifa' la notte");
  assert.equal(chiamate.length, 0);
  stati.set("alarm_control_panel.casa", { state: "disarmed" });
  await modi.battito();
  /* Il rientro: lo script e la tapparella della camera. */
  assert.deepEqual(
    chiamate.map((c) => `${c.domain}.${c.service}`),
    ["script.turn_on", "cover.open_cover"],
  );
  chiamate.length = 0;
  avanti(5 * 60_000);
  stati.set("alarm_control_panel.casa", { state: "arming" });
  await modi.battito();
  stati.set("alarm_control_panel.casa", { state: "armed_night" });
  const esito = await modi.battito();
  assert.deepEqual(
    chiamate.map((c) => `${c.domain}.${c.service}`),
    ["scene.turn_on", "light.turn_off", "cover.close_cover", "climate.set_temperature"],
  );
  assert.equal(chiamate[1].type, "call_service");
  assert.deepEqual(chiamate[1].service_data, { entity_id: ["light.cucina", "light.soggiorno"] });
  assert.deepEqual(esito.fatto, { scene: 1, luci: 2, tapparelle: 1, clima: 1 });
  assert.equal(modi.esito.modo, "notte");
});

test("il ponte: con le regole spente guarda e non fa niente", async () => {
  const { modi, stati, chiamate } = ponteFinto({ ...NOTTE, attivi: false });
  await modi.battito();
  stati.set("alarm_control_panel.casa", { state: "armed_away" });
  await modi.battito();
  assert.equal(chiamate.length, 0);
});

test("il ponte: una chiamata che non va non ferma le altre", async () => {
  const { modi, stati } = ponteFinto(NOTTE);
  const fatte = [];
  modi.casa = {
    chiedi: async (m) => {
      if (m.domain === "light") throw new Error("non risponde");
      fatte.push(m.domain);
    },
  };
  await modi.battito();
  stati.set("alarm_control_panel.casa", { state: "armed_night" });
  const esito = await modi.battito();
  assert.deepEqual(fatte, ["scene", "cover", "climate"]);
  assert.equal(esito.errori, 1);
});

test("il comando dello stato: solo chi e' entrato, anche dalle commissioni", async () => {
  const { modi, stati } = ponteFinto(NOTTE);
  await modi.battito();
  stati.set("alarm_control_panel.casa", { state: "armed_night" });
  await modi.battito();
  const anonimo = modi.rispondi({ id: 1, type: "ponte/modi-della-casa/stato" }, {});
  assert.equal(anonimo.error.code, "unauthorized");
  const commissioni = new Commissioni({
    casa: {},
    registro: { info() {}, attenzione() {}, errore() {} },
  });
  assert.ok(commissioni.riconosce({ type: "ponte/modi-della-casa/stato" }));
  const senza = await commissioni.rispondi(
    { id: 2, type: "ponte/modi-della-casa/stato" },
    { chiChiede: "u1" },
  );
  assert.equal(senza.error.code, "unknown_command");
  commissioni.modiDellaCasa = modi;
  const con = await commissioni.rispondi(
    { id: 3, type: "ponte/modi-della-casa/stato" },
    { chiChiede: "u1" },
  );
  assert.equal(con.success, true);
  assert.equal(con.result.ultimo.modo, "notte");
  assert.deepEqual(con.result.ultimo.fatto, { scene: 1, luci: 2, tapparelle: 1, clima: 1 });
});
