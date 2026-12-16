import {
  DATI_DEI_MODULI,
  EVCC_DEI_MODULI,
  TELECAMERE_DEI_MODULI,
  hydrateCanonicalRuntime,
  store
} from "../chunk-S7L5P5KJ.js";
import {
  createRenderCoordinator
} from "../chunk-GHJ4CBEF.js";
import {
  BUILD_INFO
} from "../chunk-OD4XUONZ.js";
import "../chunk-ZN3SALEE.js";
import {
  SCHEMA_VERSION
} from "../chunk-5S7PXJ3Q.js";
import "../chunk-WXPJNU7Q.js";

// legacy/modules-entry-muro.js
var MODULES_VERSION = 14;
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
  renderCurrentEditor() {
  },
  renderDropdowns() {
    globalThis.cdFillRoomSelects?.();
  },
  renderDashboard() {
    globalThis.render?.();
  }
});
var DashboardModernModules = Object.freeze({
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
    modulesUrl: import.meta.url
  })
});
globalThis.DashboardModernModules = DashboardModernModules;
hydrateCanonicalRuntime();
var modules_entry_muro_default = DashboardModernModules;
export {
  MODULES_VERSION,
  modules_entry_muro_default as default
};
