package com.gdahome.gdahome

import android.Manifest
import android.app.DownloadManager
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.os.PowerManager
import android.os.SystemClock
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.util.Log
import android.view.WindowManager
import androidx.activity.enableEdgeToEdge
import com.gdahome.gdahome.antifurto.LaScorciatoiaDellAntifurto
import com.gdahome.gdahome.auto.IlNavigatoreInAuto
import com.gdahome.gdahome.avvio.LaRipartenza
import com.gdahome.gdahome.avvio.LaSentinellaDellAvvio
import com.gdahome.gdahome.orologio.IlTramiteDellOrologio
import com.gdahome.gdahome.rete.IlCustode
import com.gdahome.gdahome.rete.IlPannello
import com.gdahome.gdahome.rete.LaReteSveglia
import com.gdahome.gdahome.salute.LaSaluteAdAppChiusa
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.embedding.engine.FlutterEngineCache
import io.flutter.embedding.engine.renderer.FlutterUiDisplayListener
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import io.flutter.plugin.common.MethodChannel
import com.gdahome.gdahome.sensori.Prossimita
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.lang.ref.WeakReference

/*
 * Una FlutterFragmentActivity e non una FlutterActivity.
 *
 * Lo chiede `local_auth`: BiometricPrompt e' un frammento di AndroidX, e per
 * mostrarlo gli serve una activity che sappia tenere dei frammenti. Con una
 * FlutterActivity normale il volto e l'impronta non falliscono con un errore
 * chiaro — sollevano `no_fragment_activity`, che e' un guasto e non un «no».
 */
class MainActivity : FlutterFragmentActivity(), FlutterUiDisplayListener {
    /*
     * Nella versione col navigatore in auto il motore e' uno per il telefono
     * e per la macchina, e lo tiene `IlNavigatoreInAuto`: se Android Auto
     * l'ha gia' acceso, si riusa. Nella gdahome di sempre ognuno il suo, come
     * prima.
     *
     * Si prende **per nome**, dalla cache, e non passandolo
     * (`provideFlutterEngine`, com'era). La differenza sta tutta nella
     * chiusura: un motore passato FlutterFragmentActivity lo spegne quando
     * l'activity se ne va — il suo frammento nasce con «distruggi il motore
     * con me» — e la cache restava con un motore spento in mano. Da li' la
     * macchina riceveva quello: niente GPS e niente dati dell'auto finche'
     * non si riapriva l'app. Uno preso per nome resta acceso
     * (`shouldDestroyEngineWithHost` e' falso), e l'activity lo usa e basta.
     *
     * Si accende **prima** di `super.onCreate`: quando Android ricrea
     * l'activity dopo aver chiuso il processo, il frammento torna da solo col
     * nome del motore scritto dentro, e lo cerca subito.
     *
     * Dopo, lo schermo intero come lo vuole Android 15 (`enableEdgeToEdge`):
     * la plancia sotto l'orologio e sotto i gesti, con le barre trasparenti,
     * anche sui telefoni piu' vecchi. Lo chiedeva Google Play («la
     * visualizzazione edge-to-edge potrebbe non essere disponibile per tutti
     * gli utenti»): FlutterFragmentActivity, da sola, sotto Android 15 mette
     * ancora la barra in alto grigia col vecchio `setStatusBarColor`. Va
     * dopo `super.onCreate`, che quella barra la colora: cosi' l'ultima
     * parola e' questa. Dove non scrivere lo sa gia' la plancia (SafeArea e
     * `Servitore.margini`), come su Android 15.
     */
    override fun onCreate(savedInstanceState: Bundle?) {
        /* Per prima, la sentinella: guarda da un filo suo, e se quello che
         * segue non torna piu' se ne accorge lei (vedi la guardia del primo
         * disegno). Qui senza tetto di tempo, solo «il filo principale non
         * risponde»: il tetto lo mette `onResume`, quando l'app e' davanti. */
        if (ricominciaDaSola()) sentinella.guarda(Long.MAX_VALUE)
        /* Prima che la WebView la riscriva: com'e' la cache dei disegni. */
        LaCacheDeiDisegni.guarda(this)
        /* Prima che Flutter apra la cassaforte. */
        LaCassaforteSenzaErrori.sistema(this)
        /* «Antifurto» tenendo premuta l'icona (`antifurto/`). */
        LaScorciatoiaDellAntifurto.metti(this)
        motoreSuo =intent?.getBooleanExtra(MOTORE_SUO, false) == true
        riaperta = intent?.getBooleanExtra(RIAPERTA, false) == true
        if (IlNavigatoreInAuto.acceso(this) && !motoreSuo) evitaIlMotoreCheNonDisegna()
        if (IlNavigatoreInAuto.acceso(this) && !motoreSuo) {
            /* Nel registro, prima di prenderlo: com'era il motore che si
             * trova. «acceso da auto» e' quello che Android Auto ha acceso
             * senza schermo, ed e' il caso da guardare quando l'app resta sul
             * marchio. */
            Log.i(TAG, "GdAHome avvio: activity, motore condiviso: ${IlNavigatoreInAuto.comeEAcceso()}")
            motoreGiaAcceso = FlutterEngineCache.getInstance().contains(IlNavigatoreInAuto.MOTORE)
            IlNavigatoreInAuto.motore(this)
        } else {
            Log.i(TAG, "GdAHome avvio: activity, motore suo" + if (riaperta) " (riaperta dalla guardia)" else "")
        }
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        /* Sul pannello il Wi-Fi resta sveglio (`rete/LaReteSveglia`); sul
         * telefono non fa niente. */
        LaReteSveglia.tieni(this)
    }

    override fun getCachedEngineId(): String? =
        if (IlNavigatoreInAuto.acceso(this) && !motoreSuo) IlNavigatoreInAuto.MOTORE else super.getCachedEngineId()

    /* ─── La guardia del primo disegno ───────────────────────────────────
     *
     * Dal campo: l'app aperta dopo aver guidato con Android Auto restava sul
     * marchio del sistema, il fondo scuro col logo, «non si ricollega», e ne
     * usciva solo riavviando il telefono. Il marchio resta finche' Flutter
     * non disegna il primo fotogramma (`delayFirstAndroidViewDraw` di
     * FlutterFragment): se il motore che si prende per nome non disegna — il
     * suo Dart fermo, o fermo prima di `runApp`, o rimasto in uno stato da
     * cui non esce — nessuno lo dice, e il motore resta li', acceso per
     * l'auto e col processo tenuto su dal servizio in primo piano della
     * posizione. Ogni apertura ritrovava lo stesso motore.
     *
     * Adesso, se dopo [attesaDelPrimoDisegno] con l'activity davanti il
     * primo fotogramma non c'e':
     *  1. si scrive nel registro (`GdAHome avvio:`), con chi ha acceso il
     *     motore e da quanto;
     *  2. si chiede al Dart «ci sei?» (`gdahome/avvio`): se risponde, nel
     *     registro va il suo diario dell'avvio, che dice dove si e' fermato;
     *  3. fuori dalla macchina, si ricomincia da capo: si chiude il processo
     *     e si riapre l'app (`avvio/LaRipartenza`). E' quello che faceva a
     *     mano chi segnalava — «devo forzare e riparte» — e cambiare solo il
     *     motore, come si faceva qui, a lui non bastava;
     *  4. in macchina il processo non si chiude, perche' dentro c'e' il
     *     viaggio. Col motore condiviso, se il Dart risponde il motore resta
     *     all'auto e il telefono riparte con un motore suo; altrimenti il
     *     motore si toglie dalla cache e se ne accende uno nuovo, per il
     *     telefono e per l'auto (`IlNavigatoreInAuto.motore` ricollega i
     *     canali dell'auto al nuovo, e il suo Dart chiede da se' se si e' in
     *     macchina). Lo stesso se da capo si e' appena ricominciato.
     *
     * Tutto questo gira sul filo principale. Se e' lui a essere fermo, lo
     * vede [sentinella], che conta da un filo suo: e fuori dalla macchina
     * ricomincia da capo anche lei.
     *
     * Quello che la guardia vede lo annota (`LaRipartenza.annota`), e la
     * segnalazione fatta dopo lo porta con se' (riga `avvio_guardia`).
     *
     * Quello vecchio si spegne solo se il suo Dart ha risposto: spegnere un
     * motore aspetta il suo filo del Dart, e se quel filo e' fermo l'activity
     * si fermerebbe con lui. Uno che non risponde resta acceso fuori dalla
     * cache, e se ne va col processo.
     *
     * Il cambio di motore si rifa' una volta per apertura (l'activity
     * riaperta dalla guardia non riprova) e al piu' [QUANTE_RIPARTENZE] volte
     * di fila: un motore nuovo che non disegna nemmeno lui non e' un motore
     * rimasto storto, e cambiarlo ancora non servirebbe. Di fila, e non «per
     * processo» com'era: il processo vive giorni, e dopo due volte la guardia
     * non faceva piu' niente fino all'arresto forzato. Sul pannello a muro
     * non si ricomincia da capo (c'e' il custode): si scrive e basta. */
    private val orologio = Handler(Looper.getMainLooper())
    private var motoreSuo = false
    private var riaperta = false
    private var motoreGiaAcceso = false
    @Volatile private var disegnato = false
    private val sentinella = LaSentinellaDellAvvio { perche -> fermoVistoDaFuori(perche) }
    private var motoreAttaccato: FlutterEngine? = null
    private var motoreDaSpegnere: FlutterEngine? = null
    private var davantiDa = 0L

    private val guardiaDelPrimoDisegno = Runnable { primoDisegnoInRitardo() }

    /* Il motore che era gia' acceso ha gia' fatto partire il Dart: il primo
     * disegno e' questione di un attimo. Uno acceso adesso deve partire da
     * zero, e un telefono lento ci mette di piu'. */
    private val attesaDelPrimoDisegno: Long
        get() = if (motoreGiaAcceso) 8_000L else 15_000L

    private fun ricominciaDaSola(): Boolean = runCatching { resources.getBoolean(R.bool.ricomincia_da_sola) }.getOrDefault(false)

    private fun nota(cosa: String) = LaRipartenza.annota(this, cosa)

    /* Lo stesso intent: un link `gdahome://` che il processo fermo non ha
     * letto lo legge quello nuovo. */
    private fun daRiaprire(): Intent? = runCatching { Intent(intent) }.getOrNull()

    /* Dal filo della sentinella, non da quello principale. */
    private fun fermoVistoDaFuori(perche: String) {
        if (disegnato || isFinishing || isDestroyed) return
        if (IlNavigatoreInAuto.inMacchina) {
            nota("$perche: in auto non si ricomincia da capo, il viaggio è in questo processo")
            return
        }
        LaRipartenza.ricomincia(this, perche, daRiaprire())
    }

    override fun onFlutterUiDisplayed() {
        if (!disegnato && davantiDa != 0L) {
            Log.i(TAG, "GdAHome avvio: primo fotogramma dopo ${SystemClock.elapsedRealtime() - davantiDa} ms")
        }
        disegnato = true
        /* Ha disegnato: i cambi di motore di prima non contano piu'. */
        ripartenze = 0
        sentinella.basta()
        orologio.removeCallbacks(guardiaDelPrimoDisegno)
    }

    /* La superficie se n'e' andata (l'app dietro, lo schermo spento): al
     * ritorno deve disegnare di nuovo, e la guardia torna a guardare. */
    override fun onFlutterUiNoLongerDisplayed() {
        disegnato = false
    }

    private fun primoDisegnoInRitardo() {
        if (disegnato || isFinishing || isDestroyed) return
        val motore = motoreAttaccato ?: return
        val condiviso = IlNavigatoreInAuto.acceso(this) && !motoreSuo
        val quale = if (condiviso) "condiviso, ${IlNavigatoreInAuto.comeEAcceso()}" else "suo"
        nota("nessun fotogramma dopo ${attesaDelPrimoDisegno / 1000}s (motore $quale)")
        var risposto = false
        fun detto(cosa: String, vivo: Boolean) {
            if (risposto) return
            risposto = true
            nota(cosa)
            decidi(motore, condiviso, vivo)
        }
        val silenzio = Runnable { detto("il Dart non risponde", false) }
        orologio.postDelayed(silenzio, ATTESA_DEL_DART)
        try {
            MethodChannel(motore.dartExecutor.binaryMessenger, AVVIO).invokeMethod(
                "ciSei",
                null,
                object : MethodChannel.Result {
                    override fun success(risultato: Any?) {
                        orologio.removeCallbacks(silenzio)
                        detto("il Dart risponde: $risultato", true)
                    }

                    override fun error(
                        codice: String,
                        messaggio: String?,
                        dettagli: Any?,
                    ) {
                        orologio.removeCallbacks(silenzio)
                        detto("il Dart risponde con un errore: $codice $messaggio", true)
                    }

                    /* Risponde, ma la domanda non la conosce: il Dart c'e', e
                     * non e' ancora arrivato ad ascoltarla. */
                    override fun notImplemented() {
                        orologio.removeCallbacks(silenzio)
                        detto("il Dart risponde, ma non ascolta ancora la domanda", true)
                    }
                },
            )
        } catch (errore: Exception) {
            orologio.removeCallbacks(silenzio)
            detto("la domanda al Dart non parte: $errore", false)
        }
    }

    private fun decidi(
        motore: FlutterEngine,
        condiviso: Boolean,
        dartVivo: Boolean,
    ) {
        if (disegnato || isFinishing || isDestroyed) {
            Log.i(TAG, "GdAHome avvio: intanto ha disegnato, non si rifà niente")
            return
        }
        /* Fuori dalla macchina: da capo, col processo nuovo. */
        if (!IlNavigatoreInAuto.inMacchina && ricominciaDaSola()) {
            val come = "nessun fotogramma (motore ${if (condiviso) "condiviso" else "suo"}, il Dart risponde: $dartVivo)"
            if (LaRipartenza.ricomincia(this, come, daRiaprire())) {
                sentinella.basta()
                return
            }
        }
        if (!condiviso || riaperta || ripartenze >= QUANTE_RIPARTENZE) {
            nota("non si riparte (condiviso: $condiviso, riaperta: $riaperta, ripartenze: $ripartenze)")
            return
        }
        ripartenze += 1
        if (dartVivo && IlNavigatoreInAuto.inMacchina) {
            nota("in auto il motore resta all'auto, il telefono riparte con un motore suo")
            nonDisegna = WeakReference(motore)
            riapri(suo = true)
            return
        }
        nota("si riparte con un motore nuovo (il vecchio si spegne: $dartVivo)")
        IlNavigatoreInAuto.scarta(motore)
        if (dartVivo) motoreDaSpegnere = motore
        riapri(suo = false)
    }

    /* Il motore condiviso che la guardia ha lasciato all'auto perche' sul
     * telefono non disegnava: finche' e' lui nella cache, le aperture dopo
     * non aspettano di nuovo la guardia, e il telefono usa un motore suo.
     * Scesi dalla macchina non serve piu' a nessuno: si toglie dalla cache, e
     * il telefono torna a quello condiviso, nuovo. Non si spegne (vedi sopra:
     * puo' essere il suo filo del disegno a essere fermo); se ne va col
     * processo. */
    private fun evitaIlMotoreCheNonDisegna() {
        val quello = nonDisegna?.get() ?: return
        if (FlutterEngineCache.getInstance().get(IlNavigatoreInAuto.MOTORE) !== quello) {
            nonDisegna = null
            return
        }
        if (IlNavigatoreInAuto.inMacchina) {
            Log.w(TAG, "GdAHome avvio: il motore condiviso non disegnava, resta all'auto: il telefono usa un motore suo")
            motoreSuo = true
        } else {
            Log.w(TAG, "GdAHome avvio: il motore che non disegnava si toglie, l'auto non c'è più")
            IlNavigatoreInAuto.scarta(quello)
            nonDisegna = null
        }
    }

    /* Un'activity nuova e non `recreate()`: ricreata, il frammento di Flutter
     * tornerebbe col nome del motore scritto dentro. Lo stesso intent: un
     * link `gdahome://` che il motore fermo non ha letto lo legge il nuovo. */
    private fun riapri(suo: Boolean) {
        val nuova =
            Intent(intent).apply {
                setClass(this@MainActivity, MainActivity::class.java)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
                putExtra(MOTORE_SUO, suo)
                putExtra(RIAPERTA, true)
            }
        startActivity(nuova)
        finish()
    }

    override fun onDestroy() {
        sentinella.basta()
        orologio.removeCallbacksAndMessages(null)
        super.onDestroy()
        /* Dopo `super`: il frammento ha gia' staccato il motore da questa
         * activity (`cleanUpFlutterEngine`), e il motore nuovo e' gia' nella
         * cache al suo posto. */
        motoreDaSpegnere?.let { runCatching { it.destroy() } }
        motoreDaSpegnere = null
    }

    /*
     * La finestra riservata, quando il lucchetto e' acceso
     * (`lib/casa/la_finestra.dart`): niente plancia nell'elenco delle app
     * recenti, e niente fotografie dello schermo. La decide l'app, e qui si
     * mette o si toglie e basta.
     */
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        motoreAttaccato = flutterEngine
        /* Cos'ha visto la guardia del primo disegno: lo chiede il Dart, per
         * la segnalazione (`lib/misure/diario_dell_avvio.dart`). */
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, AVVIO).setMethodCallHandler { chiamata, risposta ->
            if (chiamata.method == "laGuardia") risposta.success(LaRipartenza.note(this)) else risposta.notImplemented()
        }
        /* L'orologio Wear OS. Nella versione col navigatore in auto l'ha gia'
         * collegato `IlNavigatoreInAuto`; rifarlo non fa danni. */
        IlTramiteDellOrologio.collega(flutterEngine.dartExecutor.binaryMessenger, this)
        /* Le impostazioni del pannello (Wi-Fi, schermo, suono): solo
         * nell'app del pannello, sul telefono non fa niente. */
        IlPannello.collega(flutterEngine.dartExecutor.binaryMessenger, this)
        /* Il custode del pannello (`rete/IlCustode`): se l'app resta ferma la
         * rimette in piedi. Sul telefono non fa niente. */
        IlCustode.collega(flutterEngine.dartExecutor.binaryMessenger, this)
        /* La salute ad app chiusa: il Dart accende e spegne il giro. E il
         * giro, se trova l'app aperta, sveglia questo motore invece di
         * accenderne un altro accanto (`LaSaluteAdAppChiusa.sveglia`). */
        LaSaluteAdAppChiusa.collega(flutterEngine.dartExecutor.binaryMessenger, this)
        FlutterEngineCache.getInstance().put(LaSaluteAdAppChiusa.MOTORE_DELL_APP, flutterEngine)
        /* Sul pannello a muro la plancia la mostra Android, fuori da Flutter
         * (`LaPlanciaNativa`). Il canale c'e' anche sul telefono: nessuno lo
         * chiama. */
        planciaNativa = LaPlanciaNativa(this, flutterEngine).also { it.collega() }
        val canale = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, FINESTRA)
        canaleDellaFinestra = canale
        canale
            .setMethodCallHandler { chiamata, risposta ->
                when (chiamata.method) {
                    "riservata" -> {
                        if (chiamata.arguments == true) {
                            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                        } else {
                            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                        }
                        risposta.success(null)
                    }
                    /* Il tablet a muro di notte (`lib/casa/lo_schermo.dart`):
                     * la luminosita' della sola finestra, da 0 (la piu'
                     * bassa) a 1; -1 torna a quella del sistema. */
                    "luminosita" -> {
                        val valore = (chiamata.arguments as? Number)?.toFloat() ?: -1f
                        val attributi = window.attributes
                        attributi.screenBrightness =
                            if (valore < 0f) WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
                            else valore.coerceIn(0f, 1f)
                        window.attributes = attributi
                        risposta.success(null)
                    }
                    /* La luminosita' del pannello a muro (#224): cosa ha il
                     * tablet, per la Config. Nessun permesso: luce e
                     * prossimita' si leggono senza chiedere niente. */
                    "sensori" -> {
                        val sensori = getSystemService(SENSOR_SERVICE) as? SensorManager
                        risposta.success(
                            mapOf(
                                "luce" to (sensori?.getDefaultSensor(Sensor.TYPE_LIGHT) != null),
                                "prossimita" to (sensori?.getDefaultSensor(Sensor.TYPE_PROXIMITY) != null),
                                "disegniFreddi" to LaCacheDeiDisegni.freddaAllAvvio,
                            ),
                        )
                    }
                    /* Quali sensori ascoltare: quelli che il pannello vuole,
                     * solo mentre e' acceso. Una lista vuota li spegne. */
                    "ascolta" -> {
                        val voluti = (chiamata.arguments as? List<*>)?.map { it.toString() }.orEmpty()
                        sensoriVoluti = voluti.toSet()
                        accordaISensori()
                        risposta.success(null)
                    }
                    /* Il campanello a muro (`lib/casa/lo_schermo.dart`): lo
                     * schermo che non si spegne mentre il pannello lo chiede.
                     * Spento il pannello torna del sistema. Sopra il blocco
                     * e' un'altra parola, qui sotto. */
                    "acceso" -> {
                        if (chiamata.arguments == true) {
                            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                        } else {
                            window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                        }
                        risposta.success(null)
                    }
                    /* Sopra il blocco o no (`lib/casa/lo_schermo.dart`): lo
                     * mette `sveglia`, lo toglie Dart a fine squillo, col
                     * pannello spento e alla chiusura del campanello. Tutto
                     * quello che non e' `true` vale «no». */
                    "sopraIlBlocco" -> {
                        sopraIlBlocco(chiamata.arguments == true)
                        risposta.success(null)
                    }
                    /* Suona il campanello: luce piena, e uno schermo spento si
                     * riaccende sopra il blocco, come una chiamata. */
                    "sveglia" -> {
                        sveglia()
                        risposta.success(null)
                    }
                    /* «Apri» dal campanello di una notifica: col telefono
                     * bloccato si chiede prima di sbloccarlo. Il campanello
                     * si mostra sopra il blocco, il cancello no: chi trova
                     * il telefono sul tavolo non apre casa. */
                    "sblocca" -> {
                        val guardia = getSystemService(KEYGUARD_SERVICE) as? KeyguardManager
                        if (guardia == null || !guardia.isKeyguardLocked) {
                            risposta.success(true)
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            /* Una domanda alla volta, e una risposta sola: se
                             * l'activity se ne va prima che il sistema
                             * risponda, la risposta e' «no»
                             * (`cleanUpFlutterEngine`), e il Dart non resta ad
                             * aspettarla su un motore che sopravvive. */
                            sbloccoInAttesa?.success(false)
                            sbloccoInAttesa = risposta
                            guardia.requestDismissKeyguard(
                                this,
                                object : KeyguardManager.KeyguardDismissCallback() {
                                    override fun onDismissSucceeded() = rispondiAlloSblocco(risposta, true)

                                    override fun onDismissCancelled() = rispondiAlloSblocco(risposta, false)

                                    override fun onDismissError() = rispondiAlloSblocco(risposta, false)
                                },
                            )
                        } else {
                            risposta.success(false)
                        }
                    }
                    /* «Parla» del citofono: il microfono, chiesto al sistema
                     * la prima volta. La risposta arriva dopo, nel
                     * `onRequestPermissionsResult` qui sotto. */
                    "microfono" -> {
                        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) ==
                            PackageManager.PERMISSION_GRANTED
                        ) {
                            risposta.success(true)
                        } else {
                            microfonoInAttesa?.success(false)
                            microfonoInAttesa = risposta
                            ActivityCompat.requestPermissions(
                                this,
                                arrayOf(Manifest.permission.RECORD_AUDIO),
                                MICROFONO,
                            )
                        }
                    }
                    /* Una carta in PDF chiesta dalla pagina del quadro
                     * (`lib/casa/fuori.dart`, `canaleDellaCarta`): «se clicco
                     * scarica deve partire il download direttamente, e se
                     * clicco stampa deve aprire la funzione stampa dello
                     * smartphone». */
                    "scaricaLaCarta" -> {
                        val detto = chiamata.arguments as? Map<*, *>
                        val indirizzo = detto?.get("indirizzo") as? String
                        val nome = (detto?.get("nome") as? String) ?: "documento.pdf"
                        risposta.success(indirizzo != null && scaricaLaCarta(indirizzo, nome))
                    }
                    "stampaLaCarta" -> {
                        val detto = chiamata.arguments as? Map<*, *>
                        val percorso = detto?.get("percorso") as? String
                        val nome = (detto?.get("nome") as? String) ?: "documento.pdf"
                        risposta.success(percorso != null && stampaLaCarta(percorso, nome))
                    }
                    else -> risposta.notImplemented()
                }
            }
    }

    /* Lo scaricamento lo porta avanti il gestore dei download del telefono:
     * mette il file in «Download», avvisa quando ha finito, e dall'avviso il
     * file si apre. Da Android 10 non chiede permessi; prima, la cartella di
     * tutti vorrebbe il permesso di scrivere, e allora il file va in quella
     * dell'app — l'avviso lo apre lo stesso. */
    private fun scaricaLaCarta(indirizzo: String, nome: String): Boolean =
        try {
            val richiesta =
                DownloadManager.Request(Uri.parse(indirizzo))
                    .setTitle(nome)
                    .setMimeType("application/pdf")
                    .setNotificationVisibility(
                        DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED,
                    )
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                richiesta.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, nome)
            } else {
                richiesta.setDestinationInExternalFilesDir(
                    this,
                    Environment.DIRECTORY_DOWNLOADS,
                    nome,
                )
            }
            (getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager).enqueue(richiesta)
            true
        } catch (errore: Exception) {
            Log.w("GdAHome", "la carta non si e' potuta scaricare", errore)
            false
        }

    /* La finestra di stampa del telefono, col PDF cosi' com'e': le pagine le
     * conta la stampante, qui il file si copia e basta. */
    private fun stampaLaCarta(percorso: String, nome: String): Boolean =
        try {
            val carta = File(percorso)
            if (!carta.isFile) {
                false
            } else {
                val foglio =
                    object : PrintDocumentAdapter() {
                        override fun onLayout(
                            vecchi: PrintAttributes?,
                            nuovi: PrintAttributes?,
                            ferma: CancellationSignal?,
                            detto: PrintDocumentAdapter.LayoutResultCallback?,
                            altro: Bundle?,
                        ) {
                            if (ferma?.isCanceled == true) {
                                detto?.onLayoutCancelled()
                                return
                            }
                            detto?.onLayoutFinished(
                                PrintDocumentInfo.Builder(nome)
                                    .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                                    .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN)
                                    .build(),
                                nuovi != vecchi,
                            )
                        }

                        override fun onWrite(
                            pagine: Array<out PageRange>?,
                            dove: ParcelFileDescriptor?,
                            ferma: CancellationSignal?,
                            detto: PrintDocumentAdapter.WriteResultCallback?,
                        ) {
                            try {
                                val uscita = dove ?: throw IllegalStateException("nessuna uscita")
                                FileInputStream(carta).use { da ->
                                    FileOutputStream(uscita.fileDescriptor).use { a -> da.copyTo(a) }
                                }
                                detto?.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
                            } catch (errore: Exception) {
                                detto?.onWriteFailed(errore.message)
                            }
                        }
                    }
                (getSystemService(Context.PRINT_SERVICE) as PrintManager).print(
                    nome.removeSuffix(".pdf"),
                    foglio,
                    null,
                )
                true
            }
        } catch (errore: Exception) {
            Log.w("GdAHome", "la carta non si e' potuta stampare", errore)
            false
        }

    private var microfonoInAttesa: MethodChannel.Result? = null
    private var sbloccoInAttesa: MethodChannel.Result? = null

    private fun rispondiAlloSblocco(
        risposta: MethodChannel.Result,
        si: Boolean,
    ) {
        if (sbloccoInAttesa !== risposta) return
        sbloccoInAttesa = null
        risposta.success(si)
    }

    /*
     * I sensori del tablet a muro (#224), per la luminosita' del pannello:
     * la luce della stanza (giorno e notte) e la prossimita' (qualcuno
     * vicino allo schermo). Si ascoltano solo quelli che il pannello vuole,
     * solo mentre il pannello e' acceso e l'activity e' davanti; a Dart va
     * la prossimita' quando cambia e la luce al piu' una volta al secondo.
     * Le parole («buio», «c'e'») le sceglie Dart: qui solo i numeri.
     */
    private var canaleDellaFinestra: MethodChannel? = null

    /* Il sensore di prossimita' che dice 1 per «qualcuno» e 0 per «nessuno»:
     * quello del Sonoff NSPanel Pro. Il suo Build.MODEL e' quello della
     * scheda («px30_evb»), non dice NSPanel: lo dice GdAHome OS, che entra nel
     * sistema solo sull'NSPanel e scrive `ro.gdahome.os` nel build.prop. Prima
     * valeva per tutta GdAHome Muro, e su uno Shelly o un altro display avrebbe
     * letto il sensore al rovescio. */
    private val prossimitaAlContrario: Boolean by lazy {
        proprieta("ro.gdahome.os").isNotEmpty() ||
            listOf(Build.MANUFACTURER, Build.MODEL, Build.PRODUCT, Build.DEVICE).any { nome ->
                nome.orEmpty().contains("nspanel", ignoreCase = true) ||
                    nome.orEmpty().contains("sonoff", ignoreCase = true)
            }
    }
    /* Una proprieta' di sistema (`getprop`), "" se non c'e' o non si legge. */
    private fun proprieta(nome: String): String =
        try {
            Runtime.getRuntime().exec(arrayOf("getprop", nome)).inputStream.bufferedReader().use { it.readText().trim() }
        } catch (_: Exception) {
            ""
        }

    private var prossimitaCheMisura = false
    private val prossimita = Prossimita()

    private var sensoriVoluti: Set<String> = emptySet()
    private var sensoriInAscolto = false
    private var vicinoDetto: Boolean? = null
    private var misuraDettaAlle = 0L
    private var luceDettaAlle = 0L

    private val ascoltatore = object : SensorEventListener {
        override fun onSensorChanged(evento: SensorEvent) {
            val canale = canaleDellaFinestra ?: return
            when (evento.sensor.type) {
                Sensor.TYPE_PROXIMITY -> {
                    /* Molti sensori dicono solo «vicino» (0) o «lontano» (il
                     * massimo): vicino e' sotto il massimo, e sotto i 5 cm.
                     * Il Sonoff NSPanel Pro no: dice 1 quando c'e' qualcuno e
                     * 0 quando non c'e' nessuno, il contrario di Android. Con
                     * la regola di Android il pannello si sentiva sempre
                     * «vicino» (o mai), e la prossimita' non faceva niente. */
                    val valore = evento.values[0]
                    /* Non tutti gli NSPanel dicono 0 e 1. Quello da 86 del
                     * Corridoio dice una misura che non va mai a zero (12,
                     * 14, 18… a stanza vuota): letta come «1 = qualcuno», il
                     * pannello si sentiva sempre qualcuno davanti e non
                     * andava mai a riposo. Un valore che non e' ne' 0 ne' 1
                     * dice che il sensore misura: allora vale lo scarto dal
                     * suo fondo ([Prossimita]). */
                    if (prossimitaAlContrario && valore != 0f && valore != 1f) {
                        /* Solo sull'NSPanel: altrove un sensore dice 0 o il
                         * suo massimo (5 cm), e non misura niente. */
                        prossimitaCheMisura = true
                    }
                    val vicino = when {
                        prossimitaCheMisura -> prossimita.vicino(valore, vicinoDetto == true)
                        prossimitaAlContrario -> valore > 0f
                        else -> valore < minOf(evento.sensor.maximumRange, 5f)
                    }
                    /* Nel registro, per l'analisi dell'add-on (sezione «La
                     * prossimita'»): ogni decisione, con la misura e il fondo,
                     * e una misura al minuto per sapere com'e' il sensore a
                     * stanza ferma. Era una ogni due secondi: il registro di
                     * Android si riempiva solo di quelle, e le righe che
                     * servivano (l'avvio, la rete, gli errori) uscivano dal
                     * fondo prima che qualcuno le leggesse. */
                    val adesso = SystemClock.elapsedRealtime()
                    if (misuraDettaAlle == 0L || adesso - misuraDettaAlle >= 60_000L) {
                        misuraDettaAlle = adesso
                        Log.i("GdAHome", "GdAHome Muro: prossimità misura $valore (fondo ${prossimita.fondoDetto()})")
                    }
                    if (vicino == vicinoDetto) return
                    Log.i(
                        "GdAHome",
                        "GdAHome Muro: prossimità ${if (vicino) "vicino" else "lontano"} (misura $valore, fondo ${prossimita.fondoDetto()})",
                    )
                    vicinoDetto = vicino
                    canale.invokeMethod("sensore", mapOf("tipo" to "prossimita", "vicino" to vicino))
                }
                Sensor.TYPE_LIGHT -> {
                    val adesso = SystemClock.elapsedRealtime()
                    if (adesso - luceDettaAlle < 1000L) return
                    luceDettaAlle = adesso
                    canale.invokeMethod("sensore", mapOf("tipo" to "luce", "lux" to evento.values[0].toDouble()))
                }
            }
        }

        override fun onAccuracyChanged(sensore: Sensor?, precisione: Int) {}
    }

    private fun accordaISensori() {
        val sensori = getSystemService(SENSOR_SERVICE) as? SensorManager ?: return
        if (sensoriInAscolto) {
            sensori.unregisterListener(ascoltatore)
            sensoriInAscolto = false
        }
        vicinoDetto = null
        luceDettaAlle = 0L
        if (sensoriVoluti.isEmpty()) return
        val tipi = buildList {
            if ("luce" in sensoriVoluti) add(Sensor.TYPE_LIGHT)
            if ("prossimita" in sensoriVoluti) add(Sensor.TYPE_PROXIMITY)
        }
        for (tipo in tipi) {
            val sensore = sensori.getDefaultSensor(tipo) ?: continue
            if (sensori.registerListener(ascoltatore, sensore, SensorManager.SENSOR_DELAY_NORMAL)) {
                sensoriInAscolto = true
            }
        }
    }

    /* Con l'activity dietro (schermo spento, un'altra app davanti) i sensori
     * si fermano; tornando si riaccendono quelli che il pannello vuole. */
    override fun onPause() {
        super.onPause()
        (getSystemService(SENSOR_SERVICE) as? SensorManager)?.unregisterListener(ascoltatore)
        sensoriInAscolto = false
        /* La guardia del primo disegno conta solo con l'activity davanti. */
        orologio.removeCallbacks(guardiaDelPrimoDisegno)
        sentinella.basta()
        IlCustode.davanti(false)
    }

    /* Non piu' in vista: la sentinella dell'avvio non ha niente da guardare
     * (`onPause` non arriva a un'activity nata e mai portata davanti). */
    override fun onStop() {
        super.onStop()
        sentinella.basta()
    }

    override fun onResume() {
        super.onResume()
        IlCustode.davanti(true)
        if (sensoriVoluti.isNotEmpty()) accordaISensori()
        if (!disegnato) {
            davantiDa = SystemClock.elapsedRealtime()
            orologio.removeCallbacks(guardiaDelPrimoDisegno)
            orologio.postDelayed(guardiaDelPrimoDisegno, attesaDelPrimoDisegno)
            /* Con un tetto: quello della guardia, il tempo che il Dart ha
             * per rispondere, e un margine. Se nemmeno allora si e' visto
             * niente, la guardia non ha rimediato. */
            if (ricominciaDaSola()) {
                sentinella.guarda(attesaDelPrimoDisegno + ATTESA_DEL_DART + MARGINE_DELLA_SENTINELLA)
            }
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != MICROFONO) return
        microfonoInAttesa?.success(grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED)
        microfonoInAttesa = null
    }

    private fun sopraIlBlocco(si: Boolean) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(si)
            setTurnScreenOn(si)
        } else {
            @Suppress("DEPRECATION")
            val bandiere = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            if (si) window.addFlags(bandiere) else window.clearFlags(bandiere)
        }
    }

    /*
     * Lo schermo si accende davvero solo con un wake lock che lo chiede
     * (`ACQUIRE_CAUSES_WAKEUP`): `setTurnScreenOn` vale per quando l'activity
     * torna davanti, non per un'activity che e' gia' li' a schermo spento. Il
     * lock dura pochi secondi — poi lo schermo resta acceso per
     * `FLAG_KEEP_SCREEN_ON`, o si rispegne come vuole il sistema.
     */
    private fun sveglia() {
        sopraIlBlocco(true)
        val attributi = window.attributes
        attributi.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
        window.attributes = attributi
        val energia = getSystemService(POWER_SERVICE) as? PowerManager ?: return
        if (energia.isInteractive) return
        try {
            @Suppress("DEPRECATION")
            energia.newWakeLock(
                PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
                    PowerManager.ACQUIRE_CAUSES_WAKEUP or
                    PowerManager.ON_AFTER_RELEASE,
                "gdahome:campanello",
            ).acquire(10_000L)
        } catch (_: SecurityException) {
            /* Senza il permesso: la pagina suona, lo schermo resta com'e'. */
        }
    }

    /* Il motore puo' restare acceso dopo l'activity: la finestra invece e'
     * di questa, e il filo che la tocca se ne va con lei. */
    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        /* Le domande ancora aperte col sistema: il motore resta acceso dopo
         * l'activity, e un Dart che aspetta una risposta che non arriva piu'
         * resta ad aspettarla per sempre. Si risponde «no». */
        microfonoInAttesa?.success(false)
        microfonoInAttesa = null
        sbloccoInAttesa?.success(false)
        sbloccoInAttesa = null
        orologio.removeCallbacks(guardiaDelPrimoDisegno)
        if (motoreAttaccato === flutterEngine) motoreAttaccato = null
        sensoriVoluti = emptySet()
        accordaISensori()
        canaleDellaFinestra = null
        planciaNativa?.scollega()
        planciaNativa = null
        IlCustode.scollega()
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, FINESTRA).setMethodCallHandler(null)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, AVVIO).setMethodCallHandler(null)
        val cache = FlutterEngineCache.getInstance()
        if (cache.get(LaSaluteAdAppChiusa.MOTORE_DELL_APP) === flutterEngine) {
            cache.remove(LaSaluteAdAppChiusa.MOTORE_DELL_APP)
        }
        super.cleanUpFlutterEngine(flutterEngine)
    }

    private var planciaNativa: LaPlanciaNativa? = null

    private companion object {
        const val FINESTRA = "gdahome/finestra"
        const val MICROFONO = 4201
        const val TAG = "GdAHome"

        /** Lo stesso nome di `canaleDellAvvio` in `lib/misure/diario_dell_avvio.dart`. */
        const val AVVIO = "gdahome/avvio"

        /* Gli extra dell'activity riaperta dalla guardia del primo disegno. */
        const val MOTORE_SUO = LaRipartenza.MOTORE_SUO
        const val RIAPERTA = LaRipartenza.RIAPERTA

        const val ATTESA_DEL_DART = 3_000L
        const val MARGINE_DELLA_SENTINELLA = 8_000L
        const val QUANTE_RIPARTENZE = 2

        /* Di fila: torna a zero quando l'app disegna. Vedi la guardia del
         * primo disegno. */
        var ripartenze = 0

        /* Vedi [evitaIlMotoreCheNonDisegna]. Debole: non tiene acceso lui
         * un motore che nessun altro tiene. */
        var nonDisegna: WeakReference<FlutterEngine>? = null
    }
}
