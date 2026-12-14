/* «Un timer selezionabile: se uno è in una sezione e non torna in Home, la
 * plancia lo fa in automatico dopo un tot di tempo» (#654).
 *
 * Qui si prova quello che si può provare senza uno schermo: come si legge la
 * casella, quanto manca alla scadenza, e la decisione — torno, aspetto,
 * riguardo fra poco, niente. Che la pagina cambi davvero lo guarda la prova
 * col browser (`e2e/la-plancia-torna-alla-home-da-sola.spec.js`).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  CASELLA,
  RIGUARDA_MS,
  SCELTE,
  cosaFare,
  minutiScelti,
  minutiValidi,
  quantoManca,
} from "../src/sections/torna-alla-home-da-sola-section.js";

const leggi = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), "utf8");
const sezione = leggi("sections/torna-alla-home-da-sola-section.js");

const MINUTO = 60_000;
const magazzino = (valore) => ({ getItem: (chiave) => (chiave === CASELLA ? valore : null) });

test("nasce su «Mai»: chi non la chiede non se la ritrova", () => {
  assert.equal(SCELTE[0], 0);
  assert.deepEqual([...SCELTE], [0, 1, 2, 5, 10, 15, 30]);
  assert.equal(minutiScelti(magazzino(null)), 0);
  assert.equal(minutiScelti(magazzino("")), 0);
  assert.equal(minutiScelti(undefined), 0);
});

test("la casella sporca vale «Mai», non un numero a caso", () => {
  for (const sporco of ["abc", "-5", "7", "0.5", "1e3", "NaN", "Infinity", "{}", "true", " "])
    assert.equal(minutiValidi(sporco), 0, `«${sporco}» non è una delle scelte`);
  assert.equal(minutiValidi("5"), 5);
  assert.equal(minutiValidi(" 10 "), 10);
  assert.equal(minutiValidi(30), 30);
  assert.equal(minutiScelti(magazzino("15")), 15);
  /* Un magazzino che si rifiuta non fa cadere niente. */
  assert.equal(
    minutiScelti({
      getItem() {
        throw new Error("chiuso");
      },
    }),
    0,
  );
});

test("quanto manca: il resto dall'ultimo tocco, mai sotto zero, infinito se è «Mai»", () => {
  assert.equal(quantoManca({ ora: 0, ultimo: 0, minuti: 0 }), Number.POSITIVE_INFINITY);
  assert.equal(quantoManca({ ora: 1000, ultimo: 1000, minuti: 5 }), 5 * MINUTO);
  assert.equal(quantoManca({ ora: 1000 + 2 * MINUTO, ultimo: 1000, minuti: 5 }), 3 * MINUTO);
  assert.equal(quantoManca({ ora: 1000 + 5 * MINUTO, ultimo: 1000, minuti: 5 }), 0);
  assert.equal(quantoManca({ ora: 1000 + 50 * MINUTO, ultimo: 1000, minuti: 5 }), 0);
  /* Una scelta che non esiste non accende niente. */
  assert.equal(quantoManca({ ora: 0, ultimo: 0, minuti: 7 }), Number.POSITIVE_INFINITY);
});

const scaduta = {
  minuti: 5,
  ora: 10 * MINUTO,
  ultimo: 0,
  pagina: "luci",
  destinazione: "home",
};

test("a tempo scaduto, su un'altra pagina, torna", () => {
  assert.equal(cosaFare(scaduta), "torna");
});

test("spenta non fa niente, nemmeno dopo ore", () => {
  assert.equal(cosaFare({ ...scaduta, minuti: 0, ora: 600 * MINUTO }), "niente");
  assert.equal(cosaFare({}), "niente");
});

test("prima del tempo aspetta: un tocco a metà sposta la scadenza", () => {
  assert.equal(cosaFare({ ...scaduta, ora: 4 * MINUTO }), "aspetta");
  /* Scaduta dal primo conto, ma toccata un minuto fa. */
  assert.equal(cosaFare({ ...scaduta, ora: 10 * MINUTO, ultimo: 9 * MINUTO }), "aspetta");
});

test("già sulla Home, o senza un posto dove tornare, non fa niente", () => {
  assert.equal(cosaFare({ ...scaduta, pagina: "home" }), "niente");
  assert.equal(cosaFare({ ...scaduta, destinazione: "" }), "niente");
  /* A Home spenta la destinazione è la prima voce: lì non si «torna» da lì. */
  assert.equal(cosaFare({ ...scaduta, pagina: "sicurezza", destinazione: "sicurezza" }), "niente");
  assert.equal(cosaFare({ ...scaduta, pagina: "luci", destinazione: "sicurezza" }), "torna");
});

test("col Config o una finestra aperta non torna: riguarda fra poco", () => {
  assert.equal(cosaFare({ ...scaduta, pagina: "config", config: true }), "riguarda");
  assert.equal(cosaFare({ ...scaduta, finestra: true }), "riguarda");
  assert.equal(RIGUARDA_MS, 30_000);
});

test("sul pannello a muro e nell'anteprima del Config non si muove niente", () => {
  assert.equal(cosaFare({ ...scaduta, muro: true }), "niente");
  assert.equal(cosaFare({ ...scaduta, anteprima: true }), "niente");
});

test("una plancia che non si vede non cambia pagina: lo fa quando torna in vista", () => {
  assert.equal(cosaFare({ ...scaduta, nascosta: true }), "niente");
  assert.match(sezione, /addEventListener\("visibilitychange"/);
});

test("resta su questo apparecchio, come l'intestazione fissa", () => {
  assert.equal(CASELLA, "dm_torna_alla_home");
  const chiavi = leggi("core/chiavi-di-configurazione.js");
  assert.doesNotMatch(chiavi, /dm_torna_alla_home/);
  const guardia = readFileSync(
    new URL("./nessuna-configurazione-resta-a-terra.test.js", import.meta.url),
    "utf8",
  );
  assert.match(guardia, /dm_torna_alla_home:/);
});

test("sta nelle ⚙️ Impostazioni sotto l'intestazione fissa, fatta come gli altri blocchi", () => {
  const condiviso = leggi("sections/shared.js");
  assert.match(condiviso, /testaFissa: 17,\n\s*tornaAllaHome: 18,/);
  assert.match(sezione, /ORDINE_IMPOSTAZIONI\.tornaAllaHome/);
  assert.match(sezione, /class="ed-slot dm-torna"/);
  assert.match(sezione, /class="ed-slot-lbl"/);
  assert.match(sezione, /\$\{NOTA_DI_SCHEDA\}/);
  assert.match(sezione, /margin-bottom:16px/);
  const runtime = leggi("sections/section-runtime.js");
  assert.match(runtime, /import \{ installTornaAllaHome \} from "\.\/torna-alla-home-da-sola-section\.js";/);
  assert.match(runtime, /senzaCadere\(installTornaAllaHome\);/);
});

test("un tocco scrive un orario e basta, e lo scorrimento da solo non conta", () => {
  /* Un solo timer: chi tocca non ne accende un altro se c'è già. */
  assert.match(sezione, /state\.ultimo = adesso\(\);\n\s*if \(!state\.timer && state\.minuti\) arma\(\);/);
  /* Una pagina che scorre da sola terrebbe sveglia la plancia per sempre. */
  const tocchi = sezione.match(/const TOCCHI = \[([^\]]+)\]/)?.[1] || "";
  assert.match(tocchi, /"pointerdown"/);
  assert.match(tocchi, /"keydown"/);
  assert.match(tocchi, /"touchstart"/);
  assert.match(tocchi, /"wheel"/);
  assert.doesNotMatch(tocchi, /"scroll"/);
  assert.match(sezione, /\{ capture: true, passive: true \}/);
});
