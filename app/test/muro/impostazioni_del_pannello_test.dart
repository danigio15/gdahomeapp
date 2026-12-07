/// «Impostazioni pannello», nel menu del pannello a muro: tutte le
/// impostazioni del pannello in una pagina sola. Wi-Fi, schermo, suono, l'ora
/// come la sa il pannello, e le altre pagine delle Impostazioni di Android.
/// Dal campo: «l'orario va rimesso e serve Android», «deve stare tutto li'
/// dentro».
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
  final aperte = <Object?>[];

  setUp(() {
    aperte.clear();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(const MethodChannel('gdahome/pannello'), (
          chiamata,
        ) async {
          if (chiamata.method == 'stato') {
            return <String, Object?>{
              'modello': 'NSPanel Pro 86',
              'produttore': 'SONOFF',
              // 08:21 del 7 dicembre 2026, a Roma.
              'ora': 1796628060000,
              'scarto': 3600000,
              'fuso': 'Europe/Rome',
              'oraAutomatica': false,
              'pagine': ['tutte', 'wifi', 'dataOra', 'info'],
            };
          }
          if (chiamata.method == 'apriImpostazioni') {
            aperte.add(chiamata.arguments);
            return true;
          }
          return true;
        });
  });

  Future<void> laPagina(WidgetTester tester) async {
    tester.view.physicalSize = const Size(1280, 4000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SchermataDelPannello(
            collegamento: Collegamento(
              archivio: ArchivioDelleCase(CassaforteInMemoria()),
            ),
            parte: Sezione.impostazioniDelPannello,
            visibile: true,
          ),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 300));
  }

  testWidgets('l\'ora del pannello, col fuso, e il consiglio di quella '
      'automatica', (tester) async {
    await laPagina(tester);
    expect(find.text('08:21'), findsOneWidget);
    expect(find.textContaining('Europe/Rome (GMT+1)'), findsOneWidget);
    expect(find.textContaining('ora messa a mano'), findsOneWidget);
    expect(find.textContaining('Data e ora automatiche'), findsOneWidget);
  });

  testWidgets('«Cambia data, ora e fuso» apre la pagina di Android', (
    tester,
  ) async {
    await laPagina(tester);
    await tester.tap(find.byKey(const Key('pannello-cambia-ora')));
    await tester.pump();
    expect(aperte, ['dataOra']);
  });

  testWidgets('Wi-Fi, schermo e suono stanno qui dentro, ognuno col tasto '
      'verso la sua pagina di Android', (tester) async {
    await laPagina(tester);
    expect(find.byKey(const Key('pannello-wifi')), findsOneWidget);
    expect(find.byKey(const Key('pannello-luminosita')), findsOneWidget);
    expect(find.byKey(const Key('pannello-volume')), findsOneWidget);
    for (final pagina in ['wifi', 'schermo', 'suono']) {
      await tester.tap(find.byKey(Key('pannello-android-$pagina')));
      await tester.pump();
    }
    expect(aperte, ['wifi', 'schermo', 'suono']);
    /* Nell'elenco di Android non tornano due volte. */
    for (final doppia in ['wifi', 'schermo', 'suono', 'dataOra']) {
      expect(find.byKey(Key('android-$doppia')), findsNothing);
    }
  });

  testWidgets('ogni voce apre la sua pagina; quelle che il pannello non ha '
      'restano spente', (tester) async {
    await laPagina(tester);
    await tester.tap(find.byKey(const Key('android-tutte')));
    await tester.pump();
    await tester.tap(find.byKey(const Key('android-info')));
    await tester.pump();
    expect(aperte, ['tutte', 'info']);

    final bluetooth = find.byKey(const Key('android-bluetooth'));
    expect(tester.widget<ListTile>(bluetooth).enabled, isFalse);
    await tester.tap(bluetooth, warnIfMissed: false);
    await tester.pump();
    expect(aperte, ['tutte', 'info']);
  });
}
