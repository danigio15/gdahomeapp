/* «Si potrebbe mettere un pulsante per far riavviare il mini pc e/o
 * raspberry?» (issue 683)
 *
 * Il tasto c'e' solo se nel Config si e' scelto un pulsante o uno script:
 * spento di serie. Premere un pulsante e' `press`, uno script e' `turn_on`;
 * un interruttore no, perche' spegnere la presa non e' riavviare.
 */

import assert from "node:assert/strict";
import test from "node:test";

const modulo = () => import("../src/sections/riavvio-del-mini-pc-section.js");

test("pulsanti e script riavviano, il resto no", async () => {
  const { servizioDelRiavvio } = await modulo();
  assert.deepEqual(servizioDelRiavvio("button.mini_pc_riavvia"), { domain: "button", service: "press" });
  assert.deepEqual(servizioDelRiavvio("input_button.riavvio"), { domain: "input_button", service: "press" });
  assert.deepEqual(servizioDelRiavvio("script.riavvia_raspberry"), { domain: "script", service: "turn_on" });
  assert.equal(servizioDelRiavvio("switch.presa_minipc"), null);
  assert.equal(servizioDelRiavvio(""), null);
});

test("senza caselle compilate non c'e' nessun tasto", async () => {
  const { tastiDelRiavvio, htmlDeiTasti } = await modulo();
  const tasti = tastiDelRiavvio(() => "");
  assert.deepEqual(tasti, []);
  assert.equal(htmlDeiTasti(tasti), "");
});

test("un tasto per casella, nell'ordine Mini PC poi Raspberry", async () => {
  const { tastiDelRiavvio } = await modulo();
  const scelte = {
    "dm.server_riavvio_raspberry": "script.riavvia_raspberry",
    "dm.server_riavvio": "button.mini_pc_riavvia",
  };
  const tasti = tastiDelRiavvio((ref) => scelte[ref]);
  assert.deepEqual(
    tasti.map((tasto) => [tasto.chi, tasto.entita]),
    [
      ["minipc", "button.mini_pc_riavvia"],
      ["raspberry", "script.riavvia_raspberry"],
    ],
  );
});

test("con un tasto solo dice «Riavvia», con due dice quale macchina", async () => {
  const { htmlDeiTasti } = await modulo();
  const uno = htmlDeiTasti([{ ref: "dm.server_riavvio", chi: "minipc", entita: "button.x" }]);
  assert.match(uno, /<span>Riavvia<\/span>/);
  assert.match(uno, /data-dm-riavvio="dm.server_riavvio"/);
  assert.doesNotMatch(uno, /disabled/);

  const due = htmlDeiTasti([
    { ref: "dm.server_riavvio", chi: "minipc", entita: "button.x" },
    { ref: "dm.server_riavvio_raspberry", chi: "raspberry", entita: "script.y" },
  ]);
  assert.match(due, /<span>Riavvia Mini PC<\/span>/);
  assert.match(due, /<span>Riavvia Raspberry<\/span>/);
});

test("dopo la conferma resta «Riavvio in corso» per due minuti, poi torna", async () => {
  const { htmlDeiTasti, _statoDelRiavvio, RIAVVIO_IN_CORSO_MS } = await modulo();
  const tasto = { ref: "dm.server_riavvio", chi: "minipc", entita: "button.x" };
  const partito = 1_000_000;
  _statoDelRiavvio.inCorso[tasto.ref] = partito;
  try {
    const durante = htmlDeiTasti([tasto], partito + 30_000);
    assert.match(durante, /Riavvio in corso/);
    assert.match(durante, /disabled/);
    const dopo = htmlDeiTasti([tasto], partito + RIAVVIO_IN_CORSO_MS + 1);
    assert.doesNotMatch(dopo, /Riavvio in corso/);
    assert.doesNotMatch(dopo, /disabled/);
  } finally {
    delete _statoDelRiavvio.inCorso[tasto.ref];
  }
});
