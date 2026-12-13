/* Il manifesto dell'add-on: l'unico file che legge qualcun altro.
 *
 * Una prova che sembra inutile, e non lo e'. Il `config.yaml` del ponte non lo
 * apre nessuno dei programmi che stanno qui: lo legge il **Supervisor** di Home
 * Assistant, su un'altra macchina, dentro un negozio di add-on. E se non si
 * legge, li' non succede niente di rumoroso — l'archivio si aggiunge, e dentro
 * non c'e' nessun add-on. Nessun errore, nessuna riga rossa: la voce
 * semplicemente non compare.
 *
 * E' andata cosi' per un giorno. Nella descrizione dell'add-on c'era un «due
 * punti» seguito da uno spazio, senza virgolette, e in YAML quella e' la cosa
 * che separa una chiave dal suo valore: il manifesto era illeggibile. Da qui
 * non se ne sapeva nulla, perche' le prove erano tutte verdi — nessuna leggeva
 * quel file. Quello che sembrava «l'add-on non compare nel negozio» era un
 * segno di interpunzione.
 *
 * **Perche' qui non c'e' un lettore di YAML.** Le prove del ponte girano su
 * Node e basta, senza installare niente: e' scritto anche nel workflow, ed e'
 * una proprieta' che vale piu' di questa prova. Quindi qui si guardano le due
 * regole che quel file deve rispettare, e che sono esattamente i due modi in
 * cui lo si rompe scrivendoci dentro. Il file letto **per davvero** da un
 * lettore di YAML lo guarda `npm run format:check`, cioe' prettier, che nel
 * lavoro della forma del codice c'e' — e li' `ponte/config.yaml`,
 * `repository.yaml` e `ponte/build.yaml` ci sono dentro apposta.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const qui = (relativo) => fileURLToPath(new URL(relativo, import.meta.url));

/* I file che Home Assistant legge prima di far comparire qualcosa: l'archivio,
 * il manifesto dell'add-on, e come si costruisce. */
const MANIFESTI = [
  ["l'archivio", "../../repository.yaml"],
  ["il manifesto dell'add-on", "../config.yaml"],
  ["come si costruisce", "../build.yaml"],
];

/* Una riga «chiave: valore» col valore scritto in chiaro. Le liste (`- roba`),
 * i commenti e le righe vuote non sono questo. */
const UNA_RIGA = /^(\s*)([a-z_][a-z0-9_]*):[ \t]+(.+)$/i;

test("nessun valore scritto in chiaro contiene un «due punti» piu' spazio", () => {
  /* La regola che ci e' costata un giorno. In YAML «due punti piu' spazio» e'
   * quello che separa una chiave dal suo valore: dentro un valore senza
   * virgolette non ci puo' stare, e il file diventa illeggibile per intero —
   * non solo quella riga. Una frase italiana quei due punti li vuole, e allora
   * la frase si mette fra virgolette. */
  for (const [chi, dove] of MANIFESTI) {
    const righe = readFileSync(qui(dove), "utf8").split("\n");
    righe.forEach((una, quante) => {
      if (/^\s*#/.test(una)) return;
      const trovata = UNA_RIGA.exec(una);
      if (!trovata) return;
      const valore = trovata[3].trim();
      if (valore.startsWith('"') || valore.startsWith("'") || valore.startsWith("#")) return;
      /* Il commento in coda non e' parte del valore. */
      const senzaCommento = valore.split(" #")[0];
      assert.ok(
        !/:[ \t]/.test(senzaCommento),
        `${chi}, riga ${quante + 1}: «${trovata[2]}» ha un «due punti» dentro un ` +
          `valore senza virgolette, e cosi' il file non si legge:\n  ${una.trim()}`,
      );
    });
  }
});

/* Le sezioni di un blocco del manifesto, e le caselle di ognuna.
 *
 * Dalla 1.5.8 le opzioni sono annidate: `casa:`, `chi_installa:`, e sotto le
 * caselle. E' l'unico modo che la scheda dell'add-on abbia di disegnare un
 * titolo — Home Assistant, piatte, le mette una sotto l'altra e basta.
 *
 * Si leggono a mano, contando i rientri, e non con un lettore di YAML: la
 * forma di questo blocco **e'** quello che si sta provando, e un lettore che
 * la normalizza guarderebbe da un'altra parte. Torna un elenco di coppie,
 * perche' anche l'ordine e' una cosa che si prova.
 *
 * Le sezioni stanno a due spazi in tutt'e tre i file. Le caselle no: nel
 * manifesto sono a quattro, nelle traduzioni a sei, perche' li' c'e' `fields:`
 * in mezzo — ed e' quello che dice `dentro`. */
function leSezioniDi(testo, blocco, dentro = 0) {
  const righe = testo.split("\n");
  const inizio = righe.findIndex((una) => una === `${blocco}:`);
  assert.notEqual(inizio, -1, `non c'e' nessun blocco «${blocco}:»`);
  const fuori = [];
  const laSezione = /^ {2}([a-z_]+):\s*$/;
  const laCasella = new RegExp(`^ {${4 + dentro * 2}}([a-z_]+):`);
  for (const una of righe.slice(inizio + 1)) {
    if (/^\S/.test(una)) break;
    const sezione = laSezione.exec(una);
    if (sezione) {
      fuori.push([sezione[1], []]);
      continue;
    }
    const casella = laCasella.exec(una);
    if (casella && fuori.length) fuori[fuori.length - 1][1].push(casella[1]);
  }
  assert.ok(fuori.length > 0, `il blocco «${blocco}:» non ha nessuna sezione`);
  return fuori;
}

/* Le caselle tutte di fila, sezione per sezione: «casa/quadro». Cosi' due
 * elenchi si confrontano in una riga sola, e un nome spostato da una sezione
 * all'altra si vede — che e' proprio il genere di cosa che si vuole vedere. */
const leChiaviDi = (testo, blocco, dentro = 0) =>
  leSezioniDi(testo, blocco, dentro).flatMap(([sezione, caselle]) =>
    caselle.map((una) => `${sezione}/${una}`),
  );

test("ogni opzione dell'add-on ha la sua riga nello schema", () => {
  /* Il Supervisor le vuole tutte e due, e uguali: un'opzione senza schema e' un
   * manifesto rifiutato, e una riga di schema senza opzione e' una casella che
   * compare vuota nella scheda dell'add-on. E' l'altro modo di far sparire un
   * add-on dal negozio. */
  const manifesto = readFileSync(qui("../config.yaml"), "utf8");
  assert.deepEqual(leChiaviDi(manifesto, "options").sort(), leChiaviDi(manifesto, "schema").sort());
});

/* Le opzioni si leggono nelle due lingue.
 *
 * `translations/it.yaml` e `translations/en.yaml` sono quelli che danno un nome
 * a ogni casella nella scheda dell'add-on: senza, Home Assistant scrive il nome
 * della chiave cosi' com'e' — «da_fuori_casa». E chi aggiunge un'opzione la
 * dimentica in uno dei due file, non in tutti e due: allora quella casella
 * torna a chiamarsi come la variabile, ma **in una lingua sola**, che e' il
 * genere di cosa che nessuno prova perche' nessuno tiene Home Assistant in due
 * lingue insieme. Qui invece si vede. */
const LE_LINGUE = ["it", "en"];

test("ogni opzione dell'add-on ha il suo nome in tutte le lingue", () => {
  const manifesto = readFileSync(qui("../config.yaml"), "utf8");
  const opzioni = leChiaviDi(manifesto, "options").sort();
  for (const lingua of LE_LINGUE) {
    const parole = readFileSync(qui(`../translations/${lingua}.yaml`), "utf8");
    assert.deepEqual(
      leChiaviDi(parole, "configuration", 1).sort(),
      opzioni,
      `«translations/${lingua}.yaml» non dice le stesse opzioni del manifesto`,
    );
    /* Il nome non basta che ci sia: deve dire qualcosa. Una voce con il solo
     * `description` lascia la casella chiamata come la variabile. */
    /* Il nome non basta che ci sia: deve dire qualcosa. E lo vogliono
     * tutt'e due — la sezione, che nella scheda diventa il **titolo**, e ogni
     * casella dentro. Una sezione senza nome e' un titolo che dice
     * «chi_installa». */
    for (const [sezione, caselle] of leSezioniDi(parole, "configuration", 1)) {
      assert.match(
        parole,
        new RegExp(`^ {2}${sezione}:\\n {4}name: \\S`, "m"),
        `in «translations/${lingua}.yaml» la sezione «${sezione}» non ha un titolo`,
      );
      for (const quale of caselle) {
        assert.match(
          parole,
          new RegExp(`^ {6}${quale}:\\n(?: {8}.*\\n)* {8}name: \\S`, "m"),
          `in «translations/${lingua}.yaml» la casella «${sezione}/${quale}» non ha un nome`,
        );
      }
    }
  }
});

test("le quattro liste stanno nello stesso ordine, e non solo con le stesse voci", () => {
  /* Quattro elenchi delle stesse dodici righe: le opzioni, lo schema, e i due
   * file delle lingue. Le prove qui sopra tengono che siano **le stesse**, e
   * le ordinano prima di confrontarle — cioe' guardano apposta da un'altra
   * parte rispetto all'ordine.
   *
   * L'ordine pero' e' quello che il Supervisor disegna nella scheda, e quella
   * scheda la leggono tre persone diverse: chi abita la casa, chi installa, e
   * una persona sola al mondo. Le tre chiavi in fondo restano vuote in tutte
   * le case tranne una, e stanno in fondo apposta — prima «La chiave della
   * console» stava fra i telefoni e l'installatore, e chi leggeva dall'alto
   * non aveva nessun modo di capire che non era roba sua.
   *
   * Senza questa prova quell'ordine e' una cosa che vive nella testa di chi
   * l'ha messo: il primo che aggiunge una casella la scrive dove capita, e la
   * scheda torna a essere un elenco. */
  const manifesto = readFileSync(qui("../config.yaml"), "utf8");
  const opzioni = leChiaviDi(manifesto, "options");
  assert.deepEqual(leChiaviDi(manifesto, "schema"), opzioni, "lo schema segue un altro ordine");
  for (const lingua of LE_LINGUE) {
    assert.deepEqual(
      leChiaviDi(readFileSync(qui(`../translations/${lingua}.yaml`), "utf8"), "configuration", 1),
      opzioni,
      `«translations/${lingua}.yaml» segue un altro ordine`,
    );
  }

  /* E le sezioni stanno in quest'ordine: prima quella di chi abita la casa,
   * poi le tre che restano vuote in tutte le case tranne una o due, e in fondo
   * i due numeri che non cambia nessuno. E' la regola che l'ordine serve a
   * tenere, e senza dirla questa prova fisserebbe l'ordine di oggi senza
   * sapere perche'. */
  assert.deepEqual(
    leSezioniDi(manifesto, "options").map(([quale]) => quale),
    ["casa", "chi_installa", "gestione", "assistenza", "avanzate"],
  );
});

test("le sezioni hanno un titolo che dice di chi e' quella roba", () => {
  /* Home Assistant, con le caselle piatte, non ha titoli di sezione: le
   * disegnava una sotto l'altra e basta, e per un anno l'unico posto dove dire
   * «questa non e' roba tua» e' stato il nome — «Casa · …», «Installatore · …».
   *
   * Era costato un'ora a chi l'ha usata per prima: la chiave del proprio
   * cruscotto era finita nella casella della casa, e da li' un `403` a ogni
   * giro che non diceva niente di utile. Il prefisso l'ha risolto a meta': con
   * tredici caselle in fila, «non si capisce un tubo» lo stesso.
   *
   * Adesso il titolo c'e' per davvero, perche' le caselle sono annidate. E
   * quindi il prefisso **non ci va piu'**: «La casa › Casa · Da fuori casa» e'
   * la stessa parola detta due volte. */
  for (const lingua of LE_LINGUE) {
    const parole = readFileSync(qui(`../translations/${lingua}.yaml`), "utf8");
    const titoli = [...parole.matchAll(/^ {4}name: (.*)$/gm)].map((una) => una[1]);
    assert.equal(titoli.length, 5, `«${lingua}.yaml» non ha cinque titoli di sezione`);
    for (const titolo of titoli) {
      assert.ok(titolo.trim().length > 2, `«${titolo}» non e' un titolo`);
    }
    const nomi = [...parole.matchAll(/^ {8}name: (.*)$/gm)].map((una) => una[1]);
    assert.equal(nomi.length, 17, `«${lingua}.yaml» non ha diciassette nomi di casella`);
    for (const nome of nomi) {
      assert.ok(
        !nome.includes(" · "),
        `«${nome}» porta ancora il prefisso: adesso lo dice il titolo della sezione`,
      );
    }
  }
});

/* Le plance si aprono anche a chi non amministra.
 *
 * Il Supervisor rifiuta la sessione d'ingresso di chi non amministra quando
 * l'add-on ha `panel_admin`, e di serie ce l'ha: senza questa riga la plancia
 * di sempre e quelle a muro rispondono «403: Forbidden» a chi abita la casa
 * senza amministrarla. Chi vede quale plancia lo decide l'add-on, non questo. */
test("il manifesto lascia l'ingress a chi non amministra", () => {
  const scritto = readFileSync(qui("../config.yaml"), "utf8");
  assert.match(scritto, /^panel_admin: false$/m);
});

/* ─── I permessi dell'add-on ─────────────────────────────────────────────
 *
 * Il manifesto e' anche l'elenco di quello che l'add-on puo' fare alla casa,
 * e quello non lo guarda nessuna altra prova. Queste righe si rompono se
 * qualcuno rialza un permesso: non per vietarlo, ma perche' chi lo fa debba
 * scrivere qui — e nel commento del manifesto — perche' serve.
 *
 * Il ruolo col Supervisor e' quello di serie: tutte le chiamate del ponte al
 * Supervisor (`src/ferro.js`, `src/ritorno.js`, `src/casa.js`,
 * `src/plance-in-casa.js`, le icone in `src/commissioni.js` e `src/segni.js`)
 * sono vie in `/info`, le proprie (`/addons/self/…`) o le icone, che il ruolo
 * di serie gia' apre. `manager` toglie un punto di sicurezza nella scheda
 * dell'add-on e apre avviare, fermare e disinstallare gli altri add-on. */
const iValoriDi = (testo, chiave) =>
  [...testo.matchAll(new RegExp(`^${chiave}:[ \\t]*(.*)$`, "gm"))].map((una) =>
    una[1].replace(/\s+#.*$/, "").trim(),
  );

test("il ruolo col Supervisor e' quello di serie, e nessun permesso largo e' acceso", () => {
  const scritto = readFileSync(qui("../config.yaml"), "utf8");
  assert.deepEqual(iValoriDi(scritto, "hassio_role"), ["default"]);
  /* I permessi che danno all'add-on la macchina intera, o quasi. Nessuno
   * serve, e nessuno deve comparire senza che questa prova cambi. */
  for (const chiave of [
    "full_access",
    "docker_api",
    "host_pid",
    "host_uts",
    "host_ipc",
    "host_dbus",
    "privileged",
    "devices",
    "uart",
    "usb",
    "gpio",
    "kernel_modules",
    "auth_api",
  ]) {
    assert.deepEqual(iValoriDi(scritto, chiave), [], `«${chiave}» non serve al ponte`);
  }
  /* L'unica eccezione, e solo la rete: `host_network` serve ai pannelli a muro
   * (ADB sulla 5555 della rete di casa), perche' dietro la rete Docker
   * dell'add-on, dove Home Assistant gira in VM/container, la rete locale non
   * si raggiunge. E' scritto nel manifesto con la sua ragione; non apre disco,
   * device ne' kernel. Se si toglie, i pannelli non si installano piu'
   * dall'add-on: non si cancella questa riga senza riaccendere quella in
   * `config.yaml`. */
  assert.deepEqual(iValoriDi(scritto, "host_network"), ["true"]);
  /* AppArmor spento costa un punto e toglie la seconda linea di difesa. */
  assert.ok(!/^apparmor:[ \t]*false/m.test(scritto), "AppArmor non si spegne");
});

/* I comandi della plancia — la luce che si accende dentro Home Assistant, il
 * tasto dell'app — passano dal filo del ponte verso `supervisor/core/websocket`
 * (`casa.js`, `cucitura.js`), e le letture e le scritture REST da
 * `supervisor/core/api/`. Il Supervisor quelle due vie non le guarda col
 * ruolo: stanno fra quelle senza controllo di ruolo
 * (`supervisor/api/middleware/security.py`), e il suo proxy (`api/proxy.py`)
 * chiede soltanto `homeassistant_api`, per leggere e per scrivere allo stesso
 * modo. Il ruolo `default` non le tocca; senza `homeassistant_api` invece non
 * passa niente, ne' gli stati ne' i comandi. */
test("il filo con Home Assistant sta su homeassistant_api, non sul ruolo", () => {
  const scritto = readFileSync(qui("../config.yaml"), "utf8");
  assert.deepEqual(iValoriDi(scritto, "homeassistant_api"), ["true"]);
});

test("si mappa la sola cartella di Home Assistant, perche' le plance stanno in www/gdahome", () => {
  /* In scrittura per una ragione sola, detta nel manifesto: la pagina che apre
   * le plance fra le «Plance» deve uscire dalla `www` di Home Assistant, e Home
   * Assistant non sa montarne un pezzo solo. Che il ponte ci scriva soltanto
   * `www/gdahome/` lo tiene `plance-in-casa.test.js`. Qualunque altra
   * cartella — `share`, `backup`, `ssl`, `addons`, `all_addon_configs`… —
   * deve passare da qui. */
  const scritto = readFileSync(qui("../config.yaml"), "utf8");
  const righe = scritto.split("\n");
  const inizio = righe.indexOf("map:");
  assert.notEqual(inizio, -1, "non c'e' nessun blocco «map:»");
  const mappe = [];
  for (const una of righe.slice(inizio + 1)) {
    if (/^\S/.test(una) || una.trim() === "") break;
    if (/^\s*#/.test(una)) continue;
    mappe.push(una.trim());
  }
  /* E la cartella condivisa, per la copia di sicurezza dei pannelli a muro
   * (`share/gdahome-os/`): uno o due giga per pannello, che chi ci abita deve
   * vedere e poter portare via, fuori dai backup dell'add-on. */
  assert.deepEqual(mappe, ["- homeassistant_config:rw", "- share:rw"]);
  assert.equal(righe.filter((una) => una === "map:").length, 1);
});

/* Il profilo AppArmor e' pronto, ma non e' acceso.
 *
 * Il Supervisor carica `apparmor.txt` da solo se lo trova accanto al
 * manifesto, senza bisogno di nessuna riga in `config.yaml`: rinominare il
 * file vuol dire accenderlo in tutte le case al prossimo aggiornamento. E un
 * profilo sbagliato non dice niente: fa fallire una lettura o una connessione
 * a meta'. La proposta sta in `sicurezza/apparmor.proposta.txt`, con scritto in
 * cima come provarla su un Home Assistant OS vero; quando e' provata, si
 * sposta e si cambia questa prova — insieme, apposta. */
test("il profilo AppArmor non si accende per sbaglio", () => {
  assert.ok(
    !existsSync(qui("../apparmor.txt")),
    "«ponte/apparmor.txt» accende il profilo in tutte le case: va provato prima (sicurezza/apparmor.proposta.txt)",
  );
  const proposta = readFileSync(qui("../sicurezza/apparmor.proposta.txt"), "utf8");
  assert.match(proposta, /^profile gdahome flags=/m);
  /* Le due cartelle che il ponte scrive davvero devono esserci, o il giorno
   * che lo si accende le plance spariscono dalla barra di Home Assistant. */
  assert.match(proposta, /^\s+\/data\/\*\* rwk,$/m);
  assert.match(proposta, /^\s+\/homeassistant\/www\/gdahome\/\*\* rw,$/m);
});
