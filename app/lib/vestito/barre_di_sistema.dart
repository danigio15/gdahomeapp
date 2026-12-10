/// Le barre del telefono — l'orologio in cima, i gesti in fondo — dette ad
/// Android senza colori.
///
/// Play Console segnalava le API deprecate di Android 15 per lo schermo
/// intero: `Window.setStatusBarColor` e `Window.setNavigationBarColor`.
/// Flutter le chiama quando uno stile delle barre porta un colore — e ne
/// portavano tutti: `SystemUiOverlayStyle.light` e `.dark` hanno di serie la
/// barra in fondo nera, la barra del titolo di Material 3 mette quella in
/// cima trasparente, e la pagina principale le metteva trasparenti tutte e
/// due a mano.
///
/// Trasparenti lo sono gia': lo fa `enableEdgeToEdge` in `MainActivity`, su
/// ogni Android. Dall'app serve dire soltanto di che colore vanno l'ora e le
/// icone — chiare su un fondo scuro, scure su uno chiaro — e questo non passa
/// dalle API deprecate.
library;

import 'package:flutter/services.dart';

/// Le barre per un fondo [scuro] o chiaro: solo le icone, nessun colore.
SystemUiOverlayStyle barreDiSistema({required bool scuro}) =>
    SystemUiOverlayStyle(
      statusBarIconBrightness: scuro ? Brightness.light : Brightness.dark,
      /* Su iOS si dice al contrario: il fondo, non le icone. */
      statusBarBrightness: scuro ? Brightness.dark : Brightness.light,
      systemNavigationBarIconBrightness: scuro
          ? Brightness.light
          : Brightness.dark,
    );
