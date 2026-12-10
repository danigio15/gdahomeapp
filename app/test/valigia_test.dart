/// Backup e trasloco: la valigia fatta dalla casa, tenuta nel telefono, e
/// riaperta. Col ponte finto, come le altre sezioni.
library;

import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' show AccessibilityFeatures;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/casa/la_valigia.dart';
import 'package:gdahome/ponte/sonda.dart';
import 'package:gdahome/schermate/valigia.dart';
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

void main() {
  group('quello che si dice', () {
    test('il peso, il giorno e cosa c\'è dentro', () {
      expect(pesoDetto(800 * 1024), '800 KB');
      expect(pesoDetto((3.4 * 1024 * 1024).round()), '3,4 MB');
      expect(giornoDetto(DateTime(2026, 12, 9, 18, 5)), '9 dic 2026, 18:05');
      final dentro = DentroLaValigia.da({
        'fattaIl': 1,
        'file': ['plancia.json', 'automazioni.json', 'clima-storico.json'],
        'plance': 2,
        'foto': 1,
      });
      expect(cosaCeDetto(dentro), '2 plance · automazioni · storici · 1 foto');
      expect(cosaCeDetto(DentroLaValigia.da({'plance': 1})), '1 plancia');
    });
  });

  group('la schermata', () {
    late PonteFinto ponte;
    late Collegamento collegamento;
    late Directory cartella;
    late ValigieDelTelefono valigie;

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
        cartella = await Directory.systemTemp.createTemp('valigie-');
      });
      valigie = ValigieDelTelefono(cartella: () async => cartella);
      addTearDown(() async {
        await collegamento.chiudi();
        await ponte.spegni();
        await cartella.delete(recursive: true);
      });
    }

    Future<void> respira(WidgetTester tester) async {
      for (var volta = 0; volta < 6; volta += 1) {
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
            body: SchermataDellaValigia(
              collegamento: collegamento,
              valigie: valigie,
            ),
          ),
        ),
      );
      await respira(tester);
    }

    testWidgets('fare il backup: la parola due volte, e arriva nel telefono', (
      tester,
    ) async {
      await unaCasa(tester);
      await apri(tester);
      expect(find.textContaining('Ancora nessuno'), findsOneWidget);

      await tester.tap(find.text('Fai il backup'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));
      final chiudi = find.widgetWithText(FilledButton, 'Chiudi e salva');
      final campi = find.byType(TextField);
      /* Corta, o diversa: non si fa. */
      await tester.enterText(campi.at(0), 'corta');
      await tester.enterText(campi.at(1), 'corta');
      await tester.pump();
      expect(tester.widget<FilledButton>(chiudi).onPressed, isNull);
      await tester.enterText(campi.at(0), 'una parola giusta');
      await tester.enterText(campi.at(1), 'una parola diversa');
      await tester.pump();
      expect(find.text('Le due parole non sono uguali'), findsOneWidget);
      expect(tester.widget<FilledButton>(chiudi).onPressed, isNull);
      await tester.enterText(campi.at(1), 'una parola giusta');
      await tester.pump();
      await tester.tap(find.text('Con le foto'));
      await tester.pump();
      await tester.ensureVisible(chiudi);
      await tester.tap(chiudi);
      await respira(tester);

      final fatta = ponte.chieste.firstWhere(
        (uno) => uno['type'] == 'ponte/valigia/fai',
      );
      expect(fatta['parola'], 'una parola giusta');
      expect(fatta['foto'], isFalse);
      /* Tre pezzi, chiesti uno per uno. */
      expect(
        ponte.chieste.where((uno) => uno['type'] == 'ponte/valigia/pezzo'),
        hasLength(3),
      );
      expect(find.text('Backup salvato in questo telefono.'), findsOneWidget);
      expect(
        find.textContaining('2 plance · automazioni · storici · 3 foto'),
        findsOne,
      );

      /* Ed e' quella, byte per byte. */
      final tenute = await tester.runAsync(valigie.elenco);
      expect(tenute, hasLength(1));
      final byte = await tester.runAsync(
        () => valigie.leggi(tenute!.single.id),
      );
      expect(byte, ponte.valigiaFinta);
    });

    testWidgets('aprirla: la parola, cosa c\'è dentro, e la casa riparte', (
      tester,
    ) async {
      await unaCasa(tester);
      await tester.runAsync(
        () => valigie.tieni(
          ValigiaFatta(
            dentro: DentroLaValigia.da(ponte.dentroLaValigia),
            byte: Uint8List.fromList(ponte.valigiaFinta),
          ),
        ),
      );
      await apri(tester);
      expect(find.text('Apri qui'), findsOneWidget);
      await tester.tap(find.text('Apri qui'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      await tester.enterText(find.byType(TextField), 'non è lei');
      await tester.pump();
      await tester.tap(find.widgetWithText(FilledButton, 'Continua'));
      await respira(tester);
      expect(find.text('La parola non è quella giusta.'), findsOneWidget);
      /* E' andata alla casa intera, a pezzi. */
      expect(ponte.valigiaArrivata, ponte.valigiaFinta);

      await tester.enterText(find.byType(TextField), 'una parola giusta');
      await tester.pump();
      await tester.tap(find.widgetWithText(FilledButton, 'Continua'));
      await respira(tester);
      expect(find.text('Dentro c\'è'), findsOneWidget);
      expect(ponte.valigiaAperta, isFalse);

      await tester.tap(find.widgetWithText(FilledButton, 'Apri qui'));
      await respira(tester);
      expect(ponte.valigiaAperta, isTrue);
      expect(find.textContaining('GdAHome si sta riavviando'), findsOneWidget);
    });

    testWidgets('eliminarla dal telefono', (tester) async {
      await unaCasa(tester);
      await tester.runAsync(
        () => valigie.tieni(
          ValigiaFatta(
            dentro: DentroLaValigia.da(ponte.dentroLaValigia),
            byte: Uint8List.fromList(ponte.valigiaFinta),
          ),
        ),
      );
      await apri(tester);
      await tester.tap(find.byTooltip('Elimina il backup'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      await tester.tap(find.widgetWithText(FilledButton, 'Elimina'));
      await respira(tester);
      expect(find.textContaining('Ancora nessuno'), findsOneWidget);
      expect(await tester.runAsync(valigie.elenco), isEmpty);
    });

    testWidgets('a chi non amministra il ponte dice no', (tester) async {
      await unaCasa(tester);
      ponte.amministra = false;
      await apri(tester);
      await tester.tap(find.text('Fai il backup'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));
      final campi = find.byType(TextField);
      await tester.enterText(campi.at(0), 'una parola giusta');
      await tester.enterText(campi.at(1), 'una parola giusta');
      await tester.pump();
      final chiudi = find.widgetWithText(FilledButton, 'Chiudi e salva');
      await tester.ensureVisible(chiudi);
      await tester.tap(chiudi);
      await respira(tester);
      expect(
        find.text('Solo chi amministra la casa può fare e aprire i backup.'),
        findsOneWidget,
      );
    });
  });
}
