/// L'attesa dell'app, una sola dall'inizio alla fine.
///
/// All'avvio si vedevano tre attese una dopo l'altra: una rotella sola, poi
/// «Casa · da fuori · Apro la plancia…», poi il velo della plancia dentro il
/// WebView, col suo marchio e «Caricamento…». Tre disegni diversi per la
/// stessa cosa — la plancia che arriva — e ogni cambio sembrava un intoppo.
///
/// Adesso l'attesa e' questa, e copre tutto: l'app che si apre, la casa che
/// si cerca, la plancia che si accende e la pagina che si apre **fino a che
/// il velo della pagina non se ne va** (`Premesse.laPrimaSchermata`). Il velo
/// della pagina resta sotto, e non si vede mai: si vede un'attesa sola.
///
/// ## Com'e' fatta
///
/// I primi due secondi sono uno spettacolo breve, poi l'attesa respira:
///
///  1. **Le iniziali si srotolano** (0–0,9 s): G, d e A, grandi, al centro,
///     e sono **quelle del marchio** — gli stessi nastri d'argento, di blu e
///     d'oro, presi dal disegno ([_Pezzo]). Ognuna compare come un nastro che
///     si srotola: una maschera larga corre lungo il nastro, con un punto di
///     luce in testa ([_Iniziali]). Prima la G, poi la d con la casetta, poi
///     la A che sale fino alla punta, fa partire il segnale del Wi-Fi e
///     scende.
///  2. **Si incastrano nel marchio** (0,9–1,2 s): si rimpiccioliscono verso
///     il centro, e sotto di loro compare il quadrato del marchio; all'ultimo
///     fotogramma coincidono pixel per pixel col marchio — sono lo stesso
///     disegno, nello stesso punto e alla stessa scala.
///  3. **Si accende** (1,2 s): un lampo caldo, un'onda d'urto d'oro che si
///     allarga, e il marchio fa un piccolo rimbalzo elastico. Dal lampo
///     escono i granelli di luce che poi gli girano attorno, davanti e
///     dietro, come attorno a un pianeta.
///  4. **La casetta si sveglia** (1,4 s): le quattro finestrelle si
///     accendono una alla volta, e le onde del Wi-Fi partono in fila — il
///     puntino, il primo arco, il secondo, e un terzo che va oltre e sfuma:
///     il segnale verso casa. Si ripete piano finche' si aspetta.
///  5. **Il nome della casa** entra lettera per lettera, con un filo d'oro
///     sotto; attorno al marchio gira un anello di luce, blu in coda e oro in
///     testa, al posto della rotella; una riflessione del marchio sul
///     «pavimento» lucido; e sul fondo raggi lenti e un alone che respira.
///  6. **Se ne va aprendosi** ([UscitaDelCaricamento]): un cerchio si apre
///     dal centro del marchio, bordato d'oro, e rivela la plancia sotto.
///
/// ## Le regole
///
///  - **Non allunga niente.** Non c'e' un tempo minimo: l'attesa se ne va
///    quando la cosa che aspetta e' pronta, anche a meta' dell'entrata, e
///    dal primo fotogramma dell'uscita i tocchi passano alla plancia.
///  - **Un orologio solo.** Un [Ticker] per attesa, e le attese che si danno
///    il cambio — `main.dart`, le fasi di `plancia_vera.dart` — leggono lo
///    stesso tempo ([_Orologio]): lo spettacolo c'e' una volta, e non
///    riparte da capo a ogni fase.
///  - **Il primo fotogramma e' quello del sistema.** Al tempo zero il fondo e'
///    pieno, del colore della schermata d'avvio di Android e di iOS, e il
///    marchio non c'e' ancora: si accende tutto da li', senza lampi.
///  - **«Riduci animazioni»: calma, non ferma.** Con le animazioni spente
///    dal sistema ([MediaQuery.disableAnimationsOf]) — su Windows basta
///    «Effetti di animazione» spento, e Chrome ed Edge lo chiedono anche alla
///    plancia — va via solo quello che si sposta, cresce o gira: le iniziali
///    che si srotolano e si rimpiccioliscono, il rimbalzo del marchio, l'onda
///    d'urto, l'anello, i granelli in orbita, i raggi che ruotano, le lettere
///    che salgono. Resta quello che si accende e si spegne sul posto: le
///    dissolvenze, l'alone che respira, i raggi che si schiariscono, il lampo
///    caldo (piu' lento a salire), le finestrelle, il Wi-Fi, la luce che passa
///    sul marchio, e tre punti che pulsano al posto dell'anello. Il marchio,
///    il nome e la riga ci sono interi dal primo fotogramma; la riga cambia
///    sfumando sul posto, e l'uscita sfuma invece di aprirsi in un cerchio.
///    Fermo del tutto, prima, sembrava un'app bloccata. E' la stessa scelta
///    del velo della plancia (`ponte/plancia/legacy/caricamento/velo.js`).
///  - **Leggera.** Niente sfocature e niente shader scritti a mano: archi,
///    cerchi, gradienti, e le iniziali sono tracciati misurati una volta
///    sola, di cui a ogni fotogramma si prende un pezzo. Il fondo, il marchio e la sua riflessione stanno
///    ognuno nel suo [RepaintBoundary]: finita l'entrata, il marchio non si
///    ridipinge piu', e a ogni fotogramma si ridisegnano solo i tratti di luce.
///
/// Le schermate che dicono qualcosa di vero — la casa non si trova, la
/// plancia non c'e', la licenza — restano le loro: questa e' solo l'attesa.
///
/// Sul pannello a muro l'attesa e' un'altra, nello stesso posto: il logo
/// dell'accensione fermo e la barra che continua quella dell'animazione
/// d'avvio di Android (`muro/attesa_del_muro.dart`).
library;

import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

import '../muro/attesa_del_muro.dart';
import '../muro/sul_muro.dart';
import '../parole.dart';
import '../vestito/marchio.dart';

/// A che punto e' l'attesa. Non si scrive — l'attesa e' una sola — ma lo
/// sanno le prove, e chi legge lo schermo lo sente.
enum FaseDelCaricamento {
  /// L'app che si apre: le case non sono ancora lette.
  app,

  /// Si cerca dove sta la plancia della casa.
  cerco,

  /// Si accende il servitore che la porta sul telefono.
  accendo,

  /// La pagina c'e' e si sta aprendo, sotto.
  apro,
}

/// Il fondo dell'attesa: lo stesso della schermata d'avvio di Android
/// (`res/values/colors.xml`) e di iOS (`FondoAvvio`), e dello stesso velo
/// della plancia che resta sotto. Chi ne cambia uno cambia gli altri.
const fondoDelCaricamentoChiaro = Color(0xFFE8EDF3);
const fondoDelCaricamentoScuro = Color(0xFF0B1220);

/// Il fondo del caricamento per quella luminosita'.
Color fondoDelCaricamento(Brightness luce) => luce == Brightness.dark
    ? fondoDelCaricamentoScuro
    : fondoDelCaricamentoChiaro;

/* I colori del marchio: il blu della G, l'oro caldo della A e delle onde. */
const _blu = Color(0xFF3B82F6);
const _bluElettrico = Color(0xFF2563EB);
const _oro = Color(0xFFF6B85C);
const _oroChiaro = Color(0xFFFFDDA6);

/* I tempi dello spettacolo, in secondi dall'inizio. Le iniziali stanno
 * tutte prima dell'accensione: al piu' 1,2 secondi prima del marchio. */
const _fondonoDa = 0.88;
const _accensione = 1.2;
const _finestreDa = 1.4;
const _ondeDa = 1.75;
const _respiro = 4.8;

/// Le righe sotto, una dopo l'altra se l'attesa dura: quando cambiano, in
/// secondi dall'inizio.
const _quandoCambiaLaRiga = [0.0, 2.5, 6.0, 12.0];

String _rigaNumero(int quale) => switch (quale) {
  0 => inLingua(it: 'Caricamento…', en: 'Loading…'),
  1 => inLingua(it: 'Mi collego a casa…', en: 'Connecting to your home…'),
  2 => inLingua(it: 'Quasi pronto…', en: 'Almost ready…'),
  _ => inLingua(it: 'Ancora un attimo…', en: 'Just a moment longer…'),
};

int _qualeRiga(double secondi) {
  var quale = 0;
  for (var i = 0; i < _quandoCambiaLaRiga.length; i += 1) {
    if (secondi >= _quandoCambiaLaRiga[i]) quale = i;
  }
  return quale;
}

/// Quale riga si legge a quel tempo.
@visibleForTesting
String rigaDelCaricamento(double secondi) => _rigaNumero(_qualeRiga(secondi));

/// Il tempo dell'attesa, uno per tutte le attese che si danno il cambio.
///
/// Fra una fase e l'altra l'attesa cambia posto nell'albero — da `main.dart`
/// alla plancia, dalla plancia che si cerca alla pagina che si apre — e con
/// lei nasce un widget nuovo. Se ognuno avesse il suo tempo, il marchio
/// rientrerebbe a ogni cambio. Il tempo si conta dal fotogramma in cui
/// l'attesa si e' vista la prima volta, e riparte da zero solo se per un
/// momento di attese non ce n'e' stata nessuna.
abstract final class _Orologio {
  static Duration? _inizio;
  static double ultimo = 0;
  static int _vive = 0;
  static DateTime? _vuotoDa;

  /// Il nome della casa e da quando c'e', per farlo entrare quando arriva.
  static String nome = '';
  static double nomeDa = 0;

  static void entra() {
    if (_vive == 0) {
      final vuoto = _vuotoDa;
      if (vuoto == null ||
          DateTime.now().difference(vuoto) >
              const Duration(milliseconds: 600)) {
        riparti();
      }
    }
    _vive += 1;
  }

  static void esce() {
    _vive -= 1;
    if (_vive == 0) _vuotoDa = DateTime.now();
  }

  static void riparti() {
    _inizio = null;
    ultimo = 0;
    nome = '';
    nomeDa = 0;
  }

  /// I secondi passati, al fotogramma [adesso].
  static double segna(Duration adesso) {
    final inizio = _inizio;
    if (inizio == null || adesso < inizio) {
      _inizio = adesso - Duration(microseconds: (ultimo * 1e6).round());
    }
    ultimo = (adesso - _inizio!).inMicroseconds / 1e6;
    return ultimo;
  }
}

/// Riporta l'attesa all'inizio: per le prove e le fotografie, che fanno
/// nascere tante attese una dopo l'altra nello stesso programma.
@visibleForTesting
void ripartiLAttesa() => _Orologio.riparti();

double _tra(double t, double da, double durata) =>
    ((t - da) / durata).clamp(0.0, 1.0);

double _morbido(double x) => Curves.easeOutCubic.transform(x.clamp(0.0, 1.0));

/// Quanto e' acceso un tratto che va e viene fra [da] e [da] + [durata].
double _gobba(double fase, double da, double durata) {
  final x = (fase - da) / durata;
  if (x <= 0 || x >= 1) return 0;
  return math.sin(math.pi * x);
}

/// Un lampo: sale in fretta e scende piano.
double _lampo(double t, double da, double sale, double scende) {
  if (t < da) return 0;
  if (t < da + sale) return Curves.easeOut.transform((t - da) / sale);
  return 1 - Curves.easeOutCubic.transform(_tra(t, da + sale, scende));
}

/// Quanto si vede il marchio: compare sotto le iniziali che arrivano.
double _marchioAppare(double t) =>
    _morbido(_tra(t, _fondonoDa + 0.16, _accensione - _fondonoDa - 0.16));

/// La scala del marchio: cresce mentre le iniziali gli cadono dentro, poi il
/// rimbalzo dell'accensione.
double _scalaDelMarchio(double t) {
  if (t < _accensione) {
    return 0.72 + 0.2 * _morbido(_tra(t, _fondonoDa, _accensione - _fondonoDa));
  }
  final x = _tra(t, _accensione, 0.9);
  return 0.92 + 0.08 * const ElasticOutCurve(0.42).transform(x);
}

/// Le misure, secondo lo schermo: un telefono in piedi, un telefono
/// sdraiato (basso), un tablet a muro (grande).
class _Misure {
  _Misure(Size schermo) {
    final corto = schermo.shortestSide;
    var s = (corto / 400).clamp(0.85, 1.4);
    /* Un telefono sdraiato e' basso: si stringe, che stia tutto. */
    if (schermo.height < 520) s = math.min(s, schermo.height / 520);
    scala = s;
    larga = schermo.width;
  }

  late final double scala;
  late final double larga;
  double get logo => 112 * scala;
  double get pavimento => logo * 0.06;
  double get riflesso => logo * 0.34;
  double get sottoRiflesso => 6 * scala;
  double get nome => 24 * scala;
  double get filo => 2 * scala;
  double get sottoNome => 22 * scala;
  double get punti => 10 * scala;
  double get sottoPunti => 8 * scala;
  double get riga => 18 * scala;

  /// Quanto e' alta la colonna, per sapere dov'e' il marchio senza misurare.
  double get alta =>
      logo +
      pavimento +
      riflesso +
      sottoRiflesso +
      nome +
      6 * scala +
      filo +
      sottoNome +
      punti +
      sottoPunti +
      riga;

  /// Di quanto il centro del marchio sta sopra il centro della pagina.
  double get marchioSopra => alta / 2 - logo / 2;
}

class CaricamentoDellaPlancia extends StatefulWidget {
  const CaricamentoDellaPlancia({
    super.key,
    this.fase = FaseDelCaricamento.app,
    this.inFondo = 0,
    this.carattere,
    this.nome,
  });

  final FaseDelCaricamento fase;

  /// Quanto resta sotto la pagina, tolto al riquadro (i tasti di Android):
  /// l'attesa sta al centro della pagina, non dello schermo, e in tutte le
  /// fasi nello stesso punto.
  final double inFondo;

  /// Il carattere delle scritte. Di serie Inter, quello dell'app; le prove
  /// che disegnano ne passano uno caricato a mano.
  final String? carattere;

  /// Il nome della casa, quando si sa: entra lettera per lettera.
  final String? nome;

  @override
  State<CaricamentoDellaPlancia> createState() =>
      _CaricamentoDellaPlanciaState();
}

class _CaricamentoDellaPlanciaState extends State<CaricamentoDellaPlancia>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker = createTicker((_) => _segna());
  final ValueNotifier<double> _tempo = ValueNotifier(_Orologio.ultimo);
  bool _calmo = false;

  String get _perche => switch (widget.fase) {
    FaseDelCaricamento.app => inLingua(
      it: 'Apro l\'app…',
      en: 'Opening the app…',
    ),
    FaseDelCaricamento.cerco => inLingua(
      it: 'Cerco la plancia…',
      en: 'Looking for the dashboard…',
    ),
    FaseDelCaricamento.accendo => inLingua(
      it: 'Accendo la plancia…',
      en: 'Starting the dashboard…',
    ),
    FaseDelCaricamento.apro => inLingua(
      it: 'Apro la plancia…',
      en: 'Opening the dashboard…',
    ),
  };

  @override
  void initState() {
    super.initState();
    _Orologio.entra();
    _tempo.value = _Orologio.ultimo;
  }

  /* Il tempo si legge dal fotogramma, che nelle prove e' quello finto: cosi'
   * le fotografie a 0,3 secondi sono davvero a 0,3 secondi. */
  void _segna() {
    final nome = widget.nome?.trim() ?? '';
    final t = _Orologio.segna(SchedulerBinding.instance.currentFrameTimeStamp);
    if (nome != _Orologio.nome) {
      _Orologio.nome = nome;
      _Orologio.nomeDa = t;
    }
    _tempo.value = t;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    /* Sul pannello l'attesa e' un'altra ([AttesaDelMuro]), col suo tempo:
     * qui niente pezzi delle iniziali e niente orologio a ogni fotogramma,
     * che su quel processore sono lavoro tolto alla plancia. */
    if (sulMuro) return;
    final calmo = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    /* I pezzi del marchio per le iniziali: si chiedono una volta sola, e
     * calmi non servono. */
    if (!calmo) _Pezzi.chiedi(context);
    _calmo = calmo;
    /* Calma o no, il tempo scorre: anche calma l'attesa si accende e respira. */
    if (!_ticker.isActive) _ticker.start();
  }

  @override
  void dispose() {
    _ticker.dispose();
    _tempo.dispose();
    _Orologio.esce();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    /* Sul pannello l'attesa e' il seguito dell'animazione d'avvio di
     * Android: lo stesso logo fermo e la stessa barra, che riparte da dove
     * era e si riempie quando la plancia si vede (`muro/attesa_del_muro.dart`).
     * Lo spettacolo qui sotto, sul muro, era un cambio grafico in piu' fra
     * l'accensione e la plancia. */
    if (sulMuro) {
      return Semantics(
        label: _perche,
        liveRegion: true,
        child: ExcludeSemantics(
          child: AttesaDelMuro(uscita: _UscitaInCorso.di(context)),
        ),
      );
    }
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final calmo = _calmo;
    final nome = widget.nome?.trim() ?? '';
    final via = _UscitaInCorso.di(context);
    return Semantics(
      label: _perche,
      liveRegion: true,
      child: ExcludeSemantics(
        child: LayoutBuilder(
          builder: (context, spazio) {
            final pagina = Size(
              spazio.maxWidth,
              math.max(0, spazio.maxHeight - widget.inFondo),
            );
            final m = _Misure(pagina);
            final centro = Offset(
              pagina.width / 2,
              pagina.height / 2 - m.marchioSopra,
            );
            final velo = ColoredBox(
              color: fondoDelCaricamento(
                scuro ? Brightness.dark : Brightness.light,
              ),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  RepaintBoundary(
                    child: CustomPaint(
                      painter: _Fondo(
                        tempo: _tempo,
                        scuro: scuro,
                        calmo: calmo,
                        centro: centro,
                        logo: m.logo,
                        raggio: math.max(pagina.shortestSide * 0.62, 260),
                      ),
                    ),
                  ),
                  Padding(
                    padding: EdgeInsets.only(bottom: widget.inFondo),
                    child: Center(
                      child: _Colonna(
                        tempo: _tempo,
                        via: via,
                        misure: m,
                        scuro: scuro,
                        calmo: calmo,
                        nome: nome,
                        carattere: widget.carattere ?? 'Inter',
                      ),
                    ),
                  ),
                ],
              ),
            );
            /* Calma, l'uscita non apre il cerchio: sfuma
             * ([UscitaDelCaricamento]). */
            if (via == null || calmo) return velo;
            /* L'uscita: un cerchio che si apre dal centro del marchio, col
             * bordo d'oro. */
            return AnimatedBuilder(
              animation: via,
              child: velo,
              builder: (context, velo) {
                final p = via.value;
                final lontano = _piuLontano(centro, spazio.biggest);
                final r = Curves.easeInCubic.transform(p) * (lontano + 8);
                return Stack(
                  fit: StackFit.expand,
                  children: [
                    ClipPath(
                      clipper: _Foro(centro: centro, raggio: r),
                      clipBehavior: p > 0 ? Clip.antiAlias : Clip.none,
                      child: velo,
                    ),
                    if (p > 0 && p < 1)
                      CustomPaint(
                        painter: _BordoDelForo(
                          centro: centro,
                          raggio: r,
                          forza: 1 - Curves.easeIn.transform(p),
                          scala: m.scala,
                        ),
                      ),
                  ],
                );
              },
            );
          },
        ),
      ),
    );
  }
}

double _piuLontano(Offset c, Size s) => [
  c,
  c - Offset(s.width, 0),
  c - Offset(0, s.height),
  c - Offset(s.width, s.height),
].map((d) => d.distance).reduce(math.max);

class _Colonna extends StatelessWidget {
  const _Colonna({
    required this.tempo,
    required this.via,
    required this.misure,
    required this.scuro,
    required this.calmo,
    required this.nome,
    required this.carattere,
  });

  final ValueNotifier<double> tempo;
  final Animation<double>? via;
  final _Misure misure;
  final bool scuro;
  final bool calmo;
  final String nome;
  final String carattere;

  @override
  Widget build(BuildContext context) {
    final m = misure;
    final colNome = scuro ? const Color(0xFFE6ECF5) : const Color(0xFF0F172A);
    final colRiga = scuro ? const Color(0xFF8C9CB5) : const Color(0xFF5B6B82);
    TextStyle stile(
      double misura,
      FontWeight peso,
      Color colore,
      double spazio,
    ) => TextStyle(
      inherit: false,
      fontFamily: carattere,
      fontSize: misura,
      fontWeight: peso,
      letterSpacing: spazio,
      color: colore,
      height: 1.2,
    );

    /* Il marchio, nel suo strato: finita l'entrata non si ridipinge piu'. */
    final marchio = RepaintBoundary(child: Marchio(lato: m.logo));

    /* Le luci sopra il marchio ci sono anche calme: si accendono e si
     * spengono sul posto. */
    final luci = RepaintBoundary(
      child: CustomPaint(
        painter: _Luci(
          tempo: tempo,
          scuro: scuro,
          scala: m.scala,
          calmo: calmo,
        ),
      ),
    );

    final riflesso = RepaintBoundary(child: Marchio(lato: m.logo));

    return ValueListenableBuilder<double>(
      valueListenable: tempo,
      builder: (context, t, _) {
        final esce = via?.value ?? 0;
        /* Calmo, il marchio non cresce, non rimbalza e non si allarga
         * uscendo: sta li', intero, dal primo fotogramma. */
        final scala = calmo
            ? 1.0
            : _scalaDelMarchio(t) * (1 + 0.35 * Curves.easeIn.transform(esce));
        final riflessoQuanto = _morbido(_tra(t, _accensione - 0.1, 0.6));
        final nomeDa = math.max(_Orologio.nomeDa, _accensione + 0.15);
        /* Il filo cresce dal centro; calmo, compare sfumando. */
        final filoArriva = _morbido(_tra(t, nomeDa + 0.25, 0.7));
        final filoQuanto = calmo ? 1.0 : filoArriva;
        final filoSi = calmo ? filoArriva : 1.0;
        final sotto = calmo ? 1.0 : _morbido(_tra(t, _accensione + 0.3, 0.5));
        final appare = calmo ? 1.0 : _marchioAppare(t);
        return Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox.square(
              dimension: m.logo,
              child: Stack(
                clipBehavior: Clip.none,
                fit: StackFit.expand,
                children: [
                  /* Dietro: l'anello di luce e i granelli che passano dietro
                   * al marchio. */
                  if (!calmo)
                    RepaintBoundary(
                      child: CustomPaint(
                        painter: _Orbita(
                          tempo: tempo,
                          scuro: scuro,
                          scala: m.scala,
                          davanti: false,
                        ),
                      ),
                    ),
                  Transform.scale(
                    scale: scala,
                    child: Stack(
                      clipBehavior: Clip.none,
                      fit: StackFit.expand,
                      children: [
                        /* Sotto le iniziali che arrivano compare il marchio. */
                        Opacity(opacity: appare, child: marchio),
                        luci,
                      ],
                    ),
                  ),
                  if (!calmo)
                    RepaintBoundary(
                      child: CustomPaint(
                        painter: _Orbita(
                          tempo: tempo,
                          scuro: scuro,
                          scala: m.scala,
                          davanti: true,
                        ),
                      ),
                    ),
                  /* Davanti a tutto: le iniziali, finche' non si fondono. */
                  if (!calmo && t < _accensione)
                    RepaintBoundary(
                      child: CustomPaint(
                        painter: _Iniziali(
                          tempo: tempo,
                          scuro: scuro,
                          larga: m.larga,
                        ),
                      ),
                    ),
                ],
              ),
            ),
            SizedBox(height: m.pavimento),
            /* La riflessione, sul pavimento lucido: il marchio capovolto, che
             * sfuma. */
            SizedBox(
              height: m.riflesso,
              width: m.logo,
              child: riflessoQuanto <= 0
                  ? null
                  : Opacity(
                      opacity: riflessoQuanto * (scuro ? 0.5 : 0.28),
                      child: ClipRect(
                        child: OverflowBox(
                          alignment: Alignment.topCenter,
                          minHeight: m.logo,
                          maxHeight: m.logo,
                          child: ShaderMask(
                            blendMode: BlendMode.dstIn,
                            shaderCallback: (r) => LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: const [
                                Color(0xCCFFFFFF),
                                Color(0x00FFFFFF),
                              ],
                              stops: [0, m.riflesso / m.logo],
                            ).createShader(r),
                            child: Transform(
                              alignment: Alignment.center,
                              transform: Matrix4.diagonal3Values(
                                scala,
                                -scala,
                                1,
                              ),
                              child: riflesso,
                            ),
                          ),
                        ),
                      ),
                    ),
            ),
            SizedBox(height: m.sottoRiflesso),
            SizedBox(
              height: m.nome,
              child: nome.isEmpty
                  ? null
                  : _NomeLetteraPerLettera(
                      nome: nome.toUpperCase(),
                      t: calmo ? 100 : t,
                      da: nomeDa,
                      stile: stile(
                        16 * m.scala,
                        FontWeight.w800,
                        colNome,
                        16 * m.scala * 0.22,
                      ),
                      scala: m.scala,
                    ),
            ),
            SizedBox(height: 6 * m.scala),
            /* Il filo d'oro sotto il nome: cresce dal centro (calmo,
             * sfuma). */
            SizedBox(
              height: m.filo,
              width: 56 * m.scala,
              child: nome.isEmpty || filoSi <= 0
                  ? null
                  : Opacity(
                      opacity: filoSi,
                      child: Center(
                        child: Container(
                          width: 56 * m.scala * filoQuanto,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(m.filo),
                            gradient: LinearGradient(
                              colors: [
                                _oro.withValues(alpha: 0),
                                _oro,
                                _oro.withValues(alpha: 0),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
            ),
            SizedBox(height: m.sottoNome),
            /* Calmi, tre punti che pulsano al posto dell'anello che gira. */
            SizedBox(
              height: m.punti,
              child: calmo
                  ? _TrePunti(scuro: scuro, misura: m.punti, t: t)
                  : null,
            ),
            SizedBox(height: m.sottoPunti),
            Opacity(
              opacity: sotto,
              child: SizedBox(
                height: m.riga,
                child: _Riga(
                  t: t,
                  calmo: calmo,
                  stile: stile(13 * m.scala, FontWeight.w600, colRiga, 0.1),
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

/// Il nome della casa, una lettera dopo l'altra: ognuna sale di poco e si
/// accende.
class _NomeLetteraPerLettera extends StatelessWidget {
  const _NomeLetteraPerLettera({
    required this.nome,
    required this.t,
    required this.da,
    required this.stile,
    required this.scala,
  });

  final String nome;
  final double t;
  final double da;
  final TextStyle stile;
  final double scala;

  @override
  Widget build(BuildContext context) {
    final lettere = nome.characters.toList();
    /* Un nome lungo non deve metterci un'eternita': il passo si accorcia. */
    final passo = math.min(0.045, 0.6 / math.max(1, lettere.length));
    final tutto = _tra(t, da + (lettere.length - 1) * passo, 0.42) >= 1;
    /* Entrate tutte, e' una scritta sola: si legge e si cerca come tale. */
    if (tutto) {
      return FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(nome, maxLines: 1, style: stile),
      );
    }
    return FittedBox(
      fit: BoxFit.scaleDown,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (var i = 0; i < lettere.length; i += 1)
            Builder(
              builder: (context) {
                final q = Curves.easeOutCubic.transform(
                  _tra(t, da + i * passo, 0.42),
                );
                return Opacity(
                  opacity: q,
                  child: Transform.translate(
                    offset: Offset(0, (1 - q) * 9 * scala),
                    child: Text(lettere[i], style: stile),
                  ),
                );
              },
            ),
        ],
      ),
    );
  }
}

/// La riga sotto: cambia sfumando, la vecchia che sale e se ne va e la
/// nuova che arriva da sotto. Calma, sfuma sul posto.
class _Riga extends StatelessWidget {
  const _Riga({required this.t, required this.calmo, required this.stile});

  final double t;
  final bool calmo;
  final TextStyle stile;

  @override
  Widget build(BuildContext context) {
    final quale = _qualeRiga(t);
    final passa = quale == 0
        ? 1.0
        : _morbido(_tra(t, _quandoCambiaLaRiga[quale], 0.45));
    final sale = calmo ? 0.0 : 6.0;
    Widget riga(int i, double quanto, double su) => Opacity(
      opacity: quanto,
      child: Transform.translate(
        offset: Offset(0, su),
        child: Text(
          _rigaNumero(i),
          maxLines: 1,
          overflow: TextOverflow.fade,
          softWrap: false,
          style: stile,
        ),
      ),
    );
    return Stack(
      alignment: Alignment.center,
      clipBehavior: Clip.none,
      children: [
        if (passa < 1) riga(quale - 1, 1 - passa, -sale * passa),
        riga(quale, passa, sale * (1 - passa)),
      ],
    );
  }
}

/// Il fondo vivo: il colore pieno della schermata d'avvio, e sopra un alone
/// che respira dietro il marchio, raggi lenti che girano, il lampo
/// dell'accensione e il pavimento lucido sotto il marchio. Calmo, l'alone
/// respira solo di luce, i raggi stanno fermi e si schiariscono col respiro,
/// e il lampo non si allarga e non manda l'onda d'urto.
class _Fondo extends CustomPainter {
  _Fondo({
    required this.tempo,
    required this.scuro,
    required this.calmo,
    required this.centro,
    required this.logo,
    required this.raggio,
  }) : super(repaint: tempo);

  final ValueNotifier<double> tempo;
  final bool scuro;
  final bool calmo;
  final Offset centro;
  final double logo;
  final double raggio;

  @override
  void paint(Canvas canvas, Size size) {
    final t = tempo.value;
    final arriva = _morbido(_tra(t, 0.0, 0.7));
    if (arriva <= 0) return;
    final respiro = 0.5 - 0.5 * math.cos(2 * math.pi * t / _respiro);
    final tutto = Offset.zero & size;

    /* La profondita': in alto e in basso un velo appena piu' scuro (di sera)
     * o piu' chiaro (di giorno). */
    canvas.drawRect(
      tutto,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: scuro
              ? [
                  Color.fromRGBO(6, 10, 22, 0.55 * arriva),
                  const Color(0x00060A14),
                  Color.fromRGBO(4, 7, 15, 0.85 * arriva),
                ]
              : [
                  Color.fromRGBO(255, 255, 255, 0.55 * arriva),
                  const Color(0x00FFFFFF),
                  Color.fromRGBO(200, 211, 227, 0.6 * arriva),
                ],
          stops: const [0, 0.45, 1],
        ).createShader(tutto),
    );

    /* L'alone dietro il marchio: blu elettrico di sera, bianco di giorno. */
    final r = raggio * (calmo ? 1.02 : 0.92 + 0.1 * respiro);
    final forza = arriva * (0.75 + 0.25 * respiro);
    canvas.drawCircle(
      centro,
      r,
      Paint()
        ..shader = RadialGradient(
          colors: scuro
              ? [
                  _bluElettrico.withValues(alpha: 0.42 * forza),
                  const Color(0xFF16307A).withValues(alpha: 0.30 * forza),
                  const Color(0x000B1220),
                ]
              : [
                  Color.fromRGBO(255, 255, 255, 0.95 * forza),
                  Color.fromRGBO(248, 251, 255, 0.55 * forza),
                  const Color(0x00F8FBFF),
                ],
          stops: const [0, 0.45, 1],
        ).createShader(Rect.fromCircle(center: centro, radius: r)),
    );

    /* I raggi: sette lame di luce larghe e tenui che girano piano attorno
     * al marchio, accese dal lampo. */
    final raggi =
        _morbido(_tra(t, _accensione, 0.9)) *
        (calmo ? 0.55 + 0.35 * respiro : 1);
    if (raggi > 0) {
      final lunghi = raggio * 1.25;
      final giro = calmo ? 0.0 : t * 0.07;
      final pennello = Paint()
        ..blendMode = scuro ? BlendMode.plus : BlendMode.srcOver
        ..shader = RadialGradient(
          colors: scuro
              ? [
                  _blu.withValues(alpha: 0.16 * raggi),
                  _blu.withValues(alpha: 0.05 * raggi),
                  _blu.withValues(alpha: 0),
                ]
              : [
                  Colors.white.withValues(alpha: 0.85 * raggi),
                  Colors.white.withValues(alpha: 0.3 * raggi),
                  Colors.white.withValues(alpha: 0),
                ],
          stops: const [0.12, 0.5, 1],
        ).createShader(Rect.fromCircle(center: centro, radius: lunghi));
      for (var i = 0; i < 7; i += 1) {
        final a = giro + i * 2 * math.pi / 7 + (i.isEven ? 0 : 0.18);
        final largo = i.isEven ? 0.15 : 0.08;
        final lama = Path()
          ..moveTo(centro.dx, centro.dy)
          ..lineTo(
            centro.dx + lunghi * math.cos(a - largo),
            centro.dy + lunghi * math.sin(a - largo),
          )
          ..lineTo(
            centro.dx + lunghi * math.cos(a + largo),
            centro.dy + lunghi * math.sin(a + largo),
          )
          ..close();
        canvas.drawPath(lama, pennello);
      }
    }

    /* Il pavimento lucido: una pozza di luce schiacciata sotto il marchio. */
    final sotto = centro + Offset(0, logo * 0.53);
    final pozza = _morbido(_tra(t, _accensione - 0.1, 0.7));
    if (pozza > 0) {
      canvas.save();
      canvas.translate(sotto.dx, sotto.dy);
      canvas.scale(1, 0.16);
      final rp = logo * 1.15;
      canvas.drawCircle(
        Offset.zero,
        rp,
        Paint()
          ..shader = RadialGradient(
            colors: scuro
                ? [
                    _blu.withValues(alpha: 0.55 * pozza),
                    _blu.withValues(alpha: 0.12 * pozza),
                    _blu.withValues(alpha: 0),
                  ]
                : [
                    const Color(0xFF0B1A3A).withValues(alpha: 0.20 * pozza),
                    const Color(0xFF0B1A3A).withValues(alpha: 0.05 * pozza),
                    const Color(0x000B1A3A),
                  ],
            stops: const [0, 0.5, 1],
          ).createShader(Rect.fromCircle(center: Offset.zero, radius: rp)),
      );
      canvas.restore();
    }

    /* Il lampo dell'accensione: una luce calda che si allarga dal marchio,
     * e l'onda d'urto d'oro che corre verso i bordi. Calmo, la luce sale piano
     * e resta della sua misura, e l'onda non parte. */
    final lampo = calmo
        ? _lampo(t, _accensione, 0.25, 1.0)
        : _lampo(t, _accensione, 0.08, 0.7);
    if (lampo > 0) {
      final rl = calmo
          ? logo * 1.9
          : logo * (1.0 + 0.9 * _morbido(_tra(t, _accensione, 0.6)));
      canvas.drawCircle(
        centro,
        rl,
        Paint()
          ..blendMode = scuro ? BlendMode.plus : BlendMode.srcOver
          ..shader = RadialGradient(
            colors: [
              _oroChiaro.withValues(alpha: (scuro ? 0.55 : 0.5) * lampo),
              _oro.withValues(alpha: (scuro ? 0.22 : 0.18) * lampo),
              _oro.withValues(alpha: 0),
            ],
            stops: const [0, 0.4, 1],
          ).createShader(Rect.fromCircle(center: centro, radius: rl)),
      );
    }
    if (calmo) return;
    final onda = _tra(t, _accensione, 1.0);
    if (onda > 0 && onda < 1) {
      final ro = logo * (0.62 + 2.6 * Curves.easeOutCubic.transform(onda));
      final f = 1 - onda;
      canvas.drawCircle(
        centro,
        ro,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = logo * 0.05 * f
          ..color = _oro.withValues(alpha: 0.18 * f),
      );
      canvas.drawCircle(
        centro,
        ro,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = math.max(1, logo * 0.012 * f)
          ..color = _oroChiaro.withValues(alpha: 0.85 * f),
      );
    }
  }

  @override
  bool shouldRepaint(_Fondo prima) =>
      prima.scuro != scuro ||
      prima.calmo != calmo ||
      prima.centro != centro ||
      prima.logo != logo ||
      prima.raggio != raggio ||
      prima.tempo != tempo;
}

/// Quello che si accende sopra il marchio: il bagliore dell'accensione, le finestrelle, le onde della casetta e il
/// riflesso che lo attraversa.
///
/// Le misure sono quelle del disegno (`assets/marchio/gda.png`, 384 pixel):
/// il centro delle onde a (264, 138), i due archi a 30 e 48 di raggio, il
/// puntino a (267, 129); le finestrelle centrate a (189, 172), (206, 172),
/// (189, 190), (206, 190), di dodici pixel e mezzo.
class _Luci extends CustomPainter {
  _Luci({
    required this.tempo,
    required this.scuro,
    required this.scala,
    required this.calmo,
  }) : super(repaint: tempo);

  final ValueNotifier<double> tempo;
  final bool scuro;
  final double scala;

  /// Calme, il bagliore sale piano e il terzo arco del Wi-Fi pulsa sul posto
  /// invece di allargarsi.
  final bool calmo;

  @override
  void paint(Canvas canvas, Size size) {
    final t = tempo.value;
    final l = size.shortestSide;
    final forma = RRect.fromRectAndRadius(
      Offset.zero & size,
      Radius.circular(l * 0.22),
    );
    _bagliore(canvas, size, forma, t);
    _finestre(canvas, l, t);
    _onde(canvas, l, t);
    _riflesso(canvas, size, forma, t);
  }

  /// Il marchio che si accende: per un attimo brucia, poi si calma.
  void _bagliore(Canvas canvas, Size size, RRect forma, double t) {
    final f = calmo
        ? _lampo(t, _accensione, 0.2, 0.8)
        : _lampo(t, _accensione, 0.06, 0.55);
    if (f <= 0) return;
    canvas.save();
    canvas.clipRRect(forma);
    final c = size.center(Offset.zero);
    canvas.drawRect(
      Offset.zero & size,
      Paint()
        ..blendMode = BlendMode.plus
        ..shader = RadialGradient(
          colors: [
            _oroChiaro.withValues(alpha: 0.55 * f),
            _blu.withValues(alpha: 0.18 * f),
          ],
        ).createShader(Rect.fromCircle(center: c, radius: size.width * 0.75)),
    );
    canvas.restore();
  }

  /// Le quattro finestrelle: si accendono una alla volta dopo il lampo, e di
  /// nuovo, piano, a ogni respiro.
  void _finestre(Canvas canvas, double l, double t) {
    const dove = [
      Offset(189, 172),
      Offset(206, 172),
      Offset(206, 190),
      Offset(189, 190),
    ];
    final lato = l * 12.5 / 384;
    for (var i = 0; i < dove.length; i += 1) {
      final da = _finestreDa + i * 0.11;
      var f = _lampo(t, da, 0.07, 0.6);
      if (t > da + 1) {
        /* Poi, a ogni respiro, una dopo l'altra, piano. */
        f = 0.55 * _gobba((t - da) % _respiro, 2.4, 0.7);
      }
      if (f <= 0.01) continue;
      final c = dove[i] * (l / 384);
      canvas.drawCircle(
        c,
        lato * 1.6,
        Paint()
          ..blendMode = BlendMode.plus
          ..shader = RadialGradient(
            colors: [
              _oro.withValues(alpha: 0.5 * f),
              _oro.withValues(alpha: 0),
            ],
          ).createShader(Rect.fromCircle(center: c, radius: lato * 1.6)),
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(center: c, width: lato, height: lato),
          Radius.circular(lato * 0.15),
        ),
        Paint()
          ..blendMode = BlendMode.plus
          ..color = _oroChiaro.withValues(alpha: 0.7 * f),
      );
    }
  }

  /// Le onde della casetta: il puntino, il primo arco, il secondo, e un
  /// terzo che va oltre e sfuma. Ogni 1,6 secondi.
  void _onde(Canvas canvas, double l, double t) {
    if (t < _ondeDa) return;
    final arriva = _morbido(_tra(t, _ondeDa, 0.4));
    final fase = ((t - _ondeDa) % 1.6) / 1.6;
    final centro = Offset(l * 264 / 384, l * 138 / 384);
    final spessore = l * 7 / 384;

    void arco(double raggio, double forza, {double sottile = 1}) {
      if (forza <= 0.01) return;
      final r = Rect.fromCircle(center: centro, radius: raggio);
      canvas.drawArc(
        r,
        -math.pi / 2,
        math.pi / 2,
        false,
        Paint()
          ..blendMode = BlendMode.plus
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeWidth = spessore * 2.6 * sottile
          ..color = _oro.withValues(alpha: 0.2 * forza),
      );
      canvas.drawArc(
        r,
        -math.pi / 2,
        math.pi / 2,
        false,
        Paint()
          ..blendMode = BlendMode.plus
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeWidth = spessore * sottile
          ..color = _oroChiaro.withValues(alpha: 0.85 * forza),
      );
    }

    final puntino = _gobba(fase, 0.0, 0.30) * arriva;
    if (puntino > 0.01) {
      final p = Offset(l * 267 / 384, l * 129 / 384);
      canvas.drawCircle(
        p,
        l * 16 / 384,
        Paint()
          ..blendMode = BlendMode.plus
          ..color = _oro.withValues(alpha: 0.25 * puntino),
      );
      canvas.drawCircle(
        p,
        l * 7.5 / 384,
        Paint()
          ..blendMode = BlendMode.plus
          ..color = _oroChiaro.withValues(alpha: 0.8 * puntino),
      );
    }
    arco(l * 30 / 384, _gobba(fase, 0.14, 0.34) * arriva);
    arco(l * 48 / 384, _gobba(fase, 0.28, 0.34) * arriva);
    final via = _tra(fase, 0.42, 0.55);
    if (via > 0 && via < 1) {
      arco(
        l * (66 + (calmo ? 0 : 34 * via)) / 384,
        (1 - via) * math.sin(math.pi * math.min(1, via * 3)) * arriva,
        sottile: 0.85,
      );
    }
  }

  /// Il riflesso che attraversa la superficie lucida, come sulle icone: la
  /// prima volta subito dopo il lampo, poi una volta per respiro.
  void _riflesso(Canvas canvas, Size size, RRect forma, double t) {
    const dura = 0.85;
    const primo = _accensione + 0.35;
    if (t < primo) return;
    final da = primo + ((t - primo) ~/ _respiro) * _respiro;
    final x = _tra(t, da, dura);
    if (x <= 0 || x >= 1) return;
    final dove = Curves.easeInOutSine.transform(x);
    canvas.save();
    canvas.clipRRect(forma);
    final c = -0.7 + 2.4 * dove;
    final rettangolo = Offset.zero & size;
    canvas.drawRect(
      rettangolo,
      Paint()
        ..blendMode = BlendMode.plus
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: const [
            Color(0x00FFFFFF),
            Color(0x00FFFFFF),
            Color(0x52FFFFFF),
            Color(0x00FFFFFF),
            Color(0x00FFFFFF),
          ],
          stops: [
            0,
            (c - 0.14).clamp(0.0, 1.0),
            c.clamp(0.0, 1.0),
            (c + 0.14).clamp(0.0, 1.0),
            1,
          ],
        ).createShader(rettangolo),
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_Luci prima) =>
      prima.tempo != tempo ||
      prima.scuro != scuro ||
      prima.scala != scala ||
      prima.calmo != calmo;
}

/// Un pezzo del marchio per le iniziali: dove sta nel disegno, e il nastro
/// da srotolare.
///
/// I pezzi sono ritagliati dall'icona a 1024 pixel (la stessa immagine di
/// `assets/marchio/gda.png`, piu' grande): i nastri tenuti per luminosita', i
/// pezzi staccati vicino al bordo e il riflesso sul pavimento tolti, il nero
/// del fondo tolto dai bordi mezzi trasparenti. Lungo i tagli i pezzi si
/// sovrappongono di qualche pixel, pieni, cosi' la cucitura non si vede. Il
/// taglio fra i tre segue il disegno: la G a sinistra del palo; la d col palo, il tetto, le finestrelle
/// e il mezzo dell'onda; la A oltre la sua gamba sinistra, col Wi-Fi.
///
/// Le coordinate sono quelle dell'icona a 1024: per questo, rimpiccioliti
/// fino alla misura del marchio, i pezzi gli cadono esattamente sopra.
class _Pezzo {
  _Pezzo(this.asset, this.dove, this.da, List<List<Offset>> nastri)
    : tratti = _misura(nastri) {
    lungo = tratti.fold(0, (somma, tratto) => somma + tratto.length);
  }

  final String asset;

  /// Dove sta il ritaglio nell'icona a 1024.
  final Rect dove;

  /// Quando comincia a srotolarsi.
  final double da;

  final List<ui.PathMetric> tratti;
  late final double lungo;

  static List<ui.PathMetric> _misura(List<List<Offset>> nastri) {
    final tracciato = Path();
    for (final nastro in nastri) {
      tracciato.moveTo(nastro.first.dx, nastro.first.dy);
      for (final punto in nastro.skip(1)) {
        tracciato.lineTo(punto.dx, punto.dy);
      }
    }
    return tracciato.computeMetrics().toList();
  }

  /// Il pezzo di nastro srotolato fino a [quanto] (da 0 a 1), e dove sta la
  /// testa.
  (Path, Offset?) finoA(double quanto) {
    final srotolato = Path();
    var resta = quanto.clamp(0.0, 1.0) * lungo;
    Offset? testa;
    for (final tratto in tratti) {
      if (resta <= 0) break;
      final qui = math.min(resta, tratto.length);
      srotolato.addPath(tratto.extractPath(0, qui), Offset.zero);
      if (qui < tratto.length) {
        testa = tratto.getTangentForOffset(qui)?.position;
      }
      resta -= qui;
    }
    return (srotolato, testa);
  }
}

/// Quanto dura lo srotolarsi di un pezzo.
const _srotolaDura = 0.42;

/// Quanto e' larga la maschera che corre lungo il nastro, nell'icona a 1024:
/// piu' del nastro, che lo prenda tutto con la sua luce attorno.
const _larghezzaDelNastro = 150.0;

/// Dove sta il disegno nell'icona a 1024: largo cosi', attorno a questo
/// centro.
const _disegnoLargo = 846.0;

/// Le iniziali, nell'ordine in cui si srotolano.
@visibleForTesting
const pezziDelleIniziali = [
  'assets/caricamento/iniziale_g.webp',
  'assets/caricamento/iniziale_d.webp',
  'assets/caricamento/iniziale_a.webp',
];

final List<_Pezzo> _pezzi = [
  /* La G: dal colmo del tetto giu' lungo la falda, attorno, fino in fondo;
   * poi il braccio di sopra, poi la sbarra. */
  _Pezzo(pezziDelleIniziali[0], const Rect.fromLTWH(92, 170, 297, 593), 0.08, [
    [
      Offset(380, 205),
      Offset(260, 285),
      Offset(155, 395),
      Offset(115, 500),
      Offset(150, 620),
      Offset(240, 690),
      Offset(370, 720),
    ],
    [Offset(140, 425), Offset(370, 420)],
    [Offset(380, 557), Offset(245, 557)],
  ]),
  /* La d: il palo dall'alto, il tetto fino alla A, il nastro di dentro, le
   * finestrelle, e il mezzo dell'onda. */
  _Pezzo(pezziDelleIniziali[1], const Rect.fromLTWH(371, 165, 332, 597), 0.26, [
    [Offset(415, 315), Offset(415, 752)],
    [Offset(380, 195), Offset(500, 205), Offset(620, 300), Offset(690, 375)],
    [Offset(410, 270), Offset(530, 340), Offset(615, 420), Offset(625, 470)],
    [Offset(485, 455), Offset(570, 525)],
    [Offset(410, 560), Offset(470, 600), Offset(530, 660), Offset(600, 705)],
  ]),
  /* La A: su per la gamba sinistra fino alla punta, il puntino e le onde
   * del Wi-Fi, giu' per la gamba destra, e la coda dell'onda. */
  _Pezzo(pezziDelleIniziali[2], const Rect.fromLTWH(448, 215, 498, 547), 0.44, [
    [Offset(530, 660), Offset(625, 510), Offset(715, 375)],
    [Offset(712, 345), Offset(712, 330)],
    [Offset(705, 285), Offset(770, 305), Offset(792, 365)],
    [Offset(705, 235), Offset(800, 260), Offset(835, 365)],
    [Offset(730, 380), Offset(840, 550), Offset(940, 725)],
    [Offset(560, 680), Offset(670, 620), Offset(780, 590), Offset(880, 660)],
  ]),
];

/// Le immagini dei pezzi, chieste una volta e tenute: sono piccole, e
/// servono ogni volta che l'attesa riparte.
abstract final class _Pezzi {
  static final List<ui.Image?> immagini = List.filled(_pezzi.length, null);
  static final List<ImageStream> _flussi = [];

  static void chiedi(BuildContext context) {
    if (_flussi.isNotEmpty) return;
    final come = createLocalImageConfiguration(context);
    for (var i = 0; i < _pezzi.length; i += 1) {
      final flusso = AssetImage(_pezzi[i].asset).resolve(come);
      flusso.addListener(
        ImageStreamListener(
          (info, _) => immagini[i] = info.image,
          /* Senza il pezzo, l'iniziale non c'e': il marchio arriva lo
           * stesso. */
          onError: (_, _) {},
        ),
      );
      _flussi.add(flusso);
    }
  }
}

/// Le iniziali che si srotolano e poi si incastrano nel marchio.
///
/// Ogni pezzo del marchio compare dentro una maschera larga che corre lungo
/// il suo nastro, con un punto di luce in testa: il nastro sembra srotolarsi.
/// Finito il tracciato, quello che la maschera non ha preso compare piano.
/// Poi tutti e tre si rimpiccioliscono verso il centro fino alla misura del
/// marchio, che intanto compare sotto: all'accensione coincidono, e le
/// iniziali lasciano il posto al marchio vero.
class _Iniziali extends CustomPainter {
  _Iniziali({required this.tempo, required this.scuro, required this.larga})
    : super(repaint: tempo);

  final ValueNotifier<double> tempo;
  final bool scuro;

  /// Quanto e' larga la pagina: il disegno grande non ne passa i quattro
  /// quinti.
  final double larga;

  @override
  void paint(Canvas canvas, Size size) {
    final t = tempo.value;
    if (t >= _accensione) return;
    final l = size.shortestSide;
    final c = size.center(Offset.zero);
    /* Grande al centro, poi alla misura del marchio quando si accende (che
     * in quel momento e' a 0,92: vedi [_scalaDelMarchio]). */
    final grande = math.min(larga * 0.82, l * 2.4) / _disegnoLargo;
    final giusta = 0.92 * l / 1024;
    final dentro = Curves.easeInOutCubic.transform(
      _tra(t, _fondonoDa, _accensione - _fondonoDa),
    );
    final f = grande + (giusta - grande) * dentro;
    final pennello = Paint()..filterQuality = FilterQuality.medium;
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.scale(f);
    canvas.translate(-512, -512);
    if (!scuro) _piastra(canvas, t);
    for (var i = 0; i < _pezzi.length; i += 1) {
      final pezzo = _pezzi[i];
      final immagine = _Pezzi.immagini[i];
      if (immagine == null) continue;
      final srotola = Curves.easeInOutSine.transform(
        _tra(t, pezzo.da, _srotolaDura),
      );
      if (srotola <= 0) continue;
      /* Il resto, quello che la maschera non ha preso: compare piano. */
      final resto = _morbido(_tra(t, pezzo.da + _srotolaDura - 0.05, 0.15));
      final sorgente = Rect.fromLTWH(
        0,
        0,
        immagine.width.toDouble(),
        immagine.height.toDouble(),
      );
      if (resto >= 1) {
        canvas.drawImageRect(immagine, sorgente, pezzo.dove, pennello);
        continue;
      }
      final (srotolato, testa) = pezzo.finoA(srotola);
      /* La maschera, bianca, solo dentro il ritaglio, e un poco piu' in la'
       * del suo orlo (che e' vuoto): fuori l'immagine non la copre, e
       * resterebbe un filo bianco lungo il bordo. */
      canvas.save();
      canvas.clipRect(pezzo.dove.deflate(5));
      canvas.saveLayer(pezzo.dove, Paint());
      canvas.drawPath(
        srotolato,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round
          ..strokeWidth = _larghezzaDelNastro
          ..color = Colors.white,
      );
      if (resto > 0) {
        canvas.drawRect(
          pezzo.dove,
          Paint()..color = Colors.white.withValues(alpha: resto),
        );
      }
      canvas.drawImageRect(
        immagine,
        sorgente,
        pezzo.dove,
        Paint()
          ..filterQuality = FilterQuality.medium
          ..blendMode = BlendMode.srcIn,
      );
      canvas.restore();
      canvas.restore();
      /* Il punto di luce dove il nastro si sta srotolando. */
      if (testa != null) {
        const r = 70.0;
        canvas.drawCircle(
          testa,
          r,
          Paint()
            ..blendMode = scuro ? BlendMode.plus : BlendMode.srcOver
            ..shader = RadialGradient(
              colors: [
                Colors.white.withValues(alpha: 0.95),
                (i == 2 ? _oro : _blu).withValues(alpha: 0.45),
                (i == 2 ? _oro : _blu).withValues(alpha: 0),
              ],
              stops: const [0, 0.3, 1],
            ).createShader(Rect.fromCircle(center: testa, radius: r)),
        );
      }
    }
    canvas.restore();
  }

  /// Di giorno, sotto le iniziali, il quadrato blu notte del marchio.
  ///
  /// I pezzi sono ritagliati da un disegno su fondo nero: i loro bordi, le
  /// ombre fra un nastro e l'altro, la luce attorno alle finestrelle e al
  /// Wi-Fi sono fatti per quel fondo, e sul bianco sembrerebbero sporco. Cosi'
  /// stanno sul loro: un quadrato coi colori del marchio — il blu notte
  /// dentro, l'orlo blu a sinistra e arancio a destra — nelle stesse
  /// coordinate, che si rimpicciolisce con le iniziali e alla fine lascia il
  /// posto al marchio vero.
  void _piastra(Canvas canvas, double t) {
    final c =
        _morbido(_tra(t, 0.0, 0.3)) * (1 - _tra(t, _accensione - 0.04, 0.04));
    if (c <= 0) return;
    final s = 0.94 + 0.06 * _morbido(_tra(t, 0.0, 0.4));
    canvas.save();
    canvas.translate(512, 512);
    canvas.scale(s);
    canvas.translate(-512, -512);
    const quadrato = Rect.fromLTWH(0, 0, 1024, 1024);
    final forma = RRect.fromRectAndRadius(quadrato, const Radius.circular(225));
    canvas.drawRRect(
      forma,
      Paint()
        ..shader = LinearGradient(
          colors: [
            Color.fromRGBO(0, 6, 38, c),
            Color.fromRGBO(6, 10, 26, c),
            Color.fromRGBO(20, 10, 12, c),
          ],
        ).createShader(quadrato),
    );
    canvas.save();
    canvas.clipRRect(forma);
    final orlo = LinearGradient(
      colors: [
        Color.fromRGBO(1, 110, 240, c),
        Color.fromRGBO(60, 90, 170, c),
        Color.fromRGBO(225, 125, 40, c),
      ],
    ).createShader(quadrato);
    /* L'orlo luminoso, e la sua luce che entra, sfumando: passate sempre
     * piu' strette e piu' forti. */
    for (final (largo, alfa) in const [
      (80.0, 0.06),
      (52.0, 0.08),
      (34.0, 0.14),
      (22.0, 1.0),
    ]) {
      canvas.drawRRect(
        forma,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = largo
          ..shader = orlo
          ..color = Colors.white.withValues(alpha: alfa),
      );
    }
    canvas.restore();
    canvas.restore();
  }

  @override
  bool shouldRepaint(_Iniziali prima) =>
      prima.tempo != tempo || prima.scuro != scuro || prima.larga != larga;
}

/// Un granello di luce in orbita: sempre lo stesso, da un seme.
class _Granello {
  _Granello(math.Random caso)
    : raggio = 0.78 + caso.nextDouble() * 0.6,
      velocita = 0.28 + caso.nextDouble() * 0.35,
      fase = caso.nextDouble() * 2 * math.pi,
      brilla = caso.nextDouble() * 2 * math.pi,
      grande = 1.1 + caso.nextDouble() * 1.7,
      sale = (caso.nextDouble() - 0.5) * 0.25;

  final double raggio;
  final double velocita;
  final double fase;
  final double brilla;
  final double grande;
  final double sale;
}

final List<_Granello> _granelli = () {
  final caso = math.Random(7);
  return [for (var i = 0; i < 22; i += 1) _Granello(caso)];
}();

/// L'orbita attorno al marchio: l'anello di luce che gira al posto della
/// rotella, e i granelli d'oro usciti dal lampo. Si disegna due volte, dietro
/// e davanti al marchio: la meta' di sopra dell'orbita passa dietro, quella
/// di sotto davanti.
class _Orbita extends CustomPainter {
  _Orbita({
    required this.tempo,
    required this.scuro,
    required this.scala,
    required this.davanti,
  }) : super(repaint: tempo);

  final ValueNotifier<double> tempo;
  final bool scuro;
  final double scala;
  final bool davanti;

  @override
  void paint(Canvas canvas, Size size) {
    final t = tempo.value;
    final l = size.shortestSide;
    final c = size.center(Offset.zero);
    if (!davanti) _anello(canvas, c, l, t);
    _iGranelli(canvas, c, l, t);
  }

  void _anello(Canvas canvas, Offset c, double l, double t) {
    final quanto = _morbido(_tra(t, _accensione + 0.2, 0.6));
    if (quanto <= 0) return;
    final r = l * (0.80 + 0.06 * (1 - quanto));
    final spessore = 2.2 * scala;
    canvas.drawCircle(
      c,
      r,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = spessore
        ..color = (scuro ? Colors.white : const Color(0xFF0B1A3A)).withValues(
          alpha: 0.08 * quanto,
        ),
    );
    final giro = (t / 1.5) % 1.0;
    const lungo = math.pi * 0.9;
    final cerchio = Rect.fromCircle(center: c, radius: r);
    final inizio = 2 * math.pi * giro - math.pi / 2;
    canvas.drawArc(
      cerchio,
      inizio,
      lungo,
      false,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = spessore
        ..shader = SweepGradient(
          transform: GradientRotation(inizio),
          endAngle: lungo,
          colors: [
            _blu.withValues(alpha: 0),
            _blu.withValues(alpha: quanto),
            _oro.withValues(alpha: quanto),
          ],
          stops: const [0, 0.6, 1],
        ).createShader(cerchio),
    );
    /* La testa: una scintilla. */
    final a = inizio + lungo;
    final testa = c + Offset(math.cos(a), math.sin(a)) * r;
    final rt = 7 * scala;
    canvas.drawCircle(
      testa,
      rt,
      Paint()
        ..blendMode = scuro ? BlendMode.plus : BlendMode.srcOver
        ..shader = RadialGradient(
          colors: [
            _oroChiaro.withValues(alpha: 0.95 * quanto),
            _oro.withValues(alpha: 0.3 * quanto),
            _oro.withValues(alpha: 0),
          ],
        ).createShader(Rect.fromCircle(center: testa, radius: rt)),
    );
  }

  void _iGranelli(Canvas canvas, Offset c, double l, double t) {
    if (t < _accensione) return;
    /* Escono dal lampo: dal centro fino alla loro orbita. */
    final escono = Curves.easeOutCubic.transform(_tra(t, _accensione, 0.9));
    final appaiono = _tra(t, _accensione, 0.15);
    const inclinata = -0.22;
    final ci = math.cos(inclinata), si = math.sin(inclinata);
    for (final g in _granelli) {
      final a = g.fase + t * g.velocita;
      final sotto = math.sin(a) > 0;
      if (sotto != davanti) continue;
      final r = l * g.raggio * (0.25 + 0.75 * escono);
      final x = r * math.cos(a);
      final y = r * 0.36 * math.sin(a) + l * g.sale;
      final p = c + Offset(x * ci - y * si, x * si + y * ci);
      final luce = 0.55 + 0.45 * math.sin(t * 2.6 + g.brilla);
      /* Dietro sono piu' piccoli e piu' spenti: la profondita'. */
      final vicino = 0.7 + 0.3 * math.sin(a);
      final rg = g.grande * scala * (0.75 + 0.35 * vicino) * (scuro ? 1 : 1.15);
      final alfa = appaiono * luce * (0.45 + 0.55 * vicino);
      canvas.drawCircle(
        p,
        rg * 2.3,
        Paint()
          ..blendMode = scuro ? BlendMode.plus : BlendMode.srcOver
          ..color = _oro.withValues(alpha: (scuro ? 0.12 : 0.07) * alfa),
      );
      canvas.drawCircle(
        p,
        rg,
        Paint()
          ..blendMode = scuro ? BlendMode.plus : BlendMode.srcOver
          ..color = (scuro ? _oroChiaro : const Color(0xFFE09A35)).withValues(
            alpha: 0.9 * alfa,
          ),
      );
    }
  }

  @override
  bool shouldRepaint(_Orbita prima) =>
      prima.tempo != tempo ||
      prima.scuro != scuro ||
      prima.scala != scala ||
      prima.davanti != davanti;
}

/// Calmi, al posto dell'anello che gira: tre punti, blu, argento e oro, che
/// pulsano uno dopo l'altro sul posto — solo di luce, senza crescere. Gli
/// stessi tempi del velo della plancia (`gvPulsa`: 1,2 secondi, due decimi
/// fra un punto e l'altro).
class _TrePunti extends StatelessWidget {
  const _TrePunti({required this.scuro, required this.misura, required this.t});

  final bool scuro;
  final double misura;
  final double t;

  /// Quanto e' acceso il punto [i] al tempo [t]: fra 0,3 e 1.
  static double accesoDi(int i, double t) {
    final x = t - 0.2 * i;
    if (x <= 0) return 0.3;
    return 0.3 + 0.7 * (0.5 - 0.5 * math.cos(2 * math.pi * x / 1.2));
  }

  @override
  Widget build(BuildContext context) {
    final d = misura * 0.7;
    var quale = 0;
    Widget punto(Color c) => Opacity(
      opacity: accesoDi(quale++, t),
      child: Container(
        width: d,
        height: d,
        margin: EdgeInsets.symmetric(horizontal: d * 0.45),
        decoration: BoxDecoration(color: c, shape: BoxShape.circle),
      ),
    );
    return FittedBox(
      fit: BoxFit.scaleDown,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          punto(_blu),
          punto(scuro ? const Color(0xFFB8C4D6) : const Color(0xFF94A3B8)),
          punto(_oro),
        ],
      ),
    );
  }
}

/// Il foro che si apre nell'attesa quando se ne va.
class _Foro extends CustomClipper<Path> {
  const _Foro({required this.centro, required this.raggio});

  final Offset centro;
  final double raggio;

  @override
  Path getClip(Size size) => Path()
    ..fillType = PathFillType.evenOdd
    ..addRect(Offset.zero & size)
    ..addOval(Rect.fromCircle(center: centro, radius: raggio));

  @override
  bool shouldReclip(_Foro prima) =>
      prima.centro != centro || prima.raggio != raggio;
}

/// Il bordo d'oro del foro.
class _BordoDelForo extends CustomPainter {
  const _BordoDelForo({
    required this.centro,
    required this.raggio,
    required this.forza,
    required this.scala,
  });

  final Offset centro;
  final double raggio;
  final double forza;
  final double scala;

  @override
  void paint(Canvas canvas, Size size) {
    if (raggio <= 0) return;
    canvas.drawCircle(
      centro,
      raggio,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 14 * scala
        ..color = _oro.withValues(alpha: 0.18 * forza),
    );
    canvas.drawCircle(
      centro,
      raggio,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5 * scala
        ..color = _oroChiaro.withValues(alpha: 0.95 * forza),
    );
  }

  @override
  bool shouldRepaint(_BordoDelForo prima) =>
      prima.centro != centro ||
      prima.raggio != raggio ||
      prima.forza != forza ||
      prima.scala != scala;
}

/// L'uscita in corso, per l'attesa che sta sotto: da 0 (c'e') a 1 (andata).
class _UscitaInCorso extends InheritedWidget {
  const _UscitaInCorso({required this.via, required super.child});

  final Animation<double> via;

  static Animation<double>? di(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_UscitaInCorso>()?.via;

  @override
  bool updateShouldNotify(_UscitaInCorso prima) => prima.via != via;
}

/// L'attesa che se ne va: quando [su] diventa falso si apre in un cerchio
/// dal centro del marchio e rivela la schermata sotto, in poco piu' di mezzo
/// secondo — e da subito lascia passare i tocchi, perche' la schermata sotto
/// e' gia' li', intera. L'attesa non trattiene niente: l'uscita e' sopra una
/// schermata che funziona gia'.
///
/// Se torna [su] (una pagina che si ricarica) c'e' subito, senza entrare.
/// Con «riduci animazioni» niente cerchio: sfuma in [quantoSfuma], come il
/// velo della plancia.
class UscitaDelCaricamento extends StatefulWidget {
  const UscitaDelCaricamento({
    super.key,
    required this.su,
    required this.child,
  });

  final bool su;
  final Widget child;

  /// Quanto dura l'uscita.
  static const quantoDura = Duration(milliseconds: 560);

  /// Quanto dura l'uscita calma, che sfuma soltanto.
  static const quantoSfuma = Duration(milliseconds: 260);

  /// Quanto dura l'uscita sul pannello a muro: nella prima meta' la barra
  /// si riempie ([AttesaDelMuro]), nell'ultimo 40% la schermata svanisce.
  /// Niente cerchio che si apre: sul muro e' una barra sola, che finisce.
  static const quantoDuraSulMuro = Duration(milliseconds: 700);

  @override
  State<UscitaDelCaricamento> createState() => _UscitaDelCaricamentoState();
}

class _UscitaDelCaricamentoState extends State<UscitaDelCaricamento>
    with SingleTickerProviderStateMixin {
  /* 0 l'attesa c'e', 1 e' andata. */
  /* `preserve`: con le animazioni spente dal sistema Flutter accorcerebbe
   * da se' ogni animazione a un ventesimo, e lo sfumare calmo diventerebbe
   * uno scatto. La scelta di cosa fare calmi la fa questa pagina. */
  late final AnimationController _via = AnimationController(
    vsync: this,
    duration: UscitaDelCaricamento.quantoDura,
    value: widget.su ? 0 : 1,
    animationBehavior: AnimationBehavior.preserve,
  )..addStatusListener((_) => setState(() {}));

  /* Alla fine l'ultimo pezzo sfuma: il bordo d'oro non resta tagliato. Sul
   * muro sfuma dopo che la barra si e' riempita. */
  late final Animation<double> _quanto = ReverseAnimation(
    CurvedAnimation(
      parent: _via,
      curve: sulMuro ? const Interval(0.6, 1) : const Interval(0.7, 1),
    ),
  );

  /* Calma, sfuma tutta, dall'inizio alla fine. */
  late final Animation<double> _sfuma = ReverseAnimation(
    CurvedAnimation(parent: _via, curve: Curves.easeOut),
  );
  bool _calma = false;

  @override
  void didUpdateWidget(UscitaDelCaricamento prima) {
    super.didUpdateWidget(prima);
    if (prima.su == widget.su) return;
    if (widget.su) {
      _via.value = 0;
      return;
    }
    _calma = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    _via.animateTo(
      1,
      duration: _calma
          ? UscitaDelCaricamento.quantoSfuma
          : sulMuro
          ? UscitaDelCaricamento.quantoDuraSulMuro
          : UscitaDelCaricamento.quantoDura,
    );
  }

  @override
  void dispose() {
    _via.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.su && _via.isCompleted) return const SizedBox.shrink();
    return IgnorePointer(
      ignoring: !widget.su,
      child: FadeTransition(
        opacity: _calma ? _sfuma : _quanto,
        child: _UscitaInCorso(via: _via, child: widget.child),
      ),
    );
  }
}
