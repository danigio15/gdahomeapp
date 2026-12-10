/* «Sei sicuro?», per i tasti del widget che non si premono per sbaglio.
 *
 * Una finestrella sopra la schermata Home, e niente app dietro: la stessa
 * domanda che in auto fa `ConfermaInAuto`. Detto «Sì», il comando parte per
 * la strada di tutti gli altri tasti del widget (`LaCasaSulloSchermo.premi`).
 */
package com.gdahome.gdahome.schermo

import android.app.Activity
import android.app.AlertDialog
import android.os.Bundle
import com.gdahome.gdahome.R

class ConfermaSulloSchermo : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val id = intent.getStringExtra(LaCasaSulloSchermo.ID).orEmpty()
        val nome = intent.getStringExtra(LaCasaSulloSchermo.NOME).orEmpty()
        if (id.isEmpty()) {
            finish()
            return
        }
        AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle(nome)
            .setMessage(getString(R.string.auto_conferma, nome))
            .setPositiveButton(R.string.auto_conferma_si) { _, _ ->
                LaCasaSulloSchermo.premi(applicationContext, id, nome, null)
                finish()
            }
            .setNegativeButton(R.string.auto_conferma_no) { _, _ -> finish() }
            .setOnCancelListener { finish() }
            .show()
    }
}
