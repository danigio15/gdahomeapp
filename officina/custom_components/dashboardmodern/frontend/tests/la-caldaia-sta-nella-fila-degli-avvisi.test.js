/* «Sposta questo avviso caldaia acceso sopra con gli altri avvisi e riduci gli
 * spazi tra una sezione e l'altra», e «non entrano i nomi nelle card».
 *
 * La pillola rossa del guscio stava sola in mezzo alla Home: adesso la caldaia
 * accesa e' una pastiglia della fila sotto il meteo, con le stesse regole di
 * prima (solo accesa, solo con «Mostra nella Home» acceso), e la pillola del
 * guscio si nasconde finche' c'e' questa. */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { pastigliaDellaCaldaia } from "../src/sections/come-sta-la-casa-section.js";

const leggi = (nome) => readFileSync(new URL(`../src/${nome}`, import.meta.url), "utf8");

test("la caldaia accesa diventa una pastiglia, spenta o nascosta no", () => {
  const una = [{ nome: "Caldaia", acceso: true, da: "4 h" }];
  const p = pastigliaDellaCaldaia(una, true);
  assert.equal(p.chiave, "caldaia");
  assert.equal(p.accese, 1);
  assert.equal(p.totali, 1);
  assert.equal(p.da, "4 h");
  assert.equal(pastigliaDellaCaldaia([{ nome: "Caldaia", acceso: false }], true), null);
  assert.equal(pastigliaDellaCaldaia(una, false), null);
  assert.equal(pastigliaDellaCaldaia([], true), null);
});

test("con due caldaie si sa quale e quante", () => {
  const due = [
    { nome: "Zona giorno", acceso: false },
    { nome: "Zona notte", acceso: true, da: "20 min" },
  ];
  const p = pastigliaDellaCaldaia(due, true);
  assert.equal(p.totali, 2);
  assert.equal(p.accese, 1);
  assert.equal(p.nome, "Zona notte");
  due[0].acceso = true;
  assert.equal(pastigliaDellaCaldaia(due, true).accese, 2);
});

test("la pillola del guscio si nasconde mentre la caldaia sta nella fila", () => {
  const sorgente = leggi("sections/come-sta-la-casa-section.js");
  assert.match(sorgente, /html\.dm-caldaia-in-fila #caldaia-banner\{display:none!important\}/);
  assert.match(sorgente, /classList\?\.toggle\("dm-caldaia-in-fila"/);
  assert.match(sorgente, /apriQuickClimaCaldo/);
});

test("la Home ha un passo solo fra i blocchi, e la riga vuota delle pillole non occupa posto", () => {
  const sorgente = leggi("sections/home-blocchi-section.js");
  assert.match(sorgente, /#page-home>\.dm-casa-fascia\{margin-bottom:12px\}/);
  assert.match(sorgente, /#page-home>\.dashboard-pills-row:not\(:has\(>\.status-pill\.show\)\)/);
  assert.match(sorgente, /#page-home #dm-widgets\{margin:8px 0 4px\}/);
});

test("il nome della stanza va a capo invece di finire tagliato", () => {
  const sorgente = leggi("sections/rooms-page-section.js");
  const regola = sorgente.match(/\.dm-stanze-tessera-nome\{[^}]*\}/)?.[0] || "";
  assert.match(regola, /-webkit-line-clamp:2/);
  assert.match(regola, /white-space:normal/);
  assert.doesNotMatch(regola, /white-space:nowrap/);
});
