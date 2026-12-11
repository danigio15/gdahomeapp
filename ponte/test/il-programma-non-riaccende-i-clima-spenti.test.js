/* «Se fai spegni tutto e hai una programmazione a quell'orario che cambia la
 * programmazione, ti accende tutti i clima.»
 *
 * Il programma del clima e' un'automazione di Home Assistant, e a ogni inizio
 * e fine fascia rimetteva in riscaldamento tutti i suoi termostati: anche
 * quelli appena spenti con «Spegni tutto». Qui le azioni scritte si fanno
 * girare con un piccolo esecutore che fa quello che fa Home Assistant con
 * `choose`, `if`, le condizioni `state`/`not`/`trigger` e i servizi, e si
 * guarda chi viene acceso:
 *
 *  - al cambio di fascia (e quando Home Assistant si riaccende) i gradi
 *    vanno solo a chi e' acceso, chi e' spento resta spento;
 *  - con la finestra aperta si spegne tutto, come prima;
 *  - chiusa la finestra si riaccende tutto, come prima (li aveva spenti lui);
 *  - salvato dalla plancia e fatto partire a mano, si applica a tutti.
 *
 * E i programmi salvati prima: si leggono ancora, e il ponte li riscrive una
 * volta sola nella forma nuova, identici nel resto.
 */

import assert from "node:assert/strict";
import test from "node:test";

import {
  DESCRIZIONE_GDAHOME,
  dallaHomeAssistant,
  inHomeAssistant,
  programmaDaRifare,
} from "../plancia/src/core/automazioni-ha.js";
import { Automazioni } from "../src/automazioni.js";

const CRONO = {
  termostati: ["climate.sala", "climate.camera", "climate.studio"],
  fuori: 17,
  finestre: ["binary_sensor.finestra_sala"],
  programma: {
    feriali: [
      { da: 390, a: 510, gradi: 21 },
      { da: 1020, a: 1350, gradi: 20.5 },
    ],
    festivi: [{ da: 480, a: 1380, gradi: 20.5 }],
  },
};
const PROGRAMMA = { id: "p1", nome: "Programma Casa", attiva: true, tipo: "crono", crono: CRONO };

/* La forma di prima, com'era scritta in `automations.yaml`: a ogni orario
 * `set_hvac_mode: heat` su tutti i termostati insieme. */
function comePrima() {
  const t = { entity_id: CRONO.termostati };
  const nuova = inHomeAssistant(PROGRAMMA);
  const gradi = nuova.actions[0].default[1].data.temperature;
  const scalda = [
    {
      action: "climate.set_hvac_mode",
      target: t,
      data: { hvac_mode: "heat" },
      continue_on_error: true,
    },
    { action: "climate.set_temperature", target: t, data: { temperature: gradi } },
  ];
  return {
    id: "p1",
    alias: "Programma Casa",
    description: DESCRIZIONE_GDAHOME,
    mode: "restart",
    variables: nuova.variables,
    triggers: [
      {
        trigger: "time",
        at: ["06:30:00", "08:00:00", "08:30:00", "17:00:00", "22:30:00", "23:00:00"],
      },
      { trigger: "state", entity_id: "binary_sensor.finestra_sala", to: null },
      { trigger: "homeassistant", event: "start" },
    ],
    conditions: [],
    actions: [
      {
        choose: [
          {
            conditions: [
              {
                condition: "state",
                entity_id: "binary_sensor.finestra_sala",
                state: "on",
                match: "any",
              },
            ],
            sequence: [{ action: "climate.turn_off", target: t }],
          },
        ],
        default: scalda,
      },
    ],
  };
}

/* ── un piccolo Home Assistant che esegue le azioni ─────────────────────── */

const lista = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

function vale(cond, ctx) {
  if (cond.condition === "state") {
    const ids = lista(cond.entity_id);
    const si = (id) => lista(cond.state).includes(ctx.stati[id]);
    return cond.match === "any" ? ids.some(si) : ids.every(si);
  }
  if (cond.condition === "not") return !lista(cond.conditions).some((c) => vale(c, ctx));
  if (cond.condition === "trigger") return lista(cond.id).includes(ctx.trigger?.id);
  throw new Error(`condizione non prevista: ${cond.condition}`);
}

function esegui(azioni, ctx) {
  for (const a of lista(azioni)) {
    if (a.choose) {
      const scelta = lista(a.choose).find((c) => lista(c.conditions).every((x) => vale(x, ctx)));
      esegui(scelta ? scelta.sequence : a.default, ctx);
    } else if (a.if) {
      if (lista(a.if).every((x) => vale(x, ctx))) esegui(a.then, ctx);
      else if (a.else) esegui(a.else, ctx);
    } else if (a.action) {
      for (const id of lista(a.target?.entity_id)) {
        ctx.chiamate.push(`${a.action} ${id}`);
        if (a.action === "climate.turn_off") ctx.stati[id] = "off";
        if (a.action === "climate.set_hvac_mode") ctx.stati[id] = a.data.hvac_mode;
      }
    } else throw new Error(`azione non prevista: ${JSON.stringify(a)}`);
  }
}

/* Il trigger che ha fatto partire l'automazione, come lo da' Home Assistant:
 * con il suo `id` se ne ha uno; a mano (`automation.trigger`) senza. */
function parte(config, quale, stati) {
  const trigger =
    quale === "a mano"
      ? { platform: null }
      : config.triggers.find((t) => t.trigger === quale) || assert.fail(`manca ${quale}`);
  const ctx = { stati: { ...stati }, trigger, chiamate: [] };
  esegui(config.actions, ctx);
  return ctx;
}

const SPENTI_A_MANO = {
  "climate.sala": "off",
  "climate.camera": "off",
  "climate.studio": "heat",
  "binary_sensor.finestra_sala": "off",
};

test("al cambio di fascia i termostati spenti a mano restano spenti", () => {
  const config = inHomeAssistant(PROGRAMMA);
  const { stati, chiamate } = parte(config, "time", SPENTI_A_MANO);
  assert.equal(stati["climate.sala"], "off");
  assert.equal(stati["climate.camera"], "off");
  assert.deepEqual(chiamate, [
    "climate.set_hvac_mode climate.studio",
    "climate.set_temperature climate.studio",
  ]);
  /* Lo stesso quando Home Assistant si riaccende. */
  assert.equal(parte(config, "homeassistant", SPENTI_A_MANO).stati["climate.sala"], "off");
  /* Prima, invece, li riaccendeva tutti: e' il difetto segnalato. */
  const prima = parte(comePrima(), "time", SPENTI_A_MANO);
  assert.equal(prima.stati["climate.sala"], "heat");
  assert.equal(prima.stati["climate.camera"], "heat");
});

test("la finestra spegne e, chiusa, riaccende tutti; salvato si applica a tutti", () => {
  const config = inHomeAssistant(PROGRAMMA);
  const aperta = parte(config, "time", { ...SPENTI_A_MANO, "binary_sensor.finestra_sala": "on" });
  assert.deepEqual(aperta.chiamate, [
    "climate.turn_off climate.sala",
    "climate.turn_off climate.camera",
    "climate.turn_off climate.studio",
  ]);
  const tuttiSpenti = Object.fromEntries(CRONO.termostati.map((id) => [id, "off"]));
  const chiusa = parte(config, "state", { ...tuttiSpenti, "binary_sensor.finestra_sala": "off" });
  for (const id of CRONO.termostati) assert.equal(chiusa.stati[id], "heat", id);
  const salvato = parte(config, "a mano", SPENTI_A_MANO);
  for (const id of CRONO.termostati) assert.equal(salvato.stati[id], "heat", id);
});

test("senza finestre: ai cambi di fascia solo gli accesi, a mano tutti", () => {
  const config = inHomeAssistant({ ...PROGRAMMA, crono: { ...CRONO, finestre: [] } });
  const stati = { "climate.sala": "off", "climate.camera": "heat", "climate.studio": "off" };
  assert.deepEqual(parte(config, "time", stati).chiamate, [
    "climate.set_hvac_mode climate.camera",
    "climate.set_temperature climate.camera",
  ]);
  assert.equal(parte(config, "a mano", stati).stati["climate.sala"], "heat");
});

test("il programma nuovo si rilegge uguale e non e' da rifare", () => {
  const config = inHomeAssistant(PROGRAMMA);
  const letto = dallaHomeAssistant(config);
  assert.ok(letto, "si rilegge");
  assert.deepEqual(letto.crono.termostati, CRONO.termostati);
  assert.equal(programmaDaRifare(config), null);
});

test("un programma salvato prima si legge ancora, e si sa riscrivere", () => {
  const vecchio = comePrima();
  const letto = dallaHomeAssistant(vecchio);
  assert.ok(letto, "prima: si legge");
  assert.deepEqual(letto.crono.programma, CRONO.programma);
  const nuova = programmaDaRifare(vecchio);
  assert.ok(nuova, "e' da rifare");
  assert.deepEqual(nuova, inHomeAssistant(PROGRAMMA));
  /* Toccato in Home Assistant (un'azione in piu'), non e' piu' nostro da
   * rifare: lo decide chi l'ha toccato. */
  const toccato = structuredClone(vecchio);
  toccato.actions.push({ action: "notify.notify", data: { message: "x" } });
  assert.equal(programmaDaRifare(toccato), null);
  /* Un'automazione qualunque, nemmeno. */
  assert.equal(programmaDaRifare({ id: "x", triggers: [], actions: [] }), null);
});

test("il ponte riscrive i programmi di prima una volta sola, e solo quelli", async () => {
  const altra = inHomeAssistant({
    id: "a1",
    nome: "Luce",
    quando: { tipo: "orario", ore: ["07:00"] },
    allora: [{ tipo: "accendi", entita: ["light.sala"] }],
  });
  const salvate = { p1: comePrima(), a1: altra, p2: inHomeAssistant({ ...PROGRAMMA, id: "p2" }) };
  const mappa = new Map();
  for (const id of Object.keys(salvate))
    mappa.set(`automation.${id}`, { state: "on", attributes: { id } });
  /* Una scritta in un pacchetto YAML: il filo la da', la porta REST no. */
  mappa.set("automation.p3", { state: "on", attributes: { id: "p3" } });
  const nelPacchetto = { ...comePrima(), id: "p3" };
  const scritte = [];
  const casa = {
    api: async (metodo, percorso, corpo) => {
      const id = decodeURIComponent(percorso.split("/").pop());
      if (metodo === "POST") {
        scritte.push(id);
        salvate[id] = corpo;
        return { result: "ok" };
      }
      if (!salvate[id]) {
        const e = new Error("non c'e'");
        e.status = 404;
        throw e;
      }
      return structuredClone(salvate[id]);
    },
    chiedi: async (m) => {
      if (m.type !== "automation/config") return null;
      const id = m.entity_id.replace("automation.", "");
      const config = id === "p3" ? nelPacchetto : salvate[id];
      return config ? { config: structuredClone(config) } : null;
    },
  };
  const ponte = new Automazioni({
    casa,
    stati: () => mappa,
    configurazione: { leggi: () => ({ snapshot: { values: {} } }) },
    licenze: { attive: true, premium: false },
    ogni: () => null,
    aspetta: async () => {},
  });
  assert.equal(await ponte.rifaiIProgrammi(), 1);
  assert.deepEqual(scritte, ["p1"], "solo il programma di prima in automations.yaml");
  assert.deepEqual(salvate.p1, inHomeAssistant(PROGRAMMA));
  assert.equal(salvate.p1.alias, "Programma Casa");
  assert.equal(await ponte.rifaiIProgrammi(), 0, "una volta sola");
  assert.deepEqual(scritte, ["p1"]);
});

test("senza stati di Home Assistant non si decide niente, e si riprova dopo", async () => {
  let mappa = new Map();
  const salvate = { p1: comePrima() };
  const casa = {
    api: async (metodo, percorso, corpo) => {
      const id = decodeURIComponent(percorso.split("/").pop());
      if (metodo === "POST") return (salvate[id] = corpo);
      return structuredClone(salvate[id]);
    },
    chiedi: async () => null,
  };
  const ponte = new Automazioni({
    casa,
    stati: () => mappa,
    configurazione: { leggi: () => ({ snapshot: { values: {} } }) },
    ogni: () => null,
  });
  assert.equal(await ponte.rifaiIProgrammi(), 0);
  mappa = new Map([["automation.p1", { state: "on", attributes: { id: "p1" } }]]);
  assert.equal(await ponte.rifaiIProgrammi(), 1);
  assert.equal(programmaDaRifare(salvate.p1), null);
});
