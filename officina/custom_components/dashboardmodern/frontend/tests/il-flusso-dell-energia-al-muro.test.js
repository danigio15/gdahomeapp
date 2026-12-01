/* La pagina Energia del pannello a muro: il flusso.
 *
 * «Cerca di creare qualcosa di più bello, non card statiche: immagina un
 * Flow. Però deve essere veloce e fluido, non perdiamo mai la fluidità del
 * NSPanel.» Qui si prova la parte che decide — quali nodi ci sono, quali
 * strade corrono e in che verso, a che gradino, dove sta ogni pillola — e il
 * disegno: un SVG solo, che a uno stato nuovo cambia testi e classi ma tiene
 * gli stessi pezzi (cosi' i trattini non ripartono da capo).
 *
 * I versi sono quelli di `potenzaConIlSegno`: rete positiva si preleva,
 * batteria positiva si scarica.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  GRADINI_DEL_FLUSSO,
  disposizioneDelFlusso,
  gradinoDelFlusso,
  ilFlussoDelMuro,
  muroPulito,
  stradaDelFlusso,
} from "../src/core/plancia-a-muro.js";

const corrono = (flusso) =>
  flusso.archi
    .filter((a) => a.gradino > 0)
    .map((a) => `${a.da}>${a.a}`)
    .sort();
const arco = (flusso, id) => flusso.archi.find((a) => a.id === id);

test("i nodi sono quelli che ci sono: senza solare o batteria non compaiono", () => {
  const tutto = ilFlussoDelMuro({ solare: 10, rete: 20, batteria: 0, casa: 30, soc: 50 });
  assert.deepEqual(
    tutto.nodi.map((n) => n.k),
    ["solare", "rete", "casa", "batteria"],
  );
  const senzaBatteria = ilFlussoDelMuro({ solare: 3000, rete: -1000, casa: 2000 });
  assert.deepEqual(
    senzaBatteria.nodi.map((n) => n.k),
    ["solare", "rete", "casa"],
  );
  /* Senza batteria non c'e' nessuna strada che ci arriva. */
  assert.ok(senzaBatteria.archi.every((a) => a.da !== "batteria" && a.a !== "batteria"));
  const senzaSole = ilFlussoDelMuro({ rete: 300, batteria: 600, casa: 900, soc: 55 });
  assert.deepEqual(
    senzaSole.nodi.map((n) => n.k),
    ["rete", "casa", "batteria"],
  );
  /* Un sensore che c'e' ma non risponde lascia il nodo, col suo «—». */
  const muto = ilFlussoDelMuro({ solare: null, rete: 500, casa: 500 });
  assert.equal(muto.nodi[0].k, "solare");
  assert.equal(muto.nodi[0].watt, null);
  assert.equal(muto.nodi[0].verso, "");
  /* La sola carica in % basta per la batteria. */
  assert.ok(ilFlussoDelMuro({ rete: 100, soc: 40 }).nodi.some((n) => n.k === "batteria"));
  /* Niente di niente: vuoto. */
  assert.equal(ilFlussoDelMuro({}).vuoto, true);
});

test("la casa senza il suo sensore consuma quello che le arriva", () => {
  const f = ilFlussoDelMuro({ solare: 2000, rete: 500, batteria: -800 });
  const casa = f.nodi.find((n) => n.k === "casa");
  assert.equal(casa.watt, 1700);
  assert.equal(casa.verso, "consuma");
});

test("di giorno il sole copre la casa, carica la batteria e cede alla rete", () => {
  const f = ilFlussoDelMuro({ solare: 5400, rete: -1650, batteria: -1900, casa: 1850, soc: 72 });
  assert.deepEqual(corrono(f), ["solare>batteria", "solare>casa", "solare>rete"]);
  assert.equal(arco(f, "casa-solare").watt, 1850);
  assert.equal(arco(f, "rete-solare").watt, 1650);
  assert.equal(arco(f, "batteria-solare").watt, 1900);
  /* Le strade ferme ci sono lo stesso: i pezzi del disegno restano. */
  assert.equal(f.archi.length, 6);
  assert.equal(arco(f, "casa-rete").gradino, 0);
  const versi = Object.fromEntries(f.nodi.map((n) => [n.k, n.verso]));
  assert.deepEqual(versi, {
    solare: "produce",
    rete: "cede",
    casa: "consuma",
    batteria: "carica",
  });
  assert.equal(f.nodi.find((n) => n.k === "batteria").soc, 72);
});

test("di sera la casa prende dalla rete e dalla batteria che si scarica", () => {
  const f = ilFlussoDelMuro({ solare: 2, rete: 1600, batteria: 800, casa: 2400, soc: 41 });
  assert.deepEqual(corrono(f), ["batteria>casa", "rete>casa"]);
  const versi = Object.fromEntries(f.nodi.map((n) => [n.k, n.verso]));
  assert.equal(versi.solare, "fermo");
  assert.equal(versi.rete, "preleva");
  assert.equal(versi.batteria, "scarica");
});

test("rete e batteria hanno una strada sola, percorsa nel verso giusto", () => {
  const dallaRete = ilFlussoDelMuro({ rete: 2500, batteria: -2000, casa: 500 });
  const a = arco(dallaRete, "batteria-rete");
  assert.equal(`${a.da}>${a.a}`, "rete>batteria");
  assert.equal(a.watt, 2000);
  const allaRete = ilFlussoDelMuro({ rete: -1500, batteria: 2000, casa: 500 });
  const b = arco(allaRete, "batteria-rete");
  assert.equal(`${b.da}>${b.a}`, "batteria>rete");
  assert.equal(b.watt, 1500);
  /* Stesso id, stessa posizione nell'elenco: e' lo stesso pezzo. */
  assert.equal(
    dallaRete.archi.findIndex((x) => x.id === "batteria-rete"),
    allaRete.archi.findIndex((x) => x.id === "batteria-rete"),
  );
});

test("i gradini: fermo sotto i 30 W, poi quattro passi; per scendere serve il 10%", () => {
  assert.deepEqual(GRADINI_DEL_FLUSSO, [30, 500, 1500, 3500]);
  assert.equal(gradinoDelFlusso(0), 0);
  assert.equal(gradinoDelFlusso(29), 0);
  assert.equal(gradinoDelFlusso(30), 1);
  assert.equal(gradinoDelFlusso(499), 1);
  assert.equal(gradinoDelFlusso(500), 2);
  assert.equal(gradinoDelFlusso(1500), 3);
  assert.equal(gradinoDelFlusso(3500), 4);
  assert.equal(gradinoDelFlusso(12000), 4);
  assert.equal(gradinoDelFlusso(-2000), 3);
  assert.equal(gradinoDelFlusso(Number.NaN), 0);
  /* Un consumo che balla intorno ai 500 W non cambia passo a ogni stato. */
  assert.equal(gradinoDelFlusso(480, 2), 2);
  assert.equal(gradinoDelFlusso(449, 2), 1);
  assert.equal(gradinoDelFlusso(28, 1), 1);
  assert.equal(gradinoDelFlusso(26, 1), 0);
  /* Salire e' subito. */
  assert.equal(gradinoDelFlusso(510, 1), 2);
  /* Il flusso si ricorda il gradino di prima, strada per strada. */
  const f = ilFlussoDelMuro({ solare: 480, casa: 480 }, { "casa-solare": 2 });
  assert.equal(arco(f, "casa-solare").gradino, 2);
});

const SCHERMI = [
  [384, 310],
  [704, 292],
  [1200, 588],
  [1200, 760],
  [1244, 470],
  [880, 900],
  [1370, 560],
];
const INSIEMI = [
  ["solare", "rete", "casa", "batteria"],
  ["solare", "rete", "casa"],
  ["rete", "casa", "batteria"],
  ["rete", "casa"],
  ["solare", "casa", "batteria"],
  ["casa"],
];
const siToccano = (p, q) =>
  p.x < q.x + q.w - 0.5 && q.x < p.x + p.w - 0.5 && p.y < q.y + q.h - 0.5 && q.y < p.y + p.h - 0.5;

test("le pillole stanno nel palco e non si toccano, su ogni schermo", () => {
  for (const [larghezza, altezza] of SCHERMI)
    for (const chiavi of INSIEMI) {
      const { posti } = disposizioneDelFlusso(chiavi, { larghezza, altezza });
      assert.deepEqual(Object.keys(posti).sort(), [...chiavi].sort());
      const tutte = Object.entries(posti);
      for (const [k, p] of tutte) {
        assert.ok(p.x >= -0.5 && p.y >= -0.5, `${k} esce a sinistra o in alto`);
        assert.ok(p.x + p.w <= larghezza + 0.5, `${k} esce a destra (${larghezza})`);
        assert.ok(p.y + p.h <= altezza + 0.5, `${k} esce in basso (${altezza})`);
        assert.ok(p.w > p.h * 1.5, `${k} non e' una pillola`);
      }
      for (let i = 0; i < tutte.length; i++)
        for (let j = i + 1; j < tutte.length; j++)
          assert.ok(
            !siToccano(tutte[i][1], tutte[j][1]),
            `${tutte[i][0]} e ${tutte[j][0]} si toccano su ${larghezza}x${altezza}`,
          );
    }
});

test("il rombo si riequilibra: il sole sopra, la batteria sotto, rete e casa in mezzo", () => {
  const { posti } = disposizioneDelFlusso(["solare", "rete", "casa", "batteria"], {
    larghezza: 1200,
    altezza: 600,
  });
  assert.ok(posti.solare.y < posti.rete.y && posti.rete.y < posti.batteria.y);
  assert.equal(posti.rete.y, posti.casa.y);
  assert.ok(posti.rete.x < posti.solare.x && posti.solare.x < posti.casa.x);
  assert.equal(posti.solare.x, posti.batteria.x);
  /* Senza batteria rete e casa scendono: niente buco sotto. */
  const senza = disposizioneDelFlusso(["solare", "rete", "casa"], {
    larghezza: 1200,
    altezza: 600,
  });
  assert.ok(senza.posti.rete.y > senza.posti.solare.y + senza.posti.solare.h);
  assert.ok(senza.posti.rete.y + senza.posti.rete.h > 600 - senza.posti.rete.h);
  /* Con meno file le pillole crescono. */
  assert.ok(
    senza.pillola.h >
      disposizioneDelFlusso(["solare", "rete", "casa", "batteria"], {
        larghezza: 1200,
        altezza: 600,
      }).pillola.h,
  );
});

test("le strade vanno da bordo a bordo, nel verso del flusso", () => {
  const { posti } = disposizioneDelFlusso(["solare", "rete", "casa", "batteria"], {
    larghezza: 1200,
    altezza: 600,
  });
  const numeri = (d) => d.match(/-?\d+(\.\d+)?/g).map(Number);
  /* Rete → casa: diritta, dal bordo destro della rete al sinistro della casa. */
  const rc = stradaDelFlusso(posti, "rete", "casa");
  const [x0, y0] = numeri(rc.d);
  const n = numeri(rc.d);
  assert.equal(x0, Math.round((posti.rete.x + posti.rete.w) * 10) / 10);
  assert.equal(n.at(-2), posti.casa.x);
  assert.equal(y0, n.at(-1));
  assert.equal(rc.freccia.angolo, 0);
  /* Sole → casa: un gomito che esce di fianco e scende nella casa. */
  const sc = stradaDelFlusso(posti, "solare", "casa");
  assert.match(sc.d, /Q/);
  const s = numeri(sc.d);
  assert.equal(s.at(-1), posti.casa.y);
  /* Batteria → rete e rete → batteria: la stessa strada, girata. */
  const br = stradaDelFlusso(posti, "batteria", "rete");
  const rb = stradaDelFlusso(posti, "rete", "batteria");
  const a = numeri(br.d);
  const b = numeri(rb.d);
  assert.deepEqual([a[0], a[1]], [b.at(-2), b.at(-1)]);
  assert.deepEqual([b[0], b[1]], [a.at(-2), a.at(-1)]);
  assert.equal(Math.abs(br.freccia.angolo - rb.freccia.angolo), 180);
  /* Sole → batteria: diritta in giu'; la freccia non sta all'incrocio con
   * rete → casa. */
  const sb = stradaDelFlusso(posti, "solare", "batteria");
  assert.equal(sb.freccia.angolo, 90);
  assert.notDeepEqual([sb.freccia.x, sb.freccia.y], [rc.freccia.x, rc.freccia.y]);
  assert.equal(stradaDelFlusso(posti, "solare", "auto"), null);
});

/* ── il disegno ───────────────────────────────────────────────────────── */

const potenza = (id, v, unita = "W") => ({
  entity_id: id,
  state: String(v),
  attributes: { unit_of_measurement: unita, friendly_name: id },
});
const STATI = {};
globalThis.__HASS__ = { states: STATI };
const metti = (valori) => {
  for (const k of Object.keys(STATI)) delete STATI[k];
  for (const [id, v] of Object.entries(valori))
    STATI[id] = potenza(id, v, id.endsWith("_soc") ? "%" : "W");
};
const PAGINA = {
  modello: "energia",
  energia: {
    casa: "sensor.casa",
    solare: "sensor.fv",
    rete: "sensor.rete",
    potenzaBatteria: "sensor.batteria",
    batteria: "sensor.batteria_soc",
    altre: ["sensor.wallbox"],
  },
};
/* Lo scheletro del disegno: i tag in fila, senza testi ne' attributi. */
const scheletro = (html) =>
  (html.match(/<svg class="mu-fl-svg"[\s\S]*<\/svg>/)?.[0] || "").match(/<\/?[a-z]+/g).join("");

test("il flusso e' un SVG solo; uno stato nuovo cambia numeri e gradini, non i pezzi", async () => {
  const { anteprimaDellaPagina } = await import("../src/sections/plancia-a-muro-section.js");
  const muro = muroPulito({ attiva: true, pagine: [PAGINA] });
  metti({
    "sensor.casa": 1850,
    "sensor.fv": 5400,
    "sensor.rete": -1650,
    "sensor.batteria": -1900,
    "sensor.batteria_soc": 72,
    "sensor.wallbox": 4200,
  });
  const giorno = anteprimaDellaPagina(muro, 0, {});
  assert.equal(giorno.match(/<svg class="mu-fl-svg"/g).length, 1);
  assert.doesNotMatch(giorno, /<canvas|filter=|<animate/);
  for (const k of ["solare", "rete", "casa", "batteria"])
    assert.match(giorno, new RegExp(`data-k="${k}"`));
  assert.match(giorno, /data-mu-fl-strada="casa-solare"[^>]*>/);
  assert.match(giorno, /class="mu-fl-strada g3" data-da="solare" data-mu-fl-strada="casa-solare"/);
  assert.match(giorno, /class="mu-fl-strada g0" data-da="rete" data-mu-fl-strada="casa-rete"/);
  assert.match(giorno, />5,4 kW</);
  assert.match(giorno, />72%</);
  assert.match(giorno, /In carica · 1,9 kW/);
  assert.match(giorno, />Cede</);
  /* La rete che cede e' verde, la batteria pure. */
  assert.match(giorno, /data-k="rete" [^>]*--acc:#10b981/);
  /* Le altre misure, in fila sotto. */
  assert.match(
    giorno,
    /class="mu-carta mu-fl-altra" data-mu-misura="altra-0"><span class="mu-et">sensor\.wallbox<\/span><b>4,2 kW<\/b>/,
  );

  metti({
    "sensor.casa": 2400,
    "sensor.fv": 0,
    "sensor.rete": 1600,
    "sensor.batteria": 800,
    "sensor.batteria_soc": 41,
    "sensor.wallbox": 0,
  });
  const sera = anteprimaDellaPagina(muro, 0, {});
  assert.equal(scheletro(sera), scheletro(giorno));
  assert.match(sera, /class="mu-fl-strada g0" data-da="solare" data-mu-fl-strada="casa-solare"/);
  assert.match(sera, /class="mu-fl-strada g3" data-da="rete" data-mu-fl-strada="casa-rete"/);
  assert.match(
    sera,
    /class="mu-fl-strada g2" data-da="batteria" data-mu-fl-strada="batteria-casa"/,
  );
  assert.match(sera, />Preleva</);
  assert.match(sera, /In scarica · 800 W/);
  assert.match(sera, /data-k="rete" [^>]*--acc:#8b5cf6/);
  /* Il sole fermo non e' «vivo». */
  assert.match(sera, /class="mu-fl-nodo" data-k="solare"/);
});

test("senza batteria in Home Assistant il nodo sparisce e il disegno si riequilibra", async () => {
  const { anteprimaDellaPagina } = await import("../src/sections/plancia-a-muro-section.js");
  const muro = muroPulito({ attiva: true, pagine: [PAGINA] });
  metti({ "sensor.casa": 1300, "sensor.fv": 3100, "sensor.rete": -1800 });
  const html = anteprimaDellaPagina(muro, 0, {});
  assert.doesNotMatch(html, /data-k="batteria"/);
  assert.doesNotMatch(html, /data-mu-fl-strada="batteria-/);
  assert.equal(html.match(/class="mu-fl-strada /g).length, 3);
  /* Senza niente da far correre: le tessere di sempre per le misure in più. */
  metti({ "sensor.wallbox": 4200 });
  const soloAltre = anteprimaDellaPagina(muro, 0, {});
  assert.doesNotMatch(soloAltre, /mu-fl-svg/);
  assert.match(
    soloAltre,
    /mu-energia[^"]*" style="--acc:#64748b" data-mu-card="0" data-mu-misura="altra-0"/,
  );
});
