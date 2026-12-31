/// La home: la plancia vera, e una barra laterale per tutto il resto.
///
/// Aprendo l'app si vede la casa — la plancia di DashboardModern, quella
/// vera, dentro un riquadro — e nient'altro. Niente elenco di entita', niente
/// tessere rifatte: chi si e' disegnato la casa la vuole vedere cosi'. Quello
/// che di solito le sta intorno (i dispositivi, gli aiutanti, Zigbee, le
/// automazioni, le case) sta nella barra.
///
/// La barra si chiama da tre posti, e nessuno dei tre e' disegnato sopra la
/// plancia: i **tre trattini della plancia**, che dentro Home Assistant
/// aprono la barra di chi la ospita e qui aprono la nostra; il **☰** nella
/// barra del titolo, sulle sezioni che una barra del titolo ce l'hanno; e il
/// **tasto indietro**, che apre la barra e — se la barra e' gia' aperta —
/// esce dall'app. Prima si chiamava da una fascia invisibile sul bordo
/// sinistro dello schermo, e quella fascia stava sopra la plancia: sulla
/// Configurazione, dove la plancia sul bordo sinistro ha le sue sezioni, si
/// toccava una sezione e si apriva il menu.
///
/// Le pagine della plancia — le luci, il clima, l'energia — stanno dentro la
/// plancia, nella sua barra: qui non si ripetono. La **configurazione** no:
/// quella esce dalla plancia e diventa una sezione dell'app (vedi
/// `menu.dart`), perche' e' una cosa della casa e non una pagina della
/// dashboard.
library;

import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart'
    show ValueListenable, defaultTargetPlatform, kIsWeb, setEquals;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart'
    show SystemNavigator, SystemUiOverlayStyle;

import '../casa/aggiornamenti.dart';
import '../casa/collegamento.dart';
import '../casa/console.dart';
import '../casa/cruscotto.dart';
import '../casa/impostazioni.dart';
import '../casa/la_guardia.dart';
import '../casa/zigbee.dart';
import '../misure/diario_dell_avvio.dart';
import '../misure/lavori.dart';
import '../plancia/il_fondo.dart';
import '../vestito/barre_di_sistema.dart';
import '../vestito/marchio.dart';
import '../vestito/quanto_e_largo.dart';
import 'aggiornamenti.dart';
import 'assistenza.dart';
import 'barra.dart';
import 'console.dart';
import 'cruscotto.dart';
import 'persone.dart';
import 'valigia.dart';
import 'diagnostica.dart';
import 'firma.dart';
import 'menu.dart';
import 'campanello.dart';
import 'comandi_in_auto.dart';
import 'notifiche.dart';
import '../notifiche/consegna.dart';
import '../notifiche/dietro_il_velo.dart';
import '../notifiche/dove_apre.dart';
import '../notifiche/postino.dart';
import 'impostazioni_app.dart';
import 'il_pannello.dart';
import '../muro/sul_muro.dart';
import 'novita.dart';
import 'navigatore_qui/qui.dart';
import 'zigbee.dart';
import 'misure.dart';
import 'plancia_vera.dart';
import 'riquadro/pagine.dart';
import 'premium.dart';
import '../salute/lettore.dart';
import '../salute/postino_della_salute.dart';
import '../salute/whoop/collegamento_whoop.dart';
import 'salute.dart';
import 'segnalazioni.dart';

class Home extends StatefulWidget {
  const Home({
    super.key,
    required this.collegamento,
    required this.vaiAlleCase,
    required this.plancia,
    required this.impostazioni,
    required this.guardia,
    this.veloSu,
    this.davanti,
    this.novita,
  });

  final Collegamento collegamento;
  final Impostazioni impostazioni;
  final VoidCallback vaiAlleCase;

  /// Chi chiede il volto e l'impronta. Serve alla sezione «Impostazioni app»,
  /// che e' dove si accendono: senza, quella pagina sarebbe un elenco di
  /// interruttori che non provano niente.
  final LaGuardia guardia;

  /// Come si apre la plancia vera: il servitore e il riquadro. Sostituibile
  /// nelle prove.
  final FabbricaDellaPlancia plancia;

  /// Se il velo del lucchetto e' su (`main.dart`): i tasti delle notifiche
  /// aspettano che scenda ([DietroIlVelo]). Senza, partono subito.
  final ValueListenable<bool>? veloSu;

  /// Se l'app sta davanti a qualcuno (`appDavanti` in `main.dart`): la
  /// scheda delle novita' si apre solo allora. Senza, si da' per davanti.
  final Future<bool> Function()? davanti;

  /// Le novita' di questa app (`novita.dart`). Senza, quelle del suo
  /// `CHANGELOG.md`.
  final LeNovitaDellApp? novita;

  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> {
  final _barra = GlobalKey<BarraDelleSezioniState>();
  final _plancia = GlobalKey<PlanciaVeraState>();
  Sezione _sezione = Sezione.plancia;

  /* Se da questa casa si risponde alle chat delle altre.
   *
   * Lo dice il ponte, e lo dice una volta sola per collegamento: la chiave
   * della console sta nelle sue opzioni, e l'app non ha modo di saperlo — ne'
   * deve — prima di chiederglielo. Falso finche' non risponde, cosi' una casa
   * qualunque non vede mai comparire e sparire una voce di menu. */
  bool _console = false;
  /* Dove sta il cruscotto di chi installa, se questa casa e' la sua. Vuoto
   * vuol dire che non lo e', e la voce del menu non c'e'. */
  String _cruscotto = '';
  /* E dove sta la gestione, per l'unica casa al mondo che tiene il quadro.
   * Stessa regola: vuoto vuol dire che la voce non c'e'. */
  String _gestione = '';
  /* Se questa casa ha una rete Zigbee da aprire. Falso finche' il ponte non
   * risponde, cosi' una casa che non ce l'ha non vede mai comparire e sparire
   * una voce di menu. */
  bool _zigbee = false;

  /// Se chi guarda amministra Home Assistant, come dice il ponte.
  bool _amministra = false;

  /* La plancia di questo telefono, come la dice il ponte: le sezioni spente
   * (niente Salute nel menu se e' spenta, niente auto sulla tessera di
   * GdANav senza la sezione Auto), se chi guarda la puo' configurare, e se
   * e' un ospite. «Crea una separazione completa dei ruoli e delle
   * abilitazioni e delle cose che vengono mostrate nell'app.» */
  Set<String> _sezioniSpente = const {};
  bool _puoConfigurare = false;
  bool _ospite = false;
  bool _risposto = false;
  String? _rispostoPer;
  /* E i due codici, per chi amministra questa casa: senza, la pagina dentro
   * il riquadro li fa ribattere anche se stanno gia' nella scheda
   * dell'add-on. */
  String _chiave = '';
  String _chiaveGestione = '';
  /* Quante volte si e' gia' chiesto per questa casa.
   *
   * La domanda si fa una volta per casa, e va bene per «questa casa ha il
   * cruscotto?»: quella risposta non cambia sotto il naso. Per il **codice**
   * invece puo' cambiare: il ponte lo da' solo a chi amministra, e per saperlo
   * deve conoscere gli utenti di casa — cosa che nell'istante in cui il filo
   * si alza puo' ancora non sapere.
   *
   * Tenersi quel «niente codice» per sempre vuol dire una pagina che lo chiede
   * per tutta la sessione anche quando il ponte l'avrebbe dato. Quindi finche'
   * c'e' una porta senza il suo codice si riprova — poche volte, e poi si
   * smette: chi non amministra il codice non lo avra' mai, e continuare a
   * chiederlo sarebbe un giro che non finisce. */
  static const _quanteVolteSiRichiede = 3;
  int _chieste = 0;
  String? _chiestoPer;

  /* «Ma è sparito zigbee?» (Marco, da fuori, 12 novembre): la voce compare
   * solo se il ponte dice che una rete c'e', e la domanda partiva una volta
   * sola. Da fuori il giro passa dal centralino, e un «nessuna» detto una
   * volta — il ponte che cercava Zigbee2MQTT, il filo appena salito — teneva
   * la voce nascosta fino a quando si richiudeva l'app. Ora, finche' la rete
   * non c'e', si richiede ancora: poche volte, a distanza. */
  static const _fraUnaDomandaELAltra = Duration(seconds: 20);
  DateTime? _chiestoIl;
  Timer? _richiedi;

  bool get _forseZigbee => widget.impostazioni.sulTelefono && !_zigbee;

  /* Un «non amministra» detto quando il filo e' appena salito puo' essere un
   * ponte che non conosce ancora gli utenti di casa: si richiede, poche
   * volte, come per il codice. Senza, chi amministra perderebbe Aggiornamenti
   * e Configurazione fino alla prossima apertura. */
  bool get _forseAmministra => !_amministra && !_ospite;

  /* Quanti aggiornamenti aspettano in casa.
   *
   * E' il numero che compare sulla voce del menu, e ci compare perche' senza
   * di lui la sezione la scoprirebbe solo chi ci entra apposta — cioe'
   * esattamente il problema di Home Assistant, spostato di una schermata.
   *
   * Si chiede al ponte, che risponde con tre righe invece che con tutta la
   * casa: una volta quando il filo si alza, e poi ogni tanto. «Ogni tanto» e'
   * mezz'ora, non un minuto: un aggiornamento non compare al secondo, e un
   * giro piu' fitto sarebbe una domanda a Home Assistant per niente. Chi apre
   * la sezione il numero se lo porta a casa fresco — e' lei a dirlo qui,
   * appena ha letto l'elenco. */
  static const _ogniTanto = Duration(minutes: 30);
  int _daAggiornare = 0;
  Timer? _giroDegliAggiornamenti;
  bool _aggiornamentiChiesti = false;

  /* Le notifiche toccate, e il campanello ad app aperta (`postino.dart`).
   * Col velo del lucchetto su aspettano: un «Disinserisci» toccato dalla
   * tendina non parte prima del volto (`notifiche/dietro_il_velo.dart`). */
  StreamSubscription<ToccoDellaNotifica>? _tocchi;
  late final _dietroIlVelo = DietroIlVelo<ToccoDellaNotifica>(
    widget.veloSu,
    _unTocco,
  );
  bool _notificheChieste = false;

  void _ascoltaLeNotifiche() {
    final postino = Postino.istanza;
    if (postino == null) return;
    if (_tocchi == null) {
      _tocchi = postino.tocchi.listen(_dietroIlVelo.arriva);
      postino.inSospeso.addListener(_ascoltaLeNotifiche);
    }
    for (final tocco in postino.prendiInSospeso()) {
      _dietroIlVelo.arriva(tocco);
    }
  }

  void _unTocco(ToccoDellaNotifica tocco) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      unawaited(
        apriLaNotifica(
          context,
          tocco: tocco,
          collegamento: widget.collegamento,
          postino: Postino.istanza,
          vaiA: _vaiAllaNotifica,
        ),
      );
    });
  }

  /* Dove porta il tocco su una notifica (`notifiche/dove_apre.dart`): una
   * pagina della plancia, per linguetta, o il navigatore. `false` se non ci
   * si arriva — la plancia quella pagina non ce l'ha, la casa non risponde —
   * e allora si apre la pagina della notifica. */
  Future<bool> _vaiAllaNotifica(DoveApre dove) async {
    if (!mounted) return false;
    if (dove.posto == PostoDellaNotifica.navigatore) {
      if (inMacchina.value || _bloccate.contains(Sezione.navigatore)) {
        return false;
      }
      _vai(Sezione.navigatore);
      return _sezione == Sezione.navigatore;
    }
    if (dove.posto != PostoDellaNotifica.plancia || dove.linguette.isEmpty) {
      return false;
    }
    final aperta = PaginaDellaPlancia.daDove(_laPagina);
    if (aperta != null) {
      _laPagina = '';
      _plancia.currentState?.tornaDaPienoSchermo(aperta);
    } else if (_laPaginaENellaConfig) {
      _laPaginaENellaConfig = false;
      _plancia.currentState?.tornaDallaConfig();
    }
    if (_sezione != Sezione.plancia) {
      setState(() => _sezione = Sezione.plancia);
      await WidgetsBinding.instance.endOfFrame;
    }
    final plancia = _plancia.currentState;
    if (plancia == null) return false;
    return plancia.apriLaLinguetta(dove.linguette);
  }

  /* La prima volta che si e' dentro una casa, una riga sulle notifiche e il
   * permesso. Una volta sola, e solo se il telefono non ha gia' risposto. */
  void _forseChiediLeNotifiche() {
    final postino = Postino.istanza;
    if (_notificheChieste || postino == null) return;
    if (widget.collegamento.comeVa != ComeVa.aperta) return;
    _notificheChieste = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(postino.chiediSeServe(context));
    });
  }

  /* ─── La scheda «Novità» ──────────────────────────────────────────────────
   *
   * La prima volta che si apre l'app dopo un aggiornamento, una scheda breve
   * dice cosa e' cambiato (`novita.dart`). Cosa dire lo decide
   * `casa/novita.dart`; **quando** dirlo lo sa solo la home, ed e' qui.
   *
   * Si apre solo con qualcuno davanti alla home: non sopra il benvenuto o
   * l'abbinamento (li' la home non c'e' ancora), non sotto il lucchetto
   * (il velo e' su: si aspetta che scenda), non con una pagina aperta sopra
   * (un tocco su una notifica, il foglio «di chi e' questo telefono?»), non
   * in macchina, e non con l'app svegliata senza schermo davanti — CarPlay,
   * Android Auto, Salute, una notifica in background: li' si aspetta che
   * torni davanti. Una volta per apertura, e poco dopo che la home si e'
   * vista: una scheda che salta su nel primo fotogramma copre la casa prima
   * che la si sia guardata. */
  late final LeNovitaDellApp _novita =
      widget.novita ?? LeNovitaDellApp(impostazioni: widget.impostazioni);
  static const _novitaFraPoco = Duration(milliseconds: 1200);
  bool _novitaFatte = false;
  bool _novitaInCorso = false;
  Timer? _novitaTimer;
  AppLifecycleListener? _novitaAlRitorno;

  void _forseLeNovita([Duration fra = _novitaFraPoco]) {
    /* Sul pannello a muro no: «sui pannelli a muro togli la notifica
     * novita'». Il pannello si aggiorna da solo dall'add-on, non lo tiene in
     * mano nessuno, e la scheda restava sopra la plancia finche' qualcuno non
     * passava a chiuderla. */
    if (_novitaFatte ||
        !mounted ||
        !widget.impostazioni.sulTelefono ||
        sulMuro) {
      return;
    }
    _novitaTimer ??= Timer(fra, () {
      _novitaTimer = null;
      unawaited(_leNovita());
    });
  }

  /// Se adesso la scheda si puo' aprire senza coprire niente di suo.
  bool get _laHomeSiVede =>
      mounted &&
      widget.veloSu?.value != true &&
      !inMacchina.value &&
      (ModalRoute.of(context)?.isCurrent ?? true);

  Future<void> _leNovita() async {
    if (_novitaFatte || _novitaInCorso || !mounted || sulMuro) return;
    /* Le impostazioni non ancora lette: non si sa cosa si e' visto. */
    if (!widget.impostazioni.caricate) {
      _forseLeNovita(const Duration(seconds: 1));
      return;
    }
    if (!_laHomeSiVede) {
      /* Il lucchetto e la macchina lo dicono da se' quando cambiano; una
       * pagina sopra no, e allora si riguarda fra un po'. */
      if (widget.veloSu?.value != true && !inMacchina.value) {
        _forseLeNovita(const Duration(seconds: 3));
      }
      return;
    }
    _novitaInCorso = true;
    try {
      /* Nessuno davanti: si riprova quando l'app torna davanti. */
      if (!await (widget.davanti?.call() ?? Future.value(true))) return;
      final cosa = await _novita.daMostrare();
      if (!mounted) return;
      if (cosa == null) {
        _novitaFatte = true;
        await _novita.viste();
        return;
      }
      if (!_laHomeSiVede) {
        _forseLeNovita(const Duration(seconds: 3));
        return;
      }
      _novitaFatte = true;
      await apriLaSchedaDelleNovita(
        context,
        cosa: cosa,
        versioniPrecedenti: () {
          if (mounted) unawaited(apriLaPaginaDelleNovita(context, _novita));
        },
      );
      /* Chiusa comunque — «Ho capito», il dito che la tira giu', un tocco
       * fuori — e' vista: non ricompare fino alla prossima versione. */
      await _novita.viste();
    } finally {
      _novitaInCorso = false;
    }
  }

  void _veloCambiato() {
    if (widget.veloSu?.value != true) _forseLeNovita();
  }

  @override
  void initState() {
    super.initState();
    widget.veloSu?.addListener(_veloCambiato);
    _novitaAlRitorno = AppLifecycleListener(onResume: _forseLeNovita);
    _forseLeNovita();
    inMacchina.addListener(_inMacchinaECambiato);
    /* Il postino puo' arrivare dopo la home (l'app aperta da una notifica):
     * appena c'e', ci si mette in ascolto e si prendono i tocchi in attesa. */
    Postino.pronto.addListener(_ascoltaLeNotifiche);
    _ascoltaLeNotifiche();
    _forseChiediLeNotifiche();
    _seRisponde();
    _quantiAggiornamenti();
    _giroDegliAggiornamenti = Timer.periodic(
      _ogniTanto,
      (_) => _quantiAggiornamenti(),
    );
  }

  @override
  void dispose() {
    widget.veloSu?.removeListener(_veloCambiato);
    _novitaAlRitorno?.dispose();
    _novitaTimer?.cancel();
    Postino.pronto.removeListener(_ascoltaLeNotifiche);
    Postino.istanza?.inSospeso.removeListener(_ascoltaLeNotifiche);
    _tocchi?.cancel();
    _dietroIlVelo.chiudi();
    _giroDegliAggiornamenti?.cancel();
    _richiedi?.cancel();
    inMacchina.removeListener(_inMacchinaECambiato);
    _menuDiGdanav.dispose();
    _pianificatoreDiGdanav.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(Home vecchia) {
    super.didUpdateWidget(vecchia);
    _ascoltaLeNotifiche();
    _forseChiediLeNotifiche();
    _seRisponde();
    _quantiAggiornamenti();
  }

  /* Il conto, chiesto al ponte.
   *
   * Un ponte piu' vecchio dell'app questo comando non lo conosce e risponde
   * «non conosco»: il conto resta a zero, la voce non porta nessun numero, e
   * la sezione lo spiega a chi la apre. Non e' un errore da mostrare in cima
   * al menu. */
  Future<void> _quantiAggiornamenti() async {
    final filo = widget.collegamento.filo;
    if (filo == null || !filo.dentro) return;
    if (_aggiornamentiChiesti) return;
    _aggiornamentiChiesti = true;
    try {
      final fila = await GliAggiornamenti(filo).elenco();
      if (mounted) _contati(fila.length);
    } catch (_) {
      /* Il filo caduto, un ponte vecchio, Home Assistant che non risponde:
       * niente di tutto questo e' una cosa da dire qui. Si riprova al giro
       * dopo. */
    } finally {
      _aggiornamentiChiesti = false;
    }
  }

  void _contati(int quanti) {
    if (quanti != _daAggiornare) setState(() => _daAggiornare = quanti);
  }

  Future<void> _seRisponde() async {
    final filo = widget.collegamento.filo;
    if (filo == null || !filo.dentro) {
      /* Il filo e' giu': quando torna su si richiede. */
      _chiestoPer = null;
      return;
    }
    /* Una volta per casa, e non una volta sola: cambiando casa cambia anche
     * la risposta, e una voce di menu rimasta da prima sarebbe una porta che
     * non si apre. */
    /* E una volta per plancia: cambiando plancia cambiano le sezioni spente
     * e chi la configura. */
    final plancia = widget.collegamento.planciaScelta;
    final quale = '${widget.collegamento.casa?.id ?? ''}|$plancia';
    if (_chiestoPer != quale) {
      _chiestoPer = quale;
      _chieste = 0;
    } else if (!(_mancaUnCodice || _forseZigbee || _forseAmministra) ||
        _chieste >= _quanteVolteSiRichiede ||
        DateTime.now().difference(_chiestoIl ?? DateTime(2000)) <
            _fraUnaDomandaELAltra) {
      return;
    }
    _chieste += 1;
    _chiestoIl = DateTime.now();
    final risponde = await LaConsole(filo).cE();
    /* Cruscotto e Gestione sono la stessa domanda fatta a chi la sa, e il
     * ponte le risponde in un giro solo. */
    final quadro = await IlCruscotto(filo).dove(profilo: plancia);
    /* E che rete Zigbee c'e'. La domanda sta qui insieme alle altre perche'
     * e' la stessa domanda — «cosa sa fare questa casa» — e perche' la
     * risposta decide una voce del menu, come le altre tre.
     *
     * Nella webapp non si chiede nemmeno: quella voce li' non c'e' comunque, e
     * una domanda la cui risposta non cambia niente e' un giro sul filo per
     * niente. */
    final rete = widget.impostazioni.sulTelefono
        ? await Zigbee(filo).stato()
        : StatoDellaRete.nessuna;
    if (!mounted) return;
    /* Un ponte che stavolta non ha risposto (il filo caduto a meta') non
     * toglie il ruolo detto prima per questa casa: un «no» per silenzio non e'
     * un «no». Cambiando casa invece si riparte da capo. */
    final casa = widget.collegamento.casa?.id ?? '';
    final ruolo = quadro.risposto || _rispostoPer != casa
        ? quadro
        : (
            cruscotto: quadro.cruscotto,
            gestione: quadro.gestione,
            chiave: quadro.chiave,
            chiaveGestione: quadro.chiaveGestione,
            amministra: _amministra,
            sezioniSpente: _sezioniSpente,
            puoConfigurare: _puoConfigurare,
            ospite: _ospite,
            risposto: _risposto,
          );
    if (quadro.risposto) _rispostoPer = casa;
    if (risponde != _console ||
        rete.rete.siApre != _zigbee ||
        quadro.cruscotto != _cruscotto ||
        quadro.gestione != _gestione ||
        quadro.chiave != _chiave ||
        quadro.chiaveGestione != _chiaveGestione ||
        ruolo.amministra != _amministra ||
        !setEquals(ruolo.sezioniSpente, _sezioniSpente) ||
        ruolo.puoConfigurare != _puoConfigurare ||
        ruolo.ospite != _ospite ||
        ruolo.risposto != _risposto) {
      setState(() {
        _console = risponde;
        _zigbee = rete.rete.siApre;
        _cruscotto = quadro.cruscotto;
        _gestione = quadro.gestione;
        _chiave = quadro.chiave;
        _chiaveGestione = quadro.chiaveGestione;
        _amministra = ruolo.amministra;
        _sezioniSpente = ruolo.sezioniSpente;
        _puoConfigurare = ruolo.puoConfigurare;
        _ospite = ruolo.ospite;
        _risposto = ruolo.risposto;
        /* Cambiata la plancia o detto il ruolo, la sezione aperta puo' non
         * esserci piu': si torna alla plancia. */
        if (_risposto && !_laPuoAprire(_sezione)) _sezione = Sezione.plancia;
      });
    }
    /* Senza rete ne' altre occasioni (il filo che risale, una casa nuova) la
     * domanda non ripartirebbe da sola: la si rimette in fila. */
    _richiedi?.cancel();
    if ((_mancaUnCodice || _forseZigbee || _forseAmministra) &&
        _chieste < _quanteVolteSiRichiede) {
      _richiedi = Timer(_fraUnaDomandaELAltra, () {
        if (mounted) _seRisponde();
      });
    }
  }

  /// Se chi guarda puo' aprire [dove], come dice il ponte: le voci di chi
  /// amministra, la Configurazione di chi la puo' configurare, le sezioni
  /// accese nella sua plancia (`vociDellaBarra`).
  bool _laPuoAprire(Sezione dove) =>
      vociDellaBarra(
        chiAmministra: _amministra,
        puoConfigurare: _puoConfigurare,
        sezioniSpente: _sezioniSpente,
        conLaConsole: true,
        conIlCruscotto: true,
        conLaGestione: true,
        conZigbee: true,
        conPremium: true,
      ).contains(dove) ||
      dove.soloSulMuro;

  /// Se c'e' una porta di cui si sa l'indirizzo ma non il codice.
  ///
  /// E' l'unico caso in cui vale la pena richiedere: la porta c'e', e quello
  /// che manca il ponte potrebbe darlo appena sa chi sta chiedendo.
  bool get _mancaUnCodice =>
      (_cruscotto.isNotEmpty && _chiave.isEmpty) ||
      (_gestione.isNotEmpty && _chiaveGestione.isEmpty);

  /// Quello che una segnalazione porta con se' senza che nessuno lo scriva:
  /// e' la meta' delle domande che chi legge farebbe per prime.
  Map<String, String> _diagnostica() {
    final collegamento = widget.collegamento;
    return {
      'app': versioneDellApp.isEmpty ? 'sviluppo' : versioneDellApp,
      'sistema': kIsWeb ? 'web' : defaultTargetPlatform.name,
      'casa': collegamento.casa?.nome ?? '',
      'da_dove': collegamento.daDove?.name ?? '',
      'stato': collegamento.comeVa.name,
      if (collegamento.perche != null) 'perche': collegamento.perche!,
      if (collegamento.traffico != null) 'filo': collegamento.traffico!,
      'schermo': Misure.io.riassunto,
      'lavori': Lavori.io.riassunto,
      'plancia': widget.impostazioni.riassunto,
      /* Com'e' andato l'avvio, e quello di prima: dopo un riavvio del
       * telefono e' il secondo a dire dove l'app si era fermata
       * (`misure/diario_dell_avvio.dart`). */
      'avvio': DiarioDellAvvio.io.riassunto,
      if (DiarioDellAvvio.io.precedente case final prima?) 'avvio_prima': prima,
      /* E quello che ha visto la parte nativa, quando il primo fotogramma
       * non arrivava: e' lei che sa se l'app e' ripartita da sola. */
      if (DiarioDellAvvio.io.guardia case final vista?) 'avvio_guardia': vista,
    };
  }

  /// Consegna alla plancia un dispositivo appena abbinato, e ci porta sopra.
  ///
  /// I due passi in quest'ordine, e non e' indifferente: la plancia sta in
  /// un'altra sezione, e un foglietto che si apre su una schermata che non si
  /// guarda e' un foglietto che nessuno vede. Prima si va li', poi si
  /// consegna — dopo un fotogramma, perche' fra il cambio di sezione e il
  /// riquadro che torna a disegnare passa un giro.
  ///
  /// A scrivere nella configurazione e' la plancia, con le sue regole: le sue
  /// sezioni hanno cinque forme diverse, e scriverle da qui vorrebbe dire
  /// scriverle due volte.
  void _loMettiNellaPlancia(DispositivoEntrato suo) {
    _vai(Sezione.plancia);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _plancia.currentState?.doveLoMetto(jsonEncode(suo.perLaPlancia));
    });
  }

  /// Le voci col lucchetto, per la casa di adesso.
  ///
  /// La Configurazione, Zigbee e le Automazioni sono di gdahome Premium:
  /// senza, restano nel menu col lucchetto e portano alla sua pagina. Con i controlli spenti —
  /// la chiave delle licenze vuota — non ce n'e' nessuna.
  Set<Sezione> get _bloccate {
    final licenza = widget.collegamento.licenza;
    if (!licenza.controlliAccesi || licenza.premium) return const {};
    return {
      for (final una in Sezione.values)
        if (una.diPremium) una,
    };
  }

  /* Con Android Auto acceso il navigatore e' sullo schermo dell'auto, e sul
   * telefono si vede solo gdahome: la casa.
   *
   * «Quando Android Auto e' attivo, aprendo gdahome il navigatore non deve
   * essere attivato: devo vedere solo gdahome.» Due navigatori accesi insieme
   * — quello dell'auto e la mappa del telefono — erano anche meta' del
   * calore del telefono nel supporto. Se si sale in macchina col navigatore
   * aperto sul telefono, si torna alla plancia; e finche' si e' in macchina
   * la sua voce del menu lo dice invece di aprirlo. */
  void _inMacchinaECambiato() {
    if (!mounted) return;
    /* Scesi dalla macchina: se le novita' aspettavano, e' il momento. */
    if (!inMacchina.value) _forseLeNovita();
    if (!inMacchina.value) return;
    if (_sezione == Sezione.navigatore) {
      setState(() => _sezione = Sezione.plancia);
    }
  }

  void _vai(Sezione dove) {
    /* In macchina la mappa sta sull'auto: dal telefono si aprono le sue
     * impostazioni e quelle dell'auto, in una pagina senza mappa. */
    if (dove == Sezione.navigatore && inMacchina.value) {
      _menuDiGdanav.value = false;
      _pianificatoreDiGdanav.value = false;
      unawaited(
        apriLeImpostazioniInAuto(context, collegamento: widget.collegamento),
      );
      return;
    }
    /* I tasti del widget sulla schermata Home: una pagina che si apre sopra,
     * con la sua barra e la freccia per tornare, come Premium. La sezione
     * segnata resta quella di prima: e' li' che si torna. */
    if (dove == Sezione.widgetDelTelefono) {
      unawaited(
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => ComandiInAuto(
              collegamento: widget.collegamento,
              dove: DoveVannoIComandi.widget,
            ),
          ),
        ),
      );
      return;
    }
    /* Una voce che il menu non mostra non si apre nemmeno da un'altra
     * porta (una notifica, un collegamento): il ruolo vale ovunque. Finche'
     * il ponte non ha risposto non si sa, e si lascia passare: le pagine
     * dietro chiedono comunque al ponte, che risponde solo a chi puo'. */
    if (_risposto && !_laPuoAprire(dove)) return;
    /* La pagina Premium non e' una sezione della fila: si apre sopra. E ci
     * portano anche le voci col lucchetto, con scritto perche'. */
    if (dove == Sezione.premium || _bloccate.contains(dove)) {
      unawaited(
        apriLaPaginaPremium(
          context,
          widget.collegamento,
          perche: switch (dove) {
            Sezione.configurazione => PerchePremium.configurazione,
            Sezione.zigbee => PerchePremium.zigbee,
            Sezione.automazioni => PerchePremium.automazioni,
            Sezione.dispositivi => PerchePremium.dispositivi,
            Sezione.aiutanti => PerchePremium.aiutanti,
            Sezione.salute => PerchePremium.salute,
            _ => null,
          },
        ),
      );
      return;
    }
    /* La Configurazione non e' una schermata dell'app: e' la pagina
     * Configurazione della plancia, quella della dashboard, e si apre dentro
     * il riquadro com'e'. Della voce del menu resta la porta — e' quello che
     * vuol dire «uscita da dentro la plancia» — e dietro la porta c'e' la
     * sua pagina, intatta: la tessera che apre l'editor, il Tema, la
     * Tavolozza, la Barra, «Sostieni il progetto».
     *
     * La sezione resta segnata «Configurazione» anche se sotto si vede il
     * riquadro: e' li' che si e', e il menu deve dirlo. */
    /* Le Automazioni sono come la Configurazione: una pagina della plancia,
     * aperta a schermo pieno dentro il riquadro con la sua maniglia
     * (`automazioni-section.js`). Cosi' anche i Dispositivi, con le
     * integrazioni, e gli Aiutanti: «graficamente deve essere sempre come la
     * plancia», e allora sono pagine della plancia
     * (`dispositivi-app-section.js`, `aiutanti-app-section.js`). */
    final pagina = _paginaDi(dove);
    if (pagina != null) {
      if (_sezione != dove) setState(() => _sezione = dove);
      _laPagina = pagina.name;
      _plancia.currentState?.apriAPienoSchermo(pagina);
      return;
    }
    if (dove == Sezione.configurazione) {
      if (_sezione != dove) setState(() => _sezione = dove);
      /* La Config l'abbiamo chiesta noi: la pagina lo confermera' appena si
       * apre, e fino a quel momento vale quello che le abbiamo chiesto. */
      _laPaginaENellaConfig = true;
      _plancia.currentState?.apriLaConfig();
      return;
    }
    /* «Plancia» riporta alla plancia. **Sempre**, senza chiedere al menu dove
     * crede di essere.
     *
     * Con lo stesso tocco si chiedono due cose diverse: uscire dalla
     * Configurazione, se la si sta guardando, e ricaricare, se la plancia c'e'
     * gia' — che e' il gesto piu' vicino a tirare giu' per aggiornare, che
     * dentro un riquadro non c'e'. A dire quale delle due e' **la pagina**:
     * quello che il menu ha segnato e' quello che si e' scelto, e le due cose
     * si scollano. Basta una ricarica in mezzo: la plancia riparte dalla sua
     * Home e lo dice — il menu si segna sulla Plancia — e un momento dopo
     * l'ordine nell'indirizzo riapre la Config. Il menu dice una cosa, lo
     * schermo un'altra.
     *
     * Chiedere al menu, allora, voleva dire ricaricare la plancia per
     * ritrovarsi la Configurazione. Chiedere alla pagina vuol dire uscirne. */
    if (dove == Sezione.plancia) {
      final aperta = PaginaDellaPlancia.daDove(_laPagina);
      if (aperta != null) {
        _laPagina = '';
        _plancia.currentState?.tornaDaPienoSchermo(aperta);
      } else if (_laPaginaENellaConfig) {
        _laPaginaENellaConfig = false;
        _plancia.currentState?.tornaDallaConfig();
      } else if (_sezione == dove) {
        _plancia.currentState?.ricarica();
      }
      if (_sezione != dove) setState(() => _sezione = dove);
      return;
    }
    if (dove == _sezione) return;
    setState(() => _sezione = dove);
  }

  /* Il tasto indietro, e il gesto che fa la stessa cosa.
   *
   * Prima non era gestito affatto: premerlo sulla plancia chiudeva l'app, e
   * il gesto che ogni telefono ha si buttava via. Adesso la strada e' quella
   * che uno si aspetta da un'app: la pagina di sotto sono le sezioni, la
   * sezione aperta e' la pagina di sopra, e indietro va sempre verso fuori.
   * Quindi: se il menu non c'e', indietro lo apre; se c'e' gia', sotto non
   * c'e' piu' niente e si esce.
   *
   * Uscire vuole due indietro **di fila**: la barra si richiude da sola dopo
   * quattro secondi, e allora il secondo indietro la riapre invece di
   * uscire. E' il «premi due volte per uscire» di mezza Android, senza
   * scriverlo da nessuna parte.
   *
   * Nel browser non si tocca niente: quel tasto e' del browser, e l'app che
   * se lo prende e' una pagina da cui non si esce piu'. Li' il menu si apre
   * dai tre trattini della plancia e dal ☰. */
  /// Il navigatore dentro la sezione di gdanav: le sue schermate si chiudono
  /// col tasto Indietro prima di tutto il resto.
  final _navigatore = GlobalKey<NavigatorState>();

  /// Le impostazioni di gdanav chieste dalla tessera della barra: si aprono
  /// appena il navigatore c'e'.
  final _menuDiGdanav = ValueNotifier<bool>(false);

  /// «Pianifica i viaggi» sotto la tessera: gdanav apre il pianificatore.
  final _pianificatoreDiGdanav = ValueNotifier<bool>(false);

  void _indietro() {
    if (_sezione == Sezione.navigatore &&
        (_navigatore.currentState?.canPop() ?? false)) {
      _navigatore.currentState!.maybePop();
      return;
    }
    final barra = _barra.currentState;
    if (barra == null) return;
    if (!barra.aperta) {
      barra.apri();
      return;
    }
    SystemNavigator.pop();
  }

  /* La plancia e' andata su un'altra sua pagina.
   *
   * La sua barra in fondo resta anche sulla Configurazione — e' una pagina
   * come le altre, e da li' si tocca «Energia» e si va sull'energia — ma il
   * menu dell'app restava segnato su «Configurazione» con sotto un'altra
   * pagina. Adesso la pagina lo dice (`plancia/premesse.dart`) e il menu si
   * sposta da se': sulla Configurazione ci si resta finche' ci si e'. */
  /// Se la pagina dice di stare mostrando la sua Configurazione.
  ///
  /// Non e' `_sezione`: quella e' la voce segnata nel menu, cioe' quello che
  /// si e' **scelto**. Questo e' dove la pagina dice di essere, e le due cose
  /// si scollano — l'ordine nell'indirizzo puo' riaprire la Config sotto un
  /// menu segnato sulla Plancia. Serve a sapere cosa vuole chi tocca
  /// «Plancia»: uscire dalla Config, o ricaricare.
  bool _laPaginaENellaConfig = false;

  /// L'ultima pagina che la plancia ha detto di mostrare: serve a sapere se
  /// sta mostrando le Automazioni, che come la Config si lasciano col tasto
  /// «Plancia».
  String _laPagina = '';

  /// La pagina della plancia che una voce del menu apre a schermo pieno, se
  /// e' una di quelle.
  static PaginaDellaPlancia? _paginaDi(Sezione sezione) => switch (sezione) {
    Sezione.automazioni => PaginaDellaPlancia.automazioni,
    Sezione.dispositivi => PaginaDellaPlancia.dispositivi,
    Sezione.aiutanti => PaginaDellaPlancia.aiutanti,
    _ => null,
  };

  void _laPlanciaEAltrove(String pagina) {
    if (!mounted) return;
    /* «Scopri Premium» dentro la pagina delle Automazioni: la pagina Premium
     * la apre l'app, che sa vendere; la plancia resta dov'e'. */
    if (pagina == 'premium') {
      unawaited(
        apriLaPaginaPremium(
          context,
          widget.collegamento,
          perche: PerchePremium.automazioni,
        ),
      );
      return;
    }
    /* Non ridisegna niente: non e' una cosa che si vede, e' una cosa che si
     * sa. */
    _laPagina = pagina;
    _laPaginaENellaConfig = pagina == 'config';
    final sua = _paginaDi(_sezione);
    final fuoriDallaSua =
        (_sezione == Sezione.configurazione && pagina != 'config') ||
        (sua != null && pagina != sua.name);
    if (!fuoriDallaSua) return;
    setState(() => _sezione = Sezione.plancia);
  }

  @override
  Widget build(BuildContext context) {
    final collegamento = widget.collegamento;
    /* Sulla plancia la barra del titolo non c'e': la plancia ha la sua
     * testata, col nome della casa e il meteo, e una seconda riga sopra
     * direbbe le stesse cose a tre centimetri di distanza. */
    final sullaPlancia =
        _sezione == Sezione.plancia ||
        _sezione == Sezione.configurazione ||
        _paginaDi(_sezione) != null;
    /* La sezione che si vede davvero: la Configurazione e' una pagina della
     * plancia, e si guarda dentro il suo riquadro. */
    final mostrata =
        _sezione == Sezione.configurazione || _paginaDi(_sezione) != null
        ? Sezione.plancia
        : _sezione;
    /* Anche il navigatore ha tutto lo schermo, come la plancia: la mappa ha i
     * suoi tasti, e il suo ☰ apre la barra come i tre trattini della
     * plancia. Una barra del titolo sopra vorrebbe dire due menu uno sotto
     * l'altro. */
    final aTuttoSchermo = sullaPlancia || _sezione == Sezione.navigatore;
    /* Dove la barra resta non ci vuole nessun tasto per aprirla: e' aperta. */
    final laBarraResta = QuantoELargo.di(context).laBarraResta;
    return PopScope(
      /* Indietro lo decide l'app, e non sempre: nel browser quel tasto e' del
       * browser (vedi [_indietro]). */
      canPop: kIsWeb,
      onPopInvokedWithResult: (fatto, _) {
        if (fatto) return;
        _indietro();
      },
      child: Scaffold(
        appBar: aTuttoSchermo
            ? null
            : AppBar(
                /* Il ☰: la porta del menu su queste schermate. Sulla
                 * plancia la porta sono i suoi tre trattini, che stanno nella
                 * pagina; qui la pagina e' dell'app, e il tasto e' dove lo
                 * cerca chiunque abbia un telefono in mano.
                 *
                 * Il marchio si sposta accanto al titolo e non porta piu' da
                 * nessuna parte: le case sono il tasto in fondo a destra, che
                 * c'era gia' e lo dice a parole. */
                leading: laBarraResta
                    ? Padding(
                        padding: const EdgeInsets.only(
                          left: 12,
                          top: 8,
                          bottom: 8,
                        ),
                        child: GestureDetector(
                          onTap: widget.vaiAlleCase,
                          child: const Marchio(lato: 30),
                        ),
                      )
                    : IconButton(
                        icon: const Icon(Icons.menu_rounded),
                        tooltip: nomeDelTastoDellaBarra,
                        onPressed: () => _barra.currentState?.apri(),
                      ),
                leadingWidth: laBarraResta ? 54 : null,
                titleSpacing: laBarraResta ? 4 : null,
                title: laBarraResta
                    ? Text(_sezione.titolo)
                    : Row(
                        children: [
                          const Marchio(lato: 26),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              _sezione.titolo,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                actions: [
                  IconButton(
                    icon: const Icon(Icons.home_work_rounded),
                    tooltip: nomeDelleCase,
                    onPressed: widget.vaiAlleCase,
                  ),
                ],
                /* Una riga sottile che dice «sto ricollegando»: i dati vecchi
                 * restano a schermo, e si vede che stanno per cambiare. */
                bottom: collegamento.comeVa == ComeVa.inCammino
                    ? const PreferredSize(
                        preferredSize: Size.fromHeight(3),
                        child: LinearProgressIndicator(minHeight: 3),
                      )
                    : null,
              ),
        /* La barra sta **sopra** la pagina, non accanto: e' una dock, si chiama
         * quando serve e sparisce quando non serve. */
        body: Stack(
          children: [
            /* Sulla plancia il fondo dell'app non si vede.
             *
             * Dietro le bande del sistema — l'orologio in cima, i gesti in
             * fondo — ci va lo stesso grigio della pagina, piatto, senza gli
             * aloni: cosi' quelle bande non sembrano il bordo di un'altra
             * cosa, e la plancia si legge come una pagina sola che arriva
             * fino ai lati dello schermo. Sotto ci sta comunque il fondo
             * vivo, che si rivede appena si esce dalla plancia. */
            if (sullaPlancia)
              /* Il grigio e' quello della **plancia**, non del tema
               * dell'app: il tema segue il telefono, la plancia no, e con un
               * telefono in modo chiaro sotto una plancia scura queste bande
               * erano bianche — «quella barra bianca su iPhone»
               * (`plancia/il_fondo.dart`). Finche' la pagina non l'ha detto,
               * quello dell'app. Anche l'orologio e la batteria del telefono
               * si colorano su quel fondo, chiari sullo scuro. */
              Positioned.fill(
                child: ValueListenableBuilder<Color?>(
                  valueListenable: ilFondoDellaPlancia,
                  builder: (contesto, fondo, _) {
                    final colore =
                        fondo ?? Theme.of(contesto).colorScheme.surface;
                    final scuro =
                        ThemeData.estimateBrightnessForColor(colore) ==
                        Brightness.dark;
                    /* Solo il colore delle icone: le barre trasparenti le
                     * fa gia' `enableEdgeToEdge` (vedi `barre_di_sistema`). */
                    return AnnotatedRegion<SystemUiOverlayStyle>(
                      value: barreDiSistema(scuro: scuro),
                      child: ColoredBox(color: colore),
                    );
                  },
                ),
              ),
            /* Senza barra del titolo la pagina comincia sotto l'orologio del
             * telefono: l'aria in cima gliela lascia questo, e solo dove la
             * barra non c'e' — dove c'e', quell'aria l'ha gia' lasciata lei.
             * In fondo lo stesso: la plancia ha la sua barra proprio li', e
             * non deve finire sotto i gesti del telefono. */
            SafeArea(
              /* Alla plancia lo schermo si da' tutto, barre di sistema
               * comprese: dove non scrivere lo sa la pagina, e se lo tiene lei
               * (vedi `Servitore.margini`). Sulle altre sezioni la barra del
               * titolo pensa alla cima, e qui si toglie solo l'aria in fondo,
               * che se no l'ultima riga finisce sotto i tasti del telefono. */
              top: false,
              bottom: !aTuttoSchermo,
              child: Padding(
                /* Dove la barra si nasconde non le si lascia niente: sul
                 * bordo sinistro non c'e' piu' nulla di suo — nessuna pillola,
                 * nessuna fascia — e le pagine arrivano al bordo.
                 *
                 * Dove la barra **resta** invece — su un computer, su un tablet
                 * di lato — il posto glielo si lascia per davvero, e anche alla
                 * plancia: li' la barra non galleggia sopra niente, sta accanto,
                 * e una plancia che le finisce sotto e' una plancia con una
                 * fascia che non si puo' toccare. */
                padding: EdgeInsets.only(left: quantoPerLaBarra(context)),
                /* Le sezioni restano in piedi anche quando non si guardano: la
                 * plancia e' una pagina web, e rifarla da capo a ogni ritorno
                 * vorrebbe dire riaprirla ogni volta. */
                child: IndexedStack(
                  /* La Configurazione mostra il riquadro: la sua pagina sta
                   * dentro la plancia, e la voce del menu la apre li'. */
                  index: Sezione.values.indexOf(mostrata),
                  children: [
                    for (final sezione in Sezione.values)
                      /* Le nascoste con gli orologi fermi. IndexedStack non
                       * le disegna, ma le loro animazioni giravano lo stesso
                       * — la rotellina della Console, quelle di Segnalazioni
                       * e Assistenza — e ognuna chiedeva un fotogramma a ogni
                       * giro dello schermo, sopra la plancia: con la
                       * composizione ibrida, sul filo principale. Le pagine
                       * leggono lo stesso segno per non chiedere al ponte
                       * finche' nessuno le guarda. */
                      TickerMode(
                        enabled: sezione == mostrata,
                        child:
                            /* Le pagine dell'app si fermano dove si legge ancora e
                       * restano in mezzo: una riga lunga duemila punti l'occhio
                       * non la segue, e su un computer una configurazione larga
                       * tutta la finestra e' un modulo che si attraversa col
                       * collo. La plancia no: quella ha un disegno suo che si
                       * adatta, e le si da' tutto quello che c'e'. */
                            QuantoCiSta(
                              quanto: sezione == Sezione.plancia
                                  ? double.infinity
                                  : null,
                              child: switch (sezione) {
                                Sezione.plancia => PlanciaVera(
                                  key: _plancia,
                                  collegamento: collegamento,
                                  /* La plancia e' l'unica sezione che resta al
                               lavoro anche da spenta: e' una pagina web, e
                               una pagina web non si accorge da sola che
                               nessuno la guarda. Glielo si dice. */
                                  visibile: sullaPlancia,
                                  fabbrica: widget.plancia,
                                  impostazioni: widget.impostazioni,
                                  vaiAlleCase: widget.vaiAlleCase,
                                  quandoCambiaPagina: _laPlanciaEAltrove,
                                  /* I tre trattini della plancia: sono la porta del
                             * menu, qui dove la barra del titolo non c'e'. */
                                  quandoChiedeIlMenu: () =>
                                      _barra.currentState?.apri(),
                                  /* GdANav, dalla pagina che dice perche'
                                   * la casa non si apre: il navigatore
                                   * gratis va anche fuori casa. Solo dove
                                   * c'e' (sul telefono). */
                                  quandoApreIlNavigatore:
                                      widget.impostazioni.sulTelefono
                                      ? () => _vai(Sezione.navigatore)
                                      : null,
                                  /* «Apri in mappa» sulla scheda di una
                                   * persona: il navigatore, con la strada
                                   * fino a lei. */
                                  quandoApreLaPersona: (detto) {
                                    _vai(Sezione.navigatore);
                                    unawaited(portamiDallaPersona(detto));
                                  },
                                ),
                                /* I Dispositivi e gli Aiutanti sono pagine
                                 * della plancia, come le Automazioni. */
                                Sezione.dispositivi => const SizedBox.shrink(),
                                Sezione.aiutanti => const SizedBox.shrink(),
                                /* Persone e permessi: chi entra, e gli
                                 * ospiti col QR che scade. */
                                Sezione.persone => SchermataDellePersone(
                                  collegamento: collegamento,
                                  visibile: _sezione == Sezione.persone,
                                ),
                                /* Backup e trasloco: la valigia nel
                                 * telefono. */
                                Sezione.valigia => SchermataDellaValigia(
                                  collegamento: collegamento,
                                  visibile: _sezione == Sezione.valigia,
                                ),
                                /* gdanav: si accende la prima volta che ci si
                           * entra, e poi resta acceso come le altre.
                           *
                           * Con un messaggero suo: gli avvisi di gdanav
                           * (SnackBar) prendevano quello dell'app e
                           * comparivano sulla sezione che si vede. Dal campo:
                           * «3D aumentato non è disponibile…» sulla pagina
                           * Energia, dalla guida aperta dall'auto nel
                           * navigatore nascosto. Adesso restano qui, e si
                           * vedono quando si apre il navigatore. */
                                Sezione.navigatore => ScaffoldMessenger(
                                  child: IlNavigatore(
                                    visibile: _sezione == Sezione.navigatore,
                                    navigatore: _navigatore,
                                    menuOspite: () =>
                                        _barra.currentState?.apri(),
                                    apriIlMenu: _menuDiGdanav,
                                    apriIlPianificatore: _pianificatoreDiGdanav,
                                    /* L'auto della plancia va a gdanav da qui. */
                                    collegamento: collegamento,
                                  ),
                                ),
                                /* La Configurazione qui non ha una schermata: la
                           * voce apre la pagina della plancia, dentro il
                           * riquadro, e la fila mostra quello. Il posto resta
                           * perche' le sezioni e le voci del menu sono la
                           * stessa cosa. */
                                Sezione.configurazione =>
                                  const SizedBox.shrink(),
                                /* Le Automazioni pure: sono una pagina della
                                 * plancia, a schermo pieno nel riquadro. */
                                Sezione.automazioni => const SizedBox.shrink(),
                                /* Anche Premium: la voce apre la sua pagina sopra. */
                                Sezione.premium => const SizedBox.shrink(),
                                /* E il widget del telefono: la sua pagina
                                 * si apre sopra, con la sua barra. */
                                Sezione.widgetDelTelefono =>
                                  const SizedBox.shrink(),
                                /* «Come va l'app»: la stessa schermata che apre
                           * l'Assistenza, senza la sua barra — qui la barra
                           * la mette la home. */
                                Sezione.comeVaLApp => SchermataDellaDiagnostica(
                                  collegamento: collegamento,
                                  impostazioni: widget.impostazioni,
                                  nuda: true,
                                ),
                                /* Le impostazioni dell'app: oggi dentro c'e' la
                           * sicurezza — il lucchetto, il volto, l'impronta —
                           * che stava sotto un catenaccio in cima a «Le tue
                           * case» e non la trovava nessuno. Senza la sua
                           * barra: qui la mette la home. */
                                Sezione.impostazioniDellApp =>
                                  SchermataDelleImpostazioniDellApp(
                                    impostazioni: widget.impostazioni,
                                    guardia: widget.guardia,
                                    novita: _novita,
                                    nuda: true,
                                    visibile:
                                        _sezione == Sezione.impostazioniDellApp,
                                  ),
                                /* Cosa c'e' da aggiornare in casa: l'unica
                           * sezione che porta un numero addosso alla voce,
                           * ed e' lei a dirlo qui appena l'ha letto. */
                                Sezione.aggiornamenti =>
                                  SchermataDegliAggiornamenti(
                                    collegamento: collegamento,
                                    visibile: _sezione == Sezione.aggiornamenti,
                                    quandoContati: _contati,
                                  ),
                                /* Le notifiche di questa casa, per questo
                           * telefono: le tiene il ponte. */
                                Sezione.notifiche => SchermataDelleNotifiche(
                                  collegamento: collegamento,
                                  postino: Postino.istanza,
                                  nuda: true,
                                  visibile: _sezione == Sezione.notifiche,
                                ),
                                /* Le misure dell'orologio, portate a casa. */
                                Sezione.salute => SchermataDellaSalute(
                                  collegamento: collegamento,
                                  postino:
                                      PostinoDellaSalute.istanza ??
                                      PostinoDellaSalute(
                                        lettore: lettoreDiQuestoSistema(),
                                      ),
                                  /* Il WHOOP dell'app (`main.dart`): nelle
                                   * prove non c'e', e la pagina e' quella
                                   * di prima. */
                                  whoop: CollegamentoWhoop.istanza,
                                  nuda: true,
                                ),
                                Sezione.segnalazioni =>
                                  SchermataDelleSegnalazioni(
                                    collegamento: collegamento,
                                    diagnostica: _diagnostica,
                                    impostazioni: widget.impostazioni,
                                  ),
                                Sezione.assistenza => SchermataDellAssistenza(
                                  collegamento: collegamento,
                                  diagnostica: _diagnostica,
                                  impostazioni: widget.impostazioni,
                                ),
                                /* La coda di chi risponde: c'e' in una casa sola al
                           * mondo, e in quella la voce del menu compare. */
                                Sezione.console => SchermataDellaConsole(
                                  collegamento: collegamento,
                                ),
                                /* Gli impianti di chi installa: la voce c'e' solo
                           * dove le opzioni del ponte l'hanno accesa. */
                                Sezione.cruscotto => SchermataDelCruscotto(
                                  dove: _cruscotto,
                                  chiave: _chiave,
                                  visibile: _sezione == Sezione.cruscotto,
                                ),
                                /* Chi tiene il quadro: la stessa schermata del
                           * cruscotto, con un altro indirizzo dentro. La
                           * pagina e' quella che esiste gia' sul quadro, e
                           * rifarla qui vorrebbe dire un secondo posto dove
                           * stanno le stesse regole. */
                                Sezione.gestione => SchermataDelCruscotto(
                                  dove: _gestione,
                                  chiave: _chiaveGestione,
                                  visibile: _sezione == Sezione.gestione,
                                ),
                                /* Un dispositivo nuovo dal telefono: la voce
                           * c'e' solo dove una rete Zigbee c'e' davvero. */
                                Sezione.zigbee => SchermataZigbee(
                                  collegamento: collegamento,
                                  visibile: _sezione == Sezione.zigbee,
                                  quandoVaMessoNellaPlancia:
                                      _loMettiNellaPlancia,
                                ),
                                /* Le impostazioni del pannello a muro: una
                                 * pagina sola, ognuna alla sua parte. */
                                Sezione.zigbeeDelPannello ||
                                Sezione.impostazioniDelPannello ||
                                Sezione.ilPannello => SchermataDelPannello(
                                  collegamento: collegamento,
                                  parte: sezione,
                                  visibile: _sezione == sezione,
                                ),
                              },
                            ),
                      ),
                  ],
                ),
              ),
            ),
            BarraDelleSezioni(
              key: _barra,
              sezioni: vociDellaBarra(
                conLaConsole: _console,
                conIlCruscotto: _cruscotto.isNotEmpty,
                conLaGestione: _gestione.isNotEmpty,
                conZigbee: _zigbee,
                chiAmministra: _amministra,
                puoConfigurare: _puoConfigurare,
                sezioniSpente: _sezioniSpente,
                /* Navigatore, Zigbee e Aiutanti nella webapp non ci sono:
                 * vogliono il telefono, e nel browser sarebbero porte che si
                 * aprono su meta' di quello che promettono. */
                nellApp: widget.impostazioni.sulTelefono,
                conPremium: collegamento.licenza.siVende,
                /* Nel browser la Salute non c'e' (`laSaluteCe`). */
                conLaSalute: laSaluteCe,
                bloccate: _bloccate,
                /* Sul pannello a muro: la plancia, le notifiche e le sue
                 * impostazioni (`il_pannello.dart`). */
                sulMuro: sulMuro,
              ),
              bloccate: _bloccate,
              apriPremium: () => unawaited(
                apriLaPaginaPremium(
                  context,
                  collegamento,
                  perche: PerchePremium.altrePlance,
                ),
              ),
              aperta: _sezione,
              daAggiornare: _daAggiornare,
              vai: _vai,
              /* gdanav in testa, vivo: l'auto della plancia, Casa e Lavoro.
               * Nel browser non c'e' (e nemmeno la sua voce). */
              tessera: widget.impostazioni.sulTelefono
                  ? laTesseraDelNavigatore(
                      scelta: _sezione == Sezione.navigatore,
                      apri: () {
                        _barra.currentState?.sceltaFatta();
                        _vai(Sezione.navigatore);
                      },
                      impostazioni: () {
                        _barra.currentState?.sceltaFatta();
                        _menuDiGdanav.value = true;
                        _vai(Sezione.navigatore);
                      },
                      pianifica: () {
                        _barra.currentState?.sceltaFatta();
                        _pianificatoreDiGdanav.value = true;
                        _vai(Sezione.navigatore);
                      },
                    )
                  : null,
              vaiAlleCase: widget.vaiAlleCase,
              collegamento: collegamento,
              /* Sotto la barra c'e' la plancia: e' l'unica sezione che nel
               * browser sta in un riquadro, e un riquadro si mangia i tocchi di
               * quello che gli sta sopra. La barra lo sa e se ne occupa (vedi
               * `da_parte.dart`). */
              sopraLaPlancia: sullaPlancia,
            ),
          ],
        ),
      ),
    );
  }
}
