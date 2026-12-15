/* Quando la centrale dice di no: perche', e cosa si puo' fare.
 *
 * «Se imposto la centrale Tecnoalarm non mi fa inserire l'antifurto.» Il tasto
 * mandava il servizio e non ascoltava la risposta: una zona aperta, un codice
 * sbagliato, la centrale che non risponde restavano dentro Home Assistant.
 * Qui si prova la lettura del no e il passo dopo, per le zone aperte.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  GENERI_DEL_RIFIUTO,
  MODO_DEL_SERVIZIO,
  comandoCheEsclude,
  leggiIlRifiuto,
} from "../src/core/il-rifiuto-della-centrale.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const leggi = (...pezzi) => readFileSync(join(QUI, "..", "src", ...pezzi), "utf8");

const delLaTecnoalarm = (chiave, segnaposto = {}, message = "no") => ({
  message,
  code: "home_assistant_error",
  chiave,
  dominio: "tecnoalarm",
  segnaposto,
});

test("le zone aperte: quali, e di che programma", () => {
  const rifiuto = leggiIlRifiuto(
    delLaTecnoalarm("zone_aperte", { programma: "Totale", zone: "Finestra cucina, IR soggiorno" }),
  );
  assert.equal(rifiuto.genere, "zone_aperte");
  assert.equal(rifiuto.zone, "Finestra cucina, IR soggiorno");
  assert.equal(rifiuto.programma, "Totale");
  assert.equal(rifiuto.tecnoalarm, true);
});

test("gli altri no della Tecnoalarm hanno ciascuno il suo genere", () => {
  assert.equal(leggiIlRifiuto(delLaTecnoalarm("codice_sbagliato")).genere, "codice");
  const rifiutato = leggiIlRifiuto(delLaTecnoalarm("comando_rifiutato", { errore: "0x21" }));
  assert.deepEqual([rifiutato.genere, rifiutato.dettaglio], ["rifiutato", "0x21"]);
  const lontana = leggiIlRifiuto(delLaTecnoalarm("centrale_irraggiungibile", { errore: "tempo" }));
  assert.deepEqual([lontana.genere, lontana.dettaglio], ["irraggiungibile", "tempo"]);
});

test("senza risposta e' muta: il tempo scaduto o la presa caduta", () => {
  for (const parola of ["timeout", "socket", "msgId"]) {
    const rifiuto = leggiIlRifiuto(new Error(parola));
    assert.equal(rifiuto.genere, "muta", parola);
    assert.equal(rifiuto.testo, "", parola);
  }
  /* Ma se Home Assistant ha risposto con quella parola, e' una risposta. */
  assert.equal(
    leggiIlRifiuto({ message: "timeout", code: "home_assistant_error" }).genere,
    "altro",
  );
});

test("il servizio che non c'e' ancora chiede il riavvio", () => {
  assert.equal(leggiIlRifiuto({ message: "x", code: "not_found" }).genere, "riavvio");
  assert.equal(leggiIlRifiuto({ message: "x", chiave: "service_not_found" }).genere, "riavvio");
});

test("le altre centrali: il codice sbagliato si riconosce, il resto si ridice com'e'", () => {
  assert.equal(leggiIlRifiuto({ message: "x", chiave: "invalid_code" }).genere, "codice");
  assert.equal(leggiIlRifiuto({ message: "Invalid alarm code provided" }).genere, "codice");
  const altro = leggiIlRifiuto({ message: "Partition not ready", code: "home_assistant_error" });
  assert.deepEqual([altro.genere, altro.testo], ["altro", "Partition not ready"]);
  /* Una chiave uguale di un'altra integrazione non e' della Tecnoalarm. */
  const estranea = leggiIlRifiuto({ message: "boh", chiave: "zone_aperte", dominio: "altra" });
  assert.deepEqual([estranea.genere, estranea.tecnoalarm], ["altro", false]);
  /* E niente cade se non arriva niente. */
  assert.equal(leggiIlRifiuto(null).genere, "altro");
  for (const genere of ["zone_aperte", "codice", "muta", "riavvio", "altro"])
    assert.ok(GENERI_DEL_RIFIUTO.includes(genere), genere);
});

test("escludere le zone aperte: solo Tecnoalarm, solo Fuori, Casa e Notte", () => {
  const rifiuto = leggiIlRifiuto(delLaTecnoalarm("zone_aperte", { zone: "Finestra cucina" }));
  const entita = "alarm_control_panel.centrale_di_prova";
  assert.deepEqual(comandoCheEsclude({ entita, servizio: "alarm_arm_away", rifiuto }), {
    domain: "tecnoalarm",
    service: "inserisci",
    data: { entity_id: entita, modo: "fuori", escludi_aperte: true },
  });
  const colCodice = comandoCheEsclude({
    entita,
    servizio: "alarm_arm_night",
    codice: " 1234 ",
    rifiuto,
  });
  assert.deepEqual(colCodice.data, {
    entity_id: entita,
    modo: "notte",
    escludi_aperte: true,
    code: "1234",
  });
  assert.equal(MODO_DEL_SERVIZIO.alarm_arm_home, "casa");
  assert.equal(comandoCheEsclude({ entita, servizio: "alarm_arm_vacation", rifiuto }), null);
  assert.equal(comandoCheEsclude({ entita, servizio: "alarm_disarm", rifiuto }), null);
  assert.equal(
    comandoCheEsclude({ entita: "switch.presa_nas", servizio: "alarm_arm_away", rifiuto }),
    null,
  );
  const dAltri = leggiIlRifiuto({ message: "open", chiave: "zone_aperte", dominio: "altra" });
  assert.equal(comandoCheEsclude({ entita, servizio: "alarm_arm_away", rifiuto: dAltri }), null);
  assert.equal(comandoCheEsclude({ entita, servizio: "alarm_arm_away" }), null);
});

test("le centrali delle altre marche dicono di no con le stesse chiavi", () => {
  const delleAltre = (chiave, segnaposto = {}) => ({
    message: "no",
    code: "home_assistant_error",
    chiave,
    dominio: "gdahome_antifurto",
    segnaposto,
  });
  const entita = "alarm_control_panel.centrale_di_prova";
  /* Una marca che le zone le sa escludere: lo stesso passo dopo, col suo
   * servizio. */
  const cheEsclude = leggiIlRifiuto(delleAltre("zone_aperte", { zone: "Finestra cucina" }));
  assert.deepEqual(
    [cheEsclude.genere, cheEsclude.zone, cheEsclude.esclude, cheEsclude.tecnoalarm],
    ["zone_aperte", "Finestra cucina", true, false],
  );
  assert.deepEqual(comandoCheEsclude({ entita, servizio: "alarm_arm_home", rifiuto: cheEsclude }), {
    domain: "gdahome_antifurto",
    service: "inserisci",
    data: { entity_id: entita, modo: "casa", escludi_aperte: true },
  });
  /* Una che non lo sa fare: le zone si dicono, ma non c'e' niente da proporre. */
  const eBasta = leggiIlRifiuto(
    delleAltre("zone_aperte_e_basta", { programma: "Casa", zone: "IR soggiorno" }),
  );
  assert.deepEqual(
    [eBasta.genere, eBasta.zone, eBasta.programma, eBasta.esclude],
    ["zone_aperte", "IR soggiorno", "Casa", false],
  );
  assert.equal(comandoCheEsclude({ entita, servizio: "alarm_arm_away", rifiuto: eBasta }), null);
  /* Gli altri no. */
  assert.equal(leggiIlRifiuto(delleAltre("codice_sbagliato")).genere, "codice");
  assert.equal(
    leggiIlRifiuto(delleAltre("comando_rifiutato", { errore: "HTTP 409" })).dettaglio,
    "HTTP 409",
  );
  assert.equal(leggiIlRifiuto(delleAltre("centrale_irraggiungibile")).genere, "irraggiungibile");
  /* La Tecnoalarm resta quella di prima. */
  const tecno = leggiIlRifiuto(delLaTecnoalarm("zone_aperte", { zone: "Finestra cucina" }));
  assert.deepEqual([tecno.esclude, tecno.dominio], [true, "tecnoalarm"]);
});

test("chi chiede a Home Assistant riceve anche la chiave e i pezzi del no", () => {
  const shared = leggi("sections", "shared.js");
  assert.match(shared, /errore\.chiave = chiave/);
  assert.match(shared, /translation_placeholders/);
});

test("il tasto dell'antifurto ascolta la risposta della centrale", () => {
  const sezione = leggi("sections", "security-showcase-section.js");
  assert.match(sezione, /function agganciaIlNoDellaCentrale\(\)/);
  assert.match(sezione, /chiediAHomeAssistant\(\{ type: "call_service", \.\.\.richiesta \}/);
  /* Agganciato tutte e due le volte che la sezione si installa. */
  assert.equal(sezione.match(/^\s+agganciaIlNoDellaCentrale\(\);$/gm)?.length, 2);
});
