/* «Se creo una plancia per telecamere ad una persona non gli puo' arrivare la
 * notifica elettrodomestici finito.»
 *
 * Un evento arriva a un telefono solo se la sua sezione e' accesa nella
 * plancia di quel telefono: quella che l'app dice di avere aperta, se l'utente
 * la vede, o la prima che vede. Gli allarmi seguono la plancia anche loro
 * (`le-notifiche-della-casa-intera.test.js`). All'ospite solo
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
  haLAntifurto,
  percheNoPerLaPlancia,
  planciaDelTelefono,
  quelloCheNonHa,
  sezioniSpente,
  vociPerLaPlancia,
} from "../src/sezioni-della-plancia.js";

const UTENTE_A = "a".repeat(32);
const UTENTE_B = "b".repeat(32);
const mezzogiorno = () => new Date(2026, 9, 14, 12, 0, 0).getTime();

const PLANCE = [
  { profilo: "primary", titolo: "Casa", utenti: [UTENTE_A], solo_admin: false },
  { profilo: "telecamere", titolo: "Telecamere", utenti: [], solo_admin: false },
  { profilo: "guardia", titolo: "Guardia", utenti: [], solo_admin: false },
  { profilo: "occhio", titolo: "A colpo d'occhio", utenti: [], solo_admin: false },
];
const SENZA_IL_RESTO = { appliances: false, ev: false, energy: false, meteo: false };
const CENTRALE = "alarm_control_panel.casa";
const VALORI = {
  primary: {},
  /* La Sicurezza accesa, e dentro solo le telecamere: nessuna centrale. */
  telecamere: {
    cd_sections: JSON.stringify(SENZA_IL_RESTO),
    cd_cameras: JSON.stringify([{ entity: "camera.ingresso" }]),
  },
  /* La stessa, con la centrale scelta e un suo rivelatore. */
  guardia: {
    cd_sections: JSON.stringify(SENZA_IL_RESTO),
    cd_cameras: JSON.stringify([{ entity: "camera.ingresso" }]),
    cd_entity_overrides: JSON.stringify({
      "dm.security_centrale_allarme": CENTRALE,
      "dm.security_rivelatore_1": "binary_sensor.sirena",
    }),
  },
  /* Un colpo d'occhio nato dalla principale: le sezioni tutte accese, com'erano
   * la', e due riquadri soli. */
  occhio: {
    cd_occhio: JSON.stringify({
      attiva: true,
      riquadri: [
        { id: "r1", tipo: "telecamere" },
        { id: "r2", tipo: "apri", entita: "cover.cancello" },
      ],
      telecamere: [{ entita: "camera.ingresso" }],
    }),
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

test("un evento passa se almeno una sua sezione e' accesa; gli allarmi alla plancia di casa sempre", () => {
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

test("l'antifurto c'e' se la plancia ha una centrale, dei tasti suoi o lo «scattato»", () => {
  assert.equal(haLAntifurto({}), false);
  assert.equal(haLAntifurto(VALORI.telecamere), false);
  assert.equal(haLAntifurto(VALORI.guardia), true);
  assert.equal(
    haLAntifurto({
      cd_centrali: JSON.stringify([{ caselle: { "dm.security_centrale_allarme": CENTRALE } }]),
    }),
    true,
  );
  assert.equal(
    haLAntifurto({
      dm_dashboard_state: JSON.stringify({
        sections: { entityOverrides: { "dm.security_centrale_allarme": CENTRALE } },
      }),
    }),
    true,
  );
  assert.equal(
    haLAntifurto({
      cd_antifurto_su_misura: JSON.stringify([{ id: "m1", nome: "Notte", entita: "script.notte" }]),
    }),
    true,
  );
  assert.equal(
    haLAntifurto({ cd_antifurto_scattato: JSON.stringify({ entita: "binary_sensor.sirena" }) }),
    true,
  );
  /* Una casella che non nomina una centrale non e' una centrale. */
  assert.equal(
    haLAntifurto({ cd_entity_overrides: { "dm.security_centrale_allarme": "dm.unmapped" } }),
    false,
  );
});

test("quello che una plancia non ha: l'antifurto senza centrale, e nel colpo d'occhio i riquadri", () => {
  /* Solo telecamere: manca l'antifurto, le telecamere no. */
  const telecamere = quelloCheNonHa(VALORI.telecamere);
  assert.match(percheNoPerLaPlancia({ tipo: "inserimenti" }, telecamere), /antifurto/);
  assert.match(percheNoPerLaPlancia({ tipo: "antifurto" }, telecamere), /antifurto/);
  assert.match(percheNoPerLaPlancia({ tipo: "ingresso" }, telecamere), /antifurto/);
  assert.match(percheNoPerLaPlancia({ tipo: "uscito" }, telecamere), /antifurto/);
  assert.equal(percheNoPerLaPlancia({ tipo: "movimento" }, telecamere), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "campanello" }, telecamere), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "allarmi" }, telecamere), "");
  /* Con la centrale arriva tutto quello della Sicurezza. */
  const guardia = quelloCheNonHa(VALORI.guardia);
  assert.equal(percheNoPerLaPlancia({ tipo: "inserimenti" }, guardia), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "antifurto" }, guardia), "");
  /* La plancia di casa resta com'era: senza una centrale scelta guarda tutte
   * quelle di casa, e l'antifurto arriva. */
  assert.equal(quelloCheNonHa({}, { principale: true }).size, 0);
  assert.equal(
    percheNoPerLaPlancia({ tipo: "inserimenti" }, quelloCheNonHa({}, { principale: true })),
    "",
  );
  assert.match(
    percheNoPerLaPlancia({ tipo: "inserimenti" }, quelloCheNonHa({ cd_sections: { ev: false } })),
    /antifurto/,
  );
  /* Spenta la Sicurezza mancano tutte e due le meta', anche in quella di casa. */
  const spenta = quelloCheNonHa({ cd_sections: { security: false } }, { principale: true });
  assert.match(percheNoPerLaPlancia({ tipo: "inserimenti" }, spenta), /security/);
  assert.match(percheNoPerLaPlancia({ tipo: "movimento" }, spenta), /security/);

  /* Il colpo d'occhio: telecamere e un cancello. Le sezioni accese non contano. */
  const occhio = quelloCheNonHa(VALORI.occhio);
  assert.equal(percheNoPerLaPlancia({ tipo: "movimento" }, occhio), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "campanello" }, occhio), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "allarmi" }, occhio), "");
  assert.equal(percheNoPerLaPlancia({ tipo: "personalizzata" }, occhio), "");
  for (const tipo of [
    "inserimenti",
    "antifurto",
    "aperture",
    "elettrodomestici",
    "blackout",
    "pioggia",
    "arrivi",
    "riepilogo",
  ])
    assert.notEqual(percheNoPerLaPlancia({ tipo }, occhio), "", tipo);
  /* Coi riquadri dell'antifurto e dell'energia, e il meteo in testa. */
  const pieno = quelloCheNonHa({
    cd_occhio: {
      attiva: true,
      meteo: "weather.casa",
      riquadri: [{ id: "r1", tipo: "energia" }],
      perStanza: { cucina: [{ id: "r2", tipo: "antifurto" }] },
    },
  });
  for (const tipo of ["inserimenti", "aperture", "blackout", "pioggia", "riepilogo"])
    assert.equal(percheNoPerLaPlancia({ tipo }, pieno), "", tipo);
  assert.notEqual(percheNoPerLaPlancia({ tipo: "elettrodomestici" }, pieno), "");
  /* Un colpo d'occhio spento non e' un colpo d'occhio. */
  assert.equal(
    percheNoPerLaPlancia(
      { tipo: "elettrodomestici" },
      quelloCheNonHa({ cd_occhio: { attiva: false, riquadri: [] } }),
    ),
    "",
  );
  /* E quello della casa resta la casa. */
  assert.equal(quelloCheNonHa(VALORI.occhio, { principale: true }).size, 0);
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

test("con la plancia delle telecamere non arrivano ne' «elettrodomestico finito» ne' l'antifurto", async () => {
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
    const centrale = { entita: CENTRALE };
    const sensore = { entita: "binary_sensor.sirena" };
    assert.equal(await banco.notifiche.consegna(evento("elettrodomestici")), 0);
    /* «Gli arrivano le notifiche di quando si attiva l'antifurto, ma lei
     * l'antifurto in quella plancia non ce l'ha.» */
    assert.equal(await banco.notifiche.consegna(evento("inserimenti", centrale)), 0);
    assert.equal(
      await banco.notifiche.consegna(evento("antifurto", { urgenza: "urgente", ...centrale })),
      0,
    );
    /* Fumo, gas, acqua: di un sensore che la sua plancia non ha, no. */
    assert.equal(
      await banco.notifiche.consegna(
        evento("allarmi", { urgenza: "urgente", entita: "binary_sensor.sirena" }),
      ),
      0,
    );
    /* Il movimento davanti a una telecamera si'; quello di un sensore senza
     * telecamera e' dell'antifurto. */
    assert.equal(
      await banco.notifiche.consegna(evento("movimento", { camera: "camera.ingresso" })),
      1,
    );
    assert.equal(await banco.notifiche.consegna(evento("movimento", sensore)), 0);
    /* E quello di una telecamera che la sua plancia non ha, nemmeno. */
    assert.equal(
      await banco.notifiche.consegna(evento("movimento", { camera: "camera.cantina" })),
      0,
    );

    /* L'elenco delle voci che il telefono puo' scegliere segue la plancia. */
    const stato = await banco.chiedi({ type: "ponte/notifiche/stato" });
    const voci = Object.values(stato.result.categorie).flat();
    assert.ok(!voci.includes("elettrodomestici"));
    assert.ok(!voci.includes("antifurto"));
    assert.ok(!voci.includes("inserimenti"));
    assert.ok(voci.includes("movimento"));
    assert.equal(stato.result.plancia, "telecamere");
    assert.ok(stato.result.sezioniSpente.includes("appliances"));
    /* Le sezioni spente restano sezioni: l'app ci fa il menu. */
    assert.ok(!stato.result.sezioniSpente.includes("antifurto"));

    /* La stessa plancia con la centrale: l'antifurto arriva. */
    await banco.chiedi({ type: "ponte/notifiche/imposta", plancia: "guardia" });
    assert.equal(await banco.notifiche.consegna(evento("inserimenti", centrale)), 1);
    assert.equal(
      await banco.notifiche.consegna(evento("antifurto", { urgenza: "urgente", ...centrale })),
      1,
    );
    assert.equal(await banco.notifiche.consegna(evento("movimento", sensore)), 1);
    /* «E' arrivata la notifica che l'antifurto non si e' attivato su un
     * telefono dove non ha quella plancia»: un'altra centrale, che la sua
     * plancia non nomina, non e' la sua — anche se un antifurto ce l'ha. */
    const altra = { entita: "alarm_control_panel.rustico" };
    assert.equal(await banco.notifiche.consegna(evento("inserimenti", altra)), 0);
    assert.equal(
      await banco.notifiche.consegna(evento("antifurto", { urgenza: "urgente", ...altra })),
      0,
    );
    assert.equal(await banco.notifiche.consegna(evento("uscito", altra)), 0);
    /* E un evento che non dice di cosa parla non e' di nessuna plancia in piu'. */
    assert.equal(await banco.notifiche.consegna(evento("inserimenti")), 0);
    assert.ok(
      Object.values((await banco.chiedi({ type: "ponte/notifiche/stato" })).result.categorie)
        .flat()
        .includes("inserimenti"),
    );

    /* Il colpo d'occhio con le telecamere e il cancello: niente antifurto,
     * niente elettrodomestici, il movimento delle sue telecamere si'. */
    await banco.chiedi({ type: "ponte/notifiche/imposta", plancia: "occhio" });
    assert.equal(await banco.notifiche.consegna(evento("inserimenti", centrale)), 0);
    assert.equal(await banco.notifiche.consegna(evento("elettrodomestici")), 0);
    assert.equal(
      await banco.notifiche.consegna(evento("movimento", { camera: "camera.ingresso" })),
      1,
    );
    await banco.chiedi({ type: "ponte/notifiche/imposta", plancia: "telecamere" });

    /* E le ricariche dell'auto, senza la sezione Auto, non si leggono. */
    const ricariche = await banco.chiedi({ type: "ponte/auto/ricariche-di-casa" });
    assert.deepEqual(ricariche.result?.ricariche ?? [], []);
    assert.equal(ricariche.result?.auto ?? null, null);

    /* Tornato sulla plancia di casa, tutto arriva di nuovo: li' non si
     * guarda cosa e' nominato. */
    await banco.chiedi({ type: "ponte/notifiche/imposta", plancia: "primary" });
    assert.equal(await banco.notifiche.consegna(evento("elettrodomestici")), 1);
    assert.equal(await banco.notifiche.consegna(evento("inserimenti", altra)), 1);
    assert.equal(await banco.notifiche.consegna(evento("inserimenti")), 1);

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
