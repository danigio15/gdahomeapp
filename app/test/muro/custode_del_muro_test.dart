/// Il custode del pannello a muro: la casa che non risponde si ribussa e poi
/// si rifa', la pagina ferma si ricarica, e ad Android si dice «vivo».
///
/// Dal campo: la rete di casa se ne va alle 4:27, torna, e i pannelli restano
/// fermi con «sto ricollegando» finche' non si stacca la corrente.
library;

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/muro/custode_del_muro.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final t0 = DateTime(2026, 12, 8, 4, 27);
  DateTime dopo(int secondi) => t0.add(Duration(seconds: secondi));

  group('cosa fa il custode', () {
    test('la casa che torna subito non si tocca', () {
      final m = MemoriaDelCustode();
      expect(
        cosaFaIlCustode(m, adesso: t0, fuori: true, pagina: true),
        isEmpty,
      );
      expect(
        cosaFaIlCustode(m, adesso: dopo(60), fuori: true, pagina: true),
        isEmpty,
      );
      expect(
        cosaFaIlCustode(m, adesso: dopo(75), fuori: false, pagina: true),
        isEmpty,
      );
      expect(m.fuoriDa, isNull);
    });

    test('fuori da un minuto e mezzo si ribussa, poi ogni minuto e mezzo', () {
      final m = MemoriaDelCustode();
      cosaFaIlCustode(m, adesso: t0, fuori: true, pagina: true);
      expect(cosaFaIlCustode(m, adesso: dopo(90), fuori: true, pagina: true), [
        CosaFaIlCustode.ribussa,
      ]);
      expect(
        cosaFaIlCustode(m, adesso: dopo(105), fuori: true, pagina: true),
        isEmpty,
      );
      expect(cosaFaIlCustode(m, adesso: dopo(180), fuori: true, pagina: true), [
        CosaFaIlCustode.ribussa,
      ]);
    });

    test(
      'fuori da cinque minuti si rifa\' tutto il filo, una volta ogni cinque',
      () {
        final m = MemoriaDelCustode();
        final fatto = <CosaFaIlCustode>[];
        for (var s = 0; s <= 900; s += 15) {
          fatto.addAll(
            cosaFaIlCustode(m, adesso: dopo(s), fuori: true, pagina: true),
          );
        }
        final rifatti = fatto
            .where((c) => c == CosaFaIlCustode.rifaIlFilo)
            .length;
        final bussate = fatto.where((c) => c == CosaFaIlCustode.ribussa).length;
        /* A 300 s e a 600 s (e 900 s): tre volte in un quarto d'ora. */
        expect(rifatti, 3);
        /* E fra un filo rifatto e l'altro, le bussate. */
        expect(bussate, greaterThanOrEqualTo(4));
      },
    );

    test(
      'la pagina ferma da tre giri si ricarica, poi non prima di tre minuti',
      () {
        final m = MemoriaDelCustode();
        expect(
          cosaFaIlCustode(m, adesso: t0, fuori: false, pagina: false),
          isEmpty,
        );
        expect(
          cosaFaIlCustode(m, adesso: dopo(30), fuori: false, pagina: false),
          isEmpty,
        );
        expect(
          cosaFaIlCustode(m, adesso: dopo(45), fuori: false, pagina: false),
          [CosaFaIlCustode.ricaricaLaPagina],
        );
        expect(
          cosaFaIlCustode(m, adesso: dopo(120), fuori: false, pagina: false),
          isEmpty,
        );
        expect(
          cosaFaIlCustode(m, adesso: dopo(225), fuori: false, pagina: false),
          [CosaFaIlCustode.ricaricaLaPagina],
        );
      },
    );

    test("una pagina che risponde, o che non c'e', azzera il conto", () {
      final m = MemoriaDelCustode();
      cosaFaIlCustode(m, adesso: t0, fuori: false, pagina: false);
      cosaFaIlCustode(m, adesso: dopo(30), fuori: false, pagina: true);
      expect(m.paginaFermaDa, isNull);
      cosaFaIlCustode(m, adesso: dopo(45), fuori: false, pagina: false);
      cosaFaIlCustode(m, adesso: dopo(60), fuori: false, pagina: null);
      expect(m.paginaFermaDa, isNull);
      expect(
        cosaFaIlCustode(m, adesso: dopo(120), fuori: false, pagina: null),
        isEmpty,
      );
    });
  });

  group('il giro', () {
    const canale = MethodChannel('gdahome/custode');
    final detti = <MethodCall>[];

    setUp(() {
      detti.clear();
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(canale, (chiamata) async {
            detti.add(chiamata);
            return true;
          });
    });

    tearDown(() {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(canale, null);
    });

    test('dice «vivo» ad Android, con da quanto la pagina e\' ferma', () async {
      var bussate = 0;
      var rifatti = 0;
      var ricariche = 0;
      final custode = CustodeDelMuro(
        fuori: () => true,
        ribussa: () => bussate += 1,
        rifaIlFilo: () => rifatti += 1,
        laPaginaRisponde: () async => false,
        ricaricaLaPagina: () => ricariche += 1,
      );
      await custode.gira(adesso: t0);
      await custode.gira(adesso: dopo(45));
      await custode.gira(adesso: dopo(90));
      expect(ricariche, 1);
      expect(bussate, 1);
      expect(rifatti, 0);
      final vivi = detti.where((c) => c.method == 'vivo').toList();
      expect(vivi, hasLength(3));
      expect((vivi.last.arguments as Map)['paginaFerma'], 90000);
      /* E nel diario del pannello, quello che ha fatto. */
      final scritte = detti
          .where((c) => c.method == 'scrivi')
          .map((c) => (c.arguments as Map)['riga'] as String)
          .toList();
      expect(
        scritte,
        contains(startsWith('custode: la plancia non risponde da 45 s')),
      );
      expect(
        scritte,
        contains(startsWith('custode: la casa non risponde da 90 s')),
      );
    });

    test('una pagina che non torna conta come ferma', () async {
      final custode = CustodeDelMuro(
        fuori: () => false,
        ribussa: () {},
        rifaIlFilo: () {},
        laPaginaRisponde: () => Future<bool?>.error(StateError('ferma')),
        ricaricaLaPagina: () {},
      );
      await custode.gira(adesso: t0);
      await custode.gira(adesso: dopo(30));
      final vivo = detti.lastWhere((c) => c.method == 'vivo');
      expect((vivo.arguments as Map)['paginaFerma'], 30000);
    });

    test('dietro, la pagina non si interroga', () async {
      var chiesta = 0;
      final custode = CustodeDelMuro(
        fuori: () => false,
        ribussa: () {},
        rifaIlFilo: () {},
        laPaginaRisponde: () async {
          chiesta += 1;
          return false;
        },
        ricaricaLaPagina: () {},
        davanti: () => false,
      );
      await custode.gira(adesso: t0);
      await custode.gira(adesso: dopo(60));
      expect(chiesta, 0);
      expect((detti.last.arguments as Map)['paginaFerma'], 0);
    });

    test(
      'il Wi-Fi tornato fa ribussare subito, se la casa non risponde',
      () async {
        var bussate = 0;
        var fuori = true;
        final custode = CustodeDelMuro(
          fuori: () => fuori,
          ribussa: () => bussate += 1,
          rifaIlFilo: () {},
          laPaginaRisponde: () async => true,
          ricaricaLaPagina: () {},
        )..accendi();
        addTearDown(custode.spegni);
        Future<void> diceAndroid() => TestDefaultBinaryMessengerBinding
            .instance
            .defaultBinaryMessenger
            .handlePlatformMessage(
              'gdahome/custode',
              const StandardMethodCodec().encodeMethodCall(
                const MethodCall('rete', true),
              ),
              (_) {},
            );
        await diceAndroid();
        expect(bussate, 1);
        fuori = false;
        await diceAndroid();
        expect(bussate, 1);
      },
    );
  });
}
