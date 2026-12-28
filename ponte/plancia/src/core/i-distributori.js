/* I prezzi dei distributori vicino a casa (#621): i conti, senza pagina.
 *
 * «Vorrei avere una panoramica dei prezzi dei distributori nelle mie zone.»
 *
 * I distributori coi prezzi li trova il ponte, sugli elenchi che il Ministero
 * pubblica ogni mattina (`ponte/src/carburanti.js`). Qui stanno le scelte —
 * acceso o no, quale carburante, quanto lontano, quali zone, con quali auto —
 * e la classifica:
 * dal meno caro, col prezzo che uno paga davvero alla pompa normale. La
 * pagina sta in `sections/i-distributori-section.js`.
 */

/* Le scelte stanno in una casella sola, e viaggiano con la configurazione:
 * chi le fa sul telefono le ritrova sul pannello. */
export const CASELLA_DEI_DISTRIBUTORI = "cd_carburanti";

export const CARBURANTI = Object.freeze(["benzina", "gasolio", "gpl", "metano"]);
export const RAGGI_KM = Object.freeze([2, 5, 10, 20]);
export const RAGGIO_DI_SERIE = 5;
export const ZONA_DI_CASA = "zone.home";
export const ZONE_AL_PIU = 6;
/* Quante auto si possono scegliere: nessuna casa ne ha di piu'. */
export const AUTO_AL_PIU = 12;

/* Quanti se ne vedono prima di «Mostra tutti». */
export const IN_VISTA = 5;

/* Dopo quanto i prezzi si richiedono al ponte: lui li riscarica due volte al
 * giorno, chiederglieli piu' spesso non li cambia. */
export const RICHIEDI_DOPO = 30 * 60_000;

const testo = (valore) => String(valore ?? "").trim();

/** Le scelte, ripulite. Spento di serie: chi non lo accende non scarica niente. */
export function sceltePulite(grezzo) {
  const dato = grezzo && typeof grezzo === "object" && !Array.isArray(grezzo) ? grezzo : {};
  const km = Number(dato.km);
  const zone = [];
  for (const zona of Array.isArray(dato.zone) ? dato.zone : []) {
    const id = testo(zona);
    if (/^zone\.[a-z0-9_]+$/.test(id) && !zone.includes(id)) zone.push(id);
    if (zone.length >= ZONE_AL_PIU) break;
  }
  /* Con quali auto si vedono (#713): le chiavi delle vetture. Vuoto vuol dire
   * con tutte, che e' com'era prima che si potesse scegliere. */
  const auto = [];
  for (const una of Array.isArray(dato.auto) ? dato.auto : []) {
    const chiave = testo(una);
    if (chiave && chiave.length <= 80 && !auto.includes(chiave)) auto.push(chiave);
    if (auto.length >= AUTO_AL_PIU) break;
  }
  return {
    acceso: dato.acceso === true,
    carburante: CARBURANTI.includes(dato.carburante) ? dato.carburante : CARBURANTI[0],
    km: RAGGI_KM.includes(km) ? km : RAGGIO_DI_SERIE,
    zone: zone.length ? zone : [ZONA_DI_CASA],
    auto,
  };
}

/**
 * Se con questa vettura i prezzi si vedono (#713).
 *
 * Dal campo: «Se ho un'auto full elettrica e un'auto a Gasolio, sarebbe
 * possibile farli comparire solo in quella a Gasolio?»
 *
 * `chiave` e' la chiave della vettura in vista, `chiavi` quelle di tutte le
 * vetture di casa. Senza una scelta si vedono con tutte. Una scelta che non
 * indica piu' nessuna vettura — le auto scelte sono state tolte — non
 * nasconde i prezzi per sempre: torna a valere per tutte.
 */
export function siVedonoConQuestaAuto(scelte, chiave, chiavi = []) {
  const note = new Set((Array.isArray(chiavi) ? chiavi : []).map(testo).filter(Boolean));
  const volute = sceltePulite(scelte).auto.filter((una) => note.has(una));
  if (!volute.length) return true;
  const questa = testo(chiave);
  return !questa || volute.includes(questa);
}

/**
 * Le zone di Home Assistant che hanno un posto: `[{ id, nome, lat, lon }]`,
 * casa per prima. `casa` e' il posto di casa saputo per altra via
 * (`get_config`), per quando `zone.home` non e' fra gli stati.
 */
export function leZone(stati, casa = null) {
  const zone = [];
  for (const [id, stato] of Object.entries(stati || {})) {
    if (!id.startsWith("zone.")) continue;
    const lat = Number(stato?.attributes?.latitude);
    const lon = Number(stato?.attributes?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) continue;
    zone.push({ id, nome: testo(stato?.attributes?.friendly_name) || id.slice(5), lat, lon });
  }
  if (!zone.some((zona) => zona.id === ZONA_DI_CASA)) {
    const lat = Number(casa?.latitude);
    const lon = Number(casa?.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon) && !(lat === 0 && lon === 0))
      zone.push({ id: ZONA_DI_CASA, nome: testo(casa?.location_name), lat, lon });
  }
  return zone.sort((a, b) => {
    if (a.id === ZONA_DI_CASA) return -1;
    if (b.id === ZONA_DI_CASA) return 1;
    return a.nome.localeCompare(b.nome);
  });
}

/** Le zone scelte che esistono davvero, nell'ordine in cui si vedono. */
export function zoneScelte(scelte, zone) {
  const volute = new Set(sceltePulite(scelte).zone);
  return (Array.isArray(zone) ? zone : [])
    .filter((zona) => volute.has(zona.id))
    .slice(0, ZONE_AL_PIU);
}

/**
 * Il prezzo di un distributore per quel carburante: il piu' basso fra quelli
 * normali (di solito il self). La versione speciale — piu' cara, e non c'e'
 * dappertutto — conta solo se di normale non ce n'e'.
 */
export function ilPrezzo(distributore, carburante) {
  let scelto = null;
  for (const prezzo of Array.isArray(distributore?.prezzi) ? distributore.prezzi : []) {
    const euro = Number(prezzo?.euro);
    if (prezzo?.carburante !== carburante || !Number.isFinite(euro) || euro <= 0) continue;
    const speciale = prezzo.speciale === true;
    const self = prezzo.self === true;
    const meglio =
      !scelto ||
      (scelto.speciale && !speciale) ||
      (scelto.speciale === speciale &&
        (euro < scelto.euro || (euro === scelto.euro && self && !scelto.self)));
    if (meglio)
      scelto = {
        euro,
        self,
        speciale,
        nome: testo(prezzo.nome),
        quando: Number(prezzo.quando) || 0,
      };
  }
  return scelto;
}

/**
 * I distributori di una zona (`punto` e' il suo posto fra i punti chiesti)
 * che hanno quel carburante, dal meno caro; a parita', il piu' vicino.
 */
export function classifica(distributori, carburante, punto = 0) {
  const righe = [];
  for (const distributore of Array.isArray(distributori) ? distributori : []) {
    if (Number(distributore?.punto ?? 0) !== punto) continue;
    const prezzo = ilPrezzo(distributore, carburante);
    if (prezzo) righe.push({ ...distributore, prezzo });
  }
  return righe.sort(
    (a, b) =>
      Number(a.prezzo.speciale) - Number(b.prezzo.speciale) ||
      a.prezzo.euro - b.prezzo.euro ||
      Number(a.km) - Number(b.km),
  );
}

/** «1,749»: tre decimali, come sul cartello. */
export function euroScritto(euro, lingua = "it") {
  const numero = Number(euro);
  if (!Number.isFinite(numero)) return "";
  try {
    return numero.toLocaleString(lingua, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  } catch (_errore) {
    return numero.toFixed(3);
  }
}

/** «2026-12-27» → «27/12». */
export function giornoScritto(estratto) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(testo(estratto));
  return m ? `${m[3]}/${m[2]}` : "";
}

/** Da cosa dipende la risposta del ponte: se cambia, si richiede. */
export function chiaveDellaDomanda(zone, km) {
  return `${km}|${(Array.isArray(zone) ? zone : [])
    .map((zona) => `${Number(zona.lat).toFixed(4)},${Number(zona.lon).toFixed(4)}`)
    .join(";")}`;
}
