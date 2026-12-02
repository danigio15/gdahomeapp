/* La pagina Auto del muro: la ricarica dell'auto elettrica, da vicino.
 *
 * «Crea anche una sezione Auto dove poter gestire la ricarica auto
 * elettrica.» Il tablet in garage o all'ingresso deve dire, da lontano, se
 * l'auto e' attaccata e quanto ha in batteria, e lasciar fare col dito le
 * poche cose che si fanno davvero: avviare o fermare, cambiare la corrente,
 * scegliere la modalita' della colonnina, spostare il limite di carica.
 *
 * Le entita' vengono da tre posti, in quest'ordine:
 * - quelle scelte nel config del muro per questa pagina;
 * - quelle che la plancia di origine ha gia' nella sua pagina Auto (le
 *   caselle `dm.ev_*` della vettura in uso e della colonnina): chi le ha
 *   scelte una volta non le riscrive;
 * - per quello che manca, le proposte: le entita' di Home Assistant che
 *   somigliano a quelle di un'auto o di una wallbox, dai nomi, dalla classe e
 *   dall'unita'. Si propongono quando la pagina nasce, e restano scelte come
 *   tutte le altre: si cambiano quando si vuole.
 *
 * Il modulo e' puro: entrano gli stati, escono letture e chiamate ai servizi.
 * Il disegno lo fa `sections/la-ricarica-al-muro.js`. */

import {
  pickVehicle,
  VEHICLE_OVERRIDES_FIELD,
  vehicleList,
  vehiclePhotos,
} from "./vehicle-model.js";
import { cavoDalloStato, codiceDellaRicarica } from "./stato-della-ricarica.js";
import { inKilowatt, minutiDallaDurata, tempoDellaRicarica } from "./il-tempo-della-ricarica.js";

const pulito = (valore) => String(valore ?? "").trim();

/* I campi della pagina, nell'ordine in cui il config li chiede. `ferma` e'
 * il secondo tasto di chi ha due button (avvia e ferma) invece di un
 * interruttore. */
export const CAMPI_DELL_AUTO = Object.freeze([
  "batteria",
  "autonomia",
  "stato",
  "cavo",
  "potenza",
  "energia",
  "tempo",
  "fine",
  "comando",
  "ferma",
  "corrente",
  "modalita",
  "limite",
]);

/** I domini che ogni campo accetta: la ricerca del config li propone per primi. */
export const DOMINI_DELL_AUTO = Object.freeze({
  batteria: Object.freeze(["sensor", "number", "input_number"]),
  autonomia: Object.freeze(["sensor", "number", "input_number"]),
  stato: Object.freeze(["sensor", "binary_sensor", "select", "input_select"]),
  cavo: Object.freeze(["binary_sensor", "sensor"]),
  potenza: Object.freeze(["sensor"]),
  energia: Object.freeze(["sensor"]),
  tempo: Object.freeze(["sensor"]),
  fine: Object.freeze(["sensor", "input_datetime"]),
  comando: Object.freeze(["switch", "input_boolean", "button", "input_button", "script"]),
  ferma: Object.freeze(["button", "input_button", "script"]),
  corrente: Object.freeze(["number", "input_number", "select", "input_select"]),
  modalita: Object.freeze(["select", "input_select"]),
  limite: Object.freeze(["number", "input_number", "select", "input_select"]),
});

/* Le caselle della pagina Auto della plancia che rispondono a ogni campo. Le
 * tre della batteria sono la stessa cosa scritta in tre epoche diverse; la
 * potenza e' quella dell'auto, o quella che la colonnina sta erogando. */
const CASELLE_DELLA_PLANCIA = Object.freeze({
  batteria: ["dm.ev_batteria_auto", "dm.ev_battery", "dm.ev_soc"],
  autonomia: ["dm.ev_autonomia"],
  stato: ["dm.ev_stato_ricarica"],
  cavo: ["dm.ev_cavo_collegato"],
  potenza: ["dm.ev_potenza_ricarica", "dm.ev_potenza_wallbox", "dm.ev_charge_power"],
  energia: ["dm.ev_energia_sessione"],
  tempo: ["dm.ev_tempo_ricarica"],
  fine: ["dm.ev_ricarica_fine"],
  comando: ["dm.ev_comando_ricarica"],
  modalita: ["dm.ev_modalita_ricarica_evcc"],
  limite: ["dm.ev_target_soc"],
});

const dominio = (id) => pulito(id).split(".")[0];

/* Un entity_id vero, o niente. Le caselle `dm.*` e le letture ricavate della
 * plancia (`dm_derived.*`) non sono entita' di Home Assistant. */
function entita(valore) {
  const id = pulito(valore).toLowerCase();
  if (!/^[a-z_]+\.[a-z0-9_]+$/.test(id)) return "";
  return id.startsWith("dm.") || id.startsWith("dm_") ? "" : id;
}

/** I campi della pagina, puliti: un entity_id per campo, o vuoto. */
export function autoPulita(input) {
  const dentro = input && typeof input === "object" ? input : {};
  return Object.fromEntries(CAMPI_DELL_AUTO.map((k) => [k, entita(dentro[k])]));
}

/**
 * Quello che la pagina Auto della plancia di origine ha gia' scelto, dalle
 * sue caselle (`cd_entity_overrides`). Il limite vale solo se si comanda: un
 * sensore che lo legge soltanto non e' un tasto da toccare.
 */
export function autoDallaPlancia(overrides = {}) {
  const caselle = overrides && typeof overrides === "object" ? overrides : {};
  const fuori = {};
  for (const [campo, rif] of Object.entries(CASELLE_DELLA_PLANCIA)) {
    const id = rif.map((r) => entita(caselle[r])).find(Boolean) || "";
    if (id && DOMINI_DELL_AUTO[campo].includes(dominio(id))) fuori[campo] = id;
  }
  return fuori;
}

/**
 * Le entita' della pagina: quelle scelte qui, e per il resto quelle della
 * plancia di origine. `da` dice per ogni campo da dove viene («qui» o
 * «plancia»), per il riassunto del config.
 */
export function autoDellaPagina(pagina, fonte = {}) {
  const scelte = autoPulita(pagina?.auto);
  const sue = fonte?.auto && typeof fonte.auto === "object" ? fonte.auto : {};
  const fuori = {};
  const da = {};
  for (const campo of CAMPI_DELL_AUTO) {
    const qui = scelte[campo];
    const la = entita(sue[campo]);
    fuori[campo] = qui || la;
    if (qui) da[campo] = "qui";
    else if (la) da[campo] = "plancia";
  }
  return { ...fuori, da };
}

/* ── la foto dell'auto ────────────────────────────────────────────────────
 *
 * «La foto dell'auto la devi prendere dalla sezione Auto della plancia.» Le
 * auto della plancia hanno gia' la loro foto, ferma e col cavo attaccato: la
 * pagina Auto del muro mostra quella al posto del disegno, senza che si
 * scelga niente di nuovo. */

/* Una foto scritta dentro l'indirizzo, se e' enorme, non viaggia fino al
 * tablet: pesa piu' di tutto il resto della configurazione. */
const FOTO_TROPPO_GRANDE = 400_000;
const fotoCheViaggia = (valore) => {
  const v = pulito(typeof valore === "string" ? valore : valore?.url || valore?.path);
  return v.length > FOTO_TROPPO_GRANDE ? "" : v;
};

/**
 * Le foto delle auto della plancia di origine: per ogni auto che ne ha una,
 * le due foto e l'entita' della sua batteria, prima quella in uso. Con la
 * batteria il tablet riconosce l'auto della sua pagina quando le auto sono
 * piu' d'una.
 */
export function fotoDelleAuto(elencoAuto = [], attiva = "") {
  const auto = vehicleList(Array.isArray(elencoAuto) ? elencoAuto : []);
  const inUso = pickVehicle(auto, pulito(attiva));
  const ordine = inUso ? [inUso, ...auto.filter((a) => a !== inUso)] : auto;
  return ordine
    .map((car) => {
      const { idle, plugged } = vehiclePhotos(car);
      const caselle = car?.[VEHICLE_OVERRIDES_FIELD] || {};
      const batteria =
        CASELLE_DELLA_PLANCIA.batteria.map((r) => entita(caselle[r])).find(Boolean) || "";
      return { riposo: fotoCheViaggia(idle), collegata: fotoCheViaggia(plugged), batteria };
    })
    .filter((f) => f.riposo || f.collegata)
    .slice(0, 6);
}

/**
 * La foto da mostrare sulla pagina Auto: quella dell'auto con la stessa
 * batteria della pagina, o la prima; col cavo attaccato quella col cavo, se
 * c'e'. Vuoto se la plancia non ne ha.
 */
export function fotoDellAutoAlMuro(foto = [], batteria = "", collegata = false) {
  const elenco = Array.isArray(foto) ? foto.filter((f) => f && typeof f === "object") : [];
  const id = entita(batteria);
  const sua = (id && elenco.find((f) => entita(f.batteria) === id)) || elenco[0];
  if (!sua) return "";
  const riposo = pulito(sua.riposo);
  const cavo = pulito(sua.collegata);
  return (collegata && cavo) || riposo || cavo;
}

/* ── le proposte: cosa somiglia a un'auto e a una wallbox ─────────────────
 *
 * Le integrazioni piu' diffuse — Tesla, Kia e Hyundai, Volkswagen, BMW,
 * Renault per le auto; Wallbox, Easee, go-e, OpenEVSE, Zappi, il Wall
 * Connector, evcc per le colonnine — chiamano le cose in pochi modi, quasi
 * sempre in inglese, e dicono la classe e l'unita'. Una batteria al 76% e'
 * dell'auto solo se il nome parla di un'auto: il telefono, la batteria di casa
 * e i sensori a pile sono «battery %» anche loro. */

const DELL_AUTO =
  /\b(ev|e ?car|car|cars|auto|vehicle|veicolo|vettura|fahrzeug|voiture|coche|tesla|model [3sxy]|kia|hyundai|ioniq\w*|niro|ev[369]|kona|vw|volkswagen|we ?connect|id [3457]|skoda|enyaq|cupra|born|bmw|i[347x]|ix[13]?|mini|renault|zoe|megane|polestar|leaf|nissan|byd|peugeot|e ?208|e ?2008|fiat|500e|audi|e ?tron|q4|mercedes|eq[abcse]|volvo|ford|mach e|mg[45]?|smart|leapmotor|lucid|rivian|jaguar|i ?pace|porsche|taycan|dacia|spring|opel|citroen|toyota|bz4x|honda|xpeng|nio|zeekr|lynk)\b/;
const DELLA_COLONNINA =
  /\b(wallbox|pulsar|commander|copper|easee|go ?e|goe|go ?echarger|openevse|evse|zappi|myenergi|wall ?connector|twc|charger|charging station|caricatore|colonnina|keba|zaptec|evcc|loadpoint|ohme|hypervolt|alfen|webasto|juice ?box|lektrico|ocpp|ladestation|ladepunkt|wallbe|nrgkick|pod ?point|indra|v2c|trydan|elli)\b/;
const DELLA_CARICA = /\b(charg\w*|recharg\w*|ricaric\w*|carica|lade\w*|laden|recharge|cargando)\b/;
const DI_CASA =
  /\b(inverter|accumulo|storage|powerwall|home battery|house battery|batteria (di )?casa|pv battery|solar battery|ups|phone|telefono|smartphone|tablet|watch|laptop|remote|telecomando|motion|movimento|thermostat|termostato|valve|valvola|doorbell|campanello|sensor battery|button battery)\b/;

const parole = (id, s) =>
  `${id} ${pulito(s?.attributes?.friendly_name)}`
    .toLowerCase()
    .replace(/[_.]+/g, " ")
    .replace(/\s+/g, " ");
const unita = (s) => pulito(s?.attributes?.unit_of_measurement).toLowerCase();
const classe = (s) => pulito(s?.attributes?.device_class).toLowerCase();
const numerico = (s) => {
  const v = pulito(s?.state);
  return v !== "" && Number.isFinite(Number(v));
};
const sconosciuto = (s) => /^(unknown|unavailable|)$/i.test(pulito(s?.state));
const contesto = (testo) => (DELL_AUTO.test(testo) ? 3 : 0) + (DELLA_COLONNINA.test(testo) ? 3 : 0);
const opzioni = (s) =>
  (Array.isArray(s?.attributes?.options) ? s.attributes.options : []).map(pulito).filter(Boolean);
const opzioniNumeriche = (s) =>
  opzioni(s).length > 1 && opzioni(s).every((o) => Number.isFinite(Number.parseFloat(o)));

/* Ogni domanda dice quanto un'entita' somiglia al campo: un numero, o -1 se
 * non c'entra. Vince la piu' somigliante, sopra la sua soglia. */
const DOMANDE = Object.freeze({
  comando: {
    soglia: 4,
    punti(id, s, testo) {
      const d = dominio(id);
      if (!["switch", "input_boolean", "button", "input_button"].includes(d)) return -1;
      if (
        /\b(port|door|porta|sportello|lock\w*|latch|blocc\w*|heat\w*|riscald\w*|clima\w*|climate|defrost|sbrinament\w*|sentry|sentinella|schedul\w*|programmat\w*|timer|led|light|luce|notif\w*|update|aggiorn\w*|v2l|phase\w*|fas[ei]|eco|solar|smart|boost|rapid\w*|fast|max\w*|limit\w*|wake|sveglia|horn|clacson|flash)\b/.test(
          testo,
        )
      )
        return -1;
      const premere = d === "button" || d === "input_button";
      if (premere && !/\b(start\w*|avvia\w*|inizia\w*|resume|riprendi|begin)\b/.test(testo))
        return -1;
      const carica = DELLA_CARICA.test(testo);
      const pausa = /\b(pause|resume|enable\w*|abilit\w*|start\w*|stop\w*|on off)\b/.test(testo);
      if (!carica && !(pausa && DELLA_COLONNINA.test(testo))) return -1;
      return (carica ? 3 : 1) + contesto(testo) + (premere ? 0 : 1);
    },
  },
  ferma: {
    soglia: 4,
    punti(id, s, testo) {
      if (!["button", "input_button"].includes(dominio(id))) return -1;
      if (!/\b(stop\w*|ferma\w*|pause|pausa|interromp\w*|halt)\b/.test(testo)) return -1;
      if (!DELLA_CARICA.test(testo)) return -1;
      return 3 + contesto(testo);
    },
  },
  corrente: {
    soglia: 5,
    punti(id, s, testo) {
      const d = dominio(id);
      const numero = d === "number" || d === "input_number";
      const tendina = d === "select" || d === "input_select";
      if (!numero && !tendina) return -1;
      if (tendina && !opzioniNumeriche(s)) return -1;
      if (
        /\b(min\w*|phase\w*|fas[ei]|fuse|fusibil\w*|grid|rete|house|casa|solar|pv|offset|power|potenza|soc|percent\w*)\b/.test(
          testo,
        )
      )
        return -1;
      const ampere = unita(s) === "a";
      const detta = /\b(current|corrente|ampere|amps?|amperage|strom|courant)\b/.test(testo);
      if (!ampere && !detta) return -1;
      if (!contesto(testo) && !DELLA_CARICA.test(testo)) return -1;
      return (
        (ampere ? 3 : 0) + (detta ? 3 : 0) + contesto(testo) + (DELLA_CARICA.test(testo) ? 1 : 0)
      );
    },
  },
  modalita: {
    soglia: 5,
    punti(id, s, testo) {
      if (!["select", "input_select"].includes(dominio(id))) return -1;
      if (
        /\b(phase\w*|fas[ei]|led|light|luce|lock\w*|blocc\w*|cable|cavo|display|language|lingua|grid|rete|access\w*|authori\w*|autorizz\w*|ocpp|hvac|clima\w*|climate|seat|sedil\w*|current|corrente|limit\w*|soc)\b/.test(
          testo,
        )
      )
        return -1;
      if (!/\b(mode|modes|modalit\w*|modus|lademodus|strategy|strategia)\b/.test(testo)) return -1;
      if (!contesto(testo) && !DELLA_CARICA.test(testo)) return -1;
      return 3 + contesto(testo) + (DELLA_CARICA.test(testo) ? 2 : 0);
    },
  },
  limite: {
    soglia: 5,
    punti(id, s, testo) {
      const d = dominio(id);
      if (!["number", "input_number", "select", "input_select"].includes(d)) return -1;
      if (
        /\b(min\w*|current|corrente|ampere|amps?|power|potenza|reserve|riserva|backup|discharg\w*|scarica|inverter|home|casa|accumulo|storage|range|autonomia|km|price|prezzo|cost\w*)\b/.test(
          testo,
        )
      )
        return -1;
      const percento = unita(s) === "%" || opzioni(s).some((o) => /%/.test(o));
      const detta =
        /\b(limit\w*|limite|target|soglia|max soc|ladelimit|ladeziel|charge to|obiettivo)\b/.test(
          testo,
        );
      if (!detta || (!percento && !/\bsoc\b/.test(testo))) return -1;
      if (!contesto(testo) && !DELLA_CARICA.test(testo)) return -1;
      return 3 + (percento ? 2 : 0) + contesto(testo) + (DELLA_CARICA.test(testo) ? 1 : 0);
    },
  },
  batteria: {
    soglia: 6,
    punti(id, s, testo) {
      if (dominio(id) !== "sensor" || unita(s) !== "%") return -1;
      if (!numerico(s) && !sconosciuto(s)) return -1;
      if (DI_CASA.test(testo)) return -1;
      if (
        /\b(limit\w*|limite|target|max\w*|min\w*|soglia|12 ?v|aux\w*|health|salute|degrad\w*|temperatur\w*|heat\w*|tire|tyre|pneum\w*|solar|pv|fuel|carburante|humidity|umidit\w*|signal|segnale|wifi|rssi|cpu|memory|disk)\b/.test(
          testo,
        )
      )
        return -1;
      const detta =
        /\b(battery|batteria|batterie|akku|soc|state of charge|charge level|ladestand|level|livello)\b/.test(
          testo,
        ) || classe(s) === "battery";
      if (!detta) return -1;
      /* Dell'auto: lo dice il nome, o la colonnina che legge la vettura
       * («vehicle soc» di evcc). */
      const auto = DELL_AUTO.test(testo);
      const letta = DELLA_COLONNINA.test(testo) && /\b(soc|vehicle|veicolo)\b/.test(testo);
      if (!auto && !letta) return -1;
      return 3 + (classe(s) === "battery" ? 2 : 0) + (auto ? 3 : 0) + (letta ? 2 : 0);
    },
  },
  cavo: {
    soglia: 5,
    punti(id, s, testo) {
      const d = dominio(id);
      if (d !== "binary_sensor" && d !== "sensor") return -1;
      if (classe(s) === "connectivity") return -1;
      if (
        /\b(lock\w*|latch|blocc\w*|door|porta|sportello|online|cloud|wifi|internet|ocpp)\b/.test(
          testo,
        )
      )
        return -1;
      const presa = classe(s) === "plug";
      const detta = /\b(plug\w*|cable|cavo|connected|collegat\w*|attaccat\w*|angeschlossen)\b/.test(
        testo,
      );
      if (!presa && !detta) return -1;
      if (d === "sensor" && cavoDalloStato(s?.state) === null) return -1;
      if (!contesto(testo) && !DELLA_CARICA.test(testo)) return -1;
      return (presa ? 3 : 0) + (detta ? 2 : 0) + contesto(testo) + (d === "binary_sensor" ? 1 : 0);
    },
  },
  stato: {
    soglia: 5,
    punti(id, s, testo) {
      const d = dominio(id);
      if (!["sensor", "binary_sensor"].includes(d)) return -1;
      if (d === "sensor" && numerico(s)) return -1;
      if (["timestamp", "duration", "date"].includes(classe(s))) return -1;
      if (
        /\b(plug\w*|cable|cavo|connected|collegat\w*|door|porta|port|sportello|lock\w*|climate|clima\w*|update|aggiorn\w*|sleep|sonno|online|connection|connessione|wifi|signal|error code|last|ultim\w*|type|tipo|mode|modalit\w*)\b/.test(
          testo,
        )
      )
        return -1;
      const caricaAccesa = d === "binary_sensor" && classe(s) === "battery_charging";
      const detta = DELLA_CARICA.test(testo) || /\b(status|state|stato)\b/.test(testo);
      if (!detta && !caricaAccesa) return -1;
      if (!contesto(testo) && !DELLA_CARICA.test(testo)) return -1;
      /* Uno stato che dice qualcosa della ricarica vale piu' di un nome. */
      const parla = d === "sensor" && codiceDellaRicarica({ stato: s?.state }) !== "";
      return (
        (caricaAccesa ? 3 : 0) +
        (DELLA_CARICA.test(testo) ? 2 : 0) +
        (/\b(status|state|stato)\b/.test(testo) ? 1 : 0) +
        (parla ? 2 : 0) +
        contesto(testo)
      );
    },
  },
  potenza: {
    soglia: 6,
    punti(id, s, testo) {
      if (dominio(id) !== "sensor") return -1;
      const watt = classe(s) === "power" || ["w", "kw"].includes(unita(s));
      if (!watt) return -1;
      if (
        /\b(house|home|casa|grid|rete|solar|pv|fotovoltaic\w*|inverter|consum\w*|load|carico|export|import|immission\w*|prelievo|heater|riscald\w*|clima\w*|climate|max\w*|limit\w*|available|disponibil\w*|surplus|phase\w*|fas[ei]|battery power|potenza batteria)\b/.test(
          testo,
        )
      )
        return -1;
      if (!contesto(testo)) return -1;
      return 2 + contesto(testo) + (DELLA_CARICA.test(testo) ? 3 : 0);
    },
  },
  energia: {
    soglia: 7,
    punti(id, s, testo) {
      if (dominio(id) !== "sensor") return -1;
      const kwh = classe(s) === "energy" || ["kwh", "wh", "mwh"].includes(unita(s));
      if (!kwh) return -1;
      if (
        /\b(total\w*|lifetime|gesamt|today|oggi|daily|giornalier\w*|month\w*|mese|mensil\w*|year\w*|anno|week\w*|settiman\w*|import|export|grid|rete|solar|pv|house|casa|consum\w*|remaining|residu\w*|capacit\w*|last|ultim\w*)\b/.test(
          testo,
        )
      )
        return -1;
      if (!/\b(session\w*|sessione|added|aggiunt\w*|charged|caricat\w*|geladen\w*)\b/.test(testo))
        return -1;
      if (!contesto(testo) && !DELLA_CARICA.test(testo)) return -1;
      return 4 + contesto(testo) + (DELLA_CARICA.test(testo) ? 1 : 0);
    },
  },
  fine: {
    soglia: 6,
    punti(id, s, testo) {
      if (dominio(id) !== "sensor" || classe(s) !== "timestamp") return -1;
      if (!DELLA_CARICA.test(testo)) return -1;
      if (
        !/\b(end\w*|fine|finish\w*|complet\w*|full|ready|pronta|ende|done|estimat\w*)\b/.test(testo)
      )
        return -1;
      if (/\b(last|ultim\w*|start\w*|inizio|begin\w*|schedul\w*|programmat\w*)\b/.test(testo))
        return -1;
      return 4 + contesto(testo);
    },
  },
  tempo: {
    soglia: 5,
    punti(id, s, testo) {
      if (dominio(id) !== "sensor") return -1;
      const durata = classe(s) === "duration" || ["min", "h", "s"].includes(unita(s));
      if (!durata) return -1;
      if (
        !/\b(time|tempo|remaining|rimanent\w*|residu\w*|left|restzeit|ladedauer|until|to full)\b/.test(
          testo,
        )
      )
        return -1;
      if (
        /\b(last|ultim\w*|total\w*|elapsed|trascors\w*|since|da quando|duration of|session time)\b/.test(
          testo,
        )
      )
        return -1;
      if (!DELLA_CARICA.test(testo) && !/\bto full\b/.test(testo)) return -1;
      return 3 + contesto(testo) + (/\b(full|remaining|rimanent\w*|left)\b/.test(testo) ? 1 : 0);
    },
  },
  autonomia: {
    soglia: 4,
    punti(id, s, testo) {
      if (dominio(id) !== "sensor") return -1;
      const distanza = classe(s) === "distance" || ["km", "mi"].includes(unita(s));
      if (!distanza) return -1;
      if (
        /\b(odomet\w*|odometro|total\w*|trip|viaggio|fuel|carburante|benzina|limit\w*|since|dall)\b/.test(
          testo,
        )
      )
        return -1;
      if (!/\b(range|autonomia|reichweite|autonomie|dte|distance to empty)\b/.test(testo))
        return -1;
      return (
        3 + contesto(testo) + (/\b(est\w*|electric|elettric\w*|battery)\b/.test(testo) ? 1 : 0)
      );
    },
  },
});

/* Prima i comandi, che hanno domini loro e non si contendono niente; poi le
 * letture, dalla piu' sicura. */
const ORDINE_DELLE_DOMANDE = Object.freeze([
  "comando",
  "ferma",
  "corrente",
  "modalita",
  "limite",
  "batteria",
  "cavo",
  "stato",
  "potenza",
  "energia",
  "fine",
  "tempo",
  "autonomia",
]);

/**
 * Le entita' che somigliano a quelle della ricarica, per i campi che mancano.
 *
 * `gia` sono i campi che hanno gia' un'entita' (scelta qui o dalla plancia):
 * non si propone niente al loro posto, e le loro entita' non si riusano. Torna
 * `{ campo: entity_id }`, solo per i campi trovati.
 */
export function proposteDellAuto(stati = {}, gia = {}) {
  const elenco = Object.entries(stati && typeof stati === "object" ? stati : {})
    .filter(([id]) => /^[a-z_]+\.[a-z0-9_]+$/.test(id))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, s]) => ({ id, s, testo: parole(id, s) }));
  const prese = new Set(Object.values(gia || {}).filter(Boolean));
  const fuori = {};
  for (const campo of ORDINE_DELLE_DOMANDE) {
    if (gia?.[campo]) continue;
    const domanda = DOMANDE[campo];
    let meglio = null;
    let punti = domanda.soglia - 1;
    for (const voce of elenco) {
      if (prese.has(voce.id)) continue;
      const p = domanda.punti(voce.id, voce.s, voce.testo);
      if (p > punti) {
        punti = p;
        meglio = voce.id;
      }
    }
    if (meglio) {
      fuori[campo] = meglio;
      prese.add(meglio);
    }
  }
  return fuori;
}

/* ── cosa si vede ─────────────────────────────────────────────────────── */

const numero = (valore) => {
  const v = pulito(valore).replace(",", ".");
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/* Le parole che dicono una carica arrivata in fondo. */
const COMPLETA =
  /\b(complete\w*|completat\w*|finished|done|full|fully charged|piena|carica completa|beendet|voll\w*|terminat\w*)\b/i;

/**
 * Un numero che si comanda — la corrente, il limite — letto per i suoi tasti:
 * il valore, gli estremi e il passo; per una tendina le sue voci.
 */
export function letturaDelNumero(id, s, ripiego = {}) {
  if (!id || !s) return null;
  const d = dominio(id);
  const attr = s.attributes || {};
  if (d === "select" || d === "input_select") {
    const voci = opzioni(s);
    if (!voci.length) return null;
    const valori = voci.map((o) => Number.parseFloat(o));
    const numeri = valori.filter(Number.isFinite);
    return {
      id,
      tendina: true,
      voci,
      valore: Number.parseFloat(s.state),
      scelta: pulito(s.state),
      min: numeri.length ? Math.min(...numeri) : null,
      max: numeri.length ? Math.max(...numeri) : null,
      unita: pulito(attr.unit_of_measurement) || ripiego.unita || "",
      spento: sconosciuto(s),
    };
  }
  const min = numero(attr.min) ?? ripiego.min ?? 0;
  const max = numero(attr.max) ?? ripiego.max ?? 100;
  const passo = numero(attr.step) || 1;
  return {
    id,
    tendina: false,
    voci: [],
    valore: numero(s.state),
    scelta: "",
    min,
    max: Math.max(min, max),
    passo,
    unita: pulito(attr.unit_of_measurement) || ripiego.unita || "",
    spento: sconosciuto(s),
  };
}

/* Le tappe da toccare col dito: al massimo cinque, sparse fra il minimo e il
 * massimo, prese fra quelle che una colonnina usa davvero. */
const TAPPE_DELLA_CORRENTE = Object.freeze([6, 8, 10, 13, 16, 20, 25, 32, 40, 48, 63, 80]);
const TAPPE_DEL_LIMITE = Object.freeze([50, 60, 70, 80, 90, 100]);

function sparse(valori, quante = 5) {
  if (valori.length <= quante) return valori;
  return Array.from(
    { length: quante },
    (_, i) => valori[Math.round((i * (valori.length - 1)) / (quante - 1))],
  ).filter((v, i, tutti) => tutti.indexOf(v) === i);
}

/**
 * Le tappe di un numero che si comanda, come numeri. Per una tendina sono le
 * sue voci (sparse se sono tante); per un numero quelle di casa che cadono fra
 * gli estremi e sul passo.
 */
export function tappeDelNumero(lettura, tipo = "corrente", quante = 5) {
  if (!lettura) return [];
  if (lettura.tendina) {
    const numeri = lettura.voci.map((o) => Number.parseFloat(o)).filter(Number.isFinite);
    return sparse([...new Set(numeri)], quante);
  }
  const { min, max, passo } = lettura;
  const base = tipo === "limite" ? TAPPE_DEL_LIMITE : TAPPE_DELLA_CORRENTE;
  const sulPasso = (v) => Math.abs((v - min) / passo - Math.round((v - min) / passo)) < 1e-6;
  const dentro = base.filter((v) => v >= min && v <= max && sulPasso(v));
  if (tipo === "corrente") {
    if (!dentro.includes(min)) dentro.unshift(min);
    if (!dentro.includes(max)) dentro.push(max);
  }
  const fila = [...new Set(dentro)].sort((a, b) => a - b);
  /* Il limite si sposta in alto: chi carica al 50% e' raro, e cinque tappe
   * dal 60 al 100 si leggono meglio di cinque sparse. */
  return tipo === "limite" ? fila.slice(-quante) : sparse(fila, quante);
}

/**
 * Il valore dopo un tocco su «−» o «+»: il passo dell'entita' (per il limite
 * almeno cinque punti, un dito non sposta l'1%), dentro gli estremi. Per una
 * tendina la voce accanto. `null` se non si muove.
 */
export function valoreDopoIlPasso(lettura, verso = 1, tipo = "corrente") {
  if (!lettura) return null;
  const su = verso > 0 ? 1 : -1;
  if (lettura.tendina) {
    const numeri = lettura.voci
      .map((o) => Number.parseFloat(o))
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    const ora = Number.isFinite(lettura.valore) ? lettura.valore : null;
    if (ora === null) return numeri[su > 0 ? 0 : numeri.length - 1] ?? null;
    const dopo = su > 0 ? numeri.find((v) => v > ora) : [...numeri].reverse().find((v) => v < ora);
    return dopo ?? null;
  }
  const passo = tipo === "limite" ? Math.max(lettura.passo, 5) : lettura.passo;
  const ora = lettura.valore ?? (su > 0 ? lettura.min - passo : lettura.max + passo);
  const dopo = Math.min(lettura.max, Math.max(lettura.min, ora + su * passo));
  /* Sul passo dell'entita': 78 piu' cinque e' 83, ma un limite che va a
   * passi di dieci vuole 80 o 90. */
  const giusto = lettura.min + Math.round((dopo - lettura.min) / lettura.passo) * lettura.passo;
  const tondo = Math.round(giusto * 1000) / 1000;
  return tondo === lettura.valore ? null : tondo;
}

/** La chiamata che mette un numero (o la voce di una tendina) a [valore]. */
export function chiamataDelValore(lettura, valore) {
  if (!lettura || valore === null || valore === undefined) return null;
  const d = dominio(lettura.id);
  if (lettura.tendina) {
    const voce =
      lettura.voci.find((o) => Number.parseFloat(o) === Number(valore)) ??
      lettura.voci.find((o) => o === String(valore));
    if (voce === undefined) return null;
    return { domain: d, service: "select_option", data: { entity_id: lettura.id, option: voce } };
  }
  return {
    domain: d,
    service: "set_value",
    data: { entity_id: lettura.id, value: Number(valore) },
  };
}

/** La chiamata che sceglie una modalita'. */
export function chiamataDellaModalita(id, opzione) {
  const d = dominio(id);
  if (!["select", "input_select"].includes(d) || !pulito(opzione)) return null;
  return { domain: d, service: "select_option", data: { entity_id: id, option: pulito(opzione) } };
}

/* Le modalita' delle colonnine, per parola: «pv», «Solar», «Eco+», «Fast»,
 * «Scheduled»… La chiave sceglie il nome e il colore; quella che non si
 * riconosce si mostra com'e'. Prima le composte: «Min+PV» e' solare anche lui. */
const MODALITA = Object.freeze([
  ["spenta", /^(off|stop\w*|disabled?|spent\w*|aus|pause\w*|none|nessun\w*)$/i],
  ["minsole", /\b(min ?\+ ?(pv|solar\w*|sol\w*)|minpv|min ?pv|minsolar|min solar)\b/i],
  [
    "veloce",
    /\b(now|fast|quick|veloce|rapid\w*|boost|max\w*|immediat\w*|sofort|schnell|full|piena)\b/i,
  ],
  ["sole", /\b(pv|solar\w*|sun|sole|solare|surplus|[uü]berschuss|eco ?\+|sonne)\b/i],
  [
    "programmata",
    /\b(schedul\w*|programmat\w*|timer|plan\w*|nacht|night|notte|off ?peak|tariff\w*|cheap\w*|zeit)\b/i,
  ],
  ["intelligente", /\b(smart|intelligent\w*)\b/i],
  ["eco", /\b(eco|economy|risparmio)\b/i],
  ["normale", /\b(normal\w*|standard|default|manual\w*|manuale)\b/i],
]);

export function chiaveDellaModalita(opzione) {
  const voce = pulito(opzione).replace(/[_-]+/g, " ");
  if (!voce) return "";
  return MODALITA.find(([, re]) => re.test(voce))?.[0] || "";
}

/** Le modalita' che la tendina offre, con la loro chiave e quella accesa. */
export function letturaDellaModalita(id, s) {
  if (!id || !s) return null;
  const voci = opzioni(s);
  if (!voci.length) return null;
  const adesso = pulito(s.state);
  return {
    id,
    voci: voci.map((v) => ({ id: v, chiave: chiaveDellaModalita(v) })),
    accesa: voci.find((v) => v.toLowerCase() === adesso.toLowerCase()) || "",
    spento: sconosciuto(s),
  };
}

/* Un'ora scritta in un sensore: un istante ISO, o «14:35» che vuol dire la
 * prossima volta che sono le 14:35. */
function oraDallo(valore, adesso) {
  const v = pulito(valore);
  if (!v || /^(unknown|unavailable|none)$/i.test(v)) return null;
  const hm = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(v);
  if (hm) {
    const d = new Date(adesso);
    d.setHours(Number(hm[1]), Number(hm[2]), 0, 0);
    if (d.getTime() < adesso - 60_000) d.setDate(d.getDate() + 1);
    return d;
  }
  if (!/\d{4}-\d{2}-\d{2}/.test(v)) return null;
  const d = new Date(v);
  return Number.isFinite(d.getTime()) ? d : null;
}

/* I kilowattora di uno stato, nell'unita' che dichiara. */
function kilowattora(s) {
  const n = numero(s?.state);
  if (n === null) return null;
  const u = unita(s);
  return u === "wh" ? n / 1000 : u === "mwh" ? n * 1000 : n;
}

/**
 * Tutto quello che la pagina mostra, letto dagli stati.
 *
 * `auto` sono le entita' (`autoDellaPagina`), `stati` quelli di Home
 * Assistant, `adesso` l'istante. `stato` e' una parola sola:
 * - `carica`: sta caricando;
 * - `collegata`: il cavo e' dentro, ma non carica;
 * - `completa`: il cavo e' dentro e la carica e' arrivata in fondo (o al limite);
 * - `scollegata`: il cavo e' fuori;
 * - `ferma`: non sta caricando, e nessuno dice del cavo;
 * - `guasto`: la colonnina dice un errore;
 * - `""`: non si sa.
 */
export function vistaDellaRicarica(auto = {}, stati = {}, adesso = Date.now()) {
  const s = (campo) => (auto?.[campo] ? stati?.[auto[campo]] || null : null);
  const batteria = numero(s("batteria")?.state);
  const autonomiaS = s("autonomia");
  const autonomia =
    numero(autonomiaS?.state) === null
      ? null
      : {
          valore: numero(autonomiaS.state),
          unita: pulito(autonomiaS.attributes?.unit_of_measurement) || "km",
        };
  const potenzaS = s("potenza");
  const kw = potenzaS ? inKilowatt(numero(potenzaS.state), unita(potenzaS)) : null;
  const energia = s("energia") ? kilowattora(s("energia")) : null;
  const corrente = letturaDelNumero(auto.corrente, s("corrente"), { min: 6, max: 32, unita: "A" });
  const limite = letturaDelNumero(auto.limite, s("limite"), { min: 50, max: 100, unita: "%" });
  const modalita = letturaDellaModalita(auto.modalita, s("modalita"));
  const limiteValore = limite && Number.isFinite(limite.valore) ? limite.valore : null;

  /* Lo stato: lo dice la colonnina (o l'auto), il cavo e la potenza, con la
   * stessa lettera che usa la pagina Auto della plancia. */
  /* Un sensore della presa messo come stato dice il cavo, non la carica: il
   * suo «on» e' «collegata», non «in carica». */
  const presa = (x) => x && dominio(auto.stato) === "binary_sensor" && classe(x) === "plug";
  const statoS = presa(s("stato")) ? null : s("stato");
  const cavoS = s("cavo") || (presa(s("stato")) ? s("stato") : null);
  const collegata = cavoS ? cavoDalloStato(cavoS.state) : null;
  const statoGrezzo = statoS ? pulito(statoS.state) : "";
  const lettera = codiceDellaRicarica({
    stato: statoGrezzo,
    collegata,
    potenza: kw === null ? null : kw * 1000,
  });
  const comandoS = s("comando");
  const interruttore = ["switch", "input_boolean"].includes(dominio(auto.comando));
  const acceso = interruttore && comandoS ? pulito(comandoS.state) === "on" : null;
  const arrivata =
    COMPLETA.test(statoGrezzo.replace(/_/g, " ")) ||
    (batteria !== null && (batteria >= 100 || (limiteValore !== null && batteria >= limiteValore)));
  let stato = "";
  if (lettera === "C") stato = "carica";
  else if (lettera === "F") stato = "guasto";
  else if (lettera === "A") stato = "scollegata";
  else if (lettera === "B") stato = arrivata ? "completa" : "collegata";
  else if (lettera === "N") stato = arrivata && collegata !== false ? "completa" : "ferma";
  /* Senza niente che dica la ricarica resta l'interruttore: acceso vuol dire
   * che sta caricando, come lo dicono le integrazioni delle auto. */
  if (!stato && acceso !== null) stato = acceso ? "carica" : arrivata ? "completa" : "ferma";

  /* Quando finisce: lo dice l'auto (un tempo o un'ora), se no lo si stima
   * con la batteria, il limite e la potenza. Solo mentre carica. */
  let minuti = null;
  let fine = null;
  let stimato = false;
  if (stato === "carica") {
    const tempoS = s("tempo");
    if (tempoS) {
      if (classe(tempoS) === "timestamp") fine = oraDallo(tempoS.state, adesso);
      else minuti = minutiDallaDurata(numero(tempoS.state), unita(tempoS));
    }
    if (!fine && s("fine")) fine = oraDallo(s("fine").state, adesso);
    if (minuti !== null && minuti <= 0) minuti = null;
    if (minuti === null && fine) {
      const restano = (fine.getTime() - adesso) / 60_000;
      minuti = restano > 0 ? Math.round(restano) : null;
      if (minuti === null) fine = null;
    }
    if (minuti === null && !fine) {
      const conto = tempoDellaRicarica({
        codice: "C",
        soc: batteria,
        target: limiteValore ?? 100,
        kilowatt: kw,
      });
      if (conto.stato === "carica") {
        minuti = conto.minuti;
        stimato = true;
      }
    }
    if (minuti !== null && !fine) fine = new Date(adesso + minuti * 60_000);
  }

  return {
    batteria: batteria === null ? null : Math.max(0, Math.min(100, batteria)),
    autonomia,
    stato,
    collegata,
    kw: kw === null ? null : Math.max(0, kw),
    energia,
    minuti: minuti === null ? null : Math.round(minuti),
    fine,
    stimato,
    corrente,
    limite,
    modalita,
    comando: tastoDellaRicarica(auto, stati, stato),
  };
}

/**
 * Il tasto grande: cosa fa adesso il tocco. `azione` e' «avvia» o «ferma»,
 * `chiamata` la chiamata che parte, `null` se nessuno lo comanda.
 *
 * Un interruttore si spegne se e' acceso e si accende se e' spento; con due
 * button si preme quello che serve; con uno solo, «avvia», si preme lui.
 */
export function tastoDellaRicarica(auto = {}, stati = {}, stato = "") {
  const comando = pulito(auto?.comando);
  const ferma = pulito(auto?.ferma);
  if (!comando && !ferma) return null;
  const d = dominio(comando);
  if (comando && (d === "switch" || d === "input_boolean")) {
    const s = stati?.[comando];
    const acceso = pulito(s?.state) === "on";
    return {
      azione: acceso ? "ferma" : "avvia",
      acceso,
      chiamata: {
        domain: d,
        service: acceso ? "turn_off" : "turn_on",
        data: { entity_id: comando },
      },
      entita: comando,
      spento: !s || sconosciuto(s),
    };
  }
  const premi = (id) => {
    const dd = dominio(id);
    if (dd === "script") return { domain: "script", service: "turn_on", data: { entity_id: id } };
    if (dd === "button" || dd === "input_button")
      return { domain: dd, service: "press", data: { entity_id: id } };
    return null;
  };
  const inCarica = stato === "carica";
  if (inCarica && ferma)
    return { azione: "ferma", acceso: true, chiamata: premi(ferma), entita: ferma, spento: false };
  if (comando)
    return {
      azione: "avvia",
      acceso: inCarica,
      chiamata: premi(comando),
      entita: comando,
      spento: false,
    };
  return {
    azione: "ferma",
    acceso: inCarica,
    chiamata: premi(ferma),
    entita: ferma,
    spento: !inCarica,
  };
}

/**
 * Un tocco sulla pagina: quale chiamata parte, e cosa il tablet mostra subito
 * mentre aspetta Home Assistant (`attesa`: l'entita', cosa, il valore).
 *
 * `tocco` e' quello che il tasto dice di se': `cosa` («ricarica», «passo»,
 * «tappa», «modo»), il `campo` (corrente o limite), il `verso` del passo, il
 * `valore` della tappa o della modalita'. `null` se il tocco non comanda
 * niente.
 */
export function toccoDellaRicarica(tocco = {}, auto = {}, stati = {}) {
  const cosa = pulito(tocco.cosa);
  if (cosa === "ricarica") {
    const vista = vistaDellaRicarica(auto, stati);
    const tasto = vista.comando;
    if (!tasto?.chiamata) return null;
    return {
      chiamata: tasto.chiamata,
      attesa: { id: tasto.entita, cosa: "acceso", valore: tasto.azione === "avvia" },
    };
  }
  if (cosa === "modo") {
    const chiamata = chiamataDellaModalita(auto.modalita, tocco.valore);
    if (!chiamata) return null;
    return {
      chiamata,
      attesa: { id: auto.modalita, cosa: "scelta", valore: pulito(tocco.valore) },
    };
  }
  const campo = tocco.campo === "limite" ? "limite" : tocco.campo === "corrente" ? "corrente" : "";
  if (!campo || (cosa !== "passo" && cosa !== "tappa")) return null;
  const ripiego =
    campo === "limite" ? { min: 50, max: 100, unita: "%" } : { min: 6, max: 32, unita: "A" };
  const lettura = letturaDelNumero(auto[campo], stati?.[auto[campo]], ripiego);
  if (!lettura) return null;
  /* Il passo parte da quello che il tablet sta gia' mostrando: due tocchi di
   * fila fanno due passi, anche se Home Assistant non ha ancora risposto al
   * primo. */
  const mostrato = numero(tocco.mostrato);
  const da = mostrato === null ? lettura : { ...lettura, valore: mostrato };
  const valore =
    cosa === "passo"
      ? valoreDopoIlPasso(da, Number(tocco.verso) || 1, campo)
      : numero(tocco.valore);
  if (valore === null) return null;
  const chiamata = chiamataDelValore(lettura, valore);
  if (!chiamata) return null;
  return { chiamata, attesa: { id: lettura.id, cosa: "valore", valore } };
}
