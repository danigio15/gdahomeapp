/* Un aggiornamento dell'Energia costa tre archi di tempo, e arriva anche a meta'.
 *
 * Erano sette letture delle statistiche a ogni giro — giorno, mese, anno, i
 * dispositivi per ognuno dei tre, i carichi — e due coprivano tredici mesi.
 * E bastava UNA casella vuota perche' tutto venisse buttato via: dal campo
 * (la 333), aprendo il Report «Home Assistant non ha risposto in tempo alle
 * statistiche» e tutti i valori a zero, con la pagina che ci riprovava
 * quaranta volte e poi per sempre.
 *
 * Qui: chi condivide l'arco condivide la domanda, l'anno sono i mesi chiusi
 * (che non cambiano mai piu') piu' il mese aperto, il giorno sono le ore
 * chiuse piu' l'ora aperta, e quello che arriva si tiene.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { archiDelPeriodo } from "../src/core/period-service.js";

const KWH = {
  unit_of_measurement: "kWh",
  device_class: "energy",
  state_class: "total_increasing",
};
const STATI = {
  "sensor.casa_tot": { state: "1234.5", attributes: KWH },
  "sensor.fv_tot": { state: "5678.9", attributes: KWH },
  "sensor.rete_imp_tot": { state: "300.1", attributes: KWH },
  "sensor.rete_exp_tot": { state: "200.2", attributes: KWH },
  "sensor.forno_tot": { state: "44.4", attributes: KWH },
  "sensor.pompa_tot": { state: "12.0", attributes: KWH },
};
const ENERGIA = {
  house: { total_energy: "sensor.casa_tot" },
  solar: { total_energy: "sensor.fv_tot" },
  grid: {
    total_import_energy: "sensor.rete_imp_tot",
    total_export_energy: "sensor.rete_exp_tot",
  },
};

globalThis.STATES = STATI;
globalThis._RAW_STATES = STATI;
globalThis.DashboardModernModules = {
  /* Il Report risolve i dispositivi con la sua funzione: senza, un
   * elettrodomestico col solo contatore di vita non arriva mai al Recorder. */
  data: {
    canonicalReportDevices: (appliances = []) =>
      appliances.map((item) => ({
        ...item,
        entity: item.total_energy_entity,
        history: item.total_energy_entity,
        cumulative: true,
      })),
  },
  store: {
    peekSection: (nome) =>
      ({
        energy: ENERGIA,
        appliances: [
          { id: "forno", name: "Forno", total_energy_entity: "sensor.forno_tot", key: "forno" },
        ],
        loads: [],
        energyLoads: [{ id: "pompa", name: "Pompa", energy_entity: "sensor.pompa_tot" }],
        entityOverrides: {},
      })[nome],
  },
};

const energia = await import("../src/sections/energy-section.js");
const runtime = globalThis.__DASHBOARDMODERN_RUNTIME_ROOT__;
const broker = globalThis.DashboardModernEnergyService.broker;

/* Un Recorder finto: risponde con secchielli che crescono di mezzo kWh, e
 * segna cosa gli e' stato chiesto. Le entita' in `senzaStatistiche` non
 * rispondono niente — e' il contatore senza statistiche a lungo termine. */
function recorderFinto({ senzaStatistiche = [], cade = () => false } = {}) {
  const domande = [];
  broker.cache.clear();
  broker.inflight.clear();
  broker.statistics = async (ids, start, end, period) => {
    domande.push({ ids: [...ids], start: new Date(start), end: new Date(end), period });
    if (cade(period, ids, new Date(start))) throw new Error("Home Assistant response timeout");
    const passo =
      period === "5minute" ? 300e3 : period === "hour" ? 3600e3 : period === "day" ? 864e5 : 26e8;
    return Object.fromEntries(
      ids.map((id) => {
        if (senzaStatistiche.includes(id)) return [id, []];
        const righe = [];
        let somma = 1000;
        for (let t = new Date(start).getTime(); t < new Date(end).getTime(); t += passo) {
          righe.push({ start: t, sum: somma });
          somma += 0.5;
        }
        return [id, righe];
      }),
    );
  };
  return domande;
}

function periodoDiOggi() {
  const adesso = ORA_FERMA;
  return { year: adesso.getFullYear(), month: adesso.getMonth() + 1 };
}

/* Un'ora ferma, di pomeriggio, e non «adesso».
 *
 * Gli archi dipendono dall'ora: il giorno in corso si chiede in due pezzi — le
 * ore chiuse e l'ora aperta — e nella PRIMA ora del giorno le ore chiuse non
 * esistono ancora, quindi l'arco a ore non c'e'. Una prova che contava le
 * domande passava tutto il giorno e diventava rossa da sola fra mezzanotte e
 * l'una, senza che nessuno avesse toccato niente.
 *
 * Le due e mezza del pomeriggio: ci sono ore chiuse, c'e' un'ora aperta, e la
 * risposta e' sempre la stessa a qualunque ora giri la prova. */
const ORA_FERMA = new Date(2026, 8, 6, 14, 30);

test("il giorno si chiede a ore per quelle chiuse e a cinque minuti solo per quella aperta", () => {
  const oggi = new Date(2026, 8, 6, 14, 37);
  const archi = archiDelPeriodo("day", oggi, oggi);
  assert.equal(archi.length, 2);
  assert.equal(archi[0].period, "hour");
  assert.deepEqual(archi[0].start, new Date(2026, 8, 6, 0, 0, 0, 0));
  assert.deepEqual(archi[0].end, new Date(2026, 8, 6, 14, 0, 0, 0));
  assert.equal(archi[1].period, "5minute");
  assert.deepEqual(archi[1].start, new Date(2026, 8, 6, 14, 0, 0, 0));
  assert.deepEqual(archi[1].end, oggi);
  /* Appena passata la mezzanotte non c'e' nessuna ora chiusa. */
  const notte = new Date(2026, 8, 6, 0, 12);
  assert.deepEqual(
    archiDelPeriodo("day", notte, notte).map((arco) => arco.period),
    ["5minute"],
  );
  /* Un giorno passato e' tutto chiuso: una domanda a ore e basta. */
  const ieri = new Date(2026, 8, 5, 10, 0);
  assert.deepEqual(
    archiDelPeriodo("day", ieri, new Date(2026, 8, 6, 14, 37)).map((arco) => arco.period),
    ["hour"],
  );
});

test("l'anno sono i mesi chiusi piu' il mese aperto, e su un mese passato resta una domanda sola", () => {
  const oggi = new Date(2026, 8, 6, 14, 37);
  const archi = energia.archiDellAnno(new Date(2026, 8, 1), oggi);
  assert.equal(archi.length, 2);
  assert.deepEqual(archi[0].start, new Date(2026, 0, 1));
  assert.deepEqual(archi[0].end, new Date(2026, 8, 1), "i mesi chiusi finiscono col mese in corso");
  assert.equal(archi[1].period, "day", "il pezzo aperto e' l'arco del mese, gia' chiesto");
  assert.deepEqual(archi[1].start, new Date(2026, 8, 1));
  /* Un mese passato: l'anno contiene anche i mesi che vengono dopo, e la
   * somma dei due pezzi non sarebbe l'anno. */
  const passato = energia.archiDellAnno(new Date(2026, 2, 1), oggi);
  assert.equal(passato.length, 1);
  assert.deepEqual(passato[0].start, new Date(2026, 0, 1));
});

test("fonti, dispositivi e carichi dello stesso arco costano una domanda sola", async () => {
  runtime.bundle = null;
  const domande = recorderFinto();
  const pacchetto = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, ORA_FERMA);

  /* Tre archi — il giorno, il mese, i mesi chiusi dell'anno — piu' l'ora
   * aperta, che sono dodici righe. Erano sette domande, due da tredici mesi.
   *
   * E gli archi si tagliano tutti sullo stesso istante: chiedendo l'ora piu'
   * volte, l'arco del mese e quello dentro l'anno finivano a qualche
   * millesimo di distanza e diventavano due domande invece di una. */
  assert.ok(domande.length <= 4, `troppe domande al Recorder: ${domande.length}`);
  assert.equal(
    new Set(domande.map((domanda) => `${domanda.period}|${domanda.end.getTime()}`)).size,
    domande.length,
    "due domande sullo stesso arco: gli istanti non coincidono",
  );
  /* Due domande a giorni e non una a mesi: il mese in corso e i mesi chiusi
   * dell'anno. L'anno non si chiede piu' a mesi — su un contatore che si
   * azzera quella risposta non contiene piu' l'informazione per ricostruirlo
   * (`lanno-della-wallbox-passa-dai-giorni`) — e sono due archi distinti,
   * quindi restano due domande: il conto totale non cambia, cambia la finezza
   * di una. */
  const periodi = domande.map((domanda) => domanda.period).sort();
  assert.deepEqual(periodi, ["5minute", "day", "day", "hour"]);

  /* Nella domanda del mese ci sono le fonti, i dispositivi e — per il pezzo
   * aperto dell'anno — le stesse entita' una volta sola. Fra le due domande a
   * giorni il mese e' quella che finisce piu' tardi: i mesi chiusi si fermano
   * all'inizio del mese in corso. */
  const aGiorni = domande
    .filter((domanda) => domanda.period === "day")
    .sort((a, b) => b.end.getTime() - a.end.getTime());
  const mese = aGiorni[0];
  assert.ok(mese.ids.includes("sensor.casa_tot"));
  assert.ok(mese.ids.includes("sensor.forno_tot"));
  assert.equal(new Set(mese.ids).size, mese.ids.length, "la stessa entita' chiesta due volte");
  /* E in quella del giorno ci sono anche i carichi. */
  const giorno = domande.find((domanda) => domanda.period === "hour");
  assert.ok(giorno.ids.includes("sensor.pompa_tot"));

  /* I mesi chiusi non arrivano oltre l'inizio del mese in corso. Sono l'altra
   * domanda a giorni: quella che finisce prima. */
  const anno = aGiorni[1];
  const primoDelMese = new Date(2026, 8, 1, 0, 0, 0, 0);
  assert.equal(anno.end.getTime(), primoDelMese.getTime());

  assert.ok(pacchetto.year.house >= pacchetto.month.house, "l'anno contiene il mese");
  assert.equal(pacchetto.mancanti.length, 0);
  assert.deepEqual(pacchetto.letti, { day: true, month: true, year: true });
});

test("un contatore senza statistiche non butta via il pacchetto: si tiene il resto e si dice quale", async () => {
  runtime.bundle = null;
  recorderFinto({ senzaStatistiche: ["sensor.fv_tot"] });
  const pacchetto = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, ORA_FERMA);

  assert.ok(pacchetto, "il pacchetto arriva lo stesso");
  assert.ok(pacchetto.day.gridImport > 0, "quello che e' arrivato si tiene");
  assert.ok(
    pacchetto.mancanti.some((voce) => voce.plan.entity === "sensor.fv_tot"),
    "la casella vuota non e' segnata",
  );
  /* E la riga che si vede dice quale sensore, e cosa gli manca. */
  const ragione = energia.spiegazioneDellErrore(energia.ragioneDelPacchetto(pacchetto));
  assert.match(ragione, /sensor\.fv_tot/);
  assert.match(ragione, /state_class/);
});

test("una domanda caduta lascia in piedi gli archi che sono arrivati", async () => {
  runtime.bundle = null;
  /* Cade l'arco dell'anno, che adesso si chiede a giorni come il mese: non si
   * distingue piu' per il passo, si distingue perche' e' l'unico che va a
   * pescare indietro fino a gennaio. E la domanda parte dalla BASELINE, due
   * giorni prima del confine, quindi il suo inizio cade a fine dicembre. */
  const primoFebbraio = new Date(ORA_FERMA.getFullYear(), 1, 1).getTime();
  recorderFinto({ cade: (_period, _ids, inizio) => inizio.getTime() < primoFebbraio });
  const pacchetto = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, ORA_FERMA);

  assert.ok(pacchetto, "il giorno e il mese sono arrivati: il pacchetto vale");
  assert.equal(pacchetto.letti.day, true);
  assert.ok(pacchetto.day.house > 0);
  /* L'anno non si dipinge: sotto restano i numeri di prima, non degli zeri. */
  assert.equal(pacchetto.letti.year, false);
  assert.match(pacchetto.caduta, /timeout/);
  assert.match(
    energia.spiegazioneDellErrore(energia.ragioneDelPacchetto(pacchetto)),
    /non ha ancora dato lo storico/,
  );
  /* E si dice solo dove toglie dei numeri: nella Panoramica, che l'anno lo
   * mostra, non sopra la Giornaliera e la Mensile che i loro li hanno. */
  assert.deepEqual({ ...pacchetto.senzaNumeri }, { day: false, month: false, year: true });
  assert.equal(energia.ragioneDelPacchetto(pacchetto, "view-day"), "");
  assert.equal(energia.ragioneDelPacchetto(pacchetto, "view-month"), "");
  assert.match(energia.ragioneDelPacchetto(pacchetto, "view-panoramica"), /timeout/);
});

test("se non arriva niente e non c'e' niente in mano, l'errore esce e la ripresa se ne occupa", async () => {
  runtime.bundle = null;
  recorderFinto({ cade: () => true });
  await assert.rejects(
    energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, ORA_FERMA),
    /timeout/,
  );
});

test("con un pacchetto vecchio in mano una domanda caduta non azzera niente", async () => {
  runtime.bundle = null;
  recorderFinto();
  const buono = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, ORA_FERMA);
  runtime.bundle = buono;
  recorderFinto({ cade: () => true });
  const dopo = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, ORA_FERMA);
  assert.ok(dopo, "non si butta via il pacchetto buono che c'era");
  assert.equal(dopo.month.house, buono.month.house);
  assert.match(dopo.caduta, /timeout/);
  /* «Un'altra volta sto messaggio»: i numeri sotto sono quelli dello stesso
   * periodo, di un attimo prima, e la domanda si riprova da sola. Sopra dei
   * numeri buoni non si scrive niente, su nessuna pagina. */
  assert.deepEqual({ ...dopo.senzaNumeri }, { day: false, month: false, year: false });
  for (const vista of ["view-day", "view-month", "view-panoramica"])
    assert.equal(energia.ragioneDelPacchetto(dopo, vista), "", vista);
  /* E una domanda caduta non e' un contatore senza statistiche: non finisce
   * fra i mancanti, che al secondo giro direbbero di controllare i sensori. */
  assert.deepEqual([...dopo.mancanti], []);
  runtime.bundle = null;
});

test("i numeri tenuti non si spacciano per freschi oltre la mezz'ora", async () => {
  runtime.bundle = null;
  recorderFinto();
  runtime.bundle = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, ORA_FERMA);
  recorderFinto({ cade: () => true });
  /* Le riprove continuano a cadere: finche' i numeri sono di poco fa si tace,
   * e ogni pacchetto si porta dietro l'ora dell'ultima lettura vera. */
  const fra = (minuti) => new Date(ORA_FERMA.getTime() + minuti * 60000);
  for (const minuti of [5, 10, 20]) {
    runtime.bundle = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, fra(minuti));
    assert.equal(runtime.bundle.senzaNumeri.month, false, `dopo ${minuti} minuti`);
    assert.equal(runtime.bundle.lettoAlle.month, ORA_FERMA.getTime());
  }
  const tardi = Math.ceil(energia.NUMERI_VECCHI_MS / 60000) + 1;
  const vecchio = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, fra(tardi));
  assert.equal(vecchio.senzaNumeri.month, true, "numeri fermi da troppo: si dice");
  assert.match(energia.ragioneDelPacchetto(vecchio, "view-month"), /timeout/);
  /* E appena la domanda torna a rispondere l'avviso se ne va. */
  runtime.bundle = vecchio;
  recorderFinto();
  const tornato = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, fra(tardi + 5));
  assert.equal(tornato.caduta, "");
  assert.equal(tornato.senzaNumeri.month, false);
  assert.equal(tornato.lettoAlle.month, fra(tardi + 5).getTime());
  runtime.bundle = null;
});

test("i numeri di un altro mese sotto l'etichetta di questo si dicono, e si continua a dirlo", async () => {
  runtime.bundle = null;
  recorderFinto();
  const agosto = { year: ORA_FERMA.getFullYear(), month: ORA_FERMA.getMonth() };
  runtime.bundle = await energia.loadAtomicEnergyBundle(agosto, () => {}, ORA_FERMA);
  /* Si passa al mese in corso e la sua domanda cade: sotto restano i kWh di
   * agosto, che non sono i numeri di questa pagina. */
  const giornoIn = (_period, _ids, inizio) => inizio.getTime() < ORA_FERMA.getTime() - 2 * 864e5;
  recorderFinto({ cade: giornoIn });
  const primo = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, ORA_FERMA);
  assert.equal(primo.senzaNumeri.month, true);
  assert.match(energia.ragioneDelPacchetto(primo, "view-month"), /timeout/);
  /* Alla riprova il pacchetto di prima e' gia' «del mese in corso», ma i suoi
   * numeri del mese no: l'avviso non sparisce solo perche' e' passato un giro. */
  runtime.bundle = primo;
  recorderFinto({ cade: giornoIn });
  const secondo = await energia.loadAtomicEnergyBundle(periodoDiOggi(), () => {}, ORA_FERMA);
  assert.equal(secondo.senzaNumeri.month, true);
  assert.match(energia.ragioneDelPacchetto(secondo, "view-month"), /timeout/);
  runtime.bundle = null;
});

test("un pacchetto che non sa dove mancano i numeri lo dice ovunque, com'era", () => {
  const diPrima = { caduta: "Home Assistant response timeout", mancanti: [] };
  assert.equal(energia.laCadutaToccaLaVista(diPrima, "view-month"), true);
  assert.match(energia.ragioneDelPacchetto(diPrima, "view-month"), /timeout/);
  /* Una vista che non si conosce non si zittisce per sbaglio. */
  const nuovo = { ...diPrima, senzaNumeri: { day: false, month: false, year: false } };
  assert.equal(energia.laCadutaToccaLaVista(nuovo, "view-che-non-c-e"), true);
  assert.equal(energia.laCadutaToccaLaVista(nuovo, "view-month"), false);
  /* Le caselle che il Recorder non puo' riempire si dicono comunque. */
  const conMancanti = {
    ...nuovo,
    mancanti: [{ kind: "day", plan: { group: "house", key: "house", entity: "sensor.casa_tot" } }],
  };
  assert.match(energia.ragioneDelPacchetto(conMancanti, "view-month"), /Incomplete Home Assistant/);
});
