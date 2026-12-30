/* Dal microscopio sul pannello a muro (NSPanel, quattro core lenti): le
 * funzioni piu' care della plancia erano lavoro che nessuno guardava. Queste
 * prove tengono ferme le tre correzioni. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { sensoriDellaBolletta } from "../src/core/le-bollette.js";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const salute = await read("../src/sections/salute-section.js");
const muro = await read("../src/sections/plancia-a-muro-section.js");

test("la Salute a pagina non vista si rifa' al piu' ogni dieci secondi, aperta subito", () => {
  assert.match(salute, /export const SALUTE_NON_VISTA_MS = 10_000;/);
  assert.match(
    salute,
    /if \(!vista && state\.ultimoGiro && adesso - state\.ultimoGiro < SALUTE_NON_VISTA_MS\)/,
  );
  /* Aperta, il giro rimandato si annulla e si dipinge come prima. */
  assert.match(salute, /root\.clearTimeout\?\.\(state\.dopo\)/);
});

test("il riposo del muro si rimisura solo se qualcosa e' cambiato, o lo schermo", () => {
  /* Cambiato, o tornato in vista da messo via (le pagine tenute pronte). */
  assert.match(muro, /const cambiato =\s+rattoppaSeCambia\([^;]*\|\| Boolean\(scelto\?\.tornato\);/);
  assert.match(muro, /if \(cambiato \|\| state\.riposoMisurato !== schermo\)/);
});

test("i sensori delle bollette: lo stesso risultato, il primo in ordine fra quelli giusti", () => {
  const states = {
    "sensor.z_ultima_bolletta": { state: "1", attributes: {} },
    "sensor.a_ultima_bolletta": { state: "2", attributes: {} },
    "sensor.importo_da_pagare": { state: "3", attributes: {} },
    "light.ultima_bolletta": { state: "on", attributes: {} },
  };
  const trovati = sensoriDellaBolletta(states, {}, 1000);
  assert.equal(trovati.ultima, "sensor.a_ultima_bolletta");
  /* Sullo stesso registro, poco dopo, si ricorda; un sensore tolto rifa'. */
  assert.deepEqual(sensoriDellaBolletta(states, {}, 2000), trovati);
  delete states["sensor.a_ultima_bolletta"];
  assert.equal(sensoriDellaBolletta(states, {}, 2500).ultima, "sensor.z_ultima_bolletta");
});

test("dentro GdAHome Muro la Salute e Strava non ci sono, e non si cercano", async () => {
  const { vistaSalute } = await import("../src/sections/salute-section.js");
  const { vistaStrava } = await import("../src/sections/strava-pezzi.js");
  const states = {
    "sensor.passi_di_oggi": {
      state: "4200",
      attributes: { unit_of_measurement: "steps", friendly_name: "Passi" },
    },
  };
  globalThis.__GDAHOME_MURO__ = true;
  try {
    assert.equal(vistaSalute(states), null);
    assert.equal(vistaStrava(states), null);
  } finally {
    delete globalThis.__GDAHOME_MURO__;
  }
});

test("la finestra delle feste si ricorda nello stesso minuto, e cambia a mezzanotte", async () => {
  const { finestraDelleFeste } = await import("../src/core/feste.js");
  const prima = finestraDelleFeste(new Date(2026, 11, 7, 23, 59, 10));
  assert.equal(prima, null);
  assert.equal(finestraDelleFeste(new Date(2026, 11, 7, 23, 59, 50)), null);
  const dopo = finestraDelleFeste(new Date(2026, 11, 8, 0, 0, 5));
  assert.ok(dopo, "l'8 dicembre e' festa");
  assert.equal(finestraDelleFeste(new Date(2026, 11, 8, 0, 0, 40)), dopo);
  assert.equal(finestraDelleFeste(new Date(2027, 0, 7, 0, 0, 1)), null);
});

test("sul pannello a muro il tasto di Assist non c'e'", async () => {
  const assist = await read("../src/sections/assist-section.js");
  const acceso = assist.slice(assist.indexOf("function acceso()"));
  assert.match(acceso.slice(0, 400), /if \(sulPannelloAMuro\(\)\) return false;/);
});

/* «C'e' ancora un piccolo delay su accensione luci»: la card della luce
 * cambia colore al tocco, senza aspettare il disegno di tutto il muro. */
test("al tocco la card della luce cambia subito, e il disegno arriva dopo", async () => {
  const { cambiaLaCartaSubito } = await import("../src/sections/plancia-a-muro-section.js");
  const classi = new Set(["mu-carta", "mu-card", "mu-luce"]);
  const attributi = {};
  const carta = {
    classList: {
      contains: (c) => classi.has(c),
      toggle: (c, si) => (si ? classi.add(c) : classi.delete(c)),
    },
    setAttribute: (k, v) => {
      attributi[k] = v;
    },
  };
  assert.equal(cambiaLaCartaSubito(carta, true), true);
  assert.ok(classi.has("mu-luce-on"));
  assert.equal(attributi["aria-pressed"], "true");
  assert.equal(cambiaLaCartaSubito(carta, false), true);
  assert.ok(!classi.has("mu-luce-on"));

  /* La parola cambia insieme al colore («Animazione tasto luce non
   * corretta»: restava «Spenta» sulla tessera gia' gialla), e una luce
   * dimmerabile dice fin dove si riaccende. */
  const parola = { textContent: "Spenta" };
  const dimmer = {
    classList: {
      contains: (c) => classi.has(c) || c === "mu-dimmer",
      toggle: (c, si) => (si ? classi.add(c) : classi.delete(c)),
    },
    setAttribute() {},
    style: { getPropertyValue: (k) => (k === "--p" ? "40" : "") },
    querySelector: (q) => (q === "[data-mu-luce-st]" ? parola : null),
  };
  cambiaLaCartaSubito(dimmer, true);
  assert.equal(parola.textContent, "Accesa · 40%");
  cambiaLaCartaSubito(dimmer, false);
  assert.equal(parola.textContent, "Spenta");
  /* Una card che non e' di una luce non si tocca: la fa il disegno. */
  const altra = { classList: { contains: () => false, toggle: () => assert.fail() } };
  assert.equal(cambiaLaCartaSubito(altra, true), false);
  const muro = await read("../src/sections/plancia-a-muro-section.js");
  assert.match(muro, /alterna\(entita, "light", "toggle", undefined, bersaglio\)/);
  /* Da spenta la tessera tiene il suo riempimento (lo nasconde la classe):
   * col numero a zero il tocco la colorava al minimo, una striscia in fondo. */
  assert.match(muro, /const riempi = dimmer \? \(on \? pct : ultimaLuminosita\.get\(id\) \|\| 100\) : 100;/);
  assert.match(muro, /\.mu-luce-a:not\(\.mu-luce-on\) \.mu-luce-riempi\{transform:scaleY\(0\)\}/);
  assert.match(muro, /fotogramma\(\(\) => fotogramma\(\(\) => disegna\(\)\)\)/);
});

/* «La barra laterale bianca c'e' ancora»: la cattura dello schermo del
 * Salone ha trovato una colonna di un pixel a 244 (lo sfondo chiaro della
 * pagina, #f0f4f8) sotto il riposo nero. A riposo il fondo della pagina e'
 * scuro anche lui. */
test("a riposo il fondo della pagina e' scuro, anche col tema chiaro", async () => {
  const muro = await read("../src/sections/plancia-a-muro-section.js");
  assert.match(muro, /classeSeCambia\(doc\.documentElement, "dm-muro-riposo", Boolean\(state\.riposo\)\)/);
  assert.match(
    muro,
    /html\.dm-muro-acceso\.dm-muro-riposo,html\.dm-muro-acceso\.dm-muro-riposo body\{background:#05080f!important\}/,
  );
  /* Dopo la regola del tema chiaro: a parita' di peso vince l'ultima. */
  assert.ok(muro.indexOf("dm-muro-riposo body{background") > muro.indexOf("dm-muro-chiaro body{background"));
  assert.match(muro, /classList\?\.remove\("dm-muro-acceso", "dm-muro-chiaro", "dm-muro-riposo"\)/);
});

/* «I testi non entrano tutti nella card»: sull'86 «Lampadario C…»,
 * «Corridoio Bag…». Il nome della luce va su due righe, poi i puntini. */
test("il nome della luce sta su due righe prima dei puntini", async () => {
  const muro = await read("../src/sections/plancia-a-muro-section.js");
  const regola = muro.match(/\.mu-luce-a \.mu-fam-nome\.mu-osw\{[^}]*\}/)?.[0] || "";
  assert.match(regola, /-webkit-line-clamp:2/);
  assert.match(regola, /white-space:normal/);
  assert.doesNotMatch(regola, /white-space:nowrap/);
});

/* ── Dalla misura del disegno ──────────────────────────────────────────────
 *
 * Con lo stesso motore della WebView del pannello (Chrome 129) si e' contato
 * non lo script ma il disegno: quanti quadri si dipingono, quanti strati si
 * compongono, quanto costa rasterizzarli. Queste prove tengono ferme le
 * correzioni che la misura ha chiesto. */
const regola = (foglio, selettore) =>
  foglio
    .split("\n")
    .filter((riga) => riga.includes(selettore))
    .join("\n");

test("sul pannello leggero i trattini del flusso corrono a scatti e l'SVG non ha uno strato suo", () => {
  /* Il giro di `stroke-dashoffset` a sessanta quadri al secondo erano cento
   * quadri dipinti dal filo principale a ogni ingresso nella pagina Energia;
   * fermi pero' non dicevano il verso. A scatti: pochi quadri, e si muovono. */
  assert.match(muro, /\[data-leggero="1"\] \.mu-fl-scia\{animation-timing-function:steps\(6,end\)\}/);
  assert.doesNotMatch(muro, /\[data-leggero="1"\] \.mu-fl-scia\{animation:none\}/);
  assert.match(muro, /\[data-leggero="1"\] \.mu-fl-svg\{will-change:auto\}/);
  /* Dopo la regola che li fa correre: a parita' di peso vince l'ultima. */
  assert.ok(
    muro.indexOf('[data-leggero="1"] .mu-fl-scia{animation-timing-function') >
      muro.indexOf(".mu-fl-scia{fill:none"),
  );
  /* Dove non e' leggero corrono come prima. */
  assert.match(muro, /\.mu-fl-scia\{[^}]*animation:mu-fl-corre 1\.6s linear infinite\}/);
});

test("il riempimento della luce ha uno strato suo solo sotto il dito che trascina", () => {
  /* Sempre acceso, `will-change` faceva di ogni luce tre strati. */
  const riempimento = regola(muro, ".mu-luce-a .mu-luce-riempi{position:absolute");
  assert.ok(riempimento, "la regola del riempimento c'e'");
  assert.doesNotMatch(riempimento, /will-change/);
  assert.match(muro, /\.mu-luce-a\.mu-trascina \.mu-luce-riempi\{will-change:transform\}/);
  assert.match(muro, /g\.carta\.classList\.add\("mu-trascina"\)/);
  assert.match(muro, /g\.carta\.classList\.remove\("mu-trascina"\)/);
});

test("sul pannello leggero il blocco del riposo vivo c'e' subito, senza dissolvenza", async () => {
  const { stileDelRiposoVivo } = await import("../src/sections/il-riposo-vivo-al-muro.js");
  const foglio = stileDelRiposoVivo("#x");
  assert.match(
    foglio,
    /#x\[data-leggero="1"\] \.mu-vivo-blocco,#x\[data-leggero="1"\] \.mu-cornice-blocco\{animation:none\}/,
  );
});

test("il fondo della foto intera si dipinge una volta, su una tela piccola gia' sfocata", async () => {
  const { fondoDipinto, stileDelRiposoVivo } =
    await import("../src/sections/il-riposo-vivo-al-muro.js");
  const disegni = [];
  const tela = {
    width: 0,
    height: 0,
    className: "",
    getContext: () => ({
      filter: "none",
      drawImage(...argomenti) {
        disegni.push({ filtro: this.filter, argomenti });
      },
    }),
  };
  const documento = { createElement: (nome) => (nome === "canvas" ? tela : null) };
  /* Una foto in piedi su uno schermo sdraiato da 890×500. */
  const foto = { naturalWidth: 1280, naturalHeight: 1920 };
  assert.equal(fondoDipinto(foto, 890, 500, documento), tela);
  assert.equal(tela.className, "mu-foto-fondo");
  /* Un ottavo dello schermo, e un ottavo della sfocatura di prima (24px). */
  assert.deepEqual([tela.width, tela.height], [111, 63]);
  assert.equal(disegni.length, 1);
  assert.equal(disegni[0].filtro, "blur(3px) brightness(.62) saturate(1.15)");
  /* Riempie la tela come `object-fit:cover`: larga quanto lei, al centro. */
  const [, x, y, w, h] = disegni[0].argomenti;
  assert.equal(x, 0);
  assert.equal(w, 111);
  assert.ok(Math.abs(h - 166.5) < 0.01);
  assert.ok(Math.abs(y - (63 - 166.5) / 2) < 0.01);
  /* Dove la tela non sa sfocare, o la foto non ha misure, resta com'era. */
  const senzaFiltro = { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) };
  assert.equal(fondoDipinto(foto, 890, 500, senzaFiltro), null);
  assert.equal(fondoDipinto({ naturalWidth: 0, naturalHeight: 0 }, 890, 500, documento), null);
  assert.equal(fondoDipinto(foto, 0, 0, documento), null);
  /* La tela non si sfoca una seconda volta nel foglio di stile. */
  assert.match(stileDelRiposoVivo("#x"), /#x \.mu-foto>canvas\.mu-foto-fondo\{[^}]*filter:none\}/);
});
