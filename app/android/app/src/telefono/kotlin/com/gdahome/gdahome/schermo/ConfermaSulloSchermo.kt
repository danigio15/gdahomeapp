/* «Lo mando alla casa?», per i tasti del widget che non si premono per sbaglio.
 *
 * Una scheda in basso sopra la schermata Home, e niente app dietro: la stessa
 * domanda che in auto fa `ConfermaInAuto`. Era la finestra di Android, col
 * nome due volte e «No / Sì» («non mi piace la conferma»): adesso ha i
 * colori, gli angoli e il disegno del tasto del widget
 * (`layout/schermo_conferma.xml`). Detto «Conferma», il comando parte per la
 * strada di tutti gli altri tasti del widget (`LaCasaSulloSchermo.premi`);
 * «Annulla», «indietro» o un tocco fuori dalla scheda non mandano niente.
 */
package com.gdahome.gdahome.schermo

import android.app.Activity
import android.content.res.ColorStateList
import android.os.Bundle
import android.view.View
import android.widget.ImageView
import android.widget.TextView
import com.gdahome.gdahome.R
import com.gdahome.gdahome.auto.ilDisegno

class ConfermaSulloSchermo : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val id = intent.getStringExtra(LaCasaSulloSchermo.ID).orEmpty()
        val nome = intent.getStringExtra(LaCasaSulloSchermo.NOME).orEmpty()
        val segno = intent.getStringExtra(LaCasaSulloSchermo.SEGNO).orEmpty()
        if (id.isEmpty()) {
            finish()
            return
        }
        setContentView(R.layout.schermo_conferma)

        val tinta = LaCasaSulloSchermo.laTinta(this, segno, acceso = false)
        findViewById<ImageView>(R.id.conferma_segno).apply {
            setImageResource(ilDisegno(segno))
            setColorFilter(tinta)
        }
        findViewById<TextView>(R.id.conferma_nome).text = nome
        /* «Conferma» col colore del disegno; un'azione qualunque (disegnata
         * col colore del testo) col blu dell'app. */
        val colore = if (tinta == getColor(R.color.schermo_testo)) getColor(R.color.schermo_blu) else tinta
        findViewById<TextView>(R.id.conferma_si).apply {
            backgroundTintList = ColorStateList.valueOf(colore)
            contentDescription = "${getString(R.string.schermo_conferma_si)}: $nome"
            setOnClickListener {
                isEnabled = false
                LaCasaSulloSchermo.premi(applicationContext, id, nome, null)
                chiudi()
            }
        }
        findViewById<TextView>(R.id.conferma_no).setOnClickListener { chiudi() }
        findViewById<View>(R.id.conferma_fuori).setOnClickListener { chiudi() }

        /* La scheda sale dal basso, come i fogli dell'app. */
        val scheda = findViewById<View>(R.id.conferma_scheda)
        scheda.translationY = resources.displayMetrics.density * 80
        scheda.alpha = 0f
        scheda.animate().translationY(0f).alpha(1f).setDuration(180).start()
    }

    private fun chiudi() {
        finish()
        @Suppress("DEPRECATION")
        overridePendingTransition(0, android.R.anim.fade_out)
    }
}
