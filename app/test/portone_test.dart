/// Le prove delle schermate: dove finisce chi apre l'app.
///
/// Non si prova che sia bello: si prova **dove si finisce**, che e' l'unica
/// cosa dell'interfaccia che si possa affermare senza guardare uno schermo.
///
/// Una cosa da sapere per leggerle. Dentro `testWidgets` il tempo e' finto: i
/// timer non scattano da soli e le attese non scadono, perche' e' il `pump` a
/// far girare l'orologio. Il collegamento vero invece vuole rete vera e timer
/// veri, e in quel mondo li' non arriverebbe mai in fondo. Percio' il
/// collegamento si apre dentro `runAsync`, dove il tempo torna quello vero, e
/// solo dopo si disegna: quando la schermata compare, la casa e' gia' letta.
library;

import 'dart:ui' show AccessibilityFeatures;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show SystemChannels;
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/licenza/licenza.dart';
import 'package:gdahome/main.dart';
import 'package:gdahome/parole.dart';
import 'package:gdahome/versione.dart';
import 'package:gdahome/ponte/indirizzo.dart';
import 'package:gdahome/ponte/sonda.dart';
import 'package:gdahome/schermate/aggiungi_casa.dart';
import 'package:gdahome/schermate/barra.dart';
import 'package:gdahome/schermate/menu.dart';
import 'package:gdahome/schermate/lettore.dart';
import 'package:gdahome/plancia/pannello.dart';
import 'package:gdahome/plancia/servitore_qui/qui.dart';
import 'package:gdahome/schermate/plancia_vera.dart';
import 'package:gdahome/ponte/filo.dart';

import 'ponte/ponte_finto.dart';

/// Aspetta che la casa abbia risposto anche su dove sta la plancia: finche'
/// non lo fa, la home mostra una rotella, e una rotella non si «assesta» mai.
Future<void> _finoAllaPlancia(Collegamento collegamento) async {
  final fine = DateTime.now().add(const Duration(seconds: 5));
  while (!collegamento.pannelloLetto && DateTime.now().isBefore(fine)) {
    await Future<void>.delayed(const Duration(milliseconds: 10));
  }
}

/// La plancia vera, nelle prove: un servitore che non serve niente e un
/// riquadro che e' una scritta. Un WebView qui non c'e', e quello che si
/// prova e' **dove si finisce**: che la home sia la plancia, e a quale
/// indirizzo la si e' aperta.
class _PlanciaFinta extends FabbricaDellaPlancia {
  @override
  Future<ServitoreDiQuestoSistema?> servitore(
    Filo? Function() filo, {
    String lingua = 'it',
  }) async => _ServitoreFinto();

  /// Quello che la pagina direbbe all'app quando cambia pagina da se':
  /// qui non c'e' nessuna pagina, e lo dice la prova al posto suo.
  void Function(String pagina)? cambioPagina;

  /// E quello che direbbe premendo i suoi tre trattini.
  void Function()? chiedeIlMenu;

  /// E la fotografia che lascerebbe all'auto.
  void Function(String foto)? fotografaLaCasa;

  @override
  Widget riquadro(
    Uri pagina, {
    required Key chiave,
    required VoidCallback quandoCaricata,
    required void Function(String perche) quandoFallisce,
    bool ibrido = false,
    ({double alto, double basso}) margini = (alto: 0, basso: 0),
    void Function(String pagina)? quandoCambiaPagina,
    void Function()? quandoChiedeIlMenu,
    VoidCallback? quandoSiVede,
    VoidCallback? quandoHaIlVelo,
    void Function(String foto)? quandoFotografaLaCasa,
    void Function(String persona)? quandoApreLaPersona,
  }) {
    cambioPagina = quandoCambiaPagina;
    chiedeIlMenu = quandoChiedeIlMenu;
    fotografaLaCasa = quandoFotografaLaCasa;
    return _RiquadroFinto(
      key: chiave,
      pagina: pagina,
      caricata: quandoCaricata,
    );
  }
}

class _ServitoreFinto implements ServitoreDiQuestoSistema {
  @override
  Uri paginaDi(PannelloDellaPlancia pannello, {String casa = ''}) =>
      Uri.parse('http://127.0.0.1:1${pannello.percorsoDellaPagina('it')}');

  @override
  Uri indirizzoDi(String percorso, {Map<String, String> domande = const {}}) =>
      Uri.parse('http://127.0.0.1:1$percorso');

  @override
  Future<void> spegni() async {}

  @override
  Future<bool> rimettiInPiedi() async => false;

  @override
  set leggera(bool valore) {}

  @override
  set margini(({double alto, double basso}) quanto) {}
}

/// Si dice caricato al primo fotogramma, come una pagina che arriva.
class _RiquadroFinto extends StatefulWidget {
  const _RiquadroFinto({
    super.key,
    required this.pagina,
    required this.caricata,
  });
  final Uri pagina;
  final VoidCallback caricata;

  @override
  State<_RiquadroFinto> createState() => _RiquadroFintoState();
}

class _RiquadroFintoState extends State<_RiquadroFinto> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => widget.caricata());
  }

  @override
  Widget build(BuildContext context) =>
      Center(child: Text('LA PLANCIA VERA ${widget.pagina}'));
}

/// Un telefono che ha chiesto meno movimento.
///
/// Serve a tutte le prove: il fondo dell'app respira per sempre, e
/// `pumpAndSettle` aspetta che tutto si fermi — con qualcosa che non si ferma
/// mai, ogni attesa scade. Chiedendo «meno animazioni» il fondo sta fermo, che
/// e' quello che fa anche su un telefono vero con quella preferenza accesa.
class _SenzaMovimento implements AccessibilityFeatures {
  const _SenzaMovimento();

  @override
  bool get accessibleNavigation => false;
  @override
  bool get boldText => false;
  @override
  bool get disableAnimations => true;
  @override
  bool get highContrast => false;
  @override
  bool get invertColors => false;
  @override
  bool get onOffSwitchLabels => false;
  @override
  bool get reduceMotion => true;
  @override
  bool get autoPlayAnimatedImages => false;
  @override
  bool get autoPlayVideos => false;
  @override
  bool get deterministicCursor => false;
  @override
  bool get supportsAnnounce => false;
}

/// Tira su la barra delle sezioni.
///
/// La barra non c'e' finche' non la si chiama: e' una dock, e sta sotto il
/// bordo. Le prove che vogliono andare da qualche parte passano di qui.
///
/// La chiama per nome, e non premendo la porta da cui la chiamerebbe una
/// persona: le porte sono tre — i tre trattini della plancia, il ☰ della
/// barra del titolo, il tasto indietro — cambiano da schermata a schermata, e
/// ognuna ha la sua prova (`barra_nel_browser_test.dart`, `home_test.dart`).
/// Qui serve solo che la barra sia aperta.
Future<void> apriLaBarra(WidgetTester tester) async {
  /* Il menu si richiude da solo poco dopo che si e' scelto: si lascia
   * passare il tempo che ci mette a togliersi di mezzo, e poi lo si chiama. */
  await tester.pump(const Duration(seconds: 9));
  await tester.pumpAndSettle();
  tester.state<BarraDelleSezioniState>(find.byType(BarraDelleSezioni)).apri();
  /* Un fotogramma perche' cominci a entrare, e poi lo si lascia arrivare.
   * Il menu chiuso e' nell'albero ma fuori scena (`Offstage`): e' il primo
   * fotogramma dell'animazione che lo rimette in scena. */
  await tester.pump();
  await tester.pumpAndSettle();
}

/// Una voce **della barra**, e non la tessera che sulla pagina dietro si
/// chiama allo stesso modo: «CLIMA» c'e' in tutti e due i posti, e premere
/// quella sbagliata apre la finestra di una tessera invece della pagina.
Finder nellaBarra(String scritta) => find.descendant(
  of: find.byType(BarraDelleSezioni),
  matching: find.text(scritta),
);

/// L'elenco del menu, quello che scorre.
///
/// Non «l'ultimo Scrollable» della barra: dentro ce ne sono parecchi — la
/// casella per cercare, e una griglia per ogni gruppo di mattonelle, che non
/// scorrono — e l'ultimo e' la griglia in fondo. Tirando quella la prova
/// passava per caso, finche' le voci cercate stavano gia' nello schermo.
Finder elencoDellaBarra() => find.descendant(
  of: find.byType(BarraDelleSezioni),
  matching: find.byWidgetPredicate(
    (quale) =>
        quale is Scrollable &&
        quale.axisDirection == AxisDirection.down &&
        quale.physics is! NeverScrollableScrollPhysics,
  ),
);

/// Aspetta che il ponte abbia detto chi guarda (`ponte/quadro/stato`): gli
/// Aggiornamenti, come le altre voci di chi amministra, nel menu ci sono solo
/// dopo.
Future<void> _ilRuoloDetto(WidgetTester tester, PonteFinto ponte) async {
  bool chiesto() =>
      ponte.chieste.any((quale) => quale['type'] == 'ponte/quadro/stato');
  for (var giro = 0; giro < 40 && !chiesto(); giro += 1) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();
  }
  /* E la risposta, e la domanda su Zigbee che le viene dietro. */
  for (var giro = 0; giro < 8; giro += 1) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();
  }
}

/// Tocca una voce del menu, facendola scorrere fin dove si vede: sotto la
/// tessera di gdanav c'e' anche «Pianifica i viaggi», e le voci possono
/// stare piu' giu' dello schermo della prova.
Future<void> toccaNellaBarra(WidgetTester tester, String scritta) async {
  await tester.ensureVisible(nellaBarra(scritta));
  await tester.pumpAndSettle();
  await tester.tap(nellaBarra(scritta));
}

void main() {
  /* Il fondo dell'app si muove da solo, e `pumpAndSettle` non si assesta mai
   * finche' qualcosa si muove. Qui si dice a Flutter che questo telefono ha
   * chiesto meno movimento: il fondo resta dov'e', e le attese finiscono. */
  setUp(() {
    TestWidgetsFlutterBinding.ensureInitialized();
    final binding = TestWidgetsFlutterBinding.instance;
    binding.platformDispatcher.accessibilityFeaturesTestValue =
        const _SenzaMovimento();
  });
  tearDown(() {
    TestWidgetsFlutterBinding.instance.platformDispatcher
        .clearAccessibilityFeaturesTestValue();
  });

  testWidgets('senza case si finisce sulla schermata per aggiungerne una', (
    tester,
  ) async {
    await tester.pumpWidget(AppDiCasa(cassaforte: CassaforteInMemoria()));
    await tester.pumpAndSettle();

    expect(find.text('Colleghiamo la casa'), findsOneWidget);
    expect(find.text('Inquadra il QR code'), findsOneWidget);

    /* La cosa che si sta provando e' quello che **non** c'e'.
     *
     * Due caselle, e nessuna e' il codice: il nome della casa e di chi e' il
     * telefono, facoltativo. Nessun indirizzo, nessuna porta, nessun codice
     * da battere, e soprattutto nessuna credenziale di Home Assistant — che
     * e' una promessa scritta a schermo, e la prima cosa che si romperebbe
     * rimettendo dentro un campo per volta. */
    expect(find.byType(TextField), findsNWidgets(2));
    expect(find.text('Di chi è questo telefono?'), findsOneWidget);
    expect(find.text('Indirizzo di Home Assistant in casa'), findsNothing);
    expect(find.text('Indirizzo di casa (facoltativo)'), findsNothing);
    expect(
      find.textContaining('Non ti verrà mai chiesta la password'),
      findsOneWidget,
    );
  });

  testWidgets('su un telefono inglese l\'app parla inglese', (tester) async {
    /* La lingua la decide il telefono (vedi `parole.dart`), e qui il telefono
     * e' la prova: si mette l'inglese e si guarda la prima schermata, che e'
     * quella che vede per prima chiunque scarichi l'app. */
    laLingua = Lingua.inglese;
    addTearDown(() => laLingua = Lingua.italiano);

    await tester.pumpWidget(AppDiCasa(cassaforte: CassaforteInMemoria()));
    await tester.pumpAndSettle();

    expect(find.text('Let\'s connect your home'), findsOneWidget);
    expect(find.text('Scan the QR code'), findsOneWidget);
    expect(find.text('Can\'t scan it? Enter the code'), findsOneWidget);
    expect(
      find.textContaining('You will never be asked for your Home Assistant'),
      findsOneWidget,
    );
    /* E niente italiano rimasto in mezzo. */
    expect(find.text('Colleghiamo la casa'), findsNothing);
    expect(find.text('Inquadra il QR code'), findsNothing);

    /* Le lettere a mano: la casella si chiama col suo nome inglese. */
    await tester.ensureVisible(find.text('Can\'t scan it? Enter the code'));
    await tester.tap(find.text('Can\'t scan it? Enter the code'));
    await tester.pumpAndSettle();
    expect(
      find.widgetWithText(TextField, 'Enter the code shown'),
      findsOneWidget,
    );
  });

  testWidgets('quello che si inquadra si legge, e si abbina da solo', (
    tester,
  ) async {
    /* La prova di quello che fa questa schermata di quello che ha letto.
     *
     * La fotocamera qui non c'e' — nelle prove non c'e' mai — e non e' lei che
     * si sta provando: e' la decisione che viene dopo. Quel QR code li' dice
     * un indirizzo di casa che non risponde e nessun centralino, quindi si
     * arriva fin dove si puo' arrivare senza rete, e quello che si vede e' che
     * l'invito e' stato letto per intero. */
    final archivio = ArchivioDelleCase(CassaforteInMemoria());
    await archivio.apri();

    await tester.pumpWidget(
      MaterialApp(
        home: AggiungiCasa(
          archivio: archivio,
          centralino: null,
          quandoFatto: (_) {},
          inquadra: (_) async => const UnQrCode('gdahome|1|ABCD2345EFGH6789||'),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Inquadra il QR code'));
    await tester.pumpAndSettle();

    expect(
      find.textContaining('non dice da dove si entra'),
      findsOneWidget,
      reason: 'l\'invito è stato letto, e si è arrivati a scegliere la strada',
    );
  });

  testWidgets('un QR code che non è nostro lo dice, e non «riprova»', (
    tester,
  ) async {
    final archivio = ArchivioDelleCase(CassaforteInMemoria());
    await archivio.apri();

    await tester.pumpWidget(
      MaterialApp(
        home: AggiungiCasa(
          archivio: archivio,
          quandoFatto: (_) {},
          inquadra: (_) async =>
              const UnQrCode('https://www.esempio.it/qualcosa'),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Inquadra il QR code'));
    await tester.pumpAndSettle();

    expect(find.textContaining('non è un codice di GdAHome'), findsOneWidget);
  });

  testWidgets('un QR code di un ponte più nuovo manda ad aggiornare', (
    tester,
  ) async {
    /* La differenza che conta: «non ti capisco» manda a controllare il codice,
     * «sei vecchia» manda ad aggiornare l'app. Sono due strade diverse, e
     * indovinare quale sia tocca a noi. */
    final archivio = ArchivioDelleCase(CassaforteInMemoria());
    await archivio.apri();

    await tester.pumpWidget(
      MaterialApp(
        home: AggiungiCasa(
          archivio: archivio,
          quandoFatto: (_) {},
          inquadra: (_) async => const UnQrCode('gdahome|9|ABCD||'),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Inquadra il QR code'));
    await tester.pumpAndSettle();

    expect(find.textContaining('aggiorna l\'app'), findsOneWidget);
  });

  testWidgets('se la fotocamera non c\'è, le lettere si aprono da sole', (
    tester,
  ) async {
    /* Il caso che si dimentica: chi apre il lettore e trova una fotocamera che
     * non si apre non ha «annullato». Riportarlo alla schermata di prima con
     * in mezzo allo schermo lo stesso bottone che ha appena fallito vuol dire
     * lasciarlo li'. */
    final archivio = ArchivioDelleCase(CassaforteInMemoria());
    await archivio.apri();

    await tester.pumpWidget(
      MaterialApp(
        home: AggiungiCasa(
          archivio: archivio,
          quandoFatto: (_) {},
          inquadra: (_) async => const SiScriveAMano(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Inquadra il QR code'));
    await tester.pumpAndSettle();

    expect(
      find.widgetWithText(TextField, 'Inserisci il codice mostrato'),
      findsOneWidget,
    );
  });

  testWidgets('tornare indietro dal lettore non è un errore', (tester) async {
    /* Chi apre il lettore e poi cambia idea non ha sbagliato niente, e non
     * deve trovarsi un messaggio rosso addosso. */
    final archivio = ArchivioDelleCase(CassaforteInMemoria());
    await archivio.apri();

    await tester.pumpWidget(
      MaterialApp(
        home: AggiungiCasa(
          archivio: archivio,
          quandoFatto: (_) {},
          inquadra: (_) async => const NienteDaLeggere(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Inquadra il QR code'));
    await tester.pumpAndSettle();

    expect(find.text('Inquadra il QR code'), findsOneWidget);
    /* Il nome della casa e di chi e' il telefono: nessuna casella del codice. */
    expect(find.byType(TextField), findsNWidgets(2));
    /* Le due cose che si direbbero di un QR code letto male: nessuna delle
     * due, perche' non si e' letto niente. */
    expect(find.textContaining('Inquadra quello che sta'), findsNothing);
    expect(find.textContaining('aggiorna l\'app'), findsNothing);
  });

  testWidgets('senza codice non si abbina niente', (tester) async {
    await tester.pumpWidget(AppDiCasa(cassaforte: CassaforteInMemoria()));
    await tester.pumpAndSettle();

    await tester.ensureVisible(find.textContaining('Inserisci il codice'));
    await tester.tap(find.textContaining('Inserisci il codice'));
    await tester.pumpAndSettle();

    /* Il modulo e' piu' alto della finestra di prova: senza questo, il tocco
     * cadrebbe fuori dallo schermo e non premerebbe niente. */
    await tester.ensureVisible(find.text('Abbina'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Abbina'));
    await tester.pump();

    expect(find.textContaining('Manca il codice'), findsOneWidget);
  });

  testWidgets('col centralino l\'indirizzo di casa non si chiede', (
    tester,
  ) async {
    /* «Togli indirizzo di casa, non serve»: col centralino il codice basta,
     * la casa si trova da sola. La casella resta solo per chi il centralino
     * non ce l'ha (il caso sotto). */
    await tester.pumpWidget(AppDiCasa(cassaforte: CassaforteInMemoria()));
    await tester.pumpAndSettle();

    await tester.ensureVisible(find.textContaining('Inserisci il codice'));
    await tester.tap(find.textContaining('Inserisci il codice'));
    await tester.pumpAndSettle();

    expect(find.textContaining('Indirizzo di'), findsNothing);
    expect(find.text('Abbina'), findsOneWidget);
  });

  testWidgets(
    'un\'app senza centralino dice cosa manca, non «non ha funzionato»',
    (tester) async {
      /* Il caso di chi si compila l'app per conto suo senza accendere nessun
       * centralino. Li' l'indirizzo di casa serve davvero — a meno che non lo
       * dica il QR code — e se manca si dice **perche'**, non «riprova». */
      final archivio = ArchivioDelleCase(CassaforteInMemoria());
      await archivio.apri();

      await tester.pumpWidget(
        MaterialApp(
          home: AggiungiCasa(
            archivio: archivio,
            centralino: null,
            quandoFatto: (_) {},
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.textContaining('Inserisci il codice'));
      await tester.tap(find.textContaining('Inserisci il codice'));
      await tester.pumpAndSettle();

      expect(
        find.text('Indirizzo di Home Assistant in casa'),
        findsOneWidget,
        reason:
            'senza centralino l\'indirizzo è l\'unica strada battuta a mano',
      );

      await tester.enterText(
        find.widgetWithText(TextField, 'Inserisci il codice mostrato'),
        'ABCD2345EFGH6789',
      );
      await tester.ensureVisible(find.text('Abbina'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Abbina'));
      await tester.pump();

      expect(find.textContaining('Serve l\'indirizzo di casa'), findsOneWidget);
    },
  );

  /* ─── Le prove con una casa collegata ───────────────────────────────────
   *
   * Tutto quello che tocca la rete sta dentro `runAsync`, **compresa
   * l'accensione del ponte finto**. Il giro che accetta le connessioni vive
   * nella zona in cui e' nato: acceso fuori da `runAsync` resterebbe nel tempo
   * finto, non risponderebbe mai a nessuno, e la prova si pianterebbe su una
   * rotella che gira. */

  testWidgets(
    'con una casa aperta la home è la plancia, e il menu porta al resto',
    (tester) async {
      late PonteFinto ponte;
      late Collegamento collegamento;

      await tester.runAsync(() async {
        ponte = await PonteFinto.alza();
        ponte.entita = [
          PonteFinto.unaEntita('light.cucina', 'on', nome: 'Cucina'),
          PonteFinto.unaEntita('light.salotto', 'on', nome: 'Salotto'),
          PonteFinto.unaEntita(
            'binary_sensor.f',
            'on',
            nome: 'Finestra',
            tipo: 'window',
          ),
          PonteFinto.unaEntita(
            'sensor.t',
            '21.0',
            tipo: 'temperature',
            unita: '°C',
          ),
        ];
        final archivio = ArchivioDelleCase(CassaforteInMemoria());
        await archivio.apri();
        await archivio.aggiungi(
          nome: 'Casa mia',
          segno: segnoBuono,
          identificativo: chiBuono,
          chiave: chiaveBuona,
          inCasa: ponte.indirizzo,
        );
        collegamento = Collegamento(
          archivio: archivio,
          sonda: Sonda(bussa: (dove) async => dove == ponte.indirizzo.salute),
          /* Qui si prova la home e il menu, non la licenza: senza chiave,
           * come oggi, qualunque sia la chiave scritta nell'app. */
          licenza: GestoreLicenza(chiave: ''),
        );
        await collegamento.apri();
        await _finoAllaPlancia(collegamento);
      });

      final plancia = _PlanciaFinta();
      await tester.pumpWidget(
        AppDiCasa(collegamento: collegamento, plancia: plancia),
      );
      await tester.pump();
      await tester.pump();

      /* La home e' la plancia vera, aperta sul servitore alla pagina che il
       * ponte dice — la plancia sta dentro l'add-on. */
      expect(find.textContaining('LA PLANCIA VERA'), findsOneWidget);
      expect(
        find.textContaining(
          '/dashboardmodern_static/ponte1234/legacy/dashboard.html',
        ),
        findsOneWidget,
      );
      /* La cosa che si sta provando e' quello che **non** c'e'. La prima
       * schermata e' la plancia: nessuna entita', nessun contatore, nessun
       * bottone per spegnere le luci. Quelle cose stanno dietro il menu. */
      expect(find.text('Cucina'), findsNothing);
      expect(find.textContaining('accese'), findsNothing);
      expect(find.textContaining('Spegni'), findsNothing);
      expect(find.text('Dispositivi'), findsNothing);

      /* Il ponte dice chi guarda — qui chi amministra — e con la risposta
       * arrivano Dispositivi, Aiutanti e Automazioni nel menu: si lascia
       * passare il giro sul filo vero. */
      for (var giro = 0; giro < 10; giro++) {
        await tester.runAsync(
          () => Future<void>.delayed(const Duration(milliseconds: 100)),
        );
        await tester.pump();
      }

      /* La barra. In cima c'e' la casa in cui si e', e da dove ci si passa;
       * sotto, i nomi per intero e **come si scrivono** — `Configurazione`,
       * non `CONFIGURAZIONE`: in maiuscolo erano, e i piu' lunghi venivano
       * rimpiccioliti per farli entrare. Da dove si chiama e' una prova a
       * parte, qui sotto. */
      await apriLaBarra(tester);
      expect(nellaBarra('Casa mia'), findsOneWidget);
      expect(nellaBarra('in casa'), findsOneWidget);
      expect(nellaBarra('Plancia'), findsOneWidget);
      expect(nellaBarra('Dispositivi'), findsOneWidget);
      /* In tre gruppi: la casa, l'aiuto, le avanzate. */
      expect(nellaBarra('CASA'), findsOneWidget);
      /* Le Automazioni stanno nella casa, accanto alla Configurazione: sono
       * una pagina della plancia, come lei. */
      final ilMenu = elencoDellaBarra();
      await tester.scrollUntilVisible(
        nellaBarra('Automazioni'),
        80,
        scrollable: ilMenu,
      );
      expect(nellaBarra('Automazioni'), findsOneWidget);
      /* I blocchi che non ci sono ancora si vedono lo stesso, spenti: cosi'
       * si sa dove sta andando l'app. Stanno in fondo, fra le avanzate: si
       * scorre fin li'. */
      await tester.scrollUntilVisible(
        nellaBarra('Aiutanti'),
        80,
        scrollable: elencoDellaBarra(),
      );
      expect(nellaBarra('AVANZATE'), findsOneWidget);
      expect(nellaBarra('Aiutanti'), findsOneWidget);
      /* Zigbee no, e non perche' non sia pronta: perche' **questa casa non ha
       * una rete Zigbee**. E' la stessa regola della Console e del Cruscotto —
       * una porta che non si apre e' peggio di una porta che non c'e' — ed e'
       * l'unica voce dell'elenco che dipende da com'e' fatta la casa invece
       * che da com'e' fatta l'app. Dove la rete c'e', compare: lo prova
       * `zigbee_test.dart`. */
      expect(nellaBarra('Zigbee'), findsNothing);

      /* Finche' la si scorre non se ne va. La barra si toglie di mezzo da
       * sola dopo qualche secondo, ma cercare la propria sezione fra venti
       * voci ci mette di piu' di cosi': se sparisse sotto il dito mentre la
       * si scorre, si dovrebbe richiamarla ogni volta. Qui passa piu' tempo
       * di quanto ne basti a chiuderla, ma in mezzo la si tocca. */
      final barra = tester.state<BarraDelleSezioniState>(
        find.byType(BarraDelleSezioni),
      );
      await tester.pump(const Duration(seconds: 5));
      await tester.drag(find.byType(BarraDelleSezioni), const Offset(-60, 0));
      await tester.pump(const Duration(seconds: 5));
      expect(
        barra.aperta,
        isTrue,
        reason: 'scorrendola, il conto alla rovescia riparte',
      );
      /* Lasciato stare, invece, se ne va. */
      await tester.pump(const Duration(seconds: 9));
      await tester.pumpAndSettle();
      expect(barra.aperta, isFalse, reason: 'da sola si chiude');
      await apriLaBarra(tester);

      /* La Configurazione, e quello che succede quando la plancia se ne va
       * da sola.
       *
       * La sua barra in fondo resta anche sulla pagina Config — e' una
       * pagina come le altre — e da li' si tocca «Energia» e si va
       * sull'energia. Il menu dell'app restava segnato su «Configurazione»
       * con sotto un'altra pagina: due barre che dicevano due cose diverse.
       * Adesso la pagina dice dov'e' andata, e il menu la segue. */
      await toccaNellaBarra(tester, 'Configurazione plancia');
      await tester.pumpAndSettle();
      expect(
        tester.widget<BarraDelleSezioni>(find.byType(BarraDelleSezioni)).aperta,
        Sezione.configurazione,
      );
      plancia.cambioPagina?.call('energy');
      await tester.pumpAndSettle();
      expect(
        tester.widget<BarraDelleSezioni>(find.byType(BarraDelleSezioni)).aperta,
        Sezione.plancia,
        reason: 'la plancia è andata altrove, e il menu la segue',
      );
      /* Tornando sulla Config, invece, ci si resta. */
      await apriLaBarra(tester);
      await toccaNellaBarra(tester, 'Configurazione plancia');
      await tester.pumpAndSettle();
      plancia.cambioPagina?.call('config');
      await tester.pumpAndSettle();
      expect(
        tester.widget<BarraDelleSezioni>(find.byType(BarraDelleSezioni)).aperta,
        Sezione.configurazione,
      );
      await apriLaBarra(tester);

      /* Da li' ai Dispositivi: e' una pagina della plancia, a schermo pieno
       * come le Automazioni (`dispositivi-app-section.js`). Il menu si segna
       * li', e sotto resta la plancia; quando la pagina dice di essere
       * altrove, il menu la segue. */
      await toccaNellaBarra(tester, 'Dispositivi');
      await tester.pumpAndSettle();
      expect(
        tester.widget<BarraDelleSezioni>(find.byType(BarraDelleSezioni)).aperta,
        Sezione.dispositivi,
      );
      plancia.cambioPagina?.call('dispositivi');
      await tester.pumpAndSettle();
      expect(
        tester.widget<BarraDelleSezioni>(find.byType(BarraDelleSezioni)).aperta,
        Sezione.dispositivi,
      );
      plancia.cambioPagina?.call('home');
      await tester.pumpAndSettle();
      expect(
        tester.widget<BarraDelleSezioni>(find.byType(BarraDelleSezioni)).aperta,
        Sezione.plancia,
      );

      await tester.runAsync(() async {
        await collegamento.chiudi();
        await ponte.spegni();
      });
    },
  );

  testWidgets(
    'gli aggiornamenti di casa si contano sulla voce del menu, e si fanno da lì',
    (tester) async {
      /* La sezione nasce da una frase: «chi utilizzerà app non vedrà mai
       * aggiornamenti se non accede su HA». Una sezione che si scopre solo
       * entrandoci sposterebbe il problema di una schermata e basta: quello
       * che lo risolve e' il numero addosso alla voce, che si vede aprendo il
       * menu — cioe' col gesto che si fa comunque venti volte al giorno. */
      late PonteFinto ponte;
      late Collegamento collegamento;

      await tester.runAsync(() async {
        ponte = await PonteFinto.alza();
        ponte.aggiornamenti.addAll([
          {
            'entita': 'update.dashboardmodern_update',
            'nome': 'DashboardModern',
            'da': '1.4.30',
            'a': '1.4.31',
            'installabile': true,
          },
          {
            'entita': 'update.gdahome_update',
            'nome': 'gdahome',
            'a': '0.21.0',
            'installabile': true,
            'stacca': true,
          },
        ]);
        final archivio = ArchivioDelleCase(CassaforteInMemoria());
        await archivio.apri();
        /* Gia' detto di chi e' il telefono: qui non si prova il foglio. */
        await archivio.segnaIlProprietario('Persona 1');
        await archivio.aggiungi(
          nome: 'Casa mia',
          segno: segnoBuono,
          identificativo: chiBuono,
          chiave: chiaveBuona,
          inCasa: ponte.indirizzo,
        );
        collegamento = Collegamento(
          archivio: archivio,
          sonda: Sonda(bussa: (dove) async => dove == ponte.indirizzo.salute),
        );
        await collegamento.apri();
        await _finoAllaPlancia(collegamento);
      });

      await tester.pumpWidget(
        AppDiCasa(collegamento: collegamento, plancia: _PlanciaFinta()),
      );
      await tester.pump();
      /* Il conto lo chiede la home appena il filo e' su, e la domanda passa
       * dalla rete vera. */
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 300)),
      );
      await tester.pumpAndSettle();
      await _ilRuoloDetto(tester, ponte);

      await apriLaBarra(tester);
      expect(nellaBarra('Aggiornamenti'), findsOneWidget);
      /* Due, scritto sulla voce. Senza questo la sezione sarebbe una porta
       * che nessuno apre. */
      expect(nellaBarra('2'), findsOneWidget);

      await toccaNellaBarra(tester, 'Aggiornamenti');
      await tester.pump();
      /* Qui non si puo' «aspettare che tutto si fermi»: mentre l'elenco
       * arriva c'e' una rotella che gira, e una rotella non si ferma mai —
       * `pumpAndSettle` continuerebbe a far scorrere l'orologio finto finche'
       * la domanda sul filo non scade da sola. Si lascia passare un momento
       * di tempo **vero**, che e' quello in cui la risposta arriva davvero, e
       * poi si disegna. */
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 300)),
      );
      for (var giro = 0; giro < 8; giro += 1) {
        await tester.pump(const Duration(milliseconds: 50));
      }

      expect(find.text('2 aggiornamenti da fare'), findsOneWidget);
      expect(find.text('DashboardModern'), findsOneWidget);
      expect(find.text('1.4.30 → 1.4.31'), findsOneWidget);
      /* E il riavvio della casa, che e' l'altra meta' di quello che qui si
       * era chiesto. */
      expect(find.text('Riavvia Home Assistant'), findsOneWidget);

      await tester.runAsync(() async {
        await collegamento.chiudi();
        await ponte.spegni();
      });
    },
  );

  testWidgets(
    'il menu si apre dai tre trattini della plancia, dal ☰ e da indietro',
    (tester) async {
      late PonteFinto ponte;
      late Collegamento collegamento;

      await tester.runAsync(() async {
        ponte = await PonteFinto.alza();
        ponte.entita = [
          PonteFinto.unaEntita('light.cucina', 'on', nome: 'Cucina'),
        ];
        final archivio = ArchivioDelleCase(CassaforteInMemoria());
        await archivio.apri();
        /* Gia' detto di chi e' il telefono: qui non si prova il foglio. */
        await archivio.segnaIlProprietario('Persona 1');
        await archivio.aggiungi(
          nome: 'Casa mia',
          segno: segnoBuono,
          identificativo: chiBuono,
          chiave: chiaveBuona,
          inCasa: ponte.indirizzo,
        );
        collegamento = Collegamento(
          archivio: archivio,
          sonda: Sonda(bussa: (dove) async => dove == ponte.indirizzo.salute),
        );
        await collegamento.apri();
        await _finoAllaPlancia(collegamento);
      });

      /* Quando l'app chiede al sistema di uscire. */
      var uscita = 0;
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (chiamata) async {
          if (chiamata.method == 'SystemNavigator.pop') uscita += 1;
          return null;
        },
      );
      addTearDown(
        () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
          SystemChannels.platform,
          null,
        ),
      );

      final plancia = _PlanciaFinta();
      await tester.pumpWidget(
        AppDiCasa(collegamento: collegamento, plancia: plancia),
      );
      await tester.pump();
      await tester.pump();
      /* Si aspetta che tutto stia fermo prima di provare un gesto: mentre
       * l'app si sta collegando c'e' una riga che gira, e finche' gira
       * `pumpAndSettle` continua a far scorrere il tempo — abbastanza da far
       * scadere i sette secondi dopo i quali il menu si richiude da se'. */
      await tester.pump(const Duration(seconds: 9));
      await tester.pumpAndSettle();
      await _ilRuoloDetto(tester, ponte);

      /* Si guarda ogni volta quella che c'e' adesso, e non una tenuta da
       * parte: la home si rifa' quando il collegamento cambia stato, e una
       * barra tenuta in mano da prima risponderebbe per una che non c'e'
       * piu'. */
      bool laBarraEAperta() => tester
          .state<BarraDelleSezioniState>(find.byType(BarraDelleSezioni))
          .aperta;
      expect(
        laBarraEAperta(),
        isFalse,
        reason: 'la home è la plancia, e basta',
      );

      /* I tre trattini della plancia. La pagina qui e' una scritta, e la
       * richiesta la fa la prova al posto suo: quello che si prova e' che la
       * strada ci sia e porti al menu. */
      expect(
        plancia.chiedeIlMenu,
        isNotNull,
        reason: 'la pagina ha una strada per chiederlo',
      );
      plancia.chiedeIlMenu!();
      await tester.pumpAndSettle();
      expect(laBarraEAperta(), isTrue);

      /* E col menu aperto si legge che versione e'.
       *
       * «Io non so che versione app ho» e' arrivato da chi le pubblica, con
       * la versione gia' scritta in fondo a «Le case» e nella diagnostica:
       * un'informazione che c'e' e non si trova vale come una che non c'e'.
       * Il menu e' la schermata che si apre ogni giorno. */
      expect(
        find.textContaining(numeroDiQuestApp),
        findsOneWidget,
        reason: 'in fondo al menu c\'e\' che versione e\'',
      );

      /* Col menu aperto, indietro esce: le sezioni sono la pagina di sotto, e
       * sotto non c'e' piu' niente. */
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(uscita, 1);

      /* Chiuso il menu — da solo, dopo qualche secondo — indietro lo riapre
       * invece di uscire: uscire vuole due indietro di fila. */
      await tester.pump(const Duration(seconds: 9));
      await tester.pumpAndSettle();
      expect(laBarraEAperta(), isFalse);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(laBarraEAperta(), isTrue);
      expect(uscita, 1, reason: 'al primo indietro non si esce');

      /* E il ☰, sulle sezioni che una barra del titolo ce l'hanno. */
      await toccaNellaBarra(tester, 'Aggiornamenti');
      await tester.pumpAndSettle();
      await tester.pump(const Duration(seconds: 9));
      await tester.pumpAndSettle();
      expect(laBarraEAperta(), isFalse);
      await tester.tap(find.byTooltip(nomeDelTastoDellaBarra));
      await tester.pumpAndSettle();
      expect(laBarraEAperta(), isTrue);

      await tester.runAsync(() async {
        await collegamento.chiudi();
        await ponte.spegni();
      });
    },
  );

  testWidgets('da fuori casa la home lo scrive, ed è la stessa casa', (
    tester,
  ) async {
    late PonteFinto ponte;
    late Collegamento collegamento;

    await tester.runAsync(() async {
      ponte = await PonteFinto.alza();
      final finto = IndirizzoDelPonte.leggi('192.168.99.99')!;
      final archivio = ArchivioDelleCase(CassaforteInMemoria());
      await archivio.apri();
      await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: finto,
        daFuoriCasa: ponte.indirizzo,
      );
      collegamento = Collegamento(
        archivio: archivio,
        sonda: Sonda(bussa: (dove) async => dove == ponte.indirizzo.salute),
      );
      await collegamento.apri();
      await _finoAllaPlancia(collegamento);
    });

    await tester.pumpWidget(
      AppDiCasa(collegamento: collegamento, plancia: _PlanciaFinta()),
    );
    await tester.pump();
    await tester.pump();

    /* Lo dice la barra: la plancia e' una pagina web, e da dove ci si passa
     * non lo sa. */
    await apriLaBarra(tester);
    expect(nellaBarra('da fuori'), findsOneWidget);
    expect(nellaBarra('Casa'), findsOneWidget);

    await tester.runAsync(() async {
      await collegamento.chiudi();
      await ponte.spegni();
    });
  });

  testWidgets('l\'elenco delle case fa passare dall\'una all\'altra', (
    tester,
  ) async {
    late PonteFinto mia;
    late PonteFinto loro;
    late ArchivioDelleCase archivio;
    late Collegamento collegamento;

    await tester.runAsync(() async {
      mia = await PonteFinto.alza();
      loro = await PonteFinto.alza();
      mia.entita = [
        PonteFinto.unaEntita('light.cucina', 'off', nome: 'Cucina'),
      ];
      loro.entita = [
        PonteFinto.unaEntita('light.salotto', 'off', nome: 'Salotto'),
      ];

      archivio = ArchivioDelleCase(CassaforteInMemoria());
      await archivio.apri();
      await archivio.aggiungi(
        nome: 'Casa mia',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: mia.indirizzo,
      );
      await archivio.aggiungi(
        nome: 'Dai miei',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: loro.indirizzo,
      );
      collegamento = Collegamento(
        archivio: archivio,
        sonda: Sonda(bussa: (_) async => true),
      );
      await collegamento.apri();
      await _finoAllaPlancia(collegamento);
    });

    await tester.pumpWidget(
      AppDiCasa(collegamento: collegamento, plancia: _PlanciaFinta()),
    );
    await tester.pump();
    await tester.pump();
    /* L'ultima aggiunta e' quella attiva: chi abbina una casa ci vuole
     * entrare. Il nome sta in cima alla barra. */
    await apriLaBarra(tester);
    expect(nellaBarra('Dai miei'), findsOneWidget);

    /* L'elenco delle case sta dietro quel nome. Per etichetta e non per
     * icona: l'icona e' un dettaglio del vestito, l'etichetta e' quello che
     * legge chi usa l'app senza vederla. */
    await tester.tap(find.byTooltip(nomeDelleCase));
    await tester.pumpAndSettle();
    expect(find.text('Le tue case'), findsOneWidget, reason: 'il titolo');
    expect(find.text('Casa mia'), findsOneWidget);

    /* Il cambio vero — filo giu', filo su — vuole di nuovo il tempo vero. */
    await tester.runAsync(() async {
      await collegamento.cambiaCasa(archivio.tutte.first.id);
      await collegamento.serveLaCasa();
    });
    await tester.pump();

    expect(collegamento.casa!.nome, 'Casa mia');
    expect(collegamento.stato!['light.cucina'], isNotNull);
    expect(
      collegamento.stato!['light.salotto'],
      isNull,
      reason: 'la casa di prima non deve restare mescolata',
    );

    await tester.runAsync(() async {
      await collegamento.chiudi();
      await mia.spegni();
      await loro.spegni();
    });
  });

  testWidgets('una casa che non risponde lo dice invece di girare a vuoto', (
    tester,
  ) async {
    late Collegamento collegamento;

    await tester.runAsync(() async {
      final archivio = ArchivioDelleCase(CassaforteInMemoria());
      await archivio.apri();
      await archivio.aggiungi(
        nome: 'Casa',
        segno: 'x',
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: IndirizzoDelPonte.leggi('192.168.99.99')!,
      );
      collegamento = Collegamento(
        archivio: archivio,
        sonda: Sonda(
          bussa: (_) async => false,
          attesa: const Duration(milliseconds: 50),
        ),
      );
      await collegamento.apri();
      await _finoAllaPlancia(collegamento);
    });

    await tester.pumpWidget(
      AppDiCasa(collegamento: collegamento, plancia: _PlanciaFinta()),
    );
    await tester.pump();
    await tester.pump();

    expect(find.text('Non trovo la casa'), findsOneWidget);
    /* Non un «non ha funzionato» generico: questa casa si raggiunge solo dalla
     * sua rete perche' nel ponte non e' stato messo nessun centralino, e
     * glielo si dice — con scritto dove si mette. */
    expect(find.textContaining('solo dalla sua rete'), findsOneWidget);

    await tester.runAsync(() => collegamento.chiudi());
  });
}
