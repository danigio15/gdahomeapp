/// Di chi sono i luoghi del navigatore: della plancia che si guarda.
///
/// Dal campo: «i dati del navigatore devono funzionare in base ad utente
/// quindi luoghi e ultime ricerche non devono essere comuni». Casa, Lavoro, i
/// preferiti e le ultime ricerche di gdanav stavano in un posto solo, e chi
/// passava da una plancia all'altra — la propria, quella di un parente — si
/// ritrovava le mete dell'altro.
///
/// Adesso gdanav tiene i luoghi per **spazio** (`GestoreLuoghi.cambiaSpazio`),
/// e lo spazio glielo dice l'app: la casa, e la plancia scelta in quella casa.
/// Chi aggiorna non perde niente: i luoghi di prima vanno al primo spazio che
/// arriva, cioe' alla plancia aperta al primo avvio; le altre partono vuote.
library;

import 'dart:async';

import '../../casa/casa_conosciuta.dart';

/// Lo spazio dei luoghi per [casa], o `null` quando una casa non c'e': allora
/// non si dice niente, e gdanav resta sullo spazio dell'ultima volta.
///
/// La plancia e' quella **scelta** (`CasaConosciuta.plancia`, vuota per la
/// principale), non quella aperta in questo momento: all'avvio, finche' la
/// licenza non ha risposto, si apre un attimo la principale, e i luoghi non
/// devono saltare di la' e tornare.
String? spazioDeiLuoghi(CasaConosciuta? casa) =>
    casa == null ? null : '${casa.id}|${casa.plancia ?? ''}';

/// Tiene lo spazio dei luoghi di gdanav al passo con la casa e la plancia.
class LoSpazioDeiLuoghi {
  Object? _luoghi;
  CasaConosciuta? Function()? _casa;
  StreamSubscription<void>? _ascolto;
  String? _detto;
  var _nonSaFarlo = false;
  Future<void> _fila = Future.value();

  /// Da qui si guarda [casa], e a ogni suo cambiamento si ricontrolla: una
  /// plancia scelta, un'altra casa.
  void segui(CasaConosciuta? Function() casa, Stream<void> cambiamenti) {
    unawaited(_ascolto?.cancel());
    _casa = casa;
    _ascolto = cambiamenti.listen((_) => unawaited(guarda()));
    unawaited(guarda());
  }

  /// Non si guarda piu' nessuna casa. Lo spazio resta quello che e'.
  void lascia() {
    unawaited(_ascolto?.cancel());
    _ascolto = null;
    _casa = null;
  }

  /// gdanav si e' acceso, e questi sono i suoi luoghi. [adesso] e' la casa da
  /// guardare se ancora non se ne segue nessuna.
  Future<void> acceso(Object? luoghi, {CasaConosciuta? adesso}) {
    _luoghi = luoghi;
    _detto = null;
    _nonSaFarlo = false;
    return guarda(adesso: adesso);
  }

  /// Dice a gdanav lo spazio di adesso, se e' cambiato.
  Future<void> guarda({CasaConosciuta? adesso}) {
    return _fila = _fila.then((_) async {
      final luoghi = _luoghi;
      if (luoghi == null || _nonSaFarlo) return;
      final spazio = spazioDeiLuoghi(_casa?.call() ?? adesso);
      if (spazio == null || spazio == _detto) return;
      try {
        /* Per nome: gdanav arriva al commit fissato in pubspec.lock, e uno di
         * prima gli spazi non li ha. Allora i luoghi restano comuni, come
         * sono sempre stati. */
        await (luoghi as dynamic).cambiaSpazio(spazio);
        _detto = spazio;
      } on NoSuchMethodError {
        _nonSaFarlo = true;
      } catch (_) {
        /* Il portachiavi non ha risposto: si riprova al prossimo
         * cambiamento. */
      }
    });
  }
}
