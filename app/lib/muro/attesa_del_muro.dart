/// L'attesa sul pannello a muro: il logo dell'accensione, fermo, e la barra.
///
/// E' il seguito dell'animazione d'avvio di Android, e deve sembrare la
/// stessa schermata: lo stesso logo negli stessi pixel (l'immagine la fa lo
/// stesso programma, `make_bootanimation.py --app`), la stessa barra nello
/// stesso punto e con le stesse misure, lo stesso luccichio della parte che
/// gira quando Android ci mette tanto. Cambia solo che qui la barra sa a che
/// punto e' la plancia ([BarraDellAvvio]), e quando la plancia si vede si
/// riempie e la schermata svanisce.
///
/// Prende il posto dell'attesa dell'app (`schermate/caricamento.dart`) solo
/// sul pannello: niente iniziali che si srotolano, niente lampo, niente
/// granelli. Sul muro i cambi grafici all'accensione erano gia' troppi —
/// logo, animazione, schermata di GdAHome OS, attesa, plancia — e ognuno
/// sembrava un intoppo.
///
/// ## Dove si mette
///
/// Il disegno e' fatto per lo schermo, non per il riquadro dell'attesa: il
/// centro del logo e' il centro della finestra, come nell'animazione, anche
/// se l'attesa sta in un riquadro piu' piccolo. Sul pannello per cui e'
/// fatto ([DisegnoDellAvvio]) combacia al pixel; su un altro schermo si
/// ingrandisce col lato corto.
library;

import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import 'barra_d_avvio.dart';

/// Il fondo: lo stesso dell'animazione d'avvio, della schermata d'avvio di
/// Android (`res/values/colors.xml`, `fondo_scuro`) e dell'attesa scura.
const fondoDelMuro = Color(0xFF0B1220);

const _oro = Color(0xFFF6B85C);
const _oroChiaro = Color(0xFFFFDDA6);

/// La traccia: l'oro al 20% sul fondo.
const _traccia = 0.2;

/// Il luccichio passa sulla parte piena in 2,4 secondi, poi 0,8 fermo: come
/// la parte che gira dell'animazione (12 fotogrammi che passano e 4 fermi, a
/// 5 al secondo). Largo il 24% della barra.
const _passata = 2.4;
const _giro = 3.2;
const _mezzaLuce = 0.12;

/// In quanto la barra che si vede insegue quella vera, in secondi: un passo
/// che la spinge avanti la fa scorrere, non saltare.
const _inseguimento = 0.3;

/// Che parte dell'uscita serve a riempire la barra: il resto e' la
/// schermata che svanisce (`UscitaDelCaricamento`, sul muro).
const _riempieInUscita = 0.5;

class AttesaDelMuro extends StatefulWidget {
  const AttesaDelMuro({super.key, this.uscita});

  /// L'uscita, da 0 (c'e') a 1 (andata): la barra si riempie, poi chi sta
  /// sopra la fa svanire.
  final Animation<double>? uscita;

  @override
  State<AttesaDelMuro> createState() => _AttesaDelMuroState();
}

class _AttesaDelMuroState extends State<AttesaDelMuro>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker = createTicker(_segna);
  final _quadro = QuadroDelMuro();
  Duration _prima = Duration.zero;

  /* Quanto era piena quando e' cominciata l'uscita. */
  double? _daDove;
  bool _calma = false;

  @override
  void initState() {
    super.initState();
    /* Un'attesa nuova dopo che la plancia si era vista (la pagina che si
     * ricarica): la barra riparte dal 10%, non resta piena. */
    if (BarraDellAvvio.finita) BarraDellAvvio.ricomincia();
    _quadro.piena = BarraDellAvvio.mostrato ?? BarraDellAvvio.valore;
    _ticker.start();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _calma = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
  }

  @override
  void dispose() {
    _ticker.dispose();
    _quadro.dispose();
    super.dispose();
  }

  void _segna(Duration adesso) {
    final dt = (adesso - _prima).inMicroseconds / 1e6;
    _prima = adesso;
    final via = widget.uscita?.value ?? 0;
    double piena;
    if (via > 0) {
      /* La plancia si vede: da dov'era al pieno, poi si svanisce. */
      final da = _daDove ??= BarraDellAvvio.mostrato ?? BarraDellAvvio.valore;
      BarraDellAvvio.finisci();
      final k = Curves.easeOutCubic.transform(
        (via / _riempieInUscita).clamp(0.0, 1.0),
      );
      piena = ui.lerpDouble(da, 1, k)!;
    } else {
      /* L'attesa e' tornata su a meta' uscita: si riparte. */
      if (_daDove != null) {
        _daDove = null;
        BarraDellAvvio.ricomincia();
      }
      final obiettivo = BarraDellAvvio.valore;
      final prima = BarraDellAvvio.mostrato;
      piena = prima == null
          ? obiettivo
          : math.max(
              prima,
              prima + (obiettivo - prima) * (1 - math.exp(-dt / _inseguimento)),
            );
    }
    BarraDellAvvio.mostrato = piena;
    /* Con «riduci animazioni» niente luccichio che scorre: la barra cresce
     * lo stesso, che e' quello che dice. */
    final giro = BarraDellAvvio.secondi % _giro;
    _quadro.cambia(
      piena: piena,
      luce: _calma || giro >= _passata ? null : giro / _passata,
    );
  }

  @override
  Widget build(BuildContext context) {
    final vista = View.of(context);
    final disegno = DisegnoDellAvvio.per(vista.physicalSize);
    final immagine = ImmaginiDellAvvio.di(disegno);
    if (immagine == null) {
      /* Di solito e' gia' pronta (`main_muro.dart`); se no, appena c'e'. */
      ImmaginiDellAvvio.prepara(disegno).then((pronta) {
        if (mounted && pronta != null) setState(() {});
      });
    }
    return ColoredBox(
      color: fondoDelMuro,
      child: RepaintBoundary(
        child: DisegnoDelMuro(
          quadro: _quadro,
          disegno: disegno,
          immagine: immagine,
          fisico: vista.physicalSize,
          densita: vista.devicePixelRatio,
        ),
      ),
    );
  }
}

/// Quello che cambia a ogni fotogramma: quanto e' piena e dove sta la luce.
class QuadroDelMuro extends ChangeNotifier {
  QuadroDelMuro({this.piena = 0, this.luce});

  /// Quanto e' piena la barra (0..1).
  double piena;

  /// Dove sta il luccichio nella sua passata (0..1), o `null` se non passa.
  double? luce;

  void cambia({required double piena, required double? luce}) {
    if (piena == this.piena && luce == this.luce) return;
    this.piena = piena;
    this.luce = luce;
    notifyListeners();
  }
}

/// Il logo e la barra, messi rispetto alla finestra e non al riquadro.
///
/// Per le prove e le fotografie si puo' usare da solo, con un [quadro]
/// fermo.
class DisegnoDelMuro extends LeafRenderObjectWidget {
  const DisegnoDelMuro({
    super.key,
    required this.quadro,
    required this.disegno,
    required this.immagine,
    required this.fisico,
    required this.densita,
  });

  final QuadroDelMuro quadro;
  final DisegnoDellAvvio disegno;
  final ui.Image? immagine;

  /// La finestra, in pixel veri, e quanti pixel veri per punto.
  final Size fisico;
  final double densita;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderDelMuro(quadro, disegno, immagine, fisico, densita);

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) {
    (renderObject as _RenderDelMuro)
      ..quadro = quadro
      ..disegno = disegno
      ..immagine = immagine
      ..fisico = fisico
      ..densita = densita;
  }
}

class _RenderDelMuro extends RenderBox {
  _RenderDelMuro(
    this._quadro,
    this._disegno,
    this._immagine,
    this._fisico,
    this._densita,
  );

  QuadroDelMuro _quadro;
  set quadro(QuadroDelMuro valore) {
    if (identical(valore, _quadro)) return;
    if (attached) _quadro.removeListener(markNeedsPaint);
    _quadro = valore;
    if (attached) _quadro.addListener(markNeedsPaint);
    markNeedsPaint();
  }

  DisegnoDellAvvio _disegno;
  set disegno(DisegnoDellAvvio valore) {
    if (identical(valore, _disegno)) return;
    _disegno = valore;
    markNeedsPaint();
  }

  ui.Image? _immagine;
  set immagine(ui.Image? valore) {
    if (identical(valore, _immagine)) return;
    _immagine = valore;
    markNeedsPaint();
  }

  Size _fisico;
  set fisico(Size valore) {
    if (valore == _fisico) return;
    _fisico = valore;
    markNeedsPaint();
  }

  double _densita;
  set densita(double valore) {
    if (valore == _densita) return;
    _densita = valore;
    markNeedsPaint();
  }

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _quadro.addListener(markNeedsPaint);
  }

  @override
  void detach() {
    _quadro.removeListener(markNeedsPaint);
    super.detach();
  }

  @override
  bool get sizedByParent => true;

  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.biggest;

  @override
  void paint(PaintingContext context, Offset offset) {
    final canvas = context.canvas;
    final disegno = _disegno;
    final punti = _densita <= 0 ? 1.0 : _densita;
    final k = disegno.scalaPer(_fisico);
    /* Il centro della finestra, qui: il disegno ha il centro li', come
     * l'animazione d'avvio ha il centro al centro dello schermo. */
    final centro =
        offset +
        Offset(_fisico.width / punti / 2, _fisico.height / punti / 2) -
        localToGlobal(Offset.zero);
    final suo = disegno.schermo.center(Offset.zero);
    Rect qui(Rect r) => Rect.fromLTRB(
      centro.dx + (r.left - suo.dx) * k / punti,
      centro.dy + (r.top - suo.dy) * k / punti,
      centro.dx + (r.right - suo.dx) * k / punti,
      centro.dy + (r.bottom - suo.dy) * k / punti,
    );

    final immagine = _immagine;
    if (immagine != null) {
      canvas.drawImageRect(
        immagine,
        Rect.fromLTWH(
          0,
          0,
          immagine.width.toDouble(),
          immagine.height.toDouble(),
        ),
        qui(disegno.riquadro),
        /* Sul suo pannello un pixel e' un pixel: niente filtro, che
         * sfumerebbe il logo rispetto all'animazione. */
        Paint()
          ..filterQuality = k == 1 ? FilterQuality.none : FilterQuality.medium,
      );
    }

    disegnaLaBarra(canvas, qui(disegno.barra), _quadro.piena, _quadro.luce);
  }
}

/// La barra in [barra]: la traccia, e sopra la parte piena a [piena]
/// (0..1), con le punte tonde anche lei e mai piu' corta di quanto e' alta.
/// Con [luce] (0..1) il luccichio a quel punto della sua passata.
///
/// Come `disegna_barra` di `make_bootanimation.py`: stessa traccia, stessa
/// parte piena, stessa luce (una gobba a coseno rialzato, oro chiaro al
/// centro), che entra da sinistra fuori dalla parte piena ed esce a destra.
@visibleForTesting
void disegnaLaBarra(Canvas canvas, Rect barra, double piena, double? luce) {
  final raggio = Radius.circular(barra.height / 2);
  canvas.drawRRect(
    RRect.fromRectAndRadius(barra, raggio),
    Paint()..color = _oro.withValues(alpha: _traccia),
  );
  final larga = math.max(barra.height, piena.clamp(0.0, 1.0) * barra.width);
  final pezzo = Rect.fromLTWH(barra.left, barra.top, larga, barra.height);
  final pennello = Paint()..color = _oro;
  if (luce != null) {
    final mezza = barra.width * _mezzaLuce;
    final dove = barra.left - mezza + luce * (larga + 2 * mezza);
    const passi = 16;
    pennello.shader = ui.Gradient.linear(
      Offset(dove - mezza, 0),
      Offset(dove + mezza, 0),
      [
        for (var i = 0; i <= passi; i += 1)
          Color.lerp(
            _oro,
            _oroChiaro,
            0.5 * (1 + math.cos(math.pi * (2 * i / passi - 1).abs())),
          )!,
      ],
      [for (var i = 0; i <= passi; i += 1) i / passi],
    );
  }
  canvas.drawRRect(RRect.fromRectAndRadius(pezzo, raggio), pennello);
}
