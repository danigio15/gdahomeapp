package com.gdahome.gdahome.sensori

/**
 * La prossimita' di un sensore che misura, invece di dire 0 o 1.
 *
 * Il fondo e' quello che il sensore dice a stanza vuota, e lo si impara:
 * scende subito a ogni valore piu' basso, e risale piano (un cinquantesimo
 * alla volta) solo mentre nessuno e' vicino, cosi' segue la luce della stanza
 * che cambia senza imparare come fondo una persona ferma davanti.
 *
 * Vicino e' uno scarto netto sopra il fondo — almeno otto, o meta' del fondo
 * se il fondo e' alto — e per tornare lontano basta scendere sotto la meta'
 * dello scarto: due soglie, perche' un valore che balla sulla soglia non
 * accenda e spenga lo schermo di continuo.
 */
class Prossimita(private val scartoMinimo: Float = 8f) {
    private var fondo = Float.NaN

    fun vicino(valore: Float, eraVicino: Boolean): Boolean {
        if (fondo.isNaN() || valore < fondo) fondo = valore
        val scarto = maxOf(scartoMinimo, fondo * 0.5f)
        val vicino = if (eraVicino) valore > fondo + scarto * 0.5f else valore > fondo + scarto
        if (!vicino) fondo += (valore - fondo) / 50f
        return vicino
    }

    /** Il fondo imparato, per il registro: «-» finche' non c'e'. */
    fun fondoDetto(): String = if (fondo.isNaN()) "-" else "%.1f".format(fondo)
}
