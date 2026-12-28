/* I prezzi dei distributori vicino a casa (`carburanti.js`, #621).
 *
 * Quello che deve restare vero: gli elenchi del Ministero si scaricano interi
 * — a nessuno si dice dove sta la casa —, al piu' due volte al giorno e solo
 * se qualcuno li chiede; un elenco rotto non butta via quello buono; se la
 * rete non risponde si risponde con quelli di prima; i distributori sono
 * quelli dentro il raggio, coi prezzi veri e senza quelli assurdi o vecchi.
 */

import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  Carburanti,
  carburanteDi,
  distributoriVicini,
  INDIRIZZO_DEGLI_IMPIANTI,
  INDIRIZZO_DEI_PREZZI,
  leggibile,
  quandoComunicato,
  raggioPulito,
} from "../src/carburanti.js";
import { Commissioni } from "../src/commissioni.js";

const ORA = 60 * 60_000;
const ADESSO = Date.UTC(2026, 11, 28, 9, 0, 0);
const ZITTO = { info() {}, attenzione() {}, errore() {} };

/* Due elenchi nel formato di oggi (separatore `|`), con dentro le cose storte
 * che gli elenchi veri hanno: un indirizzo col separatore, un nome con una
 * tabulazione, coordinate a zero, un prezzo assurdo, uno vecchio di mesi. */
const IMPIANTI = [
  "Estrazione del 2026-12-27",
  "idImpianto|Gestore|Bandiera|Tipo Impianto|Nome Impianto|Indirizzo|Comune|Provincia|Latitudine|Longitudine",
  "101|GESTORE UNO SRL|Marca Uno|Stradale|101\tCENTRO|VIA DELLA PROVA 1|COLLE EST|XX|45.0010|9.0010",
  "102|GESTORE DUE SRL|Pompe Bianche|Stradale|CARBURANTI DUE|VIA NORD | ANGOLO VIA SUD 4|COLLE EST|XX|45.0200|9.0000",
  "103|GESTORE TRE SRL|Marca Tre|Autostradale|AREA NORD|AUTOSTRADA KM 12|NORD|XX|45.0300|9.0300",
  "104|GESTORE QUATTRO SRL|Marca Uno|Stradale|LONTANO|VIA LONTANA 9|ALTROVE|YY|46.5000|11.0000",
  "105|GESTORE CINQUE SRL|Marca Uno|Stradale|SENZA POSTO|VIA ZERO|COLLE EST|XX|0|0",
  "106|GESTORE SEI SRL|Marca Sei|Stradale|SENZA PREZZI|VIA MUTA 2|COLLE EST|XX|45.0020|9.0020",
  "",
].join("\n");

const PREZZI = [
  "Estrazione del 2026-12-27",
  "idImpianto|descCarburante|prezzo|isSelf|dtComu",
  "101|Benzina|1.899|0|26/12/2026 08:00:00",
  "101|Benzina|1.749|1|26/12/2026 08:00:00",
  "101|Gasolio|1.699|1|26/12/2026 08:00:00",
  "101|Blue Diesel|1.899|1|26/12/2026 08:00:00",
  "101|HVOlution|1.999|1|26/12/2026 08:00:00",
  "102|Benzina|1.689|1|27/12/2026 07:30:00",
  "102|GPL|0.729|0|27/12/2026 07:30:00",
  "102|Gasolio|17.990|1|27/12/2026 07:30:00",
  "103|Benzina|2.099|1|27/12/2026 06:00:00",
  "103|Metano|1.499|0|01/08/2026 06:00:00",
  "104|Benzina|1.500|1|27/12/2026 06:00:00",
  "",
].join("\n");

const CASA = [{ lat: 45.0, lon: 9.0 }];

test("di che carburante parla una riga", () => {
  assert.deepEqual(carburanteDi("Benzina"), { tipo: "benzina", speciale: false });
  assert.deepEqual(carburanteDi("Blue Super"), { tipo: "benzina", speciale: true });
  assert.deepEqual(carburanteDi("Benzina 100 ottani"), { tipo: "benzina", speciale: true });
  assert.deepEqual(carburanteDi("Gasolio"), { tipo: "gasolio", speciale: false });
  assert.deepEqual(carburanteDi("Hi-Q Diesel"), { tipo: "gasolio", speciale: true });
  assert.deepEqual(carburanteDi("GPL"), { tipo: "gpl", speciale: false });
  assert.deepEqual(carburanteDi("Metano"), { tipo: "metano", speciale: false });
  assert.deepEqual(carburanteDi("L-GNC"), { tipo: "metano", speciale: false });
  /* L'HVO non e' gasolio, il GNL e' per i camion. */
  for (const fuori of ["HVOlution", "Diesel HVO", "Gasolio Bio HVO", "GNL", "", "Altro"])
    assert.equal(carburanteDi(fuori), null, fuori);
});

test("le scritte tutte maiuscole si leggono, le altre restano", () => {
  assert.equal(leggibile("VIA DELLA PROVA 1"), "Via Della Prova 1");
  assert.equal(leggibile("Via già Scritta"), "Via già Scritta");
  assert.equal(leggibile("  A.D.B.  "), "A.D.B.");
  assert.equal(quandoComunicato("26/12/2026 08:00:00"), Date.UTC(2026, 11, 26, 7, 0, 0));
  assert.equal(quandoComunicato("ieri"), null);
  assert.equal(raggioPulito(500), 30);
  assert.equal(raggioPulito("x"), 5);
});

test("i distributori dentro il raggio, coi prezzi veri", () => {
  const trovati = distributoriVicini(IMPIANTI, PREZZI, CASA, 5, { adesso: ADESSO });
  assert.equal(trovati.estratto, "2026-12-27");
  /* 104 e' lontano, 105 non ha un posto, 106 non ha prezzi. */
  assert.deepEqual(
    trovati.distributori.map((d) => d.id),
    ["101", "102", "103"],
  );
  const [uno, due, tre] = trovati.distributori;
  assert.equal(uno.nome, "Marca Uno");
  assert.equal(uno.indirizzo, "Via Della Prova 1");
  assert.equal(uno.comune, "Colle Est");
  assert.equal(uno.km, 0.1);
  assert.equal(uno.punto, 0);
  /* Self e servito restano tutti e due; lo speciale si tiene, segnato;
   * l'HVO no. */
  assert.deepEqual(
    uno.prezzi.map((p) => [p.carburante, p.euro, p.self, p.speciale]),
    [
      ["benzina", 1.899, false, false],
      ["benzina", 1.749, true, false],
      ["gasolio", 1.699, true, false],
      ["gasolio", 1.899, true, true],
    ],
  );
  /* Una pompa bianca si chiama col suo nome, e l'indirizzo col separatore
   * dentro non sposta le coordinate. */
  assert.equal(due.nome, "Carburanti Due");
  assert.equal(due.marca, "");
  assert.equal(due.indirizzo, "Via Nord Angolo Via Sud 4");
  assert.equal(due.lat, 45.02);
  /* Il gasolio a 17 euro e' un refuso: non si mostra. */
  assert.deepEqual(
    due.prezzi.map((p) => p.carburante),
    ["benzina", "gpl"],
  );
  /* In autostrada lo si dice; il metano di agosto non e' piu' un prezzo. */
  assert.equal(tre.autostrada, true);
  assert.deepEqual(
    tre.prezzi.map((p) => p.carburante),
    ["benzina"],
  );
});

test("il separatore di una volta si legge ancora", () => {
  const trovati = distributoriVicini(
    IMPIANTI.replaceAll(" | ", " ").replaceAll("|", ";"),
    PREZZI.replaceAll("|", ";"),
    CASA,
    2,
    { adesso: ADESSO },
  );
  assert.deepEqual(
    trovati.distributori.map((d) => d.id),
    ["101"],
  );
});

test("un elenco che non e' un elenco non da' distributori", () => {
  assert.equal(distributoriVicini("<html>manutenzione</html>", PREZZI, CASA, 5), null);
  assert.equal(distributoriVicini(IMPIANTI, "", CASA, 5), null);
});

function unaRete({ impianti = IMPIANTI, prezzi = PREZZI } = {}) {
  const chieste = [];
  const stato = { impianti, prezzi, giu: false };
  const scarica = async (indirizzo) => {
    chieste.push(indirizzo);
    if (stato.giu) throw new Error("rete");
    const testo = indirizzo === INDIRIZZO_DEGLI_IMPIANTI ? stato.impianti : stato.prezzi;
    return new Response(testo, { status: 200 });
  };
  return { chieste, stato, scarica };
}

test("si scarica tutta l'Italia, una volta, e poi si cerca in casa", async () => {
  const cartella = mkdtempSync(join(tmpdir(), "carburanti-"));
  try {
    const rete = unaRete();
    let ora = ADESSO;
    const carburanti = new Carburanti({
      cartella,
      scarica: rete.scarica,
      adesso: () => ora,
      registro: ZITTO,
    });
    const prima = await carburanti.vicino({ punti: CASA, km: 5 });
    assert.equal(prima.distributori.length, 3);
    assert.equal(prima.estratto, "2026-12-27");
    assert.equal(prima.fonte.licenza, "IODL 2.0");
    /* Le due domande sono uguali per tutti: nell'indirizzo non c'e' la casa. */
    assert.deepEqual(
      [...rete.chieste].sort(),
      [INDIRIZZO_DEGLI_IMPIANTI, INDIRIZZO_DEI_PREZZI].sort(),
    );
    assert.ok(rete.chieste.every((indirizzo) => !/45|9\.0/.test(indirizzo)));
    /* Un'altra zona, un altro raggio, un'ora dopo: niente rete. */
    ora += ORA;
    assert.equal((await carburanti.vicino({ punti: CASA, km: 2 })).distributori.length, 1);
    assert.equal(rete.chieste.length, 2);
    /* Un ponte nuovo sulla stessa cartella li ritrova sul disco. */
    const dopo = new Carburanti({
      cartella,
      scarica: rete.scarica,
      adesso: () => ora,
      registro: ZITTO,
    });
    assert.equal((await dopo.vicino({ punti: CASA, km: 5 })).distributori.length, 3);
    assert.equal(rete.chieste.length, 2);
    /* Mezza giornata dopo si riscarica — e intanto risponde coi vecchi. */
    ora += 12 * ORA;
    rete.stato.prezzi = PREZZI.replace("102|Benzina|1.689", "102|Benzina|1.659").replace(
      "Estrazione del 2026-12-27",
      "Estrazione del 2026-12-28",
    );
    await dopo.vicino({ punti: CASA, km: 5 });
    await dopo._inCorso;
    assert.equal(rete.chieste.length, 4);
    const nuovi = await dopo.vicino({ punti: CASA, km: 5 });
    assert.equal(nuovi.estratto, "2026-12-28");
    assert.equal(nuovi.distributori[1].prezzi[0].euro, 1.659);
    assert.deepEqual(readdirSync(cartella).sort(), ["impianti.csv", "prezzi.csv", "segno.json"]);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("un elenco rotto non butta via quello buono, e la rete giu' non ferma niente", async () => {
  const cartella = mkdtempSync(join(tmpdir(), "carburanti-"));
  try {
    const rete = unaRete();
    let ora = ADESSO;
    const carburanti = new Carburanti({
      cartella,
      scarica: rete.scarica,
      adesso: () => ora,
      registro: ZITTO,
    });
    assert.equal((await carburanti.vicino({ punti: CASA, km: 5 })).distributori.length, 3);
    ora += 13 * ORA;
    rete.stato.prezzi = "<html>manutenzione</html>";
    await carburanti.vicino({ punti: CASA, km: 5 });
    await carburanti._inCorso;
    assert.equal((await carburanti.vicino({ punti: CASA, km: 5 })).distributori.length, 3);
    /* Non si riprova a ogni domanda: fra un'ora. */
    const fin = rete.chieste.length;
    await carburanti.vicino({ punti: CASA, km: 5 });
    assert.equal(rete.chieste.length, fin);
    ora += ORA + 1;
    rete.stato.giu = true;
    await carburanti.vicino({ punti: CASA, km: 5 });
    await carburanti._inCorso;
    assert.equal((await carburanti.vicino({ punti: CASA, km: 5 })).distributori.length, 3);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("senza elenchi e senza rete non c'e' niente da dire", async () => {
  const cartella = mkdtempSync(join(tmpdir(), "carburanti-"));
  try {
    const rete = unaRete();
    rete.stato.giu = true;
    const carburanti = new Carburanti({
      cartella,
      scarica: rete.scarica,
      adesso: () => ADESSO,
      registro: ZITTO,
    });
    assert.equal(await carburanti.vicino({ punti: CASA, km: 5 }), null);
    /* E senza un posto non si scarica nemmeno. */
    const vuota = unaRete();
    const senzaPosto = new Carburanti({
      cartella,
      scarica: vuota.scarica,
      adesso: () => ADESSO,
      registro: ZITTO,
    });
    assert.deepEqual((await senzaPosto.vicino({ punti: [{ lat: "x" }] })).distributori, []);
    assert.equal(vuota.chieste.length, 0);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("il comando ponte/carburanti/vicino passa dalle commissioni, per chi e' entrato", async () => {
  const cartella = mkdtempSync(join(tmpdir(), "carburanti-"));
  try {
    const rete = unaRete();
    const con = new Commissioni({
      registro: ZITTO,
      carburanti: new Carburanti({
        cartella,
        scarica: rete.scarica,
        adesso: () => ADESSO,
        registro: ZITTO,
      }),
    });
    const domanda = { id: 1, type: "ponte/carburanti/vicino", punti: CASA, km: 5 };
    assert.equal(con.riconosce(domanda), true);
    const no = await con.rispondi(domanda, { chiChiede: "" });
    assert.equal(no.success, false);
    assert.equal(no.error.code, "unauthorized");
    assert.equal(rete.chieste.length, 0);
    const si = await con.rispondi(domanda, { chiChiede: "utente-di-prova" });
    assert.equal(si.success, true);
    assert.equal(si.result.distributori.length, 3);
    const senza = new Commissioni({ registro: ZITTO });
    assert.equal(
      (await senza.rispondi(domanda, { chiChiede: "utente-di-prova" })).error.code,
      "unknown_command",
    );
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});
