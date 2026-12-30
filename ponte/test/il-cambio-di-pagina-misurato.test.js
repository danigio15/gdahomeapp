/* «Continua ad essere lento il primo caricamento del cambio tab»: l'analisi
 * del pannello misura il cambio di pagina sul pannello vero. Qui i conti che
 * ne fanno le righe. */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  VAI_A_RIPOSO,
  misuraIlCambio,
  misuraIlRisveglio,
  rigaDelCambio,
  rigaDellaProva,
  riassuntoDellaTraccia,
  tempoNellaSchedaVideo,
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

/* «Sono ancora lenti anche nel togliersi dallo standby»: il risveglio si
 * misura come il cambio di pagina. Qui una pagina finta: il riposo che al
 * tocco sparisce, e la pagina che arriva dopo. */
function paginaFinta({ siSveglia = true, saRiposare = true } = {}) {
  let adesso = 0;
  let riposo = null;
  const osservatori = [];
  const nodoDelRiposo = () => ({
    click() {
      if (!siSveglia) return;
      riposo = null;
      for (const o of osservatori) o();
    },
  });
  const finestra = {
    performance: { now: () => adesso },
    requestAnimationFrame: (fn) => setTimeout(() => fn((adesso += 16)), 0),
    setTimeout: (fn, attesa) =>
      setTimeout(() => {
        adesso += attesa;
        fn();
      }, 0),
    MutationObserver: class {
      constructor(fn) {
        this.fn = fn;
      }
      observe() {
        osservatori.push(this.fn);
      }
      disconnect() {}
    },
    document: {
      body: {},
      querySelector: (quale) => (quale === '[data-mu-fa="sveglia"]' ? riposo : null),
      getElementsByTagName: () => ({ length: 389 }),
    },
    dmMuro: saRiposare
      ? {
          riposa() {
            riposo = nodoDelRiposo();
          },
        }
      : {},
  };
  const esegui = (codice) =>
    new Function(
      "window",
      "document",
      "performance",
      "requestAnimationFrame",
      "setTimeout",
      "MutationObserver",
      `return ${codice}`,
    )(
      finestra,
      finestra.document,
      finestra.performance,
      finestra.requestAnimationFrame,
      finestra.setTimeout,
      finestra.MutationObserver,
    );
  return { esegui, aRiposo: () => Boolean(riposo) };
}

test("il risveglio dal riposo si misura: a riposo a comando, poi il tocco", async () => {
  const pagina = paginaFinta();
  assert.deepEqual(await pagina.esegui(misuraIlRisveglio()), {
    errore: "il pannello non e' a riposo",
  });
  assert.equal(pagina.esegui(VAI_A_RIPOSO), true);
  assert.equal(pagina.aRiposo(), true);
  /* Gia' a riposo: non ci si rimanda. */
  assert.equal(pagina.esegui(VAI_A_RIPOSO), true);
  const misura = await pagina.esegui(misuraIlRisveglio());
  assert.equal(pagina.aRiposo(), false);
  assert.equal(misura.errore, undefined);
  assert.equal(misura.nodi, 389);
  assert.ok(misura.fine >= misura.pronta, JSON.stringify(misura));
  assert.ok(misura.fotogrammi >= 2, JSON.stringify(misura));
  /* «A schermo» e' il secondo fotogramma dopo l'ultima modifica, non la fine
   * dell'attesa coi suoi 400 ms di silenzio; e si dice il primo fotogramma. */
  assert.ok(misura.fine < 400, JSON.stringify(misura));
  assert.ok(misura.primo > 0 && misura.primo <= misura.fine, JSON.stringify(misura));
  assert.match(rigaDelCambio(misura), /^primo fotogramma a \d+ ms · pronta in /);
  /* La riga e' quella del cambio di pagina. */
  assert.match(rigaDelCambio(misura), /a schermo|pronta/);
});

test("il risveglio dal riposo dice quando non si puo' misurare", async () => {
  /* Una plancia vecchia, che non va a riposo a comando. */
  assert.equal(paginaFinta({ saRiposare: false }).esegui(VAI_A_RIPOSO), false);
  /* Un pannello che al tocco resta a riposo. */
  const sorda = paginaFinta({ siSveglia: false });
  sorda.esegui(VAI_A_RIPOSO);
  assert.deepEqual(await sorda.esegui(misuraIlRisveglio()), {
    errore: "il pannello e' rimasto a riposo",
  });
});

test("le prove del disegno dicono il tempo della scheda video", () => {
  const eventi = [
    { ph: "X", name: "RasterDecoderImpl::DoEndRasterCHROMIUM", dur: 8_000_000 },
    { ph: "X", name: "RasterDecoderImpl::DoEndRasterCHROMIUM", dur: 294_400 },
    { ph: "X", name: "RasterDecoderImpl::DoEndRasterCHROMIUM::Flush", dur: 8_200_000 },
    { ph: "B", name: "RasterDecoderImpl::DoEndRasterCHROMIUM" },
  ];
  assert.equal(tempoNellaSchedaVideo(eventi), 8294);
  assert.equal(
    rigaDellaProva("senza ombre e filtri", { fine: 9137, lungo: 8350 }, eventi),
    "senza ombre e filtri: a schermo in 9137 ms · il fotogramma piu' lungo 8350 ms · scheda video 8294 ms",
  );
  assert.match(rigaDellaProva("com'e'", { errore: "linguetta sparita" }), /non misurata/);
});
