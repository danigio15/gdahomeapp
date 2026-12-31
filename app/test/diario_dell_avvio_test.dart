/// Il diario dell'avvio e l'attesa col tetto (`misure/diario_dell_avvio.dart`).
library;

import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/dispensa/dispensa.dart';
import 'package:gdahome/casa/impostazioni.dart';
import 'package:gdahome/misure/diario_dell_avvio.dart';

/// Una dispensa che conta quante volte la si legge, e risponde quando lo si
/// dice.
class _DispensaLenta implements Dispensa {
  int letture = 0;
  final risposta = Completer<String?>();

  @override
  Future<String?> leggi() {
    letture += 1;
    return risposta.future;
  }

  @override
  Future<void> scrivi(String testo) async {}
}

void main() {
  group('il diario', () {
    test('ogni passo va nel registro, con la riga da cercare', () {
      final righe = <String>[];
      final diario = DiarioDellAvvio(
        stampa: righe.add,
        adesso: () => DateTime(2026, 1, 2, 19, 2, 3),
      );
      diario.passo('main, senza schermo');
      diario.passo('runApp');
      expect(righe, hasLength(2));
      expect(righe.first, startsWith('GdAHome avvio: main, senza schermo (+'));
      expect(diario.riassunto, startsWith('partito alle 19:02:03 · main'));
      expect(diario.riassunto, contains('runApp +'));
      expect(diario.ultimo, 'runApp');
    });

    test('l\'ultimo passo è dell\'avvio, non dell\'app che va e viene', () {
      final diario = DiarioDellAvvio(stampa: (_) {});
      diario.passo('portone: apro il filo');
      diario.passo('app resumed');
      diario.passo('davanti, ma il portone non è pronto');
      diario.passo('app paused');
      expect(diario.ultimo, 'portone: apro il filo');
    });

    test('si tengono i primi passi e gli ultimi, non tutti', () {
      final diario = DiarioDellAvvio(stampa: (_) {}, quantiPassi: 12);
      for (var i = 0; i < 30; i++) {
        diario.passo('passo $i');
      }
      final riassunto = diario.riassunto;
      /* I primi otto sono l'avvio, e restano. */
      for (var i = 0; i < 8; i++) {
        expect(riassunto, contains('passo $i '));
      }
      expect(riassunto, isNot(contains('passo 8 ')));
      expect(riassunto, contains('passo 29 '));
      expect(' · '.allMatches(riassunto).length, 12);
    });

    test('legge quello di prima, e da lì scrive questo', () async {
      final dispensa = DispensaInMemoria('partito alle 19:02:03 · main +3 ms');
      final diario = DiarioDellAvvio(stampa: (_) {});
      diario.passo('main, senza schermo');
      await diario.ricordaIlPrecedente(dispensa);
      expect(diario.precedente, 'partito alle 19:02:03 · main +3 ms');
      diario.passo('runApp');
      await diario.scritto();
      final scritto = await dispensa.leggi();
      expect(scritto, contains('main, senza schermo'));
      expect(scritto, contains('runApp'));
    });
  });

  group('le note della guardia del primo disegno', () {
    TestWidgetsFlutterBinding.ensureInitialized();
    const canale = MethodChannel(canaleDellAvvio);
    final messaggi =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    tearDown(() => messaggi.setMockMethodCallHandler(canale, null));

    test('quello che ha visto arriva nel diario, una riga sola', () async {
      final chieste = <String>[];
      messaggi.setMockMethodCallHandler(canale, (chiamata) async {
        chieste.add(chiamata.method);
        return '31/12 20:14:08 nessun fotogramma dopo 6s (motore condiviso)\n'
            '31/12 20:14:08 si ricomincia da capo: nessun fotogramma\n';
      });
      final diario = DiarioDellAvvio(stampa: (_) {});
      expect(diario.guardia, isNull);
      await diario.chiediAllaGuardia();
      expect(chieste, ['laGuardia']);
      expect(
        diario.guardia,
        '31/12 20:14:08 nessun fotogramma dopo 6s (motore condiviso) · '
        '31/12 20:14:08 si ricomincia da capo: nessun fotogramma',
      );
    });

    test('niente note, niente riga', () async {
      messaggi.setMockMethodCallHandler(canale, (_) async => '');
      final diario = DiarioDellAvvio(stampa: (_) {});
      await diario.chiediAllaGuardia();
      expect(diario.guardia, isNull);
    });

    test('dove nessuno risponde non è un errore', () async {
      /* L'iPhone, il browser, un motore senza schermo: il canale non c'è. */
      final diario = DiarioDellAvvio(stampa: (_) {});
      await diario.chiediAllaGuardia();
      expect(diario.guardia, isNull);
    });

    test('le note di prima restano se dopo non risponde più nessuno', () async {
      messaggi.setMockMethodCallHandler(canale, (_) async => 'una nota');
      final diario = DiarioDellAvvio(stampa: (_) {});
      await diario.chiediAllaGuardia();
      messaggi.setMockMethodCallHandler(canale, null);
      await diario.chiediAllaGuardia();
      expect(diario.guardia, 'una nota');
    });
  });

  group('aspettaAlPiu', () {
    test('finita in tempo', () async {
      expect(
        await aspettaAlPiu(() async {}, const Duration(seconds: 1)),
        EsitoDellAttesa.fatta,
      );
    });

    test('un errore non sale: si dice, e si va avanti', () async {
      Object? detto;
      final esito = await aspettaAlPiu(
        () => Future.error(StateError('no')),
        const Duration(seconds: 1),
        seFallisce: (errore) => detto = errore,
      );
      expect(esito, EsitoDellAttesa.fallita);
      expect(detto, isA<StateError>());
    });

    test('anche un errore lanciato subito, fuori dal Future', () async {
      final esito = await aspettaAlPiu(
        () => throw StateError('subito'),
        const Duration(seconds: 1),
      );
      expect(esito, EsitoDellAttesa.fallita);
    });

    test(
      'oltre il tetto si va avanti, e un errore dopo non disturba',
      () async {
        final tardi = Completer<void>();
        EsitoDellAttesa? esito;
        final attesa = aspettaAlPiu(
          () => tardi.future,
          const Duration(milliseconds: 200),
        ).then((quale) => esito = quale);
        await Future<void>.delayed(const Duration(milliseconds: 50));
        expect(esito, isNull);
        await attesa;
        expect(esito, EsitoDellAttesa.oltreIlTetto);
        /* Fallisce dopo: nessuno lo aspettava piu', e non finisce fra gli
       * errori non gestiti (la prova cadrebbe). */
        tardi.completeError(StateError('tardi'));
        await Future<void>.delayed(Duration.zero);
      },
    );
  });

  test(
    'le impostazioni lette due volte insieme sono una lettura sola',
    () async {
      Future<void> unGiro() => Future<void>.delayed(Duration.zero);
      final dispensa = _DispensaLenta();
      final impostazioni = Impostazioni(
        sulTelefono: true,
        android: true,
        dispensa: dispensa,
      );
      var finite = 0;
      unawaited(impostazioni.carica().then((_) => finite += 1));
      unawaited(impostazioni.carica().then((_) => finite += 1));
      await unGiro();
      expect(dispensa.letture, 1);
      dispensa.risposta.complete('{"plancia_leggera": true}');
      await unGiro();
      expect(finite, 2);
      expect(impostazioni.caricate, isTrue);
      expect(impostazioni.planciaLeggera, isTrue);
      /* Finita, una lettura dopo e' una lettura nuova, come prima. */
      await impostazioni.carica();
      expect(dispensa.letture, 2);
    },
  );
}
