/* Le moto, coi loro modelli, e il mantenitore di carica (2.0.50).
 *
 * «Nella gestione auto prevedi di gestire anche le moto, con i modelli moto.
 * Inoltre ho una presa smart dove ho collegato il mantenitore di carica della
 * batteria: quindi on/off e potenza.»
 *
 * Qui stanno ferme le cose che si rompono in silenzio: che una marca di moto
 * non prenda il logo di un'automobile per un pezzo del nome, che il catalogo
 * non abbia doppioni, che le soglie del mantenitore dicano «in carica» e «in
 * mantenimento» dove devono, e che due gomme di moto gonfiate diverse — come
 * vuole il libretto — non passino per una gomma sgonfia.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  FORCELLA_DELLE_GOMME,
  FORCELLA_DELLE_GOMME_DI_MOTO,
  comeStannoLeGomme,
  letturaTermica,
} from "../src/core/auto-termica.js";
import {
  CASELLE_DEL_MANTENITORE,
  RIFERIMENTI_DEL_MANTENITORE,
  WATT_A_VUOTO,
  WATT_DI_RICARICA,
  cosaFaIlMantenitore,
  presaAccesa,
  wattDelMantenitore,
} from "../src/core/mantenitore.js";
import {
  MOTO_BRANDS,
  MOTO_MODELS,
  eUnModelloDellaMarca,
  marcaDiMoto,
  modelliDellaMoto,
} from "../src/core/moto-catalog.js";
import { haOggettoWidget, oggettoWidget } from "../src/core/oggetti-widget.js";
import { brandMatch } from "../src/core/personalization-catalog.js";

test("il catalogo delle moto: marche in ordine, modelli senza doppioni", () => {
  assert.ok(MOTO_BRANDS.length >= 25, "poche marche");
  assert.deepEqual(
    [...MOTO_BRANDS],
    [...MOTO_BRANDS].sort((a, b) => a.localeCompare(b, "it")),
  );
  for (const marca of MOTO_BRANDS) {
    const modelli = modelliDellaMoto(marca);
    assert.ok(modelli.length > 0, `${marca} senza modelli`);
    assert.equal(new Set(modelli.map((m) => m.toLowerCase())).size, modelli.length, marca);
    for (const modello of modelli) assert.equal(modello, modello.trim(), `${marca} ${modello}`);
  }
  assert.ok(Object.isFrozen(MOTO_MODELS));
});

test("la marca si riconosce comunque sia scritta, il modello solo nella sua marca", () => {
  assert.equal(marcaDiMoto("zontes"), "Zontes");
  assert.equal(marcaDiMoto("  VESPA "), "Vespa");
  assert.equal(marcaDiMoto("Marca che non c'è"), "");
  assert.equal(marcaDiMoto(""), "");
  assert.ok(modelliDellaMoto("Zontes").includes("368G"));
  assert.ok(eUnModelloDellaMarca("Zontes", "368G"));
  assert.ok(eUnModelloDellaMarca("zontes", "368g"));
  assert.equal(eUnModelloDellaMarca("Vespa", "368G"), false);
  assert.deepEqual(modelliDellaMoto("Marca che non c'è"), []);
});

test("una marca di moto non prende il logo di un'auto per un pezzo del nome", () => {
  /* «Harley-Davidson» contiene «DS», e una volta bastava. */
  assert.equal(brandMatch("Harley-Davidson"), null);
  assert.equal(brandMatch("Zontes"), null);
  /* Le marche delle automobili si riconoscono come prima, anche in una frase. */
  assert.equal(brandMatch("DS")?.name, "DS");
  assert.equal(brandMatch("ds 7")?.name, "DS");
  assert.equal(brandMatch("Fiat 500")?.name, "Fiat");
});

test("il mantenitore: dalla presa e dai watt si capisce cosa fa", () => {
  assert.equal(presaAccesa("on"), true);
  assert.equal(presaAccesa("off"), false);
  assert.equal(presaAccesa("unavailable"), null);
  assert.equal(presaAccesa(undefined), null);

  assert.equal(wattDelMantenitore("12"), 12);
  assert.equal(wattDelMantenitore("1,6"), 1.6);
  assert.equal(wattDelMantenitore("0.012", "kW"), 12);
  assert.equal(wattDelMantenitore("1600", "mW"), 1.6);
  assert.equal(wattDelMantenitore("unavailable"), null);
  assert.equal(wattDelMantenitore(""), null);
  assert.equal(wattDelMantenitore(null), null);

  assert.equal(cosaFaIlMantenitore({ acceso: false, watt: 12 }), "spento");
  assert.equal(cosaFaIlMantenitore({ acceso: true, watt: 12 }), "carica");
  assert.equal(cosaFaIlMantenitore({ acceso: true, watt: WATT_DI_RICARICA }), "carica");
  assert.equal(cosaFaIlMantenitore({ acceso: true, watt: 1.6 }), "mantiene");
  assert.equal(cosaFaIlMantenitore({ acceso: true, watt: WATT_A_VUOTO }), "mantiene");
  assert.equal(cosaFaIlMantenitore({ acceso: true, watt: 0.2 }), "vuoto");
  /* Presa accesa senza contatore: si dice quello che si sa. */
  assert.equal(cosaFaIlMantenitore({ acceso: true, watt: null }), "acceso");
  /* Solo il contatore, senza la presa: zero watt e' «spento». */
  assert.equal(cosaFaIlMantenitore({ acceso: null, watt: 0 }), "spento");
  assert.equal(cosaFaIlMantenitore({ acceso: null, watt: 9 }), "carica");
  /* Niente di niente: la carta non si disegna. */
  assert.equal(cosaFaIlMantenitore({ acceso: null, watt: null }), "");
  assert.equal(cosaFaIlMantenitore(), "");
});

test("le caselle del mantenitore sono due, dell'auto e con le due lingue", () => {
  assert.deepEqual([...RIFERIMENTI_DEL_MANTENITORE], ["dm.ev_mantenitore", "dm.ev_mantenitore_potenza"]);
  for (const voce of CASELLE_DEL_MANTENITORE) {
    assert.ok(voce.ref.startsWith("dm.ev_"));
    assert.ok(voce.it && voce.en && voce.it !== voce.en);
  }
});

/* Le due ruote di una moto, lette come le legge la pagina. */
function gomme(davanti, dietro) {
  const stato = (bar) => ({ state: String(bar), attributes: { unit_of_measurement: "bar" } });
  return letturaTermica(
    {
      "dm.ev_pneumatico_ant_sx": "sensor.gomma_davanti",
      "dm.ev_pneumatico_post_sx": "sensor.gomma_dietro",
    },
    { "sensor.gomma_davanti": stato(davanti), "sensor.gomma_dietro": stato(dietro) },
  );
}
const toni = (esito) => esito.ruote.map((ruota) => ruota.tono);

test("due gomme di moto gonfiate diverse non sono una gomma sgonfia", () => {
  /* Davanti 2,0 e dietro 2,5: e' il libretto, non un difetto. Su un'auto la
   * stessa differenza fra due ruote direbbe «controlla». */
  const perAuto = comeStannoLeGomme(gomme(2.0, 2.5), FORCELLA_DELLE_GOMME);
  assert.deepEqual(toni(perAuto), ["bassa", "bene"]);
  assert.equal(perAuto.verdetto, "attento");
  const perMoto = comeStannoLeGomme(gomme(2.0, 2.5), FORCELLA_DELLE_GOMME_DI_MOTO);
  assert.deepEqual(toni(perMoto), ["bene", "bene"]);
  assert.equal(perMoto.verdetto, "bene");
  /* Una gomma a terra resta una gomma a terra anche su una moto. */
  const aTerra = comeStannoLeGomme(gomme(2.0, 1.0), FORCELLA_DELLE_GOMME_DI_MOTO);
  assert.deepEqual(toni(aTerra), ["bene", "bassa"]);
  assert.equal(aTerra.verdetto, "attento");
});

test("la moto ha il suo disegno, come l'automobile", () => {
  assert.ok(haOggettoWidget("moto"));
  const disegno = oggettoWidget("moto", "🏍️", "prova");
  assert.match(disegno, /<svg/);
  assert.notEqual(disegno, oggettoWidget("ev", "🚗", "prova"));
});
