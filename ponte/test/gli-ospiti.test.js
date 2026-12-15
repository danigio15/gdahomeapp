/* Gli ospiti: l'invito a tempo, il telefono che entra col suo QR code, i suoi
 * limiti sul filo, e la scheda «Persone e permessi» di chi amministra.
 *
 * «La babysitter stasera, i nonni per il fine settimana.» Le promesse:
 *
 *  1. l'invito porta un utente che non amministra, dura da una a 168 ore, e
 *     gli inviti aperti sono pochi;
 *  2. col codice dell'invito si entra come quell'utente, fino alla scadenza,
 *     e al massimo con quattro telefoni; il codice di tutti i giorni e la
 *     casa di prova non si toccano;
 *  3. alla scadenza, o togliendo l'invito, l'ospite esce;
 *  4. l'ospite non amministra mai, e antifurto, serrature e telecamere gli
 *     restano chiusi se l'invito non li apre;
 *  5. la scheda e' solo di chi amministra, e un ospite non si mette dietro a
 *     un utente che amministra.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Abbinamento } from "../src/abbinamento.js";
import { CasaDiProva } from "../src/casa-di-prova.js";
import {
  aperturaNuova,
  Busta,
  chiaveDiSessione,
  coppiaEffimera,
  VERSIONE,
  VERSIONE_DELL_ABBINAMENTO,
} from "../src/cifra.js";
import { Dispositivi } from "../src/dispositivi.js";
import { passaLaDogana, perLaVia, vietatoAllOspite } from "../src/dogana.js";
import { leggiLInvito } from "../src/invito.js";
import { LePersone, ruoloDi } from "../src/le-persone.js";
import {
  INVITI_AL_MASSIMO,
  ORE_AL_MASSIMO,
  Ospiti,
  SenzaUtente,
  TELEFONI_PER_INVITO,
  TroppiInviti,
} from "../src/ospiti.js";
import { Portiere } from "../src/portiere.js";

const ORA = 60 * 60 * 1000;
const CHI_AMMINISTRA = "a".repeat(32);
const LA_FAMIGLIA = "b".repeat(32);
const PER_GLI_OSPITI = "c".repeat(32);

const giro = () => new Promise((ok) => setImmediate(ok));

function orologio(partenza = 1_700_000_000_000) {
  let ora = partenza;
  return {
    adesso: () => ora,
    avanti: (quanto) => {
      ora += quanto;
    },
  };
}

function cartellaFinta() {
  const dove = mkdtempSync(join(tmpdir(), "ospiti-"));
  return { dove, via: () => rmSync(dove, { recursive: true, force: true }) };
}

/* ─── 1. L'invito ──────────────────────────────────────────────────────── */

test("l'invito vuole un utente, dura da una a 168 ore, e gli inviti aperti sono pochi", () => {
  const tempo = orologio();
  const cartella = cartellaFinta();
  try {
    const ospiti = new Ospiti({ cartella: cartella.dove, adesso: tempo.adesso });
    assert.throws(() => ospiti.invita({ nome: "Nonni" }), SenzaUtente);

    const nonni = ospiti.invita({ nome: "  Nonni\n", ore: 72, utente: PER_GLI_OSPITI });
    assert.equal(nonni.nome, "Nonni");
    assert.equal(nonni.scadeIl - nonni.natoIl, 72 * ORA);
    assert.match(nonni.codice, /^[A-Z0-9]{16}$/);
    assert.deepEqual(nonni.permessi, { antifurto: false, serrature: false, telecamere: false });

    const tanto = ospiti.invita({
      ore: 10_000,
      utente: PER_GLI_OSPITI,
      permessi: { serrature: true, chissa: true },
    });
    assert.equal(tanto.scadeIl - tanto.natoIl, ORE_AL_MASSIMO * ORA);
    assert.equal(tanto.nome, "Ospite");
    assert.deepEqual(tanto.permessi, { antifurto: false, serrature: true, telecamere: false });
    const strano = ospiti.invita({ ore: "boh", utente: PER_GLI_OSPITI });
    assert.equal(strano.scadeIl - strano.natoIl, 24 * ORA);

    while (ospiti.vivi().length < INVITI_AL_MASSIMO) ospiti.invita({ utente: PER_GLI_OSPITI });
    assert.throws(() => ospiti.invita({ utente: PER_GLI_OSPITI }), TroppiInviti);

    /* Il codice si ritrova, quello sbagliato no; dopo la scadenza nemmeno. */
    assert.equal(ospiti.diQuestoCodice(nonni.codice)?.id, nonni.id);
    assert.equal(ospiti.diQuestoCodice("ZZZZZZZZZZZZZZZZ"), null);
    tempo.avanti(72 * ORA);
    assert.equal(ospiti.diQuestoCodice(nonni.codice), null);
    assert.equal(ospiti.invito(nonni.id), null);

    /* Resta scritto dopo un riavvio, e lo spazzino toglie gli scaduti. */
    const dopo = new Ospiti({ cartella: cartella.dove, adesso: tempo.adesso });
    /* Dopo 72 ore resta solo quello da una settimana. */
    assert.deepEqual(
      dopo.vivi().map((uno) => uno.id),
      [tanto.id],
    );
    assert.equal(dopo.spazza(), INVITI_AL_MASSIMO - 1);
    assert.equal(dopo.togli(tanto.id), true);
    assert.equal(dopo.togli(tanto.id), false);
  } finally {
    cartella.via();
  }
});

/* ─── 2. Il telefono che entra ─────────────────────────────────────────── */

function presaFinta() {
  const presa = {
    mandati: [],
    chiusa: null,
    onMessaggio() {},
    onChiusa() {},
    manda(testo) {
      presa.mandati.push(testo);
      return true;
    },
    chiudi(codice, motivo) {
      if (presa.chiusa) return;
      presa.chiusa = { codice, motivo };
      presa.onChiusa();
    },
    arriva(testo) {
      presa.onMessaggio(testo);
    },
    get inChiaro() {
      return presa.mandati.filter((uno) => uno.startsWith("{")).map((uno) => JSON.parse(uno));
    },
  };
  return presa;
}

function unTelefonoCheSiAbbina(presa, codice, altro = {}) {
  const mia = coppiaEffimera();
  const apertura = aperturaNuova();
  presa.arriva(
    JSON.stringify({
      v: VERSIONE,
      abbina: VERSIONE_DELL_ABBINAMENTO,
      apertura: apertura.toString("base64"),
      mia: mia.pubblica.toString("base64"),
    }),
  );
  const pronto = presa.inChiaro.find((uno) => uno.pronto);
  if (!pronto) return { pronto: null, lette: () => [] };
  const busta = new Busta(
    chiaveDiSessione({
      miaPrivata: mia.privata,
      suaPubblica: pronto.mia,
      delTelefono: mia.pubblica,
      dellaCasa: Buffer.from(pronto.mia, "base64"),
      apertura,
      codice,
    }),
    { io: "telefono" },
  );
  presa.arriva(
    busta.chiudi(
      JSON.stringify({
        t: "conferma",
        telefono: mia.pubblica.toString("base64"),
        casa: pronto.mia,
        nome: "Telefono",
        sistema: "android",
        ...altro,
      }),
    ),
  );
  return {
    pronto,
    lette: () =>
      presa.mandati.filter((uno) => !uno.startsWith("{")).map((uno) => JSON.parse(busta.apri(uno))),
  };
}

function unPortiere({ tempo = orologio() } = {}) {
  const cartella = cartellaFinta();
  const dispositivi = new Dispositivi({ cartella: cartella.dove, adesso: tempo.adesso });
  const abbinamento = new Abbinamento({ adesso: tempo.adesso });
  const casaDiProva = new CasaDiProva({ cartella: cartella.dove, adesso: tempo.adesso });
  const ospiti = new Ospiti({ cartella: cartella.dove, adesso: tempo.adesso });
  const chiusi = [];
  const portiere = new Portiere({
    ponte: { accogli() {} },
    dispositivi,
    abbinamento,
    casaDiProva,
    ospiti,
    registro: null,
  });
  portiere.chiamata = { chiudiLAbbinamento: () => chiusi.push("abbinamento") };
  return {
    portiere,
    dispositivi,
    abbinamento,
    casaDiProva,
    ospiti,
    chiusi,
    tempo,
    via: cartella.via,
  };
}

async function entra(c, codice, nome = "Telefono") {
  const presa = presaFinta();
  c.portiere.accogli(presa, { da: "192.168.1.40" });
  const telefono = unTelefonoCheSiAbbina(presa, codice, { nome });
  await giro();
  return { presa, lette: telefono.lette() };
}

test("col codice dell'invito si entra come l'utente dell'invito, fino alla scadenza e con quattro telefoni", async () => {
  const c = unPortiere();
  try {
    const diCasa = c.abbinamento.nuovo(CHI_AMMINISTRA);
    const invito = c.ospiti.invita({
      nome: "Nonni",
      ore: 48,
      utente: PER_GLI_OSPITI,
      permessi: { serrature: true },
    });
    for (let i = 0; i < TELEFONI_PER_INVITO; i += 1) {
      const { lette } = await entra(c, invito.codice, `Telefono ${i}`);
      const [ecco] = lette;
      assert.equal(ecco.t, "ecco");
      assert.equal(ecco.dispositivo.utente, PER_GLI_OSPITI);
      assert.equal(ecco.dispositivo.finoA, invito.scadeIl);
      assert.deepEqual(ecco.dispositivo.ospite, {
        invito: invito.id,
        nome: "Nonni",
        permessi: { antifurto: false, serrature: true, telecamere: false },
      });
    }
    /* Il quinto no: quattro telefoni per invito. */
    const quinto = await entra(c, invito.codice, "Quinto");
    assert.equal(quinto.lette[0]?.t, "no");
    assert.equal(quinto.lette[0]?.motivo, "telefoni");
    assert.equal(c.dispositivi.quantiDellInvito(invito.id), TELEFONI_PER_INVITO);

    /* Il codice di tutti i giorni e' ancora li', e l'attesa al centralino
     * resta com'era; nessuno di loro e' un telefono di prova. */
    assert.notEqual(c.abbinamento.vivo(), null);
    assert.equal(c.abbinamento.vivo().codice, diCasa.codice);
    assert.deepEqual(c.chiusi, []);
    assert.equal(c.dispositivi.quantiDiProva(), 0);
    for (const uno of c.dispositivi.elenco()) assert.equal(c.dispositivi.diProva(uno.id), false);

    /* Il filo sa che e' un ospite: lo dice `riconosci`, che usa il filo. */
    const uno = c.dispositivi.elenco()[0];
    assert.equal(uno.ospite.nome, "Nonni");

    /* La casa di prova revocata non li tocca; la scadenza si'. */
    assert.deepEqual(c.dispositivi.viaQuelliDiProva({ tutti: true }), []);
    c.tempo.avanti(48 * ORA);
    assert.equal(c.dispositivi.viaQuelliDiProva().length, TELEFONI_PER_INVITO);
    assert.equal(c.dispositivi.quanti(), 0);
    /* E l'invito scaduto non apre piu'. */
    const tardi = await entra(c, invito.codice, "Tardi");
    assert.equal(c.dispositivi.quanti(), 0);
    assert.notEqual(tardi.lette[0]?.t, "ecco");
  } finally {
    c.via();
  }
});

test("un invito tolto fra la stretta di mano e la conferma non fa entrare", async () => {
  const c = unPortiere();
  try {
    const invito = c.ospiti.invita({ utente: PER_GLI_OSPITI });
    const presa = presaFinta();
    c.portiere.accogli(presa, { da: "192.168.1.41" });
    const mia = coppiaEffimera();
    const apertura = aperturaNuova();
    presa.arriva(
      JSON.stringify({
        v: VERSIONE,
        abbina: VERSIONE_DELL_ABBINAMENTO,
        apertura: apertura.toString("base64"),
        mia: mia.pubblica.toString("base64"),
      }),
    );
    const pronto = presa.inChiaro.find((uno) => uno.pronto);
    c.ospiti.togli(invito.id);
    const busta = new Busta(
      chiaveDiSessione({
        miaPrivata: mia.privata,
        suaPubblica: pronto.mia,
        delTelefono: mia.pubblica,
        dellaCasa: Buffer.from(pronto.mia, "base64"),
        apertura,
        codice: invito.codice,
      }),
      { io: "telefono" },
    );
    presa.arriva(
      busta.chiudi(
        JSON.stringify({
          t: "conferma",
          telefono: mia.pubblica.toString("base64"),
          casa: pronto.mia,
          nome: "Telefono",
          sistema: "ios",
        }),
      ),
    );
    await giro();
    assert.equal(c.dispositivi.quanti(), 0);
  } finally {
    c.via();
  }
});

/* ─── 4. I limiti sul filo ─────────────────────────────────────────────── */

const OSPITE_CHIUSO = { invito: "osp_1", nome: "Babysitter", permessi: {} };
const OSPITE_APERTO = {
  invito: "osp_2",
  nome: "Nonni",
  permessi: { antifurto: true, serrature: true, telecamere: true },
};

test("all'ospite l'antifurto e le serrature restano chiusi, se l'invito non li apre", () => {
  assert.match(vietatoAllOspite("alarm_control_panel", "alarm_disarm", OSPITE_CHIUSO), /antifurto/);
  assert.match(vietatoAllOspite("tecnoalarm", "inserisci", OSPITE_CHIUSO), /antifurto/);
  assert.equal(vietatoAllOspite("tecnoalarm", "inserisci", OSPITE_APERTO), null);
  /* E quello delle centrali delle altre marche: e' un inserimento anche lui. */
  assert.match(vietatoAllOspite("gdahome_antifurto", "inserisci", OSPITE_CHIUSO), /antifurto/);
  assert.equal(vietatoAllOspite("gdahome_antifurto", "inserisci", OSPITE_APERTO), null);
  assert.match(vietatoAllOspite("lock", "unlock", OSPITE_CHIUSO), /serrature/);
  assert.equal(vietatoAllOspite("light", "turn_on", OSPITE_CHIUSO), null);
  assert.equal(vietatoAllOspite("alarm_control_panel", "alarm_disarm", OSPITE_APERTO), null);
  assert.equal(vietatoAllOspite("lock", "unlock", null), null, "chi non e' ospite non c'entra");

  const comando = (domain, service) =>
    JSON.stringify({ id: 7, type: "call_service", domain, service, service_data: {} });
  const disinserisci = passaLaDogana(comando("alarm_control_panel", "alarm_disarm"), {
    ospite: OSPITE_CHIUSO,
  });
  assert.equal(disinserisci.passa.length, 0);
  assert.equal(disinserisci.rifiuti.length, 1);
  assert.equal(
    passaLaDogana(comando("light", "turn_on"), { ospite: OSPITE_CHIUSO }).passa.length,
    1,
  );
  assert.equal(passaLaDogana(comando("lock", "unlock"), { ospite: OSPITE_APERTO }).passa.length, 1);
  /* Anche dalla via REST. */
  assert.match(
    perLaVia({ metodo: "POST", percorso: "/api/services/lock/unlock", ospite: OSPITE_CHIUSO }),
    /serrature/,
  );
  assert.equal(
    perLaVia({ metodo: "POST", percorso: "/api/services/light/turn_on", ospite: OSPITE_CHIUSO }),
    null,
  );
});

/* ─── 5. La scheda di chi amministra ──────────────────────────────────── */

function lePersone({ tempo = orologio() } = {}) {
  const cartella = cartellaFinta();
  const dispositivi = new Dispositivi({ cartella: cartella.dove, adesso: tempo.adesso });
  const ospiti = new Ospiti({ cartella: cartella.dove, adesso: tempo.adesso });
  const scollegati = [];
  const utenti = {
    elenco: async () => [
      { id: CHI_AMMINISTRA, nome: "Chi amministra", amministratore: true, attivo: true },
      { id: LA_FAMIGLIA, nome: "Famiglia", amministratore: false, attivo: true },
      { id: PER_GLI_OSPITI, nome: "Ospiti", amministratore: false, attivo: true },
      { id: "d".repeat(32), nome: "Spento", amministratore: false, attivo: false },
    ],
  };
  const persone = new LePersone({
    ospiti,
    dispositivi,
    utenti,
    scollega: (id) => scollegati.push(id),
    invitoPer: async (codice) => `gdahome|1|${codice}||192.168.1.10:8099`,
  });
  return { persone, dispositivi, ospiti, scollegati, tempo, via: cartella.via };
}

test("persone e permessi: solo chi amministra, coi ruoli, e l'ospite mai dietro a chi amministra", async () => {
  const c = lePersone();
  try {
    const mio = c.dispositivi.abbina({ nome: "Il mio", sistema: "ios", utente: CHI_AMMINISTRA });
    c.dispositivi.abbina({ nome: "Di famiglia", sistema: "android", utente: LA_FAMIGLIA });
    const io = { id: mio.dispositivo.id, nome: "Il mio" };

    const negato = await c.persone.rispondi(
      { id: 1, type: "ponte/persone/elenco" },
      { dispositivo: io, amministra: false },
    );
    assert.equal(negato.success, false);
    assert.equal(negato.error.code, "unauthorized");

    /* L'ospite dietro a chi amministra: no. */
    const dietroAMe = await c.persone.rispondi(
      { id: 2, type: "ponte/persone/invita", utente: CHI_AMMINISTRA, ore: 4 },
      { dispositivo: io, amministra: true },
    );
    assert.equal(dietroAMe.error.code, "utente_amministratore");
    const spento = await c.persone.rispondi(
      { id: 3, type: "ponte/persone/invita", utente: "d".repeat(32), ore: 4 },
      { dispositivo: io, amministra: true },
    );
    assert.equal(spento.error.code, "utente_sconosciuto");

    const fatto = await c.persone.rispondi(
      {
        id: 4,
        type: "ponte/persone/invita",
        nome: "Babysitter",
        utente: PER_GLI_OSPITI,
        ore: 4,
        permessi: { serrature: true },
      },
      { dispositivo: io, amministra: true },
    );
    assert.equal(fatto.success, true);
    const { invito, testo, png } = fatto.result;
    assert.equal(invito.nome, "Babysitter");
    assert.equal(invito.utente, "Ospiti");
    assert.equal(invito.scadeIl - invito.natoIl, 4 * ORA);
    assert.equal(leggiLInvito(testo).codice, c.ospiti.vivi()[0].codice);
    assert.equal(Buffer.from(png, "base64").subarray(1, 4).toString(), "PNG");
    assert.equal("codice" in invito, false, "il codice sta solo nel QR");

    /* Un ospite entra con quell'invito. */
    const vivo = c.ospiti.vivi()[0];
    const ospite = c.dispositivi.abbina({
      nome: "Della babysitter",
      sistema: "android",
      utente: PER_GLI_OSPITI,
      finoA: vivo.scadeIl,
      ospite: { invito: vivo.id, nome: vivo.nome, permessi: vivo.permessi },
    });

    const elenco = await c.persone.rispondi(
      { id: 5, type: "ponte/persone/elenco" },
      { dispositivo: io, amministra: true },
    );
    const { persone, inviti, utenti } = elenco.result;
    const ruoli = Object.fromEntries(persone.map((uno) => [uno.nome, uno.ruolo]));
    assert.deepEqual(ruoli, {
      "Il mio": "amministratore",
      "Di famiglia": "famiglia",
      "Della babysitter": "ospite",
    });
    assert.equal(persone.find((uno) => uno.nome === "Il mio").questo, true);
    assert.equal(persone.find((uno) => uno.ruolo === "ospite").finoA, vivo.scadeIl);
    assert.equal(inviti.length, 1);
    assert.equal(inviti[0].telefoni, 1);
    assert.equal("codice" in inviti[0], false);
    assert.deepEqual(
      utenti.map((uno) => uno.nome),
      ["Famiglia", "Ospiti"],
      "solo chi e' attivo e non amministra",
    );

    /* Il proprio telefono non si stacca; un altro si', e il suo filo si chiude. */
    const seStesso = await c.persone.rispondi(
      { id: 6, type: "ponte/persone/stacca", dispositivo: io.id },
      { dispositivo: io, amministra: true },
    );
    assert.equal(seStesso.error.code, "e_questo");
    const famiglia = persone.find((uno) => uno.ruolo === "famiglia");
    const staccato = await c.persone.rispondi(
      { id: 7, type: "ponte/persone/stacca", dispositivo: famiglia.id },
      { dispositivo: io, amministra: true },
    );
    assert.equal(staccato.success, true);
    assert.deepEqual(c.scollegati, [famiglia.id]);

    /* Togliendo l'invito l'ospite esce subito. */
    const tolto = await c.persone.rispondi(
      { id: 8, type: "ponte/persone/togli-invito", invito: vivo.id },
      { dispositivo: io, amministra: true },
    );
    assert.deepEqual(tolto.result, { tolto: true, usciti: 1 });
    assert.ok(c.scollegati.includes(ospite.dispositivo.id));
    assert.equal(c.dispositivi.quanti(), 1);
  } finally {
    c.via();
  }
});

test("il ruolo: ospite prima di tutto, poi quello che dice Home Assistant", () => {
  const utenti = [
    { id: CHI_AMMINISTRA, amministratore: true },
    { id: LA_FAMIGLIA, amministratore: false },
  ];
  assert.equal(ruoloDi({ utente: CHI_AMMINISTRA, ospite: { invito: "x" } }, utenti), "ospite");
  assert.equal(ruoloDi({ utente: CHI_AMMINISTRA }, utenti), "amministratore");
  assert.equal(ruoloDi({ utente: LA_FAMIGLIA }, utenti), "famiglia");
  assert.equal(ruoloDi({ utente: "e".repeat(32) }, utenti), "sconosciuto");
  assert.equal(ruoloDi({ utente: "" }, utenti), "senza-utente");
});

/* ─── 6. Gli ospiti prendono un posto, con le regole delle licenze ─────── */

test("il telefono di un ospite prende un posto come gli altri, con Premium o senza", async () => {
  const c = unPortiere();
  try {
    /* Una casa con due posti, come con Base: uno e' di casa. */
    c.dispositivi.massimi = 2;
    c.dispositivi.abbina({ nome: "Telefono di casa", sistema: "ios", utente: CHI_AMMINISTRA });
    const invito = c.ospiti.invita({ nome: "Nonni", ore: 24, utente: PER_GLI_OSPITI });
    const primo = await entra(c, invito.codice, "Nonno");
    assert.equal(primo.lette[0]?.t, "ecco");
    assert.equal(c.dispositivi.quantiDiCasa(), 2);
    assert.equal(c.dispositivi.postiLiberi(), 0);
    /* Il secondo ospite non trova posto, anche se l'invito ne ha ancora. */
    const secondo = await entra(c, invito.codice, "Nonna");
    assert.equal(secondo.lette[0]?.t, "no");
    assert.equal(secondo.lette[0]?.motivo, "telefoni");
    /* E un telefono di casa nemmeno: l'ospite il posto l'ha preso davvero. */
    assert.throws(() => c.dispositivi.abbina({ nome: "Tablet", sistema: "android" }));
    /* Senza limite (Premium) c'e' posto per tutti. */
    c.dispositivi.massimi = Infinity;
    const terzo = await entra(c, invito.codice, "Nonna");
    assert.equal(terzo.lette[0]?.t, "ecco");
    assert.equal(c.dispositivi.postiLiberi(), Infinity);
  } finally {
    c.via();
  }
});

test("un invito senza posti liberi non si fa, e l'elenco dice i posti", async () => {
  const p = lePersone();
  try {
    p.dispositivi.massimi = 1;
    const vuota = await p.persone.rispondi(
      { id: 1, type: "ponte/persone/elenco" },
      { amministra: true },
    );
    assert.deepEqual(vuota.result.posti, { presi: 0, massimi: 1, liberi: 1 });
    p.dispositivi.abbina({ nome: "Telefono di casa", sistema: "ios", utente: CHI_AMMINISTRA });
    const piena = await p.persone.rispondi(
      { id: 2, type: "ponte/persone/elenco" },
      { amministra: true },
    );
    assert.deepEqual(piena.result.posti, { presi: 1, massimi: 1, liberi: 0 });
    const no = await p.persone.rispondi(
      { id: 3, type: "ponte/persone/invita", nome: "Baby sitter", utente: PER_GLI_OSPITI },
      { amministra: true },
    );
    assert.equal(no.error.code, "posti_finiti");
    /* Con Premium il limite non c'e', e l'elenco lo dice con null. */
    p.dispositivi.massimi = Infinity;
    const premium = await p.persone.rispondi(
      { id: 4, type: "ponte/persone/elenco" },
      { amministra: true },
    );
    assert.deepEqual(premium.result.posti, { presi: 1, massimi: null, liberi: null });
    const si = await p.persone.rispondi(
      { id: 5, type: "ponte/persone/invita", nome: "Baby sitter", utente: PER_GLI_OSPITI },
      { amministra: true },
    );
    assert.equal(si.success, true);
  } finally {
    p.via();
  }
});
