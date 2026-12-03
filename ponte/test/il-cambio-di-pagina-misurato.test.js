/* «Continua ad essere lento il primo caricamento del cambio tab»: l'analisi
 * del pannello misura il cambio di pagina sul pannello vero. Qui i conti che
 * ne fanno le righe. */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  misuraIlCambio,
  rigaDelCambio,
  riassuntoDellaTraccia,
} from "../src/installatore-pannelli.js";

test("la riga del cambio dice i tempi e il lavoro del filo della pagina", () => {
  const riga = rigaDelCambio(
    { pronta: 230, fine: 680, lungo: 120, nodi: 2900 },
    { ScriptDuration: 1, RecalcStyleDuration: 2, LayoutDuration: 3, TaskDuration: 4 },
    {
      ScriptDuration: 1.011,
      RecalcStyleDuration: 2.123,
      LayoutDuration: 3.065,
      TaskDuration: 4.367,
    },
  );
  assert.match(riga, /pronta in 230 ms, a schermo in 680 ms/);
  assert.match(riga, /script 11 ms, stili 123 ms, impaginazione 65 ms, in tutto 367 ms/);
  assert.match(riga, /2900 elementi/);
  assert.match(
    rigaDelCambio({ errore: "linguetta sparita" }),
    /non misurato \(linguetta sparita\)/,
  );
});

test("la traccia si riassume per filo, senza contare due volte i contenitori", () => {
  const eventi = [
    { ph: "M", name: "thread_name", pid: 1, tid: 2, args: { name: "CrRendererMain" } },
    { ph: "M", name: "thread_name", pid: 1, tid: 3, args: { name: "CompositorTileWorker1" } },
    { ph: "X", name: "RunTask", pid: 1, tid: 2, dur: 900_000 },
    { ph: "X", name: "UpdateLayoutTree", pid: 1, tid: 2, dur: 120_000 },
    { ph: "X", name: "UpdateLayoutTree", pid: 1, tid: 2, dur: 30_000 },
    { ph: "X", name: "RasterTask", pid: 1, tid: 3, dur: 4_000_000 },
    { ph: "X", name: "DisplayItemList::Raster", pid: 1, tid: 3, dur: 3_900_000 },
    { ph: "X", name: "Poco", pid: 1, tid: 2, dur: 1_000 },
    { ph: "X", name: "DrawFrame", pid: 1, tid: 4, dur: 2_000 },
  ];
  assert.deepEqual(riassuntoDellaTraccia(eventi), [
    "3900 ms  CompositorTileWorker · DisplayItemList::Raster",
    "150 ms  CrRendererMain · UpdateLayoutTree",
    "fotogrammi disegnati nella traccia: 1",
  ]);
  assert.deepEqual(riassuntoDellaTraccia([]), ["(la traccia e' vuota)"]);
});

test("la misura dentro la pagina tocca la linguetta giusta", () => {
  const codice = misuraIlCambio(3);
  assert.match(codice, /\[data-mu-pagina="3"\]/);
  // A riposo (la cornice delle foto) le linguette non ci sono: prima la sveglia.
  assert.match(codice, /\[data-mu-fa="sveglia"\]/);
  assert.doesNotThrow(() => new Function(`return ${codice}`));
});
