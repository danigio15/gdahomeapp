/* «Salva sezione» aggiunge prima la riga compilata (#698).
 *
 * Nelle schede a righe del Config l'entita' scelta restava nel modulo finche'
 * non si premeva «＋ Aggiungi»: chi premeva il salvataggio in fondo alla scheda
 * salvava l'elenco di prima, e la riga si perdeva senza un avviso. Qui si prova
 * la regola da sola, con una scheda finta: quando si preme, quando no, e come
 * si riconosce una riga che il suo tasto ha rifiutato. */
import assert from "node:assert/strict";
import test from "node:test";
import { aggiungiLeRigheCompilate } from "../src/sections/config-uniformity-section.js";

/* Una scheda con il modulo di una riga: il campo dell'entita' e il suo tasto.
 * `alTocco` dice cosa fa il tasto quando lo si preme. */
function scheda({ campo, funzione, valore, aVista = true, alTocco }) {
  const casella = { value: valore };
  let tocchi = 0;
  const pannello = { getClientRects: () => (aVista ? [{}] : []) };
  const tasto = {
    closest: () => pannello,
    click() {
      tocchi += 1;
      alTocco?.(casella);
    },
  };
  return {
    casella,
    tocchi: () => tocchi,
    querySelector(selettore) {
      if (selettore === `#${campo}`) return casella;
      if (selettore === `[onclick*="${funzione}("]`) return tasto;
      return null;
    },
  };
}

const svuota = (casella) => {
  casella.value = "";
};

test("un'entita' scritta e non aggiunta si aggiunge col suo tasto", () => {
  for (const [campo, funzione, valore] of [
    ["ed-cl-ent", "edAddClima", "climate.condizionatore_di_prova"],
    ["ed-tp-ent", "edTappAdd", "cover.tapparella_di_prova"],
    ["ed-irr-ent", "edIrrAddZone", "switch.zona_di_prova"],
    ["ed-cam-ent", "edAddCamera", "camera.cortile"],
  ]) {
    const finta = scheda({ campo, funzione, valore, alTocco: svuota });
    assert.deepEqual(aggiungiLeRigheCompilate(finta), { aggiunte: 1, ferme: 0 }, campo);
    assert.equal(finta.tocchi(), 1, campo);
  }
});

test("la telecamera si aggiunge anche da un testo incollato col nome accanto", () => {
  /* E' quello che il suo tasto sa leggere (#356): qui non si e' piu' severi. */
  const finta = scheda({
    campo: "ed-cam-ent",
    funzione: "edAddCamera",
    valore: "Cortile camera.cortile",
    alTocco: svuota,
  });
  assert.deepEqual(aggiungiLeRigheCompilate(finta), { aggiunte: 1, ferme: 0 });
  /* Le altre righe restano strette: un testo qualunque non e' un'entita'. */
  const clima = scheda({
    campo: "ed-cl-ent",
    funzione: "edAddClima",
    valore: "Sala climate.condizionatore_di_prova",
    alTocco: svuota,
  });
  assert.deepEqual(aggiungiLeRigheCompilate(clima), { aggiunte: 0, ferme: 0 });
});

test("un campo vuoto, o un'entita' a meta', non e' una riga da aggiungere", () => {
  for (const valore of ["", "   ", "climate", "climate.", "non una entita"]) {
    const finta = scheda({ campo: "ed-cl-ent", funzione: "edAddClima", valore, alTocco: svuota });
    assert.deepEqual(aggiungiLeRigheCompilate(finta), { aggiunte: 0, ferme: 0 }, `«${valore}»`);
    assert.equal(finta.tocchi(), 0, `«${valore}»`);
  }
});

test("un modulo che non e' a vista non si tocca", () => {
  /* La scheda Sicurezza tiene il modulo delle telecamere anche quando mostra
   * l'antifurto: li' nessuno ha compilato niente. */
  const finta = scheda({
    campo: "ed-cam-ent",
    funzione: "edAddCamera",
    valore: "camera.cortile",
    aVista: false,
    alTocco: svuota,
  });
  assert.deepEqual(aggiungiLeRigheCompilate(finta), { aggiunte: 0, ferme: 0 });
  assert.equal(finta.tocchi(), 0);
});

test("una riga che il suo tasto rifiuta resta ferma, e lo si sa", () => {
  /* Manca il nome: il tasto avvisa e lascia tutto com'e'. */
  const finta = scheda({
    campo: "ed-cl-ent",
    funzione: "edAddClima",
    valore: "climate.sconosciuto_di_prova",
  });
  assert.deepEqual(aggiungiLeRigheCompilate(finta), { aggiunte: 0, ferme: 1 });
  assert.equal(finta.tocchi(), 1);
  assert.equal(finta.casella.value, "climate.sconosciuto_di_prova");
});

test("una riga ferma lo ridice al promemoria del salvataggio", () => {
  /* Il promemoria ascolta chi scrive nei campi: la riga rifiutata si
   * ripresenta cosi', con un `input` che risale. */
  const finta = scheda({
    campo: "ed-cl-ent",
    funzione: "edAddClima",
    valore: "climate.sconosciuto_di_prova",
  });
  const eventi = [];
  finta.casella.dispatchEvent = (evento) => eventi.push(`${evento.type}:${evento.bubbles}`);
  aggiungiLeRigheCompilate(finta);
  assert.deepEqual(eventi, ["input:true"]);
});

test("senza scheda non succede niente", () => {
  assert.deepEqual(aggiungiLeRigheCompilate(null), { aggiunte: 0, ferme: 0 });
});
