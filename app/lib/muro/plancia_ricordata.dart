/// La plancia ricordata, sul disco del pannello.
///
/// E' un file solo, piccolo, nella cartella di supporto dell'app: la risposta
/// della casa a «dove sta la plancia?», casa per casa
/// (`plancia/memoria_della_plancia.dart`). Si legge una volta, prima di
/// disegnare, e da li' in poi si tiene in memoria; si riscrive solo quando la
/// risposta cambia.
///
/// Un file che non si legge — non c'e', e' rotto, il disco non risponde —
/// vale come una memoria vuota: il pannello parte com'e' sempre partito,
/// chiedendo alla casa.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

import '../plancia/memoria_della_plancia.dart';

/// Il nome del file, nella cartella di supporto dell'app.
const fileDellaPlanciaRicordata = 'plancia-ricordata.json';

/// Quanto si aspetta il disco all'avvio, al piu'. Di solito sono pochi
/// millisecondi; un disco che non risponde non deve tenere fermo il pannello
/// per ricordarsi una cosa che puo' richiedere alla casa.
const attesaDellaPlanciaRicordata = Duration(seconds: 2);

class PlanciaRicordata implements MemoriaDellaPlancia {
  PlanciaRicordata(this._file, [Map<String, Object?>? lette])
    : _case = {...?lette};

  final File? _file;
  final Map<String, Object?> _case;

  /* Una scrittura alla volta, nell'ordine: due insieme sullo stesso file
   * potrebbero lasciare la prima. */
  Future<void> _coda = Future<void>.value();

  /// La memoria letta dal [file]. Non lancia mai: quello che non si legge
  /// vale come vuoto.
  static Future<PlanciaRicordata> dalFile(File file) async {
    try {
      if (!await file.exists()) return PlanciaRicordata(file);
      final letto = jsonDecode(await file.readAsString());
      if (letto is Map) {
        return PlanciaRicordata(file, {
          for (final voce in letto.entries)
            if (voce.key is String && voce.value is Map)
              voce.key as String: voce.value,
        });
      }
    } catch (_) {
      /* Rotto o illeggibile: si riparte da vuoto, e la prossima risposta
       * della casa lo riscrive. */
    }
    return PlanciaRicordata(file);
  }

  /// La memoria di questo pannello, dalla cartella di supporto dell'app.
  static Future<PlanciaRicordata> delPannello() async {
    try {
      return await () async {
        final supporto = await getApplicationSupportDirectory();
        return dalFile(File('${supporto.path}/$fileDellaPlanciaRicordata'));
      }().timeout(attesaDellaPlanciaRicordata);
    } catch (_) {
      return PlanciaRicordata(null);
    }
  }

  @override
  Object? leggi(String casa) => _case[casa];

  @override
  void scrivi(String casa, Object? risposta) {
    final prima = _case[casa];
    if (risposta == null) {
      if (prima == null) return;
      _case.remove(casa);
    } else {
      /* La stessa di prima non si riscrive: e' il caso di ogni avvio, e il
       * disco di un pannello non va consumato per niente. */
      if (prima != null && jsonEncode(prima) == jsonEncode(risposta)) return;
      _case[casa] = risposta;
    }
    final file = _file;
    if (file == null) return;
    final testo = jsonEncode(_case);
    _coda = _coda.then((_) async {
      try {
        /* Prima di fianco, poi al suo posto: un pannello a cui si stacca la
         * corrente a meta' non resta con un file a meta'. */
        final diFianco = File('${file.path}.nuovo');
        await diFianco.writeAsString(testo, flush: true);
        await diFianco.rename(file.path);
      } catch (errore) {
        debugPrint('GdAHome Muro: la plancia non si ricorda ($errore)');
      }
    });
  }

  /// Si risolve quando quello che c'era da scrivere e' scritto. Per le prove.
  @visibleForTesting
  Future<void> get scritto => _coda;
}
