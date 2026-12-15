/// I luoghi e le ultime ricerche del navigatore sono della plancia che si
/// guarda: l'app dice a gdanav di chi sono, e glielo ridice quando si sceglie
/// un'altra plancia o un'altra casa.
library;

import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/casa_conosciuta.dart';
import 'package:gdahome/schermate/navigatore_qui/lo_spazio_dei_luoghi.dart';

CasaConosciuta _casa(String id, {String? plancia}) => CasaConosciuta(
  id: id,
  nome: 'Casa di prova',
  segno: 'segno',
  plancia: plancia,
);

/* I luoghi di gdanav, come li vede l'app: un metodo chiamato per nome. */
class _Luoghi {
  final detti = <String>[];
  var rotto = false;

  Future<void> cambiaSpazio(String spazio) async {
    if (rotto) throw StateError('il portachiavi non risponde');
    detti.add(spazio);
  }
}

/* Un gdanav di prima: gli spazi non li ha. */
class _LuoghiDiPrima {}

Future<void> _unGiro() => Future<void>.delayed(Duration.zero);

void main() {
  test('lo spazio e\' la casa con la plancia scelta', () {
    expect(spazioDeiLuoghi(null), isNull);
    expect(spazioDeiLuoghi(_casa('casa_a')), 'casa_a|');
    expect(spazioDeiLuoghi(_casa('casa_a', plancia: '')), 'casa_a|');
    expect(
      spazioDeiLuoghi(_casa('casa_a', plancia: 'ospiti')),
      'casa_a|ospiti',
    );
    expect(
      spazioDeiLuoghi(_casa('casa_b', plancia: 'ospiti')),
      'casa_b|ospiti',
    );
  });

  test('all\'accensione gdanav sa subito di chi sono i luoghi', () async {
    final spazio = LoSpazioDeiLuoghi();
    final luoghi = _Luoghi();
    final cambi = StreamController<void>.broadcast();
    addTearDown(cambi.close);
    spazio.segui(() => _casa('casa_a', plancia: 'ospiti'), cambi.stream);
    await _unGiro();
    /* gdanav non c'e' ancora: niente da dire. */
    expect(luoghi.detti, isEmpty);

    await spazio.acceso(luoghi);
    expect(luoghi.detti, ['casa_a|ospiti']);
  });

  test('si accende prima che qualcuno segua la casa: vale quella di adesso', () async {
    final spazio = LoSpazioDeiLuoghi();
    final luoghi = _Luoghi();
    await spazio.acceso(luoghi, adesso: _casa('casa_a'));
    expect(luoghi.detti, ['casa_a|']);

    /* Senza una casa non si dice niente: resta lo spazio dell'ultima volta. */
    final altro = LoSpazioDeiLuoghi();
    final vuoti = _Luoghi();
    await altro.acceso(vuoti);
    expect(vuoti.detti, isEmpty);
  });

  test(
    'un\'altra plancia, un\'altra casa: lo spazio cambia; il resto no',
    () async {
      final spazio = LoSpazioDeiLuoghi();
      final luoghi = _Luoghi();
      final cambi = StreamController<void>.broadcast();
      addTearDown(cambi.close);
      CasaConosciuta? adesso = _casa('casa_a');
      spazio.segui(() => adesso, cambi.stream);
      await spazio.acceso(luoghi);
      expect(luoghi.detti, ['casa_a|']);

      /* La casa cambia di continuo — uno stato, il filo che va e viene — e la
     * plancia e' sempre quella: gdanav non si disturba. */
      cambi.add(null);
      cambi.add(null);
      await _unGiro();
      expect(luoghi.detti, ['casa_a|']);

      adesso = _casa('casa_a', plancia: 'ospiti');
      cambi.add(null);
      await _unGiro();
      expect(luoghi.detti, ['casa_a|', 'casa_a|ospiti']);

      adesso = _casa('casa_b');
      cambi.add(null);
      await _unGiro();
      expect(luoghi.detti, ['casa_a|', 'casa_a|ospiti', 'casa_b|']);

      /* La casa sparisce un attimo (si sta riaprendo): si resta dove si era. */
      adesso = null;
      cambi.add(null);
      await _unGiro();
      expect(luoghi.detti, hasLength(3));

      /* Lasciata la casa, i suoi cambiamenti non si sentono piu'. */
      spazio.lascia();
      adesso = _casa('casa_a');
      cambi.add(null);
      await _unGiro();
      expect(luoghi.detti, hasLength(3));
    },
  );

  test('il portachiavi non risponde: si riprova al cambiamento dopo', () async {
    final spazio = LoSpazioDeiLuoghi();
    final luoghi = _Luoghi()..rotto = true;
    final cambi = StreamController<void>.broadcast();
    addTearDown(cambi.close);
    spazio.segui(() => _casa('casa_a'), cambi.stream);
    await spazio.acceso(luoghi);
    expect(luoghi.detti, isEmpty);

    luoghi.rotto = false;
    cambi.add(null);
    await _unGiro();
    expect(luoghi.detti, ['casa_a|']);
  });

  test('un gdanav di prima non ha gli spazi: non si rompe niente', () async {
    final spazio = LoSpazioDeiLuoghi();
    final cambi = StreamController<void>.broadcast();
    addTearDown(cambi.close);
    spazio.segui(() => _casa('casa_a'), cambi.stream);
    await spazio.acceso(_LuoghiDiPrima());
    cambi.add(null);
    await _unGiro();
    /* E senza luoghi del tutto (nelle prove di gdanav possono mancare). */
    await LoSpazioDeiLuoghi().acceso(null, adesso: _casa('casa_a'));
  });
}
