/// La plancia vera: quella di DashboardModern, dentro l'app.
///
/// Non una plancia che le somiglia — **quella**. La stessa pagina che si apre
/// in Home Assistant, con le sue tessere, le sue finestre, la sua barra, la
/// sua configurazione, gira qui dentro un WebView, e quello che si configura
/// di la' si vede di qua senza fare niente. E' l'unico modo di avere davvero
/// la propria casa nell'app invece di una copia che insegue.
///
/// Da dove arriva: dal **servitore**, il server locale che sta dentro l'app
/// (`plancia/servitore.dart`). I file li prende dal ponte, sul filo, e li
/// tiene sul disco; il WebSocket della pagina lo cuce sullo stesso filo.
/// Nessuna credenziale di Home Assistant tocca ne' la pagina ne' il telefono.
///
/// Questa schermata sa tre cose: quando la casa non e' pronta lo dice, quando
/// il ponte non ha la plancia lo dice, e quando ce l'ha apre la pagina e la
/// copre finche' non si vede.
library;

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart'
    show TargetPlatform, defaultTargetPlatform, kIsWeb;
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../auto/qui.dart' as auto;
import '../casa/collegamento.dart';
import '../casa/impostazioni.dart';
import '../licenza/licenza.dart' show ComeStaLaLicenza;
import '../muro/barra_d_avvio.dart';
import '../muro/custode_del_muro.dart';
import '../muro/sul_muro.dart'
    show accensioneDelMuro, partenzaDelMuro, sulMuro, sulMuroAppenaPartito;
import '../parole.dart';
import '../plancia/il_fondo.dart';
import '../plancia/servitore_qui/qui.dart';
import '../ponte/filo.dart';
import '../vestito/pezzi.dart';
import '../vestito/tema.dart' show Colori;
import 'barra.dart' show nomeDelTastoDellaBarra, nomeDelleCase;
import 'caricamento.dart';
import 'da_dove.dart';
import 'premium.dart';
import 'riquadro/nativa_segnale.dart';
import 'riquadro/qui.dart' as riquadro;

/// Un servitore acceso a parte, invece di quello che l'app si apre da se'.
///
/// Serve al collaudo, che nel browser fa girare l'app contro
/// `bin/servitore.dart`. Vuoto — cioe' quasi sempre — la plancia arriva dal
/// servitore di questo sistema: un server vero sul telefono, un service worker
/// nel browser.
const String _planciaSulWeb = String.fromEnvironment('PLANCIA_URL');

/// Come si apre la plancia vera su questo sistema: il servitore, e il
/// riquadro che la mostra.
///
/// E' una classe e non due funzioni perche' si sostituisce nelle prove, dove
/// non c'e' ne' un WebView ne' un disco: li' il servitore e' finto e il
/// riquadro e' una scritta, e quello che si prova e' dove si finisce.
class FabbricaDellaPlancia {
  FabbricaDellaPlancia();

  Future<ServitoreDiQuestoSistema?>? _servitore;

  /// Il servitore, acceso una volta sola per tutta la vita dell'app: cambia
  /// casa, cade il filo, si gira lo schermo, e lui resta.
  Future<ServitoreDiQuestoSistema?> servitore(
    Filo? Function() filo, {
    String lingua = 'it',
  }) => _servitore ??= alzaIlServitore(filo: filo, lingua: lingua);

  /// Dice alla pagina nel [riquadro] che il filo con la casa c'e', di nuovo:
  /// si ricollega subito, o verifica la presa che ha (`riquadro/qui.dart`).
  /// Nelle prove il riquadro non c'e', e si conta.
  void ilFiloCE(GlobalKey<RiquadroDellaPlanciaState> riquadro) =>
      riquadro.currentState?.ilFiloCE();

  /// Il riquadro che mostra una pagina.
  Widget riquadro(
    Uri pagina, {
    required Key chiave,
    required VoidCallback quandoCaricata,
    required void Function(String perche) quandoFallisce,
    bool ibrido = false,
    ({double alto, double basso}) margini = (alto: 0, basso: 0),
    void Function(String pagina)? quandoCambiaPagina,
    void Function()? quandoChiedeIlMenu,
    VoidCallback? quandoSiVede,
    VoidCallback? quandoHaIlVelo,
    void Function(String foto)? quandoFotografaLaCasa,
    void Function(String persona)? quandoApreLaPersona,
  }) => RiquadroDellaPlancia(
    key: chiave,
    pagina: pagina,
    ibrido: ibrido,
    margini: margini,
    quandoCaricata: quandoCaricata,
    quandoFallisce: quandoFallisce,
    quandoCambiaPagina: quandoCambiaPagina,
    quandoChiedeIlMenu: quandoChiedeIlMenu,
    quandoSiVede: quandoSiVede,
    quandoHaIlVelo: quandoHaIlVelo,
    quandoFotografaLaCasa: quandoFotografaLaCasa,
    quandoApreLaPersona: quandoApreLaPersona,
  );
}

/// Quanto resta al piu' il velo sopra una pagina che non dice niente.
///
/// Di solito il velo se ne va molto prima: appena la pagina e' in piedi lo
/// dice lei, e se non lo dice c'e' la pagina finita. Questa e' la rete sotto
/// tutte e due, per un WebView che non dice niente del tutto: una rotella che
/// gira per sempre e' peggio di qualunque cosa ci sia sotto. In venti secondi,
/// anche a freddo da fuori casa, la pagina — che e' un file solo — e' arrivata
/// da un pezzo, e sotto il nostro velo c'e' gia' il suo.
const quantoDuraAlPiuIlVelo = Duration(seconds: 20);

/// Quanto resta al piu' l'attesa dopo il `load`, sopra una pagina che ha
/// detto di avere il suo velo (`Premesse.laPrimaSchermata`).
///
/// Di solito non serve: il velo della pagina se ne va da se' — quando la
/// plancia e' pronta, o alla sua scadenza di otto secondi, o diventa l'errore
/// del cane da guardia ai dieci — e la pagina lo dice. Questa e' la rete per
/// una pagina che il suo velo lo nasconde in un modo che lo script non vede.
const quantoAspettaIlVeloDellaPagina = Duration(seconds: 10);

class PlanciaVera extends StatefulWidget {
  const PlanciaVera({
    super.key,
    required this.collegamento,
    required this.fabbrica,
    this.visibile = true,
    required this.impostazioni,
    this.vaiAlleCase,
    this.quandoCambiaPagina,
    this.quandoChiedeIlMenu,
    this.quandoApreLaPersona,
    this.quandoApreIlNavigatore,
  });

  final Collegamento collegamento;
  final FabbricaDellaPlancia fabbrica;

  /// Se questa schermata e' quella che si vede.
  ///
  /// Le sezioni dell'app restano tutte in piedi anche quando non si guardano —
  /// la plancia e' una pagina web, e rifarla da capo a ogni ritorno vorrebbe
  /// dire riaprirla ogni volta — ma restare in piedi non vuol dire restare al
  /// lavoro. Le altre sezioni un `visibile` ce l'avevano gia'; questa no, ed
  /// era l'unica che continuava a disegnare per nessuno.
  final bool visibile;
  final Impostazioni impostazioni;
  final VoidCallback? vaiAlleCase;

  /// Quale pagina della plancia si e' accesa, quando cambia. Serve al menu
  /// dell'app: la barra della plancia resta anche sulla Configurazione, e da
  /// li' si va dove si vuole — il menu non puo' restare segnato su una voce
  /// mentre sotto c'e' un'altra pagina.
  final void Function(String pagina)? quandoCambiaPagina;

  /// La plancia chiede il menu dell'app: si sono premuti i suoi tre trattini,
  /// che dentro Home Assistant aprono la barra di chi la ospita e qui aprono
  /// la nostra (`plancia/premesse.dart`).
  final void Function()? quandoChiedeIlMenu;

  /// «Apri in mappa» sulla scheda di una persona: la pagina manda dove sta,
  /// `{nome, lat, lon, indirizzo}` in JSON, e l'app la apre nel navigatore.
  final void Function(String persona)? quandoApreLaPersona;

  /// Apre GdANav, dove c'e'. Dalle pagine che dicono perche' la casa non si
  /// apre: GdANav gratis non ha bisogno della casa, e fuori casa con Base
  /// e' proprio quello che serve.
  final VoidCallback? quandoApreIlNavigatore;

  @override
  State<PlanciaVera> createState() => PlanciaVeraState();
}

class PlanciaVeraState extends State<PlanciaVera> with WidgetsBindingObserver {
  final _riquadro = GlobalKey<RiquadroDellaPlanciaState>();
  ServitoreDiQuestoSistema? _servitore;
  bool _servitoreChiesto = false;

  /* Chiesto e non ancora arrivato: si aspetta, non si dice che non va.
   *
   * Senza, il primo ridisegno arrivato mentre il servitore si accendeva —
   * il filo che si apre, la licenza che risponde — trovava «chiesto» e
   * niente servitore, e per un attimo all'avvio compariva «Non riesco ad
   * accendere la plancia» prima della plancia vera. */
  bool _accendendo = false;

  /// La pagina che si sta mostrando, e come sta: `null` finche' non se ne
  /// apre una.
  Uri? _pagina;
  bool _caricata = false;

  /// La pagina ha detto che la sua prima schermata c'e': il velo si puo'
  /// togliere anche se non e' ancora finita. [_caricata] resta il «finita»,
  /// che e' quello che serve per parlarle (la Config, il parcheggio, l'auto).
  bool _siVede = false;

  /// La pagina ha detto che davanti ha il suo velo: l'attesa dell'app resta
  /// finche' quello non se ne va ([_siVede]), anche dopo il `load`.
  bool _haIlVelo = false;
  Timer? _scadenzaDelVelo;

  /* Sul pannello appena acceso: quando finisce l'accensione, si ridisegna,
   * e una casa che ancora non risponde si dice. */
  Timer? _fineDellAccensione;
  String? _perche;
  StreamSubscription<void>? _ascoltoLeImpostazioni;
  StreamSubscription<void>? _ascoltoLaConfigurazione;
  StreamSubscription<void>? _ascoltoIlFilo;
  late bool _leggera = widget.impostazioni.planciaLeggera;

  /* Sul pannello a muro, il custode: se la casa o la pagina restano ferme,
   * le rimette in moto (`muro/custode_del_muro.dart`). */
  CustodeDelMuro? _custode;
  late bool _ibrida = widget.impostazioni.composizioneIbrida;

  /* La pagina si e' aperta mentre la casa non c'era.
   *
   * Succede riaprendo l'app fuori casa: il riquadro parte subito, e il filo
   * col centralino ci mette qualche secondo. La plancia allora non riesce a
   * rileggersi la configurazione dal ponte e mostra quella che ha — e la
   * prima volta, su un telefono appena aggiornato, non ha niente: si vede
   * «la dashboard e' quasi pronta», e sembra che la configurazione sia
   * andata persa. Quando la casa arriva le si da' un'altra occasione, una
   * volta sola. */
  bool _apertaSenzaCasa = false;
  bool _giaRicaricata = false;

  @override
  void initState() {
    super.initState();
    _ascoltoLeImpostazioni = widget.impostazioni.cambiamenti.listen(
      (_) => _impostazioniCambiate(),
    );
    /* La configurazione cambiata dalla schermata Configurazione: la pagina la
     * legge all'avvio e basta, quindi si riparte da capo. Non e' uno spreco —
     * succede quando si preme «Salva», non a ogni evento della casa. */
    _ascoltoLaConfigurazione = widget.collegamento.planciaCambiata.listen(
      (_) => ricarica(),
    );
    /* Il filo con la casa e' tornato — dopo la tasca, una caduta, un filo
     * rifatto — e la pagina lo viene a sapere adesso, invece di scoprirlo al
     * suo prossimo tentativo: si ricollega e si riabbona agli stati, senza
     * ricaricarsi. */
    _ascoltoIlFilo = widget.collegamento.filoTornato.listen(
      (_) => _diAllaPaginaCheIlFiloCE(),
    );
    if (!kIsWeb) unawaited(_accendi());
    WidgetsBinding.instance.addObserver(this);
    if (sulMuro && !kIsWeb) _accendiIlCustode();
  }

  void _accendiIlCustode() {
    final collegamento = widget.collegamento;
    _custode = CustodeDelMuro(
      /* Una casa che non risponde, non una casa che non c'e' o da
       * riabbinare: li' ribussare non serve. */
      fuori: () =>
          collegamento.casa != null &&
          (collegamento.comeVa == ComeVa.inCammino ||
              collegamento.comeVa == ComeVa.irraggiungibile),
      ribussa: collegamento.sveglia,
      rifaIlFilo: () => unawaited(collegamento.apri(forza: true)),
      laPaginaRisponde: () async {
        if (_pagina == null) return null;
        return _riquadro.currentState?.risponde();
      },
      ricaricaLaPagina: () {
        if (mounted) ricarica();
      },
      davanti: () =>
          (WidgetsBinding.instance.lifecycleState ??
              AppLifecycleState.resumed) ==
          AppLifecycleState.resumed,
    )..accendi();
  }

  /* Tornando in primo piano si guarda che la porta della plancia ci sia
   * ancora: su iPhone il sistema se la riprende mentre l'app e' in tasca, e
   * la pagina restava a schermo senza nessuno dall'altra parte. Se la si e'
   * dovuta rialzare, la pagina si ricarica (vedi
   * `Servitore.rimettiInPiedi`). */
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) return;
    /* Anche le plance possono essere cambiate mentre l'app era via. */
    unawaited(widget.collegamento.rileggiLaPlancia());
    final servitore = _servitore;
    if (servitore == null) return;
    unawaited(() async {
      final rifatta = await servitore.rimettiInPiedi();
      if (!mounted || !identical(_servitore, servitore)) return;
      if (rifatta) {
        ricarica();
        return;
      }
      /* La porta c'e'. Se il filo e' gia' dentro — il colpetto del risveglio
       * ha avuto risposta (`Filo.sveglia`) — la pagina si fa dire che puo'
       * fidarsi, e prova la sua presa; se il filo si sta rifacendo, glielo
       * dira' [Collegamento.filoTornato] appena c'e'. */
      if (widget.collegamento.dentro) _diAllaPaginaCheIlFiloCE();
    }());
  }

  /* «Quando riapro l'app resta il puntino rosso, devo fare refresh della
   * plancia.» Il pallino della plancia si riaccende solo quando la sua presa
   * riceve `auth_ok`, e la presa al rientro si chiudeva (il filo si rifa') e
   * riprovava coi tempi suoi, senza sapere quando il filo fosse tornato.
   * Adesso lo sa: vedi `riquadro/sul_telefono.dart`, `ilFiloCE`. */
  void _diAllaPaginaCheIlFiloCE() {
    if (!mounted) return;
    widget.fabbrica.ilFiloCE(_riquadro);
  }

  @override
  void dispose() {
    _custode?.spegni();
    WidgetsBinding.instance.removeObserver(this);
    _ascoltoLeImpostazioni?.cancel();
    _ascoltoLaConfigurazione?.cancel();
    _ascoltoIlFilo?.cancel();
    _fineDellAccensione?.cancel();
    _scadenzaDelVelo?.cancel();
    super.dispose();
  }

  /* Il velo torna su: una pagina nuova, o la stessa ricaricata. Con lui
   * riparte la sua scadenza. Si chiama dove si decide di ricoprire, dentro o
   * fuori da un `setState`: qui si cambia solo lo stato. */
  void _rimettiIlVelo() {
    _caricata = false;
    _siVede = false;
    _haIlVelo = false;
    _perche = null;
    _scadenzaDelVelo?.cancel();
    _scadenzaDelVelo = Timer(quantoDuraAlPiuIlVelo, _ilVeloHaAspettato);
  }

  /* La pagina non ha detto niente, ne' che si vede ne' che e' finita: il velo
   * si toglie lo stesso. */
  void _ilVeloHaAspettato() {
    _scadenzaDelVelo = null;
    if (!mounted || _siVede) return;
    /* Sul pannello a muro, nel registro di Android: l'analisi dell'add-on
     * lo mette accanto ai passi dell'accensione, e si vede quanto del minuto
     * d'avvio e' della plancia. */
    if (sulMuro) {
      debugPrint('GdAHome Muro: la plancia si vede (scadenza del velo)');
    }
    setState(() => _siVede = true);
  }

  /// Se l'attesa dell'app copre ancora la pagina.
  ///
  /// Finche' la pagina non dice che si vede. Il `load` la toglie solo a una
  /// pagina che non ha detto niente; a una che ha il suo velo no — la pagina
  /// finita sotto un velo e' ancora una pagina che non si vede.
  bool get _veloSu => !_siVede && !(_caricata && !_haIlVelo);

  /// La pagina ha il suo velo d'avvio, e dira' quando se ne va.
  void _laPaginaHaIlVelo() {
    if (!mounted || _siVede || _caricata) return;
    _haIlVelo = true;
  }

  /// La pagina e' in piedi: il velo se ne va, e il resto aspetta che sia
  /// finita — e' il suo `load` a dire che le si puo' parlare.
  void _laPaginaSiVede() {
    _scadenzaDelVelo?.cancel();
    _scadenzaDelVelo = null;
    if (!mounted || _siVede) return;
    /* La pagina ha detto da se' che si vede: e' il caso buono, e nel registro
     * del pannello deve esserci come quello della scadenza. */
    if (sulMuro) {
      debugPrint('GdAHome Muro: la plancia si vede (detto dalla pagina)');
    }
    setState(() => _siVede = true);
  }

  Future<void> _accendi() async {
    _servitoreChiesto = true;
    _accendendo = true;
    /* In che lingua servire la plancia: la stessa dell'app.
     *
     * La plancia ce le ha tutte e due dentro — `dashboard.html` e
     * `dashboard-en.html` — e senza dirle niente uscirebbe in italiano anche
     * su un telefono inglese, con l'app intorno che parla inglese. Cosi'
     * invece parlano la stessa lingua.
     *
     * Si decide quando il servitore si accende, cioe' una volta: cambiando la
     * lingua del telefono l'app si rifa' subito e la plancia alla prima
     * ricarica (vedi `main.dart`). */
    final ServitoreDiQuestoSistema? servitore;
    try {
      servitore = await widget.fabbrica.servitore(
        () => widget.collegamento.filo,
        lingua: laLingua.codice,
      );
    } finally {
      _accendendo = false;
    }
    if (!mounted) return;
    if (sulMuro) {
      debugPrint('GdAHome Muro: il servitore è pronto');
      /* Un passo vero dell'avvio: la barra dell'attesa va avanti. */
      BarraDellAvvio.passo(PassoDellAvvio.servitorePronto);
    }
    servitore?.leggera = widget.impostazioni.planciaLeggera;
    setState(() => _servitore = servitore);
  }

  /* Un interruttore cambiato vale dalla pagina dopo: la plancia leggera
   * la scrive il servitore in testa alla pagina, e la composizione e' del
   * riquadro. In tutti e due i casi si ricarica. */
  void _impostazioniCambiate() {
    if (!mounted) return;
    final leggera = widget.impostazioni.planciaLeggera;
    final ibrida = widget.impostazioni.composizioneIbrida;
    final cambiaLaComposizione = ibrida != _ibrida;
    if (leggera == _leggera && !cambiaLaComposizione) return;
    _servitore?.leggera = leggera;
    setState(() {
      _leggera = leggera;
      _ibrida = ibrida;
      _rimettiIlVelo();
    });
    /* Con la composizione cambiata il riquadro rinasce da solo, chiave
     * nuova, e ricarica la pagina da se'. Con la sola leggerezza cambiata
     * il riquadro e' lo stesso, e la pagina va ricaricata. */
    if (!cambiaLaComposizione) _riquadro.currentState?.ricarica();
  }

  @override
  void didUpdateWidget(PlanciaVera oldWidget) {
    super.didUpdateWidget(oldWidget);
    /* Si e' passati a un'altra schermata, o si e' tornati qui: la plancia
     * deve saperlo. Restare in piedi non vuol dire restare al lavoro. */
    if (oldWidget.visibile != widget.visibile) _diSeSiVede();
  }

  void _diSeSiVede() {
    _riquadro.currentState?.parcheggia(!widget.visibile);
    /* Tornando qui si guarda se in macchina e' stato premuto qualcosa: e'
       uno dei due momenti in cui l'app diventa «in linea» per chi ha premuto,
       ed e' quello che la schermata dell'auto ha promesso. */
    if (widget.visibile) {
      unawaited(_riquadro.currentState?.ilComandoDellAuto() ?? Future.value());
    }
  }

  /// Ricarica la pagina: e' quello che fa toccare di nuovo «Plancia» nella
  /// barra quando ci si e' gia'.
  void ricarica() {
    if (!mounted) return;
    setState(_rimettiIlVelo);
    _riquadro.currentState?.ricarica();
    /* E quale plancia aprire si richiede alla casa: una tolta dalla console
     * non si riapre, e una aggiunta compare fra quelle da scegliere. Se e'
     * cambiata, la pagina nuova arriva da se' (vedi `_pagina`). */
    unawaited(widget.collegamento.rileggiLaPlancia());
  }

  /* La Config chiesta prima che la pagina fosse pronta: si apre appena
   * arriva. Succede aprendo l'app e andando subito sulla Config — il
   * riquadro sta ancora leggendo i suoi script. */
  bool _laConfigAppenaSiPuo = false;

  /// Apre la Configurazione della plancia: **quella** della dashboard — la
  /// sua pagina, con la sua insegna e le sue tessere — e non una rifatta.
  /// E' la voce «Configurazione» del menu dell'app: di dentro la plancia e'
  /// uscita la porta, la pagina no.
  void apriLaConfig() {
    if (!mounted) return;
    if (!_caricata) {
      _laConfigAppenaSiPuo = true;
      return;
    }
    _riquadro.currentState?.apriLaConfig();
  }

  /// Torna dov'era la plancia prima della Configurazione. E' la voce
  /// «Plancia» del menu quando si viene dalla Config: nella dashboard si
  /// tocca un'altra linguetta, qui la linguetta e' la voce del menu.
  void tornaDallaConfig() {
    if (!mounted) return;
    _laConfigAppenaSiPuo = false;
    _riquadro.currentState?.tornaDallaConfig();
  }

  /* Una pagina a schermo pieno (le Automazioni, i Dispositivi, gli Aiutanti)
   * chiesta prima che la plancia fosse pronta: come la Config, si apre
   * appena arriva. */
  riquadro.PaginaDellaPlancia? _laPaginaAppenaSiPuo;

  /// Apre una pagina della plancia a schermo pieno: le voci «Automazioni»,
  /// «Dispositivi» e «Aiutanti» del menu. Le pagine sono della plancia
  /// (`automazioni-section.js`, `dispositivi-app-section.js`,
  /// `aiutanti-app-section.js`), come la Config.
  void apriAPienoSchermo(riquadro.PaginaDellaPlancia pagina) {
    if (!mounted) return;
    if (!_caricata) {
      _laPaginaAppenaSiPuo = pagina;
      return;
    }
    _riquadro.currentState?.apriAPienoSchermo(pagina);
  }

  /// Apre la pagina Automazioni della plancia, a schermo pieno.
  void apriLeAutomazioni() =>
      apriAPienoSchermo(riquadro.PaginaDellaPlancia.automazioni);

  /// Apre una pagina della plancia, per linguetta: dove porta il tocco su una
  /// notifica. Se la pagina si sta ancora caricando — l'app aperta dalla
  /// notifica — la si aspetta, otto secondi al piu': una casa che non
  /// risponde non tiene ferma la notifica. `false` se non ci si e' arrivati.
  Future<bool> apriLaLinguetta(List<String> linguette) async {
    for (var volta = 0; volta < 32 && mounted && !_caricata; volta += 1) {
      await Future<void>.delayed(const Duration(milliseconds: 250));
    }
    if (!mounted || !_caricata) return false;
    return await _riquadro.currentState?.apriLaLinguetta(linguette) ?? false;
  }

  /// Torna dov'era la plancia prima di una sua pagina a schermo pieno.
  void tornaDaPienoSchermo(riquadro.PaginaDellaPlancia pagina) {
    if (!mounted) return;
    _laPaginaAppenaSiPuo = null;
    _riquadro.currentState?.tornaDaPienoSchermo(pagina);
  }

  /// Torna dov'era la plancia prima delle Automazioni.
  void tornaDalleAutomazioni() =>
      tornaDaPienoSchermo(riquadro.PaginaDellaPlancia.automazioni);

  /// Passa alla plancia un dispositivo appena abbinato (#54, passo 4).
  ///
  /// A decidere in che sezione va e a scriverla e' la plancia: le sue sezioni
  /// hanno cinque forme diverse, e scriverle dall'app vorrebbe dire scriverle
  /// due volte. Qui si consegna, e basta.
  ///
  /// [dispositivo] e' gia' JSON: lo compone chi lo manda, e da qui in giu'
  /// non si tocca.
  void doveLoMetto(String dispositivo) {
    if (!mounted) return;
    _riquadro.currentState?.doveLoMetto(dispositivo);
  }

  @override
  Widget build(BuildContext context) {
    final collegamento = widget.collegamento;
    /* Quanto prendono l'orologio in cima e i tasti in fondo.
     *
     * Prese **dalla finestra**, non dall'albero. Quello che si legge
     * nell'albero e' quello che resta dopo che chi sta sopra se n'e' preso
     * la sua parte — un `SafeArea`, una barra del titolo — e per i tasti in
     * fondo tornava zero: l'app credeva che i tasti non ci fossero, non
     * diceva niente alla pagina, e la barra della plancia finiva sotto.
     * `MediaQuery` si legge lo stesso, che e' quello che fa ridisegnare
     * quando lo schermo cambia — si gira il telefono, si apre la tastiera. */
    final dallAlbero = MediaQuery.viewPaddingOf(context);
    final vista = View.of(context);
    final punti = vista.devicePixelRatio;
    final inCima = math.max(dallAlbero.top, vista.viewPadding.top / punti);
    final inFondo = math.max(
      dallAlbero.bottom,
      vista.viewPadding.bottom / punti,
    );

    /* In fondo non si chiede niente alla pagina: si accorcia il riquadro.
     *
     * Tre volte ho scritto la regola di stile che doveva tenere la barra
     * della plancia sopra i tasti di Android, e tre volte non ha funzionato:
     * il numero non arrivava, poi arrivava e vinceva un altro `!important`,
     * poi la barra stava li' in un modo che il selettore non prendeva. Il
     * difetto vero non era nessuno di quei tre — era **aver chiesto alla
     * pagina di stare attenta**. Una pagina che deve ricordarsi di lasciare
     * spazio in fondo se lo dimentica in tutti i modi che ci sono.
     *
     * Adesso il riquadro finisce **dove cominciano i tasti**, e sotto ci
     * resta il fondo dell'app, che e' dello stesso grigio: si legge come una
     * pagina sola, e non c'e' nessuna regola di stile che possa sbagliare.
     * Sopra invece resta com'era — li' la pagina se lo tiene bene, e
     * accorciare vorrebbe dire una fascia vuota sotto l'orologio.
     *
     * `basso: 0` non e' una svista: alla pagina si dice che in fondo non
     * deve lasciare niente, se no lo spazio verrebbe contato due volte. */
    final margini = (alto: inCima, basso: 0.0);
    /* Sul pannello appena acceso la casa che non risponde e' il Wi-Fi che
     * non c'e' ancora: resta l'attesa del muro, non la schermata del
     * telefono (`sulMuroAppenaPartito`). */
    if (collegamento.comeVa == ComeVa.irraggiungibile &&
        sulMuroAppenaPartito()) {
      _fineDellAccensione ??= Timer(
        accensioneDelMuro - DateTime.now().difference(partenzaDelMuro),
        () {
          if (mounted) setState(() {});
        },
      );
      return CaricamentoDellaPlancia(
        fase: FaseDelCaricamento.cerco,
        inFondo: inFondo,
        nome: collegamento.casa?.nome,
      );
    }
    switch (collegamento.comeVa) {
      case ComeVa.nessunaCasa:
        return _Stato(
          collegamento: collegamento,
          vaiAlleCase: widget.vaiAlleCase,
          apriIlMenu: widget.quandoChiedeIlMenu,
          inCima: inCima,
          icona: Icons.home_outlined,
          titolo: inLingua(it: 'Nessuna casa', en: 'No homes yet'),
          sotto: inLingua(
            it: 'Aggiungine una per cominciare.',
            en: 'Add one to get started.',
          ),
        );
      case ComeVa.segnoScaduto when collegamento.staccatoPerIlLimiteDiBase:
        /* La casa e' GdAHome Base e i telefoni sono al massimo due: sono
         * rimasti i due usati piu' di recente, e questo no. */
        return _Stato(
          collegamento: collegamento,
          vaiAlleCase: widget.vaiAlleCase,
          apriIlMenu: widget.quandoChiedeIlMenu,
          inCima: inCima,
          icona: Icons.link_off_rounded,
          titolo: inLingua(
            it: 'Con Base si abbinano al massimo 2 telefoni',
            en: 'Base allows at most 2 paired phones',
          ),
          sotto: inLingua(
            it:
                '«${collegamento.casa?.nome ?? 'Questa casa'}» usa GdAHome '
                'Base, e aveva più di 2 telefoni abbinati: sono rimasti i 2 '
                'usati più di recente, e questo è stato staccato. Con '
                'GdAHome Premium i telefoni sono senza limite: attivalo, poi '
                'riabbina questo telefono con un QR code nuovo.',
            en:
                '“${collegamento.casa?.nome ?? 'This home'}” uses GdAHome '
                'Base and had more than 2 paired phones: the 2 used most '
                'recently were kept, and this one was unpaired. With GdAHome '
                'Premium there is no limit on phones: get it, then pair this '
                'phone again with a new QR code.',
          ),
          azione: FilledButton.icon(
            onPressed: () => unawaited(
              apriLaPaginaPremium(
                context,
                collegamento,
                perche: PerchePremium.telefoni,
              ),
            ),
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, 48),
              padding: const EdgeInsets.symmetric(horizontal: 22),
            ),
            icon: const Icon(Icons.star_rounded),
            label: Text(
              inLingua(
                it: 'Scopri GdAHome Premium',
                en: 'Discover GdAHome Premium',
              ),
            ),
          ),
        );
      case ComeVa.segnoScaduto:
        return _Stato(
          collegamento: collegamento,
          vaiAlleCase: widget.vaiAlleCase,
          apriIlMenu: widget.quandoChiedeIlMenu,
          inCima: inCima,
          icona: Icons.link_off_rounded,
          titolo: inLingua(
            it: 'Questo telefono è stato staccato',
            en: 'This phone has been unpaired',
          ),
          sotto:
              collegamento.perche ??
              inLingua(
                it:
                    'Riabbina la casa con un QR code nuovo, dalla scheda '
                    'GdAHome in Home Assistant.',
                en:
                    'Pair your home again with a new QR code, from the '
                    'GdAHome page in Home Assistant.',
              ),
        );
      case ComeVa.irraggiungibile when collegamento.siRiconnette:
        /* La casa non si trova, ed era Premium fino a poco fa: quasi sempre
         * e' l'add-on che si aggiorna. Non e' «da fuori serve Premium», e non
         * c'e' niente da fare: si riprova da soli, anche da fuori, e appena la
         * casa torna si entra. */
        return _Stato(
          collegamento: collegamento,
          vaiAlleCase: widget.vaiAlleCase,
          apriIlMenu: widget.quandoChiedeIlMenu,
          inCima: inCima,
          icona: Icons.sync_rounded,
          titolo: inLingua(it: 'Riconnessione…', en: 'Reconnecting…'),
          sotto: inLingua(
            it:
                '«${collegamento.casa?.nome ?? 'Casa'}» non risponde ancora. '
                'Succede per qualche minuto quando l\'add-on GdAHome si '
                'aggiorna o Home Assistant si riavvia: riprovo da solo, e '
                'appena torna si apre.',
            en:
                '“${collegamento.casa?.nome ?? 'Home'}” isn\'t answering yet. '
                'This happens for a few minutes while the GdAHome add-on '
                'updates or Home Assistant restarts: I keep trying, and it '
                'opens as soon as it\'s back.',
          ),
        );
      case ComeVa.irraggiungibile
          when collegamento.fuoriCasaSenzaPremium &&
              collegamento.licenza.comeSta(collegamento.casa) ==
                  ComeStaLaLicenza.casaSenzaLicenze:
        return _Stato(
          collegamento: collegamento,
          vaiAlleCase: widget.vaiAlleCase,
          apriIlMenu: widget.quandoChiedeIlMenu,
          apriIlNavigatore: widget.quandoApreIlNavigatore,
          inCima: inCima,
          icona: Icons.system_update_alt_rounded,
          titolo: inLingua(
            it: 'Aggiorna l\'add-on GdAHome',
            en: 'Update the GdAHome add-on',
          ),
          sotto: inLingua(
            it:
                'Per entrare da fuori casa serve GdAHome Premium, ma l\'add-on '
                'di «${collegamento.casa?.nome ?? 'casa'}» è una versione '
                'vecchia che non lo supporta. Aggiornalo in Home Assistant. '
                'Quando sei connesso al Wi-Fi di casa, l\'app funziona come '
                'sempre.',
            en:
                'To get in from away you need GdAHome Premium, but the add-on '
                'of “${collegamento.casa?.nome ?? 'home'}” is an old version '
                'that doesn\'t support it. Update it in Home Assistant. On '
                'your home Wi-Fi the app works as always.',
          ),
          azione: FilledButton.icon(
            onPressed: () => unawaited(
              apriLaPaginaPremium(
                context,
                collegamento,
                perche: PerchePremium.fuoriCasa,
              ),
            ),
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, 48),
              padding: const EdgeInsets.symmetric(horizontal: 22),
            ),
            icon: const Icon(Icons.star_rounded),
            label: Text(
              inLingua(
                it: 'Scopri GdAHome Premium',
                en: 'Discover GdAHome Premium',
              ),
            ),
          ),
        );
      case ComeVa.irraggiungibile when collegamento.fuoriCasaSenzaPremium:
        /* Non e' un guasto: la casa c'e', e da fuori ci si arriva con
         * Premium. Una pagina sua, non quella dei guasti: «migliora
         * graficamente questa maschera che non mi piace». */
        return _FuoriCasaConPremium(
          collegamento: collegamento,
          vaiAlleCase: widget.vaiAlleCase,
          apriIlMenu: widget.quandoChiedeIlMenu,
          apriIlNavigatore: widget.quandoApreIlNavigatore,
          inCima: inCima,
          scopri: () => unawaited(
            apriLaPaginaPremium(
              context,
              collegamento,
              perche: PerchePremium.fuoriCasa,
            ),
          ),
        );
      case ComeVa.irraggiungibile:
        return _Stato(
          collegamento: collegamento,
          vaiAlleCase: widget.vaiAlleCase,
          apriIlMenu: widget.quandoChiedeIlMenu,
          inCima: inCima,
          icona: Icons.cloud_off_rounded,
          titolo: inLingua(
            it: 'Non trovo la casa',
            en: 'I can\'t find your home',
          ),
          sotto:
              collegamento.perche ??
              inLingua(it: 'Sto continuando a provare.', en: 'Still trying.'),
        );
      case ComeVa.inCammino:
      case ComeVa.aperta:
        break;
    }

    if (!collegamento.pannelloLetto) {
      /* L'attesa e' quella della plancia, la stessa che la pagina mostrera'
       * dentro di se': all'avvio se ne vede una sola (caricamento.dart). */
      return CaricamentoDellaPlancia(
        fase: FaseDelCaricamento.cerco,
        inFondo: inFondo,
        nome: collegamento.casa?.nome,
      );
    }
    final pannello = collegamento.pannello;
    if (pannello == null) {
      /* Le plance ci sono, e nessuna e' di chi guarda.
       *
       * E' una cosa diversa da «qui non c'e' la plancia», e si risolve in un
       * altro modo: non aggiornando l'add-on, ma chiedendo a chi amministra la
       * casa di abilitare la propria utenza. Dirlo e' anche l'unico modo
       * onesto di non aprire niente: prima, chi non aveva nessuna plancia si
       * vedeva aprire quella di un altro. */
      if (collegamento.nessunaPlanciaPerMe) {
        return _Stato(
          collegamento: collegamento,
          vaiAlleCase: widget.vaiAlleCase,
          apriIlMenu: widget.quandoChiedeIlMenu,
          inCima: inCima,
          icona: Icons.lock_person_rounded,
          titolo: inLingua(
            it: 'Non hai plance associate alla tua utenza',
            en: 'No dashboards are assigned to your account',
          ),
          sotto: inLingua(
            it:
                'In questa casa le plance sono riservate ad altri utenti. '
                'Chiedi a chi amministra la casa di abilitare la tua utenza: '
                'in Home Assistant, nella pagina di GdAHome, ogni plancia ha '
                '«Chi la vede».',
            en:
                'In this home the dashboards are reserved for other users. '
                'Ask whoever administers the home to enable your account: in '
                'Home Assistant, on the GdAHome page, every dashboard has a '
                '“Who sees it” list.',
          ),
        );
      }
      return _Stato(
        collegamento: collegamento,
        vaiAlleCase: widget.vaiAlleCase,
        apriIlMenu: widget.quandoChiedeIlMenu,
        inCima: inCima,
        icona: Icons.dashboard_customize_rounded,
        titolo: inLingua(
          it: 'L\'add-on non ha la plancia',
          en: 'The add-on has no dashboard',
        ),
        sotto: inLingua(
          it:
              'La plancia arriva con l\'add-on: aggiorna GdAHome in Home '
              'Assistant e comparirà qui. Intanto, dalla barra, ci sono i '
              'dispositivi.',
          en:
              'The dashboard comes with the add-on: update GdAHome in Home '
              'Assistant and it will show up here. In the meantime, the bar '
              'has your devices.',
        ),
      );
    }

    final servitore = _servitore;
    if (servitore == null) {
      if (!_servitoreChiesto || _accendendo) {
        if (!_servitoreChiesto) unawaited(_accendi());
        return CaricamentoDellaPlancia(
          fase: FaseDelCaricamento.accendo,
          inFondo: inFondo,
          nome: collegamento.casa?.nome,
        );
      }
      /* Chiesto e non arrivato. Sul telefono non succede; nel browser si', e
       * per una ragione sola: la plancia la serve un service worker, e un
       * browser i service worker li fa girare **solo** su `https` o su
       * `localhost`. E' una regola sua, non nostra, e non si aggira.
       *
       * Il resto dell'app funziona lo stesso: la casa, i dispositivi, la
       * configurazione. Manca la plancia, ed e' meglio dire perche' che
       * lasciare un riquadro bianco. */
      return _Stato(
        collegamento: collegamento,
        vaiAlleCase: widget.vaiAlleCase,
        apriIlMenu: widget.quandoChiedeIlMenu,
        inCima: inCima,
        icona: Icons.lock_outline_rounded,
        titolo: kIsWeb
            ? inLingua(
                it: 'La plancia vuole un indirizzo sicuro',
                en: 'The dashboard needs a secure address',
              )
            : inLingua(
                it: 'Non riesco ad accendere la plancia',
                en: 'I can\'t start the dashboard',
              ),
        sotto: kIsWeb
            ? inLingua(
                it:
                    'Il browser fa girare quello che serve alla plancia solo '
                    'su un indirizzo che comincia per https, o su localhost. '
                    'Da un indirizzo http la casa si comanda lo stesso — '
                    'dispositivi, configurazione, tutto — ma la plancia resta '
                    'fuori. Apri GdAHome dall\'indirizzo sicuro della tua '
                    'Home Assistant.',
                en:
                    'Browsers only run what the dashboard needs on an address '
                    'that starts with https, or on localhost. From an http '
                    'address you can still control your home — devices, '
                    'config, everything — but the dashboard stays out. Open '
                    'GdAHome from your Home Assistant secure address.',
              )
            : inLingua(
                it: 'Riprova, o riapri l\'app.',
                en: 'Try again, or reopen the app.',
              ),
      );
    }
    /* Prima di chiedere la pagina, cosi' le misure ci sono gia' dentro e non
     * si vede un salto al primo fotogramma. */
    servitore.margini = margini;
    final pagina = _planciaSulWeb.isNotEmpty
        ? Uri.parse(_planciaSulWeb)
        : servitore.paginaDi(pannello, casa: collegamento.casa?.id ?? '');

    if (_pagina != pagina) {
      /* Una pagina nuova — un'altra casa, un'integrazione aggiornata — si
       * copre di nuovo finche' non si vede. */
      _pagina = pagina;
      _rimettiIlVelo();
      _apertaSenzaCasa = false;
      _giaRicaricata = false;
    }

    /* La casa e' arrivata dopo la pagina: la pagina si rifa', cosi' si
     * rilegge la configurazione dal ponte invece di restare quella vuota di
     * un momento fa. Una volta sola, che un filo ballerino non deve far
     * lampeggiare la plancia. */
    if (_apertaSenzaCasa && collegamento.dentro) {
      _apertaSenzaCasa = false;
      _giaRicaricata = true;
      /* Sul pannello la pagina era ancora sotto l'attesa ([aspettaLaCasa]):
       * ci resta, senza scoprirsi per un fotogramma fra la casa che arriva e
       * la pagina che si rifa'. */
      if (sulMuro) _rimettiIlVelo();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) ricarica();
      });
    }

    /* Sul pannello la pagina puo' essere partita dalla plancia dell'ultima
     * volta, prima del filo (`plancia/memoria_della_plancia.dart`): si carica
     * intanto, ma finche' la casa non c'e' resta sotto l'attesa del muro. Una
     * plancia senza i suoi dati — tessere vuote, e poi di colpo piene — non
     * e' un avvio piu' veloce, e' un avvio piu' brutto: col Wi-Fi che tarda
     * si vede la stessa attesa di sempre, e la pagina sotto e' gia' pronta. */
    final aspettaLaCasa =
        sulMuro && collegamento.pannelloRicordato && !collegamento.dentro;
    final veloSu = _veloSu || aspettaLaCasa;

    /* Sul pannello la plancia la mostra Android sopra Flutter
     * (`riquadro/nativa.dart`): si fa vedere solo quando non c'e' niente di
     * Flutter da mostrarle davanti, l'attesa o l'errore. */
    if (sulMuro) {
      final siVede = _perche == null && !veloSu;
      if (planciaNativaPuoVedersi.value != siVede) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          planciaNativaPuoVedersi.value = siVede;
        });
      }
    }

    return Stack(
      fit: StackFit.expand,
      children: [
        /* La chiave sulla composizione: cambiarla rifa' il riquadro da capo,
         * perche' un WebView nasce in un modo e in quello resta. */
        Padding(
          padding: EdgeInsets.only(bottom: inFondo),
          child: KeyedSubtree(
            key: ValueKey<bool>(_ibrida),
            child: widget.fabbrica.riquadro(
              pagina,
              chiave: _riquadro,
              ibrido: _ibrida,
              margini: margini,
              quandoCaricata: () {
                if (!mounted) return;
                if (!collegamento.dentro && !_giaRicaricata) {
                  _apertaSenzaCasa = true;
                }
                _scadenzaDelVelo?.cancel();
                _scadenzaDelVelo = null;
                /* Una pagina col suo velo ha una scadenza nuova, breve:
                   dopo il `load` il suo velo ha i suoi otto secondi. */
                if (_haIlVelo && !_siVede) {
                  _scadenzaDelVelo = Timer(
                    quantoAspettaIlVeloDellaPagina,
                    _ilVeloHaAspettato,
                  );
                }
                if (!_caricata) setState(() => _caricata = true);
                /* Una pagina appena aperta non sa niente di quello che le e'
                   stato detto prima di nascere: se e' nata sotto un'altra
                   schermata, lo deve sapere adesso. */
                _diSeSiVede();
                if (_laConfigAppenaSiPuo) {
                  _laConfigAppenaSiPuo = false;
                  _riquadro.currentState?.apriLaConfig();
                }
                final pagina = _laPaginaAppenaSiPuo;
                if (pagina != null) {
                  _laPaginaAppenaSiPuo = null;
                  _riquadro.currentState?.apriAPienoSchermo(pagina);
                }
              },
              quandoFallisce: (perche) {
                if (mounted) setState(() => _perche = perche);
              },
              quandoCambiaPagina: widget.quandoCambiaPagina,
              quandoChiedeIlMenu: widget.quandoChiedeIlMenu,
              quandoApreLaPersona: widget.quandoApreLaPersona,
              /* La pagina e' in piedi, col velo della plancia davanti: il
                 nostro se ne va senza aspettare il `load`, che aspetta anche
                 i moduli delle sezioni e ogni immagine. */
              quandoSiVede: _laPaginaSiVede,
              /* E se davanti ha il suo velo, l'attesa resta finche' non se
                 ne va: si vede un'attesa sola, la nostra. */
              quandoHaIlVelo: _laPaginaHaIlVelo,
              /* Il nome della casa lo mette qui l'app: la plancia sa di essere
                 una plancia, non sa di quale delle case dell'app e'. */
              quandoFotografaLaCasa: (foto) => unawaited(
                auto.lasciaLaFotoAllAuto(
                  foto,
                  casa: collegamento.casa?.nome ?? '',
                  /* Col lucchetto acceso niente parte da solo: chi l'ha messo
                     ha detto che in casa non si entra senza che sia lui a
                     tenere il telefono, e un tasto premuto in macchina da uno
                     schermo che non chiede niente sarebbe la porta di dietro
                     di quella stessa serratura. Le azioni restano tutte lì:
                     partono aprendo l'app, dove il lucchetto si apre. */
                  daSola: !widget.impostazioni.lucchetto.acceso,
                ),
              ),
            ),
          ),
        ),
        /* Sull'iPhone, sotto l'orologio, una fascia del colore della plancia.
         *
         * La pagina si tiene la cima libera col margine del corpo, ma quello
         * che scorre ci passa sotto: nella Config i testi salivano fino a
         * mescolarsi con l'ora e la batteria (la foto del tester). La fascia
         * e' piena e non prende i tocchi; c'e' solo quando la pagina ha detto
         * il suo colore, se no sarebbe una striscia di un altro colore. Solo
         * sull'iPhone: su Android ogni pezzo sopra un WebView ibrido e' una
         * superficie in piu' a ogni fotogramma. */
        if (unaFasciaSottoLOrologio && inCima > 0)
          Positioned(
            left: 0,
            right: 0,
            top: 0,
            height: inCima,
            child: IgnorePointer(
              child: ValueListenableBuilder<Color?>(
                valueListenable: ilFondoDellaPlancia,
                builder: (_, fondo, _) => fondo == null
                    ? const SizedBox.shrink()
                    : ColoredBox(color: fondo),
              ),
            ),
          ),
        if (_perche != null)
          _Velo(
            child: StatoVuoto(
              icona: Icons.wifi_tethering_error_rounded,
              titolo: inLingua(
                it: 'La plancia non è arrivata',
                en: 'The dashboard didn\'t load',
              ),
              sotto: _perche!,
              azione: FilledButton.tonalIcon(
                onPressed: ricarica,
                icon: const Icon(Icons.refresh_rounded),
                label: Text(inLingua(it: 'Riprova', en: 'Try again')),
              ),
            ),
          ),
        /* L'attesa, la stessa delle fasi prima e nello stesso punto: copre
         * la pagina e il suo velo finche' la pagina non e' pronta, poi sfuma
         * — e da subito lascia passare i tocchi alla plancia, che sotto c'e'
         * gia'. */
        UscitaDelCaricamento(
          su: _perche == null && veloSu,
          child: CaricamentoDellaPlancia(
            fase: FaseDelCaricamento.apro,
            inFondo: inFondo,
            nome: collegamento.casa?.nome,
          ),
        ),
        /* Una riga sottile che dice «sto ricollegando»: la plancia resta a
         * schermo coi suoi dati, e si vede che stanno per cambiare. */
        /* Non sopra l'attesa del muro all'accensione: li' c'e' gia' la sua
         * barra, e due cose che avanzano sono una di troppo. */
        if (collegamento.comeVa == ComeVa.inCammino && !aspettaLaCasa)
          const Positioned(
            left: 0,
            right: 0,
            top: 0,
            child: LinearProgressIndicator(minHeight: 3),
          ),
      ],
    );
  }
}

/// Se sopra la plancia, sotto l'orologio del telefono, ci va una fascia
/// piena: sull'iPhone si'. Vedi dove si disegna, in [PlanciaVera].
@visibleForTesting
bool get unaFasciaSottoLOrologio =>
    !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS;

/// Il WebView con dentro la plancia.
class RiquadroDellaPlancia extends StatefulWidget {
  const RiquadroDellaPlancia({
    super.key,
    required this.pagina,
    required this.quandoCaricata,
    required this.quandoFallisce,
    this.quandoCambiaPagina,
    this.quandoChiedeIlMenu,
    this.quandoSiVede,
    this.quandoHaIlVelo,
    this.quandoFotografaLaCasa,
    this.quandoApreLaPersona,
    this.ibrido = false,
    this.margini = (alto: 0, basso: 0),
  });

  final Uri pagina;

  /// Su Android: composizione ibrida. Vedi `riquadro/sul_telefono.dart`.
  final bool ibrido;

  /// Quanto prendono le barre del telefono. Cambiando — si gira lo schermo —
  /// si ridicono alla pagina, che si risistema senza ricaricare.
  final ({double alto, double basso}) margini;
  final VoidCallback quandoCaricata;
  final void Function(String perche) quandoFallisce;

  /// Quale pagina della plancia si e' accesa: lo dice la pagina servita, e
  /// arriva da un canale del WebView o da un messaggio del riquadro.
  final void Function(String pagina)? quandoCambiaPagina;

  /// La pagina chiede il menu dell'app, dalla stessa strada.
  final void Function()? quandoChiedeIlMenu;

  /// La pagina ha la sua prima schermata, e lo dice dalla stessa strada:
  /// arriva prima di [quandoCaricata], che aspetta tutto.
  final VoidCallback? quandoSiVede;

  /// La pagina ha davanti il suo velo d'avvio: [quandoSiVede] arrivera'
  /// quando se ne va (`Premesse.laPrimaSchermata`).
  final VoidCallback? quandoHaIlVelo;

  /// La plancia ha fotografato la casa per Android Auto: due numeri, chi c'e'
  /// in casa, i tasti. Arriva da un canale suo — vedi `riquadro/sul_telefono`
  /// — e passando di qui diventa un file che l'auto legge. Senza questo, il
  /// canale non si registra affatto, e la plancia non prepara niente.
  final void Function(String foto)? quandoFotografaLaCasa;

  /// La pagina apre una persona nel navigatore: vedi [PlanciaVera].
  final void Function(String persona)? quandoApreLaPersona;

  @override
  State<RiquadroDellaPlancia> createState() => RiquadroDellaPlanciaState();
}

class RiquadroDellaPlanciaState extends State<RiquadroDellaPlancia> {
  /* Nasce alla prima occasione in cui c'e' un tema da cui prendere il
   * colore del fondo — non in `initState`, dove il tema non si puo' ancora
   * leggere — e da li' resta lo stesso per tutta la vita del riquadro. */
  WebViewController? _controllore;

  /// Il tasto che l'auto ha chiesto, mentre si prova a premerlo. Serve a non
  /// partire due volte: si torna su questa schermata anche mentre il primo
  /// giro sta ancora aspettando che la pagina abbia la sua maniglia.
  String? _ilTastoDellAuto;

  /// Cosa e' di casa. La plancia sta tutta sul servitore: dentro il riquadro
  /// ci va lei e nient'altro. Un indirizzo di fuori non si carica qui — se lo
  /// portasse via, la plancia sarebbe finita — e si apre nel browser del
  /// telefono (`riquadro/sul_telefono.dart`).
  ///
  /// «Di casa» non e' tutta l'origine, ed e' una lezione: la plancia ha
  /// qualche collegamento scritto **dalla radice**, che dentro Home Assistant
  /// porta a una pagina di Home Assistant — «Aprila», sotto il campo RTSP
  /// nelle telecamere, va a `/config/integrations/...`. Qui quell'indirizzo
  /// comincia con l'origine del servitore, quindi passava: il riquadro se ne
  /// andava dalla plancia e il servitore rispondeva «qui non c'e' niente» in
  /// testo nudo. Si torna solo ricaricando. Passa quello che il servitore
  /// serve davvero, e nient'altro.
  /// I tre percorsi che il servitore serve: i file della plancia, le
  /// immagini di `config/www`, e le chiamate REST a Home Assistant.
  static const _diCasa = ['/dashboardmodern_static/', '/local/', '/api/'];

  bool _dentroCasa(String indirizzo) {
    if (indirizzo.startsWith('about:')) return true;
    final origine = widget.pagina.origin;
    if (!indirizzo.startsWith(origine)) return false;
    final dopo = indirizzo.substring(origine.length);
    if (dopo.isEmpty || dopo.startsWith('?') || dopo.startsWith('#')) {
      return true;
    }
    /* La pagina stessa, con la sua chiave o il suo ancoraggio. */
    if (dopo.startsWith(widget.pagina.path)) return true;
    return _diCasa.any(dopo.startsWith);
  }

  /* Le tre finestre che un browser ha e un WebView no: `alert`, `confirm`,
   * `prompt`. La pagina le chiama come le chiamerebbe dentro Home Assistant,
   * e a mostrarle e' l'app. Vedi `riquadro/sul_telefono.dart`. */

  Future<void> _laPaginaDice(String messaggio) async {
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (dove) => AlertDialog(
        content: Text(messaggio),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dove).pop(),
            child: Text(inLingua(it: 'Va bene', en: 'OK')),
          ),
        ],
      ),
    );
  }

  Future<bool> _laPaginaChiede(String domanda) async {
    if (!mounted) return false;
    final risposta = await showDialog<bool>(
      context: context,
      builder: (dove) => AlertDialog(
        content: Text(domanda),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dove).pop(false),
            child: Text(inLingua(it: 'Lascia stare', en: 'Cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dove).pop(true),
            child: Text(inLingua(it: 'Vai avanti', en: 'Continue')),
          ),
        ],
      ),
    );
    return risposta ?? false;
  }

  Future<String> _laPaginaFaScrivere(String domanda, String diSerie) async {
    if (!mounted) return '';
    final penna = TextEditingController(text: diSerie);
    final scritto = await showDialog<String>(
      context: context,
      builder: (dove) => AlertDialog(
        title: Text(domanda),
        content: TextField(
          controller: penna,
          autofocus: true,
          onSubmitted: (cosa) => Navigator.of(dove).pop(cosa),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dove).pop(),
            child: Text(inLingua(it: 'Lascia stare', en: 'Cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dove).pop(penna.text),
            child: Text(inLingua(it: 'Va bene', en: 'OK')),
          ),
        ],
      ),
    );
    penna.dispose();
    return scritto ?? '';
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_controllore != null) return;
    final controllore = riquadro.costruisciIlControllore(
      quandoCaricata: () {
        /* La pagina e' arrivata: le si ridicono le misure, che nel frattempo
         * possono essere cambiate — la tastiera, una rotazione. */
        _leMisure();
        widget.quandoCaricata();
      },
      quandoFallisce: (perche) => widget.quandoFallisce(perche),
      siPuoAndare: _dentroCasa,
      dice: _laPaginaDice,
      chiede: _laPaginaChiede,
      faScrivere: _laPaginaFaScrivere,
      quandoCambiaPagina: widget.quandoCambiaPagina,
      quandoChiedeIlMenu: widget.quandoChiedeIlMenu,
      quandoSiVede: () => widget.quandoSiVede?.call(),
      quandoHaIlVelo: () => widget.quandoHaIlVelo?.call(),
      quandoFotografaLaCasa: widget.quandoFotografaLaCasa,
      quandoApreLaPersona: widget.quandoApreLaPersona,
      quandoSiPerdeLaPagina: _riapriLaPagina,
      /* Il fondo della plancia, se l'ha gia' detto — si riapre la stessa
       * casa, un'altra plancia — se no lo stesso dell'app: sotto la pagina,
       * finche' non arriva, non si vede un lampo di un altro colore. */
      sfondo:
          ilFondoDellaPlancia.value ?? Theme.of(context).colorScheme.surface,
    );
    _controllore = controllore;
    unawaited(riquadro.apriLaPagina(controllore, widget.pagina));
  }

  /* Il riquadro voleva andare a un indirizzo del telefono che non e' la
   * pagina servita: la plancia con un indirizzo vecchio. Si riapre quella
   * vera, dopo il fotogramma — l'indirizzo giusto puo' essere appena
   * cambiato — e non piu' di una volta ogni due secondi, che una pagina che
   * insiste non deve far girare il riquadro in tondo. */
  DateTime? _riapertaIl;

  void _riapriLaPagina() {
    final adesso = DateTime.now();
    final prima = _riapertaIl;
    if (prima != null &&
        adesso.difference(prima) < const Duration(seconds: 2)) {
      return;
    }
    _riapertaIl = adesso;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final controllore = _controllore;
      if (!mounted || controllore == null) return;
      unawaited(riquadro.apriLaPagina(controllore, widget.pagina));
    });
  }

  @override
  void didUpdateWidget(RiquadroDellaPlancia oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.pagina != widget.pagina) {
      final controllore = _controllore;
      /* `apriLaPagina` e non `loadRequest`: sul web l'`iframe` non dice
       * quando ha finito, e chi apre la pagina e' anche chi deve dire che e'
       * arrivata. Senza, scegliere un'altra plancia lasciava «Apro la
       * plancia…» sopra una plancia gia' aperta. */
      if (controllore != null) {
        unawaited(riquadro.apriLaPagina(controllore, widget.pagina));
      }
      return;
    }
    if (oldWidget.margini != widget.margini) _leMisure();
  }

  void _leMisure() {
    final controllore = _controllore;
    if (controllore == null) return;
    unawaited(
      riquadro.diciLeMisure(
        controllore,
        alto: widget.margini.alto,
        basso: widget.margini.basso,
      ),
    );
  }

  void ricarica() {
    final controllore = _controllore;
    if (controllore != null) {
      unawaited(riquadro.ricarica(controllore, widget.pagina));
    }
  }

  /// Se la pagina risponde (vedi `muro/custode_del_muro.dart`): `null` se
  /// non c'e' ancora una pagina a cui chiederlo.
  Future<bool?> risponde() async {
    final controllore = _controllore;
    if (controllore == null) return null;
    await riquadro.risponde(controllore);
    return true;
  }

  /// Dice alla pagina che il filo con la casa c'e' (`riquadro/qui.dart`).
  void ilFiloCE() {
    final controllore = _controllore;
    if (controllore != null) unawaited(riquadro.ilFiloCE(controllore));
  }

  /// Mette la plancia a riposo, o la riprende.
  ///
  /// Chi la ospita dentro Home Assistant lo fa gia' da un pezzo; l'app non lo
  /// faceva, e la plancia restava a pieno ritmo sotto una schermata che non la
  /// mostrava. Vedi `riquadro/sul_telefono.dart`.
  void parcheggia(bool parcheggiata) {
    final controllore = _controllore;
    if (controllore != null) {
      unawaited(riquadro.parcheggia(controllore, parcheggiata));
    }
  }

  /// Esegue il tasto che l'auto ha lasciato scritto, se ce n'e' uno.
  ///
  /// Si guarda quando la pagina e' arrivata e ogni volta che si torna su
  /// questa schermata: sono i due momenti in cui l'app diventa «viva» dal
  /// punto di vista di chi ha premuto in macchina, ed e' quello che la
  /// schermata dell'auto promette — «parte appena l'app e' in linea».
  ///
  /// Il file lo toglie chi lo legge, prima di tornare: cosi' non si riesegue
  /// al giro dopo. Se il comando e' vecchio si butta e non si preme niente:
  /// «apri il cancello» di un'ora fa non e' piu' quello che uno voleva.
  Future<void> ilComandoDellAuto() async {
    if (_ilTastoDellAuto != null) return;
    final segno = await auto.prendiIlComandoDellAuto();
    if (segno == null || segno.isEmpty || !mounted) return;
    _ilTastoDellAuto = segno;
    /* Le sezioni della plancia si installano mentre la pagina arriva, e chi
       chiede troppo presto non trova la maniglia. Il file intanto e' gia'
       tolto — un comando si esegue una volta sola, e un file che resta li' si
       fa ritrovare a ogni apertura — quindi il segno si tiene in mano e si
       riprova qualche volta. Se l'app muore nel frattempo il comando si
       perde, ed e' il verso giusto in cui perderlo. */
    for (var prova = 0; prova < 6 && mounted; prova += 1) {
      final controllore = _controllore;
      if (controllore != null) {
        final andata = await riquadro.premiPerLAuto(controllore, segno);
        if (andata != riquadro.ComeEAndataInAuto.aspetta) break;
      }
      await Future<void>.delayed(const Duration(milliseconds: 400));
    }
    _ilTastoDellAuto = null;
  }

  /// Apre la Config della plancia: la maniglia sta nella pagina, e come si
  /// tira dipende dal sistema — vedi `riquadro/sul_telefono.dart`.
  void apriLaConfig() {
    final controllore = _controllore;
    if (controllore != null) {
      unawaited(riquadro.apriLaConfig(controllore, widget.pagina));
    }
  }

  void tornaDallaConfig() {
    final controllore = _controllore;
    if (controllore != null) {
      unawaited(riquadro.tornaDallaConfig(controllore));
    }
  }

  /// Apre una pagina della plancia a schermo pieno: la maniglia sta nella
  /// pagina.
  void apriAPienoSchermo(riquadro.PaginaDellaPlancia pagina) {
    final controllore = _controllore;
    if (controllore != null) {
      unawaited(riquadro.apriAPienoSchermo(controllore, pagina));
    }
  }

  void tornaDaPienoSchermo(riquadro.PaginaDellaPlancia pagina) {
    final controllore = _controllore;
    if (controllore != null) {
      unawaited(riquadro.tornaDaPienoSchermo(controllore, pagina));
    }
  }

  /// Apre una pagina della plancia per linguetta: la maniglia e' la
  /// linguetta stessa, toccata.
  Future<bool> apriLaLinguetta(List<String> linguette) async {
    final controllore = _controllore;
    if (controllore == null) return false;
    return riquadro.apriLaLinguetta(controllore, linguette);
  }

  /// Consegna alla pagina un dispositivo appena abbinato: il foglietto «Dove
  /// lo metto?» lo apre lei.
  void doveLoMetto(String dispositivo) {
    final controllore = _controllore;
    if (controllore != null) {
      unawaited(riquadro.doveLoMetto(controllore, dispositivo));
    }
  }

  @override
  Widget build(BuildContext context) => riquadro.riquadroDelWebView(
    _controllore!,
    ibrido: widget.ibrido,
    /* Spenta: sull'NSPanel la plancia mostrata da Android disegnava piu'
     * piano della tessitura di Flutter (a riposo, con la cornice: 48 ms a
     * immagine invece di 25, tutte in ritardo invece di quattro su dieci).
     * Il codice resta (`riquadro/nativa.dart`) per provarla altrove. */
    nativo: false,
  );
}

/// Un velo sopra il riquadro, col fondo dell'app: copre la pagina finche'
/// non e' pronta, e finche' il WebView non ha niente da far vedere.
class _Velo extends StatelessWidget {
  const _Velo({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) =>
      ColoredBox(color: Theme.of(context).colorScheme.surface, child: child);
}

/// Quello che si dice quando la plancia non si puo' aprire: la casa e da dove
/// si passa in cima, il perche' in mezzo, e le case a portata di mano.
class _Stato extends StatelessWidget {
  const _Stato({
    required this.collegamento,
    required this.icona,
    required this.titolo,
    required this.sotto,
    this.vaiAlleCase,
    this.azione,
    this.inCima = 0,
    this.apriIlMenu,
    this.apriIlNavigatore,
  });

  final Collegamento collegamento;
  final IconData icona;
  final String titolo;
  final String sotto;

  /// Il menu dell'app. Sulla plancia la barra del titolo non c'e', e il menu
  /// lo apre il ☰ della plancia: quando la plancia non si apre (fuori casa
  /// con Base, la casa che non risponde) senza questo tasto non si arrivava
  /// da nessuna parte — nemmeno a GdANav.
  final VoidCallback? apriIlMenu;

  /// GdANav, se c'e': va anche senza la casa.
  final VoidCallback? apriIlNavigatore;
  final VoidCallback? vaiAlleCase;
  final Widget? azione;

  /// Quanto prendono l'orologio e la tacca in cima, preso dalla finestra.
  ///
  /// Sulla plancia la barra del titolo non c'e', e questa schermata ne prende
  /// il posto: senza lasciare questo spazio, la riga col nome della casa e il
  /// tasto delle case finiva sotto l'orologio di iPhone, dove il dito tocca
  /// la barra di stato e non il tasto («il simbolo della casa e' troppo su e
  /// non si preme»).
  final double inCima;

  @override
  Widget build(BuildContext context) {
    final testi = Theme.of(context).textTheme;
    return RefreshIndicator(
      onRefresh: () => collegamento.apri(forza: true),
      child: ListView(
        padding: EdgeInsets.fromLTRB(16, 20 + inCima, 16, 32),
        children: [
          Row(
            children: [
              if (apriIlMenu != null) ...[
                IconButton(
                  key: const Key('stato-menu'),
                  icon: const Icon(Icons.menu_rounded),
                  tooltip: nomeDelTastoDellaBarra,
                  onPressed: apriIlMenu,
                ),
                const SizedBox(width: 4),
              ],
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      collegamento.casa?.nome ??
                          inLingua(it: 'Casa', en: 'Home'),
                      style: testi.titleLarge,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 3),
                    DaDoveSiPassa(collegamento, piccolo: true),
                  ],
                ),
              ),
              if (vaiAlleCase != null)
                IconButton(
                  icon: const Icon(Icons.home_work_rounded),
                  tooltip: nomeDelleCase,
                  onPressed: vaiAlleCase,
                ),
            ],
          ),
          const SizedBox(height: 28),
          StatoVuoto(
            dentroUnaLista: true,
            icona: icona,
            titolo: titolo,
            sotto: sotto,
            azione: azione,
          ),
          /* GdANav non ha bisogno della casa: fuori casa con Base il
           * navigatore gratis va lo stesso. */
          if (apriIlNavigatore != null) ...[
            const SizedBox(height: 14),
            Center(
              child: FilledButton.tonalIcon(
                key: const Key('stato-apri-gdanav'),
                onPressed: apriIlNavigatore,
                style: FilledButton.styleFrom(
                  minimumSize: const Size(0, 48),
                  padding: const EdgeInsets.symmetric(horizontal: 22),
                ),
                icon: const Icon(Icons.navigation_rounded),
                label: Text(inLingua(it: 'Apri GdANav', en: 'Open GdANav')),
              ),
            ),
          ],
          /* Le case abbinate, a portata di dito: da un telefono staccato, o da
           * una casa che non risponde, la prossima cosa da fare e' quasi
           * sempre li' — riabbinarla, sceglierne un'altra, toglierla. */
          if (vaiAlleCase != null) ...[
            const SizedBox(height: 14),
            Center(
              child: OutlinedButton.icon(
                key: const Key('stato-vai-alle-case'),
                onPressed: vaiAlleCase,
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 48),
                  padding: const EdgeInsets.symmetric(horizontal: 22),
                ),
                icon: const Icon(Icons.home_work_rounded),
                label: Text(
                  inLingua(
                    it: 'Vai alle case abbinate',
                    en: 'Go to paired homes',
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Fuori casa con la casa Base: non un guasto, una porta che si apre con
/// Premium. In cima la casa (come nelle altre pagine), poi un riquadro solo
/// con quello che serve — perche' non si entra, cosa da' Premium, il tasto —
/// e sotto, in due mattonelle, quello che si puo' fare intanto.
class _FuoriCasaConPremium extends StatelessWidget {
  const _FuoriCasaConPremium({
    required this.collegamento,
    required this.scopri,
    this.vaiAlleCase,
    this.apriIlMenu,
    this.apriIlNavigatore,
    this.inCima = 0,
  });

  final Collegamento collegamento;
  final VoidCallback scopri;
  final VoidCallback? vaiAlleCase;
  final VoidCallback? apriIlMenu;
  final VoidCallback? apriIlNavigatore;
  final double inCima;

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context);
    final testi = tema.textTheme;
    final scuro = tema.brightness == Brightness.dark;
    final nome = collegamento.casa?.nome ?? inLingua(it: 'Casa', en: 'Home');
    final carta = scuro ? const Color(0xFF151F33) : Colors.white;
    final tenue = tema.colorScheme.onSurface.withValues(alpha: 0.62);
    return RefreshIndicator(
      onRefresh: () => collegamento.apri(forza: true),
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(16, 20 + inCima, 16, 32),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                if (apriIlMenu != null) ...[
                  IconButton(
                    key: const Key('stato-menu'),
                    icon: const Icon(Icons.menu_rounded),
                    tooltip: nomeDelTastoDellaBarra,
                    onPressed: apriIlMenu,
                  ),
                  const SizedBox(width: 4),
                ],
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        nome,
                        style: testi.titleLarge,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 3),
                      DaDoveSiPassa(collegamento, piccolo: true),
                    ],
                  ),
                ),
                if (vaiAlleCase != null)
                  IconButton(
                    icon: const Icon(Icons.home_work_rounded),
                    tooltip: nomeDelleCase,
                    onPressed: vaiAlleCase,
                  ),
              ],
            ),
            const SizedBox(height: 22),
            Container(
              key: const Key('fuori-casa-premium'),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(28),
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: scuro
                      ? const [Color(0xFF2A2112), Color(0xFF151F33)]
                      : const [Color(0xFFFFF4DC), Colors.white],
                ),
                border: Border.all(
                  color: Colori.ambra.withValues(alpha: scuro ? 0.35 : 0.3),
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colori.ambra.withValues(alpha: scuro ? 0.08 : 0.16),
                    blurRadius: 30,
                    offset: const Offset(0, 12),
                  ),
                ],
              ),
              padding: const EdgeInsets.fromLTRB(22, 26, 22, 22),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 56,
                        height: 56,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          gradient: const LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [Color(0xFFFBBF24), Colori.ambraScura],
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: Colori.ambra.withValues(alpha: 0.4),
                              blurRadius: 16,
                              offset: const Offset(0, 6),
                            ),
                          ],
                        ),
                        child: const Icon(
                          Icons.workspace_premium_rounded,
                          color: Colors.white,
                          size: 30,
                        ),
                      ),
                      const SizedBox(width: 14),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: Colori.ambra.withValues(alpha: 0.16),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          'GDAHOME PREMIUM',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w900,
                            letterSpacing: 0.8,
                            color: scuro ? Colori.ambra : Colori.ambraScura,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),
                  Text(
                    inLingua(
                      it: 'Fuori casa serve GdAHome Premium',
                      en: 'Away from home you need GdAHome Premium',
                    ),
                    style: testi.headlineSmall?.copyWith(
                      fontWeight: FontWeight.w800,
                      height: 1.15,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    inLingua(
                      it:
                          'Con Premium entri in «$nome» da ovunque: senza aprire '
                          'porte sul router, e cifrato da un capo all\'altro.',
                      en:
                          'With Premium you get into “$nome” from anywhere: no '
                          'router ports to open, encrypted end to end.',
                    ),
                    style: testi.bodyLarge?.copyWith(color: tenue, height: 1.4),
                  ),
                  const SizedBox(height: 18),
                  for (final (icona, riga) in [
                    (
                      Icons.public_rounded,
                      inLingua(
                        it: 'La casa sul telefono, ovunque tu sia',
                        en: 'Your home on your phone, wherever you are',
                      ),
                    ),
                    (
                      Icons.auto_awesome_rounded,
                      inLingua(
                        it: 'Automazioni, Zigbee e la salute dall\'orologio',
                        en: 'Automations, Zigbee and health from your watch',
                      ),
                    ),
                    (
                      Icons.navigation_rounded,
                      inLingua(
                        it: 'GdANav Premium compreso, anche in auto',
                        en: 'GdANav Premium included, in the car too',
                      ),
                    ),
                  ])
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Row(
                        children: [
                          Container(
                            width: 30,
                            height: 30,
                            decoration: BoxDecoration(
                              color: Colori.ambra.withValues(alpha: 0.16),
                              borderRadius: BorderRadius.circular(9),
                            ),
                            child: Icon(
                              icona,
                              size: 17,
                              color: scuro ? Colori.ambra : Colori.ambraScura,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(child: Text(riga, style: testi.bodyMedium)),
                        ],
                      ),
                    ),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      key: const Key('fuori-casa-scopri'),
                      onPressed: scopri,
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(0, 54),
                        backgroundColor: scuro ? Colori.ambra : Colori.notte,
                        foregroundColor: scuro ? Colori.notte : Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        textStyle: testi.labelLarge?.copyWith(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      icon: const Icon(Icons.star_rounded),
                      label: Text(
                        inLingua(
                          it: 'Scopri GdAHome Premium',
                          en: 'Discover GdAHome Premium',
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.only(top: 1, left: 6),
                  child: Icon(Icons.wifi_rounded, size: 18, color: tenue),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    inLingua(
                      it:
                          'Sotto il Wi-Fi di «$nome» si apre come sempre, '
                          'anche senza Premium.',
                      en:
                          'On the Wi-Fi of “$nome” it opens as always, even '
                          'without Premium.',
                    ),
                    style: testi.bodyMedium?.copyWith(color: tenue),
                  ),
                ),
              ],
            ),
            if (apriIlNavigatore != null || vaiAlleCase != null) ...[
              const SizedBox(height: 26),
              Padding(
                padding: const EdgeInsets.only(left: 6, bottom: 10),
                child: Text(
                  inLingua(it: 'INTANTO', en: 'MEANWHILE'),
                  style: testi.labelMedium?.copyWith(
                    color: tenue,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.4,
                  ),
                ),
              ),
              IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (apriIlNavigatore != null)
                      Expanded(
                        child: _Mattonella(
                          chiave: const Key('stato-apri-gdanav'),
                          carta: carta,
                          icona: Icons.navigation_rounded,
                          colore: Colori.ambraScura,
                          titolo: inLingua(
                            it: 'Apri GdANav',
                            en: 'Open GdANav',
                          ),
                          sotto: inLingua(
                            it: 'Il navigatore va anche senza la casa',
                            en: 'The navigator works without your home',
                          ),
                          onTap: apriIlNavigatore!,
                        ),
                      ),
                    if (apriIlNavigatore != null && vaiAlleCase != null)
                      const SizedBox(width: 12),
                    if (vaiAlleCase != null)
                      Expanded(
                        child: _Mattonella(
                          chiave: const Key('stato-vai-alle-case'),
                          carta: carta,
                          icona: Icons.home_work_rounded,
                          colore: Colori.blu,
                          titolo: inLingua(it: 'Le tue case', en: 'Your homes'),
                          sotto: inLingua(
                            it: 'Riabbinala o scegline un\'altra',
                            en: 'Pair it again or pick another',
                          ),
                          onTap: vaiAlleCase!,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Una mattonella di «intanto»: un'icona nel suo tondo, il titolo, una riga.
class _Mattonella extends StatelessWidget {
  const _Mattonella({
    required this.chiave,
    required this.carta,
    required this.icona,
    required this.colore,
    required this.titolo,
    required this.sotto,
    required this.onTap,
  });

  final Key chiave;
  final Color carta;
  final IconData icona;
  final Color colore;
  final String titolo;
  final String sotto;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final testi = Theme.of(context).textTheme;
    return Material(
      color: carta,
      borderRadius: BorderRadius.circular(22),
      child: InkWell(
        key: chiave,
        borderRadius: BorderRadius.circular(22),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: colore.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icona, color: colore, size: 22),
              ),
              const SizedBox(height: 12),
              Text(
                titolo,
                style: testi.titleMedium?.copyWith(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 4),
              Text(
                sotto,
                style: testi.bodySmall?.copyWith(
                  color: Theme.of(context).colorScheme.onSurface
                      .withValues(alpha: 0.6),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
