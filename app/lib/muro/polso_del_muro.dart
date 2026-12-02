/// Il polso di GdAHome Muro, nel registro di Android.
///
/// Una riga al minuto, e nient'altro: i conti di `misure/polso.dart` (quanta
/// roba arriva dalla casa e quanta ne gira alla pagina), quelli dello schermo
/// (`schermate/misure.dart`: i fotogrammi di Flutter e i blocchi del filo
/// principale nell'ultimo minuto) e i lavori pesanti (`misure/lavori.dart`).
///
///     GdAHome Muro: polso {"t":3600,"buste":41200,"car":24100000,…}
///
/// La legge l'analisi dell'add-on («Analisi hardware»,
/// `ponte/src/installatore-pannelli.js`, `leggiIlPolso`): prende le ultime
/// due righe e ne fa una velocita' — buste al secondo, byte al secondo — cosi'
/// un prima e un dopo si confrontano sullo stesso pannello, a schermo fermo.
///
/// Dentro ci sono solo numeri e i nomi dei lavori: niente della casa. E una
/// riga al minuto non riempie il registro — e' quanto gia' scrive la
/// prossimita' (`MainActivity.kt`).
library;

import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';

import '../misure/lavori.dart';
import '../misure/polso.dart';
import '../schermate/misure.dart';

/// Ogni quanto si scrive la riga.
const ogniQuantoIlPolso = Duration(minutes: 1);

Timer? _giro;

/// Comincia a scrivere il polso nel registro. Chiamarla due volte non ne
/// accende due.
void accendiIlPolsoDelMuro({Duration ogni = ogniQuantoIlPolso}) {
  if (_giro != null) return;
  _giro = Timer.periodic(ogni, (_) {
    debugPrint('GdAHome Muro: polso ${rigaDelPolso()}');
  });
}

/// Smette. Serve alle prove.
@visibleForTesting
void spegniIlPolsoDelMuro() {
  _giro?.cancel();
  _giro = null;
}

/// La riga di adesso: i conti, lo schermo dell'ultimo minuto, i lavori.
///
/// I conti (`buste`, `msg`, `pag`…) salgono dall'avvio; quelli dello schermo
/// (`fot`, `lenti`, `blocchi`, `blocco_max`) parlano dell'ultimo minuto, e
/// sono gia' una misura finita; i lavori si azzerano ogni volta che il filo
/// rientra in casa, e chi fa la differenza fra due righe se ne accorge dal
/// numero che scende.
String rigaDelPolso({
  Polso? polso,
  UltimoMinuto? schermo,
  List<UnLavoro>? lavori,
}) {
  final minuto = schermo ?? Misure.io.ultimoMinuto;
  return jsonEncode({
    ...(polso ?? Polso.io).conti,
    'fot': minuto.fotogrammi,
    'lenti': minuto.lenti,
    'blocchi': minuto.blocchi,
    'blocco_max': minuto.bloccoMaxMs,
    'lavori': {
      for (final uno in (lavori ?? Lavori.io.tutti).take(6))
        uno.cosa: [uno.quante, uno.totaleMs],
    },
  });
}
