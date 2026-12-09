/// L'arrivo a casa col navigatore.
///
/// Col navigatore di GdAHome verso casa — sul telefono, su Android Auto o su
/// CarPlay: la guida e' sempre la stessa, nel Dart dell'app — a pochi minuti
/// dall'arrivo l'app lo dice alla casa (`ponte/modi-della-casa/arrivo`), e la
/// casa fa il rientro dei modi della casa prima che si arrivi: il clima, le
/// tapparelle, le scene. Il cancello resta un tasto («Quasi a casa» lo
/// propone, come prima), l'antifurto non si tocca.
///
/// Decide la casa: se l'arrivo e' acceso nella plancia, se la destinazione e'
/// casa (la zona Casa di Home Assistant), se c'e' gia' qualcuno. L'app chiede
/// una volta per viaggio se l'arrivo e' acceso e quanti minuti prima
/// (`ponte/modi-della-casa/stato`), e solo allora, a quei minuti, manda la
/// destinazione. Un viaggio, un arrivo.
library;

import 'dart:async';

/// Il viaggio del navigatore: dove va e quando ci arriva.
typedef ViaggioInCorso = ({double lat, double lon, DateTime arrivo});

/// Quello che la casa vuole sapere dell'arrivo: se e quanti minuti prima.
typedef RegolaDellArrivo = ({bool attivo, int minuti});

/// La domanda alla casa: com'e' la regola dell'arrivo.
const comandoDelloStatoDeiModi = 'ponte/modi-della-casa/stato';

/// Il navigatore sta arrivando.
const comandoDellArrivo = 'ponte/modi-della-casa/arrivo';

/// La regola dell'arrivo nella risposta della casa; spenta se la casa non la
/// dice (un add-on di prima).
RegolaDellArrivo regolaDellArrivo(Object? risposta) {
  if (risposta case {'arrivo': final Map a}) {
    final minuti = a['minuti'];
    return (
      attivo: a['attivo'] == true,
      minuti: minuti is num && minuti > 0 ? minuti.round() : 10,
    );
  }
  return (attivo: false, minuti: 10);
}

/// Segue il navigatore e lo dice alla casa quando e' il momento.
class LArrivoACasa {
  LArrivoACasa({
    required this.viaggio,
    required this.filo,
    DateTime Function()? adesso,
  }) : _adesso = adesso ?? DateTime.now;

  /// Il viaggio di adesso; `null` se non si sta guidando verso qualcosa.
  final ViaggioInCorso? Function() viaggio;

  /// Come chiedere alla casa; `null` se la casa adesso non c'e'.
  final Future<Object?> Function(Map<String, dynamic> detto)? Function() filo;

  final DateTime Function() _adesso;

  /// Fra una prova andata male e l'altra.
  static const riprova = Duration(minutes: 1);

  String? _viaggio;
  RegolaDellArrivo? _regola;
  DateTime? _provatoAlle;
  bool _detto = false;
  bool _inCorso = false;

  /// Se l'arrivo di questo viaggio e' gia' stato detto alla casa.
  bool get detto => _detto;

  /// Da chiamare a ogni passo della guida: costa poco, e quasi sempre non fa
  /// niente.
  Future<void> guarda() async {
    final v = viaggio();
    if (v == null) {
      _ricomincia(null);
      return;
    }
    /* Un'altra destinazione e' un altro viaggio. */
    final chiave = '${v.lat.toStringAsFixed(4)},${v.lon.toStringAsFixed(4)}';
    if (chiave != _viaggio) _ricomincia(chiave);
    if (_detto || _inCorso) return;
    final manda = filo();
    if (manda == null) return;
    final ora = _adesso();
    final provato = _provatoAlle;
    if (provato != null && ora.difference(provato) < riprova) return;
    _inCorso = true;
    try {
      var regola = _regola;
      if (regola == null) {
        _provatoAlle = ora;
        regola = _regola = regolaDellArrivo(
          await manda({'type': comandoDelloStatoDeiModi}),
        );
        _provatoAlle = null;
      }
      if (!regola.attivo) return;
      final mancano = v.arrivo.difference(ora);
      if (mancano > Duration(minutes: regola.minuti)) return;
      _provatoAlle = ora;
      await manda({
        'type': comandoDellArrivo,
        'lat': v.lat,
        'lon': v.lon,
        'minuti': mancano.isNegative ? 0 : (mancano.inSeconds / 60).ceil(),
      });
      /* Detto: quello che la casa ne fa (fatto, lontano, c'e' gia'
       * qualcuno) lo decide lei. */
      _detto = true;
    } catch (_) {
      /* La casa non risponde: si riprova fra un minuto, se si e' ancora in
       * strada. */
    } finally {
      _inCorso = false;
    }
  }

  void _ricomincia(String? chiave) {
    if (chiave == _viaggio) return;
    _viaggio = chiave;
    _regola = null;
    _provatoAlle = null;
    _detto = false;
  }
}
