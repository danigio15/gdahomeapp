import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/entita.dart';
import 'package:gdahome/casa/il_lucchetto.dart';
import 'package:gdahome/casa/l_antifurto.dart';
import 'package:gdahome/casa/la_guardia.dart';
import 'package:gdahome/ponte/il_link.dart';
import 'package:gdahome/schermate/l_antifurto.dart';
import 'package:gdahome/vestito/tema.dart';

/// La pagina «Antifurto» dell'app, quella che aprono la piastrella di
/// Android, la scorciatoia sull'icona e il comando dell'iPhone.
Entita _centrale(
  String stato, {
  String id = 'alarm_control_panel.casa',
  int? funzioni = 1 | 2 | 4,
  String? codice,
  bool? codicePerInserire,
}) => Entita(
  id: id,
  stato: stato,
  attributi: {
    'friendly_name': 'Antifurto di casa',
    'supported_features': ?funzioni,
    'code_format': ?codice,
    'code_arm_required': ?codicePerInserire,
  },
);

class _Casa implements LaCasaDellAntifurto {
  _Casa(this.tutte, {this.ultima});
  List<Entita>? tutte;
  final Object? ultima;
  final chiamate = <(String, String, Map<String, dynamic>?)>[];
  final _cambi = StreamController<void>.broadcast();

  @override
  List<Entita>? entita() => tutte;

  @override
  Stream<void> get cambiamenti => _cambi.stream;

  @override
  Future<void> comanda(
    String servizio,
    String id,
    Map<String, dynamic>? dati,
  ) async => chiamate.add((servizio, id, dati));

  @override
  Future<Object?> lUltimaVolta() async => ultima;
}

class _Guardia implements LaGuardia {
  _Guardia(this.risposta);
  final ComeEAndata risposta;
  final chieste = <String>[];

  @override
  Future<CosaSaFareIlTelefono> cosaSaFare() async => const CosaSaFareIlTelefono(
    sa: {ComeRiconosce.impronta},
    ceUnaGuardiaDelSistema: true,
  );

  @override
  Future<ComeEAndata> chiedi({required String perche}) async {
    chieste.add(perche);
    return risposta;
  }
}

void main() {
  group('le regole', () {
    test('da spenta i modi che sa fare, nell\'ordine di chi li usa', () {
      final c = CentraleDellAntifurto.da(_centrale('disarmed'))!;
      expect(c.come, ComeStaLAntifurto.spento);
      expect(c.statoInParole, 'Disinserito');
      expect(c.tasti.map((t) => t.servizio), [
        'alarm_arm_away',
        'alarm_arm_night',
        'alarm_arm_home',
      ]);
      expect(c.tasti.map((t) => t.etichetta), ['Totale', 'Notte', 'Casa']);
      expect(c.tasti.every((t) => !t.codice), isTrue);
    });

    test('da inserita, contando o scattata: solo «Disinserisci»', () {
      for (final stato in ['armed_night', 'pending', 'arming', 'triggered']) {
        final c = CentraleDellAntifurto.da(_centrale(stato))!;
        expect(c.tasti.single.servizio, 'alarm_disarm', reason: stato);
      }
      expect(
        CentraleDellAntifurto.da(_centrale('pending'))!.statoInParole,
        'Sta contando per disinserire',
      );
      expect(
        CentraleDellAntifurto.da(_centrale('unavailable'))!.tasti,
        isEmpty,
      );
      expect(
        CentraleDellAntifurto.da(
          Entita(id: 'light.x', stato: 'on', attributi: const {}),
        ),
        isNull,
      );
    });

    test('il codice: per disinserire sempre, per inserire se lo vuole', () {
      final sempre = CentraleDellAntifurto.da(
        _centrale('disarmed', codice: 'number'),
      )!;
      expect(sempre.tasti.every((t) => t.codice), isTrue);
      final soloPerTogliere = CentraleDellAntifurto.da(
        _centrale('disarmed', codice: 'number', codicePerInserire: false),
      )!;
      expect(soloPerTogliere.tasti.every((t) => !t.codice), isTrue);
      expect(
        CentraleDellAntifurto.da(
          _centrale('armed_away', codice: 'number', codicePerInserire: false),
        )!.tasti.single.codice,
        isTrue,
      );
      expect(
        const TastoDellAntifurto(
          servizio: 'alarm_disarm',
          etichetta: 'x',
        ).dati('1234'),
        {'code': '1234'},
      );
      expect(
        const TastoDellAntifurto(
          servizio: 'alarm_disarm',
          etichetta: 'x',
        ).dati(null),
        isNull,
      );
    });

    test(
      'senza supported_features, totale e casa; prima chi chiede attenzione',
      () {
        final c = CentraleDellAntifurto.da(
          _centrale('disarmed', funzioni: null),
        )!;
        expect(c.modi, [ModoDellAntifurto.totale, ModoDellAntifurto.casa]);
        final ordine = centraliDellaCasa([
          _centrale('disarmed', id: 'alarm_control_panel.a'),
          _centrale('triggered', id: 'alarm_control_panel.b'),
          _centrale('armed_away', id: 'alarm_control_panel.c'),
        ]);
        expect(ordine.map((c) => c.id), [
          'alarm_control_panel.b',
          'alarm_control_panel.c',
          'alarm_control_panel.a',
        ]);
      },
    );

    test('l\'ultima volta della casa, come la dice la plancia', () {
      final ultima = LUltimaVoltaDellaCasa.leggi({
        'guarda': true,
        'ultimo': {
          'modo': 'notte',
          'alle': DateTime(2026, 12, 8, 23, 12).millisecondsSinceEpoch,
          'fatto': {'luci': 3, 'tapparelle': 1},
          'errori': 0,
        },
      })!;
      expect(
        ultima.inParole(DateTime(2026, 12, 8, 23, 30)),
        'Notte alle 23:12 · 3 luci, 1 tapparella',
      );
      final colNavigatore = LUltimaVoltaDellaCasa.leggi({
        'ultimo': {
          'modo': 'rientro',
          'da': 'navigatore',
          'alle': DateTime(2026, 12, 9, 18, 40).millisecondsSinceEpoch,
          'fatto': {'clima': 1},
        },
      })!;
      expect(
        colNavigatore.inParole(DateTime(2026, 12, 9, 18, 50)),
        'Rientro col navigatore alle 18:40 · 1 clima',
      );
      expect(LUltimaVoltaDellaCasa.leggi({'ultimo': null}), isNull);
      expect(LUltimaVoltaDellaCasa.leggi('boh'), isNull);
    });

    test('il link gdahome://antifurto apre la pagina e basta', () {
      expect(
        leggiIlLink(Uri.parse('gdahome://antifurto')),
        isA<ApriLAntifurto>(),
      );
      expect(
        leggiIlLink(Uri.parse('gdahome://antifurto?disinserisci=1')),
        isA<ApriLAntifurto>(),
      );
    });
  });

  group('la pagina', () {
    Future<void> apri(
      WidgetTester tester,
      _Casa casa,
      LaGuardia guardia,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: temaChiaro(),
          home: SchermataDellAntifurto(
            casa: casa,
            guardia: guardia,
            adesso: DateTime(2026, 12, 8, 23, 30),
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    testWidgets('inserire chiede l\'impronta, poi parte', (tester) async {
      final casa = _Casa([_centrale('disarmed')]);
      final guardia = _Guardia(ComeEAndata.si);
      await apri(tester, casa, guardia);
      expect(find.text('Disinserito'), findsOneWidget);
      await tester.tap(find.byKey(const Key('antifurto-alarm_arm_night')));
      await tester.pumpAndSettle();
      expect(guardia.chieste, ['Per inserire l\'antifurto']);
      expect(casa.chiamate, [
        ('alarm_arm_night', 'alarm_control_panel.casa', null),
      ]);
    });

    testWidgets('senza impronta non parte niente', (tester) async {
      final casa = _Casa([_centrale('armed_away')]);
      await apri(tester, casa, _Guardia(ComeEAndata.no));
      await tester.tap(find.byKey(const Key('antifurto-alarm_disarm')));
      await tester.pumpAndSettle();
      expect(casa.chiamate, isEmpty);
    });

    testWidgets('col codice della centrale', (tester) async {
      final casa = _Casa([_centrale('armed_away', codice: 'number')]);
      final guardia = _Guardia(ComeEAndata.si);
      await apri(tester, casa, guardia);
      await tester.tap(find.byKey(const Key('antifurto-alarm_disarm')));
      await tester.pumpAndSettle();
      expect(guardia.chieste, ['Per disinserire l\'antifurto']);
      await tester.enterText(find.byKey(const Key('antifurto-codice')), '1234');
      await tester.tap(find.byKey(const Key('antifurto-codice-ok')));
      await tester.pumpAndSettle();
      final (servizio, id, dati) = casa.chiamate.single;
      expect((servizio, id), ('alarm_disarm', 'alarm_control_panel.casa'));
      expect(dati, {'code': '1234'});
    });

    testWidgets('senza casa, e senza centrali', (tester) async {
      await apri(tester, _Casa(null), _Guardia(ComeEAndata.si));
      expect(find.text('La casa non risponde'), findsOneWidget);
      await apri(tester, _Casa([]), _Guardia(ComeEAndata.si));
      expect(find.text('Nessun antifurto in questa casa'), findsOneWidget);
    });

    testWidgets('l\'ultima volta della casa, quando c\'e\'', (tester) async {
      final casa = _Casa(
        [_centrale('armed_night')],
        ultima: {
          'ultimo': {
            'modo': 'notte',
            'alle': DateTime(2026, 12, 8, 23, 12).millisecondsSinceEpoch,
            'fatto': {'luci': 3},
            'errori': 0,
          },
        },
      );
      await apri(tester, casa, _Guardia(ComeEAndata.si));
      expect(
        find.text('Ultima volta: Notte alle 23:12 · 3 luci'),
        findsOneWidget,
      );
    });
  });
}
