/* «Nella gestione installatori mi fai la possibilità di gestire le ricevute
 * che vengono emesse a loro e per cosa. Io fatturo a loro le utenze
 * agganciate e le licenze premium assegnate più ore sviluppo.» E poi: «dammi
 * la possibilità di generare anche le ricevute direttamente», «devi
 * memorizzare» e «mettere anche se ho ricevuto il pagamento».
 *
 * Quello che si tiene qui:
 *   · i conti — lordo, ritenuta d'acconto, netto — in centesimi, fatti una
 *     volta sola dal quadro;
 *   · i numeri, che ripartono da 1 ogni anno e non si ripetono;
 *   · che una ricevuta resti com'era quando cambia chi la emette o a chi è
 *     intestata, e che resti anche quando l'installatore viene eliminato;
 *   · che le veda **solo la gestione**;
 *   · e la carta: quello che esce dalla stampante, riga per riga.
 *
 * I nomi, gli indirizzi e i codici qui sotto sono inventati.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { alzaIlQuadro } from "../src/index.js";
import { DI_SERIE, NoRicevuta, Ricevute, oggi, unGiorno } from "../src/ricevute.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const GESTIONE = readFileSync(join(QUI, "..", "gestore", "index.html"), "utf8");
const CONSOLE = readFileSync(join(QUI, "..", "console", "index.html"), "utf8");

const CHI = "inst_0123456789abcdef";
const CHIAVE_DEL_GESTORE = "una-chiave-lunga-abbastanza-per-il-gestore";
/* Mezzogiorno del 3 ottobre 2026, in Italia come altrove. */
const PARTENZA = Date.UTC(2026, 9, 3, 10, 0, 0);

const IO = {
  nome: "Mario Bianchi",
  natoA: "Roma",
  natoIl: "1980-01-01",
  residenza: "Via Esempio, 1 – 00100 Roma (RM)",
  codiceFiscale: "BNCMRA80A01H501U",
  luogo: "Roma",
  pagamento: "Bonifico bancario – IBAN: IT00X0000000000000000000000\nIntestato a: Mario Bianchi",
};
const LUI = {
  nome: "Impianti Rossi S.r.l.",
  indirizzo: "Via Prova, 2 – 00100 Roma (RM)",
  codiceFiscale: "01234567890",
  partitaIva: "01234567890",
};
const VENTI_UTENZE = { cosa: "utenze", quanti: 20, prezzo: 2000 };

function banco() {
  const cartella = mkdtempSync(join(tmpdir(), "quadro-ricevute-"));
  let ora = PARTENZA;
  const ricevute = new Ricevute({ cartella, adesso: () => ora });
  ricevute.mettiLEmittente(IO);
  ricevute.mettiIlCliente(CHI, LUI);
  return {
    cartella,
    ricevute,
    vai: (a) => {
      ora = a;
    },
    chiudi: () => rmSync(cartella, { recursive: true, force: true }),
  };
}

const ilNo = (stato, errore) => (cosa) =>
  cosa instanceof NoRicevuta && cosa.stato === stato && cosa.errore === errore;

test("i conti: lordo, ritenuta d'acconto e netto, in centesimi", () => {
  const b = banco();
  try {
    const una = b.ricevute.fai(CHI, { voci: [VENTI_UTENZE] }, { nome: "Impianti Rossi" });
    assert.equal(una.lordo, 40000);
    assert.equal(una.ritenuta, 20);
    assert.equal(una.trattenuta, 8000);
    assert.equal(una.netto, 32000);
    assert.equal(una.bollo, true);
    assert.equal(una.numero, "1");
    assert.equal(una.del, "2026-10-03");
    assert.equal(una.pagataIl, null);

    /* Le tre cose insieme, con le ore a metà e i centesimi che non tornano
     * tondi: si arrotonda riga per riga, e la ritenuta sul lordo. */
    const mista = b.ricevute.fai(CHI, {
      voci: [
        { cosa: "utenze", quanti: 3, prezzo: 1999 },
        { cosa: "licenze", quanti: 2, prezzo: 2550 },
        { cosa: "ore", quanti: 2.5, prezzo: 3333 },
        { cosa: "altro", descrizione: "Sopralluogo", quanti: 1, prezzo: 1 },
      ],
      ritenuta: 0,
    });
    assert.deepEqual(
      mista.voci.map((voce) => voce.importo),
      [5997, 5100, 8333, 1],
    );
    assert.equal(mista.lordo, 19431);
    assert.equal(mista.trattenuta, 0);
    assert.equal(mista.netto, 19431);

    /* Sotto i 77,47 € la riga del bollo non ci va. */
    const piccola = b.ricevute.fai(CHI, { voci: [{ cosa: "ore", quanti: 1, prezzo: 7747 }] });
    assert.equal(piccola.bollo, false);
  } finally {
    b.chiudi();
  }
});

test("i numeri ripartono da 1 ogni anno, e nello stesso anno non si ripetono", () => {
  const b = banco();
  try {
    assert.equal(b.ricevute.prossimo("2026"), "1");
    b.ricevute.fai(CHI, { voci: [VENTI_UTENZE] });
    const seconda = b.ricevute.fai(CHI, { voci: [VENTI_UTENZE] });
    assert.equal(seconda.numero, "2");
    b.ricevute.fai(CHI, { voci: [VENTI_UTENZE] });

    /* Tolta quella di mezzo, la prossima è la 4: non si conta quante sono. */
    assert.equal(b.ricevute.togli(seconda.id), true);
    assert.equal(b.ricevute.prossimo("2026"), "4");

    assert.throws(
      () => b.ricevute.fai(CHI, { numero: "3", voci: [VENTI_UTENZE] }),
      ilNo(409, "numero-gia-usato"),
    );
    /* L'anno dopo si riparte, e l'1 dell'anno prima non dà fastidio. */
    const nuovoAnno = b.ricevute.fai(CHI, { del: "2027-01-08", voci: [VENTI_UTENZE] });
    assert.equal(nuovoAnno.numero, "1");
  } finally {
    b.chiudi();
  }
});

test("quello che non va si rifiuta, e non lascia niente a metà", () => {
  const b = banco();
  try {
    const storte = [
      [{ voci: [] }, "righe-mancanti"],
      [{}, "righe-mancanti"],
      [{ voci: [{ cosa: "utenze", quanti: 0, prezzo: 2000 }] }, "righe-mancanti"],
      [{ voci: [{ cosa: "mance", quanti: 1, prezzo: 100 }] }, "riga-sconosciuta"],
      [{ voci: [{ cosa: "ore", quanti: -1, prezzo: 100 }] }, "quantita-storta"],
      [{ voci: [{ cosa: "ore", quanti: 1, prezzo: 12.5 }] }, "prezzo-storto"],
      /* Un `NaN` passato da JSON arriva `null`: non è zero, è storto. */
      [{ voci: [{ cosa: "ore", quanti: 1, prezzo: null }] }, "prezzo-storto"],
      [{ voci: [{ cosa: "ore", quanti: null, prezzo: 4000 }] }, "quantita-storta"],
      [{ voci: [{ cosa: "ore", quanti: "2", prezzo: 4000 }] }, "quantita-storta"],
      /* Zero vuol dire niente da far pagare, anche con una descrizione. */
      [
        { voci: [{ cosa: "altro", descrizione: "Sopralluogo", quanti: 0, prezzo: 5000 }] },
        "righe-mancanti",
      ],
      [{ voci: [VENTI_UTENZE], del: "2026-02-31" }, "giorno-storto"],
      [{ voci: [VENTI_UTENZE], ritenuta: 120 }, "ritenuta-storta"],
      [{ voci: [VENTI_UTENZE], pagataIl: "ieri" }, "giorno-storto"],
    ];
    for (const [detta, perche] of storte)
      assert.throws(() => b.ricevute.fai(CHI, detta), ilNo(400, perche), perche);
    assert.equal(b.ricevute.lista.length, 0);
    assert.equal(unGiorno("2026-02-28"), "2026-02-28");
  } finally {
    b.chiudi();
  }
});

test("senza i dati di chi la emette una ricevuta non si fa", () => {
  const cartella = mkdtempSync(join(tmpdir(), "quadro-ricevute-"));
  try {
    const ricevute = new Ricevute({ cartella });
    assert.throws(
      () => ricevute.fai(CHI, { voci: [VENTI_UTENZE] }),
      ilNo(409, "mancano-i-tuoi-dati"),
    );
    /* Le scritte della carta ci sono di serie, e si possono togliere. */
    assert.equal(ricevute.emittente.titolo, DI_SERIE.titolo);
    assert.equal(ricevute.emittente.dichiarazioni.split("\n").length, 4);
    assert.equal(ricevute.emittente.ritenuta, 20);
    const senza = ricevute.mettiLEmittente({ ...IO, bollo: "", ritenuta: 0 });
    assert.equal(senza.bollo, "");
    assert.equal(senza.ritenuta, 0);
    assert.equal(ricevute.fai(CHI, { voci: [VENTI_UTENZE] }).trattenuta, 0);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("segnarla pagata non tocca la carta; correggerla la rifà con i dati di oggi", () => {
  const b = banco();
  try {
    const una = b.ricevute.fai(CHI, { voci: [VENTI_UTENZE], descrizione: "Venti utenze" });
    assert.deepEqual(una.a, LUI);
    assert.equal(una.da.nome, "Mario Bianchi");

    /* Poi cambiano tutti e due indirizzo. */
    b.ricevute.mettiLEmittente({ ...IO, residenza: "Via Nuova, 9 – 00100 Roma (RM)" });
    b.ricevute.mettiIlCliente(CHI, { ...LUI, indirizzo: "Via Altra, 7 – 00100 Roma (RM)" });

    const pagata = b.ricevute.cambia(una.id, { pagataIl: "2026-10-10" });
    assert.equal(pagata.pagataIl, "2026-10-10");
    assert.equal(pagata.descrizione, "Venti utenze");
    assert.equal(pagata.lordo, 40000);
    assert.equal(pagata.a.indirizzo, LUI.indirizzo);
    assert.equal(pagata.da.residenza, IO.residenza);
    assert.equal(b.ricevute.cambia(una.id, { pagataIl: null }).pagataIl, null);

    const rifatta = b.ricevute.cambia(
      una.id,
      { voci: [{ cosa: "utenze", quanti: 21, prezzo: 2000 }] },
      { nome: "Impianti Rossi" },
    );
    assert.equal(rifatta.lordo, 42000);
    assert.equal(rifatta.numero, "1");
    assert.equal(rifatta.a.indirizzo, "Via Altra, 7 – 00100 Roma (RM)");
    assert.equal(rifatta.da.residenza, "Via Nuova, 9 – 00100 Roma (RM)");

    assert.throws(
      () => b.ricevute.cambia("ric_0000000000000000", {}),
      ilNo(404, "questa ricevuta non c'e'"),
    );
  } finally {
    b.chiudi();
  }
});

test("restano sul disco, dove le legge solo il processo, e tornano a un riavvio", () => {
  const b = banco();
  try {
    const una = b.ricevute.fai(CHI, { voci: [VENTI_UTENZE], pagataIl: "2026-10-05" });
    assert.equal(statSync(join(b.cartella, "ricevute.json")).mode & 0o777, 0o600);
    const riaperte = new Ricevute({ cartella: b.cartella });
    assert.deepEqual(riaperte.quadro().ricevute, [una]);
    assert.equal(riaperte.cliente(CHI).nome, LUI.nome);

    /* Un installatore eliminato: i suoi dati se ne vanno, le ricevute no. */
    riaperte.dimentica(CHI);
    assert.equal(riaperte.cliente(CHI).nome, "");
    assert.equal(riaperte.quadro().ricevute[0].a.nome, LUI.nome);
  } finally {
    b.chiudi();
  }
});

test("i dati di chi emette restano salvati, e si cambiano quando si vuole", () => {
  const b = banco();
  try {
    /* Salvati una volta: a un riavvio ci sono ancora, tutti. */
    const riaperte = new Ricevute({ cartella: b.cartella });
    for (const [chiave, valore] of Object.entries(IO))
      assert.equal(riaperte.emittente[chiave], valore, chiave);

    /* Si cambia una cosa sola, e il resto resta com'era. */
    riaperte.mettiLEmittente({
      ...riaperte.emittente,
      residenza: "Via Nuova, 9 – 00100 Roma (RM)",
    });
    const dopo = new Ricevute({ cartella: b.cartella }).emittente;
    assert.equal(dopo.residenza, "Via Nuova, 9 – 00100 Roma (RM)");
    assert.equal(dopo.nome, IO.nome);
    assert.equal(dopo.codiceFiscale, IO.codiceFiscale);
    assert.equal(dopo.pagamento, IO.pagamento);

    /* Nella gestione la riga per cambiarli c'è nella scheda di ogni
     * installatore e in fondo al loro elenco: si trova senza aprirne uno. */
    assert.match(
      GESTIONE,
      /function iMieiDati\(\) \{[\s\S]*?data-emittente>[\s\S]*?data-emittente-salva/,
    );
    assert.match(
      GESTIONE,
      /iMieiDatiInElenco\(\)\}\s*\$\{\/\* già HTML \*\/ leRicevuteRimaste\(\)\}/,
    );
    assert.match(
      GESTIONE,
      /function iMieiDatiInElenco\(\) \{\s*if \(foglioAperto\?\.tipo === "installatore"\) return "";/,
    );
  } finally {
    b.chiudi();
  }
});

/* ─── Dalla porta ────────────────────────────────────────────────────── */

/* ── «Mi devi mettere una spunta vicino alle case agganciate per indicare
 *    quali sono state fatturate e con quale ricevuta, idem per le utenze
 *    premium» ─────────────────────────────────────────────────────────── */

const VILLA = { casa: `casa_${"1".repeat(32)}`, nome: "Villa sul colle" };
const BOTTEGA = { casa: `casa_${"2".repeat(32)}`, nome: "Bottega" };
const STUDIO = { casa: `casa_${"3".repeat(32)}`, nome: "Studio" };

test("una ricevuta ricorda quali case fattura, e quali Premium", () => {
  const b = banco();
  try {
    const una = b.ricevute.fai(CHI, {
      voci: [
        { cosa: "utenze", quanti: 2, prezzo: 2000 },
        { cosa: "licenze", quanti: 1, prezzo: 2500 },
      ],
      /* la stessa casa detta due volte conta una */
      case: [VILLA, BOTTEGA, VILLA],
      premium: [VILLA],
    });
    assert.deepEqual(una.case, [VILLA, BOTTEGA]);
    assert.deepEqual(una.premium, [VILLA]);

    /* Segnarla pagata non le tocca; ridette, cambiano. */
    const pagata = b.ricevute.cambia(una.id, { pagataIl: "2026-10-05" });
    assert.deepEqual(pagata.case, [VILLA, BOTTEGA]);
    assert.deepEqual(pagata.premium, [VILLA]);
    const corretta = b.ricevute.cambia(una.id, { case: [STUDIO], premium: [] });
    assert.deepEqual(corretta.case, [STUDIO]);
    assert.deepEqual(corretta.premium, []);

    /* Restano sul disco, con il nome che la casa aveva quel giorno. */
    const riletta = new Ricevute({ cartella: b.cartella }).quella(una.id);
    assert.deepEqual(riletta.case, [STUDIO]);

    /* Una ricevuta fatta senza dirle: nessuna casa, e nessun errore. */
    const senza = b.ricevute.fai(CHI, { voci: [VENTI_UTENZE] });
    assert.deepEqual(senza.case, []);
    assert.deepEqual(senza.premium, []);
  } finally {
    b.chiudi();
  }
});

test("un elenco di case scritto male si rifiuta", () => {
  const b = banco();
  try {
    for (const storte of [
      "casa_1",
      [{ casa: "casa_1" }],
      [{ casa: "inst_0123456789abcdef" }],
      [null],
      Array.from({ length: 201 }, () => VILLA),
    ]) {
      assert.throws(
        () => b.ricevute.fai(CHI, { voci: [VENTI_UTENZE], case: storte }),
        ilNo(400, "case-storte"),
      );
      assert.throws(
        () => b.ricevute.fai(CHI, { voci: [VENTI_UTENZE], premium: storte }),
        ilNo(400, "case-storte"),
      );
    }
    assert.equal(b.ricevute.lista.length, 0);
    /* Il nome e' una riga sola, e corta. */
    const una = b.ricevute.fai(CHI, {
      voci: [VENTI_UTENZE],
      case: [{ casa: VILLA.casa, nome: `Villa\nsul colle ${"x".repeat(200)}` }],
    });
    assert.equal(una.case[0].nome.includes("\n"), false);
    assert.ok(una.case[0].nome.length <= 80);
  } finally {
    b.chiudi();
  }
});

async function acceso() {
  const cartella = mkdtempSync(join(tmpdir(), "quadro-ricevute-"));
  const quadro = await alzaIlQuadro({
    porta: 0,
    cartella,
    livello: "errore",
    chiaveDelGestore: CHIAVE_DEL_GESTORE,
  });
  const dove = `http://127.0.0.1:${quadro.porta}`;
  const con =
    (chiave) =>
    (via, metodo = "GET", corpo) =>
      fetch(`${dove}${via}`, {
        method: metodo,
        headers: { authorization: `Bearer ${chiave}`, "content-type": "application/json" },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
      });
  const gestore = con(CHIAVE_DEL_GESTORE);
  const uno = await (
    await gestore("/gestore/installatori", "POST", { nome: "Impianti Rossi", soglia: 0 })
  ).json();
  return {
    dove,
    gestore,
    uno,
    installatore: con(uno.chiave),
    chiudi: async () => {
      await quadro.spegni();
      rmSync(cartella, { recursive: true, force: true });
    },
  };
}

test("dalla gestione: si scrivono i dati, si fa una ricevuta, si segna pagata, si toglie", async () => {
  const b = await acceso();
  /* Questo quadro va con l'orologio vero, e il numero che viene dopo si conta
   * nell'anno in corso: le ricevute della prova sono di quest'anno, qualunque
   * sia — scritte col 2026, al primo gennaio il «prossimo» tornava a 1. */
  const anno = oggi().slice(0, 4);
  try {
    const vuoto = await (await b.gestore("/gestore/ricevute")).json();
    assert.deepEqual(vuoto.ricevute, []);
    assert.equal(vuoto.prossimo, "1");

    /* Prima dei dati: no, e detto in un modo che la pagina sa leggere. */
    const presto = await b.gestore(`/gestore/installatore/${b.uno.chi}/ricevute`, "POST", {
      voci: [VENTI_UTENZE],
    });
    assert.equal(presto.status, 409);
    assert.equal((await presto.json()).errore, "mancano-i-tuoi-dati");

    assert.equal((await b.gestore("/gestore/ricevute/emittente", "PUT", IO)).status, 200);
    assert.equal(
      (await b.gestore(`/gestore/installatore/${b.uno.chi}/intestazione`, "PUT", LUI)).status,
      200,
    );

    const fatta = await (
      await b.gestore(`/gestore/installatore/${b.uno.chi}/ricevute`, "POST", {
        del: `${anno}-09-23`,
        voci: [VENTI_UTENZE],
        descrizione: "Associazione e gestione di 20 utenze",
      })
    ).json();
    assert.equal(fatta.fatta.numero, "1");
    assert.equal(fatta.fatta.netto, 32000);
    assert.equal(fatta.fatta.a.nome, LUI.nome);
    assert.equal(fatta.ricevute.length, 1);
    assert.equal(fatta.prossimo, "2");

    const pagata = await (
      await b.gestore(`/gestore/ricevuta/${fatta.fatta.id}`, "PUT", { pagataIl: `${anno}-10-02` })
    ).json();
    assert.equal(pagata.cambiata.pagataIl, `${anno}-10-02`);
    assert.equal(pagata.cambiata.descrizione, "Associazione e gestione di 20 utenze");

    const doppia = await b.gestore(`/gestore/installatore/${b.uno.chi}/ricevute`, "POST", {
      del: `${anno}-11-01`,
      numero: "1",
      voci: [VENTI_UTENZE],
    });
    assert.equal(doppia.status, 409);

    assert.equal((await b.gestore("/gestore/ricevuta/ric_0000000000000000", "DELETE")).status, 404);
    const tolta = await (await b.gestore(`/gestore/ricevuta/${fatta.fatta.id}`, "DELETE")).json();
    assert.deepEqual(tolta.ricevute, []);
  } finally {
    await b.chiudi();
  }
});

test("le vede solo la gestione: l'installatore no, e chi non ha chiave nemmeno", async () => {
  const b = await acceso();
  try {
    await b.gestore("/gestore/ricevute/emittente", "PUT", IO);
    await b.gestore(`/gestore/installatore/${b.uno.chi}/ricevute`, "POST", {
      voci: [VENTI_UTENZE],
    });

    /* Con la sua chiave, alla porta della gestione: no. */
    assert.equal((await b.installatore("/gestore/ricevute")).status, 401);
    assert.equal(
      (
        await b.installatore(`/gestore/installatore/${b.uno.chi}/ricevute`, "POST", {
          voci: [VENTI_UTENZE],
        })
      ).status,
      401,
    );
    /* E alla sua porta una via per le ricevute non c'è. */
    assert.equal((await b.installatore("/console/ricevute")).status, 404);
    assert.equal((await fetch(`${b.dove}/gestore/ricevute`)).status, 401);

    /* Nemmeno in quello che il cruscotto gli racconta di sé e delle sue case. */
    for (const via of ["/console/io", "/console/case", "/console/licenze"]) {
      const detto = await (await b.installatore(via)).text();
      assert.doesNotMatch(detto, /ricevut|Mario Bianchi|BNCMRA/i, via);
    }
    /* La sua pagina parla delle ricevute dei negozi, non di queste. */
    assert.doesNotMatch(CONSOLE, /gestore\/ricevute|data-ricevuta|ricevuta-carta/);
  } finally {
    await b.chiudi();
  }
});

test("eliminato l'installatore, le sue ricevute restano nei conti", async () => {
  const b = await acceso();
  try {
    await b.gestore("/gestore/ricevute/emittente", "PUT", IO);
    await b.gestore(`/gestore/installatore/${b.uno.chi}/intestazione`, "PUT", LUI);
    const { fatta } = await (
      await b.gestore(`/gestore/installatore/${b.uno.chi}/ricevute`, "POST", {
        voci: [VENTI_UTENZE],
      })
    ).json();

    assert.equal((await b.gestore(`/gestore/installatore/${b.uno.chi}`, "DELETE")).status, 200);
    const dopo = await (await b.gestore("/gestore/ricevute")).json();
    assert.equal(dopo.ricevute.length, 1);
    assert.equal(dopo.ricevute[0].a.nome, LUI.nome);
    assert.deepEqual(dopo.clienti, {});

    /* Si segna ancora pagata, e resta intestata a chi era. */
    const pagata = await (
      await b.gestore(`/gestore/ricevuta/${fatta.id}`, "PUT", { pagataIl: "2026-12-01" })
    ).json();
    assert.equal(pagata.cambiata.pagataIl, "2026-12-01");
    assert.equal(pagata.cambiata.a.nome, LUI.nome);
    assert.match(GESTIONE, /function leRicevuteRimaste\(\)/);
  } finally {
    await b.chiudi();
  }
});

test("il logo della carta si serve senza chiave, ed è un'immagine", async () => {
  const b = await acceso();
  try {
    const logo = await fetch(`${b.dove}/marchio/gdahome.png`);
    assert.equal(logo.status, 200);
    assert.equal(logo.headers.get("content-type"), "image/png");
    assert.ok((await logo.arrayBuffer()).byteLength > 1000);
  } finally {
    await b.chiudi();
  }
});

/* ─── La pagina ──────────────────────────────────────────────────────── */

/* I pezzi della gestione che fanno i conti a parole e disegnano la carta,
 * presi dalla pagina vera: tra due righe che ci sono una volta sola. */
function laPagina() {
  const pezzo = (da, a) => {
    const inizio = GESTIONE.indexOf(da);
    const fine = GESTIONE.indexOf(a, inizio);
    assert.ok(inizio > 0 && fine > inizio, `nella pagina non trovo: ${da}`);
    assert.equal(GESTIONE.indexOf(da, inizio + 1), -1, `nella pagina c'è due volte: ${da}`);
    return GESTIONE.slice(inizio, fine);
  };
  const sorgente = [
    pezzo("      const testo = (cosa) =>", "      /* Il CHANGELOG, disegnato"),
    pezzo("      const LE_COSE = [", "      const leRicevuteDi = (chi) =>"),
    "const RICEVUTE = { ricevute: [] };",
    pezzo("      function lUltimoPrezzo(cosa) {", "      /* Una ricevuta nuova per lui"),
    pezzo("      function laBozzaDa(ricevuta) {", "      /* I conti di una bozza"),
    pezzo("      function laCarta(una) {", "      /* La carta si apre sopra a tutto"),
    "return { iCentesimi, leQuante, inCasella, gliEuro, ilGiornoBreve, leVociDette, laDescrizioneProposta, laCarta, laBozzaDa, leVociDellaBozza, cosaNonVa, oggiComeGiorno };",
  ].join("\n");
  return new Function(sorgente)();
}

/* La pagina con le case di un installatore e le ricevute gia' fatte: le
 * funzioni delle spunte guardano l'una e le altre. */
function laPaginaConLeCase({ ricevute = [], sue = [], licenze = {} } = {}) {
  const pezzo = (da, a) => {
    const inizio = GESTIONE.indexOf(da);
    const fine = GESTIONE.indexOf(a, inizio);
    assert.ok(inizio > 0 && fine > inizio, `nella pagina non trovo: ${da}`);
    return GESTIONE.slice(inizio, fine);
  };
  const sorgente = [
    pezzo("      const testo = (cosa) =>", "      /* Il CHANGELOG, disegnato"),
    'const LE_APP = ["gdahome", "gdanav"];',
    "const RICEVUTE = { ricevute, emittente: {}, clienti: {}, prossimo: '3' };",
    "const LE_CASE_DI = new Map([[uno.chi, { case: sue }]]);",
    "const INSTALLATORI = [uno];",
    "const CONTI = { tutte: sue.map((casa) => ({ matricola: casa.casa, licenza: { buona: licenze[casa.casa] ? (typeof licenze[casa.casa] === 'string' ? { origine: licenze[casa.casa], installatore: licenze[casa.casa] === 'installatore' ? uno.chi : null } : licenze[casa.casa]) : null } })) };",
    pezzo("      const LE_COSE = [", "      /* ── Il modulo di una ricevuta ── */"),
    "return { leCaseDaFatturare, leRicevuteCon, leFattureDellaCasa, leCaseDellaRicevuta, laBozzaNuova, laBozzaDa };",
  ].join("\n");
  const uno = { chi: CHI, case: sue.length, pacchetto: {} };
  return {
    ...new Function("ricevute", "sue", "licenze", "uno", sorgente)(ricevute, sue, licenze, uno),
    uno,
  };
}

const LE_SUE = [VILLA, BOTTEGA, STUDIO].map((casa) => ({ ...casa, senzaNome: false }));
const GIA_FATTE = [
  {
    id: "ric_2222222222222222",
    di: CHI,
    numero: "2",
    del: "2026-11-18",
    voci: [],
    premium: [VILLA],
  },
  {
    id: "ric_1111111111111111",
    di: CHI,
    numero: "1",
    del: "2026-09-23",
    voci: [],
    case: [VILLA, BOTTEGA],
  },
];

test("la Premium data da un altro installatore non si mette in conto a questo", () => {
  /* La villa e' passata a lui con la licenza che le aveva dato un altro. */
  const p = laPaginaConLeCase({
    sue: LE_SUE,
    licenze: {
      [VILLA.casa]: { origine: "installatore", installatore: "inst_fedcba9876543210" },
      [BOTTEGA.casa]: "installatore",
    },
  });
  const sue = p.leCaseDaFatturare(p.uno);
  assert.deepEqual(
    sue.map((casa) => [casa.casa, casa.premium]),
    [
      [VILLA.casa, false],
      [BOTTEGA.casa, true],
      [STUDIO.casa, false],
    ],
  );
  const bozza = p.laBozzaNuova(p.uno);
  assert.deepEqual(bozza.premium, [BOTTEGA.casa]);
  assert.equal(bozza.voci.licenze.quanti, "1");
  /* E nella scheda si guarda la stessa cosa. */
  assert.match(GESTIONE, /const suaPremium = laPremiumESua\(licenza, uno\.chi\);/);
});

test("accanto a ogni casa: fatturata, e con quale ricevuta, o da fatturare", () => {
  const p = laPaginaConLeCase({
    ricevute: GIA_FATTE,
    sue: LE_SUE,
    licenze: {
      [VILLA.casa]: "installatore",
      [BOTTEGA.casa]: "installatore",
      [STUDIO.casa]: "negozio",
    },
  });
  const villa = p.leFattureDellaCasa(VILLA.casa, true);
  assert.match(villa, /pastiglia bene">✓ Utenza fatturata · n\. 1 del 23\/09\/2026</);
  assert.match(villa, /pastiglia bene">✓ Premium fatturata · n\. 2 del 18\/11\/2026</);
  const bottega = p.leFattureDellaCasa(BOTTEGA.casa, true);
  assert.match(bottega, /✓ Utenza fatturata · n\. 1 del 23\/09\/2026/);
  assert.match(bottega, /pastiglia attenta">Premium da fatturare</);
  /* La Premium del negozio l'ha pagata chi ci abita: all'installatore non si
   * fattura, e la pastiglia non c'e'. */
  const studio = p.leFattureDellaCasa(STUDIO.casa, false);
  assert.match(studio, /pastiglia attenta">Utenza da fatturare</);
  assert.doesNotMatch(studio, /Premium/);
  assert.deepEqual(
    p.leCaseDaFatturare(p.uno).map((casa) => casa.premium),
    [true, true, false],
  );
  /* La ricevuta che si sta correggendo non conta contro se stessa. */
  assert.equal(p.leRicevuteCon("case", VILLA.casa).length, 1);
  assert.equal(p.leRicevuteCon("case", VILLA.casa, "ric_1111111111111111").length, 0);
  /* E nell'elenco delle ricevute, le case di ognuna. */
  assert.equal(p.leCaseDellaRicevuta(GIA_FATTE[1]), "Utenze: Villa sul colle, Bottega");
  assert.equal(p.leCaseDellaRicevuta(GIA_FATTE[0]), "Premium: Villa sul colle");
  assert.equal(p.leCaseDellaRicevuta({ voci: [] }), "");
});

test("una ricevuta nuova parte da quello che non è ancora stato fatturato", () => {
  const p = laPaginaConLeCase({
    ricevute: GIA_FATTE,
    sue: LE_SUE,
    licenze: { [VILLA.casa]: "installatore", [BOTTEGA.casa]: "installatore" },
  });
  const bozza = p.laBozzaNuova(p.uno);
  assert.deepEqual(bozza.case, [STUDIO.casa]);
  assert.deepEqual(bozza.premium, [BOTTEGA.casa]);
  assert.equal(bozza.voci.utenze.quanti, "1");
  assert.equal(bozza.voci.licenze.quanti, "1");
  /* Riaperta, una ricevuta ha le sue spunte, e i nomi di allora. */
  const riaperta = p.laBozzaDa({ ...GIA_FATTE[1], ritenuta: 20, descrizione: "" });
  assert.deepEqual(riaperta.case, [VILLA.casa, BOTTEGA.casa]);
  assert.deepEqual(riaperta.premium, []);
  assert.equal(riaperta.nomi[BOTTEGA.casa], "Bottega");
  /* Senza l'elenco delle case valgono i conti di adesso, come prima. */
  const alBuio = laPaginaConLeCase({ ricevute: [], sue: [] });
  const cieca = alBuio.laBozzaNuova({ chi: "inst_fedcba9876543210", case: 7, pacchetto: {} });
  assert.equal(cieca.voci.utenze.quanti, "7");
  assert.deepEqual(cieca.case, []);
});

test("le spunte stanno nel modulo, contano da sole e vanno al quadro", () => {
  assert.match(GESTIONE, /data-rq="\$\{testo\(quale\)\}" value="\$\{testo\(matricola\)\}"/);
  assert.match(GESTIONE, /RICEVUTA_BOZZA\.voci\[cosa\]\.quanti = String\(spuntate\.length\)/);
  /* …ma solo finché quantità e spunte andavano insieme: una ricevuta già
   * emessa per venti utenze non diventa di cinque perché si spuntano le case. */
  assert.match(
    GESTIONE,
    /const seguiva =\s*leQuante\(RICEVUTA_BOZZA\.voci\[cosa\]\.quanti\) === \(RICEVUTA_BOZZA\[quale\] \|\| \[\]\)\.length;\s*RICEVUTA_BOZZA\[quale\] = spuntate;\s*if \(seguiva\) \{/,
  );
  assert.match(
    GESTIONE,
    /case: leCaseDellaBozza\(bozza, "case"\),\s*premium: leCaseDellaBozza\(bozza, "premium"\),/,
  );
  assert.match(
    GESTIONE,
    /\$\{\/\* già HTML \*\/ leFattureDellaCasa\(String\(casa\.casa\), suaPremium\)\}/,
  );
});

test("i soldi scritti a mano diventano centesimi, e tornano come si leggono", () => {
  const p = laPagina();
  assert.equal(p.iCentesimi("20"), 2000);
  assert.equal(p.iCentesimi("20,5"), 2050);
  assert.equal(p.iCentesimi("20.50"), 2050);
  assert.equal(p.iCentesimi("1.250,00 €"), 125000);
  assert.equal(p.iCentesimi(""), 0);
  assert.ok(Number.isNaN(p.iCentesimi("venti")));
  assert.equal(p.leQuante("2,5"), 2.5);
  assert.equal(p.inCasella(2050), "20,50");
  assert.equal(p.gliEuro(125000), "1.250,00 €");
  assert.equal(p.ilGiornoBreve("2026-09-23"), "23/09/2026");
});

test("la descrizione si scrive dalle righe", () => {
  const p = laPagina();
  const premessa =
    "Sviluppo e fornitura di software per la gestione degli impianti tramite Home Assistant basato sull'applicazione GdAHome";
  assert.equal(
    p.laDescrizioneProposta([{ cosa: "utenze", quanti: 20 }]),
    `${premessa}, comprensivo di associazione e gestione di 20 utenze`,
  );
  assert.equal(
    p.laDescrizioneProposta([
      { cosa: "utenze", quanti: 1 },
      { cosa: "licenze", quanti: 5 },
      { cosa: "ore", quanti: 2.5 },
      { cosa: "altro", quanti: 1, descrizione: "sopralluogo" },
    ]),
    `${premessa}, comprensivo di associazione e gestione di 1 utenza, 5 licenze Premium, 2,5 ore di sviluppo e sopralluogo`,
  );
  assert.equal(p.laDescrizioneProposta([{ cosa: "ore", quanti: 0 }]), premessa);
  assert.equal(
    p.leVociDette({
      voci: [
        { cosa: "utenze", quanti: 20, prezzo: 2000 },
        { cosa: "ore", quanti: 1, prezzo: 4000 },
      ],
    }),
    "20 utenze × 20,00 € · 1 ora di sviluppo × 40,00 €",
  );
});

test("quello che è scritto male ferma il salvataggio, invece di sparire", () => {
  const p = laPagina();
  const bozza = (voci, ritenuta = "20") => ({
    voci: {
      utenze: { quanti: "0", prezzo: "20,00" },
      licenze: { quanti: "0", prezzo: "25,00" },
      ore: { quanti: "0", prezzo: "40,00" },
      altro: [{ descrizione: "", quanti: "1", prezzo: "" }],
      ...voci,
    },
    ritenuta,
  });
  assert.equal(p.cosaNonVa(bozza({ utenze: { quanti: "6", prezzo: "20,00" } })), "");
  /* Una quantità sbagliata a scrivere non è zero: prima la riga spariva. */
  assert.equal(
    p.cosaNonVa(
      bozza({ utenze: { quanti: "6", prezzo: "20,00" }, ore: { quanti: "4x", prezzo: "40,00" } }),
    ),
    "quantita-storta",
  );
  /* Né un prezzo sbagliato diventa zero… */
  assert.equal(p.cosaNonVa(bozza({ ore: { quanti: "4", prezzo: "quaranta" } })), "prezzo-storto");
  /* …ma quello di una riga a zero non interessa a nessuno. */
  assert.equal(p.cosaNonVa(bozza({ ore: { quanti: "0", prezzo: "boh" } })), "");
  /* Né una ritenuta sbagliata diventa quella di serie. */
  assert.equal(
    p.cosaNonVa(bozza({ utenze: { quanti: "6", prezzo: "20,00" } }, "venti")),
    "ritenuta-storta",
  );
  assert.equal(
    p.cosaNonVa(bozza({ utenze: { quanti: "6", prezzo: "20,00" } }, "120")),
    "ritenuta-storta",
  );
  assert.equal(p.cosaNonVa(bozza({ utenze: { quanti: "6", prezzo: "20,00" } }, "0")), "");

  /* La riga libera con zero nella quantità non si fa pagare: prima valeva 1. */
  const libera = (quanti) =>
    p.leVociDellaBozza(bozza({ altro: [{ descrizione: "Sopralluogo", quanti, prezzo: "50,00" }] }));
  assert.deepEqual(libera("0"), []);
  assert.deepEqual(libera("2"), [
    { cosa: "altro", descrizione: "Sopralluogo", quanti: 2, prezzo: 5000 },
  ]);
  assert.match(
    GESTIONE,
    /const no = cosaNonVa\(bozza\);\s*if \(no\) \{\s*avvisa\(I_NO_DELLE_RICEVUTE\[no\]\);\s*return;/,
  );
});

test("di righe a mano se ne mettono quante ne servono, e riaperta ci sono tutte", () => {
  const p = laPagina();
  const b = banco();
  try {
    const bozza = {
      voci: {
        utenze: { quanti: "2", prezzo: "20,00" },
        licenze: { quanti: "0", prezzo: "0,00" },
        ore: { quanti: "0", prezzo: "0,00" },
        altro: [
          { descrizione: "Sopralluogo", quanti: "1", prezzo: "50,00" },
          { descrizione: "Sensore di apertura", quanti: "3", prezzo: "12,50" },
          { descrizione: "", quanti: "1", prezzo: "" },
          { descrizione: "Trasferta", quanti: "1", prezzo: "30" },
        ],
      },
      ritenuta: "20",
    };
    assert.equal(p.cosaNonVa(bozza), "");
    const voci = p.leVociDellaBozza(bozza);
    assert.deepEqual(
      voci.map((voce) => [voce.cosa, voce.descrizione, voce.quanti, voce.prezzo]),
      [
        ["utenze", "", 2, 2000],
        ["altro", "Sopralluogo", 1, 5000],
        ["altro", "Sensore di apertura", 3, 1250],
        ["altro", "Trasferta", 1, 3000],
      ],
    );
    const una = b.ricevute.fai(CHI, { voci, descrizione: p.laDescrizioneProposta(voci) });
    assert.equal(una.lordo, 4000 + 5000 + 3750 + 3000);
    assert.match(una.descrizione, /2 utenze, Sopralluogo, Sensore di apertura e Trasferta$/);
    /* Prima ne restava una sola, l'ultima: correggere la ricevuta toglieva le altre. */
    const riaperta = p.laBozzaDa(una);
    assert.deepEqual(
      riaperta.voci.altro.map((riga) => [riga.descrizione, riga.quanti, riga.prezzo]),
      [
        ["Sopralluogo", "1", "50,00"],
        ["Sensore di apertura", "3", "12,50"],
        ["Trasferta", "1", "30,00"],
      ],
    );
    assert.equal(riaperta.descrizioneSua, false);
    assert.deepEqual(p.leVociDellaBozza(riaperta), voci);
  } finally {
    b.chiudi();
  }
});

test("una riga a mano a metà si dice, non sparisce", () => {
  const p = laPagina();
  const con = (...altro) => ({
    voci: {
      utenze: { quanti: "1", prezzo: "20,00" },
      licenze: { quanti: "0", prezzo: "" },
      ore: { quanti: "0", prezzo: "" },
      altro,
    },
    ritenuta: "20",
  });
  assert.equal(
    p.cosaNonVa(con({ descrizione: "Trasferta", quanti: "1", prezzo: "" })),
    "riga-a-meta",
  );
  assert.equal(p.cosaNonVa(con({ descrizione: "", quanti: "1", prezzo: "30" })), "riga-a-meta");
  assert.equal(p.cosaNonVa(con({ descrizione: "", quanti: "1", prezzo: "" })), "");
  assert.equal(p.cosaNonVa(con({ descrizione: "Trasferta", quanti: "0", prezzo: "" })), "");
});

test("la descrizione di tante righe ci sta tutta", () => {
  const b = banco();
  try {
    const voci = Array.from({ length: 17 }, (_, i) => ({
      cosa: "altro",
      descrizione: `Lavorazione numero ${i + 1}, ${"x".repeat(60)}`,
      quanti: 1,
      prezzo: 1000,
    }));
    const descrizione = laPagina().laDescrizioneProposta(voci);
    assert.ok(descrizione.length > 800);
    assert.equal(b.ricevute.fai(CHI, { voci, descrizione }).descrizione, descrizione);
  } finally {
    b.chiudi();
  }
});

test("riaperta, la descrizione scritta da sola continua a seguire le righe", () => {
  const p = laPagina();
  const voci = [{ cosa: "utenze", descrizione: "", quanti: 20, prezzo: 2000 }];
  const daSola = p.laBozzaDa({
    id: "ric_0123456789abcdef",
    voci,
    descrizione: p.laDescrizioneProposta(voci),
  });
  assert.equal(daSola.descrizioneSua, false);
  const aMano = p.laBozzaDa({
    id: "ric_0123456789abcdef",
    voci,
    descrizione: "Venti utenze, come d'accordo",
  });
  assert.equal(aMano.descrizioneSua, true);
  assert.equal(daSola.voci.utenze.quanti, "20");
  assert.equal(daSola.voci.utenze.prezzo, "20,00");
});

test("«oggi» è il giorno in Italia, come lo conta il quadro", () => {
  const p = laPagina();
  assert.match(p.oggiComeGiorno(), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(
    GESTIONE,
    /IL_GIORNO_IN_ITALIA = new Intl\.DateTimeFormat\("en-CA", \{\s*timeZone: "Europe\/Rome"/,
  );
});

test("la carta: prestatore, committente, importi, dichiarazioni, pagamento", () => {
  const b = banco();
  try {
    const p = laPagina();
    const una = b.ricevute.fai(CHI, {
      del: "2026-09-23",
      voci: [VENTI_UTENZE],
      descrizione: "Associazione e gestione di 20 utenze <b>",
    });
    const carta = p.laCarta(una).replace(/\s+/g, " ");
    for (const scritta of [
      "RICEVUTA PER PRESTAZIONE OCCASIONALE",
      "N. 1 del 23/09/2026",
      "Nome e cognome: Mario Bianchi",
      "Nato a Roma il 01/01/1980",
      "Residente in Via Esempio, 1 – 00100 Roma (RM)",
      "Codice fiscale: BNCMRA80A01H501U",
      "Ragione Sociale: Impianti Rossi S.r.l.",
      "Indirizzo: Via Prova, 2 – 00100 Roma (RM)",
      "Codice fiscale e P. IVA: 01234567890",
      "<td>Compenso lordo</td><td>€ 400,00</td>",
      "<td>Ritenuta d'acconto 20%</td><td>€ 80,00</td>",
      "<td>NETTO A PAGARE</td><td>€ 320,00</td>",
      "Il/La sottoscritto/a dichiara che:",
      "Imposta di bollo da € 2,00",
      "Bonifico bancario – IBAN: IT00X0000000000000000000000",
      "Intestato a: Mario Bianchi",
      "Roma, 23/09/2026",
    ])
      assert.ok(carta.includes(scritta), `sulla carta manca: ${scritta}`);
    assert.equal(carta.match(/<li>/g).length, 4);
    /* Quello che si scrive nella descrizione resta testo. */
    assert.ok(carta.includes("20 utenze &lt;b&gt;"));
    assert.doesNotMatch(carta, /class="manca"/);

    /* Senza ritenuta la riga non c'è, e sotto la soglia nemmeno il bollo. */
    const piccola = b.ricevute.fai(CHI, {
      voci: [{ cosa: "ore", quanti: 1, prezzo: 5000 }],
      ritenuta: 0,
    });
    const senza = p.laCarta(piccola).replace(/\s+/g, " ");
    assert.doesNotMatch(senza, /Ritenuta/);
    assert.doesNotMatch(senza, /Imposta di bollo/);
    assert.ok(senza.includes("<td>NETTO A PAGARE</td><td>€ 50,00</td>"));
  } finally {
    b.chiudi();
  }
});

test("in stampa sul foglio resta solo la carta", () => {
  assert.match(GESTIONE, /@page \{\s*size: A4;/);
  assert.match(
    GESTIONE,
    /@media print \{[\s\S]*body\.con-la-ricevuta > :not\(\.ricevuta-sfondo\) \{\s*display: none !important;/,
  );
  assert.match(GESTIONE, /body\.con-la-ricevuta \.ricevuta-barra \{\s*display: none;/);
});
