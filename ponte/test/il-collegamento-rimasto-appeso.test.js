/* «Riavvia» fermo al primo passo su «Il pannello non risponde», col pannello
 * acceso e collegato alla casa.
 *
 * Provato col vero adb 34 e un pannello finto: il server di adb tiene d'occhio
 * i pannelli collegati con un colpetto al secondo, e dopo una decina di
 * secondi senza risposta (il Wi-Fi che si pianta un attimo) li segna
 * «offline» e riprova per conto suo, coi suoi tempi — fino a mezzo minuto
 * dopo che il pannello e' tornato. Intanto a `adb connect` risponde «already
 * connected», e `get-state` dice «offline»: `connetti` tornava `false`, e
 * tutto quello che comincia collegandosi diceva «non risponde».
 *
 * Qui lo stesso, con un `spawn` finto che fa il server di adb. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Adb } from "../src/adb.js";

/* Un adb finto che risponde secondo il comando (`connect`, `get-state`,
 * `disconnect`, `exec-out`…): `risposta(argomenti)` torna { fuori, errore,
 * codice }. Ricorda i comandi chiesti. */
function serverFinto(risposta) {
  const chiesti = [];
  const avvia = (_programma, argomenti) => {
    const comando = argomenti[0] === "-s" ? argomenti[2] : argomenti[0];
    chiesti.push(comando);
    const { fuori = "", errore = "", codice = 0 } = risposta(comando, argomenti) ?? {};
    const p = new EventEmitter();
    p.stdout = new EventEmitter();
    p.stderr = new EventEmitter();
    p.stdin = { end() {}, on() {} };
    p.kill = () => {};
    queueMicrotask(() => {
      if (fuori) p.stdout.emit("data", Buffer.from(fuori));
      if (errore) p.stderr.emit("data", Buffer.from(errore));
      p.emit("close", codice);
    });
    return p;
  };
  return { avvia, chiesti };
}

test("«already connected» ma «offline»: si stacca, ci si ricollega da capo, e il pannello c'e'", async () => {
  /* Finche' nessuno lo stacca il collegamento vecchio resta appeso. */
  let appeso = true;
  const { avvia, chiesti } = serverFinto((comando) => {
    if (comando === "connect")
      return appeso
        ? { fuori: "already connected to 192.168.1.40:5555" }
        : { fuori: "connected to 192.168.1.40:5555" };
    if (comando === "get-state")
      return appeso ? { errore: "error: device offline", codice: 1 } : { fuori: "device" };
    if (comando === "disconnect") {
      appeso = false;
      return { fuori: "disconnected 192.168.1.40:5555" };
    }
    return {};
  });
  const adb = new Adb({ avvia, chiave: null });
  /* Le pause fra uno sguardo e l'altro, corte per la prova. */
  adb._statoDopoIlCollegamento = async (dev) => adb.stato(dev);
  assert.deepEqual(await adb.provaCollegamento("192.168.1.40"), { ok: true, causa: "" });
  assert.equal(await adb.connetti("192.168.1.40"), true);
  assert.deepEqual(chiesti.slice(0, 5), [
    "connect",
    "get-state",
    "disconnect",
    "connect",
    "get-state",
  ]);
});

test("staccato e ricollegato, il pannello non c'e' davvero: lo si dice per quello che e', e ci si prova una volta sola", async () => {
  let staccati = 0;
  let collegato = true;
  const { avvia } = serverFinto((comando) => {
    if (comando === "connect")
      return collegato
        ? { fuori: "already connected to 192.168.1.41:5555" }
        : { fuori: "failed to connect to '192.168.1.41:5555': Connection timed out" };
    if (comando === "get-state")
      return collegato
        ? { errore: "error: device offline", codice: 1 }
        : { errore: "error: device '192.168.1.41:5555' not found", codice: 1 };
    if (comando === "disconnect") {
      staccati += 1;
      collegato = false;
    }
    return {};
  });
  const adb = new Adb({ avvia, chiave: null });
  adb._statoDopoIlCollegamento = async (dev) => adb.stato(dev);
  /* Non «aspetta il Consenti» (era quello che si diceva di un «offline»):
   * a quell'indirizzo adesso non risponde nessuno. */
  assert.deepEqual(await adb.provaCollegamento("192.168.1.41"), {
    ok: false,
    causa: "irraggiungibile",
  });
  assert.equal(staccati, 1);
});

test("il server di adb lo sta riprendendo e non lo lascia staccare: chi ha pazienza lo aspetta, chi non ne ha sa perche'", async () => {
  /* Col vero adb 34: «disconnected», ma il pannello resta in elenco
   * «offline» e `connect` dice ancora «already connected», finche' il server
   * non lo riprende lui (fino a un minuto dopo che e' tornato). */
  let sguardi = 0;
  let staccati = 0;
  const { avvia } = serverFinto((comando) => {
    if (comando === "connect") return { fuori: "already connected to 192.168.1.47:5555" };
    if (comando === "disconnect") {
      staccati += 1;
      return { fuori: "disconnected 192.168.1.47:5555" };
    }
    if (comando === "get-state") {
      sguardi += 1;
      /* Ripreso al quinto sguardo. */
      return sguardi >= 5 ? { fuori: "device" } : { errore: "error: device offline", codice: 1 };
    }
    return {};
  });
  const adb = new Adb({ avvia, chiave: null });
  adb._statoDopoIlCollegamento = async (dev) => adb.stato(dev);
  /* Senza pazienza: non c'e', e non e' «aspetta il Consenti». */
  assert.deepEqual(await adb.provaCollegamento("192.168.1.47"), { ok: false, causa: "offline" });
  assert.equal(staccati, 1);
  /* Con un po' di pazienza (qui pochi millisecondi a sguardo) torna. */
  assert.deepEqual(await adb.provaCollegamento("192.168.1.47", { pazienza: 20 }), {
    ok: true,
    causa: "",
  });
  assert.equal(await adb.connetti("192.168.1.47", { pazienza: 20 }), true);
});

test("un pannello che aspetta il «Consenti» non si stacca: l'avviso deve restare sullo schermo", async () => {
  const { avvia, chiesti } = serverFinto((comando) => {
    if (comando === "connect") return { fuori: "already connected to 192.168.1.42:5555" };
    if (comando === "get-state") return { errore: "error: device unauthorized.", codice: 1 };
    return {};
  });
  const adb = new Adb({ avvia, chiave: null });
  assert.deepEqual(await adb.provaCollegamento("192.168.1.42"), {
    ok: false,
    causa: "non_autorizzato",
  });
  assert.ok(!chiesti.includes("disconnect"));
});

test("«device … not found» a meta' lavoro (un altro lo ha staccato): ci si ricollega e il comando si rifa'", async () => {
  /* La fine di un'analisi, o una ricerca in rete, staccano il pannello: il
   * comando dopo di un altro lavoro trovava «device not found», che passava
   * per «file che manca». Non e' partito: rifarlo non lo fa due volte. */
  let collegato = false;
  const { avvia, chiesti } = serverFinto((comando) => {
    if (comando === "connect") {
      collegato = true;
      return { fuori: "connected to 192.168.1.43:5555" };
    }
    if (comando === "get-state") return { fuori: "device" };
    if (comando === "exec-out")
      return collegato
        ? { fuori: "12.50\n" }
        : { errore: "error: device '192.168.1.43:5555' not found", codice: 1 };
    return {};
  });
  const adb = new Adb({ avvia, chiave: null });
  assert.equal(await adb.shell("192.168.1.43", "cut -d' ' -f1 /proc/uptime"), "12.50");
  assert.deepEqual(
    chiesti.filter((c) => c === "exec-out" || c === "connect"),
    ["exec-out", "connect", "exec-out"],
  );
});

test("un comando caduto a meta' («error: closed») non si rifa' da solo, e dice che e' caduto", async () => {
  let volte = 0;
  const { avvia } = serverFinto((comando) => {
    if (comando === "exec-out") {
      volte += 1;
      return { errore: "error: closed", codice: 1 };
    }
    return { fuori: "connected to 192.168.1.44:5555" };
  });
  const adb = new Adb({ avvia, chiave: null });
  await assert.rejects(
    () => adb.shell("192.168.1.44", "pm install -r /data/local/tmp/x.apk"),
    (e) => e.causa === "caduto",
  );
  /* Un'installazione a meta' non si ripete alla cieca. */
  assert.equal(volte, 1);
});

test("le parole di adb dentro l'uscita di un comando non sono un collegamento caduto", async () => {
  const { avvia } = serverFinto(() => ({
    fuori: "W chromium: [WARNING] connection reset by peer\nI flutter: broken pipe, riprovo\n",
  }));
  const adb = new Adb({ avvia, chiave: null });
  assert.match(await adb.shell("192.168.1.45", "logcat -d"), /riprovo/);
});

test("il tempo scaduto dice quale comando e dopo quanto, non «adb -s»", async () => {
  const adb = new Adb({
    avvia: () => {
      const p = new EventEmitter();
      p.stdout = new EventEmitter();
      p.stderr = new EventEmitter();
      p.stdin = { end() {}, on() {} };
      p.kill = () => {};
      return p; /* non finisce mai */
    },
    chiave: null,
  });
  await assert.rejects(
    () => adb.comando(["-s", "192.168.1.46:5555", "exec-out", "sleep 99"], { attesa: 30 }),
    (e) => e.causa === "tempo" && /adb exec-out ci ha messo troppo/.test(e.message),
  );
});

/* ── La copia che si puo' riprendere ── */

test("appendi: `adb exec-in` che accoda, dal byte dove si era arrivati", async () => {
  const dir = mkdtempSync(join(tmpdir(), "accoda-"));
  try {
    const locale = join(dir, "pezzo.apk");
    writeFileSync(locale, Buffer.from("0123456789abcdefghij"));
    const ricevuti = [];
    let argomenti = null;
    const avvia = (_p, a) => {
      argomenti = a;
      const p = new EventEmitter();
      p.stderr = new EventEmitter();
      p.kill = () => {};
      p.stdin = Object.assign(new EventEmitter(), {
        write: (pezzo) => {
          ricevuti.push(Buffer.from(pezzo));
          return true;
        },
        end: () => queueMicrotask(() => p.emit("close", 0)),
      });
      return p;
    };
    const adb = new Adb({ avvia, chiave: null });
    const esito = await adb.appendi("10.0.0.7", locale, "/data/local/tmp/gda-x.apk", { da: 10 });
    assert.deepEqual(argomenti, [
      "-s",
      "10.0.0.7:5555",
      "exec-in",
      "cat >> '/data/local/tmp/gda-x.apk'",
    ]);
    assert.equal(Buffer.concat(ricevuti).toString(), "abcdefghij");
    assert.equal(esito.byte, 10);
    /* Da zero non si accoda: si scrive da capo, sopra un eventuale avanzo. */
    ricevuti.length = 0;
    await adb.appendi("10.0.0.7", locale, "/data/local/tmp/gda-x.apk");
    assert.equal(argomenti.at(-1), "cat > '/data/local/tmp/gda-x.apk'");
    assert.equal(Buffer.concat(ricevuti).toString(), "0123456789abcdefghij");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("appendi: chi guarda la copia la ferma (causa «fermo»), e un pannello staccato lo dice", async () => {
  const dir = mkdtempSync(join(tmpdir(), "accoda-"));
  try {
    const locale = join(dir, "pezzo.apk");
    writeFileSync(locale, Buffer.alloc(1000, 1));
    let uccisi = 0;
    /* Un adb che prende il primo pezzo e poi non ne vuole altri. */
    const appeso = new Adb({
      avvia: () => {
        const p = new EventEmitter();
        p.stderr = new EventEmitter();
        p.kill = () => {
          uccisi += 1;
        };
        p.stdin = Object.assign(new EventEmitter(), { write: () => false, end: () => {} });
        return p;
      },
      chiave: null,
    });
    const ferma = new AbortController();
    const invio = appeso.appendi("10.0.0.7", locale, "/data/local/tmp/x", {
      segnale: ferma.signal,
    });
    setTimeout(() => ferma.abort(), 20);
    await assert.rejects(invio, (e) => e.causa === "fermo");
    assert.equal(uccisi, 1);

    const staccato = new Adb({
      avvia: () => {
        const p = new EventEmitter();
        p.stderr = new EventEmitter();
        p.kill = () => {};
        p.stdin = Object.assign(new EventEmitter(), { write: () => true, end: () => {} });
        queueMicrotask(() => {
          p.stderr.emit("data", Buffer.from("error: device '10.0.0.7:5555' not found\n"));
          p.emit("close", 1);
        });
        return p;
      },
      chiave: null,
    });
    await assert.rejects(
      () => staccato.appendi("10.0.0.7", locale, "/data/local/tmp/x"),
      (e) => e.causa === "staccato",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("appendi: mandato tutto, l'ingresso resta aperto finche' chi chiama non chiude (la coda non si taglia)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "accoda-"));
  try {
    const locale = join(dir, "pezzo.apk");
    writeFileSync(locale, Buffer.alloc(5000, 7));
    let chiusi = 0;
    let ricevuti = 0;
    const adb = new Adb({
      avvia: () => {
        const p = new EventEmitter();
        p.stderr = new EventEmitter();
        p.kill = () => {};
        p.stdin = Object.assign(new EventEmitter(), {
          write: (pezzo) => {
            ricevuti += pezzo.length;
            return true;
          },
          end: () => {
            chiusi += 1;
          },
        });
        return p;
      },
      chiave: null,
    });
    const esito = await adb.appendi("10.0.0.7", locale, "/data/local/tmp/gda-x.apk");
    assert.equal(esito.byte, 5000);
    assert.equal(ricevuti, 5000);
    /* Sullo Shelly chiudere subito tagliava gli ultimi byte in viaggio. */
    assert.equal(chiusi, 0);
    assert.equal(JSON.stringify(esito), '{"byte":5000}');
    esito.chiudi();
    esito.chiudi();
    assert.equal(chiusi, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("la strada diretta riprende da meta': il pannello accoda (`>>`), e lo `sleep` dura quanto la copia", async () => {
  const dir = mkdtempSync(join(tmpdir(), "invio-"));
  try {
    const dati = Buffer.concat([Buffer.alloc(300_000, 1), Buffer.alloc(400_000, 2)]);
    const locale = join(dir, "GdAHome-Muro.apk");
    writeFileSync(locale, dati);
    let comando = "";
    let uccisi = 0;
    const arrivati = [];
    const avvia = (_p, argomenti) => {
      comando = argomenti.at(-1);
      const [, ip, porta] = /nc (\S+) (\d+) >/.exec(comando);
      const p = new EventEmitter();
      p.kill = () => {
        uccisi += 1;
      };
      const s = connect(Number(porta), ip);
      s.on("data", (b) => arrivati.push(b));
      s.on("error", () => {});
      return p;
    };
    const adb = new Adb({ avvia, chiave: null });
    const esito = await adb.mandaDiretto("1.2.3.4", locale, "/data/local/tmp/gda-x.apk", {
      verso: "127.0.0.1",
      da: 300_000,
      attesa: 60 * 60_000,
    });
    /* Un'ora di copia: lo `sleep` che tiene aperto `nc` non finisce prima
     * (era fisso a quindici minuti). E si accoda, non si ricomincia. */
    assert.match(comando, /^sh -c 'sleep 3660 \| nc 127\.0\.0\.1 \d+ >> /);
    /* I byte contati sono quelli del file, non solo quelli di questo giro. */
    assert.equal(esito.byte, dati.length);
    await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(Buffer.concat(arrivati), dati.subarray(300_000));
    /* Chi chiama chiude subito, quando ha guardato la misura: `chiudi` non
     * finisce nel JSON, e ferma la sessione sul pannello. */
    assert.deepEqual(Object.keys(esito), ["byte"]);
    esito.chiudi();
    assert.equal(uccisi, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("la strada diretta si ferma da fuori: causa «fermo», non «diretta»", async () => {
  const dir = mkdtempSync(join(tmpdir(), "invio-"));
  try {
    const locale = join(dir, "pezzo.bin");
    writeFileSync(locale, Buffer.alloc(64, 3));
    /* Nessuno si collega: la ferma chi guarda, prima dei venti secondi. */
    const muto = new Adb({
      avvia: () => Object.assign(new EventEmitter(), { kill() {} }),
      chiave: null,
    });
    const ferma = new AbortController();
    const invio = muto.mandaDiretto("1.2.3.4", locale, "/data/local/tmp/x", {
      verso: "127.0.0.1",
      segnale: ferma.signal,
    });
    setTimeout(() => ferma.abort(), 20);
    await assert.rejects(invio, (e) => e.causa === "fermo");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
