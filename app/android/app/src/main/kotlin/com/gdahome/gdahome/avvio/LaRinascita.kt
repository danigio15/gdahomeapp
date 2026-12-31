package com.gdahome.gdahome.avvio

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Process
import com.gdahome.gdahome.MainActivity

/**
 * Chiude il processo dell'app e la riapre: vedi [LaRipartenza].
 *
 * Vive in un processo suo (`android:process` nel manifesto): quello dell'app
 * puo' essere fermo, e uno fermo non si chiude e non si riapre da solo. Non
 * disegna niente — ha lo stesso fondo della schermata d'avvio — e dura un
 * attimo: chiude, riapre, e chiude anche se stessa.
 *
 * Non e' esportata: la puo' chiamare solo l'app. E qualunque cosa le si
 * passi, riapre `MainActivity` e nient'altro.
 */
class LaRinascita : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val diPrima = intent?.getIntExtra(LaRipartenza.PID, -1) ?: -1
        if (diPrima > 0 && diPrima != Process.myPid()) {
            runCatching { Process.killProcess(diPrima) }
        }
        @Suppress("DEPRECATION")
        val chiesto = runCatching { intent?.getParcelableExtra<Intent>(LaRipartenza.DA_RIAPRIRE) }.getOrNull()
        val nuova =
            (if (chiesto != null) Intent(chiesto) else Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)).apply {
                setClass(this@LaRinascita, MainActivity::class.java)
                /* Gli extra della guardia del primo disegno non valgono per
                 * un processo nuovo: si riparte come dall'icona. */
                removeExtra(LaRipartenza.MOTORE_SUO)
                removeExtra(LaRipartenza.RIAPERTA)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
            }
        runCatching { startActivity(nuova) }
        finish()
        Runtime.getRuntime().exit(0)
    }
}
