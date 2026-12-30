/// Il WebView sul telefono: Android e iPhone, con quello che serve alla
/// plancia.
library;

import 'dart:convert';
import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart'
    show TargetPlatform, debugPrint, defaultTargetPlatform;
import 'package:flutter/painting.dart' show Color;
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter/widgets.dart'
    show Offstage, ValueListenableBuilder, Widget;
import 'package:file_selector/file_selector.dart' as archivio;
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';

import '../../casa/fuori.dart';
import '../../casa/la_finestra.dart'
    show canaleDellaFinestra, permessoDelMicrofono;
import '../../casa/lo_schermo.dart';
import '../../misure/polso.dart';
import '../../muro/barra_d_avvio.dart';
import '../../muro/sul_muro.dart' show sulMuro;
import '../../plancia/il_fondo.dart';
import '../../plancia/premesse.dart'
    show ilMenuDalTelefono, laPlanciaHaIlSuoVelo, laPlanciaSiVede;
import '../../parole.dart';
import '../da_parte.dart' show planciaCopertaDelTutto;
import 'biglietto.dart';
import 'gli_errori.dart';
import 'nativa.dart';
import 'pagine.dart';

/* Gli script che l'app esegue nella pagina, contati (`misure/polso.dart`).
 *
 * Ognuno e' un passaggio dall'app al WebView e un pezzo di programma letto ed
 * eseguito nella pagina: uno ogni tanto non costa niente, uno a tempo si'. Il
 * conto dice quale dei due e', sul pannello vero. */
extension _Contati on WebViewController {
  Future<void> esegui(String codice) {
    Polso.io.scriptNellaPagina += 1;
    return runJavaScript(codice);
  }

  Future<Object> eseguiEChiedi(String codice) {
    Polso.io.scriptNellaPagina += 1;
    return runJavaScriptReturningResult(codice);
  }
}

/// Un controllore pronto a caricare la plancia.
///
/// Tre cose, e tutt'e tre per la plancia: il JavaScript, senza il quale non
/// esiste; i video delle telecamere che partono senza un dito sopra, come
/// fanno nel browser; e le uscite, che portano fuori — dal riquadro la
/// plancia non si porta via, ma un collegamento verso un altro sito si apre
/// nel browser del telefono, che e' dove lo aprirebbe la plancia dentro Home
/// Assistant.
///
/// E un fondo **pieno**, [sfondo], non trasparente. Un WebView trasparente
/// va composto con quello che ha sotto a ogni fotogramma, e Android gli
/// toglie le scorciatoie che ha per una superficie opaca: con una plancia
/// che si muove sempre e' lavoro in piu' sessanta volte al secondo, per
/// mostrare un fondo che la pagina copre comunque.
///
/// [quandoCaricata] e' la pagina finita — il `load`, che aspetta tutto — e
/// [quandoSiVede] la sua prima schermata, che la pagina dice da se' molto
/// prima (`Premesse.laPrimaSchermata`). [quandoHaIlVelo] dice che davanti
/// alla pagina c'e' il suo velo d'avvio, e che [quandoSiVede] arrivera'
/// quando se ne va.
WebViewController costruisciIlControllore({
  required void Function() quandoCaricata,
  required void Function(String perche) quandoFallisce,
  required bool Function(String indirizzo) siPuoAndare,
  required Color sfondo,
  Future<void> Function(String messaggio)? dice,
  Future<bool> Function(String domanda)? chiede,
  Future<String> Function(String domanda, String diSerie)? faScrivere,
  void Function(String pagina)? quandoCambiaPagina,
  void Function()? quandoChiedeIlMenu,
  void Function()? quandoSiVede,
  void Function()? quandoHaIlVelo,
  void Function(String foto)? quandoFotografaLaCasa,
  void Function(String persona)? quandoApreLaPersona,
  void Function()? quandoSiPerdeLaPagina,
}) {
  final PlatformWebViewControllerCreationParams parametri;
  final iPhone = WebViewPlatform.instance is WebKitWebViewPlatform;
  if (iPhone) {
    parametri = WebKitWebViewControllerCreationParams(
      allowsInlineMediaPlayback: true,
      mediaTypesRequiringUserAction: const <PlaybackMediaTypes>{},
    );
  } else {
    parametri = const PlatformWebViewControllerCreationParams();
  }
  /* `late`: il delegato qui sotto, a pagina caricata, gli parla. */
  late final WebViewController controllore;
  final ricariche = LeRicariche();
  controllore = WebViewController.fromPlatformCreationParams(parametri)
    ..setJavaScriptMode(JavaScriptMode.unrestricted)
    ..setBackgroundColor(sfondo.withValues(alpha: 1))
    ..setNavigationDelegate(
      NavigationDelegate(
        /* Sul pannello a muro, nel registro di Android: insieme a «la
         * plancia si vede» dicono dove se ne va il tempo dell'avvio. */
        onPageStarted: (indirizzo) {
          /* Solo il nome della pagina — `muro.html` per il solo pannello —
           * e mai l'indirizzo intero, che porta la chiave del servitore. */
          if (sulMuro) {
            final pagina =
                Uri.tryParse(indirizzo)?.pathSegments.lastOrNull ?? '';
            debugPrint('GdAHome Muro: la pagina comincia ($pagina)');
            BarraDellAvvio.passo(PassoDellAvvio.paginaComincia);
          }
        },
        onPageFinished: (_) {
          if (sulMuro) {
            debugPrint('GdAHome Muro: la pagina è caricata');
            BarraDellAvvio.passo(PassoDellAvvio.paginaCaricata);
          }
          if (iPhone) unawaited(_vibraSullIPhone(controllore));
          quandoCaricata();
        },
        onWebResourceError: (errore) {
          /* Un'immagine che non arriva non e' la pagina che non arriva; una
           * pagina che iOS ha chiuso mentre l'app stava dietro si rifa' da
           * sola (gli_errori.dart). */
          switch (cosaFareDellErrore(errore)) {
            case DopoLErrore.niente:
              return;
            case DopoLErrore.ricarica:
              if (ricariche.unAltraVolta()) {
                unawaited(controllore.reload());
                return;
              }
              quandoFallisce(
                inLingua(
                  it: 'La pagina si è chiusa più volte di fila.',
                  en: 'The page closed several times in a row.',
                ),
              );
            case DopoLErrore.mostra:
              quandoFallisce(
                errore.description.isNotEmpty
                    ? errore.description
                    : inLingua(
                        it: 'Errore ${errore.errorCode}.',
                        en: 'Error ${errore.errorCode}.',
                      ),
              );
          }
        },
        onNavigationRequest: (richiesta) {
          /* Le regole stanno in `fuori.dart` ([laStradaDelRiquadro]). Il
           * radar di Windy, dentro la plancia, passa come cornice; un
           * indirizzo del telefono che non e' la pagina servita e' la plancia
           * con una porta vecchia, e non va mai nel browser — «Safari non può
           * aprire la pagina» — ma si riapre la pagina vera, qui dentro. */
          switch (laStradaDelRiquadro(
            richiesta.url,
            paginaIntera: richiesta.isMainFrame,
            siPuoAndare: siPuoAndare,
          )) {
            case StradaDelRiquadro.vai:
              return NavigationDecision.navigate;
            case StradaDelRiquadro.riapri:
              quandoSiPerdeLaPagina?.call();
              return NavigationDecision.prevent;
            case StradaDelRiquadro.resta:
              return NavigationDecision.prevent;
            case StradaDelRiquadro.fuori:
              unawaited(_fuori(richiesta.url));
              return NavigationDecision.prevent;
          }
        },
      ),
    );
  /* Il canale da cui la pagina parla all'app. Ci passano tre cose, e il
   * canale e' uno solo perche' uno solo ne serve: quale pagina della plancia
   * si e' accesa — al menu dell'app serve per non restare segnato su una
   * voce mentre sotto c'e' un'altra pagina — la richiesta del menu, che
   * arriva quando si premono i tre trattini della plancia, e la pagina che
   * dice di essere in piedi, perche' l'app tolga il suo velo senza aspettare
   * il `load`. Si distinguono dalla parola: quella del menu e quella della
   * pagina in piedi non sono il nome di nessuna pagina, e non potranno
   * esserlo (`premesse.dart`). Il nome del canale e' quello che la pagina
   * cerca. */
  /* Il canale della fotografia per l'auto, e perche' e' un canale a parte.
   *
   * Di la' passano nomi di pagine: una fotografia mandata di la' un'app
   * vecchia la prenderebbe per il nome di una pagina, e il menu resterebbe
   * senza voce accesa. Ma la ragione vera e' l'altro verso — e' la PAGINA che
   * guarda se questo canale c'e' prima di preparare qualcosa: nel browser,
   * dentro Home Assistant e su un'app di prima non c'e', e li' la plancia non
   * legge le tessere, non conta le persone e non accende nessun timer.
   * Registrarlo qui e' quindi anche il modo di dire alla plancia «in questa
   * macchina c'e' un'auto che ascolta». */
  if (quandoFotografaLaCasa != null) {
    unawaited(
      controllore.addJavaScriptChannel(
        'gdahomeAuto',
        onMessageReceived: (messaggio) {
          Polso.io.paroleDallaPagina += 1;
          quandoFotografaLaCasa(messaggio.message);
        },
      ),
    );
  }
  /* «Apri in mappa» sulla scheda di una persona: dentro l'app la persona si
   * apre nel navigatore. La pagina guarda se questo canale c'e' prima di
   * mandarci qualcosa (`la-persona-nel-navigatore.js`): senza, il tocco apre
   * la mappa di Home Assistant come sempre. Passa un JSON, `{nome, lat, lon,
   * indirizzo}`. */
  if (quandoApreLaPersona != null) {
    unawaited(
      controllore.addJavaScriptChannel(
        'gdahomeNavigatore',
        onMessageReceived: (messaggio) {
          Polso.io.paroleDallaPagina += 1;
          quandoApreLaPersona(messaggio.message);
        },
      ),
    );
  }
  if (quandoCambiaPagina != null ||
      quandoChiedeIlMenu != null ||
      quandoSiVede != null) {
    unawaited(
      controllore.addJavaScriptChannel(
        'gdahomeDice',
        onMessageReceived: (messaggio) {
          Polso.io.paroleDallaPagina += 1;
          final detto = messaggio.message;
          if (detto == ilMenuDalTelefono) {
            quandoChiedeIlMenu?.call();
            return;
          }
          if (detto == laPlanciaSiVede) {
            quandoSiVede?.call();
            return;
          }
          if (detto == laPlanciaHaIlSuoVelo) {
            quandoHaIlVelo?.call();
            return;
          }
          /* Il fondo della plancia: lo prende il WebView, che sotto la
           * pagina non mostri piu' quello del tema del telefono, e lo prende
           * l'app per le fasce attorno (`plancia/il_fondo.dart`). */
          if (detto.startsWith(ilFondoDellaPlanciaDice)) {
            final colore = coloreDalCss(
              detto.substring(ilFondoDellaPlanciaDice.length),
            );
            if (colore == null) return;
            ilFondoDellaPlancia.value = colore;
            unawaited(controllore.setBackgroundColor(colore));
            return;
          }
          quandoCambiaPagina?.call(detto);
        },
      ),
    );
  }
  /* Lo schermo del tablet a muro: barre di sistema e luminosita' le comanda
   * l'app, su richiesta del pannello (`casa/lo_schermo.dart`). Quello che
   * l'app ha da dire indietro — cosa sa fare il tablet, i suoi sensori —
   * torna alla stessa pagina che ha parlato. */
  unawaited(
    controllore.addJavaScriptChannel(
      canaleDelloSchermo,
      onMessageReceived: (messaggio) {
        Polso.io.paroleDallaPagina += 1;
        unawaited(
          loSchermoDice(
            messaggio.message,
            allaPagina: (detto) => _diciAlPannello(controllore, detto),
          ),
        );
      },
    ),
  );
  if (iPhone) {
    unawaited(
      controllore.addJavaScriptChannel(
        _canaleDellaVibrazione,
        onMessageReceived: (messaggio) =>
            _vibra(int.tryParse(messaggio.message) ?? 10),
      ),
    );
  }
  final piattaforma = controllore.platform;
  if (piattaforma is AndroidWebViewController) {
    unawaited(piattaforma.setMediaPlaybackRequiresUserGesture(false));
    /* Le foto della Config: nella plancia si caricano con una casella
     * `<input type="file">`, e su Android un WebView non ha di suo nessuna
     * finestra da aprire — si toccava «scegli una foto» e non succedeva
     * niente. Gliela si da': la galleria quando la pagina chiede un'immagine,
     * l'archivio del telefono quando chiede altro, e il file torna alla
     * pagina come se l'avesse scelto un browser. Sull'iPhone il WebView ce
     * l'ha gia'. */
    unawaited(piattaforma.setOnShowFileSelector(_scegli));
    /* «Parla» del citofono a muro: la pagina chiede il microfono per mandare
     * la voce al campanello. Un WebView Android non risponde da solo — senza
     * questo dice sempre no. Si da' il microfono e nient'altro, e solo dopo
     * che il sistema l'ha permesso all'app. */
    unawaited(
      piattaforma.setOnPlatformPermissionRequest((richiesta) async {
        final soloLaVoce =
            richiesta.types.isNotEmpty &&
            richiesta.types.every(
              (tipo) => tipo == WebViewPermissionResourceType.microphone,
            );
        if (soloLaVoce && await permessoDelMicrofono()) {
          await richiesta.grant();
        } else {
          await richiesta.deny();
        }
      }),
    );
  }
  /* I tre dialoghi della pagina: `alert`, `confirm`, `prompt`.
   *
   * Un WebView non ne ha nessuno di suo — non e' un browser, e' un pezzo di
   * schermo — e senza questi tre pezzi la plancia parla e non si sente: sul
   * telefono di Apple `alert()` non mostrava niente e `confirm()` rispondeva
   * **no** da solo. Nella plancia ci sono centocinquanta `alert` e trentuno
   * `confirm`, e i `confirm` sono tutti «lo cancello?»: ogni cestino
   * risultava annullato in silenzio, e chi lo premeva vedeva l'oggetto
   * ancora li' senza una parola.
   *
   * Li mostra l'app, con le sue finestre — vedi `plancia_vera.dart` — che
   * sono quelle del sistema in cui la pagina sta. */
  try {
    if (dice != null) {
      unawaited(
        piattaforma.setOnJavaScriptAlertDialog(
          (richiesta) => dice(richiesta.message),
        ),
      );
    }
    if (chiede != null) {
      unawaited(
        piattaforma.setOnJavaScriptConfirmDialog(
          (richiesta) => chiede(richiesta.message),
        ),
      );
    }
    if (faScrivere != null) {
      unawaited(
        piattaforma.setOnJavaScriptTextInputDialog(
          (richiesta) =>
              faScrivere(richiesta.message, richiesta.defaultText ?? ''),
        ),
      );
    }
  } catch (_) {
    /* Una piattaforma che non li sa fare: la pagina resta com'era prima,
     * e non e' un motivo per non avere il riquadro. */
  }
  return controllore;
}

/// Quello che la pagina ha chiesto con una casella `<input type="file">`.
///
/// **Quello che ha chiesto lei**, e non una foto per tutti. Le caselle della
/// Config chiedono immagini — la faccia di una persona, un elettrodomestico,
/// un'auto — e li' la galleria e' la cosa giusta: e' dove stanno le foto, e
/// il selettore del sistema le mostra grandi. Ma non tutte le caselle
/// chiedono un'immagine: il ripristino di un backup vuole un `.json`, e nella
/// galleria di JSON non ce n'e' uno. Con la galleria per tutti, quel tasto
/// apriva le foto e non c'era niente da scegliere.
///
/// Quindi si guarda cosa dice `accept`: se chiede immagini, la galleria; se
/// chiede altro — o non dice niente — l'archivio del telefono.
Future<List<String>> _scegli(FileSelectorParams parametri) async {
  if (_chiedeUnImmagine(parametri.acceptTypes)) {
    try {
      final scelta = await ImagePicker().pickImage(source: ImageSource.gallery);
      return scelta == null ? const <String>[] : ['file://${scelta.path}'];
    } catch (_) {
      /* Permesso negato, o non c'e' galleria: alla pagina si dice niente, che
       * e' quello che dice un browser quando si annulla. */
      return const <String>[];
    }
  }
  try {
    final gruppo = archivio.XTypeGroup(
      label: 'file',
      extensions: _leEstensioni(parametri.acceptTypes),
      mimeTypes: _iTipi(parametri.acceptTypes),
    );
    final scelto = await archivio.openFile(
      acceptedTypeGroups: gruppo.allowsAny ? const [] : [gruppo],
    );
    return scelto == null ? const <String>[] : ['file://${scelto.path}'];
  } catch (_) {
    return const <String>[];
  }
}

/* `accept` arriva come lo scrive la pagina: «tutte le immagini», `.json`,
 * `application/json`, o niente. Un elenco vuoto vuol dire «un file
 * qualunque», e un file qualunque non e' una foto.
 *
 * La parola che vuol dire «tutte le immagini» qui non si scrive per esteso:
 * in Dart i commenti si annidano, e quella parola dentro un commento apre un
 * commento che non si chiude piu' — si e' mangiata meta' del file. */
bool _chiedeUnImmagine(List<String> chiesti) =>
    chiesti.isNotEmpty &&
    chiesti.every(
      (uno) =>
          uno.startsWith('image/') ||
          const [
            '.jpg',
            '.jpeg',
            '.png',
            '.webp',
            '.gif',
            '.heic',
          ].contains(uno.toLowerCase()),
    );

List<String> _leEstensioni(List<String> chiesti) => [
  for (final uno in chiesti)
    if (uno.startsWith('.')) uno.substring(1).toLowerCase(),
];

List<String> _iTipi(List<String> chiesti) => [
  for (final uno in chiesti)
    if (uno.contains('/')) uno.toLowerCase(),
];

/// Un collegamento che porta fuori dalla plancia: si apre nel browser del
/// telefono, non nel riquadro.
///
/// La plancia ne ha qualcuno, e non sono di contorno: il tasto «Sostieni il
/// progetto» va su PayPal, l'autorizzazione delle segnalazioni su
/// `github.com/login/device`, il meteo su Windy, un indirizzo su una mappa.
/// Dentro Home Assistant si aprono in una scheda nuova; qui la scheda nuova
/// non c'e', e prima di adesso si toccavano e non succedeva niente.
///
/// Solo `http` e `https`. Un `blob:` o un `data:` non e' un posto dove
/// andare: e' un file che la pagina ha fatto, e lo apre lei.
Future<void> _fuori(String indirizzo) async {
  final dove = Uri.tryParse(indirizzo);
  if (dove == null || !siApreFuori(dove)) return;
  /* Il telefono stesso, nel browser del telefono, non e' mai un posto: vedi
   * [eDelTelefono]. */
  if (eDelTelefono(dove)) return;
  /* Su iPhone non si esce a pagare: vedi [eUnPagamentoFuori]. */
  if (defaultTargetPlatform == TargetPlatform.iOS && eUnPagamentoFuori(dove)) {
    return;
  }
  try {
    await launchUrl(dove, mode: LaunchMode.externalApplication);
  } catch (_) {
    /* Nessun browser, o il sistema ha detto no: alla pagina non si dice
     * niente, che e' quello che vede chi tocca un collegamento morto. */
  }
}

/// Ascolta la pagina del quadro quando chiede di scaricare o stampare una
/// sua carta ([canaleDellaCarta]). Va chiesto **prima** di aprire la pagina:
/// il canale lo trova solo una pagina caricata dopo.
Future<void> ascoltaLaCarta(
  WebViewController controllore,
  void Function(String detto) quando,
) => controllore.addJavaScriptChannel(
  canaleDellaCarta,
  onMessageReceived: (messaggio) => quando(messaggio.message),
);

/// Scarica o stampa la carta chiesta, col telefono, e dice com'e' andata:
///
///  - `avviato`: lo scaricamento e' partito (Android: lo porta avanti il
///    gestore dei download del telefono, che avvisa quando ha finito e mette
///    il file in «Download»);
///  - `aperta`: la finestra del telefono e' aperta — quella di stampa, o su
///    iPhone quella che salva il file in «File»;
///  - `no`: non ci si e' riusciti.
///
/// Non solleva mai: alla pagina si dice sempre qualcosa.
Future<String> faiLaCarta(CartaChiesta chiesta) async {
  try {
    if (Platform.isAndroid && !chiesta.stampa) {
      final partito = await canaleDellaFinestra.invokeMethod<bool>(
        'scaricaLaCarta',
        {'indirizzo': chiesta.indirizzo.toString(), 'nome': chiesta.nome},
      );
      return partito == true ? 'avviato' : 'no';
    }
    final risposta = await http
        .get(chiesta.indirizzo)
        .timeout(const Duration(seconds: 30));
    final corpo = risposta.bodyBytes;
    if (risposta.statusCode != 200 || !eUnPdf(corpo)) return 'no';
    /* Una cartella sua, svuotata ogni volta: una ricevuta non resta in giro
     * nel telefono piu' di quanto serve a stamparla. */
    final cartella = Directory('${(await getTemporaryDirectory()).path}/carte');
    if (cartella.existsSync()) await cartella.delete(recursive: true);
    await cartella.create(recursive: true);
    final file = File('${cartella.path}/${chiesta.nome}');
    await file.writeAsBytes(corpo, flush: true);
    final aperta = await canaleDellaFinestra.invokeMethod<bool>(
      chiesta.stampa ? 'stampaLaCarta' : 'salvaLaCarta',
      {'percorso': file.path, 'nome': chiesta.nome},
    );
    return aperta == true ? 'aperta' : 'no';
  } catch (_) {
    return 'no';
  }
}

/// Se quei byte cominciano come un PDF: un no del quadro scritto in chiaro
/// non si manda alla stampante.
bool eUnPdf(List<int> corpo) =>
    corpo.length > 4 &&
    corpo[0] == 0x25 &&
    corpo[1] == 0x50 &&
    corpo[2] == 0x44 &&
    corpo[3] == 0x46;

Future<void> ricarica(WebViewController controllore, Uri pagina) =>
    controllore.reload();

/// Se la pagina risponde: le si fa fare un nulla, e si aspetta che l'abbia
/// fatto. Una pagina col suo JavaScript fermo — o con Android fermo sotto di
/// lei — non torna mai: chi chiede mette la sua scadenza
/// (`muro/custode_del_muro.dart`).
Future<void> risponde(WebViewController controllore) =>
    controllore.runJavaScript('void 0');

/// Apre una pagina nel riquadro. Qui basta chiederlo: quando la pagina e'
/// arrivata lo dice il WebView, con `onPageFinished` — e prima ancora la
/// pagina stessa, appena e' in piedi (vedi [costruisciIlControllore]).
Future<void> apriLaPagina(WebViewController controllore, Uri pagina) =>
    controllore.loadRequest(pagina);

/// Dice alla pagina quanto prendono le barre del telefono, adesso.
///
/// Sono due variabili CSS, e la pagina le usa nei suoi margini: cambiarle
/// costa un fotogramma e non ricarica niente — girando lo schermo la plancia
/// si risistema senza ripartire da capo.
Future<void> diciLeMisure(
  WebViewController controllore, {
  required double alto,
  required double basso,
}) async {
  try {
    await controllore.esegui(
      'document.documentElement.style.setProperty('
      '"--gdahome-alto","${alto.round()}px");'
      'document.documentElement.style.setProperty('
      '"--gdahome-basso","${basso.round()}px");',
    );
  } catch (_) {
    /* La pagina non c'e' ancora, o se n'e' andata: alla prossima. */
  }
}

/* Quello che l'app dice al pannello a muro (`lo_schermo.dart`): si somma in
 * `window.__GDAHOME_SCHERMO__`, per chi lo legge dopo, e arriva come evento
 * `gdahome:schermo` a chi ascolta adesso. Passa da `jsonEncode`: e' fatto di
 * parole decise dall'app, ma finisce dentro un programma che si esegue. */
Future<void> _diciAlPannello(
  WebViewController controllore,
  Map<String, Object?> detto,
) async {
  final json = jsonEncode(detto);
  try {
    await controllore.esegui(
      'window.__GDAHOME_SCHERMO__=Object.assign('
      'window.__GDAHOME_SCHERMO__||{},$json);'
      'window.dispatchEvent(new CustomEvent("gdahome:schermo",{detail:$json}));',
    );
  } catch (_) {
    /* La pagina se n'e' andata: alla prossima lettura. */
  }
}

/// Dice alla plancia che nessuno la sta guardando, o che qualcuno e' tornato.
///
/// La plancia sa gia' mettersi a riposo: dentro Home Assistant, quando si va
/// su un'altra pagina, chi la ospita le scrive addosso un segno — il
/// parcheggio — e lei smette di disegnare. Il patto sta scritto in due posti,
/// `ponte/plancia/src/legacy/host.js` di la' e `shared.js` di qua, e i nomi
/// sono questi.
///
/// Nell'app quel segno non glielo scriveva nessuno. Le altre schermate si
/// ricevono un `visibile` e si azzittiscono; la plancia no, e restava viva a
/// pieno ritmo sotto una schermata che non la mostrava: il suo disegno da
/// settecento righe due volte al secondo, i suoi timer, le sue animazioni.
/// Non si vedeva, ma si sentiva — il telefono che si scalda con la plancia
/// aperta, e gli scatti sulle schermate dell'app.
///
/// Al ritorno si manda anche un `pageshow`, che e' il modo con cui la plancia
/// capisce «rimettiti in pari»: e' quello che fa gia' chi la ospita dentro
/// Home Assistant, e due modi diversi di svegliarla sarebbero due modi da
/// tenere allineati.
Future<void> parcheggia(
  WebViewController controllore,
  bool parcheggiata,
) async {
  final detto = parcheggiata ? 'true' : 'false';
  try {
    await controllore.esegui(
      'window.__DASHBOARDMODERN_PARCHEGGIATA__=$detto;'
      'window.dispatchEvent(new CustomEvent('
      '"dashboardmodern:parcheggio",{detail:{parcheggiata:$detto}}));'
      '${parcheggiata ? '' : 'window.dispatchEvent(new Event("pageshow"));'}',
    );
  } catch (_) {
    /* La pagina non c'e' ancora, o se n'e' andata: al prossimo giro. */
  }
}

/// Dice alla plancia che il filo dell'app con la casa c'e', di nuovo.
///
/// La plancia non lo puo' sapere da sola: la sua presa va al servitore del
/// telefono, e `auth_ok` arriva solo quando c'e' il filo. Senza questo
/// riprovava coi suoi tempi — una scala che sale fino a trenta secondi — e al
/// rientro dalla tasca restava col pallino rosso a filo gia' tornato, finche'
/// non la si ricaricava. Adesso si ricollega subito, e se si crede collegata
/// lo verifica con un `ping` (`connection-recovery-section.js`, che ascolta
/// `gdahome:filo`). Non ricarica niente.
Future<void> ilFiloCE(WebViewController controllore) async {
  try {
    await controllore.esegui(
      'window.dispatchEvent(new CustomEvent("gdahome:filo"));',
    );
  } catch (_) {
    /* La pagina non c'e' ancora, o se n'e' andata: quando arriva si collega
     * da se'. */
  }
}

/// Consegna alla pagina del quadro il codice che apre il cruscotto.
///
/// **La stessa strada della tessera dentro Home Assistant**
/// (`ponte/carta/plancia.js`): un `postMessage` con la stessa forma, che la
/// pagina ascolta gia'. Dentro Home Assistant il codice non si ribatte da un
/// pezzo; nell'app si ribatteva, perche' l'app aveva solo l'indirizzo.
///
/// Non nell'indirizzo, e per il motivo di sempre: un `#chiave=…` finirebbe
/// nella cronologia e in ogni schermata che qualcuno manda per chiedere aiuto.
///
/// Il codice si incolla dentro un `postMessage` passando da `jsonEncode`, non
/// fra due apici: di la' c'e' una riga scritta da qualcuno in una casella, e
/// un apice in mezzo trasformerebbe una chiave in un pezzo di programma.
///
/// Si manda piu' di una volta, come fa la tessera: `load` dice che il
/// documento c'e', non che il suo script e' arrivato in fondo ad attaccare
/// l'ascoltatore. Tre colpi a distanza crescente costano tre messaggi e
/// tolgono una corsa che si perde in silenzio.
///
/// [pagina] e' il quadro a cui la chiave e' destinata, e **a ogni colpo** —
/// anche quelli ritardati — si guarda prima quale pagina c'e' adesso nel
/// WebView: se non e' sulla stessa origine (schema, casa, porta), quel colpo
/// non parte. Lo script poi ricontrolla dentro la pagina, consegna solo alla
/// finestra principale e con l'origine esatta al posto di `"*"`: vedi
/// [ilCodiceDellaConsegna].
Future<void> consegnaLaChiave(
  WebViewController controllore,
  String chiave, {
  required Uri pagina,
}) async {
  if (chiave.isEmpty) return;
  for (final fra in const [
    Duration.zero,
    Duration(milliseconds: 300),
    Duration(milliseconds: 1500),
  ]) {
    if (fra > Duration.zero) await Future<void>.delayed(fra);
    try {
      final codice = ilCodiceDellaConsegna(
        chiave: chiave,
        pagina: pagina,
        adesso: await controllore.currentUrl(),
      );
      if (codice == null) continue;
      await controllore.esegui(codice);
    } catch (_) {
      /* La pagina non c'e' ancora, o se n'e' andata: c'e' il colpo dopo. */
    }
  }
}

/// Apre il cruscotto nel browser del telefono, col suo biglietto.
///
/// Fuori dall'app il codice non si consegna: quello e' un browser di un
/// altro, e a una scheda aperta con `launchUrl` non si parla. Nell'indirizzo
/// il codice non ci va — finirebbe nella cronologia — e ci va un biglietto,
/// che vale un minuto e una volta sola (`biglietto.dart`): il cruscotto lo
/// cambia con il codice appena si apre, e non lo chiede. Se il quadro non
/// risponde si apre la pagina com'e', e il codice lo chiede lei, come prima.
Future<void> apriFuori(Uri pagina, String chiave) async {
  if (!siApreFuori(pagina)) return;
  await launchUrl(
    await conIlBiglietto(pagina, chiave),
    mode: LaunchMode.externalApplication,
  );
}

/// Apre la Configurazione della plancia: la sua pagina, quella vera.
///
/// La maniglia la mette il servitore in fondo alla pagina
/// (`Premesse.laConfigFuoriDallaPlancia`), e riprova da se' finche' la
/// linguetta della plancia non ha il suo ascoltatore. Se la pagina non c'e'
/// ancora — il WebView appena nato — si ripiega sull'indirizzo, che la apre
/// appena caricata.
Future<void> apriLaConfig(WebViewController controllore, Uri pagina) async {
  try {
    await controllore.esegui(
      'window.gdahomeApriLaConfig&&window.gdahomeApriLaConfig()',
    );
  } catch (_) {
    try {
      await controllore.loadRequest(pagina.replace(fragment: 'gdahome-config'));
    } catch (_) {
      /* Niente da fare: la Config si apre alla prossima. */
    }
  }
}

/// Riporta la plancia dov'era prima della Configurazione.
Future<void> tornaDallaConfig(WebViewController controllore) async {
  try {
    await controllore.esegui(
      'window.gdahomeTornaDallaConfig&&window.gdahomeTornaDallaConfig()',
    );
  } catch (_) {
    /* La pagina non c'e' ancora: non c'e' nemmeno da dove tornare. */
  }
}

/// Apre la pagina Automazioni della plancia, a schermo pieno.
///
/// La maniglia la mette la plancia stessa (`automazioni-section.js`): una
/// pagina appena nata i suoi script li sta ancora leggendo, e allora si
/// riprova qualche volta, come fa la maniglia della Config da se'. Una plancia
/// vecchia che la maniglia non ce l'ha non fa niente: la voce non apre
/// niente, e non rompe niente.
Future<void> apriLeAutomazioni(WebViewController controllore) =>
    apriAPienoSchermo(controllore, PaginaDellaPlancia.automazioni);

/// Apre una pagina della plancia a schermo pieno — le Automazioni, i
/// Dispositivi, gli Aiutanti — tirando la sua maniglia (`pagine.dart`). Come
/// per le Automazioni, una pagina appena nata la maniglia non ce l'ha ancora:
/// si riprova qualche volta.
Future<void> apriAPienoSchermo(
  WebViewController controllore,
  PaginaDellaPlancia pagina,
) async {
  final maniglia = pagina.apri;
  for (final fra in const [
    Duration.zero,
    Duration(milliseconds: 400),
    Duration(milliseconds: 1200),
    Duration(milliseconds: 2500),
  ]) {
    if (fra > Duration.zero) await Future<void>.delayed(fra);
    try {
      final fatto = await controllore.eseguiEChiedi(
        '!!(window.$maniglia&&window.$maniglia())',
      );
      if (fatto == true || fatto.toString() == 'true') return;
    } catch (_) {
      /* La pagina non c'e' ancora: c'e' il colpo dopo. */
    }
  }
}

/// Apre una pagina della plancia per linguetta — la prima di [linguette]
/// che c'e' — come se la si toccasse: e' dove porta il tocco su una
/// notifica (`notifiche/dove_apre.dart`). Le linguette sono parole dell'app,
/// e passano da `jsonEncode`.
///
/// Una pagina appena nata le linguette non le ha ancora: si riprova per
/// qualche secondo. `false` se nessuna c'e': chi ha chiamato apre la pagina
/// della notifica.
Future<bool> apriLaLinguetta(
  WebViewController controllore,
  List<String> linguette,
) async {
  final quali = jsonEncode(linguette);
  for (final fra in const [
    Duration.zero,
    Duration(milliseconds: 400),
    Duration(milliseconds: 1200),
    Duration(milliseconds: 2500),
  ]) {
    if (fra > Duration.zero) await Future<void>.delayed(fra);
    try {
      final fatto = await controllore.eseguiEChiedi(
        '(function(q){var t=Array.prototype.slice.call('
        'document.querySelectorAll(".tab[data-tab]"));'
        'for(var i=0;i<q.length;i++){for(var j=0;j<t.length;j++){'
        'if(t[j].getAttribute("data-tab")===q[i]){t[j].click();return true;}}}'
        'return false;})($quali)',
      );
      if (fatto == true || fatto.toString() == 'true') return true;
    } catch (_) {
      /* La pagina non c'e' ancora: c'e' il colpo dopo. */
    }
  }
  return false;
}

/// Riporta la plancia dov'era prima delle Automazioni.
Future<void> tornaDalleAutomazioni(WebViewController controllore) =>
    tornaDaPienoSchermo(controllore, PaginaDellaPlancia.automazioni);

/// Riporta la plancia dov'era prima di una sua pagina a schermo pieno.
Future<void> tornaDaPienoSchermo(
  WebViewController controllore,
  PaginaDellaPlancia pagina,
) async {
  final maniglia = pagina.torna;
  try {
    await controllore.esegui('window.$maniglia&&window.$maniglia()');
  } catch (_) {
    /* La pagina non c'e' ancora: non c'e' nemmeno da dove tornare. */
  }
}

/// Passa alla plancia un dispositivo appena abbinato, perche' chieda lei dove
/// va a finire (#54, passo 4).
///
/// La maniglia la mette la plancia stessa — `installDoveLoMettoSection` la
/// appende a `window` — e a scrivere e' lei: le sue sezioni hanno cinque
/// forme diverse, e scriverle dall'app vorrebbe dire scriverle due volte.
///
/// [dispositivo] arriva **gia' in JSON**, da `ilFoglietto`: qui non si
/// costruisce niente a mano. Il nome del dispositivo lo scrive chi ha il
/// telefono in mano e finisce dentro un programma che si esegue, quindi passa
/// da `jsonEncode`, che le virgolette e le barre le chiude lui.
Future<void> doveLoMetto(
  WebViewController controllore,
  String dispositivo,
) async {
  try {
    await controllore.esegui(
      'window.gdahomeDoveLoMetto&&window.gdahomeDoveLoMetto($dispositivo)',
    );
  } catch (_) {
    /* La pagina non c'e' ancora, o e' una plancia vecchia che quella maniglia
     * non ce l'ha: il dispositivo in casa c'e' lo stesso, e la sezione si
     * sceglie dall'editor come si e' sempre fatto. */
  }
}

/// Come e' andata la richiesta di premere un tasto per conto dell'auto.
enum ComeEAndataInAuto {
  /// Premuto. Il comando e' finito, e non si ripete.
  fatto,

  /// La pagina c'e' e ha detto di no: l'elenco delle azioni rapide e' cambiato
  /// da quando la fotografia e' partita, e quel tasto adesso non c'e' piu' o
  /// sta altrove. Non si riprova: riprovare non lo fa tornare.
  no,

  /// La pagina non ha ancora la maniglia. Non vuol dire no: le sezioni della
  /// plancia si installano mentre la pagina arriva, e chi chiede troppo presto
  /// non trova niente. Si riprova fra poco.
  aspetta,
}

/// Chiede alla plancia di premere il tasto che l'auto ha chiesto.
///
/// Il confronto con l'elenco di adesso lo fa la pagina, non l'app: le azioni
/// rapide stanno nella sua configurazione, e chi le preme e' la sua `qaRun` —
/// con la conferma che un'azione puo' chiedere e i servizi che chiama. Se da
/// quando la fotografia e' partita qualcuno le ha riordinate, la pagina non
/// preme niente: un tasto che fa un'altra cosa e' peggio di un tasto che non
/// fa niente.
///
/// Il segno passa da [jsonEncode]: dentro c'e' il nome di un'azione, scritto
/// da chi ha la casa, e finisce dentro un programma che si esegue.
Future<ComeEAndataInAuto> premiPerLAuto(
  WebViewController controllore,
  String segno,
) async {
  try {
    final detta = await controllore.eseguiEChiedi(
      '(function(){var q=window.gdahomeFotoInAuto;'
      'if(!q||!q.premi)return "aspetta";'
      'return q.premi(${jsonEncode(segno)})?"fatto":"no";})()',
    );
    final risposta = detta.toString();
    if (risposta.contains('fatto')) return ComeEAndataInAuto.fatto;
    if (risposta.contains('aspetta')) return ComeEAndataInAuto.aspetta;
    return ComeEAndataInAuto.no;
  } catch (_) {
    /* La pagina non c'e' ancora, o e' una plancia piu' vecchia di questa
     * maniglia: si aspetta, e se non arriva il comando scade da solo. */
    return ComeEAndataInAuto.aspetta;
  }
}

/// Il riquadro che mostra il WebView.
///
/// Su Android, con [ibrido], il riquadro lo compone il sistema per conto suo
/// (composizione ibrida): Flutter gli lascia il buco e disegna intorno. Senza,
/// il WebView disegna in una tessitura che Flutter ricompone a ogni suo
/// fotogramma — e una plancia che si muove sempre e' un fotogramma dietro
/// l'altro, sulla stessa scheda video dell'app. Sull'iPhone la scelta non
/// c'e': e' sempre il sistema a comporre.
Widget riquadroDelWebView(
  WebViewController controllore, {
  required bool ibrido,
  bool nativo = false,
}) {
  final piattaforma = controllore.platform;
  /* Sul pannello a muro la mostra Android, fuori da Flutter
   * (`nativa.dart`): Flutter non la ricompone piu' a ogni fotogramma. */
  if (nativo && piattaforma is AndroidWebViewController) {
    return PlanciaNativa(
      controllore: piattaforma,
      ripiego: WebViewWidget(controller: controllore),
    );
  }
  if (ibrido && piattaforma is AndroidWebViewController) {
    final vista = WebViewWidget.fromPlatformCreationParams(
      params: AndroidWebViewWidgetCreationParams(
        controller: piattaforma,
        displayWithHybridComposition: true,
      ),
    );
    /* Col menu aperto fino in fondo la plancia esce dalla scena: composta dal
     * sistema, rallenterebbe tutto quello che le scorre sopra
     * (`planciaCopertaDelTutto`). `Offstage` la tiene viva e caricata. */
    return ValueListenableBuilder<bool>(
      valueListenable: planciaCopertaDelTutto,
      builder: (_, coperta, figlio) =>
          Offstage(offstage: coperta, child: figlio),
      child: vista,
    );
  }
  return WebViewWidget(controller: controllore);
}

/* La vibrazione della plancia, sull'iPhone.
 *
 * La plancia, a ogni tocco che comanda qualcosa, fa `navigator.vibrate(5)`:
 * su Android il telefono da' il colpetto, sull'iPhone il WebView quella
 * funzione non ce l'ha e il tocco resta muto. Gliela si mette, a pagina
 * caricata, e la si fa arrivare qui: il colpetto lo da' l'app, col motore
 * dell'iPhone. Piu' e' lunga la vibrazione chiesta, piu' e' deciso il colpo. */
const _canaleDellaVibrazione = 'gdahomeVibra';

Future<void> _vibraSullIPhone(WebViewController controllore) async {
  try {
    await controllore.esegui(
      'if (!navigator.vibrate) { navigator.vibrate = function (p) {'
      ' var ms = Array.isArray(p) ? (p[0] || 0) : (p || 0);'
      ' try { $_canaleDellaVibrazione.postMessage(String(ms)); } catch (e) {}'
      ' return true; }; }',
    );
  } catch (_) {
    /* Senza colpetto la plancia funziona lo stesso. */
  }
}

void _vibra(int ms) {
  if (ms <= 0) return;
  if (ms <= 6) {
    unawaited(HapticFeedback.selectionClick());
  } else if (ms <= 12) {
    unawaited(HapticFeedback.lightImpact());
  } else {
    unawaited(HapticFeedback.mediumImpact());
  }
}
