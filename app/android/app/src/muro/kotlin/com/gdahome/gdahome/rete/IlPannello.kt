package com.gdahome.gdahome.rete

import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.wifi.WifiManager
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodChannel
import java.net.NetworkInterface

/*
 * Le impostazioni del pannello a muro, per le pagine «Wi-Fi», «Schermo»,
 * «Suono» e «Informazioni» del menu (`lib/schermate/il_pannello.dart`).
 *
 * - Wi-Fi: la rete, il segnale, la velocita'; «Cambia rete» apre la scelta di
 *   Android (le Impostazioni restano sul pannello apposta).
 * - Schermo: la luminosita' e quella automatica, nelle impostazioni di
 *   sistema. Scriverle vuole WRITE_SETTINGS, che l'add-on da' all'app
 *   installandola (`appops`); senza, si cambia almeno quella di questa
 *   finestra, che sul muro e' sempre davanti.
 * - Suono: il volume.
 * - Da quanto e' acceso, per la barra dell'attesa all'avvio.
 *
 * Solo nell'app del pannello: sul telefono queste cose sono di Android.
 */
object IlPannello {
    const val CANALE = "gdahome/pannello"

    fun collega(messaggi: BinaryMessenger, activity: android.app.Activity) {
        val app = activity.applicationContext
        /* La plancia si lascia guardare dall'add-on (l'«Analisi hardware»:
         * dove passa il tempo, funzione per funzione). La presa e' locale al
         * pannello, e ci arriva solo l'ADB, che e' dell'add-on. */
        runCatching { android.webkit.WebView.setWebContentsDebuggingEnabled(true) }
        MethodChannel(messaggi, CANALE).setMethodCallHandler { chiamata, risposta ->
            runCatching {
                when (chiamata.method) {
                    "stato" -> risposta.success(stato(app))
                    "webview" -> risposta.success(webview(app))
                    /* Da quanto e' acceso il pannello, in millesimi: la barra
                     * dell'attesa (`lib/muro/barra_d_avvio.dart`) riparte da
                     * dove l'ha lasciata l'animazione d'avvio di Android, che
                     * cresce coi secondi dall'accensione. Il tempo del
                     * sistema, non dell'orologio: conta anche il sonno, e non
                     * salta se l'ora si rimette. */
                    "acceso" -> risposta.success(SystemClock.elapsedRealtime())
                    "luminosita" -> {
                        val valore = (chiamata.arguments as? Number)?.toInt()?.coerceIn(1, 255) ?: 128
                        val scritta = scriviSistema(app, Settings.System.SCREEN_BRIGHTNESS, valore)
                        val finestra = activity.window
                        activity.runOnUiThread {
                            val p = finestra.attributes
                            /* Senza il permesso, almeno questa finestra; col
                             * permesso, si lascia decidere al sistema. */
                            p.screenBrightness = if (scritta) -1f else valore / 255f
                            finestra.attributes = p
                        }
                        risposta.success(scritta)
                    }
                    "automatica" -> {
                        val si = chiamata.arguments == true
                        risposta.success(
                            scriviSistema(
                                app,
                                Settings.System.SCREEN_BRIGHTNESS_MODE,
                                if (si) Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC
                                else Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL,
                            ),
                        )
                    }
                    "volume" -> {
                        val audio = app.getSystemService(Context.AUDIO_SERVICE) as AudioManager
                        val massimo = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
                        val valore = (chiamata.arguments as? Number)?.toInt()?.coerceIn(0, massimo) ?: 0
                        for (flusso in listOf(AudioManager.STREAM_MUSIC, AudioManager.STREAM_NOTIFICATION, AudioManager.STREAM_RING)) {
                            val max = audio.getStreamMaxVolume(flusso)
                            runCatching { audio.setStreamVolume(flusso, valore * max / massimo.coerceAtLeast(1), 0) }
                        }
                        risposta.success(true)
                    }
                    "apriWifi" -> {
                        activity.startActivity(
                            Intent(Settings.ACTION_WIFI_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                        )
                        tornaFra(activity)
                        risposta.success(true)
                    }
                    "apriProduttore" -> {
                        val aperto = apriProduttore(activity)
                        if (aperto.isNotEmpty()) tornaFra(activity)
                        risposta.success(aperto)
                    }
                    else -> risposta.notImplemented()
                }
            }.onFailure { risposta.error("pannello", it.message, null) }
        }
    }

    /*
     * «C'e' un modo per uscire da GdA dall'app? Perche' da pannello non me lo
     * fa fare.» Sul pannello senza root (lo Shelly Wall Display) la casa di
     * Android e' GdAHome OS, e la strada per tornare indietro passa
     * dall'add-on, con l'ADB di rete. Ma lo Shelly l'ADB lo chiude quando si
     * riaccende, e allora l'add-on non arriva piu' al pannello: dal pannello
     * stesso non si usciva.
     *
     * Qui si apre il software del produttore, che e' ancora installato (le
     * app di Shelly l'add-on non le spegne mai): da li' si riaccende l'ADB, e
     * dalla console si rimette tutto com'era. Si cerca fra le case di Android
     * quella che non e' nostra, poi le app dei produttori conosciute. Dice
     * cosa ha aperto: il pacchetto, o niente.
     */
    private fun apriProduttore(activity: android.app.Activity): String {
        val casa = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val pm = activity.packageManager
        val altra = pm.queryIntentActivities(casa, 0)
            .map { it.activityInfo }
            .firstOrNull { info ->
                val pacchetto = info.packageName
                !pacchetto.startsWith("com.gdahome.") &&
                    /* La casa di riserva di Android, che non mostra niente. */
                    !(pacchetto == "com.android.settings" && info.name.endsWith("FallbackHome"))
            }
        if (altra != null) {
            activity.startActivity(
                Intent(Intent.ACTION_MAIN)
                    .addCategory(Intent.CATEGORY_HOME)
                    .setClassName(altra.packageName, altra.name)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            )
            return altra.packageName
        }
        /* Il software del produttore che non si dice «casa»: lo si apre come
         * un'app qualunque. Le Impostazioni di Android no: sullo Shelly, che
         * non ha la barra coi tasti, da li' non si torna indietro («sono nel
         * menu Wi-Fi, ma in alto a sinistra non c'e' la freccia»). */
        for (val pacchetto in PRODUTTORI) {
            val apri = pm.getLaunchIntentForPackage(pacchetto) ?: continue
            activity.startActivity(apri.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return pacchetto
        }
        return ""
    }

    /* Le app dei produttori dei pannelli, se non si dicono «casa». */
    private val PRODUTTORI = listOf("cloud.shelly.stargate", "com.shelly.launcher")

    /*
     * «Peggio... non mi torna indietro! Sono nel menu Wi-Fi, ma in alto a
     * sinistra non c'e' la freccia per tornare indietro.» Lo Shelly non ha
     * la barra coi tasti, e le schermate di Android aperte dal pannello (le
     * reti Wi-Fi, il software del produttore) non hanno sempre una freccia:
     * si restava li' fino a staccare la corrente. Uscito GdAHome, fra
     * [TORNA_DOPO] la si rimette davanti, se nessuno l'ha gia' fatto.
     * Android 8.1 lo lascia fare a un'app che sta dietro.
     */
    private const val TORNA_DOPO = 3 * 60_000L
    private val attesa = android.os.Handler(android.os.Looper.getMainLooper())
    private var ritorno: Runnable? = null

    private fun tornaFra(activity: android.app.Activity) {
        val app = activity.applicationContext
        val classe = activity.javaClass
        val chi = java.lang.ref.WeakReference(activity)
        ritorno?.let { attesa.removeCallbacks(it) }
        val torna = Runnable {
            ritorno = null
            val davanti = (chi.get() as? androidx.lifecycle.LifecycleOwner)
                ?.lifecycle?.currentState?.isAtLeast(androidx.lifecycle.Lifecycle.State.RESUMED) == true
            if (!davanti) {
                runCatching {
                    app.startActivity(
                        Intent(app, classe).addFlags(
                            Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT,
                        ),
                    )
                }
            }
        }
        ritorno = torna
        attesa.postDelayed(torna, TORNA_DOPO)
    }

    private fun scriviSistema(context: Context, chiave: String, valore: Int): Boolean {
        if (Build.VERSION.SDK_INT >= 23 && !Settings.System.canWrite(context)) return false
        return runCatching { Settings.System.putInt(context.contentResolver, chiave, valore) }.getOrDefault(false)
    }

    private fun stato(context: Context): Map<String, Any?> {
        val wifi = context.getSystemService(Context.WIFI_SERVICE) as? WifiManager
        @Suppress("DEPRECATION")
        val info = wifi?.connectionInfo
        val ssid = info?.ssid?.trim('"')?.takeUnless { it.isBlank() || it == "<unknown ssid>" }
        val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val ip = runCatching {
            NetworkInterface.getNetworkInterfaces().toList()
                .flatMap { it.inetAddresses.toList() }
                .firstOrNull { !it.isLoopbackAddress && it.hostAddress?.contains('.') == true }
                ?.hostAddress
        }.getOrNull()
        return mapOf(
            "ssid" to ssid,
            "collegato" to ((info?.networkId ?: -1) != -1),
            "segnale" to info?.rssi,
            "velocita" to info?.linkSpeed,
            "frequenza" to info?.frequency,
            "ip" to ip,
            "luminosita" to runCatching { Settings.System.getInt(context.contentResolver, Settings.System.SCREEN_BRIGHTNESS) }.getOrNull(),
            "automatica" to (runCatching { Settings.System.getInt(context.contentResolver, Settings.System.SCREEN_BRIGHTNESS_MODE) }.getOrNull() == Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC),
            "puoScrivere" to (Build.VERSION.SDK_INT < 23 || Settings.System.canWrite(context)),
            "volume" to audio.getStreamVolume(AudioManager.STREAM_MUSIC),
            "volumeMassimo" to audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC),
            "modello" to Build.MODEL,
            "produttore" to Build.MANUFACTURER,
            "android" to Build.VERSION.RELEASE,
        )
    }

    /* La WebView che disegnera' la plancia, prima di aprirla: dal suo user
     * agent («Chrome/52.0…»), che c'e' da Android 4.2. Su Android 7 la WebView
     * gira dentro l'app, e una troppo vecchia per la plancia la faceva chiudere
     * (lo Shelly Wall Display): `lib/muro/webview_vecchia.dart` lo dice prima. */
    private fun webview(context: Context): Map<String, Any?> {
        val ua = runCatching { android.webkit.WebSettings.getDefaultUserAgent(context) }.getOrNull()
        val versione = ua?.let { Regex("Chrome/(\\d+)").find(it)?.groupValues?.get(1)?.toIntOrNull() }
        return mapOf("versione" to versione, "ua" to ua)
    }
}
