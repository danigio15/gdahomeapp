/* ADB, con un `spawn` finto: nessun vero adb, nessun pannello. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { Adb, adbCE, scappa, ErroreAdb } from "../src/adb.js";

/* Un processo finto: risponde `fuori` su stdout, `errore` su stderr, esce con
 * `codice`, e ricorda cosa gli e' stato chiesto. */
function finto({ fuori = "", errore = "", codice = 0, maiFinire = false, erraAvvio = null } = {}) {
  const chiamate = [];
  const avvia = (programma, argomenti) => {
    chiamate.push({ programma, argomenti });
    if (erraAvvio) {
      const p = new EventEmitter();
      p.stdin = { end() {}, on() {} };
      queueMicrotask(() => p.emit("error", erraAvvio));
      return p;
    }
    const p = new EventEmitter();
    p.stdout = new EventEmitter();
    p.stderr = new EventEmitter();
    p.stdin = { end() {}, on() {} };
    p.kill = () => {};
    if (!maiFinire)
      queueMicrotask(() => {
        if (fuori) p.stdout.emit("data", Buffer.from(fuori));
        if (errore) p.stderr.emit("data", Buffer.from(errore));
        p.emit("close", codice);
      });
    return p;
  };
  return { avvia, chiamate };
}

test("scappa mette fra apici e non lascia scappare un apice", () => {
  assert.equal(scappa("ciao"), "'ciao'");
  assert.equal(scappa("l'ora"), "'l'\\''ora'");
  /* Un «a'; rm -rf /» resta un pezzo solo, chiuso fra apici: il «; rm» c'e'
   * ma e' dentro gli apici, non diventa un secondo comando. */
  assert.equal(scappa("a'; rm -rf /"), "'a'\\''; rm -rf /'");
});

test("connetti torna true quando adb dice connected", async () => {
  const { avvia } = finto({ fuori: "connected to 192.168.1.5:5555" });
  const adb = new Adb({ avvia, chiave: null });
  assert.equal(await adb.connetti("192.168.1.5"), true);
});

test("connetti torna false, non lancia, quando il pannello non risponde", async () => {
  const { avvia } = finto({
    fuori: "",
    errore: "failed to connect to '192.168.1.9:5555'",
    codice: 1,
  });
  const adb = new Adb({ avvia, chiave: null });
  assert.equal(await adb.connetti("192.168.1.9"), false);
});

test("shell root avvolge in su -c con l'apice giusto", async () => {
  const { avvia, chiamate } = finto({ fuori: "0" });
  const adb = new Adb({ avvia, chiave: null });
  const detto = await adb.shell("1.2.3.4", "id -u", { root: true });
  assert.equal(detto, "0");
  const ultima = chiamate.at(-1).argomenti.join(" ");
  assert.match(ultima, /exec-out su -c 'id -u'/);
  assert.match(ultima, /-s 1\.2\.3\.4:5555/);
});

test("comando lancia ErroreAdb quando adb esce male", async () => {
  const { avvia } = finto({ errore: "device offline", codice: 1 });
  const adb = new Adb({ avvia, chiave: null });
  await assert.rejects(
    () => adb.comando(["-s", "x", "shell", "echo"]),
    (e) => {
      assert.ok(e instanceof ErroreAdb);
      assert.equal(e.causa, "offline");
      return true;
    },
  );
});

test("adb che non c'e' diventa causa niente_adb, e adbCE torna false", async () => {
  const { avvia } = finto({
    erraAvvio: Object.assign(new Error("spawn adb ENOENT"), { code: "ENOENT" }),
  });
  const adb = new Adb({ avvia, chiave: null });
  assert.equal(await adbCE(adb), false);
});

test("un comando che non finisce scade e lancia, non resta appeso", async () => {
  const { avvia } = finto({ maiFinire: true });
  const adb = new Adb({ avvia, chiave: null });
  await assert.rejects(
    () => adb.comando(["version"], { attesa: 30 }),
    (e) => {
      assert.equal(e.causa, "tempo");
      return true;
    },
  );
});

test("root torna la stringa di id -u, o vuoto se non va", async () => {
  const si = new Adb({ avvia: finto({ fuori: "0\n" }).avvia, chiave: null });
  assert.equal(await si.root("1.2.3.4"), "0");
  const no = new Adb({ avvia: finto({ errore: "no su", codice: 1 }).avvia, chiave: null });
  assert.equal(await no.root("1.2.3.4"), "");
});

test("provaCollegamento distingue rifiutato da irraggiungibile", async () => {
  const rifiuta = new Adb({
    avvia: finto({ errore: "failed to connect to '1.2.3.4:5555': Connection refused", codice: 1 })
      .avvia,
    chiave: null,
  });
  assert.deepEqual(await rifiuta.provaCollegamento("1.2.3.4"), { ok: false, causa: "rifiutato" });
  const muto = new Adb({
    avvia: finto({ errore: "failed to connect to '1.2.3.4:5555': Operation timed out", codice: 1 })
      .avvia,
    chiave: null,
  });
  assert.deepEqual(await muto.provaCollegamento("1.2.3.4"), {
    ok: false,
    causa: "irraggiungibile",
  });
  const ok = new Adb({ avvia: finto({ fuori: "connected to 1.2.3.4:5555" }).avvia, chiave: null });
  assert.deepEqual(await ok.provaCollegamento("1.2.3.4"), { ok: true, causa: "" });
});

/* Un adb finto che risponde secondo il comando: serve ai casi in cui il
 * «connect» e il «get-state» dicono cose diverse. `risposte` mappa un pezzo
 * degli argomenti ("connect", "get-state", …) in { fuori, errore, codice }. */
function fintoPerComando(risposte) {
  const avvia = (_programma, argomenti) => {
    const chiave = Object.keys(risposte).find((k) => argomenti.includes(k)) ?? "*";
    const risposta = risposte[chiave];
    const {
      fuori = "",
      errore = "",
      codice = 0,
    } = (typeof risposta === "function" ? risposta() : risposta) ?? {};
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
  return avvia;
}

test("un «device offline» a meta' lavoro: si ricollega e riprova una volta", async () => {
  let volte = 0;
  const chiesti = [];
  const adb = new Adb({
    avvia: (programma, argomenti) => {
      chiesti.push(
        argomenti.find((a) => ["exec-out", "connect", "disconnect", "get-state"].includes(a)),
      );
      return fintoPerComando({
        "exec-out": () =>
          (volte += 1) === 1
            ? { errore: "error: device offline", codice: 1 }
            : { fuori: "px30_evb" },
        connect: { fuori: "connected to 192.168.1.120:5555" },
        "get-state": { fuori: "device" },
        disconnect: { fuori: "disconnected" },
      })(programma, argomenti);
    },
    chiave: null,
  });
  assert.equal(await adb.shell("192.168.1.120", "getprop ro.product.device"), "px30_evb");
  assert.deepEqual(chiesti.filter(Boolean), [
    "exec-out",
    "disconnect",
    "connect",
    "get-state",
    "exec-out",
  ]);
});

test("offline anche dopo il ricollegamento: l'errore resta quello di prima", async () => {
  const adb = new Adb({
    avvia: fintoPerComando({
      "exec-out": { errore: "error: device offline", codice: 1 },
      connect: { fuori: "failed to connect to 192.168.1.120:5555" },
      "get-state": { errore: "error: device '192.168.1.120:5555' not found", codice: 1 },
      disconnect: { fuori: "" },
    }),
    chiave: null,
  });
  await assert.rejects(
    () => adb.shell("192.168.1.120", "echo"),
    (e) => e.causa === "offline",
  );
});

test("il server di adb che non parte non diventa «non risponde»: lancia «demone»", async () => {
  /* E' il guasto vero visto dal campo: senza la cartella della chiave il
   * server si fermava, e la ricerca diceva «nessun dispositivo» su 254. */
  const adb = new Adb({
    avvia: finto({
      errore:
        "* daemon not running; starting now at tcp:5037\nADB server didn't ACK\nCannot mkdir '/data/adb/.android': No such file or directory\n* failed to start daemon\nerror: cannot connect to daemon",
      codice: 1,
    }).avvia,
    chiave: null,
  });
  await assert.rejects(
    () => adb.provaCollegamento("192.168.1.120"),
    (e) => {
      assert.equal(e.causa, "demone");
      return true;
    },
  );
  await assert.rejects(
    () => adb.avviaServer(),
    (e) => e.causa === "demone",
  );
});

test("la cartella della chiave si crea prima di lanciare adb", async () => {
  const { mkdtempSync, existsSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const base = mkdtempSync(join(tmpdir(), "chiave-"));
  const chiave = join(base, "adb");
  try {
    const adb = new Adb({ avvia: finto({ fuori: "Android Debug Bridge" }).avvia, chiave });
    await adb.comando(["version"]);
    assert.equal(existsSync(join(chiave, ".android")), true);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("«failed to authenticate» e' un pannello che aspetta il Consenti", async () => {
  const adb = new Adb({
    avvia: fintoPerComando({ connect: { fuori: "failed to authenticate to 192.168.1.120:5555" } }),
    chiave: null,
  });
  assert.deepEqual(await adb.provaCollegamento("192.168.1.120"), {
    ok: false,
    causa: "non_autorizzato",
  });
});

test("collegato ma «unauthorized» non e' pronto: aspetta il Consenti", async () => {
  const adb = new Adb({
    avvia: fintoPerComando({
      connect: { fuori: "connected to 192.168.1.120:5555" },
      "get-state": { errore: "error: device unauthorized.", codice: 1 },
    }),
    chiave: null,
  });
  assert.deepEqual(await adb.provaCollegamento("192.168.1.120"), {
    ok: false,
    causa: "non_autorizzato",
  });
});

test("porta aperta ma muta: adb dice «failed to connect» e lo tiene «offline» — non e' «non risponde»", async () => {
  /* Visto con un adb vero: una 5555 aperta che non ha ancora risposto come si
   * deve da' «failed to connect to …» senza «refused», e resta nell'elenco
   * come «offline». Un indirizzo che non risponde, invece, non c'e'. */
  const aperta = new Adb({
    avvia: fintoPerComando({
      connect: { fuori: "failed to connect to 192.168.1.120:5555" },
      "get-state": { errore: "error: device offline", codice: 1 },
    }),
    chiave: null,
  });
  assert.deepEqual(await aperta.provaCollegamento("192.168.1.120"), {
    ok: false,
    causa: "non_autorizzato",
  });
  const vuota = new Adb({
    avvia: fintoPerComando({
      connect: { fuori: "failed to connect to 192.168.1.200:5555" },
      "get-state": { errore: "error: device '192.168.1.200:5555' not found", codice: 1 },
    }),
    chiave: null,
  });
  assert.deepEqual(await vuota.provaCollegamento("192.168.1.200"), {
    ok: false,
    causa: "irraggiungibile",
  });
});

test("copiaInFile scrive l'uscita man mano, e ne torna byte e md5", async () => {
  const { mkdtempSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { createHash } = await import("node:crypto");
  const dir = mkdtempSync(join(tmpdir(), "copia-"));
  try {
    const pezzi = [Buffer.alloc(70_000, 1), Buffer.alloc(30_000, 2)];
    const avvia = () => {
      const p = new EventEmitter();
      p.stdout = new EventEmitter();
      p.stdout.pause = () => {};
      p.stdout.resume = () => {};
      p.stderr = new EventEmitter();
      p.kill = () => {};
      queueMicrotask(() => {
        for (const x of pezzi) p.stdout.emit("data", x);
        p.emit("close", 0);
      });
      return p;
    };
    const adb = new Adb({ avvia, chiave: null });
    const dove = join(dir, "system.img");
    const esito = await adb.copiaInFile("1.2.3.4", "dd if=/dev/block/by-name/system", dove);
    const tutto = Buffer.concat(pezzi);
    assert.equal(esito.byte, tutto.length);
    assert.equal(esito.md5, createHash("md5").update(tutto).digest("hex"));
    assert.deepEqual(readFileSync(dove), tutto);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("copiaInFile con un limite tiene solo i primi byte, e la coda la conta e basta", async () => {
  const { mkdtempSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "copia-"));
  try {
    const dati = Buffer.alloc(5000, 9);
    const coda = Buffer.alloc(3000, 0);
    const avvia = () => {
      const p = new EventEmitter();
      p.stdout = new EventEmitter();
      p.stdout.pause = () => {};
      p.stdout.resume = () => {};
      p.stderr = new EventEmitter();
      p.kill = () => {};
      queueMicrotask(() => {
        p.stdout.emit("data", Buffer.concat([dati.subarray(0, 4000)]));
        p.stdout.emit("data", Buffer.concat([dati.subarray(4000), coda]));
        p.emit("close", 0);
      });
      return p;
    };
    const adb = new Adb({ avvia, chiave: null });
    const dove = join(dir, "p.img");
    const esito = await adb.copiaInFile("1.2.3.4", "x", dove, { limite: 5000 });
    assert.equal(esito.byte, 5000);
    assert.equal(esito.ricevuti, 8000);
    assert.deepEqual(readFileSync(dove), dati);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("una copia che si ferma la chiude il guardiano, e l'avanzamento si sente", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "copia-"));
  try {
    let ucciso = false;
    const avvia = () => {
      const p = new EventEmitter();
      p.stdout = new EventEmitter();
      p.stdout.pause = () => {};
      p.stdout.resume = () => {};
      p.stderr = new EventEmitter();
      p.kill = () => {
        ucciso = true;
      };
      /* Un pezzo, poi piu' niente: il pannello si e' fermato. */
      queueMicrotask(() => p.stdout.emit("data", Buffer.alloc(1000, 1)));
      return p;
    };
    const visti = [];
    const adb = new Adb({ avvia, chiave: null, fermoDellaCopia: 150 });
    await assert.rejects(
      () =>
        adb.copiaInFile("1.2.3.4", "dd", join(dir, "x.img"), {
          avanzamento: (b) => visti.push(b),
        }),
      (e) => e.causa === "fermo",
    );
    assert.equal(ucciso, true);
    assert.deepEqual(visti, [1000]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("copia diretta: il pannello manda i dati su una connessione sua, non da adb", async () => {
  const { mkdtempSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { connect } = await import("node:net");
  const dir = mkdtempSync(join(tmpdir(), "diretta-"));
  try {
    const dati = Buffer.alloc(300_000, 5);
    const coda = Buffer.alloc(50_000, 0);
    let comando = "";
    /* Un adb finto che fa come il pannello: legge «| nc IP PORTA» dalla
     * riga, si collega e manda dati e coda. */
    const avvia = (_p, argomenti) => {
      comando = argomenti.at(-1);
      const [, ip, porta] = /\| (?:\S+ )*?nc (\S+) (\d+)'$/.exec(comando);
      const p = new EventEmitter();
      p.kill = () => {};
      const s = connect(Number(porta), ip, () => {
        s.write(dati);
        s.end(coda);
      });
      s.on("error", () => {});
      return p;
    };
    const adb = new Adb({ avvia, chiave: null });
    const dove = join(dir, "system.img");
    const visti = [];
    const esito = await adb.copiaDiretta("1.2.3.4", "dd if=/dev/block/by-name/system", dove, {
      verso: "127.0.0.1",
      limite: dati.length,
      avanzamento: (b) => visti.push(b),
    });
    assert.match(comando, /^su -c 'dd if=\/dev\/block\/by-name\/system \| nc 127\.0\.0\.1 \d+'$/);
    assert.equal(esito.byte, dati.length);
    assert.deepEqual(readFileSync(dove), dati);
    /* Il pannello che non si collega: causa «diretta», si torna ad adb. */
    const muto = new Adb({
      avvia: () => Object.assign(new EventEmitter(), { kill() {} }),
      chiave: null,
    });
    await assert.rejects(
      () =>
        muto.copiaDiretta("1.2.3.4", "dd", join(dir, "x.img"), {
          verso: "127.0.0.1",
          limite: 10,
          attesaDelCollegamento: 100,
        }),
      (e) => e.causa === "diretta",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("adb usa un server su una porta sua, non la 5037 della macchina", () => {
  const adb = new Adb({ chiave: "/tmp/x" });
  const env = adb._ambiente();
  assert.equal(env.ANDROID_ADB_SERVER_PORT, "5137");
  assert.equal(env.HOME, "/tmp/x");
});

test("apriIlFile comprime al volo, e scompattato e' identico", async () => {
  const { mkdtempSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { gunzipSync } = await import("node:zlib");
  const { apriIlFile } = await import("../src/adb.js");
  const dir = mkdtempSync(join(tmpdir(), "gz-"));
  try {
    const dati = Buffer.concat([Buffer.alloc(200_000, 3), Buffer.alloc(800_000, 0)]);
    const dove = join(dir, "system.img.gz");
    const f = apriIlFile(dove, true);
    f.write(dati.subarray(0, 400_000));
    f.write(dati.subarray(400_000));
    await new Promise((r) => f.end(r));
    const compresso = readFileSync(dove);
    assert.ok(compresso.length < dati.length / 10, "lo spazio vuoto non occupa posto");
    assert.deepEqual(gunzipSync(compresso), dati);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("invio diretto: il pannello riceve il pezzo su una connessione sua, non da adb push", async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { connect } = await import("node:net");
  const dir = mkdtempSync(join(tmpdir(), "invio-"));
  try {
    const dati = Buffer.alloc(700_000, 7);
    const locale = join(dir, "GdAHome-Muro.apk");
    writeFileSync(locale, dati);
    let comando = "";
    const arrivati = [];
    /* Il pannello finto: legge «nc IP PORTA > file», si collega e riceve. */
    const avvia = (_p, argomenti) => {
      comando = argomenti.at(-1);
      const [, ip, porta] = /nc (\S+) (\d+) >/.exec(comando);
      const p = new EventEmitter();
      p.kill = () => {};
      const s = connect(Number(porta), ip);
      s.on("data", (b) => arrivati.push(b));
      s.on("error", () => {});
      return p;
    };
    const adb = new Adb({ avvia, chiave: null });
    const visti = [];
    const esito = await adb.mandaDiretto("1.2.3.4", locale, "/data/local/tmp/gda-x.apk", {
      verso: "127.0.0.1",
      avanzamento: (b) => visti.push(b),
    });
    /* Lo `sleep` tiene aperto l'ingresso di `nc`, che non se ne va prima. */
    assert.match(comando, /^sh -c 'sleep 900 \| nc 127\.0\.0\.1 \d+ > /);
    assert.ok(comando.includes("/data/local/tmp/gda-x.apk"));
    assert.equal(esito.byte, dati.length);
    await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(Buffer.concat(arrivati), dati);
    /* Il pannello che non si collega: causa «diretta», si va con adb. */
    const muto = new Adb({
      avvia: () => Object.assign(new EventEmitter(), { kill() {} }),
      chiave: null,
    });
    await assert.rejects(
      () =>
        muto.mandaDiretto("1.2.3.4", locale, "/data/local/tmp/x.apk", {
          verso: "127.0.0.1",
          attesaDelCollegamento: 100,
        }),
      (e) => e.causa === "diretta",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("copia diretta compressa dal pannello: arriva .gz, e misura e impronta sono dell'immagine com'era", async () => {
  const { mkdtempSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { connect } = await import("node:net");
  const { gzipSync, gunzipSync } = await import("node:zlib");
  const { createHash } = await import("node:crypto");
  const dir = mkdtempSync(join(tmpdir(), "compressa-"));
  try {
    /* Una partizione per lo piu' vuota, come quelle del pannello. */
    const immagine = Buffer.concat([Buffer.alloc(200_000, 9), Buffer.alloc(3_000_000, 0)]);
    const compressa = gzipSync(immagine, { level: 1 });
    let comando = "";
    const avvia = (_p, argomenti) => {
      comando = argomenti.at(-1);
      const [, ip, porta] = /\| (?:\S+ )*?nc (\S+) (\d+)'$/.exec(comando);
      const p = new EventEmitter();
      p.kill = () => {};
      const s = connect(Number(porta), ip, () => {
        /* A pezzi, come arriva dalla rete. */
        s.write(compressa.subarray(0, 1000));
        s.end(compressa.subarray(1000));
      });
      s.on("error", () => {});
      return p;
    };
    const adb = new Adb({ avvia, chiave: null });
    const dove = join(dir, "system.img.gz");
    const esito = await adb.copiaDiretta(
      "1.2.3.4",
      "dd if=/dev/block/by-name/system bs=4194304 2>/dev/null | gzip -1",
      dove,
      { verso: "127.0.0.1", limite: immagine.length, compressoDalPannello: true },
    );
    assert.equal(esito.byte, immagine.length);
    assert.equal(esito.md5, createHash("md5").update(immagine).digest("hex"));
    /* Sul filo e' passato molto meno dell'immagine. */
    assert.ok(esito.ricevuti < immagine.length / 20);
    /* Il file e' il .gz arrivato, e scompattato e' l'immagine. */
    assert.deepEqual(gunzipSync(readFileSync(dove)), immagine);
    assert.match(comando, /gzip -1 \| nc 127\.0\.0\.1 \d+'$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
