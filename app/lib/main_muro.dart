/// GdAHome Muro: l'app GdAHome che gira sul pannello a muro.
///
/// E' la stessa app di casa, ma per un Sonoff NSPanel con GdAHome OS: si avvia
/// da sola sulla plancia a muro, perche' l'add-on l'ha gia' fatta entrare nella
/// casa installandola (il foglietto, `avvio_muro.dart`). Niente QR da
/// inquadrare, niente menu da girare: il pannello mostra la sua stanza, e la
/// plancia a muro gestisce luminosita', riposo e prossimita' come gia' fa.
///
/// Non c'e' un secondo codice da mantenere: il collegamento cifrato, la plancia
/// e lo schermo a muro sono quelli dell'app, provati. Qui cambia solo come si
/// parte — dal foglietto invece che dal QR — e l'identita' dell'app
/// (`com.gdahome.muro`), cosi' un pannello e il telefono di casa non si pestano
/// i piedi. E quello che un pannello non e': un telefono (`sul_muro.dart`).
library;

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import 'casa/impostazioni.dart';
import 'casa/lo_schermo.dart' show loSchermoRimetti;
import 'esperimenti.dart';
import 'main.dart';
import 'muro/avvio_muro.dart';
import 'muro/barra_d_avvio.dart';
import 'muro/plancia_ricordata.dart';
import 'muro/polso_del_muro.dart';
import 'muro/sul_muro.dart';
import 'muro/webview_vecchia.dart';
import 'plancia/memoria_della_plancia.dart';
import 'ponte/cifra.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  sulMuro = true;
  partenzaDelMuro = DateTime.now();
  /* Le barre di Android via subito: sul pannello non servono mai, e
   * aspettare che la plancia dica «muro» le lasciava accese per tutta
   * l'attesa. */
  unawaited(loSchermoRimetti());
  /* Le buste dalla casa si aprono nell'aiutante, non sul filo principale di
   * Android, che qui e' anche quello dei tocchi (`ponte/cifra.dart`,
   * `sogliaAltrovePerAprire`). `ESPERIMENTI=buste-qui` lo spegne. */
  if (!esperimentoAcceso(busteQui)) Busta.sogliaAltrovePerAprire = 0;
  /* Per primo, da quanto e' acceso il pannello: la barra dell'attesa riparte
   * da dove l'ha lasciata l'animazione d'avvio di Android
   * (`muro/barra_d_avvio.dart`). E intanto il logo dell'attesa si decodifica,
   * cosi' c'e' gia' al primo fotogramma. */
  await BarraDellAvvio.leggiLAccensione();
  final ilLogo = ImmaginiDellAvvio.preparaPerLoSchermo();
  /* E dove stava la plancia l'ultima volta, dal disco: con quella la pagina
   * parte mentre il filo con la casa si apre, invece di aspettarlo
   * (`muro/plancia_ricordata.dart`). Si legge intanto, e si aspetta prima di
   * disegnare. `ESPERIMENTI=plancia-dal-filo` la spegne. */
  final laPlanciaRicordata = esperimentoAcceso(planciaDalFilo)
      ? null
      : PlanciaRicordata.delPannello();
  /* Prima di tutto la WebView: una troppo vecchia per la plancia, su
   * Android 7, faceva chiudere l'app a ogni apertura. Qui si dice e basta. */
  final webview = await versioneDellaWebView();
  if (webviewTroppoVecchia(webview)) {
    runApp(AppWebViewVecchia(versione: webview!));
    return;
  }
  /* La lingua NON la decide il pannello: un NSPanel esce di fabbrica con
   * Android in inglese, e la plancia di una casa italiana parlava inglese.
   * Resta quella di serie dell'app (`laLingua`), che e' quella della casa. */
  /* Prima di disegnare: se c'e' il foglietto dell'add-on, si entra nella casa.
   * Poi l'app parte come sempre, e trova la casa gia' pronta. */
  await provvediDalFoglietto();
  /* Le impostazioni prima del primo disegno, come `main.dart`, e col modo
   * leggero del pannello: la plancia si apre gia' leggera, non dalla
   * seconda pagina in poi. */
  final impostazioni = Impostazioni(
    sulTelefono: true,
    android: defaultTargetPlatform == TargetPlatform.android,
    pannelloAMuro: true,
  );
  await impostazioni.carica();
  await ilLogo;
  laMemoriaDellaPlancia = await laPlanciaRicordata;
  runApp(AppDiCasa(impostazioni: impostazioni));
  /* E una riga al minuto nel registro di Android con quanta roba passa: la
   * legge l'analisi dell'add-on, per confrontare un prima e un dopo sullo
   * stesso pannello (`muro/polso_del_muro.dart`). */
  accendiIlPolsoDelMuro();
}
