/* «Se cade internet», nella pagina Mini PC.
 *
 * Due pezzi, come le altre regole che la casa esegue da sola:
 *
 *  - **la scheda** nel Config del Mini PC, sotto il monitoraggio del server:
 *    l'interruttore, la presa del modem, gli altri dispositivi da riavviare
 *    (prese da spegnere e riaccendere, pulsanti «Riavvia» da premere) e i
 *    quattro tempi. Si salva in `cd_internet_caduto`, la configurazione della
 *    plancia che viaggia fra i dispositivi, e il ponte la legge da li';
 *  - **il riquadro** nella pagina, solo con la regola accesa: cosa sta facendo
 *    la casa adesso e com'e' andata l'ultima volta, chiesto all'add-on
 *    (`ponte/internet-caduto/stato`) una volta al minuto, solo con la pagina
 *    davanti.
 *
 * Le regole stanno in `core/internet-caduto.js`. Spenta di serie: una casa che
 * stacca la corrente al modem da sola non l'ha chiesta nessuno.
 */
import {
  CHIAVE_INTERNET_CADUTO,
  DISPOSITIVI_MAX,
  DOMINI_DEI_DISPOSITIVI,
  RIPROVA_DOPO_RESA,
  SCELTE,
  buonDispositivo,
  buonModem,
  impostazioniPulite,
  sensoreDellaRete,
  siPuoFare,
} from "../core/internet-caduto.js";
import { SENZA_TESSERA } from "../core/fuori-dai-widget.js";
import { reconcileEntityPickers } from "./entity-picker-guard-section.js";
import {
  allStates,
  chiediAHomeAssistant,
  clean,
  doc,
  esc,
  installStyle,
  locale,
  paginaVisibile,
  quandoSiCambiaPagina,
  readJson,
  root,
  t,
  tieniIlBloccoNellaScheda,
  writeJsonIfChanged,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_INTERNET_CADUTO__";
const STYLE_ID = "dm-internet-caduto-style";
const BLOCK_ID = "dm-internet-caduto";
const PAGINA = "page-server";
const state = (root[KEY] ||= {
  installed: false,
  frame: 0,
  ponte: null,
  assente: false,
  chiedendo: false,
  chiestoIl: 0,
});

/* Ogni quanto si richiede alla casa: un minuto, e solo con la pagina Mini PC
 * davanti. */
const OGNI = 60_000;

export function leImpostazioni() {
  return impostazioniPulite(readJson(CHIAVE_INTERNET_CADUTO, null));
}

/** L'entita' che dice se c'e' internet: la casella Internet del Mini PC. */
export function ilSensore() {
  return sensoreDellaRete((casella) => {
    const vivi = root.ENTITY_OVERRIDES;
    if (vivi && typeof vivi === "object" && clean(vivi[casella])) return vivi[casella];
    return readJson("cd_entity_overrides", {})?.[casella] || "";
  });
}

const nomeDi = (id, states = allStates()) => clean(states?.[id]?.attributes?.friendly_name) || id;

const ora = (istante) =>
  new Date(istante).toLocaleTimeString(locale() || "it", { hour: "2-digit", minute: "2-digit" });

const minuti = (ms) => Math.max(1, Math.round(ms / 60_000));

function quandoDetto(istante, adesso) {
  const giorno = new Date(istante);
  const oggi = new Date(adesso);
  const alle = ora(istante);
  if (giorno.toDateString() === oggi.toDateString())
    return t(`oggi alle ${alle}`, `today at ${alle}`);
  const data = giorno.toLocaleDateString(locale() || "it", { day: "numeric", month: "short" });
  return t(`il ${data} alle ${alle}`, `on ${data} at ${alle}`);
}

/** L'ultima volta, in una riga. */
export function lUltimaVolta(esito, adesso = Date.now()) {
  if (!esito) return "";
  const quando = quandoDetto(esito.alle, adesso);
  const durata = esito.caduto ? minuti(esito.alle - esito.caduto) : 0;
  const n = esito.giri;
  const giri = n === 1 ? t("1 riavvio", "1 restart") : t(`${n} riavvii`, `${n} restarts`);
  if (esito.tornato)
    return durata
      ? t(
          `Ultima volta ${quando}: internet tornato dopo ${durata} min, con ${giri}.`,
          `Last time ${quando}: internet back after ${durata} min, with ${giri}.`,
        )
      : t(`Ultima volta ${quando}: internet tornato.`, `Last time ${quando}: internet back.`);
  return t(
    `Ultima volta ${quando}: internet non è tornato dopo ${giri}.`,
    `Last time ${quando}: internet did not come back after ${giri}.`,
  );
}

/** Cosa sta facendo la casa adesso, in una riga. */
export function adessoInParole(stato, impostazioni, adesso = Date.now()) {
  if (!stato) return "";
  const n = stato.giri;
  const di = impostazioni.tentativi;
  const giro = t(`riavvio ${n} di ${di}`, `restart ${n} of ${di}`);
  switch (stato.fase) {
    case "spento":
      return t(
        `Rete spenta, si riaccende fra pochi secondi (${giro}).`,
        `Network off, back on in a few seconds (${giro}).`,
      );
    case "riacceso":
      return stato.modem === "on"
        ? t(
            `Modem riacceso, si aspetta internet (${giro}).`,
            `Modem back on, waiting for internet (${giro}).`,
          )
        : t(
            "Il modem non si è ancora riacceso: la casa glielo ridice.",
            "The modem is not back on yet: the home keeps telling it.",
          );
    case "resa": {
      const quando = ora((stato.alle || adesso) + RIPROVA_DOPO_RESA);
      return t(
        `Internet non è tornato: il modem resta acceso, si riprova alle ${quando}.`,
        `Internet did not come back: the modem stays on, retrying at ${quando}.`,
      );
    }
    default:
      if (stato.internet === false && stato.giuDa) {
        const da = minuti(adesso - stato.giuDa);
        const alle = ora(stato.giuDa + impostazioni.attesa * 60_000);
        return t(
          `Internet assente da ${da} min: se non torna, la casa riavvia la rete alle ${alle}.`,
          `Internet down for ${da} min: if it does not come back, the home restarts the network at ${alle}.`,
        );
      }
      if (stato.internet === true) return t("Internet c'è.", "Internet is up.");
      return "";
  }
}

/* Com'e' messo un dispositivo, adesso: una presa e' accesa, spenta o non
 * risponde; un pulsante non ha uno stato — si preme e basta. */
function statoDelDispositivo(id, stato) {
  if (id.startsWith("button."))
    return { tipo: "muto", ruolo: t("Pulsante", "Button"), detto: t("Si preme", "Gets pressed") };
  const ruolo = t("Presa", "Plug");
  if (stato === "on") return { tipo: "su", ruolo, detto: t("Acceso", "On") };
  if (stato === "off") return { tipo: "giu", ruolo, detto: t("Spento", "Off") };
  return { tipo: "assente", ruolo, detto: t("Non risponde", "Not responding") };
}

function rigaDelRiquadro(id, stato, states, ruolo = "") {
  const come = statoDelDispositivo(id, stato);
  return `<div class="dm-ic-riga" data-ic-stato="${come.tipo}" data-ic-entita="${esc(id)}">
      <b>${esc(ruolo || come.ruolo)}</b><i>${esc(come.detto)}</i><span>${esc(nomeDi(id, states))}</span>
    </div>`;
}

export function riquadroMarkup(impostazioni, ponte = null, assente = false, adesso = Date.now()) {
  if (!siPuoFare(impostazioni)) return "";
  const states = allStates();
  const statoDi = (id) => clean(states?.[id]?.state);
  /* «Mostrami nella sezione lo stato di tutti i dispositivi inseriti»: una
   * riga per ognuno, col suo stato, non un elenco di nomi in fila. Il modem
   * lo dice la casa, che lo ha appena comandato; gli altri li dice Home
   * Assistant. */
  const righe = [
    rigaDelRiquadro(
      impostazioni.modem,
      clean(ponte?.modem) || statoDi(impostazioni.modem),
      states,
      t("Modem", "Modem"),
    ),
    ...impostazioni.dispositivi.map((id) => rigaDelRiquadro(id, statoDi(id), states)),
  ];
  const detto = assente
    ? t("Serve l'add-on: è la casa a farlo", "Needs the add-on: the home does it")
    : [adessoInParole(ponte, impostazioni, adesso), lUltimaVolta(ponte?.esito, adesso)]
        .filter(Boolean)
        .join(" ");
  const attesa = impostazioni.attesa;
  const regola = t(
    `Dopo ${attesa} min senza internet la casa spegne e riaccende la rete, e riaccende il modem finché non è acceso.`,
    `After ${attesa} min without internet the home turns the network off and on, and turns the modem back on until it is on.`,
  );
  return `<div class="dm-ic-testa"><strong>🌐 ${esc(t("Se cade internet", "If internet drops"))}</strong>
      <small>${esc(regola)}</small></div>
    ${detto ? `<p class="dm-ic-adesso" data-ic-fase="${esc(ponte?.fase || "")}">${esc(detto)}</p>` : ""}
    <div class="dm-ic-righe">${righe.join("")}</div>`;
}

function riquadroInPagina(pagina) {
  let riquadro = pagina.querySelector(":scope [data-dm-internet-caduto]");
  if (!riquadro) {
    riquadro = doc.createElement("section");
    riquadro.className = "dm-ic";
    riquadro.dataset.dmInternetCaduto = "true";
  }
  /* Sopra il server Proxmox e le fasce delle macchine: la rete prima di
   * quello che ci gira sopra. */
  const sotto = pagina.querySelector("#dm-proxmox") || pagina.querySelector("#dm-macchine-fasce");
  if (sotto) {
    if (riquadro.nextElementSibling !== sotto) sotto.before(riquadro);
  } else if (!riquadro.parentElement) pagina.append(riquadro);
  return riquadro;
}

export function disegnaIlRiquadro(impostazioni = leImpostazioni()) {
  const pagina = doc?.getElementById?.(PAGINA);
  if (!pagina) return false;
  const markup = riquadroMarkup(impostazioni, state.ponte, state.assente);
  if (!markup) {
    pagina.querySelector("[data-dm-internet-caduto]")?.remove();
    return false;
  }
  const riquadro = riquadroInPagina(pagina);
  if (riquadro.innerHTML !== markup) riquadro.innerHTML = markup;
  return true;
}

async function chiediAllaCasa(forza = false) {
  if (state.chiedendo || !siPuoFare(leImpostazioni())) return;
  if (!paginaVisibile(PAGINA) && !forza) return;
  const adesso = Date.now();
  if (!forza && adesso - state.chiestoIl < OGNI - 1000) return;
  state.chiedendo = true;
  state.chiestoIl = adesso;
  try {
    state.ponte = await chiediAHomeAssistant({ type: "ponte/internet-caduto/stato" }, 8000);
    state.assente = false;
  } catch (errore) {
    const detto = clean(errore?.message);
    state.assente = /non conosco|unknown/i.test(detto);
    if (detto === "socket") state.chiestoIl = adesso - OGNI + 5000;
  } finally {
    state.chiedendo = false;
  }
  schedule();
}

/* ── la scheda nel Config del Mini PC ──────────────────────────────────── */

function scelte(nome, valori, attuale, parola) {
  return `<select class="ed-input" data-ic-${nome}>${valori
    .map(
      (v) => `<option value="${v}"${v === attuale ? " selected" : ""}>${esc(parola(v))}</option>`,
    )
    .join("")}</select>`;
}

/* «Dispositivi da riavviare non è come l'inserimento entità delle altre.»
 * Era una casella di testo con gli id separati da virgole. Adesso ogni
 * dispositivo e' un campo d'entita' della plancia, come la presa del modem:
 * `data-entity-input` e' il patto con cui la casella diventa la riga «Scegli
 * entità ›» con «Modifica» ed «Elimina» (`editor-slots-section.js`). */
let campiAltri = 0;
function rigaDelDispositivo(valore = "") {
  const id = `dm-ic-altro-${campiAltri++}`;
  return `<span class="ed-form-row dm-ic-altro" data-ic-altro><input id="${id}" class="ed-input mono" data-ic-dispositivo data-entity-input="true" data-domain="${DOMINI_DEI_DISPOSITIVI.join(
    " ",
  )}" value="${esc(valore)}" placeholder="switch.presa_router" aria-label="${esc(
    t("Dispositivo da riavviare", "Device to restart"),
  )}" autocomplete="off" spellcheck="false"></span>`;
}

function sensoreMarkup() {
  const sensore = ilSensore();
  if (!sensore)
    return `<p class="dm-ic-avviso">${esc(
      t(
        "Prima scegli qui sopra il parametro «Internet»: è lui che dice alla casa quando internet manca. Meglio un sensore binario dell'integrazione Ping.",
        "First choose the “Internet” parameter above: it tells the home when internet is down. A Ping integration binary sensor works best.",
      ),
    )}</p>`;
  return `<p class="dm-ic-sensore">${esc(t("Guarda", "Watches"))} <code>${esc(sensore)}</code>, ${esc(
    t("il parametro «Internet» qui sopra.", "the “Internet” parameter above."),
  )}</p>`;
}

export function schedaMarkup(impostazioni) {
  const sec = (s) => (s < 60 ? `${s} s` : `${s / 60} min`);
  const min = (m) => `${m} min`;
  const volte = (n) => (n === 1 ? t("1 volta", "once") : t(`${n} volte`, `${n} times`));
  return `<div class="ed-sec-title">🌐 ${esc(t("Se cade internet", "If internet drops"))}</div>
    <p class="ed-intro dm-ic-intro">${esc(
      t(
        "Quando internet manca, la casa spegne e riaccende il modem e i dispositivi che scegli qui — prese da staccare e riattaccare, pulsanti «Riavvia» da premere — poi controlla il modem: se non si è spento lo rispegne, se non si è riacceso glielo ridice finché non è acceso. Se internet non torna riprova col solo modem, fino alle volte scelte. Lo fa l'add-on, anche a pagine chiuse.",
        "When internet is down, the home turns off and on the modem and the devices you choose here — plugs to switch off and on, “Restart” buttons to press — then checks the modem: if it did not turn off it turns it off again, if it did not turn back on it keeps telling it until it is on. If internet does not come back it retries with the modem alone, up to the chosen times. The add-on does it, even with no page open.",
      ),
    )}</p>
    <label class="dm-ic-attiva">
      <input type="checkbox" data-ic-attiva${impostazioni.attiva ? " checked" : ""}>
      <span class="dm-ic-attiva-testo">
        <b>${esc(t("Riavvia la rete quando cade internet", "Restart the network when internet drops"))}</b>
        <small>${esc(
          t(
            "Spento, la casa non tocca niente: quello che scegli resta scritto qui.",
            "When off, the home touches nothing: your choices stay written here.",
          ),
        )}</small>
      </span>
    </label>
    ${sensoreMarkup()}
    <label class="dm-ic-campo"><span>${esc(t("Presa del modem", "Modem plug"))}</span>
      <input id="dm-ic-modem" class="ed-input mono" data-ic-modem data-entity-input="true" value="${esc(
        impostazioni.modem,
      )}" placeholder="switch.presa_modem" autocomplete="off" spellcheck="false">
      <small>${esc(
        t(
          "La presa comandata che dà corrente al modem principale. Meglio una presa Zigbee o con la riaccensione automatica: una presa in Wi-Fi, col modem spento, può non sentire il comando di riaccendersi.",
          "The smart plug that powers the main modem. A Zigbee plug or one with automatic power-on is best: a Wi-Fi plug may not hear the power-on command while the modem is off.",
        ),
      )}</small>
    </label>
    <div class="dm-ic-campo" role="group" aria-label="${esc(
      t("Altri dispositivi da riavviare", "Other devices to restart"),
    )}"><span>${esc(t("Altri dispositivi da riavviare", "Other devices to restart"))}</span>
      <div class="dm-ic-altri" data-ic-altri>${impostazioni.dispositivi
        .map((id) => rigaDelDispositivo(id))
        .join("")}</div>
      <button type="button" class="ed-btn-add dm-ic-aggiungi" data-ic-piu>＋ ${esc(
        t("Aggiungi dispositivo", "Add device"),
      )}</button>
      <small>${esc(
        t(
          "Prese (switch.…) che si spengono e riaccendono col modem, e pulsanti (button.…) che si premono: router, ripetitori, NAS. Non mettere la presa del Mini PC: è lui che riaccende tutto.",
          "Plugs (switch.…) turned off and on with the modem, and buttons (button.…) that get pressed: router, extenders, NAS. Do not add the Mini PC's plug: it is what turns everything back on.",
        ),
      )}</small>
    </div>
    <div class="dm-ic-campi">
      <label class="dm-ic-campo"><span>${esc(t("Senza internet da", "Internet down for"))}</span>
        ${scelte("attesa", SCELTE.attesa, impostazioni.attesa, min)}</label>
      <label class="dm-ic-campo"><span>${esc(t("Spenti per", "Off for"))}</span>
        ${scelte("spento", SCELTE.spento, impostazioni.spento, sec)}</label>
      <label class="dm-ic-campo"><span>${esc(t("Attesa di internet", "Wait for internet"))}</span>
        ${scelte("prova", SCELTE.prova, impostazioni.prova, min)}</label>
      <label class="dm-ic-campo"><span>${esc(t("Riavvii del modem", "Modem restarts"))}</span>
        ${scelte("tentativi", SCELTE.tentativi, impostazioni.tentativi, volte)}</label>
    </div>
    <output class="dm-todo-ed-error" data-ic-error></output>
    <button type="button" class="ed-save-btn" data-ic-salva>💾 ${esc(t("Salva", "Save"))}</button>`;
}

/* Sotto il monitoraggio del server, nel Config del Mini PC. */
function doveVaLaScheda() {
  return doc?.querySelector?.("#ed-body [data-server-compact]") || null;
}

export function ensureSchedaInternetCaduto() {
  const sopra = doveVaLaScheda();
  let blocco = doc?.getElementById?.(BLOCK_ID);
  if (!sopra) {
    blocco?.remove();
    return false;
  }
  if (!blocco) {
    blocco = doc.createElement("section");
    blocco.id = BLOCK_ID;
    blocco.className = "ed-form dm-ic-scheda";
    blocco.setAttribute(SENZA_TESSERA, "");
  }
  if (blocco.previousElementSibling !== sopra) sopra.after(blocco);
  const impostazioni = leImpostazioni();
  const firma = JSON.stringify([impostazioni, ilSensore()]);
  const rifatta = blocco.dataset.firma !== firma;
  if (rifatta) {
    blocco.dataset.firma = firma;
    blocco.innerHTML = schedaMarkup(impostazioni);
  }
  vestiICampi(blocco);
  return rifatta;
}

/* «Continuo a vedere male i dati dei modem da riavviare.» Sul computer la
 * presa del modem e i dispositivi restavano caselle nude con l'id dentro:
 * a vestirle — la riga «Scegli entità ›» con «Modifica» ed «Elimina» — era
 * solo il giro dei campi d'entita' del Config, che passa quando si cambia
 * scheda. Questa scheda pero' si ridisegna da sola, dopo: quando arrivano le
 * impostazioni salvate, quando cambia il sensore. Chi arrivava dopo quel
 * giro restava nudo finche' non si toccava qualcosa. Adesso se le veste lei,
 * ogni volta che si disegna: non aspetta nessuno. */
function vestiICampi(blocco) {
  if (!blocco?.querySelector?.('input[data-entity-input="true"]:not(.dm-chip-raw)')) return;
  try {
    reconcileEntityPickers(blocco);
  } catch (_errore) {}
}

/* I dispositivi scritti nelle righe, nell'ordine: le righe vuote non contano
 * e lo stesso dispositivo non si riavvia due volte. */
const dispositiviScritti = (blocco) => [
  ...new Set(
    [...blocco.querySelectorAll("[data-ic-dispositivo]")]
      .map((campo) => clean(campo.value))
      .filter(Boolean),
  ),
];

/** Le impostazioni come sono scritte nella scheda, o il primo errore. */
export function impostazioniDellaScheda(blocco) {
  const modem = clean(blocco.querySelector("[data-ic-modem]")?.value);
  const attiva = Boolean(blocco.querySelector("[data-ic-attiva]")?.checked);
  if (modem && !buonModem(modem))
    return {
      errore: t(
        `«${modem}» non è una presa: serve qualcosa come switch.presa_modem.`,
        `“${modem}” is not a plug: something like switch.modem_plug is needed.`,
      ),
    };
  if (attiva && !modem)
    return {
      errore: t(
        "Scegli la presa del modem: senza, la casa non può riavviare la rete.",
        "Choose the modem plug: without it, the home cannot restart the network.",
      ),
    };
  const dispositivi = dispositiviScritti(blocco);
  const strano = dispositivi.find((id) => !buonDispositivo(id));
  if (strano)
    return {
      errore: t(
        `«${strano}» non è una presa né un pulsante: servono switch.… o button.….`,
        `“${strano}” is neither a plug nor a button: switch.… or button.… are needed.`,
      ),
    };
  const numero = (nome) => Number(blocco.querySelector(`[data-ic-${nome}]`)?.value);
  return {
    impostazioni: impostazioniPulite({
      attiva,
      modem,
      dispositivi,
      attesa: numero("attesa"),
      spento: numero("spento"),
      prova: numero("prova"),
      tentativi: numero("tentativi"),
    }),
  };
}

function salva(impostazioni) {
  writeJsonIfChanged(CHIAVE_INTERNET_CADUTO, impostazioni);
  schedule();
  void chiediAllaCasa(true);
}

function onClick(event) {
  const blocco = doc?.getElementById?.(BLOCK_ID);
  if (!blocco || !blocco.contains(event.target)) return;
  if (event.target.closest("[data-ic-piu]")) {
    event.preventDefault();
    aggiungiUnDispositivo(blocco);
    return;
  }
  if (!event.target.closest("[data-ic-salva]")) return;
  event.preventDefault();
  const errore = blocco.querySelector("[data-ic-error]");
  const { impostazioni, errore: detto } = impostazioniDellaScheda(blocco);
  if (detto) {
    if (errore) errore.textContent = detto;
    return;
  }
  if (errore) errore.textContent = "";
  salva(impostazioni);
  ensureSchedaInternetCaduto();
  root.edToast?.(t("💾 Salvato", "💾 Saved"));
}

/* «＋ Aggiungi dispositivo»: una riga nuova, col selettore gia' aperto. Se
 * una riga vuota c'e' gia' si usa quella: toccare due volte non ne lascia due. */
function aggiungiUnDispositivo(blocco) {
  const elenco = blocco.querySelector("[data-ic-altri]");
  if (!elenco) return;
  let campo = [...elenco.querySelectorAll("[data-ic-dispositivo]")].find((c) => !clean(c.value));
  if (!campo) {
    const errore = blocco.querySelector("[data-ic-error]");
    if (elenco.querySelectorAll("[data-ic-dispositivo]").length >= DISPOSITIVI_MAX) {
      if (errore)
        errore.textContent = t(
          `Al massimo ${DISPOSITIVI_MAX} dispositivi.`,
          `At most ${DISPOSITIVI_MAX} devices.`,
        );
      return;
    }
    elenco.insertAdjacentHTML("beforeend", rigaDelDispositivo());
    campo = elenco.lastElementChild?.querySelector("[data-ic-dispositivo]");
    vestiICampi(blocco);
  }
  if (campo) root.wzPickEntity?.(campo);
}

/* «Elimina» svuota il campo: la riga vuota se ne va, non resta li' a chiedere
 * un'entita'. E lo stesso dispositivo scelto due volte resta una riga sola. */
function riordinaIDispositivi(campo, blocco) {
  const scelto = clean(campo.value);
  const riga = campo.closest("[data-ic-altro]");
  const doppio =
    scelto &&
    [...blocco.querySelectorAll("[data-ic-dispositivo]")].some(
      (altro) => altro !== campo && clean(altro.value) === scelto,
    );
  if (!scelto || doppio) riga?.remove();
  /* L'errore di prima parlava dell'elenco di prima. */
  const errore = blocco.querySelector("[data-ic-error]");
  if (errore) errore.textContent = "";
}

function onCambio(event) {
  const blocco = doc?.getElementById?.(BLOCK_ID);
  if (!blocco || !blocco.contains(event.target)) return;
  const dispositivo = event.target.closest?.("[data-ic-dispositivo]");
  if (dispositivo) riordinaIDispositivi(dispositivo, blocco);
  /* L'interruttore si applica da solo; spegnerlo si puo' sempre, accenderlo
   * vuole la presa del modem. */
  const casella = event.target.closest?.("[data-ic-attiva]");
  if (!casella) return;
  const { impostazioni, errore: detto } = impostazioniDellaScheda(blocco);
  const errore = blocco.querySelector("[data-ic-error]");
  if (detto) {
    if (errore) errore.textContent = detto;
    if (casella.checked) {
      casella.checked = false;
      return;
    }
    salva({ ...leImpostazioni(), attiva: false });
    return;
  }
  if (errore) errore.textContent = "";
  const dopo = { ...leImpostazioni(), attiva: impostazioni.attiva };
  salva(dopo);
  blocco.dataset.firma = JSON.stringify([impostazioniPulite(dopo), ilSensore()]);
}

/* ── giro ──────────────────────────────────────────────────────────────── */

function repaint() {
  state.frame = 0;
  disegnaIlRiquadro();
  void chiediAllaCasa();
}

function schedule() {
  if (state.frame) return;
  state.frame = root.requestAnimationFrame?.(repaint) || root.setTimeout?.(repaint, 0) || 0;
}

export function installInternetCaduto() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStyle(STYLE_ID, css());
  doc.addEventListener("click", onClick);
  doc.addEventListener("change", onCambio, true);
  tieniIlBloccoNellaScheda("dmInternetCaduto", ensureSchedaInternetCaduto);
  for (const evento of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:persistence-restored",
    "dashboardmodern:config-reset",
  ])
    root.addEventListener?.(evento, schedule);
  /* Niente orologio suo: il riquadro si rifa' quando cambia uno stato (la
   * presa del modem, il sensore di internet) e la domanda alla casa resta al
   * piu' una al minuto, solo con la pagina davanti. */
  root.addEventListener?.("dashboardmodern:state-changed", () => {
    if (paginaVisibile(PAGINA)) schedule();
  });
  quandoSiCambiaPagina(schedule);
  schedule();
  return true;
}

/* ── stile ─────────────────────────────────────────────────────────────── */

function css() {
  const P = `#${PAGINA}`;
  return `
    ${P} .dm-ic{display:grid;gap:10px;margin:14px 0 0;padding:14px 16px;border-radius:22px;
      border:1px solid var(--card-border,#e2e8f0);background:var(--card-bg,#fff);
      box-shadow:var(--shadow-sculpted,0 6px 18px rgba(15,23,42,.07))}
    ${P} .dm-ic-testa{display:grid;gap:3px}
    ${P} .dm-ic-testa strong{font-size:11px;font-weight:900;letter-spacing:.7px;text-transform:uppercase;color:var(--text,#0f172a)}
    ${P} .dm-ic-testa small{font-size:12px;font-weight:650;line-height:1.45;color:var(--text-dim,#64748b)}
    ${P} .dm-ic-adesso{margin:0;padding:9px 12px;border-radius:14px;font-size:13px;font-weight:750;line-height:1.45;
      color:var(--text,#0f172a);background:color-mix(in srgb,#16a34a 10%,transparent)}
    ${P} .dm-ic-adesso:is([data-ic-fase="spento"],[data-ic-fase="riacceso"]){background:color-mix(in srgb,#f59e0b 14%,transparent)}
    ${P} .dm-ic-adesso[data-ic-fase="resa"]{background:color-mix(in srgb,#dc2626 12%,transparent)}
    ${P} .dm-ic-righe{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:8px}
    ${P} .dm-ic-riga{--c:#94a3b8;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:3px 8px;padding:9px 12px;
      border-radius:14px;min-width:0;border:1px solid var(--card-border,#e2e8f0);background:var(--surface-2,#f8fafc)}
    ${P} .dm-ic-riga[data-ic-stato="su"]{--c:#16a34a}
    ${P} .dm-ic-riga[data-ic-stato="giu"]{--c:#dc2626}
    ${P} .dm-ic-riga[data-ic-stato="assente"]{--c:#d97706}
    ${P} .dm-ic-riga b{display:flex;align-items:center;gap:6px;min-width:0;font-size:11px;font-weight:900;letter-spacing:.04em;
      text-transform:uppercase;color:var(--text-dim,#64748b)}
    ${P} .dm-ic-riga b::before{content:"";flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:var(--c)}
    /* Lo stato, scritto: il pallino da solo non lo legge chi non distingue i colori. */
    ${P} .dm-ic-riga i{padding:2px 9px;border-radius:999px;font-style:normal;font-size:11px;font-weight:850;white-space:nowrap;
      color:color-mix(in srgb,var(--c) 78%,var(--text,#0f172a));background:color-mix(in srgb,var(--c) 15%,transparent)}
    ${P} .dm-ic-riga span{grid-column:1/-1;font-size:13px;font-weight:750;line-height:1.4;color:var(--text,#0f172a);overflow-wrap:anywhere}

    #ed-body .dm-ic-scheda{display:grid;gap:10px;margin:14px 0 4px}
    #ed-body .dm-ic-intro{margin:0}
    #ed-body .dm-ic-attiva{display:flex;align-items:flex-start;gap:11px;padding:11px 12px;min-width:0;
      border:1px solid var(--divider-color,#dbe4ee);border-radius:14px;
      background:var(--card-background-color,#fff);cursor:pointer}
    #ed-body .dm-ic-attiva input{flex:0 0 auto;width:19px;height:19px;margin-top:1px;
      accent-color:var(--primary-color,#0ea5e9)}
    #ed-body .dm-ic-attiva-testo{display:grid;gap:3px;min-width:0;flex:1 1 auto}
    #ed-body .dm-ic-attiva-testo b{font-size:13.5px;font-weight:750}
    #ed-body .dm-ic-attiva-testo small{font-size:11.5px;line-height:1.5;color:var(--secondary-text-color,#64748b)}
    #ed-body .dm-ic-sensore,#ed-body .dm-ic-avviso{margin:0;font-size:12px;line-height:1.5;color:var(--secondary-text-color,#64748b)}
    #ed-body .dm-ic-sensore code{font-size:11.5px;overflow-wrap:anywhere}
    #ed-body .dm-ic-avviso{padding:9px 12px;border-radius:12px;font-weight:700;color:#92400e;
      background:color-mix(in srgb,#f59e0b 14%,transparent)}
    #ed-body .dm-ic-campi{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:8px}
    /* Safari le tendine le disegna a modo suo, strette e grigie: qui hanno la
     * forma delle altre caselle, con la loro freccia. */
    #ed-body .dm-ic-campi select.ed-input{-webkit-appearance:none;appearance:none;min-height:44px;padding-right:34px;
      background-image:url("data:image/svg+xml;charset=utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
      background-repeat:no-repeat;background-position:right 13px center}
    #ed-body .dm-ic-campo{display:grid;gap:4px;min-width:0}
    #ed-body .dm-ic-campo > span:first-child{margin:0 2px;font-size:11px;font-weight:800;letter-spacing:.04em;
      text-transform:uppercase;color:var(--text-dim,#64748b)}
    #ed-body .dm-ic-campo > small{font-size:11.5px;line-height:1.5;color:var(--secondary-text-color,#64748b)}
    #ed-body .dm-ic-campo .ed-form-row{display:flex;gap:6px;min-width:0}
    #ed-body .dm-ic-campo .ed-form-row > :first-child{flex:1 1 auto;min-width:0}
    #ed-body .dm-ic-altri{display:grid;gap:8px;min-width:0}
    #ed-body .dm-ic-altri:empty{display:none}
    #ed-body .dm-ic-aggiungi{justify-self:start;width:auto;margin:0;min-height:44px;padding:0 16px}
  `;
}
