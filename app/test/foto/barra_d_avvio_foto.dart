/// Le fotografie dell'attesa sul pannello a muro (`muro/attesa_del_muro.dart`),
/// in pixel veri, da mettere accanto ai fotogrammi dell'animazione d'avvio.
///
/// Non e' una prova: e' un attrezzo per **guardare** che l'app e
/// l'animazione d'avvio di Android (`gdahome-nspanel/os/make_bootanimation.py`)
/// disegnano la stessa barra nello stesso punto. Si lancia a mano:
///
/// ```sh
/// cd app && GDAHOME_FOTO=/una/cartella flutter test test/foto/barra_d_avvio_foto.dart
/// ```
///
/// Escono, in `GDAHOME_FOTO` (di serie `/home/user/render/gdahome-app/`):
///
///  - `muro-<120|86>-<60|85>.png`: lo schermo intero con la barra al 60%
///    (p(24,2 s), un fotogramma dell'animazione: si confrontano al pixel) e
///    all'85%;
///  - `muro-<120|86>-luce.png`: la barra ferma a p(30) col luccichio a meta'
///    passata, come il fotogramma 6 della parte che gira;
///  - `muro-<120|86>-attesa.png`: l'attesa vera dell'app sul muro.
///
/// Il 120 e' 1334x750 a densita' 1,5; l'86 480x480 a densita' 1.
library;

import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/muro/attesa_del_muro.dart';
import 'package:gdahome/muro/barra_d_avvio.dart';
import 'package:gdahome/muro/sul_muro.dart';
import 'package:gdahome/schermate/caricamento.dart';

final _cartella =
    Platform.environment['GDAHOME_FOTO'] ?? '/home/user/render/gdahome-app';

const _schermi = {
  '120': (fisico: Size(1334, 750), densita: 1.5),
  '86': (fisico: Size(480, 480), densita: 1.0),
};

Future<void> _scatta(
  WidgetTester tester,
  GlobalKey cornice,
  String file,
  double densita,
) async {
  final quadro =
      cornice.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  final byte = await tester.runAsync(() async {
    final immagine = await quadro.toImage(pixelRatio: densita);
    final png = await immagine.toByteData(format: ui.ImageByteFormat.png);
    immagine.dispose();
    return png!.buffer.asUint8List();
  });
  File(file)
    ..parent.createSync(recursive: true)
    ..writeAsBytesSync(byte!);
}

void main() {
  for (final schermo in _schermi.entries) {
    final fisico = schermo.value.fisico;
    final densita = schermo.value.densita;
    final disegno = DisegnoDellAvvio.per(fisico);

    testWidgets('la barra del ${schermo.key}', (tester) async {
      tester.view.physicalSize = fisico;
      tester.view.devicePixelRatio = densita;
      addTearDown(tester.view.reset);
      final immagine = await tester.runAsync(
        () => ImmaginiDellAvvio.prepara(disegno),
      );
      final cornice = GlobalKey();
      final quadri = {
        /* p(24,2 s): il fotogramma 96 della parte che cresce. */
        '60': QuadroDelMuro(piena: avanzamentoDellAccensione(24.2)),
        '85': QuadroDelMuro(piena: 0.85),
        /* p(30) e la luce a meta': il fotogramma 6 della parte che gira. */
        'luce': QuadroDelMuro(piena: avanzamentoDellAccensione(30), luce: 0.5),
      };
      for (final quadro in quadri.entries) {
        await tester.pumpWidget(
          RepaintBoundary(
            key: cornice,
            child: ColoredBox(
              color: fondoDelMuro,
              child: DisegnoDelMuro(
                quadro: quadro.value,
                disegno: disegno,
                immagine: immagine,
                fisico: fisico,
                densita: densita,
              ),
            ),
          ),
        );
        await _scatta(
          tester,
          cornice,
          '$_cartella/muro-${schermo.key}-${quadro.key}.png',
          densita,
        );
      }
    });

    testWidgets('l\'attesa vera sul ${schermo.key}', (tester) async {
      tester.view.physicalSize = fisico;
      tester.view.devicePixelRatio = densita;
      addTearDown(tester.view.reset);
      sulMuro = true;
      addTearDown(() => sulMuro = false);
      BarraDellAvvio.perProva(accesoDa: 40);
      await tester.runAsync(() => ImmaginiDellAvvio.prepara(disegno));
      final cornice = GlobalKey();
      await tester.pumpWidget(
        RepaintBoundary(
          key: cornice,
          child: const MaterialApp(
            debugShowCheckedModeBanner: false,
            home: Scaffold(
              body: CaricamentoDellaPlancia(fase: FaseDelCaricamento.apro),
            ),
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 500));
      await _scatta(
        tester,
        cornice,
        '$_cartella/muro-${schermo.key}-attesa.png',
        densita,
      );
      debugPrint(
        'attesa ${schermo.key}: barra al '
        '${(math.min(1, BarraDellAvvio.mostrato ?? 0) * 100).toStringAsFixed(1)}%',
      );
      BarraDellAvvio.perProva();
    });
  }
}
