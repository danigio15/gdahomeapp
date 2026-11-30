/* La barra del riavvio, nella console.
 *
 * Il ponte manda solo la fase, i secondi e il percento
 * (`il-riavvio-del-pannello.js`); le parole, nelle due lingue, le mette la
 * console. Qui i pezzi di `console.js` che disegnano la barra girano da soli,
 * su una pagina finta: per ogni fase si guarda cosa c'e' scritto, in italiano
 * e in inglese, quanto e' piena e di che colore e', e che la scheda del
 * pannello, la mattonella della Casa e il passo «Riavvio» dell'installazione
 * la usino. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const QUI = dirname(fileURLToPath(import.meta.url));
const sorgente = readFileSync(join(QUI, "..", "console", "console.js"), "utf8");

/* Una pagina finta che basta a questi pezzi. */
function elemento(tag) {
  const el = {
    tag,
    figli: [],
    attr: {},
    style: {},
    className: "",
    textContent: "",
    classList: {
      add: (c) => (el.className = `${el.className} ${c}`.trim()),
    },
    setAttribute: (k, v) => (el.attr[k] = String(v)),
    appendChild: (f) => (el.figli.push(f), f),
  };
  return el;
}
const pagina = { createElement: elemento };

function tutti(el, cond, fuori = []) {
  if (cond(el)) fuori.push(el);
  for (const f of el.figli) tutti(f, cond, fuori);
  return fuori;
}
const perClasse = (el, c) => tutti(el, (e) => e.className.split(" ").includes(c));
const testi = (el) => tutti(el, (e) => e.textContent).map((e) => e.textContent);

function iPezzi(lingua) {
  const da = sorgente.indexOf("var FASI_DEL_RIAVVIO");
  const a = sorgente.indexOf("/* La mattonella della Casa");
  assert.ok(da > 0 && a > da, "i pezzi della barra del riavvio in console.js");
  const due = (it, en) => (lingua === "en" ? en : it);
  return new Function(
    "vediPagina",
    "due",
    `${sorgente.slice(da, a)}; return { laBarraDelRiavvio, cosaFaIlRiavvio, comeVaIlRiavvio };`,
  )(pagina, due);
}

const base = {
  confini: [0, 10, 54, 100],
  stima: { spento: 5, android: 27, tornato: 50 },
  stimaDelPannello: false,
  durate: { spento: null, android: null, tornato: null },
  ferma: "",
  errore: "",
  passo: null,
};

test("ogni fase si legge, nelle due lingue, con la barra al punto giusto", () => {
  const it = iPezzi("it");
  const en = iPezzi("en");

  const spegne = { ...base, fase: "spegne", secondi: 2, secondiDellaFase: 2, percento: 4 };
  const b1 = it.laBarraDelRiavvio(spegne);
  assert.equal(b1.attr["data-fase"], "spegne");
  assert.ok(testi(b1).includes("Si spegne…"));
  assert.ok(testi(b1).includes("2 s · di solito circa 50 s"));
  assert.equal(en.cosaFaIlRiavvio(spegne), "Switching off…");

  const android = {
    ...base,
    fase: "android",
    secondi: 16,
    secondiDellaFase: 13,
    percento: 32,
    durate: { spento: 3, android: null, tornato: null },
  };
  const b2 = it.laBarraDelRiavvio(android);
  const tratti = perClasse(b2, "tratto").map((t) => t.figli[0].style.width);
  assert.equal(tratti[0], "100%");
  assert.equal(tratti[2], "0%");
  assert.ok(Number.parseFloat(tratti[1]) > 40 && Number.parseFloat(tratti[1]) < 60, tratti[1]);
  const fasi = tutti(b2, (e) => e.tag === "li").map((e) => e.attr["data-stato"]);
  assert.deepEqual(fasi, ["fatto", "adesso", "dopo"]);
  assert.ok(testi(b2).includes("a 3 s"));
  assert.ok(testi(b2).includes("Android si accende…"));
  assert.equal(en.cosaFaIlRiavvio(android), "Android starts…");

  const app = { ...android, fase: "app", percento: 70, stimaDelPannello: true };
  assert.equal(it.cosaFaIlRiavvio(app), "GdAHome si apre…");
  assert.match(it.comeVaIlRiavvio(app), /l'ultima volta 50 s/);
  assert.match(en.comeVaIlRiavvio(app), /last time 50 s/);

  const tornato = {
    ...base,
    fase: "tornato",
    secondi: 47,
    percento: 100,
    durate: { spento: 3, android: 24, tornato: 47 },
  };
  const b4 = it.laBarraDelRiavvio(tornato);
  assert.ok(testi(b4).includes("Il pannello è tornato in 47 s"));
  assert.ok(
    testi(b4).includes("spento in 3 s · Android pronto in 24 s · GdAHome nella casa in 47 s"),
  );
  assert.equal(en.cosaFaIlRiavvio(tornato), "The panel is back in 47 s");
  assert.deepEqual(
    perClasse(b4, "tratto").map((t) => t.figli[0].style.width),
    ["100%", "100%", "100%"],
  );
});

test("una fase che non arriva: dove si e' fermata, cosa fare, giallo o rosso", () => {
  const it = iPezzi("it");
  const en = iPezzi("en");
  const fermo = (ferma) => ({
    ...base,
    fase: "fermo",
    ferma,
    secondi: 190,
    percento: 50,
    errore: ferma === "spegne" ? "Il pannello non risponde." : "",
    durate: { spento: 3, android: ferma === "app" ? 25 : null, tornato: null },
  });
  const android = it.laBarraDelRiavvio(fermo("android"));
  assert.equal(android.attr["data-gravita"], "male");
  assert.ok(testi(android).includes("Android non risponde ancora"));
  assert.ok(testi(android).some((t) => /controlla che il pannello sia acceso/.test(t)));
  assert.deepEqual(
    tutti(android, (e) => e.tag === "li").map((e) => e.attr["data-stato"]),
    ["fatto", "male", "dopo"],
  );
  assert.match(en.comeVaIlRiavvio(fermo("android")), /check that the panel is on/);

  const app = it.laBarraDelRiavvio(fermo("app"));
  assert.equal(app.attr["data-gravita"], "giallo");
  assert.ok(testi(app).includes("GdAHome non si è ricollegato"));
  assert.equal(en.cosaFaIlRiavvio(fermo("app")), "GdAHome didn't reconnect");

  /* Il perche' detto dal ponte, quando il pannello non si spegne. */
  assert.equal(it.comeVaIlRiavvio(fermo("spegne")), "Il pannello non risponde.");
  assert.match(en.comeVaIlRiavvio(fermo("spegne")), /unplug it/);
});

test("la barra sta nella scheda, nella mattonella e nel passo del riavvio dell'installazione", () => {
  const pezzo = (da, lungo = 4000) =>
    sorgente.slice(sorgente.indexOf(da), sorgente.indexOf(da) + lungo);
  /* Nell'elenco: il riavvio del tasto e' solo la sua barra; quello finito
   * resta finche' l'add-on lo tiene a schermo. */
  assert.match(
    sorgente,
    /if \(riavvio && \(uno\.lavoro\.tipo === "riavvio" \|\| !alLavoro\)\)\s+nome\.appendChild\(laBarraDelRiavvio\(riavvio\)\)/,
  );
  /* Nel passo dell'installazione indicato dal ponte. */
  assert.match(pezzo("function iPassi"), /lavoro\.riavvio\.passo === indice/);
  /* Nella mattonella, con la barretta. */
  const mattonella = pezzo("function disegnaLaMattonellaDeiPannelli", 3000);
  assert.match(mattonella, /riepilogo-pannelli-barra/);
  assert.match(mattonella, /cosaFaIlRiavvio\(r\)/);
  const pagina = readFileSync(join(QUI, "..", "console", "index.html"), "utf8");
  assert.match(pagina, /id="riepilogo-pannelli-barra"/);
  /* «Riavvia» non dice piu' «torna fra un paio di minuti»: lo dice la barra. */
  assert.doesNotMatch(sorgente, /si sta riavviando: torna fra un paio di minuti/);
});
