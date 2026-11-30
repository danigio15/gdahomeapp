/// Il filo che non si pianta: quando la casa si riavvia tante volte di fila.
///
/// Sabato mattina, tredici riavvii dell'add-on uno dietro l'altro: l'app e'
/// rimasta a «sto cercando la casa» finche' non si e' riavviato il telefono,
/// mentre la console della casa diceva il telefono «collegato adesso». Non era
/// un guasto solo: erano quattro posti diversi in cui il filo poteva restare
/// appeso senza piu' un tentativo, e bastava passare da uno qualunque.
///
///  - la presa aperta e la mano stretta, e poi un `auth_ok` che non arriva:
///    li' il battito non c'era ancora, e nessuno guardava il tempo;
///  - il risveglio che rifa' la bussata e lascia viva la presa di prima, che
///    poi, chiudendosi, butta giu' quella nuova;
///  - una lettura rimasta appesa, che teneva ferma la fila dei messaggi di
///    tutte le prese a venire;
///  - la stretta scaduta che lasciava aperta la presa sotto, e la presa
///    cifrata che, chiusa prima d'essere ascoltata, non chiudeva mai la sua.
///
/// Qui ognuno ha la sua prova, e in fondo c'e' quella della mattina intera:
/// il ponte che si riavvia tredici volte, col filo vero.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/ponte/errori.dart';
import 'package:gdahome/ponte/filo.dart';
import 'package:gdahome/ponte/presa.dart';
import 'package:gdahome/ponte/stretta.dart';

import 'ponte_finto.dart';

void main() {
  late PonteFinto ponte;

  setUp(() async => ponte = await PonteFinto.alza());
  tearDown(() async => ponte.spegni());

  test('a mano stretta, una casa che non dice auth_ok non tiene il filo '
      'appeso: si riprova', () async {
    /* La casa si riavvia proprio mentre il telefono entra: il socket resta
     * su, la stretta cifrata e' andata, e poi dall'altra parte non c'e' piu'
     * nessuno. Prima il filo restava a «chiamando» per sempre, senza un
     * tentativo: il battito parte solo da dentro. */
    ponte.zittoDopoLaStretta = true;
    final filo = Filo.fisso(
      indirizzo: ponte.indirizzo,
      segno: segnoBuono,
      chi: chiBuono,
      chiave: chiaveBuona,
      attesaMassima: const Duration(milliseconds: 80),
      attesaDellIngresso: const Duration(milliseconds: 300),
    );
    unawaited(filo.apri(entro: const Duration(seconds: 20)).catchError((_) {}));
    await _finoA(() => ponte.strette.isNotEmpty);

    /* Nessuno chiude niente: e' il filo che deve accorgersene, e ribussare. */
    await _finoA(
      () => ponte.collegamenti >= 2,
      perche: 'il filo doveva ribussare da solo',
    );
    expect(filo.dentro, isFalse);
    expect(filo.ultimeCadute.first, contains('auth_ok'));

    /* E quando la casa torna a rispondere, si entra. */
    ponte.zittoDopoLaStretta = false;
    await _finoA(() => filo.dentro, entro: const Duration(seconds: 5));
    await filo.chiudi();
  });

  test('al risveglio la presa che aspettava si stacca, e la sua chiusura non '
      'butta giù quella nuova', () async {
    ponte.zittoDopoLaStretta = true;
    final filo = Filo.fisso(
      indirizzo: ponte.indirizzo,
      segno: segnoBuono,
      chi: chiBuono,
      chiave: chiaveBuona,
      attesaMassima: const Duration(milliseconds: 80),
      /* Lunga apposta: qui deve essere il risveglio a lasciarla perdere. */
      attesaDellIngresso: const Duration(seconds: 30),
      pazienzaAlRisveglio: const Duration(milliseconds: 50),
    );
    unawaited(filo.apri(entro: const Duration(seconds: 20)).catchError((_) {}));
    await _finoA(() => ponte.strette.length == 1 && ponte.prese.length == 1);
    /* Oltre la pazienza del risveglio: la presa e' montata, e aspetta. */
    await Future<void>.delayed(const Duration(milliseconds: 200));
    final vecchia = ponte.prese.single;

    ponte.zittoDopoLaStretta = false;
    filo.sveglia();
    await _finoA(() => filo.dentro, entro: const Duration(seconds: 5));

    /* La presa di prima l'ha chiusa il telefono: non restano due fili verso
     * la stessa casa. */
    await _finoA(
      () => ponte.prese.length == 1,
      perche: 'la presa di prima doveva essere chiusa dal telefono',
    );
    expect(ponte.prese.single, isNot(same(vecchia)));

    /* E se adesso la casa chiude quella vecchia — il suo tempo per
     * presentarsi e' scaduto — il filo nuovo non ne sa niente. */
    await vecchia.chiudi();
    await Future<void>.delayed(const Duration(milliseconds: 300));
    expect(filo.dentro, isTrue);
    expect(filo.ultimeCadute, isEmpty);
    await filo.chiudi();
  });

  test('una lettura appesa non avvelena il filo: si cade, e la presa nuova '
      'ricomincia da una fila vuota', () async {
    /* L'aiutante che si pianta con un messaggio grande in mano. La casa
     * intanto continua a rispondere ai colpetti, e prima questo bastava a
     * dire il filo vivo: i pong arrivavano e nessuno li leggeva, ne' loro ne'
     * altro. E dopo una caduta la fila restava quella, ferma. */
    var letture = 0;
    final filo = Filo.fisso(
      indirizzo: ponte.indirizzo,
      segno: segnoBuono,
      chi: chiBuono,
      chiave: chiaveBuona,
      battito: const Duration(milliseconds: 40),
      silenzioMassimo: const Duration(milliseconds: 130),
      attesaMassima: const Duration(milliseconds: 60),
      attesaDellaRisposta: const Duration(seconds: 2),
      leggiIGrandi: (Uint8List grezzo) {
        letture += 1;
        /* La prima resta li' e non torna mai. */
        if (letture == 1) return Completer<Object?>().future;
        return Future.value(jsonDecode(utf8.decode(grezzo)));
      },
    );
    await filo.apri();
    expect(ponte.collegamenti, 1);

    ponte.evento(1, {
      'event_type': 'una_cosa_grande',
      'data': {'dentro': 'a' * 20000},
    });
    await _finoA(() => letture == 1);

    await _finoA(
      () => ponte.collegamenti >= 2,
      perche: 'il filo con la fila ferma doveva cadere e ribussare',
    );
    await _finoA(() => filo.dentro, entro: const Duration(seconds: 5));

    /* E sul filo nuovo le risposte tornano. */
    await expectLater(
      filo.chiedi({'type': 'un_comando_che_non_esiste'}),
      throwsA(isA<ComandoRifiutato>()),
    );
    await filo.chiudi();
  });

  group('la stretta di mano', () {
    test('allo scadere chiude la presa che stava sotto', () async {
      final sotto = _PresaMuta();
      await expectLater(
        stringiLaMano(
          sotto,
          chi: chiBuono,
          chiaveDelFilo: chiaveBuona,
          entro: const Duration(milliseconds: 100),
        ),
        throwsA(isA<PonteIrraggiungibile>()),
      );
      await Future<void>.delayed(Duration.zero);
      expect(sotto.chiusa, isTrue, reason: 'nessuno la chiudeva più');
    });

    test(
      'una presa cifrata mai ascoltata si chiude, e chiude quella sotto',
      () async {
        final sotto = _Spia(await PresaSuWebSocket.apri(ponte.indirizzo.filo));
        final presa = await stringiLaMano(
          sotto,
          chi: chiBuono,
          chiaveDelFilo: chiaveBuona,
        );
        /* La casa ha gia' detto `auth_required`, e quel messaggio aspetta un
       * ascoltatore che non arrivera' mai. */
        await Future<void>.delayed(const Duration(milliseconds: 100));
        await presa.chiudi().timeout(
          const Duration(seconds: 2),
          onTimeout: () => fail('la chiusura non tornava più'),
        );
        expect(sotto.chiusa, isTrue);
        await _finoA(() => ponte.prese.isEmpty);
      },
    );
  });

  test(
    'il ponte si riavvia tredici volte di fila: il filo rientra da solo',
    () async {
      /* La mattina intera, col filo vero: riavvii lunghi e corti, alcuni
     * proprio mentre il telefono entra — la casa che stringe la mano e poi
     * sparisce — e il telefono ripreso in mano ogni tanto nel mezzo. Alla
     * fine la casa torna, e il filo deve essere dentro, da solo, senza che
     * nessuno riavvii niente. */
      final filo = Filo.fisso(
        indirizzo: ponte.indirizzo,
        segno: segnoBuono,
        chi: chiBuono,
        chiave: chiaveBuona,
        battito: const Duration(milliseconds: 40),
        silenzioMassimo: const Duration(milliseconds: 130),
        attesaMassima: const Duration(milliseconds: 60),
        attesaDellApertura: const Duration(milliseconds: 300),
        attesaDellIngresso: const Duration(milliseconds: 250),
        pazienzaAlRisveglio: const Duration(milliseconds: 50),
        attesaDellaRisposta: const Duration(seconds: 2),
      );
      await filo.apri();

      for (var volta = 0; volta < 13; volta += 1) {
        /* Una volta su due la casa che torna stringe la mano e poi tace: e'
       * l'ultima, la tredicesima, compresa. */
        ponte.zittoDopoLaStretta = volta.isEven;
        final strette = ponte.strette.length;
        await ponte.riavvia(
          spento: Duration(milliseconds: 20 + 15 * (volta % 4)),
        );
        if (volta % 3 == 1) {
          await Future<void>.delayed(const Duration(milliseconds: 70));
          filo.sveglia();
        }
        /* Si aspetta che il telefono sia tornato a bussare: e' li' che i
       * riavvii fanno male, non a casa spenta. */
        await _finoA(
          () => ponte.strette.length > strette,
          entro: const Duration(seconds: 5),
        );
        await Future<void>.delayed(Duration(milliseconds: 30 * (volta % 3)));
      }

      /* La casa torna davvero. La presa che ha appena stretto la mano resta
     * zitta: tocca al filo lasciarla perdere. */
      ponte.zittoDopoLaStretta = false;
      await _finoA(
        () => filo.dentro,
        entro: const Duration(seconds: 5),
        perche: 'dopo tredici riavvii il filo doveva rientrare da solo',
      );
      await expectLater(
        filo.chiedi({'type': 'un_comando_che_non_esiste'}),
        throwsA(isA<ComandoRifiutato>()),
      );
      /* E verso la casa c'e' un filo solo. */
      await _finoA(() => ponte.prese.length == 1);
      await filo.chiudi();
    },
  );
}

/// Una presa che non risponde mai, e si ricorda se qualcuno l'ha chiusa.
class _PresaMuta implements Presa {
  final _arrivi = StreamController<String>();
  bool chiusa = false;

  @override
  Stream<String> get messaggi => _arrivi.stream;

  @override
  void manda(String testo) {}

  @override
  Future<void> chiudi() async {
    chiusa = true;
    unawaited(_arrivi.close());
  }
}

/// Una presa vera, che si ricorda se qualcuno l'ha chiusa.
class _Spia implements Presa {
  _Spia(this._vera);

  final Presa _vera;
  bool chiusa = false;

  @override
  Stream<String> get messaggi => _vera.messaggi;

  @override
  void manda(String testo) => _vera.manda(testo);

  @override
  Future<void> chiudi() {
    chiusa = true;
    return _vera.chiudi();
  }
}

/// Aspetta che una cosa diventi vera, invece di aspettare un tempo a caso.
Future<void> _finoA(
  bool Function() condizione, {
  Duration entro = const Duration(seconds: 3),
  String perche = 'l\'attesa è scaduta',
}) async {
  final fine = DateTime.now().add(entro);
  while (DateTime.now().isBefore(fine)) {
    if (condizione()) return;
    await Future<void>.delayed(const Duration(milliseconds: 10));
  }
  fail(perche);
}
