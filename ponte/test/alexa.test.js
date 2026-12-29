/* Gli Echo di casa: le notifiche dette anche da Alexa.
 *
 * La casa e' finta — una `chiedi` che si segna le chiamate — e cosi'
 * l'orologio. Si guarda cosa arriva a Home Assistant: `notify.alexa_media`
 * con gli Echo scelti, una volta per evento, mai di notte se non e' urgente,
 * e la prova solo da chi amministra.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Dispositivi } from "../src/dispositivi.js";
import { Notifiche } from "../src/notifiche.js";
import { Commissioni } from "../src/commissioni.js";

const ZITTO = { info() {}, attenzione() {}, errore() {}, debug() {} };
const ECHO = "media_player.echo_cucina";

const alle = (ore, minuti = 0) => new Date(2026, 9, 14, ore, minuti, 0).getTime();

function unBanco({ alexa, ora = alle(12), lingua = "it" } = {}) {
  const cartella = mkdtempSync(join(tmpdir(), "alexa-"));
  const orologio = { ora };
  const chiamate = [];
  const valori = { cd_lingua: lingua, ...(alexa === undefined ? {} : { cd_alexa: alexa }) };
  const casa = {
    chiedi: async (comando) => {
      chiamate.push(comando);
      return [];
    },
    ascolta: async () => () => {},
  };
  const notifiche = new Notifiche({
    cartella,
    dispositivi: new Dispositivi({ cartella, adesso: () => orologio.ora }),
    casa,
    registro: ZITTO,
    configurazione: { leggi: () => ({ snapshot: { values: valori } }) },
    adesso: () => orologio.ora,
  });
  const dette = () => chiamate.filter((una) => una.domain === "notify");
  return { cartella, orologio, chiamate, dette, notifiche, valori };
}

const accesa = (altro = {}) =>
  JSON.stringify({
    attivo: true,
    altoparlanti: [ECHO],
    categorie: ["urgenti", "casa"],
    silenzio: { da: "23:00", a: "07:00" },
    modo: "annuncio",
    ...altro,
  });

const campanello = (chiave = "campanello") => ({
  tipo: "campanello",
  urgenza: "urgente",
  chiave,
  parole: { it: { titolo: "🔔 Suonano alla porta", testo: "Ingresso" } },
});

const lavatrice = (chiave = "lavatrice") => ({
  tipo: "elettrodomestici",
  urgenza: "normale",
  chiave,
  parole: { it: { titolo: "Lavatrice finita", testo: "Ha lavorato 2 ore" } },
});

test("di serie gli Echo stanno zitti", async () => {
  const banco = unBanco();
  try {
    assert.equal(await banco.notifiche._dilloAdAlexa(campanello()), false);
    assert.equal(banco.dette().length, 0);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("accesa, l'Echo scelto dice la notifica, senza figurine", async () => {
  const banco = unBanco({ alexa: accesa() });
  try {
    assert.equal(await banco.notifiche._dilloAdAlexa(campanello()), true);
    assert.deepEqual(banco.dette(), [
      {
        type: "call_service",
        domain: "notify",
        service: "alexa_media",
        service_data: {
          message: "Suonano alla porta. Ingresso",
          target: [ECHO],
          data: { type: "announce" },
        },
      },
    ]);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

const CICLO = {
  nome: "Lavatrice",
  genere: "lavatrice",
  conSole: true,
  ciclo: { da: 0, a: 1, min: 92, kwh: 0.85, eur: 0.21, sole: 0.42, rkwh: 0.5, reur: 0.21 },
};
const lavatriceFinita = () => ({ ...lavatrice(), componi: { tipo: "ciclo", dati: CICLO } });
const ALEXA_ELETTRODOMESTICI = { categorie: ["urgenti", "casa", "elettrodomestici"] };

test("la lavatrice si dice come la sua notifica: con «solo che ha finito», solo quello", async () => {
  /* Dal campo: «sulla notifica ho messo solo che ha finito», e l'Echo diceva
   * il tempo e «kappa doppia W». */
  const banco = unBanco({ alexa: accesa(ALEXA_ELETTRODOMESTICI) });
  try {
    banco.notifiche.archivio.dati.telefoni = {
      t1: { gettone: "g1", impostazioni: { su: { elettrodomestici: { dentro: [] } } } },
    };
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatriceFinita()), true);
    assert.equal(banco.dette()[0].service_data.message, "Lavatrice ha finito.");
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("con i pezzi scelti, una frase da ascoltare: niente sigle e niente puntini", async () => {
  const banco = unBanco({ alexa: accesa(ALEXA_ELETTRODOMESTICI) });
  try {
    banco.notifiche.archivio.dati.telefoni = {
      t1: {
        gettone: "g1",
        impostazioni: { su: { elettrodomestici: { dentro: ["durata", "kwh", "costo"] } } },
      },
      /* Un altro telefono che il costo non lo vuole: gli Echo non lo dicono. */
      t2: {
        gettone: "g2",
        impostazioni: { su: { elettrodomestici: { dentro: ["durata", "kwh"] } } },
      },
    };
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatriceFinita()), true);
    assert.equal(
      banco.dette()[0].service_data.message,
      "Lavatrice ha finito. Ci ha messo un'ora e 32 minuti, ha consumato 0,85 chilowattora.",
    );
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("solo le famiglie scelte, e la prova non si dice", async () => {
  const banco = unBanco({ alexa: accesa({ categorie: ["urgenti"] }) });
  try {
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatrice()), false);
    assert.equal(await banco.notifiche._dilloAdAlexa({ ...campanello(), tipo: "prova" }), false);
    assert.equal(banco.dette().length, 0);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("di notte solo le urgenti", async () => {
  const banco = unBanco({ alexa: accesa(), ora: alle(2) });
  try {
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatrice()), false);
    assert.equal(await banco.notifiche._dilloAdAlexa(campanello()), true);
    assert.equal(banco.dette().length, 1);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("lo stesso evento non si ripete prima di due minuti, e in un'ora al piu' venti", async () => {
  const banco = unBanco({ alexa: accesa() });
  try {
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatrice()), true);
    banco.orologio.ora += 60 * 1000;
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatrice()), false);
    banco.orologio.ora += 61 * 1000;
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatrice()), true);
    for (let i = 0; i < 30; i++) await banco.notifiche._dilloAdAlexa(lavatrice(`altra-${i}`));
    assert.equal(banco.dette().length, 20);
    banco.orologio.ora += 61 * 60 * 1000;
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatrice("dopo")), true);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

/* #718: «quando annuncia la pioggia Alexa la ripete ogni 10 minuti». La
 * pioggia con le finestre aperte ha due ore di pausa (`sentinella.js`,
 * `_piove`), e la previsione che la fa dire si richiede ogni quarto d'ora. */
test("un evento con la sua pausa gli Echo non lo ridicono prima che sia passata", async () => {
  const banco = unBanco({ alexa: accesa() });
  const DUE_ORE = 2 * 60 * 60 * 1000;
  const pioggia = () => ({
    tipo: "pioggia",
    urgenza: "normale",
    chiave: "pioggia",
    pausa: DUE_ORE,
    parole: { it: { titolo: "🌧️ Tra 30 min piove", testo: "Finestre aperte: Cucina" } },
  });
  try {
    assert.equal(await banco.notifiche._dilloAdAlexa(pioggia()), true);
    /* La previsione torna ogni quarto d'ora, e dice ancora pioggia. */
    for (let giro = 0; giro < 7; giro++) {
      banco.orologio.ora += 15 * 60 * 1000;
      assert.equal(await banco.notifiche._dilloAdAlexa(pioggia()), false, `giro ${giro}`);
    }
    assert.equal(banco.dette().length, 1);
    /* Un'altra cosa di casa, intanto, si dice. */
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatrice()), true);
    /* Passate le due ore, se piove ancora si ridice. */
    banco.orologio.ora += 16 * 60 * 1000;
    assert.equal(await banco.notifiche._dilloAdAlexa(pioggia()), true);
    assert.equal(banco.dette().length, 3);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("se gli Echo non parlano la pausa lunga non comincia: restano i due minuti", async () => {
  const banco = unBanco({ alexa: accesa() });
  const pioggia = () => ({
    tipo: "pioggia",
    urgenza: "normale",
    chiave: "pioggia",
    pausa: 2 * 60 * 60 * 1000,
    parole: { it: { titolo: "🌧️ Tra 30 min piove", testo: "Finestre aperte: Cucina" } },
  });
  try {
    const diSempre = banco.notifiche.casa.chiedi;
    banco.notifiche.casa.chiedi = async () => {
      throw new Error("alexa non risponde");
    };
    assert.equal(await banco.notifiche._dilloAdAlexa(pioggia()), false);
    banco.notifiche.casa.chiedi = diSempre;
    /* Subito no: a una Alexa che non risponde non si bussa a ogni giro. */
    banco.orologio.ora += 60 * 1000;
    assert.equal(await banco.notifiche._dilloAdAlexa(pioggia()), false);
    /* Al giro dopo della previsione Alexa e' tornata, e la pioggia si dice. */
    banco.orologio.ora += 14 * 60 * 1000;
    assert.equal(await banco.notifiche._dilloAdAlexa(pioggia()), true);
    assert.equal(banco.dette().length, 1);
    /* E da li' conta la pausa sua. */
    banco.orologio.ora += 15 * 60 * 1000;
    assert.equal(await banco.notifiche._dilloAdAlexa(pioggia()), false);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("una consegna dice l'evento una volta; quella a un telefono solo no", async () => {
  const banco = unBanco({ alexa: accesa() });
  try {
    await banco.notifiche.consegna(campanello("uno"));
    await banco.notifiche.consegna(campanello("due"), { soloA: "dm_qualcuno" });
    await new Promise((fatto) => setImmediate(fatto));
    assert.equal(banco.dette().length, 1);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("se Home Assistant dice di no, le notifiche vanno avanti", async () => {
  const banco = unBanco({ alexa: accesa() });
  banco.notifiche.casa = {
    chiedi: async () => {
      throw new Error("servizio notify.alexa_media non trovato");
    },
  };
  try {
    assert.equal(await banco.notifiche._dilloAdAlexa(campanello()), false);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("la prova la fa solo chi amministra, e dice solo «fatto»", async () => {
  const banco = unBanco({ alexa: accesa(), lingua: "en" });
  const commissioni = new Commissioni({ registro: ZITTO });
  commissioni.notifiche = banco.notifiche;
  try {
    const detto = { id: 7, type: "ponte/alexa/prova", altoparlanti: [ECHO], modo: "voce" };
    const negato = await commissioni.rispondi(detto, { chiChiede: "u1" });
    assert.equal(negato.error.code, "unauthorized");
    assert.equal(banco.dette().length, 0);

    const fatto = await commissioni.rispondi(detto, { chiChiede: "u1", puoAmministrare: true });
    assert.deepEqual(fatto, { id: 7, type: "result", success: true, result: { fatto: true } });
    const [chiamata] = banco.dette();
    assert.deepEqual(chiamata.service_data.target, [ECHO]);
    assert.equal(chiamata.service_data.data.type, "tts");
    assert.match(chiamata.service_data.message, /^GdAHome test/);

    /* Un nome che non e' un Echo non arriva a Home Assistant. */
    banco.valori.cd_alexa = accesa({ altoparlanti: [] });
    const strano = await commissioni.rispondi(
      { id: 8, type: "ponte/alexa/prova", altoparlanti: ["light.sala; rm -rf"] },
      { puoAmministrare: true },
    );
    assert.equal(strano.success, false);
    assert.equal(banco.dette().length, 1);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

/* ─── Gli avvisi personalizzati ─────────────────────────────────────── */

test("un avviso a orario lo dicono gli Echo suoi, una volta sola", async () => {
  const alexa = accesa({
    avvisi: [
      {
        id: "a_scuola",
        frase: "🎒 È ora di andare a scuola",
        ora: "07:30",
        giorni: [0, 1, 2, 3, 4, 5, 6],
        altoparlanti: ["media_player.echo_ingresso"],
      },
    ],
  });
  const banco = unBanco({ alexa, ora: alle(7, 30) });
  try {
    assert.equal(await banco.notifiche._gliAvvisiDiAlexa(), 1);
    banco.orologio.ora += 60 * 1000;
    assert.equal(await banco.notifiche._gliAvvisiDiAlexa(), 0);
    const [chiamata] = banco.dette();
    assert.equal(chiamata.service_data.message, "È ora di andare a scuola");
    assert.deepEqual(chiamata.service_data.target, ["media_player.echo_ingresso"]);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("un avviso su una cosa di casa parte quando lo stato resta quello scritto", async () => {
  const alexa = accesa({
    avvisi: [
      {
        id: "a_garage",
        frase: "Il garage è aperto",
        quando: "stato",
        entita: "cover.garage",
        condizione: "uguale",
        valore: "open",
        per: 10,
      },
    ],
  });
  const banco = unBanco({ alexa, ora: alle(12) });
  try {
    banco.notifiche.sentinella.stati.set("cover.garage", { state: "open", attributes: {} });
    assert.equal(await banco.notifiche._gliAvvisiDiAlexa(), 0);
    banco.orologio.ora += 10 * 60 * 1000;
    assert.equal(await banco.notifiche._gliAvvisiDiAlexa(), 1);
    assert.deepEqual(banco.dette()[0].service_data.target, [ECHO]);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("la prova di un avviso dice la sua frase", async () => {
  const banco = unBanco({ alexa: accesa() });
  try {
    const fatto = await banco.notifiche.provaAlexa({
      id: 1,
      altoparlanti: [ECHO],
      frase: "Il garage è aperto",
    });
    assert.equal(fatto.success, true);
    assert.equal(banco.dette()[0].service_data.message, "Il garage è aperto");
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

/* ─── Alexa Devices (#376) ─────────────────────────────────────────────
 *
 * «Non ho Alexa Media Player e non vorrei metterla»: gli Echo di Alexa
 * Devices, l'integrazione che Home Assistant ha di suo, parlano con
 * `notify.send_message` sulle loro entita'. */
const PARLA = "notify.echo_studio_speak";
const ANNUNCIO = "notify.echo_dot_announce";

test("con Alexa Devices l'Echo dice la notifica con notify.send_message", async () => {
  const banco = unBanco({ alexa: accesa({ altoparlanti: [PARLA] }) });
  try {
    assert.equal(await banco.notifiche._dilloAdAlexa(campanello()), true);
    assert.deepEqual(banco.dette(), [
      {
        type: "call_service",
        domain: "notify",
        service: "send_message",
        service_data: { entity_id: [PARLA], message: "Suonano alla porta. Ingresso" },
      },
    ]);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("Echo di tutte e due le integrazioni: una chiamata per ciascuna", async () => {
  const banco = unBanco({ alexa: accesa({ altoparlanti: [ECHO, ANNUNCIO, PARLA] }) });
  try {
    assert.equal(await banco.notifiche._dilloAdAlexa(campanello()), true);
    const dette = banco.dette();
    assert.deepEqual(
      dette.map((una) => una.service),
      ["alexa_media", "send_message"],
    );
    assert.deepEqual(dette[0].service_data.target, [ECHO]);
    assert.deepEqual(dette[1].service_data.entity_id, [ANNUNCIO, PARLA]);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("se Alexa Media Player non risponde, gli Echo di Alexa Devices parlano lo stesso", async () => {
  const banco = unBanco({ alexa: accesa({ altoparlanti: [ECHO, PARLA] }) });
  const prima = banco.notifiche.casa.chiedi;
  banco.notifiche.casa.chiedi = async (comando) => {
    if (comando.service === "alexa_media") throw new Error("Service notify.alexa_media not found");
    return prima(comando);
  };
  try {
    assert.equal(await banco.notifiche._dilloAdAlexa(campanello()), true);
    assert.deepEqual(
      banco.dette().map((una) => una.service),
      ["send_message"],
    );
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("un avviso personalizzato e la prova arrivano anche agli Echo di Alexa Devices", async () => {
  const banco = unBanco({
    alexa: accesa({
      altoparlanti: [PARLA],
      avvisi: [{ id: "a_1", frase: "È ora di andare", quando: "orario", ora: "12:00" }],
    }),
    ora: alle(12, 1),
  });
  try {
    assert.equal(await banco.notifiche._gliAvvisiDiAlexa(), 1);
    assert.deepEqual(banco.dette()[0].service_data, {
      entity_id: [PARLA],
      message: "È ora di andare",
    });
    const prova = await banco.notifiche.provaAlexa({ id: 1, altoparlanti: [ANNUNCIO] });
    assert.equal(prova.success, true);
    assert.equal(banco.dette()[1].service, "send_message");
    assert.deepEqual(banco.dette()[1].service_data.entity_id, [ANNUNCIO]);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

/* ─── Solo le voci che qualcuno ha acceso ────────────────────────────────
 *
 * «Perche' arrivano le notifiche su Alexa anche se non ho selezionato quella
 * notifica?» Le voci si scelgono nella pagina Notifiche dell'app, telefono
 * per telefono; gli Echo guardavano solo le famiglie del Config, e dicevano
 * anche quelle che nessun telefono riceve. */

/* I telefoni della casa, ognuno con le sue impostazioni. */
function conTelefoni(banco, ...impostazioni) {
  const elenco = impostazioni.map((_una, indice) => ({
    id: `dm_telefono${indice}`,
    utente: String(indice).repeat(32),
  }));
  banco.notifiche.dispositivi = { elenco: () => elenco };
  for (const [indice, una] of impostazioni.entries())
    banco.notifiche.archivio.dati.telefoni[elenco[indice].id] = {
      gettone: `gettone-${indice}-${"x".repeat(20)}`,
      impostazioni: una,
    };
}

const arrivo = (persona = "person.figlio") => ({
  tipo: "arrivi",
  urgenza: "normale",
  chiave: `arrivi:${persona}`,
  persona,
  parole: { it: { titolo: "🏠 È arrivato a casa", testo: "" } },
});

const movimento = (perche = "giorno") => ({
  tipo: "movimento",
  urgenza: "normale",
  chiave: "movimento:binary_sensor.soggiorno",
  entita: "binary_sensor.soggiorno",
  perche,
  parole: { it: { titolo: "Movimento in soggiorno", testo: "" } },
});

test("una voce spenta nell'app gli Echo non la dicono, anche con la sua famiglia scelta", async () => {
  const banco = unBanco({ alexa: accesa({ categorie: ["urgenti", "casa"] }) });
  try {
    conTelefoni(banco, { eventi: { elettrodomestici: false } });
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatrice()), false);
    /* Le altre della stessa casa si dicono come prima. */
    assert.equal(await banco.notifiche._dilloAdAlexa(campanello()), true);
    assert.deepEqual(
      banco.dette().map((una) => una.service_data.message),
      ["Suonano alla porta. Ingresso"],
    );
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("anche le urgenti: spente su ogni telefono, gli Echo stanno zitti", async () => {
  const banco = unBanco({ alexa: accesa() });
  try {
    conTelefoni(banco, { eventi: { campanello: false } }, { eventi: { campanello: false } });
    assert.equal(await banco.notifiche._dilloAdAlexa(campanello()), false);
    assert.equal(banco.dette().length, 0);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("basta un telefono che la riceve, e gli Echo la dicono", async () => {
  const banco = unBanco({ alexa: accesa() });
  try {
    conTelefoni(banco, { eventi: { elettrodomestici: false } }, {});
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatrice()), true);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("un telefono con le notifiche tutte spente non sceglie per gli Echo", async () => {
  const banco = unBanco({ alexa: accesa() });
  try {
    conTelefoni(banco, { acceso: false, eventi: { elettrodomestici: false } });
    assert.equal(await banco.notifiche._dilloAdAlexa(lavatrice()), true);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("chi arriva: solo le persone che un telefono ha scelto", async () => {
  const banco = unBanco({ alexa: accesa({ categorie: ["persone"] }) });
  try {
    conTelefoni(banco, { persone: ["person.figlio"] });
    assert.equal(await banco.notifiche._dilloAdAlexa(arrivo("person.ospite")), false);
    assert.equal(await banco.notifiche._dilloAdAlexa(arrivo("person.figlio")), true);
    assert.equal(banco.dette().length, 1);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("il movimento di giorno con la casa piena no, se nessun telefono lo vuole «sempre»", async () => {
  const banco = unBanco({ alexa: accesa({ categorie: ["sicurezza"] }) });
  try {
    conTelefoni(banco, {});
    assert.equal(await banco.notifiche._dilloAdAlexa(movimento("giorno")), false);
    assert.equal(await banco.notifiche._dilloAdAlexa(movimento("casa-vuota")), true);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});

test("la consegna di una voce spenta non arriva a Home Assistant", async () => {
  const banco = unBanco({ alexa: accesa() });
  try {
    conTelefoni(banco, { eventi: { elettrodomestici: false } });
    await banco.notifiche.consegna(lavatrice());
    await new Promise((fatto) => setImmediate(fatto));
    assert.equal(banco.dette().length, 0);
  } finally {
    rmSync(banco.cartella, { recursive: true, force: true });
  }
});
