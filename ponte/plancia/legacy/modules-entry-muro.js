/* L'ingresso dei moduli sul pannello a muro.
 *
 * Al posto di `modules-entry.js` nella pagina del pannello (`muro.html`, che
 * il ponte serve al pannello: vedi `ponte/src/pacco-della-plancia.js`). Il
 * guscio ci trova quello che chiede a `DashboardModernModules` su qualunque
 * schermo — il magazzino, i dati, le telecamere, evcc, la versione — e niente
 * di quello che sul pannello non si apre mai: gli editor della
 * Configurazione, la chat di assistenza, le Segnalazioni, i ritocchi della
 * plancia del telefono. Non sono spenti: non ci sono, e il pannello non li
 * scarica nemmeno.
 *
 * Le sezioni le porta `src/sections/muro-runtime.js`, che `config.js` chiede
 * quando il guscio e' pronto (`__DASHBOARDMODERN_PACCO_SEZIONI__`). */
import { BUILD_INFO } from "./build-info.js";
import { SCHEMA_VERSION } from "../src/core/device-model.js";
import { createRenderCoordinator } from "../src/core/renderers.js";
import {
  DATI_DEI_MODULI,
  EVCC_DEI_MODULI,
  TELECAMERE_DEI_MODULI,
  hydrateCanonicalRuntime,
  store,
} from "./nucleo-dei-moduli.js";

/* La stessa del guscio intero: e' il contratto con i moduli, non il nome
 * dell'ingresso. */
export const MODULES_VERSION = 14;

/* Il ponte fra il magazzino e i disegni del guscio, senza la parte degli
 * editor: sul pannello la Configurazione non si apre. */
createRenderCoordinator(store, {
  renderSection(section) {
    if (section === "appliances") {
      globalThis.renderAppliances?.();
      globalThis.renderApplianceSection?.(true);
    } else if (section === "cameras") {
      const grid = globalThis.document?.getElementById?.("cam-grid");
      if (grid) grid._sig = "";
      globalThis.buildCamCards?.();
      globalThis.refreshCameras?.();
    } else if (section === "rooms") {
      globalThis.buildTempCards?.();
      globalThis.renderTemperature?.();
    }
  },
  renderEnergyReport() {
    globalThis.cdRebuildReportDevices?.();
    globalThis.buildReportSelect?.();
  },
  renderNavbar() {
    globalThis.cdApplyNavVis?.();
  },
  renderRoomSelectors() {
    globalThis.cdFillRoomSelects?.();
  },
  renderCurrentEditor() {},
  renderDropdowns() {
    globalThis.cdFillRoomSelects?.();
  },
  renderDashboard() {
    globalThis.render?.();
  },
});

const DashboardModernModules = Object.freeze({
  version: MODULES_VERSION,
  soloMuro: true,
  data: DATI_DEI_MODULI,
  telecamere: TELECAMERE_DEI_MODULI,
  evcc: EVCC_DEI_MODULI,
  store,
  hydrateCanonicalRuntime,
  diagnostics: Object.freeze({
    BUILD_INFO,
    MODULES_VERSION,
    SCHEMA_VERSION,
    htmlUrl: globalThis.location?.href,
    modulesUrl: import.meta.url,
  }),
});

globalThis.DashboardModernModules = DashboardModernModules;

hydrateCanonicalRuntime();
export default DashboardModernModules;
