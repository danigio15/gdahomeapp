package com.gdahome.gdahome.avvio

import android.os.Handler
import android.os.Looper
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Guarda l'avvio da fuori: da un filo suo, non da quello dell'app.
 *
 * La guardia del primo disegno (`MainActivity`) gira sul filo principale, e
 * se e' quello a essere fermo non gira nemmeno lei: nessuno se ne accorge, e
 * l'app resta sul marchio finche' qualcuno non la chiude a mano. Questa
 * sentinella conta da un altro filo, e dice «fermo» in due casi:
 *  - il filo principale non le risponde da [SILENZIO] (ogni secondo gli
 *     lascia un biglietto, e lui lo deve ritirare);
 *  - e' passato il tempo che le e' stato dato ([guarda]) e nessuno le ha
 *     detto [basta]: ne' il primo fotogramma, ne' la guardia.
 *
 * Conta i **giri**, non l'orologio: un processo che Android ha messo a
 * dormire si sveglia con l'orologio andato avanti, e sembrerebbe fermo da
 * ore senza esserlo mai stato.
 */
class LaSentinellaDellAvvio(
    private val fermo: (perche: String) -> Unit,
) {
    private val principale = Handler(Looper.getMainLooper())
    private var quante = 0

    @Volatile private var inCorso = 0

    /** Si comincia a guardare, per al piu' [entro] millisecondi. Rifarlo ricomincia. */
    @Synchronized
    fun guarda(entro: Long) {
        quante += 1
        val mia = quante
        inCorso = mia
        val biglietto = AtomicBoolean(false)
        Thread({
            var giri = 0L
            var mancati = 0L
            while (inCorso == mia) {
                try {
                    Thread.sleep(PASSO)
                } catch (e: InterruptedException) {
                    return@Thread
                }
                if (inCorso != mia) return@Thread
                giri += 1
                if (biglietto.get()) {
                    mancati += 1
                } else {
                    mancati = 0
                    biglietto.set(true)
                    principale.post { biglietto.set(false) }
                }
                val motivo = perche(giri * PASSO, mancati * PASSO, entro) ?: continue
                if (smetti(mia)) fermo(motivo)
                return@Thread
            }
        }, "gdahome-avvio").apply { isDaemon = true }.start()
    }

    /** Non si guarda piu': l'app ha disegnato, o non e' piu' davanti. */
    @Synchronized
    fun basta() {
        inCorso = 0
    }

    @Synchronized
    private fun smetti(mia: Int): Boolean {
        if (inCorso != mia) return false
        inCorso = 0
        return true
    }

    companion object {
        const val PASSO = 1_000L
        const val SILENZIO = 10_000L

        /** Perche' e' fermo, o niente se non lo e'. */
        fun perche(
            daQuanto: Long,
            muto: Long,
            entro: Long,
        ): String? =
            when {
                muto >= SILENZIO -> "il filo principale non risponde da ${muto / 1000}s"
                daQuanto >= entro -> "nessun fotogramma dopo ${daQuanto / 1000}s, e nessuno ha rimediato"
                else -> null
            }
    }
}
