/* «Spacca la sezione sicurezza: crea telecamere ai lati nel menu e centrale
 * antifurto, altrimenti non si capisce nulla.» E il Mini PC uguale.
 *
 * La scheda resta una — `sez4` resta `sez4` — ma nel menu a lato ha piu'
 * voci, e ogni voce mostra i suoi pezzi. Qui si tiene ferma la tabella: chi
 * sta dove, in che ordine, e che un blocco che nessuno reclama non sparisce.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  VISTE,
  chiaveDellaVoce,
  famigliaDellaScheda,
  famiglieConSchede,
  inOrdine,
  schedaDellaVoce,
  vistaDelPezzo,
  vistaDellaScheda,
  visteDellaScheda,
} from "../src/core/alberatura-del-config.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const leggi = (...pezzi) => readFileSync(join(QUI, "..", "src", ...pezzi), "utf8");

/* Un blocco finto: dice cosa e' e cosa ha dentro. */
const pezzo = (sono = [], dentro = []) => ({
  e: (selettore) => selettore.split(",").some((uno) => sono.includes(uno.trim())),
  contiene: (selettore) => selettore.split(",").some((uno) => dentro.includes(uno.trim())),
});

test("la Sicurezza ha due voci, il Mini PC tre", () => {
  assert.deepEqual(
    visteDellaScheda("sez4").map((v) => v.chiave),
    ["telecamere"],
  );
  assert.deepEqual(
    visteDellaScheda("sez6").map((v) => v.chiave),
    ["macchine", "internet"],
  );
  /* La Sicurezza senza le telecamere e' la centrale antifurto. */
  assert.equal(VISTE.sez4.principale.it, "Centrale antifurto");
  /* Il Mini PC tiene il nome che ha: chi l'ha rinominato lo ritrova. */
  assert.equal(VISTE.sez6.principale, null);
  /* Le altre schede non hanno voci. */
  assert.deepEqual(visteDellaScheda("luci"), []);
  assert.equal(vistaDellaScheda("sez4", "telecamere").it, "Telecamere");
  assert.equal(vistaDellaScheda("sez4", "quellachenonce"), null);
});

test("la chiave di una voce si scrive e si rilegge", () => {
  assert.equal(chiaveDellaVoce("sez4"), "sez4");
  assert.equal(chiaveDellaVoce("sez4", "telecamere"), "sez4:telecamere");
  assert.deepEqual(schedaDellaVoce("sez4:telecamere"), { scheda: "sez4", vista: "telecamere" });
  assert.deepEqual(schedaDellaVoce("sez6"), { scheda: "sez6", vista: "" });
});

test("le voci stanno subito dopo la loro scheda, nella sua famiglia", () => {
  const ordine = inOrdine([
    "scollegati",
    "sez6:internet",
    "citofono",
    "sez4:telecamere",
    "sez6",
    "varchi",
    "sez6:macchine",
    "sez4",
  ]);
  assert.deepEqual(ordine, [
    "sez4",
    "sez4:telecamere",
    "varchi",
    "citofono",
    "sez6",
    "sez6:macchine",
    "sez6:internet",
    "scollegati",
  ]);
  assert.equal(famigliaDellaScheda("sez4:telecamere"), "sicurezza");
  assert.equal(famigliaDellaScheda("sez6:internet"), "macchine");
  const famiglie = famiglieConSchede(ordine);
  assert.deepEqual(
    famiglie.map((f) => f.chiave),
    ["sicurezza", "macchine"],
  );
});

test("ogni blocco del corpo va sotto la sua voce", () => {
  /* Sicurezza: la fisarmonica delle telecamere si riconosce da cosa ha dentro. */
  assert.equal(vistaDelPezzo("sez4", pezzo([], ["#ed-cam-ent"])), "telecamere");
  assert.equal(vistaDelPezzo("sez4", pezzo(["#dm-rilevamenti"])), "telecamere");
  assert.equal(vistaDelPezzo("sez4", pezzo(["#dm-cam-privata"])), "telecamere");
  assert.equal(vistaDelPezzo("sez4", pezzo(["#dm-cam-spenta"])), "telecamere");
  /* Mini PC. */
  assert.equal(vistaDelPezzo("sez6", pezzo(["#dm-macchine-ed"])), "macchine");
  assert.equal(vistaDelPezzo("sez6", pezzo(["#dm-internet-caduto"])), "internet");
  /* Il nome in cima e il «Salva» in fondo si vedono sotto ogni voce. */
  assert.equal(vistaDelPezzo("sez4", pezzo([".dm-alberatura-titolo"])), "tutte");
  assert.equal(vistaDelPezzo("sez6", pezzo([".dm-save-footer"])), "tutte");
});

test("quello che nessuna voce reclama resta alla principale: non sparisce", () => {
  assert.equal(vistaDelPezzo("sez4", pezzo([".un-blocco-nuovo"])), "");
  assert.equal(vistaDelPezzo("sez6", pezzo(["#dm-nodi-editor"])), "");
  /* E un blocco che non sa rispondere non fa cadere niente. */
  assert.equal(vistaDelPezzo("sez4", {}), "");
  assert.equal(vistaDelPezzo("sez4", null), "");
  assert.equal(
    vistaDelPezzo("sez4", {
      e: () => {
        throw new Error("selettore");
      },
    }),
    "",
  );
});

test("il menu a lato: una voce e' una linguetta con lo stesso data-tab", () => {
  const sezione = leggi("sections", "alberatura-del-config-section.js");
  /* Lo stesso `data-tab`: i moduli che chiedono «che scheda e' aperta»
   * continuano a sentirsi rispondere `sez4`. */
  assert.match(sezione, /nodo\.dataset\.tab = scheda;\n\s*nodo\.dataset\.dmVista = voce\.chiave;/);
  /* Una sola accesa. */
  assert.match(
    sezione,
    /nodo\.classList\.toggle\("active", clean\(nodo\.dataset\.dmVista\) === chiave\)/,
  );
  /* Nascosti, non smontati; e con piu' forza dei display scritti addosso. */
  assert.match(sezione, /#editor-modal #ed-body>\[\$\{VISTA_FUORI\}\]\{display:none!important\}/);
  /* Cambiando voce nella stessa scheda non si ridisegna: resta quello che si
   * e' scritto. */
  assert.match(sezione, /state\.restaQui = scheda;/);
  /* Niente osservatori in piu'. */
  assert.doesNotMatch(sezione, /new root\.MutationObserver/);
});

test("chi veste e chi rinomina le linguette conosce le voci", () => {
  const colonna = leggi("sections", "beta4-mobile-polish-section.js");
  assert.match(colonna, /"sez4-telecamere": "telecamere"/);
  assert.match(colonna, /"sez6-macchine": "macchine"/);
  assert.match(colonna, /"sez6-internet": "internet"/);
  const nomi = leggi("sections", "personalization-section.js");
  assert.match(nomi, /:not\(\[data-dm-vista-nome\]\)/);
  /* La ricerca e la guida aprono la voce dove sta la casella. */
  assert.match(
    leggi("sections", "cerca-nel-config-section.js"),
    /root\.dmMostraLaVoceDi\?\.\(riga\)/,
  );
  assert.match(
    leggi("sections", "guida-del-config-section.js"),
    /root\.dmMostraLaVoceDi\?\.\(altrove\)/,
  );
});
