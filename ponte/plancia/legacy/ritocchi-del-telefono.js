/* I ritocchi della plancia del telefono, nell'ordine in cui si caricano.
 *
 * Sono le pezze e le finiture della plancia classica — le «beta» dei primi
 * mesi, il salvataggio dell'editor, le Segnalazioni — e si caricano da se',
 * per il solo fatto di essere importate. Stavano in testa a `build-info.js`,
 * che pero' lo importa anche chi vuole soltanto il numero di versione: la
 * sezione Energia, e quindi anche il pannello a muro, che cosi' si tirava
 * dietro la plancia del telefono per sapere quale versione e'. Adesso li
 * importa `modules-entry.js`, nel punto esatto dove prima arrivavano, e
 * `build-info.js` e' solo il numero.
 *
 * L'ordine conta (beta12 prima di beta14, beta14 prima di beta16, l'ingresso
 * beta prima di beta11 e di beta26): lo tengono le prove dei singoli
 * ritocchi. */
import "../src/sections/beta17-final-icon-polish-section.js";
import "../src/sections/beta-entry-section.js";
import "../src/sections/save-engine-section.js";
import "../src/sections/beta11-real-device-polish-section.js";
import "../src/sections/beta12-room-color-lock-section.js";
import "../src/sections/beta14-real-device-hotfix-section.js";
import "../src/sections/beta16-real-device-layout-section.js";
import "../src/sections/beta22-load-slots-hotfix-section.js";
import "../src/sections/beta24-energy-recovery-section.js";
import "../src/sections/beta25-real-device-fixes-section.js";
import "../src/sections/beta25-compatibility-section.js";
import "../src/sections/beta26-real-device-stability-section.js";
import "../src/sections/segnalazioni-section.js";
