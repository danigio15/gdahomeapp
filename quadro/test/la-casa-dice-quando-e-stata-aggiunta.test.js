/* «Mi devi mettere anche quando è stata aggiunta una casa nella gestione
 * installatori.»
 *
 * Nella scheda di un installatore ogni sua casa diceva come sta, da quanto
 * parla e che licenza ha; non da quando è sua. Ora il quadro lo tiene
 * (`suaDal`: il giorno in cui è nata, o quello in cui gli è passata da un
 * altro) e la gestione lo scrive sotto ogni casa.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { CaseSeguite } from "../src/case.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const GESTORE = readFileSync(join(QUI, "..", "gestore", "index.html"), "utf8");

const UNA = "casa_a3f19c74e05b2d8890fa4c1e6b73d052";
const CHI = "inst_0123456789abcdef";
const ALTRO = "inst_fedcba9876543210";
const GIORNO = 24 * 60 * 60 * 1000;
/* Mezzogiorno del 3 ottobre 2026, in Italia come altrove. */
const PARTENZA = Date.UTC(2026, 9, 3, 10, 0, 0);

function banco() {
  const cartella = mkdtempSync(join(tmpdir(), "quadro-aggiunta-"));
  let ora = PARTENZA;
  const case_ = new CaseSeguite({ cartella, adesso: () => ora });
  return {
    case: case_,
    vai: (quanto) => {
      ora += quanto;
    },
    carta: () => ({ quando: new Date(ora).toISOString(), ogni: 15 }),
    chiudi: () => rmSync(cartella, { recursive: true, force: true }),
  };
}

test("una casa nata da un installatore è sua dal giorno in cui è nata", () => {
  const b = banco();
  try {
    b.case.deposita(UNA, b.carta(), CHI);
    b.vai(5 * GIORNO);
    b.case.deposita(UNA, b.carta(), CHI);
    const [riga] = b.case.elenco(CHI);
    assert.equal(riga.da, PARTENZA);
    assert.equal(riga.suaDal, PARTENZA);
  } finally {
    b.chiudi();
  }
});

test("passata a un altro, è sua dal giorno del passaggio; l'impianto resta di quando è nato", () => {
  const b = banco();
  try {
    b.case.deposita(UNA, b.carta(), CHI);
    b.vai(20 * GIORNO);
    b.case.deposita(UNA, b.carta(), ALTRO);
    b.vai(3 * GIORNO);
    b.case.deposita(UNA, b.carta(), ALTRO);
    assert.deepEqual(b.case.elenco(CHI), []);
    const [riga] = b.case.elenco(ALTRO);
    assert.equal(riga.da, PARTENZA);
    assert.equal(riga.suaDal, PARTENZA + 20 * GIORNO);
  } finally {
    b.chiudi();
  }
});

test("un archivio di ieri, senza quel giorno, dice quello in cui la casa è nata", () => {
  const b = banco();
  try {
    b.case.deposita(UNA, b.carta(), CHI);
    delete b.case.quella(UNA).suaDal;
    assert.equal(b.case.elenco(CHI)[0].suaDal, PARTENZA);
  } finally {
    b.chiudi();
  }
});

/* La funzione della pagina, presa dalla pagina: con le sue due compagne. */
function dallaPagina() {
  const pezzo = (da, a) => {
    const inizio = GESTORE.indexOf(da);
    const fine = GESTORE.indexOf(a, inizio);
    assert.ok(inizio > 0 && fine > inizio, `nella pagina non trovo «${da}»`);
    return GESTORE.slice(inizio, fine);
  };
  const ilGiorno = pezzo(
    "const ilGiorno = (quando) =>",
    "const livello = (valore, attenta, male) =>",
  );
  const aggiuntaIl = pezzo("function aggiuntaIl(casa) {", "function leSueCase(uno) {");
  return new Function("testo", `${ilGiorno}\n${aggiuntaIl}\nreturn aggiuntaIl;`)((valore) =>
    String(valore).replace(/&/g, "&amp;").replace(/</g, "&lt;"),
  );
}

test("la gestione lo scrive sotto ogni casa dell'installatore, in italiano", () => {
  const aggiuntaIl = dallaPagina();
  assert.equal(
    aggiuntaIl({ suaDal: PARTENZA, da: PARTENZA - 40 * GIORNO }),
    '<span class="quando">aggiunta il 3 ottobre 2026</span>',
  );
  /* Un quadro di ieri manda solo `da`. */
  assert.equal(
    aggiuntaIl({ da: PARTENZA }),
    '<span class="quando">aggiunta il 3 ottobre 2026</span>',
  );
  /* E senza niente non si scrive «Invalid Date». */
  assert.equal(aggiuntaIl({}), "");
  assert.equal(aggiuntaIl({ suaDal: "boh" }), "");
  assert.match(GESTORE, /\$\{\/\* già HTML \*\/ aggiuntaIl\(casa\)\}\s*<\/li>/);
  assert.match(GESTORE, /\.case-sue \.quando \{[^}]*grid-row: 3;/);
});
