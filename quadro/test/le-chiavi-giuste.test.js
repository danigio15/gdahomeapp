/* Ogni pagina chiede la chiave che il server le controlla davvero.
 *
 * Il quadro ha due porte e due chiavi diverse, e non si aprono a vicenda:
 *
 *  - `/console/` e' di chi installa, e il server ci mette davanti
 *    `installatori.riconosci(...)`: vuole **la chiave di quell'installatore**,
 *    quella che gli ha dato chi tiene il quadro;
 *  - `/gestore/` e' di chi il quadro lo tiene, e li' il confronto e' con
 *    `QUADRO_CHIAVE`, la chiave della macchina.
 *
 * La console pero' scriveva: «E' quella che sta sulla macchina come
 * QUADRO_CHIAVE». Un installatore che leggeva quella riga andava a cercare
 * una variabile d'ambiente su un computer che non ha mai visto, e la chiave
 * che aveva in tasca — l'unica che quella porta apre — non la provava nemmeno.
 * Il server non e' mai stato d'accordo con quel testo: `QUADRO_CHIAVE` su
 * `/console/` non ha mai aperto niente.
 *
 * Un errore cosi' non lo trova nessuna prova che guardi solo il codice, perche'
 * il codice funzionava. Lo trova solo chi legge la pagina con gli occhi di chi
 * la deve usare — o questa prova.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { MINUTI_DELL_INVITO } from "../src/chiavi.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const pagina = (quale) => readFileSync(join(QUI, "..", quale, "index.html"), "utf8");
const server = readFileSync(join(QUI, "..", "src", "server.js"), "utf8");

test("la console non manda l'installatore a cercare la chiave della macchina", () => {
  assert.equal(
    pagina("console").includes("QUADRO_CHIAVE"),
    false,
    "su /console/ la chiave della macchina non apre niente: nominarla manda a cercare dalla parte sbagliata",
  );
});

test("la gestione invece quella chiave la nomina, ed e' la sua", () => {
  /* Il rovescio della prova qui sopra: se la si scrivesse «nessuna pagina
   * nomina QUADRO_CHIAVE» passerebbe anche cancellando la riga che serve. */
  assert.match(
    server,
    /gestoreAperto[\s\S]{0,200}chiaveDelGestore/,
    "e' /gestore/ la porta che si apre con la chiave della macchina",
  );
});

test("e il server, per la console, continua a chiedere quella dell'installatore", () => {
  /* Le due meta': se un giorno la console cambiasse controllo, il testo qui
   * sopra tornerebbe a mentire senza che nessuno se ne accorga. */
  assert.match(
    server,
    /via\.startsWith\("\/console\/"\)[\s\S]{0,200}installatori\.riconosci/,
    "la console deve continuare a riconoscere l'installatore, non altro",
  );
});

test("l'invito vive abbastanza da poter essere incollato, e la pagina dice la stessa cosa", () => {
  /* Quindici minuti erano copiati dal codice che abbina un telefono, dove chi
   * abbina ha in mano il telefono. Qui il codice va copiato, portato dentro
   * Home Assistant, incollato in una casella e salvato, e poi il ponte deve
   * ripartire — e nel caso vero non lo incolla nemmeno chi lo genera. Scadeva
   * in mano, e il 403 che ne usciva dice «questa chiave non apre niente», non
   * «scaduto»: si va a cercare un guasto che non c'e'.
   *
   * Le due meta' tenute insieme sono il numero e la parola: se il numero
   * cambia e la pagina continua a dire «un giorno», la pagina mente a chi sta
   * decidendo se fare il codice adesso o dopo. */
  assert.ok(
    MINUTI_DELL_INVITO >= 60,
    "sotto l'ora un invito scade mentre lo si incolla, ed e' successo davvero",
  );
  assert.equal(MINUTI_DELL_INVITO, 24 * 60, "un giorno");
  const console_ = pagina("console");
  assert.match(console_, /vale un giorno/, "la pagina deve dire la durata vera");
  assert.equal(
    console_.includes("vale un quarto d'ora"),
    false,
    "e non quella di prima, che adesso sarebbe una bugia",
  );
});

test("fra una casa che si presenta e la pagina che lo mostra passa poco", () => {
  /* Tre numeri che devono stare d'accordo, e che finora stavano scritti in tre
   * file senza che niente li tenesse insieme:
   *
   *  - quanto aspetta il ponte prima del primo rapporto (`PRIMA_ASPETTA`);
   *  - ogni quanto ne manda uno (`OGNI_DI_SERIE`);
   *  - ogni quanto questa pagina si ricarica.
   *
   * Gli scenari pero' sono **due**, e la prima stesura di questa prova li ha
   * mescolati sommandoli tutti e tre. Sono:
   *
   *  - **l'abbinamento**, che e' il momento in cui qualcuno guarda lo schermo:
   *    il ponte riparte col codice appena salvato e manda il primo rapporto
   *    dopo `PRIMA_ASPETTA`, non dopo un giro intero. Quindi `primo +
   *    ricarica`, e basta;
   *  - **una casa che cambia stato** mentre e' gia' abbinata: li' si aspetta il
   *    giro, quindi `ogni + ricarica`, e nessuno sta a guardare.
   *
   * La prova non fissa i numeri uno per uno — quelli si cambiano — ma i due
   * conti. */
  const ponte = readFileSync(join(QUI, "..", "..", "ponte", "src", "rapporto.js"), "utf8");
  const primo = Number(/const PRIMA_ASPETTA = ([\d_]+);/.exec(ponte)?.[1].replace(/_/g, ""));
  const ogni = Number(/export const OGNI_DI_SERIE = (\d+);/.exec(ponte)?.[1]);
  /* Il `}, N * 1000);` che chiude il `setInterval` che ricarica. La prima
   * stesura ci attaccava `\s*</script>` per essere sicura di prendere quello
   * giusto, e si e' rotta appena sotto ci e' finita un'altra riga: un aggancio
   * che dipende da cosa gli sta **dopo** e' un aggancio che si scolla al primo
   * che scrive li' sotto. `}, ` davanti basta a distinguerlo dall'altro
   * intervallo della pagina, che e' `setInterval(gira, 1000)` su una riga. */
  const ricarica = Number(/\}, (\d+) \* 1000\);/.exec(pagina("console"))?.[1]);

  assert.ok(Number.isFinite(primo) && Number.isFinite(ogni) && Number.isFinite(ricarica));

  const abbinare = primo / 1000 + ricarica;
  assert.ok(
    abbinare <= 30,
    `chi manda un codice aspetta ${abbinare}s prima di vedere la casa: troppi per stare davanti allo schermo`,
  );

  /* Il tetto era due minuti, con un rapporto al minuto. Adesso il rapporto di
   * serie parte ogni quarto d'ora: «il rapporto al quadro ogni 15-30 minuti»,
   * perche' un rapporto al minuto pesa sul MiniPC di ogni casa per una pagina
   * che nessuno guarda di continuo. L'abbinamento resta veloce (sopra); per
   * una casa gia' abbinata il tetto e' mezz'ora. */
  const cambiare = ogni * 60 + ricarica;
  assert.ok(
    cambiare <= 30 * 60 + ricarica,
    `una casa che cambia stato ci mette ${cambiare}s a vedersi: nessuno sta a guardare, ma mezz'ora e' il tetto`,
  );
});

test("il codice si scrive una volta sola: chi lo manda e chi lo ascolta si chiamano uguale", () => {
  /* Tre pezzi in tre file, e un nome che li tiene:
   *
   *  - `ponte/src/voci-nella-barra.js` mette il codice nella configurazione
   *    della plancia;
   *  - `ponte/carta/plancia.js` lo manda alla pagina con un `postMessage`;
   *  - queste due pagine lo ascoltano.
   *
   * Se uno dei tre cambia il nome del messaggio, gli altri due non se ne
   * accorgono: non c'e' nessun errore da nessuna parte, la pagina semplicemente
   * torna a chiedere il codice a mano — cioe' esattamente il difetto che questo
   * giro doveva togliere, tornato senza far rumore. */
  const carta = readFileSync(join(QUI, "..", "..", "ponte", "carta", "plancia.js"), "utf8");
  assert.match(
    carta,
    /postMessage\(\{ gdahome: "chiave", chiave \}, origine\)/,
    "la tessera deve mandarlo, e a un'origine sola",
  );
  for (const quale of ["console", "gestore"]) {
    assert.match(
      pagina(quale),
      /detto\.gdahome !== "chiave"/,
      `la pagina «${quale}» deve ascoltare quel messaggio`,
    );
  }
});

test("una chiave che apre non si fa sovrascrivere da una consegnata", () => {
  /* Chi ha battuto la sua chiave in questo browser ha deciso lui. Una consegna
   * che gliela cambia sotto e' un modo silenzioso di non far entrare piu'
   * nessuno — e succederebbe a chi apre la pagina da solo mentre l'add-on di
   * casa manda la sua. */
  for (const quale of ["console", "gestore"]) {
    assert.match(
      pagina(quale),
      /consegnata = arrivata;\s*\n\s*if \(chiave\) return;/,
      `la pagina «${quale}» non deve scavalcare una chiave che c'e' gia'`,
    );
  }
});

test("ma una chiave morta lascia il posto a quella consegnata, senza chiedere niente", () => {
  /* Il guasto, visto su un impianto vero: tolto un installatore e messo un
   * altro, il cruscotto diceva «la chiave non va bene» e la chiedeva a mano —
   * con quella giusta gia' scritta nella scheda dell'add-on, a due centimetri.
   *
   * Nel browser era rimasta la chiave di prima. Non essendo vuota, la consegna
   * veniva scartata; quella morta veniva provata, rifiutata, e la pagina
   * chiedeva aiuto a chi non poteva darne — la chiave nuova ce l'aveva la
   * scheda, non la persona.
   *
   * La consegna quindi si ricorda sempre, e si prova **una volta** quando
   * quella tenuta viene rifiutata. Se non apre nemmeno quella, le chiavi
   * finite sono due e allora la domanda ci sta. */
  for (const quale of ["console", "gestore"]) {
    const testo = pagina(quale);
    assert.match(
      testo,
      /consegnata && consegnata !== chiave/,
      `la pagina «${quale}» non prova piu' la chiave consegnata quando la sua e' morta`,
    );
    /* E la si prova **prima** di chiedere a mano, se no la domanda arriva
     * comunque e la correzione non serve a niente. */
    const dovePro = testo.indexOf("consegnata && consegnata !== chiave");
    const doveChiedo = testo.indexOf("chiedimiLaChiave(", dovePro);
    assert.ok(
      dovePro > 0 && doveChiedo > dovePro,
      `in «${quale}» la domanda a mano viene prima del secondo tentativo`,
    );
  }
});

test("una chiave di cruscotto nella casella dell'abbinamento si riconosce, e lo dice", async () => {
  /* E' successo alla prima persona che ci ha provato, e il difetto non era il
   * suo: nella scheda dell'add-on ci sono due caselle che vogliono una stringa
   * a caso, e da fuori si somigliano.
   *
   * Quello che ne usciva era `403 questa chiave non apre niente`, a ogni giro,
   * per sempre — perche' quella stringa un invito non lo sara' mai. Un guasto
   * che non dice niente e non smette manda a cercare il rotto nel quadro, non
   * nella casella.
   *
   * I due numeri stanno in due file diversi: `CHIAVE_LUNGA` di
   * `quadro/src/installatori.js` e `CHIAVE_DI_UN_CRUSCOTTO` di
   * `ponte/src/rapporto.js`. Se si scollano, il ponte smette di riconoscere
   * proprio la cosa per cui quel controllo esiste, e smette in silenzio. */
  const { CHIAVE_LUNGA } = await import("../src/installatori.js");
  const { CHIAVE_DI_UN_CRUSCOTTO, leggiIlCodice, CodiceIllegibile } =
    await import("../../ponte/src/rapporto.js");
  assert.equal(
    CHIAVE_DI_UN_CRUSCOTTO,
    CHIAVE_LUNGA,
    "il ponte e il quadro non sono piu' d'accordo su quanto e' lunga una chiave",
  );

  /* Una chiave vera, fatta come le fa il quadro, e un invito vero. */
  const { codiceNuovo, codiceAGruppi } = await import("../src/segreti.js");
  assert.throws(
    () => leggiIlCodice(codiceNuovo(CHIAVE_LUNGA)),
    (errore) =>
      errore instanceof CodiceIllegibile &&
      /Il codice che apre il tuo cruscotto/.test(errore.message),
    "una chiave di cruscotto deve essere riconosciuta, e deve dire dove va",
  );
  assert.ok(
    leggiIlCodice(codiceAGruppi(codiceNuovo(16)))?.chiave,
    "e un invito vero deve continuare a passare",
  );
});

/* ─── Riabbinare una casa a un altro installatore ──────────────────────────
 *
 * E' la prima cosa che si fa provando il quadro, ed era rotta.
 *
 * Legarsi a un invito nuovo **aggiungeva** una chiave invece di sostituirla, e
 * `diChiE` risponde con la prima che trova. Quindi: l'invito nuovo veniva
 * bruciato — spariva dai codici in attesa, come deve — e la casa continuava a
 * risultare di chi c'era prima. Nel cruscotto del nuovo installatore: zero
 * impianti, e la casa contata fra quelle rimaste senza nessuno. Da fuori
 * sembrava che il codice fosse stato buttato via per niente.
 */

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { Chiavi } from "../src/chiavi.js";

const UNA_CASA = "casa_6cb8c2b4f6e1c0a9d8e7f6a5b4c3d2e1";
const UNO = "inst_1111111111111111";
const UN_ALTRO = "inst_2222222222222222";
/* Il segreto che la casa si fa da se' e manda in `x-casa-segreto`: e' la
 * prova che, cambiando installatore, e' proprio lei. */
const IL_SUO = { segreto: "s".repeat(64) };

function leChiavi() {
  const cartella = mkdtempSync(join(tmpdir(), "chiavi-"));
  return {
    chiavi: new Chiavi({ cartella }),
    cartella,
    via: () => rmSync(cartella, { recursive: true, force: true }),
  };
}

test("una casa riabbinata passa al nuovo installatore, non resta al vecchio", () => {
  const b = leChiavi();
  try {
    assert.equal(
      b.chiavi.riconosci(UNA_CASA, b.chiavi.fai({ di: UNO, per: "qualcuno" }), IL_SUO),
      true,
    );
    assert.equal(b.chiavi.diChiE(UNA_CASA), UNO);

    assert.equal(
      b.chiavi.riconosci(UNA_CASA, b.chiavi.fai({ di: UN_ALTRO, per: "Persona 3" }), IL_SUO),
      true,
    );
    assert.equal(b.chiavi.diChiE(UNA_CASA), UN_ALTRO, "la casa e' rimasta al padrone di prima");
    assert.equal(
      b.chiavi.chiavi.filter((una) => una.casa === UNA_CASA).length,
      1,
      "una casa ha una chiave sola: due vogliono dire che `diChiE` risponde a caso",
    );
  } finally {
    b.via();
  }
});

test("la chiave di prima, dopo il riabbinamento, non apre piu'", () => {
  /* Se restasse buona, chi ha ancora quel codice in mano continuerebbe a far
   * entrare rapporti per una casa che non e' piu' sua. */
  const b = leChiavi();
  try {
    const vecchia = b.chiavi.fai({ di: UNO, per: "qualcuno" });
    b.chiavi.riconosci(UNA_CASA, vecchia, IL_SUO);
    assert.equal(
      b.chiavi.riconosci(UNA_CASA, b.chiavi.fai({ di: UN_ALTRO, per: "Persona 3" }), IL_SUO),
      true,
    );
    assert.equal(b.chiavi.riconosci(UNA_CASA, vecchia), false);
  } finally {
    b.via();
  }
});

test("le doppie gia' fatte si riparano da sole al primo rapporto", () => {
  /* Chi ha gia' il guasto in casa non deve rifare niente a mano: la chiave con
   * cui la casa bussa adesso e' quella buona, e le altre sue se ne vanno. */
  const b = leChiavi();
  try {
    const vecchia = b.chiavi.fai({ di: UNO, per: "qualcuno" });
    b.chiavi.riconosci(UNA_CASA, vecchia);
    /* Si rifa' a mano il guasto di prima: due chiavi per la stessa casa. */
    const nuova = b.chiavi.fai({ di: UN_ALTRO, per: "Persona 3" });
    b.chiavi.chiavi.push({ ...b.chiavi.chiavi[0], di: UN_ALTRO, natoIl: Date.now() });
    b.chiavi.archivio.dati.inviti = [];
    assert.equal(b.chiavi.chiavi.filter((una) => una.casa === UNA_CASA).length, 2);

    /* Il rapporto dopo, con la chiave che la casa ha davvero. */
    assert.equal(b.chiavi.riconosci(UNA_CASA, vecchia), true);
    assert.equal(b.chiavi.chiavi.filter((una) => una.casa === UNA_CASA).length, 1);
    assert.ok(nuova);
  } finally {
    b.via();
  }
});

test("un invito solo non porta via una casa che e' gia' di qualcuno", () => {
  /* La matricola di una casa non e' un segreto: la sa chi la seguiva prima,
   * sta negli indirizzi dell'editor e nelle intestazioni. Se bastasse un
   * invito nuovo e quella matricola, chiunque potrebbe prendersi la casa di
   * un altro, e quella vera al rapporto dopo si sentirebbe dire di no. */
  const b = leChiavi();
  try {
    const sua = b.chiavi.fai({ di: UNO, per: "qualcuno" });
    assert.equal(b.chiavi.riconosci(UNA_CASA, sua, IL_SUO), true);

    const dellAltro = b.chiavi.fai({ di: UN_ALTRO, per: "Persona 3" });
    assert.equal(b.chiavi.riconosci(UNA_CASA, dellAltro), false, "senza prova");
    assert.equal(
      b.chiavi.riconosci(UNA_CASA, dellAltro, { segreto: "x".repeat(64) }),
      false,
      "con un segreto che non e' il suo",
    );
    assert.equal(b.chiavi.diChiE(UNA_CASA), UNO, "la casa e' ancora di chi la seguiva");
    assert.equal(b.chiavi.riconosci(UNA_CASA, sua), true, "e la sua chiave apre ancora");
    /* L'invito rifiutato non si e' bruciato: resta buono per la casa giusta. */
    assert.equal(b.chiavi.elenco(UN_ALTRO).length, 1);
    assert.equal(b.chiavi.riconosci(UNA_CASA, dellAltro, IL_SUO), true, "col suo segreto si'");
    assert.equal(b.chiavi.diChiE(UNA_CASA), UN_ALTRO);
  } finally {
    b.via();
  }
});

test("una casa di prima, che il segreto non lo manda, cambia padrone con la chiave vecchia", () => {
  /* Un ponte che non manda ancora `x-casa-segreto` puo' dimostrare di essere
   * lei con il codice che usava fino a ieri (`x-chiave-prima`). */
  const b = leChiavi();
  try {
    const vecchia = b.chiavi.fai({ di: UNO, per: "qualcuno" });
    assert.equal(b.chiavi.riconosci(UNA_CASA, vecchia), true);
    const nuova = b.chiavi.fai({ di: UN_ALTRO, per: "Persona 3" });
    assert.equal(b.chiavi.riconosci(UNA_CASA, nuova), false);
    assert.equal(
      b.chiavi.riconosci(UNA_CASA, nuova, { chiavePrima: "ABCD-EFGH-JKMN-PQRS" }),
      false,
    );
    assert.equal(b.chiavi.riconosci(UNA_CASA, nuova, { chiavePrima: vecchia }), true);
    assert.equal(b.chiavi.diChiE(UNA_CASA), UN_ALTRO);
  } finally {
    b.via();
  }
});

test("una casa che ha perso il suo segreto si riabbina con la chiave di prima", () => {
  /* Un ripristino, un add-on reinstallato: la casa si e' fatta un segreto
   * nuovo. Con la chiave che usava fino a ieri dimostra lo stesso di essere
   * lei, e da li' vale il segreto nuovo. */
  const b = leChiavi();
  try {
    const vecchia = b.chiavi.fai({ di: UNO });
    assert.equal(b.chiavi.riconosci(UNA_CASA, vecchia, IL_SUO), true);
    const nuovo = { segreto: "n".repeat(64) };
    const invito = b.chiavi.fai({ di: UN_ALTRO });
    assert.equal(
      b.chiavi.riconosci(UNA_CASA, invito, nuovo),
      false,
      "col segreto nuovo e basta no",
    );
    assert.equal(
      b.chiavi.riconosci(UNA_CASA, invito, { ...nuovo, chiavePrima: vecchia }),
      true,
      "con la chiave di prima si'",
    );
    assert.equal(b.chiavi.diChiE(UNA_CASA), UN_ALTRO);
    /* Da adesso vale il segreto nuovo, e quello vecchio no. */
    b.chiavi.stacca(UNA_CASA);
    assert.equal(b.chiavi.riconosci(UNA_CASA, b.chiavi.fai({ di: UNO }), IL_SUO), false);
    assert.equal(b.chiavi.riconosci(UNA_CASA, b.chiavi.fai({ di: UNO }), nuovo), true);
  } finally {
    b.via();
  }
});

test("una casa staccata si riprende con un invito; ma se il suo segreto e' noto, lo vuole", () => {
  const b = leChiavi();
  try {
    b.chiavi.riconosci(UNA_CASA, b.chiavi.fai({ di: UNO }), IL_SUO);
    b.chiavi.stacca(UNA_CASA);
    /* Staccata, non e' di nessuno: ma il segreto resta, e chi la conosceva
     * non se la riprende senza. */
    assert.equal(b.chiavi.riconosci(UNA_CASA, b.chiavi.fai({ di: UNO })), false);
    assert.equal(b.chiavi.riconosci(UNA_CASA, b.chiavi.fai({ di: UN_ALTRO }), IL_SUO), true);
  } finally {
    b.via();
  }
});

test("gli inviti si tengono per impronta, e quelli in chiaro di prima si convertono", () => {
  const b = leChiavi();
  try {
    const codice = b.chiavi.fai({ di: UNO, per: "qualcuno" });
    const scritto = readFileSync(join(b.cartella, "chiavi.json"), "utf8");
    assert.ok(!scritto.includes(codice), "il codice in chiaro sta nel file");
    assert.ok(!scritto.includes(codice.replace(/-/g, "")));
    const [riga] = b.chiavi.elenco(UNO);
    assert.equal(riga.codice, undefined, "l'elenco non ridice il codice intero");
    assert.equal(riga.finale, codice.replace(/-/g, "").slice(-4));
    assert.match(riga.id, /^inv_[0-9a-f]{16}$/);
    /* Si revoca col nome. */
    assert.equal(b.chiavi.annulla(riga.id, UNO), true);
    assert.equal(b.chiavi.riconosci(UNA_CASA, codice), false);
  } finally {
    b.via();
  }
  /* Un file scritto da una versione di prima, col codice in chiaro. */
  const cartella = mkdtempSync(join(tmpdir(), "chiavi-"));
  try {
    const vecchio = "ABCD-EFGH-JKMN-PQRS";
    writeFileSync(
      join(cartella, "chiavi.json"),
      JSON.stringify({
        inviti: [
          { codice: vecchio, di: UNO, per: "", fattoIl: Date.now(), scadeIl: Date.now() + 60000 },
        ],
        chiavi: [],
      }),
    );
    const chiavi = new Chiavi({ cartella });
    const ora = readFileSync(join(cartella, "chiavi.json"), "utf8");
    assert.ok(!ora.includes("ABCD"), "all'accensione il codice in chiaro se ne va dal file");
    assert.equal(chiavi.elenco(UNO)[0].finale, "PQRS");
    /* E il codice che il cliente ha in mano funziona ancora. */
    assert.equal(chiavi.riconosci(UNA_CASA, vecchio), true);
    assert.equal(chiavi.diChiE(UNA_CASA), UNO);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("una chiave di un'altra casa resta un no, riparazione o no", () => {
  const b = leChiavi();
  try {
    const sua = b.chiavi.fai({ di: UNO, per: "qualcuno" });
    b.chiavi.riconosci(UNA_CASA, sua);
    assert.equal(
      b.chiavi.riconosci("casa_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", sua),
      false,
      "un codice usato non deve servire a nessun'altra casa",
    );
  } finally {
    b.via();
  }
});
