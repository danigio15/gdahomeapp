package com.gdahome.gdahome.rete

import android.app.ActivityManager
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.util.Log

/*
 * «Ho provato a spegnere e riaccendere ma ritorna su Shelly e non piu' su
 * GdA.» Sullo Shelly Wall Display GdAHome si mette accanto al software del
 * produttore, che resta (comanda i suoi rele'). Aperto quello dalle
 * «Informazioni», all'accensione Android rimetteva davanti lo Shelly, e
 * senza la barra coi tasti da li' non si tornava: serviva l'add-on, con
 * l'ADB di rete aperto.
 *
 * Qui lo fa il pannello da solo: acceso, se davanti non c'e' GdAHome, la si
 * riapre. Piu' volte nel primo paio di minuti, perche' lo Shelly passa dalla
 * sua schermata d'avvio alla sua pagina e puo' tornare sopra. Solo dove c'e'
 * il software dello Shelly: sugli NSPanel all'accensione parte gia' GdAHome
 * OS, che e' il sistema. Android 8.1 lascia aprire una schermata a chi
 * riceve l'accensione.
 *
 * I tentativi li porta la sveglia di Android, non un timer in memoria: finita
 * la ricezione dell'accensione il processo puo' essere chiuso, la sveglia no.
 * Ogni passo lascia una riga «GdAHome Muro: accensione …» nel registro, che
 * la diagnosi del pannello mostra nella sezione «Avvio».
 */
class AllAccensione : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val app = context.applicationContext
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED -> accesa(app)
            RIPORTA -> riporta(app, intent.getIntExtra(QUALE, 0))
        }
    }

    private fun accesa(app: Context) {
        val produttore = PRODUTTORI.firstOrNull { presente(app, it) }
        if (produttore == null) {
            Log.i(TAG, "GdAHome Muro: accensione, niente software dello Shelly, non serve")
            return
        }
        val sveglia = app.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
        if (sveglia == null) {
            Log.w(TAG, "GdAHome Muro: accensione, la sveglia di Android non c'e'")
            return
        }
        TENTATIVI.forEachIndexed { quale, dopo ->
            val tentativo = Intent(RIPORTA)
                .setComponent(ComponentName(app, AllAccensione::class.java))
                .putExtra(QUALE, quale + 1)
            val quando = PendingIntent.getBroadcast(
                app,
                quale,
                tentativo,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            sveglia.setExact(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + dopo, quando)
        }
        val quando = TENTATIVI.joinToString(", ") { "${it / 1000}" }
        Log.i(TAG, "GdAHome Muro: accensione, c'e' $produttore: riporto GdAHome a $quando s")
    }

    private fun riporta(app: Context, quale: Int) {
        if (davanti(app)) {
            Log.i(TAG, "GdAHome Muro: accensione, tentativo $quale: GdAHome e' gia' davanti")
            return
        }
        val casa = Intent(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_HOME)
            .setClassName(SISTEMA, "$SISTEMA.ui.AvvioActivity")
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val sistema = runCatching { app.startActivity(casa) }
        if (sistema.isSuccess) {
            Log.i(TAG, "GdAHome Muro: accensione, tentativo $quale: riaperto GdAHome OS")
            return
        }
        Log.w(TAG, "GdAHome Muro: accensione, tentativo $quale: GdAHome OS non si apre (${sistema.exceptionOrNull()})")
        val nostra = app.packageManager.getLaunchIntentForPackage(app.packageName)
        if (nostra == null) {
            Log.w(TAG, "GdAHome Muro: accensione, tentativo $quale: l'app non ha una schermata da aprire")
            return
        }
        val esito = runCatching {
            app.startActivity(
                nostra.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT),
            )
        }
        if (esito.isSuccess) {
            Log.i(TAG, "GdAHome Muro: accensione, tentativo $quale: riaperta l'app")
        } else {
            Log.w(TAG, "GdAHome Muro: accensione, tentativo $quale: l'app non si apre (${esito.exceptionOrNull()})")
        }
    }

    /* GdAHome e' gia' davanti: il processo di questa app e' quello in primo piano. */
    private fun davanti(app: Context): Boolean {
        val am = app.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return false
        val mio = android.os.Process.myPid()
        return am.runningAppProcesses.orEmpty().any {
            it.pid == mio && it.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
        }
    }

    private fun presente(app: Context, pacchetto: String): Boolean =
        runCatching { app.packageManager.getPackageInfo(pacchetto, 0) }.isSuccess

    private companion object {
        const val TAG = "GdAHome"
        const val RIPORTA = "com.gdahome.gdahome.rete.RIPORTA_GDAHOME"
        const val QUALE = "tentativo"
        const val SISTEMA = "com.gdahome.os"
        val PRODUTTORI = listOf("cloud.shelly.stargate", "com.shelly.launcher")
        val TENTATIVI = listOf(15_000L, 45_000L, 90_000L, 150_000L)
    }
}
