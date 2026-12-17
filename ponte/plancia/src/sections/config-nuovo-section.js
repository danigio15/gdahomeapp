/* Il Config nuovo, dietro un interruttore spento di serie.
 *
 * «Voglio rivedere completamente tutta la sezione config. È diventata troppo
 *  grande con tantissime cose e non la vedo organizzata bene, troppo
 *  confusionale: le cose non si capiscono cosa fanno e a cosa servono, e i
 *  campi sono sempre differenti.»
 *
 * Cosa cambia, con l'interruttore acceso:
 *
 * - si entra da una PAGINA INIZIALE: otto aree, e dentro le sezioni come
 *   carte, ognuna con una riga che dice a cosa serve e se si vede nella
 *   plancia. Al posto di una colonna di cinquantatré linguette;
 * - le linguette che parlano della stessa cosa sono UNA sezione con le sue
 *   parti in cima (Musica · Radio · Sport);
 * - ogni sezione comincia allo stesso modo: il nome, a cosa serve, e UN
 *   interruttore «Si vede nella plancia» con l'anteprima accanto. La fascia
 *   verde in fondo e il riquadro «Sposta e nascondi» in cima non servono più;
 * - i campi hanno tutti la stessa veste, e «Salva» sta in fondo, fermo, e
 *   dice quando c'è qualcosa da salvare;
 * - Impostazioni si legge in tre parti invece che in cinquemila pixel.
 *
 * Cosa NON cambia: le schede. Ognuna la disegna chi la disegnava, con gli
 * stessi campi e lo stesso salvataggio; le linguette restano nel documento,
 * nascoste, e ci si arriva premendole — così chi cambia scheda passa dalla
 * stessa strada di sempre, e l'alberatura, le voci, la ricerca e la guida
 * continuano a funzionare. Spento l'interruttore, il Config è quello di prima,
 * pixel per pixel: questo modulo non tocca niente finché non è acceso.
 */
import {
  CHIAVE_CONFIG_NUOVO,
  areeConVoci,
  partiDeiBlocchi,
  partiDellaScheda,
  statoDellaVoce,
  voceDellaScheda,
} from "../core/config-nuovo.js";
import { famiglieConSchede } from "../core/alberatura-del-config.js";
import { CHIAVI_PER_SCHEDA, sezioneAccesa } from "../core/lelenco-delle-sezioni.js";
import { rememberManualVisibility } from "./beta26-real-device-stability-section.js";
import {
  clean,
  contenutoNoto,
  doc,
  esc,
  inserisciInOrdine,
  installStyle,
  onEditorRedraw,
  readJson,
  root,
  senzaCadere,
  t,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_CONFIG_NUOVO__";
const state = (root[KEY] ||= {
  installed: false,
  inizio: false,
  aprendo: false,
  chiesta: "",
  parte: { scheda: "", chiave: "" },
  modificato: false,
});

const INIZIO = "dm-cn-inizio";
const BINARIO = "dm-cn-binario";
const TESTA = "dm-cn-testa";
const FUORI = "data-dm-cn-fuori";
const ORDINE_INTERRUTTORE = 19;

/* ── l'interruttore ───────────────────────────────────────────────────── */

export function configNuovoAcceso() {
  try {
    return root.localStorage?.getItem(CHIAVE_CONFIG_NUOVO) === "1";
  } catch (_error) {
    return false;
  }
}

function scriviInterruttore(acceso) {
  try {
    if (acceso) root.localStorage?.setItem(CHIAVE_CONFIG_NUOVO, "1");
    else root.localStorage?.removeItem(CHIAVE_CONFIG_NUOVO);
  } catch (_error) {}
}

/* ── i testi ──────────────────────────────────────────────────────────── */

function testiDellArea(chiave) {
  switch (chiave) {
    case "plancia":
      return [t("La plancia", "The dashboard"), t("Cosa si vede e come: la Home, i widget, gli schermi a muro.", "What shows and how: Home, widgets, wall screens.")];
    case "energia":
      return [t("Energia", "Energy"), t("Consumi, fotovoltaico, batteria, auto e UPS.", "Consumption, solar, battery, car and UPS.")];
    case "clima":
      return [t("Clima e acqua", "Climate and water"), t("Termostati, temperature, acqua calda e giardino.", "Thermostats, temperatures, hot water and garden.")];
    case "casa":
      return [t("Casa", "House"), t("Stanze, luci, tapparelle e tutto quello che c'è dentro.", "Rooms, lights, shutters and everything inside.")];
    case "sicurezza":
      return [t("Sicurezza", "Security"), t("Antifurto, telecamere, porte e cancelli.", "Alarm, cameras, doors and gates.")];
    case "avvisi":
      return [t("Avvisi", "Alerts"), t("Allerte, agenda, rifiuti e Alexa.", "Warnings, calendar, waste and Alexa.")];
    case "macchine":
      return [t("Server e rete", "Server and network"), t("Mini PC, macchine, container e la connessione.", "Mini PC, machines, containers and the connection.")];
    case "sistema":
      return [t("Sistema", "System"), t("Impostazioni, backup e diagnostica.", "Settings, backup and diagnostics.")];
    default:
      return [chiave, ""];
  }
}

function testiDellaVoce(chiave) {
  switch (chiave) {
    case "home":
      return [t("Home", "Home"), t("La prima pagina: l'ordine dei blocchi, i widget e i tasti rapidi.", "The first page: block order, widgets and quick buttons.")];
    case "automazioni":
      return [t("Automazioni", "Automations"), t("Le regole che fanno le cose da sole: quando succede questo, fai quello.", "Rules that act on their own: when this happens, do that.")];
    case "schermi":
      return [t("A muro e Colpo d'occhio", "Wall panel and At a glance"), t("Il pannello appeso al muro e la vista veloce per tablet e telefono.", "The panel on the wall and the quick view for tablets and phones.")];
    case "mie":
      return [t("Le tue entità e sezioni", "Your entities and sections"), t("Le entità preferite e le pagine che costruisci tu.", "Favourite entities and the pages you build yourself.")];
    case "energia":
      return [t("Energia", "Energy"), t("Contatori, fotovoltaico, rete e batteria di accumulo.", "Meters, solar, grid and home battery.")];
    case "auto":
      return [t("Auto e viaggi", "Car and trips"), t("L'auto elettrica, la ricarica e i viaggi del navigatore.", "The electric car, charging and navigator trips.")];
    case "ups":
      return [t("UPS", "UPS"), t("Il gruppo di continuità: carica, autonomia e cosa alimenta.", "The UPS: charge, runtime and what it powers.")];
    case "clima":
      return [t("Clima", "Climate"), t("Termostati e climatizzatori: li accendi, scegli la temperatura e vedi chi sta scaldando.", "Thermostats and air conditioners: turn them on, set the temperature, see what is heating.")];
    case "temperature":
      return [t("Temperature e meteo", "Temperatures and weather"), t("La temperatura delle stanze e le previsioni del tempo.", "Room temperatures and the weather forecast.")];
    case "acqua-calda":
      return [t("Acqua calda", "Hot water"), t("Solare termico, scaldabagno e caldaia.", "Solar thermal, water heater and boiler.")];
    case "giardino":
      return [t("Giardino e acqua", "Garden and water"), t("Irrigazione, piante, piscina e contatori di acqua e gas.", "Irrigation, plants, pool and water and gas meters.")];
    case "stanze":
      return [t("Stanze", "Rooms"), t("Le stanze della casa e cosa c'è in ognuna.", "The rooms of the house and what is in each.")];
    case "luci":
      return [t("Luci", "Lights"), t("Le luci stanza per stanza, e le luci delle feste con i loro orari.", "Lights room by room, and holiday lights with their schedules.")];
    case "tapparelle":
      return [t("Finestre e tapparelle", "Windows and shutters"), t("Tapparelle, tende e finestre motorizzate.", "Shutters, blinds and motorised windows.")];
    case "elettrodomestici":
      return [t("Elettrodomestici e prese", "Appliances and plugs"), t("Lavatrice, lavastoviglie e le prese che misurano i consumi.", "Washer, dishwasher and plugs that measure power.")];
    case "media":
      return [t("Musica, radio e sport", "Music, radio and sports"), t("Gli altoparlanti, le radio preferite e le squadre da seguire.", "Speakers, favourite radios and the teams you follow.")];
    case "robot":
      return [t("Robot e stampanti", "Robots and printers"), t("Aspirapolvere robot e stampanti, con stato e comandi.", "Robot vacuums and printers, with status and controls.")];
    case "persone":
      return [t("Persone, animali e salute", "People, pets and health"), t("Chi abita la casa, gli animali e i dati di salute.", "Who lives in the house, the pets and health data.")];
    case "batterie":
      return [t("Batterie", "Batteries"), t("Le batterie dei sensori e quali stanno per finire.", "Sensor batteries and which are running low.")];
    case "antifurto":
      return [t("Antifurto", "Alarm"), t("La centrale, le sue zone e i modi di inserimento.", "The alarm panel, its zones and arming modes.")];
    case "telecamere":
      return [t("Telecamere", "Cameras"), t("Le telecamere, i rilevamenti e quelle da tenere private.", "Cameras, detections and the ones to keep private.")];
    case "porte":
      return [t("Porte, finestre e presenza", "Doors, windows and presence"), t("I contatti di porte e finestre e i sensori di movimento.", "Door and window contacts and motion sensors.")];
    case "cancelli":
      return [t("Cancelli e citofono", "Gates and intercom"), t("Cancelli e portoni da aprire, e il citofono.", "Gates and doors to open, and the intercom.")];
    case "allerte":
      return [t("Allerte", "Warnings"), t("Le allerte meteo e della protezione civile.", "Weather and civil protection warnings.")];
    case "agenda":
      return [t("Agenda e rifiuti", "Calendar and waste"), t("Gli appuntamenti e il calendario della raccolta.", "Appointments and the waste collection calendar.")];
    case "alexa":
      return [t("Alexa", "Alexa"), t("Cosa dicono gli Echo, gli avvisi su misura e la musica.", "What the Echo devices say, custom announcements and music.")];
    case "server":
      return [t("Mini PC e server", "Mini PC and server"), t("Il server di casa: processore, memoria, dischi e temperatura.", "The home server: CPU, memory, disks and temperature.")];
    case "macchine":
      return [t("Macchine e container", "Machines and containers"), t("Le macchine virtuali e i container che girano a casa.", "The virtual machines and containers running at home.")];
    case "internet":
      return [t("Se cade internet", "If internet drops"), t("Cosa fa la plancia quando la connessione cade: riavvii e controlli.", "What the dashboard does when the connection drops: restarts and checks.")];
    case "scollegati":
      return [t("Dispositivi scollegati", "Disconnected devices"), t("I dispositivi che non rispondono più a Home Assistant.", "Devices that no longer answer Home Assistant.")];
    case "impostazioni":
      return [t("Impostazioni", "Settings"), t("Nome, lingua, schermo, le sezioni accese e l'ordine della barra.", "Name, language, screen, sections on and the bar order.")];
    case "backup":
      return [t("Backup", "Backup"), t("Salva tutta la configurazione in un file e rimettila quando serve.", "Save the whole configuration to a file and restore it when needed.")];
    case "diagnostica":
      return [t("Diagnostica", "Diagnostics"), t("Lo stato della plancia, per capire cosa non va.", "The dashboard's status, to understand what is wrong.")];
    default:
      return ["", ""];
  }
}

function nomeDellaParte(chiave) {
  switch (chiave) {
    case "generali":
      return t("Generali", "General");
    case "sezioni":
      return t("Sezioni e barra", "Sections and bar");
    case "manutenzione":
      return t("Manutenzione", "Maintenance");
    default:
      return chiave;
  }
}

function testoDelloStato(stato) {
  switch (stato) {
    case "vede":
      return t("Si vede", "Shown");
    case "vuota":
      return t("Da configurare", "To set up");
    case "spenta":
      return t("Nascosta", "Hidden");
    default:
      return "";
  }
}

/* ── il Config com'è a video ──────────────────────────────────────────── */

const modale = () => doc?.getElementById?.("editor-modal") || null;
const guscio = () => modale()?.querySelector?.(".ed-shell") || null;
const corpo = () => doc?.getElementById?.("ed-body") || null;
const colonna = () => modale()?.querySelector?.(".ed-tabs") || null;

function linguette() {
  return [...(colonna()?.querySelectorAll?.(":scope > .ed-tab[data-tab]") || [])];
}

const chiaveDi = (nodo) => {
  const scheda = clean(nodo?.dataset?.tab);
  const vista = clean(nodo?.dataset?.dmVista);
  return vista ? `${scheda}:${vista}` : scheda;
};

function vociAVideo() {
  return linguette().map(chiaveDi).filter(Boolean);
}

function voceAccesa() {
  const accese = linguette().filter((nodo) => nodo.classList.contains("active"));
  /* Con le voci di una scheda, l'alberatura lascia accesa solo quella che si
   * guarda; un istante dopo il cambio possono esserlo tutte, e allora vale la
   * principale. */
  const vista = accese.find((nodo) => nodo.dataset.dmVista);
  return chiaveDi(accese.length === 1 ? accese[0] : vista || accese[0]);
}

const schedaAccesa = () => clean(voceAccesa().split(":")[0]);

function linguettaDi(id) {
  const [scheda, vista = ""] = clean(id).split(":");
  return (
    linguette().find(
      (nodo) => clean(nodo.dataset.tab) === scheda && clean(nodo.dataset.dmVista) === vista,
    ) || null
  );
}

/* Il nome scritto sulla linguetta, senza il simbolo davanti: è quello che
 * segue la lingua di chi guarda senza che questo modulo ne sappia niente. */
function nomeDellaLinguetta(nodo) {
  const scritto = clean(nodo?.querySelector?.("[data-dm-config-name]")?.textContent);
  if (scritto) return scritto;
  return clean(nodo?.textContent)
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .replace(/\s*PREMIUM\s*$/i, "")
    .trim();
}

function glifoDellaLinguetta(nodo) {
  const testo = clean(nodo?.textContent);
  const davanti = testo.match(/^[^\p{L}\p{N}]+/u)?.[0] || "";
  return clean(davanti);
}

function nomeDellaVoce(voce) {
  if (voce?.sola) return nomeDellaLinguetta(linguettaDi(voce.schede[0]));
  return testiDellaVoce(voce?.chiave)[0] || nomeDellaLinguetta(linguettaDi(voce?.schede?.[0]));
}

function glifoDellaVoce(voce) {
  return voce?.glifo || glifoDellaLinguetta(linguettaDi(voce?.schede?.[0])) || "•";
}

/* ── se si vede ───────────────────────────────────────────────────────── */

function sezioni() {
  return readJson("cd_sections", {}) || {};
}

const chiaveDellaScheda = (id) => clean(CHIAVI_PER_SCHEDA[clean(id).split(":")[0]]);

function statoDi(voce) {
  const tutte = sezioni();
  const chiavi = [...new Set(voce.schede.map(chiaveDellaScheda).filter(Boolean))];
  return statoDellaVoce(
    chiavi,
    (chiave) => sezioneAccesa(tutte, chiave),
    (chiave) => contenutoNoto(chiave),
  );
}

function accendiOSpegni(chiave) {
  /* La stessa strada dell'elenco delle sezioni: si lascia detto che a girare
   * l'interruttore è stata una persona, poi scrive il guscio. */
  try {
    rememberManualVisibility(chiave);
  } catch (_error) {}
  const finto = doc.createElement("span");
  finto.setAttribute("data-key", chiave);
  try {
    root.edSecTog?.(finto);
  } catch (_error) {}
}

/* ── la pagina iniziale ───────────────────────────────────────────────── */

function cartaMarkup(voce) {
  const [, scopo] = voce.sola ? ["", ""] : testiDellaVoce(voce.chiave);
  const stato = statoDi(voce);
  return `<button type="button" class="dm-cn-carta" data-dm-cn-voce="${esc(voce.chiave)}">
    <span class="dm-cn-carta-glifo" aria-hidden="true">${esc(glifoDellaVoce(voce))}</span>
    <span class="dm-cn-carta-testo"><b>${esc(nomeDellaVoce(voce))}</b>${scopo ? `<small>${esc(scopo)}</small>` : ""}</span>
    ${stato ? `<span class="dm-cn-stato" data-stato="${esc(stato)}">${esc(testoDelloStato(stato))}</span>` : ""}
  </button>`;
}

function inizioMarkup() {
  const aree = areeConVoci(vociAVideo());
  const conti = { vede: 0, vuota: 0, spenta: 0 };
  for (const area of aree)
    for (const voce of area.voci) {
      const stato = statoDi(voce);
      if (stato) conti[stato] += 1;
    }
  const conto = (stato, testo) =>
    `<span class="dm-cn-conto" data-stato="${stato}"><b>${esc(String(conti[stato]))}</b> ${esc(testo)}</span>`;
  return `<div class="dm-cn-inizio-testa">
      <h2>${esc(t("Configurazione", "Configuration"))}</h2>
      <p>${esc(t("Scegli cosa vuoi sistemare. Ogni sezione è fatta allo stesso modo: in cima a cosa serve e se si vede nella plancia, sotto le cose da collegare, in fondo «Salva».", "Choose what you want to set up. Every section works the same way: at the top what it is for and whether it shows on the dashboard, below the things to connect, at the bottom «Save»."))}</p>
      <div class="dm-cn-conti">${conto("vede", t("si vedono", "shown"))}${conto("vuota", t("da configurare", "to set up"))}${conto("spenta", t("nascoste", "hidden"))}</div>
    </div>
    ${aree
      .map((area) => {
        const [nome, scopo] = testiDellArea(area.chiave);
        return `<section class="dm-cn-area" data-dm-cn-area="${esc(area.chiave)}">
          <h3><span class="dm-cn-area-glifo" aria-hidden="true">${esc(area.glifo)}</span><span><b>${esc(nome)}</b><small>${esc(scopo)}</small></span></h3>
          <div class="dm-cn-griglia">${area.voci.map(cartaMarkup).join("")}</div>
        </section>`;
      })
      .join("")}
    <div class="dm-cn-inizio-piede"><button type="button" class="dm-cn-link" data-dm-cn-spegni>${esc(t("Torna al Config di prima", "Back to the previous Config"))}</button></div>`;
}

function ensureInizio() {
  const shell = guscio();
  if (!shell) return;
  let pagina = doc.getElementById(INIZIO);
  if (!state.inizio || !configNuovoAcceso()) {
    pagina?.remove();
    return;
  }
  if (!pagina) {
    pagina = doc.createElement("div");
    pagina.id = INIZIO;
    pagina.className = INIZIO;
    shell.append(pagina);
  }
  const markup = inizioMarkup();
  if (pagina.dataset.dmCnFirma !== markup) {
    pagina.innerHTML = markup;
    pagina.dataset.dmCnFirma = markup;
  }
}

/* ── la colonna di sinistra, su uno schermo largo ─────────────────────── */

function binarioMarkup() {
  const presenti = vociAVideo();
  const attiva = voceAccesa();
  const voce = voceDellaScheda(attiva, presenti);
  const aree = areeConVoci(presenti);
  const qui = aree.find((area) => area.chiave === voce?.area) || aree[0];
  if (!qui) return "";
  const [nomeQui] = testiDellArea(qui.chiave);
  const voci = qui.voci
    .map((una) => {
      const stato = statoDi(una);
      const accesa = una.chiave === voce?.chiave;
      return `<button type="button" class="dm-cn-binario-voce${accesa ? " active" : ""}" data-dm-cn-voce="${esc(una.chiave)}"${accesa ? ' aria-current="true"' : ""}>
        <span class="dm-cn-binario-glifo" aria-hidden="true">${esc(glifoDellaVoce(una))}</span>
        <span class="dm-cn-binario-nome">${esc(nomeDellaVoce(una))}</span>
        ${stato ? `<i class="dm-cn-punto" data-stato="${esc(stato)}" title="${esc(testoDelloStato(stato))}"></i>` : ""}
      </button>`;
    })
    .join("");
  const altre = aree
    .filter((area) => area !== qui)
    .map(
      (area) =>
        `<button type="button" class="dm-cn-binario-voce dm-cn-binario-altra" data-dm-cn-area-vai="${esc(area.chiave)}"><span class="dm-cn-binario-glifo" aria-hidden="true">${esc(area.glifo)}</span><span class="dm-cn-binario-nome">${esc(testiDellArea(area.chiave)[0])}</span></button>`,
    )
    .join("");
  return `<button type="button" class="dm-cn-tutte" data-dm-cn-inizio>← ${esc(t("Tutte le sezioni", "All sections"))}</button>
    <div class="dm-cn-binario-insegna">${esc(nomeQui)}</div>
    ${voci}
    <div class="dm-cn-binario-insegna">${esc(t("Altre aree", "Other areas"))}</div>
    ${altre}`;
}

function ensureBinario() {
  const shell = guscio();
  if (!shell) return;
  let binario = doc.getElementById(BINARIO);
  if (!configNuovoAcceso()) {
    binario?.remove();
    return;
  }
  if (!binario) {
    binario = doc.createElement("nav");
    binario.id = BINARIO;
    binario.className = BINARIO;
    binario.setAttribute("aria-label", t("Sezioni", "Sections"));
    shell.append(binario);
  }
  const markup = binarioMarkup();
  if (binario.dataset.dmCnFirma !== markup) {
    binario.innerHTML = markup;
    binario.dataset.dmCnFirma = markup;
  }
}

/* ── la testata di ogni sezione ───────────────────────────────────────── */

function vedeMarkup(id, voce) {
  const chiave = chiaveDellaScheda(id);
  if (!chiave) return "";
  const accesa = sezioneAccesa(sezioni(), chiave);
  const vuota = contenutoNoto(chiave) === false;
  const piu = voce.schede.length > 1 ? `${nomeDellaLinguetta(linguettaDi(id))} · ` : "";
  const titolo = !accesa
    ? t("Nascosta dalla plancia", "Hidden from the dashboard")
    : vuota
      ? t("Accesa, ma ancora vuota", "On, but still empty")
      : t("Si vede nella plancia", "Shown on the dashboard");
  const sotto = vuota
    ? t("Si vede quando colleghi almeno un'entità qui sotto.", "It shows once you connect at least one entity below.")
    : accesa
      ? t("Ha la sua pagina e la sua voce nella barra.", "It has its own page and its entry in the bar.")
      : t("Non compare nella barra né nella Home.", "It does not appear in the bar or on Home.");
  const anteprima = corpo()?.querySelector?.(":scope > .dm-ant [data-dm-ant-apri]")
    ? `<button type="button" class="dm-cn-anteprima" data-dm-cn-anteprima>👁 ${esc(t("Anteprima", "Preview"))}</button>`
    : "";
  return `<div class="dm-cn-vede" data-stato="${accesa && !vuota ? "vede" : vuota && accesa ? "vuota" : "spenta"}">
    <div class="dm-cn-vede-testo"><b>${esc(titolo)}</b><small>${esc(piu + sotto)}</small></div>
    ${anteprima}
    <button type="button" class="dm-cn-interruttore" role="switch" aria-checked="${accesa ? "true" : "false"}" aria-label="${esc(titolo)}" data-dm-cn-vede="${esc(chiave)}"${vuota && !accesa ? " disabled" : ""}><i aria-hidden="true"></i></button>
  </div>`;
}

function partiMarkup(id, voce) {
  if (voce.schede.length > 1) {
    return `<div class="dm-cn-parti" role="tablist">${voce.schede
      .map((una) => {
        const accesa = una === id;
        return `<button type="button" role="tab" aria-selected="${accesa}" class="dm-cn-parte${accesa ? " active" : ""}" data-dm-cn-parte="${esc(una)}">${esc(nomeDellaLinguetta(linguettaDi(una)))}</button>`;
      })
      .join("")}</div>`;
  }
  const parti = partiDellaScheda(id);
  if (!parti.length) return "";
  const scelta = parteScelta(id);
  return `<div class="dm-cn-parti" role="tablist">${parti
    .map(
      (parte) =>
        `<button type="button" role="tab" aria-selected="${parte.chiave === scelta}" class="dm-cn-parte${parte.chiave === scelta ? " active" : ""}" data-dm-cn-parte-di="${esc(parte.chiave)}">${esc(nomeDellaParte(parte.chiave))}</button>`,
    )
    .join("")}</div>`;
}

function testaMarkup(id, voce) {
  const [nome, scopo] = voce.sola ? [nomeDellaVoce(voce), ""] : testiDellaVoce(voce.chiave);
  const [area] = testiDellArea(voce.area);
  return `<button type="button" class="dm-cn-indietro" data-dm-cn-inizio>‹ ${esc(t("Tutte le sezioni", "All sections"))}</button>
    <div class="dm-cn-titolo">
      <span class="dm-cn-titolo-glifo" aria-hidden="true">${esc(glifoDellaVoce(voce))}</span>
      <div class="dm-cn-titolo-testo"><small>${esc(area)}</small><h2>${esc(nome || nomeDellaVoce(voce))}</h2>${scopo ? `<p>${esc(scopo)}</p>` : ""}</div>
    </div>
    ${partiMarkup(id, voce)}
    ${vedeMarkup(id, voce)}`;
}

function ensureTesta() {
  const body = corpo();
  if (!body) return;
  let testa = body.querySelector(`:scope > .${TESTA}`);
  if (!configNuovoAcceso() || state.inizio) {
    testa?.remove();
    return;
  }
  const id = voceAccesa();
  const voce = voceDellaScheda(id, vociAVideo());
  if (!id || !voce) {
    testa?.remove();
    return;
  }
  if (!testa) {
    testa = doc.createElement("div");
    testa.className = TESTA;
  }
  /* Subito sotto il nome che scrive l'alberatura (che qui non si vede): lui
   * vuole stare primo, e due che vogliono stare primi si spingono a ogni
   * passata. */
  const titolo = body.querySelector(":scope > .dm-alberatura-titolo");
  if (titolo) {
    if (titolo.nextElementSibling !== testa) titolo.after(testa);
  } else if (body.firstElementChild !== testa) body.prepend(testa);
  const markup = testaMarkup(id, voce);
  if (testa.dataset.dmCnFirma !== markup) {
    testa.innerHTML = markup;
    testa.dataset.dmCnFirma = markup;
  }
}

/* ── le parti di una scheda lunga ─────────────────────────────────────── */

function parteScelta(id) {
  const parti = partiDellaScheda(id);
  if (!parti.length) return "";
  if (state.parte.scheda !== id || !parti.some((parte) => parte.chiave === state.parte.chiave))
    state.parte = { scheda: id, chiave: parti[0].chiave };
  return state.parte.chiave;
}

const DI_TUTTE = `.${TESTA},.dm-alberatura-titolo,.dm-save-footer`;

function applicaLeParti() {
  const body = corpo();
  if (!body) return;
  const id = schedaAccesa();
  const acceso = configNuovoAcceso() && !state.inizio && partiDellaScheda(id).length > 0;
  const blocchi = [...body.children].filter((blocco) => !blocco.matches(DI_TUTTE));
  if (!acceso) {
    for (const blocco of body.querySelectorAll(`:scope > [${FUORI}]`)) blocco.removeAttribute(FUORI);
    return;
  }
  const scelta = parteScelta(id);
  const trova = (blocco, selettore) => {
    try {
      return blocco.matches(selettore) || Boolean(blocco.querySelector(selettore));
    } catch (_error) {
      return false;
    }
  };
  const di = partiDeiBlocchi(id, blocchi, trova);
  blocchi.forEach((blocco, posto) => {
    const fuori = di[posto] !== scelta;
    if (fuori !== blocco.hasAttribute(FUORI)) blocco.toggleAttribute(FUORI, fuori);
  });
}

/* ── «Salva», fermo in fondo ──────────────────────────────────────────── */

function ensureSalva() {
  const piede = corpo()?.querySelector?.(":scope > [data-dm-save-footer]");
  if (!piede) return;
  let stato = piede.querySelector(".dm-cn-salva-stato");
  if (!configNuovoAcceso()) {
    stato?.remove();
    return;
  }
  if (!stato) {
    stato = doc.createElement("span");
    stato.className = "dm-cn-salva-stato";
    stato.setAttribute("aria-live", "polite");
    piede.prepend(stato);
  }
  const testo = state.modificato
    ? t("Modifiche non salvate", "Unsaved changes")
    : t("Le modifiche di questa sezione si salvano qui", "Changes in this section are saved here");
  if (stato.textContent !== testo) stato.textContent = testo;
  piede.toggleAttribute("data-dm-cn-modificato", state.modificato);
}

/* ── l'interruttore, dentro Impostazioni ──────────────────────────────── */

function ensureInterruttore() {
  const body = corpo();
  if (!body || schedaAccesa() !== "visib") return;
  let riga = body.querySelector(":scope > .dm-cn-scelta");
  const acceso = configNuovoAcceso();
  const markup = `<span class="ed-slot-lbl">🧭 ${esc(t("Config nuovo", "New Config"))}</span>
    <label class="dm-cn-scelta-riga"><small>${esc(t("Il Config diviso in aree, con una pagina iniziale e le sezioni fatte tutte allo stesso modo. Vale solo su questo apparecchio.", "The Config split into areas, with a start page and every section laid out the same way. Only on this device."))}</small>
    <button type="button" class="dm-cn-interruttore" role="switch" aria-checked="${acceso}" data-dm-cn-scelta><i aria-hidden="true"></i></button></label>`;
  if (!riga) {
    riga = doc.createElement("div");
    riga.className = "ed-slot dm-cn-scelta";
    inserisciInOrdine(body, riga, ORDINE_INTERRUTTORE, () => body.querySelector('[onclick*="edSaveGeneral"]'));
  }
  if (riga.dataset.dmCnFirma !== markup) {
    riga.innerHTML = markup;
    riga.dataset.dmCnFirma = markup;
  }
}

/* ── un giro ──────────────────────────────────────────────────────────── */

export function ensureConfigNuovo() {
  const finestra = modale();
  if (!finestra) return false;
  ensureInterruttore();
  if (!configNuovoAcceso()) {
    if (finestra.hasAttribute("data-dm-cn")) {
      finestra.removeAttribute("data-dm-cn");
      finestra.removeAttribute("data-dm-cn-scheda");
    }
    ensureInizio();
    ensureBinario();
    ensureTesta();
    applicaLeParti();
    ensureSalva();
    return false;
  }
  const modo = state.inizio ? "inizio" : "scheda";
  if (finestra.getAttribute("data-dm-cn") !== modo) finestra.setAttribute("data-dm-cn", modo);
  const scheda = schedaAccesa();
  if (finestra.getAttribute("data-dm-cn-scheda") !== scheda) finestra.setAttribute("data-dm-cn-scheda", scheda);
  ensureInizio();
  ensureBinario();
  ensureTesta();
  applicaLeParti();
  ensureSalva();
  return true;
}

const RIPASSI = [0, 120, 450, 1000];

function giro() {
  for (const attesa of RIPASSI)
    root.setTimeout?.(() => {
      try {
        ensureConfigNuovo();
      } catch (_error) {}
    }, attesa);
}

function inCima() {
  const carta = modale()?.querySelector?.(".modal-card");
  if (carta) carta.scrollTop = 0;
  const finestra = modale();
  if (finestra) finestra.scrollTop = 0;
}

/* ── i gesti ──────────────────────────────────────────────────────────── */

function apri(id) {
  const linguetta = linguettaDi(id);
  if (!linguetta) return false;
  state.inizio = false;
  state.modificato = false;
  linguetta.click();
  giro();
  inCima();
  return true;
}

function apriLaVoce(chiave) {
  const presenti = vociAVideo();
  const voce = areeConVoci(presenti)
    .flatMap((area) => area.voci)
    .find((una) => una.chiave === chiave);
  if (!voce) return;
  const attiva = voceAccesa();
  apri(voce.schede.includes(attiva) && !state.inizio ? attiva : voce.schede[0]);
}

function onClick(evento) {
  const bersaglio = evento.target;
  if (!bersaglio?.closest?.("#editor-modal")) return;
  const scelta = bersaglio.closest("[data-dm-cn-scelta]");
  if (scelta) {
    evento.preventDefault();
    const acceso = !configNuovoAcceso();
    scriviInterruttore(acceso);
    state.inizio = acceso;
    ensureConfigNuovo();
    inCima();
    return;
  }
  if (!configNuovoAcceso()) return;
  const voce = bersaglio.closest("[data-dm-cn-voce]");
  if (voce) {
    evento.preventDefault();
    apriLaVoce(clean(voce.dataset.dmCnVoce));
    return;
  }
  const parte = bersaglio.closest("[data-dm-cn-parte]");
  if (parte) {
    evento.preventDefault();
    apri(clean(parte.dataset.dmCnParte));
    return;
  }
  const pezzo = bersaglio.closest("[data-dm-cn-parte-di]");
  if (pezzo) {
    evento.preventDefault();
    state.parte = { scheda: schedaAccesa(), chiave: clean(pezzo.dataset.dmCnParteDi) };
    ensureConfigNuovo();
    return;
  }
  const area = bersaglio.closest("[data-dm-cn-area-vai]");
  if (area) {
    evento.preventDefault();
    const prima = areeConVoci(vociAVideo()).find((una) => una.chiave === clean(area.dataset.dmCnAreaVai))?.voci?.[0];
    if (prima) apri(prima.schede[0]);
    return;
  }
  if (bersaglio.closest("[data-dm-cn-inizio]")) {
    evento.preventDefault();
    state.inizio = true;
    ensureConfigNuovo();
    inCima();
    return;
  }
  const interruttore = bersaglio.closest("[data-dm-cn-vede]");
  if (interruttore) {
    evento.preventDefault();
    accendiOSpegni(clean(interruttore.dataset.dmCnVede));
    giro();
    return;
  }
  if (bersaglio.closest("[data-dm-cn-anteprima]")) {
    evento.preventDefault();
    const apriAnteprima = corpo()?.querySelector?.(":scope > .dm-ant [data-dm-ant-apri]");
    apriAnteprima?.click();
    root.setTimeout?.(() => corpo()?.querySelector?.(":scope > .dm-ant")?.scrollIntoView?.({ block: "start" }), 60);
    return;
  }
  if (bersaglio.closest("[data-dm-cn-spegni]")) {
    evento.preventDefault();
    scriviInterruttore(false);
    state.inizio = false;
    ensureConfigNuovo();
    return;
  }
  if (bersaglio.closest("[data-dm-save-all]")) {
    state.modificato = false;
    root.setTimeout?.(ensureSalva, 0);
  }
}

/* Qualcosa scritto in un campo della scheda: «Salva» lo dice. */
function onModifica(evento) {
  if (!configNuovoAcceso()) return;
  const campo = evento.target;
  if (!campo?.closest?.("#ed-body") || campo.closest(`.${TESTA}`)) return;
  if (!campo.matches?.("input,select,textarea")) return;
  if (state.modificato) return;
  state.modificato = true;
  ensureSalva();
}

/* All'apertura si parte dalla pagina iniziale.
 *
 * Chi apre il Config e nella stessa riga chiede una scheda precisa — la
 * ricerca, un collegamento, «Configura» — la scheda la vuole vedere: se nello
 * stesso giro qualcuno ne chiede una diversa da quella in cui l'alberatura fa
 * partire, si va lì. */
function primaDellaPlancia() {
  return famiglieConSchede(linguette().map((nodo) => clean(nodo.dataset.tab)))[0]?.schede?.[0] || "";
}

function avvolgiLApertura() {
  const nome = "apriConfigEntita";
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmConfigNuovoApre) return false;
  function avvolta(...argomenti) {
    state.aprendo = true;
    state.chiesta = "";
    let esito;
    try {
      esito = originale.apply(this, argomenti);
    } finally {
      if (configNuovoAcceso()) {
        state.inizio = true;
        state.modificato = false;
        root.setTimeout?.(() => {
          state.aprendo = false;
          const chiesta = clean(state.chiesta);
          if (chiesta && chiesta !== primaDellaPlancia()) state.inizio = false;
          ensureConfigNuovo();
        }, 0);
      } else state.aprendo = false;
      try {
        ensureConfigNuovo();
      } catch (_error) {}
    }
    return esito;
  }
  Object.assign(avvolta, originale);
  avvolta.__dmConfigNuovoApre = true;
  avvolta.__dmPrevious = originale;
  root[nome] = avvolta;
  return true;
}

function avvolgiIlCambioDiScheda() {
  const nome = "editorSwitch";
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmConfigNuovoCambia) return false;
  function avvolta(...argomenti) {
    const verso = clean(argomenti[0]);
    if (state.aprendo) state.chiesta = verso;
    /* Un ridisegno della stessa scheda non fa uscire dalla pagina iniziale:
     * lo chiedono in tanti, per rinfrescare. Un'altra scheda sì. */
    else if (state.inizio && verso && verso !== schedaAccesa()) state.inizio = false;
    if (verso && verso !== schedaAccesa()) state.modificato = false;
    return originale.apply(this, argomenti);
  }
  Object.assign(avvolta, originale);
  avvolta.__dmConfigNuovoCambia = true;
  avvolta.__dmPrevious = originale;
  root[nome] = avvolta;
  return true;
}

/* ── la veste ─────────────────────────────────────────────────────────── */

function installStili() {
  const M = "#editor-modal[data-dm-cn]";
  installStyle(
    "dm-config-nuovo-style",
    `
    /* La colonna delle linguette e la fila delle famiglie restano nel
       documento — ci si cambia scheda premendole — ma non si vedono: al loro
       posto c'e' la colonna delle sezioni. */
    ${M} .ed-shell>.ed-tabs,${M} .ed-shell>#dm-alberatura-famiglie{display:none!important}
    ${M} #ed-body>.dm-alberatura-titolo{display:none!important}
    ${M} .ed-shell{width:min(100%,1180px)!important}
    #editor-modal.modal-wrapper[data-dm-cn] .ed-shell>.${BINARIO}{grid-area:4 / 1 / 5 / 2}
    #editor-modal.modal-wrapper[data-dm-cn] .ed-shell>.ed-body{grid-area:4 / 2 / 5 / 3}
    #editor-modal.modal-wrapper[data-dm-cn] .ed-shell>.${INIZIO}{grid-area:4 / 1 / 5 / 3}
    ${M}[data-dm-cn="inizio"] .ed-shell>.ed-body,${M}[data-dm-cn="inizio"] .ed-shell>.${BINARIO}{display:none!important}

    /* ── la colonna delle sezioni ── */
    .${BINARIO}{position:sticky;top:var(--dm-cerca-alto,0px);align-self:start;box-sizing:border-box;
      width:250px;max-height:calc(100dvh - var(--dm-cerca-alto,0px));overflow-y:auto;
      padding:16px 10px 24px;border-right:1px solid var(--card-border,#e2e8f0);
      display:flex;flex-direction:column;gap:2px}
    .${BINARIO} .dm-cn-tutte{all:unset;cursor:pointer;box-sizing:border-box;padding:8px 10px 14px;
      font-size:14px;font-weight:800;color:var(--primary-color,#0284c7)}
    #editor-modal .dm-cn-binario-insegna{padding:14px 10px 6px;font-size:11px!important;font-weight:900!important;letter-spacing:.09em!important;
      text-transform:uppercase!important;color:var(--text-dim,#94a3b8)!important}
    .dm-cn-binario-voce{all:unset;cursor:pointer;box-sizing:border-box;display:flex;align-items:center;gap:10px;
      min-height:42px;padding:8px 10px;border-radius:12px;font-size:14px;font-weight:700;color:var(--text,#0f172a)}
    .dm-cn-binario-voce:hover{background:var(--surface-2,#f1f5f9)}
    .dm-cn-binario-voce.active{background:color-mix(in srgb,var(--primary-color,#0ea5e9) 13%,transparent);color:var(--primary-color,#0284c7)}
    .dm-cn-binario-voce:focus-visible,.dm-cn-carta:focus-visible,.dm-cn-parte:focus-visible{outline:3px solid color-mix(in srgb,var(--primary-color,#0ea5e9) 45%,transparent);outline-offset:2px}
    .dm-cn-binario-glifo{width:22px;text-align:center;font-size:16px;flex:0 0 auto}
    .dm-cn-binario-nome{flex:1 1 auto;min-width:0;line-height:1.25}
    .dm-cn-binario-altra{font-weight:600;color:var(--text-dim,#475569)}
    .dm-cn-punto{width:8px;height:8px;border-radius:50%;flex:0 0 auto;background:#cbd5e1}
    .dm-cn-punto[data-stato="vede"]{background:#10b981}
    .dm-cn-punto[data-stato="vuota"]{background:#f59e0b}

    /* ── la pagina iniziale ── */
    .${INIZIO}{box-sizing:border-box;min-width:0;padding:22px 26px 34px}
    .dm-cn-inizio-testa h2{margin:0;font-size:30px;font-weight:900;letter-spacing:-.02em;color:var(--text,#0f172a)}
    .dm-cn-inizio-testa p{margin:6px 0 0;max-width:760px;font-size:15px;line-height:1.5;color:var(--text-dim,#475569)}
    .dm-cn-conti{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 4px}
    .dm-cn-conto{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;font-size:13px;font-weight:700;
      background:var(--surface-2,#f1f5f9);color:var(--text-dim,#475569)}
    .dm-cn-conto b{font-size:14px;color:var(--text,#0f172a)}
    .dm-cn-conto[data-stato="vede"]{background:#dcfce7;color:#166534}
    .dm-cn-conto[data-stato="vuota"]{background:#fef3c7;color:#92400e}
    .dm-cn-area{margin-top:26px}
    .dm-cn-area h3{display:flex;align-items:center;gap:12px;margin:0 0 12px}
    .dm-cn-area h3 b{display:block;font-size:19px;font-weight:900;color:var(--text,#0f172a)}
    #editor-modal .dm-cn-area h3 small{display:block;margin-top:2px;font-size:13.5px!important;font-weight:500!important;color:var(--text-dim,#64748b)!important}
    .dm-cn-area-glifo{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;font-size:20px;
      background:var(--surface-2,#f1f5f9);flex:0 0 auto}
    .dm-cn-griglia{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr));gap:10px}
    .dm-cn-carta{all:unset;cursor:pointer;box-sizing:border-box;display:grid;grid-template-columns:auto 1fr;
      grid-template-areas:"g t" "g s";align-items:start;column-gap:12px;row-gap:8px;
      padding:14px 16px;border-radius:16px;border:1px solid var(--card-border,#e2e8f0);background:var(--card-bg,#fff);
      box-shadow:0 1px 2px rgba(15,23,42,.04);transition:border-color .15s,box-shadow .15s}
    .dm-cn-carta:hover{border-color:var(--primary-color,#0ea5e9);box-shadow:0 6px 18px rgba(14,165,233,.12)}
    .dm-cn-carta-glifo{grid-area:g;display:grid;place-items:center;width:42px;height:42px;border-radius:12px;font-size:21px;
      background:var(--surface-2,#f1f5f9)}
    .dm-cn-carta-testo{grid-area:t;min-width:0}
    .dm-cn-carta-testo b{display:block;font-size:15.5px;font-weight:800;color:var(--text,#0f172a);line-height:1.25}
    .dm-cn-carta-testo small{display:block;margin-top:3px;font-size:13px;line-height:1.4;color:var(--text-dim,#64748b)}
    .dm-cn-stato{grid-area:s;justify-self:start;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:800;
      background:#f1f5f9;color:#64748b}
    .dm-cn-stato[data-stato="vede"]{background:#dcfce7;color:#166534}
    .dm-cn-stato[data-stato="vuota"]{background:#fef3c7;color:#92400e}
    .dm-cn-inizio-piede{margin-top:30px;text-align:center}
    .dm-cn-link{all:unset;cursor:pointer;font-size:13px;font-weight:700;color:var(--text-dim,#64748b);text-decoration:underline}

    /* ── la testata della sezione ── */
    ${M} #ed-body{padding-top:22px!important}
    .${TESTA}{margin:0 0 20px}
    .dm-cn-indietro{all:unset;cursor:pointer;display:none;margin:0 0 12px;font-size:14px;font-weight:800;color:var(--primary-color,#0284c7)}
    .dm-cn-titolo{display:flex;align-items:flex-start;gap:14px}
    .dm-cn-titolo-glifo{display:grid;place-items:center;width:52px;height:52px;border-radius:15px;font-size:26px;flex:0 0 auto;
      background:color-mix(in srgb,var(--primary-color,#0ea5e9) 12%,var(--card-bg,#fff))}
    .dm-cn-titolo-testo{min-width:0}
    #editor-modal .dm-cn-titolo-testo small{display:block;font-size:11px!important;font-weight:900!important;letter-spacing:.09em!important;text-transform:uppercase!important;color:var(--text-dim,#94a3b8)!important}
    .dm-cn-titolo-testo h2{margin:1px 0 0;font-size:26px;font-weight:900;letter-spacing:-.02em;line-height:1.15;color:var(--text,#0f172a)}
    .dm-cn-titolo-testo p{margin:5px 0 0;font-size:14.5px;line-height:1.45;color:var(--text-dim,#475569)}
    .dm-cn-parti{display:flex;gap:4px;margin:18px 0 0;padding:4px;border-radius:14px;background:var(--surface-2,#f1f5f9);overflow-x:auto;scrollbar-width:none}
    .dm-cn-parti::-webkit-scrollbar{display:none}
    .dm-cn-parte{all:unset;cursor:pointer;box-sizing:border-box;flex:1 0 auto;text-align:center;white-space:nowrap;
      padding:9px 14px;border-radius:10px;font-size:13.5px;font-weight:800;color:var(--text-dim,#475569)}
    .dm-cn-parte.active{background:var(--card-bg,#fff);color:var(--text,#0f172a);box-shadow:0 1px 3px rgba(15,23,42,.12)}
    .dm-cn-vede{display:flex;align-items:center;gap:12px;margin:16px 0 0;padding:12px 14px 12px 16px;border-radius:14px;
      border:1px solid #e2e8f0;background:#f8fafc}
    .dm-cn-vede[data-stato="vede"]{border-color:#a7f3d0;background:#ecfdf5}
    .dm-cn-vede[data-stato="vuota"]{border-color:#fde68a;background:#fffbeb}
    .dm-cn-vede-testo{flex:1 1 auto;min-width:0}
    .dm-cn-vede-testo b{display:block;font-size:14.5px;font-weight:800;color:var(--text,#0f172a)}
    .dm-cn-vede[data-stato="vede"] .dm-cn-vede-testo b{color:#065f46}
    .dm-cn-vede-testo small{display:block;margin-top:2px;font-size:12.5px;color:var(--text-dim,#64748b)}
    .dm-cn-anteprima{all:unset;cursor:pointer;flex:0 0 auto;padding:7px 12px;border-radius:10px;font-size:13px;font-weight:800;
      background:var(--card-bg,#fff);border:1px solid var(--card-border,#e2e8f0);color:var(--primary-color,#0284c7)}
    .dm-cn-interruttore{all:unset;cursor:pointer;flex:0 0 auto;position:relative;width:50px;height:30px;border-radius:999px;background:#cbd5e1;transition:background .15s}
    .dm-cn-interruttore i{position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .15s}
    .dm-cn-interruttore[aria-checked="true"]{background:#10b981}
    .dm-cn-interruttore[aria-checked="true"] i{transform:translateX(20px)}
    .dm-cn-interruttore[disabled]{opacity:.45;cursor:not-allowed}

    /* Quello che la testata dice gia': la fascia verde, il riquadro «Sposta
       e nascondi» chiuso, le spiegazioni generiche in cima. */
    ${M} #ed-body :is(.dm-section-switch,[data-dm-energy-visibility="true"]),
    ${M} #ed-body>[data-key][onclick*="edSecTog"]{display:none!important}
    /* Una fascia dentro un riquadro e' l'interruttore di un'ALTRA sezione
       (Assist dentro Impostazioni): resta, ma parla piano. */
    ${M} #ed-body .ed-slot [data-key][onclick*="edSecTog"]{min-height:0!important;padding:8px 12px!important;border-radius:10px!important;
      font-size:12.5px!important;box-shadow:none!important;margin-top:8px!important}
    ${M} #ed-body>.dm-ant:not(:has([data-dm-ant-schermo])){display:none!important}
    ${M} #ed-body>[${FUORI}]{display:none!important}

    /* ── i campi, tutti con la stessa veste ── */
    ${M} #ed-body{font-size:14px}
    ${M} #ed-body .ed-intro{font-size:13.5px;line-height:1.5;color:var(--text-dim,#475569)}
    ${M} #ed-body>.ed-slot{box-sizing:border-box;padding:14px 16px!important;border-radius:14px!important;border:1px solid var(--card-border,#e2e8f0)!important;
      background:var(--card-bg,#fff)!important;margin:0 0 10px!important;box-shadow:none!important}
    ${M} #ed-body .ed-slot .ed-slot,${M} #ed-body details.ed-acc .ed-slot,${M} #ed-body section .ed-slot{border:0!important;border-bottom:1px solid var(--card-border,#eef2f7)!important;
      border-radius:0!important;box-shadow:none!important;background:transparent!important;padding:12px 2px!important;margin:0!important}
    ${M} #ed-body .ed-slot .ed-slot-lbl{display:block;font-size:14.5px!important;font-weight:800!important;color:var(--text,#0f172a)!important;
      letter-spacing:0!important;text-transform:none!important}
    ${M} #ed-body .ed-slot>small,${M} #ed-body .ed-slot small.ed-help{display:block;margin-top:3px;font-size:12.5px!important;line-height:1.45;color:var(--text-dim,#64748b)!important}
    ${M} #ed-body :is(input.ed-input,select.ed-input,textarea.ed-input,.ed-form input[type="text"],.ed-form input[type="number"],.ed-form select){
      box-sizing:border-box;min-height:44px;border-radius:12px!important;border:1px solid var(--card-border,#dbe3ee)!important;
      background:var(--card-bg,#fff)!important;font-size:14px!important;padding:10px 12px!important}
    ${M} #ed-body :is(input.ed-input,select.ed-input,textarea.ed-input):focus{outline:none;border-color:var(--primary-color,#0ea5e9)!important;
      box-shadow:0 0 0 3px color-mix(in srgb,var(--primary-color,#0ea5e9) 20%,transparent)}
    ${M} #ed-body details.ed-acc{border-radius:16px!important;border:1px solid var(--card-border,#e2e8f0)!important;
      background:var(--card-bg,#fff)!important;box-shadow:none!important;margin:0 0 12px!important;overflow:hidden}
    ${M} #ed-body details.ed-acc>summary{padding:15px 16px!important;font-size:15px!important;font-weight:800!important;
      text-transform:none!important;letter-spacing:0!important;color:var(--text,#0f172a)!important}
    ${M} #ed-body details.ed-acc[open]>summary{border-bottom:1px solid var(--card-border,#eef2f7)}
    ${M} #ed-body input[type="checkbox"]:not([hidden]):not(.dm-cn-libera){appearance:none;-webkit-appearance:none;position:relative;
      flex:0 0 auto;width:44px;height:26px;margin:0;border-radius:999px;background:#cbd5e1;cursor:pointer;transition:background .15s;vertical-align:middle}
    ${M} #ed-body input[type="checkbox"]:not([hidden]):not(.dm-cn-libera)::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;
      border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
    ${M} #ed-body input[type="checkbox"]:not([hidden]):not(.dm-cn-libera):checked{background:#10b981}
    ${M} #ed-body input[type="checkbox"]:not([hidden]):not(.dm-cn-libera):checked::after{transform:translateX(18px)}

    /* ── «Salva», fermo in fondo ── */
    ${M} #ed-body>.dm-save-footer{position:sticky!important;bottom:0!important;z-index:5!important;flex-wrap:nowrap!important;
      margin:22px 0 0!important;padding:12px 0 calc(12px + env(safe-area-inset-bottom,0px))!important;
      background:color-mix(in srgb,var(--card-bg,#fff) 94%,transparent)!important;backdrop-filter:blur(8px);
      border-top:1px solid var(--card-border,#e2e8f0)!important;box-shadow:0 -6px 18px rgba(15,23,42,.06)}
    ${M} #ed-body>.dm-save-footer>.dm-save-footer-btn{flex:0 0 auto!important;width:auto!important;min-width:170px;min-height:46px!important;border-radius:12px!important;padding:0 22px!important}
    .dm-cn-salva-stato{flex:1 1 auto;min-width:0;font-size:13px;font-weight:700;color:var(--text-dim,#64748b)}
    [data-dm-cn-modificato]>.dm-cn-salva-stato{color:#b45309}
    [data-dm-cn-modificato]>.dm-cn-salva-stato::before{content:"";display:inline-block;width:8px;height:8px;margin-right:8px;border-radius:50%;background:#f59e0b;vertical-align:middle}

    /* La guida: sulla pagina iniziale serve «Da dove comincio», dentro una
       sezione «Come si configura»; l'altro tasto aspetta. */
    ${M}[data-dm-cn="inizio"] .dm-guida-riga [data-apri="scheda"],
    ${M}[data-dm-cn="scheda"] .dm-guida-riga [data-apri="percorso"]{display:none!important}

    /* ── l'interruttore dentro Impostazioni ── */
    .dm-cn-scelta-riga{display:flex;align-items:center;gap:14px}
    .dm-cn-scelta-riga small{flex:1 1 auto}

    /* ── telefono ── */
    @media (max-width: 760px){
      ${M} .ed-shell>.${BINARIO}{display:none!important}
      #editor-modal.modal-wrapper[data-dm-cn] .ed-shell>.ed-body{grid-area:4 / 1 / 5 / 3}
      ${M} .ed-shell{padding-left:0!important;padding-right:0!important}
      .dm-cn-indietro{display:inline-block}
      .${INIZIO}{padding:18px 14px 28px}
      .dm-cn-inizio-testa h2{font-size:26px}
      .dm-cn-inizio-testa p{font-size:14px}
      .dm-cn-griglia{grid-template-columns:1fr;gap:8px}
      .dm-cn-carta{grid-template-columns:auto 1fr auto;grid-template-areas:"g t s";align-items:center;padding:12px 14px}
      .dm-cn-carta-testo small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      .dm-cn-stato{align-self:center}
      .dm-cn-titolo-glifo{width:44px;height:44px;font-size:22px;border-radius:13px}
      .dm-cn-titolo-testo h2{font-size:22px}
      .dm-cn-vede{flex-wrap:wrap}
      .dm-cn-vede-testo{flex-basis:calc(100% - 64px)}
      ${M} #ed-body>.dm-save-footer>.dm-save-footer-btn{min-width:0;padding:0 16px!important;margin-left:auto!important}
      ${M} #ed-body>.dm-save-footer:not([data-dm-cn-modificato])>.dm-cn-salva-stato{visibility:hidden}
      ${M} .dm-guida-riga button{padding:6px 10px!important;font-size:12.5px!important}
    }
    `,
  );
}

export function installConfigNuovo() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStili();
  doc.addEventListener("click", onClick);
  doc.addEventListener("input", onModifica, true);
  doc.addEventListener("change", onModifica, true);
  onEditorRedraw("__dmConfigNuovo", giro);
  avvolgiLApertura();
  avvolgiIlCambioDiScheda();
  for (const evento of ["dashboardmodern:legacy-ready", "dashboardmodern:runtime-ready"])
    root.addEventListener?.(evento, () => {
      avvolgiLApertura();
      avvolgiIlCambioDiScheda();
      giro();
    });
  return true;
}

senzaCadere(installConfigNuovo);
