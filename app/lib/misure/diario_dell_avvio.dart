/// Il diario dell'avvio: fin dove e' arrivata l'app, passo per passo, da
/// quando il suo motore e' partito.
///
/// Dal campo, con la foto dello schermo: il marchio sul fondo scuro, e basta.
/// «Resta cosi', non si ricollega», e ne usciva solo riavviando il telefono.
/// Sulla foto c'era l'icona di Android Auto: si era appena guidato col
/// navigatore sullo schermo dell'auto. Da li' non si capiva **dove** l'app si
/// fosse fermata — prima del primo disegno, ad aspettare la cassaforte, ad
/// aspettare la casa — perche' nessuno lo scriveva da nessuna parte.
///
/// Adesso lo scrive questo diario, in tre posti:
///  - nel registro di Android, una riga per passo che comincia con
///    `GdAHome avvio:` (la vede `adb logcat`, e la vede una segnalazione di
///    bug di Android);
///  - nella diagnostica di «Segnala un problema», riga `avvio`;
///  - su un file piccolo, cosi' che dopo un riavvio la segnalazione porti
///    anche il diario **dell'avvio di prima** (riga `avvio_prima`): quello
///    che si e' fermato, che e' proprio quello che serve.
///
/// E c'e' quello che ha visto la parte nativa (riga `avvio_guardia`,
/// [DiarioDellAvvio.chiediAllaGuardia]): quando il primo fotogramma non
/// arriva, `MainActivity` annota che cosa ha trovato e che cosa ha fatto —
/// fino a chiudere il processo e riaprire l'app — e quelle note restano sul
/// telefono anche dopo. Servono quando a fermarsi non e' il Dart: li' questo
/// diario non ha niente da dire.
///
/// Dice anche la parte nativa (`MainActivity`) a che punto e' il Dart: se il
/// primo fotogramma non arriva, lo chiede sul canale [canaleDellAvvio], e
/// nel registro scrive la risposta — o che il Dart non risponde affatto.
///
/// Niente schermate qui dentro: si prova senza.
library;

import 'dart:async';

import 'package:flutter/foundation.dart' show debugPrint;
import 'package:flutter/services.dart' show MethodChannel;

import '../casa/dispensa/dispensa.dart';

/// Il canale su cui `MainActivity` chiede al Dart «ci sei?», quando il primo
/// fotogramma tarda (vedi `MainActivity.kt`, la guardia del primo disegno).
const canaleDellAvvio = 'gdahome/avvio';

class DiarioDellAvvio {
  DiarioDellAvvio({
    void Function(String riga)? stampa,
    DateTime Function()? adesso,
    this.quantiPassi = 40,
  }) : _stampa = stampa ?? debugPrint,
       _partitoAlle = (adesso ?? DateTime.now)();

  /// Quello dell'app: uno per motore, perche' ogni motore ha il suo Dart.
  static final DiarioDellAvvio io = DiarioDellAvvio();

  /// Quanti passi si tengono. Gli otto primi restano sempre — sono l'avvio
  /// vero — e dopo si tengono gli ultimi: un'app aperta per giorni non deve
  /// riempire la memoria di «davanti» e «dietro».
  final int quantiPassi;

  final void Function(String riga) _stampa;
  final DateTime _partitoAlle;
  final Stopwatch _orologio = Stopwatch()..start();
  final _passi = <({String cosa, int ms})>[];

  static const _sempre = 8;

  /* Dove si scrive il diario, quando lo si sa: prima di aver letto quello di
   * prima non si scrive niente, se no lo si cancellerebbe. */
  Dispensa? _dispensa;
  Future<void> _coda = Future.value();
  String? _precedente;

  /// Un passo: si segna, si scrive nel registro, e si mette sul file.
  void passo(String cosa) {
    final ms = _orologio.elapsedMilliseconds;
    if (_passi.length >= quantiPassi) _passi.removeAt(_sempre);
    _passi.add((cosa: cosa, ms: ms));
    _stampa('GdAHome avvio: $cosa (${_quanto(ms)})');
    _salva();
  }

  /// L'ultimo passo dell'avvio: dov'e' arrivato. Non contano l'app che va e
  /// viene (`app …`) ne' le righe che lo ripetono (`davanti…`): quelle dicono
  /// quando, non dove.
  String get ultimo {
    for (final uno in _passi.reversed) {
      if (uno.cosa.startsWith('app ') || uno.cosa.startsWith('davanti')) {
        continue;
      }
      return uno.cosa;
    }
    return 'niente';
  }

  /// Una riga sola, per il registro e per la diagnostica: l'ora in cui il
  /// motore e' partito, e ogni passo col tempo da allora.
  String get riassunto {
    final ora = _partitoAlle;
    String due(int n) => n.toString().padLeft(2, '0');
    final alle = '${due(ora.hour)}:${due(ora.minute)}:${due(ora.second)}';
    return [
      'partito alle $alle',
      for (final uno in _passi) '${uno.cosa} ${_quanto(uno.ms)}',
    ].join(' · ');
  }

  /// Il diario dell'avvio di prima, se c'era: dopo un riavvio del telefono e'
  /// quello che dice dove l'app si era fermata.
  String? get precedente => _precedente;

  /// Quello che ha visto la guardia del primo disegno, se ha visto qualcosa:
  /// le sue ultime note, una per riga, ognuna con la sua ora.
  String? get guardia => _guardia;
  String? _guardia;

  /// Chiede alla parte nativa le note della guardia. Dove non c'e' nessuno a
  /// rispondere — l'iPhone, il browser, un motore senza schermo — resta
  /// niente, e non e' un errore.
  Future<void> chiediAllaGuardia({MethodChannel? canale}) async {
    try {
      final dette = await (canale ?? const MethodChannel(canaleDellAvvio))
          .invokeMethod<String>('laGuardia');
      final pulite = dette?.trim() ?? '';
      if (pulite.isNotEmpty) _guardia = pulite.replaceAll('\n', ' · ');
    } catch (_) {
      /* Nessuno risponde: si va avanti senza. */
    }
  }

  /// Legge il diario di prima e da li' in poi scrive su [dispensa] questo.
  ///
  /// Non si aspetta prima di disegnare: e' un file, ma anche un file non
  /// deve poter fermare il primo fotogramma.
  Future<void> ricordaIlPrecedente(Dispensa dispensa) async {
    try {
      _precedente = await dispensa.leggi();
    } catch (_) {
      /* Non letto: si va avanti senza. */
    }
    _dispensa = dispensa;
    _salva();
  }

  void _salva() {
    final dispensa = _dispensa;
    if (dispensa == null) return;
    final testo = riassunto;
    _coda = _coda.then((_) async {
      try {
        await dispensa.scrivi(testo);
      } catch (_) {
        /* Il diario e' un aiuto, non un dovere: non scritto, pazienza. */
      }
    });
  }

  /// Si aspetta che il diario sia sul file: per le prove.
  Future<void> scritto() => _coda;

  static String _quanto(int ms) {
    if (ms < 10000) return '+$ms ms';
    if (ms < 120000) return '+${ms ~/ 1000} s';
    return '+${ms ~/ 60000} min';
  }
}

/// Come e' andata un'attesa col tetto ([aspettaAlPiu]).
enum EsitoDellAttesa {
  /// Finita in tempo.
  fatta,

  /// Ancora in corso allo scadere del tetto: si va avanti senza, e lei
  /// continua per conto suo.
  oltreIlTetto,

  /// Finita con un errore.
  fallita;

  /// Come si scrive nel diario.
  String get nome => switch (this) {
    EsitoDellAttesa.fatta => 'fatto',
    EsitoDellAttesa.oltreIlTetto => 'non ancora, si va avanti',
    EsitoDellAttesa.fallita => 'fallito',
  };
}

/// Aspetta [cosa], ma al piu' [tetto]; e un errore non lo rilancia.
///
/// Per quello che si aspetta prima di far vedere l'app: un `await` senza
/// tetto su qualcosa che non risponde — un canale col sistema, la casa
/// lontana — e' un'app ferma sul marchio per sempre, e una sola eccezione
/// lasciata salire e' la stessa cosa, perche' il passo dopo non arriva mai.
/// Chi chiama decide cosa fare con l'esito; [seFallisce] riceve l'errore,
/// per il registro.
Future<EsitoDellAttesa> aspettaAlPiu(
  Future<void> Function() cosa,
  Duration tetto, {
  void Function(Object errore)? seFallisce,
}) async {
  try {
    final finita = cosa().then((_) => EsitoDellAttesa.fatta);
    return await finita.timeout(
      tetto,
      onTimeout: () {
        /* Se dopo fallisce non lo deve sapere nessuno: chi aspettava e'
         * gia' andato avanti, e un errore senza nessuno che lo ascolti
         * finirebbe fra quelli «non gestiti». */
        finita.ignore();
        return EsitoDellAttesa.oltreIlTetto;
      },
    );
  } catch (errore) {
    seFallisce?.call(errore);
    return EsitoDellAttesa.fallita;
  }
}
