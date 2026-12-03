package com.gdahome.gdahome

import android.content.Context
import android.util.Log

/**
 * La cassaforte (flutter_secure_storage 10) che a ogni avvio scriveva nel
 * registro «decryption failed».
 *
 * Il pacchetto, finche' non si e' segnato che il trasloco dal vecchio
 * EncryptedSharedPreferences e' fatto, a ogni avvio apre lo stesso file dei
 * segni col vecchio sistema per vedere se c'e' qualcosa da spostare. Ma in
 * quel file ci sono gia' i segni scritti col sistema nuovo — le chiavi in
 * chiaro, col prefisso del pacchetto — e il vecchio sistema non li sa
 * leggere: lancia «decryption failed», il pacchetto lo scrive nel registro e
 * ripiega sul sistema nuovo. Non si perde niente, ma succede a ogni avvio, e
 * sul pannello lento costa anche il tempo di avviare il vecchio sistema.
 *
 * Qui, prima che Flutter parta: se nel file ci sono solo segni del sistema
 * nuovo (e al piu' le chiavi del vecchio sistema, che non sono segni), non
 * c'e' niente da traslocare, e lo si segna come farebbe il pacchetto. Se c'e'
 * anche una sola voce che potrebbe essere un segno vecchio, non si tocca
 * niente: il trasloco lo fa il pacchetto, come sempre.
 */
object LaCassaforteSenzaErrori {
    private const val TAG = "GdAHome"

    /** I nomi di flutter_secure_storage 10.3, coi valori di serie. */
    const val DATI = "FlutterSecureStorage"
    const val CONFIG = "FlutterSecureStorageConfiguration:FlutterSecureStorage"
    const val CONFIG_VECCHIA = "FlutterSecureStorageConfiguration"
    const val TRASLOCATO = "ENCRYPTED_PREFERENCES_MIGRATED"
    const val PREFISSO = "VGhpcyBpcyB0aGUgcHJlZml4IGZvciBhIHNlY3VyZSBzdG9yYWdlCg"

    /* Le chiavi che il vecchio sistema tiene nello stesso file: le sue, non segni. */
    private const val DEL_VECCHIO = "__androidx_security_crypto_encrypted_prefs_"

    /** Si puo' segnare il trasloco come fatto? */
    fun daSegnare(chiavi: Set<String>, giaSegnato: Boolean): Boolean {
        if (giaSegnato) return false
        val segni = chiavi.filterNot { it.startsWith(DEL_VECCHIO) }
        return segni.isNotEmpty() && segni.all { it.startsWith("${PREFISSO}_") }
    }

    fun sistema(contesto: Context) {
        try {
            val config = contesto.getSharedPreferences(CONFIG, Context.MODE_PRIVATE)
            val segnato =
                if (config.contains(TRASLOCATO)) config.getBoolean(TRASLOCATO, false)
                else contesto.getSharedPreferences(CONFIG_VECCHIA, Context.MODE_PRIVATE)
                    .getBoolean(TRASLOCATO, false)
            val chiavi = contesto.getSharedPreferences(DATI, Context.MODE_PRIVATE).all.keys
            if (!daSegnare(chiavi, segnato)) return
            config.edit().putBoolean(TRASLOCATO, true).apply()
            Log.i(TAG, "GdAHome cassaforte: niente da traslocare, segnato")
        } catch (e: Exception) {
            /* La cassaforte resta com'era: il pacchetto ripiega da se'. */
            Log.w(TAG, "GdAHome cassaforte: non guardata (${e.message})")
        }
    }
}
