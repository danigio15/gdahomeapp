package com.gdahome.gdahome.rete

import android.app.Activity
import android.app.AlarmManager
import android.app.PendingIntent
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import com.gdahome.gdahome.MainActivity
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/*
 * Il custode del pannello a muro: se l'app resta ferma, la rimette in piedi.
 *
 * Dal campo, una notte: alle 4:27 se ne va la rete di casa, e quando torna i
 * due pannelli (un NSPanel Pro 120 e un 86) restano fermi — l'ora a 04:26,
 * la neve immobile, la riga «sto ricollegando» in cima e i tocchi che non
 * fanno niente — finche' non si stacca e si riattacca la corrente. Il
 * registro di Android si perde con la corrente, e di quella notte non si sa
 * di piu'. Il custode non ha bisogno di saperlo: guarda da fuori se le parti
 * dell'app si muovono, e se una e' ferma fa quello che faceva chi staccava
 * la corrente, un passo alla volta.
 *
 * Gira su un filo suo, cosi' vede anche quando quello principale di Android
 * e' bloccato. Ogni dieci secondi guarda tre battiti:
 *  - il filo principale di Android (un compito messo in coda qui e fatto la'):
 *    fermo vuol dire niente disegni e niente tocchi, anche nella plancia;
 *  - il Dart, che ogni quindici secondi dice «vivo» (`custode_del_muro.dart`);
 *  - la plancia, che il Dart interroga e di cui dice da quanto non risponde.
 * Con l'app davanti e lo schermo acceso, uno di questi fermo troppo a lungo
 * fa ripartire l'app: si chiude il processo e Android la riapre un secondo
 * dopo. Al piu' tre volte in un'ora; poi, se GdAHome e' proprietaria del
 * pannello, si riavvia il pannello, al piu' una volta ogni dodici ore.
 *
 * E il Wi-Fi: quando torna lo si dice al Dart, che ribussa subito alla casa
 * invece di aspettare il suo turno. Se non torna per dieci minuti con la
 * radio accesa, la si richiama; dopo venti, il pannello si riavvia (stesse
 * regole di sopra): e' il caso della radio rimasta incastrata.
 *
 * Quello che fa lo scrive nel suo diario, `Android/data/<app>/files/custode.txt`,
 * che il riavvio non cancella e la diagnosi dell'add-on legge.
 *
 * Solo nell'app del pannello: sul telefono c'e' la sua faccia vuota.
 */
object IlCustode {
    const val CANALE = "gdahome/custode"
    private const val TAG = "GdAHome"

    private const val GIRO = 10_000L
    private const val PAZIENZA_DAVANTI = 120_000L
    private const val PRINCIPALE_FERMO = 60_000L
    private const val DART_FERMO = 90_000L
    private const val PAGINA_FERMA = 150_000L
    private const val WIFI_DA_RICHIAMARE = 10 * 60_000L
    private const val WIFI_DA_RIAVVIARE = 20 * 60_000L
    private const val RIPARTENZE_IN_UN_ORA = 3
    private const val ORA = 3_600_000L
    private const val FRA_DUE_RIAVVII = 12 * ORA
    private const val RIGHE_TENUTE = 200

    private var app: Context? = null
    private var canale: MethodChannel? = null
    private var filo: HandlerThread? = null
    private var orologio: Handler? = null
    private val principale = Handler(Looper.getMainLooper())
    private var rete: ConnectivityManager.NetworkCallback? = null

    @Volatile private var davantiDa = 0L
    @Volatile private var ultimoVivo = 0L

    /* Il Dart parla solo da quando la plancia c'e' (`custode_del_muro.dart`):
     * prima — il pannello appena acceso senza Wi-Fi, fermo sull'attesa — il
     * suo silenzio non vuol dire niente. */
    @Volatile private var dartInAscolto = false
    @Volatile private var paginaFerma = 0L
    @Volatile private var principaleVisto = 0L
    @Volatile private var ultimoGiro = 0L
    @Volatile private var senzaWifiDa = 0L
    @Volatile private var wifiRichiamato = false

    /* Le reti Wi-Fi che ci sono: le tocca solo il filo del custode. */
    private val retiWifi = mutableSetOf<Network>()

    fun collega(messenger: BinaryMessenger, activity: Activity) {
        val contesto = activity.applicationContext
        app = contesto
        canale =
            MethodChannel(messenger, CANALE).also { c ->
                c.setMethodCallHandler { chiamata, risposta ->
                    when (chiamata.method) {
                        "vivo" -> {
                            ultimoVivo = SystemClock.elapsedRealtime()
                            dartInAscolto = true
                            paginaFerma = chiamata.argument<Number>("paginaFerma")?.toLong() ?: 0L
                            risposta.success(true)
                        }
                        "spento" -> {
                            dartInAscolto = false
                            paginaFerma = 0L
                            risposta.success(true)
                        }
                        "scrivi" -> {
                            val riga = chiamata.argument<String>("riga").orEmpty()
                            orologio?.post { scrivi(riga) }
                            risposta.success(true)
                        }
                        else -> risposta.notImplemented()
                    }
                }
            }
        if (filo != null) return
        val nuovo = HandlerThread("gdahome-custode").also { it.start() }
        filo = nuovo
        orologio = Handler(nuovo.looper).also { it.postDelayed(giro, GIRO) }
        ascoltaLaRete(contesto)
    }

    /** L'activity e' davanti, o non lo e' piu'. */
    fun davanti(si: Boolean) {
        val adesso = SystemClock.elapsedRealtime()
        davantiDa = if (si) adesso else 0L
        if (si) {
            ultimoVivo = adesso
            principaleVisto = adesso
            paginaFerma = 0L
        }
        /* Dietro il Dart puo' tacere: da davanti si aspetta il suo primo «vivo». */
        dartInAscolto = false
    }

    fun scollega() {
        canale?.setMethodCallHandler(null)
        canale = null
        davantiDa = 0L
        val contesto = app
        rete?.let { cb ->
            val cm = contesto?.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            runCatching { cm?.unregisterNetworkCallback(cb) }
        }
        rete = null
        orologio?.removeCallbacksAndMessages(null)
        orologio = null
        filo?.quitSafely()
        filo = null
        retiWifi.clear()
    }

    /* ─── il giro ──────────────────────────────────────────────────────── */

    private val giro =
        object : Runnable {
            override fun run() {
                runCatching { controlla() }.onFailure { Log.w(TAG, "GdAHome Muro: custode, giro: $it") }
                orologio?.postDelayed(this, GIRO)
            }
        }

    private fun controlla() {
        val adesso = SystemClock.elapsedRealtime()
        val prima = ultimoGiro
        ultimoGiro = adesso
        principale.post { principaleVisto = SystemClock.elapsedRealtime() }
        controllaIlWifi(adesso)
        /* Un giro saltato di molto e' Android che ha dormito, non l'app ferma:
         * si riparte a contare da adesso. */
        if (prima != 0L && adesso - prima > 3 * GIRO) {
            davanti(davantiDa != 0L)
            return
        }
        val da = davantiDa
        if (da == 0L || !acceso() || adesso - da < PAZIENZA_DAVANTI) return
        val perche =
            when {
                adesso - principaleVisto > PRINCIPALE_FERMO ->
                    "il filo principale di Android e' fermo da ${(adesso - principaleVisto) / 1000} s"
                dartInAscolto && adesso - ultimoVivo > DART_FERMO ->
                    "l'app non dice niente da ${(adesso - ultimoVivo) / 1000} s"
                dartInAscolto && paginaFerma > PAGINA_FERMA -> "la plancia non risponde da ${paginaFerma / 1000} s"
                else -> null
            } ?: return
        riparti(perche)
    }

    private fun acceso(): Boolean {
        val pm = app?.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return true
        return pm.isInteractive
    }

    /* ─── ripartire ────────────────────────────────────────────────────── */

    private fun riparti(perche: String) {
        val contesto = app ?: return
        val memoria = contesto.getSharedPreferences(MEMORIA, Context.MODE_PRIVATE)
        val adesso = System.currentTimeMillis()
        val recenti =
            memoria.getString(RIPARTENZE, "").orEmpty().split(',')
                .mapNotNull { it.toLongOrNull() }
                .filter { adesso - it in 0 until ORA }
        if (recenti.size >= RIPARTENZE_IN_UN_ORA) {
            scrivi("custode: $perche, ma l'app e' gia' ripartita ${recenti.size} volte nell'ultima ora")
            if (!riavviaIlPannello(contesto, "l'app non si riprende ripartendo")) {
                /* Niente da fare adesso: si riguarda fra un'altra pazienza. */
                davanti(true)
            }
            return
        }
        memoria.edit().putString(RIPARTENZE, (recenti + adesso).joinToString(",")).commit()
        scrivi("custode: $perche: riparto l'app")
        val riapri =
            Intent(contesto, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        val immutabile =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
        val come = PendingIntent.FLAG_ONE_SHOT or immutabile
        val dopo = PendingIntent.getActivity(contesto, RICHIESTA, riapri, come)
        val sveglie = contesto.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
        sveglie?.setExact(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + 1_500L, dopo)
        android.os.Process.killProcess(android.os.Process.myPid())
    }

    /* Il riavvio del pannello: solo se GdAHome ne e' la proprietaria (lo fa
     * l'add-on, `rete/LaCasa.kt`), e al piu' una volta ogni dodici ore. */
    private fun riavviaIlPannello(contesto: Context, perche: String): Boolean {
        val dpm = contesto.getSystemService(Context.DEVICE_POLICY_SERVICE) as? DevicePolicyManager ?: return false
        if (!dpm.isDeviceOwnerApp(contesto.packageName)) return false
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false
        val memoria = contesto.getSharedPreferences(MEMORIA, Context.MODE_PRIVATE)
        val adesso = System.currentTimeMillis()
        val ultimo = memoria.getLong(RIAVVIO, 0L)
        if (ultimo != 0L && adesso - ultimo in 0 until FRA_DUE_RIAVVII) return false
        memoria.edit().putLong(RIAVVIO, adesso).commit()
        scrivi("custode: $perche: riavvio il pannello")
        return runCatching {
            dpm.reboot(ComponentName(contesto, IlPadrone::class.java))
            true
        }.getOrElse {
            scrivi("custode: il pannello non si riavvia ($it)")
            false
        }
    }

    /* ─── il Wi-Fi ─────────────────────────────────────────────────────── */

    private fun ascoltaLaRete(contesto: Context) {
        val cm = contesto.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
        /* Finche' Android non dice che c'e', il Wi-Fi manca: se c'e', lo dice
         * subito. */
        senzaWifiDa = SystemClock.elapsedRealtime()
        val richiesta = NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).build()
        val cb =
            object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    orologio?.post { arrivata(network) }
                }

                override fun onLost(network: Network) {
                    orologio?.post { andata(network) }
                }
            }
        runCatching { cm.registerNetworkCallback(richiesta, cb) }
            .onSuccess { rete = cb }
            .onFailure { Log.w(TAG, "GdAHome Muro: custode, la rete non si ascolta: $it") }
    }

    private fun arrivata(rete: Network) {
        val mancava = retiWifi.isEmpty()
        retiWifi.add(rete)
        if (!mancava) return
        val da = senzaWifiDa
        senzaWifiDa = 0L
        wifiRichiamato = false
        val senza = if (da == 0L) 0L else (SystemClock.elapsedRealtime() - da) / 1000
        /* All'avvio il Wi-Fi c'e' da subito: non e' una notizia. */
        if (senza > 15) scrivi("custode: il Wi-Fi e' tornato dopo $senza s")
        principale.post { runCatching { canale?.invokeMethod("rete", true) } }
    }

    private fun andata(rete: Network) {
        retiWifi.remove(rete)
        if (retiWifi.isNotEmpty() || senzaWifiDa != 0L) return
        senzaWifiDa = SystemClock.elapsedRealtime()
        scrivi("custode: il Wi-Fi se n'e' andato")
    }

    private fun controllaIlWifi(adesso: Long) {
        val da = senzaWifiDa
        if (da == 0L) return
        val contesto = app ?: return
        val wifi = contesto.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager ?: return
        /* Spento apposta dalle impostazioni: non si tocca. */
        if (!wifi.isWifiEnabled) return
        val senza = adesso - da
        if (senza > WIFI_DA_RICHIAMARE && !wifiRichiamato) {
            wifiRichiamato = true
            scrivi("custode: senza Wi-Fi da ${senza / 60_000} minuti: lo richiamo")
            @Suppress("DEPRECATION")
            runCatching {
                wifi.disconnect()
                wifi.reconnect()
            }
        }
        if (senza > WIFI_DA_RIAVVIARE && riavviaIlPannello(contesto, "senza Wi-Fi da ${senza / 60_000} minuti")) {
            senzaWifiDa = 0L
        }
    }

    /* ─── il diario ────────────────────────────────────────────────────── */

    private fun scrivi(riga: String) {
        val detta = "GdAHome Muro: $riga"
        Log.i(TAG, detta)
        val contesto = app ?: return
        runCatching {
            val dove = contesto.getExternalFilesDir(null) ?: return
            val file = File(dove, DIARIO)
            val prima = if (file.exists()) file.readLines().takeLast(RIGHE_TENUTE - 1) else emptyList()
            val ora = SimpleDateFormat("MM-dd HH:mm:ss", Locale.ROOT).format(Date())
            val acceso = SystemClock.elapsedRealtime() / 1000
            file.writeText((prima + "$ora (acceso da $acceso s) $detta").joinToString("\n", postfix = "\n"))
        }
    }

    private const val MEMORIA = "gdahome_custode"
    private const val RIPARTENZE = "ripartenze"
    private const val RIAVVIO = "riavvio"
    private const val RICHIESTA = 7341
    private const val DIARIO = "custode.txt"
}
