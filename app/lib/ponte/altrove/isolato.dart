/// Sul telefono e nelle prove: il lavoro va in un altro isolato.
///
/// **Uno solo, e resta acceso.** Prima se ne apriva uno nuovo per ogni lavoro
/// (`Isolate.run`), e durante l'avvio della plancia sono centinaia di isolati
/// aperti e chiusi in mezzo minuto: ognuno costa la nascita, la copia di
/// quello che si porta dentro, la morte — e tutto quel costo, la parte che si
/// paga da questa parte, si paga sul filo che disegna lo schermo.
///
/// Adesso c'e' un aiutante solo: si sveglia al primo lavoro, li fa in fila, e
/// dopo mezzo minuto che non gli si chiede niente se ne va. Se serve ancora,
/// rinasce.
///
/// **E se cade, rinasce lo stesso.** Un aiutante solo vuol dire anche un
/// guasto solo per tutti: se muore o si pianta con un lavoro in mano, chi
/// aspettava aspetta per sempre, e da li' nessuno apre piu' una busta grande
/// ne' legge un messaggio grande. Si e' visto: dopo una mattinata di riavvii
/// della casa l'app restava a «sto cercando la casa» finche' non si riavviava
/// il telefono. Adesso la morte si sente (`onExit`, `onError`), ogni lavoro
/// ha un tempo massimo, e un aiutante che non risponde si butta: chi
/// aspettava riceve [AiutanteCaduto], e il lavoro dopo ne sveglia uno nuovo.
library;

import 'dart:async';
import 'dart:isolate';
import 'dart:typed_data';

import 'comune.dart';

export 'comune.dart';

/// Dopo quanto silenzio l'aiutante se ne va a dormire. Tenerlo acceso per
/// sempre vorrebbe dire un filo del sistema fermo li' a non fare niente;
/// spegnerlo subito vorrebbe dire rifarlo a ogni fotogramma.
const Duration _sonnellino = Duration(seconds: 30);

/// Fa [lavoro] nell'aiutante e ne torna il risultato.
///
/// [lavoro] deve portarsi dietro solo cose che si possono spedire — byte,
/// testo, numeri — e il risultato torna copiato. Per questo chi lo usa passa
/// i byte della chiave e non la chiave, e ricostruisce dentro quello che gli
/// serve.
///
/// Se l'aiutante cade mentre lo fa — muore, si pianta oltre
/// [quantoPuoDurareUnLavoroAltrove], non nasce — solleva [AiutanteCaduto]:
/// chi l'ha chiesto puo' rifarlo da se'.
Future<R> altrove<R>(FutureOr<R> Function() lavoro) => _Aiutante.io.fai(lavoro);

/// Byte che tornano da un lavoro fatto altrove, **trasferiti**.
///
/// Un risultato normale torna copiato: un'istantanea di telecamera da
/// duecento kilobyte e' duecento kilobyte allocati qui, sul filo che disegna
/// lo schermo, e poi da buttare. I byte no: chi li ha fatti li perde, questo
/// isolato li trova, e in mezzo non si copia niente.
Future<Uint8List> byteDaAltrove(FutureOr<Uint8List> Function() lavoro) async {
  final venuti = await altrove<TransferableTypedData>(
    () async => TransferableTypedData.fromList([_interi(await lavoro())]),
  );
  return venuti.materialize().asUint8List();
}

/// Byte dati a un lavoro fatto altrove, **trasferiti**.
///
/// Stessa cosa nell'altro verso, e per lo stesso motivo. Quello che parte e'
/// una copia fatta qui (`TransferableTypedData.fromList` copia, ed e' la
/// copia che poi non costa niente spedire): [byte] restano dove sono, e chi
/// ha visto cadere l'aiutante li puo' ancora leggere da se'.
Future<R> altroveCoiByte<R>(
  Uint8List byte,
  FutureOr<R> Function(Uint8List) lavoro,
) {
  final andati = TransferableTypedData.fromList([_interi(byte)]);
  return altrove<R>(() => lavoro(andati.materialize().asUint8List()));
}

/// Byte da spedire per intero, e non affacciati su un pezzo di qualcos'altro.
///
/// Una vista — quello che torna spezzando un mucchio — guarda dentro un
/// blocco piu' grande, e spedirla vorrebbe dire portarsi via il blocco sotto
/// insieme ai fratelli che ci guardano ancora. Quando e' una vista si copia,
/// e quando non lo e' — quasi sempre — non si copia niente.
Uint8List _interi(Uint8List byte) =>
    byte.offsetInBytes == 0 && byte.lengthInBytes == byte.buffer.lengthInBytes
    ? byte
    : Uint8List.fromList(byte);

class _Aiutante {
  _Aiutante._();

  static final _Aiutante io = _Aiutante._();

  /* L'aiutante di adesso, se c'e'. Ogni volta che rinasce e' un altro: vedi
   * [_Vita]. */
  _Vita? _acceso;
  Timer? _sonno;
  int _prossimo = 0;

  Future<R> fai<R>(FutureOr<R> Function() lavoro) async {
    _sonno?.cancel();
    _sonno = null;
    final vita = _acceso ??= _sveglia();
    final verso = await vita.verso;
    /* Fra l'attesa qui sopra e la spedizione qui sotto non gira niente
     * d'altro: le microattivita' passano prima dei timer, quindi l'aiutante
     * non puo' addormentarsi proprio adesso. Puo' pero' essere caduto, se
     * la notizia e' arrivata proprio in quel giro: allora non si spedisce a
     * nessuno. */
    if (vita.finita) {
      throw const AiutanteCaduto('l\'aiutante se n\'è andato prima del lavoro');
    }
    final numero = _prossimo++;
    final aspetta = Completer<Object?>();
    vita.inCorso[numero] = aspetta;
    /* Un tempo massimo per **ogni** lavoro, fuori dalle zone come tutto il
     * resto: nelle prove il tempo e' finto, e un timer del tempo finto non
     * scadrebbe mai — o resterebbe li' a far fallire la prova.
     *
     * Senza, un aiutante piantato teneva in mano il lavoro per sempre, e con
     * lui chi aspettava: il filo smetteva di leggere i messaggi grandi, le
     * buste grandi non si aprivano piu', e l'app restava a «sto cercando la
     * casa» finche' non si riavviava il telefono. Allo scadere
     * quell'aiutante non si aspetta piu': lo si butta, e il prossimo lavoro
     * ne sveglia un altro. */
    final quanto = quantoPuoDurareUnLavoroAltrove;
    final scadenza = Zone.root.run(
      () => Timer(quanto, () {
        _butta(
          vita,
          AiutanteCaduto(
            'l\'aiutante non ha finito in tempo (${quanto.inMilliseconds} ms)',
          ),
        );
      }),
    );
    try {
      verso.send([numero, lavoro]);
      return await aspetta.future as R;
    } finally {
      scadenza.cancel();
      vita.inCorso.remove(numero);
      _forseDormi();
    }
  }

  _Vita _sveglia() {
    final vita = _Vita();
    /* Fuori da qualunque zona: nelle prove il tempo e' finto, e un aiutante
     * che nasce dentro il tempo finto non nascerebbe mai. */
    Zone.root.run(() {
      vita.da.listen((dynamic risposta) {
        if (risposta is SendPort) {
          vita.svegliaScaduta?.cancel();
          if (!vita.prima.isCompleted) vita.prima.complete(risposta);
          return;
        }
        final detto = risposta as List<Object?>;
        final chiAspetta = vita.inCorso[detto[0] as int];
        if (chiAspetta == null || chiAspetta.isCompleted) return;
        final male = detto[2];
        if (male == null) {
          chiAspetta.complete(detto[1]);
        } else {
          chiAspetta.completeError(LavoroAndatoStorto('$male'));
        }
      });
      /* Quando l'aiutante muore — finito il sonnellino, o per un guasto — lo
       * si viene a sapere qui. Prima non lo diceva nessuno: un aiutante morto
       * con dei lavori in mano li lasciava appesi per sempre, e il lavoro
       * dopo andava a bussare a una porta che non si apriva piu'. */
      vita.uscita.listen((_) {
        _butta(vita, const AiutanteCaduto('l\'aiutante è morto'));
      });
      /* Un errore che nessuno ha preso, dall'altra parte: l'aiutante non e'
       * piu' in uno stato di cui fidarsi, e i lavori che ha in mano non si sa
       * se torneranno. Si butta, e il lavoro dopo ne sveglia uno nuovo. */
      vita.errori.listen((dynamic errore) {
        final detto = errore is List && errore.isNotEmpty ? errore[0] : errore;
        _butta(vita, AiutanteCaduto('l\'aiutante è inciampato: $detto'));
      });
      /* Anche la nascita ha un tempo massimo: un isolato che non dice mai
       * dove mandargli il lavoro e' uguale a uno morto. */
      vita.svegliaScaduta = Timer(quantoPuoMetterciASvegliarsi, () {
        if (vita.prima.isCompleted) return;
        _butta(
          vita,
          const AiutanteCaduto('l\'aiutante non si è svegliato in tempo'),
        );
      });
      Isolate.spawn(
        _aiuta,
        vita.da.sendPort,
        errorsAreFatal: false,
        onExit: vita.uscita.sendPort,
        onError: vita.errori.sendPort,
      ).then(
        (isolato) {
          vita.isolato = isolato;
          /* Buttato mentre nasceva: lo si spegne appena c'e' da spegnere. */
          if (vita.caduta) isolato.kill(priority: Isolate.immediate);
        },
        onError: (Object errore) {
          _butta(vita, AiutanteCaduto('l\'aiutante non è nato: $errore'));
        },
      );
    });
    return vita;
  }

  /// Questo aiutante non si usa piu': chi aspettava qualcosa da lui lo viene
  /// a sapere adesso, e il prossimo lavoro ne sveglia uno nuovo.
  void _butta(_Vita vita, AiutanteCaduto perche) {
    if (identical(_acceso, vita)) _acceso = null;
    vita.finisci(perche);
  }

  void _forseDormi() {
    if (_acceso?.inCorso.isNotEmpty ?? false) return;
    _sonno?.cancel();
    /* Anche questo fuori dalle zone: un timer da mezzo minuto dentro una
     * prova col tempo finto resterebbe li' a far fallire la prova. */
    _sonno = Zone.root.run(() => Timer(_sonnellino, _spegni));
  }

  void _spegni() {
    _sonno = null;
    final vita = _acceso;
    if (vita == null || vita.inCorso.isNotEmpty) return;
    _acceso = null;
    /* Un `null` gli dice «puoi andare»: se ne va da se', a lavori finiti. */
    vita.verso.then((verso) => verso.send(null), onError: (Object _) {});
    vita.finisci(null);
  }
}

/// Una vita dell'aiutante: dalla nascita alla morte, con quello che ha in
/// mano.
///
/// Sta tutta qui dentro perche' un aiutante che rinasce e' un altro, e le
/// notizie di quello di prima — una morte che arriva tardi, un lavoro che
/// torna dopo la scadenza — non devono toccare quello nuovo.
class _Vita {
  _Vita() {
    /* Chi aspetta la nascita lo sa da [verso]; questo e' per quando la
     * nascita fallisce e non la stava aspettando nessuno. */
    prima.future.ignore();
  }

  final da = ReceivePort();
  final uscita = ReceivePort();
  final errori = ReceivePort();
  final prima = Completer<SendPort>();
  final inCorso = <int, Completer<Object?>>{};
  Isolate? isolato;
  Timer? svegliaScaduta;

  /// Finita: non riceve piu' lavori, ne' notizie.
  bool finita = false;

  /// Finita per una caduta, e non per il sonnellino.
  bool caduta = false;

  Future<SendPort> get verso => prima.future;

  /// Finisce questa vita. Con [perche] e' una caduta: i lavori in mano
  /// falliscono, e l'isolato si spegne anche se stesse ancora girando. Senza
  /// e' il sonnellino, e l'isolato se ne va da se'.
  void finisci(AiutanteCaduto? perche) {
    if (finita) return;
    finita = true;
    svegliaScaduta?.cancel();
    da.close();
    uscita.close();
    errori.close();
    if (perche == null) return;
    caduta = true;
    if (!prima.isCompleted) prima.completeError(perche);
    /* `immediate`: un isolato piantato in un giro senza fine non arriverebbe
     * mai a leggere una richiesta messa in fila. */
    isolato?.kill(priority: Isolate.immediate);
    final appesi = List.of(inCorso.values);
    inCorso.clear();
    for (final chiAspetta in appesi) {
      if (!chiAspetta.isCompleted) chiAspetta.completeError(perche);
    }
  }
}

/// L'aiutante, visto da dentro: prende lavori, li fa, rimanda quello che
/// esce. Un `null` vuol dire «puoi andare».
void _aiuta(SendPort verso) {
  final mio = ReceivePort();
  verso.send(mio.sendPort);
  mio.listen((dynamic messaggio) async {
    if (messaggio == null) {
      mio.close();
      return;
    }
    final detto = messaggio as List<Object?>;
    final numero = detto[0] as int;
    final lavoro = detto[1] as FutureOr<Object?> Function();
    try {
      verso.send([numero, await lavoro(), null]);
    } catch (errore) {
      /* L'errore torna come frase e non come oggetto: chi ha chiesto il
       * lavoro sa gia' cosa vuol dire, e lo rifa' suo. */
      verso.send([numero, null, '$errore']);
    }
  });
}

/// Quello che si vede da questa parte quando un lavoro e' andato storto
/// dall'altra.
class LavoroAndatoStorto implements Exception {
  const LavoroAndatoStorto(this.spiegazione);
  final String spiegazione;
  @override
  String toString() => spiegazione;
}
