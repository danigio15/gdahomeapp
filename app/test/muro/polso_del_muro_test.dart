/// Il polso di GdAHome Muro: la riga che finisce nel registro di Android, e i
/// conti che ci stanno dentro.
///
/// La legge l'analisi dell'add-on (`leggiIlPolso` in
/// `ponte/src/installatore-pannelli.js`), che dalle ultime due righe fa una
/// velocita'. I nomi dentro la riga sono quindi un patto fra due programmi:
/// se cambiano di qua, di la' i numeri diventano zeri senza dire niente.
library;

import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/misure/lavori.dart';
import 'package:gdahome/misure/polso.dart';
import 'package:gdahome/muro/polso_del_muro.dart';
import 'package:gdahome/plancia/cucitura.dart';
import 'package:gdahome/ponte/filo.dart';
import 'package:gdahome/schermate/misure.dart';

import '../ponte/ponte_finto.dart';

class _PaginaFinta implements VersoLaPagina {
  final arrivati = <Map<String, dynamic>>[];

  @override
  bool get aperta => true;

  @override
  void manda(Uint8List byte) =>
      arrivati.add(jsonDecode(utf8.decode(byte)) as Map<String, dynamic>);

  @override
  Future<void> chiudi() async {}
}

void main() {
  test('la riga porta i conti coi nomi che l\'add-on si aspetta', () {
    Polso.io.azzera();
    Polso.io
      ..busteDallaCasa = 120
      ..caratteriDallaCasa = 70000
      ..messaggiDallaCasa = 121
      ..byteDallaCasa = 130000
      ..messaggiAllaCasa = 4
      ..messaggiAllaPagina = 119
      ..byteAllaPagina = 128000
      ..messaggiDallaPagina = 3
      ..preseDellaPagina = 6
      ..richiesteDellaPagina = 8
      ..scriptNellaPagina = 2
      ..paroleDallaPagina = 1
      ..lettureDeiSensori = 60;
    final riga = jsonDecode(
      rigaDelPolso(
        schermo: const UltimoMinuto(
          fotogrammi: 5,
          lenti: 2,
          uiMedioMs: 20,
          uiMaxMs: 40,
          gpuMedioMs: 9,
          gpuMaxMs: 12,
          blocchi: 3,
          bloccoMaxMs: 210,
        ),
        lavori: const [
          UnLavoro(
            cosa: 'buste aperte qui',
            quante: 120,
            totaleMs: 95,
            maxMs: 4,
          ),
        ],
      ),
    ) as Map<String, dynamic>;
    expect(riga, {
      't': isA<int>(),
      'buste': 120,
      'car': 70000,
      'msg': 121,
      'byte': 130000,
      'su': 4,
      'pag': 119,
      'pag_byte': 128000,
      'pag_su': 3,
      'prese': 6,
      'http': 8,
      'script': 2,
      'parole': 1,
      'sensori': 60,
      'fot': 5,
      'lenti': 2,
      'blocchi': 3,
      'blocco_max': 210,
      'lavori': {
        'buste aperte qui': [120, 95],
      },
    });
    Polso.io.azzera();
  });

  test('un evento dalla casa alla pagina si conta a ogni passo', () async {
    final ponte = await PonteFinto.alza();
    final filo = Filo.fisso(
      indirizzo: ponte.indirizzo,
      segno: segnoBuono,
      chi: chiBuono,
      chiave: chiaveBuona,
    );
    addTearDown(() async {
      await filo.chiudi();
      await ponte.spegni();
    });
    await filo.apri();
    final pagina = _PaginaFinta();
    final cucitura = Cucitura(pagina, () => filoPronto(() => filo));
    unawaited(cucitura.avvia());
    await _finoA(() => pagina.arrivati.isNotEmpty);
    await cucitura.dallaPagina(
      jsonEncode({
        'id': 3,
        'type': 'subscribe_events',
        'event_type': 'state_changed',
      }),
    );
    await _finoA(() => pagina.arrivati.any((uno) => uno['id'] == 3));

    final prima = Map.of(Polso.io.conti);
    final mio =
        ponte.arrivati.lastWhere(
              (uno) => uno['type'] == 'subscribe_events',
            )['id']
            as int;
    ponte.evento(mio, {
      'event_type': 'state_changed',
      'data': {'entity_id': 'sensor.potenza'},
    });
    await _finoA(() => pagina.arrivati.any((uno) => uno['type'] == 'event'));
    final dopo = Polso.io.conti;
    int salito(String cosa) => dopo[cosa]! - prima[cosa]!;

    expect(salito('buste'), 1);
    expect(salito('msg'), 1);
    expect(salito('pag'), 1);
    /* La busta sul filo e il messaggio aperto hanno un peso, e quello che va
     * alla pagina e' lo stesso messaggio col numero della pagina. */
    expect(salito('car'), greaterThan(0));
    expect(salito('byte'), greaterThan(0));
    expect(salito('pag_byte'), greaterThan(0));
    expect(salito('pag_su'), 0);
    cucitura.laPaginaSeNEAndata();
  });

  testWidgets('il giro scrive una riga ogni volta, e non se ne accendono due', (
    tester,
  ) async {
    final righe = <String?>[];
    final prima = debugPrint;
    debugPrint = (String? riga, {int? wrapWidth}) => righe.add(riga);
    try {
      accendiIlPolsoDelMuro(ogni: const Duration(seconds: 10));
      accendiIlPolsoDelMuro(ogni: const Duration(seconds: 10));
      await tester.pump(const Duration(seconds: 35));
      spegniIlPolsoDelMuro();
      await tester.pump(const Duration(seconds: 30));
    } finally {
      debugPrint = prima;
      spegniIlPolsoDelMuro();
    }
    expect(righe, hasLength(3));
    expect(righe.first, startsWith('GdAHome Muro: polso {'));
    final letta = jsonDecode(
      righe.first!.substring('GdAHome Muro: polso '.length),
    ) as Map<String, dynamic>;
    expect(letta.keys, [
      't',
      'buste',
      'car',
      'msg',
      'byte',
      'su',
      'pag',
      'pag_byte',
      'pag_su',
      'prese',
      'http',
      'script',
      'parole',
      'sensori',
      'fot',
      'lenti',
      'blocchi',
      'blocco_max',
      'lavori',
    ]);
  });
}

Future<void> _finoA(
  bool Function() condizione, {
  Duration entro = const Duration(seconds: 5),
}) async {
  final fine = DateTime.now().add(entro);
  while (!condizione()) {
    if (DateTime.now().isAfter(fine)) {
      fail('non e\' successo in ${entro.inSeconds} secondi');
    }
    await Future<void>.delayed(const Duration(milliseconds: 20));
  }
}
