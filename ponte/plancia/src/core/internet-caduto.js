/* Quando cade internet, la casa riavvia la rete da sola.
 *
 * «Quando c'è una disconnessione internet devi riavviare tutta una serie di
 * dispositivi e mettere un ciclo che se il modem principale non si è
 * riavviato oppure non si è riacceso lo devi riaccendere.»
 *
 * Chi lo chiede ha il modem, il router, i ripetitori, magari il NAS su prese
 * comandate, e quando internet si pianta fa quello che fanno tutti: stacca e
 * riattacca. Qui lo fa la casa, e ci si ferma su due paure precise:
 *
 *  - **il modem che non si riaccende**: la presa del modem e' spesso in Wi-Fi,
 *    e col modem spento la presa non sente piu' niente. Dopo la riaccensione
 *    si guarda lo stato della presa, e finche' non dice «on» le si ridice di
 *    accendersi: ogni mezzo minuto per i primi dieci minuti, poi ogni cinque,
 *    senza arrendersi mai. Un modem lasciato spento e' peggio di internet
 *    caduto;
 *  - **il modem che non si e' spento**: la presa che non ha preso il comando
 *    resta «on», e riaccenderla dopo trenta secondi non ha riavviato niente.
 *    Se a fine attesa non la si e' mai vista spenta, le si ridice di spegnersi
 *    e l'attesa ricomincia (al piu' due volte).
 *
 * Poi, col modem acceso, si aspetta internet. Se non torna, si riprova a
 * spegnere e riaccendere il solo modem, fino al numero di tentativi scelto;
 * finiti quelli ci si ferma — un guasto della linea non si ripara staccando la
 * corrente — e si riprova un giro intero dopo un'ora. Internet che torna, a
 * qualunque punto, chiude tutto.
 *
 * Questo file decide e basta: niente orologi, niente Home Assistant. Lo
 * importano la plancia, per raccontare le regole, e il ponte
 * (`ponte/src/internet-caduto.js`) per eseguirle ogni quindici secondi —
 * anche a pagine chiuse, perche' quando internet cade nessuno ha la plancia
 * aperta da fuori.
 */

export const CHIAVE_INTERNET_CADUTO = "cd_internet_caduto";

/* La casella del Mini PC che dice se c'e' internet: la stessa che la pagina
 * legge per la pastiglia in cima (`sections/minipc-showcase-section.js`). */
export const CASELLA_DI_RETE = "dm.server_raggiungibilita_google";
export const CASELLE_VECCHIE = Object.freeze([
  "dm.server_stato_internet",
  "dm.server_ping_internet",
  "dm.server_internet_lavanderia",
]);
export const CASELLE_DI_RETE = Object.freeze([CASELLA_DI_RETE, ...CASELLE_VECCHIE]);

export const SECONDO = 1000;
export const MINUTO = 60 * SECONDO;
export const ORA = 60 * MINUTO;

/* Le scelte della scheda: poche, e tutte ragionevoli. */
export const SCELTE = Object.freeze({
  attesa: Object.freeze([1, 2, 3, 5, 10, 15, 30]),
  spento: Object.freeze([10, 15, 30, 60, 120]),
  prova: Object.freeze([3, 5, 10, 15]),
  tentativi: Object.freeze([1, 2, 3, 4, 5]),
});

export const IMPOSTAZIONI_DI_SERIE = Object.freeze({
  attiva: false,
  modem: "",
  dispositivi: Object.freeze([]),
  /* Minuti senza internet prima di toccare qualcosa: un minuto di buco lo fa
   * anche una linea sana. */
  attesa: 3,
  /* Secondi a corrente staccata: trenta bastano a un modem per svuotarsi. */
  spento: 30,
  /* Minuti, col modem riacceso, per vedere tornare internet: la sincronia
   * di una linea in fibra o in rame ci mette qualche minuto. */
  prova: 5,
  /* Quante volte si spegne e riaccende il modem per lo stesso buco. */
  tentativi: 3,
});

/* Il nome che ognuno da' alle sue cose: «Router», «Ripetitore del piano di
 * sopra». Corto, perche' sta in una tessera. */
export const NOME_MAX = 40;

/* «Crea qualcosa a stella con immagini e tipologia del dispositivo, tipo se è
 * un modem, uno switch o un AP.» Ogni dispositivo ha un tipo, e dal tipo
 * viene il disegno. Di solito si capisce dal nome — «Switch dello studio» —
 * e chi vuole lo sceglie a mano. */
export const TIPI_DI_DISPOSITIVO = Object.freeze([
  "modem",
  "router",
  "switch",
  "ap",
  "ripetitore",
  "nas",
  "altro",
]);

const INDIZI = Object.freeze([
  ["modem", /modem|\bont\b|fibra|\bdsl\b/],
  ["router", /router|gateway|firewall/],
  ["ap", /access[ _-]?point|\bap\b|antenna|wi[ _-]?fi/],
  ["ripetitore", /ripetitore|repeater|extender|mesh/],
  ["nas", /\bnas\b|synology|qnap/],
  ["switch", /switch/],
]);

/** Il tipo che si legge in un nome: «Switch della mansarda» e' uno switch. Si guarda
 * il nome, non il dominio: `switch.presa_nas` e' la presa di un NAS. */
export function tipoIndovinato(...parole) {
  for (const parola of parole) {
    const detto = pulito(parola)
      .toLowerCase()
      .replace(/^[a-z_]+\./, "")
      .replace(/_/g, " ");
    if (!detto) continue;
    for (const [tipo, indizio] of INDIZI) if (indizio.test(detto)) return tipo;
  }
  return "altro";
}

/* «Possiamo aggiungere anche eventuali diramazioni della rete, cioè se su uno
 * switch c'è un AP, con l'IP dell'AP e se è connesso o meno.» Una diramazione
 * e' una cosa che sta dietro a un'altra: la casa non la riavvia, la mostra.
 * Ha un nome, un tipo, a cosa e' collegata (`sotto`: vuoto e' il modem, se no
 * un dispositivo da riavviare o un'altra diramazione), il suo indirizzo e,
 * se c'e', l'entita' che dice se risponde. */
export const RAMI_MAX = 12;
const RAMO = /^ramo_[a-z0-9]{1,12}$/;
/* Un indirizzo: IPv4, IPv6 o un nome di rete. Si mostra soltanto. */
const INDIRIZZO = /^[0-9a-z][0-9a-z.:-]{0,44}$/i;
export const buonIndirizzo = (valore) => INDIRIZZO.test(pulito(valore));
export const buonRamo = (id) => RAMO.test(pulito(id));
/* Chi dice se una diramazione e' connessa: un sensore di ping, la presenza
 * che il router tiene dei suoi dispositivi, o un sensore qualunque. */
export const DOMINI_DELLA_CONNESSIONE = Object.freeze([
  "binary_sensor",
  "device_tracker",
  "sensor",
  "switch",
]);
export const buonaConnessione = (id) =>
  ENTITA.test(pulito(id)) && DOMINI_DELLA_CONNESSIONE.includes(dominio(id));

/* Dove l'entita' di un dispositivo tiene il suo indirizzo, quando lo tiene. */
const ATTRIBUTI_DELL_INDIRIZZO = Object.freeze(["ip", "ip_address", "ip_addr", "local_ip"]);
export function indirizzoNegliAttributi(attributi) {
  for (const chiave of ATTRIBUTI_DELL_INDIRIZZO) {
    const valore = pulito(attributi?.[chiave]);
    if (buonIndirizzo(valore)) return valore;
  }
  return "";
}

/**
 * Gli indirizzi di cui la casa guarda se rispondono: quelli scritti accanto
 * al modem e ai dispositivi, quelli delle diramazioni e, per le diramazioni
 * che non ne hanno uno scritto, quello che la loro entita' porta con se'
 * (`attributiDi`). Ognuno una volta sola.
 */
export function indirizziDaGuardare(impostazioni, attributiDi = () => null) {
  const visti = new Set();
  for (const indirizzo of Object.values(impostazioni?.indirizzi || {}))
    if (buonIndirizzo(indirizzo)) visti.add(pulito(indirizzo));
  for (const ramo of impostazioni?.rami || []) {
    const indirizzo =
      pulito(ramo?.ip) || (ramo?.entita ? indirizzoNegliAttributi(attributiDi(ramo.entita)) : "");
    if (buonIndirizzo(indirizzo)) visti.add(indirizzo);
  }
  return [...visti];
}

function ramiPuliti(scritti, modem, dispositivi) {
  const rami = [];
  const visti = new Set();
  for (const voce of Array.isArray(scritti) ? scritti : []) {
    if (!voce || typeof voce !== "object" || Array.isArray(voce)) continue;
    const id = pulito(voce.id);
    if (!buonRamo(id) || visti.has(id)) continue;
    const nome = pulito(voce.nome).replace(/\s+/g, " ").slice(0, NOME_MAX).trim();
    const entita = buonaConnessione(voce.entita) ? pulito(voce.entita) : "";
    const ip = buonIndirizzo(voce.ip) ? pulito(voce.ip) : "";
    /* Una riga senza niente non e' una diramazione. */
    if (!nome && !entita && !ip) continue;
    const tipo = TIPI_DI_DISPOSITIVO.includes(pulito(voce.tipo)) ? pulito(voce.tipo) : "";
    visti.add(id);
    rami.push({ id, nome, tipo, sotto: pulito(voce.sotto), entita, ip });
    if (rami.length >= RAMI_MAX) break;
  }
  /* A cosa e' collegata: al modem (vuoto), a un dispositivo o a un'altra
   * diramazione. Chi indica qualcosa che non c'e' piu' torna sul modem, e
   * cosi' chi si morde la coda: A sotto B sotto A non e' una rete. */
  const genitori = new Map(rami.map((ramo) => [ramo.id, ramo]));
  for (const ramo of rami) {
    if (ramo.sotto === modem || ramo.sotto === ramo.id) ramo.sotto = "";
    if (ramo.sotto && !dispositivi.includes(ramo.sotto) && !genitori.has(ramo.sotto))
      ramo.sotto = "";
  }
  for (const ramo of rami) {
    const strada = new Set([ramo.id]);
    let su = genitori.get(ramo.sotto);
    while (su) {
      if (strada.has(su.id)) {
        ramo.sotto = "";
        break;
      }
      strada.add(su.id);
      su = genitori.get(su.sotto);
    }
  }
  return rami;
}

/* Al piu' quanti dispositivi oltre al modem: una casa non ne ha di piu' fra
 * la porta di casa e internet, e un elenco infinito e' un errore. */
export const DISPOSITIVI_MAX = 12;

/* Il modem che non si riaccende: ogni quanto glielo si ridice. */
export const RIACCENDI_OGNI = 30 * SECONDO;
export const RIACCENDI_POI_OGNI = 5 * MINUTO;
export const RIACCENDI_FITTO_PER = 10 * MINUTO;
/* Il modem che non si spegne: quante volte si ripete lo spegnimento. */
export const RISPEGNI_MAX = 2;
/* Dopo essersi arresi, quando si riprova da capo. */
export const RIPROVA_DOPO_RESA = ORA;
/* Quanto a lungo l'esito dell'ultima volta si racconta. */
export const ESITO_VALE = 7 * 24 * ORA;

/* Si comandano le prese (`switch`), che si spengono e si riaccendono, e i
 * pulsanti (`button`), che si premono: il «Riavvia» del router o del NAS. Il
 * modem sta su una presa: e' l'unico modo di essere sicuri che si spenga. */
const ENTITA = /^[a-z_]+\.[a-z0-9_]+$/;
export const DOMINI_DEI_DISPOSITIVI = Object.freeze(["switch", "button"]);
export const DOMINI_DEL_MODEM = Object.freeze(["switch"]);

const pulito = (valore) => (typeof valore === "string" ? valore.trim() : "");
const dominio = (id) => pulito(id).split(".")[0];

function leggiJson(dato) {
  if (typeof dato !== "string") return dato;
  try {
    return JSON.parse(dato);
  } catch (_errore) {
    return null;
  }
}

const unaDelle = (valore, scelte, ripiego) => {
  const numero = Number(valore);
  return scelte.includes(numero) ? numero : ripiego;
};

export const buonModem = (id) => ENTITA.test(pulito(id)) && DOMINI_DEL_MODEM.includes(dominio(id));
export const buonDispositivo = (id) =>
  ENTITA.test(pulito(id)) && DOMINI_DEI_DISPOSITIVI.includes(dominio(id));

/** Le impostazioni come la casa le usa, qualunque cosa ci sia scritto. */
export function impostazioniPulite(dato) {
  const letto = leggiJson(dato);
  const d = letto && typeof letto === "object" && !Array.isArray(letto) ? letto : {};
  const modem = buonModem(d.modem) ? pulito(d.modem) : "";
  const visti = new Set(modem ? [modem] : []);
  const dispositivi = [];
  for (const id of Array.isArray(d.dispositivi) ? d.dispositivi : []) {
    const scritto = pulito(id);
    if (!buonDispositivo(scritto) || visti.has(scritto)) continue;
    visti.add(scritto);
    dispositivi.push(scritto);
    if (dispositivi.length >= DISPOSITIVI_MAX) break;
  }
  /* «Devi mettere i nomi non entità»: ogni dispositivo ha il nome che gli da'
   * chi abita la casa. Si tengono solo quelli di cio' che c'e' ancora: tolto
   * il dispositivo, il suo nome non resta in giro. Al ponte non servono. */
  const scritti = d.nomi && typeof d.nomi === "object" && !Array.isArray(d.nomi) ? d.nomi : {};
  const nomi = {};
  for (const id of [modem, ...dispositivi]) {
    const nome = pulito(scritti[id]).replace(/\s+/g, " ").slice(0, NOME_MAX).trim();
    if (id && nome) nomi[id] = nome;
  }
  /* Il tipo scelto a mano; chi non l'ha scelto se lo fa indovinare dal nome. */
  const scelti = d.tipi && typeof d.tipi === "object" && !Array.isArray(d.tipi) ? d.tipi : {};
  const tipi = {};
  for (const id of dispositivi) {
    const tipo = pulito(scelti[id]);
    if (TIPI_DI_DISPOSITIVO.includes(tipo)) tipi[id] = tipo;
  }
  /* «E mettere che IP agli switch»: l'indirizzo di ogni dispositivo, scritto
   * a mano. La presa che lo comanda non lo sa: il suo indirizzo e' il suo. */
  const dati =
    d.indirizzi && typeof d.indirizzi === "object" && !Array.isArray(d.indirizzi)
      ? d.indirizzi
      : {};
  const indirizzi = {};
  for (const id of [modem, ...dispositivi]) {
    if (id && buonIndirizzo(dati[id])) indirizzi[id] = pulito(dati[id]);
  }
  return {
    attiva: d.attiva === true,
    modem,
    dispositivi,
    nomi,
    tipi,
    indirizzi,
    rami: ramiPuliti(d.rami, modem, dispositivi),
    attesa: unaDelle(d.attesa, SCELTE.attesa, IMPOSTAZIONI_DI_SERIE.attesa),
    spento: unaDelle(d.spento, SCELTE.spento, IMPOSTAZIONI_DI_SERIE.spento),
    prova: unaDelle(d.prova, SCELTE.prova, IMPOSTAZIONI_DI_SERIE.prova),
    tentativi: unaDelle(d.tentativi, SCELTE.tentativi, IMPOSTAZIONI_DI_SERIE.tentativi),
  };
}

/** Se le impostazioni bastano a fare qualcosa: serve almeno il modem. */
export const siPuoFare = (impostazioni) => Boolean(impostazioni?.attiva && impostazioni?.modem);

/* ── c'e' internet ─────────────────────────────────────────────────────── */

const CONNESSO = new Set([
  "on",
  "connected",
  "connesso",
  "online",
  "up",
  "ok",
  "true",
  "home",
  "1",
]);
const SCONNESSO = new Set([
  "off",
  "disconnected",
  "non connesso",
  "offline",
  "down",
  "false",
  "not_home",
  "0",
]);

/**
 * Se c'e' internet, secondo lo stato di un'entita'. `true`, `false`, oppure
 * `null` — «non lo dice», che e' diverso da «no»: su un `null` la casa non
 * stacca niente.
 */
export function letturaDellaRete(stato) {
  const grezzo = pulito(stato == null ? "" : String(stato)).toLowerCase();
  if (!grezzo || grezzo === "unavailable" || grezzo === "unknown") return null;
  if (CONNESSO.has(grezzo)) return true;
  if (SCONNESSO.has(grezzo)) return false;
  /* L'integrazione Ping come sensore dice i millisecondi del giro: un tempo
   * di andata e ritorno vuol dire che qualcuno ha risposto. */
  const numero = Number(grezzo.replace(",", "."));
  return Number.isFinite(numero) ? true : null;
}

/** L'entita' che dice se c'e' internet: la prima casella compilata. */
export function sensoreDellaRete(risolvi) {
  for (const casella of CASELLE_DI_RETE) {
    const id = pulito(risolvi?.(casella));
    if (ENTITA.test(id)) return id;
  }
  return "";
}

/* ── la memoria ────────────────────────────────────────────────────────── */

export const FASI = Object.freeze(["calma", "spento", "riacceso", "resa"]);

const istante = (valore) => {
  const numero = Number(valore);
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
};
const conta = (valore) => {
  const numero = Math.round(Number(valore));
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
};

/** La memoria della casa, letta dal disco: quello che non torna si scarta. */
export function memoriaPulita(dato) {
  const d = dato && typeof dato === "object" && !Array.isArray(dato) ? dato : {};
  const fase = FASI.includes(d.fase) ? d.fase : "calma";
  const esito =
    d.esito && typeof d.esito === "object" && istante(d.esito.alle)
      ? {
          alle: istante(d.esito.alle),
          tornato: d.esito.tornato === true,
          caduto: istante(d.esito.caduto),
          giri: conta(d.esito.giri),
          riaccensioni: conta(d.esito.riaccensioni),
          aMano: d.esito.aMano === true,
        }
      : null;
  return {
    fase,
    /* Da quando internet manca, visto da qui. */
    giuDa: istante(d.giuDa),
    /* Da quando si e' nella fase. */
    alle: istante(d.alle),
    /* Quanti giri di spegni-e-riaccendi per questo buco. */
    giri: conta(d.giri),
    /* Il primo giro stacca tutto; i successivi il solo modem. */
    soloModem: d.soloModem === true,
    /* La presa del modem di questo buco: se nel frattempo la scheda la
     * cambia o la toglie, quella spenta si riaccende lo stesso. */
    modem: buonModem(d.modem) ? pulito(d.modem) : "",
    /* Spenti al primo giro, da riaccendere: i dispositivi a presa. */
    spenti: Array.isArray(d.spenti) ? d.spenti.filter(buonDispositivo) : [],
    vistoSpento: d.vistoSpento === true,
    rispegnimenti: conta(d.rispegnimenti),
    /* Da quando il modem e' di nuovo acceso, visto dalla sua presa. */
    accesoDa: istante(d.accesoDa),
    /* L'ultimo «accenditi» mandato al modem, e quanti in tutto. */
    comandoAlle: istante(d.comandoAlle),
    riaccensioni: conta(d.riaccensioni),
    /* Da quando si e' cominciato a ridire al modem di accendersi. */
    riaccendendoDa: istante(d.riaccendendoDa),
    /* Il giro l'ha fatto partire qualcuno col tasto «Riavvia ora», non
     * internet caduto: internet magari c'e' gia', e non basta a chiudere. */
    aMano: d.aMano === true,
    esito,
  };
}

const CALMA = Object.freeze({
  fase: "calma",
  giuDa: 0,
  alle: 0,
  giri: 0,
  soloModem: false,
  modem: "",
  spenti: [],
  vistoSpento: false,
  rispegnimenti: 0,
  accesoDa: 0,
  comandoAlle: 0,
  riaccensioni: 0,
  riaccendendoDa: 0,
  aMano: false,
});

/* ── i comandi ─────────────────────────────────────────────────────────── */

const comando = (servizio, entita) => ({
  domain: servizio === "press" ? "button" : "switch",
  service: servizio,
  entity_id: entita,
});

function spegniTutto(impostazioni) {
  const prese = impostazioni.dispositivi.filter((id) => dominio(id) === "switch");
  const pulsanti = impostazioni.dispositivi.filter((id) => dominio(id) === "button");
  const comandi = [comando("turn_off", [impostazioni.modem, ...prese])];
  if (pulsanti.length) comandi.push(comando("press", pulsanti));
  return { comandi, spenti: prese };
}

/* ── un giro ───────────────────────────────────────────────────────────── */

/**
 * Cosa fare adesso. `internet`: `true`, `false` o `null` (non si sa);
 * `modem`: lo stato della presa del modem («on», «off», «unavailable», …).
 * Torna i comandi da mandare, la memoria nuova, e il perche' in una parola
 * per il registro.
 */
export function ilGiro({ impostazioni, memoria, internet, modem, adesso }) {
  const imp = impostazioniPulite(impostazioni);
  const m = memoriaPulita(memoria);
  const statoModem = pulito(modem == null ? "" : String(modem)).toLowerCase();
  /* La presa del modem di questo buco, se un buco e' in corso. */
  const modemDelBuco = m.modem || imp.modem;
  const fermo = (perche, prossima = m) => ({ comandi: [], memoria: prossima, perche });

  /* Spenta a meta' strada: quello che si era spento si riaccende, sempre. */
  if (!siPuoFare(imp)) {
    if (m.fase === "calma" && !m.giuDa) return fermo("spenta");
    const prese = [];
    if (m.fase === "spento") prese.push(...m.spenti);
    const ilModem = m.modem || imp.modem;
    if (ilModem && m.fase !== "calma" && (m.fase === "spento" || statoModem !== "on"))
      prese.unshift(ilModem);
    return {
      comandi: prese.length ? [comando("turn_on", prese)] : [],
      memoria: { ...CALMA, esito: m.esito },
      perche: "spenta",
    };
  }

  const tornato = () => ({
    comandi: [],
    memoria: {
      ...CALMA,
      esito: {
        alle: adesso,
        tornato: true,
        caduto: m.giuDa,
        giri: m.giri,
        riaccensioni: m.riaccensioni,
        aMano: m.aMano,
      },
    },
    perche: "tornato",
  });

  /* Il modem che deve stare acceso e non lo e': glielo si ridice, fitto
   * all'inizio e poi piu' rado, senza arrendersi. */
  const ridiAlModem = (perche) => {
    if (statoModem === "on") return null;
    const da = m.riaccendendoDa || m.comandoAlle || adesso;
    const ogni = adesso - da < RIACCENDI_FITTO_PER ? RIACCENDI_OGNI : RIACCENDI_POI_OGNI;
    if (m.comandoAlle && adesso - m.comandoAlle < ogni) return fermo("aspetta-il-modem");
    return {
      comandi: [comando("turn_on", [modemDelBuco])],
      memoria: {
        ...m,
        comandoAlle: adesso,
        riaccensioni: m.riaccensioni + 1,
        riaccendendoDa: da,
        accesoDa: 0,
      },
      perche,
    };
  };

  if (m.fase === "calma") {
    if (internet === true) return m.giuDa ? fermo("c-e", { ...m, giuDa: 0 }) : fermo("c-e");
    if (internet !== false) return fermo("non-si-sa");
    const giuDa = m.giuDa || adesso;
    if (adesso - giuDa < imp.attesa * MINUTO) return fermo("aspetta", { ...m, giuDa });
    const { comandi, spenti } = spegniTutto(imp);
    return {
      comandi,
      memoria: {
        ...CALMA,
        esito: m.esito,
        fase: "spento",
        giuDa,
        alle: adesso,
        giri: 1,
        modem: imp.modem,
        spenti,
        vistoSpento: statoModem === "off",
      },
      perche: "spegne",
    };
  }

  if (m.fase === "spento") {
    const vistoSpento = m.vistoSpento || statoModem === "off";
    if (adesso - m.alle < imp.spento * SECONDO)
      return fermo("spento", vistoSpento === m.vistoSpento ? m : { ...m, vistoSpento });
    /* «Non si e' riavviato»: la presa non si e' mai spenta. */
    if (!vistoSpento && statoModem === "on" && m.rispegnimenti < RISPEGNI_MAX)
      return {
        comandi: [comando("turn_off", [modemDelBuco])],
        memoria: { ...m, alle: adesso, rispegnimenti: m.rispegnimenti + 1 },
        perche: "rispegne",
      };
    return {
      comandi: [comando("turn_on", [modemDelBuco, ...(m.soloModem ? [] : m.spenti)])],
      memoria: {
        ...m,
        fase: "riacceso",
        alle: adesso,
        spenti: [],
        vistoSpento: false,
        rispegnimenti: 0,
        accesoDa: 0,
        comandoAlle: adesso,
        riaccendendoDa: adesso,
      },
      perche: "riaccende",
    };
  }

  /* Il giro fatto partire a mano: internet poteva esserci anche prima, e il
   * sensore puo' non essersi accorto del buco — o non esserci proprio. Si
   * chiude col modem che si e' visto riacceso, a meno che il sensore dica
   * chiaro che internet manca: allora si va avanti come un buco vero. */
  if (m.aMano && internet !== false) {
    if (statoModem !== "on") return ridiAlModem("riaccende-il-modem") || fermo("aspetta-il-modem");
    return tornato();
  }
  if (internet === true) return tornato();

  if (m.fase === "riacceso") {
    /* «Non si e' riacceso»: si ridice, finche' non lo e'. */
    const ridetto = ridiAlModem("riaccende-il-modem");
    if (ridetto) return ridetto;
    const accesoDa = m.accesoDa || adesso;
    const acceso = { ...m, accesoDa, riaccendendoDa: 0 };
    if (adesso - accesoDa < imp.prova * MINUTO) return fermo("aspetta-internet", acceso);
    if (m.giri < imp.tentativi)
      return {
        comandi: [comando("turn_off", [modemDelBuco])],
        memoria: {
          ...acceso,
          fase: "spento",
          alle: adesso,
          giri: m.giri + 1,
          soloModem: true,
          spenti: [],
          vistoSpento: false,
          rispegnimenti: 0,
          accesoDa: 0,
        },
        perche: "riprova",
      };
    return {
      comandi: [],
      memoria: {
        ...acceso,
        fase: "resa",
        alle: adesso,
        esito: {
          alle: adesso,
          tornato: false,
          caduto: m.giuDa,
          giri: m.giri,
          riaccensioni: m.riaccensioni,
          aMano: m.aMano,
        },
      },
      perche: "resa",
    };
  }

  /* Arresi: il modem resta acceso, e dopo un'ora si riprova da capo. */
  const ridetto = ridiAlModem("riaccende-il-modem");
  if (ridetto) return ridetto;
  if (adesso - m.alle < RIPROVA_DOPO_RESA) return fermo("arreso");
  return {
    comandi: [comando("turn_off", [modemDelBuco])],
    memoria: {
      ...m,
      fase: "spento",
      alle: adesso,
      giri: 1,
      soloModem: true,
      spenti: [],
      vistoSpento: false,
      rispegnimenti: 0,
      accesoDa: 0,
    },
    perche: "riprova-da-capo",
  };
}

/* ── il tasto «Riavvia ora» ───────────────────────────────────────────── */

/**
 * «Prevedi un tasto per far partire automazione su riavvio modem.» Lo stesso
 * giro di quando cade internet, partito subito: si spegne tutto, si aspetta
 * il tempo scelto, si riaccende, e il modem si ridice finche' non e' acceso.
 * Si puo' solo con la regola accesa e la casa in calma: un giro gia' in corso
 * non se ne fa partire un altro sopra.
 *
 * Torna i comandi e la memoria nuova, oppure `{ no }` con il perche'.
 */
export function riavvioAMano({ impostazioni, memoria, modem, adesso }) {
  const imp = impostazioniPulite(impostazioni);
  const m = memoriaPulita(memoria);
  if (!siPuoFare(imp)) return { no: "spenta" };
  if (m.fase !== "calma") return { no: "in-corso" };
  const statoModem = pulito(modem == null ? "" : String(modem)).toLowerCase();
  const { comandi, spenti } = spegniTutto(imp);
  return {
    comandi,
    memoria: {
      ...CALMA,
      esito: m.esito,
      fase: "spento",
      giuDa: adesso,
      alle: adesso,
      giri: 1,
      modem: imp.modem,
      spenti,
      vistoSpento: statoModem === "off",
      aMano: true,
    },
    perche: "a-mano",
  };
}
