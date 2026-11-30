/// La barra dell'accensione del pannello: a che punto e', dal primo secondo
/// alla plancia.
///
/// «Metti qualcosa che quando si riavvia fa capire quando si e' riavviato.»
/// Sul pannello a muro, sotto il logo dell'accensione, c'e' una barra sola
/// che cresce dall'accensione fino a quando la plancia si vede. A disegnarla
/// sono due programmi, uno dopo l'altro, e deve sembrare la stessa:
///
///  1. **L'animazione d'avvio di Android** (GdAHome OS,
///     `gdahome-nspanel/os/make_bootanimation.py`), da ~5 s a ~22 s
///     dall'accensione: il logo fermo e la barra che cresce coi secondi.
///  2. **Quest'app**, da quando Android e' pronto alla plancia: prima la sua
///     schermata d'avvio di Android (`res/drawable-*-nodpi/avvio_muro.png`,
///     il disegno con la barra dove l'animazione si e' fermata), poi
///     l'attesa ([AttesaDelMuro]) con la barra che riparte da dove era.
///
/// La curva e' la stessa nei due posti, in secondi dall'accensione del
/// pannello ([avanzamentoDellAccensione]): a 5 s il 18%, a 22 s (Android
/// pronto) il 57%, a 47 s (la plancia, sul 120) il 79%. Qui pero' sappiamo
/// di piu' dei secondi: i passi veri dell'avvio — il servitore della plancia
/// pronto, la pagina che comincia, la pagina caricata ([PassoDellAvvio]) —
/// spingono la barra avanti, e al 100% ci si arriva solo quando la plancia
/// si vede. Mai indietro.
///
/// I secondi dall'accensione li dice Android (`SystemClock.elapsedRealtime`,
/// dal canale `gdahome/pannello`). Se non li dice — l'app non e' su un
/// pannello — o l'app e' ripartita molto dopo l'accensione (un
/// aggiornamento, una caduta), la barra parte dal 10% e va avanti coi passi.
library;

import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Quanto e' piena la barra a [secondi] dall'accensione del pannello: da 0
/// verso il 90%, mai oltre. Il resto lo fanno i passi e la plancia.
///
/// La stessa di `make_bootanimation.py` (`avanzamento`): chi ne cambia una
/// cambia l'altra, o tra l'animazione e l'app la barra salta.
double avanzamentoDellAccensione(double secondi) =>
    0.9 * (1 - math.exp(-secondi / 22));

/// Oltre questi secondi dall'accensione l'app non e' ripartita con il
/// pannello: la barra non continua quella dell'animazione, parte da
/// [partenzaSenzaAccensione].
const oltreLAccensione = 120.0;

/// Da dove parte la barra quando non continua l'animazione d'avvio.
const partenzaSenzaAccensione = 0.10;

/// Fin dove arriva la barra prima che la plancia si veda: un pezzo resta
/// sempre per la fine, se no sembrerebbe ferma al 100%.
const massimoPrimaDellaPlancia = 0.97;

/// I passi veri dell'avvio, quelli che il registro di Android chiama «il
/// servitore è pronto», «la pagina comincia», «la pagina è caricata».
///
/// Ognuno fa in un colpo una parte della strada che resta ([spinta]):
/// all'avvio del 120 portano la barra da ~67% a ~86% prima che la plancia si
/// veda. Ripartendo dal 10%, sono loro a farla andare avanti.
enum PassoDellAvvio {
  servitorePronto(0.10),
  paginaComincia(0.10),
  paginaCaricata(0.25);

  const PassoDellAvvio(this.spinta);

  /// La parte della strada che resta che il passo fa fare.
  final double spinta;
}

/// L'avanzamento di un avvio: i secondi, i passi, la fine. Non sa che ora
/// e': gli si dice quanti secondi sono passati da quando si conta.
class AvanzamentoDellAvvio {
  /// [accesoDa]: i secondi dall'accensione del pannello quando si e'
  /// cominciato a contare. Senza, o troppi ([oltreLAccensione]), si parte
  /// dal 10%.
  AvanzamentoDellAvvio({double? accesoDa})
    : accesoDa =
          accesoDa != null && accesoDa >= 0 && accesoDa <= oltreLAccensione
          ? accesoDa
          : null;

  /// I secondi dall'accensione all'inizio, se la barra continua quella
  /// dell'animazione d'avvio; `null` se parte da sola dal 10%.
  final double? accesoDa;

  final _fatti = <PassoDellAvvio>{};
  double _ultimo = 0;
  bool _finito = false;

  /// Se la plancia si e' vista: la barra e' piena.
  bool get finito => _finito;

  /// Dove porta il tempo da solo, dopo [trascorsi] secondi.
  double _colTempo(double trascorsi) {
    final acceso = accesoDa;
    if (acceso != null) return avanzamentoDellAccensione(acceso + trascorsi);
    /* Ripartendo dopo, la stessa curva ma dal 10%: va avanti piano anche
     * fra un passo e l'altro, e non sembra ferma. */
    return partenzaSenzaAccensione +
        (0.9 - partenzaSenzaAccensione) * (1 - math.exp(-trascorsi / 22));
  }

  /// Un passo vero dell'avvio. Ognuno conta una volta: la pagina che
  /// comincia due volte (un rimando) non spinge due volte.
  void passo(PassoDellAvvio quale) => _fatti.add(quale);

  /// La plancia si vede: la barra e' piena.
  void finisci() => _finito = true;

  /// Quanto e' piena la barra dopo [trascorsi] secondi (0..1). Non torna
  /// mai indietro, anche se le si chiede un tempo di prima.
  double valore(double trascorsi) {
    if (_finito) return _ultimo = 1;
    var resto = 1 - _colTempo(math.max(0, trascorsi));
    for (final passo in _fatti) {
      resto *= 1 - passo.spinta;
    }
    final adesso = math.min(massimoPrimaDellaPlancia, 1 - resto);
    if (adesso > _ultimo) _ultimo = adesso;
    return _ultimo;
  }
}

/// La barra di questo avvio, una per tutta l'app: l'attesa cambia posto
/// nell'albero a ogni fase (`main.dart`, le fasi di `plancia_vera.dart`), e la
/// barra non deve ripartire da capo a ogni cambio.
abstract final class BarraDellAvvio {
  static final Stopwatch _orologio = Stopwatch()..start();
  static AvanzamentoDellAvvio _avvio = AvanzamentoDellAvvio();

  /// Quanto si vede adesso, che insegue [valore] senza scatti: lo tiene
  /// l'attesa che disegna, e passa a quella dopo.
  static double? mostrato;

  /// Il canale del pannello (`IlPannello.kt`), come per la WebView.
  static const _canale = MethodChannel('gdahome/pannello');

  /// Chiede ad Android da quanto e' acceso il pannello, e da qui conta. Da
  /// chiamare per prima cosa all'avvio di GdAHome Muro (`main_muro.dart`):
  /// prima si legge, piu' il conto e' giusto. Non lancia: senza risposta la
  /// barra parte dal 10%.
  static Future<void> leggiLAccensione() async {
    double? acceso;
    try {
      final millesimi = await _canale.invokeMethod<int>('acceso');
      if (millesimi != null) acceso = millesimi / 1000;
    } catch (_) {
      /* Un'app di prima, o non un pannello: si parte dal 10%. */
    }
    _avvio = AvanzamentoDellAvvio(accesoDa: acceso);
    _orologio
      ..reset()
      ..start();
    mostrato = null;
    if (acceso != null) {
      debugPrint(
        'GdAHome Muro: acceso da ${acceso.toStringAsFixed(1)} s, la barra '
        'parte dal ${(valore * 100).round()}%',
      );
    }
  }

  /// I secondi da quando si conta: per il luccichio, che gira col tempo.
  static double get secondi => _orologio.elapsedMicroseconds / 1e6;

  /// Quanto e' piena la barra adesso (0..1).
  static double get valore => _avvio.valore(secondi);

  /// Se la plancia si e' vista.
  static bool get finita => _avvio.finito;

  /// Un passo vero dell'avvio: spinge la barra avanti.
  static void passo(PassoDellAvvio quale) => _avvio.passo(quale);

  /// La plancia si vede: la barra si riempie.
  static void finisci() => _avvio.finisci();

  /// Un'altra attesa dopo che la plancia si era vista (la pagina che si
  /// ricarica): la barra riparte dal 10%, non resta piena.
  static void ricomincia() {
    _avvio = AvanzamentoDellAvvio();
    _orologio
      ..reset()
      ..start();
    mostrato = null;
  }

  /// Per le prove: una barra che parte da [accesoDa] secondi dall'accensione.
  @visibleForTesting
  static void perProva({double? accesoDa}) {
    _avvio = AvanzamentoDellAvvio(accesoDa: accesoDa);
    _orologio
      ..reset()
      ..start();
    mostrato = null;
  }
}

/// Il disegno dell'accensione per uno schermo: dove sta, in pixel veri,
/// quando lo schermo e' quello del pannello.
///
/// Il logo (marchio, anello, nome) e' un'immagine, e la fa lo stesso
/// programma che fa l'animazione d'avvio (`make_bootanimation.py --app`),
/// con gli stessi pixel: e' il fotogramma dell'animazione senza la barra.
/// Ha il centro al centro dello schermo, come lo mette Android. La barra la
/// disegna l'app, nelle misure qui sotto, che lo script stampa.
@immutable
class DisegnoDellAvvio {
  const DisegnoDellAvvio({
    required this.immagine,
    required this.schermo,
    required this.riquadro,
    required this.barra,
  });

  /// Il logo, senza barra.
  final String immagine;

  /// Lo schermo per cui e' fatto, in pixel veri.
  final Size schermo;

  /// Dove sta l'immagine sullo schermo, in pixel veri: al centro.
  final Rect riquadro;

  /// Dove sta la barra sullo schermo, in pixel veri.
  final Rect barra;

  /// NSPanel Pro 120: 1334x750, in orizzontale. Barra 180x14.
  static const pannello120 = DisegnoDellAvvio(
    immagine: 'assets/caricamento/muro-120.png',
    schermo: Size(1334, 750),
    riquadro: Rect.fromLTRB(459, 90, 875, 660),
    barra: Rect.fromLTRB(577, 638, 757, 652),
  );

  /// NSPanel Pro 86: 480x480. Barra 116x8.
  static const pannello86 = DisegnoDellAvvio(
    immagine: 'assets/caricamento/muro-86.png',
    schermo: Size(480, 480),
    riquadro: Rect.fromLTRB(104, 56, 376, 424),
    barra: Rect.fromLTRB(182, 408, 298, 416),
  );

  /// Quello per uno schermo di [fisico] pixel veri: largo come il 120 o
  /// quadrato come l'86. Con la stessa regola con cui Android sceglie la
  /// schermata d'avvio (`drawable-long-nodpi` o `drawable-nodpi`): uno
  /// schermo e' «long» quando il lato lungo per 3/5 arriva al corto.
  static DisegnoDellAvvio per(Size fisico) {
    final lungo = math.max(fisico.width, fisico.height);
    final corto = math.min(fisico.width, fisico.height);
    return lungo * 3 / 5 >= corto - 1 ? pannello120 : pannello86;
  }

  /// Di quanto va ingrandito su uno schermo di [fisico] pixel veri: 1 sul
  /// pannello per cui e' fatto, che e' quando combacia al pixel.
  double scalaPer(Size fisico) {
    final corto = math.min(fisico.width, fisico.height);
    if (corto <= 0) return 1;
    return corto / math.min(schermo.width, schermo.height);
  }
}

/// Le immagini del logo, decodificate: una volta, prima che servano.
abstract final class ImmaginiDellAvvio {
  static final _pronte = <String, ui.Image>{};
  static final _incorso = <String, Future<ui.Image?>>{};

  /// L'immagine di [disegno], se e' gia' pronta.
  static ui.Image? di(DisegnoDellAvvio disegno) => _pronte[disegno.immagine];

  /// Decodifica l'immagine di [disegno]. Non lancia: senza immagine
  /// l'attesa mostra il fondo e la barra.
  static Future<ui.Image?> prepara(
    DisegnoDellAvvio disegno, {
    AssetBundle? bundle,
  }) {
    final gia = _pronte[disegno.immagine];
    if (gia != null) return SynchronousFuture(gia);
    return _incorso.putIfAbsent(disegno.immagine, () async {
      try {
        final dati = await (bundle ?? rootBundle).load(disegno.immagine);
        final codec = await ui.instantiateImageCodec(dati.buffer.asUint8List());
        final quadro = await codec.getNextFrame();
        codec.dispose();
        return _pronte[disegno.immagine] = quadro.image;
      } catch (errore) {
        /* La prossima attesa ci riprova. */
        _incorso.remove(disegno.immagine);
        debugPrint('GdAHome Muro: il logo dell\'attesa non si apre ($errore)');
        return null;
      }
    });
  }

  /// Prima del primo fotogramma (`main_muro.dart`): il logo c'e' gia' quando
  /// l'attesa si disegna, e non compare un attimo dopo il fondo. Quello
  /// dello schermo di questa finestra; se la misura non si sa ancora, tutti
  /// e due.
  static Future<void> preparaPerLoSchermo() async {
    final viste = ui.PlatformDispatcher.instance.views;
    final fisico = viste.isEmpty ? Size.zero : viste.first.physicalSize;
    if (fisico.isEmpty) {
      await Future.wait([
        prepara(DisegnoDellAvvio.pannello120),
        prepara(DisegnoDellAvvio.pannello86),
      ]);
      return;
    }
    await prepara(DisegnoDellAvvio.per(fisico));
  }
}
