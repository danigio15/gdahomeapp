package com.gdahome.gdahome.rete

import android.app.ActivityManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper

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
 */
class AllAccensione : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        val app = context.applicationContext
        if (PRODUTTORI.none { presente(app, it) }) return
        val attesa = Handler(Looper.getMainLooper())
        for (dopo in TENTATIVI) attesa.postDelayed({ riporta(app) }, dopo)
    }

    private fun riporta(app: Context) {
        if (davanti(app)) return
        val casa = Intent(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_HOME)
            .setClassName(SISTEMA, "$SISTEMA.ui.AvvioActivity")
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (runCatching { app.startActivity(casa) }.isSuccess) return
        val nostra = app.packageManager.getLaunchIntentForPackage(app.packageName) ?: return
        runCatching {
            app.startActivity(
                nostra.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT),
            )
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
        const val SISTEMA = "com.gdahome.os"
        val PRODUTTORI = listOf("cloud.shelly.stargate", "com.shelly.launcher")
        val TENTATIVI = listOf(15_000L, 45_000L, 90_000L, 150_000L)
    }
}
