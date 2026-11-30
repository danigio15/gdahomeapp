/// La WebView del pannello troppo vecchia per la plancia.
///
/// Sullo Shelly Wall Display (Android 7.0) GdAHome Muro si apriva, mostrava
/// «Mi collego a casa…» e si chiudeva — «GdAHome keeps stopping», e Android la
/// riapriva in giro: la WebView del pannello non sa far girare la plancia, e
/// su Android 7 la WebView sta dentro l'app, che cade con lei. Prima di aprire
/// la plancia si chiede ad Android che WebView c'e' (`IlPannello.webview`):
/// sotto la minima, invece della plancia, questa schermata dice perche' e cosa
/// fare. Non si ripete il giro della caduta.
library;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// La WebView piu' vecchia con cui la plancia gira: la stessa che chiede la
/// verifica dell'add-on (`ponte/src/pannelli.js`, `_webview`).
const webviewMinima = 108;

/// Se la WebView `versione` e' troppo vecchia. Una versione che non si sa
/// (`null`) non ferma niente: si prova.
bool webviewTroppoVecchia(int? versione) =>
    versione != null && versione < webviewMinima;

/// La versione della WebView, da Android. `null` se non lo sa dire.
Future<int?> versioneDellaWebView() async {
  try {
    final detto = await const MethodChannel('gdahome/pannello')
        .invokeMapMethod<String, Object?>('webview');
    return (detto?['versione'] as num?)?.toInt();
  } catch (_) {
    return null;
  }
}

class AppWebViewVecchia extends StatelessWidget {
  const AppWebViewVecchia({super.key, required this.versione});

  final int versione;

  @override
  Widget build(BuildContext context) {
    debugPrint('GdAHome Muro: WebView $versione troppo vecchia per la plancia');
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        backgroundColor: const Color(0xFF0B1220),
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(28),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'GdAHome',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 2,
                    ),
                  ),
                  const SizedBox(height: 18),
                  Text(
                    'La WebView di questo pannello è la $versione: la plancia '
                    'di GdAHome chiede la $webviewMinima o più nuova.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 16,
                      height: 1.35,
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'L\'add-on GdAHome la aggiorna da solo: lascia il pannello '
                    'acceso e collegato. Se questo display non la accetta, la '
                    'console di GdAHome lo dice.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: Color(0xFF94A3B8),
                      fontSize: 13,
                      height: 1.4,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
