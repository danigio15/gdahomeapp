/* «Dispositivi da riavviare non è come l'inserimento entità delle altre.»
 *
 * Nella scheda «Se cade internet» la presa del modem era la riga d'entità
 * della plancia — il nome, «Modifica», «Elimina» — e gli altri dispositivi
 * una casella di testo con gli id separati da virgole. Adesso ogni
 * dispositivo è un campo d'entità come gli altri. Nel browser lo prova
 * `e2e/se-cade-internet.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { impostazioniPulite } from "../src/core/internet-caduto.js";
import { impostazioniDellaScheda, schedaMarkup } from "../src/sections/internet-caduto-section.js";

const scheda = (dispositivi) =>
  schedaMarkup(
    impostazioniPulite({ attiva: true, modem: "switch.presa_modem", dispositivi, attesa: 3 }),
  );

test("ogni dispositivo è un campo d'entità della plancia, non una casella di testo", () => {
  const markup = scheda(["switch.presa_router", "button.nas_riavvia"]);
  assert.doesNotMatch(markup, /<textarea/);
  const campi = [...markup.matchAll(/<input[^>]*data-ic-dispositivo[^>]*>/g)].map((m) => m[0]);
  assert.equal(campi.length, 2);
  for (const campo of campi) {
    /* il patto con cui la casella diventa la riga «Scegli entità ›» */
    assert.match(campo, /data-entity-input="true"/);
    assert.match(campo, /class="ed-input mono"/);
    /* il selettore propone prese e pulsanti */
    assert.match(campo, /data-domain="switch button"/);
    assert.match(campo, /id="dm-ic-altro-\d+"/);
  }
  assert.match(campi[0], /value="switch\.presa_router"/);
  assert.match(campi[1], /value="button\.nas_riavvia"/);
  /* ogni campo sta da solo nella sua riga: è lì che la plancia mette la card */
  assert.equal(
    [...markup.matchAll(/<span class="ed-form-row"><input id="dm-ic-altro-\d+"/g)].length,
    2,
  );
  /* e ogni voce tiene insieme il nome da mostrare e la sua entità */
  assert.equal(
    [...markup.matchAll(/<div class="dm-ic-voce dm-ic-altro" data-ic-altro>/g)].length,
    2,
  );
  /* ognuno col suo id, anche ridisegnando */
  const ids = [...(markup + scheda(["switch.presa_router"])).matchAll(/id="(dm-ic-altro-\d+)"/g)];
  assert.equal(new Set(ids.map((m) => m[1])).size, 3);
});

test("senza dispositivi resta solo il tasto che ne aggiunge uno", () => {
  const markup = scheda([]);
  assert.doesNotMatch(markup, /data-ic-dispositivo/);
  assert.match(markup, /<div class="dm-ic-altri" data-ic-altri><\/div>/);
  assert.match(markup, /<button type="button" class="ed-btn-add dm-ic-aggiungi" data-ic-piu>/);
  /* i campi non stanno dentro una <label>: un tocco sul testo non deve
   * finire sul primo bottone della riga */
  assert.match(markup, /<div class="dm-ic-campo" role="group"/);
});

/* Un finto blocco: quello che serve a `impostazioniDellaScheda`. */
function blocco({ modem = "switch.presa_modem", dispositivi = [], attiva = true } = {}) {
  const uno = {
    "[data-ic-modem]": { value: modem },
    "[data-ic-attiva]": { checked: attiva },
    "[data-ic-attesa]": { value: "3" },
    "[data-ic-spento]": { value: "30" },
    "[data-ic-prova]": { value: "5" },
    "[data-ic-tentativi]": { value: "3" },
  };
  return {
    querySelector: (q) => uno[q] || null,
    querySelectorAll: (q) =>
      q === "[data-ic-dispositivo]" ? dispositivi.map((value) => ({ value })) : [],
  };
}

test("si salva quello che c'è nelle righe: senza vuote e senza doppioni", () => {
  const { impostazioni, errore } = impostazioniDellaScheda(
    blocco({
      dispositivi: ["switch.presa_router", "", " button.nas_riavvia ", "switch.presa_router"],
    }),
  );
  assert.equal(errore, undefined);
  assert.deepEqual(impostazioni.dispositivi, ["switch.presa_router", "button.nas_riavvia"]);
  assert.equal(impostazioni.modem, "switch.presa_modem");
});

test("una luce scritta a mano in una riga non si salva: lo dice", () => {
  const { impostazioni, errore } = impostazioniDellaScheda(
    blocco({ dispositivi: ["switch.presa_router", "light.salone"] }),
  );
  assert.equal(impostazioni, undefined);
  assert.match(errore, /light\.salone/);
});
