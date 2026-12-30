/* Il Clima rapido sul pannello a muro: la griglia che si adatta allo schermo
 * e le stanze disegnate.
 *
 * «Adegua queste icone alla grandezza dello schermo che la visualizza e vedi
 * se solo per la plancia a muro le puoi fare piu' belle.» Qui si tengono
 * ferme le due decisioni del nucleo — quante colonne per quante stanze in
 * quale spazio, e quale disegno per quale stanza — e il modo in cui il
 * pannello le usa: i tasti dentro il contenitore che il foglio interroga, il
 * disegno nel tondo, la bolla col fiocco o con la fiamma da acceso.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

import {
  CARTA_DISTESA,
  CARTA_LARGA,
  DISEGNI_DELLE_STANZE,
  STANZE_DISPOSTE,
  disegnoDellaStanzaAlMuro,
  disposizioneDelClimaRapido,
  misureDellaGrigliaRapida,
  grigliaRapidaScelta,
  testoDellaCartaRapida,
  altezzaPerIlTesto,
  soglieDelClimaRapido,
  stanzaDisegnata,
} from "../src/core/il-clima-rapido-al-muro.js";

const sezione = await readFile(
  new URL("../src/sections/plancia-a-muro-section.js", import.meta.url),
  "utf8",
);
const disposta = (n, rapporto) => {
  const { colonne, righe } = disposizioneDelClimaRapido(n, rapporto);
  return `${colonne}x${righe}`;
};

/* ── la disposizione ───────────────────────────────────────────────────── */

test("le stanze si dispongono secondo quante sono e la forma dello spazio", () => {
  /* Una sola: una carta, comunque sia lo spazio. */
  assert.equal(disposta(1, 0.5), "1x1");
  assert.equal(disposta(1, 3), "1x1");
  /* Due: affiancate nello spazio largo, una sopra l'altra in quello alto. */
  assert.equal(disposta(2, 2), "2x1");
  assert.equal(disposta(2, 0.7), "1x2");
  /* Quattro: in fila sulla striscia del tablet in orizzontale, due per due
   * nello spazio quasi quadrato del tablet in piedi o del 4 pollici. */
  assert.equal(disposta(4, 2.6), "4x1");
  assert.equal(disposta(4, 1.3), "2x2");
  assert.equal(disposta(4, 0.9), "2x2");
  assert.equal(disposta(4, 0.4), "1x4");
  /* Sei: tre per due nel largo, due per tre nell'alto, tutte in fila solo
   * sulla striscia lunga. */
  assert.equal(disposta(6, 1.6), "3x2");
  assert.equal(disposta(6, 0.8), "2x3");
  assert.equal(disposta(6, 4), "6x1");
  /* Cinque: come sei, con un posto vuoto, non cinque in colonna. */
  assert.equal(disposta(5, 1.5), "3x2");
  assert.equal(disposta(5, 0.9), "2x3");
});

test("ogni disposizione ha posto per tutte, e nessuna ha una riga vuota", () => {
  for (let n = 1; n <= STANZE_DISPOSTE; n += 1)
    for (const rapporto of [0.2, 0.45, 0.7, 1, 1.33, 1.78, 2.4, 3.5, 6]) {
      const { colonne, righe } = disposizioneDelClimaRapido(n, rapporto);
      assert.ok(colonne * righe >= n, `${n} in ${colonne}x${righe}`);
      assert.ok(colonne * (righe - 1) < n, `${n} in ${colonne}x${righe}: una riga vuota`);
    }
  /* Valori strani: una stanza e lo spazio quadrato. */
  assert.deepEqual(disposizioneDelClimaRapido(0, Number.NaN), { colonne: 1, righe: 1 });
  assert.deepEqual(disposizioneDelClimaRapido("3", -2), { colonne: 2, righe: 2 });
});

test("le soglie coprono tutti i rapporti, in ordine, e dicono la stessa cosa del calcolo", () => {
  for (let n = 1; n <= STANZE_DISPOSTE; n += 1) {
    const tratti = soglieDelClimaRapido(n);
    assert.equal(tratti[0].da, 0);
    assert.equal(tratti.at(-1).fino, Infinity);
    for (let i = 1; i < tratti.length; i += 1) {
      assert.equal(tratti[i].da, tratti[i - 1].fino);
      assert.ok(tratti[i].da > tratti[i - 1].da);
      /* Poco dentro ogni tratto vale la sua disposizione. */
      const dentro = tratti[i].da * 1.02;
      assert.deepEqual(disposizioneDelClimaRapido(n, dentro), {
        colonne: tratti[i].colonne,
        righe: tratti[i].righe,
      });
    }
  }
  assert.deepEqual(
    soglieDelClimaRapido(4).map((t) => `${t.colonne}x${t.righe}`),
    ["1x4", "2x2", "4x1"],
  );
});

/* ── il disegno della stanza ───────────────────────────────────────────── */

test("il disegno viene dall'icona della stanza, poi dal nome, poi la casetta", () => {
  const da = (stanza) => disegnoDellaStanzaAlMuro(stanza).disegno;
  /* Le icone che si scelgono di piu'. */
  assert.equal(da({ icona: "mdi:sofa" }), "soggiorno");
  assert.equal(da({ icona: "mdi:sofa-outline" }), "soggiorno");
  assert.equal(da({ icona: "mdi:television" }), "soggiorno");
  assert.equal(da({ icona: "mdi:stove" }), "cucina");
  assert.equal(da({ icona: "mdi:fridge-outline" }), "cucina");
  assert.equal(da({ icona: "mdi:bed" }), "camera");
  assert.equal(da({ icona: "mdi:bed-king-outline" }), "camera");
  assert.equal(da({ icona: "mdi:teddy-bear" }), "cameretta");
  assert.equal(da({ icona: "mdi:baby-face-outline" }), "cameretta");
  assert.equal(da({ icona: "mdi:shower" }), "bagno");
  assert.equal(da({ icona: "mdi:bathtub-outline" }), "bagno");
  assert.equal(da({ icona: "mdi:desk" }), "studio");
  assert.equal(da({ icona: "mdi:door-open" }), "ingresso");
  assert.equal(da({ icona: "mdi:table-chair" }), "pranzo");
  assert.equal(da({ icona: "mdi:silverware-fork-knife" }), "pranzo");
  assert.equal(da({ icona: "mdi:washing-machine" }), "lavanderia");
  assert.equal(da({ icona: "mdi:glass-wine" }), "taverna");
  assert.equal(da({ icona: "mdi:garage" }), "garage");
  assert.equal(da({ icona: "mdi:home" }), "casa");
  /* L'icona vale piu' del nome: «Zona notte» col divano e' un soggiorno. */
  assert.equal(da({ icona: "mdi:sofa", nome: "Zona notte" }), "soggiorno");
  /* Senza icona, il nome, con l'ordine giusto. */
  assert.equal(da({ nome: "Salone" }), "soggiorno");
  assert.equal(da({ nome: "Sala da pranzo" }), "pranzo");
  assert.equal(da({ nome: "Cucina e pranzo" }), "cucina");
  assert.equal(da({ nome: "Camera da letto" }), "camera");
  assert.equal(da({ nome: "Cameretta dei bimbi" }), "cameretta");
  assert.equal(da({ nome: "Bagno camera" }), "bagno");
  assert.equal(da({ nome: "Taverna sotto il garage" }), "garage");
  assert.equal(da({ nome: "Tavernetta" }), "taverna");
  assert.equal(da({ nome: "Lavanderia" }), "lavanderia");
  assert.equal(da({ nome: "Ufficio" }), "studio");
  assert.equal(da({ nome: "Corridoio" }), "ingresso");
  assert.equal(da({ nome: "Clima camera" }), "camera");
  /* Un nome che non dice niente e nessuna icona: la casetta. */
  assert.equal(da({ nome: "Zona Pippo" }), "casa");
  assert.equal(da({}), "casa");
  /* Un'icona scelta che qui non ha disegno resta la sua. */
  assert.deepEqual(disegnoDellaStanzaAlMuro({ icona: "mdi:flower", nome: "Veranda" }), {
    disegno: "",
    glifo: "mdi:flower",
  });
});

test("ogni disegno esiste nei tre stati, con le sfumature sue e la stoffa dello stato", () => {
  for (const chiave of DISEGNI_DELLE_STANZE) {
    const spento = stanzaDisegnata(chiave, "spento", "x");
    assert.match(spento, /^<svg class="mu-cr-disegno" viewBox="0 0 64 64"/, chiave);
    /* Ogni riferimento risponde a una sfumatura dichiarata nello stesso disegno. */
    const dichiarate = new Set([...spento.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
    for (const [, id] of spento.matchAll(/url\(#([^)]+)\)/g))
      assert.ok(dichiarate.has(id), `${chiave}: ${id} non dichiarata`);
    assert.doesNotMatch(spento, /@[A-Z]/, chiave);
    /* La stoffa cambia con lo stato. */
    const freddo = stanzaDisegnata(chiave, "freddo", "x");
    const caldo = stanzaDisegnata(chiave, "caldo", "x");
    assert.notEqual(freddo, spento, chiave);
    assert.notEqual(caldo, freddo, chiave);
  }
  assert.match(stanzaDisegnata("soggiorno", "freddo", "a"), /#5cc8f7/);
  assert.match(stanzaDisegnata("soggiorno", "caldo", "a"), /#fb923c/);
  /* Due posti, due nomi: i colori non si rubano. */
  assert.match(stanzaDisegnata("camera", "spento", "climate.uno"), /id="crs-climate-uno-T"/);
  assert.equal(stanzaDisegnata("piscina"), "");
});

/* ── il pannello ───────────────────────────────────────────────────────── */

test("il pannello mette i tasti nel contenitore e chiede la disposizione al foglio", () => {
  assert.match(
    sezione,
    /<div class="mu-cr-griglia \$\{quante\}"\$\{[^]*?<div class="mu-cr-tasti"\$\{\s*stileRapido \? ` style="\$\{stileRapido\}" data-nome=/,
  );
  assert.match(
    sezione,
    /unita\.length <= STANZE_DISPOSTE\s*\? `mu-cr-n\$\{unita\.length\}`\s*: grigliaRapida\.scelta\s*\? `mu-cr-n\$\{STANZE_DISPOSTE\}`\s*: "mu-cr-tante"/,
  );
  assert.match(sezione, /container:mu-cr \/ size/);
  assert.match(sezione, /@container mu-cr \$\{domanda\}/);
  /* La carta non e' un contenitore: sugli NSPanel la faceva grande zero. */
  assert.doesNotMatch(sezione, /\.mu-cr-tasto\{container-type:size;/);
  /* Lo spazio della griglia lo misura il pannello, in pixel. */
  assert.match(
    sezione,
    /--col:\$\{m\.colonne\};--rig:\$\{m\.righe\};--w:\$\{m\.w\}px;--h:\$\{m\.h\}px/,
  );
  /* Nella pagina che si vede: con le pagine tenute pronte e' il suo strato. */
  assert.match(sezione, /misuraLaGrigliaRapida\(vista\);/);
  /* Icona, nome e gradi crescono con la carta. */
  assert.match(
    sezione,
    /\.mu-cr-icona\{--lato:var\(--lato-js,clamp\(40px,min\(calc\(var\(--h\) \* \.54\),calc\(var\(--w\) \* \.66\)\),190px\)/,
  );
  assert.match(
    sezione,
    /\.mu-cr-nome\{margin-top:var\(--mnome-js,clamp\([^}]*font-size:var\(--fnome-js,clamp\(12px,/,
  );
  /* Solo sul muro: il popup della plancia non sa dei disegni. */
  assert.match(sezione, /stanzaDisegnata\(scelta\.disegno, stato, `cr-\$\{id\}`\)/);
});

test("le misure dei tasti in pixel: le stesse dappertutto, anche dove il foglio di stile sbaglia", () => {
  /* Il 120 col Caldo e le sue voci sotto: nove stanze in 728x150. */
  const largo = misureDellaGrigliaRapida(9, 728, 150, 16);
  assert.ok(largo.colonne * largo.righe >= 9);
  assert.ok(largo.w > 40 && largo.h > 40, JSON.stringify(largo));
  /* Le carte stanno nello spazio: in larghezza e in altezza. */
  assert.ok(largo.colonne * largo.w + (largo.colonne - 1) * 16 <= 728);
  assert.ok(largo.righe * largo.h + (largo.righe - 1) * 16 <= 150);
  /* Quattro stanze sul 86: tutte dentro, non un punto. */
  const piccolo = misureDellaGrigliaRapida(4, 452, 250, 10);
  assert.ok(piccolo.w > 80 && piccolo.h > 80, JSON.stringify(piccolo));
  assert.ok(piccolo.righe * piccolo.h + (piccolo.righe - 1) * 10 <= 250);
  /* Sul 120 (compatto, spazio 10): la riga piena non arriva al pixel dello
   * spazio misurato, che il browser arrotonda. Se ci arrivasse, l'ultima
   * carta andrebbe a capo e le righe uscirebbero dalla griglia. */
  for (const [larga, alta] of [
    [728, 150],
    [727, 150],
    [452, 120],
    [1000, 200],
  ]) {
    for (let quante = 1; quante <= 12; quante += 1) {
      const m = misureDellaGrigliaRapida(quante, larga, alta, 10);
      assert.ok(
        m.colonne * m.w + (m.colonne - 1) * 10 <= larga - 1,
        JSON.stringify({ quante, larga, m }),
      );
      assert.ok(
        m.righe * m.h + (m.righe - 1) * 10 <= alta - 1,
        JSON.stringify({ quante, alta, m }),
      );
    }
  }
  /* Lo spazio che non si sa: niente misure, vale il foglio di stile. */
  assert.equal(misureDellaGrigliaRapida(4, 0, 0), null);
});

test("le carte riempiono la riga: il Caldo arriva ai bordi come il Freddo", () => {
  /* «Caldo: le card non si adattano a tutta grandezza come Freddo.» Il
   * pannello da sette pollici: sei termosifoni su due righe lasciavano
   * settantadue pixel vuoti per parte, e le quattro stanze del Freddo no. */
  const vuoto = (m, larga, spazio) => larga - (m.colonne * m.w + (m.colonne - 1) * spazio);
  for (const [larga, alta, spazio] of [
    [991, 379, 16],
    [777, 282, 16],
    [1236, 505, 16],
  ]) {
    const caldo = misureDellaGrigliaRapida(6, larga, alta, spazio);
    assert.deepEqual([caldo.colonne, caldo.righe], [3, 2]);
    assert.ok(vuoto(caldo, larga, spazio) <= 6, JSON.stringify({ larga, alta, caldo }));
    const freddo = misureDellaGrigliaRapida(4, larga, alta, spazio);
    assert.ok(vuoto(freddo, larga, spazio) <= 6, JSON.stringify({ larga, alta, freddo }));
  }
  /* Quattro stanze sul pannello quadrato, due per due: anche loro. */
  const quadrato = misureDellaGrigliaRapida(4, 457, 269, 10);
  assert.deepEqual([quadrato.colonne, quadrato.righe], [2, 2]);
  assert.ok(vuoto(quadrato, 457, 10) <= 6, JSON.stringify(quadrato));
  /* La disposizione non cambia: colonne e righe si scelgono come prima, con
   * la carta larga al piu' una volta e mezza; e' dopo che si distende. */
  assert.equal(CARTA_LARGA, 1.5);
  assert.ok(CARTA_DISTESA > CARTA_LARGA);
  for (let quante = 1; quante <= 12; quante += 1) {
    for (const [larga, alta] of [
      [991, 379],
      [457, 269],
      [567, 740],
      [1236, 505],
    ]) {
      const m = misureDellaGrigliaRapida(quante, larga, alta, 16);
      assert.deepEqual(
        { colonne: m.colonne, righe: m.righe },
        disposizioneDelClimaRapido(quante, (larga - 4) / (alta - 4)),
      );
      /* E una carta resta una carta, non una striscia. */
      assert.ok(m.w <= m.h * CARTA_DISTESA + 1, JSON.stringify({ quante, larga, alta, m }));
    }
  }
  /* Una riga sola, bassissima e larghissima: li' la carta si ferma. */
  const striscia = misureDellaGrigliaRapida(2, 1000, 120, 16);
  assert.ok(striscia.w <= striscia.h * CARTA_DISTESA + 1);
  assert.ok(vuoto(striscia, 1000, 16) > 100);
  /* Il foglio di stile, che vale finche' la misura non c'e', dice lo stesso. */
  assert.match(
    sezione,
    /--w:min\(var\(--cw\),calc\(var\(--h\) \* \$\{CARTA_DISTESA\}\),max\(400px,46cqw\)\);/,
  );
});

test("il nome della stanza entra intero nella carta, e i gradi non vanno sopra l'icona", () => {
  /* Il 120 col Caldo: sei carte 112x129, «Termostato zona giorno». */
  const t = testoDellaCartaRapida(112, 129, 22, 10);
  assert.equal(t.righe, 2);
  assert.ok(t.entra, JSON.stringify(t));
  assert.ok(t.lato >= 36 && t.corpo >= 10, JSON.stringify(t));
  /* Icona, spazio e due righe stanno sotto la fascia dei gradi. */
  assert.ok(
    t.sopra + t.lato + t.spazio + 2 * t.corpo * 1.15 <= 129 - 129 * 0.07 - 4,
    JSON.stringify(t),
  );
  /* Un nome corto resta su una riga, con l'icona grande. */
  const corto = testoDellaCartaRapida(112, 129, 5, 5);
  assert.equal(corto.righe, 1);
  assert.ok(corto.lato > t.lato);
  /* La parola lunga non si spezza: il corpo scende finche' ci sta. */
  const lunga = testoDellaCartaRapida(112, 129, 14, 14);
  assert.ok(lunga.corpo < testoDellaCartaRapida(112, 129, 6, 6).corpo, JSON.stringify(lunga));
  assert.ok(14 * 0.62 * lunga.corpo <= 112 - 2 * 129 * 0.07 - 4 + 0.01, JSON.stringify(lunga));
});

test("sul pannello piccolo la griglia si allunga invece di tagliare i nomi", () => {
  /* L'86 col Caldo: sei stanze in 452x150, carte troppo basse. */
  const serve = altezzaPerIlTesto(6, 452, 150, 10, 22, 10);
  assert.ok(serve > 150, String(serve));
  const m = misureDellaGrigliaRapida(6, 452, serve, 10);
  assert.ok(testoDellaCartaRapida(m.w, m.h, 22, 10).entra);
  /* Dove c'e' posto, niente da allungare. */
  assert.equal(altezzaPerIlTesto(6, 728, 150, 10, 22, 10), 0);
});

test("la valvola del termosifone ha la sua riga, e il nome entra lo stesso", () => {
  const senza = testoDellaCartaRapida(137, 113, 22, 10);
  const con = testoDellaCartaRapida(137, 113, 22, 10, true);
  assert.equal(senza.valvola, 0);
  assert.ok(con.valvola > 10, JSON.stringify(con));
  /* La riga si prende dall'icona, non dal nome. */
  assert.ok(con.lato < senza.lato);
  assert.ok(
    con.sopra + con.lato + con.spazio + con.righe * con.corpo * 1.15 + con.valvola <=
      113 - 113 * 0.07 - 4,
  );
  /* Sul muro e nel popup: barretta e numero, e il tocco resta quello di prima. */
  assert.match(sezione, /function rigaDellaValvola\(valvola, finestra = false\)/);
  assert.match(
    sezione,
    /<span class="mu-cr-nome">\$\{esc\(nome\)\}<\/span>\$\{rigaDellaValvola\(valvola, finestra\)\}/,
  );
  assert.match(sezione, /data-mu-fa="clima-rapido" data-mu-entita=/);
});

test("la griglia del Clima rapido si sceglie: 2x2, 3x3, 4x3 come le altre pagine", () => {
  /* Automatica: null, la disposizione di sempre. */
  assert.equal(grigliaRapidaScelta(6, null), null);
  /* Sei stanze in 3x3: tre per riga, due righe piene a schermo. */
  assert.deepEqual(grigliaRapidaScelta(6, { colonne: 3, righe: 3 }), {
    colonne: 3,
    righe: 2,
    piene: 2,
  });
  /* In 4x3: quattro sopra e due sotto. */
  assert.deepEqual(grigliaRapidaScelta(6, { colonne: 4, righe: 3 }), {
    colonne: 4,
    righe: 2,
    piene: 2,
  });
  /* In 2x2: due per riga, due righe a schermo, la terza scorre. */
  assert.deepEqual(grigliaRapidaScelta(6, { colonne: 2, righe: 2 }), {
    colonne: 2,
    righe: 2,
    piene: 3,
  });
  /* Due stanze in 4x3: due carte larghe, non quattro posti con due buchi. */
  assert.deepEqual(grigliaRapidaScelta(2, { colonne: 4, righe: 3 }), {
    colonne: 2,
    righe: 1,
    piene: 1,
  });

  /* Sul 120 (890 di larghezza), le sei stanze nella 3x3 scelta: tre colonne. */
  const tre = misureDellaGrigliaRapida(6, 860, 300, 16, { colonne: 3, righe: 3 });
  assert.equal(tre.colonne, 3);
  assert.equal(tre.righe, 2);
  assert.equal(tre.serve, 0);
  assert.ok(3 * tre.w + 2 * 16 <= 860 - 1, JSON.stringify(tre));
  assert.ok(2 * tre.h + 16 <= 300 - 1, JSON.stringify(tre));
  /* Automatica, le stesse sei: sei in fila, come prima. */
  const auto = misureDellaGrigliaRapida(6, 860, 300, 16);
  assert.equal(auto.colonne, disposizioneDelClimaRapido(6, 858 / 298).colonne);
  /* 2x2: due righe a schermo, la griglia si allunga per la terza. */
  const due = misureDellaGrigliaRapida(6, 860, 300, 16, { colonne: 2, righe: 2 });
  assert.equal(due.colonne, 2);
  assert.equal(due.righe, 2);
  assert.ok(due.serve >= 3 * due.h + 2 * 16, JSON.stringify(due));
});

test("la griglia scelta per il Clima rapido arriva al pannello e si sceglie nella console", async () => {
  const { paginaPulita } = await import("../src/core/plancia-a-muro.js");
  assert.equal(paginaPulita({ modello: "clima", vista: "rapido" }).grigliaRapida, 0);
  assert.equal(
    paginaPulita({ modello: "clima", vista: "rapido", grigliaRapida: 9 }).grigliaRapida,
    9,
  );
  assert.equal(
    paginaPulita({ modello: "clima", vista: "rapido", grigliaRapida: "12" }).grigliaRapida,
    12,
  );
  assert.equal(
    paginaPulita({ modello: "clima", vista: "rapido", grigliaRapida: 7 }).grigliaRapida,
    0,
  );
  /* Il pannello la legge dalla pagina, girata e al massimo 3x3 sul piccolo. */
  assert.match(sezione, /grigliaRapida\.scelta = sceltaDellaGrigliaRapida\(pagina\)/);
  assert.match(
    sezione,
    /misureDellaGrigliaRapida\(quante, gw, gh, SPAZIO_FRA_I_TASTI\(\), grigliaRapida\.scelta\)/,
  );
  const editor = await readFile(
    new URL("../src/sections/plancia-a-muro-editor-section.js", import.meta.url),
    "utf8",
  );
  assert.match(editor, /scelte\(`\$\{via\}\.grigliaRapida`/);
});
