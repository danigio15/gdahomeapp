package com.gdahome.gdahome

import android.app.Activity
import android.content.Context
import android.view.MotionEvent
import android.view.ViewGroup
import android.webkit.WebView
import android.widget.FrameLayout
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugins.webviewflutter.WebViewFlutterAndroidExternalApi

/*
 * La plancia del pannello a muro, mostrata da Android e non da Flutter.
 *
 * «Continua a essere lento al tab delle schede.» Sull'NSPanel (RK3326,
 * Android 8.1) il WebView stava dentro Flutter come tessitura: ogni suo
 * fotogramma Android lo disegnava, lo copiava e Flutter lo ricomponeva. Il
 * codice della plancia lavorava il 6% del tempo, il filo principale dell'app
 * il 24%, e quattro fotogrammi su dieci arrivavano tardi.
 *
 * Qui lo stesso WebView — creato dal plugin, con i suoi canali e il suo
 * JavaScript — si stacca da Flutter e si mette sopra, nella finestra
 * dell'activity, a tutto schermo. Lo disegna Android come una vista sua.
 *
 * Quando Flutter deve farsi vedere sopra (l'attesa, una schermata, il menu)
 * il guscio si fa quasi trasparente e lascia passare i tocchi a Flutter, ma
 * il WebView resta acceso e in vista per Android: nascosto non disegnerebbe,
 * e una pagina che non disegna non dice mai «mi vedo».
 *
 * Il Dart chiede (`riquadro/nativa.dart`):
 *  - `mostra` {id, si}: il WebView con quell'identificativo nel guscio, in
 *    vista (`si`) o trasparente; risponde `false` se il WebView non c'e', e
 *    il Dart torna al riquadro di sempre;
 *  - `togli` {id}: il WebView esce dal guscio, il guscio dalla finestra.
 */
class LaPlanciaNativa(private val activity: Activity, private val motore: FlutterEngine) {
    private var guscio: Guscio? = null

    fun collega() {
        MethodChannel(motore.dartExecutor.binaryMessenger, CANALE).setMethodCallHandler { chiamata, risposta ->
            val id = (chiamata.argument<Number>("id"))?.toLong()
            when (chiamata.method) {
                "mostra" -> risposta.success(mostra(id, chiamata.argument<Boolean>("si") == true))
                "togli" -> {
                    togli(id)
                    risposta.success(true)
                }
                else -> risposta.notImplemented()
            }
        }
    }

    fun scollega() {
        MethodChannel(motore.dartExecutor.binaryMessenger, CANALE).setMethodCallHandler(null)
        togli(null)
    }

    @Suppress("DEPRECATION")
    private fun webView(id: Long?): WebView? =
        if (id == null) null
        else try {
            WebViewFlutterAndroidExternalApi.getWebView(motore, id)
        } catch (_: Throwable) {
            null
        }

    private fun mostra(id: Long?, si: Boolean): Boolean {
        val vista = webView(id) ?: return false
        val finestra = activity.findViewById<FrameLayout>(android.R.id.content) ?: return false
        val g = guscio ?: Guscio(activity).also {
            guscio = it
        }
        if (g.parent !== finestra) {
            (g.parent as? ViewGroup)?.removeView(g)
            finestra.addView(g, FrameLayout.LayoutParams(PIENO, PIENO))
        }
        if (vista.parent !== g) {
            (vista.parent as? ViewGroup)?.removeView(vista)
            g.removeAllViews()
            g.addView(vista, FrameLayout.LayoutParams(PIENO, PIENO))
        }
        g.inVista(si)
        return true
    }

    private fun togli(id: Long?) {
        val g = guscio ?: return
        val vista = webView(id)
        if (vista == null || vista.parent === g) g.removeAllViews()
        (g.parent as? ViewGroup)?.removeView(g)
        guscio = null
    }

    /* Il guscio del WebView: in vista prende i tocchi, fuori vista li lascia
     * a Flutter, sotto. Quasi trasparente e non trasparente del tutto: una
     * vista con alfa zero Android non la disegna proprio. */
    private class Guscio(contesto: Context) : FrameLayout(contesto) {
        private var attivo = true

        fun inVista(si: Boolean) {
            attivo = si
            alpha = if (si) 1f else QUASI_NIENTE
        }

        override fun dispatchTouchEvent(evento: MotionEvent): Boolean =
            if (attivo) super.dispatchTouchEvent(evento) else false
    }

    companion object {
        const val CANALE = "gdahome/plancia_nativa"
        private const val PIENO = ViewGroup.LayoutParams.MATCH_PARENT
        private const val QUASI_NIENTE = 0.01f
    }
}
