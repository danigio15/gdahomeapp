/* Il Config nuovo: l'unico Config.
 *
 * «Voglio rivedere completamente tutta la sezione config. È diventata troppo
 *  grande con tantissime cose e non la vedo organizzata bene, troppo
 *  confusionale: le cose non si capiscono cosa fanno e a cosa servono, e i
 *  campi sono sempre differenti.»
 *
 * «Deve partire in automatico il Config nuovo, togli il flag: il Config
 *  vecchio non si deve vedere più. E da desktop adattalo a tutta la pagina,
 *  anche lo scroll.» Niente interruttore: chi apre il Config apre questo.
 *
 * Cosa cambia rispetto al Config di una volta:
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
 * continuano a funzionare.
 *
 * Su uno schermo largo la finestra prende tutta la pagina: in alto il nome e
 * la ricerca, fermi; sotto la colonna delle sezioni e la sezione, e ognuna
 * scorre per conto suo.
 */
import {
  areeConVoci,
  partiDeiBlocchi,
  partiDellaScheda,
  statoDellaVoce,
  voceDellaScheda,
} from "../core/config-nuovo.js";
import { primaScheda } from "../core/alberatura-del-config.js";
import { CHIAVI_PER_SCHEDA, sezioneAccesa } from "../core/lelenco-delle-sezioni.js";
import { integrazioniInPrimaPagina, quandoCambianoLeIntegrazioni } from "./integrazioni-section.js";
import { rememberManualVisibility } from "./beta26-real-device-stability-section.js";
import {
  clean,
  contenutoNoto,
  doc,
  esc,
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
  dentro: false,
  chiesta: "",
  chiestaDopo: "",
  parte: { scheda: "", chiave: "" },
  modificato: false,
});

const INIZIO = "dm-cn-inizio";
const BINARIO = "dm-cn-binario";
const TESTA = "dm-cn-testa";
const FUORI = "data-dm-cn-fuori";

/* ── i testi ──────────────────────────────────────────────────────────── */

function testiDellArea(chiave) {
  switch (chiave) {
    case "integrazioni":
      return [
        t("Integrazioni", "Integrations"),
        t(
          "Da qui si parte: collega auto, antifurto, inverter, elettrodomestici e tutto il resto.",
          "Start here: connect cars, alarm, inverters, appliances and everything else.",
        ),
      ];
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
    case "integrazioni":
      return [
        t("Integrazioni", "Integrations"),
        t(
          "Tutto quello che è collegato alla casa, e tutto quello che puoi collegare.",
          "Everything connected to the house, and everything you can connect.",
        ),
      ];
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
          ${area.chiave === "integrazioni" ? integrazioniInPrimaPagina() : `<div class="dm-cn-griglia">${area.voci.map(cartaMarkup).join("")}</div>`}
        </section>`;
      })
      .join("")}`;
}

function ensureInizio() {
  const shell = guscio();
  if (!shell) return;
  let pagina = doc.getElementById(INIZIO);
  if (!state.inizio) {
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

function tastoAnteprima() {
  return corpo()?.querySelector?.(":scope > .dm-ant [data-dm-ant-apri]")
    ? `<button type="button" class="dm-cn-anteprima" data-dm-cn-anteprima>👁 ${esc(t("Anteprima", "Preview"))}</button>`
    : "";
}

/* Le Prese non stanno nell'elenco delle chiavi, ma il loro modulo porta la
 * vecchia fascia verde con la sua `data-key`: la testata la prende da li', e
 * la fascia (nascosta qui sotto) resta il pezzo che il guscio conosce. */
const FASCIA_DELLE_PRESE = ":scope > .dm-prese-editor > [data-key][onclick*='edSecTog']";

function vedeMarkup(id, voce) {
  const chiave = chiaveDellaScheda(id) || clean(corpo()?.querySelector?.(FASCIA_DELLE_PRESE)?.getAttribute?.("data-key"));
  /* Una scheda senza interruttore (le Prese, per dire) ha comunque la sua
   * pagina da guardare: l'anteprima chiusa non si vede, quindi il tasto ci
   * dev'essere anche qui, da solo. */
  if (!chiave) {
    const solo = tastoAnteprima();
    return solo ? `<div class="dm-cn-solo-anteprima">${solo}</div>` : "";
  }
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
  const anteprima = tastoAnteprima();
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
  if (state.inizio) {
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
  const acceso = !state.inizio && partiDellaScheda(id).length > 0;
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

/* La ricerca e la guida portano a un campo preciso: se sta in una parte
 * che non si vede (l'ordine della barra mentre e' aperta «Generali»), prima si
 * apre quella parte, poi il campo si accende. Si aggiunge a quello che fa gia'
 * l'alberatura con le sue voci, che passa dallo stesso aggancio. */
export function mostraLaParteDi(elemento) {
  const body = corpo();
  if (!body || !elemento || !body.contains(elemento)) return false;
  let pezzo = elemento;
  while (pezzo && pezzo.parentElement !== body) pezzo = pezzo.parentElement;
  if (!pezzo || !pezzo.hasAttribute(FUORI)) return false;
  const id = schedaAccesa();
  const blocchi = [...body.children].filter((blocco) => !blocco.matches(DI_TUTTE));
  const trova = (blocco, selettore) => {
    try {
      return blocco.matches(selettore) || Boolean(blocco.querySelector(selettore));
    } catch (_error) {
      return false;
    }
  };
  const chiave = partiDeiBlocchi(id, blocchi, trova)[blocchi.indexOf(pezzo)];
  if (!chiave) return false;
  state.parte = { scheda: id, chiave };
  ensureConfigNuovo();
  return true;
}

function avvolgiMostraLaVoce() {
  const nome = "dmMostraLaVoceDi";
  const originale = root[nome];
  if (originale?.__dmConfigNuovoParte) return false;
  function avvolta(elemento) {
    let voce = false;
    try {
      voce = typeof originale === "function" && originale(elemento) === true;
    } catch (_error) {}
    return mostraLaParteDi(elemento) || voce;
  }
  avvolta.__dmConfigNuovoParte = true;
  avvolta.__dmPrevious = originale;
  root[nome] = avvolta;
  return true;
}

/* ── «Salva», fermo in fondo ──────────────────────────────────────────── */

function ensureSalva() {
  const piede = corpo()?.querySelector?.(":scope > [data-dm-save-footer]");
  if (!piede) return;
  let stato = piede.querySelector(".dm-cn-salva-stato");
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

/* ── un nome sopra i numeri ───────────────────────────────────────────── */

/* Piscina e Irrigazione hanno file di numeri senza scritta («7», «7.6», «60»,
 * «06:30»): il nome c'era solo nel suggerimento che compare passandoci sopra
 * col mouse, cioe' mai sul telefono. Qui il nome si scrive sopra il campo.
 * Il campo resta dov'e' — figlio della sua riga, con i suoi vicini — perche'
 * il guscio li cerca per posizione (il 🔍 legge `previousElementSibling`):
 * i nomi si aggiungono in coda alla riga e la griglia li porta sopra. */
const NOMI_SENZA_TITOLO = () => ({
  "ed-irr-room": t("Stanza", "Room"),
  "ed-irr-time": t("Orario di partenza", "Start time"),
  "ed-pl-time": t("Orario di partenza", "Start time"),
});
const NOMINABILI = '#ed-body div[style*="display:flex"] > :is(input[title]:not([type="checkbox"]):not([type="hidden"]),#ed-irr-room,#ed-irr-time,#ed-pl-time)';
function ensureNomi() {
  const body = corpo();
  if (!body) return;
  const extra = NOMI_SENZA_TITOLO();
  const righe = new Set();
  for (const campo of doc.querySelectorAll(NOMINABILI)) if (body.contains(campo)) righe.add(campo.parentElement);
  for (const riga of righe) {
    const figli = [...riga.children].filter((n) => !n.classList.contains("dm-cn-nome"));
    if (!figli.length || figli.some((n) => n.matches("button"))) continue;
    figli.forEach((campo, i) => {
      const testo = clean(campo.getAttribute("title")) || extra[campo.id] || "";
      if (!campo.id) return;
      let nome = riga.querySelector(`:scope > .dm-cn-nome[data-per="${campo.id}"]`);
      if (!testo) {
        nome?.remove();
        return;
      }
      if (!nome) {
        nome = doc.createElement("span");
        nome.className = "dm-cn-nome";
        nome.dataset.per = campo.id;
        nome.setAttribute("aria-hidden", "true");
        riga.append(nome);
      }
      if (nome.textContent !== testo) nome.textContent = testo;
      const colonna = String(i + 1);
      if (nome.style.gridColumn !== colonna) nome.style.gridColumn = colonna;
    });
    /* Il numero di colonne in un attributo, non nello stile della riga:
     * toccare lo stile lo fa riscrivere al browser («display: flex» con lo
     * spazio) e chi cerca la riga per `[style*="display:flex"]` non la
     * ritrova piu'. */
    const colonne = String(Math.min(figli.length, 6));
    if (riga.getAttribute("data-dm-cn-nomi") !== colonne) riga.setAttribute("data-dm-cn-nomi", colonne);
  }
}

/* ── un giro ──────────────────────────────────────────────────────────── */

export function ensureConfigNuovo() {
  const finestra = modale();
  if (!finestra) return false;
  const modo = state.inizio ? "inizio" : "scheda";
  /* La sezione nascosta dietro la pagina iniziale si ricorda dov'era
   * arrivata, e un «torna in cima» dato mentre e' nascosta non conta: la
   * scheda dopo si apriva a meta'. Si riporta in cima prima di nasconderla,
   * e di nuovo appena si rivede. */
  const corpo = finestra.querySelector("#ed-body");
  if (finestra.getAttribute("data-dm-cn") !== modo) {
    if (modo === "inizio" && corpo) {
      corpo.scrollTop = 0;
      state.daCima = true;
    }
    finestra.setAttribute("data-dm-cn", modo);
  }
  if (modo === "scheda" && state.daCima && corpo?.scrollHeight > 0) {
    corpo.scrollTop = 0;
    state.daCima = false;
  }
  const scheda = schedaAccesa();
  if (finestra.getAttribute("data-dm-cn-scheda") !== scheda) finestra.setAttribute("data-dm-cn-scheda", scheda);
  ensureInizio();
  ensureBinario();
  ensureTesta();
  applicaLeParti();
  ensureSalva();
  ensureNomi();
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

/* Su uno schermo largo scorrono la sezione e la pagina iniziale; sul
 * telefono la finestra intera. Si torna in cima a tutte. */
function inCima() {
  const finestra = modale();
  if (!finestra) return;
  finestra.scrollTop = 0;
  for (const nodo of finestra.querySelectorAll(`.modal-card,#ed-body,#${INIZIO}`)) nodo.scrollTop = 0;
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
  /* Un risultato della ricerca porta in una scheda: anche quando e' quella
   * gia' accesa dietro la pagina iniziale, ci si va. Il suo cambio di scheda
   * e' gia' passato (il risultato ascolta prima di noi) e, sulla stessa
   * scheda, sembrava uno dei tanti ridisegni. */
  /* Lo stesso per una linguetta premuta davvero (dalla tastiera, da un
   * collegamento che la preme): anche la scheda di partenza, che dietro la
   * pagina iniziale e' gia' accesa, si apre. */
  if (state.inizio && bersaglio.closest(".ed-shell>.ed-tabs>.ed-tab")) {
    state.inizio = false;
    ensureConfigNuovo();
    return;
  }
  if (state.inizio && bersaglio.closest('.dm-cerca-config-esito[data-salta="si"]')) {
    state.inizio = false;
    ensureConfigNuovo();
    return;
  }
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
  if (bersaglio.closest("[data-dm-save-all]")) {
    state.modificato = false;
    root.setTimeout?.(ensureSalva, 0);
  }
}

/* Qualcosa scritto in un campo della scheda: «Salva» lo dice. */
function onModifica(evento) {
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
 * ricerca, un collegamento, «Configura» — la scheda la vuole vedere, anche
 * quando e' proprio quella da cui il Config partirebbe (Impostazioni, in una
 * plancia con poche sezioni). L'apertura stessa sceglie una scheda: quella si
 * riconosce perche' arriva MENTRE apre, e conta solo se e' diversa da quella
 * in cui l'alberatura fa partire. Quello che arriva DOPO, nello stesso giro,
 * l'ha chiesto chi ha aperto. */
function primaDellaPlancia() {
  return primaScheda(linguette().map((nodo) => clean(nodo.dataset.tab)));
}

function avvolgiLApertura() {
  const nome = "apriConfigEntita";
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmConfigNuovoApre) return false;
  function avvolta(...argomenti) {
    state.aprendo = true;
    state.dentro = true;
    state.chiesta = "";
    state.chiestaDopo = "";
    let esito;
    try {
      esito = originale.apply(this, argomenti);
    } finally {
      state.dentro = false;
      state.inizio = true;
      state.modificato = false;
      root.setTimeout?.(() => {
        state.aprendo = false;
        const chiesta = clean(state.chiesta);
        if (clean(state.chiestaDopo) || (chiesta && chiesta !== primaDellaPlancia())) state.inizio = false;
        ensureConfigNuovo();
      }, 0);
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
    if (state.aprendo && state.dentro) state.chiesta = verso;
    else if (state.aprendo) state.chiestaDopo = verso;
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

    /* ── su uno schermo largo, tutta la pagina ──
       La finestra non e' piu' una carta larga al massimo 1180 pixel che
       scorre tutta insieme, con la ricerca appiccicata sopra: prende il vetro
       intero. In alto il nome e la ricerca stanno fermi; sotto, la colonna
       delle sezioni e la sezione scorrono ognuna per conto suo, e «Salva»
       resta in fondo alla sezione. Sotto l'eventuale fascia dell'app
       (--dm-cima-libera), e accanto alla guida quando e' aperta. */
    @media (min-width: 761px){
      html body #editor-modal.modal-wrapper[data-dm-cn]{padding:var(--dm-cima-libera,0px) 0 0!important;overflow:hidden!important;
        align-items:stretch!important;justify-content:flex-start!important}
      ${M} .ed-shell{box-sizing:border-box!important;flex:1 1 0!important;width:auto!important;min-width:0!important;max-width:none!important;
        height:calc(100dvh - var(--dm-cima-libera,0px))!important;max-height:none!important;margin:0!important;border-radius:0!important;
        overflow:hidden!important;grid-template-rows:auto auto auto minmax(0,1fr)!important;grid-template-columns:auto minmax(0,1fr)!important}
      ${M} .ed-shell>.dm-cerca-config{position:relative!important;top:auto!important;margin-left:0!important;margin-right:0!important}
      ${M} .ed-shell>.${BINARIO}{position:relative!important;top:auto!important;align-self:stretch!important;height:auto!important;max-height:none!important;min-height:0!important;overscroll-behavior:contain}
      ${M} .ed-shell>.ed-body,${M} .ed-shell>.${INIZIO}{align-self:stretch!important;height:auto!important;min-height:0!important;max-height:none!important;overflow-y:auto!important;overscroll-behavior:contain}
      ${M} .ed-shell>.${INIZIO}{padding-left:max(26px,calc((100% - 1500px) / 2))!important;padding-right:max(26px,calc((100% - 1500px) / 2))!important}
      ${M} .ed-shell>.ed-body{padding-left:clamp(24px,3vw,48px)!important;padding-right:clamp(24px,3vw,48px)!important;padding-bottom:0!important;
        scroll-padding-top:12px;scroll-padding-bottom:96px}
      /* Ora la sezione ha un'altezza sua e scorre dentro: se e' una colonna
         flessibile o una griglia (Energia), un blocco che scorre per conto suo
         — il Report — si restringeva fino a zero. I blocchi tengono la loro
         altezza. */
      ${M} .ed-shell>.ed-body{grid-auto-rows:max-content!important;grid-template-rows:none!important}
      ${M} .ed-shell>.ed-body>*{flex-shrink:0!important}
      /* «Salva» e' fermo in fondo alla sezione: chi porta un campo in vista (la
         ricerca, la guida, il tasto Tab) lo lascia sopra la fascia, non sotto. */
    }
    #editor-modal.modal-wrapper[data-dm-cn] .ed-shell>.${BINARIO}{grid-area:4 / 1 / 5 / 2}
    #editor-modal.modal-wrapper[data-dm-cn] .ed-shell>.ed-body{grid-area:4 / 2 / 5 / 3}
    #editor-modal.modal-wrapper[data-dm-cn] .ed-shell>.${INIZIO}{grid-area:4 / 1 / 5 / 3}
    ${M}[data-dm-cn="inizio"] .ed-shell>.ed-body,${M}[data-dm-cn="inizio"] .ed-shell>.${BINARIO}{display:none!important}
    /* L'Irrigazione si mette \`display:block!important\` con un \`:has(#ed-irr-ent)\`
       che pesa piu' della riga qui sopra: tornando all'indice da «Giardino e
       acqua» la sezione restava sotto le carte, con «Salva sezione» sopra. */
    ${M}[data-dm-cn="inizio"] .ed-shell>#ed-body#ed-body{display:none!important}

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
    .${INIZIO}{box-sizing:border-box;min-width:0;padding:22px 26px calc(34px + var(--dm-fondo-di-sistema,env(safe-area-inset-bottom,0px)))}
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
    html[data-theme="dark"] .dm-cn-vede{background:var(--surface-2,#1b2540);border-color:var(--card-border,#263453)}
    html[data-theme="dark"] .dm-cn-vede[data-stato="vede"]{background:rgba(16,185,129,.12);border-color:rgba(16,185,129,.4)}
    html[data-theme="dark"] .dm-cn-vede[data-stato="vede"] .dm-cn-vede-testo b{color:#6ee7b7}
    html[data-theme="dark"] .dm-cn-vede[data-stato="vuota"]{background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.4)}
    .dm-cn-vede-testo{flex:1 1 auto;min-width:0}
    .dm-cn-vede-testo b{display:block;font-size:14.5px;font-weight:800;color:var(--text,#0f172a)}
    .dm-cn-vede[data-stato="vede"] .dm-cn-vede-testo b{color:#065f46}
    .dm-cn-vede-testo small{display:block;margin-top:2px;font-size:12.5px;color:var(--text-dim,#64748b)}
    .dm-cn-solo-anteprima{display:flex;margin:14px 0 0}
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
    ${M} #ed-body>[data-key][onclick*="edSecTog"],
    ${M} #ed-body>.dm-prese-editor>[data-key][onclick*="edSecTog"]{display:none!important}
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
    /* L'interruttore ha sempre la sua misura: alcune schede fissano la loro
       casella a 18px con !important (le integrazioni del Mini PC), e da
       interruttore la pallina usciva e copriva il nome accanto. */
    ${M} #ed-body input[type="checkbox"]:not([hidden]):not(.dm-cn-libera){width:44px!important;min-width:44px!important;max-width:44px!important;
      height:26px!important;min-height:26px!important;max-height:26px!important;flex:0 0 44px!important}
    ${M} #ed-body .dm-macchina-ed-int{grid-template-columns:44px minmax(0,1fr) auto!important}
    ${M} #ed-body input[type="checkbox"]:not([hidden]):not(.dm-cn-libera)::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;
      border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
    ${M} #ed-body input[type="checkbox"]:not([hidden]):not(.dm-cn-libera):checked{background:#10b981!important}
    ${M} #ed-body input[type="checkbox"]:not([hidden]):not(.dm-cn-libera):checked::after{transform:translateX(18px)}

    /* ── leggere senza fatica ──
       L'esame di tutte le sezioni contava 110 stili di testo e 74 tasti
       diversi, scritte da 8,5 a 19 px. Qui le stesse cose hanno la stessa
       veste: un titolo di gruppo, una spiegazione, un'etichetta, un aiuto. */
    ${M} #ed-body .ed-sec-title{display:block;margin:26px 0 6px!important;padding:0!important;border:0!important;background:none!important;
      font-size:16.5px!important;font-weight:850!important;letter-spacing:-.01em!important;text-transform:none!important;line-height:1.3!important;
      color:var(--text,#0f172a)!important}
    ${M} #ed-body>.ed-sec-title:first-child,${M} #ed-body .dm-cn-testa+.ed-sec-title{margin-top:4px!important}
    ${M} #ed-body .ed-intro{max-width:78ch;margin:0 0 14px!important;font-size:13.5px!important;line-height:1.55!important;color:var(--text-dim,#475569)!important}
    ${M} #ed-body :is(small,.ed-hint,.ed-help,.ed-row-old,.ed-empty,.mu-ed-avviso,.dm-salute-ed-nota,.fe-ed-lab,.dm-ev-photo-hint,.dm-energy-contract-note,.dm-solare-aiuto):not(.dm-slot-chip *):not(.dm-cn-testa *){
      font-size:13px!important;line-height:1.45!important}
    ${M} #ed-body .ed-row-old{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;
      display:block!important;-webkit-line-clamp:unset!important;color:var(--text-dim,#526077)!important}
    ${M} #ed-body .ed-row-new{font-size:14.5px!important;font-weight:800!important;color:var(--text,#0f172a)!important}
    ${M} #ed-body .ed-empty{padding:14px 16px!important;border-radius:12px!important;border:1px dashed var(--card-border,#cbd5e1)!important;
      background:var(--surface-2,#f8fafc)!important;color:var(--text-dim,#526077)!important;text-align:left!important}
    ${M} #ed-body .ed-acc-n{font-size:12px!important;font-weight:800!important;padding:3px 9px!important;border-radius:999px!important}
    ${M} #ed-body details.ed-acc>summary{display:flex!important;align-items:center!important;gap:10px!important;min-height:52px;box-sizing:border-box}
    ${M} #ed-body details.ed-acc>summary .ed-acc-n{margin-left:auto!important}

    /* Un interruttore con la sua scritta: prima la scritta e l'aiuto sotto,
       l'interruttore a destra. Prima scritta e aiuto si attaccavano
       («…stazione meteoSpenta, basta…»). */
    ${M} #ed-body label.ed-check{display:grid!important;grid-template-columns:minmax(0,1fr) auto;column-gap:16px;row-gap:3px;align-items:center;
      padding:12px 2px!important;font-size:14.5px!important;font-weight:750!important;line-height:1.35!important;color:var(--text,#0f172a)!important;cursor:pointer}
    ${M} #ed-body label.ed-check>input[type="checkbox"]{grid-column:2;grid-row:1 / span 2;align-self:center}
    ${M} #ed-body label.ed-check>small{grid-column:1;display:block!important;margin:0!important;font-weight:400!important;color:var(--text-dim,#526077)!important}
    ${M} #ed-body .dm-blocco-switch input:checked+span{background:#10b981!important}

    /* Le frecce e la matita non sono «elimina»: avevano il rosso del
       cestino. Ora sono tasti neutri, e il rosso resta a chi cancella. */
    ${M} #ed-body :is(.dm-blocco-move,.dm-widget-move,.dm-move-existing,.dm-edit-existing){
      width:36px!important;height:36px!important;min-width:36px!important;padding:0!important;border-radius:10px!important;
      border:1px solid var(--card-border,#dbe3ee)!important;background:var(--card-bg,#fff)!important;color:var(--text,#0f172a)!important;
      font-size:13px!important;box-shadow:none!important}
    ${M} #ed-body :is(.dm-blocco-move,.dm-widget-move,.dm-move-existing):disabled{opacity:.35!important}
    /* Nelle Luci le frecce e la matita usano proprio la classe del cestino. */
    ${M} #ed-body :is(.dm-light-order>.ed-del,.ed-del.dm-light-edit,.ed-del[onclick*="dmLightRoomMove"]){
      border:1px solid var(--card-border,#dbe3ee)!important;background:var(--card-bg,#fff)!important;color:var(--text,#0f172a)!important;box-shadow:none!important}
    ${M} #ed-body :is(.dm-light-order>.ed-del,.ed-del[onclick*="dmLightRoomMove"]):disabled{opacity:.35!important}

    /* «Aggiungi …»: sempre lo stesso tasto tratteggiato, alto da toccare. */
    /* Solo i tasti «Aggiungi» senza un colore loro: quelli col colore scritto
       (il rosso di «Reset totale», il verde e il grigio di una sezione accesa o
       spenta, «Salva generali») dicono gia' cosa fanno, e restano come sono. */
    ${M} #ed-body .ed-btn-add:not(.dm-section-switch):not([style*="background"]):not([onclick*="edSecTog"]){min-height:46px!important;border-radius:12px!important;
      border:1.5px dashed color-mix(in srgb,var(--primary-color,#0ea5e9) 55%,transparent)!important;
      background:#f0f9ff!important;color:#075985!important;
      font-size:14px!important;font-weight:800!important;box-shadow:none!important}
    /* L'azzurro della plancia da solo, sul chiaro, si legge a 3 a 1: la
       scritta e' un blu scuro su un fondo pieno appena azzurro (e al buio il
       contrario). Cosi' passa i 4,5 a 1 in tutti e due i temi. */
    html[data-theme="dark"] ${M} #ed-body .ed-btn-add:not(.dm-section-switch):not([style*="background"]):not([onclick*="edSecTog"]){
      background:#132a46!important;color:#bae6fd!important}

    /* Le scelte a pillole (chi vede, quanto avvisare, i modi dell'antifurto):
       abbastanza grandi da leggerle e toccarle. */
    ${M} #ed-body :is(button[role="radio"],.dm-face-mode,.dm-alarm-mode,[data-widget-compatto],[data-dm-radio-posto]):not(:has(small)){
      min-height:36px!important;padding:0 14px!important;font-size:13px!important;font-weight:750!important}

    /* La casella dell'entità. Vuota si vede che aspetta (bordo tratteggiato,
       «Scegli entità» in colore); scelta ha il bordo pieno. */
    ${M} #ed-body :is(.dm-slot,[data-dm-entity-card])[data-dm-slot="empty"] .dm-slot-chip,
    ${M} #ed-body [data-dm-entity-card="empty"] .dm-slot-chip{border-style:dashed!important;background:transparent!important}
    ${M} #ed-body :is(.dm-slot[data-dm-slot="empty"],[data-dm-entity-card="empty"]) .dm-slot-chip-copy b{color:var(--primary-color,#0369a1)!important}
    ${M} #ed-body .dm-slots .dm-slot .wz-lbl-edit{font-size:14px!important;cursor:text}
    /* Il guscio mette una matita dopo OGNI etichetta, anche dove il nome non
       si cambia: sembrava un tasto. Resta solo dove si rinomina davvero, e
       quando ci si passa sopra. */
    ${M} #ed-body .ed-slot-lbl::after{content:none!important}
    ${M} #ed-body .ed-slot-lbl:has(.wz-lbl-edit):is(:hover,:focus-within)::after{content:"✏️"!important;opacity:.55;font-size:11px;margin-left:4px}
    /* I gruppi delle Allerte (Pollini, Comfort termico…): il titolo del
       gruppo e' piu' grande dei campi che contiene, non piu' piccolo. */
    ${M} #ed-body .dm-allerte-ed-testa{gap:10px!important;padding:12px 14px!important}
    ${M} #ed-body .dm-allerte-ed-testa strong{font-size:16px!important;font-weight:850!important;color:var(--text,#0f172a)!important}
    ${M} #ed-body .ed-slot[data-dm-entity-card]>.ed-slot-lbl{font-size:14px!important}
    /* «Modifica» (scrivere l'entità a mano) sta sulla riga dell'etichetta,
       a destra, come un collegamento: prima prendeva una riga sua. */
    ${M} #ed-body .ed-slot[data-dm-entity-card]{position:relative!important}
    ${M} #ed-body .ed-slot[data-dm-entity-card] .dm-chip-manual{position:absolute!important;top:6px;right:2px;
      border:0!important;background:transparent!important;box-shadow:none!important;color:var(--primary-color,#0369a1)!important;
      font-size:12.5px!important;font-weight:800!important;padding:0 6px!important}
    ${M} #ed-body .ed-slot[data-dm-entity-card] .dm-chip-manual-tx{font-size:12.5px!important}
    ${M} #ed-body .ed-slot[data-dm-entity-card]>.ed-slot-lbl{padding-right:96px!important}

    /* Elenchi lunghi di entità (l'auto ne ha trenta): sul computer due
       colonne, la metà dello scorrere. Quello che non e' una casella sta
       sulla riga intera. */
    @media (min-width: 1000px){
      ${M} #ed-body .dm-slots{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:26px;align-items:start}
      ${M} #ed-body .dm-slots>:not(.dm-slot){grid-column:1 / -1}
    }

    /* L'Irrigazione ha regole sue col «:has(#ed-irr-ent)» (tre id: vincevano
       su tutte): mettevano a tutta riga anche «Salva sezione» — la scritta
       accanto finiva una parola per riga — e l'interruttore «Programma attivo»,
       largo come la pagina. Qui le stesse cose tornano come altrove. */
    ${M} #ed-body:has(#ed-irr-ent) .dm-section-switch{display:none!important}
    ${M} #ed-body:has(#ed-irr-ent)>.dm-save-footer{display:flex!important;align-items:center!important;gap:12px!important}
    ${M} #ed-body:has(#ed-irr-ent)>.dm-save-footer>.dm-cn-salva-stato{width:auto!important;flex:1 1 auto!important;white-space:normal!important}
    ${M} #ed-body:has(#ed-irr-ent)>.dm-save-footer>.dm-save-footer-btn{width:auto!important;flex:0 0 auto!important;margin:0 0 0 auto!important}
    ${M} #ed-body:has(#ed-irr-ent) input[type="checkbox"]{width:44px!important;min-width:44px!important;max-width:44px!important;height:26px!important;min-height:26px!important}
    ${M} #ed-body:has(#ed-irr-ent) label.ed-intro:has(>input[type="checkbox"]){display:flex!important}
    ${M} #ed-body .dm-presa-lock input[type="checkbox"]{width:44px!important;min-width:44px!important;height:26px!important}
    /* Il Report fissa la sua casella a 18px: da interruttore la pallina
       usciva e copriva la scritta «Report». */
    ${M} #ed-body .dm-report-enabled{gap:10px!important}
    ${M} #ed-body .dm-report-enabled input[type="checkbox"]{flex:0 0 44px!important;width:44px!important;min-width:44px!important;height:26px!important}

    /* Un interruttore con la sua scritta sta a DESTRA, come in tutte le altre
       righe: in queste righe era a sinistra, attaccato alla scritta. */
    ${M} #ed-body :is(label.ed-intro,label.dm-vivo-riga,label.dm-cams-riga,label.dm-assist-ed-riga,label.dm-tsic-home,label.dm-mc-attivi,
      label.dm-mc-arrivo-si,label.dm-door-ed-conferma,label.dm-ic-attiva,label.dm-widget-solo-acceso,label:not([class])):has(>input[type="checkbox"]:first-child:not([hidden])),
    ${M} #ed-body .ed-form-row:has(>input[type="checkbox"]:first-child:not([hidden])){
      display:flex!important;flex-direction:row-reverse!important;justify-content:space-between!important;align-items:center!important;gap:16px!important}
    ${M} #ed-body label.ed-intro:has(>input[type="checkbox"]){padding:10px 0!important;font-size:14.5px!important;font-weight:750!important;color:var(--text,#0f172a)!important}
    ${M} #ed-body .ed-form-row:has(>input[type="checkbox"]:first-child)>:not(input){flex:1 1 auto;min-width:0}

    /* Gli interruttori di Plancia a muro, Alexa, Chiosco, l'elenco delle
       sezioni e l'Acqua calda: acceso e' verde come tutti, spento grigio. */
    ${M} #ed-body :is(.mu-ed-int,.dm-chiosco-int,.dm-testa-int,.dm-elenco-int):not([aria-checked="true"]),
    ${M} #ed-body .dm-it-ed-lev:not([data-on="true"]){background:#cbd5e1!important}
    ${M} #ed-body :is(.mu-ed-int,.dm-chiosco-int,.dm-testa-int,.dm-elenco-int)[aria-checked="true"],
    ${M} #ed-body .dm-it-ed-lev[data-on="true"]{background:#10b981!important}

    /* I titoli di gruppo scritti piccoli e in maiuscolo (11 px, piu' piccoli
       dei campi che raccolgono): diventano titoli veri. */
    ${M} #ed-body :is(.dm-ril-titolo,.dm-camp-titolo,.dm-suo-titolo,.dm-aria-ed-titolo,.dm-ic-campo>span:first-child,.dm-irr-orari>.ed-slot-lbl,.dm-macchina-ed-fascia-lbl){
      font-size:15px!important;font-weight:850!important;letter-spacing:0!important;text-transform:none!important;color:var(--text,#0f172a)!important}
    ${M} #ed-body .dm-elenco-insegna{font-size:12px!important;letter-spacing:.06em!important}
    ${M} #ed-body .dm-tsic-lbl{font-size:13.5px!important;letter-spacing:0!important;text-transform:none!important}
    ${M} #ed-body .dm-tsic-lbl-piccola{font-size:12.5px!important}

    /* Le carte delle fonti d'energia: il nome tagliato («Fo…», «Re…») e i
       valori in carattere da macchina da scrivere a 10 px. */
    ${M} #ed-body .dm-energy-source-contract header{grid-template-columns:auto minmax(0,1fr)!important;row-gap:4px!important}
    ${M} #ed-body .dm-energy-source-contract header>small{grid-column:2;justify-self:start}
    ${M} #ed-body .dm-energy-source-contract header>strong{white-space:normal!important;overflow:visible!important;text-overflow:clip!important}
    ${M} #ed-body .dm-energy-source-contract dt{font-size:11.5px!important}
    ${M} #ed-body .dm-energy-source-contract dd{font-family:inherit!important;font-size:13px!important}
    /* Un numero o un indirizzo da scrivere non e' codice: il carattere da
       macchina da scrivere resta solo agli entity_id. */
    ${M} #ed-body input.mono:is([type="number"],[inputmode="numeric"]),${M} #ed-body input.mono::placeholder{font-family:inherit!important}
    /* I sette giorni delle luci di Natale stanno su una riga sola. */
    ${M} #ed-body .fe-ed-giorni{flex-wrap:nowrap!important;gap:5px!important}
    ${M} #ed-body .fe-ed-giorno{flex:0 1 36px;min-width:0;aspect-ratio:1;height:auto!important}

    /* La riga di servizio sotto «Reset totale» resta piccola, e l'ora dei
       rifiuti («14 :00») non ha i due punti piu' grandi del numero. */
    ${M} #ed-body .ed-intro.mono{font-size:11.5px!important;opacity:.7}
    ${M} #ed-body .dm-rifiuti-ora>b{font-size:15px!important}
    /* Il nome sopra i numeri di Piscina e Irrigazione (vedi ensureNomi). */
    ${M} #ed-body [data-dm-cn-nomi]{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:10px!important;row-gap:5px!important;align-items:end}
    ${[1, 3, 4, 5, 6].map((n) => `${M} #ed-body [data-dm-cn-nomi="${n}"]{grid-template-columns:repeat(${n},minmax(0,1fr))}`).join("\n    ")}
    ${M} #ed-body [data-dm-cn-nomi]>:not(.dm-cn-nome){grid-row:2;width:100%!important;min-width:0!important}
    ${M} #ed-body .dm-cn-nome{grid-row:1;font-size:13.5px;font-weight:800;line-height:1.3;color:var(--text,#0f172a)}

    /* ── un carattere piu' deciso dove si scrive ──
       Il valore scritto in un campo era sottile e grigio, col carattere di
       sistema del browser: si confondeva con il suggerimento grigio chiaro e
       non si capiva cosa c'era dentro e cosa andava inserito. Ora quello che
       e' scritto e' scuro e marcato (Inter, come il resto della plancia), il
       suggerimento resta piu' leggero, e il bordo del campo si vede. */
    ${M} #ed-body :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="hidden"]),select,textarea){
      font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif!important;font-weight:650!important;color:var(--text,#0f172a)!important;
      font-variant-numeric:tabular-nums}
    ${M} #ed-body :is(input,textarea)::placeholder{font-weight:500!important;color:var(--text-dim,#7b8799)!important;opacity:.85!important}
    ${M} #ed-body :is(input.ed-input,select.ed-input,textarea.ed-input,.ed-form input[type="text"],.ed-form input[type="number"],.ed-form select){
      font-size:15px!important;border:1.5px solid #c5cfdc!important}
    /* Al buio il campo e' un gradino PIU' chiaro della riga che lo contiene,
       come nel resto della plancia scura: col fondo della carta sembrava un
       buco. */
    html[data-theme="dark"] ${M} #ed-body :is(input.ed-input,select.ed-input,textarea.ed-input,.ed-form input[type="text"],.ed-form input[type="number"],.ed-form select){
      border-color:#3a4a6b!important;background:var(--surface-3,#212d4c)!important}
    ${M} #ed-body :is(input,select,textarea):disabled{font-weight:500!important}
    /* Il nome di cosa inserire: scuro e marcato, non grigio. */
    ${M} #ed-body :is(.ed-slot-lbl,.ed-form label:not(.ed-check)>span:first-child,.ed-form-row>label:not(.ed-check)){color:var(--text,#0f172a)!important;font-weight:800!important}
    ${M} #ed-body .ed-slot>small,${M} #ed-body .ed-slot small.ed-help{color:var(--text-dim,#4b5a70)!important}
    /* Le schede delle entita' («Temperatura piscina», «pH»…): il nome di cosa
       collegare piu' grande, e «Scegli entita'» che si legge come un tasto
       da premere, non come un testo spento. Quando c'e' un'entita', il suo
       nome e' scuro e marcato. */
    ${M} #ed-body :is(.ed-slot[data-dm-entity-card],.dm-slots .dm-slot)>.ed-slot-lbl{font-size:15px!important;font-weight:800!important;color:var(--text,#0f172a)!important}
    ${M} #ed-body .dm-slot-chip{min-height:46px;border:1.5px solid #c5cfdc!important;background:var(--card-bg,#fff)!important}
    html[data-theme="dark"] ${M} #ed-body .dm-slot-chip{border-color:#3a4a6b!important}
    ${M} #ed-body .dm-slot-chip-copy b{font-size:15px!important;font-weight:700!important;color:var(--text,#0f172a)!important}
    ${M} #ed-body .dm-slot-chip-copy small{font-size:12px!important;color:var(--text-dim,#526077)!important}
    ${M} #ed-body [data-dm-slot="empty"] .dm-slot-chip-copy b{color:var(--primary-color,#0369a1)!important;font-weight:750!important}
    ${M} #ed-body [data-dm-slot="empty"] .dm-slot-chip{border-style:dashed!important}
    ${M} #ed-body .dm-slot-chip-go{color:var(--primary-color,#0369a1)!important}

    /* ── «Salva», fermo in fondo ── */
    ${M} #ed-body>.dm-save-footer{position:sticky!important;bottom:0!important;z-index:5!important;flex-wrap:nowrap!important;
      margin:22px 0 0!important;padding:12px 0 calc(12px + var(--dm-fondo-di-sistema,env(safe-area-inset-bottom,0px)))!important;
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

    /* ── il giro di tutte le schede ──
       Guardate una per una, sul telefono e sul computer. Qui solo come si
       vede: nessuna scheda cambia cosa fa. Gli id ripetuti (#ed-body#ed-body)
       servono a passare sopra le regole dei campi, che pesano di piu'. */

    /* L'entita' sotto il nome si spezzava a meta' parola
       («light.soggiorno_fa / retti»): ora sta su una riga e, se non ci sta,
       finisce coi puntini. Il nome, invece, puo' andare su due righe invece
       di diventare «Faretti soggior…». I veicoli scrivono una frase, non un
       id, e restano come sono. */
    ${M} #ed-body#ed-body :is(.ed-row-old.mono,.dm-server-copy>small):not(.ed-row:has(>.dm-veicolo-ic) *){
      display:block;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;
      overflow-wrap:normal!important;word-break:normal!important;max-width:100%}
    ${M} #ed-body .ed-row-main{min-width:0}
    ${M} #ed-body#ed-body .ed-row .ed-row-new:not(:has(input,select,[class])){white-space:normal!important;overflow:hidden!important;text-overflow:clip!important;
      display:-webkit-box!important;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:break-word}

    /* La stanza di una riga: «— Nessuna stanza —» si leggeva a meta' perche'
       la tendina era stretta e il carattere quello grande dei campi. */
    ${M} #ed-body#ed-body select.dm-room-entity{width:auto!important;max-width:100%!important;min-width:0!important;min-height:34px!important;
      padding:5px 30px 5px 11px!important;font-size:13px!important;border-radius:10px!important;text-overflow:ellipsis}

    /* Le misure del Mini PC: il nome e l'id in alto accanto all'icona, la
       scelta dell'entita' sotto a tutta larghezza. Prima la scelta stava nella
       colonna di mezzo, 164 px sul telefono: «sensor.mi…» e i due tasti uno
       sull'altro. */
    ${M} #ed-body#ed-body .dm-server-row{grid-template-columns:44px minmax(0,1fr) 40px!important;
      grid-template-areas:"icona nome via" "icona id via" "scelta scelta scelta"!important;column-gap:12px!important;row-gap:2px!important;align-items:center!important}
    ${M} #ed-body#ed-body .dm-server-copy{display:contents!important}
    ${M} #ed-body#ed-body .dm-server-icon{grid-area:icona}
    ${M} #ed-body#ed-body .dm-server-copy>strong{grid-area:nome;min-width:0}
    ${M} #ed-body#ed-body .dm-server-copy>small{grid-area:id;align-self:start}
    ${M} #ed-body#ed-body .dm-server-row>.ed-del{grid-area:via;align-self:start;width:40px!important;height:40px!important}
    ${M} #ed-body#ed-body .dm-server-entity-row{grid-area:scelta;margin:10px 0 0!important}

    /* «🗑 Elimina» di un campo con nome: sotto la scelta, a destra, come
       «✏️ Modifica» sta a destra sopra. Prima restava da solo su una riga fra
       il nome e la scelta. */
    ${M} #ed-body#ed-body .ed-slot[data-dm-entity-card] [data-dm-entity-chip="true"] .dm-chip-clear{order:4!important;margin-left:auto!important}

    /* Il nome di un campo a slot (Gestione termica, centrale): il pallino e
       l'icona stavano soli su una riga, il nome sotto. Ora stanno insieme e
       vanno a capo solo la stanza e il widget. */
    ${M} #ed-body#ed-body .ed-slot-lbl.dm-slot-lbl-affollata>input{flex:1 1 100%!important;width:auto!important}

    /* «Nel widget» dove l'interruttore ha una riga sua (Sezioni mie,
       Batterie, Contatori): senza scritta era una levetta senza nome. */
    ${M} #ed-body#ed-body :is(.dm-mia-ed-riga,.dm-dich-testo) .dm-widget-entity b{display:inline!important;font-size:10px!important}
    ${M} #ed-body#ed-body .dm-dich-testo>.dm-widget-entity{float:none!important;margin:0 0 4px!important;align-self:flex-start}
    /* Nelle righe d'elenco (Prese, Luci, Temperatura…) la levetta senza
       scritta galleggiava accanto al nome e non si capiva cosa facesse: va
       sotto l'id, con la sua parola, e il nome si prende tutta la larghezza. */
    ${M} #ed-body#ed-body .ed-row>.ed-row-main:has(>.dm-widget-entity){display:flex!important;flex-direction:column!important;align-items:flex-start!important}
    ${M} #ed-body#ed-body .ed-row>.ed-row-main>.dm-widget-entity{order:9!important;float:none!important;margin:6px 0 0!important;max-width:none!important}
    ${M} #ed-body#ed-body .ed-row>.ed-row-main>.dm-widget-entity b{display:inline;font-size:10px}
    ${M} #ed-body#ed-body .ed-row>.ed-row-main>:is(.ed-row-new,.ed-row-old){align-self:stretch}

    /* Le righe coi tasti ▲ ▼ ✏️ 🗑: i tasti stanno tutti in fila a destra.
       Le colonne erano due e i tasti quattro: due finivano sotto. */
    ${M} #ed-body#ed-body .ed-row.dm-room-config-row{grid-template-columns:52px minmax(0,1fr) repeat(4,38px)!important;gap:8px!important;min-height:72px!important}
    ${M} #ed-body#ed-body .ed-row.dm-room-config-row>.ed-del{width:38px!important;height:38px!important;margin:0!important}
    ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row{grid-template-columns:44px minmax(0,1fr) repeat(4,38px)!important;gap:8px!important}
    ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.dm-beta7-existing-action-icon~div:not([class]){display:none!important}
    ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.ed-row-main{grid-column:2!important}
    ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.ed-del{grid-column:auto!important;grid-row:1!important;width:38px!important;height:38px!important;margin:0!important}
    ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.dm-qa-gruppo-campo{grid-column:1 / -1!important}

    /* Un avviso personalizzato aveva due matite, una rossa e una blu, che
       aprivano la stessa cosa: resta quella nuova. */
    ${M} #ed-body .ed-row:has(>.dm-alert-edit)>.ed-del[onclick^="edEditAvvisoCustom"]{display:none!important}

    /* Le tessere del Widget: le due scelte («Solo quando qualcosa è acceso»,
       «Il tocco apre la sezione») hanno la loro riga, con l'interruttore
       accanto alla scritta e non a 800 px. */
    ${M} #ed-body#ed-body .ed-row.dm-widget-pref{display:grid!important;grid-template-columns:22px 32px minmax(0,1fr) repeat(2,38px) auto!important;
      column-gap:8px!important;row-gap:4px!important;align-items:center!important}
    ${M} #ed-body#ed-body .dm-widget-pref>.ed-row-main{display:contents!important}
    ${M} #ed-body#ed-body .dm-widget-pref>:is(.dm-widget-handle,.dm-widget-pref-icon,.dm-widget-move,.dm-widget-shown),
    ${M} #ed-body#ed-body .dm-widget-pref .ed-row-new{grid-row:1}
    ${M} #ed-body#ed-body .dm-widget-pref .ed-row-new{grid-column:3}
    ${M} #ed-body#ed-body .dm-widget-pref>.ed-row-main>:not(.ed-row-new){grid-column:3 / -1;min-width:0}
    ${M} #ed-body#ed-body .dm-widget-pref .dm-widget-solo-acceso{grid-column:3 / -1;justify-self:stretch;max-width:440px;padding:2px 0!important;gap:12px!important}
    ${M} #ed-body#ed-body .dm-widget-pref .dm-widget-solo-acceso>span{font-size:13px!important;font-weight:650!important;color:var(--text-dim,#475569)!important}
    ${M} #ed-body#ed-body .ed-row.dm-widget-compatto-row{flex-wrap:wrap!important}
    ${M} #ed-body#ed-body .dm-widget-compatto-row>.ed-row-main{flex:1 1 220px!important;min-width:0}
    ${M} #ed-body#ed-body .dm-widget-compatto-row>.dm-widget-compatto{flex:0 0 auto;margin-left:auto}

    /* Mini PC e Sezioni mie: ogni voce ha gia' il suo 🗑 che la toglie; il
       secondo «🗑 Elimina» sotto la scelta era un doppione. E «dm.server_cpu»
       sotto il nome e' un codice interno che non dice niente. */
    ${M} #ed-body#ed-body :is(.dm-server-entity-row,.dm-mia-ed-riga [data-dm-entity-chip="true"]) .dm-chip-clear{display:none!important}
    ${M} #ed-body#ed-body .dm-server-copy>small{display:none!important}
    ${M} #ed-body#ed-body .dm-server-row{grid-template-areas:"icona nome via" "scelta scelta scelta"!important}
    ${M} #ed-body .dm-energy-visibility-contract{display:none!important}

    /* Irrigazione: i campi del terreno sono scritti DENTRO la riga del
       sensore pioggia e si mettevano prima del suo nome, che restava solo in
       una colonna a destra. Vanno dopo, a tutta riga. */
    ${M} #ed-body#ed-body [data-dm-entity-chip="true"]>[data-dm-irr-soil-fields]{order:10!important;flex:1 1 100%!important;min-width:0}
    /* Un tasto in piu' dentro una riga (Allerte: «Metti», «Togli») sta sotto
       la scelta, accanto a «Modifica», non da solo sopra. */
    ${M} #ed-body#ed-body [data-dm-entity-chip="true"]>.ed-btn-add{order:4!important;width:auto!important;flex:0 0 auto!important}
    /* «Quando è scattato»: i campi partono tutti dall'alto. */
    ${M} #ed-body#ed-body .dm-scat-griglia{grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))!important;align-items:start!important}
    /* Salute: le tendine di una fila alla stessa altezza anche se un nome va
       su due righe. */
    ${M} #ed-body#ed-body .dm-salute-ed-voci{align-items:start!important}
    ${M} #ed-body#ed-body .dm-salute-ed-campo{display:grid!important;grid-template-rows:minmax(2.6em,auto) auto auto;align-content:start;gap:4px}
    ${M} #ed-body#ed-body .dm-salute-ed-campo>.ed-label{display:flex;align-items:flex-end}

    /* Le frecce e la matita sono tasti normali: col fondo rosa del cestino
       sembravano anche loro un «cancella». */
    ${M} #ed-body#ed-body .ed-del:is(.dm-people-move,.dm-room-move,.dm-move-existing,.dm-edit-existing,.dm-widget-move,[data-person-edit],[aria-label="Più in alto"],[aria-label="Più in basso"],[aria-label="Move up"],[aria-label="Move down"],[aria-label="Modifica"],[aria-label="Edit"],[title="Modifica"],[title="Edit"],[aria-label^="Sposta"]):not([disabled]){
      background:var(--card-bg,#fff)!important;border:1px solid var(--card-border,#dbe3ee)!important;color:var(--text,#0f172a)!important}

    /* Persone: sul telefono il nome si prende la riga accanto al ritratto e
       i tasti vanno sotto, a destra; prima diventava «Person…». */
    @media (max-width: 560px){
      /* Azioni rapide e tessere del Widget: ▲ ▼ vanno sulla seconda riga,
         a destra, e il nome ha lo spazio per essere letto intero
         («Lavatric / e», «Elettrodomestic / i»). */
      ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row{grid-template-columns:44px minmax(0,1fr) 38px 38px!important}
      ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.dm-beta7-existing-action-icon{grid-row:1 / span 2!important}
      ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.ed-row-main{grid-row:1 / span 2!important}
      ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.dm-move-existing{grid-row:2!important}
      ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.dm-move-existing[data-dm-move-passo="-1"]{grid-column:3!important}
      ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.dm-move-existing[data-dm-move-passo="1"]{grid-column:4!important}
      ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.ed-del:not(.dm-move-existing){grid-row:1!important}
      ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.dm-edit-existing{grid-column:3!important}
      ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.ed-del:not(.dm-move-existing):not(.dm-edit-existing){grid-column:4!important}
      ${M} #ed-body#ed-body .ed-row.dm-beta7-action-row>.dm-qa-gruppo-campo{grid-row:3!important}
      ${M} #ed-body#ed-body .ed-row.dm-widget-pref{grid-template-columns:22px 30px minmax(0,1fr) 36px 36px auto!important}
      ${M} #ed-body#ed-body .dm-widget-pref .ed-row-new{grid-column:3 / 6}
      ${M} #ed-body#ed-body .dm-widget-pref>.dm-widget-shown{grid-column:6}
      ${M} #ed-body#ed-body .dm-widget-pref>.dm-widget-move{grid-row:2!important}
      ${M} #ed-body#ed-body .dm-widget-pref>.dm-widget-move[data-widget-up]{grid-column:4}
      ${M} #ed-body#ed-body .dm-widget-pref>.dm-widget-move[data-widget-down]{grid-column:5}
      ${M} #ed-body#ed-body .dm-people-row-head{flex-wrap:wrap!important;row-gap:6px!important}
      ${M} #ed-body#ed-body .dm-people-row-head>.ed-row-main{flex:1 1 calc(100% - 70px)!important}
      ${M} #ed-body#ed-body .dm-people-row-head>.dm-people-move:first-of-type{margin-left:auto!important}
      /* Batterie, contatori e le altre schede dichiarate: stessa cosa, e la
         tendina della stanza non resta tagliata a «— Nessuna s…». */
      ${M} #ed-body#ed-body .dm-dich-testa{flex-wrap:wrap!important;row-gap:6px!important}
      ${M} #ed-body#ed-body .dm-dich-testa>.ed-row-main{flex:1 1 calc(100% - 70px)!important}
      ${M} #ed-body#ed-body .dm-dich-testa>.ed-row-main+*{margin-left:auto!important}
    }

    /* Campi con poca misura: l'ora di Alexa («11:00 PN»), la modalita' del
       Clima («Raffrescament»), le soglie dell'aria (le quattro cifre non ci
       stavano), le tendine dello Sport (senza veste). */
    ${M} #ed-body#ed-body input[type="time"]{min-width:136px!important;width:auto!important}
    ${M} #ed-body .dm-quick-climate-row{grid-template-columns:repeat(auto-fit,minmax(190px,1fr))!important}
    ${M} #ed-body#ed-body .dm-aria-ed-misura{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important}
    ${M} #ed-body#ed-body .dm-aria-ed-misura>.dm-aria-ed-nome{grid-column:1 / -1}
    ${M} #ed-body#ed-body .dm-aria-ed-soglia{min-width:0!important;width:100%!important;padding:8px 6px!important;text-align:center!important}
    ${M} #ed-body#ed-body .dm-sport-ed-campo select{box-sizing:border-box;width:100%;min-height:44px;padding:10px 12px!important;border-radius:12px!important;
      border:1.5px solid #c5cfdc!important;background:var(--card-bg,#fff)!important;font-size:15px!important}

    /* ── l'interruttore dentro Impostazioni ── */

    /* ── telefono ── */
    @media (max-width: 760px){
      ${M} .ed-shell>.${BINARIO}{display:none!important}
      #editor-modal.modal-wrapper[data-dm-cn] .ed-shell>.ed-body{grid-area:4 / 1 / 5 / 3}
      ${M} .ed-shell{padding-left:0!important;padding-right:0!important}
      .dm-cn-indietro{display:inline-block}
      .${INIZIO}{padding:18px 14px calc(28px + var(--dm-fondo-di-sistema,env(safe-area-inset-bottom,0px)))}
      .dm-cn-inizio-testa h2{font-size:26px}
      .dm-cn-inizio-testa p{font-size:14px}
      .dm-cn-griglia{grid-template-columns:1fr;gap:8px}
      .dm-cn-carta{grid-template-columns:auto 1fr auto;grid-template-areas:"g t s";align-items:center;padding:12px 14px}
      .dm-cn-carta-testo small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      .dm-cn-stato{align-self:center}
      .dm-cn-titolo-glifo{width:44px;height:44px;font-size:22px;border-radius:13px}
      .dm-cn-titolo-testo h2{font-size:22px}
      /* Sul telefono l'interruttore sta accanto al titolo, a destra come
         ovunque; «Anteprima» va sotto, a tutta riga. */
      .dm-cn-vede{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"testo scelta" "ant ant";row-gap:10px}
      .dm-cn-vede-testo{grid-area:testo}
      .dm-cn-vede>.dm-cn-interruttore{grid-area:scelta}
      .dm-cn-vede>.dm-cn-anteprima{grid-area:ant;justify-self:start}
      ${M} #ed-body>.dm-save-footer>.dm-save-footer-btn{min-width:0;padding:0 16px!important;margin-left:auto!important}
      ${M} #ed-body>.dm-save-footer:not([data-dm-cn-modificato])>.dm-cn-salva-stato{visibility:hidden}
      ${M} .dm-guida-riga button{padding:6px 10px!important;font-size:12.5px!important}
      /* Le linguette di una voce vanno a capo invece di finire tagliate al
         bordo («Acqua e ga»). */
      .dm-cn-parti{flex-wrap:wrap}
      .dm-cn-parte{flex:1 1 auto;padding:8px 10px;font-size:13px}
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
  /* La risposta del ponte arriva dopo: la pagina iniziale si ridisegna. */
  quandoCambianoLeIntegrazioni(() => {
    if (state.inizio) ensureInizio();
  });
  avvolgiLApertura();
  avvolgiIlCambioDiScheda();
  avvolgiMostraLaVoce();
  for (const evento of ["dashboardmodern:legacy-ready", "dashboardmodern:runtime-ready"])
    root.addEventListener?.(evento, () => {
      avvolgiLApertura();
      avvolgiIlCambioDiScheda();
      avvolgiMostraLaVoce();
      giro();
    });
  return true;
}

senzaCadere(installConfigNuovo);
