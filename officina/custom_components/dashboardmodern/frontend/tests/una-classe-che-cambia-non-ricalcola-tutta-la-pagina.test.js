/* «Sono lenti nel cambia scheda, e anche nelle sotto schede tipo clima, da
 * freddo a caldo.»
 *
 * Sul NSPanel tornare su «Luci» costava sei decimi e mezzo di secondo di soli
 * stili, ogni volta. Non era la pagina: era una regola del foglio dei riquadri
 * con la foto, quella che fa bianco il testo «tranne quello che sta dentro
 * una pillola» scritta guardando gli antenati (`[class*="pill"] *`). Con una
 * regola cosi' nel foglio il browser, a ogni classe che cambia su qualunque
 * elemento, ricalcola lo stile di tutto quello che l'elemento ha dentro —
 * anche senza una sola card con la foto in pagina.
 *
 * Qui si tiene ferma la forma nuova (la variabile che scende e la domanda di
 * stile al contenitore), il ripiego per i browser che non la capiscono, e la
 * prova che lo decide. Che le due forme vestano gli stessi elementi lo dice il
 * browser vero, in `e2e/una-classe-che-cambia-non-ricalcola-la-pagina.spec.js`. */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

import {
  STILE_DEI_RIQUADRI,
  capisceLeDomandeDiStile,
  stileDeiRiquadri,
} from "../src/sections/lo-stile-dei-riquadri.js";

/* Un attributo che contiene un pezzo, in un antenato, e dopo «chiunque»:
 * `[class*="pill"] *`, `[style*="x"] > *`. */
const ANTENATO_PER_PEZZO = /\[(?:class|style)[*^$|~]?=[^\]]*\]\s*(?:>\s*)?\*(?![=\w-])/;

test("il testo bianco delle card con la foto non guarda piu' gli antenati", () => {
  const nuovo = stileDeiRiquadri({ domandeDiStile: true });
  assert.doesNotMatch(nuovo, ANTENATO_PER_PEZZO);
  assert.match(nuovo, /\.dm-rq-fondo\{--dm-rq-bianco:1\}/);
  assert.match(
    nuovo,
    /\.dm-rq-fondo :is\(\[class\*="pill"\],\[class\*="badge"\],\[class\*="chip"\]\)\{--dm-rq-bianco:0\}/,
  );
  assert.match(nuovo, /@container style\(--dm-rq-bianco:1\)\{\.dm-rq-fondo :where\(div,span,/);
  /* Chi resta fuori da se' — i tasti, le pillole, le etichette — resta fuori. */
  assert.match(
    nuovo,
    /:not\(button \*,button,select \*,input,\[class\*="pill"\],\[class\*="flag"\],\[class\*="tag"\]\)\{color:#fff!important;text-shadow:/,
  );
});

test("dove il browser non capisce le domande di stile resta la regola di prima", () => {
  const vecchio = stileDeiRiquadri({ domandeDiStile: false });
  assert.equal(vecchio, STILE_DEI_RIQUADRI);
  assert.equal(stileDeiRiquadri(), STILE_DEI_RIQUADRI);
  assert.match(vecchio, /\[class\*="pill"\] \*,\[class\*="badge"\] \*,\[class\*="chip"\] \*/);
  assert.doesNotMatch(vecchio, /@container style\(/);
  /* E cambia solo quella regola: il resto del foglio e' lo stesso. */
  const nuovo = stileDeiRiquadri({ domandeDiStile: true });
  assert.notEqual(nuovo, vecchio);
  const [prima] = vecchio.split(".dm-rq-fondo :where(div,span,");
  assert.ok(nuovo.startsWith(prima));
  assert.ok(nuovo.endsWith(vecchio.slice(vecchio.indexOf(".dm-rq-fondo :where(button)"))));
});

function unBrowser({ capisce, userAgent = "Prova/1", scritto = null, senzaStili = false } = {}) {
  const magazzino = new Map(scritto ? [["dm_rq_domande_di_stile", scritto]] : []);
  const conto = { prove: 0 };
  const pezzo = () => ({
    style: {},
    setAttribute() {},
    append() {},
    remove() {},
  });
  const scope = {
    navigator: { userAgent },
    localStorage: {
      getItem: (k) => (magazzino.has(k) ? magazzino.get(k) : null),
      setItem: (k, v) => magazzino.set(k, String(v)),
    },
    document: { createElement: pezzo, body: pezzo() },
  };
  if (!senzaStili)
    scope.getComputedStyle = () => {
      conto.prove += 1;
      return { getPropertyValue: () => (capisce ? " 1" : "") };
    };
  return { scope, magazzino, conto };
}

test("la prova si fa una volta per browser, e la risposta si tiene scritta", () => {
  const si = unBrowser({ capisce: true });
  assert.equal(capisceLeDomandeDiStile(si.scope), true);
  assert.equal(capisceLeDomandeDiStile(si.scope), true);
  assert.equal(si.conto.prove, 1, "la seconda volta si legge, non si riprova");
  assert.deepEqual(JSON.parse(si.magazzino.get("dm_rq_domande_di_stile")), {
    browser: "Prova/1",
    si: true,
  });

  const no = unBrowser({ capisce: false });
  assert.equal(capisceLeDomandeDiStile(no.scope), false);
  assert.equal(capisceLeDomandeDiStile(no.scope), false);
  assert.equal(no.conto.prove, 1);
});

test("un browser aggiornato si riprova: la risposta di prima era di un altro", () => {
  const aggiornato = unBrowser({
    capisce: true,
    userAgent: "Prova/2",
    scritto: JSON.stringify({ browser: "Prova/1", si: false }),
  });
  assert.equal(capisceLeDomandeDiStile(aggiornato.scope), true);
  assert.equal(aggiornato.conto.prove, 1);
});

test("senza un browser vero (le prove, un documento a meta') vale la regola di prima", () => {
  assert.equal(capisceLeDomandeDiStile({}), false);
  assert.equal(capisceLeDomandeDiStile(unBrowser({ senzaStili: true }).scope), false);
  /* Una risposta scritta male non fa cadere niente: si riprova. */
  const rotto = unBrowser({ capisce: true, scritto: "{non e' json" });
  assert.equal(capisceLeDomandeDiStile(rotto.scope), true);
});

/* Il guardiano: nel pannello a muro nessun foglio guarda «un antenato con un
 * pezzo di classe, o di stile, e poi chiunque». Sono gli attributi che
 * cambiano di continuo — le classi a ogni ridisegno, lo stile a ogni misura —
 * e una regola cosi' fa ricalcolare a ogni cambio tutto il sottoalbero.
 * L'unica che resta e' il ripiego del foglio dei riquadri, e sta dietro la
 * prova qui sopra. */
test("i fogli del pannello a muro non hanno regole che ricalcolano tutto a ogni classe", () => {
  const cartella = new URL("../src/sections/", import.meta.url);
  const delMuro = readdirSync(cartella).filter(
    (nome) =>
      nome.endsWith(".js") &&
      (/al-muro|a-muro|muro-/.test(nome) || nome === "la-scena-delle-luci.js"),
  );
  assert.ok(delMuro.length >= 8, `i moduli del pannello: ${delMuro.length}`);
  const trovate = [];
  for (const nome of delMuro) {
    const righe = readFileSync(new URL(nome, cartella), "utf8").split("\n");
    righe.forEach((riga, i) => {
      if (ANTENATO_PER_PEZZO.test(riga)) trovate.push(`${nome}:${i + 1}`);
    });
  }
  assert.deepEqual(trovate, []);
});
