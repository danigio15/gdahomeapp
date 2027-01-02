import {
  avvioDallaStoria
} from "./chunk-ZN3SALEE.js";
import {
  normalizzaIlCodice
} from "./chunk-4JB7FPEY.js";
import {
  righeDichiarate
} from "./chunk-MTAVBKSZ.js";

// src/core/giorni-alla-soglia.js
var numero = (valore) => {
  if (valore === "" || valore == null) return null;
  const n = Number(String(valore).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
var GIORNO_MS = 864e5;
function giorniAllaSoglia(serie, { soglia, salto = 1, punti: minimoDiPunti = 3, giorni: minimoDiGiorni = 0 } = {}) {
  const limite = numero(soglia);
  if (limite === null) return null;
  const punti = (Array.isArray(serie) ? serie : []).map((voce) => ({ x: Number(voce?.quando) / GIORNO_MS, y: numero(voce?.valore) })).filter((p) => Number.isFinite(p.x) && p.y !== null).sort((a, b) => a.x - b.x);
  let inizio = 0;
  for (let i = 1; i < punti.length; i += 1) if (punti[i].y > punti[i - 1].y + salto) inizio = i;
  const usati = punti.slice(inizio);
  if (usati.length < minimoDiPunti) return null;
  if (usati[usati.length - 1].x - usati[0].x < minimoDiGiorni) return null;
  const mediaX = usati.reduce((s, p) => s + p.x, 0) / usati.length;
  const mediaY = usati.reduce((s, p) => s + p.y, 0) / usati.length;
  let sopra = 0;
  let sotto = 0;
  for (const p of usati) {
    sopra += (p.x - mediaX) * (p.y - mediaY);
    sotto += (p.x - mediaX) ** 2;
  }
  if (!sotto) return null;
  const alGiorno = sopra / sotto;
  if (!(alGiorno < 0)) return null;
  const ultimo = usati[usati.length - 1].y;
  return Math.max(0, Math.floor((ultimo - limite) / -alGiorno));
}

// src/core/contatori-di-casa.js
var pulito = (valore) => String(valore ?? "").trim();
var numero2 = (valore) => {
  if (valore === "" || valore == null) return null;
  const n = Number(String(valore).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
var H = 36e5;
var GIORNO_MS2 = 24 * H;
var CHIAVE_CONTATORI = "cd_contatori";
var GENERI = Object.freeze(["acqua", "gas", "pressione", "portata", "sale"]);
var CAMPI_IN_PIU = Object.freeze([
  "genere",
  "prezzo",
  "coefficiente",
  "minimo",
  "massimo",
  "soglia"
]);
var DISEGNI = Object.freeze({
  acqua: "meter",
  gas: "flame",
  pressione: "gauge",
  portata: "water",
  sale: "softener"
});
function disegnoDelGenere(genere) {
  return DISEGNI[pulito(genere)] || "meter";
}
function genereValido(genere) {
  const scritto = pulito(genere);
  return GENERI.includes(scritto) ? scritto : "";
}
var LITRI_PER_UNITA = Object.freeze({
  "m³": 1e3,
  m3: 1e3,
  l: 1,
  L: 1,
  gal: 3.785411784,
  "ft³": 28.316846592,
  ft3: 28.316846592,
  ccf: 2831.6846592,
  CCF: 2831.6846592
});
function litriPerUnita(unita) {
  const u = pulito(unita);
  return LITRI_PER_UNITA[u] ?? LITRI_PER_UNITA[u.toLowerCase()] ?? null;
}
function comeSiDiceIlVolume(litri) {
  const n = numero2(litri);
  if (n === null) return null;
  if (Math.abs(n) < 1e3) return { valore: Math.round(n), unita: "L", decimali: 0 };
  const metri = n / 1e3;
  return { valore: metri, unita: "m³", decimali: Math.abs(metri) < 100 ? 1 : 0 };
}
var LITRI_AL_MINUTO = Object.freeze({
  "L/min": 1,
  "l/min": 1,
  "L/h": 1 / 60,
  "l/h": 1 / 60,
  "L/s": 60,
  "l/s": 60,
  "mL/s": 0.06,
  "m³/h": 1e3 / 60,
  "m3/h": 1e3 / 60,
  "m³/min": 1e3,
  "m³/s": 6e4,
  "gal/min": 3.785411784,
  "ft³/min": 28.316846592
});
function litriAlMinutoPerUnita(unita) {
  return LITRI_AL_MINUTO[pulito(unita)] ?? null;
}
function inLitriAlMinuto(valore, unita) {
  const n = numero2(valore);
  const fattore = litriAlMinutoPerUnita(unita);
  return n === null || fattore === null ? null : n * fattore;
}
var BAR_PER_UNITA = Object.freeze({
  bar: 1,
  psi: 0.0689475729,
  kPa: 0.01,
  MPa: 10
});
function barPerUnita(unita) {
  return BAR_PER_UNITA[pulito(unita)] ?? null;
}
function inBar(valore, unita) {
  const n = numero2(valore);
  const fattore = barPerUnita(unita);
  return n === null || fattore === null ? null : n * fattore;
}
var FORCELLA_DELLA_PRESSIONE = Object.freeze({ minimo: 2, massimo: 4 });
function giudizioDellaPressione(bar, { minimo, massimo } = {}) {
  const valore = numero2(bar);
  if (valore === null) return "";
  const basso = numero2(minimo) ?? FORCELLA_DELLA_PRESSIONE.minimo;
  const alto = numero2(massimo) ?? FORCELLA_DELLA_PRESSIONE.massimo;
  if (valore < basso) return "low";
  if (valore > alto) return "high";
  return "ok";
}
var KWH_PER_METRO_CUBO = 10.7;
function kwhDelGas(metriCubi, coefficiente = KWH_PER_METRO_CUBO) {
  const m = numero2(metriCubi);
  const c = numero2(coefficiente);
  if (m === null) return null;
  return m * (c !== null && c > 0 ? c : KWH_PER_METRO_CUBO);
}
function quantoCosta(metriCubi, prezzoAlMetroCubo) {
  const m = numero2(metriCubi);
  const p = numero2(prezzoAlMetroCubo);
  if (m === null || p === null || p <= 0) return null;
  return m * p;
}
var PAROLE_DEL_SALE = /(^|[^a-z])(sale|salt|salz|sel)([^a-z]|$)|addolcitor|softener/i;
var PAROLE_DEL_GAS = /gas|metano|methane/i;
var PAROLE_DELL_ACQUA = /acqua|water|idric|autoclave|acquedott/i;
var PAROLE_DEL_RISCALDAMENTO = /caldaia|boiler|riscald|heating|termic|radiator|pavimento/i;
var UNITA_IN_GIORNI = /^(d|day|days|giorni|giorno|gg)$/i;
function saleInGiorni(unita) {
  return UNITA_IN_GIORNI.test(pulito(unita));
}
function genereDelSensore(entity, stato) {
  const attributi = stato?.attributes || {};
  const classe = pulito(attributi.device_class).toLowerCase();
  const unita = pulito(attributi.unit_of_measurement);
  const testo3 = `${pulito(entity)} ${pulito(attributi.friendly_name)}`;
  if (classe === "water") return "acqua";
  if (classe === "gas") return "gas";
  if (classe === "volume_flow_rate" || litriAlMinutoPerUnita(unita) !== null) return "portata";
  if (PAROLE_DEL_SALE.test(testo3)) return "sale";
  if (barPerUnita(unita) !== null) return "pressione";
  if (litriPerUnita(unita) !== null) return PAROLE_DEL_GAS.test(testo3) ? "gas" : "acqua";
  return "";
}
function contatoreDaProporre(entity, stato) {
  const id = pulito(entity);
  if (!id.startsWith("sensor.")) return "";
  const genere = genereDelSensore(id, stato);
  if (!genere) return "";
  const attributi = stato?.attributes || {};
  const classe = pulito(attributi.device_class).toLowerCase();
  const testo3 = `${id} ${pulito(attributi.friendly_name)}`;
  if (PAROLE_DEL_RISCALDAMENTO.test(testo3)) return "";
  if (genere === "acqua" || genere === "gas") {
    const conta = /^(total|total_increasing)$/.test(pulito(attributi.state_class));
    if (!conta) return "";
    if (classe === "water" || classe === "gas") return genere;
    return PAROLE_DELL_ACQUA.test(testo3) || PAROLE_DEL_GAS.test(testo3) ? genere : "";
  }
  if (genere === "pressione") return PAROLE_DELL_ACQUA.test(testo3) ? genere : "";
  return genere;
}
function righeDeiContatori(config) {
  return (righeDichiarate(config, CAMPI_IN_PIU) || []).filter((riga) => riga.entity);
}
function contatoriConfigurati(config) {
  return righeDeiContatori(config).length > 0;
}
function contatoriDaImportare(states = {}, config, nomeDi = (entity) => entity) {
  const gia = new Set(righeDeiContatori(config).map((riga) => riga.entity));
  const righe = [];
  for (const [entity, stato] of Object.entries(states || {})) {
    if (gia.has(entity)) continue;
    const genere = contatoreDaProporre(entity, stato);
    if (!genere) continue;
    righe.push({
      entity,
      name: pulito(nomeDi(entity)) || entity,
      icon: disegnoDelGenere(genere),
      genere
    });
  }
  const posto = (riga) => GENERI.indexOf(riga.genere);
  return righe.sort((a, b) => posto(a) - posto(b) || a.name.localeCompare(b.name));
}
var MUTI = /* @__PURE__ */ new Set(["", "unknown", "unavailable", "none"]);
function istanteDelCambio(stato) {
  const quando = Date.parse(pulito(stato?.last_changed) || pulito(stato?.last_updated) || "");
  return Number.isFinite(quando) ? quando : null;
}
function letturaDelContatore(riga, stato, nomeDi = (entity) => entity) {
  const entity = pulito(riga?.entity);
  const genere = genereValido(riga?.genere) || genereDelSensore(entity, stato) || "acqua";
  const unita = pulito(stato?.attributes?.unit_of_measurement);
  const grezzo = MUTI.has(pulito(stato?.state).toLowerCase()) ? null : numero2(stato?.state);
  return Object.freeze({
    entity,
    name: pulito(riga?.name) || pulito(nomeDi(entity)) || entity,
    icon: pulito(riga?.icon) || disegnoDelGenere(genere),
    genere,
    unita,
    valore: grezzo,
    muto: grezzo === null,
    bar: genere === "pressione" ? inBar(grezzo, unita) : null,
    litriAlMinuto: genere === "portata" ? inLitriAlMinuto(grezzo, unita) : null,
    da: istanteDelCambio(stato),
    prezzo: numero2(riga?.prezzo),
    coefficiente: numero2(riga?.coefficiente),
    minimo: numero2(riga?.minimo),
    massimo: numero2(riga?.massimo),
    soglia: numero2(riga?.soglia)
  });
}
function contatoriDiCasa(states = {}, config, nomeDi = (entity) => entity) {
  const lette = righeDeiContatori(config).map(
    (riga) => letturaDelContatore(riga, states?.[riga.entity], nomeDi)
  );
  const posto = (lettura) => GENERI.indexOf(lettura.genere);
  return lette.map((lettura, indice) => ({ lettura, indice })).sort((a, b) => posto(a.lettura) - posto(b.lettura) || a.indice - b.indice).map((voce) => voce.lettura);
}
function mezzanotte(ms) {
  const giorno = new Date(ms);
  giorno.setHours(0, 0, 0, 0);
  return giorno.getTime();
}
function primoDelMese(ms, spostamento = 0) {
  const giorno = new Date(ms);
  return new Date(giorno.getFullYear(), giorno.getMonth() + spostamento, 1).getTime();
}
var chiaveDelGiorno = (ms) => {
  const giorno = new Date(ms);
  return `${giorno.getFullYear()}-${giorno.getMonth() + 1}-${giorno.getDate()}`;
};
var chiaveDelMese = (ms) => {
  const giorno = new Date(ms);
  return `${giorno.getFullYear()}-${giorno.getMonth() + 1}`;
};
function domandaDeiConsumi(entita2, adesso) {
  return {
    type: "recorder/statistics_during_period",
    start_time: new Date(primoDelMese(adesso, -1)).toISOString(),
    end_time: new Date(adesso).toISOString(),
    statistic_ids: [...new Set((entita2 || []).map(pulito).filter(Boolean))],
    period: "day",
    types: ["change"]
  };
}
function inizioDelSecchiello(voce) {
  const inizio = voce?.start;
  if (typeof inizio === "number") return inizio;
  const letto = Date.parse(pulito(inizio));
  return Number.isFinite(letto) ? letto : null;
}
function secchielli(risposta, entity) {
  const elenco3 = risposta?.[pulito(entity)];
  return (Array.isArray(elenco3) ? elenco3 : []).map((voce) => ({ quando: inizioDelSecchiello(voce), voce })).filter((voce) => voce.quando !== null).sort((a, b) => a.quando - b.quando);
}
function consumiDallaRisposta(risposta, entity, adesso) {
  const elenco3 = secchielli(risposta, entity);
  if (!elenco3.length) return { oggi: null, ieri: null, mese: null, meseScorso: null };
  const oggi = chiaveDelGiorno(adesso);
  const ieri = chiaveDelGiorno(mezzanotte(adesso) - GIORNO_MS2 / 2);
  const mese = chiaveDelMese(adesso);
  const meseScorso = chiaveDelMese(primoDelMese(adesso) - GIORNO_MS2 / 2);
  const somme = { oggi: null, ieri: null, mese: null, meseScorso: null };
  const aggiungi = (dove, valore) => {
    somme[dove] = (somme[dove] ?? 0) + valore;
  };
  for (const { quando, voce } of elenco3) {
    const cambio = numero2(voce.change);
    if (cambio === null) continue;
    const meta = quando + GIORNO_MS2 / 2;
    const giorno = chiaveDelGiorno(meta);
    const delMese = chiaveDelMese(meta);
    if (giorno === oggi) aggiungi("oggi", cambio);
    if (giorno === ieri) aggiungi("ieri", cambio);
    if (delMese === mese) aggiungi("mese", cambio);
    if (delMese === meseScorso) aggiungi("meseScorso", cambio);
  }
  if (somme.oggi === null && somme.ieri !== null) somme.oggi = 0;
  if (somme.mese === null && somme.oggi !== null) somme.mese = somme.oggi;
  return somme;
}
function domandaDelleOre(entita2, adesso) {
  const inizio = new Date(adesso - 25 * H);
  inizio.setMinutes(0, 0, 0);
  return {
    type: "recorder/statistics_during_period",
    start_time: inizio.toISOString(),
    end_time: new Date(adesso).toISOString(),
    statistic_ids: [...new Set((entita2 || []).map(pulito).filter(Boolean))],
    period: "hour",
    types: ["change"]
  };
}
function oreDallaRisposta(risposta, entity) {
  return secchielli(risposta, entity).map(({ voce }) => numero2(voce.change));
}
function domandaDelSale(entita2, adesso) {
  return {
    type: "recorder/statistics_during_period",
    start_time: new Date(mezzanotte(adesso) - 30 * GIORNO_MS2).toISOString(),
    end_time: new Date(adesso).toISOString(),
    statistic_ids: [...new Set((entita2 || []).map(pulito).filter(Boolean))],
    period: "day",
    types: ["mean"]
  };
}
function serieDalleStatistiche(risposta, entity) {
  return secchielli(risposta, entity).map(({ quando, voce }) => ({ quando: quando + GIORNO_MS2 / 2, valore: numero2(voce.mean) })).filter((punto2) => punto2.valore !== null);
}
function serieDallaStoria(righe) {
  const perGiorno = /* @__PURE__ */ new Map();
  for (const riga of Array.isArray(righe) ? righe : []) {
    const valore = numero2(riga?.stato);
    if (valore === null || !Number.isFinite(riga?.quando)) continue;
    const chiave2 = chiaveDelGiorno(riga.quando);
    const prima = perGiorno.get(chiave2);
    if (!prima || prima.quando <= riga.quando)
      perGiorno.set(chiave2, { quando: riga.quando, valore });
  }
  return [...perGiorno.values()].sort((a, b) => a.quando - b.quando);
}
var ORE_PRIMA_DELLA_PERDITA = 3;
var PAUSA_CHE_NON_FERMA_MS = 60 * 1e3;
function scorreDa(righe, { adesso, da = -Infinity, soglia = 0 } = {}) {
  const limite = numero2(soglia) ?? 0;
  return avvioDallaStoria(righe, {
    inFunzione: (stato) => {
      const n = numero2(stato);
      return n !== null && n > limite;
    },
    adesso,
    da,
    pausaMs: PAUSA_CHE_NON_FERMA_MS
  });
}
function giudizioDellaPerdita(scorre, { adesso, ore = ORE_PRIMA_DELLA_PERDITA } = {}) {
  if (!scorre || !Number.isFinite(scorre.quando)) return { perdita: false, ore: 0 };
  const durata = Math.max(0, (Number(adesso) - scorre.quando) / 36e5);
  const soglia = numero2(ore) ?? ORE_PRIMA_DELLA_PERDITA;
  return { perdita: durata >= soglia, ore: durata, certo: scorre.certo !== false };
}
function nessunaOraFerma(ore) {
  const elenco3 = (Array.isArray(ore) ? ore : []).map(numero2);
  if (elenco3.length < 24) return false;
  return elenco3.slice(-24).every((consumo) => consumo !== null && consumo > 0);
}
var SALE_DA_RICOMPRARE = 10;
function giorniDiSale(serie, { soglia = SALE_DA_RICOMPRARE } = {}) {
  return giorniAllaSoglia(serie, { soglia: numero2(soglia) ?? SALE_DA_RICOMPRARE, salto: 1 });
}
function comeStaIlSale(lettura, serie = []) {
  const soglia = lettura?.soglia ?? SALE_DA_RICOMPRARE;
  const valore = lettura?.valore ?? null;
  if (valore === null) return { giorni: null, livello: null, basso: false };
  if (saleInGiorni(lettura.unita))
    return { giorni: Math.max(0, Math.floor(valore)), livello: null, basso: valore <= soglia };
  const punti = [...Array.isArray(serie) ? serie : []];
  const ultimo = punti.reduce((a, b) => Math.max(a, Number(b?.quando) || -Infinity), -Infinity);
  if (Number.isFinite(lettura.da) && lettura.da > ultimo)
    punti.push({ quando: lettura.da, valore });
  const giorni = giorniDiSale(punti, { soglia });
  let livello = null;
  if (pulito(lettura.unita) === "%") livello = valore;
  else {
    const massimo = Math.max(valore, ...punti.map((p) => numero2(p?.valore) ?? 0));
    livello = massimo > 0 ? valore / massimo * 100 : null;
  }
  return {
    giorni,
    livello: livello === null ? null : Math.max(0, Math.min(100, livello)),
    basso: valore <= soglia
  };
}
var somma = (valori) => {
  const letti = valori.filter((valore) => valore !== null && valore !== void 0);
  return letti.length ? letti.reduce((a, b) => a + b, 0) : null;
};
function consumiDelGenere(letture, consumi, genere) {
  const suoi = letture.filter((lettura) => lettura.genere === genere);
  if (!suoi.length) return null;
  const perUnita = genere === "gas" ? 1e3 : 1;
  const voci = suoi.map((lettura) => {
    const dati = consumi?.[lettura.entity];
    const litriPer = litriPerUnita(lettura.unita);
    if (!dati || litriPer === null) return null;
    const converti = (valore) => valore === null ? null : valore * litriPer / perUnita;
    const oggi = converti(dati.oggi);
    const mese = converti(dati.mese);
    const metriCubiOggi = oggi === null ? null : oggi * perUnita / 1e3;
    const metriCubiMese = mese === null ? null : mese * perUnita / 1e3;
    return {
      entity: lettura.entity,
      oggi,
      ieri: converti(dati.ieri),
      mese,
      meseScorso: converti(dati.meseScorso),
      costoOggi: quantoCosta(metriCubiOggi, lettura.prezzo),
      costoMese: quantoCosta(metriCubiMese, lettura.prezzo),
      kwhOggi: genere === "gas" ? kwhDelGas(metriCubiOggi, lettura.coefficiente) : null,
      kwhMese: genere === "gas" ? kwhDelGas(metriCubiMese, lettura.coefficiente) : null
    };
  }).filter(Boolean);
  const campo = (nome) => somma(voci.map((voce) => voce[nome]));
  return {
    letture: suoi,
    /* Ogni contatore anche da solo: il semaforo ha una riga per contatore, e
     * scriverci il totale di tutti vorrebbe dire lo stesso numero due volte. */
    perContatore: Object.fromEntries(voci.map((voce) => [voce.entity, voce])),
    letto: voci.length > 0,
    oggi: campo("oggi"),
    ieri: campo("ieri"),
    mese: campo("mese"),
    meseScorso: campo("meseScorso"),
    costoOggi: campo("costoOggi"),
    costoMese: campo("costoMese"),
    kwhOggi: campo("kwhOggi"),
    kwhMese: campo("kwhMese")
  };
}
function storiaConAdesso(storia, lettura) {
  const righe = Array.isArray(storia?.righe) ? [...storia.righe] : [];
  if (lettura.valore !== null) {
    const ultima = righe.reduce((a, b) => b.quando > (a?.quando ?? -Infinity) ? b : a, null);
    const quando = Number.isFinite(lettura.da) ? lettura.da : ultima?.quando ?? -Infinity;
    if (!ultima || quando >= ultima.quando) righe.push({ stato: String(lettura.valore), quando });
    else if (numero2(ultima.stato) !== lettura.valore)
      righe.push({ stato: String(lettura.valore), quando: ultima.quando });
  }
  return righe;
}
function comeStannoIContatori(letture = [], dati = {}, { adesso = 0, qualcunoInCasa = null } = {}) {
  const elenco3 = Array.isArray(letture) ? letture : [];
  const acqua = consumiDelGenere(elenco3, dati?.consumi, "acqua");
  const gas = consumiDelGenere(elenco3, dati?.consumi, "gas");
  const pressioni = elenco3.filter((lettura) => lettura.genere === "pressione").map((lettura) => {
    const minimo = lettura.minimo ?? FORCELLA_DELLA_PRESSIONE.minimo;
    const massimo = lettura.massimo ?? FORCELLA_DELLA_PRESSIONE.massimo;
    return {
      lettura,
      bar: lettura.bar,
      minimo,
      massimo,
      verdetto: giudizioDellaPressione(lettura.bar, { minimo, massimo })
    };
  });
  const portate = elenco3.filter((lettura) => lettura.genere === "portata").map((lettura) => {
    const storia = dati?.portata?.[lettura.entity];
    if (!storia || lettura.muto) return { lettura, scorre: void 0, perdita: null };
    const scorre = scorreDa(storiaConAdesso(storia, lettura), { adesso, da: storia.da });
    return { lettura, scorre, perdita: giudizioDellaPerdita(scorre, { adesso }) };
  });
  const sali = elenco3.filter((lettura) => lettura.genere === "sale").map((lettura) => ({ lettura, ...comeStaIlSale(lettura, dati?.sale?.[lettura.entity]) }));
  let perdita = null;
  const dallaPortata = portate.find((voce) => voce.perdita?.perdita);
  if (dallaPortata)
    perdita = {
      tipo: "portata",
      lettura: dallaPortata.lettura,
      ore: dallaPortata.perdita.ore,
      certo: dallaPortata.perdita.certo
    };
  else if (!portate.length) {
    const dalContatore = (acqua?.letture || []).find(
      (lettura) => nessunaOraFerma(dati?.ore?.[lettura.entity])
    );
    if (dalContatore) perdita = { tipo: "contatore", lettura: dalContatore, ore: 24, certo: false };
  }
  const fuori = pressioni.find((voce) => voce.verdetto === "low" || voce.verdetto === "high");
  return {
    acqua,
    gas,
    pressioni,
    portate,
    sali,
    perdita,
    pressioneFuori: fuori || null,
    saleBasso: sali.some((voce) => voce.basso),
    nessunoInCasa: qualcunoInCasa === false,
    stato: perdita ? "perdita" : fuori ? "pressione" : "normale"
  };
}

// src/core/kwh-dalla-potenza.js
var pulito2 = (valore) => String(valore ?? "").trim();
var numero3 = (valore) => {
  if (valore === "" || valore == null) return null;
  const n = Number(String(valore).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
function inizioDelPeriodo(periodo, adesso) {
  const inizio = new Date(Number(adesso));
  inizio.setHours(0, 0, 0, 0);
  if (periodo === "month") inizio.setDate(1);
  return inizio;
}
function domandaDeiKwhDallaPotenza(entita2, periodo, adesso) {
  return {
    type: "recorder/statistics_during_period",
    start_time: inizioDelPeriodo(periodo, adesso).toISOString(),
    end_time: new Date(Number(adesso)).toISOString(),
    statistic_ids: [...new Set((entita2 || []).map(pulito2).filter(Boolean))],
    period: "hour",
    types: ["mean"]
  };
}
function wattPerUnita(unita) {
  const scritta = pulito2(unita).toLowerCase();
  if (scritta === "kw") return 1e3;
  if (scritta === "mw") return 1e6;
  return 1;
}
function kwhDallaPotenza(risposta, entity, unita = "W") {
  const elenco3 = risposta?.[pulito2(entity)];
  if (!Array.isArray(elenco3) || !elenco3.length) return null;
  const fattore = wattPerUnita(unita);
  let wattora = 0;
  let ore = 0;
  for (const voce of elenco3) {
    const media = numero3(voce?.mean);
    if (media === null) continue;
    wattora += Math.max(0, media) * fattore;
    ore += 1;
  }
  return ore ? wattora / 1e3 : null;
}
function domandaDellaStoria(entita2, periodo, adesso) {
  return {
    type: "history/history_during_period",
    start_time: inizioDelPeriodo(periodo, adesso).toISOString(),
    end_time: new Date(Number(adesso)).toISOString(),
    entity_ids: [...new Set((entita2 || []).map(pulito2).filter(Boolean))],
    include_start_time_state: true,
    significant_changes_only: false,
    minimal_response: true,
    no_attributes: true
  };
}
function istante(valore) {
  if (typeof valore === "number") return valore < 1e12 ? valore * 1e3 : valore;
  const letto = Date.parse(pulito2(valore));
  return Number.isFinite(letto) ? letto : null;
}
function righeDellaStoria(risposta, entity) {
  const elenco3 = risposta?.[pulito2(entity)];
  if (!Array.isArray(elenco3)) return [];
  return elenco3.map((voce) => ({
    quando: istante(voce?.lc ?? voce?.lu ?? voce?.last_changed ?? voce?.last_updated),
    valore: numero3(voce?.s ?? voce?.state)
  })).filter((riga) => riga.quando !== null).sort((a, b) => a.quando - b.quando);
}
function kwhDallaStoriaDellaPotenza(risposta, entity, unita = "W", inizio, adesso) {
  const righe = righeDellaStoria(risposta, entity);
  if (!righe.some((riga) => riga.valore !== null)) return null;
  const fattore = wattPerUnita(unita);
  const da = Number(inizio);
  const a = Number(adesso);
  let wattora = 0;
  righe.forEach((riga, indice) => {
    if (riga.valore === null) return;
    const partenza = Number.isFinite(da) ? Math.max(riga.quando, da) : riga.quando;
    const fine = indice + 1 < righe.length ? righe[indice + 1].quando : a;
    if (!Number.isFinite(fine) || fine <= partenza) return;
    wattora += Math.max(0, riga.valore) * fattore * ((fine - partenza) / 36e5);
  });
  return wattora / 1e3;
}
function kwhPerUnita(unita) {
  const scritta = pulito2(unita).toLowerCase();
  if (scritta === "wh") return 1e-3;
  if (scritta === "mwh") return 1e3;
  return 1;
}
function kwhDallaStoriaDelContatore(risposta, entity, unita = "kWh") {
  const numeri = righeDellaStoria(risposta, entity).map((riga) => riga.valore).filter((valore) => valore !== null);
  if (!numeri.length) return null;
  let crescita = 0;
  let prima = numeri[0];
  for (const dopo of numeri.slice(1)) {
    const ritocco = dopo < prima && dopo > prima * 0.1;
    if (ritocco) continue;
    crescita += dopo >= prima ? dopo - prima : Math.max(0, dopo);
    prima = dopo;
  }
  return crescita * kwhPerUnita(unita);
}

// src/core/colpo-d-occhio.js
var CHIAVE_OCCHIO = "cd_occhio";
var TIPI_DI_RIQUADRO = Object.freeze([
  "energia",
  "telecamere",
  "antifurto",
  "apri",
  "luce",
  "presa",
  "clima",
  "tapparella",
  "scena"
]);
var TIPI_DI_PARTENZA = Object.freeze(["energia", "telecamere", "antifurto", "apri"]);
var DOMINI_DEI_RIQUADRI = Object.freeze({
  luce: ["light", "switch", "fan", "input_boolean"],
  presa: ["switch", "input_boolean"],
  clima: ["climate"],
  tapparella: ["cover"],
  scena: ["scene", "script", "button", "input_button", "automation"]
});
var RIQUADRI_AL_MASSIMO = 12;
var TELECAMERE_AL_MASSIMO = 24;
var MODI_AL_MASSIMO = 6;
var SERIE_DEI_RIQUADRI = Object.freeze({
  energia: { disegno: "solar", colore: "#f59e0b" },
  telecamere: { disegno: "camera", colore: "#06b6d4" },
  antifurto: { disegno: "security", colore: "#7c3aed" },
  apri: { disegno: "gate", colore: "#059669" },
  luce: { disegno: "lights", colore: "#eab308" },
  presa: { disegno: "socket", colore: "#22c55e" },
  clima: { disegno: "thermometer", colore: "#ef4444" },
  tapparella: { disegno: "shutters", colore: "#0ea5e9" },
  scena: { disegno: "scene", colore: "#ec4899" }
});
var COLORI_DEI_MODI = ["#7c3aed", "#f59e0b", "#06b6d4", "#e11d48", "#10b981", "#2563eb"];
var clean = (valore) => String(valore ?? "").trim();
var testo = (valore, quanto = 60) => clean(valore).slice(0, quanto);
var elenco = (valore) => Array.isArray(valore) ? valore : [];
var vero = (valore, ripiego) => typeof valore === "boolean" ? valore : ripiego;
function entita(valore) {
  const id = clean(valore);
  return /^[a-z_]+\.[a-z0-9_]+$/i.test(id) && id.length <= 255 ? id : "";
}
var dominio = (id) => entita(id).split(".")[0] || "";
var colore = (valore, ripiego) => {
  const c = clean(valore);
  return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : ripiego;
};
var disegno = (valore, ripiego) => {
  const d = clean(valore);
  return /^[a-z0-9_-]{1,32}$/i.test(d) ? d : ripiego;
};
var contatore = 0;
var nuovoId = () => `r${Date.now().toString(36)}${(contatore++).toString(36)}`.slice(0, 24);
function energiaPulita(grezza = {}) {
  const e = grezza && typeof grezza === "object" ? grezza : {};
  const periodo = (p = {}) => ({
    solare: entita(p?.solare),
    casa: entita(p?.casa),
    comprata: entita(p?.comprata),
    venduta: entita(p?.venduta),
    carica: entita(p?.carica),
    scarica: entita(p?.scarica)
  });
  return {
    solare: entita(e.solare),
    casa: entita(e.casa),
    /* La rete con segno — positiva quando si preleva — o due misure, una per
     * verso. Lo stesso per la batteria: positiva quando scarica. */
    rete: entita(e.rete),
    reteGirata: vero(e.reteGirata, false),
    prelievo: entita(e.prelievo),
    immissione: entita(e.immissione),
    batteria: entita(e.batteria),
    batteriaGirata: vero(e.batteriaGirata, false),
    carica: entita(e.carica),
    scarica: entita(e.scarica),
    soc: entita(e.soc),
    giorno: periodo(e.giorno),
    mese: periodo(e.mese),
    /* I contatori che crescono sempre: da loro il giorno e il mese si
     * ricavano (vedi `kwhDaiTotali`). */
    totale: periodo(e.totale)
  };
}
function modoPulito(grezzo = {}, indice = 0) {
  const m = grezzo && typeof grezzo === "object" ? grezzo : {};
  const id = entita(m.entita);
  if (!id) return null;
  return {
    entita: id,
    /* Dove si legge se e' inserito: di serie l'entita' stessa. */
    stato: entita(m.stato) || id,
    nome: testo(m.nome, 40),
    disegno: disegno(m.disegno, "security"),
    colore: colore(m.colore, COLORI_DEI_MODI[indice % COLORI_DEI_MODI.length]),
    /* Come nella plancia principale (antifurto-su-misura.js): la voce da
     * scegliere per un select, il valore dello stato che vuol dire
     * «inserito» (di serie l'opzione), il codice da chiedere prima. Senza,
     * due modi che leggono la stessa entita' si accendevano insieme e un
     * tasto su un select non mandava niente. */
    opzione: testo(m.opzione, 80),
    valore: testo(m.valore, 80) || testo(m.opzione, 80),
    pin: normalizzaIlCodice(m.pin)
  };
}
function riquadroPulito(grezzo = {}, indice = 0) {
  const r = grezzo && typeof grezzo === "object" ? grezzo : {};
  const tipo = TIPI_DI_RIQUADRO.includes(r.tipo) ? r.tipo : "";
  if (!tipo) return null;
  const serie = SERIE_DEI_RIQUADRI[tipo];
  const domini = DOMINI_DEI_RIQUADRI[tipo];
  const id = entita(r.entita);
  return {
    id: /^[a-z0-9_-]{1,24}$/i.test(clean(r.id)) ? clean(r.id) : `r${indice + 1}`,
    tipo,
    nome: testo(r.nome, 30),
    disegno: disegno(r.disegno, serie.disegno),
    colore: colore(r.colore, serie.colore),
    /* Per «apri» cosa si apre, e se chiede prima; per gli altri con
     * un'entita' quella che comandano, del dominio giusto. */
    entita: tipo === "apri" ? id : domini && domini.includes(dominio(id)) ? id : "",
    conferma: tipo === "apri" ? vero(r.conferma, false) : false
  };
}
var OCCHIO_VUOTO = Object.freeze({
  attiva: false,
  titolo: "",
  sottotitolo: "",
  meteo: "",
  riquadri: [],
  perStanza: {},
  energia: energiaPulita({}),
  telecamere: [],
  antifurto: { centrale: "", modi: [] }
});
var STANZE_AL_MASSIMO = 60;
function idDiStanza(valore) {
  const id = clean(valore);
  return /^[a-z0-9_-]{1,80}$/i.test(id) ? id : "";
}
function riquadriPuliti(lista) {
  const visti = /* @__PURE__ */ new Set();
  return elenco(lista).slice(0, RIQUADRI_AL_MASSIMO).map((r, i) => riquadroPulito(r, i)).filter(Boolean).map((r, i) => {
    const fuori = visti.has(r.id) ? { ...r, id: `r${i + 1}${nuovoId()}`.slice(0, 24) } : r;
    visti.add(fuori.id);
    return fuori;
  });
}
var CHIAVE_STANZA_QUI = "dm_occhio_stanza";
function riquadriDelPannello(occhio, stanza = "", proposti = []) {
  const id = idDiStanza(stanza);
  if (!id) return { riquadri: elenco(occhio?.riquadri), da: "casa" };
  const suoi = occhio?.perStanza?.[id];
  if (Array.isArray(suoi)) return { riquadri: suoi, da: "stanza" };
  if (elenco(proposti).length) return { riquadri: proposti, da: "proposti" };
  return { riquadri: elenco(occhio?.riquadri), da: "casa" };
}
function occhioPulito(input) {
  let dentro = input;
  if (typeof dentro === "string") {
    try {
      dentro = JSON.parse(dentro);
    } catch {
      dentro = null;
    }
  }
  if (!dentro || typeof dentro !== "object" || Array.isArray(dentro)) dentro = {};
  const riquadri = riquadriPuliti(dentro.riquadri);
  const perStanza = {};
  const grezzi = dentro.perStanza && typeof dentro.perStanza === "object" && !Array.isArray(dentro.perStanza) ? dentro.perStanza : {};
  for (const [id, lista] of Object.entries(grezzi).slice(0, STANZE_AL_MASSIMO))
    if (idDiStanza(id) && Array.isArray(lista)) perStanza[idDiStanza(id)] = riquadriPuliti(lista);
  const telecamereViste = /* @__PURE__ */ new Set();
  const telecamere = elenco(dentro.telecamere).map((c) => ({
    entity: entita(c?.entity),
    nome: testo(c?.nome, 40),
    /* Il nome dello stream di go2rtc, per il video WebRTC: facoltativo. */
    stream: /^[a-z0-9_.-]{1,64}$/i.test(clean(c?.stream)) ? clean(c.stream) : "",
    /* «Dal vivo» come nella plancia principale: il flusso continuo al posto
     * delle istantanee ogni quattro secondi. */
    vivo: vero(c?.vivo, false)
  })).filter((c) => {
    if (dominio(c.entity) !== "camera" || telecamereViste.has(c.entity)) return false;
    telecamereViste.add(c.entity);
    return true;
  }).slice(0, TELECAMERE_AL_MASSIMO);
  const antifurto = dentro.antifurto && typeof dentro.antifurto === "object" ? dentro.antifurto : {};
  const centrale = entita(antifurto.centrale);
  return {
    attiva: vero(dentro.attiva, false),
    titolo: testo(dentro.titolo, 40),
    sottotitolo: testo(dentro.sottotitolo, 60),
    meteo: dominio(dentro.meteo) === "weather" ? entita(dentro.meteo) : "",
    riquadri,
    perStanza,
    energia: energiaPulita(dentro.energia),
    telecamere,
    antifurto: {
      centrale: dominio(centrale) === "alarm_control_panel" ? centrale : "",
      modi: elenco(antifurto.modi).map((m, i) => modoPulito(m, i)).filter(Boolean).slice(0, MODI_AL_MASSIMO)
    }
  };
}
function nuovoRiquadro(tipo, campi = {}) {
  return riquadroPulito({ id: nuovoId(), tipo, ...campi });
}
var MUTI2 = /* @__PURE__ */ new Set(["unavailable", "unknown", "none", ""]);
function numeroDi(states, id) {
  const s = states?.[entita(id)];
  const v = clean(s?.state);
  if (!s || MUTI2.has(v.toLowerCase())) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function watt(states, id) {
  const n = numeroDi(states, id);
  if (n === null) return null;
  const unita = clean(states?.[id]?.attributes?.unit_of_measurement).toLowerCase();
  return unita === "kw" ? n * 1e3 : unita === "mw" ? n * 1e6 : n;
}
function kwh(states, id) {
  const n = numeroDi(states, id);
  if (n === null) return null;
  const unita = clean(states?.[id]?.attributes?.unit_of_measurement).toLowerCase();
  return unita === "wh" ? n / 1e3 : unita === "mwh" ? n * 1e3 : n;
}
function dueVersi(states, conSegno, girata, unaParte, altraParte) {
  if (entita(unaParte) || entita(altraParte)) {
    return {
      uno: Math.max(0, watt(states, unaParte) ?? 0),
      altro: Math.max(0, watt(states, altraParte) ?? 0),
      noto: watt(states, unaParte) !== null || watt(states, altraParte) !== null
    };
  }
  const v = watt(states, conSegno);
  if (v === null) return { uno: 0, altro: 0, noto: false };
  const s = girata ? -v : v;
  return { uno: Math.max(0, s), altro: Math.max(0, -s), noto: true };
}
var SOGLIA_W = 30;
var SOGLIA_KWH = 0.05;
function flussoDellEnergia(config, states = {}, periodo = "adesso", totali = null) {
  const e = energiaPulita(config?.energia || config || {});
  const soc = numeroDi(states, e.soc);
  if (periodo === "giorno" || periodo === "mese") {
    const p = e[periodo];
    let attesa = false;
    const leggi = (misura) => {
      if (entita(p[misura])) return kwh(states, p[misura]);
      if (!entita(e.totale[misura])) return null;
      const v = totali?.[periodo]?.[misura];
      if (totali == null) attesa = true;
      return Number.isFinite(v) ? Math.max(0, v) : null;
    };
    const n2 = {
      solare: leggi("solare"),
      casa: leggi("casa"),
      comprata: leggi("comprata"),
      venduta: leggi("venduta"),
      carica: leggi("carica"),
      scarica: leggi("scarica")
    };
    const c2 = (v) => (v ?? 0) > SOGLIA_KWH;
    const entStorico = (misura) => p[misura] || e.totale[misura] || null;
    const storico2 = {
      solare: entStorico("solare"),
      casa: entStorico("casa"),
      rete: entStorico("comprata"),
      batteria: entStorico("carica")
    };
    return {
      periodo,
      unita: "kWh",
      soc,
      nodi: n2,
      attesa,
      storico: storico2,
      linee: {
        soleCasa: c2(n2.solare) && c2(n2.casa),
        soleRete: c2(n2.solare) && c2(n2.venduta),
        soleBatteria: c2(n2.solare) && c2(n2.carica),
        reteCasa: c2(n2.comprata),
        batteriaCasa: c2(n2.scarica)
      },
      configurato: Object.values(p).some(Boolean) || Object.values(e.totale).some(Boolean)
    };
  }
  const solare = watt(states, e.solare);
  const casa = watt(states, e.casa);
  const rete = dueVersi(states, e.rete, e.reteGirata, e.prelievo, e.immissione);
  const batt = dueVersi(states, e.batteria, e.batteriaGirata, e.scarica, e.carica);
  const n = {
    solare: solare === null ? null : Math.max(0, solare),
    casa: casa === null ? null : Math.max(0, casa),
    comprata: rete.noto ? rete.uno : null,
    venduta: rete.noto ? rete.altro : null,
    scarica: batt.noto ? batt.uno : null,
    carica: batt.noto ? batt.altro : null
  };
  const c = (v, soglia = SOGLIA_W) => (v ?? 0) > soglia;
  const storico = {
    solare: e.solare || null,
    casa: e.casa || null,
    rete: e.rete || e.prelievo || null,
    batteria: e.batteria || e.scarica || e.carica || null
  };
  return {
    periodo: "adesso",
    unita: "W",
    soc,
    nodi: n,
    attesa: false,
    storico,
    linee: {
      soleCasa: c(n.solare) && c(n.casa),
      soleRete: c(n.solare) && c(n.venduta, 50),
      soleBatteria: c(n.solare) && c(n.carica),
      reteCasa: c(n.comprata, 50),
      batteriaCasa: c(n.scarica)
    },
    configurato: Boolean(e.solare || e.casa || e.rete || e.prelievo || e.batteria || e.scarica)
  };
}
function periodiDellEnergia(config) {
  const e = energiaPulita(config?.energia || {});
  const fuori = [];
  if (e.solare || e.casa || e.rete || e.prelievo || e.batteria || e.scarica) fuori.push("adesso");
  const totale = Object.values(e.totale).some(Boolean);
  if (totale || Object.values(e.giorno).some(Boolean)) fuori.push("giorno");
  if (totale || Object.values(e.mese).some(Boolean)) fuori.push("mese");
  return fuori;
}
var MISURE = Object.freeze(["solare", "casa", "comprata", "venduta", "carica", "scarica"]);
function contatoriTotali(config) {
  const e = energiaPulita(config?.energia || config || {});
  const fuori = /* @__PURE__ */ new Set();
  for (const misura of MISURE) {
    const id = e.totale[misura];
    if (id && (!e.giorno[misura] || !e.mese[misura])) fuori.add(id);
  }
  return [...fuori];
}
function domandaDeiTotali(config, adesso) {
  const ids = contatoriTotali(config);
  if (!ids.length) return null;
  return { ...domandaDeiConsumi(ids, adesso), types: ["change", "state"] };
}
function kwhPerUnita2(states, id) {
  const unita = clean(states?.[id]?.attributes?.unit_of_measurement).toLowerCase();
  return unita === "wh" ? 1e-3 : unita === "mwh" ? 1e3 : 1;
}
function ultimoStato(risposta, id) {
  const elenco3 = Array.isArray(risposta?.[id]) ? risposta[id] : [];
  for (let i = elenco3.length - 1; i >= 0; i -= 1) {
    const v = elenco3[i]?.state;
    if (v === null || v === void 0 || v === "") continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}
function kwhDaiTotali(risposta, config, states = {}, adesso = Date.now()) {
  const e = energiaPulita(config?.energia || config || {});
  const fuori = { giorno: {}, mese: {}, senzaStatistiche: [] };
  for (const misura of MISURE) {
    const id = e.totale[misura];
    fuori.giorno[misura] = null;
    fuori.mese[misura] = null;
    if (!id) continue;
    const conto = consumiDallaRisposta(risposta, id, adesso);
    if (conto.oggi === null && conto.mese === null) {
      if (!fuori.senzaStatistiche.includes(id)) fuori.senzaStatistiche.push(id);
      continue;
    }
    const prima = ultimoStato(risposta, id);
    const ora = numeroDi(states, id);
    const coda = prima !== null && ora !== null && ora >= prima ? ora - prima : 0;
    const k = kwhPerUnita2(states, id);
    if (conto.oggi !== null) fuori.giorno[misura] = Math.max(0, conto.oggi + coda) * k;
    if (conto.mese !== null) fuori.mese[misura] = Math.max(0, conto.mese + coda) * k;
  }
  return fuori;
}
function domandaDellaStoriaDeiTotali(ids, periodo, adesso) {
  return domandaDellaStoria(ids, periodo === "mese" ? "month" : "day", adesso);
}
function aggiungiDallaStoria(conti, risposta, config, states, periodo, adesso) {
  const e = energiaPulita(config?.energia || config || {});
  const inizio = inizioDelPeriodo(periodo === "mese" ? "month" : "day", adesso).getTime();
  for (const misura of MISURE) {
    const id = e.totale[misura];
    if (!id || conti[periodo][misura] !== null) continue;
    const righe = righeDellaStoria(risposta, id);
    if (!righe.length) continue;
    if (periodo === "mese" && righe[0].quando > inizio + 6e4) continue;
    const unita = clean(states?.[id]?.attributes?.unit_of_measurement) || "kWh";
    conti[periodo][misura] = kwhDallaStoriaDelContatore(risposta, id, unita);
  }
  return conti;
}
function servizioPerAprire(id) {
  const d = dominio(id);
  if (d === "button" || d === "input_button") return { domain: d, service: "press" };
  if (d === "lock") return { domain: d, service: "unlock" };
  if (d === "cover") return { domain: d, service: "open_cover" };
  if (d === "script" || d === "scene") return { domain: d, service: "turn_on" };
  if (d === "switch" || d === "input_boolean") return { domain: d, service: "turn_on" };
  return null;
}
function servizioDelModo(modo, acceso2) {
  const id = entita(modo?.entita);
  const d = dominio(id);
  const data = { entity_id: id };
  if (d === "switch" || d === "input_boolean" || d === "light")
    return { domain: d, service: acceso2 ? "turn_off" : "turn_on", data };
  if (d === "button" || d === "input_button") return { domain: d, service: "press", data };
  if (d === "script" || d === "scene") return { domain: d, service: "turn_on", data };
  if (d === "automation") return { domain: d, service: "trigger", data };
  if (d === "select" || d === "input_select") {
    const opzione = clean(modo?.opzione);
    return opzione ? { domain: d, service: "select_option", data: { ...data, option: opzione } } : null;
  }
  if (d === "alarm_control_panel") return { domain: d, service: "alarm_arm_away", data };
  return null;
}
var MUTI_DELL_ANTIFURTO = /* @__PURE__ */ new Set(["", "unavailable", "unknown", "none"]);
function dettoInserito(modo, states) {
  const v = clean(states?.[modo?.stato || modo?.entita]?.state).toLowerCase();
  if (MUTI_DELL_ANTIFURTO.has(v)) return false;
  const atteso = clean(modo?.valore).toLowerCase();
  if (atteso) return v === atteso;
  return v === "on" || v === "armed" || v.startsWith("armed_");
}
function modoInserito(modo, states = {}, modi = null) {
  if (!dettoInserito(modo, states)) return false;
  if (!Array.isArray(modi)) return true;
  const primo = modi.find((m) => dettoInserito(m, states));
  return !primo || primo === modo;
}
var conEntita = (tipo) => tipo === "apri" || Boolean(DOMINI_DEI_RIQUADRI[tipo]);
var TASTI_DELLA_STANZA = 6;
var vociDelBlocco = (pagina, chiave2) => elenco(elenco(pagina?.blocchi).find((b) => b?.key === chiave2)?.voci);
var entitaDellaVoce = (voce) => entita(voce?.entity || voce?.entities?.[0] || voce?.entity_id || voce?.id);
function riquadriDallaStanza(pagina, quanti = TASTI_DELLA_STANZA) {
  const proposti = [];
  const viste = /* @__PURE__ */ new Set();
  const metti = (tipo, voce, quante = quanti) => {
    let messe = 0;
    for (const v of voce) {
      if (proposti.length >= quanti || messe >= quante) return;
      const id = entitaDellaVoce(v);
      if (!id || viste.has(id) || !DOMINI_DEI_RIQUADRI[tipo].includes(dominio(id))) continue;
      viste.add(id);
      proposti.push(
        nuovoRiquadro(tipo, {
          id: `p${proposti.length + 1}`,
          entita: id,
          nome: testo(v?.name || v?.nome, 30)
        })
      );
      messe += 1;
    }
  };
  metti("clima", vociDelBlocco(pagina, "clima"), 1);
  metti("luce", vociDelBlocco(pagina, "luci"), 3);
  metti("tapparella", vociDelBlocco(pagina, "coperture"), 1);
  metti("presa", vociDelBlocco(pagina, "prese"), 1);
  metti("scena", vociDelBlocco(pagina, "altro"), 1);
  metti("luce", vociDelBlocco(pagina, "luci"));
  metti("tapparella", vociDelBlocco(pagina, "coperture"));
  metti("presa", vociDelBlocco(pagina, "prese"));
  return proposti;
}
var CIELI = Object.freeze({
  sunny: "sole",
  "clear-night": "notte",
  partlycloudy: "nuvole-sole",
  cloudy: "nuvole",
  windy: "nuvole-sole",
  "windy-variant": "nuvole",
  fog: "nebbia",
  rainy: "pioggia",
  pouring: "pioggia",
  hail: "pioggia",
  lightning: "temporale",
  "lightning-rainy": "temporale",
  snowy: "neve",
  "snowy-rainy": "neve",
  exceptional: "nuvole"
});
function cieloDelMeteo(condizione, sole = "") {
  const cielo = CIELI[clean(condizione).toLowerCase()] || "sole";
  const notte = clean(sole).toLowerCase() === "below_horizon";
  return notte && (cielo === "sole" || cielo === "nuvole-sole") ? "notte" : cielo;
}
function colonneDeiRiquadri(quanti) {
  return [3, 5, 6, 9].includes(Number(quanti)) ? 3 : 4;
}
function grigliaDeiRiquadri(quanti, { vivo = false } = {}) {
  const n = Math.max(0, Math.floor(Number(quanti) || 0));
  const colonne = colonneDeiRiquadri(n);
  const accanto = n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 || n === 9 ? 3 : 4;
  return {
    colonne,
    righe: Math.max(1, Math.ceil(n / colonne)),
    righeInDue: Math.max(1, Math.ceil(n / 2)),
    codaSola: (n - (vivo && n > 0 ? 1 : 0)) % 2 === 1,
    accanto,
    primoLargo: n === 3 || n === 5 || n === 7
  };
}
var acceso = (s) => {
  const v = clean(s?.state).toLowerCase();
  if (MUTI2.has(v)) return null;
  return v === "on" || v === "open" || v === "opening" || v === "heat" || v === "cool";
};
function statoDelRiquadro(r, states = {}) {
  const id = entita(r?.entita);
  const s = states?.[id];
  if (!id) return { configurato: false };
  if (!s || MUTI2.has(clean(s.state).toLowerCase())) return { configurato: true, muto: true };
  const a = s.attributes || {};
  if (r.tipo === "luce" || r.tipo === "presa") {
    const su = acceso(s);
    const luminosita = Number(a.brightness);
    return {
      configurato: true,
      acceso: Boolean(su),
      percento: su && Number.isFinite(luminosita) && dominio(id) === "light" ? Math.max(1, Math.round(luminosita / 255 * 100)) : null
    };
  }
  if (r.tipo === "clima") {
    const c = climaDi(id, states);
    return { configurato: true, acceso: c.modo !== "off", ...c };
  }
  if (r.tipo === "tapparella") {
    const posizione = Number(a.current_position);
    return {
      configurato: true,
      acceso: false,
      aperta: clean(s.state) === "open" || clean(s.state) === "opening",
      inMoto: clean(s.state) === "opening" || clean(s.state) === "closing",
      posizione: Number.isFinite(posizione) ? Math.round(posizione) : null
    };
  }
  return { configurato: true, acceso: false };
}
var finito = (v) => v === null || v === void 0 || v === "" ? null : Number(v);
var numeroFinito = (v) => Number.isFinite(finito(v)) ? finito(v) : null;
function climaDi(id, states = {}) {
  const s = states?.[entita(id)];
  const a = s?.attributes || {};
  const passo = numeroFinito(a.target_temp_step) || (a.temperature_unit === "°F" ? 1 : 0.5);
  return {
    attuale: numeroFinito(a.current_temperature),
    obiettivo: numeroFinito(a.temperature),
    minimo: numeroFinito(a.min_temp) ?? 7,
    massimo: numeroFinito(a.max_temp) ?? 35,
    passo,
    modo: clean(s?.state).toLowerCase(),
    modi: elenco(a.hvac_modes).map((m) => clean(m).toLowerCase()).filter(Boolean),
    azione: clean(a.hvac_action).toLowerCase(),
    umidita: numeroFinito(a.current_humidity)
  };
}
function servizioDelRiquadro(r) {
  const id = entita(r?.entita);
  const d = dominio(id);
  if (!id) return null;
  const data = { entity_id: id };
  if (r.tipo === "luce" || r.tipo === "presa") {
    if (d === "input_boolean") return { domain: d, service: "toggle", data };
    if (["light", "switch", "fan"].includes(d)) return { domain: d, service: "toggle", data };
    return null;
  }
  if (r.tipo === "scena") {
    if (d === "button" || d === "input_button") return { domain: d, service: "press", data };
    if (d === "automation") return { domain: d, service: "trigger", data };
    if (d === "scene" || d === "script") return { domain: d, service: "turn_on", data };
  }
  return null;
}
var MODI_A_COLORI = /* @__PURE__ */ new Set(["hs", "rgb", "rgbw", "rgbww", "xy"]);
var COLORI_DELLA_LUCE = Object.freeze([
  [255, 59, 48],
  [255, 149, 0],
  [255, 214, 10],
  [52, 199, 89],
  [0, 199, 190],
  [10, 132, 255],
  [94, 92, 230],
  [255, 55, 175]
]);
var BIANCHI_DELLA_LUCE = Object.freeze([2700, 4e3, 6e3]);
function regolazioniDellaLuce(id, states = {}) {
  const e = entita(id);
  if (dominio(e) !== "light") return null;
  const s = states?.[e];
  if (!s) return null;
  const a = s.attributes || {};
  const modi = elenco(a.supported_color_modes).map((m) => clean(m).toLowerCase());
  const luminosita = Number(a.brightness);
  const intensita = modi.length ? modi.some((m) => m !== "onoff") : Number.isFinite(luminosita);
  if (!intensita) return null;
  const minimo = numeroFinito(a.min_color_temp_kelvin);
  const massimo = numeroFinito(a.max_color_temp_kelvin);
  const su = clean(s.state).toLowerCase() === "on";
  const rgb = elenco(a.rgb_color).map(Number);
  return {
    acceso: su,
    percento: su && Number.isFinite(luminosita) ? Math.max(1, Math.round(luminosita / 255 * 100)) : su ? 100 : 0,
    colori: modi.some((m) => MODI_A_COLORI.has(m)),
    bianchi: modi.includes("color_temp"),
    minimoK: minimo ?? 2e3,
    massimoK: massimo ?? 6500,
    rgb: su && rgb.length === 3 && rgb.every(Number.isFinite) ? rgb : null
  };
}
var unByte = (v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0)));
function rgbDaEsadecimale(testo3) {
  const m = /^#?([0-9a-f]{6})$/i.exec(clean(testo3));
  if (!m) return null;
  const n = Number.parseInt(m[1], 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
function esadecimaleDaRgb(rgb) {
  return `#${elenco(rgb).slice(0, 3).map((v) => unByte(v).toString(16).padStart(2, "0")).join("")}`;
}
function servizioDellaLuce(id, voluto = {}, states = {}) {
  const e = entita(id);
  if (dominio(e) !== "light") return null;
  const data = { entity_id: e };
  if (voluto.spegni) return { domain: "light", service: "turn_off", data };
  if (voluto.percento !== void 0) {
    const p = Math.round(Number(voluto.percento));
    if (!Number.isFinite(p)) return null;
    if (p <= 0) return { domain: "light", service: "turn_off", data };
    return {
      domain: "light",
      service: "turn_on",
      data: { ...data, brightness_pct: Math.min(100, p) }
    };
  }
  if (voluto.rgb) {
    const rgb = elenco(voluto.rgb).slice(0, 3).map(unByte);
    if (rgb.length !== 3) return null;
    return { domain: "light", service: "turn_on", data: { ...data, rgb_color: rgb } };
  }
  if (voluto.kelvin !== void 0) {
    const k = Number(voluto.kelvin);
    if (!Number.isFinite(k)) return null;
    const l = regolazioniDellaLuce(e, states);
    const kelvin = Math.round(l ? Math.min(l.massimoK, Math.max(l.minimoK, k)) : k);
    return { domain: "light", service: "turn_on", data: { ...data, color_temp_kelvin: kelvin } };
  }
  return null;
}
function servizioDelClima(id, states = {}, verso = 1) {
  const c = climaDi(id, states);
  const da = c.obiettivo ?? c.attuale;
  if (da === null || !entita(id)) return null;
  const grezza = da + Math.sign(verso) * c.passo;
  const tonda = Math.round(grezza / c.passo) * c.passo;
  const temperatura = Math.min(c.massimo, Math.max(c.minimo, Number(tonda.toFixed(2))));
  return {
    domain: "climate",
    service: "set_temperature",
    data: { entity_id: entita(id), temperature: temperatura },
    temperatura
  };
}
function servizioDelModoDelClima(id, modo) {
  const m = clean(modo).toLowerCase();
  if (!entita(id) || !/^[a-z_]{2,20}$/.test(m)) return null;
  return {
    domain: "climate",
    service: "set_hvac_mode",
    data: { entity_id: entita(id), hvac_mode: m }
  };
}
function servizioDellaTapparella(id, gesto) {
  const servizio = { su: "open_cover", ferma: "stop_cover", giu: "close_cover" }[gesto];
  if (!entita(id) || !servizio || dominio(id) !== "cover") return null;
  return { domain: "cover", service: servizio, data: { entity_id: entita(id) } };
}

// src/core/casa-3d.js
var CHIAVE_CASA3D = "cd_casa3d";
var VERSIONE_CASA3D = 1;
var PIANI_AL_MASSIMO = 12;
var STANZE_AL_MASSIMO2 = 60;
var ARREDI_AL_MASSIMO = 600;
var DISPOSITIVI_AL_MASSIMO = 400;
var APERTURE_AL_MASSIMO = 300;
var PASSO_SALVATO = 0.05;
var CELLE_AL_MASSIMO = 1200 * 1200;
var CELLA = Object.freeze({ fuori: -2, muro: -3, davanzale: -4, porta: -5 });
function elettrodomestico(icona, nome, parole2) {
  return {
    icona,
    nome,
    domini: ["sensor", "switch", "binary_sensor", "input_boolean", "select", "input_select"],
    classi: [],
    parole: parole2,
    mont: "muro",
    tocco: null,
    elettrodomestico: true
  };
}
var DISPOSITIVI_3D = Object.freeze({
  luce: {
    icona: "💡",
    nome: ["Punto luce", "Light"],
    domini: ["light", "switch"],
    classi: [],
    parole: ["luce", "lamp", "light", "faretti", "plafon"],
    mont: "soffitto",
    tocco: "accendi"
  },
  telecamera: {
    icona: "📷",
    nome: ["Telecamera", "Camera"],
    domini: ["camera"],
    classi: [],
    parole: ["cam", "telecamera"],
    mont: "angolo",
    tocco: "guarda"
  },
  tapparella: {
    icona: "🪟",
    nome: ["Tapparella", "Shutter"],
    domini: ["cover"],
    classi: ["shutter", "blind", "window", "curtain", "awning", "shade"],
    parole: ["tapparella", "persiana", "tenda", "shutter"],
    mont: "finestra",
    tocco: "apri"
  },
  finestra: {
    icona: "🪟",
    nome: ["Sensore finestra", "Window sensor"],
    domini: ["binary_sensor"],
    classi: ["window", "opening"],
    parole: ["finestra", "window"],
    mont: "finestra",
    tocco: null
  },
  porta: {
    icona: "🚪",
    nome: ["Sensore porta", "Door sensor"],
    domini: ["binary_sensor", "lock"],
    classi: ["door", "garage_door", "opening"],
    parole: ["porta", "door", "ingresso", "portone"],
    mont: "porta",
    tocco: null
  },
  movimento: {
    icona: "🚶",
    nome: ["Sensore movimento", "Motion sensor"],
    domini: ["binary_sensor"],
    classi: ["motion", "occupancy"],
    parole: ["movimento", "motion", "pir"],
    mont: "angolo",
    tocco: null
  },
  presenza: {
    icona: "📡",
    nome: ["Sensore presenza", "Presence sensor"],
    domini: ["binary_sensor"],
    classi: ["occupancy", "presence"],
    parole: ["presenza", "presence", "mmwave", "occupancy"],
    mont: "soffitto",
    tocco: null
  },
  termometro: {
    icona: "🌡️",
    nome: ["Termometro", "Thermometer"],
    domini: ["sensor"],
    classi: ["temperature"],
    parole: ["temperatura", "temperature"],
    mont: "muro",
    tocco: null
  },
  clima: {
    icona: "❄️",
    nome: ["Climatizzatore", "Air conditioner"],
    domini: ["climate"],
    classi: [],
    parole: ["clima", "condizionatore", "split", "ac"],
    mont: "muro",
    tocco: "accendi"
  },
  termostato: {
    icona: "🔥",
    nome: ["Termostato", "Thermostat"],
    domini: ["climate"],
    classi: [],
    parole: ["termostato", "thermostat", "riscaldamento"],
    mont: "muro",
    tocco: null
  },
  fumo: {
    icona: "🚨",
    nome: ["Rilevatore fumo", "Smoke detector"],
    domini: ["binary_sensor"],
    classi: ["smoke", "gas", "carbon_monoxide"],
    parole: ["fumo", "smoke", "gas"],
    mont: "soffitto",
    tocco: null
  },
  acqua: {
    icona: "💧",
    nome: ["Sensore allagamento", "Leak sensor"],
    domini: ["binary_sensor"],
    classi: ["moisture"],
    parole: ["acqua", "allagamento", "leak", "water"],
    mont: "pavimento",
    tocco: null
  },
  presa: {
    icona: "🔌",
    nome: ["Presa", "Plug"],
    domini: ["switch"],
    classi: ["outlet"],
    parole: ["presa", "plug", "outlet"],
    mont: "muro",
    tocco: "accendi"
  },
  tv: {
    icona: "📺",
    nome: ["TV", "TV"],
    domini: ["media_player"],
    classi: ["tv"],
    parole: ["tv", "televisore"],
    mont: "muro",
    tocco: "accendi"
  },
  altoparlante: {
    icona: "🔊",
    nome: ["Altoparlante", "Speaker"],
    domini: ["media_player"],
    classi: ["speaker"],
    parole: ["echo", "speaker", "sonos", "altoparlante"],
    mont: "muro",
    tocco: null
  },
  antifurto: {
    icona: "🛡️",
    nome: ["Sirena / sensore allarme", "Alarm sensor"],
    domini: ["binary_sensor", "alarm_control_panel"],
    classi: ["motion", "tamper", "safety"],
    parole: ["allarme", "alarm", "sirena"],
    mont: "angolo",
    tocco: null
  },
  pannello: {
    icona: "🖲️",
    nome: ["Pannello / interruttore", "Wall panel"],
    domini: ["switch", "light", "button", "event"],
    classi: [],
    parole: ["pannello", "interruttore", "touch"],
    mont: "muro",
    tocco: null
  },
  /* «Asciugatrice e lavastoviglie non c'e' da poterle inserire»: gli
   * elettrodomestici stanno a terra contro il muro e rispondono all'entita'
   * che dice se lavorano — la presa che misura i watt, lo stato del
   * programma, un interruttore. */
  lavatrice: elettrodomestico(
    "🫧",
    ["Lavatrice", "Washing machine"],
    ["lavatrice", "washer", "washing", "lavaggio"]
  ),
  asciugatrice: elettrodomestico(
    "🌀",
    ["Asciugatrice", "Dryer"],
    ["asciugatrice", "dryer", "asciuga"]
  ),
  lavastoviglie: elettrodomestico(
    "🍽️",
    ["Lavastoviglie", "Dishwasher"],
    ["lavastoviglie", "dishwasher", "lavapiatti"]
  ),
  forno: elettrodomestico("🔥", ["Forno", "Oven"], ["forno", "oven"])
});
var TIPI_DI_DISPOSITIVO = Object.freeze(Object.keys(DISPOSITIVI_3D));
var ELETTRODOMESTICI_3D = Object.freeze(
  TIPI_DI_DISPOSITIVO.filter((k) => DISPOSITIVI_3D[k].elettrodomestico)
);
var clean2 = (v) => String(v ?? "").trim();
var testo2 = (v, quanto = 60) => clean2(v).slice(0, quanto);
var elenco2 = (v) => Array.isArray(v) ? v : [];
var numero4 = (v, min, max, ripiego) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : ripiego;
};
var colore2 = (v, ripiego = "") => /^#[0-9a-f]{6}$/i.test(clean2(v)) ? clean2(v).toLowerCase() : ripiego;
var chiave = (v, ripiego = "") => /^[a-z0-9_]{1,24}$/.test(clean2(v)) ? clean2(v) : ripiego;
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function aBase64(byte) {
  let out = "";
  for (let i = 0; i < byte.length; i += 3) {
    const a = byte[i], b = byte[i + 1], c = byte[i + 2];
    out += B64[a >> 2] + B64[(a & 3) << 4 | (b ?? 0) >> 4];
    out += b === void 0 ? "=" : B64[(b & 15) << 2 | (c ?? 0) >> 6];
    out += c === void 0 ? "=" : B64[c & 63];
  }
  return out;
}
function daBase64(testo64) {
  const s = clean2(testo64).replace(/[^A-Za-z0-9+/]/g, "");
  const out = [];
  for (let i = 0; i < s.length; i += 4) {
    const n = [0, 1, 2, 3].map((k) => B64.indexOf(s[i + k] ?? "A"));
    out.push(n[0] << 2 | n[1] >> 4);
    if (i + 2 < s.length) out.push((n[1] & 15) << 4 | n[2] >> 2);
    if (i + 3 < s.length) out.push((n[2] & 3) << 6 | n[3]);
  }
  return out;
}
function comprimiGriglia(tipo) {
  const byte = [];
  const N = tipo.length;
  for (let i = 0; i < N; ) {
    const v = Math.max(-8, Math.min(247, tipo[i] | 0));
    let n = 1;
    while (i + n < N && Math.max(-8, Math.min(247, tipo[i + n] | 0)) === v) n++;
    byte.push(v + 8);
    let resto = n;
    do {
      let b = resto & 127;
      resto = Math.floor(resto / 128);
      if (resto > 0) b |= 128;
      byte.push(b);
    } while (resto > 0);
    i += n;
  }
  return aBase64(byte);
}
function espandiGriglia(testo64, N) {
  const tipo = new Int16Array(Math.max(0, Math.min(CELLE_AL_MASSIMO, N | 0))).fill(CELLA.fuori);
  const byte = daBase64(testo64);
  let i = 0, k = 0;
  while (k < byte.length && i < tipo.length) {
    const v = byte[k++] - 8;
    let n = 0, peso = 1, b;
    do {
      b = byte[k++] ?? 0;
      n += (b & 127) * peso;
      peso *= 128;
    } while (b & 128 && k < byte.length);
    const fine = Math.min(tipo.length, i + n);
    for (; i < fine; i++) tipo[i] = v;
  }
  return tipo;
}
function ricampiona({ W, H: H2, passo, tipo }, nuovoPasso = PASSO_SALVATO) {
  const f = passo / nuovoPasso;
  const W2 = Math.max(1, Math.round(W * f)), H22 = Math.max(1, Math.round(H2 * f));
  const out = new Int16Array(W2 * H22);
  for (let y = 0; y < H22; y++) {
    const sy = Math.min(H2 - 1, Math.floor((y + 0.5) / f));
    for (let x = 0; x < W2; x++) {
      const sx = Math.min(W - 1, Math.floor((x + 0.5) / f));
      out[y * W2 + x] = tipo[sy * W + sx];
    }
  }
  return { W: W2, H: H22, passo: nuovoPasso, tipo: out };
}
var punto = (p) => ({ x: numero4(p?.x, -500, 500, 0), y: numero4(p?.y, -500, 500, 0) });
function stanzaPulita(s) {
  const id = Number(s?.id);
  if (!Number.isInteger(id) || id < 1 || id > 247) return null;
  return {
    id,
    nome: testo2(s?.nome, 40) || `Stanza ${id}`,
    area: testo2(s?.area, 64),
    // l'area di Home Assistant (area_id), se c'e'
    pavimento: s?.pavimento ? {
      tipo: chiave(s.pavimento.tipo, "gres60"),
      colore: colore2(s.pavimento.colore, "#d9cbb3"),
      colore2: colore2(s.pavimento.colore2),
      diagonale: s.pavimento.diagonale === true
    } : null,
    pareti: colore2(s?.pareti),
    fuori: s?.fuori === true
  };
}
function aperturaPulita(a) {
  const tipo = ["porta", "finestra"].includes(a?.tipo) ? a.tipo : null;
  if (!tipo) return null;
  return {
    tipo,
    ...punto({ x: a.cx ?? a.x, y: a.cy ?? a.y }),
    largo: numero4(a?.largo, 0.4, 6, 0.9),
    orizz: a?.orizz !== false,
    verso: [-1, 0, 1].includes(a?.verso) ? a.verso : 0,
    portafinestra: a?.portafinestra === true,
    stanza: numero4(a?.stanza, 0, 247, 0) | 0
  };
}
function arredoPulito(a) {
  const k = chiave(a?.k);
  if (!k) return null;
  return {
    k,
    stanza: numero4(a?.stanza, 0, 247, 0) | 0,
    ...punto(a),
    rot: numero4(a?.rot, -100, 100, 0),
    tinta: colore2(a?.tinta),
    sotto: a?.sotto === true,
    /* la larghezza vista nella foto, se diversa da quella del catalogo */
    ...Number(a?.l) > 0 ? { l: numero4(a.l, 0.2, 8, 0) } : {}
  };
}
function dispositivoPulito(d) {
  const k = TIPI_DI_DISPOSITIVO.includes(d?.k) ? d.k : null;
  if (!k) return null;
  return {
    k,
    stanza: numero4(d?.stanza, 0, 247, 0) | 0,
    ...punto(d),
    h: numero4(
      d?.h,
      0,
      4,
      DISPOSITIVI_3D[k].mont === "soffitto" ? 2.9 : DISPOSITIVI_3D[k].mont === "pavimento" ? 0 : 2.3
    ),
    rot: numero4(d?.rot, -100, 100, 0),
    entity: entita(d?.entity),
    nome: testo2(d?.nome, 40),
    fov: k === "telecamera" ? numero4(d?.fov, 40, 180, 100) : void 0,
    da: ["foto", "mano", "auto"].includes(d?.da) ? d.da : "mano"
  };
}
function pianoPulito(p, i) {
  const W = numero4(p?.W, 1, 1200, 0) | 0, H2 = numero4(p?.H, 1, 1200, 0) | 0;
  if (!W || !H2 || W * H2 > CELLE_AL_MASSIMO || !clean2(p?.griglia)) return null;
  const stanze = elenco2(p?.stanze).map(stanzaPulita).filter(Boolean).slice(0, STANZE_AL_MASSIMO2);
  return {
    k: chiave(p?.k, `piano${i}`),
    nome: testo2(p?.nome, 30) || `Piano ${i}`,
    livello: numero4(p?.livello, -3, 30, i) | 0,
    W,
    H: H2,
    passo: numero4(p?.passo, 0.02, 0.2, PASSO_SALVATO),
    griglia: clean2(p.griglia).slice(0, 2e6),
    stanze,
    aperture: elenco2(p?.aperture).map(aperturaPulita).filter(Boolean).slice(0, APERTURE_AL_MASSIMO),
    arredi: elenco2(p?.arredi).map(arredoPulito).filter(Boolean).slice(0, ARREDI_AL_MASSIMO),
    dispositivi: elenco2(p?.dispositivi).map(dispositivoPulito).filter(Boolean).slice(0, DISPOSITIVI_AL_MASSIMO)
  };
}
var UNITA_DEL_MODELLO = Object.freeze({
  m: 1,
  cm: 0.01,
  mm: 1e-3,
  in: 0.0254,
  ft: 0.3048
});
var FORMATI_DEL_MODELLO = Object.freeze(["glb", "gltf", "obj"]);
var COORDINATA = 1e7;
function dispositivoDelModelloPulito(d) {
  const base = dispositivoPulito(d);
  if (!base) return null;
  const c = (v) => numero4(v, -COORDINATA, COORDINATA, 0);
  return {
    k: base.k,
    x: c(d?.x),
    y: c(d?.y),
    z: c(d?.z),
    entity: base.entity,
    nome: base.nome,
    ...base.k === "telecamera" ? { fov: base.fov } : {},
    da: "mano"
  };
}
function modelloPulito(m) {
  if (!m || typeof m !== "object") return null;
  const id = /^[a-f0-9]{16}$/.test(clean2(m.id)) ? clean2(m.id) : "";
  const formato = FORMATI_DEL_MODELLO.includes(m.formato) ? m.formato : "";
  if (!id || !formato) return null;
  const rot = Math.round(numero4(m.rot, -180, 180, 0));
  return {
    id,
    formato,
    nome: testo2(m.nome, 80) || `modello.${formato}`,
    peso: Math.round(numero4(m.peso, 0, 1e9, 0)),
    impronta: /^[a-f0-9]{16,64}$/.test(clean2(m.impronta)) ? clean2(m.impronta) : "",
    unita: Object.keys(UNITA_DEL_MODELLO).includes(m.unita) ? m.unita : "m",
    su: m.su === "z" ? "z" : "y",
    rot,
    scala: numero4(m.scala, 1e-3, 1e3, 1),
    triangoli: Math.round(numero4(m.triangoli, 0, 1e9, 0)),
    /* Spento, resta scritto: si torna alla casa generata senza perderlo. */
    attivo: m.attivo !== false,
    dispositivi: elenco2(m.dispositivi).map(dispositivoDelModelloPulito).filter(Boolean).slice(0, DISPOSITIVI_AL_MASSIMO)
  };
}
var usaIlModello = (casa) => Boolean(casa?.modello?.id && casa.modello.attivo);
function casaDelModello(casa, nome = "") {
  const m = casa?.modello;
  if (!m) return casa;
  return {
    ...casa,
    piani: [
      {
        k: "modello",
        nome: testo2(nome, 30) || testo2(m.nome.replace(/\.[a-z0-9]+$/i, ""), 30) || "3D",
        livello: 0,
        stanze: [],
        aperture: [],
        arredi: [],
        dispositivi: m.dispositivi
      }
    ],
    esterno: { ...casa.esterno, telecamere: [] },
    /* i dispositivi stanno gia' nel piano qui sopra: due volte si conterebbero due volte */
    modello: { ...m, dispositivi: [] }
  };
}
function casa3dPulita(raw) {
  const c = raw && typeof raw === "object" ? raw : {};
  const e = c.esterno && typeof c.esterno === "object" ? c.esterno : {};
  const tipo = c.tipo === "palazzo" ? "palazzo" : "villa";
  const piani = elenco2(c.piani).map(pianoPulito).filter(Boolean).slice(0, PIANI_AL_MASSIMO);
  return {
    versione: VERSIONE_CASA3D,
    /* Accesa anche senza piani: una plancia «Casa 3D» appena nata e' gia'
     * lei, e mostra «Crea la tua casa» invece di ricadere nella classica. */
    attiva: c.attiva === true,
    tipo,
    esterno: {
      pianiPalazzo: numero4(e.pianiPalazzo, 2, 20, 6) | 0,
      mioPiano: numero4(e.mioPiano, 0, 19, 0) | 0,
      tetto: e.tetto === "piano" ? "piano" : "falde",
      facciata: colore2(e.facciata, "#e9d4ae"),
      persiane: colore2(e.persiane, "#3f6b4e"),
      coppi: colore2(e.coppi, "#b5532f"),
      giardino: e.giardino !== false,
      telecamere: elenco2(e.telecamere).map(dispositivoPulito).filter((d) => d && d.k === "telecamera").slice(0, 16)
    },
    piani,
    modello: modelloPulito(c.modello)
  };
}
var CASA3D_VUOTA = Object.freeze(casa3dPulita({}));
var parole = (s) => clean2(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 2);
function entitaCandidate(k, { stanza = "", area = "", states = {}, aree = {}, usate = [] } = {}) {
  const D = DISPOSITIVI_3D[k];
  if (!D) return [];
  const daStanza = /* @__PURE__ */ new Set([...parole(stanza), ...parole(area)]);
  const usateSet = new Set(usate);
  const out = [];
  for (const [id, st] of Object.entries(states || {})) {
    const dom = id.split(".")[0];
    if (!D.domini.includes(dom)) continue;
    const attr = st?.attributes || {};
    const classe = clean2(attr.device_class);
    if (D.classi.length && dom === "binary_sensor" && !D.classi.includes(classe)) continue;
    if (D.classi.length && dom === "sensor" && !D.classi.includes(classe)) continue;
    let punti = 10;
    if (D.classi.includes(classe)) punti += 20;
    const nome = `${id} ${attr.friendly_name || ""}`;
    const sue = parole(nome);
    if (sue.some((w) => D.parole.some((p) => w.startsWith(p)))) punti += 8;
    const suaArea = aree[id] || "";
    if (suaArea && area && suaArea === area) punti += 40;
    if (sue.some((w) => daStanza.has(w)) || parole(suaArea).some((w) => daStanza.has(w)))
      punti += 25;
    if (usateSet.has(id)) punti -= 50;
    if (st?.state === "unavailable") punti -= 5;
    out.push({ entity: id, nome: clean2(attr.friendly_name) || id, punti });
  }
  return out.sort((a, b) => b.punti - a.punti || a.nome.localeCompare(b.nome));
}
function entitaProposta(k, contesto) {
  const [prima] = entitaCandidate(k, contesto);
  return prima && prima.punti >= 35 ? prima.entity : "";
}
var ACCESO = /* @__PURE__ */ new Set([
  "on",
  "open",
  "opening",
  "detected",
  "home",
  "playing",
  "heat",
  "cool",
  "heat_cool",
  "auto",
  "dry",
  "fan_only",
  "triggered",
  "unlocked"
]);
function statoDelDispositivo(k, st, italiano = true) {
  const D = DISPOSITIVI_3D[k];
  const s = clean2(st?.state);
  const L = (it, en) => italiano ? it : en;
  if (!D || !st)
    return { attivo: false, testo: D?.icona || "", tono: "spento", disponibile: false };
  if (s === "unavailable" || s === "unknown")
    return {
      attivo: false,
      testo: `${D.icona} ${L("non risponde", "offline")}`,
      tono: "spento",
      disponibile: false
    };
  const attr = st.attributes || {};
  switch (k) {
    case "luce":
    case "presa":
    case "tv": {
      const pct = typeof attr.brightness === "number" ? ` ${Math.round(attr.brightness / 255 * 100)}%` : "";
      return {
        attivo: s === "on" || s === "playing",
        testo: `${D.icona}${s === "on" ? pct || " " + L("accesa", "on") : s === "playing" ? " ▶" : ""}`,
        tono: s === "on" || s === "playing" ? "luce" : "spento",
        disponibile: true,
        luminosita: typeof attr.brightness === "number" ? attr.brightness / 255 : s === "on" ? 1 : 0
      };
    }
    case "tapparella": {
      const pos = typeof attr.current_position === "number" ? attr.current_position : s === "open" ? 100 : s === "closed" ? 0 : 50;
      return {
        attivo: pos > 0,
        testo: `${D.icona} ${pos === 0 ? L("chiusa", "closed") : pos === 100 ? L("aperta", "open") : pos + "%"}`,
        tono: "neutro",
        disponibile: true,
        apertura: pos / 100
      };
    }
    case "finestra":
    case "porta": {
      const aperta = s === "on" || s === "open" || s === "unlocked";
      return {
        attivo: aperta,
        testo: aperta ? `${D.icona} ${L("aperta", "open")}` : D.icona,
        tono: aperta ? "allarme" : "neutro",
        disponibile: true,
        apertura: aperta ? 1 : 0
      };
    }
    case "movimento":
    case "presenza":
    case "antifurto":
      return {
        attivo: s === "on" || s === "triggered",
        testo: s === "on" || s === "triggered" ? `${D.icona} ${L("movimento", "motion")}` : D.icona,
        tono: s === "on" || s === "triggered" ? "movimento" : "neutro",
        disponibile: true
      };
    case "fumo":
    case "acqua":
      return {
        attivo: s === "on",
        testo: s === "on" ? `${D.icona} ${L("ALLARME", "ALARM")}` : D.icona,
        tono: s === "on" ? "allarme" : "ok",
        disponibile: true
      };
    case "termometro": {
      const v = Number(s);
      return {
        attivo: false,
        testo: Number.isFinite(v) ? `${D.icona} ${v.toFixed(1).replace(".", italiano ? "," : ".")}°` : D.icona,
        tono: "clima",
        disponibile: true
      };
    }
    case "clima":
    case "termostato": {
      const t = attr.current_temperature;
      return {
        attivo: ACCESO.has(s) && s !== "off",
        testo: `${D.icona}${typeof t === "number" ? " " + t.toFixed(1).replace(".", italiano ? "," : ".") + "°" : ""}${s === "off" ? "" : " · " + s}`,
        tono: s === "off" ? "spento" : "clima",
        disponibile: true
      };
    }
    case "lavatrice":
    case "asciugatrice":
    case "lavastoviglie":
    case "forno": {
      const fase = faseDellElettrodomestico(st);
      return {
        attivo: fase === "lavora",
        testo: fase === "lavora" ? `${D.icona} ${L("in funzione", "running")}` : fase === "finito" ? `${D.icona} ${L("finito", "done")}` : D.icona,
        tono: fase === "lavora" ? "lavora" : fase === "finito" ? "ok" : "neutro",
        disponibile: true
      };
    }
    case "telecamera":
      return {
        attivo: true,
        testo: `${D.icona} ${L("live", "live")}`,
        tono: "telecamera",
        disponibile: true
      };
    default:
      return { attivo: ACCESO.has(s), testo: D.icona, tono: "neutro", disponibile: true };
  }
}
var LAVORA = /^(on|run|running|in ?funzione|in ?corso|active|washing|wash|rinse|rinsing|spin|spinning|drying|dry|heating|preheating|cooking|programm?ed|busy|delayed_?start)$/;
var FINITO = /^(finished|finito|complete|completed|done|end|ended|programfinished|fine)$/;
function faseDellElettrodomestico(st) {
  const s = clean2(st?.state).toLowerCase();
  const n = Number(s);
  if (s !== "" && Number.isFinite(n)) {
    const unita = clean2(st?.attributes?.unit_of_measurement).toLowerCase();
    if (unita === "w" || unita === "kw")
      return n * (unita === "kw" ? 1e3 : 1) > 5 ? "lavora" : "fermo";
    return n > 0 ? "lavora" : "fermo";
  }
  if (LAVORA.test(s.replace(/\s+/g, " "))) return "lavora";
  if (FINITO.test(s.replace(/[\s-]+/g, ""))) return "finito";
  return "fermo";
}
function azioneDelTocco(k, entity, st) {
  const D = DISPOSITIVI_3D[k];
  const id = entita(entity);
  if (!D || !id) return null;
  const dom = id.split(".")[0];
  if (D.tocco === "guarda") return { pagina: "telecamera", entity: id };
  if (D.tocco === "accendi") {
    if (dom === "climate")
      return {
        domain: "climate",
        service: clean2(st?.state) === "off" ? "turn_on" : "turn_off",
        data: { entity_id: id }
      };
    if (["light", "switch", "media_player", "fan"].includes(dom))
      return { domain: dom, service: "toggle", data: { entity_id: id } };
  }
  if (D.tocco === "apri" && dom === "cover") {
    const s = clean2(st?.state);
    return {
      domain: "cover",
      service: s === "opening" || s === "closing" ? "stop_cover" : s === "closed" ? "open_cover" : "close_cover",
      data: { entity_id: id }
    };
  }
  return null;
}
function contaCollegati(casa) {
  let tutti = 0, collegati = 0;
  for (const p of casa?.piani || [])
    for (const d of p.dispositivi || []) {
      tutti++;
      if (d.entity) collegati++;
    }
  for (const d of casa?.esterno?.telecamere || []) {
    tutti++;
    if (d.entity) collegati++;
  }
  for (const d of casa?.modello?.dispositivi || []) {
    tutti++;
    if (d.entity) collegati++;
  }
  return { tutti, collegati, mancano: tutti - collegati };
}
function cosaFareDelVideo(finestra, inPagina, guardabili) {
  const entity = String(inPagina || "");
  if (!entity) return "niente";
  const sua = finestra?.tipo === "telecamera" && finestra.entity === entity;
  if (!sua) return "togli";
  return guardabili?.has?.(entity) ? "resta" : "spegni";
}

export {
  giorniAllaSoglia,
  CHIAVE_CONTATORI,
  GENERI,
  CAMPI_IN_PIU,
  disegnoDelGenere,
  genereValido,
  comeSiDiceIlVolume,
  FORCELLA_DELLA_PRESSIONE,
  KWH_PER_METRO_CUBO,
  saleInGiorni,
  genereDelSensore,
  contatoriConfigurati,
  contatoriDaImportare,
  contatoriDiCasa,
  domandaDeiConsumi,
  consumiDallaRisposta,
  domandaDelleOre,
  oreDallaRisposta,
  domandaDelSale,
  serieDalleStatistiche,
  serieDallaStoria,
  SALE_DA_RICOMPRARE,
  comeStannoIContatori,
  inizioDelPeriodo,
  domandaDeiKwhDallaPotenza,
  kwhDallaPotenza,
  domandaDellaStoria,
  kwhDallaStoriaDellaPotenza,
  kwhDallaStoriaDelContatore,
  CHIAVE_OCCHIO,
  TIPI_DI_RIQUADRO,
  DOMINI_DEI_RIQUADRI,
  RIQUADRI_AL_MASSIMO,
  TELECAMERE_AL_MASSIMO,
  MODI_AL_MASSIMO,
  entita,
  idDiStanza,
  CHIAVE_STANZA_QUI,
  riquadriDelPannello,
  occhioPulito,
  nuovoRiquadro,
  numeroDi,
  flussoDellEnergia,
  periodiDellEnergia,
  contatoriTotali,
  domandaDeiTotali,
  kwhDaiTotali,
  domandaDellaStoriaDeiTotali,
  aggiungiDallaStoria,
  servizioPerAprire,
  servizioDelModo,
  modoInserito,
  conEntita,
  riquadriDallaStanza,
  cieloDelMeteo,
  grigliaDeiRiquadri,
  statoDelRiquadro,
  climaDi,
  servizioDelRiquadro,
  COLORI_DELLA_LUCE,
  BIANCHI_DELLA_LUCE,
  regolazioniDellaLuce,
  rgbDaEsadecimale,
  esadecimaleDaRgb,
  servizioDellaLuce,
  servizioDelClima,
  servizioDelModoDelClima,
  servizioDellaTapparella,
  CHIAVE_CASA3D,
  PIANI_AL_MASSIMO,
  PASSO_SALVATO,
  CELLA,
  DISPOSITIVI_3D,
  TIPI_DI_DISPOSITIVO,
  comprimiGriglia,
  espandiGriglia,
  ricampiona,
  dispositivoPulito,
  UNITA_DEL_MODELLO,
  usaIlModello,
  casaDelModello,
  casa3dPulita,
  entitaCandidate,
  entitaProposta,
  statoDelDispositivo,
  azioneDelTocco,
  contaCollegati,
  cosaFareDelVideo
};
