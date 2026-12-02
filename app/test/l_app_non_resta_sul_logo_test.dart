/// L'app non resta sul marchio per sempre.
///
/// Dal campo: l'attesa dell'avvio — il marchio sul fondo scuro — ferma, «non
/// si ricollega», e se ne usciva solo riavviando il telefono. Il portone
/// passava a «pronto» solo dopo aver aperto **tutto** il filo con la casa: se
/// quell'apertura non finiva, o lanciava, «pronto» non arrivava piu'. E nella
/// versione col navigatore in auto il motore resta acceso fra un'apertura e
/// l'altra, quindi ogni apertura ritrovava la stessa attesa ferma.
///
/// Qui si prova quello che c'e' adesso: un filo che non risponde ha un tetto,
/// un filo che lancia non ferma niente, e l'elenco delle case — che invece si
/// aspetta, perche' senza la home direbbe «aggiungi una casa» a chi ce l'ha —
/// si riprova finche' non si legge.
library;

import 'dart:async';
import 'dart:ui' show AccessibilityFeatures;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/casa/dispensa/dispensa.dart';
import 'package:gdahome/casa/impostazioni.dart';
import 'package:gdahome/casa/la_guardia.dart';
import 'package:gdahome/licenza/licenza.dart';
import 'package:gdahome/main.dart';
import 'package:gdahome/misure/diario_dell_avvio.dart';
import 'package:gdahome/schermate/caricamento.dart';

/// Un filo che fa quello che gli si dice: non rispondere mai, o lanciare.
class _FiloStorto extends Collegamento {
  _FiloStorto(Cassaforte cassaforte, {this.lancia = false})
    : super(
        archivio: ArchivioDelleCase(cassaforte),
        licenza: GestoreLicenza(chiave: ''),
      );

  final bool lancia;
  int aperture = 0;

  @override
  Future<void> apri({bool forza = false}) {
    aperture += 1;
    if (lancia) return Future.error(StateError('la licenza non si legge'));
    return Completer<void>().future;
  }
}

/// Una cassaforte che le prime [quanteNo] volte non si apre: il portachiavi
/// del telefono che dice di no (succede, e non sempre per sempre).
class _CassaforteRitrosa extends CassaforteInMemoria {
  _CassaforteRitrosa(this.quanteNo);
  int quanteNo;

  @override
  Future<String?> leggi(String chiave) async {
    if (quanteNo > 0) {
      quanteNo -= 1;
      throw StateError('il portachiavi non risponde');
    }
    return super.leggi(chiave);
  }
}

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

Widget _ilPortone(Collegamento filo) => MaterialApp(
  home: Portone(
    cassaforte: CassaforteInMemoria(),
    collegamento: filo,
    guardia: const NessunaGuardia(),
    impostazioni: Impostazioni(
      sulTelefono: true,
      android: true,
      dispensa: DispensaInMemoria(),
    ),
    attesaDelFilo: const Duration(seconds: 3),
  ),
);

final _attesa = find.byType(CaricamentoDellaPlancia);
final _benvenuto = find.text('Colleghiamo la casa');

void main() {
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

  testWidgets('un filo che non risponde ha un tetto: poi l\'app si vede', (
    tester,
  ) async {
    final filo = _FiloStorto(CassaforteInMemoria());
    await tester.pumpWidget(_ilPortone(filo));
    await tester.pump();
    expect(_attesa, findsOneWidget, reason: 'prima si aspetta, come sempre');

    await tester.pump(const Duration(seconds: 2));
    expect(_attesa, findsOneWidget, reason: 'il tetto non è ancora scaduto');

    await tester.pump(const Duration(seconds: 2));
    await tester.pump();
    expect(_attesa, findsNothing);
    expect(_benvenuto, findsOneWidget, reason: 'nessuna casa: il benvenuto');
    expect(filo.aperture, 1);
    expect(DiarioDellAvvio.io.ultimo, 'portone: pronto');
  });

  testWidgets('un filo che lancia non ferma l\'app sull\'attesa', (
    tester,
  ) async {
    final filo = _FiloStorto(CassaforteInMemoria(), lancia: true);
    await tester.pumpWidget(_ilPortone(filo));
    await tester.pump();
    await tester.pump();
    expect(_attesa, findsNothing);
    expect(_benvenuto, findsOneWidget);
    expect(
      DiarioDellAvvio.io.riassunto,
      contains('portone: il filo, Bad state: la licenza non si legge'),
    );
  });

  testWidgets(
    'le case che non si leggono si aspettano, e si riprovano finché si '
    'leggono: mai il benvenuto a chi una casa ce l\'ha',
    (tester) async {
      final filo = _FiloStorto(_CassaforteRitrosa(2), lancia: true);
      await tester.pumpWidget(_ilPortone(filo));
      await tester.pump();
      await tester.pump();
      expect(_benvenuto, findsNothing);
      expect(_attesa, findsOneWidget);
      expect(filo.archivio.aperto, isFalse);

      /* Due secondi, e si riprova: il portachiavi dice ancora di no. */
      await tester.pump(const Duration(seconds: 2));
      await tester.pump();
      expect(_benvenuto, findsNothing);
      expect(filo.archivio.aperto, isFalse);

      /* Quattro, e stavolta si legge. */
      await tester.pump(const Duration(seconds: 4));
      await tester.pump();
      await tester.pump();
      expect(filo.archivio.aperto, isTrue);
      expect(_benvenuto, findsOneWidget);
      expect(
        DiarioDellAvvio.io.riassunto,
        contains('portone: le case non si leggono ancora'),
      );
    },
  );
}
