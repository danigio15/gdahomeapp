/* L'entita' che sta accanto a una luce.
 *
 * «Utilizzo nella sezione luci delle entita' per abilitare o meno le
 * automazioni che mi accendono e spengono le luci in automatico (a volte
 * succede che devono stare spente). Sarebbe possibile aggiungere in ogni luce
 * la possibilita' di mappare un'entita'?» (#664)
 *
 * Una luce che si accende da sola ha due cose da dire: se e' accesa, e se
 * l'automazione che la comanda e' in funzione. La seconda stava in un riquadro
 * a parte in fondo alla pagina, lontano dalla luce di cui parla. Qui c'e' la
 * regola per metterla sulla tessera: quale entita' ci puo' stare, cosa se ne
 * legge e cosa fa il tocco.
 *
 * Il verbo non si inventa: lo dicono `comandoCheAbilita` e
 * `comandoDelDispositivo`, come per le entita' proprie — un'automazione si
 * abilita e si ferma (#552), un interruttore si inverte, uno script, una scena
 * e un tasto si fanno partire.
 *
 * Il modulo e' puro: non parla con Home Assistant e non tocca il DOM.
 */

import { comandoCheAbilita, comandoDelDispositivo } from "./comandi-accanto.js";

const clean = (value) => String(value ?? "").trim();

/** La casella della configurazione: `{ "light.sala": "automation.sala" }`. */
export const CHIAVE_ACCANTO = "cd_luci_accanto";

/** Cosa puo' stare accanto a una luce: roba che si abilita, si inverte o si fa partire. */
export const DOMINI_ACCANTO = Object.freeze([
  "automation",
  "switch",
  "input_boolean",
  "script",
  "scene",
  "button",
  "input_button",
]);

/* Quelli che hanno uno stato acceso/spento da mostrare: gli altri sono tasti. */
const CON_LEVETTA = new Set(["automation", "switch", "input_boolean"]);

const FORMA = /^[a-z_]+\.[a-z0-9_]+$/;

/** Se quell'entita' puo' stare accanto a una luce. */
export function accantoValida(entity) {
  const id = clean(entity);
  return FORMA.test(id) && DOMINI_ACCANTO.includes(id.split(".")[0]);
}

/**
 * L'entita' accanto a quella luce, o `""`: una casella rovinata, una voce che
 * non e' un'entita' di quelle giuste o la luce stessa non valgono.
 */
export function accantoDi(luce, mappa) {
  const id = clean(luce);
  if (!id || !mappa || typeof mappa !== "object" || Array.isArray(mappa)) return "";
  const entity = clean(mappa[id]);
  return entity !== id && accantoValida(entity) ? entity : "";
}

/**
 * Cosa si disegna sulla tessera: il nome, se e' una levetta (e allora se e'
 * accesa) o un tasto, e se risponde. `null` se non c'e' niente da disegnare.
 *
 * Un tasto mai premuto ha stato `unknown` e si preme lo stesso: per lui non
 * rispondere vuol dire solo `unavailable`, o non esserci.
 */
export function vistaAccanto(entity, states = {}) {
  const id = clean(entity);
  if (!accantoValida(id)) return null;
  const stato = states?.[id];
  const levetta = CON_LEVETTA.has(id.split(".")[0]);
  const valore = clean(stato?.state);
  const disponibile =
    Boolean(stato) && valore !== "unavailable" && !(levetta && valore === "unknown");
  return {
    entity: id,
    nome: clean(stato?.attributes?.friendly_name) || id,
    levetta,
    acceso: levetta && disponibile ? valore === "on" : null,
    disponibile,
  };
}

/** Il servizio dietro il tocco, o `null`. */
export function comandoAccanto(entity) {
  const id = clean(entity);
  if (!accantoValida(id)) return null;
  return comandoCheAbilita({ entity: id }) || comandoDelDispositivo({ entity: id });
}
