import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Le notifiche: Firebase si accende solo se c'e' `google-services.json`.
//
// Il file non sta nella repository: lo scrive il workflow dal segreto
// `GDAHOME_FIREBASE_ANDROID` prima di costruire (`.github/workflows/app.yml`).
// Senza, il pacchetto si costruisce lo stesso e l'app gira senza notifiche:
// all'avvio Firebase non si accende, e la pagina «Notifiche» lo dice.
if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

// La chiave vera, se c'e'.
//
// Sta in `android/chiave.properties`, che non entra nella repository (lo dice
// `android/.gitignore`), e la scrive chi costruisce: sulla macchina di GitHub
// la scrive il workflow dai segreti, su un computer la scrive chi ce l'ha. Le
// quattro righe sono quelle di sempre — `storeFile`, `storePassword`,
// `keyAlias`, `keyPassword`.
//
// **Se non c'e', un pacchetto «release» non si fa**, a meno che chi costruisce
// non chieda apposta la firma di prova (`GDAHOME_FIRMA_DI_PROVA=si`
// nell'ambiente). La chiave di prova sta nella repository, e la sua parola
// e' scritta qui sotto: un pacchetto firmato con lei lo puo' rifare chiunque.
// Per questo quello che esce firmato di prova non si chiama come l'app vera
// — ha `.prova` in fondo al nome — e non si installa mai sopra di lei ne'
// arriva ai suoi dati. Quale delle due ha firmato lo dice il riepilogo della
// corsa, che e' il posto dove si guarda.
val chiaveVera =
    Properties().apply {
        val dove = rootProject.file("chiave.properties")
        if (dove.exists()) dove.inputStream().use { load(it) }
    }
val cELaChiaveVera = chiaveVera.getProperty("storeFile") != null
val firmaDiProvaChiesta = System.getenv("GDAHOME_FIRMA_DI_PROVA") == "si"

// Il navigatore in auto: di serie acceso, in ogni pacchetto che si pubblica.
//
// E' gdahome con gdanav dentro, e in Android Auto parte dalla mappa del
// navigatore con la casa dietro un tasto: il servizio dell'auto e' di
// navigazione, e non IOT. Stesso nome e stessa firma di sempre. Le differenze
// stanno tutte in `src/navigatore`. Per costruire la gdahome di prima, solo
// IOT in auto, si mette `GDAHOME_NAVIGATORE=no`.
// GdAHome Muro, l'app del pannello (GDAHOME_APP_ID=com.gdahome.muro): niente
// navigatore, ne' auto, ne' orologio, ne' salute. Il codice che li usa sta in
// `src/telefono`, e al suo posto il pannello prende `src/muro`, con le sole
// chiamate che `MainActivity` fa, vuote; il manifesto di `src/muro` toglie i
// servizi e i permessi. Le dipendenze Flutter le toglie, prima di costruire,
// `strumenti/app-del-muro.mjs`.
val sulMuro = System.getenv("GDAHOME_APP_ID") == "com.gdahome.muro"
val colNavigatore = !sulMuro && System.getenv("GDAHOME_NAVIGATORE") != "no"

android {
    // La chiave con cui si firmano i pacchetti di prova.
    //
    // Sta qui dentro, nel progetto, e **deve starci**: senza, ogni macchina
    // che compila se ne genera una nuova, Android vede due firme diverse e
    // rifiuta di installare il pacchetto nuovo sopra il vecchio. Chi lo prova
    // e' costretto a disinstallare — e disinstallando **perde l'abbinamento**,
    // perche' il segno della casa sta nel portachiavi del telefono e con l'app
    // se ne va.
    //
    // Il risultato era che ogni versione nuova costava all'utente un giro
    // completo: stacca, fabbrica un codice, riabbina. Con una chiave ferma il
    // pacchetto nuovo si installa sopra e non gli si chiede piu' niente.
    //
    // Non e' un segreto e non protegge niente: firma soltanto i pacchetti di
    // prova, quelli che si passano a mano, e che si chiamano
    // `com.gdahome.gdahome.prova` — un'app a parte da quella vera, che si
    // firma solo con la chiave tenuta fuori di qui.
    signingConfigs {
        getByName("debug") {
            storeFile = file("chiave-di-prova.jks")
            storePassword = "gdahome"
            keyAlias = "gdahome"
            keyPassword = "gdahome"
        }
        if (cELaChiaveVera) {
            create("vera") {
                storeFile = file(chiaveVera.getProperty("storeFile"))
                storePassword = chiaveVera.getProperty("storePassword")
                keyAlias = chiaveVera.getProperty("keyAlias") ?: "gdahome"
                keyPassword =
                    chiaveVera.getProperty("keyPassword")
                        ?: chiaveVera.getProperty("storePassword")
            }
        }
    }

    namespace = "com.gdahome.gdahome"
    // Almeno la 37: la vuole il Bluetooth del navigatore (reactive_ble, dentro
    // gdanav). Compilare con una piu' nuova non cambia i telefoni supportati:
    // quelli li decidono minSdk e targetSdk.
    compileSdk = maxOf(flutter.compileSdkVersion, 37)
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        // Le notifiche locali (`flutter_local_notifications`) usano le date
        // di Java 8 anche sui telefoni piu' vecchi: le porta il desugaring.
        isCoreLibraryDesugaringEnabled = true
    }

    defaultConfig {
        // L'identita' dell'app. Di norma e' quella di casa; GdAHome Muro — la
        // stessa app che gira sul pannello a muro (`lib/main_muro.dart`) — si
        // costruisce con GDAHOME_APP_ID=com.gdahome.muro, cosi' un pannello e il
        // telefono di casa non si pestano i piedi. Senza la variabile, tutto
        // resta com'era: la build dell'app di casa non cambia di una riga.
        applicationId = System.getenv("GDAHOME_APP_ID") ?: "com.gdahome.gdahome"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        // Almeno Android 8 (API 26): Health Connect, che porta le misure
        // dell'orologio nella pagina Salute (#227), da li' in giu' non c'e'.
        // GdAHome Muro la Salute non ce l'ha (`strumenti/app-del-muro.mjs`), e
        // sul muro ci sono display con Android 7 (lo Shelly Wall Display):
        // Android 7 (API 24), che e' anche il minimo dei suoi plugin.
        minSdk = maxOf(flutter.minSdkVersion, if (sulMuro) 24 else 26)
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    sourceSets.getByName("main") {
        java.srcDirs(if (sulMuro) "src/muro/kotlin" else "src/telefono/kotlin")
    }
    /* L'app del pannello si costruisce una volta per processore
     * (GDAHOME_ABI=arm64-v8a o armeabi-v7a): dentro solo le sue librerie,
     * anche quelle dei plugin che le portano per tutti (x86_64 compreso). */
    val abiDelMuro = System.getenv("GDAHOME_ABI")
    if (sulMuro && !abiDelMuro.isNullOrBlank()) {
        defaultConfig {
            ndk {
                abiFilters.clear()
                abiFilters += abiDelMuro
            }
        }
    }
    if (sulMuro) {
        sourceSets.getByName("release") {
            manifest.srcFile("src/muro/AndroidManifest.xml")
            /* Il fondo blu notte mentre parte (launch_background, i temi):
             * sopra quello chiaro dell'app del telefono. */
            res.srcDirs("src/muro/res")
        }
    }

    if (colNavigatore) {
        sourceSets.getByName("release") {
            manifest.srcFile("src/navigatore/AndroidManifest.xml")
            res.srcDirs("src/navigatore/res")
        }
    }

    buildTypes {
        // Quello che si costruisce per lavorarci (`flutter run`) e' firmato di
        // prova: si chiama come un pacchetto di prova.
        getByName("debug") {
            applicationIdSuffix = ".prova"
        }
        release {
            // Le regole dell'app per R8 (`proguard-rules.pro`): senza, il
            // database di WorkManager perdeva il costruttore e l'app cadeva
            // appena aperta.
            proguardFiles("proguard-rules.pro")
            if (cELaChiaveVera) {
                signingConfig = signingConfigs.getByName("vera")
            } else {
                // Firmato di prova solo se chiesto, e mai col nome vero. Se non
                // e' chiesto, qui sotto il pacchetto si ferma prima di partire.
                signingConfig = signingConfigs.getByName("debug")
                applicationIdSuffix = ".prova"
                versionNameSuffix = "-prova"
            }
        }
    }
}

// Un «release» senza chiave vera e senza firma di prova chiesta si ferma
// **subito**, con un messaggio che dice cosa fare — non dopo sei minuti di
// costruzione, e soprattutto non con un pacchetto firmato di prova che
// qualcuno potrebbe scambiare per quello vero.
if (!cELaChiaveVera && !firmaDiProvaChiesta) {
    tasks.matching { it.name == "preReleaseBuild" }.configureEach {
        doFirst {
            throw GradleException(
                "Manca la chiave vera (android/chiave.properties). Un pacchetto " +
                    "release non si firma con la chiave di prova. Per un " +
                    "pacchetto da provare, che si chiama com.gdahome.gdahome.prova, " +
                    "costruisci con GDAHOME_FIRMA_DI_PROVA=si nell'ambiente.",
            )
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

/* gdahome in auto (prova).
 *
 * `app` e' la libreria dei modelli — liste, pannelli, griglie — e
 * `app-projected` e' quella che li fa arrivare ad Android Auto, cioe' allo
 * schermo della macchina comandato dal telefono. Senza la seconda il servizio
 * si compila e in auto non compare. */
dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
    /* L'auto e l'orologio: solo nell'app del telefono (`src/telefono`). */
    if (!sulMuro) {
        implementation("androidx.car.app:app:1.4.0")
        implementation("androidx.car.app:app-projected:1.4.0")

        /* L'orologio Wear OS: il Data Layer, che porta la fotografia al polso e
         * da li' riporta i tocchi (`orologio/IlTramiteDellOrologio.kt`). */
        implementation("com.google.android.gms:play-services-wearable:19.0.0")
    }

    /* Lo schermo intero di Android 15 anche sui telefoni di prima
     * (`enableEdgeToEdge` in MainActivity). Arrivava gia' con Flutter, per
     * via dei frammenti; scritto qui non dipende da loro. */
    implementation("androidx.activity:activity:1.9.3")

    /* La salute ad app chiusa (`salute/LaSaluteAdAppChiusa.kt`): un giro ogni
     * mezz'ora, anche dopo un riavvio, che Android rimanda quando il telefono
     * dorme. Porta con se' le coroutine di Kotlin. */
    implementation("androidx.work:work-runtime-ktx:2.10.0")
}
