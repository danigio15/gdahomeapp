/// Le fotografie di «Backup e trasloco»: la pagina con due backup nel
/// telefono, il foglio per farne uno e quello per aprirlo.
///
/// Come le altre in `test/foto/`, non e' una prova: si lancia a mano.
///
/// ```sh
/// cd app && flutter test --update-goldens test/foto/valigia_foto.dart
/// ```
///
/// Le fotografie finiscono in `collaudo/foto/valigia/`, che la repository
/// non tiene. La schermata e' quella **vera**, col ponte finto del collaudo.
library;

import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' show AccessibilityFeatures;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show FontLoader;
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/casa/la_valigia.dart';
import 'package:gdahome/ponte/sonda.dart';
import 'package:gdahome/schermate/valigia.dart';
import 'package:gdahome/vestito/markdown.dart' show aSpaziaturaFissa;
import 'package:gdahome/vestito/quanto_e_largo.dart';
import 'package:gdahome/vestito/tema.dart';

import '../ponte/ponte_finto.dart';

/// Un telefono che ha chiesto meno movimento: il fondo dell'app respira per
/// sempre, e aspettare che tutto si fermi non finirebbe mai.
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

/// I caratteri veri dell'app, caricati dal disco.
///
/// Senza questo la fotografia esce con un carattere di riserva, e guardare una
/// fotografia per dire se un testo si legge con un carattere che non e' quello
/// non serve a niente.
Future<void> _iCaratteri() async {
  final famiglie = {
    'Inter': ['400', '500', '600', '700', '800', '900'],
    'Oswald': ['200', '400', '700'],
  };
  for (final famiglia in famiglie.entries) {
    final carica = FontLoader(famiglia.key);
    for (final peso in famiglia.value) {
      final file = File('assets/carattere/${famiglia.key}-$peso.ttf');
      carica.addFont(
        file.readAsBytes().then((byte) => byte.buffer.asByteData()),
      );
    }
    await carica.load();
  }
  await _laSpaziaturaFissa();
  await _leIcone();
}

/// Le icone di Material, caricate dalla cartella dell'SDK.
///
/// Anche queste `flutter_tester` non le ha: senza, ogni icona esce come un
/// quadratino vuoto — e una fotografia con dei quadratini al posto delle
/// icone racconta un'app che non c'e'. Il file sta dentro Flutter, e dov'e'
/// Flutter lo dice `FLUTTER_ROOT`, che il comando delle prove mette.
Future<void> _leIcone() async {
  final radice = Platform.environment['FLUTTER_ROOT'];
  if (radice == null || radice.isEmpty) return;
  final file = File(
    '$radice/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf',
  );
  if (!file.existsSync()) return;
  await (FontLoader('MaterialIcons')
        ..addFont(file.readAsBytes().then((byte) => byte.buffer.asByteData())))
      .load();
}

/// Un carattere a spaziatura fissa, per il `codice` dentro le note.
///
/// `flutter_tester` non ha **nessun** carattere di sistema: «monospace», che
/// su un telefono e in un browser si risolve da se', qui non si risolve, e il
/// codice esce a quadratini vuoti. Una fotografia con dei quadratini al posto
/// di `1.4.32.8` non dice quello che si vede davvero, dice il contrario.
/// Percio' il banco ne presta uno del sistema; se non ne trova, presta
/// l'Inter, che almeno si legge.
Future<void> _laSpaziaturaFissa() async {
  const dove = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf',
    '/System/Library/Fonts/Menlo.ttc',
  ];
  final quale = dove
      .map(File.new)
      .firstWhere(
        (uno) => uno.existsSync(),
        orElse: () => File('assets/carattere/Inter-400.ttf'),
      );
  for (final nome in ['monospace', ...aSpaziaturaFissa]) {
    await (FontLoader(nome)..addFont(
          quale.readAsBytes().then((byte) => byte.buffer.asByteData()),
        ))
        .load();
  }
}

void main() {
  late PonteFinto ponte;
  late Collegamento collegamento;
  late Directory cartella;
  late ValigieDelTelefono valigie;

  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await _iCaratteri();
  });

  setUp(() {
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
    ponte.valigiaFinta = List<int>.generate(2400000, (i) => (i * 31) % 256);
    ponte.pezzoFinto = 600000;
    await tester.runAsync(() async {
      await valigie.tieni(
        ValigiaFatta(
          dentro: DentroLaValigia.da(ponte.dentroLaValigia),
          byte: Uint8List(1258291),
        ),
      );
      await valigie.tieni(
        ValigiaFatta(
          dentro: DentroLaValigia.da({
            ...ponte.dentroLaValigia,
            'fattaIl': DateTime(2026, 11, 2, 9, 12).millisecondsSinceEpoch,
            'casa': 'Casa al mare',
            'plance': 1,
            'foto': 0,
            'file': ['plancia.json', 'energia-di-casa.json'],
          }),
          byte: Uint8List(612000),
        ),
      );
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

  Widget laSchermata({required bool scuro}) => MaterialApp(
    debugShowCheckedModeBanner: false,
    theme: scuro ? temaScuro() : temaChiaro(),
    home: Scaffold(
      appBar: AppBar(title: const Text('Backup e trasloco')),
      body: QuantoCiSta(
        child: SchermataDellaValigia(
          collegamento: collegamento,
          valigie: valigie,
        ),
      ),
    ),
  );

  Future<void> apri(
    WidgetTester tester, {
    required bool scuro,
    Size quanto = const Size(412, 1100),
  }) async {
    tester.view.physicalSize = quanto * 2;
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await unaCasa(tester);
    await tester.pumpWidget(laSchermata(scuro: scuro));
    await respira(tester);
  }

  Future<void> scatta(String nome) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('../../../collaudo/foto/valigia/$nome.png'),
  );

  testWidgets('la pagina, chiara', (tester) async {
    await apri(tester, scuro: false);
    await scatta('pagina-chiara');
  });

  testWidgets('la pagina, scura', (tester) async {
    await apri(tester, scuro: true);
    await scatta('pagina-scura');
  });

  testWidgets('fare il backup', (tester) async {
    await apri(tester, scuro: false, quanto: const Size(412, 915));
    await tester.tap(find.text('Fai il backup'));
    await respira(tester);
    final campi = find.byType(TextField);
    await tester.enterText(campi.at(0), 'una parola giusta');
    await tester.enterText(campi.at(1), 'una parola giusta');
    await respira(tester);
    await scatta('fai');
  });

  testWidgets('aprire il backup, dopo la parola', (tester) async {
    await apri(tester, scuro: false, quanto: const Size(412, 915));
    await tester.tap(find.text('Apri qui').first);
    await respira(tester);
    await tester.enterText(find.byType(TextField), 'una parola giusta');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Continua'));
    await respira(tester);
    await respira(tester);
    await scatta('apri');
  });

  testWidgets('aperto', (tester) async {
    await apri(tester, scuro: false, quanto: const Size(412, 915));
    await tester.tap(find.text('Apri qui').first);
    await respira(tester);
    await tester.enterText(find.byType(TextField), 'una parola giusta');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Continua'));
    await respira(tester);
    await respira(tester);
    await respira(tester);
    await respira(tester);
    await tester.tap(find.widgetWithText(FilledButton, 'Apri qui'));
    await respira(tester);
    await scatta('aperto');
  });
}
