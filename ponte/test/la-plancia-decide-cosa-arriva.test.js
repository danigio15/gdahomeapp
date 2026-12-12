/* «Se creo una plancia per telecamere ad una persona non gli puo' arrivare la
 * notifica elettrodomestici finito.»
 *
 * Un evento arriva a un telefono solo se la sua sezione e' accesa nella
 * plancia di quel telefono: quella che l'app dice di avere aperta, se l'utente
 * la vede, o la prima che vede. Gli allarmi arrivano sempre. All'ospite solo
 * quello che l'invito permette. E l'elenco delle voci che il telefono puo'
 * scegliere, le ricariche dell'auto e il menu dell'app seguono la stessa
 * plancia.
 */

import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { Dispositivi } from "../src/dispositivi.js";
import { Notifiche } from "../src/notifiche.js";
import {
  percheNoPerLaPlancia,
  planciaDelTelefono,
  sezioniSpente,
  vociPerLaPlancia,
} from "../src/sezioni-della-plancia.js";

const UTENTE_A = "a".repeat(32);
const UTENTE_B = "b".repeat(32);
const mezzogiorno = () => new Date(2026, 9, 14, 12, 0, 0).getTime();

const PLANCE = [
  { profilo: "primary", titolo: "Casa", utenti: [UTENTE_A], solo_admin: false },
  { profilo: "telecamere", titolo: "Telecamere", utenti: [], solo_admin: false },
];
const VALORI = {
  primary: {},
  telecamere: {
    cd_sections: JSON.stringify({ appliances: false, ev: false, energy: false, meteo: false }),
  },
};

test("le sezioni spente si leggono da cd_sections, e quello che non e' scritto e' acceso", () => {
  assert.deepEqual([...sezioniSpente({ cd_sections: '{"ev":false,"home":true}' })], ["ev"]);
  assert.deepEqual([...sezioniSpente({ cd_sections: { appliances: false } })], ["appliances"]);
  assert.deepEqual(
    [...sezioniSpente({ dm_dashboard_state: JSON.stringify({ visibility: { meteo: false } }) })],
    ["meteo"],
  );
  assert.equal(sezioniSpente({}).size, 0);
  assert.equal(sezioniSpente({ cd_sections: "rotto{" }).size, 0);
});

test("la plancia del telefono: quella detta se la vede, se no la prima che vede", () => {
  assert.equal(planciaDelTelefono(PLANCE, "telecamere", UTENTE_A, false), "telecamere");
  assert.equal(planciaDelTelefono(PLANCE, "", UTENTE_A, false), "primary");
  /* B non vede la principale: detta o no, gli tocca quella delle telecamere. */
  assert.equal(planciaDelTelefono(PLANCE, "primary", UTENTE_B, false), "telecamere");
  assert.equal(planciaDelTelefono([], "x", UTENTE_B, false), "primary");
  assert.equal(
    planciaDelTelefono([{ profilo: "sua", utenti: [UTENTE_A] }], "", UTENTE_B, false),
    null,
  );
});

test("un evento passa se almeno una sua sezione e' accesa; gli allarmi sempre", () => {
  const spente = new Set(["appliances", "security"]);
  assert.match(percheNoPerLaPlancia({ tipo: "elettrodomestici" }, spente), /appliances/);
  assert.match(percheNoPerLaPlancia({ tipo: "antifurto" }, spente), /security/);
  /* Il campanello sta anche nel citofono, che e' acceso. */
  assert.equal(percheNoPerLaPlancia({ tipo: "campanello" }, spente), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "allarmi" }, spente), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "personalizzata" }, spente), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "viaggi" }, spente), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "elettrodomestici" }, new Set()), "");
});

test("all'ospite solo quello che l'invito permette", () => {
  const senza = { permessi: { antifurto: false, telecamere: false } };
  const conTelecamere = { permessi: { telecamere: true } };
  assert.match(percheNoPerLaPlancia({ tipo: "antifurto" }, new Set(), senza), /antifurto/);
  assert.match(percheNoPerLaPlancia({ tipo: "movimento" }, new Set(), senza), /telecamere/);
  assert.equal(percheNoPerLaPlancia({ tipo: "movimento" }, new Set(), conTelecamere), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "allarmi" }, new Set(), senza), "");
});

test("le voci che la plancia offre", () => {
  const spente = new Set(["appliances"]);
  assert.deepEqual(vociPerLaPlancia(["elettrodomestici", "frigo", "pioggia"], spente), ["pioggia"]);
});

function unBanco() {
  const cartella = mkdtempSync(join(tmpdir(), "la-plancia-decide-"));
  const orologio = { ora: mezzogiorno() };
  const dispositivi = new Dispositivi({ cartella, adesso: () => orologio.ora });
  const a = dispositivi.abbina({ nome: "Telefono A", utente: UTENTE_A });
  const spinte = [];
  const notifiche = new Notifiche({
    cartella,
    dispositivi,
    utenti: {
      elenco: async () => [{ id: UTENTE_A, nome: "Persona 1", amministratore: false }],
      eVivo: async () => true,
    },
    casa: {
      chiedi: async () => [],
      ascolta: async () => () => {},
      immagine: async () => Buffer.from("jpeg"),
    },
    postino: {
      pronto: true,
      spingi: (spinta) => {
        spinte.push(spinta);
        return true;
      },
      mandaLaFoto: async () => "foto-1",
      diIGettoni: () => {},
    },
    licenze: { attive: true, premium: true },
    plance: { elenco: () => PLANCE },
    configurazione: { valori: (profilo) => VALORI[profilo] || {} },
    adesso: () => orologio.ora,
  });
  const chiedi = (detto) => notifiche.rispondi({ id: 1, ...detto }, { dispositivo: a.dispositivo });
  return {
    notifiche,
    spinte,
    chiedi,
    spegni: () => {
      notifiche.ferma();
      rmSync(cartella, { recursive: true, force: true });
    },
  };
}

const evento = (tipo, extra = {}) => ({
  tipo,
  urgenza: "normale",
  chiave: `${tipo}:${Math.random()}`,
  pausa: 0,
  parole: { it: { titolo: `di ${tipo}`, testo: "x" }, en: { titolo: `of ${tipo}`, testo: "x" } },
  azioni: [],
  ...extra,
});

test("con la plancia delle telecamere «elettrodomestico finito» non arriva, l'antifurto si'", async () => {
  const banco = unBanco();
  try {
    await banco.chiedi({
      type: "ponte/notifiche/registra",
      gettone: `g-${"x".repeat(30)}`,
      plancia: "telecamere",
    });
    await banco.chiedi({
      type: "ponte/notifiche/imposta",
      impostazioni: { silenzio: { acceso: false } },
    });
    assert.equal(await banco.notifiche.consegna(evento("elettrodomestici")), 0);
    assert.equal(await banco.notifiche.consegna(evento("antifurto", { urgenza: "urgente" })), 1);

    /* L'elenco delle voci che il telefono puo' scegliere segue la plancia. */
    const stato = await banco.chiedi({ type: "ponte/notifiche/stato" });
    const voci = Object.values(stato.result.categorie).flat();
    assert.ok(!voci.includes("elettrodomestici"));
    assert.ok(voci.includes("antifurto"));
    assert.equal(stato.result.plancia, "telecamere");
    assert.ok(stato.result.sezioniSpente.includes("appliances"));

    /* E le ricariche dell'auto, senza la sezione Auto, non si leggono. */
    const ricariche = await banco.chiedi({ type: "ponte/auto/ricariche-di-casa" });
    assert.deepEqual(ricariche.result?.ricariche ?? [], []);
    assert.equal(ricariche.result?.auto ?? null, null);

    /* Tornato sulla plancia di casa, l'elettrodomestico arriva di nuovo. */
    await banco.chiedi({ type: "ponte/notifiche/imposta", plancia: "primary" });
    assert.equal(await banco.notifiche.consegna(evento("elettrodomestici")), 1);

    /* Un'app di prima non dice la plancia: resta quella detta. Detta vuota
     * («non lo so ancora»): vale la prima che vede. */
    await banco.chiedi({
      type: "ponte/notifiche/registra",
      gettone: `g-${"x".repeat(30)}`,
      plancia: "telecamere",
    });
    await banco.chiedi({ type: "ponte/notifiche/registra", gettone: `g-${"x".repeat(30)}` });
    assert.equal(await banco.notifiche.consegna(evento("elettrodomestici")), 0);
    await banco.chiedi({
      type: "ponte/notifiche/registra",
      gettone: `g-${"x".repeat(30)}`,
      plancia: "",
    });
    assert.equal((await banco.chiedi({ type: "ponte/notifiche/stato" })).result.plancia, "primary");
  } finally {
    banco.spegni();
  }
});
