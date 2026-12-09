/// Le fotografie di «Persone e permessi»: l'elenco per ruolo, il modulo
/// dell'invito e il QR dell'ospite.
///
/// Come le altre in `test/foto/`, non e' una prova: si lancia a mano.
///
/// ```sh
/// cd app && flutter test --update-goldens test/foto/persone_foto.dart
/// ```
///
/// Le fotografie finiscono in `collaudo/foto/persone/`, che la repository
/// non tiene. La schermata e' quella **vera**, col ponte finto del collaudo.
/// Il QR e' uno vero fatto dal ponte (`qrInPng`) per un codice finto e un
/// indirizzo di prova (192.0.2.x, quelli che non esistono).
library;

import 'dart:io';
import 'dart:ui' show AccessibilityFeatures;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show FontLoader;
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/ponte/sonda.dart';
import 'package:gdahome/schermate/persone.dart';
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

const _ilQr =
    'iVBORw0KGgoAAAANSUhEUgAAAUgAAAFICAAAAAAXfzjvAAADX0lEQVR42u3bQZIiMQwEQP'
    '7/6d37RmzgUskNE5N1g2FMO30RavXrj6zkhQAkSJACEiRIkAISJEgBCRIkSAEJEiRIAQkS'
    'pIAECRKkgAQJEqSA/DGQr2HerZe+/279f99P15vuByRIkCBBggQJEmS28dPP/+/1FD69nu'
    '39gAQJEiRIkCBBgpxBvoNoIeNC+KHrAQkSJEiQIEGCBPkZyLTxevsgQYIECRIkSJAgQX43'
    'ZDsIsDUYABIkSJAgQYIECfKzkNPPt0Bp47eFAQkSJEiQIEGCBLkDOX3A51tfT/cDEiRIkC'
    'BBggQJ8gyyTTpQmg6ipgX9tX2CBAkSJEiQIEGCXG3sboGcrpteR3o9IEGCBAkSJEiQILOC'
    'PL3hHjdGywHQFnYKCBIkSJAgQYIECbJr2I4L2e0b9YcDqFs/QECCBAkSJEiQIEFmG50W8G'
    '1BnjaOtxrFIEGCBAkSJEiQILvG7q1G6XYhnV5PCwsSJEiQIEGCBAmya/RON9p+TztAmr4P'
    'EiRIkCBBggQJcjfbYKcHlD4YtT0oABIkSJAgQYIECbK70LQh/G6d9PV2gxokSJAgQYIECR'
    'LkXch2Y9N1x4Oh4b5AggQJEiRIkCBBzhq70wGArQZxegCnSYFBggQJEiRIkCBBZpCncO1G'
    'bq0/fVAJJEiQIEGCBAkS5E5j93ZjdbqRFKI9AJAgQYIECRIkSJBdQb51Y39aqLeN5XTwFS'
    'RIkCBBggQJEuSsIE8L3q0Cfqvg3zoAkCBBggQJEiRIkF3Bml74dmP40+uDBAkSJEiQIEGC'
    'PFtw+wZ+Wkhff/Do9qApSJAgQYIECRLkL4OcNkZPb/jXg54PPeAEEiRIkCBBggQJ8gyyTV'
    'pYpxtrH6hq/w4SJEiQIEGCBAkyK5jTwdO2obr1g6D9AQESJEiQIEGCBAkyg0xBpoX56QFO'
    'C/v0AEGCBAkSJEiQIEHuQG4XztPG7FPQIEGCBAkSJEiQIL8TMr4RX4JvDxiABAkSJEiQIE'
    'GCfBZyOiCQfm86mHAKDBIkSJAgQYIECfLZAYG0UG8PZAp4vbELEiRIkCBBggT5SyDTnP7/'
    '9Hu2YLdAQYIECRIkSJAgQcokIEGCBCkgQYIEKSBBghSQIEGCFJAgQYIUkCBBCkiQIEEKSJ'
    'AgQQrIr8lf81ywEpuJeC4AAAAASUVORK5CYII=';

void main() {
  late PonteFinto ponte;
  late Collegamento collegamento;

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
    });
    addTearDown(() async {
      await collegamento.chiudi();
      await ponte.spegni();
    });
    final ora = DateTime.now();
    int fra(Duration quanto) => ora.add(quanto).millisecondsSinceEpoch;
    final domani = DateTime(ora.year, ora.month, ora.day + 1, 20);
    ponte.persone['persone'] = <Map<String, dynamic>>[
      {
        'id': 'a1',
        'nome': 'Telefono principale',
        'sistema': 'ios',
        'ruolo': 'amministratore',
        'utente': 'Casa',
        'vistoIl': fra(Duration.zero),
        'questo': true,
      },
      {
        'id': 'a2',
        'nome': 'iPad salotto',
        'sistema': 'ios',
        'ruolo': 'amministratore',
        'utente': 'Casa',
        'vistoIl': fra(const Duration(minutes: -25)),
      },
      {
        'id': 'f1',
        'nome': 'Telefono famiglia',
        'sistema': 'android',
        'ruolo': 'famiglia',
        'utente': 'Famiglia',
        'vistoIl': fra(const Duration(hours: -3)),
      },
      {
        'id': 'f2',
        'nome': 'Tablet cucina',
        'sistema': 'android',
        'ruolo': 'famiglia',
        'utente': 'Famiglia',
        'vistoIl': fra(const Duration(hours: -30)),
      },
      {
        'id': 'o1',
        'nome': 'Baby sitter',
        'sistema': 'android',
        'ruolo': 'ospite',
        'utente': 'Ospite',
        'finoA': domani.millisecondsSinceEpoch,
        'ospite': {'invito': 'osp_1'},
      },
    ];
    ponte.persone['inviti'] = <Map<String, dynamic>>[
      {
        'id': 'osp_2',
        'nome': 'Idraulico',
        'natoIl': fra(Duration.zero),
        'scadeIl': fra(const Duration(hours: 4)),
        'permessi': {
          'antifurto': false,
          'serrature': false,
          'telecamere': false,
        },
        'utente': 'Ospite',
        'telefoni': 0,
      },
      {
        'id': 'osp_1',
        'nome': 'Baby sitter',
        'natoIl': fra(const Duration(hours: -2)),
        'scadeIl': domani.millisecondsSinceEpoch,
        'permessi': {'antifurto': true, 'serrature': true, 'telecamere': false},
        'utente': 'Ospite',
        'telefoni': 1,
      },
    ];
    ponte.persone['utenti'] = <Map<String, dynamic>>[
      {'id': 'u_ospite', 'nome': 'Ospite'},
      {'id': 'u_famiglia', 'nome': 'Famiglia'},
    ];
    ponte.qrDellInvito = _ilQr;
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

  Widget laSchermata({required bool scuro}) => MaterialApp(
    debugShowCheckedModeBanner: false,
    theme: scuro ? temaScuro() : temaChiaro(),
    home: Scaffold(
      appBar: AppBar(title: const Text('Persone e permessi')),
      body: QuantoCiSta(
        child: SchermataDellePersone(collegamento: collegamento),
      ),
    ),
  );

  Future<void> apri(
    WidgetTester tester, {
    required bool scuro,
    Size quanto = const Size(412, 1240),
  }) async {
    tester.view.physicalSize = quanto * 2;
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await unaCasa(tester);
    await tester.pumpWidget(laSchermata(scuro: scuro));
    await tester.pump();
    await respira(tester);
  }

  Future<void> scatta(String nome) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('../../../collaudo/foto/persone/$nome.png'),
  );

  testWidgets('l\'elenco, chiaro', (tester) async {
    await apri(tester, scuro: false);
    await scatta('elenco-chiaro');
  });

  testWidgets('l\'elenco, scuro', (tester) async {
    await apri(tester, scuro: true);
    await scatta('elenco-scuro');
  });

  testWidgets('il modulo dell\'invito', (tester) async {
    await apri(tester, scuro: false, quanto: const Size(412, 915));
    ponte.persone['inviti'] = <Map<String, dynamic>>[];
    await tester.tap(find.text('Invita un ospite'));
    await respira(tester);
    await tester.enterText(find.byType(TextField), 'Nonna');
    await tester.tap(find.text('3 giorni'));
    await tester.tap(find.text('Ospite').last);
    await tester.pump();
    await tester.ensureVisible(find.text('Serrature').last);
    await tester.tap(find.text('Serrature').last);
    await respira(tester);
    await scatta('invito-modulo');
  });

  testWidgets('il QR dell\'ospite', (tester) async {
    await apri(tester, scuro: false, quanto: const Size(412, 915));
    ponte.persone['inviti'] = <Map<String, dynamic>>[];
    await tester.tap(find.text('Invita un ospite'));
    await respira(tester);
    await tester.enterText(find.byType(TextField), 'Nonna');
    await tester.tap(find.text('3 giorni'));
    await tester.tap(find.text('Ospite').last);
    await tester.pump();
    await tester.ensureVisible(find.text('Serrature').last);
    await tester.tap(find.text('Serrature').last);
    await tester.pump();
    final crea = find.widgetWithText(FilledButton, 'Crea il QR');
    await tester.ensureVisible(crea);
    await tester.tap(crea);
    await tester.pump();
    await respira(tester);
    await respira(tester);
    await scatta('invito-qr');
  });
}
