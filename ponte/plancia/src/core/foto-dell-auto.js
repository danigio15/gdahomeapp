/* L'indirizzo da cui si mostra la foto dell'auto.
 *
 * La foto dell'auto si sceglie nella sezione Auto della plancia, e la stessa
 * foto la mostra la pagina Auto del pannello a muro. L'indirizzo che si salva
 * puo' essere un file di `www`, un percorso scritto a mano, un disegno del
 * catalogo o un'entita' (`image.*`, `camera.*`): qui diventa sempre un
 * indirizzo da dare a un'immagine. Sta nel nucleo perche' il pannello a muro
 * non porta con se' la sezione Auto della plancia.
 *
 * `base` e' l'indirizzo della pagina; `stati` gli stati di Home Assistant, o
 * una funzione che li da' (si chiedono solo per una foto che e' un'entita').
 */

import { eUnaFotoDaEntita, fotoDallEntita } from "./foto-da-entita.js";
import { immaginePulita, srcDaMostrare } from "./immagine-del-riquadro.js";

const clean = (value) => String(value ?? "").trim();

const HA_ROOTS = [
  "/local/",
  "/api/",
  "/media/",
  "/hacsfiles/",
  "/static/",
  "/frontend_latest/",
  "/auth/",
];

function integrationAssetRoot(base) {
  try {
    const url = new URL(base);
    const match = url.pathname.match(/^(.*\/api\/dashboardmodern\/[^/]+\/)/);
    return match ? `${url.origin}${match[1]}` : "";
  } catch (_error) {
    return "";
  }
}

export function indirizzoDellaFotoDellAuto(value, base = "", stati = () => ({})) {
  /* La foto puo' essere un'entita' invece di un file (#369): «alcune
   * integrazioni come UConnect mettono a disposizione questa entita'». Si
   * guarda qui perche' qui passa OGNI foto dell'auto — l'eroe, la vetrina, il
   * profilo — e chi disegna non deve sapere se sta guardando un file o
   * un'entita'. L'indirizzo lo da' Home Assistant col suo gettone, quindi si
   * aggiorna da se' e non resta in cache quando la foto e' un'altra. */
  if (eUnaFotoDaEntita(value))
    return fotoDallEntita(value, typeof stati === "function" ? stati() : stati);
  let raw = typeof value === "string" ? value : value?.url || value?.path || "";
  raw = clean(raw).replaceAll("\\", "/");
  if (!raw) return "";
  /* Un disegno del catalogo scelto col blocco «Immagine»: la foto dell'auto
   * diventa il disegno, come una foto qualunque. */
  if (raw.startsWith("disegno:")) return srcDaMostrare(immaginePulita({ src: raw }));
  if (/^(?:data:|blob:|https?:)/i.test(raw)) return raw;
  if (/^(?:file:|[a-z]:\/)/i.test(raw)) return "";
  if (raw.startsWith("/loca/")) raw = `/local/${raw.slice(6)}`;
  else if (raw.startsWith("loca/")) raw = `/local/${raw.slice(5)}`;
  else if (raw.startsWith("/config/www/")) raw = `/local/${raw.slice(12)}`;
  else if (raw.startsWith("config/www/")) raw = `/local/${raw.slice(11)}`;
  else if (raw.startsWith("www/")) raw = `/local/${raw.slice(4)}`;
  else if (raw.startsWith("local/")) raw = `/${raw}`;
  const prefixes = [
    "/config/custom_components/dashboardmodern/frontend/",
    "config/custom_components/dashboardmodern/frontend/",
    "/custom_components/dashboardmodern/frontend/",
    "custom_components/dashboardmodern/frontend/",
  ];
  const prefix = prefixes.find((candidate) => raw.startsWith(candidate));
  if (prefix) {
    const assetRoot = integrationAssetRoot(base);
    return assetRoot ? new URL(raw.slice(prefix.length), assetRoot).href : "";
  }
  if (raw.startsWith("/")) {
    const absolute = raw.replace(/^\/local\/\/+/, "/local/");
    // Home Assistant serves /config/www as /local. A bare absolute path like
    // "/ev/idle.png" is a www file missing that prefix, and 404s without it.
    return HA_ROOTS.some((prefix) => absolute.startsWith(prefix)) ? absolute : `/local${absolute}`;
  }
  try {
    return new URL(raw.replace(/^\.\//, ""), base).href;
  } catch (_error) {
    return "";
  }
}
