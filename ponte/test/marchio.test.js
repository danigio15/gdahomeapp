/* La faccia di gdahome sulla plancia.
 *
 * Quello che questa prova tiene fermo e' la promessa che rende il lavoro
 * gratis per sempre: **la cartella non si tocca**. La plancia resta la copia
 * verbatim della dashboard, col suo sigillo intatto, e il nome e il marchio si
 * mettono al momento di servire. Se un giorno qualcuno «semplificasse»
 * cambiando i file, questa prova lo direbbe: il sigillo non torna piu'.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { NOME, NOME_DI_PRIMA, laPagina, vestiDiGdahome } from "../src/marchio.js";
import { Plancia } from "../src/plancia.js";

const plancia = new Plancia();
const dove = (relativo) => `/dashboardmodern_static/${plancia.impronta}/${relativo}`;

test("la pagina servita non dice piu' il nome di prima", (t) => {
  if (!plancia.cE) return t.skip("senza plancia non c'e' niente da vestire");
  const servita = plancia.leggi(dove("legacy/dashboard.html"));
  assert.equal(servita.stato, 200);
  const testo = servita.corpo.toString("utf8");

  /* Il titolo nella linguetta del browser, e la parola in maiuscolo sotto il
   * logo del velo d'avvio: e' la prima cosa che si vede aprendo. */
  assert.match(testo, /<title>GdAHome<\/title>/);
  assert.match(testo, /<b>GdAHome<\/b>/);
  /* E l'immagine del velo e' la nostra. Si guarda il formato e non i byte:
   * quelli cambiano il giorno che si ridisegna il marchio, il fatto che sia
   * WebP e non piu' il PNG della dashboard no. */
  assert.match(testo, /id="cd-boot-overlay"><img src="data:image\/webp;base64,/);

  /* In tutta la pagina, zero volte. */
  assert.equal(testo.includes(NOME_DI_PRIMA), false);
});

test("il logo servito e' quello di GdAHome, non quello della dashboard", (t) => {
  if (!plancia.cE) return t.skip("senza plancia non c'e' niente da vestire");
  const servito = plancia.leggi(dove("legacy/logo.png"));
  assert.equal(servito.stato, 200);
  assert.equal(servito.tipo, "image/png");

  const nostro = readFileSync(fileURLToPath(new URL("../marchio/gdahome.png", import.meta.url)));
  assert.deepEqual(servito.corpo, nostro);

  /* E anche quello sul disco, dentro la plancia, non e' piu' la casetta col
   * fulmine di DashboardModern: la plancia vive qui, e il suo logo e' il
   * nostro anche dove non passa dal ponte (il sito, le fotografie del
   * manuale). Si riconosce quella di prima dall'impronta. */
  const suo = readFileSync(fileURLToPath(new URL("../plancia/legacy/logo.png", import.meta.url)));
  assert.notEqual(
    createHash("md5").update(suo).digest("hex"),
    "e2bd9e7f1a969aa25f2ecc1fed32ce62",
    "in plancia/legacy/logo.png c'e' ancora il logo di DashboardModern",
  );
});

test("l'alt del logo, dentro il runtime, dice GdAHome", (t) => {
  if (!plancia.cE) return t.skip("senza plancia non c'e' niente da vestire");
  const servito = plancia.leggi(dove("legacy/dashboard-runtime-it.js"));
  assert.equal(servito.stato, 200);
  const testo = servito.corpo.toString("utf8");
  assert.match(testo, /alt="GdAHome"/);
  assert.equal(testo.includes('alt="Dashboard Modern"'), false);

  /* Ma i **nomi delle cose** restano: `window.DashboardModernModules` e i
   * suoi fratelli sono i ganci con cui i file della plancia si parlano fra
   * loro, e cambiarli vorrebbe dire rompere la plancia per un nome che
   * nessuno legge. */
  assert.match(testo, /DashboardModernModules/);
});

test("e la scritta accanto al logo dice gda home", (t) => {
  if (!plancia.cE) return t.skip("senza plancia non c'e' niente da vestire");
  /* Questa mancava, e si vedeva sulla testata: il segno era il nostro e le
   * parole di fianco dicevano ancora «Dashboard MODERN», cioe' il marchio di
   * un altro appoggiato al nostro. */
  const servito = plancia.leggi(dove("legacy/dashboard-runtime-it.js"));
  const testo = servito.corpo.toString("utf8");

  /* La parola la sceglie la pagina al momento di disegnare — e' il nome che
   * chi installa ha dato a quella plancia, se gliel'ha dato — e di riserva
   * c'e' «gda home». Il runtime e' un file solo per tutte le plance. */
  assert.match(testo, /\(window\.__GDAHOME_TESTATA__\|\|\["GdA","Home"\]\)\[0\]\}<\/span>/);
  assert.match(testo, /\(window\.__GDAHOME_TESTATA__\|\|\["GdA","Home"\]\)\[1\]\}<\/span>/);
  assert.equal(testo.includes(">MODERN</span>"), false, "la parola di prima non c'e' piu'");

  /* E anche in inglese: e' lo stesso marchio, e una testata vestita a meta'
   * si vedrebbe solo a chi cambia lingua. */
  const inglese = plancia.leggi(dove("legacy/dashboard-runtime-en.js"));
  const suo = inglese.corpo.toString("utf8");
  assert.match(suo, /\["GdA","Home"\]\)\[0\]/);
  assert.equal(suo.includes(">MODERN</span>"), false);
});

test("la cartella della plancia non si e' toccata: il sigillo torna", () => {
  /* La prova che conta. Se un giorno il nome si cambiasse dentro i file
   * invece che al momento di servire, e nessuno risigillasse, il ponte di
   * tutte le case direbbe «modificata» su una plancia a posto. */
  assert.equal(plancia.provenienza.quanti ?? 0, 0);
  assert.notEqual(plancia.provenienza.stato, "modificata");
});

test("vestire non solleva mai, e quello che non riguarda passa com'e'", () => {
  /* Un file qualunque non si tocca. */
  const suoi = Buffer.from("ciao");
  const uguale = vestiDiGdahome("legacy/config.js", suoi, "text/javascript");
  assert.deepEqual(uguale.corpo, suoi);

  /* E una pagina che non ha niente da cambiare torna com'era, senza errori. */
  assert.equal(laPagina("<html><body>niente</body></html>"), "<html><body>niente</body></html>");

  /* Nemmeno con dentro qualcosa di storto. */
  const storto = vestiDiGdahome(
    "legacy/dashboard.html",
    Buffer.from([0xff, 0xfe, 0x00]),
    "text/html",
  );
  assert.ok(Buffer.isBuffer(storto.corpo));
  assert.equal(NOME, "gdahome");
});

test("il manifesto dice GdAHome tre volte: il nome, lo slug e la voce nella barra", () => {
  const manifesto = readFileSync(fileURLToPath(new URL("../config.yaml", import.meta.url)), "utf8");

  /* Tre righe, e tre mestieri diversi: il `name` e' quello che si legge nel
   * negozio degli add-on, il `panel_title` e' come si chiama la console nella
   * barra laterale, e lo `slug` e' l'identita' dell'add-on per il Supervisor.
   *
   * Lo slug sta in una prova perche' cambiarlo costa caro: Home Assistant lo
   * vedrebbe come un add-on **nuovo**, e chi ce l'ha si ritroverebbe senza
   * opzioni, senza telefoni abbinati e senza plance. Cambiarlo si puo' — si e'
   * fatto, da `ponte` a `gdahome`, quando ce l'aveva una macchina di prova
   * sola — ma deve essere una cosa voluta, non un riordino.
   *
   * Il `name` si legge, e si scrive come si legge: «GdAHome». Lo slug e' un
   * nome di cosa, e resta tutto minuscolo com'e' sempre stato. */
  const SCRITTO = "GdAHome";
  assert.equal(SCRITTO.toLowerCase(), NOME);
  assert.match(manifesto, new RegExp(`^name: ${SCRITTO}$`, "m"));
  assert.match(manifesto, new RegExp(`^slug: ${NOME}$`, "m"));

  /* La voce nella barra dice **cosa apre**, e porta il nome dentro.
   *
   * Si chiamava «gdahome» e basta, con un ponte per segno, e detta cosi'
   * prometteva l'app: chi ci entrava cercando la casa trovava le impostazioni
   * — abbina un telefono, scegli le dashboard, apri l'indirizzo da fuori.
   * Adesso si chiama «Configura gdahome» col segno dell'ingranaggio, che in
   * Home Assistant e' quello che vuol dire «qui si configura».
   *
   * Il nome ci deve stare dentro lo stesso: in una barra piena di voci di
   * chiunque, una che dice solo «Configura» non dice di chi e'. */
  const voce = /^panel_title: (.*)$/m.exec(manifesto);
  assert.ok(voce, "nel manifesto non c'e' nessun «panel_title:»");
  assert.ok(voce[1].includes(SCRITTO), `la voce nella barra non dice «${SCRITTO}»: «${voce[1]}»`);
  assert.match(manifesto, /^panel_icon: mdi:cog$/m);

  /* E il nome di prima non sta in nessuna delle righe che Home Assistant
   * mostra. Nei commenti si', ed e' giusto: quella e' la provenienza della
   * plancia — «1.4.24 e' la versione di DashboardModern che sta in plancia/» —
   * e chi legge il manifesto ha il diritto di sapere cosa c'e' dentro. Quello
   * che non deve piu' comparire e' il nome di un altro prodotto **a schermo**. */
  for (const riga of ["name", "panel_title", "description"]) {
    const scritto = new RegExp(`^${riga}: (.*)$`, "m").exec(manifesto);
    assert.ok(scritto, `nel manifesto non c'e' nessun «${riga}:»`);
    assert.equal(
      scritto[1].includes(NOME_DI_PRIMA),
      false,
      `«${riga}:» nel manifesto dice ancora ${NOME_DI_PRIMA}`,
    );
  }
});

/* App e add-on hanno ognuno il suo numero (dalla 1.19.19): «se si aggiorna
 * solo l'app non rilasciare alcun aggiornamento per l'add-on, e al
 * contrario». Prima portavano sempre lo stesso, e un rilascio dell'uno faceva
 * comparire un aggiornamento vuoto dell'altro. Restano le regole dentro
 * ognuno: i suoi posti dicono lo stesso numero (`strumenti/versione.mjs`). */
test("l'add-on dice lo stesso numero nei suoi due posti", () => {
  /* Il numero che si rilascia sta in `VERSIONE`; il manifesto dice quello che
   * il negozio offre, e lo porta avanti la CI a immagini pubblicate: o e' lo
   * stesso, o e' indietro — mai avanti, che vorrebbe dire un aggiornamento
   * offerto senza immagine. */
  const scritta = readFileSync(
    fileURLToPath(new URL("../VERSIONE", import.meta.url)),
    "utf8",
  ).trim();
  const dellAddon = /^(\d+(?:\.\d+){2,3})$/.exec(scritta);
  assert.ok(dellAddon, "VERSIONE non dice che versione e'");
  const manifesto = readFileSync(fileURLToPath(new URL("../config.yaml", import.meta.url)), "utf8");
  const delNegozio = /^version: "([^"]+)"$/m.exec(manifesto)?.[1] || "";
  const numeri = (v) => v.split(".").map(Number).concat([0, 0, 0, 0]).slice(0, 4);
  const confronta = (a, b) => {
    for (let k = 0; k < 4; k += 1)
      if (numeri(a)[k] !== numeri(b)[k]) return numeri(a)[k] - numeri(b)[k];
    return 0;
  };
  assert.ok(delNegozio, "il manifesto non dice che versione offre il negozio");
  assert.ok(
    confronta(delNegozio, dellAddon[1]) <= 0,
    `il negozio offre ${delNegozio}, piu' avanti di quella che si rilascia (${dellAddon[1]})`,
  );
  const suoi = dellAddon[1].split(".");
  assert.ok(
    (suoi.length === 3 || suoi.length === 4) && suoi.every((n) => /^\d+$/.test(n)),
    `la versione dell'add-on ha ${suoi.length} numeri: tre, o quattro con la correzione`,
  );
  const correzione = suoi.length === 4 ? Number(suoi[3]) : 0;
  assert.ok(correzione >= 0 && correzione <= 99, "di correzioni ce ne stanno cento, da 0 a 99");

  /* Il secondo posto: quello che **la plancia dichiara mentre gira**.
   *
   * `ORIGINE.json` porta il numero che il ponte mette nel rapporto, e da li'
   * finisce nella console dell'add-on, nel cruscotto di chi installa e
   * nell'app, alla riga «la plancia». Non lo scriveva nessuno — lo script che
   * sigilla se lo riporta avanti dal giro prima — e cosi' era rimasto fermo:
   * tre numeri dicevano 1.5.9 e questo diceva **1.4.32**, quattordici versioni
   * indietro, sulla stessa riga della stessa schermata.
   *
   * Qui ci va il numero a tre cifre: il quarto e' una correzione dell'add-on,
   * e la plancia dentro e' la stessa. */
  const origine = JSON.parse(
    readFileSync(fileURLToPath(new URL("../plancia/ORIGINE.json", import.meta.url)), "utf8"),
  );
  assert.equal(
    origine.versione,
    suoi.slice(0, 3).join("."),
    "la plancia dichiara una versione diversa da quella dell'add-on",
  );
});

test("l'app dice lo stesso numero nei suoi due posti", () => {
  const pubspec = readFileSync(
    fileURLToPath(new URL("../../app/pubspec.yaml", import.meta.url)),
    "utf8",
  );
  const dellApp = /^version: ([0-9]+)\.([0-9]+)\.([0-9]+)\+([0-9]+)$/m.exec(pubspec);
  assert.ok(dellApp, "il pubspec non dice che versione e'");
  const [, grande, medio, piccolo, costruzione] = dellApp;

  /* Il numero di costruzione — quello che vogliono i negozi, che deve solo
   * crescere — si deriva dal nome: 1.4.24 diventa 1042400. Le ultime due cifre
   * restano libere per la correzione che un rilascio di tutti e due porta
   * dall'add-on (1.4.24.1 → 1042401). Cento e non dieci: dieci sono finite
   * alla 1.4.32.9, e la 1.4.32.10 con una cifra sola dava lo stesso numero
   * della 1.4.33 — che il negozio rifiuta il giorno che si fa la versione
   * nuova, non il giorno dello sbaglio. */
  const base = (Number(grande) * 10000 + Number(medio) * 100 + Number(piccolo)) * 100;
  assert.ok(
    Number(costruzione) >= base && Number(costruzione) - base <= 99,
    `la costruzione ${costruzione} non viene da ${grande}.${medio}.${piccolo}`,
  );

  /* Il secondo posto: il numero che l'app **fa vedere**.
   *
   * Il `pubspec` lo legge chi costruisce, non l'app che gira, e per rileggerlo
   * da dentro servirebbe un pacchetto in piu': quindi lo stesso programma che
   * scrive il pubspec scrive anche un file Dart, e l'app legge quello. */
  const dart = readFileSync(
    fileURLToPath(new URL("../../app/lib/versione.dart", import.meta.url)),
    "utf8",
  );
  const nome = /^const String versioneDiQuestApp = "([^"]+)";$/m.exec(dart);
  const costruito = /^const int costruzioneDiQuestApp = (\d+);$/m.exec(dart);
  const scritto = /^const String numeroDiQuestApp = "([^"]+)";$/m.exec(dart);
  assert.ok(nome && costruito && scritto, "l'app non dice che numero e'");
  assert.equal(nome[1], `${grande}.${medio}.${piccolo}`);
  assert.equal(costruito[1], costruzione);
  assert.equal(scritto[1], `${nome[1]} (${costruzione})`);
});

test("due versioni diverse non fanno lo stesso numero di costruzione", () => {
  /* E due versioni diverse non fanno lo stesso numero di costruzione: e' la
   * regola che si era rotta, e questa la tiene. */
  const numeroDi = (v) => {
    const [a, b, c, d = 0] = v.split(".").map(Number);
    return (a * 10000 + b * 100 + c) * 100 + d;
  };
  assert.notEqual(numeroDi("1.4.32.10"), numeroDi("1.4.33"));
  assert.ok(numeroDi("1.4.32.10") > numeroDi("1.4.32.9"));
  assert.ok(numeroDi("1.4.33") > numeroDi("1.4.32.99"));
});
