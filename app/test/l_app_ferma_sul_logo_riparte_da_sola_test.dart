/// L'app che resta sul marchio riparte da sola.
///
/// Dal campo, con la foto dello schermo: il marchio sul fondo scuro, «resta
/// bloccato così, devo forzare e riparte». E' la schermata d'avvio di
/// Android: Flutter non ha disegnato il primo fotogramma, e la guardia che
/// c'era — cambiare il motore dentro lo stesso processo — non bastava.
///
/// Quello che c'e' adesso sta nella parte nativa (`avvio/LaRipartenza.kt`,
/// `avvio/LaRinascita.kt`, `avvio/LaSentinellaDellAvvio.kt`, `MainActivity`),
/// e qui il Kotlin non si costruisce: lo costruisce il pacchetto. Si guarda
/// quello che si puo' guardare leggendo — i pezzi che, tolti o spostati,
/// riporterebbero l'app ferma sul marchio — e che i nomi che passano fra il
/// Dart e il nativo siano gli stessi dalle due parti.
library;

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/misure/diario_dell_avvio.dart';

const _nativo = 'android/app/src/main/kotlin/com/gdahome/gdahome';

String _leggi(String dove) => File(dove).readAsStringSync();

/// Il corpo di una funzione: da `fun nome(` alla prossima `fun ` allo stesso
/// rientro (quattro spazi, le funzioni della classe).
String _funzione(String testo, String nome) {
  final da = testo.indexOf('fun $nome(');
  expect(da, isNonNegative, reason: 'manca `fun $nome(`');
  final poi = RegExp(r'\n    (?:private |override |internal )*fun ')
      .firstMatch(testo.substring(da + 4));
  return poi == null
      ? testo.substring(da)
      : testo.substring(da, da + 4 + poi.start);
}

void main() {
  final activity = _leggi('$_nativo/MainActivity.kt');
  final ripartenza = _leggi('$_nativo/avvio/LaRipartenza.kt');
  final rinascita = _leggi('$_nativo/avvio/LaRinascita.kt');
  final sentinella = _leggi('$_nativo/avvio/LaSentinellaDellAvvio.kt');
  final manifesto = _leggi('android/app/src/main/AndroidManifest.xml');

  group('chi riapre l\'app vive in un processo suo', () {
    final voce = RegExp(
      r'<activity\s[^>]*android:name="\.avvio\.LaRinascita"[^>]*/>',
      dotAll: true,
    ).firstMatch(manifesto)?.group(0);

    test('è nel manifesto', () => expect(voce, isNotNull));

    test('in un altro processo: quello dell\'app può essere fermo', () {
      expect(voce, contains('android:process=":rinascita"'));
    });

    test('non la chiama nessuno da fuori', () {
      expect(voce, contains('android:exported="false"'));
    });

    test('e riapre solo l\'app', () {
      expect(
        rinascita,
        contains('setClass(this@LaRinascita, MainActivity::class.java)'),
      );
      expect(rinascita, contains('Process.killProcess(diPrima)'));
    });
  });

  group('sul telefono sì, sul pannello a muro no', () {
    bool vale(String dove) =>
        RegExp(r'<bool name="ricomincia_da_sola">(true|false)</bool>')
            .firstMatch(_leggi(dove))!
            .group(1) ==
        'true';

    test('il telefono riparte da solo', () {
      expect(vale('android/app/src/main/res/values/avvio.xml'), isTrue);
    });

    test('sul pannello c\'è il custode', () {
      expect(vale('android/app/src/muro/res/values/avvio.xml'), isFalse);
    });
  });

  group('la guardia del primo disegno', () {
    test('la sentinella parte per prima, prima di tutto il resto', () {
      final nascita = _funzione(activity, 'onCreate');
      final sentinellaA = nascita.indexOf('sentinella.guarda(');
      expect(sentinellaA, isNonNegative);
      for (final dopo in [
        'LaCacheDeiDisegni.guarda(this)',
        'LaCassaforteSenzaErrori.sistema(this)',
        'IlNavigatoreInAuto.motore(this)',
        'super.onCreate(savedInstanceState)',
      ]) {
        expect(
          nascita.indexOf(dopo),
          greaterThan(sentinellaA),
          reason: '$dopo può non tornare: la sentinella deve già guardare',
        );
      }
    });

    test('fuori dalla macchina si ricomincia da capo, prima di cambiare '
        'motore', () {
      final decide = _funzione(activity, 'decidi');
      final daCapo = decide.indexOf('LaRipartenza.ricomincia(');
      expect(daCapo, isNonNegative);
      expect(decide.indexOf('riapri('), greaterThan(daCapo));
      expect(
        decide.substring(0, daCapo),
        contains('!IlNavigatoreInAuto.inMacchina && ricominciaDaSola()'),
        reason: 'in macchina il processo tiene il viaggio: non si chiude',
      );
    });

    test('anche la sentinella, in macchina, non chiude il processo', () {
      final daFuori = _funzione(activity, 'fermoVistoDaFuori');
      expect(
        daFuori.indexOf('IlNavigatoreInAuto.inMacchina'),
        inInclusiveRange(0, daFuori.indexOf('LaRipartenza.ricomincia(')),
      );
    });

    test('i cambi di motore si contano di fila, non per tutta la vita del '
        'processo', () {
      expect(
        _funzione(activity, 'onFlutterUiDisplayed'),
        contains('ripartenze = 0'),
      );
    });

    test('quando l\'app disegna, o non è più davanti, nessuno guarda più', () {
      for (final dove in [
        'onFlutterUiDisplayed',
        'onPause',
        'onStop',
        'onDestroy',
      ]) {
        expect(
          _funzione(activity, dove),
          contains('sentinella.basta()'),
          reason: dove,
        );
      }
    });
  });

  group('non si gira in tondo', () {
    test('mai due ripartenze di fila', () {
      expect(ripartenza, contains('const val PAUSA_FRA_DUE = 120_000L'));
      final daCapo = _funzione(ripartenza, 'ricomincia');
      expect(
        daCapo.indexOf('if (!siPuo('),
        inInclusiveRange(0, daCapo.indexOf('startActivity(')),
      );
    });

    test('l\'ora dell\'ultima sta sul file prima di chiudere il processo', () {
      final daCapo = _funzione(ripartenza, 'ricomincia');
      expect(
        daCapo.indexOf('.commit()'),
        inInclusiveRange(0, daCapo.indexOf('startActivity(')),
      );
    });

    test('la sentinella conta i giri, non l\'orologio', () {
      /* Un processo messo a dormire da Android si sveglia con l'orologio
       * avanti di ore: contando l'orologio sembrerebbe fermo. */
      expect(sentinella, isNot(contains('elapsedRealtime')));
      expect(sentinella, isNot(contains('currentTimeMillis')));
      expect(sentinella, isNot(contains('uptimeMillis')));
    });
  });

  group('i nomi fra il Dart e il nativo', () {
    test('il canale è lo stesso', () {
      expect(activity, contains('const val AVVIO = "$canaleDellAvvio"'));
    });

    test('la domanda sulle note è la stessa', () {
      expect(activity, contains('chiamata.method == "laGuardia"'));
      expect(
        _leggi('lib/misure/diario_dell_avvio.dart'),
        contains("invokeMethod<String>('laGuardia')"),
      );
    });

    test('la segnalazione le porta con sé', () {
      expect(_leggi('lib/schermate/home.dart'), contains("'avvio_guardia'"));
    });
  });
}
