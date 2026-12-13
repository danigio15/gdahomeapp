/// Android Auto e' di Premium, anche il navigatore.
///
/// Dal campo: telefono da collegare («Collega la tua casa»), e in macchina
/// GdANav guidava lo stesso. Il lato auto di gdanav si ricorda da se' se puo'
/// guidare, e il ricordo restava l'ultimo «si'»: a casa lasciata il Premium
/// per gdanav non tornava indietro, e l'auto non guardava il biglietto della
/// licenza (`LaLicenzaInAuto.kt`).
library;

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/licenza/licenza.dart';
import 'package:gdahome/ponte/sonda.dart';
import 'package:gdahome/schermate/navigatore_qui/sul_telefono.dart';

void main() {
  testWidgets('lasciata la casa, il suo Premium non resta a gdanav', (
    tester,
  ) async {
    await tester.runAsync(() async {
      final archivio = ArchivioDelleCase(CassaforteInMemoria());
      await archivio.apri();
      final collegamento = Collegamento(
        archivio: archivio,
        sonda: Sonda(
          attesa: const Duration(milliseconds: 50),
          bussa: (_) async => false,
        ),
        licenza: GestoreLicenza(forza: true),
      );
      const chi = #prova;
      addTearDown(collegamento.chiudi);

      seguiLaCasaPerLaProva(chi, collegamento);
      expect(premiumPerGdanav.value, isTrue);

      lasciaLaCasaPerLaProva(chi);
      expect(premiumPerGdanav.value, !licenzeInQuestaApp);
    });
  });

  test('l\'auto apre il navigatore solo col biglietto Premium', () {
    const radice = 'android/app/src/telefono/kotlin/com/gdahome/gdahome/auto';
    final sessione = File('$radice/IlNavigatoreInAuto.kt').readAsStringSync();
    final inizio = sessione.indexOf('class SessioneNavigatore');
    expect(inizio, isNot(-1));
    final corpo = sessione.substring(inizio);
    for (final quando in ['onCreateScreen', 'onNewIntent']) {
      final punto = corpo.indexOf('override fun $quando');
      expect(punto, isNot(-1), reason: quando);
      final dentro = corpo.substring(punto, corpo.indexOf('super.$quando'));
      expect(
        dentro,
        contains('LaLicenzaInAuto.chiudiIlNavigatoreSenzaPremium(carContext)'),
        reason: '$quando: prima di gdanav, il biglietto',
      );
    }

    final licenza = File('$radice/LaLicenzaInAuto.kt').readAsStringSync();
    final chiudi = licenza.substring(
      licenza.indexOf('fun chiudiIlNavigatoreSenzaPremium'),
    );
    final fine = chiudi.indexOf('\n    }');
    final corpoChiudi = chiudi.substring(0, fine);
    expect(corpoChiudi, contains('if (premium(context)) return'));
    expect(corpoChiudi, contains('putBoolean("guida_in_auto", false)'));
    expect(corpoChiudi, contains('putBoolean("premium", false)'));
    /* Un «si'» lo scrive solo il Dart. */
    expect(corpoChiudi, isNot(contains('true)')));
  });
}
