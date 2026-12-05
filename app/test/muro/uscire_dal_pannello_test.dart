/// «C'e' un modo per uscire da GdA dall'app? Perche' da pannello non me lo fa
/// fare.» Lo Shelly chiude l'ADB di rete quando si riaccende, e l'add-on non
/// arriva piu' al pannello: dal menu del pannello, Informazioni, si apre il
/// software del produttore, e da li' si riaccende l'ADB.
library;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/schermate/il_pannello.dart';
import 'package:gdahome/schermate/menu.dart';

void main() {
  final chiamate = <String>[];
  var produttore = 'com.shelly.launcher';

  setUp(() {
    chiamate.clear();
    produttore = 'com.shelly.launcher';
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(const MethodChannel('gdahome/pannello'), (
          chiamata,
        ) async {
          chiamate.add(chiamata.method);
          if (chiamata.method == 'stato') {
            return <String, Object?>{
              'modello': 'Wall Display X2',
              'produttore': 'Shelly',
            };
          }
          if (chiamata.method == 'apriProduttore') return produttore;
          return true;
        });
  });

  Future<void> laPagina(WidgetTester tester) async {
    tester.view.physicalSize = const Size(1280, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SchermataDelPannello(
            collegamento: Collegamento(
              archivio: ArchivioDelleCase(CassaforteInMemoria()),
            ),
            parte: Sezione.ilPannello,
            visibile: true,
          ),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 300));
  }

  testWidgets(
    'dice come riaccendere l\'ADB, e apre il software del produttore solo con il si\'',
    (tester) async {
      await laPagina(tester);
      final tasto = find.byKey(const Key('pannello-produttore'));
      await tester.ensureVisible(tasto);
      await tester.tap(tasto);
      await tester.pumpAndSettle();
      expect(find.text('Aprire il software del produttore?'), findsOneWidget);
      expect(find.textContaining('H F H H F F F F'), findsOneWidget);
      expect(
        find.textContaining('«Rimetti il software del produttore»'),
        findsOneWidget,
      );

      await tester.tap(find.text('Annulla'));
      await tester.pumpAndSettle();
      expect(chiamate, isNot(contains('apriProduttore')));

      await tester.tap(tasto);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Apri'));
      await tester.pumpAndSettle();
      expect(chiamate, contains('apriProduttore'));
    },
  );

  testWidgets(
    'senza il software del produttore lo dice, e non apre le Impostazioni',
    (tester) async {
      produttore = '';
      await laPagina(tester);
      final tasto = find.byKey(const Key('pannello-produttore'));
      await tester.ensureVisible(tasto);
      await tester.tap(tasto);
      await tester.pumpAndSettle();
      expect(find.textContaining('Fra tre minuti GdAHome'), findsOneWidget);
      await tester.tap(find.text('Apri'));
      await tester.pumpAndSettle();
      expect(chiamate, contains('apriProduttore'));
      expect(
        find.text('Su questo pannello non trovo il software del produttore.'),
        findsOneWidget,
      );
    },
  );
}
