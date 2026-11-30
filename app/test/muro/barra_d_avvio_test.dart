/// La barra dell'accensione del pannello (`muro/barra_d_avvio.dart`).
///
/// Una barra sola dall'accensione alla plancia, disegnata prima
/// dall'animazione d'avvio di Android e poi dall'app: qui si tiene fermo che
/// la curva e' quella dell'animazione, che i passi veri la spingono avanti
/// senza mai farla tornare indietro, che al 100% ci arriva solo quando la
/// plancia si vede, e che ripartendo lontano dall'accensione parte dal 10%.
library;

import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/muro/attesa_del_muro.dart';
import 'package:gdahome/muro/barra_d_avvio.dart';
import 'package:gdahome/muro/sul_muro.dart';
import 'package:gdahome/schermate/caricamento.dart';

/// La misura di un PNG, dalla sua intestazione.
Size _misuraDelPng(String file) {
  final dati = ByteData.sublistView(File(file).readAsBytesSync());
  return Size(dati.getUint32(16).toDouble(), dati.getUint32(20).toDouble());
}

void main() {
  group('la curva dell\'accensione', () {
    test('la stessa dell\'animazione d\'avvio', () {
      /* I punti che si vedono sul 120: l'animazione a 5 s, Android pronto a
       * 22, la fine della parte che cresce a 30, la plancia a 47. */
      expect(avanzamentoDellAccensione(0), 0);
      expect(avanzamentoDellAccensione(5), closeTo(0.183, 0.001));
      expect(avanzamentoDellAccensione(22), closeTo(0.569, 0.001));
      expect(avanzamentoDellAccensione(30), closeTo(0.669, 0.001));
      expect(avanzamentoDellAccensione(47), closeTo(0.794, 0.001));
    });

    test('cresce sempre e non arriva mai al 90%', () {
      var prima = -1.0;
      for (var t = 0.0; t < 600; t += 0.5) {
        final p = avanzamentoDellAccensione(t);
        expect(p, greaterThan(prima));
        expect(p, lessThan(0.9));
        prima = p;
      }
    });
  });

  group('l\'avanzamento dell\'avvio', () {
    test('appena acceso continua l\'animazione da dove era', () {
      final avvio = AvanzamentoDellAvvio(accesoDa: 24);
      expect(avvio.accesoDa, 24);
      expect(avvio.valore(0), avanzamentoDellAccensione(24));
      expect(avvio.valore(10), closeTo(avanzamentoDellAccensione(34), 1e-9));
    });

    test('ogni passo vero la spinge avanti', () {
      final avvio = AvanzamentoDellAvvio(accesoDa: 25);
      final prima = avvio.valore(5);
      avvio.passo(PassoDellAvvio.servitorePronto);
      final dopoIlServitore = avvio.valore(5);
      expect(dopoIlServitore, greaterThan(prima));
      avvio.passo(PassoDellAvvio.paginaComincia);
      final dopoLaPagina = avvio.valore(5);
      expect(dopoLaPagina, greaterThan(dopoIlServitore));
      avvio.passo(PassoDellAvvio.paginaCaricata);
      expect(avvio.valore(5), greaterThan(dopoLaPagina));
    });

    test('un passo conta una volta sola', () {
      final avvio = AvanzamentoDellAvvio(accesoDa: 25);
      avvio.passo(PassoDellAvvio.paginaComincia);
      final una = avvio.valore(3);
      avvio.passo(PassoDellAvvio.paginaComincia);
      expect(avvio.valore(3), una);
    });

    test('non torna mai indietro', () {
      final avvio = AvanzamentoDellAvvio(accesoDa: 30);
      avvio.passo(PassoDellAvvio.paginaCaricata);
      final avanti = avvio.valore(20);
      /* Un tempo di prima (un orologio che si rimette) non la riporta
       * indietro. */
      expect(avvio.valore(0), avanti);
      expect(avvio.valore(-5), avanti);
      var prima = avanti;
      for (var t = 20.0; t < 200; t += 1) {
        final adesso = avvio.valore(t);
        expect(adesso, greaterThanOrEqualTo(prima));
        prima = adesso;
      }
    });

    test('al 100% solo quando la plancia si vede', () {
      final avvio = AvanzamentoDellAvvio(accesoDa: 23);
      for (final passo in PassoDellAvvio.values) {
        avvio.passo(passo);
      }
      /* Con tutti i passi e dieci minuti di attesa, un pezzo resta. */
      expect(avvio.valore(600), lessThanOrEqualTo(massimoPrimaDellaPlancia));
      expect(avvio.finito, isFalse);
      avvio.finisci();
      expect(avvio.finito, isTrue);
      expect(avvio.valore(600), 1);
      expect(avvio.valore(0), 1);
    });

    test('l\'avvio del 120: dalla barra dell\'animazione alla plancia', () {
      /* I tempi misurati: l'app comincia a contare a ~24 s, il servitore a
       * ~30, la pagina a ~31, caricata a ~42, la plancia a ~46. */
      final avvio = AvanzamentoDellAvvio(accesoDa: 24);
      expect(avvio.valore(0), closeTo(0.60, 0.01));
      avvio.passo(PassoDellAvvio.servitorePronto);
      avvio.passo(PassoDellAvvio.paginaComincia);
      expect(avvio.valore(7), closeTo(0.74, 0.01));
      avvio.passo(PassoDellAvvio.paginaCaricata);
      expect(avvio.valore(18), closeTo(0.86, 0.01));
      avvio.finisci();
      expect(avvio.valore(22), 1);
    });

    test('senza i secondi dall\'accensione parte dal 10%', () {
      final avvio = AvanzamentoDellAvvio();
      expect(avvio.accesoDa, isNull);
      expect(avvio.valore(0), closeTo(partenzaSenzaAccensione, 1e-9));
      /* E va avanti: col tempo piano, coi passi di piu'. */
      final dopo = avvio.valore(10);
      expect(dopo, greaterThan(partenzaSenzaAccensione));
      avvio.passo(PassoDellAvvio.servitorePronto);
      expect(avvio.valore(10), greaterThan(dopo));
    });

    test('ripartendo molto dopo l\'accensione parte dal 10%', () {
      /* Un aggiornamento, una caduta: l'animazione d'avvio non c'e' stata
       * da poco, e la barra non la continua. */
      final tardi = AvanzamentoDellAvvio(accesoDa: oltreLAccensione + 1);
      expect(tardi.accesoDa, isNull);
      expect(tardi.valore(0), closeTo(partenzaSenzaAccensione, 1e-9));
      expect(
        AvanzamentoDellAvvio(accesoDa: 3600).valore(0),
        closeTo(partenzaSenzaAccensione, 1e-9),
      );
      /* Un numero senza senso, lo stesso. */
      expect(AvanzamentoDellAvvio(accesoDa: -4).accesoDa, isNull);
      /* Al limite ancora la continua. */
      expect(
        AvanzamentoDellAvvio(accesoDa: oltreLAccensione).valore(0),
        avanzamentoDellAccensione(oltreLAccensione),
      );
    });
  });

  group('i secondi dall\'accensione, da Android', () {
    const canale = MethodChannel('gdahome/pannello');
    TestWidgetsFlutterBinding.ensureInitialized();

    tearDown(() {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(canale, null);
      BarraDellAvvio.perProva();
    });

    test('il pannello li dice: la barra riparte da li\'', () async {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(canale, (chiamata) async {
            expect(chiamata.method, 'acceso');
            return 26000;
          });
      await BarraDellAvvio.leggiLAccensione();
      expect(
        BarraDellAvvio.valore,
        closeTo(avanzamentoDellAccensione(26), 0.01),
      );
      expect(BarraDellAvvio.finita, isFalse);
    });

    test('un\'app di prima non risponde: dal 10%', () async {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(canale, (chiamata) async {
            throw MissingPluginException();
          });
      await BarraDellAvvio.leggiLAccensione();
      expect(BarraDellAvvio.valore, closeTo(partenzaSenzaAccensione, 0.01));
    });

    test('dopo la plancia, un\'altra attesa riparte dal 10%', () {
      BarraDellAvvio.perProva(accesoDa: 40);
      BarraDellAvvio.finisci();
      expect(BarraDellAvvio.valore, 1);
      BarraDellAvvio.ricomincia();
      expect(BarraDellAvvio.finita, isFalse);
      expect(BarraDellAvvio.valore, closeTo(partenzaSenzaAccensione, 0.01));
    });
  });

  group('il disegno', () {
    test('il 120 e l\'86, e gli altri schermi', () {
      expect(
        DisegnoDellAvvio.per(const Size(1334, 750)),
        DisegnoDellAvvio.pannello120,
      );
      expect(
        DisegnoDellAvvio.per(const Size(750, 1334)),
        DisegnoDellAvvio.pannello120,
      );
      expect(
        DisegnoDellAvvio.per(const Size(480, 480)),
        DisegnoDellAvvio.pannello86,
      );
      /* Come sceglie Android la schermata d'avvio: 16:9 e' «long», 16:10
       * no. */
      expect(
        DisegnoDellAvvio.per(const Size(1920, 1080)),
        DisegnoDellAvvio.pannello120,
      );
      expect(
        DisegnoDellAvvio.per(const Size(1280, 800)),
        DisegnoDellAvvio.pannello86,
      );
      expect(
        DisegnoDellAvvio.per(const Size(800, 600)),
        DisegnoDellAvvio.pannello86,
      );
      /* Sul suo pannello un pixel e' un pixel. */
      expect(DisegnoDellAvvio.pannello120.scalaPer(const Size(1334, 750)), 1);
      expect(DisegnoDellAvvio.pannello86.scalaPer(const Size(480, 480)), 1);
      expect(DisegnoDellAvvio.pannello86.scalaPer(const Size(960, 960)), 2);
    });

    test('le misure combaciano con le immagini, centrate sullo schermo', () {
      for (final disegno in [
        DisegnoDellAvvio.pannello120,
        DisegnoDellAvvio.pannello86,
      ]) {
        /* L'immagine e' il riquadro dell'animazione: stessa misura, pari,
         * col centro al centro dello schermo (come la mette Android). */
        expect(_misuraDelPng(disegno.immagine), disegno.riquadro.size);
        expect(disegno.riquadro.center, disegno.schermo.center(Offset.zero));
        expect(disegno.riquadro.width % 2, 0);
        expect(disegno.riquadro.height % 2, 0);
        /* La barra dentro il riquadro, al centro in orizzontale. */
        expect(disegno.riquadro.intersect(disegno.barra), disegno.barra);
        expect(disegno.barra.center.dx, disegno.schermo.width / 2);
      }
      /* E la schermata d'avvio di Android dell'app ha la stessa misura. */
      expect(
        _misuraDelPng(
          'android/app/src/muro/res/drawable-long-nodpi/avvio_muro.png',
        ),
        DisegnoDellAvvio.pannello120.riquadro.size,
      );
      expect(
        _misuraDelPng('android/app/src/muro/res/drawable-nodpi/avvio_muro.png'),
        DisegnoDellAvvio.pannello86.riquadro.size,
      );
    });
  });

  group('l\'attesa sul muro', () {
    setUp(() {
      sulMuro = true;
      BarraDellAvvio.perProva(accesoDa: 30);
    });
    tearDown(() {
      sulMuro = false;
      BarraDellAvvio.perProva();
    });

    Widget banco({required bool su}) => MaterialApp(
      home: Scaffold(
        body: UscitaDelCaricamento(
          su: su,
          child: const CaricamentoDellaPlancia(fase: FaseDelCaricamento.apro),
        ),
      ),
    );

    testWidgets('sul pannello l\'attesa e\' il logo con la barra', (
      tester,
    ) async {
      await tester.pumpWidget(banco(su: true));
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.byType(AttesaDelMuro), findsOneWidget);
      expect(find.byType(DisegnoDelMuro), findsOneWidget);
      /* La barra parte da dove era l'animazione, e non e' piena. */
      expect(
        BarraDellAvvio.mostrato,
        closeTo(avanzamentoDellAccensione(30), 0.02),
      );
      expect(BarraDellAvvio.finita, isFalse);
    });

    testWidgets(
      'la plancia si vede: la barra si riempie e l\'attesa svanisce',
      (tester) async {
        await tester.pumpWidget(banco(su: true));
        await tester.pump(const Duration(milliseconds: 100));
        final prima = BarraDellAvvio.mostrato!;
        await tester.pumpWidget(banco(su: false));
        /* Prima che l'attesa svanisca la barra e' piena, e non e' mai
         * tornata indietro. */
        var ultima = prima;
        for (var i = 0; i < 12; i += 1) {
          await tester.pump(const Duration(milliseconds: 50));
          final adesso = BarraDellAvvio.mostrato!;
          expect(adesso, greaterThanOrEqualTo(ultima));
          ultima = adesso;
        }
        expect(BarraDellAvvio.mostrato, 1);
        expect(BarraDellAvvio.finita, isTrue);
        await tester.pumpAndSettle();
        expect(find.byType(AttesaDelMuro), findsNothing);
      },
    );

    testWidgets('un\'attesa dopo la plancia riparte dal 10%', (tester) async {
      await tester.pumpWidget(banco(su: true));
      await tester.pump(const Duration(milliseconds: 100));
      await tester.pumpWidget(banco(su: false));
      await tester.pumpAndSettle();
      expect(BarraDellAvvio.finita, isTrue);
      /* La pagina si ricarica: il velo torna su. */
      await tester.pumpWidget(banco(su: true));
      await tester.pump(const Duration(milliseconds: 100));
      expect(BarraDellAvvio.finita, isFalse);
      expect(BarraDellAvvio.mostrato, closeTo(partenzaSenzaAccensione, 0.02));
    });

    testWidgets('fuori dal muro l\'attesa e\' quella di sempre', (
      tester,
    ) async {
      sulMuro = false;
      await tester.pumpWidget(banco(su: true));
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.byType(AttesaDelMuro), findsNothing);
      ripartiLAttesa();
    });
  });
}
