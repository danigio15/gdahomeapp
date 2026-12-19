/* La plancia del pannello a muro, e nient'altro.
 *
 * «Fai la soluzione di servire solo la plancia associata dall'add-on: non
 *  doveva essere servito tutte le sezioni del telefono. Tipo assistenza e
 *  roba che non serve. Hai creato il menu laterale e solo quello deve
 *  esserci.»
 *
 * Sul pannello la plancia classica non si vede mai: il pannello a muro la
 * copre da sopra il velo fino allo spegnimento. Eppure il pannello scaricava
 * e accendeva tutte le duecentotrenta sezioni del telefono — l'Energia coi
 * suoi grafici, gli editor della configurazione, la Salute, le Segnalazioni,
 * la Casa 3D — nove megabyte e mezzo di codice da leggere, e dieci secondi
 * di accensione su una CPU da pannello, per disegnare sotto un coperchio.
 *
 * Questo e' l'ingresso che il ponte serve al pannello al posto di
 * `section-runtime.js` (la pagina `muro.html`, vedi
 * `ponte/src/pacco-della-plancia.js`). Accende le fondamenta che il pannello
 * usa — la lingua, il tema, la strada verso la casa, gli stati in diretta, la
 * presa che si riallaccia — e il pannello, col suo menu di lato. Il resto non
 * c'e' nemmeno nel pacchetto: quello che il pannello non importa, esbuild
 * non lo mette.
 *
 * L'ordine e' quello di `section-runtime.js`, per le stesse ragioni scritte
 * li': chi possiede `render` per primo, la lingua prima di chi scrive, il
 * cancello degli stati con le chiavi vere. */
import { CONFIG_KEYS } from "../core/chiavi-di-configurazione.js";
import { installStateEventGate } from "../core/state-event-gate.js";
import { installHostedBridgeGuard } from "../transport/hosted-bridge-guard.js";
import { installGuscioQuandoServe } from "./il-guscio-disegna-quando-serve-section.js";
import { installIndirizzoDiCasa } from "./indirizzo-di-casa-section.js";
import { installI18nSection } from "./i18n-section.js";
import { installThemeFoundationSection } from "./theme-foundation-section.js";
import { installTavolozzeSection } from "./tavolozze-section.js";
import { installIconeLeggibiliSection } from "./icone-leggibili-section.js";
import { installLegacySections, LEGACY_SECTION_KEYS } from "./legacy-sections-registry.js";
/* Il servizio dell'energia e' anche la presa degli stati in diretta: e' il
 * suo broker che ascolta `state_changed` e annuncia `states-ready`. Senza, il
 * pannello resterebbe fermo agli stati dell'apertura. */
import { installEnergySection } from "./energy-section.js";
import { installConnectionRecoverySection } from "./connection-recovery-section.js";
import { installLaPlanciaSiAggiorna } from "./la-plancia-si-aggiorna-section.js";
import { installLiveUiSection } from "./live-ui-section.js";
import { installTelecameraWebRtc } from "./telecamera-webrtc-section.js";
import { installMediaPlayer } from "./media-player-section.js";
import { installaLoStileDeiRiquadri } from "./lo-stile-dei-riquadri.js";
import { installPlanciaAMuro } from "./plancia-a-muro-section.js";
import { dichiaraDipinta } from "./la-plancia-e-dipinta.js";
import { senzaCadere } from "./shared.js";

const root = globalThis;
/* La stessa chiave della plancia intera: e' quella che il guscio guarda per
 * sapere che i moduli sono arrivati (`_cdModuliPronti`). */
const RUNTIME_KEY = "__DASHBOARDMODERN_SECTION_RUNTIME__";
const INSTALLING_KEY = "__DASHBOARDMODERN_SECTION_RUNTIME_INSTALLING__";

/* Le sezioni che questo ingresso accende, nell'ordine. */
export const SEZIONI_DEL_MURO = Object.freeze([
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
  "plancia-a-muro",
]);

export function installMuroRuntime() {
  if (root[RUNTIME_KEY]?.installed) return root[RUNTIME_KEY];
  if (root[INSTALLING_KEY]) return root[RUNTIME_KEY] || null;
  root[INSTALLING_KEY] = true;
  /* Chi guarda la pagina dal di fuori (l'analisi del pannello, le prove) sa
   * che questa e' la plancia del muro e non quella intera. */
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
      () =>
        installStateEventGate(root.DashboardModernEnergyService?.broker, root, {
          chiavi: CONFIG_KEYS,
        }),
      "installStateEventGate",
    );
    senzaCadere(installConnectionRecoverySection);
    /* Il pannello resta acceso per giorni: quando l'add-on si aggiorna, la
     * plancia nuova arriva da se', col pannello a riposo. */
    senzaCadere(installLaPlanciaSiAggiorna);
    /* Le telecamere del pannello: le istantanee e il video in diretta passano
     * dalle stesse strade della plancia intera. */
    senzaCadere(installLiveUiSection);
    senzaCadere(installTelecameraWebRtc);
    /* Lo sfoglio della musica che il pannello apre dal suo lettore. */
    senzaCadere(installMediaPlayer);
    /* Il foglio delle tessere col disegno: senza, sul pannello uscivano nude. */
    senzaCadere(installaLoStileDeiRiquadri);
    senzaCadere(installPlanciaAMuro);

    root[RUNTIME_KEY] = Object.freeze({
      installed: true,
      soloMuro: true,
      sections: SEZIONI_DEL_MURO,
      registry: root.__DASHBOARDMODERN_SECTIONS__,
      energyServices: root.__DASHBOARDMODERN_ENERGY_SERVICES__,
      dipinge: true,
    });
    try {
      root.dispatchEvent?.(new CustomEvent("dashboardmodern:runtime-ready", { detail: {} }));
    } catch (_errore) {}
    dichiaraDipinta();
    return root[RUNTIME_KEY];
  } finally {
    delete root[INSTALLING_KEY];
  }
}

senzaCadere(installMuroRuntime);
