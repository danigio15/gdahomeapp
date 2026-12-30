/* Il lavoro grezzo su un pannello: salvare, installare, abbinare, ripristinare.
 *
 * `pannelli.js` decide COSA fare e segue i passi; qui c'e' il COME, via ADB
 * (`adb.js`). E' l'oggetto che nelle prove si sostituisce con un finto: cosi'
 * l'orchestrazione si prova senza un pannello e senza i veri file di GdAHome OS.
 *
 * I pezzi da mettere sul pannello — l'APK di GdAHome OS, l'app GdAHome Muro,
 * il ponte Zigbee, le animazioni d'avvio — stanno in `cartellaDeiPezzi`.
 * Quelli di GdAHome OS arrivano nell'immagine dell'add-on; l'app GdAHome Muro,
 * che e' privata, la mette il centralino in `/data/muro`. Se un pezzo manca,
 * il passo si ferma con un errore chiaro invece di lasciare il pannello a meta'.
 *
 * L'abbinamento alla casa non si fa qui: `abbinaPannello` (iniettato) crea il
 * dispositivo e il suo gettone come per un telefono, e l'installatore scrive
 * sul pannello il foglietto che GdAHome Muro legge al primo avvio. Cosi' il
 * segreto della casa passa dalla stessa porta cifrata di sempre, non da una
 * scorciatoia.
 */
import { createHash, randomBytes } from "node:crypto";
import { createGzip } from "node:zlib";
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  statfsSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { scappa } from "./adb.js";
import { chiHaFirmato, firmeDellApk } from "./la-firma-dell-apk.js";
import {
  bloccoDellaVoce,
  giroDelloSchermo,
  leggiIlTimbro,
  md5,
  pianoDelLogo,
} from "./il-logo-dell-accensione.js";

/* Dove tenere le copie di sicurezza: la cartella condivisa di Home Assistant,
 * che l'utente vede e puo' portare via. */
export const CARTELLA_DELLE_COPIE = "/share/gdahome-os";

/* I pezzi di GdAHome OS, per modello. */
function animazione(modello) {
  return modello === "120" ? "bootanimation-120.zip" : "bootanimation-86.zip";
}

/* Le partizioni che si salvano prima di installare: le sole che
 * l'installazione modifica — quella di sistema e `oem`, dove Sonoff tiene la
 * sua animazione d'avvio e alcune app (256 MB quasi vuoti: compressa e' poco). */
/* Il foglietto dell'abbinamento e l'esito che GdAHome Muro scrive accanto
 * (`app/lib/muro/avvio_muro.dart`), nella cartella `files` dell'app. */
const FOGLIETTO = "abbinamento.json";
const ESITO = "abbinamento.esito";
const ROVINATO = "abbinamento.rovinato";

/* Che pannello e'. Tre famiglie, due strade:
 *  - «nspanel», il Sonoff NSPanel Pro: GdAHome OS **completo**, nel sistema
 *    (root), con la copia di sicurezza prima;
 *  - «shelly», lo Shelly Wall Display, e «android», qualunque altro display
 *    Android con l'ADB di rete: GdAHome **leggero**. Due app installate come
 *    app qualunque, GdAHome OS come schermata home; il sistema non si tocca,
 *    non serve root, non serve copia, e si torna com'era con un tasto.
 * L'NSPanel si riconosce dalle sue due misure di schermo — il suo
 * ro.product.model e' «px30_evb», quello della scheda — o dal nome. */
export function famigliaDelPannello({
  produttore = "",
  marca = "",
  modello = "",
  pacchetti = "",
  gdahomeOs = "",
} = {}) {
  const tutto = `${produttore} ${marca} ${modello}`.toLowerCase();
  if (/shelly/.test(tutto)) return "shelly";
  /* L'NSPanel si riconosce dal suo software — le app Sonoff/eWeLink — o da
   * GdAHome OS completo gia' installato (`ro.gdahome.os` nel build.prop).
   * Non dallo schermo: 480x480 ce l'hanno anche lo Shelly da 4" e tanti
   * display cinesi. */
  if (String(gdahomeOs).trim()) return "nspanel";
  if (/sonoff|nspanel|ewelink|coolkit/i.test(`${tutto} ${pacchetti}`)) return "nspanel";
  return "android";
}
/* La strada non la decide la marca, la decide il pannello: con root e il
 * sistema scrivibile GdAHome OS va **nel sistema** (completo), come sull'NSPanel;
 * senza, si fa tutto quello che Android permette senza root (leggero). */
export const percorsoDelPannello = ({ root, scrivibile }) =>
  root && scrivibile ? "completo" : "leggero";

/* Come si chiama, da mostrare: «Shelly Wall Display», «Lenovo M10». */
export function nomeDelModello({ produttore = "", marca = "", modello = "" } = {}) {
  const pulito = (t) => String(t || "").trim();
  const m = pulito(modello);
  const chi = pulito(marca) || pulito(produttore);
  if (!m) return chi;
  if (!chi || m.toLowerCase().includes(chi.toLowerCase())) return m;
  return `${chi.charAt(0).toUpperCase()}${chi.slice(1)} ${m}`;
}

export const DA_SALVARE = /^(system|oem)(_[ab])?$/i;
/* Dove sta, sul pannello, la fotografia delle partizioni prima che arrivi a
 * Home Assistant (`_fotoSulPannello`). */
export const FOTO = "/data/local/tmp/gdahome-copia";

/* L'app del pannello, una per processore: quella a 64 bit (gli NSPanel, e
 * quasi tutti i display) e quella a 32 bit per chi ha solo quelli. Una sola
 * con dentro tutti e due pesava il doppio, e ogni MB e' tempo sul Wi-Fi di un
 * pannello. */
export const MURO = "GdAHome-Muro.apk";

/* Le preferenze di GdAHome OS (quelle di serie di Android, per pacchetto). */
export const PREFERENZE_DI_GDAHOME_OS =
  "/data/data/com.gdahome.os/shared_prefs/com.gdahome.os_preferences.xml";

/* Chi risponde al reset Zigbee (ASH RST: 1a c0 38 bc 7e) con un RSTACK. */
export const CERCA_LO_ZIGBEE = [
  "for t in /dev/ttyS1 /dev/ttyS2 /dev/ttyS3 /dev/ttyS4 /dev/ttyS5; do",
  '  [ -c "$t" ] || continue',
  '  stty -F "$t" 115200 raw -echo 2>/dev/null || continue',
  "  f=/data/local/tmp/gda-zb",
  '  cat "$t" > $f & c=$!',
  "  sleep 0.3",
  "  printf '\\032\\300\\070\\274\\176' > \"$t\"",
  "  sleep 1",
  "  kill $c 2>/dev/null",
  '  if od -An -tx1 $f 2>/dev/null | tr -d " \\n" | grep -q c102; then echo "ZIGBEE $t"; rm -f $f; break; fi',
  "  rm -f $f",
  "done",
  "true",
].join("\n");

/* Il software dello Shelly Wall Display: dove c'e', GdAHome Muro fissa la
 * home persistente (`_laCasaFissa`). */
const PRODUTTORI_SHELLY = Object.freeze(["cloud.shelly.stargate", "com.shelly.launcher"]);
/* Il guardiano dell'accensione dello Shelly (`riportaDopoLAccensione`): da
 * quanti secondi di acceso si riapre GdAHome (lo Shelly ferma le altre app
 * appena parte, nel primo mezzo minuto), e quante volte al piu' per
 * accensione. */
export const ATTESA_DOPO_L_ACCENSIONE = 50;
export const VOLTE_PER_ACCENSIONE = 3;

/* Accende o spegne lo Zigbee nelle preferenze di GdAHome OS: si ferma GdAHome
 * OS (che non le riscriva), si tolgono le due righe e si rimettono, si
 * ridanno il padrone e l'etichetta del file, e si riparte. */
export function scriptDelloZigbee({ attivo, seriale }) {
  const P = PREFERENZE_DI_GDAHOME_OS;
  return [
    `P=${P}`,
    'U=$(stat -c %u "$(dirname "$(dirname "$P")")")',
    "am force-stop com.gdahome.os",
    '[ -f "$P" ] || { mkdir -p "$(dirname "$P")"; printf "<?xml version=\'1.0\' encoding=\'utf-8\' standalone=\'yes\' ?>\\n<map>\\n</map>\\n" > "$P"; }',
    'grep -v -e \'name="zigbee_enabled"\' -e \'name="zigbee_device"\' -e "</map>" "$P" > "$P.n"',
    `printf '    <boolean name="zigbee_enabled" value="%s" />\\n    <string name="zigbee_device">%s</string>\\n</map>\\n' ${attivo ? "true" : "false"} ${scappa(seriale || "")} >> "$P.n"`,
    'mv "$P.n" "$P"; chown "$U:$U" "$P" "$(dirname "$P")"; chmod 660 "$P"; restorecon "$P" 2>/dev/null',
    "am start-foreground-service -n com.gdahome.os/.GdaService >/dev/null 2>&1 || am startservice -n com.gdahome.os/.GdaService >/dev/null 2>&1 || am broadcast -a android.intent.action.BOOT_COMPLETED -n com.gdahome.os/.BootReceiver >/dev/null 2>&1",
    "echo GDA_OK",
  ].join("\n");
}

/* Lo script che spegne il risparmio energetico del Wi-Fi (`_svegliaLaRete`):
 * `set ps 0` a wpa_supplicant, dove ha la sua presa, e `iw` se c'e'. */
export const SVEGLIA_LA_RETE = [
  "for s in /data/vendor/wifi/wpa/sockets /data/misc/wifi/sockets; do",
  '  [ -d "$s" ] && wpa_cli -p "$s" -i wlan0 set ps 0 2>/dev/null | grep -q OK && echo "risparmio Wi-Fi spento (wpa_supplicant)"',
  "done",
  'command -v iw >/dev/null 2>&1 && iw dev wlan0 set power_save off 2>/dev/null && echo "risparmio Wi-Fi spento (iw)"',
  "true",
].join("\n");
export const MURO_ARM = "GdAHome-Muro-arm.apk";

/* Le app che non si toccano MAI: senza, Android o GdAHome non funzionano.
 * Lo stesso elenco di `gdahome-os.sh` (KEEP_RE), gia' provato sui pannelli. */
export const DA_TENERE =
  "^(android|com\\.android\\.(systemui|settings|phone|shell|packageinstaller|defcontainer|externalstorage|keychain|certinstaller|location\\.fused|server\\.telecom|bluetooth|nfc|proxyhandler|vpndialogs|statementservice|storagemanager|documentsui|captiveportallogin|provision|se|mtp|inputmethod\\..*|providers\\..*|webview|wallpaperbackup|backupconfirm|sharedstoragebackup|pacprocessor|carrierconfig|managedprovisioning|cts\\..*)|com\\.google\\.android\\.webview|com\\.gdahome\\..*)$";
/* Il software Sonoff / eWeLink, riconosciuto dal nome (SONOFF_RE). */
export const DI_SONOFF = "sonoff|ewelink|itead|coolkit|smatek|nspanel";
/* Le altre app che un pannello a muro non usa, che non sono di Android: i
 * collaudi della scheda Rockchip (DeviceTest, StressTest, RkDeviceTest, la
 * stanza OpenGL), i due browser di prova, il lettore video, e quello che gli
 * attrezzi di sblocco portano nel sistema (F-Droid, Termux). Sul Salone e sul
 * Corridoio c'erano ancora. */
export const ALTRE_SUPERFLUE =
  "^(org\\.chromium\\.webview_shell|acr\\.browser\\..*|org\\.fdroid\\..*|com\\.termux(\\..*)?|com\\.rockchip\\.devicetest|com\\.DeviceTest|com\\.cghs\\.stresstest|com\\.android\\.gl2jni|android\\.rk\\.RockVideoPlayer)$";
/* I programmi Sonoff che init lancia da se', per nome del file. */
export const PROGRAMMI_DI_SONOFF = ["zgateway"];
/* Le cartelle intere del software Sonoff fuori dalle app: la pila Zigbee di
 * Silicon Labs che Sonoff usa per il suo gateway. Tolto zgateway, sul
 * Corridoio ci girava ancora mosquitto, il server MQTT di Sonoff, dalla
 * stessa cartella. Si fermano i programmi che ne vengono e la cartella va da
 * parte tutta. */
export const CARTELLE_DI_SONOFF = ["/vendor/bin/siliconlabs_host"];
/* Le app Android inutili a muro: si tolgono per avere memoria (SUPERFLUE_RE). */
export const SUPERFLUE =
  "^com\\.android\\.(browser|calendar|contacts|dialer|mms|email|exchange|gallery3d|gallery|music|musicfx|camera2?|deskclock|calculator2|soundrecorder|quicksearchbox|launcher3?|wallpaper\\.livepicker|wallpapercropper|dreams\\..*|printspooler|bips|egg|htmlviewer|bookmarkprovider|galaxy4|noisefield|phasebeam|magicsmoke|musicvis|stk|calllogbackup|cellbroadcastreceiver|emergency|smspush|onetimeinitializer|apps\\.tag|printservice\\.recommendation|traceur|companiondevicemanager|wallpaper|webview\\.shell)$";

/* Le app di fabbrica dei display MediaTek (lo Shelly Wall Display) che a
 * muro non servono: collaudi di fabbrica (MMITest, WiFiTest, BtTool), il
 * registro di debug (MTKLogger, che scrive di continuo), l'esploratore file,
 * la mappa Baidu, le schede SIM, l'accensione programmata, i campioni. Non le
 * app che tengono in piedi il display: termico, connettivita', DRM, la
 * fotocamera, e l'app Shelly (rele' e sensori). */
export const SUPERFLUE_DEI_DISPLAY =
  "^(com\\.mediatek\\.(mtklogger|filemanager|lbs\\.em2\\.ui|mdmlsample|wifitest|bluetooth\\.dtt|calendarimporter|miravision\\.ui|omacp|schpwronoff|sensorhub\\.ui|duraspeed|batterywarning|dataprotection|atci\\.service)|com\\.wlcom\\..*|com\\.baidu\\..*|org\\.simalliance\\..*|vStudio\\.Android\\.Camera360)$";

/* «Un sistema che elimini tutto su quel dispositivo e carichi solo le cose
 * nostre.» Non si toglie piu' un elenco di app conosciute (Sonoff, i
 * collaudi, le superflue): si tiene un elenco di quello che serve, e il resto
 * va via, su qualunque pannello o tablet Android, anche uno mai visto.
 *
 * Quello che serve, oltre a Android di base (DA_TENERE) e a GdAHome:
 *  - quello che tiene in piedi l'hardware di QUEL dispositivo — il termico,
 *    la rete e il Wi-Fi, il Bluetooth, i sensori, lo schermo, il DRM — che
 *    ogni produttore chiama a modo suo, ma con queste parole dentro;
 *  - le app «persistenti» (Android le tiene accese sempre: senza, il sistema
 *    non parte o si riavvia), lette dal pannello;
 *  - la WebView in uso, la tastiera in uso, i servizi Google se ci sono;
 *  - le sovrapposizioni (overlay/rro) e i moduli di Android 10+.
 * Tutto quello che va via si mette da parte o si spegne, mai si cancella: il
 * ripristino rimette il software del produttore com'era. */
export const DELL_HARDWARE =
  "(thermal|termic|ims|telephony|telecom|wifi|wlan|connectivity|networkstack|tethering|bluetooth|nfc|drm|widevine|sensor|power|battery|display|hwc|overlay|rro|resources|ext\\.(services|shared)|permissioncontroller|modulemetadata|cellbroadcast\\.service|mediaprovider|media\\.module|swcodec|webview|trichrome|inputmethod|keyboard|tts|^com\\.google\\.android\\.(gms|gsf)$)";

/* Quelli senza i quali Android **non parte**, o non ha piu' rete, e che
 * DA_TENERE conosce solo col nome di AOSP. Sugli apparecchi coi servizi
 * Google hanno un altro nome, e provando la pulizia su elenchi di pacchetti
 * tipici (un display MediaTek con Android 7, un tablet con Android 12) ne
 * uscivano spenti: `com.google.android.packageinstaller` per primo —
 * Android ne vuole esattamente uno all'avvio, e senza resta a riavviarsi —
 * poi i moduli di Android 10 e dopo (permessi, rete, i «provider»), e i
 * servizi Google aggiornati dallo Store, che stando in /data passavano per
 * «app aggiunte». Si guardano prima di ogni altra regola, su tutte e due le
 * strade (con root e senza). */
export const INDISPENSABILI =
  "^(com\\.(google\\.)?android\\.(packageinstaller|permissioncontroller|sdksandbox|intentresolver|documentsui|captiveportallogin|modulemetadata|networkstack(\\..*)?|cellbroadcastservice|ext\\.(services|shared)|providers\\..*|inputmethod\\..*|webview|trichromelibrary|gms|gsf)|android\\.ext\\.(services|shared)|com\\.android\\.(wifi|connectivity)\\..*)$";

/* Le righe che aprono in scrittura /system e /oem. /oem e' la partizione di
 * Sonoff: li' stanno la sua animazione d'avvio — che Android 8.1 cerca PRIMA
 * di quella di /system, e quindi vince sulla nostra — e alcune sue app. */
const APRI_IN_SCRITTURA = [
  "mount -o rw,remount /system 2>/dev/null || mount -o rw,remount / 2>/dev/null",
  'touch /system/.gdatest 2>/dev/null && rm -f /system/.gdatest || { echo "GDA_ERR /system non si puo\' scrivere"; exit 1; }',
  "OEM=0; if [ -d /oem ] && mount -o rw,remount /oem 2>/dev/null && touch /oem/.gdatest 2>/dev/null; then rm -f /oem/.gdatest; OEM=1; fi",
];
const CHIUDI_IN_SCRITTURA = [
  "sync",
  "[ $OEM = 1 ] && mount -o ro,remount /oem 2>/dev/null",
  '[ "${VEN:-0}" = 1 ] && mount -o ro,remount /vendor 2>/dev/null',
  "mount -o ro,remount /system 2>/dev/null || mount -o ro,remount / 2>/dev/null || true",
];

/* Il cuore della pulizia: toglie le app Sonoff e superflue — quelle di
 * /system e /oem spostate in /system/gdahome-removed, quelle di /data salvate
 * in /data/gdahome-removed e disinstallate, ognuna scritta nel suo manifesto —
 * e mette da parte l'animazione Sonoff di /oem. Si puo' rifare quante volte si
 * vuole: quello che e' gia' tolto non si tocca. */
function righeDellaPulizia({ primaDiTogliere = [] } = {}) {
  return [
    "mkdir -p $R $D",
    "[ -f $R/build.prop.orig ] || cp -p /system/build.prop $R/build.prop.orig",
    ...primaDiTogliere,
    ...righeDelGiroDelleApp(),
    ...righeDeiProgrammiSonoff(),
    /* L'animazione Sonoff di /oem: finche' c'e', Android mostra quella. */
    "if [ -f /oem/media/bootanimation.zip ]; then",
    '  if [ $OEM = 1 ] && mv /oem/media/bootanimation.zip $R/oem-bootanimation.zip.orig; then echo "TOLTA animazione Sonoff (/oem)"; else echo "RESTA animazione Sonoff (/oem non si scrive)"; fi',
    "fi",
  ];
}

/* Il giro sulle app: per ognuna si decide se resta o perche' va via, e la si
 * toglie. Con `PROVA=1` (vedi `scriptDellaProva`) si scrive solo «TOGLIEREI
 * <app> (<perche'>) <dove sta>» e non si tocca niente. */
function righeDelGiroDelleApp() {
  return [
    /* Il launcher di adesso: su un NSPanel e' quello di Sonoff. */
    "CASA=$(cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME 2>/dev/null | tail -n1 | cut -d/ -f1)",
    "pm list packages -f | sed 's/^package://' > $TMP/gda-app.txt",
    "while IFS= read -r riga; do",
    "  pkg=$(echo \"$riga\" | sed 's/.*=//')",
    "  apk=$(echo \"$riga\" | sed 's/=[^=]*$//')",
    '  [ -n "$pkg" ] || continue',
    /* Le risorse del sistema (`/system/framework`, `/vendor/framework`): sono
     * Android, anche quando portano il nome del produttore. Mai. */
    '  case "$apk" in */framework/*) continue ;; esac',
    '  echo "$pkg" | grep -Eq "$TENERE" && continue',
    /* E quelli senza i quali Android non parte o non ha rete, coi nomi che
     * portano sugli apparecchi coi servizi Google (INDISPENSABILI). */
    '  echo "$pkg" | grep -Eq "$SERVONO" && continue',
    '  minuscolo=$(echo "$pkg" | tr A-Z a-z)',
    '  if echo "$minuscolo" | grep -Eq "$SONOFF"; then perche=Sonoff',
    '  elif [ "$pkg" = "$CASA" ] && [ "$pkg" != com.gdahome.os ]; then perche=Sonoff',
    '  elif echo "$pkg" | grep -Eq "$SUPERFLUE"; then perche=superflua',
    '  elif echo "$pkg" | grep -Eq "$ALTRE"; then perche=superflua',
    /* Tutto quello che qualcuno ha aggiunto (un'app in /data che non e' di
     * Android ne' di GdAHome, come l'app di Home Assistant): sul pannello gira
     * solo GdAHome. Si salva in $D e si toglie, come le altre. Mai la WebView
     * e la tastiera **in uso**, anche quando stanno in /data: su Android 7 la
     * WebView e' spesso Chrome aggiornato dallo Store, che non si chiama
     * «webview»; tolto lui, la plancia non ha con cosa disegnare. */
    '  elif case "$apk" in /data/*) true ;; *) false ;; esac && ! echo "$pkg" | grep -Eqi "webview" && [ "$pkg" != "$WEBVIEW" ] && [ "$pkg" != "$TASTIERA" ]; then perche=aggiunta',
    /* Tutto il resto del produttore: via, se non tiene in piedi l'hardware
     * (DELL_HARDWARE), se non e' la WebView o la tastiera in uso, e se
     * Android non la tiene accesa sempre (persistente). */
    '  elif ! echo "$minuscolo" | grep -Eq "$HARDWARE" && [ "$pkg" != "$WEBVIEW" ] && [ "$pkg" != "$TASTIERA" ] && ! dumpsys package "$pkg" 2>/dev/null | grep -m1 -q PERSISTENT; then perche=produttore',
    "  else continue; fi",
    /* Per prova: si dice e basta. */
    '  if [ "${PROVA:-0}" = 1 ]; then echo "TOGLIEREI $pkg ($perche) $apk"; continue; fi',
    '  case "$apk" in',
    "    /data/*)",
    /* Gia' cancellata da un giro prima, aspetta solo il riavvio. */
    '      [ -f "$apk" ] || continue',
    '      cp "$apk" $D/$pkg.apk || { echo "RESTA $pkg (non si mette da parte)"; continue; }',
    '      grep -qx "$pkg" $D/manifest.txt 2>/dev/null || echo "$pkg" >> $D/manifest.txt',
    '      esito=$(pm uninstall "$pkg" 2>&1 </dev/null | tail -n1)',
    '      if [ "$esito" = Success ]; then echo "TOLTA $pkg ($perche)"',
    /* Un amministratore del dispositivo Android non lo lascia disinstallare
     * («DELETE_FAILED_DEVICE_POLICY_MANAGER»): e' come NSPanelTools era
     * rimasta sul Corridoio, in silenzio. Da root la si ferma, la si spegne
     * e si cancella il suo pacchetto: al riavvio Android non la trova piu' e
     * la dimentica, amministratore compreso. Il ripristino la rimette dalla
     * copia in $D. */
    "      else",
    '        am force-stop "$pkg" </dev/null 2>/dev/null; pm disable "$pkg" </dev/null >/dev/null 2>&1',
    '        cartella=$(dirname "$apk"); case "$cartella" in /data/app/?*) rm -rf "$cartella" ;; esac',
    '        echo "TOLTA $pkg ($perche, del tutto al riavvio: ${esito:-rifiutata})"',
    "      fi ;;",
    "    *)",
    '      case "$apk" in /oem/*) [ $OEM = 1 ] || { echo "RESTA $pkg (/oem non si scrive)"; continue; } ;; esac',
    '      cartella=$(dirname "$apk"); sopra=$(basename "$cartella")',
    '      if [ "$sopra" = app ] || [ "$sopra" = priv-app ]; then via="$apk"; else via="$cartella"; fi',
    /* Una cartella con dentro piu' di un APK non e' la cartella di
     * quest'app: e' una cartella di tante (`/vendor/overlay` con le
     * sovrapposizioni una accanto all'altra, `preloadapp`…). Spostarla tutta
     * per toglierne una portava via anche quelle che servono. */
    '      quanti=0; for altro in "$cartella"/*.apk; do [ -e "$altro" ] && quanti=$((quanti + 1)); done; [ $quanti -gt 1 ] && via="$apk"',
    '      case "$SU" in "$cartella"/*) echo "RESTA $pkg (porta il root)"; continue ;; esac',
    /* /vendor e' una partizione sua (il lettore video di Rockchip). */
    '      case "$apk" in /vendor/*) mount -o rw,remount /vendor 2>/dev/null && VEN=1 || { echo "RESTA $pkg (/vendor non si scrive)"; continue; } ;; esac',
    '      grep -q "^$pkg|" $R/manifest.txt 2>/dev/null && continue',
    '      mv "$via" $R/$pkg.removed && echo "$pkg|$via" >> $R/manifest.txt && echo "TOLTA $pkg ($perche)" ;;',
    "  esac",
    "done < $TMP/gda-app.txt",
    "rm -f $TMP/gda-app.txt",
  ];
}

/* I programmi Sonoff che non sono app: `init` li lancia all'accensione,
 * prima di Android, e la pulizia delle app non li vedeva. zgateway e' il
 * gateway Zigbee di Sonoff: girava ancora sul Corridoio e teneva la porta
 * seriale del chip Zigbee, che serve a GdAHome. Si fermano (anche il servizio
 * di init, che se no li rilancia) e il loro file si mette da parte come le
 * app di sistema, col suo posto nel manifesto: senza, init non li lancia
 * piu', e il ripristino li rimette. Se il file non si puo' spostare, li ferma
 * `gdahome-sonoff.rc` a ogni accensione. */
function righeDeiProgrammiSonoff() {
  return [
    "FERMI=''",
    `for nome in ${PROGRAMMI_DI_SONOFF.join(" ")}; do`,
    '  grep -q "^$nome|" $R/manifest.txt 2>/dev/null && continue',
    /* Dove sta: da quello che gira, se no nei posti dei programmi. */
    "  via=''; pid=''",
    '  for p in /proc/[0-9]*; do e=$(readlink $p/exe 2>/dev/null); [ "${e##*/}" = "$nome" ] && { via="$e"; pid="$pid ${p#/proc/}"; }; done',
    '  [ -n "$via" ] || for d in /system/bin /system/xbin /vendor/bin /oem/bin; do [ -f $d/$nome ] && { via=$d/$nome; break; }; done',
    '  [ -n "$via" ] || continue',
    /* Il servizio di init che lo lancia: si ferma, se no lo rilancia. */
    '  servizi=$(cat /*.rc /system/etc/init/*.rc /vendor/etc/init/*.rc /oem/etc/init/*.rc 2>/dev/null | grep -E "^service [^ ]+ [^ ]*/$nome( |$)" | sed "s/^service \\([^ ]*\\) .*/\\1/")',
    '  for s in $servizi; do stop "$s" 2>/dev/null; done',
    "  for x in $pid; do kill $x 2>/dev/null; done",
    '  case "$via" in /oem/*) [ $OEM = 1 ] || via_no=1 ;; /vendor/*) mount -o rw,remount /vendor 2>/dev/null && VEN=1 ;; esac',
    '  if [ "${via_no:-0}" != 1 ] && mv "$via" $R/$nome.removed 2>/dev/null; then',
    '    echo "$nome|$via" >> $R/manifest.txt; echo "TOLTA $nome (programma Sonoff, $via)"',
    "  else",
    '    FERMI="$FERMI $servizi"; echo "RESTA $nome (fermato, e fermato a ogni accensione)"',
    "  fi; via_no=0",
    "done",
    `for dir in ${CARTELLE_DI_SONOFF.join(" ")}; do`,
    '  [ -d "$dir" ] || continue',
    '  nome=$(basename "$dir")',
    '  grep -q "^$nome|" $R/manifest.txt 2>/dev/null && continue',
    '  for p in /proc/[0-9]*; do e=$(readlink $p/exe 2>/dev/null); case "$e" in "$dir"/*) kill ${p#/proc/} 2>/dev/null ;; esac; done',
    '  case "$dir" in /vendor/*) mount -o rw,remount /vendor 2>/dev/null && VEN=1 ;; esac',
    '  if mv "$dir" $R/$nome.removed 2>/dev/null; then echo "$nome|$dir" >> $R/manifest.txt; echo "TOLTA $nome (programmi Sonoff, $dir)"; else echo "RESTA $nome ($dir non si sposta)"; fi',
    "done",
    'if [ -n "$(echo $FERMI)" ]; then',
    "  { echo '# GdAHome OS: i programmi Sonoff fermi (installatore-pannelli.js)'; echo 'on property:sys.boot_completed=1'; for s in $FERMI; do echo \"    stop $s\"; done; } > /system/etc/init/gdahome-sonoff.rc",
    "  chmod 644 /system/etc/init/gdahome-sonoff.rc; chcon u:object_r:system_file:s0 /system/etc/init/gdahome-sonoff.rc 2>/dev/null || true",
    "fi",
  ];
}

/* La velocita'. Un PX30 lascia il processore e la scheda video al minimo
 * finche' non c'e' lavoro, e ci mette qualche decimo a salire: il primo tocco
 * e il primo scorrimento lo pagano, ed e' lo «scatto» che si sente. Qui:
 *  - il processore non scende sotto due terzi della sua frequenza;
 *  - la scheda video sta alla sua frequenza piena (governatore `performance`);
 * scritto subito, e scritto in `/system/etc/init/gdahome.rc`, che `init`
 * rilegge a ogni accensione — senza, al riavvio tornerebbe tutto com'era.
 * I percorsi si cercano sul pannello, non si indovinano. Il ripristino toglie
 * il file. Stampa «VELOCE cpu <min> gpu <governatore> <dove>». */
function righeDellaVelocita() {
  return [
    "RC=/system/etc/init/gdahome.rc",
    "CPU=''; for p in /sys/devices/system/cpu/cpufreq/policy0 /sys/devices/system/cpu/cpu0/cpufreq; do [ -f $p/scaling_available_frequencies ] && { CPU=$p; break; }; done",
    "MIN=''",
    'if [ -n "$CPU" ]; then',
    "  set -- $(tr ' ' '\\n' < $CPU/scaling_available_frequencies | grep -E '^[0-9]+$' | sort -n)",
    "  n=$#; k=$(( (n * 2 + 2) / 3 )); [ $k -lt 1 ] && k=1",
    '  i=0; for f in "$@"; do i=$((i + 1)); [ $i -eq $k ] && MIN=$f; done',
    "fi",
    "GPU=''; for d in /sys/class/devfreq/*; do case \"$(basename $d)\" in *gpu*) GPU=$d ;; esac; done",
    "GOV=''; [ -n \"$GPU\" ] && grep -qw performance $GPU/available_governors 2>/dev/null && GOV=performance",
    "{",
    "  echo '# GdAHome OS: il pannello sempre pronto (installatore-pannelli.js)'",
    "  echo 'on property:sys.boot_completed=1'",
    '  [ -n "$MIN" ] && echo "    write $CPU/scaling_min_freq $MIN"',
    '  [ -n "$GOV" ] && echo "    write $GPU/governor $GOV"',
    "} > $RC",
    "chmod 644 $RC; chcon u:object_r:system_file:s0 $RC 2>/dev/null || true",
    '[ -n "$MIN" ] && echo $MIN > $CPU/scaling_min_freq 2>/dev/null',
    '[ -n "$GOV" ] && echo $GOV > $GPU/governor 2>/dev/null',
    /* La WebView: rasterizzazione sulla scheda video anche dove il driver e'
     * nella lista nera di Chromium. La legge solo dove Android lo permette
     * (un sistema di debug); altrove non fa niente. */
    "echo '_ --ignore-gpu-blocklist --enable-gpu-rasterization --enable-zero-copy' > /data/local/tmp/webview-command-line; chmod 644 /data/local/tmp/webview-command-line",
    'echo "VELOCE cpu ${MIN:-?} gpu ${GOV:-?} ${GPU:-}"',
  ];
}

const INTESTAZIONE = () => [
  "TMP=/data/local/tmp",
  /* Dove si mettono da parte le app di sistema tolte: in /data, non in
   * /system. Sull'86 /system e' pieno fino all'ultimo byte («mkdir:
   * /system/gdahome-removed: No space left on device»): spostarle dentro
   * /system non liberava niente, e GdAHome OS non ci stava. Spostate in
   * /data, liberano il posto. Un pannello installato prima (il 120) le ha
   * gia' in /system, e li' restano. */
  "R=/system/gdahome-removed; [ -d $R ] || R=/data/gdahome-removed-system",
  "D=/data/gdahome-removed",
  `TENERE='${DA_TENERE}'`,
  `SONOFF='${DI_SONOFF}'`,
  `SUPERFLUE='${SUPERFLUE}'`,
  `ALTRE='${ALTRE_SUPERFLUE}'`,
  `HARDWARE='${DELL_HARDWARE}'`,
  `SERVONO='${INDISPENSABILI}'`,
  /* La WebView e la tastiera che Android usa adesso: non si toccano. */
  "WEBVIEW=$(dumpsys webviewupdate 2>/dev/null | sed -n 's/.*Current WebView package (name, version): (\\([^,]*\\),.*/\\1/p' | head -n1)",
  "TASTIERA=$(settings get secure default_input_method 2>/dev/null | cut -d/ -f1)",
  /* Da dove viene il root: quello non si tocca, qualunque app lo porti. */
  'SU=$(command -v su 2>/dev/null); SU=$(readlink -f "$SU" 2>/dev/null || echo "$SU")',
];

/* Lo script che gira sul pannello, da root. La pulizia qui sopra, poi
 * GdAHome OS, il ponte Zigbee e l'animazione d'avvio (tenendo l'originale), e
 * l'ADB di rete fisso. Scrive «TOLTA <app>» per ognuna e finisce con GDA_OK,
 * o GDA_ERR <perche'>. */
export function scriptDiSistema() {
  return [
    ...INTESTAZIONE(),
    /* Prima di toccare qualunque cosa: GdAHome OS dev'essere arrivato. Se
     * manca ci si accorgeva dopo la pulizia, col pannello gia' senza la sua
     * schermata home e senza la nostra. */
    '[ -s $TMP/GdAHome-OS.apk ] || { echo "GDA_ERR GdAHome OS non e\' arrivato sul pannello"; exit 1; }',
    ...APRI_IN_SCRITTURA,
    ...righeDellaPulizia({
      primaDiTogliere: [
        /* L'ADB di rete per sempre, e **prima** di togliere le app: spesso e'
         * una di loro che lo riaccende a ogni avvio. Stava in fondo, dopo la
         * copia di GdAHome OS: se quella non riusciva (un /system pieno, e'
         * successo) lo script usciva con le app gia' tolte e l'ADB non ancora
         * fissato, e al primo riavvio il pannello non si raggiungeva piu'.
         * `persist.*` sta in /data: vale anche se in /system non c'e' posto
         * per la riga. Qui sopra build.prop e' gia' stato messo da parte. */
        "setprop persist.adb.tcp.port 5555",
        'grep -q "^service.adb.tcp.port=" /system/build.prop || printf "\\n# GdAHome OS: ADB di rete\\nservice.adb.tcp.port=5555\\n" >> /system/build.prop',
      ],
    }),
    "mkdir -p /system/app/GdAHomeOS",
    'cp $TMP/GdAHome-OS.apk /system/app/GdAHomeOS/GdAHomeOS.apk || { echo "GDA_ERR GdAHome OS non si copia in /system"; exit 1; }',
    "chmod 755 /system/app/GdAHomeOS; chmod 644 /system/app/GdAHomeOS/GdAHomeOS.apk",
    "chcon -R u:object_r:system_file:s0 /system/app/GdAHomeOS 2>/dev/null || true",
    "if [ -f $TMP/gdaserial ]; then cp $TMP/gdaserial /system/bin/gdaserial; chmod 755 /system/bin/gdaserial; chcon u:object_r:system_file:s0 /system/bin/gdaserial 2>/dev/null || true; fi",
    "if [ -f $TMP/bootanimation.zip ]; then",
    "  [ -f /system/media/bootanimation.zip ] && [ ! -f $R/bootanimation.zip.orig ] && mv /system/media/bootanimation.zip $R/bootanimation.zip.orig",
    "  mkdir -p /system/media; cp $TMP/bootanimation.zip /system/media/bootanimation.zip; chmod 644 /system/media/bootanimation.zip",
    "  chcon u:object_r:system_file:s0 /system/media/bootanimation.zip 2>/dev/null || true",
    "fi",
    /* L'ADB di rete per sempre: senza le app Sonoff nessuno lo riaccenderebbe. */
    'grep -q "^ro.gdahome.os=" /system/build.prop || printf "\\n# GdAHome OS\\nro.gdahome.os=2\\npersist.sys.gdahome=1\\nservice.adb.tcp.port=5555\\n" >> /system/build.prop',
    "setprop persist.adb.tcp.port 5555",
    ...righeDellaVelocita(),
    ...CHIUDI_IN_SCRITTURA,
    "rm -f $TMP/GdAHome-OS.apk $TMP/bootanimation.zip $TMP/gdaserial",
    "echo GDA_OK",
  ].join("\n");
}

/* Il ritocco: la pulizia e la velocita', su un pannello gia' GdAHome. Serve ai pannelli
 * installati prima che si sapesse di /oem — l'animazione Sonoff restava li' —
 * e gira a ogni aggiornamento: se non c'e' niente da togliere, non fa niente.
 * Quando cambia cosa toglie, si alza RITOCCO e i pannelli lo rifanno. */
/* 1: /oem. 2: la velocita' (processore, scheda video, WebView). 3: la
 * pulizia totale (le app aggiunte, come quella di Home Assistant). 4:
 * l'animazione d'avvio nuova («GdAHome» e non «GDAHOME»), rimessa. 5: le app
 * che Android non lasciava togliere (NSPanelTools) e i programmi Sonoff
 * lanciati da init (zgateway). 6: l'animazione del 120 in orizzontale, e
 * piu' leggera. 7: la cartella della pila Zigbee di Sonoff (mosquitto). 8: si tiene solo
 * quello che serve e il resto del produttore va via (DELL_HARDWARE). */
export const RITOCCO = 8;

/* La pulizia **per prova**: lo stesso giro sulle app, con le stesse regole,
 * ma scrive soltanto «TOGLIEREI <app> (<perche'>) <dove sta>». Non apre
 * /system in scrittura, non crea cartelle, non sposta e non disinstalla
 * niente: l'unica cosa che scrive e' l'elenco dei pacchetti in
 * /data/local/tmp, che toglie subito. Su un apparecchio mai visto si sa
 * cosa andrebbe via **prima** di installare (`Installatore.cosaToglierebbe`). */
export function scriptDellaProva() {
  return [...INTESTAZIONE(), "PROVA=1; OEM=0", ...righeDelGiroDelleApp(), "echo GDA_OK"].join("\n");
}

export function scriptDelRitocco() {
  return [
    ...INTESTAZIONE(),
    ...APRI_IN_SCRITTURA,
    ...righeDellaPulizia(),
    ...righeDellaVelocita(),
    ...CHIUDI_IN_SCRITTURA,
    "echo GDA_OK",
  ].join("\n");
}

/* Lo script del ripristino: rimette quello che l'installazione ha tolto, da
 * /system e da /data, l'animazione e il build.prop di prima. */
export function scriptDelRipristino() {
  return [
    "D=/data/gdahome-removed",
    ...APRI_IN_SCRITTURA,
    /* Prima via GdAHome, poi dentro le app di prima: su un /system pieno
     * (l'86) il posto per rimetterle e' quello che GdAHome libera. */
    "rm -rf /system/app/GdAHomeOS /system/bin/gdaserial /system/etc/init/gdahome.rc /system/etc/init/gdahome-sonoff.rc",
    "rm -f /data/local/tmp/webview-command-line",
    `rm -rf ${FOTO}`,
    /* Le app di sistema messe da parte: in /system (i pannelli installati
     * prima) o in /data (gli altri). */
    "for R in /system/gdahome-removed /data/gdahome-removed-system; do",
    "  [ -d $R ] || continue",
    "  [ -f $R/bootanimation.zip.orig ] || [ -f /system/gdahome-removed/bootanimation.zip.orig ] || [ -f /data/gdahome-removed-system/bootanimation.zip.orig ] || rm -f /system/media/bootanimation.zip",
    /* All'indietro: l'ultima cosa tolta torna per prima. Una cartella tolta
     * dopo un suo file (zgateway, poi la sua cartella) torna prima, e il file
     * ritrova il suo posto. */
    '  [ -f $R/manifest.txt ] && { tac $R/manifest.txt 2>/dev/null || cat $R/manifest.txt; } | while IFS="|" read -r pkg via; do',
    '    case "$via" in /vendor/*) mount -o rw,remount /vendor 2>/dev/null && VEN=1 ;; esac',
    '    [ -e $R/$pkg.removed ] && mkdir -p "$(dirname "$via")" && mv $R/$pkg.removed "$via" && { restorecon -R "$via" 2>/dev/null; echo "RIMESSA $pkg"; }',
    "  done",
    /* Il giro sopra sta in una pipe, e quello che segna resta li': /vendor si
     * richiude se nel manifesto c'era qualcosa di suo. */
    "  grep -q '|/vendor/' $R/manifest.txt 2>/dev/null && VEN=1",
    "  [ -f $R/bootanimation.zip.orig ] && mv $R/bootanimation.zip.orig /system/media/bootanimation.zip",
    "  [ -f $R/oem-bootanimation.zip.orig ] && mkdir -p /oem/media && mv $R/oem-bootanimation.zip.orig /oem/media/bootanimation.zip && echo RIMESSA animazione Sonoff",
    "  [ -f $R/build.prop.orig ] && cp -p $R/build.prop.orig /system/build.prop",
    "  rm -rf $R",
    "done",
    ...CHIUDI_IN_SCRITTURA,
    '[ -f $D/manifest.txt ] && while read -r pkg; do [ -f $D/$pkg.apk ] && pm install -r $D/$pkg.apk >/dev/null 2>&1 && echo "RIMESSA $pkg"; done < $D/manifest.txt',
    "rm -rf $D",
    "echo GDA_OK",
  ].join("\n");
}

export class Installatore {
  constructor({
    adb,
    cartellaDeiPezzi = "/app/muro",
    cartellaDelleCopie = CARTELLA_DELLE_COPIE,
    abbinaPannello = null,
    dispositivi = null,
    scriviCopia = null,
    muroPackage = "com.gdahome.muro",
    attesaDelRiavvio = undefined,
    attesaDellAbbinamento = undefined,
    passoDellaBarra = 2_000,
    copiaFerma = 90_000,
    copiaAlMassimo = 60 * 60_000,
    senzaDirettaPer = 30 * 60_000,
    pazienzaDelCollegamento = 60_000,
    indirizzoDiCasa = null,
    copiaDiretta = null,
  } = {}) {
    this.adb = adb;
    this.pezzi = cartellaDeiPezzi;
    this.copie = cartellaDelleCopie;
    this.abbinaPannello = abbinaPannello;
    this.dispositivi = dispositivi;
    /* Come si scrive una partizione sul disco: in streaming da adb, o un
     * finto nelle prove. Prima non c'era nessuno: «Questo add-on non puo'
     * scrivere la copia di sicurezza». */
    this.scriviCopia =
      scriviCopia ||
      ((indirizzo, comando, dove, opzioni) =>
        this.adb.copiaInFile(indirizzo, comando, dove, opzioni));
    this.muroPackage = muroPackage;
    /* Quanto aspettare il pannello dopo il riavvio: corto nelle prove. */
    this.attesaDelRiavvio = attesaDelRiavvio;
    /* Quanto aspettare che il pannello entri nella casa: corto nelle prove. */
    this.attesaDellAbbinamento = attesaDellAbbinamento;
    /* Ogni quanto la barra di una copia guarda quanto e' arrivato. */
    this.passoDellaBarra = passoDellaBarra;
    /* Dopo quanto una copia che non avanza si considera ferma. */
    this.copiaFerma = copiaFerma;
    /* Il tetto di un tentativo di copia verso il pannello. Largo: che la
     * copia sia viva lo dice la misura che cresce, non l'orologio. */
    this.copiaAlMassimo = copiaAlMassimo;
    /* Per quanto si lascia stare la strada diretta dopo che un pannello non
     * e' riuscito a collegarsi. */
    this.senzaDirettaPer = senzaDirettaPer;
    /* Quanto si aspetta, all'inizio di un lavoro, che adb riprenda un
     * collegamento caduto. */
    this.pazienzaDelCollegamento = pazienzaDelCollegamento;
    /* L'indirizzo dell'add-on sulla rete di casa, per la copia diretta. */
    this.indirizzoDiCasa = indirizzoDiCasa;
    this.copiaDiretta =
      copiaDiretta ||
      ((indirizzo, comando, dove, opzioni) =>
        typeof this.adb.copiaDiretta === "function"
          ? this.adb.copiaDiretta(indirizzo, comando, dove, opzioni)
          : Promise.reject(Object.assign(new Error("niente copia diretta"), { causa: "diretta" })));
  }

  /* Ci si collega al pannello; se non va, la frase che dice **perche'**, o ""
   * se e' andata. «Il pannello non risponde» lo si diceva per tutto: per un
   * pannello spento, per uno che aspetta il «Consenti», per uno con l'ADB di
   * rete chiuso. Sono tre guai diversi, e chi legge deve sapere quale.
   * `muto`: la frase per quando non si sa di piu' (un adb che non lo dice).
   *
   * Un lavoro comincia da qui, e qui ha pazienza: se il collegamento di prima
   * e' caduto e adb lo sta riprendendo (`Adb.provaCollegamento`) lo si
   * aspetta fino a un minuto, invece di dire «non risponde» a un pannello
   * che c'e'. */
  async _nonSiCollega(indirizzo, muto = "Il pannello non risponde.") {
    if (typeof this.adb.provaCollegamento !== "function")
      return (await this.adb.connetti(indirizzo)) ? "" : muto;
    const prova = await this.adb.provaCollegamento(indirizzo, {
      pazienza: this.pazienzaDelCollegamento,
    });
    if (prova.ok) {
      await this.tieniApertoLAdb(indirizzo);
      return "";
    }
    if (prova.causa === "offline")
      return `${muto.replace(/\.$/, "")}: il suo collegamento e' caduto e in un minuto non e' tornato. E' spento, o fuori dal Wi-Fi: se invece e' acceso e mostra la plancia, riprova fra un minuto.`;
    if (prova.causa === "non_autorizzato")
      return "Il pannello risponde, ma non lascia entrare questo add-on. Se sul suo schermo c'e' «Consentire il debug USB?», tocca «Consenti» (con «Consenti sempre da questo computer») e riprova; se non c'e' niente, il suo ADB si sta riavviando: riprova fra un minuto.";
    if (prova.causa === "rifiutato")
      /* «C'e' un modo per uscire da GdA dall'app? Perche' da pannello non me
       * lo fa fare.» Lo Shelly chiude l'ADB quando si riaccende: si dice come
       * riaprirlo dal pannello stesso, senza l'add-on. */
      return "Il pannello e' acceso, ma il suo ADB di rete e' chiuso (la porta 5555 rifiuta): finche' non si riaccende, l'add-on non lo puo' comandare. Per riaccenderlo, sul pannello apri il menu › Informazioni › «Apri il software del produttore» (o le impostazioni del produttore), e da li' l'ADB di rete (sullo Shelly: Impostazioni › Generali › Info dispositivo, H F H H F F F F); poi riprova.";
    if (prova.causa === "irraggiungibile")
      return `${muto.replace(/\.$/, "")}: al suo indirizzo adesso non c'e' nessuno. E' spento, fuori dal Wi-Fi, o il router gli ha dato un altro indirizzo.`;
    return muto;
  }

  /* «Il problema e' che ora non va nulla da add-on.» Lo Shelly Wall Display
   * chiude l'ADB di rete quando si riaccende (si riapre solo coi tocchi H F
   * H H F F F F nelle sue impostazioni), e da li' l'add-on non arriva piu' al
   * pannello: ne' per comandarlo, ne' per rimettere il software del
   * produttore. Il porto fisso fra le proprieta' che restano
   * (`persist.adb.tcp.port`, in /data) lo riapre a ogni accensione, e
   * l'utente shell di adb lo puo' scrivere anche senza root. Si fissa la
   * prima volta che il pannello risponde, una volta sola per indirizzo:
   * vale per i pannelli gia' installati come per i nuovi. Se il sistema non
   * lo lascia scrivere non cambia niente, e si riprova al prossimo avvio
   * dell'add-on. */
  async tieniApertoLAdb(indirizzo) {
    this._adbFissato ??= new Set();
    if (this._adbFissato.has(indirizzo) || typeof this.adb.shell !== "function") return false;
    /* «Penso pero' che l'adb, se si riavvia il pannello, si richiuda»: su
     * tanti Android 8.1 le proprieta' `persist.*` le scrive solo root, e
     * l'utente shell si sente dire di no. Sui pannelli `userdebug` (lo
     * Shelly, il 4" POE) root c'e' (`su`): se da utente non e' bastato, si
     * riprova da li'. */
    const fissa = async (root) => {
      try {
        const letto = await this.adb.shell(
          indirizzo,
          "settings put global adb_enabled 1; setprop persist.adb.tcp.port 5555; getprop persist.adb.tcp.port",
          { root },
        );
        return (
          String(letto ?? "")
            .trim()
            .split(/\s+/)
            .pop() === "5555"
        );
      } catch {
        return false;
      }
    };
    const fissato = (await fissa(false)) || (await fissa(true));
    if (fissato) this._adbFissato.add(indirizzo);
    return fissato;
  }

  /* Per chi chiede dal pannello stesso («Aggiorna il software» dal suo
   * menu): il perche' l'add-on non ci arriva, o "" se ci arriva. */
  percheNonCiArrivo(indirizzo) {
    return this._nonSiCollega(indirizzo, "L'add-on non arriva al pannello.");
  }

  /* Come sopra, ma lancia: per chi non ha un esito da tornare. */
  async _collegati(indirizzo) {
    const chiuso = await this._nonSiCollega(indirizzo);
    if (chiuso) throw perUtente(chiuso);
  }

  _pezzo(nome) {
    return join(this.pezzi, nome);
  }

  _ceIlPezzo(nome) {
    return existsSync(this._pezzo(nome));
  }

  /* Le WebView da mettere su un pannello che l'ha troppo vecchia, in ordine
   * di prova: quella messa a mano nella cartella condivisa
   * (`/share/gdahome-os/webview.apk`) o portata come `webview.apk`, poi la
   * WebView di Chromium che l'add-on porta, firmata con le chiavi di prova
   * pubbliche di Android (`webview-testkey.apk`, `webview-platform.apk`,
   * dalla CI). `chiave`: quella che firma la WebView del pannello, se si sa
   * — va per prima la sua. */
  webviewDaProvare(chiave = "") {
    const elenco = [];
    if (this._ceIlPezzo("webview.apk")) elenco.push(this._pezzo("webview.apk"));
    const data = join(this.copie, "webview.apk");
    if (existsSync(data)) elenco.push(data);
    const varianti = ["testkey", "platform"].sort((a, b) => (b === chiave) - (a === chiave));
    for (const k of varianti)
      if (this._ceIlPezzo(`webview-${k}.apk`)) elenco.push(this._pezzo(`webview-${k}.apk`));
    return elenco;
  }

  /** Se c'e' una WebView da mettere: per la verifica. */
  webviewDaMettere() {
    return this.webviewDaProvare()[0] || "";
  }

  /* La WebView del pannello: il pacchetto e la versione grande. Su Android 7
   * `dumpsys webviewupdate` non la dice: allora dalla scelta di Android e dal
   * pacchetto. */
  async _laWebviewDelPannello(indirizzo, { root = false } = {}) {
    const detto = String(
      await this.adb
        .shell(
          indirizzo,
          `dumpsys webviewupdate 2>/dev/null | grep -i -m1 -E '(current|preferred) webview package'; echo "scelta: $(settings get global webview_provider 2>/dev/null)"`,
          { root, attesa: 20_000 },
        )
        .catch(() => ""),
    );
    const m = /webview package[^\n]*?\(([\w.]+),\s*(\d+)\./i.exec(detto);
    if (m) return { pkg: m[1], grande: Number(m[2]) };
    const scelta = (/^scelta: ([\w.]+)\s*$/m.exec(detto) || [])[1];
    const pkg = scelta && scelta !== "null" ? scelta : "com.android.webview";
    const v = String(
      await this.adb
        .shell(indirizzo, `dumpsys package ${pkg} 2>/dev/null | grep -m1 versionName`, {
          root,
          attesa: 20_000,
        })
        .catch(() => ""),
    );
    return { pkg, grande: Number((/versionName=(\d+)\./.exec(v) || [])[1]) || 0 };
  }

  /* Con che chiave e' firmata la WebView `pkg` del pannello: `chiave` e' il
   * nome della chiave di prova di Android, "" se e' del produttore, null se
   * non si e' letta. */
  async _chiaveDellaWebView(indirizzo, pkg) {
    const percorso = (/package:(\S+)/.exec(
      String(
        await this.adb
          .shell(indirizzo, `pm path ${pkg} 2>/dev/null`, { root: false, attesa: 20_000 })
          .catch(() => ""),
      ),
    ) || [])[1];
    if (!percorso) return { chiave: null, firme: [], percorso: "" };
    const dir = mkdtempSync(join(tmpdir(), "gda-webview-"));
    try {
      const locale = join(dir, "webview.apk");
      await this.adb.pull(indirizzo, percorso, locale);
      const firme = firmeDellApk(readFileSync(locale));
      const nota = firme.find((f) => f.chiave);
      return { chiave: nota ? nota.chiave : firme.length ? "" : null, firme, percorso };
    } catch (e) {
      return { chiave: null, firme: [], percorso, errore: String(e?.message || e).split("\n")[0] };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  /* Mette la WebView se quella del pannello e' sotto la 108. Prima si guarda
   * chi la firma: firmata dal produttore, senza root non c'e' niente da fare;
   * con una chiave di prova si prova prima la nostra con la stessa chiave.
   * Torna cosa e' successo, a parole, o "" se non c'era niente da fare. Una
   * WebView messa riapre GdAHome Muro, che la usa subito. */
  async _aggiornaLaWebview(indirizzo, { root = false } = {}) {
    if (!this.webviewDaProvare().length) return "";
    const { pkg, grande } = await this._laWebviewDelPannello(indirizzo, { root });
    if (grande >= 108) return "";
    const firma = await this._chiaveDellaWebView(indirizzo, pkg);
    const daProvare = this.webviewDaProvare(firma.chiave || "");
    /* Del produttore: le nostre non passano. Restano quelle messe a mano. */
    const nostre = (apk) => /webview-(testkey|platform)\.apk$/.test(apk);
    const elenco = firma.chiave === "" ? daProvare.filter((a) => !nostre(a)) : daProvare;
    if (!elenco.length)
      return `la WebView ${grande || "?"} e' firmata dal produttore: senza root non si aggiorna`;
    let ultimo = "";
    for (const apk of elenco) {
      try {
        await this.adb.install(indirizzo, apk);
        await this._riapriIlMuro(indirizzo);
        return `WebView aggiornata (${basename(apk)})`;
      } catch (e) {
        ultimo = String(e?.message || e).split("\n")[0];
      }
    }
    return `la WebView non si e' aggiornata (${ultimo})`;
  }

  /* Quale app del pannello, per il suo processore: quella a 32 bit solo se il
   * pannello non sa fare i 64 e l'add-on ce l'ha; nel dubbio i 64, che e'
   * quello di tutti i pannelli visti finora. */
  async _muroPerIlPannello(indirizzo) {
    const abi =
      typeof this.adb.getprop === "function"
        ? String(
            (await this.adb.getprop(indirizzo, "ro.product.cpu.abilist").catch(() => "")) || "",
          )
        : "";
    if (abi.trim() && !/arm64-v8a/.test(abi) && this._ceIlPezzo(MURO_ARM)) return MURO_ARM;
    return MURO;
  }

  /* Installazione completa. `avanti({passo, dettaglio, percento})` avvisa la
   * console a ogni passo. Torna { errore?, passoRotto?, os, app, modello, … }. */
  async installa({
    indirizzo,
    planciaId,
    utente,
    nome,
    avanti: dillo,
    fotoDiPrima = null,
    copiaDiPrima = "",
    /* Le fasi del riavvio finale, per la barra della console. */
    segui = () => {},
  }) {
    /* Il passo a cui si e' arrivati: un errore inatteso si segna li', non
     * sempre sulla «Verifica». */
    let passo = 0;
    const avanti = (cosa) => {
      passo = cosa.passo ?? passo;
      dillo(cosa);
    };
    try {
      /* 0. I pezzi ci sono? Meglio accorgersene prima di toccare il pannello. */
      const osApk = "GdAHome-OS.apk";
      const muroApk = await this._muroPerIlPannello(indirizzo);
      if (!this._ceIlPezzo(osApk))
        return { errore: "Manca GdAHome OS in questo add-on: aggiornalo.", passoRotto: 2 };
      if (!this._ceIlPezzo(muroApk))
        return {
          errore: "L'app GdAHome Muro non e' ancora arrivata: serve una casa Premium collegata.",
          passoRotto: 2,
        };

      // 1. Verifica
      avanti({ passo: 0, dettaglio: "" });
      const chiuso = await this._nonSiCollega(indirizzo, "Il pannello non risponde piu'.");
      if (chiuso) return { errore: chiuso, passoRotto: 0 };
      if ((await this.adb.root(indirizzo)) !== "0")
        return { errore: "Il pannello non e' sbloccato (root).", passoRotto: 0 };
      await this._svegliaLaRete(indirizzo);
      const schermo = (await this._schermo(indirizzo)) || "";
      /* Un NSPanel e' un 86 o un 120; un altro display con root va per la
       * stessa strada, ma senza il nome e senza l'animazione d'avvio del
       * Sonoff, che ha le misure di quei due schermi. */
      const famiglia = (await this.riconosci(indirizzo).catch(() => null))?.famiglia || "nspanel";
      const modello =
        famiglia !== "nspanel" ? "" : schermo === "480x480" ? "86" : schermo ? "120" : "";
      const android = await this.adb.getprop(indirizzo, "ro.build.version.release").catch(() => "");
      avanti({
        passo: 0,
        dettaglio: `NSPanel Pro ${modello || "?"} · Android ${android} · root ok`,
      });

      // 2. Copia di sicurezza: prima la fotografia sul pannello, che e'
      // svelta; se non c'e' posto, la copia di sempre verso Home Assistant.
      //
      // Un nuovo tentativo dopo un errore riusa la copia del tentativo di
      // prima: e' quella del sistema com'era, mentre adesso potrebbe essere
      // gia' cambiato a meta'. E non la si rifa' per niente.
      avanti({ passo: 1, dettaglio: "Leggo le partizioni…" });
      const riusata = fotoDiPrima && (await this._fotoCe(indirizzo, fotoDiPrima));
      if (riusata)
        avanti({
          passo: 1,
          dettaglio: "gia' fatta sul pannello, al tentativo di prima",
          percento: 100,
        });
      else if (copiaDiPrima && existsSync(copiaDiPrima))
        avanti({
          passo: 1,
          dettaglio: `gia' su Home Assistant, dal tentativo di prima (${basename(copiaDiPrima)})`,
          percento: 100,
        });
      const foto =
        riusata || (copiaDiPrima && existsSync(copiaDiPrima))
          ? { gia: true }
          : await this._fotoSulPannello(indirizzo, (dettaglio, percento) =>
              avanti({ passo: 1, dettaglio, percento }),
            );
      const copia = foto.gia
        ? {}
        : foto.foto
          ? { foto: foto.foto }
          : await this._copiaDiSicurezza(
              indirizzo,
              nome || indirizzo,
              (fatte, tutte, quale, percento) =>
                avanti({
                  passo: 1,
                  dettaglio: quale
                    ? `${quale} (${fatte + 1}/${tutte})`
                    : `fatta: ${tutte} partizioni`,
                  percento: percento ?? Math.round((fatte / tutte) * 100),
                }),
            );
      if (copia.errore) return { errore: copia.errore, passoRotto: 1 };
      /* La fotografia sul pannello va su Home Assistant dopo, in sottofondo:
       * lo dice ogni uscita da qui in poi, anche un errore. */
      const daPortare = copia.foto ? { copiaDaPortare: copia.foto } : {};

      /* Ogni passo dice la fase in cui e', con la sua barra: «Installazione»
       * ferma su «Copio i file sul pannello…» non diceva se andava avanti. */
      const fase = (n) => {
        passo = n;
        return (testo, percento) => avanti({ passo: n, dettaglio: testo, percento });
      };

      // 3. Installazione
      const inst = await this._installaOs(indirizzo, modello, osApk, muroApk, fase(2));
      if (inst.errore) return { errore: inst.errore, passoRotto: 2, ...daPortare };
      fase(2)(`Fatto: tolte ${inst.tolte ?? 0} app Sonoff e superflue`, 100);

      // 4. Abbinamento
      const abb = await this._abbina(indirizzo, { nome, utente, planciaId }, fase(3));
      if (abb.errore) return { errore: abb.errore, passoRotto: 3, ...daPortare };
      fase(3)("Fatto: il foglietto e' sul pannello, entra nella casa al riavvio", 100);

      // 5. Riavvio, e GdAHome OS che parte davvero
      /* Le fasi del riavvio vanno anche a `segui`, che ne fa la barra della
       * console (spento, Android pronto, GdAHome nella casa): e' lo stesso
       * riavvio del tasto «Riavvia», visto da qui. */
      fase(4)("Il pannello si riavvia…", 5);
      segui("spegne");
      await this._riavvia(indirizzo, { visto: (come) => segui("spento", come) });
      const dopo = await this._dopoIlRiavvio(indirizzo, {
        ...this.attesaDelRiavvio,
        dice: fase(4),
        pronto: () => segui("android"),
      });
      if (dopo.errore) {
        segui("fermo", { errore: dopo.errore });
        return { errore: dopo.errore, passoRotto: 4, ...daPortare };
      }

      /* E il pannello e' entrato davvero nella casa? GdAHome OS ha aperto
       * GdAHome Muro, che legge il foglietto e si collega. Se non succede, il
       * sistema resta installato — non si butta via niente — ma lo si dice,
       * e il giro degli aggiornamenti riprova l'abbinamento da solo. */
      fase(4)("GdAHome OS e' partito: aspetto che il pannello entri nella casa…", 92);
      const entrato = await this._controllaLAbbinamento(indirizzo, {
        dispositivo: abb.dispositivo,
        dal: abb.dal,
        ...this.attesaDellAbbinamento,
        dice: fase(4),
      });
      if (entrato.abbinato) fase(4)("Fatto: GdAHome OS e' attivo e il pannello e' nella casa", 100);
      segui(entrato.abbinato ? "tornato" : "fermo", { errore: entrato.errore || "" });
      await this.adb.stacca(indirizzo);

      return {
        abbinato: entrato.abbinato,
        abbinatoIl: abb.dal,
        ...(entrato.abbinato ? {} : { avviso: entrato.errore, passoRotto: 3 }),
        ritocco: RITOCCO,
        os: inst.os,
        app: inst.versioni?.muro?.nome || abb.app,
        versioni: inst.versioni || null,
        modello,
        schermo,
        dispositivo: abb.dispositivo,
        ...daPortare,
      };
    } catch (errore) {
      return { errore: scusa(errore), passoRotto: passo };
    }
  }

  /* Che pannello c'e' a questo indirizzo: famiglia, strada, nome, schermo,
   * Android, root. Senza root si puo' fare tutto questo. */
  async riconosci(indirizzo) {
    const leggi = (nome) => this.adb.getprop(indirizzo, nome).catch(() => "");
    const produttore = await leggi("ro.product.manufacturer");
    const marca = await leggi("ro.product.brand");
    const modello = await leggi("ro.product.model");
    const android = await leggi("ro.build.version.release");
    const schermo = (await this._schermo(indirizzo)) || "";
    const gdahomeOs = await leggi("ro.gdahome.os");
    const pacchetti = String(
      await this.adb
        .shell(indirizzo, "pm list packages | grep -iE 'ewelink|sonoff|coolkit' | head -n 3", {
          root: false,
        })
        .catch(() => ""),
    );
    const famiglia = famigliaDelPannello({ produttore, marca, modello, pacchetti, gdahomeOs });
    const root = (await this.adb.root?.(indirizzo).catch(() => "")) === "0";
    const scrivibile = root && (await this._sistemaScrivibile(indirizzo));
    return {
      famiglia,
      root,
      scrivibile,
      percorso: percorsoDelPannello({ root, scrivibile }),
      /* L'NSPanel per nome, non per la sua scheda («Rockchip px30_evb»). */
      nome:
        famiglia === "shelly"
          ? "Shelly Wall Display"
          : famiglia === "nspanel"
            ? `NSPanel Pro ${schermo === "480x480" ? "86" : "120"}`
            : nomeDelModello({ produttore, marca, modello }),
      schermo,
      android,
    };
  }

  /* /system si puo' scrivere? No con dm-verity (il sistema montato da un
   * /dev/block/dm-…): li' GdAHome OS nel sistema non ci va. */
  async _sistemaScrivibile(indirizzo) {
    const detto = await this.adb
      .shell(indirizzo, "mount | grep -E ' /system | / ' | head -n1", { root: true })
      .catch(() => "");
    /* Come la verifica di sempre (`pannelli.js`, gia' provata sui pannelli):
     * scrivibile e' tutto quello che non e' dm-verity. */
    return !/\/dev\/block\/dm-/.test(String(detto));
  }

  /* Le app da spegnere su un pannello senza root: il launcher del produttore
   * — la sua interfaccia, il «secondo sistema» — e le app inutili a muro.
   * Mai quelle di base di Android (DA_TENERE), mai la WebView ne' i servizi
   * Google, mai GdAHome. Sullo Shelly la sua app resta accesa: e' lei che
   * comanda i rele' e legge i sensori, e senza root nessun altro puo'. */
  async _daSpegnere(indirizzo, { famiglia, casaDiPrima }) {
    const elenco = String(
      await this.adb.shell(indirizzo, "pm list packages -e", { root: false }).catch(() => ""),
    )
      .split("\n")
      .map((r) => r.replace(/^package:/, "").trim())
      .filter(Boolean);
    const tenere = new RegExp(DA_TENERE);
    const superflue = new RegExp(SUPERFLUE);
    const deiDisplay = new RegExp(SUPERFLUE_DEI_DISPLAY);
    const casa = String(casaDiPrima || "").split("/")[0];
    /* La WebView che Android usa adesso: su Android 7 spesso e' Chrome
     * (`com.android.chrome`), che non si chiama «webview» e che il produttore
     * puo' aver messo come app aggiunta. Spenta lei, GdAHome Muro non ha con
     * cosa disegnare e si chiude all'avvio (lo Shelly Wall Display). */
    const webviewInUso = (/(?:current|preferred) webview package[^\n]*?\(([\w.]+),/i.exec(
      String(
        await this.adb
          .shell(indirizzo, "dumpsys webviewupdate 2>/dev/null", { root: false })
          .catch(() => ""),
      ),
    ) || [])[1];
    /* Le app aggiunte da qualcuno (`-3`): si spengono anche quelle. */
    const aggiunte = new Set(
      String(
        await this.adb.shell(indirizzo, "pm list packages -3 -e", { root: false }).catch(() => ""),
      )
        .split("\n")
        .map((r) => r.replace(/^package:/, "").trim())
        .filter(Boolean),
    );
    const tastiera = String(
      await this.adb
        .shell(indirizzo, "settings get secure default_input_method", { root: false })
        .catch(() => ""),
    )
      .trim()
      .split("/")[0];
    const hardware = new RegExp(DELL_HARDWARE, "i");
    /* Quelli senza i quali Android non riparte: mai, nemmeno se qualcuno li
     * ha aggiornati (e allora risultano fra le app «aggiunte»). */
    const servono = new RegExp(INDISPENSABILI);
    const candidate = elenco.filter((pkg) => {
      if (tenere.test(pkg) || servono.test(pkg) || /^com\.gdahome\./.test(pkg)) return false;
      if (/webview|chrome/i.test(pkg) || hardware.test(pkg)) return false;
      if (pkg === webviewInUso || pkg === tastiera) return false;
      /* Sullo Shelly la sua app resta: e' lei che comanda i rele' e legge i
       * sensori per Home Assistant, e senza root nessun altro puo' farlo.
       * Spenta lei, le luci collegate ai rele' non si comandano piu'. */
      if (famiglia === "shelly" && /shelly/i.test(pkg)) return false;
      return true;
    });
    /* Quelle conosciute vanno via comunque; le altre solo se Android non le
     * tiene accese sempre (persistenti): una persistente spenta puo' non far
     * ripartire il sistema. */
    const sicure = (pkg) =>
      pkg === casa || superflue.test(pkg) || deiDisplay.test(pkg) || aggiunte.has(pkg);
    const daChiedere = candidate.filter((pkg) => !sicure(pkg));
    const persistenti = new Set(
      daChiedere.length
        ? String(
            await this.adb
              .shell(
                indirizzo,
                /* Persistenti, o risorse del sistema (in una cartella
                 * `framework`): restano tutte e due. */
                `for p in ${daChiedere.join(" ")}; do if dumpsys package "$p" 2>/dev/null | grep -m1 -q PERSISTENT || pm path "$p" 2>/dev/null | grep -q /framework/; then echo "$p"; fi; done`,
                { root: false, attesa: 120_000 },
              )
              .catch(() => daChiedere.join("\n")),
          )
            .split("\n")
            .map((r) => r.trim())
            .filter(Boolean)
        : [],
    );
    return candidate.filter((pkg) => sicure(pkg) || !persistenti.has(pkg));
  }

  /* Cosa toglierebbe (con root) o spegnerebbe (senza) la pulizia su questo
   * pannello, **senza toccare niente**: per guardare l'elenco prima di
   * installare su un apparecchio mai visto. Con root e /system scrivibile
   * gira `scriptDellaProva` — le stesse regole dell'installazione vera —
   * senza, si chiede a `_daSpegnere`. Torna { percorso, toglie: [{ pkg,
   * perche, dove }] }. */
  async cosaToglierebbe({ indirizzo, famiglia = "android" }) {
    const root = (await this.adb.root?.(indirizzo).catch(() => "")) === "0";
    if (root && (await this._sistemaScrivibile(indirizzo))) {
      const dove = "/data/local/tmp/gda-prova.sh";
      await this._mandaLoScript(indirizzo, dove, scriptDellaProva());
      const esito = String(
        await this.adb.shell(indirizzo, `sh ${dove}; rm -f ${dove}`, {
          root: true,
          attesa: 3 * 60_000,
        }),
      );
      if (!/GDA_OK/.test(esito))
        throw perUtente("La prova della pulizia non e' arrivata in fondo.");
      return {
        percorso: "completo",
        toglie: [...esito.matchAll(/^TOGLIEREI (\S+) \(([^)]*)\) ?(.*)$/gm)].map((m) => ({
          pkg: m[1],
          perche: m[2],
          dove: m[3].trim(),
        })),
      };
    }
    const casaDiPrima =
      String(
        await this.adb
          .shell(
            indirizzo,
            "cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME",
            { root: false },
          )
          .catch(() => ""),
      )
        .trim()
        .split("\n")
        .pop()
        ?.trim() || "";
    const spente = await this._daSpegnere(indirizzo, { famiglia, casaDiPrima });
    return {
      percorso: "leggero",
      toglie: spente.map((pkg) => ({ pkg, perche: "si spegne", dove: "" })),
    };
  }

  /* La copia del software di un pannello senza root: gli APK delle app che si
   * spengono, su Home Assistant (/share/gdahome-os/<pannello>-<data>/app/),
   * con un elenco. Se un giorno una non si riaccende, si reinstalla da qui. */
  async _copiaDelleApp(indirizzo, nome, quali, dice = () => {}) {
    const dir = join(this.copie, `${cartellaSicura(nome)}-${dataPerCartella(new Date())}`, "app");
    mkdirSync(dir, { recursive: true });
    const elenco = [];
    for (let k = 0; k < quali.length; k += 1) {
      const pkg = quali[k];
      dice(`Copio ${pkg} (${k + 1}/${quali.length})…`, Math.round((k / quali.length) * 100));
      const percorsi = String(
        await this.adb.shell(indirizzo, `pm path ${pkg}`, { root: false }).catch(() => ""),
      )
        .split("\n")
        .map((r) => r.replace(/^package:/, "").trim())
        .filter((r) => r.endsWith(".apk"));
      const sua = join(dir, pkg);
      mkdirSync(sua, { recursive: true });
      const presi = [];
      for (const remoto of percorsi) {
        const locale = join(sua, remoto.split("/").pop());
        try {
          await this.adb.pull(indirizzo, remoto, locale);
          presi.push(remoto.split("/").pop());
        } catch (_e) {
          /* Un APK che senza root non si legge: l'app resta spenta, e si
           * riaccende lo stesso. */
        }
      }
      elenco.push({ pkg, apk: presi });
    }
    writeFileSync(join(dir, "app.json"), `${JSON.stringify(elenco, null, 2)}\n`);
    return { dir, elenco };
  }

  /* GdAHome leggero: per lo Shelly Wall Display e per ogni display Android.
   *
   * Niente root, niente partizioni, niente copia di sicurezza: si installano
   * GdAHome Muro e GdAHome OS come app qualunque, GdAHome OS diventa la
   * schermata home, lo schermo resta acceso, e il pannello entra nella casa.
   * Le app del produttore restano tutte: sullo Shelly i rele' e i sensori li
   * tiene la sua app, e resta li'. Tornare com'era (`togliGdAHome`) vuol dire
   * rimettere la home di prima e togliere le due app.
   *
   * Passi: 0 verifica, 1 installazione, 2 abbinamento, 3 avvio. */
  async installaLeggero({ indirizzo, planciaId, utente, nome, avanti }) {
    const fase = (passo) => (testo, percento) => avanti({ passo, dettaglio: testo, percento });
    try {
      const muroApk = await this._muroPerIlPannello(indirizzo);
      for (const p of ["GdAHome-OS.apk", muroApk])
        if (!this._ceIlPezzo(p))
          return {
            errore: "Mancano i pezzi di GdAHome in questo add-on: aggiornalo.",
            passoRotto: 2,
          };
      /* La copia va su Home Assistant: senza dove scriverla, non si comincia. */
      try {
        mkdirSync(this.copie, { recursive: true });
      } catch (errore) {
        return {
          errore: `Non riesco a creare la cartella della copia (${this.copie}): ${errore.code || errore.message}.`,
          passoRotto: 1,
        };
      }

      // 0. Verifica
      fase(0)("Mi collego al pannello…", 10);
      const chiuso = await this._nonSiCollega(indirizzo, "Il pannello non risponde piu'.");
      if (chiuso) return { errore: chiuso, passoRotto: 0 };
      const chi = await this.riconosci(indirizzo);
      /* Android 7 basta: e' il minimo di GdAHome Muro e di GdAHome OS (lo
       * Shelly Wall Display ha il 7.0). */
      if (Number.parseInt(chi.android, 10) < 7)
        return {
          errore: `Serve Android 7 o piu' nuovo: questo ha Android ${chi.android}.`,
          passoRotto: 0,
        };
      fase(0)(`${chi.nome || "Pannello Android"} · Android ${chi.android}`, 100);

      // 1. La copia del software del produttore
      /* La home di prima, per tornarci: l'ultima riga di resolve-activity. */
      const casaDiPrima =
        String(
          await this.adb
            .shell(
              indirizzo,
              "cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME",
              { root: false },
            )
            .catch(() => ""),
        )
          .trim()
          .split("\n")
          .pop()
          ?.trim() || "";
      const spente = await this._daSpegnere(indirizzo, { famiglia: chi.famiglia, casaDiPrima });
      const copia = await this._copiaDelleApp(indirizzo, nome || indirizzo, spente, fase(1));
      fase(1)(`Fatto: copiate ${spente.length} app del produttore su Home Assistant`, 100);

      // 2. Installazione
      await this._installaConLaBarra(indirizzo, muroApk, {
        nome: "l'app GdAHome Muro",
        permessi: true,
        dice: (t, pc) => fase(2)(t, Math.round((pc ?? 0) * 0.45)),
      });
      await this._installaConLaBarra(indirizzo, "GdAHome-OS.apk", {
        nome: "GdAHome OS",
        dice: (t, pc) => fase(2)(t, 45 + Math.round((pc ?? 0) * 0.45)),
      });
      /* La WebView, se e' vecchia e c'e' quella da mettere. */
      const webview = await this._aggiornaLaWebview(indirizzo);
      if (webview) fase(2)(webview, 91);
      fase(2)("GdAHome OS diventa la schermata home, lo schermo resta acceso…", 92);
      await this._impostazioniLeggere(indirizzo);
      /* Il software del produttore si spegne solo adesso, con GdAHome gia'
       * home: il pannello non resta mai senza una schermata. */
      for (const pkg of spente)
        await this.adb
          .shell(indirizzo, `pm disable-user --user 0 ${pkg}`, { root: false })
          .catch(() => {});
      fase(2)(`Fatto: GdAHome e' installato, ${spente.length} app del produttore spente`, 100);

      // 3. Abbinamento
      const abb = await this._abbina(indirizzo, { nome, utente, planciaId, viaApp: true }, fase(3));
      if (abb.errore)
        return { errore: abb.errore, passoRotto: 3, casaDiPrima, spente, copia: copia.dir };
      fase(3)("Fatto: il foglietto e' arrivato all'app", 100);

      // 4. Avvio
      fase(4)("Apro GdAHome…", 30);
      await this._riapriIlMuro(indirizzo);
      await this.adb
        .shell(indirizzo, "am start -n com.gdahome.os/.ui.AvvioActivity", { root: false })
        .catch(() => {});
      const entrato = await this._controllaLAbbinamento(indirizzo, {
        dispositivo: abb.dispositivo,
        dal: abb.dal,
        ...this.attesaDellAbbinamento,
        dice: fase(4),
      });
      if (entrato.abbinato) fase(4)("Fatto: GdAHome e' sul pannello, nella casa", 100);
      const versioni = await this.versioniSulPannello(indirizzo);
      await this.adb.stacca(indirizzo);
      return {
        os: versioni.os?.nome || "",
        app: versioni.muro?.nome || abb.app,
        versioni,
        modello: "",
        nomeDelModello: chi.nome,
        famiglia: chi.famiglia,
        percorso: "leggero",
        schermo: chi.schermo,
        casaDiPrima,
        spente,
        copia: copia.dir,
        dispositivo: abb.dispositivo,
        abbinato: entrato.abbinato,
        abbinatoIl: abb.dal,
        ritocco: RITOCCO,
        ...(entrato.abbinato ? {} : { avviso: entrato.errore, passoRotto: 3 }),
      };
    } catch (errore) {
      return { errore: scusa(errore) };
    }
  }

  /* Le impostazioni del muro che si possono dare senza root: la home, lo
   * schermo sempre acceso (lo spegne e lo riaccende la plancia), niente
   * salvaschermo, animazioni corte, e le due app mai fermate dal risparmio. */
  async _impostazioniLeggere(indirizzo) {
    const righe = [
      "cmd package set-home-activity com.gdahome.os/.ui.AvvioActivity",
      "settings put system screen_off_timeout 2147483647",
      "settings put global stay_on_while_plugged_in 7",
      "settings put secure screensaver_enabled 0",
      /* Le opzioni sviluppatore che disegnano sopra la plancia: la posizione
       * del dito («P: 0/1 dX dY…» in alto, sullo Shelly) e i tocchi. Si
       * accendono facile mentre si apre l'ADB coi tocchi di fila. */
      "settings put system pointer_location 0",
      "settings put system show_touches 0",
      "settings put global window_animation_scale 0",
      "settings put global transition_animation_scale 0",
      "settings put global animator_duration_scale 0.5",
      "dumpsys deviceidle whitelist +com.gdahome.os",
      `dumpsys deviceidle whitelist +${this.muroPackage}`,
      "appops set com.gdahome.os WRITE_SETTINGS allow",
      `appops set ${this.muroPackage} RUN_IN_BACKGROUND allow`,
      /* La luminosita' dal menu del pannello (`IlPannello.kt`). */
      `appops set ${this.muroPackage} WRITE_SETTINGS allow`,
    ];
    for (const r of righe) await this.adb.shell(indirizzo, r, { root: false }).catch(() => {});
    await this._laCasaFissa(indirizzo);
  }

  /* La home che lo Shelly non toglie. Dalla diagnosi dopo un'accensione:
   * GdAHome OS e GdAHome Muro «stopped=true» (fermate a forza: Android non
   * manda loro l'accensione) e la home tornata quella dello Shelly, che gira
   * come app di sistema e se la riprende. `set-home-activity` non basta.
   *
   * La home «persistente» del proprietario del dispositivo invece nessun'altra
   * app la cambia, e all'accensione Android apre quella anche se l'app era
   * ferma. Quindi: GdAHome Muro proprietaria del pannello (`dpm
   * set-device-owner`, che Android lascia fare all'ADB se sul pannello non ci
   * sono account), e poi le si chiede di fissare GdAHome OS come home
   * (`rete/LaCasa.kt`). Solo dove c'e' il software dello Shelly. Torna cosa
   * e' successo, in parole, per la diagnosi; "" se non c'e' lo Shelly. */
  async _laCasaFissa(indirizzo) {
    const shelly = String(
      await this.adb
        .shell(indirizzo, `pm path ${PRODUTTORI_SHELLY[0]}; pm path ${PRODUTTORI_SHELLY[1]}`, {
          root: false,
        })
        .catch(() => ""),
    ).includes("package:");
    if (!shelly) return "";
    const padrone = `${this.muroPackage}/com.gdahome.gdahome.rete.IlPadrone`;
    const proprietaria = String(
      await this.adb
        .shell(indirizzo, `dpm set-device-owner ${padrone} 2>&1`, { root: false })
        .catch((e) => e?.uscita || e?.message || ""),
    ).trim();
    const presa = String(
      await this.adb
        .shell(
          indirizzo,
          `am broadcast -f 0x20 -a com.gdahome.gdahome.rete.PRENDI_LA_CASA -n ${this.muroPackage}/com.gdahome.gdahome.rete.LaCasa 2>&1`,
          { root: false },
        )
        .catch(() => ""),
    );
    const detto = /data="([^"]*)"/.exec(presa)?.[1] || "nessuna risposta da GdAHome Muro";
    this._laCasa ??= new Map();
    const esito = `${proprietaria.split("\n").pop() || "dpm muto"} · ${detto}`;
    this._laCasa.set(indirizzo, esito);
    return esito;
  }

  /* ─── Il guardiano dell'accensione dello Shelly ───
   *
   * «Rimane su Shelly, lo butto via.» Sullo Shelly Wall Display X2 (Unisoc,
   * Android 8.1) il software dello Shelly, che gira come sistema, appena
   * parte all'accensione ferma a forza le app degli altri: GdAHome OS e
   * GdAHome Muro restano «ferme», e un'app ferma Android non la sveglia
   * piu' — ne' l'avviso dell'accensione, ne' le sveglie, ne' la home fissa
   * (lo stesso lo ha visto chi mette ShellyElevate su questo pannello).
   * Dentro il pannello niente di nostro sopravvive a quel momento.
   *
   * Da fuori si': un minuto dopo l'accensione lo Shelly ha finito, e aprire
   * GdAHome da ADB funziona e resta (e' quello che faceva «Aggiorna il
   * software» a mano). Lo fa l'add-on da solo: un pannello leggero col
   * software dello Shelly, abbinato e non collegato alla casa, si guarda; se
   * e' acceso da almeno `ATTESA_DOPO_L_ACCENSIONE` secondi e davanti non c'e'
   * GdAHome, la si apre. Al piu' `volteGia` volte per accensione (il segno
   * dell'accensione e' il `boot_id` di Linux): se poi qualcuno apre lo Shelly
   * apposta, lo si lascia stare.
   *
   * Torna `{ esito, avvio }`: «irraggiungibile», «non-shelly», «davanti»,
   * «presto», «basta» o «riportata». */
  async riportaDopoLAccensione(indirizzo, { volteGia = () => 0 } = {}) {
    if (typeof this.adb.connetti === "function") {
      const su = await this.adb.connetti(indirizzo).catch(() => false);
      if (!su) return { esito: "irraggiungibile", avvio: "" };
    }
    const letto = await this.adb
      .shell(
        indirizzo,
        `cat /proc/sys/kernel/random/boot_id; cut -d' ' -f1 /proc/uptime; pm path ${PRODUTTORI_SHELLY[0]} 2>/dev/null; pm path ${PRODUTTORI_SHELLY[1]} 2>/dev/null; dumpsys activity activities 2>/dev/null | grep -m1 -E 'mResumedActivity|mFocusedActivity'`,
        { root: false, attesa: 8_000, pazienza: 0 },
      )
      .catch(() => null);
    if (letto == null) return { esito: "irraggiungibile", avvio: "" };
    const righe = String(letto)
      .split("\n")
      .map((r) => r.trim());
    const avvio = /^[0-9a-f-]{8,}$/i.test(righe[0] || "") ? righe[0] : "";
    const acceso = Number.parseFloat(righe[1]);
    if (!String(letto).includes("package:")) return { esito: "non-shelly", avvio };
    const davanti = /m(?:Resumed|Focused)Activity[^\n]*/.exec(String(letto))?.[0] || "";
    if (/com\.gdahome\./.test(davanti)) return { esito: "davanti", avvio };
    if (!(acceso >= ATTESA_DOPO_L_ACCENSIONE)) return { esito: "presto", avvio };
    if (volteGia(avvio) >= VOLTE_PER_ACCENSIONE) return { esito: "basta", avvio };
    await this.adb
      .shell(
        indirizzo,
        "am start -a android.intent.action.MAIN -c android.intent.category.HOME -n com.gdahome.os/.ui.AvvioActivity",
        { root: false, attesa: 8_000 },
      )
      .catch(() => {});
    return { esito: "riportata", avvio };
  }

  /* Prima di togliere GdAHome Muro: la home persistente via, e GdAHome Muro
   * non piu' proprietaria del pannello (se no Android non la disinstalla). */
  async _laCasaLasciata(indirizzo) {
    await this.adb
      .shell(
        indirizzo,
        `am broadcast -f 0x20 -a com.gdahome.gdahome.rete.LASCIA_LA_CASA -n ${this.muroPackage}/com.gdahome.gdahome.rete.LaCasa`,
        { root: false },
      )
      .catch(() => {});
  }

  /* Togliere GdAHome leggero: la home di prima, lo schermo che si spegne da
   * solo, e le due app tolte. Il pannello torna com'era: niente da
   * ripristinare, perche' niente era stato tolto. */
  async togliGdAHome({ indirizzo, casaDiPrima = "", spente = [], copia = "", avanti = () => {} }) {
    try {
      const chiuso = await this._nonSiCollega(indirizzo);
      if (chiuso) return { errore: chiuso };
      /* 1. Il software del produttore torna acceso: se un'app non c'e' piu',
       * la si reinstalla dalla copia su Home Assistant. */
      avanti({ passo: 0, dettaglio: "Riaccendo il software del produttore…" });
      const nonTornate = [];
      for (const pkg of spente) {
        if (!/^[\w.]+$/.test(pkg)) continue;
        const ce = String(
          await this.adb.shell(indirizzo, `pm path ${pkg}`, { root: false }).catch(() => ""),
        ).includes("package:");
        if (!ce) {
          const apk = join(copia, pkg);
          const elenco = existsSync(apk) ? readdirSync(apk).filter((f) => f.endsWith(".apk")) : [];
          if (elenco.length === 1)
            await this.adb.install(indirizzo, join(apk, elenco[0])).catch(() => {});
          else if (elenco.length > 1)
            await this.adb
              .comando?.([
                "-s",
                this.adb._dev?.(indirizzo) ?? indirizzo,
                "install-multiple",
                "-r",
                ...elenco.map((f) => join(apk, f)),
              ])
              .catch(() => {});
        }
        const detto = await this.adb
          .shell(indirizzo, `pm enable ${pkg}`, { root: false })
          .catch(() => "");
        if (!/enabled/.test(String(detto))) nonTornate.push(pkg);
      }
      if (/^[\w.]+\/[\w.$]+$/.test(casaDiPrima))
        await this.adb
          .shell(indirizzo, `cmd package set-home-activity ${casaDiPrima}`, { root: false })
          .catch(() => {});
      for (const r of [
        "settings put system screen_off_timeout 60000",
        "settings put global window_animation_scale 1",
        "settings put global transition_animation_scale 1",
        "settings put global animator_duration_scale 1",
      ])
        await this.adb.shell(indirizzo, r, { root: false }).catch(() => {});
      if (nonTornate.length)
        return {
          errore: `Non si sono riaccese: ${nonTornate.join(", ")}. GdAHome resta, cosi' il pannello non rimane senza schermata: riprova.`,
        };
      /* 2. Solo adesso, col produttore tornato, si tolgono le app di GdAHome. */
      avanti({ passo: 1, dettaglio: "Tolgo le app di GdAHome…" });
      await this._laCasaLasciata(indirizzo);
      for (const pkg of [this.muroPackage, "com.gdahome.os"])
        await this.adb.shell(indirizzo, `pm uninstall ${pkg}`, { root: false }).catch(() => {});
      await this.adb.stacca(indirizzo);
      return { fatto: true };
    } catch (errore) {
      return { errore: scusa(errore) };
    }
  }

  async _schermo(indirizzo) {
    const detto = await this.adb.shell(indirizzo, "wm size", { root: false }).catch(() => "");
    const m = /(\d+)x(\d+)/.exec(String(detto).replace(/.*:/, ""));
    return m ? `${m[1]}x${m[2]}` : "";
  }

  /* Le partizioni da salvare (`DA_SALVARE`) e quanto pesano: { byName, nomi,
   * misure, totale } o { errore }. */
  async _lePartizioni(indirizzo) {
    let byName = "";
    try {
      byName = (
        await this.adb.shell(
          indirizzo,
          'for d in /dev/block/by-name /dev/block/platform/*/by-name /dev/block/platform/*/*/by-name; do [ -d "$d" ] && { echo "$d"; break; }; done; true',
          { root: true },
        )
      ).trim();
    } catch (_e) {
      /* niente */
    }
    if (!byName) return { errore: "Non trovo le partizioni del pannello." };
    let nomi = [];
    try {
      nomi = (await this.adb.shell(indirizzo, `ls ${scappa(byName)}`, { root: true }))
        .split(/\s+/)
        .filter(Boolean)
        /* Solo quella che l'installazione modifica: `system` (o system_a /
         * system_b). Le altre non si toccano, e copiarle riempiva la
         * cartella di Home Assistant di giga che non servono a niente. */
        .filter((p) => DA_SALVARE.test(p));
    } catch (_e) {
      return { errore: "Non riesco a elencare le partizioni." };
    }
    if (!nomi.length) return { errore: "Non trovo la partizione di sistema del pannello." };

    /* Quanto pesa, partizione per partizione. */
    const misure = {};
    let totale = 0;
    for (const p of nomi) {
      /* blockdev, e se non c'e' la misura dal kernel (settori da 512 byte). */
      const via = scappa(`${byName}/${p}`);
      const detto = await this.adb
        .shell(
          indirizzo,
          `blockdev --getsize64 ${via} 2>/dev/null || echo $(( $(cat /sys/class/block/$(basename $(readlink -f ${via}))/size) * 512 ))`,
          { root: true },
        )
        .catch(() => "");
      const n = Number(String(detto).trim());
      misure[p] = Number.isFinite(n) && n > 0 ? n : 0;
      totale += misure[p];
    }
    return { byName, nomi, misure, totale };
  }

  /* La copia di sicurezza: ogni partizione del pannello (tranne i dati
   * dell'utente e la cache) in /share/gdahome-os/<pannello>-<data>/, nella
   * cartella condivisa di Home Assistant, dove chi ci abita la vede e la puo'
   * portare via. Ogni partizione arriva in streaming (`copiaInFile`), e vale
   * solo se byte e md5 tornano con quelli letti sul pannello. Prima di
   * cominciare si guarda che su Home Assistant ci sia posto.
   *
   * Con `foto` la copia parte dai file che `_fotoSulPannello` ha gia' fatto
   * sul pannello (`<cartella>/<partizione>.img`), non dalle partizioni: e'
   * il viaggio in sottofondo, a GdAHome OS gia' installato. */
  async _copiaDiSicurezza(indirizzo, nome, avanti, { foto = null } = {}) {
    /* Una copia nuova riprova la diretta, anche se l'ultima volta non e' andata. */
    this._senzaDiretta?.delete(indirizzo);
    const parti = foto
      ? {
          nomi: Object.keys(foto.partizioni || {}),
          misure: { ...foto.partizioni },
          totale: Object.values(foto.partizioni || {}).reduce((a, b) => a + (Number(b) || 0), 0),
        }
      : await this._lePartizioni(indirizzo);
    if (parti.errore) return parti;
    const { byName, nomi, misure, totale } = parti;
    if (!nomi.length) return { errore: "La copia sul pannello non dice quali partizioni ha." };
    const quando = foto?.quando ? new Date(foto.quando) : new Date();

    /* Il posto su Home Assistant, con un margine. */
    const dir = join(this.copie, `${cartellaSicura(nome)}-${dataPerCartella(quando)}`);
    try {
      mkdirSync(dir, { recursive: true });
    } catch (errore) {
      return {
        errore: `Non riesco a creare la cartella della copia (${this.copie}): ${errore.code || errore.message}.`,
      };
    }
    const liberi = this.spazioLibero(this.copie);
    if (liberi != null && totale && liberi < totale * 1.05 + 200 * 1024 ** 2) {
      rmSync(dir, { recursive: true, force: true });
      return {
        errore: `Non c'e' posto per la copia di sicurezza su Home Assistant: servono ${inGB(totale)} GB, liberi ${inGB(liberi)} GB.`,
      };
    }

    const righe = [];
    let copiati = 0;
    for (let i = 0; i < nomi.length; i += 1) {
      const p = nomi[i];
      /* La barra segue i byte copiati in tutto, non le partizioni: una di
       * pochi KB e una di un giga non pesano uguale. */
      const percento = (fattiOra) =>
        totale ? Math.round(((copiati + fattiOra) / totale) * 100) : undefined;
      avanti(
        i,
        nomi.length,
        misure[p] ? `${p} · ${mostraByte(misure[p])} · calcolo l'impronta sul pannello…` : p,
        percento(0),
      );
      try {
        const sorgente = scappa(foto ? `${foto.cartella}/${p}.img` : `${byName}/${p}`);
        /* L'impronta sul pannello: la copia deve tornare con questa. */
        const atteso = String(
          await this.adb.shell(indirizzo, `md5sum ${sorgente}`, {
            root: true,
            attesa: 15 * 60_000,
          }),
        )
          .trim()
          .split(/\s+/)[0];
        const partito = Date.now();
        const esito = await this._copiaUnaPartizione(indirizzo, {
          sorgente,
          /* Compressa: lo spazio vuoto dell'immagine non occupa posto. */
          dove: join(dir, `${p}.img.gz`),
          misura: misure[p],
          atteso: /^[0-9a-f]{32}$/.test(atteso) ? atteso : "",
          avanzamento: (byte, modo = "") => {
            const secondi = Math.max(1, (Date.now() - partito) / 1000);
            const alSecondo = byte / secondi;
            const velocita = `${(alSecondo / 1024 ** 2).toFixed(1).replace(".", ",")} MB/s`;
            /* Quanto manca a tutta la copia, alla velocita' di adesso. */
            const restano = Math.max(0, totale - copiati - byte);
            const minuti = alSecondo > 0 ? Math.ceil(restano / alSecondo / 60) : 0;
            const manca = minuti > 0 ? ` · mancano ~${minuti} min` : "";
            avanti(
              i,
              nomi.length,
              `${p} · ${mostraByte(byte)} di ${mostraByte(misure[p] || byte)} · ${velocita}${modo ? ` ${modo}` : ""}${manca}`,
              percento(byte),
            );
          },
        });
        if (esito.errore) {
          /* Una copia a meta' non serve a niente: non resta su /share. */
          rmSync(dir, { recursive: true, force: true });
          return { errore: `Copia di ${p}: ${esito.errore}` };
        }
        copiati += misure[p] || 0;
        righe.push(`${esito.md5}  ${p}.img`);
      } catch (errore) {
        rmSync(dir, { recursive: true, force: true });
        return { errore: `Copia di ${p} non riuscita: ${errore.message || errore}.` };
      }
    }
    /* Le impronte sono quelle delle immagini com'erano sul pannello: si
     * verificano dopo averle scompattate (`gunzip -k system.img.gz`). */
    writeFileSync(join(dir, "MD5SUMS"), `${righe.join("\n")}\n`);
    writeFileSync(
      join(dir, "info.json"),
      `${JSON.stringify({ pannello: nome, indirizzo, quando: quando.toISOString(), partizioni: misure, compressa: "gzip" }, null, 2)}\n`,
    );
    avanti(nomi.length, nomi.length, "");
    return { dir };
  }

  /* La fotografia sul pannello: le partizioni da salvare copiate in file su
   * /data del pannello stesso, da memoria a memoria. Ci mette un minuto o
   * due, contro la mezz'ora del Wi-Fi di un pannello lento (l'86 fa 0,5
   * MB/s): chi installa non aspetta la rete. Il paracadute c'e' gia' prima
   * di toccare il sistema, e verso Home Assistant ci va dopo, in sottofondo
   * (`portaLaCopia`). Torna { foto }, { nonCiSta } se sul pannello non c'e'
   * posto, o { errore }. */
  /* Il risparmio energetico del Wi-Fi, spento. Col risparmio la radio del
   * pannello dorme fra un segnale del router e l'altro: quello che manda
   * parte subito, quello che riceve aspetta. Sugli NSPanel (Realtek) i dati
   * da Home Assistant arrivavano a 0,1 MB/s — un'app da installare, minuti —
   * mentre la copia nell'altro verso andava a 0,5. Un pannello e' sempre
   * attaccato alla corrente: il risparmio non serve. Da root, per le strade
   * che ci sono (wpa_supplicant, `iw`); dopo l'installazione lo tiene spento
   * l'app del pannello (`LaReteSveglia`). Dice cosa ha fatto. */
  async _svegliaLaRete(indirizzo) {
    const detto = await this.adb
      .shell(indirizzo, SVEGLIA_LA_RETE, { root: true, attesa: 15_000 })
      .catch(() => "");
    return String(detto || "").trim();
  }

  /* Lo Zigbee del pannello, come coordinatore (`ponte/pannello` dal menu del
   * pannello). Lo tiene GdAHome OS: il chip in rete sulla porta 6638
   * (`gdaserial`), per ZHA (`socket://`) e Zigbee2MQTT (`tcp://`, `ember`).
   * La sua configurazione sta nelle preferenze di GdAHome OS: qui si leggono,
   * e per accenderlo si scrivono — fermandolo prima, che non le riscriva
   * lui, e riavviandolo dopo. La porta seriale del chip, se non c'e', si
   * trova (`_trovaLoZigbee`). Torna { attivo, porta, indirizzo, seriale }. */
  async zigbee({ indirizzo, attivo = null }) {
    await this._collegati(indirizzo);
    const leggi = async () => {
      const xml = String(
        await this.adb
          .shell(indirizzo, `cat ${PREFERENZE_DI_GDAHOME_OS} 2>/dev/null`, { root: true })
          .catch(() => ""),
      );
      const seriale = (/<string name="zigbee_device">([^<]*)</.exec(xml) || [])[1]?.trim() || "";
      const porta = Number((/<string name="zigbee_port">\s*(\d+)\s*</.exec(xml) || [])[1]) || 6638;
      const acceso = /<boolean name="zigbee_enabled" value="true"/.test(xml);
      return {
        attivo: acceso && Boolean(seriale),
        porta,
        indirizzo: `${indirizzo}:${porta}`,
        seriale,
      };
    };
    const prima = await leggi();
    if (attivo === null || attivo === prima.attivo) return prima;
    let seriale = prima.seriale;
    if (attivo && !seriale) {
      seriale = await this._trovaLoZigbee(indirizzo);
      if (!seriale)
        throw perUtente(
          "Non trovo il chip Zigbee sulle porte seriali del pannello: nessuna risponde come un chip Zigbee.",
        );
    }
    await this.adb.shell(indirizzo, scriptDelloZigbee({ attivo: Boolean(attivo), seriale }), {
      root: true,
      attesa: 30_000,
    });
    return leggi();
  }

  /* Quale porta seriale e' il chip Zigbee: a ognuna si manda il reset del
   * protocollo del chip (ASH, il «RST» di EmberZNet) a 115200, e chi risponde
   * con un RSTACK (`c1 02`) e' lui. Si salta la console (ttyS0). Si cerca
   * solo con lo Zigbee spento: acceso, la porta e' gia' scritta. */
  async _trovaLoZigbee(indirizzo) {
    const detto = String(
      await this.adb
        .shell(indirizzo, CERCA_LO_ZIGBEE, { root: true, attesa: 30_000 })
        .catch(() => ""),
    );
    return (/ZIGBEE (\/dev\/\S+)/.exec(detto) || [])[1] || "";
  }

  /* Dentro la plancia, sul pannello vero: per `secondi` il profilo della
   * WebView (Chrome DevTools, dalla presa `webview_devtools_remote_<pid>` che
   * l'app del pannello apre, inoltrata con `adb forward`). Dice quanta parte
   * del tempo il filo della pagina lavora — script, stili, impaginazione — e
   * le funzioni che se lo prendono. */
  async _alMicroscopio(indirizzo, secondi = 8) {
    /* I telai che passano sulle prese della pagina mentre la si guarda: li
     * dice il microscopio stesso (`Network.webSocketFrame…`), anche per le
     * prese aperte da ore. */
    const telai = [];
    const plancia = await this._apriLaPlancia(indirizzo, (m) => {
      const verso =
        m.method === "Network.webSocketFrameReceived"
          ? "giu"
          : m.method === "Network.webSocketFrameSent"
            ? "su"
            : "";
      if (verso && telai.length < TELAI_AL_PIU)
        telai.push({
          presa: m.params?.requestId,
          verso,
          testo: String(m.params?.response?.payloadData ?? ""),
        });
    });
    if (typeof plancia === "string") return plancia;
    const { cdp } = plancia;
    try {
      const metriche = async () =>
        Object.fromEntries(
          ((await cdp("Performance.getMetrics")).metrics || []).map((m) => [m.name, m.value]),
        );
      await cdp("Performance.enable");
      await cdp("Profiler.enable");
      await cdp("Profiler.setSamplingInterval", { interval: 2000 });
      /* Chi chiede fotogrammi alla pagina, contato da dentro per gli stessi
       * secondi: non cambia niente di quello che la pagina fa. */
      await cdp("Runtime.evaluate", { expression: SPIA_CHI_SI_MUOVE }).catch(() => null);
      const prima = await metriche();
      await cdp("Network.enable").catch(() => null);
      await cdp("Profiler.start");
      await dorme(secondi * 1000);
      const { profile } = await cdp("Profiler.stop");
      await cdp("Network.disable").catch(() => null);
      const dopo = await metriche();
      const mosso = await cdp("Runtime.evaluate", {
        expression: CHI_SI_E_MOSSO,
        returnByValue: true,
      }).catch((e) => ({ result: { value: `? ${e.message}` } }));
      /* Di quali entita' parlavano i telai, e quante di quelle la pagina le
       * guarda: lo sa lei (il cancello degli stati e il pannello a muro). */
      const cambi = cambiDiStato(telai);
      const guardate = await cdp("Runtime.evaluate", {
        expression: `(${QUALI_GUARDA})(${JSON.stringify([...new Set(cambi.map((c) => c.entita))])})`,
        returnByValue: true,
      }).catch(() => null);
      /* E cosa sta sul bordo destro della pagina: sul Salone, a riposo, c'e'
       * una striscia chiara verticale, e da fuori non si sa chi la disegna.
       * Se qui non c'e' niente di chiaro, la striscia e' fuori dalla pagina
       * (l'app, o Android). */
      const bordo = await cdp("Runtime.evaluate", {
        expression: GUARDA_IL_BORDO,
        returnByValue: true,
      }).catch((e) => ({ result: { value: `? ${e.message}` } }));
      return [
        riassuntoDelProfilo(profile, prima, dopo, secondi),
        "-- le prese della pagina:",
        riassuntoDelTraffico(telai, secondi, guardate?.result?.value ?? null),
        "-- chi chiede fotogrammi:",
        chiSiMuove(mosso?.result?.value, secondi),
        "-- il bordo destro:",
        bordo?.result?.value ?? "?",
      ].join("\n");
    } catch (errore) {
      return `non riuscita (${errore.message || errore})`;
    } finally {
      await plancia.chiudi();
    }
  }

  /* «Continua ad essere lento il primo caricamento del cambio tab.» Il
   * microscopio guarda otto secondi qualsiasi; qui si guarda il cambio di
   * pagina e basta, sul pannello vero. La plancia si ricarica, cosi' ogni
   * pagina si apre davvero per la prima volta, poi si aprono le pagine una
   * dopo l'altra, due giri: la prima volta e la seconda. Per ognuna quanto ci
   * mette la pagina a essere pronta e a schermo, e dove va il tempo, filo per
   * filo, dalla traccia di Chrome: lo script e gli stili della pagina, ma
   * anche il disegno, le immagini e la scheda video, che il profilo delle
   * funzioni non vede. */
  async _ilCambioDiPagina(indirizzo, { secondi = 480, lentaMs = PRIMA_VOLTA_LENTA_MS } = {}) {
    let raccolti = [];
    let traccia = null;
    const plancia = await this._apriLaPlancia(indirizzo, (m) => {
      if (m.method === "Tracing.dataCollected") raccolti.push(...(m.params?.value || []));
      else if (m.method === "Tracing.tracingComplete") traccia?.();
    });
    if (typeof plancia === "string") return plancia;
    const { cdp } = plancia;
    const fine = Date.now() + secondi * 1000;
    const valore = async (expression, attesa) =>
      (
        await cdp(
          "Runtime.evaluate",
          { expression, returnByValue: true, awaitPromise: true },
          attesa,
        )
      )?.result?.value;
    /* A riposo (l'orologio, il cielo, la cornice delle foto) le linguette
     * non ci sono: prima si sveglia la plancia, come con un tocco. */
    const linguetteSveglie = async () => {
      let lette = await valore(LE_LINGUETTE_DEL_MURO).catch(() => null);
      if (Array.isArray(lette) && lette.length > 1) return lette;
      if (await valore(SVEGLIA_IL_MURO, 10_000).catch(() => false))
        lette = await valore(LE_LINGUETTE_DEL_MURO).catch(() => null);
      return Array.isArray(lette) ? lette : [];
    };
    try {
      const linguette = await linguetteSveglie();
      if (linguette.length < 2) return "il pannello non ha almeno due pagine fra cui cambiare";
      await cdp("Performance.enable");
      await cdp("Page.enable").catch(() => null);
      /* La plancia ricaricata: ogni pagina torna «la prima volta». Con lo
       * stile `prova` messo prima di cambiare pagina (le prove su cosa costa
       * disegnare, piu' sotto). */
      const ricarica = async () => {
        await cdp("Page.reload", { ignoreCache: false });
        await dorme(3000);
        let pronta = false;
        while (!pronta && Date.now() < fine - 30_000) {
          pronta = (await linguetteSveglie()).length > 1;
          if (!pronta) await dorme(1000);
        }
        if (!pronta) return false;
        /* Che la ricarica finisca di lavorare: la prima pagina, le immagini,
         * la casa che arriva. */
        await dorme(10_000);
        return true;
      };
      const metriche = async () =>
        Object.fromEntries(
          ((await cdp("Performance.getMetrics")).metrics || []).map((m) => [m.name, m.value]),
        );
      /* Un cambio di pagina, con la traccia di quel che e' successo. */
      const cambia = async (linguetta) => {
        const prima = await metriche();
        raccolti = [];
        await cdp("Tracing.start", {
          transferMode: "ReportEvents",
          traceConfig: { includedCategories: CATEGORIE_DEL_CAMBIO },
        });
        const misura = await valore(misuraIlCambio(linguetta.i), 40_000).catch((e) => ({
          errore: e.message,
        }));
        const finita = new Promise((ok) => {
          traccia = ok;
          setTimeout(ok, 30_000).unref?.();
        });
        await cdp("Tracing.end").catch(() => null);
        await finita;
        traccia = null;
        const dopo = await metriche();
        const eventi = raccolti;
        raccolti = [];
        return { misura, prima, dopo, eventi };
      };
      if (!(await ricarica())) return "dopo la ricarica la plancia non e' tornata in tempo";
      const sveglie = await linguetteSveglie();
      const adesso = sveglie.length > 1 ? sveglie : linguette;
      const partenza = adesso.find((l) => l.si) || adesso[0];
      const giro = [...adesso.filter((l) => l.i !== partenza.i).slice(0, 5), partenza];
      const righe = [`${adesso.length} pagine · si parte da «${partenza.nome}», appena ricaricata`];
      const primeVolte = [];
      for (const volta of ["prima volta", "seconda volta"]) {
        for (const linguetta of giro) {
          if (Date.now() > fine) {
            righe.push("(il tempo e' finito: le altre pagine non le ho misurate)");
            return righe.join("\n");
          }
          const { misura, prima, dopo, eventi } = await cambia(linguetta);
          righe.push(
            `${linguetta.nome} (${volta}): ${rigaDelCambio(misura, prima, dopo)}`,
            ...riassuntoDellaTraccia(eventi).map((r) => `   ${r}`),
          );
          if (volta === "prima volta" && linguetta.i !== partenza.i && !misura?.errore)
            primeVolte.push({ linguetta, fine: misura.fine || 0 });
          await dorme(1500);
        }
      }
      /* Il risveglio dal riposo, due volte: il pannello va a riposo, dorme
       * qualche secondo come fa di solito (la neve, le foto), e lo si tocca. */
      for (const volta of ["prima volta", "seconda volta"]) {
        if (Date.now() > fine - 40_000) break;
        if (!(await valore(VAI_A_RIPOSO).catch(() => false))) {
          righe.push("il risveglio dal riposo: questa plancia non va a riposo a comando");
          break;
        }
        await dorme(6000);
        const prima = await metriche();
        const misura = await valore(misuraIlRisveglio(), 40_000).catch((e) => ({
          errore: e.message,
        }));
        const dopo = await metriche();
        righe.push(`il risveglio dal riposo (${volta}): ${rigaDelCambio(misura, prima, dopo)}`);
        await dorme(1500);
      }
      /* Che cosa costa disegnare: la pagina piu' lenta la prima volta,
       * rifatta da capo togliendo un effetto alla volta (solo per la prova:
       * la plancia ricaricata torna com'era). Si legge quale effetto si
       * mangia il tempo della scheda video. */
      const lenta = primeVolte.sort((a, b) => b.fine - a.fine)[0];
      if (!lenta || lenta.fine < lentaMs) return righe.join("\n");
      righe.push(
        "",
        `-- che cosa costa disegnare «${lenta.linguetta.nome}» la prima volta (ogni prova da plancia ricaricata):`,
      );
      for (const prova of PROVE_DEL_DISEGNO) {
        if (Date.now() > fine - 40_000) {
          righe.push("(il tempo e' finito: le altre prove non le ho fatte)");
          break;
        }
        if (!(await ricarica())) {
          righe.push(`${prova.nome}: la plancia non e' tornata dopo la ricarica`);
          break;
        }
        if (prova.stile)
          await valore(
            `(() => { const s = document.createElement("style"); s.id = "dm-prova-del-disegno"; s.textContent = ${JSON.stringify(prova.stile)}; document.head.appendChild(s); return true; })()`,
          );
        const { misura, eventi } = await cambia(lenta.linguetta);
        righe.push(rigaDellaProva(prova.nome, misura, eventi));
      }
      /* La plancia com'era, senza lo stile dell'ultima prova. */
      await ricarica().catch(() => null);
      return righe.join("\n");
    } catch (errore) {
      return `non riuscita (${errore.message || errore})`;
    } finally {
      await cdp("Tracing.end").catch(() => null);
      await plancia.chiudi();
    }
  }

  /* Il riposo misurato: il pannello passa a riposo la gran parte del giorno,
   * ed e' li' che scalda. Da un NSPanel a riposo sulle foto con la neve: il
   * compositore della pagina a meta' di un core per sei fotogrammi al secondo.
   * Al banco non si rifa' (li' un fotogramma costa mezzo millisecondo), quindi
   * si prova sul pannello: a riposo, il lavoro dei fili com'e', poi togliendo
   * una cosa alla volta con uno stile messo solo per la prova
   * ([PROVE_DEL_RIPOSO]), e il verdetto. Il pannello torna com'era.
   *
   * Ha il suo tetto (`tetto`), piu' corto di quello che gli da' l'analisi: chi
   * lo aspetta, scaduto il tempo, va avanti senza fermarlo, e la parte dopo
   * ricarica la plancia. Quindi nessuna prova parte se non ha il tempo di
   * finire, e la lettura dei fili ha un'attesa corta: su un pannello lento
   * si misura meno, ma non si resta sul pannello mentre lavora un altro. */
  async _ilRiposoMisurato(
    indirizzo,
    { secondi = 6, assesto = 8000, fraLeProve = 1500, traccia = 5000, tetto = 150_000 } = {},
  ) {
    const fine = Date.now() + tetto;
    /* Quanto puo' durare una prova: l'attesa, i secondi di misura, e il giro
     * della shell sui fili (su un NSPanel, secondi anche lui). */
    const unaProva = fraLeProve + secondi * 1000 + 20_000;
    let raccolti = [];
    let finita = null;
    const plancia = await this._apriLaPlancia(indirizzo, (m) => {
      if (m.method === "Tracing.dataCollected") raccolti.push(...(m.params?.value || []));
      else if (m.method === "Tracing.tracingComplete") finita?.();
    });
    if (typeof plancia === "string") return plancia;
    const { cdp } = plancia;
    const valore = async (expression, attesa) =>
      (
        await cdp(
          "Runtime.evaluate",
          { expression, returnByValue: true, awaitPromise: true },
          attesa,
        )
      )?.result?.value;
    let eraSveglio = false;
    try {
      eraSveglio = !(await valore(`!!document.querySelector('[data-mu-fa="sveglia"]')`));
      if (!(await valore(VAI_A_RIPOSO).catch(() => false)))
        return "questa plancia non va a riposo a comando";
      /* Il tempo di arrivarci: la foto, la neve che prende il suo passo. */
      await dorme(assesto);
      const righe = [cosaCEARiposo(await valore(COSA_C_E_A_RIPOSO).catch(() => null))];
      const prove = [];
      for (const prova of PROVE_DEL_RIPOSO) {
        if (Date.now() + unaProva > fine) {
          righe.push("(il tempo e' finito: le altre prove non le ho fatte)");
          break;
        }
        await valore(stileDellaProva(prova.stile));
        await dorme(fraLeProve);
        await valore(SPIA_CHI_SI_MUOVE).catch(() => null);
        const fili = await this.adb
          .shell(indirizzo, filiAlLavoro(this.muroPackage, secondi), {
            root: true,
            attesa: secondi * 1000 + 20_000,
          })
          .catch((e) => `? ${e.message}`);
        const mosso = await valore(CHI_SI_E_MOSSO).catch(() => null);
        const misura = { ...lavoroDeiFili(fili), fotogrammi: mosso?.fotogrammiChiesti ?? null };
        prove.push({ nome: prova.nome, chiave: prova.chiave, misura });
        righe.push(rigaDelRiposo(prova.nome, misura, secondi));
      }
      righe.push("", verdettoDelRiposo(prove));
      /* E chi lavora, a riposo com'e': i fili dicono quanto, la traccia dice
       * a fare che cosa. Dopo le prove, che non ne sentano il peso. */
      await valore(stileDellaProva("")).catch(() => null);
      if (Date.now() + fraLeProve + traccia + 12_000 > fine) return righe.join("\n");
      await dorme(fraLeProve);
      const partita = await cdp("Tracing.start", {
        transferMode: "ReportEvents",
        traceConfig: { includedCategories: CATEGORIE_DEL_CAMBIO },
      }).then(
        () => true,
        () => false,
      );
      if (partita) {
        await dorme(traccia);
        const arrivata = new Promise((ok) => {
          finita = ok;
          setTimeout(ok, 10_000).unref?.();
        });
        await cdp("Tracing.end").catch(() => null);
        await arrivata;
        finita = null;
        righe.push(
          "",
          `-- chi lavora a riposo (traccia di ${Math.round(traccia / 1000)} secondi):`,
          ...riassuntoDellaTraccia(raccolti, 10),
        );
        raccolti = [];
      }
      return righe.join("\n");
    } catch (errore) {
      return `non riuscito (${errore.message || errore})`;
    } finally {
      await cdp("Tracing.end").catch(() => null);
      await valore(stileDellaProva("")).catch(() => null);
      if (eraSveglio) await valore(SVEGLIA_IL_MURO, 10_000).catch(() => null);
      await plancia.chiudi();
    }
  }

  /* «Disegna le pagine di nascosto dopo l'avvio» si accende solo se serve
   * davvero: qui la prova. La prima analisi l'ha detto: riavviare l'app non
   * rifa' la prima volta lenta (Clima 6,5 s appena aggiornata, 1,0 s dopo un
   * riavvio). Il sospetto: la cache dei disegni della scheda video
   * (`code_cache/com.android.opengl.shaders_cache`), che Android butta a ogni
   * aggiornamento dell'app. Quindi tre giri, l'app riavviata ogni volta: come
   * di solito; con la cache svuotata (come dopo un aggiornamento); con la
   * cache svuotata e il riscaldamento (`__dmMuroRiscalda`, che va anche con
   * l'interruttore spento). Le pagine si aprono una volta sola, nello stesso
   * ordine. */
  async _ilRiscaldamentoMisurato(indirizzo, { secondi = 480 } = {}) {
    const fine = Date.now() + secondi * 1000;
    const pacchetto = this.muroPackage;
    const cache = [`/data/user_de/0/${pacchetto}/code_cache`, `/data/data/${pacchetto}/code_cache`];
    /* La cache svuotata ad app ferma (se no la riscrive): torna i KB che
     * c'erano, o null se non si e' potuto (senza root). */
    const svuota = async () => {
      await this.adb
        .shell(indirizzo, `am force-stop ${pacchetto}`, { root: false })
        .catch(() => {});
      const detto = String(
        await this.adb
          .shell(
            indirizzo,
            `du -sk ${cache.join(" ")} 2>/dev/null; rm -rf ${cache.map((c) => `${c}/*`).join(" ")} && echo svuotata`,
            { root: true },
          )
          .catch(() => ""),
      );
      if (!/svuotata/.test(detto)) return null;
      return detto
        .split("\n")
        .map((r) => Number.parseInt(r, 10))
        .filter((n) => Number.isFinite(n))
        .reduce((a, b) => a + b, 0);
    };
    const giro = async (riscalda, { svuotata = false } = {}) => {
      let kb = null;
      if (svuotata) {
        kb = await svuota();
        if (kb === null) return { errore: "la cache non si svuota (serve root)" };
      }
      await this._riapriIlMuro(indirizzo);
      await dorme(5000);
      let plancia = "GdAHome Muro non gira";
      while (typeof plancia === "string" && Date.now() < fine - 60_000) {
        plancia = await this._apriLaPlancia(indirizzo);
        if (typeof plancia === "string") await dorme(3000);
      }
      if (typeof plancia === "string") return { errore: plancia };
      const { cdp } = plancia;
      const valore = async (expression, attesa) =>
        (
          await cdp(
            "Runtime.evaluate",
            { expression, returnByValue: true, awaitPromise: true },
            attesa,
          )
        )?.result?.value;
      try {
        let linguette = [];
        while (linguette.length < 2 && Date.now() < fine - 45_000) {
          linguette = (await valore(LE_LINGUETTE_DEL_MURO).catch(() => null)) || [];
          if (linguette.length < 2 && (await valore(SVEGLIA_IL_MURO, 10_000).catch(() => false)))
            linguette = (await valore(LE_LINGUETTE_DEL_MURO).catch(() => null)) || [];
          if (linguette.length < 2) await dorme(2000);
        }
        if (linguette.length < 2) return { errore: "la plancia non e' tornata dopo il riavvio" };
        /* Che l'avvio finisca: la casa, le immagini. */
        await dorme(12_000);
        let riscaldo = null;
        if (riscalda)
          riscaldo = await valore(
            "(async () => (typeof window.__dmMuroRiscalda === 'function' ? await window.__dmMuroRiscalda() : null))()",
            120_000,
          ).catch((e) => ({ errore: e.message }));
        if (riscalda && !riscaldo) return { errore: "questa plancia non sa ancora riscaldare" };
        linguette = (await valore(LE_LINGUETTE_DEL_MURO).catch(() => null)) || linguette;
        const partenza = linguette.find((l) => l.si) || linguette[0];
        const misure = [];
        for (const l of [...linguette.filter((x) => x.i !== partenza.i).slice(0, 5), partenza]) {
          if (Date.now() > fine - 15_000) break;
          const misura = await valore(misuraIlCambio(l.i), 40_000).catch((e) => ({
            errore: e.message,
          }));
          misure.push({ nome: l.nome, misura });
          await dorme(1500);
        }
        return { misure, riscaldo, kb };
      } finally {
        await plancia.chiudi();
      }
    };
    try {
      /* Prima di riavviare: la plancia si lascia guardare? Se no (un
       * pannello vecchio, un add-on che non sa inoltrare) non si riavvia
       * niente per niente. */
      const prova = await this._apriLaPlancia(indirizzo);
      if (typeof prova === "string") return prova;
      await prova.chiudi();
      const solito = await giro(false);
      if (solito.errore) return `come di solito: ${solito.errore}`;
      const svuotata = await giro(false, { svuotata: true });
      const riscaldata = svuotata.errore ? {} : await giro(true, { svuotata: true });
      return righeDelRiscaldamento({ solito, svuotata, riscaldata }).join("\n");
    } catch (errore) {
      return `non riuscita (${errore.message || errore})`;
    }
  }

  /* La pagina della plancia sul pannello vero, da guardare col protocollo di
   * Chrome DevTools: la presa `webview_devtools_remote_<pid>` che l'app del
   * pannello apre, inoltrata con `adb forward`. Torna `{ cdp, chiudi }`, o
   * una frase che dice perche' no. `alSegnale` riceve i messaggi che non
   * sono risposte (gli eventi del protocollo). */
  async _apriLaPlancia(indirizzo, alSegnale = () => {}) {
    if (typeof this.adb.inoltra !== "function" || typeof globalThis.WebSocket !== "function")
      return "non misurabile qui";
    const pid = String(
      await this.adb.shell(indirizzo, `pidof ${this.muroPackage}`, { root: false }).catch(() => ""),
    )
      .trim()
      .split(/\s+/)[0];
    if (!pid) return "GdAHome Muro non gira";
    const prese = String(
      await this.adb
        .shell(indirizzo, "grep -o 'webview_devtools_remote_[0-9]*' /proc/net/unix | sort -u", {
          root: true,
        })
        .catch(() => ""),
    )
      .split(/\s+/)
      .filter(Boolean);
    const nome = prese.find((p) => p.endsWith(`_${pid}`)) || prese[0];
    if (!nome)
      return "la plancia non si lascia ancora guardare: serve l'app del pannello della 1.19.52 o dopo";
    let porta = 0;
    let ws = null;
    const chiudi = async () => {
      try {
        ws?.close();
      } catch (_e) {
        /* gia' chiusa */
      }
      if (porta) await this.adb.togliInoltro(indirizzo, porta);
      porta = 0;
    };
    try {
      porta = await this.adb.inoltra(indirizzo, `localabstract:${nome}`);
      const lista = await (
        await fetch(`http://127.0.0.1:${porta}/json`, { signal: AbortSignal.timeout(10_000) })
      ).json();
      const pagina =
        lista.find((t) => t.type === "page" && /dashboardmodern/.test(t.url)) ||
        lista.find((t) => t.type === "page");
      if (!pagina?.webSocketDebuggerUrl) {
        await chiudi();
        return "nessuna pagina da guardare";
      }
      ws = new globalThis.WebSocket(pagina.webSocketDebuggerUrl);
      await new Promise((ok, no) => {
        ws.onopen = ok;
        ws.onerror = () => no(new Error("la plancia non risponde"));
        /* Una presa che accetta e poi tace: senza questo l'analisi restava
         * appesa per sempre («Misuro il pannello… 5407 s»). */
        setTimeout(() => no(new Error("la plancia non risponde")), 10_000).unref?.();
      });
      let n = 0;
      const attese = new Map();
      ws.onmessage = (e) => {
        const m = JSON.parse(String(e.data));
        if (m.id == null) {
          alSegnale(m);
          return;
        }
        const a = attese.get(m.id);
        if (!a) return;
        attese.delete(m.id);
        if (m.error) a.no(new Error(m.error.message));
        else a.ok(m.result);
      };
      const cdp = (method, params = {}, attesa = 20_000) =>
        new Promise((ok, no) => {
          n += 1;
          const id = n;
          attese.set(id, { ok, no });
          ws.send(JSON.stringify({ id, method, params }));
          setTimeout(() => {
            if (attese.delete(id)) no(new Error(`${method}: nessuna risposta`));
          }, attesa).unref?.();
        });
      return { cdp, chiudi };
    } catch (errore) {
      await chiudi();
      return `non riuscita (${errore.message || errore})`;
    }
  }

  /* Quanto corre la rete nei due versi, con 3 MB per la strada diretta:
   * da Home Assistant al pannello (come un'app che si installa) e dal
   * pannello a Home Assistant (come la copia di sicurezza). Prima col Wi-Fi
   * com'e', poi col risparmio energetico spento: la differenza dice se era
   * lui. */
  async _misuraLaRete(indirizzo) {
    const verso = this.indirizzoDiCasa?.() || "";
    const nc = verso ? await this._ncDelPannello(indirizzo).catch(() => "") : "";
    if (!verso || !nc || typeof this.adb.mandaDiretto !== "function")
      return "non misurabile (manca nc sul pannello o l'indirizzo di casa)";
    const misura = 3 * 1024 ** 2;
    const dir = mkdtempSync(join(tmpdir(), "gda-rete-"));
    const prova = join(dir, "prova.bin");
    const ritorno = join(dir, "ritorno.bin");
    writeFileSync(prova, randomBytes(misura));
    const mbs = (ms) =>
      `${(misura / 1024 ** 2 / Math.max(0.001, ms / 1000)).toFixed(2).replace(".", ",")} MB/s`;
    const giro = async () => {
      const righe = [];
      let t = Date.now();
      try {
        await this.adb.mandaDiretto(indirizzo, prova, "/data/local/tmp/gda-rete.bin", {
          verso,
          nc,
          attesa: 40_000,
          fermo: 15_000,
        });
        /* Mandato non vuol dire arrivato: si guarda la misura sul pannello. */
        let arrivato = false;
        for (let k = 0; k < 80 && !arrivato; k += 1) {
          const n = Number(
            String(
              await this.adb
                .shell(indirizzo, "stat -c %s /data/local/tmp/gda-rete.bin 2>/dev/null", {
                  root: true,
                  attesa: 10_000,
                })
                .catch(() => ""),
            ).trim(),
          );
          arrivato = n === misura;
          if (!arrivato) await dorme(250);
        }
        righe.push(
          arrivato
            ? `verso il pannello: ${mbs(Date.now() - t)}`
            : `verso il pannello: non arrivata intera in ${Math.round((Date.now() - t) / 1000)} s`,
        );
      } catch (e) {
        righe.push(`verso il pannello: non riuscita (${e.message || e})`);
      }
      t = Date.now();
      try {
        await this.copiaDiretta(
          indirizzo,
          `dd if=/dev/urandom bs=65536 count=${misura / 65536} 2>/dev/null`,
          ritorno,
          { verso, nc, limite: misura, attesa: 40_000, fermo: 15_000 },
        );
        righe.push(`dal pannello: ${mbs(Date.now() - t)}`);
      } catch (e) {
        righe.push(`dal pannello: non riuscita (${e.message || e})`);
      }
      return righe.join(" · ");
    };
    try {
      const prima = await giro();
      const sveglia = await this._svegliaLaRete(indirizzo);
      const dopo = await giro();
      const righe = [
        `Wi-Fi com'era: ${prima}`,
        sveglia ? sveglia : "risparmio Wi-Fi: nessun comando per spegnerlo su questo pannello",
        `Wi-Fi sveglio: ${dopo}`,
      ];
      /* Verso il Corridoio arrivano 0,07 MB/s, e i ping grandi (1500 byte)
       * si perdono quando i piccoli passano. Se e' la misura dei pacchetti, con
       * pacchetti piu' piccoli il trasferimento riparte: si prova, e si torna
       * com'era. */
      if (!/verso il pannello: (?:[1-9]|0,[2-9])/.test(dopo)) {
        try {
          await this.adb.shell(indirizzo, "ip link set wlan0 mtu 1280", { root: true });
          righe.push(`pacchetti piu' piccoli (MTU 1280): ${await giro()}`);
        } finally {
          await this.adb
            .shell(indirizzo, "ip link set wlan0 mtu 1500", { root: true })
            .catch(() => {});
        }
      }
      return righe.join("\n");
    } finally {
      rmSync(dir, { recursive: true, force: true });
      await this.adb
        .shell(indirizzo, "rm -f /data/local/tmp/gda-rete.bin", { root: true })
        .catch(() => {});
    }
  }

  /* Con che chiave e' firmata la WebView del pannello: per sapere se una
   * WebView nuova si puo' mettere sopra senza root (`la-firma-dell-apk.js`).
   * L'APK di sistema si legge anche senza root. */
  async _firmaDellaWebView(indirizzo) {
    const { pkg } = await this._laWebviewDelPannello(indirizzo);
    const { firme, percorso, errore } = await this._chiaveDellaWebView(indirizzo, pkg);
    if (!percorso) return `${pkg}: non trovata`;
    if (errore) return `${pkg}: ? ${errore}`;
    return [
      `${pkg} (${percorso}): ${chiHaFirmato(firme)}`,
      ...firme.map((f) => `  ${f.file} ${f.impronta}${f.chiave ? ` = ${f.chiave}` : ""}`),
      `da provare: ${
        this.webviewDaProvare()
          .map((a) => basename(a))
          .join(", ") || "nessuna"
      }`,
    ].join("\n");
  }

  /* Le risorse (RSCE) dentro un'immagine Android di avvio (`boot`,
   * `recovery`): la testata «ANDROID!» dice dove sta la parte «second», e
   * li' c'e' una tabella come quella della partizione `resource`. Solo
   * lettura. */
  async _leRisorseDentro(indirizzo, parte) {
    const P = `/dev/block/by-name/${parte}`;
    try {
      const testa = Buffer.from(
        await this.adb.shellBinaria(indirizzo, `dd if=${P} bs=512 count=4 2>/dev/null`, {
          attesa: 15_000,
        }),
      );
      if (testa.length < 64 || testa.toString("latin1", 0, 8) !== "ANDROID!")
        return `-- dentro ${parte}: non e' un'immagine Android`;
      const kernel = testa.readUInt32LE(8);
      const ramdisk = testa.readUInt32LE(16);
      const second = testa.readUInt32LE(24);
      const pagina = testa.readUInt32LE(36) || 2048;
      const pagine = (n) => Math.ceil(n / pagina);
      if (!second) return `-- dentro ${parte}: niente risorse (second vuota)`;
      const inizio = pagina * (1 + pagine(kernel) + pagine(ramdisk));
      if (inizio % 512) return `-- dentro ${parte}: risorse a ${inizio} byte, non a blocchi`;
      const blocco0 = inizio / 512;
      const tabella = Buffer.from(
        await this.adb.shellBinaria(
          indirizzo,
          `dd if=${P} bs=512 skip=${blocco0} count=64 2>/dev/null`,
          { attesa: 15_000 },
        ),
      );
      const voci = tabellaRsce(tabella);
      if (!voci)
        return `-- dentro ${parte}: second di ${second} byte al blocco ${blocco0}, ma non e' una tabella RSCE`;
      const id = testa.subarray(576, 608);
      const coda = id.subarray(20).every((b) => b === 0) ? "20 byte" : "32 byte";
      const righe = [
        `-- dentro ${parte}: risorse al blocco ${blocco0} (${second} byte), ${voci.length} voci`,
        `testata v${testa.readUInt32LE(40)} · impronta di ${coda} ${id.subarray(0, 6).toString("hex")}…`,
      ];
      for (const v of voci) {
        let forma = "";
        if (/^logo[^/]*\.bmp$/i.test(v.nome)) {
          const tutta = await this.adb
            .shellBinaria(
              indirizzo,
              `dd if=${P} bs=512 skip=${blocco0 + v.blocco} count=${Math.ceil(v.byte / 512)} 2>/dev/null`,
              { attesa: 60_000 },
            )
            .catch(() => null);
          const m = tutta ? misureBmp(Buffer.from(tutta)) : null;
          if (m) forma = ` · ${m.larga}x${m.alta}, ${m.bit} bit, compressione ${m.compressione}`;
          const disegno =
            tutta && m?.bit === 8 && m.compressione === 0 ? bmpACaratteri(Buffer.from(tutta)) : "";
          if (disegno) forma += `\n${disegno}`;
        }
        righe.push(`${v.nome}: blocco ${blocco0 + v.blocco}, ${v.byte} byte${forma}`);
      }
      return righe.join("\n");
    } catch (e) {
      return `-- dentro ${parte}: ? ${e.message || e}`;
    }
  }

  /* La tabella della partizione «resource» (RSCE) e le misure delle sue
   * immagini. Solo lettura: `dd` dal pannello, e i conti qui. */
  async _laPartizioneDelLogo(indirizzo) {
    const P = "/dev/block/by-name/resource";
    try {
      const testa = await this.adb.shellBinaria(
        indirizzo,
        `dd if=${P} bs=512 count=33 2>/dev/null`,
        {
          attesa: 20_000,
        },
      );
      const voci = tabellaRsce(Buffer.from(testa));
      if (!voci) return "non e' una partizione RSCE";
      const righe = [`${voci.length} voci (blocchi da 512 byte)`];
      for (const v of voci) {
        let forma = "";
        if (/\.bmp$/i.test(v.nome)) {
          const bmp = await this.adb
            .shellBinaria(indirizzo, `dd if=${P} bs=512 skip=${v.blocco} count=1 2>/dev/null`, {
              attesa: 10_000,
            })
            .catch(() => null);
          const m = bmp ? misureBmp(Buffer.from(bmp)) : null;
          if (m) forma = ` · ${m.larga}x${m.alta}, ${m.bit} bit, compressione ${m.compressione}`;
          /* I loghi grandi, disegnati a caratteri: per sapere qual e' quello
           * di SONOFF e in che verso e' (lo schermo del 120 e' verticale,
           * montato in orizzontale). */
          if (m && /^logo/i.test(v.nome) && m.bit === 8 && m.compressione === 0) {
            const tutta = await this.adb
              .shellBinaria(
                indirizzo,
                `dd if=${P} bs=512 skip=${v.blocco} count=${Math.ceil(v.byte / 512)} 2>/dev/null`,
                { attesa: 60_000 },
              )
              .catch(() => null);
            const disegno = tutta ? bmpACaratteri(Buffer.from(tutta)) : "";
            if (disegno) forma += `\n${disegno}`;
          }
        }
        const impronta = v.hashSize ? ` · impronta di ${v.hashSize} byte` : "";
        righe.push(`${v.nome}: blocco ${v.blocco}, ${v.byte} byte${impronta}${forma}`);
      }
      const giro = await this.adb
        .shell(
          indirizzo,
          "getprop ro.sf.hwrotation; getprop ro.surface_flinger.primary_display_orientation",
          {
            attesa: 10_000,
          },
        )
        .catch(() => "");
      righe.push(
        `rotazione dello schermo: ${String(giro).trim().replace(/\s+/g, " ") || "non detta"}`,
      );
      /* Se la partizione si lascia scrivere: il segno di sola lettura del
       * kernel, e cosa dice il kernel dell'eMMC. */
      const scrivibile = await this.adb
        .shell(
          indirizzo,
          `d=$(readlink -f ${P}); echo "sola lettura: $(blockdev --getro $d 2>&1) · $d"; dmesg 2>/dev/null | grep -v 'avc:' | grep -iE 'mmc|write.?prot|i/o error|blk_update|read-only' | tail -n 5`,
          { root: true, attesa: 15_000 },
        )
        .catch((e) => `sola lettura: ? ${e.message || e}`);
      righe.push(String(scrivibile).trim());
      /* Il logo che si vede puo' non venire da qui: il programma d'avvio dei
       * Rockchip cerca le risorse prima dentro l'immagine `boot` (la parte
       * «second» dell'immagine Android), e solo se non ci sono nella
       * partizione `resource`. Sul Salone il logo GdAHome era scritto qui e
       * all'accensione usciva ancora SONOFF. */
      for (const parte of ["boot", "recovery"])
        righe.push(await this._leRisorseDentro(indirizzo, parte));
      return righe.join("\n");
    } catch (e) {
      return `? ${e.message || e}`;
    }
  }

  /* La fotografia di un tentativo di prima e' ancora sul pannello, intera? */
  async _fotoCe(indirizzo, foto) {
    const nomi = Object.keys(foto?.partizioni || {});
    if (!foto?.cartella || !nomi.length) return false;
    for (const p of nomi) {
      const n = Number(
        String(
          await this.adb
            .shell(indirizzo, `stat -c %s ${foto.cartella}/${p}.img 2>/dev/null`, { root: true })
            .catch(() => ""),
        ).trim(),
      );
      if (n !== Number(foto.partizioni[p])) return false;
    }
    return true;
  }

  async _fotoSulPannello(indirizzo, avanti = () => {}) {
    try {
      return await this._fotografa(indirizzo, avanti);
    } catch (errore) {
      /* Qualunque inciampo qui non ferma l'installazione: si torna alla
       * copia per la rete, che c'era prima. */
      console.error(`[pannelli] fotografia sul pannello ${indirizzo}:`, errore);
      await this.adb.shell(indirizzo, `rm -rf ${FOTO}`, { root: true }).catch(() => {});
      return { nonCiSta: true, perche: errore?.message || String(errore) };
    }
  }

  async _fotografa(indirizzo, avanti) {
    const parti = await this._lePartizioni(indirizzo);
    if (parti.errore) return parti;
    const { byName, nomi, misure, totale } = parti;
    if (!totale || nomi.some((p) => !misure[p])) return { nonCiSta: true };
    const liberi = await this._liberiSulPannello(indirizzo);
    if (liberi == null || liberi < totale + 300 * 1024 ** 2) return { nonCiSta: true, liberi };
    const cartella = FOTO;
    await this.adb.shell(indirizzo, `rm -rf ${cartella}; mkdir -p ${cartella}`, { root: true });
    const partito = Date.now();
    let fatti = 0;
    for (let i = 0; i < nomi.length; i += 1) {
      const p = nomi[i];
      const file = `${cartella}/${p}.img`;
      const dice = (byte) => {
        const secondi = Math.max(1, (Date.now() - partito) / 1000);
        const alSecondo = (fatti + byte) / secondi;
        const restano = Math.max(0, totale - fatti - byte);
        const s = alSecondo > 0 ? Math.ceil(restano / alSecondo) : 0;
        const manca = s > 0 ? ` · ${s < 90 ? `~${s} s` : `~${Math.ceil(s / 60)} min`}` : "";
        avanti(
          `${p} · ${mostraByte(byte)} di ${mostraByte(misure[p])} sul pannello${manca} (${i + 1}/${nomi.length})`,
          Math.round(((fatti + byte) / totale) * 100),
        );
      };
      dice(0);
      let fermo = false;
      const guarda = (async () => {
        while (!fermo) {
          await dorme(this.passoDellaBarra);
          if (fermo) break;
          const n = Number(
            String(
              await this.adb
                .shell(indirizzo, `stat -c %s ${file} 2>/dev/null`, { root: true })
                .catch(() => ""),
            ).trim(),
          );
          if (!fermo && Number.isFinite(n) && n > 0) dice(Math.min(n, misure[p]));
        }
      })();
      let misurato = NaN;
      try {
        const detto = await this.adb.shell(
          indirizzo,
          `dd if=${scappa(`${byName}/${p}`)} of=${file} bs=4194304 2>/dev/null; sync; stat -c %s ${file} 2>/dev/null`,
          { root: true, attesa: 20 * 60_000 },
        );
        misurato = Number(String(detto).trim().split(/\s+/).pop());
      } catch (_e) {
        /* Si vede qui sotto: la misura non torna. */
      } finally {
        fermo = true;
        await guarda;
      }
      if (misurato !== misure[p]) {
        await this.adb.shell(indirizzo, `rm -rf ${cartella}`, { root: true }).catch(() => {});
        return { errore: `la copia di ${p} sul pannello non e' completa.` };
      }
      fatti += misure[p];
    }
    return { foto: { cartella, partizioni: misure, quando: new Date().toISOString() } };
  }

  /* Ferma la copia in viaggio: si chiude chi legge la fotografia sul
   * pannello, e la copia finisce lì (non arrivata). Serve quando sul
   * pannello c'e' da lavorare: la linea e' una sola. */
  async fermaLaCopia(indirizzo) {
    /* Solo chi la legge (`dd if=…`), non chi la scrive; e la parentesi
     * quadra fa si' che il comando non trovi se stesso. */
    const chi = `if=${FOTO.replace(/a$/, "[a]")}`;
    await this.adb.shell(indirizzo, `pkill -f '${chi}' 2>/dev/null; true`, {
      root: true,
      attesa: 15_000,
    });
  }

  /* Il viaggio in sottofondo: la fotografia sul pannello va su Home
   * Assistant (compressa, con le sue impronte, come la copia di sempre), e
   * poi si toglie dal pannello. `avanti(detto, percento)`. Torna { dir }, o
   * { errore } — con `persa` se sul pannello la fotografia non c'e' piu'. */
  async portaLaCopia({ indirizzo, nome, foto, avanti = () => {} }) {
    try {
      const chiuso = await this._nonSiCollega(indirizzo);
      if (chiuso) return { errore: chiuso };
      await this._svegliaLaRete(indirizzo);
      const ci = String(
        await this.adb
          .shell(
            indirizzo,
            Object.keys(foto.partizioni || {})
              .map((p) => `[ -f ${foto.cartella}/${p}.img ] || echo MANCA`)
              .join("; ") + "; echo FINE",
            { root: true },
          )
          .catch(() => ""),
      );
      if (!/FINE/.test(ci)) return { errore: "Il pannello non risponde." };
      if (/MANCA/.test(ci)) return { errore: "La copia sul pannello non c'e' piu'.", persa: true };
      const copia = await this._copiaDiSicurezza(
        indirizzo,
        nome || indirizzo,
        (_fatte, _tutte, quale, percento) => avanti(quale, percento),
        { foto },
      );
      if (copia.errore) return copia;
      await this.adb.shell(indirizzo, `rm -rf ${foto.cartella}`, { root: true }).catch(() => {});
      return { dir: copia.dir };
    } catch (errore) {
      return { errore: scusa(errore) };
    }
  }

  /* Una partizione, con le sue prove. Prima in streaming, due volte: dopo i
   * dati il pannello manda 1 MB di zeri, cosi' se `exec-out` perde la fine
   * (succede, su Android 8: «STSN incompleta, 257514 byte su 262144») perde
   * gli zeri e non i dati; si tengono esattamente `misura` byte. Se non torna
   * ancora, il piano B: la partizione in un file sul pannello, scaricata con
   * `adb pull`, che conta i byte uno per uno. Torna { md5 } o { errore }. */
  async _copiaUnaPartizione(indirizzo, { sorgente, dove, misura, atteso, avanzamento = null }) {
    /* Senza ne' la misura ne' l'impronta del pannello non si saprebbe se la
     * copia e' buona: una copia vuota passerebbe per buona. Meglio fermarsi
     * prima di toccare il pannello che avere un paracadute vuoto. */
    if (!misura && !atteso)
      return {
        errore: "non riesco a misurare la partizione sul pannello (ne' dimensione ne' impronta).",
      };
    const buona = ({ byte, md5 }) =>
      byte > 0 && (!misura || byte === misura) && (!atteso || md5 === atteso);
    let ultimo = null;

    /* Prima la copia diretta (connessione di rete, non adb): e' la veloce.
     * Se il pannello non riesce a collegarsi — niente `nc`, o la rete non
     * lascia — lo si ricorda **per quel pannello e per quella copia**, e non
     * la si riprova sulle partizioni dopo. Prima lo si ricordava per tutti i
     * pannelli e per sempre: un inciampo solo, e ogni copia dopo andava col
     * vecchio adb a 0,4 MB/s. */
    const verso = this.indirizzoDiCasa?.() || "";
    const nc =
      misura && verso && !this._direttaSpenta(indirizzo)
        ? await this._ncDelPannello(indirizzo)
        : "";
    if (nc) {
      /* Se il pannello sa comprimere, comprime lui: sul filo passa molto meno
       * (vedi `copiaDiretta`). Senza coda di zeri: sulla connessione diretta
       * non si perde niente per strada, e la misura la dice lo scompattato. */
      const gz = await this._gzipDelPannello(indirizzo);
      const diretta = await this.copiaDiretta(
        indirizzo,
        gz
          ? `dd if=${sorgente} bs=4194304 2>/dev/null | ${gz} -1`
          : `{ dd if=${sorgente} bs=4194304; dd if=/dev/zero bs=1048576 count=1; } 2>/dev/null`,
        dove,
        {
          verso,
          nc,
          limite: misura,
          avanzamento:
            avanzamento && ((b) => avanzamento(b, gz ? "diretta, compressa" : "diretta")),
          comprimi: !gz,
          compressoDalPannello: Boolean(gz),
        },
      ).catch((e) => ({ errore: e.message || String(e), causa: e.causa }));
      if (!diretta.errore && buona(diretta)) return { md5: diretta.md5 };
      if (diretta.causa === "diretta") this._spegniLaDiretta(indirizzo);
      ultimo = diretta;
    }
    for (let tentativo = 0; tentativo < 2; tentativo += 1) {
      const comando = misura
        ? `{ dd if=${sorgente} bs=4194304; dd if=/dev/zero bs=1048576 count=1; } 2>/dev/null`
        : `dd if=${sorgente} bs=4194304 2>/dev/null`;
      ultimo = await this.scriviCopia(indirizzo, comando, dove, {
        limite: misura || 0,
        comprimi: true,
        avanzamento: avanzamento && ((b) => avanzamento(b, "via adb")),
      }).catch((e) => ({ errore: e.message || String(e) }));
      if (!ultimo.errore && buona(ultimo)) return { md5: ultimo.md5 };
    }

    /* Il piano B, se sul pannello c'e' posto per la partizione intera. */
    const liberi = await this._liberiSulPannello(indirizzo);
    if (misura && liberi != null && liberi > misura + 200 * 1024 ** 2) {
      const tmp = "/data/local/tmp/gda-copia.img";
      try {
        await this.adb.shell(
          indirizzo,
          `dd if=${sorgente} of=${tmp} bs=4194304 2>/dev/null && chmod 644 ${tmp}`,
          { root: true, attesa: 30 * 60_000 },
        );
        /* Si scarica com'e', si misura, poi si comprime e il grezzo va via. */
        const grezzo = `${dove}.grezzo`;
        await this.adb.pull(indirizzo, tmp, grezzo);
        const copia = await impronta(grezzo);
        await comprimiIlFile(grezzo, dove);
        rmSync(grezzo, { force: true });
        if (buona(copia)) return { md5: copia.md5 };
        ultimo = copia;
      } catch (errore) {
        ultimo = { errore: errore.message || String(errore) };
      } finally {
        await this.adb.shell(indirizzo, `rm -f ${tmp}`, { root: true }).catch(() => {});
      }
    }
    if (ultimo?.errore) return { errore: `non riuscita (${ultimo.errore}).` };
    if (misura && ultimo && ultimo.byte !== misura)
      return { errore: `e' incompleta (${ultimo.byte} byte su ${misura}).` };
    return { errore: "non torna con l'originale (md5 diverso)." };
  }

  /* Il `nc` del pannello, chiesto una volta per pannello. Si ricorda solo
   * quando c'e': un «niente» puo' essere un pannello occupato che non ha
   * risposto, e ricordato voleva dire niente copia diretta per sempre. */
  async _ncDelPannello(indirizzo) {
    this._nc ??= new Map();
    if (this._nc.has(indirizzo)) return this._nc.get(indirizzo);
    const nc =
      typeof this.adb.ncSulPannello === "function"
        ? await this.adb.ncSulPannello(indirizzo).catch(() => "")
        : "";
    if (nc) this._nc.set(indirizzo, nc);
    return nc;
  }

  /* Il `gzip` del pannello (o quello di toybox), o "" se non c'e'. Chiesto
   * una volta per pannello, ricordato solo se c'e'. */
  async _gzipDelPannello(indirizzo) {
    this._gz ??= new Map();
    if (this._gz.has(indirizzo)) return this._gz.get(indirizzo);
    const detto = String(
      await this.adb
        .shell(
          indirizzo,
          "command -v gzip 2>/dev/null || { toybox gzip --help >/dev/null 2>&1 && echo 'toybox gzip'; }",
          { root: true, attesa: 10_000 },
        )
        .catch(() => ""),
    )
      .trim()
      .split("\n")
      .pop()
      .trim();
    const gz = /(^|\/)gzip$|^toybox gzip$/.test(detto) ? detto : "";
    if (gz) this._gz.set(indirizzo, gz);
    return gz;
  }

  /* I byte liberi in /data sul pannello, o null. */
  async _liberiSulPannello(indirizzo, { root = true } = {}) {
    const detto = await this.adb
      .shell(indirizzo, "df -k /data 2>/dev/null | tail -n1", { root, attesa: 15_000 })
      .catch(() => "");
    const numeri = String(detto)
      .trim()
      .split(/\s+/)
      .filter((c) => /^\d+$/.test(c))
      .map(Number);
    /* blocchi, usati, liberi: il terzo numero, in KB. */
    return numeri.length >= 3 ? numeri[2] * 1024 : null;
  }

  /* I byte liberi dove vanno le copie, o null se non si sa. */
  spazioLibero(dove) {
    /* La cartella delle copie nasce alla prima copia: prima si misura quella
     * esistente piu' vicina (/share). Prima diceva «non misurato». */
    let qui = dove;
    for (let i = 0; i < 8 && qui; i += 1) {
      try {
        const s = statfsSync(qui);
        return Number(s.bavail) * Number(s.bsize);
      } catch (_e) {
        const su = dirname(qui);
        if (su === qui) break;
        qui = su;
      }
    }
    return null;
  }

  /* Installa GdAHome OS: l'app GdAHome Muro, GdAHome OS come app di sistema,
   * il ponte Zigbee e l'animazione d'avvio, e **toglie il software Sonoff** e
   * le app inutili a muro, mettendole da parte perche' «Rimetti Sonoff» le
   * possa rimettere. E' l'installazione di `gdahome-os.sh install` (repository
   * di GdAHome OS), fatta tutta dall'add-on. */
  async _installaOs(indirizzo, modello, osApk, muroApk, dice = () => {}) {
    const tmp = "/data/local/tmp";
    /* Le fasi, nell'ordine: la barra avanza di una a ogni fase. */
    const fasi = 6;
    const a = (k, testo) => dice(`${testo} (${k}/${fasi})`, Math.round(((k - 1) / fasi) * 100));
    try {
      /* Prima l'app GdAHome Muro (l'interfaccia): se qualcosa va storto dopo,
       * il pannello ce l'ha gia'. */
      /* Come negli aggiornamenti: per la strada diretta e con la barra. Con
       * `adb install` sul Wi-Fi lento dell'86 si restava minuti fermi su
       * «Installo l'app GdAHome Muro…», senza sapere se andava avanti. */
      const dentro = (k) => (testo, percento) =>
        dice(
          `${testo} (${k}/${fasi})`,
          Math.round(((k - 1 + Math.min(100, percento ?? 0) / 100) / fasi) * 100),
        );
      a(1, "Installo l'app GdAHome Muro…");
      await this._installaConLaBarra(indirizzo, muroApk, {
        nome: "l'app GdAHome Muro",
        permessi: true,
        dice: dentro(1),
      });
      /* La WebView, se c'e' e serve. */
      await this._aggiornaLaWebview(indirizzo, { root: true });
      /* I pezzi di sistema. */
      a(2, "Copio GdAHome OS sul pannello…");
      await this._portaSu(indirizzo, osApk, `${tmp}/GdAHome-OS.apk`, "GdAHome OS", dentro(2));
      const anim = modello ? animazione(modello) : "";
      a(3, "Copio l'animazione d'avvio…");
      if (anim && this._ceIlPezzo(anim))
        await this._portaSu(
          indirizzo,
          anim,
          `${tmp}/bootanimation.zip`,
          "l'animazione d'avvio",
          dentro(3),
        );
      const serial = "gdaserial-arm64-v8a";
      a(4, "Copio il ponte Zigbee…");
      if (this._ceIlPezzo(serial))
        await this.adb.push(indirizzo, this._pezzo(serial), `${tmp}/gdaserial`).catch(() => {});

      /* Lo script va sul pannello come file e si lancia da li': un comando di
       * cento righe passato a `su -c` attraverso `adb exec-out` e' fragile. */
      a(5, "Tolgo il software Sonoff e metto GdAHome OS nel sistema…");
      await this._mandaLoScript(indirizzo, `${tmp}/gda-os.sh`, scriptDiSistema());
      const esito = await this.adb.shell(indirizzo, `sh ${tmp}/gda-os.sh`, {
        root: true,
        attesa: 5 * 60_000,
      });
      if (!/GDA_OK/.test(esito)) {
        const perche = (/GDA_ERR (.*)/.exec(esito) || [])[1];
        return {
          errore: perche
            ? `La modifica del sistema non e' andata: ${perche}.`
            : "La modifica del sistema non e' andata a buon fine.",
        };
      }
      const tolte = (esito.match(/^TOLTA /gm) || []).length;

      /* GdAHome OS come schermata home, e il sistema da pannello a muro. */
      a(6, `Sistemo il pannello per il muro (tolte ${tolte} app)…`);
      await this.adb
        .shell(indirizzo, "cmd package set-home-activity com.gdahome.os/.ui.AvvioActivity", {
          root: true,
        })
        .catch(() => {});
      await this._impostazioni(indirizzo);
      const pezzi = this.versioniDeiPezzi();
      return { os: pezzi?.os?.nome || "2.0.0", versioni: pezzi, tolte };
    } catch (errore) {
      return { errore: scusa(errore) };
    }
  }

  /* Scrive un file di testo sul pannello: dal disco dell'add-on con `adb
   * push`, poi lo si intesta a root. */
  async _mandaLoScript(indirizzo, dove, testo) {
    const locale = join(mkdtempSync(join(tmpdir(), "gda-")), "script.sh");
    writeFileSync(locale, `${testo}\n`);
    try {
      await this.adb.push(indirizzo, locale, dove);
    } finally {
      rmSync(dirname(locale), { recursive: true, force: true });
    }
  }

  /* Il pannello da muro: sempre acceso (lo schermo lo gestisce GdAHome),
   * leggero, senza scansioni in sottofondo, e GdAHome OS e GdAHome Muro mai
   * fermati dal risparmio energetico. Come `alleggerisci` di gdahome-os.sh. */
  async _impostazioni(indirizzo) {
    const righe = [
      "settings put system screen_off_timeout 2147483647",
      "settings put global stay_on_while_plugged_in 7",
      "settings put secure screensaver_enabled 0",
      "settings put global policy_control immersive.full=*",
      /* Una sola app a tutto schermo: le transizioni fra finestre non
       * servono, e su questo chip costano fotogrammi. Le animazioni dentro
       * le app (animator) restano, piu' corte. */
      "settings put global window_animation_scale 0",
      "settings put global transition_animation_scale 0",
      "settings put global animator_duration_scale 0.5",
      "settings put global wifi_scan_always_enabled 0",
      "settings put global ble_scan_always_enabled 0",
      "settings put global wifi_sleep_policy 2",
      "settings put secure location_mode 0",
      "settings put global package_verifier_enable 0",
      "settings put global device_name GdAHome",
      "settings put global adb_enabled 1",
      "appops set com.gdahome.os WRITE_SETTINGS allow",
      "dumpsys deviceidle whitelist +com.gdahome.os",
      `dumpsys deviceidle whitelist +${this.muroPackage}`,
      `appops set ${this.muroPackage} RUN_IN_BACKGROUND allow`,
      /* La luminosita' dal menu del pannello (`IlPannello.kt`). */
      `appops set ${this.muroPackage} WRITE_SETTINGS allow`,
      `pm grant ${this.muroPackage} android.permission.RECORD_AUDIO`,
    ];
    for (const r of righe) await this.adb.shell(indirizzo, r, { root: true }).catch(() => {});
  }

  /* Fa entrare il pannello nella casa come un telefono abbinato, e scrive sul
   * pannello il foglietto che GdAHome Muro legge al primo avvio. */
  async _abbina(
    indirizzo,
    { nome, utente, planciaId, sostituisce = "", viaApp = false },
    dice = () => {},
  ) {
    if (!this.abbinaPannello) return { errore: "Questo add-on non sa abbinare i pannelli." };
    dice("Creo il pannello nella casa, come un telefono abbinato… (1/2)", 0);
    let abb;
    try {
      /* `sostituisce`: un pannello che si riabbina riprende il suo posto, non
       * ne occupa un altro (`dispositivi.abbina`). */
      abb = await this.abbinaPannello({
        nome,
        utente,
        plancia: planciaId,
        sistema: "muro",
        sostituisce,
      });
    } catch (errore) {
      return { errore: scusa(errore) };
    }
    if (!abb?.dispositivo || !abb?.segno)
      return { errore: "L'abbinamento non ha dato un gettone." };
    /* Da quando si guarda se il pannello si e' collegato
     * (`_controllaLAbbinamento`): dopo l'abbinamento, che da solo segna il
     * dispositivo «visto adesso» quando riprende un posto. */
    const dal = Date.now();
    /* Il foglietto: dove entrare (la rete di casa), per chi, con quale gettone
     * e quale plancia. GdAHome Muro lo legge e si collega come un telefono. */
    const foglietto = JSON.stringify({
      v: 1,
      dispositivo: abb.dispositivo,
      segno: abb.segno,
      chiave: abb.chiave || "",
      utente: utente || "",
      plancia: planciaId || "",
      case: abb.case || null,
    });
    /* Il foglietto va nella cartella dell'app GdAHome Muro, non in una cartella
     * di root: l'app gira come utente normale e una cartella di root non la
     * leggerebbe. Lo si scrive li' come root, poi lo si intesta all'utente
     * dell'app (il suo uid) e gli si rimette l'etichetta SELinux della cartella,
     * cosi' l'app lo legge come un suo file qualunque (`avvio_muro.dart`). */
    const pkg = this.muroPackage;
    const dir = `/data/data/${pkg}/files`;
    /* Senza root (GdAHome leggero) la cartella dell'app non si raggiunge: il
     * foglietto lo consegna l'app stessa, con un messaggio che solo l'ADB puo'
     * mandarle (`IlFoglietto.kt`, protetto da DUMP, un permesso che le app
     * non hanno). In base64: nel comando non ci sono virgolette da sbagliare. */
    if (viaApp) {
      try {
        dice("Mando il foglietto all'app GdAHome Muro… (2/2)", 50);
        const detto = await this.adb.shell(
          indirizzo,
          `am broadcast -f 0x20 -n ${pkg}/com.gdahome.gdahome.IlFoglietto -a com.gdahome.FOGLIETTO --es foglietto ${Buffer.from(foglietto).toString("base64")}`,
          { root: false },
        );
        if (!/result=-1\b/.test(String(detto)))
          return {
            errore:
              "L'app GdAHome Muro non ha preso il foglietto: aggiorna l'add-on, l'app sul pannello e' di prima.",
          };
      } catch (errore) {
        return { errore: scusa(errore) };
      }
      return { dispositivo: abb.dispositivo, app: abb.app || "", dal };
    }
    try {
      /* L'uid dell'app, da dumpsys: "userId=10234". */
      const detto = await this.adb.shell(indirizzo, `dumpsys package ${pkg} | grep -m1 userId=`, {
        root: true,
      });
      const uid = (/userId=(\d+)/.exec(detto) || [])[1];
      if (!uid) return { errore: "L'app GdAHome Muro non risulta installata." };
      /* Il foglietto va sul pannello come file (con `adb push`), non come
       * testo su piu' righe dentro `su -c`: e' fragile. Poi da root lo si
       * mette nella cartella dell'app, e **cartella e file** si intestano
       * all'app: una cartella `files` creata da root resterebbe di root, e
       * l'app non ci potrebbe piu' scrivere niente. */
      dice("Mando al pannello il foglietto per entrare in casa… (2/2)", 50);
      await this._mandaLoScript(indirizzo, "/data/local/tmp/gda-abbinamento.json", foglietto);
      const base = `/data/data/${pkg}`;
      const esito = await this.adb.shell(
        indirizzo,
        [
          `mkdir -p ${dir}`,
          /* L'esito di prima non vale piu': quello nuovo lo scrive l'app. */
          `rm -f ${dir}/${ESITO} ${dir}/${ROVINATO}`,
          `cp /data/local/tmp/gda-abbinamento.json ${dir}/abbinamento.json`,
          `rm -f /data/local/tmp/gda-abbinamento.json`,
          `chown ${uid}:${uid} ${dir} ${dir}/abbinamento.json`,
          `chmod 771 ${dir}; chmod 600 ${dir}/abbinamento.json`,
          `restorecon -R ${base} 2>/dev/null || chcon -R u:object_r:app_data_file:s0:c512,c768 ${dir} 2>/dev/null`,
          `[ -s ${dir}/abbinamento.json ] && echo GDA_OK`,
        ].join("; "),
        { root: true },
      );
      if (!/GDA_OK/.test(esito))
        return { errore: "Il foglietto dell'abbinamento non e' arrivato sul pannello." };
    } catch (errore) {
      return { errore: scusa(errore) };
    }
    return { dispositivo: abb.dispositivo, app: abb.app || "", dal };
  }

  /* Il pannello e' entrato davvero nella casa? Prima si diceva «fatto» appena
   * il foglietto era sul pannello, e se GdAHome Muro non riusciva a leggerlo
   * il pannello chiedeva il codice senza che nessuno lo sapesse. Adesso si
   * guarda la casa — il dispositivo del pannello si e' fatto vedere dopo
   * l'abbinamento — e l'esito che GdAHome Muro scrive accanto al foglietto
   * (`avvio_muro.dart`): «OK», o «ERRORE <perche'>». Se dopo un po' l'app non
   * ha ancora letto niente, la si apre. */
  async _controllaLAbbinamento(
    indirizzo,
    { dispositivo, dal = 0, attesa = 90_000, pausa = 3_000, dice = () => {} } = {},
  ) {
    const dir = `/data/data/${this.muroPackage}/files`;
    const partito = Date.now();
    let riaperta = false;
    let letto = "";
    for (;;) {
      if (this._collegato(dispositivo, dal)) return { abbinato: true };
      letto = await this.adb
        .shell(
          indirizzo,
          `cat ${dir}/${ESITO} 2>/dev/null; [ -f ${dir}/${FOGLIETTO} ] && echo GDA_FOGLIETTO`,
          { root: true },
        )
        .catch(() => "");
      const male = (/^ERRORE (.*)$/m.exec(letto) || [])[1];
      if (male)
        return {
          abbinato: false,
          errore: `GdAHome Muro non e' riuscito a entrare nella casa: ${male.trim()}.`,
        };
      const ok = /^OK\b/m.test(letto);
      /* Senza la casa da guardare (sul banco) basta l'esito dell'app. */
      if (ok && this._collegato(dispositivo, dal) === null) return { abbinato: true };
      const passati = Date.now() - partito;
      if (passati >= attesa) break;
      /* Il foglietto e' ancora li' e nessun esito: l'app non e' partita. */
      if (!riaperta && !ok && passati >= Math.min(20_000, attesa / 3)) {
        riaperta = true;
        await this._riapriIlMuro(indirizzo);
      }
      const secondi = Math.round(passati / 1000);
      dice(
        ok
          ? `GdAHome Muro ha letto il foglietto: aspetto che si colleghi alla casa… ${secondi} s`
          : `Aspetto che GdAHome Muro entri nella casa… ${secondi} s`,
        Math.min(95, 10 + Math.round((passati / attesa) * 85)),
      );
      await dorme(pausa);
    }
    if (/^OK\b/m.test(letto))
      return {
        abbinato: false,
        errore:
          "GdAHome Muro ha letto il foglietto ma non si collega alla casa: controlla che il pannello raggiunga Home Assistant sulla rete di casa.",
      };
    if (/GDA_FOGLIETTO/.test(letto))
      return {
        abbinato: false,
        errore: "GdAHome Muro non ha letto il foglietto dell'abbinamento: non si e' aperto.",
      };
    return { abbinato: false, errore: "Il pannello non si e' collegato alla casa." };
  }

  /* Il dispositivo del pannello si e' fatto vedere dalla casa dopo `dal`?
   * `null` se non si puo' sapere (nessuna casa da guardare). */
  _collegato(dispositivo, dal = 0) {
    if (!dispositivo || typeof this.dispositivi?.elenco !== "function") return null;
    const uno = this.dispositivi.elenco().find((d) => d.id === dispositivo);
    return Boolean(uno && Number(uno.vistoIl) > dal);
  }

  /* Chiude e riapre GdAHome Muro, che al riavvio legge il foglietto. */
  async _riapriIlMuro(indirizzo) {
    /* Senza root: l'utente dell'ADB puo' fermare e aprire un'app, e su un
     * display senza root `su` non c'e'. */
    for (const r of [
      `am force-stop ${this.muroPackage}`,
      `monkey -p ${this.muroPackage} -c android.intent.category.LAUNCHER 1`,
    ])
      await this.adb.shell(indirizzo, r, { root: false }).catch(() => {});
  }

  /* Il riavvio, e la prova che c'e' stato. «Il tasto riavvia non lo fa
   * realmente»: prima si mandava `svc power reboot || reboot` e qualunque
   * errore si taceva, e la console diceva «si sta riavviando» a un pannello
   * acceso da dodici ore. Adesso si prova il modo piu' diretto di Android
   * (`sys.powerctl`, quello che usa init), poi gli altri due, e dopo ognuno si
   * guarda: un pannello che smette di rispondere, o che risponde acceso da
   * meno di prima, si e' riavviato. Torna se ce l'ha fatta.
   *
   * `visto({ come, accesoDa })` dice a chi segue il riavvio (la barra della
   * console, `il-riavvio-del-pannello.js`) come lo si e' visto andare giu':
   * "spento" se non risponde piu', "ripartito" coi secondi da cui e' acceso
   * se ADB non e' caduto abbastanza in fretta da vederlo e l'uptime e' gia'
   * ripartito da capo. */
  async _riavvia(indirizzo, { visto = () => {} } = {}) {
    /* Da quanti secondi e' acceso: `null` se non risponde (si sta spegnendo),
     * `undefined` se risponde qualcosa che non si legge (non vale come
     * spento). */
    const accesoDa = async () => {
      let detto;
      try {
        detto = await this.adb.shell(indirizzo, "cut -d' ' -f1 /proc/uptime", {
          root: false,
          attesa: 8_000,
          /* Qui un pannello che non risponde e' la notizia che si aspetta:
           * non si sta ad aspettare che torni. */
          pazienza: 0,
        });
      } catch (_e) {
        return null;
      }
      const n = Number.parseFloat(String(detto).trim());
      return Number.isFinite(n) ? n : undefined;
    };
    const prima = await accesoDa();
    /* Un pannello che non dice da quanto e' acceso non si puo' controllare:
     * si manda il riavvio, e basta, come si e' sempre fatto. */
    if (!Number.isFinite(prima)) {
      await Promise.resolve()
        .then(() => this.adb.riavvia?.(indirizzo))
        .catch(() => {});
      await this.adb
        .shell(
          indirizzo,
          "sync; setprop sys.powerctl reboot; sleep 3; svc power reboot || reboot",
          {
            root: true,
            attesa: 15_000,
          },
        )
        .catch(() => {});
      return true;
    }
    /* Per primo `adb reboot`, che fa adbd senza `su`: sullo Shelly, senza
     * root, «Riavvia» non riavviava — gli altri tre passano tutti da `su`. */
    const modi = [
      ...(typeof this.adb.riavvia === "function" ? [() => this.adb.riavvia(indirizzo)] : []),
      ...["sync; setprop sys.powerctl reboot", "svc power reboot", "reboot"].map(
        (comando) => () => this.adb.shell(indirizzo, comando, { root: true, attesa: 15_000 }),
      ),
    ];
    for (const modo of modi) {
      await Promise.resolve()
        .then(modo)
        .catch(() => {});
      for (let k = 0; k < 10; k += 1) {
        const ora = await accesoDa();
        if (ora === null) {
          visto({ come: "spento" });
          return true;
        }
        if (Number.isFinite(ora) && ora < prima) {
          visto({ come: "ripartito", accesoDa: ora });
          return true;
        }
        await dorme(this.pausaDelRiavvio ?? 1_500);
      }
    }
    return false;
  }

  /* Dopo il riavvio: si aspetta che il pannello torni e finisca di partire,
   * poi si fa quello che prima del riavvio non si poteva — GdAHome OS diventa
   * un'app solo al riavvio, quindi solo adesso Android accetta la schermata
   * home, i permessi e il risparmio energetico per lui — e si guarda che sia
   * davvero li'. Come `gdahome-os.sh install` dopo `aspetta_avvio`. */
  /* `pronto(accesoDa)` dice a chi segue il riavvio che Android ha finito di
   * partire, prima di quello che si fa dopo. */
  async _dopoIlRiavvio(
    indirizzo,
    { attesa = 5 * 60_000, pausa = 5_000, dice = () => {}, pronto: alPronto = () => {} } = {},
  ) {
    const partito = Date.now();
    const fino = partito + attesa;
    /* Il tempo che passa, nella riga: un pannello che si riavvia sta un paio
     * di minuti senza dire niente, e senza un segno sembra fermo. */
    const quanto = () => {
      const secondi = Math.round((Date.now() - partito) / 1000);
      /* La barra arriva all'80% verso i due minuti, poi ci resta. */
      dice(
        `Aspetto che il pannello torni… ${secondi} s`,
        Math.min(80, 10 + Math.round((secondi / 120) * 70)),
      );
    };
    quanto();
    /* Il pannello ci mette un po' a spegnersi: non lo si prende mentre va giu'. */
    for (const fine = Date.now() + Math.min(20_000, attesa / 4); Date.now() < fine;) {
      await dorme(Math.min(2_000, Math.max(10, fine - Date.now())));
      quanto();
    }
    let pronto = false;
    while (Date.now() < fino) {
      const ok = await this.adb.connetti(indirizzo).catch(() => false);
      if (ok) {
        const avviato = await this.adb
          .shell(indirizzo, "getprop sys.boot_completed", { root: false })
          .catch(() => "");
        if (String(avviato).trim() === "1") {
          pronto = true;
          alPronto();
          break;
        }
      }
      quanto();
      await dorme(pausa);
    }
    if (!pronto)
      return {
        errore:
          "Il pannello non e' tornato dopo il riavvio. Aspetta qualche minuto: se non si accende con GdAHome, usa «Rimetti Sonoff» o la copia di sicurezza.",
      };
    dice("Il pannello e' tornato: imposto GdAHome OS come schermata home…", 90);
    for (const r of [
      "cmd package set-home-activity com.gdahome.os/.ui.AvvioActivity",
      "appops set com.gdahome.os WRITE_SETTINGS allow",
      "dumpsys deviceidle whitelist +com.gdahome.os",
      "am start -n com.gdahome.os/.ui.AvvioActivity",
    ])
      await this.adb.shell(indirizzo, r, { root: true }).catch(() => {});
    const dove = await this.adb
      .shell(indirizzo, "pm path com.gdahome.os", { root: false })
      .catch(() => "");
    if (!/GdAHomeOS/.test(dove))
      return { errore: "Dopo il riavvio GdAHome OS non risulta installato nel sistema." };
    return { fatto: true };
  }

  async riavvia({ indirizzo, visto }) {
    await this._collegati(indirizzo);
    if (!(await this._riavvia(indirizzo, { visto })))
      throw perUtente(
        "Il pannello non si e' riavviato: risponde ancora acceso come prima. Riprova, o staccalo un attimo dalla corrente.",
      );
    return { fatto: true };
  }

  /* ─── Il logo dell'accensione ───
   *
   * «Esce ancora il logo SONOFF.» Lo disegna il bootloader da una BMP nella
   * partizione «resource» (vedi `il-logo-dell-accensione.js`). Nella stessa
   * partizione c'e' l'albero dei dispositivi, senza il quale il pannello non
   * parte: per questo qui le regole sono strette.
   *
   *  - prima di tutto la copia: la partizione fino all'ultima voce, sul
   *    pannello (`/data/local/gdahome/`) e nell'add-on (`/share/gdahome-os`),
   *    controllata con l'MD5 da tutte e due le parti. Si fa una volta sola, con
   *    SONOFF ancora sopra; tutte le volte dopo si riusa quella;
   *  - si scrivono solo i blocchi delle BMP dei loghi (e, se la voce ne porta
   *    una, l'impronta nella sua riga della tabella), mai fuori; ogni pezzo e'
   *    lungo come l'originale al byte;
   *  - ogni pezzo si rilegge dal disco e si confronta; se non torna si
   *    rimette subito l'originale.
   *
   * `cosa`: «gdahome» lo mette, «gira» lo capovolge (se esce a testa in giu'),
   * «sonoff» rimette quello di prima, dalla copia. */
  async logoDellAccensione({ indirizzo, cosa = "gdahome", soloConLaCopia = false }) {
    if (!["gdahome", "gira", "sonoff"].includes(cosa))
      throw perUtente("Non so cosa fare col logo.");
    await this._collegati(indirizzo);
    const radice = await this.adb.shell(indirizzo, "id -u", { root: true }).catch(() => "");
    if (String(radice).trim() !== "0") throw perUtente("Sul pannello manca il permesso di root.");
    let timbro = null;
    try {
      timbro = leggiIlTimbro(readFileSync(this._pezzo("logo-gdahome.bin")));
    } catch (_e) {
      /* sotto */
    }
    if (!timbro && cosa !== "sonoff")
      throw perUtente("Manca il disegno del logo in questo add-on.");
    const giro = giroDelloSchermo(
      await this.adb.getprop(indirizzo, "ro.sf.hwrotation").catch(() => ""),
    );

    /* Prima la partizione `resource`; poi le risorse dentro l'immagine `boot`,
     * dove il programma d'avvio dei Rockchip guarda per prima: sul Salone il
     * logo GdAHome era in `resource` e all'accensione usciva SONOFF da `boot`.
     * Ogni posto con la sua copia, i suoi controlli e le sue riletture. */
    const risorse = await this._ilLogoNelPosto({
      indirizzo,
      luogo: await this._luogoResource(indirizzo),
      cosa,
      soloConLaCopia,
      timbro,
      giro,
    });
    const luogoBoot = await this._luogoBoot(indirizzo);
    let boot = null;
    if (luogoBoot?.errore) boot = { fatto: false, perche: luogoBoot.errore };
    else if (luogoBoot)
      boot = await this._ilLogoNelPosto({
        indirizzo,
        luogo: luogoBoot,
        cosa,
        soloConLaCopia,
        timbro,
        giro,
      }).catch((e) => ({ fatto: false, perche: e.message || String(e) }));
    await this.adb
      .shell(indirizzo, "rm -f /data/local/tmp/gda-logo.bin", { root: true })
      .catch(() => {});
    /* Quello che si vede e' quello di `boot`, se c'e': un `boot` che non si e'
     * potuto cambiare si dice, anche se `resource` e' andato. */
    if (boot && !boot.fatto && !boot.senzaCopia && cosa !== "sonoff")
      throw perUtente(`Il logo in resource c'e', ma dentro boot no: ${boot.perche}`);
    const visto = boot?.fatto ? boot : risorse;
    return {
      ...risorse,
      logo: visto.logo ?? risorse.logo,
      gia: Boolean(risorse.gia && (!boot || boot.gia)),
      scritti: [...(risorse.scritti || []), ...(boot?.scritti || []).map((n) => `boot/${n}`)],
      boot: boot ? { fatto: boot.fatto, logo: boot.logo, gia: Boolean(boot.gia) } : null,
    };
  }

  /* La partizione `resource`: la tabella RSCE dal blocco 0. */
  async _luogoResource(indirizzo) {
    /* Dove sta la partizione: di solito `/dev/block/by-name`, ma su alcuni
     * pannelli il nome c'e' solo sotto `/dev/block/platform/<scheda>/by-name`
     * (l'86 della prova: «non ha la partizione del logo che conosco»).
     * `cercata`: la ricerca ha risposto. Se non ha risposto (il pannello non
     * si sentiva) non si sa se la partizione c'e': non lo si dice «senza». */
    let cercata = true;
    const trovata = String(
      await this.adb
        .shell(
          indirizzo,
          'for p in /dev/block/by-name/resource /dev/block/platform/*/by-name/resource /dev/block/platform/*/*/by-name/resource; do [ -e "$p" ] && echo "$p" && break; done',
          { root: true, attesa: 15_000 },
        )
        .catch(() => {
          cercata = false;
          return "";
        }),
    )
      .trim()
      .split(/\s+/)[0];
    const P = trovata || "/dev/block/by-name/resource";
    /* Una lettura che non riesce (il Wi-Fi che si addormenta) non vuol dire
     * «la partizione non c'e'»: si riprova una volta, e se ancora niente si
     * dice che non si e' potuta leggere. */
    let testa = null;
    for (let giro = 0; giro < 2 && !testa; giro += 1)
      testa = await this.adb
        .shellBinaria(indirizzo, `dd if=${P} bs=512 count=64 2>/dev/null`, { attesa: 30_000 })
        .catch(() => null);
    if (!testa || !testa.length)
      throw perUtente(
        trovata || !cercata
          ? "Non sono riuscito a leggere la partizione del logo: riprova fra poco."
          : "Questo pannello non ha la partizione del logo che conosco: non tocco niente.",
      );
    const voci = tabellaRsce(Buffer.from(testa));
    if (!voci?.length)
      throw perUtente(
        "Questo pannello ha il logo in un formato che non conosco: non tocco niente.",
      );
    return { nome: "resource", P, voci, leggiVoci: (buf) => tabellaRsce(buf) };
  }

  /* Le risorse dentro l'immagine `boot` (la parte «second»), coi blocchi
   * contati dall'inizio della partizione. Null se `boot` non ne ha; `errore`
   * se ne ha ma l'immagine ha un'impronta che non so rifare (allora non si
   * tocca: il programma d'avvio potrebbe controllarla). */
  async _luogoBoot(indirizzo) {
    const P = "/dev/block/by-name/boot";
    const testa = await this.adb
      .shellBinaria(indirizzo, `dd if=${P} bs=512 count=4 2>/dev/null`, { attesa: 15_000 })
      .catch(() => null);
    const forma = testa ? formaDellImmagine(Buffer.from(testa)) : null;
    if (!forma?.second) return null;
    const tabella = await this.adb
      .shellBinaria(indirizzo, `dd if=${P} bs=512 skip=${forma.base} count=64 2>/dev/null`, {
        attesa: 15_000,
      })
      .catch(() => null);
    const relative = tabella ? tabellaRsce(Buffer.from(tabella)) : null;
    if (!relative?.length) return null;
    const assolute = (voci) =>
      voci.map((v) => ({ ...v, blocco: v.blocco + forma.base, posto: v.posto + forma.base }));
    /* La ricetta dell'impronta trovata sulla copia (`controlla`), per
     * rifarla uguale sui dati nuovi. */
    let ricetta = null;
    return {
      nome: "boot",
      P,
      voci: assolute(relative),
      /* La copia deve arrivare fino alla fine della parte «second». */
      fine: Math.ceil(forma.fine / 512),
      leggiVoci: (buf) => {
        const f = formaDellImmagine(buf);
        if (!f || f.base !== forma.base) return null;
        const v = tabellaRsce(buf.subarray(f.base * 512));
        return v ? assolute(v) : null;
      },
      /* Prima di scrivere: l'impronta della testata si sa rifare? */
      controlla: (copia) => {
        const imp = impronteDellImmagine(copia);
        if (imp.valida) {
          ricetta = imp.ricetta;
          return "";
        }
        /* Un'impronta che non torna con nessuna ricetta sui dati di adesso,
         * su un pannello che si accende: e' gia' vecchia, e il programma
         * d'avvio non la controlla (sul Salone: SHA-1, testata v0, nessuna
         * ricetta). Allora si scrivono i loghi e la testata resta com'e':
         * l'impronta non tornava prima e non torna dopo, come adesso. Solo se
         * la copia e' intera e la testata si legge. */
        if (imp.descrizione && /^testata v/.test(imp.descrizione)) {
          ricetta = null;
          return "";
        }
        return `l'impronta dell'immagine boot non e' una che so rifare (${imp.descrizione}): non la tocco`;
      },
      /* Dopo: la testata con l'impronta nuova, sui dati come sono adesso. */
      testata: (copia, pezzi) => {
        /* L'impronta era gia' vecchia: la testata non si tocca. */
        if (!ricetta) return null;
        const nuova = Buffer.from(copia.subarray(0, Math.ceil(forma.fine / 512) * 512));
        for (const p of pezzi) p.dati.copy(nuova, p.blocco * 512);
        const imp = impronteDellImmagine(nuova, ricetta);
        /* Valida era sulla copia (`controlla`): qui i dati sono gia' i nuovi. */
        if (!imp.nuova || !imp.serve) return null;
        /* L'impronta sta a 576 byte: nel secondo blocco della testata. Si
         * riscrivono i primi due, interi. */
        const blocchi = Buffer.from(copia.subarray(0, 1024));
        imp.nuova.copy(blocchi, 576);
        return blocchi;
      },
    };
  }

  /* Il logo in un posto (`resource`, o le risorse dentro `boot`). */
  async _ilLogoNelPosto({ indirizzo, luogo, cosa, soloConLaCopia, timbro, giro }) {
    const { P, voci } = luogo;
    const loghi = voci.filter((v) => /^logo[^/]*\.bmp$/i.test(v.nome));
    if (!loghi.length) throw perUtente(`In ${luogo.nome} non trovo nessun logo.`);
    const fine = Math.max(luogo.fine || 0, ...voci.map((v) => v.blocco + Math.ceil(v.byte / 512)));
    const copia = await this._laCopiaDelLogo(indirizzo, P, voci, fine, {
      soloConLaCopia,
      nome: luogo.nome,
      leggiVoci: luogo.leggiVoci,
    });
    /* Senza copia (e chi chiede non la vuole fare) il logo non e' mai stato
     * cambiato da qui: niente da fare. */
    if (!copia) return { fatto: false, senzaCopia: true, giro };
    const problema = luogo.controlla?.(copia);
    if (problema) return { fatto: false, perche: problema, giro };
    const originali = new Map(
      loghi.map((v) => [v.nome, copia.subarray(v.blocco * 512, v.blocco * 512 + v.byte)]),
    );
    const piani = timbro
      ? {
          diritto: pianoDelLogo(voci, originali, timbro, { giro, capovolto: false }),
          capovolto: pianoDelLogo(voci, originali, timbro, { giro, capovolto: true }),
        }
      : null;

    /* Com'e' adesso: SONOFF, GdAHome diritto, GdAHome capovolto. */
    const adesso = await this._comEIlLogo(indirizzo, P, loghi, copia, piani);
    /* Rimettere SONOFF dalla copia si puo' sempre: la copia e' della stessa
     * partizione (la tabella torna). Tutto il resto solo su un logo che si
     * riconosce. */
    if (adesso === "altro" && cosa !== "sonoff")
      throw perUtente(
        `Il logo in ${luogo.nome} non e' ne' quello di SONOFF della copia ne' il nostro: non lo tocco.`,
      );
    let voluto;
    if (cosa === "sonoff") voluto = "sonoff";
    else if (cosa === "gira") voluto = adesso === "diritto" ? "capovolto" : "diritto";
    else voluto = adesso === "capovolto" ? "capovolto" : "diritto";
    if (voluto === adesso) return { fatto: true, logo: adesso, giro, gia: true };

    /* Nessun logo che si sappia riempire: lo si dice, invece di dire «fatto». */
    if (voluto !== "sonoff" && !piani[voluto].scrivere.length)
      throw perUtente(
        `Nessun logo di questo pannello si sa riempire (${piani[voluto].saltati
          .map((x) => `${x.nome}: ${x.perche}`)
          .join("; ")}): non tocco niente.`,
      );
    const pezzi =
      voluto === "sonoff"
        ? loghi.map((v) => ({ ...v, dati: originali.get(v.nome) }))
        : piani[voluto].scrivere.map((p) => ({
            ...voci.find((v) => v.nome === p.nome),
            dati: p.dati,
          }));
    /* Tutto o niente: se un pezzo non va, quelli gia' scritti tornano come
     * nella copia, testata compresa. */
    const scritti = [];
    try {
      for (const pezzo of pezzi) {
        await this._scriviIlPezzo(indirizzo, P, voci, copia, pezzo, fine);
        scritti.push(pezzo);
      }
      const testata = luogo.testata?.(copia, pezzi);
      if (testata) {
        const { ok, perche } = await this._scriviBlocchi(indirizzo, P, 0, testata);
        if (!ok) throw perUtente(`la testata di ${luogo.nome} non si rilegge uguale (${perche})`);
      }
    } catch (e) {
      for (const pezzo of scritti) {
        const blocchi = Math.ceil(pezzo.byte / 512);
        await this._scriviBlocchi(
          indirizzo,
          P,
          pezzo.blocco,
          Buffer.from(copia.subarray(pezzo.blocco * 512, (pezzo.blocco + blocchi) * 512)),
        ).catch(() => null);
      }
      if (luogo.testata)
        await this._scriviBlocchi(indirizzo, P, 0, Buffer.from(copia.subarray(0, 1024))).catch(
          () => null,
        );
      throw e;
    }
    return {
      fatto: true,
      logo: voluto,
      giro,
      scritti: pezzi.map((p) => p.nome),
      saltati: voluto === "sonoff" ? [] : piani[voluto].saltati,
    };
  }

  /* La copia della partizione del logo, fino a `fine` blocchi: dall'add-on se
   * c'e', se no dal pannello, se no la si fa adesso. Una copia che non ha la
   * stessa tabella della partizione di adesso non vale. */
  async _laCopiaDelLogo(
    indirizzo,
    P,
    voci,
    fine,
    { soloConLaCopia = false, nome = "resource", leggiVoci = tabellaRsce } = {},
  ) {
    const seriale =
      String(await this.adb.getprop(indirizzo, "ro.serialno").catch(() => ""))
        .trim()
        .replace(/[^A-Za-z0-9_-]/g, "") || String(indirizzo).replace(/[^0-9.]/g, "");
    const cartella = join(this.copie, "logo-dell-accensione");
    const locale = join(cartella, `${nome}-${seriale}.img`);
    const sulPannello = `/data/local/gdahome/${nome}-originale.img`;
    const uguale = (buf) => {
      const sue = buf && buf.length >= fine * 512 ? leggiVoci(buf) : null;
      return (
        sue &&
        sue.length === voci.length &&
        sue.every(
          (v, i) =>
            v.nome === voci[i].nome && v.blocco === voci[i].blocco && v.byte === voci[i].byte,
        )
      );
    };
    if (existsSync(locale)) {
      const buf = readFileSync(locale);
      if (!uguale(buf))
        throw perUtente(
          "La copia del logo non corrisponde piu' alla partizione del pannello: non tocco niente.",
        );
      return buf.subarray(0, fine * 512);
    }
    mkdirSync(cartella, { recursive: true });
    const daPrendere = join(cartella, `.${nome}-${seriale}.in-arrivo`);
    const ce = await this.adb
      .shell(indirizzo, `ls ${sulPannello} 2>/dev/null`, { root: true })
      .catch(() => "");
    if (!String(ce).includes(`${nome}-originale`)) {
      if (soloConLaCopia) return null;
      await this.adb.shell(
        indirizzo,
        `mkdir -p /data/local/gdahome && dd if=${P} of=${sulPannello} bs=512 count=${fine} 2>/dev/null && chmod 644 ${sulPannello} && sync`,
        { root: true, attesa: 60_000 },
      );
    }
    const suo = String(
      await this.adb.shell(indirizzo, `md5sum ${sulPannello}`, { root: true, attesa: 30_000 }),
    )
      .trim()
      .split(/\s+/)[0];
    /* `adb pull` sul pannello non e' root, e la cartella della copia si':
     * passa da `/data/local/tmp`, che adb sa leggere, e da li' se ne va. A
     * pezzi da 4 MB, ognuno con la sua impronta e tre prove: sul Salone la
     * copia di boot (24 MB) si interrompeva sul Wi-Fi al 97%. */
    const ponte = `/data/local/tmp/gda-${nome}.parte`;
    const PEZZO = 8192;
    const pezzi = [];
    try {
      for (let da = 0; da < fine; da += PEZZO) {
        const quanti = Math.min(PEZZO, fine - da);
        await this.adb.shell(
          indirizzo,
          `dd if=${sulPannello} of=${ponte} bs=512 skip=${da} count=${quanti} 2>/dev/null && chmod 644 ${ponte}`,
          { root: true, attesa: 60_000 },
        );
        const atteso = String(
          await this.adb.shell(indirizzo, `md5sum ${ponte}`, { root: true, attesa: 30_000 }),
        )
          .trim()
          .split(/\s+/)[0];
        let arrivato = null;
        let ultimo = null;
        for (let prova = 0; prova < 3 && !arrivato; prova += 1) {
          try {
            await this.adb.pull(indirizzo, ponte, daPrendere);
            const letto = readFileSync(daPrendere);
            if (md5(letto) === atteso) arrivato = letto;
            else ultimo = new Error("un pezzo e' arrivato diverso");
          } catch (e) {
            ultimo = e;
          }
        }
        if (!arrivato)
          throw perUtente(
            `La copia di ${nome} non arriva dal pannello (${String(ultimo?.message || ultimo).split("\n")[0]}): non tocco niente.`,
          );
        pezzi.push(arrivato);
      }
    } finally {
      await this.adb.shell(indirizzo, `rm -f ${ponte}`, { root: true }).catch(() => {});
      rmSync(daPrendere, { force: true });
    }
    const buf = Buffer.concat(pezzi);
    if (md5(buf) !== suo || !uguale(buf)) {
      rmSync(daPrendere, { force: true });
      throw perUtente(
        "La copia della partizione del logo non e' arrivata intera: non tocco niente.",
      );
    }
    writeFileSync(locale, buf);
    rmSync(daPrendere, { force: true });
    return buf.subarray(0, fine * 512);
  }

  /* Com'e' il logo sul pannello adesso: «sonoff» (come la copia), «diritto»
   * o «capovolto» (il nostro), «altro» se non e' nessuno dei tre. */
  async _comEIlLogo(indirizzo, P, loghi, copia, piani) {
    await this.adb
      .shell(indirizzo, "sync; echo 3 > /proc/sys/vm/drop_caches", { root: true })
      .catch(() => {});
    const impronte = [];
    for (const v of loghi) {
      const detto = await this.adb.shell(
        indirizzo,
        `dd if=${P} bs=512 skip=${v.blocco} count=${Math.ceil(v.byte / 512)} 2>/dev/null | md5sum`,
        { root: true, attesa: 30_000 },
      );
      impronte.push(String(detto).trim().split(/\s+/)[0]);
    }
    /* Si confronta a blocchi interi: la coda dell'ultimo blocco e' quella
     * della copia, in tutti e tre i casi. */
    const daCopia = (v) =>
      copia.subarray(v.blocco * 512, (v.blocco + Math.ceil(v.byte / 512)) * 512);
    const aBlocchi = (v, dati) => {
      const intero = Buffer.from(daCopia(v));
      if (dati) dati.copy(intero);
      return md5(intero);
    };
    const tutti = (dati) => loghi.every((v, i) => impronte[i] === aBlocchi(v, dati(v)));
    if (tutti(() => null)) return "sonoff";
    for (const nome of ["diritto", "capovolto"]) {
      if (!piani) break;
      const suoi = new Map(piani[nome].scrivere.map((p) => [p.nome, p.dati]));
      if (tutti((v) => suoi.get(v.nome) || null)) return nome;
    }
    return "altro";
  }

  /* Un pezzo al suo posto, a blocchi interi: i dati nuovi e, nella coda
   * dell'ultimo blocco, quello che c'era. Poi la riga della tabella, se porta
   * un'impronta. Ogni scrittura si rilegge dal disco; se non torna, si rimette
   * l'originale e ci si ferma. */
  async _scriviIlPezzo(indirizzo, P, voci, copia, pezzo, fine) {
    const blocchi = Math.ceil(pezzo.byte / 512);
    if (pezzo.dati.length !== pezzo.byte)
      throw perUtente(`${pezzo.nome}: misura sbagliata, non scrivo.`);
    const testa = Math.max(...voci.map((v) => v.posto ?? 0)) + 1;
    const dentro = (a, n) =>
      a >= testa &&
      a + n <= fine &&
      voci.every(
        (v) =>
          v.nome === pezzo.nome || a + n <= v.blocco || a >= v.blocco + Math.ceil(v.byte / 512),
      );
    if (!dentro(pezzo.blocco, blocchi))
      throw perUtente(`${pezzo.nome}: il posto si sovrappone ad altro, non scrivo.`);
    const intero = Buffer.from(copia.subarray(pezzo.blocco * 512, (pezzo.blocco + blocchi) * 512));
    pezzo.dati.copy(intero);
    const scritture = [
      {
        blocco: pezzo.blocco,
        dati: intero,
        prima: copia.subarray(pezzo.blocco * 512, (pezzo.blocco + blocchi) * 512),
      },
    ];
    if (pezzo.hashSize && Number.isInteger(pezzo.posto) && pezzo.posto > 0 && pezzo.posto < testa) {
      const riga = copia.subarray(pezzo.posto * 512, pezzo.posto * 512 + 512);
      const nuova = bloccoDellaVoce(riga, pezzo, pezzo.dati);
      if (nuova) scritture.push({ blocco: pezzo.posto, dati: nuova, prima: riga });
    }
    for (const s of scritture) {
      const { ok, perche, riletto } = await this._scriviBlocchi(indirizzo, P, s.blocco, s.dati);
      if (!ok) {
        /* Se il disco non e' cambiato non c'e' niente da rimettere. */
        if (riletto === md5(Buffer.from(s.prima)))
          throw perUtente(
            `${pezzo.nome}: la scrittura non e' andata (${perche}). Il disco non e' cambiato; non ho continuato.`,
          );
        const rimesso = await this._scriviBlocchi(indirizzo, P, s.blocco, Buffer.from(s.prima))
          .then((r) => r.ok)
          .catch(() => false);
        throw perUtente(
          `${pezzo.nome}: la scrittura non si rilegge uguale (${perche}). ${
            rimesso
              ? "Ho rimesso l'originale"
              : "L'originale non si rilegge uguale neanche lui: la copia e' al sicuro nell'add-on"
          }; non ho continuato.`,
        );
      }
    }
  }

  /* Come `dd` sa scrivere a meta' della partizione senza toccare il resto.
   * «conv»: conosce `conv=notrunc`. «apri»: non lo conosce (il toybox del
   * Salone dice «conv option disabled»), e si scrive sulla sua uscita aperta
   * in lettura e scrittura (`1<>`), che non tronca niente; prima pero' lo si
   * prova su un file usa e getta, e si controlla che il pezzo sia finito al
   * posto giusto e il resto sia rimasto com'era. "" se nessuno dei due va: e
   * allora non si scrive. Una volta per pannello. */
  async _comeScriveDd(indirizzo) {
    this._modiDiDd ??= new Map();
    if (this._modiDiDd.has(indirizzo)) return this._modiDiDd.get(indirizzo);
    const root = (riga) =>
      this.adb.shell(indirizzo, riga, { root: true, attesa: 30_000 }).then(String);
    let modo = "";
    const conv = await root(
      'dd if=/dev/zero of=/dev/null bs=512 count=1 conv=notrunc 2>&1; echo "uscita=$?"',
    ).catch(() => "");
    if (/uscita=0\b/.test(conv) && !/disabled|unknown|invalid|bad/i.test(conv)) modo = "conv";
    else {
      const f = "/data/local/tmp/gda-prova-dd.bin";
      const pezzo = "GdAHome-prova-dd";
      const atteso = Buffer.alloc(8 * 512);
      atteso.write(pezzo, 3 * 512, "latin1");
      const detto = await root(
        `dd if=/dev/zero of=${f} bs=512 count=8 2>/dev/null; printf '${pezzo}' > ${f}.p; dd if=${f}.p bs=512 seek=3 count=1 2>/dev/null 1<>${f}; md5sum ${f}; rm -f ${f} ${f}.p`,
      ).catch(() => "");
      if (String(detto).trim().split(/\s+/)[0] === md5(atteso)) modo = "apri";
    }
    this._modiDiDd.set(indirizzo, modo);
    return modo;
  }

  /* `dati` (blocchi interi) dal blocco `blocco` in poi, e la rilettura dal
   * disco, con la cache svuotata. Torna `{ ok, perche }`: quando la rilettura
   * non torna, `perche` dice cosa ha visto — il pezzo arrivato diverso, cosa
   * ha risposto `dd`, se la partizione e' in sola lettura, cosa dice il
   * kernel — perche' «non si rilegge uguale» da solo non dice dove guardare.
   *
   * Una partizione segnata in sola lettura (`blockdev --getro` = 1) si apre
   * per la scrittura e poi si richiude com'era. */
  async _scriviBlocchi(indirizzo, P, blocco, dati) {
    const n = dati.length / 512;
    const locale = join(mkdtempSync(join(tmpdir(), "gda-logo-")), "pezzo.bin");
    writeFileSync(locale, dati);
    const remoto = "/data/local/tmp/gda-logo.bin";
    const voluto = md5(dati);
    const prima = (testo) =>
      String(testo ?? "")
        .trim()
        .split(/\s+/)[0];
    const root = (riga, attesa = 30_000) =>
      this.adb.shell(indirizzo, riga, { root: true, attesa }).then(String);
    let chiusa = false;
    try {
      let arrivato = "";
      for (let prova = 0; prova < 2 && arrivato !== voluto; prova += 1) {
        await this.adb.push(indirizzo, locale, remoto);
        arrivato = prima(await root(`md5sum ${remoto}`));
      }
      if (arrivato !== voluto)
        return { ok: false, perche: "il pezzo arriva sul pannello diverso da come parte" };
      const modo = await this._comeScriveDd(indirizzo);
      if (!modo)
        return {
          ok: false,
          perche:
            "dd sul pannello non sa scrivere a meta' di un file senza troncarlo (niente conv=notrunc, e la prova con <> non torna): non scrivo",
        };
      chiusa = prima(await root(`blockdev --getro ${P} 2>/dev/null`).catch(() => "")) === "1";
      if (chiusa) await root(`blockdev --setrw ${P}`).catch(() => "");
      const errori = "/data/local/tmp/gda-dd.txt";
      const detto = await root(
        modo === "conv"
          ? `dd if=${remoto} of=${P} bs=512 seek=${blocco} count=${n} conv=notrunc 2>&1; echo "uscita=$?"; sync; echo 3 > /proc/sys/vm/drop_caches`
          : `dd if=${remoto} bs=512 seek=${blocco} count=${n} 2>${errori} 1<>${P}; echo "uscita=$?"; cat ${errori}; rm -f ${errori}; sync; echo 3 > /proc/sys/vm/drop_caches`,
        60_000,
      );
      const riletto = prima(
        await root(`dd if=${P} bs=512 skip=${blocco} count=${n} 2>/dev/null | md5sum`),
      );
      if (riletto === voluto) return { ok: true, perche: "" };
      const kernel = await root(
        "dmesg 2>/dev/null | grep -v 'avc:' | grep -iE 'mmc|write.?prot|i/o error|blk_update|read-only' | tail -n 3",
      ).catch(() => "");
      const dd = detto
        .split("\n")
        .map((r) => r.trim())
        .filter(Boolean)
        .join(" / ");
      const parti = [
        riletto === md5(Buffer.alloc(0)) ? "la rilettura e' vuota" : "la rilettura e' diversa",
        modo === "apri" ? "scritto con <> (dd senza conv)" : "",
        `dd: ${dd || "niente"}`,
        chiusa ? "la partizione era in sola lettura (aperta per la scrittura)" : "",
        String(kernel).trim() ? `kernel: ${String(kernel).trim().split("\n").join(" / ")}` : "",
      ].filter(Boolean);
      return { ok: false, perche: parti.join("; "), riletto };
    } finally {
      if (chiusa) await root(`blockdev --setro ${P}`).catch(() => "");
      rmSync(dirname(locale), { recursive: true, force: true });
    }
  }

  /* Le versioni dei pezzi che l'add-on ha con se', scritte dalla CI accanto
   * agli APK (`versioni.json`): { os: {codice, nome}, muro: {codice, nome} }.
   * Null se il file non c'e' (un add-on costruito a mano). */
  versioniDeiPezzi() {
    try {
      const v = JSON.parse(readFileSync(this._pezzo("versioni.json"), "utf8"));
      return { os: v["com.gdahome.os"] || null, muro: v[this.muroPackage] || null };
    } catch (_e) {
      return null;
    }
  }

  /* Le versioni installate sul pannello, da `dumpsys package`. Un pezzo che
   * non c'e' torna null. */
  async versioniSulPannello(indirizzo) {
    const leggi = async (pkg) => {
      const detto = await this.adb
        .shell(indirizzo, `dumpsys package ${pkg} | grep -m2 -E 'versionCode=|versionName='`, {
          root: false,
        })
        .catch(() => "");
      const codice = Number((/versionCode=(\d+)/.exec(detto) || [])[1]);
      const nome = (/versionName=(\S+)/.exec(detto) || [])[1] || "";
      return Number.isFinite(codice) && codice > 0 ? { codice, nome } : null;
    };
    return { os: await leggi("com.gdahome.os"), muro: await leggi(this.muroPackage) };
  }

  /* Cosa c'e' da aggiornare: ogni pezzo dell'add-on piu' nuovo di quello sul
   * pannello (o che sul pannello manca). Mai indietro: un numero piu' basso
   * non si installa. */
  daAggiornare(sulPannello, pezzi = this.versioniDeiPezzi()) {
    if (!pezzi) return [];
    const quali = [];
    for (const chi of ["muro", "os"]) {
      const nuovo = pezzi[chi];
      const ce = sulPannello?.[chi];
      if (nuovo && (!ce || nuovo.codice > ce.codice)) quali.push(chi);
    }
    return quali;
  }

  /* Aggiorna quello che e' indietro, installando sopra: la firma e' la
   * stessa, quindi restano dati, abbinamento e impostazioni. Prima l'app,
   * poi GdAHome OS, che la riapre da solo. Poi il ritocco (`scriptDelRitocco`:
   * quello che un'installazione di prima aveva lasciato di Sonoff), e se il
   * pannello non e' mai entrato nella casa (`abbina`) lo si riabbina: nuovo
   * foglietto, GdAHome Muro riaperto, e si guarda che entri davvero.
   * Passi: 0 app, 1 GdAHome OS, 2 ritocco, 3 abbinamento. */
  async aggiorna({ indirizzo, avanti = () => {}, abbina = null, percorso = "completo" }) {
    try {
      const chiuso = await this._nonSiCollega(indirizzo);
      if (chiuso) return { errore: chiuso };
      await this._svegliaLaRete(indirizzo);
      const prima = await this.versioniSulPannello(indirizzo);
      const quali = this.daAggiornare(prima);
      /* Ogni passo con la sua barra: «App GdAHome Muro» ferma su un cerchio
       * che gira per minuti non diceva se andava avanti. */
      const fase = (passo) => (testo, percento) => avanti({ passo, dettaglio: testo, percento });
      avanti({ passo: 0 });
      const muroApk = await this._muroPerIlPannello(indirizzo);
      if (quali.includes("muro") && this._ceIlPezzo(muroApk)) {
        await this._installaConLaBarra(indirizzo, muroApk, {
          nome: "l'app GdAHome Muro",
          permessi: true,
          dice: fase(0),
        });
        for (const r of [
          `dumpsys deviceidle whitelist +${this.muroPackage}`,
          `appops set ${this.muroPackage} RUN_IN_BACKGROUND allow`,
          /* La luminosita' dal menu del pannello (`IlPannello.kt`). */
          `appops set ${this.muroPackage} WRITE_SETTINGS allow`,
        ])
          await this.adb.shell(indirizzo, r, { root: true }).catch(() => {});
      } else fase(0)("Gia' all'ultima versione", 100);
      avanti({ passo: 1 });
      if (quali.includes("os") && this._ceIlPezzo("GdAHome-OS.apk"))
        await this._installaConLaBarra(indirizzo, "GdAHome-OS.apk", {
          nome: "GdAHome OS",
          dice: fase(1),
        });
      else fase(1)("Gia' all'ultima versione", 100);
      /* E la WebView, a ogni aggiornamento: se quella del pannello e' vecchia
       * e c'e' quella da mettere (nella cartella condivisa), la si mette. */
      const webview = await this._aggiornaLaWebview(indirizzo, {
        root: percorso !== "leggero",
      }).catch(() => "");
      if (webview) fase(1)(webview, 100);

      /* Il ritocco e' del sistema: su un pannello leggero non c'e' niente da
       * ritoccare, e senza root non si potrebbe. Li' si rimettono le sue
       * impostazioni (home, schermo acceso), che un utente puo' aver cambiato. */
      /* E GdAHome davanti: sullo Shelly, se il suo software si e' ripreso lo
       * schermo, «Aggiorna il software» riporta GdAHome senza riavviare. */
      const ritocco =
        percorso === "leggero"
          ? await this._impostazioniLeggere(indirizzo)
              .then(() =>
                this.adb
                  .shell(indirizzo, "am start -n com.gdahome.os/.ui.AvvioActivity", { root: false })
                  .catch(() => {}),
              )
              .then(() => ({ fatto: true, tolte: [] }))
          : await this._colTempo(fase(2), "Tolgo quello che resta di Sonoff…", 30_000, () =>
              this._ritocca(indirizzo),
            );
      fase(2)(
        ritocco.fatto
          ? `Fatto${ritocco.tolte?.length ? `: tolte ${ritocco.tolte.length} cose di Sonoff` : ""}`
          : "Non riuscita: si riprova al prossimo giro",
        100,
      );

      let abbinato = null;
      let avviso = "";
      let dispositivo = "";
      let abbinatoIl = 0;
      if (abbina) {
        const fase = (testo, percento) => avanti({ passo: 3, dettaglio: testo, percento });
        const abb = await this._abbina(
          indirizzo,
          {
            nome: abbina.nome,
            utente: abbina.utente,
            planciaId: abbina.planciaId,
            sostituisce: abbina.dispositivo || "",
            viaApp: percorso === "leggero",
          },
          fase,
        );
        if (abb.errore) {
          abbinato = false;
          avviso = abb.errore;
        } else {
          dispositivo = abb.dispositivo;
          abbinatoIl = abb.dal;
          /* GdAHome Muro e' gia' aperto: lo si riapre, cosi' legge il foglietto. */
          await this._riapriIlMuro(indirizzo);
          if (percorso === "leggero")
            await this.adb
              .shell(indirizzo, "am start -n com.gdahome.os/.ui.AvvioActivity", { root: false })
              .catch(() => {});
          const entrato = await this._controllaLAbbinamento(indirizzo, {
            dispositivo: abb.dispositivo,
            dal: abb.dal,
            ...this.attesaDellAbbinamento,
            dice: fase,
          });
          abbinato = entrato.abbinato;
          avviso = entrato.abbinato ? "" : entrato.errore;
        }
      }

      const dopo = await this.versioniSulPannello(indirizzo);
      await this.adb.stacca(indirizzo);
      return {
        app: dopo.muro?.nome || "",
        os: dopo.os?.nome || "",
        versioni: dopo,
        aggiornati: quali,
        ritocco: ritocco.fatto ? RITOCCO : 0,
        tolte: ritocco.tolte || [],
        ...(abbina ? { abbinato, dispositivo, abbinatoIl } : {}),
        ...(avviso ? { avviso } : {}),
      };
    } catch (errore) {
      return { errore: scusa(errore) };
    }
  }

  /* Installa un pezzo con la sua barra vera. Prima lo copia sul pannello —
   * e intanto guarda quanti byte sono arrivati, cosi' la barra dice MB,
   * velocita' e quanto manca, non un tempo inventato — poi lo installa da li'
   * con `pm install`. `adb install` faceva tutto in un colpo e non diceva
   * niente fino alla fine: su un pannello lento, minuti di cerchio che gira. */
  async _installaConLaBarra(indirizzo, pezzo, { nome, permessi = false, dice = () => {} }) {
    const remoto = `/data/local/tmp/gda-${pezzo}`;
    await this._copiaSulPannello(indirizzo, this._pezzo(pezzo), remoto, nome, dice);
    return this._installaDaQui(indirizzo, remoto, { nome, permessi, dice });
  }

  /* Un file dell'add-on sul pannello, per la strada che va, con una regola
   * sola per tutte le strade: **finche' la copia avanza si va avanti, e una
   * copia fermata a meta' riprende da dove era arrivata**.
   *
   * «Copio l'app GdAHome Muro: 1 MB di 26 MB · 0,0 MB/s via adb · mancano
   * ~226 min»: su un Wi-Fi cosi' nessun tempo fisso va bene. Dieci minuti
   * (il limite di `adb push`) tagliavano una copia viva, e ogni nuovo
   * tentativo ricominciava da zero: 26 MB a 0,02 MB/s non potevano arrivare
   * mai. Adesso:
   *  - quello che e' gia' sul pannello resta (un cartellino accanto al file,
   *    `<file>.di`, dice di quale pezzo e'): anche il prossimo «Aggiorna», o
   *    il prossimo giro, manda solo quello che manca;
   *  - prima la strada diretta (rete, non adb), poi `adb exec-in` che accoda:
   *    tutte e due riprendono dal byte dove si era arrivati;
   *  - una copia e' «ferma» quando la misura sul pannello non cresce per
   *    `copiaFerma`; allora si chiude, ci si ricollega e si riprende. Si
   *    lascia una strada dopo due tentativi di fila senza un byte in piu';
   *  - alla fine l'impronta (md5) del file sul pannello deve essere quella
   *    del pezzo: una ripresa storta non arriva a `pm install`.
   * Con un adb che non sa accodare (le prove vecchie) si fa come prima:
   * diretta, poi `adb push` col suo guardiano. */
  async _copiaSulPannello(indirizzo, locale, remoto, nome, dice = () => {}) {
    const misura = statSync(locale).size || 1;
    const partito = Date.now();
    dice(`Copio ${nome} sul pannello (${mostraByte(misura)})…`, 0);
    const riprende = typeof this.adb.appendi === "function";
    /* `fino`: il tetto di tutta la copia. Passato quello ci si ferma, ma
     * quello che e' arrivato resta per la volta dopo. */
    const stato = { riprende, da: 0, md5: "", fino: partito + this.copiaAlMassimo };
    if (riprende) await this._quantoCeGia(indirizzo, locale, remoto, misura, nome, dice, stato);
    if (riprende && stato.da < misura) await this._cePosto(indirizzo, remoto, misura, nome, stato);
    if (stato.da < misura) {
      const arrivata =
        (await this._mandaDiretto(indirizzo, locale, remoto, misura, nome, dice, partito, stato)) ||
        (riprende &&
          (await this._mandaInCoda(indirizzo, locale, remoto, misura, nome, dice, stato)));
      if (!arrivata) {
        /* Una copia che si ferma sempre allo stesso byte, anche dopo un
         * riavvio, non e' la rete: e' il pannello pieno. */
        if (riprende) await this._cePosto(indirizzo, remoto, misura, nome, stato, { dopo: true });
        const quanto = `arrivati ${mostraByte(stato.da)} di ${mostraByte(misura)}`;
        if (riprende && Date.now() >= stato.fino)
          throw perUtente(
            `La copia di ${nome} verso il pannello non e' finita in ${Math.max(1, Math.round(this.copiaAlMassimo / 60_000))} minuti (${quanto}): la sua rete e' troppo lenta. Quello che e' arrivato resta sul pannello: il prossimo Aggiorna riprende da li'.`,
          );
        /* `adb push` ricomincia da zero e cancella quello che c'e': solo se
         * per le strade che riprendono non e' passato nemmeno un byte, o se
         * si sono fermate a un passo dalla fine. Li' la rete ha gia' portato
         * quasi tutto, e ricominciare costa poco: e' la coda che non arriva
         * («arrivati 24 MB di 24 MB»), e `adb push` i byte li conta. */
        const quasi = stato.da >= misura * 0.9;
        if (riprende && stato.da > 0 && !quasi)
          throw perUtente(
            `La copia di ${nome} verso il pannello si ferma (${quanto}): la sua rete non regge. Riavvialo (⋯ › Riavvia) e poi premi Aggiorna: riprende da dove e' arrivata.`,
          );
        if (quasi)
          dice(
            `La copia di ${nome} si e' fermata a un passo dalla fine: la rifaccio intera con adb push…`,
            0,
          );
        await this._spingiConAdb(
          indirizzo,
          locale,
          remoto,
          misura,
          nome,
          dice,
          quasi ? Date.now() : partito,
        );
      }
    }
    if (riprende) await this._controllaLImpronta(indirizzo, remoto, nome, stato);
  }

  /* Quanti byte ha il file sul pannello: un numero (0 se non c'e'), o `null`
   * se il pannello non ha risposto — che non vuol dire «zero». */
  async _misuraSulPannello(indirizzo, remoto) {
    try {
      const detto = await this.adb.shell(indirizzo, `stat -c %s ${remoto} 2>/dev/null`, {
        root: false,
        attesa: 10_000,
      });
      const n = Number(String(detto).trim() || 0);
      return Number.isFinite(n) ? n : 0;
    } catch (_e) {
      return null;
    }
  }

  /* Cosa c'e' gia' sul pannello di questo pezzo: se il cartellino porta la
   * sua impronta, si riprende da li'; se no si butta e si ricomincia. */
  async _quantoCeGia(indirizzo, locale, remoto, misura, nome, dice, stato) {
    stato.md5 = (await impronta(locale)).md5;
    const detto = String(
      await this.adb
        .shell(indirizzo, `cat ${remoto}.di 2>/dev/null; echo; stat -c %s ${remoto} 2>/dev/null`, {
          root: false,
          attesa: 15_000,
        })
        .catch(() => ""),
    )
      .split("\n")
      .map((r) => r.trim());
    const ce = Number(detto.filter(Boolean).pop());
    if (detto[0] === stato.md5 && Number.isFinite(ce) && ce > 0 && ce <= misura) {
      stato.da = ce;
      if (ce < misura)
        dice(
          `${nome}: sul pannello ce n'e' gia' ${mostraByte(ce)} di ${mostraByte(misura)}, riprendo da li'…`,
          Math.round((ce / misura) * 85),
        );
      return;
    }
    await this.adb
      .shell(indirizzo, `rm -f ${remoto} ${remoto}.di; echo ${stato.md5} > ${remoto}.di`, {
        root: false,
        attesa: 15_000,
      })
      .catch(() => {});
  }

  /* C'e' posto sul pannello per il resto della copia? Lo dice `df`, che sa
   * rispondere anche a un adb senza root. Se non c'e', prima si tolgono gli
   * avanzi nostri (copie di altri pezzi rimaste a meta', pezzi di prove
   * vecchie), poi si rimisura; se ancora non basta lo si dice com'e'.
   *
   * «Installazione: la copia di GdAHome OS si era fermata a 3 MB: riprendo da
   * li'…», e cosi' fino all'errore, anche dopo un riavvio, mentre l'app da
   * 24 MB era appena passata a 2 MB/s: una copia che si ferma sempre allo
   * stesso byte e' un pannello pieno, e l'add-on diceva «la sua rete non
   * regge». Un `df` che non risponde non ferma niente: si va avanti come
   * prima. `dopo`: la copia si e' gia' fermata, e si guarda perche'. */
  async _cePosto(indirizzo, remoto, misura, nome, stato, { dopo = false } = {}) {
    const serve = misura - stato.da;
    const basta = (liberi) => liberi == null || liberi >= serve + (dopo ? 0 : 1024 ** 2);
    let liberi = await this._liberiSulPannello(indirizzo, { root: false });
    if (basta(liberi)) return;
    const suo = remoto.split("/").pop();
    await this.adb
      .shell(
        indirizzo,
        `cd /data/local/tmp 2>/dev/null || exit 0; for f in gda-*.apk gda-*.apk.di gda-*.parte gda-rete.bin; do case "$f" in ${suo}|${suo}.di) ;; *) [ -e "$f" ] && rm -f "$f" ;; esac; done; rm -rf gdahome-copia 2>/dev/null; true`,
        { root: false, attesa: 15_000 },
      )
      .catch(() => {});
    liberi = await this._liberiSulPannello(indirizzo, { root: false });
    if (basta(liberi)) return;
    throw perUtente(
      `Sul pannello non c'e' piu' posto: per ${nome} servono ancora ${mostraByte(serve)}, ${liberi > 0 ? `e ne restano liberi ${mostraByte(liberi)}` : "e non ne resta libero niente"}. Fai posto sul pannello (app, foto o file che non servono) e riprova: la copia riprende da dove e' arrivata.`,
    );
  }

  /* La riga della barra di una copia: quanto, a che velocita' (di questo
   * tentativo), per che strada, quanto manca. */
  _dettoDellaCopia(nome, byte, misura, daQuando, daDove, strada) {
    const secondi = Math.max(1, (Date.now() - daQuando) / 1000);
    const alSecondo = Math.max(0, byte - daDove) / secondi;
    const minuti = alSecondo > 0 ? Math.ceil((misura - byte) / alSecondo / 60) : 0;
    return `Copio ${nome}: ${mostraByte(byte)} di ${mostraByte(misura)} · ${(alSecondo / 1024 ** 2)
      .toFixed(1)
      .replace(".", ",")} MB/s ${strada}${minuti > 0 ? ` · mancano ~${minuti} min` : ""}`;
  }

  /* Un tentativo di copia per una strada che riprende, seguito dalla misura
   * del file **sul pannello**: e' quella che dice se la copia e' viva, non
   * quanti byte l'add-on ha consegnato alla rete (che li tiene in memoria, e
   * su un Wi-Fi lento sono minuti di differenza). Una lettura che non riesce
   * non e' «zero» e non e' «fermo»: e' il tempo che passa senza un byte in
   * piu' (`copiaFerma`) a dire che la copia non va. Anche dopo che chi manda
   * ha finito si aspetta: la coda e' ancora in viaggio.
   *
   * `manda({ da, attesa, segnale })` fa partire l'invio. Torna
   * { arrivata, fermo, rotto } e lascia in `stato.da` quanto c'e'. */
  async _tentativo(indirizzo, remoto, misura, nome, dice, stato, strada, manda) {
    const da = stato.da;
    const partito = Date.now();
    const ferma = new AbortController();
    let finito = false;
    let rotto = null;
    let esito = null;
    const invio = Promise.resolve()
      .then(() =>
        manda({ da, attesa: Math.max(1_000, stato.fino - Date.now()), segnale: ferma.signal }),
      )
      .then(
        (e) => {
          esito = e;
        },
        (errore) => {
          rotto = errore;
        },
      )
      .finally(() => {
        finito = true;
      });
    let visti = da;
    let dal = Date.now();
    let fermo = false;
    let chiusoPrima = false;
    for (;;) {
      await dorme(finito ? this.passoDellaBarra / 2 : this.passoDellaBarra);
      const byte = await this._misuraSulPannello(indirizzo, remoto);
      if (byte != null && byte > visti) {
        visti = Math.min(byte, misura);
        dal = Date.now();
        dice(
          this._dettoDellaCopia(nome, visti, misura, partito, da, strada),
          Math.round((visti / misura) * 85),
        );
      }
      if (visti >= misura || rotto) break;
      /* Mandato tutto, e la coda sul pannello non cresce piu': si chiude il
       * collegamento (c'e' chi scrive gli ultimi byte solo alla chiusura) e
       * si guarda ancora, col tempo di prima. */
      if (finito && !chiusoPrima && esito?.chiudi && Date.now() - dal > this.copiaFerma / 3) {
        chiusoPrima = true;
        esito.chiudi();
        dal = Date.now();
        continue;
      }
      if (Date.now() - dal > this.copiaFerma || Date.now() >= stato.fino) {
        fermo = true;
        break;
      }
    }
    ferma.abort();
    await invio;
    /* Chi scriveva sul pannello si chiude adesso: niente resta a scrivere
     * nello stesso file mentre si riprova. */
    esito?.chiudi?.();
    stato.da = visti;
    return { arrivata: visti >= misura, fermo, rotto };
  }

  /* Dopo un tentativo non riuscito: si riguarda quanto c'e' sul pannello e
   * si decide se riprovare. `true` = si riprende; `false` = questa strada si
   * lascia (due tentativi di fila senza avanzare, o il tempo finito).
   * «Avanzare» e' almeno mezzo megabyte (un quarto del file, se e' piu'
   * piccolo): piu' di un pacchetto di adb, che arriva a 256 KB. Un tentativo
   * che porta il suo primo pacchetto e poi si ferma un minuto e mezzo non
   * arriva mai in fondo, e intanto tiene occupato il pannello. Quello che ha
   * portato resta comunque (`stato.da`). `conta` tiene il conto fra un
   * tentativo e l'altro. */
  async _siRiprende(indirizzo, remoto, misura, nome, dice, stato, da, conta) {
    const ora = await this._misuraSulPannello(indirizzo, remoto);
    if (ora != null) stato.da = Math.min(Math.max(ora, 0), misura);
    if (stato.da >= misura) return true;
    if (Date.now() >= stato.fino) return false;
    if (stato.da - da >= Math.min(512 * 1024, misura / 4)) conta.senzaAvanzare = 0;
    else conta.senzaAvanzare += 1;
    if (ora == null || conta.senzaAvanzare >= 2) return false;
    dice(
      `La copia di ${nome} si era fermata a ${mostraByte(stato.da)}: riprendo da li'…`,
      Math.round((stato.da / misura) * 85),
    );
    return true;
  }

  /* La strada che accoda con adb (`Adb.appendi`), a tentativi che riprendono.
   * `true` se il file e' arrivato intero; `false` se per due tentativi di
   * fila non e' arrivato un byte in piu'. `stato.da` resta a quanto c'e'. */
  async _mandaInCoda(indirizzo, locale, remoto, misura, nome, dice, stato) {
    const conta = { senzaAvanzare: 0 };
    for (;;) {
      const da = stato.da;
      const t = await this._tentativo(
        indirizzo,
        remoto,
        misura,
        nome,
        dice,
        stato,
        "via adb",
        (o) => this.adb.appendi(indirizzo, locale, remoto, o),
      );
      if (t.arrivata) return true;
      /* Ferma, o caduta: il collegamento si rifa' da capo (chi scriveva sul
       * pannello muore con lui), e si riprende da quello che c'e'. */
      await this.adb.stacca(indirizzo);
      if (
        !(await this.adb
          .connetti(indirizzo, { pazienza: this.pazienzaDelCollegamento })
          .catch(() => false))
      )
        return false;
      if (!(await this._siRiprende(indirizzo, remoto, misura, nome, dice, stato, da, conta)))
        return false;
      if (stato.da >= misura) return true;
    }
  }

  /* Il file sul pannello e' quello dell'add-on? L'md5 lo dice il pannello
   * (`md5sum`, se ce l'ha: senza, resta la misura, e per un'app la firma che
   * controlla `pm install`). Tolto il cartellino: la copia e' finita. */
  async _controllaLImpronta(indirizzo, remoto, nome, stato) {
    const detto = String(
      await this.adb
        .shell(indirizzo, `md5sum ${remoto} 2>/dev/null; rm -f ${remoto}.di`, {
          root: false,
          attesa: 120_000,
        })
        .catch(() => ""),
    );
    const sua = (/\b([0-9a-f]{32})\b/.exec(detto) || [])[1];
    if (!sua || !stato.md5 || sua === stato.md5) return;
    await this.adb
      .shell(indirizzo, `rm -f ${remoto}`, { root: false, attesa: 15_000 })
      .catch(() => {});
    throw perUtente(
      `La copia di ${nome} e' arrivata rovinata sul pannello (l'impronta non torna): l'ho tolta. Riprova: riparte da capo.`,
    );
  }

  /* `adb push`, col guardiano: la strada di sempre, per un adb che non sa
   * accodare o quando per le altre non e' passato niente. Ricomincia sempre
   * da zero. */
  async _spingiConAdb(indirizzo, locale, remoto, misura, nome, dice, partito, giro = 0) {
    let finito = false;
    let fermo = false;
    /* Il tempo massimo non e' piu' quello fisso di adb (dieci minuti): che la
     * copia sia viva lo guarda il guardiano qui sotto. */
    const copia = this.adb
      .push(indirizzo, locale, remoto, { attesa: this.copiaAlMassimo })
      .finally(() => {
        finito = true;
      });
    /* Quanto e' arrivato: la misura del file sul pannello, ogni due secondi.
     *
     * «Copio l'app GdAHome Muro: 1 MB di 26 MB · 0,0 MB/s via adb · mancano
     * ~226 min» sull'86: la copia si era fermata e restava li' fino al limite
     * di adb, dieci minuti, senza dire niente. Se per un minuto e mezzo non
     * arriva niente, si stacca il collegamento (la copia cade subito) e si
     * riprova una volta da capo. */
    let ultimi = -1;
    let dal = Date.now();
    const guarda = (async () => {
      while (!finito) {
        await dorme(this.passoDellaBarra);
        if (finito) break;
        const detto = await this.adb
          .shell(indirizzo, `stat -c %s ${remoto} 2>/dev/null`, { root: false, attesa: 10_000 })
          .catch(() => "");
        const byte = Math.min(misura, Number(String(detto).trim()) || 0);
        if (byte !== ultimi) {
          ultimi = byte;
          dal = Date.now();
        } else if (Date.now() - dal > this.copiaFerma) {
          fermo = true;
          await this.adb.stacca(indirizzo);
          break;
        }
        if (!byte || finito) continue;
        const secondi = Math.max(1, (Date.now() - partito) / 1000);
        const alSecondo = byte / secondi;
        const minuti = Math.ceil((misura - byte) / alSecondo / 60);
        dice(
          `Copio ${nome}: ${mostraByte(byte)} di ${mostraByte(misura)} · ${(alSecondo / 1024 ** 2)
            .toFixed(1)
            .replace(".", ",")} MB/s via adb${minuti > 0 ? ` · mancano ~${minuti} min` : ""}`,
          Math.round((byte / misura) * 85),
        );
      }
    })();
    try {
      await copia;
    } catch (errore) {
      if (!fermo) throw errore;
    } finally {
      finito = true;
      await guarda;
    }
    if (fermo) {
      if (
        giro > 0 ||
        !(await this.adb.connetti(indirizzo, { pazienza: this.pazienzaDelCollegamento }))
      )
        throw perUtente(
          `La copia di ${nome} verso il pannello si ferma: la sua rete non regge. Riavvialo (⋯ › Riavvia) e poi premi Aggiorna.`,
        );
      dice(`La copia di ${nome} si era fermata: riprovo…`, 0);
      return this._spingiConAdb(indirizzo, locale, remoto, misura, nome, dice, partito, giro + 1);
    }
    return undefined;
  }

  /* La strada diretta e' «spenta» per un pannello che non e' riuscito a
   * collegarsi: per mezz'ora, non per sempre. Prima un inciampo solo — un
   * `nc` partito tardi su un pannello occupato — e fino al prossimo riavvio
   * dell'add-on (giorni) ogni copia verso quel pannello andava con adb. */
  _direttaSpenta(indirizzo) {
    const fino = this._senzaDiretta?.get(indirizzo) || 0;
    if (fino > Date.now()) return true;
    this._senzaDiretta?.delete(indirizzo);
    return false;
  }

  _spegniLaDiretta(indirizzo) {
    this._senzaDiretta ??= new Map();
    this._senzaDiretta.set(indirizzo, Date.now() + this.senzaDirettaPer);
  }

  /* Manda un pezzo per la strada diretta e guarda che sul pannello sia
   * arrivato intero. `true` se e' andata; `false` se non si puo' (niente
   * `nc`, niente indirizzo di casa, il pannello non si collega), e allora si
   * va con adb. Come la copia, se non va la si lascia stare per quel pannello
   * (per un po': `_direttaSpenta`).
   *
   * Con `stato.riprende` una copia fermata a meta' riparte da dove era
   * arrivata (`stato.da`), finche' ogni tentativo porta qualche byte. */
  async _mandaDiretto(indirizzo, locale, remoto, misura, nome, dice, partito, stato = null) {
    const verso = this.indirizzoDiCasa?.() || "";
    if (!verso || typeof this.adb.mandaDiretto !== "function") return false;
    if (this._direttaSpenta(indirizzo)) return false;
    const nc = await this._ncDelPannello(indirizzo);
    if (!nc) return false;
    if (!stato?.riprende) {
      try {
        await this.adb.mandaDiretto(indirizzo, locale, remoto, {
          verso,
          nc,
          avanzamento: (byte) =>
            dice(
              this._dettoDellaCopia(nome, byte, misura, partito, 0, "diretta"),
              Math.round((byte / misura) * 85),
            ),
        });
        /* Intero sul pannello? `nc` finisce di scrivere da se': si guarda. */
        return (await this._aspettaLaMisura(indirizzo, remoto, misura)) === misura;
      } catch (errore) {
        if (errore?.causa === "diretta") this._spegniLaDiretta(indirizzo);
        return false;
      }
    }
    const conta = { senzaAvanzare: 0 };
    const allInizio = stato.da;
    for (;;) {
      const da = stato.da;
      const t = await this._tentativo(
        indirizzo,
        remoto,
        misura,
        nome,
        dice,
        stato,
        "diretta",
        /* Il guardiano di `mandaDiretto` guarda quando l'add-on consegna i
         * byte alla rete: qui si guarda il pannello, e il suo resta largo. */
        (o) =>
          this.adb.mandaDiretto(indirizzo, locale, remoto, {
            ...o,
            verso,
            nc,
            fermo: o.attesa,
            /* Chi non si collega lo si sa prima che scatti il «fermo». */
            attesaDelCollegamento: Math.min(20_000, this.copiaFerma / 2),
          }),
      );
      if (t.arrivata) return true;
      /* Mai collegato: la strada diretta qui non c'e'. Se pero' qualcosa per
       * di qua era passato, e' la rete che e' caduta, non la strada. */
      if (t.rotto?.causa === "diretta" && stato.da === allInizio) {
        this._spegniLaDiretta(indirizzo);
        return false;
      }
      if (!(await this._siRiprende(indirizzo, remoto, misura, nome, dice, stato, da, conta)))
        return false;
      if (stato.da >= misura) return true;
    }
  }

  /* Aspetta che il file sul pannello arrivi alla sua misura, finche' cresce:
   * l'add-on ha finito di mandare prima che il pannello finisca di scrivere
   * (in mezzo c'e' la memoria della rete, che su un Wi-Fi lento e' minuti).
   * Si smette dopo venti letture di fila senza un byte in piu'. Prima erano
   * venti letture in tutto: su una rete lenta si passava ad adb, da capo,
   * con `nc` che scriveva ancora nello stesso file. Torna l'ultima misura. */
  async _aspettaLaMisura(indirizzo, remoto, misura) {
    let ultimi = -1;
    let ferme = 0;
    for (;;) {
      const byte = await this._misuraSulPannello(indirizzo, remoto);
      if (byte === misura) return byte;
      if (byte != null && byte > ultimi) {
        ultimi = byte;
        ferme = 0;
      } else ferme += 1;
      if (ferme >= 20) return ultimi;
      await dorme(this.passoDellaBarra / 2);
    }
  }

  /* Un pezzo sul pannello, dove serve: per la strada diretta con la barra,
   * o con adb se quella non va. */
  async _portaSu(indirizzo, pezzo, remoto, nome, dice = () => {}) {
    const locale = this._pezzo(pezzo);
    if (typeof this.adb.appendi === "function")
      return this._copiaSulPannello(indirizzo, locale, remoto, nome, dice);
    const misura = statSync(locale).size || 1;
    if (await this._mandaDiretto(indirizzo, locale, remoto, misura, nome, dice, Date.now())) return;
    await this.adb.push(indirizzo, locale, remoto);
  }

  /* Installa da /data/local/tmp quello che c'e' gia' sul pannello. */
  async _installaDaQui(indirizzo, remoto, { nome, permessi = false, dice = () => {} }) {
    dice(`Installo ${nome}…`, 90);
    const esito = await this.adb.shell(
      indirizzo,
      `pm install -r ${permessi ? "-g " : ""}${remoto}; rm -f ${remoto}`,
      { root: false, attesa: 5 * 60_000 },
    );
    if (!/Success/.test(esito)) {
      const perche =
        (/Failure \[([^\]]+)\]/.exec(esito) || [])[1] || String(esito).trim().split("\n")[0];
      /* Copiata si', ma per installarla Android ne fa un'altra copia: anche
       * quella deve starci. */
      if (/INSUFFICIENT_STORAGE/.test(perche))
        throw perUtente(
          `Sul pannello non c'e' posto per installare ${nome}: Android ne fa una copia sua, e non ci sta. Fai posto sul pannello (app, foto o file che non servono) e riprova.`,
        );
      throw new Error(`${nome} non si installa${perche ? ` (${perche})` : ""}.`);
    }
    dice(`Fatto: ${nome} aggiornata`, 100);
  }

  /* Un lavoro che non dice quanto gli manca: la barra va col tempo che passa,
   * verso il novanta per cento di quanto ci si aspetta, coi secondi scritti.
   * Si ferma quando il lavoro finisce. */
  async _colTempo(dice, testo, atteso, lavoro) {
    const partito = Date.now();
    const tic = () => {
      const passati = Date.now() - partito;
      dice(
        `${testo} ${Math.round(passati / 1000)} s`,
        Math.min(90, Math.round((passati / atteso) * 90)),
      );
    };
    tic();
    const orologio = setInterval(tic, 1000);
    try {
      return await lavoro();
    } finally {
      clearInterval(orologio);
    }
  }

  /* Il ritocco sul pannello: torna { fatto, tolte: [ "com.sonoff…", … ] }.
   * Non e' un errore se non riesce: il pannello funziona lo stesso, e si
   * riprova al prossimo giro. */
  async _ritocca(indirizzo) {
    try {
      const dove = "/data/local/tmp/gda-ritocco.sh";
      await this._mandaLoScript(indirizzo, dove, scriptDelRitocco());
      const esito = await this.adb.shell(indirizzo, `sh ${dove}; rm -f ${dove}`, {
        root: true,
        attesa: 3 * 60_000,
      });
      const tolte = [...String(esito).matchAll(/^TOLTA (.*)$/gm)].map((m) => m[1].trim());
      /* L'animazione d'avvio: se quella dell'add-on e' cambiata, la nuova.
       * Non ferma il ritocco se non riesce: si riprova al giro dopo. */
      await this._rinfrescaLAnimazione(indirizzo).catch(() => {});
      return { fatto: /GDA_OK/.test(esito), tolte };
    } catch (_e) {
      return { fatto: false, tolte: [] };
    }
  }

  /* L'animazione d'avvio dell'add-on sul pannello, se quella che c'e' e'
   * un'altra (si guarda l'impronta): solo su un NSPanel, che ha la sua misura
   * di schermo, e solo dove GdAHome OS e' nel sistema. */
  async _rinfrescaLAnimazione(indirizzo) {
    const schermo = (await this._schermo(indirizzo)) || "";
    if (!schermo) return false;
    const pezzo = animazione(schermo === "480x480" ? "86" : "120");
    if (!this._ceIlPezzo(pezzo)) return false;
    const nostra = createHash("md5")
      .update(readFileSync(this._pezzo(pezzo)))
      .digest("hex");
    const detto = String(
      await this.adb
        .shell(
          indirizzo,
          "getprop ro.gdahome.os; md5sum /system/media/bootanimation.zip 2>/dev/null",
          { root: true },
        )
        .catch(() => ""),
    );
    if (!/^\s*\d/.test(detto)) return false;
    if (detto.includes(nostra)) return false;
    const tmp = "/data/local/tmp/bootanimation.zip";
    await this._portaSu(indirizzo, pezzo, tmp, "l'animazione d'avvio");
    const esito = await this.adb.shell(
      indirizzo,
      [
        ...APRI_IN_SCRITTURA,
        `cp ${tmp} /system/media/bootanimation.zip && chmod 644 /system/media/bootanimation.zip && chcon u:object_r:system_file:s0 /system/media/bootanimation.zip 2>/dev/null; echo FATTO $?`,
        `rm -f ${tmp}`,
        ...CHIUDI_IN_SCRITTURA,
      ].join("\n"),
      { root: true, attesa: 60_000 },
    );
    return /FATTO 0/.test(String(esito));
  }

  /* ─── L'animazione d'avvio su un pannello leggero ───
   *
   * «Il logo GdAHome non compare all'avvio» (un 4 pollici YC-SM41P, Android
   * 13). Sul pannello leggero GdAHome e' solo un'app: il sistema non si
   * tocca, e all'accensione resta l'animazione di chi l'ha fatto. Si puo'
   * cambiare solo dove il pannello da' il root (`su`, come sui sistemi
   * «userdebug»); altrimenti si dice perche' no, e non si tocca niente.
   *
   * Su Android 10 e dopo la parte di sistema non si apre piu' con un
   * `mount`: lo fa `remount`, lo strumento di Android, che la copre con uno
   * strato scrivibile tenuto nei dati. La prima volta spegne il controllo
   * della parte di sistema e chiede un riavvio: lo si fa, e si riprova una
   * volta. Con il programma d'avvio bloccato `remount` dice di no e non
   * cambia niente. L'animazione di prima resta in /data/local/gdahome. */
  async animazioneSulLeggero({ indirizzo, dice = () => {} }) {
    await this._collegati(indirizzo);
    const root = await this._rootDelLeggero(indirizzo);
    if (!root)
      throw perUtente(
        "Su questo pannello non c'e' il root: l'animazione d'avvio e' del sistema, e senza root non si cambia.",
      );
    const schermo = (await this._schermo(indirizzo)) || "";
    const pezzo = animazione(schermo === "480x480" ? "86" : "120");
    if (!this._ceIlPezzo(pezzo)) throw perUtente("Manca l'animazione d'avvio in questo add-on.");
    const nostra = createHash("md5")
      .update(readFileSync(this._pezzo(pezzo)))
      .digest("hex");
    /* Quella che Android sceglie: la prima che c'e', nell'ordine in cui la
     * cerca (/product prima di /oem prima di /system). */
    const dove =
      String(
        await root(
          "for f in /product/media/bootanimation.zip /oem/media/bootanimation.zip /system/media/bootanimation.zip; do [ -f $f ] && { echo $f; break; }; done; true",
        ).catch(() => ""),
      )
        .trim()
        .split(/\s+/)[0] || "/system/media/bootanimation.zip";
    const cartella = dirname(dove);
    const impronta = await root(`md5sum ${dove} 2>/dev/null`).catch(() => "");
    if (String(impronta).includes(nostra)) return { gia: true, dove };

    const siScrive = async () =>
      /SCRIVE/.test(
        String(
          await root(
            `mount -o rw,remount / 2>/dev/null; mount -o rw,remount /${cartella.split("/")[1]} 2>/dev/null; mkdir -p ${cartella} 2>/dev/null; touch ${cartella}/.gdatest 2>/dev/null && rm -f ${cartella}/.gdatest && echo SCRIVE`,
          ).catch(() => ""),
        ),
      );
    let aperta = await siScrive();
    for (let giro = 0; !aperta && giro < 2; giro += 1) {
      dice("Apro in scrittura la parte di sistema…", 20);
      const detto = String(
        await root('remount 2>&1; echo "FINE $?"', 120_000).catch((e) => e?.message || ""),
      );
      aperta = await siScrive();
      if (aperta) break;
      if (giro === 0 && /reboot/i.test(detto)) {
        dice("Il pannello si riavvia per aprire la parte di sistema…", 30);
        await this._riavvia(indirizzo);
        if (!(await this._aspettaCheRiparta(indirizzo, this.attesaDelLeggero)))
          throw perUtente("Il pannello non e' tornato dopo il riavvio: riprova quando e' acceso.");
        continue;
      }
      const perche = detto
        .split("\n")
        .map((r) => r.trim())
        .filter((r) => r && !/^FINE/.test(r))
        .slice(-1)[0];
      throw perUtente(
        `La parte di sistema del pannello non si apre in scrittura${perche ? ` («${perche}»)` : ""}: l'animazione resta quella di prima.`,
      );
    }

    dice("Porto l'animazione GdAHome sul pannello…", 60);
    const tmp = "/data/local/tmp/bootanimation.zip";
    await this._portaSu(indirizzo, pezzo, tmp, "l'animazione d'avvio");
    const esito = String(
      await root(
        [
          "mkdir -p /data/local/gdahome",
          `[ -f ${dove} ] && [ ! -f /data/local/gdahome/bootanimation.zip.orig ] && cp ${dove} /data/local/gdahome/bootanimation.zip.orig`,
          `cp ${tmp} ${dove} && chmod 644 ${dove} && chcon u:object_r:system_file:s0 ${dove} 2>/dev/null; sync`,
          `rm -f ${tmp}`,
          `md5sum ${dove}`,
        ].join("\n"),
        60_000,
      ),
    );
    if (!esito.includes(nostra))
      throw perUtente("L'animazione GdAHome non si e' scritta: resta quella di prima.");
    dice("Fatto: all'accensione c'e' GdAHome", 100);
    return { fatto: true, dove };
  }

  /* Il root di un pannello leggero, come un comando: `su -c` (Magisk, i
   * sistemi dei produttori) o `su 0` (il `su` di Android sui sistemi
   * «userdebug», che `-c` non lo conosce). Null se non ce n'e'. */
  async _rootDelLeggero(indirizzo) {
    const conC = await this.adb.shell(indirizzo, "id -u", { root: true }).catch(() => "");
    if (String(conC).trim() === "0")
      return (comando, attesa) => this.adb.shell(indirizzo, comando, { root: true, attesa });
    const conZero = await this.adb
      .shell(indirizzo, "su 0 id -u 2>/dev/null", { root: false })
      .catch(() => "");
    if (String(conZero).trim() === "0")
      return (comando, attesa) =>
        this.adb.shell(indirizzo, `su 0 sh -c ${scappa(comando)}`, { root: false, attesa });
    return null;
  }

  /* Dopo un riavvio chiesto da qui: il pannello di nuovo raggiungibile e
   * Android partito. */
  async _aspettaCheRiparta(
    indirizzo,
    { attesa = 5 * 60_000, pausa = 5_000, primaDi = 20_000 } = {},
  ) {
    const fino = Date.now() + attesa;
    await dorme(primaDi);
    while (Date.now() < fino) {
      if (await this.adb.connetti(indirizzo).catch(() => false)) {
        const avviato = await this.adb
          .shell(indirizzo, "getprop sys.boot_completed", { root: false })
          .catch(() => "");
        if (String(avviato).trim() === "1") return true;
      }
      await dorme(pausa);
    }
    return false;
  }

  /* L'analisi del pannello: quello che serve per capire perche' va lento o
   * cosa non va, in un testo solo da copiare. Ogni domanda ha il suo limite
   * di tempo: una che non risponde non ferma le altre. */
  /* `smetti()`: chi ha chiesto l'analisi non la aspetta piu' (il tetto dei
   * dieci minuti): le domande che restano non si fanno. `lasciaCollegato`:
   * alla fine non si stacca il pannello — qualcun altro lo sta usando (la
   * copia di sicurezza che viaggia in sottofondo), e staccarlo gliela rompe. */
  async analisi({ indirizzo, smetti = () => false, lasciaCollegato = false }) {
    await this._collegati(indirizzo);
    const pkg = this.muroPackage;
    const righe = [];
    /* Un pannello senza root (lo Shelly, un display Android): le stesse
     * domande, senza `su`. Quelle che il root lo vogliono davvero rispondono
     * di meno, ma il resto si legge. */
    const conRoot = (await this.adb.root?.(indirizzo).catch(() => "")) === "0";
    /* Un pannello che smette di rispondere a meta': prima ogni domanda che
     * restava aspettava il suo limite, una dopo l'altra — trenta domande,
     * dodici minuti e passa di «ci ha messo troppo», oltre il tetto di chi
     * guardava. Dopo tre domande di fila rimaste senza risposta gli si chiede
     * «ci sei?»: se tace anche li', l'analisi finisce con quello che ha. */
    let mute = 0;
    let perso = false;
    const tace = (e) => ["tempo", "offline", "staccato", "caduto"].includes(e?.causa);
    const chiedi = async (titolo, comando, root = true, attesa = 20_000) => {
      if (perso || smetti()) return;
      let detto;
      try {
        detto = await this.adb.shell(indirizzo, comando, { root: root && conRoot, attesa });
        mute = 0;
      } catch (e) {
        detto = `? ${e.message}`;
        mute = tace(e) ? mute + 1 : 0;
      }
      righe.push(`== ${titolo} ==\n${String(detto).trim() || "(niente)"}`);
      if (mute < 3) return;
      const vivo = await this.adb
        .shell(indirizzo, "echo vivo", { root: false, attesa: 8_000 })
        .catch(() => "");
      if (/vivo/.test(String(vivo))) {
        mute = 0;
        return;
      }
      perso = true;
      righe.push(
        "== L'analisi si ferma qui ==\nIl pannello ha smesso di rispondere a meta' analisi: tre domande di fila senza risposta, e nemmeno a un «ci sei?». La sua rete e' caduta, o e' troppo lenta. Qui sopra c'e' quello che ha detto prima.",
      );
    };
    /* Le parti che non sono una domanda sola (la plancia al microscopio, il
     * logo, la rete), col loro tetto: non partono se il pannello e' perso. */
    const parte = async (titolo, lavoro, ms) => {
      if (perso || smetti()) return;
      righe.push(`== ${titolo} ==\n${await entro(lavoro(), ms)}`);
    };
    /* Prima di tutto, mentre chi ha chiesto l'analisi usa il pannello: dove
     * va il processore, filo per filo, in otto secondi. `dumpsys cpuinfo`
     * dice «GdAHome Muro 44%», ma non se e' Flutter che ridisegna la plancia
     * (raster), la casa che arriva (ui, il Dart) o Android (main): sono tre
     * strade diverse per renderlo piu' svelto. Lo stesso per la WebView. */
    /* Otto secondi di misura, piu' il giro su /proc dei due processi: sui
     * pannelli i venti secondi delle altre domande non bastavano («ci ha
     * messo troppo»). */
    await chiedi("Fili al lavoro (8 secondi)", filiAlLavoro(pkg, 8), true, 60_000);
    /* E dentro la plancia, negli stessi momenti: quali funzioni tengono
     * occupato il suo filo. «Clicco, dopo un po' la luce si accende e dopo
     * cambia stato»: il tocco arriva tardi se il filo e' preso. */
    await parte(
      "La plancia al microscopio (8 secondi)",
      () => this._alMicroscopio(indirizzo, 8),
      60_000,
    );
    /* Quanta roba passa a schermo fermo, dai conti che l'app del pannello
     * scrive nel registro una volta al minuto (`app/lib/muro/polso_del_muro.dart`):
     * buste dalla casa, messaggi girati alla pagina, fotogrammi di Flutter.
     * E' il numero da confrontare prima e dopo una modifica, sullo stesso
     * pannello. */
    righe.push(
      `== Il polso di GdAHome Muro (l'ultimo minuto) ==\n${leggiIlPolso(
        await this.adb
          .shell(indirizzo, "logcat -d 2>/dev/null | grep 'GdAHome Muro: polso' | tail -n 3", {
            root: conRoot,
            attesa: 20_000,
          })
          .catch((e) => `? ${e.message}`),
      )}`,
    );
    /* E quanti fotogrammi escono davvero in otto secondi: sulla finestra di
     * Android (li' si disegna la WebView, quando la plancia cambia) e sulla
     * superficie di Flutter. A schermo fermo devono essere pochi: se sono
     * tanti, qualcosa sta ridisegnando per nessuno. */
    await chiedi("Fotogrammi (8 secondi)", fotogrammiAlLavoro(pkg, 8), true, 60_000);
    await chiedi(
      "Dispositivo",
      "getprop ro.product.model; getprop ro.build.version.release; getprop ro.board.platform; getprop ro.hardware; uptime",
    );
    /* «I caratteri sono piccoli»: la densita' dello schermo e la grandezza
     * dei caratteri di Android dicono quanti pixel ha la pagina. */
    await chiedi(
      "Lo schermo e i caratteri",
      'wm size; wm density; echo "caratteri: $(settings get system font_scale)"; echo "densita di fabbrica: $(getprop ro.sf.lcd_density)"',
    );
    await chiedi(
      "Processore",
      "grep -E 'Hardware|processor' /proc/cpuinfo | sort | uniq -c; for c in /sys/devices/system/cpu/cpu[0-9]*; do echo \"$(basename $c) $(cat $c/cpufreq/scaling_cur_freq 2>/dev/null)/$(cat $c/cpufreq/cpuinfo_max_freq 2>/dev/null) $(cat $c/cpufreq/scaling_governor 2>/dev/null)\"; done",
    );
    await chiedi(
      "Memoria",
      "grep -E 'MemTotal|MemFree|MemAvailable|Cached|SwapTotal|SwapFree' /proc/meminfo",
    );
    await chiedi(
      "Temperatura",
      'for z in /sys/class/thermal/thermal_zone*; do echo "$(cat $z/type 2>/dev/null) $(cat $z/temp 2>/dev/null)"; done',
    );
    /* `top` di Android 8.1 non prende le opzioni di quello di Linux: chi usa
     * il processore lo dice `dumpsys cpuinfo`. */
    await chiedi("Chi usa il processore", "dumpsys cpuinfo | head -n 16");
    await chiedi(
      "Scheda video",
      "dumpsys SurfaceFlinger 2>/dev/null | grep -iE 'GLES|Vendor|Renderer' | head -n 5; getprop ro.hardware.egl; getprop debug.hwui.renderer",
    );
    await chiedi(
      "Disegno di GdAHome Muro",
      `dumpsys gfxinfo ${pkg} 2>/dev/null | grep -E 'Total frames|Janky|percentile|Number' | head -n 14`,
    );
    await chiedi(
      "Memoria di GdAHome Muro",
      `dumpsys meminfo ${pkg} 2>/dev/null | grep -E 'TOTAL|Native Heap|Graphics|GL mtrack' | head -n 6`,
    );
    await chiedi(
      "App",
      `dumpsys package ${pkg} | grep -m2 -E 'versionName|versionCode'; dumpsys package com.gdahome.os | grep -m2 -E 'versionName|versionCode'; dumpsys package com.google.android.webview | grep -m1 versionName; dumpsys package com.android.webview | grep -m1 versionName`,
    );
    await chiedi(
      "Sensori",
      "dumpsys sensorservice 2>/dev/null | grep -iE -A2 'proximity|light' | head -n 30",
    );
    /* Cosa decide GdAHome Muro col sensore di prossimita': ogni «vicino»/
     * «lontano», con la misura e il fondo che ha imparato, e poi le ultime
     * misure a stanza ferma (una al minuto). Le decisioni prima e per conto
     * loro: mescolate alle misure finivano fuori dalle ultime trenta righe. Un
     * pannello che non va mai a riposo si spiega qui. «prossimit[^ ]*» e non
     * «prossimit.»: la «à» sono due byte, e il grep del pannello conta byte. */
    await chiedi(
      "La prossimità",
      "logcat -d 2>/dev/null | grep 'GdAHome Muro: prossimit' | grep -v 'prossimit[^ ]* misura' | tail -n 20; echo '-- le ultime misure:'; logcat -d 2>/dev/null | grep 'GdAHome Muro: prossimit[^ ]* misura' | tail -n 8",
    );
    await chiedi("Sullo schermo", "dumpsys window | grep -m1 mCurrentFocus");
    /* La schermata home che Android apre adesso, e chi disegna sopra le
     * altre app. Sullo Shelly, aperto il suo software dalle «Informazioni»,
     * all'accensione tornava lo Shelly; e sopra GdAHome restava un
     * quadratino che pulsa, in alto a destra: qui si vede di chi e'. */
    await chiedi(
      "La schermata home",
      "cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME 2>/dev/null | tail -n 1",
    );
    await chiedi(
      "Sopra le altre app",
      "dumpsys window windows 2>/dev/null | grep -E '^ *Window #|mOwnerUid|ty=|mAttrs=' | grep -B1 -E 'ty=(APPLICATION_OVERLAY|SYSTEM_ALERT|PHONE|SYSTEM_OVERLAY|TOAST|2038|2003|2006|2002)' | grep -v -E 'com\\.gdahome|^--' | head -n 16; echo '-- permessi di disegnare sopra:'; for p in $(pm list packages 2>/dev/null | sed 's/^package://' | grep -i -E 'shelly|stargate'); do echo \"$p: $(appops get $p SYSTEM_ALERT_WINDOW 2>/dev/null | head -n 1)\"; done",
    );
    /* «Rimane il pulsante di Shelly visibile»: la «S» e la freccia in alto a
     * destra, sopra GdAHome. Lo Stargate gira come sistema (uid 1000), e a
     * un'app di sistema Android non toglie il permesso di disegnare sopra:
     * per spegnere solo il pulsante bisogna sapere quale suo pezzo lo
     * disegna. Qui i suoi servizi accesi, le sue finestre e i pezzi che dal
     * nome potrebbero essere il pulsante. */
    await chiedi(
      "Il pulsante dello Shelly",
      "if ! pm path cloud.shelly.stargate >/dev/null 2>&1; then echo 'niente Stargate'; else echo '-- servizi accesi:'; dumpsys activity services cloud.shelly.stargate 2>/dev/null | grep -E 'ServiceRecord\\{' | head -n 20; echo '-- finestre:'; dumpsys window windows 2>/dev/null | grep -E 'Window #[0-9]+' | grep -i stargate | head -n 10; echo '-- pezzi:'; dumpsys package cloud.shelly.stargate 2>/dev/null | grep -iE 'float|overlay|bubble|button|bar|widget' | sort -u | head -n 30; fi",
    );
    /* Chi tiene davanti il produttore all'accensione. Sullo Shelly, riacceso,
     * resta lo Shelly e GdAHome non si vede nemmeno un attimo, anche se due
     * app la riaprono da sole all'accensione (GdAHome OS e GdAHome Muro).
     * Le spiegazioni possibili si leggono qui: l'app «bloccata» davanti
     * (lock task, quella dei chioschi), le nostre app ferme (Android non
     * manda l'accensione a un'app mai aperta o fermata a mano), i rifiuti di
     * Android quando si prova ad aprirle, e chi e' partito all'accensione. */
    await chiedi(
      "Chi resta davanti all'accensione",
      `dumpsys activity activities 2>/dev/null | grep -iE 'mLockTaskModeState|mLockTaskPackages|lockTaskMode|mResumedActivity|mFocusedActivity' | head -n 8; echo '-- proprietaria del pannello e home fissa:'; dumpsys device_policy 2>/dev/null | grep -iE 'Device Owner|admin=|package=' | head -n 4; dumpsys package 2>/dev/null | grep -A4 'Persistent Preferred Activities' | head -n 6; echo '-- le nostre app:'; for p in com.gdahome.os ${this.muroPackage}; do echo "$p: $(dumpsys package $p 2>/dev/null | grep -oE '(stopped|enabled|notLaunched)=[^ ]*' | sort -u | tr '\\n' ' ')"; done; echo '-- GdAHome Muro, il suo diario dell accensione:'; tail -n 30 /sdcard/Android/data/${this.muroPackage}/files/accensione.txt 2>/dev/null; echo '-- le nostre app e lo Shelly, dall accensione:'; logcat -b events -d 2>/dev/null | grep -E 'am_(proc_start|proc_died|kill|create_activity|restart_activity|on_resume_called|focused_activity|finish_activity)' | grep -iE 'gdahome|shelly|stargate' | head -n 40; echo '-- rifiuti di Android:'; logcat -d 2>/dev/null | grep -iE 'lock ?task|Background (activity )?start|Abort background|not allowed to start|startActivity.*(denied|blocked)|Permission Denial: starting' | head -n 12`,
    );
    /* Il diario del custode di GdAHome Muro (`rete/IlCustode.kt`): quando la
     * casa non rispondeva e si e' ribussato, la plancia ferma ricaricata,
     * l'app ripartita, il Wi-Fi andato e tornato. Sta in un file e non nel
     * registro di Android: il riavvio non lo cancella, e dopo una notte in
     * cui il pannello si e' fermato e' quello che resta. */
    await chiedi(
      "Il custode di GdAHome Muro",
      `tail -n 40 /sdcard/Android/data/${this.muroPackage}/files/custode.txt 2>/dev/null || echo 'niente: il custode non ha mai dovuto fare niente'`,
    );
    /* Le app che non sono di Android, col posto dove stanno: una rimasta
     * dopo la pulizia («NSPanelTools» sul Corridoio) si vede qui, col suo
     * nome vero. E chi e' amministratore del dispositivo: Android non lo
     * lascia disinstallare. */
    await chiedi(
      "App sul pannello",
      "pm list packages -f 2>/dev/null | sed 's/^package://' | grep -v -E '=(android|com\\.android\\.[a-z.]*)$' | sort; echo '-- amministratori:'; dumpsys device_policy 2>/dev/null | grep -E 'Owner|admin=|ComponentInfo|^ +[A-Za-z0-9_.]+/[A-Za-z0-9_.$]+:$' | head -n 8",
    );
    /* I programmi Sonoff che init lancia da se' (zgateway), e da dove. */
    await chiedi(
      "Programmi Sonoff",
      `for p in /proc/[0-9]*; do e=$(readlink $p/exe 2>/dev/null); case "\${e##*/}" in ${PROGRAMMI_DI_SONOFF.join("|")}) echo "gira \${p#/proc/} $e" ;; esac; done; grep -l -E '${PROGRAMMI_DI_SONOFF.join("|")}' /*.rc /system/etc/init/*.rc /vendor/etc/init/*.rc 2>/dev/null; cat /system/etc/init/gdahome-sonoff.rc 2>/dev/null; echo '-- messi da parte:'; cat /system/gdahome-removed/manifest.txt /data/gdahome-removed-system/manifest.txt 2>/dev/null | grep -v '^com\\.' | head`,
    );
    /* L'avvio: dove se ne va il minuto prima della plancia. Android scrive i
     * suoi passi (`boot_progress_*`, in millisecondi dall'accensione) nel
     * registro degli eventi; l'app quando si mostra. Chi si apre prima della
     * plancia (la home di ripiego di Android, la tastiera, la barra) dice cosa
     * tiene accesa l'animazione dopo enable_screen. Si legge bene solo
     * poco dopo un'accensione: il registro e' corto. */
    await chiedi(
      "Avvio",
      "echo \"acceso da $(cut -d' ' -f1 /proc/uptime) s\"; logcat -b events -d 2>/dev/null | grep -E 'boot_progress_(start|preload_start|system_run|pms_ready|ams_ready|enable_screen)|sf_stop_bootanim|wm_boot_animation_done' | head -n 12; echo '-- il Wi-Fi collegato:'; logcat -d 2>/dev/null | grep -E 'CTRL-EVENT-CONNECTED|ConnectivityService: NetworkAgentInfo.*WIFI.*CONNECTED|wlan0: link becomes ready' | head -n 3; echo '-- chi si apre prima della plancia:'; logcat -b events -d 2>/dev/null | grep -E 'am_proc_start|am_create_activity|am_finish_activity|am_on_resume_called' | head -n 24; logcat -d 2>/dev/null | grep -E 'Displayed com\\.gdahome|Start proc [0-9]+:com\\.gdahome|GdAHome Muro:' | grep -v 'GdAHome Muro: prossimit' | grep -v 'GdAHome Muro: accensione' | tail -n 30; echo \"-- GdAHome rimessa davanti all'accensione:\"; logcat -d 2>/dev/null | grep 'GdAHome Muro: accensione' | tail -n 8",
    );
    /* Cosa parte all'avvio, tutto: i servizi di init col loro stato, i file
     * che li dichiarano fuori da quelli di Android, le partizioni montate di
     * Sonoff, i programmi che girano adesso (non i fili del kernel) e le app
     * che si svegliano da sole all'accensione. Per togliere quello che e' di
     * Sonoff nome per nome, senza toccare quello che serve ad Android. */
    await chiedi(
      "Cosa parte all'avvio",
      [
        "echo '-- servizi:'; getprop | grep -E '^\\[init\\.svc\\.' | sed 's/^\\[init\\.svc\\.//; s/\\]: \\[/ = /; s/\\]$//' | sort",
        "echo '-- dichiarati in:'; ls /system/etc/init /vendor/etc/init /oem/etc/init / 2>/dev/null | grep -E '\\.rc$' | sort -u | tr '\\n' ' '; echo",
        "echo '-- partizioni montate:'; grep -E 'oem|smatek|STSN|stback|vendor' /proc/mounts | cut -d' ' -f1-3",
        "echo '-- programmi:'; for p in /proc/[0-9]*; do e=$(readlink $p/exe 2>/dev/null) || continue; echo \"$e\"; done | sort | uniq -c | sort -rn | head -n 60",
        "echo '-- app che partono da sole:'; cmd package query-receivers --brief -a android.intent.action.BOOT_COMPLETED 2>/dev/null | grep '/' | cut -d/ -f1 | sort -u | head -n 30",
      ].join("; "),
      true,
      40_000,
    );
    /* I bordi dello schermo, come li disegna Android: una cattura (raw, senza
     * PNG) e la luminosita' dei pixel dal bordo verso l'interno, a meta' di
     * ognuno dei quattro lati. Sul Salone a riposo si vede una striscia
     * chiara di lato: se nella cattura c'e', la disegna il software; se non
     * c'e', e' il vetro o la luce dello schermo. */
    await chiedi("Lo schermo, ai bordi", BORDI_DELLO_SCHERMO, true, 60_000);
    /* Il logo SONOFF dell'accensione, prima di Android: sui Rockchip sta
     * nella partizione «resource», insieme all'albero dei dispositivi. Qui
     * si legge e basta: quanto e' grande e cosa c'e' dentro. */
    /* Il logo dell'accensione: la partizione «resource» dei Rockchip
     * (RSCE), letta e basta. La sua tabella — nome, posto e misura di ogni
     * pezzo — e per le immagini larghezza, altezza e formato: un logo
     * GdAHome al suo posto deve avere la stessa forma. */
    await parte("Il logo dell'accensione", () => this._laPartizioneDelLogo(indirizzo), 120_000);
    /* Le partizioni: il logo dell'accensione sta in una sua (logo, resource
     * o uboot sui Rockchip), prima di Android. */
    /* Lo spazio: una copia che si ferma sempre allo stesso byte e' un
     * pannello pieno. Chi lo occupa lo dice solo root; il resto anche senza. */
    await chiedi(
      "Spazio sul pannello",
      "df -k /data 2>/dev/null | tail -n1; echo '-- le copie lasciate:'; ls -la /data/local/tmp 2>/dev/null | grep -v '^total' | head -n 20; echo '-- chi lo occupa:'; du -sk /data/app/* /data/data/* /data/media/0/* 2>/dev/null | sort -rn | head -n 12",
    );
    await chiedi(
      "Partizioni",
      "ls -l /dev/block/by-name/ /dev/block/platform/*/by-name/ 2>/dev/null | sed 's/.* \\([^ ]* -> .*\\)/\\1/' | grep -- '->' | head -n 40",
    );
    await chiedi(
      "Rete",
      /* Con la velocita' del collegamento e i pacchetti persi o rifatti:
       * una rete lenta solo verso il pannello si vede li'. */
      "ip -4 addr show wlan0 2>/dev/null | grep inet; dumpsys wifi 2>/dev/null | grep -m1 -E 'mWifiInfo'; ip route | head -n 3; echo '-- collegamento:'; iw dev wlan0 link 2>/dev/null | grep -E 'freq|signal|bitrate'; iw dev wlan0 station dump 2>/dev/null | grep -E 'rx bitrate|tx bitrate|tx retries|tx failed|rx drop'; tail -n 1 /proc/net/wireless 2>/dev/null; ip -s link show wlan0 2>/dev/null | tail -n 4",
    );
    /* Quanto ci mette il pannello a raggiungere Home Assistant: un comando
     * luce che tarda puo' essere la rete (Wi-Fi debole, pacchetti persi) o il
     * pannello. Il ping lo separa. */
    const casa = this.indirizzoDiCasa?.() || "";
    if (casa) {
      /* Anche coi pacchetti grandi: se quelli si perdono (una MTU sbagliata
       * fra la macchina di Home Assistant e la rete), i piccoli passano e i
       * trasferimenti verso il pannello si fermano. */
      await chiedi(
        "Rete verso Home Assistant",
        `ping -c 5 -i 0.3 -W 1 ${casa} | tail -n 2; echo "-- pacchetti grandi (1500 byte):"; ping -c 5 -i 0.3 -W 1 -s 1472 ${casa} | tail -n 2`,
        false,
      );
    }
    await chiedi(
      "Abbinamento",
      `ls -la /data/data/${pkg}/files/ 2>/dev/null; cat /data/data/${pkg}/files/${ESITO} 2>/dev/null`,
    );
    await chiedi(
      "Animazione d'avvio",
      "ls -la /oem/media /system/media 2>/dev/null; ls /system/gdahome-removed /data/gdahome-removed-system 2>/dev/null; df /system 2>/dev/null | tail -n1; echo '-- scritta il / acceso il:'; for f in /product/media/bootanimation.zip /oem/media/bootanimation.zip /system/media/bootanimation.zip; do [ -f $f ] && stat -c '%y %n' $f; done; u=$(cut -d. -f1 /proc/uptime); date -d @$(( $(date +%s) - u )) '+%Y-%m-%d %H:%M:%S acceso' 2>/dev/null; echo '-- cosa ha detto l animazione:'; logcat -d -s BootAnimation 2>/dev/null | tail -n 8; echo '-- impostazioni:'; getprop | grep -iE 'bootanim|boot_anim|bootlogo' | head -n 12",
    );
    /* Senza le righe di SELinux («avc: denied»): il pannello e' permissivo e
     * ne scrive una per ogni file che la diagnosi stessa legge, col nome
     * dell'app dentro. Sulle ultime 400 righe erano solo quelle, e il registro
     * vero dell'app non si vedeva piu'. */
    await chiedi(
      "Registro di GdAHome Muro",
      "logcat -d -t 3000 2>/dev/null | grep -iE 'flutter|gdahome|chromium.*(error|crash)' | grep -v 'avc: denied' | grep -v 'GdAHome Muro: prossimit' | grep -v 'GdAHome Muro: polso' | tail -n 40",
    );
    /* Se un'app si e' chiusa da sola («GdAHome has stopped»): il perche',
     * dal registro dei crash, e la WebView che Android usa e quali app sono
     * spente — senza WebView la plancia non parte. */
    await chiedi(
      "Le app che si sono chiuse",
      "logcat -d -b crash 2>/dev/null | tail -n 60; logcat -d 2>/dev/null | grep -A25 'FATAL EXCEPTION' | tail -n 60",
      false,
      40_000,
    );
    await chiedi(
      "La WebView",
      `dumpsys webviewupdate 2>/dev/null | head -n 30; echo "scelta: $(settings get global webview_provider 2>/dev/null)"; for p in com.google.android.webview com.android.webview com.android.chrome $(pm list packages 2>/dev/null | sed -n 's/^package://p' | grep -iE 'webview|chrome'); do v=$(dumpsys package $p 2>/dev/null | grep -m1 versionName | tr -d ' '); [ -n "$v" ] && echo "$p $v · $(pm path $p 2>/dev/null | head -n1)"; done; echo "-- il sistema: debuggable=$(getprop ro.debuggable) tipo=$(getprop ro.build.type) chiavi=$(getprop ro.build.tags)"; echo "-- app spente:"; pm list packages -d 2>/dev/null | sed 's/^package://'`,
      false,
    );
    await parte("Chi ha firmato la WebView", () => this._firmaDellaWebView(indirizzo), 60_000);
    /* Per il GdAHome OS senza Android: cosa del pannello si puo' riusare
     * cosi' com'e' (il kernel di Sonoff con i suoi driver di schermo, tocco,
     * Wi-Fi e grafica), quanto e' grande la partizione di ripiego
     * («recovery») dove provarlo, e se un riavvio verso di lei resta una
     * volta sola (il registro del reboot-mode, la «misc» vuota): cosi' la
     * prova si fa sul pannello vero, e staccando la corrente torna Android.
     * Solo lettura. */
    await chiedi(
      "Per GdAHome OS senza Android",
      [
        `echo "-- kernel: $(uname -r)"; echo "-- avviato con: $(tr ' ' '\\n' < /proc/cmdline | grep -vE '^$' | tr '\\n' ' ')"`,
        `echo "-- config del kernel:"; zcat /proc/config.gz 2>/dev/null | grep -E '^CONFIG_(DRM_ROCKCHIP|ROCKCHIP_DW_MIPI_DSI|DRM_PANEL_SIMPLE|FB|DEVTMPFS|BLK_DEV_INITRD|SQUASHFS|EXT4_FS|F2FS_FS|OVERLAY_FS|MODULES|INPUT_EVDEV|MALI[A-Z0-9_]*|RTL[A-Z0-9_]*|BCMDHD|AP6[A-Z0-9_]*|WL_ROCKCHIP|SND_SOC_ROCKCHIP[A-Z0-9_]*)=' | tr '\\n' ' '; [ -f /proc/config.gz ] || echo 'non esposta'; echo`,
        `echo "-- partizioni:"; for p in /dev/block/by-name/* /dev/block/platform/*/by-name/*; do [ -e "$p" ] || continue; d=$(readlink -f $p); s=$(cat /sys/class/block/\${d##*/}/size 2>/dev/null); echo "\${p##*/}=$((s / 2048))MB"; done | sort -u | tr '\\n' ' '; echo`,
        `echo "-- schermo:"; ls /sys/class/drm /dev/dri /dev/graphics 2>/dev/null | tr '\\n' ' '; echo; cat /sys/class/drm/card*-*/modes 2>/dev/null | head -n 2`,
        `echo "-- grafica:"; ls /dev 2>/dev/null | grep -iE 'mali|dri|ion|rga|vpu' | tr '\\n' ' '; echo; cat /sys/module/mali*/version /sys/module/bifrost*/version 2>/dev/null; dmesg 2>/dev/null | grep -v 'avc:' | grep -iE 'mali|bifrost|panel|dsi' | head -n 8`,
        `echo "-- tocco e tasti:"; grep -E '^N: Name' /proc/bus/input/devices 2>/dev/null`,
        `echo "-- Wi-Fi:"; ls -l /sys/class/net/wlan0/device/driver 2>/dev/null | sed 's/.*-> //'; cat /sys/class/net/wlan0/device/uevent 2>/dev/null | tr '\\n' ' '; echo; lsmod 2>/dev/null | head -n 20; echo "-- firmware e moduli:"; ls /vendor/etc/firmware /system/etc/firmware /vendor/lib/modules /system/lib/modules 2>/dev/null | head -n 40 | tr '\\n' ' '; echo`,
        `echo "-- riavvio verso il ripiego:"; for f in $(find /proc/device-tree -path '*reboot-mode*' -name 'mode-*' 2>/dev/null); do echo "\${f##*/}=$(od -An -tx1 $f 2>/dev/null | tr -d ' \\n')"; done | tr '\\n' ' '; echo; M=/dev/block/by-name/misc; [ -e $M ] || M=$(ls /dev/block/platform/*/by-name/misc 2>/dev/null | head -n 1); echo "misc: $(dd if=$M bs=64 count=1 2>/dev/null | tr -c '[:print:]' '.') · a 16K: $(dd if=$M bs=1024 skip=16 count=1 2>/dev/null | head -c 64 | tr -c '[:print:]' '.')"`,
        `echo "-- memoria:"; head -n 3 /proc/meminfo | tr -s ' ' | tr '\\n' ' '; echo; echo "-- processore: $(grep -m1 -iE 'hardware|model name' /proc/cpuinfo) · $(grep -c ^processor /proc/cpuinfo) core"`,
      ].join("; "),
      true,
      40_000,
    );
    /* La velocita' della rete per ultima: manda dei megabyte avanti e
     * indietro, e su un Wi-Fi in difficolta' tiene occupato il pannello per
     * minuti. Era a meta', e dopo di lei ogni domanda «ci ha messo troppo»
     * (l'analisi del Salone): adesso non guasta piu' le altre. */
    /* Il riposo misurato, col pannello com'era (le sue pagine gia' pronte):
     * prima del cambio di pagina, che ricarica la plancia. */
    await parte("Il riposo misurato", () => this._ilRiposoMisurato(indirizzo), 180_000);
    /* Il cambio di pagina misurato sul pannello vero: ricarica la plancia,
     * quindi va dopo tutto quello che guarda il pannello com'era. */
    await parte(
      "Il cambio di pagina (la plancia si ricarica)",
      () => this._ilCambioDiPagina(indirizzo),
      540_000,
    );
    /* Il riscaldamento delle pagine: riavvia l'app tre volte, per ultimo
     * fra le cose del pannello. */
    await parte(
      "Il riscaldamento delle pagine (l'app si riavvia tre volte)",
      () => this._ilRiscaldamentoMisurato(indirizzo),
      510_000,
    );
    if (casa) await parte("Velocita' della rete", () => this._misuraLaRete(indirizzo), 120_000);
    if (smetti() && !perso)
      righe.push(
        "== L'analisi si ferma qui ==\nCi stava mettendo troppo: le domande che restavano non le ho fatte.",
      );
    if (!lasciaCollegato) await this.adb.stacca(indirizzo);
    return righe.join("\n\n");
  }

  async sonoff({ indirizzo, avanti }) {
    try {
      const chiuso = await this._nonSiCollega(indirizzo);
      if (chiuso) return { errore: chiuso };
      avanti({ passo: 0 });
      /* Come l'installazione: lo script va sul pannello come file. Ora rimette
       * anche le app Sonoff che stavano in /data, salvate prima di toglierle. */
      await this._mandaLoScript(
        indirizzo,
        "/data/local/tmp/gda-ripristino.sh",
        scriptDelRipristino(),
      );
      const esito = await this.adb.shell(indirizzo, "sh /data/local/tmp/gda-ripristino.sh", {
        root: true,
        attesa: 3 * 60_000,
      });
      /* GdAHome OS esce, e lo schermo torna a spegnersi da solo. */
      for (const r of [
        "pm uninstall com.gdahome.os",
        "settings put system screen_off_timeout 60000",
        "settings delete global policy_control",
        "settings put global window_animation_scale 1",
        "settings put global transition_animation_scale 1",
        "settings put global animator_duration_scale 1",
      ])
        await this.adb.shell(indirizzo, r, { root: true }).catch(() => {});
      if (!/GDA_OK/.test(esito)) return { errore: "Il ripristino non e' andato a buon fine." };
      avanti({ passo: 1 });
      await this._riavvia(indirizzo);
      await this.adb.stacca(indirizzo);
      return { fatto: true };
    } catch (errore) {
      return { errore: scusa(errore) };
    }
  }
}

/* Lo script dei fili: per GdAHome Muro e per la WebView (il suo processo
 * «sandboxed»), quanto ha lavorato ogni filo in `secondi`, in percento di un
 * nucleo, i piu' occupati in cima. Dai tempi di /proc (utime+stime, in
 * centesimi di secondo), letti due volte.
 *
 * Il tempo fra le due letture e' quello vero, filo per filo (/proc/uptime,
 * anche lui in centesimi), non `secondi`: da un NSPanel la diagnosi diceva
 * «194% Compositor», che per un filo solo non puo' esistere. Le due passate
 * su qualche centinaio di fili duravano anche loro dei secondi, su quel
 * pannello piu' dell'attesa, e il lavoro di tutto quel tempo veniva diviso
 * per otto. E le letture si fanno con `read`, che la shell ha dentro: un
 * `sed` per filo erano centinaia di programmi da far partire, cioe' lavoro
 * che finiva nella misura. */
export function filiAlLavoro(pkg, secondi = 8) {
  /* La WebView: il suo processo si chiama «com.android.webview:sandboxed_process0:…»
   * (col nome del servizio dopo), e `pidof` vuole il nome esatto. Si cerca in
   * /proc; la parentesi quadra fa si' che lo script non trovi se stesso. */
  const pid = `$(pidof ${pkg}) $(for d in /proc/[0-9]*; do case "$(tr '\\0' ' ' < $d/cmdline 2>/dev/null)" in *webview:sandbox[e]*) echo \${d#/proc/};; esac; done)`;
  /* Senza awk, che su Android 8 puo' mancare: i campi di /proc/…/stat dopo il
   * nome (che puo' avere spazi), con `set --`. */
  /* Tutto con gli errori zitti: un processo che finisce mentre lo si legge
   * («can't open /proc/9895/cmdline») scriveva sugli errori, e la sezione
   * restava solo con quell'errore invece dei fili. */
  return [
    `{`,
    `T=/data/local/tmp/gda-fili`,
    /* `c`: i centesimi di lavoro del filo; `u`: i centesimi dall'avvio. */
    `cpu(){ c=; r=; read -r r < $1 || return 1; set -- \${r##*) }; c=$(( \${12:-0} + \${13:-0} )); }`,
    `ora(){ u=0; read -r u r < /proc/uptime; u=\${u%.*}\${u#*.}; }`,
    `: > $T; for p in ${pid}; do for t in /proc/$p/task/*; do cpu $t/stat && ora && echo "$p/\${t##*/} $c $u" >> $T; done; done`,
    `sleep ${secondi}`,
    `for p in ${pid}; do echo "-- $(tr '\\0' ' ' < /proc/$p/cmdline 2>/dev/null | cut -c1-60)"; for t in /proc/$p/task/*; do cpu $t/stat || continue; ora; n=; read -r n < $t/comm; set -- $(grep "^$p/\${t##*/} " $T); d=$(( c - \${2:-$c} )); e=$(( u - \${3:-$u} )); [ $d -gt 0 ] && [ $e -gt 0 ] && echo "$(( d * 100 / e ))% $n"; done | sort -rn | head -n 10; done`,
    `rm -f $T`,
    `} 2>/dev/null`,
  ].join("\n");
}

/* Il profilo della plancia detto in chiaro: quanto del tempo il filo della
 * pagina ha lavorato (script, stili, impaginazione: da Performance.getMetrics),
 * e le funzioni che si sono prese di piu', col file e la riga. */
/* La cattura dello schermo e i suoi bordi (vedi l'analisi). La cattura e'
 * nel verso dello schermo, non in quello in cui sta il pannello: i quattro
 * lati si dicono tutti. Numeri da 0 (nero) a 255 (bianco), dal pixel sul
 * bordo verso l'interno. */
export const BORDI_DELLO_SCHERMO = [
  "F=/data/local/tmp/gda-schermo.raw",
  'screencap "$F" 2>/dev/null || { echo "la cattura non riesce"; exit 0; }',
  'set -- $(od -An -tu4 -N8 "$F"); W=$1; H=$2',
  'echo "cattura ${W}x${H} · dal bordo: 0 1 2 3 4 6 8 12 16 24 32 48"',
  'px() { o=$(( 12 + ($2 * W + $1) * 4 )); set -- $(dd if="$F" bs=1 skip=$o count=3 2>/dev/null | od -An -tu1); [ $# -ge 3 ] || { echo -; return; }; echo $(( ($1 + $2 + $3) / 3 )); }',
  'for lato in sopra sotto sinistra destra; do r=""; for i in 0 1 2 3 4 6 8 12 16 24 32 48; do',
  "  case $lato in sopra) x=$((W / 2)); y=$i ;; sotto) x=$((W / 2)); y=$((H - 1 - i)) ;; sinistra) x=$i; y=$((H / 2)) ;; destra) x=$((W - 1 - i)); y=$((H / 2)) ;; esac",
  '  r="$r $(px $x $y)"; done; echo "$lato:$r"; done',
  'rm -f "$F"',
].join("\n");

/* La tabella di una partizione «resource» dei Rockchip: un'intestazione
 * «RSCE» (blocco 0, il numero delle voci a 12 byte), poi una voce per blocco:
 * «ENTR», il nome (256 byte), il blocco dove comincia e la misura in byte.
 * `null` se non e' RSCE. */
/* La forma di un'immagine Android di avvio (testata «ANDROID!»): dove
 * cominciano le sue parti, in byte e (la «second») in blocchi da 512. */
export function formaDellImmagine(buf) {
  if (!buf || buf.length < 608 || buf.toString("latin1", 0, 8) !== "ANDROID!") return null;
  const kernel = buf.readUInt32LE(8);
  const ramdisk = buf.readUInt32LE(16);
  const second = buf.readUInt32LE(24);
  const pagina = buf.readUInt32LE(36) || 2048;
  const pagine = (n) => Math.ceil(n / pagina);
  const inizioRamdisk = pagina * (1 + pagine(kernel));
  const inizioSecond = inizioRamdisk + pagina * pagine(ramdisk);
  if (inizioSecond % 512) return null;
  /* Le testate v1 e v2 (Android 9 e 10, ma anche certi Rockchip prima)
   * hanno dopo la «second» il dtbo di recovery e il dtb, e l'impronta li
   * comprende. Nella v0 a 40 c'e' un campo che vale 0. */
  const versione = buf.readUInt32LE(40);
  const legge = (o) => (buf.length >= o + 4 ? buf.readUInt32LE(o) : 0);
  const dtbo = versione === 1 || versione === 2 ? legge(1632) : 0;
  const dtb = versione === 2 ? legge(1648) : 0;
  const inizioDtbo = inizioSecond + pagina * pagine(second);
  const inizioDtb = inizioDtbo + pagina * pagine(dtbo);
  return {
    kernel,
    ramdisk,
    second,
    dtbo,
    dtb,
    pagina,
    versione,
    inizioKernel: pagina,
    inizioRamdisk,
    inizioSecond,
    inizioDtbo,
    inizioDtb,
    base: inizioSecond / 512,
    /* Fin dove serve leggere per rifare l'impronta. */
    fine: Math.max(inizioSecond + second, dtbo ? inizioDtbo + dtbo : 0, dtb ? inizioDtb + dtb : 0),
  };
}

/* L'impronta nella testata (`id`, 32 byte a 576). mkbootimg di Android la
 * fa SHA-1 di kernel, ramdisk e second, ognuno seguito dalla sua misura (e
 * dalla v1 il dtbo, dalla v2 il dtb); i Rockchip a volte con SHA-256, o con
 * piu' o meno pezzi. Si provano le ricette sulla copia e vale solo quella che
 * torna al byte con l'impronta che c'e': `valida` se una torna (o se e'
 * vuota), `ricetta` quale, `nuova` l'impronta con quella ricetta su questi
 * dati, `descrizione` per dire cosa c'e' quando nessuna torna. */
export function impronteDellImmagine(buf, ricettaNota = null) {
  const f = formaDellImmagine(buf);
  if (!f) return { valida: false, descrizione: "non e' un'immagine Android" };
  if (buf.length < f.fine) return { valida: false, descrizione: "copia piu' corta dell'immagine" };
  const id = Buffer.from(buf.subarray(576, 608));
  const vuota = id.every((b) => b === 0);
  const misura = (n) => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(n);
    return b;
  };
  const pezzi = [
    [f.inizioKernel, f.kernel],
    [f.inizioRamdisk, f.ramdisk],
    [f.inizioSecond, f.second],
    [f.inizioDtbo, f.dtbo],
    [f.inizioDtb, f.dtb],
  ];
  const calcola = ({ algoritmo, quanti, misure }) => {
    const sha = createHash(algoritmo);
    for (const [da, n] of pezzi.slice(0, quanti)) {
      sha.update(buf.subarray(da, da + n));
      if (misure) sha.update(misura(n));
    }
    const nuova = Buffer.alloc(32);
    sha.digest().copy(nuova);
    return nuova;
  };
  const ricette = [];
  for (const algoritmo of ["sha1", "sha256"])
    for (const quanti of [3, 4, 5])
      for (const misure of [true, false]) ricette.push({ algoritmo, quanti, misure });
  if (ricettaNota)
    return { valida: true, serve: !vuota, ricetta: ricettaNota, nuova: calcola(ricettaNota) };
  if (vuota) return { valida: true, serve: false, ricetta: ricette[0], nuova: calcola(ricette[0]) };
  for (const ricetta of ricette) {
    const nuova = calcola(ricetta);
    if (nuova.equals(id)) return { valida: true, serve: true, ricetta, nuova };
  }
  const coda = id.subarray(20).every((b) => b === 0) ? "20 byte (SHA-1?)" : "32 byte (SHA-256?)";
  return {
    valida: false,
    descrizione: `testata v${f.versione}, impronta di ${coda} ${id.subarray(0, 6).toString("hex")}…, kernel ${f.kernel}, ramdisk ${f.ramdisk}, second ${f.second}, dtbo ${f.dtbo}, dtb ${f.dtb}`,
  };
}

export function tabellaRsce(buf) {
  if (!buf || buf.length < 512 || buf.toString("latin1", 0, 4) !== "RSCE") return null;
  const blocchiTesta = buf[9] || 1;
  const quante = buf.readUInt32LE(12);
  const voci = [];
  for (let i = 0; i < quante; i += 1) {
    const o = (blocchiTesta + i) * 512;
    if (o + 512 > buf.length || buf.toString("latin1", o, o + 4) !== "ENTR") break;
    const nome = buf.toString("latin1", o + 4, o + 224).replace(/\0.*$/s, "");
    /* Le tabelle piu' nuove portano l'impronta del file (220 byte di nome,
     * 32 d'impronta, la sua misura): il bootloader la controlla. Nelle
     * vecchie quei byte sono la coda del nome, cioe' zeri. */
    const hashSize = buf.readUInt32LE(o + 256);
    voci.push({
      nome,
      blocco: buf.readUInt32LE(o + 260),
      byte: buf.readUInt32LE(o + 264),
      posto: blocchiTesta + i,
      hashSize: hashSize <= 32 ? hashSize : 0,
    });
  }
  return voci;
}

/* Una BMP a 256 colori, non compressa, disegnata a caratteri: `larga`
 * colonne, le righe in proporzione (un carattere e' alto il doppio di quanto
 * e' largo). Il chiaro e' «#», lo scuro e' spazio. Vuoto se non e' una BMP
 * che si sa leggere. */
export function bmpACaratteri(buf, larga = 48) {
  const m = misureBmp(buf);
  if (!m || m.bit !== 8 || m.compressione !== 0) return "";
  const dati = buf.readUInt32LE(10);
  const testa = buf.readUInt32LE(14);
  const colori = buf.readUInt32LE(46) || 256;
  const tavolozza = 14 + testa;
  const passo = Math.ceil(m.larga / 4) * 4;
  const dalBasso = buf.readInt32LE(22) > 0;
  const luce = (indice) => {
    const o = tavolozza + Math.min(indice, colori - 1) * 4;
    if (o + 2 >= buf.length) return 0;
    return 0.114 * buf[o] + 0.587 * buf[o + 1] + 0.299 * buf[o + 2];
  };
  const alta = Math.max(1, Math.round((larga * m.alta) / m.larga / 2));
  const cw = m.larga / larga;
  const ch = m.alta / alta;
  const righe = [];
  for (let r = 0; r < alta; r += 1) {
    let riga = "";
    for (let c = 0; c < larga; c += 1) {
      let massimo = 0;
      for (let y = Math.floor(r * ch); y < Math.floor((r + 1) * ch); y += 2)
        for (let x = Math.floor(c * cw); x < Math.floor((c + 1) * cw); x += 2) {
          const fila = dalBasso ? m.alta - 1 - y : y;
          const o = dati + fila * passo + x;
          if (o < buf.length) massimo = Math.max(massimo, luce(buf[o]));
        }
      riga += massimo > 160 ? "#" : massimo > 90 ? "+" : massimo > 40 ? "." : " ";
    }
    righe.push(`  |${riga}|`);
  }
  return righe.join("\n");
}

/* Le misure di una BMP dalla sua intestazione. */
export function misureBmp(buf) {
  if (!buf || buf.length < 34 || buf.toString("latin1", 0, 2) !== "BM") return null;
  return {
    larga: buf.readInt32LE(18),
    alta: Math.abs(buf.readInt32LE(22)),
    bit: buf.readUInt16LE(28),
    compressione: buf.readUInt32LE(30),
  };
}

/* Eseguito dentro la pagina del pannello (`_alMicroscopio`): la misura della
 * finestra, se qualcosa sborda a destra, e gli elementi che stanno negli
 * ultimi pixel del bordo destro, a tre altezze, con la loro misura. */
/* Una parte dell'analisi che non risponde non deve fermare tutte le altre:
 * passato il tempo, al suo posto si scrive che ci ha messo troppo, e
 * l'analisi va avanti. («Misuro il pannello e la rete… 5407 s»: la misura
 * della plancia era rimasta appesa a una presa che non rispondeva.) */
export function entro(lavoro, ms) {
  let timer;
  const scaduto = new Promise((ok) => {
    timer = setTimeout(() => ok(`? ci ha messo troppo (piu' di ${Math.round(ms / 1000)} s)`), ms);
    timer.unref?.();
  });
  return Promise.race([
    Promise.resolve(lavoro).catch((e) => `? ${e?.message || e}`),
    scaduto,
  ]).finally(() => clearTimeout(timer));
}

export const GUARDA_IL_BORDO = `(() => {
  const w = innerWidth, h = innerHeight, d = document.documentElement;
  const nome = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") +
    (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\\s+/).slice(0, 3).join(".") : "");
  const righe = ["finestra " + w + "x" + h + " · pagina larga " + d.scrollWidth + " · classi " + d.className];
  for (const y of [0.25, 0.5, 0.75]) for (const x of [w - 1, w - 4, w - 10]) {
    const tutti = document.elementsFromPoint(x, Math.round(h * y)).slice(0, 3);
    righe.push(x + "," + Math.round(h * y) + ": " + tutti.map((e) => {
      const r = e.getBoundingClientRect();
      return nome(e) + " [" + Math.round(r.left) + "-" + Math.round(r.right) + "]";
    }).join(" > "));
  }
  return righe.join("\\n");
})()`;

/* Quanti telai si tengono al piu' in otto secondi: una casa che ne manda
 * mille al secondo non deve riempire la memoria dell'add-on. */
const TELAI_AL_PIU = 20_000;
/* Da quanti caratteri in su una risposta alla pagina si nomina: sopra, non e'
 * un cambio di stato — e' una foto, un'istantanea, tutti gli stati. */
const RISPOSTA_GROSSA = 50_000;

const virgola = (n, cifre = 1) => Number(n).toFixed(cifre).replace(".", ",");
const inKB = (byte) => `${virgola(byte / 1024)} KB`;

/* I cambi di stato dentro i telai arrivati alla pagina: di chi, su quale
 * presa, quanto pesano, e un segno per riconoscere lo stesso cambio arrivato
 * due volte (lo stesso stato, della stessa entita', dello stesso istante). */
export function cambiDiStato(telai = []) {
  const cambi = [];
  for (const t of telai) {
    if (t.verso !== "giu" || !t.testo.includes('"state_changed"')) continue;
    let m;
    try {
      m = JSON.parse(t.testo);
    } catch (_e) {
      continue;
    }
    const dati = m?.event?.data;
    if (m?.type !== "event" || m.event?.event_type !== "state_changed" || !dati?.entity_id)
      continue;
    cambi.push({
      presa: t.presa,
      entita: String(dati.entity_id),
      byte: Buffer.byteLength(t.testo),
      segno: `${dati.entity_id}|${dati.new_state?.last_updated ?? ""}|${dati.new_state?.state ?? ""}|${m.event.time_fired ?? ""}`,
    });
  }
  return cambi;
}

/* Quello che e' passato sulle prese della pagina in `secondi`, detto in
 * chiaro: quanti messaggi e quanti byte al secondo, quanti erano cambi di
 * stato, quanti arrivati due volte (due sottoscrizioni uguali), e quanti per
 * entita' che il pannello non guarda — che e' la roba che ha attraversato il
 * Wi-Fi, e' stata aperta dall'app e letta dalla pagina per niente.
 * `guardate`: gli identificativi che la pagina ha detto di guardare, o `null`
 * se non lo si e' saputo. */
export function riassuntoDelTraffico(telai = [], secondi = 8, guardate = null) {
  if (!telai.length) return "nessun messaggio sulle prese della pagina";
  const giu = telai.filter((t) => t.verso === "giu");
  const su = telai.filter((t) => t.verso === "su");
  const byteGiu = giu.reduce((n, t) => n + Buffer.byteLength(t.testo), 0);
  const prese = new Set(telai.map((t) => t.presa));
  const righe = [
    `${prese.size} ${prese.size === 1 ? "presa" : "prese"} · alla pagina ${virgola(giu.length / secondi)} messaggi/s, ${inKB(byteGiu / secondi)}/s · dalla pagina ${virgola(su.length / secondi)} messaggi/s`,
  ];
  /* Le risposte grosse, e a quale domanda: una foto della cornice che torna
   * dalla casa a ogni giro pesa come mille cambi di stato. La domanda e'
   * l'ultima partita sulla stessa presa. */
  const chiesto = new Map();
  const grosse = [];
  for (const t of telai) {
    if (t.verso === "su") {
      chiesto.set(t.presa, (/"type"\s*:\s*"([^"]{1,80})"/.exec(t.testo) || [])[1] || "?");
    } else if (t.testo.length >= RISPOSTA_GROSSA) {
      grosse.push({ tipo: chiesto.get(t.presa) || "?", byte: Buffer.byteLength(t.testo) });
    }
  }
  if (grosse.length)
    righe.push(
      `risposte grosse: ${grosse
        .sort((a, b) => b.byte - a.byte)
        .slice(0, 4)
        .map((g) => `${g.tipo} ${inKB(g.byte)}`)
        .join(", ")}`,
    );
  const cambi = cambiDiStato(telai);
  if (!cambi.length) return [...righe, "nessun cambio di stato"].join("\n");
  const diversi = new Set(cambi.map((c) => c.segno)).size;
  const entita = new Map();
  for (const c of cambi) {
    const e = entita.get(c.entita) || entita.set(c.entita, { n: 0, byte: 0 }).get(c.entita);
    e.n += 1;
    e.byte += c.byte;
  }
  const preseAbbonate = new Set(cambi.map((c) => c.presa)).size;
  /* I doppioni sulla stessa presa sono due sottoscrizioni uguali dello
   * stesso pezzo di pagina (un errore); quelli tra prese diverse sono pezzi
   * diversi che ascoltano ognuno per se'. */
  const stessaPresa = cambi.length - new Set(cambi.map((c) => `${c.presa}|${c.segno}`)).size;
  righe.push(
    `cambi di stato: ${cambi.length} in ${secondi} s (${virgola(cambi.length / secondi)}/s) di ${entita.size} entita', su ${preseAbbonate} ${preseAbbonate === 1 ? "presa" : "prese"}`,
    cambi.length > diversi
      ? `arrivati piu' di una volta: ${cambi.length - diversi} su ${cambi.length} (lo stesso cambio su piu' sottoscrizioni: in casa ne sono successi ${diversi}); sulla stessa presa: ${stessaPresa}`
      : "nessuno arrivato due volte",
  );
  if (Array.isArray(guardate)) {
    const si = new Set(guardate);
    const fuori = cambi.filter((c) => !si.has(c.entita));
    const byteFuori = fuori.reduce((n, c) => n + c.byte, 0);
    const byteCambi = cambi.reduce((n, c) => n + c.byte, 0);
    righe.push(
      `per entita' che il pannello non mostra e non ha in configurazione: ${fuori.length} su ${cambi.length} (${Math.round((fuori.length / cambi.length) * 100)}%), ${inKB(byteFuori / secondi)}/s su ${inKB(byteCambi / secondi)}/s`,
    );
  } else righe.push("quali entita' guarda il pannello: la pagina non l'ha detto");
  /* Chi parla di piu': per dominio, e i primi cinque per nome. */
  const domini = new Map();
  for (const [id, e] of entita)
    domini.set(id.split(".")[0], (domini.get(id.split(".")[0]) || 0) + e.n);
  righe.push(
    `per dominio: ${[...domini.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([d, n]) => `${d} ${n}`)
      .join(", ")}`,
    `chi parla di piu': ${[...entita.entries()]
      .sort((a, b) => b[1].n - a[1].n)
      .slice(0, 5)
      .map(([id, e]) => `${id} ${e.n}`)
      .join(", ")}`,
  );
  return righe.join("\n");
}

/* Eseguita dentro la pagina (`_alMicroscopio`), con l'elenco delle entita'
 * di cui si e' parlato: torna quelle che la pagina guarda — in vista sul
 * pannello a muro (`__DM_ENTITA_IN_VISTA__`) o nella sua configurazione (il
 * cancello degli stati, `core/state-event-gate.js`). */
export const QUALI_GUARDA = `function (ids) {
  var vista = typeof window.__DM_ENTITA_IN_VISTA__ === "function" ? window.__DM_ENTITA_IN_VISTA__ : function () { return false; };
  var configurate = null;
  try { configurate = window.DashboardModernEnergyService.broker.__dmStateEventGate.currentInterests(); } catch (e) {}
  return ids.filter(function (id) {
    try { return Boolean(vista(id)) || Boolean(configurate && configurate.has(id)); } catch (e) { return false; }
  });
}`;

/* Eseguite dentro la pagina all'inizio e alla fine della misura: chi chiede
 * fotogrammi. Una pagina ferma non ne chiede; una che ha un'animazione in
 * corso — anche una che non si vede — o un giro di `requestAnimationFrame`
 * sveglia il suo filo sessanta volte al secondo, senza script e senza
 * impaginazione: e' lavoro che il profilo qui sopra non mostra. La prima
 * conta le chiamate a `requestAnimationFrame` (e chi le fa); la seconda
 * rimette tutto com'era e dice anche le animazioni in corso. */
export const SPIA_CHI_SI_MUOVE = `(() => {
  if (window.__gdaSpia) return;
  const vera = window.requestAnimationFrame;
  const spia = { vera, chiamate: 0, chi: {} };
  window.__gdaSpia = spia;
  window.requestAnimationFrame = function (fatto) {
    spia.chiamate += 1;
    if (spia.chiamate <= 400) {
      const riga = String(new Error().stack || "").split("\\n")[2] || "?";
      const dove = (riga.match(/([^/\\s(]+:\\d+):\\d+\\)?$/) || [])[1] || riga.trim().slice(0, 60);
      spia.chi[dove] = (spia.chi[dove] || 0) + 1;
    }
    return vera.call(window, fatto);
  };
})()`;

export const CHI_SI_E_MOSSO = `(() => {
  const spia = window.__gdaSpia;
  if (spia) { window.requestAnimationFrame = spia.vera; delete window.__gdaSpia; }
  const nome = (e) => !e ? "?" : e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") +
    (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\\s+/).slice(0, 2).join(".") : "");
  let animazioni = [];
  try {
    animazioni = document.getAnimations().filter((a) => a.playState === "running").map((a) => {
      const tempi = (a.effect && a.effect.getTiming && a.effect.getTiming()) || {};
      const su = a.effect && a.effect.target;
      return {
        nome: a.animationName || a.transitionProperty || "script",
        su: nome(su),
        senzaFine: tempi.iterations === Infinity,
        ms: Math.round(Number(tempi.duration) || 0),
        siVede: su && su.checkVisibility ? su.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : null,
      };
    });
  } catch (e) {}
  return {
    fotogrammiChiesti: spia ? spia.chiamate : null,
    chi: spia ? spia.chi : {},
    animazioni: animazioni.slice(0, 12),
    quanteAnimazioni: animazioni.length,
    smil: document.querySelectorAll("animate,animateTransform,animateMotion").length,
    video: Array.from(document.querySelectorAll("video")).filter((v) => !v.paused).length,
    nascosta: document.hidden,
  };
})()`;

/* Quello che ha detto `CHI_SI_E_MOSSO`, in chiaro. */
export function chiSiMuove(detto, secondi = 8) {
  if (!detto || typeof detto !== "object") return String(detto ?? "?");
  const righe = [];
  if (detto.fotogrammiChiesti == null) righe.push("requestAnimationFrame: non contato");
  else if (!detto.fotogrammiChiesti) righe.push("requestAnimationFrame: nessuna chiamata");
  else
    righe.push(
      `requestAnimationFrame: ${detto.fotogrammiChiesti} chiamate in ${secondi} s (${virgola(detto.fotogrammiChiesti / secondi)}/s) — ${Object.entries(
        detto.chi || {},
      )
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([dove, n]) => `${dove} ${n}`)
        .join(", ")}`,
    );
  if (!detto.quanteAnimazioni) righe.push("animazioni in corso: nessuna");
  else {
    righe.push(
      `animazioni in corso: ${detto.quanteAnimazioni} (ognuna sveglia il filo della pagina a ogni fotogramma)`,
    );
    for (const a of detto.animazioni || [])
      righe.push(
        `  ${a.nome} su ${a.su} · ${a.senzaFine ? "senza fine" : `${a.ms} ms`}${a.siVede === false ? " · non si vede" : ""}`,
      );
  }
  if (detto.smil) righe.push(`animazioni dentro i disegni (SMIL): ${detto.smil}`);
  if (detto.video) righe.push(`video che vanno: ${detto.video}`);
  if (detto.nascosta) righe.push("la pagina si dice nascosta");
  return righe.join("\n");
}

/* Le righe «GdAHome Muro: polso {…}» del registro (le scrive l'app del
 * pannello una volta al minuto, `app/lib/muro/polso_del_muro.dart`), dette in
 * chiaro. I conti salgono dall'avvio dell'app: dalle ultime due righe esce
 * quanto e' passato nell'ultimo minuto, al secondo. Con una riga sola, la
 * media dall'avvio. */
export function leggiIlPolso(registro) {
  const lette = [];
  for (const riga of String(registro ?? "").split("\n")) {
    const da = riga.indexOf("GdAHome Muro: polso ");
    if (da < 0) continue;
    try {
      const letto = JSON.parse(riga.slice(da + "GdAHome Muro: polso ".length));
      if (letto && typeof letto === "object" && Number.isFinite(letto.t)) lette.push(letto);
    } catch (_e) {
      /* Una riga tagliata dal registro: si salta. */
    }
  }
  if (!lette.length)
    return "nessuna riga nel registro: serve un'app del pannello che lo scrive (una al minuto), accesa da almeno un minuto";
  const ora = lette.at(-1);
  let prima = lette.length > 1 ? lette.at(-2) : null;
  /* L'app e' ripartita fra le due righe: i conti sono ricominciati. */
  if (prima && (prima.t >= ora.t || prima.buste > ora.buste)) prima = null;
  const s = Math.max(1, prima ? ora.t - prima.t : ora.t);
  const d = (nome) => (Number(ora[nome]) || 0) - (prima ? Number(prima[nome]) || 0 : 0);
  const alS = (nome) => virgola(d(nome) / s);
  const durata = (t) => (t >= 3600 ? `${virgola(t / 3600)} h` : `${Math.round(t / 60)} min`);
  const righe = [
    prima
      ? `in ${s} s (app accesa da ${durata(ora.t)}):`
      : `in media dall'avvio dell'app (${durata(ora.t)}): una riga sola nel registro`,
    `dalla casa: ${alS("buste")} buste/s · ${inKB(d("car") / s)}/s sul filo${d("buste") > 0 ? ` (in media ${inKB(d("car") / d("buste"))} a busta)` : ""} · ${alS("msg")} messaggi/s, ${inKB(d("byte") / s)}/s una volta aperti · alla casa ${alS("su")} messaggi/s`,
    `alla pagina: ${alS("pag")} messaggi/s, ${inKB(d("pag_byte") / s)}/s · dalla pagina ${alS("pag_su")} messaggi/s`,
    `la pagina ha aperto ${d("prese")} prese e fatto ${d("http")} richieste · script dall'app alla pagina: ${d("script")} · parole dalla pagina all'app: ${d("parole")} · letture dei sensori: ${d("sensori")}`,
    `Flutter nell'ultimo minuto: ${Number(ora.fot) || 0} fotogrammi (${Number(ora.lenti) || 0} lenti) · blocchi del filo principale: ${Number(ora.blocchi) || 0}${ora.blocchi ? ` (il peggiore ${Number(ora.blocco_max) || 0} ms)` : ""}`,
  ];
  const lavori = [];
  for (const [cosa, adesso] of Object.entries(ora.lavori || {})) {
    if (!Array.isArray(adesso)) continue;
    const allora = prima?.lavori?.[cosa];
    /* I lavori si azzerano quando il filo rientra in casa: se il numero e'
     * sceso, vale quello di adesso. */
    const daZero = !Array.isArray(allora) || allora[0] > adesso[0];
    const quante = adesso[0] - (daZero ? 0 : allora[0]);
    const ms = adesso[1] - (daZero ? 0 : allora[1]);
    if (quante > 0)
      lavori.push(`${cosa} ${quante}x ${ms} ms (${virgola(ms / quante, 2)} ms l'uno)`);
  }
  if (lavori.length) righe.push(`lavori: ${lavori.join("; ")}`);
  return righe.join("\n");
}

/* Lo script dei fotogrammi: quanti ne escono in `secondi`, letti due volte.
 * Sulla finestra di Android (`dumpsys gfxinfo`, «Total frames rendered»):
 * con la plancia nella tessitura di Flutter, ogni volta che la WebView
 * ridisegna passa di li'. E sulla superficie di Flutter (`SurfaceFlinger
 * --latency`, che tiene gli ultimi 127): ogni fotogramma che Flutter
 * ricompone. A schermo fermo ci si aspetta pochi fotogrammi in tutti e due. */
export function fotogrammiAlLavoro(pkg, secondi = 8) {
  return [
    `{`,
    `tot(){ dumpsys gfxinfo ${pkg} 2>/dev/null | grep -m1 'Total frames rendered' | tr -dc '0-9'; }`,
    `L=$(dumpsys SurfaceFlinger --list 2>/dev/null | grep -m1 "SurfaceView.*${pkg}")`,
    `a=$(tot)`,
    `[ -n "$L" ] && dumpsys SurfaceFlinger --latency-clear "$L" >/dev/null 2>&1`,
    `sleep ${secondi}`,
    `b=$(tot)`,
    `echo "finestra di Android (WebView): $(( \${b:-0} - \${a:-0} )) fotogrammi in ${secondi} s (in tutto \${b:-?})"`,
    `if [ -n "$L" ]; then n=$(dumpsys SurfaceFlinger --latency "$L" 2>/dev/null | tail -n +2 | grep -c '[1-9]'); echo "superficie di Flutter: $n fotogrammi in ${secondi} s (ne tiene 127 al piu') · $L"; else echo "superficie di Flutter: non trovata"; fi`,
    `} 2>/dev/null`,
  ].join("\n");
}

export function riassuntoDelProfilo(profile, prima = {}, dopo = {}, secondi = 8) {
  const righe = [];
  const quota = (nome) => {
    const d = (Number(dopo[nome]) || 0) - (Number(prima[nome]) || 0);
    return `${Math.round((d / secondi) * 100)}%`;
  };
  if (dopo.TaskDuration != null)
    righe.push(
      /* `TaskDuration` conta anche il lavoro del microscopio stesso: quello vero
       * della plancia e' lo script, piu' stili e impaginazione. */
      `filo della pagina: script ${quota("ScriptDuration")}, stili ${quota("RecalcStyleDuration")}, impaginazione ${quota("LayoutDuration")} (compiti col microscopio acceso: ${quota("TaskDuration")})`,
    );
  const nodi = new Map((profile?.nodes || []).map((n) => [n.id, n]));
  const proprio = new Map();
  let totale = 0;
  const campioni = profile?.samples || [];
  const passi = profile?.timeDeltas || [];
  for (let i = 0; i < campioni.length; i += 1) {
    const d = Math.max(0, Number(passi[i + 1] ?? passi[i]) || 0);
    totale += d;
    const nodo = nodi.get(campioni[i]);
    const cf = nodo?.callFrame || {};
    const file = String(cf.url || "")
      .split("/")
      .pop()
      .split("?")[0];
    const chiave = file
      ? `${cf.functionName || "(anonima)"} ${file}:${(cf.lineNumber ?? -1) + 1}`
      : cf.functionName || "(?)";
    proprio.set(chiave, (proprio.get(chiave) || 0) + d);
  }
  if (!totale) return [...righe, "nessun campione"].join("\n");
  const ordinate = [...proprio.entries()].sort((a, b) => b[1] - a[1]);
  const fermo = proprio.get("(idle)") || 0;
  righe.push(`a riposo: ${Math.round((fermo / totale) * 100)}% del tempo`);
  for (const [chi, t] of ordinate.filter(([k]) => k !== "(idle)").slice(0, 15))
    righe.push(
      `${((t / totale) * 100).toFixed(1).padStart(5)}%  ${Math.round(t / 1000)} ms  ${chi}`,
    );
  return righe.join("\n");
}

/* «2026-11-27_1542»: si legge, e si ordina da se'. */
function dataPerCartella(d) {
  const due = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}_${due(d.getHours())}${due(d.getMinutes())}`;
}

/* Le linguette delle pagine del pannello a muro, una per pagina (la barra
 * in alto e il menu di lato possono averle tutte e due). Con le «Pagine
 * tenute pronte» ogni pagina messa via ha ancora le sue: si guardano quelle
 * dello strato in vista (`.mu-strato` senza `.mu-via`). */
const LE_LINGUETTE_DEL_MURO = `(() => {
  const viste = new Map();
  for (const b of (document.querySelector(".mu-strato:not(.mu-via)") || document).querySelectorAll("[data-mu-pagina]")) {
    const i = Number(b.dataset.muPagina);
    if (!Number.isFinite(i) || viste.has(i)) continue;
    viste.set(i, { i, nome: b.getAttribute("aria-label") || b.textContent.trim() || "pagina " + i, si: b.classList.contains("si") });
  }
  return [...viste.values()].sort((a, b) => a.i - b.i);
})()`;

/* Una pagina che la prima volta ci mette piu' di cosi' a comparire si rifa'
 * togliendo un effetto alla volta ([PROVE_DEL_DISEGNO]). */
const PRIMA_VOLTA_LENTA_MS = 2000;

/* Le prove su cosa costa disegnare: lo stile messo solo per la prova, dopo
 * la ricarica e prima di entrare nella pagina. La prima e' la pagina com'e',
 * per confronto. */
const PROVE_DEL_DISEGNO = Object.freeze([
  { nome: "com'e'", stile: "" },
  { nome: "senza i disegni (svg)", stile: "svg{visibility:hidden!important}" },
  {
    nome: "senza ombre e filtri",
    stile:
      "*,*::before,*::after{box-shadow:none!important;text-shadow:none!important;filter:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}",
  },
  {
    nome: "senza sfumature",
    stile: "*,*::before,*::after{background-image:none!important}",
  },
  { nome: "senza immagini", stile: "img,video,canvas{visibility:hidden!important}" },
  { nome: "senza angoli tondi", stile: "*,*::before,*::after{border-radius:0!important}" },
]);

/* Le prove del riposo: lo stile messo solo per i secondi della misura. La
 * prima e l'ultima sono il riposo com'e': fra le due si vede quanto balla la
 * misura da sola. */
export const PROVE_DEL_RIPOSO = Object.freeze([
  { chiave: "prima", nome: "com'e'", stile: "" },
  {
    chiave: "pagine",
    nome: "con le pagine messe via tutte spente",
    stile: "#dm-muro .mu-strato.mu-via{content-visibility:hidden!important}",
  },
  {
    chiave: "tele",
    nome: "senza quello che si muove (la neve, i disegni delle feste)",
    stile: "#dm-muro canvas{display:none!important}",
  },
  { chiave: "dopo", nome: "com'e', di nuovo", stile: "" },
]);

/* Eseguita dentro la pagina: mette (o toglie, se vuoto) lo stile della prova. */
export function stileDellaProva(stile = "") {
  return `(() => { document.getElementById("dm-prova-del-riposo")?.remove(); const stile = ${JSON.stringify(String(stile))}; if (stile) { const s = document.createElement("style"); s.id = "dm-prova-del-riposo"; s.textContent = stile; document.head.appendChild(s); } return true; })()`;
}

/* Eseguita dentro la pagina: che cosa c'e' a schermo e sotto, a riposo. */
export const COSA_C_E_A_RIPOSO = `(() => {
  const messi = [...document.querySelectorAll("#dm-muro .mu-strato.mu-via")].filter((s) => s.childElementCount);
  return {
    riposo: !!document.querySelector('[data-mu-fa="sveglia"]'),
    messiVia: messi.length,
    dipinti: messi.filter((s) => getComputedStyle(s).contentVisibility !== "hidden").length,
    tele: document.querySelectorAll("#dm-muro canvas").length,
    nodi: document.getElementsByTagName("*").length,
  };
})()`;

export function cosaCEARiposo(detto) {
  if (!detto || typeof detto !== "object") return "a riposo: non ho potuto guardare la pagina";
  if (!detto.riposo) return "il pannello non e' andato a riposo";
  const sotto = detto.messiVia
    ? `${detto.messiVia} pagine tenute pronte sotto, ${detto.dipinti} dipinte`
    : "nessuna pagina tenuta pronta sotto";
  return `a riposo: ${sotto} · ${detto.tele} tele che si disegnano · ${detto.nodi} pezzi in pagina`;
}

/** Quello che dice [filiAlLavoro], in numeri: del processo della WebView il
 * compositore, il filo della pagina e la somma dei fili elencati; dell'app
 * la somma. Percento di un core. */
export function lavoroDeiFili(detto) {
  const misura = { compositore: null, pagina: null, webview: null, app: null };
  let dove = "";
  for (const riga of String(detto || "").split("\n")) {
    if (riga.startsWith("-- ")) {
      dove = /webview/.test(riga) ? "webview" : "app";
      misura[dove] ??= 0;
      continue;
    }
    const letta = riga.match(/^(\d+)% (.*)$/);
    if (!letta || !dove) continue;
    const quanto = Number(letta[1]);
    misura[dove] += quanto;
    if (dove !== "webview") continue;
    if (letta[2].trim() === "Compositor") misura.compositore = quanto;
    else if (letta[2].trim() === "CrRendererMain") misura.pagina = quanto;
  }
  /* Il processo c'era ma quei due fili non hanno lavorato abbastanza da
   * comparire: zero, non «non misurato». */
  if (misura.webview !== null) {
    misura.compositore ??= 0;
    misura.pagina ??= 0;
  }
  return misura;
}

/** Una riga per una prova del riposo. */
export function rigaDelRiposo(nome, misura, secondi = 6) {
  if (!misura || misura.webview === null || misura.webview === undefined)
    return `${nome}: non misurata (la WebView non si e' lasciata leggere)`;
  const chiesti =
    misura.fotogrammi === null || misura.fotogrammi === undefined
      ? ""
      : ` · ${misura.fotogrammi} fotogrammi chiesti in ${secondi} s`;
  return `${nome}: compositore ${misura.compositore}% · filo della pagina ${misura.pagina}% · tutta la WebView ${misura.webview}% · l'app ${misura.app ?? "?"}%${chiesti}`;
}

/** Il verdetto: che cosa pesa a riposo. Una prova «pesa» se toglie al
 * compositore almeno dieci punti e un terzo del suo lavoro, e piu' di quanto
 * la misura balla da sola (la differenza fra i due «com'e'»): servono tutti
 * e due. */
export function verdettoDelRiposo(prove = []) {
  const di = (chiave) => prove.find((p) => p.chiave === chiave)?.misura;
  const letto = (m) => (m && m.webview !== null && m.webview !== undefined ? m.compositore : null);
  const prima = letto(di("prima"));
  const dopo = letto(di("dopo"));
  if (prima === null && dopo === null) return "Verdetto: non misurato.";
  /* Con un solo «com'e'» non si sa quanto balla la misura da sola: una
   * differenza potrebbe essere il pannello che in quel momento faceva altro.
   * Si dice quanto lavora, non che cosa pesa. */
  if (prima === null || dopo === null)
    return `Verdetto: a riposo il compositore sta al ${prima ?? dopo}% di un core, ma una delle due misure «com'e'» manca: che cosa pesa non si puo' dire. Conviene rifare l'analisi.`;
  const base = (prima + dopo) / 2;
  const balla = Math.abs(prima - dopo);
  if (base < 15)
    return `Verdetto: a riposo il compositore lavora poco (${Math.round(base)}% di un core): qui non c'e' da togliere.`;
  const pesa = (chiave) => {
    const c = letto(di(chiave));
    if (c === null) return null;
    const tolto = base - c;
    return tolto >= 10 && tolto >= base / 3 && tolto > balla ? Math.round(tolto) : 0;
  };
  const pagine = pesa("pagine");
  const tele = pesa("tele");
  const detti = [];
  if (pagine) detti.push(`le pagine tenute pronte sotto il riposo (${pagine} punti in meno senza)`);
  if (tele) detti.push(`quello che si muove sul riposo (${tele} punti in meno senza)`);
  if (detti.length)
    return `Verdetto: a riposo il compositore sta al ${Math.round(base)}% di un core. ${pagine ? "Pesano" : "Pesa"} ${detti.join(" e ")}.`;
  return `Verdetto: a riposo il compositore sta al ${Math.round(base)}% di un core, e non scende ne' spegnendo le pagine sotto ne' togliendo quello che si muove (fra una misura e l'altra balla di ${balla} punti): il lavoro e' altrove.`;
}

/** Il tempo della scheda video a disegnare i pezzi della pagina, in ms: la
 * somma dei `RasterDecoderImpl::DoEndRasterCHROMIUM` della traccia. */
export function tempoNellaSchedaVideo(eventi = []) {
  let us = 0;
  for (const e of eventi)
    if (e.ph === "X" && e.name === "RasterDecoderImpl::DoEndRasterCHROMIUM") us += e.dur || 0;
  return Math.round(us / 1000);
}

/** Una riga per una prova del disegno: quanto ci mette a comparire, il
 * fotogramma piu' lungo e il tempo della scheda video. */
export function rigaDellaProva(nome, misura, eventi = []) {
  if (!misura || misura.errore) return `${nome}: non misurata (${misura?.errore || "?"})`;
  return `${nome}: a schermo in ${misura.fine} ms · il fotogramma piu' lungo ${misura.lungo} ms · scheda video ${tempoNellaSchedaVideo(eventi)} ms`;
}

/* Eseguita dentro la pagina: se la plancia e' a riposo, il tocco che la
 * sveglia. Torna vero se l'ha svegliata. */
const SVEGLIA_IL_MURO = `(async () => {
  const riposo = document.querySelector('[data-mu-fa="sveglia"]');
  if (!riposo) return false;
  riposo.click();
  await new Promise((r) => setTimeout(r, 1500));
  return true;
})()`;

/* Quello che la traccia del cambio di pagina raccoglie: il filo della pagina
 * (script, stili, impaginazione, disegno), i fotogrammi, il rasterizzatore e
 * le immagini, la scheda video. */
const CATEGORIE_DEL_CAMBIO = Object.freeze([
  "devtools.timeline",
  "disabled-by-default-devtools.timeline.frame",
  "blink.image_decode",
  "cc",
  "gpu",
  "viz",
]);

/* Eseguita dentro la pagina: il tocco sulla linguetta della pagina `i`, poi
 * si aspetta che la pagina smetta di cambiare (400 ms senza modifiche) e che
 * escano due fotogrammi. Torna i tempi, in millisecondi dal tocco, e il
 * fotogramma piu' lungo nel frattempo.
 *
 * «A schermo» e' il secondo fotogramma dopo l'ultima modifica: non la fine
 * dell'attesa, che si portava dietro i suoi 400 ms di silenzio e faceva
 * leggere mezzo secondo dove la pagina era arrivata in un decimo. «Primo»
 * e' il primo fotogramma dopo il tocco: quando il dito vede qualcosa. */
const CONTO_DEI_FOTOGRAMMI = `let vivo = true, primo = 0, segnata = -1, dopo = 0, aSchermo = 0;
  const giro = (t) => { if (!vivo) return; fotogrammi++; lungo = Math.max(lungo, t - prima); prima = t; if (!primo) primo = t - t0; if (t > ultima) { if (segnata !== ultima) { segnata = ultima; dopo = 0; } if (++dopo === 2) aSchermo = t - t0; } requestAnimationFrame(giro); };`;

export function misuraIlCambio(i) {
  return `(async () => {
  const vista = () => document.querySelector(".mu-strato:not(.mu-via)") || document;
  let tasto = vista().querySelector('[data-mu-pagina="${Number(i)}"]');
  const riposo = tasto ? null : document.querySelector('[data-mu-fa="sveglia"]');
  if (riposo) {
    riposo.click();
    await new Promise((r) => setTimeout(r, 1500));
    tasto = vista().querySelector('[data-mu-pagina="${Number(i)}"]');
  }
  if (!tasto) return { errore: "linguetta sparita" };
  const t0 = performance.now();
  let ultima = t0, fotogrammi = 0, lungo = 0, prima = t0;
  ${CONTO_DEI_FOTOGRAMMI}
  requestAnimationFrame(giro);
  const mo = new MutationObserver(() => { ultima = performance.now(); });
  mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  tasto.click();
  const tocco = performance.now() - t0;
  await new Promise((r) => setTimeout(r, 50));
  while (performance.now() - ultima < 400 && performance.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 50));
  mo.disconnect();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  vivo = false;
  return { tocco: Math.round(tocco), primo: Math.round(primo), pronta: Math.round(ultima - t0), fine: Math.round(segnata === ultima && dopo >= 2 ? aSchermo : performance.now() - t0), fotogrammi, lungo: Math.round(lungo), nodi: document.getElementsByTagName("*").length };
})()`;
}

/* «Sono ancora lenti anche nel togliersi dallo standby.» Il cambio di pagina
 * si misurava, il risveglio no: qui il pannello si manda a riposo (come dopo
 * i suoi minuti di quiete) e poi lo si tocca, con la stessa misura del cambio
 * di pagina. */
export const VAI_A_RIPOSO = `(() => {
  if (document.querySelector('[data-mu-fa="sveglia"]')) return true;
  if (typeof window.dmMuro?.riposa !== "function") return false;
  window.dmMuro.riposa();
  return true;
})()`;

/* Eseguita dentro la pagina: il tocco sul riposo, poi si aspetta che la
 * pagina smetta di cambiare e che escano due fotogrammi, come per il cambio
 * di pagina. */
export function misuraIlRisveglio() {
  return `(async () => {
  const riposo = document.querySelector('[data-mu-fa="sveglia"]');
  if (!riposo) return { errore: "il pannello non e' a riposo" };
  const t0 = performance.now();
  let ultima = t0, fotogrammi = 0, lungo = 0, prima = t0;
  ${CONTO_DEI_FOTOGRAMMI}
  requestAnimationFrame(giro);
  const mo = new MutationObserver(() => { ultima = performance.now(); });
  mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  riposo.click();
  const tocco = performance.now() - t0;
  await new Promise((r) => setTimeout(r, 50));
  while (performance.now() - ultima < 400 && performance.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 50));
  mo.disconnect();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  vivo = false;
  if (document.querySelector('[data-mu-fa="sveglia"]')) return { errore: "il pannello e' rimasto a riposo" };
  return { tocco: Math.round(tocco), primo: Math.round(primo), pronta: Math.round(ultima - t0), fine: Math.round(segnata === ultima && dopo >= 2 ? aSchermo : performance.now() - t0), fotogrammi, lungo: Math.round(lungo), nodi: document.getElementsByTagName("*").length };
})()`;
}

const ms = (secondi) => Math.round((Number(secondi) || 0) * 1000);

/** Il riscaldamento misurato: ogni pagina la prima volta dopo il riavvio,
 * senza e con, e il verdetto. Si guarda la pagina piu' lenta e il totale:
 * conviene se la piu' lenta scende di almeno un secondo e il totale non
 * cresce. */
export function righeDelRiscaldamento({ solito = {}, svuotata = {}, riscaldata = {} } = {}) {
  const tempi = (giro) =>
    (giro.misure || []).map(({ nome, misura }) => ({
      nome,
      ms: misura && !misura.errore ? Number(misura.fine) || 0 : null,
    }));
  const riga = (tutti) =>
    tutti.map((p) => `${p.nome} ${p.ms === null ? "?" : `${p.ms} ms`}`).join(" · ");
  const somma = (x) => x.reduce((s, p) => s + (p.ms || 0), 0);
  const peggiore = (x) => Math.max(0, ...x.map((p) => p.ms || 0));
  const descrivi = (titolo, giro, coda = "") =>
    giro.errore
      ? `${titolo}: ${giro.errore}`
      : `${titolo}: ${riga(tempi(giro)) || "niente"} · in tutto ${somma(tempi(giro))} ms${coda}`;
  const a = tempi(solito);
  const b = tempi(svuotata);
  const c = tempi(riscaldata);
  const righe = [descrivi("come di solito (app riavviata)", solito)];
  if (svuotata.errore || svuotata.misure)
    righe.push(
      descrivi(
        "come dopo un aggiornamento (cache dei disegni svuotata)",
        svuotata,
        Number.isFinite(svuotata.kb) ? ` (la cache era di ${svuotata.kb} KB)` : "",
      ),
    );
  if (riscaldata.errore || riscaldata.misure)
    righe.push(
      descrivi(
        "dopo un aggiornamento, col riscaldamento",
        riscaldata,
        riscaldata.riscaldo && !riscaldata.riscaldo.errore
          ? ` (prima, di nascosto: ${riscaldata.riscaldo.pagine} pagine in ${riscaldata.riscaldo.ms} ms)`
          : "",
      ),
    );
  if (!a.length || !b.length) return righe;
  const sale = peggiore(b) - peggiore(a);
  righe.push(
    sale >= 1000
      ? `la causa: la cache dei disegni della scheda video, che Android butta a ogni aggiornamento dell'app (la pagina piu' lenta da ${peggiore(a)} a ${peggiore(b)} ms)`
      : `la causa non e' la cache dei disegni: svuotarla non rifa' la prima volta lenta (la pagina piu' lenta da ${peggiore(a)} a ${peggiore(b)} ms)`,
  );
  if (riscaldata.errore || !c.length) return righe;
  const scende = peggiore(b) - peggiore(c);
  righe.push(
    sale >= 1000 && scende >= 1000 && somma(c) <= somma(b)
      ? `verdetto: conviene riscaldare dopo un aggiornamento (la pagina piu' lenta da ${peggiore(b)} a ${peggiore(c)} ms)`
      : `verdetto: non conviene (dopo un aggiornamento la pagina piu' lenta da ${peggiore(b)} a ${peggiore(c)} ms): «Prepara le pagine dopo un aggiornamento» si puo' spegnere`,
  );
  return righe;
}

/** Una riga per un cambio di pagina: i tempi visti dalla pagina e il lavoro
 * del suo filo (dalle metriche di Chrome prima e dopo). */
export function rigaDelCambio(misura, prima = {}, dopo = {}) {
  if (!misura || misura.errore) return `non misurato (${misura?.errore || "?"})`;
  const d = (k) => ms((dopo[k] ?? 0) - (prima[k] ?? 0));
  const primo = Number.isFinite(misura.primo) ? `primo fotogramma a ${misura.primo} ms · ` : "";
  return (
    primo +
    `pronta in ${misura.pronta} ms, a schermo in ${misura.fine} ms · ` +
    `il fotogramma piu' lungo ${misura.lungo} ms · ` +
    `filo della pagina: script ${d("ScriptDuration")} ms, stili ${d("RecalcStyleDuration")} ms, ` +
    `impaginazione ${d("LayoutDuration")} ms, in tutto ${d("TaskDuration")} ms · ${misura.nodi} elementi`
  );
}

/* Le voci della traccia che sono solo contenitori di altre (un compito, un
 * giro del filo): contarle conterebbe due volte lo stesso tempo. */
const SOLO_CONTENITORI = new Set([
  "ThreadControllerImpl::RunTask",
  "RunTask",
  "ThreadPool_RunTask",
  "TaskGraphRunner::RunTask",
  "SequenceManager::DoIdleWork",
  "TimerBase::run",
  "TimerFire",
  "AsyncTask Run",
  "RunMicrotasks",
  "ScheduledAction::execute",
  "WidgetBase::BeginMainFrame",
  "ProxyMain::BeginMainFrame",
  "LocalFrameView::UpdateLifecyclePhases",
  "LocalFrameView::RunStyleAndLayoutLifecyclePhases",
  "LocalFrameView::RunPaintLifecyclePhase",
  "WebFrameWidgetImpl::UpdateLifecycle",
  "PageAnimator::serviceScriptedAnimations",
  "Scheduler::ScheduledActionDraw",
  "DisplayScheduler::DrawAndSwap",
  /* Il disegno di un pezzo di schermo e' una cosa sola con quattro nomi:
   * resta `DisplayItemList::Raster`. */
  "RasterizerTaskImpl::RunOnWorkerThread",
  "RasterTask",
  "ZeroCopyRasterBuffer::Playback",
  "OneCopyRasterBuffer::Playback",
  "GpuRasterBuffer::Playback",
]);

/** Dove va il tempo in una traccia di Chrome: per filo, le voci che pesano
 * di piu' (somma delle durate), e i fotogrammi disegnati. */
export function riassuntoDellaTraccia(eventi = [], quante = 8) {
  const fili = new Map();
  for (const e of eventi)
    if (e.ph === "M" && e.name === "thread_name")
      fili.set(`${e.pid}:${e.tid}`, e.args?.name || "?");
  const somme = new Map();
  let disegnati = 0;
  for (const e of eventi) {
    if (e.name === "DrawFrame" || e.name === "Graphics.Pipeline.DrawAndSwap") disegnati += 1;
    if (e.ph !== "X" || !e.dur || SOLO_CONTENITORI.has(e.name)) continue;
    const filo = (fili.get(`${e.pid}:${e.tid}`) || "?").replace(/\d+$/, "");
    const k = `${filo} · ${e.name}`;
    somme.set(k, (somme.get(k) || 0) + e.dur);
  }
  const righe = [...somme]
    .sort((a, b) => b[1] - a[1])
    .slice(0, quante)
    .filter(([, us]) => us >= 5000)
    .map(([k, us]) => `${Math.round(us / 1000)} ms  ${k}`);
  if (!eventi.length) return ["(la traccia e' vuota)"];
  return [...righe, `fotogrammi disegnati nella traccia: ${disegnati}`];
}

const dorme = (ms) => new Promise((fatto) => setTimeout(fatto, ms));

/* «256 KB», «48 MB», «1,4 GB». */
function mostraByte(n) {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1).replace(".", ",")} GB`;
  if (n >= 1024 ** 2) return `${Math.round(n / 1024 ** 2)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

/* Comprime un file in un altro, a pezzi. */
function comprimiIlFile(da, a) {
  return new Promise((risolvi, rifiuta) => {
    const fuori = createWriteStream(a);
    fuori.on("finish", risolvi).on("error", rifiuta);
    createReadStream(da)
      .on("error", rifiuta)
      .pipe(createGzip({ level: 6 }))
      .pipe(fuori);
  });
}

/* Byte e md5 di un file su disco, letto a pezzi. */
function impronta(file) {
  return new Promise((risolvi, rifiuta) => {
    const h = createHash("md5");
    let byte = 0;
    createReadStream(file)
      .on("data", (p) => {
        byte += p.length;
        h.update(p);
      })
      .on("error", rifiuta)
      .on("end", () => risolvi({ byte, md5: h.digest("hex") }));
  });
}

function inGB(byte) {
  return (byte / 1024 ** 3).toFixed(1).replace(".", ",");
}

function cartellaSicura(nome) {
  return (
    String(nome || "pannello")
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "pannello"
  );
}

function perUtente(messaggio) {
  const e = new Error(messaggio);
  e.perUtente = true;
  return e;
}

function scusa(errore) {
  if (errore?.perUtente) return errore.message;
  if (errore?.causa === "non_raggiungibile") return "Il pannello non risponde.";
  if (errore?.causa === "non_autorizzato")
    return "Il pannello chiede di autorizzare questo add-on: tocca «Consenti» sullo schermo.";
  if (errore?.causa === "spazio") return "Spazio insufficiente sul pannello.";
  /* Il perche' vero, in breve: senza, «Qualcosa non ha funzionato» non
   * dice dove guardare. Intero nel registro dell'add-on. */
  console.error("[pannelli]", errore);
  const breve = String(errore?.message || errore || "")
    .split("\n")[0]
    .trim()
    .slice(0, 160);
  /* I guai della rete del pannello, detti per quello che sono: non e'
   * «qualcosa» che non ha funzionato, e' il pannello che non si sente. */
  if (errore?.causa === "tempo")
    return `Il pannello non ha risposto in tempo${breve ? ` (${breve})` : ""}: la sua rete e' lenta, o e' caduta. Riprova fra poco.`;
  if (["offline", "staccato", "caduto"].includes(errore?.causa))
    return `Il collegamento col pannello e' caduto a meta' lavoro${breve ? ` (${breve})` : ""}: la sua rete non regge. Riprova fra poco.`;
  return breve
    ? `Qualcosa non ha funzionato sul pannello (${breve}). Riprova.`
    : "Qualcosa non ha funzionato sul pannello. Riprova.";
}
