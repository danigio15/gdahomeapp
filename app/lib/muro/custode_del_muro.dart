/// Il custode del pannello a muro, la parte del Dart.
///
/// Dal campo, una notte: alle 4:27 se ne va la rete di casa, e quando torna i
/// due pannelli restano fermi con la riga «sto ricollegando» in cima, l'ora a
/// 04:26 e i tocchi che non fanno niente, finche' non si stacca la corrente.
/// Il registro di quella notte si e' perso con la corrente; il custode non ha
/// bisogno di sapere cos'e' successo per rimettere in piedi il pannello, un
/// passo alla volta:
///
///  1. **la casa**: fuori da un minuto e mezzo, si ribussa da capo
///     (`Collegamento.sveglia`: l'attesa che si era allungata si azzera, e una
///     bussata rimasta appesa si lascia perdere). Fuori da cinque minuti, si
///     rifa' tutto il filo (`apri(forza: true)`). E quando Android dice che il
///     Wi-Fi e' tornato si ribussa subito, senza aspettare il turno;
///  2. **la pagina**: ogni quindici secondi le si chiede un nulla
///     (`risponde`). Ferma da tre giri, si ricarica;
///  3. **tutto il resto** lo guarda Android, da un filo suo
///     (`rete/IlCustode.kt`): a lui si dice «vivo» a ogni giro, con da quanto
///     la pagina e' ferma. Se il Dart tace o la pagina resta ferma anche dopo
///     la ricarica, l'app riparte da capo.
///
/// Quello che fa lo scrive nel diario del pannello (`custode.txt`), che il
/// riavvio non cancella e la diagnosi dell'add-on legge.
library;

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Ogni quanto gira il custode.
const giroDelCustode = Duration(seconds: 15);

/// Fuori casa da tanto cosi', si ribussa da capo.
const fuoriPerRibussare = Duration(seconds: 90);

/// Fuori casa da tanto cosi', si rifa' tutto il filo.
const fuoriPerRifare = Duration(minutes: 5);

/// Pagina ferma da tanto cosi', si ricarica.
const paginaFermaPerRicaricare = Duration(seconds: 45);

/// Fra due ricariche della pagina.
const fraDueRicariche = Duration(minutes: 3);

/// Quanto si aspetta che la pagina risponda a una domanda.
const attesaDellaPagina = Duration(seconds: 8);

/// Quello che il custode puo' fare in un giro.
enum CosaFaIlCustode { ribussa, rifaIlFilo, ricaricaLaPagina }

/// Quello che il custode ricorda fra un giro e l'altro.
class MemoriaDelCustode {
  DateTime? fuoriDa;
  DateTime? paginaFermaDa;
  DateTime? ultimaBussata;
  DateTime? ultimoFilo;
  DateTime? ultimaRicarica;
}

/// Cosa fare adesso, puro: per le prove.
///
/// [fuori] e' la casa che non risponde (in cammino o irraggiungibile), non
/// una casa che non c'e' o da riabbinare: li' ribussare non serve.
/// [pagina] e' `true` se ha risposto, `false` se no, `null` se non c'e'
/// (una schermata di Flutter al suo posto).
@visibleForTesting
List<CosaFaIlCustode> cosaFaIlCustode(
  MemoriaDelCustode m, {
  required DateTime adesso,
  required bool fuori,
  required bool? pagina,
}) {
  final cose = <CosaFaIlCustode>[];
  m.fuoriDa = fuori ? (m.fuoriDa ?? adesso) : null;
  if (!fuori) {
    m.ultimaBussata = null;
    m.ultimoFilo = null;
  }
  m.paginaFermaDa = pagina == false ? (m.paginaFermaDa ?? adesso) : null;

  bool passato(DateTime? quando, Duration quanto) =>
      quando == null || adesso.difference(quando) >= quanto;

  final da = m.fuoriDa;
  if (da != null) {
    final fuoriDa = adesso.difference(da);
    if (fuoriDa >= fuoriPerRifare && passato(m.ultimoFilo, fuoriPerRifare)) {
      m.ultimoFilo = adesso;
      m.ultimaBussata = adesso;
      cose.add(CosaFaIlCustode.rifaIlFilo);
    } else if (fuoriDa >= fuoriPerRibussare &&
        passato(m.ultimaBussata, fuoriPerRibussare)) {
      m.ultimaBussata = adesso;
      cose.add(CosaFaIlCustode.ribussa);
    }
  }
  final ferma = m.paginaFermaDa;
  if (ferma != null &&
      adesso.difference(ferma) >= paginaFermaPerRicaricare &&
      passato(m.ultimaRicarica, fraDueRicariche)) {
    m.ultimaRicarica = adesso;
    cose.add(CosaFaIlCustode.ricaricaLaPagina);
  }
  return cose;
}

/// Il custode che gira: lo accende la plancia del pannello
/// (`plancia_vera.dart`), che sa dov'e' la casa e dov'e' la pagina.
class CustodeDelMuro {
  CustodeDelMuro({
    required this.fuori,
    required this.ribussa,
    required this.rifaIlFilo,
    required this.laPaginaRisponde,
    required this.ricaricaLaPagina,
    this.davanti = _sempreDavanti,
    MethodChannel? canale,
  }) : _canale = canale ?? const MethodChannel('gdahome/custode');

  /// Se la casa non risponde.
  final bool Function() fuori;
  final void Function() ribussa;
  final void Function() rifaIlFilo;

  /// `true`, `false`, o `null` se la pagina non c'e'.
  final Future<bool?> Function() laPaginaRisponde;
  final void Function() ricaricaLaPagina;

  /// Se l'app e' davanti: dietro la pagina puo' tacere, e va bene cosi'.
  final bool Function() davanti;

  final MethodChannel _canale;
  final _memoria = MemoriaDelCustode();
  Timer? _giro;
  bool _inCorso = false;

  static bool _sempreDavanti() => true;

  void accendi() {
    if (_giro != null) return;
    _canale.setMethodCallHandler((chiamata) async {
      /* Il Wi-Fi e' tornato: si ribussa adesso. */
      if (chiamata.method == 'rete' && fuori()) {
        _scrivi('il Wi-Fi e\' tornato, ribusso alla casa');
        ribussa();
        _memoria.ultimaBussata = DateTime.now();
      }
      return null;
    });
    _giro = Timer.periodic(giroDelCustode, (_) => unawaited(gira()));
  }

  void spegni() {
    _giro?.cancel();
    _giro = null;
    _canale.setMethodCallHandler(null);
    /* Ad Android: da adesso il silenzio del Dart non vuol dire niente. */
    unawaited(_canale.invokeMethod<void>('spento').catchError((Object _) {}));
  }

  /// Un giro. Pubblico per le prove.
  @visibleForTesting
  Future<void> gira({DateTime? adesso}) async {
    if (_inCorso) return;
    _inCorso = true;
    try {
      final qui = davanti();
      bool? pagina;
      if (qui) {
        try {
          pagina = await laPaginaRisponde().timeout(
            attesaDellaPagina,
            onTimeout: () => false,
          );
        } catch (_) {
          pagina = false;
        }
      }
      final ora = adesso ?? DateTime.now();
      final cose = cosaFaIlCustode(
        _memoria,
        adesso: ora,
        fuori: fuori(),
        pagina: pagina,
      );
      for (final cosa in cose) {
        switch (cosa) {
          case CosaFaIlCustode.ribussa:
            _scrivi(
              'la casa non risponde da ${_secondi(_memoria.fuoriDa, ora)} s, '
              'ribusso',
            );
            ribussa();
          case CosaFaIlCustode.rifaIlFilo:
            _scrivi(
              'la casa non risponde da ${_secondi(_memoria.fuoriDa, ora)} s, '
              'rifaccio il filo',
            );
            rifaIlFilo();
          case CosaFaIlCustode.ricaricaLaPagina:
            _scrivi(
              'la plancia non risponde da '
              '${_secondi(_memoria.paginaFermaDa, ora)} s, la ricarico',
            );
            ricaricaLaPagina();
        }
      }
      final ferma = _memoria.paginaFermaDa;
      await _canale.invokeMethod<void>('vivo', {
        'paginaFerma': ferma == null ? 0 : ora.difference(ferma).inMilliseconds,
      });
    } catch (_) {
      /* Un'app vecchia senza il canale, o una prova: non e' un guasto. */
    } finally {
      _inCorso = false;
    }
  }

  static int _secondi(DateTime? da, DateTime adesso) =>
      da == null ? 0 : adesso.difference(da).inSeconds;

  void _scrivi(String riga) {
    debugPrint('GdAHome Muro: custode, $riga');
    unawaited(
      _canale
          .invokeMethod<void>('scrivi', {'riga': 'custode: $riga'})
          .catchError((Object _) {}),
    );
  }
}
