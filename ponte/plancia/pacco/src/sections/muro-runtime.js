import {
  LEGACY_SECTION_KEYS,
  dichiaraDipinta,
  installConnectionRecoverySection,
  installEnergySection,
  installGuscioQuandoServe,
  installI18nSection,
  installIconeLeggibiliSection,
  installIndirizzoDiCasa,
  installLaPlanciaSiAggiorna,
  installLegacySections,
  installLiveUiSection,
  installMediaPlayer,
  installPlanciaAMuro,
  installStateEventGate,
  installTavolozzeSection,
  installThemeFoundationSection
} from "../../chunk-DGO4TOEV.js";
import {
  CONFIG_KEYS,
  installaLoStileDeiRiquadri
} from "../../chunk-MFES4H2E.js";
import {
  installHostedBridgeGuard,
  installTelecameraWebRtc
} from "../../chunk-3VU6V776.js";
import "../../chunk-4JB7FPEY.js";
import "../../chunk-TLUEIUXH.js";
import {
  senzaCadere
} from "../../chunk-5S7PXJ3Q.js";
import "../../chunk-WXPJNU7Q.js";

// src/sections/muro-runtime.js
var root = globalThis;
var RUNTIME_KEY = "__DASHBOARDMODERN_SECTION_RUNTIME__";
var INSTALLING_KEY = "__DASHBOARDMODERN_SECTION_RUNTIME_INSTALLING__";
var SEZIONI_DEL_MURO = Object.freeze([
  "il-guscio-disegna-quando-serve",
  "indirizzo-di-casa",
  "i18n",
  "theme-foundation",
  "tavolozze",
  "icone-leggibili",
  "hosted-bridge-guard",
  ...LEGACY_SECTION_KEYS,
  "energy",
  "state-event-gate",
  "connection-recovery",
  "la-plancia-si-aggiorna",
  "live-ui",
  "telecamera-webrtc",
  "media-player",
  "lo-stile-dei-riquadri",
  "plancia-a-muro"
]);
function installMuroRuntime() {
  if (root[RUNTIME_KEY]?.installed) return root[RUNTIME_KEY];
  if (root[INSTALLING_KEY]) return root[RUNTIME_KEY] || null;
  root[INSTALLING_KEY] = true;
  root.__DASHBOARDMODERN_SOLO_MURO__ = true;
  try {
    senzaCadere(installGuscioQuandoServe);
    senzaCadere(installIndirizzoDiCasa);
    senzaCadere(installI18nSection);
    senzaCadere(installThemeFoundationSection);
    senzaCadere(installTavolozzeSection);
    senzaCadere(installIconeLeggibiliSection);
    senzaCadere(installHostedBridgeGuard);
    senzaCadere(installLegacySections);
    senzaCadere(installEnergySection);
    senzaCadere(
      () => installStateEventGate(root.DashboardModernEnergyService?.broker, root, {
        chiavi: CONFIG_KEYS
      }),
      "installStateEventGate"
    );
    senzaCadere(installConnectionRecoverySection);
    senzaCadere(installLaPlanciaSiAggiorna);
    senzaCadere(installLiveUiSection);
    senzaCadere(installTelecameraWebRtc);
    senzaCadere(installMediaPlayer);
    senzaCadere(installaLoStileDeiRiquadri);
    senzaCadere(installPlanciaAMuro);
    root[RUNTIME_KEY] = Object.freeze({
      installed: true,
      soloMuro: true,
      sections: SEZIONI_DEL_MURO,
      registry: root.__DASHBOARDMODERN_SECTIONS__,
      energyServices: root.__DASHBOARDMODERN_ENERGY_SERVICES__,
      dipinge: true
    });
    try {
      root.dispatchEvent?.(new CustomEvent("dashboardmodern:runtime-ready", { detail: {} }));
    } catch (_errore) {
    }
    dichiaraDipinta();
    return root[RUNTIME_KEY];
  } finally {
    delete root[INSTALLING_KEY];
  }
}
senzaCadere(installMuroRuntime);
export {
  SEZIONI_DEL_MURO,
  installMuroRuntime
};
