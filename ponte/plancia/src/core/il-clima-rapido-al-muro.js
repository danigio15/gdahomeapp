/* Il Clima rapido sul pannello a muro: quanti tasti per riga, e le stanze
 * disegnate.
 *
 * Dal tablet da dieci pollici: «Adegua queste icone alla grandezza dello
 * schermo che la visualizza e vedi se solo per la plancia a muro le puoi fare
 * piu' belle». La griglia del popup — tasti quadrati da centosettanta pixel,
 * messi in fila finche' ci stanno — sul pannello lasciava quattro tasti piccoli
 * in alto a sinistra e mezzo schermo vuoto sotto; e l'icona della stanza era il
 * glifo grigio del catalogo, quello di tutta la plancia.
 *
 * Qui ci sono le due decisioni, pure, che il pannello prende e il popup no:
 *
 * - la disposizione: con N stanze e lo spazio largo A volte l'alto, quante
 *   colonne. Si sceglie quella che da' la carta piu' grande, dove la carta
 *   puo' essere un po' piu' larga che alta (ma non una striscia) e un po' piu'
 *   alta che larga (ma non una colonna). Lo spazio vero lo sa solo il
 *   browser: per questo da qui escono anche le soglie, i rapporti in cui la
 *   scelta cambia, e il pannello ne fa domande al contenitore
 *   (`@container`). Niente misure in JavaScript, niente ridisegni al giro
 *   del tablet;
 * - il disegno della stanza: dall'icona che la stanza ha nella plancia
 *   (`mdi:sofa`, `mdi:bed`…), poi dal suo nome, e se nessuno dei due dice
 *   niente la casetta — o il glifo scelto da chi l'ha configurata, se ne ha
 *   scelto uno che qui non ha un disegno. I disegni sono una famiglia: la
 *   stessa luce da in alto a sinistra, gli stessi legni, lo stesso bianco, e
 *   una parte di stoffa (il divano, la coperta, il fiocco dell'orsetto) che
 *   prende il colore dello stato: grigio morbido da spento, ghiaccio col
 *   freddo, arancio col caldo.
 */

/* ── la disposizione ───────────────────────────────────────────────────── */

/* Quanto puo' allungarsi una carta rispetto alla cella: alta fino a 1,15
 * volte la larghezza, larga fino a 1,5 volte l'altezza. Le stesse due cifre
 * le usa il foglio di stile del pannello, che le riceve da qui. */
export const CARTA_ALTA = 1.15;
export const CARTA_LARGA = 1.5;

/* «Caldo: le card non si adattano a tutta grandezza come Freddo.» Con sei
 * stanze su due righe la carta, ferma a una volta e mezza l'altezza, lasciava
 * un vuoto a destra e a sinistra, mentre le quattro del Freddo arrivavano ai
 * bordi. La disposizione si sceglie ancora con `CARTA_LARGA` (colonne e righe
 * restano quelle di prima); poi, scelta la griglia, la carta si distende
 * nella sua cella fino a `CARTA_DISTESA` volte l'altezza: riempie la riga, e
 * oltre resta una carta e non una striscia. */
export const CARTA_DISTESA = 2.4;

/* Oltre queste stanze la griglia non si adatta piu': si mettono in fila e
 * la pagina scorre, come prima. */
export const STANZE_DISPOSTE = 12;

const intero = (valore, ripiego) => {
  const n = Math.floor(Number(valore));
  return Number.isFinite(n) && n > 0 ? n : ripiego;
};

/* La carta che entra in una cella larga `l` e alta `a`. */
function cartaNellaCella(l, a) {
  const alta = Math.min(a, l * CARTA_ALTA);
  const larga = Math.min(l, alta * CARTA_LARGA);
  return larga * alta;
}

/**
 * Colonne e righe per `quante` stanze in uno spazio largo `rapporto` volte
 * l'alto. Vince la carta piu' grande; a pari carta, meno colonne. Una
 * disposizione con le stesse righe e piu' colonne di un'altra non si guarda
 * nemmeno: avrebbe solo celle piu' strette.
 */
export function disposizioneDelClimaRapido(quante, rapporto) {
  const n = Math.min(intero(quante, 1), STANZE_DISPOSTE);
  const a = Number(rapporto) > 0 && Number.isFinite(Number(rapporto)) ? Number(rapporto) : 1;
  let scelta = null;
  for (let colonne = 1; colonne <= n; colonne += 1) {
    const righe = Math.ceil(n / colonne);
    if (colonne > 1 && Math.ceil(n / (colonne - 1)) === righe) continue;
    const carta = cartaNellaCella(a / colonne, 1 / righe);
    if (!scelta || carta > scelta.carta * 1.000001) scelta = { colonne, righe, carta };
  }
  return { colonne: scelta.colonne, righe: scelta.righe };
}

/* Dove cercare le soglie: dal pannello in piedi piu' stretto alla striscia
 * piu' larga. Fuori di qui la scelta non cambia piu'. */
const RAPPORTO_MINIMO = 0.15;
const RAPPORTO_MASSIMO = 12;

/**
 * Le disposizioni di `quante` stanze, ognuna col rapporto da cui comincia:
 * `[{ colonne, righe, da, fino }]`, dal piu' stretto al piu' largo. `da` della
 * prima e' 0, `fino` dell'ultima e' Infinity; le soglie sono arrotondate al
 * centesimo, che e' quello che il foglio di stile scrive.
 */
/**
 * Le misure dei tasti, in pixel, per uno spazio largo `larga` e alto `alta`:
 * le colonne e le righe di `disposizioneDelClimaRapido`, e la carta grande
 * quanto ci sta, con le stesse proporzioni massime del foglio di stile
 * (`CARTA_ALTA`, `CARTA_DISTESA`).
 *
 * «Il Caldo non carica»: su un NSPanel (WebView 129) i tasti venivano 4x4
 * pixel, perche' quel browser i calcoli del foglio di stile, con le misure
 * del contenitore, li faceva diversamente. Fatti qui sono gli stessi
 * dappertutto. `null` se lo spazio non si sa.
 *
 * «Guarda e sistema»: sul 120, sei stanze nel Caldo uscivano cinque sopra e
 * una sotto, tagliate in alto e sopra la Caldaia. Le carte riempivano la riga
 * al pixel (6 x 113 + 5 x 10 = 728), ma il browser misura lo spazio intero
 * (728) quando e' 727 e qualcosa: la sesta non ci stava piu' e andava a capo.
 * Si lascia un margine di `RESPIRO` pixel per lato.
 */
const RESPIRO = 2;
const tra = (min, x, max) => Math.min(max, Math.max(min, x));

/**
 * Dentro la carta larga `w` e alta `h`: quanto grande l'icona, il nome su
 * quante righe e di che corpo, e quanto spazio lasciare in alto ai gradi.
 *
 * «Controlla il testo della parte Caldo, vedo che non entra tutto»: con la
 * griglia bassa il nome stava su una riga sola coi puntini («Camera da L…»,
 * «Termostato …»), e i gradi in alto finivano sopra l'icona. Qui si fa il
 * conto vero: la fascia dei gradi in alto, poi l'icona e il nome sotto. Se
 * c'e' posto per due righe il nome va a capo (anche rimpicciolendo un po'
 * l'icona); il corpo del nome scende finche' la parola piu' lunga ci sta.
 * `lunghezza` e' il numero di lettere del nome piu' lungo, `parola` della sua
 * parola piu' lunga: si misura a occhio, 0,62 del corpo per lettera (Inter
 * grassetto), un po' largo apposta.
 */
export function testoDellaCartaRapida(w, h, lunghezza = 0, parola = 0, valvola = false) {
  const poco = Math.min(w, h);
  const bordo = 4;
  const margine = h * 0.07;
  /* I gradi in alto: Oswald, che ha la riga alta una volta e mezza il corpo. */
  const fasciaAlta = tra(6, poco * 0.06, 18) + tra(12, Math.min(w * 0.09, h * 0.08), 26) * 1.5;
  const sopra = Math.max(margine, fasciaAlta + 2);
  /* La riga della valvola sotto il nome (quanto e' aperta), se qualche
   * termosifone della griglia ne ha una: la stessa per tutte le carte. */
  const valvolaAlta = valvola
    ? Math.round(tra(11, Math.min(w * 0.085, h * 0.075), 18) * 1.3 + 4)
    : 0;
  const dentroAlto = h - sopra - margine - bordo - 4 - valvolaAlta;
  const dentroLargo = w - 2 * margine - bordo;
  const spazioNome = tra(3, h * 0.05, 16);
  const latoPieno = tra(40, Math.min(h * 0.54, w * 0.66), 190);
  const PER_LETTERA = 0.62;
  let corpo = tra(12, Math.min(w * 0.095, h * 0.086), 28);
  /* La parola piu' lunga non si spezza: il corpo scende finche' ci sta. */
  if (parola > 0) corpo = Math.min(corpo, dentroLargo / (parola * PER_LETTERA));
  const corpoPer = (righe) =>
    lunghezza > 0
      ? Math.min(corpo, (dentroLargo * righe * 0.9) / (lunghezza * PER_LETTERA))
      : corpo;
  const latoCon = (righe, c) => Math.min(latoPieno, dentroAlto - spazioNome - righe * c * 1.15);
  let righe = 1;
  let c = Math.max(10, corpoPer(1));
  /* Due righe quando il nome su una non ci sta, e l'icona resta un'icona. */
  if (corpoPer(1) < corpo || lunghezza * PER_LETTERA * c > dentroLargo) {
    const c2 = Math.max(10, corpoPer(2));
    if (latoCon(2, c2) >= Math.max(36, latoPieno * 0.6)) {
      righe = 2;
      c = c2;
    }
  }
  const lato = Math.max(24, latoCon(righe, c));
  /* Entra tutto: l'icona e' ancora un'icona e il nome si legge intero. */
  const entra = lato >= 36 && (righe === 2 || lunghezza * PER_LETTERA * c <= dentroLargo);
  return {
    lato: Math.floor(lato),
    corpo: Math.floor(c * 10) / 10,
    righe,
    sopra: Math.round(sopra),
    spazio: Math.round(spazioNome),
    valvola: valvolaAlta,
    entra,
  };
}

/**
 * L'altezza minima della griglia (larga `larga`, con `quante` stanze) in cui
 * icona e nome di ogni carta entrano (`testoDellaCartaRapida(...).entra`).
 * Sul pannello da quattro pollici, col Caldo e le sue voci sotto, le carte
 * sarebbero troppo basse: la griglia si allunga a questa misura e la pagina
 * scorre, invece di tagliare i nomi. `0` se gia' entra in `alta`.
 */
export function altezzaPerIlTesto(
  quante,
  larga,
  alta,
  spazio = 16,
  lunghezza = 0,
  parola = 0,
  valvola = false,
  scelta = null,
) {
  const entra = (h) => {
    const m = misureDellaGrigliaRapida(quante, larga, h, spazio, scelta);
    return !m || testoDellaCartaRapida(m.w, m.h, lunghezza, parola, valvola).entra;
  };
  if (entra(alta)) return 0;
  const massimo = Math.max(alta, 3 * 240);
  for (let h = Math.ceil(alta) + 4; h <= massimo; h += 4) if (entra(h)) return h;
  if (!scelta) return massimo;
  /* Con la griglia scelta le colonne non cambiano: quando la carta e' stretta
   * il nome non entra a nessuna altezza, e allungare la griglia lascerebbe
   * solo un vuoto sopra le carte. Si allunga fin dove la carta cresce ancora,
   * non oltre. */
  const piuAlta = misureDellaGrigliaRapida(quante, larga, massimo, spazio, scelta)?.h || 0;
  for (let h = Math.ceil(alta); h <= massimo; h += 4) {
    if ((misureDellaGrigliaRapida(quante, larga, h, spazio, scelta)?.h || 0) >= piuAlta)
      return h > alta ? h : 0;
  }
  return massimo;
}

export function misureDellaGrigliaRapida(quante, larga, alta, spazio = 16, scelta = null) {
  const gw = Number(larga) - RESPIRO;
  const gh = Number(alta) - RESPIRO;
  if (!(gw > 40) || !(gh > 40)) return null;
  const fissa = grigliaRapidaScelta(quante, scelta);
  const { colonne, righe } = fissa || disposizioneDelClimaRapido(quante, gw / gh);
  const cw = (gw - (colonne - 1) * spazio) / colonne;
  const ch = (gh - (righe - 1) * spazio) / righe;
  const alta1 = Math.min(ch, cw * CARTA_ALTA, Math.max(320, gh * 0.52));
  const larga1 = Math.min(cw, alta1 * CARTA_DISTESA, Math.max(400, gw * 0.46));
  const h = Math.max(0, Math.floor(alta1));
  const w = Math.max(0, Math.floor(larga1));
  /* Con la griglia scelta e piu' stanze dei posti, le righe in piu' stanno
   * sotto e la pagina scorre: `serve` e' quanto deve essere alta la griglia
   * per tenerle tutte, 0 se ci stanno. */
  const piene = fissa ? fissa.piene : righe;
  const serve = piene > righe ? piene * h + (piene - 1) * spazio + RESPIRO + 2 : 0;
  return { colonne, righe, w, h, serve };
}

/**
 * La griglia scelta per il Clima rapido («devi dare la possibilita' di
 * scegliere organizzazione tipo 3x3, 4x3, 2x2 come per tutte le altre
 * cose»): `scelta` sono colonne e righe della pagina (gia' girate per il
 * verso del pannello), `null` per la disposizione automatica di sempre.
 *
 * Le colonne sono quelle scelte, ma non piu' delle stanze: due stanze in una
 * griglia da quattro colonne stanno in due carte larghe, non in due strette
 * con due buchi. Le righe a schermo sono quelle scelte, ma non piu' di quelle
 * che servono: sei stanze in 3x3 riempiono due righe, con carte piu' alte.
 * Con piu' stanze dei posti, le altre vanno sotto (`piene`) e si scorre.
 */
export function grigliaRapidaScelta(quante, scelta) {
  const c = intero(scelta?.colonne, 0);
  const r = intero(scelta?.righe, 0);
  if (!c || !r) return null;
  const n = intero(quante, 1);
  const colonne = Math.min(c, n);
  const piene = Math.ceil(n / colonne);
  return { colonne, righe: Math.min(r, piene), piene };
}

export function soglieDelClimaRapido(quante) {
  const n = Math.min(intero(quante, 1), STANZE_DISPOSTE);
  const uguale = (x, y) => x.colonne === y.colonne && x.righe === y.righe;
  const tratti = [];
  let prima = disposizioneDelClimaRapido(n, RAPPORTO_MINIMO);
  let da = 0;
  let qui = RAPPORTO_MINIMO;
  while (qui < RAPPORTO_MASSIMO) {
    const dopo = qui * 1.01;
    const ora = disposizioneDelClimaRapido(n, dopo);
    if (!uguale(ora, prima)) {
      /* La soglia vera sta fra `qui` e `dopo`: la si stringe. */
      let basso = qui;
      let alto = dopo;
      for (let giro = 0; giro < 40; giro += 1) {
        const mezzo = (basso + alto) / 2;
        if (uguale(disposizioneDelClimaRapido(n, mezzo), prima)) basso = mezzo;
        else alto = mezzo;
      }
      const soglia = Math.round(alto * 100) / 100;
      tratti.push({ ...prima, da, fino: soglia });
      prima = ora;
      da = soglia;
    }
    qui = dopo;
  }
  tratti.push({ ...prima, da, fino: Infinity });
  return tratti;
}

/* ── il disegno della stanza ───────────────────────────────────────────── */

/* Il nome come si confronta: minuscolo, senza accenti, coi segni al posto
 * degli spazi. «Sala-da-Pranzo» e «sala da pranzo» sono la stessa cosa. */
function piatto(testo) {
  return ` ${String(testo ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;
}

/* Dall'icona della stanza: la prima che risponde. L'icona e' una scelta
 * fatta apposta, e vale piu' del nome: «Zona notte» col letto e' una camera. */
const DALL_ICONA = Object.freeze(
  [
    ["garage", "garage|car|motorbike|bicycle|tools|toolbox|hammer-wrench|warehouse"],
    [
      "taverna",
      "glass-wine|bottle-wine|barrel|glass-mug|beer|glass-cocktail|liquor|billiards|stairs-down",
    ],
    ["lavanderia", "washing-machine|tumble-dryer|iron|hanger"],
    [
      "bagno",
      "shower|bathtub|toilet|paper-roll|faucet|scale-bathroom|hair-dryer|hand-wash|toothbrush",
    ],
    [
      "cameretta",
      "teddy-bear|baby|human-child|toy-brick|puzzle|rocking-horse|account-child|bunk-bed",
    ],
    ["camera", "bed|sleep|power-sleep|wardrobe"],
    ["pranzo", "table-chair|table-furniture|silverware|food-fork-drink"],
    [
      "cucina",
      "stove|fridge|chef-hat|pot|kettle|microwave|toaster|countertop|food|coffee-maker|blender",
    ],
    [
      "studio",
      "desk|laptop|briefcase|bookshelf|book|monitor|desktop|chair-rolling|printer|school|library|notebook",
    ],
    ["ingresso", "door|coat-rack|key|shoe|doorbell|location-enter|home-import"],
    [
      "soggiorno",
      "sofa|couch|television|tv|armchair|seat|fireplace|lamp|floor-lamp|speaker|projector|theater|movie",
    ],
    ["casa", "home|house"],
  ].map(([disegno, nomi]) =>
    Object.freeze({
      disegno,
      parole: new RegExp(`^(?:mdi|hass|si):(?:${nomi})(?:-[a-z0-9-]+)?$`),
    }),
  ),
);

/* Dal nome, quando l'icona non c'e' o non dice niente. L'ordine conta, come
 * nel disegno automatico delle stanze (`disegno-automatico-della-stanza.js`):
 * il garage e la taverna prima di tutto («Taverna sotto il garage»), la
 * lavanderia prima del bagno, la cameretta prima della camera, la cucina prima
 * del pranzo («Cucina e pranzo» si cucina), il pranzo prima della sala («Sala
 * da pranzo» non e' il soggiorno), il soggiorno per ultimo perche' e' il nome
 * piu' largo. */
const DAL_NOME = Object.freeze(
  [
    ["garage", "garag|box|autorimess|rimessa|carport|posto auto"],
    ["taverna", "tavern|cantin|seminterrat|scantinat|interrat|cellar|basement|wine|hobby"],
    ["lavanderia", "lavanderi|laundry|utility|stirer"],
    ["bagno", "bagn|wc|toilet|toelett|servizi|doccia|antibagn|bath|bathroom|shower|restroom"],
    ["cameretta", "camerett|bimb|bambin|ragazz|figli|giochi|kid|nursery|children|playroom"],
    ["camera", "camer|letto|matrimonial|notte|ospit|dormitori|bedroom|bed|guest|master|sleeping"],
    ["cucina", "cucin|cottura|kitchen|kitchenette|cuisine"],
    ["pranzo", "pranz|tinell|dining"],
    ["studio", "studi|uffic|lavoro|office|study|workspace|scrivani|bibliotec|library"],
    [
      "ingresso",
      "ingress|corridoi|disimpegn|atrio|androne|entrata|hall|hallway|entrance|entry|foyer|corridor",
    ],
    [
      "soggiorno",
      "soggiorn|salott|salone|sala|living|lounge|tv|televisione|divan|family|relax|open space",
    ],
  ].map(([disegno, radici]) =>
    Object.freeze({ disegno, parole: new RegExp(`\\s(?:${radici})\\w*`) }),
  ),
);

/** I disegni della famiglia, nell'ordine in cui si mostrano nelle prove. */
export const DISEGNI_DELLE_STANZE = Object.freeze([
  "soggiorno",
  "cucina",
  "camera",
  "cameretta",
  "bagno",
  "studio",
  "ingresso",
  "pranzo",
  "lavanderia",
  "taverna",
  "garage",
  "casa",
]);

/**
 * Quale disegno per una stanza: `{ disegno, glifo }`.
 *
 * Prima l'icona della stanza, poi il suo nome (o quello dell'unita', quando
 * la stanza non c'e'). Se nessuno dei due risponde: un'icona scelta da chi ha
 * configurato, che qui non ha un disegno, resta la sua (`glifo`, e `disegno`
 * vuoto: il pannello la mette nel tondo al posto del disegno); senza icona,
 * la casetta.
 */
export function disegnoDellaStanzaAlMuro({ icona = "", nome = "" } = {}) {
  const i = String(icona ?? "")
    .trim()
    .toLowerCase();
  const dallIcona = i ? DALL_ICONA.find((r) => r.parole.test(i))?.disegno : "";
  if (dallIcona) return { disegno: dallIcona, glifo: "" };
  const n = piatto(nome);
  const dalNome = n.trim() ? DAL_NOME.find((r) => r.parole.test(n))?.disegno : "";
  if (dalNome) return { disegno: dalNome, glifo: "" };
  if (i) return { disegno: "", glifo: String(icona).trim() };
  return { disegno: "casa", glifo: "" };
}

/* ── i disegni ─────────────────────────────────────────────────────────── */

/* Le tinte della stoffa per stato: `t` la parte chiara, `s` quella in ombra.
 * Da spento un grigio azzurro morbido, che sta bene sul bianco e sul blu
 * notte; acceso, il ghiaccio del freddo o l'arancio del caldo — gli stessi
 * azzurri e rossi dei tasti accesi del pannello. */
const STOFFE = Object.freeze({
  spento: Object.freeze({ t: ["#eef2f6", "#c3cdd9"], s: ["#b7c3d1", "#7d8ea4"] }),
  freddo: Object.freeze({ t: ["#d6f1ff", "#5cc8f7"], s: ["#38bdf8", "#0369a1"] }),
  caldo: Object.freeze({ t: ["#ffe2c4", "#fb923c"], s: ["#f97316", "#b91c1c"] }),
});

/* Le sfumature fisse della famiglia: la luce viene da in alto a sinistra. */
const FISSE = Object.freeze({
  L: ["#f4d6a8", "#c48a52", 1, 1], // il legno
  D: ["#b98150", "#80502c", 0, 1], // il legno in ombra
  B: ["#ffffff", "#d3dce7", 0, 1], // il bianco: smalto, ceramica, lenzuola
  M: ["#e8edf3", "#94a3b8", 0, 1], // il metallo
  S: ["#475569", "#1e293b", 0, 1], // il nero: schermi, vetri spenti, gomme
  V: ["#f0f9ff", "#a5cdf0", 1, 1], // il vetro
  P: ["#a7f3c0", "#16a34a", 0, 1], // le foglie
  O: ["#fef3c7", "#f59e0b", 0, 1], // la luce: lampade e finestre
  F: ["#e9b885", "#a66533", 1, 1], // il pelo dell'orsetto
  C: ["#f0a07a", "#b4532a", 0, 1], // la terracotta
});

const sfumatura = (id, [da, a, x2 = 0, y2 = 1]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${da}"/><stop offset="1" stop-color="${a}"/></linearGradient>`;

const ombra = (cx, rx, cy = 57.5) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="2.4" fill="#0b1220" opacity=".16"/>`;
const luce = (d, opacita = 0.55, spessore = 1.6) =>
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${opacita}" stroke-width="${spessore}" stroke-linecap="round"/>`;

/* I disegni, su una griglia di 64x64. «@X» e' la sfumatura X: «@T» e «@U»
 * la stoffa (chiara e in ombra), le altre le fisse qui sopra. */
const DISEGNI = Object.freeze({
  /* Il divano: schienale, due cuscini, la seduta e i braccioli tondi. */
  soggiorno: `${ombra(32, 26)}
    <rect x="10" y="17" width="44" height="24" rx="7" fill="@U"/>
    <rect x="13.5" y="20.5" width="17.5" height="15" rx="5" fill="@T"/>
    <rect x="33" y="20.5" width="17.5" height="15" rx="5" fill="@T"/>
    ${luce("M17 24h10")}${luce("M36.5 24h10")}
    <rect x="37.5" y="26" width="10" height="9.5" rx="2.6" fill="@B" transform="rotate(-10 42.5 30.8)"/>
    <rect x="11" y="34" width="42" height="13" rx="4" fill="@T"/>
    ${luce("M16 37h32", 0.5)}
    <rect x="4.5" y="27" width="11.5" height="22" rx="5.75" fill="@U"/>
    <rect x="48" y="27" width="11.5" height="22" rx="5.75" fill="@U"/>
    ${luce("M8 31.5a3.2 3.2 0 0 1 4.5-1.6", 0.6)}${luce("M51.5 31.5a3.2 3.2 0 0 1 4.5-1.6", 0.6)}
    <rect x="8.5" y="48.5" width="3.6" height="7" rx="1.3" fill="@D"/>
    <rect x="51.9" y="48.5" width="3.6" height="7" rx="1.3" fill="@D"/>`,

  /* La cucina: il forno col vetro scuro, e sopra la pentola col coperchio. */
  cucina: `${ombra(32, 22)}
    <rect x="11.5" y="25" width="41" height="31" rx="4" fill="@B"/>
    <rect x="9.5" y="21.5" width="45" height="6" rx="2.2" fill="@M"/>
    <circle cx="18" cy="30.5" r="1.9" fill="#64748b"/><circle cx="24.5" cy="30.5" r="1.9" fill="#64748b"/>
    <circle cx="39.5" cy="30.5" r="1.9" fill="#64748b"/><circle cx="46" cy="30.5" r="1.9" fill="#64748b"/>
    <rect x="18" y="33.6" width="28" height="1.8" rx=".9" fill="#94a3b8"/>
    <rect x="16.5" y="37" width="31" height="15" rx="3" fill="@S"/>
    ${luce("M20 40.5h9", 0.3, 1.4)}
    <rect x="13" y="12.4" width="5.5" height="2.8" rx="1.4" fill="@U"/>
    <rect x="45.5" y="12.4" width="5.5" height="2.8" rx="1.4" fill="@U"/>
    <path d="M17.5 11h29v7.5a3 3 0 0 1-3 3h-23a3 3 0 0 1-3-3Z" fill="@T"/>
    <rect x="15.5" y="8" width="33" height="4" rx="2" fill="@U"/>
    <rect x="28.5" y="4.6" width="7" height="4" rx="1.8" fill="@U"/>
    ${luce("M21 14.5v4", 0.65)}`,

  /* La camera: testiera di legno, due cuscini, il lenzuolo rimboccato e la
   * coperta. */
  camera: `${ombra(32, 27)}
    <rect x="8.5" y="10" width="47" height="28" rx="6.5" fill="@L"/>
    <rect x="13" y="14" width="38" height="12" rx="4" fill="@D" opacity=".28"/>
    <rect x="12.5" y="22.5" width="17.5" height="9.5" rx="4.6" fill="@B"/>
    <rect x="34" y="22.5" width="17.5" height="9.5" rx="4.6" fill="@B"/>
    <rect x="5.5" y="30" width="53" height="17" rx="4.5" fill="@T"/>
    <rect x="5.5" y="30" width="53" height="5" rx="2.5" fill="@B"/>
    ${luce("M10 40h16", 0.5)}
    <path d="M5.5 43h53" stroke="@U" stroke-width="2.4" opacity=".6"/>
    <rect x="4.5" y="46" width="55" height="5" rx="2.2" fill="@D"/>
    <rect x="7.5" y="50" width="3.6" height="5.8" rx="1.2" fill="@D"/>
    <rect x="52.9" y="50" width="3.6" height="5.8" rx="1.2" fill="@D"/>`,

  /* La cameretta: l'orsetto, col fiocco al collo. */
  cameretta: `${ombra(32, 18)}
    <circle cx="19.5" cy="13" r="6" fill="@F"/><circle cx="44.5" cy="13" r="6" fill="@F"/>
    <circle cx="19.5" cy="13" r="3" fill="#f4cfa4"/><circle cx="44.5" cy="13" r="3" fill="#f4cfa4"/>
    <ellipse cx="32" cy="45" rx="14.5" ry="11.5" fill="@F"/>
    <ellipse cx="17.6" cy="42" rx="4.4" ry="7" transform="rotate(28 17.6 42)" fill="@F"/>
    <ellipse cx="46.4" cy="42" rx="4.4" ry="7" transform="rotate(-28 46.4 42)" fill="@F"/>
    <ellipse cx="32" cy="47.5" rx="8" ry="6.5" fill="#f4dcbc"/>
    <ellipse cx="22" cy="54" rx="5.6" ry="3.8" fill="@F"/><ellipse cx="42" cy="54" rx="5.6" ry="3.8" fill="@F"/>
    <ellipse cx="22" cy="54.4" rx="3" ry="2" fill="#f4cfa4"/><ellipse cx="42" cy="54.4" rx="3" ry="2" fill="#f4cfa4"/>
    <circle cx="32" cy="24" r="13.5" fill="@F"/>
    ${luce("M22.6 18a10.5 10.5 0 0 1 6.4-4.6", 0.5, 1.8)}
    <ellipse cx="32" cy="28.6" rx="6.6" ry="5" fill="#f7e3c8"/>
    <ellipse cx="32" cy="26.6" rx="2.5" ry="1.8" fill="#3f2a1c"/>
    <path d="M32 28.4v1.5m-2.4.5c1.3 1.1 3.5 1.1 4.8 0" stroke="#3f2a1c" stroke-width="1.1" fill="none" stroke-linecap="round"/>
    <circle cx="26.4" cy="21.6" r="1.8" fill="#2b1d14"/><circle cx="37.6" cy="21.6" r="1.8" fill="#2b1d14"/>
    <circle cx="27" cy="21" r=".6" fill="#fff"/><circle cx="38.2" cy="21" r=".6" fill="#fff"/>
    <path d="M32 37.4 24.6 33.4v8ZM32 37.4l7.4-4v8Z" fill="@T" stroke="@U" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="32" cy="37.4" r="2.3" fill="@U"/>`,

  /* Il bagno: la vasca sui piedini, la schiuma e la doccia. */
  bagno: `${ombra(32, 25)}
    <path d="M49.5 30V12.5a5 5 0 0 0-5-5H40" fill="none" stroke="@M" stroke-width="2.8" stroke-linecap="round"/>
    <rect x="33" y="8.4" width="10" height="3.6" rx="1.8" fill="#94a3b8"/>
    <path d="M35 15.5v2.2M38 16.5v2.2M41 15.5v2.2" stroke="#7cc4f2" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="15.5" cy="27" r="5" fill="@T"/><circle cx="23" cy="24.6" r="6.2" fill="@T"/>
    <circle cx="31" cy="27" r="4.6" fill="@T"/><circle cx="38.5" cy="26" r="5.2" fill="@T"/>
    <circle cx="21" cy="22" r="1.6" fill="#fff" opacity=".7"/><circle cx="37" cy="23.6" r="1.2" fill="#fff" opacity=".7"/>
    <path d="M7 30h50v6.5A13.5 13.5 0 0 1 43.5 50h-23A13.5 13.5 0 0 1 7 36.5Z" fill="@B"/>
    <rect x="5" y="28" width="54" height="5" rx="2.5" fill="#fff" stroke="#cbd5e1" stroke-width=".8"/>
    ${luce("M12 37.5c1 4.2 4 7.4 8 8.5", 0.9, 1.8)}
    <path d="M16 48.6 13.8 55h4.4l1.8-5.6ZM48 48.6 50.2 55h-4.4L44 49.4Z" fill="@M"/>`,

  /* Lo studio: la scrivania con la cassettiera, lo schermo acceso e la
   * lampada da tavolo. */
  studio: `${ombra(32, 26)}
    <rect x="21" y="9" width="31" height="22" rx="3" fill="@S"/>
    <rect x="23.2" y="11.2" width="26.6" height="17.6" rx="1.6" fill="@T"/>
    <path d="M27 16h12M27 20h18M27 24h9" stroke="#fff" stroke-opacity=".8" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M34.5 31h4l1 5h-6Z" fill="#64748b"/>
    <rect x="29.5" y="35" width="14" height="2" rx="1" fill="#64748b"/>
    <rect x="4.5" y="36.5" width="55" height="5" rx="2" fill="@L"/>
    <rect x="8" y="41" width="3.8" height="15" rx="1.3" fill="@D"/>
    <rect x="40" y="41" width="16.5" height="14.5" rx="2" fill="@L"/>
    <rect x="45.2" y="46.6" width="6" height="1.8" rx=".9" fill="@D"/>
    <ellipse cx="12" cy="36.2" rx="4.4" ry="1.4" fill="#475569"/>
    <path d="M12 35.4 9.6 24.6l6-7" fill="none" stroke="#475569" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12.8 13.6a6.2 6.2 0 0 1 9.4 7.4Z" fill="@O"/>
    <circle cx="18.6" cy="19.2" r="1.5" fill="#fffbeb"/>`,

  /* L'ingresso: la porta nel suo telaio, lo zerbino e la pianta. */
  ingresso: `${ombra(32, 24)}
    <rect x="14" y="5.5" width="35" height="51" rx="3" fill="@B"/>
    <rect x="18" y="9.5" width="27" height="47" rx="1.8" fill="@L"/>
    <rect x="21.5" y="13" width="20" height="15" rx="1.6" fill="@D" opacity=".3"/>
    <rect x="21.5" y="31.5" width="20" height="19" rx="1.6" fill="@D" opacity=".3"/>
    ${luce("M20 12.5v41", 0.35, 1.2)}
    <circle cx="40.5" cy="31.5" r="2" fill="#fbbf24" stroke="#b45309" stroke-width=".6"/>
    <rect x="12.5" y="53" width="38" height="5.2" rx="2.6" fill="@T"/>
    <path d="M17 55.6h29" stroke="@U" stroke-width="1.4" stroke-dasharray="2 2"/>
    <ellipse cx="52.6" cy="42" rx="2.5" ry="5.4" transform="rotate(-22 52.6 42)" fill="@P"/>
    <ellipse cx="57.2" cy="41.6" rx="2.5" ry="5.4" transform="rotate(22 57.2 41.6)" fill="@P"/>
    <ellipse cx="55" cy="39.6" rx="2.2" ry="5.6" fill="@P"/>
    <path d="M50.6 46.5h8.8l-1.3 9h-6.2Z" fill="@C"/>`,

  /* La sala da pranzo: il tavolo con la tovaglia, i piatti, il vaso coi
   * fiori e le due sedie. */
  pranzo: `${ombra(32, 27)}
    <rect x="4.5" y="19" width="4" height="36.5" rx="2" fill="@D"/>
    <rect x="4.5" y="35.5" width="12.5" height="3.6" rx="1.6" fill="@L"/>
    <rect x="14.2" y="38" width="2.6" height="17.5" rx="1" fill="@D"/>
    <rect x="55.5" y="19" width="4" height="36.5" rx="2" fill="@D"/>
    <rect x="47" y="35.5" width="12.5" height="3.6" rx="1.6" fill="@L"/>
    <rect x="47.2" y="38" width="2.6" height="17.5" rx="1" fill="@D"/>
    <rect x="21.5" y="38" width="3.4" height="17.5" rx="1.2" fill="@D"/>
    <rect x="39.1" y="38" width="3.4" height="17.5" rx="1.2" fill="@D"/>
    <path d="M12.5 29h39v9a2.5 2.5 0 0 1-2.5 2.5H15A2.5 2.5 0 0 1 12.5 38Z" fill="@T"/>
    <rect x="11.5" y="27" width="41" height="4" rx="2" fill="@T"/>
    <path d="M13 37.6h38" stroke="@U" stroke-width="1.6" opacity=".7"/>
    <ellipse cx="19.5" cy="27" rx="5" ry="1.4" fill="@B" stroke="#cbd5e1" stroke-width=".5"/>
    <ellipse cx="44.5" cy="27" rx="5" ry="1.4" fill="@B" stroke="#cbd5e1" stroke-width=".5"/>
    <path d="M32 20v-6M32 19l-4-5.5M32 19l4-5" stroke="#16a34a" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="32" cy="12.5" r="2.8" fill="#f472b6"/><circle cx="27.6" cy="13.4" r="2.5" fill="#fbbf24"/>
    <circle cx="36.4" cy="13.4" r="2.5" fill="#fb7185"/>
    <circle cx="32" cy="12.5" r=".9" fill="#fef3c7"/>
    <path d="M28.8 27.2h6.4l-.9-6.4a2 2 0 0 0-2-1.8h-.6a2 2 0 0 0-2 1.8Z" fill="@V" stroke="#93c5fd" stroke-width=".5"/>`,

  /* La lavanderia: la lavatrice, con l'acqua nell'oblo'. */
  lavanderia: `${ombra(32, 21)}
    <rect x="11.5" y="6" width="41" height="50" rx="5" fill="@B"/>
    <path d="M11.5 16h41" stroke="#cbd5e1" stroke-width="1.2"/>
    <circle cx="17" cy="11" r="1.3" fill="#94a3b8"/><circle cx="21.4" cy="11" r="1.3" fill="#94a3b8"/>
    <rect x="28.5" y="9" width="11" height="4" rx="1.2" fill="@S"/>
    <rect x="30.2" y="10.4" width="5.6" height="1.2" rx=".6" fill="@T"/>
    <circle cx="46" cy="11" r="2.6" fill="@M" stroke="#94a3b8" stroke-width=".5"/>
    <circle cx="32" cy="35.5" r="14" fill="@M"/>
    <circle cx="32" cy="35.5" r="11.2" fill="@S"/>
    <circle cx="32" cy="35.5" r="9.6" fill="@T"/>
    <path d="M22.5 36.5c3.2-2 6.4-2 9.5 0s6.3 2 9.5 0a9.6 9.6 0 0 1-19 0Z" fill="@U" opacity=".65"/>
    <circle cx="28" cy="40" r="1.4" fill="#fff" opacity=".8"/><circle cx="35" cy="41.6" r="1" fill="#fff" opacity=".8"/>
    <circle cx="37.6" cy="38.8" r=".8" fill="#fff" opacity=".8"/>
    ${luce("M25.4 30.6a8 8 0 0 1 6.2-3.6", 0.75, 1.8)}`,

  /* La taverna: la botte coi cerchi di ferro, e il calice di rosso. */
  taverna: `${ombra(30, 24)}
    <path d="M12 9h26q5.5 23.5 0 47H12q-5.5-23.5 0-47Z" fill="@L"/>
    <path d="M19.5 9.5q-2.2 23 0 46M25 9.2v46.6M30.5 9.5q2.2 23 0 46" fill="none" stroke="@D" stroke-width="1" opacity=".45"/>
    <rect x="9.6" y="15.5" width="30.8" height="3.4" rx="1.7" fill="#64748b"/>
    <rect x="9.6" y="46" width="30.8" height="3.4" rx="1.7" fill="#64748b"/>
    <rect x="8.4" y="27.5" width="33.2" height="10" rx="2.4" fill="@T"/>
    <path d="M12 32.5h26" stroke="@U" stroke-width="1.3" stroke-dasharray="3 2" opacity=".8"/>
    ${luce("M14 12q-2.6 10-1.6 20", 0.45, 1.6)}
    <path d="M44.5 27h13c0 7.4-2.8 11.4-6.5 11.4S44.5 34.4 44.5 27Z" fill="@V" opacity=".9"/>
    <path d="M45.2 31h11.6c-.6 4.4-2.8 6.6-5.8 6.6s-5.2-2.2-5.8-6.6Z" fill="#be123c"/>
    <rect x="50.2" y="38" width="1.6" height="14" rx=".8" fill="#cbd5e1"/>
    <ellipse cx="51" cy="53" rx="5" ry="1.5" fill="#cbd5e1"/>
    ${luce("M46.6 28.6q.2 4.6 2 7", 0.8, 1.2)}`,

  /* Il garage: l'auto vista davanti, sotto la tettoia. */
  garage: `${ombra(32, 25)}
    <path d="M5 22 32 7.5 59 22" fill="none" stroke="@M" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M19.6 23.6a3 3 0 0 1 2.7-1.8h19.4a3 3 0 0 1 2.7 1.8L49 33.5H15Z" fill="@U"/>
    <path d="M21.6 25.2h20.8l3 6.4H18.6Z" fill="@V"/>
    ${luce("M24 27h5", 0.8, 1.4)}
    <rect x="7.8" y="30.4" width="5" height="3" rx="1.4" fill="@U"/>
    <rect x="51.2" y="30.4" width="5" height="3" rx="1.4" fill="@U"/>
    <rect x="13" y="45" width="7.5" height="9.5" rx="2.2" fill="@S"/>
    <rect x="43.5" y="45" width="7.5" height="9.5" rx="2.2" fill="@S"/>
    <rect x="10" y="32" width="44" height="15" rx="5" fill="@T"/>
    ${luce("M15 35h34", 0.55)}
    <rect x="13.2" y="37.4" width="8.6" height="4.2" rx="2.1" fill="@O"/>
    <rect x="42.2" y="37.4" width="8.6" height="4.2" rx="2.1" fill="@O"/>
    <rect x="25" y="38" width="14" height="4" rx="1.6" fill="@S" opacity=".85"/>
    <rect x="11" y="44" width="42" height="3.4" rx="1.7" fill="#475569"/>`,

  /* La casa: quando la stanza non dice di essere altro. */
  casa: `${ombra(32, 23)}
    <rect x="41.5" y="10" width="5.5" height="11" rx="1" fill="@M"/>
    <path d="M13 27.5 32 13l19 14.5V56H13Z" fill="@B"/>
    <path d="M32 6 5.6 26.6l3.2 4L32 12.6l23.2 18 3.2-4Z" fill="@U"/>
    <rect x="17" y="33" width="8" height="8" rx="1.4" fill="@O"/>
    <rect x="39" y="33" width="8" height="8" rx="1.4" fill="@O"/>
    <path d="M21 33v8M17 37h8M43 33v8M39 37h8" stroke="#fff" stroke-width="1.1" opacity=".85"/>
    <rect x="27.5" y="40" width="9" height="16" rx="1.8" fill="@L"/>
    <circle cx="34.2" cy="48.5" r="1" fill="#fbbf24"/>
    ${luce("M15.5 30.5v22", 0.6, 1.3)}`,
});

const STATI = Object.freeze(["spento", "freddo", "caldo"]);
const ID_PULITO = /[^A-Za-z0-9_-]+/g;

/**
 * Il disegno di una stanza, pronto da mettere nel tondo del tasto: un `<svg>`
 * 64x64 che si allarga quanto il suo contenitore. `stato` e' «spento»,
 * «freddo» o «caldo»; `dove` rende suoi gli identificatori delle sfumature
 * (due tasti con lo stesso disegno in due stati non si rubano i colori).
 * Un disegno che non c'e' da' la stringa vuota.
 */
export function stanzaDisegnata(disegno, stato = "spento", dove = "") {
  const corpo = DISEGNI[disegno];
  if (!corpo) return "";
  const stoffa = STOFFE[STATI.includes(stato) ? stato : "spento"];
  const prefisso = `crs-${String(dove || disegno).replace(ID_PULITO, "-")}-`;
  const tinte = { ...FISSE, T: [...stoffa.t, 0, 1], U: [...stoffa.s, 0, 1] };
  const usate = [...new Set([...corpo.matchAll(/@([A-Z])\b/g)].map((m) => m[1]))];
  const defs = usate.map((chiave) => sfumatura(`${prefisso}${chiave}`, tinte[chiave])).join("");
  const dentro = corpo.replace(/@([A-Z])\b/g, (_tutto, chiave) => `url(#${prefisso}${chiave})`);
  return `<svg class="mu-cr-disegno" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs>${defs}</defs>${dentro.replace(/\n\s*/g, "")}</svg>`;
}
