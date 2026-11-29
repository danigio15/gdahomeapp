/* La plancia parte impacchettata: una ventina di file invece di quattrocento.
 *
 * «Velocizza il caricamento delle plance, sia su Home Assistant che su gdahome
 * app.» La pagina chiedeva quattrocentotrentotto file a ogni apertura; il
 * ponte adesso la serve coi moduli del pacchetto al posto dei sorgenti
 * sciolti — ma solo se il pacchetto e' fatto da quei sorgenti. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  APERTURA_DEL_PACCO,
  chiusuraStatica,
  ilPaccoDi,
  improntaDeiSorgenti,
  laPaginaImpacchettata,
} from "../src/pacco-della-plancia.js";
import { Plancia } from "../src/plancia.js";

const PAGINA = `<!DOCTYPE html><html><head>
<link rel="modulepreload" href="./build-info.js">
<link rel="modulepreload" href="./modules-entry.js">
<link rel="modulepreload" href="../src/core/uno.js">
<link rel="modulepreload" href="../src/sections/due.js">
<script type="module" src="./modules-entry.js"></script>
<script src="config.js"></script>
</head><body></body></html>
`;

function planciaFinta({ pacco = true } = {}) {
  const cartella = mkdtempSync(join(tmpdir(), "plancia-pacco-"));
  mkdirSync(join(cartella, "legacy"), { recursive: true });
  mkdirSync(join(cartella, "src", "sections"), { recursive: true });
  writeFileSync(join(cartella, "legacy", "dashboard.html"), PAGINA);
  writeFileSync(join(cartella, "legacy", "modules-entry.js"), "export const e = 1;");
  writeFileSync(join(cartella, "src", "sections", "section-runtime.js"), "export const s = 1;");
  if (pacco) {
    mkdirSync(join(cartella, "pacco", "legacy"), { recursive: true });
    mkdirSync(join(cartella, "pacco", "src", "sections"), { recursive: true });
    writeFileSync(
      join(cartella, "pacco", "legacy", "modules-entry.js"),
      'import { c } from "../chunk-COMUNE.js";\nexport { c };',
    );
    writeFileSync(join(cartella, "pacco", "src", "sections", "section-runtime.js"), "export {};");
    /* I due ingressi del pannello a muro: il nucleo importa il pezzo comune
     * anche alla plancia intera, le sezioni del muro un pezzo loro. */
    writeFileSync(
      join(cartella, "pacco", "legacy", "modules-entry-muro.js"),
      'import { c } from "../chunk-COMUNE.js";\nexport { c };',
    );
    writeFileSync(
      join(cartella, "pacco", "src", "sections", "muro-runtime.js"),
      'import "../../chunk-MURO.js";\nconst dopo = () => import("../../chunk-DOPO.js");\nexport { dopo };',
    );
    writeFileSync(join(cartella, "pacco", "chunk-COMUNE.js"), "export const c = 1;");
    writeFileSync(
      join(cartella, "pacco", "chunk-MURO.js"),
      'import { c } from "./chunk-COMUNE.js";\nexport const m = c;',
    );
    writeFileSync(join(cartella, "pacco", "chunk-DOPO.js"), "export {};");
    writeFileSync(join(cartella, "pacco", "chunk-ABC.js"), "export {};");
    writeFileSync(
      join(cartella, "pacco", "sorgenti.json"),
      JSON.stringify({ sorgenti: improntaDeiSorgenti(cartella) }),
    );
  }
  return cartella;
}

test("il pacchetto nel deposito e' fatto dai sorgenti di adesso", () => {
  /* Se questa cade: si e' toccata la plancia senza risigillarla. Il ponte
   * servirebbe i moduli sciolti — giusto, ma lento come prima. */
  const plancia = new Plancia();
  const { pacco, perche } = ilPaccoDi(plancia.cartella);
  assert.ok(
    pacco,
    `il pacchetto della plancia ${perche}: rifallo con «node strumenti/sigilla-la-plancia.mjs»`,
  );
  assert.ok(pacco.file.includes("pacco/legacy/modules-entry.js"));
  assert.ok(pacco.file.includes("pacco/src/sections/section-runtime.js"));
});

test("la pagina vera esce impacchettata: niente moduli sciolti da precaricare", () => {
  const plancia = new Plancia();
  const pagina = plancia.leggi(`${plancia.base}/legacy/dashboard.html`).corpo.toString("utf8");
  assert.ok(pagina.includes(APERTURA_DEL_PACCO));
  assert.doesNotMatch(pagina, /rel="modulepreload" href="\.\.\/src\//);
  /* Nemmeno i moduli sciolti accanto alla pagina: sono gia' nel pacchetto. */
  assert.doesNotMatch(
    pagina,
    /rel="modulepreload" href="\.\/(nucleo-dei-moduli|ritocchi-del-telefono)\.js"/,
  );
  const precarichi = pagina.match(/rel="modulepreload"/g) || [];
  /* Una ventina: con gli ingressi del pannello a muro accanto a quelli della
   * plancia intera, esbuild divide i pezzi comuni in qualche file in piu' —
   * gli stessi byte, e l'app li prende comunque in un giro solo. */
  assert.ok(precarichi.length < 25, `${precarichi.length} precarichi: dovrebbero essere pochi`);
  /* Quello che non e' un modulo resta dov'era. */
  assert.match(pagina, /bridge-prelude\.js/);
  assert.match(pagina, /dashboard-runtime-it\.js/);
  /* E i moduli del pacchetto si servono, sotto la stessa impronta. */
  const ingresso = plancia.leggi(`${plancia.base}/pacco/legacy/modules-entry.js`);
  assert.equal(ingresso.stato, 200);
  assert.match(ingresso.tipo, /^text\/javascript/);
  const inglese = plancia.leggi(`${plancia.base}/legacy/dashboard-en.html`).corpo.toString("utf8");
  assert.ok(inglese.includes(APERTURA_DEL_PACCO));
});

test("la pagina riscritta: i precarichi del pacchetto, gli indirizzi fissati, il ripiego", () => {
  const fatta = laPaginaImpacchettata(PAGINA, [
    "pacco/chunk-ABC.js",
    "pacco/legacy/modules-entry.js",
    "pacco/src/sections/section-runtime.js",
  ]);
  assert.doesNotMatch(fatta, /\.\.\/src\/core\/uno\.js/);
  assert.doesNotMatch(fatta, /href="\.\/modules-entry\.js"/);
  /* Il primo precaricato e' l'ingresso, poi gli altri. */
  const precarichi = [...fatta.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(precarichi, [
    "./build-info.js",
    "../pacco/legacy/modules-entry.js",
    "../pacco/chunk-ABC.js",
    "../pacco/src/sections/section-runtime.js",
  ]);
  assert.match(
    fatta,
    /__DASHBOARDMODERN_PACCO_SEZIONI__ = new URL\("\.\.\/pacco\/src\/sections\/section-runtime\.js", document\.baseURI\)/,
  );
  assert.match(
    fatta,
    /__DASHBOARDMODERN_CATALOGHI__ = new URL\("\.\.\/src\/i18n\/", document\.baseURI\)/,
  );
  assert.match(
    fatta,
    /<script type="module" src="\.\.\/pacco\/legacy\/modules-entry\.js" onerror="/,
  );
  /* Il ripiego torna all'ingresso di sempre. */
  assert.match(fatta, /s\.src='\.\/modules-entry\.js'/);
  /* Due volte non si riscrive. */
  assert.equal(laPaginaImpacchettata(fatta, ["pacco/chunk-ABC.js"]), fatta);
  /* Una pagina d'altra forma resta com'era: meglio sciolta che a meta'. */
  const strana = "<html><script src='x.js'></script></html>";
  assert.equal(laPaginaImpacchettata(strana, []), strana);
});

test("un pacchetto rimasto indietro non si usa: la pagina esce coi moduli sciolti", () => {
  const cartella = planciaFinta();
  try {
    assert.ok(new Plancia({ cartella }).pacco.pacco, "appena fatto, regge");
    /* Si corregge un sorgente, e non si rifa' il pacchetto. */
    writeFileSync(join(cartella, "src", "sections", "section-runtime.js"), "export const s = 2;");
    const plancia = new Plancia({ cartella });
    assert.equal(plancia.pacco.pacco, null);
    assert.match(plancia.paccoInDueParole, /sorgenti diversi/);
    const pagina = plancia.leggi(`${plancia.base}/legacy/dashboard.html`).corpo.toString("utf8");
    assert.ok(!pagina.includes(APERTURA_DEL_PACCO));
    assert.match(pagina, /href="\.\.\/src\/core\/uno\.js"/);
  } finally {
    rmSync(cartella, { recursive: true });
  }
});

test("senza pacchetto, o lasciato da parte apposta, la plancia parte come prima", () => {
  const senza = planciaFinta({ pacco: false });
  const con = planciaFinta();
  try {
    const plancia = new Plancia({ cartella: senza });
    assert.equal(plancia.pacco.pacco, null);
    assert.equal(
      plancia.leggi(`${plancia.base}/legacy/dashboard.html`).corpo.toString("utf8"),
      readFileSync(join(senza, "legacy", "dashboard.html"), "utf8"),
    );
    process.env.PONTE_PLANCIA_SCIOLTA = "1";
    try {
      assert.equal(new Plancia({ cartella: con }).pacco.pacco, null);
    } finally {
      delete process.env.PONTE_PLANCIA_SCIOLTA;
    }
    const impacchettata = new Plancia({ cartella: con });
    /* Tre della plancia intera, cinque del pannello a muro. */
    assert.match(impacchettata.paccoInDueParole, /^impacchettata \(8 moduli\)$/);
  } finally {
    rmSync(senza, { recursive: true });
    rmSync(con, { recursive: true });
  }
});

test("il pannello a muro chiede solo i suoi moduli, e quelli che importano", () => {
  const cartella = planciaFinta();
  try {
    const { pacco } = ilPaccoDi(cartella);
    assert.ok(pacco);
    /* I due ingressi del muro, il pezzo comune e il pezzo del muro: non
     * quello della plancia intera (`chunk-ABC`), e non quello che parte solo
     * quando serve (`import()` di `chunk-DOPO`). */
    assert.deepEqual([...pacco.perIlMuro].sort(), [
      "pacco/chunk-COMUNE.js",
      "pacco/chunk-MURO.js",
      "pacco/legacy/modules-entry-muro.js",
      "pacco/src/sections/muro-runtime.js",
    ]);
    assert.deepEqual(chiusuraStatica(cartella, ["pacco/non-c-e.js"]), []);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("la pagina del muro: i suoi ingressi, i suoi moduli, e il ripiego sul muro", () => {
  const cartella = planciaFinta();
  try {
    const plancia = new Plancia({ cartella });
    assert.deepEqual(plancia.varianti(), ["dashboard.html", "muro.html"]);
    const { stato, corpo } = plancia.leggi(`${plancia.base}/legacy/muro.html`);
    assert.equal(stato, 200);
    const pagina = corpo.toString("utf8");
    const precarichi = [...pagina.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(
      (uno) => uno[1],
    );
    assert.ok(precarichi.includes("../pacco/legacy/modules-entry-muro.js"));
    assert.ok(precarichi.includes("../pacco/src/sections/muro-runtime.js"));
    assert.ok(precarichi.includes("../pacco/chunk-MURO.js"));
    assert.ok(!precarichi.includes("../pacco/chunk-ABC.js"));
    assert.ok(!precarichi.some((via) => via.includes("section-runtime")));
    /* E la pagina intera non si porta dietro i pezzi del solo pannello. */
    const dellIntera = plancia
      .leggi(`${plancia.base}/legacy/dashboard.html`)
      .corpo.toString("utf8");
    assert.doesNotMatch(dellIntera, /chunk-MURO|modules-entry-muro|muro-runtime/);
    assert.match(dellIntera, /chunk-COMUNE/);
    assert.match(pagina, /<script type="module" src="\.\.\/pacco\/legacy\/modules-entry-muro\.js"/);
    assert.match(
      pagina,
      /__DASHBOARDMODERN_PACCO_SEZIONI__ = new URL\("\.\.\/pacco\/src\/sections\/muro-runtime\.js"/,
    );
    /* Se il pacchetto non arriva, il pannello torna ai SUOI sorgenti sciolti,
     * non a tutte le sezioni del telefono. */
    assert.match(pagina, /s\.src='\.\/modules-entry-muro\.js'/);
    assert.match(
      pagina,
      /__DASHBOARDMODERN_PACCO_SEZIONI__=new URL\('\.\.\/src\/sections\/muro-runtime\.js'/,
    );
    /* La pagina intera non cambia. */
    const intera = plancia.leggi(`${plancia.base}/legacy/dashboard.html`).corpo.toString("utf8");
    assert.match(intera, /<script type="module" src="\.\.\/pacco\/legacy\/modules-entry\.js"/);
    assert.match(intera, /pacco\/src\/sections\/section-runtime\.js/);
    /* Una lingua che non c'e' non ha la sua pagina del muro. */
    assert.equal(plancia.leggi(`${plancia.base}/legacy/muro-en.html`).stato, 404);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("senza pacchetto la pagina del muro non c'e', e l'app apre quella intera", () => {
  const cartella = planciaFinta({ pacco: false });
  try {
    const plancia = new Plancia({ cartella });
    assert.deepEqual(plancia.varianti(), ["dashboard.html"]);
    assert.equal(plancia.leggi(`${plancia.base}/legacy/muro.html`).stato, 404);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("la plancia vera ha la pagina del muro, piu' leggera di quella intera", () => {
  const plancia = new Plancia();
  assert.ok(plancia.varianti().includes("muro.html"));
  const { pacco } = ilPaccoDi(plancia.cartella);
  const intera = chiusuraStatica(plancia.cartella, [
    "pacco/legacy/modules-entry.js",
    "pacco/src/sections/section-runtime.js",
  ]);
  const peso = (elenco) =>
    elenco.reduce((somma, uno) => somma + readFileSync(join(plancia.cartella, uno)).length, 0);
  /* Misurato alla 1.19.59: 2,8 MB contro 11,8. Il margine e' largo apposta:
   * la prova dice «il pannello non si porta dietro il telefono», non un
   * numero da inseguire. */
  assert.ok(
    peso(pacco.perIlMuro) * 2 < peso(intera),
    `il pannello pesa ${peso(pacco.perIlMuro)} byte, la plancia intera ${peso(intera)}`,
  );
});
