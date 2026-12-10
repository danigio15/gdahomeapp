import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  LATO_COMPATTO,
  TESTA_LARGA,
  colonneCompatte,
  eCompatto,
  largoNellaTesta,
  scala,
} from "../src/core/plancia-a-muro.js";

/* Due cose dal pannello Shelly Wall Display X2, un 7 pollici:
 * «consideraci con un 7 pollici gia' di poter metterci la riga in alto,
 * perche' gli spazi ci sono» e «la scena "auto luce ingresso" se la premi
 * attiva e disattiva l'automazione, ma quel rettangolo non cambia allo stato
 * se e' on o off». */

const muro = readFileSync(new URL("../src/sections/plancia-a-muro-section.js", import.meta.url), "utf8");
const tra = (da, a) => muro.slice(muro.indexOf(da), muro.indexOf(a, muro.indexOf(da) + da.length));

/* La larghezza della testa nei pixel del disegno, come la calcola `misura`. */
const dentro = (larghezza, altezza) => larghezza / scala("orizzontale", larghezza, altezza);

test("il 7 pollici largo ha la riga in alto nella testa; il 4 pollici quadrato no", () => {
  assert.ok(eCompatto(960, 540) && largoNellaTesta(dentro(960, 540)));
  assert.ok(eCompatto(1024, 552) && largoNellaTesta(dentro(1024, 552)));
  assert.ok(eCompatto(480, 480) && !largoNellaTesta(dentro(480, 480)));
  /* Un pannello non compatto non ne ha bisogno: la riga ha gia' il suo posto. */
  assert.ok(!eCompatto(1280, 800));
  assert.equal(LATO_COMPATTO, 600);
  assert.equal(TESTA_LARGA, 640);
});

test("la riga va nella testa del pannello compatto largo, e la riga sotto resta spenta", () => {
  const riga = tra("function rigaNellaTesta(", "\n}\n");
  assert.match(riga, /if \(!state\.compatto \|\| pagina\.modello !== "stanza"\) return "";/);
  assert.match(riga, /vociDellaRiga\(pagina\)/);
  assert.match(muro, /\$\{rigaNellaTesta\(pagina\)\}\$\{linguette\}/);
  assert.match(muro, /attributoSeCambia\(nodo, "data-largo", state\.compatto && largoNellaTesta\(larghezza \/ s\) \? "1" : ""\);/);
  assert.ok(muro.includes('${MURO} .mu-riga-testa{display:none}'));
  assert.ok(muro.includes('${MURO}[data-compatto="1"][data-largo="1"] .mu-riga-testa{display:flex;'));
  assert.ok(muro.includes('${MURO}[data-compatto="1"][data-largo="1"] .mu-meteo{display:flex}'));
  /* Le voci che non ci stanno vanno a capo fuori dalla vista. */
  assert.match(muro, /\.mu-riga-testa\{display:flex;[^}]*height:40px;flex-wrap:wrap;overflow:hidden;align-items:center;justify-content:safe center/);
  /* Il riscaldamento delle pagine copia anche questo attributo. */
  assert.match(muro, /\["data-tema", "data-verso", "data-compatto", "data-largo", "data-leggero"\]/);
});

test("un'azione che alterna un'automazione mostra se e' attiva, col suo interruttore", () => {
  const alterna = tra("export function entitaCheSiAlterna(", "\n}\n");
  assert.match(alterna, /SI_ALTERNANO\.has\(dominio\(id\)\) && stato\(id\) \? id : ""/);
  assert.match(tra("const SI_ALTERNANO", "]);"), /"automation"/);
  const card = tra("function cardAzione(", "\n}\n");
  assert.match(card, /const id = entitaCheSiAlterna\(azione\);/);
  assert.match(card, /const on = acceso\(id\);/);
  assert.match(card, /const \[siParola, noParola\] = paroleDiAcceso\(id\);/);
  assert.match(card, /etichetta: on \? siParola : noParola,/);
  assert.match(card, /<span class="mu-inter \$\{on \? "on" : ""\}"/);
  assert.match(card, /attiva: id \? acceso\(id\) : state\.attiva === azione\.name,/);
  /* Il tocco la cambia subito, prima che risponda la casa. */
  assert.match(tra("function eseguiAzione(", "\n}\n"), /if \(id\) attendi\(id, "acceso", !acceso\(id\)\);/);
  /* Le parole: attiva e disattivata, non accesa e spenta. */
  assert.match(
    tra("function paroleDiAcceso(", "function statoInParole("),
    /d === "automation"\) return \[t\("Attiva", "Active"\), t\("Disattivata", "Inactive"\)\]/,
  );
});

test("il 4x2 scelto sul 7 pollici largo ha quattro colonne; il 4 pollici ne tiene tre", () => {
  /* «Ho selezionato il 4x2, che a video pc lo vedo, ma su di lui no.» */
  assert.equal(colonneCompatte(dentro(960, 540)), 4);
  assert.equal(colonneCompatte(dentro(1024, 552)), 4);
  assert.equal(colonneCompatte(dentro(800, 480)), 4);
  /* L'8 pollici 16:10 (1280x800 a densita' 1,5 o 2): quattro anche lui. */
  assert.equal(colonneCompatte(dentro(853, 533)), 4);
  assert.equal(colonneCompatte(dentro(640, 400)), 4);
  assert.equal(colonneCompatte(dentro(480, 480)), 3);
  assert.equal(colonneCompatte(dentro(480, 800)), 3);
  assert.equal(colonneCompatte(0), 3);
  assert.equal(colonneCompatte(5000), 4);
  const g = tra("function misureDellaGriglia(", "\n}\n");
  assert.match(g, /Math\.min\(g\.colonne, colonneCompatte\(state\.larghezzaDentro\)\)/);
  assert.match(g, /righe: Math\.min\(g\.righe, 3\)/);
  assert.match(muro, /state\.larghezzaDentro = larghezza \/ s;/);
});
