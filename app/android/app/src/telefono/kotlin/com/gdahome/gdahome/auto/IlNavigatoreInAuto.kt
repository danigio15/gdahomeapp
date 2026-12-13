/* Il navigatore in auto: gdanav davanti, e la casa a un tasto.
 *
 * E' la gdahome che si pubblica (vedi `colNavigatore` in `build.gradle.kts`):
 * il servizio dell'auto e' questo, e l'app si dichiara di navigazione. Solo
 * costruendo con `GDAHOME_NAVIGATORE=no` — e nei pacchetti di debug — il
 * servizio resta `GdahomeCarAppService`, di categoria IOT, e niente di questo
 * file si accende: il segnale e' `R.bool.navigatore_in_auto`, falso nelle
 * risorse di sempre e vero in quelle di `src/navigatore`.
 *
 * ── Un motore solo, per il telefono e per l'auto ────────────────────────
 *
 * Come fa l'app gdanav: il viaggio cominciato sul telefono si vede in auto, e
 * quello scelto in auto parla dal telefono. Due motori vorrebbero dire due
 * navigatori, due GPS e due voci. Quindi il motore dell'app lo tiene questo
 * oggetto, e `MainActivity` lo prende da qui invece di farsene uno suo; se la
 * macchina arriva prima del telefono, il motore parte qui, senza schermo.
 *
 * ── Chi accende gdanav ──────────────────────────────────────────────────
 *
 * Sul telefono gdanav si accende la prima volta che si apre la sezione. In
 * auto quella sezione nessuno la apre: lo chiede questo file, sul canale
 * `gdahome/navigatore`, appena si sale in macchina — e il Dart, se non e'
 * ancora pronto a sentirlo, lo domanda da se' appena parte (`comeSta`).
 */
package com.gdahome.gdahome.auto

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.location.Location
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import androidx.car.app.AppManager
import androidx.car.app.CarAppService
import androidx.car.app.CarContext
import androidx.car.app.CarToast
import androidx.car.app.Screen
import androidx.car.app.Session
import androidx.car.app.SessionInfo
import androidx.car.app.model.Action
import androidx.car.app.model.Alert
import androidx.car.app.model.CarText
import androidx.car.app.validation.HostValidator
import androidx.car.app.versioning.CarAppApiLevels
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import com.gdahome.gdahome.R
import com.gdahome.gdahome.orologio.IlTramiteDellOrologio
import com.gdahome.gdahome.salute.LaSaluteAdAppChiusa
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.embedding.engine.FlutterEngineCache
import io.flutter.embedding.engine.dart.DartExecutor
import io.flutter.plugin.common.MethodChannel
import it.gdanav.gdanav_app.auto.ArbitroAvvisi
import it.gdanav.gdanav_app.auto.GdanavInAuto
import it.gdanav.gdanav_app.auto.PonteAuto
import it.gdanav.gdanav_app.auto.SessioneGdanav

object IlNavigatoreInAuto {
    /** Il nome del motore nella cache: `MainActivity` lo chiede cosi'. */
    const val MOTORE = "gdahome"

    /* Se c'e' una sessione in auto adesso: il Dart lo chiede partendo. */
    @Volatile private var inAuto = false
    private var canale: MethodChannel? = null

    /* Chi ha acceso il motore che c'e' adesso, e quando: per il registro,
     * quando l'app resta sul marchio (`MainActivity`, la guardia del primo
     * disegno). «auto» vuol dire acceso senza schermo, da Android Auto. */
    @Volatile private var accesoDa = ""
    @Volatile private var accesoAlle = 0L

    /** Se questa e' la versione col navigatore in auto. */
    fun acceso(context: Context): Boolean = context.resources.getBoolean(R.bool.navigatore_in_auto)

    /** Se adesso c'e' una sessione di Android Auto. */
    val inMacchina: Boolean get() = inAuto

    /** Il motore che c'e' nella cache, in una riga: chi l'ha acceso e da quanto. */
    fun comeEAcceso(): String {
        if (FlutterEngineCache.getInstance().get(MOTORE) == null) return "nessun motore"
        val secondi = (SystemClock.elapsedRealtime() - accesoAlle) / 1000
        return "acceso da $accesoDa ${secondi}s fa, in auto: $inAuto"
    }

    /**
     * Toglie dalla cache [motore], se e' ancora quello: il prossimo che chiede
     * [motore] ne trova uno nuovo. Spegnerlo e' di chi chiama — e solo se il
     * suo Dart risponde, vedi `MainActivity`.
     */
    fun scarta(motore: FlutterEngine) {
        val cache = FlutterEngineCache.getInstance()
        if (cache.get(MOTORE) === motore) cache.remove(MOTORE)
    }

    /** Il motore dell'app, lo stesso per il telefono e per l'auto. */
    fun motore(context: Context, da: String = "telefono"): FlutterEngine {
        val cache = FlutterEngineCache.getInstance()
        cache.get(MOTORE)?.let { return it }
        accesoDa = da
        accesoAlle = SystemClock.elapsedRealtime()
        Log.i("GdAHome", "GdAHome avvio: motore nuovo, acceso da $da (in auto: $inAuto)")
        val motore = FlutterEngine(context.applicationContext)
        /* Un motore spento sembra acceso e non risponde: se un giorno lo
         * spegne qualcuno, la cache non lo da' piu' a nessuno, e il prossimo
         * che lo chiede ne trova uno nuovo. */
        motore.addEngineLifecycleListener(
            object : FlutterEngine.EngineLifecycleListener {
                override fun onPreEngineRestart() {}

                override fun onEngineWillDestroy() {
                    if (cache.get(MOTORE) === motore) cache.remove(MOTORE)
                }
            },
        )
        collega(motore, context)
        motore.dartExecutor.executeDartEntrypoint(DartExecutor.DartEntrypoint.createDefault())
        cache.put(MOTORE, motore)
        return motore
    }

    /** I due fili col Dart: lo schermo dell'auto di gdanav, e il nostro. */
    fun collega(motore: FlutterEngine, context: Context) {
        val messaggi = motore.dartExecutor.binaryMessenger
        PonteAuto.collega(messaggi, context.applicationContext)
        /* L'orologio: la fotografia e la guida al polso. */
        IlTramiteDellOrologio.collega(messaggi, context.applicationContext)
        /* La salute ad app chiusa: il giro, acceso e spento dal Dart. */
        LaSaluteAdAppChiusa.collega(messaggi, context.applicationContext)
        canale = MethodChannel(messaggi, "gdahome/navigatore").also {
            it.setMethodCallHandler { chiamata, risposta ->
                when (chiamata.method) {
                    "comeSta" -> risposta.success(mapOf("inAuto" to inAuto))
                    else -> risposta.notImplemented()
                }
            }
        }
    }

    /** Si e' saliti in macchina: il motore c'e', e gdanav si accende. */
    fun salito(context: Context) {
        inAuto = true
        motore(context, "auto")
        canale?.invokeMethod("accendi", null)
    }

    /**
     * Si e' scesi dalla macchina.
     *
     * Lo si dice anche al Dart, e non solo a se stessi: finche' si e' in
     * macchina il filo con la casa non va a riposo — e' li' che prende i dati
     * dell'auto per gdanav — e senza questo avviso non tornerebbe a riposo
     * mai piu' (`main.dart`, `sul_telefono.dart`).
     */
    fun sceso() {
        inAuto = false
        canale?.invokeMethod("sceso", null)
    }
}

/**
 * Il servizio dell'auto della versione col navigatore: gdanav davanti, con un
 * tasto per la casa di gdahome (gli stessi schermi di `GdahomeCarAppService`).
 */
class NavigatoreCarAppService : CarAppService() {
    override fun createHostValidator(): HostValidator =
        if (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            HostValidator.ALLOW_ALL_HOSTS_VALIDATOR
        } else {
            HostValidator.Builder(applicationContext)
                .addAllowedHosts(androidx.car.app.R.array.hosts_allowlist_sample)
                .build()
        }

    override fun onCreate() {
        super.onCreate()
        /* Il tasto con la casa, sulla mappa: i comandi rapidi scelti sul
         * telefono. Dietro, i dispositivi di sempre. Senza Premium dietro il
         * tasto c'e' la schermata che lo dice: anche la pagina Premium del
         * navigatore ha un tasto «Casa», e da li' la casa si apriva tutta
         * (`LaLicenzaInAuto.kt`). */
        GdanavInAuto.casa = {
            if (LaLicenzaInAuto.premium(it)) IComandiInAuto(it) else CasaSenzaPremium(it)
        }
    }

    override fun onCreateSession(sessionInfo: SessionInfo): Session = SessioneNavigatore()
}

class SessioneNavigatore : SessioneGdanav({ IlNavigatoreInAuto.salito(it) }) {
    private val arrivo = ArrivoACasa { carContext }

    /* Android Auto e' di Premium: senza (niente casa, o casa Base) gdanav apre
     * la sua pagina Premium invece della mappa (`LaLicenzaInAuto.kt`). */
    override fun onCreateScreen(intent: Intent): Screen {
        LaLicenzaInAuto.chiudiIlNavigatoreSenzaPremium(carContext)
        return super.onCreateScreen(intent)
    }

    override fun onNewIntent(intent: Intent) {
        LaLicenzaInAuto.chiudiIlNavigatoreSenzaPremium(carContext)
        super.onNewIntent(intent)
    }

    /* Come `SessioneInAuto`: finita la sessione, il motore dei comandi della
     * casa non serve piu'. Quello dell'app no — e' anche del telefono. */
    init {
        lifecycle.addObserver(
            object : LifecycleEventObserver {
                override fun onStateChanged(
                    source: LifecycleOwner,
                    event: Lifecycle.Event,
                ) {
                    when (event) {
                        Lifecycle.Event.ON_START -> arrivo.guarda()
                        Lifecycle.Event.ON_DESTROY -> {
                            arrivo.smetti()
                            IlPonteDellAuto.spegni()
                            IlNavigatoreInAuto.sceso()
                        }
                        else -> {}
                    }
                }
            }
        )
    }
}

/**
 * «Quasi a casa»: a qualche centinaio di metri da Casa — quanti lo si sceglie
 * sul telefono, 500 se non si e' scelto — lo schermo dell'auto propone il
 * comando scelto per l'arrivo (di solito il cancello).
 *
 * Dove si e' e dov'e' Casa li sa gdanav (`PonteAuto.qui`, `PonteAuto.casa()`).
 * Si propone solo **arrivando**: dopo essere stati piu' lontani (almeno un
 * chilometro, o il doppio della distanza scelta), e
 * una volta per arrivo. Partendo da casa, o girando nel quartiere, nessuno
 * vuole un avviso a ogni curva.
 */
class ArrivoACasa(private val auto: () -> CarContext) {
    private val orologio = Handler(Looper.getMainLooper())
    private var lontano = false
    private var attivo = false

    private val giro = object : Runnable {
        override fun run() {
            if (!attivo) return
            runCatching { controlla() }
            orologio.postDelayed(this, OGNI_MS)
        }
    }

    fun guarda() {
        if (attivo) return
        attivo = true
        orologio.post(giro)
    }

    fun smetti() {
        attivo = false
        orologio.removeCallbacks(giro)
    }

    private fun controlla() {
        /* «Quasi a casa» e' la casa in auto: senza Premium non si propone. */
        val carContext = auto()
        if (!LaLicenzaInAuto.premium(carContext)) return
        val qui = PonteAuto.qui ?: return
        val casa = PonteAuto.casa() ?: return
        val metri = FloatArray(1)
        Location.distanceBetween(qui[0], qui[1], casa.lat, casa.lon, metri)
        val distanza = metri[0]
        val scelti = leggiIComandi(carContext)
        val vicino = scelti.metri
        if (distanza > maxOf(LONTANO_M, vicino * 2)) {
            lontano = true
            return
        }
        if (!lontano || distanza > vicino) return
        lontano = false
        val comando = scelti.arrivo ?: return
        proponi(carContext, comando)
    }

    private fun proponi(carContext: CarContext, comando: ComandoInAuto) {
        if (carContext.carAppApiLevel < CarAppApiLevels.LEVEL_5) {
            /* Un'auto vecchia non sa mostrare un avviso coi tasti: glielo si
             * dice, e il comando resta dietro il tasto con la casa. */
            CarToast.makeText(
                carContext,
                carContext.getString(R.string.auto_quasi_a_casa) + " · " + comando.nome,
                CarToast.LENGTH_LONG,
            ).show()
            return
        }
        /* Sull'auto c'e' un avviso alla volta: «Quasi a casa» passa dall'arbitro
         * di gdanav, che sa cosa c'e' in vista (un allarme, la strada proposta,
         * una notifica di casa) e non lo fa cancellare ne' lo cancella. Il tasto
         * toccato chiude l'avviso da se'. Solo se l'arbitro non ha ancora una
         * sessione si mostra come prima. */
        val passato = ArbitroAvvisi.mostra(
            ArbitroAvvisi.Avviso(
                chiave = "quasi-a-casa",
                precedenza = ArbitroAvvisi.QUASI_A_CASA,
                titolo = carContext.getString(R.string.auto_quasi_a_casa),
                testo = comando.nome,
                icona = ilSegno(carContext, comando.genere, comando.dominio),
                durataMs = DURATA_MS,
                tasti = listOf(
                    ArbitroAvvisi.Tasto(carContext.getString(R.string.auto_arrivo_fai)) {
                        premiEDillo(carContext, comando.id, comando.nome, true)
                    },
                    ArbitroAvvisi.Tasto(carContext.getString(R.string.auto_arrivo_non_ora)) {},
                ),
            ),
        )
        if (passato) return
        val gestore = carContext.getCarService(AppManager::class.java)
        val avviso = Alert.Builder(
            ID_AVVISO,
            CarText.create(carContext.getString(R.string.auto_quasi_a_casa)),
            DURATA_MS,
        )
            .setSubtitle(CarText.create(comando.nome))
            .setIcon(ilSegno(carContext, comando.genere, comando.dominio))
            .addAction(
                Action.Builder()
                    .setTitle(carContext.getString(R.string.auto_arrivo_fai))
                    .setOnClickListener {
                        premiEDillo(carContext, comando.id, comando.nome, true)
                        gestore.dismissAlert(ID_AVVISO)
                    }
                    .build(),
            )
            .addAction(
                Action.Builder()
                    .setTitle(carContext.getString(R.string.auto_arrivo_non_ora))
                    .setOnClickListener { gestore.dismissAlert(ID_AVVISO) }
                    .build(),
            )
            .build()
        gestore.showAlert(avviso)
    }

    companion object {
        private const val OGNI_MS = 5_000L
        private const val LONTANO_M = 1_000f
        private const val DURATA_MS = 15_000L
        private const val ID_AVVISO = 4_242
    }
}
