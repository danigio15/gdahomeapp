/* «Anche questa notifica non deve uscire a chi non ha la plancia principale:
 * le notifiche non devono portare cose a utenti che non le devono vedere.»
 *
 * Era «La tua giornata», il riepilogo della sera, arrivata al telefono di chi
 * ha una plancia sua: la sezione dell'energia li' era accesa, e tanto bastava.
 * Ma il riepilogo racconta tutta la casa, e una sezione accesa non dice chi lo
 * puo' leggere.
 *
 * Qui una casa con due telefoni: A con la plancia di casa, B con una plancia
 * sua dove tutte le sezioni sono accese — il caso peggiore, quello in cui le
 * sezioni da sole lasciano passare tutto. A B non arrivano: il riepilogo, i
 * suggerimenti, una personalizzata o un messaggio «per tutti», la notifica di
 * un'automazione di Home Assistant che non e' per lui, il campanello di una
 * telecamera che non gli si mostra. Gli arriva quello che e' suo per nome.
 *
 * «Anche l'allarme fumi eccetera deve sempre comandare cosa quell'utente
 * vede»: fumo, gas, acqua arrivano a B solo da un sensore che la sua plancia
 * nomina.
 *
 * «E' arrivata la notifica che l'antifurto non si e' attivato su un telefono
 * dove non ha quella plancia. Verifica a fondo tutte le notifiche.» La regola
 * e' diventata una sola, per ogni tipo: a B arriva solo quello che parla di
 * qualcosa che la sua plancia nomina. In fondo c'e' la tabella di tutti i
 * tipi che la casa sa mandare, uno per uno.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Dispositivi } from "../src/dispositivi.js";
import { Notifiche } from "../src/notifiche.js";
import {
  DELLA_CASA_INTERA,
  DI_CHI_LE_RICEVE,
  SOLO_PER_NOME,
  diCosaParla,
  ePerNome,
  nominaLEntita,
  percheNoPerLaPlancia,
  planciaDelTelefono,
  vociPerLaPlancia,
} from "../src/sezioni-della-plancia.js";
import { CATEGORIE } from "../src/sentinella.js";

const UTENTE_A = "a".repeat(32);
const UTENTE_B = "b".repeat(32);
const mezzogiorno = () => new Date(2026, 9, 14, 12, 0, 0).getTime();

const PLANCE = [
  { profilo: "primary", titolo: "Casa", utenti: [UTENTE_A], solo_admin: false },
  { profilo: "seconda", titolo: "Studio", utenti: [], solo_admin: false },
];

const AUTOMAZIONI = {
  "automation.lavatrice_finita": {
    id: "1700000000001",
    alias: "Lavatrice finita",
    triggers: [{ trigger: "state", entity_id: "sensor.lavatrice", to: "idle" }],
    actions: [
      { action: "notify.mobile_app_pixel_8", data: { title: "Lavatrice", message: "Pronto" } },
    ],
  },
  "automation.batterie": {
    id: "1700000000003",
    alias: "Batterie dei sensori scariche",
    triggers: [{ trigger: "time", at: "09:00:00" }],
    actions: [{ action: "notify.mobile_app_iphone_15", data: { message: "Batteria al 5%" } }],
  },
  "automation.garage": {
    id: "1700000000004",
    alias: "Porta garage aperta da 10 minuti",
    triggers: [{ trigger: "state", entity_id: "cover.garage", to: "open" }],
    actions: [{ action: "notify.notify", data: { message: "La porta del garage è aperta" } }],
  },
};

function unaCasa({ chiuse = [], dellaSeconda = {} } = {}) {
  const cartella = mkdtempSync(join(tmpdir(), "della-casa-intera-"));
  const orologio = { ora: mezzogiorno() };
  const dispositivi = new Dispositivi({ cartella, adesso: () => orologio.ora });
  const a = dispositivi.abbina({ nome: "Pixel 8", utente: UTENTE_A, modello: "Pixel 8" });
  const b = dispositivi.abbina({ nome: "iPhone 15", utente: UTENTE_B, modello: "iPhone 15" });
  const spinte = [];
  const notifiche = new Notifiche({
    cartella,
    dispositivi,
    utenti: {
      elenco: async () => [
        { id: UTENTE_A, nome: "Persona 1", amministratore: false, attivo: true },
        { id: UTENTE_B, nome: "Persona 2", amministratore: false, attivo: true },
      ],
      eVivo: async () => true,
    },
    casa: {
      chiedi: async (comando) => {
        if (comando.type === "automation/config") {
          const config = AUTOMAZIONI[comando.entity_id];
          if (!config) throw new Error("not_found");
          return { config };
        }
        return [];
      },
      ascolta: async () => () => {},
      immagine: async () => Buffer.from("jpeg"),
    },
    /* A B non si mostrano le telecamere in `chiuse`. */
    commissioni: {
      telecamereChiuse: (utente) => new Set(utente === UTENTE_B ? chiuse : []),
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
    /* Nella plancia di B niente e' spento: le sezioni lasciano passare tutto. */
    configurazione: { valori: (profilo) => (profilo === "seconda" ? dellaSeconda : {}) },
    adesso: () => orologio.ora,
  });
  notifiche.sentinella.carica([
    {
      entity_id: "person.uno",
      state: "home",
      attributes: {
        friendly_name: "Persona 1",
        user_id: UTENTE_A,
        device_trackers: ["device_tracker.pixel_8"],
      },
    },
    {
      entity_id: "person.due",
      state: "home",
      attributes: {
        friendly_name: "Persona 2",
        user_id: UTENTE_B,
        device_trackers: ["device_tracker.iphone_15"],
      },
    },
    ...Object.entries(AUTOMAZIONI).map(([entity_id, config]) => ({
      entity_id,
      state: "on",
      attributes: { id: config.id, friendly_name: config.alias },
    })),
  ]);
  const chiedi = (chi, detto) =>
    notifiche.rispondi({ id: 1, ...detto }, { dispositivo: chi.dispositivo });
  const registra = async (chi, plancia) => {
    await chiedi(chi, {
      type: "ponte/notifiche/registra",
      gettone: `gettone-${chi.dispositivo.id}-${"x".repeat(20)}`,
      plancia,
    });
    await chiedi(chi, {
      type: "ponte/notifiche/imposta",
      impostazioni: { silenzio: { acceso: false } },
    });
  };
  const ha = notifiche.daHomeAssistant;
  let numero = 0;
  const corre = async (entity, servizio, service_data) => {
    numero += 1;
    const contesto = { id: `ctx${numero}`, parent_id: null, user_id: null };
    ha.scattata({ data: { entity_id: entity, name: "x" }, context: contesto });
    return ha.chiamata({
      data: { domain: "notify", service: servizio, service_data },
      context: contesto,
    });
  };
  /* A chi e' arrivata l'ultima consegna: «A», «B», o tutti e due. */
  const arrivate = () => {
    const chi = spinte
      .map((s) => (s.telefono === a.dispositivo.id ? "A" : "B"))
      .sort()
      .join("");
    spinte.length = 0;
    return chi;
  };
  return {
    notifiche,
    ha,
    a,
    b,
    chiedi,
    registra,
    corre,
    arrivate,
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

test("la regola, da sola: la casa intera e «per nome»", () => {
  const niente = new Set();
  const altra = { principale: false, utente: UTENTE_B };
  for (const tipo of DELLA_CASA_INTERA) {
    assert.equal(percheNoPerLaPlancia({ tipo }, niente), "");
    assert.equal(percheNoPerLaPlancia({ tipo }, niente, null, { principale: true }), "");
    assert.match(percheNoPerLaPlancia({ tipo }, niente, null, altra), /plancia di casa/);
    /* Nemmeno con «sempre», come le batterie da cambiare. */
    assert.match(percheNoPerLaPlancia({ tipo, sempre: true }, niente, null, altra), /plancia/);
  }
  for (const tipo of SOLO_PER_NOME) {
    assert.equal(percheNoPerLaPlancia({ tipo }, niente), "");
    assert.match(percheNoPerLaPlancia({ tipo }, niente, null, altra), /per nome/);
    assert.match(percheNoPerLaPlancia({ tipo, solo: [] }, niente, null, altra), /per nome/);
    assert.match(percheNoPerLaPlancia({ tipo, solo: [UTENTE_A] }, niente, null, altra), /nome/);
    assert.equal(percheNoPerLaPlancia({ tipo, solo: [UTENTE_B] }, niente, null, altra), "");
    assert.equal(percheNoPerLaPlancia({ tipo, perNome: true }, niente, null, altra), "");
  }
  /* Fumo, gas, acqua: alla plancia di casa sempre; a un'altra solo se il
   * sensore e' suo. E la prova, che la preme chi la riceve. */
  assert.equal(percheNoPerLaPlancia({ tipo: "allarmi" }, niente), "");
  assert.match(percheNoPerLaPlancia({ tipo: "allarmi" }, niente, null, altra), /non ha/);
  assert.equal(
    percheNoPerLaPlancia({ tipo: "allarmi" }, niente, null, { ...altra, nominata: true }),
    "",
  );
  assert.equal(percheNoPerLaPlancia({ tipo: "prova" }, niente, null, altra), "");
  assert.equal(ePerNome({ solo: [UTENTE_B] }, ""), false);
  assert.equal(ePerNome({ solo: [UTENTE_B] }, UTENTE_A), false);
  /* Le voci che non gli arrivano non gli si offrono. */
  const voci = ["riepilogo", "suggerimenti", "personalizzata", "ha_notify", "pioggia", "allarmi"];
  assert.deepEqual(vociPerLaPlancia(voci, niente), voci);
  assert.deepEqual(vociPerLaPlancia(voci, niente, { principale: false }), ["pioggia", "allarmi"]);
});

test("«La tua giornata» e i suggerimenti: a chi ha la plancia di casa, e basta", async () => {
  const casa = unaCasa({ dellaSeconda: { cd_meteo: JSON.stringify({ entita: "weather.casa" }) } });
  try {
    await casa.registra(casa.a, "primary");
    await casa.registra(casa.b, "seconda");
    await casa.notifiche.consegna(evento("riepilogo"));
    assert.equal(casa.arrivate(), "A");
    /* Com'e' mandato davvero: a un telefono per volta. */
    assert.equal(
      await casa.notifiche.consegna(evento("riepilogo"), { soloA: casa.b.dispositivo.id }),
      0,
    );
    /* Le batterie da cambiare passano il riepilogo spento, non la plancia. */
    assert.equal(
      await casa.notifiche.consegna(evento("riepilogo", { sempre: true }), {
        soloA: casa.b.dispositivo.id,
      }),
      0,
    );
    await casa.notifiche.consegna(evento("suggerimenti", { importante: true }));
    assert.equal(casa.arrivate(), "A");
    /* Quello che e' di una sezione accesa, e di una cosa che la sua plancia
     * ha, arriva a tutti e due. */
    await casa.notifiche.consegna(evento("pioggia", { entita: "weather.casa" }));
    assert.equal(casa.arrivate(), "AB");
    await casa.notifiche.consegna(evento("pioggia", { entita: "binary_sensor.pioggia_orto" }));
    assert.equal(casa.arrivate(), "A");

    /* La pagina «La tua giornata» dell'app: la stessa porta. */
    const pagina = await casa.chiedi(casa.b, { type: "ponte/energia/giornata" });
    assert.equal(pagina.success, false);
    assert.equal(pagina.error.code, "forbidden");
    /* E fra le voci da scegliere il riepilogo non c'e'. */
    const stato = await casa.chiedi(casa.b, { type: "ponte/notifiche/stato" });
    const voci = Object.values(stato.result.categorie).flat();
    for (const tipo of [...DELLA_CASA_INTERA, ...SOLO_PER_NOME])
      assert.equal(voci.includes(tipo), false, tipo);
    assert.ok(voci.includes("allarmi"));
    const suo = await casa.chiedi(casa.a, { type: "ponte/notifiche/stato" });
    assert.ok(Object.values(suo.result.categorie).flat().includes("riepilogo"));
  } finally {
    casa.spegni();
  }
});

test("personalizzate e messaggi: a chi non ha la plancia di casa solo per nome", async () => {
  const casa = unaCasa();
  try {
    await casa.registra(casa.a, "primary");
    await casa.registra(casa.b, "seconda");
    /* Di un'automazione di GdAHome, «per tutti». */
    await casa.notifiche.consegna(evento("personalizzata"));
    assert.equal(casa.arrivate(), "A");
    await casa.notifiche.consegna(evento("personalizzata", { solo: [UTENTE_A] }));
    assert.equal(casa.arrivate(), "A");
    await casa.notifiche.consegna(evento("personalizzata", { solo: [UTENTE_B] }));
    assert.equal(casa.arrivate(), "B");
    /* Un messaggio scritto dalla Home: a tutti, o a lui. */
    await casa.notifiche.consegna(evento("messaggio"));
    assert.equal(casa.arrivate(), "A");
    await casa.notifiche.consegna(evento("messaggio", { solo: [UTENTE_A, UTENTE_B] }));
    assert.equal(casa.arrivate(), "AB");

    /* Farsene una da se' guarda un'entita' qualunque della casa: no. */
    const regola = {
      id: "p_0000000000000001",
      nome: "Porta",
      entita: "binary_sensor.sirena",
      quando: { tipo: "stato", stato: "on" },
      chi: [],
    };
    const salva = await casa.chiedi(casa.b, {
      type: "ponte/notifiche/personalizzata/salva",
      regola,
    });
    assert.equal(salva.success, false);
    assert.equal(salva.error.code, "forbidden");
    const prova = await casa.chiedi(casa.b, { type: "ponte/notifiche/prova", regola });
    assert.equal(prova.success, false);
    /* Chi ha la plancia di casa non trova questa porta chiusa. */
    const sua = await casa.chiedi(casa.a, { type: "ponte/notifiche/personalizzata/salva", regola });
    assert.notEqual(sua.error?.code, "forbidden");
  } finally {
    casa.spegni();
  }
});

test("le automazioni di Home Assistant: a chi non ha la plancia di casa solo le sue", async () => {
  const casa = unaCasa();
  try {
    await casa.registra(casa.a, "primary");
    await casa.registra(casa.b, "seconda");
    await casa.ha.leggi();

    /* L'elenco di B: solo quella che in Home Assistant va al suo telefono.
     * Le altre parlano di una casa che non gli si mostra, gia' dal nome. */
    const elencoDiB = await casa.chiedi(casa.b, { type: "ponte/notifiche/ha/elenco" });
    assert.deepEqual(
      elencoDiB.result.automazioni.map((r) => r.chiave),
      ["1700000000003"],
    );
    /* E degli altri telefoni non sa niente. */
    assert.deepEqual(
      elencoDiB.result.telefoni.map((t) => t.id),
      [casa.b.dispositivo.id],
    );
    const elencoDiA = await casa.chiedi(casa.a, { type: "ponte/notifiche/ha/elenco" });
    assert.equal(elencoDiA.result.automazioni.length, 3);
    assert.equal(elencoDiA.result.telefoni.length, 2);

    /* Accendere quella di un altro, o quella «per tutti»: non c'e'. */
    for (const chiave of ["1700000000001", "1700000000004"]) {
      const no = await casa.chiedi(casa.b, {
        type: "ponte/notifiche/ha/imposta",
        voci: { [chiave]: { acceso: true } },
      });
      assert.equal(no.success, false, chiave);
    }
    /* La sua si': e arriva. */
    const si = await casa.chiedi(casa.b, {
      type: "ponte/notifiche/ha/imposta",
      voci: { 1700000000003: { acceso: true } },
    });
    assert.equal(si.success, true);
    await casa.corre("automation.batterie", "mobile_app_iphone_15", { message: "Batteria al 5%" });
    assert.equal(casa.arrivate(), "B");
    /* Ma non la manda in giro. */
    const inGiro = await casa.chiedi(casa.b, {
      type: "ponte/notifiche/ha/imposta",
      voci: { 1700000000003: { a: "tutti" } },
    });
    assert.equal(inGiro.success, false);
    assert.equal(inGiro.error.code, "forbidden");

    /* A accende «a tutti» quella del garage e quella della lavatrice: a B,
     * che ha una plancia sua, «a tutti» non basta. */
    await casa.chiedi(casa.a, {
      type: "ponte/notifiche/ha/imposta",
      voci: {
        1700000000004: { acceso: true, a: "tutti" },
        1700000000001: { acceso: true, a: "tutti" },
      },
    });
    await casa.corre("automation.garage", "notify", { message: "La porta del garage è aperta" });
    assert.equal(casa.arrivate(), "A");
    await casa.corre("automation.lavatrice_finita", "mobile_app_pixel_8", { message: "Pronto" });
    assert.equal(casa.arrivate(), "A");
    /* Se invece A sceglie proprio il telefono di B, e' per lui per nome. */
    await casa.chiedi(casa.a, {
      type: "ponte/notifiche/ha/imposta",
      voci: { 1700000000001: { a: casa.b.dispositivo.id } },
    });
    await casa.corre("automation.lavatrice_finita", "mobile_app_pixel_8", { message: "Pronto" });
    assert.equal(casa.arrivate(), "B");
  } finally {
    casa.spegni();
  }
});

test("il campanello di una telecamera che non gli si mostra non suona da lui", async () => {
  const casa = unaCasa({
    chiuse: ["camera.ingresso"],
    dellaSeconda: {
      cd_cameras: JSON.stringify([{ entity: "camera.cortile" }, { entity: "camera.ingresso" }]),
    },
  });
  try {
    await casa.registra(casa.a, "primary");
    await casa.registra(casa.b, "seconda");
    await casa.notifiche.consegna(
      evento("campanello", { urgenza: "urgente", camera: "camera.ingresso" }),
    );
    assert.equal(casa.arrivate(), "A");
    /* Una che gli si mostra e che la sua plancia ha: suona. */
    await casa.notifiche.consegna(
      evento("campanello", { urgenza: "urgente", camera: "camera.cortile" }),
    );
    assert.equal(casa.arrivate(), "AB");
    /* Un campanello che la sua plancia non ha — un'altra telecamera, o
     * nessuna — suona solo nella plancia di casa. */
    await casa.notifiche.consegna(
      evento("campanello", { urgenza: "urgente", camera: "camera.cancello" }),
    );
    assert.equal(casa.arrivate(), "A");
    await casa.notifiche.consegna(evento("campanello", { urgenza: "urgente" }));
    assert.equal(casa.arrivate(), "A");
  } finally {
    casa.spegni();
  }
});

test("il nome intero di un'entita', dovunque stia nella plancia", () => {
  const valori = {
    cd_sections: JSON.stringify({ meteo: false }),
    cd_entity_overrides: JSON.stringify({ "dm.fumo_cucina": "binary_sensor.fumo_cucina" }),
    cd_occhio: { riquadri: [{ id: "r1", tipo: "stato", entita: "binary_sensor.acqua_bagno" }] },
  };
  assert.equal(nominaLEntita(valori, "binary_sensor.fumo_cucina"), true);
  assert.equal(nominaLEntita(valori, "BINARY_SENSOR.Acqua_Bagno"), true);
  /* Un pezzo di nome non e' il nome. */
  assert.equal(nominaLEntita(valori, "binary_sensor.fumo"), false);
  assert.equal(nominaLEntita(valori, "sensor.fumo_cucina"), false);
  assert.equal(nominaLEntita(valori, "binary_sensor.fumo_cucina_2"), false);
  assert.equal(nominaLEntita(valori, "fumo_cucina"), false);
  assert.equal(nominaLEntita(valori, ""), false);
  assert.equal(nominaLEntita(null, "binary_sensor.fumo_cucina"), false);
  assert.equal(nominaLEntita({}, undefined), false);
});

test("fumo, gas, acqua: a chi ha una plancia sua solo dai sensori che ha li'", async () => {
  const casa = unaCasa({
    dellaSeconda: {
      cd_entity_overrides: JSON.stringify({ "dm.fumo_studio": "binary_sensor.fumo_studio" }),
    },
  });
  try {
    await casa.registra(casa.a, "primary");
    await casa.registra(casa.b, "seconda");
    const allarme = (entita) =>
      casa.notifiche.consegna(evento("allarmi", { urgenza: "urgente", ...(entita && { entita }) }));
    /* Il fumo in una stanza che la sua plancia non ha: solo alla plancia di casa. */
    await allarme("binary_sensor.fumo_cantina");
    assert.equal(casa.arrivate(), "A");
    /* Quello del sensore che ha nella sua: a tutti e due. */
    await allarme("binary_sensor.fumo_studio");
    assert.equal(casa.arrivate(), "AB");
    /* Un allarme che non dice da dove viene non e' di nessuna plancia sua. */
    await allarme();
    assert.equal(casa.arrivate(), "A");
  } finally {
    casa.spegni();
  }
});

/* Tutti i tipi che la casa sa mandare, presi dall'elenco vero delle voci
 * (`CATEGORIE`): cosi' un tipo aggiunto domani finisce qui da solo, e se
 * nessuno ha detto come si comporta questa prova cade. */
const TUTTI_I_TIPI = [...new Set(Object.values(CATEGORIE).flat())];
/* Di cosa parla ognuno, in una casa di prova. */
const PARLA_DI = {
  antifurto: { entita: "alarm_control_panel.casa" },
  ingresso: { entita: "alarm_control_panel.casa" },
  inserimenti: { entita: "alarm_control_panel.casa" },
  uscito: { entita: "alarm_control_panel.casa" },
  allarmi: { entita: "binary_sensor.fumo_studio" },
  campanello: { entita: "event.campanello", camera: "camera.ingresso" },
  blackout: { entita: "sensor.gruppo" },
  aperture: { entita: "binary_sensor.porta_studio" },
  movimento: { entita: "binary_sensor.movimento_studio", camera: "camera.ingresso" },
  elettrodomestici: { entita: "sensor.lavatrice" },
  frigo: { entita: "sensor.frigo" },
  pioggia: { entita: "weather.casa" },
  animali: { animale: "animale-1", animaleNome: "Micio" },
  arrivi: { entita: "person.uno", persona: "person.uno" },
};
/* Una plancia in piu' che nomina proprio tutto quello: la copia di casa, con
 * la sua centrale scelta (senza, l'antifurto non ce l'ha: vedi
 * `la-plancia-decide-cosa-arriva.test.js`). */
const LA_COPIA = {
  cd_entity_overrides: JSON.stringify({
    "dm.security_centrale_allarme": "alarm_control_panel.casa",
  }),
  cd_animali: JSON.stringify([{ id: "animale-1", nome: "Micio" }]),
  cd_tutto: JSON.stringify(
    Object.values(PARLA_DI).flatMap((d) => Object.values(d).map((id) => ({ id }))),
  ),
};

test("la tabella di tutti i tipi: a una plancia in piu' solo quello che nomina", async () => {
  /* Ogni tipo ha una riga: della casa intera, per nome, di chi lo riceve, o
   * «parla di qualcosa». Nessuno resta senza regola. */
  for (const tipo of TUTTI_I_TIPI) {
    const regole = [
      DELLA_CASA_INTERA.includes(tipo),
      SOLO_PER_NOME.includes(tipo),
      DI_CHI_LE_RICEVE.includes(tipo),
      Boolean(PARLA_DI[tipo]),
    ].filter(Boolean).length;
    assert.equal(regole, 1, `«${tipo}» deve avere una regola, e una sola`);
  }
  const vuota = unaCasa();
  const copia = unaCasa({ dellaSeconda: LA_COPIA });
  try {
    for (const casa of [vuota, copia]) {
      await casa.registra(casa.a, "primary");
      await casa.registra(casa.b, "seconda");
      /* Chi arriva lo si sceglie persona per persona. */
      for (const chi of [casa.a, casa.b])
        await casa.chiedi(chi, {
          type: "ponte/notifiche/imposta",
          impostazioni: { persone: ["person.uno"], eventi: { ingresso: true } },
        });
    }
    for (const [tipo, cosa] of Object.entries(PARLA_DI)) {
      const uno = () => evento(tipo, { urgenza: "urgente", ...cosa });
      if (tipo !== "animali")
        assert.deepEqual(diCosaParla(uno()).sort(), Object.values(cosa).sort());
      /* Nella plancia in piu' che non lo nomina: solo alla plancia di casa. */
      await vuota.notifiche.consegna(uno());
      assert.equal(vuota.arrivate(), "A", `«${tipo}» non nominato`);
      /* In quella che lo nomina: a tutti e due. */
      await copia.notifiche.consegna(uno());
      assert.equal(copia.arrivate(), "AB", `«${tipo}» nominato`);
      /* E senza dire di cosa parla, nemmeno li'. */
      await copia.notifiche.consegna(evento(tipo, { urgenza: "urgente" }));
      assert.notEqual(copia.arrivate(), "AB", `«${tipo}» che non dice di cosa parla`);
    }
    /* «animale-1» c'e' in ogni plancia: un altro animale con lo stesso
     * identificativo non e' lo stesso animale. */
    await copia.notifiche.consegna(
      evento("animali", { animale: "animale-1", animaleNome: "Fido" }),
    );
    assert.equal(copia.arrivate(), "A");
    /* Un tipo che qui non si conosce non passa: quello che non si sa non
     * arriva. Alla plancia di casa si'. */
    await copia.notifiche.consegna(evento("novita_di_domani", { entita: "sensor.lavatrice" }));
    assert.equal(copia.arrivate(), "AB");
    await copia.notifiche.consegna(evento("novita_di_domani"));
    assert.equal(copia.arrivate(), "A");
    await vuota.notifiche.consegna(evento("novita_di_domani", { entita: "sensor.lavatrice" }));
    assert.equal(vuota.arrivate(), "A");
  } finally {
    vuota.spegni();
    copia.spegni();
  }
});

test("«La Notte non si e' inserita»: solo a chi ha quella centrale nella sua plancia", async () => {
  const casa = unaCasa({
    /* B ha un antifurto suo, un altro: l'antifurto «ce l'ha», ma non quello. */
    dellaSeconda: {
      cd_entity_overrides: JSON.stringify({
        "dm.security_centrale_allarme": "alarm_control_panel.studio",
      }),
    },
  });
  try {
    await casa.registra(casa.a, "primary");
    await casa.registra(casa.b, "seconda");
    /* Com'e' mandata davvero da `i-modi-della-casa.js`. */
    const notte = (centrale) => ({
      tipo: "antifurto",
      urgenza: "urgente",
      chiave: `notte-automatica:${centrale}`,
      entita: centrale,
      quando: mezzogiorno(),
      parole: {
        it: { titolo: "La Notte non si è inserita", testo: "x" },
        en: { titolo: "Night mode did not arm", testo: "x" },
      },
    });
    await casa.notifiche.consegna(notte("alarm_control_panel.casa"));
    assert.equal(casa.arrivate(), "A");
    await casa.notifiche.consegna(notte("alarm_control_panel.studio"));
    assert.equal(casa.arrivate(), "AB");
  } finally {
    casa.spegni();
  }
});

test("la plancia di un telefono che non l'ha detta: quella fatta per lui", () => {
  const C = "c".repeat(32);
  const plance = [
    { profilo: "primary", utenti: [] },
    { profilo: "telecamere", utenti: [UTENTE_B] },
    { profilo: "tutti", utenti: [] },
  ];
  /* B e' nominato nella plancia delle telecamere: senza che l'app dica
   * niente, e' quella — non la prima che vede, che e' la plancia di casa. */
  assert.equal(planciaDelTelefono(plance, "", UTENTE_B, false), "telecamere");
  assert.equal(planciaDelTelefono(plance, undefined, UTENTE_B, false), "telecamere");
  assert.equal(planciaDelTelefono(plance, "tolta", UTENTE_B, false), "telecamere");
  /* Se l'app dice quale ha aperta, e la vede, vale quella. */
  assert.equal(planciaDelTelefono(plance, "primary", UTENTE_B, false), "primary");
  assert.equal(planciaDelTelefono(plance, "tutti", UTENTE_B, false), "tutti");
  /* Chi non e' nominato da nessuna parte resta sulla prima che vede. */
  assert.equal(planciaDelTelefono(plance, "", C, false), "primary");
  /* E chi e' nominato proprio nella plancia di casa, anche. */
  const conCasaSua = [
    { profilo: "primary", utenti: [UTENTE_A] },
    { profilo: "telecamere", utenti: [UTENTE_A, UTENTE_B] },
  ];
  assert.equal(planciaDelTelefono(conCasaSua, "", UTENTE_A, false), "primary");
  assert.equal(planciaDelTelefono(conCasaSua, "", UTENTE_B, false), "telecamere");
});

test("senza plance, o con la plancia di casa, tutto resta com'era", async () => {
  const casa = unaCasa();
  try {
    /* B torna a vedere la plancia di casa: riceve come A. */
    PLANCE[0].utenti = [];
    await casa.registra(casa.a, "primary");
    await casa.registra(casa.b, "primary");
    for (const tipo of ["riepilogo", "personalizzata", "messaggio", "allarmi"]) {
      await casa.notifiche.consegna(evento(tipo));
      assert.equal(casa.arrivate(), "AB", tipo);
    }
    assert.equal(casa.notifiche.haLaPlanciaDiCasa(casa.b.dispositivo.id, UTENTE_B, false), true);
  } finally {
    PLANCE[0].utenti = [UTENTE_A];
    casa.spegni();
  }
});
