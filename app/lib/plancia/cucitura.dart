/// La cucitura: il WebSocket della plancia, cucito sul filo dell'app.
///
/// La plancia crede di parlare con Home Assistant. Non ci parla: parla con
/// questo, che rinumera i suoi messaggi, li manda sul filo, e le rimanda le
/// risposte coi numeri che si aspetta. Home Assistant vuole numeri sempre
/// crescenti su un filo, e due contatori non possono spartirsene uno — e' il
/// motivo per cui questa classe esiste invece di lasciar passare i messaggi
/// come sono.
///
/// Non sa **come** i messaggi arrivino e partano. Sul telefono e' un WebSocket
/// vero, aperto dal servitore su 127.0.0.1; nel browser un server non c'e' e i
/// messaggi passano fra due pagine. La rinumerazione e' la stessa, e una
/// seconda copia della stessa aritmetica e' il modo migliore per ritrovarsi
/// con due comportamenti diversi e nessuno che se ne accorge.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import '../esperimenti.dart';
import '../misure/lavori.dart';
import '../misure/polso.dart';
import '../parole.dart';
import '../ponte/errori.dart';
import '../ponte/filo.dart';

/// Quanto si aspetta che il filo torni su prima di dire alla pagina che non
/// c'e' verso. Venti secondi sono il tempo di una riconnessione dopo un
/// cambio di rete; oltre, meglio un no che una pagina che aspetta.
const attesaDelFilo = Duration(seconds: 20);

/// Il filo, **quando e' dentro**. Aspetta una riconnessione in corso, ma non
/// per sempre: `null` quando non c'e' verso.
///
/// Questa funzione e' la differenza fra una plancia che si collega e una che
/// lampeggia. Il filo puo' esserci senza essere su — la pagina si apre mentre
/// l'app sta ancora bussando — e chi prende quel filo e dice `auth_ok` manda
/// la plancia a chiedere gli stati su un filo che non c'e': la pagina si
/// trova la porta chiusa al primo messaggio, diventa rossa, e riprova fra
/// cinque secondi. Per sempre, se il filo e' ballerino.
Future<Filo?> filoPronto(
  Filo? Function() trova, {
  Duration entro = attesaDelFilo,
}) async {
  final fine = DateTime.now().add(entro);
  while (true) {
    final filo = trova();
    if (filo != null && filo.dentro) return filo;
    if (DateTime.now().isAfter(fine)) return null;
    if (filo == null) {
      /* Non c'e' ancora nessun filo da guardare: si riguarda fra un attimo. */
      await Future<void>.delayed(const Duration(milliseconds: 250));
      continue;
    }
    /* C'e' ma non e' dentro: si aspetta che lo dica lui, invece di guardare
     * l'orologio. */
    final resta = fine.difference(DateTime.now());
    try {
      await filo.stato
          .firstWhere((stato) => stato == StatoDelFilo.dentro)
          .timeout(resta < Duration.zero ? Duration.zero : resta);
    } catch (_) {
      /* Scaduto, o il filo e' stato chiuso: si riguarda dall'inizio. */
    }
  }
}

/// I comandi di Home Assistant che dopo la risposta continuano a mandare
/// eventi con lo stesso numero. Per questi l'instradamento resta; per tutti
/// gli altri si toglie appena arriva la risposta, se no un telefono che tiene
/// la plancia aperta per giorni si porterebbe dietro un numero per ogni
/// comando mai mandato.
const cheContinuano = {
  'subscribe_events',
  'subscribe_trigger',
  'render_template',
  'history/stream',
  'camera/webrtc/offer',
  'camera/web_rtc_offer',
  /* Il citofono fra i pannelli: chi si mette in ascolto riceve le chiamate
   * col numero della richiesta, finche' il filo e' aperto
   * (`ponte/src/il-citofono.js`). */
  'ponte/citofono/ascolta',
};

/// Dove va quello che la cucitura manda alla pagina, e come la si chiude.
abstract interface class VersoLaPagina {
  /// `false` quando la pagina non c'e' piu': si smette di scriverle.
  bool get aperta;

  /// Il messaggio, in **byte** di UTF-8.
  ///
  /// Byte e non testo perche' byte e' quello che c'e': arrivano dalla busta
  /// decifrata, si rinumerano da byte, e un WebSocket scrive un frame di
  /// testo dai byte senza bisogno di una stringa (`addUtf8Text`). Mettere una
  /// stringa in mezzo voleva dire costruirla, copiarla da un isolato
  /// all'altro e ricodificarla scrivendola: per un'istantanea di telecamera,
  /// tre volte l'istantanea di roba da buttare.
  void manda(Uint8List byte);

  Future<void> chiudi();
}

/// La plancia ha scritto la sua configurazione (`dashboardmodern/config/set`),
/// e la casa ha detto si'.
///
/// Il ponte non avvisa nessuno quando la configurazione cambia: chi la vuole
/// deve richiederla. Ma quello che scrive la plancia dentro l'app passa di
/// qui, e qui lo si sa nell'istante in cui succede — un'auto cambiata nella
/// sezione Auto arriva al navigatore subito, e non al prossimo giro
/// (`schermate/navigatore_qui/la_vettura.dart`). Porta il profilo scritto.
Stream<String> get laPlanciaHaScritto => _laPlanciaHaScritto.stream;
final _laPlanciaHaScritto = StreamController<String>.broadcast();

/* ─── Le sottoscrizioni in comune ─────────────────────────────────────────
 *
 * La pagina non ha una presa sola. Il guscio si abbona a `state_changed`
 * sulla sua, il broker dei moduli sulla sua (`core/period-service.js`): due
 * prese, e qui due sottoscrizioni sullo stesso filo. Home Assistant manda
 * ogni cambio di stato una volta per sottoscrizione, e allora ogni cambio di
 * ogni entita' della casa attraversava il Wi-Fi due volte, due buste da
 * aprire sul filo che disegna lo schermo, per arrivare due volte alla stessa
 * pagina. Misurato sulla catena vera con la pagina del pannello: 149 cambi in
 * casa, 298 buste al telefono.
 *
 * Dentro Home Assistant la plancia questo non lo fa: li' le prese sono finte
 * e il ponte del pannello tiene UNA sottoscrizione per tipo di evento e la
 * distribuisce (`legacy/bridge-socket.js`, «Una sottoscrizione per tipo di
 * evento, per tutte le prese»). Qui si fa la stessa cosa: la prima presa che
 * chiede un tipo di evento lo chiede alla casa, le altre si mettono in
 * ascolto della stessa, ognuna col suo numero. La casa la disdice quando
 * l'ultima presa la lascia.
 *
 * Vale per il `subscribe_events` nudo — un tipo di evento e nient'altro —
 * che e' quello che si ripete uguale. Il resto passa com'e'.
 *
 * E' un esperimento (`esperimenti.dart`, [statiCondivisi]): spento di serie
 * finche' non lo si e' misurato su un pannello. */

/// Una sottoscrizione della casa, e le prese della pagina che l'ascoltano.
class _InComune {
  _InComune(this.evento);

  /// Il tipo di evento: e' la chiave con cui le prese si ritrovano.
  final String evento;

  /// Il numero sul filo, appena la domanda e' partita.
  int? mio;

  /// Il `result` della casa: chi arriva dopo riceve questo, col suo numero.
  Instradato? risposta;

  /// Il filo e' caduto: la casa l'ha gia' dimenticata, e non si disdice.
  bool caduta = false;

  final ascolti = <({Cucitura presa, int suo})>[];
}

/// Le sottoscrizioni in comune di un filo, e chi guarda se il filo cade.
class _DelFilo {
  final voci = <String, _InComune>{};
  StreamSubscription<StatoDelFilo>? guardia;
}

final _sulFilo = Expando<_DelFilo>('le sottoscrizioni in comune');

class Cucitura {
  Cucitura(this._verso, this._trovaIlFilo);

  final VersoLaPagina _verso;

  /// Il filo, quando c'e'. Si chiede al momento di entrare, e non prima:
  /// la pagina puo' aprirsi mentre l'app sta ancora cercando la casa.
  final Future<Filo?> Function() _trovaIlFilo;

  final _numeri = <int, int>{};

  /* Le sottoscrizioni della pagina ancora vive dall'altra parte, coi numeri
   * del filo: quando la pagina se ne va si disdicono (vedi [dimenticaTutto]).
   */
  final _sottoscritte = <int>{};

  /* Le sottoscrizioni di questa presa che stanno in comune con le altre: il
   * numero della pagina, e la voce. */
  final _inComune = <int, _InComune>{};
  final _finita = Completer<void>();

  Filo? _filo;
  StreamSubscription<StatoDelFilo>? _guardaIlFilo;
  bool _dentro = false;

  /// Quando la pagina se n'e' andata o il filo e' caduto.
  Future<void> get finita => _finita.future;

  Future<void> avvia() {
    unawaited(_entra());
    return _finita.future;
  }

  /// Un messaggio dalla pagina.
  Future<void> dallaPagina(String grezzo) async {
    Polso.io.messaggiDallaPagina += 1;
    final Map<String, dynamic> detto;
    try {
      final letto = jsonDecode(grezzo);
      if (letto is! Map<String, dynamic>) return;
      detto = letto;
    } catch (_) {
      return;
    }

    /* Un `auth` che arriva lo stesso si lascia cadere: qui non c'e' niente da
     * autenticare — il filo lo e' gia'. */
    if (!_dentro || detto['type'] == 'auth') return;

    final filo = _filo;
    if (filo == null || !filo.dentro) {
      await chiudi();
      return;
    }

    final suo = detto['id'];
    if (suo is! int) return;
    final tipo = detto['type'];
    final messaggio = Map<String, dynamic>.of(detto)..remove('id');

    if (tipo == 'unsubscribe_events') {
      final quale = messaggio['subscription'];
      /* Una in comune: questa presa la lascia, e alla casa lo si dice solo
       * se era l'ultima. La risposta e' quella di Home Assistant. */
      if (quale is int && _inComune.containsKey(quale)) {
        _lasciaQuellaInComune(filo, quale);
        _manda({'id': suo, 'type': 'result', 'success': true, 'result': null});
        return;
      }
      final mio = quale is int ? _numeri.remove(quale) : null;
      if (mio != null) {
        messaggio['subscription'] = mio;
        filo.dimentica(mio);
        _sottoscritte.remove(mio);
      }
    }

    try {
      if (esperimentoAcceso(statiCondivisi) && siMetteInComune(messaggio)) {
        _prendiQuellaInComune(filo, suo, messaggio);
        return;
      }
      late final int mio;
      final sottoscrive = continua('$tipo');
      mio = filo.instrada(messaggio, (risposta) {
        _mandaByte(risposta.conNumero(suo));
        if (tipo == 'dashboardmodern/config/set') {
          _laPlanciaHaScritto.add('${messaggio['profile'] ?? 'primary'}');
        }
        if (sottoscrive) {
          /* Rifiutata: dall'altra parte non c'e' niente da disdire. */
          if (risposta.tipo == 'result' && risposta.successo == false) {
            _sottoscritte.remove(mio);
          }
          return;
        }
        filo.dimentica(mio);
        _numeri.remove(suo);
      });
      _numeri[suo] = mio;
      if (sottoscrive) _sottoscritte.add(mio);
    } on FiloCaduto {
      await chiudi();
    }
  }

  static bool continua(String tipo) =>
      cheContinuano.contains(tipo) || tipo.startsWith('subscribe_');

  /// Se un messaggio della pagina (senza il suo numero) e' una sottoscrizione
  /// che si puo' tenere in comune: `subscribe_events` con un tipo di evento e
  /// nient'altro. Una con dentro altro — un filtro che un giorno Home
  /// Assistant potrebbe accettare — non e' detto che sia la stessa di
  /// un'altra presa, e passa per conto suo.
  static bool siMetteInComune(Map<String, dynamic> messaggio) {
    if (messaggio['type'] != 'subscribe_events' || messaggio.length != 2) {
      return false;
    }
    final evento = messaggio['event_type'];
    return evento is String && evento.isNotEmpty;
  }

  /* Questa presa si abbona a un tipo di evento: se un'altra l'ha gia'
   * chiesto, ascolta la stessa; se no lo chiede alla casa, per tutte. */
  void _prendiQuellaInComune(
    Filo filo,
    int suo,
    Map<String, dynamic> messaggio,
  ) {
    final delFilo = _sulFilo[filo] ??= _DelFilo();
    /* Dopo una caduta Home Assistant non si ricorda di niente: le voci di
     * prima non valgono piu', e chi arriva col filo tornato ne fa di nuove. */
    delFilo.guardia ??= filo.stato.listen((stato) {
      if (stato == StatoDelFilo.dentro) return;
      for (final voce in delFilo.voci.values) {
        voce.caduta = true;
      }
      delFilo.voci.clear();
    });
    final evento = messaggio['event_type'] as String;
    final gia = delFilo.voci[evento];
    if (gia != null) {
      gia.ascolti.add((presa: this, suo: suo));
      _inComune[suo] = gia;
      /* La casa ha gia' detto di si': a questa presa lo si ripete, col suo
       * numero. Se non l'ha ancora detto, arriva a tutte insieme. */
      final risposta = gia.risposta;
      if (risposta != null) _mandaByte(risposta.conNumero(suo));
      return;
    }
    final voce = _InComune(evento)..ascolti.add((presa: this, suo: suo));
    delFilo.voci[evento] = voce;
    _inComune[suo] = voce;
    try {
      voce.mio = filo.instrada(
        messaggio,
        (risposta) => _dallaCasaATutte(filo, delFilo, voce, risposta),
      );
    } on FiloCaduto {
      delFilo.voci.remove(evento);
      _inComune.remove(suo);
      rethrow;
    }
  }

  /* Quello che la casa manda su una sottoscrizione in comune va a ogni presa
   * che l'ascolta, col numero che quella presa si aspetta. */
  static void _dallaCasaATutte(
    Filo filo,
    _DelFilo delFilo,
    _InComune voce,
    Instradato risposta,
  ) {
    final ascolti = List.of(voce.ascolti);
    if (risposta.tipo == 'result') {
      if (risposta.successo == false) {
        /* Rifiutata: dall'altra parte non c'e' niente, e non c'e' niente da
         * tenere in comune. Il no arriva a chi aveva chiesto. */
        if (identical(delFilo.voci[voce.evento], voce)) {
          delFilo.voci.remove(voce.evento);
        }
        final mio = voce.mio;
        if (mio != null) filo.dimentica(mio);
        voce.ascolti.clear();
        for (final uno in ascolti) {
          uno.presa._inComune.remove(uno.suo);
        }
      } else {
        voce.risposta = risposta;
      }
    }
    for (final uno in ascolti) {
      uno.presa._mandaByte(risposta.conNumero(uno.suo));
    }
  }

  /* Questa presa lascia una sottoscrizione in comune. Se era l'ultima ad
   * ascoltarla, la casa la disdice: se no ogni `state_changed` continuerebbe
   * ad arrivare fino al telefono per non andare da nessuna parte. */
  void _lasciaQuellaInComune(Filo? filo, int suo) {
    final voce = _inComune.remove(suo);
    if (voce == null) return;
    voce.ascolti.removeWhere(
      (uno) => identical(uno.presa, this) && uno.suo == suo,
    );
    if (voce.ascolti.isNotEmpty || filo == null) return;
    final delFilo = _sulFilo[filo];
    if (delFilo != null && identical(delFilo.voci[voce.evento], voce)) {
      delFilo.voci.remove(voce.evento);
    }
    final mio = voce.mio;
    if (mio == null) return;
    filo.dimentica(mio);
    if (voce.caduta || !filo.dentro) return;
    unawaited(
      filo
          .chiedi({'type': 'unsubscribe_events', 'subscription': mio})
          .then<void>((_) {}, onError: (Object _) {}),
    );
  }

  Future<void> _entra() async {
    final filo = await _trovaIlFilo();
    if (_finita.isCompleted) return;
    if (filo == null) {
      _manda({
        'type': 'auth_invalid',
        'message': inLingua(
          it: 'la casa non risponde',
          en: 'your home is not answering',
        ),
      });
      await chiudi();
      return;
    }
    _filo = filo;
    _dentro = true;
    _guardaIlFilo = filo.stato.listen((stato) {
      if (stato != StatoDelFilo.dentro) unawaited(chiudi());
    });
    /* `auth_ok` e basta, appena il filo c'e': e' quello che la plancia
     * ospitata aspetta, e non manda nessun `auth`. */
    _manda({'type': 'auth_ok', 'ha_version': 'gdahome'});
  }

  void _manda(Map<String, dynamic> cosa) =>
      _mandaByte(inByte(jsonEncode(cosa)));

  /* Il passaggio alla pagina, contato.
   *
   * E' l'ultimo pezzo di strada di un messaggio, ed era l'unico senza un
   * contatore: un `get_states` da un megabyte e mezzo si decifra altrove — e
   * quello si vede — poi si rinumera e si **scrive nella presa verso la
   * pagina**, e quel pezzo non lo misurava nessuno. Chi guardava la
   * diagnostica vedeva lavori tutti piccoli e blocchi da mezzo secondo, senza
   * niente in mezzo a cui darne la colpa. Adesso c'e'. */
  void _mandaByte(Uint8List byte) {
    if (!_verso.aperta) return;
    Polso.io.messaggiAllaPagina += 1;
    Polso.io.byteAllaPagina += byte.length;
    try {
      Lavori.io.subito('passati alla plancia', () => _verso.manda(byte));
    } catch (_) {
      /* Chiusa fra il controllo e la scrittura. */
    }
  }

  /// La pagina se n'e' andata.
  void laPaginaSeNEAndata() {
    dimenticaTutto();
    if (!_finita.isCompleted) _finita.complete();
  }

  /// Si chiude da questa parte: il filo e' caduto, o il servitore si spegne.
  Future<void> chiudi() async {
    dimenticaTutto();
    try {
      await _verso.chiudi();
    } catch (_) {
      /* Gia' chiusa. */
    }
    if (!_finita.isCompleted) _finita.complete();
  }

  /// Si smette, **senza dire niente alla pagina**.
  ///
  /// Serve quando la pagina di prima non c'e' piu' — si e' ricaricata, o si e'
  /// aperta un'altra — e al suo posto c'e' una pagina nuova che sta per avere
  /// la sua cucitura. Dirle di chiudere vorrebbe dire chiudere il WebSocket
  /// **della nuova**, che nel browser vive nello stesso posto: cinque secondi
  /// di pallino rosso per una pagina che era gia' pronta.
  Future<void> abbandona() async {
    dimenticaTutto();
    _dentro = false;
    if (!_finita.isCompleted) _finita.complete();
  }

  /// Smette di instradare, e disdice le sottoscrizioni della pagina.
  ///
  /// «Il processore sta alto e le entita' rispondono dopo tempo», da un tablet
  /// a muro sempre acceso. Il runtime della pagina, a ogni presa nuova —
  /// ricaricata, o rifatta dalla sezione che la ricollega
  /// (`connection-recovery-section.js`) — rifa' `subscribe_events`. Qui si
  /// smetteva solo di consegnare: la sottoscrizione restava viva in Home
  /// Assistant finche' il filo non cadeva, e ogni `state_changed` arrivava una
  /// volta per ogni presa vissuta — Home Assistant che lo scrive, il ponte che
  /// lo cifra, il telefono che lo decifra e lo legge — per non andare da
  /// nessuna parte. Su un filo che resta su per giorni, decine di volte. Con
  /// il filo caduto non serve: Home Assistant le ha gia' dimenticate.
  void dimenticaTutto() {
    unawaited(_guardaIlFilo?.cancel());
    _guardaIlFilo = null;
    final filo = _filo;
    /* Quelle in comune si lasciano: restano vive per le altre prese, e la
     * casa le disdice solo con l'ultima. */
    for (final suo in List.of(_inComune.keys)) {
      _lasciaQuellaInComune(filo, suo);
    }
    if (filo != null) {
      for (final mio in _numeri.values) {
        filo.dimentica(mio);
      }
      if (filo.dentro) {
        for (final mio in _sottoscritte) {
          unawaited(
            filo
                .chiedi({'type': 'unsubscribe_events', 'subscription': mio})
                .then<void>((_) {}, onError: (Object _) {}),
          );
        }
      }
    }
    _numeri.clear();
    _sottoscritte.clear();
  }
}
