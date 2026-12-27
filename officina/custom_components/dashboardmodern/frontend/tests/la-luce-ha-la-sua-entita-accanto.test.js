/* Accanto a una luce ci sta l'automazione che la comanda (#664).
 *
 * «Utilizzo nella sezione luci delle entita' per abilitare o meno le
 * automazioni che mi accendono e spengono le luci in automatico. Sarebbe
 * possibile aggiungere in ogni luce la possibilita' di mappare un'entita'?»
 *
 * Qui si guarda la regola, che e' pura: cosa puo' stare accanto a una luce,
 * cosa se ne legge e quale servizio parte al tocco. La tessera e l'editor
 * hanno la loro prova nel browser.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { CONFIG_KEYS, CONFIG_KEYS_REVISION } from "../src/core/chiavi-di-configurazione.js";
import {
  CHIAVE_ACCANTO,
  DOMINI_ACCANTO,
  accantoDi,
  accantoValida,
  comandoAccanto,
  vistaAccanto,
} from "../src/core/luce-accanto.js";

test("la casella viaggia con la configurazione della casa", () => {
  assert.equal(CHIAVE_ACCANTO, "cd_luci_accanto");
  assert.ok(CONFIG_KEYS.includes(CHIAVE_ACCANTO));
  assert.ok(CONFIG_KEYS_REVISION >= 85, "una chiave aggiunta alza la revisione");
});

test("accanto a una luce ci sta roba che si abilita, si inverte o si fa partire", () => {
  for (const entity of [
    "automation.luce_di_prova",
    "switch.presa_di_prova_1",
    "input_boolean.luci_automatiche",
    "script.buonanotte",
    "scene.cena",
    "button.riavvia",
    "input_button.campanello",
  ])
    assert.equal(accantoValida(entity), true, entity);
  /* Un sensore non si comanda, una luce accanto a una luce non dice niente, e
   * una serratura o un allarme non si aprono da una pastiglia. */
  for (const entity of [
    "",
    "automation",
    "sensor.misura_di_prova_1",
    "light.sala",
    "lock.serratura_1",
    "alarm_control_panel.centrale_di_prova",
    "cover.tapparella_di_prova",
    "Automation.Luce",
    "automation.luce di prova",
    "automation.<b>",
  ])
    assert.equal(accantoValida(entity), false, entity);
  assert.ok(Object.isFrozen(DOMINI_ACCANTO));
});

test("la mappa si legge con prudenza", () => {
  const mappa = {
    "light.sala": " automation.luce_di_prova ",
    "light.cucina": "sensor.misura_di_prova_1",
    "switch.presa_di_prova_1": "switch.presa_di_prova_1",
    "light.vuota": "",
  };
  assert.equal(accantoDi("light.sala", mappa), "automation.luce_di_prova");
  assert.equal(accantoDi("light.cucina", mappa), "", "un sensore non vale");
  assert.equal(accantoDi("switch.presa_di_prova_1", mappa), "", "la luce stessa non vale");
  assert.equal(accantoDi("light.vuota", mappa), "");
  assert.equal(accantoDi("light.altra", mappa), "");
  for (const rovinata of [null, undefined, "testo", 3, ["automation.luce_di_prova"]])
    assert.equal(accantoDi("light.sala", rovinata), "");
  assert.equal(accantoDi("", mappa), "");
});

test("di un'automazione si legge se e' in funzione", () => {
  const stati = {
    "automation.luce_di_prova": {
      state: "on",
      attributes: { friendly_name: "Luce sala al tramonto" },
    },
    "automation.ferma": { state: "off", attributes: {} },
    "automation.sparita": { state: "unavailable", attributes: { friendly_name: "Sparita" } },
    "input_boolean.ignoto": { state: "unknown", attributes: {} },
  };
  assert.deepEqual(vistaAccanto("automation.luce_di_prova", stati), {
    entity: "automation.luce_di_prova",
    nome: "Luce sala al tramonto",
    levetta: true,
    acceso: true,
    disponibile: true,
  });
  const ferma = vistaAccanto("automation.ferma", stati);
  assert.equal(ferma.acceso, false);
  assert.equal(ferma.nome, "automation.ferma", "senza nome resta l'identificativo");
  for (const id of ["automation.sparita", "input_boolean.ignoto", "automation.mai_vista"]) {
    const vista = vistaAccanto(id, stati);
    assert.equal(vista.disponibile, false, id);
    assert.equal(vista.acceso, null, id);
  }
  assert.equal(vistaAccanto("sensor.misura_di_prova_1", stati), null);
  assert.equal(vistaAccanto("", stati), null);
});

test("uno script e un tasto sono tasti: non hanno acceso e spento", () => {
  const stati = {
    "script.buonanotte": { state: "off", attributes: { friendly_name: "Buonanotte" } },
    /* Un tasto mai premuto e' `unknown`, e si preme lo stesso. */
    "button.riavvia": { state: "unknown", attributes: {} },
    "scene.cena": { state: "unavailable", attributes: {} },
  };
  const script = vistaAccanto("script.buonanotte", stati);
  assert.equal(script.levetta, false);
  assert.equal(script.acceso, null);
  assert.equal(script.disponibile, true);
  assert.equal(vistaAccanto("button.riavvia", stati).disponibile, true);
  assert.equal(vistaAccanto("scene.cena", stati).disponibile, false);
});

test("il tocco chiama il servizio giusto per quel genere", () => {
  /* Un'automazione si ferma e si riattiva: farla partire dalla tessera della
   * luce sarebbe il contrario di quello che e' stato chiesto. */
  assert.deepEqual(comandoAccanto("automation.luce_di_prova"), {
    domain: "automation",
    service: "toggle",
    data: { entity_id: "automation.luce_di_prova" },
  });
  assert.deepEqual(comandoAccanto("input_boolean.luci_automatiche"), {
    domain: "input_boolean",
    service: "toggle",
    data: { entity_id: "input_boolean.luci_automatiche" },
  });
  assert.equal(comandoAccanto("switch.presa_di_prova_1").service, "toggle");
  assert.equal(comandoAccanto("script.buonanotte").service, "turn_on");
  assert.equal(comandoAccanto("scene.cena").service, "turn_on");
  assert.equal(comandoAccanto("button.riavvia").service, "press");
  assert.equal(comandoAccanto("input_button.campanello").service, "press");
  assert.equal(comandoAccanto("sensor.misura_di_prova_1"), null);
  assert.equal(comandoAccanto("light.sala"), null);
});
