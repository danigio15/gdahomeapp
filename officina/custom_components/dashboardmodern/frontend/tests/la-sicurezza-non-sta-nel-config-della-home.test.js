/* «I dati della sicurezza sono presenti nel config della sezione Home in
 * maniera errata: quelli sono solo su Sicurezza.»
 *
 * Il guscio storico ripete la centrale dell'allarme fra le caselle della
 * Home, e i blocchi dell'antifurto si attaccano sotto quella casella: in Home
 * comparivano lo scattato, i tasti su misura, i testi e i modi della casa.
 * Qui si tiene ferma la regola: la casella della Home esce dal modulo, e chi
 * cerca «la casella della centrale» trova solo quella della scheda Sicurezza. */
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

import { eDiUnAltraSchedaInHome, staNelModuloDellaHome } from "../src/core/editor-slots.js";

/* Una fisarmonica finta: le sue righe, ognuna col suo campo. */
function fisarmonica(refs) {
  const tolte = [];
  const modulo = {
    querySelector: (selettore) => {
      const inizio = /data-ref\^="([^"]+)"/.exec(selettore)?.[1];
      return inizio && righe.some((r) => !r.tolta && r.ref.startsWith(inizio)) ? {} : null;
    },
  };
  const righe = refs.map((ref) => {
    const riga = {
      ref,
      tolta: false,
      closest: (selettore) => (selettore === ".ed-acc-body" ? modulo : null),
      remove: () => {
        riga.tolta = true;
        tolte.push(ref);
      },
    };
    return riga;
  });
  const campi = righe.map((riga) => ({
    dataset: { ref: riga.ref },
    closest: (selettore) => (selettore === ".ed-slot" ? riga : null),
  }));
  return { righe, campi, tolte };
}

test("le caselle della Sicurezza sono di un'altra scheda, il meteo no", () => {
  assert.equal(eDiUnAltraSchedaInHome("dm.security_centrale_allarme"), true);
  assert.equal(eDiUnAltraSchedaInHome(" dm.security_camera_principale "), true);
  assert.equal(eDiUnAltraSchedaInHome("dm.home_meteo"), false);
  assert.equal(eDiUnAltraSchedaInHome("dm.energy_produzione_solare_oggi"), false);
  assert.equal(eDiUnAltraSchedaInHome(""), false);
  assert.equal(eDiUnAltraSchedaInHome(null), false);
});

test("il modulo della Home si riconosce dal meteo", () => {
  const home = fisarmonica(["dm.home_meteo", "dm.security_centrale_allarme"]);
  const sicurezza = fisarmonica(["dm.security_centrale_allarme"]);
  assert.equal(staNelModuloDellaHome(home.righe[1]), true);
  assert.equal(staNelModuloDellaHome(sicurezza.righe[0]), false);
  assert.equal(staNelModuloDellaHome(null), false);
  assert.equal(staNelModuloDellaHome({}), false);
});

test("la centrale esce dal modulo della Home e resta in quello della Sicurezza", async () => {
  const { dropRetiredSlots } = await import(
    `../src/sections/editor-slots-section.js?casa=${Date.now()}`
  );
  const home = fisarmonica([
    "dm.home_meteo",
    "dm.home_meteo_temperatura",
    "dm.security_centrale_allarme",
  ]);
  const sicurezza = fisarmonica(["dm.security_centrale_allarme"]);
  const tutti = [...home.campi, ...sicurezza.campi];
  assert.equal(dropRetiredSlots({ querySelectorAll: () => tutti }), 1);
  assert.deepEqual(home.tolte, ["dm.security_centrale_allarme"]);
  assert.deepEqual(sicurezza.tolte, []);
});

test("i blocchi dell'antifurto cercano la casella solo fuori dalla Home", async () => {
  const sorgente = await readFile(
    new URL("../src/sections/alarm-modes-editor-section.js", import.meta.url),
    "utf8",
  );
  const funzione = sorgente.slice(
    sorgente.indexOf("export function casellaDellaCentrale"),
    sorgente.indexOf("export function ensureAlarmModesBlock"),
  );
  assert.match(funzione, /startsWith\(\s*"dm\.security_centrale",?\s*\)/);
  assert.match(funzione, /!staNelModuloDellaHome\(slot\)/);
  /* Tutti e quattro passano di lì: nessuno si cerca la casella per conto suo. */
  for (const nome of [
    "antifurto-su-misura-editor-section.js",
    "testi-della-sicurezza-section.js",
    "i-modi-della-casa-section.js",
  ]) {
    const testo = await readFile(new URL(`../src/sections/${nome}`, import.meta.url), "utf8");
    assert.match(testo, /casellaDellaCentrale\(\)/, nome);
    assert.doesNotMatch(testo, /dm\.security_centrale/, nome);
  }
});
