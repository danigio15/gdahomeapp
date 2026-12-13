/* Il nucleo dei moduli: quello che il guscio chiede a `DashboardModernModules`
 * su qualunque schermo.
 *
 * Il magazzino della configurazione, i dati delle stanze e degli apparecchi,
 * le strade delle telecamere, le modalita' di evcc e il primo disegno dopo
 * che il guscio e' pronto. Stavano dentro `modules-entry.js`, insieme agli
 * editor della Configurazione, alla chat di assistenza e ai ritocchi della
 * plancia del telefono; sono qui perche' li usa anche l'ingresso del pannello
 * a muro (`modules-entry-muro.js`), che tutto il resto non lo porta.
 *
 * Una sola copia per i due ingressi: il magazzino e' uno per pagina, e due
 * strade che lo creano ognuna a modo suo finirebbero col dire due cose
 * diverse della stessa casa. */
import {
  applianceGroups,
  applianceEnergyReport,
  applianceMedia,
  applianceName,
  applianceRoomId,
  applianceState,
  controllableEntity,
  normalizeCamera,
  normalizeCameras,
  normalizeRooms,
  isConfiguredRoom,
  removeCamera,
  saveCamera,
  stableRoomId,
} from "../src/legacy/dashboard-data.js";
import { runSteps, stepReporter } from "../src/core/runtime-steps.js";
import { DashboardStore } from "../src/core/dashboard-store.js";
import { daProvare, diagnosi, siSveglia, strategieDellaTelecamera } from "../src/core/strategie-telecamera.js";
import { capacitaDellaTelecamera, vaDiretta } from "../src/sections/telecamera-capacita-section.js";
import { go2rtcRaggiungibile, stradaAppenaCaduta } from "../src/sections/telecamera-subito-section.js";
import {
  eIlModoIntelligente,
  iModiDiEvcc,
  iValoriDelSempre,
  ilModoAcceso,
  ilSempreEInVigore,
  ilValoreDelSempreAcceso,
  laFilaDelSempreServe,
} from "../src/core/le-modalita-di-evcc.js";
import { getDeviceDisplayName, getDeviceVisual, normalizeDevice } from "../src/core/device-model.js";
import { IMPIANTO_SCELTO_KEY, plantAt } from "../src/core/energy-plants.js";
import { canonicalReportDevices } from "../src/core/energy-projection.js";

export const store = new DashboardStore({
  sync: async () => {
    globalThis.cdMarkDirty?.();
    return globalThis.cdSyncPush?.();
  },
  onStatus: (status) => globalThis.dispatchEvent?.(new CustomEvent("dashboardmodern:status", { detail: status })),
});
/* La migrazione non puo' portare giu' la plancia (#533).
 *
 * Questa riga sta al primo livello del modulo, e sopra ci passa tutto: il ponte
 * verso le chiavi storiche, la proiezione delle sostituzioni, il coordinatore
 * dei disegni e — alla fine dell'ingresso — `DashboardModernModules`.
 * Un'eccezione qui non lasciava «una migrazione a meta'»: lasciava una plancia
 * senza NIENTE di moderno, perche' il modulo smetteva di essere valutato e
 * quell'oggetto non nasceva. E' cosi' che un gruppo mancante nello stato
 * dell'energia ha fatto sparire i widget della Home, i flussi dell'Energia e
 * la grafica del popup delle finestre tutti insieme, a chi aveva quei cinque
 * alias configurati.
 *
 * Una migrazione che inciampa e' un guaio da guardare — e infatti si scrive in
 * console — ma lo stato in memoria e' quello che e' e la plancia lo sa
 * disegnare lo stesso. Fermare tutto il resto non ripara niente: aggiunge un
 * secondo guasto, molto piu' grande, al primo. */
try { store.migrate(); } catch (error) { globalThis.console?.error?.("[DashboardModern] migrazione dello stato non riuscita", error); }
store.installLegacyWriteBridge();
export const applyRuntimeProjection = () =>
  globalThis.cdApplyCanonicalOverrides?.(store.getSection("entityOverrides"));
applyRuntimeProjection();
store.subscribe((change) => {
  if (change.status === "optimistic" || change.status === "rollback") applyRuntimeProjection();
});

/* L'impianto che si sta configurando: la maschera mostra I SUOI campi e ogni
 * scrittura torna a lui. Senza, il secondo impianto era una quinta di teatro:
 * la scheda mostrava le entita' del primo, e quello che si scriveva finiva
 * addosso al primo — «ho configurato due impianti ma non legge i dati il
 * secondo». Con un impianto solo esce la stringa vuota, cioe' il primo, cioe'
 * esattamente com'era prima. */
export const impiantoAperto = () => String(globalThis.localStorage?.getItem(IMPIANTO_SCELTO_KEY) ?? "").trim();

/* Le voci del Report, dell'impianto che si sta guardando (#527).
 *
 * Il guscio storico chiede questa lista con due argomenti soli e non sa niente
 * di impianti: l'impianto quindi glielo si mette qui, che e' l'unico punto in
 * cui la funzione pura incontra la plancia viva. Con un impianto solo `plantAt`
 * torna il primo e non cambia niente per nessuno. */
export const reportDelPiano = (appliances, loads, states) =>
  canonicalReportDevices(
    appliances,
    loads,
    states,
    {
      ...plantAt(store.getSection("energy") || {}, impiantoAperto()),
      stanze: store.getSection("rooms") || [],
    },
  );

/* Le strade della telecamera per la fila del guscio, con quello che la plancia
 * sa e il guscio no (#164): che flussi ha dichiarato Home Assistant, se il
 * nome del flusso go2rtc da qui si raggiunge, quale strada il popup ha
 * appena provato col suo tempo intero, e se il go2rtc di casa questa
 * telecamera la da' dritta. Senza, la fila sceglieva con i soli
 * attributi — che dal 2025.6 non dicono piu' niente — e a una Ring caduta sul
 * WebRTC proponeva un HLS che non ha. Quello che il guscio passa vince: lui
 * sa del browser. */
function strategieDellaTelecameraDiCasa(cam = {}, stato = {}, opzioni = {}) {
  const entity = String(cam?.entity ?? "").trim();
  return strategieDellaTelecamera(cam, stato, {
    capacita: capacitaDellaTelecamera(entity),
    go2rtcRaggiungibile: go2rtcRaggiungibile(),
    diretta: vaDiretta(entity),
    appenaCaduta: stradaAppenaCaduta(entity),
    ...opzioni,
  });
}

/* Le tre porte che il guscio usa, uguali su ogni schermo. */
export const DATI_DEI_MODULI = Object.freeze({
  canonicalReportDevices: reportDelPiano,
  getDeviceDisplayName,
  getDeviceVisual,
  normalizeDevice,
  stableRoomId,
  normalizeRooms,
  isConfiguredRoom,
  applianceRoomId,
  applianceGroups,
  applianceEnergyReport,
  applianceMedia,
  applianceName,
  applianceState,
  controllableEntity,
  normalizeCamera,
  normalizeCameras,
  saveCamera,
  removeCamera,
});

/* Come si apre una telecamera: la scelta delle strade e delle attese sta in
 * un modulo puro, e il runtime la chiede a lui invece di averla scritta
 * dentro. E' l'unico modo perche' quella scelta si possa provare senza una
 * Ring in casa. */
export const TELECAMERE_DEI_MODULI = Object.freeze({
  strategieDellaTelecamera: strategieDellaTelecameraDiCasa,
  daProvare,
  diagnosi,
  siSveglia,
});

/* Le modalita' di ricarica: quali tasti disegnare e quale accendere. evcc le
 * ha rinominate una volta (`pv` → `smart`) e i tasti sono rimasti spenti per
 * giorni; adesso i nomi non stanno piu' nel guscio, stanno nell'entita', e il
 * guscio li chiede qui. */
export const EVCC_DEI_MODULI = Object.freeze({
  iModiDiEvcc,
  ilModoAcceso,
  eIlModoIntelligente,
  iValoriDelSempre,
  ilSempreEInVigore,
  ilValoreDelSempreAcceso,
  laFilaDelSempreServe,
});

let canonicalRuntimeHydrated = false;
export function hydrateCanonicalRuntime() {
  if (canonicalRuntimeHydrated) return false;
  if (!globalThis.__DASHBOARDMODERN_LEGACY_READY__ || globalThis.document?.readyState === "loading") {
    globalThis.addEventListener?.("dashboardmodern:legacy-ready", hydrateCanonicalRuntime, {
      once: true,
    });
    return false;
  }
  canonicalRuntimeHydrated = true;
  // Ogni passo per conto suo: se uno cade, la visibilita' delle sezioni e il
  // disegno partono lo stesso, invece di restare indietro con lui.
  runSteps(
    [
      ["applyRuntimeProjection", () => applyRuntimeProjection()],
      ["cdRebuildReportDevices", () => globalThis.cdRebuildReportDevices?.()],
      ["buildReportSelect", () => globalThis.buildReportSelect?.()],
      ["cdApplyNavVis", () => globalThis.cdApplyNavVis?.()],
      ["renderAppliances", () => globalThis.renderAppliances?.()],
      ["renderApplianceSection", () => globalThis.renderApplianceSection?.(true)],
      ["buildDeviceCards", () => globalThis.buildDeviceCards?.()],
      ["render", () => globalThis.render?.()],
    ],
    { onError: stepReporter(globalThis.console, "avvio") },
  );
  return true;
}
