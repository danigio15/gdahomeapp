/* «Rimane su Shelly, lo butto via.» Sullo Shelly Wall Display X2 il software
 * dello Shelly, all'accensione, ferma a forza GdAHome OS e GdAHome Muro: da
 * dentro il pannello niente di nostro riparte. Lo fa l'add-on: un pannello
 * leggero, abbinato e non collegato, col software dello Shelly e acceso da
 * almeno un minuto, si riapre su GdAHome. Qui si difende che lo faccia, e che
 * non lo faccia quando non serve o quando qualcuno ha aperto lo Shelly
 * apposta. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Pannelli } from "../src/pannelli.js";
import {
  Installatore,
  ATTESA_DOPO_L_ACCENSIONE,
  VOLTE_PER_ACCENSIONE,
} from "../src/installatore-pannelli.js";

const AVVIO = "6f1c2d3e-0000-4000-8000-000000000001";
const SHELLY_DAVANTI =
  "  mResumedActivity: ActivityRecord{1 u0 cloud.shelly.stargate/.ui.MainActivity t5}";
const GDAHOME_DAVANTI =
  "  mResumedActivity: ActivityRecord{2 u0 com.gdahome.os/.ui.AvvioActivity t7}";

/* Un pannello finto: cosa risponde e cosa gli si e' chiesto. */
function adbFinto(stato) {
  const comandi = [];
  return {
    comandi,
    async connetti() {
      return stato.raggiungibile !== false;
    },
    async stacca() {},
    async shell(_indirizzo, comando) {
      comandi.push(comando);
      if (comando.startsWith("cat /proc/sys/kernel/random/boot_id"))
        return [
          stato.avvio || AVVIO,
          String(stato.acceso ?? 120),
          ...(stato.shelly === false ? [] : ["package:/system/priv-app/Stargate/Stargate.apk"]),
          stato.davanti || SHELLY_DAVANTI,
        ].join("\n");
      if (comando.startsWith("am start")) stato.davanti = GDAHOME_DAVANTI;
      return "";
    },
  };
}

const riaperture = (adb) => adb.comandi.filter((c) => c.startsWith("am start"));

test("lo Shelly davanti un minuto dopo l'accensione: si riapre GdAHome", async () => {
  const stato = { acceso: ATTESA_DOPO_L_ACCENSIONE + 10 };
  const adb = adbFinto(stato);
  const inst = new Installatore({ adb, cartellaDeiPezzi: tmpdir() });
  const r = await inst.riportaDopoLAccensione("10.0.0.5");
  assert.deepEqual(r, { esito: "riportata", avvio: AVVIO });
  assert.equal(riaperture(adb).length, 1);
  assert.match(riaperture(adb)[0], /com\.gdahome\.os\/\.ui\.AvvioActivity/);
  assert.match(riaperture(adb)[0], /category\.HOME/);
});

test("appena acceso si aspetta: lo Shelly ferma le altre app quando parte", async () => {
  const adb = adbFinto({ acceso: 12 });
  const inst = new Installatore({ adb, cartellaDeiPezzi: tmpdir() });
  assert.equal((await inst.riportaDopoLAccensione("10.0.0.5")).esito, "presto");
  assert.equal(riaperture(adb).length, 0);
});

test("GdAHome gia' davanti, un pannello senza Shelly, uno che non risponde: niente", async () => {
  for (const [stato, esito] of [
    [{ davanti: GDAHOME_DAVANTI }, "davanti"],
    [{ shelly: false }, "non-shelly"],
    [{ raggiungibile: false }, "irraggiungibile"],
  ]) {
    const adb = adbFinto(stato);
    const inst = new Installatore({ adb, cartellaDeiPezzi: tmpdir() });
    assert.equal((await inst.riportaDopoLAccensione("10.0.0.5")).esito, esito);
    assert.equal(riaperture(adb).length, 0, esito);
  }
});

function banco(stato, collegato) {
  const dir = mkdtempSync(join(tmpdir(), "guardiano-"));
  const adb = adbFinto(stato);
  const tempo = { ora: 1_700_000_000_000 };
  const pannelli = new Pannelli({
    cartella: dir,
    adb,
    installatore: new Installatore({ adb, cartellaDeiPezzi: tmpdir() }),
    adesso: () => tempo.ora,
    collegamenti: () => (collegato.si ? [{ da: "10.0.0.5", daCasa: true, entratoIl: 1 }] : []),
  });
  pannelli.archivio.dati.pannelli.push(
    {
      id: "pm_shelly",
      nome: "Ingresso",
      indirizzo: "10.0.0.5",
      stato: "pronto",
      percorso: "leggero",
      dispositivo: "dm_shelly",
    },
    /* Un NSPanel col sistema GdAHome OS: il guardiano non lo guarda. */
    { id: "pm_ns", nome: "Salone", indirizzo: "10.0.0.6", stato: "pronto", dispositivo: "dm_ns" },
  );
  return { adb, pannelli, tempo, fine: () => rmSync(dir, { recursive: true, force: true }) };
}

test("il guardiano: riapre, poi GdAHome si collega e per quell'accensione basta", async () => {
  const stato = { acceso: 90 };
  const collegato = { si: false };
  const b = banco(stato, collegato);
  try {
    assert.deepEqual(await b.pannelli.guardaLeAccensioni(), ["pm_shelly"]);
    assert.equal(riaperture(b.adb).length, 1);
    /* GdAHome si collega alla casa: il guardiano non bussa nemmeno. */
    collegato.si = true;
    const prima = b.adb.comandi.length;
    assert.deepEqual(await b.pannelli.guardaLeAccensioni(), []);
    assert.equal(b.adb.comandi.length, prima);
    /* Poi qualcuno apre lo Shelly apposta, e GdAHome si stacca: stessa
     * accensione, non lo si riporta indietro. */
    collegato.si = false;
    stato.davanti = SHELLY_DAVANTI;
    b.tempo.ora += 10 * 60_000;
    assert.deepEqual(await b.pannelli.guardaLeAccensioni(), []);
    assert.equal(riaperture(b.adb).length, 1);
    /* Un'accensione nuova: si riapre di nuovo. */
    stato.avvio = "6f1c2d3e-0000-4000-8000-000000000002";
    b.tempo.ora += 10 * 60_000;
    assert.deepEqual(await b.pannelli.guardaLeAccensioni(), ["pm_shelly"]);
    assert.equal(riaperture(b.adb).length, 2);
  } finally {
    b.fine();
  }
});

test("il guardiano: se lo Shelly si riprende lo schermo, al piu' qualche volta per accensione", async () => {
  const stato = { acceso: 90 };
  const b = banco(stato, { si: false });
  try {
    for (let i = 0; i < VOLTE_PER_ACCENSIONE + 3; i += 1) {
      stato.davanti = SHELLY_DAVANTI;
      await b.pannelli.guardaLeAccensioni();
      b.tempo.ora += 10 * 60_000;
    }
    assert.equal(riaperture(b.adb).length, VOLTE_PER_ACCENSIONE);
  } finally {
    b.fine();
  }
});

/* «Rimane il pulsante di Shelly visibile»: lo Stargate gira come sistema, e
 * il permesso di disegnare sopra non glielo si toglie. La diagnosi dice quale
 * suo pezzo disegna il pulsante, senza fermarsi dove lo Stargate non c'e'. */
test("la diagnosi cerca chi disegna il pulsante dello Shelly", async () => {
  const comandi = [];
  const adb = {
    async connetti() {
      return true;
    },
    async stacca() {},
    async root() {
      return "";
    },
    async shell(_i, c) {
      comandi.push(c);
      return "";
    },
  };
  const inst = new Installatore({ adb, cartellaDeiPezzi: tmpdir() });
  const rapporto = await inst.analisi({ indirizzo: "10.0.0.5" });
  assert.match(rapporto, /== Il pulsante dello Shelly ==/);
  const quello = comandi.find((c) => c.includes("dumpsys activity services cloud.shelly.stargate"));
  assert.ok(quello);
  assert.match(quello, /^if ! pm path cloud\.shelly\.stargate/);
  assert.doesNotMatch(quello, /\bexit\b/);
});
