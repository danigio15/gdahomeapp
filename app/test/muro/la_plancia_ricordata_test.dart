/// La plancia ricordata: il pannello a muro che parte senza aspettare il filo.
///
/// «NSPanel ci mette 56 secondi per riavviarsi.» Una parte di quel tempo era
/// l'app ferma sull'attesa finche' la casa non aveva risposto a «dove sta la
/// plancia?»: una domanda la cui risposta, da un'accensione all'altra, e'
/// quasi sempre la stessa. Adesso la risposta si tiene da parte
/// (`plancia/memoria_della_plancia.dart`), e la pagina comincia da li'.
///
/// Qui si prova quello che la rende sicura: che la casa, appena risponde,
/// vince sempre sulla memoria — una plancia cambiata, tolta, non piu' di chi
/// guarda — e che senza memoria non cambia niente.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:ui' show AccessibilityFeatures;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/casa/archivio_delle_case.dart';
import 'package:gdahome/casa/casa_conosciuta.dart';
import 'package:gdahome/casa/cassaforte.dart';
import 'package:gdahome/casa/collegamento.dart';
import 'package:gdahome/casa/dispensa/dispensa.dart';
import 'package:gdahome/casa/impostazioni.dart';
import 'package:gdahome/casa/la_guardia.dart';
import 'package:gdahome/licenza/licenza.dart';
import 'package:gdahome/main.dart';
import 'package:gdahome/misure/diario_dell_avvio.dart';
import 'package:gdahome/muro/plancia_ricordata.dart';
import 'package:gdahome/muro/sul_muro.dart';
import 'package:gdahome/plancia/memoria_della_plancia.dart';
import 'package:gdahome/plancia/pannello.dart';
import 'package:gdahome/plancia/servitore_qui/qui.dart';
import 'package:gdahome/ponte/filo.dart';
import 'package:gdahome/ponte/indirizzo.dart';
import 'package:gdahome/ponte/sonda.dart';
import 'package:gdahome/schermate/plancia_vera.dart';

import '../ponte/ponte_finto.dart';

/// Una memoria che sta in una mappa, e conta quante volte la si scrive.
class _MemoriaFinta implements MemoriaDellaPlancia {
  final Map<String, Object?> cose = {};
  final List<(String, Object?)> scritte = [];

  @override
  Object? leggi(String casa) => cose[casa];

  @override
  void scrivi(String casa, Object? risposta) {
    scritte.add((casa, risposta));
    if (risposta == null) {
      cose.remove(casa);
    } else {
      cose[casa] = risposta;
    }
  }
}

/// La plancia di ieri: un'altra impronta, cioe' un altro add-on.
Map<String, dynamic> _diIeri() =>
    PonteFinto.planciaNelPonte(base: '/dashboardmodern_static/ieri5678');

Future<void> _finoA(
  bool Function() condizione, {
  Duration entro = const Duration(seconds: 5),
}) async {
  final fine = DateTime.now().add(entro);
  while (DateTime.now().isBefore(fine)) {
    if (condizione()) return;
    await Future<void>.delayed(const Duration(milliseconds: 10));
  }
  throw StateError('l\'attesa è scaduta');
}

/// La plancia vera, senza WebView: quanto basta al portone per disegnarla.
class _PlanciaFinta extends FabbricaDellaPlancia {
  @override
  Future<ServitoreDiQuestoSistema?> servitore(
    Filo? Function() filo, {
    String lingua = 'it',
  }) async => _ServitoreFinto();

  @override
  Widget riquadro(
    Uri pagina, {
    required Key chiave,
    required VoidCallback quandoCaricata,
    required void Function(String perche) quandoFallisce,
    bool ibrido = false,
    ({double alto, double basso}) margini = (alto: 0, basso: 0),
    void Function(String pagina)? quandoCambiaPagina,
    void Function()? quandoChiedeIlMenu,
    VoidCallback? quandoSiVede,
    VoidCallback? quandoHaIlVelo,
    void Function(String foto)? quandoFotografaLaCasa,
    void Function(String persona)? quandoApreLaPersona,
  }) => Center(key: chiave, child: Text('LA PLANCIA $pagina'));
}

class _ServitoreFinto implements ServitoreDiQuestoSistema {
  @override
  Uri paginaDi(PannelloDellaPlancia pannello, {String casa = ''}) =>
      Uri.parse('http://127.0.0.1:1${pannello.percorsoDellaPagina('it')}');

  @override
  Uri indirizzoDi(String percorso, {Map<String, String> domande = const {}}) =>
      Uri.parse('http://127.0.0.1:1$percorso');

  @override
  Future<void> spegni() async {}

  @override
  Future<bool> rimettiInPiedi() async => false;

  @override
  set leggera(bool valore) {}

  @override
  set margini(({double alto, double basso}) quanto) {}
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

void main() {
  group('quello che si ricorda', () {
    test('una plancia dell\'add-on si rilegge uguale a com\'era arrivata', () {
      final arrivata = leggiLaPlanciaDelPonte({
        ...PonteFinto.planciaNelPonte(),
        'titolo': 'Salone',
        'istanza': 'salone',
        'profilo': 'salone',
        'primario': false,
        'configurata': true,
        'velo': 'tenue',
        'testata': 'chiara',
        'plance': [
          {
            'profilo': 'primary',
            'titolo': 'GdAHome',
            'istanza': 'gdahome',
            'primaria': true,
          },
          {
            'profilo': 'salone',
            'titolo': 'Salone',
            'istanza': 'salone',
            'primaria': false,
          },
        ],
      })!;
      /* Passando dal disco: quello che si scrive e' testo. */
      final ricordata = leggiLaPlanciaDelPonte(
        jsonDecode(jsonEncode(arrivata.daRicordare())),
      )!;

      expect(ricordata.base, arrivata.base);
      expect(ricordata.percorso, arrivata.percorso);
      expect(ricordata.titolo, 'Salone');
      expect(ricordata.istanza, 'salone');
      expect(ricordata.profilo, 'salone');
      expect(ricordata.primario, isFalse);
      expect(ricordata.configurata, isTrue);
      expect(ricordata.velo, 'tenue');
      expect(ricordata.testata, 'chiara');
      expect(ricordata.varianti, arrivata.varianti);
      expect(
        [for (final una in ricordata.plance) una.profilo],
        ['primary', 'salone'],
      );
      expect(
        ricordata.percorsoDellaPagina('it', muro: true),
        arrivata.percorsoDellaPagina('it', muro: true),
        reason: 'la pagina che si apre è la stessa',
      );
    });

    test('una plancia trovata fra i pannelli di Home Assistant non si '
        'ricorda', () {
      final daHomeAssistant = leggiIPannelli(PonteFinto.pannelliConLaPlancia());
      expect(daHomeAssistant, isNotNull);
      expect(daHomeAssistant!.daRicordare(), isNull);
    });
  });

  group('sul disco del pannello', () {
    late Directory cartella;
    late File file;

    setUp(() async {
      cartella = await Directory.systemTemp.createTemp('plancia-ricordata');
      file = File('${cartella.path}/$fileDellaPlanciaRicordata');
    });
    tearDown(() => cartella.delete(recursive: true));

    test('quello che si scrive si ritrova alla prossima accensione', () async {
      final prima = await PlanciaRicordata.dalFile(file);
      expect(prima.leggi('casa-1'), isNull);
      prima.scrivi('casa-1', PonteFinto.planciaNelPonte());
      await prima.scritto;

      final dopo = await PlanciaRicordata.dalFile(file);
      expect(
        leggiLaPlanciaDelPonte(dopo.leggi('casa-1'))!.base,
        '/dashboardmodern_static/ponte1234',
      );
      expect(dopo.leggi('casa-2'), isNull, reason: 'ogni casa ha la sua');
    });

    test('la stessa risposta non riscrive il disco', () async {
      final memoria = await PlanciaRicordata.dalFile(file);
      memoria.scrivi('casa-1', PonteFinto.planciaNelPonte());
      await memoria.scritto;
      final scrittoIl = (await file.stat()).modified;
      await file.setLastModified(DateTime(2026, 10, 3, 9));

      memoria.scrivi('casa-1', PonteFinto.planciaNelPonte());
      await memoria.scritto;
      expect(
        (await file.stat()).modified,
        DateTime(2026, 10, 3, 9),
        reason: 'riscritto il ${(await file.stat()).modified} dopo $scrittoIl',
      );

      /* Una diversa si': e' la plancia che e' cambiata. */
      memoria.scrivi('casa-1', _diIeri());
      await memoria.scritto;
      expect((await file.stat()).modified, isNot(DateTime(2026, 10, 3, 9)));
    });

    test('la plancia che la casa non ha più si dimentica', () async {
      final memoria = await PlanciaRicordata.dalFile(file);
      memoria.scrivi('casa-1', PonteFinto.planciaNelPonte());
      memoria.scrivi('casa-1', null);
      await memoria.scritto;
      expect(memoria.leggi('casa-1'), isNull);
      expect((await PlanciaRicordata.dalFile(file)).leggi('casa-1'), isNull);
    });

    test(
      'un file rotto vale come una memoria vuota, e poi si riscrive',
      () async {
        await file.writeAsString('{"casa-1": {"base": "/dashboardmod');
        final memoria = await PlanciaRicordata.dalFile(file);
        expect(memoria.leggi('casa-1'), isNull);

        memoria.scrivi('casa-1', PonteFinto.planciaNelPonte());
        await memoria.scritto;
        expect(
          (await PlanciaRicordata.dalFile(file)).leggi('casa-1'),
          isNotNull,
        );
      },
    );

    test('un file che non è una memoria vale come vuoto', () async {
      await file.writeAsString('["non", "sono", "una", "memoria"]');
      expect((await PlanciaRicordata.dalFile(file)).leggi('casa-1'), isNull);
      await file.writeAsString('{"casa-1": "non una plancia"}');
      expect((await PlanciaRicordata.dalFile(file)).leggi('casa-1'), isNull);
    });
  });

  group('il filo con la casa', () {
    late ArchivioDelleCase archivio;
    late Collegamento collegamento;
    late PonteFinto ponte;
    late _MemoriaFinta memoria;
    late CasaConosciuta casa;

    setUp(() async {
      archivio = ArchivioDelleCase(CassaforteInMemoria());
      await archivio.apri();
      ponte = await PonteFinto.alza();
      casa = await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: ponte.indirizzo,
      );
      memoria = _MemoriaFinta();
    });

    tearDown(() async {
      await collegamento.chiudi();
      await ponte.spegni();
    });

    Sonda sondaChe(Set<IndirizzoDelPonte> vivi) => Sonda(
      attesa: const Duration(milliseconds: 200),
      vantaggio: const Duration(milliseconds: 40),
      bussa: (dove) async => vivi.any((uno) => uno.salute == dove),
    );

    /// Apre, e si ferma appena il collegamento dice «in cammino»: prima che
    /// la casa abbia detto qualunque cosa. Rende l'apertura, ancora in corso
    /// (in una lista: un `Future` reso da una funzione asincrona si
    /// aspetterebbe da se').
    Future<List<Future<void>>> apriFinoAInCammino() async {
      final inCammino = collegamento.cambiamenti.firstWhere(
        (_) => collegamento.comeVa == ComeVa.inCammino,
      );
      final aperto = collegamento.apri();
      await inCammino;
      return [aperto];
    }

    test('con la plancia ricordata si sa dove sta prima che la casa '
        'risponda', () async {
      memoria.cose[casa.id] = _diIeri();
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
        memoriaDellaPlancia: memoria,
      );
      final [aperto] = await apriFinoAInCammino();

      expect(collegamento.comeVa, ComeVa.inCammino);
      expect(collegamento.dentro, isFalse);
      expect(collegamento.pannelloLetto, isTrue);
      expect(collegamento.pannelloRicordato, isTrue);
      expect(collegamento.pannello!.base, '/dashboardmodern_static/ieri5678');

      /* E appena la casa risponde vale la sua: l'add-on di oggi. */
      await aperto;
      await _finoA(() => !collegamento.pannelloRicordato);
      expect(collegamento.dentro, isTrue);
      expect(collegamento.pannello!.base, '/dashboardmodern_static/ponte1234');
      expect(
        leggiLaPlanciaDelPonte(memoria.cose[casa.id])!.base,
        '/dashboardmodern_static/ponte1234',
        reason: 'alla prossima accensione si parte da quella di oggi',
      );
    });

    test('la plancia che non è più di chi guarda non resta a schermo, e si '
        'dimentica', () async {
      memoria.cose[casa.id] = PonteFinto.planciaNelPonte();
      ponte.nientePerTe = true;
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
        memoriaDellaPlancia: memoria,
      );
      final [aperto] = await apriFinoAInCammino();
      expect(collegamento.pannelloRicordato, isTrue);

      await aperto;
      await _finoA(() => !collegamento.pannelloRicordato);
      expect(collegamento.pannello, isNull);
      expect(collegamento.nessunaPlanciaPerMe, isTrue);
      expect(memoria.cose, isEmpty);
    });

    test(
      'l\'add-on che la plancia non ce l\'ha più la fa dimenticare',
      () async {
        memoria.cose[casa.id] = PonteFinto.planciaNelPonte();
        ponte.planciaDelPonte = null;
        ponte.pannelli = null;
        collegamento = Collegamento(
          archivio: archivio,
          sonda: sondaChe({ponte.indirizzo}),
          memoriaDellaPlancia: memoria,
        );
        await collegamento.apri();
        await _finoA(() => !collegamento.pannelloRicordato);
        expect(collegamento.pannello, isNull);
        expect(collegamento.pannelloLetto, isTrue);
        expect(memoria.cose, isEmpty);
      },
    );

    test('la casa che non si trova lascia la memoria com\'è', () async {
      memoria.cose[casa.id] = PonteFinto.planciaNelPonte();
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({}),
        memoriaDellaPlancia: memoria,
      );
      await collegamento.apri();
      await _finoA(() => collegamento.comeVa == ComeVa.irraggiungibile);

      expect(collegamento.pannelloRicordato, isTrue);
      expect(collegamento.pannello, isNotNull);
      expect(memoria.scritte, isEmpty);
      expect(memoria.cose[casa.id], isNotNull);
    });

    test('una memoria che non si legge più come una plancia vale come '
        'vuota', () async {
      memoria.cose[casa.id] = {'base': '/altrove/qualcosa'};
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
        memoriaDellaPlancia: memoria,
      );
      final [aperto] = await apriFinoAInCammino();
      expect(collegamento.pannelloLetto, isFalse);
      expect(collegamento.pannelloRicordato, isFalse);
      await aperto;
      await _finoA(() => collegamento.pannelloLetto);
      expect(collegamento.pannello!.base, '/dashboardmodern_static/ponte1234');
    });

    test('senza memoria è tutto com\'era: la plancia si sa quando la casa '
        'la dice', () async {
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
      );
      final [aperto] = await apriFinoAInCammino();
      expect(collegamento.pannelloLetto, isFalse);
      expect(collegamento.pannelloRicordato, isFalse);
      expect(collegamento.pannello, isNull);

      await aperto;
      await _finoA(() => collegamento.pannelloLetto);
      expect(collegamento.pannelloRicordato, isFalse);
      expect(collegamento.pannello!.base, '/dashboardmodern_static/ponte1234');
    });

    test('la prima accensione riempie la memoria', () async {
      collegamento = Collegamento(
        archivio: archivio,
        sonda: sondaChe({ponte.indirizzo}),
        memoriaDellaPlancia: memoria,
      );
      await collegamento.apri();
      await _finoA(() => collegamento.pannelloLetto);
      expect(collegamento.pannelloRicordato, isFalse);
      expect(
        leggiLaPlanciaDelPonte(memoria.cose[casa.id])!.base,
        '/dashboardmodern_static/ponte1234',
      );
    });
  });

  group('il portone', () {
    setUp(() {
      TestWidgetsFlutterBinding
              .instance
              .platformDispatcher
              .accessibilityFeaturesTestValue =
          const _SenzaMovimento();
      partenzaDelMuro = DateTime.now();
    });
    tearDown(() {
      TestWidgetsFlutterBinding.instance.platformDispatcher
          .clearAccessibilityFeaturesTestValue();
      sulMuro = false;
    });

    /// Un portone con una casa che non risponde ancora: la sonda bussa e
    /// resta li', finche' la prova non dice [arriva].
    Future<({Collegamento filo, Completer<bool> arriva, Widget portone})>
    ilPortone({required MemoriaDellaPlancia? memoria}) async {
      final cassaforte = CassaforteInMemoria();
      final archivio = ArchivioDelleCase(cassaforte);
      await archivio.apri();
      final casa = await archivio.aggiungi(
        nome: 'Casa',
        segno: segnoBuono,
        identificativo: chiBuono,
        chiave: chiaveBuona,
        inCasa: IndirizzoDelPonte.leggi('192.0.2.10')!,
      );
      if (memoria is _MemoriaFinta) {
        memoria.cose[casa.id] = PonteFinto.planciaNelPonte();
      }
      final arriva = Completer<bool>();
      final filo = Collegamento(
        archivio: archivio,
        licenza: GestoreLicenza(chiave: ''),
        sonda: Sonda(
          attesa: const Duration(minutes: 1),
          bussa: (_) => arriva.future,
        ),
        memoriaDellaPlancia: memoria,
      );
      return (
        filo: filo,
        arriva: arriva,
        portone: MaterialApp(
          home: Portone(
            cassaforte: cassaforte,
            collegamento: filo,
            plancia: _PlanciaFinta(),
            guardia: const NessunaGuardia(),
            impostazioni: Impostazioni(
              sulTelefono: true,
              android: true,
              dispensa: DispensaInMemoria(),
            ),
            attesaDelFilo: const Duration(seconds: 10),
          ),
        ),
      );
    }

    testWidgets('sul pannello, con la plancia ricordata, non aspetta il filo: '
        'la pagina parte subito', (tester) async {
      sulMuro = true;
      final (:filo, :arriva, :portone) = (await tester.runAsync(
        () => ilPortone(memoria: _MemoriaFinta()),
      ))!;
      await tester.pumpWidget(portone);
      for (var giro = 0; giro < 6; giro += 1) {
        await tester.pump(const Duration(milliseconds: 50));
      }

      expect(filo.dentro, isFalse, reason: 'la casa non ha ancora risposto');
      expect(
        DiarioDellAvvio.io.riassunto,
        contains('portone: la plancia ricordata, il filo arriva'),
      );
      expect(DiarioDellAvvio.io.ultimo, 'portone: pronto');
      expect(find.byType(PlanciaVera), findsOneWidget);
      expect(find.textContaining('LA PLANCIA'), findsOneWidget);

      arriva.complete(false);
      await tester.pumpWidget(const SizedBox());
      await tester.runAsync(filo.chiudi);
      await tester.pump(const Duration(minutes: 2));
    });

    testWidgets('senza memoria aspetta il filo, com\'è sempre stato', (
      tester,
    ) async {
      sulMuro = true;
      final (:filo, :arriva, :portone) = (await tester.runAsync(
        () => ilPortone(memoria: null),
      ))!;
      await tester.pumpWidget(portone);
      for (var giro = 0; giro < 6; giro += 1) {
        await tester.pump(const Duration(milliseconds: 50));
      }

      expect(filo.comeVa, ComeVa.inCammino);
      expect(DiarioDellAvvio.io.ultimo, 'portone: apro il filo');
      expect(find.byType(PlanciaVera), findsNothing);

      arriva.complete(false);
      await tester.pumpWidget(const SizedBox());
      await tester.runAsync(filo.chiudi);
      await tester.pump(const Duration(minutes: 2));
    });
  });
}
