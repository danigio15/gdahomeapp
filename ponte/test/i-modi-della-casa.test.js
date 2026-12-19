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
  centraleSaLaNotte,
  centraliDaGuardare,
  chiamateDelModo,
  dentroLaFascia,
  eAppenaPassata,
  impostazioniPulite,
  laCentraleVuoleIlCodice,
  laRegolaFaQualcosa,
  minutiDelGiorno,
  minutiDellOra,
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

/* L'arrivo col navigatore: «a dieci minuti da casa il clima si accende e le
 * tapparelle si aprono, senza aspettare di disinserire». */
const ARRIVO = {
  ...NOTTE,
  rientro: { tapparelle: "apri", clima: 22, scene: ["script.bentornati"] },
  arrivo: { attivo: true, minuti: 10 },
};
const CASA_QUI = { latitude: 41.9, longitude: 12.5, radius: 100 };
/* A circa 150 metri: il civico accanto, il parcheggio sotto casa. */
const QUASI_QUI = { lat: 41.9013, lon: 12.5 };

function arrivoFinto(regole = ARRIVO) {
  const finto = ponteFinto(regole);
  finto.stati.set("zone.home", { state: "0", attributes: CASA_QUI });
  finto.stati.set("climate.camera", {
    state: "off",
    attributes: { temperature: 20, supported_features: 1 | 128 },
  });
  finto.stati.set("person.qualcuno", { state: "not_home", attributes: {} });
  return finto;
}

test("le regole dell'arrivo: spento di serie, minuti fra quelli che hanno senso", () => {
  assert.deepEqual(impostazioniPulite(null).arrivo, { attivo: false, minuti: 10 });
  assert.deepEqual(impostazioniPulite({ arrivo: { attivo: "si", minuti: 7 } }).arrivo, {
    attivo: false,
    minuti: 10,
  });
  assert.deepEqual(impostazioniPulite({ arrivo: { attivo: true, minuti: 20 } }).arrivo, {
    attivo: true,
    minuti: 20,
  });
});

test("il clima spento si accende solo all'arrivo, non al disinserimento", () => {
  const stati = CASA();
  stati.set("climate.camera", {
    state: "off",
    attributes: { temperature: 20, supported_features: 1 | 128 },
  });
  stati.set("climate.vecchio", {
    state: "off",
    attributes: { temperature: 19, supported_features: 1 },
  });
  const regole = { rientro: { clima: 22 } };
  assert.deepEqual(
    chiamateDelModo("rientro", regole, stati).map((c) => [c.service, c.data.entity_id]),
    [["set_temperature", ["climate.soggiorno"]]],
  );
  assert.deepEqual(
    chiamateDelModo("rientro", regole, stati, { accendiIlClima: true }).map((c) => [
      c.service,
      c.data.entity_id,
    ]),
    [
      /* Quello che non sa accendersi da solo resta spento; il termostato a
       * due numeri anche. */
      ["turn_on", ["climate.camera"]],
      ["set_temperature", ["climate.soggiorno", "climate.camera"]],
    ],
  );
});

test("l'arrivo: a casa e in tempo, la casa fa il rientro una volta sola", async () => {
  const { modi, stati, chiamate, avanti } = arrivoFinto();
  const r = await modi.arrivo({ ...QUASI_QUI, minuti: 9 });
  assert.equal(r.fatto, true);
  assert.deepEqual(
    chiamate.map((c) => `${c.domain}.${c.service}`),
    ["script.turn_on", "cover.open_cover", "climate.turn_on", "climate.set_temperature"],
  );
  /* Il soggiorno, e la camera accesa e portata a 22 gradi: due climi, non
   * tre. */
  assert.deepEqual(r.esito.fatto, { scene: 1, tapparelle: 1, clima: 2 });
  assert.equal(modi.stato().ultimo.da, "navigatore");
  assert.equal(modi.stato().ultimo.modo, "rientro");
  /* L'altro telefono in macchina, un minuto dopo: gia' fatto. */
  chiamate.length = 0;
  avanti(60_000);
  assert.equal((await modi.arrivo({ ...QUASI_QUI, minuti: 8 })).perche, "gia");
  /* Arrivati, si disinserisce: il rientro non si rifa'. */
  await modi.battito();
  stati.set("alarm_control_panel.casa", { state: "armed_away" });
  await modi.battito();
  chiamate.length = 0;
  avanti(9 * 60_000);
  stati.set("alarm_control_panel.casa", { state: "disarmed" });
  await modi.battito();
  assert.equal(chiamate.length, 0);
});

test("l'arrivo: cosa ferma la casa", async () => {
  const casi = [
    [{ ...ARRIVO, arrivo: { attivo: false } }, { ...QUASI_QUI, minuti: 5 }, "spento"],
    [{ ...ARRIVO, attivi: false }, { ...QUASI_QUI, minuti: 5 }, "spento"],
    [{ ...ARRIVO, rientro: {} }, { ...QUASI_QUI, minuti: 5 }, "niente"],
    [ARRIVO, { ...QUASI_QUI, minuti: 25 }, "presto"],
    [ARRIVO, { ...QUASI_QUI, minuti: "dieci" }, "minuti"],
    /* Un chilometro piu' in la': il supermercato, non casa. */
    [ARRIVO, { lat: 41.909, lon: 12.5, minuti: 5 }, "lontano"],
    [ARRIVO, { minuti: 5 }, "lontano"],
  ];
  for (const [regole, detto, perche] of casi) {
    const { modi, chiamate } = arrivoFinto(regole);
    assert.equal((await modi.arrivo(detto)).perche, perche, perche);
    assert.equal(chiamate.length, 0);
  }
  /* Con qualcuno in casa la casa e' gia' viva. */
  const { modi, stati, chiamate } = arrivoFinto();
  stati.set("person.qualcuno", { state: "home", attributes: {} });
  assert.equal((await modi.arrivo({ ...QUASI_QUI, minuti: 5 })).perche, "in-casa");
  /* Senza la zona di casa non si sa dov'e' casa. */
  stati.set("person.qualcuno", { state: "not_home", attributes: {} });
  stati.delete("zone.home");
  assert.equal((await modi.arrivo({ ...QUASI_QUI, minuti: 5 })).perche, "lontano");
  assert.equal(chiamate.length, 0);
});

test("l'arrivo dalle commissioni: solo chi e' entrato, e lo stato dice l'arrivo", async () => {
  const { modi } = arrivoFinto();
  const commissioni = new Commissioni({
    casa: {},
    registro: { info() {}, attenzione() {}, errore() {} },
  });
  commissioni.modiDellaCasa = modi;
  const detto = { id: 1, type: "ponte/modi-della-casa/arrivo", ...QUASI_QUI, minuti: 5 };
  assert.ok(commissioni.riconosce(detto));
  const anonimo = await commissioni.rispondi(detto, {});
  assert.equal(anonimo.success, false);
  const stato = await commissioni.rispondi(
    { id: 2, type: "ponte/modi-della-casa/stato" },
    { chiChiede: "u1" },
  );
  assert.deepEqual(stato.result.arrivo, { attivo: true, minuti: 10 });
  const con = await commissioni.rispondi({ ...detto, id: 3 }, { chiChiede: "u1" });
  assert.equal(con.success, true);
  assert.equal(con.result.fatto, true);
});

/* La Notte automatica: «la sera la Notte se e' disinserito, il Totale non si
 * tocca, la mattina si disinserisce; e se di notte il Totale si toglie, dopo
 * qualche minuto torna la Notte». */
const CENTRALE = "alarm_control_panel.centrale_di_prova";
const NOTTE_AUTO = {
  notteAutomatica: {
    attiva: true,
    centrale: CENTRALE,
    sera: "23:30",
    mattina: "07:00",
    minuti: 10,
  },
};

function notteFinta(regole = NOTTE_AUTO, { codice = false, cartella = null } = {}) {
  const stati = new Map([
    [
      CENTRALE,
      {
        state: "disarmed",
        attributes: {
          friendly_name: "Centrale di prova",
          supported_features: 1 | 2 | 4,
          ...(codice ? { code_format: "number", code_arm_required: true } : {}),
        },
      },
    ],
  ]);
  const chiamate = [];
  const avvisi = [];
  let ora = Date.UTC(2026, 9, 15, 23, 29, 50);
  const modi = new ModiDellaCasa({
    casa: { chiedi: async (m) => chiamate.push(m) },
    configurazione: {
      leggi: () => ({ snapshot: { values: { cd_modi_della_casa: JSON.stringify(regole) } } }),
    },
    tutti: () => stati,
    notifiche: { consegna: async (evento) => avvisi.push(evento) },
    fuso: "UTC",
    cartella,
    adesso: () => ora,
  });
  const metti = (stato) => stati.set(CENTRALE, { ...stati.get(CENTRALE), state: stato });
  const alle = (h, m, s = 0) => (ora = Date.UTC(2026, 9, h < 12 ? 16 : 15, h, m, s));
  const servizi = () =>
    chiamate.filter((c) => c.type === "call_service").map((c) => `${c.domain}.${c.service}`);
  return { modi, stati, chiamate, avvisi, metti, alle, servizi, avanti: (ms) => (ora += ms) };
}

test("le regole della Notte automatica: spenta di serie, orari e minuti sensati", () => {
  assert.deepEqual(impostazioniPulite(null).notteAutomatica, {
    attiva: false,
    centrale: "",
    sera: "23:30",
    mattina: "07:00",
    minuti: 10,
  });
  assert.deepEqual(
    impostazioniPulite({
      notteAutomatica: {
        attiva: "si",
        centrale: "light.no",
        sera: "25:00",
        mattina: "6:45",
        minuti: 7,
      },
    }).notteAutomatica,
    { attiva: false, centrale: "", sera: "23:30", mattina: "06:45", minuti: 10 },
  );
  assert.equal(impostazioniPulite(NOTTE_AUTO).notteAutomatica.minuti, 10);
  assert.equal(impostazioniPulite({ notteAutomatica: { minuti: 45 } }).notteAutomatica.minuti, 45);
});

test("la fascia e le ore che passano, anche a cavallo della mezzanotte", () => {
  assert.equal(minutiDellOra("23:30"), 1410);
  assert.equal(minutiDellOra("7:00"), null);
  assert.equal(dentroLaFascia(1420, "23:30", "07:00"), true);
  assert.equal(dentroLaFascia(60, "23:30", "07:00"), true);
  assert.equal(dentroLaFascia(420, "23:30", "07:00"), false, "alle 07:00 la fascia e' finita");
  assert.equal(dentroLaFascia(720, "23:30", "07:00"), false);
  assert.equal(dentroLaFascia(30, "00:15", "06:00"), true);
  assert.equal(dentroLaFascia(30, "06:00", "06:00"), false);
  assert.equal(eAppenaPassata(1409, 1410, "23:30"), true);
  assert.equal(eAppenaPassata(1410, 1410, "23:30"), false);
  assert.equal(eAppenaPassata(1439, 0, "00:00"), true);
  assert.equal(eAppenaPassata(1438, 1, "23:59"), true);
  assert.equal(eAppenaPassata(1000, 1410, "23:30"), false, "un salto lungo non conta");
  assert.equal(minutiDelGiorno(Date.UTC(2026, 9, 15, 21, 30), "Europe/Rome"), 23 * 60 + 30);
  assert.equal(minutiDelGiorno(Date.UTC(2026, 9, 15, 21, 30), "UTC"), 21 * 60 + 30);
  assert.equal(centraleSaLaNotte({ attributes: { supported_features: 7 } }), true);
  assert.equal(centraleSaLaNotte({ attributes: { supported_features: 3 } }), false);
  assert.equal(laCentraleVuoleIlCodice({ attributes: {} }, "alarm_arm_night"), false);
  assert.equal(
    laCentraleVuoleIlCodice(
      { attributes: { code_format: "number", code_arm_required: false } },
      "alarm_arm_night",
    ),
    false,
  );
  assert.equal(
    laCentraleVuoleIlCodice(
      { attributes: { code_format: "number", code_arm_required: false } },
      "alarm_disarm",
    ),
    true,
  );
});

test("la sera: disinserita va in Notte, e un minuto dopo si guarda", async () => {
  const { modi, metti, avvisi, servizi, chiamate, avanti } = notteFinta();
  await modi.battito();
  assert.deepEqual(servizi(), []);
  avanti(12_000);
  await modi.battito();
  assert.deepEqual(servizi(), ["alarm_control_panel.alarm_arm_night"]);
  assert.deepEqual(chiamate.at(-1).service_data, { entity_id: CENTRALE });
  /* La centrale ci arriva: nessun avviso. */
  metti("armed_night");
  avanti(61_000);
  await modi.battito();
  assert.equal(avvisi.length, 0);
  assert.equal(modi.stato().notteAutomatica.ultimo.cosa, "notte");
  /* La sera dopo nessuno la rifa': e' gia' passata. */
  avanti(60_000);
  await modi.battito();
  assert.deepEqual(servizi(), ["alarm_control_panel.alarm_arm_night"]);
});

test("la sera col Totale inserito non si tocca niente", async () => {
  const { modi, metti, servizi, avanti } = notteFinta();
  metti("armed_away");
  await modi.battito();
  avanti(12_000);
  await modi.battito();
  assert.deepEqual(servizi(), []);
});

test("la Notte che non si inserisce (una finestra aperta): i telefoni lo sanno", async () => {
  const { modi, metti, avvisi, avanti } = notteFinta();
  await modi.battito();
  avanti(12_000);
  await modi.battito();
  /* Il tempo d'uscita: dopo un minuto ancora «arming», si aspetta. */
  metti("arming");
  avanti(61_000);
  await modi.battito();
  assert.equal(avvisi.length, 0);
  metti("disarmed");
  avanti(4_000);
  await modi.battito();
  assert.equal(avvisi.length, 1);
  assert.equal(avvisi[0].tipo, "antifurto");
  assert.equal(avvisi[0].entita, CENTRALE);
  assert.match(avvisi[0].parole.it.titolo, /non si è inserita/);
  assert.match(avvisi[0].parole.it.testo, /Centrale di prova/);
  assert.equal(modi.stato().notteAutomatica.ultimo.cosa, "non-inserita");
});

test("il Totale tolto di notte: dopo i minuti scelti torna la Notte", async () => {
  const { modi, metti, servizi, alle } = notteFinta();
  alle(1, 0);
  metti("armed_away");
  await modi.battito();
  alle(1, 0, 4);
  metti("disarming");
  await modi.battito();
  alle(1, 0, 8);
  metti("disarmed");
  await modi.battito();
  alle(1, 9, 50);
  await modi.battito();
  assert.deepEqual(servizi(), [], "a nove minuti ancora no");
  alle(1, 10, 10);
  await modi.battito();
  assert.deepEqual(servizi(), ["alarm_control_panel.alarm_arm_night"]);
});

test("il Totale tolto e rimesso, o tolto di giorno: niente Notte", async () => {
  const rimesso = notteFinta();
  rimesso.alle(2, 0);
  rimesso.metti("armed_away");
  await rimesso.modi.battito();
  rimesso.alle(2, 0, 4);
  rimesso.metti("disarmed");
  await rimesso.modi.battito();
  rimesso.alle(2, 3);
  rimesso.metti("armed_away");
  await rimesso.modi.battito();
  rimesso.alle(2, 3, 4);
  rimesso.metti("disarmed");
  await rimesso.modi.battito();
  rimesso.alle(2, 12);
  await rimesso.modi.battito();
  assert.deepEqual(rimesso.servizi(), [], "si conta dall'ultima volta che e' stato tolto");
  rimesso.alle(2, 13, 8);
  await rimesso.modi.battito();
  assert.deepEqual(rimesso.servizi(), ["alarm_control_panel.alarm_arm_night"]);

  const giorno = notteFinta();
  giorno.alle(15, 0);
  giorno.metti("armed_away");
  await giorno.modi.battito();
  giorno.alle(15, 0, 4);
  giorno.metti("disarmed");
  await giorno.modi.battito();
  giorno.alle(15, 30);
  await giorno.modi.battito();
  assert.deepEqual(giorno.servizi(), []);
});

test("la mattina: la Notte si toglie, il Totale no", async () => {
  const notte = notteFinta();
  notte.alle(6, 59, 50);
  notte.metti("armed_night");
  await notte.modi.battito();
  notte.alle(7, 0, 2);
  await notte.modi.battito();
  assert.deepEqual(notte.servizi(), ["alarm_control_panel.alarm_disarm"]);
  assert.equal(notte.modi.stato().notteAutomatica.ultimo.cosa, "mattina");

  const totale = notteFinta();
  totale.alle(6, 59, 50);
  totale.metti("armed_away");
  await totale.modi.battito();
  totale.alle(7, 0, 2);
  await totale.modi.battito();
  assert.deepEqual(totale.servizi(), []);
});

test("la Notte rimessa poco prima della mattina: tolta la mattina, nessun falso avviso", async () => {
  const { modi, metti, servizi, avvisi, alle } = notteFinta();
  alle(6, 49);
  metti("armed_away");
  await modi.battito();
  alle(6, 49, 4);
  metti("disarmed");
  await modi.battito();
  alle(6, 59, 10);
  await modi.battito();
  assert.deepEqual(servizi(), ["alarm_control_panel.alarm_arm_night"]);
  metti("armed_night");
  alle(7, 0, 2);
  await modi.battito();
  assert.deepEqual(servizi(), [
    "alarm_control_panel.alarm_arm_night",
    "alarm_control_panel.alarm_disarm",
  ]);
  metti("disarmed");
  alle(7, 0, 30);
  await modi.battito();
  assert.equal(avvisi.length, 0, "disinserita apposta, non «non si e' inserita»");
});

test("codice solo per disinserire e non salvato: la Notte non si mette", async () => {
  const { modi, stati, servizi, avvisi, avanti } = notteFinta();
  const centrale = stati.get(CENTRALE);
  stati.set(CENTRALE, {
    ...centrale,
    attributes: { ...centrale.attributes, code_format: "number", code_arm_required: false },
  });
  await modi.battito();
  avanti(12_000);
  await modi.battito();
  assert.deepEqual(servizi(), [], "la mattina non si potrebbe togliere");
  assert.equal(avvisi.length, 1);
  assert.equal(modi.stato().notteAutomatica.ultimo.cosa, "senza-codice");
});

test("spenta, o al primo sguardo dopo l'avvio, non fa niente", async () => {
  const spenta = notteFinta({ notteAutomatica: { ...NOTTE_AUTO.notteAutomatica, attiva: false } });
  await spenta.modi.battito();
  spenta.avanti(12_000);
  await spenta.modi.battito();
  assert.deepEqual(spenta.servizi(), []);
  assert.equal(spenta.chiamate.length, 0, "spenta non chiede nemmeno il fuso");

  /* L'add-on che riparte alle 23:30 in punto non mette la Notte. */
  const avvio = notteFinta();
  avvio.alle(23, 30, 2);
  await avvio.modi.battito();
  assert.deepEqual(avvio.servizi(), []);
  /* Ne' una centrale che non sa la Notte. */
  const senza = notteFinta();
  senza.stati.set(CENTRALE, { state: "disarmed", attributes: { supported_features: 3 } });
  await senza.modi.battito();
  senza.avanti(12_000);
  await senza.modi.battito();
  assert.deepEqual(senza.servizi(), []);
});

test("il codice: senza non parte e lo dice, con il codice salvato da chi amministra si'", async () => {
  const { mkdtempSync, readFileSync, rmSync, statSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const cartella = mkdtempSync(join(tmpdir(), "notte-automatica-"));
  try {
    const senza = notteFinta(NOTTE_AUTO, { codice: true, cartella });
    await senza.modi.battito();
    senza.avanti(12_000);
    await senza.modi.battito();
    assert.deepEqual(senza.servizi(), [], "senza codice non si chiama la centrale");
    assert.equal(senza.avvisi.length, 1);
    assert.match(senza.avvisi[0].parole.it.titolo, /ferma/);
    assert.equal(senza.modi.stato().notteAutomatica.codiceSalvato, false);

    /* Solo chi amministra, e passando dalle commissioni. */
    const commissioni = new Commissioni({
      casa: {},
      registro: { info() {}, attenzione() {}, errore() {} },
    });
    commissioni.modiDellaCasa = senza.modi;
    const detto = {
      id: 1,
      type: "ponte/modi-della-casa/codice",
      centrale: CENTRALE,
      codice: "246810",
    };
    assert.ok(commissioni.riconosce(detto));
    assert.equal((await commissioni.rispondi(detto, { chiChiede: "u1" })).success, false);
    assert.equal(
      senza.modi.rispondi(detto, { utente: "u1" }).error.code,
      "unauthorized",
      "anche chiesto direttamente",
    );
    const fatto = await commissioni.rispondi(detto, { chiChiede: "u1", puoAmministrare: true });
    assert.equal(fatto.success, true);
    assert.deepEqual(fatto.result, { centrale: CENTRALE, codiceSalvato: true });
    /* Lo stato dice che c'e', mai qual e'. */
    const stato = await commissioni.rispondi(
      { id: 2, type: "ponte/modi-della-casa/stato" },
      { chiChiede: "u1" },
    );
    assert.equal(stato.result.notteAutomatica.codiceSalvato, true);
    assert.doesNotMatch(JSON.stringify(stato.result), /246810/);
    /* Nel file del ponte, leggibile solo dal processo. */
    const file = join(cartella, "notte-automatica.json");
    assert.equal(JSON.parse(readFileSync(file, "utf8")).codici[CENTRALE], "246810");
    assert.equal(statSync(file).mode & 0o777, 0o600);

    /* Un ponte che riparte lo ritrova, e la sera dopo la Notte parte col codice. */
    const dopo = notteFinta(NOTTE_AUTO, { codice: true, cartella });
    await dopo.modi.battito();
    dopo.avanti(12_000);
    await dopo.modi.battito();
    assert.deepEqual(dopo.servizi(), ["alarm_control_panel.alarm_arm_night"]);
    assert.deepEqual(dopo.chiamate.at(-1).service_data, { entity_id: CENTRALE, code: "246810" });

    /* Vuoto lo toglie; un codice con spazi no. */
    assert.equal(
      senza.modi.rispondi({ ...detto, codice: "1 2" }, { utente: "u1", puoAmministrare: true })
        .success,
      false,
    );
    assert.deepEqual(
      senza.modi.rispondi({ ...detto, codice: "" }, { utente: "u1", puoAmministrare: true }).result,
      { centrale: CENTRALE, codiceSalvato: false },
    );
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});
