/* I nomi scelti dei rivelatori della centrale.
 *
 * «Nel config mostra tutti i rivelatori trovati e dai la possibilita' di
 * cambiare nome, e lo stesso nome cambiato poi lo inserisci nella sezione.»
 *
 * Una centrale chiama le sue zone come le ha chiamate l'installatore, con le
 * abbreviazioni che entrano nel display del tastierino. Qui sta il nome che la
 * casa ha voluto dare a ognuna: si scrive nel Config, sotto le zone della
 * centrale, e la pagina Sicurezza lo usa al posto di quello di Home Assistant.
 *
 * E' una mappa sola, entita' → nome, per tutte le aree: una zona ha un nome
 * solo anche se passa da un'area all'altra. Un nome vuoto vuol dire «quello di
 * Home Assistant», e dalla mappa sparisce.
 *
 * Il modulo e' puro: entrano la mappa salvata e le righe, escono le righe col
 * nome scelto.
 */

export const CHIAVE_NOMI_RIVELATORI = "cd_nomi_rivelatori";

const pulito = (valore) => String(valore ?? "").trim();

/* Un nome lungo non serve a nessuno: la tessera ne mostra due righe. */
const LUNGO_AL_MASSIMO = 60;

/** La mappa salvata, ripulita: solo entita' vere e nomi non vuoti. */
export function nomiDeiRivelatori(salvati) {
  const dato = salvati && typeof salvati === "object" && !Array.isArray(salvati) ? salvati : {};
  const nomi = {};
  for (const [entity, nome] of Object.entries(dato)) {
    const id = pulito(entity);
    const scritto = pulito(nome).slice(0, LUNGO_AL_MASSIMO);
    if (id.includes(".") && scritto) nomi[id] = scritto;
  }
  return nomi;
}

/** La stessa mappa con il nome di questa entita' cambiato (vuoto = tolto). */
export function conIlNome(salvati, entity, nome) {
  const nomi = nomiDeiRivelatori(salvati);
  const id = pulito(entity);
  if (!id.includes(".")) return nomi;
  const scritto = pulito(nome).slice(0, LUNGO_AL_MASSIMO);
  if (scritto) nomi[id] = scritto;
  else delete nomi[id];
  return nomi;
}

/** Le righe con il nome scelto, dove ce n'e' uno. L'originale non si tocca. */
export function conINomiScelti(righe, salvati) {
  const nomi = nomiDeiRivelatori(salvati);
  return (Array.isArray(righe) ? righe : []).map((riga) => {
    const scelto = nomi[pulito(riga?.entity)];
    return scelto && scelto !== riga.name ? { ...riga, name: scelto } : riga;
  });
}
