/// Le fotografie della pagina «Widget del telefono»: la voce nel menu, la
/// pagina coi quattro tasti, e la scheda che cambia un tasto.
///
/// Non e' una prova: e' un attrezzo per **guardare**, come `menu_foto.dart`.
/// Si lancia a mano:
///
/// ```sh
/// cd app && flutter test --update-goldens test/foto/widget_del_telefono_foto.dart
/// ```
///
/// Le fotografie finiscono in `collaudo/foto/widget/`, che la repository non
/// tiene. La casa e' finta: nomi qualunque, nessuna casa vera.
library;

import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show FontLoader;
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/auto/i_comandi.dart';
import 'package:gdahome/auto/la_foto.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/casa/entita.dart';
import 'package:gdahome/schermate/barra.dart';
import 'package:gdahome/schermate/comandi_in_auto.dart';
import 'package:gdahome/schermate/da_parte.dart';
import 'package:gdahome/schermate/menu.dart';
import 'package:gdahome/schermate/navigatore_qui/qui.dart';
import 'package:gdahome/vestito/sfondo.dart';
import 'package:gdahome/vestito/tema.dart';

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
  final radice = Platform.environment['FLUTTER_ROOT'];
  if (radice == null || radice.isEmpty) return;
  final icone = File(
    '$radice/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf',
  );
  if (!icone.existsSync()) return;
  await (FontLoader(
    'MaterialIcons',
  )..addFont(icone.readAsBytes().then((b) => b.buffer.asByteData()))).load();
}

ComandoRapido _comando(
  String nome,
  String entita,
  String servizio,
  GenereDelComando genere, {
  bool conferma = false,
  String provenienza = 'Azione rapida',
}) => ComandoRapido(
  id: 'c|$entita|$servizio',
  nome: nome,
  genere: genere,
  conferma: conferma,
  provenienza: provenienza,
  ricetta: RicettaDellAzione(
    id: 'c|$entita|$servizio',
    dominio: entita.split('.').first,
    servizio: servizio,
    entita: entita,
  ),
);

/// I quattro tasti scelti: una casa qualunque.
final _scelti = IComandiScelti(
  comandi: [
    _comando(
      'Cancello',
      'cover.cancello',
      secondoLoStato,
      GenereDelComando.varco,
      conferma: true,
      provenienza: 'Cancello',
    ),
    _comando(
      'Garage',
      'cover.garage',
      secondoLoStato,
      GenereDelComando.varco,
      provenienza: 'Garage',
    ),
    _comando(
      'Luci soggiorno',
      'light.soggiorno',
      'toggle',
      GenereDelComando.luce,
      provenienza: 'Soggiorno',
    ),
    _comando(
      'Buonanotte',
      'scene.buonanotte',
      'turn_on',
      GenereDelComando.scena,
    ),
  ],
);

/// Le azioni rapide della plancia, da aggiungere.
final _azioni = AzioniDellaPlancia([
  _comando('Buonanotte', 'scene.buonanotte', 'turn_on', GenereDelComando.scena),
  _comando('Esco di casa', 'script.esco', 'turn_on', GenereDelComando.scena),
  _comando('Cena', 'scene.cena', 'turn_on', GenereDelComando.scena),
]);

/// Le cose di casa che si premono.
const _entita = [
  Entita(
    id: 'light.cucina',
    stato: 'off',
    attributi: {'friendly_name': 'Luce cucina'},
  ),
  Entita(
    id: 'switch.irrigazione',
    stato: 'off',
    attributi: {'friendly_name': 'Irrigazione giardino'},
  ),
  Entita(
    id: 'lock.portone',
    stato: 'locked',
    attributi: {'friendly_name': 'Portone'},
  ),
];

void main() {
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await _iCaratteri();
  });

  const telefono = Size(390, 844);

  void quantoGrande(WidgetTester tester, {required bool scuro}) {
    tester.view.physicalSize = Size(telefono.width * 3, telefono.height * 3);
    tester.view.devicePixelRatio = 3;
    tester.view.padding = const FakeViewPadding(top: 141, bottom: 102);
    tester.view.viewPadding = const FakeViewPadding(top: 141, bottom: 102);
    tester.platformDispatcher.platformBrightnessTestValue = scuro
        ? Brightness.dark
        : Brightness.light;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);
  }

  Widget lApp(Widget pagina, {required bool scuro}) => MaterialApp(
    debugShowCheckedModeBanner: false,
    theme: temaChiaro(),
    darkTheme: temaScuro(),
    themeMode: scuro ? ThemeMode.dark : ThemeMode.light,
    home: SfondoVivo(child: pagina),
  );

  Future<void> aspetta(WidgetTester tester) async {
    for (var i = 0; i < 30; i += 1) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> foto(String nome) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('../../../collaudo/foto/widget/$nome.png'),
  );

  Future<void> laPagina(WidgetTester tester, {required bool scuro}) async {
    quantoGrande(tester, scuro: scuro);
    await tester.pumpWidget(
      lApp(
        ComandiInAuto(
          dove: DoveVannoIComandi.widget,
          leggi: () async => _scelti,
          scrivi: (_) async => true,
          azioni: () async => _azioni,
          entita: _entita,
        ),
        scuro: scuro,
      ),
    );
    await aspetta(tester);
  }

  testWidgets('la voce nel menu', (tester) async {
    quantoGrande(tester, scuro: false);
    final chiave = GlobalKey<BarraDelleSezioniState>();
    await tester.pumpWidget(
      lApp(
        Scaffold(
          body: BarraDelleSezioni(
            key: chiave,
            sezioni: vociDellaBarra(),
            aperta: Sezione.plancia,
            vai: (_) {},
            vaiAlleCase: () {},
            collegamento: Collegamento(
              archivio: ArchivioDelleCase(CassaforteInMemoria()),
            ),
            daParte: const LaPlanciaDaParte(),
            tessera: laTesseraDelNavigatore(
              scelta: false,
              apri: () {},
              impostazioni: () {},
              pianifica: () {},
            ),
          ),
        ),
        scuro: false,
      ),
    );
    await tester.pump();
    chiave.currentState!.apri();
    await aspetta(tester);
    /* La voce sta nel gruppo in fondo: l'elenco la costruisce arrivandoci. */
    await tester.dragUntilVisible(
      find.text('Widget del telefono'),
      find.byType(ListView).last,
      const Offset(0, -150),
    );
    await aspetta(tester);
    /* Un po' piu' su, che si veda il gruppo intero. */
    await tester.drag(find.byType(ListView).last, const Offset(0, -200));
    await aspetta(tester);
    await foto('1-menu');
  });

  testWidgets('la pagina, chiara', (tester) async {
    await laPagina(tester, scuro: false);
    await foto('2-pagina');
  });

  testWidgets('la pagina, al buio', (tester) async {
    await laPagina(tester, scuro: true);
    await foto('3-pagina-scuro');
  });

  testWidgets('la pagina, piu\' giu\': da dove si prendono', (tester) async {
    await laPagina(tester, scuro: false);
    await tester.drag(find.byType(CustomScrollView), const Offset(0, -560));
    await aspetta(tester);
    await foto('4-da-dove');
  });

  testWidgets('la scheda di un tasto', (tester) async {
    await laPagina(tester, scuro: false);
    await tester.tap(find.widgetWithText(ListTile, 'Cancello'));
    await aspetta(tester);
    await foto('5-scheda');
  });
}
