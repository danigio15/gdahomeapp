/* «Voglio rivedere completamente tutta la sezione config: troppo confusionale,
 * le cose non si capiscono cosa fanno e a cosa servono.»
 *
 * Il Config nuovo raccoglie le linguette in aree e sezioni. Qui si tiene
 * ferma la tabella: nessuna linguetta si perde, nessuna sta in due sezioni,
 * lo stato di una sezione si legge giusto, le parti di Impostazioni si
 * dividono dove devono — e il Config di prima non torna: niente interruttore.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  AREE,
  VOCI,
  areaDellaFamiglia,
  areeConVoci,
  partiDeiBlocchi,
  partiDellaScheda,
  statoDellaVoce,
  voceDellaScheda,
  vociPresenti,
} from "../src/core/config-nuovo.js";
import { SCHEDE, VISTE, chiaveDellaVoce } from "../src/core/alberatura-del-config.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const leggi = (...pezzi) => readFileSync(join(QUI, "..", "src", ...pezzi), "utf8");

const TUTTE_LE_VOCI = [
  ...Object.keys(SCHEDE),
  ...Object.entries(VISTE).flatMap(([scheda, viste]) =>
    viste.altre.map((vista) => chiaveDellaVoce(scheda, vista.chiave)),
  ),
];

test("ogni linguetta dell'alberatura sta in una sezione, e in una sola", () => {
  const viste = new Map();
  for (const voce of VOCI)
    for (const id of voce.schede) {
      assert.ok(!viste.has(id), `${id} sta in due sezioni: ${viste.get(id)} e ${voce.chiave}`);
      viste.set(id, voce.chiave);
    }
  for (const id of TUTTE_LE_VOCI) assert.ok(viste.has(id), `${id} non sta in nessuna sezione`);
});

test("ogni sezione sta in un'area che esiste, e le chiavi non si ripetono", () => {
  const aree = new Set(AREE.map((area) => area.chiave));
  const chiavi = new Set();
  for (const voce of VOCI) {
    assert.ok(aree.has(voce.area), `${voce.chiave}: area ${voce.area} sconosciuta`);
    assert.ok(!chiavi.has(voce.chiave), `${voce.chiave} ripetuta`);
    chiavi.add(voce.chiave);
  }
});

test("una linguetta che nessuno nomina non sparisce: diventa una sezione da sola", () => {
  const voci = vociPresenti(["sez9", "linguetta-nuova"]);
  assert.deepEqual(
    voci.map((voce) => voce.chiave),
    ["clima", "sola:linguetta-nuova"],
  );
  const sola = voci.find((voce) => voce.sola);
  assert.equal(sola.area, "casa");
  assert.deepEqual(sola.schede, ["linguetta-nuova"]);
});

test("una sezione tiene solo le linguette che ci sono, e senza nessuna non compare", () => {
  const voci = vociPresenti(["media", "sport"]);
  assert.deepEqual(voci, [
    { ...VOCI.find((voce) => voce.chiave === "media"), schede: ["media", "sport"] },
  ]);
  assert.equal(voceDellaScheda("sport", ["media", "sport"]).chiave, "media");
  assert.equal(voceDellaScheda("media_radio", ["media", "sport"]), null);
});

test("le aree seguono il loro ordine e quelle vuote non compaiono", () => {
  const aree = areeConVoci(["runtime", "sez9", "visib"]);
  assert.deepEqual(
    aree.map((area) => area.chiave),
    ["clima", "sistema"],
  );
  assert.deepEqual(
    aree[1].voci.map((voce) => voce.chiave),
    ["impostazioni", "diagnostica"],
  );
  assert.equal(areaDellaFamiglia("alexa"), "avvisi");
  assert.equal(areaDellaFamiglia("macchine"), "macchine");
  assert.equal(areaDellaFamiglia("ignota"), "casa");
});

test("lo stato di una sezione: si vede, da configurare, nascosta, o niente", () => {
  const accesa = (spente) => (chiave) => !spente.includes(chiave);
  const piena = (vuote) => (chiave) => (vuote.includes(chiave) ? false : undefined);
  assert.equal(statoDellaVoce([], accesa([]), piena([])), "");
  assert.equal(statoDellaVoce(["media"], accesa([]), piena([])), "vede");
  assert.equal(statoDellaVoce(["media"], accesa([]), piena(["media"])), "vuota");
  assert.equal(statoDellaVoce(["media"], accesa(["media"]), piena([])), "spenta");
  /* Basta una parte che si vede perche' la sezione si veda. */
  assert.equal(statoDellaVoce(["media", "sport"], accesa(["media"]), piena([])), "vede");
  assert.equal(statoDellaVoce(["media", "sport"], accesa(["media"]), piena(["sport"])), "vuota");
});

test("Impostazioni si divide in generali, sezioni e manutenzione", () => {
  assert.deepEqual(
    partiDellaScheda("visib").map((parte) => parte.chiave),
    ["generali", "sezioni", "manutenzione"],
  );
  assert.deepEqual(partiDellaScheda("sez9"), []);
  const blocchi = [
    "intro",
    "nome",
    "lingua",
    "#dm-elenco-sezioni",
    "barra",
    "rileva",
    ".ed-intro.mono",
    "reset",
  ];
  const trova = (blocco, selettore) => blocco === selettore;
  assert.deepEqual(partiDeiBlocchi("visib", blocchi, trova), [
    "generali",
    "generali",
    "generali",
    "sezioni",
    "sezioni",
    "manutenzione",
    "manutenzione",
    "manutenzione",
  ]);
  /* Senza i segni, tutto resta nella prima parte: niente sparisce. */
  assert.deepEqual(
    partiDeiBlocchi("visib", ["a", "b"], () => false),
    ["generali", "generali"],
  );
  assert.deepEqual(partiDeiBlocchi("sez9", ["a"], trova), [""]);
});

test("sempre acceso: niente interruttore, niente chiave, e su uno schermo largo prende tutta la pagina", () => {
  /* «Deve partire in automatico il Config nuovo, togli il flag: il Config
   *  vecchio non si deve vedere più.» */
  const sezione = leggi("sections", "config-nuovo-section.js");
  const nucleo = leggi("core", "config-nuovo.js");
  for (const testo of [sezione, nucleo]) {
    assert.doesNotMatch(testo, /dm_config_nuovo|CHIAVE_CONFIG_NUOVO|configNuovoAcceso/);
    assert.doesNotMatch(testo, /data-dm-cn-scelta|data-dm-cn-spegni|Config di prima", "Back/);
  }
  /* Ogni giro mette la veste, senza condizioni. */
  const giro = sezione.slice(
    sezione.indexOf("export function ensureConfigNuovo"),
    sezione.indexOf("const RIPASSI"),
  );
  assert.match(giro, /finestra\.setAttribute\("data-dm-cn", modo\)/);
  assert.doesNotMatch(giro, /removeAttribute\("data-dm-cn"\)/);
  /* Da 761 pixel in su: tutta la pagina, e scorrono la sezione e la colonna,
   * non la finestra. */
  const stili = sezione.slice(
    sezione.indexOf("function installStili"),
    sezione.indexOf("export function installConfigNuovo"),
  );
  const largo = stili.slice(stili.indexOf("@media (min-width: 761px)"));
  assert.match(largo, /#editor-modal\.modal-wrapper\[data-dm-cn\]\{padding:var\(--dm-cima-libera,0px\) 0 0!important;overflow:hidden!important/);
  assert.match(largo, /max-width:none!important;\s*height:calc\(100dvh - var\(--dm-cima-libera,0px\)\)!important/);
  assert.match(largo, /grid-template-rows:auto auto auto minmax\(0,1fr\)!important/);
  assert.match(largo, /\.ed-shell>\.ed-body,\$\{M\} \.ed-shell>\.\$\{INIZIO\}\{[^}]*overflow-y:auto!important/);
  assert.doesNotMatch(stili, /width:min\(100%,1180px\)/);
});

test("il modulo e' installato dal guscio, dopo l'alberatura", () => {
  const guscio = leggi("sections", "section-runtime.js");
  const alberatura = guscio.indexOf("senzaCadere(installAlberatura)");
  const nuovo = guscio.indexOf("senzaCadere(installConfigNuovo)");
  assert.ok(alberatura > 0 && nuovo > alberatura);
});
