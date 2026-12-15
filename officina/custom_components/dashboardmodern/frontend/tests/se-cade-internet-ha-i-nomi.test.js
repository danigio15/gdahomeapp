/* «Devi mettere i nomi non entità e voglio qualcosa di più bello.»
 * «Crea qualcosa a stella con immagini e tipologia del dispositivo, tipo se è
 * un modem, uno switch o un AP.»
 *
 * Nella pagina Mini PC il riquadro «Se cade internet» mostrava, per ogni
 * dispositivo, «Presa» e il nome che l'entità ha in Home Assistant. Adesso è
 * una stella: il modem al centro, internet in cima, i dispositivi intorno,
 * ognuno col nome che gli dà chi abita la casa e col disegno del suo tipo.
 * Nel browser lo prova `e2e/se-cade-internet.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  NOME_MAX,
  TIPI_DI_DISPOSITIVO,
  impostazioniPulite,
  tipoIndovinato,
} from "../src/core/internet-caduto.js";
import {
  impostazioniDellaScheda,
  inBreve,
  postiDellaStella,
  riquadroMarkup,
  schedaMarkup,
  tipoDi,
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

test("il riquadro mostra il nome scritto, col disegno del tipo", () => {
  const markup = riquadroMarkup(
    impostazioniPulite({
      ...CASA,
      nomi: { "switch.presa_modem": "Modem fibra", "switch.presa_router": "Router <di sopra>" },
    }),
    { internet: true, fase: "calma", giri: 0, modem: "on" },
  );
  const nomi = [...markup.matchAll(/<span class="dm-ic-nome">([^<]*)<\/span>/g)].map((m) => m[1]);
  /* internet, i dispositivi, e il modem per ultimo: sta sopra i suoi raggi.
   * Il NAS non ha un nome scritto e qui Home Assistant non c'è: resta l'id. */
  assert.deepEqual(nomi, [
    "Internet",
    "Router &lt;di sopra&gt;",
    "button.nas_riavvia",
    "Modem fibra",
  ]);
  /* ognuno ha il disegno del suo tipo, letto nel nome */
  const disegni = [
    ...markup.matchAll(/class="dm-ic-cerchio"[^>]*><span[^>]*data-dm-art="([a-z-]+)"/g),
  ].map((m) => m[1]);
  assert.deepEqual(disegni, ["globe", "router", "nas", "modem"]);
  assert.match(markup, /class="dm-ic-nodo dm-ic-nodo-modem" data-ic-stato="su"/);
  /* un raggio per internet e uno per dispositivo; la scia corre solo dove
   * la rete passa: qui internet c'è, la presa non risponde (Home Assistant
   * non c'è) e il pulsante non ha uno stato */
  assert.equal([...markup.matchAll(/<line class="dm-ic-raggio"/g)].length, 3);
  assert.equal([...markup.matchAll(/<line class="dm-ic-scia"/g)].length, 1);
});

test("il tipo si legge nel nome, e chi vuole lo sceglie", () => {
  assert.equal(tipoIndovinato("", "Switch della mansarda", "switch.presa_mansarda"), "switch");
  /* il dominio `switch.` non fa di una presa uno switch di rete */
  assert.equal(tipoIndovinato("", "", "switch.presa_lavatrice"), "altro");
  assert.equal(tipoIndovinato("AP sala"), "ap");
  assert.equal(tipoIndovinato("Cappa"), "altro");
  assert.equal(tipoIndovinato("", "Access Point giardino"), "ap");
  assert.equal(tipoIndovinato("", "", "button.router_riavvia"), "router");
  assert.equal(tipoIndovinato("", "Presa NAS"), "nas");
  assert.equal(tipoIndovinato("", "", "switch.presa_ripetitore"), "ripetitore");
  /* il nome scritto dalla casa conta più di quello dell'entità */
  assert.equal(tipoIndovinato("Router", "Presa modem vecchio"), "router");
  for (const tipo of TIPI_DI_DISPOSITIVO) assert.match(tipo, /^[a-z]+$/);

  const pulite = impostazioniPulite({
    ...CASA,
    tipi: { "switch.presa_router": "ap", "button.nas_riavvia": "boh", "switch.tolta": "nas" },
  });
  assert.deepEqual(pulite.tipi, { "switch.presa_router": "ap" });
  assert.deepEqual(impostazioniPulite(CASA).tipi, {});
  /* scelto a mano vince; altrimenti si indovina */
  assert.equal(tipoDi("switch.presa_router", pulite, {}), "ap");
  assert.equal(tipoDi("button.nas_riavvia", pulite, {}), "nas");
  const markup = riquadroMarkup(pulite, { internet: true, fase: "calma", modem: "on" });
  assert.match(markup, /data-ic-entita="switch\.presa_router" data-ic-tipo="ap"/);
  assert.match(markup, /data-dm-art="access-point"/);
});

test("è una stella: il modem al centro, internet in cima, gli altri intorno", () => {
  for (const quanti of [0, 1, 4, 7, 12]) {
    const posti = postiDellaStella(quanti);
    assert.equal(posti.dispositivi.length, quanti);
    assert.equal(posti.internet.x, 50);
    assert.ok(posti.internet.y < posti.centro.y);
    const tutti = [posti.internet, ...posti.dispositivi];
    for (const p of tutti) {
      assert.ok(p.x >= 10 && p.x <= 90, `x ${p.x} con ${quanti}`);
      assert.ok(p.y >= 5 && p.y <= 82, `y ${p.y} con ${quanti}`);
    }
    /* nessuno sta sopra un altro */
    for (let i = 0; i < tutti.length; i += 1)
      for (let j = i + 1; j < tutti.length; j += 1)
        assert.ok(
          Math.hypot(tutti[i].x - tutti[j].x, tutti[i].y - tutti[j].y) > 12,
          `${i} e ${j} con ${quanti}`,
        );
  }
  /* fino a sette dispositivi stanno su un cerchio solo; oltre, su due */
  assert.equal(postiDellaStella(7).folla, false);
  assert.equal(postiDellaStella(8).folla, true);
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
  assert.match(su, /class="dm-ic-nodo dm-ic-nodo-internet" data-ic-stato="su"/);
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
  assert.match(giu, /class="dm-ic-nodo dm-ic-nodo-internet" data-ic-stato="giu"/);
  /* senza internet la scia non corre verso il modem */
  assert.match(giu, /<line class="dm-ic-raggio" data-ic-stato="giu"/);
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
  /* e il tipo, che decide il disegno: di serie lo si legge dal nome */
  const tipi = [...markup.matchAll(/<select[^>]*data-ic-tipo[^>]*>(.*?)<\/select>/gs)].map(
    (m) => m[1],
  );
  assert.equal(tipi.length, 2);
  assert.match(tipi[0], /<option value="" selected>/);
  for (const tipo of TIPI_DI_DISPOSITIVO)
    assert.match(tipi[0], new RegExp(`<option value="${tipo}">`));
  const scelto = schedaMarkup(
    impostazioniPulite({ ...CASA, tipi: { "button.nas_riavvia": "nas" } }),
  );
  assert.match(scelto, /<option value="nas" selected>/);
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
  const campi = righe.map(([value, nome, tipo = ""]) => ({
    value,
    closest: () => ({
      querySelector: (q) => ({
        value: q === "[data-ic-tipo]" ? tipo : q === "[data-ic-nome]" ? nome : "",
      }),
    }),
  }));
  return {
    querySelector: (q) => uno[q] || null,
    querySelectorAll: (q) => (q === "[data-ic-dispositivo]" ? campi : []),
  };
}

test("si salvano i nomi e i tipi scritti accanto alle entità", () => {
  const { impostazioni, errore } = impostazioniDellaScheda(
    blocco({
      nomeDelModem: " Modem fibra ",
      righe: [
        ["switch.presa_router", "Router", "ap"],
        ["button.nas_riavvia", "", ""],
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
  /* «Tipo automatico» non si scrive */
  assert.deepEqual(impostazioni.tipi, { "switch.presa_router": "ap" });
});
