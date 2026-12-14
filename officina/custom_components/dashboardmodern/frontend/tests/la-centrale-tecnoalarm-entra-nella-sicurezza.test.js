/* «Aggiungi centrale Tecnoalarm», dal Config della Sicurezza.
 *
 * Finita la procedura guidata, la centrale appena collegata entra nella
 * Sicurezza da sola: la centrale se non ce n'era una, un'area accanto se
 * c'era — senza spostare quella in pagina — e mai due volte. Le sue zone le
 * porta lei: i rilevatori fra le zone, i contatti fra gli ingressi, il resto
 * fuori.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { PRIMA_CENTRALE, RIF_CENTRALE, centraliAllarme } from "../src/core/alarm-panel.js";
import {
  conLaCentraleTecnoalarm,
  statoDellaVoceTecnoalarm,
  zoneEIngressi,
} from "../src/core/centrale-tecnoalarm.js";
import { CAMPO_INGRESSI, CAMPO_ZONE } from "../src/core/le-zone-della-centrale.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const sorgente = (percorso) => readFileSync(join(QUI, "..", percorso), "utf8");

const PANNELLO = "alarm_control_panel.tecnoalarm_tp42";
const ZONE = [
  { entity_id: "binary_sensor.tecnoalarm_tp42_porta_ingresso", genere: "ingresso" },
  { entity_id: "binary_sensor.tecnoalarm_tp42_ir_soggiorno", genere: "zona" },
  { entity_id: "binary_sensor.tecnoalarm_tp42_finestra_cucina", genere: "ingresso" },
  { entity_id: "binary_sensor.tecnoalarm_tp42_fumo_cucina", genere: "" },
];

test("le zone vanno fra le zone, i contatti fra gli ingressi, il fumo resta fuori", () => {
  assert.deepEqual(zoneEIngressi(ZONE), {
    [CAMPO_ZONE]: ["binary_sensor.tecnoalarm_tp42_ir_soggiorno"],
    [CAMPO_INGRESSI]: [
      "binary_sensor.tecnoalarm_tp42_porta_ingresso",
      "binary_sensor.tecnoalarm_tp42_finestra_cucina",
    ],
  });
});

test("una casa senza centrale: la Tecnoalarm diventa la centrale", () => {
  const esito = conLaCentraleTecnoalarm({
    lista: centraliAllarme([], {}),
    mappata: "",
    entita: PANNELLO,
    zone: ZONE,
    nome: "Tecnoalarm TP42",
    voce: "01JTECNO",
  });
  assert.equal(esito.nuova, true);
  assert.equal(esito.scelta, PRIMA_CENTRALE);
  assert.deepEqual(esito.righe, [
    {
      id: PRIMA_CENTRALE,
      nome: "",
      caselle: { [RIF_CENTRALE]: PANNELLO },
      [CAMPO_ZONE]: ["binary_sensor.tecnoalarm_tp42_ir_soggiorno"],
      [CAMPO_INGRESSI]: [
        "binary_sensor.tecnoalarm_tp42_porta_ingresso",
        "binary_sensor.tecnoalarm_tp42_finestra_cucina",
      ],
    },
  ]);
});

test("una centrale c'e' gia': la Tecnoalarm arriva accanto, e quella in pagina resta", () => {
  const mappature = { [RIF_CENTRALE]: "alarm_control_panel.vecchia" };
  const esito = conLaCentraleTecnoalarm({
    lista: centraliAllarme([], mappature),
    mappata: "alarm_control_panel.vecchia",
    entita: PANNELLO,
    zone: ZONE,
    nome: "Tecnoalarm TP42",
    voce: "01JTECNOALARMVOCE",
  });
  assert.equal(esito.righe.length, 2);
  assert.equal(esito.righe[0].caselle[RIF_CENTRALE], "alarm_control_panel.vecchia");
  assert.equal(esito.righe[1].caselle[RIF_CENTRALE], PANNELLO);
  assert.equal(esito.righe[1].nome, "Tecnoalarm TP42");
  assert.equal(esito.righe[1].id, `${PRIMA_CENTRALE}-tecnoalarm-larmvoce`);
  assert.equal(esito.scelta, PRIMA_CENTRALE);
});

test("con le aree, si aggiunge in fondo senza cambiare quella in pagina", () => {
  const elenco = [
    { id: "centrale", nome: "Giorno", caselle: { [RIF_CENTRALE]: "alarm_control_panel.giorno" } },
    { id: "centrale-2", nome: "Notte", caselle: { [RIF_CENTRALE]: "alarm_control_panel.notte" } },
  ];
  const mappature = { [RIF_CENTRALE]: "alarm_control_panel.notte" };
  const esito = conLaCentraleTecnoalarm({
    lista: centraliAllarme(elenco, mappature, "centrale-2"),
    mappata: "alarm_control_panel.notte",
    entita: PANNELLO,
    zone: [],
    nome: "Capannone",
    voce: "x",
  });
  assert.deepEqual(
    esito.righe.map((r) => r.nome),
    ["Giorno", "Notte", "Capannone"],
  );
  assert.equal(esito.scelta, "centrale-2");
  /* Senza zone, nessun elenco vuoto scritto. */
  assert.equal(CAMPO_ZONE in esito.righe[2], false);
});

test("gia' in elenco: non si raddoppia, e le zone scelte a mano restano", () => {
  const elenco = [
    {
      id: "centrale",
      nome: "",
      caselle: { [RIF_CENTRALE]: PANNELLO },
      [CAMPO_ZONE]: ["binary_sensor.scelta_a_mano"],
    },
  ];
  const esito = conLaCentraleTecnoalarm({
    lista: centraliAllarme(elenco, { [RIF_CENTRALE]: PANNELLO }),
    mappata: PANNELLO,
    entita: PANNELLO,
    zone: ZONE,
  });
  assert.equal(esito.nuova, false);
  assert.equal(esito.righe.length, 1);
  assert.deepEqual(esito.righe[0][CAMPO_ZONE], ["binary_sensor.scelta_a_mano"]);
});

test("un pannello che non e' un alarm_control_panel non entra", () => {
  assert.equal(conLaCentraleTecnoalarm({ entita: "switch.qualcosa" }), null);
  assert.equal(conLaCentraleTecnoalarm({ entita: "" }), null);
});

test("lo stato di una centrale collegata, in due parole", () => {
  assert.equal(statoDellaVoceTecnoalarm({ stato: "loaded" }), "collegata");
  assert.equal(statoDellaVoceTecnoalarm({ stato: "setup_retry" }), "non-risponde");
  assert.equal(statoDellaVoceTecnoalarm({ stato: "loaded", disattivata: true }), "disattivata");
  assert.equal(statoDellaVoceTecnoalarm({ stato: "setup_error" }), "errore");
});

test("il blocco sta nella scheda Sicurezza e passa dalle porte della sola Tecnoalarm", () => {
  const editor = sorgente("src/sections/centrali-allarme-editor-section.js");
  assert.match(editor, /tecnoalarmMarkup\(\)/);
  assert.match(editor, /clicTecnoalarm\(event\)/);
  const blocco = sorgente("src/sections/centrale-tecnoalarm-section.js");
  assert.match(blocco, /const PREFISSO = "ponte\/tecnoalarm"/);
  assert.match(blocco, /handler: "tecnoalarm"/);
  /* La procedura guidata usa le porte che le si dicono. */
  const procedura = sorgente("src/sections/procedura-guidata-section.js");
  assert.match(procedura, /chiedi\(`\$\{state\.prefisso\}\/passo`/);
  assert.doesNotMatch(procedura, /chiedi\("ponte\/flussi\//);
});
