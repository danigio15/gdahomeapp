/// I tasti del widget «La casa», scelti dal menu dell'app e non dal
/// navigatore: «Devi mettere nel menu laterale la possibilita' di gestire
/// widget sul telefono, non in gdanav, non c'entra nulla.»
///
/// La pagina e' quella dei comandi rapidi, con un elenco suo: quattro tasti,
/// senza l'arrivo a casa (che e' dell'auto), con le parole del widget.
library;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/auto/i_comandi.dart';
import 'package:gdahome/auto/la_foto.dart';
import 'package:gdahome/schermate/barra.dart';
import 'package:gdahome/schermate/comandi_in_auto.dart';
import 'package:gdahome/schermate/menu.dart';
import 'package:gdahome/vestito/tema.dart';

ComandoRapido _script(String nome) => ComandoRapido(
  id: 'q|$nome|script.$nome',
  nome: nome,
  genere: GenereDelComando.scena,
  provenienza: 'Azione rapida',
  ricetta: RicettaDellAzione(
    id: 'q|$nome|script.$nome',
    dominio: 'script',
    servizio: 'turn_on',
    entita: 'script.$nome',
  ),
);

void main() {
  test('nel menu: «Widget del telefono», accanto a «Impostazioni app»', () {
    expect(Sezione.widgetDelTelefono.titolo, 'Widget del telefono');
    expect(Sezione.widgetDelTelefono.gruppo, GruppoDellaBarra.aiuto);
    expect(Sezione.widgetDelTelefono.pronta, isTrue);
    expect(Sezione.widgetDelTelefono.soloNellApp, isTrue);
    /* E' del telefono, non di chi amministra la casa, e non e' Premium per
     * entrarci: lo e' il widget, che senza lo dice da se'. */
    expect(Sezione.widgetDelTelefono.soloPerChiAmministra, isFalse);
    expect(Sezione.widgetDelTelefono.diPremium, isFalse);
    expect(vociDellaBarra(), contains(Sezione.widgetDelTelefono));
    expect(
      vociDellaBarra(nellApp: false),
      isNot(contains(Sezione.widgetDelTelefono)),
    );
    expect(
      vociDellaBarra(sulMuro: true),
      isNot(contains(Sezione.widgetDelTelefono)),
    );
  });

  Future<List<IComandiScelti>> laPagina(
    WidgetTester tester, {
    IComandiScelti? scelti,
    List<ComandoRapido> azioni = const [],
  }) async {
    tester.view.physicalSize = const Size(412, 900) * 3;
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final scritti = <IComandiScelti>[];
    await tester.pumpWidget(
      MaterialApp(
        theme: temaScuro(),
        home: ComandiInAuto(
          dove: DoveVannoIComandi.widget,
          leggi: () async => scelti,
          scrivi: (s) async {
            scritti.add(s);
            return true;
          },
          azioni: () async => AzioniDellaPlancia(azioni),
          entita: const [],
        ),
      ),
    );
    await tester.pumpAndSettle();
    return scritti;
  }

  testWidgets('la pagina parla del widget, non dell\'auto', (tester) async {
    await laPagina(
      tester,
      scelti: IComandiScelti(comandi: [_script('Luci'), _script('Cancello')]),
    );
    expect(find.text('Widget del telefono'), findsOneWidget);
    expect(find.text('Comandi rapidi in auto'), findsNothing);
    expect(find.text('2 / 4'), findsOneWidget);
    /* L'arrivo a casa e' dell'auto: qui c'e' come mettere il widget. */
    expect(find.text('Quasi a casa'), findsNothing);
    expect(find.text('Come si mette sullo schermo'), findsOneWidget);
    expect(find.text('Sulla schermata Home: «La casa»'), findsOneWidget);
  });

  testWidgets(
    'la prima volta propone le azioni della plancia, fino a quattro',
    (tester) async {
      final scritti = await laPagina(
        tester,
        azioni: [
          for (final n in ['a', 'b', 'c', 'd', 'e', 'f']) _script(n),
        ],
      );
      expect(scritti, hasLength(1));
      expect(scritti.single.comandi.map((c) => c.nome), ['a', 'b', 'c', 'd']);
      expect(find.text('4 / 4'), findsOneWidget);
    },
  );

  testWidgets('pieno a quattro: il quinto non entra', (tester) async {
    final scritti = await laPagina(
      tester,
      scelti: IComandiScelti(
        comandi: [
          for (final n in ['a', 'b', 'c', 'd']) _script(n),
        ],
      ),
      azioni: [_script('e')],
    );
    final aggiungi = find.widgetWithText(ListTile, 'e');
    /* La riga sta in fondo, e l'elenco la costruisce solo arrivandoci. */
    await tester.scrollUntilVisible(
      aggiungi,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pumpAndSettle();
    await tester.tap(aggiungi);
    await tester.pumpAndSettle();
    expect(scritti, isEmpty);
    expect(find.text('Ne stanno 4: togline uno prima.'), findsOneWidget);
  });
}
