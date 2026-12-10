/* L'antifurto a un tocco, fuori dall'app.
 *
 * La piastrella delle impostazioni rapide (la tendina che scende dall'alto) e
 * la scorciatoia che compare tenendo premuta l'icona aprono la pagina
 * «Antifurto» dell'app, `gdahome://antifurto` (`lib/schermate/l_antifurto.dart`).
 * Non comandano niente da sole: la casa la comanda l'app, sul suo filo, e
 * inserire o disinserire chiede prima il volto o l'impronta.
 *
 * Col telefono bloccato la piastrella chiede prima di sbloccarlo
 * (`unlockAndRun`): dalla tendina di un telefono trovato su un tavolo non si
 * apre niente.
 */
package com.gdahome.gdahome.antifurto

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import com.gdahome.gdahome.R

private const val LINK = "gdahome://antifurto"

/** L'intento che apre la pagina: solo questa app, mai un'altra col link. */
private fun laPagina(context: Context): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse(LINK))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

class LaPiastrellaDellAntifurto : TileService() {
    override fun onStartListening() {
        super.onStartListening()
        val piastrella = qsTile ?: return
        /* Non sa com'e' l'antifurto (lo sa l'app, sul filo): e' un tasto
         * che apre, sempre pronto. */
        piastrella.state = Tile.STATE_INACTIVE
        piastrella.updateTile()
    }

    override fun onClick() {
        super.onClick()
        if (isLocked) unlockAndRun { apri() } else apri()
    }

    private fun apri() {
        val intento = laPagina(this)
        runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startActivityAndCollapse(
                    PendingIntent.getActivity(
                        this,
                        0,
                        intento,
                        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
                    ),
                )
            } else {
                @Suppress("DEPRECATION")
                startActivityAndCollapse(intento)
            }
        }
    }
}

/** La scorciatoia sull'icona: si rimette a ogni apertura, costa niente. */
object LaScorciatoiaDellAntifurto {
    fun metti(context: Context) {
        runCatching {
            val gestore = context.getSystemService(ShortcutManager::class.java) ?: return
            val scorciatoia = ShortcutInfo.Builder(context, "antifurto")
                .setShortLabel(context.getString(R.string.antifurto_scorciatoia_breve))
                .setLongLabel(context.getString(R.string.antifurto_scorciatoia_lunga))
                .setIcon(Icon.createWithResource(context, R.drawable.piastrella_antifurto))
                .setIntent(laPagina(context))
                .build()
            gestore.addDynamicShortcuts(listOf(scorciatoia))
        }
    }
}
