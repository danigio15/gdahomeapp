/// Il postino: chi riceve le notifiche sul telefono, e chi le mostra.
///
/// ## Il viaggio di una notifica
///
/// ```
///  la casa ──busta──► centralino ──► Firebase ──► questo telefono
///                                                  │
///             Android: arriva solo la busta ───────┤ (anche ad app chiusa:
///             la apre [quandoArrivaDaChiusa],      │  Android sveglia un
///             e la mostra come notifica locale     │  servizio Dart)
///                                                  │
///             iPhone: arriva «gdahome: nuova ──────┘
///             notifica»; la busta si apre quando
///             la si tocca, e l'app mostra cosa c'era
/// ```
///
/// Sull'iPhone il testo vero si potrebbe mostrare subito solo con
/// un'estensione nativa (Notification Service Extension) che apra la busta
/// prima che il sistema la mostri: e' scritto in `docs/NOTIFICHE.md` perche'
/// oggi non c'e'.
///
/// ## Il permesso
///
/// Non si chiede all'avvio a freddo. Si chiede dopo aver detto perche'
/// ([chiediConUnaSpiegazione]), la prima volta che si entra in una casa o
/// quando si accende l'interruttore nella pagina «Notifiche».
///
/// ## Il gettone
///
/// Firebase da' a questo telefono un gettone, e lo cambia quando vuole. Si
/// dice a ogni casa sul suo filo — cifrato, col segno del telefono — appena ci
/// si entra, e di nuovo quando cambia.
library;

import 'dart:async';
import 'dart:io' show Directory, File;

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:path_provider/path_provider.dart';

import '../casa/archivio_delle_case.dart';
import '../casa/cassaforte.dart';
import '../casa/collegamento.dart';
import '../parole.dart';
import 'al_navigatore.dart';
import 'chiavi_per_l_iphone.dart';
import 'consegna.dart';
import 'firebase_qui.dart';
import 'foto_di_passaggio.dart';
import 'le_immagini.dart';
import 'modello.dart';
import 'notifiche.dart';
import 'scheda.dart';

/// Quello che si legge quando la busta non si apre: la stessa frase che vede
/// Apple, e che non dice niente a nessuno.
String get fraseDiRiserva =>
    inLingua(it: 'GdAHome: nuova notifica', en: 'GdAHome: new notification');

final FlutterLocalNotificationsPlugin _locali =
    FlutterLocalNotificationsPlugin();

/// La categoria dell'iPhone per le notifiche coi tasti: i tasti li porta la
/// notifica, e su iOS una categoria ne dichiara al piu' quattro con nomi
/// fissi. Si dichiara una categoria per ogni combinazione che la casa manda.
const _categorieDellIphone = <String, List<(String, String, String)>>{
  'gdahome_guarda': [('guarda', 'Guarda', 'View')],
  'gdahome_spegni': [
    ('spegni', 'Spegni', 'Turn off'),
    ('piu-tardi', 'Più tardi', 'Later'),
  ],
  'gdahome_inserisci': [
    ('inserisci', 'Inserisci', 'Arm'),
    ('piu-tardi', 'Più tardi', 'Later'),
  ],
  'gdahome_campanello': [
    ('apri', 'Apri cancello', 'Open gate'),
    ('ignora', 'Ignora', 'Ignore'),
  ],
  'gdahome_chiudi': [('chiudi', 'Chiudi', 'Close')],
  /* L'assistente che impara: «Restano così» non le propone piu', «Va bene»
   * tace una porta fino al mattino (`capire-la-casa.js` sul ponte). */
  'gdahome_luci': [
    ('spegni', 'Spegni', 'Turn off'),
    ('resta', 'Restano così', 'Leave them on'),
    ('piu-tardi', 'Più tardi', 'Later'),
  ],
  'gdahome_va_bene': [
    ('va-bene', 'Va bene così', "That's fine"),
    ('piu-tardi', 'Più tardi', 'Later'),
  ],
  'gdahome_chiudi_va_bene': [
    ('chiudi', 'Chiudi', 'Close'),
    ('va-bene', 'Va bene così', "That's fine"),
    ('piu-tardi', 'Più tardi', 'Later'),
  ],
  /* L'antifurto scattato: la sirena, disinserire, guardare. Senza sirena
   * configurata il tasto non c'e', e la categoria e' quella dopo. */
  'gdahome_scattato': [
    ('spegni-sirena', 'Spegni sirena', 'Silence siren'),
    ('disinserisci', 'Disinserisci', 'Disarm'),
    ('guarda', 'Guarda', 'View'),
  ],
  'gdahome_disinserisci': [
    ('disinserisci', 'Disinserisci', 'Disarm'),
    ('guarda', 'Guarda', 'View'),
  ],
  /* Con un numero scelto, «Chiama» prende il posto di «Guarda» (che resta
   * il tocco sulla notifica): la vigilanza, un vicino. */
  'gdahome_scattato_chiama': [
    ('spegni-sirena', 'Spegni sirena', 'Silence siren'),
    ('disinserisci', 'Disinserisci', 'Disarm'),
    ('chiama', 'Chiama', 'Call'),
  ],
  'gdahome_disinserisci_chiama': [
    ('disinserisci', 'Disinserisci', 'Disarm'),
    ('chiama', 'Chiama', 'Call'),
  ],
  'gdahome_sirena_chiama': [
    ('spegni-sirena', 'Spegni sirena', 'Silence siren'),
    ('chiama', 'Chiama', 'Call'),
  ],
  'gdahome_chiama': [('chiama', 'Chiama', 'Call')],
  /* Il movimento con la casa vuota: guardare, e inserire l'antifurto col
   * modo scelto (quello su misura, se la casa ne ha). */
  'gdahome_guarda_inserisci': [
    ('guarda', 'Guarda', 'View'),
    ('inserisci', 'Inserisci antifurto', 'Arm alarm'),
  ],
  /* Il riepilogo della sera: «Apri la giornata» apre la pagina, «OK» la
   * toglie e basta (non apre nemmeno l'app). */
  'gdahome_giornata': [
    ('giornata', 'Apri la giornata', 'Open your day'),
    ('ok', 'OK', 'OK'),
  ],
};

String? _categoriaPer(List<TastoDellaNotifica> tasti) {
  final ids = tasti.map((uno) => uno.id).toSet();
  for (final MapEntry(:key, :value) in _categorieDellIphone.entries) {
    if (value.every((uno) => ids.contains(uno.$1)) &&
        ids.every((id) => value.any((uno) => uno.$1 == id))) {
      return key;
    }
  }
  if (ids.contains('apri')) return 'gdahome_campanello';
  if (ids.contains('spegni-sirena')) return 'gdahome_scattato';
  if (ids.contains('disinserisci')) return 'gdahome_disinserisci';
  if (ids.contains('guarda')) return 'gdahome_guarda';
  if (ids.contains('giornata') || ids.contains('energia')) {
    return 'gdahome_giornata';
  }
  return null;
}

Future<void> _iCanali() async {
  final android = _locali
      .resolvePlatformSpecificImplementation<
        AndroidFlutterLocalNotificationsPlugin
      >();
  if (android == null) return;
  await android.createNotificationChannel(
    AndroidNotificationChannel(
      CanaleDelleNotifiche.urgenti.id,
      inLingua(it: 'Urgenti', en: 'Urgent'),
      description: inLingua(
        it: 'Antifurto, allagamento, fumo, gas, campanello',
        en: 'Alarm, water leak, smoke, gas, doorbell',
      ),
      importance: Importance.max,
      playSound: true,
      enableVibration: true,
    ),
  );
  await android.createNotificationChannel(
    AndroidNotificationChannel(
      CanaleDelleNotifiche.normali.id,
      inLingua(it: 'Casa', en: 'Home'),
      description: inLingua(
        it: 'Sicurezza, elettrodomestici, persone, personalizzate',
        en: 'Security, appliances, people, custom',
      ),
      importance: Importance.high,
    ),
  );
  await android.createNotificationChannel(
    AndroidNotificationChannel(
      CanaleDelleNotifiche.manutenzione.id,
      inLingua(it: 'Manutenzione', en: 'Maintenance'),
      description: inLingua(
        it: 'Il riepilogo della sera e i suggerimenti',
        en: 'The evening summary and suggestions',
      ),
      importance: Importance.low,
      playSound: false,
      enableVibration: false,
    ),
  );
}

InitializationSettings _impostazioniLocali() => InitializationSettings(
  android: const AndroidInitializationSettings('@mipmap/ic_launcher'),
  iOS: DarwinInitializationSettings(
    /* Il permesso lo chiede Firebase, dopo la spiegazione: qui no. */
    requestAlertPermission: false,
    requestSoundPermission: false,
    requestBadgePermission: false,
    notificationCategories: [
      for (final MapEntry(:key, :value) in _categorieDellIphone.entries)
        DarwinNotificationCategory(
          key,
          actions: [
            for (final (id, it, en) in value)
              DarwinNotificationAction.plain(
                id,
                inLingua(it: it, en: en),
                /* Si apre l'app: e' dall'app, col filo e il suo segno, che
                 * il tasto arriva alla casa. Col telefono bloccato iOS
                 * chiede prima di sbloccarlo. «OK» invece toglie la
                 * notifica e basta. */
                options: id == 'ok'
                    ? const <DarwinNotificationActionOption>{}
                    : {DarwinNotificationActionOption.foreground},
              ),
          ],
        ),
    ],
  ),
);

/// Il disegno di una notifica elaborata: la foto dal centralino, se c'e', e
/// la scheda. Vuoto per le semplici, e per qualunque cosa vada storta.
Future<DisegnoDellaNotifica> _ilDisegnoDi(NotificaDaMostrare quale) async {
  final notifica = quale.notifica;
  if (!notifica.elaborata) return const DisegnoDellaNotifica();
  final casa = quale.casa;
  final idDellaFoto = notifica.foto;
  final centralino = casa.centralino;
  final chiave = casa.chiave;
  final telefono = casa.identificativo;
  final foto =
      idDellaFoto != null &&
          centralino != null &&
          chiave != null &&
          telefono != null
      ? await prendiLaFoto(
          dove: centralino.foto(idDellaFoto),
          chiaveDelFilo: chiave,
          telefono: telefono,
        )
      : null;
  return disegnaLaNotifica(scheda: notifica.scheda, foto: foto);
}

/// Sull'iPhone un allegato e' un file: si scrive nella cartella dei
/// provvisori, e il sistema se lo prende.
Future<List<DarwinNotificationAttachment>?> _gliAllegati(
  NotificaDaMostrare quale,
  DisegnoDellaNotifica disegno,
) async {
  final grande = disegno.grande;
  if (grande == null || defaultTargetPlatform != TargetPlatform.iOS) {
    return null;
  }
  try {
    final cartella = Directory(
      '${(await getTemporaryDirectory()).path}/notifiche',
    );
    await cartella.create(recursive: true);
    final file = File('${cartella.path}/${quale.numero}.png');
    await file.writeAsBytes(grande, flush: true);
    return [DarwinNotificationAttachment(file.path)];
  } catch (_) {
    return null;
  }
}

/// Mostra una notifica gia' aperta, come notifica del telefono.
///
/// Le elaborate portano la scheda disegnata qui (`scheda.dart`), o la foto
/// della telecamera: su Android sotto la notifica, come «grande foto», con
/// l'icona piccola a destra. Se il disegno non riesce, la notifica arriva
/// semplice: col suo testo, come sempre.
///
/// Con [conIlDisegno] falso niente scheda e niente foto: e' la seconda prova,
/// quando la prima non e' riuscita.
Future<void> mostra(
  NotificaDaMostrare quale, {
  bool conIlDisegno = true,
}) async {
  final notifica = quale.notifica;
  final canale = quale.canale;
  final tasti = quale.tasti;
  final disegno = conIlDisegno
      ? await _ilDisegnoDi(quale)
      : const DisegnoDellaNotifica();
  final grande = disegno.grande;
  final icona = disegno.icona;
  /* La stessa immagine per la pagina della notifica, quando la si tocca: la
   * foto il centralino non la da' due volte (`le_immagini.dart`). */
  if (grande != null) await tieniLImmagine(notifica.id, grande);
  final allegati = await _gliAllegati(quale, disegno);
  final corpo = notifica.testo.isEmpty ? quale.casa.nome : notifica.testo;
  /* Le notifiche di Home Assistant dicono da dove vengono: su Android nella
   * riga sotto il testo, sull'iPhone (che quella riga non ce l'ha) in fondo
   * al testo, come fa l'estensione (`ios/NotificheService`). */
  final fonte = notifica.fonte;
  await _locali.show(
    id: quale.numero,
    title: notifica.titolo,
    body: fonte != null && defaultTargetPlatform == TargetPlatform.iOS
        ? '$corpo\n$fonte'
        : corpo,
    payload: quale.daPortare,
    notificationDetails: NotificationDetails(
      android: AndroidNotificationDetails(
        canale.id,
        switch (canale) {
          CanaleDelleNotifiche.urgenti => inLingua(it: 'Urgenti', en: 'Urgent'),
          CanaleDelleNotifiche.normali => inLingua(it: 'Casa', en: 'Home'),
          CanaleDelleNotifiche.manutenzione => inLingua(
            it: 'Manutenzione',
            en: 'Maintenance',
          ),
        },
        importance: switch (canale) {
          CanaleDelleNotifiche.urgenti => Importance.max,
          CanaleDelleNotifiche.normali => Importance.high,
          CanaleDelleNotifiche.manutenzione => Importance.low,
        },
        priority: notifica.urgente ? Priority.max : Priority.high,
        subText: notifica.daHomeAssistant
            ? '${quale.casa.nome} · Home Assistant'
            : quale.casa.nome,
        groupKey: 'gdahome_${quale.casa.id}',
        /* «Stai entrando»: il tempo che resta per disinserire, che scende
         * da solo, e la notifica che se ne va quando e' finito (dopo, o e'
         * disinserito o e' scattato: quella giusta e' un'altra). */
        when: notifica.conta
            ? notifica.scade.millisecondsSinceEpoch
            : notifica.quando.millisecondsSinceEpoch,
        usesChronometer: notifica.conta,
        chronometerCountDown: notifica.conta,
        /* Il campanello come una chiamata: una notifica che suona e si vede
         * in cima, e toccata apre la telecamera a tutto schermo. A schermo
         * intero da solo, col telefono bloccato, no: serve il permesso
         * `USE_FULL_SCREEN_INTENT`, che per ora l'app non chiede
         * (`AndroidManifest.xml`). Dura un minuto: un campanello di dieci
         * minuti fa non e' piu' un campanello. */
        category: notifica.chiamata
            ? AndroidNotificationCategory.call
            : (notifica.urgente ? AndroidNotificationCategory.alarm : null),
        timeoutAfter: notifica.chiamata
            ? 60 * 1000
            : (notifica.conta ? tempoCheResta(notifica, DateTime.now()) : null),
        largeIcon: icona == null ? null : ByteArrayAndroidBitmap(icona),
        styleInformation: grande == null
            ? BigTextStyleInformation(notifica.testo, summaryText: fonte)
            : BigPictureStyleInformation(
                ByteArrayAndroidBitmap(grande),
                contentTitle: notifica.titolo,
                summaryText: notifica.testo,
                hideExpandedLargeIcon: true,
              ),
        actions: [
          for (final tasto in tasti)
            AndroidNotificationAction(
              tasto.id,
              tasto.etichetta,
              /* Il tasto apre l'app, e l'app lo porta alla casa sul suo filo,
               * col suo segno. Col telefono bloccato Android chiede prima di
               * sbloccarlo: «Apri cancello» non si preme dalla tasca. */
              showsUserInterface: !tasto.chiude,
              cancelNotification: true,
            ),
        ],
      ),
      iOS: DarwinNotificationDetails(
        threadIdentifier: 'gdahome_${quale.casa.id}',
        categoryIdentifier: _categoriaPer(tasti),
        interruptionLevel: notifica.urgente
            ? InterruptionLevel.timeSensitive
            : InterruptionLevel.active,
        presentSound: canale != CanaleDelleNotifiche.manutenzione,
        attachments: allegati,
      ),
    ),
  );
}

/// Apre e mostra quello che e' arrivato. Se e' nostro ma non si apre — una
/// chiave cambiata — si mostra la frase di riserva: meglio «qualcosa e'
/// successo» che niente. Una casa tolta da questo telefono invece tace
/// ([eDiUnaCasaConosciuta]): non e' piu' sua.
///
/// Una notifica arrivata non si perde per strada: se il portachiavi non
/// risponde, o il disegno della scheda non riesce, si mostra lo stesso — col
/// suo testo, o almeno con la frase di riserva. Su Android, ad app chiusa,
/// e' questo pezzo l'unico che la puo' mostrare: un errore qui era una
/// notifica sparita senza traccia, e Firebase, che vede arrivare notifiche
/// «urgenti» che non mostrano niente, le comincia a far aspettare.
Future<NotificaDaMostrare?> apriEMostra(
  Map<String, dynamic> dati,
  Cassaforte cassaforte,
) async {
  if (!eUnaNostraSpinta(dati)) return null;
  final archivio = ArchivioDelleCase(cassaforte);
  final NotificaDaMostrare? aperta;
  try {
    await archivio.apri();
    aperta = await apriQuellaArrivata(dati, archivio.tutte);
  } catch (_) {
    /* Il portachiavi che non risponde: non si sa cosa c'e' dentro, ma che
     * qualcosa e' successo si'. */
    await _laFraseDiRiserva(dati);
    return null;
  }
  if (aperta == null) {
    if (!eDiUnaCasaConosciuta(dati, archivio.tutte)) return null;
    await _laFraseDiRiserva(dati);
    return null;
  }
  if (!await _eNuova(cassaforte, aperta.notifica.id)) return null;
  /* Anche al navigatore, se e' acceso: in guida diventa un avviso sopra la
   * mappa (`al_navigatore.dart`). Da qui passano sia l'app aperta sia il
   * pezzo di Dart che Android sveglia con l'app in sottofondo. */
  mandaAlNavigatore(aperta);
  try {
    await mostra(aperta);
  } catch (_) {
    try {
      await mostra(aperta, conIlDisegno: false);
    } catch (_) {
      await _laFraseDiRiserva(dati);
    }
  }
  return aperta;
}

/// Se la notifica non e' gia' stata mostrata. Un portachiavi che non sa
/// rispondere non la fa tacere: meglio una doppia che nessuna.
Future<bool> _eNuova(Cassaforte cassaforte, String id) async {
  try {
    return await NotificheViste(cassaforte).segna(id);
  } catch (_) {
    return true;
  }
}

/// «GdAHome: nuova notifica», per una busta che non si apre.
Future<void> _laFraseDiRiserva(Map<String, dynamic> dati) async {
  try {
    await _locali.show(
      id: (dati['b'] as String).hashCode & 0x7fffffff,
      title: fraseDiRiserva,
      notificationDetails: NotificationDetails(
        android: AndroidNotificationDetails(
          CanaleDelleNotifiche.normali.id,
          inLingua(it: 'Casa', en: 'Home'),
        ),
      ),
    );
  } catch (_) {
    /* Nemmeno questa: non c'e' altro da fare. */
  }
}

/// Ad app chiusa (Android): Android sveglia un pezzo di Dart solo per questo.
@pragma('vm:entry-point')
Future<void> quandoArrivaDaChiusa(RemoteMessage messaggio) async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await Firebase.initializeApp(options: opzioniDiFirebase());
  } catch (_) {
    /* Gia' acceso, o non c'e': la busta si apre lo stesso. */
  }
  /* Sull'iPhone la notifica la mostra gia' il sistema, aperta dall'estensione
   * (`ios/NotificheService`): mostrarne un'altra qui era la doppia. */
  if (!mostraLaCopiaLocale(defaultTargetPlatform, inPrimoPiano: false)) return;
  try {
    await _locali.initialize(settings: _impostazioniLocali());
  } catch (_) {
    /* Gia' acceso in questo pezzo di Dart: si mostra lo stesso. */
  }
  await apriEMostra(messaggio.data, const CassaforteDelSistema());
}

/// Se l'app deve mostrare lei la notifica arrivata.
///
/// «Le notifiche sempre a doppio»: sull'iPhone la notifica la mostra il
/// sistema — col testo vero, da quando l'estensione apre la busta — e l'app ne
/// mostrava una seconda copia ogni volta che era sveglia in sottofondo (il
/// navigatore, la posizione). Sull'iPhone l'app la mostra solo quando il
/// sistema la tace ([inPrimoPiano]): cioe' quando gliela passa con
/// `onMessage` invece di mostrarla (`setForegroundNotificationPresentationOptions`).
/// Per la strada di sottofondo ([quandoArrivaDaChiusa]) e' sempre `false`:
/// li' la mostra il sistema. Su Android il sistema non mostra niente: la
/// mostra sempre l'app.
@visibleForTesting
bool mostraLaCopiaLocale(
  TargetPlatform piattaforma, {
  required bool inPrimoPiano,
}) => piattaforma != TargetPlatform.iOS || inPrimoPiano;

/// Se sull'iPhone c'e' qualcuno davanti all'app: lo schermo acceso con
/// l'app davanti (`resumed`), o coperta per un attimo (`inactive`: il centro
/// notifiche tirato giu', il centro di controllo, il selettore delle app, una
/// chiamata che arriva).
///
/// **Non** dice se la notifica la mostra il sistema o l'app. Prima lo si
/// usava per quello, e con CarPlay era sbagliato: con GdAHome sullo schermo
/// dell'auto e il telefono bloccato l'app per iOS e' in primo piano (per la
/// scena dell'auto), Flutter dice `paused`, il sistema la notifica la tace e
/// la passa all'app — che, credendosi in sottofondo, non la mostrava. Una
/// notifica sparita dal telefono. Adesso quello che arriva con `onMessage`
/// l'app lo mostra sempre ([Postino.arrivataAdAppAperta]); questo serve solo
/// a sapere se aprire subito il campanello ([campanelloSubito]).
@visibleForTesting
bool inPrimoPianoPerLIphone(AppLifecycleState? stato) =>
    stato == null ||
    stato == AppLifecycleState.resumed ||
    stato == AppLifecycleState.inactive;

/// Se il campanello arrivato ad app aperta si apre subito, senza aspettare
/// un tocco. Su Android `onMessage` arriva solo con l'app davanti: sempre.
/// Sull'iPhone arriva anche col telefono bloccato e GdAHome sullo schermo
/// dell'auto: li' davanti al telefono non c'e' nessuno, e la telecamera non
/// si apre da sola — resta la notifica, e la si tocca.
@visibleForTesting
bool campanelloSubito(TargetPlatform piattaforma, AppLifecycleState? stato) =>
    piattaforma != TargetPlatform.iOS || inPrimoPianoPerLIphone(stato);

/// Fino a quando un gettone detto a una casa non si ridice: sei ore se la
/// casa ha risposto, dieci minuti se no. Piu' spesso sarebbero richieste
/// contate al centralino per niente; mai, e una casa che l'ha perso non lo
/// riavrebbe finche' l'app non si riavvia.
@visibleForTesting
DateTime quandoRidirlo(DateTime adesso, {required bool riuscito}) => adesso.add(
  riuscito ? const Duration(hours: 6) : const Duration(minutes: 10),
);

/// Il postino dell'app aperta.
class Postino extends ChangeNotifier {
  Postino({required this.collegamento, Cassaforte? cassaforte})
    : cassaforte = cassaforte ?? const CassaforteDelSistema();

  /// Quello acceso, se c'e'. Nel browser e nelle prove non c'e'.
  static Postino? get istanza => pronto.value;
  static set istanza(Postino? quale) => pronto.value = quale;

  /// Lo stesso, da ascoltare: chi aspetta i tocchi (la home) si mette in
  /// ascolto appena il postino c'e'.
  ///
  /// Dal campo, sull'iPhone: «Guarda» dalla notifica apriva l'app sulla home
  /// e basta. Con l'app chiusa la home nasce prima che Firebase sia pronto:
  /// guardava il postino, non c'era, e non tornava a guardare. Il tocco
  /// restava da parte ([prendiInSospeso]) finché la home non si ridisegnava
  /// per altro — cioè, di solito, mai.
  static final pronto = ValueNotifier<Postino?>(null);

  /// Quanti tocchi aspettano qualcuno che li prenda: cambia quando ne arriva
  /// uno senza nessuno in ascolto.
  final inSospeso = ValueNotifier<int>(0);

  final Collegamento collegamento;
  final Cassaforte cassaforte;

  bool _acceso = false;

  /// Se Firebase c'e': senza i file del progetto, l'app gira senza notifiche.
  bool get acceso => _acceso;

  String? _gettone;
  AuthorizationStatus _permesso = AuthorizationStatus.notDetermined;

  /// Se il telefono le notifiche le lascia mostrare.
  bool get permesse =>
      _permesso == AuthorizationStatus.authorized ||
      _permesso == AuthorizationStatus.provisional;

  bool get daChiedere => _permesso == AuthorizationStatus.notDetermined;

  /// Le case a cui si e' gia' detto questo gettone, e fino a quando non serve
  /// ridirlo ([quandoRidirlo]).
  final Map<String, ({String gettone, String plancia, DateTime finoA})> _detto =
      {};

  /// L'ultima volta che si e' chiesto il gettone a Firebase senza averlo.
  DateTime? _gettoneChiestoIl;

  final _tocchi = StreamController<ToccoDellaNotifica>.broadcast();
  final List<ToccoDellaNotifica> _inSospeso = [];

  /// I tocchi sulle notifiche, e le notifiche arrivate ad app aperta che
  /// vanno mostrate subito (il campanello).
  Stream<ToccoDellaNotifica> get tocchi => _tocchi.stream;

  /// Quelli arrivati prima che qualcuno ascoltasse: l'app aperta da una
  /// notifica.
  List<ToccoDellaNotifica> prendiInSospeso() {
    final tutti = List.of(_inSospeso);
    _inSospeso.clear();
    inSospeso.value = 0;
    return tutti;
  }

  /// Per le prove: un tocco come se arrivasse dal sistema.
  @visibleForTesting
  void toccaPerProva(ToccoDellaNotifica tocco) => _tocca(tocco);

  /// Un tasto premuto su un avviso di casa nel navigatore (gia' confermato
  /// col «Si'» la' dove lo chiede): va per la stessa strada del tasto
  /// premuto sulla notifica — la home, dietro il velo del lucchetto
  /// (`dietro_il_velo.dart`) — e non direttamente alla casa. Con la home non
  /// ancora aperta (l'app accesa solo da Android Auto) aspetta, come un tocco
  /// arrivato ad app chiusa, finche' l'app non si apre.
  void dalNavigatore(ToccoDellaNotifica tocco) => _tocca(tocco);

  void _tocca(ToccoDellaNotifica tocco) {
    if (_tocchi.hasListener) {
      _tocchi.add(tocco);
    } else {
      _inSospeso.add(tocco);
      inSospeso.value = _inSospeso.length;
    }
  }

  StreamSubscription<void>? _ascolto;

  Future<void> accendi() async {
    if (_acceso || !firebaseCiPuoEssere()) return;
    try {
      await Firebase.initializeApp(options: opzioniDiFirebase());
    } catch (_) {
      /* Senza `google-services.json` (Android) o senza i campi del progetto
       * (iPhone): niente notifiche, e nient'altro di diverso. */
      return;
    }
    _acceso = true;
    istanza = this;
    FirebaseMessaging.onBackgroundMessage(quandoArrivaDaChiusa);
    await _locali.initialize(
      settings: _impostazioniLocali(),
      onDidReceiveNotificationResponse: (risposta) {
        final tocco = ToccoDellaNotifica.daPortato(
          risposta.payload,
          tasto: risposta.actionId,
        );
        if (tocco != null) _tocca(tocco);
      },
    );
    await _iCanali();
    final messaggi = FirebaseMessaging.instance;
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      /* Ad app aperta la frase di riserva non si mostra: la busta si apre
       * qui, e si mostra quello che c'e' dentro. */
      await messaggi.setForegroundNotificationPresentationOptions(
        alert: false,
        badge: false,
        sound: false,
      );
    }
    FirebaseMessaging.onMessage.listen(_arrivataAdAppAperta);
    FirebaseMessaging.onMessageOpenedApp.listen(
      (messaggio) => _toccataSullIphone(messaggio.data),
    );
    /* Firebase la toccata la passa (onMessageOpenedApp, getInitialMessage), ma
     * non sempre: partendo da chiusa, con le scene, getInitialMessage resta
     * vuoto. La dice anche `AppDelegate.swift`; si apre una volta sola. */
    ascoltaLeToccateSullIphone((dati) => unawaited(_toccataSullIphone(dati)));
    final iniziale = await messaggi.getInitialMessage();
    if (iniziale != null) unawaited(_toccataSullIphone(iniziale.data));
    final daSola = await notificaToccataSullIphone();
    if (daSola != null) unawaited(_toccataSullIphone(daSola));
    final lancio = await _locali.getNotificationAppLaunchDetails();
    final risposta = lancio?.notificationResponse;
    if (lancio?.didNotificationLaunchApp == true && risposta != null) {
      final tocco = ToccoDellaNotifica.daPortato(
        risposta.payload,
        tasto: risposta.actionId,
      );
      if (tocco != null) _tocca(tocco);
    }
    messaggi.onTokenRefresh.listen((nuovo) {
      _gettone = nuovo;
      _detto.clear();
      unawaited(diloAllaCasa());
    });
    _permesso = (await messaggi.getNotificationSettings()).authorizationStatus;
    if (permesse) await _prendiIlGettone();
    _ascolto = collegamento.cambiamenti.listen((_) {
      unawaited(diloAllaCasa());
      /* Le chiavi solo quando cambia la casa, non a ogni luce che si accende. */
      final casa =
          '${collegamento.casa?.id}|${collegamento.casa?.identificativo}';
      if (casa != _casaDelleChiavi) {
        _casaDelleChiavi = casa;
        unawaited(_chiaviAllEstensione());
      }
    });
    notifyListeners();
    unawaited(diloAllaCasa());
    unawaited(_chiaviAllEstensione());
  }

  String? _casaDelleChiavi;

  /// Sull'iPhone: le chiavi delle notifiche all'estensione che apre le buste
  /// prima che si vedano (`chiavi_per_l_iphone.dart`). Si rifa' quando
  /// cambiano le case: una abbinata adesso, una tolta.
  Future<void> _chiaviAllEstensione() async {
    if (defaultTargetPlatform != TargetPlatform.iOS) return;
    final archivio = ArchivioDelleCase(cassaforte);
    await archivio.apri();
    await lasciaLeChiaviAllEstensione(archivio.tutte);
  }

  Future<void> _prendiIlGettone() async {
    _gettoneChiestoIl = DateTime.now();
    try {
      _gettone = await FirebaseMessaging.instance.getToken();
    } catch (_) {
      /* Sull'iPhone il gettone arriva dopo quello di Apple: ci si riprova
       * al prossimo ingresso in una casa ([diloAllaCasa]). */
    }
  }

  /// Chiede il permesso al sistema. Va chiamata **dopo** aver detto perche':
  /// vedi [chiediConUnaSpiegazione].
  Future<bool> chiediIlPermesso() async {
    if (!_acceso) return false;
    final detto = await FirebaseMessaging.instance.requestPermission(
      alert: true,
      badge: true,
      sound: true,
    );
    _permesso = detto.authorizationStatus;
    if (permesse) {
      await _prendiIlGettone();
      await diloAllaCasa();
    }
    notifyListeners();
    return permesse;
  }

  /// La prima volta, una riga che dice cosa arrivera' e perche' si chiede.
  /// Si chiede una volta sola: chi dice «Non ora» le trova nella pagina
  /// «Notifiche».
  Future<void> chiediSeServe(BuildContext context) async {
    if (!_acceso || !daChiedere) return;
    if (await cassaforte.leggi('notifiche_chiesto') == 'si') return;
    await cassaforte.scrivi('notifiche_chiesto', 'si');
    if (!context.mounted) return;
    await chiediConUnaSpiegazione(context);
  }

  Future<bool> chiediConUnaSpiegazione(BuildContext context) async {
    if (!_acceso) return false;
    if (permesse) return true;
    final si = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      builder: (contesto) => const _LaSpiegazione(),
    );
    if (si != true) return false;
    return chiediIlPermesso();
  }

  /// Dice alla casa aperta adesso dove mandare le notifiche, se non gliel'ha
  /// gia' detto.
  ///
  /// Il gettone si ridice anche quando la casa l'ha gia' sentito, ogni tanto
  /// ([quandoRidirlo]): la casa lo puo' aver perso — Firebase che per un
  /// momento dice di non conoscerlo, un add-on reinstallato — e senza gettone
  /// la casa non manda piu' niente a questo telefono, in silenzio, finche'
  /// l'app non si riavvia. Su Android l'app resta viva per giorni.
  Future<void> diloAllaCasa({bool forza = false}) async {
    final casa = collegamento.casa;
    final filo = collegamento.filo;
    if (!_acceso || casa == null || filo == null || !filo.dentro) return;
    /* Prima che la casa dica quale plancia e' di questo telefono, la plancia
     * sarebbe «nessuna»: le notifiche partirebbero con le sezioni della
     * principale, fino alla volta dopo. Si aspetta un momento: la risposta
     * arriva subito dopo il filo, e con lei un altro cambiamento. */
    if (!collegamento.pannelloLetto) return;
    /* Il gettone che non c'era all'avvio (sull'iPhone, prima che Apple dia il
     * suo): si richiede qui, al piu' una volta al minuto. */
    if (_gettone == null && permesse && _sipuoRichiedereIlGettone()) {
      await _prendiIlGettone();
    }
    final gettone = _gettone;
    if (gettone == null) return;
    final adesso = DateTime.now();
    final detto = _detto[casa.id];
    /* Cambiata la plancia, si ridice subito: le notifiche seguono le sue
     * sezioni. */
    final plancia = collegamento.planciaScelta;
    if (!forza &&
        detto != null &&
        detto.gettone == gettone &&
        detto.plancia == plancia &&
        adesso.isBefore(detto.finoA)) {
      return;
    }
    _detto[casa.id] = (
      gettone: gettone,
      plancia: plancia,
      finoA: quandoRidirlo(adesso, riuscito: true),
    );
    try {
      final stato = await Notifiche(filo).registra(
        gettone: gettone,
        piattaforma: defaultTargetPlatform == TargetPlatform.iOS
            ? 'ios'
            : 'android',
        lingua: inLingua(it: 'it', en: 'en'),
        plancia: plancia,
      );
      await CopiaDelleNotifiche(cassaforte).scrivi(casa.id, stato);
    } catch (_) {
      /* Un ponte di prima non conosce le notifiche, o il filo e' caduto a
       * meta': si riprova fra un po', non a ogni cambiamento. */
      _detto[casa.id] = (
        gettone: gettone,
        plancia: plancia,
        finoA: quandoRidirlo(adesso, riuscito: false),
      );
    }
  }

  bool _sipuoRichiedereIlGettone() {
    final chiesto = _gettoneChiestoIl;
    return chiesto == null ||
        DateTime.now().difference(chiesto) >= const Duration(minutes: 1);
  }

  /// Non mandarle piu' a questo telefono, da questa casa.
  Future<void> nonDirloPiu() async {
    final casa = collegamento.casa;
    if (casa != null) _detto.remove(casa.id);
  }

  Future<void> _arrivataAdAppAperta(RemoteMessage messaggio) =>
      arrivataAdAppAperta(messaggio.data);

  /// Una spinta che Firebase passa all'app con `onMessage`: la busta si apre
  /// qui, la notifica si mostra sul telefono (la copia locale: schermata di
  /// blocco, suono, centro notifiche) e va anche al navigatore
  /// ([apriEMostra]).
  ///
  /// Si mostra **sempre**, in qualunque stato sia la finestra del telefono.
  /// Sull'iPhone `onMessage` per una spinta con il testo arriva da un posto
  /// solo: `willPresent`, cioe' quando iOS considera l'app in primo piano e,
  /// invece di mostrare la notifica, la passa all'app — e il plugin gli
  /// risponde di non mostrare niente
  /// (`setForegroundNotificationPresentationOptions`, tutto spento). Quindi
  /// se arriva qui il sistema l'ha taciuta, e una copia del sistema da
  /// raddoppiare non c'e'. Succede anche col telefono bloccato in tasca,
  /// quando «in primo piano» c'e' solo la scena di CarPlay: prima, con la
  /// finestra del telefono `paused`, la si passava solo al navigatore, e sul
  /// telefono non restava niente. La strada dove il sistema la mostra da se'
  /// e' un'altra ([quandoArrivaDaChiusa]), e li' la guardia contro le doppie
  /// resta. La stessa notifica consegnata due volte si mostra una volta sola
  /// (`NotificheViste`, dentro [apriEMostra]).
  @visibleForTesting
  Future<void> arrivataAdAppAperta(Map<String, dynamic> dati) async {
    final aperta = await apriEMostra(dati, cassaforte);
    if (aperta == null || !aperta.notifica.chiamata || aperta.scaduta) return;
    /* Il campanello ad app aperta non aspetta un tocco: si apre subito. Ma
     * solo se davanti al telefono c'e' qualcuno. */
    if (!campanelloSubito(
      defaultTargetPlatform,
      WidgetsBinding.instance.lifecycleState,
    )) {
      return;
    }
    _tocca(ToccoDellaNotifica(casa: aperta.casa.id, notifica: aperta.notifica));
  }

  /* Le buste appena aperte da un tocco: la stessa toccata arriva da Firebase
   * e da `AppDelegate.swift`, e si apre una volta sola. */
  final Map<String, DateTime> _busteToccate = {};

  /// Sull'iPhone si tocca la frase di riserva: la busta si apre adesso.
  Future<void> _toccataSullIphone(Map<String, dynamic> dati) async {
    final busta = dati['b'];
    if (busta is! String) return;
    final adesso = DateTime.now();
    _busteToccate.removeWhere(
      (_, quando) => adesso.difference(quando) > const Duration(seconds: 15),
    );
    if (_busteToccate.containsKey(busta)) return;
    _busteToccate[busta] = adesso;
    final archivio = ArchivioDelleCase(cassaforte);
    await archivio.apri();
    final aperta = await apriQuellaArrivata(dati, archivio.tutte);
    if (aperta == null) return;
    /* Toccato un tasto (Spegni, Inserisci…) e non la notifica: lo sa
     * `AppDelegate.swift`, e il tasto va alla casa come dall'Android. */
    final tasto = await tastoPremutoSullIphone(busta);
    /* L'immagine che l'estensione le aveva messo, per la pagina della
     * notifica: quella del momento, non una foto di adesso. */
    final immagine = await immagineToccataSullIphone(busta);
    if (immagine != null) await tieniLImmagine(aperta.notifica.id, immagine);
    _tocca(
      ToccoDellaNotifica(
        casa: aperta.casa.id,
        notifica: aperta.notifica,
        tasto: tasto,
      ),
    );
  }

  /// Un tasto premuto: si porta alla casa di quella notifica, sul suo filo.
  /// Se la casa aperta e' un'altra, ci si sposta.
  Future<void> premi(ToccoDellaNotifica tocco, String tasto) async {
    if (collegamento.casa?.id != tocco.casa) {
      if (collegamento.archivio.quella(tocco.casa) == null) return;
      await collegamento.archivio.scegli(tocco.casa);
      await collegamento.apri(forza: true);
    }
    for (var volta = 0; volta < 40; volta += 1) {
      final filo = collegamento.filo;
      if (filo != null && filo.dentro && collegamento.casa?.id == tocco.casa) {
        await Notifiche(filo).premi(tocco.notifica.id, tasto);
        return;
      }
      await Future<void>.delayed(const Duration(milliseconds: 500));
    }
    throw StateError(
      inLingua(
        it: 'la casa non risponde: riprova fra poco',
        en: 'the home isn\'t answering: try again shortly',
      ),
    );
  }

  @override
  void dispose() {
    _ascolto?.cancel();
    _tocchi.close();
    inSospeso.dispose();
    if (istanza == this) istanza = null;
    super.dispose();
  }
}

/// Perche' si chiede il permesso: tre righe, prima della finestra del
/// sistema.
class _LaSpiegazione extends StatelessWidget {
  const _LaSpiegazione();

  @override
  Widget build(BuildContext context) {
    final testi = Theme.of(context).textTheme;
    final colori = Theme.of(context).colorScheme;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              inLingua(it: 'Le notifiche di casa', en: 'Home notifications'),
              style: testi.titleLarge,
            ),
            const SizedBox(height: 10),
            Text(
              inLingua(
                it:
                    'L\'antifurto che scatta, il campanello, la lavatrice che '
                    'ha finito: te lo dice la casa, anche ad app chiusa. '
                    'Partono già cifrate dalla tua casa e si aprono solo su '
                    'questo telefono. Scegli tu quali, casa per casa.',
                en:
                    'The alarm going off, the doorbell, the washing machine '
                    'finishing: your home tells you, even with the app '
                    'closed. They leave your home already encrypted and only '
                    'open on this phone. You pick which ones, home by home.',
              ),
              style: testi.bodyMedium?.copyWith(color: colori.onSurfaceVariant),
            ),
            const SizedBox(height: 20),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(context).pop(false),
                    child: Text(inLingua(it: 'Non ora', en: 'Not now')),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton(
                    onPressed: () => Navigator.of(context).pop(true),
                    child: Text(inLingua(it: 'Attiva', en: 'Turn on')),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// Quanto resta, in millisecondi, a una notifica che conta («Stai
/// entrando»): almeno un secondo, perche' Android con zero non la toglie.
@visibleForTesting
int tempoCheResta(NotificaArrivata notifica, DateTime adesso) {
  final resta = notifica.scade.difference(adesso).inMilliseconds;
  return resta < 1000 ? 1000 : resta;
}
