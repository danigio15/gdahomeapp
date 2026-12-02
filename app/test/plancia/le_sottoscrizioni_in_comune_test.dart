/// Una sottoscrizione sola per tipo di evento, per tutte le prese della
/// pagina.
///
/// La pagina del pannello apre due prese e su tutte e due chiede
/// `subscribe_events` di `state_changed` — il guscio sulla sua, il broker dei
/// moduli sulla sua. Sul filo erano due sottoscrizioni, e Home Assistant
/// mandava ogni cambio di stato due volte: due buste sul Wi-Fi, due buste da
/// aprire sul filo che disegna, per la stessa pagina. Con l'esperimento
/// acceso (`esperimenti.dart`, `statiCondivisi`) la casa ne vede una, e la
/// cucitura la distribuisce.
///
/// Queste prove tengono ferme le cose che, sbagliate, non si vedono:
///  - ogni presa riceve la risposta e gli eventi **col suo numero**;
///  - la casa la disdice **solo** quando l'ultima presa la lascia, e la
///    disdice davvero — se no ogni cambio continuerebbe ad arrivare per
///    nessuno;
///  - spento l'esperimento, tutto va com'e' sempre andato.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/esperimenti.dart';
import 'package:gdahome/misure/polso.dart';
import 'package:gdahome/plancia/cucitura.dart';
import 'package:gdahome/ponte/filo.dart';

import '../ponte/ponte_finto.dart';

class _PaginaFinta implements VersoLaPagina {
  final arrivati = <Map<String, dynamic>>[];
  bool chiusa = false;

  @override
  bool get aperta => !chiusa;

  @override
  void manda(Uint8List byte) =>
      arrivati.add(jsonDecode(utf8.decode(byte)) as Map<String, dynamic>);

  @override
  Future<void> chiudi() async => chiusa = true;

  Iterable<Map<String, dynamic>> get eventi =>
      arrivati.where((uno) => uno['type'] == 'event');
}

const _abbonati = {'type': 'subscribe_events', 'event_type': 'state_changed'};

void main() {
  late PonteFinto ponte;
  late Filo filo;

  setUp(() async {
    accendiLEsperimento(statiCondivisi);
    ponte = await PonteFinto.alza();
    filo = Filo.fisso(
      indirizzo: ponte.indirizzo,
      segno: segnoBuono,
      chi: chiBuono,
      chiave: chiaveBuona,
      attesaMassima: const Duration(milliseconds: 80),
    );
    await filo.apri();
  });

  tearDown(() async {
    accendiLEsperimento(statiCondivisi, acceso: false);
    await filo.chiudi();
    await ponte.spegni();
  });

  Future<(_PaginaFinta, Cucitura)> unaPresa() async {
    final pagina = _PaginaFinta();
    final cucitura = Cucitura(pagina, () => filoPronto(() => filo));
    unawaited(cucitura.avvia());
    await _finoA(() => pagina.arrivati.isNotEmpty);
    return (pagina, cucitura);
  }

  List<Map<String, dynamic>> chieste(String tipo) =>
      ponte.arrivati.where((uno) => uno['type'] == tipo).toList();

  test('due prese, una sottoscrizione: e a ognuna il suo numero', () async {
    final (guscio, cucituraDelGuscio) = await unaPresa();
    final (broker, cucituraDelBroker) = await unaPresa();

    await cucituraDelGuscio.dallaPagina(jsonEncode({'id': 3, ..._abbonati}));
    await cucituraDelBroker.dallaPagina(
      jsonEncode({'id': 150001, ..._abbonati}),
    );
    await _finoA(
      () =>
          guscio.arrivati.any((uno) => uno['id'] == 3) &&
          broker.arrivati.any((uno) => uno['id'] == 150001),
    );

    /* La casa ne ha vista una sola. */
    expect(chieste('subscribe_events'), hasLength(1));
    /* E tutte e due le prese hanno il loro si', come da Home Assistant. */
    for (final (pagina, suo) in [(guscio, 3), (broker, 150001)]) {
      final si = pagina.arrivati.singleWhere((uno) => uno['id'] == suo);
      expect(si['type'], 'result');
      expect(si['success'], isTrue);
    }

    /* Un cambio di stato: una busta dalla casa, e arriva a tutte e due. */
    final mio = chieste('subscribe_events').single['id'] as int;
    final buste = Polso.io.busteDallaCasa;
    ponte.evento(mio, {
      'event_type': 'state_changed',
      'data': {'entity_id': 'light.sala'},
    });
    await _finoA(() => guscio.eventi.isNotEmpty && broker.eventi.isNotEmpty);
    expect(Polso.io.busteDallaCasa - buste, 1);
    expect(guscio.eventi.single['id'], 3);
    expect(broker.eventi.single['id'], 150001);
    expect(guscio.eventi.single['event']['data']['entity_id'], 'light.sala');
    expect(broker.eventi.single['event']['data']['entity_id'], 'light.sala');
  });

  test('chi arriva dopo trova il sì già detto, e gli eventi', () async {
    final (prima, cucituraDiPrima) = await unaPresa();
    await cucituraDiPrima.dallaPagina(jsonEncode({'id': 3, ..._abbonati}));
    await _finoA(() => prima.arrivati.any((uno) => uno['id'] == 3));

    final (dopo, cucituraDiDopo) = await unaPresa();
    await cucituraDiDopo.dallaPagina(jsonEncode({'id': 8, ..._abbonati}));
    await _finoA(() => dopo.arrivati.any((uno) => uno['id'] == 8));
    expect(dopo.arrivati.last['success'], isTrue);
    expect(chieste('subscribe_events'), hasLength(1));

    ponte.evento(chieste('subscribe_events').single['id'] as int, {
      'event_type': 'state_changed',
    });
    await _finoA(() => dopo.eventi.isNotEmpty && prima.eventi.isNotEmpty);
    expect(dopo.eventi.single['id'], 8);
  });

  test('la casa la disdice solo con l\'ultima presa', () async {
    final (guscio, cucituraDelGuscio) = await unaPresa();
    final (broker, cucituraDelBroker) = await unaPresa();
    await cucituraDelGuscio.dallaPagina(jsonEncode({'id': 3, ..._abbonati}));
    await cucituraDelBroker.dallaPagina(jsonEncode({'id': 4, ..._abbonati}));
    await _finoA(
      () =>
          guscio.arrivati.any((uno) => uno['id'] == 3) &&
          broker.arrivati.any((uno) => uno['id'] == 4),
    );
    final mio = chieste('subscribe_events').single['id'] as int;

    /* Una presa se ne va: l'altra ascolta ancora, e la casa non sa niente. */
    cucituraDelBroker.laPaginaSeNEAndata();
    await Future<void>.delayed(const Duration(milliseconds: 120));
    expect(chieste('unsubscribe_events'), isEmpty);
    ponte.evento(mio, {'event_type': 'state_changed'});
    await _finoA(() => guscio.eventi.isNotEmpty);
    expect(broker.eventi, isEmpty);

    /* Se ne va anche l'ultima: adesso si disdice, e quella giusta. */
    await cucituraDelGuscio.abbandona();
    await _finoA(() => chieste('unsubscribe_events').isNotEmpty);
    expect(chieste('unsubscribe_events').single['subscription'], mio);
  });

  test('la pagina che disdice da sé lascia viva quella delle altre', () async {
    final (guscio, cucituraDelGuscio) = await unaPresa();
    final (broker, cucituraDelBroker) = await unaPresa();
    await cucituraDelGuscio.dallaPagina(jsonEncode({'id': 3, ..._abbonati}));
    await cucituraDelBroker.dallaPagina(jsonEncode({'id': 4, ..._abbonati}));
    await _finoA(
      () =>
          guscio.arrivati.any((uno) => uno['id'] == 3) &&
          broker.arrivati.any((uno) => uno['id'] == 4),
    );
    final mio = chieste('subscribe_events').single['id'] as int;

    await cucituraDelBroker.dallaPagina(
      jsonEncode({'id': 5, 'type': 'unsubscribe_events', 'subscription': 4}),
    );
    await _finoA(() => broker.arrivati.any((uno) => uno['id'] == 5));
    expect(broker.arrivati.last['success'], isTrue);
    expect(chieste('unsubscribe_events'), isEmpty);

    ponte.evento(mio, {'event_type': 'state_changed'});
    await _finoA(() => guscio.eventi.isNotEmpty);
    expect(broker.eventi, isEmpty);

    /* E disdetta dall'ultima, arriva alla casa col numero del filo. */
    await cucituraDelGuscio.dallaPagina(
      jsonEncode({'id': 6, 'type': 'unsubscribe_events', 'subscription': 3}),
    );
    await _finoA(() => chieste('unsubscribe_events').isNotEmpty);
    expect(chieste('unsubscribe_events').single['subscription'], mio);
    /* Chi si riabbona dopo ne fa una nuova. */
    await cucituraDelGuscio.dallaPagina(jsonEncode({'id': 7, ..._abbonati}));
    await _finoA(() => guscio.arrivati.any((uno) => uno['id'] == 7));
    expect(chieste('subscribe_events'), hasLength(2));
  });

  test('tipi di evento diversi restano sottoscrizioni diverse', () async {
    final (pagina, cucitura) = await unaPresa();
    await cucitura.dallaPagina(jsonEncode({'id': 3, ..._abbonati}));
    await cucitura.dallaPagina(
      jsonEncode({
        'id': 4,
        'type': 'subscribe_events',
        'event_type': 'dashboardmodern_config',
      }),
    );
    await _finoA(
      () => pagina.arrivati.where((uno) => uno['type'] == 'result').length == 2,
    );
    expect(chieste('subscribe_events'), hasLength(2));
  });

  test('solo il subscribe_events nudo si mette in comune', () {
    expect(Cucitura.siMetteInComune(Map.of(_abbonati)), isTrue);
    /* Senza tipo di evento («tutti»), o con altro dentro: per conto suo. */
    expect(Cucitura.siMetteInComune({'type': 'subscribe_events'}), isFalse);
    expect(
      Cucitura.siMetteInComune({..._abbonati, 'entity_ids': <String>[]}),
      isFalse,
    );
    expect(
      Cucitura.siMetteInComune({
        'type': 'subscribe_entities',
        'event_type': 'state_changed',
      }),
      isFalse,
    );
  });

  test('dopo una caduta del filo si ricomincia da capo', () async {
    final (prima, cucituraDiPrima) = await unaPresa();
    await cucituraDiPrima.dallaPagina(jsonEncode({'id': 3, ..._abbonati}));
    await _finoA(() => prima.arrivati.any((uno) => uno['id'] == 3));

    /* Il filo cade e torna: la presa di prima si chiude, come sempre, e la
     * sottoscrizione di prima Home Assistant l'ha dimenticata. */
    for (final presa in List.of(ponte.prese)) {
      presa.chiudi();
    }
    await _finoA(() => prima.chiusa);
    await _finoA(() => filo.dentro, entro: const Duration(seconds: 8));

    final (dopo, cucituraDiDopo) = await unaPresa();
    await cucituraDiDopo.dallaPagina(jsonEncode({'id': 3, ..._abbonati}));
    await _finoA(() => dopo.arrivati.any((uno) => uno['id'] == 3));
    /* Una nuova, chiesta davvero: non quella di prima, che non c'e' piu'. */
    expect(chieste('subscribe_events'), hasLength(2));
    /* E quella di prima non si disdice sul filo nuovo, dove non esiste. */
    expect(chieste('unsubscribe_events'), isEmpty);
  });

  test('spento l\'esperimento, ogni presa ha la sua', () async {
    accendiLEsperimento(statiCondivisi, acceso: false);
    final (guscio, cucituraDelGuscio) = await unaPresa();
    final (broker, cucituraDelBroker) = await unaPresa();
    await cucituraDelGuscio.dallaPagina(jsonEncode({'id': 3, ..._abbonati}));
    await cucituraDelBroker.dallaPagina(jsonEncode({'id': 4, ..._abbonati}));
    await _finoA(
      () =>
          guscio.arrivati.any((uno) => uno['id'] == 3) &&
          broker.arrivati.any((uno) => uno['id'] == 4),
    );
    expect(chieste('subscribe_events'), hasLength(2));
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
