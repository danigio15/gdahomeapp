/* La pagina Auto della plancia a muro: la ricarica dell'auto elettrica.
 *
 * «Crea anche una sezione Auto dove poter gestire la ricarica auto
 * elettrica.» Qui si tengono ferme le scelte del nucleo: il tipo di pagina
 * c'e' e sopravvive alla pulizia, le entita' vengono da qui o dalla plancia di
 * origine, le proposte riconoscono un'auto e una colonnina dai nomi, dalla
 * classe e dall'unita' (e lasciano stare il telefono e la batteria di casa),
 * lo stato si legge in una parola, e ogni tocco manda il servizio giusto. Le
 * entita' sono inventate. */
import assert from "node:assert/strict";
import test from "node:test";
import {
  MODELLI,
  fonteDalleSezioni,
  muroPulito,
  nuovaPagina,
  paginaPulita,
} from "../src/core/plancia-a-muro.js";
import {
  autoDallaPlancia,
  autoDellaPagina,
  chiamataDelValore,
  chiaveDellaModalita,
  letturaDelNumero,
  proposteDellAuto,
  tappeDelNumero,
  tastoDellaRicarica,
  toccoDellaRicarica,
  valoreDopoIlPasso,
  vistaDellaRicarica,
} from "../src/core/la-ricarica-al-muro.js";

const st = (state, attributes = {}) => ({ state, attributes });

/* Una casa inventata: un'auto «Gialla», una colonnina «Box garage», e
 * intorno le cose che le somigliano senza esserlo. */
const CASA = {
  "sensor.gialla_battery": st("76", {
    unit_of_measurement: "%",
    device_class: "battery",
    friendly_name: "Gialla car Battery",
  }),
  "sensor.inverter_battery_soc": st("55", { unit_of_measurement: "%", device_class: "battery" }),
  "sensor.telefono_battery_level": st("80", { unit_of_measurement: "%", device_class: "battery" }),
  "sensor.sensore_porta_battery": st("90", { unit_of_measurement: "%", device_class: "battery" }),
  "sensor.gialla_car_range": st("312", { unit_of_measurement: "km", device_class: "distance" }),
  "sensor.gialla_car_odometer": st("41230", { unit_of_measurement: "km" }),
  "sensor.box_garage_wallbox_charging_power": st("7.2", {
    unit_of_measurement: "kW",
    device_class: "power",
  }),
  "sensor.house_power": st("1200", { unit_of_measurement: "W", device_class: "power" }),
  "sensor.box_garage_wallbox_added_energy": st("12.4", {
    unit_of_measurement: "kWh",
    device_class: "energy",
  }),
  "sensor.box_garage_wallbox_energy_total": st("2400", {
    unit_of_measurement: "kWh",
    device_class: "energy",
  }),
  "sensor.box_garage_wallbox_status_description": st("Charging"),
  "binary_sensor.gialla_car_charge_cable": st("on", { device_class: "plug" }),
  "number.box_garage_wallbox_max_charging_current": st("16", {
    unit_of_measurement: "A",
    min: 6,
    max: 32,
    step: 1,
  }),
  "select.box_garage_wallbox_charge_mode": st("pv", { options: ["off", "pv", "minpv", "now"] }),
  "select.box_garage_wallbox_phases": st("3", { options: ["1", "3"] }),
  "number.gialla_car_charge_limit": st("80", {
    unit_of_measurement: "%",
    min: 50,
    max: 100,
    step: 1,
  }),
  "switch.box_garage_wallbox_pause_resume": st("on"),
  "switch.gialla_car_charge_port_door": st("on"),
  "sensor.gialla_car_time_to_full_charge": st("95", {
    unit_of_measurement: "min",
    device_class: "duration",
  }),
  "light.salotto": st("on"),
};

test("il tipo di pagina Auto c'e', e resta Auto dopo la pulizia", () => {
  assert.ok(MODELLI.includes("auto"));
  const muro = muroPulito({
    attiva: true,
    pagine: [{ modello: "auto", auto: { batteria: "sensor.gialla_battery", comando: "x" } }],
  });
  assert.equal(muro.pagine[0].modello, "auto");
  assert.equal(muro.pagine[0].auto.batteria, "sensor.gialla_battery");
  /* Quello che non e' un'entita' non resta. */
  assert.equal(muro.pagine[0].auto.comando, "");
  /* Una pagina nuova nasce vuota: le proposte le mette il config. */
  const nuova = nuovaPagina("auto", {});
  assert.equal(nuova.modello, "auto");
  assert.ok(Object.values(nuova.auto).every((v) => v === ""));
  assert.ok(Object.values(paginaPulita({ modello: "luci" }).auto).every((v) => v === ""));
});

test("le entita' vengono dalla pagina, e quelle che mancano dalla plancia di origine", () => {
  const overrides = {
    "dm.ev_batteria_auto": "sensor.plancia_batteria",
    "dm.ev_potenza_wallbox": "sensor.plancia_potenza",
    "dm.ev_comando_ricarica": "switch.plancia_ricarica",
    /* Un limite che si legge soltanto non e' un tasto: non si prende. */
    "dm.ev_target_soc": "sensor.plancia_limite",
    "dm.ev_stato_ricarica": "dm.ev_qualcosa",
  };
  const fonte = fonteDalleSezioni({}, { overrides });
  assert.deepEqual(fonte.auto, autoDallaPlancia(overrides));
  assert.deepEqual(fonte.auto, {
    batteria: "sensor.plancia_batteria",
    potenza: "sensor.plancia_potenza",
    comando: "switch.plancia_ricarica",
  });
  const auto = autoDellaPagina({ auto: { batteria: "sensor.mia_batteria" } }, fonte);
  assert.equal(auto.batteria, "sensor.mia_batteria");
  assert.equal(auto.potenza, "sensor.plancia_potenza");
  assert.equal(auto.limite, "");
  assert.equal(auto.da.batteria, "qui");
  assert.equal(auto.da.potenza, "plancia");
  assert.equal(auto.da.limite, undefined);
});

test("le proposte riconoscono l'auto e la colonnina, e lasciano stare il resto", () => {
  assert.deepEqual(proposteDellAuto(CASA), {
    batteria: "sensor.gialla_battery",
    autonomia: "sensor.gialla_car_range",
    stato: "sensor.box_garage_wallbox_status_description",
    cavo: "binary_sensor.gialla_car_charge_cable",
    potenza: "sensor.box_garage_wallbox_charging_power",
    energia: "sensor.box_garage_wallbox_added_energy",
    tempo: "sensor.gialla_car_time_to_full_charge",
    comando: "switch.box_garage_wallbox_pause_resume",
    corrente: "number.box_garage_wallbox_max_charging_current",
    modalita: "select.box_garage_wallbox_charge_mode",
    limite: "number.gialla_car_charge_limit",
  });
});

test("le proposte non toccano i campi gia' presi, ne' le loro entita'", () => {
  const gia = {
    batteria: "sensor.altra_batteria",
    comando: "switch.box_garage_wallbox_pause_resume",
  };
  const proposte = proposteDellAuto(CASA, gia);
  assert.equal(proposte.batteria, undefined);
  assert.equal(proposte.comando, undefined);
  assert.ok(!Object.values(proposte).includes("switch.box_garage_wallbox_pause_resume"));
  /* Una casa senza auto non propone niente. */
  assert.deepEqual(
    proposteDellAuto({
      "sensor.telefono_battery_level": CASA["sensor.telefono_battery_level"],
      "sensor.house_power": CASA["sensor.house_power"],
      "light.salotto": CASA["light.salotto"],
    }),
    {},
  );
});

test("le proposte leggono anche i tasti, le tendine della corrente e le unita' in W", () => {
  const proposte = proposteDellAuto({
    "button.verde_ev_start_charging": st("unknown"),
    "button.verde_ev_stop_charging": st("unknown"),
    "select.colonnina_charging_current": st("16 A", { options: ["6 A", "10 A", "16 A", "32 A"] }),
    "sensor.colonnina_ev_charger_power": st("3680", { unit_of_measurement: "W" }),
    "sensor.colonnina_ev_charger_session_energy": st("5400", { unit_of_measurement: "Wh" }),
    "sensor.verde_ev_charging_end": st("2026-12-01T21:10:00+00:00", { device_class: "timestamp" }),
  });
  assert.equal(proposte.comando, "button.verde_ev_start_charging");
  assert.equal(proposte.ferma, "button.verde_ev_stop_charging");
  assert.equal(proposte.corrente, "select.colonnina_charging_current");
  assert.equal(proposte.potenza, "sensor.colonnina_ev_charger_power");
  assert.equal(proposte.energia, "sensor.colonnina_ev_charger_session_energy");
  assert.equal(proposte.fine, "sensor.verde_ev_charging_end");
});

const AUTO = {
  batteria: "sensor.b",
  stato: "sensor.s",
  cavo: "binary_sensor.c",
  potenza: "sensor.p",
  comando: "switch.r",
  limite: "number.l",
};
const vista = (stati) => vistaDellaRicarica(AUTO, stati, Date.UTC(2026, 11, 1, 17, 0));

test("lo stato in una parola: in carica, collegata, completa, scollegata", () => {
  const base = {
    "sensor.b": st("60", { unit_of_measurement: "%" }),
    "number.l": st("80", { unit_of_measurement: "%", min: 50, max: 100 }),
    "switch.r": st("off"),
  };
  const con = (stato, cavo, watt) => ({
    ...base,
    "sensor.s": st(stato),
    "binary_sensor.c": st(cavo, { device_class: "plug" }),
    "sensor.p": st(String(watt), { unit_of_measurement: "W" }),
  });
  assert.equal(vista(con("Charging", "on", 7200)).stato, "carica");
  assert.equal(vista(con("Connected", "on", 0)).stato, "collegata");
  assert.equal(vista(con("Charging finished", "on", 0)).stato, "completa");
  assert.equal(vista(con("Disconnected", "off", 0)).stato, "scollegata");
  assert.equal(vista(con("Error", "on", 0)).stato, "guasto");
  /* Al limite la carica e' finita, anche se la colonnina dice solo «collegata». */
  assert.equal(
    vista({ ...con("Connected", "on", 0), "sensor.b": st("80", { unit_of_measurement: "%" }) })
      .stato,
    "completa",
  );
  /* Senza stato, cavo e potenza resta l'interruttore. */
  const solo = { batteria: "sensor.b", comando: "switch.r" };
  assert.equal(vistaDellaRicarica(solo, { ...base, "switch.r": st("on") }).stato, "carica");
  assert.equal(vistaDellaRicarica(solo, base).stato, "ferma");
});

test("le misure: kW e kWh in qualunque unita', e quando finisce", () => {
  const adesso = Date.UTC(2026, 11, 1, 17, 0);
  const auto = {
    batteria: "sensor.b",
    stato: "sensor.s",
    potenza: "sensor.p",
    energia: "sensor.e",
    tempo: "sensor.t",
    autonomia: "sensor.a",
  };
  const v = vistaDellaRicarica(
    auto,
    {
      "sensor.b": st("40", { unit_of_measurement: "%" }),
      "sensor.s": st("charging"),
      "sensor.p": st("3680", { unit_of_measurement: "W" }),
      "sensor.e": st("5400", { unit_of_measurement: "Wh" }),
      "sensor.t": st("1.5", { unit_of_measurement: "h", device_class: "duration" }),
      "sensor.a": st("150", { unit_of_measurement: "mi" }),
    },
    adesso,
  );
  assert.equal(v.kw, 3.68);
  assert.equal(v.energia, 5.4);
  assert.equal(v.minuti, 90);
  assert.equal(v.fine.getTime(), adesso + 90 * 60_000);
  assert.equal(v.stimato, false);
  assert.deepEqual(v.autonomia, { valore: 150, unita: "mi" });
  /* Senza il tempo dell'auto si stima: dal 40 al 100% di 70 kWh a 3,68 kW. */
  const stima = vistaDellaRicarica(
    { batteria: "sensor.b", stato: "sensor.s", potenza: "sensor.p" },
    {
      "sensor.b": st("40", { unit_of_measurement: "%" }),
      "sensor.s": st("charging"),
      "sensor.p": st("3680", { unit_of_measurement: "W" }),
    },
    adesso,
  );
  assert.equal(stima.stimato, true);
  assert.equal(stima.minuti, Math.round(((0.6 * 70) / 3.68) * 60));
  /* Ferma, non si dice quando finisce. */
  const ferma = vistaDellaRicarica(
    { ...auto, stato: "sensor.s" },
    { "sensor.s": st("Connected"), "sensor.t": st("30", { unit_of_measurement: "min" }) },
    adesso,
  );
  assert.equal(ferma.minuti, null);
  assert.equal(ferma.fine, null);
});

test("avvia e ferma: l'interruttore si accende e si spegne, i tasti si premono", () => {
  const acceso = tastoDellaRicarica({ comando: "switch.r" }, { "switch.r": st("on") });
  assert.equal(acceso.azione, "ferma");
  assert.deepEqual(acceso.chiamata, {
    domain: "switch",
    service: "turn_off",
    data: { entity_id: "switch.r" },
  });
  const spento = tastoDellaRicarica({ comando: "switch.r" }, { "switch.r": st("off") });
  assert.equal(spento.azione, "avvia");
  assert.equal(spento.chiamata.service, "turn_on");
  const tasti = { comando: "button.avvia", ferma: "button.ferma" };
  assert.deepEqual(tastoDellaRicarica(tasti, {}, "collegata").chiamata, {
    domain: "button",
    service: "press",
    data: { entity_id: "button.avvia" },
  });
  assert.deepEqual(tastoDellaRicarica(tasti, {}, "carica").chiamata, {
    domain: "button",
    service: "press",
    data: { entity_id: "button.ferma" },
  });
  assert.equal(tastoDellaRicarica({ comando: "script.carica" }, {}).chiamata.service, "turn_on");
  assert.equal(tastoDellaRicarica({}, {}), null);
});

test("la corrente e il limite: passi, tappe e il servizio giusto", () => {
  const corrente = letturaDelNumero(
    "number.c",
    st("16", { unit_of_measurement: "A", min: 6, max: 32, step: 1 }),
  );
  assert.deepEqual(tappeDelNumero(corrente), [6, 10, 16, 20, 32]);
  assert.equal(valoreDopoIlPasso(corrente, 1), 17);
  assert.equal(valoreDopoIlPasso({ ...corrente, valore: 32 }, 1), null);
  assert.deepEqual(chiamataDelValore(corrente, 20), {
    domain: "number",
    service: "set_value",
    data: { entity_id: "number.c", value: 20 },
  });
  /* Il limite va a passi di cinque almeno, e sul passo dell'entita'. */
  const limite = letturaDelNumero("number.l", st("78", { min: 50, max: 100, step: 1 }));
  assert.equal(valoreDopoIlPasso(limite, 1, "limite"), 83);
  assert.equal(valoreDopoIlPasso(limite, -1, "limite"), 73);
  const aDieci = letturaDelNumero("input_number.l", st("70", { min: 50, max: 100, step: 10 }));
  assert.equal(valoreDopoIlPasso(aDieci, 1, "limite"), 80);
  assert.deepEqual(
    tappeDelNumero(letturaDelNumero("number.l", st("80", { min: 50, max: 100 })), "limite"),
    [60, 70, 80, 90, 100],
  );
  /* Una tendina sceglie la sua voce, scritta com'e'. */
  const tendina = letturaDelNumero(
    "select.c",
    st("10 A", { options: ["6 A", "10 A", "16 A", "32 A"] }),
  );
  assert.equal(valoreDopoIlPasso(tendina, 1), 16);
  assert.deepEqual(chiamataDelValore(tendina, 16), {
    domain: "select",
    service: "select_option",
    data: { entity_id: "select.c", option: "16 A" },
  });
});

test("un tocco sulla pagina manda il servizio, e dice cosa aspettare", () => {
  const auto = {
    comando: "switch.r",
    corrente: "number.c",
    modalita: "select.m",
    limite: "number.l",
  };
  const stati = {
    "switch.r": st("off"),
    "number.c": st("16", { min: 6, max: 32, step: 2 }),
    "select.m": st("pv", { options: ["off", "pv", "now"] }),
    "number.l": st("80", { min: 50, max: 100, step: 1 }),
  };
  assert.deepEqual(toccoDellaRicarica({ cosa: "ricarica" }, auto, stati), {
    chiamata: { domain: "switch", service: "turn_on", data: { entity_id: "switch.r" } },
    attesa: { id: "switch.r", cosa: "acceso", valore: true },
  });
  /* Il passo parte da quello che si vede: due tocchi di fila fanno due passi. */
  assert.equal(
    toccoDellaRicarica(
      { cosa: "passo", campo: "corrente", verso: "1", mostrato: "18" },
      auto,
      stati,
    ).chiamata.data.value,
    20,
  );
  assert.equal(
    toccoDellaRicarica({ cosa: "tappa", campo: "limite", valore: "90" }, auto, stati).chiamata.data
      .value,
    90,
  );
  assert.deepEqual(toccoDellaRicarica({ cosa: "modo", valore: "now" }, auto, stati).chiamata, {
    domain: "select",
    service: "select_option",
    data: { entity_id: "select.m", option: "now" },
  });
  assert.equal(toccoDellaRicarica({ cosa: "passo", campo: "altro" }, auto, stati), null);
});

test("le modalita' delle colonnine si riconoscono per parola", () => {
  assert.equal(chiaveDellaModalita("off"), "spenta");
  assert.equal(chiaveDellaModalita("pv"), "sole");
  assert.equal(chiaveDellaModalita("Solar"), "sole");
  assert.equal(chiaveDellaModalita("minpv"), "minsole");
  assert.equal(chiaveDellaModalita("Min+PV"), "minsole");
  assert.equal(chiaveDellaModalita("now"), "veloce");
  assert.equal(chiaveDellaModalita("Fast"), "veloce");
  assert.equal(chiaveDellaModalita("Scheduled"), "programmata");
  assert.equal(chiaveDellaModalita("smart"), "intelligente");
  assert.equal(chiaveDellaModalita("Qualcos'altro"), "");
});
