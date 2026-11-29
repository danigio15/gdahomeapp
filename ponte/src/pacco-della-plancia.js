/* La plancia in un pacchetto, servita dal ponte.
 *
 * «Velocizza il caricamento delle plance, sia su Home Assistant che su
 * gdahome app: quando clicco ci mette tempo ad aprirsi.» Misurato: la pagina
 * chiedeva **quattrocentotrentotto file** a ogni apertura — trecentottanta
 * moduli sciolti, uno per sezione — e il browser ne fa sei per volta. Dentro
 * Home Assistant passano dall'ingress uno per uno; nell'app il WebView li
 * richiede tutti al servitore di casa, che per ognuno guarda il disco e
 * risponde «non e' cambiato». Con la CPU di un telefono e quaranta millesimi
 * di strada il velo se ne andava dopo sei secondi; impacchettata, dopo tre.
 *
 * Il pacchetto lo costruisce `strumenti/impacchetta-la-plancia.mjs`, e lo
 * costruisce da se' ogni volta che si risigilla la plancia: sta in
 * `ponte/plancia/pacco/`, dentro il sigillo come tutto il resto. Accanto c'e'
 * `sorgenti.json`, con l'impronta dei sorgenti da cui e' stato fatto.
 *
 * Il ponte lo usa **solo se quell'impronta torna** con i sorgenti che ha sul
 * disco. Un pacchetto rimasto indietro — si e' corretta la plancia e non la si
 * e' risigillata — servirebbe il codice di ieri con la pagina di oggi, e
 * nessuno capirebbe perche' la correzione non si vede. Se non torna, la pagina
 * esce come prima, coi moduli sciolti: lenta come ieri, mai sbagliata.
 *
 * La pagina nel deposito resta quella dei sorgenti: chi sviluppa apre i file
 * veri. E' il ponte a riscriverla mentre la serve, come gia' fa col marchio.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative } from "node:path";

/* Dove sta il pacchetto, dentro la cartella della plancia. Fuori da `legacy/`
 * e da `src/` apposta: le prove della plancia passano al setaccio quelle due
 * cartelle, e un secondo esemplare di tutto il codice le confonderebbe. */
export const CARTELLA_DEL_PACCO = "pacco";

/* Il foglio che dice da quali sorgenti e' fatto. */
export const FOGLIO_DEL_PACCO = "sorgenti.json";

/* Gli ingressi. Il primo lo carica la pagina; il secondo lo chiede
 * `config.js` quando il guscio e' pronto, ed e' quello che si porta dietro
 * tutte le sezioni.
 *
 * Gli altri due sono gli stessi posti sul pannello a muro, nella pagina
 * `muro.html`: il nucleo dei moduli senza editor, assistenza e ritocchi del
 * telefono (`legacy/modules-entry-muro.js`), e il pannello con le sue
 * fondamenta al posto di tutte le sezioni (`src/sections/muro-runtime.js`). */
export const INGRESSI_DEL_PACCO = Object.freeze([
  "legacy/modules-entry.js",
  "src/sections/section-runtime.js",
  "legacy/modules-entry-muro.js",
  "src/sections/muro-runtime.js",
]);

/* I due ingressi del pannello a muro, per chi li deve nominare. */
export const INGRESSO_DEL_MURO = INGRESSI_DEL_PACCO[2];
export const SEZIONI_DEL_MURO = INGRESSI_DEL_PACCO[3];

/* Quello da cui il pacchetto e' fatto: tutto `legacy/` e tutto `src/`. Anche
 * i fogli di stile e le pagine, che nel pacchetto non entrano: costa un
 * pacchetto rifatto per niente ogni tanto, e in cambio non c'e' un elenco di
 * eccezioni da tenere giusto. */
const SORGENTI = Object.freeze(["legacy", "src"]);

function* iFile(cartella, radice) {
  let nomi;
  try {
    nomi = readdirSync(cartella).sort();
  } catch (_errore) {
    return;
  }
  for (const nome of nomi) {
    const intero = join(cartella, nome);
    const dati = statSync(intero);
    if (dati.isDirectory()) yield* iFile(intero, radice);
    else if (dati.isFile()) yield relative(radice, intero).split("\\").join("/");
  }
}

/** L'impronta dei sorgenti della plancia in `cartella`. */
export function improntaDeiSorgenti(cartella) {
  const somma = createHash("sha256");
  for (const dove of SORGENTI) {
    for (const relativo of iFile(join(cartella, dove), cartella)) {
      somma.update(relativo);
      somma.update("\0");
      somma.update(readFileSync(join(cartella, relativo)));
      somma.update("\0");
    }
  }
  return somma.digest("hex");
}

/**
 * Il pacchetto che sta in `cartella`, se c'e' ed e' fatto da questi sorgenti:
 * `{ file }`, i suoi moduli relativi alla plancia. Altrimenti `null`, con il
 * perche' in `perche` per chi lo vuole dire nel registro.
 */
export function ilPaccoDi(cartella) {
  const dove = join(cartella, CARTELLA_DEL_PACCO);
  let foglio;
  try {
    foglio = JSON.parse(readFileSync(join(dove, FOGLIO_DEL_PACCO), "utf8"));
  } catch (_errore) {
    return { pacco: null, perche: "non c'e'" };
  }
  if (!foglio || typeof foglio.sorgenti !== "string")
    return { pacco: null, perche: "foglio storto" };
  for (const ingresso of INGRESSI_DEL_PACCO) {
    if (!existsSync(join(dove, ingresso))) return { pacco: null, perche: `manca ${ingresso}` };
  }
  if (foglio.sorgenti !== improntaDeiSorgenti(cartella)) {
    return { pacco: null, perche: "fatto da sorgenti diversi da questi" };
  }
  const file = [...iFile(dove, cartella)].filter((nome) => nome.endsWith(".js"));
  /* Quello che il pannello a muro chiede davvero: la pagina e il suo
   * ingresso, coi pezzi che importano. Non tutti i moduli del pacchetto — i
   * pezzi che servono solo alla plancia intera, sul pannello, sarebbero
   * megabyte scaricati per niente. */
  const perIlMuro = chiusuraStatica(
    cartella,
    [INGRESSO_DEL_MURO, SEZIONI_DEL_MURO].map((uno) => `${CARTELLA_DEL_PACCO}/${uno}`),
  );
  /* E quello che chiede la plancia intera: tutto, meno i pezzi che servono
   * solo al pannello. I pezzi chiesti con `import()` restano: la plancia
   * intera li precaricava, e continua a farlo. */
  const dellIntera = new Set(
    chiusuraStatica(
      cartella,
      [INGRESSI_DEL_PACCO[0], INGRESSI_DEL_PACCO[1]].map((uno) => `${CARTELLA_DEL_PACCO}/${uno}`),
    ),
  );
  const soloDelMuro = new Set(perIlMuro.filter((uno) => !dellIntera.has(uno)));
  const perLaPlancia = file.filter((uno) => !soloDelMuro.has(uno));
  return { pacco: { file, perLaPlancia, perIlMuro }, perche: "" };
}

/* Un `import` o un `export … from` fermo — non `import()`, che parte solo
 * quando serve e non va chiesto in anticipo. Il pacchetto lo scrive esbuild:
 * un modulo per riga, con l'indirizzo fra virgolette doppie. */
const IMPORT_FERMO =
  /(?:^|[;\n])\s*(?:import|export)\s*(?:[^"'();]*?\bfrom\s*)?"(\.\.?\/[^"]+\.js)"/g;

/**
 * I moduli del pacchetto che `ingressi` tirano dentro senza aspettare: loro
 * stessi e i pezzi che importano, e quelli che importano quelli. Relativi
 * alla plancia (`pacco/…`), nell'ordine in cui si incontrano.
 */
export function chiusuraStatica(cartella, ingressi) {
  const visti = new Set();
  const daVedere = [...ingressi];
  while (daVedere.length) {
    const uno = daVedere.shift();
    if (visti.has(uno)) continue;
    let testo;
    try {
      testo = readFileSync(join(cartella, uno), "utf8");
    } catch (_errore) {
      continue;
    }
    visti.add(uno);
    for (const trovato of testo.matchAll(IMPORT_FERMO)) {
      const via = posix.normalize(posix.join(posix.dirname(uno), trovato[1]));
      if (!visti.has(via)) daVedere.push(via);
    }
  }
  return [...visti];
}

/* Il segno che una pagina e' gia' stata riscritta. */
export const APERTURA_DEL_PACCO = "<!-- dm:pacco -->";

/* Un precaricamento dei moduli sciolti. La pagina li elenca uno per riga:
 * quelli di `src/`, e quelli accanto alla pagina in `legacy/` (il nucleo dei
 * moduli, i ritocchi del telefono) — tranne l'ingresso, che diventa la
 * dichiarazione del pacchetto, e `build-info.js`, che c'era da sempre. Nel
 * pacchetto sono gia' dentro: precaricarli sciolti vorrebbe dire scaricarli
 * due volte. */
const PRECARICO_SCIOLTO =
  /^[ \t]*<link rel="modulepreload" href="(?:\.\.\/src\/[^"]*|\.\/(?!modules-entry\.js"|build-info\.js")[^"/]+\.js)">\r?\n/gm;
const PRECARICO_INGRESSO = /^[ \t]*<link rel="modulepreload" href="\.\/modules-entry\.js">\r?\n/m;
const SCRIPT_INGRESSO = /<script type="module" src="\.\/modules-entry\.js"><\/script>/;

/**
 * La pagina `legacy/dashboard*.html`, coi moduli del pacchetto al posto dei
 * sorgenti sciolti. `file` sono i moduli del pacchetto da chiedere subito,
 * relativi alla plancia (`pacco/…`).
 *
 * Con `muro` e' la pagina del pannello a muro: gli ingressi sono quelli del
 * pannello, e `file` sono solo i moduli che quegli ingressi importano
 * (`perIlMuro` di `ilPaccoDi`).
 *
 * Se la pagina non ha la forma che ci si aspetta torna com'era: meglio sciolta
 * che a meta'.
 */
export function laPaginaImpacchettata(html, file, { muro = false } = {}) {
  const testo = String(html);
  if (testo.includes(APERTURA_DEL_PACCO)) return testo;
  if (!PRECARICO_INGRESSO.test(testo) || !SCRIPT_INGRESSO.test(testo)) return testo;
  const [primo, seconde] = muro
    ? [INGRESSO_DEL_MURO, SEZIONI_DEL_MURO]
    : [INGRESSI_DEL_PACCO[0], INGRESSI_DEL_PACCO[1]];
  const ingresso = `../${CARTELLA_DEL_PACCO}/${primo}`;
  const sezioni = `../${CARTELLA_DEL_PACCO}/${seconde}`;
  /* Tutti i moduli del pacchetto, precaricati: sono una ventina, e chiederli
   * subito vuol dire non aspettare che il primo dica quali sono gli altri.
   * L'app li legge come lista della spesa e li prende in un giro solo
   * (`app/lib/plancia/precarichi.dart`). */
  const precarichi = [
    ingresso,
    ...file.map((nome) => `../${nome}`).filter((via) => via !== ingresso),
  ]
    .map((via) => `<link rel="modulepreload" href="${via}">\n`)
    .join("");
  /* Gli indirizzi si fissano interi, dal `<base>` della pagina: i moduli del
   * pacchetto stanno in un'altra cartella dei sorgenti, e un indirizzo
   * relativo si conterebbe da li'. */
  const dichiarazione =
    `${APERTURA_DEL_PACCO}\n` +
    precarichi +
    `<script>\n` +
    `window.__DASHBOARDMODERN_PACCO_SEZIONI__ = new URL(${JSON.stringify(sezioni)}, document.baseURI).href;\n` +
    `window.__DASHBOARDMODERN_CATALOGHI__ = new URL("../src/i18n/", document.baseURI).href;\n` +
    `window.__DASHBOARDMODERN_IMPACCHETTATA__ = true;\n` +
    `</script>\n` +
    `<!-- /dm:pacco -->\n`;
  /* Il ripiego: se il pacchetto non arriva, la pagina se ne accorge da se',
   * ritira le dichiarazioni e torna ai sorgenti sciolti. Il pannello torna ai
   * SUOI sorgenti sciolti: senza dichiarazione `config.js` chiederebbe tutte
   * le sezioni del telefono. */
  const sciolto = muro ? "./modules-entry-muro.js" : "./modules-entry.js";
  const sezioniSciolte = muro
    ? `new URL('../src/sections/muro-runtime.js',document.baseURI).href`
    : "null";
  const ripiego =
    `<script type="module" src="${ingresso}" ` +
    `onerror="window.__DASHBOARDMODERN_PACCO_SEZIONI__=${sezioniSciolte};` +
    `window.__DASHBOARDMODERN_CATALOGHI__=null;` +
    `window.__DASHBOARDMODERN_IMPACCHETTATA__=false;` +
    `var s=document.createElement('script');s.type='module';s.src='${sciolto}';` +
    `document.head.appendChild(s)"></script>`;
  return testo
    .replace(PRECARICO_SCIOLTO, "")
    .replace(PRECARICO_INGRESSO, () => dichiarazione)
    .replace(SCRIPT_INGRESSO, () => ripiego);
}
