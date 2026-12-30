/* «Cerca di fare integrazione direttamente per questi prodotti.»
 *
 * L'integrazione dei processori audio da' tre entita' per canale (cursore,
 * muto, strumento). Qui si prova il pezzo che le mette nel mixer del pannello
 * a muro da sole: dalle chiavi che dice il ponte ai gruppi «Ingressi» e
 * «Uscite», senza doppioni e senza passare i limiti del mixer. */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CANALI_PER_GRUPPO,
  GRUPPI_AL_MASSIMO,
  PRESET_AL_MASSIMO,
  gruppiDelProcessore,
  letturaDelCanale,
  mixerColProcessore,
  muroPulito,
} from "../src/core/plancia-a-muro.js";

/* Quello che dice il ponte di un processore con `quanti` ingressi e `uscite` uscite. */
function unProcessore({ ingressi = 4, uscite = 4, voce = "e1", nome = "processore" } = {}) {
  const entita = [];
  const canale = (genere, numero, posto, c) => {
    const chiave = `${posto.toString(16)}_${c.toString(16)}`;
    const base = `${nome}_${genere}_${numero}`;
    const detto = `${genere === "ingresso" ? "Ingresso" : "Uscita"} ${numero}`;
    entita.push(
      { voce, entity_id: `switch.${base}_muto`, chiave: `muto_${chiave}`, nome: `${detto} muto` },
      { voce, entity_id: `number.${base}`, chiave: `volume_${chiave}`, nome: detto },
      {
        voce,
        entity_id: `sensor.${base}_segnale`,
        chiave: `segnale_${chiave}`,
        nome: `${detto} segnale`,
      },
    );
  };
  for (let n = 1; n <= uscite; n += 1)
    canale("uscita", n, 1 + Math.floor((n - 1) / 4), ((n - 1) % 4) + 1);
  for (let n = 1; n <= ingressi; n += 1)
    canale("ingresso", n, 3 + Math.floor((n - 1) / 4), ((n - 1) % 4) + 1);
  return entita;
}

test("il processore piccolo: quattro ingressi e quattro uscite, ognuno col suo muto e il suo strumento", () => {
  const { gruppi, preset } = gruppiDelProcessore(unProcessore());
  assert.deepEqual(
    gruppi.map((g) => [g.nome, g.canali.length]),
    [
      ["Ingressi", 4],
      ["Uscite", 4],
    ],
  );
  assert.deepEqual(gruppi[0].canali[0], {
    entita: "number.processore_ingresso_1",
    nome: "Ingresso 1",
    muto: "switch.processore_ingresso_1_muto",
    letto: "sensor.processore_ingresso_1_segnale",
  });
  assert.deepEqual(
    gruppi[1].canali.map((c) => c.entita),
    [1, 2, 3, 4].map((n) => `number.processore_uscita_${n}`),
  );
  assert.deepEqual(preset, []);
});

test("il processore grande: dodici ingressi in ordine, su due gruppi", () => {
  const { gruppi } = gruppiDelProcessore(unProcessore({ ingressi: 12, uscite: 8 }), {
    ingressi: "Inputs",
    uscite: "Outputs",
  });
  assert.deepEqual(
    gruppi.map((g) => [g.nome, g.canali.length]),
    [
      ["Inputs", CANALI_PER_GRUPPO],
      ["Inputs 2", 4],
      ["Outputs", 8],
    ],
  );
  assert.deepEqual(
    [...gruppi[0].canali, ...gruppi[1].canali].map((c) => c.nome),
    Array.from({ length: 12 }, (_, k) => `Ingresso ${k + 1}`),
  );
});

test("i moduli, i gruppi e i canali in piu' vanno fra gli altri; i preset diventano tasti", () => {
  const { gruppi, preset } = gruppiDelProcessore([
    ...unProcessore({ ingressi: 1, uscite: 0 }),
    {
      voce: "e1",
      entity_id: "number.processore_gain_1",
      chiave: "modulo_gain_1_livello",
      nome: "Gain 1",
    },
    {
      voce: "e1",
      entity_id: "switch.processore_gain_1_muto",
      chiave: "modulo_gain_1_muto",
      nome: "Gain 1 muto",
    },
    {
      voce: "e1",
      entity_id: "number.processore_platea",
      chiave: "gruppo_1_livello",
      nome: "Platea",
    },
    {
      voce: "e1",
      entity_id: "switch.processore_platea_muto",
      chiave: "gruppo_1_muto",
      nome: "Platea muto",
    },
    {
      voce: "e1",
      entity_id: "number.processore_radiomicrofono",
      chiave: "volume_7_1",
      nome: "Radiomicrofono",
    },
    {
      voce: "e1",
      entity_id: "switch.processore_radiomicrofono_muto",
      chiave: "muto_7_1",
      nome: "",
    },
    { voce: "e1", entity_id: "button.processore_riunione", chiave: "scena_1", nome: "Riunione" },
    {
      voce: "e1",
      entity_id: "sensor.processore_preset_attivo",
      chiave: "scena_attiva",
      nome: "Preset attivo",
    },
    {
      voce: "e1",
      entity_id: "select.processore_selettore_1",
      chiave: "modulo_selettore_1_sorgente",
      nome: "",
    },
    { voce: "e1", entity_id: "", chiave: "volume_3_2" },
    null,
  ]);
  assert.deepEqual(
    gruppi.map((g) => g.nome),
    ["Ingressi", "Altri"],
  );
  assert.deepEqual(gruppi[1].canali, [
    {
      entita: "number.processore_radiomicrofono",
      nome: "Radiomicrofono",
      muto: "switch.processore_radiomicrofono_muto",
      letto: "",
    },
    {
      entita: "number.processore_gain_1",
      nome: "Gain 1",
      muto: "switch.processore_gain_1_muto",
      letto: "",
    },
    {
      entita: "number.processore_platea",
      nome: "Platea",
      muto: "switch.processore_platea_muto",
      letto: "",
    },
  ]);
  assert.deepEqual(preset, [{ entita: "button.processore_riunione", nome: "Riunione" }]);
});

test("due processori non si scambiano i muti", () => {
  const { gruppi } = gruppiDelProcessore([
    ...unProcessore({ ingressi: 1, uscite: 0, voce: "e1", nome: "palco" }),
    ...unProcessore({ ingressi: 1, uscite: 0, voce: "e2", nome: "regia" }),
  ]);
  assert.deepEqual(
    gruppi[0].canali.map((c) => [c.entita, c.muto]),
    [
      ["number.palco_ingresso_1", "switch.palco_ingresso_1_muto"],
      ["number.regia_ingresso_1", "switch.regia_ingresso_1_muto"],
    ],
  );
});

test("nel mixer vanno in fondo, senza toccare quello che c'e' e senza doppioni", () => {
  const prima = {
    gruppi: [
      {
        nome: "Microfoni",
        colore: "",
        canali: [{ entita: "number.processore_ingresso_1", nome: "Leggio", muto: "", letto: "" }],
      },
    ],
    master: { entita: "number.processore_uscita_1" },
    preset: [{ entita: "scene.solo_parlato", nome: "Solo parlato" }],
  };
  const copia = structuredClone(prima);
  const fatto = mixerColProcessore(prima, [
    ...unProcessore(),
    { voce: "e1", entity_id: "button.processore_riunione", chiave: "scena_1", nome: "Riunione" },
  ]);
  assert.deepEqual(prima, copia);
  assert.equal(fatto.aggiunti, 6);
  assert.equal(fatto.fuori, 0);
  assert.equal(fatto.preset, 1);
  assert.deepEqual(
    fatto.mixer.gruppi.map((g) => [g.nome, g.canali.map((c) => c.nome)]),
    [
      ["Microfoni", ["Leggio"]],
      ["Ingressi", ["Ingresso 2", "Ingresso 3", "Ingresso 4"]],
      ["Uscite", ["Uscita 2", "Uscita 3", "Uscita 4"]],
    ],
  );
  assert.deepEqual(
    fatto.mixer.preset.map((p) => p.entita),
    ["scene.solo_parlato", "button.processore_riunione"],
  );
  /* La seconda volta non c'e' piu' niente da portare. */
  const ancora = mixerColProcessore(fatto.mixer, unProcessore());
  assert.equal(ancora.aggiunti, 0);
  assert.equal(ancora.mixer.gruppi.length, 3);
});

test("quello che non ci sta resta fuori, e lo si dice", () => {
  const pieno = {
    gruppi: Array.from({ length: GRUPPI_AL_MASSIMO - 1 }, (_, k) => ({
      nome: `G${k}`,
      canali: [{ entita: `input_number.altro_${k}` }],
    })),
    preset: Array.from({ length: PRESET_AL_MASSIMO }, (_, k) => ({
      entita: `scene.s_${k}`,
      nome: `S${k}`,
    })),
  };
  const fatto = mixerColProcessore(pieno, [
    ...unProcessore(),
    { voce: "e1", entity_id: "button.processore_riunione", chiave: "scena_1", nome: "Riunione" },
  ]);
  assert.equal(fatto.mixer.gruppi.length, GRUPPI_AL_MASSIMO);
  assert.equal(fatto.aggiunti, 4);
  assert.equal(fatto.fuori, 4);
  assert.equal(fatto.preset, 0);
});

test("il muro tiene i canali portati, e li legge in dB col loro strumento", () => {
  const { mixer } = mixerColProcessore({}, unProcessore());
  const muro = muroPulito({
    pagine: [{ id: "p1", nome: "Mixer", modello: "mixer", mixer }],
  });
  const canale = muro.pagine[0].mixer.gruppi[0].canali[0];
  assert.equal(canale.entita, "number.processore_ingresso_1");
  assert.equal(canale.muto, "switch.processore_ingresso_1_muto");
  assert.equal(canale.letto, "sensor.processore_ingresso_1_segnale");
  /* Gli stati sono quelli che l'integrazione scrive: dB da -60 a +12, il
   * segnale in dBFS con la sua scala negli attributi. */
  const lettura = letturaDelCanale(canale, {
    "number.processore_ingresso_1": {
      state: "-24.0",
      attributes: { min: -60, max: 12, step: 0.5, unit_of_measurement: "dB" },
    },
    "switch.processore_ingresso_1_muto": { state: "on", attributes: {} },
    "sensor.processore_ingresso_1_segnale": {
      state: "-30.0",
      attributes: { min: -60, max: 0, unit_of_measurement: "dBFS" },
    },
  });
  assert.equal(lettura.valore, -24);
  assert.equal(lettura.posizione, 0.5);
  assert.equal(lettura.mutato, true);
  assert.equal(lettura.misura.valore, -30);
  assert.equal(lettura.misura.posizione, 0.5);
  /* Un'uscita analogica misura in dBu, da -35 a +25. */
  const uscita = letturaDelCanale(muro.pagine[0].mixer.gruppi[1].canali[0], {
    "number.processore_uscita_1": {
      state: "0.0",
      attributes: { min: -60, max: 12, unit_of_measurement: "dB" },
    },
    "sensor.processore_uscita_1_segnale": {
      state: "10.0",
      attributes: { min: -35, max: 25, unit_of_measurement: "dBu" },
    },
  });
  assert.equal(uscita.misura.posizione, 0.75);
});
