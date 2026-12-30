/// Il servitore: il server locale che serve la plancia vera al WebView.
///
/// La plancia di DashboardModern e' una pagina web, e l'app la fa girare
/// dentro un WebView **cosi' com'e'**, senza rifarla: stessa grafica, stesse
/// interazioni, stessa configurazione di quella che si vede in Home Assistant.
/// Perche' funzioni le servono due cose che dal telefono non ci sono: i suoi
/// file, che stanno in Home Assistant, e un WebSocket che parli Home Assistant
/// sullo stesso indirizzo da cui e' arrivata la pagina.
///
/// Tutte e due le da' questo server, che ascolta su `127.0.0.1` e non e'
/// raggiungibile da nessun altro:
///
///  - i file li chiede al ponte, sul filo, con `ponte/http`, e li tiene sul
///    disco: il percorso ha dentro un'impronta che cambia a ogni aggiornamento
///    dell'integrazione, quindi un file preso una volta vale finche' esiste;
///  - `/api/websocket` e' **cucito** sul filo dell'app: la pagina crede di
///    parlare con Home Assistant, e i suoi messaggi passano dal filo con i
///    numeri del filo, e tornano con i suoi. Home Assistant vuole numeri sempre
///    crescenti su un filo, e due contatori non possono spartirsene uno;
///  - le chiamate REST della plancia — lo storico, le istantanee delle
///    telecamere — vanno al ponte allo stesso modo dei file.
///
/// La pagina si serve con in testa uno script che le dice di essere
/// **ospitata**: e' il modo in cui la plancia gira dentro il pannello di Home
/// Assistant, e in quel modo non chiede nessun segno — usa il WebSocket che
/// trova, ed e' il nostro. Nessuna credenziale di Home Assistant arriva mai
/// alla pagina, e nemmeno al telefono.
///
/// Chi puo' bussare a questo server: **solo il WebView dell'app**. Sul
/// telefono `127.0.0.1` lo raggiunge qualunque altra app, e nel browser
/// qualunque pagina; e da questo server, attraverso il filo, si comanda la
/// casa. Percio' la porta ha una chiave: la pagina si apre con la chiave
/// nell'indirizzo — che conosce solo chi l'ha aperta, cioe' l'app — e da li'
/// in poi la chiave viaggia in un biscotto, che il browser mette da se' su
/// ogni richiesta della pagina e che nessun altro ha. Senza, si riceve un no.
///
/// **Ogni casa ha il suo deposito.** Le case di un telefono sono case
/// diverse, con ponti diversi: un file preso da una non vale per l'altra,
/// anche quando il percorso e' lo stesso — e con la stessa versione della
/// plancia lo e'. Percio' i file si tengono in una cartella per casa, e al
/// WebView si dice di richiedere ogni volta (costa un giro sul telefono, non
/// sulla rete: risponde questo server, dal disco, e se non e' cambiato niente
/// risponde «uguale» senza nemmeno leggerlo). Le foto di casa (`/local/`,
/// `/dashboardmodern_static/www/`) non hanno impronta e il nome lo sceglie chi
/// le carica: quelle non si tengono affatto.
///
/// E nessun service worker su questa porta: uno registrato da una pagina
/// resterebbe li' anche per le pagine delle altre case.
///
/// Niente Flutter qui dentro, ed e' voluto: si prova per intero senza uno
/// schermo, e gira anche da solo, da riga di comando, per il collaudo.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:isolate';
import 'dart:math';
import 'dart:typed_data';

import 'package:flutter/foundation.dart' show visibleForTesting;

import '../misure/lavori.dart';
import '../misure/polso.dart';
import '../parole.dart';
import '../ponte/altrove/altrove.dart';
import '../ponte/errori.dart';
import '../ponte/filo.dart';
import 'cucitura.dart';
import 'precarichi.dart';
import 'il_no.dart';
import 'pannello.dart';
import 'premesse.dart';
import 'ritratto.dart';

/// Come si trova il filo, adesso.
///
/// E' una funzione e non un filo perche' il filo cambia — si cambia casa, cade
/// e si rialza — e il servitore vive piu' a lungo di ognuno di loro.
typedef TrovaIlFilo = Filo? Function();

/// I tipi dei file, dall'estensione. Quelli di un modulo JavaScript **devono**
/// essere `text/javascript`: un browser un modulo con un altro tipo non lo
/// esegue, e la plancia e' fatta di duecentosettanta moduli.
const _tipi = <String, String>{
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

/// Un percorso che si puo' aprire sul disco. Niente `..` — e' un percorso, e
/// chi lo chiede e' una pagina web — niente caratteri di controllo, e niente
/// barra rovesciata, che su qualche sistema separa le cartelle.
///
/// Gli spazi e le lettere accentate ci sono, e prima non c'erano: i file
/// della plancia hanno nomi semplici, ma sotto `/local/` stanno le foto di
/// casa, e quei nomi li sceglie chi le ha scattate. «mia auto.png» arriva
/// come `mia%20auto.png`, che `Uri.path` riporta con lo spazio dentro: la
/// regola di prima lo chiamava «percorso strano» e rispondeva 400, e la foto
/// dell'auto non si vedeva. Nel browser dentro Home Assistant si vede.
final _percorsoDelFile = RegExp(r'^/[^\x00-\x1f\\]+$');

/// Un percorso da rimandare al ponte: quello delle chiamate REST, che qui
/// non si apre e non tocca nessun disco.
final _percorsoBuono = RegExp(r'^/[^\x00-\x1f]+$');

/// La cartella dei file della plancia.
const _fissi = '/dashboardmodern_static/';

/// Le immagini che stanno in `config/www` di Home Assistant.
///
/// La plancia le chiama cosi' da sempre — `/local/foto.jpg` — perche' dentro
/// Home Assistant e' Home Assistant a servirle. Qui la plancia gira dietro il
/// servitore, e quell'indirizzo non porterebbe da nessuna parte: passa dal
/// ponte come tutto il resto, e il ponte le legge dal disco. Cosi' la stessa
/// configurazione mostra la stessa foto in tutti e due i posti.
const _diCasa = '/local/';

/// Le foto che la plancia carica: il nome lo sceglie chi le carica, e
/// ricaricarne una col nome di prima e' normale. Non si tengono.
const _fotoCaricate = '/dashboardmodern_static/www/';

/// Se un file si tiene sul disco: quelli della plancia si', le foto di casa
/// no (vedi [_diCasa] e [_fotoCaricate]).
bool _siTiene(String percorso) =>
    percorso.startsWith(_fissi) && !percorso.startsWith(_fotoCaricate);

/// Il nome della cartella di una casa: il suo identificativo, scritto in modo
/// che sia sempre un nome di cartella e nient'altro — niente barre, niente
/// punti, qualunque cosa ci sia dentro.
String cartellaDellaCasa(String casa) =>
    base64Url.encode(utf8.encode(casa)).replaceAll('=', '');

/// Quanto puo' essere grande il corpo di una chiamata REST della plancia.
const _corpoMassimo = 4 * 1024 * 1024;

/// Il biscotto che porta la chiave, e il nome della chiave nell'indirizzo.
const _biscotto = 'gdahome';
const _ingresso = 'ingresso';

/// La porta su cui il servitore ascolta sul telefono. **Fissa, e non a caso.**
///
/// Un browser tiene quello che una pagina si salva — e la plancia ci salva la
/// sua configurazione — per **origine**, e l'origine e' fatta anche dalla
/// porta. Con una porta diversa a ogni avvio, ogni avvio era una pagina nuova
/// che non si ricordava niente: la plancia ripartiva vuota, con «la dashboard
/// e' quasi pronta», e si riempiva solo quando riusciva a rileggersi dal
/// ponte. Col filo giu' — un telefono che si riapre fuori casa, e il
/// centralino ci mette qualche secondo — non ci riusciva, e sembrava che la
/// configurazione fosse andata persa. Non era persa: era su un'altra origine,
/// e nessuno l'avrebbe piu' letta.
///
/// Il numero non vuol dire niente: e' alto, fuori da quelli che si assegnano
/// da soli, e non e' di nessun servizio conosciuto. Su `127.0.0.1` la puo'
/// raggiungere un'altra app del telefono, ma senza la chiave non ne cava
/// niente — la chiave nasce col servitore e non e' nell'indirizzo di nessuno.
const int portaDiCasa = 43117;

/// Quante porte si provano prima di arrendersi a una qualunque.
const int porteDaProvare = 8;

/// Quanto si aspetta il filo prima di dire alla pagina che non c'e': e' il
/// tempo di una riconnessione, non di piu'.
const _attesaDelFilo = Duration(seconds: 20);

/// Quanto si aspetta una commissione. Piu' di un comando: un file da un
/// megabyte che passa dal centralino, su una rete del cellulare, ci mette il
/// suo tempo, e un file che arriva tardi vale piu' di un file che non arriva.
const _attesaDellaCommissione = Duration(seconds: 90);

class Servitore {
  Servitore({
    required TrovaIlFilo filo,
    required this.cartella,
    this.lingua = 'it',
    this.portaAperta = false,
    bool leggera = false,
    void Function(String)? racconta,
    Future<void> Function(String percorso)? primaDiTenere,
  }) : _trovaIlFilo = filo,
       _racconta = racconta ?? ((_) {}),
       // ignore: prefer_initializing_formals
       _primaDiTenere = primaDiTenere {
    premesse
      ..lingua = lingua
      ..leggera = leggera;
  }

  final TrovaIlFilo _trovaIlFilo;

  /// Serve alle prove, e soltanto a loro: quello che si aspetta prima di
  /// tenere un file sul disco. Con un'attesa li' dentro si vede che il
  /// browser il suo file lo riceve lo stesso, senza aspettare il disco.
  final Future<void> Function(String percorso)? _primaDiTenere;

  /// `true` quando la radice (`/`) porta alla pagina, chiave compresa. Serve
  /// al servitore da riga di comando, dove chi bussa e' il collaudo; sul
  /// telefono nessuno deve poter chiedere la chiave a nessuno.
  final bool portaAperta;

  /// Quanto prendono le barre del telefono, in punti CSS: l'orologio in
  /// cima, i tasti (o la barretta) in fondo.
  ///
  /// La pagina arriva ai bordi dello schermo — il suo fondo passa sotto
  /// tutt'e due — e questi due numeri le dicono dove non deve scrivere.
  /// Prima li teneva l'app, lasciando due bande vuote intorno al riquadro: la
  /// plancia sembrava una pagina dentro una cornice, e sopra e sotto l'aria
  /// era doppia — quella della cornice piu' quella della pagina.
  ///
  /// Si riscrivono girando lo schermo, e allora la pagina non si ricarica: le
  /// due misure sono variabili CSS, e l'app le cambia da fuori.
  ({double alto, double basso}) get margini => premesse.margini;
  set margini(({double alto, double basso}) quanto) =>
      premesse.margini = quanto;

  /// La plancia senza quello che un telefono non regge.
  ///
  /// Il foglio di stile della plancia ha settantadue animazioni che non
  /// finiscono mai — puntini che pulsano, fiamme che tremolano — e sedici
  /// sfocature dietro le tessere, fino a quarantadue pixel. Nel browser di un
  /// computer non si notano; in un WebView su un telefono vogliono dire
  /// ridisegnare tutto sessanta volte al secondo, per sempre, sulla stessa
  /// scheda video che deve disegnare anche l'app: e l'app va a scatti. Con
  /// questa le animazioni infinite fanno un giro e si fermano, e le
  /// sfocature spariscono. Si cambia da fuori, e vale dalla pagina dopo.
  bool get leggera => premesse.leggera;
  set leggera(bool quanto) => premesse.leggera = quanto;

  /// La chiave della porta: nasce con il servitore, e la conosce solo chi
  /// apre la pagina dall'indirizzo che [paginaDi] da'.
  final String chiave = _chiaveNuova();

  /// Dove si tengono i file della plancia, fra un'apertura e l'altra: qui
  /// dentro, una cartella per casa ([deposito]).
  final Directory cartella;

  /// La cartella della casa che si sta servendo adesso. Senza una casa —
  /// le prove, il collaudo — e' [cartella] stessa.
  Directory get deposito {
    final casa = premesse.casa;
    if (casa.isEmpty) return cartella;
    return Directory('${cartella.path}/case/${cartellaDellaCasa(casa)}');
  }

  /// Il segno con cui il WebView chiede «e' cambiato?»: uno per casa. Un file
  /// tenuto dal WebView per un'altra casa ha un altro segno, e si rimanda.
  String get _segnoDellaCasa => '"gdahome-${cartellaDellaCasa(premesse.casa)}"';

  /// Chi sta arrivando, per casa: due case chiedono lo stesso percorso, e non
  /// e' lo stesso file.
  String _voce(String percorso) => '${premesse.casa}\n$percorso';

  /// La lingua della plancia: sceglie quale pagina si apre e cosa si dice
  /// alla pagina.
  final String lingua;

  final void Function(String) _racconta;

  /// Il pannello che si sta servendo. Si scrive prima di aprire la pagina:
  /// e' da qui che la pagina sa quale istanza e quale profilo e'.
  PannelloDellaPlancia? get pannello => premesse.pannello;
  set pannello(PannelloDellaPlancia? quale) => premesse.pannello = quale;

  HttpServer? _server;

  /* La porta chiesta ad [alza]: quella su cui rialzarsi se il sistema ci
   * chiude la nostra (vedi [rimettiInPiedi]). */
  int _portaChiesta = 0;
  bool _alzato = false;
  final _inArrivo = <String, Future<_Scaricato>>{};
  final _cuciture = <Cucitura>{};

  /* L'ultima porta su cui si e' ascoltato davvero. */
  int _ultimaPorta = 0;

  /// Su quale porta si ascolta. Solo dopo [alza].
  ///
  /// Anche quando il sistema ha chiuso la porta e [rimettiInPiedi] non l'ha
  /// ancora rialzata, resta quella di prima, e mai zero. «Mi è arrivata la
  /// notifica del movimento e mi ha aperto una pagina web: Safari, 127.0.0.1,
  /// porta rete limitata.» Su iPhone l'app in tasca perde la porta; tornando
  /// davanti — dal tocco di una notifica — la plancia rifaceva il suo
  /// indirizzo prima che la porta fosse rialzata, e senza server la porta
  /// diceva 0: l'indirizzo cambiava in `http://127.0.0.1:0/…`, il riquadro lo
  /// apriva, e quando il WebView chiedeva se poteva andarci la porta era gia'
  /// rialzata, l'indirizzo «giusto» era tornato quello vero, e `:0` non era
  /// piu' «di casa»: finiva nel browser del telefono.
  int get porta => _server?.port ?? _ultimaPorta;

  /// Da dove la pagina viene servita: `http://127.0.0.1:<porta>`.
  Uri get radice => Uri(scheme: 'http', host: '127.0.0.1', port: porta);

  bool get acceso => _server != null;

  /// La pagina da aprire nel WebView per questo pannello, con la chiave. Da
  /// qui in poi e' questo il pannello che si serve.
  Uri paginaDi(PannelloDellaPlancia quale, {String casa = ''}) {
    pannello = quale;
    premesse.casa = casa;
    return radice.replace(
      path: quale.percorsoDellaPagina(lingua),
      queryParameters: {
        _ingresso: chiave,
        /* Quale plancia, scritto nell'indirizzo.
         *
         * La pagina non lo legge — le premesse le arrivano dal servitore — e
         * serve a una cosa sola: **essere un indirizzo diverso**. Chi guarda
         * il riquadro lo rifa' quando l'indirizzo cambia, e due plance dello
         * stesso ponte hanno gli stessi file e la stessa pagina: senza questa
         * riga, scegliere l'altra plancia non cambierebbe niente a schermo.
         *
         * Solo per quelle in piu': l'indirizzo della prima e' quello di
         * sempre, e chi ne ha una sola non vede comparire niente. */
        if (!quale.primario && quale.profilo.isNotEmpty)
          'plancia': quale.profilo,
        /* E quale casa, per la stessa ragione: due case dello stesso telefono
         * hanno la stessa pagina, e cambiando casa il riquadro si deve
         * rifare — con le premesse di quella casa, non con quelle di prima.
         * Solo se una casa c'e'. */
        if (casa.isNotEmpty) 'casa': casa,
      },
    );
  }

  /// L'indirizzo di una pagina qualunque servita da qui.
  ///
  /// Serve al ritratto di una persona, che e' una pagina nostra messa di
  /// fianco ai file della plancia. La chiave ci va lo stesso: da qui non passa
  /// niente senza.
  Uri indirizzoDi(String percorso, {Map<String, String> domande = const {}}) =>
      radice.replace(
        path: percorso,
        queryParameters: {...domande, _ingresso: chiave},
      );

  /// Si mette in ascolto. Su `127.0.0.1` e basta: nessun altro sulla rete
  /// deve poter chiedere niente a questo server.
  ///
  /// Con [porta] a zero il sistema ne da' una qualunque: va bene alle prove,
  /// che ne accendono tante insieme. Sul telefono no — li' si chiede
  /// [portaDiCasa], e il perche' e' scritto li'.
  Future<void> alza({int porta = 0}) async {
    if (_server != null) return;
    _portaChiesta = porta;
    _alzato = true;
    final server = porta == portaDiCasa
        ? await _laPortaDiCasa()
        : await HttpServer.bind(InternetAddress.loopbackIPv4, porta);
    /* `dart:io` mette di suo un'intestazione che vieta di mostrare la pagina
     * dentro un riquadro di un'altra origine. Sul telefono non cambia niente
     * — il WebView la apre per intero — ma nel collaudo la plancia sta in un
     * riquadro dentro l'app web, e senza questo il browser lo lascia vuoto.
     * La porta ha la sua chiave: chi la inquadra senza non vede niente. */
    server.defaultResponseHeaders.removeAll('x-frame-options');
    _server = server;
    _ultimaPorta = server.port;
    unawaited(_ascolta(server));
  }

  /* La porta di casa, o una vicina.
   *
   * Occupata da qualcun altro — un'altra app, o l'app stessa che si e'
   * riavviata prima che il sistema liberasse la porta — si prova la
   * successiva, e dopo qualche tentativo una qualunque: meglio una plancia
   * che riparte smemorata che una plancia che non parte. */
  Future<HttpServer> _laPortaDiCasa() async {
    for (var i = 0; i < porteDaProvare; i += 1) {
      try {
        return await HttpServer.bind(
          InternetAddress.loopbackIPv4,
          portaDiCasa + i,
        );
      } on SocketException {
        _racconta('la porta ${portaDiCasa + i} è occupata, provo la prossima');
      }
    }
    _racconta('nessuna porta di casa libera: la plancia ripartirà vuota');
    return HttpServer.bind(InternetAddress.loopbackIPv4, 0);
  }

  /// Chi bussa ha la chiave? Nel biscotto, o — la prima volta —
  /// nell'indirizzo.
  bool _haLaChiave(HttpRequest richiesta) {
    for (final uno in richiesta.cookies) {
      if (uno.name == _biscotto && uno.value == chiave) return true;
    }
    return richiesta.uri.queryParameters[_ingresso] == chiave;
  }

  void _no(HttpRequest richiesta) =>
      _rispondi(richiesta, 403, 'text/plain', utf8.encode('serve la chiave'));

  Future<void> spegni() async {
    final server = _server;
    _server = null;
    _alzato = false;
    for (final cucitura in List.of(_cuciture)) {
      await cucitura.chiudi();
    }
    await server?.close(force: true);
    /* E quello che si sta scrivendo si finisce di scrivere: il disco viene
     * dopo il browser (vedi [_metti]), e chi spegne non deve trovarsi una
     * scrittura ancora in giro — ne' un file provvisorio lasciato li'. */
    await Future.wait(List.of(_scritture));
  }

  Future<void> _ascolta(HttpServer server) async {
    try {
      await for (final richiesta in server) {
        unawaited(
          _servi(richiesta).catchError((Object errore) {
            _racconta('richiesta andata storta: $errore');
            _rispondi(richiesta, 500, 'text/plain', utf8.encode('$errore'));
          }),
        );
      }
    } catch (errore) {
      _racconta('la porta della plancia si è rotta: $errore');
    }
    /* Finito senza che nessuno l'abbia spenta: l'ha chiusa il sistema. Si
     * segna, e [rimettiInPiedi] la rialza. */
    if (identical(_server, server)) _server = null;
  }

  /// Rialza la porta se il sistema l'ha chiusa. Torna `true` se l'ha
  /// dovuta rialzare: allora la pagina che c'era non parla piu' con nessuno,
  /// e va ricaricata.
  ///
  /// «Se rimane aperta l'app poi entro e sembra tutto a posto, ma in realtà
  /// non sta facendo niente; si sistema solo chiudendola e riaprendola.» Su
  /// iPhone un'app in tasca viene sospesa, e il sistema si riprende le sue
  /// porte in ascolto: tornando, quella della plancia non c'era piu'. La
  /// pagina restava a schermo, con gli ultimi stati e i tasti, ma ogni cosa
  /// che chiedeva andava a una porta chiusa — e nessuno la riapriva, perche'
  /// per l'app il server era ancora acceso. Adesso al ritorno si bussa alla
  /// propria porta: se non risponde, si rialza (la stessa, se si puo': la
  /// pagina tiene le sue cose per indirizzo) e la pagina si ricarica.
  Future<bool> rimettiInPiedi() async {
    if (!_alzato) return false;
    final server = _server;
    if (server != null && await _risponde(server.port)) return false;
    _racconta('la porta della plancia non risponde: la rialzo');
    _server = null;
    try {
      await server?.close(force: true);
    } catch (_) {
      /* Gia' chiusa dal sistema. */
    }
    await alza(porta: _portaChiesta);
    return true;
  }

  /// Per le prove: la porta si chiude come la chiude il sistema, senza che
  /// il servitore lo sappia.
  @visibleForTesting
  Future<void> perdiLaPorta() async => _server?.close(force: true);

  static Future<bool> _risponde(int porta) async {
    try {
      final presa = await Socket.connect(
        InternetAddress.loopbackIPv4,
        porta,
        timeout: const Duration(seconds: 2),
      );
      presa.destroy();
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> _servi(HttpRequest richiesta) async {
    Polso.io.richiesteDellaPagina += 1;
    /* Il percorso **come si chiama il file**, non come viaggia.
     *
     * `Uri.path` in Dart lo da' com'e' arrivato, coi segni di percentuale
     * dentro: una foto che si chiama «mia auto.png» arriva
     * `mia%20auto.png`, e con quel nome non esiste ne' sul disco ne' per il
     * ponte — che i suoi nomi li vuole con lo spazio dentro
     * (`ponte/src/foto.js`, `PEZZO_BUONO`). Si scioglie qui, una volta, e
     * dopo si controlla: `..` e `//` si cercano su quello che il percorso
     * **e'**, non su come si scriveva. */
    final String percorso;
    try {
      percorso = Uri.decodeComponent(richiesta.uri.path);
    } catch (_) {
      _rispondi(richiesta, 400, 'text/plain', utf8.encode('percorso strano'));
      return;
    }

    if (percorso == '/' && portaAperta && pannello != null) {
      richiesta.response.redirect(paginaDi(pannello!));
      return;
    }

    /* Tutto il resto vuole la chiave: i file, le chiamate, il filo. */
    if (!_haLaChiave(richiesta)) {
      _no(richiesta);
      return;
    }

    /* Un service worker no, mai. Il browser lo chiede con questa
     * intestazione, e senza il suo file non se ne registra nessuno: su questa
     * porta passano le pagine di tutte le case, e uno rimasto da una casa
     * risponderebbe al posto delle altre. */
    if (richiesta.headers.value('service-worker') != null) {
      _rispondi(
        richiesta,
        404,
        'text/plain',
        utf8.encode('niente service worker'),
        cache: 'no-store',
      );
      return;
    }

    if (percorso == '/api/websocket') {
      if (!WebSocketTransformer.isUpgradeRequest(richiesta)) {
        _rispondi(richiesta, 426, 'text/plain', utf8.encode('WebSocket'));
        return;
      }
      /* Senza compressione: la pagina sta sullo stesso telefono, e comprimere
       * serve solo a una rete. Il WebView la chiede, e accettata costava ogni
       * messaggio compresso qui e scompresso là — un get_states da un
       * megabyte e mezzo, 10–13 ms sul filo principale, dove intanto
       * disegnano sia Flutter sia il WebView. */
      final presa = await WebSocketTransformer.upgrade(
        richiesta,
        compression: CompressionOptions.compressionOff,
      );
      Polso.io.preseDellaPagina += 1;
      final cucitura = Cucitura(_LaPresa(presa), _filoPronto);
      /* Chi ascolta la pagina e' l'adattatore, non la cucitura: la cucitura
       * il trasporto non lo conosce, ed e' l'intera ragione per cui la stessa
       * sta in piedi anche nel browser, dove un WebSocket da ascoltare non
       * c'e'. */
      presa.listen(
        (dynamic grezzo) {
          if (grezzo is String) unawaited(cucitura.dallaPagina(grezzo));
        },
        onDone: cucitura.laPaginaSeNEAndata,
        onError: (Object _) => cucitura.laPaginaSeNEAndata(),
        cancelOnError: true,
      );
      _cuciture.add(cucitura);
      cucitura.avvia().whenComplete(() => _cuciture.remove(cucitura));
      return;
    }

    if (percorso.startsWith(_fissi) || percorso.startsWith(_diCasa)) {
      await _file(richiesta, percorso);
      return;
    }

    if (percorso.startsWith('/api/')) {
      await _api(richiesta);
      return;
    }

    if (percorso == '/' && pannello != null) {
      richiesta.response.redirect(paginaDi(pannello!));
      return;
    }

    _rispondi(
      richiesta,
      404,
      'text/plain',
      utf8.encode(inLingua(it: 'qui non c\'è niente', en: 'nothing here')),
    );
  }

  /* ─── I file ───────────────────────────────────────────────────────────── */

  Future<void> _file(HttpRequest richiesta, String percorso) async {
    /* La pagina che disegna un ritratto non e' un file della plancia: e'
     * nostra, e sta di fianco ai suoi moduli perche' e' li' che li va a
     * prendere. Chiederla al ponte vorrebbe dire un 404. */
    if (percorso.endsWith('/$fileDelRitratto')) {
      _rispondi(
        richiesta,
        200,
        'text/html; charset=utf-8',
        utf8.encode(paginaDelRitratto),
      );
      return;
    }

    if (!_percorsoDelFile.hasMatch(percorso) ||
        percorso.contains('..') ||
        percorso.contains('//')) {
      _rispondi(richiesta, 400, 'text/plain', utf8.encode('percorso strano'));
      return;
    }

    final tipo = _tipoDi(percorso);
    final eLaPagina = tipo.startsWith('text/html');
    final siTiene = _siTiene(percorso);
    final sulDisco = File('${deposito.path}$percorso');
    final segno = _segnoDellaCasa;

    /* Il WebView ce l'ha gia', di questa casa, e sul disco c'e' ancora: non
     * e' cambiato niente, e non serve nemmeno leggerlo. */
    if (siTiene &&
        !eLaPagina &&
        richiesta.headers.value(HttpHeaders.ifNoneMatchHeader) == segno &&
        await sulDisco.exists()) {
      richiesta.response
        ..statusCode = HttpStatus.notModified
        ..headers.set(HttpHeaders.etagHeader, segno)
        ..headers.set(HttpHeaders.cacheControlHeader, 'no-cache');
      unawaited(richiesta.response.close().catchError((_) {}));
      return;
    }

    /* Prima si guarda se sta gia' arrivando, poi se sta sul disco, e solo
     * dopo si chiede: l'ordine conta, perche' un file che sta arrivando non
     * e' ancora sul disco, e chiederlo di nuovo vorrebbe dire due volte la
     * strada lenta per lo stesso modulo. */
    List<int>? byte;
    final inArrivo = _inArrivo[_voce(percorso)];
    if (siTiene && inArrivo == null && await sulDisco.exists()) {
      final letti = await sulDisco.readAsBytes();
      /* Un file vuoto sul disco vale come uno che non c'e'. I file si
       * scrivono senza aspettare che il disco li abbia davvero (vedi
       * [_metti]), e un telefono che si spegne di colpo puo' lasciare il nome
       * giusto su un file vuoto: servito cosi', sarebbe un modulo rotto per
       * sempre, perche' un file preso una volta vale finche' esiste. Si
       * richiede, e si riscrive. */
      if (letti.isNotEmpty) byte = letti;
    }
    if (byte == null) {
      final _Scaricato preso;
      try {
        preso =
            await (inArrivo ??
                (siTiene
                    ? _scarica(percorso, sulDisco)
                    : _commissione('GET', percorso)));
      } on ErroreDelPonte catch (errore) {
        _ilNo(richiesta, errore);
        return;
      }
      if (preso.stato != 200) {
        _rispondi(richiesta, preso.stato, preso.tipo, preso.byte);
        return;
      }
      byte = preso.byte;
    }

    if (eLaPagina) {
      /* Da qui in poi la chiave sta nel biscotto: il browser lo mette da se'
       * su ogni cosa che la pagina chiede, e su nient'altro. */
      richiesta.response.cookies.add(
        Cookie(_biscotto, chiave)
          ..path = '/'
          ..httpOnly = true
          ..sameSite = SameSite.strict,
      );
      final letta = utf8.decode(byte, allowMalformed: true);
      _rispondi(
        richiesta,
        200,
        tipo,
        utf8.encode(conLePremesse(letta)),
        cache: 'no-store',
      );
      /* E adesso i moduli, prima che il browser li chieda: la pagina dice
       * quali sono, e chiederli in pacchi e' la differenza fra un minuto e
       * qualche secondo da fuori casa. Vedi `precarichi.dart`.
       *
       * Dopo aver risposto, e senza aspettare: la pagina e' gia' partita, e
       * se il pacco non riesce i file si chiedono come si e' sempre fatto. */
      unawaited(_portaAvanti(percorso, letta));
      return;
    }
    /* Le foto di casa si danno e basta: domani possono essere un'altra. */
    if (!siTiene) {
      _rispondi(richiesta, 200, tipo, byte, cache: 'no-store');
      return;
    }
    /* Il percorso ha dentro l'impronta, e dentro una casa quello che c'e' non
     * cambia. Ma il WebView e' uno per tutte le case: lo tenga pure, e prima
     * di usarlo chieda — col segno di questa casa. */
    richiesta.response.headers.set(HttpHeaders.etagHeader, segno);
    _rispondi(richiesta, 200, tipo, byte, cache: 'no-cache');
  }

  /// Un file, dal ponte, e poi sul disco.
  ///
  /// Due richieste per lo stesso file mentre e' in arrivo aspettano la stessa
  /// risposta: la pagina chiede gli stessi moduli da piu' parti insieme, e
  /// chiederli due volte al ponte e' sprecare la strada lenta.
  ///
  /// **Prima a chi aspetta, poi al disco.** Qui prima il file si scriveva e
  /// solo dopo andava al browser, che intanto stava fermo ad aspettare un
  /// disco che con lui non c'entra niente. Adesso il browser lo riceve appena
  /// arriva, e il disco viene dopo. L'attesa pero' resta in [_inArrivo]
  /// finche' il file non e' scritto: chi arriva in mezzo lo prende da li', gia'
  /// pronto, e chi arriva dopo trova il file — mai un file che sta per esserci.
  Future<_Scaricato> _scarica(String percorso, File sulDisco) {
    final voce = _voce(percorso);
    final gia = _inArrivo[voce];
    if (gia != null) return gia;
    final arriva = _commissione('GET', percorso);
    _inArrivo[voce] = arriva;
    unawaited(_poiSulDisco(voce, arriva, sulDisco));
    return arriva;
  }

  Future<void> _poiSulDisco(
    String voce,
    Future<_Scaricato> arriva,
    File sulDisco,
  ) async {
    try {
      final preso = await arriva;
      if (preso.stato == 200) await _metti(sulDisco, preso.byte);
    } catch (_) {
      /* Il perche' lo riceve chi aspettava il file: qui non c'e' niente da
       * tenere, e niente da dire due volte. */
    } finally {
      _lascia(voce, arriva);
    }
  }

  /// Toglie da [_inArrivo] l'attesa di [voce], se e' ancora [sua]: nel
  /// frattempo potrebbe averla presa qualcun altro, un pacco o una richiesta
  /// sola, e quella non e' da togliere.
  void _lascia(String voce, Future<_Scaricato> sua) {
    if (identical(_inArrivo[voce], sua)) _inArrivo.remove(voce);
  }

  /// I moduli della pagina, chiesti in pacchi prima che li chieda il browser.
  ///
  /// La pagina porta l'elenco dei file che vuole subito — le righe
  /// `modulepreload` — e quell'elenco e' una lista della spesa: si va a
  /// prenderli **in pacchi** invece che uno per volta. Da fuori casa sono nove
  /// giri sul filo invece di trecentosettantanove.
  ///
  /// Quelli che stanno gia' sul disco non si chiedono: dopo il primo avvio
  /// questo giro non fa niente, ed e' giusto cosi'. Per saperlo si guarda la
  /// cartella della plancia **una volta**, tutta: prima si chiedeva al disco
  /// file per file, quattrocento domande una dopo l'altra, e i pacchi
  /// partivano solo dopo l'ultima risposta.
  ///
  /// I pacchi viaggiano quattro alla volta, sempre: appena uno torna ne parte
  /// un altro ([aFinestra]).
  ///
  /// Non solleva mai. Un pacco che non arriva e' una plancia che si apre come
  /// si apriva ieri, un file per volta.
  Future<void> _portaAvanti(String percorsoDellaPagina, String pagina) async {
    /* La casa di adesso, fissata qui: se si cambia casa mentre i pacchi
     * viaggiano, quello che arriva va nella cartella di chi l'ha chiesto. */
    final dove = deposito;
    final casa = premesse.casa;
    try {
      final quali = iPrecarichiDellaPagina(
        pagina,
        cartella: laCartellaDi(percorsoDellaPagina),
      ).where(_siTiene).toList();
      if (quali.isEmpty) return;
      final sulDisco = await _giaSulDisco(dove, laCartellaComune(quali));
      final daChiedere = [
        for (final quale in quali)
          if (!_inArrivo.containsKey('$casa\n$quale') &&
              !sulDisco.contains('${dove.path}$quale'))
            quale,
      ];
      if (daChiedere.isEmpty) return;
      _racconta(
        'la plancia: ${daChiedere.length} moduli da prendere, in pacchi',
      );

      await aFinestra(aPacchi(daChiedere), (uno) => _unPacco(uno, dove, casa));
    } catch (errore) {
      _racconta('i pacchi della plancia non sono andati: $errore');
    }
  }

  /// I file che stanno gia' sotto [cartella], nel deposito [dove], con il
  /// loro percorso intero: una passata sola sul disco.
  Future<Set<String>> _giaSulDisco(Directory dove, String cartella) async {
    final trovati = <String>{};
    final radice = cartella == '/' ? dove.path : '${dove.path}$cartella';
    try {
      await for (final uno in Directory(
        radice,
      ).list(recursive: true, followLinks: false)) {
        if (uno is File) trovati.add(uno.path);
      }
    } on FileSystemException {
      /* La cartella non c'e' ancora: la prima volta sul disco non c'e' niente,
       * e si chiede tutto. */
    }
    return trovati;
  }

  /// Un pacco: si prenota ogni file, si chiede, si tiene sul disco.
  ///
  /// La prenotazione e' la parte che conta. Mentre il pacco viaggia, il browser
  /// chiede gli stessi file uno per volta: mettendo in [_inArrivo] un'attesa
  /// per ognuno **prima** di chiedere, chi arriva dopo aspetta il pacco invece
  /// di rifare la strada lenta per conto suo. E' la stessa promessa di
  /// [_scarica], allargata a quaranta file.
  ///
  /// Quelli che nel pacco non ci stavano — il ponte lo riempie fino a
  /// trecentottantaquattro kilobyte e poi smette — si richiedono nel giro
  /// dopo, e il giro dopo e' piu' corto: cosi' finisce.
  ///
  /// Ogni file va a chi lo aspetta **appena arriva**, e al disco dopo: prima
  /// il quarantesimo file di un pacco aspettava che i trentanove davanti a lui
  /// fossero scritti uno per uno, col browser fermo dietro. E il disco non
  /// tiene il posto sul filo: il pacco torna quando e' arrivato, e il
  /// prossimo parte mentre questo si scrive.
  Future<void> _unPacco(List<String> quali, Directory dove, String casa) async {
    final attese = <String, Completer<_Scaricato>>{};
    for (final quale in quali) {
      final aspetta = Completer<_Scaricato>();
      attese[quale] = aspetta;
      /* Perche' un errore che nessuno guarda non diventi un errore di
       * nessuno: chi aspetta lo riceve comunque. */
      aspetta.future.ignore();
      _inArrivo['$casa\n$quale'] = aspetta.future;
    }
    final daTenere = <(String, List<int>)>[];
    var restano = quali;
    try {
      while (restano.isNotEmpty) {
        final dentro = await _ilPacco(restano);
        if (dentro.isEmpty) {
          throw const ComandoRifiutato('il pacco è tornato vuoto');
        }
        final ancora = <String>[];
        for (final quale in restano) {
          final preso = dentro[quale];
          if (preso == null) {
            ancora.add(quale);
            continue;
          }
          attese[quale]!.complete(preso);
          if (preso.stato == 200) daTenere.add((quale, preso.byte));
        }
        restano = ancora;
      }
    } catch (errore) {
      for (final quale in restano) {
        if (!attese[quale]!.isCompleted) attese[quale]!.completeError(errore);
      }
    }
    /* Quello che non va sul disco — un 404, un pacco non arrivato — lascia
     * l'attesa subito: chi lo chiede dopo lo richiede. Quello che va sul
     * disco la lascia quando e' scritto. */
    final tenuti = {for (final (quale, _) in daTenere) quale};
    for (final quale in quali) {
      if (!tenuti.contains(quale)) {
        _lascia('$casa\n$quale', attese[quale]!.future);
      }
    }
    unawaited(
      _sulDisco(() async {
        for (final (quale, byte) in daTenere) {
          await _metti(File('${dove.path}$quale'), byte);
          _lascia('$casa\n$quale', attese[quale]!.future);
        }
      }()),
    );
  }

  /// Il pacco, dal ponte. La stessa strada di [_commissione], con piu' file.
  Future<Map<String, _Scaricato>> _ilPacco(List<String> quali) async {
    final filo = await _filoPronto();
    if (filo == null) throw const FiloCaduto('il filo non c\'è');
    final testo = await Lavori.io.conto(
      'pacchi del ponte, aspettati',
      () => filo.testoDi({
        'type': 'ponte/http-molti',
        'percorsi': quali,
      }, entro: _attesaDellaCommissione),
    );
    return _spacchettaIlPacco(testo);
  }

  Future<_Scaricato> _commissione(
    String metodo,
    String percorso, {
    List<int>? corpo,
    String? tipoDelCorpo,
  }) async {
    final filo = await _filoPronto();
    if (filo == null) throw const FiloCaduto('il filo non c\'è');
    /* Il **testo** della risposta, non la risposta aperta: quello che c'e'
     * dentro si apre altrove, tutto in una volta. Vedi [_spacchetta]. */
    final testo = await Lavori.io.conto(
      'risposte del ponte, aspettate',
      () => filo.testoDi({
        'type': 'ponte/http',
        'metodo': metodo,
        'percorso': percorso,
        if (corpo != null) 'corpo': base64.encode(corpo),
        if (tipoDelCorpo != null) 'tipo': tipoDelCorpo,
      }, entro: _attesaDellaCommissione),
    );
    return _spacchetta(testo);
  }

  /// Tiene un file sul disco, tutto o niente.
  ///
  /// Prima un file a parte, nella stessa cartella, poi il nome vero: il
  /// `rename` e' tutto o niente, e chi legge non trova mai un file scritto a
  /// meta' — nemmeno se l'app muore mentre scrive, che lascia solo un file
  /// provvisorio che nessuno legge. Il nome provvisorio e' uno per scrittura:
  /// lo stesso modulo puo' arrivare da due strade insieme, e due scritture
  /// sullo stesso file provvisorio se lo rovinerebbero a vicenda.
  ///
  /// **Senza `flush`.** Aspettare che ogni file fosse sul disco davvero voleva
  /// dire una sincronizzazione per ognuno dei quattrocento moduli: secondi, a
  /// freddo, e prima ancora che il browser li ricevesse. Quello che si
  /// rischia e' poco — un telefono che si spegne di colpo puo' lasciare un
  /// file vuoto col nome giusto — e un file vuoto vale come uno che non c'e'
  /// (vedi [_file]).
  Future<void> _metti(File dove, List<int> byte) =>
      _sulDisco(_scrivi(dove, byte));

  /// Le scritture sul disco ancora in corso: le aspetta [spegni].
  final _scritture = <Future<void>>{};

  /// Un lavoro sul disco, contato fra le [_scritture] finche' non e' finito.
  /// Chi lo passa si impegna a non sollevare.
  Future<void> _sulDisco(Future<void> lavoro) {
    _scritture.add(lavoro);
    unawaited(lavoro.whenComplete(() => _scritture.remove(lavoro)));
    return lavoro;
  }

  Future<void> _scrivi(File dove, List<int> byte) async {
    File? provvisorio;
    try {
      await _primaDiTenere?.call(dove.path);
      await dove.parent.create(recursive: true);
      provvisorio = File('${dove.path}.${_provvisori++}.parte');
      await provvisorio.writeAsBytes(byte);
      await provvisorio.rename(dove.path);
    } catch (errore) {
      _racconta('non riesco a tenere ${dove.path}: $errore');
      try {
        await provvisorio?.delete();
      } catch (_) {
        /* Non c'era, o non si lascia togliere: nessuno lo legge comunque. */
      }
    }
  }

  /// Il numero del prossimo file provvisorio: vedi [_metti].
  static int _provvisori = 0;

  /// La pagina della plancia, con in testa quello che le serve sapere.
  ///
  /// E' lo stesso che le dice il pannello di Home Assistant quando la ospita:
  /// che e' ospitata (e quindi non chiede segni e usa il WebSocket che trova),
  /// quale istanza e quale profilo e', in che lingua. Lo script va **prima di
  /// ogni altro**, ed e' per questo che si mette in cima a `<head>`: il
  /// preludio della plancia legge queste cose appena parte.
  ///
  /// Il WebSocket che trova e' quello vero del browser, con una cosa in piu':
  /// qualunque indirizzo gli si dia, va al servitore. La plancia, ospitata,
  /// apre un secondo filo per la configurazione e lo punta a un nome finto —
  /// `dashboardmodern.invalid` — contando sul fatto che il ponte del
  /// pannello l'indirizzo lo ignora. Qui il ponte e' un server, e
  /// l'indirizzo va detto giusto.
  /// Le premesse della pagina: stanno in `premesse.dart`, senza `dart:io`,
  /// perche' le usa anche il browser — dove un server non c'e' e la plancia la
  /// serve un service worker. Uguali per tutti e due; cambia solo da dove
  /// arriva il WebSocket.
  final premesse = Premesse();

  String conLePremesse(String pagina) =>
      premesse.conLePremesse(pagina, ilWebSocket: ilWebSocketDelServitore);

  /* ─── Le chiamate REST ─────────────────────────────────────────────────── */

  Future<void> _api(HttpRequest richiesta) async {
    final percorso = richiesta.uri.hasQuery
        ? '${richiesta.uri.path}?${richiesta.uri.query}'
        : richiesta.uri.path;
    if (!_percorsoBuono.hasMatch(richiesta.uri.path) ||
        richiesta.uri.path.contains('..')) {
      _rispondi(richiesta, 400, 'text/plain', utf8.encode('percorso strano'));
      return;
    }

    final pezzi = <int>[];
    await for (final pezzo in richiesta) {
      pezzi.addAll(pezzo);
      if (pezzi.length > _corpoMassimo) {
        _rispondi(richiesta, 413, 'text/plain', utf8.encode('troppo grande'));
        return;
      }
    }

    final _Scaricato preso;
    try {
      preso = await _commissione(
        richiesta.method,
        percorso,
        corpo: pezzi.isEmpty ? null : pezzi,
        tipoDelCorpo: richiesta.headers.contentType?.toString(),
      );
    } on ErroreDelPonte catch (errore) {
      _ilNo(richiesta, errore);
      return;
    }
    _rispondi(
      richiesta,
      preso.stato,
      preso.tipo,
      preso.byte,
      cache: 'no-store',
    );
  }

  /* ─── Il filo ──────────────────────────────────────────────────────────── */

  /// Il filo, quando e' dentro. Sta in `cucitura.dart` perche' la stessa
  /// attesa serve identica al servitore del browser, e due copie di
  /// quest'attesa vogliono dire due plance che si collegano in modo diverso.
  Future<Filo?> _filoPronto({Duration entro = _attesaDelFilo}) =>
      filoPronto(_trovaIlFilo, entro: entro);

  /* Il no, in una pagina che si legge.
   *
   * Sono due no diversi e vanno detti in due modi diversi: «questa plancia
   * non e' per la tua utenza» e' una **risposta** della casa, e chi la legge
   * deve sapere cosa chiedere e a chi; tutto il resto e' la casa che non
   * risponde, e non c'e' niente da chiedere a nessuno.
   *
   * Anche lo stato lo dice: 403 per un rifiuto, 502 per un intoppo in mezzo.
   * Prima erano tutti e due 502, con una riga di testo semplice che dentro un
   * riquadro a tutto schermo finiva sotto l'orologio del telefono e non si
   * leggeva — e diceva «il ponte non ha risposto» proprio mentre il ponte
   * aveva risposto benissimo: aveva detto no.
   *
   * Questa pagina e' la rete sotto, non la strada principale: l'app ha la sua
   * schermata e viene prima (`schermate/plancia_vera.dart`). Si vede con un
   * add-on di oggi e un'app di ieri, che e' il caso in cui nessuno puo' fare
   * niente per renderla piu' bella di cosi'. */
  void _ilNo(HttpRequest richiesta, ErroreDelPonte errore) {
    final perTe =
        errore is ComandoRifiutato && errore.codice == codiceNientePerTe;
    _rispondi(
      richiesta,
      perTe ? 403 : 502,
      'text/html; charset=utf-8',
      utf8.encode(
        paginaDelNo(
          titolo: perTe
              ? inLingua(
                  it: 'Non hai plance associate alla tua utenza',
                  en: 'No dashboards are assigned to your account',
                )
              : inLingua(
                  it: 'La casa non ha risposto',
                  en: 'Your home did not answer',
                ),
          sotto: perTe
              ? inLingua(
                  it:
                      'In questa casa le plance sono riservate ad altri '
                      'utenti. Chiedi a chi amministra la casa di abilitare '
                      'la tua utenza: in Home Assistant, nella pagina di '
                      'GdAHome, ogni plancia ha «Chi la vede».',
                  en:
                      'In this home the dashboards are reserved for other '
                      'users. Ask whoever administers the home to enable your '
                      'account: in Home Assistant, on the GdAHome page, every '
                      'dashboard has a “Who sees it” list.',
                )
              : errore.spiegazione,
          dallAlto: margini.alto,
          /* La casa che non risponde torna da sola: la pagina riprova. Un no
           * detto dalla casa resta un no. */
          riprova: perTe ? null : inLingua(it: 'Riprova', en: 'Try again'),
        ),
      ),
      cache: 'no-store',
    );
  }

  void _rispondi(
    HttpRequest richiesta,
    int stato,
    String tipo,
    List<int> byte, {
    String? cache,
  }) {
    final risposta = richiesta.response;
    try {
      risposta.statusCode = stato;
      risposta.headers.set(HttpHeaders.contentTypeHeader, tipo);
      if (cache != null) {
        risposta.headers.set(HttpHeaders.cacheControlHeader, cache);
      }
      risposta.headers.contentLength = byte.length;
      risposta.add(byte);
    } catch (_) {
      /* Chiusa dall'altra parte. */
    }
    unawaited(risposta.close().catchError((_) {}));
  }
}

/// Trentadue cifre esadecimali, da un generatore che non si indovina.
String _chiaveNuova() {
  final caso = Random.secure();
  return List.generate(
    16,
    (_) => caso.nextInt(256).toRadixString(16).padLeft(2, '0'),
  ).join();
}

String _tipoDi(String percorso) {
  final punto = percorso.lastIndexOf('.');
  if (punto < 0) return 'application/octet-stream';
  return _tipi[percorso.substring(punto).toLowerCase()] ??
      'application/octet-stream';
}

/// Oltre questo, una risposta si apre **altrove**. E' la stessa soglia delle
/// buste, per la stessa ragione: sotto, spedire il lavoro costa piu' del
/// lavoro.
const int _grossa = 16 * 1024;

/// Apre la risposta a una commissione: il JSON, il base64, il gzip.
///
/// Tutto insieme, e altrove quando e' grossa. Un file della plancia, arrivato
/// qui, sono quattro cose grandi una dopo l'altra: il testo del messaggio, la
/// sua copia dentro il JSON aperto, i byte del base64, i byte scompattati.
/// Farle sul filo che disegna lo schermo voleva dire riempirlo di roba da
/// buttare — nove megabyte in mezzo minuto, all'avvio della plancia — e
/// buttarla, quando ce n'e' tanta, e' un decimo di secondo di schermo fermo.
///
/// Qui ne torna una sola, e **trasferita**, non copiata: i byte cambiano
/// isolato senza passare per la memoria di questo.
Future<_Scaricato> _spacchetta(String testo) async {
  final (int, String, TransferableTypedData?) preso;
  try {
    preso = testo.length < _grossa
        ? Lavori.io.subito('risposte aperte qui', () => _apri(testo))
        : await Lavori.io.conto(
            'risposte aperte altrove',
            () => altrove(() => _apri(testo)),
          );
  } on ErroreDelPonte {
    rethrow;
  } catch (_) {
    throw const ComandoRifiutato('il ponte ha risposto una cosa strana');
  }
  final (stato, tipo, corpo) = preso;
  return _Scaricato(
    stato,
    tipo,
    corpo == null ? const <int>[] : corpo.materialize().asUint8List(),
  );
}

/// Un pacco di file, spacchettato tutto in una volta.
///
/// E' [_spacchetta] con piu' file dentro, e le ragioni sono le stesse: il
/// testo si apre altrove quando e' grosso, e un pacco e' grosso per
/// definizione — mezzo megabyte di base64 che diventa mezzo megabyte di
/// moduli. Farlo sul filo che disegna vorrebbe dire lo schermo fermo proprio
/// mentre la plancia sta partendo.
Future<Map<String, _Scaricato>> _spacchettaIlPacco(String testo) async {
  final Map<String, (int, String, TransferableTypedData?)> preso;
  try {
    preso = testo.length < _grossa
        ? Lavori.io.subito('pacchi aperti qui', () => _apriIlPacco(testo))
        : await Lavori.io.conto(
            'pacchi aperti altrove',
            () => altrove(() => _apriIlPacco(testo)),
          );
  } on ErroreDelPonte {
    rethrow;
  } catch (_) {
    throw const ComandoRifiutato('il ponte ha risposto una cosa strana');
  }
  return {
    for (final uno in preso.entries)
      uno.key: _Scaricato(
        uno.value.$1,
        uno.value.$2,
        uno.value.$3 == null
            ? const <int>[]
            : uno.value.$3!.materialize().asUint8List(),
      ),
  };
}

/// Il pacco aperto, in un posto dove non c'e' niente di qui: prende testo e
/// torna byte, come [_apri].
Map<String, (int, String, TransferableTypedData?)> _apriIlPacco(String testo) {
  final letto = jsonDecode(testo);
  final risposta = letto is Map ? letto['result'] : null;
  final dentro = risposta is Map ? risposta['file'] : null;
  if (dentro is! Map) {
    throw const ComandoRifiutato('il ponte ha risposto una cosa strana');
  }
  final fuori = <String, (int, String, TransferableTypedData?)>{};
  for (final uno in dentro.entries) {
    final quale = uno.key;
    final dati = uno.value;
    if (quale is! String || dati is! Map) continue;
    final stato = dati['stato'];
    final corpo = dati['corpo'];
    var byte = corpo is String ? base64.decode(corpo) : Uint8List(0);
    if (dati['compresso'] == 'gzip') {
      byte = Uint8List.fromList(gzip.decode(byte));
    }
    fuori[quale] = (
      stato is int ? stato : 502,
      dati['tipo'] is String
          ? dati['tipo'] as String
          : 'application/octet-stream',
      byte.isEmpty ? null : TransferableTypedData.fromList([byte]),
    );
  }
  return fuori;
}

/// Il lavoro vero, scritto in modo da poter partire per un altro isolato:
/// prende testo e torna byte, non tocca niente di qui.
(int, String, TransferableTypedData?) _apri(String testo) {
  final letto = jsonDecode(testo);
  final risposta = letto is Map ? letto['result'] : null;
  if (risposta is! Map) {
    throw const ComandoRifiutato('il ponte ha risposto una cosa strana');
  }
  final stato = risposta['stato'];
  final corpo = risposta['corpo'];
  var byte = corpo is String ? base64.decode(corpo) : Uint8List(0);
  if (risposta['compresso'] == 'gzip') {
    byte = Uint8List.fromList(gzip.decode(byte));
  }
  return (
    stato is int ? stato : 502,
    risposta['tipo'] is String
        ? risposta['tipo'] as String
        : 'application/octet-stream',
    byte.isEmpty ? null : TransferableTypedData.fromList([byte]),
  );
}

/// Quello che torna da una commissione, gia' spacchettato.
class _Scaricato {
  const _Scaricato(this.stato, this.tipo, this.byte);

  final int stato;
  final String tipo;
  final List<int> byte;
}

/* ─── La cucitura ───────────────────────────────────────────────────────── */

/// La pagina, vista dalla cucitura: qui e' un WebSocket vero.
///
/// La cucitura sta in `cucitura.dart` e non sa che trasporto ha sotto: sul
/// telefono e' questo, nel browser sono due pagine che si parlano. La
/// rinumerazione dei messaggi e' la stessa, ed e' l'unica cosa che conta.
class _LaPresa implements VersoLaPagina {
  _LaPresa(this._presa);

  final WebSocket _presa;

  @override
  bool get aperta => _presa.readyState == WebSocket.open;

  /* `addUtf8Text` e non `add`: un frame di testo si scrive dai byte, e i byte
   * ci sono gia'. Con `add(String)` il socket li avrebbe ricodificati lui —
   * un'altra copia dell'istantanea, per ogni istantanea — dopo che noi
   * avremmo costruito la stringa per dargliela. */
  @override
  void manda(Uint8List byte) => _presa.addUtf8Text(byte);

  @override
  Future<void> chiudi() =>
      _presa.close(WebSocketStatus.goingAway, 'il filo è caduto');
}
