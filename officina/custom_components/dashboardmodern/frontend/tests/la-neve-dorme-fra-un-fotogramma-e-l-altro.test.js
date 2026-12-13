/* La neve del riposo dorme fra un fotogramma e l'altro.
 *
 * Dall'analisi di un pannello a muro a riposo: `requestAnimationFrame`
 * chiamata cinquanta volte al secondo dal giro della neve, che di fotogrammi
 * ne disegna quindici. Ogni richiesta sveglia il browser, il compositore e la
 * scheda video anche quando poi non si disegna niente: piu' di un core
 * occupato per un pannello che dorme. Il giro adesso dorme (`setTimeout`) e
 * chiede il fotogramma solo quando e' ora di disegnarlo. */
import assert from "node:assert/strict";
import test from "node:test";

import { giraIFotogrammi } from "../src/sections/disegni-delle-feste.js";

/* Una finestra con l'orologio in mano: lo schermo gira a sessanta, i timer
 * scattano quando l'orologio ci arriva. */
function finestraFinta({ nascosta = false } = {}) {
  let adesso = 0;
  let prossimoId = 1;
  const timer = new Map();
  const fotogrammi = new Map();
  const ascolti = new Map();
  const conto = { richieste: 0, timer: 0 };
  const documento = {
    hidden: nascosta,
    addEventListener: (tipo, fn) => ascolti.set(tipo, fn),
    removeEventListener: (tipo) => ascolti.delete(tipo),
  };
  const finestra = {
    document: documento,
    performance: { now: () => adesso },
    requestAnimationFrame(fn) {
      conto.richieste += 1;
      const id = prossimoId++;
      fotogrammi.set(id, fn);
      return id;
    },
    cancelAnimationFrame: (id) => fotogrammi.delete(id),
    setTimeout(fn, ms) {
      conto.timer += 1;
      const id = prossimoId++;
      timer.set(id, { fn, quando: adesso + ms });
      return id;
    },
    clearTimeout: (id) => timer.delete(id),
  };
  /* Avanti di `ms`, un giro di schermo (16,67 ms) alla volta. */
  const avanti = (ms) => {
    const fine = adesso + ms;
    while (adesso < fine) {
      adesso += 1000 / 60;
      for (const [id, voce] of [...timer])
        if (voce.quando <= adesso) {
          timer.delete(id);
          voce.fn();
        }
      if (!documento.hidden)
        for (const [id, fn] of [...fotogrammi]) {
          fotogrammi.delete(id);
          fn(adesso);
        }
    }
  };
  return {
    finestra,
    documento,
    conto,
    avanti,
    ascolti,
    inCoda: () => timer.size + fotogrammi.size,
  };
}

test("a quindici fotogrammi al secondo si chiede un fotogramma per disegno, non uno per giro di schermo", () => {
  const f = finestraFinta();
  let disegnati = 0;
  const giro = giraIFotogrammi(() => (disegnati += 1), { finestra: f.finestra, fotogrammi: 15 });
  f.avanti(2000);
  giro.ferma();
  /* Il passo resta quello: intorno ai quindici al secondo. */
  assert.ok(disegnati >= 24 && disegnati <= 31, `disegnati in due secondi: ${disegnati}`);
  /* E le richieste al browser sono quelle dei disegni, con un poco di gioco
   * per i giri arrivati presto: prima erano centoventi. */
  assert.ok(
    f.conto.richieste <= disegnati * 1.5 + 2,
    `richieste ${f.conto.richieste} per ${disegnati} disegni`,
  );
  assert.ok(f.conto.timer >= disegnati - 1, "fra un disegno e l'altro si dorme");
});

test("fermato non resta niente in coda, ne' un fotogramma ne' un timer", () => {
  const f = finestraFinta();
  const giro = giraIFotogrammi(() => true, { finestra: f.finestra, fotogrammi: 15 });
  f.avanti(200);
  giro.ferma();
  assert.equal(f.inCoda(), 0);
  const prima = f.conto.richieste;
  f.avanti(500);
  assert.equal(f.conto.richieste, prima);
});

test("con la pagina nascosta non si chiede niente, e al ritorno si riparte", () => {
  const f = finestraFinta();
  let disegnati = 0;
  const giro = giraIFotogrammi(() => (disegnati += 1), { finestra: f.finestra, fotogrammi: 15 });
  f.avanti(300);
  f.documento.hidden = true;
  f.avanti(200);
  const alBuio = { disegnati, richieste: f.conto.richieste };
  f.avanti(1000);
  assert.equal(disegnati, alBuio.disegnati);
  assert.ok(f.conto.richieste <= alBuio.richieste + 1);
  f.documento.hidden = false;
  f.ascolti.get("visibilitychange")?.();
  f.avanti(1000);
  assert.ok(disegnati >= alBuio.disegnati + 10, `ripartita: ${disegnati - alBuio.disegnati}`);
  giro.ferma();
});

test("il disegno che dice basta ferma il giro", () => {
  const f = finestraFinta();
  let disegnati = 0;
  giraIFotogrammi(() => (disegnati += 1) < 3, { finestra: f.finestra, fotogrammi: 15 });
  f.avanti(1000);
  assert.equal(disegnati, 3);
  assert.equal(f.inCoda(), 0);
});
