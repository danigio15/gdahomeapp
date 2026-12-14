/* «Sistema i flussi energia … e inoltre non c'è la possibilità di inserire
 * l'entità totale e da lì ricavare i dati giornalieri e mensili. Inoltre
 * quando si cambia con il tab fa un refresh il popup, non mi piace. Sistema il
 * popup di conferma dell'apertura del cancello.»
 *
 * Qui i conti, che sono puri: dal contatore che cresce sempre escono oggi e il
 * mese. E i patti della pagina, letti nel sorgente. Nel browser li prova
 * `e2e/il-colpo-d-occhio-ha-i-flussi-della-plancia.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import {
  aggiungiDallaStoria,
  contatoriTotali,
  domandaDeiTotali,
  domandaDellaStoriaDeiTotali,
  energiaPulita,
  flussoDellEnergia,
  kwhDaiTotali,
  occhioPulito,
  periodiDellEnergia,
} from "../src/core/colpo-d-occhio.js";

const leggi = (percorso) => readFileSync(new URL(`../src/${percorso}`, import.meta.url), "utf8");

/* Mezzogiorno e mezzo del 25 ottobre, nel fuso di chi fa girare la prova. */
const ADESSO = new Date(2026, 9, 25, 12, 30).getTime();
const giorno = (mese, g) => new Date(2026, mese, g).getTime();

const stato = (valore, unita = "kWh") => ({
  state: String(valore),
  attributes: { unit_of_measurement: unita },
});

const SOLO_TOTALI = {
  energia: {
    solare: "sensor.fv_potenza",
    totale: {
      solare: "sensor.fv_totale",
      casa: "sensor.casa_totale",
      comprata: "sensor.rete_comprata_totale",
    },
  },
};

test("il config tiene i contatori totali, e chi non li ha resta com'era", () => {
  const e = energiaPulita({ totale: { solare: " sensor.fv_totale ", carica: "non una entita" } });
  assert.equal(e.totale.solare, "sensor.fv_totale");
  assert.equal(e.totale.carica, "");
  assert.deepEqual(Object.keys(e.totale).sort(), [
    "carica",
    "casa",
    "comprata",
    "scarica",
    "solare",
    "venduta",
  ]);
  const vecchio = energiaPulita({ solare: "sensor.fv_potenza" });
  assert.ok(Object.values(vecchio.totale).every((v) => v === ""));
  /* e passa intero da `occhioPulito`, che e' quello che si salva */
  assert.equal(occhioPulito(SOLO_TOTALI).energia.totale.casa, "sensor.casa_totale");
});

test("un totale basta per avere le linguette di oggi e del mese", () => {
  assert.deepEqual(periodiDellEnergia(SOLO_TOTALI), ["adesso", "giorno", "mese"]);
  assert.deepEqual(periodiDellEnergia({ energia: { totale: { solare: "sensor.fv_totale" } } }), [
    "giorno",
    "mese",
  ]);
  assert.deepEqual(periodiDellEnergia({ energia: { solare: "sensor.fv_potenza" } }), ["adesso"]);
});

test("si chiedono solo i totali che servono: chi ha la misura del periodo usa quella", () => {
  assert.deepEqual(contatoriTotali(SOLO_TOTALI), [
    "sensor.fv_totale",
    "sensor.casa_totale",
    "sensor.rete_comprata_totale",
  ]);
  const coperto = {
    energia: {
      giorno: { solare: "sensor.fv_oggi" },
      mese: { solare: "sensor.fv_mese" },
      totale: { solare: "sensor.fv_totale", casa: "sensor.casa_totale" },
    },
  };
  assert.deepEqual(contatoriTotali(coperto), ["sensor.casa_totale"]);
  /* il giorno c'e', il mese no: il totale serve ancora */
  assert.deepEqual(
    contatoriTotali({
      energia: { giorno: { solare: "sensor.fv_oggi" }, totale: { solare: "sensor.fv_totale" } },
    }),
    ["sensor.fv_totale"],
  );
  assert.equal(domandaDeiTotali({ energia: { solare: "sensor.fv_potenza" } }, ADESSO), null);
});

test("la domanda: un secchiello al giorno dal primo del mese scorso, col cambio e lo stato", () => {
  const domanda = domandaDeiTotali(SOLO_TOTALI, ADESSO);
  assert.equal(domanda.type, "recorder/statistics_during_period");
  assert.equal(domanda.period, "day");
  assert.deepEqual(domanda.types, ["change", "state"]);
  assert.deepEqual(domanda.statistic_ids, contatoriTotali(SOLO_TOTALI));
  assert.equal(Date.parse(domanda.start_time), giorno(8, 1));
  assert.equal(Date.parse(domanda.end_time), ADESSO);
});

test("oggi e il mese dal totale: i giorni chiusi, piu' quello che e' cresciuto da allora", () => {
  const risposta = {
    "sensor.fv_totale": [
      /* settembre: non e' di questo mese */
      { start: giorno(8, 30), change: 9, state: 1000 },
      { start: giorno(9, 1), change: 12, state: 1012 },
      { start: giorno(9, 24), change: 10, state: 1022 },
      /* oggi fino all'ultima ora chiusa */
      { start: giorno(9, 25), change: 5.5, state: 1027.5 },
    ],
  };
  const states = { "sensor.fv_totale": stato(1028.5) };
  const conti = kwhDaiTotali(risposta, SOLO_TOTALI, states, ADESSO);
  /* 5,5 dell'ultima ora chiusa + 1 cresciuto da allora */
  assert.equal(conti.giorno.solare, 6.5);
  assert.equal(conti.mese.solare, 12 + 10 + 5.5 + 1);
  /* chi non ha risposto resta da cercare nella storia */
  assert.equal(conti.giorno.casa, null);
  assert.deepEqual(conti.senzaStatistiche, ["sensor.casa_totale", "sensor.rete_comprata_totale"]);
  /* le misure senza totale non si inventano */
  assert.equal(conti.giorno.venduta, null);
});

test("il totale in Wh o in MWh diventa kilowattora, e un contatore tornato indietro non toglie", () => {
  const risposta = {
    "sensor.fv_totale": [{ start: giorno(9, 25), change: 2500, state: 902_500 }],
  };
  const inWh = kwhDaiTotali(
    risposta,
    SOLO_TOTALI,
    { "sensor.fv_totale": stato(903_000, "Wh") },
    ADESSO,
  );
  assert.equal(inWh.giorno.solare, 3);
  /* azzerato dall'inverter: la coda non si aggiunge, e non si sottrae */
  const azzerato = kwhDaiTotali(
    risposta,
    SOLO_TOTALI,
    { "sensor.fv_totale": stato(12, "Wh") },
    ADESSO,
  );
  assert.equal(azzerato.giorno.solare, 2.5);
  /* la prima ora dopo mezzanotte: oggi ancora non c'e', ed e' la coda da ieri */
  const allAlba = kwhDaiTotali(
    { "sensor.fv_totale": [{ start: giorno(9, 24), change: 10, state: 1022 }] },
    SOLO_TOTALI,
    { "sensor.fv_totale": stato(1022.4) },
    ADESSO,
  );
  assert.ok(Math.abs(allAlba.giorno.solare - 0.4) < 1e-9);
});

test("un contatore senza statistiche si conta dalla storia; il mese solo se la storia ci arriva", () => {
  const config = { energia: { totale: { casa: "sensor.casa_totale" } } };
  const states = { "sensor.casa_totale": stato(540) };
  const conti = kwhDaiTotali({}, config, states, ADESSO);
  assert.deepEqual(conti.senzaStatistiche, ["sensor.casa_totale"]);
  const domanda = domandaDellaStoriaDeiTotali(conti.senzaStatistiche, "giorno", ADESSO);
  assert.equal(domanda.type, "history/history_during_period");
  assert.equal(Date.parse(domanda.start_time), giorno(9, 25));
  assert.equal(
    Date.parse(domandaDellaStoriaDeiTotali(["sensor.casa_totale"], "mese", ADESSO).start_time),
    giorno(9, 1),
  );
  const oggi = {
    "sensor.casa_totale": [
      { s: "531.2", lu: giorno(9, 25) / 1000 },
      { s: "536", lu: giorno(9, 25) / 1000 + 6 * 3600 },
      { s: "540", lu: giorno(9, 25) / 1000 + 12 * 3600 },
    ],
  };
  aggiungiDallaStoria(conti, oggi, config, states, "giorno", ADESSO);
  assert.ok(Math.abs(conti.giorno.casa - 8.8) < 1e-9);
  /* la storia parte dal 16: un mese contato da meta' non si scrive */
  const corta = {
    "sensor.casa_totale": [
      { s: "400", lu: giorno(9, 16) / 1000 },
      { s: "540", lu: giorno(9, 25) / 1000 + 12 * 3600 },
    ],
  };
  aggiungiDallaStoria(conti, corta, config, states, "mese", ADESSO);
  assert.equal(conti.mese.casa, null);
  const intera = {
    "sensor.casa_totale": [
      { s: "300", lu: giorno(9, 1) / 1000 },
      { s: "540", lu: giorno(9, 25) / 1000 + 12 * 3600 },
    ],
  };
  aggiungiDallaStoria(conti, intera, config, states, "mese", ADESSO);
  assert.equal(conti.mese.casa, 240);
  /* quello che c'era gia' non si tocca */
  aggiungiDallaStoria(conti, corta, config, states, "giorno", ADESSO);
  assert.ok(Math.abs(conti.giorno.casa - 8.8) < 1e-9);
});

test("il flusso del periodo: la misura del periodo quando c'e', altrimenti il totale", () => {
  const config = {
    energia: {
      giorno: { casa: "sensor.casa_oggi" },
      totale: { solare: "sensor.fv_totale", casa: "sensor.casa_totale" },
    },
  };
  const states = { "sensor.casa_oggi": stato(9.3) };
  const totali = { giorno: { solare: 6.5, casa: 99 }, mese: { solare: 28.5, casa: 210 } };
  const oggi = flussoDellEnergia(config, states, "giorno", totali);
  assert.equal(oggi.nodi.casa, 9.3);
  assert.equal(oggi.nodi.solare, 6.5);
  assert.equal(oggi.attesa, false);
  assert.equal(oggi.linee.soleCasa, true);
  const mese = flussoDellEnergia(config, states, "mese", totali);
  assert.equal(mese.nodi.casa, 210);
  assert.equal(mese.nodi.solare, 28.5);
  /* i totali non sono ancora arrivati: si aspetta, non e' un trattino */
  const prima = flussoDellEnergia(config, states, "giorno", null);
  assert.equal(prima.attesa, true);
  assert.equal(prima.nodi.solare, null);
  assert.equal(prima.configurato, true);
  /* arrivati, ma quel contatore non ha detto niente: non si aspetta piu' */
  const vuoti = flussoDellEnergia(config, states, "giorno", { giorno: {}, mese: {} });
  assert.equal(vuoti.attesa, false);
  assert.equal(vuoti.nodi.solare, null);
  /* chi non ha totali non aspetta mai */
  assert.equal(
    flussoDellEnergia({ energia: { giorno: { solare: "sensor.x" } } }, {}, "giorno").attesa,
    false,
  );
  assert.equal(flussoDellEnergia(config, states, "adesso").attesa, false);
});

test("la finestra dell'energia chiede i totali, e li riscrive senza rifarsi", () => {
  const sezione = leggi("sections/colpo-d-occhio-section.js");
  assert.match(sezione, /chiediAHomeAssistant\(domanda, 20000\)/);
  assert.match(sezione, /const totali = totaliDiAdesso\(occhio, states\);/);
  assert.match(sezione, /flussoDellEnergia\(occhio, states, state\.periodo, totali\)/);
  /* la finestra che resta la stessa si rattoppa, e solo una nuova si scrive */
  const disegna = sezione.slice(
    sezione.indexOf("export function disegna()"),
    sezione.indexOf("function ridisegna()"),
  );
  assert.match(disegna, /rattoppaSeCambia\(sopra, markup, \{ tieni: tieniLaTelecamera \}\)/);
  assert.match(disegna, /sopra\.dataset\.ocFinestra === famiglia/);
  assert.match(disegna, /famiglia !== "telecamera"/);
});

test("i cerchi del flusso stanno dove li mette la plancia principale, coi loro binari", () => {
  const sezione = leggi("sections/colpo-d-occhio-section.js");
  /* Le posizioni del flusso della plancia: larghezza in percento, altezza in
   * punti di un palco alto 380. */
  for (const [nodo, sinistra, alto] of [
    ["solare", 50, 86],
    ["rete", 25, 185],
    ["batteria", 75, 185],
    ["casa", 50, 279],
  ])
    assert.ok(
      new RegExp(`\\.oc-n\\[data-nodo="${nodo}"\\]\\{[^}]*left:${sinistra}%;top:${alto}px`).test(
        sezione,
      ),
      nodo,
    );
  assert.match(sezione, /\.oc-palco\{position:relative;width:100%;height:380px;/);
  assert.match(sezione, /const ALTO_DEL_PALCO = 380;/);
  /* le strade sono quelle delle linee della plancia: una per lo schermo
   * largo e una per quello stretto */
  assert.match(sezione, /"sole-casa": \["#ff9f0a", "M 500 138 L 500 219", "M 500 72 L 500 295"\]/);
  assert.match(
    sezione,
    /"rete-casa": \["#2563eb", "M 307 185 Q 500 185 500 219", "M 200 166 Q 500 166 500 295"\]/,
  );
  assert.match(
    sezione,
    /"batteria-casa": \["#14b8a6", "M 693 185 Q 500 185 500 219", "M 800 166 Q 500 166 500 295"\]/,
  );
  /* sullo schermo stretto Rete e Batteria stanno piu' ai lati e piu' in alto */
  const stretto = sezione.slice(sezione.indexOf('.oc-strade[data-per="largo"]{display:none}'));
  assert.match(stretto, /\.oc-n\[data-nodo="rete"\]\{left:20%;top:166px\}/);
  assert.match(stretto, /\.oc-n\[data-nodo="batteria"\]\{left:80%;top:166px\}/);
  assert.match(stretto, /\.oc-n\[data-nodo="casa"\]\{top:295px;width:96px;height:96px\}/);
  /* le linguette su una riga sola */
  assert.match(sezione, /\.oc-linguette-flusso\{display:grid;grid-auto-flow:column/);
});

test("la conferma del cancello e' una finestra della pagina, non quella del browser", () => {
  const sezione = leggi("sections/colpo-d-occhio-section.js");
  assert.doesNotMatch(sezione, /root\.confirm\b/);
  assert.match(
    sezione,
    /if \(r\.conferma && !confermato\) return apriFinestra\(\{ tipo: "conferma", id: r\.id \}\);/,
  );
  assert.match(sezione, /data-oc="conferma-si"/);
  assert.match(sezione, /apriIlCancello\(r, tasto \|\| null, \{ confermato: true \}\)/);
});

test("nel Config i contatori totali hanno le loro sei caselle", () => {
  const editor = leggi("sections/colpo-d-occhio-editor-section.js");
  assert.match(editor, /periodo\("totale", t\("Contatori totali", "Total meters"\)\)/);
});
