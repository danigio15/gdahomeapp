/* «A colpo d'occhio se premo sui cerchi non fa vedere lo storico.»
 *
 * Nel Fotovoltaico del Colpo d'occhio i quattro cerchi — Solare, Rete,
 * Batteria, Casa — aprono lo storico della loro entita', come nella plancia
 * principale: nell'Istantanea la potenza viva, nei periodi il totale del
 * giorno o del mese (o il contatore totale da cui si ricava). Rete e batteria
 * hanno due versi: si apre quello che si legge per primo, la prelevata e la
 * caricata.
 *
 * Qui i conti, che sono puri (`flussoDellEnergia.storico`), e i patti della
 * pagina letti nel sorgente. Nel browser lo prova
 * `e2e/i-cerchi-del-colpo-d-occhio-aprono-lo-storico.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { flussoDellEnergia } from "../src/core/colpo-d-occhio.js";

const leggi = (percorso) => readFileSync(new URL(`../src/${percorso}`, import.meta.url), "utf8");

test("Istantanea: ogni cerchio punta alla sua potenza viva", () => {
  const cfg = {
    solare: "sensor.pv",
    casa: "sensor.home",
    rete: "sensor.grid",
    batteria: "sensor.batt",
    soc: "sensor.soc",
  };
  const f = flussoDellEnergia({ energia: cfg }, {}, "adesso");
  assert.equal(f.storico.solare, "sensor.pv");
  assert.equal(f.storico.casa, "sensor.home");
  assert.equal(f.storico.rete, "sensor.grid");
  assert.equal(f.storico.batteria, "sensor.batt");
});

test("Istantanea a due versi: rete dalla prelevata, batteria dalla scaricata", () => {
  const cfg = {
    prelievo: "sensor.buy",
    immissione: "sensor.sell",
    scarica: "sensor.dis",
    carica: "sensor.cha",
  };
  const f = flussoDellEnergia({ energia: cfg }, {}, "adesso");
  assert.equal(f.storico.rete, "sensor.buy");
  assert.equal(f.storico.batteria, "sensor.dis");
});

test("un cerchio senza entita' non si tocca (storico nullo)", () => {
  const f = flussoDellEnergia({ energia: { solare: "sensor.pv" } }, {}, "adesso");
  assert.equal(f.storico.solare, "sensor.pv");
  assert.equal(f.storico.rete, null);
  assert.equal(f.storico.batteria, null);
  assert.equal(f.storico.casa, null);
});

test("Giornaliera: la misura del giorno, rete dalla comprata e batteria dalla caricata", () => {
  const cfg = {
    giorno: {
      solare: "sensor.pv_d",
      casa: "sensor.home_d",
      comprata: "sensor.buy_d",
      carica: "sensor.cha_d",
    },
  };
  const f = flussoDellEnergia({ energia: cfg }, {}, "giorno", {});
  assert.equal(f.storico.solare, "sensor.pv_d");
  assert.equal(f.storico.casa, "sensor.home_d");
  assert.equal(f.storico.rete, "sensor.buy_d");
  assert.equal(f.storico.batteria, "sensor.cha_d");
});

test("Periodo senza misure proprie: si apre il contatore totale", () => {
  const cfg = {
    totale: {
      solare: "sensor.pv_tot",
      casa: "sensor.home_tot",
      comprata: "sensor.buy_tot",
      carica: "sensor.cha_tot",
    },
  };
  const f = flussoDellEnergia({ energia: cfg }, {}, "mese", {});
  assert.equal(f.storico.solare, "sensor.pv_tot");
  assert.equal(f.storico.rete, "sensor.buy_tot");
  assert.equal(f.storico.batteria, "sensor.cha_tot");
});

test("la sezione aggancia i cerchi allo storico e lo fa salire sopra la tela", () => {
  const sez = leggi("sections/colpo-d-occhio-section.js");
  /* Il cerchio diventa un tasto che porta la sua entita'. */
  assert.match(sez, /data-oc="storico-energia"/);
  assert.match(sez, /data-oc-ent="\$\{esc\(ent\)\}"/);
  /* Il clic apre lo storico del guscio. */
  assert.match(sez, /cosa === "storico-energia"/);
  assert.match(sez, /root\.apriStorico\?\.\(evento, ent/);
  /* E il modale dello storico sale sopra il Colpo d'occhio, se no resta dietro. */
  assert.match(sez, /html\.dm-occhio-acceso #history-modal\{z-index:2147483600!important\}/);
});
