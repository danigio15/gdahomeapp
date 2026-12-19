/* I modi della casa: dove si scrivono, e dove si vede che cosa faranno.
 *
 * «Quando inserisco la Notte la casa deve spegnere le luci e chiudere le
 * tapparelle da sola, anche se l'antifurto lo inserisco dal pannello.»
 *
 * Qui si sceglie e si guarda; a fare e' la casa (`ponte/src/i-modi-della-casa.js`),
 * che guarda la centrale anche quando nessuna pagina e' aperta. Le regole sono
 * una sola, in `core/i-modi-della-casa.js`, e le leggono tutte e due: quello
 * che la scheda dice «spegnera' 6 luci» e' esattamente quello che la casa
 * farebbe adesso.
 *
 * Due pezzi:
 *
 *  - la SCHEDA, nella configurazione della Sicurezza, sotto i testi della
 *    sicurezza: e' la fila delle cose dell'antifurto, e questa ne e' l'ultima;
 *  - il RIQUADRO in Sicurezza, sotto la console dell'allarme: una riga per
 *    modo che fa qualcosa, e l'ultima volta che la casa l'ha fatto;
 *  - la NOTTE AUTOMATICA, sotto la scheda: la casa che mette la Notte la
 *    sera e la toglie la mattina, con gli orari e i minuti scelti qui. Il
 *    codice della centrale, se serve, va al ponte e non torna: la plancia
 *    sa solo se c'e'.
 *
 * Tutto spento finche' non lo si accende: una casa che al primo aggiornamento
 * comincia a spegnere le luci da sola non l'ha chiesta nessuno.
 */
import {
  CHIAVE_MODI_DELLA_CASA,
  MINUTI_DELL_ARRIVO,
  MINUTI_DOPO_IL_TOTALE,
  MODI_DELLA_CASA,
  centraleSaLaNotte,
  chiamateDelModo,
  impostazioniPulite,
  laCentraleVuoleIlCodice,
  laRegolaFaQualcosa,
  minutiDellOra,
  notteAutomaticaPulita,
} from "../core/i-modi-della-casa.js";
import { SENZA_TESSERA } from "../core/fuori-dai-widget.js";
import { casellaDellaCentrale } from "./alarm-modes-editor-section.js";
import {
  allStates,
  chiediAHomeAssistant,
  clean,
  doc,
  esc,
  formatNumber,
  installStyle,
  locale,
  paginaVisibile,
  quandoSiCambiaPagina,
  readJson,
  root,
  t,
  tieniIlBloccoNellaScheda,
  wrapFunction,
  writeJsonIfChanged,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_MODI_DELLA_CASA__";
const STYLE_ID = "dm-modi-casa-style";
const BLOCK_ID = "dm-modi-casa";
const NOTTE_ID = "dm-notte-auto";
const state = (root[KEY] ||= {
  installed: false,
  frame: 0,
  /* L'ultima risposta della casa, e se la casa non c'e'. */
  ponte: null,
  assente: false,
  chiedendo: false,
  chiestoIl: 0,
});

/* Ogni quanto si richiede alla casa l'ultima volta: un minuto, e solo con la
 * pagina Sicurezza davanti. */
const OGNI = 60_000;

export function leImpostazioni() {
  return impostazioniPulite(readJson(CHIAVE_MODI_DELLA_CASA, null));
}

/* ── le parole ──────────────────────────────────────────────────────────── */

export function nomeDelModo(modo) {
  if (modo === "casa") return t("Casa", "Home");
  if (modo === "notte") return t("Notte", "Night");
  if (modo === "fuori") return t("Fuori", "Away");
  return t("Rientro", "Coming home");
}

function quandoScatta(modo) {
  if (modo === "casa")
    return t("Quando inserisci l'antifurto in Casa", "When you arm the alarm in Home mode");
  if (modo === "notte")
    return t("Quando inserisci l'antifurto in Notte", "When you arm the alarm in Night mode");
  if (modo === "fuori")
    return t(
      "Quando inserisci l'antifurto in Fuori (o Vacanza)",
      "When you arm the alarm in Away (or Vacation) mode",
    );
  return t("Quando disinserisci l'antifurto", "When you disarm the alarm");
}

const gradi = (n) => `${formatNumber(n, Number.isInteger(n) ? 0 : 1)}°`;

/** Cosa fa una regola, detto in breve: «luci spente · tapparelle chiuse ·
 * clima a 18°». Vuoto se non fa niente. */
export function cosaFaLaRegola(regola) {
  const pezzi = [];
  if (regola.scene?.length) {
    const quante = regola.scene.length;
    pezzi.push(quante === 1 ? t("1 scena", "1 scene") : t(`${quante} scene`, `${quante} scenes`));
  }
  if (regola.luci === "spegni") pezzi.push(t("luci spente", "lights off"));
  if (regola.tapparelle === "chiudi") pezzi.push(t("tapparelle chiuse", "shutters closed"));
  if (regola.tapparelle === "apri") pezzi.push(t("tapparelle aperte", "shutters open"));
  if (regola.clima === "spegni") pezzi.push(t("clima spento", "climate off"));
  else if (typeof regola.clima === "number") {
    const quanto = gradi(regola.clima);
    pezzi.push(t(`clima a ${quanto}`, `climate at ${quanto}`));
  }
  return pezzi.join(" · ");
}

/** Cosa farebbe adesso: la stessa regola della casa, sugli stati di adesso.
 * «Adesso spegnerebbe 6 luci e chiuderebbe 4 tapparelle.» */
export function cosaFarebbeAdesso(modo, impostazioni, states = {}) {
  const chiamate = chiamateDelModo(modo, impostazioni, Object.entries(states || {}));
  const conta = {};
  for (const { data, cosa } of chiamate) {
    const quante = Array.isArray(data.entity_id) ? data.entity_id.length : 1;
    conta[cosa] = (conta[cosa] || 0) + quante;
  }
  return conta;
}

/** «6 luci, 4 tapparelle»: quante cose di ogni tipo. Vuoto se nessuna. */
export function elencoDelFatto(conta = {}) {
  const pezzi = [];
  const n = (quante, uno, tanti) => (quante === 1 ? uno : tanti);
  if (conta.scene) {
    const q = conta.scene;
    pezzi.push(n(q, t("1 scena", "1 scene"), t(`${q} scene`, `${q} scenes`)));
  }
  if (conta.luci) {
    const q = conta.luci;
    pezzi.push(n(q, t("1 luce", "1 light"), t(`${q} luci`, `${q} lights`)));
  }
  if (conta.tapparelle) {
    const q = conta.tapparelle;
    pezzi.push(n(q, t("1 tapparella", "1 shutter"), t(`${q} tapparelle`, `${q} shutters`)));
  }
  if (conta.clima) {
    const q = conta.clima;
    pezzi.push(n(q, t("1 clima", "1 climate unit"), t(`${q} clima`, `${q} climate units`)));
  }
  return pezzi.join(", ");
}

export function adessoInParole(conta) {
  const elenco = elencoDelFatto(conta);
  if (!elenco)
    return t("Adesso non ci sarebbe niente da fare", "Right now there would be nothing to do");
  return t(`Adesso toccherebbe ${elenco}`, `Right now it would touch ${elenco}`);
}

const ora = (istante) =>
  new Date(istante).toLocaleTimeString(locale(), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

/** L'ultima volta, detta: «Ultima volta: Notte alle 23:12 · 6 luci, 4 tapparelle». */
export function lUltimaVolta(ultimo, adesso = Date.now()) {
  if (!ultimo || !Number.isFinite(ultimo.alle)) return "";
  const alle = ora(ultimo.alle);
  const oggi = new Date(ultimo.alle).toDateString() === new Date(adesso).toDateString();
  const quando = oggi
    ? t(`alle ${alle}`, `at ${alle}`)
    : `${new Date(ultimo.alle).toLocaleDateString(locale(), { weekday: "long" })} ${t(`alle ${alle}`, `at ${alle}`)}`;
  const fatto = elencoDelFatto(ultimo.fatto);
  const nome =
    ultimo.da === "navigatore"
      ? t("Rientro col navigatore", "Coming home by navigator")
      : nomeDelModo(ultimo.modo);
  const parte = t(`Ultima volta: ${nome} ${quando}`, `Last time: ${nome} ${quando}`);
  const cosa = fatto ? ` · ${fatto}` : "";
  const errori = ultimo.errori
    ? ` · ${t(`${ultimo.errori} non riuscite`, `${ultimo.errori} failed`)}`
    : "";
  return `${parte}${cosa}${errori}`;
}

/* ── il riquadro in Sicurezza ───────────────────────────────────────────── */

export function riquadroDeiModi(impostazioni, ultimo = null, assente = false) {
  if (!impostazioni.attivi) return "";
  const righe = MODI_DELLA_CASA.filter((modo) => laRegolaFaQualcosa(impostazioni[modo])).map(
    (modo) => `<div class="dm-mc-riga" data-modo="${modo}">
        <b>${esc(nomeDelModo(modo))}</b><span>${esc(
          [
            cosaFaLaRegola(impostazioni[modo]),
            modo === "rientro" && impostazioni.arrivo?.attivo
              ? arrivoInBreve(impostazioni.arrivo)
              : "",
          ]
            .filter(Boolean)
            .join(" · "),
        )}</span>
      </div>`,
  );
  if (!righe.length) return "";
  const sotto = assente
    ? t("Serve l'add-on: è la casa a farlo", "Needs the add-on: the home does it")
    : lUltimaVolta(ultimo);
  return `<div class="dm-mc-testa"><strong>${esc(t("La casa, da sola", "The home, by itself"))}</strong>${
    sotto ? `<small>${esc(sotto)}</small>` : ""
  }</div><div class="dm-mc-righe">${righe.join("")}</div>`;
}

function riquadroInPagina(shell) {
  const gia = shell.querySelector(":scope > [data-dm-modi-casa]");
  if (gia) return gia;
  const riquadro = doc.createElement("section");
  riquadro.className = "dm-mc";
  riquadro.dataset.dmModiCasa = "true";
  const sopra =
    shell.querySelector(":scope > [data-dm-sec-testi]") ||
    shell.querySelector(":scope > #alarm-stage") ||
    shell.querySelector(":scope > .dm-sec-mast");
  if (sopra) sopra.after(riquadro);
  else shell.prepend(riquadro);
  return riquadro;
}

export function disegnaIModiInSicurezza(impostazioni = leImpostazioni()) {
  const shell = doc?.querySelector?.("#page-security .dm-sec-shell");
  if (!shell) return false;
  const markup = riquadroDeiModi(impostazioni, state.ponte?.ultimo, state.assente);
  if (!markup) {
    shell.querySelector(":scope > [data-dm-modi-casa]")?.remove();
    return false;
  }
  const riquadro = riquadroInPagina(shell);
  if (riquadro.innerHTML !== markup) riquadro.innerHTML = markup;
  return true;
}

/* ── la casa ────────────────────────────────────────────────────────────── */

async function chiediAllaCasa(forza = false) {
  /* Spenti, non c'e' niente da chiedere: chi non li usa non li paga. La
   * Notte automatica chiede da sola, quando la sua scheda e' aperta. */
  if (state.chiedendo || (!leImpostazioni().attivi && !forza)) return;
  if (!paginaVisibile("page-security") && !forza) return;
  const adesso = Date.now();
  if (!forza && adesso - state.chiestoIl < OGNI - 1000) return;
  state.chiedendo = true;
  state.chiestoIl = adesso;
  try {
    state.ponte = await chiediAHomeAssistant({ type: "ponte/modi-della-casa/stato" }, 8000);
    state.assente = false;
    /* La Notte automatica aperta: se il codice c'e' ora lo si sa. */
    const notte = doc?.getElementById?.(NOTTE_ID);
    if (notte) aggiornaLaNotte(notte);
  } catch (errore) {
    const detto = clean(errore?.message);
    state.assente = /non conosco|unknown/i.test(detto);
    if (detto === "socket") state.chiestoIl = adesso - OGNI + 5000;
  } finally {
    state.chiedendo = false;
  }
  schedule();
}

/* ── la scheda nella configurazione ─────────────────────────────────────── */

function scelta(valore, attuale, parola) {
  return `<option value="${esc(valore)}"${String(attuale) === String(valore) ? " selected" : ""}>${esc(parola)}</option>`;
}

/** «anche 10 min prima, col navigatore» */
function arrivoInBreve(arrivo) {
  return t(
    `anche ${arrivo.minuti} min prima, col navigatore`,
    `also ${arrivo.minuti} min before, by navigator`,
  );
}

/* Sotto il rientro: farlo anche arrivando col navigatore, qualche minuto
 * prima. Lo fa il ponte quando l'app glielo dice (`ponte/src/i-modi-della-casa.js`). */
function arrivoMarkup(arrivo) {
  const minuti = MINUTI_DELL_ARRIVO.map((m) =>
    scelta(m, arrivo.minuti, t(`${m} minuti prima`, `${m} minutes before`)),
  ).join("");
  return `<div class="dm-mc-arrivo">
    <label class="dm-mc-arrivo-si">
      <input type="checkbox" data-mc-arrivo${arrivo.attivo ? " checked" : ""}>
      <span class="dm-mc-attivi-testo">
        <b>${esc(t("Anche quando arrivi col navigatore", "Also when you arrive by navigator"))}</b>
        <small>${esc(
          t(
            "Col navigatore dell'app GdAHome verso casa — sul telefono, Android Auto o CarPlay — la casa fa il rientro qualche minuto prima che arrivi, e accende il clima se è spento. Il cancello resta un tasto e l'antifurto non si tocca. Se in casa c'è già qualcuno non fa niente. Serve la zona Casa di Home Assistant.",
            "With the GdAHome app's navigator heading home — on the phone, Android Auto or CarPlay — the home does the coming-home rule a few minutes before you arrive, and turns the climate on if it is off. The gate stays a button and the alarm is not touched. If someone is already home it does nothing. Home Assistant's Home zone is needed.",
          ),
        )}</small>
      </span>
    </label>
    <label class="dm-mc-campo"><span>${esc(t("Quanto prima", "How early"))}</span>
      <select class="ed-input" data-mc-arrivo-minuti>${minuti}</select></label>
  </div>`;
}

/* Gli elenchi si allungano col cercatore: un tasto con la sua parola, non una
 * lente da sola accanto al campo (le lenti nude sono sparite dall'editor). */
function tastoAggiungi(id) {
  return `<button type="button" class="dm-mc-aggiungi" data-mc-pick="${id}" aria-label="${esc(
    t("Scegli entità", "Choose entity"),
  )}">＋ ${esc(t("Aggiungi", "Add"))}</button>`;
}

function cartaDelModo(modo, regola, impostazioni, states) {
  const climaScelta =
    regola.clima === "" ? "" : regola.clima === "spegni" ? "spegni" : "temperatura";
  const temperatura = typeof regola.clima === "number" ? regola.clima : "";
  const id = `dm-mc-cerca-${modo}`;
  return `<div class="dm-mc-modo" data-mc-modo="${modo}">
    <div class="dm-mc-modo-testa">
      <b>${esc(nomeDelModo(modo))}</b>
      <small>${esc(quandoScatta(modo))}</small>
    </div>
    <div class="dm-mc-campi">
      <label class="dm-mc-campo"><span>${esc(t("Luci", "Lights"))}</span>
        <select class="ed-input" data-mc-luci>${scelta("", regola.luci, t("Non toccarle", "Leave them"))}${scelta(
          "spegni",
          regola.luci,
          t("Spegnile tutte", "Turn them all off"),
        )}</select></label>
      <label class="dm-mc-campo"><span>${esc(t("Tapparelle", "Shutters"))}</span>
        <select class="ed-input" data-mc-tapparelle>${scelta("", regola.tapparelle, t("Non toccarle", "Leave them"))}${scelta(
          "chiudi",
          regola.tapparelle,
          t("Chiudile", "Close them"),
        )}${modo === "rientro" ? scelta("apri", regola.tapparelle, t("Aprile", "Open them")) : ""}</select></label>
      <label class="dm-mc-campo"><span>${esc(t("Clima", "Climate"))}</span>
        <span class="dm-mc-clima">
          <select class="ed-input" data-mc-clima>${scelta("", climaScelta, t("Non toccarlo", "Leave it"))}${scelta(
            "spegni",
            climaScelta,
            t("Spegnilo", "Turn it off"),
          )}${scelta("temperatura", climaScelta, t("Portalo a…", "Set it to…"))}</select>
          <input class="ed-input" data-mc-gradi type="number" min="5" max="30" step="0.5" value="${esc(
            temperatura,
          )}" placeholder="18" aria-label="${esc(t("Gradi", "Degrees"))}"${climaScelta === "temperatura" ? "" : " hidden"}>
        </span></label>
    </div>
    <label class="dm-mc-campo"><span>${esc(t("Scene e script", "Scenes and scripts"))}</span>
        <span class="ed-form-row"><textarea class="ed-input mono dm-mc-elenco" data-mc-scene rows="1" placeholder="scene.buonanotte" autocomplete="off" spellcheck="false">${esc(regola.scene.join(", "))}</textarea><input id="${id}" type="hidden" data-mc-cerca="${modo}">${tastoAggiungi(id)}</span></label>
    <small class="dm-mc-adesso" data-mc-adesso>${esc(
      laRegolaFaQualcosa(regola)
        ? adessoInParole(cosaFarebbeAdesso(modo, impostazioni, states))
        : "",
    )}</small>${modo === "rientro" ? arrivoMarkup(impostazioni.arrivo) : ""}
  </div>`;
}

export function schedaDeiModiMarkup(impostazioni, states = {}) {
  const carte = MODI_DELLA_CASA.map((modo) =>
    cartaDelModo(modo, impostazioni[modo], impostazioni, states),
  ).join("");
  return `<div class="ed-sec-title">🏠 ${esc(t("Cosa fa la casa", "What the home does"))}</div>
    <p class="ed-intro dm-mc-intro">${esc(
      t(
        "Quando l'antifurto passa a Casa, Notte o Fuori — o quando lo disinserisci — la casa fa da sola quello che scegli qui: spegne le luci, chiude le tapparelle, porta il clima a una temperatura, lancia le tue scene. Vale da qualunque parte arrivi il comando: la plancia, l'app, il pannello, il telecomando. Lo fa l'add-on, anche a pagine chiuse.",
        "When the alarm switches to Home, Night or Away — or when you disarm it — the home does by itself what you choose here: turns off the lights, closes the shutters, sets the climate to a temperature, runs your scenes. It works wherever the command comes from: the dashboard, the app, the wall panel, the remote. The add-on does it, even with no page open.",
      ),
    )}</p>
    <label class="dm-mc-attivi">
      <input type="checkbox" data-mc-attivi${impostazioni.attivi ? " checked" : ""}>
      <span class="dm-mc-attivi-testo">
        <b>${esc(t("Lascia fare alla casa", "Let the home do it"))}</b>
        <small>${esc(
          t(
            "Spento, la casa non tocca niente: le regole restano scritte qui.",
            "When off, the home touches nothing: the rules stay written here.",
          ),
        )}</small>
      </span>
    </label>
    <div class="dm-mc-modi">${carte}</div>
    <label class="dm-mc-campo dm-mc-tranne"><span>${esc(
      t("Da lasciare sempre stare", "Always leave alone"),
    )}</span>
      <span class="ed-form-row"><textarea class="ed-input mono dm-mc-elenco" data-mc-tranne rows="2" placeholder="light.lumino, cover.lucernario" autocomplete="off" spellcheck="false">${esc(impostazioni.tranne.join(", "))}</textarea><input id="dm-mc-cerca-tranne" type="hidden" data-mc-cerca="tranne">${tastoAggiungi("dm-mc-cerca-tranne")}</span>
      <small>${esc(
        t(
          "Luci, tapparelle e clima che nessun modo deve toccare: il lumino della cameretta, il lucernario. Cancelli e porte del garage non si toccano mai.",
          "Lights, shutters and climate units no mode should touch: the night light, the skylight. Gates and garage doors are never touched.",
        ),
      )}</small>
    </label>
    <output class="dm-todo-ed-error" data-mc-error></output>
    <button type="button" class="ed-save-btn" data-mc-salva>💾 ${esc(t("Salva", "Save"))}</button>`;
}

/* Sotto i testi della sicurezza quando ci sono, se no sotto i tasti su
 * misura, le modalita' o la casella della centrale: la stessa fila. */
function doveVaLaScheda() {
  const casella = casellaDellaCentrale();
  if (!casella) return null;
  return (
    doc.getElementById("dm-testi-sicurezza") ||
    doc.getElementById("dm-antifurto-su-misura") ||
    doc.getElementById("dm-alarm-modes") ||
    casella
  );
}

export function ensureSchedaDeiModi() {
  const sopra = doveVaLaScheda();
  let blocco = doc?.getElementById?.(BLOCK_ID);
  if (!sopra) {
    blocco?.remove();
    doc?.getElementById?.(NOTTE_ID)?.remove();
    return false;
  }
  if (!blocco) {
    blocco = doc.createElement("section");
    blocco.id = BLOCK_ID;
    blocco.className = "dm-mc-scheda";
    /* Nessuna tessera in Home: la casella non deve prendere l'interruttore
     * «Nel widget» che hanno le altre. */
    blocco.setAttribute(SENZA_TESSERA, "");
    sopra.after(blocco);
  } else if (blocco.previousElementSibling !== sopra) {
    sopra.after(blocco);
  }
  const impostazioni = leImpostazioni();
  const firma = firmaDeiModi(impostazioni);
  /* Si rifa' solo quando cambia quello che e' salvato: le caselle restano
   * sotto le dita di chi sta scrivendo. */
  if (blocco.dataset.firma !== firma) {
    blocco.dataset.firma = firma;
    blocco.innerHTML = schedaDeiModiMarkup(impostazioni, allStates());
    ensureLaNotte(blocco);
    return true;
  }
  return ensureLaNotte(blocco);
}

const elencoScritto = (testo) =>
  clean(testo)
    .split(/[\s,;]+/)
    .map((pezzo) => pezzo.trim())
    .filter(Boolean);

/** Le regole come sono scritte nella scheda, e la prima casella sbagliata. */
export function regoleDellaScheda(blocco) {
  const grezzo = { attivi: Boolean(blocco.querySelector("[data-mc-attivi]")?.checked) };
  for (const carta of blocco.querySelectorAll("[data-mc-modo]")) {
    const modo = carta.dataset.mcModo;
    const clima = carta.querySelector("[data-mc-clima]")?.value || "";
    let climaValore = clima === "spegni" ? "spegni" : "";
    if (clima === "temperatura") {
      const gradiScritti = Number(
        String(carta.querySelector("[data-mc-gradi]")?.value).replace(",", "."),
      );
      if (!Number.isFinite(gradiScritti) || gradiScritti < 5 || gradiScritti > 30)
        return {
          errore: t(
            "La temperatura va da 5 a 30 gradi.",
            "The temperature goes from 5 to 30 degrees.",
          ),
        };
      climaValore = gradiScritti;
    }
    const scene = elencoScritto(carta.querySelector("[data-mc-scene]")?.value);
    const sbagliata = scene.find((id) => !/^(scene|script)\.[a-z0-9_]+$/i.test(id));
    if (sbagliata)
      return {
        errore: t(
          `«${sbagliata}» non è una scena né uno script: serve qualcosa come scene.buonanotte.`,
          `“${sbagliata}” is neither a scene nor a script: something like scene.goodnight is needed.`,
        ),
      };
    grezzo[modo] = {
      luci: carta.querySelector("[data-mc-luci]")?.value || "",
      tapparelle: carta.querySelector("[data-mc-tapparelle]")?.value || "",
      clima: climaValore,
      scene,
    };
  }
  const tranne = elencoScritto(blocco.querySelector("[data-mc-tranne]")?.value);
  const strana = tranne.find((id) => !/^[a-z_]+\.[a-z0-9_]+$/i.test(id));
  if (strana)
    return {
      errore: t(
        `«${strana}» non è un'entità: serve qualcosa come light.lumino.`,
        `“${strana}” is not an entity: something like light.night_light is needed.`,
      ),
    };
  grezzo.tranne = tranne;
  grezzo.arrivo = {
    attivo: Boolean(blocco.querySelector("[data-mc-arrivo]")?.checked),
    minuti: Number(blocco.querySelector("[data-mc-arrivo-minuti]")?.value),
  };
  /* La Notte automatica ha la sua scheda e il suo «Salva»: qui si tiene
   * com'e' salvata. */
  grezzo.notteAutomatica = leImpostazioni().notteAutomatica;
  return { regole: impostazioniPulite(grezzo) };
}

function salva(regole) {
  writeJsonIfChanged(CHIAVE_MODI_DELLA_CASA, regole);
  schedule();
  void chiediAllaCasa(true);
}

function aggiornaLAdesso(blocco) {
  const { regole } = regoleDellaScheda(blocco);
  if (!regole) return;
  const states = allStates();
  for (const carta of blocco.querySelectorAll("[data-mc-modo]")) {
    const modo = carta.dataset.mcModo;
    const campo = carta.querySelector("[data-mc-adesso]");
    const testo = laRegolaFaQualcosa(regole[modo])
      ? adessoInParole(cosaFarebbeAdesso(modo, regole, states))
      : "";
    if (campo && campo.textContent !== testo) campo.textContent = testo;
  }
}

function onClick(event) {
  const notte = doc?.getElementById?.(NOTTE_ID);
  if (notte?.contains(event.target)) {
    onClickDellaNotte(event, notte);
    return;
  }
  const blocco = doc?.getElementById?.(BLOCK_ID);
  if (!blocco || !blocco.contains(event.target)) return;
  const cerca = event.target.closest("[data-mc-pick]");
  if (cerca) {
    event.preventDefault();
    const campo = doc.getElementById(clean(cerca.dataset.mcPick));
    if (campo) root.wzPickEntity?.(campo);
    return;
  }
  if (!event.target.closest("[data-mc-salva]")) return;
  event.preventDefault();
  const errore = blocco.querySelector("[data-mc-error]");
  const { regole, errore: detto } = regoleDellaScheda(blocco);
  if (detto) {
    if (errore) errore.textContent = detto;
    return;
  }
  if (errore) errore.textContent = "";
  salva(regole);
  ensureSchedaDeiModi();
  root.edToast?.(t("💾 Regole salvate", "💾 Rules saved"));
}

/* Quello che il cercatore sceglie finisce in una casella nascosta: lo si
 * aggiunge all'elenco accanto, invece di sostituirlo. */
function aggiungiDalCercatore(nascosta, blocco) {
  const scelto = clean(nascosta.value);
  nascosta.value = "";
  if (!scelto) return;
  const dove =
    nascosta.dataset.mcCerca === "tranne"
      ? blocco.querySelector("[data-mc-tranne]")
      : blocco.querySelector(`[data-mc-modo="${nascosta.dataset.mcCerca}"] [data-mc-scene]`);
  if (!dove) return;
  const elenco = elencoScritto(dove.value);
  if (!elenco.includes(scelto)) elenco.push(scelto);
  dove.value = elenco.join(", ");
}

function onCambio(event) {
  const notte = doc?.getElementById?.(NOTTE_ID);
  if (notte?.contains(event.target)) {
    onCambioDellaNotte(event, notte);
    return;
  }
  const blocco = doc?.getElementById?.(BLOCK_ID);
  if (!blocco || !blocco.contains(event.target)) return;
  const nascosta = event.target.closest?.("[data-mc-cerca]");
  if (nascosta) aggiungiDalCercatore(nascosta, blocco);
  const clima = event.target.closest?.("[data-mc-clima]");
  if (clima) {
    const gradiCampo = clima.parentElement?.querySelector("[data-mc-gradi]");
    if (gradiCampo) gradiCampo.hidden = clima.value !== "temperatura";
  }
  /* L'interruttore si applica da solo, come quello dei testi: e' una
   * risposta a una domanda. Salva soltanto lui. */
  const casella = event.target.closest?.("[data-mc-attivi]");
  if (casella) {
    const regole = { ...leImpostazioni(), attivi: casella.checked };
    salva(regole);
    blocco.dataset.firma = firmaDeiModi(impostazioniPulite(regole));
    return;
  }
  aggiornaLAdesso(blocco);
}


/* ── la Notte automatica ───────────────────────────────────────────────── */

/* La firma della scheda dei modi: senza la Notte automatica, che ha la sua
 * scheda — salvare l'una non deve rifare l'altra sotto le dita. */
function firmaDeiModi(impostazioni) {
  const { notteAutomatica: _notte, ...modi } = impostazioni;
  return JSON.stringify(modi);
}

/** Le centrali che sanno la Notte, in ordine di nome. */
export function centraliConLaNotte(states = {}) {
  return Object.entries(states || {})
    .filter(([id, st]) => id.startsWith("alarm_control_panel.") && centraleSaLaNotte(st))
    .map(([id, st]) => ({ id, nome: clean(st?.attributes?.friendly_name) || id }))
    .sort((a, b) => a.nome.localeCompare(b.nome, locale()));
}

/* La centrale della scheda: quella scelta, o la prima che sa la Notte. */
function centraleScelta(notte, centrali) {
  if (notte.centrale) return notte.centrale;
  return centrali[0]?.id || "";
}

/** Se la centrale vuole il codice per una delle due cose che la casa fa. */
export function laNotteVuoleIlCodice(stato) {
  return (
    laCentraleVuoleIlCodice(stato, "alarm_arm_night") ||
    laCentraleVuoleIlCodice(stato, "alarm_disarm")
  );
}

/**
 * Cosa fara' la Notte automatica, in parole. `codice`: `true` salvato,
 * `false` manca (e serve), `null` non serve o non si sa.
 */
export function raccontoDellaNotte(notte, { codice = null } = {}) {
  const n = notteAutomaticaPulita(notte);
  const righe = [
    t(
      `Ogni sera alle ${n.sera}, se l'antifurto è disinserito, mette la Notte. Se c'è il Totale non lo tocca.`,
      `Every evening at ${n.sera}, if the alarm is disarmed, it sets Night mode. If Away is on, it leaves it alone.`,
    ),
    t(
      `Di notte, se togli il Totale e l'antifurto resta disinserito per ${n.minuti} minuti, rimette la Notte.`,
      `At night, if you turn Away off and the alarm stays disarmed for ${n.minuti} minutes, it sets Night mode again.`,
    ),
    t(
      `Alle ${n.mattina} toglie la Notte. Il Totale resta com'è.`,
      `At ${n.mattina} it turns Night mode off. Away stays as it is.`,
    ),
    t(
      "Se dopo un minuto la Notte non c'è — una finestra aperta — te lo dice sul telefono.",
      "If Night mode is not on after a minute — an open window — it tells you on your phone.",
    ),
  ];
  if (codice === false)
    righe.push(
      t(
        "⚠️ Manca il codice della centrale: finché non lo salvi, la Notte automatica non parte.",
        "⚠️ The panel code is missing: until you save it, Automatic Night does not start.",
      ),
    );
  if (minutiDellOra(n.sera) === minutiDellOra(n.mattina))
    righe.push(
      t(
        "⚠️ La sera e la mattina sono la stessa ora: non c'è una notte da guardare.",
        "⚠️ Evening and morning are the same time: there is no night to watch.",
      ),
    );
  return righe;
}

/* Il codice: c'e' nel ponte? `null` se non si sa (la casa non ha risposto). */
function codiceNelPonte(centrale) {
  const lista = state.ponte?.notteAutomatica?.conCodice;
  if (!Array.isArray(lista)) return null;
  return lista.includes(centrale);
}

function statoDelCodice(centrale) {
  const salvato = codiceNelPonte(centrale);
  if (salvato === true)
    return t(
      "✓ Codice salvato nell'add-on. Non si rilegge: per cambiarlo scrivine uno nuovo.",
      "✓ Code saved in the add-on. It cannot be read back: to change it, type a new one.",
    );
  if (salvato === false)
    return t(
      "Nessun codice salvato: senza, la Notte automatica non parte.",
      "No code saved: without it, Automatic Night does not start.",
    );
  return t(
    "Il codice si salva solo nell'add-on, mai nella plancia né sui telefoni.",
    "The code is saved only in the add-on, never in the dashboard or on phones.",
  );
}

export function laNotteMarkup(impostazioni, states = {}) {
  const notte = impostazioni.notteAutomatica;
  const centrali = centraliConLaNotte(states);
  const scelta0 = centraleScelta(notte, centrali);
  const opzioni = centrali.map((c) => scelta(c.id, scelta0, c.nome));
  /* Quella salvata che oggi non c'e' (o non sa piu' la Notte) resta in
   * elenco, detta per quello che e'. */
  if (notte.centrale && !centrali.some((c) => c.id === notte.centrale))
    opzioni.unshift(
      scelta(notte.centrale, scelta0, `${notte.centrale} — ${t("non trovata", "not found")}`),
    );
  const minuti = MINUTI_DOPO_IL_TOTALE.map((m) =>
    scelta(m, notte.minuti, t(`${m} minuti`, `${m} minutes`)),
  ).join("");
  const vuoleIlCodice = laNotteVuoleIlCodice(states?.[scelta0]);
  return `<div class="ed-sec-title">🌙 ${esc(t("Notte automatica", "Automatic Night"))}</div>
    <p class="ed-intro dm-mc-intro">${esc(
      t(
        "La casa mette la Notte da sola la sera e la toglie la mattina, all'ora che scegli. Se di notte togli il Totale, dopo qualche minuto rimette la Notte. Il Totale non lo tocca mai. Lo fa l'add-on, anche a pagine chiuse.",
        "The home sets Night mode by itself in the evening and turns it off in the morning, at the time you choose. If you turn Away off at night, after a few minutes it sets Night mode again. It never touches Away. The add-on does it, even with no page open.",
      ),
    )}</p>
    <label class="dm-mc-attivi">
      <input type="checkbox" data-na-attiva${notte.attiva ? " checked" : ""}${centrali.length || notte.centrale ? "" : " disabled"}>
      <span class="dm-mc-attivi-testo">
        <b>${esc(t("Metti la Notte da sola", "Set Night mode by itself"))}</b>
        <small>${esc(
          centrali.length || notte.centrale
            ? t(
                "Quando è spenta, l'antifurto resta come lo lasci tu.",
                "When off, the alarm stays as you leave it.",
              )
            : t(
                "Nessuna centrale sa inserire la Notte.",
                "No alarm panel can arm Night mode.",
              ),
        )}</small>
      </span>
    </label>
    <div class="dm-mc-modo dm-na-carta">
      <div class="dm-mc-campi">
        <label class="dm-mc-campo"><span>${esc(t("Centrale", "Alarm panel"))}</span>
          <select class="ed-input" data-na-centrale>${opzioni.join("")}</select></label>
        <label class="dm-mc-campo"><span>${esc(t("La sera, alle", "In the evening, at"))}</span>
          <input class="ed-input" type="time" data-na-sera value="${esc(notte.sera)}"></label>
        <label class="dm-mc-campo"><span>${esc(t("La mattina, alle", "In the morning, at"))}</span>
          <input class="ed-input" type="time" data-na-mattina value="${esc(notte.mattina)}"></label>
        <label class="dm-mc-campo"><span>${esc(t("Totale tolto di notte: Notte dopo", "Away off at night: Night after"))}</span>
          <select class="ed-input" data-na-minuti>${minuti}</select></label>
      </div>
      <div class="dm-na-codice" data-na-codice${vuoleIlCodice ? "" : " hidden"}>
        <label class="dm-mc-campo"><span>${esc(t("Codice della centrale", "Alarm panel code"))}</span>
          <span class="dm-na-riga"><input class="ed-input" type="password" inputmode="numeric" autocomplete="off" spellcheck="false" data-na-codice-campo placeholder="••••" aria-label="${esc(
            t("Codice della centrale", "Alarm panel code"),
          )}"><button type="button" class="dm-mc-aggiungi" data-na-codice-salva>🔒 ${esc(
            t("Salva il codice", "Save the code"),
          )}</button><button type="button" class="dm-mc-aggiungi" data-na-codice-togli${
            codiceNelPonte(scelta0) === true ? "" : " hidden"
          }>🗑 ${esc(t("Togli il codice", "Remove the code"))}</button></span>
          <small data-na-codice-stato>${esc(statoDelCodice(scelta0))}</small></label>
      </div>
      <ul class="dm-na-racconto" data-na-racconto></ul>
    </div>
    <output class="dm-todo-ed-error" data-na-error></output>
    <button type="button" class="ed-save-btn" data-na-salva>💾 ${esc(t("Salva", "Save"))}</button>`;
}

/** La Notte automatica com'e' scritta nella scheda, o l'errore. */
export function laNotteDellaScheda(blocco) {
  const sera = clean(blocco.querySelector("[data-na-sera]")?.value);
  const mattina = clean(blocco.querySelector("[data-na-mattina]")?.value);
  if (minutiDellOra(sera) === null || minutiDellOra(mattina) === null)
    return {
      errore: t("Scrivi l'ora della sera e quella della mattina.", "Enter the evening and the morning time."),
    };
  if (sera === mattina)
    return {
      errore: t(
        "La sera e la mattina devono essere ore diverse.",
        "Evening and morning must be different times.",
      ),
    };
  return {
    notte: notteAutomaticaPulita({
      attiva: Boolean(blocco.querySelector("[data-na-attiva]")?.checked),
      centrale: blocco.querySelector("[data-na-centrale]")?.value || "",
      sera,
      mattina,
      minuti: Number(blocco.querySelector("[data-na-minuti]")?.value),
    }),
  };
}

/* Il racconto e lo stato del codice: si aggiornano dove sono, senza rifare
 * i campi sotto le dita. */
function aggiornaLaNotte(blocco) {
  const states = allStates();
  const centrale = blocco.querySelector("[data-na-centrale]")?.value || "";
  const vuole = laNotteVuoleIlCodice(states?.[centrale]);
  const riquadro = blocco.querySelector("[data-na-codice]");
  if (riquadro && riquadro.hidden === vuole) riquadro.hidden = !vuole;
  const stato = blocco.querySelector("[data-na-codice-stato]");
  const detto = statoDelCodice(centrale);
  if (stato && stato.textContent !== detto) stato.textContent = detto;
  const togli = blocco.querySelector("[data-na-codice-togli]");
  const salvato = codiceNelPonte(centrale) === true;
  if (togli && togli.hidden === salvato) togli.hidden = !salvato;
  const sera = clean(blocco.querySelector("[data-na-sera]")?.value);
  const mattina = clean(blocco.querySelector("[data-na-mattina]")?.value);
  const attiva = Boolean(blocco.querySelector("[data-na-attiva]")?.checked);
  const righe = raccontoDellaNotte(
    {
      attiva,
      sera,
      mattina,
      minuti: Number(blocco.querySelector("[data-na-minuti]")?.value),
    },
    { codice: vuole && codiceNelPonte(centrale) === false ? false : null },
  );
  const testa = attiva
    ? t("Accesa, la casa fa così:", "On, the home does this:")
    : t("Se la accendi, la casa fa così:", "If you turn it on, the home does this:");
  const markup = `<li class="dm-na-testa">${esc(testa)}</li>${righe
    .map((riga) => `<li>${esc(riga)}</li>`)
    .join("")}`;
  const lista = blocco.querySelector("[data-na-racconto]");
  if (lista && lista.innerHTML !== markup) lista.innerHTML = markup;
  blocco.classList.toggle("dm-na-accesa", attiva);
}

function ensureLaNotte(modi) {
  let blocco = doc?.getElementById?.(NOTTE_ID);
  if (!modi?.isConnected) {
    blocco?.remove();
    return false;
  }
  if (!blocco) {
    blocco = doc.createElement("section");
    blocco.id = NOTTE_ID;
    blocco.className = "dm-mc-scheda dm-na";
    blocco.setAttribute(SENZA_TESSERA, "");
    modi.after(blocco);
  } else if (blocco.previousElementSibling !== modi) {
    modi.after(blocco);
  }
  const impostazioni = leImpostazioni();
  const states = allStates();
  const firma = JSON.stringify([
    impostazioni.notteAutomatica,
    centraliConLaNotte(states).map((c) => c.id),
  ]);
  let rifatta = false;
  if (blocco.dataset.firma !== firma) {
    blocco.dataset.firma = firma;
    blocco.innerHTML = laNotteMarkup(impostazioni, states);
    rifatta = true;
  }
  aggiornaLaNotte(blocco);
  /* Se il codice c'e' lo sa solo la casa: glielo si chiede, una volta al
   * minuto, finche' la scheda e' aperta. */
  if (Date.now() - state.chiestoIl >= OGNI) void chiediAllaCasa(true);
  return rifatta;
}

function salvaLaNotte(notte) {
  salva({ ...leImpostazioni(), notteAutomatica: notte });
}

/* Il codice salvato si toglie: l'add-on lo cancella dal suo file. */
function togliIlCodice(blocco) {
  const centrale = blocco.querySelector("[data-na-centrale]")?.value || "";
  if (!centrale) return;
  const poi = () => void mandaIlCodice(blocco, centrale, "");
  const messaggio = t(
    "L'add-on cancella il codice salvato. Senza, la Notte automatica non parte finché non ne scrivi uno nuovo.",
    "The add-on deletes the saved code. Without it, Automatic Night does not start until you type a new one.",
  );
  if (typeof root.confermaAzione === "function") {
    root.confermaAzione({
      icon: "🔒",
      title: t("Togliere il codice?", "Remove the code?"),
      message: messaggio,
      confirmLabel: t("Togli il codice", "Remove the code"),
      cancelLabel: t("Annulla", "Cancel"),
      onConfirm: poi,
    });
    return;
  }
  if (!root.confirm || root.confirm(messaggio)) poi();
}

async function salvaIlCodice(blocco) {
  const campo = blocco.querySelector("[data-na-codice-campo]");
  const errore = blocco.querySelector("[data-na-error]");
  const centrale = blocco.querySelector("[data-na-centrale]")?.value || "";
  const codice = clean(campo?.value);
  if (!centrale) return;
  if (!codice || /\s/.test(codice)) {
    if (errore)
      errore.textContent = t("Scrivi il codice, senza spazi.", "Type the code, without spaces.");
    return;
  }
  await mandaIlCodice(blocco, centrale, codice);
}

/* Al ponte: un codice lo salva, vuoto lo toglie. */
async function mandaIlCodice(blocco, centrale, codice) {
  const campo = blocco.querySelector("[data-na-codice-campo]");
  const errore = blocco.querySelector("[data-na-error]");
  try {
    await chiediAHomeAssistant({ type: "ponte/modi-della-casa/codice", centrale, codice }, 8000);
    if (campo) campo.value = "";
    if (errore) errore.textContent = "";
    const lista = new Set(state.ponte?.notteAutomatica?.conCodice || []);
    if (codice) lista.add(centrale);
    else lista.delete(centrale);
    state.ponte = {
      ...(state.ponte || {}),
      notteAutomatica: { ...(state.ponte?.notteAutomatica || {}), conCodice: [...lista] },
    };
    aggiornaLaNotte(blocco);
    root.edToast?.(
      codice
        ? t("🔒 Codice salvato nell'add-on", "🔒 Code saved in the add-on")
        : t("🔒 Codice tolto dall'add-on", "🔒 Code removed from the add-on"),
    );
  } catch (e) {
    const detto = clean(e?.message);
    if (errore)
      errore.textContent = /amministra|unauthorized/i.test(detto)
        ? t(
            "Il codice lo salva solo chi amministra la casa.",
            "Only a home administrator can save the code.",
          )
        : t(
            "Il codice non si è salvato: l'add-on non risponde.",
            "The code was not saved: the add-on does not answer.",
          );
  }
}

function onClickDellaNotte(event, blocco) {
  if (event.target.closest("[data-na-codice-salva]")) {
    event.preventDefault();
    void salvaIlCodice(blocco);
    return;
  }
  if (event.target.closest("[data-na-codice-togli]")) {
    event.preventDefault();
    togliIlCodice(blocco);
    return;
  }
  if (!event.target.closest("[data-na-salva]")) return;
  event.preventDefault();
  const errore = blocco.querySelector("[data-na-error]");
  const { notte, errore: detto } = laNotteDellaScheda(blocco);
  if (detto) {
    if (errore) errore.textContent = detto;
    return;
  }
  if (errore) errore.textContent = "";
  salvaLaNotte(notte);
  ensureSchedaDeiModi();
  root.edToast?.(t("💾 Notte automatica salvata", "💾 Automatic Night saved"));
}

function onCambioDellaNotte(event, blocco) {
  /* L'interruttore si applica da solo, come quello dei modi: salva lui e gli
   * orari scritti, se sono giusti. */
  if (event.target.closest?.("[data-na-attiva]")) {
    const { notte } = laNotteDellaScheda(blocco);
    const salvata = leImpostazioni().notteAutomatica;
    const nuova = { ...(notte || salvata), attiva: event.target.checked };
    salvaLaNotte(nuova);
    blocco.dataset.firma = "";
    ensureSchedaDeiModi();
    return;
  }
  aggiornaLaNotte(blocco);
}

function onScriveLaNotte(event) {
  const blocco = doc?.getElementById?.(NOTTE_ID);
  if (!blocco?.contains(event.target)) return;
  if (event.target.closest?.("[data-na-codice-campo]")) return;
  aggiornaLaNotte(blocco);
}

/* ── giro ──────────────────────────────────────────────────────────────── */

function repaint() {
  state.frame = 0;
  disegnaIModiInSicurezza();
  void chiediAllaCasa();
}

function schedule() {
  if (state.frame) return;
  state.frame = root.requestAnimationFrame?.(repaint) || root.setTimeout?.(repaint, 0) || 0;
}

export function installModiDellaCasa() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStyle(STYLE_ID, css());
  doc.addEventListener("click", onClick);
  doc.addEventListener("change", onCambio, true);
  doc.addEventListener("input", onScriveLaNotte, true);
  tieniIlBloccoNellaScheda("dmModiDellaCasa", ensureSchedaDeiModi);
  const agganciaLaVetrina = () => wrapFunction("renderSecurity", "__dmModiDellaCasa", schedule);
  agganciaLaVetrina();
  for (const evento of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:persistence-restored",
    "dashboardmodern:config-reset",
  ])
    root.addEventListener?.(evento, () => {
      agganciaLaVetrina();
      schedule();
    });
  quandoSiCambiaPagina(schedule);
  schedule();
  return true;
}

/* ── stile ─────────────────────────────────────────────────────────────── */

function css() {
  return `
    /* Il riquadro in Sicurezza: la stessa carta dei testi qui sopra. */
    .dm-mc{margin:0;padding:12px 14px;border-radius:20px;display:grid;gap:9px;
      border:1px solid var(--card-border,#e2e8f0);background:var(--card-bg,#fff)}
    .dm-mc-testa{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .dm-mc-testa strong{font-size:11px;font-weight:900;letter-spacing:.7px;text-transform:uppercase}
    .dm-mc-testa small{font-size:11.5px;font-weight:700;color:var(--secondary-text-color,#64748b)}
    .dm-mc-righe{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}
    .dm-mc-riga{display:grid;gap:2px;padding:9px 12px;border-radius:14px;min-width:0;
      border:1px solid var(--card-border,#e2e8f0);background:var(--surface-2,#f8fafc)}
    .dm-mc-riga b{font-size:13px;font-weight:850}
    .dm-mc-riga span{font-size:12px;font-weight:650;line-height:1.4;color:var(--text-dim,#64748b)}

    /* La scheda nella configurazione. */
    #ed-body .dm-mc-scheda{display:grid;gap:10px;margin:14px 0 4px}
    #ed-body .dm-mc-intro{margin:0}
    #ed-body .dm-mc-attivi{display:flex;align-items:flex-start;gap:11px;padding:11px 12px;min-width:0;
      border:1px solid var(--divider-color,#dbe4ee);border-radius:14px;
      background:var(--card-background-color,#fff);cursor:pointer}
    #ed-body .dm-mc-attivi input{flex:0 0 auto;width:19px;height:19px;margin-top:1px;
      accent-color:var(--primary-color,#0ea5e9)}
    #ed-body .dm-mc-attivi-testo{display:grid;gap:3px;min-width:0;flex:1 1 auto}
    #ed-body .dm-mc-attivi-testo b{font-size:13.5px;font-weight:750}
    #ed-body .dm-mc-attivi-testo small{font-size:11.5px;line-height:1.5;color:var(--secondary-text-color,#64748b)}
    #ed-body .dm-mc-modi{display:grid;gap:10px}
    #ed-body .dm-mc-modo{display:grid;gap:8px;padding:11px 12px;border-radius:14px;min-width:0;
      border:1px solid var(--divider-color,#dbe4ee);background:var(--card-background-color,#fff)}
    #ed-body .dm-mc-modo-testa{display:grid;gap:2px}
    #ed-body .dm-mc-modo-testa b{font-size:14px;font-weight:850}
    #ed-body .dm-mc-modo-testa small{font-size:11.5px;color:var(--secondary-text-color,#64748b)}
    #ed-body .dm-mc-campi{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:8px}
    #ed-body .dm-mc-campo{display:grid;gap:4px;min-width:0}
    #ed-body .dm-mc-campo > span:first-child{margin:0 2px;font-size:11px;font-weight:800;letter-spacing:.04em;
      text-transform:uppercase;color:var(--text-dim,#64748b)}
    #ed-body .dm-mc-campo > small{font-size:11.5px;line-height:1.5;color:var(--secondary-text-color,#64748b)}
    #ed-body .dm-mc-clima{display:flex;gap:6px;min-width:0}
    #ed-body .dm-mc-clima select{flex:1 1 auto;min-width:0}
    #ed-body .dm-mc-clima input{flex:0 0 72px;width:72px}
    #ed-body .dm-mc-aggiungi{flex:0 0 auto;align-self:flex-start;min-height:44px;padding:0 14px;border-radius:12px;
      border:1px solid var(--divider-color,#dbe4ee);background:var(--card-bg,#fff);color:var(--primary-color,#0ea5e9);
      font:inherit;font-size:13px;font-weight:800;white-space:nowrap;cursor:pointer}
    #ed-body .dm-mc-elenco{flex:1 1 auto;min-width:0;min-height:44px;resize:vertical;line-height:1.45;
      font-family:inherit}
    #ed-body .dm-mc-adesso{font-size:11.5px;font-weight:700;line-height:1.45;color:#0284c7}
    #ed-body .dm-mc-adesso:empty{display:none}
    #ed-body .dm-mc-arrivo{display:grid;gap:8px;padding-top:9px;border-top:1px dashed var(--divider-color,#dbe4ee)}
    #ed-body .dm-mc-arrivo-si{display:flex;align-items:flex-start;gap:11px;min-width:0;cursor:pointer}
    #ed-body .dm-mc-arrivo-si input{flex:0 0 auto;width:19px;height:19px;margin-top:1px;
      accent-color:var(--primary-color,#0ea5e9)}

    /* La Notte automatica: la stessa carta, un filo di notte quando e' accesa. */
    #ed-body .dm-na-carta{transition:border-color .2s ease}
    #ed-body .dm-na.dm-na-accesa .dm-na-carta{border-color:rgba(99,102,241,.45);
      background:linear-gradient(180deg,rgba(99,102,241,.07),transparent 70%),var(--card-background-color,#fff)}
    #ed-body .dm-na-codice{display:grid;gap:6px;padding-top:9px;border-top:1px dashed var(--divider-color,#dbe4ee)}
    #ed-body .dm-na-codice[hidden]{display:none}
    #ed-body .dm-na-riga{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0}
    #ed-body .dm-na-riga input{flex:1 1 160px;max-width:260px;min-width:0}
    #ed-body .dm-na-riga [hidden]{display:none}
    #ed-body .dm-na-racconto{display:grid;gap:5px;margin:0;padding:10px 12px;list-style:none;border-radius:12px;
      background:var(--surface-2,#f8fafc);border:1px solid var(--divider-color,#dbe4ee)}
    #ed-body .dm-na-racconto li{font-size:12.5px;font-weight:650;line-height:1.5;color:var(--primary-text-color,#0f172a)}
    #ed-body .dm-na-racconto li.dm-na-testa{font-size:11px;font-weight:850;letter-spacing:.04em;
      text-transform:uppercase;color:#6366f1}
  `;
}
