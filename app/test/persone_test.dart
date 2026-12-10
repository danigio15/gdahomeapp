/// Persone e permessi: l'elenco per ruolo, l'ospite col QR che scade, il
/// togliere e lo staccare. Col ponte finto, come le altre sezioni.
library;

import 'dart:ui' show AccessibilityFeatures;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/casa/le_persone.dart';
import 'package:gdahome/ponte/sonda.dart';
import 'package:gdahome/schermate/persone.dart';
import 'package:gdahome/vestito/tema.dart';

import 'ponte/ponte_finto.dart';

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

/// Un PNG di un punto bianco: quello che conta e' che arrivi un'immagine.
const _unPunto =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

void main() {
  group('quello che dice il ponte', () {
    test('le persone, gli inviti e gli utenti per l\'ospite', () {
      final casa = LeCasaPersone.da({
        'persone': [
          {
            'id': 'a',
            'nome': 'Telefono principale',
            'sistema': 'ios',
            'ruolo': 'amministratore',
            'utente': 'Casa',
            'vistoIl': 1000,
            'questo': true,
          },
          {
            'id': 'b',
            'nome': 'Tablet cucina',
            'sistema': 'android',
            'ruolo': 'famiglia',
          },
          {
            'id': 'c',
            'nome': 'Baby sitter',
            'sistema': 'android',
            'ruolo': 'ospite',
            'finoA': 5000,
            'ospite': {'invito': 'osp_1', 'nome': 'Baby sitter'},
          },
          {'id': 'd', 'nome': 'Vecchio', 'ruolo': 'senza-utente'},
          'non una persona',
        ],
        'inviti': [
          {
            'id': 'osp_1',
            'nome': 'Baby sitter',
            'natoIl': 1,
            'scadeIl': 5000,
            'permessi': {
              'antifurto': false,
              'serrature': true,
              'telecamere': false,
            },
            'utente': 'Ospite',
            'telefoni': 1,
          },
        ],
        'utenti': [
          {'id': 'u1', 'nome': 'Ospite'},
          {'id': '', 'nome': 'senza id'},
        ],
        'ore': [4, 24],
        'invitiAlMassimo': 3,
        'telefoniPerInvito': 2,
      });
      expect(casa.persone, hasLength(4));
      expect(casa.di(Ruolo.amministratore).single.questo, isTrue);
      expect(casa.di(Ruolo.ospite).single.invito, 'osp_1');
      expect(
        casa.di(Ruolo.ospite).single.finoA,
        DateTime.fromMillisecondsSinceEpoch(5000),
      );
      /* Un ruolo che l'app non conosce non e' un ruolo in piu'. */
      expect(casa.di(Ruolo.sconosciuto).single.id, 'd');
      expect(casa.inviti.single.permessi, {'serrature'});
      expect(casa.inviti.single.telefoni, 1);
      expect(casa.utenti, [(id: 'u1', nome: 'Ospite')]);
      expect(casa.ore, [4, 24]);
      expect(casa.invitiAlMassimo, 3);
      expect(casa.telefoniPerInvito, 2);
    });

    test('una risposta storta e\' una casa vuota, non un errore', () {
      final casa = LeCasaPersone.da('boh');
      expect(casa.persone, isEmpty);
      expect(casa.ore, [4, 24, 72, 168]);
    });

    test('le durate e le scadenze, dette', () {
      expect(durataDetta(4), '4 ore');
      expect(durataDetta(24), '1 giorno');
      expect(durataDetta(168), '7 giorni');
      final adesso = DateTime(2026, 12, 9, 10);
      expect(
        scadenzaDetta(DateTime(2026, 12, 9, 21, 5), adesso),
        'oggi alle 21:05',
      );
      expect(
        scadenzaDetta(DateTime(2026, 12, 10, 9), adesso),
        'domani alle 9:00',
      );
      expect(
        scadenzaDetta(DateTime(2026, 12, 16, 9), adesso),
        '16 dic alle 9:00',
      );
      expect(vistoDetto(DateTime(2026, 12, 9, 9, 59), adesso), 'adesso');
      expect(vistoDetto(DateTime(2026, 12, 9, 7), adesso), '3 h fa');
      expect(vistoDetto(DateTime(2026, 12, 8, 7), adesso), 'ieri');
    });
  });

  group('la schermata', () {
    late PonteFinto ponte;
    late Collegamento collegamento;

    setUp(() {
      TestWidgetsFlutterBinding.ensureInitialized();
      TestWidgetsFlutterBinding
              .instance
              .platformDispatcher
              .accessibilityFeaturesTestValue =
          const _SenzaMovimento();
    });

    tearDown(() {
      TestWidgetsFlutterBinding.instance.platformDispatcher
          .clearAccessibilityFeaturesTestValue();
    });

    Future<void> unaCasa(WidgetTester tester) async {
      await tester.runAsync(() async {
        ponte = await PonteFinto.alza();
        final archivio = ArchivioDelleCase(CassaforteInMemoria());
        await archivio.aggiungi(
          nome: 'Casa',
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
      });
      addTearDown(() async {
        await collegamento.chiudi();
        await ponte.spegni();
      });
      final adesso = DateTime.now().millisecondsSinceEpoch;
      ponte.persone['persone'] = <Map<String, dynamic>>[
        {
          'id': 'questo',
          'nome': 'Telefono principale',
          'sistema': 'ios',
          'ruolo': 'amministratore',
          'utente': 'Casa',
          'vistoIl': adesso,
          'questo': true,
        },
        {
          'id': 'tablet',
          'nome': 'Tablet cucina',
          'sistema': 'android',
          'ruolo': 'famiglia',
          'utente': 'Famiglia',
          'vistoIl': adesso - 3 * 3600000,
        },
      ];
      ponte.persone['utenti'] = <Map<String, dynamic>>[
        {'id': 'u_ospite', 'nome': 'Ospite'},
      ];
      ponte.qrDellInvito = _unPunto;
    }

    Future<void> respira(WidgetTester tester) async {
      for (var volta = 0; volta < 2; volta += 1) {
        await tester.runAsync(
          () => Future<void>.delayed(const Duration(milliseconds: 250)),
        );
        for (var giro = 0; giro < 8; giro += 1) {
          await tester.pump(const Duration(milliseconds: 50));
        }
      }
    }

    Future<void> apri(WidgetTester tester) async {
      tester.view.physicalSize = const Size(1200, 2600);
      tester.view.devicePixelRatio = 2;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        MaterialApp(
          theme: temaChiaro(),
          home: Scaffold(
            body: SchermataDellePersone(collegamento: collegamento),
          ),
        ),
      );
      await tester.pump();
      await respira(tester);
    }

    testWidgets('i telefoni per ruolo, e il proprio non si stacca', (
      tester,
    ) async {
      await unaCasa(tester);
      await apri(tester);
      expect(find.text('2 telefoni in casa'), findsOneWidget);
      expect(find.text('Amministratori'), findsOneWidget);
      expect(find.text('Famiglia'), findsOneWidget);
      expect(find.text('Questo telefono'), findsOneWidget);
      /* Un tasto «Stacca» solo: quello del tablet. */
      expect(find.byTooltip('Stacca'), findsOneWidget);

      await tester.tap(find.byTooltip('Stacca'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.text('Staccare «Tablet cucina»?'), findsOneWidget);
      await tester.tap(find.widgetWithText(FilledButton, 'Stacca'));
      await tester.pump();
      await respira(tester);
      expect(
        ponte.chieste.any(
          (uno) =>
              uno['type'] == 'ponte/persone/stacca' &&
              uno['dispositivo'] == 'tablet',
        ),
        isTrue,
      );
      expect(find.text('Tablet cucina'), findsNothing);
      expect(find.text('1 telefono in casa'), findsOneWidget);
    });

    testWidgets('con GdAHome Base anche l\'ospite prende un posto', (
      tester,
    ) async {
      await unaCasa(tester);
      ponte.postiMassimi = 2;
      await apri(tester);
      expect(find.text('2 di 2 telefoni'), findsOneWidget);
      expect(
        find.textContaining('anche gli ospiti ne prendono uno'),
        findsOneWidget,
      );
      final invita = tester.widget<FilledButton>(
        find.widgetWithText(FilledButton, 'Invita un ospite'),
      );
      expect(invita.onPressed, isNull);
    });

    testWidgets('un ospite: chi, per quanto, con che utente, cosa apre', (
      tester,
    ) async {
      await unaCasa(tester);
      await apri(tester);
      await tester.tap(find.text('Invita un ospite'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      /* Senza nome il QR non si fa. L'utente, che e' uno solo, e' gia'
       * scelto. */
      final crea = find.widgetWithText(FilledButton, 'Crea il QR');
      expect(tester.widget<FilledButton>(crea).onPressed, isNull);
      await tester.enterText(find.byType(TextField), 'Baby sitter');
      await tester.pump();
      await tester.tap(find.text('3 giorni'));
      await tester.pump();
      await tester.ensureVisible(find.text('Telecamere'));
      await tester.tap(find.text('Telecamere'));
      await tester.pump();
      await tester.ensureVisible(crea);
      await tester.tap(crea);
      await tester.pump();
      await respira(tester);

      final chiesta = ponte.chieste.lastWhere(
        (uno) => uno['type'] == 'ponte/persone/invita',
      );
      expect(chiesta['nome'], 'Baby sitter');
      expect(chiesta['ore'], 72);
      expect(chiesta['utente'], 'u_ospite');
      expect(chiesta['permessi'], {
        'antifurto': false,
        'serrature': false,
        'telecamere': true,
      });

      /* Il QR, grande, con quello che apre e dove si inquadra. */
      await tester.pump(const Duration(milliseconds: 400));
      expect(find.text('Invito per Baby sitter'), findsOneWidget);
      expect(find.byType(Image), findsOneWidget);
      await tester.tap(find.text('Fatto'));
      await tester.pump();
      await respira(tester);

      /* E fra gli inviti aperti, col suo tasto per toglierlo. */
      expect(find.text('Inviti aperti'), findsOneWidget);
      expect(find.text('Baby sitter'), findsOneWidget);
      await tester.tap(find.byTooltip('Togli l\'invito'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      await tester.tap(find.widgetWithText(FilledButton, 'Togli'));
      await tester.pump();
      await respira(tester);
      expect(ponte.chieste.last, containsPair('type', 'ponte/persone/elenco'));
      expect(
        ponte.chieste.any(
          (uno) =>
              uno['type'] == 'ponte/persone/togli-invito' &&
              uno['invito'] == 'osp_1',
        ),
        isTrue,
      );
      expect(find.text('Inviti aperti'), findsNothing);
    });

    testWidgets('senza utenti per l\'ospite si spiega come farne uno', (
      tester,
    ) async {
      await unaCasa(tester);
      ponte.persone['utenti'] = <Map<String, dynamic>>[];
      await apri(tester);
      await tester.tap(find.text('Invita un ospite'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));
      expect(
        find.textContaining('Serve un utente di Home Assistant'),
        findsOneWidget,
      );
      await tester.enterText(find.byType(TextField), 'Qualcuno');
      await tester.pump();
      final crea = find.widgetWithText(FilledButton, 'Crea il QR');
      expect(tester.widget<FilledButton>(crea).onPressed, isNull);
    });

    testWidgets('a chi non amministra il ponte dice no, e la pagina lo dice', (
      tester,
    ) async {
      await unaCasa(tester);
      ponte.amministra = false;
      await apri(tester);
      expect(
        find.text(
          'Solo chi amministra la casa può gestire persone e permessi.',
        ),
        findsOneWidget,
      );
    });
  });
}
