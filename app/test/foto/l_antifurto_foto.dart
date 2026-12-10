/// Le fotografie della pagina «Antifurto» (`schermate/l_antifurto.dart`):
/// spento coi modi, inserito notte con l'ultima volta della casa, e scattato.
///
/// Non e' una prova: e' un attrezzo per **guardare**. Si lancia a mano:
///
/// ```sh
/// cd app && GDAHOME_FOTO=/tmp/foto flutter test --update-goldens test/foto/l_antifurto_foto.dart
/// ```
library;

import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show FontLoader;
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/entita.dart';
import 'package:gdahome/schermate/l_antifurto.dart';
import 'package:gdahome/vestito/sfondo.dart';
import 'package:gdahome/vestito/tema.dart';

final _cartella =
    Platform.environment['GDAHOME_FOTO'] ?? '/home/user/render/gdahome-app';

Future<void> _iCaratteri() async {
  const famiglie = {
    'Inter': ['400', '500', '600', '700', '800', '900'],
    'Oswald': ['200', '400', '700'],
  };
  for (final famiglia in famiglie.entries) {
    final carica = FontLoader(famiglia.key);
    for (final peso in famiglia.value) {
      final file = File('assets/carattere/${famiglia.key}-$peso.ttf');
      if (!file.existsSync()) continue;
      carica.addFont(
        file.readAsBytes().then((byte) => byte.buffer.asByteData()),
      );
    }
    await carica.load();
  }
  final radice = Platform.environment['FLUTTER_ROOT'] ?? '/opt/sdk/flutter';
  final icone = File(
    '$radice/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf',
  );
  if (icone.existsSync()) {
    await (FontLoader('MaterialIcons')..addFont(
          icone.readAsBytes().then((byte) => byte.buffer.asByteData()),
        ))
        .load();
  }
}

Widget _app(Widget pagina, {required bool scuro}) => MaterialApp(
  debugShowCheckedModeBanner: false,
  theme: temaChiaro(),
  darkTheme: temaScuro(),
  themeMode: scuro ? ThemeMode.dark : ThemeMode.light,
  locale: const Locale('it'),
  supportedLocales: const [Locale('it'), Locale('en')],
  localizationsDelegates: const [
    GlobalMaterialLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
    GlobalCupertinoLocalizations.delegate,
  ],
  builder: (context, schermata) =>
      SfondoVivo(child: schermata ?? const SizedBox.shrink()),
  /* Una pagina sotto, come nell'app: la freccia per tornare c'e'. */
  home: const Scaffold(),
  onGenerateRoute: (_) => MaterialPageRoute<void>(builder: (_) => pagina),
  initialRoute: '/notifica',
);

class _Casa implements LaCasaDellAntifurto {
  _Casa(this.tutte, {this.ultima});
  final List<Entita> tutte;
  final Object? ultima;

  @override
  List<Entita>? entita() => tutte;

  @override
  Stream<void> get cambiamenti => const Stream.empty();

  @override
  Future<void> comanda(String s, String id, Map<String, dynamic>? d) async {}

  @override
  Future<Object?> lUltimaVolta() async => ultima;
}

final _adesso = DateTime(2026, 12, 8, 23, 30);

Entita _centrale(
  String stato, {
  String nome = 'Antifurto di casa',
  String id = 'alarm_control_panel.casa',
  String? codice,
}) => Entita(
  id: id,
  stato: stato,
  cambiataIl: DateTime(2026, 12, 8, 23, 12),
  attributi: {
    'friendly_name': nome,
    'supported_features': 1 | 2 | 4 | 32,
    'code_format': ?codice,
  },
);

void main() {
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await _iCaratteri();
  });

  final casi = <(String, _Casa)>[
    ('spento', _Casa([_centrale('disarmed', codice: 'number')])),
    (
      'notte',
      _Casa(
        [_centrale('armed_night')],
        ultima: {
          'ultimo': {
            'modo': 'notte',
            'alle': DateTime(2026, 12, 8, 23, 12).millisecondsSinceEpoch,
            'fatto': {'luci': 6, 'tapparelle': 4, 'clima': 1},
            'errori': 0,
          },
        },
      ),
    ),
    (
      'scattato',
      _Casa([
        _centrale('triggered'),
        _centrale('disarmed', nome: 'Garage', id: 'alarm_control_panel.garage'),
      ]),
    ),
  ];
  for (final (nome, casa) in casi) {
    for (final scuro in const [false, true]) {
      final tinta = scuro ? 'scuro' : 'chiaro';
      testWidgets('antifurto $nome, $tinta', (tester) async {
        tester.view.physicalSize = const Size(390, 844) * 3;
        tester.view.devicePixelRatio = 3;
        addTearDown(tester.view.reset);
        await tester.pumpWidget(
          _app(
            SchermataDellAntifurto(casa: casa, adesso: _adesso),
            scuro: scuro,
          ),
        );
        await tester.pumpAndSettle();
        await expectLater(
          find.byType(MaterialApp),
          matchesGoldenFile('$_cartella/antifurto-$nome-$tinta.png'),
        );
      });
    }
  }
}
