/* Le zone della Sicurezza in tessere.
 *
 * «Nella sezione sicurezza voglio qualcosa di più bello con tutte le zone.»
 * Il riquadro «Zone e ingressi» dice in alto come sta la casa (il giudizio, la
 * barra, i numeri), poi una tessera per sensore: il nome senza il pezzo che
 * tutti hanno in comune, lo stato in parole, quelle da guardare per prime. Le
 * linguette lasciano guardare solo le zone o solo gli ingressi.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { ingressiDellaCentrale } from "../src/core/le-zone-della-centrale.js";
import {
  anelloDelleZone,
  prefissoComune,
  riquadroDelleZone,
  scegliIlFiltroDelleZone,
} from "../src/sections/security-showcase-section.js";

const PAROLE = {
  zoneTitolo: "Zone e ingressi",
  zone: "Zone",
  ingressi: "Ingressi",
  zoneSommario: () => "",
  ingressiSommario: () => "",
};

const ZONE = [
  {
    entity: "binary_sensor.tp42_ufficio",
    name: "Tecnoalarm TP42 Ufficio",
    stato: "libero",
    glifo: "motion",
  },
  {
    entity: "binary_sensor.tp42_barriera",
    name: "Tecnoalarm TP42 Barriera esterna",
    stato: "",
    glifo: "motion",
  },
  {
    entity: "binary_sensor.tp42_volum_sala",
    name: "Tecnoalarm TP42 Volum. sala",
    stato: "attivo",
    glifo: "motion",
  },
];
const INGRESSI = [
  {
    entity: "binary_sensor.tp42_porta",
    name: "Tecnoalarm TP42 Porta ingresso",
    stato: "chiuso",
    glifo: "door",
  },
  {
    entity: "binary_sensor.tp42_finestra_bagno",
    name: "Tecnoalarm TP42 Finestra bagno",
    stato: "chiuso",
    glifo: "window",
    escluso: "escluso",
  },
  {
    entity: "binary_sensor.tp42_finestra_cucina",
    name: "Tecnoalarm TP42 Finestra cucina",
    stato: "aperto",
    glifo: "window",
  },
];

/* Le tessere una per una, nell'ordine in cui si vedono. */
function tessere(html) {
  return html
    .split('<span class="dm-sec-zona"')
    .slice(1)
    .map((pezzo) => ({
      nome: (pezzo.match(/<b>([^<]*)<\/b>/) || [])[1] || "",
      stato: (pezzo.match(/data-stato="([^"]*)"/) || [])[1] || "",
      html: pezzo,
    }));
}

test("il nome che tutti hanno davanti si dice una volta sola", () => {
  assert.equal(
    prefissoComune(["Tecnoalarm TP42 Ufficio", "Tecnoalarm TP42 Volum. sala"]),
    "Tecnoalarm TP42",
  );
  /* A parole intere, e a ognuno ne resta almeno una. */
  assert.equal(prefissoComune(["Finestra bagno", "Finestra"]), "");
  assert.equal(prefissoComune(["Finestra bagno", "Finestra cucina"]), "Finestra");
  assert.equal(prefissoComune(["Salotto", "Salone"]), "");
  assert.equal(prefissoComune(["Solo uno"]), "");

  const html = riquadroDelleZone(ZONE, INGRESSI, PAROLE, { filtro: "tutti" });
  const nomi = tessere(html).map((t) => t.nome);
  assert.ok(
    nomi.every((nome) => !nome.startsWith("Tecnoalarm")),
    nomi.join(", "),
  );
  assert.match(html, /Tecnoalarm TP42 · 6 sensori/);
});

test("il nome scritto nel Config prende il posto di quello di Home Assistant", () => {
  const html = riquadroDelleZone(ZONE, INGRESSI, PAROLE, {
    filtro: "tutti",
    nomeScelto: "Antifurto di casa",
  });
  assert.match(html, /Antifurto di casa · 6 sensori/);
  assert.doesNotMatch(html, /Tecnoalarm TP42 ·/);
  /* Vuoto vuol dire «quello di Home Assistant». */
  const senza = riquadroDelleZone(ZONE, INGRESSI, PAROLE, { filtro: "tutti", nomeScelto: "  " });
  assert.match(senza, /Tecnoalarm TP42 · 6 sensori/);
});

test("in alto l'anello, il giudizio e i bollini; le tessere da guardare vengono prima", () => {
  const html = riquadroDelleZone(ZONE, INGRESSI, PAROLE, { filtro: "tutti" });
  assert.match(html, /class="dm-sec-zone-giudizio" data-stato="allarme">2 da guardare</);
  assert.match(html, /class="dm-sec-zone-bollino" data-stato="allarme"><b>2<\/b> da guardare/);
  assert.match(html, /class="dm-sec-zone-bollino" data-stato="quiete"><b>3<\/b> a posto/);
  assert.match(html, /class="dm-sec-zone-bollino" data-stato="muta"><b>1<\/b> non risponde/);
  assert.match(html, /class="dm-sec-zone-bollino" data-stato="escluso"><b>1<\/b> escluso/);
  assert.match(html, /<div class="dm-sec-anello">/);

  const viste = tessere(html);
  assert.deepEqual(
    viste.map((t) => `${t.nome}:${t.stato}`),
    [
      "Volum. sala:allarme",
      "Barriera esterna:muta",
      "Ufficio:quiete",
      "Finestra cucina:allarme",
      "Porta ingresso:quiete",
      "Finestra bagno:quiete",
    ],
  );
  /* Lo stato in parole, e la spia solo su chi va guardato. */
  const per = Object.fromEntries(viste.map((t) => [t.nome, t.html]));
  assert.match(per["Volum. sala"], /<strong>In allarme<\/strong>/);
  assert.match(per["Volum. sala"], /dm-sec-zona-led/);
  assert.match(per["Barriera esterna"], /<strong>Non risponde<\/strong>/);
  assert.doesNotMatch(per.Ufficio, /dm-sec-zona-led/);
  assert.match(per["Finestra cucina"], /<strong>Aperto<\/strong>/);
  assert.match(per["Finestra bagno"], /<strong>Chiuso<\/strong>/);
  assert.match(per["Finestra bagno"], /<em class="dm-sec-zona-esclusa">.*Escluso<\/em>/);
  assert.doesNotMatch(per["Porta ingresso"], /dm-sec-zona-esclusa/);
});

test("ogni tessera dice da quanto, porta il numero della zona e apre le sue ultime 24 ore", () => {
  const adesso = Date.parse("2026-12-15T10:00:00Z");
  const states = {
    "binary_sensor.tp42_volum_sala": {
      state: "on",
      last_changed: "2026-12-15T09:55:00Z",
      attributes: { zona: 7 },
    },
    "binary_sensor.tp42_porta": {
      state: "off",
      last_changed: "2026-12-15T07:00:00Z",
      attributes: { zona: 1 },
    },
  };
  const html = riquadroDelleZone(ZONE, INGRESSI, PAROLE, { filtro: "tutti", states, adesso });
  const per = Object.fromEntries(tessere(html).map((t) => [t.nome, t.html]));
  assert.match(per["Volum. sala"], /<strong>In allarme<\/strong> <span>da 5 minuti<\/span>/);
  assert.match(per["Porta ingresso"], /<strong>Chiuso<\/strong> <span>da 3 ore<\/span>/);
  assert.match(per["Volum. sala"], /<u class="dm-sec-zona-num" title="Zona 7">7<\/u>/);
  /* Senza l'attributo, niente numero e niente «da quanto» inventati. */
  assert.doesNotMatch(per.Ufficio, /dm-sec-zona-num|<span>da /);
  /* Toccata, apre le ultime 24 ore: movimento per le zone, varco per gli ingressi. */
  assert.match(per["Volum. sala"], /data-dm-ultime-famiglia="movimento"/);
  assert.match(per["Porta ingresso"], /data-dm-ultime-famiglia="varco"/);
  assert.match(per["Porta ingresso"], /role="button" tabindex="0"/);
});

test("l'anello: una fetta per stato, e una sola fa il giro intero", () => {
  const tre = anelloDelleZone([
    { stato: "allarme", quanti: 2 },
    { stato: "muta", quanti: 0 },
    { stato: "quiete", quanti: 6 },
  ]);
  assert.equal((tre.match(/data-stato=/g) || []).length, 2);
  const sola = anelloDelleZone([{ stato: "quiete", quanti: 5 }]);
  const [lungo, giro] = sola
    .match(/stroke-dasharray="([\d.]+) ([\d.]+)"/)
    .slice(1)
    .map(Number);
  assert.equal(lungo, giro);
});

test("tutto a posto e' verde; nessuno che risponde non lo e'", () => {
  const quiete = riquadroDelleZone([{ ...ZONE[0] }], [{ ...INGRESSI[0] }], PAROLE, {
    filtro: "tutti",
  });
  assert.match(quiete, /class="dm-sec-zone-giudizio" data-stato="quiete">Tutto tranquillo</);
  const mute = riquadroDelleZone([{ ...ZONE[1] }], [], PAROLE, { filtro: "tutti" });
  assert.match(mute, /class="dm-sec-zone-giudizio" data-stato="muta">Nessuno risponde</);
  /* Con un genere solo, niente linguette. */
  assert.doesNotMatch(mute, /data-dm-sec-filtro/);
});

test("le linguette: tutti, solo le zone, solo gli ingressi", () => {
  const solo = (filtro) => tessere(riquadroDelleZone(ZONE, INGRESSI, PAROLE, { filtro })).length;
  assert.equal(solo("tutti"), 6);
  assert.equal(solo("zone"), 3);
  assert.equal(solo("ingressi"), 3);
  const html = riquadroDelleZone(ZONE, INGRESSI, PAROLE, { filtro: "zone" });
  assert.match(html, /data-dm-sec-filtro="zone" aria-pressed="true">Zone <span>3<\/span>/);
  assert.match(html, /data-dm-sec-filtro="tutti" aria-pressed="false">Tutti <span>6<\/span>/);

  assert.equal(scegliIlFiltroDelleZone("ingressi"), true);
  assert.equal(scegliIlFiltroDelleZone("ingressi"), false);
  assert.equal(tessere(riquadroDelleZone(ZONE, INGRESSI, PAROLE)).length, 3);
  /* Una parola sconosciuta torna a «tutti». */
  assert.equal(scegliIlFiltroDelleZone("qualcosa"), true);
  assert.equal(tessere(riquadroDelleZone(ZONE, INGRESSI, PAROLE)).length, 6);
});

test("una finestra esclusa dal tastierino si vede esclusa anche se i Varchi la conoscono", () => {
  const centrale = { ingressi: ["binary_sensor.tp42_finestra_bagno"] };
  const righe = [
    {
      entity: "binary_sensor.tp42_finestra_bagno",
      name: "Finestra bagno",
      stato: "chiuso",
      escluso: "",
    },
  ];
  const states = {
    "binary_sensor.tp42_finestra_bagno": { state: "off", attributes: { esclusa: true } },
  };
  assert.equal(ingressiDellaCentrale(righe, centrale, { states })[0].escluso, "escluso");
  /* Senza gli stati, le righe dei Varchi restano come sono. */
  assert.equal(ingressiDellaCentrale(righe, centrale)[0].escluso, "");
});
