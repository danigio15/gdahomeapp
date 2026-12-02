/// La stretta di mano, e da li' in poi si parla cifrato.
///
/// Fra il telefono e la casa c'e' sempre qualcuno: il centralino quando si e'
/// fuori, la rete di casa quando si e' dentro. Nessuno dei due deve poter
/// leggere. Il centralino perche' e' il punto: instrada e non capisce, ed e'
/// la differenza fra «mi fido di chi lo gestisce» e «non c'e' niente di cui
/// fidarsi». La rete di casa perche' non e' cifrata, e chi ci sta sopra non
/// deve poter fare piu' di chi sta sul centralino.
///
/// Percio' la strada e' **una sola**: si passa sempre di qui. Nessuna
/// scorciatoia in chiaro «tanto siamo in casa», che poi e' quella che resta
/// accesa per sbaglio.
///
/// ─── Come va ──────────────────────────────────────────────────────────────
///
/// Un messaggio per parte, in chiaro. E' l'unico pezzo che il centralino vede,
/// e non c'e' niente dentro che gli serva.
///
///     telefono → casa   {v:1, chi:"dm_…", apertura:"…", mia:"…", gzip:true, app:N, lega:1}   telefono noto
///     telefono → casa   {v:1, abbina:2, apertura:"…", mia:"…", app:N, lega:1}              telefono nuovo
///     casa → telefono   {v:1, pronto:true, mia:"…", gzip:true, lega:1, mucchio:true, da_casa:true}
///     casa → telefono   {v:1, no:"…"}                              e basta
///     casa → telefono   {v:1, no:"…", riabbina:true}               non ti conosco
///     casa → telefono   {v:1, no:"…", motivo:"…"}                  l'abbinamento non parte
///     casa → telefono   {v:1, no:"…", motivo:"aggiorna-l-app", minima:N}   app vecchia
///
/// **Il `riabbina` in chiaro non e' una sentenza.** E' in chiaro, e chi sta
/// in mezzo — il centralino, o chi risponde all'indirizzo di casa — lo puo'
/// scrivere uguale. Se bastasse quello a spegnere il filo per sempre, bastava
/// una riga per staccare un telefono da una casa. Percio' qui diventa
/// [RifiutoNonFirmato]: un intoppo, detto con parole che fanno pensare a un
/// telefono staccato, e il filo continua a riprovare. La sentenza vera — il
/// telefono e' stato staccato dalla console — arriva **dentro il cifrato**,
/// dove la puo' scrivere solo chi ha la chiave del filo: e' `auth_invalid`,
/// e la legge `filo.dart`. Il ponte la manda cosi' quando della chiave di un
/// telefono staccato ha ancora memoria; quando non ce l'ha, resta il no in
/// chiaro, e l'app dice «forse» invece di cancellare.
///
/// **L'abbinamento** (`abbina: 2`) fa la chiave con lo scambio effimero **e**
/// col codice, e dopo il `pronto` il telefono manda la conferma — le due
/// chiavi pubbliche, dentro una busta chiusa con quella chiave. La casa
/// consegna segno e chiave del filo solo se la conferma si apre: vuol dire
/// che il codice qui e la' e' lo stesso, e che nessuno si e' messo in mezzo.
/// Se non si apre, la casa lo dice in chiaro (`{v:1, no:"…", motivo:"codice"}`)
/// — non c'e' una chiave in comune con cui dirlo — ed e' l'unica riga in
/// chiaro che si ascolta dopo la stretta. Vedi `ponte/src/portiere.js`.
///
/// `gzip: true` dice «so aprire una busta compressa»: chi manda comprime solo
/// se l'altro l'ha detto, e chi non lo dice — un ponte vecchio, l'app nel
/// browser — riceve e manda tutto com'era. Vedi `cifra.dart`.
///
/// `mucchio: true` dice «so spacchettare un mucchio di eventi»: il ponte, da
/// fuori casa, li manda insieme invece di uno per uno. Vedi `filo.dart` e
/// `ponte/src/ponte.js`.
///
/// `da_casa` dice se il filo arriva dalla rete della casa. Con gdahome Base
/// fuori casa non si entra, e l'app lo chiede alla casa invece di indovinarlo
/// dall'indirizzo: un indirizzo `https` pubblico si apre anche dal divano, e
/// un indirizzo «di casa» scritto nel QR si apre anche da fuori se e'
/// pubblico. Vedi `casa/collegamento.dart`.
///
/// `lega: 1` dice «lega la chiave a queste due righe»: se la casa lo ripete,
/// le due righe intere entrano nella chiave, e chi le ha ritoccate per strada
/// — un `da_casa` girato, un `gzip` tolto — fa si' che la prima busta non si
/// apra. Un ponte di prima non lo ripete, e si va come sempre; ma una casa
/// che l'ha ripetuto una volta deve ripeterlo sempre ([LegameMancato]): se
/// lo ricorda il filo di quella casa (`filo.dart`) finche' l'app resta
/// aperta, e l'archivio delle case fra un'apertura e l'altra
/// (`CasaConosciuta.legata`, scritto da `casa/collegamento.dart` con
/// `quandoLega` e riletto come `legameGiaVisto`). Vedi `cifra.dart`.
///
/// `app` e' il numero di costruzione di quest'app (`costruzioneDiQuestApp`):
/// la casa lo confronta con la versione minima del giorno dei pagamenti, e a
/// chi e' sotto — o non lo dice, come le app di prima — risponde
/// `aggiorna-l-app`. Qui diventa [AppDaAggiornare], e l'app si copre con la
/// pagina «aggiornala». Vedi `aggiornamento_obbligatorio.dart`.
///
/// Dall'altra parte c'e' `ponte/src/portiere.js`, e le due descrizioni devono
/// restare la stessa descrizione.
library;

import 'dart:async';
import 'dart:collection';
import 'dart:convert';
import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';

import '../misure/polso.dart';
import '../parole.dart';
import '../versione.dart';
import 'cifra.dart';
import 'errori.dart';
import 'parole_del_centralino.dart';
import 'presa.dart';

/// Il `motivo` con cui la casa rifiuta un'app troppo vecchia: lo stesso di
/// `ponte/src/portiere.js`.
const String motivoAppVecchia = 'aggiorna-l-app';

/// Chi va avvisato quando la casa dice [motivoAppVecchia], con la minima se
/// l'ha detta. Lo attacca `main.dart` alla pagina «aggiornala»
/// (`aggiornamento_obbligatorio.dart`); qui non si importa Flutter.
void Function(int? minima)? quandoLaCasaDiceAggiorna;

/// Quanto si aspetta che la casa risponda alla presentazione.
const Duration attesaDellaStretta = Duration(seconds: 15);

/// Quanto puo' essere grande un pezzo di busta.
///
/// La prima cosa che l'app chiede e' `get_states`: **tutta la casa in un
/// messaggio solo**, che su una casa vera sono due o tre megabyte. Dal
/// centralino non passa — non lascia passare piu' di un megabyte per
/// messaggio — quindi le buste grandi si spezzano.
///
/// Un pezzo comincia con `|`, l'ultimo no: chi riceve accumula finche' non
/// arriva quello senza. Il segno sta **fuori** dalla busta, quindi chi sta in
/// mezzo puo' al massimo rovinare l'impacchettamento — e allora la busta non
/// si apre, che e' esattamente quello che deve succedere. E `|` in base64 non
/// c'e': una busta intera non comincera' mai con quello.
const int pezzoMassimo = 512 * 1024;

/// Oltre questo, chi manda non sta mandando la casa: sta riempiendo la nostra
/// memoria.
const int interoMassimo = 16 * 1024 * 1024;

/// Stringe la mano e torna una presa che cifra da sola.
///
/// Con [chi] e [chiaveDelFilo] e' un telefono gia' abbinato che torna. Con
/// [codice] e' un telefono nuovo che si sta abbinando: la chiave del filo non
/// c'e' ancora — e' proprio quella che sta per ricevere — e al suo posto la
/// chiave si fa col codice. Chi sta in mezzo, senza il codice, arriva a
/// un'altra chiave. Dopo la stretta, chi si abbina manda la conferma: vedi
/// `abbinamento.dart`.
///
/// [pretendiIlLegame] dice che questa casa il legame (`lega`) l'ha gia'
/// ripetuto un'altra volta: allora una risposta senza non si accetta, e la
/// stretta finisce con [LegameMancato]. Chi chiama se lo ricorda casa per
/// casa, guardando [PresaCifrata.legata] dopo una stretta andata bene.
Future<PresaCifrata> stringiLaMano(
  Presa sotto, {
  String? chi,
  String? chiaveDelFilo,
  String? codice,
  bool pretendiIlLegame = false,
  Duration entro = attesaDellaStretta,
}) async {
  final perAbbinarsi = codice != null;
  final mia = await coppiaEffimera();
  final apertura = aperturaNuova();
  final cifrata = PresaCifrata._(
    sotto,
    miaPubblica: mia.inBase64,
    perAbbinarsi: perAbbinarsi,
  );

  /* La prima riga si scrive una volta sola e si tiene: col legame entra
   * nella chiave **com'e' uscita da qui**, byte per byte. */
  final ciao = jsonEncode({
    'v': versioneDelProtocollo,
    if (perAbbinarsi) 'abbina': versioneDellAbbinamento else 'chi': chi,
    'apertura': base64.encode(apertura),
    'mia': mia.inBase64,
    /* Sul telefono si'; nel browser no, e non lo si dice. Abbinandosi
     * nemmeno: passano il segno e la chiave, e per quattro righe non serve
     * a niente. */
    if (gzipDisponibile && !perAbbinarsi) 'gzip': true,
    /* Un mucchio di eventi in un messaggio solo: qui si sa spacchettare, e
     * si dice sempre — nel browser come sul telefono. Il ponte lo fa solo
     * passando dal centralino, che e' dove ogni messaggio e' una richiesta
     * contata; in casa manda come prima. Vedi `ponte/src/ponte.js`. */
    'mucchio': true,
    /* Che numero e' quest'app: la casa ferma quelle sotto la versione
     * minima (`ponte/src/versione-minima.js`). Nel browser come sul
     * telefono: l'app web servita dall'add-on e' della stessa costruzione. */
    'app': costruzioneDiQuestApp,
    /* Lega la chiave a queste due righe: una casa che lo sa fare lo ripete,
     * e da li' chi le ritocca per strada non entra. Un ponte di prima non lo
     * conosce, lo ignora, e si va con la chiave di sempre. Sempre, anche
     * abbinandosi: e' li' che passano il segno e la chiave del filo. */
    'lega': versioneDelLegame,
  });

  cifrata._ascolta(
    laPrima: (detto, grezzo) async {
      if (detto['v'] != versioneDelProtocollo) {
        throw const StrettaRifiutata(
          'questa casa parla una lingua che non conosco: aggiorna GdAHome, o l\'app',
        );
      }
      final no = detto['no'];
      if (no is String) {
        /* Una bandierina e non una frase: il telefono ci *fa* qualcosa, e
         * farlo dipendere dal testo vorrebbe dire romperlo il giorno che
         * qualcuno riscrive la frase. */
        /* Prima di tutto: l'app e' troppo vecchia per questa casa. Vale
         * anche abbinandosi, e lo si dice a chi copre l'app. */
        if (detto['motivo'] == motivoAppVecchia) {
          final minima = detto['minima'];
          quandoLaCasaDiceAggiorna?.call(minima is int ? minima : null);
          throw AppDaAggiornare(
            /* Nel browser la pagina «aggiornala» non c'e': l'app la serve
             * l'add-on, e una pagina ricaricata e' gia' quella nuova.
             * `identical(0, 0.0)` e' vero solo in JavaScript, e qui non si
             * importa Flutter: questo file gira anche in `bin/servitore.dart`,
             * con Dart e basta. */
            identical(0, 0.0)
                ? inLingua(
                    it:
                        'c\'è una versione nuova di GdAHome: ricarica la '
                        'pagina per continuare',
                    en:
                        'there\'s a new version of GdAHome: reload the page '
                        'to continue',
                  )
                : inLingua(
                    it:
                        'c\'è una versione nuova di GdAHome: aggiornala per '
                        'continuare',
                    en:
                        'there\'s a new version of GdAHome: update it to '
                        'continue',
                  ),
            minima: minima is int ? minima : null,
          );
        }
        /* La casa e' GdAHome Base, e da li' questo telefono non risulta
         * sulla sua rete: il centralino, una porta aperta sul router, un
         * proxy, una VPN (`ponte/src/da-casa.js`). E' lo stesso no del
         * centralino, e porta alla stessa pagina. */
        final motivo = detto['motivo'];
        if (!perAbbinarsi && motivo is String && eIlNoDelPremium(motivo)) {
          throw PremiumRichiesto(fuoriCasaServePremium);
        }
        if (perAbbinarsi) throw rifiutoDellAbbinamento(detto, no);
        throw detto['riabbina'] == true
            ? RifiutoNonFirmato(
                inLingua(
                  it:
                      'la casa dice di non conoscere più questo telefono. Se '
                      'l\'hai staccato dalla console, riabbinalo; se no, '
                      'riprovo da solo',
                  en:
                      'your home says it no longer knows this phone. If you '
                      'removed it from the console, pair it again; otherwise '
                      'I\'ll keep trying',
                ),
              )
            : StrettaRifiutata(no);
      }
      final sua = detto['mia'];
      if (detto['pronto'] != true || sua is! String) {
        throw const StrettaRifiutata('la casa non ha stretto la mano');
      }
      /* Il legame: la casa l'ha ripetuto, e allora la chiave si fa anche
       * con le due righe intere — la nostra com'e' uscita, la sua com'e'
       * arrivata. Se qualcuno ne ha toccata una, le due punte arrivano a due
       * chiavi diverse e la prima busta non si apre: e' quello che si vuole.
       *
       * Se non l'ha ripetuto e' una casa di prima, e si entra come sempre
       * — a meno che questa casa l'avesse gia' ripetuto un'altra volta: una
       * casa non lo dimentica da sola, e una risposta senza vuol dire che
       * qualcuno l'ha tolto dalla nostra riga per strada, o che sulla casa
       * e' tornato un gdahome di prima. Nel dubbio non si entra. */
      final legata = detto['lega'] == versioneDelLegame;
      if (!legata && pretendiIlLegame) {
        throw LegameMancato(
          inLingua(
            it:
                'la casa ha risposto in un modo meno sicuro di come fa di '
                'solito, e non entro: qualcuno potrebbe essersi messo in '
                'mezzo. Se hai rimesso una versione vecchia di GdAHome in '
                'Home Assistant, aggiornala o riabbina il telefono',
            en:
                'your home answered in a less secure way than it usually '
                'does, so I\'m not going in: someone may be in the middle. If '
                'you put an older version of GdAHome back in Home Assistant, '
                'update it or pair the phone again',
          ),
        );
      }
      cifrata._legata = legata;
      cifrata._suaPubblica = sua;
      final daCasa = detto['da_casa'];
      cifrata._daCasa = daCasa is bool ? daCasa : null;

      return chiaveDiSessione(
        miaPrivata: mia.privata,
        suaPubblica: base64.decode(sua),
        delTelefono: mia.pubblica,
        dellaCasa: base64.decode(sua),
        apertura: apertura,
        chiaveDelFilo: perAbbinarsi ? null : chiaveDelFilo,
        codice: codice,
        stretta: legata ? await improntaDellaStretta(ciao, grezzo) : null,
      );
    },
  );

  sotto.manda(ciao);

  try {
    await cifrata._pronta.future.timeout(
      entro,
      onTimeout: () => throw const PonteIrraggiungibile(
        'la casa non ha risposto alla stretta di mano',
      ),
    );
  } catch (_) {
    /* Una stretta che non va non lascia niente di aperto dietro di se'.
     *
     * Allo scadere la presa sotto restava li': chi chiamava aveva solo
     * l'errore in mano, e nessuno la chiudeva piu'. Un telefono che ribussa
     * da solo, dopo una mattinata di casa che si riavvia, se ne lasciava
     * dietro una a ogni stretta scaduta — e dall'altra parte il ponte se le
     * vedeva arrivare come telefoni che entrano e non si presentano. */
    cifrata._chiusa = true;
    unawaited(sotto.chiudi());
    rethrow;
  }
  return cifrata;
}

/// Il no della casa a chi si stava abbinando, come cosa sua.
///
/// `motivo` lo dice il ponte apposta per questo (vedi
/// `ponte/src/portiere.js`). Un `riabbina` invece, a chi si sta abbinando, lo
/// dice solo un ponte di prima di questa stretta di mano: non sa cosa sia
/// `abbina: 2`, e lo prende per un telefono che non conosce.
ErroreDelPonte rifiutoDellAbbinamento(Map<String, dynamic> detto, String no) {
  switch (detto['motivo']) {
    case 'codice':
    case 'nessuno':
      return CodiceRifiutato(no);
    case 'tentativi':
      return TroppiTentativi(no);
    case 'telefoni':
      return TroppiDispositivi(no);
    case 'aggiorna':
      return StrettaRifiutata(no);
  }
  if (detto['riabbina'] == true) {
    return StrettaRifiutata(
      inLingua(
        it:
            'GdAHome su questa casa è di una versione vecchia: aggiornalo in '
            'Home Assistant, poi riprova',
        en:
            'GdAHome on this home is an old version: update it in Home '
            'Assistant, then try again',
      ),
    );
  }
  return StrettaRifiutata(no);
}

/// Una presa qualunque, per chi ci parla sopra. Sotto, ogni messaggio e' una
/// busta.
class PresaCifrata implements PresaAperta {
  PresaCifrata._(
    this._sotto, {
    required this.miaPubblica,
    this.perAbbinarsi = false,
  });

  final Presa _sotto;

  /// La chiave pubblica effimera di qua, in base64, com'e' andata sul filo.
  final String miaPubblica;

  /// Quella della casa, come e' arrivata nel `pronto`.
  String? get suaPubblica => _suaPubblica;
  String? _suaPubblica;

  /// Se la casa dice che questo filo arriva dalla sua rete, come l'ha detto
  /// nel `pronto` (`ponte/src/da-casa.js`). `null` da un ponte di prima.
  bool? get daCasa => _daCasa;
  bool? _daCasa;

  /// Se la chiave di questo filo e' legata alle due righe in chiaro: la casa
  /// ha ripetuto il `lega`. Da li' in poi [daCasa], e tutto il resto del
  /// `pronto`, e' quello che ha scritto la casa e non chi sta in mezzo — se
  /// fosse stato toccato, la prima busta non si sarebbe aperta. `false` con
  /// un ponte di prima.
  bool get legata => _legata;
  bool _legata = false;

  /// Se la chiave e' legata **e** almeno una busta della casa si e' aperta.
  ///
  /// E' questa, e non [legata], quella da ricordarsi per la volta dopo: un
  /// `lega` lo puo' aggiungere alla risposta anche chi sta in mezzo, e a
  /// ricordarselo prima della prova lascerebbe dietro di se' una casa che
  /// non si apre piu' — perche' una casa di prima il legame non lo sa fare.
  /// Una busta aperta con la chiave legata, invece, l'ha chiusa la casa.
  bool get legataEProvata => _legata && _unaBustaAperta;
  bool _unaBustaAperta = false;

  /// Se questa e' la presa di un abbinamento. Li', dopo la stretta, si
  /// ascolta anche una riga in chiaro: il no a una conferma che non si e'
  /// aperta.
  final bool perAbbinarsi;
  final _uscita = StreamController<Uint8List>();
  final _pronta = Completer<void>();

  Busta? _busta;

  /* I pezzi di una busta grande, mentre arrivano. */
  final StringBuffer _pezzi = StringBuffer();

  /* Segnato **subito**, non quando la chiave e' pronta.
   *
   * Ricavare la chiave e' asincrono, e la casa manda `auth_required` appena
   * dopo la risposta alla stretta di mano: senza questa bandierina, quel
   * secondo messaggio arriverebbe mentre la chiave e' ancora in cottura, e
   * verrebbe scambiato per un'altra stretta di mano. Sembra un caso di scuola
   * e invece succede a ogni collegamento. */
  bool _laStrettaEPresa = false;
  bool _chiusa = false;

  /* Cifrare e decifrare sono operazioni asincrone, e il contatore dentro la
   * busta non perdona: due messaggi imbustati insieme uscirebbero con i numeri
   * scambiati, e dall'altra parte il secondo verrebbe rifiutato come rigiocato.
   * Percio' si fa una coda: uno alla volta, nell'ordine in cui sono arrivati.
   *
   * In uscita e' una fila che si svuota da se', non una catena di `then`:
   * una catena riparte nella zona della promessa gia' compiuta, che puo'
   * essere un'altra da quella di chi manda — nelle prove col tempo finto il
   * messaggio restava fermo finche' non girava il tempo vero. */
  final _daMandare = Queue<String>();
  bool _mandando = false;
  Future<void> _codaInEntrata = Future<void>.value();

  /* Quanto passa sul filo davvero, in caratteri di busta: e' quello che la
   * compressione fa calare, e in diagnostica si mette accanto a quanto e'
   * arrivato una volta aperto. */
  int _caratteriArrivati = 0;
  int _caratteriMandati = 0;

  /// I caratteri arrivati sul filo, buste comprese, da quando e' aperta.
  int get caratteriArrivati => _caratteriArrivati;

  /// I caratteri mandati sul filo, buste comprese, da quando e' aperta.
  int get caratteriMandati => _caratteriMandati;

  /// Se quello che si manda si comprime: la casa ha detto di saper aprire il
  /// gzip, e qui lo si sa chiudere.
  bool get comprime => _busta?.comprime ?? false;

  @override
  Stream<Uint8List> get messaggi => _uscita.stream;

  void _ascolta({
    required Future<SecretKey> Function(Map<String, dynamic>, String) laPrima,
  }) {
    _sotto.messaggi.listen(
      (testo) {
        if (!_laStrettaEPresa) {
          _laStrettaEPresa = true;
          _laStretta(testo, laPrima);
          return;
        }
        _codaInEntrata = _codaInEntrata.then((_) => _apri(testo));
      },
      /* La fine si mette **in fondo alla coda**, non davanti.
       *
       * Aprire una busta e' asincrono; chiudere un socket non lo e'. Il ponte
       * dice `auth_invalid` e chiude subito dopo, e senza questo la chiusura
       * sorpasserebbe il messaggio: chi aspetta si vedrebbe arrivare «il filo
       * si e' chiuso» invece di «quel segno non vale piu'», e riproverebbe
       * per sempre invece di mandare l'utente a riabbinare. */
      onError: (Object errore) {
        _codaInEntrata = _codaInEntrata.then(
          (_) => _finita(
            /* Il no del centralino a una casa Base, o a una dall'add-on
             * vecchio, passa com'e': la schermata ci mette il suo tasto.
             * Dentro una caduta qualunque diventava «non trovo la casa». */
            errore is PremiumRichiesto
                ? errore
                : FiloCaduto(_leggibile(errore)),
          ),
        );
      },
      onDone: () {
        _codaInEntrata = _codaInEntrata.then(
          (_) => _finita(const FiloCaduto('il filo si è chiuso')),
        );
      },
      cancelOnError: false,
    );
  }

  void _laStretta(
    String testo,
    Future<SecretKey> Function(Map<String, dynamic>, String) laPrima,
  ) {
    _codaInEntrata = _codaInEntrata.then((_) async {
      if (_busta != null || _chiusa) return;
      try {
        final letto = jsonDecode(testo);
        if (letto is! Map<String, dynamic>) {
          throw const StrettaRifiutata(
            'la casa ha risposto qualcosa che non è una risposta',
          );
        }
        _busta = Busta(
          await laPrima(letto, testo),
          io: DaChi.telefono,
          comprime: gzipDisponibile && letto['gzip'] == true,
        );
        if (!_pronta.isCompleted) _pronta.complete();
      } on FormatException {
        _fallisci(
          const StrettaRifiutata(
            'la casa ha risposto qualcosa che non è una risposta',
          ),
        );
      } catch (errore) {
        _fallisci(
          errore is ErroreDelPonte
              ? errore
              : StrettaRifiutata(_leggibile(errore)),
        );
      }
    });
  }

  Future<void> _apri(String testo) async {
    if (_chiusa) return;
    _caratteriArrivati += testo.length;
    Polso.io.caratteriDallaCasa += testo.length;

    /* Una busta non comincia mai con una graffa — in base64 non c'e' — e
     * una riga che comincia cosi', abbinandosi, e' il no della casa a una
     * conferma che non si e' aperta. In chiaro, e quindi buono solo per
     * fermarsi: non porta niente, e fermarsi e' comunque quello che si fa. */
    if (perAbbinarsi && testo.startsWith('{')) {
      Object? letto;
      try {
        letto = jsonDecode(testo);
      } catch (_) {
        letto = null;
      }
      final no = letto is Map<String, dynamic> ? letto['no'] : null;
      _finita(
        no is String
            ? rifiutoDellAbbinamento(letto as Map<String, dynamic>, no)
            : const FiloCaduto('la casa ha risposto qualcosa che non capisco'),
      );
      return;
    }

    if (testo.startsWith('|')) {
      _pezzi.write(testo.substring(1));
      if (_pezzi.length > interoMassimo) {
        _pezzi.clear();
        _finita(
          const FiloCaduto('la casa ha mandato qualcosa di troppo grande'),
        );
      }
      return;
    }

    final String intero;
    if (_pezzi.isEmpty) {
      intero = testo;
    } else {
      _pezzi.write(testo);
      intero = _pezzi.toString();
      _pezzi.clear();
    }

    try {
      /* `apriByte` e non `apri`: quello che c'e' dentro resta byte, e lo
       * legge dai byte chi sta sopra. Farne una stringa qui vorrebbe dire
       * allocarla nell'isolato che decifra e copiarla in questo — fra isolati
       * le stringhe si copiano, i byte si trasferiscono — per poi buttarla
       * subito dopo. */
      final dentro = await _busta!.apriByte(intero);
      _unaBustaAperta = true;
      if (!_uscita.isClosed) _uscita.add(dentro);
    } on BustaGuasta catch (errore) {
      /* Su un canale che passa da un terzo, un messaggio che non si apre o e'
       * rotto o e' stato toccato: in tutti e due i casi andare avanti sarebbe
       * peggio che fermarsi. */
      _finita(FiloCaduto('il filo è stato toccato: ${errore.spiegazione}'));
    } catch (errore) {
      /* Qualunque altra cosa: si chiude, e si dice cosa.
       *
       * Prima qui si prendeva solo `BustaGuasta`, e tutto il resto finiva
       * nella coda dei messaggi in entrata — dove non lo guardava nessuno. Il
       * filo restava aperto e muto, e chi guardava lo schermo vedeva una
       * rotella per venticinque secondi e poi «il ponte non risponde», che di
       * quello che era successo non diceva niente.
       *
       * E' successo davvero, e per un motivo che nessuno avrebbe indovinato:
       * nella versione web l'aritmetica a sessantaquattro bit dei contatori
       * non esiste, e ogni busta scoppiava. Un errore ingoiato costa piu' di
       * quello che nasconde. */
      _finita(FiloCaduto(_leggibile(errore)));
    }
  }

  @override
  void manda(String testo) {
    _daMandare.add(testo);
    if (!_mandando) unawaited(_svuota());
  }

  Future<void> _svuota() async {
    _mandando = true;
    try {
      while (_daMandare.isNotEmpty) {
        final testo = _daMandare.removeFirst();
        final busta = _busta;
        /* Prima della stretta di mano non c'e' con che imbustare: quello che
         * si manda adesso si perde, come prima. */
        if (_chiusa || busta == null) continue;
        try {
          final chiusa = await busta.chiudi(testo);
          _caratteriMandati += chiusa.length;
          if (chiusa.length <= pezzoMassimo) {
            _sotto.manda(chiusa);
            continue;
          }
          for (var da = 0; da < chiusa.length; da += pezzoMassimo) {
            final fino = da + pezzoMassimo;
            final pezzo = chiusa.substring(da, fino.clamp(0, chiusa.length));
            _sotto.manda(fino >= chiusa.length ? pezzo : '|$pezzo');
          }
        } catch (errore) {
          _finita(FiloCaduto(_leggibile(errore)));
          return;
        }
      }
    } finally {
      _mandando = false;
    }
  }

  @override
  Future<void> chiudi() async {
    _chiusa = true;
    /* Senza aspettare. `close` torna quando la fine e' stata consegnata a
     * chi ascolta, e una presa che nessuno ha ancora ascoltato — chiusa fra
     * la stretta e l'ascolto, o mai ascoltata — non la consegna a nessuno:
     * l'attesa non finiva mai, e la presa sotto, che si chiudeva dopo,
     * restava aperta per sempre. */
    if (!_uscita.isClosed) unawaited(_uscita.close());
    await _sotto.chiudi();
  }

  void _fallisci(ErroreDelPonte errore) {
    if (!_pronta.isCompleted) _pronta.completeError(errore);
    _finita(errore);
  }

  void _finita(ErroreDelPonte errore) {
    if (_chiusa) return;
    _chiusa = true;
    if (!_pronta.isCompleted) _pronta.completeError(errore);
    if (!_uscita.isClosed) {
      _uscita.addError(errore);
      _uscita.close();
    }
    unawaited(_sotto.chiudi());
  }
}

String _leggibile(Object errore) =>
    errore is ErroreDelPonte ? errore.spiegazione : errore.toString();
