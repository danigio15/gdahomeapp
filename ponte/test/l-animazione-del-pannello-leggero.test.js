/* «Il logo GdAHome non compare all'avvio», sul 4 pollici leggero (Android 13,
 * sistema «userdebug»). Sul pannello leggero GdAHome e' un'app: l'animazione
 * d'avvio la si cambia solo col root, aprendo la parte di sistema con
 * `remount` (e il riavvio che chiede la prima volta). Senza root non si tocca
 * niente, e lo si dice. Con un pannello finto: nessun pannello vero. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Installatore } from "../src/installatore-pannelli.js";
import { Pannelli } from "../src/pannelli.js";

function pezzi() {
  const dir = mkdtempSync(join(tmpdir(), "pezzi-leggero-"));
  writeFileSync(join(dir, "bootanimation-86.zip"), "animazione GdAHome da 480");
  writeFileSync(join(dir, "bootanimation-120.zip"), "animazione GdAHome da 720");
  return dir;
}

const md5 = (dir, nome) =>
  createHash("md5")
    .update(readFileSync(join(dir, nome)))
    .digest("hex");

/* Il comando dentro `su 0 sh -c '...'`, come lo scrive `scappa`. */
const dentroAlSu = (c) =>
  c.startsWith("su 0 sh -c '") ? c.slice(12, -1).replace(/'\\''/g, "'") : null;

/* Un pannello finto. `su`: "c" (su -c), "zero" (il su di Android), o niente.
 * `remount`: "riavvio" la prima volta chiede un riavvio, "bloccato" dice di
 * no, "subito" apre. */
function pannelloFinto(stato) {
  const comandi = [];
  const scritture = [];
  const rispondi = (c) => {
    if (c === "wm size") return "Physical size: 480x480";
    if (c.startsWith("for f in /product/media/bootanimation.zip"))
      return stato.dove ? `${stato.dove}\n` : "";
    if (c.startsWith("md5sum ")) return stato.md5 ? `${stato.md5}  ${stato.dove}` : "";
    if (c.includes("echo SCRIVE")) return stato.scrive ? "SCRIVE" : "";
    if (c.startsWith("remount")) {
      if (stato.remount === "bloccato") return "Device must be bootloader unlocked\nFINE 1";
      if (stato.remount === "riavvio" && !stato.riavviato)
        return "Successfully disabled verity\nNow reboot your device for settings to take effect\nFINE 0";
      stato.scrive = true;
      return "remount succeeded\nFINE 0";
    }
    if (c.includes("cp /data/local/tmp/bootanimation.zip")) {
      scritture.push(c);
      stato.md5 = stato.nostra;
      return `${stato.nostra}  ${stato.dove}`;
    }
    if (c === "getprop sys.boot_completed") return "1";
    return "";
  };
  return {
    comandi,
    scritture,
    async connetti() {
      return true;
    },
    async stacca() {},
    async push() {},
    async shell(_indirizzo, comando, { root = false } = {}) {
      comandi.push(comando);
      if (comando === "id -u") return root && stato.su === "c" ? "0" : "";
      if (comando === "su 0 id -u 2>/dev/null") return stato.su === "zero" ? "0" : "";
      const su0 = dentroAlSu(comando);
      if (su0 !== null) return stato.su === "zero" ? rispondi(su0) : "";
      if (root) return stato.su === "c" ? rispondi(comando) : "";
      return rispondi(comando);
    },
  };
}

function installatore(stato) {
  const dir = pezzi();
  stato.nostra = md5(dir, "bootanimation-86.zip");
  const adb = pannelloFinto(stato);
  const inst = new Installatore({ adb, cartellaDeiPezzi: dir });
  inst.riavvii = 0;
  inst._riavvia = async () => {
    inst.riavvii += 1;
    stato.riavviato = true;
    return true;
  };
  inst.attesaDelLeggero = { attesa: 1_000, pausa: 0, primaDi: 0 };
  return { adb, inst, fine: () => rmSync(dir, { recursive: true, force: true }) };
}

test("senza root non si tocca niente, e si dice perche'", async () => {
  const b = installatore({ su: null, dove: "/system/media/bootanimation.zip" });
  try {
    await assert.rejects(b.inst.animazioneSulLeggero({ indirizzo: "10.0.0.7" }), (e) => {
      assert.equal(e.perUtente, true);
      assert.match(e.message, /non c'e' il root/);
      return true;
    });
    assert.equal(b.adb.scritture.length, 0);
    assert.ok(!b.adb.comandi.some((c) => c.includes("remount")));
  } finally {
    b.fine();
  }
});

test("col su di Android («su 0»): remount chiede un riavvio, poi l'animazione GdAHome c'e'", async () => {
  const stato = { su: "zero", dove: "/product/media/bootanimation.zip", remount: "riavvio" };
  const b = installatore(stato);
  try {
    const esito = await b.inst.animazioneSulLeggero({ indirizzo: "10.0.0.7" });
    assert.deepEqual(esito, { fatto: true, dove: "/product/media/bootanimation.zip" });
    assert.equal(b.inst.riavvii, 1);
    /* Quella che Android sceglie, e quella di prima messa da parte. */
    assert.equal(b.adb.scritture.length, 1);
    const scritta = dentroAlSu(b.adb.scritture[0]) ?? b.adb.scritture[0];
    assert.match(
      scritta,
      /cp \/data\/local\/tmp\/bootanimation\.zip \/product\/media\/bootanimation\.zip/,
    );
    assert.match(scritta, /bootanimation\.zip\.orig/);
    /* Tutto passato dal su di Android, mai da `su -c`. */
    assert.ok(b.adb.comandi.some((c) => c.startsWith("su 0 sh -c ") && c.includes("remount")));
    /* Gia' la nostra: la volta dopo non si tocca niente. */
    const prima = b.adb.scritture.length;
    assert.deepEqual(await b.inst.animazioneSulLeggero({ indirizzo: "10.0.0.7" }), {
      gia: true,
      dove: "/product/media/bootanimation.zip",
    });
    assert.equal(b.adb.scritture.length, prima);
  } finally {
    b.fine();
  }
});

test("una parte di sistema che si apre subito: nessun riavvio", async () => {
  const b = installatore({ su: "c", dove: "", scrive: true });
  try {
    const esito = await b.inst.animazioneSulLeggero({ indirizzo: "10.0.0.7" });
    assert.deepEqual(esito, { fatto: true, dove: "/system/media/bootanimation.zip" });
    assert.equal(b.inst.riavvii, 0);
    assert.ok(!b.adb.comandi.some((c) => c.startsWith("remount")));
  } finally {
    b.fine();
  }
});

test("il programma d'avvio bloccato: remount dice di no, niente riavvio e niente scritto", async () => {
  const b = installatore({
    su: "zero",
    dove: "/system/media/bootanimation.zip",
    remount: "bloccato",
  });
  try {
    await assert.rejects(b.inst.animazioneSulLeggero({ indirizzo: "10.0.0.7" }), (e) => {
      assert.equal(e.perUtente, true);
      assert.match(e.message, /bootloader unlocked/);
      return true;
    });
    assert.equal(b.inst.riavvii, 0);
    assert.equal(b.adb.scritture.length, 0);
  } finally {
    b.fine();
  }
});

function banco(animazioneSulLeggero) {
  const dir = mkdtempSync(join(tmpdir(), "leggero-"));
  const chiamate = [];
  const pannelli = new Pannelli({
    cartella: dir,
    adb: {
      async connetti() {
        return true;
      },
      async stacca() {},
      async shell() {
        return "";
      },
    },
    installatore: {
      async animazioneSulLeggero(a) {
        chiamate.push(a);
        return animazioneSulLeggero(chiamate.length);
      },
    },
    adesso: () => 1_700_000_000_000,
  });
  const pannello = {
    id: "pm_4",
    nome: "Ingresso",
    indirizzo: "10.0.0.7",
    stato: "pronto",
    percorso: "leggero",
    dispositivo: "dm_4",
  };
  pannelli.archivio.dati.pannelli.push(pannello);
  return {
    pannelli,
    pannello,
    chiamate,
    fine: () => rmSync(dir, { recursive: true, force: true }),
  };
}

const perUtente = (m) => Object.assign(new Error(m), { perUtente: true });

test("il giro la prova una volta per pannello: un no detto dal pannello non si ripete", async () => {
  const b = banco(() => {
    throw perUtente("Su questo pannello non c'e' il root: l'animazione d'avvio e' del sistema.");
  });
  try {
    await b.pannelli._ilLogoGdAHome(b.pannello);
    await b.pannelli._ilLogoGdAHome(b.pannello);
    assert.equal(b.chiamate.length, 1);
    assert.match(b.pannelli._comEAndatoIlLogo(b.pannello), /resta quella di prima: .*root/);
  } finally {
    b.fine();
  }
});

test("un pannello che non risponde si riprova; quando e' andata, c'e' e si dice", async () => {
  const b = banco((n) => {
    if (n === 1) throw new Error("connessione caduta");
    return { fatto: true, dove: "/system/media/bootanimation.zip" };
  });
  try {
    await b.pannelli._ilLogoGdAHome(b.pannello);
    assert.match(b.pannelli._comEAndatoIlLogo(b.pannello), /andato male/);
    await b.pannelli._ilLogoGdAHome(b.pannello);
    await b.pannelli._ilLogoGdAHome(b.pannello);
    assert.equal(b.chiamate.length, 2);
    assert.match(
      b.pannelli._comEAndatoIlLogo(b.pannello),
      /c'e' l'animazione d'avvio GdAHome \(\/system\/media\/bootanimation\.zip\)/,
    );
  } finally {
    b.fine();
  }
});
