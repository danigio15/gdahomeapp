/* Le notifiche: a chi, quando, e se.
 *
 * La sentinella (`sentinella.js`) dice che e' successo qualcosa. Qui si decide
 * chi lo deve sapere, e lo si dice a ognuno nella sua busta:
 *
 *   evento ─► per ogni telefono abbinato, con l'app che ha chiesto le notifiche
 *               · di un utente di Home Assistant che c'e' ed e' attivo
 *               · che vede almeno una plancia di questa casa
 *               · con l'interruttore generale e quello dell'evento accesi
 *               · fuori dalle sue ore di silenzio (le urgenti passano)
 *               · fuori casa, se ha chiesto «solo quando sono fuori»
 *               · non detto da poco (ogni evento ha la sua pausa)
 *               · senza la telecamera, se quella telecamera a lui non si mostra
 *           ─► chiusa con la sua chiave (`spinta.js`)
 *           ─► al centralino, che la porta a Firebase
 *
 * Le impostazioni sono **per telefono**, e stanno qui sul ponte e non sul
 * telefono: e' il ponte a decidere se mandare, e un telefono spento non puo'
 * dire «adesso no». Le notifiche personalizzate invece sono **della casa** —
 * una regola sul freezer vale per chi la riceve, non per il telefono che l'ha
 * scritta — e dicono loro a chi vanno.
 *
 * ─── I tasti sotto una notifica ───────────────────────────────────────────
 *
 * «Spegni», «Inserisci», «Apri cancello» non sono comandi che il telefono
 * scrive: sono **riferimenti** a un comando che il ponte ha scritto quando ha
 * mandato la notifica. Il telefono, dal suo filo — autenticato col suo segno,
 * come tutto — dice «la notifica tal dei tali, il tasto tal dei tali», e il
 * ponte esegue quello che aveva preparato per **quel** telefono, una volta
 * sola, entro due ore. Un telefono non puo' far eseguire un tasto di una
 * notifica che non era sua, ne' inventarsene uno.
 *
 * ─── Cosa sta sul disco ───────────────────────────────────────────────────
 *
 * `/data/notifiche.json`, chiuso a 600: il gettone di Firebase di ogni
 * telefono, le sue impostazioni, le personalizzate. Il gettone non apre niente
 * — serve solo a consegnare — ma e' un indirizzo, e un indirizzo non si lascia
 * in giro.
 */

import { join } from "node:path";
import { randomBytes } from "node:crypto";

import { Archivio } from "./archivio.js";
import { CapireLaCasa, cosaApre } from "./capire-la-casa.js";
import {
  CATEGORIE,
  EVENTI,
  Sentinella,
  URGENZE,
  categoriaDi,
  genereDiElettrodomestico,
  paroleDelCampanello,
  paroleDelFrigoCaldo,
  paroleDellaPappa,
  paroleDellAllarme,
  paroleDellApertura,
  paroleDellArrivo,
  paroleDellInserimento,
  paroleDellIngresso,
  paroleDellUscito,
  paroleDellaPioggia,
  paroleDelleLuci,
  tastiDelCampanello,
  tastiDellApertura,
  tastiDellUscito,
  tastiDelleLuci,
  tastoGuarda,
  eNotte,
} from "./sentinella.js";
import { paroleDellAvviso, tastiDellAvviso } from "./viaggi.js";
import { chiudiLaFoto, chiudiLaSpinta, CONTENUTO_MASSIMO, FOTO_CHIARA_MASSIMA } from "./spinta.js";
import { rimpicciolisci as rimpicciolisciDiCasa } from "./rimpicciolisci.js";
import { vedeQualcosa } from "./plance.js";
import {
  ANTIFURTO,
  percheNoPerLaPlancia,
  planciaDelTelefono,
  quelloCheNonHa,
  sezioneAccesa,
  sezioniSpente,
  laPlanciaHa,
  nominaLEntita,
  vociPerLaPlancia,
} from "./sezioni-della-plancia.js";
import { PROFILO_PRINCIPALE } from "./configurazione.js";
import { conLAreaDelPadre } from "./aree-dei-dispositivi.js";
import { conLaPappa, normalizzaAnimali } from "../plancia/src/core/animali-model.js";
import { ilMeteoLeDa } from "../plancia/src/core/previsioni-che-ci-sono.js";
import { TaccuinoDellEnergia } from "./l-energia-di-casa.js";
import {
  DiarioDellaCasa,
  batterieDiCasa,
  capacitaDellAccumulo,
  consiglioPerDomani,
  daSistemare,
  ilConfronto,
  ilMese,
  inBreve,
  prezziDelleFasce,
  prezzoDiCessione,
  senzaNomiDiPersone,
} from "./la-giornata-di-casa.js";
import { COMPOSITORI, PEZZI_DEL_CICLO, voceDelCiclo } from "./parole-delle-notifiche.js";
import { NotificheDiHomeAssistant } from "./notifiche-di-home-assistant.js";
import { chiaveBuona, Filmati, idBuono } from "./i-filmati.js";
import {
  CHIAVE_ALEXA,
  avvisiDaDire,
  chiamateAlexa,
  daDire,
  echoPerLeNotifiche,
  entitaDegliEcho,
  normalizzaAlexa,
  paroleDaDire,
} from "../plancia/src/core/alexa-annunci.js";
import {
  attesaPerIlVolume,
  fraseDegliEcho,
  messaggioPulito,
  paroleDelMessaggio,
} from "../plancia/src/core/messaggio-di-casa.js";

const MINUTO = 60 * 1000;
/* I messaggi dalla Home, al minuto per chi scrive: abbastanza per una
 * conversazione, troppo pochi per far suonare la casa di continuo. */
const MESSAGGI_AL_MINUTO = 6;
/* Le larghezze chieste per la foto di un movimento, dalla piu' bella alla
 * piu' leggera (vedi `_laFoto`). */
export const LARGHEZZE_DELLA_FOTO = Object.freeze([1280, 640, 320]);
const ORA = 60 * MINUTO;
/* Le automazioni a orario si rileggono una volta al giorno. */
const AUTOMAZIONI_OGNI = 24 * ORA;

/* Quanto vive il riferimento ai tasti di una notifica. Dopo, «Spegni» non
 * spegne piu' niente: la situazione di due ore fa non e' quella di adesso. */
const VITA_DEI_TASTI = 2 * ORA;
const TASTI_TENUTI_AL_PIU = 500;
/* Per quanto «Va bene così» zittisce una notifica dell'assistente su quel
 * telefono: mezza giornata, «fino a domani». «Più tardi» e' un'ora. */
const BASTA_PER = 12 * ORA;

/* Quante notifiche per telefono in un'ora, al massimo. Una casa che ne vuole
 * mandare di piu' ha un sensore impazzito, e trenta notifiche in un'ora sono
 * gia' un telefono da buttare dalla finestra. Le urgenti contano, ma passano
 * sempre (`_cePosto`). */
const PER_TELEFONO_ALL_ORA = 30;

/* I tasti del riepilogo della sera: «Apri la giornata» apre la pagina
 * nell'app, «OK» la chiude. Nessuno dei due comanda niente in casa. */
export const TASTI_DEL_RIEPILOGO = Object.freeze([
  Object.freeze({
    id: "giornata",
    parole: Object.freeze({ it: "Apri la giornata", en: "Open your day" }),
    apre: true,
  }),
  Object.freeze({ id: "ok", parole: Object.freeze({ it: "OK", en: "OK" }) }),
]);

/** La pagina «La tua giornata» dell'app: la chiede un telefono con un utente. */
export const LA_GIORNATA = "ponte/energia/giornata";
/* L'ultima ricarica a casa delle auto, per il costo dei viaggi di GdANav. */
export const LE_RICARICHE_DI_CASA = "ponte/auto/ricariche-di-casa";

/* Quante notifiche personalizzate per casa. */
export const PERSONALIZZATE_AL_PIU = 40;

/* Ogni quanto gira la sentinella lenta, e ogni quanto si chiede la previsione. */
const BATTITO = 30 * 1000;
/* Di notte il «prima» del mini video comincia due minuti prima che la casa
 * conti come addormentata: quattro giri, ben piu' dei quindici secondi che
 * tiene (`_ilMovimentoSiPuoDire`). */
const ANTICIPO_DEL_PRIMA = 2 * 60 * 1000;

/* Gli Echo: lo stesso evento non prima di due minuti — o della pausa che
 * l'evento si porta, se e' piu' lunga — e al piu' venti cose dette in un'ora
 * (`_dilloAdAlexa`). */
const UN_ORA = 60 * 60 * 1000;
const UN_GIORNO = 24 * UN_ORA;
const ALEXA_PAUSA = 2 * 60 * 1000;
const ALEXA_IN_UN_ORA = 20;
const PREVISIONE_OGNI = 15 * MINUTO;
const REGISTRI_OGNI = 6 * ORA;

const ORARIO = /^([01]\d|2[0-3]):([0-5]\d)$/;
const GETTONE_BUONO = /^[A-Za-z0-9_:\-.]{20,4096}$/;
/* La plancia che il telefono dice di avere aperta: un nome di profilo
 * (`configurazione.js`, `PROFILO_BUONO`). */
const PLANCIA_BUONA = /^[a-z0-9][a-z0-9-]{0,63}$/;
const ENTITA_BUONA = /^[a-z_]+\.[a-z0-9_]+$/;
const UTENTE_BUONO = /^[a-f0-9]{32}$/i;

/* Le azioni che un tasto puo' fare. Sono quelle che la sentinella prepara, e
 * nient'altro: un tasto e' una scorciatoia per cose da tutti i giorni, non
 * una porta sul resto di Home Assistant. */
const SERVIZI_DEI_TASTI = new Set([
  "light.turn_off",
  "climate.turn_off",
  "media_player.media_pause",
  "alarm_control_panel.alarm_arm_away",
  "cover.close_cover",
  "cover.open_cover",
  "lock.unlock",
  /* L'assistente al telefono (`l-assistente-al-telefono.js`): chiudere a
   * chiave la serratura rimasta aperta, accendere il clima nella stanza
   * troppo calda, la ventilazione dove l'aria e' pesante. */
  "lock.lock",
  "climate.turn_on",
  "fan.turn_on",
  "button.press",
  /* L'antifurto scattato: spegnere la sirena, disinserire. E l'inserimento
   * su misura (#413) dalla notifica di movimento: i servizi che un tasto su
   * misura sa chiamare (`plancia/src/core/antifurto-su-misura.js`). Il tasto
   * lo prepara il ponte, per quella entita' e basta: il telefono non sceglie
   * ne' il servizio ne' l'entita'. */
  "alarm_control_panel.alarm_disarm",
  "siren.turn_off",
  "switch.turn_off",
  "input_boolean.turn_off",
  "light.turn_on",
  "script.turn_on",
  "scene.turn_on",
  "input_button.press",
  "automation.trigger",
  "switch.turn_on",
  "input_boolean.turn_on",
  "select.select_option",
  "input_select.select_option",
]);

/* ─── Come le vuoi, e ognuna su misura ─────────────────────────────────────
 *
 * «Dai la scelta nelle impostazioni se vedere notifiche semplici o
 * elaborate.» Ogni telefono sceglie per tutte (`stile`), e poi — voce per
 * voce, toccandola nella pagina Notifiche dell'app — su misura (`su`): lo
 * stile di quella sola, quali dispositivi, una soglia, il suono, in che ore,
 * se subito o dentro il riepilogo della sera, e cosa scriverci.
 *
 * Di serie le notifiche sono **semplici**: con le elaborate, sull'iPhone, la
 * foto di una telecamera passa dal centralino (chiusa per quel telefono, e
 * cancellata appena presa — `spinta.js`), e quella strada si apre solo se la
 * sceglie chi tiene il telefono. */

export const STILI = Object.freeze(["semplici", "elaborate"]);
const STILI_DI_UNA = Object.freeze(["come-tutte", "semplice", "elaborata"]);
const SUONI = Object.freeze(["muta", "normale", "suo"]);
const COME = Object.freeze(["subito", "riepilogo"]);
/* Quando dire un movimento: «solo a casa vuota o di notte» e' quello di serie. */
export const QUANDO_IL_MOVIMENTO = Object.freeze([
  "sempre",
  "casa-vuota",
  "notte",
  "casa-vuota-o-notte",
]);

/** Quello che vale per un evento su quel telefono, coi difetti al loro posto. */
export function suDi(impostazioni, tipo) {
  const suo = impostazioni?.su?.[tipo] || {};
  return {
    stile: STILI_DI_UNA.includes(suo.stile) ? suo.stile : "come-tutte",
    quali: Array.isArray(suo.quali) ? suo.quali : [],
    soglia: typeof suo.soglia === "number" && suo.soglia > 0 ? suo.soglia : null,
    suono: SUONI.includes(suo.suono) ? suo.suono : "normale",
    orari:
      suo.orari && ORARIO.test(String(suo.orari.dalle)) && ORARIO.test(String(suo.orari.alle))
        ? suo.orari
        : null,
    come: COME.includes(suo.come) ? suo.come : "subito",
    dentro: Array.isArray(suo.dentro) ? suo.dentro : [...PEZZI_DEL_CICLO],
    quando: QUANDO_IL_MOVIMENTO.includes(suo.quando) ? suo.quando : "casa-vuota-o-notte",
    /* Il mini video del movimento (`i-filmati.js`): spento di serie. */
    video: suo.video === true,
  };
}

/** Lo stile che vale per quell'evento su quel telefono: «semplice» o «elaborata». */
export function stileDi(impostazioni, tipo) {
  const suo = suDi(impostazioni, tipo).stile;
  if (suo === "semplice" || suo === "elaborata") return suo;
  return impostazioni?.stile === "elaborate" ? "elaborata" : "semplice";
}

/* Una voce di `su` come arriva dal telefono, ripulita sopra quella di prima.
 * Un campo che non si capisce resta com'era; `null` toglie la voce. */
function unaVocePulita(detta, prima = {}) {
  const fuori = { ...prima };
  if (STILI_DI_UNA.includes(detta.stile)) fuori.stile = detta.stile;
  if (Array.isArray(detta.quali))
    fuori.quali = [...new Set(detta.quali.filter((una) => ENTITA_BUONA.test(String(una))))].slice(
      0,
      50,
    );
  if (detta.soglia === null) delete fuori.soglia;
  else if (
    Number.isFinite(Number(detta.soglia)) &&
    detta.soglia !== "" &&
    detta.soglia !== undefined
  )
    fuori.soglia = Math.max(0, Math.min(10_000, Number(detta.soglia)));
  if (SUONI.includes(detta.suono)) fuori.suono = detta.suono;
  if (detta.orari === null) delete fuori.orari;
  else if (
    detta.orari &&
    ORARIO.test(String(detta.orari.dalle)) &&
    ORARIO.test(String(detta.orari.alle))
  )
    fuori.orari = { dalle: detta.orari.dalle, alle: detta.orari.alle };
  if (COME.includes(detta.come)) fuori.come = detta.come;
  if (Array.isArray(detta.dentro))
    fuori.dentro = PEZZI_DEL_CICLO.filter((pezzo) => detta.dentro.includes(pezzo));
  if (QUANDO_IL_MOVIMENTO.includes(detta.quando)) fuori.quando = detta.quando;
  if (typeof detta.video === "boolean") fuori.video = detta.video;
  return fuori;
}

/* Se adesso e' dentro le ore scelte per quella voce. Uguali: tutte. */
function dentroLeOre(orari, data) {
  if (!orari) return true;
  const dalle = minutiDi(orari.dalle);
  const alle = minutiDi(orari.alle);
  if (dalle === alle) return true;
  const ora = data.getHours() * 60 + data.getMinutes();
  return dalle < alle ? ora >= dalle && ora < alle : ora >= dalle || ora < alle;
}

/* Le voci che arrivano solo a chi le accende: «Stai entrando» suona a ogni
 * rientro, e la sceglie chi la vuole. Un telefono che non ne ha mai sentito
 * parlare (impostazioni di prima) la tiene spenta. */
export const SPENTE_DI_SERIE = Object.freeze(["ingresso"]);

export function impostazioniDiSerie() {
  return {
    acceso: true,
    eventi: Object.fromEntries(EVENTI.map((uno) => [uno, !SPENTE_DI_SERIE.includes(uno)])),
    /* Le persone di cui dire arrivi e uscite: nessuna, finche' non si sceglie. */
    persone: [],
    /* «Solo gli importanti» o «tutti», per l'assistente. */
    assistente: "importanti",
    riepilogo: "20:30",
    silenzio: { acceso: true, dalle: "23:00", alle: "07:00" },
    soloFuori: false,
    lingua: "it",
    stile: "semplici",
    su: {},
    /* Il numero da chiamare dalla notifica dell'antifurto scattato: la
     * vigilanza, un vicino. Vuoto, il tasto non c'e'. E' di questo telefono:
     * ognuno chiama chi vuole lui. */
    chiama: "",
  };
}

/* Un numero di telefono come lo si scrive: cifre, al massimo un «+» davanti,
 * e gli spazi o i trattini che uno ci mette per leggerlo. Si tiene senza. */
export function numeroPulito(valore) {
  const scritto = String(valore ?? "").trim();
  if (!/^\+?[0-9][0-9 ()./-]{1,24}$/.test(scritto)) return "";
  const pulito = scritto.replace(/[ ()./-]/g, "");
  return /^\+?[0-9]{3,16}$/.test(pulito) ? pulito : "";
}

/* I tasti di una notifica per un telefono: quelli dell'evento, e per
 * l'antifurto scattato «Chiama» al numero che quel telefono ha scelto. I tasti
 * sono tre al massimo: «Chiama» prende il posto di «Guarda», che e' anche il
 * tocco sulla notifica. Il numero va nella busta, chiusa per quel telefono:
 * a chiamare e' il telefono, la casa non chiama nessuno. */
export function tastiDelTelefono(evento, chiama = "") {
  const tasti = (evento?.azioni || []).slice(0, 3);
  const numero = numeroPulito(chiama);
  if (evento?.tipo !== "antifurto" || !numero) return tasti;
  const senzaGuarda = tasti.filter((uno) => uno.id !== "guarda").slice(0, 2);
  return [
    ...senzaGuarda,
    { id: "chiama", parole: { it: "Chiama", en: "Call" }, apre: true, numero },
  ];
}

/* Le impostazioni come arrivano dal telefono, ripulite: quello che non si
 * capisce resta com'era. */
export function impostazioniPulite(dette, prima = impostazioniDiSerie()) {
  const base = { ...impostazioniDiSerie(), ...prima };
  const nuove = {
    ...base,
    eventi: { ...base.eventi },
    silenzio: { ...base.silenzio },
    su: base.su && typeof base.su === "object" && !Array.isArray(base.su) ? { ...base.su } : {},
  };
  if (!STILI.includes(nuove.stile)) nuove.stile = "semplici";
  if (!dette || typeof dette !== "object") return nuove;
  if (STILI.includes(dette.stile)) nuove.stile = dette.stile;
  if (dette.su && typeof dette.su === "object" && !Array.isArray(dette.su)) {
    for (const [tipo, voce] of Object.entries(dette.su)) {
      if (!EVENTI.includes(tipo)) continue;
      if (voce === null) delete nuove.su[tipo];
      else if (voce && typeof voce === "object")
        nuove.su[tipo] = unaVocePulita(voce, nuove.su[tipo] || {});
    }
  }
  if (typeof dette.acceso === "boolean") nuove.acceso = dette.acceso;
  if (dette.eventi && typeof dette.eventi === "object") {
    for (const uno of EVENTI)
      if (typeof dette.eventi[uno] === "boolean") nuove.eventi[uno] = dette.eventi[uno];
  }
  if (Array.isArray(dette.persone))
    nuove.persone = [
      ...new Set(
        dette.persone.filter(
          (una) => typeof una === "string" && /^(person|device_tracker)\.[a-z0-9_]+$/.test(una),
        ),
      ),
    ].slice(0, 30);
  if (dette.assistente === "importanti" || dette.assistente === "tutti")
    nuove.assistente = dette.assistente;
  if (typeof dette.riepilogo === "string" && ORARIO.test(dette.riepilogo))
    nuove.riepilogo = dette.riepilogo;
  if (dette.silenzio && typeof dette.silenzio === "object") {
    if (typeof dette.silenzio.acceso === "boolean") nuove.silenzio.acceso = dette.silenzio.acceso;
    if (ORARIO.test(String(dette.silenzio.dalle))) nuove.silenzio.dalle = dette.silenzio.dalle;
    if (ORARIO.test(String(dette.silenzio.alle))) nuove.silenzio.alle = dette.silenzio.alle;
  }
  if (typeof dette.soloFuori === "boolean") nuove.soloFuori = dette.soloFuori;
  if (dette.lingua === "it" || dette.lingua === "en") nuove.lingua = dette.lingua;
  if (typeof dette.chiama === "string") nuove.chiama = numeroPulito(dette.chiama);
  return nuove;
}

const minutiDi = (orario) => {
  const [, ore, minuti] = ORARIO.exec(orario) || [null, "0", "0"];
  return Number(ore) * 60 + Number(minuti);
};

/* Se adesso e' dentro le ore di silenzio. Le ore possono passare la
 * mezzanotte (dalle 23 alle 7), e uguali vuol dire nessuna ora. */
export function inSilenzio(impostazioni, data) {
  const silenzio = impostazioni?.silenzio;
  if (!silenzio?.acceso) return false;
  const dalle = minutiDi(silenzio.dalle);
  const alle = minutiDi(silenzio.alle);
  if (dalle === alle) return false;
  const ora = data.getHours() * 60 + data.getMinutes();
  return dalle < alle ? ora >= dalle && ora < alle : ora >= dalle || ora < alle;
}

/* Le categorie che le ore di silenzio non fermano: tutto quello che e'
 * sicurezza. Le altre (casa, persone, assistente, riepilogo...) aspettano. */
export const PASSANO_IL_SILENZIO = new Set(["urgenti", "sicurezza"]);

/* Se un telefono ha scelto questa voce, com'e' scritta nella pagina
 * Notifiche dell'app: l'interruttore della voce, le persone di cui dire chi
 * arriva, quando dire un movimento, i dispositivi e la soglia su misura.
 * Non le ore (il silenzio, «in che ore») ne' dove sta chi tiene il telefono:
 * quelle sono del telefono, e gli Echo hanno il loro silenzio. La usano i
 * telefoni e gli Echo (`_qualcunoLaVuole`). */
export function vuoleLaVoce(imp, evento) {
  /* Le batterie da cambiare passano anche col riepilogo spento. */
  if (imp.eventi?.[evento.tipo] === false && !evento.sempre) return false;
  if (SPENTE_DI_SERIE.includes(evento.tipo) && imp.eventi?.[evento.tipo] !== true) return false;
  if (evento.tipo === "suggerimenti" && imp.assistente === "importanti" && !evento.importante)
    return false;
  if (
    evento.tipo === "arrivi" &&
    ![evento.persona, evento.entita].some((uno) => uno && imp.persone?.includes(uno))
  )
    return false;
  /* Su misura, voce per voce. */
  const su = suDi(imp, evento.tipo);
  if (su.quali.length && ![evento.entita, evento.camera].some((uno) => su.quali.includes(uno)))
    return false;
  if (evento.tipo === "movimento" && evento.perche) {
    const vuole = {
      sempre: true,
      "casa-vuota": evento.perche === "casa-vuota",
      notte: evento.perche === "notte",
      "casa-vuota-o-notte": evento.perche !== "giorno",
    }[su.quando];
    if (!vuole) return false;
  }
  if (
    evento.tipo === "elettrodomestici" &&
    su.soglia !== null &&
    typeof evento.misura?.euro === "number" &&
    evento.misura.euro < su.soglia
  )
    return false;
  return true;
}

/* ─── Cosa arriva in Base ──────────────────────────────────────────────────
 *
 * «Le notifiche sono solo per i Premium, non per tutti.» In GdAHome Base al
 * telefono arrivano solo gli avvisi di sicurezza: fumo, gas, allagamento e
 * monossido (`allarmi`, che sono solo quelli: `ALLARMI` in `sentinella.js`),
 * l'antifurto scattato e il campanello. E la prova, per vedere che arrivano.
 * Tutto il resto — movimento, arrivi e uscite, elettrodomestici, clima,
 * batterie, blackout, assistente, riepilogo, i messaggi dalla Home, le
 * automazioni di Home Assistant, le personalizzate, «aggiorna l'app» — e' di
 * Premium. I viaggi pianificati hanno il Premium loro, quello di GdANav
 * (`viaggi`: `viaggi.js`, `sbloccato`), che gdahome Premium comprende.
 *
 * Dal campo, in una casa Base: «Movimento · Balcone — casa vuota · tocca per
 * vedere». La regola sta qui, e la usa `consegna` prima di ogni telefono:
 * nessuna strada ci passa attorno. Gli Echo restano come sono: non sono il
 * telefono. */
export const AVVISI_DI_SICUREZZA = Object.freeze(["antifurto", "allarmi", "campanello"]);

export function arrivaInBase(evento, { viaggi = false } = {}) {
  /* Una prova vale quanto la notifica che imita; quella di sempre, che non
   * imita niente, arriva: e' come si vede che gli avvisi arrivano. */
  const prova = evento?.tipo === "prova";
  const tipo = prova ? evento.imita : evento?.tipo;
  if (prova && !tipo) return true;
  return AVVISI_DI_SICUREZZA.includes(tipo) || (viaggi === true && tipo === "viaggi");
}

/* Una notifica personalizzata come arriva dal telefono, ripulita. `null` se
 * non sta in piedi. */
export function personalizzataPulita(detta) {
  if (!detta || typeof detta !== "object") return null;
  const entita = String(detta.entita || "").trim();
  if (!ENTITA_BUONA.test(entita)) return null;
  if (!["sopra", "sotto", "uguale", "diverso"].includes(detta.condizione)) return null;
  const titolo = String(detta.titolo || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  if (!titolo) return null;
  const minuti = (valore, tetto) => Math.max(0, Math.min(tetto, Math.round(Number(valore) || 0)));
  return {
    id: /^p_[a-f0-9]{12}$/.test(String(detta.id || ""))
      ? detta.id
      : `p_${randomBytes(6).toString("hex")}`,
    attiva: detta.attiva !== false,
    entita,
    condizione: detta.condizione,
    valore: String(detta.valore ?? "").slice(0, 60),
    per: minuti(detta.per, 24 * 60),
    titolo,
    testo: String(detta.testo || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120),
    conValore: detta.conValore !== false,
    urgenza: URGENZE.includes(detta.urgenza) ? detta.urgenza : "normale",
    chi: Array.isArray(detta.chi)
      ? [...new Set(detta.chi.filter((uno) => UTENTE_BUONO.test(String(uno))))].slice(0, 20)
      : [],
    nonRipetere: minuti(detta.nonRipetere ?? 60, 7 * 24 * 60),
  };
}

/* ─── Dove porta il tocco ─────────────────────────────────────────────────
 *
 * «Queste cose che escono in basso non mi piacciono proprio.» Toccata, una
 * notifica porta dove sta la cosa di cui parla: l'antifurto nella pagina
 * Sicurezza, una porta nei Varchi, il movimento alla sua telecamera. Lo dice
 * la casa, dentro la busta (`apri: {sezione, entita}`): sul centralino non
 * passa niente di nuovo che si legga. Le sezioni sono parole dell'app, non
 * linguette della plancia: e' l'app che sa come ci si arriva
 * (`app/lib/notifiche/dove_apre.dart`). */
const SEZIONE_DI = Object.freeze({
  antifurto: "sicurezza",
  ingresso: "sicurezza",
  allarmi: "sicurezza",
  inserimenti: "sicurezza",
  uscito: "sicurezza",
  aperture: "varchi",
  movimento: "telecamera",
  campanello: "telecamera",
  elettrodomestici: "elettrodomestici",
  frigo: "sensore",
  animali: "animali",
  personalizzata: "sensore",
  pioggia: "meteo",
  arrivi: "persone",
  suggerimenti: "assistente",
  riepilogo: "giornata",
  blackout: "energia",
  viaggi: "viaggi",
  ha_notify: "plancia",
  /* «Aggiorna l'app»: il tocco apre il negozio (`ultime-dell-app.js`). */
  aggiorna_app: "negozio",
});

/** Dove porta il tocco su questa notifica, per chi la riceve. `camera` e'
 * quella che a lui si mostra (o `null`): una telecamera che non vede non
 * entra nemmeno qui. */
export function doveApre(evento, camera = null) {
  let sezione = SEZIONE_DI[evento?.tipo];
  if (!sezione) return null;
  if (sezione === "telecamera") {
    if (camera) return { sezione, entita: camera };
    sezione = "sicurezza";
  }
  const entita = String(evento.entita || "");
  return ENTITA_BUONA.test(entita) && !entita.startsWith("person.")
    ? { sezione, entita }
    : { sezione };
}

export class Notifiche {
  constructor({
    cartella = "/data",
    dispositivi,
    utenti = null,
    casa = null,
    commissioni = null,
    plance = null,
    registri = null,
    /* Chi porta la busta al centralino: `{spingi({telefono, gettone, busta,
     * urgente, aspetta}) → bool, diIGettoni(elenco)}`. Lo mette `index.js` (la
     * chiamata); senza, le notifiche si preparano e non partono. */
    postino = null,
    registro = null,
    /* La configurazione della plancia (`configurazione.js`): le fasce, le
     * caselle dell'energia, gli UPS, l'antifurto su misura. Senza, le regole
     * che ne hanno bisogno tacciono. */
    configurazione = null,
    /* Le licenze (`licenze.js`): le elaborate, la foto, il riepilogo della
     * sera e «La tua giornata» sono di gdahome Premium. Senza — nelle prove
     * — vale come con le licenze spente: tutto acceso. */
    licenze = null,
    /* Chi rimpicciolisce una foto troppo grande (`rimpicciolisci.js`): nelle
     * prove se ne mette una finta. */
    rimpicciolisci = rimpicciolisciDiCasa,
    /* I mini video del movimento (`i-filmati.js`): nelle prove se ne mette
     * uno finto. */
    filmati = null,
    adesso = () => Date.now(),
  } = {}) {
    this.rimpicciolisci = rimpicciolisci;
    this.filmati =
      filmati ??
      new Filmati({
        cartella: cartella || "/data",
        casa,
        registro,
        adesso,
        rimpicciolisci,
        statoDi: (camera) => this.sentinella?.stati?.get?.(camera) ?? null,
      });
    this.configurazione = configurazione;
    this.licenze = licenze;
    this.dispositivi = dispositivi;
    this.utenti = utenti;
    this.casa = casa;
    this.commissioni = commissioni;
    this.plance = plance;
    this.registri = registri;
    this.postino = postino;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {}, debug() {} };
    this.adesso = adesso;
    this.archivio = new Archivio(
      join(cartella, "notifiche.json"),
      { telefoni: {}, personalizzate: [] },
      { modo: 0o600 },
    );
    if (!this.archivio.dati.telefoni || typeof this.archivio.dati.telefoni !== "object")
      this.archivio.dati.telefoni = {};
    if (!Array.isArray(this.archivio.dati.personalizzate)) this.archivio.dati.personalizzate = [];
    this.sentinella = new Sentinella({
      adesso,
      registro: this.registro,
      capire: new CapireLaCasa({ cartella, adesso }),
      quando: (evento) => {
        try {
          this.diario.evento(evento);
        } catch (_errore) {
          /* Il diario non ferma una notifica. */
        }
        void this.consegna(evento);
      },
    });
    this.sentinella.personalizzate = this.archivio.dati.personalizzate;
    this.sentinella.valori = () => this._valori();
    /* Il taccuino dell'energia: i conti dei cicli e della giornata. */
    this.sentinella.taccuino = new TaccuinoDellEnergia({
      cartella: cartella || "",
      adesso,
      registro: this.registro,
    });
    /* Il diario della casa: il clima, il riscaldamento, il solare termico,
     * l'auto, l'acqua e quello che e' successo, per «La tua giornata». */
    this.diario = new DiarioDellaCasa({
      cartella: cartella || "",
      adesso,
      registro: this.registro,
    });
    /** Le righe che un telefono ha voluto «nel riepilogo della sera»: il
     * titolo, e l'evento per mandarlo da solo se il Premium finisce prima
     * della sera. */
    this._inCoda = new Map();
    /** Le notifiche che aspettano la loro soglia (il blackout «oltre N minuti»). */
    this._attese = [];
    /** L'ultima foto chiesta a ogni telefecamera: una al minuto, non di piu'. */
    this._fotoDi = new Map();
    this._domani = null;
    this._automazioniIl = 0;
    /** I tasti delle notifiche mandate: id → {telefono, azioni, scade}. */
    this._tasti = new Map();
    /** Quando si e' detto cosa, e a chi: `telefono|chiave` → ora. */
    this._detto = new Map();
    /** Gli eventi rimandati con «Più tardi»: `telefono|chiave` → fino a. */
    this._rimandati = new Map();
    /** Quante notifiche per telefono nell'ultima ora. */
    this._conti = new Map();
    /* I messaggi dalla Home per chi scrive, nell'ultimo minuto. */
    this._messaggiDi = new Map();
    this._riepilogoDel = new Map();
    this._firmaDeiGettoni = "";
    this._giro = null;
    this._disdici = null;
    this._previsioneIl = 0;
    this._registriIl = 0;
    /** Le notifiche che le automazioni di Home Assistant mandano ai telefoni,
     * anche qui (`notifiche-di-home-assistant.js`). */
    this.daHomeAssistant = new NotificheDiHomeAssistant({
      notifiche: this,
      registro: this.registro,
      adesso,
    });
  }

  /* ─── Premium ──────────────────────────────────────────────────────────
   *
   * Lo decide il ponte, con lo stesso criterio delle automazioni
   * (`automazioni.js`, `sbloccato`): gdahome Premium, o le licenze spente.
   *
   *  - Base: al telefono arrivano **solo gli avvisi di sicurezza** — fumo,
   *    gas, allagamento, monossido, antifurto scattato, campanello — e la
   *    prova (`arrivaInBase`). Semplici, senza foto della telecamera. Niente
   *    riepilogo della sera, e la pagina «La tua giornata» risponde
   *    `premium-richiesto`. Le righe che un telefono aveva messo «nel
   *    riepilogo» non partono: non sono avvisi di sicurezza.
   *  - Premium: tutte, come le sceglie il telefono.
   *
   * Si guarda a ogni notifica: quando il Premium scade si torna da soli ai
   * soli avvisi di sicurezza, e le impostazioni del telefono restano
   * com'erano per quando torna. */
  get premium() {
    try {
      if (!this.licenze?.attive) return true;
      return this.licenze.premium === true;
    } catch (_errore) {
      return false;
    }
  }

  /* Se il pianificatore dei viaggi avvisa: lo stesso criterio di
   * `Viaggi.sbloccato` — gdanav Premium (che gdahome Premium comprende), o
   * le licenze spente. */
  get _viaggiSbloccati() {
    try {
      if (!this.licenze?.attive) return true;
      return this.licenze.gdanav === true;
    } catch (_errore) {
      return false;
    }
  }

  /* La configurazione della plancia principale, come la tengono i
   * dispositivi. */
  _valori() {
    try {
      if (this.configurazione?.valori) return this.configurazione.valori(PROFILO_PRINCIPALE);
      return this.configurazione?.leggi?.(PROFILO_PRINCIPALE)?.snapshot?.values || {};
    } catch (_errore) {
      return {};
    }
  }

  /* ─── Accendere e spegnere ─────────────────────────────────────────── */

  /* Guarda la casa: tutti gli stati, poi i cambi. Se il filo con Home
   * Assistant cade, ci si riabbona da soli al giro dopo. */
  async parti() {
    this.sincronizza();
    if (!this._giro) {
      this._giro = setInterval(() => void this._battito(), BATTITO);
      this._giro.unref?.();
    }
    await this._abbonati();
    this.daHomeAssistant.parti();
  }

  async _abbonati() {
    if (!this.casa || this._disdici || this._abbonando) return;
    this._abbonando = true;
    try {
      const stati = await this.casa.chiedi({ type: "get_states" });
      this.sentinella.carica(stati);
      this._disdici = await this.casa.ascolta(
        "state_changed",
        (evento) => {
          const dati = evento?.data;
          if (!dati?.entity_id) return;
          this.sentinella.cambia(dati.entity_id, dati.new_state, dati.old_state);
          try {
            this.diario.cambia(
              dati.entity_id,
              dati.new_state,
              dati.old_state,
              this.sentinella.stati,
            );
          } catch (errore) {
            this.registro.debug?.(`il diario della casa: ${errore?.message || errore}`);
          }
        },
        {
          onCaduto: () => {
            this._disdici = null;
          },
        },
      );
      void this._iRegistri();
    } catch (errore) {
      this.registro.debug?.(`le notifiche non vedono ancora la casa: ${errore?.message || errore}`);
    } finally {
      this._abbonando = false;
    }
  }

  async _iRegistri() {
    if (!this.registri) return;
    this._registriIl = this.adesso();
    try {
      const { di, nomi, modelli } = await this.registri.leMappe();
      this.sentinella.dispositivoDi = di || {};
      this.sentinella.nomiDeiDispositivi = nomi || {};
      this.sentinella.modelliDeiDispositivi = modelli || {};
    } catch (_errore) {
      /* Senza registri la telecamera si cerca per nome. */
    }
    await this._lAnagrafe();
    if (this.adesso() - this._automazioniIl >= AUTOMAZIONI_OGNI) await this._leAutomazioni();
  }

  /* «Cosa c'e' in casa», dal config: quello che l'assistente ha capito, e le
   * correzioni di chi amministra. Solo nomi e generi, niente stati. */
  casaCapita(detto) {
    const id = detto?.id ?? null;
    const capire = this.sentinella.capire;
    const si = (result) => ({ id, type: "result", success: true, result });
    if (detto?.type === "ponte/casa-capita/elenco") {
      const nome = (stato, entita) =>
        String(stato?.attributes?.friendly_name || entita).slice(0, 60);
      return si({ cose: capire.elenco(this.sentinella.stati, nome) });
    }
    if (detto?.type === "ponte/casa-capita/scegli") {
      if (!capire.scegli(String(detto.entita || ""), String(detto.scelta || "")))
        return {
          id,
          type: "result",
          success: false,
          error: { code: "invalid", message: "scelta non valida" },
        };
      capire.scrivi();
      return si({ fatto: true });
    }
    return {
      id,
      type: "result",
      success: false,
      error: { code: "unknown_command", message: `non conosco ${detto?.type}` },
    };
  }

  /* Quello che Home Assistant sa delle cose, per l'assistente: l'area dove
   * stanno, la marca e il modello del dispositivo. Una luce nell'area
   * «Giardino» e' esterna, una porta nell'area «Bagno» e' interna. Solo
   * nomi, e restano qui (`capire-la-casa.js`). */
  async _lAnagrafe() {
    try {
      const { dispositivi, entita } = await this.registri.chiedi();
      const aree = await this.casa?.chiedi({ type: "config/area_registry/list" }).catch(() => []);
      const nomeDellArea = new Map(
        (Array.isArray(aree) ? aree : []).map((a) => [a?.area_id, String(a?.name || "")]),
      );
      const dispositivo = new Map(conLAreaDelPadre(dispositivi).map((d) => [d?.id, d]));
      const descrizioni = {};
      /* L'area di ogni entita' — la sua, o quella del suo dispositivo — per
       * l'assistente al telefono: la finestra e il clima della stessa stanza.
       * E quelle che non contano fra i dispositivi muti: nascoste,
       * disattivate, di diagnostica o di configurazione. */
      const areaDi = new Map();
      const daNonContare = new Set();
      const diagnostiche = new Set();
      for (const voce of Array.isArray(entita) ? entita : []) {
        const id = voce?.entity_id;
        if (typeof id !== "string") continue;
        const suo = dispositivo.get(voce?.device_id);
        const area = String(nomeDellArea.get(voce?.area_id || suo?.area_id) || "").trim();
        if (area) areaDi.set(id, area.slice(0, 60));
        if (voce?.hidden_by || voce?.disabled_by || voce?.entity_category) daNonContare.add(id);
        if (voce?.entity_category) diagnostiche.add(id);
        if (!/^(light|switch|binary_sensor|cover)\./.test(id)) continue;
        const pezzi = [area, suo?.manufacturer, suo?.model, suo?.name_by_user || suo?.name]
          .map((p) => String(p || "").trim())
          .filter(Boolean);
        if (pezzi.length) descrizioni[id] = pezzi.join(" · ").slice(0, 160);
      }
      this.sentinella.capire.descrivi(descrizioni);
      this.sentinella.aree = areaDi;
      this.sentinella.daNonContare = daNonContare;
      this.sentinella.diagnostiche = diagnostiche;
    } catch (_errore) {
      /* Senza anagrafe l'assistente guarda i nomi, come prima. */
    }
  }

  /* Le luci che un'automazione a orario accende o spegne da se' (all'ora,
   * al tramonto, a intervalli): sono a orario, e l'assistente non le propone.
   * Una volta al giorno: le automazioni cambiano di rado. */
  async _leAutomazioni() {
    this._automazioniIl = this.adesso();
    if (!this.casa) return;
    const gestite = new Set();
    const automazioni = [...this.sentinella.stati.keys()]
      .filter((id) => id.startsWith("automation."))
      .slice(0, 200);
    for (const id of automazioni) {
      try {
        const risposta = await this.casa.chiedi({ type: "automation/config", entity_id: id });
        const config = risposta?.config || risposta || {};
        const scatti = [].concat(config.triggers || config.trigger || []);
        const aOrario = scatti.some((s) =>
          ["time", "sun", "time_pattern"].includes(String(s?.trigger || s?.platform || "")),
        );
        if (!aOrario) continue;
        const azioni = JSON.stringify(config.actions || config.action || []);
        for (const entita of azioni.match(/\b(light|switch)\.[a-z0-9_]+/g) || [])
          gestite.add(entita);
      } catch (_errore) {
        /* Un'automazione che non si legge non ferma le altre. */
      }
    }
    this.sentinella.capire.gestiteDaAutomazioni([...gestite]);
  }

  /* Il diario della casa, a ogni battito: con le potenze che la sentinella
   * ha appena letto, per dividere la ricarica dell'auto fra sole e rete. */
  _campionaIlDiario() {
    try {
      const valori = this._valori();
      this.diario.campiona({
        stati: this.sentinella.stati,
        valori,
        energia: this.sentinella._ultimeLetture ?? null,
        prezzo: (istante) => this.sentinella.prezzo(istante, valori),
      });
    } catch (errore) {
      this.registro.errore?.(`il diario della casa: ${errore?.message || errore}`);
    }
  }

  ferma() {
    this.daHomeAssistant?.ferma();
    this.filmati?.ferma?.();
    this.diario?.scrivi?.();
    clearInterval(this._giro);
    this._giro = null;
    const disdici = this._disdici;
    this._disdici = null;
    void disdici?.();
  }

  /* Le persone scelte su ogni telefono per gli arrivi, rimesse in pari con
   * quelle di adesso. «Non mi da' piu' le notifiche quando lei esce o
   * rientra»: Home Assistant aveva rinominato la sua `person.*`
   * (`person.giulia` → `person.giulia_2`), e la scelta salvata non era piu'
   * di nessuno. Quella che si ritrova si riscrive; quella che non c'e' piu'
   * si dice una volta nel registro, e resta scritta: puo' tornare. */
  _lePersoneScelte() {
    if (!this.sentinella.lePersone().length) return;
    this._personeSparite ??= new Set();
    let cambiate = false;
    for (const [telefono, voce] of Object.entries(this.archivio.dati.telefoni)) {
      const scelte = voce?.impostazioni?.persone;
      if (!Array.isArray(scelte) || !scelte.length) continue;
      const nuove = scelte.map((una) => {
        const adesso = this.sentinella.laPersonaPer(una);
        if (adesso) return adesso;
        if (!this._personeSparite.has(una)) {
          this._personeSparite.add(una);
          this.registro.attenzione(
            `la persona ${una} scelta per arrivi e uscite su un telefono non c'e' piu' in Home Assistant: quel telefono non sapra' quando arriva o esce`,
          );
        }
        return una;
      });
      const pulite = [...new Set(nuove)];
      if (pulite.join("|") === scelte.join("|")) continue;
      for (const [prima, dopo] of scelte.map((una, i) => [una, nuove[i]]))
        if (prima !== dopo)
          this.registro.info(`arrivi e uscite: ${prima} adesso e' ${dopo} (${telefono})`);
      voce.impostazioni.persone = pulite;
      cambiate = true;
    }
    if (cambiate) this.archivio.salva();
  }

  async _battito() {
    if (!this._disdici) await this._abbonati();
    this.sentinella.movimentoSempre = Object.values(this.archivio.dati.telefoni).some(
      (voce) => suDi(impostazioniPulite(voce?.impostazioni), "movimento").quando === "sempre",
    );
    void this._leTelecamereDaTenere();
    this._lePersoneScelte();
    this.sentinella.battito();
    await this._gliAvvisiDiAlexa();
    this._campionaIlDiario();
    await this._leAttese();
    this.sincronizza();
    await this._riepiloghi();
    if (this.adesso() - this._previsioneIl >= PREVISIONE_OGNI) await this._previsione();
    if (this.adesso() - this._registriIl >= REGISTRI_OGNI) void this._iRegistri();
    this._pulisci();
  }

  /* Se almeno un telefono ha acceso il mini video del movimento. */
  _qualcunoVuoleIlVideo() {
    return (this.dispositivi?.elenco?.() || []).some((dispositivo) => {
      const voce = this.archivio.dati.telefoni[dispositivo.id];
      if (!voce?.gettone) return false;
      const imp = impostazioniPulite(voce.impostazioni);
      return imp.acceso && imp.eventi?.movimento !== false && suDi(imp, "movimento").video;
    });
  }

  /* Se una notifica del movimento adesso potrebbe partire: la casa vuota, la
   * notte, o qualcuno che lo vuole sempre (le stesse strade di
   * `sentinella.js`). Fuori da quelle il «prima» del mini video non serve a
   * nessuno, e tenerlo voleva dire due istantanee al secondo per telecamera,
   * giorno e notte: «abbiamo un utilizzo mostruoso di cpu». Il giro e' ogni
   * mezzo minuto: il «prima» si riprende entro poco da quando la casa si
   * svuota o scende la notte; un movimento in quel mezzo minuto ha comunque
   * il suo «dopo».
   *
   * Di notte il movimento si dice solo quando sveglia la casa che dormiva —
   * niente luci e niente movimento da venti minuti (`_dormivaPrima`). «Vedi
   * se possiamo migliorare ancora cpu»: dalle 22 fino a quando la casa va a
   * dormire, e per venti minuti dopo ogni volta che qualcuno si alza, il
   * ponte chiedeva un'istantanea al secondo a ogni telecamera per un video
   * che non poteva partire. Ogni istantanea passa dal Supervisor, da Home
   * Assistant e da Frigate. Adesso si comincia `ANTICIPO_DEL_PRIMA` prima
   * che la casa conti come addormentata: il «prima» c'e' gia' quando arriva
   * il movimento che la sveglia. */
  _ilMovimentoSiPuoDire() {
    if (this.sentinella?.movimentoSempre) return true;
    try {
      if (this.sentinella?.casaVuota?.() === true) return true;
    } catch (_errore) {
      return true;
    }
    const ora = this.adesso();
    if (!eNotte(new Date(ora))) return false;
    try {
      return this.sentinella?.staPerDormire?.(ora, ANTICIPO_DEL_PRIMA) !== false;
    } catch (_errore) {
      return true;
    }
  }

  /* Le telecamere da tenere in memoria per il mini video: quelle di chi ha
   * acceso l'opzione nella notifica del movimento, fra quelle che il suo
   * utente puo' vedere — le scelte, o tutte se non ne ha scelta nessuna. Con
   * l'opzione spenta da tutti, o senza Premium, nessuna. */
  async _leTelecamereDaTenere() {
    if (!this.filmati?.sorveglia) return;
    const volute = new Set();
    if (this.premium && this._ilMovimentoSiPuoDire()) {
      /* Solo le telecamere vicine a un sensore di movimento: le altre un
       * mini video non lo avranno mai (`telecamereDelMovimento`). */
      const delMovimento = this.sentinella?.telecamereDelMovimento?.() ?? null;
      const tutte = [...(this.sentinella?.stati?.keys?.() || [])].filter(
        (id) => id.startsWith("camera.") && (!delMovimento || delMovimento.has(id)),
      );
      let chiCe = null;
      for (const dispositivo of this.dispositivi?.elenco?.() || []) {
        const voce = this.archivio.dati.telefoni[dispositivo.id];
        if (!voce?.gettone || !dispositivo.utente) continue;
        const imp = impostazioniPulite(voce.impostazioni);
        const su = suDi(imp, "movimento");
        if (!imp.acceso || imp.eventi?.movimento === false || !su.video) continue;
        chiCe ??= (await this._chiCe()) || [];
        const chi = chiCe.find((uno) => uno.id === dispositivo.utente);
        if (!chi || chi.attivo === false) continue;
        const amministra = chi.amministratore === true;
        const scelte = su.quali.filter((id) => id.startsWith("camera."));
        for (const camera of scelte.length ? scelte : tutte)
          if (
            (!delMovimento || delMovimento.has(camera)) &&
            this._vedeLaTelecamera(dispositivo.utente, amministra, camera)
          )
            volute.add(camera);
      }
    }
    this.filmati.sorveglia(volute);
  }

  /* Il meteo di casa che da' le previsioni ora per ora. A uno che da' solo i
   * giorni l'«hourly» e' un errore, e Home Assistant lo scrive nel suo
   * registro a ogni domanda (verificato con la 2026.12.2): si salta. */
  _meteoOrario() {
    for (const [id, stato] of this.sentinella.stati) {
      if (id.startsWith("weather.") && ilMeteoLeDa(stato, "hourly")) return id;
    }
    return "";
  }

  /* La previsione oraria, per «tra mezz'ora piove». Solo se c'e' una finestra
   * aperta: altrimenti non c'e' niente da dire, e non si chiede. */
  async _previsione() {
    this._previsioneIl = this.adesso();
    if (!this.casa || !this.sentinella._finestreAperte().length) return;
    const tempo = this._meteoOrario();
    if (!tempo) return;
    try {
      const risposta = await this.casa.chiedi({
        type: "execute_script",
        sequence: [
          {
            service: "weather.get_forecasts",
            data: { type: "hourly" },
            target: { entity_id: tempo },
            response_variable: "previsione",
          },
          { stop: "fatto", response_variable: "previsione" },
        ],
      });
      const elenco = risposta?.response?.[tempo]?.forecast;
      this.sentinella.previsione(tempo, elenco);
    } catch (_errore) {
      /* Una previsione che non c'e' non e' un guasto. */
    }
  }

  /* Il riepilogo della sera: ogni telefono alla sua ora, con la giornata
   * della casa, il meteo di domani e le notifiche che ha voluto lasciare per
   * la sera. */
  async _riepiloghi() {
    /* In Base il riepilogo non c'e', e nemmeno le batterie da cambiare: al
     * telefono arrivano solo gli avvisi di sicurezza (`arrivaInBase`). Le
     * righe messe da parte quando il Premium c'era non partono: nessuna e'
     * un avviso di sicurezza, che non aspetta mai la sera. */
    if (!this.premium) {
      this._inCoda.clear();
      return;
    }
    const ora = new Date(this.adesso());
    const adessoInMinuti = ora.getHours() * 60 + ora.getMinutes();
    const oggi = ora.toDateString();
    let riepilogo;
    let batterie;
    for (const [telefono, voce] of Object.entries(this.archivio.dati.telefoni)) {
      const imp = impostazioniPulite(voce.impostazioni);
      const quando = minutiDi(imp.riepilogo);
      if (adessoInMinuti < quando || adessoInMinuti > quando + 10) continue;
      if (this._riepilogoDel.get(telefono) === oggi) continue;
      this._riepilogoDel.set(telefono, oggi);
      /* Chi il riepilogo l'ha spento le batterie da cambiare le sa lo
       * stesso, alla stessa ora. Chi lo riceve le trova dentro il riepilogo,
       * una volta sola. */
      if (!imp.eventi.riepilogo) {
        if (batterie === undefined) batterie = await this._leBatterieDaCambiare();
        if (batterie)
          await this.consegna({ ...batterie, quando: this.adesso() }, { soloA: telefono });
        continue;
      }
      if (riepilogo === undefined) {
        riepilogo = this.sentinella.riepilogo();
        if (riepilogo) riepilogo.componi.dati.domani = await this._ilTempoDiDomani();
      }
      const inCoda = (this._inCoda.get(telefono) || []).map((riga) => riga.titolo);
      this._inCoda.delete(telefono);
      if (!riepilogo && !inCoda.length) continue;
      const base = riepilogo ?? {
        tipo: "riepilogo",
        urgenza: "bassa",
        chiave: "riepilogo",
        pausa: 12 * ORA,
        componi: { tipo: "riepilogo", dati: { giornata: null } },
        parole: { it: { titolo: "🔋 Riepilogo di stasera", testo: "" } },
      };
      await this.consegna(
        {
          ...base,
          quando: this.adesso(),
          azioni: base.componi.dati.giornata ? TASTI_DEL_RIEPILOGO.map((t) => ({ ...t })) : [],
          componi: { ...base.componi, dati: { ...base.componi.dati, inCoda } },
        },
        { soloA: telefono },
      );
    }
  }

  /* «🔋 Batterie da cambiare»: le batterie scariche dei dispositivi di casa,
   * col nome e la carica. Non quelle dei telefoni e degli orologi, che sono
   * di qualcuno, e nessun nome di persona. `null` se non ce n'e'. */
  async _leBatterieDaCambiare() {
    let elenco = [];
    try {
      elenco = batterieDiCasa(this.sentinella.cosaSistemare().batterie);
    } catch (_errore) {
      elenco = [];
    }
    if (!elenco.length) return null;
    const chiCe = (await this._chiCe()) ?? [];
    const nomi = [
      ...this.sentinella
        .persone()
        .map(([, stato]) => String(stato?.attributes?.friendly_name || "")),
      ...chiCe.map((uno) => String(uno?.nome || "")),
    ].filter(Boolean);
    const righe = senzaNomiDiPersone(
      elenco
        .slice()
        .sort((a, b) => a.carica - b.carica)
        .map((b) => `${b.nome} ${Math.round(b.carica)}%`),
      nomi,
    );
    const mostrate = righe.slice(0, 5);
    const altre = righe.length - mostrate.length;
    const testo = (ancora) => [...mostrate, ...(altre ? [ancora] : [])].join(" · ");
    return {
      tipo: "riepilogo",
      /* Passa anche col riepilogo spento: non e' il riepilogo. In Base no
       * (`arrivaInBase`): non e' un avviso di sicurezza. */
      sempre: true,
      stileDellaVoce: "semplice",
      urgenza: "normale",
      chiave: "batterie-da-cambiare",
      pausa: 20 * ORA,
      parole: {
        it: {
          titolo: "🔋 Batterie da cambiare",
          testo: testo(altre === 1 ? "+1 altra" : `+${altre} altre`),
        },
        en: { titolo: "🔋 Batteries to replace", testo: testo(`+${altre} more`) },
      },
      azioni: [],
    };
  }

  /* Il cielo di domani dalle nove alle cinque, per il consiglio del
   * riepilogo: una volta per sera, dalla previsione oraria di Home Assistant. */
  async _ilTempoDiDomani() {
    const giorno = new Date(this.adesso()).toDateString();
    if (this._domani?.giorno === giorno) return this._domani.dati;
    this._domani = { giorno, dati: null };
    const tempo = this._meteoOrario();
    if (!tempo || !this.casa) return null;
    try {
      const risposta = await this.casa.chiedi({
        type: "execute_script",
        sequence: [
          {
            service: "weather.get_forecasts",
            data: { type: "hourly" },
            target: { entity_id: tempo },
            response_variable: "previsione",
          },
          { stop: "fatto", response_variable: "previsione" },
        ],
      });
      this._domani.dati = cieloDiDomani(risposta?.response?.[tempo]?.forecast, this.adesso());
    } catch (_errore) {
      /* Senza previsione, niente consiglio. */
    }
    return this._domani.dati;
  }

  /* Le notifiche che aspettano la loro soglia: partono se quello che dicono e'
   * ancora vero (la corrente e' ancora via dopo i minuti scelti). */
  async _leAttese() {
    const ora = this.adesso();
    const pronte = this._attese.filter((una) => una.dopo <= ora);
    this._attese = this._attese.filter((una) => una.dopo > ora);
    for (const una of pronte) {
      if (typeof una.evento.ancora === "function" && !una.evento.ancora()) continue;
      await this.consegna({ ...una.evento, attesa: true }, { soloA: una.telefono });
    }
  }

  _pulisci() {
    const ora = this.adesso();
    for (const [id, tasti] of this._tasti) if (tasti.scade <= ora) this._tasti.delete(id);
    for (const [chi, fino] of this._rimandati) if (fino <= ora) this._rimandati.delete(chi);
    for (const [chi, quando] of this._detto) if (ora - quando > 24 * ORA) this._detto.delete(chi);
    for (const [chi, volte] of this._conti) {
      const recenti = volte.filter((una) => ora - una < ORA);
      if (recenti.length) this._conti.set(chi, recenti);
      else this._conti.delete(chi);
    }
  }

  /* ─── I gettoni, e il centralino ───────────────────────────────────── */

  /* I telefoni che hanno un gettone e sono ancora abbinati. Quelli staccati
   * escono da qui, dal disco e dal centralino, al primo giro. */
  _conGettone() {
    const vivi = new Set(this.dispositivi.elenco().map((uno) => uno.id));
    let tolti = 0;
    for (const telefono of Object.keys(this.archivio.dati.telefoni)) {
      if (!vivi.has(telefono)) {
        delete this.archivio.dati.telefoni[telefono];
        tolti += 1;
      }
    }
    if (tolti) this._salva();
    return Object.entries(this.archivio.dati.telefoni)
      .filter(([, voce]) => typeof voce.gettone === "string" && voce.gettone)
      .map(([telefono, voce]) => ({ telefono, gettone: voce.gettone }));
  }

  /* Dice al centralino l'elenco dei gettoni, ma solo se e' cambiato. */
  sincronizza({ sempre = false } = {}) {
    const elenco = this._conGettone();
    const firma = elenco
      .map((uno) => `${uno.telefono}=${uno.gettone}`)
      .sort()
      .join("|");
    if (!sempre && firma === this._firmaDeiGettoni) return;
    this._firmaDeiGettoni = firma;
    this.postino?.diIGettoni?.(elenco);
  }

  /* Il centralino dice che Firebase quel gettone non lo conosce piu': l'app
   * e' stata tolta, o ha un gettone nuovo che non ha ancora detto. */
  gettoneMorto(telefono) {
    const voce = this.archivio.dati.telefoni[telefono];
    if (!voce?.gettone) return;
    voce.gettone = "";
    this._salva();
    this.sincronizza();
    this.registro.info(`un telefono non riceve piu' le notifiche: Firebase non lo conosce`);
  }

  _salva() {
    try {
      this.archivio.salva();
    } catch (errore) {
      this.registro.errore(`le notifiche non si salvano: ${errore?.message || errore}`);
    }
  }

  impostazioniDi(telefono) {
    return impostazioniPulite(this.archivio.dati.telefoni[telefono]?.impostazioni);
  }

  /* ─── Consegnare ───────────────────────────────────────────────────── */

  async _chiCe() {
    if (!this.utenti) return null;
    try {
      return await this.utenti.elenco();
    } catch (_errore) {
      return null;
    }
  }

  /* Se a questo utente quella telecamera si mostra: le stesse regole della
   * plancia (`commissioni.js`, `telecamereChiuse`). */
  _vedeLaTelecamera(utente, amministra, camera) {
    if (!camera) return false;
    const chiuse =
      amministra === true ? null : this.commissioni?.telecamereChiuse?.(utente, amministra);
    return !chiuse?.has?.(camera);
  }

  /* La plancia di questo telefono e le sue sezioni spente
   * (`sezioni-della-plancia.js`): quella che l'app ha detto di avere aperta,
   * se l'utente la vede, o la prima che vede. */
  _laSuaPlancia(voce, utente, amministra) {
    try {
      const elenco = this.plance?.elenco?.() || [];
      const profilo = planciaDelTelefono(
        elenco,
        voce?.plancia,
        utente,
        amministra,
        PROFILO_PRINCIPALE,
      );
      if (!profilo) return { profilo: null, principale: true, spente: new Set(), manca: new Set() };
      const valori = this.configurazione?.valori
        ? this.configurazione.valori(profilo)
        : this.configurazione?.leggi?.(profilo)?.snapshot?.values || {};
      return {
        profilo,
        /* Se e' la plancia di casa: quello che racconta tutta la casa va
         * solo a lei (`percheNoPerLaPlancia`). Conta la plancia e non il
         * ruolo, come per le sezioni: un telefono riceve per quello che
         * mostra. */
        principale: profilo === PROFILO_PRINCIPALE,
        /* Se la plancia nomina un'entita': l'allarme di un sensore arriva a
         * chi quel sensore lo vede (`nominaLEntita`). */
        nomina: (entita) => nominaLEntita(valori, entita),
        /* Se la plancia ha quello di cui un evento parla: la sua centrale,
         * la sua telecamera, il suo sensore, la sua persona, il suo animale
         * (`laPlanciaHa`). */
        ha: (evento) => laPlanciaHa(valori, evento),
        spente: sezioniSpente(valori),
        /* Per quello che arriva non bastano le sezioni spente: conta anche
         * se in quella plancia l'antifurto c'e' (`quelloCheNonHa`). */
        manca: quelloCheNonHa(valori, { principale: profilo === PROFILO_PRINCIPALE }),
      };
    } catch (_errore) {
      return { profilo: null, principale: true, spente: new Set(), manca: new Set() };
    }
  }

  /** Se questo telefono riceve con la plancia di casa. Chi ne ha un'altra —
   * le telecamere e basta, un colpo d'occhio — non vede quello che racconta
   * tutta la casa (`sezioni-della-plancia.js`). */
  haLaPlanciaDiCasa(telefono, utente, amministra) {
    return this._laSuaPlancia(this.archivio.dati.telefoni[telefono], utente, amministra).principale;
  }

  /* La plancia che l'app dice di avere aperta. Detta vuota vuol dire «non lo
   * so ancora»: si scorda quella di prima e vale la prima che vede. Un'app di
   * prima non la dice affatto, e allora resta com'era. */
  _ricordaLaPlancia(voce, detto) {
    if (!Object.hasOwn(detto, "plancia")) return;
    const plancia = String(detto.plancia ?? "");
    if (PLANCIA_BUONA.test(plancia)) voce.plancia = plancia;
    else if (!plancia) delete voce.plancia;
  }

  _vedeLaCasa(utente, amministra) {
    if (!this.plance) return true;
    try {
      return vedeQualcosa(this.plance.elenco(), utente, amministra);
    } catch (_errore) {
      return true;
    }
  }

  /* Se questo evento questo telefono lo vuole: vuoto se si', e se no il
   * perche', in poche parole per il registro. */
  _percheNo(imp, evento, utente) {
    if (!imp.acceso) return "notifiche spente sul telefono";
    if (evento.tipo === "prova") return "";
    if (!vuoleLaVoce(imp, evento))
      return `voce «${evento.tipo}» spenta (o non scelta) sul telefono`;
    if (evento.solo?.length && !evento.solo.includes(utente)) return "non e' per questo utente";
    /* Un messaggio dalla Home non torna a chi l'ha scritto. */
    if (evento.tranne && evento.tranne === utente) return "l'ha scritto lui";
    /* Un viaggio pianificato l'ha messo chi lo riceve, a quell'ora: passa le
     * ore di silenzio come le urgenti (la sveglia per partire alle sei).
     * Anche la sicurezza passa: inserimenti, disinserimenti, aperture,
     * movimento. Dal campo: «si è disattivato l'antifurto ma non mi è
     * arrivata notifica» — erano le sei, dentro il silenzio di serie (23–7).
     * Il silenzio tiene zitte solo le cose trascurabili: elettrodomestici,
     * energia, suggerimenti, il riepilogo. */
    const categoria = categoriaDi(evento.tipo);
    if (
      evento.urgenza !== "urgente" &&
      !PASSANO_IL_SILENZIO.has(categoria) &&
      !evento.oltreIlSilenzio &&
      inSilenzio(imp, new Date(this.adesso()))
    )
      return "ore di silenzio";
    if (imp.soloFuori && (categoria === "casa" || categoria === "assistente")) {
      if (this.sentinella.aCasa(utente) === true) return "solo fuori casa, ed e' in casa";
    }
    /* «In che ore» l'app non lo offre per le urgenti (`notifiche_su_misura.dart`,
     * `conOrari`): una scelta rimasta scritta li' non si vede e non si puo'
     * togliere, e non deve zittire il campanello. */
    if (
      categoria !== "urgenti" &&
      !dentroLeOre(suDi(imp, evento.tipo).orari, new Date(this.adesso()))
    )
      return "fuori dalle ore scelte per questa voce";
    return "";
  }

  _cePosto(telefono, evento) {
    const ora = this.adesso();
    const volte = (this._conti.get(telefono) || []).filter((una) => ora - una < ORA);
    /* Le prove non hanno limite e non contano fra le trenta dell'ora:
     * «non deve esserci alcun limite». Le preme a mano chi le vuole, e
     * provare le voci non deve zittire le notifiche vere. */
    if (evento.tipo === "prova") return true;
    /* Le urgenti — campanello, antifurto, allarmi, blackout — contano fra le
     * trenta, ma non restano mai fuori: dal campo, «le notifiche del Ring non
     * arrivano piu'». Una casa con tante telecamere riempiva l'ora coi
     * movimenti, e il campanello dopo la trentesima si perdeva senza dire
     * niente. Ognuna ha gia' la sua pausa (mezzo minuto il campanello), che
     * un sensore impazzito non la ripete a raffica. */
    const urgente = categoriaDi(evento.tipo) === "urgenti";
    if (!urgente && volte.length >= PER_TELEFONO_ALL_ORA) return false;
    volte.push(ora);
    this._conti.set(telefono, volte);
    return true;
  }

  /* Manda un evento a chi lo deve sapere. Torna quanti telefoni l'hanno
   * avuto. `soloA`: un telefono solo (il riepilogo, la prova). */
  async consegna(evento, { soloA = null } = {}) {
    const premium = this.premium;
    /* Il mini video comincia adesso, prima di ogni telefono e di ogni foto:
     * cominciato dopo — la foto rimpicciolita e caricata, piu' telefoni,
     * piu' movimenti insieme — i fotogrammi del momento non c'erano piu'. A
     * chi va lo decide il giro qui sotto, come prima. */
    if (
      premium &&
      evento?.camera &&
      (evento.tipo === "movimento" || evento.tipo === "prova") &&
      this._qualcunoVuoleIlVideo()
    )
      evento._film ??=
        this.filmati?.registra?.(evento.camera, evento.quando ?? this.adesso()) ?? null;
    /* Il riepilogo della sera in Base non esiste. */
    if (evento?.tipo === "riepilogo" && !evento.sempre && !premium) return 0;
    /* Gli Echo di casa una volta per evento, non una per telefono: la
     * consegna a un telefono solo (il riepilogo, la prova, chi aspettava) e'
     * gia' stata detta o non si dice. Non si aspetta: la voce non ferma i
     * telefoni. */
    if (!soloA) void this._dilloAdAlexa(evento);
    /* In Base al telefono solo gli avvisi di sicurezza (`arrivaInBase`): qui,
     * prima di ogni telefono, per ogni strada che porta una notifica. */
    if (!premium && !arrivaInBase(evento, { viaggi: this._viaggiSbloccati })) {
      const perche = `«${evento?.tipo}» non arriva in Base: solo gli avvisi di sicurezza`;
      if (categoriaDi(evento?.tipo) === "urgenti") this.registro.info(perche);
      else this.registro.debug?.(perche);
      return 0;
    }
    const elenco = this.dispositivi.elenco();
    const chiCe = await this._chiCe();
    const ora = this.adesso();
    let quanti = 0;
    /* Le urgenti si raccontano nel registro dell'add-on: che sono arrivate, a
     * quanti telefoni sono partite e, telefono per telefono, perche' a uno
     * no. «Le notifiche del Ring non arrivano piu'», e senza il registro non
     * si sapeva se il ponte il campanello l'avesse visto. Solo l'entita' e
     * l'identificativo del telefono, come nel resto del registro. */
    const traccia = !soloA && categoriaDi(evento?.tipo) === "urgenti";
    const no = (telefono, perche) => {
      if (traccia) this.registro.info(`${evento.tipo}: non va a ${telefono} (${perche})`);
    };
    if (traccia) {
      this.registro.info(
        `${evento.tipo} da ${evento.entita || evento.chiave || "?"}: ${elenco.length} dispositivi abbinati`,
      );
      if (!chiCe) no("nessun telefono", "gli utenti di Home Assistant non si leggono");
    }
    /* E per le case che hanno gia' due abbinamenti con lo stesso indirizzo
     * (prima della regola qui sopra): a ogni indirizzo una busta sola, quella
     * dell'abbinamento aggiornato per ultimo. */
    const ultimoPer = new Map();
    for (const dispositivo of elenco) {
      const voce = this.archivio.dati.telefoni[dispositivo.id];
      if (!voce?.gettone) continue;
      const gia = ultimoPer.get(voce.gettone);
      const suo = Number(voce.aggiornatoIl) || 0;
      if (!gia || suo >= gia.quando)
        ultimoPer.set(voce.gettone, { id: dispositivo.id, quando: suo });
    }
    for (const dispositivo of elenco) {
      if (soloA && dispositivo.id !== soloA) continue;
      const voce = this.archivio.dati.telefoni[dispositivo.id];
      if (!voce?.gettone) {
        no(dispositivo.id, "il telefono non ha registrato le notifiche");
        continue;
      }
      if (ultimoPer.get(voce.gettone)?.id !== dispositivo.id) {
        no(dispositivo.id, "abbinamento vecchio dello stesso telefono");
        continue;
      }
      /* Solo telefoni di utenti veri, attivi adesso. Un telefono senza
       * utente — abbinato prima che i telefoni si intestassero — non riceve:
       * non si sa di chi sia, e allora non si sa cosa possa vedere. */
      const utente = dispositivo.utente;
      if (!utente) {
        no(dispositivo.id, "telefono senza utente: va riabbinato");
        continue;
      }
      if (!chiCe) continue;
      const chi = chiCe.find((uno) => uno.id === utente);
      if (!chi || chi.attivo === false) {
        no(dispositivo.id, "l'utente di Home Assistant non c'e' o e' disattivato");
        continue;
      }
      const amministra = chi.amministratore === true;
      if (!this._vedeLaCasa(utente, amministra)) {
        no(dispositivo.id, "l'utente non vede nessuna plancia");
        continue;
      }
      /* «Una plancia per le telecamere non riceve "elettrodomestico
       * finito"»: un evento arriva solo se la sua sezione e' accesa nella
       * plancia di questo telefono, e all'ospite solo se l'invito lo
       * permette. */
      const plancia = this._laSuaPlancia(voce, utente, amministra);
      const perLaPlancia = percheNoPerLaPlancia(evento, plancia.manca, dispositivo.ospite, {
        principale: plancia.principale,
        utente,
        nominata: !plancia.principale && plancia.ha?.(evento) === true,
      });
      if (perLaPlancia) {
        no(dispositivo.id, perLaPlancia);
        continue;
      }
      /* Il campanello con la sua telecamera: a chi non ha la plancia di casa
       * arriva solo se quella telecamera gli si mostra, come il movimento. */
      if (
        evento.tipo === "campanello" &&
        !plancia.principale &&
        evento.camera &&
        !this._vedeLaTelecamera(utente, amministra, evento.camera)
      ) {
        no(dispositivo.id, "il campanello e' di una telecamera che non gli si mostra");
        continue;
      }
      /* Il movimento porta il nome di dove e' stato visto. Da una telecamera
       * che a questa persona non si mostra non arriva, nemmeno senza foto; e
       * quello di un sensore senza telecamera e' dell'antifurto. */
      if (evento.tipo === "movimento") {
        const perIlMovimento = evento.camera
          ? this._vedeLaTelecamera(utente, amministra, evento.camera)
            ? ""
            : "il movimento e' di una telecamera che non gli si mostra"
          : sezioneAccesa(plancia.manca, ANTIFURTO)
            ? ""
            : "movimento senza telecamera, e nella sua plancia l'antifurto non c'e'";
        if (perIlMovimento) {
          no(dispositivo.id, perIlMovimento);
          continue;
        }
      }
      const imp = impostazioniPulite(voce.impostazioni);
      const percheNo = this._percheNo(imp, evento, utente);
      if (percheNo) {
        no(dispositivo.id, percheNo);
        continue;
      }
      const su = suDi(imp, evento.tipo);
      /* «Nel riepilogo della sera»: non parte adesso, si mette da parte una
       * riga. L'urgente parte sempre — una cosa urgente la sera non serve.
       * Senza Premium il riepilogo non c'e', e la notifica parte subito. */
      if (
        premium &&
        su.come === "riepilogo" &&
        evento.tipo !== "riepilogo" &&
        evento.tipo !== "prova" &&
        evento.urgenza !== "urgente"
      ) {
        const { titolo } = this._parole(evento, imp.lingua, { stile: "semplice", su });
        const coda = this._inCoda.get(dispositivo.id) || [];
        coda.push({ titolo: String(titolo).slice(0, 90), evento });
        this._inCoda.set(dispositivo.id, coda.slice(-6));
        continue;
      }
      /* Il blackout «oltre N minuti»: aspetta, e parte solo se la corrente e'
       * ancora via (`_leAttese`). E il ritorno di un blackout che a questo
       * telefono non si e' detto non si dice nemmeno lui. */
      if (evento.tipo === "blackout" && su.soglia) {
        if (evento.misura?.fase === "torna") {
          if ((evento.misura?.durata || 0) < su.soglia) {
            no(dispositivo.id, "il blackout e' durato meno della soglia");
            continue;
          }
        } else if (!evento.attesa) {
          const dopo = (evento.misura?.dal ?? ora) + su.soglia * MINUTO;
          if (dopo > ora) {
            no(dispositivo.id, "aspetta la soglia del blackout");
            this._attese.push({ telefono: dispositivo.id, evento, dopo });
            continue;
          }
        }
      }
      const chiave = `${dispositivo.id}|${evento.chiave}`;
      if ((this._rimandati.get(chiave) || 0) > ora) {
        no(dispositivo.id, "rimandata dal tasto della notifica");
        continue;
      }
      if (
        evento.tipo !== "prova" &&
        evento.pausa &&
        ora - (this._detto.get(chiave) || 0) < evento.pausa
      ) {
        no(dispositivo.id, `gia' detta ${Math.round((ora - this._detto.get(chiave)) / 1000)} s fa`);
        continue;
      }
      if (!this._cePosto(dispositivo.id, evento)) continue;
      const chiaveDelFilo = this.dispositivi.chiaveDi(dispositivo.id);
      if (!chiaveDelFilo) {
        no(dispositivo.id, "il telefono non ha la chiave del filo");
        continue;
      }
      const camera = this._vedeLaTelecamera(utente, amministra, evento.camera)
        ? evento.camera
        : null;
      /* Senza Premium tutte semplici, qualunque cosa abbia scelto il telefono. */
      const stile = premium ? evento.stileDellaVoce || stileDi(imp, evento.tipo) : "semplice";
      /* La foto solo a chi ha scelto le elaborate, e solo della telecamera che
       * gli si mostra. Va al centralino prima della busta, che porta il numero
       * che il centralino le ha dato. */
      let foto = null;
      if (
        premium &&
        stile === "elaborata" &&
        evento.conFoto &&
        camera &&
        this.postino?.mandaLaFoto
      ) {
        const byte = await this._laFoto(evento, camera);
        if (byte) {
          try {
            const dati = chiudiLaFoto({ chiaveDelFilo, telefono: dispositivo.id, byte });
            const id = await this.postino.mandaLaFoto({ telefono: dispositivo.id, dati });
            if (typeof id === "string" && id) foto = { id, t: "image/jpeg" };
          } catch (errore) {
            this.registro.attenzione(`una foto non si chiude: ${errore?.message || errore}`);
          }
        }
      }
      /* Il mini video: a chi l'ha acceso, con Premium, della telecamera che
       * gli si mostra. Uno solo per movimento, anche per piu' telefoni. */
      let film = null;
      if (
        premium &&
        camera &&
        (evento.tipo === "movimento" || evento.tipo === "prova") &&
        suDi(imp, "movimento").video
      ) {
        evento._film ??= this.filmati?.registra?.(camera, evento.quando ?? ora) ?? null;
        film = evento._film;
      }
      const contenuto = this._contenuto(evento, imp.lingua, {
        camera,
        stile,
        su: evento.suDellaVoce || su,
        foto,
        film,
        chiama: imp.chiama,
      });
      let busta;
      try {
        busta = chiudiLaSpinta({ chiaveDelFilo, telefono: dispositivo.id, contenuto });
      } catch (errore) {
        this.registro.attenzione(`una notifica non si chiude: ${errore?.message || errore}`);
        continue;
      }
      /* Col filo del centralino giu' parte quando torna: e' un ritardo, e si
       * dice. */
      if (traccia && this.postino && this.postino.pronto === false)
        this.registro.info(`${evento.tipo}: a ${dispositivo.id} aspetta il filo del centralino`);
      const partita = this.postino?.spingi?.({
        telefono: dispositivo.id,
        gettone: voce.gettone,
        busta,
        urgente: evento.urgenza === "urgente",
        /* Col filo del centralino giu' la notifica aspetta che torni
         * (`chiamata.js`); la prova no: chi l'ha premuta deve sapere subito
         * che non e' partita. */
        aspetta: evento.tipo !== "prova",
      });
      if (!partita) {
        no(dispositivo.id, "il centralino non c'e' o non l'ha presa");
        continue;
      }
      this._detto.set(chiave, ora);
      this._ricordaITasti(contenuto.id, dispositivo.id, evento);
      quanti += 1;
    }
    if (traccia) this.registro.info(`${evento.tipo}: partita a ${quanti} telefoni`);
    else if (quanti) this.registro.debug?.(`notifica «${evento.tipo}» a ${quanti} telefoni`);
    return quanti;
  }

  /* ─── Gli Echo di casa ─────────────────────────────────────────────── */

  /* La scelta della casa su Alexa (`cd_alexa` nella plancia principale) e la
   * lingua in cui la si dice: quella della plancia, italiano o inglese come
   * le notifiche. */
  _alexa() {
    const valori = this._valori();
    const lingua = String(valori.cd_lingua || "it").startsWith("en") ? "en" : "it";
    return { conf: normalizzaAlexa(valori[CHIAVE_ALEXA]), lingua };
  }

  /* Se almeno un telefono della casa ha accesa questa voce (`vuoleLaVoce`).
   *
   * «Perche' arrivano le notifiche su Alexa anche se non ho selezionato
   * quella notifica?» Nel Config si sceglie la famiglia (Casa, Sicurezza…), e
   * le voci una per una le sceglie la pagina Notifiche dell'app: gli Echo
   * dicono le notifiche che arrivano ai telefoni, e una voce che nessun
   * telefono riceve non la dicono. Nemmeno un'urgente: spenta su ogni
   * telefono e' una scelta di chi ci abita. Un telefono con le notifiche
   * tutte spente non sceglie; senza telefoni decide il Config da solo. */
  _qualcunoLaVuole(evento) {
    let telefoni = [];
    try {
      telefoni = (this.dispositivi?.elenco?.() ?? [])
        .map((dispositivo) => this.archivio.dati.telefoni[dispositivo?.id])
        .filter((voce) => voce?.gettone)
        .map((voce) => impostazioniPulite(voce.impostazioni))
        .filter((imp) => imp.acceso);
    } catch (_errore) {
      return true;
    }
    return !telefoni.length || telefoni.some((imp) => vuoleLaVoce(imp, evento));
  }

  /* Fa dire un evento agli Echo scelti, se la casa lo vuole
   * (`alexa-annunci.js`, `daDire`) e un telefono ha accesa la sua voce
   * (`_qualcunoLaVuole`). Lo stesso evento (`chiave`) non si
   * ripete prima di due minuti, e in un'ora al piu' ALEXA_IN_UN_ORA volte:
   * un sensore che sbatte non deve far parlare la casa tutto il giorno.
   *
   * E non prima della pausa dell'evento, quando ne ha una piu' lunga. Dal
   * campo (#718): «quando annuncia la pioggia Alexa la ripete ogni 10
   * minuti». La pioggia con le finestre aperte ha due ore di pausa, ma quella
   * pausa la contava solo il telefono (`_detto`, per dispositivo): la
   * previsione si richiede ogni quarto d'ora, il telefono taceva e gli Echo,
   * che guardavano solo i due minuti, la ridicevano a ogni giro. La pausa
   * lunga comincia solo se un Echo ha parlato davvero.
   * Torna se l'ha mandato a Home Assistant. */
  async _dilloAdAlexa(evento) {
    try {
      if (!this.casa || !evento) return false;
      const { conf, lingua } = this._alexa();
      const categoria = categoriaDi(evento.tipo);
      if (
        !daDire(
          conf,
          { categoria, urgenza: evento.urgenza, tipo: evento.tipo },
          new Date(this.adesso()),
        )
      )
        return false;
      if (!this._qualcunoLaVuole(evento)) return false;
      const ora = this.adesso();
      this._alexaDette = (this._alexaDette || []).filter((una) => ora - una.quando < UN_ORA);
      const chiave = String(evento.chiave ?? evento.tipo);
      /* Fino a quando ogni evento tace: l'ora in cui l'ha detto piu' la sua
       * pausa, al massimo un giorno. */
      this._alexaZittaFino ??= new Map();
      for (const [una, fino] of this._alexaZittaFino)
        if (ora >= fino) this._alexaZittaFino.delete(una);
      const pausa = Math.min(
        UN_GIORNO,
        Math.max(ALEXA_PAUSA, evento.tipo === "prova" ? 0 : Number(evento.pausa) || 0),
      );
      if (this._alexaZittaFino.has(chiave)) return false;
      if (this._alexaDette.length >= ALEXA_IN_UN_ORA) return false;
      let parole = "";
      if (evento.componi?.tipo === "ciclo") {
        /* L'elettrodomestico che ha finito si dice come e' scritta la sua
         * notifica: con i pezzi scelti nei telefoni, e una frase da ascoltare. */
        const { stile, dentro } = this._comeSiDiceIn(evento.tipo);
        parole = paroleDaDire(
          voceDelCiclo(evento.componi.dati, lingua, { stile, dentro }),
          "",
          lingua,
        );
      } else {
        const { titolo, testo } = this._parole(evento, lingua, { stile: "semplice" });
        parole = paroleDaDire(titolo, testo, lingua);
      }
      if (!parole) return false;
      this._alexaDette.push({ chiave, quando: ora });
      this._alexaZittaFino.set(chiave, ora + pausa);
      try {
        await this._fallDireAgliEcho(conf, parole);
      } catch (errore) {
        /* Nessun Echo ha parlato: la pausa lunga non e' cominciata. Restano i
         * due minuti di sempre, per non bussare a ogni giro a una Alexa che
         * non risponde. */
        this._alexaZittaFino.set(chiave, ora + ALEXA_PAUSA);
        throw errore;
      }
      this.registro.debug?.(`alexa: «${evento.tipo}» su ${conf.altoparlanti.length} Echo`);
      return true;
    } catch (errore) {
      this.registro.attenzione?.(`alexa non parla: ${errore?.message || errore}`);
      return false;
    }
  }

  /* Le chiamate a Home Assistant per gli Echo scelti: una per Alexa Media
   * Player e una per Alexa Devices (#376), se ci sono Echo di tutte e due.
   * Una che non parte non ferma l'altra; se non ne parte nessuna, l'errore
   * torna a chi ha chiesto. */
  async _fallDireAgliEcho(conf, parole, altoparlanti = conf.altoparlanti) {
    let primoErrore = null;
    let partite = 0;
    for (const chiamata of chiamateAlexa(conf, parole, altoparlanti)) {
      try {
        await this.casa.chiedi(chiamata);
        partite += 1;
      } catch (errore) {
        primoErrore ??= errore;
        this.registro.attenzione?.(
          `gli Echo di ${chiamata.service === "send_message" ? "alexa devices" : "alexa media player"} non parlano: ${errore?.message || errore}`,
        );
      }
    }
    if (!partite && primoErrore) throw primoErrore;
    return partite;
  }

  /* Come si racconta un evento a tutta la casa, dalle scelte dei telefoni.
   *
   * Gli Echo sono di tutti, le notifiche di ognuno: si dice solo quello che
   * ogni telefono ha scelto di dire (i pezzi in comune), e lo stile elaborato
   * solo se e' quello di tutti, e con Premium. Senza telefoni, la notifica di
   * serie: semplice, con tutti i pezzi. */
  _comeSiDiceIn(tipo) {
    const telefoni = Object.values(this.archivio?.dati?.telefoni || {}).filter(
      (voce) => voce?.gettone,
    );
    if (!telefoni.length) return { stile: "semplice", dentro: [...PEZZI_DEL_CICLO] };
    let dentro = [...PEZZI_DEL_CICLO];
    let tuttiElaborati = true;
    for (const voce of telefoni) {
      const imp = impostazioniPulite(voce.impostazioni);
      const su = suDi(imp, tipo);
      dentro = dentro.filter((pezzo) => su.dentro.includes(pezzo));
      if (stileDi(imp, tipo) !== "elaborata") tuttiElaborati = false;
    }
    return { stile: this.premium && tuttiElaborati ? "elaborata" : "semplice", dentro };
  }

  /* Gli avvisi personalizzati degli Echo (`alexa-annunci.js`,
   * `avvisiDaDire`): a un orario, o quando una cosa di casa resta com'e'
   * scritto. La memoria di chi e' gia' stato detto sta qui, in memoria: un
   * ponte riavviato al piu' ridice un avviso a orario dei cinque minuti
   * prima. Un avviso che non parte non ferma il giro. */
  async _gliAvvisiDiAlexa() {
    if (!this.casa) return 0;
    let detti = 0;
    try {
      const { conf } = this._alexa();
      if (!conf.avvisi.length) return 0;
      this._memoriaDiAlexa ??= {};
      const daDireAdesso = avvisiDaDire(
        conf,
        this.sentinella.stati,
        new Date(this.adesso()),
        this._memoriaDiAlexa,
      );
      for (const { avviso, altoparlanti } of daDireAdesso) {
        const parole = paroleDaDire(avviso.frase, "");
        if (!parole) continue;
        try {
          await this._fallDireAgliEcho(conf, parole, altoparlanti);
          detti += 1;
        } catch (errore) {
          this.registro.attenzione?.(`alexa non dice un avviso: ${errore?.message || errore}`);
        }
      }
    } catch (errore) {
      this.registro.attenzione?.(`gli avvisi di alexa: ${errore?.message || errore}`);
    }
    return detti;
  }

  /* Il tasto «Prova» del config: una frase sugli Echo scelti adesso (anche
   * se non ancora salvati), senza guardare categorie ne' silenzio. Solo chi
   * amministra (`commissioni.js`). */
  async provaAlexa(detto) {
    const id = detto?.id ?? null;
    const no = (code, message) => ({
      id,
      type: "result",
      success: false,
      error: { code, message },
    });
    if (!this.casa) return no("not_connected", "home assistant non c'e'");
    const { conf, lingua } = this._alexa();
    const scelti = normalizzaAlexa({ altoparlanti: detto?.altoparlanti }).altoparlanti;
    const altoparlanti = scelti.length ? scelti : conf.altoparlanti;
    if (!altoparlanti.length) return no("invalid", "nessun echo scelto");
    const modo = detto?.modo === "voce" || detto?.modo === "annuncio" ? detto.modo : conf.modo;
    /* La prova di un avviso dice la sua frase; senza, quella di sempre. */
    const parole =
      paroleDaDire(String(detto?.frase ?? "").slice(0, 400), "") ||
      (lingua === "en"
        ? "GdAHome test. From now on your notifications can be heard here too."
        : "Prova di GdAHome. Da adesso le notifiche si sentono anche qui.");
    try {
      await this._fallDireAgliEcho({ ...conf, modo }, parole, altoparlanti);
      return { id, type: "result", success: true, result: { fatto: true } };
    } catch (errore) {
      return no("home_assistant", String(errore?.message || errore).slice(0, 200));
    }
  }

  /* Chi puo' ricevere un messaggio dalla Home: gli utenti attivi con un
   * telefono abbinato, tranne chi chiede. Solo id e nome: nient'altro di
   * loro esce di qui. */
  async chiPuoRicevere(chiChiede = "") {
    const chiCe = (await this._chiCe()) || [];
    const conIlTelefono = new Set(
      this.dispositivi
        .elenco()
        .filter((uno) => uno.utente && this.archivio.dati.telefoni[uno.id]?.gettone)
        .map((uno) => uno.utente),
    );
    return chiCe
      .filter((uno) => uno.attivo !== false && conIlTelefono.has(uno.id) && uno.id !== chiChiede)
      .map((uno) => ({ id: uno.id, nome: String(uno.nome || "").trim() || "—" }))
      .sort((uno, due) => uno.nome.localeCompare(due.nome, "it"));
  }

  /* Un messaggio scritto nella Home (`messaggio-di-casa.js`): agli Echo
   * scelti, ai telefoni di famiglia, o a tutti e due. Lo chiede solo chi e'
   * entrato (`commissioni.js` lo controlla prima di arrivare qui). Gli Echo
   * devono essere Echo che Home Assistant conosce, le persone utenti di
   * casa; al piu' MESSAGGI_AL_MINUTO messaggi al minuto per chi scrive. Nel
   * ponte non resta niente: torna solo quanti l'hanno avuto. */
  async mandaUnMessaggio(detto, chiChiede = "") {
    const id = detto?.id ?? null;
    const no = (code, message) => ({
      id,
      type: "result",
      success: false,
      error: { code, message },
    });
    const chi = String(chiChiede || "").trim();
    if (!chi) return no("unauthorized", "i messaggi li manda chi e' entrato");
    const messaggio = messaggioPulito(detto);
    if (!messaggio) return no("invalid", "manca il messaggio o a chi mandarlo");
    const ora = this.adesso();
    const volte = (this._messaggiDi.get(chi) || []).filter((quando) => ora - quando < MINUTO);
    if (volte.length >= MESSAGGI_AL_MINUTO)
      return no("rate_limited", "troppi messaggi, aspetta un minuto");
    volte.push(ora);
    this._messaggiDi.set(chi, volte);
    const chiCe = (await this._chiCe()) || [];
    const nome = chiCe.find((uno) => uno.id === chi)?.nome || "";
    const risultato = { telefoni: 0, echo: 0 };
    if (messaggio.telefoni) {
      const diCasa = new Set(chiCe.map((uno) => uno.id));
      const persone = messaggio.persone.filter((uno) => diCasa.has(uno));
      if (!messaggio.persone.length || persone.length)
        risultato.telefoni = await this.consegna({
          tipo: "messaggio",
          urgenza: "normale",
          chiave: `messaggio-${ora}-${chi}`,
          quando: ora,
          parole: paroleDelMessaggio(messaggio.testo, nome),
          ...(persone.length ? { solo: persone } : {}),
          tranne: chi,
        });
    }
    if (messaggio.echo.length && this.casa) {
      const stati = [...(this.sentinella?.stati || new Map())].map(([entity_id, stato]) => ({
        entity_id,
        ...stato,
      }));
      const tutti = echoPerLeNotifiche(stati);
      const veri = entitaDegliEcho(tutti);
      /* Un Echo di Alexa Devices (#376) dice il messaggio con la voce del
       * modo scelto: «annuncio» col suono, «voce» parlando e basta. */
      const voceDi = new Map();
      for (const uno of tutti)
        if (uno.fonte === "devices")
          for (const entita of Object.values(uno.voci).filter(Boolean))
            voceDi.set(
              entita,
              (messaggio.modo === "voce" ? uno.voci.parla : uno.voci.annuncio) || entita,
            );
      const echo = [
        ...new Set(
          messaggio.echo.filter((uno) => veri.has(uno)).map((uno) => voceDi.get(uno) || uno),
        ),
      ];
      if (echo.length) {
        const { lingua } = this._alexa();
        /* Il volume scelto, se c'e': prima si alza, poi si dice, e dopo il
         * tempo di dirlo si rimette quello che ogni Echo aveva. Il volume
         * lo regolano solo i lettori: gli Echo di Alexa Devices restano
         * com'erano. */
        const lettori = echo.filter((uno) => uno.startsWith("media_player."));
        const prima =
          messaggio.volume && lettori.length
            ? await this._alzaIlVolume(lettori, messaggio.volume)
            : null;
        try {
          await this._fallDireAgliEcho(
            { modo: messaggio.modo },
            paroleDaDire(fraseDegliEcho(messaggio.testo, nome, lingua), ""),
            echo,
          );
          risultato.echo = echo.length;
        } catch (errore) {
          this.registro.attenzione?.(
            `un messaggio agli Echo non e' partito: ${errore?.message || errore}`,
          );
        }
        if (prima) this._rimettiIlVolume(prima, attesaPerIlVolume(messaggio.testo));
      }
    }
    return { id, type: "result", success: true, result: risultato };
  }

  /* Il volume del messaggio: «se in casa mettono il volume basso io invio il
   * messaggio ma non lo sente nessuno». Si porta ogni Echo al volume scelto e
   * si ricorda quello che aveva, per rimetterlo dopo. Torna `{entita:
   * livello}` di quelli che si sanno rimettere; un Echo che il volume non lo
   * dice si alza lo stesso, e resta cosi'. */
  async _alzaIlVolume(echo, percento) {
    const prima = {};
    for (const entita of echo) {
      const livello = Number(this.sentinella?.stati?.get?.(entita)?.attributes?.volume_level);
      if (Number.isFinite(livello) && livello >= 0 && livello <= 1) prima[entita] = livello;
    }
    try {
      await this.casa.chiedi({
        type: "call_service",
        domain: "media_player",
        service: "volume_set",
        service_data: { entity_id: [...echo], volume_level: percento / 100 },
      });
      /* Alexa ci mette un attimo a prendere il volume nuovo. */
      await new Promise((fatto) => setTimeout(fatto, this.attesaDelVolume ?? 800));
    } catch (errore) {
      this.registro.attenzione?.(`il volume degli Echo non si alza: ${errore?.message || errore}`);
      return null;
    }
    return prima;
  }

  /* Dopo il tempo di dire il messaggio, a ogni Echo il volume che aveva. */
  _rimettiIlVolume(prima, dopo) {
    const orologio = setTimeout(() => {
      for (const [entita, livello] of Object.entries(prima)) {
        void Promise.resolve(
          this.casa?.chiedi?.({
            type: "call_service",
            domain: "media_player",
            service: "volume_set",
            service_data: { entity_id: entita, volume_level: livello },
          }),
        ).catch((errore) =>
          this.registro.attenzione?.(
            `il volume di ${entita} non torna com'era: ${errore?.message || errore}`,
          ),
        );
      }
    }, dopo);
    orologio.unref?.();
  }

  /* Le parole di un evento per quel telefono: quelle del racconto, nello
   * stile scelto, o quelle che l'evento porta gia'. */
  _parole(evento, lingua, { stile = "semplice", su = null } = {}) {
    const comporre = evento.componi && COMPOSITORI[evento.componi.tipo];
    if (comporre) {
      try {
        const fuori = comporre(evento.componi.dati, lingua, {
          stile,
          ...(su?.dentro ? { dentro: su.dentro } : {}),
        });
        if (fuori)
          return {
            titolo: fuori.titolo,
            testo: fuori.testo,
            scheda: stile === "elaborata" ? fuori.scheda || null : null,
          };
      } catch (errore) {
        this.registro.attenzione?.(`una notifica non si scrive: ${errore?.message || errore}`);
      }
    }
    const parole = evento.parole?.[lingua] ?? evento.parole?.it ?? { titolo: "GdAHome", testo: "" };
    return { titolo: parole.titolo, testo: parole.testo, scheda: null };
  }

  /* Il movimento di prova, con la casa vera.
   *
   * La telecamera e' la prima di quelle scelte in «Quali» che la casa
   * conosce; se e' un sensore di movimento, la telecamera e' quella vicina,
   * come per il movimento vero. Senza scelte, la prima telecamera di casa.
   * L'ora e' quella di adesso. Senza telecamere resta l'esempio di sempre. */
  _ilMovimentoDiProva(quali = []) {
    const stati = this.sentinella?.stati;
    if (!stati?.get) return null;
    const scelti = (Array.isArray(quali) ? quali : []).filter((id) => stati.has(id));
    const telecamere = [...stati.keys()].filter((id) => id.startsWith("camera.")).sort();
    const chi = scelti[0] || telecamere[0];
    if (!chi) return null;
    const camera = chi.startsWith("camera.")
      ? chi
      : this.sentinella.telecameraPer?.(chi, { soloVicina: true }) || null;
    const nome = (id) =>
      String(stati.get(id)?.attributes?.friendly_name || id.split(".")[1] || id).trim();
    const adesso = new Date(this.adesso());
    const due = (n) => String(n).padStart(2, "0");
    const ora = `${due(adesso.getHours())}:${due(adesso.getMinutes())}`;
    return {
      camera,
      dati: {
        nome: nome(chi),
        cam: camera ? nome(camera) : "",
        ora,
        secondi: `${ora}:${due(adesso.getSeconds())}`,
      },
    };
  }

  /* La foto di quella telecamera per questo evento: una per evento (tutti i
   * telefoni ricevono la stessa, chiusa ognuno con la sua chiave) e — tranne
   * l'antifurto — al piu' una al minuto per telecamera. Il centralino non
   * tiene oltre 300 KB.
   *
   * Dal campo, con la foto della notifica: «Movimento · Ingresso» col
   * riquadro dell'ora e niente foto. Si chiedeva la foto larga 1280 e poi
   * 640, e se pesava troppo si lasciava perdere. Ma Home Assistant non la
   * porta alla larghezza chiesta: la dimezza finche' resta piu' larga di
   * quella — da una telecamera 4K «640» e' una foto di 960 punti, che puo'
   * passare i 300 KB come quella da 1280. E al primo errore — una
   * telecamera lenta che non risponde in tempo — si smetteva, senza provare
   * la misura piu' piccola. Nessuna delle due cose lasciava traccia.
   *
   * Adesso si scende fino a 320 (da una 4K e' un ottavo: 480 punti, decine
   * di KB), un errore non ferma i tentativi, e quando la foto non c'e' il
   * registro dice perche'.
   *
   * E non bastava: tante integrazioni la larghezza la ignorano proprio, e da
   * una 4K arrivano uno o due mega a ogni misura chiesta («le immagini nelle
   * notifiche continuano a non uscire, su iPhone e su Android»). Una foto
   * troppo grande adesso la si rimpicciolisce qui (`rimpicciolisci.js`),
   * prima di chiederne un'altra. */
  _laFoto(evento, camera) {
    if (evento._foto !== undefined) return evento._foto;
    evento._foto = (async () => {
      const ora = this.adesso();
      /* Una prova la foto la porta sempre: chi la preme due volte di fila
       * vuole vederla anche la seconda. E il campanello: chi suona prima si
       * avvicina, e il movimento davanti alla stessa telecamera, pochi
       * secondi prima, si prendeva la foto del minuto — «quando arriva la
       * notifica il riquadro della telecamera rimane vuoto». */
      const sempre =
        evento.tipo === "antifurto" || evento.tipo === "prova" || evento.tipo === "campanello";
      if (!sempre && ora - (this._fotoDi.get(camera) || 0) < MINUTO) return null;
      this._fotoDi.set(camera, ora);
      if (typeof this.casa?.immagine !== "function") return null;
      const perche = [];
      for (const larghezza of LARGHEZZE_DELLA_FOTO) {
        try {
          const byte = await this.casa.immagine(`camera_proxy/${camera}?width=${larghezza}`);
          if (byte?.length && byte.length <= FOTO_CHIARA_MASSIMA) return byte;
          if (byte?.length) {
            const piccola = await this.rimpicciolisci?.(byte, { massimo: FOTO_CHIARA_MASSIMA });
            if (piccola?.length && piccola.length <= FOTO_CHIARA_MASSIMA) return piccola;
          }
          perche.push(
            byte?.length
              ? `a ${larghezza} pesa ${Math.round(byte.length / 1024)} KB`
              : `a ${larghezza} non e' un'immagine`,
          );
        } catch (errore) {
          perche.push(`a ${larghezza}: ${errore?.message || errore}`);
        }
      }
      this.registro.attenzione?.(`la foto di ${camera} non parte (${perche.join("; ")})`);
      return null;
    })();
    return evento._foto;
  }

  /* Quello che va dentro la busta. Le parole nella lingua del telefono; i
   * tasti col loro nome, e senza il comando — quello resta qui. */
  _contenuto(
    evento,
    lingua,
    { camera, stile = "semplice", su = null, foto = null, film = null, chiama = "" } = {},
  ) {
    const { titolo, testo, scheda } = this._parole(evento, lingua, { stile, su });
    const contenuto = {
      v: 1,
      id: randomBytes(9).toString("base64url"),
      tipo: evento.tipo,
      /* Una prova arriva nella categoria della notifica che imita: e' quella
       * che sceglie il canale sul telefono (il riepilogo senza suono). */
      /* «Aggiorna l'app» non ha un interruttore suo e dice la sua
       * (`manutenzione`, il canale senza suono). */
      cat:
        categoriaDi(evento.tipo) ??
        ((evento.tipo === "prova" || evento.tipo === "aggiorna_app") &&
        Object.hasOwn(CATEGORIE, evento.categoria ?? "")
          ? evento.categoria
          : "prova"),
      urg: evento.urgenza,
      titolo: String(titolo || "").slice(0, 120),
      testo: String(testo || "").slice(0, 600),
      quando: evento.quando ?? this.adesso(),
      /* Quanto vale: due ore, o il tempo che dice l'evento («Stai
       * entrando»: il tempo d'ingresso). Con `conta`, il telefono mostra il
       * conto alla rovescia fino a li'. */
      scade:
        (evento.quando ?? this.adesso()) +
        (Number.isFinite(evento.vale) && evento.vale > 0
          ? Math.min(evento.vale, VITA_DEI_TASTI)
          : VITA_DEI_TASTI),
      ...(evento.conta ? { conta: true } : {}),
      stile: stile === "elaborata" ? "e" : "s",
      /* «Muta» l'app non la offre alle urgenti (`notifiche_su_misura.dart`):
       * una rimasta scritta non fa arrivare il campanello senza suono. */
      ...(su &&
      su.suono !== "normale" &&
      !(su.suono === "muta" && (categoriaDi(evento.tipo) ?? evento.categoria) === "urgenti")
        ? { suono: su.suono }
        : {}),
      ...(evento.entita ? { entita: evento.entita } : {}),
      ...(camera ? { camera } : {}),
      ...(evento.chiamata ? { chiamata: true } : {}),
      ...(scheda ? { scheda: structuredClone(scheda) } : {}),
      /* Da dove viene, sotto il testo: «Automazione di Home Assistant ·
       * Lavatrice finita». */
      ...(evento.fonte
        ? { fonte: String(evento.fonte[lingua] ?? evento.fonte.it ?? "").slice(0, 120) }
        : {}),
      ...(foto ? { foto } : {}),
      ...(film ? { film } : {}),
      ...(doveApre(evento, camera) ? { apri: doveApre(evento, camera) } : {}),
      azioni: tastiDelTelefono(evento, chiama).map((una) => ({
        id: una.id,
        etichetta: String(una.parole?.[lingua] ?? una.parole?.it ?? una.id).slice(0, 30),
        ...(una.apre ? { apre: true } : {}),
        ...(una.numero ? { numero: una.numero } : {}),
        /* Prima di premerlo il telefono chiede il volto o l'impronta. */
        ...(una.guardia ? { guardia: true } : {}),
      })),
    };
    /* Una notifica troppo lunga si accorcia: prima il testo, poi le curve
     * della scheda (meta' dei punti), poi la scheda se ne va. La notifica
     * parte sempre. */
    const pesa = () => Buffer.byteLength(JSON.stringify(contenuto));
    while (pesa() > CONTENUTO_MASSIMO - 50) {
      const curve = contenuto.scheda
        ? ["w", "s", "p", "c", "met", "ev"].filter(
            (k) => Array.isArray(contenuto.scheda[k]) && contenuto.scheda[k].length > 4,
          )
        : [];
      if (contenuto.testo.length > 120)
        contenuto.testo = `${contenuto.testo.slice(0, Math.floor(contenuto.testo.length * 0.7))}…`;
      else if (curve.length)
        for (const k of curve)
          contenuto.scheda[k] = contenuto.scheda[k].filter((_v, i) => i % 2 === 0);
      else if (contenuto.scheda) delete contenuto.scheda;
      else if (contenuto.testo.length > 10)
        contenuto.testo = `${contenuto.testo.slice(0, Math.floor(contenuto.testo.length * 0.7))}…`;
      else break;
    }
    return contenuto;
  }

  _ricordaITasti(id, telefono, evento) {
    const azioni = {};
    for (const una of evento.azioni || []) {
      /* I tasti di una prova si vedono come quelli veri, ma non comandano
       * niente: premuti, dicono che era una prova. */
      if (evento.tipo === "prova") azioni[una.id] = { prova: true };
      else if (una.servizio) azioni[una.id] = { servizio: una.servizio };
      else if (una.piuTardi) azioni[una.id] = { piuTardi: true, chiave: evento.chiave };
      else if (una.basta) azioni[una.id] = { basta: true, chiave: evento.chiave };
      else if (Array.isArray(una.resta)) azioni[una.id] = { resta: una.resta.slice(0, 40) };
      else if (Array.isArray(una.vaBene)) azioni[una.id] = { vaBene: una.vaBene.slice(0, 10) };
      else if (typeof una.haAzione === "string") azioni[una.id] = { haAzione: una.haAzione };
      else if (typeof una.pappa === "string") azioni[una.id] = { pappa: una.pappa.slice(0, 80) };
      else if (una.qualcuno === true) azioni[una.id] = { qualcuno: true };
    }
    if (!Object.keys(azioni).length) return;
    this._tasti.set(id, { telefono, azioni, scade: this.adesso() + VITA_DEI_TASTI });
    while (this._tasti.size > TASTI_TENUTI_AL_PIU)
      this._tasti.delete(this._tasti.keys().next().value);
  }

  /* ─── Quello che chiede il telefono ────────────────────────────────── */

  riconosce(tipo) {
    return (
      typeof tipo === "string" &&
      (tipo.startsWith("ponte/notifiche/") || tipo === LA_GIORNATA || tipo === LE_RICARICHE_DI_CASA)
    );
  }

  /**
   * La giornata della casa per la pagina «La tua giornata» dell'app: quello
   * che il riepilogo della sera racconta, con tutti i numeri, e il resto
   * della casa dal diario (`la-giornata-di-casa.js`): il clima delle stanze,
   * il riscaldamento, il solare termico, l'auto, l'acqua, gli eventi, i
   * conti, il mese, il confronto, le cose da sistemare e «In breve». Ogni
   * sezione c'e' solo se in casa c'e' quello che serve, altrimenti `null`.
   * Solo numeri, orari e nomi delle cose: niente entita', niente nomi di
   * persone, niente dati di altri telefoni. `{giornata: null}` se oggi non
   * si e' visto niente.
   */
  async giornataDettagliata() {
    const s = this.sentinella;
    const dati = s?._laGiornataDaRaccontare?.() || {};
    const g = dati.giornata;
    const valori = this._valori();
    const statiComeOggetto = s.statiComeOggetto();
    let casa = null;
    try {
      casa = this.diario.laGiornata({ stati: s.stati, valori });
    } catch (errore) {
      this.registro.attenzione?.(`il diario della casa: ${errore?.message || errore}`);
    }
    const sezioni = casa || {};
    const qualcosa =
      sezioni.clima ||
      sezioni.riscaldamento ||
      sezioni.solareTermico ||
      sezioni.auto ||
      sezioni.acqua ||
      sezioni.eventi?.length;
    if (!g && !qualcosa) return { giornata: null };
    let domani = null;
    try {
      domani = await this._ilTempoDiDomani();
    } catch (_errore) {
      domani = null;
    }
    const passati = s.taccuino?.giorniPassati?.() || [];
    /* Domani: la massima, e il consiglio per gli elettrodomestici che ci sono
     * e per l'auto, se c'e'. */
    if (domani) {
      const elettrodomestici = s
        ._prese()
        .map((id) =>
          genereDiElettrodomestico(`${id} ${s.stati.get(id)?.attributes?.friendly_name || ""}`),
        );
      domani = {
        met: domani.met,
        soleFino: domani.soleFino,
        pioggia: domani.pioggia,
        max: domani.max ?? null,
        consiglio: consiglioPerDomani({
          domani,
          conSole: Boolean(dati.conSole),
          elettrodomestici,
          conAuto: Boolean(sezioni.auto?.length),
        }),
      };
    }
    /* Quello che il sole ceduto ha fatto guadagnare, col prezzo di cessione
     * scritto nella plancia; e il prezzo di ogni fascia usata. */
    const cessione = prezzoDiCessione(valori, statiComeOggetto);
    const prezzi = g ? prezziDelleFasce(valori.cd_fasce_kwh, g.perFascia) : null;
    let batteria = null;
    try {
      batteria = s.taccuino?.laBatteria?.(capacitaDellAccumulo(valori, statiComeOggetto)) ?? null;
    } catch (_errore) {
      batteria = null;
    }
    let sistemare = [];
    try {
      sistemare = daSistemare(s.cosaSistemare());
    } catch (_errore) {
      sistemare = [];
    }
    const risposta = {
      giornata: g
        ? {
            d: g.d,
            sole: g.sole,
            casa: g.casa,
            presi: g.presi,
            ceduti: g.ceduti,
            euroCeduti:
              cessione && typeof g.ceduti === "number"
                ? Math.round(g.ceduti * cessione * 100) / 100
                : null,
            usato: g.usato,
            quotaInCasa: g.quotaInCasa,
            euroRete: g.euroRete,
            risparmio: g.risparmio,
            picco: g.picco,
            piccoIl: g.piccoIl,
            p: g.p,
            c: g.c,
            perFascia: g.perFascia,
          }
        : null,
      conSole: Boolean(dati.conSole),
      /* Chi ha consumato di piu', dal piu' grosso. */
      piu: Array.isArray(dati.piu) ? dati.piu : [],
      ieri: dati.ieri ?? null,
      media: dati.media ?? null,
      record: dati.record ?? null,
      /* La batteria di casa per la pagina (`laBatteria`); il riepilogo usa
       * ancora il numero della carica di stasera. */
      batteria,
      fasce:
        dati.fasce || prezzi ? { ...(dati.fasce || { nomi: {}, piuBassa: null }), prezzi } : null,
      domani,
      /* La settimana: i totali dei sette giorni prima. */
      settimana: passati.slice(-7).map((x) => ({ d: x.d, pk: x.pk, casa: x.casa, eur: x.eur })),
      clima: sezioni.clima ?? null,
      riscaldamento: sezioni.riscaldamento ?? null,
      solareTermico: sezioni.solareTermico ?? null,
      auto: sezioni.auto ?? null,
      acqua: sezioni.acqua ?? null,
      eventi: sezioni.eventi ?? [],
      conti: sezioni.conti ?? null,
      mese: g ? ilMese(passati, g) : null,
      confronto: g
        ? ilConfronto({ passati, giornata: g, conSole: Boolean(dati.conSole), media: dati.media })
        : null,
      daSistemare: sistemare,
    };
    risposta.inBreve = inBreve(risposta);
    /* Ultima cosa prima di partire: nessun nome di chi abita, in nessun
     * testo. Ne' delle persone di Home Assistant ne' degli utenti. */
    const chiCe = (await this._chiCe()) ?? [];
    const nomi = [
      ...s.persone().map(([, stato]) => String(stato?.attributes?.friendly_name || "")),
      ...chiCe.map((uno) => String(uno?.nome || "")),
    ].filter(Boolean);
    return senzaNomiDiPersone(risposta, nomi);
  }

  /* `dispositivo`: il telefono di questo filo, gia' riconosciuto. `amministra`:
   * se chi lo tiene amministra la casa. Non solleva: un no e' una risposta. */
  async rispondi(detto, { dispositivo, amministra = false } = {}) {
    const id = detto?.id ?? null;
    const si = (result) => ({ id, type: "result", success: true, result });
    const no = (code, message) => ({
      id,
      type: "result",
      success: false,
      error: { code, message },
    });
    const telefono = dispositivo?.id;
    if (!telefono) return no("unauthorized", "prima bisogna entrare");
    const utente = dispositivo.utente || "";
    try {
      /* La pagina «La tua giornata»: solo chi ha un utente sul filo. */
      /* Le notifiche di Home Assistant anche qui: solo chi ha un utente. */
      if (this.daHomeAssistant.riconosce(detto.type))
        return await this.daHomeAssistant.rispondi(detto, {
          telefono,
          utente,
          amministra,
          si,
          no,
        });
      /* L'ultima ricarica a casa (kWh, quanti col sole, gli euro di rete,
       * fino a che percentuale): per il costo del viaggio in GdANav. Solo a
       * chi ha un utente, come la giornata; niente entita'.
       *
       * «Verifica i costi perche' non mi trovo: 1 € di energia per 3,5 kWh.»
       * Senza una ricarica che valesse GdANav usava il prezzo scritto nelle
       * sue opzioni (0,30 €/kWh di serie), mentre la casa il prezzo della sua
       * rete lo sa. Glielo si dice (`prezzo`: la media sulla settimana, o
       * `null` se nella plancia non c'e'), con le auto di cui la casa segue
       * la ricarica (`auto`: i nomi della plancia, `null` se la casa non ha
       * ancora guardato): cosi' quando manca qualcosa GdANav dice cosa,
       * invece di stimare in silenzio. */
      if (detto.type === LE_RICARICHE_DI_CASA) {
        if (!utente) return no("unauthorized", "le ricariche di casa si vedono da un utente");
        /* L'auto si vede solo da una plancia che ce l'ha. */
        if (
          this._laSuaPlancia(this.archivio.dati.telefoni[telefono], utente, amministra).spente.has(
            "ev",
          )
        )
          return si({ ricariche: [], prezzo: null, auto: null, sezioneSpenta: "ev" });
        let medio = null;
        try {
          medio = this.sentinella?.prezzoMedio?.(this.adesso(), this._valori()) ?? null;
        } catch (_errore) {
          medio = null;
        }
        return si({
          ricariche: this.diario?.ricaricheDiCasa?.() ?? [],
          prezzo: medio !== null ? { euroAlKwh: medio } : null,
          auto: this.diario?.autoSeguite?.() ?? null,
        });
      }
      if (detto.type === LA_GIORNATA) {
        if (!utente) return no("unauthorized", "la giornata della casa si vede da un utente");
        if (!this.premium)
          return no("premium-richiesto", "«La tua giornata» e' di GdAHome Premium");
        const sua = this._laSuaPlancia(this.archivio.dati.telefoni[telefono], utente, amministra);
        /* La giornata racconta tutta la casa: e' di chi ha la plancia di
         * casa, come il riepilogo della sera che la apre. */
        if (!sua.principale) return no("forbidden", "la giornata e' della plancia di casa");
        if (sua.spente.has("energy")) return no("forbidden", "l'energia non e' nella sua plancia");
        return si(await this.giornataDettagliata());
      }
      switch (detto.type) {
        case "ponte/notifiche/stato":
          return si(await this._stato(telefono, utente, amministra));
        case "ponte/notifiche/registra": {
          const gettone = String(detto.gettone || "");
          if (!GETTONE_BUONO.test(gettone)) return no("invalid_format", "gettone non valido");
          const voce = (this.archivio.dati.telefoni[telefono] ??= {
            impostazioni: impostazioniDiSerie(),
          });
          voce.gettone = gettone;
          /* Lo stesso telefono abbinato di nuovo (casa tolta e rimessa
           * nell'app) ha un abbinamento nuovo e lo stesso indirizzo di
           * Firebase. Il vecchio restava qui col suo indirizzo, e la casa
           * mandava due buste: quella nuova si apriva, quella vecchia — la
           * cui chiave il telefono non ha piu' — arrivava come «gdahome ·
           * nuova notifica». Un indirizzo e' di un abbinamento solo: l'ultimo
           * che lo dice. */
          for (const [altro, sua] of Object.entries(this.archivio.dati.telefoni))
            if (altro !== telefono && sua?.gettone === gettone) sua.gettone = "";
          voce.piattaforma = detto.piattaforma === "ios" ? "ios" : "android";
          voce.aggiornatoIl = this.adesso();
          this._ricordaLaPlancia(voce, detto);
          if (detto.lingua === "it" || detto.lingua === "en")
            voce.impostazioni = impostazioniPulite({ lingua: detto.lingua }, voce.impostazioni);
          this._salva();
          this.sincronizza();
          return si(await this._stato(telefono, utente, amministra));
        }
        case "ponte/notifiche/togli": {
          const voce = this.archivio.dati.telefoni[telefono];
          if (voce) {
            voce.gettone = "";
            this._salva();
            this.sincronizza();
          }
          return si({ fatto: true });
        }
        case "ponte/notifiche/imposta": {
          const voce = (this.archivio.dati.telefoni[telefono] ??= {
            gettone: "",
            impostazioni: impostazioniDiSerie(),
          });
          if (detto.impostazioni !== undefined)
            voce.impostazioni = impostazioniPulite(detto.impostazioni, voce.impostazioni);
          this._ricordaLaPlancia(voce, detto);
          this._salva();
          return si({ impostazioni: voce.impostazioni });
        }
        case "ponte/notifiche/prova": {
          const voce = this.archivio.dati.telefoni[telefono];
          if (!voce?.gettone)
            return no("not_found", "questo telefono non ha ancora chiesto le notifiche");
          if (!this.postino)
            return no("not_supported", "le notifiche passano dal centralino, e qui non c'e'");
          /* «Prova adesso» dall'editor di una personalizzata: arriva come
           * arriverebbe, col valore di adesso, ma solo a chi la sta scrivendo. */
          const regola = detto.regola ? personalizzataPulita(detto.regola) : null;
          if (detto.regola && !regola) return no("invalid_format", "la notifica non e' completa");
          /* La prova di una personalizzata legge il valore di adesso di
           * un'entita' qualunque: come farsene una, e' della plancia di casa. */
          if (
            regola &&
            amministra !== true &&
            !this.haLaPlanciaDiCasa(telefono, utente, amministra)
          )
            return no("forbidden", "le notifiche personalizzate sono della plancia di casa");
          /* «Prova: mandamela adesso» dal foglio di una voce: com'e' fatta
           * quella notifica, nello stile scelto, con numeri d'esempio. */
          const tipo = detto.tipo ?? detto.evento;
          /* Il movimento di prova e' quello di una telecamera di casa — una di
           * quelle scelte in «Quali» — con la sua foto, non l'«Ingresso»
           * d'esempio: «perche' mi dice movimento ingresso se il nome delle
           * telecamere sono altre», e la foto non arrivava mai. */
          const vero =
            !regola && tipo === "movimento"
              ? this._ilMovimentoDiProva(suDi(this.impostazioniDi(telefono), tipo).quali)
              : null;
          const esempio =
            !regola && tipo
              ? esempioDi(tipo, this.adesso(), vero ? { movimento: vero.dati } : {})
              : null;
          if (esempio && vero?.camera)
            Object.assign(esempio, { camera: vero.camera, conFoto: true });
          if (tipo && !regola && !esempio)
            return no("invalid_format", "di questa notifica non c'e' un esempio");
          /* Il riepilogo della sera, in Base, non c'e' nemmeno di prova. */
          if (tipo === "riepilogo" && !regola && !this.premium)
            return no("premium-richiesto", "il riepilogo della sera e' di GdAHome Premium");
          /* «Quando partire» lo manda il pianificatore dei viaggi, che e' di
           * Premium (`viaggi.js`, `sbloccato`): senza, nemmeno di prova. */
          if (tipo === "viaggi" && !regola && !this._viaggiSbloccati)
            return no("premium-richiesto", "i viaggi pianificati sono di Premium");
          /* In Base arrivano solo gli avvisi di sicurezza (`arrivaInBase`):
           * di prova solo quelli, e la prova di sempre. */
          if (regola && !this.premium)
            return no("premium-richiesto", "le notifiche personalizzate sono di GdAHome Premium");
          if (esempio && !this.premium && !arrivaInBase(esempio, { viaggi: this._viaggiSbloccati }))
            return no(
              "premium-richiesto",
              "in Base arrivano solo gli avvisi di sicurezza: il resto e' di GdAHome Premium",
            );
          const prova = regola
            ? this._provaDi(regola)
            : esempio || this._provaQualunque({ premium: this.premium });
          if (esempio) {
            /* Lo stile e' quello che la voce avra' davvero. */
            const imp = this.impostazioniDi(telefono);
            prova.stileDellaVoce = stileDi(imp, tipo);
            prova.suDellaVoce = suDi(imp, tipo);
          }
          const mandate = await this.consegna(prova, { soloA: telefono });
          if (!mandate) return no("not_sent", "non e' partita: riprova fra qualche minuto");
          return si({ mandata: true });
        }
        case "ponte/notifiche/personalizzata/salva":
          /* Una personalizzata guarda un'entita' qualunque della casa: chi
           * non ha la plancia di casa non se ne fa una da se'. Gliela fa chi
           * amministra, col suo nome. */
          if (amministra !== true && !this.haLaPlanciaDiCasa(telefono, utente, amministra))
            return no("forbidden", "le notifiche personalizzate sono della plancia di casa");
          return this._salvaUnaPersonalizzata(detto.regola, { utente, amministra, si, no });
        case "ponte/notifiche/personalizzata/togli":
          return this._togliUnaPersonalizzata(detto.regola, { utente, amministra, si, no });
        case "ponte/notifiche/azione":
          return this._unTasto(detto, { telefono, utente, si, no });
        /* Il mini video di un movimento (`i-filmati.js`): solo a chi e'
         * entrato con un utente che Home Assistant conosce ed e' attivo
         * adesso, col numero e la chiave che arrivano solo nella notifica
         * cifrata, e solo di una telecamera che quell'utente puo' vedere. Le
         * stesse promesse delle telecamere in `commissioni.js`. */
        case "ponte/notifiche/filmato": {
          if (!utente) return no("unauthorized", "i video si vedono da un utente");
          const chi = ((await this._chiCe()) || []).find((uno) => uno?.id === utente);
          if (!chi || chi.attivo === false)
            return no("unauthorized", "i video si vedono da un utente attivo");
          if (!this.premium) return no("premium-richiesto", "i mini video sono di Premium");
          const film = detto.film || {};
          if (!idBuono(film.id) || !chiaveBuona(film.chiave))
            return no("invalid_format", "video non valido");
          const video = await this.filmati?.leggi?.(film.id, film.chiave);
          const amministraDavvero = amministra === true || chi.amministratore === true;
          if (!video) {
            /* Un video rimasto senza fotogrammi lo si dice per quello che e',
             * a chi quella telecamera la vede: non «non c'e' piu'». */
            const vuoto = this.filmati?.vuoto?.(film.id);
            if (vuoto && this._vedeLaTelecamera(utente, amministraDavvero, vuoto.camera))
              return no("filmato-vuoto", vuoto.perche);
            return no("not_found", "questo video non c'e' piu'");
          }
          if (!this._vedeLaTelecamera(utente, amministraDavvero, video.camera))
            return no("not_found", "questo video non c'e' piu'");
          return si({
            camera: video.camera,
            quando: video.quando,
            fotogrammi: video.fotogrammi,
          });
        }
        default:
          return no("unknown_command", "questo ponte non conosce questa domanda");
      }
    } catch (errore) {
      this.registro.errore(`notifiche: ${errore?.message || errore}`);
      return no("ponte_notifiche", "non ha funzionato");
    }
  }

  /* La prova di sempre. In Base dice cosa prova: gli avvisi di sicurezza,
   * che sono quelli che arrivano. */
  _provaQualunque({ premium = true } = {}) {
    return {
      tipo: "prova",
      urgenza: "normale",
      chiave: "prova",
      quando: this.adesso(),
      parole: premium
        ? {
            it: {
              titolo: "✅ Notifica di prova",
              testo: "Se la leggi, le notifiche di questa casa arrivano.",
            },
            en: {
              titolo: "✅ Test notification",
              testo: "If you can read this, this home's notifications work.",
            },
          }
        : {
            it: {
              titolo: "✅ Prova degli avvisi di sicurezza",
              testo:
                "Se la leggi, gli avvisi di sicurezza di questa casa arrivano: fumo, gas, allagamento, antifurto scattato e campanello.",
            },
            en: {
              titolo: "✅ Safety alerts test",
              testo:
                "If you can read this, this home's safety alerts work: smoke, gas, water leak, alarm triggered and doorbell.",
            },
          },
      azioni: [],
    };
  }

  /* Una personalizzata come arriverebbe adesso. */
  _provaDi(regola) {
    const stato = this.sentinella.stati.get(regola.entita);
    const nome = String(stato?.attributes?.friendly_name || regola.entita).slice(0, 60);
    const unita = stato?.attributes?.unit_of_measurement
      ? ` ${stato.attributes.unit_of_measurement}`
      : "";
    const valore = stato ? `${stato.state}${unita} · ${nome}` : nome;
    const testo = [regola.testo, regola.conValore ? valore : ""].filter(Boolean).join(" · ");
    return {
      tipo: "prova",
      /* Di Premium, come le personalizzate (`arrivaInBase`). */
      imita: "personalizzata",
      urgenza: regola.urgenza,
      chiave: "prova",
      quando: this.adesso(),
      entita: regola.entita,
      parole: {
        it: { titolo: regola.titolo, testo: testo || nome },
        en: { titolo: regola.titolo, testo: testo || nome },
      },
      azioni: [],
    };
  }

  async _stato(telefono, utente, amministra) {
    const voce = this.archivio.dati.telefoni[telefono];
    /* Le stesse persone della plancia, coi suoi nomi: quelle di cui dire chi
     * arriva e chi esce. */
    const persone = this.sentinella.lePersone().map((v) => ({
      id: v.persona,
      nome: String(v.nome || v.persona).slice(0, 60),
    }));
    const chiCe = (await this._chiCe()) ?? [];
    /* Le voci che la sua plancia non ha non si offrono: chi ha una plancia
     * per le telecamere non sceglie «elettrodomestici finiti». */
    const plancia = this._laSuaPlancia(voce, utente, amministra);
    const categorie = Object.fromEntries(
      Object.entries(CATEGORIE)
        .map(([nome, voci]) => [
          nome,
          vociPerLaPlancia(voci, plancia.manca, { principale: plancia.principale }),
        ])
        .filter(([, voci]) => voci.length),
    );
    return {
      impostazioni: impostazioniPulite(voce?.impostazioni),
      registrato: Boolean(voce?.gettone),
      /* Senza un utente un telefono non riceve: l'app lo dice e propone di
       * riabbinarlo. */
      intestato: Boolean(utente),
      /* Le notifiche partono dal centralino: con «da fuori casa» spento non
       * c'e' nessuno che le porti. */
      centralino: Boolean(this.postino?.pronto ?? this.postino),
      categorie,
      /* La plancia con cui questo telefono riceve, e le sue sezioni spente. */
      plancia: plancia.profilo,
      sezioniSpente: [...plancia.spente].sort(),
      persone,
      /* Chi non amministra vede se stesso e le sue: i nomi degli altri
       * utenti, e le regole fatte per loro, non sono affar suo. */
      utenti: chiCe
        .filter((uno) => uno.attivo !== false && (amministra === true || uno.id === utente))
        .map((uno) => ({ id: uno.id, nome: uno.nome })),
      personalizzate: this.archivio.dati.personalizzate
        .filter((regola) => amministra === true || regola.chi.includes(utente))
        .map((regola) => ({
          ...regola,
          modificabile: this._puoToccare(regola, utente, amministra),
        })),
      io: utente,
      amministra: amministra === true,
      /* gdahome Premium: senza, l'app mette il lucchetto su «Elaborate» e su
       * ogni voce che non e' un avviso di sicurezza (`arrivaInBase`). */
      premium: this.premium,
      /* Se «Quando partire» arriva: gdanav Premium, che gdahome Premium
       * comprende. Senza, in Base, anche lei col lucchetto. */
      viaggi: this._viaggiSbloccati,
    };
  }

  /* Chi amministra tocca tutte le personalizzate; gli altri solo quelle che
   * vanno a loro e basta. */
  _puoToccare(regola, utente, amministra) {
    if (amministra === true) return true;
    return Boolean(utente) && regola.chi.length === 1 && regola.chi[0] === utente;
  }

  _salvaUnaPersonalizzata(detta, { utente, amministra, si, no }) {
    const regola = personalizzataPulita(detta);
    if (!regola) return no("invalid_format", "la notifica non e' completa");
    if (!regola.chi.length && utente) regola.chi = [utente];
    const elenco = this.archivio.dati.personalizzate;
    const dove = elenco.findIndex((una) => una.id === regola.id);
    if (dove >= 0 && !this._puoToccare(elenco[dove], utente, amministra))
      return no("unauthorized", "questa notifica la cambia chi amministra la casa");
    if (!this._puoToccare(regola, utente, amministra))
      return no("unauthorized", "una notifica per altri la fa chi amministra la casa");
    if (dove < 0 && elenco.length >= PERSONALIZZATE_AL_PIU)
      return no("too_many", `al massimo ${PERSONALIZZATE_AL_PIU} notifiche personalizzate`);
    if (dove >= 0) elenco[dove] = regola;
    else elenco.push(regola);
    this._salva();
    return si({ regola });
  }

  _togliUnaPersonalizzata(id, { utente, amministra, si, no }) {
    const elenco = this.archivio.dati.personalizzate;
    const dove = elenco.findIndex((una) => una.id === id);
    if (dove < 0) return si({ fatto: true });
    if (!this._puoToccare(elenco[dove], utente, amministra))
      return no("unauthorized", "questa notifica la toglie chi amministra la casa");
    elenco.splice(dove, 1);
    this._salva();
    return si({ fatto: true });
  }

  /* «Ha mangiato» dalla notifica della pappa: l'animale `id` con la pappa
   * segnata adesso, scritto come lo scrive la plancia (`animali-section.js`),
   * e solo se nessuno ha cambiato la configurazione nel frattempo. */
  _segnaLaPappa(id) {
    let scatto;
    try {
      scatto = this.configurazione?.leggi?.(PROFILO_PRINCIPALE)?.snapshot;
    } catch (_errore) {
      return false;
    }
    const valori = scatto?.values;
    if (!valori) return false;
    let grezzo = valori.cd_animali;
    const eraTesto = typeof grezzo === "string";
    try {
      if (eraTesto) grezzo = JSON.parse(grezzo);
    } catch (_errore) {
      return false;
    }
    if (!Array.isArray(grezzo)) return false;
    const animali = normalizzaAnimali(grezzo);
    const posto = animali.findIndex((voce) => voce.id === id);
    if (posto < 0) return false;
    animali[posto] = conLaPappa(animali[posto], new Date(this.adesso()).toISOString());
    try {
      const esito = this.configurazione.scrivi(
        PROFILO_PRINCIPALE,
        { ...valori, cd_animali: eraTesto ? JSON.stringify(animali) : animali },
        {
          keys_revision: scatto.keys_revision,
          writer_generation: scatto.writer_generation,
          updated_at: this.adesso(),
          expected_revision: scatto.revision,
        },
      );
      return esito?.status === "saved" || esito?.status === "unchanged";
    } catch (_errore) {
      return false;
    }
  }

  /* Un tasto premuto sotto una notifica. */
  async _unTasto(detto, { telefono, utente, si, no }) {
    const tasti = this._tasti.get(String(detto.notifica || ""));
    if (!tasti || tasti.telefono !== telefono || tasti.scade <= this.adesso())
      return no("not_found", "questa notifica e' scaduta");
    const azione = tasti.azioni[String(detto.azione || "")];
    if (!azione) return no("not_found", "questo tasto non c'e'");
    /* Una volta sola: un secondo tocco, o un messaggio rigiocato, non rifa'. */
    delete tasti.azioni[String(detto.azione)];
    if (azione.prova)
      return no("not_supported", "era una notifica di prova: il tasto non fa niente");
    if (azione.piuTardi) {
      this._rimandati.set(`${telefono}|${azione.chiave}`, this.adesso() + ORA);
      return si({ fatto: true });
    }
    /* «Va bene così» (e «Fatto», «Ok»): come «Più tardi», ma per dodici ore.
     * Chi l'ha detto ha visto, e fino a domani quella cosa a quel telefono non
     * si ridice. Non tocca niente in Home Assistant, e gli altri telefoni la
     * ricevono come prima. */
    if (azione.basta) {
      this._rimandati.set(`${telefono}|${azione.chiave}`, this.adesso() + BASTA_PER);
      return si({ fatto: true });
    }
    /* «Restano così» e «Va bene stanotte»: l'assistente lo ricorda per
     * tutta la casa (`capire-la-casa.js`). Non toccano niente in Home
     * Assistant: dicono solo cosa non proporre piu'. */
    if (azione.resta) {
      this.sentinella.capire.resta(azione.resta);
      this.sentinella.capire.scrivi();
      return si({ fatto: true });
    }
    if (azione.vaBene) {
      for (const id of azione.vaBene) this.sentinella.capire.vaBeneStanotte(id);
      this.sentinella.capire.scrivi();
      return si({ fatto: true });
    }
    /* «C'è qualcuno»: in casa c'e' chi Home Assistant non conosce (la
     * suocera, la baby-sitter). Fino a quando non torna una persona di Home
     * Assistant il movimento con la casa vuota tace, per tutta la casa. Non
     * tocca niente in Home Assistant. */
    if (azione.qualcuno) {
      this.sentinella.qualcunoInCasa();
      return si({ fatto: true });
    }
    if (!utente || (this.utenti && !(await this.utenti.eVivo(utente).catch(() => false))))
      return no("unauthorized", "l'utente di questo telefono non c'e' piu'");
    /* «Ha mangiato»: la pappa si segna come dalla scheda dell'animale, nella
     * configurazione della plancia, e i telefoni e il tablet la vedono. */
    if (azione.pappa) {
      if (!this._segnaLaPappa(azione.pappa))
        return no("not_found", "questo animale non c'e' piu' nella plancia");
      this.registro.info(`la pappa segnata dalla notifica`);
      return si({ fatto: true });
    }
    /* Un tasto di una notifica di Home Assistant: torna a Home Assistant come
     * lo manda la sua app, `mobile_app_notification_action` con l'azione, e
     * le automazioni che lo aspettano vanno avanti. Non comanda niente da se'. */
    if (azione.haAzione) {
      await this.casa.chiedi({
        type: "fire_event",
        event_type: "mobile_app_notification_action",
        event_data: { action: azione.haAzione },
      });
      this.registro.info(`dal tasto di una notifica di Home Assistant`);
      return si({ fatto: true });
    }
    const { dominio, servizio, entita, dati } = azione.servizio;
    if (!SERVIZI_DEI_TASTI.has(`${dominio}.${servizio}`))
      return no("unauthorized", "questo tasto no");
    /* L'unico dato che un tasto porta e' la voce di un menu (l'inserimento su
     * misura con un `select`): scritta dal ponte quando ha preparato il tasto. */
    const opzione =
      servizio === "select_option" && typeof dati?.option === "string"
        ? dati.option.slice(0, 100)
        : null;
    await this.casa.chiedi({
      type: "call_service",
      domain: dominio,
      service: servizio,
      target: { entity_id: entita },
      ...(opzione ? { service_data: { option: opzione } } : {}),
    });
    this.registro.info(`dal tasto di una notifica: ${dominio}.${servizio}`);
    return si({ fatto: true });
  }
}

/* ─── Il cielo di domani ─────────────────────────────────────────────────── */

const CIELI = Object.freeze({
  sunny: "sole",
  "clear-night": "sole",
  partlycloudy: "poco",
  cloudy: "nuvole",
  fog: "nuvole",
  windy: "nuvole",
  "windy-variant": "nuvole",
  rainy: "pioggia",
  pouring: "pioggia",
  "lightning-rainy": "pioggia",
  lightning: "pioggia",
  snowy: "pioggia",
  "snowy-rainy": "pioggia",
  hail: "pioggia",
});

/**
 * Dalla previsione oraria di Home Assistant, il cielo di domani alle 9, 11,
 * 13, 15 e 17, fino a che ora c'e' il sole (dalle nove in poi, senza
 * interruzioni), e se piove. `null` se domani nella previsione non c'e'.
 */
export function cieloDiDomani(previsione, adesso) {
  const domani = new Date(adesso);
  domani.setDate(domani.getDate() + 1);
  const giorno = domani.toDateString();
  const perOra = new Map();
  /* La temperatura di ogni ora di domani, per la massima. */
  const gradi = [];
  for (const una of Array.isArray(previsione) ? previsione : []) {
    const quando = new Date(Date.parse(una?.datetime || ""));
    if (Number.isNaN(quando.getTime()) || quando.toDateString() !== giorno) continue;
    perOra.set(quando.getHours(), CIELI[una?.condition] || "nuvole");
    const t = Number(una?.temperature);
    if (una?.temperature !== null && una?.temperature !== undefined && Number.isFinite(t))
      gradi.push(t);
  }
  if (!perOra.size) return null;
  const met = [9, 11, 13, 15, 17].filter((h) => perOra.has(h)).map((h) => [h, perOra.get(h)]);
  let soleFino = null;
  for (let h = 9; h <= 18; h += 1) {
    const cielo = perOra.get(h);
    if (cielo === undefined) continue;
    if (cielo === "sole" || cielo === "poco") soleFino = `${String(h + 1).padStart(2, "0")}:00`;
    else break;
  }
  if (soleFino && Number(soleFino.slice(0, 2)) < 12) soleFino = null;
  const pioggia = [...perOra.entries()].some(([h, c]) => h >= 8 && h <= 20 && c === "pioggia");
  /* Da che ora c'e' il sole, per «Auto: ricarica dalle 10». */
  let soleDa = null;
  for (let h = 8; h <= 17 && soleFino; h += 1)
    if (perOra.get(h) === "sole" || perOra.get(h) === "poco") {
      soleDa = h;
      break;
    }
  return {
    met,
    soleFino,
    pioggia,
    max: gradi.length ? Math.round(Math.max(...gradi) * 10) / 10 : null,
    soleDa,
  };
}

/* ─── Gli esempi ─────────────────────────────────────────────────────────── */

/**
 * Una notifica d'esempio di quel tipo, coi numeri dei disegni approvati: per
 * «Prova: mandamela adesso» e per le prove. `null` per un tipo che non
 * racconta niente.
 */
export function esempioDi(tipo, adesso = Date.now(), opzioni = {}) {
  const esempio = unEsempio(tipo, adesso, opzioni);
  /* La categoria di quella vera: sul telefono sceglie il canale. E quale
   * imita: in Base arriva solo se e' un avviso di sicurezza (`arrivaInBase`). */
  return esempio ? { ...esempio, categoria: categoriaDi(tipo), imita: tipo } : null;
}

/* I tasti di un esempio: com'e' scritto quello vero, senza niente da fare.
 * Una prova non comanda la casa. */
const soloEtichette = (azioni) =>
  azioni.map((una) => ({
    id: una.id,
    parole: una.parole,
    ...(una.apre ? { apre: true } : {}),
    ...(una.guardia ? { guardia: true } : {}),
  }));

function unEsempio(tipo, adesso, opzioni = {}) {
  const curva = [
    30, 1900, 2050, 1980, 400, 180, 160, 170, 150, 160, 170, 600, 620, 180, 170, 160, 600, 650, 700,
    300, 120, 110, 400, 450, 380, 60, 40, 20, 10,
  ];
  const sole = [
    1500, 1480, 1450, 1420, 400, 180, 160, 170, 150, 160, 170, 600, 620, 180, 170, 160, 600, 650,
    600, 300, 120, 110, 350, 300, 250, 60, 40, 20, 10,
  ];
  const base = { tipo: "prova", urgenza: "normale", chiave: "prova", quando: adesso, azioni: [] };
  const conParole = (evento, comporre, dati) => {
    const it = comporre(dati, "it");
    const en = comporre(dati, "en");
    return {
      ...evento,
      componi: { tipo: Object.keys(COMPOSITORI).find((k) => COMPOSITORI[k] === comporre), dati },
      parole: {
        it: { titolo: it.titolo, testo: it.testo },
        en: { titolo: en.titolo, testo: en.testo },
      },
    };
  };
  switch (tipo) {
    case "elettrodomestici":
      return conParole(base, COMPOSITORI.ciclo, {
        nome: "Lavatrice",
        genere: "lavatrice",
        conSole: true,
        fascia: "F1",
        ciclo: {
          da: "15:50",
          a: "17:42",
          min: 112,
          kwh: 0.94,
          sole: 0.72,
          batt: 0,
          rkwh: 0.26,
          eur: 0.05,
          reur: 0.05,
          senza: 0.16,
          w: curva,
          s: sole,
          meglio: null,
        },
      });
    case "riepilogo": {
      const p = [0, 0, 0, 0, 0, 0, 1, 5, 14, 25, 35, 43, 48, 49, 46, 39, 29, 17, 6, 1, 0, 0, 0, 0];
      const c = [4, 3, 3, 3, 3, 3, 5, 9, 7, 6, 19, 21, 8, 7, 6, 7, 12, 9, 14, 22, 16, 10, 7, 5];
      return conParole(
        { ...base, azioni: TASTI_DEL_RIEPILOGO.map((t) => ({ ...t })) },
        COMPOSITORI.riepilogo,
        {
          giornata: {
            d: new Date(adesso).toISOString().slice(0, 10),
            sole: 18.4,
            casa: 16.7,
            presi: 3.1,
            ceduti: 4.8,
            usato: 13.6,
            quotaInCasa: 0.74,
            euroRete: 0.52,
            risparmio: 2.41,
            picco: 4.9,
            piccoIl: "13:10",
            p,
            c,
            perFascia: {},
            cicli: [],
          },
          conSole: true,
          ieri: 16.4,
          media: 15.1,
          record: "mese",
          colSole: ["Lavatrice", "Lavastoviglie"],
          piuAcceso: null,
          batteria: 62,
          domani: {
            met: [
              [9, "sole"],
              [11, "sole"],
              [13, "sole"],
              [15, "poco"],
              [17, "nuvole"],
            ],
            soleFino: "15:00",
            pioggia: false,
          },
          fasce: { nomi: {}, piuBassa: null },
          daSistemare: { batterie: 1, spenti: 0, aggiornamenti: 1 },
          inCoda: [],
        },
      );
    }
    case "blackout":
      return conParole({ ...base, urgenza: "urgente" }, COMPOSITORI.blackout, {
        nome: "UPS di casa",
        carica: 96,
        minuti: 25,
        watt: 180,
        dalle: "18:04",
        fase: "via",
      });
    case "movimento":
      return conParole(base, COMPOSITORI.movimento, {
        nome: "Ingresso",
        cam: "Ingresso",
        ora: "18:22",
        secondi: "18:22:07",
        vuota: true,
        notte: false,
        /* Con la casa vera, quando c'e': la telecamera scelta e l'ora di
         * adesso (vedi `_ilMovimentoDiProva`). */
        ...(opzioni.movimento || {}),
      });
    case "antifurto":
      return conParole({ ...base, urgenza: "urgente" }, COMPOSITORI.antifurto, {
        nome: "Antifurto",
        zona: "Finestra cucina",
        ora: "18:22",
        modo: "Totale",
        dalle: "08:10",
        sirena: true,
        ev: [
          ["18:22", "Finestra cucina · aperta", "r"],
          ["18:21", "Movimento · Cucina", "a"],
        ],
      });
    case "ingresso":
      /* Col conto alla rovescia, come una centrale che dice il suo tempo. */
      return {
        ...base,
        urgenza: "urgente",
        vale: 45 * 1000,
        conta: true,
        parole: paroleDellIngresso("Antifurto di casa", 45),
        azioni: soloEtichette([
          { id: "disinserisci", parole: { it: "Disinserisci", en: "Disarm" }, guardia: true },
          tastoGuarda(),
        ]),
      };
    /* Quelle senza racconto: le parole e i tasti delle regole vere
     * (`sentinella.js`, `viaggi.js`), con una casa d'esempio. Niente nomi di
     * persone: «Persona 1». */
    case "allarmi":
      return {
        ...base,
        urgenza: "urgente",
        parole: paroleDellAllarme("moisture", "Bagno"),
        azioni: soloEtichette([tastoGuarda()]),
      };
    case "campanello":
      /* Come una chiamata, col tasto del cancello. */
      return {
        ...base,
        urgenza: "urgente",
        chiamata: true,
        parole: paroleDelCampanello("Porta d'ingresso"),
        azioni: soloEtichette(
          tastiDelCampanello({ dominio: "cover", servizio: "open_cover", entita: [] }),
        ),
      };
    case "inserimenti":
      return {
        ...base,
        parole: paroleDellInserimento("armed_away", "Antifurto di casa", "Persona 1"),
        azioni: soloEtichette([tastoGuarda()]),
      };
    case "uscito":
      return {
        ...base,
        parole: paroleDellUscito("Persona 1"),
        azioni: soloEtichette(tastiDellUscito("alarm_control_panel.casa")),
      };
    case "aperture":
      return {
        ...base,
        parole: paroleDellApertura({
          dove: "Garage",
          cosa: cosaApre("cover.garage", "Garage", "garage"),
          vuota: true,
          da: 25 * MINUTO,
          ultima: "9:12",
        }),
        azioni: soloEtichette(tastiDellApertura("cover.garage", { copertura: true, vuota: true })),
      };
    case "frigo":
      return {
        ...base,
        parole: paroleDelFrigoCaldo({
          nome: "Congelatore",
          valore: "-9.5",
          unita: "°C",
          da: 20 * MINUTO,
        }),
      };
    case "animali":
      return {
        ...base,
        parole: paroleDellaPappa({ nome: "", specie: "gatto", da: 12 * ORA }),
        azioni: soloEtichette([
          { id: "pappa", parole: { it: "Ha mangiato", en: "Fed" } },
          { id: "guarda", parole: { it: "Guarda", en: "View" }, apre: true },
        ]),
      };
    case "pioggia":
      return {
        ...base,
        parole: paroleDellaPioggia(["Finestra cucina", "Finestra camera"], { fra: 15 }),
      };
    case "arrivi":
      return { ...base, urgenza: "bassa", parole: paroleDellArrivo("Persona 1", true) };
    case "suggerimenti":
      return {
        ...base,
        urgenza: "bassa",
        parole: paroleDelleLuci({
          per: 45 * MINUTO,
          accese: ["Cucina", "Soggiorno"],
          lasciate: ["Acquario"],
        }),
        azioni: soloEtichette(tastiDelleLuci(["light.cucina", "light.soggiorno"])),
      };
    case "viaggi":
      return {
        ...base,
        parole: paroleDellAvviso({
          minuti: 10,
          nome: "Ufficio",
          arrivo: "09:00",
          partenza: adesso + 10 * MINUTO,
          stimata: true,
        }),
        azioni: soloEtichette(tastiDellAvviso({ entity: "cover.garage" })),
      };
    default:
      return null;
  }
}
