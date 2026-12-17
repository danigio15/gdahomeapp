/* La Salute dal telefono: l'app legge Apple Salute o Health Connect e il
 * ponte scrive i sensori. Solo telefoni intestati, ognuno le sue, nulla nel
 * registro, spegnere e' togliere. */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  IlCorpoDalTelefono,
  SALUTE_MISURE,
  SALUTE_SPEGNI,
  SALUTE_STATO,
  misurePulite,
  radiceDelTelefono,
} from "../src/il-corpo-dal-telefono.js";

const ADESSO = Date.parse("2026-10-29T10:00:00Z");

function prepara({ telefoni = ["tel-marco", "tel-giulia"], diProva = [], utenti = null } = {}) {
  const chiamate = [];
  const righe = [];
  const casa = {
    async api(metodo, percorso, corpo) {
      chiamate.push({ metodo, percorso, corpo });
      return {};
    },
  };
  const registro = {
    info: (r) => righe.push(r),
    attenzione: (r) => righe.push(r),
    errore: (r) => righe.push(r),
  };
  const dispositivi = {
    elenco: () => telefoni.map((id) => ({ id })),
    diProva: (id) => diProva.includes(id),
  };
  const cartella = mkdtempSync(join(tmpdir(), "corpo-"));
  const corpo = new IlCorpoDalTelefono({
    cartella,
    casa,
    dispositivi,
    registro,
    utenti,
    adesso: () => ADESSO,
  });
  return { corpo, chiamate, righe, cartella };
}

const MARCO = { id: "tel-marco", utente: "marco", proprietario: "Marco" };
const MISURE = {
  passi: { valore: 7842, quando: "2026-10-29T09:40:00Z" },
  battito: { valore: 72, quando: "2026-10-29T09:38:00Z" },
  peso: { valore: 78.4, quando: "2026-10-28T07:05:00Z" },
  sonno: { valore: 452, quando: "2026-10-29T06:30:00Z" },
  sistolica: { valore: 124, quando: "2026-10-28T20:10:00Z" },
  diastolica: { valore: 81, quando: "2026-10-28T20:10:00Z" },
};

test("le misure di un telefono intestato diventano sensori col nome della persona", async () => {
  const { corpo, chiamate, righe, cartella } = prepara();
  const r = await corpo.rispondi(
    { id: 1, type: SALUTE_MISURE, persona: "Marco", misure: MISURE },
    { dispositivo: MARCO },
  );
  assert.equal(r.success, true);
  assert.deepEqual(r.result.scritte.sort(), Object.keys(MISURE).sort());
  const radice = radiceDelTelefono("tel-marco");
  const passi = chiamate.find((c) => c.percorso === `states/sensor.${radice}_passi`);
  assert.equal(passi.metodo, "POST");
  assert.equal(passi.corpo.state, "7842");
  assert.equal(passi.corpo.attributes.friendly_name, "Marco Steps");
  assert.equal(passi.corpo.attributes.state_class, "total_increasing");
  assert.equal(passi.corpo.attributes.misurato_il, "2026-10-29T09:40:00.000Z");
  const peso = chiamate.find((c) => c.percorso === `states/sensor.${radice}_peso`);
  assert.equal(peso.corpo.attributes.device_class, "weight");
  assert.equal(peso.corpo.attributes.unit_of_measurement, "kg");
  /* Nel registro: quante, mai cosa ne' di chi. */
  assert.deepEqual(righe, ["salute: arrivate 6 misure da un telefono"]);
  assert.ok(!righe.join(" ").includes("Marco") && !righe.join(" ").includes("7842"));
  /* Il file lo legge solo il ponte. */
  assert.equal(statSync(join(cartella, "il-corpo.json")).mode & 0o777, 0o600);
  assert.ok(readFileSync(join(cartella, "il-corpo.json"), "utf8").includes("tel-marco"));
});

test("un telefono senza utente, o senza filo, non scrive niente", async () => {
  const { corpo, chiamate } = prepara();
  for (const dispositivo of [null, { id: "tel-x", utente: "" }, { id: "", utente: "marco" }]) {
    const r = await corpo.rispondi({ id: 2, type: SALUTE_MISURE, misure: MISURE }, { dispositivo });
    assert.equal(r.success, false);
    assert.equal(r.error.code, "unauthorized");
  }
  assert.equal(chiamate.length, 0);
});

test("ognuno le sue: Giulia non tocca i sensori di Marco", async () => {
  const { corpo, chiamate } = prepara();
  await corpo.rispondi(
    { id: 1, type: SALUTE_MISURE, persona: "Marco", misure: MISURE },
    { dispositivo: MARCO },
  );
  chiamate.length = 0;
  const giulia = { id: "tel-giulia", utente: "giulia" };
  await corpo.rispondi({ id: 2, type: SALUTE_SPEGNI }, { dispositivo: giulia });
  assert.equal(chiamate.length, 0);
  const stato = await corpo.rispondi({ id: 3, type: SALUTE_STATO }, { dispositivo: giulia });
  assert.deepEqual(stato.result, {
    acceso: false,
    premium: true,
    persona: "",
    misure: [],
    aggiornato: 0,
  });
  const mio = await corpo.rispondi({ id: 4, type: SALUTE_STATO }, { dispositivo: MARCO });
  assert.equal(mio.result.acceso, true);
  assert.equal(mio.result.persona, "Marco");
});

test("valori fuori misura, del futuro o vecchi si buttano", () => {
  const pulite = misurePulite(
    {
      passi: { valore: -3, quando: ADESSO },
      battito: { valore: 900, quando: ADESSO },
      peso: { valore: 70, quando: ADESSO + 86_400_000 },
      sonno: { valore: 400, quando: ADESSO - 90 * 86_400_000 },
      ossigeno: { valore: "97", quando: ADESSO },
      inventata: { valore: 1, quando: ADESSO },
    },
    ADESSO,
  );
  assert.deepEqual(Object.keys(pulite), ["ossigeno"]);
});

test("spegnere cancella i sensori da Home Assistant e le misure dal disco", async () => {
  const { corpo, chiamate } = prepara();
  await corpo.rispondi({ id: 1, type: SALUTE_MISURE, misure: MISURE }, { dispositivo: MARCO });
  chiamate.length = 0;
  const r = await corpo.rispondi({ id: 2, type: SALUTE_SPEGNI }, { dispositivo: MARCO });
  assert.equal(r.result.spento, true);
  assert.ok(chiamate.length > 0 && chiamate.every((c) => c.metodo === "DELETE"));
  assert.deepEqual(corpo.telefoni, {});
});

test("una misura tolta dalle scelte sparisce; senza nome si usa il proprietario", async () => {
  const { corpo, chiamate } = prepara();
  await corpo.rispondi({ id: 1, type: SALUTE_MISURE, misure: MISURE }, { dispositivo: MARCO });
  chiamate.length = 0;
  const { sonno, ...senzaSonno } = MISURE;
  await corpo.rispondi({ id: 2, type: SALUTE_MISURE, misure: senzaSonno }, { dispositivo: MARCO });
  const radice = radiceDelTelefono("tel-marco");
  assert.ok(
    chiamate.some((c) => c.metodo === "DELETE" && c.percorso === `states/sensor.${radice}_sonno`),
  );
  assert.equal(
    chiamate.find((c) => c.metodo === "POST").corpo.attributes.friendly_name.split(" ")[0],
    "Marco",
  );
});

test("senza nome dal telefono vale quello dell'utente di Home Assistant, e l'utente si scrive", async () => {
  const utenti = { elenco: async () => [{ id: "marco", nome: "Marco Rossi" }] };
  const { corpo, chiamate } = prepara({ utenti });
  const senzaNome = { id: "tel-marco", utente: "marco" };
  await corpo.rispondi({ id: 1, type: SALUTE_MISURE, misure: MISURE }, { dispositivo: senzaNome });
  const passi = chiamate.find((c) => c.metodo === "POST" && c.percorso.endsWith("_passi"));
  assert.equal(passi.corpo.attributes.friendly_name, "Marco Rossi Steps");
  assert.equal(passi.corpo.attributes.gdahome_persona, "Marco Rossi");
  assert.equal(passi.corpo.attributes.gdahome_utente, "marco");
  /* Home Assistant che non risponde: si torna a «GdAHome», senza cadere. */
  const rotto = prepara({ utenti: { elenco: async () => Promise.reject(new Error("giu'")) } });
  await rotto.corpo.rispondi(
    { id: 1, type: SALUTE_MISURE, misure: MISURE },
    { dispositivo: senzaNome },
  );
  const suo = rotto.chiamate.find((c) => c.metodo === "POST" && c.percorso.endsWith("_passi"));
  assert.equal(suo.corpo.attributes.gdahome_persona, "GdAHome");
  assert.equal(suo.corpo.attributes.gdahome_utente, "marco");
});

test("il giro dei dieci minuti riscrive, e chi non e' piu' della casa perde le sue misure", async () => {
  const { corpo, chiamate } = prepara({ telefoni: ["tel-marco"] });
  await corpo.rispondi({ id: 1, type: SALUTE_MISURE, misure: MISURE }, { dispositivo: MARCO });
  await corpo.rispondi(
    { id: 2, type: SALUTE_MISURE, misure: MISURE },
    { dispositivo: { id: "tel-vecchio", utente: "ospite" } },
  );
  chiamate.length = 0;
  await corpo.rimettiGliStati();
  const vecchio = radiceDelTelefono("tel-vecchio");
  assert.ok(chiamate.some((c) => c.metodo === "DELETE" && c.percorso.includes(vecchio)));
  assert.ok(
    chiamate.some(
      (c) => c.metodo === "POST" && c.percorso.includes(radiceDelTelefono("tel-marco")),
    ),
  );
  assert.deepEqual(Object.keys(corpo.telefoni), ["tel-marco"]);
});

test("e' di GdAHome Premium: senza, niente misure; spegnere si puo' sempre", async () => {
  const { corpo, chiamate } = prepara();
  await corpo.rispondi({ id: 1, type: SALUTE_MISURE, misure: MISURE }, { dispositivo: MARCO });
  corpo.licenze = { attive: true, premium: false };
  chiamate.length = 0;
  const r = await corpo.rispondi(
    { id: 2, type: SALUTE_MISURE, misure: MISURE },
    { dispositivo: MARCO },
  );
  assert.equal(r.success, false);
  assert.equal(r.error.code, "premium-richiesto");
  /* Il giro dei dieci minuti non riscrive. */
  await corpo.rimettiGliStati();
  assert.equal(chiamate.length, 0);
  const stato = await corpo.rispondi({ id: 3, type: SALUTE_STATO }, { dispositivo: MARCO });
  assert.equal(stato.result.premium, false);
  const spento = await corpo.rispondi({ id: 4, type: SALUTE_SPEGNI }, { dispositivo: MARCO });
  assert.equal(spento.result.spento, true);
  assert.ok(chiamate.length > 0 && chiamate.every((c) => c.metodo === "DELETE"));
  /* Col Premium attivo si scrive di nuovo. */
  corpo.licenze = { attive: true, premium: true };
  const ok = await corpo.rispondi(
    { id: 5, type: SALUTE_MISURE, misure: MISURE },
    { dispositivo: MARCO },
  );
  assert.equal(ok.success, true);
});

test("un no si legge nel registro dell'add-on, una volta sola e senza nomi", async () => {
  const { corpo, righe } = prepara();
  const senzaUtente = { id: "tel-x", utente: "" };
  for (let i = 0; i < 3; i++)
    await corpo.rispondi(
      { id: i, type: SALUTE_MISURE, misure: MISURE },
      { dispositivo: senzaUtente },
    );
  corpo.licenze = { attive: true, premium: false };
  for (let i = 0; i < 3; i++)
    await corpo.rispondi(
      { id: i, type: SALUTE_MISURE, persona: "Marco", misure: MISURE },
      { dispositivo: MARCO },
    );
  assert.deepEqual(righe, [
    "salute: misure di un telefono rifiutate, non e' intestato a un utente di Home Assistant (va riabbinato)",
    "salute: misure di un telefono rifiutate, la casa non ha GdAHome Premium",
  ]);
  assert.ok(righe.every((r) => !/marco|tel-/i.test(r)));
});

test("l'anello Attività: distanza, piani, esercizio, ore in piedi, calorie a riposo", async () => {
  /* Quello che Salute mostrava alle 07:53 e la plancia no. */
  const { corpo, chiamate } = prepara();
  const quando = "2026-10-29T09:51:00Z";
  const attivita = {
    distanza: { valore: 0.19, quando },
    piani: { valore: 6, quando },
    esercizio: { valore: 0, quando },
    inPiedi: { valore: 1, quando },
    calorieRiposo: { valore: 678, quando },
  };
  const r = await corpo.rispondi(
    { id: 1, type: SALUTE_MISURE, persona: "Marco", misure: attivita },
    { dispositivo: MARCO },
  );
  assert.deepEqual(r.result.scritte.sort(), Object.keys(attivita).sort());
  const radice = radiceDelTelefono("tel-marco");
  const di = (pezzo) => chiamate.find((c) => c.percorso === `states/sensor.${radice}_${pezzo}`);
  const distanza = di("distanza");
  assert.equal(distanza.corpo.state, "0.19");
  assert.equal(distanza.corpo.attributes.friendly_name, "Marco Walking running distance");
  assert.equal(distanza.corpo.attributes.unit_of_measurement, "km");
  assert.equal(distanza.corpo.attributes.device_class, "distance");
  assert.equal(di("piani").corpo.attributes.friendly_name, "Marco Flights climbed");
  assert.equal(di("esercizio").corpo.attributes.unit_of_measurement, "min");
  assert.equal(di("esercizio").corpo.attributes.device_class, "duration");
  assert.equal(di("in_piedi").corpo.attributes.friendly_name, "Marco Stand hours");
  const riposo = di("calorie_riposo");
  assert.equal(riposo.corpo.attributes.friendly_name, "Marco Basal energy burned");
  for (const c of Object.keys(attivita).map((k) =>
    k.replace(/[A-Z]/g, (x) => `_${x.toLowerCase()}`),
  ))
    assert.equal(di(c).corpo.attributes.state_class, "total_increasing");
});

test("il WHOOP: HRV, respiro, pelle, recupero e sforzo", async () => {
  /* Dall'app WHOOP in Salute, e dall'account WHOOP collegato nell'app. */
  const { corpo, chiamate } = prepara();
  const quando = "2026-10-29T06:40:00Z";
  const dalWhoop = {
    hrv: { valore: 48.2, quando },
    respiro: { valore: 14.6, quando },
    temperaturaPelle: { valore: 33.6, quando },
    recupero: { valore: 78, quando },
    sforzo: { valore: 12.4, quando },
  };
  const r = await corpo.rispondi(
    { id: 1, type: SALUTE_MISURE, persona: "Marco", misure: dalWhoop },
    { dispositivo: MARCO },
  );
  assert.deepEqual(r.result.scritte.sort(), Object.keys(dalWhoop).sort());
  const radice = radiceDelTelefono("tel-marco");
  const di = (pezzo) => chiamate.find((c) => c.percorso === `states/sensor.${radice}_${pezzo}`);
  assert.equal(di("recupero").corpo.state, "78");
  assert.equal(di("recupero").corpo.attributes.friendly_name, "Marco Recovery");
  assert.equal(di("recupero").corpo.attributes.unit_of_measurement, "%");
  assert.equal(di("sforzo").corpo.state, "12.4");
  assert.equal(di("sforzo").corpo.attributes.unit_of_measurement, undefined);
  assert.equal(di("hrv").corpo.attributes.unit_of_measurement, "ms");
  assert.equal(di("temperatura_pelle").corpo.attributes.device_class, "temperature");
  /* Uno sforzo oltre 21 non e' uno sforzo. */
  assert.deepEqual(
    Object.keys(misurePulite({ sforzo: { valore: 30, quando } }, Date.parse(quando))),
    [],
  );
});

test("riabbinato il telefono, i sensori della persona restano gli stessi", async () => {
  /* «Sei tu che hai cancellato qualcosa?»: cancellati i dati dell'app e
   * riabbinato, il telefono e' nuovo per la casa. I sensori no. */
  const telefoni = ["tel-marco"];
  const { corpo, chiamate } = prepara({ telefoni });
  await corpo.rispondi(
    { id: 1, type: SALUTE_MISURE, persona: "Marco", misure: MISURE },
    { dispositivo: MARCO },
  );
  const radice = radiceDelTelefono("tel-marco");
  /* Il telefono vecchio esce dall'elenco, arriva quello nuovo dello stesso
   * utente prima che il giro dei dieci minuti lo veda. */
  telefoni.splice(0, 1, "tel-marco-nuovo");
  chiamate.length = 0;
  const nuovo = { id: "tel-marco-nuovo", utente: "marco", proprietario: "Marco" };
  await corpo.rispondi(
    { id: 2, type: SALUTE_MISURE, persona: "Marco", misure: MISURE },
    { dispositivo: nuovo },
  );
  assert.ok(
    chiamate.some((c) => c.metodo === "POST" && c.percorso === `states/sensor.${radice}_passi`),
    "il telefono nuovo scrive sui sensori di prima",
  );
  /* E il giro dei dieci minuti non li cancella come se fossero del vecchio. */
  chiamate.length = 0;
  await corpo.rimettiGliStati();
  assert.ok(!chiamate.some((c) => c.metodo === "DELETE"), "nessun sensore cancellato");
  assert.ok(chiamate.some((c) => c.percorso === `states/sensor.${radice}_passi`));
});

test("due telefoni vivi della stessa persona hanno ognuno i suoi sensori", async () => {
  const { corpo, chiamate } = prepara({ telefoni: ["tel-marco", "tablet-marco"] });
  await corpo.rispondi(
    { id: 1, type: SALUTE_MISURE, persona: "Marco", misure: MISURE },
    { dispositivo: MARCO },
  );
  const tablet = { id: "tablet-marco", utente: "marco", proprietario: "Marco" };
  chiamate.length = 0;
  await corpo.rispondi(
    { id: 2, type: SALUTE_MISURE, persona: "Marco", misure: MISURE },
    { dispositivo: tablet },
  );
  assert.ok(
    chiamate.some((c) => c.percorso === `states/sensor.${radiceDelTelefono("tablet-marco")}_passi`),
  );
  assert.ok(
    !chiamate.some((c) => c.percorso === `states/sensor.${radiceDelTelefono("tel-marco")}_passi`),
  );
});

/* Chi rivede l'app per Apple o Google entra col codice della casa di prova:
 * la sua Salute nella plancia era una persona che in casa non c'e'. */
test("un telefono della casa di prova si sente dire di si' ma non scrive niente", async () => {
  const { corpo, chiamate, righe } = prepara({
    telefoni: ["tel-marco", "tel-prova"],
    diProva: ["tel-prova"],
  });
  const r = await corpo.rispondi(
    { id: 9, type: SALUTE_MISURE, persona: "Revisore", misure: MISURE },
    { dispositivo: { id: "tel-prova", utente: "revisore" } },
  );
  assert.equal(r.success, true);
  assert.deepEqual(r.result.scritte, []);
  assert.equal(chiamate.filter((c) => c.metodo === "POST").length, 0);
  assert.ok(!JSON.stringify(corpo.telefoni).includes("tel-prova"));
  assert.ok(righe.some((riga) => riga.includes("casa di prova")));
  assert.ok(!righe.join(" ").includes("Revisore"));
});

test("le misure scritte da un telefono di prova escono al giro dopo, quelle di casa restano", async () => {
  const diProva = [];
  const { corpo, chiamate } = prepara({ telefoni: ["tel-marco", "tel-prova"], diProva });
  /* Un ponte di prima: il telefono di prova ha gia' scritto. */
  for (const dispositivo of [MARCO, { id: "tel-prova", utente: "revisore" }]) {
    const r = await corpo.rispondi(
      { id: 10, type: SALUTE_MISURE, persona: "Qualcuno", misure: MISURE },
      { dispositivo },
    );
    assert.equal(r.success, true);
  }
  diProva.push("tel-prova");
  chiamate.length = 0;
  await corpo.rimettiGliStati();
  const radiceProva = radiceDelTelefono("tel-prova");
  const radiceMarco = radiceDelTelefono("tel-marco");
  const tolte = chiamate.filter((c) => c.metodo === "DELETE").map((c) => c.percorso);
  assert.ok(tolte.includes(`states/sensor.${radiceProva}_passi`));
  assert.ok(!tolte.some((p) => p.includes(radiceMarco)));
  const riscritte = chiamate.filter((c) => c.metodo === "POST").map((c) => c.percorso);
  assert.ok(riscritte.includes(`states/sensor.${radiceMarco}_passi`));
  assert.ok(!riscritte.some((p) => p.includes(radiceProva)));
  assert.deepEqual(Object.keys(corpo.telefoni), ["tel-marco"]);
});
