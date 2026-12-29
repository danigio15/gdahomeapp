/* La neve cede se il pannello non ce la fa.
 *
 * Dalla diagnosi di un NSPanel a riposo, con la neve delle feste sopra le
 * foto: chiesti quindici fotogrammi al secondo, arrivati quattro e mezzo, e
 * il compositore della pagina occupato tutto il tempo. Il giro adesso conta
 * i fotogrammi che arrivano: se sono meno della meta', chiede la meta'; se
 * non regge nemmeno il minimo, la neve cade piano e si riprova piu' tardi.
 * Chi ce la fa non cambia passo. */
import assert from "node:assert/strict";
import test from "node:test";

import {
  CONTO_DEI_FOTOGRAMMI,
  FOTOGRAMMI_CHE_BASTANO,
  FOTOGRAMMI_MINIMI,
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

test("un pannello che non regge nemmeno il minimo fa cadere la neve piano, e riprova piu' tardi", () => {
  /* Il pannello del campo: duecentoventi millisecondi a fotogramma. Prima la
   * neve restava ferma cinque minuti; dal campo: «animazione fiocchi di neve
   * ora è ferma». Adesso va al passo minimo e continua a cadere. */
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
  assert.equal(giro.passo(), FOTOGRAMMI_MINIMI);
  assert.ok(FOTOGRAMMI_CHE_BASTANO > FOTOGRAMMI_MINIMI);
  const prima = disegnati;
  f.avanti(10000);
  const caduti = disegnati - prima;
  assert.ok(caduti >= 25, `la neve cade ancora: ${caduti} in dieci secondi`);
  assert.ok(caduti <= 32, `ma piano: ${caduti} in dieci secondi`);
  /* Fra cinque minuti si riprova col passo di partenza. */
  let piuSvelto = 0;
  for (let ms = 0; ms < RIPROVA_DOPO; ms += 1000) {
    f.avanti(1000);
    piuSvelto = Math.max(piuSvelto, giro.passo());
  }
  assert.equal(piuSvelto, 15, "riprova dal passo di partenza");
  giro.ferma();
  assert.equal(f.inCoda(), 0);
});

test("la neve dei pannelli leggeri va a otto fotogrammi, e chi ce la fa ci resta", async () => {
  /* «Devi velocizzare il piu' possibile questi NSPanel, sono ancora lenti
   * anche nel togliersi dallo standby»: a riposo ogni fotogramma della neve
   * e' un giro intero di pagina, app e schermo. Otto invece di quindici. */
  const { FOTOGRAMMI_DA_LEGGERA, FOTOGRAMMI_DELLA_NEVE_LEGGERA } =
    await import("../src/sections/feste-al-muro.js");
  assert.equal(FOTOGRAMMI_DELLA_NEVE_LEGGERA, 8);
  assert.ok(FOTOGRAMMI_DELLA_NEVE_LEGGERA < FOTOGRAMMI_DA_LEGGERA);
  /* Sopra la soglia di chi «non ce la fa»: un pannello sano non deve
   * scendere al passo minimo solo perche' gli si chiede poco. */
  assert.ok(FOTOGRAMMI_DELLA_NEVE_LEGGERA > FOTOGRAMMI_CHE_BASTANO);
  /* Il pannello del campo di oggi: a quindici ne disegnava tredici e mezzo,
   * cioe' settantacinque millisecondi a fotogramma. */
  const f = finestraFinta({ costo: 75 });
  let disegnati = 0;
  const giro = giraIFotogrammi(
    () => {
      disegnati += 1;
      f.disegnato();
    },
    { finestra: f.finestra, fotogrammi: FOTOGRAMMI_DELLA_NEVE_LEGGERA, cede: true },
  );
  f.avanti(20000);
  assert.equal(giro.passo(), FOTOGRAMMI_DELLA_NEVE_LEGGERA);
  assert.equal(giro.ceduto(), false);
  assert.ok(disegnati >= 130 && disegnati <= 165, `disegnati in venti secondi: ${disegnati}`);
  giro.ferma();
});

test("senza `cede` il giro non cambia passo, come prima", () => {
  const f = finestraFinta({ costo: 220 });
  const giro = giraIFotogrammi(() => f.disegnato(), { finestra: f.finestra, fotogrammi: 15 });
  f.avanti(CONTO_DEI_FOTOGRAMMI * 6);
  assert.equal(giro.passo(), 15);
  assert.equal(giro.ceduto(), false);
  giro.ferma();
});
