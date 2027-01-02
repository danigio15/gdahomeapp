/* Dall'integrazione alla plancia: cosa è ogni dispositivo, e dove va.
 *
 * «Se inserisco un'integrazione dalla nostra gestione, in automatico va anche
 *  nella plancia: mi dice che tipo di dispositivo è, dove va inserito, e in
 *  automatico popola tutto.»
 *
 * Le regole per ogni sezione ci sono già, sparse nelle loro schede: come si
 * riempie un robot, come nasce un elettrodomestico, dove va una presa. Qui si
 * decide solo l'ordine in cui si chiedono, e si raccoglie cosa scrivere.
 *
 * Due promesse, e valgono per tutto il modulo:
 *   - quello che nella plancia c'è già non si tocca e non si raddoppia;
 *   - quello che non si riconosce non si indovina: torna indietro senza posto,
 *     e a scegliere è chi ha la casa.
 *
 * L'auto, la colonnina, l'antifurto e i flussi dell'Energia si scrivono nelle
 * loro sezioni, che hanno le loro regole: qui escono come `daFare`.
 *
 * È puro: legge quello che gli si passa e torna quello che andrebbe scritto.
 */

import {
  collegaAnimaleAlDispositivo,
  MASSIMO_ANIMALI,
  normalizzaAnimali,
} from "./animali-model.js";
import {
  bindApplianceToDevice,
  guessApplianceType,
  roomForArea,
} from "./appliance-device-binding.js";
import { legaLAutoAlDispositivo } from "./auto-device-binding.js";
import { bindCitofonoToDevice, CITOFONI_MASSIMI, normalizzaIngresso } from "./citofono-e-posta.js";
import { contatoriDaImportare } from "./contatori-di-casa.js";
import { caselleProposte, normalizzaDeumidificatori } from "./deumidificatori.js";
import { laVoceDaScrivere, puoDecidere } from "./dove-lo-metto.js";
import { conLeRighe, righeDichiarate } from "./elenco-dichiarato.js";
import { tipoACiclo } from "./il-ciclo-di-un-elettrodomestico.js";
import { pacchiDaImportare } from "./l-accumulo-di-casa.js";
import { macchineDaImportare, normalizzaMacchine } from "./macchine-e-rete.js";
import { bindLettoreToDevice, normalizzaLettore } from "./media-player.js";
import { bindRobotToDevice, normalizeRobots } from "./robot-model.js";
import { normalizeScaldabagni } from "./scaldabagno-model.js";
import { normalizeSecurityDoors } from "./security-door-model.js";
import { cartucceTrovate, normalizzaStampanti } from "./stampanti-model.js";
import { elencoUps, nuovoUps, upsDaSalvare } from "./ups-model.js";
import { legaLaWallboxAlDispositivo } from "./wallbox-device-binding.js";

const pulito = (valore) => String(valore ?? "").trim();
const lista = (valore) => (Array.isArray(valore) ? valore : []);
const oggetto = (valore) =>
  valore && typeof valore === "object" && !Array.isArray(valore) ? valore : {};
const dominioDi = (voce) => pulito(voce?.entity_id).split(".")[0];

/* Cosa può essere un dispositivo: il segno, e la scheda del Config dove si
 * ritrova, e la voce dell'elenco delle sezioni che le dà il nome. Come si
 * chiama il dispositivo lo dice la sezione, perché passa da `t()`. */
const genere = (glifo, scheda, sezione) => Object.freeze({ glifo, scheda, sezione });
export const GENERI = Object.freeze({
  antifurto: genere("🛡️", "sez4", "security"),
  auto: genere("🚗", "sez2", "ev"),
  colonnina: genere("🔌", "sez2", "ev"),
  energia: genere("☀️", "sez1", "energy"),
  accumulo: genere("🔋", "accumulo", "energy"),
  contatore: genere("📈", "contatori", "contatori"),
  robot: genere("🤖", "robot", "robot"),
  animale: genere("🐾", "animali", "animali"),
  elettrodomestico: genere("🧺", "appliances", "appliances"),
  media: genere("🎵", "media", "media"),
  clima: genere("🌡️", "sez9", "clima"),
  scaldabagno: genere("🚿", "sez3", "boiler"),
  deumidificatore: genere("💧", "sez9", "clima"),
  luce: genere("💡", "luci", "luci"),
  tapparella: genere("🪟", "tapp", "tapparelle"),
  apertura: genere("🔑", "doors", "porte"),
  varco: genere("🚪", "varchi", "varchi"),
  presenza: genere("🚶", "presenza", "presenza"),
  telecamera: genere("📹", "sez4:telecamere", "security"),
  citofono: genere("🔔", "citofono", "citofono"),
  presa: genere("🔌", "prese", ""),
  temperatura: genere("🌡️", "sez7", "temp"),
  aria: genere("🍃", "sez7", "temp"),
  irrigazione: genere("🌱", "irr", "irrigazione"),
  rete: genere("🌐", "sez6", "server"),
  ups: genere("🔋", "ups", "ups"),
  tua: genere("⭐", "entita", ""),
  stampante: genere("🖨️", "stampanti", "stampanti"),
});

/* Dove può averla messa a mano chi ha la casa, da «Scegli dove». */
const MESSA_A_MANO = Object.freeze({
  cd_luci: "luce",
  cd_prese: "presa",
  cd_clima_units: "clima",
  cd_tapparelle: "tapparella",
  cd_varchi: "varco",
  cd_presenza: "presenza",
  cd_stanze: "temperatura",
  cd_entita_mie: "tua",
});

/** Dove sta già una di queste entità, o `null` se non sta da nessuna parte. */
export function giaMessaAMano(entita = [], casa = {}) {
  for (const [chiave, quale] of Object.entries(MESSA_A_MANO)) {
    const scritto = JSON.stringify(casa[chiave] ?? "");
    if (entita.some((v) => scritto.includes(`"${pulito(v.entity)}"`)))
      return { genere: quale, ...GENERI[quale], quante: 1, nuovi: 0 };
  }
  return null;
}

/** Tutto quello che questo modulo può leggere e riscrivere. */
export const CHIAVI_LETTE = Object.freeze([
  "cd_stanze",
  "cd_luci",
  "cd_luci_rooms",
  "cd_prese",
  "cd_clima_units",
  "cd_tapparelle",
  "cd_varchi",
  "cd_presenza",
  "cd_entita_mie",
  "cd_cameras",
  "cd_appliances",
  "cd_robot",
  "cd_media_player",
  "cd_animali",
  "cd_citofono",
  "cd_security_doors",
  "cd_scaldabagni",
  "cd_deumidificatori",
  "cd_irrigazione",
  "cd_macchine",
  "cd_ups",
  "cd_ups_meta",
  "cd_stampanti",
  "cd_accumulo",
  "cd_contatori",
]);

const UPS = new Set(["nut", "apcupsd"]);
const STAMPANTI = new Set(["ipp", "brother", "syncthru", "epson"]);
const IRRIGATORI = new Set([
  "gardena_bluetooth",
  "gardena_smart_system",
  "hydrawise",
  "letpot",
  "opensprinkler",
  "rachio",
  "rainbird",
  "rainmachine",
  "vegehub",
  "yardian",
]);
const VARCHI = new Set(["door", "window", "garage_door", "opening"]);
const PRESENZA = new Set(["motion", "occupancy", "presence", "moving"]);
const ARIA = new Set([
  "aqi",
  "carbon_dioxide",
  "carbon_monoxide",
  "nitrogen_dioxide",
  "ozone",
  "pm1",
  "pm10",
  "pm25",
  "volatile_organic_compounds",
  "volatile_organic_compounds_parts",
]);
/* Le aperture che si comandano: vanno fra porte e cancelli, non fra le
 * tapparelle. */
const CANCELLI = new Set(["door", "garage", "gate"]);
/* Questi non sono elettrodomestici per la plancia: hanno la loro sezione. */
const CON_UNA_SEZIONE_SUA = new Set([
  "generico",
  "robot",
  "tv",
  "condizionatore",
  "scaldabagno",
  "ventilatore",
]);
/* Chi porta sonde, prese e contatti che dicono qualcosa della casa. Il
 * termometro dentro un'auto, un robot o un server non è quello della stanza. */
const SENZA_SONDE = new Set(["auto", "rete", "energia", "contatori", "ricarica", "animali"]);

const SI_SUONA = /\b(door ?bell|citofono|videocitofono|intercom|campanello|klingel|portier)/i;
const MINORE = /(^|[._])(sub|low|fluent|snapshots?|thumbnail|mjpeg|small|clip|minor)(_|$)/i;
const RISCALDA = /termosifon|radiator|thermostat|termostat|riscald|heizk|caldaia|boiler|trv\b/i;

const classe = (voce, states) =>
  pulito(voce?.device_class || states?.[voce?.entity_id]?.attributes?.device_class).toLowerCase();
const unita = (voce, states) =>
  pulito(voce?.unit || states?.[voce?.entity_id]?.attributes?.unit_of_measurement);
const diServizio = (voce) => ["config", "diagnostic"].includes(pulito(voce?.category));

/* Il nome che si legge: quello di Home Assistant, e in mancanza quello del
 * dispositivo. */
function nomeDi(voce, states, device) {
  return (
    pulito(states?.[voce.entity_id]?.attributes?.friendly_name) ||
    [pulito(device?.name), pulito(voce.name)].filter(Boolean).join(" ") ||
    voce.entity_id
  );
}

const soloDi = (entita, states) =>
  Object.fromEntries(
    entita.filter((v) => states?.[v.entity_id]).map((v) => [v.entity_id, states[v.entity_id]]),
  );

const segno = (testo) =>
  pulito(testo)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Il piano: cosa è ogni dispositivo, dove va, e cosa scrivere.
 *
 * `dispositivi` ed `entita` sono quelli del ponte (`ponte/collega/dispositivi`),
 * `casa` la configurazione di adesso con dentro `CHIAVI_LETTE`, `energia` le
 * caselle dell'Energia già riconosciute (`[{ref, id}]`).
 *
 * Torna `{righe, scritture, daFare}`. Ogni riga è un dispositivo coi suoi
 * `posti` — `{genere, quante, nuovi}` — oppure senza, e allora o c'è da
 * scegliere (`entita` dice quale) o non ha niente da mostrare (`muto`).
 */
export function ilPiano({
  dispositivi = [],
  entita = [],
  famiglia = "",
  integrazione = {},
  states = {},
  casa = {},
  energia = [],
  adesso = Date.now(),
} = {}) {
  const ora = { ...casa };
  const cambiate = new Set();
  const daFare = [];
  const prima = JSON.stringify(casa);
  const giaInCasa = (id) => prima.includes(`"${id}"`);
  const scrivi = (valori) => {
    for (const [chiave, valore] of Object.entries(oggetto(valori))) {
      if (JSON.stringify(ora[chiave]) === JSON.stringify(valore)) continue;
      ora[chiave] = valore;
      cambiate.add(chiave);
    }
  };
  const tutte = lista(entita).filter(
    (v) => pulito(v?.entity_id).includes(".") && !v.disabled && !v.hidden,
  );
  const dominio = pulito(integrazione?.domain);
  const casella = new Map(lista(energia).map((voce) => [pulito(voce.id), voce.ref]));

  /* La stanza dell'area: quella che c'è. Si fa nuova in due casi: in una
   * plancia che di stanze non ne ha ancora, e per una sonda, che ha bisogno di
   * una stanza dove stare. */
  const senzaStanze = !lista(casa.cd_stanze).length;
  const stanzaDi = (area, creala = senzaStanze) => {
    const trovata = roomForArea(area, lista(ora.cd_stanze));
    if (trovata || !creala || !segno(area)) return trovata;
    const stanza = { id: `room-${segno(area)}`, name: pulito(area), icon: "🏠" };
    scrivi({ cd_stanze: [...lista(ora.cd_stanze), stanza] });
    return stanza.id;
  };

  const righe = [
    ...lista(dispositivi).filter((d) => !d?.disabled),
    /* Le entità senza dispositivo: ognuna fa per sé. */
    ...tutte
      .filter((v) => !pulito(v.device_id))
      .map((v) => ({ id: "", name: nomeDi(v, states), sciolta: v.entity_id })),
  ].map((device) => {
    const sue = device.sciolta
      ? tutte.filter((v) => v.entity_id === device.sciolta)
      : tutte.filter((v) => pulito(v.device_id) === pulito(device.id));
    const posti = [];
    const posto = (quale, quante, nuovi = quante) => {
      if (quante) posti.push({ genere: quale, ...GENERI[quale], quante, nuovi });
    };
    const riga = {
      id: pulito(device.id) || pulito(device.sciolta),
      nome: pulito(device.name) || pulito(device.model) || sue[0]?.entity_id || "",
      modello: [device.manufacturer, device.model].map(pulito).filter(Boolean).join(" · "),
      area: pulito(device.area),
      posti,
      entita: [],
      muto: false,
    };
    const utili = sue.filter((v) => !diServizio(v));
    const di = (...domini) => utili.filter((v) => domini.includes(dominioDi(v)));
    const pacco = { device, entities: sue, integration: integrazione };

    /* Mette una per una delle entità in una sezione, e dice quante. */
    const mette = (quale, voci, come) => {
      const nuove = voci.filter((v) => !giaInCasa(v.entity_id));
      const messe = nuove.filter((v) => come(v) !== false);
      posto(quale, messe.length + voci.length - nuove.length, messe.length);
    };
    const dovera =
      (sezione, dentro = {}) =>
      (v) => {
        const scritto = laVoceDaScrivere(
          sezione,
          {
            entity: v.entity_id,
            nome: nomeDi(v, states, device),
            stanza_id: stanzaDi(device.area),
          },
          { ...ora, ...dentro },
        );
        if (!scritto) return false;
        scrivi(scritto);
        return true;
      };

    /* ── quello che prende il dispositivo intero ───────────────────────── */

    const centrale = di("alarm_control_panel")[0];
    if (centrale) {
      daFare.push({ cosa: "antifurto", entita: centrale.entity_id, nome: riga.nome, ...pacco });
      posto("antifurto", 1);
      return riga;
    }

    const robot = di("vacuum", "lawn_mower")[0];
    if (robot) {
      const nuovo = !giaInCasa(robot.entity_id);
      if (nuovo) {
        const nato = bindRobotToDevice({ ...pacco, states, index: lista(ora.cd_robot).length });
        scrivi({
          cd_robot: normalizeRobots([
            ...lista(ora.cd_robot),
            { ...nato, id: `robot-${segno(robot.entity_id)}`, room: stanzaDi(device.area) },
          ]),
        });
      }
      posto("robot", sue.length, nuovo ? sue.length : 0);
      return riga;
    }

    if (famiglia === "auto" && dominio !== "gdanav") {
      const quante = Object.keys(legaLAutoAlDispositivo({ entities: sue, states }).mappa).length;
      if (quante) {
        daFare.push({ cosa: "auto", ...pacco });
        posto("auto", quante);
        return riga;
      }
    }

    if (famiglia === "ricarica") {
      const quante = Object.keys(
        legaLaWallboxAlDispositivo({ entities: sue, states }).mappa,
      ).length;
      if (quante) {
        daFare.push({ cosa: "colonnina", ...pacco });
        posto("colonnina", quante);
        return riga;
      }
    }

    if (famiglia === "animali" && pulito(device.id)) {
      const animali = normalizzaAnimali(ora.cd_animali);
      const gia = animali.some((a) => lista(a.dispositivi).some((d) => d.id === device.id));
      const { animale, riempite } = collegaAnimaleAlDispositivo({
        device,
        entities: sue,
        states,
        indice: animali.length,
      });
      if (gia || (riempite.length && animali.length < MASSIMO_ANIMALI)) {
        if (!gia)
          scrivi({ cd_animali: [...animali, { ...animale, id: `animale-${segno(device.id)}` }] });
        posto("animale", riempite.length || 1, gia ? 0 : riempite.length);
        return riga;
      }
    }

    if (UPS.has(dominio)) {
      const caselle = leCaselleDellUps(sue, states);
      const quante = Object.keys(caselle).length;
      if (quante) {
        const nuovo = !Object.values(caselle).some(giaInCasa);
        if (nuovo) {
          const gruppi = elencoUps(ora.cd_ups);
          const meta = oggetto(ora.cd_ups_meta);
          const salvato = upsDaSalvare(
            [...gruppi, { ...nuovoUps(gruppi, riga.nome, meta), ...caselle }],
            meta,
          );
          scrivi({ cd_ups: salvato.gruppi, cd_ups_meta: salvato.metadata });
        }
        posto("ups", quante, nuovo ? quante : 0);
        return riga;
      }
    }

    if (STAMPANTI.has(dominio)) {
      const sola = soloDi(sue, states);
      const stampante = sue.find(
        (v) => dominioDi(v) === "sensor" && cartucceTrovate(v.entity_id, sola).length,
      );
      if (stampante) {
        mette("stampante", [stampante], (v) =>
          scrivi({
            cd_stampanti: normalizzaStampanti([
              ...normalizzaStampanti(ora.cd_stampanti),
              { id: `stampante-${segno(device.id)}`, nome: riga.nome, entity: v.entity_id },
            ]),
          }),
        );
        return riga;
      }
    }

    /* Un elettrodomestico lo dice la sua integrazione, oppure il nome: una
     * presa smart chiamata «Lavatrice» è la lavatrice. Dalle entità sole lo si
     * crede soltanto a chi fa elettrodomestici. */
    const fa = famiglia === "elettrodomestici";
    const tipo = guessApplianceType({
      name: device.name,
      model: fa ? device.model : "",
      manufacturer: "",
      entities: fa ? sue : [],
    });
    const altro = di("light", "lock", "cover", "camera", "climate", "media_player", "humidifier");
    if (
      pulito(device.id) &&
      !CON_UNA_SEZIONE_SUA.has(tipo) &&
      (fa || (!altro.length && di("switch", "sensor").length))
    ) {
      const gia = lista(ora.cd_appliances).some((a) => pulito(a?.device_id) === device.id);
      const { appliance, filled } = bindApplianceToDevice(
        {
          id: `appl_${adesso.toString(36)}_${segno(device.id)}`,
          name: "",
          icon: "generico",
          entities: [],
          threshold_run: 5,
          threshold_standby: 1,
        },
        {
          integration: integrazione,
          device,
          entities: sue,
          states,
          rooms: lista(ora.cd_stanze),
        },
      );
      if (tipoACiclo(appliance)) {
        delete appliance.threshold_run;
        delete appliance.threshold_standby;
      }
      if (gia || filled.length) {
        if (!gia) scrivi({ cd_appliances: [...lista(ora.cd_appliances), appliance] });
        posto("elettrodomestico", filled.length || 1, gia ? 0 : filled.length);
        riga.tipo = tipo;
        return riga;
      }
    }

    const suona = utili.some((v) => classe(v, states) === "doorbell");
    if (suona || SI_SUONA.test(`${device.name} ${device.model}`)) {
      const nato = bindCitofonoToDevice({ ...pacco, states });
      const caselle = [nato.apri, nato.campanello, nato.telecamera].filter(Boolean);
      const ingresso = normalizzaIngresso(ora.cd_citofono);
      if (caselle.length && (nato.apri || nato.campanello)) {
        const gia = caselle.some((id) =>
          JSON.stringify(casa.cd_citofono || "").includes(`"${id}"`),
        );
        if (!gia && ingresso.citofoni.length < CITOFONI_MASSIMI)
          scrivi({
            cd_citofono: {
              ...ingresso,
              citofoni: [...ingresso.citofoni, { ...nato, id: `citofono-${segno(device.id)}` }],
            },
          });
        posto("citofono", caselle.length, gia ? 0 : caselle.length);
      }
    }

    const lettore = famiglia === "persone" ? null : di("media_player")[0];
    if (lettore)
      mette("media", [lettore], () => {
        const nato = bindLettoreToDevice({
          ...pacco,
          states,
          indice: lista(ora.cd_media_player).length,
        });
        scrivi({
          cd_media_player: [
            ...lista(ora.cd_media_player),
            {
              ...normalizzaLettore(nato),
              id: `lettore-${segno(device.id || lettore.entity_id)}`,
              room_id: stanzaDi(device.area),
            },
          ],
        });
      });

    /* ── quello che si mette un'entità alla volta ──────────────────────── */

    mette("luce", di("light"), dovera("luci"));
    mette(
      "apertura",
      [...di("lock"), ...di("cover").filter((v) => CANCELLI.has(classe(v, states)))],
      (v) =>
        scrivi({
          cd_security_doors: normalizeSecurityDoors([
            ...lista(ora.cd_security_doors),
            {
              id: `door-${segno(v.entity_id)}`,
              name: nomeDi(v, states, device),
              entity: v.entity_id,
              icon: dominioDi(v) === "lock" ? "🔐" : "🚪",
            },
          ]),
        }),
    );
    mette(
      "tapparella",
      di("cover").filter((v) => !CANCELLI.has(classe(v, states))),
      dovera("tapparelle"),
    );
    mette("clima", di("climate"), (v) => {
      const modi = lista(states[v.entity_id]?.attributes?.hvac_modes).map(pulito);
      const nome = nomeDi(v, states, device);
      const inStanza = pulito(device.area);
      const occupato = lista(ora.cd_clima_units).some((u) => pulito(u?.name) === inStanza);
      const raffredda = modi.some((m) => ["cool", "heat_cool", "dry"].includes(m));
      scrivi({
        cd_clima_units: [
          ...lista(ora.cd_clima_units),
          {
            name: inStanza && !occupato ? inStanza : nome,
            entity: v.entity_id,
            type:
              !raffredda && (modi.includes("heat") || RISCALDA.test(`${v.entity_id} ${nome}`))
                ? "termo"
                : "clima",
          },
        ],
      });
    });
    mette("scaldabagno", di("water_heater"), (v) =>
      scrivi({
        cd_scaldabagni: normalizeScaldabagni([
          ...lista(ora.cd_scaldabagni),
          {
            id: `scaldabagno-${segno(v.entity_id)}`,
            name: nomeDi(v, states, device),
            entity: v.entity_id,
            room: stanzaDi(device.area),
          },
        ]),
      }),
    );
    mette(
      "deumidificatore",
      di("humidifier").filter((v) => classe(v, states) !== "humidifier"),
      (v) =>
        scrivi({
          cd_deumidificatori: normalizzaDeumidificatori([
            ...lista(ora.cd_deumidificatori),
            {
              ...caselleProposte(v.entity_id, states),
              id: `deum-${segno(v.entity_id)}`,
              nome: nomeDi(v, states, device),
              stanza: stanzaDi(device.area),
              entita: v.entity_id,
            },
          ]),
        }),
    );

    /* Una telecamera pubblica più flussi: se ne mette uno, il più grande. */
    const occhi = di("camera");
    const occhio =
      occhi.find((v) => giaInCasa(v.entity_id)) ||
      occhi.find((v) => !MINORE.test(v.entity_id)) ||
      occhi[0];
    if (occhio)
      mette("telecamera", [occhio], (v) =>
        scrivi({
          cd_cameras: [
            ...lista(ora.cd_cameras),
            { name: riga.nome, entity: v.entity_id, room: stanzaDi(device.area) },
          ],
        }),
      );

    /* Le zone dell'irrigazione: le valvole, e in mancanza gli interruttori di
     * chi fa solo quello. */
    const valvole = di("valve");
    const zone = valvole.length ? valvole : IRRIGATORI.has(dominio) ? di("switch") : [];
    mette("irrigazione", zone, (v) => {
      const dato = oggetto(ora.cd_irrigazione);
      scrivi({
        cd_irrigazione: {
          ...dato,
          zones: [
            ...lista(dato.zones),
            {
              name: nomeDi(v, states, device),
              entity: v.entity_id,
              mins: 10,
              ...(stanzaDi(device.area) ? { room: stanzaDi(device.area) } : {}),
            },
          ],
        },
      });
    });

    /* Una presa la dichiara la classe; oppure è un dispositivo con un solo
     * interruttore e i suoi watt, che è la stessa cosa. */
    if (!zone.length) {
      const interruttori = di("switch");
      const dichiarate = interruttori.filter((v) => classe(v, states) === "outlet");
      const misura = sue.some((v) => classe(v, states) === "power");
      const sola = interruttori.length === 1 && misura && !posti.length;
      mette("presa", dichiarate.length ? dichiarate : sola ? interruttori : [], dovera("prese"));
    }

    /* Porte, finestre, movimento e aria si leggono da sé dalla casa; si scrive
     * una riga solo dove l'elenco è già stato dichiarato a mano. */
    const sonde = SENZA_SONDE.has(famiglia) ? [] : utili;
    for (const [quale, sezione, classi] of [
      ["varco", "varchi", VARCHI],
      ["presenza", "presenza", PRESENZA],
    ]) {
      const voci = sonde.filter(
        (v) => dominioDi(v) === "binary_sensor" && classi.has(classe(v, states)),
      );
      const dichiarata = righeDichiarate(ora[`cd_${sezione}`]) !== null;
      if (dichiarata) mette(quale, voci, dovera(sezione));
      else posto(quale, voci.length);
    }
    const aria = sonde.filter((v) => dominioDi(v) === "sensor" && ARIA.has(classe(v, states)));
    posto("aria", aria.length);

    /* Temperatura e umidità stanno addosso a una stanza. Un climatizzatore o
     * un elettrodomestico le ha per sé. */
    if (
      !di("climate", "humidifier", "media_player").length &&
      !suona &&
      famiglia !== "elettrodomestici"
    ) {
      const gradi = sonde.filter(
        (v) => dominioDi(v) === "sensor" && ["temperature", "humidity"].includes(classe(v, states)),
      );
      const libere = gradi.filter((v) => !giaInCasa(v.entity_id));
      if (gradi.length > libere.length || pulito(device.area))
        mette("temperatura", gradi, (v) => {
          const scritto = laVoceDaScrivere(
            "temp",
            {
              entity: v.entity_id,
              nome: nomeDi(v, states, device),
              stanza_id: stanzaDi(device.area, true),
              classe: classe(v, states),
            },
            ora,
          );
          if (!scritto) return false;
          scrivi(scritto);
          return true;
        });
    }

    /* ── l'energia, i contatori, le macchine ───────────────────────────── */

    const nellEnergia = sue.filter((v) => casella.has(v.entity_id)).length;
    posto("energia", nellEnergia);

    const sola = soloDi(sue, states);
    const nome = (id) => nomeDi(sue.find((v) => v.entity_id === id) || { entity_id: id }, states);
    if (famiglia === "energia") {
      const pacchi = pacchiDaImportare(sola, ora.cd_accumulo, nome);
      if (pacchi.length)
        scrivi({
          cd_accumulo: conLeRighe(ora.cd_accumulo, [
            ...(righeDichiarate(ora.cd_accumulo) || []),
            ...pacchi,
          ]),
        });
      posto("accumulo", pacchi.length);
    }
    if (["contatori", "acqua"].includes(famiglia)) {
      const contatori = contatoriDaImportare(sola, ora.cd_contatori, nome);
      if (contatori.length)
        scrivi({
          cd_contatori: conLeRighe(ora.cd_contatori, [
            ...(righeDichiarate(ora.cd_contatori) || []),
            ...contatori,
          ]),
        });
      posto("contatore", contatori.length);
    }
    if (famiglia === "rete" && dominio) {
      const scelte = normalizzaMacchine(ora.cd_macchine);
      const con = {
        ...oggetto(ora.cd_macchine),
        integrazioni: [...new Set([...scelte.integrazioni, dominio])],
      };
      const suoi = Object.fromEntries(sue.map((v) => [v.entity_id, dominio]));
      const trovate = macchineDaImportare(sola, con, nome, suoi);
      const dichiarate = righeDichiarate(ora.cd_macchine);
      if (trovate.length) {
        const nuove = trovate.filter((r) => !giaInCasa(r.entity));
        scrivi({
          cd_macchine: dichiarate === null ? con : { ...con, righe: [...dichiarate, ...nuove] },
        });
        posto("rete", trovate.length, nuove.length);
      }
    }

    /* Quello che non ha trovato posto, e che qualcosa da dire ce l'ha. */
    if (!posti.length) {
      const decide = utili.filter((v) =>
        puoDecidere({ entity: v.entity_id, device_class: classe(v, states) }),
      );
      riga.entita = decide.map((v) => ({
        entity: v.entity_id,
        device_class: classe(v, states),
        unit: unita(v, states),
      }));
      riga.muto = !decide.length;
      const messa = giaMessaAMano(riga.entita, casa);
      if (messa) posti.push(messa);
    }
    return riga;
  });

  return {
    righe,
    daFare,
    scritture: Object.fromEntries([...cambiate].map((chiave) => [chiave, ora[chiave]])),
  };
}

/* Le caselle di un gruppo di continuità, dalle sue entità: l'unità dice quasi
 * tutto, e fra due percentuali decide il nome. */
function leCaselleDellUps(entita, states) {
  const fuori = {};
  const metti = (campo, prova) => {
    const voce = entita.find(
      (v) =>
        !Object.values(fuori).includes(v.entity_id) &&
        prova(v, `${v.entity_id} ${pulito(v.name)}`.toLowerCase()),
    );
    if (voce) fuori[campo] = voce.entity_id;
  };
  const in_ = (v, ...quali) => quali.includes(unita(v, states));
  metti("batteria", (v, nome) => in_(v, "%") && /batter|charge|carica/.test(nome));
  metti("carico", (v, nome) => in_(v, "%") && /load|carico/.test(nome));
  metti(
    "autonomia",
    (v, nome) =>
      in_(v, "s", "min", "h", "minutes", "seconds") && /runtime|time_left|autonom/.test(nome),
  );
  metti("tensione", (v, nome) => in_(v, "V") && /input|line|ingresso/.test(nome));
  metti("potenza", (v) => in_(v, "W"));
  metti("temperatura", (v) => in_(v, "°C", "°F"));
  metti("rete", (v, nome) => dominioDi(v) === "binary_sensor" && /online|status|mains/.test(nome));
  metti(
    "stato",
    (v, nome) => dominioDi(v) === "sensor" && !unita(v, states) && /status|stato/.test(nome),
  );
  return fuori;
}

/** I conti della riga in cima: quanti messi, quanti da scegliere. */
export function comeEAndata(righe = []) {
  const conUnPosto = righe.filter((r) => r.posti.length);
  return {
    messi: conUnPosto.length,
    nuovi: conUnPosto.filter((r) => r.posti.some((p) => p.nuovi)).length,
    daScegliere: righe.filter((r) => !r.posti.length && !r.muto).length,
    muti: righe.filter((r) => r.muto).length,
  };
}
