/* La sentinella: guarda la casa e dice quando c'e' qualcosa da dire.
 *
 * Non manda niente a nessuno. Guarda gli stati di Home Assistant — tutti
 * all'inizio, poi uno alla volta a ogni `state_changed` — e quando una regola
 * scatta tira fuori un **evento**: cos'e' successo, quanto e' urgente, di che
 * categoria e', con che parole dirlo e quali tasti metterci sotto. A chi
 * mandarlo, e se, lo decide `notifiche.js`, che sa dei telefoni, delle
 * persone, delle ore di silenzio e di chi vede quale telecamera.
 *
 * Le regole stanno tutte sul ponte, e non nell'app: il telefono puo' essere
 * spento, e la casa no. E stanno qui, in un posto solo, scritte come funzioni
 * di quello che si vede, cosi' una prova le accende con una casa finta e un
 * orologio finto e guarda cosa dicono.
 *
 * Le regole riconoscono le cose come le riconosce Home Assistant: per
 * `device_class` prima di tutto, e per nome solo dove Home Assistant una
 * classe non ce l'ha (un frigorifero, una lavatrice). Una regola che non
 * trova niente in casa non dice niente: una casa senza antifurto non riceve
 * «antifurto scattato», e una senza persone non sa quando e' vuota — e allora
 * non lo dice, invece di indovinare.
 */

import { CapireLaCasa, cosaApre, nomePulito } from "./capire-la-casa.js";
import {
  chiamataDelModo,
  ilModoChiedeIlCodice,
  modoCheDisinserisce,
  modoPerInserire,
  modoSuMisuraAcceso,
  normalizzaModiSuMisura,
  normalizzaScattato,
  SPEGNI_LA_SIRENA,
  valeScattato,
  CASELLA_DELLO_SCATTATO,
  CHIAVE_ANTIFURTO_SCATTATO,
  CHIAVE_ANTIFURTO_SU_MISURA,
} from "../plancia/src/core/antifurto-su-misura.js";
import { gliUps } from "./gli-ups.js";
import {
  carichiDellaPlancia,
  fasciaPiuBassa,
  giornoDi,
  letturaDellEnergia,
  prezzoAllOra,
  prezzoMedio,
} from "./l-energia-di-casa.js";
import { risolutoreDalla } from "./ricarica-di-notte.js";
import { batterieDiCasa } from "./la-giornata-di-casa.js";
import {
  elettrodomesticoDellaPlancia,
  tipoDellElettrodomestico,
} from "./il-tipo-dell-elettrodomestico.js";
import { laPappa, normalizzaAnimali } from "../plancia/src/core/animali-model.js";
import { CHIAVE_CITOFONO, normalizzaIngresso } from "../plancia/src/core/citofono-e-posta.js";
import { accesoPerIlConsumo } from "../plancia/src/core/consumo-del-clima.js";
import { eUnTermostato, termostatoCheScalda } from "../plancia/src/core/il-termostato.js";
import {
  isPersonEntity,
  normalizePeople,
  personViewModel,
} from "../plancia/src/core/person-model.js";
import { chiEInCasa } from "../plancia/src/core/assistente-di-casa.js";
import { righeDichiarate } from "../plancia/src/core/elenco-dichiarato.js";
import {
  CAMPI_IN_PIU,
  CHIAVE_VARCHI,
  contattiDichiaratiNelleFinestre,
  eUnContatto,
  varchiConLeFinestre,
  varchiDiCasa,
} from "../plancia/src/core/varchi-di-casa.js";
import { CHIAVE_VERSI, insiemeInvertiti } from "../plancia/src/core/verso-aperture.js";
import {
  dispositiviMuti,
  eAllAperto,
  entitaAllAperto,
  regoleDellAssistente,
} from "./l-assistente-al-telefono.js";
import {
  paroleDelBlackout,
  paroleDelCiclo,
  paroleDelMovimento,
  paroleDellAntifurto,
} from "./parole-delle-notifiche.js";

const MINUTO = 60 * 1000;
const ORA = 60 * MINUTO;

/* Le tre urgenze, e i loro nomi sul filo. */
export const URGENZE = Object.freeze(["bassa", "normale", "urgente"]);

/* Le categorie della pagina «Notifiche» nell'app, e gli eventi di ognuna. Il
 * nome dell'evento e' anche la chiave del suo interruttore nelle impostazioni
 * di un telefono (`notifiche.js`). */
export const CATEGORIE = Object.freeze({
  urgenti: ["antifurto", "ingresso", "allarmi", "campanello", "blackout"],
  sicurezza: ["inserimenti", "uscito", "aperture", "movimento"],
  casa: ["elettrodomestici", "frigo", "pioggia", "animali"],
  persone: ["arrivi"],
  assistente: ["suggerimenti"],
  manutenzione: ["riepilogo"],
  personalizzate: ["personalizzata"],
  /* I viaggi pianificati di gdanav (`viaggi.js`): «parti fra 10 minuti». */
  viaggi: ["viaggi"],
  /* Le notifiche delle automazioni di Home Assistant, anche in GdAHome
   * (`notifiche-di-home-assistant.js`). */
  homeassistant: ["ha_notify"],
});

export const EVENTI = Object.freeze(Object.values(CATEGORIE).flat());

export function categoriaDi(tipo) {
  for (const [categoria, tipi] of Object.entries(CATEGORIE))
    if (tipi.includes(tipo)) return categoria;
  return null;
}

/* ─── Come si riconoscono le cose ──────────────────────────────────────── */

const ALLARMI = Object.freeze({
  moisture: { it: "Allagamento", en: "Water leak", emoji: "💧" },
  smoke: { it: "Fumo", en: "Smoke", emoji: "🔥" },
  gas: { it: "Gas", en: "Gas", emoji: "⚠️" },
  carbon_monoxide: { it: "Monossido di carbonio", en: "Carbon monoxide", emoji: "⚠️" },
});

/* Gli stati dell'antifurto che si dicono quando cambiano: ogni modo di
 * inserirlo, e il disinserito. Non i passaggi («arming», «pending») ne'
 * lo scattato, che ha la sua notifica urgente. */
const MODI_DELL_ANTIFURTO = Object.freeze({
  armed_away: { it: "Inserito totale", en: "Armed away", emoji: "🔒" },
  armed_home: { it: "Inserito parziale (casa)", en: "Armed home", emoji: "🏠" },
  armed_night: { it: "Inserito notte", en: "Armed night", emoji: "🌙" },
  armed_vacation: { it: "Inserito vacanza", en: "Armed vacation", emoji: "🧳" },
  armed_custom_bypass: { it: "Inserito personalizzato", en: "Armed custom", emoji: "🛡️" },
  disarmed: { it: "Disinserito", en: "Disarmed", emoji: "🔓" },
});

/* Quanto una centrale deve restare «personalizzato» perche' lo si dica: piu'
 * dei pochi secondi fra un programma e l'altro. */
export const IN_BILICO_PER = 45 * 1000;

/* Due centrali con lo stesso nome che cambiano nello stesso modo entro
 * questo tempo sono la stessa centrale vista due volte. */
export const GEMELLE_ENTRO = 2 * 60 * 1000;

/* Il nome di una centrale per riconoscerne la gemella: senza maiuscole,
 * accenti, apostrofi e spazi («Casa d'Prova» e «Casa dprova» sono lo
 * stesso nome). */
export function nomeDaGemella(nome) {
  return String(nome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/* Il modo, detto corto, per «era …» nel disinserimento. */
const MODI_CORTI = Object.freeze({
  armed_away: { it: "Totale", en: "Away" },
  armed_home: { it: "Parziale (casa)", en: "Home" },
  armed_night: { it: "Notte", en: "Night" },
  armed_vacation: { it: "Vacanza", en: "Vacation" },
  armed_custom_bypass: { it: "Personalizzato", en: "Custom" },
});

const APERTURE = new Set(["door", "garage_door", "opening"]);
const COPERTURE_APERTE = new Set(["garage", "gate", "door"]);
const MOVIMENTO = new Set(["motion", "occupancy", "presence"]);

/* Anche «visitor» (Reolink) e «chime»: i citofoni non dicono tutti
 * «doorbell». Chi ha un nome diverso ancora lo sceglie nel Citofono della
 * plancia ([Sentinella._campanelliDellaPlancia]). */
const NOME_DEL_CAMPANELLO = /campanell|doorbell|citofon|ding|visitor|chime|suoneria/i;
/* Per gli eventi la parola intera: «ding» dentro «building» non e' un campanello. */
const EVENTO_DEL_CAMPANELLO = /campanell|doorbell|citofon|intercom|(^|[._])ding([._]|$)/i;
/* Un evento che dice solo «aperto»: la Ring Intercom ha accanto al suo
 * `event.<nome>_ding` anche `event.<nome>_intercom_unlock` (classe «button»,
 * `event_types: ["intercom_unlock"]`), e «intercom» nel nome lo faceva
 * passare per il campanello: si apriva la porta e suonava il telefono. */
const SOLO_APERTURA = /unlock|sblocc|open|apert|apri/i;
function eSoloUnApertura(id, attributi = {}) {
  const tipi = [
    ...(Array.isArray(attributi.event_types) ? attributi.event_types : []),
    attributi.event_type,
  ]
    .map((uno) => String(uno ?? "").trim())
    .filter(Boolean);
  if (tipi.length) return tipi.every((uno) => SOLO_APERTURA.test(uno));
  return /unlock|sblocc/i.test(id);
}
const NOME_DEL_CANCELLO = /cancell|gate|portone|cancel/i;
const NOME_DELLA_PIOGGIA = /pioggia|piove|rain/i;
const NOME_ELETTRODOMESTICO =
  /lavatric|lavastovigl|asciugatric|washer|washing|dishwasher|dryer|lavasciug/i;
const NOME_DEL_FREEZER = /freezer|congelator/i;

/* Il genere di un elettrodomestico, per non dirlo due volte. La lavastoviglie
 * prima della lavatrice: «dishwasher» contiene «washer». */
const GENERI_DI_ELETTRODOMESTICO = [
  ["lavastoviglie", /lavastovigl|dishwasher/i],
  ["lavasciuga", /lavasciug|washer.?dryer/i],
  ["asciugatrice", /asciugatric|dryer/i],
  ["lavatrice", /lavatric|washer|washing/i],
];
export function genereDiElettrodomestico(testo) {
  for (const [genere, forma] of GENERI_DI_ELETTRODOMESTICO) if (forma.test(testo)) return genere;
  return String(testo);
}
const STESSO_ELETTRODOMESTICO = 15 * 60 * 1000;

/* Il nome senza quello che dice la presa: «asciugatrice W», «Lavatrice
 * potenza», «Lavastoviglie kW» sono l'elettrodomestico, con la maiuscola. */
export function nomeDellElettrodomestico(nome) {
  const pulito = String(nome)
    .replace(/\b(potenza|power|consumo|watt|k?w)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!pulito) return String(nome);
  return pulito.charAt(0).toUpperCase() + pulito.slice(1);
}
const NOME_DEL_FRIGO = /frigo|fridge|refrigerat/i;
/* Un frigorifero che misura anche **la stanza** dove sta («temperatura
 * ambiente», `ambient_temperature`): quella e' alta per forza, e non e' il
 * frigo che si scalda. «Il mio ha anche la temperatura ambiente, che
 * ovviamente e' alta, e mi manda un avviso.» Lo stesso per il condensatore,
 * il compressore, l'esterno. */
const NON_E_DENTRO =
  /ambient|ambiente|room|stanza|outdoor|outside|external|esterna|esterno|condens|compress|evaporat/i;

const PIOVE = new Set(["rainy", "pouring", "lightning-rainy", "hail", "snowy-rainy"]);
const FINITO =
  /^(finished|finish|end|ended|done|complete|completed|finito|terminato|completato|fine)$/i;

/* Le soglie di un frigorifero e di un congelatore: oltre, per un quarto
 * d'ora, si dice. Sono quelle di chi li vende, con un margine. */
const SOGLIA_DEL_FREEZER = -12;
const SOGLIA_DEL_FRIGO = 8;

/* Quanto deve durare una cosa perche' la si dica. Una porta aperta per un
 * minuto e' una porta che si sta chiudendo. */
const APERTA_DA = 10 * MINUTO;
const FRIGO_CALDO_DA = 15 * MINUTO;
const PORTA_DEL_FRIGO_DA = 3 * MINUTO;
const LUCI_CON_CASA_VUOTA_DA = 30 * MINUTO;
/* La casa dorme: niente luci e niente movimento da venti minuti. */
const CASA_CHE_DORME_DA = 20 * MINUTO;
const CLIMA_CON_CASA_VUOTA_DA = 60 * MINUTO;
/* Il movimento con la casa vuota. «Ieri mi arrivavano notifiche di continuo
 * […] da parte dei sensori di movimento. A casa c'era mia suocera»: la casa e'
 * vuota per le persone di Home Assistant, ma chi non ha un telefono abbinato
 * non e' una persona, e ogni passaggio davanti a un sensore era una notifica.
 * Adesso: un sensore si dice una volta finche' non sta fermo due ore; dopo una
 * notifica, per mezz'ora nessun'altra; e tre movimenti in un quarto d'ora
 * vogliono dire che in casa qualcuno c'e' — da li' tace finche' la casa non
 * resta ferma quattro ore, o finche' non torna qualcuno. Il primo movimento
 * pero' si dice sempre: e' quello che serve. */
const MOVIMENTO_TORNA_NOTIZIA_DOPO = 2 * ORA;
const MOVIMENTO_IN_CASA_VUOTA_OGNI = 30 * MINUTO;
const QUALCUNO_C_E_DOPO = 3;
const QUALCUNO_C_E_IN = 15 * MINUTO;
const QUALCUNO_DIMENTICATO_DOPO = 4 * ORA;
/* L'uscita, come quella dell'antifurto. «Ed io sono dentro»: alle 9:36 il
 * telefono di Raffaele ha detto che era uscito, e nello stesso minuto
 * presenza, telecamera, corridoio e letto si sono accesi — quattro notifiche
 * «casa vuota», e la porta dello studio «uscita l'ultima persona alle 9:36».
 * Chi esce davvero si lascia dietro una casa ferma; chi e' dentro no. La casa
 * e' vuota davvero quando, dopo l'ultima uscita, e' rimasta ferma dieci
 * minuti: ogni movimento li fa ripartire, e cosi' un sensore che dice che
 * qualcuno c'e' adesso — il letto occupato, la presenza della stanza. Un
 * sensore di passaggio acceso da mezz'ora, o di presenza da dodici ore, e'
 * incantato e non conta. */
const USCITA = 10 * MINUTO;
const PASSAGGIO_ACCESO_AL_PIU = 30 * MINUTO;
const PRESENZA_ACCESA_AL_PIU = 12 * ORA;
/* Un'entita' che torna da `unavailable` dopo almeno mezz'ora, da sola: il
 * suo dispositivo dorme e si sveglia, non e' rotto (`dispositiviMuti`). */
const TORNATO_DOPO = 30 * MINUTO;
const ELETTRODOMESTICO_ACCESO = 15; // W
const ELETTRODOMESTICO_FERMO = 5; // W
const ELETTRODOMESTICO_GIRA_ALMENO = 10 * MINUTO;
const ELETTRODOMESTICO_FERMO_DA = 5 * MINUTO;

/* Di notte: dalle dieci di sera alle sei del mattino, nell'ora di casa. */
export function eNotte(data) {
  const ora = data.getHours();
  return ora >= 22 || ora < 6;
}

/* Le parole che dicono dov'e' una cosa: dall'identificativo e dal nome, senza
 * quelle che dicono cos'e' («motion», «camera», «rilevamento»…), che due
 * sensori di due telecamere diverse hanno uguali. */
const PAROLE_DI_TUTTI =
  /^(binary|sensor|sensore|camera|telecamera|motion|movimento|detection|detected|rilevamento|rilevato|line|crossing|attraversamento|intrusion|intrusione|occupancy|presence|presenza|field|alarm|allarme|stream|main|snapshot)$/;
export function paroleDelNome(id, nome = "") {
  const testo = `${String(id || "").split(".")[1] || ""} ${String(nome || "")}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return new Set(
    testo.split(/[^a-z0-9]+/).filter((una) => una.length > 3 && !PAROLE_DI_TUTTI.test(una)),
  );
}

/* Il nome di un'entita': quello che le ha dato chi l'ha messa, o — senza —
 * dall'identificativo, con la prima lettera grande: «casa_al_lago» era
 * «casa al lago» in testa alla notifica. */
export const nomeDi = (stato, id) => {
  const scritto = stato?.attributes?.friendly_name;
  if (scritto) return String(scritto).slice(0, 60);
  const daLId = String(id || "")
    .split(".")[1]
    ?.replace(/_/g, " ")
    .trim();
  if (!daLId) return String(id || "").slice(0, 60);
  return (daLId[0].toUpperCase() + daLId.slice(1)).slice(0, 60);
};

export const dominioDi = (id) => String(id).split(".")[0];

const numero = (valore) => {
  const n = Number(String(valore ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

const duePassi = (it, en) => ({ it, en });

/* Le parole semplici di un racconto, nelle due lingue: le stesse che
 * `notifiche.js` scrive a chi ha scelto le notifiche semplici. */
const inDueLingue = (comporre, dati) => {
  const it = comporre(dati, "it");
  const en = comporre(dati, "en");
  return { it: { titolo: it.titolo, testo: it.testo }, en: { titolo: en.titolo, testo: en.testo } };
};

const oraMinuti = (istante) => {
  const d = new Date(istante);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/* Il servizio di un tasto su misura, nella forma dei tasti delle notifiche:
 * dominio, servizio, entita' e — per un menu — l'opzione da scegliere. */
function servizioDelModo(modo) {
  const chiamata = chiamataDelModo(modo);
  if (!chiamata) return null;
  return {
    dominio: chiamata.domain,
    servizio: chiamata.service,
    entita: [chiamata.entity],
    ...(chiamata.data.option ? { dati: { option: chiamata.data.option } } : {}),
  };
}

const oraSecondi = (istante) => {
  const d = new Date(istante);
  return `${oraMinuti(istante)}:${String(d.getSeconds()).padStart(2, "0")}`;
};

/* Per quanto, detto a una persona. */
export function perQuanto(ms, lingua = "it") {
  const minuti = Math.max(1, Math.round(ms / MINUTO));
  if (minuti < 60) return `${minuti} min`;
  const ore = Math.round(minuti / 60);
  return lingua === "en" ? `${ore} h` : `${ore} h`;
}

/* ─── Le parole delle regole ───────────────────────────────────────────
 *
 * Come si dice ogni notifica che non ha un racconto
 * (`parole-delle-notifiche.js`): le stesse funzioni per la regola vera e per
 * l'esempio di «Prova: mandamela adesso» (`notifiche.js`, `esempioDi`), cosi'
 * la prova arriva con le parole e i tasti di quella vera. */

/** «Guarda», sotto una notifica: apre l'app. */
export const tastoGuarda = () => ({ id: "guarda", parole: duePassi("Guarda", "View"), apre: true });

/** L'antifurto inserito in un modo, o disinserito. `null` per uno stato che non si dice.
 *
 * «Non mi dice quale programma è stato disinserito»: il disinserimento dice
 * anche com'era inserito prima (`prima`: lo stato detto prima e, per una
 * centrale che li elenca, i suoi programmi inseriti). */
export function paroleDellInserimento(stato, nome, chi = "", prima = null) {
  const modo = MODI_DELL_ANTIFURTO[stato];
  if (!modo) return null;
  const corto = stato === "disarmed" ? MODI_CORTI[prima?.stato] : null;
  const programmi = (Array.isArray(prima?.programmi) ? prima.programmi : [])
    .map((uno) => String(uno ?? "").trim())
    .filter(Boolean)
    .slice(0, 6)
    .join(", ")
    .slice(0, 120);
  const era = (lingua) => {
    if (!corto && !programmi) return "";
    const parola = lingua === "en" ? "was" : "era";
    if (!corto) return ` · ${parola} ${programmi}`;
    return ` · ${parola} ${corto[lingua]}${programmi ? ` (${programmi})` : ""}`;
  };
  return {
    it: {
      titolo: `${modo.emoji} Antifurto · ${modo.it}`,
      testo: `${nome}${era("it")}${chi ? ` · da ${chi}` : ""}`,
    },
    en: {
      titolo: `${modo.emoji} Alarm · ${modo.en}`,
      testo: `${nome}${era("en")}${chi ? ` · by ${chi}` : ""}`,
    },
  };
}

/* «Stai entrando»: la centrale conta il tempo per disinserire, prima di
 * scattare. Il tempo che resta lo dicono solo certe centrali (Alarmo:
 * `delay`, in secondi); le altre no, e allora la notifica vale tre minuti. */
export const INGRESSO_SENZA_TEMPO = 3 * 60;

/** I secondi che la centrale da' per disinserire, se li dice. */
export function secondiDellIngresso(centrale) {
  const detti = Number(centrale?.attributes?.delay);
  return Number.isFinite(detti) && detti > 0 && detti <= 600 ? Math.round(detti) : null;
}

/** Le parole di «Stai entrando». */
export function paroleDellIngresso(nome, secondi = null) {
  return {
    it: {
      titolo: "🔑 Stai entrando: disinserisci",
      testo: secondi
        ? `${nome} · hai ${secondi} secondi prima che scatti`
        : `${nome} · disinserisci prima che scatti`,
    },
    en: {
      titolo: "🔑 Coming in: disarm",
      testo: secondi
        ? `${nome} · ${secondi} seconds before it goes off`
        : `${nome} · disarm before it goes off`,
    },
  };
}

/** Allagamento, fumo, gas, monossido: `classe` e' la `device_class`. */
export function paroleDellAllarme(classe, nome) {
  const cosa = ALLARMI[classe];
  if (!cosa) return null;
  return {
    it: {
      titolo: `${cosa.emoji} ${cosa.it} · ${nome}`,
      testo: "Il sensore se n'è accorto adesso",
    },
    en: { titolo: `${cosa.emoji} ${cosa.en} · ${nome}`, testo: "The sensor just noticed" },
  };
}

export function paroleDelCampanello(nome) {
  return {
    it: { titolo: "🔔 Suona il campanello", testo: `${nome} · adesso` },
    en: { titolo: "🔔 Someone's at the door", testo: `${nome} · now` },
  };
}

/* Gli eventi e i pulsanti: lo stato e' l'ora dell'ultima pressione. */
const COME_UN_PULSANTE = new Set(["event", "button", "input_button"]);

/**
 * Se il campanello scelto nel Citofono ha suonato, da com'era a com'e': un
 * evento o un pulsante che cambia (l'ora dell'ultima pressione), un sensore
 * che si accende, o che dice «ring». Mai da o verso «unavailable».
 *
 * Un evento o un pulsante che non ha mai suonato e' «unknown», e la sua prima
 * pressione e' «unknown» → l'ora: e' una pressione vera, la prima dopo
 * l'installazione (o dopo che Home Assistant ha perso quella di prima). Il
 * Ring di un cliente non suonava al primo squillo. Per un sensore invece
 * «unknown» → «on» e' Home Assistant che si accende, e non si dice.
 */
export function suonaIlCitofono(dominio, era, adesso) {
  if (era === adesso || !adesso) return false;
  if (["unavailable", "unknown"].includes(adesso) || [undefined, "unavailable"].includes(era))
    return false;
  if (COME_UN_PULSANTE.has(dominio)) return true;
  if (era === "unknown") return false;
  if (["binary_sensor", "switch", "input_boolean"].includes(dominio))
    return adesso === "on" && era === "off";
  if (dominio === "sensor")
    return (
      /^(on|ring|ringing|ding|pressed|true|1)$/i.test(adesso) || !Number.isNaN(Date.parse(adesso))
    );
  return adesso === "on";
}

/** Cosa apre il Citofono: una serratura, un cancello, un pulsante. */
function apriDalCitofono(id) {
  const dominio = dominioDi(String(id || ""));
  if (dominio === "lock") return { dominio: "lock", servizio: "unlock", entita: [id] };
  if (dominio === "cover") return { dominio: "cover", servizio: "open_cover", entita: [id] };
  if (dominio === "button") return { dominio: "button", servizio: "press", entita: [id] };
  return null;
}

/**
 * Se un clima sta lavorando davvero, non solo se e' in un modo diverso da
 * «off». Dal campo: «mi arriva sempre la notifica del clima acceso, ma e'
 * tutto spento». Un termostato col programma resta in «heat» o «auto» tutto
 * il giorno, e la plancia lo mostra spento quando `hvac_action` dice che e'
 * fermo («idle», «off»): conta quello. Senza `hvac_action`, il modo.
 */
export function climaCheLavora(stato) {
  const modo = String(stato?.state ?? "").toLowerCase();
  if (["off", "unavailable", "unknown", ""].includes(modo)) return false;
  const azione = String(stato?.attributes?.hvac_action ?? "").toLowerCase();
  if (azione)
    return ["heating", "preheating", "cooling", "drying", "fan", "defrosting"].includes(azione);
  return true;
}

/**
 * Il clima acceso come lo dice la plancia: chi ha messo una presa con la
 * soglia (`cd_clima_units`, `consumo` e `soglia_consumo`) lo legge dai watt —
 * un condizionatore spento col telecomando resta in «cool» per Home
 * Assistant, e la presa dice la verita'. Senza presa, `climaCheLavora`.
 * «Per il clima pero' lo da' ancora acceso»: le notifiche non guardavano i
 * watt, e la plancia si'.
 */
export function climaAcceso(id, stato, unita = [], statoDi = () => undefined) {
  const sua = (Array.isArray(unita) ? unita : []).find(
    (u) => String(u?.entity ?? "").trim() === id,
  );
  const presa = String(sua?.consumo ?? "").trim();
  if (sua && presa) {
    const daiWatt = accesoPerIlConsumo(sua, { [presa]: statoDi(presa) });
    if (daiWatt !== null) return daiWatt;
  }
  if (eUnTermostato(stato, sua)) return termostatoCheScalda(stato);
  return climaCheLavora(stato);
}

/* Il termostato — acceso non vuol dire in funzione — sta nel nucleo della
 * plancia, che lo legge per le sue «unita' accese» con la stessa regola di
 * queste notifiche (`plancia/src/core/il-termostato.js`). */
export { eUnTermostato, termostatoCheScalda };

/* Le unita' del clima della plancia, scritte come lista o come testo JSON. */
export function unitaDelClima(valori = {}) {
  const grezze = valori?.cd_clima_units;
  if (Array.isArray(grezze)) return grezze;
  if (typeof grezze === "string") {
    try {
      const lette = JSON.parse(grezze);
      return Array.isArray(lette) ? lette : [];
    } catch (_errore) {
      return [];
    }
  }
  return [];
}

/** I tasti del campanello: «Apri cancello» se c'e' un cancello, e «Ignora». */
export function tastiDelCampanello(cancello) {
  return [
    ...(cancello
      ? [{ id: "apri", parole: duePassi("Apri cancello", "Open gate"), servizio: cancello }]
      : []),
    { id: "ignora", parole: duePassi("Ignora", "Ignore"), ignora: true },
  ];
}

/** Una persona che arriva (`arriva`) o che esce. */
export function paroleDellArrivo(nome, arriva) {
  return arriva
    ? {
        it: { titolo: `🏠 ${nome} è arrivato a casa`, testo: "Adesso" },
        en: { titolo: `🏠 ${nome} got home`, testo: "Just now" },
      }
    : {
        it: { titolo: `👋 ${nome} è uscito`, testo: "Adesso" },
        en: { titolo: `👋 ${nome} left`, testo: "Just now" },
      };
}

/** L'ultimo esce e l'antifurto e' spento. */
export function paroleDellUscito(chi) {
  return {
    it: {
      titolo: "🛡️ Uscito senza antifurto",
      testo: `${chi} è l'ultimo a uscire e l'antifurto è spento`,
    },
    en: {
      titolo: "🛡️ Left without the alarm",
      testo: `${chi} was the last to leave and the alarm is off`,
    },
  };
}

/** «Inserisci» e «Più tardi»; con una centrale che vuole il codice, l'app. */
export function tastiDellUscito(centrale, { conCodice = false } = {}) {
  return conCodice
    ? [{ id: "guarda", parole: duePassi("Apri l'app", "Open the app"), apre: true }]
    : [
        {
          id: "inserisci",
          parole: duePassi("Inserisci", "Arm"),
          servizio: {
            dominio: "alarm_control_panel",
            servizio: "alarm_arm_away",
            entita: [centrale],
          },
        },
        { id: "piu-tardi", parole: duePassi("Più tardi", "Later"), piuTardi: true },
      ];
}

/** Una porta, una finestra o un garage rimasti aperti. `cosa` viene da
 * `cosaApre`; `da` sono i millisecondi; `ultima` l'ora dell'ultima uscita. */
export function paroleDellApertura({ dove, cosa, vuota, da, ultima = null }) {
  return {
    it: {
      titolo:
        vuota === true
          ? `🚪 ${dove}: ${cosa.it} aperta, in casa non c'è nessuno`
          : `🚪 ${dove}: la ${cosa.it} è ancora aperta`,
      testo:
        vuota === true
          ? `Aperta da ${perQuanto(da)}${ultima ? `, uscita l'ultima persona alle ${ultima}` : ""}.`
          : "In casa si dorme. Di solito di notte è chiusa.",
    },
    en: {
      titolo:
        vuota === true
          ? `🚪 ${dove}: ${cosa.en} open, nobody's home`
          : `🚪 ${dove}: the ${cosa.en} is still open`,
      testo:
        vuota === true
          ? `Open for ${perQuanto(da, "en")}${ultima ? `, last person left at ${ultima}` : ""}.`
          : "The house is asleep. It's usually closed at night.",
    },
  };
}

/** «Chiudi» (solo per una copertura), «Va bene così/stanotte», «Più tardi». */
export function tastiDellApertura(id, { copertura = false, vuota = false } = {}) {
  return [
    ...(copertura
      ? [
          {
            id: "chiudi",
            parole: duePassi("Chiudi", "Close"),
            servizio: { dominio: "cover", servizio: "close_cover", entita: [id] },
          },
        ]
      : []),
    {
      id: "va-bene",
      parole:
        vuota === true
          ? duePassi("Va bene così", "That's fine")
          : duePassi("Va bene stanotte", "Fine tonight"),
      vaBene: [id],
    },
    { id: "piu-tardi", parole: duePassi("Più tardi", "Later"), piuTardi: true },
  ];
}

/** E' l'ora della pappa: `nome` dell'animale (o la sua specie), `da` in ms
 * dall'ultima. */
export function paroleDellaPappa({ nome, specie, da }) {
  const chi = nome || { gatto: "del gatto", cane: "del cane" }[specie] || "dell'animale";
  const who = nome || { gatto: "the cat", cane: "the dog" }[specie] || "your pet";
  return {
    it: {
      titolo: `🍽️ È ora della pappa ${nome ? `di ${chi}` : chi}`,
      testo: `L'ultima ${perQuanto(da)} fa`,
    },
    en: { titolo: `🍽️ Feeding time for ${who}`, testo: `Last meal ${perQuanto(da, "en")} ago` },
  };
}

/** Il frigo o il congelatore troppo caldi: `valore` com'e' lo stato, `da` in ms. */
export function paroleDelFrigoCaldo({ nome, valore, unita = "°C", da }) {
  return {
    it: { titolo: `🧊 ${nome}: troppo caldo`, testo: `${valore} ${unita} da ${perQuanto(da)}` },
    en: {
      titolo: `🧊 ${nome}: too warm`,
      testo: `${valore} ${unita} for ${perQuanto(da, "en")}`,
    },
  };
}

export function paroleDellaPortaDelFrigo({ nome, da }) {
  return {
    it: { titolo: `🧊 ${nome}: porta aperta`, testo: `Aperta da ${perQuanto(da)}` },
    en: { titolo: `🧊 ${nome}: door open`, testo: `Open for ${perQuanto(da, "en")}` },
  };
}

/** Piove (o piovera' fra `fra` minuti) con queste finestre aperte. */
export function paroleDellaPioggia(aperte, { fra = null } = {}) {
  const quali = aperte.slice(0, 3).join(", ");
  return fra
    ? {
        it: { titolo: `🌧️ Tra ${fra} min piove`, testo: `Finestre aperte: ${quali}` },
        en: { titolo: `🌧️ Rain in ${fra} min`, testo: `Open windows: ${quali}` },
      }
    : {
        it: { titolo: "🌧️ Piove", testo: `Finestre aperte: ${quali}` },
        en: { titolo: "🌧️ It's raining", testo: `Open windows: ${quali}` },
      };
}

/** Le luci accese con la casa vuota da `per` ms: `accese` i nomi da spegnere,
 * `lasciate` quelli che l'assistente lascia stare. */
export function paroleDelleLuci({ per, accese, lasciate = [] }) {
  const quante = accese.length;
  /* Quelle lasciate stare si dicono, in una riga: chi legge sa che
   * l'assistente le ha viste, e perche' non le tocca. */
  const nomiLasciati = lasciate.slice(0, 2);
  const restaIt = nomiLasciati.length
    ? ` Restano accese ${nomiLasciati.join(", ")}${lasciate.length > 2 ? ` e altre ${lasciate.length - 2}` : ""}.`
    : "";
  const restaEn = nomiLasciati.length
    ? ` Leaving on ${nomiLasciati.join(", ")}${lasciate.length > 2 ? ` and ${lasciate.length - 2} more` : ""}.`
    : "";
  const elenco = (lingua) =>
    quante === 1
      ? accese[0]
      : `${accese.slice(0, 3).join(", ")}${quante > 3 ? (lingua === "en" ? ` and ${quante - 3} more` : ` e altre ${quante - 3}`) : ""}`;
  return {
    it: {
      titolo: `💡 Nessuno in casa da ${perQuanto(per)}`,
      testo: `${quante === 1 ? "Accesa" : "Accese"}: ${elenco("it")}.${restaIt} ${quante === 1 ? "La spengo?" : "Le spengo?"}`,
    },
    en: {
      titolo: `💡 Nobody home for ${perQuanto(per, "en")}`,
      testo: `On: ${elenco("en")}.${restaEn} Turn ${quante === 1 ? "it" : "them"} off?`,
    },
  };
}

/** «Spegni» spegne solo `entita` (non quelle lasciate stare), «Restano così»
 * se le ricorda, «Più tardi» rimanda. */
export function tastiDelleLuci(entita) {
  const quante = entita.length;
  return [
    {
      id: "spegni",
      parole:
        quante === 1
          ? duePassi("Spegni", "Turn off")
          : duePassi(`Spegni le ${quante} luci`, `Turn off ${quante} lights`),
      servizio: { dominio: "light", servizio: "turn_off", entita: entita.slice(0, 40) },
    },
    {
      id: "resta",
      parole:
        quante === 1
          ? duePassi("Resta così", "Leave it on")
          : duePassi("Restano così", "Leave them on"),
      resta: entita.slice(0, 40),
    },
    { id: "piu-tardi", parole: duePassi("Più tardi", "Later"), piuTardi: true },
  ];
}

/* ─── La sentinella ────────────────────────────────────────────────────── */

export class Sentinella {
  constructor({
    adesso = () => Date.now(),
    quando = () => {},
    registro = null,
    capire = null,
  } = {}) {
    this.adesso = adesso;
    /* Cosa sono le cose e cosa e' normale per questa casa
     * (`capire-la-casa.js`). Senza disco nelle prove. */
    this.capire = capire || new CapireLaCasa({ adesso, memoria: {} });
    this.quando = quando;
    this.registro = registro;
    /** Gli stati, per entita': `{state, attributes, dal}`. */
    this.stati = new Map();
    /** Di quale dispositivo e' ogni entita' (`registri.js`): serve a trovare
     * la telecamera dello stesso campanello. */
    this.dispositivoDi = {};
    /** L'area di ogni entita', col nome che le ha dato chi abita
     * (`registri.js`, via `notifiche.js`): «Cucina», «Taverna». Vuota senza
     * registri, e allora le regole che vogliono «la stessa stanza» tacciono. */
    this.aree = new Map();
    /** Le entita' che i registri dicono nascoste, disattivate o di
     * diagnostica: non contano fra i dispositivi muti. */
    this.daNonContare = new Set();
    /** Il nome di ogni dispositivo, per dire quale non risponde. */
    this.nomiDeiDispositivi = {};
    /** Marca e modello di ogni dispositivo (`registri.js`): dicono se un
     * termometro e' quello di una stanza o di una televisione (#452). */
    this.modelliDeiDispositivi = {};
    /** Le entita' che i registri dicono di diagnostica o di configurazione:
     * la temperatura del chip di una presa non e' quella della stanza. */
    this.diagnostiche = new Set();
    /** Le notifiche personalizzate, come le tiene `notifiche.js`. */
    this.personalizzate = [];
    /* Quello che una regola deve ricordarsi fra un giro e l'altro: da quando
     * un elettrodomestico gira, se una cosa lunga e' gia' stata detta. */
    this._memoria = new Map();
    /** La configurazione della plancia principale (i valori salvati): la
     * mette `notifiche.js`. Da qui si leggono le fasce, le caselle
     * dell'energia, gli UPS e l'antifurto su misura. */
    this.valori = () => ({});
    /** Il taccuino dell'energia (`l-energia-di-casa.js`): lo mette
     * `notifiche.js`. Senza, i conti dei cicli e della giornata non ci sono. */
    this.taccuino = null;
    /** Se almeno un telefono vuole il movimento sempre, anche con la gente in
     * casa e di giorno: lo dice `notifiche.js`. Di serie no — con qualcuno in
     * casa il movimento non e' una notizia. */
    this.movimentoSempre = false;
    /* Le ultime porte, finestre e movimenti accesi: «che cosa e' successo
     * prima» nella notifica dell'antifurto scattato. */
    this._recenti = [];
    /* L'antifurto: l'ultimo stato detto di ogni centrale, e quelle ferme a
     * meta' strada fra due modi (vedi `_inserimento`). */
    this._inserimentoDetto = new Map();
    this._inBilico = new Map();
    /* I programmi inseriti all'ultimo inserimento detto, per dire nel
     * disinserimento che cosa si e' tolto; e l'ultimo cambio detto per ogni
     * nome di centrale, per non dirlo due volte da due centrali gemelle. */
    this._programmiDetti = new Map();
    this._gemelle = new Map();
    /* Com'era ogni UPS al giro prima. */
    this._ups = new Map();
    this._conSole = false;
    /* Quello che le regole dell'assistente al telefono si ricordano fra un
     * giro e l'altro (`l-assistente-al-telefono.js`), e le chiavi che al giro
     * prima valevano: quelle che smettono di valere si riarmano. */
    this._memoriaDellAssistente = new Map();
    this._attiveDellAssistente = new Set();
    /* I dispositivi visti tornare da soli da `unavailable`, e quando. */
    this._tornatiDaSoli = new Map();
    /* Il movimento con la casa vuota: quali sensori sono gia' stati detti,
     * l'ultima notifica, gli ultimi movimenti e se qualcuno in casa c'e'
     * (`_movimentoDaDire`). Si azzera quando torna qualcuno. */
    this._movimento = null;
  }

  /* ─── La configurazione della plancia ──────────────────────────────── */

  _valori() {
    try {
      return this.valori() || {};
    } catch (_errore) {
      return {};
    }
  }

  /* Casella della plancia → entita' (`dm.energy_potenza_fotovoltaico` →
   * `sensor.inverter_pv`). */
  _risolutore(valori = this._valori()) {
    const risolvi = risolutoreDalla(valori);
    return (casella) => {
      try {
        return risolvi(casella);
      } catch (_errore) {
        return "";
      }
    };
  }

  /* Gli stati nella forma di Home Assistant, per i moduli della plancia che
   * li vogliono come oggetto (`states[id].state`). Non si copia niente: si
   * guarda nella mappa quando chiedono. */
  statiComeOggetto() {
    const stati = this.stati;
    return new Proxy(
      {},
      {
        get(_t, id) {
          const st = stati.get(String(id));
          return st ? { ...st, last_changed: new Date(st.dal).toISOString() } : undefined;
        },
        has(_t, id) {
          return stati.has(String(id));
        },
        ownKeys() {
          return [...stati.keys()];
        },
        getOwnPropertyDescriptor(_t, id) {
          const st = stati.get(String(id));
          return st
            ? {
                enumerable: true,
                configurable: true,
                value: { ...st, last_changed: new Date(st.dal).toISOString() },
              }
            : undefined;
        },
      },
    );
  }

  /* Il prezzo della corrente in quell'istante, dalle fasce della plancia. */
  prezzo(istante, valori = this._valori()) {
    return prezzoAllOra(
      {
        fasce: valori.cd_fasce_kwh,
        costo: valori.cd_costo_kwh,
        entita: this._entitaDelPrezzo(valori),
        stato: (id) => this.stati.get(id),
      },
      istante,
    );
  }

  /* Il prezzo di casa in media sulla settimana (`prezzoMedio`): per GdANav,
   * che non sa a che ora l'auto e' stata caricata. `null` senza un prezzo. */
  prezzoMedio(istante, valori = this._valori()) {
    return prezzoMedio(
      {
        fasce: valori.cd_fasce_kwh,
        costo: valori.cd_costo_kwh,
        entita: this._entitaDelPrezzo(valori),
        stato: (id) => this.stati.get(id),
      },
      istante,
    );
  }

  /* `rates.import_entity` dallo stato della plancia, ricordato per testo.
   * Il prezzo lo chiede il taccuino dell'energia a ogni campione e le regole
   * a ogni ciclo finito, e ogni volta rileggere tutto `dm_dashboard_state`
   * (che puo' pesare qualche centinaio di KB) per un nome solo era CPU
   * buttata. Il testo cambia solo quando cambia la plancia. */
  _sceltaDelPrezzo(grezzo) {
    if (typeof grezzo !== "string")
      return String(grezzo?.sections?.energy?.rates?.import_entity ?? "").trim();
    if (this._prezzoRicordato?.testo === grezzo) return this._prezzoRicordato.scelta;
    const scelta = String(JSON.parse(grezzo)?.sections?.energy?.rates?.import_entity ?? "").trim();
    this._prezzoRicordato = { testo: grezzo, scelta };
    return scelta;
  }

  /* L'entita' del prezzo di acquisto scelta nella sezione Energia della
   * plancia (`rates.import_entity`), con la casella `dm.` gia' risolta. */
  _entitaDelPrezzo(valori = this._valori()) {
    let scelta = "";
    try {
      scelta = this._sceltaDelPrezzo(valori.dm_dashboard_state);
    } catch (_errore) {
      return "";
    }
    if (!scelta) return "";
    if (!scelta.startsWith("dm.")) return scelta;
    return this._risolutore(valori)(scelta) || "";
  }

  /* L'antifurto su misura: quando e' scattato, e i suoi tasti. */
  _suMisura(valori = this._valori()) {
    const risolvi = this._risolutore(valori);
    let modi = valori[CHIAVE_ANTIFURTO_SU_MISURA];
    if (typeof modi === "string") {
      try {
        modi = JSON.parse(modi);
      } catch (_errore) {
        modi = [];
      }
    }
    return {
      scattato: normalizzaScattato(
        valori[CHIAVE_ANTIFURTO_SCATTATO],
        risolvi(CASELLA_DELLO_SCATTATO),
      ),
      modi: normalizzaModiSuMisura(modi),
    };
  }

  /* ─── Quello che arriva da Home Assistant ──────────────────────────── */

  /* Tutti gli stati insieme, all'inizio o dopo una caduta del filo. Non fa
   * scattare niente: quello che e' gia' cosi' non e' una novita'. */
  carica(elenco) {
    this.stati.clear();
    for (const uno of Array.isArray(elenco) ? elenco : []) {
      if (!uno?.entity_id) continue;
      this.stati.set(uno.entity_id, this._stato(uno));
    }
    /* I programmi inseriti di ogni centrale, come sono adesso: un add-on
     * ripartito con l'antifurto inserito, al primo disinserimento, dice lo
     * stesso che cosa si e' tolto. */
    for (const [id, stato] of this.stati) {
      if (dominioDi(id) !== "alarm_control_panel") continue;
      const inseriti = stato.attributes?.programmi_inseriti;
      if (stato.state === "disarmed") this._programmiDetti.delete(id);
      else if (MODI_DELL_ANTIFURTO[stato.state] && Array.isArray(inseriti) && inseriti.length)
        this._programmiDetti.set(id, inseriti.slice(0, 12));
    }
    /* Dove sta ognuno adesso: e' il punto da cui si contano arrivi e uscite. */
    this._forma = null;
    this._dove = new Map(this.lePersone().map((v) => [v.persona, v]));
  }

  _stato(uno) {
    const dal = Date.parse(uno?.last_changed || "");
    return {
      state: String(uno?.state ?? ""),
      attributes: uno?.attributes && typeof uno.attributes === "object" ? uno.attributes : {},
      dal: Number.isFinite(dal) ? dal : this.adesso(),
    };
  }

  /* Un `state_changed`. */
  cambia(id, nuovo, vecchio = null) {
    if (typeof id !== "string" || !id.includes(".")) return;
    const prima = vecchio ? this._stato(vecchio) : (this.stati.get(id) ?? null);
    const vuotaPrima = this.casaVuota();
    if (nuovo) {
      const ora = this._stato(nuovo);
      /* Solo un attributo cambiato non e' un cambio di stato: il «da
       * quando» resta quello di prima. */
      if (prima && prima.state === ora.state) ora.dal = prima.dal;
      this.stati.set(id, ora);
    } else {
      this.stati.delete(id);
      return;
    }
    const dopo = this.stati.get(id);
    /* Un dispositivo che torna da solo dopo un bel po' di silenzio: dorme,
     * non e' rotto. Un riavvio di Home Assistant tiene `unavailable` per
     * pochi minuti, e non conta. */
    const suo = this.dispositivoDi?.[id];
    if (
      suo &&
      prima?.state === "unavailable" &&
      !["unavailable", "unknown"].includes(dopo.state) &&
      this.adesso() - prima.dal >= TORNATO_DOPO
    )
      this._tornatiDaSoli.set(suo, this.adesso());
    /* Una porta che si chiude dimentica il suo «va bene stanotte». */
    if (["off", "closed"].includes(dopo.state)) this.capire.chiusa(id);
    try {
      this._regoleDelMomento(id, dopo, prima, vuotaPrima);
      this._personalizzate();
    } catch (errore) {
      this.registro?.errore?.(`una regola delle notifiche: ${errore?.message || errore}`);
    }
  }

  /* Il giro lento: quello che scatta dopo che una cosa e' durata abbastanza.
   * `notifiche.js` lo chiama ogni mezzo minuto. */
  battito() {
    try {
      this._campiona();
      this._gliUpsAdesso();
    } catch (errore) {
      this.registro?.errore?.(`il taccuino dell'energia: ${errore?.message || errore}`);
    }
    try {
      this._inBilicoAdesso();
      this._durate();
      this._personalizzate();
      this._laPappa();
      this._lAssistente();
    } catch (errore) {
      this.registro?.errore?.(`una regola delle notifiche: ${errore?.message || errore}`);
    }
    /* Le abitudini su disco, e una volta al giorno via i giorni vecchi. */
    const oggi = new Date(this.adesso()).toDateString();
    if (this._potatoIl !== oggi) {
      this._potatoIl = oggi;
      this.capire.pota();
    }
    this.capire.scrivi();
  }

  /* ─── La pappa degli animali, a ogni battito ───────────────────────── */

  /* «Confermo che e' stato dato da mangiare e mi avvisa quando sara' da
   * rifare.» La pappa si segna dalla scheda dell'animale nella plancia, e sta
   * nella sua configurazione (`cd_animali`, vedi `core/animali-model.js`):
   * quando l'ora arriva lo si dice una volta per ogni pappa segnata. Segnata
   * la prossima, la chiave cambia, e alla sua ora si torna a dirlo. */
  _laPappa() {
    let grezzo = this._valori()?.cd_animali;
    try {
      if (typeof grezzo === "string") grezzo = JSON.parse(grezzo);
    } catch (_errore) {
      return;
    }
    if (!Array.isArray(grezzo) || !grezzo.length) return;
    const ora = this.adesso();
    for (const animale of normalizzaAnimali(grezzo)) {
      const pappa = laPappa(animale, ora);
      if (!pappa || pappa.ultimo === null || pappa.ogni === null) continue;
      if (!this._unaVolta(`pappa:${animale.id}:${pappa.ultimo}`, pappa.ora)) continue;
      this._dici({
        tipo: "animali",
        urgenza: "normale",
        chiave: `pappa:${animale.id}`,
        /* Di chi e' la pappa: a chi non ha la plancia di casa arriva solo se
         * la sua plancia ha questo animale (`sezioni-della-plancia.js`). */
        animale: animale.id,
        animaleNome: animale.nome,
        pausa: 30 * MINUTO,
        azioni: [
          { id: "pappa", parole: duePassi("Ha mangiato", "Fed"), pappa: animale.id },
          tastoGuarda(),
        ],
        parole: paroleDellaPappa({
          nome: animale.nome,
          specie: animale.specie,
          da: ora - pappa.ultimo,
        }),
      });
    }
  }

  /* ─── L'energia e gli UPS, a ogni battito ──────────────────────────── */

  /* Le prese degli elettrodomestici: le stesse che la sentinella segue per
   * dire «ha finito». L'elenco si rifa' ogni dieci minuti. */
  _prese() {
    const ora = this.adesso();
    if (!this._preseCache || ora - this._preseCache.il > 10 * MINUTO) {
      const ids = [];
      for (const [id, stato] of this.stati)
        if (
          dominioDi(id) === "sensor" &&
          NOME_ELETTRODOMESTICO.test(id) &&
          this._watt(stato) !== null
        )
          ids.push(id);
      this._preseCache = { il: ora, ids };
    }
    return this._preseCache.ids;
  }

  _campiona() {
    if (!this.taccuino) return;
    const valori = this._valori();
    const letture = letturaDellEnergia(this._risolutore(valori), (id) => this.stati.get(id));
    this._conSole = letture.sole !== null || letture.soleOggi !== null;
    this._ultimeLetture = letture;
    letture.apparecchi = {};
    for (const id of this._prese()) letture.apparecchi[id] = this._watt(this.stati.get(id));
    /* Per «chi ha consumato di piu'»: i carichi della plancia e gli
     * elettrodomestici trovati dal nome, ognuno una volta. */
    letture.carichi = { ...letture.apparecchi };
    for (const { id } of carichiDellaPlancia(valori))
      if (!(id in letture.carichi)) letture.carichi[id] = this._watt(this.stati.get(id));
    this.taccuino.campiona(letture, (istante) => this.prezzo(istante, valori));
  }

  /* La corrente che va via e torna, dagli UPS. Solo i cambi veri: un ponte
   * che si accende nel mezzo di un blackout non sa quando e' cominciato, e
   * non lo dice. */
  _gliUpsAdesso() {
    const valori = this._valori();
    const elenco = gliUps(this.stati, valori, this._risolutore(valori));
    const ora = this.adesso();
    const molti = elenco.length > 1;
    for (const ups of elenco) {
      const prima = this._ups.get(ups.chiave);
      const memoria = prima ?? { rete: ups.rete, dal: ora, bassa: false, detto: false };
      const dati = (fase, extra = {}) => ({
        nome: ups.name,
        molti,
        carica: ups.batteria,
        minuti: ups.autonomia,
        watt: ups.potenza,
        dalle: oraMinuti(memoria.dal),
        fase,
        ...extra,
      });
      const chiave = ups.chiave;
      if (prima && prima.rete === true && ups.rete === false) {
        memoria.dal = ora;
        memoria.bassa = false;
        memoria.detto = true;
        const d = dati("via");
        this._dici({
          tipo: "blackout",
          urgenza: "urgente",
          chiave: `blackout:${chiave}`,
          pausa: 10 * MINUTO,
          entita: ups.entita,
          misura: { fase: "via", dal: ora },
          ancora: () => this._ups.get(chiave)?.rete === false,
          componi: { tipo: "blackout", dati: d },
          parole: inDueLingue(paroleDelBlackout, d),
        });
      } else if (
        prima?.rete === false &&
        ups.rete === false &&
        memoria.detto &&
        !memoria.bassa &&
        ups.batteria !== null &&
        ups.batteria <= 30
      ) {
        memoria.bassa = true;
        const d = dati("bassa");
        this._dici({
          tipo: "blackout",
          urgenza: "urgente",
          chiave: `blackout-bassa:${chiave}`,
          pausa: 30 * MINUTO,
          entita: ups.entita,
          misura: { fase: "bassa", dal: memoria.dal },
          ancora: () => this._ups.get(chiave)?.rete === false,
          componi: { tipo: "blackout", dati: d },
          parole: inDueLingue(paroleDelBlackout, d),
        });
      } else if (prima?.rete === false && ups.rete === true && memoria.detto) {
        const minuti = Math.max(1, Math.round((ora - memoria.dal) / MINUTO));
        memoria.detto = false;
        const d = dati("torna", { durata: minuti });
        this._dici({
          tipo: "blackout",
          urgenza: "normale",
          chiave: `blackout-torna:${chiave}`,
          pausa: 0,
          entita: ups.entita,
          misura: { fase: "torna", durata: minuti },
          componi: { tipo: "blackout", dati: d },
          parole: inDueLingue(paroleDelBlackout, d),
        });
      }
      if (ups.rete !== null) memoria.rete = ups.rete;
      this._ups.set(chiave, memoria);
    }
  }

  _dici(evento) {
    try {
      this.quando({ quando: this.adesso(), azioni: [], ...evento });
    } catch (errore) {
      this.registro?.errore?.(`una notifica non e' partita: ${errore?.message || errore}`);
    }
  }

  /* ─── Chi c'e' in casa ─────────────────────────────────────────────── */

  /* Le `person.*` di Home Assistant, coi loro stati: per i nomi da non
   * scrivere nelle notifiche. Chi e' in casa lo dice `lePersone`. */
  persone() {
    return [...this.stati].filter(([id]) => dominioDi(id) === "person");
  }

  /* Chi abita la casa, come lo disegna la plancia: le persone della
   * configurazione (`cd_people`, non nascoste), ognuna con l'entita' scelta
   * li' — `person.*` o il `device_tracker.*` del telefono — e il suo Wi‑Fi.
   * Dal campo: «mi da' casa vuota anche quando mia moglie e' a casa […] il
   * suo segnalino, sia da browser che da app, e' corretto». La plancia
   * guardava il telefono di lei, il ponte la sua `person.*`, che diceva un
   * altra cosa. Una persona della plancia che segue un telefono si lega alla
   * sua `person.*` (che ha quel telefono fra i suoi, o lo stesso nome): e'
   * quella che i telefoni scelgono per gli arrivi. Le `person.*` che la
   * plancia non nomina contano lo stesso, quando si sa dove sono.
   *
   * La forma (chi, con quale entita') si rifa' ogni minuto o quando cambia
   * la plancia; dove sta ognuno si guarda ogni volta. */
  _formaDellePersone() {
    const ora = this.adesso();
    const scritte = this._valori().cd_people;
    const firma = typeof scritte === "string" ? scritte : JSON.stringify(scritte ?? null);
    const prima = this._forma;
    if (
      prima &&
      prima.firma === firma &&
      prima.quante === this.stati.size &&
      ora - prima.il < MINUTO
    )
      return prima.voci;
    let dichiarate = [];
    try {
      dichiarate = normalizePeople(typeof scritte === "string" ? JSON.parse(scritte) : scritte);
    } catch (_errore) {
      dichiarate = [];
    }
    const nascoste = new Set(dichiarate.filter((p) => p.nascosta).map((p) => p.entity));
    const diHomeAssistant = this.persone();
    const stessoNome = (a, b) =>
      Boolean(a) &&
      String(a).trim().toLowerCase() ===
        String(b || "")
          .trim()
          .toLowerCase();
    const prese = new Set();
    const voci = [];
    for (const p of dichiarate) {
      if (p.nascosta || !isPersonEntity(p.entity)) continue;
      let persona = dominioDi(p.entity) === "person" ? p.entity : "";
      if (!persona) {
        const sua =
          diHomeAssistant.find(([, st]) =>
            [].concat(st.attributes?.device_trackers || []).includes(p.entity),
          ) || diHomeAssistant.find(([, st]) => stessoNome(p.name, st.attributes?.friendly_name));
        persona = sua?.[0] || "";
      }
      if (persona) prese.add(persona);
      voci.push({ persona: persona || p.entity, entita: p.entity, dichiarata: true, scheda: p });
    }
    for (const [id] of diHomeAssistant) {
      if (prese.has(id) || nascoste.has(id)) continue;
      voci.push({
        persona: id,
        entita: id,
        dichiarata: false,
        scheda: normalizePeople([{ entity: id }])[0],
      });
    }
    this._forma = { firma, quante: this.stati.size, il: ora, voci };
    return voci;
  }

  /**
   * Le persone, e dove sono: `casa`, `fuori`, o `incerta` quando non si sa.
   * La regola e' quella della plancia (`chiEInCasa`): a casa, in una zona
   * che si chiama casa («Casa», «Home»), o sullo stesso Wi‑Fi di chi e' a
   * casa. `{persona, entita, nome, dove, dichiarata}`.
   */
  lePersone() {
    const stati = this.statiComeOggetto();
    const ora = this.adesso();
    const viste = this._formaDellePersone().map((voce) => ({
      ...voce,
      vista: personViewModel(voce.scheda, stati, ora),
    }));
    const aCasa = (v) => chiEInCasa([v.vista]).inCasa === 1;
    const reti = new Set(
      viste
        .filter(aCasa)
        .map((v) => v.vista.wifi)
        .filter(Boolean),
    );
    return viste.map((v) => ({
      persona: v.persona,
      entita: v.entita,
      wifi: v.scheda.wifi || "",
      nome: v.vista.name || nomeDi(this.stati.get(v.entita), v.entita),
      dichiarata: v.dichiarata,
      dove:
        aCasa(v) || (v.vista.wifi && reti.has(v.vista.wifi))
          ? "casa"
          : v.vista.known
            ? "fuori"
            : "incerta",
    }));
  }

  /* Quelle che contano per dire se la casa e' vuota: tutte quelle della
   * plancia (chi non si sa dove sia e' «incerto», come li'), e le altre solo
   * quando si sa dove sono — una `person.*` senza telefono resta `unknown`
   * per sempre, e non deve tenere la casa piena. */
  _personeCheContano() {
    return this.lePersone().filter((v) => v.dichiarata || v.dove !== "incerta");
  }

  /* Vuota, piena, o non si sa (`null`): senza persone non c'e' modo di
   * dirlo, e non lo si indovina; e nemmeno se qualcuno della plancia non si
   * sa dove sia (un riavvio, un telefono spento). */
  casaVuota() {
    const persone = this._personeCheContano();
    if (!persone.length) return null;
    if (persone.some((v) => v.dove === "casa")) return false;
    if (persone.some((v) => v.dove === "incerta")) return null;
    return true;
  }

  /* L'entita' `person.*` di un utente di Home Assistant. */
  personaDi(utente) {
    return this._laVoceDi(utente)?.persona ?? null;
  }

  _laVoceDi(utente) {
    if (!utente) return null;
    return (
      this.lePersone().find((v) => this.stati.get(v.persona)?.attributes?.user_id === utente) ??
      null
    );
  }

  aCasa(utente) {
    const voce = this._laVoceDi(utente);
    if (!voce || voce.dove === "incerta") return null;
    return voce.dove === "casa";
  }

  /**
   * La persona di adesso per una scelta salvata su un telefono («dimmi
   * quando arriva»): la stessa, o quella che Home Assistant ha rinominato
   * (`person.giulia` → `person.giulia_2`), o quella della plancia che si
   * chiama cosi'. `null` se non c'e' piu', o se le candidate sono due.
   */
  laPersonaPer(salvata) {
    const voci = this.lePersone();
    const id = String(salvata || "");
    const uguale = voci.find((v) => v.persona === id || v.entita === id);
    if (uguale) return uguale.persona;
    const base = (entita) =>
      String(entita || "")
        .split(".")[1]
        ?.replace(/_\d+$/, "") || "";
    const slug = (testo) =>
      String(testo || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
    const cercata = base(id);
    if (!cercata) return null;
    const candidate = [
      ...new Set(
        voci
          .filter(
            (v) =>
              base(v.persona) === cercata || base(v.entita) === cercata || slug(v.nome) === cercata,
          )
          .map((v) => v.persona),
      ),
    ];
    return candidate.length === 1 ? candidate[0] : null;
  }

  /* Chi arriva e chi esce: dove stava ognuno al giro prima, e dove sta
   * adesso. Un cambio fra casa e fuori e' un arrivo o un'uscita; chi passa
   * da o per «non si sa» (un riavvio, un telefono che si spegne) no. */
  _chiSiSposta() {
    const prima = this._dove;
    const adesso = new Map(this.lePersone().map((v) => [v.persona, v]));
    this._dove = adesso;
    if (!prima) return [];
    const mossi = [];
    for (const [persona, v] of adesso) {
      const era = prima.get(persona)?.dove;
      if (!era || era === v.dove || era === "incerta" || v.dove === "incerta") continue;
      mossi.push({ ...v, arriva: v.dove === "casa" });
    }
    return mossi;
  }

  /* ─── Le telecamere e i cancelli vicini ────────────────────────────── */

  /* La telecamera che fa vedere quello che e' successo: prima quella dello
   * stesso dispositivo, poi quella che ha una parola del nome in comune, poi
   * l'unica che c'e'. Altrimenti nessuna. */
  telecameraPer(id, { soloVicina = false } = {}) {
    const telecamere = [...this.stati.keys()].filter((uno) => dominioDi(uno) === "camera");
    if (!telecamere.length) return null;
    const suo = this.dispositivoDi?.[id];
    if (suo) {
      const stessa = telecamere.find((una) => this.dispositivoDi?.[una] === suo);
      if (stessa) return stessa;
    }
    /* Le parole in comune, nell'identificativo e nel nome: vince la
     * telecamera che ne ha di piu' (e di piu' lunghe). Prima vinceva la prima
     * che ne aveva una qualunque, e con due telecamere dello stesso modello —
     * `camera.ds_2cd…_<seriale>_101` — il modello bastava: il movimento del
     * balcone arrivava con la telecamera dell'ingresso. A pari merito non se
     * ne sceglie nessuna: meglio niente foto che quella sbagliata. */
    const sue = paroleDelNome(id, nomeDi(this.stati.get(id), ""));
    let migliore = null;
    let punti = 0;
    let pari = false;
    for (const una of telecamere) {
      const sueDellaTelecamera = paroleDelNome(una, nomeDi(this.stati.get(una), ""));
      let quanti = 0;
      for (const parola of sue)
        if (sueDellaTelecamera.has(parola) || una.includes(parola)) quanti += parola.length;
      if (quanti > punti) {
        migliore = una;
        punti = quanti;
        pari = false;
      } else if (quanti && quanti === punti) pari = true;
    }
    if (migliore && !pari) return migliore;
    /* L'unica telecamera di casa va bene per l'antifurto — fa vedere la casa —
     * ma non per il movimento della camera da letto: la foto sarebbe del
     * cancello. */
    if (soloVicina) return null;
    return telecamere.length === 1 ? telecamere[0] : null;
  }

  /* Le telecamere che una notifica del movimento puo' mostrare: quella
   * vicina a ogni sensore di movimento (la stessa di `telecameraPer`, come
   * quando il movimento si dice). Il mini video si fa solo di queste: una
   * telecamera senza un sensore vicino non ne avra' mai uno, e tenerla in
   * memoria tutta la notte era CPU buttata. Ricontate ogni cinque minuti. */
  telecamereDelMovimento() {
    const ora = this.adesso();
    const prima = this._telecamereDelMovimento;
    if (prima && ora - prima.il < 5 * MINUTO && ora >= prima.il) return prima.quali;
    const quali = new Set();
    for (const [id, stato] of this.stati) {
      if (dominioDi(id) !== "binary_sensor" || !MOVIMENTO.has(stato?.attributes?.device_class))
        continue;
      const camera = this.telecameraPer(id, { soloVicina: true });
      if (camera) quali.add(camera);
    }
    this._telecamereDelMovimento = { il: ora, quali };
    return quali;
  }

  /* I campanelli scelti nel Citofono della plancia (`cd_citofono`), per
   * entita': il nome, la telecamera e cosa apre. Riletti al piu' ogni mezzo
   * minuto: `cambia` arriva molte volte al secondo. */
  _campanelliDellaPlancia() {
    const ora = this.adesso();
    if (this._citofoni && ora - this._citofoniLetti < 30 * 1000) return this._citofoni;
    const trovati = new Map();
    try {
      let grezzo = this._valori()?.[CHIAVE_CITOFONO];
      if (typeof grezzo === "string") grezzo = JSON.parse(grezzo);
      for (const voce of normalizzaIngresso(grezzo || {}).citofoni)
        if (voce.campanello) trovati.set(voce.campanello, voce);
    } catch (_errore) {
      /* Una configurazione guasta: si va coi nomi, come prima. */
    }
    this._citofoni = trovati;
    this._citofoniLetti = ora;
    return trovati;
  }

  /* La chiave di uno squillo: il dispositivo, quando i registri lo dicono, e
   * se no l'entita'. Lo stesso campanello che suona da due entita' — il Ring
   * di prima aveva il sensore `…_ding` accanto all'evento, e il Citofono puo'
   * averne scelta una mentre l'altra suona coi nomi — e' uno squillo solo:
   * la pausa di mezzo minuto di `notifiche.js` tiene la seconda. */
  _chiaveDelCampanello(id) {
    const dispositivo = this.dispositivoDi?.[id];
    return `campanello:${dispositivo ? `dispositivo:${dispositivo}` : id}`;
  }

  /* Il cancello da aprire dal campanello: una serratura, una copertura o un
   * tasto che si chiama cancello. */
  cancello() {
    for (const [id] of this.stati) {
      const dominio = dominioDi(id);
      if (!NOME_DEL_CANCELLO.test(id)) continue;
      if (dominio === "lock") return { dominio: "lock", servizio: "unlock", entita: [id] };
      if (dominio === "cover") return { dominio: "cover", servizio: "open_cover", entita: [id] };
      if (dominio === "button") return { dominio: "button", servizio: "press", entita: [id] };
    }
    return null;
  }

  /* ─── L'antifurto ──────────────────────────────────────────────────── */

  /* L'antifurto su misura, riletto al piu' ogni mezzo minuto: `cambia` arriva
   * molte volte al secondo, e la configurazione cambia una volta al mese. */
  _suMisuraAdesso() {
    const ora = this.adesso();
    if (!this._suMisuraCache || ora - this._suMisuraCache.il > 30 * 1000)
      this._suMisuraCache = { il: ora, ...this._suMisura() };
    return this._suMisuraCache;
  }

  _ricorda(id, nome, colore) {
    const ora = this.adesso();
    this._recenti.push({ id, nome: nomePulito(nome), colore, quando: ora });
    this._recenti = this._recenti.filter((r) => ora - r.quando <= 15 * MINUTO).slice(-10);
  }

  /* ─── Il movimento con la casa vuota ───────────────────────────────── */

  /* La memoria del movimento in questa assenza, nuova se non c'e'. */
  _ilMovimento() {
    this._movimento ??= {
      sensori: new Map(),
      detto: null,
      ultimo: null,
      movimenti: [],
      qualcuno: null,
    };
    return this._movimento;
  }

  /* Un sensore di movimento che cambia con la casa vuota: si segna. Quelli
   * fuori casa — la telecamera del giardino, il gatto, il vento — non dicono
   * che in casa c'e' qualcuno. */
  _movimentoInCasaVuota(id, stato) {
    if (stato.state !== "on" && stato.state !== "off") return;
    const valori = this._valori();
    const fuori = eAllAperto({
      id,
      stato,
      area: String(this.aree?.get?.(id) || ""),
      fuori: entitaAllAperto(valori, this._risolutore(valori)),
    });
    if (fuori) return;
    const ora = this.adesso();
    const m = this._ilMovimento();
    if (stato.state === "on") m.acceso = ora;
    /* Una casa ferma da quattro ore: chi c'era se n'e' andato, o dorme. */
    if (
      m.qualcuno === "dedotto" &&
      m.ultimo !== null &&
      ora - m.ultimo >= QUALCUNO_DIMENTICATO_DOPO
    )
      m.qualcuno = null;
    m.ultimo = ora;
    if (stato.state !== "on") return;
    m.movimenti = m.movimenti.filter((una) => ora - una < QUALCUNO_C_E_IN);
    m.movimenti.push(ora);
    if (m.movimenti.length >= QUALCUNO_C_E_DOPO && !m.qualcuno) m.qualcuno = "dedotto";
  }

  /* Se questo movimento, con la casa vuota, e' da dire: non se qualcuno in
   * casa c'e' (dedotto, o detto dal tasto), non nella mezz'ora dopo un altro,
   * non due volte per lo stesso sensore finche' non e' stato fermo due ore,
   * e non prima che l'uscita sia finita (`_uscitaFinita`): `accesoPrima` e'
   * l'ultimo movimento visto prima di questo. */
  _movimentoDaDire(id, ora, accesoPrima) {
    const m = this._ilMovimento();
    const prima = m.sensori.get(id);
    const sensore =
      prima && ora - prima.ultimo < MOVIMENTO_TORNA_NOTIZIA_DOPO ? prima : { detto: false };
    sensore.ultimo = ora;
    m.sensori.set(id, sensore);
    if (this._qualcunoCe(ora)) return false;
    if (!this._uscitaFinita(ora, { tranne: id, acceso: accesoPrima })) return false;
    if (sensore.detto) return false;
    if (m.detto !== null && ora - m.detto < MOVIMENTO_IN_CASA_VUOTA_OGNI) return false;
    sensore.detto = true;
    m.detto = ora;
    return true;
  }

  /* Se, con la casa vuota per Home Assistant, in casa qualcuno c'e': l'ha
   * detto il tasto «C'è qualcuno», o si muove (`_movimentoInCasaVuota`). */
  _qualcunoCe(ora = this.adesso()) {
    const m = this._movimento;
    if (!m?.qualcuno) return false;
    if (m.qualcuno === "detto") return true;
    return m.ultimo !== null && ora - m.ultimo < QUALCUNO_DIMENTICATO_DOPO;
  }

  /* Se l'uscita e' finita: la casa e' ferma da `USCITA` dopo l'ultima persona
   * uscita e dopo l'ultimo movimento visto (`acceso`), e nessun sensore di
   * casa dice che qualcuno c'e' adesso (`tranne` quello che sta cambiando).
   * Se non si sa quando e' uscita l'ultima persona, come prima: finita. */
  _uscitaFinita(ora = this.adesso(), { tranne = null, acceso = this._movimento?.acceso } = {}) {
    const vuotaDa = this._vuotaDa(this.casaVuota());
    if (!Number.isFinite(vuotaDa)) return true;
    const mosso = Number.isFinite(acceso) ? Math.max(vuotaDa, acceso) : vuotaDa;
    if (ora - mosso < USCITA) return false;
    let fuori = null;
    for (const [id, stato] of this.stati) {
      if (id === tranne || dominioDi(id) !== "binary_sensor" || stato.state !== "on") continue;
      const classe = stato.attributes?.device_class;
      if (!MOVIMENTO.has(classe)) continue;
      const alPiu = classe === "motion" ? PASSAGGIO_ACCESO_AL_PIU : PRESENZA_ACCESA_AL_PIU;
      if (!(ora - stato.dal < alPiu)) continue;
      if (fuori === null) {
        const valori = this._valori();
        fuori = entitaAllAperto(valori, this._risolutore(valori));
      }
      const area = String(this.aree?.get?.(id) || "");
      if (eAllAperto({ id, stato, area, fuori })) continue;
      return false;
    }
    return true;
  }

  /** Il tasto «C'è qualcuno»: fino a quando non torna qualcuno di Home
   * Assistant, il movimento con la casa vuota non si dice piu'. */
  qualcunoInCasa() {
    if (this.casaVuota() !== true) return false;
    this._ilMovimento().qualcuno = "detto";
    return true;
  }

  /* Se la casa dormiva fino al giro prima. */
  _dormivaPrima(ora) {
    if (!this._memoria.has("svegliaFinoA")) return false;
    return ora - this._memoria.get("svegliaFinoA") >= CASA_CHE_DORME_DA;
  }

  /* Se la casa dorme, o dormira' entro `anticipo`: per il mini video, che il
   * suo «prima» lo deve avere gia' quando il movimento che sveglia la casa
   * arriva. Senza un giro fatto non si sa, e il movimento di notte non si
   * dice (`_dormivaPrima`). */
  staPerDormire(ora = this.adesso(), anticipo = 0) {
    if (!this._memoria.has("svegliaFinoA")) return false;
    return ora - this._memoria.get("svegliaFinoA") >= CASA_CHE_DORME_DA - anticipo;
  }

  /* «Inserisci» sotto una notifica: solo se l'antifurto adesso e' spento. Una
   * centrale vera senza codice si inserisce dal tasto; un modo su misura col
   * codice apre l'app, dove il tastierino c'e'. */
  _tastoInserisci() {
    for (const [id, stato] of this.stati) {
      if (dominioDi(id) !== "alarm_control_panel" || stato.state !== "disarmed") continue;
      if (stato.attributes?.code_arm_required)
        return [{ id: "inserisci", parole: duePassi("Inserisci", "Arm"), apre: true }];
      return [
        {
          id: "inserisci",
          parole: duePassi("Inserisci", "Arm"),
          servizio: { dominio: "alarm_control_panel", servizio: "alarm_arm_away", entita: [id] },
        },
      ];
    }
    const { modi } = this._suMisuraAdesso();
    if (!modi.length) return [];
    const acceso = modoSuMisuraAcceso(modi, this.statiComeOggetto());
    const disinserito = modoCheDisinserisce(modi);
    if (acceso && acceso !== disinserito?.id) return [];
    const modo = modoPerInserire(modi);
    if (!modo) return [];
    const parole = duePassi(
      `Inserisci · ${modo.nome || modo.id}`.slice(0, 30),
      `Arm · ${modo.nome || modo.id}`.slice(0, 30),
    );
    if (ilModoChiedeIlCodice(modo)) return [{ id: "inserisci", parole, apre: true }];
    const servizio = servizioDelModo(modo);
    return servizio ? [{ id: "inserisci", parole, servizio }] : [];
  }

  /* L'antifurto scattato, dalla centrale vera o dall'interruttore su misura:
   * zona, ora, sirena, cosa e' successo prima, e i tasti per spegnere. */
  _antifurtoScattato({ id, nome, centrale = null, scattato = null, modi = [] }) {
    const ora = this.adesso();
    const recenti = this._recenti.filter((r) => ora - r.quando <= 10 * MINUTO);
    const ultimo = recenti.at(-1) || null;
    let zona = "";
    let zonaId = ultimo?.id || null;
    if (scattato?.zona) {
      const st = this.stati.get(scattato.zona);
      const valore = String(st?.state || "");
      if (dominioDi(scattato.zona) === "binary_sensor") {
        if (valore === "on") {
          zona = nomePulito(nomeDi(st, scattato.zona));
          zonaId = scattato.zona;
        }
      } else if (
        valore &&
        !["unknown", "unavailable", "none", "on", "off"].includes(valore.toLowerCase())
      )
        zona = valore.slice(0, 40);
    }
    if (!zona && ultimo) zona = ultimo.nome;
    const camera = this.telecameraPer(zonaId || id);
    const sirena = scattato?.sirena
      ? this.stati.get(scattato.sirena)?.state === "on"
      : Boolean(centrale);
    let modo = "";
    let dalle = "";
    if (modi.length) {
      const acceso = modoSuMisuraAcceso(modi, this.statiComeOggetto());
      const suo = modi.find((m) => m.id === acceso);
      if (suo) {
        modo = suo.nome || suo.id;
        const st = this.stati.get(suo.stato);
        if (st?.dal) dalle = oraMinuti(st.dal);
      }
    }
    const ev = recenti
      .slice(-3)
      .reverse()
      .map((r) => [
        oraMinuti(r.quando),
        r.colore === "a" ? `Movimento · ${r.nome}`.slice(0, 40) : `${r.nome} · aperta`.slice(0, 40),
        r.colore,
      ]);
    const dati = { nome: nomePulito(nome), zona, ora: oraMinuti(ora), modo, dalle, sirena, ev };
    const azioni = [];
    if (scattato?.sirena) {
      const dominio = dominioDi(scattato.sirena);
      azioni.push({
        id: "spegni-sirena",
        parole: duePassi("Spegni sirena", "Siren off"),
        servizio: { dominio, servizio: SPEGNI_LA_SIRENA[dominio], entita: [scattato.sirena] },
      });
    }
    if (centrale) {
      if (centrale.attributes?.code_format)
        azioni.push({ id: "disinserisci", parole: duePassi("Disinserisci", "Disarm"), apre: true });
      else
        azioni.push({
          id: "disinserisci",
          parole: duePassi("Disinserisci", "Disarm"),
          servizio: { dominio: "alarm_control_panel", servizio: "alarm_disarm", entita: [id] },
        });
    } else {
      const spegni = modoCheDisinserisce(modi);
      if (spegni) {
        if (ilModoChiedeIlCodice(spegni))
          azioni.push({
            id: "disinserisci",
            parole: duePassi("Disinserisci", "Disarm"),
            apre: true,
          });
        else {
          const servizio = servizioDelModo(spegni);
          if (servizio)
            azioni.push({
              id: "disinserisci",
              parole: duePassi("Disinserisci", "Disarm"),
              servizio,
            });
        }
      }
    }
    azioni.push(tastoGuarda());
    const parole = inDueLingue(paroleDellAntifurto, dati);
    if (centrale?.attributes?.changed_by && !zona)
      parole.it.testo = `Da ${String(centrale.attributes.changed_by).slice(0, 40)}`;
    this._dici({
      tipo: "antifurto",
      urgenza: "urgente",
      chiave: `antifurto:${id}`,
      pausa: 5 * MINUTO,
      entita: id,
      camera,
      conFoto: Boolean(camera),
      componi: { tipo: "antifurto", dati },
      parole,
      azioni: azioni.slice(0, 3),
    });
  }

  /* «Stai entrando»: il tasto per disinserire, che il telefono fa premere
   * solo dopo il volto o l'impronta (`guardia`). Con la centrale che chiede
   * il codice il tasto apre l'app, dove il codice si scrive. */
  _stiEntrando({ id, nome, centrale }) {
    const secondi = secondiDellIngresso(centrale);
    const disinserisci = centrale.attributes?.code_format
      ? { id: "disinserisci", parole: duePassi("Disinserisci", "Disarm"), apre: true }
      : {
          id: "disinserisci",
          parole: duePassi("Disinserisci", "Disarm"),
          guardia: true,
          servizio: { dominio: "alarm_control_panel", servizio: "alarm_disarm", entita: [id] },
        };
    this._dici({
      tipo: "ingresso",
      urgenza: "urgente",
      chiave: `ingresso:${id}`,
      pausa: MINUTO,
      entita: id,
      /* La notifica vale quanto il tempo d'ingresso: dopo, o e' disinserito
       * o e' scattato, e quella giusta e' un'altra. */
      vale: (secondi ?? INGRESSO_SENZA_TEMPO) * 1000,
      conta: secondi !== null,
      parole: paroleDellIngresso(nomePulito(nome), secondi),
      azioni: [disinserisci, tastoGuarda()],
    });
  }

  /* Un programma della centrale Tecnoalarm, che ha anche il pannello di tutta
   * la centrale. «E' partita l'automazione ma perche' dice totale e poi
   * notte»: inserendo «Notte» cambiano due entita', la centrale (Inserito
   * notte) e il suo programma (che, da solo, e' inserito e basta: per Home
   * Assistant «totale»). Due notifiche per un inserimento, e la prima
   * sbagliata. Il programma si riconosce dai suoi attributi (`programma`,
   * `stato_centrale`), la centrale dall'elenco dei programmi inseriti: se la
   * centrale c'e', l'inserimento e l'ingresso li dice lei sola. Lo scattato
   * no: un antifurto che suona si dice anche due volte, mai zero. */
  _programmaDiUnaCentrale(id, stato) {
    const attributi = stato?.attributes || {};
    if (!Number.isFinite(Number(attributi.programma)) || !("stato_centrale" in attributi))
      return false;
    for (const [altro, voce] of this.stati) {
      if (altro === id || dominioDi(altro) !== "alarm_control_panel") continue;
      if (voce?.state === "unavailable" || voce?.state === "unknown") continue;
      if (Array.isArray(voce?.attributes?.programmi_inseriti)) return true;
    }
    return false;
  }

  /* «Continuano ad arrivare doppie notifiche di antifurto.» Una centrale
   * Tecnoalarm inserisce e disinserisce i programmi uno alla volta: fra il
   * primo e l'ultimo, per qualche secondo, ne ha inseriti solo alcuni, e per
   * Home Assistant e' «personalizzato». Inserendo «Notte» arrivavano
   * «Inserito personalizzato» e poi «Inserito notte»; disinserendo,
   * «personalizzato» e poi «Disinserito». Il personalizzato di una centrale
   * coi suoi modi (`programmi_inseriti`) si dice solo se resta, al battito
   * dopo `IN_BILICO_PER`; e uno stato uguale all'ultimo detto non si ridice
   * (disinserito, un attimo personalizzato, di nuovo disinserito: una). */
  _inserimento(id, dopo, era) {
    if (
      dopo.state === "armed_custom_bypass" &&
      Array.isArray(dopo.attributes?.programmi_inseriti)
    ) {
      if (!this._inserimentoDetto.has(id)) this._inserimentoDetto.set(id, era);
      this._inBilico.set(id, this.adesso());
      return;
    }
    this._inBilico.delete(id);
    this._diciLInserimento(id, dopo, era);
  }

  /* «Continua la doppia notifica»: due notifiche alla stessa ora, una da
   * «Casa d'Prova» e una da «Casa dprova» — la stessa centrale in due
   * entita' (due integrazioni, o la stessa aggiunta due volte). Un cambio
   * gia' detto da una centrale con lo stesso nome, nello stesso stato, da
   * meno di `GEMELLE_ENTRO`, non si ridice. Due centrali con nomi diversi
   * (la casa e il garage) restano due notifiche. */
  _diciLInserimento(id, dopo, era) {
    const detto = this._inserimentoDetto.has(id) ? this._inserimentoDetto.get(id) : era;
    if (detto === dopo.state) return;
    this._inserimentoDetto.set(id, dopo.state);
    const prima = { stato: detto, programmi: this._programmiDetti.get(id) || [] };
    const inseriti = dopo.attributes?.programmi_inseriti;
    if (dopo.state === "disarmed") this._programmiDetti.delete(id);
    else if (Array.isArray(inseriti)) this._programmiDetti.set(id, inseriti.slice(0, 12));
    else this._programmiDetti.delete(id);
    const gemella = nomeDaGemella(nomeDi(dopo, id));
    const nome = this._nomeFraLeGemelle(id, dopo, gemella);
    const ora = this.adesso();
    if (gemella) {
      const ultima = this._gemelle.get(gemella);
      if (
        ultima &&
        ultima.id !== id &&
        ultima.stato === dopo.state &&
        ora - ultima.il >= 0 &&
        ora - ultima.il < GEMELLE_ENTRO
      )
        return;
      this._gemelle.set(gemella, { id, stato: dopo.state, il: ora });
    }
    const chi = dopo.attributes?.changed_by ? String(dopo.attributes.changed_by).slice(0, 40) : "";
    this._dici({
      tipo: "inserimenti",
      urgenza: "normale",
      chiave: `inserimenti:${id}`,
      pausa: 0,
      entita: id,
      parole: paroleDellInserimento(dopo.state, nome, chi, prima),
      azioni: [tastoGuarda()],
    });
  }

  /* Il nome da scrivere per una centrale che ha una gemella: quello scritto
   * per intero. «È arrivata una notifica sola, ma col nome sbagliato, senza
   * apostrofo»: parlava la prima delle due a cambiare, e a volte era quella
   * col nome scritto alla buona («Casa dprova» invece di «Casa d'Prova»). Fra
   * le gemelle vince il nome piu' lungo — apostrofi, spazi e accenti sono
   * caratteri in piu' — e a parita' quello della centrale che ha cambiato. */
  _nomeFraLeGemelle(id, dopo, gemella) {
    let nome = nomeDi(dopo, id);
    if (!gemella) return nome;
    for (const [altra, st] of this.stati) {
      if (altra === id || dominioDi(altra) !== "alarm_control_panel") continue;
      const suo = nomeDi(st, altra);
      if (suo.length > nome.length && nomeDaGemella(suo) === gemella) nome = suo;
    }
    return nome;
  }

  /* A ogni battito: il personalizzato rimasto tale da abbastanza si dice. */
  _inBilicoAdesso() {
    const ora = this.adesso();
    for (const [id, dal] of this._inBilico) {
      const adesso = this.stati.get(id);
      if (adesso?.state !== "armed_custom_bypass") {
        this._inBilico.delete(id);
        continue;
      }
      if (ora - dal < IN_BILICO_PER) continue;
      this._inBilico.delete(id);
      this._diciLInserimento(id, adesso, null);
    }
  }

  /* ─── Le regole che scattano subito ────────────────────────────────── */

  _regoleDelMomento(id, dopo, prima, vuotaPrima) {
    const dominio = dominioDi(id);
    const classe = dopo.attributes?.device_class;
    const era = prima?.state;
    const nome = nomeDi(dopo, id);

    /* Le porte, le finestre e i movimenti che si accendono: si ricordano per
     * dieci minuti, per dire «che cosa e' successo prima» se l'antifurto
     * scatta. */
    if (
      dominio === "binary_sensor" &&
      dopo.state === "on" &&
      era !== "on" &&
      (APERTURE.has(classe) || classe === "window" || MOVIMENTO.has(classe))
    )
      this._ricorda(id, nome, MOVIMENTO.has(classe) ? "a" : "r");

    /* L'antifurto scattato: la centrale vera. */
    if (dominio === "alarm_control_panel" && dopo.state === "triggered" && era !== "triggered") {
      /* Dopo lo scattato il disinserito si dice sempre. */
      this._inserimentoDetto.set(id, "triggered");
      this._antifurtoScattato({ id, nome, centrale: dopo });
      return;
    }

    /* «Stai entrando»: la centrale ha cominciato a contare il tempo
     * d'ingresso. Solo un cambio vero, da inserita: non tornando da «non
     * disponibile», non dopo lo scattato. */
    if (
      dominio === "alarm_control_panel" &&
      dopo.state === "pending" &&
      prima &&
      era !== "pending" &&
      MODI_DELL_ANTIFURTO[era] &&
      era !== "disarmed"
    ) {
      if (this._programmaDiUnaCentrale(id, dopo)) return;
      this._stiEntrando({ id, nome, centrale: dopo });
      return;
    }

    /* L'antifurto su misura: l'interruttore che dice «scattato». */
    const suMisura = this._suMisuraAdesso();
    if (
      suMisura.scattato &&
      id === suMisura.scattato.entita &&
      prima &&
      valeScattato(suMisura.scattato, dopo.state) &&
      !valeScattato(suMisura.scattato, era)
    ) {
      this._antifurtoScattato({ id, nome, scattato: suMisura.scattato, modi: suMisura.modi });
      return;
    }

    /* L'antifurto inserito, in uno dei suoi modi, o disinserito. Solo un
     * cambio vero: non al primo stato che si legge, non tornando da
     * «non disponibile», non fra due letture uguali. */
    const modo = MODI_DELL_ANTIFURTO[dopo.state];
    if (
      dominio === "alarm_control_panel" &&
      modo &&
      prima &&
      era !== dopo.state &&
      era !== "unavailable" &&
      era !== "unknown"
    ) {
      if (this._programmaDiUnaCentrale(id, dopo)) return;
      this._inserimento(id, dopo, era);
      return;
    }

    /* Allagamento, fumo, gas: dal primo sensore che se ne accorge. */
    if (dominio === "binary_sensor" && ALLARMI[classe] && dopo.state === "on" && era !== "on") {
      if (classe === "moisture" && NOME_DELLA_PIOGGIA.test(id)) {
        this._piove(id);
        return;
      }
      this._dici({
        tipo: "allarmi",
        urgenza: "urgente",
        chiave: `allarmi:${id}`,
        pausa: 10 * MINUTO,
        entita: id,
        parole: paroleDellAllarme(classe, nome),
        azioni: [tastoGuarda()],
      });
      return;
    }

    /* Il campanello: un `event.*` di classe doorbell che cambia ora, o un
     * sensore che si chiama campanello e si accende. */
    /* Non tutti i campanelli dicono «doorbell»: il citofono di Ring, e altri,
     * arrivano come un `event.*` senza classe, col nome o l'evento che dicono
     * cos'e' («…_ding», `event_type: ding`). Il movimento no: e' un'altra
     * notifica, e ha la sua classe. */
    const tipoDiEvento = String(dopo.attributes?.event_type ?? "").toLowerCase();
    /* Il campanello scelto nel Citofono della plancia: suona quando la sua
     * entita' cambia, qualunque nome abbia. Dal campo: «non riesco a far
     * suonare il telefono con il campanello» — l'entita' era scelta nella
     * plancia, ma il ponte la riconosceva solo dal nome. */
    const dalCitofono = prima ? this._campanelliDellaPlancia().get(id) : null;
    if (dalCitofono && suonaIlCitofono(dominio, era, dopo.state)) {
      this._dici({
        tipo: "campanello",
        urgenza: "urgente",
        chiave: this._chiaveDelCampanello(id),
        pausa: 30 * 1000,
        entita: id,
        camera: dalCitofono.telecamera || this.telecameraPer(id),
        chiamata: true,
        parole: paroleDelCampanello(dalCitofono.nome || nome),
        azioni: tastiDelCampanello(apriDalCitofono(dalCitofono.apri) || this.cancello()),
      });
      return;
    }
    /* Ring oggi: `event.<nome>_ding`, classe «doorbell», `event_types:
     * ["ring"]`, lo stato e' l'ora dell'ultima pressione («unknown» se non
     * ha mai suonato). Il movimento e' `event.<nome>_motion`, classe
     * «motion», e l'apertura della Intercom non e' uno squillo. */
    const eUnCampanello =
      !MOVIMENTO.has(classe) &&
      !eSoloUnApertura(id, dopo.attributes) &&
      (classe === "doorbell" ||
        EVENTO_DEL_CAMPANELLO.test(id) ||
        /^(ding|intercom_ding|ring|doorbell)$/.test(tipoDiEvento));
    const suona =
      (dominio === "event" &&
        eUnCampanello &&
        prima &&
        suonaIlCitofono(dominio, era, dopo.state)) ||
      /* I sensori di una volta (`binary_sensor.<nome>_ding` del Ring di
       * prima): si accendono. Non il movimento dello stesso campanello,
       * `binary_sensor.campanello_motion`, che col nome passava. */
      (dominio === "binary_sensor" &&
        !MOVIMENTO.has(classe) &&
        NOME_DEL_CAMPANELLO.test(id) &&
        dopo.state === "on" &&
        era === "off");
    if (suona) {
      this._dici({
        tipo: "campanello",
        urgenza: "urgente",
        chiave: this._chiaveDelCampanello(id),
        pausa: 30 * 1000,
        entita: id,
        camera: this.telecameraPer(id),
        chiamata: true,
        parole: paroleDelCampanello(nome),
        azioni: tastiDelCampanello(this.cancello()),
      });
      return;
    }

    /* Le persone: chi arriva e chi esce, e la casa che si svuota. Dove sta
     * una persona lo dice la sua entita' (una `person.*` o il telefono che la
     * plancia segue) o il suo Wi‑Fi: si guarda quando cambia una di quelle. */
    const diUnaPersona =
      dominio === "person" ||
      dominio === "device_tracker" ||
      this._formaDellePersone().some((v) => v.scheda.wifi === id);
    if (diUnaPersona && prima && era !== dopo.state) {
      const mossi = this._chiSiSposta();
      for (const v of mossi)
        this._dici({
          tipo: "arrivi",
          urgenza: "bassa",
          chiave: `arrivi:${v.persona}:${v.arriva ? "su" : "giu"}`,
          pausa: 5 * MINUTO,
          entita: v.entita,
          persona: v.persona,
          parole: paroleDellArrivo(v.nome, v.arriva),
        });
      if (vuotaPrima === false && this.casaVuota() === true)
        this._casaAppenaVuota(mossi.find((v) => !v.arriva)?.nome || nome);
      /* Torna qualcuno: l'assenza e' finita, e con lei quello che il
       * movimento si ricordava. */
      if (this.casaVuota() !== true) this._movimento = null;
      if (dominio === "person" || dominio === "device_tracker") return;
    }

    /* Il movimento: con la casa vuota, o di notte quando la casa dorme. Se
     * c'e' una telecamera li', con la sua foto per chi ha scelto le notifiche
     * elaborate. Chi lo vuole sempre lo dice nelle sue impostazioni. */
    const accesoPrima = this._movimento?.acceso ?? null;
    if (
      dominio === "binary_sensor" &&
      MOVIMENTO.has(classe) &&
      dopo.state !== era &&
      this.casaVuota() === true
    )
      this._movimentoInCasaVuota(id, dopo);
    if (
      dominio === "binary_sensor" &&
      MOVIMENTO.has(classe) &&
      dopo.state === "on" &&
      era !== "on"
    ) {
      const ora = this.adesso();
      /* Con la casa vuota si dice una volta, non a ogni passaggio
       * (`_movimentoDaDire`). Quello che non si dice come «casa vuota» resta
       * per chi il movimento lo vuole sempre. */
      const vuotaPerLePersone = this.casaVuota() === true;
      const vuota = vuotaPerLePersone && this._movimentoDaDire(id, ora, accesoPrima);
      /* La casa dorme se dormiva fino a un attimo fa: questo movimento e'
       * quello che la sveglia. Con la casa vuota decide la regola di sopra. */
      const notte = !vuotaPerLePersone && eNotte(new Date(ora)) && this._dormivaPrima(ora);
      if (vuota || notte || this.movimentoSempre) {
        const camera = this.telecameraPer(id, { soloVicina: true });
        const dati = {
          nome: nomePulito(nome),
          cam: camera ? nomePulito(nomeDi(this.stati.get(camera), camera)) : "",
          ora: oraMinuti(ora),
          secondi: oraSecondi(ora),
          vuota,
          notte: !vuota && notte,
        };
        this._dici({
          tipo: "movimento",
          urgenza: "normale",
          chiave: `movimento:${id}`,
          pausa: 10 * MINUTO,
          entita: id,
          camera,
          conFoto: Boolean(camera),
          perche: vuota ? "casa-vuota" : notte ? "notte" : "giorno",
          componi: { tipo: "movimento", dati },
          parole: inDueLingue(paroleDelMovimento, dati),
          azioni: [
            tastoGuarda(),
            ...this._tastoInserisci(),
            /* «A casa c'era mia suocera»: chi lo sa lo dice, e fino a quando
             * non torna qualcuno il movimento con la casa vuota tace. */
            ...(vuota
              ? [
                  {
                    id: "qualcuno",
                    parole: duePassi("C'è qualcuno", "Someone's home"),
                    qualcuno: true,
                  },
                ]
              : []),
          ],
        });
      }
      return;
    }

    /* La pioggia: il tempo che diventa pioggia, o un sensore di pioggia. */
    if (
      (dominio === "weather" && PIOVE.has(dopo.state) && !PIOVE.has(era)) ||
      (dominio === "binary_sensor" &&
        NOME_DELLA_PIOGGIA.test(id) &&
        dopo.state === "on" &&
        era !== "on")
    ) {
      this._piove(id);
      return;
    }

    /* Un elettrodomestico che dice da se' d'aver finito. */
    if (
      (dominio === "sensor" || dominio === "select") &&
      NOME_ELETTRODOMESTICO.test(id) &&
      FINITO.test(dopo.state) &&
      prima &&
      !FINITO.test(era)
    ) {
      this._elettrodomesticoFinito(id, nome);
      return;
    }

    /* Una potenza che scende: il conto lo fa `_durate`, qui si segna. */
    if (dominio === "sensor" && NOME_ELETTRODOMESTICO.test(id) && this._watt(dopo) !== null) {
      this._seguiLaPotenza(id, dopo);
    }
  }

  _watt(stato) {
    const unita = String(stato?.attributes?.unit_of_measurement || "");
    if (unita !== "W" && unita !== "kW") return null;
    const n = numero(stato.state);
    if (n === null) return null;
    return unita === "kW" ? n * 1000 : n;
  }

  _seguiLaPotenza(id, stato) {
    const watt = this._watt(stato);
    const chiave = `potenza:${id}`;
    const memoria = this._memoria.get(chiave) ?? { giraDal: null, fermoDal: null };
    const ora = this.adesso();
    if (watt >= ELETTRODOMESTICO_ACCESO) {
      memoria.giraDal ??= ora;
      memoria.fermoDal = null;
    } else if (watt <= ELETTRODOMESTICO_FERMO && memoria.giraDal !== null) {
      memoria.fermoDal ??= ora;
    }
    this._memoria.set(chiave, memoria);
  }

  /* Lo stesso elettrodomestico lo dice spesso da due parti: dal suo stato
   * («finished») e dalla presa che ne misura la potenza. «Perché arriva due
   * volte la notifica»: «Asciugatrice: finito» e «asciugatrice W: finito» alla
   * stessa ora. Di un genere (lavatrice, asciugatrice, lavastoviglie…) si dice
   * una volta sola per quarto d'ora, da qualunque parte arrivi. */
  _elettrodomesticoFinito(id, nome, { finitoIl = null } = {}) {
    const genere = genereDiElettrodomestico(`${id} ${nome}`);
    const chiave = `finito:${genere}`;
    const ora = this.adesso();
    const ultimo = this._memoria.get(chiave);
    if (ultimo != null && ora - ultimo < STESSO_ELETTRODOMESTICO) return;
    this._memoria.set(chiave, ora);
    const nomeDiCasa = nome;
    nome = nomeDellElettrodomestico(nome);
    /* I conti del ciclo, se il taccuino l'ha seguito: dalla presa di questa
     * entita', o — quando a dire «finito» e' lo stato dell'elettrodomestico —
     * dalla presa dello stesso genere. */
    let ciclo = null;
    let dove = null;
    const valori = this._valori();
    if (this.taccuino) {
      dove = this.taccuino.haUnCiclo(id) ? id : null;
      if (!dove)
        for (const altro of this.taccuino.cicli.keys())
          if (
            genereDiElettrodomestico(`${altro} ${nomeDi(this.stati.get(altro), altro)}`) === genere
          ) {
            dove = altro;
            break;
          }
      if (dove)
        ciclo = this.taccuino.chiudiIlCiclo(dove, {
          finitoIl,
          prezzoMigliore: fasciaPiuBassa(valori.cd_fasce_kwh),
        });
    }
    /* Che cosa disegnare sulla scheda: lo dice prima l'elettrodomestico
     * configurato nella plancia, poi il nome che gli da' Home Assistant. */
    const tipo = tipoDellElettrodomestico({
      voce: elettrodomesticoDellaPlancia(valori, id, dove),
      parole: [nomeDiCasa, id],
    });
    const dati = {
      nome,
      genere,
      tipo,
      ciclo,
      conSole: this._conSole,
      fascia: ciclo ? this.prezzo(finitoIl ?? ora, valori).fascia : "",
    };
    this._dici({
      tipo: "elettrodomestici",
      urgenza: "normale",
      chiave: `elettrodomestici:${id}`,
      pausa: 30 * MINUTO,
      entita: id,
      misura: { euro: ciclo?.eur ?? null },
      componi: { tipo: "ciclo", dati },
      parole: inDueLingue(paroleDelCiclo, dati),
    });
  }

  /* Le finestre aperte, quelle della plancia.
   *
   * «Deve vedere quelle reali impostate come finestre»: la pioggia diceva
   * «Finestre aperte: Termosifone Bagno Stato finestra» — il rilevamento della
   * finestra aperta di una valvola termostatica, che Home Assistant chiama
   * `window` ma non e' un'anta. Qui si guardano i varchi come li vede la
   * plancia (`varchi-di-casa.js`): le righe scritte nella scheda dei Varchi e
   * i contatti messi nelle Finestre, col verso girato di chi l'ha girato, e
   * solo quelli che sono finestre. Senza righe scritte vale il rilevamento,
   * ma un sensore «finestra» che sta sullo stesso apparecchio di un
   * termostato e' il termostato che stima, non un contatto sull'anta. */
  _finestreAperte() {
    const valori = this._valori();
    const leggi = (chiave, vuoto) => {
      const v = valori?.[chiave];
      if (typeof v !== "string") return v ?? vuoto;
      try {
        return JSON.parse(v);
      } catch (_errore) {
        return vuoto;
      }
    };
    const righeDelleFinestre = leggi("cd_tapparelle", []);
    const config = varchiConLeFinestre(leggi(CHIAVE_VARCHI, {}), righeDelleFinestre);
    const dichiaratiFinestre = new Set(contattiDichiaratiNelleFinestre(righeDelleFinestre));
    const scritte = Boolean(righeDichiarate(config, CAMPI_IN_PIU));
    const stati = this.statiComeOggetto();
    const diUnTermostato = (id) => {
      const suo = this.dispositivoDi?.[id];
      if (!suo) return false;
      return Object.keys(stati).some(
        (altro) => dominioDi(altro) === "climate" && this.dispositivoDi?.[altro] === suo,
      );
    };
    return varchiDiCasa(
      stati,
      config,
      insiemeInvertiti(leggi(CHIAVE_VERSI, {})),
      (id) => nomeDi(this.stati.get(id), id),
      dichiaratiFinestre,
    )
      .filter((riga) => riga.tipo === "finestra" && riga.stato === "aperto")
      .filter((riga) => eUnContatto(riga.entity))
      .filter(
        (riga) => scritte || dichiaratiFinestre.has(riga.entity) || !diUnTermostato(riga.entity),
      )
      .map((riga) => riga.name);
  }

  /* Piove, o sta per piovere: si dice solo se c'e' una finestra aperta. */
  _piove(id, { fra = null } = {}) {
    const aperte = this._finestreAperte();
    if (!aperte.length) return;
    this._dici({
      tipo: "pioggia",
      urgenza: "normale",
      chiave: "pioggia",
      pausa: 2 * ORA,
      entita: id,
      parole: paroleDellaPioggia(aperte, { fra }),
    });
  }

  /* La previsione oraria, chiesta da `notifiche.js` a `weather.get_forecasts`:
   * se nella prossima ora piove e c'e' una finestra aperta, lo si dice prima. */
  previsione(dove, elenco) {
    const ora = this.adesso();
    for (const una of Array.isArray(elenco) ? elenco : []) {
      const quando = Date.parse(una?.datetime || "");
      if (!Number.isFinite(quando) || quando < ora - 5 * MINUTO || quando > ora + ORA) continue;
      const probabilita = numero(una?.precipitation_probability);
      if (PIOVE.has(una?.condition) || (probabilita !== null && probabilita >= 70)) {
        this._piove(dove, { fra: Math.max(5, Math.round((quando - ora) / MINUTO / 5) * 5) || 30 });
        return;
      }
    }
  }

  /* L'ultimo esce e l'antifurto e' spento. */
  _casaAppenaVuota(chi) {
    for (const [id, stato] of this.stati) {
      if (dominioDi(id) !== "alarm_control_panel" || stato.state !== "disarmed") continue;
      const azioni = tastiDellUscito(id, {
        conCodice: Boolean(stato.attributes?.code_arm_required),
      });
      this._dici({
        tipo: "uscito",
        urgenza: "normale",
        chiave: `uscito:${id}`,
        pausa: 30 * MINUTO,
        entita: id,
        parole: paroleDellUscito(chi),
        azioni,
      });
      return;
    }
  }

  /* ─── Le regole che vogliono tempo ─────────────────────────────────── */

  _unaVolta(chiave, vale) {
    if (!vale) {
      this._memoria.delete(`detto:${chiave}`);
      return false;
    }
    if (this._memoria.get(`detto:${chiave}`)) return false;
    this._memoria.set(`detto:${chiave}`, true);
    return true;
  }

  /* Se la casa dorme: nessuna luce accesa e nessun movimento da venti
   * minuti. Le luci che restano accese per conto loro (l'acquario, la
   * notturna, quelle a orario) non tengono sveglia la casa. */
  _casaDorme(ora) {
    let sveglia = false;
    for (const [id, stato] of this.stati) {
      const dominio = dominioDi(id);
      if (dominio === "light" && stato.state === "on") {
        if (!this.capire.lasciaStare(id, nomeDi(stato, id), { tipo: "luce", ora })) sveglia = true;
      } else if (
        dominio === "binary_sensor" &&
        MOVIMENTO.has(stato.attributes?.device_class) &&
        stato.state === "on"
      ) {
        sveglia = true;
      }
      if (sveglia) break;
    }
    if (sveglia || !this._memoria.has("svegliaFinoA")) this._memoria.set("svegliaFinoA", ora);
    return ora - this._memoria.get("svegliaFinoA") >= CASA_CHE_DORME_DA;
  }

  /* L'ora in cui e' uscita l'ultima persona, se si sa: «alle 9:12». */
  _uscitaUltima() {
    const fuori = this._personeCheContano()
      .filter((v) => v.dove === "fuori")
      .map((v) => this.stati.get(v.entita)?.dal)
      .filter(Number.isFinite);
    if (!fuori.length) return null;
    const d = new Date(Math.max(...fuori));
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  _durate() {
    const ora = this.adesso();
    const vuota = this.casaVuota();
    const notte = eNotte(new Date(ora));
    const dorme = this._casaDorme(ora);
    this._dormeAdesso = dorme;
    /* Quanto e' passato dal battito di prima, per le abitudini: al piu' un
     * minuto, perche' un ponte fermo per un'ora non ha visto niente. */
    const passati = Math.min(1, Math.max(0, (ora - (this._ultimoBattito ?? ora)) / MINUTO));
    this._ultimoBattito = ora;
    const lasciate = [];
    const luciAccese = [];
    const luciDaSpegnere = [];
    let luciDa = Infinity;
    const climiAccesi = [];
    let climaDa = Infinity;
    /* Le luci, il clima e la musica «con la casa vuota» non si propongono di
     * spegnere a chi in casa c'e' anche se Home Assistant non lo sa: la
     * suocera che si muove, o chi l'ha detto col tasto «C'è qualcuno». */
    const vuotaDavvero = vuota === true && !this._qualcunoCe(ora) && this._uscitaFinita(ora);

    for (const [id, stato] of this.stati) {
      const dominio = dominioDi(id);
      const classe = stato.attributes?.device_class;
      const da = ora - stato.dal;
      const nome = nomeDi(stato, id);

      /* Porte e garage aperti: con la casa vuota, o di notte quando la casa
       * dorme.
       *
       * «Questa notifica che senso ha?»: alle dieci di sera in punto, con
       * tutti svegli, «Sensore Porta/Finestra Cucina Porta aperta da 1 h · È
       * notte». Adesso, con la gente in casa, si aspetta che la casa dorma
       * (`casaDorme`), e si tace per una porta interna, per una che di notte
       * resta spesso aperta (l'abitudine) e per una a cui si e' gia' detto
       * «Va bene stanotte». Con la casa vuota si dice sempre: e' sicurezza. */
      const aperta =
        (dominio === "binary_sensor" && APERTURE.has(classe) && stato.state === "on") ||
        (dominio === "cover" && COPERTURE_APERTE.has(classe) && stato.state === "open");
      const eUnaApertura =
        (dominio === "binary_sensor" && APERTURE.has(classe)) ||
        (dominio === "cover" && COPERTURE_APERTE.has(classe));
      if (eUnaApertura && notte && dorme && vuota !== true)
        this.capire.portaDiNotte(id, aperta, ora);
      /* Con la casa vuota la tace solo chi l'ha detto: l'abitudine e una
       * porta interna valgono quando in casa c'e' qualcuno. */
      const detto = aperta ? this.capire.lasciaStare(id, nome, { tipo: "porta", ora }) : null;
      const lascia =
        aperta &&
        (vuota === true
          ? ["detto", "stanotte"].includes(detto?.perche)
          : detto !== null || this.capire.portaInterna(id, nome, classe));
      /* Con la casa vuota, quando lo e' davvero: non a chi e' rimasto dentro
       * mentre il telefono diceva «uscito» («Ed io sono dentro»). */
      const daDire =
        aperta && !lascia && da >= APERTA_DA && (vuota === true ? vuotaDavvero : notte && dorme);
      if (this._unaVolta(`aperture:${id}`, daDire)) {
        const dove = nomePulito(nome);
        const cosa = cosaApre(id, nome, classe);
        const ultima = vuota === true ? this._uscitaUltima() : null;
        this._dici({
          tipo: "aperture",
          urgenza: "normale",
          chiave: `aperture:${id}`,
          pausa: ORA,
          entita: id,
          camera: this.telecameraPer(id),
          parole: paroleDellApertura({ dove, cosa, vuota, da, ultima }),
          azioni: tastiDellApertura(id, { copertura: dominio === "cover", vuota }),
        });
      }

      /* Freezer e frigo troppo caldi, o con la porta aperta. */
      if (dominio === "sensor" && classe === "temperature") {
        const gradi = numero(stato.state);
        const fuori = NON_E_DENTRO.test(`${id} ${stato.attributes?.friendly_name ?? ""}`);
        const soglia = fuori
          ? null
          : NOME_DEL_FREEZER.test(id)
            ? SOGLIA_DEL_FREEZER
            : NOME_DEL_FRIGO.test(id)
              ? SOGLIA_DEL_FRIGO
              : null;
        if (soglia !== null) {
          const memoria = `caldo:${id}`;
          const sopra = gradi !== null && gradi > soglia;
          if (!sopra) this._memoria.delete(memoria);
          else if (!this._memoria.has(memoria)) this._memoria.set(memoria, ora);
          const daQuando = this._memoria.get(memoria);
          if (this._unaVolta(`frigo:${id}`, sopra && ora - daQuando >= FRIGO_CALDO_DA)) {
            const unita = stato.attributes?.unit_of_measurement || "°C";
            this._dici({
              tipo: "frigo",
              urgenza: "normale",
              chiave: `frigo:${id}`,
              pausa: ORA,
              entita: id,
              parole: paroleDelFrigoCaldo({
                nome,
                valore: stato.state,
                unita,
                da: ora - daQuando,
              }),
            });
          }
        }
      }
      if (
        dominio === "binary_sensor" &&
        (NOME_DEL_FREEZER.test(id) || NOME_DEL_FRIGO.test(id)) &&
        (classe === "door" || classe === "opening")
      ) {
        if (this._unaVolta(`portafrigo:${id}`, stato.state === "on" && da >= PORTA_DEL_FRIGO_DA)) {
          this._dici({
            tipo: "frigo",
            urgenza: "normale",
            chiave: `portafrigo:${id}`,
            pausa: 30 * MINUTO,
            entita: id,
            parole: paroleDellaPortaDelFrigo({ nome, da }),
          });
        }
      }

      /* Elettrodomestici che finiscono: la potenza e' scesa e resta giu'. */
      if (dominio === "sensor" && NOME_ELETTRODOMESTICO.test(id)) {
        const memoria = this._memoria.get(`potenza:${id}`);
        if (
          memoria?.giraDal != null &&
          memoria.fermoDal != null &&
          memoria.fermoDal - memoria.giraDal >= ELETTRODOMESTICO_GIRA_ALMENO &&
          ora - memoria.fermoDal >= ELETTRODOMESTICO_FERMO_DA
        ) {
          this._memoria.delete(`potenza:${id}`);
          this._elettrodomesticoFinito(id, nome, { finitoIl: memoria.fermoDal });
        } else if (
          memoria?.giraDal != null &&
          memoria.fermoDal != null &&
          memoria.fermoDal - memoria.giraDal < ELETTRODOMESTICO_GIRA_ALMENO &&
          ora - memoria.fermoDal >= ELETTRODOMESTICO_FERMO_DA
        ) {
          /* Un'accensione breve non e' un lavaggio. */
          this._memoria.delete(`potenza:${id}`);
          this.taccuino?.dimentica(id);
        }
      }

      if (vuotaDavvero && dominio === "light" && stato.state === "on") {
        /* L'abitudine si impara prima di decidere: una luce accesa con la
         * casa vuota quasi tutti i giorni e' a orario. */
        if (passati > 0) this.capire.luceAccesaConLaCasaVuota(id, passati, ora);
        const lascia = this.capire.lasciaStare(id, nome, { tipo: "luce", ora });
        if (lascia) {
          lasciate.push({ id, nome, perche: lascia.perche });
        } else {
          luciAccese.push(nome);
          luciDaSpegnere.push(id);
          luciDa = Math.min(luciDa, stato.dal);
        }
      }
      /* Con la casa vuota si dice il clima lasciato acceso, non il
       * riscaldamento che tiene la temperatura col suo programma: un
       * termostato che scalda a casa vuota fa il suo mestiere. */
      if (
        vuotaDavvero &&
        dominio === "climate" &&
        !this._eUnTermostato(id, stato) &&
        this._climaAcceso(id, stato)
      ) {
        climiAccesi.push(id);
        climaDa = Math.min(climaDa, stato.dal);
      }
    }

    /* L'assistente: luci e clima accesi con la casa vuota. */
    const vuotaDa = this._vuotaDa(vuota);
    const luciLunghe =
      luciAccese.length && ora - Math.max(luciDa, vuotaDa) >= LUCI_CON_CASA_VUOTA_DA;
    if (this._unaVolta("suggerimenti:luci", Boolean(luciLunghe))) {
      /* «Spegni» spegne solo quelle da spegnere: prima spegneva tutte le
       * luci accese, acquario compreso. */
      this._dici({
        tipo: "suggerimenti",
        urgenza: "bassa",
        importante: true,
        chiave: "suggerimenti:luci",
        pausa: 2 * ORA,
        parole: paroleDelleLuci({
          per: ora - Math.max(luciDa, vuotaDa),
          accese: luciAccese,
          lasciate: lasciate.map((l) => l.nome),
        }),
        azioni: tastiDelleLuci(luciDaSpegnere),
      });
    }
    const climaLungo =
      climiAccesi.length && ora - Math.max(climaDa, vuotaDa) >= CLIMA_CON_CASA_VUOTA_DA;
    if (this._unaVolta("suggerimenti:clima", Boolean(climaLungo))) {
      this._dici({
        tipo: "suggerimenti",
        urgenza: "bassa",
        importante: true,
        chiave: "suggerimenti:clima",
        pausa: 3 * ORA,
        parole: {
          it: {
            titolo: "🌡️ Clima acceso con la casa vuota",
            testo: "Assistente di casa · lo spengo?",
          },
          en: { titolo: "🌡️ Climate on with nobody home", testo: "Home assistant · turn it off?" },
        },
        azioni: [
          {
            id: "spegni",
            parole: duePassi("Spegni", "Turn off"),
            servizio: {
              dominio: "climate",
              servizio: "turn_off",
              entita: climiAccesi.slice(0, 20),
            },
          },
          { id: "piu-tardi", parole: duePassi("Più tardi", "Later"), piuTardi: true },
        ],
      });
    }
    /* Con «Tutti»: anche la musica rimasta accesa. */
    const suona = vuotaDavvero
      ? [...this.stati].filter(
          ([id, s]) =>
            dominioDi(id) === "media_player" &&
            s.state === "playing" &&
            ora - s.dal >= LUCI_CON_CASA_VUOTA_DA,
        )
      : [];
    if (this._unaVolta("suggerimenti:musica", suona.length > 0)) {
      this._dici({
        tipo: "suggerimenti",
        urgenza: "bassa",
        importante: false,
        chiave: "suggerimenti:musica",
        pausa: 3 * ORA,
        parole: {
          it: {
            titolo: `🎵 ${nomeDi(suona[0][1], suona[0][0])} suona con la casa vuota`,
            testo: "Assistente di casa · la fermo?",
          },
          en: {
            titolo: `🎵 ${nomeDi(suona[0][1], suona[0][0])} is playing with nobody home`,
            testo: "Home assistant · stop it?",
          },
        },
        azioni: [
          {
            id: "spegni",
            parole: duePassi("Ferma", "Stop"),
            servizio: {
              dominio: "media_player",
              servizio: "media_pause",
              entita: suona.map(([id]) => id).slice(0, 10),
            },
          },
        ],
      });
    }
  }

  /* ─── L'assistente al telefono ─────────────────────────────────────── */

  /* Quello che le regole dell'assistente vedono adesso: la vista di
   * `l-assistente-al-telefono.js`. */
  /* Un termostato, col tipo scritto nella plancia quando c'e'. */
  _eUnTermostato(id, stato) {
    const sua = unitaDelClima(this._valori()).find((u) => String(u?.entity ?? "").trim() === id);
    return eUnTermostato(stato, sua);
  }

  /* Il clima acceso, coi watt della presa quando la plancia ne ha una. */
  _climaAcceso(id, stato) {
    return climaAcceso(id, stato, unitaDelClima(this._valori()), (presa) => this.stati.get(presa));
  }

  _vista() {
    const ora = this.adesso();
    const vuota = this.casaVuota();
    const vuotaDa = this._vuotaDa(vuota);
    const valori = this._valori();
    return {
      ora,
      data: new Date(ora),
      stati: this.stati,
      vuota,
      vuotaDa: Number.isFinite(vuotaDa) ? ora - vuotaDa : null,
      notte: eNotte(new Date(ora)),
      dorme: this._dormeAdesso ?? this._casaDorme(ora),
      aree: this.aree,
      dispositivoDi: this.dispositivoDi || {},
      nomiDeiDispositivi: this.nomiDeiDispositivi || {},
      modelliDeiDispositivi: this.modelliDeiDispositivi || {},
      diagnostiche: this.diagnostiche,
      daNonContare: this.daNonContare,
      tornatiDaSoli: this._tornatiDaSoli,
      valori,
      risolvi: this._risolutore(valori),
      letture: this._lettureDellAssistente(valori),
      statiComeOggetto: () => this.statiComeOggetto(),
      lasciaStare: (id, nome) => this.capire.lasciaStare(id, nome, { tipo: "luce", ora }),
      climaAcceso: (id, stato) =>
        climaAcceso(id, stato, unitaDelClima(valori), (presa) => this.stati.get(presa)),
      memoria: this._memoriaDellAssistente,
    };
  }

  /* Le potenze di adesso: quelle che il taccuino ha appena campionato, o —
   * senza taccuino — lette qui, con i carichi della plancia e le prese. */
  _lettureDellAssistente(valori) {
    if (this.taccuino && this._ultimeLetture) return this._ultimeLetture;
    const letture = letturaDellEnergia(this._risolutore(valori), (id) => this.stati.get(id));
    letture.carichi = {};
    for (const id of this._prese()) letture.carichi[id] = this._watt(this.stati.get(id));
    for (const { id } of carichiDellaPlancia(valori))
      if (!(id in letture.carichi)) letture.carichi[id] = this._watt(this.stati.get(id));
    return letture;
  }

  /* Le regole dell'assistente, a ogni battito: ognuna torna quello che
   * varrebbe adesso, e qui lo si dice una volta sola finche' resta vero. La
   * chiave del «una volta» e' quella dell'evento, o la sua `volta` quando la
   * regola ne vuole una sua (i rifiuti la sera e la mattina, gli
   * aggiornamenti che crescono). Quelle che al giro prima valevano e adesso no
   * si riarmano. */
  _lAssistente() {
    const eventi = regoleDellAssistente(this._vista(), {
      sbaglia: (nome, errore) =>
        this.registro?.errore?.(
          `la regola «${nome}» dell'assistente: ${errore?.message || errore}`,
        ),
    });
    const attive = new Set();
    for (const { volta, ...evento } of eventi) {
      const chiave = volta || evento.chiave;
      attive.add(chiave);
      if (this._unaVolta(chiave, true)) this._dici(evento);
    }
    for (const chiave of this._attiveDellAssistente)
      if (!attive.has(chiave)) this._unaVolta(chiave, false);
    this._attiveDellAssistente = attive;
  }

  /* Da quando la casa e' vuota: l'ultima persona uscita. */
  _vuotaDa(vuota) {
    if (vuota !== true) return Infinity;
    const da = this._personeCheContano()
      .map((v) => this.stati.get(v.entita)?.dal)
      .filter(Number.isFinite);
    return da.length ? Math.max(...da) : Infinity;
  }

  /* ─── Il riepilogo della sera ──────────────────────────────────────── */

  /* Quello che va sistemato, in una notifica sola. `null` se non c'e' niente:
   * un riepilogo vuoto non si manda. */
  riepilogo() {
    const tutto = this.cosaSistemare();
    const { spenti, aggiornamenti } = tutto;
    /* Le batterie dei telefoni e degli orologi sono di qualcuno: non si
     * contano fra le cose di casa da sistemare. */
    const batterie = batterieDiCasa(tutto.batterie);
    const daSistemare = { batterie: batterie.length, spenti, aggiornamenti };
    const dati = { ...this._laGiornataDaRaccontare(), daSistemare };
    const nienteDaSistemare = !batterie.length && !spenti && !aggiornamenti;
    if (nienteDaSistemare && !dati.giornata) return null;
    const pezziIt = [];
    const pezziEn = [];
    if (batterie.length) {
      pezziIt.push(
        batterie.length === 1 ? "1 batteria scarica" : `${batterie.length} batterie scariche`,
      );
      pezziEn.push(batterie.length === 1 ? "1 low battery" : `${batterie.length} low batteries`);
    }
    if (spenti) {
      pezziIt.push(
        spenti === 1 ? "1 dispositivo non connesso" : `${spenti} dispositivi non connessi`,
      );
      pezziEn.push(spenti === 1 ? "1 device offline" : `${spenti} devices offline`);
    }
    if (aggiornamenti) {
      pezziIt.push(aggiornamenti === 1 ? "1 aggiornamento" : `${aggiornamenti} aggiornamenti`);
      pezziEn.push(aggiornamenti === 1 ? "1 update" : `${aggiornamenti} updates`);
    }
    return {
      tipo: "riepilogo",
      urgenza: "bassa",
      chiave: "riepilogo",
      pausa: 12 * ORA,
      /* La giornata la scrive `notifiche.js`, per ogni telefono: con il meteo
       * di domani e le notifiche che quel telefono ha voluto «nel
       * riepilogo». Queste sono le parole di sempre, per chi non ha energia
       * da raccontare. */
      componi: { tipo: "riepilogo", dati },
      parole: {
        it: { titolo: "🔋 Riepilogo di stasera", testo: pezziIt.join(", ") },
        en: { titolo: "🔋 Tonight's summary", testo: pezziEn.join(", ") },
      },
    };
  }

  /* Quello che va sistemato: le batterie scariche (col nome e la carica,
   * per la pagina «La tua giornata»), quanti dispositivi non rispondono e
   * quanti aggiornamenti aspettano. Lo usano il riepilogo e la pagina. */
  cosaSistemare() {
    const batterie = [];
    let aggiornamenti = 0;
    /* «Non ci sono 65 dispositivi non connessi»: qui si contavano le entita'
     * mute che hanno un dispositivo, non i dispositivi. Adesso la regola e'
     * quella del cruscotto di chi installa (`salute.js`) e della pagina «Non
     * connessi» della plancia: un dispositivo e' giu' quando NESSUNA delle sue
     * entita' risponde, e conta una volta. Un canale non usato di uno switch
     * acceso, il blocco bambini di un'asciugatrice spenta, non lo fanno giu'. */
    /* E deve durare (`dispositiviMuti`): «tantissimi sensori che dice che non
     * rispondono quando invece sono collegati e funzionano benissimo». Il
     * riepilogo contava anche chi era `unavailable` da un minuto — un riavvio
     * di Home Assistant poco prima della sera — e i sensori a pile che ZHA e
     * il Bluetooth dicono `unavailable` quando dormono. */
    for (const [id, stato] of this.stati) {
      const dominio = dominioDi(id);
      if (dominio === "sensor" && stato.attributes?.device_class === "battery") {
        const n = numero(stato.state);
        if (n !== null && n <= 15) batterie.push({ nome: nomeDi(stato, id), carica: n });
      }
      if (dominio === "update" && stato.state === "on") aggiornamenti += 1;
    }
    const spenti = dispositiviMuti({
      ora: this.adesso(),
      stati: this.stati,
      dispositivoDi: this.dispositivoDi || {},
      nomiDeiDispositivi: this.nomiDeiDispositivi || {},
      daNonContare: this.daNonContare,
      tornatiDaSoli: this._tornatiDaSoli,
      valori: this._valori(),
    }).length;
    return { batterie, spenti, aggiornamenti };
  }

  /* La giornata della casa, per il riepilogo: quello che il taccuino ha visto
   * e le cose belle — il record, gli elettrodomestici andati col sole, la
   * batteria per la notte. Senza taccuino, niente giornata. */
  _laGiornataDaRaccontare() {
    const g = this.taccuino?.laGiornata?.();
    if (!g || g.d !== giornoDi(this.adesso()) || (!g.sole && !g.casa && !g.presi))
      return { giornata: null };
    const conSole = Boolean(this._conSole && g.sole);
    const passati = this.taccuino.giorniPassati();
    const misura = (giorno) => (conSole ? giorno.pk : giorno.casa);
    const oggi = conSole ? g.sole : (g.casa ?? g.presi);
    const ieri = passati.at(-1);
    const settimana = passati
      .slice(-7)
      .map(misura)
      .filter((v) => v > 0);
    const media =
      settimana.length >= 3 ? settimana.reduce((a, b) => a + b, 0) / settimana.length : null;
    let record = null;
    if (conSole) {
      const mese = g.d.slice(0, 7);
      const anno = g.d.slice(0, 4);
      const delMese = passati.filter((x) => x.d.startsWith(mese));
      const dellAnno = passati.filter((x) => x.d.startsWith(anno));
      if (dellAnno.length >= 30 && dellAnno.every((x) => (x.pk || 0) < oggi)) record = "anno";
      else if (delMese.length >= 5 && delMese.every((x) => (x.pk || 0) < oggi)) record = "mese";
    }
    const nomeDellaPresa = (id) => nomeDellElettrodomestico(nomeDi(this.stati.get(id), id));
    const colSole = conSole
      ? [...new Set(g.cicli.filter((c) => c.sole >= 0.8).map((c) => nomeDellaPresa(c.id)))].slice(
          0,
          3,
        )
      : [];
    const grosso = g.cicli.slice().sort((a, b) => (b.kwh || 0) - (a.kwh || 0))[0];
    /* Chi ha consumato di piu': i carichi contati tutto il giorno, col nome
     * che gli ha dato la plancia (o quello di Home Assistant). */
    const nomiDellaPlancia = new Map(
      carichiDellaPlancia(this._valori()).map(({ id, nome }) => [id, nome]),
    );
    const nomeDelCarico = (id) => nomiDellaPlancia.get(id) || nomeDellaPresa(id);
    const piu = (g.carichi || [])
      .filter((c) => c.kwh >= 0.05)
      .slice(0, 5)
      .map((c) => ({ nome: nomeDelCarico(c.id), kwh: c.kwh, eur: c.eur, sole: c.sole }));
    const valori = this._valori();
    const bassa = fasciaPiuBassa(valori.cd_fasce_kwh);
    const nomi = {};
    for (const k of Object.keys(g.perFascia || {})) nomi[k] = `F${Number(k) + 1}`;
    return {
      giornata: g,
      conSole,
      ieri: ieri && ieri.d < g.d ? misura(ieri) || null : null,
      media,
      oggi,
      record,
      colSole,
      piu,
      piuAcceso: piu.length
        ? { nome: piu[0].nome, kwh: piu[0].kwh }
        : !conSole && grosso?.kwh > 0.2
          ? { nome: nomeDellaPresa(grosso.id), kwh: grosso.kwh }
          : null,
      batteria: this._ultimeLetture?.carica ?? null,
      fasce: {
        nomi,
        piuBassa: bassa
          ? {
              nome: bassa.nome,
              dalle: `${String(Math.floor(bassa.dalle / 60)).padStart(2, "0")}:${String(bassa.dalle % 60).padStart(2, "0")}`,
            }
          : null,
      },
    };
  }

  /* ─── Le personalizzate ────────────────────────────────────────────── */

  _personalizzate() {
    const ora = this.adesso();
    for (const regola of this.personalizzate) {
      if (!regola?.attiva) continue;
      const stato = this.stati.get(regola.entita);
      const vale = Boolean(stato) && condizioneVera(regola, stato.state);
      const memoria = `pers:${regola.id}`;
      if (!vale) {
        this._memoria.delete(memoria);
        continue;
      }
      if (!this._memoria.has(memoria)) this._memoria.set(memoria, { dal: ora, detta: 0 });
      const traccia = this._memoria.get(memoria);
      const serve = (Number(regola.per) || 0) * MINUTO;
      if (ora - traccia.dal < serve) continue;
      const ripeti = (Number(regola.nonRipetere) || 0) * MINUTO;
      if (traccia.detta && (!ripeti || ora - traccia.detta < ripeti)) continue;
      traccia.detta = ora;
      const nome = nomeDi(stato, regola.entita);
      const unita = stato.attributes?.unit_of_measurement
        ? ` ${stato.attributes.unit_of_measurement}`
        : "";
      const valore = `${stato.state}${unita}`;
      const da = perQuanto(Math.max(ora - traccia.dal, serve || MINUTO));
      const scritto = String(regola.testo || "").trim();
      const testoIt = regola.conValore !== false ? `${valore} da ${da} · ${nome}` : nome;
      const testoEn = regola.conValore !== false ? `${valore} for ${da} · ${nome}` : nome;
      this._dici({
        tipo: "personalizzata",
        urgenza: URGENZE.includes(regola.urgenza) ? regola.urgenza : "normale",
        chiave: `personalizzata:${regola.id}`,
        /* Il «non ripetere» lo tiene gia' la regola: il conto dei telefoni
         * non deve fermarne una seconda prima del tempo. */
        pausa: Math.max(0, ripeti - MINUTO),
        entita: regola.entita,
        solo: Array.isArray(regola.chi) ? regola.chi : [],
        parole: {
          it: { titolo: regola.titolo, testo: scritto ? `${scritto} · ${testoIt}` : testoIt },
          en: { titolo: regola.titolo, testo: scritto ? `${scritto} · ${testoEn}` : testoEn },
        },
      });
    }
  }
}

/* Se lo stato rispetta la condizione di una notifica personalizzata. I
 * numeri si confrontano come numeri, il resto come testo. */
export function condizioneVera(regola, stato) {
  const scritto = String(regola?.valore ?? "").trim();
  const n = numero(stato);
  const soglia = numero(scritto);
  switch (regola?.condizione) {
    case "sopra":
      return n !== null && soglia !== null && n > soglia;
    case "sotto":
      return n !== null && soglia !== null && n < soglia;
    case "uguale":
      return n !== null && soglia !== null ? n === soglia : String(stato) === scritto;
    case "diverso":
      return n !== null && soglia !== null ? n !== soglia : String(stato) !== scritto;
    default:
      return false;
  }
}
