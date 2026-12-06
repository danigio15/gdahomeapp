/// Se quest'app e' GdAHome Muro, sul pannello a muro.
///
/// La accende `main_muro.dart`, prima di tutto il resto. Un pannello non e' un
/// telefono: non ha un padrone a cui chiedere «di chi e'?», e il suo chip
/// grafico — un Sonoff NSPanel Pro, Android 8.1 — non regge quello che un
/// telefono di oggi regge. Le poche cose che sul muro vanno diverse guardano
/// qui.
library;

/// Vero in GdAHome Muro. Falso nell'app del telefono, e nelle prove.
bool sulMuro = false;

/// Quando e' partita GdAHome Muro (`main_muro.dart`).
DateTime partenzaDelMuro = DateTime.now();

/// Quanto dura l'accensione per l'app del muro: in questo tempo una casa che
/// non risponde e' il Wi-Fi che non c'e' ancora, non una notizia.
const accensioneDelMuro = Duration(minutes: 3);

/// «Sistema, guarda il video»: allo Shelly riacceso, dopo il logo, c'era per
/// otto secondi la schermata bianca del telefono, «Casa · Riconnessione…»,
/// col Wi-Fi che non era ancora su. Sul pannello, nei primi minuti dopo la
/// partenza, una casa che non risponde resta l'attesa del muro (il logo e la
/// barra); dopo, si dice com'e'.
bool sulMuroAppenaPartito([DateTime? adesso]) =>
    sulMuro &&
    (adesso ?? DateTime.now()).difference(partenzaDelMuro) < accensioneDelMuro;

/// La versione dell'app del pannello, come la scrive la sua costruzione
/// (`--dart-define=VERSIONE=1.19.51-632`, dall'add-on che la porta): quella
/// che la casa deve vedere, non quella dell'app del telefono da cui nasce.
/// Vuota fuori da quella costruzione.
String get versioneSulMuro {
  const detta = String.fromEnvironment('VERSIONE');
  return detta.split('-').first;
}
