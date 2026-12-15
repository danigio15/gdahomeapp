/* «Devi mettere i nomi non entità e voglio qualcosa di più bello.»
 *
 * Nella pagina Mini PC il riquadro «Se cade internet» mostrava, per ogni
 * dispositivo, il tipo («Presa») e il nome che l'entità ha in Home Assistant.
 * Adesso ognuno ha il nome che gli dà chi abita la casa, scritto nel Config
 * accanto all'entità, e il riquadro ha una testa che dice come sta la rete.
 * Nel browser lo prova `e2e/se-cade-internet.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { NOME_MAX, impostazioniPulite } from "../src/core/internet-caduto.js";
import {
  impostazioniDellaScheda,
  inBreve,
  riquadroMarkup,
  schedaMarkup,
} from "../src/sections/internet-caduto-section.js";

const CASA = {
  attiva: true,
  modem: "switch.presa_modem",
  dispositivi: ["switch.presa_router", "button.nas_riavvia"],
};

test("i nomi si tengono solo per quello che c'è, corti e puliti", () => {
  const pulite = impostazioniPulite({
    ...CASA,
    nomi: {
      "switch.presa_modem": "  Modem   fibra ",
      "switch.presa_router": "x".repeat(NOME_MAX + 20),
      "button.nas_riavvia": "   ",
      "switch.tolta_ieri": "Non c'è più",
    },
  });
  assert.deepEqual(Object.keys(pulite.nomi), ["switch.presa_modem", "switch.presa_router"]);
  assert.equal(pulite.nomi["switch.presa_modem"], "Modem fibra");
  assert.equal(pulite.nomi["switch.presa_router"].length, NOME_MAX);
  /* chi non ha nomi scritti — le case di prima — ha un elenco vuoto */
  assert.deepEqual(impostazioniPulite(CASA).nomi, {});
  assert.deepEqual(impostazioniPulite({ ...CASA, nomi: ["a"] }).nomi, {});
});

test("il riquadro mostra il nome scritto, non il tipo dell'entità", () => {
  const markup = riquadroMarkup(
    impostazioniPulite({
      ...CASA,
      nomi: { "switch.presa_modem": "Modem fibra", "switch.presa_router": "Router <di sopra>" },
    }),
    { internet: true, fase: "calma", giri: 0, modem: "on" },
  );
  const nomi = [...markup.matchAll(/<span class="dm-ic-nome">([^<]*)<\/span>/g)].map((m) => m[1]);
  /* il terzo non ha un nome scritto e qui Home Assistant non c'è: resta l'id */
  assert.deepEqual(nomi, ["Modem fibra", "Router &lt;di sopra&gt;", "button.nas_riavvia"]);
  assert.doesNotMatch(markup, />Presa<|>Plug<|>Pulsante<|>Button</);
  /* il modem è la prima tessera e lo dice */
  assert.match(markup, /class="dm-ic-riga dm-ic-riga-modem" data-ic-stato="su"/);
  assert.equal([...markup.matchAll(/class="dm-ic-riga"/g)].length, 2);
  /* ogni tessera ha il suo disegno: il modem, la presa, il pulsante */
  const disegni = [
    ...markup.matchAll(/class="dm-ic-riga-ic"[^>]*><span[^>]*data-dm-art="([a-z]+)"/g),
  ];
  assert.deepEqual(
    disegni.map((m) => m[1]),
    ["router", "socket", "power"],
  );
});

test("la testa dice come sta la rete", () => {
  const imp = impostazioniPulite({ ...CASA, tentativi: 3 });
  assert.equal(inBreve({ internet: true, fase: "calma" }, imp).tipo, "su");
  assert.equal(inBreve({ internet: false, fase: "calma" }, imp).tipo, "giu");
  assert.equal(inBreve({ internet: false, fase: "resa" }, imp).tipo, "giu");
  const lavoro = inBreve({ internet: false, fase: "spento", giri: 2 }, imp);
  assert.equal(lavoro.tipo, "lavoro");
  assert.match(lavoro.pillola, /2 (di|of) 3/);
  assert.equal(inBreve({ internet: false, fase: "riacceso", giri: 1 }, imp).tipo, "lavoro");
  /* senza risposta dalla casa non si inventa niente */
  assert.deepEqual([inBreve(null, imp).tipo, inBreve(null, imp).pillola], ["muto", ""]);
  assert.equal(inBreve({ internet: true }, imp, true).tipo, "muto");

  const su = riquadroMarkup(imp, { internet: true, fase: "calma", giri: 0, modem: "on" });
  assert.match(su, /<div class="dm-ic-testa" data-ic-rete="su">/);
  assert.match(su, /<b class="dm-ic-pill">Online<\/b>/);
  /* «Internet c'è» lo dice la testa: non si ripete sotto */
  assert.doesNotMatch(su, /dm-ic-adesso/);
  const giu = riquadroMarkup(imp, {
    internet: false,
    fase: "calma",
    giri: 0,
    modem: "on",
    giuDa: Date.now() - 60_000,
  });
  assert.match(giu, /data-ic-rete="giu"/);
  assert.match(giu, /dm-ic-adesso/);
});

test("nel Config ogni entità ha accanto il nome da mostrare", () => {
  const markup = schedaMarkup(
    impostazioniPulite({ ...CASA, nomi: { "switch.presa_router": 'Router "grande"' } }),
  );
  const modem = markup.match(/<input[^>]*data-ic-nome-modem[^>]*>/)?.[0] || "";
  assert.match(modem, /value=""/);
  assert.match(modem, new RegExp(`maxlength="${NOME_MAX}"`));
  /* una casella qualunque: non è un campo d'entità, la plancia non la veste */
  assert.doesNotMatch(modem, /data-entity-input|data-domain|class="[^"]*mono/);
  const nomi = [...markup.matchAll(/<input[^>]*data-ic-nome [^>]*>/g)].map((m) => m[0]);
  assert.equal(nomi.length, 2);
  assert.match(nomi[0], /value="Router &quot;grande&quot;"/);
  assert.match(nomi[1], /value=""/);
  /* il modem non sta più in una <label>: dentro ci sono due caselle */
  assert.doesNotMatch(
    markup,
    /<label class="dm-ic-campo"><span>[^<]*<\/span>\s*<input id="dm-ic-modem"/,
  );
});

/* Un finto blocco con le righe: quello che serve a `impostazioniDellaScheda`. */
function blocco({ nomeDelModem = "", righe = [] } = {}) {
  const uno = {
    "[data-ic-modem]": { value: "switch.presa_modem" },
    "[data-ic-nome-modem]": { value: nomeDelModem },
    "[data-ic-attiva]": { checked: true },
    "[data-ic-attesa]": { value: "3" },
    "[data-ic-spento]": { value: "30" },
    "[data-ic-prova]": { value: "5" },
    "[data-ic-tentativi]": { value: "3" },
  };
  const campi = righe.map(([value, nome]) => ({
    value,
    closest: () => ({ querySelector: () => ({ value: nome }) }),
  }));
  return {
    querySelector: (q) => uno[q] || null,
    querySelectorAll: (q) => (q === "[data-ic-dispositivo]" ? campi : []),
  };
}

test("si salvano i nomi scritti accanto alle entità", () => {
  const { impostazioni, errore } = impostazioniDellaScheda(
    blocco({
      nomeDelModem: " Modem fibra ",
      righe: [
        ["switch.presa_router", "Router"],
        ["button.nas_riavvia", ""],
        ["", "Riga vuota"],
      ],
    }),
  );
  assert.equal(errore, undefined);
  assert.deepEqual(impostazioni.dispositivi, ["switch.presa_router", "button.nas_riavvia"]);
  assert.deepEqual(impostazioni.nomi, {
    "switch.presa_modem": "Modem fibra",
    "switch.presa_router": "Router",
  });
});
