/* «Copio l'app GdAHome Muro: 1 MB di 26 MB · 0,0 MB/s via adb · mancano ~226
 * min.» Su un Wi-Fi cosi' nessun tempo fisso va bene: dieci minuti tagliavano
 * una copia viva, e ogni nuovo tentativo ricominciava da zero.
 *
 * Qui la regola nuova, una per tutte le strade: finche' la copia avanza si va
 * avanti, e una copia fermata a meta' riprende da dove era arrivata — anche
 * al prossimo «Aggiorna». Il pannello e' finto: tiene i suoi file in memoria
 * e si ferma quando glielo si dice. (Le stesse cose sono state provate col
 * vero adb contro un adbd finto: lento, fermo, che cade.) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Installatore } from "../src/installatore-pannelli.js";

const KB = 1024;
const REMOTO = "/data/local/tmp/gda-GdAHome-Muro.apk";

function pezzi(byte = 600 * KB) {
  const dir = mkdtempSync(join(tmpdir(), "riprende-"));
  /* Byte tutti diversi a tratti: una ripresa storta cambia l'impronta. */
  const dati = Buffer.alloc(byte);
  for (let i = 0; i < byte; i += 1) dati[i] = (i * 31 + (i >> 9)) & 0xff;
  writeFileSync(join(dir, "GdAHome-Muro.apk"), dati);
  return { dir, dati, md5: createHash("md5").update(dati).digest("hex") };
}

/* Un pannello finto con un adb che sa accodare. `perTentativo`: quanti byte
 * lascia passare ogni tentativo di `appendi` prima di fermarsi (senza numero:
 * tutti). Fermo, resta li' finche' chi guarda non lo ferma. */
/* `coda` (lo Shelly): gli ultimi byte di un invio completo arrivano solo
 * quando chi manda chiude (`"alla chiusura"`), o mai (`"persa"`). */
function pannelloFinto({
  perTentativo = [],
  md5sum = true,
  rovina = false,
  liberi = null,
  coda = null,
} = {}) {
  const file = new Map();
  const fatti = [];
  let tentativo = 0;
  let misure = 0;
  const accoda = (remoto, pezzo) =>
    file.set(remoto, Buffer.concat([file.get(remoto) ?? Buffer.alloc(0), pezzo]));
  return {
    file,
    fatti,
    async connetti() {
      return true;
    },
    async stacca() {
      fatti.push("stacca");
    },
    async shell(_i, c) {
      let m;
      /* `liberi(n, fatti)`: i byte liberi alla n-esima domanda (senza: un df
       * che non risponde, come sulle prove di prima). */
      if (/^df -k \/data/.test(c)) {
        if (!liberi) return "";
        const l = liberi(misure++, fatti);
        return `/dev/block/dm-0 5000000 4000000 ${Math.floor(l / 1024)} 90% /data`;
      }
      if (c.startsWith("cd /data/local/tmp")) {
        fatti.push("via gli avanzi");
        return "";
      }
      if ((m = /^cat (\S+)\.di 2>\/dev\/null; echo; stat -c %s (\S+)/.exec(c)))
        return `${file.get(`${m[1]}.di`)?.toString().trim() ?? ""}\n\n${file.get(m[2])?.length ?? ""}`.trim();
      if ((m = /^rm -f (\S+) (\S+)\.di; echo (\S+) > (\S+)\.di$/.exec(c))) {
        fatti.push("da capo");
        file.delete(m[1]);
        file.set(`${m[4]}.di`, Buffer.from(`${m[3]}\n`));
        return "";
      }
      if ((m = /^md5sum (\S+) 2>\/dev\/null; rm -f (\S+)$/.exec(c))) {
        file.delete(m[2]);
        if (!md5sum || !file.has(m[1])) return "";
        return `${createHash("md5").update(file.get(m[1])).digest("hex")}  ${m[1]}`;
      }
      if ((m = /^stat -c %s (\S+)/.exec(c))) return String(file.get(m[1])?.length ?? "");
      if ((m = /^rm -f (\S+)$/.exec(c))) {
        file.delete(m[1]);
        return "";
      }
      if (c.startsWith("pm install")) {
        fatti.push("pm install");
        return "Success";
      }
      return "";
    },
    appendi(_i, locale, remoto, { da, segnale }) {
      const resto = readFileSync(locale).subarray(da);
      const passano = Math.min(resto.length, perTentativo[tentativo] ?? resto.length);
      tentativo += 1;
      fatti.push(`accoda da ${da}`);
      const pezzo = Buffer.from(resto.subarray(0, passano));
      if (rovina && pezzo.length) pezzo[0] ^= 0xff;
      if (passano >= resto.length && coda && pezzo.length > 1) {
        const tiene = Math.min(4 * KB, pezzo.length - 1);
        accoda(remoto, pezzo.subarray(0, pezzo.length - tiene));
        const esito = { byte: resto.length };
        let chiuso = false;
        Object.defineProperty(esito, "chiudi", {
          value: () => {
            if (chiuso) return;
            chiuso = true;
            fatti.push("chiude");
            if (coda === "alla chiusura") accoda(remoto, pezzo.subarray(pezzo.length - tiene));
          },
        });
        return Promise.resolve(esito);
      }
      accoda(remoto, pezzo);
      if (passano >= resto.length) return Promise.resolve({ byte: resto.length });
      return new Promise((_ok, no) => {
        segnale.addEventListener("abort", () =>
          no(Object.assign(new Error("fermata"), { causa: "fermo" })),
        );
      });
    },
    async push(_i, locale, remoto) {
      fatti.push("push");
      file.set(remoto, readFileSync(locale));
    },
  };
}

const nuovo = (adb, dir, altro = {}) =>
  new Installatore({
    adb,
    cartellaDeiPezzi: dir,
    cartellaDelleCopie: dir,
    passoDellaBarra: 2,
    copiaFerma: 30,
    ...altro,
  });

const installa = (inst, detti = []) =>
  inst._installaConLaBarra("10.0.0.5", "GdAHome-Muro.apk", {
    nome: "l'app GdAHome Muro",
    dice: (t) => detti.push(t),
  });

test("una copia che si ferma a meta' riprende da dove era arrivata, non da zero", async () => {
  const { dir, md5 } = pezzi();
  try {
    /* Passano 200 KB, poi fermo; al secondo giro altri 200; al terzo il resto. */
    const adb = pannelloFinto({ perTentativo: [200 * KB, 200 * KB] });
    const detti = [];
    await installa(nuovo(adb, dir), detti);
    assert.deepEqual(
      adb.fatti.filter((f) => /^accoda|push|pm install/.test(f)),
      ["accoda da 0", `accoda da ${200 * KB}`, `accoda da ${400 * KB}`, "pm install"],
    );
    /* Fra un tentativo e l'altro il collegamento si rifa' da capo. */
    assert.equal(adb.fatti.filter((f) => f === "stacca").length, 2);
    assert.ok(detti.some((t) => /si era fermata a 200 KB: riprendo da li'/.test(t)));
    assert.ok(detti.some((t) => /MB\/s via adb/.test(t)));
    /* Il cartellino della ripresa non resta sul pannello. */
    assert.ok(!adb.file.has(`${REMOTO}.di`));
    assert.equal(createHash("md5").update(adb.file.get(REMOTO)).digest("hex"), md5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("la rete che non regge: due tentativi senza avanzare, lo si dice, e quello che e' arrivato resta per la volta dopo", async () => {
  const { dir, md5 } = pezzi();
  try {
    const adb = pannelloFinto({ perTentativo: [200 * KB, 0, 0] });
    const inst = nuovo(adb, dir);
    await assert.rejects(
      () => installa(inst),
      (e) =>
        e.perUtente &&
        /si ferma \(arrivati 200 KB di 600 KB\)/.test(e.message) &&
        /riprende da dove e' arrivata/.test(e.message),
    );
    /* `adb push` ricomincia da zero e butta via quello che c'e': non qui. */
    assert.ok(!adb.fatti.includes("push"));
    assert.equal(adb.file.get(REMOTO).length, 200 * KB);
    assert.equal(adb.file.get(`${REMOTO}.di`).toString().trim(), md5);

    /* «Aggiorna» di nuovo, a rete tornata: si mandano solo i 400 KB che
     * mancano. Anche con un Installatore nuovo (l'add-on riavviato). */
    const detti = [];
    await installa(nuovo(adb, dir), detti);
    assert.equal(adb.fatti.filter((f) => f.startsWith("accoda")).at(-1), `accoda da ${200 * KB}`);
    assert.ok(detti.some((t) => /sul pannello ce n'e' gia' 200 KB di 600 KB/.test(t)));
    assert.equal(adb.fatti.at(-1), "pm install");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("un tentativo che porta un pacchetto e poi si ferma non conta come avanzare", async () => {
  const { dir } = pezzi();
  try {
    /* 8 KB a tentativo: «avanza», ma cosi' non arriva mai in fondo. */
    const adb = pannelloFinto({ perTentativo: [8 * KB, 8 * KB, 8 * KB, 8 * KB, 8 * KB] });
    await assert.rejects(() => installa(nuovo(adb, dir)), /si ferma \(arrivati 16 KB di 600 KB\)/);
    assert.equal(adb.fatti.filter((f) => f.startsWith("accoda")).length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("quello che c'e' sul pannello e' di un altro pezzo (un'altra versione): si ricomincia da capo", async () => {
  const { dir, md5 } = pezzi();
  try {
    const adb = pannelloFinto();
    adb.file.set(REMOTO, Buffer.alloc(100 * KB, 9));
    adb.file.set(`${REMOTO}.di`, Buffer.from("0123456789abcdef0123456789abcdef\n"));
    await installa(nuovo(adb, dir));
    assert.deepEqual(
      adb.fatti.filter((f) => /^accoda|da capo/.test(f)),
      ["da capo", "accoda da 0"],
    );
    assert.equal(createHash("md5").update(adb.file.get(REMOTO)).digest("hex"), md5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("una copia arrivata rovinata non si installa: si toglie, e si dice", async () => {
  const { dir } = pezzi();
  try {
    const adb = pannelloFinto({ rovina: true });
    await assert.rejects(
      () => installa(nuovo(adb, dir)),
      (e) => e.perUtente && /arrivata rovinata/.test(e.message),
    );
    assert.ok(!adb.fatti.includes("pm install"));
    assert.ok(!adb.file.has(REMOTO));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("un pannello senza `md5sum` non ferma la copia: resta la misura, e la firma che guarda `pm install`", async () => {
  const { dir } = pezzi();
  try {
    const adb = pannelloFinto({ md5sum: false });
    await installa(nuovo(adb, dir));
    assert.equal(adb.fatti.at(-1), "pm install");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("se accodando non passa nemmeno un byte si torna ad `adb push`, come prima", async () => {
  const { dir, md5 } = pezzi();
  try {
    const adb = pannelloFinto({ perTentativo: [0, 0] });
    await installa(nuovo(adb, dir));
    assert.ok(adb.fatti.includes("push"));
    assert.equal(createHash("md5").update(adb.file.get(REMOTO)).digest("hex"), md5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("il tetto di tutta la copia: passato quello ci si ferma, e il resto alla volta dopo", async () => {
  const { dir } = pezzi();
  try {
    const adb = pannelloFinto({ perTentativo: [200 * KB] });
    /* Il «fermo» non scatta (un secondo): scatta il tetto. */
    const inst = nuovo(adb, dir, { copiaFerma: 1000, copiaAlMassimo: 40 });
    await assert.rejects(
      () => installa(inst),
      (e) =>
        e.perUtente &&
        /non e' finita in \d+ minuti \(arrivati 200 KB di 600 KB\)/.test(e.message) &&
        /il prossimo Aggiorna riprende da li'/.test(e.message),
    );
    assert.equal(adb.file.get(REMOTO).length, 200 * KB);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/* ── La strada diretta ── */

function conLaDiretta(adb, come) {
  adb.ncSulPannello = async () => "nc";
  adb.dirette = [];
  adb.chiuse = 0;
  adb.mandaDiretto = (_i, locale, remoto, { da = 0, segnale }) => {
    adb.dirette.push(da);
    const esito = come(adb.dirette.length - 1, da, readFileSync(locale), remoto, segnale);
    return Promise.resolve(esito).then((e) => {
      if (e && typeof e === "object")
        Object.defineProperty(e, "chiudi", { value: () => (adb.chiuse += 1), enumerable: false });
      return e;
    });
  };
  return adb;
}

test("la diretta ferma a meta' riprende per la diretta, dal byte dove era arrivata", async () => {
  const { dir, md5 } = pezzi();
  try {
    const adb = pannelloFinto();
    conLaDiretta(adb, (giro, da, tutto, remoto, segnale) => {
      const fino = giro === 0 ? 250 * KB : tutto.length;
      adb.file.set(
        remoto,
        Buffer.concat([adb.file.get(remoto) ?? Buffer.alloc(0), tutto.subarray(da, fino)]),
      );
      if (fino === tutto.length) return { byte: tutto.length };
      return new Promise((_ok, no) => {
        segnale.addEventListener("abort", () =>
          no(Object.assign(new Error("fermato"), { causa: "fermo" })),
        );
      });
    });
    const detti = [];
    await installa(nuovo(adb, dir, { indirizzoDiCasa: () => "192.168.1.8" }), detti);
    assert.deepEqual(adb.dirette, [0, 250 * KB]);
    /* Mai per adb: ne' accodando ne' con push. */
    assert.ok(!adb.fatti.some((f) => /^accoda|push/.test(f)));
    assert.ok(detti.some((t) => /MB\/s diretta/.test(t)));
    /* Chi scriveva sul pannello si chiude appena si e' vista la misura. */
    assert.equal(adb.chiuse, 1);
    assert.equal(createHash("md5").update(adb.file.get(REMOTO)).digest("hex"), md5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("il pannello che non si collega per la diretta: si va con adb, e la diretta si riprova dopo un po', non mai piu'", async () => {
  const { dir } = pezzi();
  try {
    const adb = pannelloFinto();
    let va = false;
    conLaDiretta(adb, (_giro, _da, tutto, remoto) => {
      if (!va) throw Object.assign(new Error("non si e' collegato"), { causa: "diretta" });
      adb.file.set(remoto, Buffer.from(tutto));
      return { byte: tutto.length };
    });
    const inst = nuovo(adb, dir, { indirizzoDiCasa: () => "192.168.1.8", senzaDirettaPer: 40 });
    await installa(inst);
    assert.equal(adb.dirette.length, 1);
    assert.ok(adb.fatti.includes("accoda da 0"));
    /* Subito dopo non la si riprova… */
    await installa(inst);
    assert.equal(adb.dirette.length, 1);
    /* …ma passato il suo tempo si': prima restava spenta fino al riavvio
     * dell'add-on, cioe' per giorni. */
    va = true;
    await new Promise((fatto) => setTimeout(fatto, 60));
    await installa(inst);
    assert.equal(adb.dirette.length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/* ── Perche' non ci si collega ── */

test("«non risponde» non si dice piu' per tutto: spento, chiuso e da autorizzare sono tre frasi", async () => {
  const con = (causa) =>
    new Installatore({
      adb: { provaCollegamento: async () => ({ ok: !causa, causa }) },
      cartellaDeiPezzi: tmpdir(),
    });
  assert.equal(await con("")._nonSiCollega("10.0.0.5"), "");
  assert.match(await con("non_autorizzato")._nonSiCollega("10.0.0.5"), /Consenti/);
  assert.match(await con("rifiutato")._nonSiCollega("10.0.0.5"), /ADB di rete e' chiuso/);
  assert.match(
    await con("irraggiungibile")._nonSiCollega("10.0.0.5"),
    /^Il pannello non risponde: al suo indirizzo adesso non c'e' nessuno/,
  );
  assert.match(
    await con("offline")._nonSiCollega("10.0.0.5"),
    /^Il pannello non risponde: il suo collegamento e' caduto e in un minuto non e' tornato/,
  );
  /* E il riavvio lo dice cosi', invece di «Il pannello non risponde.» */
  await assert.rejects(
    () => con("rifiutato").riavvia({ indirizzo: "10.0.0.5" }),
    (e) => e.perUtente && /la porta 5555 rifiuta/.test(e.message),
  );
  /* Un lavoro che comincia ha pazienza col collegamento caduto che adb sta
   * riprendendo: un minuto, non i tre secondi di prima. */
  let chiesta = null;
  const paziente = new Installatore({
    adb: {
      provaCollegamento: async (_i, opzioni) => {
        chiesta = opzioni;
        return { ok: true, causa: "" };
      },
    },
    cartellaDeiPezzi: tmpdir(),
  });
  await paziente._collegati("10.0.0.5");
  assert.deepEqual(chiesta, { pazienza: 60_000 });
  /* Un adb che sa dire solo si' o no (le prove vecchie): la frase di sempre. */
  const muto = new Installatore({
    adb: { connetti: async () => false },
    cartellaDeiPezzi: tmpdir(),
  });
  assert.equal(await muto._nonSiCollega("10.0.0.5"), "Il pannello non risponde.");
});

/* ── L'analisi su un pannello che smette di rispondere ── */

function pannelloCheTace(dopo) {
  const chieste = [];
  let staccati = 0;
  return {
    chieste,
    get staccati() {
      return staccati;
    },
    async connetti() {
      return true;
    },
    async root() {
      return "0";
    },
    async stacca() {
      staccati += 1;
    },
    async shell(_i, comando, { attesa = 60_000 } = {}) {
      chieste.push({ comando, attesa });
      if (chieste.length > dopo)
        throw Object.assign(new Error("adb exec-out ci ha messo troppo"), { causa: "tempo" });
      return "ok";
    },
  };
}

test("l'analisi di un pannello che smette di rispondere si ferma dopo tre silenzi, non dopo trenta", async () => {
  const adb = pannelloCheTace(2);
  const rapporto = await new Installatore({ adb, cartellaDeiPezzi: tmpdir() }).analisi({
    indirizzo: "10.0.0.5",
  });
  assert.match(rapporto, /== L'analisi si ferma qui ==\nIl pannello ha smesso di rispondere/);
  /* Due risposte, tre silenzi, un «ci sei?»: e basta. Prima erano trenta
   * domande, ognuna col suo limite: dodici minuti e passa. */
  const mute = adb.chieste.slice(2);
  assert.ok(mute.length <= 5, `troppe domande a un pannello muto: ${mute.length}`);
  assert.equal(mute.at(-1).comando, "echo vivo");
  const attesa = mute.reduce((somma, c) => somma + c.attesa, 0);
  assert.ok(attesa <= 4 * 60_000, `troppo tempo ad aspettare: ${attesa / 1000} s`);
});

test("l'analisi che nessuno aspetta piu' non continua a interrogare il pannello, e non stacca chi lo sta usando", async () => {
  const adb = pannelloCheTace(Infinity);
  let smetti = false;
  const inst = new Installatore({ adb, cartellaDeiPezzi: tmpdir() });
  /* Dopo la quinta domanda scatta il tetto di chi l'ha chiesta. */
  const shell = adb.shell.bind(adb);
  adb.shell = async (...a) => {
    if (adb.chieste.length >= 5) smetti = true;
    return shell(...a);
  };
  const rapporto = await inst.analisi({
    indirizzo: "10.0.0.5",
    smetti: () => smetti,
    lasciaCollegato: true,
  });
  assert.ok(adb.chieste.length <= 7, `ha continuato: ${adb.chieste.length} domande`);
  assert.match(rapporto, /le domande che restavano non le ho fatte/);
  assert.equal(adb.staccati, 0);
  /* Di solito, invece, alla fine si stacca. */
  const altro = pannelloCheTace(Infinity);
  await new Installatore({ adb: altro, cartellaDeiPezzi: tmpdir() }).analisi({
    indirizzo: "10.0.0.5",
    smetti: () => true,
  });
  assert.equal(altro.staccati, 1);
});

/* «La copia di GdAHome OS si era fermata a 3 MB: riprendo da li'…», e cosi'
 * fino all'errore, anche dopo un riavvio: sempre allo stesso byte. Non era la
 * rete: il pannello era pieno, e l'add-on diceva «la sua rete non regge». */
test("un pannello pieno lo si dice prima di copiare, non dopo minuti di «riprendo da li'»", async () => {
  const { dir } = pezzi();
  try {
    const adb = pannelloFinto({ liberi: () => 100 * KB });
    await assert.rejects(installa(nuovo(adb, dir)), (e) => {
      assert.match(
        e.message,
        /Sul pannello non c'e' piu' posto: per l'app GdAHome Muro servono ancora 600 KB, e ne restano liberi 100 KB/,
      );
      assert.match(e.message, /riprende da dove e' arrivata/);
      assert.doesNotMatch(e.message, /rete/);
      return true;
    });
    /* Prima si sono tolti gli avanzi nostri, e non si e' mandato niente. */
    assert.ok(adb.fatti.includes("via gli avanzi"));
    assert.ok(!adb.fatti.some((f) => /^accoda|push|pm install/.test(f)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("se togliere gli avanzi nostri fa posto, la copia va", async () => {
  const { dir, md5 } = pezzi();
  try {
    const adb = pannelloFinto({
      liberi: (_n, fatti) => (fatti.includes("via gli avanzi") ? 50 * 1024 ** 2 : 100 * KB),
    });
    await installa(nuovo(adb, dir));
    assert.ok(adb.fatti.includes("pm install"));
    assert.equal(createHash("md5").update(adb.file.get(REMOTO)).digest("hex"), md5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("una copia che si ferma perche' il pannello si e' riempito dice quello, non la rete", async () => {
  const { dir } = pezzi();
  try {
    /* All'inizio c'e' posto; poi qualcos'altro sul pannello lo prende. */
    const adb = pannelloFinto({
      perTentativo: [200 * KB, 0, 0],
      liberi: (n) => (n === 0 ? 50 * 1024 ** 2 : 0),
    });
    await assert.rejects(installa(nuovo(adb, dir)), (e) => {
      assert.match(
        e.message,
        /non c'e' piu' posto: per l'app GdAHome Muro servono ancora 400 KB, e non ne resta libero niente/,
      );
      assert.doesNotMatch(e.message, /rete/);
      return true;
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Android che non ha posto per installare lo dice in italiano", async () => {
  const { dir } = pezzi();
  try {
    const adb = pannelloFinto();
    const shell = adb.shell;
    adb.shell = async (i, c, o) =>
      c.startsWith("pm install") ? "Failure [INSTALL_FAILED_INSUFFICIENT_STORAGE]" : shell(i, c, o);
    await assert.rejects(
      installa(nuovo(adb, dir)),
      /non c'e' posto per installare l'app GdAHome Muro/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Shelly: la coda arriva solo quando si chiude il collegamento: lo si chiude, e la copia finisce", async () => {
  const { dir, md5 } = pezzi();
  try {
    const adb = pannelloFinto({ coda: "alla chiusura" });
    await installa(nuovo(adb, dir));
    assert.ok(adb.fatti.includes("chiude"));
    assert.ok(!adb.fatti.includes("push"));
    assert.equal(createHash("md5").update(adb.file.get(REMOTO)).digest("hex"), md5);
    assert.equal(adb.fatti.at(-1), "pm install");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Shelly: «arrivati 24 MB di 24 MB» e la coda non arriva mai: la si rifa' intera con adb push", async () => {
  const { dir, md5 } = pezzi();
  try {
    const adb = pannelloFinto({ coda: "persa" });
    const detti = [];
    await installa(nuovo(adb, dir), detti);
    assert.ok(detti.some((t) => /a un passo dalla fine: la rifaccio intera con adb push/.test(t)));
    assert.ok(adb.fatti.includes("push"));
    assert.equal(createHash("md5").update(adb.file.get(REMOTO)).digest("hex"), md5);
    assert.equal(adb.fatti.at(-1), "pm install");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
