// L'arrivo a casa col navigatore: a pochi minuti da casa l'app lo dice alla
// casa, una volta per viaggio, e solo se la casa lo vuole.

import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/l_arrivo.dart';

void main() {
  late DateTime ora;
  late ViaggioInCorso? viaggio;
  late List<Map<String, dynamic>> detti;
  late Object? Function(Map<String, dynamic>) risponde;
  late bool casaCe;

  LArrivoACasa arrivo() => LArrivoACasa(
    viaggio: () => viaggio,
    filo: () => casaCe
        ? (detto) async {
            detti.add(detto);
            return risponde(detto);
          }
        : null,
    adesso: () => ora,
  );

  Object? casaCheVuole(Map<String, dynamic> detto) =>
      detto['type'] == comandoDelloStatoDeiModi
      ? {
          'guarda': true,
          'arrivo': {'attivo': true, 'minuti': 10},
          'ultimo': null,
        }
      : {'fatto': true, 'perche': 'fatto'};

  setUp(() {
    ora = DateTime(2026, 12, 9, 18, 0);
    viaggio = (
      lat: 41.9,
      lon: 12.5,
      arrivo: ora.add(const Duration(minutes: 25)),
    );
    detti = [];
    risponde = casaCheVuole;
    casaCe = true;
  });

  test('la regola dell\'arrivo dalla risposta della casa', () {
    expect(regolaDellArrivo(null), (attivo: false, minuti: 10));
    expect(regolaDellArrivo({'guarda': true}), (attivo: false, minuti: 10));
    expect(
      regolaDellArrivo({
        'arrivo': {'attivo': true, 'minuti': 20},
      }),
      (attivo: true, minuti: 20),
    );
  });

  test(
    'chiede la regola una volta, e a dieci minuti lo dice una volta sola',
    () async {
      final a = arrivo();
      await a.guarda();
      expect(detti.map((d) => d['type']), [comandoDelloStatoDeiModi]);
      /* Ancora lontani: niente. */
      ora = ora.add(const Duration(minutes: 10));
      await a.guarda();
      expect(detti, hasLength(1));
      /* A nove minuti e mezzo. */
      ora = ora.add(const Duration(minutes: 5, seconds: 30));
      await a.guarda();
      expect(detti, hasLength(2));
      expect(detti.last, {
        'type': comandoDellArrivo,
        'lat': 41.9,
        'lon': 12.5,
        'minuti': 10,
      });
      expect(a.detto, isTrue);
      ora = ora.add(const Duration(minutes: 2));
      await a.guarda();
      expect(detti, hasLength(2));
    },
  );

  test(
    'con l\'arrivo spento nella plancia non manda la destinazione',
    () async {
      risponde = (detto) => {
        'arrivo': {'attivo': false, 'minuti': 10},
      };
      final a = arrivo();
      viaggio = (
        lat: 41.9,
        lon: 12.5,
        arrivo: ora.add(const Duration(minutes: 3)),
      );
      await a.guarda();
      await a.guarda();
      expect(detti.map((d) => d['type']), [comandoDelloStatoDeiModi]);
    },
  );

  test(
    'un\'altra destinazione e\' un altro viaggio; senza guida si ricomincia',
    () async {
      final a = arrivo();
      viaggio = (
        lat: 41.9,
        lon: 12.5,
        arrivo: ora.add(const Duration(minutes: 5)),
      );
      await a.guarda();
      expect(detti, hasLength(2));
      viaggio = (
        lat: 45.4,
        lon: 9.2,
        arrivo: ora.add(const Duration(minutes: 5)),
      );
      await a.guarda();
      expect(detti.map((d) => d['type']).skip(2), [
        comandoDelloStatoDeiModi,
        comandoDellArrivo,
      ]);
      viaggio = null;
      await a.guarda();
      expect(a.detto, isFalse);
    },
  );

  test('la casa che non risponde: si riprova dopo un minuto', () async {
    var cadute = 1;
    risponde = (detto) {
      if (cadute-- > 0) throw StateError('caduto');
      return casaCheVuole(detto);
    };
    viaggio = (
      lat: 41.9,
      lon: 12.5,
      arrivo: ora.add(const Duration(minutes: 5)),
    );
    final a = arrivo();
    await a.guarda();
    await a.guarda();
    expect(detti, hasLength(1), reason: 'subito dopo non si riprova');
    ora = ora.add(const Duration(minutes: 1));
    await a.guarda();
    expect(detti.map((d) => d['type']).skip(1), [
      comandoDelloStatoDeiModi,
      comandoDellArrivo,
    ]);
  });

  test('senza la casa non si chiede niente', () async {
    casaCe = false;
    viaggio = (
      lat: 41.9,
      lon: 12.5,
      arrivo: ora.add(const Duration(minutes: 5)),
    );
    await arrivo().guarda();
    expect(detti, isEmpty);
  });
}
