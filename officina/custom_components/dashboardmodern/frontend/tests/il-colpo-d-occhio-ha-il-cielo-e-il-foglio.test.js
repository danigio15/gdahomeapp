/* «Proponimi un miglioramento grafico totale e che ovviamente sia adattato a
 * smartphone anche.»
 *
 * La proposta: la card del meteo prende il colore del cielo, lo stato dei
 * riquadri diventa una pastiglia del loro colore, sul telefono l'energia dice
 * i suoi numeri senza aprire niente e le finestre salgono dal basso come un
 * foglio. Qui il conto del cielo, che è puro, e i patti della pagina letti nel
 * sorgente. Nel browser li prova
 * `e2e/il-colpo-d-occhio-ha-i-flussi-della-plancia.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { cieloDelMeteo, grigliaDeiRiquadri } from "../src/core/colpo-d-occhio.js";

const leggi = (percorso) => readFileSync(new URL(`../src/${percorso}`, import.meta.url), "utf8");
const SEZIONE = leggi("sections/colpo-d-occhio-section.js");

const CIELI = ["sole", "notte", "nuvole-sole", "nuvole", "nebbia", "pioggia", "temporale", "neve"];

test("ogni condizione di Home Assistant ha il suo cielo", () => {
  const attesi = {
    sunny: "sole",
    "clear-night": "notte",
    partlycloudy: "nuvole-sole",
    cloudy: "nuvole",
    windy: "nuvole-sole",
    "windy-variant": "nuvole",
    fog: "nebbia",
    rainy: "pioggia",
    pouring: "pioggia",
    hail: "pioggia",
    lightning: "temporale",
    "lightning-rainy": "temporale",
    snowy: "neve",
    "snowy-rainy": "neve",
    exceptional: "nuvole",
  };
  for (const [condizione, cielo] of Object.entries(attesi)) {
    assert.equal(cieloDelMeteo(condizione), cielo, condizione);
    assert.ok(CIELI.includes(cielo));
  }
});

test("quello che non si conosce è un cielo sereno, non una card senza colore", () => {
  for (const strano of ["", null, undefined, "unavailable", "unknown", "qualcosa-di-nuovo"]) {
    assert.equal(cieloDelMeteo(strano), "sole");
  }
  assert.equal(cieloDelMeteo("  SUNNY "), "sole");
});

test("dopo il tramonto il sereno e il poco nuvoloso sono notte; pioggia e neve restano", () => {
  assert.equal(cieloDelMeteo("sunny", "below_horizon"), "notte");
  assert.equal(cieloDelMeteo("partlycloudy", "below_horizon"), "notte");
  assert.equal(cieloDelMeteo("windy", "below_horizon"), "notte");
  assert.equal(cieloDelMeteo("rainy", "below_horizon"), "pioggia");
  assert.equal(cieloDelMeteo("snowy", "below_horizon"), "neve");
  assert.equal(cieloDelMeteo("cloudy", "below_horizon"), "nuvole");
  assert.equal(cieloDelMeteo("sunny", "above_horizon"), "sole");
  /* senza il sole di Home Assistant si crede alla condizione */
  assert.equal(cieloDelMeteo("sunny", undefined), "sole");
  assert.equal(cieloDelMeteo("sunny", "unavailable"), "sole");
});

test("la card del meteo porta il cielo, e ogni cielo ha i suoi colori", () => {
  assert.match(
    SEZIONE,
    /data-cielo="\$\{cieloDelMeteo\(m\.stato\.state, states\["sun\.sun"\]\?\.state\)\}"/,
  );
  for (const cielo of CIELI.filter((c) => c !== "sole")) {
    assert.match(
      SEZIONE,
      new RegExp(`\\.oc-meteo\\[data-cielo="${cielo}"\\]\\{--c1:#[0-9a-f]{6};--c2:#[0-9a-f]{6}`),
      cielo,
    );
  }
});

test("i numeri dell'energia stanno nel riquadro, e si vedono dove c'è posto", () => {
  assert.match(SEZIONE, /function viviDellEnergia\(occhio, states\) \{/);
  assert.match(SEZIONE, /data-vivi="\$\{Boolean\(suoi\)\}"/);
  /* di serie nascosti: su un pannello basso il riquadro resta un tasto */
  assert.match(SEZIONE, /\$\{P\} \.oc-riquadro-vivi\{display:none\}/);
  /* sul telefono il riquadro prende tutta la riga */
  const telefono = SEZIONE.slice(
    SEZIONE.lastIndexOf("@media(max-width:600px) and (min-height:560px)"),
  );
  assert.match(telefono, /\.oc-riquadro\[data-vivi="true"\] \.oc-riquadro-vivi\{display:grid/);
  /* su un tablet in piedi e nel cruscotto, solo con l'altezza che serve */
  assert.match(SEZIONE, /@media\(min-width:600px\) and \(min-height:900px\)\{/);
  assert.match(
    SEZIONE,
    /@media\(min-width:900px\) and \(min-height:680px\) and \(min-aspect-ratio:5\/4\)\{/,
  );
  /* un numero che non ci sta finisce coi puntini, non sopra al vicino */
  assert.match(SEZIONE, /\.oc-riquadro-vivi b\{min-width:0;overflow:hidden;text-overflow:ellipsis/);
});

/* «A colpo d'occhio non ha navbar, in quanto ha solo quella sezione.» */

test("la pagina è tutto lo schermo: la barra in basso e il tasto della voce non ci sono", () => {
  const regola = SEZIONE.slice(SEZIONE.indexOf("html.dm-occhio-acceso nav.tabs.bottom-nav-bar"));
  assert.ok(regola.length > 0 && regola.length < SEZIONE.length);
  const fino = regola.slice(0, regola.indexOf("}") + 1);
  for (const cosa of ["nav.tabs.bottom-nav-bar", ".bottom-nav-handle", "#dm-assist-tasto"]) {
    assert.ok(fino.includes(`html.dm-occhio-acceso ${cosa}`), cosa);
  }
  assert.match(fino, /\{display:none!important\}$/);
  /* niente spazio tenuto in fondo per una barra che non c'è: solo quello
   * dell'orologio del telefono in cima e dei tasti di sistema in fondo */
  const cruscotto = SEZIONE.slice(SEZIONE.indexOf("── il cruscotto"));
  assert.match(
    cruscotto,
    /\.oc-pagina\{display:flex;flex-direction:column;min-height:100%;padding:calc\(16px \+ var\(--oc-cima\)\) 16px calc\(20px \+ var\(--oc-fondo\)\)\}/,
  );
  assert.match(
    SEZIONE,
    /--oc-cima:max\(var\(--dm-cima-libera,0px\),env\(safe-area-inset-top,0px\)\)/,
  );
});

test("la griglia dei riquadri: impilati, in due colonne, di fianco al meteo", () => {
  /* nessuno: una riga vuota, mai zero righe (la griglia divide per le righe) */
  assert.deepEqual(grigliaDeiRiquadri(0), {
    colonne: 4,
    righe: 1,
    righeInDue: 1,
    accanto: 1,
    primoLargo: false,
    codaSola: false,
  });
  const attesi = {
    1: { colonne: 4, righe: 1, righeInDue: 1, accanto: 1, primoLargo: false, codaSola: true },
    2: { colonne: 4, righe: 1, righeInDue: 1, accanto: 1, primoLargo: false, codaSola: false },
    3: { colonne: 3, righe: 1, righeInDue: 2, accanto: 2, primoLargo: true, codaSola: true },
    4: { colonne: 4, righe: 1, righeInDue: 2, accanto: 2, primoLargo: false, codaSola: false },
    5: { colonne: 3, righe: 2, righeInDue: 3, accanto: 3, primoLargo: true, codaSola: true },
    6: { colonne: 3, righe: 2, righeInDue: 3, accanto: 3, primoLargo: false, codaSola: false },
    7: { colonne: 4, righe: 2, righeInDue: 4, accanto: 4, primoLargo: true, codaSola: true },
    8: { colonne: 4, righe: 2, righeInDue: 4, accanto: 4, primoLargo: false, codaSola: false },
    9: { colonne: 3, righe: 3, righeInDue: 5, accanto: 3, primoLargo: false, codaSola: true },
    12: { colonne: 4, righe: 3, righeInDue: 6, accanto: 4, primoLargo: false, codaSola: false },
  };
  for (const [quanti, griglia] of Object.entries(attesi)) {
    assert.deepEqual(grigliaDeiRiquadri(Number(quanti)), griglia, `${quanti} riquadri`);
  }
  /* di fianco al meteo, col primo largo due, non resta mai un buco in fondo */
  for (let n = 1; n <= 12; n += 1) {
    const g = grigliaDeiRiquadri(n);
    const caselle = n + (g.primoLargo ? 1 : 0);
    if (g.primoLargo) assert.equal(caselle % g.accanto, 0, `${n} riquadri`);
  }
});

test("sul telefono l'ultimo riquadro non resta solo con un buco di fianco", () => {
  /* l'energia coi suoi numeri ha già una riga sua: non entra nel conto */
  assert.equal(grigliaDeiRiquadri(4).codaSola, false);
  assert.equal(grigliaDeiRiquadri(4, { vivo: true }).codaSola, true);
  assert.equal(grigliaDeiRiquadri(5, { vivo: true }).codaSola, false);
  assert.equal(grigliaDeiRiquadri(1, { vivo: true }).codaSola, false);
  assert.equal(grigliaDeiRiquadri(0, { vivo: true }).codaSola, false);
  assert.match(SEZIONE, /data-coda="\$\{i === coda\}"/);
  const telefono = SEZIONE.slice(
    SEZIONE.lastIndexOf("@media(max-width:600px) and (min-height:560px)"),
  );
  assert.match(
    telefono,
    /\.oc-riquadro:is\(\[data-vivi="true"\],\[data-coda="true"\]\)\{--ic:56px;grid-column:1\/-1/,
  );
});

test("quello che non è un numero non rompe la griglia", () => {
  for (const strano of [null, undefined, "", "tre", -2, Number.NaN]) {
    assert.equal(grigliaDeiRiquadri(strano).righe, 1);
    assert.equal(grigliaDeiRiquadri(strano).righeInDue, 1);
  }
  assert.equal(grigliaDeiRiquadri("6").colonne, 3);
  assert.equal(grigliaDeiRiquadri(6.9).righe, 2);
});

test("i riquadri portano la loro griglia, e il cruscotto è per gli schermi sdraiati", () => {
  assert.match(SEZIONE, /const griglia = grigliaDeiRiquadri\(/);
  assert.match(SEZIONE, /--oc-r2:\$\{griglia\.righeInDue\}/);
  assert.match(SEZIONE, /data-accanto="\$\{griglia\.accanto\}"/);
  assert.match(SEZIONE, /--oc-ca:\$\{griglia\.accanto\}/);
  assert.match(SEZIONE, /data-largo="\$\{griglia\.primoLargo && i === 0\}"/);
  const cruscotto = SEZIONE.slice(
    SEZIONE.indexOf("@media(min-width:900px) and (min-height:480px) and (min-aspect-ratio:5/4){"),
  );
  assert.match(
    cruscotto,
    /\.oc-pagina\{display:grid;grid-template-columns:minmax\(min\(300px,100%\),34%\)/,
  );
  assert.match(cruscotto, /grid-template-columns:repeat\(var\(--oc-ca,2\),minmax\(0,1fr\)\)/);
  /* senza meteo i riquadri prendono tutta la larghezza */
  assert.match(SEZIONE, /pagina\.dataset\.meteo = String\(Boolean\(meteo\)\);/);
  assert.match(
    cruscotto,
    /\.oc-pagina\[data-meteo="false"\]\{grid-template-columns:minmax\(0,1fr\)\}/,
  );
});

test("l'ora grande sta nella card del meteo, e cammina col suo orologio", () => {
  assert.match(SEZIONE, /<b data-oc-minuti>\$\{/);
  assert.match(SEZIONE, /querySelectorAll\("\[data-oc-minuti\]"\)/);
  /* dove c'è l'ora grande, la pastiglia dell'ora in testata si toglie */
  assert.match(
    SEZIONE,
    /@media\(min-width:760px\)\{\s*\$\{P\} \.oc-pagina\[data-meteo="true"\] \.oc-ora\{display:none\}/,
  );
  /* un riquadro acceso si tinge del suo colore e porta il punto luminoso */
  assert.match(SEZIONE, /\.oc-riquadro\[data-acceso="true"\]::after\{opacity:1\}/);
});

test("sul telefono le finestre stanno al centro, fra le fasce del telefono", () => {
  /* «Aggiusta tutti i popup di colpo d'occhio: non sono al centro ma in
   * basso.» Prima salivano dal basso come un foglio; adesso stanno al centro
   * come sul tablet, coi margini dell'orologio in alto e dei tasti di
   * Android in basso. */
  const inizio = SEZIONE.indexOf("@media(max-width:600px) and (min-height:560px)");
  assert.ok(inizio > 0);
  const telefono = SEZIONE.slice(
    inizio,
    SEZIONE.indexOf("@media(prefers-reduced-motion:reduce)", inizio),
  );
  assert.match(telefono, /\.oc-velo\{padding:var\(--oc-velo-su\) 12px var\(--oc-velo-giu\)\}/);
  assert.doesNotMatch(telefono, /align-items:flex-end/);
  assert.doesNotMatch(SEZIONE, /oc-foglio/);
  assert.match(telefono, /border-radius:24px/);
  assert.match(
    SEZIONE,
    /\.oc-velo\{position:fixed;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;/,
  );
  assert.match(
    SEZIONE,
    /--oc-velo-su:max\(20px,calc\(var\(--oc-cima\) \+ 10px\)\);--oc-velo-giu:max\(20px,calc\(var\(--oc-fondo\) \+ 10px\)\)/,
  );
  assert.match(
    SEZIONE,
    /--oc-fondo:max\(var\(--dm-fondo-di-sistema,0px\),env\(safe-area-inset-bottom,0px\)\)/,
  );
  /* chi ha chiesto meno movimento non vede salire niente */
  assert.match(
    SEZIONE,
    /@media\(prefers-reduced-motion:reduce\)\{\s*\$\{P\} \.oc-finestra\{animation:none\}/,
  );
});

test("il flusso è quello della plancia principale: i cerchi, gli anelli, le scie", () => {
  /* «Graficamente non è uguale alla plancia principale, deve essere uguale.»
   * Le misure sono quelle del flusso dell'Energia. */
  assert.match(
    SEZIONE,
    /\$\{P\} \.oc-n\{[^}]*width:140px;height:140px;[^}]*border:1px solid var\(--oc-bordo\)/,
  );
  assert.match(
    SEZIONE,
    /\.oc-n\[data-nodo="casa"\]\{left:50%;top:279px;width:145px;height:145px\}/,
  );
  assert.match(
    SEZIONE,
    /\.oc-n::before\{[^}]*inset:-7px;[^}]*conic-gradient\(var\(--n\) calc\(var\(--arco\) \* 1%\),color-mix\(in srgb,var\(--n\) 16%,transparent\) 0\)/,
  );
  assert.match(
    SEZIONE,
    /\.oc-n\[data-attivo="true"\]\{transform:translate\(-50%,-50%\) scale\(1\.07\)/,
  );
  assert.match(
    SEZIONE,
    /\.oc-binario\{fill:none;stroke:var\(--c\);stroke-opacity:\.2;stroke-width:3px/,
  );
  assert.match(SEZIONE, /\.oc-linea\{[^}]*stroke-width:4\.5px;[^}]*stroke-dasharray:14 86;/);
  assert.match(SEZIONE, /animation:oc-scorre 1\.6s linear infinite/);
  assert.match(SEZIONE, /class="oc-linea" pathLength="100"/);
  /* le linee si vedono solo dove passa energia */
  assert.match(
    SEZIONE,
    /\.oc-binario\[data-acceso="false"\],\$\{P\} \.oc-linea\[data-acceso="false"\]\{display:none\}/,
  );
  /* i colori delle linee della plancia */
  assert.match(SEZIONE, /"sole-casa": \["#ff9f0a"/);
  assert.match(SEZIONE, /"rete-casa": \["#2563eb"/);
  assert.match(SEZIONE, /"batteria-casa": \["#14b8a6"/);
  /* nei periodi i due versi: rosso quello che costa, verde quello che rende */
  assert.match(SEZIONE, /\.oc-n-doppio b\[data-verso="costa"\]\{color:#e11d48\}/);
  assert.match(SEZIONE, /\.oc-n-doppio b\[data-verso="rende"\]\{color:#10b981\}/);
  /* il nuovo aspetto non toglie il maiuscolo ai nomi dei cerchi */
  assert.match(SEZIONE, /\.oc-n-nome\{[^}]*text-transform:uppercase!important/);
});

test("un numero lungo nel cerchio si scrive più piccolo, e oltre i mille senza decimo", () => {
  assert.match(SEZIONE, /function valoreMarkup\(scritta\) \{/);
  assert.match(SEZIONE, /\.length >= 5;/);
  /* nei periodi: il numero della plancia e' 16 (11 sul telefono), quello lungo
   * mezzo punto o un punto di meno */
  assert.match(
    SEZIONE,
    /\.oc-palco:not\(\[data-periodo="adesso"\]\) \.oc-n-val\[data-lungo="true"\]\{font-size:15px\}/,
  );
  assert.match(
    SEZIONE,
    /\.oc-palco:not\(\[data-periodo="adesso"\]\) \.oc-n-val\[data-lungo="true"\]\{font-size:10\.5px\}/,
  );
  assert.match(SEZIONE, /numero\(v, Math\.abs\(v\) >= 1000 \? 0 : 1\)\} kWh/);
});
