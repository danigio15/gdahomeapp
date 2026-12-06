/* «Metti qualcosa che quando si riavvia fa capire quando si e' riavviato.»
 *
 * Il riavvio di un pannello si segue fino in fondo: si spegne, Android si
 * accende, GdAHome si ricollega alla casa, e alla fine «tornato in N s». Qui
 * con un pannello finto che vive in un tempo finto: il riavvio dura i suoi
 * cinquanta secondi, ma nella prova un istante. L'installatore e' quello
 * vero (manda il riavvio e guarda che il pannello vada giu'); finti sono solo
 * adb, il tempo e il ponte che vede entrare i fili. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Pannelli } from "../src/pannelli.js";
import { Installatore } from "../src/installatore-pannelli.js";
import {
  IlRiavvio,
  STIMA_DEL_RIAVVIO,
  stimaDelPannello,
  FERMO,
} from "../src/il-riavvio-del-pannello.js";
import { Ponte } from "../src/ponte.js";

const T0 = 1_700_000_000_000;

/* Il tempo finto: `dorme` lo manda avanti, e lascia girare chi aspetta. */
function tempoFinto() {
  const t = {
    ora: T0,
    adesso: () => t.ora,
    dorme: async (ms) => {
      t.ora += ms;
      await new Promise((fatto) => setImmediate(fatto));
    },
  };
  return t;
}

/* Un pannello che si riavvia davvero, nel tempo finto. I secondi sono
 * dall'arrivo del comando di riavvio:
 *  - `giu`: quando si spegne;
 *  - `adbTorna`: quando ADB risponde di nuovo (dopo l'accensione);
 *  - `android`: quando `sys.boot_completed` e' 1;
 *  - `app`: quando GdAHome Muro rientra nella casa (Infinity: mai).
 * `adbCade: false` e' il pannello il cui ADB non si vede cadere: risponde
 * sempre, e l'uptime riparte da capo. `siVede`: quando nel registro del
 * pannello compare «la plancia si vede» (`null`: il registro non si legge).
 * Ogni comando costa un po' di tempo. */
function pannelloFinto(tempo, opzioni = {}) {
  const {
    giu = 2,
    adbTorna = 14,
    android = 24,
    app = 46,
    adbCade = true,
    accesoDaPrima = 7200,
    siVede = null,
  } = opzioni;
  const comandi = [];
  const fasiViste = [];
  let r = null;
  const s = () => (tempo.ora - T0) / 1000;
  const dalComando = () => (r == null ? -Infinity : s() - r);
  const spento = () => {
    const d = dalComando();
    return adbCade && d >= giu && d < adbTorna;
  };
  const accesoDa = () => {
    const d = dalComando();
    return d >= giu ? d - giu : accesoDaPrima + s();
  };
  const pannello = {
    comandi,
    fasiViste,
    guarda: () => {},
    adb: {
      async connetti() {
        comandi.push("connetti");
        pannello.guarda();
        tempo.ora += spento() ? 1_000 : 100;
        return !spento();
      },
      async provaCollegamento() {
        return { ok: !spento(), causa: "" };
      },
      async stacca() {},
      async shell(_i, comando) {
        comandi.push(comando);
        pannello.guarda();
        tempo.ora += 400;
        if (spento()) throw Object.assign(new Error("device offline"), { causa: "offline" });
        if (/sys\.powerctl reboot|svc power reboot|^reboot$/.test(comando)) {
          if (r == null) r = s();
          return "";
        }
        const d = dalComando();
        const uptime = accesoDa().toFixed(2);
        if (comando.startsWith("cut -d")) return `${uptime}\n`;
        if (comando.startsWith("logcat -d") && comando.includes("la plancia si vede"))
          return siVede == null ? "" : `${d >= siVede ? 1 : 0}\n`;
        if (comando.startsWith("getprop sys.boot_completed"))
          return `${d >= android ? "1" : ""}\n${uptime}\n`;
        return "";
      },
    },
    /* Il ponte: un filo vecchio, rimasto appeso da prima del riavvio, e
     * quello nuovo quando l'app rientra. */
    collegamenti: () => {
      pannello.guarda();
      const fili = [{ da: "192.168.1.50", daCasa: true, entratoIl: T0 - 3_600_000 }];
      if (r != null && dalComando() >= app)
        fili.push({ da: "192.168.1.50", daCasa: true, entratoIl: T0 + (r + app) * 1000 });
      return fili;
    },
    /* L'ora vera (finta) in cui l'app e' rientrata, e quella del comando. */
    quandoRientra: () => T0 + (r + app) * 1000,
    quandoComando: () => T0 + r * 1000,
  };
  return pannello;
}

function banco(opzioni = {}) {
  const dir = mkdtempSync(join(tmpdir(), "riavvio-"));
  const tempo = tempoFinto();
  const finto = pannelloFinto(tempo, opzioni);
  const installatore = new Installatore({ adb: finto.adb, cartellaDeiPezzi: tmpdir() });
  installatore.pausaDelRiavvio = 1;
  const pannelli = new Pannelli({
    cartella: dir,
    adb: finto.adb,
    installatore,
    adesso: tempo.adesso,
    dorme: tempo.dorme,
    collegamenti: finto.collegamenti,
  });
  pannelli.archivio.dati.pannelli.push({
    id: "pm_cucina",
    nome: "Cucina",
    indirizzo: "192.168.1.50",
    stato: "pronto",
    dispositivo: "dm_cucina",
  });
  finto.guarda = () => {
    const f = pannelli.lavori.get("pm_cucina")?.seguito?.fase;
    if (f && finto.fasiViste.at(-1) !== f) finto.fasiViste.push(f);
  };
  return { dir, tempo, finto, pannelli, fine: () => rmSync(dir, { recursive: true, force: true }) };
}

async function riavviaEAspetta(pannelli, id = "pm_cucina") {
  const risposta = await pannelli.azione(id, "riavvia");
  return { risposta, vista: await risposta.finito };
}

test("tornato quando la plancia si vede, non quando l'app ritrova la casa", async () => {
  /* «Dice che si e' riavviato, invece il pannello aveva ancora la barra in
   * caricamento: dopo altri 10 secondi si e' avviato.» L'app rientra a 46 s,
   * la plancia si vede a 56. */
  const b = banco({ app: 46, siVede: 56 });
  try {
    const { vista } = await riavviaEAspetta(b.pannelli);
    assert.equal(vista.fase, "tornato");
    const rientro = Math.round((b.finto.quandoRientra() - T0) / 1000);
    const si = Math.round((b.finto.quandoComando() - T0) / 1000) + 56;
    assert.ok(vista.durate.tornato > rientro, `${vista.durate.tornato} <= ${rientro}`);
    assert.ok(
      vista.durate.tornato >= si && vista.durate.tornato <= si + 4,
      `tornato ${vista.durate.tornato}, la plancia a ${si}`,
    );
  } finally {
    b.fine();
  }
});

test("il riavvio si segue: si spegne, Android si accende, GdAHome si apre, e quanto ci ha messo", async () => {
  const b = banco();
  try {
    const { risposta, vista } = await riavviaEAspetta(b.pannelli);
    /* Alla console va solo «partito»: il resto lo legge dall'elenco. */
    assert.equal(JSON.stringify(risposta), '{"avviato":true}');
    assert.deepEqual(b.finto.fasiViste, ["spegne", "android", "app"]);
    assert.equal(vista.fase, "tornato");
    assert.equal(vista.come, "spento");
    assert.equal(vista.percento, 100);
    /* Tornato quando il filo nuovo e' entrato, non quando lo si e' guardato. */
    const atteso = Math.round((b.finto.quandoRientra() - T0) / 1000);
    assert.equal(vista.durate.tornato, atteso);
    assert.ok(vista.durate.spento >= 2 && vista.durate.spento < 6, `spento ${vista.durate.spento}`);
    assert.ok(
      vista.durate.android >= 24 && vista.durate.android <= 29,
      `android ${vista.durate.android}`,
    );
    /* Quello che vede la console: i passi fatti, il titolo coi secondi, la
     * barra piena; il lavoro e' finito e resta a schermo un po'. */
    const { pannelli } = await b.pannelli.elenco();
    const lavoro = pannelli[0].lavoro;
    assert.equal(lavoro.finito, true);
    assert.equal(lavoro.errore, "");
    assert.equal(lavoro.titolo, `Il pannello e' tornato in ${atteso} s`);
    assert.deepEqual(
      lavoro.passi.map((p) => p.stato),
      ["fatto", "fatto", "fatto"],
    );
    assert.equal(lavoro.riavvio.fase, "tornato");
    assert.equal(lavoro.riavvio.secondi, atteso);
    assert.equal("seguito" in lavoro, false);
    /* La durata resta sul pannello, per la stima della prossima volta. */
    assert.equal(pannelli[0].ultimoRiavvio.tornato, atteso);
    assert.equal(pannelli[0].acceso, true);
    /* Niente scritture sul pannello e niente raffiche: oltre al riavvio, solo
     * letture, e in Android si guarda al piu' ogni due secondi e mezzo. */
    /* Fuori conto, una volta sola: l'ADB di rete fissato per le accensioni
     * (`tieniApertoLAdb`), che lo Shelly altrimenti chiude (da utente, e se
     * non basta da root: al piu' due righe). */
    const fissa = b.finto.comandi.filter((c) => c.includes("setprop persist.adb.tcp.port 5555"));
    assert.ok(fissa.length <= 2, `${fissa.length}`);
    const scritture = b.finto.comandi.filter(
      (c) =>
        c !== "connetti" &&
        !/^cut -d|^getprop sys\.boot_completed|^logcat -d|reboot|setprop persist\.adb\.tcp\.port 5555/.test(
          c,
        ),
    );
    assert.deepEqual(scritture, []);
    const controlli = b.finto.comandi.filter((c) => c.startsWith("getprop sys.boot_completed"));
    assert.ok(controlli.length <= Math.ceil(vista.durate.android / 2.5) + 1, `${controlli.length}`);
  } finally {
    b.fine();
  }
});

test("ADB che non cade: l'uptime che riparte da capo dice che si e' spento", async () => {
  const b = banco({ adbCade: false });
  try {
    const { vista } = await riavviaEAspetta(b.pannelli);
    assert.equal(vista.come, "ripartito");
    assert.equal(vista.fase, "tornato");
    assert.deepEqual(b.finto.fasiViste, ["spegne", "android", "app"]);
    const seguito = b.pannelli.lavori.get("pm_cucina").seguito;
    /* L'accensione si sa dall'uptime: e' quando il pannello si e' spento. */
    assert.ok(Math.abs(seguito.accesoIl - (b.finto.quandoComando() + 2_000)) < 1_000);
    assert.equal(vista.durate.tornato, Math.round((b.finto.quandoRientra() - T0) / 1000));
  } finally {
    b.fine();
  }
});

test("Android che non torna: dopo tre minuti si ferma e dice cosa guardare", async () => {
  const b = banco({ adbTorna: Infinity });
  try {
    const { vista } = await riavviaEAspetta(b.pannelli);
    assert.equal(vista.fase, "fermo");
    assert.equal(vista.ferma, "android");
    assert.match(vista.errore, /Android non risponde ancora/);
    assert.match(vista.errore, /acceso/);
    /* Tre minuti dalla fase, non di piu'. */
    assert.ok(vista.secondi >= 180 && vista.secondi < 200, `${vista.secondi} s`);
    assert.ok(vista.percento > 0 && vista.percento < 60);
    const lavoro = b.pannelli.lavori.get("pm_cucina");
    assert.equal(lavoro.finito, true);
    assert.equal(lavoro.errore, FERMO.android);
    assert.deepEqual(
      lavoro.passi.map((p) => p.stato),
      ["fatto", "male", "dopo"],
    );
    /* Un controllo ogni due secondi e mezzo, piu' il tempo di un `connect`
     * che non risponde: mai una raffica. */
    const prove = b.finto.comandi.filter((c) => c === "connetti").length;
    assert.ok(prove <= 180 / 2.5 + 2, `${prove} prove`);
    /* La console non resta bloccata: un riavvio nuovo parte. */
    const di_nuovo = await b.pannelli.azione("pm_cucina", "riavvia");
    assert.deepEqual({ ...di_nuovo }, { avviato: true });
  } finally {
    b.fine();
  }
});

test("GdAHome che non si ricollega: dopo tre minuti si ferma; il filo di prima non conta", async () => {
  const b = banco({ app: Infinity });
  try {
    const { vista } = await riavviaEAspetta(b.pannelli);
    assert.equal(vista.fase, "fermo");
    assert.equal(vista.ferma, "app");
    assert.match(vista.errore, /non si e' ricollegato alla casa/);
    assert.ok(vista.durate.android > 0);
    assert.equal(vista.durate.tornato, null);
    const lavoro = b.pannelli.lavori.get("pm_cucina");
    assert.deepEqual(
      lavoro.passi.map((p) => p.stato),
      ["fatto", "fatto", "male"],
    );
    assert.equal(b.pannelli.archivio.dati.pannelli[0].ultimoRiavvio, undefined);
  } finally {
    b.fine();
  }
});

test("due «Riavvia» di fila: un riavvio solo", async () => {
  const b = banco();
  try {
    const primo = b.pannelli.azione("pm_cucina", "riavvia");
    const secondo = b.pannelli.azione("pm_cucina", "riavvia");
    const [uno, due] = await Promise.all([primo, secondo]);
    assert.deepEqual({ ...uno }, { avviato: true });
    assert.deepEqual({ ...due }, { avviato: true, gia: true });
    await uno.finito;
    assert.equal(b.finto.comandi.filter((c) => /sys\.powerctl reboot/.test(c)).length, 1);
    /* Mentre sul pannello c'e' un altro lavoro, il riavvio aspetta. */
    b.pannelli._lavoro("pm_cucina", "Aggiornamento…", ["App GdAHome Muro"]);
    await assert.rejects(b.pannelli.azione("pm_cucina", "riavvia"), /lavoro in corso/);
  } finally {
    b.fine();
  }
});

test("la stima e' quella del pannello: l'ultima volta che si e' riavviato", async () => {
  const b = banco();
  try {
    const { vista: primo } = await riavviaEAspetta(b.pannelli);
    assert.equal(primo.stimaDelPannello, false);
    assert.equal(primo.stima.tornato, STIMA_DEL_RIAVVIO.tornato);
    /* La seconda volta la barra va coi tempi suoi. */
    b.tempo.ora += 60_000;
    const secondo = await b.pannelli.azione("pm_cucina", "riavvia");
    const vista = (await b.pannelli.elenco()).pannelli[0].lavoro.riavvio;
    assert.equal(vista.stimaDelPannello, true);
    assert.equal(vista.stima.tornato, primo.durate.tornato);
    assert.equal(vista.stima.android, primo.durate.android);
    await secondo.finito;
    /* E resta dopo un riavvio dell'add-on. */
    const dopo = new Pannelli({ cartella: b.dir, adb: b.finto.adb, installatore: {} });
    assert.equal(dopo._trova("pm_cucina").ultimoRiavvio.tornato > 0, true);
    assert.equal(stimaDelPannello(dopo._trova("pm_cucina")).suoi, true);
  } finally {
    b.fine();
  }
});

test("la barra avanza col tempo e non passa il confine della fase che non e' arrivata", () => {
  const t = tempoFinto();
  const r = new IlRiavvio({ adesso: t.adesso });
  const confini = r.vista().confini;
  assert.equal(confini[0], 0);
  assert.equal(confini[3], 100);
  assert.ok(confini[1] < confini[2]);
  const viste = [];
  for (let s = 0; s <= 10; s += 1) {
    viste.push(r.vista().percento);
    t.ora += 1_000;
  }
  /* Ferma sotto il confine di «Si spegne» anche dopo dieci secondi. */
  assert.ok(viste.every((p, i) => i === 0 || p >= viste[i - 1]));
  assert.ok(viste.at(-1) < confini[1]);
  r.spento({ come: "spento" });
  assert.ok(r.vista().percento >= confini[1]);
  /* A meta' di Android la barra e' a meta' strada, verso il 50%. */
  t.ora += ((STIMA_DEL_RIAVVIO.android - STIMA_DEL_RIAVVIO.spento) / 2) * 1000;
  const aMeta = r.vista().percento;
  assert.ok(aMeta > confini[1] && aMeta < confini[2], `${aMeta}`);
  /* Molto in ritardo: vicino al confine, mai oltre. */
  t.ora += 600_000;
  assert.ok(r.vista().percento < confini[2]);
  assert.ok(r.vista().percento > confini[2] - 5);
  r.android({});
  r.tornato({});
  assert.equal(r.vista().percento, 100);
  assert.equal(r.vista().fase, "tornato");
});

test("la stima di un pannello: la sua se ha senso, se no quella misurata", () => {
  assert.deepEqual(stimaDelPannello({}), { ...STIMA_DEL_RIAVVIO, suoi: false });
  assert.deepEqual(stimaDelPannello({ ultimoRiavvio: { tornato: 9999 } }).suoi, false);
  assert.deepEqual(stimaDelPannello({ ultimoRiavvio: { spento: 4, android: 20, tornato: 41 } }), {
    spento: 4,
    android: 20,
    tornato: 41,
    suoi: true,
  });
  /* Un pezzo che manca si ricava. */
  const s = stimaDelPannello({ ultimoRiavvio: { spento: null, android: null, tornato: 60 } });
  assert.ok(s.spento > 0 && s.spento < s.android && s.android < 60);
});

test("il riavvio dell'installazione ha la stessa barra, dentro il suo passo", async () => {
  const dir = mkdtempSync(join(tmpdir(), "riavvio-inst-"));
  const tempo = tempoFinto();
  const viste = [];
  try {
    let pannelli;
    const installatore = {
      async installa({ avanti, segui }) {
        for (let i = 0; i < 4; i += 1) avanti({ passo: i });
        avanti({ passo: 4, dettaglio: "Il pannello si riavvia…", percento: 5 });
        segui("spegne");
        tempo.ora += 3_000;
        segui("spento", { come: "spento" });
        tempo.ora += 21_000;
        viste.push((await pannelli.elenco()).pannelli[0].lavoro.riavvio);
        segui("android");
        tempo.ora += 23_000;
        segui("tornato");
        viste.push((await pannelli.elenco()).pannelli[0].lavoro.riavvio);
        return { os: "2.0.0", app: "1.19.74", modello: "120", dispositivo: "dm_x" };
      },
    };
    pannelli = new Pannelli({
      cartella: dir,
      adb: pannelloFinto(tempo).adb,
      installatore,
      adesso: tempo.adesso,
      dorme: tempo.dorme,
    });
    const { id } = await pannelli.installa({ indirizzo: "192.168.1.51", nome: "Ingresso" });
    for (let i = 0; i < 50 && viste.length < 2; i += 1)
      await new Promise((fatto) => setImmediate(fatto));
    assert.equal(viste.length, 2);
    assert.equal(viste[0].passo, 4);
    assert.equal(viste[0].fase, "android");
    assert.equal(viste[1].fase, "tornato");
    assert.deepEqual(viste[1].durate, { spento: 3, android: 24, tornato: 47 });
    /* Il riavvio dell'installazione non fa da stima: e' il primo avvio. */
    assert.equal(pannelli._trova(id).ultimoRiavvio, undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("il ponte dice quando e' entrato ogni filo di un dispositivo", () => {
  const ponte = new Ponte({ casa: {}, dispositivi: {}, registro: null });
  ponte.collegamenti.add({
    dispositivo: { id: "dm_1" },
    da: "192.168.1.50",
    daCasa: true,
    vistoIl: Date.now(),
    entratoIl: 1234,
  });
  assert.equal(ponte.comeECollegato("dm_1")[0].entratoIl, 1234);
  assert.deepEqual(ponte.comeECollegato("dm_2"), []);
});

/* «Il problema e' che ora non va nulla da add-on, quindi devi cercare di
 * riaprire la connessione anche da add-on.» Lo Shelly chiude l'ADB di rete
 * quando si riaccende: la prima volta che il pannello risponde, l'add-on
 * fissa il porto fra le proprieta' che restano, una volta per indirizzo. */
test("l'ADB di rete si fissa per le accensioni, una volta per pannello", async () => {
  const { Installatore } = await import("../src/installatore-pannelli.js");
  const comandi = [];
  let risposta = "5555";
  /* `daRoot`: quello che risponde lo stesso comando dato da root. */
  let daRoot = null;
  const adb = {
    provaCollegamento: async () => ({ ok: true }),
    shell: async (indirizzo, comando, { root = false } = {}) => {
      comandi.push(`${indirizzo} ${root ? "[root] " : ""}${comando}`);
      return `${root && daRoot != null ? daRoot : risposta}\n`;
    },
  };
  const inst = new Installatore({ adb });
  assert.equal(await inst._nonSiCollega("10.0.0.79"), "");
  assert.equal(await inst._nonSiCollega("10.0.0.79"), "");
  assert.equal(comandi.length, 1);
  assert.match(comandi[0], /^10\.0\.0\.79 .*settings put global adb_enabled 1/);
  assert.match(
    comandi[0],
    /setprop persist\.adb\.tcp\.port 5555; getprop persist\.adb\.tcp\.port$/,
  );
  /* Se il sistema non lo lascia scrivere (ne' da utente ne' da root), si
   * riprova la volta dopo: due righe per volta. */
  risposta = "";
  assert.equal(await inst._nonSiCollega("10.0.0.80"), "");
  assert.equal(await inst._nonSiCollega("10.0.0.80"), "");
  assert.equal(comandi.filter((c) => c.startsWith("10.0.0.80")).length, 4);
  /* «Se si riavvia il pannello l'adb si richiude»: da utente non si puo',
   * da root si'. Allora resta fissato, e non si chiede piu'. */
  daRoot = "5555";
  assert.equal(await inst._nonSiCollega("10.0.0.82"), "");
  assert.equal(await inst._nonSiCollega("10.0.0.82"), "");
  const all82 = comandi.filter((c) => c.startsWith("10.0.0.82"));
  assert.equal(all82.length, 2);
  assert.match(all82[1], /^10\.0\.0\.82 \[root\] settings put global adb_enabled 1/);
  daRoot = null;
  /* E se lo shell non risponde, il collegamento resta buono. */
  adb.shell = async () => {
    throw new Error("chiuso");
  };
  assert.equal(await inst._nonSiCollega("10.0.0.81"), "");
});
