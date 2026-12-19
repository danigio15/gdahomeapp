/* «Prepara la ricarica automatica del pannello.»
 *
 * Il tablet a muro resta acceso per giorni: l'add-on si aggiorna e sullo
 * schermo resta la plancia di prima. Qui si prova quello che si prova senza
 * schermo: l'impronta letta dall'indirizzo, l'indirizzo con l'impronta nuova,
 * e la decisione — ricarico, aspetto, niente. Che la pagina vada davvero alla
 * plancia nuova lo guarda la prova col browser
 * (`e2e/la-plancia-si-aggiorna-da-sola.spec.js`).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  CALMA_MS,
  TENTATIVO_MS,
  cosaFareDellAggiornamento,
  eVecchia,
  improntaDellIndirizzo,
  improntaDetta,
  indirizzoConLImpronta,
} from "../src/core/la-plancia-aggiornata.js";

const leggi = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), "utf8");

const VECCHIA = "0123456789abcdef";
const NUOVA = "fedcba9876543210";

test("l'impronta si legge dall'indirizzo di un file della plancia", () => {
  assert.equal(
    improntaDellIndirizzo(
      `http://127.0.0.1:8123/dashboardmodern_static/${VECCHIA}/src/sections/x.js`,
    ),
    VECCHIA,
  );
  assert.equal(
    improntaDellIndirizzo(
      `https://casa.example/api/hassio_ingress/t/dashboardmodern_static/${VECCHIA}/legacy/dashboard.html?k=1`,
    ),
    VECCHIA,
  );
  assert.equal(
    improntaDellIndirizzo(`/dashboardmodern_static/${VECCHIA}/pacco/legacy/modules-entry.js`),
    VECCHIA,
  );
  /* Senza impronta non si sa da quale versione si parte. */
  assert.equal(improntaDellIndirizzo("http://127.0.0.1:4173/src/sections/x.js"), "");
  assert.equal(improntaDellIndirizzo("/dashboardmodern_static/legacy/dashboard.html"), "");
  assert.equal(improntaDellIndirizzo("/dashboardmodern_static/www/foto.jpg"), "");
  assert.equal(improntaDellIndirizzo(""), "");
  assert.equal(improntaDellIndirizzo(undefined), "");
});

test("l'impronta detta dal ponte si prende solo se e' un'impronta", () => {
  assert.equal(improntaDetta({ impronta: NUOVA, base: `/dashboardmodern_static/${NUOVA}` }), NUOVA);
  assert.equal(improntaDetta({ impronta: ` ${NUOVA.toUpperCase()} ` }), NUOVA);
  assert.equal(improntaDetta({ impronta: "www" }), "");
  assert.equal(improntaDetta({ impronta: "../../x" }), "");
  assert.equal(improntaDetta({}), "");
  assert.equal(improntaDetta(null), "");
});

test("l'indirizzo nuovo tiene la pagina, la chiave e i parametri", () => {
  assert.equal(
    indirizzoConLImpronta(
      `http://127.0.0.1:40123/dashboardmodern_static/${VECCHIA}/legacy/muro.html?ingresso=abc&casa=1#gdahome`,
      VECCHIA,
      NUOVA,
    ),
    `http://127.0.0.1:40123/dashboardmodern_static/${NUOVA}/legacy/muro.html?ingresso=abc&casa=1#gdahome`,
  );
  /* Dentro il pannello di Home Assistant il documento non ha indirizzo: si
   * chiede a chi lo ospita di ricostruirlo. */
  assert.equal(indirizzoConLImpronta("about:srcdoc", VECCHIA, NUOVA), null);
  assert.equal(
    indirizzoConLImpronta(`/dashboardmodern_static/${VECCHIA}/legacy/x.html`, VECCHIA, VECCHIA),
    null,
  );
  assert.equal(
    indirizzoConLImpronta(`/dashboardmodern_static/${VECCHIA}/legacy/x.html`, VECCHIA, "www"),
    null,
  );
  assert.equal(
    indirizzoConLImpronta(`/dashboardmodern_static/${VECCHIA}/legacy/x.html`, "", NUOVA),
    null,
  );
});

test("vecchia solo con due impronte diverse", () => {
  assert.equal(eVecchia(VECCHIA, NUOVA), true);
  assert.equal(eVecchia(VECCHIA, VECCHIA), false);
  assert.equal(eVecchia("", NUOVA), false);
  assert.equal(eVecchia(VECCHIA, ""), false);
});

const ORA = 10_000_000;
const libera = { qui: VECCHIA, la: NUOVA, ora: ORA, ultimoTocco: ORA - CALMA_MS };

test("a schermo libero, dopo la calma, ricarica", () => {
  assert.equal(cosaFareDellAggiornamento(libera), "ricarica");
});

test("niente di nuovo: niente", () => {
  assert.equal(cosaFareDellAggiornamento({ ...libera, la: VECCHIA }), "niente");
  assert.equal(cosaFareDellAggiornamento({ ...libera, la: "" }), "niente");
  assert.equal(cosaFareDellAggiornamento({ ...libera, qui: "" }), "niente");
  assert.equal(cosaFareDellAggiornamento({ ...libera, anteprima: true }), "niente");
});

test("chi sta usando la plancia non se la vede ricaricare sotto il dito", () => {
  assert.equal(cosaFareDellAggiornamento({ ...libera, ultimoTocco: ORA - 5_000 }), "aspetta");
  assert.equal(cosaFareDellAggiornamento({ ...libera, config: true }), "aspetta");
  assert.equal(cosaFareDellAggiornamento({ ...libera, finestra: true }), "aspetta");
  assert.equal(cosaFareDellAggiornamento({ ...libera, scrive: true }), "aspetta");
  assert.equal(cosaFareDellAggiornamento({ ...libera, nascosta: true }), "aspetta");
});

test("il pannello a riposo ricarica subito, ma non con una finestra aperta", () => {
  assert.equal(
    cosaFareDellAggiornamento({ ...libera, ultimoTocco: ORA - 1_000, riposo: true }),
    "ricarica",
  );
  assert.equal(
    cosaFareDellAggiornamento({
      ...libera,
      ultimoTocco: ORA - 1_000,
      riposo: true,
      finestra: true,
    }),
    "aspetta",
  );
});

test("un tentativo andato a vuoto non si ripete a ogni giro", () => {
  const tentato = { verso: NUOVA, il: ORA - 60_000 };
  assert.equal(cosaFareDellAggiornamento({ ...libera, tentato }), "niente");
  /* Passata l'ora, si riprova. */
  assert.equal(
    cosaFareDellAggiornamento({ ...libera, tentato: { verso: NUOVA, il: ORA - TENTATIVO_MS } }),
    "ricarica",
  );
  /* Un tentativo verso un'altra impronta non conta: e' uscita un'altra versione. */
  assert.equal(
    cosaFareDellAggiornamento({ ...libera, tentato: { verso: "aaaaaaaaaaaaaaaa", il: ORA } }),
    "ricarica",
  );
});

test("la sezione chiede al ponte solo a eventi, senza un battito fisso", () => {
  const sezione = leggi("sections/la-plancia-si-aggiorna-section.js");
  assert.doesNotMatch(sezione, /setInterval/);
  assert.match(sezione, /EVENTO_DEL_FILO/);
  assert.match(sezione, /"ponte\/plancia"/);
  /* Va all'indirizzo con l'impronta nuova: l'indirizzo vecchio riaprirebbe i
   * file vecchi che l'app tiene sul telefono. */
  assert.match(sezione, /location\.replace\(dove\)/);
  assert.match(sezione, /reloadDashboard\(\)/);
});

test("la accendono tutte e due le plance, l'intera e quella del muro", () => {
  for (const ingresso of ["sections/section-runtime.js", "sections/muro-runtime.js"]) {
    assert.match(leggi(ingresso), /installLaPlanciaSiAggiorna\b/, ingresso);
  }
});
