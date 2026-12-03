import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* «Nella plancia a muro le finestre le da' come acceso/spento invece che
 * aperta/chiusa come nella plancia normale». Un sensore della finestra, di una
 * porta, di movimento non si accende: il muro lo dice con le sue parole, nei
 * comandi e nelle schede. */

const muro = readFileSync(new URL("../src/sections/plancia-a-muro-section.js", import.meta.url), "utf8");
const parole = muro.slice(muro.indexOf("function paroleDiAcceso("), muro.indexOf("function statoInParole("));

test("le parole per classe: finestra, porta, apertura, movimento, presenza", () => {
  assert.match(parole, /classe === "window"[\s\S]*?t\("Finestra aperta", "Window open"\), t\("Finestra chiusa", "Window closed"\)/);
  assert.match(parole, /classe === "door"[\s\S]*?t\("Porta aperta", "Door open"\), t\("Porta chiusa", "Door closed"\)/);
  assert.match(parole, /\["garage_door", "opening"\]\.includes\(classe\)[\s\S]*?t\("Aperto", "Open"\), t\("Chiuso", "Closed"\)/);
  assert.match(parole, /classe === "motion"[\s\S]*?t\("Movimento", "Motion"\)/);
  /* Tutto il resto resta acceso e spento. */
  assert.ok(parole.includes('  return [t("Acceso", "On"), t("Spento", "Off")];\n}'));
});

test("i comandi e le schede usano le parole dell'entita' che dice lo stato", () => {
  assert.match(muro, /const accesoSpento = \(p, on\) => paroleDiAcceso\(p\.stato \|\| p\.avvio\)\[on \? 0 : 1\];/);
  assert.match(muro, /\$\{esc\(accesoSpento\(p, on\)\)\}<\/span>/);
  assert.match(muro, /stato: diceLoStato\(p\) \? accesoSpento\(p, on\) : "",/);
  const stato = muro.slice(muro.indexOf("function statoInParole("));
  assert.match(stato.slice(0, 900), /const \[acceso, spento\] = paroleDiAcceso\(id\);[\s\S]*?on: acceso,\s*off: spento,/);
});
