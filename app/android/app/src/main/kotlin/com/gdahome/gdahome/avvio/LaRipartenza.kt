package com.gdahome.gdahome.avvio

import android.content.Context
import android.content.Intent
import android.os.Process
import android.util.Log
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean

/**
 * L'app che resta sul marchio riparte da sola, da capo.
 *
 * Dal campo, con la foto dello schermo: il marchio sul fondo scuro, «resta
 * bloccato così, devo forzare e riparte». L'arresto forzato chiude il
 * processo, e il processo nuovo disegna: quindi quello che non va sta nel
 * processo, non nel telefono e non nei dati. La guardia del primo disegno
 * (`MainActivity`) fin qui cambiava il motore dentro lo stesso processo, e
 * non bastava.
 *
 * Qui si fa quello che fa chi tiene il telefono in mano: si chiude il
 * processo e si riapre l'app. Lo fa [LaRinascita], una activity piccola che
 * vive in un processo suo: chiude questo, riapre `MainActivity`, e se ne va.
 * Da un altro processo perche' deve funzionare anche quando questo non da'
 * piu' retta a nessuno.
 *
 * Una volta sola ogni [PAUSA_FRA_DUE]: se anche il processo nuovo non
 * disegna, ripartire ancora non servirebbe, e l'app non deve girare in
 * tondo. L'ora dell'ultima ripartenza sta su un file, perche' deve
 * sopravvivere al processo.
 *
 * E si tiene nota di quello che la guardia ha visto ([annota]), sullo stesso
 * file: il registro di Android non lo legge nessuno, e una segnalazione
 * fatta dopo deve poter dire cos'e' successo (riga `avvio_guardia`).
 */
object LaRipartenza {
    private const val TAG = "GdAHome"
    private const val DOVE = "gdahome_avvio"
    private const val ALLE = "ricominciato_alle"
    private const val NOTE = "note"

    /** Gli extra di [LaRinascita]. */
    const val PID = "gdahome.processo_di_prima"
    const val DA_RIAPRIRE = "gdahome.da_riaprire"

    /** Gli extra dell'activity riaperta dalla guardia del primo disegno (`MainActivity`). */
    const val MOTORE_SUO = "gdahome.motore_suo"
    const val RIAPERTA = "gdahome.riaperta_dalla_guardia"

    const val PAUSA_FRA_DUE = 120_000L
    private const val QUANTE_NOTE = 12
    private const val QUANTO_LUNGA = 600

    private val partita = AtomicBoolean(false)

    /** Se si puo' ripartire adesso: mai due volte di fila. */
    fun siPuo(adesso: Long, ultimaAlle: Long): Boolean =
        ultimaAlle <= 0L || adesso < ultimaAlle || adesso - ultimaAlle >= PAUSA_FRA_DUE

    /** Le note con [cosa] in fondo: le ultime [QUANTE_NOTE], una per riga. */
    fun conLaNota(note: String, cosa: String, quando: String): String {
        val riga = "$quando $cosa".replace('\n', ' ').take(QUANTO_LUNGA)
        return (note.lines().filter { it.isNotBlank() } + riga).takeLast(QUANTE_NOTE).joinToString("\n")
    }

    private fun adesso(): String = SimpleDateFormat("dd/MM HH:mm:ss", Locale.ROOT).format(Date())

    /** Una riga nel registro di Android e fra le note. */
    fun annota(contesto: Context, cosa: String) {
        Log.w(TAG, "GdAHome avvio: $cosa")
        try {
            val segni = contesto.applicationContext.getSharedPreferences(DOVE, Context.MODE_PRIVATE)
            synchronized(this) {
                segni.edit().putString(NOTE, conLaNota(segni.getString(NOTE, "") ?: "", cosa, adesso())).apply()
            }
        } catch (e: Exception) {
            /* Le note sono un aiuto: non scritte, pazienza. */
        }
    }

    /** Quello che la guardia ha visto, per la segnalazione. */
    fun note(contesto: Context): String =
        try {
            contesto.applicationContext.getSharedPreferences(DOVE, Context.MODE_PRIVATE).getString(NOTE, "") ?: ""
        } catch (e: Exception) {
            ""
        }

    /**
     * Chiude il processo e riapre l'app con [daRiaprire] (lo stesso intent:
     * un link che il processo fermo non ha letto lo legge quello nuovo).
     * Falso se non si riparte: lo si e' appena fatto, o non si riesce.
     * Si puo' chiamare da qualunque filo.
     */
    fun ricomincia(
        contesto: Context,
        perche: String,
        daRiaprire: Intent?,
    ): Boolean {
        val app = contesto.applicationContext
        try {
            val segni = app.getSharedPreferences(DOVE, Context.MODE_PRIVATE)
            val ora = System.currentTimeMillis()
            if (!siPuo(ora, segni.getLong(ALLE, 0L))) {
                annota(app, "non si ricomincia da capo, lo si è appena fatto ($perche)")
                return false
            }
            if (!partita.compareAndSet(false, true)) return true
            /* Subito sul file, e non «quando capita»: fra un attimo il
             * processo non c'e' piu'. */
            synchronized(this) {
                segni
                    .edit()
                    .putLong(ALLE, ora)
                    .putString(
                        NOTE,
                        conLaNota(segni.getString(NOTE, "") ?: "", "si ricomincia da capo: $perche", adesso()),
                    ).commit()
            }
            Log.w(TAG, "GdAHome avvio: si ricomincia da capo: $perche")
            val rinascita =
                Intent(app, LaRinascita::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    putExtra(PID, Process.myPid())
                    if (daRiaprire != null) putExtra(DA_RIAPRIRE, daRiaprire)
                }
            app.startActivity(rinascita)
            return true
        } catch (e: Exception) {
            partita.set(false)
            annota(app, "non si riesce a ricominciare da capo: $e")
            return false
        }
    }
}
