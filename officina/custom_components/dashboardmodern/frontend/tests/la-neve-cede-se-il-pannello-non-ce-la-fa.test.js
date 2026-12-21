/* La neve cede se il pannello non ce la fa.
 *
 * Dalla diagnosi di un NSPanel a riposo, con la neve delle feste sopra le
 * foto: chiesti quindici fotogrammi al secondo, arrivati quattro e mezzo, e
 * il compositore della pagina occupato tutto il tempo. Il giro adesso conta
 * i fotogrammi che arrivano: se sono meno della meta', chiede la meta'; se
 * non regge nemmeno il minimo, l'ultimo fotogramma resta fermo e si riprova
 * piu' tardi. Chi ce la fa non cambia passo. */
import assert from "node:assert/strict";
import test from "node:test";

import {
  CONTO_DEI_FOTOGRAMMI,
  FOTOGRAMMI_CHE_BASTANO,
  RIPROVA_DOPO,
  giraIFotogrammi,
} from "../src/sections/disegni-delle-feste.js";

/* Una finestra con l'orologio in mano. Lo schermo gira a sessanta, ma dopo
 * ogni disegno il compositore resta occupato `costo` millisecondi: prima di
 * allora non arriva nessun fotogramma. */
function finestraFinta({ costo = 0 } = {}) {
  let adesso = 0;
  let prossimoId = 1;
  let liberoDa = 0;
  const timer = new Map();
  const fotogrammi = new Map();
  const documento = { hidden: false, addEventListener() {}, removeEventListener() {} };
  const finestra = {
    document: documento,
    performance: { now: () => adesso },
    requestAnimationFrame(fn) {
      const id = prossimoId++;
      fotogrammi.set(id, fn);
      return id;
    },
    cancelAnimationFrame: (id) => fotogrammi.delete(id),
    setTimeout(fn, ms) {
      const id = prossimoId++;
      timer.set(id, { fn, quando: adesso + ms });
      return id;
    },
    clearTimeout: (id) => timer.delete(id),
  };
  const avanti = (ms) => {
    const fine = adesso + ms;
    while (adesso < fine) {
      adesso += 1000 / 60;
      for (const [id, voce] of [...timer])
        if (voce.quando <= adesso) {
          timer.delete(id);
          voce.fn();
        }
      if (adesso < liberoDa) continue;
      for (const [id, fn] of [...fotogrammi]) {
        fotogrammi.delete(id);
        fn(adesso);
      }
    }
  };
  const disegnato = () => {
    liberoDa = adesso + costo;
  };
  return { finestra, avanti, disegnato, inCoda: () => timer.size + fotogrammi.size };
}

test("chi ce la fa resta a quindici fotogrammi al secondo", () => {
  const f = finestraFinta();
  let disegnati = 0;
  const giro = giraIFotogrammi(
    () => {
      disegnati += 1;
      f.disegnato();
    },
    { finestra: f.finestra, fotogrammi: 15, cede: true },
  );
  f.avanti(20000);
  assert.equal(giro.passo(), 15);
  assert.equal(giro.ceduto(), false);
  assert.ok(disegnati >= 270, `disegnati in venti secondi: ${disegnati}`);
  giro.ferma();
});

test("un pannello che ne disegna la meta' passa a meno fotogrammi e continua", () => {
  /* Centocinquanta millisecondi a fotogramma: a quindici ne arrivano sei e
   * mezzo, a sette arrivano tutti. */
  const f = finestraFinta({ costo: 150 });
  let disegnati = 0;
  const giro = giraIFotogrammi(
    () => {
      disegnati += 1;
      f.disegnato();
    },
    { finestra: f.finestra, fotogrammi: 15, cede: true },
  );
  f.avanti(CONTO_DEI_FOTOGRAMMI * 6);
  assert.equal(giro.passo(), 7);
  assert.equal(giro.ceduto(), false);
  const prima = disegnati;
  f.avanti(5000);
  assert.ok(disegnati - prima >= 30, `la neve cade ancora: ${disegnati - prima} in cinque secondi`);
  giro.ferma();
});

test("un pannello che non regge nemmeno il minimo tiene fermo l'ultimo fotogramma e riprova piu' tardi", () => {
  /* Il pannello del campo: duecentoventi millisecondi a fotogramma. */
  const f = finestraFinta({ costo: 220 });
  let disegnati = 0;
  const giro = giraIFotogrammi(
    () => {
      disegnati += 1;
      f.disegnato();
    },
    { finestra: f.finestra, fotogrammi: 15, cede: true },
  );
  f.avanti(CONTO_DEI_FOTOGRAMMI * 6);
  assert.equal(giro.ceduto(), true);
  assert.ok(FOTOGRAMMI_CHE_BASTANO > 4);
  const fermo = disegnati;
  /* Si e' fermato dopo due conti, sei secondi: fino a cinque minuti dopo
   * non si disegna niente. */
  f.avanti(RIPROVA_DOPO - CONTO_DEI_FOTOGRAMMI * 5);
  assert.equal(disegnati, fermo, "fermo, nessun fotogramma");
  f.avanti(CONTO_DEI_FOTOGRAMMI * 2);
  assert.ok(disegnati > fermo, "riprova dopo un po'");
  assert.equal(giro.passo(), 15, "e riprova dal passo di partenza");
  giro.ferma();
  assert.equal(f.inCoda(), 0);
});

test("senza `cede` il giro non cambia passo, come prima", () => {
  const f = finestraFinta({ costo: 220 });
  const giro = giraIFotogrammi(() => f.disegnato(), { finestra: f.finestra, fotogrammi: 15 });
  f.avanti(CONTO_DEI_FOTOGRAMMI * 6);
  assert.equal(giro.passo(), 15);
  assert.equal(giro.ceduto(), false);
  giro.ferma();
});
