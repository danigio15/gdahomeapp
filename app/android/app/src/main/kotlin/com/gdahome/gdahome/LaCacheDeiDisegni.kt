package com.gdahome.gdahome

import android.content.Context
import java.io.File

/**
 * La cache dei disegni della scheda video, com'era quando l'app e' partita.
 *
 * Android tiene i programmi gia' preparati per la scheda video in
 * `code_cache/com.android.opengl.shaders_cache`, e a ogni aggiornamento
 * dell'app butta via `code_cache`. L'Analisi hardware l'ha misurato sul
 * pannello: con la cache svuotata la prima apertura di Clima passa da 1,3 a
 * 6,2 s, e disegnare le pagine una volta di nascosto la riporta a 2,5 s.
 *
 * Si guarda una volta per processo, appena l'activity nasce: prima che la
 * WebView la riscriva. La plancia lo chiede con le capacita' del tablet
 * (`lib/casa/lo_schermo.dart`) e, se e' fredda, riscalda le pagine.
 */
object LaCacheDeiDisegni {
    const val NOME = "com.android.opengl.shaders_cache"

    /* Sotto i 4 KB la cache e' appena nata: non c'e' quasi niente dentro. */
    private const val QUASI_VUOTA = 4096L

    /** Fredda all'avvio, o null se non si e' potuto guardare. */
    @Volatile
    var freddaAllAvvio: Boolean? = null
        private set

    /** Fredda se in nessuna delle due cartelle c'e' una cache con dentro qualcosa. */
    fun fredda(cartelle: List<File>): Boolean =
        cartelle.none { File(it, NOME).let { f -> f.isFile && f.length() >= QUASI_VUOTA } }

    fun guarda(contesto: Context) {
        if (freddaAllAvvio != null) return
        freddaAllAvvio = try {
            fredda(
                listOf(
                    contesto.createDeviceProtectedStorageContext().codeCacheDir,
                    contesto.codeCacheDir,
                ),
            )
        } catch (_: Exception) {
            null
        }
    }
}
