/// La plancia del pannello a muro, mostrata da Android e non da Flutter.
///
/// «Continua a essere lento al tab delle schede.» L'analisi dell'NSPanel l'ha
/// detto chiaro: il codice della plancia lavorava il 6% del tempo, il filo
/// principale dell'app il 24%, e quattro fotogrammi su dieci arrivavano
/// tardi (fino a 600 ms). Il WebView stava dentro Flutter come «tessitura»:
/// ogni suo fotogramma Android lo disegnava, lo copiava, e Flutter lo
/// ricomponeva col suo. Su un RK3326 con Android 8.1 e' quel giro, non la
/// pagina, a tenere occupato il pannello. (La composizione ibrida, l'altra
/// strada di Flutter, prima di Android 10 e' peggio: `composizioneIbrida`.)
///
/// Qui il WebView e' lo stesso — lo stesso controllore, gli stessi canali,
/// lo stesso JavaScript — ma lo mostra Android, sopra Flutter, come una
/// vista sua (`MainActivity`, canale `gdahome/plancia_nativa`). Flutter non
/// lo ridisegna piu': resta sotto, per l'avvio, il velo e le sue schermate.
///
/// Quando Flutter deve farsi vedere sopra la plancia (il velo dell'attesa,
/// una schermata o un dialogo aperti sopra, il menu che scorre) il WebView
/// si fa trasparente e lascia passare i tocchi, ma resta acceso: una pagina
/// nascosta non disegnerebbe, e senza disegnare non direbbe mai «mi vedo».
library;

import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import '../da_parte.dart' show planciaCopertaDelTutto, planciaCopertaInParte;
import 'nativa_segnale.dart';

const _canale = MethodChannel('gdahome/plancia_nativa');

/// Cosa chiedere ad Android, puro: per le prove.
@visibleForTesting
bool laPlanciaNativaSiVede({
  required bool puoVedersi,
  required bool inCima,
  required bool coperta,
}) => puoVedersi && inCima && !coperta;

/// Il posto della plancia mostrata da Android. Se Android non la trova (un
/// WebView che non c'e' piu', un'app vecchia), [ripiego]: il riquadro di
/// sempre, disegnato da Flutter.
class PlanciaNativa extends StatefulWidget {
  const PlanciaNativa({
    super.key,
    required this.controllore,
    required this.ripiego,
  });

  final AndroidWebViewController controllore;
  final Widget ripiego;

  @override
  State<PlanciaNativa> createState() => _PlanciaNativaState();
}

class _PlanciaNativaState extends State<PlanciaNativa> {
  bool? _detto;
  bool _ripiego = false;
  bool _inCima = true;

  int get _id => widget.controllore.webViewIdentifier;

  @override
  void initState() {
    super.initState();
    planciaNativaPuoVedersi.addListener(_aggiorna);
    planciaCopertaDelTutto.addListener(_aggiorna);
    planciaCopertaInParte.addListener(_aggiorna);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    /* Una schermata o un dialogo aperti sopra: la plancia non e' piu' in
     * cima, e Android non deve coprirli. */
    _inCima = ModalRoute.of(context)?.isCurrent ?? true;
    _aggiorna();
  }

  void _aggiorna() {
    if (_ripiego || !mounted) return;
    final si = laPlanciaNativaSiVede(
      puoVedersi: planciaNativaPuoVedersi.value,
      inCima: _inCima,
      coperta: planciaCopertaDelTutto.value || planciaCopertaInParte.value,
    );
    if (si == _detto) return;
    _detto = si;
    unawaited(_chiedi(si));
  }

  Future<void> _chiedi(bool si) async {
    try {
      final fatto = await _canale.invokeMethod<bool>('mostra', {
        'id': _id,
        'si': si,
      });
      if (fatto != true && mounted) setState(() => _ripiego = true);
    } catch (_) {
      if (mounted) setState(() => _ripiego = true);
    }
  }

  @override
  void dispose() {
    planciaNativaPuoVedersi.removeListener(_aggiorna);
    planciaCopertaDelTutto.removeListener(_aggiorna);
    planciaCopertaInParte.removeListener(_aggiorna);
    if (!_ripiego) {
      unawaited(
        _canale
            .invokeMethod<bool>('togli', {'id': _id})
            .catchError((_) => false),
      );
    }
    super.dispose();
  }

  /* La plancia sul muro prende tutto lo schermo: Android la mette a tutta
   * misura, e qui Flutter le lascia il posto vuoto. */
  @override
  Widget build(BuildContext context) =>
      _ripiego ? widget.ripiego : const SizedBox.expand();
}
