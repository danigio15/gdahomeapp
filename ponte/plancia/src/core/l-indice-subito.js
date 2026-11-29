/* L'indice italiano → inglese, registrato subito.
 *
 * La plancia intera lo vuole pronto prima di qualunque disegno: e' il primo
 * import di `sections/section-runtime.js`. Il pannello a muro non lo importa,
 * e lo chiede solo se parla un'altra lingua (`i18n-dom.js`). */
import { conLIndice } from "./i18n-dom.js";
import { pivotKey } from "../i18n/source-index.js";

conLIndice(pivotKey);
