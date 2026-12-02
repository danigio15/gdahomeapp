/* Il logo dell'accensione: SONOFF via, GdAHome al suo posto, e niente altro
 * toccato.
 *
 * Un pannello finto con una partizione «resource» in memoria, fatta come
 * quella del Salone: la tabella, l'albero dei dispositivi (senza il quale il
 * pannello non parte) e quattro loghi a 256 colori — `logo.bmp` e la sua
 * gemella capovolta `logo2.bmp` (750x1334), `logo1.bmp` e `logo3.bmp`
 * (750x750). L'adb finto esegue sul serio i `dd` e gli `md5sum` che
 * l'installatore manda. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

import {
  bloccoDellaVoce,
  bmpDelLogo,
  giroRispetto,
  eCapovolta,
  giroDelloSchermo,
  leggiIlTimbro,
  pianoDelLogo,
} from "../src/il-logo-dell-accensione.js";
import { Installatore, impronteDellImmagine, tabellaRsce } from "../src/installatore-pannelli.js";

const md5 = (b) => createHash("md5").update(b).digest("hex");

/* Una BMP a 256 colori, dall'alto in basso come la vuole il disegno `pixel`
 * (x, y) → indice; tavolozza a grigi. Salvata dal basso, come le vere. */
function bmp(larga, alta, pixel) {
  const passo = Math.ceil(larga / 4) * 4;
  const dati = 14 + 40 + 1024;
  const b = Buffer.alloc(dati + passo * alta);
  b.write("BM", 0, "latin1");
  b.writeUInt32LE(b.length, 2);
  b.writeUInt32LE(dati, 10);
  b.writeUInt32LE(40, 14);
  b.writeInt32LE(larga, 18);
  b.writeInt32LE(alta, 22);
  b.writeUInt16LE(1, 26);
  b.writeUInt16LE(8, 28);
  for (let i = 0; i < 256; i += 1) b.fill(i, 54 + i * 4, 54 + i * 4 + 3);
  for (let y = 0; y < alta; y += 1)
    for (let x = 0; x < larga; x += 1) b[dati + (alta - 1 - y) * passo + x] = pixel(x, y);
  return b;
}

/* Il «SONOFF» finto: una fascia chiara con un dente sopra a sinistra, cosi'
 * diritto e capovolto si distinguono. */
const sonoff = (l, a, capovolto = false) =>
  bmp(l, a, (x, y) => {
    const [X, Y] = capovolto ? [l - 1 - x, a - 1 - y] : [x, y];
    const fascia = Y > a * 0.45 && Y < a * 0.52;
    const dente = Y > a * 0.4 && Y <= a * 0.45 && X > l * 0.2 && X < l * 0.35;
    return fascia || dente ? 250 : 5;
  });

/* La partizione: intestazione, cinque righe, e i pezzi ai loro blocchi. */
function partizione({ conImpronta = false } = {}) {
  const pezzi = [
    ["rk-kernel.dtb", Buffer.alloc(102960, 0x5a)],
    ["logo1.bmp", sonoff(750, 750)],
    ["logo2.bmp", sonoff(750, 1334, true)],
    ["logo3.bmp", sonoff(750, 750, true)],
    ["logo.bmp", sonoff(750, 1334)],
  ];
  let blocco = 13;
  const voci = pezzi.map(([nome, dati]) => {
    const v = { nome, dati, blocco };
    blocco += Math.ceil(dati.length / 512) + 1;
    return v;
  });
  const p = Buffer.alloc((blocco + 4) * 512, 0xee);
  p.fill(0, 0, 13 * 512);
  p.write("RSCE", 0, "latin1");
  p[8] = 1;
  p[9] = 1;
  p[10] = 1;
  p.writeUInt32LE(voci.length, 12);
  voci.forEach((v, i) => {
    const o = (1 + i) * 512;
    p.write("ENTR", o, "latin1");
    p.write(v.nome, o + 4, "latin1");
    if (conImpronta) {
      createHash("sha256")
        .update(v.dati)
        .digest()
        .copy(p, o + 224);
      p.writeUInt32LE(32, o + 256);
    }
    p.writeUInt32LE(v.blocco, o + 260);
    p.writeUInt32LE(v.dati.length, o + 264);
    v.dati.copy(p, v.blocco * 512);
  });
  return p;
}

/* Un adb che fa da pannello: la partizione e i file stanno in memoria, e i
 * comandi che l'installatore manda si eseguono sul serio. */
function pannelloFinto({
  conImpronta = false,
  giro = "90",
  guasto = null,
  soloLettura = false,
  /* Il toybox del Salone: «dd: conv option disabled». */
  senzaConv = false,
  /* Un dd che con `1<>` non scrive al posto giusto: la prova lo scopre. */
  apriStorto = false,
  /* Un'immagine boot con le sue risorse dentro (il Salone). */
  boot = null,
  /* Quanti `adb pull` si interrompono prima di riuscire (il Wi-Fi). */
  pullRotti = 0,
} = {}) {
  const disco = partizione({ conImpronta });
  /* Il segno di sola lettura del kernel: con lui acceso `dd` non scrive. */
  let chiusa = soloLettura;
  const giri = [];
  const pezziCopiati = [];
  let pullDaRompere = pullRotti;
  const file = new Map();
  const scritture = [];
  const P = "/dev/block/by-name/resource";
  const dischi = new Map([[P, disco]]);
  if (boot) dischi.set("/dev/block/by-name/boot", boot);
  const leggiDd = (riga) => {
    const m = /dd if=(\S+) bs=512(?: skip=(\d+))? count=(\d+)/.exec(riga);
    const da = dischi.get(m[1]) || file.get(m[1]);
    const inizio = Number(m[2] || 0) * 512;
    return da.subarray(inizio, inizio + Number(m[3]) * 512);
  };
  const adb = {
    disco,
    file,
    scritture,
    pezziCopiati,
    giri,
    get chiusa() {
      return chiusa;
    },
    async connetti() {
      return true;
    },
    async getprop(_i, nome) {
      return nome === "ro.sf.hwrotation" ? giro : "SERIALE1";
    },
    async shellBinaria(_i, riga) {
      return leggiDd(riga);
    },
    async pull(_i, remoto, locale) {
      /* Come sul pannello vero: adb pull non e' root. */
      if (!remoto.startsWith("/data/local/tmp/"))
        throw new Error(`adb: ${remoto}: Permission denied`);
      if (pullDaRompere > 0) {
        pullDaRompere -= 1;
        throw new Error(`[ 97%] ${remoto}`);
      }
      writeFileSync(locale, file.get(remoto));
    },
    async push(_i, locale, remoto) {
      file.set(remoto, readFileSync(locale));
    },
    async shell(_i, riga) {
      if (riga === "id -u") return "0";
      if (riga.startsWith("ls "))
        return [...file.keys()].filter((f) => riga.includes(f)).join("\n");
      if (/^mkdir -p \/data\/local\/gdahome && dd if=/.test(riga)) {
        const m = /dd if=(\S+) of=(\S+) bs=512 count=(\d+)/.exec(riga);
        file.set(m[2], Buffer.from(dischi.get(m[1]).subarray(0, Number(m[3]) * 512)));
        return "";
      }
      /* A pezzi: dalla copia sul pannello a /data/local/tmp. */
      if (/^dd if=(\S+) of=(\/data\/local\/tmp\/\S+) bs=512 skip=(\d+) count=(\d+)/.test(riga)) {
        const [, da, a, skip, quanti] = /^dd if=(\S+) of=(\S+) bs=512 skip=(\d+) count=(\d+)/.exec(
          riga,
        );
        const sorgente = file.get(da);
        file.set(
          a,
          Buffer.from(sorgente.subarray(skip * 512, (Number(skip) + Number(quanti)) * 512)),
        );
        pezziCopiati.push(Number(quanti));
        return "";
      }
      /* La copia passa da /data/local/tmp: adb pull non e' root, e solo da
       * li' sa leggere. */
      if (/^cp (\S+) (\S+) && chmod 644/.test(riga)) {
        const [, da, a] = /^cp (\S+) (\S+)/.exec(riga);
        if (!a.startsWith("/data/local/tmp/")) throw new Error("adb non legge li'");
        file.set(a, Buffer.from(file.get(da)));
        return "";
      }
      if (/^rm -f (\S+)$/.test(riga)) {
        file.delete(riga.slice(6));
        return "";
      }
      if (/^md5sum (\S+)$/.test(riga)) return `${md5(file.get(riga.slice(7)))}  x`;
      if (/\| md5sum$/.test(riga)) return `${md5(leggiDd(riga))}  -`;
      if (/^dd if=\/dev\/zero of=\/dev\/null .*conv=notrunc/.test(riga))
        return senzaConv ? "dd: conv option disabled\nuscita=1" : "1+0 records in\nuscita=0";
      if (riga.includes("gda-prova-dd.bin")) {
        const atteso = Buffer.alloc(8 * 512);
        atteso.write("GdAHome-prova-dd", (apriStorto ? 0 : 3) * 512, "latin1");
        return `${md5(atteso)}  /data/local/tmp/gda-prova-dd.bin`;
      }
      if (/ 1<>\/dev\/block\//.test(riga)) {
        if (!senzaConv) throw new Error("il modo «apri» solo quando conv manca");
        const m = /dd if=(\S+) bs=512 seek=(\d+) count=(\d+) /.exec(riga);
        const dove = / 1<>([^\s;]+)/.exec(riga)[1];
        let dati = file.get(m[1]).subarray(0, Number(m[3]) * 512);
        scritture.push({ blocco: Number(m[2]), blocchi: Number(m[3]), modo: "apri", dove });
        if (guasto && scritture.length === guasto) dati = Buffer.alloc(dati.length, 1);
        if (!chiusa) dati.copy(dischi.get(dove), Number(m[2]) * 512);
        return chiusa
          ? "uscita=1\ndd: write error: Operation not permitted"
          : "uscita=0\n1+0 records in";
      }
      if (/^blockdev --getro /.test(riga)) return chiusa ? "1" : "0";
      if (/^blockdev --set(rw|ro) /.test(riga)) {
        chiusa = riga.includes("--setro");
        giri.push(chiusa ? "ro" : "rw");
        return "";
      }
      if (/^dmesg/.test(riga)) return chiusa ? "mmcblk1p4: write to read-only device" : "";
      if (/^dd if=\S+ of=\/dev\/block/.test(riga)) {
        const m = /dd if=(\S+) of=(\S+) bs=512 seek=(\d+) count=(\d+)/.exec(riga);
        if (senzaConv) return "dd: conv option disabled\nuscita=1";
        if (chiusa) return "dd: /dev/block/by-name/resource: Operation not permitted\nuscita=1";
        let dati = file.get(m[1]).subarray(0, Number(m[4]) * 512);
        scritture.push({ blocco: Number(m[3]), blocchi: Number(m[4]), dove: m[2] });
        if (guasto && scritture.length === guasto) dati = Buffer.alloc(dati.length, 1);
        dati.copy(dischi.get(m[2]), Number(m[3]) * 512);
        return "";
      }
      return "";
    },
  };
  return adb;
}

/* Un timbro piccolo: un quadrato chiaro, piu' chiaro in alto a sinistra, su
 * fondo pieno — per riconoscere dove va e in che verso. */
function timbroFinto() {
  const larga = 40;
  const alta = 40;
  const testa = Buffer.alloc(14);
  testa.write("GDAL", 0, "latin1");
  testa.writeUInt16LE(larga, 4);
  testa.writeUInt16LE(alta, 6);
  testa.writeUInt16LE(750, 8);
  testa.writeUInt16LE(20, 10);
  testa.writeUInt16LE(20, 12);
  const tav = Buffer.alloc(768);
  for (let i = 0; i < 256; i += 1) tav.fill(i, i * 3, i * 3 + 3);
  const indici = Buffer.alloc(larga * alta);
  for (let y = 0; y < alta; y += 1)
    for (let x = 0; x < larga; x += 1) indici[y * larga + x] = x < 10 && y < 10 ? 250 : 120;
  return gzipSync(Buffer.concat([testa, tav, indici]));
}

function installatore(adb) {
  const pezzi = mkdtempSync(join(tmpdir(), "logo-pezzi-"));
  const copie = mkdtempSync(join(tmpdir(), "logo-copie-"));
  writeFileSync(join(pezzi, "logo-gdahome.bin"), timbroFinto());
  const ins = new Installatore({ adb, cartellaDeiPezzi: pezzi, cartellaDelleCopie: copie });
  ins._pulisci = () => {
    rmSync(pezzi, { recursive: true, force: true });
    rmSync(copie, { recursive: true, force: true });
  };
  ins._copie = copie;
  return ins;
}

/* Il pixel diritto (x, y) di una BMP. */
function pixel(b, x, y) {
  const larga = b.readInt32LE(18);
  const alta = Math.abs(b.readInt32LE(22));
  const passo = Math.ceil(larga / 4) * 4;
  return b[b.readUInt32LE(10) + (alta - 1 - y) * passo + x];
}

test("il timbro si legge, e il giro viene da ro.sf.hwrotation", () => {
  const t = leggiIlTimbro(timbroFinto());
  assert.equal(t.larga, 40);
  assert.equal(t.lato, 750);
  assert.equal(leggiIlTimbro(Buffer.from("niente")), null);
  assert.equal(giroDelloSchermo("90\n"), 90);
  assert.equal(giroDelloSchermo(""), 0);
  assert.equal(giroDelloSchermo("45"), 0);
});

test("la BMP nuova e' lunga come l'originale, e il disegno gira come lo schermo", () => {
  const t = leggiIlTimbro(timbroFinto());
  const originale = sonoff(750, 1334);
  const fatta = bmpDelLogo(originale, t, { giro: 90 });
  assert.equal(fatta.length, originale.length);
  /* L'intestazione resta quella. */
  assert.deepEqual(fatta.subarray(0, 54), originale.subarray(0, 54));
  /* Diritto (1334x750, in orizzontale) il marchio sta a meta' larghezza e al
   * 42% d'altezza, cioe' (667, 315); girato di un quarto in senso orario,
   * nella BMP verticale sta in (750-1-315, 667). E l'angolo chiaro del
   * timbro, in alto a sinistra da diritto, va in alto a destra. */
  assert.equal(pixel(fatta, 750 - 1 - 315, 667), 120);
  assert.equal(pixel(fatta, 750 - 1 - 315 + 15, 667 - 15), 250);
  assert.equal(pixel(fatta, 10, 10), 0);
  /* Capovolta: l'angolo chiaro dall'altra parte. */
  const capovolta = bmpDelLogo(originale, t, { giro: 270 });
  assert.equal(pixel(capovolta, 315 - 15, 1334 - 1 - 667 + 15), 250);
  assert.throws(() => bmpDelLogo(Buffer.from("BMx"), t), /stampo non buono/);
});

test("le gemelle capovolte si riconoscono, e si fanno capovolte", () => {
  assert.equal(eCapovolta(sonoff(750, 1334), sonoff(750, 1334, true)), true);
  assert.equal(eCapovolta(sonoff(750, 1334), sonoff(750, 1334)), false);
  const t = leggiIlTimbro(timbroFinto());
  const voci = tabellaRsce(partizione());
  const disco = partizione();
  const originali = new Map(
    voci.map((v) => [v.nome, disco.subarray(v.blocco * 512, v.blocco * 512 + v.byte)]),
  );
  const { scrivere, saltati } = pianoDelLogo(voci, originali, t, { giro: 90 });
  assert.deepEqual(saltati, []);
  const giri = Object.fromEntries(scrivere.map((p) => [p.nome, p.giro]));
  assert.deepEqual(giri, { "logo1.bmp": 90, "logo2.bmp": 270, "logo3.bmp": 270, "logo.bmp": 90 });
  const capovolti = pianoDelLogo(voci, originali, t, { giro: 90, capovolto: true }).scrivere;
  assert.equal(capovolti.find((p) => p.nome === "logo.bmp").giro, 270);
});

test("l'impronta della riga si rifa' col file nuovo, e una che non so fare ferma tutto", () => {
  const riga = Buffer.alloc(512, 7);
  const dati = Buffer.from("nuovo");
  const nuova = bloccoDellaVoce(riga, { hashSize: 32 }, dati);
  assert.deepEqual(nuova.subarray(224, 256), createHash("sha256").update(dati).digest());
  assert.deepEqual(nuova.subarray(0, 224), riga.subarray(0, 224));
  assert.equal(bloccoDellaVoce(riga, { hashSize: 0 }, dati), null);
  assert.throws(() => bloccoDellaVoce(riga, { hashSize: 16 }, dati), /non so farla/);
});

test("GdAHome al posto di SONOFF: prima la copia, poi solo i loghi, e tutto riletto", async () => {
  const adb = pannelloFinto();
  const prima = Buffer.from(adb.disco);
  const ins = installatore(adb);
  try {
    const esito = await ins.logoDellAccensione({ indirizzo: "192.168.1.100", cosa: "gdahome" });
    assert.equal(esito.logo, "diritto");
    assert.equal(esito.giro, 90);
    assert.deepEqual(esito.scritti.sort(), ["logo.bmp", "logo1.bmp", "logo2.bmp", "logo3.bmp"]);
    /* La copia c'e', sul pannello e nell'add-on, ed e' quella di prima. */
    const copia = readFileSync(join(ins._copie, "logo-dell-accensione", "resource-SERIALE1.img"));
    assert.deepEqual(copia, prima.subarray(0, copia.length));
    assert.ok(adb.file.has("/data/local/gdahome/resource-originale.img"));
    /* Fuori dai loghi non e' cambiato un byte: tabella, albero dei
     * dispositivi, e la coda dei blocchi. */
    const voci = tabellaRsce(prima);
    const dtb = voci.find((v) => v.nome === "rk-kernel.dtb");
    assert.deepEqual(
      adb.disco.subarray(0, (dtb.blocco + Math.ceil(dtb.byte / 512)) * 512),
      prima.subarray(0, (dtb.blocco + Math.ceil(dtb.byte / 512)) * 512),
    );
    for (const v of voci.filter((u) => u.nome.startsWith("logo"))) {
      const fine = v.blocco * 512 + v.byte;
      const blocchi = (v.blocco + Math.ceil(v.byte / 512)) * 512;
      assert.deepEqual(adb.disco.subarray(fine, blocchi), prima.subarray(fine, blocchi));
      assert.notDeepEqual(
        adb.disco.subarray(v.blocco * 512, fine),
        prima.subarray(v.blocco * 512, fine),
      );
      /* E l'intestazione della BMP e' quella di prima. */
      assert.deepEqual(
        adb.disco.subarray(v.blocco * 512, v.blocco * 512 + 54),
        prima.subarray(v.blocco * 512, v.blocco * 512 + 54),
      );
    }
    /* Ogni scrittura e' dentro un logo. */
    for (const s of adb.scritture)
      assert.ok(
        voci.some(
          (v) =>
            v.nome.startsWith("logo") &&
            s.blocco === v.blocco &&
            s.blocchi === Math.ceil(v.byte / 512),
        ),
        `scrittura fuori posto al blocco ${s.blocco}`,
      );

    /* Di nuovo: c'e' gia', non si riscrive. */
    const ancora = await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
    assert.equal(ancora.gia, true);

    /* Capovolto, e poi diritto di nuovo. */
    assert.equal(
      (await ins.logoDellAccensione({ indirizzo: "x", cosa: "gira" })).logo,
      "capovolto",
    );
    assert.equal((await ins.logoDellAccensione({ indirizzo: "x", cosa: "gira" })).logo, "diritto");

    /* E SONOFF torna com'era, al byte. */
    const via = await ins.logoDellAccensione({ indirizzo: "x", cosa: "sonoff" });
    assert.equal(via.logo, "sonoff");
    assert.deepEqual(adb.disco, prima);
  } finally {
    ins._pulisci();
  }
});

test("con l'impronta nella tabella, la riga si aggiorna e torna com'era", async () => {
  const adb = pannelloFinto({ conImpronta: true });
  const prima = Buffer.from(adb.disco);
  const ins = installatore(adb);
  try {
    await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
    const voci = tabellaRsce(adb.disco);
    for (const v of voci.filter((u) => u.nome.startsWith("logo"))) {
      const o = v.posto * 512;
      const dati = adb.disco.subarray(v.blocco * 512, v.blocco * 512 + v.byte);
      assert.deepEqual(
        adb.disco.subarray(o + 224, o + 256),
        createHash("sha256").update(dati).digest(),
        v.nome,
      );
    }
    await ins.logoDellAccensione({ indirizzo: "x", cosa: "sonoff" });
    assert.deepEqual(adb.disco, prima);
  } finally {
    ins._pulisci();
  }
});

test("una scrittura che non si rilegge uguale rimette l'originale e si ferma", async () => {
  const adb = pannelloFinto({ guasto: 1 });
  const prima = Buffer.from(adb.disco);
  const ins = installatore(adb);
  try {
    await assert.rejects(
      ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" }),
      /non si rilegge uguale \(la rilettura e' diversa; dd: niente\)\. Ho rimesso l'originale/,
    );
    assert.deepEqual(adb.disco, prima);
  } finally {
    ins._pulisci();
  }
});

test("un logo che non e' ne' SONOFF ne' il nostro non si tocca", async () => {
  const adb = pannelloFinto();
  const ins = installatore(adb);
  try {
    /* La copia si fa con SONOFF sopra; poi qualcun altro cambia il logo. */
    await ins.logoDellAccensione({ indirizzo: "x", cosa: "sonoff" });
    const voci = tabellaRsce(adb.disco);
    const logo = voci.find((v) => v.nome === "logo.bmp");
    adb.disco.fill(3, logo.blocco * 512 + 2000, logo.blocco * 512 + 3000);
    const dopo = Buffer.from(adb.disco);
    await assert.rejects(
      ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" }),
      /non lo tocco/,
    );
    assert.deepEqual(adb.disco, dopo);
    /* Ma SONOFF dalla copia si puo' rimettere. */
    await ins.logoDellAccensione({ indirizzo: "x", cosa: "sonoff" });
    assert.notDeepEqual(adb.disco, dopo);
  } finally {
    ins._pulisci();
  }
});

test("senza la partizione che conosco, non si tocca niente", async () => {
  const adb = pannelloFinto();
  adb.shellBinaria = async () => Buffer.alloc(512 * 64);
  const ins = installatore(adb);
  try {
    await assert.rejects(
      ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" }),
      /logo in un formato che non conosco/,
    );
    assert.equal(adb.scritture.length, 0);
    assert.deepEqual(readdirSync(ins._copie), []);
  } finally {
    ins._pulisci();
  }
});

test("una copia che non corrisponde piu' alla partizione ferma tutto", async () => {
  const adb = pannelloFinto();
  const ins = installatore(adb);
  try {
    mkdirSync(join(ins._copie, "logo-dell-accensione"), { recursive: true });
    writeFileSync(
      join(ins._copie, "logo-dell-accensione", "resource-SERIALE1.img"),
      Buffer.alloc(4096),
    );
    await assert.rejects(
      ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" }),
      /non corrisponde piu'/,
    );
    assert.equal(adb.scritture.length, 0);
  } finally {
    ins._pulisci();
  }
});

test("per rimettere SONOFF senza copia non si fa niente, e la copia non si crea", async () => {
  const adb = pannelloFinto();
  const prima = Buffer.from(adb.disco);
  const ins = installatore(adb);
  try {
    const esito = await ins.logoDellAccensione({
      indirizzo: "x",
      cosa: "sonoff",
      soloConLaCopia: true,
    });
    assert.equal(esito.fatto, false);
    assert.equal(esito.senzaCopia, true);
    assert.equal(adb.file.size, 0);
    assert.equal(adb.scritture.length, 0);
    assert.deepEqual(adb.disco, prima);
  } finally {
    ins._pulisci();
  }
});

/* L'86: quattro loghi 480x480, con tavolozze corte (239 e 210 colori), e tre
 * che sono la stessa icona in tre versi. */
function bmpCorta(larga, alta, colori, pixel) {
  const passo = Math.ceil(larga / 4) * 4;
  const dati = 14 + 40 + colori * 4;
  const b = Buffer.alloc(dati + passo * alta + 2);
  b.write("BM", 0, "latin1");
  b.writeUInt32LE(b.length, 2);
  b.writeUInt32LE(dati, 10);
  b.writeUInt32LE(40, 14);
  b.writeInt32LE(larga, 18);
  b.writeInt32LE(alta, 22);
  b.writeUInt16LE(1, 26);
  b.writeUInt16LE(8, 28);
  b.writeUInt32LE(colori, 46);
  for (let i = 0; i < colori; i += 1)
    b.fill(Math.round((i * 255) / (colori - 1)), 54 + i * 4, 54 + i * 4 + 3);
  for (let y = 0; y < alta; y += 1)
    for (let x = 0; x < larga; x += 1) b[dati + (alta - 1 - y) * passo + x] = pixel(x, y);
  return b;
}
/* Un'icona «L» in alto a sinistra, girata di `giro` in senso orario. */
const icona = (giro) => (x, y) => {
  const n = 480;
  const [X, Y] =
    giro === 90
      ? [y, n - 1 - x]
      : giro === 180
        ? [n - 1 - x, n - 1 - y]
        : giro === 270
          ? [n - 1 - y, x]
          : [x, y];
  const l =
    (X > 100 && X < 160 && Y > 100 && Y < 380) || (X > 100 && X < 300 && Y > 320 && Y < 380);
  return l ? 200 : 3;
};

test("l'86: tavolozze corte, e le icone girate di un quarto si riconoscono", () => {
  const t = leggiIlTimbro(timbroFinto());
  const originali = new Map([
    ["logo1.bmp", bmpCorta(480, 480, 239, icona(0))],
    ["logo2.bmp", bmpCorta(480, 480, 239, icona(90))],
    ["logo3.bmp", bmpCorta(480, 480, 239, icona(270))],
    [
      "logo.bmp",
      bmpCorta(480, 480, 210, (x, y) => (y > 200 && y < 260 && x > 60 && x < 420 ? 200 : 3)),
    ],
  ]);
  let blocco = 100;
  const voci = [...originali].map(([nome, b]) => {
    const v = { nome, blocco, byte: b.length };
    blocco += Math.ceil(b.length / 512) + 1;
    return v;
  });
  const { scrivere, saltati } = pianoDelLogo(voci, originali, t, { giro: 0 });
  assert.deepEqual(saltati, []);
  const giri = Object.fromEntries(scrivere.map((p) => [p.nome, p.giro]));
  assert.deepEqual(giri, { "logo.bmp": 0, "logo1.bmp": 0, "logo2.bmp": 90, "logo3.bmp": 270 });
  for (const p of scrivere) {
    const o = originali.get(p.nome);
    /* Stessa lunghezza, stessa intestazione, e nessun indice oltre la
     * tavolozza corta. */
    assert.equal(p.dati.length, o.length);
    assert.deepEqual(p.dati.subarray(0, 54), o.subarray(0, 54));
    const colori = o.readUInt32LE(46);
    const dati = o.readUInt32LE(10);
    const pixel = p.dati.subarray(dati, dati + 480 * 480);
    assert.ok(
      pixel.reduce((m, v) => Math.max(m, v), 0) < colori,
      `${p.nome}: indice oltre la tavolozza`,
    );
  }
  assert.equal(giroRispetto(originali.get("logo1.bmp"), originali.get("logo2.bmp")), 90);
  assert.equal(giroRispetto(originali.get("logo1.bmp"), originali.get("logo.bmp")), null);
});

/* Una partizione che il kernel tiene in sola lettura: si apre, si scrive, si
 * richiude com'era. */
test("la partizione in sola lettura si apre per scrivere e si richiude", async () => {
  const adb = pannelloFinto({ soloLettura: true });
  const ins = installatore(adb);
  try {
    const esito = await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
    assert.equal(esito.logo, "diritto");
    assert.ok(adb.scritture.length > 0);
    assert.equal(adb.chiusa, true);
    assert.deepEqual(new Set(adb.giri), new Set(["rw", "ro"]));
    assert.equal(adb.giri.at(-1), "ro");
  } finally {
    ins._pulisci();
  }
});

/* Il Salone: il toybox non conosce conv=notrunc («conv option disabled»).
 * Si scrive con `1<>`, dopo averlo provato su un file usa e getta. */
test("dd senza conv: si scrive con <>, provato prima su un file", async () => {
  const adb = pannelloFinto({ senzaConv: true });
  const ins = installatore(adb);
  try {
    const esito = await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
    assert.equal(esito.logo, "diritto");
    assert.ok(adb.scritture.length > 0);
    assert.ok(adb.scritture.every((w) => w.modo === "apri"));
    /* E si rilegge per quello che e': il nostro. */
    const ancora = await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
    assert.equal(ancora.gia, true);
  } finally {
    ins._pulisci();
  }
});

/* Se anche la prova con <> non torna, non si scrive niente. */
test("dd senza conv e <> che non scrive al posto giusto: non si tocca niente", async () => {
  const adb = pannelloFinto({ senzaConv: true, apriStorto: true });
  const prima = Buffer.from(adb.disco);
  const ins = installatore(adb);
  try {
    await assert.rejects(
      ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" }),
      /non sa scrivere a meta' di un file/,
    );
    assert.equal(adb.scritture.length, 0);
    assert.deepEqual(adb.disco, prima);
  } finally {
    ins._pulisci();
  }
});

/* Il logo che si vede all'accensione puo' stare dentro l'immagine `boot`
 * (la parte «second»): l'analisi la legge e la mostra. */
test("l'analisi legge le risorse dentro l'immagine boot", async () => {
  const pagina = 2048;
  const kernel = 5000;
  const risorse = partizione();
  const boot = Buffer.alloc(pagina * (1 + Math.ceil(kernel / pagina)) + risorse.length);
  boot.write("ANDROID!", 0, "latin1");
  boot.writeUInt32LE(kernel, 8);
  boot.writeUInt32LE(0, 16);
  boot.writeUInt32LE(risorse.length, 24);
  boot.writeUInt32LE(pagina, 36);
  risorse.copy(boot, pagina * (1 + Math.ceil(kernel / pagina)));
  const adb = {
    async shellBinaria(_i, riga) {
      const m = /dd if=(\S+) bs=512(?: skip=(\d+))? count=(\d+)/.exec(riga);
      if (!m[1].endsWith("/boot")) return Buffer.alloc(0);
      const da = Number(m[2] || 0) * 512;
      return boot.subarray(da, da + Number(m[3]) * 512);
    },
  };
  const ins = installatore(adb);
  try {
    const detto = await ins._leRisorseDentro("x", "boot");
    const blocco0 = (pagina * (1 + Math.ceil(kernel / pagina))) / 512;
    assert.match(detto, new RegExp(`^-- dentro boot: risorse al blocco ${blocco0} `));
    assert.match(detto, /logo\.bmp: blocco \d+, \d+ byte · \d+x\d+, 8 bit, compressione 0\n/);
    assert.match(await ins._leRisorseDentro("x", "recovery"), /non e' un'immagine Android/);
  } finally {
    ins._pulisci();
  }
});

/* Un'immagine boot come quella del Salone: testata «ANDROID!», kernel, e le
 * risorse (la tabella RSCE coi loghi SONOFF) nella parte «second», con
 * l'impronta di mkbootimg nella testata. */
function immagineBoot({ impronta = "giusta", ricetta = null, versione = 0 } = {}) {
  const pagina = 2048;
  const kernel = Buffer.alloc(5000, 7);
  const risorse = partizione();
  const inizioSecond = pagina * (1 + Math.ceil(kernel.length / pagina));
  const img = Buffer.alloc(inizioSecond + risorse.length + 4096 + 8192);
  img.write("ANDROID!", 0, "latin1");
  img.writeUInt32LE(versione, 40);
  if (versione === 2) {
    /* Il dtb dopo la second, nell'impronta anche lui. */
    const inizioDtb = inizioSecond + pagina * Math.ceil(risorse.length / pagina);
    img.writeUInt32LE(0, 1632);
    img.writeUInt32LE(3000, 1648);
    img.fill(5, inizioDtb, inizioDtb + 3000);
  }
  img.writeUInt32LE(kernel.length, 8);
  img.writeUInt32LE(0, 16);
  img.writeUInt32LE(risorse.length, 24);
  img.writeUInt32LE(pagina, 36);
  kernel.copy(img, pagina);
  risorse.copy(img, inizioSecond);
  const id = impronteDellImmagine(img, ricetta).nuova;
  if (impronta === "giusta") id.copy(img, 576);
  if (impronta === "strana") Buffer.alloc(32, 9).copy(img, 576);
  return img;
}

test("il logo si scrive anche dentro boot, e l'impronta della testata si rifa'", async () => {
  const boot = immagineBoot();
  const adb = pannelloFinto({ boot });
  const ins = installatore(adb);
  try {
    const esito = await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
    assert.equal(esito.logo, "diritto");
    assert.equal(esito.boot.fatto, true);
    assert.ok(esito.scritti.some((n) => n.startsWith("boot/")));
    /* La testata nuova torna coi dati nuovi. */
    assert.equal(impronteDellImmagine(boot).valida, true);
    assert.ok(adb.scritture.some((w) => w.dove.endsWith("/boot") && w.blocco === 0));
    /* E la seconda volta non si riscrive niente. */
    const prima = adb.scritture.length;
    const ancora = await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
    assert.equal(ancora.gia, true);
    assert.equal(adb.scritture.length, prima);
  } finally {
    ins._pulisci();
  }
});

/* Il Salone: l'impronta della testata non torna con nessuna ricetta sui dati
 * di adesso, e il pannello si accende lo stesso: il programma d'avvio non la
 * controlla. Si scrivono i loghi, la testata resta com'era. */
test("un boot con l'impronta gia' vecchia: i loghi si scrivono, la testata resta", async () => {
  const boot = immagineBoot({ impronta: "strana" });
  const testata = Buffer.from(boot.subarray(0, 2048));
  const adb = pannelloFinto({ boot });
  const ins = installatore(adb);
  try {
    const esito = await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
    assert.equal(esito.boot.fatto, true);
    assert.ok(esito.scritti.some((n) => n.startsWith("boot/")));
    assert.deepEqual(boot.subarray(0, 2048), testata);
    assert.ok(adb.scritture.every((w) => !(w.dove.endsWith("/boot") && w.blocco === 0)));
  } finally {
    ins._pulisci();
  }
});

test("un boot senza impronta si scrive e la testata resta com'era", async () => {
  const boot = immagineBoot({ impronta: "vuota" });
  const adb = pannelloFinto({ boot });
  const ins = installatore(adb);
  try {
    const esito = await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
    assert.equal(esito.boot.fatto, true);
    assert.ok(boot.subarray(576, 608).every((b) => b === 0));
    assert.ok(adb.scritture.every((w) => !(w.dove.endsWith("/boot") && w.blocco === 0)));
  } finally {
    ins._pulisci();
  }
});

/* Dentro boot e' tutto o niente: un pezzo che non si rilegge rimette come
 * prima anche quelli gia' scritti, e l'immagine torna identica. */
test("un errore dentro boot rimette tutto boot com'era", async () => {
  const boot = immagineBoot();
  const prima = Buffer.from(boot);
  /* I quattro loghi di resource, poi il primo di boot; il secondo si guasta. */
  const adb = pannelloFinto({ boot, guasto: 6 });
  const ins = installatore(adb);
  try {
    await assert.rejects(
      ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" }),
      /dentro boot no: .*non si rilegge uguale/,
    );
    assert.deepEqual(boot, prima);
  } finally {
    ins._pulisci();
  }
});

/* La copia arriva a pezzi da 4 MB, e un pezzo interrotto si rimanda. */
test("la copia arriva a pezzi, e un pull interrotto si riprova", async () => {
  const boot = immagineBoot();
  const adb = pannelloFinto({ boot, pullRotti: 2 });
  const ins = installatore(adb);
  try {
    const esito = await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
    assert.equal(esito.boot.fatto, true);
    assert.ok(adb.pezziCopiati.every((n) => n <= 8192));
  } finally {
    ins._pulisci();
  }
});

/* I Rockchip a volte fanno l'impronta con SHA-256, o con la testata v2 e il
 * dtb dentro: la ricetta giusta si trova sulla copia e si usa per rifarla. */
for (const [nome, opzioni] of [
  ["SHA-256", { ricetta: { algoritmo: "sha256", quanti: 3, misure: true } }],
  ["testata v2 col dtb", { versione: 2, ricetta: { algoritmo: "sha1", quanti: 5, misure: true } }],
]) {
  test(`boot con l'impronta ${nome}: si riconosce e si rifa' uguale`, async () => {
    const boot = immagineBoot(opzioni);
    const adb = pannelloFinto({ boot });
    const ins = installatore(adb);
    try {
      const esito = await ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" });
      assert.equal(esito.boot.fatto, true);
      const dopo = impronteDellImmagine(boot);
      assert.equal(dopo.valida, true);
      assert.deepEqual(dopo.ricetta, opzioni.ricetta);
    } finally {
      ins._pulisci();
    }
  });
}

test("se nemmeno la ricerca della partizione ha risposto, non si dice che il pannello non ce l'ha", async () => {
  /* Il pannello col Wi-Fi in difficolta': la ricerca del nome non torna e la
   * lettura neppure. Diceva «non ha la partizione del logo che conosco», che
   * e' un'altra cosa — e non si sarebbe piu' riprovato. */
  const adb = pannelloFinto();
  adb.shellBinaria = async () => {
    throw Object.assign(new Error("adb exec-out ci ha messo troppo"), { causa: "tempo" });
  };
  const shell = adb.shell.bind(adb);
  adb.shell = async (indirizzo, comando, opzioni) => {
    if (/by-name\/resource; do/.test(comando))
      throw Object.assign(new Error("adb exec-out ci ha messo troppo"), { causa: "tempo" });
    return shell(indirizzo, comando, opzioni);
  };
  const ins = installatore(adb);
  try {
    await assert.rejects(
      ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" }),
      /Non sono riuscito a leggere la partizione del logo: riprova fra poco/,
    );
    assert.equal(adb.scritture.length, 0);
  } finally {
    ins._pulisci();
  }
});

test("una lettura del logo che non riesce non dice «non c'e'»: si riprova e si dice di riprovare", async () => {
  const adb = pannelloFinto();
  let letture = 0;
  adb.shellBinaria = async () => {
    letture += 1;
    throw new Error("device offline");
  };
  const shell = adb.shell.bind(adb);
  adb.shell = async (indirizzo, comando, opzioni) =>
    /by-name\/resource; do/.test(comando)
      ? "/dev/block/platform/ff390000.dwmmc/by-name/resource\n"
      : shell(indirizzo, comando, opzioni);
  const ins = installatore(adb);
  try {
    await assert.rejects(
      ins.logoDellAccensione({ indirizzo: "x", cosa: "gdahome" }),
      /Non sono riuscito a leggere la partizione del logo/,
    );
    assert.equal(letture, 2);
    assert.equal(adb.scritture.length, 0);
  } finally {
    ins._pulisci();
  }
});
