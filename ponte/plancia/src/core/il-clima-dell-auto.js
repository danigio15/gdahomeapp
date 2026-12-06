/* Il clima dell'auto, fra i comandi dell'auto.
 *
 * «Clima auto: devi recuperare dati della vettura, non tutte le entita' di
 * HA.» Nel viaggio, «Clima dell'auto» offriva ogni climate, interruttore,
 * input_boolean e ventilatore della casa: il condizionatore del salotto,
 * la presa della lavatrice, accanto al clima della macchina.
 *
 * Qui si tengono solo quelli dell'auto del viaggio. Prima i comandi del clima
 * che la vettura ha gia' mappati (`dm.ev_comando_clima`, lo sbrinamento);
 * poi i comandi dello stesso dispositivo di Home Assistant delle sue entita'
 * (la batteria, l'autonomia, …); e se i dispositivi non si sanno, quelli il
 * cui nome comincia come i nomi delle sue entita' («sensor.ev6_batteria» e
 * «switch.ev6_clima»). Quella gia' scelta resta, anche se non e' fra questi:
 * un viaggio salvato non perde il suo clima.
 */

/** I domini che possono accendere il clima dell'auto. */
export const DOMINI_DEL_CLIMA = Object.freeze([
  "climate",
  "switch",
  "button",
  "input_boolean",
  "fan",
]);

const pulito = (valore) => (typeof valore === "string" ? valore.trim() : "");
const dominio = (id) => id.split(".")[0];
const nomeDopoIlPunto = (id) => id.slice(id.indexOf(".") + 1);

/* Il pezzo comune all'inizio dei nomi delle entita' dell'auto, tagliato a un
 * «_»: «kia_ev6_» da «sensor.kia_ev6_batteria» e «sensor.kia_ev6_autonomia».
 * Con una sola entita' il suo nome fino all'ultimo «_». Troppo corto non
 * dice niente: vuoto. */
export function inizioComune(ids) {
  const nomi = ids.map(nomeDopoIlPunto).filter(Boolean);
  if (!nomi.length) return "";
  let comune = nomi[0];
  for (const nome of nomi.slice(1)) {
    let i = 0;
    while (i < comune.length && i < nome.length && comune[i] === nome[i]) i += 1;
    comune = comune.slice(0, i);
  }
  if (nomi.length === 1 || !comune.endsWith("_"))
    comune = comune.slice(0, comune.lastIndexOf("_") + 1);
  return comune.length >= 4 ? comune : "";
}

/**
 * Le entita' da offrire per «Clima dell'auto», in ordine.
 *
 * `dellAuto`: le entita' mappate dell'auto del viaggio. `comandi`: i suoi
 * comandi del clima gia' mappati. `stati`: gli stati di Home Assistant. `di`:
 * entita' → dispositivo (`iDispositiviRicordati().di`). `scelta`: quella del
 * viaggio.
 */
export function comandiDelClimaDellAuto({
  dellAuto = [],
  comandi = [],
  stati = {},
  di = {},
  scelta = "",
} = {}) {
  const esiste = (id) => Boolean(id) && Object.hasOwn(stati, id);
  const proprie = [...new Set(dellAuto.map(pulito).filter(Boolean))];
  const dispositivi = new Set(proprie.map((id) => pulito(di[id])).filter(Boolean));
  const inizio = dispositivi.size ? "" : inizioComune(proprie);
  const dellaStessaAuto = (id) =>
    dispositivi.size
      ? dispositivi.has(pulito(di[id]))
      : Boolean(inizio) && nomeDopoIlPunto(id).startsWith(inizio);
  const candidate = Object.keys(stati).filter(
    (id) => DOMINI_DEL_CLIMA.includes(dominio(id)) && dellaStessaAuto(id),
  );
  /* Prima il climate (e' il clima), poi gli altri; a parita' il nome. */
  const nome = (id) => pulito(stati[id]?.attributes?.friendly_name) || id;
  candidate.sort(
    (a, b) =>
      Number(dominio(b) === "climate") - Number(dominio(a) === "climate") ||
      nome(a).localeCompare(nome(b)),
  );
  const mappati = comandi
    .map(pulito)
    .filter((id) => esiste(id) && DOMINI_DEL_CLIMA.includes(dominio(id)));
  const tutte = [...new Set([...mappati, ...candidate])];
  const tenuta = pulito(scelta);
  if (tenuta && !tutte.includes(tenuta)) tutte.push(tenuta);
  return tutte;
}
