/* La casa sulla schermata Home: il widget.
 *
 * La regola e' quella dell'auto e dell'orologio: il widget con la casa non
 * parla. Legge la stessa fotografia che l'app lascia per l'auto
 * (`auto/LaFotoDellaCasa.kt`), i comandi scelti (`auto/IComandiInAuto.kt`) e
 * il biglietto di Premium (`auto/LaLicenzaInAuto.kt`); premuto un tasto, lo fa
 * partire per la strada di sempre — il comando lasciato scritto e il motore
 * dei comandi svegliato (`auto/IlPonteDellAuto.kt`) — e dice com'e' finita
 * con le stesse parole che si leggono al polso.
 *
 * ── Quali tasti ──────────────────────────────────────────────────────────
 *
 * Quattro: quelli scelti per il widget, dal menu dell'app («Widget del
 * telefono», `gdahome-widget-comandi.json`), e solo quelli — «non in gdanav,
 * non c'entra nulla»: i comandi dell'auto qui non entrano. Chi non ha mai
 * scelto niente trova comunque la sua casa, non un riquadro vuoto: i
 * dispositivi che la plancia manda all'auto — con com'e' messo ognuno,
 * «Aperto», «Accesa» — poi le azioni rapide della plancia.
 *
 * ── Quando si ridisegna ──────────────────────────────────────────────────
 *
 * Ogni volta che l'app riscrive uno dei tre file: e' lo stesso colpetto che
 * porta la fotografia all'orologio (`IlTramiteDellOrologio.collega`). Senza
 * colpetti, ogni mezz'ora, per dire quanto e' vecchia la fotografia. Il
 * widget non tiene sveglio niente.
 *
 * ── Quello che non fa ────────────────────────────────────────────────────
 *
 * Non inventa. Senza fotografia dice di aprire l'app, senza Premium dice che
 * serve Premium, e l'ora accanto al nome della casa e' quella in cui la
 * plancia ha scattato la fotografia: «Accesa» delle 8:12 non e' «Accesa»
 * adesso, e chi guarda lo deve poter sapere.
 */
package com.gdahome.gdahome.schermo

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.text.format.DateUtils
import android.view.View
import android.widget.RemoteViews
import android.widget.Toast
import com.gdahome.gdahome.R
import com.gdahome.gdahome.auto.IlPonteDellAuto
import com.gdahome.gdahome.auto.LaLicenzaInAuto
import com.gdahome.gdahome.auto.NOME_DEL_WIDGET
import com.gdahome.gdahome.auto.ilDisegno
import com.gdahome.gdahome.auto.ilGenere
import com.gdahome.gdahome.auto.lasciaIlComando
import com.gdahome.gdahome.auto.leggiIComandi
import com.gdahome.gdahome.auto.leggiLaFoto
import com.gdahome.gdahome.orologio.IlTramiteDellOrologio
import org.json.JSONObject
import java.text.DateFormat

/** Un tasto del widget, da qualunque dei tre elenchi venga. */
data class TastoSulloSchermo(
    val id: String,
    val nome: String,
    /** «varco», «luce»…: il disegno, lo stesso dell'auto. */
    val segno: String,
    /** Com'e' messo adesso, per i dispositivi: «Aperto», «Accesa». */
    val stato: String = "",
    val acceso: Boolean = false,
    /** «Sei sicuro?» prima di partire: una serratura non si apre per un tocco sbagliato. */
    val conferma: Boolean = false,
)

/** Quello che il widget mostra: tutto deciso qui, cosi' si prova senza schermo. */
data class LaCasaDaMostrare(
    val casa: String,
    val quando: Long,
    val inCasa: Int,
    val conPersone: Boolean,
    val tasti: List<TastoSulloSchermo>,
    val premium: Boolean,
    val conFoto: Boolean,
)

const val TASTI_SULLO_SCHERMO = 4

/** I tasti, come detto sopra, senza doppioni e al piu' [quanti]. */
fun iTastiSulloSchermo(context: Context, quanti: Int = TASTI_SULLO_SCHERMO): List<TastoSulloSchermo> {
    val fuori = mutableListOf<TastoSulloSchermo>()
    val visti = mutableSetOf<String>()
    fun metti(t: TastoSulloSchermo) {
        if (fuori.size < quanti && visti.add(t.id)) fuori.add(t)
    }
    val foto = leggiLaFoto(context)
    val scelti = leggiIComandi(context, NOME_DEL_WIDGET)
    if (scelti != null) {
        /* Anche i tasti scelti dicono se la luce e' accesa: lo stato e' quello
         * della fotografia della casa, lo stesso dei tasti scelti da soli. */
        val comeSono = foto?.dispositivi.orEmpty().associateBy { it.id }
        scelti.comandi.forEach {
            val adesso = comeSono[it.entita.ifEmpty { it.id }] ?: comeSono[it.id]
            metti(
                TastoSulloSchermo(
                    id = it.id,
                    nome = it.nome,
                    segno = it.icona.ifEmpty { ilGenere(it.genere, it.dominio) },
                    stato = adesso?.stato.orEmpty(),
                    acceso = adesso?.acceso == true,
                    conferma = it.conferma,
                ),
            )
        }
        return fuori
    }
    foto?.dispositivi.orEmpty().forEach {
        metti(TastoSulloSchermo(id = it.id, nome = it.nome, segno = it.genere, stato = it.stato, acceso = it.acceso))
    }
    foto?.azioni.orEmpty().forEach {
        metti(TastoSulloSchermo(id = it.id, nome = it.nome, segno = it.segno.ifEmpty { "azione" }))
    }
    return fuori
}

fun laCasaDaMostrare(context: Context): LaCasaDaMostrare {
    val premium = LaLicenzaInAuto.premium(context)
    val foto = leggiLaFoto(context)
    return LaCasaDaMostrare(
        casa = foto?.casa.orEmpty(),
        quando = foto?.quando ?: 0L,
        inCasa = foto?.persone.orEmpty().count { it.inCasa },
        conPersone = foto?.persone.orEmpty().isNotEmpty(),
        /* Senza Premium i nomi di casa non si mettono in mostra: come al polso. */
        tasti = if (premium) iTastiSulloSchermo(context) else emptyList(),
        premium = premium,
        conFoto = foto != null,
    )
}

class LaCasaSulloSchermo : AppWidgetProvider() {
    override fun onUpdate(context: Context, gestore: AppWidgetManager, quali: IntArray) {
        ridisegna(context, gestore, quali)
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == PREMI) {
            val id = intent.getStringExtra(ID).orEmpty()
            val nome = intent.getStringExtra(NOME).orEmpty()
            premi(context.applicationContext, id, nome, goAsync())
            return
        }
        super.onReceive(context, intent)
    }

    companion object {
        const val PREMI = "com.gdahome.gdahome.schermo.PREMI"
        const val ID = "id"
        const val NOME = "nome"
        /** Il disegno del tasto («varco», «luce»…), per la conferma. */
        const val SEGNO = "segno"

        /** Quanto si aspetta che il Dart dica com'e' finita: come al polso. */
        private const val ATTESA_MS = 9_000L

        private val principale = Handler(Looper.getMainLooper())

        /** Ridisegna tutti i widget messi sulla schermata. Non solleva mai. */
        fun ridisegna(context: Context) {
            runCatching {
                val gestore = AppWidgetManager.getInstance(context) ?: return
                val quali = gestore.getAppWidgetIds(ComponentName(context, LaCasaSulloSchermo::class.java))
                if (quali.isNotEmpty()) ridisegna(context, gestore, quali)
            }
        }

        private fun ridisegna(context: Context, gestore: AppWidgetManager, quali: IntArray) {
            val vista = runCatching { disegna(context, laCasaDaMostrare(context)) }.getOrNull() ?: return
            runCatching { gestore.updateAppWidget(quali, vista) }
        }

        /**
         * Lascia scritto il comando, sveglia l'app, e dice com'e' finita.
         *
         * Il «Fatto» arriva quando la casa ha risposto, non quando il file e'
         * scritto: «dice fatto ma non fa nulla» e' gia' successo al polso.
         */
        fun premi(context: Context, id: String, nome: String, attesa: BroadcastReceiver.PendingResult?) {
            fun dillo(testo: String) {
                runCatching {
                    Toast.makeText(context, if (nome.isEmpty()) testo else "$nome: $testo", Toast.LENGTH_SHORT).show()
                }
            }
            if (!LaLicenzaInAuto.premium(context)) {
                dillo(context.getString(R.string.schermo_serve_premium))
                ridisegna(context)
                attesa?.finish()
                return
            }
            if (id.isEmpty() || !lasciaIlComando(context, id)) {
                dillo(context.getString(R.string.schermo_non_parte))
                attesa?.finish()
                return
            }
            var finito = false
            val chiudi: (String?) -> Unit = { testo ->
                if (!finito) {
                    finito = true
                    if (testo != null) dillo(testo)
                    ridisegna(context)
                    attesa?.finish()
                }
            }
            val tardi = Runnable { chiudi(context.getString(R.string.schermo_mandato)) }
            principale.postDelayed(tardi, ATTESA_MS)
            IlPonteDellAuto.sveglia(context) { com ->
                principale.post {
                    principale.removeCallbacks(tardi)
                    val detto = runCatching {
                        JSONObject(IlTramiteDellOrologio.comEFinita(com)).optString("testo")
                    }.getOrNull()
                    chiudi(detto)
                }
            }
        }

        /** L'intento che apre l'app: solo questa, mai un'altra. */
        private fun apriLApp(context: Context): PendingIntent? {
            val intento = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
            intento.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            return PendingIntent.getActivity(
                context,
                0,
                intento,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
        }

        private fun ilTasto(context: Context, posto: Int, tasto: TastoSulloSchermo): PendingIntent {
            /* Un dato diverso per ogni posto: altrimenti Android tiene un
             * intento solo e i quattro tasti premono tutti l'ultimo. */
            val dati = Uri.parse("gdahome-schermo://tasto/$posto")
            if (tasto.conferma) {
                val intento = Intent(context, ConfermaSulloSchermo::class.java)
                    .setData(dati)
                    .putExtra(ID, tasto.id)
                    .putExtra(NOME, tasto.nome)
                    .putExtra(SEGNO, tasto.segno)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_HISTORY)
                return PendingIntent.getActivity(
                    context,
                    100 + posto,
                    intento,
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
                )
            }
            val intento = Intent(context, LaCasaSulloSchermo::class.java)
                .setAction(PREMI)
                .setData(dati)
                .putExtra(ID, tasto.id)
                .putExtra(NOME, tasto.nome)
            return PendingIntent.getBroadcast(
                context,
                posto,
                intento,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
        }

        private val POSTI = listOf(
            Triple(R.id.schermo_tasto_0, R.id.schermo_segno_0, R.id.schermo_nome_0),
            Triple(R.id.schermo_tasto_1, R.id.schermo_segno_1, R.id.schermo_nome_1),
            Triple(R.id.schermo_tasto_2, R.id.schermo_segno_2, R.id.schermo_nome_2),
            Triple(R.id.schermo_tasto_3, R.id.schermo_segno_3, R.id.schermo_nome_3),
        )
        private val STATI = listOf(
            R.id.schermo_stato_0,
            R.id.schermo_stato_1,
            R.id.schermo_stato_2,
            R.id.schermo_stato_3,
        )

        /** Il colore di un disegno: gli stessi generi dell'auto, coi colori dell'app. */
        internal fun laTinta(context: Context, quale: String, acceso: Boolean): Int {
            val colore = when (quale) {
                "varco", "porta" -> R.color.schermo_blu
                "luce" -> if (acceso) R.color.schermo_ambra else R.color.schermo_tenue
                "presa" -> if (acceso) R.color.schermo_verde else R.color.schermo_tenue
                "scena" -> R.color.schermo_viola
                "serratura" -> R.color.schermo_rosso
                else -> R.color.schermo_testo
            }
            return context.getColor(colore)
        }

        fun disegna(context: Context, casa: LaCasaDaMostrare): RemoteViews {
            val vista = RemoteViews(context.packageName, R.layout.schermo_casa)
            apriLApp(context)?.let { vista.setOnClickPendingIntent(R.id.schermo_testa, it) }
            vista.setTextViewText(
                R.id.schermo_casa,
                casa.casa.ifEmpty { context.getString(R.string.schermo_gdahome) },
            )
            val sotto = mutableListOf<String>()
            if (casa.premium && casa.conPersone) {
                sotto.add(
                    if (casa.inCasa == 0) context.getString(R.string.schermo_nessuno_in_casa)
                    else context.getString(R.string.schermo_in_casa, casa.inCasa),
                )
            }
            if (casa.premium && casa.quando > 0L) {
                sotto.add(
                    DateUtils.formatSameDayTime(
                        casa.quando,
                        System.currentTimeMillis(),
                        DateFormat.SHORT,
                        DateFormat.SHORT,
                    ).toString(),
                )
            }
            vista.setTextViewText(R.id.schermo_come, sotto.joinToString(" · "))
            vista.setViewVisibility(R.id.schermo_come, if (sotto.isEmpty()) View.GONE else View.VISIBLE)

            val messaggio = when {
                !casa.premium -> context.getString(R.string.schermo_senza_premium)
                !casa.conFoto && casa.tasti.isEmpty() -> context.getString(R.string.schermo_senza_casa)
                casa.tasti.isEmpty() -> context.getString(R.string.schermo_senza_tasti)
                else -> null
            }
            vista.setTextViewText(R.id.schermo_messaggio, messaggio.orEmpty())
            vista.setViewVisibility(R.id.schermo_messaggio, if (messaggio == null) View.GONE else View.VISIBLE)
            vista.setViewVisibility(R.id.schermo_tasti, if (messaggio == null) View.VISIBLE else View.GONE)
            if (messaggio != null) {
                apriLApp(context)?.let { vista.setOnClickPendingIntent(R.id.schermo_messaggio, it) }
            }

            POSTI.forEachIndexed { posto, (riquadro, segno, nome) ->
                val tasto = casa.tasti.getOrNull(posto)
                if (tasto == null) {
                    /* Il posto resta, vuoto: quattro tasti larghi uguali
                     * anche con due comandi, invece di due tasti enormi. */
                    vista.setViewVisibility(riquadro, View.INVISIBLE)
                    return@forEachIndexed
                }
                vista.setViewVisibility(riquadro, View.VISIBLE)
                vista.setImageViewResource(segno, ilDisegno(tasto.segno))
                vista.setInt(segno, "setColorFilter", laTinta(context, tasto.segno, tasto.acceso))
                vista.setTextViewText(nome, tasto.nome)
                /* Con lo stato sotto il nome sta su una riga: su due, «Accesa»
                 * usciva dal tasto. */
                vista.setInt(nome, "setMaxLines", if (tasto.stato.isEmpty()) 2 else 1)
                vista.setTextViewText(STATI[posto], tasto.stato)
                vista.setViewVisibility(STATI[posto], if (tasto.stato.isEmpty()) View.GONE else View.VISIBLE)
                vista.setContentDescription(
                    riquadro,
                    if (tasto.stato.isEmpty()) tasto.nome else "${tasto.nome}, ${tasto.stato}",
                )
                vista.setOnClickPendingIntent(riquadro, ilTasto(context, posto, tasto))
            }
            return vista
        }
    }
}
