/* «Pagine tenute pronte» sul pannello a muro: quello che non si vede a occhio.
 *
 * - L'interruttore e' spento di serie, e solo un «vero» scritto lo accende:
 *   cambia come il pannello tiene le pagine, e si accende un pannello alla
 *   volta.
 * - Ogni strato da' la sua coda ai nomi dei disegni che qualcuno richiama
 *   (`url(#…)`, `href="#…"`): lo stesso nome in due pagine, e il browser
 *   prenderebbe la sfumatura della pagina messa via. Gli altri nomi, e tutto
 *   il resto del disegno, restano come sono. */
import assert from "node:assert/strict";
import test from "node:test";

import { muroPulito } from "../src/core/plancia-a-muro.js";
import { nomiDelloStrato } from "../src/sections/plancia-a-muro-section.js";

test("le pagine tenute pronte sono spente di serie", () => {
  assert.equal(muroPulito({ attiva: true }).pronte, false);
  assert.equal(muroPulito({ attiva: true, pronte: "si" }).pronte, false);
  assert.equal(muroPulito({ attiva: true, pronte: true }).pronte, true);
});

test("ogni strato ha i suoi nomi per le sfumature e i ritagli", () => {
  const disegno =
    '<svg><defs><linearGradient id="muro-3-g"><stop/></linearGradient><clipPath id="taglio"><rect/></clipPath></defs>' +
    '<path fill="url(#muro-3-g)"/><g clip-path="url(#taglio)" style="filter:url(&quot;#ombra&quot;)"></g>' +
    '<use href="#muro-3-g"/><filter id="ombra"></filter></svg>';
  const uscito = nomiDelloStrato(disegno, "-s2");
  assert.equal(
    uscito,
    '<svg><defs><linearGradient id="muro-3-g-s2"><stop/></linearGradient><clipPath id="taglio-s2"><rect/></clipPath></defs>' +
      '<path fill="url(#muro-3-g-s2)"/><g clip-path="url(#taglio-s2)" style="filter:url(&quot;#ombra-s2&quot;)"></g>' +
      '<use href="#muro-3-g-s2"/><filter id="ombra-s2"></filter></svg>',
  );
  /* Due strati, due code: nessun nome in comune. */
  assert.ok(!nomiDelloStrato(disegno, "-s3").includes("-s2"));
});

test("i nomi che nessuno richiama restano come sono", () => {
  const pagina =
    '<div id="dm-meteo" class="x"><a href="#">su</a><svg><circle id="solo"/></svg><p>url(#finto) nel testo</p></div>';
  /* Il nome scritto nel testo conta come richiamato, ma nessun pezzo lo
   * porta: non cambia niente oltre a quella scritta. */
  assert.equal(
    nomiDelloStrato(pagina, "-s1"),
    '<div id="dm-meteo" class="x"><a href="#">su</a><svg><circle id="solo"/></svg><p>url(#finto-s1) nel testo</p></div>',
  );
  assert.equal(nomiDelloStrato("<div>niente</div>", "-s1"), "<div>niente</div>");
});
