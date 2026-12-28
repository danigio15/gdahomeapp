/* I prezzi dei distributori vicino a casa (#621): i conti.
 *
 * «Vorrei avere una panoramica dei prezzi dei distributori nelle mie zone.»
 * Quello che deve restare vero: e' spento finche' uno non lo accende; le zone
 * sono quelle di Home Assistant, casa per prima; la classifica e' dal meno
 * caro, col prezzo normale e non con quello speciale.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  CASELLA_DEI_DISTRIBUTORI,
  chiaveDellaDomanda,
  classifica,
  euroScritto,
  giornoScritto,
  ilPrezzo,
  leZone,
  sceltePulite,
  siVedonoConQuestaAuto,
  zoneScelte,
} from "../src/core/i-distributori.js";
import { CONFIG_KEYS } from "../src/core/chiavi-di-configurazione.js";

test("spento di serie, e le scelte storte tornano quelle di serie", () => {
  assert.deepEqual(sceltePulite(null), {
    acceso: false,
    carburante: "benzina",
    km: 5,
    zone: ["zone.home"],
    auto: [],
  });
  assert.deepEqual(
    sceltePulite({
      acceso: "si",
      carburante: "kerosene",
      km: 7,
      zone: ["zone.lavoro", "x", "zone.lavoro"],
    }),
    { acceso: false, carburante: "benzina", km: 5, zone: ["zone.lavoro"], auto: [] },
  );
  assert.deepEqual(sceltePulite({ acceso: true, carburante: "gpl", km: 20, zone: [] }), {
    acceso: true,
    carburante: "gpl",
    km: 20,
    zone: ["zone.home"],
    auto: [],
  });
  /* E' una scelta della casa: viaggia con la configurazione. */
  assert.ok(CONFIG_KEYS.includes(CASELLA_DEI_DISTRIBUTORI));
});

test("con quali auto si vedono: tutte finche' non se ne sceglie qualcuna (#713)", () => {
  /* «Se ho un'auto full elettrica e un'auto a Gasolio, sarebbe possibile
   * farli comparire solo in quella a Gasolio?» */
  const CASA = ["ev-uno", "ev-due"];
  assert.deepEqual(sceltePulite({ auto: [" ev-due ", "ev-due", "", 7, null] }).auto, [
    "ev-due",
    "7",
  ]);
  assert.deepEqual(sceltePulite({ auto: "ev-due" }).auto, []);
  /* Senza scelta: con tutte, com'era. */
  assert.equal(siVedonoConQuestaAuto({}, "ev-uno", CASA), true);
  assert.equal(siVedonoConQuestaAuto({ auto: [] }, "ev-due", CASA), true);
  /* Solo quella a gasolio. */
  const scelte = { auto: ["ev-due"] };
  assert.equal(siVedonoConQuestaAuto(scelte, "ev-due", CASA), true);
  assert.equal(siVedonoConQuestaAuto(scelte, "ev-uno", CASA), false);
  /* L'auto scelta non c'e' piu': i prezzi non spariscono per sempre. */
  assert.equal(siVedonoConQuestaAuto({ auto: ["venduta"] }, "ev-uno", CASA), true);
  /* Una vettura senza chiave, o nessuna vettura in vista: si vedono. */
  assert.equal(siVedonoConQuestaAuto(scelte, "", CASA), true);
  assert.equal(siVedonoConQuestaAuto(scelte, undefined, CASA), true);
});

const STATI = {
  "zone.lavoro": { attributes: { friendly_name: "Ufficio", latitude: 45.2, longitude: 9.3 } },
  "zone.home": { attributes: { friendly_name: "Casa", latitude: 45.0, longitude: 9.0 } },
  "zone.senza_posto": { attributes: { friendly_name: "Boh" } },
  "light.sala": { state: "on", attributes: { latitude: 1, longitude: 1 } },
};

test("le zone sono quelle di Home Assistant, casa per prima", () => {
  assert.deepEqual(
    leZone(STATI).map((zona) => [zona.id, zona.nome]),
    [
      ["zone.home", "Casa"],
      ["zone.lavoro", "Ufficio"],
    ],
  );
  /* Senza `zone.home` fra gli stati, casa e' quella che dice Home Assistant. */
  const senza = leZone({ "zone.lavoro": STATI["zone.lavoro"] }, { latitude: 45.0, longitude: 9.0 });
  assert.deepEqual(
    senza.map((zona) => zona.id),
    ["zone.home", "zone.lavoro"],
  );
  assert.deepEqual(leZone({}, null), []);
  assert.deepEqual(
    zoneScelte({ zone: ["zone.lavoro", "zone.sparita"] }, leZone(STATI)).map((zona) => zona.id),
    ["zone.lavoro"],
  );
  assert.equal(chiaveDellaDomanda(leZone(STATI), 5), "5|45.0000,9.0000;45.2000,9.3000");
});

const UNO = {
  id: "101",
  nome: "Marca Uno",
  km: 0.4,
  punto: 0,
  prezzi: [
    { carburante: "benzina", euro: 1.899, self: false, speciale: false },
    { carburante: "benzina", euro: 1.749, self: true, speciale: false },
    { carburante: "benzina", euro: 1.699, self: true, speciale: true, nome: "Benzina 100 ottani" },
    { carburante: "gasolio", euro: 1.699, self: true, speciale: false },
  ],
};
const DUE = {
  id: "102",
  nome: "Carburanti Due",
  km: 2.1,
  punto: 0,
  prezzi: [{ carburante: "benzina", euro: 1.689, self: true, speciale: false }],
};
const TRE = {
  id: "103",
  nome: "Marca Tre",
  km: 1.0,
  punto: 1,
  prezzi: [{ carburante: "benzina", euro: 1.5, self: true, speciale: false }],
};
const SOLO_SPECIALE = {
  id: "104",
  nome: "Marca Quattro",
  km: 0.2,
  punto: 0,
  prezzi: [
    { carburante: "benzina", euro: 1.6, self: true, speciale: true, nome: "Benzina 100 ottani" },
  ],
};

test("il prezzo e' quello normale piu' basso, non lo speciale", () => {
  assert.deepEqual(ilPrezzo(UNO, "benzina"), {
    euro: 1.749,
    self: true,
    speciale: false,
    nome: "",
    quando: 0,
  });
  assert.equal(ilPrezzo(UNO, "gpl"), null);
  /* Chi ha solo lo speciale lo mostra, ma si sa che e' speciale. */
  assert.equal(ilPrezzo(SOLO_SPECIALE, "benzina").speciale, true);
});

test("la classifica e' dal meno caro, zona per zona", () => {
  const tutti = [UNO, DUE, TRE, SOLO_SPECIALE];
  assert.deepEqual(
    classifica(tutti, "benzina", 0).map((riga) => [riga.id, riga.prezzo.euro]),
    [
      ["102", 1.689],
      ["101", 1.749],
      /* Lo speciale costa meno, ma non e' la stessa benzina: in fondo. */
      ["104", 1.6],
    ],
  );
  assert.deepEqual(
    classifica(tutti, "benzina", 1).map((riga) => riga.id),
    ["103"],
  );
  assert.deepEqual(
    classifica(tutti, "gasolio", 0).map((riga) => riga.id),
    ["101"],
  );
  assert.deepEqual(classifica(null, "benzina", 0), []);
});

test("i numeri si scrivono come sul cartello", () => {
  assert.equal(euroScritto(1.7, "it"), "1,700");
  assert.equal(euroScritto(1.749, "en"), "1.749");
  assert.equal(euroScritto("x"), "");
  assert.equal(giornoScritto("2026-12-27"), "27/12");
  assert.equal(giornoScritto(""), "");
});
