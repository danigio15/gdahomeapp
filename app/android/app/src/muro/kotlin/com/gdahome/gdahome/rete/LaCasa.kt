package com.gdahome.gdahome.rete

import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.util.Log

/*
 * La home che lo Shelly non toglie.
 *
 * Dalla diagnosi dello Shelly Wall Display, dopo un'accensione: GdAHome OS e
 * GdAHome Muro «stopped=true», cioe' fermate a forza, e la home tornata
 * quella dello Shelly (`cloud.shelly.stargate`, che gira come sistema).
 * Android non manda l'accensione alle app fermate, quindi nessuna delle due
 * poteva riaprire GdAHome; e la home messa con `set-home-activity` lo Shelly
 * se la riprende.
 *
 * L'unica home che un'altra app non puo' cambiare e' quella «persistente»
 * del proprietario del dispositivo (device owner). L'add-on fa GdAHome Muro
 * proprietario del pannello con `dpm set-device-owner` (Android lo lascia
 * fare all'ADB se sul pannello non ci sono account), poi chiede qui di
 * fissare GdAHome OS come home persistente. All'accensione Android apre
 * quella, anche se l'app era stata fermata: aprire una schermata la
 * rimette in moto.
 *
 * Per togliere GdAHome l'add-on chiede di lasciare: si toglie la home
 * persistente e si smette di essere proprietari, se no Android non lascia
 * disinstallare l'app.
 *
 * Lo chiede solo chi ha il permesso DUMP (la shell dell'ADB, il sistema):
 * nessuna app qualunque puo' far lasciare il pannello.
 */
class IlPadrone : DeviceAdminReceiver()

class LaCasa : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val app = context.applicationContext
        val esito = when (intent.action) {
            PRENDI -> prendiLaCasa(app)
            LASCIA -> lasciaLaCasa(app)
            else -> return
        }
        Log.i(TAG, "GdAHome Muro: la casa, $esito")
        resultData = esito
    }

    private companion object {
        const val TAG = "GdAHome"
        const val PRENDI = "com.gdahome.gdahome.rete.PRENDI_LA_CASA"
        const val LASCIA = "com.gdahome.gdahome.rete.LASCIA_LA_CASA"
    }
}

private fun padrone(app: Context) = ComponentName(app, IlPadrone::class.java)

private fun dpm(app: Context) = app.getSystemService(Context.DEVICE_POLICY_SERVICE) as? DevicePolicyManager

/* Fissa GdAHome OS come home persistente: torna cosa si e' fatto. */
internal fun prendiLaCasa(app: Context): String {
    val dpm = dpm(app) ?: return "niente gestione del dispositivo"
    if (!dpm.isDeviceOwnerApp(app.packageName)) return "non proprietaria del pannello"
    val filtro = IntentFilter(Intent.ACTION_MAIN).apply {
        addCategory(Intent.CATEGORY_HOME)
        addCategory(Intent.CATEGORY_DEFAULT)
    }
    return runCatching {
        dpm.addPersistentPreferredActivity(
            padrone(app),
            filtro,
            ComponentName("com.gdahome.os", "com.gdahome.os.ui.AvvioActivity"),
        )
        "home fissa: GdAHome OS"
    }.getOrElse { "home non fissata (${it.javaClass.simpleName}: ${it.message})" }
}

/* Toglie la home persistente e smette di essere proprietaria del pannello. */
internal fun lasciaLaCasa(app: Context): String {
    val dpm = dpm(app) ?: return "niente gestione del dispositivo"
    if (!dpm.isDeviceOwnerApp(app.packageName)) return "gia' non proprietaria"
    return runCatching {
        dpm.clearPackagePersistentPreferredActivities(padrone(app), "com.gdahome.os")
        @Suppress("DEPRECATION")
        dpm.clearDeviceOwnerApp(app.packageName)
        "lasciata"
    }.getOrElse { "non lasciata (${it.javaClass.simpleName}: ${it.message})" }
}
