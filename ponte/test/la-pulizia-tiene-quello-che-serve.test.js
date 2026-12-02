/* La pulizia «si tiene solo quello che serve» su apparecchi mai visti.
 *
 * Provata in una scatola chiusa (la radice finta di un Android, `pm` e
 * `dumpsys` finti) con elenchi di pacchetti tipici — AOSP 8.1 su una scheda
 * Rockchip, un display MediaTek con Android 7 e i servizi Google, un tablet
 * Android 12 — toglieva o spegneva cose senza le quali Android non riparte:
 *  - `com.google.android.packageinstaller` (DA_TENERE conosce solo il nome di
 *    AOSP): Android ne vuole esattamente uno all'avvio;
 *  - la WebView in uso quando e' Chrome aggiornato dallo Store, e la tastiera
 *    in uso se aggiornata: stando in /data passavano per «app aggiunte»;
 *  - tutta `/vendor/overlay` per togliere una sola sovrapposizione;
 * e, se GdAHome OS non si copiava, usciva con le app gia' tolte e l'ADB di
 * rete non ancora fissato. Qui le regole che lo impediscono, e la pulizia
 * «per prova», che dice cosa toglierebbe senza toccare niente. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  Installatore,
  INDISPENSABILI,
  scriptDiSistema,
  scriptDelRitocco,
  scriptDellaProva,
} from "../src/installatore-pannelli.js";

test("gli indispensabili: anche coi nomi che portano sugli apparecchi coi servizi Google", () => {
  const servono = new RegExp(INDISPENSABILI);
  for (const pkg of [
    "com.android.packageinstaller",
    "com.google.android.packageinstaller",
    "com.android.permissioncontroller",
    "com.google.android.permissioncontroller",
    "com.google.android.sdksandbox",
    "android.ext.services",
    "com.google.android.ext.services",
    "com.google.android.ext.shared",
    "com.android.networkstack",
    "com.google.android.networkstack",
    "com.android.networkstack.tethering",
    "com.google.android.networkstack.permissionconfig",
    "com.android.wifi.resources",
    "com.android.connectivity.resources",
    "com.google.android.providers.media.module",
    "com.google.android.documentsui",
    "com.google.android.captiveportallogin",
    "com.google.android.modulemetadata",
    "com.google.android.gms",
    "com.google.android.gsf",
    "com.google.android.webview",
    "com.google.android.inputmethod.latin",
  ])
    assert.ok(servono.test(pkg), `${pkg} deve restare`);
  /* Non un «tieni tutto quello che e' di Google». */
  for (const pkg of [
    "com.google.android.youtube",
    "com.google.android.gms.location.history",
    "com.android.vending",
    "com.google.android.setupwizard",
    "com.esempio.packageinstaller",
    "com.android.launcher3",
  ])
    assert.ok(!servono.test(pkg), `${pkg} non e' indispensabile`);
});

test("senza root, su un tablet coi servizi Google: l'installatore dei pacchetti e i moduli non si spengono", async () => {
  const accese = [
    "android",
    "com.android.settings",
    "com.android.systemui",
    "com.google.android.packageinstaller",
    "com.google.android.permissioncontroller",
    "com.google.android.sdksandbox",
    "com.google.android.networkstack",
    "com.google.android.documentsui",
    "com.google.android.gms",
    "com.google.android.inputmethod.latin",
    "com.google.android.webview",
    "com.google.android.youtube",
    "com.android.vending",
    "com.esempio.tablet.launcher",
    "com.esempio.tablet.servizio",
    "io.esempio.domotica",
  ];
  const adb = {
    async shell(_i, comando) {
      if (comando === "pm list packages -e") return accese.map((p) => `package:${p}`).join("\n");
      /* I servizi Google aggiornati dallo Store risultano fra le «aggiunte». */
      if (comando === "pm list packages -3 -e")
        return "package:io.esempio.domotica\npackage:com.google.android.gms";
      if (comando.startsWith("dumpsys webviewupdate"))
        return "  Current WebView package (name, version): (com.google.android.webview, 119.0)";
      if (comando.startsWith("settings get secure default_input_method"))
        return "com.google.android.inputmethod.latin/.LatinIME";
      /* Persistente: solo il servizio del produttore. */
      if (comando.startsWith("for p in "))
        return comando.includes("com.esempio.tablet.servizio") ? "com.esempio.tablet.servizio" : "";
      return "";
    },
  };
  const inst = new Installatore({ adb, cartellaDeiPezzi: tmpdir() });
  const spente = await inst._daSpegnere("10.0.0.9", {
    famiglia: "android",
    casaDiPrima: "com.esempio.tablet.launcher/.Casa",
  });
  assert.deepEqual(spente.sort(), [
    "com.android.vending",
    "com.esempio.tablet.launcher",
    "com.google.android.youtube",
    "io.esempio.domotica",
  ]);
});

test("i copioni: gli indispensabili prima di ogni regola, la WebView e la tastiera in uso anche in /data, mai una cartella di tante app", () => {
  for (const s of [scriptDiSistema(), scriptDelRitocco(), scriptDellaProva()]) {
    assert.ok(s.includes(`SERVONO='${INDISPENSABILI}'`));
    /* Subito dopo DA_TENERE, prima di decidere perche' togliere. */
    assert.ok(
      s.indexOf('grep -Eq "$SERVONO" && continue') > s.indexOf('grep -Eq "$TENERE" && continue'),
    );
    assert.ok(s.indexOf('grep -Eq "$SERVONO" && continue') < s.indexOf("perche=Sonoff"));
    /* «Aggiunta» (in /data) non e' mai la WebView o la tastiera in uso. */
    const aggiunta = s.split("\n").find((r) => r.includes("perche=aggiunta"));
    assert.match(aggiunta, /\[ "\$pkg" != "\$WEBVIEW" \] && \[ "\$pkg" != "\$TASTIERA" \]/);
  }
  for (const s of [scriptDiSistema(), scriptDelRitocco()]) {
    /* Piu' di un APK nella cartella: si sposta il file, non la cartella. */
    const conta = s.split("\n").findIndex((r) => r.includes('[ $quanti -gt 1 ] && via="$apk"'));
    const sposta = s.split("\n").findIndex((r) => r.includes('mv "$via" $R/$pkg.removed'));
    assert.ok(conta > 0 && conta < sposta);
  }
});

test("l'installazione: prima si guarda che GdAHome OS sia arrivato e si fissa l'ADB di rete, poi si toglie", () => {
  const righe = scriptDiSistema().split("\n");
  const dove = (cerca) => righe.findIndex((r) => r.includes(cerca));
  /* Se GdAHome OS manca non si apre nemmeno /system in scrittura. */
  assert.ok(dove("GDA_ERR GdAHome OS non e' arrivato sul pannello") >= 0);
  assert.ok(
    dove("GDA_ERR GdAHome OS non e' arrivato sul pannello") < dove("mount -o rw,remount /system"),
  );
  /* L'ADB di rete fissato prima di togliere la prima app, e dopo aver messo
   * da parte il build.prop di prima. */
  const adb = dove("setprop persist.adb.tcp.port 5555");
  assert.ok(adb > dove("cp -p /system/build.prop $R/build.prop.orig"));
  assert.ok(adb < dove("while IFS= read -r riga; do"));
  assert.ok(dove('grep -q "^service.adb.tcp.port=" /system/build.prop') < dove("while IFS= read"));
  /* Il ritocco gira su un pannello gia' GdAHome: l'ADB e' gia' fissato. */
  assert.doesNotMatch(scriptDelRitocco(), /persist\.adb\.tcp\.port|GdAHome-OS\.apk/);
});

test("la pulizia per prova non ha niente che scrive", () => {
  const s = scriptDellaProva();
  assert.match(s, /^PROVA=1; OEM=0$/m);
  const righe = s.split("\n");
  const scrive =
    /mount |mkdir|build\.prop|setprop|bootanimation|gdahome\.rc|stop |kill |pm uninstall|pm disable|am force-stop|rm -rf|mv |cp /;
  /* Nel giro la riga della prova viene prima di tutto quello che tocca, e
   * salta alla prossima app (`continue`): fin li' non scrive niente — niente
   * /system in scrittura, niente cartelle, niente build.prop, niente
   * proprieta', niente programmi fermati. */
  const prova = righe.findIndex((r) =>
    r.includes('echo "TOGLIEREI $pkg ($perche) $apk"; continue'),
  );
  assert.ok(prova > 0);
  for (const riga of righe.slice(0, prova)) assert.doesNotMatch(riga, scrive);
  /* E dopo il giro resta solo da togliere il proprio elenco. */
  const fine = righe.findIndex((r) => r.startsWith("done < $TMP/gda-app.txt"));
  assert.deepEqual(righe.slice(fine + 1), ["rm -f $TMP/gda-app.txt", "echo GDA_OK"]);
});

/* La prova, lanciata davvero: `sh` con `pm`, `dumpsys`, `cmd` e `settings`
 * finti (funzioni della shell), e la sua cartella temporanea al posto di
 * /data/local/tmp. Non tocca niente per costruzione: vedi la prova qui sopra. */
test(
  "la pulizia per prova, lanciata: dice cosa toglierebbe e perche', e non lascia niente",
  { skip: process.platform === "win32" },
  () => {
    const tmp = mkdtempSync(join(tmpdir(), "prova-pulizia-"));
    try {
      const pacchetti = [
        ["/system/framework/framework-res.apk", "android", ""],
        ["/system/priv-app/Settings/Settings.apk", "com.android.settings", ""],
        [
          "/system/priv-app/Installatore/Installatore.apk",
          "com.google.android.packageinstaller",
          "",
        ],
        ["/data/app/com.google.android.gms-2/base.apk", "com.google.android.gms", ""],
        ["/data/app/com.android.chrome-2/base.apk", "com.android.chrome", ""],
        ["/data/app/com.esempio.tastiera-1/base.apk", "com.esempio.tastiera", ""],
        ["/data/app/io.esempio.domotica-1/base.apk", "io.esempio.domotica", ""],
        ["/system/priv-app/Casa/Casa.apk", "com.esempio.muro.casa", ""],
        ["/system/app/Servizio/Servizio.apk", "com.esempio.muro.servizio", "PERSISTENT"],
        ["/system/app/Altro/Altro.apk", "com.esempio.muro.altro", ""],
        ["/vendor/app/Termico/Termico.apk", "com.esempio.thermal.custode", ""],
        ["/system/app/Browser/Browser.apk", "com.android.browser", ""],
        ["/vendor/overlay/config.apk", "android.auto_generated_rro__", ""],
      ];
      const preludio = [
        `pm() { [ "$1 $2 $3" = "list packages -f" ] && cat <<'FINE'`,
        ...pacchetti.map(([apk, pkg]) => `package:${apk}=${pkg}`),
        "FINE",
        "}",
        "dumpsys() {",
        '  if [ "$1" = webviewupdate ]; then echo "  Current WebView package (name, version): (com.android.chrome, 119.0)"; return; fi',
        '  case "$2" in',
        ...pacchetti
          .filter(([, , segni]) => segni)
          .map(([, pkg, segni]) => `    ${pkg}) echo "    flags=[ SYSTEM ${segni} ]" ;;`),
        '    *) echo "    flags=[ SYSTEM HAS_CODE ]" ;;',
        "  esac",
        "}",
        'cmd() { echo "priority=0 isDefault=true"; echo "com.esempio.muro.casa/.Casa"; }',
        'settings() { echo "com.esempio.tastiera/.Tasti"; }',
      ].join("\n");
      const testo = scriptDellaProva().replaceAll("/data/local/tmp", tmp);
      const r = spawnSync("sh", ["-c", `${preludio}\n${testo}`], {
        encoding: "utf8",
        timeout: 30_000,
      });
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /GDA_OK/);
      const toglierebbe = [...r.stdout.matchAll(/^TOGLIEREI (\S+) \(([^)]*)\) (\S+)$/gm)].map(
        (m) => `${m[1]} (${m[2]})`,
      );
      assert.deepEqual(toglierebbe, [
        /* L'app aggiunta, la schermata home del produttore, il resto del
         * produttore che non tiene in piedi l'hardware, il browser. */
        "io.esempio.domotica (aggiunta)",
        "com.esempio.muro.casa (Sonoff)",
        "com.esempio.muro.altro (produttore)",
        "com.android.browser (superflua)",
      ]);
      /* Restano: Android, l'installatore dei pacchetti di Google, i servizi
       * Google aggiornati, Chrome che fa da WebView, la tastiera in uso, il
       * servizio persistente, il termico, la sovrapposizione. E per terra
       * non resta niente. */
      assert.deepEqual(readdirSync(tmp), []);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  },
);

test("cosa toglierebbe: con root gira la prova, senza root lo dice l'elenco di quelle da spegnere", async () => {
  const mandati = {};
  const comandi = [];
  const conRoot = {
    async root() {
      return "0";
    },
    async push(_i, _locale, remoto) {
      mandati[remoto] = true;
    },
    async shell(_i, comando) {
      comandi.push(comando);
      if (comando.startsWith("mount | grep")) return "/dev/block/mmcblk1p9 on /system type ext4";
      if (comando.startsWith("sh /data/local/tmp/gda-prova.sh"))
        return "TOGLIEREI com.esempio.muro.casa (Sonoff) /system/priv-app/Casa/Casa.apk\nTOGLIEREI io.esempio.domotica (aggiunta) /data/app/io.esempio.domotica-1/base.apk\nGDA_OK";
      return "";
    },
  };
  const esito = await new Installatore({
    adb: conRoot,
    cartellaDeiPezzi: tmpdir(),
  }).cosaToglierebbe({ indirizzo: "10.0.0.9" });
  assert.equal(esito.percorso, "completo");
  assert.deepEqual(esito.toglie, [
    { pkg: "com.esempio.muro.casa", perche: "Sonoff", dove: "/system/priv-app/Casa/Casa.apk" },
    {
      pkg: "io.esempio.domotica",
      perche: "aggiunta",
      dove: "/data/app/io.esempio.domotica-1/base.apk",
    },
  ]);
  assert.ok(mandati["/data/local/tmp/gda-prova.sh"]);
  /* Il copione della prova si toglie dopo, e nessun altro comando scrive. */
  assert.ok(
    comandi.includes("sh /data/local/tmp/gda-prova.sh; rm -f /data/local/tmp/gda-prova.sh"),
  );

  const senzaRoot = {
    async root() {
      return "";
    },
    async shell(_i, comando) {
      if (comando === "pm list packages -e")
        return "package:com.android.settings\npackage:com.esempio.tablet.launcher\npackage:com.android.browser";
      if (comando.startsWith("cmd package resolve-activity"))
        return "priority=0\ncom.esempio.tablet.launcher/.Casa";
      return "";
    },
  };
  const leggero = await new Installatore({
    adb: senzaRoot,
    cartellaDeiPezzi: tmpdir(),
  }).cosaToglierebbe({ indirizzo: "10.0.0.9" });
  assert.equal(leggero.percorso, "leggero");
  assert.deepEqual(leggero.toglie.map((t) => t.pkg).sort(), [
    "com.android.browser",
    "com.esempio.tablet.launcher",
  ]);
});
