/* Lo sport dal vivo sulla plancia: «quando gli eventi sono live non si
 * vedono i dati». Con la partita in corso il riquadro grande dice il minuto
 * (o l'intervallo) al posto dell'ora d'inizio, e sotto ogni squadra chi ha
 * segnato e chi e' stato espulso. Prima del via, niente di tutto questo.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { paginaDelloSportMarkup } from "../src/sections/sport-section.js";
import { calcioDaEspn } from "../../../../../ponte/src/sport.js";

const campione = (nome) =>
  JSON.parse(
    readFileSync(new URL(`../../../../../ponte/test/sport/${nome}.json`, import.meta.url)),
  );
const SABATO = Date.UTC(2026, 9, 24, 20, 0, 0);

const inter = calcioDaEspn({
  id: "110",
  campionato: "ita.1",
  giocate: campione("calcio-inter-tutte"),
  prossime: campione("calcio-inter-tutte-prossime"),
  classifica: campione("calcio-serie-a-classifica"),
});
const seguito = { tipo: "calcio", lega: "ita.1", id: "110", nome: "Inter" };

const conLaPartita = (partita) =>
  paginaDelloSportMarkup(
    { config: { seguiti: [seguito] }, risultati: [{ ...inter, dalVivo: partita }] },
    SABATO,
  );
/* Il testo arriva gia' pronto per la pagina: l'apostrofo del minuto e' `&#39;`. */
const campo = (html) =>
  html.match(/<div class="dm-sport-campo">[\s\S]*?<div class="dm-sport-partita-piede">/)[0];

test("in corso: il minuto al centro, i marcatori e gli espulsi sotto le squadre", () => {
  const p = inter.prossime[0];
  const html = campo(
    conLaPartita({
      ...p,
      fase: "in",
      minuto: "67'",
      casa: { ...p.casa, gol: 2 },
      fuori: { ...p.fuori, gol: 1 },
      marcatori: [
        { minuto: "12'", lato: "casa", chi: "Lautaro Martínez", rigore: false, autogol: false },
        { minuto: "31'", lato: "fuori", chi: "Moise Kean", rigore: false, autogol: false },
        { minuto: "55'", lato: "casa", chi: "Hakan Calhanoglu", rigore: true, autogol: false },
      ],
      espulsi: [{ minuto: "61'", lato: "fuori", chi: "Pietro Comuzzo" }],
    }),
  );
  assert.match(html, /class="dm-sport-al-minuto">67&#39;</);
  assert.doesNotMatch(html, /\d\d:\d\d/, "l'ora d'inizio non serve piu'");
  const [casa, , fuori] = html.split(
    /<div class="dm-sport-centro">|<\/div>\s*<div class="dm-sport-lato">/,
  );
  assert.match(casa, /Martínez <small>12&#39;/);
  assert.match(casa, /Calhanoglu <small>55&#39; \(rig\.\)/);
  assert.match(fuori, /Kean <small>31&#39;/);
  assert.match(fuori, /dm-sport-espulso[\s\S]*Comuzzo <small>61&#39;/);
});

test("all'intervallo lo dice al centro; prima del via niente marcatori", () => {
  const p = inter.prossime[0];
  const intervallo = campo(
    conLaPartita({ ...p, fase: "in", minuto: "45'", intervallo: true, marcatori: [], espulsi: [] }),
  );
  assert.match(intervallo, /class="dm-sport-al-minuto">Intervallo</);
  assert.doesNotMatch(intervallo, /dm-sport-marcatori/);
  const prima = campo(conLaPartita(null));
  assert.doesNotMatch(prima, /dm-sport-al-minuto|dm-sport-marcatori/);
});
