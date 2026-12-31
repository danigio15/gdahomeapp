/**
 * «Pulsante stampa e crea pdf non funziona su smartphone inoltre mi devi
 * creare una sezione nel menu dove ci sono tutte le ricevute emesse.»
 *
 * Il tasto della carta chiedeva al browser la sua finestra di stampa, e il
 * PDF lo faceva quella: su un telefono non sempre c'è, e allora il tasto non
 * fa niente. Adesso il PDF lo fa **il quadro** (`src/carta-pdf.js`), senza
 * librerie, e la gestione lo scarica o lo passa a un'altra app.
 *
 * Qui si prova che quello che esce è un PDF vero — con l'indice che punta
 * dove deve, le parole della carta, gli accenti e l'euro — che lo dà solo la
 * gestione, e che nel menu c'è la sezione con tutte le ricevute.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync, inflateSync } from "node:zlib";

import { alzaIlQuadro } from "../src/index.js";
import {
  aCapo,
  gliEuro,
  iCodici,
  ilNomeDelFile,
  ilPngPerIlPdf,
  laCartaInPdf,
  quantoELargo,
} from "../src/carta-pdf.js";
import { DI_SERIE } from "../src/ricevute.js";
import { PERMESSI_IN_ATTESA, PERMESSO_DURA, PermessiDelleCarte } from "../src/biglietti.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const GESTIONE = readFileSync(join(QUI, "..", "gestore", "index.html"), "utf8");
const LOGO = readFileSync(join(QUI, "..", "marchio", "gdahome.png"));
const CHIAVE_DEL_GESTORE = "una-chiave-lunga-abbastanza-per-il-gestore";

const UNA = {
  id: "ric_0123456789abcdef",
  numero: "1",
  del: "2026-10-03",
  lordo: 40000,
  ritenuta: 20,
  trattenuta: 8000,
  netto: 32000,
  bollo: true,
  descrizione:
    "Sviluppo e fornitura di software per la gestione degli impianti, comprensivo di associazione e gestione di 20 utenze",
  da: {
    ...DI_SERIE,
    nome: "Mario Bianchi",
    natoA: "Roma",
    natoIl: "1980-01-01",
    residenza: "Via Esempio, 1 – 00100 Roma (RM)",
    codiceFiscale: "BNCMRA80A01H501U",
    partitaIva: "",
    luogo: "Roma",
    pagamento: "Bonifico bancario – IBAN: IT00X0000000000000000000000\nIntestato a: Mario Bianchi",
  },
  a: {
    nome: "Impianti Rossi S.r.l.",
    indirizzo: "Via Prova, 2 – 00100 Roma (RM)",
    codiceFiscale: "01234567890",
    partitaIva: "01234567890",
  },
};

/* Le righe scritte in una pagina: i flussi del PDF che non sono immagini. */
const leScritte = (pdf) =>
  [...pdf.toString("latin1").matchAll(/<< {2}\/Length \d+ >>\nstream\n([\s\S]*?)\nendstream/g)]
    .map((trovato) => trovato[1])
    .join("\n");

test("le lettere: quelle dell'Europa occidentale, e le altre come si può", () => {
  assert.deepEqual(iCodici("Aà€–’•"), [65, 0xe0, 0x80, 0x96, 0x92, 0x95]);
  /* Uno spazio che non va a capo e' uno spazio; un a capo dentro non c'e'. */
  assert.deepEqual(iCodici("a\u00a0b\tc\u0007"), [97, 32, 98, 32, 99]);
  /* Una lettera che WinAnsi non ha perde l'accento; se nemmeno cosi', «?». */
  assert.deepEqual(iCodici("Kovač"), [75, 111, 118, 97, 99]);
  assert.deepEqual(iCodici("日"), [63]);
  assert.equal(quantoELargo("", 10), 0);
  /* Le misure sono quelle di Helvetica: uno spazio 278, una «A» 667. */
  assert.equal(quantoELargo(" ", 1000), 278);
  assert.equal(quantoELargo("A", 1000), 667);
  assert.equal(quantoELargo("A", 1000, true), 722);
  assert.equal(quantoELargo("€", 1000), 556);
});

test("un testo va a capo dove finisce la riga, e una parola troppo lunga si spezza", () => {
  const righe = aCapo("uno due tre quattro cinque sei sette otto nove dieci", 100, 10);
  assert.ok(righe.length > 1);
  for (const riga of righe) assert.ok(quantoELargo(riga, 10) <= 100, riga);
  assert.equal(righe.join(" "), "uno due tre quattro cinque sei sette otto nove dieci");
  /* Gli a capo scritti restano. */
  assert.deepEqual(aCapo("prima\nseconda", 500, 10), ["prima", "seconda"]);
  const lunga = aCapo("x".repeat(200), 100, 10);
  assert.ok(lunga.length > 1);
  assert.equal(lunga.join(""), "x".repeat(200));
  for (const riga of lunga) assert.ok(quantoELargo(riga, 10) <= 100);
  /* Una riga piu' stretta di una lettera non ferma tutto: una lettera per riga. */
  assert.deepEqual(aCapo("abc", 1, 10), ["a", "b", "c"]);
});

test("i soldi e il nome del file", () => {
  assert.equal(gliEuro(40000), "€ 400,00");
  assert.equal(gliEuro(123456789), "€ 1.234.567,89");
  assert.equal(gliEuro(5), "€ 0,05");
  assert.equal(gliEuro(undefined), "€ 0,00");
  assert.equal(ilNomeDelFile(UNA), "Ricevuta n. 1 del 03-10-2026.pdf");
  /* Un numero scritto a mano non porta barre né virgolette nel nome. */
  assert.equal(
    ilNomeDelFile({ numero: '3/A "bis"', del: "2026-12-30" }),
    "Ricevuta n. 3-A-bis- del 30-12-2026.pdf",
  );
});

test("la carta in PDF: un file vero, con l'indice che punta dove deve", () => {
  const pdf = laCartaInPdf(UNA, { logo: LOGO });
  const testo = pdf.toString("latin1");
  assert.ok(testo.startsWith("%PDF-1.4\n"));
  assert.ok(testo.endsWith("%%EOF\n"));

  /* L'indice: ogni riga dice dove comincia un oggetto, e li' c'e' lui. */
  const dove = Number(/startxref\n(\d+)\n%%EOF/.exec(testo)[1]);
  assert.equal(testo.slice(dove, dove + 5), "xref\n");
  const quanti = Number(/^xref\n0 (\d+)\n/.exec(testo.slice(dove))[1]);
  const righe = testo
    .slice(dove)
    .split("\n")
    .slice(2, 2 + quanti);
  assert.equal(righe[0], "0000000000 65535 f ");
  righe.slice(1).forEach((riga, i) => {
    assert.match(riga, /^\d{10} 00000 n $/);
    const inizio = Number(riga.slice(0, 10));
    assert.equal(testo.slice(inizio, inizio + `${i + 1} 0 obj\n`.length), `${i + 1} 0 obj\n`);
  });
  assert.match(testo, new RegExp(`/Size ${quanti} /Root 1 0 R /Info ${quanti - 1} 0 R`));

  /* Una pagina A4, coi tre caratteri di base e il logo. Il nostro e' tutto
   * pieno, senza trasparenze: il velo non serve, e non c'e'. */
  assert.match(testo, /\/Type \/Pages \/Kids \[\d+ 0 R\] \/Count 1 /);
  assert.match(testo, /\/MediaBox \[0 0 595\.28 841\.89\]/);
  for (const nome of ["Helvetica", "Helvetica-Bold", "Helvetica-Oblique"])
    assert.ok(testo.includes(`/BaseFont /${nome} /Encoding /WinAnsiEncoding`), nome);
  assert.match(testo, /\/Width 256 \/Height 256 .*\/ColorSpace \/DeviceRGB \/Length \d+ >>/);
  assert.ok(!testo.includes("/SMask"));
  assert.match(testo, /\/XObject << \/Logo \d+ 0 R >>/);

  /* Le parole della carta, nell'ordine in cui si leggono. */
  const scritte = leScritte(pdf);
  const inFila = [
    "(GDA Home)",
    "(RICEVUTA PER PRESTAZIONE OCCASIONALE)",
    "(N. 1 del 03/10/2026)",
    "(PRESTATORE)",
    "(Nome e cognome: Mario Bianchi)",
    "(Nato a Roma il 01/01/1980)",
    "(Residente in Via Esempio, 1 \\226 00100 Roma \\(RM\\))",
    "(Codice fiscale: BNCMRA80A01H501U)",
    "(COMMITTENTE)",
    "(Ragione Sociale: Impianti Rossi S.r.l.)",
    "(Codice fiscale e P. IVA: 01234567890)",
    "(DESCRIZIONE DELLA PRESTAZIONE)",
    "(IMPORTI)",
    "(Compenso lordo)",
    "(\\200 400,00)",
    "(Ritenuta d'acconto 20%)",
    "(\\200 80,00)",
    "(NETTO A PAGARE)",
    "(\\200 320,00)",
    "(DICHIARAZIONI DEL PRESTATORE)",
    "(Il/La sottoscritto/a dichiara che:)",
    "(MODALIT\\300 DI PAGAMENTO)",
    "(Bonifico bancario \\226 IBAN: IT00X0000000000000000000000)",
    "(Intestato a: Mario Bianchi)",
    "(Roma, 03/10/2026)",
  ];
  let qui = 0;
  for (const pezzo of inFila) {
    const trovato = scritte.indexOf(pezzo, qui);
    assert.ok(trovato >= qui, `manca, o è fuori posto: ${pezzo}`);
    qui = trovato + pezzo.length;
  }
  /* Il bollo c'e' perche' il lordo passa la soglia, ed e' in corsivo. */
  assert.match(scritte, /\/F3 8\.6 Tf [\d. ]+ rg [\d. ]+ Td \(Imposta di bollo/);
  /* Il titolo del documento: qualunque lettera, in UTF-16. */
  assert.ok(
    testo.includes(
      `/Title <FEFF${[..."Ricevuta n. 1 del 03/10/2026"].map((l) => l.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")).join("")}>`,
    ),
  );
});

test("senza ritenuta, senza bollo, senza logo: le righe non ci sono, e il file sta in piedi", () => {
  const pdf = laCartaInPdf({
    ...UNA,
    lordo: 5000,
    ritenuta: 0,
    trattenuta: 0,
    netto: 5000,
    bollo: false,
  });
  const scritte = leScritte(pdf);
  assert.ok(!scritte.includes("Ritenuta d'acconto"));
  assert.ok(!scritte.includes("Imposta di bollo"));
  assert.ok(scritte.includes("(\\200 50,00)"));
  const testo = pdf.toString("latin1");
  assert.ok(!testo.includes("/XObject"));
  assert.ok(!testo.includes("/Logo"));
  assert.ok(testo.endsWith("%%EOF\n"));
  /* Un logo che non e' un PNG non rompe niente: la carta esce senza. */
  assert.equal(ilPngPerIlPdf(Buffer.from("non sono un'immagine")), null);
  assert.equal(ilPngPerIlPdf(null), null);
  assert.ok(!laCartaInPdf(UNA, { logo: Buffer.from("niente") }).includes("/Logo"));
  /* E nemmeno una ricevuta vuota. */
  assert.ok(laCartaInPdf({}).toString("latin1").startsWith("%PDF-1.4\n"));
});

test("un'insegna lunga si scrive più piccola, e resta nel foglio", () => {
  const corta = leScritte(laCartaInPdf(UNA, { logo: LOGO }));
  assert.match(corta, /\/F2 18\.5 Tf [\d. ]+ rg [\d. ]+ Td \(GDA Home\)/);
  const insegna = "M".repeat(60);
  const lunga = leScritte(laCartaInPdf({ ...UNA, da: { ...UNA.da, insegna } }, { logo: LOGO }));
  const [, corpo, x] = new RegExp(
    `/F2 ([\\d.]+) Tf [\\d. ]+ rg ([\\d.]+) [\\d.]+ Td \\(${insegna}\\)`,
  ).exec(lunga);
  assert.ok(Number(corpo) < 18.5 && Number(corpo) > 6, `il corpo è ${corpo}`);
  assert.ok(Number(x) + quantoELargo(insegna, Number(corpo), true) <= 595.28 - 50);
});

test("una descrizione lunghissima gira pagina, e non esce dal foglio", () => {
  const pdf = laCartaInPdf({ ...UNA, descrizione: "parola ".repeat(1500) }, { logo: LOGO });
  const testo = pdf.toString("latin1");
  const quante = Number(/\/Count (\d+) /.exec(testo)[1]);
  assert.ok(quante >= 2, `le pagine sono ${quante}`);
  /* Nessuna riga di testo sotto il margine basso o fuori da quello destro. */
  for (const [, x, y] of leScritte(pdf).matchAll(/rg ([\d.]+) ([\d.]+) Td/g)) {
    assert.ok(Number(y) >= 40, `una riga a ${y} punti dal fondo`);
    assert.ok(Number(x) >= 50 && Number(x) < 545, `una riga che parte a ${x}`);
  }
});

test("il logo: i colori da una parte e il velo dall'altra, punto per punto", () => {
  const disegno = ilPngPerIlPdf(LOGO);
  assert.equal(disegno.larga, 256);
  assert.equal(disegno.alta, 256);
  assert.equal(inflateSync(disegno.colori).length, 256 * 256 * 3);
  assert.equal(disegno.velo, null);

  /* Un PNG di due punti per due fatto a mano, coi filtri delle righe: il
   * primo «niente», il secondo «sopra». Deve tornare quello che ci si e' messo. */
  const pezzo = (nome, dati) => {
    const testa = Buffer.alloc(8);
    testa.writeUInt32BE(dati.length, 0);
    testa.write(nome, 4, "latin1");
    return Buffer.concat([testa, dati, Buffer.alloc(4)]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0);
  ihdr.writeUInt32BE(2, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const righe = Buffer.from([0, 10, 20, 30, 255, 40, 50, 60, 128, 2, 1, 1, 1, 0, 2, 2, 2, 0]);
  const piccolo = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pezzo("IHDR", ihdr),
    pezzo("IDAT", deflateSync(righe)),
    pezzo("IEND", Buffer.alloc(0)),
  ]);
  const letto = ilPngPerIlPdf(piccolo);
  assert.deepEqual(
    [...inflateSync(letto.colori)],
    [10, 20, 30, 40, 50, 60, 11, 21, 31, 42, 52, 62],
  );
  assert.deepEqual([...inflateSync(letto.velo)], [255, 128, 255, 128]);
  /* Un logo con le trasparenze entra nel PDF col suo velo. */
  const colVelo = laCartaInPdf(UNA, { logo: piccolo }).toString("latin1");
  assert.match(colVelo, /\/Width 2 \/Height 2 .*\/ColorSpace \/DeviceGray \/Length \d+ >>/);
  assert.match(colVelo, /\/ColorSpace \/DeviceRGB \/SMask \d+ 0 R \/Length \d+ >>/);
  /* A sedici bit, o intrecciato: non lo sa leggere, e lo dice con `null`. */
  ihdr[8] = 16;
  assert.equal(
    ilPngPerIlPdf(
      Buffer.concat([
        piccolo.subarray(0, 8),
        pezzo("IHDR", ihdr),
        pezzo("IDAT", deflateSync(righe)),
      ]),
    ),
    null,
  );
});

test("il PDF lo dà solo la gestione, e solo di una ricevuta che c'è", async () => {
  const cartella = mkdtempSync(join(tmpdir(), "quadro-pdf-"));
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
        headers: {
          ...(chiave ? { authorization: `Bearer ${chiave}` } : {}),
          "content-type": "application/json",
        },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
      });
  const gestore = con(CHIAVE_DEL_GESTORE);
  try {
    const uno = await (
      await gestore("/gestore/installatori", "POST", { nome: "Impianti Rossi", soglia: 0 })
    ).json();
    await gestore("/gestore/ricevute/emittente", "PUT", UNA.da);
    await gestore(`/gestore/installatore/${uno.chi}/intestazione`, "PUT", UNA.a);
    const { fatta } = await (
      await gestore(`/gestore/installatore/${uno.chi}/ricevute`, "POST", {
        del: "2026-10-03",
        voci: [{ cosa: "utenze", quanti: 20, prezzo: 2000 }],
      })
    ).json();

    const risposta = await gestore(`/gestore/ricevuta/${fatta.id}.pdf`);
    assert.equal(risposta.status, 200);
    assert.equal(risposta.headers.get("content-type"), "application/pdf");
    assert.equal(risposta.headers.get("cache-control"), "no-store");
    assert.equal(
      risposta.headers.get("content-disposition"),
      'attachment; filename="Ricevuta n. 1 del 03-10-2026.pdf"',
    );
    const pdf = Buffer.from(await risposta.arrayBuffer());
    assert.equal(Number(risposta.headers.get("content-length")), pdf.length);
    assert.ok(pdf.toString("latin1").startsWith("%PDF-1.4\n"));
    const scritte = leScritte(pdf);
    assert.ok(scritte.includes("(Ragione Sociale: Impianti Rossi S.r.l.)"));
    assert.ok(scritte.includes("(\\200 320,00)"));
    assert.ok(pdf.includes("/Logo"));

    /* Chi non e' la gestione non lo vede: né senza chiave, né l'installatore. */
    assert.equal((await con(null)(`/gestore/ricevuta/${fatta.id}.pdf`)).status, 401);
    assert.equal((await con(uno.chiave)(`/gestore/ricevuta/${fatta.id}.pdf`)).status, 401);
    assert.equal((await con(uno.chiave)(`/console/ricevuta/${fatta.id}.pdf`)).status, 404);
    /* Una che non c'e', o un nome scritto male. */
    assert.equal((await gestore("/gestore/ricevuta/ric_ffffffffffffffff.pdf")).status, 404);
    assert.equal((await gestore("/gestore/ricevuta/altro.pdf")).status, 404);
  } finally {
    await quadro.spegni();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("nella carta: scaricare, condividere dove si può, e stampare", () => {
  assert.match(GESTIONE, /data-carta-pdf>Scarica il PDF<\/button>/);
  assert.match(
    GESTIONE,
    /PUO_CONDIVIDERE \? '<button type="button" class="tasto" data-carta-condividi>Condividi<\/button>' : ""/,
  );
  assert.match(GESTIONE, /data-carta-stampa>Stampa<\/button>/);
  /* Il PDF si chiede al quadro, con la chiave, e in relativo. */
  assert.match(
    GESTIONE,
    /fetch\("ricevuta\/" \+ encodeURIComponent\(una\.id\) \+ "\.pdf", \{\s*headers: \{ authorization: `Bearer \$\{chiave\}` \},/,
  );
  /* «Condividi» parte dentro il tocco, col file già arrivato: finché non
   * c'è, il tasto è spento. */
  assert.match(
    GESTIONE,
    /if \(condividi\) condividi\.disabled = true;[\s\S]{0,160}?ilFile = ilPdfDellaRicevuta\(una\);/,
  );
  assert.match(
    GESTIONE,
    /condividi\.onclick = \(\) => \{\s*if \(!pronto\) return;\s*navigator\s*\.share\(\{ files: \[pronto\],/,
  );
  assert.match(GESTIONE, /filo\.download = file\.name;/);
  /* E dalla riga dell'elenco, senza aprire la carta. */
  assert.match(GESTIONE, /data-ricevuta-pdf="\$\{testo\(una\.id\)\}">PDF<\/button>/);
});

/* «Dice scaricato ma non ho nulla nello smartphone, e i due tasti in alto,
 * Stampa e Scarica, non fanno nulla.» Dentro l'app la gestione sta in un
 * riquadro che non sa né salvare un file né stampare: il PDF si passa al
 * browser del telefono, con un permesso per quella ricevuta sola. */

test("il permesso per una carta: di quella ricevuta, per cinque minuti, e non una volta sola", () => {
  let ora = 1_000_000;
  let quanti = 0;
  const permessi = new PermessiDelleCarte({
    adesso: () => ora,
    nuovo: () => `permesso-${++quanti}`,
  });
  const { biglietto, scade } = permessi.stacca("ric_0000000000000001");
  assert.equal(scade, ora + PERMESSO_DURA);
  /* Il browser un PDF lo chiede anche due volte. */
  assert.equal(permessi.vale(biglietto, "ric_0000000000000001"), true);
  assert.equal(permessi.vale(biglietto, "ric_0000000000000001"), true);
  /* Apre quella e basta. */
  assert.equal(permessi.vale(biglietto, "ric_0000000000000002"), false);
  assert.equal(permessi.vale("un-altro", "ric_0000000000000001"), false);
  assert.equal(permessi.vale("", "ric_0000000000000001"), false);
  assert.equal(permessi.vale(null, ""), false);
  /* Dopo cinque minuti non apre più niente, e non resta in giro. */
  ora += PERMESSO_DURA;
  assert.equal(permessi.vale(biglietto, "ric_0000000000000001"), false);
  assert.equal(permessi.quanti, 0);
  /* Non crescono senza fine: oltre il tetto se ne va il più vecchio. */
  const primo = permessi.stacca("ric_0000000000000001").biglietto;
  for (let i = 0; i < PERMESSI_IN_ATTESA; i += 1) permessi.stacca("ric_0000000000000002");
  assert.equal(permessi.quanti, PERMESSI_IN_ATTESA);
  assert.equal(permessi.vale(primo, "ric_0000000000000001"), false);
});

test("col permesso il PDF si apre senza chiave: quella ricevuta, e solo quella", async () => {
  const cartella = mkdtempSync(join(tmpdir(), "quadro-pdf-"));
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
        headers: {
          ...(chiave ? { authorization: `Bearer ${chiave}` } : {}),
          "content-type": "application/json",
        },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
      });
  const gestore = con(CHIAVE_DEL_GESTORE);
  const nessuno = con(null);
  try {
    const uno = await (
      await gestore("/gestore/installatori", "POST", { nome: "Impianti Rossi", soglia: 0 })
    ).json();
    await gestore("/gestore/ricevute/emittente", "PUT", UNA.da);
    await gestore(`/gestore/installatore/${uno.chi}/intestazione`, "PUT", UNA.a);
    const emetti = async (del) =>
      (
        await (
          await gestore(`/gestore/installatore/${uno.chi}/ricevute`, "POST", {
            del,
            voci: [{ cosa: "utenze", quanti: 20, prezzo: 2000 }],
          })
        ).json()
      ).fatta;
    const prima = await emetti("2026-10-03");
    const seconda = await emetti("2026-10-04");

    /* Il permesso lo stacca solo la gestione, e solo per una ricevuta che c'è. */
    assert.equal((await nessuno(`/gestore/ricevuta/${prima.id}/permesso`, "POST")).status, 401);
    assert.equal(
      (await con(uno.chiave)(`/gestore/ricevuta/${prima.id}/permesso`, "POST")).status,
      401,
    );
    assert.equal(
      (await gestore("/gestore/ricevuta/ric_ffffffffffffffff/permesso", "POST")).status,
      404,
    );
    const staccato = await gestore(`/gestore/ricevuta/${prima.id}/permesso`, "POST");
    assert.equal(staccato.status, 200);
    const { biglietto, scade } = await staccato.json();
    assert.match(biglietto, /^[0-9a-f]{32}$/);
    assert.ok(scade > Date.now() && scade <= Date.now() + PERMESSO_DURA);

    /* Il browser del telefono, che la chiave non ce l'ha — e che il PDF lo
     * chiede anche due volte. Glielo si mostra: lo salva e lo stampa lui. */
    for (const _volta of [1, 2]) {
      const risposta = await nessuno(`/gestore/ricevuta/${prima.id}.pdf?biglietto=${biglietto}`);
      assert.equal(risposta.status, 200);
      assert.equal(risposta.headers.get("content-type"), "application/pdf");
      assert.equal(risposta.headers.get("cache-control"), "no-store");
      assert.equal(risposta.headers.get("referrer-policy"), "no-referrer");
      assert.equal(
        risposta.headers.get("content-disposition"),
        'inline; filename="Ricevuta n. 1 del 03-10-2026.pdf"',
      );
      const pdf = Buffer.from(await risposta.arrayBuffer());
      assert.ok(pdf.toString("latin1").startsWith("%PDF-1.4\n"));
      assert.ok(leScritte(pdf).includes("(Ragione Sociale: Impianti Rossi S.r.l.)"));
    }
    /* Dall'app di Home Assistant la carta la prende il gestore dei download
     * del telefono, che la chiede da capo e senza chiave: con `scarica`
     * arriva come un allegato, col nome suo — e anche qui più di una volta. */
    for (const coda of ["&scarica=1", "&scarica"]) {
      const allegato = await nessuno(
        `/gestore/ricevuta/${prima.id}.pdf?biglietto=${biglietto}${coda}`,
      );
      assert.equal(allegato.status, 200, coda);
      assert.equal(allegato.headers.get("content-type"), "application/pdf");
      assert.equal(
        allegato.headers.get("content-disposition"),
        'attachment; filename="Ricevuta n. 1 del 03-10-2026.pdf"',
      );
      assert.ok(
        Buffer.from(await allegato.arrayBuffer())
          .toString("latin1")
          .startsWith("%PDF-1.4\n"),
      );
    }
    /* `scarica` da solo non apre niente: ci vuole il permesso. */
    assert.equal((await nessuno(`/gestore/ricevuta/${prima.id}.pdf?scarica=1`)).status, 401);
    assert.equal(
      (await nessuno(`/gestore/ricevuta/${seconda.id}.pdf?biglietto=${biglietto}&scarica=1`))
        .status,
      410,
    );
    /* Il browser, aperto dall'app, porta con sé un nome senza parola
     * d'ordine: non è una chiave, e non cambia niente. */
    const colNome = await fetch(`${dove}/gestore/ricevuta/${prima.id}.pdf?biglietto=${biglietto}`, {
      headers: { authorization: `Basic ${Buffer.from("ricevuta:").toString("base64")}` },
    });
    assert.equal(colNome.status, 200);

    /* Un'altra ricevuta con quel permesso no; né un permesso inventato, né
     * uno vuoto. E lo dice a parole: lo legge una persona, in una scheda. */
    for (const via of [
      `/gestore/ricevuta/${seconda.id}.pdf?biglietto=${biglietto}`,
      `/gestore/ricevuta/${prima.id}.pdf?biglietto=${"0".repeat(32)}`,
      `/gestore/ricevuta/${prima.id}.pdf?biglietto=`,
    ]) {
      const no = await nessuno(via);
      assert.equal(no.status, 410, via);
      assert.match(no.headers.get("content-type"), /^text\/plain/);
      assert.match(await no.text(), /scaduto/);
    }
    /* Il permesso apre il PDF e nient'altro: il resto vuole la chiave. */
    assert.equal((await nessuno(`/gestore/ricevute?biglietto=${biglietto}`)).status, 401);
    assert.equal(
      (await nessuno(`/gestore/ricevuta/${prima.id}?biglietto=${biglietto}`)).status,
      401,
    );
    assert.equal(
      (await nessuno(`/gestore/ricevuta/${prima.id}.pdf?biglietto=${biglietto}`, "DELETE")).status,
      401,
    );
    /* Senza permesso nell'indirizzo, la soglia è quella di sempre. */
    assert.equal((await nessuno(`/gestore/ricevuta/${prima.id}.pdf`)).status, 401);
    assert.equal((await gestore(`/gestore/ricevuta/${prima.id}.pdf`)).status, 200);
  } finally {
    await quadro.spegni();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("dentro l'app la ricevuta la scarica e la stampa il telefono", () => {
  /* L'app si riconosce da come consegna la chiave — la scrive dentro la
   * pagina — e, su Android, da come il riquadro si presenta. */
  assert.match(GESTIONE, /let DENTRO_LA_APP = \/; wv\\\)\/\.test\(navigator\.userAgent \|\| ""\);/);
  /* …e la nostra, fra le app, è quella che la chiave la scrive lei. */
  assert.match(GESTIONE, /let NELLA_NOSTRA_APP = false;/);
  assert.match(GESTIONE, /if \(daChi === window\) DENTRO_LA_APP = NELLA_NOSTRA_APP = true;/);
  /* Il permesso si chiede con la chiave; nell'indirizzo va lui, non la chiave. */
  const consegna = /async function consegnaLaCarta\(una, fa\) \{([\s\S]*?)\n {6}\}/.exec(
    GESTIONE,
  )[1];
  assert.match(consegna, /chiediPerLeRicevute\(dove \+ "\/permesso", \{ method: "POST" \}\)/);
  assert.match(consegna, /fuori\.searchParams\.set\("biglietto", detto\.biglietto\);/);
  assert.doesNotMatch(consegna, /chiave/);
  /* «Ma quale browser: se clicco scarica deve partire il download
   * direttamente, e se clicco stampa deve aprire la funzione stampa dello
   * smartphone.» All'app si dice cosa fare, dove sta il PDF e come si chiama
   * (`app/lib/casa/fuori.dart`, `laCartaChiesta`). */
  assert.match(
    consegna,
    /const canale = window\.gdahomeCarta;\s*if \(canale && typeof canale\.postMessage === "function"\) \{\s*LA_CARTA_CHIESTA = pulito;\s*canale\.postMessage\(JSON\.stringify\(\{ fa, indirizzo: pulito, nome: ilNomeDelPdf\(una\) \}\)\);/,
  );
  /* «Ma che c'entra l'app: io ora lo sto provando da Home Assistant.» Lì la
   * gestione sta in un riquadro dentro un riquadro, nell'app di Home
   * Assistant: il canale non c'è, un file fatto dalla pagina non lo salva
   * nessuno e un indirizzo col nome davanti (`ricevuta@…`) in un riquadro
   * non si apre — il tocco andava a vuoto. Quell'app però ha un gestore dei
   * download, che prende gli indirizzi che rispondono «allegato»: la carta
   * si chiede così, da un riquadro nascosto, e la pagina non si muove. */
  assert.doesNotMatch(consegna, /username|location\.assign/);
  assert.match(
    consegna,
    /fuori\.searchParams\.set\("scarica", "1"\);\s*scaricaDalRiquadro\(fuori\.href\);\s*offriIlCollegamento\(\s*pulito,/,
  );
  const nascosto = /function scaricaDalRiquadro\(indirizzo\) \{([\s\S]*?)\n {6}\}/.exec(
    GESTIONE,
  )[1];
  assert.match(nascosto, /document\.createElement\("iframe"\)/);
  assert.match(nascosto, /riquadro\.hidden = true;/);
  assert.match(nascosto, /riquadro\.src = indirizzo;/);
  /* La stampa lì non c'è, e la pagina non la può aprire: lo dice, e la carta
   * si scarica lo stesso. */
  assert.match(
    consegna,
    /fa === "stampa"\s*\? "Qui la stampa non si apre da sola: la ricevuta si scarica/,
  );
  /* Una nostra app di prima non ha né il canale né un gestore dei download:
   * lo si dice, invece di mandarla a un browser che non si apre. */
  assert.match(
    consegna,
    /if \(NELLA_NOSTRA_APP\) \{\s*offriIlCollegamento\(\s*pulito,\s*"Per scaricare e stampare da qui serve l'app GdAHome 2\.0\.9 o più nuova: aggiornala\.",/,
  );
  /* La barra non promette più un browser che non si apre. */
  assert.doesNotMatch(GESTIONE, /Il PDF si apre nel browser del telefono/);
  /* Una pagina rimasta indietro non consegna con le sue regole vecchie. */
  assert.match(consegna, /if \(SONO_VECCHIA\) throw new Error\(/);
  /* L'app risponde, e la pagina lo dice: partito, aperta, o no — e a un no
   * resta il collegamento. Un tocco che va a vuoto in silenzio è il difetto. */
  const esito = /addEventListener\("gdahome:carta", \(evento\) => \{([\s\S]*?)\n {6}\}\);/.exec(
    GESTIONE,
  )[1];
  assert.match(esito, /esito === "avviato"\)\s*avvisa\("Scaricamento avviato: /);
  assert.match(
    esito,
    /if \(LA_CARTA_CHIESTA\)\s*offriIlCollegamento\(\s*LA_CARTA_CHIESTA,\s*detto \+ ": puoi aprirlo dal browser del telefono\.",/,
  );
  /* I tre tasti: «Scarica il PDF» e «Stampa» nella carta, «PDF» nell'elenco. */
  assert.match(
    GESTIONE,
    /if \(DENTRO_LA_APP\) await consegnaLaCarta\(una, "scarica"\);\s*else scaricaIlFile\(await \(ilFile \|\| ilPdfDellaRicevuta\(una\)\)\);/,
  );
  assert.match(GESTIONE, /await dammiIlPdf\(una, ilFile\);/);
  assert.match(GESTIONE, /await dammiIlPdf\(una\);/);
  assert.match(
    GESTIONE,
    /\[data-carta-stampa\]"\)\.onclick = \(evento\) => \{[\s\S]{0,200}?if \(DENTRO_LA_APP\) \{[\s\S]{0,160}?consegnaLaCarta\(una, "stampa"\)/,
  );
});

test("nel menu c'è «Ricevute», con tutte quelle emesse", () => {
  const schermate = /const LE_SCHERMATE = \[([^\]]+)\]/.exec(GESTIONE)[1];
  assert.match(schermate, /"installatori",\s*"ricevute",\s*"licenze"/);
  assert.match(GESTIONE, /\["ricevute", "Ricevute", 0\],/);
  assert.match(GESTIONE, /schermata === "ricevute"\s*\? leRicevuteTutte\(\)/);
  /* Sul telefono sta dietro «Altro», con le altre che si usano meno. */
  assert.match(
    GESTIONE,
    /const LE_SECONDARIE = \["ricevute", "licenze", "versioni", "collegamenti"\];/,
  );
  /* Ogni riga dice a chi era intestata; si corregge solo se lui c'e' ancora. */
  assert.match(
    GESTIONE,
    /viste\s*\.map\(\(una\) =>\s*unaRicevutaInElenco\(una, \{ colNome: true, siCorregge: cE\(una\) \}\),?\s*\)/,
  );
  for (const filtro of ["tutte", "da-incassare", "pagate"])
    assert.ok(GESTIONE.includes(`pastiglia("${filtro}",`), filtro);
  /* «Modifica» da li' porta alla scheda dell'installatore, dove c'e' il modulo. */
  assert.match(
    GESTIONE,
    /if \(!\(foglioAperto\?\.tipo === "installatore" && foglioAperto\.chi === una\.di\)\)\s*apriLInstallatore\(una\.di\);/,
  );
  /* Su un computer i riquadri larghi stanno uno sotto l'altro, non uno
   * sopra l'altro: ognuno la sua riga. */
  assert.match(GESTIONE, /#dove > \.riquadro\.larga ~ \.riquadro\.larga \{\s*grid-row: 11;\s*\}/);
});

test("la gestione dice quale pagina serve adesso, e la pagina aperta si ricarica quando cambia", async () => {
  /* «Continua a non scaricare.» Dentro l'app la pagina resta aperta per
   * giorni, e dopo un aggiornamento del quadro chi la usa ha ancora in mano
   * quella di prima. */
  const cartella = mkdtempSync(join(tmpdir(), "quadro-pagina-"));
  const quadro = await alzaIlQuadro({
    porta: 0,
    cartella,
    livello: "errore",
    chiaveDelGestore: CHIAVE_DEL_GESTORE,
  });
  const dove = `http://127.0.0.1:${quadro.porta}`;
  const chiedo = (via, chiave, method = "GET") =>
    fetch(`${dove}${via}`, {
      method,
      headers: chiave ? { authorization: `Bearer ${chiave}` } : {},
    });
  const gestore = (via) => chiedo(via, CHIAVE_DEL_GESTORE);
  const nessuno = (via, method) => chiedo(via, null, method);
  try {
    const pagina = await nessuno("/gestore/");
    const impronta = pagina.headers.get("x-gdahome-pagina");
    assert.match(impronta, /^[0-9a-f]{16}$/);
    /* Solo la testa: «sei ancora tu?» senza riscaricare la pagina. */
    const testa = await nessuno("/gestore/", "HEAD");
    assert.equal(testa.status, 200);
    assert.equal(testa.headers.get("x-gdahome-pagina"), impronta);
    assert.equal(await testa.text(), "");
    /* Ogni risposta della gestione la porta: anche un no. */
    assert.equal((await gestore("/gestore/ricevute")).headers.get("x-gdahome-pagina"), impronta);
    assert.equal((await nessuno("/gestore/ricevute")).headers.get("x-gdahome-pagina"), impronta);
    /* Il cruscotto no: non è la sua pagina. */
    assert.equal((await nessuno("/console/")).headers.get("x-gdahome-pagina"), null);
  } finally {
    await quadro.spegni();
    rmSync(cartella, { recursive: true, force: true });
  }
  /* La pagina: la prima impronta è la sua, un'altra vuol dire ricaricarsi —
   * ma non mentre si scrive. */
  assert.match(GESTIONE, /if \(!LA_MIA_IMPRONTA\) LA_MIA_IMPRONTA = quella;/);
  assert.match(
    GESTIONE,
    /else if \(quella !== LA_MIA_IMPRONTA && !SONO_VECCHIA\) \{\s*SONO_VECCHIA = true;\s*ricaricamiSePuoi\(\);/,
  );
  assert.match(
    GESTIONE,
    /if \(stannoScrivendo\(\)\) return;\s*avvisa\("La gestione è stata aggiornata: la ricarico"\);/,
  );
  assert.match(
    GESTIONE,
    /guardaLImpronta\(await fetch\("\.\/", \{ method: "HEAD", cache: "no-store" \}\)\);/,
  );
});
