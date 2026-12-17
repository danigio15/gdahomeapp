/* La stanza si puo' dire ovunque, non solo dove la scheda la chiede.
 *
 * Luci, clima, tapparelle, elettrodomestici, telecamere, carichi, robot e zone
 * d'irrigazione la stanza ce l'hanno addosso: la loro scheda la chiede, e la
 * pagina Stanze li trova. Tutto il resto della casa no — un sensore di
 * allagamento, una sonda, la finestra di un avviso, la pompa della piscina, il
 * termico solare — e senza di loro la pagina di una stanza ne racconta meta'.
 *
 * Aggiungere il campo stanza a dieci schede vorrebbe dire dieci punti in cui
 * scriverlo, dieci in cui leggerlo e dieci modi di sbagliarlo. Qui ce n'e' uno
 * solo: la riga in cui l'entita' e' gia' scritta prende una tendina, in
 * qualunque scheda si trovi, e la scelta va in una casella sola.
 *
 * Le righe le disegna il runtime, ognuna a modo suo, ma tutte scrivono
 * l'entity_id in chiaro — dentro `.ed-row-old` per gli elenchi, dentro il
 * campo `.ed-slot-in[data-ref]` per le caselle. E' quello il gancio, lo stesso
 * che usa l'interruttore dei widget.
 *
 * Chi la stanza ce l'ha gia' per mestiere non riceve niente: due tendine sulla
 * stessa luce sarebbero due padroni della stessa cosa, ed e' il difetto che
 * questo progetto ha gia' pagato abbastanza volte.
 */
import { ROOM_ASSIGN_KEY } from "../core/room-overview.js";
import { renderRoomsPage, roomSources } from "./rooms-page-section.js";
import {
  clean,
  doc,
  esc,
  installStyle,
  onEditorRedraw,
  readJson,
  root,
  roomOptionsMarkup,
  t,
  writeJsonIfChanged,
  senzaCadere,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_ROOM_ASSIGN__";
const STYLE_ID = "dm-room-assign-style";
const state = (root[KEY] ||= { installed: false });

const ENTITY_RE = /^[a-z_]+\.[a-z0-9_]+$/i;
export const ASSIGN_ATTRIBUTE = "data-dm-room-entity";

/* ── la memoria ───────────────────────────────────────────────────────── */

export function roomAssignments() {
  const stored = readJson(ROOM_ASSIGN_KEY, {});
  return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
}

function assegna(entity, room) {
  const mappa = { ...roomAssignments() };
  if (clean(room)) mappa[entity] = clean(room);
  else delete mappa[entity];
  writeJsonIfChanged(ROOM_ASSIGN_KEY, mappa);
  try {
    renderRoomsPage();
  } catch (_error) {}
}

/* ── chi la stanza ce l'ha gia' ───────────────────────────────────────── */

/* Le schede che la stanza la chiedono gia', col nome con cui si cercano nel
 * Config. */
const NOMI_DELLE_SCHEDE = Object.freeze({
  lights: () => t("Luci", "Lights"),
  prese: () => t("Prese", "Plugs"),
  climate: () => t("Clima", "Climate"),
  covers: () => t("Tapparelle", "Covers"),
  appliances: () => t("Elettrodomestici", "Appliances"),
  media: () => t("Lettori", "Media players"),
  cameras: () => t("Telecamere", "Cameras"),
  loads: () => t("Carichi", "Loads"),
  robots: () => t("Robot", "Robots"),
  irrigation: () => t("Irrigazione", "Irrigation"),
});

/**
 * Chi tiene gia' legata ogni entita' a una stanza sua: `entity_id → { scheda,
 * nome, stanza }`. La prima scheda che la nomina vince.
 */
export function padroniDelleEntita(sorgenti = roomSources()) {
  const padroni = new Map();
  const guarda = (scheda) => (item) => {
    if (!item || typeof item !== "object") return;
    const padrone = {
      scheda,
      nome: clean(item.name || item.nome || item.label),
      stanza: clean(item.room_id || item.roomId || item.room || item.stanza),
    };
    const segna = (valore) => {
      if (ENTITY_RE.test(valore) && !padroni.has(valore)) padroni.set(valore, padrone);
    };
    for (const campo of ["entity", "entity_id", "id", "cam", "camera_entity"]) segna(clean(item[campo]));
    for (const campo of ["entities", "ents"]) {
      const elenco = item[campo];
      if (!Array.isArray(elenco)) continue;
      for (const voce of elenco) segna(clean(typeof voce === "string" ? voce : voce?.entity));
    }
  };
  for (const [nome, valore] of Object.entries(sorgenti || {})) {
    if (nome === "rooms" || nome === "assigned") continue;
    if (Array.isArray(valore)) valore.forEach(guarda(nome));
    else if (valore && typeof valore === "object") Object.values(valore).forEach(guarda(nome));
  }
  return padroni;
}

/** Gli entity_id che una sezione tiene gia' legati a una stanza sua. */
export function ownedEntities(sorgenti = roomSources()) {
  return new Set(padroniDelleEntita(sorgenti).keys());
}

/* Il nome di una stanza dal suo id (o dal nome stesso, per le schede vecchie). */
function nomeDellaStanza(valore, stanze) {
  const cercato = clean(valore);
  if (!cercato) return "";
  const trovata = (Array.isArray(stanze) ? stanze : []).find((stanza) =>
    [stanza?.id, stanza?.name].map(clean).includes(cercato),
  );
  return clean(trovata?.name) || cercato;
}

/**
 * Che cosa dire su una riga la cui entita' ha gia' una stanza da un'altra
 * scheda (#503).
 *
 * «Ho un sensore a cui non riesco ad inserire la relativa stanza. Per altri
 * simili non ho avuto problemi.» La «Batteria Frigo» era anche un'entita' del
 * Frigo, negli Elettrodomestici: la stanza la decide quella scheda, e qui la
 * tendina spariva senza una parola — sembrava un guasto. Adesso la riga dice
 * la stanza che ha e dove si cambia. E se la scheda che la possiede una stanza
 * non gliel'ha data, non c'e' nessun padrone da rispettare: la tendina torna.
 */
export function stanzaDaUnAltraScheda(padrone, stanze = []) {
  if (!padrone?.stanza) return null;
  const scheda = NOMI_DELLE_SCHEDE[padrone.scheda]?.() || "";
  return {
    stanza: nomeDellaStanza(padrone.stanza, stanze),
    /* sulla pastiglia, corta: il nome della cosa che la possiede */
    chi: padrone.nome || scheda,
    /* nel suggerimento, per intero: la scheda e la cosa */
    dove: [scheda, padrone.nome].filter(Boolean).join(" › "),
  };
}

function pastigliaDelPadrone(contenitore, entity, detto, dove) {
  contenitore.querySelector(`:scope [${ASSIGN_ATTRIBUTE}]`)?.remove();
  const testo = `🏠 ${detto.stanza}${detto.chi ? ` · ${t("da", "from")} «${detto.chi}»` : ""}`;
  const suggerimento = `${t(
    "La stanza di questa entità la decide l'altra scheda in cui è scritta",
    "This entity's room is set by the other card it belongs to",
  )}${detto.dove ? `: ${detto.dove}` : ""}.`;
  let pastiglia = contenitore.querySelector(":scope .dm-room-entity-padrone");
  if (pastiglia) {
    if (pastiglia.textContent !== testo) pastiglia.textContent = testo;
    if (pastiglia.title !== suggerimento) pastiglia.title = suggerimento;
    return false;
  }
  pastiglia = doc.createElement("span");
  pastiglia.className = "dm-room-entity-padrone";
  pastiglia.setAttribute("data-dm-room-padrone", entity);
  pastiglia.title = suggerimento;
  pastiglia.textContent = testo;
  dove(pastiglia);
  return true;
}

/* ── la tendina ───────────────────────────────────────────────────────── */

function tendina(entity, scelta) {
  const select = doc.createElement("select");
  select.className = "ed-input dm-room-entity";
  select.setAttribute(ASSIGN_ATTRIBUTE, entity);
  select.setAttribute(
    "aria-label",
    t("Stanza di questa entità", "This entity's room"),
  );
  select.title = t(
    "La stanza in cui si trova: serve alla pagina Stanze, non cambia niente qui.",
    "The room it sits in: it feeds the Rooms page and changes nothing here.",
  );
  select.innerHTML = roomOptionsMarkup(scelta, t("Nessuna stanza", "No room"));
  return select;
}

function attacca(contenitore, entity, mappa, dove) {
  contenitore.querySelector(":scope .dm-room-entity-padrone")?.remove();
  let select = contenitore.querySelector(`:scope [${ASSIGN_ATTRIBUTE}]`);
  const scelta = clean(mappa[entity]);
  if (select) {
    if (select.getAttribute(ASSIGN_ATTRIBUTE) !== entity) {
      select.setAttribute(ASSIGN_ATTRIBUTE, entity);
      select.innerHTML = roomOptionsMarkup(scelta, t("Nessuna stanza", "No room"));
    } else if (clean(select.value) !== scelta) select.value = scelta;
    return false;
  }
  select = tendina(entity, scelta);
  dove(select);
  return true;
}

/** L'entita' scritta in chiaro su una riga d'elenco. */
function entityOfRow(row) {
  const sotto = row?.querySelector?.(".ed-row-old");
  /* Le righe della Diagnostica (`data-dm-voce`) dicono come sta la plancia,
   * non nominano entita': «it / dashboard.html» ha la forma di un entity_id
   * ma e' una pagina, e ci comparivano «Nel widget» e la tendina della stanza. */
  if (sotto?.hasAttribute?.("data-dm-voce")) return "";
  const testo = clean(sotto?.textContent);
  if (!testo) return "";
  const ids = testo
    .split(/[,\s]+/)
    .map(clean)
    .filter((value) => ENTITY_RE.test(value));
  // Una riga che ne nomina piu' d'una e' un gruppo: la stanza si dice sulla
  // riga che nomina una cosa sola, altrimenti non si sa a chi si riferisce.
  return ids.length === 1 ? ids[0] : "";
}

export function ensureRoomChoices() {
  const body = doc?.getElementById?.("ed-body");
  if (!body) return 0;
  const mappa = roomAssignments();
  let padroni;
  let stanze = [];
  try {
    const sorgenti = roomSources();
    padroni = padroniDelleEntita(sorgenti);
    stanze = sorgenti.rooms;
  } catch (_error) {
    padroni = new Map();
  }
  let messi = 0;
  const detto = (entity) => stanzaDaUnAltraScheda(padroni.get(entity), stanze);
  /* Un'entita' di un'altra scheda che una stanza non gliel'ha data si
   * assegna qui come tutte (#503). */
  const salta = (entity) => !entity || Boolean(detto(entity));

  for (const slot of body.querySelectorAll(".ed-slot")) {
    if (slot.closest("[data-load-form]")) continue;
    const entity = clean(slot.querySelector(".ed-slot-in[data-ref]")?.value);
    if (ENTITY_RE.test(entity) && detto(entity)) {
      if (
        pastigliaDelPadrone(slot, entity, detto(entity), (pastiglia) => {
          const etichetta = slot.querySelector(".ed-slot-lbl");
          if (etichetta) {
            etichetta.classList.add("dm-slot-lbl-affollata");
            etichetta.append(pastiglia);
          } else slot.append(pastiglia);
        })
      )
        messi += 1;
      continue;
    }
    if (!ENTITY_RE.test(entity) || salta(entity)) {
      slot.querySelector(`:scope [${ASSIGN_ATTRIBUTE}]`)?.remove();
      slot.querySelector(":scope .dm-room-entity-padrone")?.remove();
      continue;
    }
    if (
      attacca(slot, entity, mappa, (select) => {
        select.classList.add("dm-room-entity-slot");
        const etichetta = slot.querySelector(".ed-slot-lbl");
        if (etichetta) {
          etichetta.classList.add("dm-slot-lbl-affollata");
          etichetta.append(select);
        } else slot.append(select);
      })
    )
      messi += 1;
  }

  for (const row of body.querySelectorAll(".ed-row")) {
    /* Due schede non ne vogliono sapere.
     *
     * Le persone perche' una persona una stanza non ce l'ha. E i dispositivi
     * non connessi perche' quella scheda non e' un posto dove si configura
     * qualcosa: e' un avviso, e le sue righe sono cose che in questo momento
     * non rispondono. Una tendina «— Nessuna stanza» accanto a un guasto
     * chiede di sistemare una cosa che non c'entra, e sulle righe che
     * nominano un'entita' sola compariva mentre su quelle raggruppate per
     * dispositivo no: la stessa scheda con due facce.
     *
     * La stanza di quell'entita' si mette dove si mette quella di tutte: nella
     * scheda che la possiede. */
    if (row.matches(".dm-people-row, .dm-scollegati-riga")) continue;
    /* Una luce la sua tendina della stanza ce l'ha («— Altre zone —»): senza
     * stanza ne compariva una seconda, «— Nessuna stanza —», che scriveva in
     * un altro posto. Due tendine per la stessa cosa, e una delle due mente. */
    if (row.querySelector(":scope .dm-light-room")) {
      row.querySelector(`:scope [${ASSIGN_ATTRIBUTE}]`)?.remove();
      row.querySelector(":scope .dm-room-entity-padrone")?.remove();
      continue;
    }
    const entity = entityOfRow(row);
    if (entity && detto(entity)) {
      if (
        pastigliaDelPadrone(row, entity, detto(entity), (pastiglia) => {
          const testo = row.querySelector(".ed-row-main");
          if (testo) testo.append(pastiglia);
          else row.append(pastiglia);
        })
      )
        messi += 1;
      continue;
    }
    if (salta(entity)) {
      row.querySelector(`:scope [${ASSIGN_ATTRIBUTE}]`)?.remove();
      row.querySelector(":scope .dm-room-entity-padrone")?.remove();
      continue;
    }
    if (
      attacca(row, entity, mappa, (select) => {
        const testo = row.querySelector(".ed-row-main");
        if (testo) testo.append(select);
        else row.append(select);
      })
    )
      messi += 1;
  }
  return messi;
}

function onChange(event) {
  const select = event.target?.closest?.(`[${ASSIGN_ATTRIBUTE}]`);
  if (!select) return;
  const entity = clean(select.getAttribute(ASSIGN_ATTRIBUTE));
  if (!entity) return;
  event.stopPropagation();
  assegna(entity, select.value);
  root.edToast?.(
    clean(select.value)
      ? t("📍 Assegnata alla stanza", "📍 Assigned to the room")
      : t("📍 Senza stanza", "📍 No room"),
  );
}

function css() {
  return `
      /* Una tendina non si dichiara mai «flex».
       *
       * Dichiarata inline-flex, il WebView di Android disegna le OPZIONI
       * come testo in fila: nel MiniPC la riga diventava
       * «— Nessuna stanza —SaloneCucinaCameretta...» appiccicato al nome, e
       * dell'entita' non si leggeva piu' niente. Da inline-block il telefono
       * disegna la tendina che e'. */
      #ed-body .dm-room-entity{
        display:inline-block;width:auto;max-width:190px;margin:5px 0 0;padding:4px 26px 4px 9px;
        font-size:11px;font-weight:700;border-radius:999px;
        background:var(--surface-2,#f8fafc);border:1px solid var(--card-border,#e2e8f0);
        color:var(--text-dim,#64748b)}
      #ed-body .dm-room-entity:focus{outline:2px solid var(--primary-color,#0ea5e9);outline-offset:1px}
      /* Assegnata: si vede da lontano quali righe una stanza ce l'hanno. */
      #ed-body .dm-room-entity:not([data-dm-vuota="true"]){color:var(--text,#0f172a)}
      /* La stanza che decide un'altra scheda (#503): si legge, non si tocca. */
      #ed-body .dm-room-entity-padrone{
        display:inline-block;max-width:100%;margin:5px 0 0;padding:4px 10px;
        font-size:11px;font-weight:700;line-height:1.35;border-radius:12px;white-space:normal;
        background:var(--surface-2,#f8fafc);border:1px dashed var(--card-border,#cbd5e1);
        color:var(--text-dim,#64748b)}
      #ed-body .ed-slot .dm-room-entity-slot{margin:5px 0 0;align-self:flex-start}
      /* L'etichetta della casella tiene il nome, la tendina della stanza e
       * l'interruttore dei widget: in una riga sola, su un telefono, il nome
       * si strizzava fino a «Meteo (e». Il nome si prende una riga sua e i due
       * comandi vanno sotto, in fila. */
      #ed-body .ed-slot-lbl.dm-slot-lbl-affollata{
        display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0}
      #ed-body .ed-slot-lbl.dm-slot-lbl-affollata>input{flex:1 1 100%;min-width:0;max-width:100%}
      @media(max-width:520px){
        #ed-body .dm-room-entity{max-width:150px;font-size:10.5px}
      }`;
}

export function installRoomAssignSection() {
  if (!doc || state.installed) return;
  state.installed = true;
  installStyle(STYLE_ID, css());
  doc.addEventListener("change", onChange, true);
  onEditorRedraw("dmRoomAssign", ensureRoomChoices);
  ensureRoomChoices();
}

if (doc?.readyState === "loading") {
  doc.addEventListener("DOMContentLoaded", installRoomAssignSection, { once: true });
} else {
  senzaCadere(installRoomAssignSection);
}
